import frappe
from frappe import _
from frappe.utils import flt, cint, cstr, getdate, nowdate, date_diff, format_date, format_datetime
import json
import calendar
import re
from datetime import date, datetime, timedelta
from renewal_module.custom_module.page.opp_list_v3.opp_list_v3 import (
	_resolve_call_contact,
	get_contact_full_names,
)

VALID_ADV_OPS = {
	"=",
	"!=",
	">",
	"<",
	">=",
	"<=",
	"like",
	"not like",
	"in",
	"not in",
	"is",
	"between",
	"timespan",
	"fiscal year",
	"descendants of",
	"descendants of (inclusive)",
	"not descendants of",
	"ancestors of",
	"not ancestors of",
}

OP_ALIAS_MAP = {
	"equals": "=",
	"not equals": "!=",
	"like": "like",
	"not like": "not like",
	"in": "in",
	"not in": "not in",
	"is": "is",
	">": ">",
	"<": "<",
	">=": ">=",
	"<=": "<=",
	"greater than": ">",
	"less than": "<",
	"greater than or equal to": ">=",
	"less than or equal to": "<=",
	"between": "between",
	"timespan": "timespan",
	"fiscal year": "fiscal year",
	"on": "=",
	"not on": "!=",
	"after": ">",
	"before": "<",
	"on or after": ">=",
	"on or before": "<=",
}


SALES_RESTRICTED_SQ_ROLES = {"Sales User", "Sales Manager"}


def _get_sq_role_policy(user):
	"""Return Supplier Quotation permission policy based on Role Permission Manager.

	Keeps the strict Team / Hierarchy / Private restrictions for pure Sales User / Sales Manager
	accounts, while allowing other roles configured in Role Permission Manager (e.g. Purchase User,
	Purchase Manager, Manufacturing Manager, Stock User) to follow DocPerm / Custom DocPerm.
	"""
	if not user or user == "Guest":
		return "block", []

	roles = set(frappe.get_roles(user))
	if user == "Administrator" or "System Manager" in roles:
		return "bypass", []

	table = "Custom DocPerm" if frappe.db.exists("Custom DocPerm", {"parent": "Supplier Quotation"}) else "DocPerm"
	all_rows = frappe.get_all(
		table,
		filters={"parent": "Supplier Quotation", "permlevel": 0, "read": 1},
		fields=["role", "if_owner", "read", "write", "create", "delete", "submit", "cancel", "share", "print", "email", "export", "import", "report"],
		limit_page_length=0,
	)
	matched = [r for r in all_rows if r.role in roles]
	if not matched:
		return "block", []

	non_sales = [r for r in matched if r.role not in SALES_RESTRICTED_SQ_ROLES]
	if non_sales:
		if any(not cint(r.if_owner) for r in non_sales):
			return "role_all", non_sales
		return "role_own", non_sales

	return "sales_restricted", matched


def _sq_company_perm_sql(user, table_alias="`tabSupplier Quotation`"):
	"""Return SQL condition enforcing Company User Permissions if configured for the user."""
	try:
		user_perms = frappe.defaults.get_user_permissions(user)
		comp_list = [p.get("doc") for p in user_perms.get("Company", []) if p.get("doc")]
		if comp_list:
			esc = frappe.db.escape
			comp_sql = ", ".join(esc(c) for c in comp_list)
			return f"(ifnull({table_alias}.company, '') = '' OR {table_alias}.company in ({comp_sql}))"
	except Exception:
		pass
	return ""


def _user_allows_sq_company(user, doc):
	"""Return True if doc matches the user's Company User Permissions (or none are set)."""
	doc_comp = doc.get("company") if hasattr(doc, "get") else getattr(doc, "company", None)
	if not doc_comp:
		return True
	try:
		user_perms = frappe.defaults.get_user_permissions(user)
		comp_list = [p.get("doc") for p in user_perms.get("Company", []) if p.get("doc")]
		if comp_list and doc_comp not in comp_list:
			return False
	except Exception:
		pass
	return True


def _is_sq_owner_or_assigned(doc, user):
	"""Return True if user owns or is assigned to the Supplier Quotation."""
	owner = doc.get("owner") or ""
	if user == owner:
		return True
	if doc.get("_assign"):
		try:
			assigns = frappe.parse_json(doc._assign or "[]")
			if isinstance(assigns, list) and user in assigns:
				return True
		except Exception:
			pass
	return False


def get_user_sq_permission(user, table_alias="`tabSupplier Quotation`"):
	"""
	Returns the permission filter SQL for the specified user on Supplier Quotation.
	  - Administrator / System Manager: full access ("").
	  - Non-Sales roles with SQ Read permission (if_owner = 0): full access per Role Permission Manager.
	  - Non-Sales roles with SQ Read permission (if_owner = 1): restricted to own/assigned records.
	  - Pure Sales User / Sales Manager: strictly enforces Own, Hierarchy (reports_to), Team, Global, and DocShare.
	  - Users with no SQ Read role: blocked ("1=0").
	"""
	if not user or user == "Administrator":
		return ""

	is_default_alias = table_alias == "`tabSupplier Quotation`"
	cache_key = f"sq_list_perm_v2_{user}"
	if is_default_alias:
		if hasattr(frappe.local, cache_key):
			return getattr(frappe.local, cache_key)
		try:
			cached_val = frappe.cache().get_value(cache_key)
			if cached_val is not None:
				setattr(frappe.local, cache_key, cached_val)
				return cached_val
		except Exception:
			pass

	mode, _role_rows = _get_sq_role_policy(user)
	t = table_alias
	esc = frappe.db.escape

	if mode == "bypass":
		cond = ""
	elif mode == "block":
		cond = "1=0"
	elif mode == "role_all":
		cond = _sq_company_perm_sql(user, t)
	elif mode == "role_own":
		user_json = frappe.as_json(user)
		cond = f"({t}.owner = {esc(user)} OR LOCATE({esc(user_json)}, ifnull({t}._assign, '')) > 0)"
		comp_sql = _sq_company_perm_sql(user, t)
		if comp_sql:
			cond += f" AND {comp_sql}"
	else:
		from renewal_module import access

		emp = access.employee_of(user)
		user_json = frappe.as_json(user)
		ors = [
			f"{t}.owner = {esc(user)}",
			f"LOCATE({esc(user_json)}, ifnull({t}._assign, '')) > 0",
		]

		# 2. Subordinates in employee hierarchy
		below = []
		if emp:
			out, lvl, n = [], [emp], 0
			while lvl and n < 30:
				rows = frappe.get_all(
					"Employee",
					filters={"reports_to": ["in", lvl]},
					fields=["name", "user_id"],
					limit_page_length=0,
				)
				out += [r.user_id for r in rows if r.user_id]
				lvl = [r.name for r in rows]
				n += 1
			below = out

		if below:
			below_sql = ", ".join(esc(u) for u in below)
			ors.append(f"{t}.owner in ({below_sql})")

		# 3. Team visibility
		teams = list(access.user_teams(user, emp).keys()) if emp else []
		if teams:
			teams_sql = ", ".join(esc(x) for x in teams)
			ors.append(
				f"(ifnull({t}.siq_visibility, 'Private') = 'Team' and exists ("
				f"select 1 from `tabSaleIQ Record Team` srt where srt.parent = {t}.name"
				f" and srt.parenttype = 'Supplier Quotation' and srt.team in ({teams_sql})))"
			)

		# 4. Global visibility
		ors.append(f"ifnull({t}.siq_visibility, 'Private') = 'Global'")

		# 5. Explicit shares (DocShare)
		ors.append(
			f"{t}.name in (select ds.share_name from `tabDocShare` ds "
			f"where ds.share_doctype = 'Supplier Quotation' and ds.`read` = 1 "
			f"and (ds.user = {esc(user)} or ds.everyone = 1))"
		)

		cond = "(" + " OR ".join(ors) + ")"

		comp_sql = _sq_company_perm_sql(user, t)
		if comp_sql:
			cond += f" AND {comp_sql}"

	if is_default_alias:
		try:
			frappe.cache().set_value(cache_key, cond, expires_in_sec=180)
		except Exception:
			pass
		setattr(frappe.local, cache_key, cond)
	return cond


def has_sq_permission(doc, ptype="read", user=None, visited=None):
	"""
	Verifies permissions for a Supplier Quotation record in supplier-quote-list-:
	  1. Administrator or System Manager
	  2. Non-Sales roles in Role Permission Manager (if_owner & permission ticks)
	  3. For Sales User / Sales Manager: ownership, assignment, hierarchy, team, global, DocShare, linked Opp/Quote
	"""
	if not doc:
		return False
	if isinstance(doc, (str, int)):
		doc = frappe.get_doc("Supplier Quotation", doc)
	if visited is None:
		visited = set()
	key = ("Supplier Quotation", doc.name)
	if key in visited:
		return False
	visited.add(key)

	user = user or frappe.session.user
	if not user or user == "Guest":
		return False

	mode, role_rows = _get_sq_role_policy(user)
	if mode == "bypass":
		return True
	if mode == "block":
		return False

	if not _user_allows_sq_company(user, doc):
		return False

	ptype = (ptype or "read").lower()
	ptype_col = ptype if ptype in ("read", "write", "create", "delete", "submit", "cancel", "share", "print", "email", "export", "import", "report") else "read"
	is_owner = _is_sq_owner_or_assigned(doc, user)

	if mode in ("role_all", "role_own"):
		if any(cint(r.get(ptype_col)) and (not cint(r.if_owner) or is_owner) for r in role_rows):
			return True
		if not (SALES_RESTRICTED_SQ_ROLES & set(frappe.get_roles(user))):
			share_field = ptype if ptype in ("read", "write", "share") else "read"
			if frappe.db.exists("DocShare", {"share_doctype": "Supplier Quotation", "share_name": doc.name, "user": user, share_field: 1}):
				return True
			return False

	# Sales User / Sales Manager strict visibility rules
	if is_owner:
		return True

	from renewal_module import access

	# 2. Employee reporting hierarchy
	owner = doc.get("owner") or ""
	emp = access.employee_of(user)
	owner_emp = access.employee_of(owner)
	vis = (doc.get("siq_visibility") or "Private").strip()

	if emp and owner_emp:
		bosses = access.boss_chain(owner_emp)
		if emp in bosses:
			return True

	# 3. Team visibility
	if vis == "Team":
		tf = access.teams_field("Supplier Quotation")
		team_rows = frappe.get_all(
			"SaleIQ Record Team",
			filters={"parenttype": "Supplier Quotation", "parent": doc.name, "parentfield": tf or "siq_teams"},
			fields=["team", "read", "write", "share"],
		)
		if not team_rows and doc.get("siq_teams"):
			team_rows = [
				t.as_dict() if hasattr(t, "as_dict") else (t if isinstance(t, dict) else {"team": t, "read": 1, "write": 0, "share": 0})
				for t in doc.get("siq_teams")
			]

		if team_rows:
			user_teams_map = access.user_teams(user, emp)
			for tr in team_rows:
				t_name = tr.get("team")
				if t_name and t_name in user_teams_map:
					if ptype in ("read", "print", "email", "report"):
						if cint(tr.get("read", 1)) or cint(tr.get("write", 0)) or cint(tr.get("share", 0)):
							return True
					elif ptype == "write":
						if cint(tr.get("write", 0)):
							return True
					elif ptype == "share":
						if cint(tr.get("share", 0)):
							return True

	# 4. Global visibility: if user's role allows Supplier Quotation
	if vis == "Global" and ptype in ("read", "print", "email", "report"):
		level, ticks, roles = access.role_access(user, "Supplier Quotation")
		if level != "None":
			return True

	# 5. Direct shares in DocShare
	share_field = ptype if ptype in ("read", "write", "share") else "read"
	if frappe.db.exists("DocShare", {"share_doctype": "Supplier Quotation", "share_name": doc.name, "user": user, share_field: 1}):
		return True

	# 6. Read access via linked Opportunity / Quotation
	if ptype in ("read", "print", "email", "report"):
		if doc.get("opportunity") and ("Opportunity", doc.opportunity) not in visited:
			try:
				from renewal_module.custom_module.page.opp_list_v3.opp_list_v3 import has_opportunity_permission
				if has_opportunity_permission(doc.opportunity, "read", user=user, visited=visited):
					return True
			except Exception:
				pass
		linked_qtn = doc.get("quotation_id") or doc.get("quotation_number")
		if linked_qtn and ("Quotation", linked_qtn) not in visited:
			try:
				from renewal_module.custom_module.page.quote_list_v3.quote_list_v3 import has_quotation_permission
				if has_quotation_permission(linked_qtn, "read", user=user, visited=visited):
					return True
			except Exception:
				pass

	return False


def get_base_fiscal_year_start():
	today = getdate(nowdate())
	return today.year if today.month >= 4 else today.year - 1


def get_fiscal_quarter_dates(today, offset_quarters=0):
	fy_year = get_base_fiscal_year_start()
	if 4 <= today.month <= 6:
		q_idx = 1
	elif 7 <= today.month <= 9:
		q_idx = 2
	elif 10 <= today.month <= 12:
		q_idx = 3
	else:
		q_idx = 4

	total_q = (fy_year * 4 + (q_idx - 1)) + offset_quarters
	target_fy_year = total_q // 4
	target_q_idx = (total_q % 4) + 1

	if target_q_idx == 1:
		return f"{target_fy_year}-04-01", f"{target_fy_year}-06-30"
	elif target_q_idx == 2:
		return f"{target_fy_year}-07-01", f"{target_fy_year}-09-30"
	elif target_q_idx == 3:
		return f"{target_fy_year}-10-01", f"{target_fy_year}-12-31"
	else:
		return f"{target_fy_year + 1}-01-01", f"{target_fy_year + 1}-03-31"


def get_timespan_range(span):
	today = getdate(nowdate())
	span = str(span or "").strip().lower()

	if span == "today":
		return str(today), str(today)
	elif span == "yesterday":
		y = today - timedelta(days=1)
		return str(y), str(y)
	elif span == "tomorrow":
		t = today + timedelta(days=1)
		return str(t), str(t)
	elif span == "this week":
		start = today - timedelta(days=today.weekday())
		end = start + timedelta(days=6)
		return str(start), str(end)
	elif span == "last week":
		start = today - timedelta(days=today.weekday() + 7)
		end = start + timedelta(days=6)
		return str(start), str(end)
	elif span == "next week":
		start = today - timedelta(days=today.weekday() - 7)
		end = start + timedelta(days=6)
		return str(start), str(end)
	elif span == "this month":
		start = today.replace(day=1)
		_, last_day = calendar.monthrange(today.year, today.month)
		end = today.replace(day=last_day)
		return str(start), str(end)
	elif span == "last month":
		first_this_month = today.replace(day=1)
		prev_month_end = first_this_month - timedelta(days=1)
		start = prev_month_end.replace(day=1)
		return str(start), str(prev_month_end)
	elif span == "next month":
		_, last_day = calendar.monthrange(today.year, today.month)
		next_month_start = today.replace(day=last_day) + timedelta(days=1)
		_, next_last_day = calendar.monthrange(next_month_start.year, next_month_start.month)
		return str(next_month_start), str(next_month_start.replace(day=next_last_day))
	elif span == "last 6 months":
		start = today - timedelta(days=182)
		return str(start), str(today)
	elif span in ("this quarter", "this fiscal quarter"):
		return get_fiscal_quarter_dates(today, offset_quarters=0)
	elif span in ("last quarter", "last fiscal quarter"):
		return get_fiscal_quarter_dates(today, offset_quarters=-1)
	elif span in ("next quarter", "next fiscal quarter"):
		return get_fiscal_quarter_dates(today, offset_quarters=1)
	elif span in ("this year", "this fiscal year", "current year", "current fiscal year"):
		sy = get_base_fiscal_year_start()
		return f"{sy}-04-01", f"{sy + 1}-03-31"
	elif span in ("last year", "last fiscal year", "previous year", "previous fiscal year"):
		sy = get_base_fiscal_year_start() - 1
		return f"{sy}-04-01", f"{sy + 1}-03-31"
	elif span in ("next year", "next fiscal year"):
		sy = get_base_fiscal_year_start() + 1
		return f"{sy}-04-01", f"{sy + 1}-03-31"
	elif span in ("this calendar year", "current calendar year"):
		return f"{today.year}-01-01", f"{today.year}-12-31"
	elif span in ("last calendar year", "previous calendar year"):
		return f"{today.year - 1}-01-01", f"{today.year - 1}-12-31"
	elif span == "next calendar year":
		return f"{today.year + 1}-01-01", f"{today.year + 1}-12-31"
	elif span.startswith("last ") and "day" in span:
		m = re.search(r"\d+", span)
		days = int(m.group(0)) if m else 30
		return str(today - timedelta(days=days)), str(today)
	elif span.startswith("next ") and "day" in span:
		m = re.search(r"\d+", span)
		days = int(m.group(0)) if m else 30
		return str(today), str(today + timedelta(days=days))

	return None, None


def build_sql_condition(table_sql, col_name, op, val, param_prefix, params):
	col_sql = f"{table_sql}.`{col_name}`"
	op_lower = str(op or "").strip().lower()
	op_lower = OP_ALIAS_MAP.get(op_lower, op_lower)

	if op_lower in ("descendants of", "descendants of (inclusive)", "not descendants of", "ancestors of", "not ancestors of"):
		ref_doctype = None
		try:
			f_meta = frappe.get_meta("Supplier Quotation").get_field(col_name)
			ref_doctype = f_meta.options if f_meta and f_meta.fieldtype == "Link" else None
		except Exception:
			pass

		nodes = []
		if ref_doctype and val:
			try:
				from frappe.database.query import get_nested_set_hierarchy_result
				nodes = get_nested_set_hierarchy_result(ref_doctype, str(val).strip(), op_lower)
			except Exception:
				nodes = []

		if not nodes and op_lower == "descendants of (inclusive)":
			nodes = [str(val).strip()]

		if not nodes:
			return "1=1" if "not" in op_lower else "1=0"

		placeholders = []
		for j, it in enumerate(nodes):
			p_key = f"{param_prefix}_ns_{j}"
			params[p_key] = it
			placeholders.append(f"%({p_key})s")

		if "not" in op_lower:
			return f"{col_sql} NOT IN ({', '.join(placeholders)})"
		else:
			return f"{col_sql} IN ({', '.join(placeholders)})"

	if op_lower == "fiscal year":
		fy_val = str(val or "").strip()
		fy_data = frappe.db.get_value("Fiscal Year", fy_val, ["year_start_date", "year_end_date"], as_dict=True)
		if not fy_data:
			try:
				from erpnext.accounts.utils import get_fiscal_year
				fy = get_fiscal_year(date=nowdate())
				fy_data = {"year_start_date": fy[1], "year_end_date": fy[2]}
			except Exception:
				pass
		if fy_data:
			p_from = f"{param_prefix}_fy_from"
			p_to = f"{param_prefix}_fy_to"
			params[p_from] = f"{fy_data['year_start_date']} 00:00:00"
			params[p_to] = f"{fy_data['year_end_date']} 23:59:59"
			return f"{col_sql} BETWEEN %({p_from})s AND %({p_to})s"
		return None

	if op_lower == "is":
		if str(val).strip().lower() == "set":
			return f"({col_sql} IS NOT NULL AND {col_sql} != '')"
		else:
			return f"({col_sql} IS NULL OR {col_sql} = '')"

	if op_lower in ("like", "not like"):
		v_str = str(val or "")
		params[param_prefix] = v_str if "%" in v_str else f"%{v_str}%"
		return f"{col_sql} {op_lower.upper()} %({param_prefix})s"

	if op_lower in ("in", "not in"):
		if isinstance(val, (list, tuple)):
			raw_items = list(val)
		elif isinstance(val, str):
			raw_items = [x.strip() for x in val.split(",") if x.strip()]
		else:
			raw_items = [val] if val is not None else []
		non_null = [str(x).strip() for x in raw_items if x is not None and str(x).strip()]
		has_null = any(x is None or str(x).strip() == "" for x in raw_items)
		parts = []
		if non_null:
			placeholders = []
			for j, it in enumerate(non_null):
				p_key = f"{param_prefix}_{j}"
				params[p_key] = it
				placeholders.append(f"%({p_key})s")
			parts.append(f"{col_sql} {op_lower.upper()} ({', '.join(placeholders)})")
		if has_null:
			if op_lower == "in":
				parts.append(f"({col_sql} IS NULL OR {col_sql} = '')")
			else:
				parts.append(f"({col_sql} IS NOT NULL AND {col_sql} != '')")
		if not parts:
			return None
		joiner = " OR " if op_lower == "in" else " AND "
		return f"({joiner.join(parts)})"

	if op_lower == "timespan":
		start_date, end_date = get_timespan_range(val)
		if not start_date or not end_date:
			return None
		p_from = f"{param_prefix}_ts_from"
		p_to = f"{param_prefix}_ts_to"
		params[p_from] = f"{start_date} 00:00:00"
		params[p_to] = f"{end_date} 23:59:59"
		return f"{col_sql} BETWEEN %({p_from})s AND %({p_to})s"

	if op_lower == "between":
		v1, v2 = "", ""
		if isinstance(val, (list, tuple)):
			if len(val) >= 2:
				v1, v2 = str(val[0] or "").strip(), str(val[1] or "").strip()
			elif len(val) == 1:
				v1 = str(val[0] or "").strip()
		elif isinstance(val, str) and "," in val:
			parts = val.split(",", 1)
			v1, v2 = parts[0].strip(), parts[1].strip()
		elif isinstance(val, dict):
			v1, v2 = str(val.get("from") or "").strip(), str(val.get("to") or "").strip()
		else:
			v1 = str(val or "").strip()

		if v1 and v2:
			p_from = f"{param_prefix}_b_from"
			p_to = f"{param_prefix}_b_to"
			params[p_from] = v1
			params[p_to] = f"{v2} 23:59:59" if (len(v2) == 10 and "-" in v2) else v2
			return f"{col_sql} BETWEEN %({p_from})s AND %({p_to})s"
		elif v1:
			p_from = f"{param_prefix}_b_from"
			params[p_from] = v1
			return f"{col_sql} >= %({p_from})s"
		elif v2:
			p_to = f"{param_prefix}_b_to"
			params[p_to] = f"{v2} 23:59:59" if (len(v2) == 10 and "-" in v2) else v2
			return f"{col_sql} <= %({p_to})s"
		return None

	if op_lower in ("=", "!=", ">", "<", ">=", "<="):
		params[param_prefix] = val
		if table_sql == "`tabSupplier Quotation`" and col_name in ("creation", "modified") and isinstance(val, str) and len(val.strip()) == 10 and "-" in val:
			return f"DATE({col_sql}) {op_lower} %({param_prefix})s"
		return f"{col_sql} {op_lower} %({param_prefix})s"

	return None


