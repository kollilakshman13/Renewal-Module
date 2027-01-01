import frappe
from frappe.utils import flt, cint, getdate, nowdate
import json
import re
from datetime import date, timedelta
import calendar
from renewal_module import access

VALID_SORT_FIELDS = {
	"name",
	"title",
	"customer_name",
	"subject",
	"party_name",
	"sales_stage",
	"status",
	"custom_status",
	"opportunity_amount",
	"total",
	"probability",
	"expected_closing",
	"opportunity_owner",
	"modified",
	"creation",
	"heat_score",
}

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
	"contains": "like",
	"does not contain": "not like",
	"descendants of": "descendants of",
	"descendants of (inclusive)": "descendants of (inclusive)",
	"not descendants of": "not descendants of",
	"ancestors of": "ancestors of",
	"not ancestors of": "not ancestors of",
}


SALES_RESTRICTED_OPP_ROLES = {"Sales User", "Sales Manager"}


def _get_opp_role_policy(user):
	"""Return Opportunity permission policy based on Role Permission Manager.

	Keeps the strict Team / Hierarchy / Private restrictions for pure Sales User / Sales Manager
	accounts, while allowing other roles configured in Role Permission Manager (e.g. Accounts User,
	Renewal Support) to follow DocPerm / Custom DocPerm (respecting if_owner and permission ticks).
	"""
	if not user or user == "Guest":
		return "block", []

	roles = set(frappe.get_roles(user))
	if user == "Administrator" or "System Manager" in roles:
		return "bypass", []

	table = "Custom DocPerm" if frappe.db.exists("Custom DocPerm", {"parent": "Opportunity"}) else "DocPerm"
	all_rows = frappe.get_all(
		table,
		filters={"parent": "Opportunity", "permlevel": 0, "read": 1},
		fields=["role", "if_owner", "read", "write", "create", "delete", "share", "print", "email", "export", "import", "report"],
		limit_page_length=0,
	)
	matched = [r for r in all_rows if r.role in roles]
	if not matched:
		return "block", []

	non_sales = [r for r in matched if r.role not in SALES_RESTRICTED_OPP_ROLES]
	if non_sales:
		if any(not cint(r.if_owner) for r in non_sales):
			return "role_all", non_sales
		return "role_own", non_sales

	return "sales_restricted", matched


def _opp_company_perm_sql(user, table_alias="`tabOpportunity`"):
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


def _user_allows_opp_company(user, doc):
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


def _is_opp_owner_or_assigned(doc, user):
	"""Return True if user owns or is assigned to the Opportunity."""
	owner = doc.get("opportunity_owner") or doc.owner or ""
	if user == owner or doc.owner == user:
		return True
	if doc.get("_assign"):
		try:
			assigns = frappe.parse_json(doc._assign or "[]")
			if isinstance(assigns, list) and user in assigns:
				return True
		except Exception:
			pass
	return False


def get_user_opportunity_permission(user):
	"""
	Returns the permission filter query for the specified user with fast Redis/local caching.
	  - Administrator / System Manager: full access ("").
	  - Non-Sales roles with Opportunity Read permission (if_owner = 0): full access per Role Permission Manager.
	  - Non-Sales roles with Opportunity Read permission (if_owner = 1): restricted to own/assigned records.
	  - Pure Sales User / Sales Manager: strictly enforces Own, Hierarchy (reports_to), Team, Global, and DocShare.
	  - Users with no Opportunity Read role: blocked ("1=0").
	"""
	if not user or user == "Administrator":
		return ""

	cache_key = f"opp_list_v3_perm_v2_{user}"
	if hasattr(frappe.local, cache_key):
		return getattr(frappe.local, cache_key)

	try:
		cache = frappe.cache()
		cached_val = cache.get_value(cache_key)
		if cached_val is not None:
			setattr(frappe.local, cache_key, cached_val)
			return cached_val
	except Exception:
		pass

	mode, _role_rows = _get_opp_role_policy(user)
	t = "`tabOpportunity`"
	esc = frappe.db.escape

	if mode == "bypass":
		cond = ""
	elif mode == "block":
		cond = "1=0"
	elif mode == "role_all":
		cond = _opp_company_perm_sql(user, t)
	elif mode == "role_own":
		user_json = "%" + frappe.as_json(user) + "%"
		cond = (
			f"({t}.owner = {esc(user)} OR ifnull({t}.opportunity_owner, '') = {esc(user)} "
			f"OR {t}._assign like {esc(user_json)})"
		)
		comp_sql = _opp_company_perm_sql(user, t)
		if comp_sql:
			cond += f" AND {comp_sql}"
	else:
		from renewal_module import access

		emp = access.employee_of(user)
		user_json = "%" + frappe.as_json(user) + "%"
		ors = [
			# 1. Own record (owner, opportunity_owner, or assigned to)
			f"{t}.owner = {esc(user)}",
			f"ifnull({t}.opportunity_owner, '') = {esc(user)}",
			f"{t}._assign like {esc(user_json)}",
		]

		# 2. Subordinates in employee hierarchy (people reporting to this user directly or indirectly)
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
			ors.append(f"({t}.owner in ({below_sql}) or {t}.opportunity_owner in ({below_sql}))")

		# 3. Team visibility (members of the teams assigned to this opportunity)
		teams = list(access.user_teams(user, emp).keys()) if emp else []
		if teams:
			teams_sql = ", ".join(esc(x) for x in teams)
			ors.append(
				f"(ifnull({t}.siq_visibility, 'Private') = 'Team' and exists ("
				f"select 1 from `tabSaleIQ Record Team` srt where srt.parent = {t}.name"
				f" and srt.parenttype = 'Opportunity' and srt.team in ({teams_sql})))"
			)

		# 4. Global visibility
		ors.append(f"ifnull({t}.siq_visibility, 'Private') = 'Global'")

		# 5. Explicit shares (DocShare)
		ors.append(
			f"{t}.name in (select ds.share_name from `tabDocShare` ds "
			f"where ds.share_doctype = 'Opportunity' and ds.`read` = 1 "
			f"and (ds.user = {esc(user)} or ds.everyone = 1))"
		)

		cond = "(" + " OR ".join(ors) + ")"

		comp_sql = _opp_company_perm_sql(user, t)
		if comp_sql:
			cond += f" AND {comp_sql}"

	try:
		frappe.cache().set_value(cache_key, cond, expires_in_sec=180)
	except Exception:
		pass

	setattr(frappe.local, cache_key, cond)
	return cond