def _parse_sq_list_arg(val):
	"""Normalize a JSON-encoded list or comma-separated string into a stripped list."""
	if not val:
		return []
	if isinstance(val, str):
		try:
			parsed = json.loads(val)
			val = parsed if isinstance(parsed, list) else [val]
		except Exception:
			val = [s.strip() for s in val.split(",") if s.strip()]
	return [str(v).strip() for v in val if v is not None and str(v).strip()]


def _build_sq_filter_conditions(
	perm_cond="",
	status=None,
	supplier=None,
	suppliers=None,
	ids=None,
	owners=None,
	search=None,
	advanced_filters=None,
	include_status=True,
	param_prefix="",
):
	"""Build parameterized SQL WHERE clauses and track whether non-status user filters are active."""
	if isinstance(advanced_filters, str):
		try:
			advanced_filters = json.loads(advanced_filters)
		except Exception:
			advanced_filters = []
	advanced_filters = advanced_filters or []

	has_docstatus_filter = any(
		isinstance(c, (list, tuple)) and len(c) >= 3 and (
			(len(c) >= 4 and str(c[0] or "Supplier Quotation").strip() == "Supplier Quotation" and str(c[1]).strip() == "docstatus")
			or (len(c) == 3 and str(c[0]).strip() == "docstatus")
		)
		for c in advanced_filters
	)

	if has_docstatus_filter or (include_status and str(status or "").strip() == "Cancelled"):
		conditions = ["1=1"]
	else:
		conditions = ["docstatus < 2"]
	values = {}
	has_user_filters = False

	if perm_cond:
		conditions.append(perm_cond)

	# Quick / KPI status filter
	if include_status and status and status != "All":
		status_val = str(status).strip()
		if status_val == "Expiring Soon":
			values[f"{param_prefix}exp_today"] = nowdate()
			conditions.append(
				f"valid_till IS NOT NULL AND valid_till >= %({param_prefix}exp_today)s "
				f"AND valid_till <= DATE_ADD(%({param_prefix}exp_today)s, INTERVAL 7 DAY)"
			)
		elif status_val == "Submitted":
			conditions.append("(docstatus = 1 OR status = 'Submitted')")
		elif status_val == "Draft":
			conditions.append("(docstatus = 0 AND status = 'Draft')")
		else:
			conditions.append(f"status = %({param_prefix}status)s")
			values[f"{param_prefix}status"] = status_val

	# Suppliers filter (multi or single)
	supplier_list = _parse_sq_list_arg(suppliers)
	if supplier_list:
		key = f"{param_prefix}suppliers"
		conditions.append(f"supplier IN %({key})s")
		values[key] = tuple(supplier_list)
		has_user_filters = True
	elif supplier and supplier != "All":
		key = f"{param_prefix}supplier"
		conditions.append(f"supplier = %({key})s")
		values[key] = supplier
		has_user_filters = True

	# Specific IDs filter
	id_list = _parse_sq_list_arg(ids)
	if id_list:
		key = f"{param_prefix}ids"
		conditions.append(f"name IN %({key})s")
		values[key] = tuple(id_list)
		has_user_filters = True

	# Owners filter
	owner_list = _parse_sq_list_arg(owners)
	if owner_list:
		key = f"{param_prefix}owners"
		conditions.append(f"owner IN %({key})s")
		values[key] = tuple(owner_list)
		has_user_filters = True

	# Search filter
	if search and str(search).strip():
		key = f"{param_prefix}search"
		conditions.append(f"""(
			name LIKE %({key})s OR
			supplier LIKE %({key})s OR
			supplier_name LIKE %({key})s OR
			opportunity LIKE %({key})s OR
			quotation_id LIKE %({key})s OR
			quotation_number LIKE %({key})s
		)""")
		values[key] = f"%{str(search).strip()}%"
		has_user_filters = True

	# Advanced Filters (full opp_list_v3 dynamic engine)
	if advanced_filters:
		meta = frappe.get_meta("Supplier Quotation")
		valid_parent_fields = {f.fieldname for f in meta.fields} | {"name", "owner", "creation", "modified", "modified_by", "status", "title", "docstatus"}
		child_tables = {f.options: f.fieldname for f in meta.fields if f.fieldtype == "Table" and f.options}

		for idx, cond in enumerate(advanced_filters):
			if not isinstance(cond, (list, tuple)) or len(cond) < 3:
				continue

			if len(cond) >= 4:
				dt = str(cond[0] or "Supplier Quotation").strip()
				fn = str(cond[1]).strip()
				op = str(cond[2]).strip().lower()
				val = cond[3]
			elif ":" in str(cond[0]):
				parts = str(cond[0]).split(":", 1)
				dt, fn = parts[0].strip(), parts[1].strip()
				op = str(cond[1]).strip().lower()
				val = cond[2]
			else:
				dt = "Supplier Quotation"
				fn = str(cond[0]).strip()
				op = str(cond[1]).strip().lower()
				val = cond[2]

			# Exclude status filters when building KPI / status-facet conditions (matching opp_list_v3)
			if not include_status and dt == "Supplier Quotation" and fn == "status":
				continue

			op = OP_ALIAS_MAP.get(op, op)
			if op not in VALID_ADV_OPS:
				continue

			param_key = f"{param_prefix}adv_{idx}"

			if dt == "Supplier Quotation" or dt not in child_tables:
				if fn not in valid_parent_fields:
					continue
				cond_sql = build_sql_condition("`tabSupplier Quotation`", fn, op, val, param_key, values)
				if cond_sql:
					conditions.append(cond_sql)
					has_user_filters = True
			else:
				try:
					cm = frappe.get_meta(dt)
					valid_child_fields = {f.fieldname for f in cm.fields} | {"name", "owner", "creation", "modified"}
					if fn not in valid_child_fields:
						continue
					child_cond = build_sql_condition(f"`tab{dt}`", fn, op, val, param_key, values)
					if child_cond:
						conditions.append(f"EXISTS (SELECT 1 FROM `tab{dt}` WHERE `tab{dt}`.parent = `tabSupplier Quotation`.name AND {child_cond})")
						has_user_filters = True
				except Exception:
					pass

	return " AND ".join(conditions), values, has_user_filters


@frappe.whitelist()
def get_supplier_quotation_list_data(status=None, supplier=None, suppliers=None, ids=None, owners=None, search=None, sort_field=None, sort_order=None, page=1, page_size=20, advanced_filters=None):
	"""
	Fetch paginated Supplier Quotations with dynamic KPI statistics, status counts, and filter metadata.
	"""
	try:
		page = cint(page) or 1
		page_size = cint(page_size) or 20
		start = (page - 1) * page_size

		perm_cond = get_user_sq_permission(frappe.session.user)

		where_clause, values, _ = _build_sq_filter_conditions(
			perm_cond=perm_cond,
			status=status,
			supplier=supplier,
			suppliers=suppliers,
			ids=ids,
			owners=owners,
			search=search,
			advanced_filters=advanced_filters,
			include_status=True,
			param_prefix="",
		)

		valid_sort_fields = {
			"valid": "valid_till",
			"valid_till": "valid_till",
			"date": "transaction_date",
			"total": "grand_total",
			"grand_total": "grand_total",
			"name": "name",
			"supplier": "supplier",
			"status": "status",
			"creation": "creation",
			"modified": "modified"
		}
		sort_col = valid_sort_fields.get(sort_field, "creation")
		sort_dir = "ASC" if str(sort_order).upper() == "ASC" else "DESC"
		order_by = f"ORDER BY {sort_col} {sort_dir}"

		# Query total matching count
		count_query = f"SELECT COUNT(*) FROM `tabSupplier Quotation` WHERE {where_clause}"
		total_count = frappe.db.sql(count_query, values)[0][0]

		# Fetch records
		data_query = f"""
			SELECT
				name, supplier, supplier_name, status, grand_total, net_total,
				valid_till, transaction_date, owner, creation, modified, company,
				currency, opportunity, quotation_id, quotation_number
			FROM `tabSupplier Quotation`
			WHERE {where_clause}
			{order_by}
			LIMIT %(limit)s OFFSET %(offset)s
		"""
		values["limit"] = page_size
		values["offset"] = start

		records = frappe.db.sql(data_query, values, as_dict=True)

		today = getdate(nowdate())

		# Process records to add relative validity, subject, and formatted currency
		for r in records:
			if r.valid_till:
				diff = date_diff(r.valid_till, today)
				r["days_left"] = diff
				if diff < 0:
					r["valid_status"] = "Expired"
					r["valid_text"] = f"Expired {abs(diff)}d ago"
				elif diff == 0:
					r["valid_status"] = "Today"
					r["valid_text"] = "Expires today"
				else:
					r["valid_status"] = "Valid"
					r["valid_text"] = f"In {diff} days"
			else:
				r["days_left"] = None
				r["valid_status"] = "No Date"
				r["valid_text"] = "No validity date"

			# Linked context subject
			subject_parts = []
			if r.opportunity:
				subject_parts.append(r.opportunity)
			if r.quotation_id or r.quotation_number:
				subject_parts.append(r.quotation_id or r.quotation_number)
			r["linked_ref"] = " · ".join(subject_parts)

			# Owner display name
			r["owner_name"] = frappe.db.get_value("User", r.owner, "full_name") or r.owner or "Admin"

		# Dynamic KPIs & status facet counts respecting applied non-status filters (matching opp_list_v3)
		kpi_where, kpi_params, has_user_filters = _build_sq_filter_conditions(
			perm_cond=perm_cond,
			status=None,
			supplier=supplier,
			suppliers=suppliers,
			ids=ids,
			owners=owners,
			search=search,
			advanced_filters=advanced_filters,
			include_status=False,
			param_prefix="kpi_",
		)
		kpis = compute_kpis(perm_cond=perm_cond, kpi_where=kpi_where, kpi_params=kpi_params)
		kpi_context = "filtered" if has_user_filters else "all"
		kpi_context_label = "Filtered" if has_user_filters else "All Quotations"

		# Dynamic Status counts with color mapping (respecting applied non-status filters)
		status_colors = {
			"Draft": "#f59e0b",
			"Submitted": "#047857",
			"Expired": "#b91c1c",
			"Cancelled": "#64748b"
		}
		raw_st_counts = frappe.db.sql(f"""
			SELECT status, COUNT(*) as count
			FROM `tabSupplier Quotation`
			WHERE {kpi_where}
			GROUP BY status
		""", kpi_params, as_dict=True)
		statuses = []
		for st in raw_st_counts:
			statuses.append({
				"status": st.status,
				"count": st.count,
				"color": status_colors.get(st.status, "#4f46e5")
			})

		facet_where = "docstatus < 2" + (f" AND {perm_cond}" if perm_cond else "")

		# Fetch unique suppliers with counts for filter options
		suppliers_query = f"""
			SELECT supplier, supplier_name, COUNT(*) as count
			FROM `tabSupplier Quotation`
			WHERE {facet_where}
			GROUP BY supplier
			ORDER BY count DESC
			LIMIT 50
		"""
		available_suppliers = frappe.db.sql(suppliers_query, as_dict=True)

		# Fetch unique owners with counts for filter options
		owners_query = f"""
			SELECT owner, COUNT(*) as count
			FROM `tabSupplier Quotation`
			WHERE {facet_where}
			GROUP BY owner
			ORDER BY count DESC
			LIMIT 30
		"""
		available_owners_raw = frappe.db.sql(owners_query, as_dict=True)
		available_owners = []
		for ow in available_owners_raw:
			full_name = frappe.db.get_value("User", ow.owner, "full_name") or ow.owner
			available_owners.append({
				"owner": ow.owner,
				"full_name": full_name,
				"count": ow.count
			})

		return {
			"records": records,
			"total_count": total_count,
			"page": page,
			"page_size": page_size,
			"kpis": kpis,
			"kpi_context": kpi_context,
			"kpi_context_label": kpi_context_label,
			"statuses": statuses,
			"available_suppliers": available_suppliers,
			"available_owners": available_owners
		}
	except Exception as e:
		frappe.log_error(title="Supplier Quotation List Error", message=frappe.get_traceback())
		return {"error": str(e), "records": [], "total_count": 0, "kpis": {}, "kpi_context": "all", "kpi_context_label": "All Quotations", "statuses": [], "available_suppliers": [], "available_owners": []}


def compute_kpis(perm_cond="", kpi_where=None, kpi_params=None):
	if kpi_where is None:
		kpi_where = "docstatus < 2" + (f" AND {perm_cond}" if perm_cond else "")
	params = dict(kpi_params or {})
	params["kpi_today"] = nowdate()
	rows = frappe.db.sql(f"""
		SELECT
			COUNT(*) AS total_count,
			COALESCE(SUM(grand_total), 0) AS total_value,
			SUM(CASE WHEN docstatus = 0 AND status = 'Draft' THEN 1 ELSE 0 END) AS draft_count,
			COALESCE(SUM(CASE WHEN docstatus = 0 AND status = 'Draft' THEN grand_total ELSE 0 END), 0) AS draft_value,
			SUM(CASE WHEN docstatus = 1 OR status = 'Submitted' THEN 1 ELSE 0 END) AS submitted_count,
			COALESCE(SUM(CASE WHEN docstatus = 1 OR status = 'Submitted' THEN grand_total ELSE 0 END), 0) AS submitted_value,
			SUM(CASE WHEN valid_till IS NOT NULL AND valid_till >= %(kpi_today)s AND valid_till <= DATE_ADD(%(kpi_today)s, INTERVAL 7 DAY) THEN 1 ELSE 0 END) AS expiring_count,
			COALESCE(SUM(CASE WHEN valid_till IS NOT NULL AND valid_till >= %(kpi_today)s AND valid_till <= DATE_ADD(%(kpi_today)s, INTERVAL 7 DAY) THEN grand_total ELSE 0 END), 0) AS expiring_value
		FROM `tabSupplier Quotation`
		WHERE {kpi_where}
	""", params, as_dict=True)
	r = rows[0] if rows else {}

	return {
		"total_count": cint(r.get("total_count") or 0),
		"total_value": flt(r.get("total_value") or 0),
		"draft_count": cint(r.get("draft_count") or 0),
		"draft_value": flt(r.get("draft_value") or 0),
		"submitted_count": cint(r.get("submitted_count") or 0),
		"submitted_value": flt(r.get("submitted_value") or 0),
		"expiring_count": cint(r.get("expiring_count") or 0),
		"expiring_value": flt(r.get("expiring_value") or 0),
	}


@frappe.whitelist()
def get_supplier_quotation_detail(name):
	"""
	Fetch complete detail of a Supplier Quotation matching the reference design:
	including items, taxes, supplier info & performance, activity comments,
	deal flow timeline, competitor price comparison matrix, and terms breakdown.
	"""
	if not name:
		frappe.throw(_("Supplier Quotation ID is required"))

	doc = frappe.get_doc("Supplier Quotation", name)
	curr_user = frappe.session.user

	if not has_sq_permission(doc, "read", user=curr_user):
		frappe.throw(_("Not permitted to view this Supplier Quotation"), frappe.PermissionError)

	doc_dict = doc.as_dict()
	doc_dict["owner_name"] = _uname(doc.owner)
	doc_dict["siq_visibility"] = doc.get("siq_visibility") or "Private"
	try:
		doc_dict["siq_teams"] = frappe.get_all(
			"SaleIQ Record Team",
			filters={"parenttype": "Supplier Quotation", "parent": name, "parentfield": "siq_teams"},
			fields=["team", "read", "write", "share"],
			order_by="idx asc",
		)
	except Exception:
		pass
	doc_dict["_can_write"] = 1 if has_sq_permission(doc, "write", user=curr_user) else 0
	doc_dict["_can_share"] = 1 if has_sq_permission(doc, "share", user=curr_user) else 0

	today = getdate(nowdate())
	total_days = 7
	if doc.valid_till and doc.transaction_date:
		total_days = max(1, date_diff(doc.valid_till, doc.transaction_date))
	elif doc.valid_till:
		total_days = max(1, date_diff(doc.valid_till, today) + 2)

	doc_dict["total_validity_days"] = total_days

	if doc.valid_till:
		diff = date_diff(doc.valid_till, today)
		doc_dict["days_left"] = diff
		doc_dict["is_expired"] = diff < 0
		days_passed = max(0, total_days - max(0, diff))
		doc_dict["validity_pct"] = min(100, int((days_passed / float(total_days)) * 100)) if total_days else 50
	else:
		doc_dict["days_left"] = 5
		doc_dict["is_expired"] = False
		doc_dict["validity_pct"] = 65

	# Supplier Info, Contact & Address (Direct extraction from Supplier Quotation doc, matching opp_list_v3 / quote_list_v3)
	supplier_data = {}
	if doc.supplier:
		supp_fields = frappe.db.get_value(
			"Supplier",
			doc.supplier,
			["supplier_name", "supplier_group", "supplier_type", "pan", "tax_id", "website"],
			as_dict=True
		)
		if supp_fields:
			supplier_data.update(supp_fields)

	# 1. Contacts Extraction: Prioritize child table `contacts_list` (Renewal Contacts)
	raw_contacts = doc.get("contacts_list") or doc.get("contact_list") or []
	if not raw_contacts and doc.name:
		raw_contacts = frappe.get_all(
			"Renewal Contacts",
			filters={"parent": doc.name},
			fields=["name", "user_name", "email_id", "mobile_no", "designation", "poc"],
			order_by="idx asc, creation asc"
		)

	primary_contact_ref = (doc.get("contact_person") or "").strip()
	contacts = []

	if raw_contacts:
		c_user_names = [r.get("user_name") for r in raw_contacts if r.get("user_name")]
		c_map = {}
		if c_user_names:
			c_rows = frappe.get_all(
				"Contact",
				filters={"name": ["in", c_user_names]},
				fields=["name", "first_name", "last_name", "email_id", "phone", "mobile_no", "designation", "department"],
			)
			for cr in c_rows:
				full = f"{cr.first_name or ''} {cr.last_name or ''}".strip() or cr.name
				c_map[cr.name] = {
					"full_name": full,
					"email": cr.email_id or "",
					"phone": cr.mobile_no or cr.phone or "",
					"designation": cr.designation or cr.department or "",
				}

		has_poc = any(cint(r.get("poc")) for r in raw_contacts)
		for idx, row in enumerate(raw_contacts):
			u_name = row.get("user_name") or ""
			c_info = c_map.get(u_name, {})
			is_primary = False
			if cint(row.get("poc")):
				is_primary = True
			elif not has_poc and primary_contact_ref and u_name == primary_contact_ref:
				is_primary = True
			elif not has_poc and not primary_contact_ref and idx == 0:
				is_primary = True

			full_name = c_info.get("full_name") or (u_name.split("-")[0] if "-" in u_name else u_name) or "Contact Person"
			contacts.append({
				"row_name": row.get("name"),
				"name": u_name,
				"docname": u_name,
				"full_name": full_name,
				"email": row.get("email_id") or c_info.get("email") or "",
				"phone": row.get("mobile_no") or c_info.get("phone") or "",
				"designation": row.get("designation") or c_info.get("designation") or "Contact Person",
				"is_primary": is_primary,
				"poc": 1 if is_primary else 0,
			})
	elif primary_contact_ref:
		cr = frappe.db.get_value("Contact", primary_contact_ref, ["name", "first_name", "last_name", "email_id", "phone", "mobile_no", "designation", "department"], as_dict=True)
		if cr:
			full = f"{cr.first_name or ''} {cr.last_name or ''}".strip() or cr.name
			contacts.append({
				"row_name": "",
				"name": cr.name,
				"docname": cr.name,
				"full_name": doc.get("contact_display") or full,
				"email": cr.email_id or doc.get("contact_email") or "",
				"phone": cr.mobile_no or cr.phone or doc.get("contact_mobile") or "",
				"designation": cr.designation or cr.department or "Contact Person",
				"is_primary": True,
				"poc": 1,
			})
	elif doc.get("contact_display") or doc.get("contact_email") or doc.get("contact_mobile"):
		contacts.append({
			"row_name": "",
			"name": doc.get("contact_display") or "Contact",
			"docname": "",
			"full_name": doc.get("contact_display") or "Contact",
			"email": doc.get("contact_email") or "",
			"phone": doc.get("contact_mobile") or "",
			"designation": "Contact Person",
			"is_primary": True,
			"poc": 1,
		})

	# Primary contact summary for card header/compatibility
	primary_contact = next((c for c in contacts if c.get("is_primary")), contacts[0] if contacts else {})
	contact_name = primary_contact.get("full_name") or doc.get("contact_display") or ""
	contact_email = primary_contact.get("email") or doc.get("contact_email") or ""
	contact_phone = primary_contact.get("phone") or doc.get("contact_mobile") or ""
	contact_person_ref = primary_contact.get("docname") or doc.get("contact_person") or ""
	contact_desig = primary_contact.get("designation") or ""

	supplier_data["contacts"] = contacts
	doc_dict["_contacts"] = contacts
	supplier_data["contact"] = {
		"contact_person": contact_person_ref,
		"name": contact_name or doc.get("supplier_name") or doc.get("supplier") or "",
		"designation": contact_desig or supplier_data.get("supplier_type") or "Contact Person",
		"email": contact_email,
		"phone": contact_phone,
	}

	# 2. Direct Address Extraction from doc fields
	supplier_addr_ref = (doc.get("supplier_address") or "").strip()
	addr_display_html = (doc.get("address_display") or "").strip()
	addr_gstin = (doc.get("supplier_gstin") or "").strip()

	addr_line1 = ""
	addr_line2 = ""
	addr_city = ""
	addr_state = ""
	addr_pincode = ""
	addr_country = ""
	addr_title = ""

	if supplier_addr_ref and frappe.db.exists("Address", supplier_addr_ref):
		a_row = frappe.db.get_value(
			"Address",
			supplier_addr_ref,
			["name", "address_title", "address_type", "address_line1", "address_line2", "city", "state", "pincode", "country", "gstin"],
			as_dict=True
		)
		if a_row:
			addr_title = a_row.address_title or a_row.name
			addr_line1 = a_row.address_line1 or ""
			addr_line2 = a_row.address_line2 or ""
			addr_city = a_row.city or ""
			addr_state = a_row.state or ""
			addr_pincode = a_row.pincode or ""
			addr_country = a_row.country or ""
			if not addr_gstin:
				addr_gstin = a_row.gstin or ""

	# Fallback if no supplier_address set on doc
	if not supplier_addr_ref and doc.supplier:
		dl_addr = frappe.db.get_value(
			"Dynamic Link",
			{"link_doctype": "Supplier", "link_name": doc.supplier, "parenttype": "Address"},
			"parent"
		)
		if dl_addr and frappe.db.exists("Address", dl_addr):
			a_row = frappe.db.get_value(
				"Address",
				dl_addr,
				["name", "address_title", "address_type", "address_line1", "address_line2", "city", "state", "pincode", "country", "gstin"],
				as_dict=True
			)
			if a_row:
				supplier_addr_ref = a_row.name
				addr_title = a_row.address_title or a_row.name
				addr_line1 = a_row.address_line1 or ""
				addr_line2 = a_row.address_line2 or ""
				addr_city = a_row.city or ""
				addr_state = a_row.state or ""
				addr_pincode = a_row.pincode or ""
				addr_country = a_row.country or ""
				if not addr_gstin:
					addr_gstin = a_row.gstin or ""

	supplier_data["address"] = {
		"supplier_address": supplier_addr_ref,
		"address_title": addr_title,
		"address_line1": addr_line1,
		"address_line2": addr_line2,
		"city": addr_city,
		"state": addr_state,
		"pincode": addr_pincode,
		"country": addr_country,
		"gstin": addr_gstin or supplier_data.get("tax_id") or "",
		"address_display": addr_display_html,
	}

	# 3. Available contacts and addresses for supplier (for picker/change)
	all_contacts = []
	all_addresses = []
	if doc.supplier:
		c_links = frappe.get_all(
			"Dynamic Link",
			filters={"link_doctype": "Supplier", "link_name": doc.supplier, "parenttype": "Contact"},
			pluck="parent"
		)
		if c_links:
			contacts_raw = frappe.get_all(
				"Contact",
				filters={"name": ["in", c_links]},
				fields=["name", "first_name", "last_name", "email_id", "mobile_no", "phone", "designation", "department"]
			)
			for cr in contacts_raw:
				full = f"{cr.first_name or ''} {cr.last_name or ''}".strip() or cr.name
				all_contacts.append({
					"docname": cr.name,
					"name": full,
					"email": cr.email_id or "",
					"phone": cr.mobile_no or cr.phone or "",
					"designation": cr.designation or cr.department or "Contact Person",
					"is_current": (cr.name == contact_person_ref) or (full == contact_name)
				})

		a_links = frappe.get_all(
			"Dynamic Link",
			filters={"link_doctype": "Supplier", "link_name": doc.supplier, "parenttype": "Address"},
			pluck="parent"
		)
		if a_links:
			addresses_raw = frappe.get_all(
				"Address",
				filters={"name": ["in", a_links]},
				fields=["name", "address_title", "address_type", "address_line1", "address_line2", "city", "state", "pincode", "country", "gstin"]
			)
			for ar in addresses_raw:
				all_addresses.append({
					"docname": ar.name,
					"title": ar.address_title or ar.name,
					"address_type": ar.address_type or "Billing",
					"address_line1": ar.address_line1 or "",
					"address_line2": ar.address_line2 or "",
					"city": ar.city or "",
					"state": ar.state or "",
					"pincode": ar.pincode or "",
					"country": ar.country or "",
					"gstin": ar.gstin or "",
					"is_current": (ar.name == supplier_addr_ref)
				})

	supplier_data["available_contacts"] = all_contacts
	supplier_data["available_addresses"] = all_addresses
	doc_dict["supplier_details"] = supplier_data

	# Real Supplier Performance
	year_start = f"{today.year}-01-01"
	q_count = frappe.db.count("Supplier Quotation", {"supplier": doc.supplier, "creation": [">=", year_start]}) if doc.supplier else 0
	po_count = frappe.db.count("Purchase Order", {"supplier": doc.supplier, "creation": [">=", year_start], "docstatus": 1}) if doc.supplier else 0
	win_rate = int(round((po_count / q_count * 100), 0)) if q_count > 0 else "-"

	doc_dict["supplier_performance"] = {
		"quotes_received": q_count,
		"win_rate": win_rate,
		"avg_delivery": "-",
		"ontime_delivery": "-"
	}

	# Customer Quote & Opportunity details
	customer_quote_items = {}
	linked_qtn = doc.get("quotation_id") or doc.get("quotation_number")
	qtn_data = None
	if linked_qtn and frappe.db.exists("Quotation", linked_qtn):
		qtn_data = frappe.db.get_value("Quotation", linked_qtn, ["name", "net_total", "grand_total", "customer_name", "party_name", "transaction_date", "status"], as_dict=True)
		q_items = frappe.db.get_all(
			"Quotation Item",
			filters={"parent": linked_qtn},
			fields=["item_code", "rate", "qty", "amount"]
		)
		for qi in q_items:
			customer_quote_items[qi.item_code] = qi

	opp_data = None
	if doc.opportunity and frappe.db.exists("Opportunity", doc.opportunity):
		opp_data = frappe.db.get_value("Opportunity", doc.opportunity, ["name", "title", "customer_name", "party_name", "status", "opportunity_amount", "creation", "expected_closing"], as_dict=True)

	customer_name = (
		(qtn_data and (qtn_data.get("customer_name") or qtn_data.get("party_name"))) or
		(opp_data and (opp_data.get("customer_name") or opp_data.get("party_name"))) or
		""
	)
	opp_title = (opp_data and opp_data.get("title")) or ""
	cust_quote_net = flt(qtn_data.get("net_total") or qtn_data.get("grand_total") or 0) if qtn_data else 0
	margin_at_rates = cust_quote_net - flt(doc.net_total or 0) if cust_quote_net > flt(doc.net_total or 0) else 0

	doc_dict["source_info"] = {
		"customer_name": customer_name,
		"opportunity_id": doc.opportunity or "",
		"opportunity_title": opp_title,
		"opportunity_stage": (opp_data and opp_data.get("status")) or "",
		"opportunity_close": format_date(opp_data.get("expected_closing"), "dd MMM") if opp_data and opp_data.get("expected_closing") else "",
		"quotation_id": linked_qtn or "",
		"quotation_amount": cust_quote_net,
		"margin_at_rates": margin_at_rates
	}

	# Dynamic Price Comparison Matrix & Competitor Lookup
	items_list = doc_dict.get("items", [])
	comp_matrix = {
		"has_data": False,
		"against_qtn": linked_qtn or doc.opportunity or "",
		"this_supplier": doc.supplier_name or doc.supplier or "",
		"other_supplier": "",
		"other_sq_id": "",
		"total_quotes": 1,
		"items": [],
		"this_net_total": flt(doc.net_total or 0),
		"other_net_total": 0,
		"net_diff": "",
		"diff_is_positive": False,
		"price_position_label": "Single source"
	}

	# Find competitor supplier quotations:
	# 1) Same quotation_id
	comp_sq_candidates = []
	if linked_qtn:
		comp_sq_candidates = frappe.db.get_all(
			"Supplier Quotation",
			filters={
				"name": ["!=", name],
				"quotation_id": linked_qtn,
				"docstatus": ["!=", 2]
			},
			fields=["name", "supplier", "supplier_name", "net_total", "grand_total", "status", "transaction_date"],
			order_by="creation desc",
			limit=10
		)

	# 2) If none by quotation_id, check same opportunity
	if not comp_sq_candidates and doc.opportunity:
		comp_sq_candidates = frappe.db.get_all(
			"Supplier Quotation",
			filters={
				"name": ["!=", name],
				"opportunity": doc.opportunity,
				"docstatus": ["!=", 2]
			},
			fields=["name", "supplier", "supplier_name", "net_total", "grand_total", "status", "transaction_date"],
			order_by="creation desc",
			limit=10
		)

	# 3) If none, check if other supplier quotes exist for the same item codes
	item_codes = [it.get("item_code") for it in items_list if it.get("item_code")]
	if not comp_sq_candidates and item_codes:
		other_parents = frappe.db.sql("""
			SELECT DISTINCT sqi.parent
			FROM `tabSupplier Quotation Item` sqi
			INNER JOIN `tabSupplier Quotation` sq ON sq.name = sqi.parent
			WHERE sqi.item_code IN %(codes)s
			  AND sqi.parent != %(cur_name)s
			  AND (sq.supplier != %(cur_supp)s OR %(cur_supp)s = '')
			  AND sq.docstatus != 2
			ORDER BY sq.transaction_date DESC, sq.creation DESC
			LIMIT 5
		""", {"codes": tuple(item_codes), "cur_name": name, "cur_supp": doc.supplier or ""}, as_dict=True)
		if other_parents:
			parent_names = [p.parent for p in other_parents]
			comp_sq_candidates = frappe.db.get_all(
				"Supplier Quotation",
				filters={"name": ["in", parent_names]},
				fields=["name", "supplier", "supplier_name", "net_total", "grand_total", "status", "transaction_date"]
			)

	other_items_by_code = {}
	other_sq = None
	if comp_sq_candidates:
		current_codes = {it.get("item_code") for it in items_list if it.get("item_code")}
		best_cand = comp_sq_candidates[0]
		best_overlap = -1
		for cand in comp_sq_candidates:
			cand_items = frappe.db.get_all("Supplier Quotation Item", filters={"parent": cand.name}, fields=["item_code"], pluck="item_code")
			overlap = len(current_codes.intersection(set(cand_items)))
			if overlap > best_overlap:
				best_overlap = overlap
				best_cand = cand
		other_sq = best_cand
		other_items_db = frappe.db.get_all(
			"Supplier Quotation Item",
			filters={"parent": other_sq.name},
			fields=["item_code", "item_name", "rate", "qty", "amount", "recommended_"]
		)
		other_items_by_code = {it.item_code: it for it in other_items_db if it.item_code}

	# Items processing
	total_buy_net = 0
	total_sell_net = 0
	comp_items = []
	sum_other_items = 0

	for idx, item in enumerate(items_list):
		item_code = item.get("item_code")
		cust_item = customer_quote_items.get(item_code)
		buy_rate = flt(item.get("rate", 0))
		qty = flt(item.get("qty", 1))

		# Determine sell rate from customer quotation
		if cust_item and flt(cust_item.get("rate")):
			selling_rate = flt(cust_item.get("rate"))
		else:
			selling_rate = 0

		item["selling_rate"] = selling_rate
		item_amount = buy_rate * qty
		item["amount"] = item_amount
		total_buy_net += item_amount
		if selling_rate > 0:
			total_sell_net += (selling_rate * qty)

		if selling_rate > 0 and selling_rate >= buy_rate:
			margin_amt = (selling_rate - buy_rate) * qty
			margin_pct = ((selling_rate - buy_rate) / selling_rate) * 100
		else:
			margin_amt = 0
			margin_pct = 0

		item["margin_amount"] = margin_amt
		item["margin_pct"] = round(margin_pct, 1) if margin_pct > 0 else 0

		# Recommendation state reflects saved user selection
		this_is_rec = bool(cint(item.get("recommended_", 0)) == 1 or cint(item.get("recommended", 0)) == 1)
		item["is_recommended"] = this_is_rec

		# Competitor price check
		other_it = other_items_by_code.get(item_code) if other_items_by_code else None
		other_is_rec = bool(cint(other_it.get("recommended_", 0)) == 1) if other_it else False

		if other_it:
			other_rate = flt(other_it.rate)
			best_is_this = (buy_rate <= other_rate)
			diff_unit = buy_rate - other_rate
			diff_total = diff_unit * qty
			diff_str = f"+₹{abs(diff_total):,.0f}" if diff_total > 0 else (f"-₹{abs(diff_total):,.0f}" if diff_total < 0 else "₹0")
			diff_unit_str = f"+₹{abs(diff_unit):,.0f}/u" if diff_unit > 0 else (f"-₹{abs(diff_unit):,.0f}/u" if diff_unit < 0 else "₹0")
			diff_is_pos = (diff_total > 0)
			sum_other_items += other_rate * qty

			if best_is_this:
				item["vs_best"] = "Best rate"
				item["is_best"] = True
			else:
				item["vs_best"] = f"+₹{abs(diff_unit):,.0f} vs best"
				item["is_best"] = False

			item["competitor_rate"] = other_rate
			item["diff_vs_best"] = diff_unit
			item["competitor_supplier"] = (other_sq.supplier_name or other_sq.supplier) if other_sq else ""

			comp_items.append({
				"name": item.get("item_name") or item_code,
				"item_code": item_code,
				"item_row_name": item.get("name"),
				"qty": qty,
				"this_rate": buy_rate,
				"other_rate": other_rate,
				"best_is_this": best_is_this,
				"diff": diff_str,
				"diff_unit_str": diff_unit_str,
				"diff_total": diff_total,
				"diff_is_positive": diff_is_pos,
				"this_is_recommended": this_is_rec,
				"other_is_recommended": other_is_rec
			})
		else:
			item["vs_best"] = ""
			item["is_best"] = True
			item["competitor_rate"] = None
			item["diff_vs_best"] = 0
			item["competitor_supplier"] = ""
			if other_sq:
				comp_items.append({
					"name": item.get("item_name") or item_code,
					"item_code": item_code,
					"item_row_name": item.get("name"),
					"qty": qty,
					"this_rate": buy_rate,
					"other_rate": None,
					"best_is_this": True,
					"diff": "-",
					"diff_unit_str": "",
					"diff_total": 0,
					"diff_is_positive": False,
					"this_is_recommended": this_is_rec,
					"other_is_recommended": False
				})

		# Tags derivation: only actual brand or group
		tags = []
		if item.get("brand"):
			tags.append({"label": item.get("brand"), "type": "brand"})
		if item.get("item_group"):
			tags.append({"label": item.get("item_group"), "type": "hw"})
		item["tags"] = tags

	if other_sq:
		other_net = flt(sum_other_items) if sum_other_items else flt(other_sq.net_total or 0)
		this_net = flt(total_buy_net) if total_buy_net else flt(doc.net_total or 0)
		net_diff = this_net - other_net
		diff_pos = (net_diff > 0)
		net_diff_str = f"+₹{abs(net_diff):,.0f}" if diff_pos else (f"-₹{abs(net_diff):,.0f}" if net_diff < 0 else "₹0")

		if diff_pos:
			price_pos_label = f"₹{abs(net_diff):,.0f} above best"
		elif net_diff < 0:
			price_pos_label = f"₹{abs(net_diff):,.0f} below best"
		else:
			price_pos_label = "Equal rates"

		comp_matrix.update({
			"has_data": True,
			"other_supplier": other_sq.supplier_name or other_sq.supplier or "",
			"other_sq_id": other_sq.name,
			"total_quotes": len(comp_sq_candidates) + 1,
			"items": comp_items,
			"other_net_total": other_net,
			"net_diff": net_diff_str,
			"diff_is_positive": diff_pos,
			"price_position_label": price_pos_label
		})

	doc_dict["price_comparison"] = comp_matrix
	doc_dict["recommended_count"] = sum(1 for it in items_list if it.get("is_recommended"))
	doc_dict["items_count"] = len(items_list)
	overall_margin_amt = total_sell_net - total_buy_net if total_sell_net > total_buy_net else 0
	overall_margin_pct = round((overall_margin_amt / total_sell_net) * 100, 1) if total_sell_net else 0
	doc_dict["calculated_margin_amt"] = overall_margin_amt
	doc_dict["calculated_margin_pct"] = overall_margin_pct

	# Activity comments - dynamic only
	comments = frappe.db.get_all(
		"Comment",
		filters={"reference_doctype": "Supplier Quotation", "reference_name": name, "comment_type": "Comment"},
		fields=["name", "comment_type", "comment_by", "content", "creation"],
		order_by="creation desc",
		limit=50
	)
	for c in comments:
		user_info = frappe.db.get_value("User", c.comment_by, ["full_name", "user_image"], as_dict=True) if c.comment_by else None
		full_name = (user_info.full_name if (user_info and user_info.full_name) else (c.comment_by or "User"))
		c["full_name"] = full_name
		c["initials"] = "".join([w[0] for w in str(full_name).split()[:2]]).upper() or "U"
		c["role_badge"] = "Owner" if c.comment_by == doc.owner else "Purchase"
		c["formatted_time"] = format_datetime(c.creation, "dd MMM, HH:mm")

	doc_dict["activity_comments"] = comments

	# Attachments - dynamic only
	attachments = frappe.db.get_all(
		"File",
		filters={"attached_to_doctype": "Supplier Quotation", "attached_to_name": name},
		fields=["name", "file_name", "file_url", "file_size", "creation"],
		order_by="creation desc"
	)
	doc_dict["attachments"] = attachments

	# Dynamic Deal Flow
	flow = []
	if doc.opportunity:
		opp_doc = frappe.db.get_value("Opportunity", doc.opportunity, ["name", "status", "creation", "customer_name"], as_dict=True)
		if opp_doc:
			flow.append({
				"stage": "Opportunity",
				"sub": f"{opp_doc.name} · {opp_doc.customer_name or customer_name or ''}".strip(" ·"),
				"badge": opp_doc.status or "Open",
				"badge_type": "blue",
				"date": format_date(opp_doc.creation, "dd MMM"),
				"state": "completed",
				"route_page": "opp-list-v3",
				"docname": opp_doc.name
			})

	if linked_qtn:
		qtn_doc = frappe.db.get_value("Quotation", linked_qtn, ["name", "status", "transaction_date", "net_total", "grand_total"], as_dict=True)
		if qtn_doc:
			amt_str = f" · ₹{flt(qtn_doc.net_total or qtn_doc.grand_total):,.0f}" if (qtn_doc.net_total or qtn_doc.grand_total) else ""
			flow.append({
				"stage": "Quotation",
				"sub": f"{qtn_doc.name}{amt_str}",
				"badge": qtn_doc.status or "Submitted",
				"badge_type": "green",
				"date": format_date(qtn_doc.transaction_date, "dd MMM") if qtn_doc.transaction_date else "",
				"state": "completed",
				"route_page": "quote-list-v3",
				"docname": qtn_doc.name
			})

	flow.append({
		"stage": "Supplier Quotation",
		"sub": f"{name} · this",
		"badge": doc.status or "Draft",
		"badge_type": "purple" if doc.status == "Submitted" else "orange",
		"date": format_date(doc.transaction_date, "dd MMM") if doc.transaction_date else "",
		"state": "active",
		"route_page": "supplier-quote-list-",
		"docname": name
	})

	cof_doc = None
	if frappe.db.table_exists("Customer Order Form"):
		cof_filter = {"quotation_id": linked_qtn} if linked_qtn else {"opportunity": doc.opportunity}
		if linked_qtn or doc.opportunity:
			cof_doc = frappe.db.get_value("Customer Order Form", cof_filter, ["name", "status", "creation"], as_dict=True)

	if cof_doc:
		flow.append({
			"stage": "Customer Order Form",
			"sub": cof_doc.name,
			"badge": cof_doc.status or "Submitted",
			"badge_type": "green",
			"date": format_date(cof_doc.creation, "dd MMM"),
			"state": "completed",
			"route_page": "cof-list-v3",
			"docname": cof_doc.name
		})
	else:
		flow.append({
			"stage": "Customer Order Form",
			"sub": "Awaiting customer PO",
			"badge": "Pending",
			"badge_type": "gray",
			"date": "",
			"state": "pending",
			"route_page": "cof-list-v3",
			"docname": ""
		})

	po_doc = frappe.db.get_value(
		"Purchase Order",
		{"ref_sq": name, "docstatus": ["!=", 2]},
		["name", "status", "transaction_date"],
		as_dict=True
	)
	if not po_doc:
		po_parent = frappe.db.get_value("Purchase Order Item", {"supplier_quotation": name, "docstatus": ["!=", 2]}, "parent")
		if po_parent:
			po_doc = frappe.db.get_value("Purchase Order", po_parent, ["name", "status", "transaction_date"], as_dict=True)
	if po_doc:
		flow.append({
			"stage": "Purchase Order",
			"sub": po_doc.name,
			"badge": po_doc.status or "Submitted",
			"badge_type": "green",
			"date": format_date(po_doc.transaction_date, "dd MMM") if po_doc.transaction_date else "",
			"state": "completed",
			"route_page": "Form/Purchase Order",
			"docname": po_doc.name
		})
	else:
		flow.append({
			"stage": "Purchase Order",
			"sub": f"To {doc.supplier_name or doc.supplier or 'Supplier'}",
			"badge": "Pending",
			"badge_type": "gray",
			"date": "",
			"state": "pending",
			"route_page": "",
			"docname": ""
		})

	doc_dict["deal_flow"] = flow

	# Terms Breakdown
	pay_terms_val = doc.payment_terms_template or ""
	if not pay_terms_val and doc.supplier:
		pay_terms_val = frappe.db.get_value("Supplier", doc.supplier, "payment_terms") or ""
	if not pay_terms_val and doc.tc_name and "standard" not in doc.tc_name.lower():
		pay_terms_val = doc.tc_name
	if not pay_terms_val:
		pay_terms_val = "Immediate / 30 Days Credit"

	doc_dict["payment_terms_template"] = pay_terms_val
	sched = [ps.as_dict() for ps in (doc.payment_schedule or [])]
	if not sched and doc.payment_terms_template and frappe.db.exists("Payment Terms Template", doc.payment_terms_template):
		try:
			pt_doc = frappe.get_doc("Payment Terms Template", doc.payment_terms_template)
			total_amt = flt(doc.grand_total or doc.net_total or 0)
			for t in pt_doc.terms:
				portion = flt(t.invoice_portion or 0)
				amt = round(total_amt * (portion / 100.0), 2)
				sched.append({
					"payment_term": t.payment_term or t.description or doc.payment_terms_template,
					"description": t.description or t.payment_term or "",
					"invoice_portion": portion,
					"credit_days": cint(t.credit_days or 0),
					"payment_amount": amt
				})
		except Exception:
			pass
	if not sched:
		sched.append({
			"payment_term": pay_terms_val,
			"description": pay_terms_val,
			"invoice_portion": 100.0,
			"credit_days": 30 if "30" in pay_terms_val else 0,
			"payment_amount": flt(doc.grand_total or doc.net_total or 0)
		})
	doc_dict["payment_schedule"] = sched

	doc_dict["terms_breakdown"] = [
		{"icon": "credit-card", "label": "Payment terms", "val": pay_terms_val},
		{"icon": "truck", "label": "Delivery", "val": "Ex-Stock / 1-2 Weeks"},
		{"icon": "box", "label": "Freight", "val": "Included"},
		{"icon": "receipt", "label": "Taxes", "val": (doc.taxes_and_charges or "GST 18% extra") if (doc.taxes and len(doc.taxes) > 0) else "GST 18% Extra"},
		{"icon": "link", "label": "Licence activation", "val": "Electronic / Email"}
	]

	doc_dict["_activities"] = get_supplier_quotation_activities(name)

	return doc_dict