def has_opportunity_permission(doc, ptype="read", user=None, visited=None):
	"""
	Verifies permissions for an Opportunity record:
	  1. Administrator or System Manager
	  2. Non-Sales roles in Role Permission Manager (if_owner & permission ticks)
	  3. For pure Sales User / Sales Manager: ownership, assignment, hierarchy, team, global, DocShare, linked Quotation
	"""
	if not doc:
		return False
	if isinstance(doc, (str, int)):
		doc = frappe.get_doc("Opportunity", doc)
	if visited is None:
		visited = set()
	key = ("Opportunity", doc.name)
	if key in visited:
		return False
	visited.add(key)

	user = user or frappe.session.user
	if not user or user == "Guest":
		return False

	mode, role_rows = _get_opp_role_policy(user)
	if mode == "bypass":
		return True
	if mode == "block":
		return False

	if not _user_allows_opp_company(user, doc):
		return False

	ptype = (ptype or "read").lower()
	ptype_col = ptype if ptype in ("read", "write", "create", "delete", "share", "print", "email", "export", "import", "report") else "read"
	is_owner = _is_opp_owner_or_assigned(doc, user)

	if mode in ("role_all", "role_own"):
		if any(cint(r.get(ptype_col)) and (not cint(r.if_owner) or is_owner) for r in role_rows):
			return True
		share_field = ptype if ptype in ("read", "write", "share") else "read"
		if frappe.db.exists("DocShare", {"share_doctype": "Opportunity", "share_name": doc.name, "user": user, share_field: 1}):
			return True
		return False

	# Pure Sales User / Sales Manager: apply strict visibility rules
	if is_owner:
		return True

	from renewal_module import access

	# 2. Hierarchy and Sales Person check
	owner = doc.get("opportunity_owner") or doc.owner or ""
	emp = access.employee_of(user)
	owner_emp = access.employee_of(owner)
	vis = (doc.get("siq_visibility") or "Private").strip()

	if emp:
		sp_name = frappe.db.get_value("Sales Person", {"employee": emp}, "name")
		if sp_name and (doc.get("custom_sales_person") == sp_name or doc.get("sales_person") == sp_name):
			return True
		for st in (doc.get("sales_team") or []):
			st_sp = st.get("sales_person") if isinstance(st, dict) else getattr(st, "sales_person", None)
			if sp_name and st_sp == sp_name:
				return True

	if emp and owner_emp:
		bosses = access.boss_chain(owner_emp)
		if emp in bosses:
			return True

	# 3. Team visibility: check if user belongs to one of the assigned teams
	if vis == "Team":
		tf = access.teams_field("Opportunity")
		team_rows = frappe.get_all(
			"SaleIQ Record Team",
			filters={"parenttype": "Opportunity", "parent": doc.name, "parentfield": tf or "siq_teams"},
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
						if frappe.utils.cint(tr.get("read", 1)) or frappe.utils.cint(tr.get("write", 0)) or frappe.utils.cint(tr.get("share", 0)):
							return True
					elif ptype == "write":
						if frappe.utils.cint(tr.get("write", 0)):
							return True
					elif ptype == "share":
						if frappe.utils.cint(tr.get("share", 0)):
							return True

	# 4. Global visibility: if user's role allows Opportunity
	if vis == "Global" and ptype in ("read", "print", "email", "report"):
		level, ticks, roles = access.role_access(user, "Opportunity")
		if level != "None":
			return True

	# 5. Shared directly with user via DocShare
	share_field = ptype if ptype in ("read", "write", "share") else "read"
	if frappe.db.exists("DocShare", {"share_doctype": "Opportunity", "share_name": doc.name, "user": user, share_field: 1}):
		return True

	# 6. Read access via linked Quotations (allows reading the opportunity if you can access its quotation, but NEVER grants write or share)
	if ptype in ("read", "print", "email", "report"):
		try:
			linked_q = frappe.get_all("Quotation", filters={"opportunity": doc.name, "docstatus": ["!=", 2]}, pluck="name", limit=10)
			if linked_q:
				from renewal_module.custom_module.page.quote_list_v3.quote_list_v3 import has_quotation_permission
				for q_name in linked_q:
					if ("Quotation", q_name) not in visited:
						if has_quotation_permission(q_name, "read", user=user, visited=visited):
							return True
		except Exception:
			pass

	return False


def get_base_fiscal_year_start():
	"""
	Determines the base start year for fiscal calculations.
	First checks system's Quotation/Opportunity series configuration
	to reflect the active business fiscal year (e.g. QTN.2526 / 2526 -> 2025).
	Falls back to calendar date (April 1 to March 31 cycle).
	"""
	if hasattr(frappe.local, "opp_list_v3_base_fy_start"):
		return frappe.local.opp_list_v3_base_fy_start

	val = None
	try:
		ns = frappe.db.get_value("Property Setter", {"doc_type": "Quotation", "field_name": "naming_series", "property": "default"}, "value")
		if ns:
			m = re.search(r"(\d{2})(\d{2})", ns)
			if m:
				y1 = int(m.group(1))
				y2 = int(m.group(2))
				if y2 == (y1 + 1) % 100:
					val = 2000 + y1
	except Exception:
		pass

	if not val:
		try:
			latest_series = frappe.db.sql("SELECT name FROM `tabSeries` WHERE name LIKE 'QTN%' ORDER BY name DESC LIMIT 10", as_dict=True)
			for s in latest_series:
				m = re.search(r"QTN(\d{2})(\d{2})", s.name)
				if m:
					y1 = int(m.group(1))
					y2 = int(m.group(2))
					if y2 == (y1 + 1) % 100:
						val = 2000 + y1
						break
		except Exception:
			pass

	if not val:
		today = getdate(nowdate())
		val = today.year if today.month >= 4 else today.year - 1

	frappe.local.opp_list_v3_base_fy_start = val
	return val


def get_fiscal_quarter_dates(today, offset_quarters=0):
	"""
	Returns (start_date, end_date) for financial quarters starting April 1 (01-04):
	Q1: Apr 01 - Jun 30
	Q2: Jul 01 - Sep 30
	Q3: Oct 01 - Dec 31
	Q4: Jan 01 - Mar 31
	"""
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
	"""
	Calculates (start_date, end_date) strings (YYYY-MM-DD) for standard timespans,
	matching opp_list.js timespan ranges.
	"""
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
	# Fiscal Quarters (01-04 to 31-03 cycle)
	elif span in ("this quarter", "this fiscal quarter"):
		return get_fiscal_quarter_dates(today, offset_quarters=0)
	elif span in ("last quarter", "last fiscal quarter"):
		return get_fiscal_quarter_dates(today, offset_quarters=-1)
	elif span in ("next quarter", "next fiscal quarter"):
		return get_fiscal_quarter_dates(today, offset_quarters=1)

	# Fiscal Years (01-04 to 31-03 cycle)
	elif span in ("this year", "this fiscal year", "current year", "current fiscal year"):
		sy = get_base_fiscal_year_start()
		return f"{sy}-04-01", f"{sy + 1}-03-31"
	elif span in ("last year", "last fiscal year", "previous year", "previous fiscal year"):
		sy = get_base_fiscal_year_start() - 1
		return f"{sy}-04-01", f"{sy + 1}-03-31"
	elif span in ("next year", "next fiscal year"):
		sy = get_base_fiscal_year_start() + 1
		return f"{sy}-04-01", f"{sy + 1}-03-31"

	# Calendar Year (01-01 to 12-31) if explicitly selected
	elif span in ("this calendar year", "current calendar year"):
		return f"{today.year}-01-01", f"{today.year}-12-31"
	elif span in ("last calendar year", "previous calendar year"):
		return f"{today.year - 1}-01-01", f"{today.year - 1}-12-31"
	elif span == "next calendar year":
		return f"{today.year + 1}-01-01", f"{today.year + 1}-12-31"

	# Calendar Quarters if explicitly selected
	elif span == "this calendar quarter":
		quarter = (today.month - 1) // 3
		start_month = quarter * 3 + 1
		start = date(today.year, start_month, 1)
		end_month = start_month + 2
		_, last_day = calendar.monthrange(today.year, end_month)
		return str(start), str(date(today.year, end_month, last_day))
	elif span == "last calendar quarter":
		quarter = (today.month - 1) // 3
		if quarter == 0:
			year = today.year - 1
			start_month = 10
			end_month = 12
		else:
			year = today.year
			start_month = (quarter - 1) * 3 + 1
			end_month = start_month + 2
		start = date(year, start_month, 1)
		_, last_day = calendar.monthrange(year, end_month)
		return str(start), str(date(year, end_month, last_day))
	elif span == "next calendar quarter":
		quarter = (today.month - 1) // 3
		if quarter == 3:
			year = today.year + 1
			start_month = 1
			end_month = 3
		else:
			year = today.year
			start_month = (quarter + 1) * 3 + 1
			end_month = start_month + 2
		start = date(year, start_month, 1)
		_, last_day = calendar.monthrange(year, end_month)
		return str(start), str(date(year, end_month, last_day))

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
	"""
	Builds a parameterized SQL condition snippet for parent or child fields.
	"""
	# status and custom_status are separate fields: each filters on its own column
	col_sql = f"{table_sql}.`{col_name}`"
	op_lower = str(op or "").strip().lower()
	op_lower = OP_ALIAS_MAP.get(op_lower, op_lower)

	if op_lower in ("descendants of", "descendants of (inclusive)", "not descendants of", "ancestors of", "not ancestors of"):
		ref_doctype = "Territory" if col_name == "territory" else "Customer Group" if col_name == "customer_group" else None
		if not ref_doctype:
			try:
				f_meta = frappe.get_meta("Opportunity").get_field(col_name)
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
		items = []
		if isinstance(val, (list, tuple)):
			items = [str(x).strip() for x in val if str(x).strip()]
		elif isinstance(val, str):
			items = [x.strip() for x in val.split(",") if x.strip()]
		if not items:
			return None
		placeholders = []
		for j, it in enumerate(items):
			p_key = f"{param_prefix}_{j}"
			params[p_key] = it
			placeholders.append(f"%({p_key})s")
		return f"{col_sql} {op_lower.upper()} ({', '.join(placeholders)})"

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
		if table_sql == "`tabOpportunity`" and col_name in ("creation", "modified") and isinstance(val, str) and len(val.strip()) == 10 and "-" in val:
			return f"DATE({col_sql}) {op_lower} %({param_prefix})s"
		return f"{col_sql} {op_lower} %({param_prefix})s"

	return None

# Status rules for the list. The Status dropdown uses Custom Status only (empty = Open);
# the KPI tiles keep the pipeline rules below.
# This month, by transaction date (creation date when that is empty)
THIS_MONTH_SQL = "((`tabOpportunity`.transaction_date BETWEEN %(kpi_month_start)s AND %(kpi_month_end)s) OR (`tabOpportunity`.transaction_date IS NULL AND `tabOpportunity`.creation BETWEEN %(kpi_month_start_dt)s AND %(kpi_month_end_dt)s))"
CUSTOM_STATUS_SQL = "IFNULL(NULLIF(`tabOpportunity`.custom_status, ''), 'Open')"
OPEN_PIPELINE_SQL = "(`tabOpportunity`.status NOT IN ('Converted', 'Lost', 'Closed') AND IFNULL(`tabOpportunity`.custom_status, '') NOT IN ('Closed', 'Partially Closed'))"
WON_SQL = "(`tabOpportunity`.status = 'Converted' OR `tabOpportunity`.sales_stage = 'Closed Won')"
CLOSED_DEALS_SQL = "(`tabOpportunity`.status IN ('Converted', 'Lost', 'Closed') OR IFNULL(`tabOpportunity`.custom_status, '') IN ('Closed', 'Partially Closed'))"

STATUS_COLORS = {
	"Open": "#2f4de0",
	"Replied": "#0ea5e9",
	"Quotation": "#8b5cf6",
	"Converted": "#10b981",
	"Lost": "#e11d48",
	"Closed": "#64748b",
	"Partially Closed": "#d97706",
}


def compute_opportunity_heat_score(
	stage,
	amt,
	party,
	mod_date,
	contacts=None,
	num_quotes=0,
	num_comms=0,
	has_gst=False,
	order_cnt=0,
):
	"""
	Calculates the Opportunity Heat Score (0-100) based on 6 core pillars:
	1. Customer Engagement (Max 25 pts)
	2. Decision Maker Access (Max 20 pts)
	3. Buying Signals (Max 20 pts)
	4. Opportunity Value (Max 10 pts)
	5. Company Intelligence / History (Max 10 pts)
	6. Sales Activity Freshness (Max 15 pts)
	"""
	from datetime import datetime
	now = datetime.now()

	# Factor 1: Customer Engagement (Max 25)
	eng_note = ""
	if stage in ["Negotiation", "Order Committed", "Closed Won"]:
		eng_score = 20
		eng_note = f"Stage: {stage} (+20)"
	elif stage in ["Proposal", "POC/Demos/Webinar/Session"]:
		eng_score = 15
		eng_note = f"Stage: {stage} (+15)"
	elif stage == "Initial Analysis":
		eng_score = 10
		eng_note = "Requirements identified (+10)"
	else:
		eng_score = 5
		eng_note = "Early inquiry (+5)"

	if num_comms > 0:
		eng_score = min(25, eng_score + 5)
		eng_note += f", {num_comms} comms (+5)"

	# Factor 2: Decision Maker Access (Max 20)
	dm_score = 0
	top_designation = ""
	for c in (contacts or []):
		desig = ""
		if isinstance(c, dict):
			desig = (c.get("designation") or "").strip()
		elif hasattr(c, "designation"):
			desig = (getattr(c, "designation", "") or "").strip()
		d = desig.lower()
		if any(k in d for k in ["ceo", "director", "founder", "managing director", "president", "vp", "vice president", "owner"]):
			if dm_score < 20:
				dm_score = 20
				top_designation = desig
		elif any(k in d for k in ["cto", "cio", "ciso", "head", "general manager"]):
			if dm_score < 15:
				dm_score = 15
				top_designation = desig
		elif any(k in d for k in ["manager", "lead", "asst. manager"]):
			if dm_score < 10:
				dm_score = 10
				top_designation = desig
		elif any(k in d for k in ["executive", "admin", "engineer", "person"]):
			if dm_score < 5:
				dm_score = 5
				top_designation = desig

	# Factor 3: Buying Signals (Max 20)
	if num_quotes > 0:
		bs_score = 20
		bs_note = f"{num_quotes} Quotation(s) prepared (+20)"
	elif stage in ["Negotiation", "Proposal", "Closed Won"]:
		bs_score = 15
		bs_note = f"Stage at {stage} (+15)"
	elif stage == "POC/Demos/Webinar/Session":
		bs_score = 10
		bs_note = "POC / Demo requested (+10)"
	else:
		bs_score = 5
		bs_note = "Items mapped (+5)"

	# Factor 4: Opportunity Value (Max 10)
	amt_val = flt(amt or 0)
	if amt_val >= 1000000:
		val_score = 10
		val_note = "> ₹10 Lakhs (+10)"
	elif amt_val >= 200000:
		val_score = 8
		val_note = "₹2L - ₹10L (+8)"
	elif amt_val >= 50000:
		val_score = 5
		val_note = "₹50K - ₹2L (+5)"
	elif amt_val > 0:
		val_score = 2
		val_note = "< ₹50K (+2)"
	else:
		val_score = 0
		val_note = "₹0 (0)"

	# Factor 5: Company Intelligence (Max 10)
	comp_score = 0
	comp_notes = []
	if has_gst:
		comp_score += 4
		comp_notes.append("GST Registered (+4)")
	if order_cnt > 5:
		comp_score += 6
		comp_notes.append(f"Repeat Customer: {order_cnt} Orders (+6)")
	elif order_cnt > 0:
		comp_score += 4
		comp_notes.append(f"Existing Customer: {order_cnt} Order (+4)")
	else:
		comp_notes.append("New Customer (0)")
	comp_score = min(10, comp_score)
	comp_note = ", ".join(comp_notes)

	# Factor 6: Freshness (Max 15)
	fresh_score = 0
	if mod_date:
		if isinstance(mod_date, str):
			try:
				mod_dt = datetime.fromisoformat(mod_date.split(".")[0].replace("Z", ""))
			except Exception:
				mod_dt = now
		else:
			mod_dt = mod_date
		diff_days = max(0, (now - mod_dt).days)
		if diff_days <= 2:
			fresh_score = 15
			fresh_note = f"Active ({diff_days}d ago) (+15)"
		elif diff_days <= 7:
			fresh_score = 10
			fresh_note = f"Active last 7 days ({diff_days}d ago) (+10)"
		elif diff_days <= 30:
			fresh_score = 5
			fresh_note = f"Active this month ({diff_days}d ago) (+5)"
		else:
			fresh_score = 0
			fresh_note = f"Stale ({diff_days}d ago) (0)"
	else:
		fresh_note = "No activity logged (0)"

	total = eng_score + dm_score + bs_score + val_score + comp_score + fresh_score

	if total >= 81:
		tier = "Very Hot"
		color = "#dc2626"
		bg = "#fee2e2"
		icon = "🔥"
	elif total >= 61:
		tier = "Hot"
		color = "#ea580c"
		bg = "#ffedd5"
		icon = "🟠"
	elif total >= 31:
		tier = "Warm"
		color = "#ca8a04"
		bg = "#fef9c3"
		icon = "🟡"
	else:
		tier = "Cold"
		color = "#2563eb"
		bg = "#dbeafe"
		icon = "🔵"

	return {
		"score": total,
		"tier": tier,
		"color": color,
		"bg": bg,
		"icon": icon,
		"breakdown": {
			"engagement": eng_score,
			"eng_note": eng_note,
			"decision_maker": dm_score,
			"decision_maker_title": top_designation,
			"buying_signals": bs_score,
			"bs_note": bs_note,
			"value": val_score,
			"val_note": val_note,
			"company": comp_score,
			"comp_note": comp_note,
			"freshness": fresh_score,
			"fresh_note": fresh_note,
		}
	}


def attach_heat_scores_to_rows(rows):
	if not rows:
		return rows

	opp_names = [r["name"] for r in rows if r.get("name")]
	if not opp_names:
		return rows

	contacts_by_opp = {}
	try:
		conts = frappe.get_all(
			"Renewal Contacts",
			filters={"parent": ["in", opp_names]},
			fields=["parent", "designation", "user_name"]
		)
		for c in conts:
			contacts_by_opp.setdefault(c.parent, []).append(c)
	except Exception:
		contacts_by_opp = {}

	quotes_by_opp = {}
	try:
		quotes = frappe.get_all(
			"Quotation",
			filters={"opportunity": ["in", opp_names], "docstatus": ["!=", 2]},
			fields=["opportunity", "name"]
		)
		for q in quotes:
			quotes_by_opp.setdefault(q.opportunity, []).append(q.name)
	except Exception:
		quotes_by_opp = {}

	comms_by_opp = {}
	try:
		comms = frappe.get_all(
			"Communication",
			filters={"reference_doctype": "Opportunity", "reference_name": ["in", opp_names]},
			fields=["reference_name", "name"]
		)
		for cm in comms:
			comms_by_opp.setdefault(cm.reference_name, []).append(cm.name)
	except Exception:
		comms_by_opp = {}

	customers = list({r.get("party_name") for r in rows if r.get("party_name")})
	cust_gstin_map = {}
	cust_orders_map = {}
	if customers:
		try:
			cust_records = frappe.get_all("Customer", filters={"name": ["in", customers]}, fields=["name", "gstin"])
			cust_gstin_map = {c.name: bool(c.get("gstin")) for c in cust_records}
		except Exception:
			cust_gstin_map = {}

		try:
			order_counts = frappe.get_all(
				"Sales Order",
				filters={"docstatus": 1, "customer": ["in", customers]},
				##fields=["customer", "count(name) as cnt"],
				fields=["customer", {"COUNT": "name", "as": "cnt"}],
				group_by="customer"
			)
			cust_orders_map = {oc.customer: cint(oc.cnt) for oc in order_counts}
		except Exception:
			cust_orders_map = {}

	for r in rows:
		name = r.get("name")
		stage = r.get("sales_stage") or ""
		amt = flt(r.get("opportunity_amount") or r.get("total") or 0)
		party = r.get("party_name")
		mod_date = r.get("modified")

		res = compute_opportunity_heat_score(
			stage=stage,
			amt=amt,
			party=party,
			mod_date=mod_date,
			contacts=contacts_by_opp.get(name, []),
			num_quotes=len(quotes_by_opp.get(name, [])),
			num_comms=len(comms_by_opp.get(name, [])),
			has_gst=cust_gstin_map.get(party, False),
			order_cnt=cust_orders_map.get(party, 0),
		)

		r["heat_score"] = res["score"]
		r["heat_tier"] = res["tier"]
		r["heat_color"] = res["color"]
		r["heat_bg"] = res["bg"]
		r["heat_icon"] = res["icon"]
		r["heat_breakdown"] = res["breakdown"]

	return rows


def calculate_heat_score_for_doc(d):
	if not d:
		return None
	name = d.get("name")
	stage = d.get("sales_stage") or ""
	amt = flt(d.get("opportunity_amount") or d.get("total") or 0)
	party = d.get("party_name")
	mod_date = d.get("modified")
	contacts = d.get("contact_list") or []

	num_quotes = 0
	try:
		num_quotes = frappe.db.count("Quotation", {"opportunity": name, "docstatus": ["!=", 2]})
	except Exception:
		pass

	num_comms = 0
	try:
		num_comms = frappe.db.count("Communication", {"reference_doctype": "Opportunity", "reference_name": name})
	except Exception:
		pass

	has_gst = False
	order_cnt = 0
	if party:
		try:
			cust = frappe.db.get_value("Customer", party, ["gstin"], as_dict=True)
			if cust and cust.get("gstin"):
				has_gst = True
		except Exception:
			pass
		try:
			order_cnt = frappe.db.count("Sales Order", {"customer": party, "docstatus": 1})
		except Exception:
			pass

	return compute_opportunity_heat_score(
		stage=stage,
		amt=amt,
		party=party,
		mod_date=mod_date,
		contacts=contacts,
		num_quotes=num_quotes,
		num_comms=num_comms,
		has_gst=has_gst,
		order_cnt=order_cnt,
	)


@frappe.whitelist()
def get_opportunity_list_data(
	sort="modified",
	dir="desc",
	page=1,
	per=20,
	status="All",
	ids=None,
	custs=None,
	owners=None,
	adv_filters=None,
	dash_filters=None,
):
	"""
	Returns dynamic opportunities, pagination, KPIs, and status counts for opp-list-v3.
	dash_filters: Opportunity Dashboard filters ("View all in Opp List" of Top committed deals).
	"""
	if not frappe.has_permission("Opportunity", "read"):
		frappe.throw(frappe._("Not permitted to view Opportunities"), frappe.PermissionError)

	_ensure_opportunity_item_discount_field()
	_ensure_sales_stage_max_days_field()

	# 1. Validate sorting
	sort_field = str(sort or "modified").strip()
	if sort_field not in VALID_SORT_FIELDS:
		sort_field = "modified"

	sort_dir = str(dir or "desc").strip().lower()
	if sort_dir not in ("asc", "desc"):
		sort_dir = "desc"

	page = max(1, cint(page or 1))
	per = max(1, min(100, cint(per or 20)))
	offset = (page - 1) * per

	# 2. Parse parameters
	if isinstance(ids, str):
		try:
			ids = json.loads(ids)
		except Exception:
			ids = [x.strip() for x in ids.split(",") if x.strip()]
	ids = [str(x).strip() for x in (ids or []) if str(x).strip()]

	if isinstance(custs, str):
		try:
			custs = json.loads(custs)
		except Exception:
			custs = [x.strip() for x in custs.split(",") if x.strip()]
	custs = [str(x).strip() for x in (custs or []) if str(x).strip()]

	if isinstance(owners, str):
		try:
			owners = json.loads(owners)
		except Exception:
			owners = [x.strip() for x in owners.split(",") if x.strip()]
	owners = [str(x).strip() for x in (owners or []) if str(x).strip()]

	if isinstance(adv_filters, str):
		try:
			adv_filters = json.loads(adv_filters)
		except Exception:
			adv_filters = []
	adv_filters = adv_filters or []

	# Date setup for monthly KPI scoping
	today = nowdate()
	today_date = getdate(today)
	month_start = str(today_date.replace(day=1))
	last_day = calendar.monthrange(today_date.year, today_date.month)[1]
	month_end = str(today_date.replace(day=last_day))

	has_user_filters = bool(ids or custs or owners or adv_filters or dash_filters)

	if not has_user_filters:
		kpi_context = "this_month"
		kpi_context_label = f"{today_date.strftime('%b %Y')}"
	else:
		kpi_context = "filtered"
		kpi_context_label = "Filtered"

	# 3. Build parameterized WHERE clause (table rows show normal un-scoped data by default)
	conditions = ["1=1"]
	params = {}

	# User-based permissions (cached for speed)
	current_user = frappe.session.user
	user_match_cond = get_user_opportunity_permission(current_user)
	if user_match_cond:
		conditions.append(user_match_cond)

	# Status: the Status dropdown filters on Custom Status only (empty counts as Open).
	# The KPI tiles send their own names (Open Pipeline, Weighted Pipeline, Closing This Month, Won,
	# Closed Deals) and keep their pipeline rules. No default month limit: all data unless filtered.
	status_val = str(status or "All").strip()
	if status_val and status_val != "All":
		if status_val == "Closing This Month":
			conditions.append(f"{OPEN_PIPELINE_SQL} AND `tabOpportunity`.expected_closing BETWEEN %(status_m_start)s AND %(status_m_end)s")
			params["status_m_start"] = month_start
			params["status_m_end"] = month_end
		elif status_val == "Weighted Pipeline":
			conditions.append(OPEN_PIPELINE_SQL)
			conditions.append("IFNULL(`tabOpportunity`.opportunity_amount, 0) > 0 AND IFNULL(`tabOpportunity`.probability, 0) > 0")
		elif status_val == "Open Pipeline":
			conditions.append(OPEN_PIPELINE_SQL)
		elif status_val in ("Won", "Converted"):
			conditions.append(WON_SQL)
		elif status_val == "Closed Deals":
			conditions.append(CLOSED_DEALS_SQL)
		else:
			conditions.append(f"{CUSTOM_STATUS_SQL} = %(status)s")
			params["status"] = status_val

		# A KPI tile clicked with no other filters: the tiles show this month, so the rows do too.
		# A Custom Status picked from the dropdown shows all data.
		if not has_user_filters and status_val in ("Open Pipeline", "Weighted Pipeline", "Won", "Converted", "Closed Deals"):
			conditions.append(THIS_MONTH_SQL)
			params.update(kpi_month_start=month_start, kpi_month_end=month_end,
				kpi_month_start_dt=f"{month_start} 00:00:00", kpi_month_end_dt=f"{month_end} 23:59:59")

	if ids:
		placeholders = [f"%(id_{i})s" for i in range(len(ids))]
		conditions.append(f"`tabOpportunity`.`name` IN ({', '.join(placeholders)})")
		for i, v in enumerate(ids):
			params[f"id_{i}"] = v

	if dash_filters:
		# Same committed-deals filter as the Opportunity Dashboard card (built on the server, not passed as IDs)
		from renewal_module.custom_module.page.opportunity_dashboard.opportunity_dashboard import get_committed_deals_condition
		dash_cond, dash_params = get_committed_deals_condition(dash_filters)
		conditions.append(dash_cond)
		params.update(dash_params)

	if custs:
		placeholders = [f"%(cust_{i})s" for i in range(len(custs))]
		conditions.append(f"(`tabOpportunity`.`party_name` IN ({', '.join(placeholders)}) OR `tabOpportunity`.`customer_name` IN ({', '.join(placeholders)}))")
		for i, v in enumerate(custs):
			params[f"cust_{i}"] = v

	if owners:
		placeholders_own = [f"%(owner_{i})s" for i in range(len(owners))]
		conditions.append(f"(`tabOpportunity`.`opportunity_owner` IN ({', '.join(placeholders_own)}) OR `tabOpportunity`.`owner` IN ({', '.join(placeholders_own)}))")
		for i, v in enumerate(owners):
			params[f"owner_{i}"] = v

	# Advanced filters validation (supports parent Opportunity and child table fields)
	meta = frappe.get_meta("Opportunity")
	valid_parent_fields = {f.fieldname for f in meta.fields} | {"name", "owner", "creation", "modified", "modified_by", "custom_status", "title", "subject"}
	child_tables = {f.options: f.fieldname for f in meta.fields if f.fieldtype == "Table" and f.options}

	for idx, cond in enumerate(adv_filters):
		if not isinstance(cond, (list, tuple)) or len(cond) < 3:
			continue

		if len(cond) >= 4:
			dt = str(cond[0] or "Opportunity").strip()
			fn = str(cond[1]).strip()
			op = str(cond[2]).strip().lower()
			val = cond[3]
		elif ":" in str(cond[0]):
			parts = str(cond[0]).split(":", 1)
			dt, fn = parts[0].strip(), parts[1].strip()
			op = str(cond[1]).strip().lower()
			val = cond[2]
		else:
			dt = "Opportunity"
			fn = str(cond[0]).strip()
			op = str(cond[1]).strip().lower()
			val = cond[2]

		op = OP_ALIAS_MAP.get(op, op)

		if op not in VALID_ADV_OPS:
			continue

		param_key = f"adv_{idx}"

		if dt == "Opportunity" or dt not in child_tables:
			if fn not in valid_parent_fields:
				continue
			cond_sql = build_sql_condition("`tabOpportunity`", fn, op, val, param_key, params)
			if cond_sql:
				conditions.append(cond_sql)
		else:
			try:
				cmeta = frappe.get_meta(dt)
				valid_child_fields = {cf.fieldname for cf in cmeta.fields} | {"name", "owner", "creation", "modified"}
				if fn not in valid_child_fields:
					continue

				child_table_name = f"`tab{dt}`"
				child_cond = build_sql_condition(child_table_name, fn, op, val, param_key, params)
				if child_cond:
					conditions.append(f"`tabOpportunity`.`name` IN (SELECT DISTINCT parent FROM {child_table_name} WHERE parenttype = 'Opportunity' AND {child_cond})")
			except Exception:
				continue

	where_clause = " AND ".join(conditions)

	# 4. Total matching count
	total_count_query = f"SELECT COUNT(*) FROM `tabOpportunity` WHERE {where_clause}"
	total = frappe.db.sql(total_count_query, params)[0][0]

	# 5. Order by clause (matching opp_list model: modified desc by default)
	if status_val == "Weighted Pipeline" and sort_field == "modified":
		order_clause = f"(IFNULL(`tabOpportunity`.`opportunity_amount`, 0) * IFNULL(`tabOpportunity`.`probability`, 0) / 100.0) DESC, `tabOpportunity`.`modified` DESC"
	elif sort_field == "heat_score":
		order_clause = f"`tabOpportunity`.`probability` {sort_dir.upper()}, `tabOpportunity`.`modified` DESC"
	elif sort_field in ("modified", "creation"):
		order_clause = f"`tabOpportunity`.`{sort_field}` {sort_dir.upper()}"
	elif sort_field in ("opportunity_amount", "probability"):
		order_clause = f"`tabOpportunity`.`{sort_field}` {sort_dir.upper()}, `tabOpportunity`.`modified` DESC"
	else:
		order_clause = f"CASE WHEN `tabOpportunity`.`{sort_field}` IS NULL OR `tabOpportunity`.`{sort_field}` = '' THEN 1 ELSE 0 END, `tabOpportunity`.`{sort_field}` {sort_dir.upper()}, `tabOpportunity`.`modified` DESC"

	# 6. Fetch rows
	fields = [
		"`tabOpportunity`.`name`",
		"`tabOpportunity`.`title`",
		"`tabOpportunity`.`subject`",
		"`tabOpportunity`.`customer_name`",
		"`tabOpportunity`.`party_name`",
		"`tabOpportunity`.`opportunity_from`",
		"`tabOpportunity`.`opportunity_type`",
		"`tabOpportunity`.`territory`",
		"`tabOpportunity`.`sales_stage`",
		"`tabOpportunity`.`status`",
		"`tabOpportunity`.`custom_status`",
		"`tabOpportunity`.`opportunity_amount`",
		"`tabOpportunity`.`total`",
		"`tabOpportunity`.`probability`",
		"`tabOpportunity`.`expected_closing`",
		"`tabOpportunity`.`opportunity_owner`",
		"`tabOpportunity`.`owner`",
		"`tabOpportunity`.`currency`",
		"`tabOpportunity`.`modified`",
	]
	rows_query = f"""
		SELECT {', '.join(fields)}
		FROM `tabOpportunity`
		WHERE {where_clause}
		ORDER BY {order_clause}
		LIMIT %(limit)s OFFSET %(offset)s
	"""
	query_params = dict(params, limit=per, offset=offset)
	rows = frappe.db.sql(rows_query, query_params, as_dict=True)
	attach_heat_scores_to_rows(rows)

	if sort_field == "heat_score":
		rows.sort(key=lambda x: flt(x.get("heat_score", 0)), reverse=(sort_dir == "desc"))

	# 7. Dynamic KPIs respecting active filters (except status, since KPIs show status breakdown)
	# Build KPI where clause from the same filters the list uses, minus the quick-status filter
	today = nowdate()
	today_date = getdate(today)
	month_start = str(today_date.replace(day=1))
	last_day = calendar.monthrange(today_date.year, today_date.month)[1]
	month_end = str(today_date.replace(day=last_day))

	kpi_base_where = ["1=1"]
	kpi_params = {"m_start": month_start, "m_end": month_end}
	has_user_filters = bool(ids or custs or owners or adv_filters or dash_filters)

	# Apply Opportunity Dashboard committed-deals filter to KPIs
	if dash_filters:
		kpi_base_where.append(dash_cond)
		kpi_params.update(dash_params)

	if user_match_cond:
		kpi_base_where.append(user_match_cond)


	# Apply IDs filter to KPIs
	if ids:
		kpi_id_ph = [f"%(kpi_id_{i})s" for i in range(len(ids))]
		kpi_base_where.append(f"`tabOpportunity`.`name` IN ({', '.join(kpi_id_ph)})")
		for i, v in enumerate(ids):
			kpi_params[f"kpi_id_{i}"] = v

	# Apply customer filter to KPIs
	if custs:
		kpi_cust_ph = [f"%(kpi_cust_{i})s" for i in range(len(custs))]
		kpi_base_where.append(f"(`tabOpportunity`.`party_name` IN ({', '.join(kpi_cust_ph)}) OR `tabOpportunity`.`customer_name` IN ({', '.join(kpi_cust_ph)}))")
		for i, v in enumerate(custs):
			kpi_params[f"kpi_cust_{i}"] = v

	# Apply owner filter to KPIs
	if owners:
		kpi_owner_ph = [f"%(kpi_owner_{i})s" for i in range(len(owners))]
		kpi_base_where.append(f"(`tabOpportunity`.`opportunity_owner` IN ({', '.join(kpi_owner_ph)}) OR `tabOpportunity`.`owner` IN ({', '.join(kpi_owner_ph)}))")
		for i, v in enumerate(owners):
			kpi_params[f"kpi_owner_{i}"] = v

	# Apply advanced filters to KPIs (excluding status-related ones)
	for idx, cond in enumerate(adv_filters):
		if not isinstance(cond, (list, tuple)) or len(cond) < 3:
			continue

		if len(cond) >= 4:
			dt = str(cond[0] or "Opportunity").strip()
			fn = str(cond[1]).strip()
			op = str(cond[2]).strip().lower()
			val = cond[3]
		elif ":" in str(cond[0]):
			parts = str(cond[0]).split(":", 1)
			dt, fn = parts[0].strip(), parts[1].strip()
			op = str(cond[1]).strip().lower()
			val = cond[2]
		else:
			dt = "Opportunity"
			fn = str(cond[0]).strip()
			op = str(cond[1]).strip().lower()
			val = cond[2]

		if fn in ("status", "custom_status"):
			continue

		op = OP_ALIAS_MAP.get(op, op)
		if op not in VALID_ADV_OPS:
			continue

		param_key = f"kpi_adv_{idx}"

		if dt == "Opportunity" or dt not in child_tables:
			if fn not in valid_parent_fields:
				continue
			cond_sql = build_sql_condition("`tabOpportunity`", fn, op, val, param_key, kpi_params)
			if cond_sql:
				kpi_base_where.append(cond_sql)
		else:
			try:
				cmeta = frappe.get_meta(dt)
				valid_child_fields = {cf.fieldname for cf in cmeta.fields} | {"name", "owner", "creation", "modified"}
				if fn not in valid_child_fields:
					continue

				child_table_name = f"`tab{dt}`"
				child_cond = build_sql_condition(child_table_name, fn, op, val, param_key, kpi_params)
				if child_cond:
					kpi_base_where.append(f"`tabOpportunity`.`name` IN (SELECT DISTINCT parent FROM {child_table_name} WHERE parenttype = 'Opportunity' AND {child_cond})")
			except Exception:
				continue

	# Status counts (Status dropdown) cover all data, like the rows a status shows
	status_where = " AND ".join(kpi_base_where)
	# KPI tiles: this month by default, when no other filters are set
	if not has_user_filters:
		kpi_base_where.append(THIS_MONTH_SQL)
		kpi_params.update(kpi_month_start=month_start, kpi_month_end=month_end,
			kpi_month_start_dt=f"{month_start} 00:00:00", kpi_month_end_dt=f"{month_end} 23:59:59")
	kpi_where = " AND ".join(kpi_base_where)

	# User-based / filtered KPIs
	kpi_rows = frappe.db.sql(f"""
		SELECT
			COUNT(*) as total_count,
			SUM(CASE WHEN {OPEN_PIPELINE_SQL} THEN IFNULL(`tabOpportunity`.opportunity_amount, 0) ELSE 0 END) as open_pipeline,
			SUM(CASE WHEN {OPEN_PIPELINE_SQL} THEN 1 ELSE 0 END) as open_count,
			SUM(CASE WHEN {OPEN_PIPELINE_SQL} THEN (IFNULL(`tabOpportunity`.opportunity_amount, 0) * IFNULL(`tabOpportunity`.probability, 0) / 100.0) ELSE 0 END) as weighted_pipeline,
			SUM(CASE WHEN {OPEN_PIPELINE_SQL} AND IFNULL(`tabOpportunity`.opportunity_amount, 0) > 0 AND IFNULL(`tabOpportunity`.probability, 0) > 0 THEN 1 ELSE 0 END) as weighted_count,
			SUM(CASE WHEN {OPEN_PIPELINE_SQL} AND `tabOpportunity`.expected_closing BETWEEN %(m_start)s AND %(m_end)s THEN IFNULL(`tabOpportunity`.opportunity_amount, 0) ELSE 0 END) as month_val,
			SUM(CASE WHEN {OPEN_PIPELINE_SQL} AND `tabOpportunity`.expected_closing BETWEEN %(m_start)s AND %(m_end)s THEN 1 ELSE 0 END) as month_count,
			SUM(CASE WHEN {WON_SQL} THEN IFNULL(`tabOpportunity`.opportunity_amount, 0) ELSE 0 END) as won_val,
			SUM(CASE WHEN {WON_SQL} THEN 1 ELSE 0 END) as won_count,
			SUM(CASE WHEN {CLOSED_DEALS_SQL} THEN 1 ELSE 0 END) as closed_count
		FROM `tabOpportunity`
		WHERE {kpi_where}
	""", kpi_params, as_dict=True)

	kpi_row = kpi_rows[0] if kpi_rows else {}

	total_all = cint(kpi_row.get("total_count") or 0)
	open_pipeline = flt(kpi_row.get("open_pipeline") or 0)
	open_count = cint(kpi_row.get("open_count") or 0)
	weighted_pipeline = flt(kpi_row.get("weighted_pipeline") or 0)
	# Closing This Month: every open deal expected to close this month, whenever it was created
	# (same rows the tile opens), so it is counted without the this-month creation limit
	closing_row = frappe.db.sql(f"""
		SELECT COUNT(*) AS cnt, SUM(IFNULL(`tabOpportunity`.opportunity_amount, 0)) AS amt
		FROM `tabOpportunity`
		WHERE {status_where} AND {OPEN_PIPELINE_SQL}
			AND `tabOpportunity`.expected_closing BETWEEN %(m_start)s AND %(m_end)s
	""", kpi_params, as_dict=True)
	month_val = flt(closing_row[0].amt) if closing_row else 0
	month_count = cint(closing_row[0].cnt) if closing_row else 0
	won_val = flt(kpi_row.get("won_val") or 0)
	won_count = cint(kpi_row.get("won_count") or 0)
	closed_count = cint(kpi_row.get("closed_count") or 0)
	win_rate = round((won_count / closed_count * 100)) if closed_count > 0 else 0

	# 8. Dynamic Statuses and Counts based on custom_status (filtered)
	status_counts_db = frappe.db.sql(f"""
		SELECT {CUSTOM_STATUS_SQL} as status_name, COUNT(*) as cnt
		FROM `tabOpportunity`
		WHERE {status_where}
		GROUP BY status_name
	""", kpi_params, as_dict=True)

	counts_map = {r.status_name: cint(r.cnt) for r in status_counts_db}

	# Prioritize custom_status options
	cs_field = meta.get_field("custom_status")
	options = [s.strip() for s in (cs_field.options or "").split("\n") if s.strip()] if cs_field else []
	for s in counts_map:
		if s not in options:
			options.append(s)

	dynamic_statuses = []
	for s in options:
		color = STATUS_COLORS.get(s, "#4b5270")
		dynamic_statuses.append({
			"status": s,
			"color": color,
			"count": counts_map.get(s, 0)
		})

	fiscal_years = get_cached_fiscal_years()

	sys_currency = frappe.db.get_default("currency") or "INR"

	return {
		"rows": rows,
		"total": total,
		"page": page,
		"per": per,
		"sort": sort_field,
		"dir": sort_dir,
		"sys_currency": sys_currency,
		"fiscal_years": fiscal_years,
		"kpi_context": kpi_context,
		"kpi_context_label": kpi_context_label,
		"kpis": {
			"total_all": total_all,
			"open_pipeline": open_pipeline,
			"open_count": open_count,
			"weighted_pipeline": weighted_pipeline,
			"weighted_count": cint(kpi_row.get("weighted_count") or 0),
			"month_val": month_val,
			"month_count": month_count,
			"won_val": won_val,
			"won_count": won_count,
			"closed_count": closed_count,
			"win_rate": win_rate,
		},
		"statuses": dynamic_statuses,
	}


def get_cached_fiscal_years():
	cache = frappe.cache()
	fys = cache.get_value("opp_list_v3_fiscal_years")
	if fys is None:
		fys = [
			{"name": f.name, "start": str(f.year_start_date), "end": str(f.year_end_date)}
			for f in frappe.get_all("Fiscal Year", fields=["name", "year_start_date", "year_end_date"], order_by="year_start_date desc")
		]
		cache.set_value("opp_list_v3_fiscal_years", fys, expires_in_sec=86400)
	return fys


@frappe.whitelist()
def search_opportunity_ids(txt=""):
	"""
	Search Opportunities by ID, customer name, party name, or subject
	respecting the user's SaleIQ Opportunity permissions.
	"""
	if not frappe.has_permission("Opportunity", "read"):
		frappe.throw(frappe._("Not permitted to view Opportunities"), frappe.PermissionError)

	current_user = frappe.session.user
	user_match_cond = get_user_opportunity_permission(current_user)
	conditions = ["1=1"]
	params = {}

	if user_match_cond:
		conditions.append(user_match_cond)

	q_trim = (txt or "").strip()
	if q_trim:
		conditions.append(
			"(`tabOpportunity`.`name` LIKE %(q)s OR `tabOpportunity`.`customer_name` LIKE %(q)s OR `tabOpportunity`.`party_name` LIKE %(q)s OR IFNULL(`tabOpportunity`.`title`, '') LIKE %(q)s OR IFNULL(`tabOpportunity`.`subject`, '') LIKE %(q)s)"
		)
		params["q"] = f"%{q_trim}%"

	where_clause = " AND ".join(conditions)
	query = f"""
		SELECT `tabOpportunity`.`name`, `tabOpportunity`.`customer_name`, `tabOpportunity`.`party_name`
		FROM `tabOpportunity`
		WHERE {where_clause}
		ORDER BY `tabOpportunity`.`modified` DESC
		LIMIT 50
	"""
	rows = frappe.db.sql(query, params, as_dict=True)
	return [
		{
			"v": str(r.name),
			"t": r.name,
			"s": r.customer_name or r.party_name or "",
		}
		for r in rows
	]


def get_customer_filter_meta_map(identifiers):
	"""Return {identifier: {name, customer_name, am, territory, sub}} resolving account_manager to User.full_name."""
	clean_ids = list({str(x).strip() for x in (identifiers or []) if str(x).strip()})
	if not clean_ids:
		return {}

	rows = frappe.get_all(
		"Customer",
		filters={"name": ["in", clean_ids]},
		fields=["name", "customer_name", "account_manager", "territory"],
		limit_page_length=len(clean_ids),
	)
	found_names = {r.name for r in rows}
	missing = [x for x in clean_ids if x not in found_names]
	if missing:
		extra_rows = frappe.get_all(
			"Customer",
			filters={"customer_name": ["in", missing]},
			fields=["name", "customer_name", "account_manager", "territory"],
			limit_page_length=len(missing) * 2,
		)
		for r in extra_rows:
			if r.name not in found_names:
				rows.append(r)
				found_names.add(r.name)

	managers = list({r.account_manager for r in rows if r.account_manager})
	user_map = {}
	if managers:
		user_rows = frappe.get_all(
			"User",
			filters={"name": ["in", managers]},
			fields=["name", "full_name"],
		)
		user_map = {u.name: (u.full_name or u.name) for u in user_rows}

	meta_map = {}
	for r in rows:
		cust_name = (r.customer_name or r.name or "").strip()
		am_name = (user_map.get(r.account_manager) or r.account_manager or "").strip()
		territory = (r.territory or "").strip()
		sub_parts = [p for p in (am_name, territory) if p]
		info = {
			"name": str(r.name),
			"customer_name": cust_name,
			"am": am_name,
			"territory": territory,
			"sub": " · ".join(sub_parts),
		}
		meta_map[str(r.name)] = info
		if cust_name and cust_name not in meta_map:
			meta_map[cust_name] = info
	return meta_map


def build_customer_search_or_filters(txt):
	"""Build Customer or_filters matching name, customer_name, territory, account_manager, and User.full_name."""
	q_trim = (txt or "").strip()
	if not q_trim:
		return None
	or_filters = [
		["name", "like", f"%{q_trim}%"],
		["customer_name", "like", f"%{q_trim}%"],
		["territory", "like", f"%{q_trim}%"],
		["account_manager", "like", f"%{q_trim}%"],
	]
	matching_users = frappe.get_all(
		"User",
		filters={"full_name": ["like", f"%{q_trim}%"]},
		pluck="name",
		limit_page_length=25,
	)
	if matching_users:
		or_filters.append(["account_manager", "in", matching_users])
	return or_filters


def search_customer_names_by_query(txt, limit=50):
	"""Return Customer names whose name, customer_name, territory, or account_manager matches txt."""
	or_filters = build_customer_search_or_filters(txt)
	if not or_filters:
		return []
	return frappe.get_all(
		"Customer",
		filters={"disabled": 0},
		or_filters=or_filters,
		pluck="name",
		limit_page_length=limit,
	)


@frappe.whitelist()
def search_customers_for_list_filter(txt="", names=None):
	"""
	Search Customers for the list view Customer filter dropdown,
	returning customer name along with Account Manager full name and Territory.
	"""
	if not frappe.has_permission("Customer", "read"):
		frappe.throw(frappe._("Not permitted to view Customers"), frappe.PermissionError)

	if isinstance(names, str):
		try:
			names = json.loads(names)
		except Exception:
			names = [x.strip() for x in names.split(",") if x.strip()]
	names = [str(x).strip() for x in (names or []) if str(x).strip()]

	if names:
		rows = frappe.get_list(
			"Customer",
			filters={"name": ["in", names]},
			fields=["name", "customer_name", "account_manager", "territory"],
			order_by="customer_name asc",
			limit_page_length=len(names),
		)
	else:
		or_filters = build_customer_search_or_filters(txt)
		rows = frappe.get_list(
			"Customer",
			filters={"disabled": 0},
			or_filters=or_filters,
			fields=["name", "customer_name", "account_manager", "territory"],
			order_by="customer_name asc",
			limit_page_length=50,
		)

	meta_map = get_customer_filter_meta_map([r.name for r in rows])
	result = []
	for r in rows:
		info = meta_map.get(str(r.name), {})
		cust_name = info.get("customer_name") or (r.customer_name or r.name or "").strip()
		am_name = info.get("am", "")
		territory = info.get("territory", "")
		sub_parts = [p for p in (am_name, territory) if p]
		if cust_name and cust_name != (r.name or "").strip():
			sub_parts.append(r.name)
		result.append({
			"v": str(r.name),
			"t": cust_name,
			"s": " · ".join(sub_parts),
			"am": am_name,
			"territory": territory,
		})
	return result


@frappe.whitelist()
def get_opportunity_stage_history(name, opp_doc=None):
	"""
	Returns stage history { stageName: { date, by, user_fullname } } for an Opportunity.
	Uses Version log and Opportunity Activity Log after verifying read permission.
	"""
	if not name:
		return {}

	if opp_doc is None:
		if not has_opportunity_permission(name, "read"):
			frappe.throw(frappe._("Not permitted to view Opportunity {0}").format(name), frappe.PermissionError)
		opp_doc = frappe.db.get_value("Opportunity", name, ["sales_stage", "creation", "owner", "modified", "modified_by"], as_dict=True) or {}

	hist = {}

	try:
		versions = frappe.get_all(
			"Version",
			filters={"ref_doctype": "Opportunity", "docname": name},
			fields=["data", "owner", "creation"],
			order_by="creation asc",
			limit_page_length=50,
		)
		first = None
		for v in versions:
			if not v.data or '"sales_stage"' not in v.data:
				continue
			data = {}
			try:
				data = json.loads(v.data or "{}")
			except Exception:
				continue
			for change in data.get("changed", []):
				if len(change) >= 3 and change[0] == "sales_stage":
					old_val, new_val = change[1], change[2]
					if first is None and old_val:
						first = old_val
					if new_val:
						hist[new_val] = {
							"date": str(v.creation),
							"by": v.owner,
							"user_fullname": frappe.utils.get_fullname(v.owner) if v.owner else ""
						}

		# Also check Opportunity Activity Log for any stage change records
		if frappe.db.table_exists("Opportunity Activity Log"):
			act_logs = frappe.get_all(
				"Opportunity Activity Log",
				filters={"opportunity": name, "event_type": "Stage Change"},
				fields=["from_value", "to_value", "creation", "owner"],
				order_by="creation asc",
				limit_page_length=100
			)
			for al in act_logs:
				if first is None and al.from_value:
					first = al.from_value
				if al.to_value:
					hist[al.to_value] = {
						"date": str(al.creation),
						"by": al.owner,
						"user_fullname": frappe.utils.get_fullname(al.owner) if al.owner else ""
					}

		initial = first or opp_doc.get("sales_stage")
		if initial and initial not in hist:
			hist[initial] = {
				"date": str(opp_doc.get("creation")),
				"by": opp_doc.get("owner"),
				"user_fullname": frappe.utils.get_fullname(opp_doc.get("owner")) if opp_doc.get("owner") else ""
			}
	except Exception:
		if opp_doc.get("sales_stage"):
			hist[opp_doc.get("sales_stage")] = {
				"date": str(opp_doc.get("modified")),
				"by": opp_doc.get("modified_by"),
				"user_fullname": frappe.utils.get_fullname(opp_doc.get("modified_by")) if opp_doc.get("modified_by") else ""
			}

	# Ensure current stage has date and creator
	cur_stg = opp_doc.get("sales_stage")
	if cur_stg and cur_stg not in hist:
		mod_date = str(opp_doc.get("modified") or opp_doc.get("creation") or "")
		mod_by = opp_doc.get("modified_by") or opp_doc.get("owner") or ""
		hist[cur_stg] = {
			"date": mod_date,
			"by": mod_by,
			"user_fullname": frappe.utils.get_fullname(mod_by) if mod_by else ""
		}

	return hist


_OPP_ITEM_DISCOUNT_CHECKED = False


def _ensure_opportunity_item_discount_field():
	"""
	Ensures custom_discount_percentage and discount_percentage columns and Custom Field
	exist on Opportunity Item so Frappe persists item discounts.
	Checks once per process for high performance.
	"""
	global _OPP_ITEM_DISCOUNT_CHECKED
	if _OPP_ITEM_DISCOUNT_CHECKED:
		return
	try:
		cols = frappe.db.get_table_columns("Opportunity Item")
		if "custom_discount_percentage" not in cols:
			frappe.db.sql("ALTER TABLE `tabOpportunity Item` ADD COLUMN `custom_discount_percentage` DECIMAL(21,9) DEFAULT 0.0")
		if "discount_percentage" not in cols:
			frappe.db.sql("ALTER TABLE `tabOpportunity Item` ADD COLUMN `discount_percentage` DECIMAL(21,9) DEFAULT 0.0")

		if not frappe.db.exists("Custom Field", {"dt": "Opportunity Item", "fieldname": "custom_discount_percentage"}):
			cf = frappe.get_doc({
				"doctype": "Custom Field",
				"dt": "Opportunity Item",
				"fieldname": "custom_discount_percentage",
				"label": "Discount %",
				"fieldtype": "Percent",
				"insert_after": "rate",
				"is_system_generated": 0,
			})
			cf.flags.ignore_permissions = True
			cf.flags.ignore_validate = True
			cf.insert()
			frappe.clear_cache(doctype="Opportunity Item")
			frappe.clear_cache(doctype="Opportunity")
	except Exception:
		pass
	_OPP_ITEM_DISCOUNT_CHECKED = True


_SALES_STAGE_MAX_DAYS_CHECKED = False


def _ensure_sales_stage_max_days_field():
	"""
	Ensures max_days column and Custom Field exist on Sales Stage
	so users can configure the maximum days to stay in each stage.
	"""
	global _SALES_STAGE_MAX_DAYS_CHECKED
	if _SALES_STAGE_MAX_DAYS_CHECKED:
		return
	try:
		cols = frappe.db.get_table_columns("Sales Stage")
		if "max_days" not in cols:
			frappe.db.sql("ALTER TABLE `tabSales Stage` ADD COLUMN `max_days` INT(11) DEFAULT 0")

		if not frappe.db.exists("Custom Field", {"dt": "Sales Stage", "fieldname": "max_days"}):
			cf = frappe.get_doc({
				"doctype": "Custom Field",
				"dt": "Sales Stage",
				"fieldname": "max_days",
				"label": "Max Stay Days",
				"fieldtype": "Int",
				"insert_after": "serial_no",
				"default": "0",
				"description": "Maximum days an opportunity or line item should stay in this sales stage (guide limit)",
				"is_system_generated": 0,
			})
			cf.flags.ignore_permissions = True
			cf.flags.ignore_validate = True
			cf.insert()
			frappe.clear_cache(doctype="Sales Stage")
	except Exception:
		pass
	_SALES_STAGE_MAX_DAYS_CHECKED = True


@frappe.whitelist()
def save_opportunity_item_discount(opportunity, item_name, discount_percentage):
	"""Explicitly updates and persists an Opportunity Item's discount percentage."""
	if not opportunity or not item_name:
		frappe.throw(frappe._("Opportunity and item are required"))

	doc = frappe.get_doc("Opportunity", opportunity)
	user = frappe.session.user
	if not has_opportunity_permission(doc, "write", user=user):
		frappe.throw(frappe._("Not permitted to edit Opportunity {0}").format(opportunity), frappe.PermissionError)

	_ensure_opportunity_item_discount_field()
	_ensure_sales_stage_max_days_field()
	d_val = flt(discount_percentage)
	frappe.db.set_value("Opportunity Item", item_name, {
		"custom_discount_percentage": d_val,
		"discount_percentage": d_val
	}, update_modified=False)
	return {"status": "success", "discount": d_val}


@frappe.whitelist()
def get_opportunity_detail(name):
	"""
	Loads and returns Opportunity document as dict after verifying permissions
	using opportunity_has_permission from renewal_module.user_permissions.
	"""
	if not name:
		frappe.throw(frappe._("Opportunity ID is required"), frappe.ValidationError)

	#from renewal_module.user_permissions import opportunity_has_permission

	_ensure_opportunity_item_discount_field()
	_ensure_sales_stage_max_days_field()

	doc = frappe.get_doc("Opportunity", name)
	user = frappe.session.user

	if not has_opportunity_permission(doc, "read", user=user):
		frappe.throw(
			frappe._("Not permitted to view Opportunity {0}").format(name),
			frappe.PermissionError,
		)

	d = doc.as_dict()

	# Populate renewal_option from Item master for each child item
	item_codes = [it.get("item_code") for it in d.get("items", []) if it.get("item_code")]
	item_renewal_map = {}
	if item_codes:
		try:
			item_rows = frappe.get_all(
				"Item",
				filters={"name": ["in", item_codes]},
				fields=["name", "renewal_option"],
			)
			item_renewal_map = {r.name: (r.get("renewal_option") or "") for r in item_rows}
		except Exception:
			item_renewal_map = {}

	# Normalize discount percentage across all child items and attach renewal_option
	for it in d.get("items", []):
		it["renewal_option"] = item_renewal_map.get(it.get("item_code")) or it.get("renewal_option") or ""
		disc = flt(it.get("custom_discount_percentage") or it.get("discount_percentage") or 0.0)
		if not disc and flt(it.get("price")) > flt(it.get("rate") or 0) > 0:
			price = flt(it.get("price"))
			rate = flt(it.get("rate"))
			disc = round(((price - rate) / price) * 100, 2)
		it["custom_discount_percentage"] = disc
		it["discount_percentage"] = disc

	try:
		d["_stage_history"] = get_opportunity_stage_history(name, opp_doc=d)
	except Exception:
		d["_stage_history"] = {}

	try:
		stage_records = frappe.get_all("Sales Stage", fields=["name", "serial_no", "max_days"])
		d["_stage_max_days"] = {s.name: (s.get("max_days") or 0) for s in stage_records}
	except Exception:
		d["_stage_max_days"] = {}

	try:
		d["_current_sales_person"] = get_user_sales_person(user)
	except Exception:
		d["_current_sales_person"] = None

	try:
		qtns = frappe.get_all(
			"Quotation",
			filters={"opportunity": name, "docstatus": ["!=", 2]},
			fields=["name", "status"],
		)
		q_names = [q.name for q in qtns]
		if q_names:
			q_items = frappe.get_all(
				"Quotation Item",
				filters={"parent": ["in", q_names]},
				fields=["item_code", "parent"],
			)
			d["_quoted_item_codes"] = list(set([qi.item_code for qi in q_items]))
			won_qtns = set([q.name for q in qtns if q.status in ("Ordered", "Accepted")])
			d["_won_item_codes"] = list(set([qi.item_code for qi in q_items if qi.parent in won_qtns]))
		else:
			d["_quoted_item_codes"] = []
			d["_won_item_codes"] = []
	except Exception:
		d["_quoted_item_codes"] = []
		d["_won_item_codes"] = []

	try:
		req_prods = d.get("custom_requirement_products") or []
		req_codes = list(set([p.get("item_code") for p in req_prods if p.get("item_code")]))
		if req_codes:
			items_info = frappe.get_all(
				"Item",
				filters={"name": ["in", req_codes]},
				fields=["name", "item_name", "item_group", "brand", "standard_rate"],
			)
			found_names = {it.name for it in items_info}
			missing = [c for c in req_codes if c not in found_names]
			if missing:
				items_by_name = frappe.get_all(
					"Item",
					filters={"item_name": ["in", missing]},
					fields=["name", "item_name", "item_group", "brand", "standard_rate"],
				)
				items_info.extend(items_by_name)

			info_map = {}
			for it in items_info:
				info_map[it.name] = it
				if it.get("item_name"):
					info_map[it.item_name] = it
			d["_req_product_info"] = info_map
		else:
			d["_req_product_info"] = {}
	except Exception:
		d["_req_product_info"] = {}

	# Supplier Quotations & Best Buy Rates
	try:
		sq_list = frappe.get_all(
			"Supplier Quotation",
			filters={"opportunity": name, "docstatus": ["!=", 2]},
			fields=[
				"name",
				"supplier",
				"supplier_name",
				"transaction_date",
				"valid_till",
				"grand_total",
				"status",
				"owner",
			],
			order_by="transaction_date desc, modified desc",
		)
		sq_names = [s.name for s in sq_list]
		supplier_names = list(set([s.supplier for s in sq_list if s.supplier]))

		sup_group_map = {}
		if supplier_names:
			sup_data = frappe.get_all(
				"Supplier",
				filters={"name": ["in", supplier_names]},
				fields=["name", "supplier_name", "supplier_group"],
			)
			for sd in sup_data:
				sup_group_map[sd.name] = sd.supplier_group or "Distributor"

		sq_items = []
		if sq_names:
			sq_items = frappe.get_all(
				"Supplier Quotation Item",
				filters={"parent": ["in", sq_names]},
				fields=[
					"parent",
					"item_code",
					"item_name",
					"qty",
					"rate",
					"amount",
					"lead_time_days",
				],
			)

		items_by_sq = {}
		best_rates = {}
		item_quotes_count = {}

		for it in sq_items:
			items_by_sq.setdefault(it.parent, []).append(it)
			code = it.item_code
			if code:
				item_quotes_count.setdefault(code, set()).add(it.parent)

		for s in sq_list:
			s["supplier_group"] = sup_group_map.get(s.supplier, "Distributor")
			s["items"] = items_by_sq.get(s.name, [])
			for it in s["items"]:
				code = it.item_code
				r = flt(it.rate)
				if r > 0 and code:
					curr = best_rates.get(code)
					if not curr or r < curr["rate"]:
						best_rates[code] = {
							"rate": r,
							"supplier": s.supplier_name or s.supplier,
							"supplier_group": s["supplier_group"],
							"sq_name": s.name,
							"transaction_date": str(s.transaction_date or ""),
						}

		for code, s_set in item_quotes_count.items():
			if code in best_rates:
				best_rates[code]["quotes_count"] = len(s_set)

		d["_supplier_quotations"] = sq_list
		d["_best_buy_prices"] = best_rates
	except Exception:
		d["_supplier_quotations"] = []
		d["_best_buy_prices"] = {}

	# Opportunity History & Activity Logs
	try:
		logs = frappe.get_all(
			"Opportunity Activity Log",
			filters={"opportunity": name},
			fields=[
				"name",
				"event_type",
				"scope",
				"item_row",
				"item_name",
				"from_value",
				"to_value",
				"old_date",
				"new_date",
				"days_shifted",
				"value_delta",
				"extended_stage",
				"extended_days",
				"reason_category",
				"reason",
				"changed_by",
				"changed_on",
			],
			order_by="changed_on desc",
		)
		users = list({lg.changed_by for lg in logs if lg.changed_by})
		u_map = {}
		if users:
			u_data = frappe.get_all("User", filters={"name": ["in", users]}, fields=["name", "full_name"])
			u_map = {u.name: (u.full_name or u.name) for u in u_data}
		for lg in logs:
			lg["user_fullname"] = u_map.get(lg.changed_by) or lg.changed_by or ""
		d["_activity_logs"] = logs
	except Exception:
		d["_activity_logs"] = []

	# Ensure siq_teams includes read, write, share permissions
	try:
		d["siq_teams"] = frappe.get_all(
			"SaleIQ Record Team",
			filters={"parenttype": "Opportunity", "parent": name, "parentfield": "siq_teams"},
			fields=["team", "read", "write", "share"],
			order_by="idx asc",
		)
	except Exception:
		pass

	d["_can_write"] = 1 if has_opportunity_permission(doc, "write", user=user) else 0
	d["_can_share"] = 1 if has_opportunity_permission(doc, "share", user=user) else 0

	# Customer Details & Info Bar
	customer_name = doc.customer_name or doc.party_name
	customer_info = {}
	if customer_name and frappe.db.exists("Customer", customer_name):
		cust_doc = frappe.get_doc("Customer", customer_name)
		customer_info = {
			"name": cust_doc.name,
			"customer_name": cust_doc.customer_name or cust_doc.name,
			"customer_group": getattr(cust_doc, "customer_group", "") or "",
			"territory": getattr(cust_doc, "territory", "") or "",
			"gstin": getattr(cust_doc, "gstin", "") or "",
			"pan": getattr(cust_doc, "pan", "") or "",
			"tax_id": getattr(cust_doc, "tax_id", "") or "",
			"gst_category": getattr(cust_doc, "gst_category", "") or "",
		}
	elif doc.opportunity_from == "Lead" and doc.party_name and frappe.db.exists("Lead", doc.party_name):
		lead_doc = frappe.get_doc("Lead", doc.party_name)
		customer_info = {
			"name": lead_doc.name,
			"customer_name": getattr(lead_doc, "lead_name", "") or lead_doc.name,
			"territory": getattr(lead_doc, "territory", "") or "",
		}
	d["_customer_info"] = customer_info

	# Contacts: fetch ONLY contacts from contact_list child table
	contacts = []
	raw_contact_list = doc.get("contact_list") or []

	if raw_contact_list:
		c_user_names = [r.get("user_name") for r in raw_contact_list if r.get("user_name")]
		c_map = {}
		if c_user_names:
			c_rows = frappe.get_all(
				"Contact",
				filters={"name": ["in", c_user_names]},
				fields=["name", "first_name", "last_name", "email_id", "phone", "mobile_no", "designation"],
			)
			for cr in c_rows:
				full = f"{cr.first_name or ''} {cr.last_name or ''}".strip() or cr.name
				c_map[cr.name] = {
					"full_name": full,
					"email": cr.email_id or "",
					"phone": cr.mobile_no or cr.phone or "",
					"designation": cr.designation or "",
				}

		for idx, row in enumerate(raw_contact_list):
			u_name = row.get("user_name") or ""
			c_info = c_map.get(u_name, {})
			is_poc = bool(cint(row.get("poc")))

			full_name = c_info.get("full_name") or (u_name.split("-")[0].strip() if "-" in u_name else u_name) or "—"
			contacts.append({
				"name": u_name,
				"docname": u_name,
				"user_name": u_name,
				"full_name": full_name,
				"email": row.get("email_id") or c_info.get("email") or "",
				"phone": row.get("mobile_no") or c_info.get("phone") or "",
				"designation": row.get("designation") or c_info.get("designation") or "Contact",
				"is_primary": is_poc,
				"poc": 1 if is_poc else 0,
			})

	d["_contacts"] = contacts

	# Addresses (Party & Company)
	addresses = []
	party_type = doc.opportunity_from or "Customer"
	party_name = doc.party_name or doc.customer_name
	if party_name:
		addr_links = frappe.get_all(
			"Dynamic Link",
			filters={"link_doctype": party_type, "link_name": party_name, "parenttype": "Address"},
			fields=["parent"],
		)
		if addr_links:
			a_names = [al.parent for al in addr_links]
			a_rows = frappe.get_all(
				"Address",
				filters={"name": ["in", a_names]},
				fields=["name", "address_title", "address_type", "address_line1", "address_line2", "city", "state", "pincode", "country", "gstin", "is_primary_address", "is_shipping_address"],
			)
			for ar in a_rows:
				lines = [ar.address_line1, ar.address_line2, ar.city, ar.state, ar.pincode, ar.country]
				display = ", ".join([str(l).strip() for l in lines if l and str(l).strip()])
				addresses.append({
					"name": ar.name,
					"title": ar.address_title or ar.name,
					"type": ar.address_type or "Address",
					"line1": ar.address_line1 or "",
					"line2": ar.address_line2 or "",
					"city": ar.city or "",
					"state": ar.state or "",
					"pincode": ar.pincode or "",
					"country": ar.country or "",
					"display": display,
					"gstin": ar.gstin or "",
					"is_primary": bool(ar.is_primary_address),
					"is_shipping": bool(ar.is_shipping_address),
				})
	d["_addresses"] = addresses
	d["_customer_addresses"] = addresses

	# Company Addresses
	comp_addresses = []
	if doc.company:
		comp_links = frappe.get_all(
			"Dynamic Link",
			filters={"link_doctype": "Company", "link_name": doc.company, "parenttype": "Address"},
			fields=["parent"],
		)
		if comp_links:
			ca_names = [cl.parent for cl in comp_links]
			ca_rows = frappe.get_all(
				"Address",
				filters={"name": ["in", ca_names]},
				fields=["name", "address_title", "address_type", "address_line1", "address_line2", "city", "state", "pincode", "country", "gstin", "is_primary_address"],
			)
			for car in ca_rows:
				clines = [car.address_line1, car.address_line2, car.city, car.state, car.pincode, car.country]
				cdisp = ", ".join([str(l).strip() for l in clines if l and str(l).strip()])
				comp_addresses.append({
					"name": car.name,
					"title": car.address_title or car.name,
					"type": car.address_type or "Address",
					"line1": car.address_line1 or "",
					"line2": car.address_line2 or "",
					"city": car.city or "",
					"state": car.state or "",
					"pincode": car.pincode or "",
					"country": car.country or "",
					"display": cdisp,
					"gstin": car.gstin or "",
					"is_primary": bool(car.is_primary_address),
				})
	d["_company_addresses"] = comp_addresses

	addr_cache = {a["name"]: a for a in (addresses + comp_addresses) if a.get("name")}

	def _get_opp_addr_dict(addr_name, raw_display="", gstin=""):
		if not addr_name:
			return None
		if addr_name in addr_cache:
			cached = dict(addr_cache[addr_name])
			if raw_display:
				clean_disp = raw_display.replace("<br>", ", ").replace("\n", " ").replace("&amp;", "&").strip(", ")
				if clean_disp:
					cached["display"] = clean_disp
			if gstin and not cached.get("gstin"):
				cached["gstin"] = gstin
			return cached
		if not frappe.db.exists("Address", addr_name):
			clean_disp = (raw_display or "").replace("<br>", ", ").replace("\n", " ").replace("&amp;", "&").strip(", ")
			return {"name": addr_name, "title": addr_name, "display": clean_disp or addr_name, "gstin": gstin or ""}
		ar = frappe.db.get_value(
			"Address",
			addr_name,
			["name", "address_title", "address_type", "address_line1", "address_line2", "city", "state", "pincode", "country", "gstin", "is_primary_address", "is_shipping_address"],
			as_dict=True
		)
		if not ar:
			return None
		lines = [ar.address_line1, ar.address_line2, ar.city, ar.state, ar.pincode, ar.country]
		formatted_display = ", ".join([str(l).strip() for l in lines if l and str(l).strip()])
		clean_display = (raw_display or "").replace("<br>", ", ").replace("\n", " ").replace("&amp;", "&").strip(", ")
		res = {
			"name": ar.name,
			"title": ar.address_title or ar.name,
			"type": ar.address_type or "Address",
			"line1": ar.address_line1 or "",
			"line2": ar.address_line2 or "",
			"city": ar.city or "",
			"state": ar.state or "",
			"pincode": ar.pincode or "",
			"country": ar.country or "",
			"display": clean_display or formatted_display,
			"gstin": ar.gstin or gstin or "",
			"is_primary": bool(ar.is_primary_address),
			"is_shipping": bool(ar.is_shipping_address),
		}
		addr_cache[addr_name] = res
		return res

	primary_addr = next((a["name"] for a in addresses if a.get("is_primary")), addresses[0]["name"] if addresses else "")
	b_name = doc.customer_address or primary_addr
	shipping_addr = next((a["name"] for a in addresses if a.get("is_shipping")), "")
	c_name = comp_addresses[0]["name"] if comp_addresses else ""

	d["_billing_address"] = _get_opp_addr_dict(b_name, doc.address_display)
	d["_shipping_address"] = _get_opp_addr_dict(shipping_addr) if shipping_addr else None
	d["_company_address_detail"] = _get_opp_addr_dict(c_name)
	d["_company_address"] = d["_company_address_detail"]["display"] if d["_company_address_detail"] else ""

	try:
		d["_heat_score"] = calculate_heat_score_for_doc(d)
	except Exception:
		d["_heat_score"] = None

	return d


@frappe.whitelist()
def get_opportunity_deal_flow(name):
	"""
	Returns Linked Documents (files) and full Deal Flow steps for an Opportunity:
	Renewal List -> Supplier Quotation -> Quotation -> ORC List -> Customer Order Form -> Sales Order -> Sales Invoice.
	Links Customer Order Form via quotation_id, COF items (prevdoc_docname / supplier_quotation / orc_id / renewal_id),
	and ORC cof_id so indirect links from Opportunity are always discovered.
	"""
	if not name:
		return {}

	if not has_opportunity_permission(name, "read"):
		frappe.throw(frappe._("Not permitted to view Opportunity {0}").format(name), frappe.PermissionError)

	opp_name = str(name).strip()

	files = frappe.get_all(
		"File",
		filters={"attached_to_doctype": "Opportunity", "attached_to_name": opp_name, "is_folder": 0},
		fields=["name", "file_name", "file_url", "file_size", "creation"],
		order_by="creation desc",
		limit_page_length=50,
	)

	item_ren_ids = []
	for col in ("renewal_id", "custom_renewal_id"):
		if frappe.db.has_column("Opportunity Item", col):
			rows = frappe.get_all(
				"Opportunity Item",
				filters={"parenttype": "Opportunity", "parent": opp_name, col: ["is", "set"]},
				pluck=col,
			)
			item_ren_ids.extend([str(r).strip() for r in rows if r and str(r).strip()])
	item_ren_ids = list(dict.fromkeys(item_ren_ids))

	# 1. Renewal List
	ren_or = [["opportunity_id", "=", opp_name]] if frappe.db.has_column("Renewal List", "opportunity_id") else []
	if item_ren_ids:
		ren_or.append(["name", "in", item_ren_ids])
	ren = []
	if ren_or and frappe.db.table_exists("Renewal List"):
		ren = frappe.get_all(
			"Renewal List",
			filters={"docstatus": ["!=", 2]},
			or_filters=ren_or,
			fields=["name", "status", "creation", "start_date", "end_date"],
			order_by="creation desc",
			limit_page_length=20,
		)
	ren_names = [r.name for r in ren]

	# 2. Supplier Quotations
	sq = frappe.get_all(
		"Supplier Quotation",
		filters={"opportunity": opp_name, "docstatus": ["!=", 2]},
		fields=["name", "status", "transaction_date", "supplier", "creation"],
		order_by="creation desc",
		limit_page_length=20,
	) if frappe.db.has_column("Supplier Quotation", "opportunity") else []
	sq_names = [r.name for r in sq]

	# 3. Quotations
	qtn = frappe.get_all(
		"Quotation",
		filters={"opportunity": opp_name, "docstatus": ["!=", 2]},
		fields=["name", "status", "transaction_date", "creation"],
		order_by="creation desc",
		limit_page_length=20,
	) if frappe.db.has_column("Quotation", "opportunity") else []
	qtn_names = [r.name for r in qtn]

	# 4. ORC List (direct opportunity_id)
	orc = []
	if frappe.db.table_exists("ORC List"):
		orc_fields = ["name", "creation"]
		for col in ("status", "workflow_state", "cof_id"):
			if frappe.db.has_column("ORC List", col):
				orc_fields.append(col)
		if frappe.db.has_column("ORC List", "opportunity_id"):
			orc = frappe.get_all(
				"ORC List",
				filters={"opportunity_id": opp_name, "docstatus": ["!=", 2]},
				fields=orc_fields,
				order_by="creation desc",
				limit_page_length=20,
			)
	orc_names = [r.name for r in orc]

	# 5. Customer Order Form (linked via quotation_id, COF items, ORC cof_id, or direct opportunity field)
	cof = []
	if frappe.db.table_exists("Customer Order Form"):
		cof_conds = []
		cof_params = {"opp_name": opp_name}

		for opp_col in ("opportunity", "opportunity_id", "custom_opportunity"):
			if frappe.db.has_column("Customer Order Form", opp_col):
				cof_conds.append(f"`tabCustomer Order Form`.`{opp_col}` = %(opp_name)s")

		if qtn_names and frappe.db.has_column("Customer Order Form", "quotation_id"):
			cof_conds.append("`tabCustomer Order Form`.`quotation_id` IN %(qtn_names)s")
			cof_params["qtn_names"] = tuple(qtn_names)

		cof_ids_from_orc = [r.get("cof_id") for r in orc if r.get("cof_id")]
		if cof_ids_from_orc:
			cof_conds.append("`tabCustomer Order Form`.`name` IN %(cof_ids_from_orc)s")
			cof_params["cof_ids_from_orc"] = tuple(cof_ids_from_orc)

		if frappe.db.table_exists("Customer Order Form Item"):
			item_conds = []
			prevdoc_targets = list(dict.fromkeys([opp_name] + qtn_names))
			if prevdoc_targets and frappe.db.has_column("Customer Order Form Item", "prevdoc_docname"):
				item_conds.append("coi.prevdoc_docname IN %(prevdoc_targets)s")
				cof_params["prevdoc_targets"] = tuple(prevdoc_targets)
			if sq_names and frappe.db.has_column("Customer Order Form Item", "supplier_quotation"):
				item_conds.append("coi.supplier_quotation IN %(sq_names)s")
				cof_params["sq_names"] = tuple(sq_names)

			if item_conds:
				cof_conds.append(
					"`tabCustomer Order Form`.`name` IN ("
					"SELECT DISTINCT coi.parent FROM `tabCustomer Order Form Item` coi "
					f"WHERE coi.parenttype = 'Customer Order Form' AND ({' OR '.join(item_conds)})"
					")"
				)

		if cof_conds:
			wf_sel = "`tabCustomer Order Form`.workflow_state" if frappe.db.has_column("Customer Order Form", "workflow_state") else "''"
			st_sel = "`tabCustomer Order Form`.status" if frappe.db.has_column("Customer Order Form", "status") else "''"
			qtn_guard = ""
			if frappe.db.has_column("Customer Order Form", "quotation_id"):
				if qtn_names:
					qtn_guard = " AND (IFNULL(`tabCustomer Order Form`.quotation_id, '') = '' OR `tabCustomer Order Form`.quotation_id IN %(qtn_names)s)"
				else:
					qtn_guard = " AND IFNULL(`tabCustomer Order Form`.quotation_id, '') = ''"
			cof = frappe.db.sql(
				f"""
				SELECT
					`tabCustomer Order Form`.name,
					`tabCustomer Order Form`.creation,
					COALESCE(NULLIF({wf_sel}, ''), NULLIF({st_sel}, ''), 'Created') AS status
				FROM `tabCustomer Order Form`
				WHERE `tabCustomer Order Form`.docstatus != 2
				  AND ({' OR '.join(cof_conds)}){qtn_guard}
				ORDER BY `tabCustomer Order Form`.creation DESC
				LIMIT 20
				""",
				cof_params,
				as_dict=True,
			)
	cof_names = [r.name for r in cof]

	# Expand ORC List with ORCs linked via COF (cof_id or COF Item orc_id), and sort non-Duplicate first
	if frappe.db.table_exists("ORC List") and cof_names:
		extra_orc_ids = []
		if frappe.db.has_column("Customer Order Form Item", "orc_id"):
			extra_orc_ids = [
				x for x in frappe.get_all(
					"Customer Order Form Item",
					filters={"parenttype": "Customer Order Form", "parent": ["in", cof_names], "orc_id": ["is", "set"]},
					pluck="orc_id",
				) if x
			]
		orc_or = []
		if frappe.db.has_column("ORC List", "cof_id"):
			orc_or.append(["cof_id", "in", cof_names])
		if extra_orc_ids:
			orc_or.append(["name", "in", list(dict.fromkeys(extra_orc_ids))])
		if orc_or:
			orc_fields = ["name", "creation"]
			for col in ("status", "workflow_state"):
				if frappe.db.has_column("ORC List", col):
					orc_fields.append(col)
			extra_orcs = frappe.get_all(
				"ORC List",
				filters={"docstatus": ["!=", 2]},
				or_filters=orc_or,
				fields=orc_fields,
				order_by="creation desc",
				limit_page_length=20,
			)
			seen_orc = {r.name for r in orc}
			for r in extra_orcs:
				if r.name not in seen_orc:
					orc.append(r)
					seen_orc.add(r.name)

	for r in orc:
		r["status"] = r.get("workflow_state") or r.get("status") or "Created"
	orc.sort(key=lambda r: (1 if r.get("status") == "Duplicate" else 0))

	# 6. Sales Order (linked via Quotation Item prevdoc_docname or COF cof_id)
	so = []
	so_conds = []
	so_params = {}
	if qtn_names:
		so_conds.append(
			"`tabSales Order`.`name` IN (SELECT DISTINCT parent FROM `tabSales Order Item` WHERE prevdoc_docname IN %(qtn_names)s)"
		)
		so_params["qtn_names"] = tuple(qtn_names)
	if cof_names and frappe.db.has_column("Sales Order", "cof_id"):
		so_conds.append("`tabSales Order`.`cof_id` IN %(cof_names)s")
		so_params["cof_names"] = tuple(cof_names)
	if so_conds:
		so = frappe.db.sql(
			f"""
			SELECT `tabSales Order`.name, `tabSales Order`.status, `tabSales Order`.transaction_date
			FROM `tabSales Order`
			WHERE `tabSales Order`.docstatus != 2
			  AND ({' OR '.join(so_conds)})
			ORDER BY `tabSales Order`.creation DESC
			LIMIT 20
			""",
			so_params,
			as_dict=True,
		)
	so_names = [r.name for r in so]

	# 7. Sales Invoice (linked via Sales Invoice Item sales_order or custom_sales_order)
	si = []
	if so_names:
		si_conds = [
			"`tabSales Invoice`.`name` IN (SELECT DISTINCT parent FROM `tabSales Invoice Item` WHERE sales_order IN %(so_names)s)"
		]
		if frappe.db.has_column("Sales Invoice", "custom_sales_order"):
			si_conds.append("`tabSales Invoice`.`custom_sales_order` IN %(so_names)s")
		si = frappe.db.sql(
			f"""
			SELECT `tabSales Invoice`.name, `tabSales Invoice`.status, `tabSales Invoice`.posting_date
			FROM `tabSales Invoice`
			WHERE `tabSales Invoice`.docstatus != 2
			  AND ({' OR '.join(si_conds)})
			ORDER BY `tabSales Invoice`.creation DESC
			LIMIT 20
			""",
			{"so_names": tuple(so_names)},
			as_dict=True,
		)

	return {
		"files": files,
		"ren": ren,
		"sq": sq,
		"qtn": qtn,
		"orc": orc,
		"cof": cof,
		"so": so,
		"si": si,
	}


@frappe.whitelist()
def get_customer_renewals(customer):
	"""
	Safely returns active renewals and their items for a customer.
	Avoids client-side reportview queries on child table 'Renewal Item'.
	"""
	if not customer:
		return []

	if not (frappe.has_permission("Opportunity", "read") or frappe.has_permission("Renewal List", "read")):
		frappe.throw(frappe._("Not permitted"), frappe.PermissionError)

	cust_str = str(customer).strip()
	heads = frappe.get_all(
		"Renewal List",
		filters={"customer_name": cust_str, "status": "Active"},
		fields=["name", "end_date", "start_date", "total_amount", "customer_name"],
		order_by="end_date asc",
		limit=100,
	)
	if not heads:
		return []

	head_names = [h.name for h in heads]
	head_map = {h.name: h for h in heads}

	items = frappe.db.sql("""
		SELECT parent, item_code, item_name, description, brand, item_group,
		       uom, stock_uom, qty, amount, rate, serial_no, end_date, start_date
		FROM `tabRenewal Item`
		WHERE parent IN %(head_names)s AND parenttype = 'Renewal List'
	""", {"head_names": tuple(head_names)}, as_dict=True)

	item_codes = list({r.item_code for r in items if r.item_code})
	item_info = {}
	if item_codes:
		has_tenure = frappe.get_meta("Item").has_field("custom_tenure")
		item_fields = ["name", "brand", "item_group", "stock_uom"] + (["custom_tenure"] if has_tenure else [])
		info_rows = frappe.get_all(
			"Item",
			filters={"name": ["in", item_codes]},
			fields=item_fields,
		)
		for row in info_rows:
			item_info[row.name] = row

	rows = []
	for r in items:
		d = head_map.get(r.parent, {})
		qty = flt(r.qty) or 1
		amount = flt(r.amount) or (flt(r.rate) * qty)
		meta_it = item_info.get(r.item_code, {})
		brand = r.brand or meta_it.get("brand") or "—"
		item_group = r.item_group or meta_it.get("item_group") or "Renewal"
		uom = r.uom or r.stock_uom or meta_it.get("stock_uom") or "Nos"
		tenure = meta_it.get("custom_tenure") or ""

		rows.append({
			"renId": r.parent,
			"end": str(r.end_date or d.get("end_date") or ""),
			"start_date": str(r.start_date or d.get("start_date") or ""),
			"item_code": r.item_code,
			"item_name": r.item_name or r.item_code,
			"description": r.description or "",
			"brand": brand,
			"item_group": item_group,
			"uom": uom,
			"qty": qty,
			"amount": amount,
			"rate": flt(r.rate) or (amount / qty if qty else 0),
			"serial": r.serial_no or "",
			"tenure": tenure,
		})
	return rows


@frappe.whitelist()
def get_item_groups():
	"""
	Returns active item groups with their item counts for sales items.
	"""
	groups = frappe.db.sql("""
		SELECT 
			ig.name, 
			COUNT(i.name) AS item_count
		FROM `tabItem Group` ig
		LEFT JOIN `tabItem` i ON i.item_group = ig.name AND i.disabled = 0 AND i.is_sales_item = 1
		WHERE ig.name != 'All Item Groups'
		GROUP BY ig.name
		ORDER BY item_count DESC, ig.name ASC
	""", as_dict=True)
	return groups

@frappe.whitelist()
def get_opportunity_activities(parent):
    if not parent:
        return {"notes": [], "calls": [], "appointments": [], "tasks": [], "comments": []}

    if not frappe.has_permission("Opportunity", "read"):
        frappe.throw(_("Not permitted"), frappe.PermissionError)

    parent_str = str(parent).strip()

    notes = frappe.get_all(
        "CRM Note",
        filters={"parent": parent_str, "parenttype": "Opportunity"},
        fields=["name", "note", "added_by", "added_on"],
        order_by="added_on desc",
    )

    calls = frappe.db.sql("""
        SELECT cl.name, cl.owner, cl.creation, cl.subject, cl.status, cl.start_date, cl.start_timing, cl.contact,
               CONCAT_WS(' ', NULLIF(c.first_name, ''), NULLIF(c.last_name, '')) AS contact_name
        FROM `tabCall List` cl
        LEFT JOIN `tabContact` c ON c.name = cl.contact
        WHERE cl.reference = 'Opportunity' AND cl.reference_to = %(parent)s
        ORDER BY cl.creation DESC
        LIMIT 100
    """, {"parent": parent_str}, as_dict=True)

    appointments = frappe.db.sql("""
        SELECT name, owner, creation, subject, status, scheduled_time
        FROM `tabAppointment`
        WHERE reference = 'Opportunity' AND reference_to = %(parent)s
        ORDER BY creation DESC
        LIMIT 100
    """, {"parent": parent_str}, as_dict=True)

    tasks = frappe.db.sql("""
        SELECT name, owner, creation, subject, status, priority, exp_end_date
        FROM `tabTask`
        WHERE reference = 'Opportunity' AND reference_to = %(parent)s
        ORDER BY creation DESC
        LIMIT 100
    """, {"parent": parent_str}, as_dict=True)

    comments = frappe.db.sql("""
        SELECT name, content, comment_type, owner, creation
        FROM `tabComment`
        WHERE reference_doctype = 'Opportunity' AND reference_name = %(parent)s AND comment_type = 'Comment'
        ORDER BY creation DESC
        LIMIT 100
    """, {"parent": parent_str}, as_dict=True)

    return {
        "notes": notes or [],
        "calls": calls or [],
        "appointments": appointments or [],
        "tasks": tasks or [],
        "comments": comments or [],
    }


@frappe.whitelist()
def get_user_sales_person(user=None):
	"""Returns the valid Sales Person doc name for the given user (default: session user)."""
	if not user:
		user = frappe.session.user
	sp = _sales_person_of(user)
	if sp and frappe.db.exists("Sales Person", sp):
		return sp
	emp = (frappe.db.get_value("Employee", {"user_id": user}, "name")
		or frappe.db.get_value("Employee", {"company_email": user}, "name")
		or frappe.db.get_value("Employee", {"personal_email": user}, "name"))
	if emp:
		sp = frappe.db.get_value("Sales Person", {"employee": emp}, "name")
		if sp and frappe.db.exists("Sales Person", sp):
			return sp
	fullname = frappe.utils.get_fullname(user)
	if fullname and frappe.db.exists("Sales Person", fullname):
		return fullname
	sp_by_name = frappe.db.get_value("Sales Person", {"sales_person_name": fullname}, "name")
	if sp_by_name and frappe.db.exists("Sales Person", sp_by_name):
		return sp_by_name
	if frappe.db.exists("Sales Person", user):
		return user
	return None


def _resolve_call_contact(opp_doc, value, party=None, party_type=None):
	"""
	Resolve what the user typed (Contact ID, full name, phone or email) to a Contact ID.

	Call List.contact is a Link to Contact, so a display name cannot be stored in it.
	opp_doc may be any document with contact_person / contact_list; pass party and
	party_type when it has no party_name / opportunity_from.
	Only contacts of this document / its party are considered, so that a common
	name never links to a contact of another company. Returns None when nothing matches.
	"""
	value = (value or "").strip()
	if not value:
		return None

	def digits(txt):
		return "".join(ch for ch in str(txt or "") if ch.isdigit())[-10:]

	# Priority: primary contact, then the opportunity's contact list, then the party's contacts
	party = party or opp_doc.get("party_name")
	party_type = party_type or opp_doc.get("opportunity_from") or "Customer"
	ids = [opp_doc.get("contact_person")]
	ids += [row.user_name for row in (opp_doc.get("contact_list") or opp_doc.get("contacts_list") or [])]
	ids += [
		c["name"]
		for c in get_customer_available_contacts(party, party_type)
	]
	ids = list(dict.fromkeys(i for i in ids if i))
	if not ids:
		return None

	rows = {
		r.name: r
		for r in frappe.get_all(
			"Contact",
			filters={"name": ["in", ids]},
			fields=["name", "first_name", "middle_name", "last_name", "email_id", "phone", "mobile_no"],
		)
	}
	contacts = [rows[i] for i in ids if i in rows]

	needle = " ".join(value.lower().split())
	for c in contacts:
		if c.name.lower() == value.lower():
			return c.name
	if contacts and contacts[0].name == opp_doc.get("contact_person"):
		if needle == " ".join((opp_doc.get("contact_display") or "").lower().split()):
			return contacts[0].name
	for c in contacts:
		names = (
			" ".join(filter(None, [c.first_name, c.last_name])),
			" ".join(filter(None, [c.first_name, c.middle_name, c.last_name])),
		)
		if needle in [" ".join(n.lower().split()) for n in names] or needle == (c.email_id or "").lower():
			return c.name

	number = digits(value)
	if len(number) == 10:
		for c in contacts:
			if number in (digits(c.mobile_no), digits(c.phone)):
				return c.name
	return None


def get_contact_full_names(contact_ids):
	"""Returns {Contact ID: full name} for the given IDs."""
	ids = list({c for c in contact_ids if c})
	if not ids:
		return {}
	rows = frappe.get_all("Contact", filters={"name": ["in", ids]}, fields=["name", "first_name", "last_name"])
	return {r.name: " ".join(filter(None, [r.first_name, r.last_name])) or r.name for r in rows}


def _add_contact_to_description(description, contact_text):
	"""Keep a contact that has no Contact record in the description, so it is not lost."""
	desc = (description or "").strip()
	if contact_text and contact_text not in desc:
		desc = f"Contact: {contact_text}\n{desc}".strip()
	return desc


@frappe.whitelist()
def update_opportunity_call(name, opportunity, subject, start_date=None, start_timing=None, end_date=None, end_timing=None, status="Held", direction="Outbound", description="", contact=None):
	if not subject:
		frappe.throw(_("Subject is required"))

	call_doc = frappe.get_doc("Call List", name)
	call_doc.check_permission("write")
	if opportunity not in (call_doc.reference_to, call_doc.custom_opportunity):
		frappe.throw(_("Call {0} does not belong to Opportunity {1}").format(name, opportunity))

	contact = (contact or "").strip()
	if contact and contact == call_doc.contact:
		contact_id = call_doc.contact
	else:
		contact_id = _resolve_call_contact(frappe.get_doc("Opportunity", opportunity), contact)
	if contact and not contact_id:
		description = _add_contact_to_description(description, contact)

	call_doc.update({
		"subject": subject,
		"start_date": start_date or call_doc.start_date,
		"start_timing": start_timing or call_doc.start_timing,
		"end_date": end_date or call_doc.end_date,
		"end_timing": end_timing or call_doc.end_timing,
		"status": status or "Held",
		"direction": direction or "Outbound",
		"description": description or "",
		"contact": contact_id,
	})
	call_doc.save()
	return call_doc.as_dict()


@frappe.whitelist()
def add_opportunity_call(opportunity, subject, start_date=None, start_timing=None, end_date=None, end_timing=None, status="Held", direction="Outbound", description="", contact=None):
	if not opportunity:
		frappe.throw(_("Opportunity is required"))
	if not subject:
		frappe.throw(_("Subject is required"))

	opp_doc = frappe.get_doc("Opportunity", opportunity)
	user = frappe.session.user
	today = frappe.utils.today()
	start_date = start_date or today
	start_timing = start_timing or frappe.utils.nowtime()[:5]
	end_date = end_date or start_date
	end_timing = end_timing or start_timing

	rel_to = opp_doc.opportunity_from or "Customer"
	if rel_to not in ["Customer", "Lead", "Contact"]:
		rel_to = "Customer"
	cust_name = ""
	if getattr(opp_doc, "party_name", None) and frappe.db.exists(rel_to, opp_doc.party_name):
		cust_name = opp_doc.party_name
	elif getattr(opp_doc, "customer_name", None) and frappe.db.exists(rel_to, opp_doc.customer_name):
		cust_name = opp_doc.customer_name
	elif getattr(opp_doc, "party_name", None):
		cust_name = frappe.db.get_value(rel_to, {"customer_name": opp_doc.party_name}, "name") or opp_doc.party_name
	elif getattr(opp_doc, "customer_name", None):
		cust_name = frappe.db.get_value(rel_to, {"customer_name": opp_doc.customer_name}, "name") or opp_doc.customer_name
	else:
		cust_name = ""

	# Not passed: use the opportunity's primary contact. Passed as "": the user cleared the field.
	if contact is None:
		contact = opp_doc.contact_person or opp_doc.contact_display
	contact_val = (contact or "").strip()
	contact_id = _resolve_call_contact(opp_doc, contact_val)
	desc = (description or "").strip()
	if contact_val and not contact_id:
		desc = _add_contact_to_description(desc, contact_val)

	# Resolve valid Sales Person
	sp = get_user_sales_person(user)
	if not sp and opp_doc.custom_sales_person and frappe.db.exists("Sales Person", opp_doc.custom_sales_person):
		sp = opp_doc.custom_sales_person
	if not sp and getattr(opp_doc, "sales_team", None):
		for st in opp_doc.sales_team:
			if st.sales_person and frappe.db.exists("Sales Person", st.sales_person):
				sp = st.sales_person
				break
	if not sp and getattr(opp_doc, "sales_person", None) and frappe.db.exists("Sales Person", opp_doc.sales_person):
		sp = opp_doc.sales_person

	call_dict = {
		"doctype": "Call List",
		"custom_date": start_date,
		"subject": subject,
		"start_date": start_date,
		"start_timing": start_timing,
		"end_date": end_date,
		"end_timing": end_timing,
		"status": status or "Held",
		"direction": direction or "Outbound",
		"related_to": rel_to,
		"name1": cust_name,
		"contact": contact_id,
		"description": desc,
		"reference": "Opportunity",
		"reference_to": opp_doc.name,
		"custom_opportunity": opp_doc.name,
		"duration": 15,
	}

	if sp and frappe.db.exists("Sales Person", sp):
		call_dict["custom_sales_person"] = sp
		call_dict["sales_team"] = [{
			"doctype": "Sales Team",
			"sales_person": sp,
			"team_name": sp,
			"allocated_percentage": 100,
		}]

	call_doc = frappe.get_doc(call_dict)
	call_doc.insert(ignore_permissions=True)
	frappe.db.commit()
	return call_doc.as_dict()

	
@frappe.whitelist()
def get_opportunity_tasks(opportunity):
	if not opportunity:
		return []

	parent_str = str(opportunity).strip()
	tasks = frappe.db.sql("""
		SELECT name, owner, creation, modified, subject, status, priority, exp_end_date, completed_on, description
		FROM `tabTask`
		WHERE (reference = 'Opportunity' AND reference_to = %(opp)s)
		   OR reference_to = %(opp)s
		ORDER BY creation DESC
		LIMIT 200
	""", {"opp": parent_str}, as_dict=True)

	if not tasks:
		return []

	task_names = [t["name"] for t in tasks]

	# Fetch linked products from Task Product
	try:
		prod_rows = frappe.db.sql("""
			SELECT tp.parent, tp.item_code, i.item_name, i.brand, i.item_group
			FROM `tabTask Product` tp
			LEFT JOIN `tabItem` i ON i.name = tp.item_code
			WHERE tp.parent IN %(parents)s
		""", {"parents": task_names}, as_dict=True)
	except Exception:
		prod_rows = []

	prod_map = {}
	for pr in prod_rows:
		prod_map.setdefault(pr["parent"], []).append({
			"item_code": pr["item_code"],
			"item_name": pr.get("item_name") or pr["item_code"],
			"brand": pr.get("brand") or "",
			"item_group": pr.get("item_group") or "",
		})

	# Fetch assigned users from Task Users
	try:
		user_rows = frappe.db.sql("""
			SELECT tu.parent, tu.user, u.full_name
			FROM `tabTask Users` tu
			LEFT JOIN `tabUser` u ON u.name = tu.user
			WHERE tu.parent IN %(parents)s
		""", {"parents": task_names}, as_dict=True)
	except Exception:
		user_rows = []

	user_map = {}
	for ur in user_rows:
		user_map.setdefault(ur["parent"], []).append({
			"user": ur["user"],
			"full_name": ur.get("full_name") or ur["user"]
		})

	unassigned_owners = list({t.get("owner") for t in tasks if not user_map.get(t.get("name")) and t.get("owner")})
	owner_map = {}
	if unassigned_owners:
		u_rows = frappe.get_all("User", filters={"name": ["in", unassigned_owners]}, fields=["name", "full_name"])
		owner_map = {u.name: (u.full_name or u.name) for u in u_rows}

	for t in tasks:
		if t.get("exp_end_date"):
			t["exp_end_date"] = str(t["exp_end_date"])
		if t.get("completed_on"):
			t["completed_on"] = str(t["completed_on"])
		t["products"] = prod_map.get(t["name"], [])
		t["assigned_users"] = user_map.get(t["name"], [])
		if t["assigned_users"]:
			t["assignee"] = t["assigned_users"][0]["full_name"]
		elif t.get("owner"):
			t["assignee"] = owner_map.get(t.get("owner")) or t.get("owner")
		else:
			t["assignee"] = ""

	return tasks


@frappe.whitelist()
def toggle_task_status(task_id):
	if not task_id:
		return None
	task = frappe.get_doc("Task", task_id)
	if task.status in ("Completed", "Closed"):
		task.status = "Open"
		task.completed_on = None
	else:
		task.status = "Completed"
		task.completed_on = frappe.utils.nowdate()
	task.save(ignore_permissions=True)
	return {"name": task.name, "status": task.status, "completed_on": task.completed_on}


@frappe.whitelist()
def log_opportunity_date_change(opportunity, new_date, reason_category=None, reason=None, scope="Opportunity", item_name=None):
	"""
	Updates the Opportunity expected_closing (or item expected_date) and writes an Opportunity Activity Log entry.
	"""
	if not opportunity:
		frappe.throw(frappe._("Opportunity is required"))
	if not new_date:
		frappe.throw(frappe._("New close date is required"))

	doc = frappe.get_doc("Opportunity", opportunity)
	user = frappe.session.user

	if not has_opportunity_permission(doc, "write", user=user):
		frappe.throw(frappe._("Not permitted to edit Opportunity {0}").format(opportunity), frappe.PermissionError)

	old_date = doc.expected_closing
	item_row = None
	if scope == "Item" and item_name:
		clean_name = item_name.strip()
		for it in (doc.items or []):
			if (it.item_name or "").strip() == clean_name or (it.item_code or "").strip() == clean_name or it.name == clean_name:
				old_date = it.expected_date or doc.expected_closing
				it.expected_date = new_date
				item_row = str(it.idx or "")
				break
	else:
		doc.expected_closing = new_date

	old_str = str(old_date) if old_date else ""
	new_str = str(new_date)

	days_shifted = 0
	if old_date and new_date:
		days_shifted = frappe.utils.date_diff(new_date, old_date)

	# Mark flag so on_opportunity_update does not create a duplicate log
	doc.flags.activity_logged = True
	doc.save(ignore_permissions=True)

	valid_cats = {
		"",
		"Customer budget pending",
		"Approval pending at customer",
		"Technical evaluation",
		"Decision maker unavailable",
		"Legal / agreement review",
		"Competitor comparison",
		"Site survey pending",
		"PO process delay",
		"Other",
	}
	try:
		cat_field = frappe.get_meta("Opportunity Activity Log").get_field("reason_category")
		if cat_field and cat_field.options:
			valid_cats = {x.strip() for x in cat_field.options.split("\n")}
	except Exception:
		pass

	cleaned_cat = (reason_category or "").strip()
	if cleaned_cat not in valid_cats:
		cleaned_cat = "Other" if cleaned_cat else ""

	# Create Activity Log entry
	log = frappe.new_doc("Opportunity Activity Log")
	log.opportunity = opportunity
	log.event_type = "Date Change"
	log.scope = scope or "Opportunity"
	if item_name:
		log.item_name = item_name.strip()
	if item_row:
		log.item_row = item_row
	log.old_date = old_date
	log.new_date = new_date
	log.days_shifted = days_shifted
	log.from_value = frappe.utils.formatdate(old_str) if old_str else ""
	log.to_value = frappe.utils.formatdate(new_str) if new_str else ""
	log.reason_category = cleaned_cat
	log.reason = reason or (f"Item {item_name} expected date shifted" if scope == "Item" else "Close date shifted")
	log.changed_by = user
	log.changed_on = frappe.utils.now_datetime()
	log.insert(ignore_permissions=True)

	return {
		"status": "success",
		"expected_closing": str(doc.expected_closing),
		"log_name": log.name,
	}


@frappe.whitelist()
def update_opportunity_subject(name, subject):
	"""
	Updates subject (and title / custom_subject) on Opportunity.
	"""
	if not name:
		frappe.throw(frappe._("Opportunity name is required"))

	doc = frappe.get_doc("Opportunity", name)
	if doc.docstatus == 2:
		frappe.throw(frappe._("Cannot modify subject on cancelled opportunity"))
	if not has_opportunity_permission(doc, "write"):
		frappe.throw(frappe._("Not permitted to edit Opportunity {0}").format(name), frappe.PermissionError)

	subject = (subject or "").strip()
	valid_cols = set(frappe.db.get_table_columns("Opportunity"))
	fields_to_update = {}

	if "subject" in valid_cols:
		fields_to_update["subject"] = subject
	if "custom_subject" in valid_cols:
		fields_to_update["custom_subject"] = subject
	if "title" in valid_cols:
		fields_to_update["title"] = subject or frappe.db.get_value("Opportunity", name, "customer_name") or frappe.db.get_value("Opportunity", name, "party_name") or name

	if fields_to_update:
		frappe.db.set_value("Opportunity", name, fields_to_update, update_modified=True)
		frappe.db.commit()

	return {
		"status": "success",
		"subject": subject,
		"doc": get_opportunity_detail(name),
	}


@frappe.whitelist()
def get_opportunity_history_logs(opportunity):
	"""
	Returns all Opportunity Activity Log entries for an opportunity.
	"""
	if not opportunity:
		return []
	logs = frappe.get_all(
		"Opportunity Activity Log",
		filters={"opportunity": opportunity},
		fields=[
			"name",
			"event_type",
			"scope",
			"item_row",
			"item_name",
			"from_value",
			"to_value",
			"old_date",
			"new_date",
			"days_shifted",
			"value_delta",
			"extended_stage",
			"extended_days",
			"reason_category",
			"reason",
			"changed_by",
			"changed_on",
		],
		order_by="changed_on desc",
	)
	users = list({lg.changed_by for lg in logs if lg.changed_by})
	u_map = {}
	if users:
		u_data = frappe.get_all("User", filters={"name": ["in", users]}, fields=["name", "full_name"])
		u_map = {u.name: (u.full_name or u.name) for u in u_data}
	for lg in logs:
		lg["user_fullname"] = u_map.get(lg.changed_by) or lg.changed_by or ""
	return logs


# ----------------------------------------------------------------- renewal for a Closed Lost item

LOST_RENEWAL_STATUS = "New Opp"  # the customer bought elsewhere: chase it when that term ends


def _lost_item_renewal(opportunity, item_code, item_row):
	"""Renewal already made for this lost item, if any. The same item can be lost on several rows."""
	made = frappe.db.sql("""
		SELECT DISTINCT r.name FROM `tabRenewal List` r
		JOIN `tabRenewal Item` ri ON ri.parent = r.name AND ri.parenttype = 'Renewal List'
		WHERE r.opportunity_id = %s AND ri.item_code = %s ORDER BY r.creation DESC
	""", (opportunity, item_code))
	others = frappe.db.count("Opportunity Item", {
		"parent": opportunity, "item_code": item_code, "sales_stage": "Closed Lost", "name": ["!=", item_row or ""],
	})
	return made[0][0] if len(made) > others else None


def _opp_customer(doc):
	for value in (doc.party_name if doc.opportunity_from == "Customer" else None, doc.customer_name):
		if value and frappe.db.exists("Customer", value):
			return value
	return None


@frappe.whitelist()
def get_lost_renewal_defaults(opportunity, item_code, item_row=None):
	"""What the Closed Lost popup needs: the item's term, and why a renewal cannot be made, if so."""
	doc = _opp_for(opportunity, "write")
	term = frappe.db.get_value("Item", item_code, ["tenure", "years", "months"], as_dict=True) or {}
	# Tenure says which number counts; the other one is often left filled in
	months = cint(term.get("months")) if term.get("tenure") == "Months" else cint(term.get("years")) * 12
	existing = _lost_item_renewal(doc.name, item_code, item_row)
	blocked = ""
	if not _opp_customer(doc):
		blocked = frappe._("this opportunity has no customer record yet")
	elif not frappe.has_permission("Renewal List", "create"):
		blocked = frappe._("you do not have permission to create renewals")
	reasons = frappe.get_meta("Opportunity Item").get_field("opp_lost")
	return {
		"reasons": [o.strip() for o in (reasons.options or "").split("\n") if o.strip()] if reasons else [],
		"start_date": nowdate(),
		"months": months or 12,
		"existing": existing,
		"blocked": blocked,
	}


def _create_lost_item_renewals(doc):
	"""Create the renewals asked for in the Closed Lost popup.

	Runs inside the opportunity save, so the item and its renewal are saved together or not at all.
	"""
	for it in doc.get("items") or []:
		start, end = it.get("_renewal_start_date"), it.get("_renewal_end_date")
		if not (start and end) or it.sales_stage != "Closed Lost":
			continue
		if getdate(end) <= getdate(start):
			frappe.throw(frappe._("Renewal End Date must be after Start Date"))
		if _lost_item_renewal(doc.name, it.item_code, it.name):
			continue
		customer = _opp_customer(doc)
		if not customer:
			frappe.throw(frappe._("A renewal needs a customer record. {0} has none yet.").format(doc.name))

		from renewal_module.custom_module.page.renewals_v3.renewals_v3 import _log

		cust = frappe.get_doc("Customer", customer)
		teams = list(doc.get("sales_team") or []) + list(cust.get("sales_team") or [])
		item = frappe.db.get_value("Item", it.item_code, ["item_name", "brand", "item_group", "stock_uom", "description"], as_dict=True) or {}
		qty, rate = flt(it.qty) or 1, flt(it.rate)
		amount = flt(it.amount) or qty * rate
		name = it.item_name or item.get("item_name") or it.item_code

		ren = frappe.new_doc("Renewal List")
		if doc.company == "VAARAAHI CAPITALS PRIVATE LIMITED":
			ren.naming_series = "VRN-.YYYY.-.####"
		ren.update({
			"customer_name": customer,
			"company": doc.company,
			"status": LOST_RENEWAL_STATUS,
			"product_name": name,
			"start_date": start,
			"end_date": end,
			"total_quantity": qty,
			"total_amount": amount,
			"opportunity_id": doc.name,
			"renewal_owner": doc.opportunity_owner or cust.get("account_manager"),
			"sales_user": next((t.sales_person for t in teams if t.sales_person), None),
			"sales_team": next((t.get("team_name") for t in teams if t.get("team_name")), None),
			"note": ": ".join(x for x in (it.get("opp_lost"), it.get("opp_lost_reason")) if x) or doc.get("opp_lost_reason"),
		})
		row = {
			"item_code": it.item_code,
			"item_name": name,
			"description": it.description or item.get("description"),
			"item_group": it.item_group or item.get("item_group"),
			"brand": it.brand or item.get("brand"),
			"item_brand": it.brand or item.get("brand"),
			"qty": qty,
			"uom": it.uom or item.get("stock_uom"),
			"stock_uom": item.get("stock_uom"),
			"conversion_factor": 1,
			"stock_qty": qty,
			"rate": rate,
			"amount": amount,
			"start_date": start,
			"end_date": end,
		}
		cost_center = frappe.get_cached_value("Company", doc.company, "cost_center")
		if cost_center:
			row["cost_center"] = cost_center
		ren.append("items", row)
		for c in doc.get("contact_list") or []:
			ren.append("contact_list", {f: c.get(f) for f in ("user_name", "mobile_no", "email_id", "designation", "poc")})
		ren.insert()
		_log(ren.name, "Renewal created", f"From Closed Lost item {name} in {doc.name}")
		frappe.msgprint(
			frappe._("Renewal {0} created for {1}").format(frappe.utils.get_link_to_form("Renewal List", ren.name), frappe.utils.escape_html(name)),
			alert=True, indicator="green",
		)


def on_opportunity_update(doc, method=None):
	"""
	Hook called on Opportunity update.
	Comprehensive audit logger: automatically detects date changes, stage changes,
	deal value changes, owner reassignments, closure status changes, item additions,
	item removals, and item edits, logging them into Opportunity Activity Log.
	"""
	_create_lost_item_renewals(doc)

	# Always persist item discount percentages to tabOpportunity Item if present
	try:
		for it in doc.get("items", []):
			disc = it.get("custom_discount_percentage")
			if disc is None or disc == "":
				disc = it.get("discount_percentage")
			if disc is not None and getattr(it, "name", None):
				d_val = flt(disc)
				frappe.db.set_value("Opportunity Item", it.name, {
					"custom_discount_percentage": d_val,
					"discount_percentage": d_val
				}, update_modified=False)
	except Exception:
		pass

	if getattr(doc.flags, "activity_logged", False):
		return

	old_doc = doc.get_doc_before_save()
	if not old_doc:
		return

	user = frappe.session.user or "Administrator"

	valid_cats = {
		"",
		"Customer budget pending",
		"Approval pending at customer",
		"Technical evaluation",
		"Decision maker unavailable",
		"Legal / agreement review",
		"Competitor comparison",
		"Site survey pending",
		"PO process delay",
		"Other",
	}
	try:
		cat_field = frappe.get_meta("Opportunity Activity Log").get_field("reason_category")
		if cat_field and cat_field.options:
			valid_cats = {x.strip() for x in cat_field.options.split("\n")}
	except Exception:
		pass

	def _insert_log(event_type, scope="Opportunity", item_name=None, item_row=None,
					old_date=None, new_date=None, days_shifted=0, value_delta=0,
					from_value="", to_value="", reason_category=None, reason=None):
		# Deduplicate if exact same event was logged within the last 5 seconds
		recent = frappe.db.sql("""
			SELECT name FROM `tabOpportunity Activity Log`
			WHERE opportunity = %s AND event_type = %s AND scope = %s
			  AND (item_name = %s OR (item_name IS NULL AND %s IS NULL))
			  AND (to_value = %s OR (to_value IS NULL AND %s IS NULL))
			  AND TIMESTAMPDIFF(SECOND, creation, NOW()) < 5
			LIMIT 1
		""", (doc.name, event_type, scope, item_name, item_name, to_value, to_value))
		if recent:
			return

		log = frappe.new_doc("Opportunity Activity Log")
		log.opportunity = doc.name
		log.event_type = event_type
		log.scope = scope
		if item_name:
			log.item_name = item_name
		if item_row:
			log.item_row = str(item_row)
		if old_date:
			log.old_date = old_date
		if new_date:
			log.new_date = new_date
		if days_shifted:
			log.days_shifted = days_shifted
		if value_delta:
			log.value_delta = value_delta
		log.from_value = str(from_value) if from_value is not None else ""
		log.to_value = str(to_value) if to_value is not None else ""

		cleaned_cat = (reason_category or "").strip()
		if cleaned_cat in valid_cats:
			log.reason_category = cleaned_cat
		else:
			log.reason_category = ""
			if cleaned_cat and not reason:
				reason = cleaned_cat

		log.reason = reason or ""
		log.changed_by = user
		log.changed_on = frappe.utils.now_datetime()
		log.insert(ignore_permissions=True)

	# 1. Closures: Check if opportunity was marked Closed Won, Closed Lost, or Dead
	closed_stages = ["Closed Won", "Closed Lost", "Dead"]
	old_stage = (old_doc.sales_stage or "").strip()
	new_stage = (doc.sales_stage or "").strip()
	old_status = (old_doc.status or "").strip()
	new_status = (doc.status or "").strip()

	if new_stage in closed_stages and new_stage != old_stage:
		_insert_log(
			event_type=new_stage,
			scope="Opportunity",
			from_value=old_stage or old_status,
			to_value=new_stage,
			reason_category="Deal closure",
			reason=f"Opportunity transitioned to {new_stage}"
		)
	elif new_status in ["Lost", "Closed", "Converted"] and new_status != old_status and new_stage not in closed_stages:
		ev = "Closed Won" if new_status == "Converted" else ("Closed Lost" if new_status == "Lost" else "Status Change")
		_insert_log(
			event_type=ev,
			scope="Opportunity",
			from_value=old_status,
			to_value=new_status,
			reason_category="Deal closure",
			reason=f"Opportunity status changed from {old_status} to {new_status}"
		)
	elif new_stage and old_stage and new_stage != old_stage and new_stage not in closed_stages:
		# 2. Opportunity Stage Change (pipeline progression)
		_insert_log(
			event_type="Stage Change",
			scope="Opportunity",
			from_value=old_stage,
			to_value=new_stage,
			reason_category="Stage progression",
			reason=f"Opportunity stage moved from {old_stage} to {new_stage}"
		)

	# 3. Opportunity Close Date Change
	if doc.expected_closing and old_doc.expected_closing and str(doc.expected_closing) != str(old_doc.expected_closing):
		shift = frappe.utils.date_diff(doc.expected_closing, old_doc.expected_closing)
		close_cat = getattr(doc, "_date_change_reason_category", None)
		close_reason = getattr(doc, "_date_change_reason", None)
		_insert_log(
			event_type="Date Change",
			scope="Opportunity",
			old_date=old_doc.expected_closing,
			new_date=doc.expected_closing,
			days_shifted=shift,
			from_value=frappe.utils.formatdate(str(old_doc.expected_closing)),
			to_value=frappe.utils.formatdate(str(doc.expected_closing)),
			reason_category=close_cat or "Other",
			reason=close_reason or f"Opportunity close date shifted from {old_doc.expected_closing} to {doc.expected_closing} ({'+' if shift >= 0 else ''}{shift}d)"
		)

	# 4. Opportunity Owner Change
	old_owner = (old_doc.opportunity_owner or old_doc.owner or "").strip()
	new_owner = (doc.opportunity_owner or doc.owner or "").strip()
	if old_owner and new_owner and old_owner != new_owner:
		old_name = frappe.utils.get_fullname(old_owner) or old_owner
		new_name = frappe.utils.get_fullname(new_owner) or new_owner
		_insert_log(
			event_type="Owner Change",
			scope="Opportunity",
			from_value=old_name,
			to_value=new_name,
			reason_category="Owner reassignment",
			reason=f"Opportunity owner reassigned from {old_name} to {new_name}"
		)

	# 5. Opportunity Total Value Change
	old_total = flt(old_doc.opportunity_amount or 0)
	new_total = flt(doc.opportunity_amount or 0)
	if abs(new_total - old_total) >= 1:
		v_delta = new_total - old_total
		_insert_log(
			event_type="Value Change",
			scope="Opportunity",
			value_delta=v_delta,
			from_value=frappe.utils.fmt_money(old_total, currency=doc.currency),
			to_value=frappe.utils.fmt_money(new_total, currency=doc.currency),
			reason_category="Deal value revised",
			reason=f"Opportunity total amount revised from {frappe.utils.fmt_money(old_total, currency=doc.currency)} to {frappe.utils.fmt_money(new_total, currency=doc.currency)} ({'+' if v_delta >= 0 else ''}{frappe.utils.fmt_money(v_delta, currency=doc.currency)})"
		)

	# 6. Opportunity Probability Change
	old_prob = flt(old_doc.probability or 0)
	new_prob = flt(doc.probability or 0)
	if old_prob != new_prob:
		_insert_log(
			event_type="Probability Change",
			scope="Opportunity",
			from_value=f"{int(old_prob)}%",
			to_value=f"{int(new_prob)}%",
			reason_category="Forecast update",
			reason=f"Win probability updated from {int(old_prob)}% to {int(new_prob)}%"
		)

	# 7. Item-Level Changes
	old_items_map = {}
	for old_it in (old_doc.items or []):
		if old_it.name:
			old_items_map[old_it.name] = old_it
		if old_it.item_code:
			old_items_map[old_it.item_code] = old_it

	new_item_keys = set()
	for it in (doc.items or []):
		key = it.name if (it.name and it.name in old_items_map) else it.item_code
		if it.name:
			new_item_keys.add(it.name)
		if it.item_code:
			new_item_keys.add(it.item_code)

		old_it = old_items_map.get(key)
		itemName = (it.item_name or it.item_code or "").strip()

		# 7a. Item Added
		if not old_it:
			amt = flt(it.amount or 0)
			_insert_log(
				event_type="Item Added",
				scope="Item",
				item_name=itemName,
				item_row=it.idx,
				to_value=itemName,
				value_delta=amt,
				reason_category="Scope added",
				reason=f"Added item {itemName} (Qty: {it.qty}, Rate: {it.rate}, Amount: {frappe.utils.fmt_money(amt, currency=doc.currency)})"
			)
			continue

		# 7b. Item Expected Date Change
		old_exp = old_it.expected_date if old_it else None
		new_exp = it.expected_date
		if new_exp and str(new_exp) != str(old_exp or ""):
			effective_old_date = old_exp or old_doc.expected_closing or new_exp
			shift = frappe.utils.date_diff(new_exp, effective_old_date)
			item_cat = (
				getattr(it, "_reason_category", None)
				or getattr(doc, "_date_change_reason_category", None)
				or (getattr(doc, "_item_date_change_reasons", {}).get(it.name or it.item_code or str(it.idx), {}).get("reason_category"))
			)
			item_reason = (
				getattr(it, "_reason", None)
				or getattr(doc, "_date_change_reason", None)
				or (getattr(doc, "_item_date_change_reasons", {}).get(it.name or it.item_code or str(it.idx), {}).get("reason"))
			)
			_insert_log(
				event_type="Date Change",
				scope="Item",
				item_name=itemName,
				item_row=it.idx,
				old_date=effective_old_date,
				new_date=new_exp,
				days_shifted=shift,
				from_value=frappe.utils.formatdate(str(effective_old_date)) if effective_old_date else "",
				to_value=frappe.utils.formatdate(str(new_exp)) if new_exp else "",
				reason_category=item_cat or "Other",
				reason=item_reason or f"Item {itemName} expected date shifted"
			)

		# 7c. Item Sales Stage Change
		old_stg = (old_it.sales_stage or old_doc.sales_stage or "").strip()
		new_stg = (it.sales_stage or "").strip()
		if new_stg and old_stg and new_stg != old_stg:
			_insert_log(
				event_type="Stage Change",
				scope="Item",
				item_name=itemName,
				item_row=it.idx,
				from_value=old_stg,
				to_value=new_stg,
				reason_category="Stage progression",
				reason=f"Stage updated from {old_stg} to {new_stg} for {itemName}"
			)

		# 7d. Item Value/Rate/Qty Change
		old_item_amt = flt(old_it.amount or 0)
		new_item_amt = flt(it.amount or 0)
		old_item_qty = flt(old_it.qty or 0)
		new_item_qty = flt(it.qty or 0)
		old_item_rate = flt(old_it.rate or 0)
		new_item_rate = flt(it.rate or 0)
		if abs(new_item_amt - old_item_amt) >= 0.01 or old_item_qty != new_item_qty or old_item_rate != new_item_rate:
			amt_delta = new_item_amt - old_item_amt
			_insert_log(
				event_type="Value Change",
				scope="Item",
				item_name=itemName,
				item_row=it.idx,
				value_delta=amt_delta,
				from_value=frappe.utils.fmt_money(old_item_amt, currency=doc.currency),
				to_value=frappe.utils.fmt_money(new_item_amt, currency=doc.currency),
				reason_category="Price revision",
				reason=f"Item {itemName} pricing changed — Qty: {old_item_qty} → {new_item_qty}, Rate: {old_item_rate} → {new_item_rate}, Amount: {frappe.utils.fmt_money(old_item_amt, currency=doc.currency)} → {frappe.utils.fmt_money(new_item_amt, currency=doc.currency)}"
			)

	# 8. Item Removed
	for old_it in (old_doc.items or []):
		it_key = old_it.name or old_it.item_code
		if it_key and it_key not in new_item_keys:
			del_itemName = (old_it.item_name or old_it.item_code or "").strip()
			del_amt = flt(old_it.amount or 0)
			_insert_log(
				event_type="Item Removed",
				scope="Item",
				item_name=del_itemName,
				from_value=del_itemName,
				value_delta=-del_amt,
				reason_category="Scope reduced",
				reason=f"Removed item {del_itemName} from Opportunity items"
			)


@frappe.whitelist()
def get_new_opp_meta():
	"""
	Returns initial meta information for the New Opportunity wizard:
	current user info, Sales Persons (referenced from opp_list.js), recent customers with sales teams,
	sales stages, brands, and item groups.
	"""
	user = frappe.session.user
	fullname = frappe.utils.get_fullname(user) or user
	role = "Sales User"
	user_roles = frappe.get_roles(user)
	if "System Manager" in user_roles:
		role = "System Manager"
	elif "Sales Manager" in user_roles:
		role = "Sales Manager"

	# Sales Persons from 'Sales Person' doctype (matching opp_list.js)
	sales_persons = frappe.get_all(
		"Sales Person",
		filters={"enabled": 1},
		fields=["name", "sales_person_name", "employee"],
		order_by="sales_person_name asc",
		limit_page_length=100
	)
	emp_ids = [sp.employee for sp in sales_persons if sp.employee]
	emp_map = {}
	if emp_ids:
		emps = frappe.get_all(
			"Employee",
			filters={"name": ["in", emp_ids]},
			fields=["name", "company_email", "personal_email", "cell_number"]
		)
		for e in emps:
			emp_map[e.name] = e

	sp_list = []
	for sp in sales_persons:
		emp = emp_map.get(sp.employee, {})
		sp_list.append({
			"name": sp.name,
			"fullname": sp.sales_person_name or sp.name,
			"employee": sp.employee or "",
			"email": emp.get("company_email") or emp.get("personal_email") or "",
			"mobile": emp.get("cell_number") or ""
		})

	# Current User's Employee and Sales Person details for defaults
	current_employee = None
	current_sales_person = None
	emp_record = frappe.db.get_value(
		"Employee",
		{"user_id": user},
		["name", "employee_name", "cell_number"],
		as_dict=True
	)
	if not emp_record:
		emp_record = frappe.db.get_value(
			"Employee",
			{"company_email": user},
			["name", "employee_name", "cell_number"],
			as_dict=True
		)
	if emp_record:
		current_employee = {
			"name": emp_record.name,
			"employee_name": emp_record.employee_name or fullname,
			"cell_number": emp_record.cell_number or ""
		}
		sp_record = frappe.db.get_value(
			"Sales Person",
			{"employee": emp_record.name},
			["name", "sales_person_name", "parent_sales_person"],
			as_dict=True
		)
		if sp_record:
			current_sales_person = {
				"name": sp_record.name,
				"sales_person_name": sp_record.sales_person_name or sp_record.name,
				"parent_sales_person": sp_record.parent_sales_person or ""
			}

	# Recent customers with their sales team owners
	recent_customers = frappe.get_all(
		"Customer",
		filters={"disabled": 0},
		fields=["name", "customer_name", "customer_group", "territory"],
		order_by="creation desc",
		limit_page_length=20
	)
	cust_names = [c.name for c in recent_customers]
	sp_map = {}
	if cust_names:
		sales_teams = frappe.get_all(
			"Sales Team",
			filters={"parenttype": "Customer", "parent": ["in", cust_names]},
			fields=["parent", "sales_person", "allocated_percentage"],
			order_by="idx asc"
		)
		for st in sales_teams:
			if st.parent not in sp_map:
				sp_map[st.parent] = []
			sp_map[st.parent].append(st.sales_person)

	for c in recent_customers:
		team = sp_map.get(c.name, [])
		c["owner"] = team[0] if team else "Sales Team"
		c["team"] = team
		c["orders"] = frappe.db.count("Sales Order", {"customer": c.name, "docstatus": 1})
		c["city"] = c.territory or "Hyderabad"
		c["since"] = "2021"

	# Item Groups
	item_groups = [g.name for g in frappe.get_all("Item Group", filters={"is_group": 0}, fields=["name"], order_by="name asc", limit=50)]

	# Brands
	brands = [b.name for b in frappe.get_all("Brand", fields=["name"], order_by="name asc", limit=100)]
	if not brands:
		brands = ["Fortinet", "Sophos", "Cisco", "Microsoft", "Palo Alto"]

	# Sales Stages (Opportunity doctype)
	stages = [s.name for s in frappe.get_all("Sales Stage", fields=["name"], order_by="idx asc", limit=30)]
	if not stages:
		stages = ["Initial Analysis", "POC/Demos/Webinar/Session", "Proposal", "Negotiation", "Order Committed"]

	# Opportunity Item Sales Stages (from DocType Opportunity Item select options)
	item_stages = []
	try:
		opp_item_meta = frappe.get_meta("Opportunity Item")
		f_stage = opp_item_meta.get_field("sales_stage")
		if f_stage and f_stage.options:
			item_stages = [s.strip() for s in f_stage.options.split("\n") if s.strip()]
	except Exception:
		pass
	if not item_stages:
		item_stages = ["Initial Analysis", "Prospecting", "POC/Demos/Webinar/Session", "Proposal", "Negotiation", "Order Committed", "Closed Won", "Closed Lost", "Dead"]

	# Forecast Options
	forecast_options = ["Include", "Exclude"]
	try:
		opp_item_meta = frappe.get_meta("Opportunity Item")
		f_fc = opp_item_meta.get_field("forecast")
		if f_fc and f_fc.options:
			fcs = [s.strip() for s in f_fc.options.split("\n") if s.strip()]
			if fcs:
				forecast_options = fcs
	except Exception:
		pass

	# Opportunity Types
	types = [t.name for t in frappe.get_all("Opportunity Type", fields=["name"], order_by="name asc", limit=30)]
	if not types:
		types = ["Sales", "Maintenance", "Support", "Hub"]

	# Lead Sources
	sources = [s.name for s in frappe.get_all("Lead Source", fields=["name"], order_by="name asc", limit=30)]
	if not sources:
		sources = ["Existing Customer", "Reference", "Cold Calling", "Supplier Reference", "Advertisement", "Exhibition"]

	# Companies (matching opp_list.js)
	companies = [c.name for c in frappe.get_all("Company", fields=["name"], order_by="name asc")]
	if not companies:
		companies = ["64 Network Security Pvt Ltd - TG"]
	default_company = frappe.db.get_single_value("Global Defaults", "default_company") or "64 Network Security Pvt Ltd - TG"

	return {
		"current_user": {
			"email": user,
			"fullname": fullname,
			"role": role,
			"ini": "".join([w[0] for w in fullname.split() if w][:2]).upper() or "U"
		},
		"current_employee": current_employee,
		"current_sales_person": current_sales_person,
		"sales_persons": sp_list,
		"users": sp_list,
		"recent_customers": recent_customers,
		"item_groups": item_groups,
		"brands": brands,
		"stages": stages,
		"item_stages": item_stages,
		"forecast_options": forecast_options,
		"types": types,
		"sources": sources,
		"companies": companies,
		"default_company": default_company
	}


@frappe.whitelist()
def search_customers_for_opp(query=""):
	"""
	Searches customers by name, customer_name, territory, city,
	including their assigned sales person from Sales Team child table (as in opp_list.js).
	"""
	query = (query or "").strip()
	filters = {"disabled": 0}
	or_filters = None
	if query:
		or_filters = [
			["name", "like", f"%{query}%"],
			["customer_name", "like", f"%{query}%"],
			["territory", "like", f"%{query}%"]
		]
	rows = frappe.get_all(
		"Customer",
		filters=filters,
		or_filters=or_filters,
		fields=["name", "customer_name", "territory", "customer_group"],
		limit_page_length=20,
		order_by="customer_name asc"
	)
	cust_names = [r.name for r in rows]
	sp_map = {}
	if cust_names:
		sales_teams = frappe.get_all(
			"Sales Team",
			filters={"parenttype": "Customer", "parent": ["in", cust_names]},
			fields=["parent", "sales_person", "allocated_percentage"],
			order_by="idx asc"
		)
		for st in sales_teams:
			if st.parent not in sp_map:
				sp_map[st.parent] = []
			sp_map[st.parent].append(st.sales_person)

	for r in rows:
		team = sp_map.get(r.name, [])
		r["city"] = r.territory or "Hyderabad"
		r["owner"] = team[0] if team else "Sales Team"
		r["team"] = team
		r["orders"] = frappe.db.count("Sales Order", {"customer": r.name, "docstatus": 1}) or 0
		r["since"] = "2021"
	return rows


@frappe.whitelist()
def get_customer_detail_for_opp(customer):
	"""
	Fetches full customer detail: sales team, salesperson, contacts, and active renewals,
	referencing the exact flow from opp_list.js.
	"""
	if not customer:
		return {}

	if not frappe.db.exists("Customer", customer):
		real_name = frappe.db.get_value("Customer", {"customer_name": customer}, "name")
		if real_name:
			customer = real_name
		else:
			return {}

	doc = frappe.get_doc("Customer", customer)
	sales_team = []
	for st in (doc.sales_team or []):
		sales_team.append({
			"sales_person": st.sales_person,
			"allocated_percentage": flt(st.allocated_percentage) or 100.0,
			"email_id": getattr(st, "email_id", "") or getattr(st, "sales_person_email", ""),
			"mobile_no": getattr(st, "mobile_no", "") or getattr(st, "sales_person_mobile", "")
		})

	first_sp = sales_team[0]["sales_person"] if sales_team else (doc.get("default_sales_partner") or doc.get("sales_person") or "")
	
	# Fetch linked Contacts via Dynamic Link
	contact_links = frappe.get_all(
		"Dynamic Link",
		filters={"link_doctype": "Customer", "link_name": customer, "parenttype": "Contact"},
		fields=["parent"]
	)
	contacts = []
	if contact_links:
		c_names = [l.parent for l in contact_links]
		c_rows = frappe.get_all(
			"Contact",
			filters={"name": ["in", c_names]},
			fields=["name", "first_name", "last_name", "email_id", "phone", "mobile_no", "designation"],
			limit_page_length=50
		)
		for c in c_rows:
			fn = f"{c.first_name or ''} {c.last_name or ''}".strip() or c.name
			contacts.append({
				"id": c.name,
				"name": fn,
				"des": c.designation or "Contact",
				"mob": c.mobile_no or c.phone or "",
				"email": c.email_id or "",
				"ini": "".join([w[0] for w in fn.replace("Dr. ", "").split() if w][:2]).upper() or "C"
			})

	# Fetch Active renewals from Renewal List doctype
	renewals_data = []
	try:
		ren_rows = frappe.get_all(
			"Renewal List",
			fields=["name", "customer_name", "start_date", "end_date", "product_name",
					"description", "total_amount", "total_quantity"],
			filters={"customer_name": customer, "status": "Active"},
			limit_page_length=100,
			order_by="end_date asc"
		)
		for r in ren_rows:
			renewals_data.append({
				"id": r.name,
				"renId": r.name,
				"name": r.product_name or r.name,
				"customer": r.customer_name or "",
				"start_date": str(r.start_date or ""),
				"end": str(r.end_date or ""),
				"brand": "—",
				"group": "Renewal",
				"qty": flt(r.total_quantity) or 1,
				"rate": flt(r.total_amount) or 0,
				"amount": flt(r.total_amount) or 0,
				"serial": r.get("serial_nos") or "",
				"description": r.get("description") or "",
				"desc": r.get("description") or ""
			})
	except Exception:
		pass

	orders_cnt = frappe.db.count("Sales Order", {"customer": customer, "docstatus": 1})

	return {
		"name": doc.name,
		"customer_name": doc.customer_name or doc.name,
		"city": doc.territory or "Hyderabad",
		"territory": doc.territory or "",
		"gstin": doc.get("gstin") or "",
		"company": doc.get("company") or "64 Network Security Pvt Ltd - TG",
		"customer_group": doc.customer_group or "",
		"orders": orders_cnt,
		"since": "2021",
		"owner": first_sp or "Sales Team",
		"sales_team": sales_team,
		"contacts": contacts,
		"renewals": renewals_data
	}


@frappe.whitelist()
def get_customer_contacts_for_opp(customer):
	"""
	Returns all contacts linked to Customer via Dynamic Link.
	"""
	if not customer:
		return []
	links = frappe.get_all(
		"Dynamic Link",
		filters={"link_doctype": "Customer", "link_name": customer, "parenttype": "Contact"},
		fields=["parent"]
	)
	if not links:
		return []
	c_names = [l.parent for l in links]
	contacts = frappe.get_all(
		"Contact",
		filters={"name": ["in", c_names]},
		fields=["name", "first_name", "last_name", "email_id", "phone", "mobile_no", "designation"],
		limit_page_length=100
	)
	out = []
	for c in contacts:
		fn = f"{c.first_name or ''} {c.last_name or ''}".strip() or c.name
		mob = c.mobile_no or c.phone or ""
		email = c.email_id or ""
		des = c.designation or "Contact"
		out.append({
			"id": c.name,
			"name": fn,
			"des": des,
			"mob": mob,
			"email": email,
			"ini": "".join([w[0] for w in fn.replace("Dr. ", "").split() if w][:2]).upper() or "C"
		})
	return out


@frappe.whitelist()
def create_customer_contact_for_opp(customer, first_name, last_name=None, designation=None, email=None, phone=None):
	"""
	Creates a new Contact linked to Customer and returns formatted record.
	"""
	if not customer:
		frappe.throw(frappe._("Customer is required"))
	if not first_name:
		frappe.throw(frappe._("First name is required"))

	doc = frappe.get_doc({
		"doctype": "Contact",
		"first_name": first_name.strip(),
		"last_name": (last_name or "").strip(),
		"designation": (designation or "").strip(),
		"status": "Open",
		"email_ids": [{"email_id": email.strip(), "is_primary": 1}] if email and email.strip() else [],
		"phone_nos": [{"phone": phone.strip(), "is_primary_mobile_no": 1}] if phone and phone.strip() else [],
		"links": [{"link_doctype": "Customer", "link_name": customer.strip()}],
	})
	doc.status = "Open"
	doc.insert(ignore_permissions=True)
	frappe.db.set_value("Contact", doc.name, "status", "Open", update_modified=False)
	fn = f"{doc.first_name or ''} {doc.last_name or ''}".strip() or doc.name
	return {
		"id": doc.name,
		"name": fn,
		"des": doc.designation or "Contact",
		"mob": phone or "",
		"email": email or "",
		"status": "Open",
		"ini": "".join([w[0] for w in fn.replace("Dr. ", "").split() if w][:2]).upper() or "C"
	}


@frappe.whitelist()
def search_items_catalog_for_opp(query="", group="All", brand="All", tenure="All"):
	"""
	Returns items from Item table matching query and filters, referencing opp_list.js flow.
	"""
	filters = {"disabled": 0}
	if group and group != "All":
		filters["item_group"] = group
	if brand and brand != "All":
		filters["brand"] = brand

	or_filters = None
	q = (query or "").strip()
	if q:
		or_filters = [
			["name", "like", f"%{q}%"],
			["item_name", "like", f"%{q}%"],
			["brand", "like", f"%{q}%"],
			["item_group", "like", f"%{q}%"]
		]

	item_meta = frappe.get_meta("Item")
	has_tenure = item_meta.has_field("tenure")
	has_years = item_meta.has_field("years")
	has_months = item_meta.has_field("months")

	fields = ["name", "item_name", "item_code", "item_group", "brand", "standard_rate", "description", "stock_uom"]
	if has_tenure:
		fields.append("tenure")
	if has_years:
		fields.append("years")
	if has_months:
		fields.append("months")

	items = frappe.get_all(
		"Item",
		filters=filters,
		or_filters=or_filters,
		fields=fields,
		limit_page_length=1500,
		order_by="item_name asc"
	)

	out = []
	for it in items:
		tenure_val = it.get("tenure") or ""
		if not tenure_val:
			y = it.get("years")
			m = it.get("months")
			if y and str(y) != "0":
				tenure_val = f"{y} year{'s' if str(y) != '1' else ''}"
			elif m and str(m) != "0":
				tenure_val = f"{m} month{'s' if str(m) != '1' else ''}"
			else:
				tenure_val = "Perpetual"

		if tenure and tenure != "All" and tenure_val.lower() != tenure.lower():
			continue

		out.append({
			"code": it.get("item_code") or it.name,
			"name": it.item_name or it.name,
			"group": it.item_group or "General",
			"brand": it.brand or "—",
			"tenure": tenure_val,
			"rate": flt(it.standard_rate or 0),
			"desc": it.description or "",
			"uom": it.stock_uom or "Nos"
		})
	return out


@frappe.whitelist()
def create_new_opportunity_record(data):
	"""
	Creates a new Opportunity document in Frappe ERPNext.
	"""
	if isinstance(data, str):
		data = json.loads(data)

	cust = data.get("customer") or data.get("party_name")
	if not cust:
		frappe.throw(frappe._("Customer is required"))

	# Contact list validation: require at least 1 contact
	contacts = data.get("contacts") or []
	if len(contacts) < 1:
		frappe.throw(frappe._("You must have to add at least 1 contact detail in the contact list."))

	title = data.get("title") or data.get("subject") or f"Opportunity for {cust}"

	doc = frappe.new_doc("Opportunity")
	doc.opportunity_from = "Customer"
	doc.party_name = cust
	doc.customer_name = cust
	company = data.get("company") or frappe.db.get_single_value("Global Defaults", "default_company") or "64 Network Security Pvt Ltd - TG"
	if not frappe.db.exists("Company", company):
		company = frappe.db.get_value("Company", {}, "name") or company
	doc.company = company

	# Naming series based on company
	if company == "VAARAAHI CAPITALS PRIVATE LIMITED":
		doc.naming_series = "VC-OPP-.YY.-.####"
	else:
		doc.naming_series = "OPP.2627.#####"

	doc.title = title
	doc.custom_subject = title
	doc.subject = title
	doc.description = data.get("note") or data.get("notes") or ""

	owner = data.get("owner_email") or data.get("owner") or frappe.session.user
	if owner and frappe.db.exists("User", owner):
		doc.opportunity_owner = owner

	# Default Employee & Sales Person lookup
	owner_user = owner or frappe.session.user
	emp_rec = frappe.db.get_value("Employee", {"user_id": owner_user}, ["name", "employee_name", "cell_number"], as_dict=True)
	if not emp_rec:
		emp_rec = frappe.db.get_value("Employee", {"company_email": owner_user}, ["name", "employee_name", "cell_number"], as_dict=True)
	sp_rec = None
	if emp_rec:
		sp_rec = frappe.db.get_value("Sales Person", {"employee": emp_rec.name}, ["name", "sales_person_name", "parent_sales_person"], as_dict=True)

	if sp_rec:
		doc.team_name = sp_rec.parent_sales_person or ""
		doc.custom_sales_person = sp_rec.name
		doc.sales_person = emp_rec.employee_name or sp_rec.sales_person_name or sp_rec.name

	if data.get("opp_lost_reason") or data.get("lost_reason"):
		doc.opp_lost_reason = data.get("opp_lost_reason") or data.get("lost_reason")

	# Resolve Sales Stage
	raw_stage = data.get("stage") or "Initial Analysis"
	if not frappe.db.exists("Sales Stage", raw_stage):
		stage_map = {
			"Qualification": "Initial Analysis",
			"Needs analysis": "Initial Analysis",
			"Needs Analysis": "Initial Analysis",
			"Discovery": "Prospecting"
		}
		raw_stage = stage_map.get(raw_stage)
		if not raw_stage or not frappe.db.exists("Sales Stage", raw_stage):
			raw_stage = frappe.db.get_value("Sales Stage", {}, "name", order_by="idx asc") or "Initial Analysis"
	doc.sales_stage = raw_stage

	# Resolve Opportunity Type
	raw_otype = data.get("otype") or "Sales"
	if not frappe.db.exists("Opportunity Type", raw_otype):
		type_map = {
			"New business": "Sales",
			"Upgrade / expansion": "Sales",
			"Renewal": "Maintenance"
		}
		raw_otype = type_map.get(raw_otype) or "Sales"
		if not frappe.db.exists("Opportunity Type", raw_otype):
			raw_otype = frappe.db.get_value("Opportunity Type", {}, "name") or "Sales"
	doc.opportunity_type = raw_otype

	# Resolve Source
	raw_source = data.get("source") or "Existing Customer"
	if not frappe.db.exists("Lead Source", raw_source):
		source_map = {
			"Existing customer": "Existing Customer",
			"Cold call": "Cold Calling",
			"Referral": "Reference",
			"OEM lead": "Supplier Reference",
			"Website": "Advertisement",
			"Event": "Exhibition"
		}
		raw_source = source_map.get(raw_source) or "Existing Customer"
		if not frappe.db.exists("Lead Source", raw_source):
			raw_source = frappe.db.get_value("Lead Source", {}, "name") or "Existing Customer"
	doc.source = raw_source
	doc.status = "Open"
	doc.custom_status = "Open"

	if data.get("close"):
		doc.expected_closing = data.get("close")
	if data.get("prob"):
		doc.probability = flt(data.get("prob"))

	# Primary Contact & Contacts list
	primary_id = data.get("primary")
	contacts = data.get("contacts") or []

	primary_ct = None
	for ct in contacts:
		if ct.get("id") == primary_id or ct.get("name") == primary_id:
			primary_ct = ct
			break
	if not primary_ct and contacts:
		primary_ct = contacts[0]

	# Ensure we have a valid contact person linked to customer
	valid_contact_person = None
	if primary_id and frappe.db.exists("Contact", primary_id):
		valid_contact_person = primary_id
	else:
		c_link = frappe.get_all("Dynamic Link", filters={"link_doctype": "Customer", "link_name": cust, "parenttype": "Contact"}, fields=["parent"], limit=1)
		if c_link and frappe.db.exists("Contact", c_link[0].parent):
			valid_contact_person = c_link[0].parent
		elif primary_ct:
			names = (primary_ct.get("name") or "Contact").split()
			fn = names[0]
			ln = " ".join(names[1:]) if len(names) > 1 else ""
			mob = primary_ct.get("mob") or primary_ct.get("phone") or "9849012345"
			em = primary_ct.get("email") or "contact@example.com"
			new_c = frappe.get_doc({
				"doctype": "Contact",
				"first_name": fn,
				"last_name": ln,
				"designation": primary_ct.get("des") or "Contact",
				"status": "Open",
				"email_ids": [{"email_id": em, "is_primary": 1}],
				"phone_nos": [{"phone": mob, "is_primary_mobile_no": 1}],
				"links": [{"link_doctype": "Customer", "link_name": cust}],
			})
			new_c.status = "Open"
			new_c.insert(ignore_permissions=True)
			frappe.db.set_value("Contact", new_c.name, "status", "Open", update_modified=False)
			valid_contact_person = new_c.name

	doc.contact_person = valid_contact_person

	if primary_ct:
		doc.contact_email = primary_ct.get("email") or "contact@example.com"
		doc.contact_mobile = primary_ct.get("mob") or primary_ct.get("phone") or "9849012345"
	elif valid_contact_person:
		c_info = frappe.db.get_value("Contact", valid_contact_person, ["email_id", "mobile_no", "phone"], as_dict=True) or {}
		doc.contact_email = c_info.get("email_id") or "contact@example.com"
		doc.contact_mobile = c_info.get("mobile_no") or c_info.get("phone") or "9849012345"
	else:
		doc.contact_email = "contact@example.com"
		doc.contact_mobile = "9849012345"

	for ct in contacts:
		c_user = ct.get("id") or ct.get("name") or ""
		doc.append("contact_list", {
			"user_name": c_user if frappe.db.exists("Contact", c_user) else valid_contact_person,
			"mobile_no": ct.get("mob") or ct.get("phone") or doc.contact_mobile,
			"email_id": ct.get("email") or doc.contact_email,
			"designation": ct.get("des") or ct.get("designation") or "Contact",
			"poc": 1 if (ct.get("id") == primary_id or ct.get("name") == primary_id or not doc.contact_list) else 0
		})

	if not doc.contact_list and valid_contact_person:
		doc.append("contact_list", {
			"user_name": valid_contact_person,
			"mobile_no": doc.contact_mobile,
			"email_id": doc.contact_email,
			"designation": "Contact",
			"poc": 1
		})

	# Items
	lines = data.get("lines") or []
	tot_amt = 0
	for l in lines:
		qty = flt(l.get("qty") or 1)
		rate = flt(l.get("rate") or 0)
		amt = qty * rate
		bp = flt(l.get("bp") or 0)
		tot_amt += amt

		orc_obj = l.get("orc")
		has_orc = 1 if (orc_obj or l.get("orc")) else 0
		orc_type = orc_obj.get("type") if (orc_obj and isinstance(orc_obj, dict)) else (l.get("commission_type") or None)
		orc_val = str(orc_obj.get("val") or "") if (orc_obj and isinstance(orc_obj, dict)) else str(l.get("rate_value") or "")
		if has_orc:
			if orc_type == "Rate" or not orc_type or orc_type not in ("Unit Rate", "Value"):
				orc_type = "Unit Rate"
			orc_val = flt(orc_val) if orc_val else 0.0
		else:
			has_orc = 0
			orc_type = None
			orc_val = 0.0

		it_code = l.get("code") or l.get("item_code") or ""
		if it_code and not frappe.db.exists("Item", it_code):
			it_code = frappe.db.get_value("Item", {"is_sales_item": 1}, "name") or it_code

		it_stage = l.get("stage") or doc.sales_stage
		if not frappe.db.exists("Sales Stage", it_stage):
			it_stage = doc.sales_stage

		item_row = {
			"item_code": it_code,
			"item_name": l.get("name") or l.get("item_name") or it_code,
			"description": l.get("long") or l.get("descr") or l.get("description") or "",
			"qty": qty,
			"rate": rate,
			"amount": amt,
			"spq_rate": bp,
			"spq_amount": qty * bp,
			"opportunity_type": l.get("type") or "New",
			"renewal_id": l.get("renId") or "",
			"sales_stage": it_stage,
			# no default: a blank forecast stays blank (it is NOT treated as Include)
			"forecast": "Include" if it_stage == "Closed Won" else (l.get("fc") or ""),
			"expected_date": l.get("exp") or frappe.utils.add_days(frappe.utils.today(), 15),
			"orc": has_orc,
			"commission_type": orc_type,
			"rate_value": orc_val,
			"brand": l.get("brand") or "",
			"item_group": l.get("group") or ""
		}
		doc.append("items", item_row)

	# Sales stages mapping for progression and probability
	sales_stages_map = {
		"Initial Analysis": 10,
		"POC/Demos/Webinar/Session": 20,
		"Proposal": 40,
		"Negotiation": 50,
		"Order Committed": 90,
		"Closed Won": 100,
		"Closed Lost": 0,
		"Dead": 0
	}
	today_str = frappe.utils.today()
	for it in (doc.items or []):
		if it.sales_stage == "Closed Won":
			it.forecast = "Include"
		if it.sales_stage in ("Closed Won", "Closed Lost"):
			if not getattr(it, "custom_closure_date", None):
				it.custom_closure_date = today_str

	# Set Opportunity sales_stage and probability to highest stage among items
	max_val = -1
	max_stage = None
	for it in (doc.items or []):
		st = it.sales_stage
		if st in sales_stages_map:
			if sales_stages_map[st] > max_val:
				max_val = sales_stages_map[st]
				max_stage = st

	if max_stage:
		doc.sales_stage = max_stage
		doc.probability = max_val
	elif doc.sales_stage in sales_stages_map:
		doc.probability = sales_stages_map[doc.sales_stage]

	# Opportunity amount calculation (Option 2: only sum Closed Won items with forecast="Include")
	won_list = [flt(it.amount) for it in (doc.items or []) if it.sales_stage == "Closed Won" and it.forecast == "Include"]
	doc.opportunity_amount = sum(won_list) if won_list else 0.0

	# Sync expected_closing if an item has expected_date
	for it in (doc.items or []):
		if getattr(it, "expected_date", None):
			doc.expected_closing = it.expected_date
			break

	# Sales Team & Sales Person (referencing opp_list.js lines 9123-9150)
	sp_name = data.get("sales_person") or (doc.sales_person if doc.sales_person else None) or data.get("owner")
	if sp_name and not doc.sales_person:
		doc.sales_person = sp_name

	sales_team_input = data.get("sales_team") or []
	if not sales_team_input:
		if sp_rec:
			sales_team_input = [{
				"sales_person": sp_rec.name,
				"team_name": sp_rec.parent_sales_person or "",
				"allocated_percentage": flt(data.get("split")) or 100.0,
				"email_id": owner_user or doc.contact_email,
				"mobile_no": emp_rec.cell_number if emp_rec else doc.contact_mobile
			}]
		elif sp_name:
			sales_team_input = [{
				"sales_person": sp_name,
				"allocated_percentage": flt(data.get("split")) or 100.0,
				"email_id": doc.contact_email,
				"mobile_no": doc.contact_mobile
			}]

	for st in sales_team_input:
		st_sp = st.get("sales_person")
		if st_sp and frappe.db.exists("Sales Person", st_sp):
			st_sp_rec = frappe.db.get_value("Sales Person", st_sp, ["name", "parent_sales_person"], as_dict=True)
			team_name_val = st.get("team_name") or (st_sp_rec.parent_sales_person if st_sp_rec else "") or doc.team_name or ""
			doc.append("sales_team", {
				"sales_person": st_sp,
				"team_name": team_name_val,
				"allocated_percentage": flt(st.get("allocated_percentage")) or 100.0,
				"email_id": st.get("email_id") or doc.contact_email,
				"mobile_no": st.get("mobile_no") or doc.contact_mobile
			})

	for it in (doc.items or []):
		if getattr(it, "orc", 0):
			ct = getattr(it, "commission_type", None)
			if ct == "Rate" or not ct or ct not in ("Unit Rate", "Value"):
				it.commission_type = "Unit Rate"
		else:
			it.commission_type = None

	doc.flags.ignore_permissions = True
	doc.insert()

	return {
		"success": True,
		"name": doc.name,
		"title": doc.title,
		"verb": "saved as draft" if data.get("is_draft") else "created",
		"customer": cust
	}





@frappe.whitelist()
def set_opportunity_visibility(name, visibility, teams=None):
	"""Team & Access card: change Visibility (Private / Team / Global) and Teams with permissions on one opportunity."""
	from renewal_module import access

	if visibility not in ("Private", "Team", "Global"):
		frappe.throw(frappe._("Pick Private, Team or Global"))
	doc = frappe.get_doc("Opportunity", name)
	user_curr = frappe.session.user
	if not (has_opportunity_permission(doc, "write", user_curr) or has_opportunity_permission(doc, "share", user_curr)):
		frappe.throw(frappe._("You cannot change access on {0}").format(name), frappe.PermissionError)

	vf, tf = access.visibility_field("Opportunity"), access.teams_field("Opportunity")
	if not vf or not tf:
		frappe.throw(frappe._("Add the Visibility and Teams fields to Opportunity first (Access levels page)"))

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
			frappe.throw(frappe._("Team {0} not found").format(tr["team"]))

	if visibility == "Team" and not team_records:
		frappe.throw(frappe._("Pick at least one team"))

	frappe.db.set_value("Opportunity", name, vf, visibility, update_modified=False)
	frappe.db.delete("SaleIQ Record Team", {"parenttype": "Opportunity", "parent": name, "parentfield": tf})
	if visibility == "Team":
		for idx, tr in enumerate(team_records, 1):
			frappe.get_doc({
				"doctype": "SaleIQ Record Team",
				"parent": name,
				"parenttype": "Opportunity",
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
			filters={"parenttype": "Opportunity", "parent": name, "parentfield": tf},
			fields=["team", "read", "write", "share"],
			order_by="idx asc",
		)

	# Propagate access to all relative linked records (Quotation, COF, etc.)
	try:
		access.propagate_access("Opportunity", name, visibility=visibility, teams=team_records)
	except Exception:
		frappe.log_error(frappe.get_traceback(), "Failed to propagate access for Opportunity " + str(name))

	# Clean up any rogue DocShare rows for team members on this Opportunity so they don't pollute "Shared with"
	for tr in team_records:
		for u in access.get_team_users(tr["team"]):
			if _credit_of(name, u) == 0:
				frappe.db.delete("DocShare", {
					"share_doctype": "Opportunity",
					"share_name": name,
					"user": u,
					"everyone": 0
				})

	team_labels = []
	for tr in team_records:
		lbl = tr["team"]
		perms = ["Read"]
		if tr.get("write"): perms.append("Edit")
		if tr.get("share"): perms.append("Share")
		team_labels.append(f"{lbl} ({', '.join(perms)})")

	doc.add_comment("Info", frappe._("Visibility set to {0}{1}").format(
		visibility, (" · " + ", ".join(team_labels)) if visibility == "Team" else ""))
	return {"visibility": visibility, "teams": saved_teams}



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


@frappe.whitelist()
def preview_reassign(name, to_user, keep_access=0):
	"""Reassign box: who gets and who loses access if the owner changes to to_user."""
	from renewal_module import access
	doc = frappe.get_doc("Opportunity", name)
	if not has_opportunity_permission(doc, "write"):
		frappe.throw(frappe._("You cannot reassign {0}").format(name), frappe.PermissionError)
	current_owner = doc.get("opportunity_owner") or doc.owner
	old, new = _chain_people(current_owner), _chain_people(to_user)
	keep = frappe.utils.cint(keep_access)
	return {
		"teams": list(access.user_teams(to_user, access.employee_of(to_user)).keys()),
		"gets": [_uname(u) for u in new if u not in old],
		"loses": [_uname(u) for u in old if u not in new and not (keep and u == current_owner)],
	}




def _sales_person_of(user):
	"""The Sales Person linked to this user's Employee."""
	from renewal_module import access
	emp = access.employee_of(user) if user else None
	return frappe.db.get_value("Sales Person", {"employee": emp}, "name") if emp else None


def _sales_team_field():
	return next((df.fieldname for df in frappe.get_meta("Opportunity").fields
				 if df.fieldtype == "Table" and df.options == "Sales Team"), None)


def _team_rows(name, tf):
	return frappe.get_all("Sales Team", filters={"parenttype": "Opportunity", "parent": name, "parentfield": tf},
						  fields=["name", "sales_person", "allocated_percentage", "allocated_amount"], order_by="idx asc")


def _refresh_amounts(name, tf):
	amount = flt(frappe.db.get_value("Opportunity", name, "opportunity_amount"))
	for r in _team_rows(name, tf):
		frappe.db.set_value("Sales Team", r.name, "allocated_amount", amount * flt(r.allocated_percentage) / 100)


def _new_team_row(name, tf, sp, pct, idx):
	frappe.get_doc({"doctype": "Sales Team", "parent": name, "parenttype": "Opportunity", "parentfield": tf,
					"sales_person": sp, "allocated_percentage": pct, "idx": idx}).db_insert()


def _move_sales_team(name, old_user, new_user):
	"""Reassign: the old owner's row in the Sales Team becomes the new owner's."""
	tf = _sales_team_field()
	if not tf:
		return
	new_sp = _sales_person_of(new_user)
	if not new_sp:
		return
	old_sp = _sales_person_of(old_user)
	rows = _team_rows(name, tf)
	new_row = next((r for r in rows if r.sales_person == new_sp), None)
	old_row = next((r for r in rows if old_sp and r.sales_person == old_sp), None)
	if old_row and new_row:
		frappe.db.set_value("Sales Team", new_row.name, "allocated_percentage",
							flt(new_row.allocated_percentage) + flt(old_row.allocated_percentage))
		frappe.db.delete("Sales Team", {"name": old_row.name})
	elif old_row:
		frappe.db.set_value("Sales Team", old_row.name, "sales_person", new_sp)
	elif not new_row:
		_new_team_row(name, tf, new_sp, max(0, 100 - sum(flt(r.allocated_percentage) for r in rows)), len(rows) + 1)
	_refresh_amounts(name, tf)


def _credit_of(name, user):
	tf, sp = _sales_team_field(), _sales_person_of(user)
	if not tf or not sp:
		return 0
	return flt(frappe.db.get_value("Sales Team", {"parenttype": "Opportunity", "parent": name,
												  "parentfield": tf, "sales_person": sp}, "allocated_percentage"))


def _set_credit(name, user, pct):
	"""Add person: give this person pct% in the Sales Team. The owner's row gives (or gets back) the difference."""
	tf = _sales_team_field()
	if not tf:
		return
	pct = max(0.0, min(100.0, flt(pct)))
	sp = _sales_person_of(user)
	if not sp:
		if pct:
			frappe.throw(frappe._("{0} has no Sales Person. Link a Sales Person to their Employee first.").format(_uname(user)))
		return
	owner_user = frappe.db.get_value("Opportunity", name, "opportunity_owner") or frappe.db.get_value("Opportunity", name, "owner")
	owner_sp = _sales_person_of(owner_user)
	rows = _team_rows(name, tf)
	if not rows and owner_sp and pct:
		_new_team_row(name, tf, owner_sp, 100, 1)
		rows = _team_rows(name, tf)
	mine = next((r for r in rows if r.sales_person == sp), None)
	own = next((r for r in rows if owner_sp and r.sales_person == owner_sp), None)
	diff = pct - flt(mine.allocated_percentage if mine else 0)
	if not diff:
		return
	if own:
		if diff > flt(own.allocated_percentage):
			frappe.throw(frappe._("The owner has only {0}% to give").format(flt(own.allocated_percentage)))
		frappe.db.set_value("Sales Team", own.name, "allocated_percentage", flt(own.allocated_percentage) - diff)
	elif diff > 0:
		frappe.throw(frappe._("The owner is not in the Sales Team, so there is no share to give"))
	if mine and pct:
		frappe.db.set_value("Sales Team", mine.name, "allocated_percentage", pct)
	elif mine:
		frappe.db.delete("Sales Team", {"name": mine.name})
	else:
		_new_team_row(name, tf, sp, pct, len(rows) + 1)
	_refresh_amounts(name, tf)





@frappe.whitelist()
def reassign_opportunity(name, to_user, keep_access=0, reason=None):
	"""Change the owner of one opportunity. Keep access = share it with the old owner."""
	doc = frappe.get_doc("Opportunity", name)
	if not has_opportunity_permission(doc, "write"):
		frappe.throw(frappe._("You cannot reassign {0}").format(name), frappe.PermissionError)
	if not frappe.db.exists("User", {"name": to_user, "enabled": 1}):
		frappe.throw(frappe._("Pick an active user"))
	old = doc.get("opportunity_owner") or doc.owner
	if to_user == old:
		frappe.throw(frappe._("{0} already owns this opportunity").format(_uname(old)))

	_move_sales_team(name, old, to_user)
	values = {"owner": to_user}
	if frappe.get_meta("Opportunity").has_field("opportunity_owner"):
		values["opportunity_owner"] = to_user
	frappe.db.set_value("Opportunity", name, values)

	if frappe.utils.cint(keep_access) and old not in ("Administrator", "Guest"):
		frappe.share.add_docshare("Opportunity", name, old, read=1, write=1, share=0, notify=0,
								  flags={"ignore_share_permission": True})

	doc.add_comment("Info", frappe._("Reassigned from {0} to {1}{2}").format(
		_uname(old), _uname(to_user), (" · " + reason) if reason else ""))
	return {"owner": to_user, "owner_name": _uname(to_user)}




def _opp_for(name, ptype="read", user=None):
	doc = frappe.get_doc("Opportunity", name)
	user = user or frappe.session.user
	if not has_opportunity_permission(doc, ptype, user=user):
		frappe.throw(frappe._("Not permitted on {0}").format(name), frappe.PermissionError)
	return doc


@frappe.whitelist()
def get_opportunity_shares(name):
	"""Shared with + Pre-sales: people this opportunity is shared with, their credit % and designation."""
	from renewal_module import access
	doc = _opp_for(name, "read")
	owner_user = doc.get("opportunity_owner") or doc.owner
	rows = frappe.get_all("DocShare", filters={"share_doctype": "Opportunity", "share_name": name, "everyone": 0},
						  fields=["user", "write", "share"], order_by="creation asc")

	# Exclude members of teams assigned to this Opportunity so team access does not leak into "Shared with"
	tf = access.teams_field("Opportunity")
	team_users = set()
	if tf:
		assigned_teams = frappe.get_all("SaleIQ Record Team", filters={"parenttype": "Opportunity", "parent": name, "parentfield": tf}, pluck="team")
		for t_name in assigned_teams:
			team_users.update(access.get_team_users(t_name))

	out = []
	for r in rows:
		if r.user == owner_user or r.user == doc.owner:
			frappe.db.delete("DocShare", {"share_doctype": "Opportunity", "share_name": name, "user": r.user, "everyone": 0})
			continue

		credit = _credit_of(name, r.user)
		if r.user in team_users and credit == 0:
			# Auto-clean legacy or synced DocShare row for team member
			frappe.db.delete("DocShare", {"share_doctype": "Opportunity", "share_name": name, "user": r.user, "everyone": 0})
			continue

		emp = access.employee_of(r.user)
		role = (frappe.db.get_value("Employee", emp, "designation") or "") if emp else ""
		out.append({"user": r.user, "name": _uname(r.user), "write": r.write, "share": r.share,
					"credit": credit, "role": role,
					"presales": "pre" in role.lower() and "sale" in role.lower()})
	return out
	

@frappe.whitelist()
def share_opportunity(name, user, write=0, share=0, credit=0):
	"""Add person / change: share it (Read always, Edit and Share optional) and set their Sales Team credit %."""
	doc = frappe.get_doc("Opportunity", name)
	user_curr = frappe.session.user
	if not (has_opportunity_permission(doc, "write", user_curr) or has_opportunity_permission(doc, "share", user_curr)):
		frappe.throw(frappe._("You cannot share {0}").format(name), frappe.PermissionError)
	if not frappe.db.exists("User", {"name": user, "enabled": 1}):
		frappe.throw(frappe._("Pick an active user"))
	owner_user = doc.get("opportunity_owner") or doc.owner
	if user == owner_user or user == doc.owner:
		frappe.throw(frappe._("{0} is the owner").format(_uname(user)))
	_set_credit(name, user, credit)
	frappe.share.add_docshare("Opportunity", name, user, read=1, write=frappe.utils.cint(write), share=frappe.utils.cint(share),
							  notify=0, flags={"ignore_share_permission": True})
	try:
		from renewal_module import access
		access.propagate_share("Opportunity", name, user, write=write, share=share)
	except Exception:
		frappe.log_error(frappe.get_traceback(), "Failed to propagate share for Opportunity " + str(name))
	can = ["Read"] + (["Edit"] if frappe.utils.cint(write) else []) + (["Share"] if frappe.utils.cint(share) else [])
	doc.add_comment("Info", frappe._("Shared with {0} · {1} · {2}% credit").format(_uname(user), ", ".join(can), flt(credit)))
	return get_opportunity_shares(name)


@frappe.whitelist()
def unshare_opportunity(name, user):
	"""× on a chip: stop sharing; their Sales Team % goes back to the owner."""
	doc = _opp_for(name, "write")
	_set_credit(name, user, 0)
	try:
		frappe.share.remove("Opportunity", name, user)
	except Exception:
		frappe.db.delete("DocShare", {"share_doctype": "Opportunity", "share_name": name, "user": user})
	try:
		from renewal_module import access
		access.propagate_unshare("Opportunity", name, user)
	except Exception:
		pass
	doc.add_comment("Info", frappe._("Stopped sharing with {0}").format(_uname(user)))
	return get_opportunity_shares(name)



def _team_meta():
	meta = frappe.get_meta("Team")
	lead = meta.get_field("siq_lead") or next((df for df in meta.fields if (df.label or "").strip().lower() == "team lead"), None)
	follow = meta.get_field("siq_follow_reporting_line") or next((df for df in meta.fields if "follow" in (df.label or "").lower()), None)
	members = meta.get_field("team_members") or next((df for df in meta.fields if df.fieldtype == "Table" and "member" in (df.label or "").lower()), None)
	return meta, lead, follow, members


def _person_name(doctype, value):
	if not value:
		return ""
	if doctype == "Employee":
		return frappe.db.get_value("Employee", value, "employee_name") or value
	if doctype == "User":
		return frappe.db.get_value("User", value, "full_name") or value
	return value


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
	"""Team & Access card: reports to, sales team, customer teams and brands for one opportunity."""
	from renewal_module import access
	doc = _opp_for(name, "read")

	owner_user = doc.get("opportunity_owner") or doc.owner
	chain = [frappe.db.get_value("Employee", e, "employee_name") or e
			 for e in access.boss_chain(access.employee_of(owner_user))]

	# Owner's team(s) - show only member team(s), omitting hierarchical parent/ancestor teams
	owner_emp = access.employee_of(owner_user)
	owner_teams_map = access.user_teams(owner_user, owner_emp) if owner_user else {}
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
			"is_subteam": bool(t_doc and t_doc.parent_team)
		})
	owner_teams.sort(key=lambda x: (0 if x["is_subteam"] else 1, x["label"]))

	sales, tf = [], _sales_team_field()
	if tf:
		for r in _team_rows(name, tf):
			sales.append({"name": frappe.db.get_value("Sales Person", r.sales_person, "sales_person_name") or r.sales_person,
						  "pct": flt(r.allocated_percentage)})

	cust_teams = []
	if doc.opportunity_from == "Customer" and doc.party_name:
		ctf = access.teams_field("Customer")
		if ctf:
			cust_teams = frappe.get_all("SaleIQ Record Team", filters={"parenttype": "Customer", "parent": doc.party_name,
																		 "parentfield": ctf}, pluck="team")

	tbl, bf = access.brand_table("Opportunity")
	brands = sorted({r.get(bf) for r in doc.get(tbl) if r.get(bf)}) if tbl else []
	head_df = next((df for df in frappe.get_meta("Brand").fields if df.fieldtype == "Link" and df.options in ("User", "Employee")
					and any(w in (df.label or "").lower() for w in ("head", "manager", "owner"))), None)
	brand_rows = [{"brand": b, "head": _person_name(head_df.options, frappe.db.get_value("Brand", b, head_df.fieldname)) if head_df else ""}
				  for b in brands]

	return {
		"reports_to": chain,
		"sales_team": sales,
		"owner_teams": owner_teams,
		"customer_teams": cust_teams,
		"brands": brand_rows,
	}