def _contact_from_description(description):
	"""Calls logged before the contact was linked only have its name in the description."""
	m = re.search(r"(?:Contact Person|Contact):\s*([^\n\r]+)", description or "")
	return m.group(1).strip() if m else ""


@frappe.whitelist()
def get_supplier_quotation_activities(name):
	"""Returns all notes, calls, appointments, tasks, comments, and attachments for Supplier Quotation."""
	if not name:
		return {"notes": [], "calls": [], "appointments": [], "tasks": [], "comments": [], "attachments": []}

	if not frappe.has_permission("Supplier Quotation", "read"):
		frappe.throw(_("Not permitted"), frappe.PermissionError)

	name_str = str(name).strip()

	# Notes
	notes = []
	if frappe.db.exists("DocType", "CRM Note"):
		notes = frappe.get_all(
			"CRM Note",
			filters={"parent": name_str, "parenttype": "Supplier Quotation"},
			fields=["name", "note", "added_by", "added_on"],
			order_by="added_on desc",
			limit=100
		)

	# Calls
	calls = []
	if frappe.db.exists("DocType", "Call List"):
		calls = frappe.db.sql("""
			SELECT name, owner, creation, subject, status, start_date, start_timing, end_date, end_timing, description, direction, name1, contact
			FROM `tabCall List`
			WHERE (reference = 'Supplier Quotation' AND reference_to = %(name)s)
			   OR (reference_to = %(name)s)
			ORDER BY creation DESC
			LIMIT 100
		""", {"name": name_str}, as_dict=True)

	# Appointments
	appointments = []
	if frappe.db.exists("DocType", "Appointment"):
		appointments = frappe.db.sql("""
			SELECT name, owner, creation, subject, status, scheduled_time, customer_details, customer_phone_number, customer_email, party, customer_name
			FROM `tabAppointment`
			WHERE (reference = 'Supplier Quotation' AND reference_to = %(name)s)
			   OR (reference_to = %(name)s)
			ORDER BY creation DESC
			LIMIT 100
		""", {"name": name_str}, as_dict=True)

	# Tasks
	tasks = []
	if frappe.db.exists("DocType", "Task"):
		tasks = frappe.db.sql("""
			SELECT name, owner, creation, subject, status, priority, exp_end_date, description
			FROM `tabTask`
			WHERE (reference = 'Supplier Quotation' AND reference_to = %(name)s)
			   OR (reference_to = %(name)s)
			ORDER BY creation DESC
			LIMIT 100
		""", {"name": name_str}, as_dict=True)

	# Comments
	comments = []
	if frappe.db.exists("DocType", "Comment"):
		comments = frappe.db.sql("""
			SELECT name, content, comment_type, owner, comment_by, creation
			FROM `tabComment`
			WHERE reference_doctype = 'Supplier Quotation' AND reference_name = %(name)s AND comment_type = 'Comment'
			ORDER BY creation DESC
			LIMIT 100
		""", {"name": name_str}, as_dict=True)

	# Attachments
	attachments = []
	if frappe.db.exists("DocType", "File"):
		attachments = frappe.get_all(
			"File",
			filters={"attached_to_doctype": "Supplier Quotation", "attached_to_name": name_str},
			fields=["name", "file_name", "file_url", "file_size", "creation", "owner"],
			order_by="creation desc",
			limit=100
		)

	all_users = set()
	for n in notes:
		if n.get("added_by"): all_users.add(n["added_by"])
	for cl in calls:
		if cl.get("owner"): all_users.add(cl["owner"])
	for ap in appointments:
		if ap.get("owner"): all_users.add(ap["owner"])
	for tk in tasks:
		if tk.get("owner"): all_users.add(tk["owner"])
	for c in comments:
		if c.get("owner"): all_users.add(c["owner"])
		if c.get("comment_by"): all_users.add(c["comment_by"])
	for att in attachments:
		if att.get("owner"): all_users.add(att["owner"])

	user_map = {}
	if all_users:
		u_data = frappe.get_all("User", filters={"name": ["in", list(all_users)]}, fields=["name", "full_name"])
		user_map = {u.name: (u.full_name or u.name) for u in u_data}

	contact_names = get_contact_full_names(cl.contact for cl in calls)

	return {
		"notes": [{
			"name": n.name,
			"id": n.name,
			"note": n.note or "",
			"added_by": n.added_by,
			"by": user_map.get(n.added_by) or n.added_by,
			"owner": n.added_by,
			"creation": str(n.added_on or ""),
			"type": "Note"
		} for n in notes],
		"calls": [{
			"name": cl.name,
			"id": cl.name,
			"subject": cl.subject or "Call",
			"status": cl.status or "Scheduled",
			"start_date": str(cl.start_date or ""),
			"start_timing": str(cl.start_timing or ""),
			"end_date": str(cl.end_date or ""),
			"end_timing": str(cl.end_timing or ""),
			"description": cl.description or "",
			"direction": cl.direction or "Outbound",
			"name1": cl.name1 or "",
			"contact": cl.contact or "",
			"contact_name": contact_names.get(cl.contact) or _contact_from_description(cl.description),
			"by": user_map.get(cl.owner) or cl.owner,
			"owner": cl.owner,
			"creation": str(cl.creation or ""),
			"type": "Call"
		} for cl in calls],
		"appointments": [{
			"name": ap.name,
			"id": ap.name,
			"subject": ap.subject or ap.custom_subject or "Appointment",
			"status": ap.status or "Open",
			"scheduled_time": str(ap.scheduled_time or ""),
			"details": ap.details or ap.customer_details or ap.description or "",
			"phone": ap.customer_phone_number or "",
			"email": ap.customer_email or "",
			"party": ap.party or ap.customer_name or "",
			"by": user_map.get(ap.owner) or ap.owner,
			"owner": ap.owner,
			"creation": str(ap.creation or ""),
			"type": "Appointment"
		} for ap in appointments],
		"tasks": [{
			"name": tk.name,
			"id": tk.name,
			"subject": tk.subject or "Task",
			"status": tk.status or "Open",
			"priority": tk.priority or "Medium",
			"exp_end_date": str(tk.exp_end_date or ""),
			"description": tk.description or "",
			"by": user_map.get(tk.owner) or tk.owner,
			"owner": tk.owner,
			"creation": str(tk.creation or ""),
			"type": "Task"
		} for tk in tasks],
		"comments": [{
			"name": c.name,
			"id": c.name,
			"content": c.content or "",
			"by": user_map.get(c.comment_by or c.owner) or c.comment_by or c.owner,
			"owner": c.owner or c.comment_by,
			"creation": str(c.creation or ""),
			"type": "Comment"
		} for c in comments],
		"attachments": [{
			"name": att.name,
			"id": att.name,
			"file_name": att.file_name or "",
			"file_url": att.file_url or "",
			"file_size": att.file_size or 0,
			"by": user_map.get(att.owner) or att.owner,
			"owner": att.owner,
			"creation": str(att.creation or ""),
			"type": "Attachment"
		} for att in attachments],
	}


@frappe.whitelist()
def save_supplier_quotation_crm_note(name, note, doc_id=None):
	"""Inserts or updates a CRM Note linked to Supplier Quotation."""
	if not name or not note:
		frappe.throw(_("Quotation name and note text are required"))
	if doc_id and frappe.db.exists("CRM Note", doc_id):
		n_doc = frappe.get_doc("CRM Note", doc_id)
		n_doc.note = note
		n_doc.save(ignore_permissions=True)
		return {"success": True, "name": n_doc.name, "note": note}
	else:
		n_doc = frappe.get_doc({
			"doctype": "CRM Note",
			"note": note,
			"added_by": frappe.session.user,
			"added_on": frappe.utils.now_datetime(),
			"parenttype": "Supplier Quotation",
			"parentfield": "notes",
			"parent": name,
		})
		n_doc.insert(ignore_permissions=True)
		return {"success": True, "name": n_doc.name, "note": note}


@frappe.whitelist()
def save_supplier_quotation_call(name, subject, start_date=None, start_timing=None, end_date=None, end_timing=None, status="Scheduled", direction="Outbound", duration=15, contact=None, description=None, doc_id=None):
	"""Inserts or updates a Call List record linked to Supplier Quotation."""
	if not name or not subject:
		frappe.throw(_("Quotation name and subject are required"))

	start_date = start_date or frappe.utils.nowdate()
	start_timing = start_timing or ""
	end_date = end_date or start_date
	end_timing = end_timing or ""

	sq_doc = frappe.get_value("Supplier Quotation", name, ["supplier", "supplier_name"], as_dict=True) or {}
	supp_id = sq_doc.get("supplier") or ""
	supp_name = sq_doc.get("supplier_name") or supp_id or ""

	# name1 links to Supplier when related_to == 'Supplier'
	target_supplier = supp_id if (supp_id and frappe.db.exists("Supplier", supp_id)) else (contact if frappe.db.exists("Supplier", contact or "") else supp_id)

	contact = contact.strip() if contact is not None else None
	saved_contact = frappe.db.get_value("Call List", doc_id, "contact") if doc_id else None
	if contact and contact == saved_contact:
		contact_id = saved_contact
	else:
		contact_id = _resolve_call_contact(
			frappe.get_doc("Supplier Quotation", name), contact, target_supplier, "Supplier"
		)

	# A contact that has no Contact record is kept in the description, so it is not lost
	full_desc = description or ""
	if contact and not contact_id and contact not in (target_supplier, supp_name) and contact not in full_desc:
		full_desc = f"Contact Person: {contact}\n" + full_desc

	fields_to_set = {
		"subject": subject,
		"start_date": start_date,
		"start_timing": start_timing,
		"end_date": end_date,
		"end_timing": end_timing,
		"status": status,
		"direction": direction,
		"name1": target_supplier,
		"description": full_desc.strip(),
	}
	if contact is not None:
		fields_to_set["contact"] = contact_id

	if doc_id and frappe.db.exists("Call List", doc_id):
		frappe.db.set_value("Call List", doc_id, fields_to_set)
		return {"success": True, "name": doc_id}
	else:
		c_doc = frappe.get_doc({
			"doctype": "Call List",
			"custom_date": start_date,
			"subject": subject,
			"start_date": start_date,
			"start_timing": start_timing,
			"end_date": end_date,
			"end_timing": end_timing,
			"status": status,
			"direction": direction,
			"related_to": "Supplier",
			"name1": target_supplier,
			"contact": contact_id,
			"description": full_desc.strip(),
			"reference": "Supplier Quotation",
			"reference_to": name,
		})
		c_doc.insert(ignore_permissions=True)
		return {"success": True, "name": c_doc.name}


@frappe.whitelist()
def save_supplier_quotation_appointment(name, subject, scheduled_time=None, details=None, phone=None, email=None, participants=None, doc_id=None):
	"""Inserts or updates an Appointment record linked to Supplier Quotation."""
	if not name or not subject:
		frappe.throw(_("Quotation name and subject are required"))

	sq_doc = frappe.get_value("Supplier Quotation", name, ["supplier", "supplier_name"], as_dict=True) or {}
	supp_id = sq_doc.get("supplier") or ""
	supp_name = sq_doc.get("supplier_name") or supp_id or ""
	cust_email = email or sq_doc.get("supplier_email") or frappe.session.user or "info@supplier.com"

	parts_list = []
	if participants:
		if isinstance(participants, str):
			try:
				parts_list = json.loads(participants)
			except Exception:
				parts_list = []
		elif isinstance(participants, list):
			parts_list = participants

	if doc_id and frappe.db.exists("Appointment", doc_id):
		ap = frappe.get_doc("Appointment", doc_id)
		ap.subject = subject
		ap.custom_subject = subject
		if scheduled_time:
			ap.scheduled_time = scheduled_time
		if details:
			ap.customer_details = details
			ap.details = details
		if phone:
			ap.customer_phone_number = phone
		ap.customer_email = cust_email
		if parts_list:
			ap.set("custom_participants", parts_list)
		ap.save(ignore_permissions=True)
		return {"success": True, "name": ap.name}
	else:
		ap = frappe.get_doc({
			"doctype": "Appointment",
			"subject": subject,
			"custom_subject": subject,
			"appointment_with": "Supplier",
			"party": supp_id or supp_name,
			"customer_name": supp_name,
			"customer_email": cust_email,
			"customer_phone_number": phone or "",
			"scheduled_time": scheduled_time or frappe.utils.now_datetime(),
			"status": "Open",
			"customer_details": details or "",
			"details": details or "",
			"description": details or "",
			"custom_participants": parts_list,
			"reference": "Supplier Quotation",
			"reference_to": name,
		})
		ap.insert(ignore_permissions=True)
		return {"success": True, "name": ap.name}


@frappe.whitelist()
def save_supplier_quotation_task(name, subject, priority="Medium", exp_end_date=None, description=None, users=None, doc_id=None):
	"""Inserts or updates a Task record linked to Supplier Quotation."""
	if not name or not subject:
		frappe.throw(_("Quotation name and subject are required"))

	users_list = []
	if users:
		if isinstance(users, str):
			try:
				users_list = json.loads(users)
			except Exception:
				users_list = []
		elif isinstance(users, list):
			users_list = users

	if not users_list:
		users_list = [{"user": frappe.session.user or "Administrator"}]

	if doc_id and frappe.db.exists("Task", doc_id):
		tk = frappe.get_doc("Task", doc_id)
		tk.subject = subject
		tk.priority = priority or "Medium"
		if exp_end_date:
			tk.exp_end_date = exp_end_date
		if description is not None:
			tk.description = description
		if users_list:
			tk.set("custom_users", users_list)
		tk.save(ignore_permissions=True)
		return {"success": True, "name": tk.name}
	else:
		tk = frappe.get_doc({
			"doctype": "Task",
			"subject": subject,
			"priority": priority or "Medium",
			"status": "Open",
			"exp_end_date": exp_end_date or frappe.utils.now_datetime(),
			"description": description or "",
			"custom_users": users_list,
			"reference": "Supplier Quotation",
			"reference_to": name,
		})
		tk.insert(ignore_permissions=True)
		return {"success": True, "name": tk.name}


@frappe.whitelist()
def delete_supplier_quotation_attachment(file_name):
	"""Deletes a file attachment linked to Supplier Quotation."""
	if not file_name:
		frappe.throw(_("File name is required"))

	doc_name = file_name
	if not frappe.db.exists("File", doc_name):
		found = frappe.db.get_value("File", {"file_name": file_name}, "name") or frappe.db.get_value("File", {"file_url": file_name}, "name")
		if found:
			doc_name = found
		else:
			return {"success": False, "message": _("File not found")}

	file_doc = frappe.get_doc("File", doc_name)
	file_doc.delete(ignore_permissions=True)
	return {"success": True}


@frappe.whitelist()
def update_supplier_quotation_subject(name, subject):
	"""
	Add or change the subject of a Supplier Quotation (draft or submitted).
	"""
	doc = frappe.get_doc("Supplier Quotation", name)
	if not has_sq_permission(doc, "write"):
		frappe.throw(_("Not permitted to edit Supplier Quotation"), frappe.PermissionError)
	if doc.docstatus == 2:
		frappe.throw(_("Cannot change the subject of a cancelled Supplier Quotation"))

	subject = (subject or "").strip()
	if not subject:
		frappe.throw(_("Subject is mandatory"))
	if len(subject) > 140:
		frappe.throw(_("Subject cannot be longer than 140 characters"))

	frappe.db.set_value("Supplier Quotation", name, "subject", subject)
	return {"subject": subject}


@frappe.whitelist()
def update_supplier_quotation_valid_till(name, valid_till):
	"""
	Update validity date for a Supplier Quotation.
	"""
	if not name or not valid_till:
		frappe.throw(_("Name and valid till date are required"))
	frappe.db.set_value("Supplier Quotation", name, "valid_till", valid_till)
	return {"message": _("Validity date updated"), "valid_till": valid_till}


@frappe.whitelist()
def request_validity_extension(name, extra_days=7):
	"""
	Extend the validity of a quotation by extra_days and log a comment.
	"""
	doc = frappe.get_doc("Supplier Quotation", name)
	base_date = getdate(doc.valid_till or nowdate())
	new_date = add_days(base_date, cint(extra_days))
	doc.valid_till = new_date
	doc.flags.ignore_permissions = True
	doc.flags.ignore_validate_update_after_submit = True
	frappe.db.set_value("Supplier Quotation", name, "valid_till", new_date)

	doc.add_comment(
		"Comment",
		f"Requested {extra_days}-day validity extension. New validity: {format_date(new_date, 'dd MMM yyyy')}."
	)
	return {"message": _("Validity extension requested"), "new_valid_till": str(new_date)}


@frappe.whitelist()
def create_purchase_order_from_sq(name):
	"""
	Create a Purchase Order directly from this Supplier Quotation.
	"""
	from erpnext.buying.doctype.supplier_quotation.supplier_quotation import make_purchase_order
	po_doc = make_purchase_order(name)
	po_doc.insert(ignore_permissions=True)
	return {"name": po_doc.name}


@frappe.whitelist()
def create_supplier_quotation(doc_data):
	"""
	Create a new Supplier Quotation from Wizard data.
	"""
	import re

	if isinstance(doc_data, str):
		doc_data = json.loads(doc_data)

	raw_supp = doc_data.get("supplier")
	if not raw_supp:
		frappe.throw(_("Supplier is required"))

	if not doc_data.get("supplier_attachment"):
		frappe.throw(_("Supplier Attachment is mandatory"))

	subject = (doc_data.get("subject") or "").strip()
	if not subject:
		frappe.throw(_("Subject is mandatory"))

	supplier = str(raw_supp).strip()
	# Resolve supplier docname if formatted as "Supplier Name (Supplier ID)" or supplier_name
	if not frappe.db.exists("Supplier", supplier):
		match = re.search(r"\(([^)]+)\)$", supplier)
		if match and frappe.db.exists("Supplier", match.group(1).strip()):
			supplier = match.group(1).strip()
		elif frappe.db.exists("Supplier", {"supplier_name": supplier}):
			supplier = frappe.db.get_value("Supplier", {"supplier_name": supplier}, "name")
		else:
			clean_name = re.sub(r"\s*\([^)]*\)", "", supplier).strip()
			if frappe.db.exists("Supplier", clean_name):
				supplier = clean_name
			elif frappe.db.exists("Supplier", {"supplier_name": clean_name}):
				supplier = frappe.db.get_value("Supplier", {"supplier_name": clean_name}, "name")

	if not frappe.db.exists("Supplier", supplier):
		frappe.throw(_("Supplier: {0} does not exists").format(raw_supp))

	doc = frappe.new_doc("Supplier Quotation")
	doc.subject = subject
	doc.supplier = supplier
	doc.supplier_name = frappe.db.get_value("Supplier", doc.supplier, "supplier_name") or doc.supplier
	doc.transaction_date = doc_data.get("transaction_date") or nowdate()
	doc.valid_till = doc_data.get("valid_till")
	doc.company = doc_data.get("company") or frappe.defaults.get_user_default("Company")
	doc.currency = doc_data.get("currency") or "INR"
	doc.buying_price_list = doc_data.get("buying_price_list") or "Standard Buying"

	if doc_data.get("supplier_attachment"):
		doc.supplier_attachment = doc_data.get("supplier_attachment")

	if doc_data.get("tc_name"):
		doc.tc_name = doc_data.get("tc_name")

	if doc_data.get("opportunity"):
		doc.opportunity = doc_data.get("opportunity")
	if doc_data.get("quotation_id"):
		doc.quotation_id = doc_data.get("quotation_id")
		doc.quotation_number = doc_data.get("quotation_id")
	elif doc_data.get("opportunity"):
		latest_q = frappe.db.get_value(
			"Quotation",
			{"opportunity": doc_data["opportunity"], "docstatus": ["<", 2]},
			"name",
			order_by="transaction_date desc, creation desc"
		)
		if latest_q:
			doc.quotation_id = latest_q
			doc.quotation_number = latest_q

	if doc_data.get("terms"):
		doc.terms = doc_data.get("terms")
	elif doc_data.get("notes"):
		doc.terms = doc_data.get("notes")

	ptt = doc_data.get("payment_terms_template")
	if ptt and frappe.db.exists("Payment Terms Template", ptt):
		doc.payment_terms_template = ptt
	elif doc_data.get("supplier"):
		supp_terms = frappe.db.get_value("Supplier", doc_data["supplier"], "payment_terms")
		if supp_terms and frappe.db.exists("Payment Terms Template", supp_terms):
			doc.payment_terms_template = supp_terms

	items = doc_data.get("items", [])
	if not items:
		frappe.throw(_("At least one item is required"))

	for it in items:
		item_code = it.get("item_code")
		if not item_code:
			continue
		qty = flt(it.get("qty", 1))
		rate = flt(it.get("rate", 0))

		item_meta = frappe.db.get_value("Item", item_code, ["item_name", "description", "stock_uom"], as_dict=True)
		doc.append("items", {
			"item_code": item_code,
			"item_name": it.get("item_name") or (item_meta.item_name if item_meta else item_code),
			"description": it.get("description") or (item_meta.description if item_meta else ""),
			"qty": qty,
			"uom": it.get("uom") or (item_meta.stock_uom if item_meta else "Nos"),
			"rate": rate,
			"amount": qty * rate,
			"recommended_": 1 if it.get("recommended_") or it.get("is_recommended") else 0,
			"opportunity_item": it.get("opportunity_item")
		})

	doc.flags.ignore_permissions = True
	doc.flags.ignore_mandatory = True
	doc.set_missing_values()
	doc.calculate_taxes_and_totals()

	if doc_data.get("payment_schedule_rows"):
		doc.set("payment_schedule", [])
		for ps in doc_data["payment_schedule_rows"]:
			credit_days = cint(ps.get("credit_days", 0))
			amt = flt(ps.get("amt") or ps.get("payment_amount", 0))
			due_d = frappe.utils.add_days(doc.transaction_date or nowdate(), credit_days)
			doc.append("payment_schedule", {
				"payment_term": ps.get("name") or ps.get("payment_term") or "Advance",
				"description": ps.get("due") or ps.get("description") or "",
				"invoice_portion": flt(ps.get("share") or ps.get("invoice_portion", 0)),
				"credit_days": credit_days,
				"due_date": due_d,
				"payment_amount": amt,
				"outstanding": amt,
				"base_payment_amount": amt,
				"base_outstanding": amt
			})
	elif hasattr(doc, "set_payment_schedule") and doc.payment_terms_template:
		try:
			doc.set_payment_schedule()
		except Exception:
			pass

	if frappe.get_meta("Supplier Quotation").has_field("siq_visibility"):
		vis = doc_data.get("siq_visibility")
		doc.siq_visibility = vis if vis in ("Private", "Team", "Global") else "Private"

	doc.insert()

	if doc_data.get("supplier_attachment"):
		file_url = doc_data.get("supplier_attachment")
		frappe.db.sql("""
			UPDATE `tabFile`
			SET attached_to_doctype = 'Supplier Quotation', attached_to_name = %s
			WHERE file_url = %s AND (attached_to_name IS NULL OR attached_to_name = '')
		""", (doc.name, file_url))

	return {"success": True, "name": doc.name, "message": _("Supplier Quotation created successfully")}


@frappe.whitelist()
def update_supplier_quotation_status(name, action):
	"""
	Submit or Cancel a Supplier Quotation.
	"""
	if not name:
		frappe.throw(_("Name is required"))

	doc = frappe.get_doc("Supplier Quotation", name)

	if action == "submit":
		if not frappe.has_permission("Supplier Quotation", "submit", doc):
			frappe.throw(_("Not permitted to submit Supplier Quotation"), frappe.PermissionError)
		doc.submit()
		frappe.msgprint(_("Supplier Quotation {0} submitted").format(name))
	elif action == "cancel":
		if not frappe.has_permission("Supplier Quotation", "cancel", doc):
			frappe.throw(_("Not permitted to cancel Supplier Quotation"), frappe.PermissionError)
		doc.cancel()
		frappe.msgprint(_("Supplier Quotation {0} cancelled").format(name))
	else:
		frappe.throw(_("Invalid action"))

	return {"success": True, "name": name, "status": doc.status}


@frappe.whitelist()
def update_supplier_quotation_terms(name, payment_terms_template=None, tc_name=None):
	"""
	Update Payment Terms Template or Commercial Terms on Supplier Quotation.
	"""
	if not name:
		frappe.throw(_("Name is required"))
	doc = frappe.get_doc("Supplier Quotation", name)
	if not frappe.has_permission("Supplier Quotation", "write", doc):
		frappe.throw(_("Not permitted to edit Supplier Quotation"), frappe.PermissionError)

	if payment_terms_template is not None:
		doc.payment_terms_template = payment_terms_template
		if hasattr(doc, "set_payment_schedule"):
			try:
				doc.set_payment_schedule()
			except Exception:
				pass

	if tc_name is not None:
		doc.tc_name = tc_name

	doc.flags.ignore_permissions = True
	doc.flags.ignore_mandatory = True
	doc.save()
	return {"success": True, "message": _("Terms updated successfully")}


@frappe.whitelist()
def get_payment_terms_templates():
	"""
	Returns active Payment Terms Templates for dropdown options.
	"""
	return [t.name for t in frappe.get_all("Payment Terms Template", fields=["name"], order_by="name asc")]


@frappe.whitelist()
def get_terms_and_conditions_templates():
	"""
	Returns active Terms and Conditions templates for dropdown options.
	"""
	return frappe.get_all(
		"Terms and Conditions",
		filters={"disabled": 0},
		fields=["name", "title", "buying", "terms"],
		order_by="buying desc, name asc"
	)


@frappe.whitelist()
def add_supplier_quotation_comment(name, content):
	"""
	Add a user comment to the Supplier Quotation timeline.
	"""
	if not name or not content:
		frappe.throw(_("Document name and comment content are required"))

	doc = frappe.get_doc("Supplier Quotation", name)
	comment = doc.add_comment("Comment", content.strip())

	user_info = frappe.db.get_value("User", frappe.session.user, ["full_name", "user_image"], as_dict=True)
	return {
		"name": comment.name,
		"content": comment.content,
		"comment_by": comment.comment_by,
		"full_name": user_info.full_name if user_info else comment.comment_by,
		"user_image": user_info.user_image if user_info else "",
		"formatted_time": format_datetime(comment.creation, "dd MMM yyyy, HH:mm")
	}


@frappe.whitelist()
def toggle_item_recommended(item_row_name, recommended, comment=None, sq_name=None):
	"""
	Toggle whether an item in Supplier Quotation is marked as 'recommended_' (1 or 0).
	"""
	if not item_row_name:
		frappe.throw(_("Item row name is required"))

	is_rec = 1 if cint(recommended) else 0
	frappe.db.set_value("Supplier Quotation Item", item_row_name, "recommended_", is_rec)

	added_comment = None
	if is_rec and comment and str(comment).strip():
		if not sq_name:
			sq_name = frappe.db.get_value("Supplier Quotation Item", item_row_name, "parent")
		if sq_name and frappe.db.exists("Supplier Quotation", sq_name):
			doc = frappe.get_doc("Supplier Quotation", sq_name)
			c_doc = doc.add_comment("Comment", str(comment).strip())
			user_info = frappe.db.get_value("User", frappe.session.user, ["full_name", "user_image"], as_dict=True)
			full_name = user_info.full_name if user_info else c_doc.comment_by
			added_comment = {
				"name": c_doc.name,
				"content": c_doc.content,
				"comment_by": c_doc.comment_by,
				"full_name": full_name,
				"initials": "".join([w[0] for w in full_name.split()[:2]]).upper() or "U",
				"user_image": user_info.user_image if user_info else "",
				"formatted_time": format_datetime(c_doc.creation, "dd MMM, HH:mm"),
				"role_badge": "Owner" if c_doc.comment_by == doc.owner else "Purchase"
			}

	return {
		"success": True,
		"item_row_name": item_row_name,
		"recommended_": is_rec,
		"comment": added_comment
	}


@frappe.whitelist()
def delete_supplier_quotation(name):
	"""
	Delete a draft Supplier Quotation.
	"""
	if not name:
		frappe.throw(_("Name is required"))

	doc = frappe.get_doc("Supplier Quotation", name)
	if doc.docstatus != 0:
		frappe.throw(_("Only Draft quotations can be deleted"))

	if not frappe.has_permission("Supplier Quotation", "delete", doc):
		frappe.throw(_("Not permitted to delete Supplier Quotation"), frappe.PermissionError)

	doc.delete()
	return {"success": True, "name": name}


@frappe.whitelist()
def search_suppliers(query=None):
	"""
	Lookup suppliers for auto-suggest in the new quotation form.
	"""
	conditions = ["disabled = 0"]
	values = {}
	if query:
		conditions.append("(name LIKE %(q)s OR supplier_name LIKE %(q)s OR supplier_group LIKE %(q)s)")
		values["q"] = f"%{query.strip()}%"

	where_clause = " AND ".join(conditions)
	return frappe.db.sql(f"""
		SELECT name, supplier_name, supplier_group, default_currency, payment_terms
		FROM `tabSupplier`
		WHERE {where_clause}
		ORDER BY supplier_name ASC
		LIMIT 20
	""", values, as_dict=True)


@frappe.whitelist()
def search_source_documents(doctype=None, query=None):
	"""
	Lookup Opportunities or Customer Quotations to link.
	"""
	results = []
	q_param = f"%{query.strip()}%" if query else "%"

	if not doctype or doctype == "Opportunity":
		opps = frappe.db.sql("""
			SELECT name, customer_name, title, status, creation
			FROM `tabOpportunity`
			WHERE status NOT IN ('Lost', 'Closed')
			AND (name LIKE %(q)s OR customer_name LIKE %(q)s OR title LIKE %(q)s)
			ORDER BY modified DESC
			LIMIT 15
		""", {"q": q_param}, as_dict=True)
		for o in opps:
			results.append({
				"doctype": "Opportunity",
				"name": o.name,
				"title": f"{o.name} - {o.customer_name or o.title or 'Opportunity'}",
				"subtitle": f"Status: {o.status}"
			})

	if not doctype or doctype == "Quotation":
		quotes = frappe.db.sql("""
			SELECT name, party_name, grand_total, status, transaction_date
			FROM `tabQuotation`
			WHERE docstatus < 2
			AND (name LIKE %(q)s OR party_name LIKE %(q)s)
			ORDER BY modified DESC
			LIMIT 15
		""", {"q": q_param}, as_dict=True)
		for q in quotes:
			results.append({
				"doctype": "Quotation",
				"name": q.name,
				"title": f"{q.name} - {q.party_name or 'Quotation'}",
				"subtitle": f"Total: ₹{flt(q.grand_total):,.2f} · Status: {q.status}"
			})

	return results


@frappe.whitelist()
def get_opportunity_supplier_quote_context(opportunity):
	"""
	Returns complete dynamic context for an Opportunity to pre-fill the New Supplier Quotation wizard:
	- Opportunity header: name, customer_name, title, status, currency, company, transaction_date
	- Items: code, name, description, qty, uom, selling_rate, valuation_rate/buy_rate, amount, opportunity_item
	- Linked Quotations: list of Customer Quotations for this opportunity with name, grand_total, status, date
	- Suggested Suppliers: suppliers who quoted for this opportunity or supply these items
	- Existing Supplier Quotations: list of existing SQs for this opportunity with supplier, grand_total, status, valid_till
	"""
	if not opportunity:
		return {}

	opp = frappe.get_doc("Opportunity", opportunity)
	cust_name = opp.customer_name or opp.party_name or opp.title or ""
	currency = opp.currency or "INR"
	company = opp.company or frappe.defaults.get_user_default("Company") or ""

	# Same rule as opp_list_v3: older opportunities keep their subject in the title
	subject = (opp.get("subject") or "").strip()
	if not subject and opp.title not in (opp.customer_name, opp.party_name):
		subject = (opp.title or "").strip()

	items = []
	for it in (opp.items or []):
		item_code = it.item_code
		qty = flt(it.qty or 1)
		selling_rate = flt(getattr(it, "rate", 0) or getattr(it, "standard_rate", 0))

		buy_rate = 0.0
		if item_code:
			ip = frappe.db.get_value(
				"Item Price",
				{"item_code": item_code, "buying": 1, "selling": 0},
				"price_list_rate"
			)
			if ip:
				buy_rate = flt(ip)
			elif frappe.db.exists("Item", item_code):
				val_rate = frappe.db.get_value("Item", item_code, "valuation_rate")
				if val_rate:
					buy_rate = flt(val_rate)

		items.append({
			"item_code": item_code,
			"item_name": it.item_name or item_code,
			"description": it.description or "",
			"qty": qty,
			"uom": it.uom or "Nos",
			"selling_rate": selling_rate,
			"rate": buy_rate,
			"amount": qty * buy_rate,
			"opportunity_item": it.name,
			"recommended_": 0
		})

	quotes = frappe.db.sql("""
		SELECT name, party_name, grand_total, net_total, status, transaction_date, valid_till
		FROM `tabQuotation`
		WHERE opportunity = %(opp)s AND docstatus < 2
		ORDER BY transaction_date DESC, modified DESC
		LIMIT 10
	""", {"opp": opportunity}, as_dict=True)

	sqs = frappe.db.sql("""
		SELECT name, supplier, supplier_name, grand_total, net_total, status, transaction_date, valid_till
		FROM `tabSupplier Quotation`
		WHERE opportunity = %(opp)s AND docstatus < 2
		ORDER BY transaction_date DESC, modified DESC
		LIMIT 10
	""", {"opp": opportunity}, as_dict=True)

	supplier_names = set(s.supplier for s in sqs if s.supplier)
	for it in items:
		if it.get("item_code") and frappe.db.table_exists("Item Default"):
			try:
				def_supp = frappe.db.get_value("Item Default", {"parent": it["item_code"]}, "default_supplier")
				if def_supp:
					supplier_names.add(def_supp)
			except Exception:
				pass

	suggested_suppliers = []
	if supplier_names:
		suggested_suppliers = frappe.get_all(
			"Supplier",
			filters={"name": ["in", list(supplier_names)], "disabled": 0},
			fields=["name", "supplier_name", "supplier_group", "default_currency", "payment_terms"]
		)

	return {
		"opportunity": opp.name,
		"customer_name": cust_name,
		"title": opp.title or "",
		"subject": subject,
		"status": opp.status,
		"currency": currency,
		"company": company,
		"items": items,
		"quotations": quotes,
		"existing_sqs": sqs,
		"suggested_suppliers": suggested_suppliers,
		"payment_terms_templates": [t.name for t in frappe.get_all("Payment Terms Template", fields=["name"], order_by="name asc")]
	}


@frappe.whitelist()
def get_quotation_supplier_quote_context(quotation):
	"""
	Returns complete dynamic context for a Customer Quotation to pre-fill the New Supplier Quotation wizard.
	"""
	if not quotation:
		return {}

	q = frappe.get_doc("Quotation", quotation)
	items = []
	for it in (q.items or []):
		item_code = it.item_code
		qty = flt(it.qty or 1)
		selling_rate = flt(it.rate or 0)
		buy_rate = 0.0
		if item_code:
			ip = frappe.db.get_value("Item Price", {"item_code": item_code, "buying": 1, "selling": 0}, "price_list_rate")
			if ip:
				buy_rate = flt(ip)
			elif frappe.db.exists("Item", item_code):
				vr = frappe.db.get_value("Item", item_code, "valuation_rate")
				if vr:
					buy_rate = flt(vr)

		items.append({
			"item_code": item_code,
			"item_name": it.item_name or item_code,
			"description": it.description or "",
			"qty": qty,
			"uom": it.uom or "Nos",
			"selling_rate": selling_rate,
			"rate": buy_rate,
			"amount": qty * buy_rate,
			"opportunity_item": getattr(it, "opportunity_item", None),
			"recommended_": 0
		})

	return {
		"quotation_id": q.name,
		"opportunity": q.opportunity or "",
		"customer_name": q.party_name or "",
		"currency": q.currency or "INR",
		"company": q.company or frappe.defaults.get_user_default("Company") or "",
		"items": items
	}


@frappe.whitelist()
def get_source_items(doctype, name):
	"""
	Retrieve items from an Opportunity or Customer Quotation to pre-fill the New SQ form.
	"""
	if not doctype or not name:
		return []

	items = []
	if doctype == "Quotation":
		q_doc = frappe.get_doc("Quotation", name)
		for it in q_doc.items:
			items.append({
				"item_code": it.item_code,
				"item_name": it.item_name,
				"description": it.description,
				"qty": it.qty,
				"uom": it.uom,
				"selling_rate": it.rate,
				"rate": 0.0,
				"amount": 0.0,
				"opportunity_item": getattr(it, "opportunity_item", None)
			})
	elif doctype == "Opportunity":
		opp_doc = frappe.get_doc("Opportunity", name)
		for it in opp_doc.items:
			items.append({
				"item_code": it.item_code,
				"item_name": it.item_name,
				"description": it.description,
				"qty": it.qty,
				"uom": it.uom,
				"selling_rate": flt(getattr(it, "rate", 0)),
				"rate": 0.0,
				"amount": 0.0,
				"opportunity_item": it.name
			})

	return items


@frappe.whitelist()
def search_items(query=None):
	"""
	Lookup items for adding line items manually in the New Supplier Quotation form.
	"""
	conditions = ["disabled = 0"]
	values = {}
	if query:
		conditions.append("(item_code LIKE %(q)s OR item_name LIKE %(q)s OR description LIKE %(q)s)")
		values["q"] = f"%{query.strip()}%"

	where_clause = " AND ".join(conditions)
	return frappe.db.sql(f"""
		SELECT item_code, item_name, description, stock_uom as uom, valuation_rate, standard_rate
		FROM `tabItem`
		WHERE {where_clause}
		ORDER BY item_name ASC
		LIMIT 20
	""", values, as_dict=True)