@frappe.whitelist()
def get_who_can_see(name):
	"""Footer: everyone who can open this opportunity, and why.
	When Private, strictly limits to the owner, their management hierarchy (reports-to chain),
	any directly shared users, and System Managers."""
	from renewal_module import access
	doc = _opp_for(name, "read")
	vis = (doc.get("siq_visibility") or "Private").strip()

	owner_user = doc.get("opportunity_owner") or doc.owner or ""
	owner_name = _uname(owner_user)

	out = []
	seen = set()

	# 1. Owner
	if owner_user and frappe.db.get_value("User", owner_user, "enabled"):
		out.append({
			"user": owner_user,
			"name": owner_name,
			"why": "Own record",
			"detail": "Opportunity Owner",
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
		tf = access.teams_field("Opportunity")
		team_rows = frappe.get_all("SaleIQ Record Team", filters={"parenttype": "Opportunity", "parent": name, "parentfield": tf},
								   fields=["team", "read", "write", "share"]) if tf else []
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
			all_users = frappe.get_all("User", filters={"enabled": 1, "user_type": "System User",
														"name": ["not in", ["Administrator", "Guest"]]},
									   fields=["name", "full_name"])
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
	shares = frappe.get_all("DocShare", filters={"share_doctype": "Opportunity", "share_name": name, "read": 1},
							fields=["user", "write", "share"])
	for s in shares:
		if s.user and s.user not in seen and frappe.db.get_value("User", s.user, "enabled"):
			u_name = _uname(s.user)
			can_list = ["View"]
			if s.write: can_list.append("Edit")
			if s.share: can_list.append("Share")
			out.append({
				"user": s.user,
				"name": u_name,
				"why": "Global or shared",
				"detail": "Shared with them directly",
				"can": ", ".join(can_list),
			})
			seen.add(s.user)

	# 5. If Global visibility: include everyone whose role allows Opportunity
	if vis == "Global":
		all_users = frappe.get_all("User", filters={"enabled": 1, "user_type": "System User",
													"name": ["not in", ["Administrator", "Guest"]]},
								   fields=["name", "full_name"])
		for u in all_users:
			if u.name in seen:
				continue
			level, ticks, roles = access.role_access(u.name, "Opportunity")
			if level != "None":
				out.append({
					"user": u.name,
					"name": u.full_name or u.name,
					"why": "Global or shared",
					"detail": "Record is Global",
					"can": ", ".join([a for a in ["View", "Edit", "Share", "Delete"]
									 if a == "View" or (a == "Edit" and ticks.get("write"))
									 or (a == "Share" and ticks.get("share"))]) or "View",
				})
				seen.add(u.name)

	# 6. System Managers (Admins)
	sys_managers = frappe.get_all("Has Role", filters={"role": "System Manager", "parenttype": "User"}, pluck="parent")
	for sm in sys_managers:
		if sm not in ("Administrator", "Guest") and sm not in seen:
			if frappe.db.get_value("User", sm, "enabled"):
				sm_name = _uname(sm)
				out.append({
					"user": sm,
					"name": sm_name,
					"why": "System Manager",
					"detail": "System Managers see every record",
					"can": "View, Edit, Delete, Share",
				})
				seen.add(sm)

	order = {"Own record": 0, "Their people": 1, "Team": 2, "Global or shared": 3, "System Manager": 4}
	out.sort(key=lambda x: (order.get(x["why"], 9), x["name"]))
	return {"count": len(out), "people": out}


@frappe.whitelist()
def save_opportunity_contacts(name, contacts):
	"""
	Saves selected contacts to Opportunity's contact_list child table,
	sets the primary contact (poc=1), and updates opportunity contact fields.
	"""
	if not name:
		frappe.throw(frappe._("Opportunity name is required"))

	if isinstance(contacts, str):
		import json
		try:
			contacts = json.loads(contacts)
		except Exception:
			contacts = []

	doc = _opp_for(name, "write")
	doc.set("contact_list", [])

	primary_name = None
	primary_email = ""
	primary_phone = ""
	primary_full_name = ""

	for idx, c in enumerate(contacts):
		c_user_name = c.get("user_name") or c.get("docname") or c.get("name") or ""
		if not c_user_name:
			continue
		is_poc = cint(c.get("poc")) or (1 if c.get("is_primary") else 0)
		email = c.get("email_id") or c.get("email") or ""
		phone = c.get("mobile_no") or c.get("phone") or ""
		designation = c.get("designation") or c.get("role") or ""
		full_name = c.get("full_name") or c_user_name

		doc.append("contact_list", {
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
			primary_full_name = full_name

	if not primary_name and doc.get("contact_list"):
		doc.contact_list[0].poc = 1
		primary_name = doc.contact_list[0].user_name
		primary_email = doc.contact_list[0].email_id or ""
		primary_phone = doc.contact_list[0].mobile_no or ""
		primary_full_name = primary_name

	if primary_name:
		doc.contact_person = primary_name
		doc.contact_email = primary_email
		doc.contact_mobile = primary_phone
		if hasattr(doc, "contact_display"):
			doc.contact_display = primary_full_name
	else:
		doc.contact_person = ""
		doc.contact_email = ""
		doc.contact_mobile = ""
		if hasattr(doc, "contact_display"):
			doc.contact_display = ""

	doc.save(ignore_permissions=True)
	frappe.db.commit()

	return get_opportunity_detail(name)


@frappe.whitelist()
def get_customer_available_contacts(customer_name, party_type="Customer"):
	"""
	Returns all contacts linked to the Customer/Lead via Dynamic Link.
	"""
	if not customer_name:
		return []

	doctype = party_type or "Customer"
	contact_links = frappe.get_all(
		"Dynamic Link",
		filters={"link_doctype": doctype, "link_name": customer_name, "parenttype": "Contact"},
		fields=["parent"],
	)
	if not contact_links and doctype != "Customer":
		contact_links = frappe.get_all(
			"Dynamic Link",
			filters={"link_doctype": "Customer", "link_name": customer_name, "parenttype": "Contact"},
			fields=["parent"],
		)
	if not contact_links:
		return []

	c_names = [cl.parent for cl in contact_links]
	c_rows = frappe.get_all(
		"Contact",
		filters={"name": ["in", c_names]},
		fields=["name", "first_name", "last_name", "email_id", "phone", "mobile_no", "designation"],
		limit_page_length=100,
	)

	out = []
	for cr in c_rows:
		full = f"{cr.first_name or ''} {cr.last_name or ''}".strip() or cr.name
		out.append({
			"name": cr.name,
			"docname": cr.name,
			"full_name": full,
			"email": cr.email_id or "",
			"phone": cr.mobile_no or cr.phone or "",
			"designation": cr.designation or "",
		})
	return out


@frappe.whitelist()
def create_customer_contact(customer_name, first_name, last_name=None, designation=None, email=None, phone=None, party_type="Customer"):
	"""
	Creates a new Contact linked to Customer/Lead and returns it.
	"""
	if not customer_name:
		frappe.throw(frappe._("Customer or party is required"))
	if not first_name:
		frappe.throw(frappe._("First name is required"))

	doctype = party_type or "Customer"
	doc = frappe.get_doc({
		"doctype": "Contact",
		"first_name": first_name.strip(),
		"last_name": (last_name or "").strip(),
		"designation": (designation or "").strip(),
		"status": "Open",
		"email_ids": [{"email_id": email.strip(), "is_primary": 1}] if email and email.strip() else [],
		"phone_nos": [{"phone": phone.strip(), "is_primary_mobile_no": 1}] if phone and phone.strip() else [],
		"links": [{"link_doctype": doctype, "link_name": customer_name.strip()}],
	})
	doc.status = "Open"
	doc.insert(ignore_permissions=True)
	frappe.db.set_value("Contact", doc.name, "status", "Open", update_modified=False)
	full = f"{doc.first_name or ''} {doc.last_name or ''}".strip() or doc.name

	return {
		"name": doc.name,
		"docname": doc.name,
		"full_name": full,
		"email": email or "",
		"phone": phone or "",
		"designation": designation or "",
	}


@frappe.whitelist()
def save_opportunity_address(name, slot, address_name=None):
	"""
	Saves Billing or Shipping address to Opportunity customer_address.
	slot: 'billing', 'shipping', or 'company'.
	"""
	if not name:
		frappe.throw(frappe._("Opportunity name is required"))

	doc = _opp_for(name, "write")
	address_name = (address_name or "").strip()
	from frappe.contacts.doctype.address.address import get_address_display

	if slot in ("billing", "shipping", "customer"):
		doc.customer_address = address_name
		if address_name and frappe.db.exists("Address", address_name):
			addr_doc = frappe.get_doc("Address", address_name)
			doc.address_display = get_address_display(addr_doc.as_dict())
		else:
			doc.address_display = ""

	doc.save(ignore_permissions=True)
	frappe.db.commit()

	return {
		"status": "success",
		"doc": get_opportunity_detail(name),
	}


@frappe.whitelist()
def get_party_addresses(doctype, name):
	"""Returns linked addresses for Customer, Lead or Company."""
	if not doctype or not name:
		return []
	addr_links = frappe.get_all(
		"Dynamic Link",
		filters={"link_doctype": doctype, "link_name": name, "parenttype": "Address"},
		fields=["parent"],
	)
	if not addr_links:
		return []
	a_names = [al.parent for al in addr_links]
	a_rows = frappe.get_all(
		"Address",
		filters={"name": ["in", a_names]},
		fields=["name", "address_title", "address_type", "address_line1", "address_line2", "city", "state", "pincode", "country", "gstin", "is_primary_address", "is_shipping_address"],
		limit_page_length=50,
	)
	out = []
	for ar in a_rows:
		lines = [ar.address_line1, ar.address_line2, ar.city, ar.state, ar.pincode, ar.country]
		display = ", ".join([str(l).strip() for l in lines if l and str(l).strip()])
		out.append({
			"name": ar.name,
			"title": ar.address_title or ar.name,
			"type": ar.address_type or "Address",
			"line1": ar.address_line1 or "",
			"line2": ar.address_line2 or "",
			"city": ar.city or "",
			"state": ar.state or "",
			"pincode": ar.pincode or "",
			"country": ar.country or "",
			"display": display,
			"gstin": ar.gstin or "",
			"is_primary": bool(ar.is_primary_address),
			"is_shipping": bool(ar.is_shipping_address),
		})
	return out