@frappe.whitelist()
def get_linkable_source_items(sq_name):
	"""
	Returns items available in the linked Opportunity or linked Customer Quotation
	for adding into the Supplier Quotation.
	Enforces: ONLY items from linked Opportunity or Quotation are allowed.
	Filters out items that are already added.
	"""
	if not sq_name:
		frappe.throw(_("Supplier Quotation name is required"))

	doc = frappe.get_doc("Supplier Quotation", sq_name)
	linked_qtn = doc.get("quotation_id") or doc.get("quotation_number")
	linked_opp = doc.get("opportunity")

	# If opp is missing but quotation has opportunity
	if not linked_opp and linked_qtn and frappe.db.exists("Quotation", linked_qtn):
		linked_opp = frappe.db.get_value("Quotation", linked_qtn, "opportunity")

	# If quotation is missing but opp has quotation
	if not linked_qtn and linked_opp and frappe.db.exists("Opportunity", linked_opp):
		linked_qtn = frappe.db.get_value("Quotation", {"opportunity": linked_opp, "docstatus": ["<", 2]}, "name")

	if not linked_qtn and not linked_opp:
		return {
			"has_source": False,
			"message": _("This Supplier Quotation is not linked to an Opportunity or Customer Quotation.")
		}

	# Existing items in SQ
	existing_codes = set()
	existing_opp_items = set()
	for it in doc.items:
		if it.item_code:
			existing_codes.add(it.item_code)
		if getattr(it, "opportunity_item", None):
			existing_opp_items.add(it.opportunity_item)

	source_items_map = {}

	# 1. Gather from Quotation Item if linked_qtn exists
	if linked_qtn and frappe.db.exists("Quotation", linked_qtn):
		q_items = frappe.db.get_all(
			"Quotation Item",
			filters={"parent": linked_qtn},
			fields=[
				"name", "item_code", "item_name", "description", "brand", "item_group",
				"qty", "uom", "stock_uom", "rate", "amount", "opportunity_item"
			],
			order_by="idx asc"
		)
		for qi in q_items:
			if not qi.item_code:
				continue
			source_items_map[qi.item_code] = {
				"item_code": qi.item_code,
				"item_name": qi.item_name or qi.item_code,
				"description": qi.description or qi.item_name or qi.item_code,
				"brand": qi.brand or "",
				"item_group": qi.item_group or "",
				"qty": flt(qi.qty, 1),
				"uom": qi.uom or qi.stock_uom or "Nos",
				"selling_rate": flt(qi.rate),
				"selling_amount": flt(qi.amount or (flt(qi.rate) * flt(qi.qty))),
				"opportunity_item": qi.opportunity_item or "",
				"source_doc": linked_qtn,
				"source_type": "Quotation"
			}

	# 2. Gather from Opportunity Item if linked_opp exists
	if linked_opp and frappe.db.exists("Opportunity", linked_opp):
		opp_items = frappe.db.get_all(
			"Opportunity Item",
			filters={"parent": linked_opp},
			fields=[
				"name", "item_code", "item_name", "description", "brand", "item_group",
				"qty", "uom", "rate", "amount", "opportunity_type", "spq_rate"
			],
			order_by="idx asc"
		)
		for oi in opp_items:
			if not oi.item_code:
				continue
			if oi.item_code in source_items_map:
				# Enrich opportunity_item link if missing
				if not source_items_map[oi.item_code].get("opportunity_item"):
					source_items_map[oi.item_code]["opportunity_item"] = oi.name
			else:
				source_items_map[oi.item_code] = {
					"item_code": oi.item_code,
					"item_name": oi.item_name or oi.item_code,
					"description": oi.description or oi.item_name or oi.item_code,
					"brand": oi.brand or "",
					"item_group": oi.item_group or "",
					"qty": flt(oi.qty, 1),
					"uom": oi.uom or "Nos",
					"selling_rate": flt(oi.rate),
					"selling_amount": flt(oi.amount or (flt(oi.rate) * flt(oi.qty))),
					"opportunity_item": oi.name,
					"opportunity_type": oi.opportunity_type or "",
					"source_doc": linked_opp,
					"source_type": "Opportunity"
				}

	total_source_items = len(source_items_map)

	# Filter out already added items
	available_items = []
	for code, s_item in source_items_map.items():
		is_added = False
		if code in existing_codes:
			is_added = True
		elif s_item.get("opportunity_item") and s_item.get("opportunity_item") in existing_opp_items:
			is_added = True

		if not is_added:
			available_items.append(s_item)

	return {
		"has_source": True,
		"source_doctype": "Quotation" if linked_qtn else "Opportunity",
		"source_name": linked_qtn or linked_opp,
		"linked_qtn": linked_qtn or "",
		"linked_opp": linked_opp or "",
		"total_source_items": total_source_items,
		"already_added_count": len(doc.items),
		"available_items": available_items
	}


@frappe.whitelist()
def add_items_to_supplier_quotation(sq_name, items):
	"""
	Adds selected items from the linked Opportunity / Quotation to the Supplier Quotation.
	Strictly validates that only items belonging to the linked Opportunity or Quotation are added.
	"""
	if not sq_name:
		frappe.throw(_("Supplier Quotation name is required"))
	if isinstance(items, str):
		try:
			items = json.loads(items)
		except Exception:
			items = []

	if not items:
		frappe.throw(_("No items selected to add"))

	doc = frappe.get_doc("Supplier Quotation", sq_name)
	if doc.docstatus == 2:
		frappe.throw(_("Cannot add items to a cancelled quotation"))

	# Validate sources
	source_info = get_linkable_source_items(sq_name)
	if not source_info.get("has_source"):
		frappe.throw(_("Cannot add items without a linked Opportunity or Quotation"))

	valid_items_map = {it["item_code"]: it for it in source_info.get("available_items", [])}
	linked_qtn = source_info.get("linked_qtn")
	linked_opp = source_info.get("linked_opp")

	allowed_codes = set(valid_items_map.keys())
	if linked_qtn:
		q_codes = frappe.db.get_all("Quotation Item", filters={"parent": linked_qtn}, pluck="item_code")
		allowed_codes.update(q_codes)
	if linked_opp:
		o_codes = frappe.db.get_all("Opportunity Item", filters={"parent": linked_opp}, pluck="item_code")
		allowed_codes.update(o_codes)

	for it in items:
		item_code = it.get("item_code")
		if not item_code or item_code not in allowed_codes:
			frappe.throw(_("Item {0} does not belong to the linked Opportunity or Quotation.").format(item_code))

		qty = flt(it.get("qty", 1))
		rate = flt(it.get("rate", 0))
		amount = flt(it.get("amount") or (qty * rate))
		desc = it.get("description") or it.get("item_name") or item_code

		brand = it.get("brand") or ""
		item_group = it.get("item_group") or ""
		uom = it.get("uom") or "Nos"
		if not brand or not item_group:
			item_meta = frappe.db.get_value("Item", item_code, ["item_name", "brand", "item_group", "stock_uom"], as_dict=True)
			if item_meta:
				brand = brand or item_meta.get("brand") or ""
				item_group = item_group or item_meta.get("item_group") or ""
				uom = uom or item_meta.get("stock_uom") or "Nos"

		doc.append("items", {
			"item_code": item_code,
			"item_name": it.get("item_name") or item_code,
			"description": desc,
			"qty": qty,
			"rate": rate,
			"price_list_rate": rate,
			"amount": amount,
			"uom": uom,
			"stock_uom": uom,
			"brand": brand,
			"item_group": item_group,
			"opportunity_item": it.get("opportunity_item") or None,
			"prevdoc_doctype": "Quotation" if linked_qtn else ("Opportunity" if linked_opp else None),
			"prevdoc_docname": linked_qtn or linked_opp or None
		})

	try:
		doc.run_method("calculate_taxes_and_totals")
	except Exception:
		net_total = sum(flt(r.amount) for r in doc.items)
		doc.total = doc.net_total = doc.base_total = doc.base_net_total = net_total
		tax_total = sum(flt(t.tax_amount) for t in (doc.taxes or []))
		doc.total_taxes_and_charges = doc.base_total_taxes_and_charges = tax_total
		doc.grand_total = doc.base_grand_total = net_total + tax_total
		doc.rounded_total = doc.base_rounded_total = round(net_total + tax_total)

	if doc.docstatus == 1:
		doc.flags.ignore_validate_update_after_submit = True
	doc.flags.ignore_activity_log = 1
	doc.save(ignore_permissions=True)
	frappe.db.commit()

	return {
		"status": "success",
		"message": _("Items added successfully"),
		"doc": get_supplier_quotation_detail(sq_name)
	}


@frappe.whitelist()
def save_supplier_quotation_items(sq_name, items):
	"""
	Bulk updates item lines (qty, rate, description) on Supplier Quotation and recalculates taxes & totals.
	"""
	if not sq_name:
		frappe.throw(_("Supplier Quotation name is required"))
	if isinstance(items, str):
		try:
			items = json.loads(items)
		except Exception:
			items = []

	doc = frappe.get_doc("Supplier Quotation", sq_name)
	if doc.docstatus == 2:
		frappe.throw(_("Cannot modify items on a cancelled quotation"))

	existing_rows = {str(r.name): r for r in doc.items if r.name}

	for it in items:
		row_name = str(it.get("name") or "")
		if row_name and row_name in existing_rows:
			row = existing_rows[row_name]
			if "qty" in it:
				row.qty = flt(it["qty"])
			if "rate" in it:
				row.rate = flt(it["rate"])
				row.price_list_rate = flt(it["rate"])
			row.amount = flt(row.qty * row.rate)
			if "description" in it:
				row.description = it["description"]

	try:
		doc.run_method("calculate_taxes_and_totals")
	except Exception:
		net_total = sum(flt(r.amount) for r in doc.items)
		doc.total = doc.net_total = doc.base_total = doc.base_net_total = net_total
		tax_total = sum(flt(t.tax_amount) for t in (doc.taxes or []))
		doc.total_taxes_and_charges = doc.base_total_taxes_and_charges = tax_total
		doc.grand_total = doc.base_grand_total = net_total + tax_total
		doc.rounded_total = doc.base_rounded_total = round(net_total + tax_total)

	if doc.docstatus == 1:
		doc.flags.ignore_validate_update_after_submit = True
	doc.flags.ignore_activity_log = 1
	doc.save(ignore_permissions=True)
	frappe.db.commit()

	return {
		"status": "success",
		"message": _("Items updated successfully"),
		"doc": get_supplier_quotation_detail(sq_name)
	}


@frappe.whitelist()
def update_supplier_quotation_item(sq_name, item_row_name, qty=None, rate=None, description=None):
	"""
	Updates an individual child row (qty, rate, description) on Supplier Quotation.
	"""
	if not sq_name or not item_row_name:
		frappe.throw(_("Supplier Quotation name and item row name are required"))

	doc = frappe.get_doc("Supplier Quotation", sq_name)
	if doc.docstatus == 2:
		frappe.throw(_("Cannot modify items on a cancelled quotation"))

	found = False
	for r in doc.items:
		if r.name == item_row_name:
			if qty is not None:
				r.qty = flt(qty)
			if rate is not None:
				r.rate = flt(rate)
				r.price_list_rate = flt(rate)
			r.amount = flt(r.qty * r.rate)
			if description is not None:
				r.description = description
			found = True
			break

	if not found:
		frappe.throw(_("Item row not found"))

	try:
		doc.run_method("calculate_taxes_and_totals")
	except Exception:
		net_total = sum(flt(r.amount) for r in doc.items)
		doc.total = doc.net_total = doc.base_total = doc.base_net_total = net_total
		tax_total = sum(flt(t.tax_amount) for t in (doc.taxes or []))
		doc.total_taxes_and_charges = doc.base_total_taxes_and_charges = tax_total
		doc.grand_total = doc.base_grand_total = net_total + tax_total
		doc.rounded_total = doc.base_rounded_total = round(net_total + tax_total)

	if doc.docstatus == 1:
		doc.flags.ignore_validate_update_after_submit = True
	doc.flags.ignore_activity_log = 1
	doc.save(ignore_permissions=True)
	frappe.db.commit()

	return {
		"status": "success",
		"message": _("Item updated successfully"),
		"doc": get_supplier_quotation_detail(sq_name)
	}


@frappe.whitelist()
def delete_supplier_quotation_item(sq_name, item_row_name):
	"""
	Deletes an item row from Supplier Quotation and recalculates taxes & totals.
	"""
	if not sq_name or not item_row_name:
		frappe.throw(_("Supplier Quotation name and item row name are required"))

	doc = frappe.get_doc("Supplier Quotation", sq_name)
	if doc.docstatus == 2:
		frappe.throw(_("Cannot modify items on a cancelled quotation"))

	doc.items = [it for it in doc.items if it.name != item_row_name and str(it.idx) != str(item_row_name)]

	try:
		doc.run_method("calculate_taxes_and_totals")
	except Exception:
		net_total = sum(flt(r.amount) for r in doc.items)
		doc.total = doc.net_total = doc.base_total = doc.base_net_total = net_total
		tax_total = sum(flt(t.tax_amount) for t in (doc.taxes or []))
		doc.total_taxes_and_charges = doc.base_total_taxes_and_charges = tax_total
		doc.grand_total = doc.base_grand_total = net_total + tax_total
		doc.rounded_total = doc.base_rounded_total = round(net_total + tax_total)

	if doc.docstatus == 1:
		doc.flags.ignore_validate_update_after_submit = True
	doc.flags.ignore_activity_log = 1
	doc.save(ignore_permissions=True)
	frappe.db.commit()

	return {
		"status": "success",
		"message": _("Item deleted successfully"),
		"doc": get_supplier_quotation_detail(sq_name)
	}


@frappe.whitelist()
def save_supplier_quotation_contacts(sq_name, contacts):
	"""
	Saves selected contacts to Supplier Quotation's contacts_list child table,
	sets the primary contact (poc=1), and updates quotation contact fields.
	"""
	if not sq_name:
		frappe.throw(_("Supplier Quotation name is required"))

	if isinstance(contacts, str):
		import json
		try:
			contacts = json.loads(contacts)
		except Exception:
			contacts = []

	doc = frappe.get_doc("Supplier Quotation", sq_name)
	if doc.docstatus == 2:
		frappe.throw(_("Cannot modify contacts on a cancelled quotation"))

	doc.set("contacts_list", [])

	primary_name = None
	primary_email = ""
	primary_phone = ""
	primary_desig = ""

	for idx, c in enumerate(contacts):
		c_user_name = c.get("user_name") or c.get("docname") or c.get("name") or ""
		if not c_user_name:
			continue
		is_poc = cint(c.get("poc")) or (1 if c.get("is_primary") else 0)
		email = c.get("email_id") or c.get("email") or ""
		phone = c.get("mobile_no") or c.get("phone") or ""
		designation = c.get("designation") or c.get("role") or ""

		if (not email or not phone or not designation) and frappe.db.exists("Contact", c_user_name):
			c_info = frappe.db.get_value("Contact", c_user_name, ["email_id", "mobile_no", "phone", "designation", "department"], as_dict=True) or {}
			if not email:
				email = c_info.get("email_id") or ""
			if not phone:
				phone = c_info.get("mobile_no") or c_info.get("phone") or ""
			if not designation:
				designation = c_info.get("designation") or c_info.get("department") or "Contact Person"

		doc.append("contacts_list", {
			"user_name": c_user_name,
			"email_id": email,
			"mobile_no": phone,
			"designation": designation,
			"poc": is_poc,
		})

		if is_poc and not primary_name:
			primary_name = c_user_name
			primary_email = email
			primary_phone = phone
			primary_desig = designation

	# Fallback if no primary was set but contacts exist
	if not primary_name and doc.get("contacts_list"):
		doc.contacts_list[0].poc = 1
		primary_name = doc.contacts_list[0].user_name
		primary_email = doc.contacts_list[0].email_id or ""
		primary_phone = doc.contacts_list[0].mobile_no or ""
		primary_desig = doc.contacts_list[0].designation or ""

	if primary_name:
		doc.contact_person = primary_name
		doc.contact_email = primary_email
		doc.contact_mobile = primary_phone
		if frappe.db.exists("Contact", primary_name):
			c_row = frappe.db.get_value("Contact", primary_name, ["first_name", "last_name"], as_dict=True) or {}
			doc.contact_display = f"{c_row.get('first_name') or ''} {c_row.get('last_name') or ''}".strip() or primary_name
		else:
			doc.contact_display = primary_name
	else:
		doc.contact_person = ""
		doc.contact_email = ""
		doc.contact_mobile = ""
		doc.contact_display = ""

	if doc.docstatus == 1:
		doc.flags.ignore_validate_update_after_submit = True
	doc.flags.ignore_activity_log = 1
	doc.save(ignore_permissions=True)
	frappe.db.commit()

	return {
		"status": "success",
		"message": _("Contacts updated successfully"),
		"doc": get_supplier_quotation_detail(sq_name)
	}


@frappe.whitelist()
def update_supplier_quotation_contact(sq_name, contact_person=None):
	"""
	Updates the contact person on the Supplier Quotation and extracts its details.
	"""
	if not sq_name:
		frappe.throw(_("Supplier Quotation name is required"))

	doc = frappe.get_doc("Supplier Quotation", sq_name)
	if doc.docstatus == 2:
		frappe.throw(_("Cannot modify contact on a cancelled quotation"))

	if contact_person and frappe.db.exists("Contact", contact_person):
		c = frappe.get_doc("Contact", contact_person)
		doc.contact_person = c.name
		doc.contact_display = ((c.first_name or "") + " " + (c.last_name or "")).strip() or c.name
		doc.contact_email = c.email_id or ""
		doc.contact_mobile = c.mobile_no or c.phone or ""
	else:
		doc.contact_person = ""
		doc.contact_display = ""
		doc.contact_email = ""
		doc.contact_mobile = ""

	if doc.docstatus == 1:
		doc.flags.ignore_validate_update_after_submit = True
	doc.flags.ignore_activity_log = 1
	doc.save(ignore_permissions=True)
	frappe.db.commit()

	return {
		"status": "success",
		"message": _("Contact updated successfully"),
		"doc": get_supplier_quotation_detail(sq_name)
	}


@frappe.whitelist()
def update_supplier_quotation_address(sq_name, supplier_address=None):
	"""
	Updates the supplier address on the Supplier Quotation and recalculates address display.
	"""
	if not sq_name:
		frappe.throw(_("Supplier Quotation name is required"))

	doc = frappe.get_doc("Supplier Quotation", sq_name)
	if doc.docstatus == 2:
		frappe.throw(_("Cannot modify address on a cancelled quotation"))

	from frappe.contacts.doctype.address.address import get_address_display

	if supplier_address and frappe.db.exists("Address", supplier_address):
		a = frappe.get_doc("Address", supplier_address)
		doc.supplier_address = a.name
		doc.address_display = get_address_display(a.as_dict())
		doc.supplier_gstin = a.gstin or getattr(a, "tax_id", "") or ""
	else:
		doc.supplier_address = ""
		doc.address_display = ""
		doc.supplier_gstin = ""

	if doc.docstatus == 1:
		doc.flags.ignore_validate_update_after_submit = True
	doc.flags.ignore_activity_log = 1
	doc.save(ignore_permissions=True)
	frappe.db.commit()

	return {
		"status": "success",
		"message": _("Address updated successfully"),
		"doc": get_supplier_quotation_detail(sq_name)
	}


@frappe.whitelist()
def get_supplier_contacts(supplier):
	"""
	Fetch all contacts linked to the given supplier (by name or supplier_name),
	ignoring owner/user permissions so that all users (including sales persons)
	can see all supplier contacts.
	"""
	if not supplier:
		return []

	supplier = str(supplier).strip()
	if not supplier:
		return []

	# 1. Resolve canonical supplier docname & supplier_name
	sup_names = frappe.get_all(
		"Supplier",
		filters={"name": supplier},
		fields=["name", "supplier_name"],
		limit=1,
		ignore_permissions=True,
	)
	if not sup_names:
		sup_names = frappe.get_all(
			"Supplier",
			filters={"supplier_name": supplier},
			fields=["name", "supplier_name"],
			limit=1,
			ignore_permissions=True,
		)
	if not sup_names:
		sup_names = frappe.get_all(
			"Supplier",
			filters=[["Supplier", "supplier_name", "like", f"%{supplier}%"]],
			fields=["name", "supplier_name"],
			limit=1,
			ignore_permissions=True,
		)

	link_names = [supplier]
	sup_name = supplier
	canonical_name = supplier

	if sup_names:
		canonical_name = sup_names[0].name
		sup_name = sup_names[0].supplier_name or canonical_name
		if canonical_name not in link_names:
			link_names.append(canonical_name)
		if sup_name and sup_name not in link_names:
			link_names.append(sup_name)

	# 2. Query contacts linked to this supplier with ignore_permissions=True
	contacts = frappe.get_all(
		"Contact",
		fields=["name", "first_name", "last_name", "email_id", "mobile_no", "designation", "company_name"],
		filters=[
			["Dynamic Link", "link_doctype", "=", "Supplier"],
			["Dynamic Link", "link_name", "in", link_names],
		],
		limit_page_length=100,
		ignore_permissions=True,
	)

	# Direct SQL fallback to guarantee all linked contacts are found
	if not contacts:
		contacts = frappe.db.sql(
			"""
			select distinct
				c.name, c.first_name, c.last_name, c.email_id, c.mobile_no, c.designation, c.company_name
			from `tabContact` c
			inner join `tabDynamic Link` dl on dl.parent = c.name
			where dl.link_doctype = 'Supplier' and dl.link_name in %s
			order by c.creation desc
			""",
			(tuple(link_names),),
			as_dict=True,
		)

	res = []
	seen = set()
	for c in (contacts or []):
		c_name = c.get("name") if isinstance(c, dict) else c.name
		if not c_name or c_name in seen:
			continue
		seen.add(c_name)
		first_name = c.get("first_name") if isinstance(c, dict) else c.first_name
		last_name = c.get("last_name") if isinstance(c, dict) else c.last_name
		full_name = " ".join([p for p in [first_name, last_name] if p]).strip() or c_name
		email_id = c.get("email_id") if isinstance(c, dict) else c.email_id
		mobile_no = c.get("mobile_no") if isinstance(c, dict) else c.mobile_no
		designation = c.get("designation") if isinstance(c, dict) else c.designation
		company_name = c.get("company_name") if isinstance(c, dict) else c.company_name

		res.append({
			"docname": c_name,
			"name": full_name,
			"email": email_id or "",
			"phone": mobile_no or "",
			"role": designation or "",
			"company": company_name or sup_name,
		})

	return res


@frappe.whitelist()
def get_supplier_available_contacts_and_addresses(supplier):
	"""
	Fetches all contacts and addresses linked to a Supplier.
	"""
	if not supplier:
		return {"contacts": [], "addresses": []}

	contacts = []
	c_links = frappe.get_all(
		"Dynamic Link",
		filters={"link_doctype": "Supplier", "link_name": supplier, "parenttype": "Contact"},
		pluck="parent"
	)
	if c_links:
		contacts_raw = frappe.get_all(
			"Contact",
			filters={"name": ["in", c_links]},
			fields=["name", "first_name", "last_name", "email_id", "mobile_no", "phone", "designation", "department"]
		)
		for cr in contacts_raw:
			full = f"{cr.first_name or ''} {cr.last_name or ''}".strip() or cr.name
			contacts.append({
				"docname": cr.name,
				"name": full,
				"email": cr.email_id or "",
				"phone": cr.mobile_no or cr.phone or "",
				"designation": cr.designation or cr.department or "Contact Person"
			})

	addresses = []
	a_links = frappe.get_all(
		"Dynamic Link",
		filters={"link_doctype": "Supplier", "link_name": supplier, "parenttype": "Address"},
		pluck="parent"
	)
	if a_links:
		addresses_raw = frappe.get_all(
			"Address",
			filters={"name": ["in", a_links]},
			fields=["name", "address_title", "address_type", "address_line1", "address_line2", "city", "state", "pincode", "country", "gstin"]
		)
		for ar in addresses_raw:
			addresses.append({
				"docname": ar.name,
				"title": ar.address_title or ar.name,
				"address_type": ar.address_type or "Billing",
				"address_line1": ar.address_line1 or "",
				"address_line2": ar.address_line2 or "",
				"city": ar.city or "",
				"state": ar.state or "",
				"pincode": ar.pincode or "",
				"country": ar.country or "",
				"gstin": ar.gstin or ""
			})

	return {
		"contacts": contacts,
		"addresses": addresses
	}


# =========================================================================
# TEAM & ACCESS DYNAMIC ENDPOINTS (SaleIQ Parity)
# =========================================================================

def _sq_for(name, perm="read", user=None):
	doc = frappe.get_doc("Supplier Quotation", name)
	user = user or frappe.session.user
	if not has_sq_permission(doc, perm, user=user):
		frappe.throw(_("Not permitted on {0}").format(name), frappe.PermissionError)
	return doc


def _person_name(doctype_or_val, value=None):
	if value is None:
		u = doctype_or_val
		if not u:
			return ""
		full = frappe.db.get_value("User", u, "full_name")
		return full or u
	doctype, val = doctype_or_val, value
	if not val:
		return ""
	if doctype == "Employee":
		return frappe.db.get_value("Employee", val, "employee_name") or val
	if doctype == "User":
		return frappe.db.get_value("User", val, "full_name") or val
	return val


def _sales_person_name(sp):
	if not sp:
		return ""
	name = frappe.db.get_value("Sales Person", sp, "sales_person_name")
	return name or sp


def _uname(u):
	return frappe.db.get_value("User", u, "full_name") or u


def _chain_people(user):
	"""The user plus everyone above them in the reporting line (Employee > Reports To)."""
	from renewal_module import access
	out = [user] if user else []
	for e in access.boss_chain(access.employee_of(user) if user else None):
		u = frappe.db.get_value("Employee", e, "user_id")
		if u and u not in out:
			out.append(u)
	return out


def _team_meta():
	meta = frappe.get_meta("Team")
	lead = meta.get_field("siq_lead") or next((df for df in meta.fields if (df.label or "").strip().lower() == "team lead"), None)
	follow = meta.get_field("siq_follow_reporting_line") or next((df for df in meta.fields if "follow" in (df.label or "").lower()), None)
	members = meta.get_field("team_members") or next((df for df in meta.fields if df.fieldtype == "Table" and "member" in (df.label or "").lower()), None)
	return meta, lead, follow, members


@frappe.whitelist()
def set_sq_visibility(name, visibility, teams=None):
	"""Team & Access card: change Visibility (Private / Team / Global) and Teams with permissions on one Supplier Quotation."""
	from renewal_module import access

	if visibility not in ("Private", "Team", "Global"):
		frappe.throw(_("Pick Private, Team or Global"))
	doc = frappe.get_doc("Supplier Quotation", name)
	user_curr = frappe.session.user
	if not (has_sq_permission(doc, "write", user=user_curr) or has_sq_permission(doc, "share", user=user_curr)):
		frappe.throw(_("You cannot change access on {0}").format(name), frappe.PermissionError)

	vf, tf = access.visibility_field("Supplier Quotation"), access.teams_field("Supplier Quotation")
	if not vf or not tf:
		from frappe.custom.doctype.custom_field.custom_field import create_custom_fields
		meta = frappe.get_meta("Supplier Quotation")
		last = meta.fields[-1].fieldname if meta.fields else None
		create_custom_fields({"Supplier Quotation": [
			{"fieldname": "siq_access_section", "label": "Access", "fieldtype": "Section Break", "collapsible": 1, "insert_after": last},
			{"fieldname": "siq_visibility", "label": "Visibility", "fieldtype": "Select", "options": "Private\nTeam\nGlobal",
			 "default": "Private", "insert_after": "siq_access_section", "in_standard_filter": 1},
			{"fieldname": "siq_teams", "label": "Teams", "fieldtype": "Table MultiSelect", "options": "SaleIQ Record Team",
			 "insert_after": "siq_visibility", "depends_on": "eval:doc.siq_visibility=='Team'"},
		]}, update=True)
		frappe.clear_cache(doctype="Supplier Quotation")
		vf, tf = access.visibility_field("Supplier Quotation"), access.teams_field("Supplier Quotation")

	raw_teams = frappe.parse_json(teams) if teams else []
	team_records = []
	seen_teams = set()
	for item in raw_teams:
		if not item:
			continue
		if isinstance(item, str):
			t_name = item.strip()
			r, w, s = 1, 0, 0
		elif isinstance(item, dict):
			t_name = (item.get("team") or "").strip()
			r = cint(item.get("read", 1))
			w = cint(item.get("write", 0))
			s = cint(item.get("share", 0))
		else:
			continue
		if t_name and t_name not in seen_teams:
			team_records.append({"team": t_name, "read": r, "write": w, "share": s})
			seen_teams.add(t_name)

	for tr in team_records:
		if not frappe.db.exists("Team", tr["team"]):
			frappe.throw(_("Team {0} not found").format(tr["team"]))

	if visibility == "Team" and not team_records:
		frappe.throw(_("Pick at least one team"))

	frappe.db.set_value("Supplier Quotation", name, vf, visibility, update_modified=False)
	frappe.db.delete("SaleIQ Record Team", {"parenttype": "Supplier Quotation", "parent": name, "parentfield": tf})
	if visibility == "Team":
		for idx, tr in enumerate(team_records, 1):
			frappe.get_doc({
				"doctype": "SaleIQ Record Team",
				"parent": name,
				"parenttype": "Supplier Quotation",
				"parentfield": tf,
				"team": tr["team"],
				"read": tr["read"],
				"write": tr["write"],
				"share": tr["share"],
				"idx": idx,
			}).db_insert()

	saved_teams = []
	if visibility == "Team":
		saved_teams = frappe.get_all(
			"SaleIQ Record Team",
			filters={"parenttype": "Supplier Quotation", "parent": name, "parentfield": tf},
			fields=["team", "read", "write", "share"],
			order_by="idx asc",
		)

	# Propagate access to relative linked records
	try:
		access.propagate_access("Supplier Quotation", name, visibility=visibility, teams=team_records)
	except Exception:
		frappe.log_error(frappe.get_traceback(), "Failed to propagate access for Supplier Quotation " + str(name))

	# Clean up any rogue DocShare rows for team members on this Supplier Quotation
	for tr in team_records:
		for u in access.get_team_users(tr["team"]):
			frappe.db.delete("DocShare", {
				"share_doctype": "Supplier Quotation",
				"share_name": name,
				"user": u,
				"everyone": 0,
			})

	team_labels = []
	for tr in team_records:
		lbl = tr["team"]
		perms = ["Read"]
		if tr.get("write"):
			perms.append("Edit")
		if tr.get("share"):
			perms.append("Share")
		team_labels.append(f"{lbl} ({', '.join(perms)})")

	doc.add_comment("Info", _("Visibility set to {0}{1}").format(
		visibility, (" · " + ", ".join(team_labels)) if visibility == "Team" else ""))
	frappe.db.commit()
	return {"visibility": visibility, "teams": saved_teams}


@frappe.whitelist()
def preview_reassign(name, to_user, keep_access=0):
	"""Reassign box: who gets and who loses access if the owner changes to to_user."""
	from renewal_module import access
	doc = _sq_for(name, "write")
	old, new = _chain_people(doc.owner), _chain_people(to_user)
	keep = cint(keep_access)
	return {
		"teams": list(access.user_teams(to_user, access.employee_of(to_user)).keys()),
		"gets": [_uname(u) for u in new if u not in old],
		"loses": [_uname(u) for u in old if u not in new and not (keep and u == doc.owner)],
	}


@frappe.whitelist()
def reassign_sq(name, to_user, keep_access=0, reason=None):
	"""Change the owner of one Supplier Quotation. Keep access = share it with the old owner."""
	doc = _sq_for(name, "write")
	if not frappe.db.exists("User", {"name": to_user, "enabled": 1}):
		frappe.throw(_("Pick an active user"))
	old_owner = doc.owner
	if old_owner == to_user:
		frappe.throw(_("{0} already owns this quotation").format(_uname(old_owner)))

	frappe.db.set_value("Supplier Quotation", name, "owner", to_user)

	if cint(keep_access) and old_owner not in ("Administrator", "Guest", to_user):
		frappe.share.add_docshare(
			"Supplier Quotation", name, old_owner,
			read=1, write=1, share=0, notify=0,
			flags={"ignore_share_permission": True}
		)

	doc.add_comment("Info", _("Reassigned from {0} to {1}{2}").format(
		_uname(old_owner), _uname(to_user), (" · " + reason) if reason else ""))
	frappe.db.commit()
	return {"owner": to_user, "owner_name": _uname(to_user)}


@frappe.whitelist()
def get_sq_shares(name):
	"""Shared with + Pre-sales: people this Supplier Quotation is shared with, their credit % and designation."""
	from renewal_module import access
	doc = _sq_for(name, "read")
	rows = frappe.get_all(
		"DocShare",
		filters={"share_doctype": "Supplier Quotation", "share_name": name, "everyone": 0},
		fields=["user", "write", "share"],
		order_by="creation asc",
	)

	# Exclude members of teams assigned to this Supplier Quotation so team access does not leak into "Shared with"
	tf = access.teams_field("Supplier Quotation")
	team_users = set()
	if tf:
		assigned_teams = frappe.get_all("SaleIQ Record Team", filters={"parenttype": "Supplier Quotation", "parent": name, "parentfield": tf}, pluck="team")
		for t_name in assigned_teams:
			team_users.update(access.get_team_users(t_name))

	out = []
	for r in rows:
		if not r.user or r.user == doc.owner:
			if r.user == doc.owner:
				frappe.db.delete("DocShare", {"share_doctype": "Supplier Quotation", "share_name": name, "user": r.user, "everyone": 0})
			continue
		if r.user in team_users:
			frappe.db.delete("DocShare", {"share_doctype": "Supplier Quotation", "share_name": name, "user": r.user, "everyone": 0})
			continue

		emp = access.employee_of(r.user)
		role = (frappe.db.get_value("Employee", emp, "designation") or "") if emp else ""
		out.append({
			"user": r.user,
			"name": _uname(r.user),
			"write": r.write,
			"share": r.share,
			"credit": 0,
			"role": role,
			"presales": "pre" in role.lower() and "sale" in role.lower(),
		})
	return out


@frappe.whitelist()
def share_sq(name, user, write=0, share=0, credit=0):
	"""Add person / change: share it (Read always, Edit and Share optional)."""
	from renewal_module import access
	doc = frappe.get_doc("Supplier Quotation", name)
	user_curr = frappe.session.user
	if not (has_sq_permission(doc, "write", user=user_curr) or has_sq_permission(doc, "share", user=user_curr)):
		frappe.throw(_("You cannot share {0}").format(name), frappe.PermissionError)
	if not frappe.db.exists("User", {"name": user, "enabled": 1}):
		frappe.throw(_("Pick an active user"))
	if user == doc.owner:
		frappe.throw(_("{0} is the owner").format(_uname(user)))

	frappe.share.add_docshare(
		"Supplier Quotation", name, user,
		read=1, write=cint(write), share=cint(share),
		notify=0, flags={"ignore_share_permission": True}
	)
	try:
		access.propagate_share("Supplier Quotation", name, user, write=write, share=share)
	except Exception:
		frappe.log_error(frappe.get_traceback(), "Failed to propagate share for Supplier Quotation " + str(name))

	can = ["Read"] + (["Edit"] if cint(write) else []) + (["Share"] if cint(share) else [])
	doc.add_comment("Info", _("Shared with {0} · {1}").format(_uname(user), ", ".join(can)))
	frappe.db.commit()
	return get_sq_shares(name)


@frappe.whitelist()
def unshare_sq(name, user):
	"""Stop sharing this Supplier Quotation with a user."""
	from renewal_module import access
	doc = frappe.get_doc("Supplier Quotation", name)
	user_curr = frappe.session.user
	if not (has_sq_permission(doc, "write", user=user_curr) or has_sq_permission(doc, "share", user=user_curr)):
		frappe.throw(_("You cannot unshare {0}").format(name), frappe.PermissionError)
	try:
		frappe.share.remove("Supplier Quotation", name, user, flags={"ignore_share_permission": True})
	except Exception:
		frappe.db.delete("DocShare", {"share_doctype": "Supplier Quotation", "share_name": name, "user": user})
	try:
		access.propagate_unshare("Supplier Quotation", name, user)
	except Exception:
		pass
	doc.add_comment("Info", _("Stopped sharing with {0}").format(_uname(user)))
	frappe.db.commit()
	return get_sq_shares(name)


@frappe.whitelist()
def search_teams_for_access(txt=""):
	"""+ Add team dropdown: active teams with their lead and how many members."""
	meta, lead, follow, members = _team_meta()
	txt = (txt or "").strip()
	has_tn = meta.has_field("team_name")
	or_f = ([["name", "like", f"%{txt}%"]] + ([["team_name", "like", f"%{txt}%"]] if has_tn else [])) if txt else None
	fields = ["name"] + (["team_name"] if has_tn else []) + ([lead.fieldname] if lead else []) + ([follow.fieldname] if follow else [])
	rows = frappe.get_all("Team", filters={"is_active": 1} if meta.has_field("is_active") else {}, or_filters=or_f,
						  fields=fields, order_by="name asc", limit_page_length=15)
	if not rows:
		return []

	team_names = [r.name for r in rows]

	# Batch load active employees for reporting hierarchy
	active_emps = frappe.get_all("Employee", filters={"status": "Active"}, fields=["name", "reports_to", "user_id"], limit_page_length=0)
	reports_map = {}
	emp_users = {}
	for e in active_emps:
		if e.reports_to:
			reports_map.setdefault(e.reports_to, []).append(e.name)
		if e.user_id:
			emp_users[e.name] = e.user_id

	def get_subordinates(lead_emp):
		subs = set()
		queue = [lead_emp]
		while queue:
			cur = queue.pop(0)
			for child in reports_map.get(cur, []):
				if child not in subs:
					subs.add(child)
					queue.append(child)
		return subs

	# Batch load hand-added members
	hand_by_team = {}
	if members:
		hand_members = frappe.get_all(
			members.options,
			filters={"parenttype": "Team", "parentfield": members.fieldname, "parent": ["in", team_names]},
			fields=["parent", "user"],
			limit_page_length=0,
		)
		for hm in hand_members:
			if hm.get("user"):
				hand_by_team.setdefault(hm.parent, []).append(hm.user)

	out = []
	for r in rows:
		team_ppl = set()
		lead_val = r.get(lead.fieldname) if lead else None
		if lead_val:
			team_ppl.add(emp_users.get(lead_val) or lead_val)
			if follow and r.get(follow.fieldname):
				for sub in get_subordinates(lead_val):
					team_ppl.add(emp_users.get(sub) or sub)

		for u in hand_by_team.get(r.name, []):
			team_ppl.add(u)

		cnt = len(team_ppl)
		out.append({
			"name": r.name,
			"label": r.get("team_name") or r.name,
			"lead": _person_name(lead.options, lead_val) if lead else "",
			"members": cnt,
		})
	return out


@frappe.whitelist()
def search_people_for_access(txt=""):
	"""+ Add person dropdown: active users with their teams and designation."""
	from renewal_module import access
	txt = (txt or "").strip()
	or_f = [["full_name", "like", f"%{txt}%"], ["name", "like", f"%{txt}%"]] if txt else None
	users = frappe.get_all("User", filters={"enabled": 1, "user_type": "System User", "name": ["not in", ["Administrator", "Guest"]]},
						   or_filters=or_f, fields=["name", "full_name"], order_by="full_name asc", limit_page_length=10)
	out = []
	for u in users:
		emp = access.employee_of(u.name)
		out.append({"user": u.name, "full_name": u.full_name or u.name,
					"teams": list(access.user_teams(u.name, emp).keys()) if emp else [],
					"role": (frappe.db.get_value("Employee", emp, "designation") or "") if emp else ""})
	return out


@frappe.whitelist()
def get_team_members(team):
	"""Returns members of a Team (Lead, subordinates, and hand-added members)."""
	if not team or not frappe.db.exists("Team", team):
		return {"team": team, "label": team, "count": 0, "members": []}

	from renewal_module import access
	t_doc = frappe.get_doc("Team", team)
	lead_emp = t_doc.get("siq_lead")
	follow = t_doc.get("siq_follow_reporting_line")

	seen_users = set()
	members = []

	# 1. Lead
	if lead_emp:
		emp_data = frappe.db.get_value("Employee", lead_emp, ["user_id", "employee_name", "designation", "company_email", "status"], as_dict=True)
		if emp_data and emp_data.status == "Active" and emp_data.user_id:
			seen_users.add(emp_data.user_id)
			members.append({
				"user": emp_data.user_id,
				"name": emp_data.employee_name or emp_data.user_id,
				"role": "Team Lead",
				"designation": emp_data.designation or "Lead",
				"email": emp_data.company_email or emp_data.user_id,
			})

	# 2. Reporting line subordinates (if follow is enabled)
	if follow and lead_emp:
		active_emps = frappe.get_all("Employee", filters={"status": "Active"}, fields=["name", "reports_to", "user_id", "employee_name", "designation", "company_email"], limit_page_length=0)
		reports_map = {}
		emp_dict = {}
		for e in active_emps:
			emp_dict[e.name] = e
			if e.reports_to:
				reports_map.setdefault(e.reports_to, []).append(e.name)
		queue = [lead_emp]
		subs = []
		while queue:
			cur = queue.pop(0)
			for ch in reports_map.get(cur, []):
				if ch not in subs:
					subs.append(ch)
					queue.append(ch)
		for s in subs:
			ed = emp_dict.get(s)
			if ed and ed.user_id and ed.user_id not in seen_users:
				seen_users.add(ed.user_id)
				members.append({
					"user": ed.user_id,
					"name": ed.employee_name or ed.user_id,
					"role": "Member",
					"designation": ed.designation or "Sales",
					"email": ed.company_email or ed.user_id,
				})

	# 3. Direct child table members
	for tm in (t_doc.get("team_members") or []):
		u = tm.get("user")
		if u and u not in seen_users and frappe.db.get_value("User", u, "enabled"):
			seen_users.add(u)
			emp = access.employee_of(u)
			desig = (frappe.db.get_value("Employee", emp, "designation") if emp else "") or "Member"
			full_name = frappe.db.get_value("User", u, "full_name") or u
			members.append({
				"user": u,
				"name": full_name,
				"role": "Member",
				"designation": desig,
				"email": u,
			})

	return {
		"team": team,
		"label": t_doc.get("team_name") or team,
		"count": len(members),
		"members": members,
	}


@frappe.whitelist()
def get_team_access(name):
	"""Real data for the Team & Access card: Reports to, Sales team, Owner teams, Customer team, Brands."""
	from renewal_module import access
	doc = _sq_for(name, "read")

	owner = doc.owner
	emp = access.employee_of(owner)
	chain = [frappe.db.get_value("Employee", e, "employee_name") or e
			 for e in access.boss_chain(emp)]

	# Owner's team(s) - show only member team(s), omitting hierarchical parent/ancestor teams
	owner_teams_map = access.user_teams(owner, emp) if owner else {}
	direct_teams = {t: how for t, how in owner_teams_map.items() if how != "lead of a parent team"}

	ancestor_teams = set()
	for t_name in list(direct_teams.keys()):
		curr = frappe.db.get_value("Team", t_name, "parent_team")
		visited = {t_name}
		while curr and curr not in visited:
			ancestor_teams.add(curr)
			visited.add(curr)
			curr = frappe.db.get_value("Team", curr, "parent_team")

	member_teams = [t for t in direct_teams if t not in ancestor_teams] or list(direct_teams.keys())
	owner_teams = []
	for t_name in member_teams:
		t_doc = frappe.db.get_value("Team", t_name, ["team_name", "parent_team"], as_dict=True)
		owner_teams.append({
			"name": t_name,
			"label": (t_doc and t_doc.team_name) or t_name,
			"how": direct_teams[t_name],
			"is_subteam": bool(t_doc and t_doc.parent_team),
		})
	owner_teams.sort(key=lambda x: (0 if x["is_subteam"] else 1, x["label"]))

	# Sales team: check linked Quotation or Opportunity sales team
	sales_rows = []
	linked_qtn = getattr(doc, "quotation_id", None)
	if linked_qtn and frappe.db.exists("Quotation", linked_qtn):
		qdoc = frappe.get_doc("Quotation", linked_qtn)
		for row in qdoc.get("sales_team") or []:
			pct = flt(getattr(row, "allocated_percentage", getattr(row, "incentives", 0)))
			sp = getattr(row, "sales_person", "") or ""
			sales_rows.append({"name": _sales_person_name(sp), "pct": pct})
	elif getattr(doc, "opportunity", None) and frappe.db.exists("Opportunity", doc.opportunity):
		odoc = frappe.get_doc("Opportunity", doc.opportunity)
		for row in odoc.get("sales_team") or []:
			pct = flt(getattr(row, "allocated_percentage", getattr(row, "incentives", 0)))
			sp = getattr(row, "sales_person", "") or ""
			sales_rows.append({"name": _sales_person_name(sp), "pct": pct})

	# Customer teams: check SaleIQ Record Team on Customer first, then fallback to SaleIQ Customer Team Member
	cust_teams = []
	cust = None
	if getattr(doc, "quotation_id", None):
		cust = frappe.db.get_value("Quotation", doc.quotation_id, "party_name")
	if not cust and getattr(doc, "opportunity", None):
		cust = frappe.db.get_value("Opportunity", doc.opportunity, "customer_name") or frappe.db.get_value("Opportunity", doc.opportunity, "party_name")
	if cust:
		ctf = access.teams_field("Customer")
		if ctf:
			cust_teams = frappe.get_all(
				"SaleIQ Record Team",
				filters={"parenttype": "Customer", "parent": cust, "parentfield": ctf},
				pluck="team",
			)
		if not cust_teams and frappe.db.table_exists("SaleIQ Customer Team Member"):
			rows = frappe.db.get_all("SaleIQ Customer Team Member", filters={"parent": cust}, fields=["team"])
			cust_teams = sorted(set(r.team for r in rows if r.team))

	# Brands: items table brand heads
	tbl, bf = access.brand_table("Supplier Quotation")
	brands = sorted({r.get(bf) for r in (doc.get(tbl) or []) if r.get(bf)}) if tbl else []
	head_df = next((df for df in frappe.get_meta("Brand").fields if df.fieldtype == "Link" and df.options in ("User", "Employee")
					and any(w in (df.label or "").lower() for w in ("head", "manager", "owner"))), None)
	brand_rows = [{"brand": b, "head": _person_name(head_df.options, frappe.db.get_value("Brand", b, head_df.fieldname)) if head_df else ""}
				  for b in brands]

	return {
		"reports_to": chain,
		"sales_team": sales_rows,
		"owner_teams": owner_teams,
		"customer_teams": cust_teams,
		"brands": brand_rows,
	}


@frappe.whitelist()
def get_who_can_see(name):
	"""Footer: everyone who can open this Supplier Quotation, and why.
	When Private, strictly limits to the owner, their management hierarchy (reports-to chain),
	any directly shared users, and System Managers."""
	from renewal_module import access
	doc = _sq_for(name, "read")
	vis = (doc.get("siq_visibility") or "Private").strip()

	owner_user = doc.owner or ""
	owner_name = _uname(owner_user)

	out = []
	seen = set()

	# 1. Owner
	if owner_user and frappe.db.get_value("User", owner_user, "enabled"):
		out.append({
			"user": owner_user,
			"name": owner_name,
			"why": "Own record",
			"detail": "Supplier Quotation Owner",
			"can": "View, Edit, Share",
		})
		seen.add(owner_user)

	# 2. Hierarchical reporting line (boss chain: direct manager, skip-level manager, etc.)
	owner_emp = access.employee_of(owner_user)
	bosses = access.boss_chain(owner_emp) if owner_emp else []
	for emp_id in bosses:
		emp_data = frappe.db.get_value("Employee", emp_id, ["user_id", "employee_name", "designation"], as_dict=True)
		if emp_data and emp_data.user_id and emp_data.user_id not in seen:
			if frappe.db.get_value("User", emp_data.user_id, "enabled"):
				m_name = emp_data.employee_name or _uname(emp_data.user_id)
				desig = emp_data.designation or "Manager"
				out.append({
					"user": emp_data.user_id,
					"name": m_name,
					"why": "Their people",
					"detail": f"{owner_name} reports to them ({desig})",
					"can": "View, Edit, Share",
				})
				seen.add(emp_data.user_id)

	# 3. If Team visibility: include members of assigned teams
	if vis == "Team":
		tf = access.teams_field("Supplier Quotation")
		team_rows = frappe.get_all(
			"SaleIQ Record Team",
			filters={"parenttype": "Supplier Quotation", "parent": name, "parentfield": tf},
			fields=["team", "read", "write", "share"],
		) if tf else []
		team_perm_map = {r.team: r for r in team_rows}
		rec_teams = list(team_perm_map.keys())
		if not rec_teams and doc.get("siq_teams"):
			for t in doc.get("siq_teams"):
				t_name = t.get("team") if isinstance(t, dict) else t
				if t_name:
					rec_teams.append(t_name)
					if isinstance(t, dict):
						team_perm_map[t_name] = t
		if rec_teams:
			all_users = frappe.get_all(
				"User",
				filters={"enabled": 1, "user_type": "System User", "name": ["not in", ["Administrator", "Guest"]]},
				fields=["name", "full_name"],
			)
			for u in all_users:
				if u.name in seen:
					continue
				emp = access.employee_of(u.name)
				m_teams = access.user_teams(u.name, emp)
				hit = [t for t in rec_teams if t in m_teams]
				if hit:
					t_info = team_perm_map.get(hit[0]) or {}
					can_list = ["View"]
					if cint(t_info.get("write", 0)):
						can_list.append("Edit")
					if cint(t_info.get("share", 0)):
						can_list.append("Share")
					out.append({
						"user": u.name,
						"name": u.full_name or u.name,
						"why": "Team",
						"detail": f"Member of {hit[0]}",
						"can": ", ".join(can_list),
					})
					seen.add(u.name)

	# 4. Explicit shares (DocShare)
	shares = frappe.get_all(
		"DocShare",
		filters={"share_doctype": "Supplier Quotation", "share_name": name, "read": 1, "everyone": 0},
		fields=["user", "write", "share"],
	)
	for s in shares:
		if s.user and s.user not in seen and frappe.db.get_value("User", s.user, "enabled"):
			u_name = _uname(s.user)
			can_list = ["View"]
			if s.write:
				can_list.append("Edit")
			if s.share:
				can_list.append("Share")
			out.append({
				"user": s.user,
				"name": u_name,
				"why": "Global or shared",
				"detail": "Shared with them directly",
				"can": ", ".join(can_list),
			})
			seen.add(s.user)

	# 5. If Global visibility: include everyone whose role allows Supplier Quotation
	if vis == "Global":
		all_users = frappe.get_all(
			"User",
			filters={"enabled": 1, "user_type": "System User", "name": ["not in", ["Administrator", "Guest"]]},
			fields=["name", "full_name"],
		)
		for u in all_users:
			if u.name in seen:
				continue
			level, ticks, roles = access.role_access(u.name, "Supplier Quotation")
			if level != "None":
				out.append({
					"user": u.name,
					"name": u.full_name or u.name,
					"why": "Global or shared",
					"detail": "Record is Global",
					"can": ", ".join([
						a for a in ["View", "Edit", "Share", "Delete"]
						if a == "View" or (a == "Edit" and ticks.get("write")) or (a == "Share" and ticks.get("share"))
					]) or "View",
				})
				seen.add(u.name)

	# 6. System Managers (Admins)
	sys_managers = frappe.get_all("Has Role", filters={"role": "System Manager", "parenttype": "User"}, pluck="parent")
	for sm in sys_managers:
		if sm not in ("Administrator", "Guest") and sm not in seen:
			if frappe.db.get_value("User", sm, "enabled"):
				out.append({
					"user": sm,
					"name": _uname(sm),
					"why": "System Manager",
					"detail": "System Managers see every record",
					"can": "View, Edit, Delete, Share",
				})
				seen.add(sm)

	order = {"Own record": 0, "Their people": 1, "Team": 2, "Global or shared": 3, "System Manager": 4}
	out.sort(key=lambda x: (order.get(x["why"], 9), x["name"]))
	return {"count": len(out), "people": out}


# Aliases for parity across pages
set_supplier_quotation_visibility = set_sq_visibility
set_quotation_visibility = set_sq_visibility
set_opportunity_visibility = set_sq_visibility
set_cof_visibility = set_sq_visibility

reassign_supplier_quotation = reassign_sq
reassign_quotation = reassign_sq
reassign_opportunity = reassign_sq
reassign_cof = reassign_sq

get_supplier_quotation_shares = get_sq_shares
get_quotation_shares = get_sq_shares
get_opportunity_shares = get_sq_shares
get_cof_shares = get_sq_shares

share_supplier_quotation = share_sq
share_quotation = share_sq
share_opportunity = share_sq
share_cof = share_sq

unshare_supplier_quotation = unshare_sq
unshare_quotation = unshare_sq
unshare_opportunity = unshare_sq
unshare_cof = unshare_sq




@frappe.whitelist()
def get_sq_compare_data(opportunity=None):
	"""
	Compare Prices view.
	- opportunities: every Opportunity that has Supplier Quotations (for the Opportunity ID filter)
	- if opportunity is given: its quotes grouped product-wise (item_code), cheapest first
	"""
	today = getdate(nowdate())
	perm_sq = get_user_sq_permission(frappe.session.user, table_alias="sq")
	perm_sq_sql = f" AND {perm_sq}" if perm_sq else ""

	# 1. Opportunities that have supplier quotations
	opp_rows = frappe.db.sql(f"""
		SELECT sq.opportunity AS name,
			COUNT(DISTINCT sq.name) AS sq_count,
			COUNT(DISTINCT sqi.item_code) AS product_count,
			COUNT(DISTINCT CASE WHEN sqi.recommended_ = 1 THEN sqi.item_code END) AS final_count,
			MAX(sq.modified) AS last_mod
		FROM `tabSupplier Quotation` sq
		INNER JOIN `tabSupplier Quotation Item` sqi ON sqi.parent = sq.name
		WHERE sq.docstatus < 2 AND IFNULL(sq.opportunity, '') != ''{perm_sq_sql}
		GROUP BY sq.opportunity
		ORDER BY last_mod DESC
		LIMIT 300
	""", as_dict=True)

	if opp_rows:
		opp_info = {
			o.name: o for o in frappe.get_all(
				"Opportunity",
				filters={"name": ["in", [r.name for r in opp_rows]]},
				fields=["name", "customer_name", "party_name", "title"]
			)
		}
		for r in opp_rows:
			o = opp_info.get(r.name) or {}
			r["customer_name"] = o.get("customer_name") or o.get("party_name") or o.get("title") or ""

	out = {"opportunities": opp_rows, "opportunity": None, "products": [], "sq_count": 0, "supplier_count": 0}
	if not opportunity:
		return out

	opp = frappe.db.get_value(
		"Opportunity", opportunity,
		["name", "customer_name", "party_name", "title", "status"], as_dict=True
	)
	if not opp:
		return out
	opp["customer_name"] = opp.customer_name or opp.party_name or opp.title or ""
	out["opportunity"] = opp

	# 2. Supplier quotations for this opportunity
	perm_plain = get_user_sq_permission(frappe.session.user)
	perm_plain_sql = f" AND {perm_plain}" if perm_plain else ""
	sqs = frappe.db.sql(f"""
		SELECT name, supplier, supplier_name, status, docstatus, transaction_date, valid_till
		FROM `tabSupplier Quotation`
		WHERE opportunity = %(o)s AND docstatus < 2{perm_plain_sql}
		ORDER BY transaction_date DESC, creation DESC
	""", {"o": opportunity}, as_dict=True)
	if not sqs:
		return out

	sq_map = {s.name: s for s in sqs}
	supplier_ids = list({s.supplier for s in sqs if s.supplier})
	groups = {
		g.name: g.supplier_group for g in frappe.get_all(
			"Supplier", filters={"name": ["in", supplier_ids]}, fields=["name", "supplier_group"]
		)
	} if supplier_ids else {}

	items = frappe.db.sql("""
		SELECT name, parent, item_code, item_name, description, brand,
			qty, rate, amount, lead_time_days, recommended_
		FROM `tabSupplier Quotation Item`
		WHERE parent IN %(p)s
		ORDER BY idx ASC
	""", {"p": tuple(sq_map.keys())}, as_dict=True)

	# Product order follows the Opportunity's own item order
	order = {}
	for i, oi in enumerate(frappe.get_all(
		"Opportunity Item", filters={"parent": opportunity},
		fields=["item_code"], order_by="idx asc"
	)):
		order.setdefault(oi.item_code, i)

	products = {}
	for it in items:
		sq = sq_map.get(it.parent)
		if not sq:
			continue
		code = it.item_code or it.item_name
		p = products.get(code)
		if not p:
			p = products[code] = {
				"item_code": it.item_code,
				"item_name": it.item_name or it.item_code,
				"description": it.description or "",
				"brand": it.brand or "",
				"qty": flt(it.qty),
				"quotes": []
			}
		days_left = date_diff(sq.valid_till, today) if sq.valid_till else None
		rate = flt(it.rate)
		qty = flt(it.qty) or 1
		p["quotes"].append({
			"row_name": it.name,
			"sq": sq.name,
			"supplier": sq.supplier,
			"supplier_name": sq.supplier_name or sq.supplier,
			"supplier_group": groups.get(sq.supplier) or "",
			"rate": rate,
			"qty": qty,
			"amount": rate * qty,
			"lead_time_days": cint(it.lead_time_days),
			"valid_till": str(sq.valid_till) if sq.valid_till else "",
			"days_left": days_left,
			"expired": bool(days_left is not None and days_left < 0),
			"status": sq.status,
			"docstatus": sq.docstatus,
			"recommended": cint(it.recommended_)
		})

	plist = sorted(products.values(), key=lambda x: order.get(x["item_code"], 9999))
	for p in plist:
		p["quotes"].sort(key=lambda q: (q["rate"] <= 0, q["rate"]))

	out["products"] = plist
	out["sq_count"] = len(sqs)
	out["supplier_count"] = len(supplier_ids)
	return out



@frappe.whitelist()
def set_sq_compare_final(opportunity, row_name, final=1):
	"""
	Compare Prices: mark one supplier's quote as the final price for a product.
	final=1 -> recommended_ = 1 on this row, 0 on every other supplier's row
	           for the same item_code in this opportunity (one final per product)
	final=0 -> recommended_ = 0 on this row only
	Returns refreshed compare data.
	"""
	if not opportunity or not row_name:
		frappe.throw(_("Opportunity and item row are required"))

	row = frappe.db.get_value(
		"Supplier Quotation Item", row_name, ["name", "parent", "item_code"], as_dict=True
	)
	if not row:
		frappe.throw(_("Quotation item row not found"))

	sq_doc = frappe.get_doc("Supplier Quotation", row.parent)
	if not frappe.has_permission("Supplier Quotation", "write", sq_doc):
		frappe.throw(_("Not permitted to change this Supplier Quotation"), frappe.PermissionError)
	if sq_doc.opportunity != opportunity:
		frappe.throw(_("This quotation does not belong to {0}").format(opportunity))

	if cint(final):
		others = frappe.db.sql("""
			SELECT sqi.name
			FROM `tabSupplier Quotation Item` sqi
			INNER JOIN `tabSupplier Quotation` sq ON sq.name = sqi.parent
			WHERE sq.opportunity = %(opp)s AND sq.docstatus < 2
			  AND sqi.item_code = %(code)s AND sqi.name != %(row)s
			  AND sqi.recommended_ = 1
		""", {"opp": opportunity, "code": row.item_code, "row": row_name}, pluck=True)
		for r in others:
			frappe.db.set_value("Supplier Quotation Item", r, "recommended_", 0, update_modified=False)
		frappe.db.set_value("Supplier Quotation Item", row_name, "recommended_", 1)
		sq_doc.add_comment("Comment", _("Selected as final price for {0} in Compare prices ({1}).").format(row.item_code, opportunity))
	else:
		frappe.db.set_value("Supplier Quotation Item", row_name, "recommended_", 0)

	frappe.db.commit()
	return get_sq_compare_data(opportunity)


@frappe.whitelist()
def apply_sq_final_prices(opportunity):
	"""
	Compare Prices: copy every final (recommended_ = 1) supplier rate into the
	Opportunity's items as the buying rate (Opportunity Item.spq_rate).
	Match: Supplier Quotation Item.opportunity_item first, else item_code.
	"""
	if not opportunity:
		frappe.throw(_("Opportunity is required"))

	opp = frappe.get_doc("Opportunity", opportunity)
	if not frappe.has_permission("Opportunity", "write", opp):
		frappe.throw(_("Not permitted to update {0}").format(opportunity), frappe.PermissionError)

	rate_field = "spq_rate"
	if not frappe.get_meta("Opportunity Item").has_field(rate_field):
		frappe.throw(_("Opportunity Item has no field '{0}' to store the buying rate.").format(rate_field))

	finals = frappe.db.sql("""
		SELECT sqi.name, sqi.item_code, sqi.rate, sqi.opportunity_item,
			sq.name AS sq, sq.supplier_name
		FROM `tabSupplier Quotation Item` sqi
		INNER JOIN `tabSupplier Quotation` sq ON sq.name = sqi.parent
		WHERE sq.opportunity = %(opp)s AND sq.docstatus < 2
		  AND sqi.recommended_ = 1 AND sqi.rate > 0
	""", {"opp": opportunity}, as_dict=True)

	if not finals:
		frappe.throw(_("No final prices selected for {0}").format(opportunity))

	opp_rows = frappe.get_all(
		"Opportunity Item", filters={"parent": opportunity},
		fields=["name", "item_code"], order_by="idx asc"
	)
	row_names = {r.name for r in opp_rows}

	updated = []
	skipped = []
	for f in finals:
		targets = []
		if f.opportunity_item and f.opportunity_item in row_names:
			targets = [f.opportunity_item]
		else:
			targets = [r.name for r in opp_rows if r.item_code == f.item_code]

		if not targets:
			skipped.append(f.item_code)
			continue

		for t in targets:
			frappe.db.set_value("Opportunity Item", t, rate_field, flt(f.rate), update_modified=False)
		updated.append({
			"item_code": f.item_code,
			"rate": flt(f.rate),
			"supplier": f.supplier_name,
			"sq": f.sq,
			"rows": len(targets)
		})

	if updated:
		lines = "<br>".join(
			f"{u['item_code']}: ₹{u['rate']:,.0f} from {u['supplier']} ({u['sq']})" for u in updated
		)
		opp.add_comment("Comment", _("Buying rates updated from Compare prices:<br>{0}").format(lines))
		frappe.db.set_value("Opportunity", opportunity, "modified", frappe.utils.now(), update_modified=False)

	frappe.db.commit()
	return {"updated": updated, "skipped": skipped}

