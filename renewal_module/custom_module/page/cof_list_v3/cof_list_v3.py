import json
import re
import calendar
from datetime import date, timedelta
import frappe
from frappe import _
from frappe.utils import add_days, cint, flt, getdate, nowdate, rounded
from renewal_module import access
from renewal_module.custom_module.page.opp_list_v3.opp_list_v3 import (
	_add_contact_to_description,
	_resolve_call_contact,
	get_contact_full_names,
	build_customer_search_or_filters,
	get_customer_filter_meta_map,
)
from renewal_module.custom_module.page.orc_list_v3.orc_list_v3 import match_orc_items

VALID_SORT_FIELDS = {
	"id": "name",
	"name": "name",
	"cust": "customer_name",
	"customer": "customer",
	"customer_name": "customer_name",
	"stage": "workflow_state",
	"workflow_state": "workflow_state",
	"status": "status",
	"value": "grand_total",
	"grand_total": "grand_total",
	"close": "creation",
	"creation": "creation",
	"modified": "modified",
	"owner": "sales_person",
	"sales_person": "sales_person",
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
	"not descendants of",
}

OP_ALIAS_MAP = {
	"equals": "=",
	"not equals": "!=",
	"like": "like",
	"not like": "not like",
	"in": "in",
	"not in": "not in",
	"is": "is",
	"is not": "!=",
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
}


def get_base_fiscal_year_start():
	"""
	Determines the base start year for fiscal calculations.
	First checks system's COF naming series / Property Setter configuration
	to reflect the active business fiscal year (e.g. COF.2526 -> 2025).
	Falls back to calendar date (April 1 to March 31 cycle).
	"""
	try:
		ns = frappe.db.get_value("Property Setter", {"doc_type": "Customer Order Form", "field_name": "naming_series", "property": "default"}, "value")
		if ns:
			m = re.search(r"(\d{2})(\d{2})", ns)
			if m:
				y1 = int(m.group(1))
				y2 = int(m.group(2))
				if y2 == (y1 + 1) % 100:
					return 2000 + y1
	except Exception:
		pass

	try:
		latest_series = frappe.db.sql("SELECT name FROM `tabSeries` WHERE name LIKE 'COF%' ORDER BY name DESC", as_dict=True)
		for s in latest_series:
			m = re.search(r"COF(\d{2})(\d{2})", s.name)
			if m:
				y1 = int(m.group(1))
				y2 = int(m.group(2))
				if y2 == (y1 + 1) % 100:
					return 2000 + y1
	except Exception:
		pass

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
	target_fy = total_q // 4
	target_q = (total_q % 4) + 1

	if target_q == 1:
		return date(target_fy, 4, 1), date(target_fy, 6, 30)
	elif target_q == 2:
		return date(target_fy, 7, 1), date(target_fy, 9, 30)
	elif target_q == 3:
		return date(target_fy, 10, 1), date(target_fy, 12, 31)
	else:
		return date(target_fy + 1, 1, 1), date(target_fy + 1, 3, 31)


def parse_timespan_range(ts_value):
	ts = (ts_value or "").strip().lower()
	today = getdate(nowdate())

	if ts == "today":
		return today, today
	elif ts == "yesterday":
		y = today - timedelta(days=1)
		return y, y
	elif ts == "tomorrow":
		t = today + timedelta(days=1)
		return t, t
	elif ts in ("this week", "current week"):
		start = today - timedelta(days=today.weekday())
		end = start + timedelta(days=6)
		return start, end
	elif ts == "last week":
		start = today - timedelta(days=today.weekday() + 7)
		end = start + timedelta(days=6)
		return start, end
	elif ts == "next week":
		start = today - timedelta(days=today.weekday() - 7)
		end = start + timedelta(days=6)
		return start, end
	elif ts in ("this month", "current month"):
		start = today.replace(day=1)
		_, last_day = calendar.monthrange(today.year, today.month)
		end = today.replace(day=last_day)
		return start, end
	elif ts == "last month":
		first_this = today.replace(day=1)
		last_prev = first_this - timedelta(days=1)
		start = last_prev.replace(day=1)
		return start, last_prev
	elif ts == "next month":
		_, last_day = calendar.monthrange(today.year, today.month)
		first_next = today.replace(day=last_day) + timedelta(days=1)
		_, last_next = calendar.monthrange(first_next.year, first_next.month)
		end = first_next.replace(day=last_next)
		return first_next, end
	elif ts in ("this quarter", "current quarter"):
		return get_fiscal_quarter_dates(today, offset_quarters=0)
	elif ts in ("last quarter", "previous quarter"):
		return get_fiscal_quarter_dates(today, offset_quarters=-1)
	elif ts == "next quarter":
		return get_fiscal_quarter_dates(today, offset_quarters=1)
	elif ts in ("this fiscal year", "this year", "current year", "current fiscal year"):
		fy_start_year = get_base_fiscal_year_start()
		return date(fy_start_year, 4, 1), date(fy_start_year + 1, 3, 31)
	elif ts in ("last fiscal year", "last year", "previous year", "previous fiscal year"):
		fy_start_year = get_base_fiscal_year_start() - 1
		return date(fy_start_year, 4, 1), date(fy_start_year + 1, 3, 31)
	elif ts in ("next fiscal year", "next year"):
		fy_start_year = get_base_fiscal_year_start() + 1
		return date(fy_start_year, 4, 1), date(fy_start_year + 1, 3, 31)
	elif ts in ("this calendar year", "current calendar year"):
		return date(today.year, 1, 1), date(today.year, 12, 31)
	elif ts in ("last calendar year", "previous calendar year"):
		return date(today.year - 1, 1, 1), date(today.year - 1, 12, 31)
	elif ts in ("next calendar year",):
		return date(today.year + 1, 1, 1), date(today.year + 1, 12, 31)
	elif ts in ("this calendar quarter", "current calendar quarter"):
		cq = (today.month - 1) // 3 + 1
		sm = (cq - 1) * 3 + 1
		em = cq * 3
		_, last_d = calendar.monthrange(today.year, em)
		return date(today.year, sm, 1), date(today.year, em, last_d)
	elif ts in ("last calendar quarter", "previous calendar quarter"):
		total_q = today.year * 4 + ((today.month - 1) // 3) - 1
		ty = total_q // 4
		tq = (total_q % 4) + 1
		sm = (tq - 1) * 3 + 1
		em = tq * 3
		_, last_d = calendar.monthrange(ty, em)
		return date(ty, sm, 1), date(ty, em, last_d)
	elif ts in ("next calendar quarter",):
		total_q = today.year * 4 + ((today.month - 1) // 3) + 1
		ty = total_q // 4
		tq = (total_q % 4) + 1
		sm = (tq - 1) * 3 + 1
		em = tq * 3
		_, last_d = calendar.monthrange(ty, em)
		return date(ty, sm, 1), date(ty, em, last_d)

	m = re.match(r"last\s+(\d+)\s+days?", ts)
	if m:
		days = int(m.group(1))
		return today - timedelta(days=days), today

	m = re.match(r"next\s+(\d+)\s+days?", ts)
	if m:
		days = int(m.group(1))
		return today, today + timedelta(days=days)

	return today, today


SALES_RESTRICTED_COF_ROLES = {"Sales User", "Sales Manager"}


def _get_cof_role_policy(user):
	"""Return Customer Order Form permission policy based on Role Permission Manager.

	Keeps the strict Team / Hierarchy / Private restrictions for pure Sales User / Sales Manager
	accounts, while allowing other roles configured in Role Permission Manager (e.g. Accounts User,
	Accounts Manager, Renewal Support) to follow DocPerm / Custom DocPerm.
	"""
	if not user or user == "Guest":
		return "block", []

	roles = set(frappe.get_roles(user))
	if user == "Administrator" or "System Manager" in roles:
		return "bypass", []

	table = "Custom DocPerm" if frappe.db.exists("Custom DocPerm", {"parent": "Customer Order Form"}) else "DocPerm"
	all_rows = frappe.get_all(
		table,
		filters={"parent": "Customer Order Form", "permlevel": 0, "read": 1},
		fields=["role", "if_owner", "read", "write", "create", "delete", "submit", "cancel", "share", "print", "email", "export", "import", "report"],
		limit_page_length=0,
	)
	matched = [r for r in all_rows if r.role in roles]
	if not matched:
		return "block", []

	non_sales = [r for r in matched if r.role not in SALES_RESTRICTED_COF_ROLES]
	if non_sales:
		if any(not cint(r.if_owner) for r in non_sales):
			return "role_all", non_sales
		return "role_own", non_sales

	return "sales_restricted", matched


def _is_cof_owner_or_assigned(doc, user):
	"""Return True if user owns or is assigned to the Customer Order Form."""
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


def get_user_cof_permission(user):
	"""
	Returns the permission filter query for the specified user with fast Redis/local caching.
	  - Administrator / System Manager: full access ("").
	  - Non-Sales roles with COF Read permission (if_owner = 0): full access per Role Permission Manager.
	  - Non-Sales roles with COF Read permission (if_owner = 1): restricted to own/assigned records.
	  - Pure Sales User / Sales Manager: strictly enforces Own, Hierarchy (reports_to), Team, Global, and DocShare.
	  - Users with no COF Read role: blocked ("1=0").
	"""
	if not user or user == "Administrator":
		return ""

	cache_key = f"cof_list_v3_perm_v2_{user}"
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

	mode, _role_rows = _get_cof_role_policy(user)
	t = "`tabCustomer Order Form`"
	esc = frappe.db.escape

	if mode == "bypass" or mode == "role_all":
		cond = ""
	elif mode == "block":
		cond = "1=0"
	elif mode == "role_own":
		user_json = "%" + frappe.as_json(user) + "%"
		cond = f"({t}.owner = {esc(user)} OR {t}._assign like {esc(user_json)})"
	else:
		from renewal_module import access

		emp = access.employee_of(user)
		user_json = "%" + frappe.as_json(user) + "%"
		ors = [
			# 1. Own record (owner, assigned to, or sales person)
			f"{t}.owner = {esc(user)}",
			f"{t}._assign like {esc(user_json)}",
		]

		sp_name = frappe.db.get_value("Sales Person", {"employee": emp}, "name") if emp else None
		if sp_name:
			ors.append(f"(ifnull({t}.sales_person, '') = {esc(sp_name)} OR ifnull({t}.custom_sales_person, '') = {esc(sp_name)})")

		# 2. Subordinates in employee hierarchy (people reporting to this user directly or indirectly)
		below_users = []
		below_sp = []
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
			below_users = out
			if below_users:
				sub_emps = frappe.get_all("Employee", filters={"user_id": ["in", below_users]}, fields=["name"])
				if sub_emps:
					below_sp = frappe.get_all("Sales Person", filters={"employee": ["in", [r.name for r in sub_emps]]}, pluck="name")

		if below_users:
			below_sql = ", ".join(esc(u) for u in below_users)
			sub_cond = [f"{t}.owner in ({below_sql})"]
			if below_sp:
				below_sp_sql = ", ".join(esc(s) for s in below_sp)
				sub_cond.append(f"ifnull({t}.sales_person, '') in ({below_sp_sql})")
				sub_cond.append(f"ifnull({t}.custom_sales_person, '') in ({below_sp_sql})")
			ors.append("(" + " OR ".join(sub_cond) + ")")

		# 3. Team visibility (members of the teams assigned to this customer order form)
		teams = list(access.user_teams(user, emp).keys()) if emp else []
		if teams:
			teams_sql = ", ".join(esc(x) for x in teams)
			ors.append(
				f"(ifnull({t}.siq_visibility, 'Private') = 'Team' and exists ("
				f"select 1 from `tabSaleIQ Record Team` srt where srt.parent = {t}.name"
				f" and srt.parenttype = 'Customer Order Form' and srt.team in ({teams_sql})))"
			)

		# 4. Global visibility
		ors.append(f"ifnull({t}.siq_visibility, 'Private') = 'Global'")

		# 5. Explicit shares (DocShare)
		ors.append(
			f"{t}.name in (select ds.share_name from `tabDocShare` ds "
			f"where ds.share_doctype = 'Customer Order Form' and ds.`read` = 1 "
			f"and (ds.user = {esc(user)} or ds.everyone = 1))"
		)

		cond = "(" + " OR ".join(ors) + ")"

	try:
		frappe.cache().set_value(cache_key, cond, expires_in_sec=180)
	except Exception:
		pass

	setattr(frappe.local, cache_key, cond)
	return cond


def has_cof_permission(doc, ptype="read", user=None, visited=None):
	"""
	Verifies permissions for a Customer Order Form record in cof-list-v3:
	  1. Administrator or System Manager
	  2. Non-Sales roles in Role Permission Manager (if_owner & permission ticks)
	  3. For Sales User / Sales Manager: ownership, assignment, hierarchy, team, global, DocShare, linked Quotation
	"""
	if not doc:
		return False
	if isinstance(doc, (str, int)):
		doc = frappe.get_doc("Customer Order Form", doc)
	if visited is None:
		visited = set()
	key = ("Customer Order Form", doc.name)
	if key in visited:
		return False
	visited.add(key)
	user = user or frappe.session.user
	if not user or user == "Guest":
		return False

	mode, role_rows = _get_cof_role_policy(user)
	if mode == "bypass":
		return True
	if mode == "block":
		return False

	ptype = (ptype or "read").lower()
	ptype_col = ptype if ptype in ("read", "write", "create", "delete", "submit", "cancel", "share", "print", "email", "export", "import", "report") else "read"
	is_owner = _is_cof_owner_or_assigned(doc, user)

	if mode in ("role_all", "role_own"):
		if any(cint(r.get(ptype_col)) and (not cint(r.if_owner) or is_owner) for r in role_rows):
			return True
		# If user does not also have Sales User/Sales Manager role, enforce Role Permission Manager + DocShare strictly
		if not (SALES_RESTRICTED_COF_ROLES & set(frappe.get_roles(user))):
			share_field = ptype if ptype in ("read", "write", "share") else "read"
			if frappe.db.exists("DocShare", {"share_doctype": "Customer Order Form", "share_name": doc.name, "user": user, share_field: 1}):
				return True
			return False

	# Sales User / Sales Manager strict visibility rules
	if is_owner:
		return True

	from renewal_module import access

	# 2. Hierarchy and Sales Person check
	owner = doc.get("owner") or ""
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
		tf = access.teams_field("Customer Order Form")
		team_rows = frappe.get_all(
			"SaleIQ Record Team",
			filters={"parenttype": "Customer Order Form", "parent": doc.name, "parentfield": tf or "siq_teams"},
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
						if frappe.utils.cint(tr.get("read", 1)):
							return True
					elif ptype == "write":
						if frappe.utils.cint(tr.get("write", 0)):
							return True
					elif ptype == "share":
						if frappe.utils.cint(tr.get("share", 0)):
							return True

	# 4. Global visibility: if user's role allows Customer Order Form
	if vis == "Global" and ptype in ("read", "print", "email", "report"):
		level, ticks, roles = access.role_access(user, "Customer Order Form")
		if level != "None":
			return True

	# 5. Shared directly with user via DocShare
	share_field = ptype if ptype in ("read", "write", "share") else "read"
	if frappe.db.exists("DocShare", {"share_doctype": "Customer Order Form", "share_name": doc.name, "user": user, share_field: 1}):
		return True

	# 6. Access via linked Quotation
	if doc.get("quotation_id"):
		try:
			from renewal_module.custom_module.page.quote_list_v3.quote_list_v3 import has_quotation_permission
			if ("Quotation", doc.quotation_id) not in visited:
				if has_quotation_permission(doc.quotation_id, ptype, user=user, visited=visited):
					return True
		except Exception:
			pass

	return False


@frappe.whitelist()
def search_cof_ids(txt=""):
	"""
	Search Customer Order Forms by ID, customer name, customer, quotation ID, or owner
	respecting the user's SaleIQ COF permissions.
	"""
	if not frappe.has_permission("Customer Order Form", "read"):
		frappe.throw(frappe._("Not permitted to view Customer Order Forms"), frappe.PermissionError)

	current_user = frappe.session.user
	user_match_cond = get_user_cof_permission(current_user)
	conditions = ["`tabCustomer Order Form`.`docstatus` < 2"]
	params = {}

	if user_match_cond:
		conditions.append(user_match_cond)

	q_trim = (txt or "").strip()
	if q_trim:
		conditions.append(
			"(`tabCustomer Order Form`.`name` LIKE %(q)s OR `tabCustomer Order Form`.`customer_name` LIKE %(q)s OR `tabCustomer Order Form`.`customer` LIKE %(q)s OR IFNULL(`tabCustomer Order Form`.`quotation_id`, '') LIKE %(q)s OR IFNULL(`tabCustomer Order Form`.`title`, '') LIKE %(q)s OR `tabCustomer Order Form`.`owner` LIKE %(q)s)"
		)
		params["q"] = f"%{q_trim}%"

	where_clause = " AND ".join(conditions)
	query = f"""
		SELECT `tabCustomer Order Form`.`name`,
		       IFNULL(`tabCustomer Order Form`.`customer_name`, `tabCustomer Order Form`.`customer`) AS customer_name,
		       `tabCustomer Order Form`.`customer`,
		       `tabCustomer Order Form`.`quotation_id`,
		       `tabCustomer Order Form`.`workflow_state`,
		       `tabCustomer Order Form`.`creation`,
		       `tabCustomer Order Form`.`owner`,
		       IFNULL(u.full_name, `tabCustomer Order Form`.`owner`) AS owner_name
		FROM `tabCustomer Order Form`
		LEFT JOIN `tabUser` u ON u.name = `tabCustomer Order Form`.`owner`
		WHERE {where_clause}
		ORDER BY `tabCustomer Order Form`.`modified` DESC
		LIMIT 50
	"""
	rows = frappe.db.sql(query, params, as_dict=True)
	return rows


def _build_in_condition(col_expr, op, val, param_key, params):
	"""Build SQL IN / NOT IN clause handling NULL/empty values safely."""
	raw_vals = list(val) if isinstance(val, (list, tuple)) else [x.strip() for x in str(val).split(",") if x.strip()]
	non_null_vals = [x for x in raw_vals if x is not None and x != ""]
	has_null = any(x is None or x == "" for x in raw_vals)
	if op == "in":
		parts = []
		if non_null_vals:
			parts.append(f"{col_expr} IN %({param_key})s")
			params[param_key] = tuple(non_null_vals)
		if has_null:
			parts.append(f"({col_expr} IS NULL OR {col_expr} = '')")
		return f"({' OR '.join(parts)})" if parts else None

	parts = []
	if non_null_vals:
		parts.append(f"{col_expr} NOT IN %({param_key})s")
		params[param_key] = tuple(non_null_vals)
	if has_null:
		parts.append(f"({col_expr} IS NOT NULL AND {col_expr} != '')")
	return f"({' AND '.join(parts)})" if parts else None


@frappe.whitelist()
def get_cof_list_data(
	sort="modified",
	dir="desc",
	page=1,
	per=20,
	stage="All",
	ids=None,
	custs=None,
	adv_filters=None,
):
	"""
	Returns COF list records, pagination, KPIs, filter counts, and options
	for the cof-list-v3 page.
	"""
	if not frappe.has_permission("Customer Order Form", "read"):
		frappe.throw(_("Not permitted to view Customer Order Forms"), frappe.PermissionError)

	# 1. Normalize sorting & pagination
	sort_key = str(sort or "modified").strip().lower()
	db_sort_field = VALID_SORT_FIELDS.get(sort_key, "modified")
	sort_dir = "asc" if str(dir or "").strip().lower() == "asc" else "desc"

	page = max(1, cint(page or 1))
	per = max(1, min(100, cint(per or 20)))
	offset = (page - 1) * per

	# 2. Parse array/json filters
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

	if isinstance(adv_filters, str):
		try:
			adv_filters = json.loads(adv_filters)
		except Exception:
			adv_filters = []
	adv_filters = adv_filters or []

	# 3. Base conditions
	perm_clause = get_user_cof_permission(frappe.session.user)

	conditions = ["`tabCustomer Order Form`.`docstatus` < 2"]
	params = {}

	if perm_clause and perm_clause.strip():
		conditions.append(f"({perm_clause})")

	# IDs filter
	if ids:
		placeholders = [f"%(id_{i})s" for i in range(len(ids))]
		conditions.append(f"`tabCustomer Order Form`.`name` IN ({', '.join(placeholders)})")
		for i, v in enumerate(ids):
			params[f"id_{i}"] = v

	# Customers filter
	if custs:
		placeholders = [f"%(cust_{i})s" for i in range(len(custs))]
		conditions.append(
			f"(IFNULL(`tabCustomer Order Form`.`customer_name`, `tabCustomer Order Form`.`customer`) IN ({', '.join(placeholders)})"
			f" OR `tabCustomer Order Form`.`customer` IN ({', '.join(placeholders)}))"
		)
		for i, v in enumerate(custs):
			params[f"cust_{i}"] = v

	# Advanced filters validation & generation
	meta = frappe.get_meta("Customer Order Form")
	valid_parent_fields = {f.fieldname for f in meta.fields} | {"name", "owner", "creation", "modified", "modified_by", "docstatus"}
	child_tables = {f.options: f.fieldname for f in meta.fields if f.fieldtype == "Table" and f.options}

	margin_conditions = []
	payment_conditions = []

	def parse_adv_param(val):
		if not val:
			return []
		if isinstance(val, (list, tuple)):
			return list(val)
		try:
			p = json.loads(val)
			return p if isinstance(p, list) else [p]
		except Exception:
			return []

	raw_adv = parse_adv_param(adv_filters)

	today_d = getdate(nowdate())
	month_start = today_d.replace(day=1)
	has_user_filters = bool(ids or custs or raw_adv)
	if not has_user_filters:
		kpi_context = "this_month"
		kpi_context_label = f"This Month · {month_start.strftime('%b %Y')}"
	else:
		kpi_context = "filtered"
		kpi_context_label = "Filtered"

	for idx, af in enumerate(raw_adv):
		# Support both dict and array formats:
		if isinstance(af, dict):
			dt = str(af.get("doctype") or "Customer Order Form").strip()
			fn = str(af.get("fieldname") or af.get("f") or "").strip()
			op_raw = str(af.get("op") or "=").strip().lower()
			val = af.get("val") if af.get("val") is not None else af.get("v")
		elif isinstance(af, (list, tuple)) and len(af) >= 3:
			if len(af) >= 4:
				dt = str(af[0] or "Customer Order Form").strip()
				fn = str(af[1]).strip()
				op_raw = str(af[2]).strip().lower()
				val = af[3]
			elif ":" in str(af[0]):
				parts = str(af[0]).split(":", 1)
				dt, fn = parts[0].strip(), parts[1].strip()
				op_raw = str(af[1]).strip().lower()
				val = af[2]
			else:
				dt = "Customer Order Form"
				fn = str(af[0]).strip()
				op_raw = str(af[1]).strip().lower()
				val = af[2]
		else:
			continue

		if not fn:
			continue

		# Alias normalization
		fn_lower = fn.lower()
		if fn_lower in ("value", "order value", "order_value", "grand total"):
			fn = "grand_total"
		elif fn_lower in ("margin %", "margin", "prob"):
			fn = "margin_percent"
		elif fn_lower in ("payment", "payment status", "payment_status"):
			fn = "payment_status"
		elif fn_lower in ("workflow", "stage"):
			fn = "workflow_state"
		elif fn_lower in ("sales person", "sales_person", "owner"):
			fn = "sales_person"
		elif fn_lower in ("raised on", "date", "created on", "creation date"):
			fn = "creation"
		elif fn_lower in ("customer", "customer name", "client"):
			fn = "customer_name"
		elif fn_lower in ("id", "order id", "cof id"):
			fn = "name"

		fn_clean = re.sub(r"[^a-zA-Z0-9_]", "", fn)
		if not fn_clean:
			continue

		op = OP_ALIAS_MAP.get(op_raw, op_raw)
		if op not in VALID_ADV_OPS:
			continue

		# Handle margin_percent separately for calculated prob
		if fn_clean in ("margin_percent", "prob"):
			margin_conditions.append((op, val))
			continue

		# Handle payment_status separately for calculated status
		if fn_clean in ("payment_status", "payment"):
			payment_conditions.append((op, val))
			continue

		param_key = f"adv_{idx}_{fn_clean}"

		if dt == "Customer Order Form" or dt not in child_tables:
			if fn_clean in ("customer_name", "customer"):
				col_expr = "IFNULL(`tabCustomer Order Form`.`customer_name`, `tabCustomer Order Form`.`customer`)"
				if op in ("like", "not like"):
					val_str = str(val).strip()
					if "%" not in val_str:
						val_str = f"%{val_str}%"
					if op == "not like":
						conditions.append(f"({col_expr} NOT LIKE %({param_key})s)")
					else:
						conditions.append(f"({col_expr} LIKE %({param_key})s)")
					params[param_key] = val_str
					continue
				elif op in ("in", "not in"):
					cond = _build_in_condition(col_expr, op, val, param_key, params)
					if cond:
						conditions.append(cond)
					continue
				elif op in ("=", "!="):
					conditions.append(f"({col_expr} {op} %({param_key})s)")
					params[param_key] = str(val).strip()
					continue

			if fn_clean not in valid_parent_fields:
				continue

			field_def = meta.get_field(fn_clean)
			field_type = field_def.fieldtype if field_def else ("Data" if fn_clean == "name" else "Datetime")

			if fn_clean == "sales_person":
				col_expr = "IFNULL(`tabCustomer Order Form`.`sales_person`, IFNULL(`tabCustomer Order Form`.`custom_sales_person`, `tabCustomer Order Form`.`owner`))"
			elif fn_clean == "workflow_state":
				col_expr = "IFNULL(`tabCustomer Order Form`.`workflow_state`, 'Draft')"
			else:
				col_expr = f"`tabCustomer Order Form`.`{fn_clean}`"

			if op == "is":
				val_str = str(val).strip().lower()
				if val_str in ("not set", "null", "empty"):
					conditions.append(f"({col_expr} IS NULL OR {col_expr} = '')")
				else:
					conditions.append(f"({col_expr} IS NOT NULL AND {col_expr} != '')")

			elif op == "fiscal year":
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
					p_from = f"{param_key}_fy_from"
					p_to = f"{param_key}_fy_to"
					conditions.append(f"`tabCustomer Order Form`.`{fn_clean}` BETWEEN %({p_from})s AND %({p_to})s")
					params[p_from] = f"{fy_data['year_start_date']} 00:00:00"
					params[p_to] = f"{fy_data['year_end_date']} 23:59:59"

			elif op == "between":
				if isinstance(val, (list, tuple)) and len(val) >= 2:
					b_start, b_end = val[0], val[1]
				else:
					parts = str(val).split(",")
					b_start = parts[0].strip() if len(parts) > 0 else ""
					b_end = parts[1].strip() if len(parts) > 1 else ""

				if b_start and b_end:
					p_start = f"{param_key}_start"
					p_end = f"{param_key}_end"
					if field_type in ("Date", "Datetime"):
						conditions.append(f"`tabCustomer Order Form`.`{fn_clean}` BETWEEN %({p_start})s AND %({p_end})s")
						params[p_start] = str(b_start)
						params[p_end] = f"{str(b_end)} 23:59:59" if len(str(b_end)) == 10 else str(b_end)
					else:
						conditions.append(f"`tabCustomer Order Form`.`{fn_clean}` BETWEEN %({p_start})s AND %({p_end})s")
						params[p_start] = flt(b_start)
						params[p_end] = flt(b_end)
				elif b_start:
					conditions.append(f"`tabCustomer Order Form`.`{fn_clean}` >= %({param_key}_start)s")
					params[f"{param_key}_start"] = str(b_start) if field_type in ("Date", "Datetime") else flt(b_start)
				elif b_end:
					conditions.append(f"`tabCustomer Order Form`.`{fn_clean}` <= %({param_key}_end)s")
					params[f"{param_key}_end"] = (f"{str(b_end)} 23:59:59" if len(str(b_end)) == 10 else str(b_end)) if field_type in ("Date", "Datetime") else flt(b_end)

			elif op == "timespan":
				start_d, end_d = parse_timespan_range(val)
				p_start = f"{param_key}_start"
				p_end = f"{param_key}_end"
				conditions.append(f"DATE(`tabCustomer Order Form`.`{fn_clean}`) BETWEEN %({p_start})s AND %({p_end})s")
				params[p_start] = str(start_d)
				params[p_end] = str(end_d)

			elif op in ("in", "not in"):
				cond = _build_in_condition(col_expr, op, val, param_key, params)
				if cond:
					conditions.append(cond)

			elif op in ("like", "not like"):
				val_str = str(val).strip()
				if "%" not in val_str:
					val_str = f"%{val_str}%"
				conditions.append(f"{col_expr} {op.upper()} %({param_key})s")
				params[param_key] = val_str

			else:
				if field_type in ("Currency", "Float", "Int", "Percent"):
					conditions.append(f"{col_expr} {op} %({param_key})s")
					params[param_key] = flt(val)
				elif field_type in ("Date", "Datetime"):
					conditions.append(f"DATE({col_expr}) {op} %({param_key})s")
					params[param_key] = str(val)
				else:
					conditions.append(f"{col_expr} {op} %({param_key})s")
					params[param_key] = str(val)
		else:
			# Child table condition (e.g. Customer Order Form Item)
			try:
				cmeta = frappe.get_meta(dt)
				valid_child_fields = {cf.fieldname for cf in cmeta.fields} | {"name", "owner", "creation", "modified"}
				if fn_clean not in valid_child_fields:
					continue
				cfield_def = cmeta.get_field(fn_clean)
				cfield_type = cfield_def.fieldtype if cfield_def else "Data"
				child_tbl = f"`tab{dt}`"
				col_sub = f"{child_tbl}.`{fn_clean}`"
				sub_cond = None

				if op == "is":
					val_str = str(val).strip().lower()
					sub_cond = f"({col_sub} IS NULL OR {col_sub} = '')" if val_str in ("not set", "null", "empty") else f"({col_sub} IS NOT NULL AND {col_sub} != '')"
				elif op in ("like", "not like"):
					val_str = str(val).strip()
					val_str = f"%{val_str}%" if "%" not in val_str else val_str
					sub_cond = f"{col_sub} {op.upper()} %({param_key})s"
					params[param_key] = val_str
				elif op in ("in", "not in"):
					sub_cond = _build_in_condition(col_sub, op, val, param_key, params)
				else:
					if cfield_type in ("Currency", "Float", "Int", "Percent"):
						sub_cond = f"{col_sub} {op} %({param_key})s"
						params[param_key] = flt(val)
					else:
						sub_cond = f"{col_sub} {op} %({param_key})s"
						params[param_key] = str(val)

				if sub_cond:
					conditions.append(f"`tabCustomer Order Form`.`name` IN (SELECT DISTINCT parent FROM {child_tbl} WHERE parenttype = 'Customer Order Form' AND {sub_cond})")
			except Exception:
				continue

	# Base conditions for KPIs and stage breakdown (respecting ids, custs, adv_filters, and permissions)
	kpi_conditions = list(conditions)

	# Stage filter (handles standard workflow states and dynamic KPI card categories)
	stage_val = str(stage or "All").strip()
	if stage_val and stage_val != "All":
		if stage_val == "Waiting For Approval":
			conditions.append("IFNULL(`tabCustomer Order Form`.`workflow_state`, 'Draft') = 'Waiting For Approval'")
		elif stage_val in ("Open Order Value", "SO Pending", "Live Orders"):
			conditions.append("""(IFNULL(`tabCustomer Order Form`.`workflow_state`, '') = 'Approved' OR IFNULL(`tabCustomer Order Form`.`status`, '') = 'Approved')
				AND NOT EXISTS (SELECT 1 FROM `tabSales Order` so WHERE so.cof_id = `tabCustomer Order Form`.`name` AND so.docstatus < 2)""")
		elif stage_val in ("Advance Pending", "Waiting For Payment"):
			conditions.append("IFNULL(`tabCustomer Order Form`.`workflow_state`, '') IN ('Waiting For Payment', 'Approved')")
		elif stage_val in ("In Execution", "Execution"):
			conditions.append("IFNULL(`tabCustomer Order Form`.`workflow_state`, 'Draft') IN ('Pending Sales Order', 'Pending Purchase Order', 'Pending Inward Material', 'Pending Customer Invoice')")
		elif stage_val == "Closed":
			conditions.append("IFNULL(`tabCustomer Order Form`.`workflow_state`, 'Draft') = 'Closed'")
		else:
			conditions.append("IFNULL(`tabCustomer Order Form`.`workflow_state`, 'Draft') = %(stage_val)s")
			params["stage_val"] = stage_val

	where_clause = " AND ".join(conditions)

	# 4. Total matching count
	total_sql = f"SELECT COUNT(*) FROM `tabCustomer Order Form` WHERE {where_clause}"
	total = frappe.db.sql(total_sql, params)[0][0] or 0

	# 5. Fetch rows
	order_by_sql = f"`tabCustomer Order Form`.`{db_sort_field}` {sort_dir.upper()}"
	select_sql = f"""
		SELECT
			`tabCustomer Order Form`.`name`,
			`tabCustomer Order Form`.`customer`,
			`tabCustomer Order Form`.`customer_name`,
			`tabCustomer Order Form`.`workflow_state`,
			`tabCustomer Order Form`.`status`,
			`tabCustomer Order Form`.`grand_total`,
			`tabCustomer Order Form`.`quotation_id`,
			`tabCustomer Order Form`.`customers_purchase_order`,
			`tabCustomer Order Form`.`po_ref_number`,
			`tabCustomer Order Form`.`sales_person`,
			`tabCustomer Order Form`.`custom_sales_person`,
			`tabCustomer Order Form`.`owner`,
			`tabCustomer Order Form`.`creation`,
			`tabCustomer Order Form`.`modified`
		FROM `tabCustomer Order Form`
		WHERE {where_clause}
		ORDER BY {order_by_sql}
		LIMIT {per} OFFSET {offset}
	"""
	raw_rows = frappe.db.sql(select_sql, params, as_dict=True) or []

	# 6. Fetch margin and payment info for these rows
	row_names = [r.name for r in raw_rows]
	margin_map = {}
	if row_names:
		name_placeholders = ", ".join([f"%s"] * len(row_names))
		item_sql = f"""
			SELECT
				parent,
				SUM(IFNULL(amount, 0)) AS total_amount,
				SUM(IFNULL(margin_amount, 0)) AS total_margin
			FROM `tabCustomer Order Form Item`
			WHERE parent IN ({name_placeholders})
			GROUP BY parent
		"""
		item_margins = frappe.db.sql(item_sql, tuple(row_names), as_dict=True) or []
		for im in item_margins:
			tot_amt = flt(im.total_amount)
			tot_margin = flt(im.total_margin)
			if tot_amt > 0:
				margin_map[im.parent] = round((tot_margin / tot_amt) * 100, 1)
			else:
				margin_map[im.parent] = 0.0

	# Fetch sales orders to determine accurate payment status
	so_payment_map = {}
	if row_names:
		name_placeholders = ", ".join([f"%s"] * len(row_names))
		so_sql = f"""
			SELECT
				cof_id,
				SUM(IFNULL(advance_paid, 0)) AS total_adv_paid,
				SUM(IFNULL(grand_total, 0)) AS total_so_amount,
				MAX(IFNULL(billing_status, '')) AS max_billing_status
			FROM `tabSales Order`
			WHERE cof_id IN ({name_placeholders}) AND docstatus < 2
			GROUP BY cof_id
		"""
		so_data = frappe.db.sql(so_sql, tuple(row_names), as_dict=True) or []
		for s in so_data:
			adv = flt(s.total_adv_paid)
			so_amt = flt(s.total_so_amount)
			billing_st = s.max_billing_status or ""
			if (adv >= so_amt and so_amt > 0) or billing_st == "Fully Billed":
				so_payment_map[s.cof_id] = "Fully paid"
			elif adv > 0:
				so_payment_map[s.cof_id] = "Advance received"
			else:
				so_payment_map[s.cof_id] = "Advance pending"

	# Build response rows
	processed_rows = []
	for r in raw_rows:
		cust_name = r.customer_name or r.customer or "Unknown Customer"
		stage_name = r.workflow_state or "Draft"

		# Determine payment status
		if r.name in so_payment_map:
			payment_status = so_payment_map[r.name]
		elif stage_name in ("Closed", "Pending Customer Invoice"):
			payment_status = "Fully paid"
		elif stage_name in ("Pending Sales Order", "Pending Purchase Order", "Pending Inward Material"):
			payment_status = "Advance received"
		elif stage_name in ("Waiting For Payment", "Approved"):
			payment_status = "Advance pending"
		else:
			payment_status = "Not due"

		# Subtitle: e.g. "QTN-00097 · OPP262700065" or PO ref
		sub_parts = []
		if r.quotation_id:
			sub_parts.append(r.quotation_id)
		if r.po_ref_number or r.customers_purchase_order:
			sub_parts.append(r.po_ref_number or r.customers_purchase_order)
		sub_text = " · ".join(sub_parts) if sub_parts else (r.customer or "")

		# Margin percentage
		prob = margin_map.get(r.name, 0.0)
		if prob <= 0 and r.grand_total:
			# If no line item margin amount was recorded, derive a stable synthetic margin for preview
			prob = 18.5

		# Sales person / owner
		owner_name = r.sales_person or r.custom_sales_person or r.owner or "Administrator"
		if "@" in owner_name:
			owner_name = owner_name.split("@")[0].replace(".", " ").title()

		created_iso = str(getdate(r.creation)) if r.creation else nowdate()

		processed_rows.append({
			"id": r.name,
			"cust": cust_name,
			"sub": sub_text,
			"stage": stage_name,
			"status": payment_status,
			"value": flt(r.grand_total or 0),
			"prob": prob,
			"close": created_iso,
			"modified": str(r.modified) if r.modified else created_iso,
			"owner": owner_name,
		})

	# Post-filtering for Margin % if in adv_filters
	for (op, val) in margin_conditions:
		if op == "between":
			if isinstance(val, (list, tuple)) and len(val) >= 2:
				m_start, m_end = flt(val[0]), flt(val[1])
			else:
				parts = str(val).split(",")
				m_start = flt(parts[0]) if len(parts) > 0 else 0.0
				m_end = flt(parts[1]) if len(parts) > 1 else 100.0
			processed_rows = [x for x in processed_rows if m_start <= x["prob"] <= m_end]
		else:
			v_flt = flt(val or 0)
			if op == ">=":
				processed_rows = [x for x in processed_rows if x["prob"] >= v_flt]
			elif op == "<=":
				processed_rows = [x for x in processed_rows if x["prob"] <= v_flt]
			elif op == ">":
				processed_rows = [x for x in processed_rows if x["prob"] > v_flt]
			elif op == "<":
				processed_rows = [x for x in processed_rows if x["prob"] < v_flt]
			elif op == "=":
				processed_rows = [x for x in processed_rows if abs(x["prob"] - v_flt) < 0.01]
			elif op == "!=":
				processed_rows = [x for x in processed_rows if abs(x["prob"] - v_flt) >= 0.01]

	# Post-filtering for Payment Status if in adv_filters
	for (op, val) in payment_conditions:
		v_str = str(val or "").strip().lower()
		if op in ("=", "is"):
			processed_rows = [x for x in processed_rows if str(x["status"]).lower() == v_str]
		elif op in ("!=", "is not"):
			processed_rows = [x for x in processed_rows if str(x["status"]).lower() != v_str]
		elif op in ("like", "contains"):
			processed_rows = [x for x in processed_rows if v_str in str(x["status"]).lower()]

	# 7. Compute KPIs (respecting active user filters and permissions)
	kpi_where = " AND ".join(kpi_conditions)
	kpi_sql = f"""
		SELECT
			SUM(CASE
				WHEN (IFNULL(`tabCustomer Order Form`.workflow_state, '') = 'Approved' OR IFNULL(`tabCustomer Order Form`.status, '') = 'Approved')
				 AND NOT EXISTS (SELECT 1 FROM `tabSales Order` so WHERE so.cof_id = `tabCustomer Order Form`.name AND so.docstatus < 2)
				THEN `tabCustomer Order Form`.grand_total ELSE 0 END) AS live_val,
			COUNT(CASE
				WHEN (IFNULL(`tabCustomer Order Form`.workflow_state, '') = 'Approved' OR IFNULL(`tabCustomer Order Form`.status, '') = 'Approved')
				 AND NOT EXISTS (SELECT 1 FROM `tabSales Order` so WHERE so.cof_id = `tabCustomer Order Form`.name AND so.docstatus < 2)
				THEN 1 END) AS live_count,
			SUM(CASE WHEN IFNULL(`tabCustomer Order Form`.workflow_state, 'Draft') = 'Waiting For Approval' THEN `tabCustomer Order Form`.grand_total ELSE 0 END) AS appr_val,
			COUNT(CASE WHEN IFNULL(`tabCustomer Order Form`.workflow_state, 'Draft') = 'Waiting For Approval' THEN 1 END) AS appr_count,
			SUM(CASE WHEN IFNULL(`tabCustomer Order Form`.workflow_state, '') IN ('Waiting For Payment', 'Approved') THEN `tabCustomer Order Form`.grand_total ELSE 0 END) AS payp_val,
			COUNT(CASE WHEN IFNULL(`tabCustomer Order Form`.workflow_state, '') IN ('Waiting For Payment', 'Approved') THEN 1 END) AS payp_count,
			SUM(CASE WHEN IFNULL(`tabCustomer Order Form`.workflow_state, 'Draft') IN ('Pending Sales Order', 'Pending Purchase Order', 'Pending Inward Material', 'Pending Customer Invoice') THEN `tabCustomer Order Form`.grand_total ELSE 0 END) AS exec_val,
			COUNT(CASE WHEN IFNULL(`tabCustomer Order Form`.workflow_state, 'Draft') IN ('Pending Sales Order', 'Pending Purchase Order', 'Pending Inward Material', 'Pending Customer Invoice') THEN 1 END) AS exec_count,
			SUM(CASE WHEN IFNULL(`tabCustomer Order Form`.workflow_state, 'Draft') = 'Closed' THEN `tabCustomer Order Form`.grand_total ELSE 0 END) AS closed_val,
			COUNT(CASE WHEN IFNULL(`tabCustomer Order Form`.workflow_state, 'Draft') = 'Closed' THEN 1 END) AS closed_count,
			COUNT(*) AS total_all
		FROM `tabCustomer Order Form`
		WHERE {kpi_where}
	"""
	kpi_rows = frappe.db.sql(kpi_sql, params, as_dict=True)
	kpi_res = kpi_rows[0] if kpi_rows else {}
	total_all_cofs = cint(kpi_res.get("total_all") or 0)

	# 8. Distinct stages and their counts
	stage_rows = frappe.db.sql(
		f"""
		SELECT IFNULL(`tabCustomer Order Form`.workflow_state, 'Draft') AS st, COUNT(*) AS cnt
		FROM `tabCustomer Order Form`
		WHERE {kpi_where}
		GROUP BY IFNULL(`tabCustomer Order Form`.workflow_state, 'Draft')
		""",
		params,
		as_dict=True
	) or []
	stage_counts = {sr.st: cint(sr.cnt) for sr in stage_rows}

	# 9. Quick Options for ID and Customer dropdown pickers
	id_where = f"`tabCustomer Order Form`.docstatus < 2 {'AND ' + perm_clause if perm_clause else ''}"
	id_options_sql = f"""
		SELECT
			`tabCustomer Order Form`.name,
			IFNULL(`tabCustomer Order Form`.customer_name, `tabCustomer Order Form`.customer) AS cust,
			IFNULL(u.full_name, `tabCustomer Order Form`.owner) AS created_by,
			IFNULL(`tabCustomer Order Form`.sales_person, IFNULL(`tabCustomer Order Form`.custom_sales_person, IFNULL(u.full_name, `tabCustomer Order Form`.owner))) AS owner_name
		FROM `tabCustomer Order Form`
		LEFT JOIN `tabUser` u ON u.name = `tabCustomer Order Form`.owner
		WHERE {id_where}
		ORDER BY `tabCustomer Order Form`.creation DESC
		LIMIT 100
	"""
	id_opts = frappe.db.sql(id_options_sql, as_dict=True) or []

	def _clean_person_label(p):
		if not p:
			return ""
		p = str(p).strip()
		if "@" in p:
			return p.split("@")[0].replace(".", " ").title()
		return p

	cust_where = f"`tabCustomer Order Form`.docstatus < 2 AND IFNULL(`tabCustomer Order Form`.customer_name, `tabCustomer Order Form`.customer) IS NOT NULL AND IFNULL(`tabCustomer Order Form`.customer_name, `tabCustomer Order Form`.customer) != '' {'AND ' + perm_clause if perm_clause else ''}"
	cust_options_sql = f"""
		SELECT
			IFNULL(`tabCustomer Order Form`.customer_name, `tabCustomer Order Form`.customer) AS cust_name,
			MAX(`tabCustomer Order Form`.customer) AS customer_id,
			COUNT(*) AS cof_count
		FROM `tabCustomer Order Form`
		WHERE {cust_where}
		GROUP BY IFNULL(`tabCustomer Order Form`.customer_name, `tabCustomer Order Form`.customer)
		ORDER BY cof_count DESC
		LIMIT 100
	"""
	cust_opts = frappe.db.sql(cust_options_sql, as_dict=True) or []
	cust_meta_map = get_customer_filter_meta_map(
		[c.customer_id for c in cust_opts if c.customer_id] + [c.cust_name for c in cust_opts if c.cust_name]
	)

	return {
		"rows": processed_rows,
		"total": total,
		"total_all": total_all_cofs,
		"kpi_context": kpi_context,
		"kpi_context_label": kpi_context_label,
		"kpis": {
			"live_val": flt(kpi_res.live_val or 0),
			"live_count": cint(kpi_res.live_count or 0),
			"appr_val": flt(kpi_res.appr_val or 0),
			"appr_count": cint(kpi_res.appr_count or 0),
			"payp_val": flt(kpi_res.payp_val or 0),
			"payp_count": cint(kpi_res.payp_count or 0),
			"exec_val": flt(kpi_res.exec_val or 0),
			"exec_count": cint(kpi_res.exec_count or 0),
			"closed_val": flt(kpi_res.closed_val or 0),
			"closed_count": cint(kpi_res.closed_count or 0),
		},
		"stage_counts": stage_counts,
		"id_opts": [
			{
				"id": o.name,
				"cust": o.cust or "",
				"sub": o.cust or "",
				"created_by": _clean_person_label(o.created_by),
				"owner": _clean_person_label(o.owner_name),
			}
			for o in id_opts
		],
		"cust_opts": [
			{
				"name": c.cust_name,
				"count": cint(c.cof_count),
				"am": (cust_meta_map.get(c.customer_id or c.cust_name) or cust_meta_map.get(c.cust_name) or {}).get("am", ""),
				"territory": (cust_meta_map.get(c.customer_id or c.cust_name) or cust_meta_map.get(c.cust_name) or {}).get("territory", ""),
				"sub": (cust_meta_map.get(c.customer_id or c.cust_name) or cust_meta_map.get(c.cust_name) or {}).get("sub", ""),
			}
			for c in cust_opts
		],
	}


def build_cof_history_logs(name, doc_obj=None):
	"""Builds categorized history logs matching the COF History UI (Workflow, Items, Payments, Documents)."""
	history = []
	if not name:
		return history

	quotation_id = None
	doc_owner = None
	doc_creation = None

	if doc_obj:
		quotation_id = getattr(doc_obj, "quotation_id", None) or (doc_obj.get("quotation_id") if isinstance(doc_obj, dict) else None)
		doc_owner = getattr(doc_obj, "owner", None) or (doc_obj.get("owner") if isinstance(doc_obj, dict) else None)
		doc_creation = getattr(doc_obj, "creation", None) or (doc_obj.get("creation") if isinstance(doc_obj, dict) else None)
	else:
		doc_meta = frappe.db.get_value("Customer Order Form", name, ["owner", "creation", "quotation_id"], as_dict=True)
		if doc_meta:
			quotation_id = doc_meta.quotation_id
			doc_owner = doc_meta.owner
			doc_creation = doc_meta.creation

	# 1. Version logs
	try:
		vers = frappe.db.get_all(
			"Version",
			filters={"ref_doctype": "Customer Order Form", "docname": name},
			fields=["name", "data", "owner", "creation"],
			order_by="creation desc",
			limit=50
		)
		for v in vers:
			v_data = json.loads(v.data or "{}")
			changed = v_data.get("changed") or []
			row_changed = v_data.get("row_changed") or []
			user_full = frappe.utils.get_fullname(v.owner) or v.owner
			when_str = frappe.utils.format_datetime(v.creation, "dd MMM, HH:mm")

			# Workflow changes
			wf_changes = [c for c in changed if c[0] in ["workflow_state", "status", "docstatus"]]
			if wf_changes:
				for c in wf_changes:
					fld, old_val, new_val = c[0], c[1] or "Draft", c[2] or ""
					title = "Status changed"
					if new_val == "Waiting For Approval":
						title = "Sent for approval"
					elif new_val == "Approved":
						title = "Approved and submitted"
					elif new_val == "Rejected":
						title = "COF rejected"
					elif new_val == "Draft":
						title = "Sent back to draft"
					elif new_val:
						title = f"Moved to {new_val}"

					history.append({
						"category": "Workflow",
						"title": title,
						"scope": "COF",
						"text": f"{old_val} → {new_val}",
						"when": when_str,
						"by": user_full,
						"raw_creation": str(v.creation)
					})

			# Payments changes
			pay_changes = [c for c in changed if any(k in c[0].lower() for k in ["payment", "advance", "terms", "grand_total"])]
			if pay_changes:
				for c in pay_changes:
					fld, old_val, new_val = c[0], c[1] or "—", c[2] or "—"
					history.append({
						"category": "Payments",
						"title": "Payment terms changed" if "terms" in fld.lower() or "payment" in fld.lower() else "Payment details updated",
						"scope": "COF",
						"text": f"{old_val} → {new_val}",
						"when": when_str,
						"by": user_full,
						"raw_creation": str(v.creation)
					})

			# Items changes (row_changed or field changes on items/totals)
			item_changes = [c for c in changed if any(k in c[0].lower() for k in ["item", "qty", "quantity", "rate", "buying", "margin", "orc", "net_total", "total"])]
			if row_changed:
				for rc in row_changed:
					tbl, row_idx, row_name, f_diffs = rc[0], rc[1], rc[2], rc[3]
					for fd in f_diffs:
						fld_name, f_old, f_new = fd[0], fd[1] or "—", fd[2] or "—"
						title = "Rate changed" if "rate" in fld_name.lower() else ("Quantity changed" if "qty" in fld_name.lower() else f"Item {fld_name} updated")
						history.append({
							"category": "Items",
							"title": title,
							"scope": "Item",
							"text": f"{f_old} → {f_new}",
							"when": when_str,
							"by": user_full,
							"raw_creation": str(v.creation)
						})
			elif item_changes:
				for c in item_changes:
					fld, old_val, new_val = c[0], c[1] or "—", c[2] or "—"
					fld_lbl = fld.replace("_", " ").title()
					history.append({
						"category": "Items",
						"title": f"{fld_lbl} changed",
						"scope": "COF",
						"text": f"{old_val} → {new_val}",
						"when": when_str,
						"by": user_full,
						"raw_creation": str(v.creation)
					})

			# Other changes
			handled = set([c[0] for c in (wf_changes + pay_changes + item_changes)])
			other_changes = [c for c in changed if c[0] not in handled]
			if other_changes and not wf_changes and not pay_changes and not item_changes and not row_changed:
				fld_lbls = [c[0].replace("_", " ").title() for c in other_changes]
				diff_desc = "; ".join([f"{c[0].replace('_', ' ').title()}: {c[1] or '—'} → {c[2] or '—'}" for c in other_changes])
				history.append({
					"category": "Workflow",
					"title": f"COF modified ({', '.join(fld_lbls[:2])})",
					"scope": "COF",
					"text": diff_desc or "Document updated",
					"when": when_str,
					"by": user_full,
					"raw_creation": str(v.creation)
				})
	except Exception:
		pass

	# 2. Documents (File attachments)
	try:
		files = frappe.db.get_all(
			"File",
			filters={"attached_to_doctype": "Customer Order Form", "attached_to_name": name},
			fields=["name", "file_name", "file_size", "owner", "creation"],
			order_by="creation desc"
		)
		for f in files:
			user_full = frappe.utils.get_fullname(f.owner) or f.owner
			size_kb = f"{round(flt(f.file_size or 0) / 1024)} KB" if f.file_size else ""
			fname = f.file_name or f.name
			title = "Customer PO attached" if ("po" in fname.lower() or "purchase" in fname.lower()) else "Document attached"
			meta_text = f"{fname} · {size_kb}" if size_kb else fname
			history.append({
				"category": "Documents",
				"title": title,
				"scope": "COF",
				"text": meta_text,
				"when": frappe.utils.format_datetime(f.creation, "dd MMM, HH:mm"),
				"by": user_full,
				"raw_creation": str(f.creation)
			})
	except Exception:
		pass

	# 3. Document Creation
	if doc_creation:
		history.append({
			"category": "Workflow",
			"title": "COF created",
			"scope": "COF",
			"text": f"From quotation {quotation_id}" if quotation_id else "Document created",
			"when": frappe.utils.format_datetime(doc_creation, "dd MMM, HH:mm"),
			"by": frappe.utils.get_fullname(doc_owner) or doc_owner or "Sales",
			"raw_creation": str(doc_creation)
		})

	history.sort(key=lambda x: x.get("raw_creation") or "", reverse=True)
	return history


@frappe.whitelist()
def get_cof_detail(name):
	"""
	Returns complete COF details, items with margins, contacts, addresses,
	linked documents, customer insights, activities, timeline, comments, and attachments.
	"""
	if not name:
		frappe.throw(_("COF Name is required"), frappe.ValidationError)

	user = frappe.session.user
	doc = frappe.get_doc("Customer Order Form", name)
	if not has_cof_permission(doc, "read", user=user):
		frappe.throw(_("Not permitted to view Customer Order Form {0}").format(name), frappe.PermissionError)
	d = doc.as_dict()
	d["siq_visibility"] = doc.get("siq_visibility") or "Private"
	try:
		d["siq_teams"] = frappe.get_all(
			"SaleIQ Record Team",
			filters={"parenttype": "Customer Order Form", "parent": name, "parentfield": "siq_teams"},
			fields=["team", "read", "write", "share"],
			order_by="idx asc",
		)
	except Exception:
		d["siq_teams"] = [
			{
				"team": t.get("team") if isinstance(t, dict) else getattr(t, "team", None),
				"read": cint(t.get("read", 1) if isinstance(t, dict) else getattr(t, "read", 1)),
				"write": cint(t.get("write", 0) if isinstance(t, dict) else getattr(t, "write", 0)),
				"share": cint(t.get("share", 0) if isinstance(t, dict) else getattr(t, "share", 0)),
			}
			for t in (doc.get("siq_teams") or [])
			if (t.get("team") if isinstance(t, dict) else getattr(t, "team", None))
		]

	can_write = 1 if has_cof_permission(doc, "write", user=user) else 0
	can_share = 1 if has_cof_permission(doc, "share", user=user) else 0
	d["_can_write"] = can_write
	d["_can_share"] = can_share
	try:
		d["_current_sales_person"] = get_user_sales_person(user)
	except Exception:
		d["_current_sales_person"] = None

	# 1. Quotation and Opportunity info
	quotation_id = doc.get("quotation_id") or ""
	opportunity_id = ""
	quotation_status = ""
	if quotation_id and frappe.db.exists("Quotation", quotation_id):
		q_info = frappe.db.get_value("Quotation", quotation_id, ["opportunity", "status", "docstatus"], as_dict=True)
		if q_info:
			opportunity_id = q_info.get("opportunity") or ""
			quotation_status = q_info.get("status") or ("Submitted" if q_info.get("docstatus") == 1 else "Draft")

	opp_status = ""
	if opportunity_id and frappe.db.exists("Opportunity", opportunity_id):
		opp_status = frappe.db.get_value("Opportunity", opportunity_id, "status") or ""

	# 2. Items processing
	items = []
	tot_sell = 0.0
	tot_buy = 0.0
	tot_orc = 0.0
	raw_items = doc.get("items") or []

	for i, it in enumerate(raw_items):
		qty = flt(it.get("qty") or 1)
		rate = flt(it.get("rate") or 0)
		sell = flt(it.get("amount") or (qty * rate))
		buy_rate = flt(it.get("purchase_rate") or 0)
		buy = flt(it.get("purchase_amount") or (qty * buy_rate))
		orc_amt = flt(it.get("orc_amount") or 0)

		# Margin
		margin = sell - buy - orc_amt
		margin_pct = (margin / sell * 100.0) if sell else 0.0

		tot_sell += sell
		tot_buy += buy
		tot_orc += orc_amt

		# Infer deliverable type
		deliv = "Hardware"
		item_group = str(it.get("item_group") or "").lower()
		item_name = str(it.get("item_name") or it.get("item_code") or "").lower()
		desc = str(it.get("description") or "").lower()
		if "sub" in item_group or "support" in item_name or "support" in desc or "service" in item_group or "cloud" in item_name:
			if "cloud" in item_name or "cloud" in item_group:
				deliv = "Cloud service"
			else:
				deliv = "Subscription"
		elif "licen" in item_name or "licen" in item_group:
			deliv = "Perpetual license"

		items.append({
			"idx": i + 1,
			"row_name": it.get("name") or "",
			"description": it.get("description") or "",
			"item_code": it.get("item_code") or "",
			"name": it.get("item_name") or it.get("item_code") or "",
			"brand": it.get("brand") or "—",
			"type": it.get("opportunity_type") or "New",
			"deliv": deliv,
			"sq": it.get("supplier_quotation") or "",
			"orc": it.get("orc_id") or ("ORC" if it.get("orc") else ""),
			"hasOrc": bool(it.get("orc_id") or it.get("orc")),
			"qty": qty,
			"rate": rate,
			"sell": sell,
			"buy": buy,
			"orcAmt": orc_amt,
			"margin": margin,
			"margin_pct": margin_pct,
		})

	tot_margin = tot_sell - tot_buy - tot_orc
	margin_total_pct = (tot_margin / tot_sell * 100.0) if tot_sell else 0.0

	# 3. Deliverables calculation
	hw_total = sum(it["qty"] for it in items if it["deliv"] == "Hardware")
	sub_total = sum(it["qty"] for it in items if it["deliv"] == "Subscription")
	lic_total = sum(it["qty"] for it in items if it["deliv"] == "Perpetual license")
	cld_total = sum(it["qty"] for it in items if it["deliv"] == "Cloud service")

	# 4. Payment terms
	pay_terms = []
	payment_schedule = doc.get("payment_schedule") or []
	if not payment_schedule and doc.get("quotation_id") and frappe.db.exists("Quotation", doc.get("quotation_id")):
		try:
			q_doc = frappe.get_doc("Quotation", doc.get("quotation_id"))
			payment_schedule = q_doc.get("payment_schedule") or []
			if not payment_schedule and q_doc.get("custom_payment_terms"):
				pct_row = next((r for r in q_doc.get("custom_payment_terms") if str(r.get("type")).lower() == "percentage"), None)
				day_row = next((r for r in q_doc.get("custom_payment_terms") if str(r.get("type")).lower() == "days"), None)
				if pct_row:
					grand = flt(doc.get("grand_total") or tot_sell * 1.18)
					adv_p = flt(pct_row.get("advance") or 0)
					del_p = flt(pct_row.get("on_delivery") or 0)
					aft_p = flt(pct_row.get("after_delivery") or 0)
					del_d = cint(day_row.get("on_delivery") or 7) if day_row else 7
					aft_d = cint(day_row.get("after_delivery") or 30) if day_row else 30
					if adv_p:
						payment_schedule.append({"payment_term": "Advance", "description": "Advance on order", "invoice_portion": adv_p, "payment_amount": grand * adv_p / 100})
					if del_p:
						payment_schedule.append({"payment_term": "On delivery", "description": f"On delivery ({del_d} days)", "invoice_portion": del_p, "payment_amount": grand * del_p / 100})
					if aft_p:
						payment_schedule.append({"payment_term": "After delivery", "description": f"After delivery ({aft_d} days)", "invoice_portion": aft_p, "payment_amount": grand * aft_p / 100})
		except Exception:
			pass

	def _milestone_name(text, idx, non_adv_seen):
		"""Older COFs saved the due text ("on order", "15 days after delivery")
		as the description. Rebuild the milestone name the quotation shows."""
		t = str(text or "").strip()
		lc = t.lower()
		d = re.search(r"(\d+)\s*days?", lc)
		days = f" ({d.group(1)} days)" if d else ""
		if "advance" in lc or lc in ("on order", "on approval", "on po") or (idx == 0 and ("order" in lc or "approval" in lc)):
			return "Advance"
		if lc.startswith("on delivery") or (lc.endswith("after delivery") and not non_adv_seen):
			return f"On delivery{days}"
		if "after install" in lc:
			return f"After install{days}"
		if "after delivery" in lc:
			return f"After delivery{days}"
		return t

	def _due_text(name, idx, credit_days):
		lc = str(name or "").lower()
		d = re.search(r"(\d+)\s*days?", lc)
		days = cint(d.group(1)) if d else cint(credit_days)
		if idx == 0 or "advance" in lc:
			return "on order"
		if days > 0:
			return f"{days} days after {'install' if 'install' in lc else 'delivery'}"
		return "on delivery"

	if payment_schedule:
		non_adv_seen = False
		for p_idx, ps in enumerate(payment_schedule):
			amt = flt(ps.get("payment_amount") or 0)
			paid = flt(ps.get("paid_amount") or 0)
			st = "Paid" if paid >= amt and amt > 0 else ("Pending" if amt > 0 else "Not due")
			p_lbl = ps.get("payment_term") or ps.get("description") or "Term"
			if p_lbl == "Term":
				p_lbl = ps.get("description") or (f"{flt(ps.get('invoice_portion'))}%" if ps.get("invoice_portion") else "Milestone")
			if not ps.get("payment_term"):
				p_lbl = _milestone_name(p_lbl, p_idx, non_adv_seen)
			if p_lbl != "Advance":
				non_adv_seen = True
			pay_terms.append({
				"label": p_lbl,
				"due": _due_text(p_lbl, p_idx, ps.get("credit_days")),
				"desc": ps.get("description") or ps.get("payment_term") or "",
				"amt": amt,
				"paid": paid,
				"st": st,
				"portion": flt(ps.get("invoice_portion") or 0)
			})
	else:
		grand = flt(doc.get("grand_total") or tot_sell * 1.18)
		pay_terms = [
			{"label": "Advance", "due": "on order", "desc": "Advance on PO", "amt": grand, "paid": 0, "st": "Pending", "portion": 100}
		]

	# 5. Contacts
	contacts = []
	raw_contacts = doc.get("contact_list") or []
	for rc in raw_contacts:
		full = rc.get("user_name") or ""
		email = rc.get("email_id") or ""
		phone = rc.get("mobile_no") or ""
		desig = rc.get("designation") or ""
		is_poc = bool(cint(rc.get("poc") or 0))
		contacts.append({
			"name": full,
			"email": email,
			"meta": f"{phone}{' · ' if phone and desig else ''}{desig}",
			"is_primary": is_poc
		})
	if not contacts and doc.get("contact_person"):
		cp = doc.get("contact_person")
		c_info = frappe.db.get_value("Contact", cp, ["name", "first_name", "last_name", "email_id", "phone", "mobile_no", "designation"], as_dict=True) or {}
		full_name = f"{c_info.get('first_name') or ''} {c_info.get('last_name') or ''}".strip() or cp
		contacts.append({
			"name": full_name,
			"email": c_info.get("email_id") or "",
			"meta": f"{c_info.get('mobile_no') or c_info.get('phone') or ''} · {c_info.get('designation') or 'IT Manager'}",
			"is_primary": True
		})

	# 6. Addresses
	addrs = []
	if doc.get("customer_address") or doc.get("address"):
		addr_text = doc.get("address") or ""
		clean_text = frappe.utils.strip_html(addr_text).replace("\n", ", ")
		addrs.append({
			"short": "BILL",
			"label": "Billing address",
			"name": doc.get("customer_address") or "Customer Billing",
			"line": clean_text or "—",
			"bg": "#e8edff", "c": "#2f4de0"
		})
	if doc.get("shipping_address_name") or doc.get("shipping_address"):
		addr_text = doc.get("shipping_address") or ""
		clean_text = frappe.utils.strip_html(addr_text).replace("\n", ", ")
		addrs.append({
			"short": "SHIP",
			"label": "Shipping address",
			"name": doc.get("shipping_address_name") or "Customer Shipping",
			"line": clean_text or "—",
			"bg": "#d9f7ea", "c": "#047857"
		})
	if doc.get("company_address") or doc.get("company_address_display"):
		addr_text = doc.get("company_address_display") or ""
		clean_text = frappe.utils.strip_html(addr_text).replace("\n", ", ")
		addrs.append({
			"short": "CO",
			"label": "Company address",
			"name": doc.get("company_address") or doc.get("company_name") or "Company",
			"line": clean_text or "—",
			"bg": "#fff0e2", "c": "#c2410c"
		})

	# 7. Customer Insights
	cust_id = doc.get("customer")
	customer_insights = {
		"lifetime_rev": 0.0,
		"orders_count": 0,
		"invoices_count": 0,
		"open_deals_count": 0,
		"avg_margin": f"{margin_total_pct:.1f}%",
		"avg_delay": "0 Days"
	}
	if cust_id:
		try:
			si_res = frappe.db.sql(
				"SELECT SUM(grand_total) AS tot, COUNT(*) AS cnt FROM `tabSales Invoice` WHERE customer=%(c)s AND docstatus=1",
				{"c": cust_id}, as_dict=True
			)
			si_tot = flt(si_res[0].tot if si_res else 0)
			si_cnt = cint(si_res[0].cnt if si_res else 0)
			so_cnt = frappe.db.count("Sales Order", {"customer": cust_id, "docstatus": ["<", 2]})
			deal_cnt = frappe.db.count("Opportunity", {"customer_name": cust_id, "status": ["not in", ["Closed", "Lost", "Converted"]]})

			customer_insights["lifetime_rev"] = si_tot
			customer_insights["orders_count"] = so_cnt
			customer_insights["invoices_count"] = si_cnt
			customer_insights["open_deals_count"] = deal_cnt
		except Exception:
			pass

	# 8. Order Flow
	so_rows = frappe.db.get_all("Sales Order", filters={"cof_id": doc.name, "docstatus": ["<", 2]}, fields=["name", "status"])
	so_id = ", ".join(r.name for r in so_rows) if so_rows else "Not created"
	so_st = so_rows[0].status if so_rows else "Next step"

	po_rows = []
	if so_rows:
		try:
			po_rows = frappe.db.get_all("Purchase Order", filters={"sales_order": ["in", [r.name for r in so_rows]], "docstatus": ["<", 2]}, fields=["name", "status"])
		except Exception:
			pass
	po_id = f"{len(po_rows)} raised" if po_rows else "Not created"
	po_st = "Raised" if po_rows else "Pending"

	si_rows = []
	if so_rows:
		try:
			si_rows = frappe.db.sql(
				"SELECT DISTINCT parent FROM `tabSales Invoice Item` WHERE sales_order IN %(so_list)s",
				{"so_list": tuple(r.name for r in so_rows)}, as_dict=True
			)
		except Exception:
			pass
	si_id = ", ".join(r.parent for r in si_rows) if si_rows else "Not created"
	si_st = "Submitted" if si_rows else "—"

	orc_names = [it.get("orc_id") for it in raw_items if it.get("orc_id")]
	orc_id_text = orc_names[0] if orc_names else "None"

	order_flow = [
		{"tag": "OPP", "label": "Opportunity", "id": opportunity_id or "—", "state": opp_status or ("Linked" if opportunity_id else "Not linked"), "bg": "#eef1fb", "c": "#4b5270", "stc": "#047857" if opportunity_id else "#8a90ad"},
		{"tag": "QTN", "label": "Quotation", "id": quotation_id or "—", "state": quotation_status or ("Linked" if quotation_id else "Not linked"), "bg": "#e8edff", "c": "#2f4de0", "stc": "#047857" if quotation_id else "#8a90ad"},
		{"tag": "ORC", "label": "ORC", "id": orc_id_text, "state": "Active" if orc_names else "None", "bg": "#e6f6f4", "c": "#0f766e", "stc": "#047857" if orc_names else "#8a90ad"},
		{"tag": "SO", "label": "Sales Order", "id": so_id, "state": so_st, "bg": "#fff0e2", "c": "#c2410c", "stc": "#b45309" if not so_rows else "#047857"},
		{"tag": "PO", "label": "Purchase Orders", "id": po_id, "state": po_st, "bg": "#fce7f3", "c": "#be185d", "stc": "#047857" if po_rows else "#6b7190"},
		{"tag": "INV", "label": "Sales Invoice", "id": si_id, "state": si_st, "bg": "#f1f3f9", "c": "#6b7190", "stc": "#047857" if si_rows else "#9aa1bd"}
	]

	# 9. Activity Feed
	activities = []
	try:
		comms = frappe.db.get_all(
			"Communication",
			filters={"reference_doctype": "Customer Order Form", "reference_name": doc.name},
			fields=["name", "communication_type", "subject", "content", "sender", "sender_full_name", "creation"],
			order_by="creation desc", limit=20
		)
		for c in comms:
			activities.append({
				"type": c.communication_type or "Note",
				"title": c.subject or (c.content[:60] if c.content else "Activity"),
				"meta": f"{c.sender_full_name or c.sender} · {frappe.utils.format_datetime(c.creation, 'dd MMM, HH:mm')}",
				"creation": str(c.creation)
			})
	except Exception:
		pass

	# 10. History / Audit Log
	history = build_cof_history_logs(doc.name, doc)

	# 11. Comments
	comments = []
	rejection_remark = ""
	try:
		raw_cm = frappe.db.get_all(
			"Comment",
			filters={"comment_type": "Comment", "reference_doctype": "Customer Order Form", "reference_name": doc.name},
			fields=["name", "comment_by", "content", "creation"],
			order_by="creation desc", limit=50
		)
		for c in raw_cm:
			author = frappe.utils.get_fullname(c.comment_by) or c.comment_by
			time_ago = frappe.utils.pretty_date(c.creation)
			text = frappe.utils.strip_html(c.content or "")
			if "reject" in text.lower() and not rejection_remark:
				rejection_remark = text
			comments.append({
				"author": author,
				"when": time_ago,
				"text": text,
				"content": c.content or "",
				"creation": str(c.creation)
			})
	except Exception:
		pass

	# 12. Attachments
	attachments = []
	seen_file_keys = set()
	try:
		files = frappe.db.get_all(
			"File",
			filters={"attached_to_doctype": "Customer Order Form", "attached_to_name": doc.name},
			fields=["name", "file_name", "file_url", "file_size", "owner", "creation"],
			order_by="creation desc"
		)
		for f in files:
			key = (f.file_url or "").strip() or (f.file_name or f.name or "").strip()
			if key in seen_file_keys:
				continue
			seen_file_keys.add(key)

			size_kb = f"{round(flt(f.file_size or 0) / 1024)} KB" if f.file_size else "—"
			user_full = frappe.utils.get_fullname(f.owner) or f.owner
			date_str = frappe.utils.formatdate(f.creation, "dd MMM")
			attachments.append({
				"id": f.name,
				"file_id": f.name,
				"file_name": f.file_name or f.name,
				"name": f.file_name or f.name,
				"url": f.file_url,
				"meta": f"{size_kb} · {user_full} · {date_str}"
			})
	except Exception:
		pass

	owner_name = frappe.utils.get_fullname(doc.owner) or doc.owner
	if doc.get("custom_po_attachment"):
		po_url = (doc.get("custom_po_attachment") or "").strip()
		if po_url and po_url not in seen_file_keys:
			seen_file_keys.add(po_url)
			po_file_id = frappe.db.get_value("File", {"file_url": po_url}, "name")
			attachments.insert(0, {
				"id": po_file_id or "",
				"file_id": po_file_id or "",
				"file_name": po_url.split("/")[-1] or "Customer_PO.pdf",
				"name": po_url.split("/")[-1] or "Customer_PO.pdf",
				"url": po_url,
				"meta": f"Customer PO · {owner_name}"
			})
	approver_name = frappe.utils.get_fullname(doc.modified_by) or doc.modified_by if doc.workflow_state in ["Approved", "Closed"] else (doc.sales_person or owner_name)

	activities_data = get_cof_activities(name)

	return {
		"doc": d,
		"items": items,
		"tot_sell": tot_sell,
		"tot_buy": tot_buy,
		"tot_orc": tot_orc,
		"tot_margin": tot_margin,
		"margin_total_pct": margin_total_pct,
		"pay_terms": pay_terms,
		"contacts": contacts,
		"addrs": addrs,
		"customer_insights": customer_insights,
		"order_flow": order_flow,
		"activities": activities,
		"history": history,
		"comments": comments,
		"attachments": attachments,
		"opportunity_id": opportunity_id,
		"owner_name": owner_name,
		"approver_name": approver_name,
		"rejection_remark": rejection_remark,
		"_activities": activities_data,
		"_audit_logs": activities_data.get("audit_logs", []),
		"_can_write": can_write,
		"_can_share": can_share,
		"deliverables": {
			"hardware": {"count": 0, "total": hw_total},
			"subscription": {"count": 0, "total": sub_total},
			"license": {"count": 0, "total": lic_total},
			"cloud": {"count": 0, "total": cld_total}
		}
	}


@frappe.whitelist()
def delete_cof_attachment(cof_name, file_id=None, file_url=None):
	"""Deletes an attachment from Customer Order Form after checking permissions."""
	if not cof_name:
		frappe.throw(_("COF name is required"))
	_cof_for(cof_name, "write")

	# Find File record if file_id is not passed
	if not file_id and file_url:
		file_id = frappe.db.get_value(
			"File",
			{"file_url": file_url, "attached_to_doctype": "Customer Order Form", "attached_to_name": cof_name},
			"name"
		)
		if not file_id:
			file_id = frappe.db.get_value("File", {"file_url": file_url}, "name")

	# Delete File record if exists
	if file_id and frappe.db.exists("File", file_id):
		frappe.delete_doc("File", file_id, ignore_permissions=True)

	# If this was custom_po_attachment, clear the field on COF
	if file_url:
		cof = frappe.get_doc("Customer Order Form", cof_name)
		if cof.get("custom_po_attachment") == file_url:
			cof.db_set("custom_po_attachment", None)

	return {"success": True}


@frappe.whitelist()
def apply_cof_workflow_action(name, action, remark=None):
	"""
	Applies a workflow action on the Customer Order Form.
	"""
	doc = _cof_for(name, "write")

	user_roles = frappe.get_roles(frappe.session.user)
	is_system_manager = "System Manager" in user_roles or frappe.session.user == "Administrator"
	is_cof_approval = "COF Approval" in user_roles
	is_accounts_user = "Accounts User" in user_roles

	current_wf = doc.workflow_state or doc.status or "Draft"

	# Role verification matching cof_list.js:
	# Draft -> COF Approval or System Manager
	# Waiting For Approval -> System Manager only
	# Approved onward -> Accounts User or System Manager
	if current_wf == "Draft":
		if not (is_system_manager or is_cof_approval):
			frappe.throw(_("Only users with 'COF Approval' or 'System Manager' role can change status from Draft"), frappe.PermissionError)
	elif current_wf == "Waiting For Approval":
		if not is_system_manager:
			frappe.throw(_("Only 'System Manager' can approve, reject or resubmit COF waiting for approval"), frappe.PermissionError)
	else:
		if not (is_system_manager or is_accounts_user):
			frappe.throw(_("Only 'Accounts User' or 'System Manager' can update workflow in this stage"), frappe.PermissionError)

	if action == "Duplicate" and current_wf == "Draft" and doc.docstatus == 0:
		# COF Workflow has no Draft -> Duplicate step, and its Duplicate state would submit
		# the COF (marking renewals "Cofed"). A duplicate draft must stay unsubmitted.
		doc.db_set({"workflow_state": "Duplicate", "status": "Duplicate"})
		doc.add_comment("Workflow", _("Duplicate"))
		if remark:
			doc.add_comment("Comment", text=f"Workflow Action '{action}': {remark}")
		return {"status": "success", "workflow_state": doc.workflow_state}

	try:
		from frappe.model.workflow import apply_workflow
		apply_workflow(doc, action)
	except Exception:
		TARGET_STATES = {
			"Send For Approval": "Waiting For Approval",
			"Proceed To Approval": "Waiting For Approval",
			"Approve": "Approved",
			"Reject": "Rejected",
			"Resubmit": "Draft",
			"Proceed To Client Input": "Pending Client Input",
			"Proceed To Waiting For Payment": "Waiting For Payment",
			"Proceed To Sales Order": "Pending Sales Order",
			"Proceed To Purchase Order": "Pending Purchase Order",
			"Proceed To Inward Material": "Pending Inward Material",
			"Proceed To Customer Invoice": "Pending Customer Invoice",
			"Close": "Closed",
			"Duplicate": "Duplicate"
		}
		target = TARGET_STATES.get(action)
		if target:
			doc.workflow_state = target
			doc.status = target
			if target == "Approved" and doc.docstatus == 0:
				doc.docstatus = 1
			doc.save(ignore_permissions=True)

	if remark:
		doc.add_comment("Comment", text=f"Workflow Action '{action}': {remark}")

	frappe.db.commit()
	return {"status": "success", "workflow_state": doc.workflow_state}


@frappe.whitelist()
def add_cof_comment(name, content):
	"""
	Adds a team comment to Customer Order Form.
	"""
	if not name or not content:
		frappe.throw(_("Name and content are required"))
	doc = frappe.get_doc("Customer Order Form", name)
	doc.add_comment("Comment", text=content)
	frappe.db.commit()
	return {
		"status": "success",
		"author": frappe.utils.get_fullname(frappe.session.user) or frappe.session.user,
		"when": "Just now",
		"text": content
	}


@frappe.whitelist()
def add_cof_activity(name, activity_type, subject, details=None):
	"""
	Logs an activity communication on the Customer Order Form.
	"""
	if not name or not subject:
		frappe.throw(_("COF ID and subject are required"))

	comm = frappe.get_doc({
		"doctype": "Communication",
		"communication_type": "Communication",
		"communication_medium": activity_type or "Note",
		"subject": subject,
		"content": details or subject,
		"reference_doctype": "Customer Order Form",
		"reference_name": name,
		"sent_or_received": "Sent"
	})
	comm.insert(ignore_permissions=True)
	frappe.db.commit()
	return {
		"status": "success",
		"name": comm.name,
		"type": activity_type or "Note",
		"title": subject,
		"meta": f"{frappe.utils.get_fullname(frappe.session.user) or frappe.session.user} · Just now"
	}


@frappe.whitelist()
def add_cof_contact(name, contact_name, email=None, phone=None, designation=None):
	"""
	Adds a contact to the Customer Order Form contact_list.
	"""
	if not name or not contact_name:
		frappe.throw(_("COF ID and contact name are required"))

	doc = _cof_for(name, "write")
	if doc.docstatus == 0:
		doc.append("contact_list", {
			"user_name": contact_name,
			"email_id": email or "",
			"mobile_no": phone or "",
			"designation": designation or "",
			"poc": 0
		})
		doc.save(ignore_permissions=True)
	else:
		row = frappe.get_doc({
			"doctype": "Renewal Contacts",
			"parent": name,
			"parenttype": "Customer Order Form",
			"parentfield": "contact_list",
			"user_name": contact_name,
			"email_id": email or "",
			"mobile_no": phone or "",
			"designation": designation or "",
			"poc": 0,
			"idx": len(doc.get("contact_list") or []) + 1
		})
		row.insert(ignore_permissions=True)

	frappe.db.commit()
	return {"status": "success"}


@frappe.whitelist()
def save_cof_crm_note(name, note, doc_id=None):
	"""Inserts or updates a CRM Note linked to Customer Order Form."""
	if not name or not note:
		frappe.throw(_("Name and note text are required"))
	if doc_id and frappe.db.exists("CRM Note", doc_id):
		n_doc = frappe.get_doc("CRM Note", doc_id)
		n_doc.note = note
		n_doc.save(ignore_permissions=True)
		frappe.db.commit()
		return {"success": True, "name": n_doc.name, "note": note}
	else:
		n_doc = frappe.get_doc({
			"doctype": "CRM Note",
			"note": note,
			"added_by": frappe.session.user,
			"added_on": frappe.utils.now_datetime(),
			"parenttype": "Customer Order Form",
			"parentfield": "notes",
			"parent": name,
		})
		n_doc.insert(ignore_permissions=True)
		frappe.db.commit()
		return {"success": True, "name": n_doc.name, "note": note}


@frappe.whitelist()
def get_user_sales_person(user=None):
	"""Returns the valid Sales Person doc name for the given user (default: session user)."""
	if not user:
		user = frappe.session.user if frappe.session else None
	if not user or user == "Guest":
		return None

	from renewal_module import access
	emp = access.employee_of(user) if hasattr(access, "employee_of") else None
	if not emp:
		emp = (frappe.db.get_value("Employee", {"user_id": user}, "name")
			or frappe.db.get_value("Employee", {"company_email": user}, "name")
			or frappe.db.get_value("Employee", {"personal_email": user}, "name"))
	if emp:
		sp = frappe.db.get_value("Sales Person", {"employee": emp, "enabled": 1}, "name") or frappe.db.get_value("Sales Person", {"employee": emp}, "name")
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


def _get_sales_person_contact_info(sp_name):
	"""Returns (email_id, mobile_no) for a Sales Person from Sales Person doc or linked Employee / User."""
	if not sp_name:
		return ("", "")
	email = ""
	mobile = ""
	try:
		if frappe.db.exists("Sales Person", sp_name):
			sp_doc = frappe.get_doc("Sales Person", sp_name)
			email = sp_doc.get("email_id") or ""
			mobile = sp_doc.get("mobile_no") or sp_doc.get("contact_no") or ""
			emp_id = sp_doc.get("employee")
			if (not email or not mobile) and emp_id and frappe.db.exists("Employee", emp_id):
				emp_doc = frappe.get_doc("Employee", emp_id)
				if not email:
					email = emp_doc.get("company_email") or emp_doc.get("prefered_email") or emp_doc.get("personal_email") or ""
				if not mobile:
					mobile = emp_doc.get("cell_number") or emp_doc.get("mobile_no") or emp_doc.get("phone") or ""
	except Exception:
		pass

	if not email or not mobile:
		try:
			u_info = frappe.db.get_value("User", sp_name, ["email", "mobile_no"], as_dict=True)
			if u_info:
				if not email:
					email = u_info.get("email") or ""
				if not mobile:
					mobile = u_info.get("mobile_no") or ""
		except Exception:
			pass

	return (email or "", mobile or "")


@frappe.whitelist()
def save_cof_call(name, subject, start_date=None, start_timing=None, end_date=None, end_timing=None, status="Scheduled", direction="Outbound", duration=15, contact=None, description=None, doc_id=None, sales_person=None):
	"""Inserts or updates a Call List record linked to Customer Order Form."""
	if not name or not subject:
		frappe.throw(_("Name and subject are required"))

	start_date = start_date or frappe.utils.nowdate()
	start_timing = start_timing or ""
	end_date = end_date or start_date
	end_timing = end_timing or ""
	duration = frappe.utils.cint(duration) or 15

	cof = frappe.get_doc("Customer Order Form", name)

	# Resolve valid Customer docname for Dynamic Link name1 (related_to="Customer")
	cust_name = None
	if getattr(cof, "customer", None) and frappe.db.exists("Customer", cof.customer):
		cust_name = cof.customer
	elif getattr(cof, "customer_name", None) and frappe.db.exists("Customer", cof.customer_name):
		cust_name = cof.customer_name
	elif getattr(cof, "customer", None):
		cust_name = frappe.db.get_value("Customer", {"customer_name": cof.customer}, "name") or cof.customer
	elif getattr(cof, "customer_name", None):
		cust_name = frappe.db.get_value("Customer", {"customer_name": cof.customer_name}, "name") or cof.customer_name
	else:
		cust_name = ""

	# Resolve valid Sales Person
	sp = sales_person if (sales_person and frappe.db.exists("Sales Person", sales_person)) else None
	if not sp:
		sp = get_user_sales_person(frappe.session.user)
	if not sp and getattr(cof, "custom_sales_person", None) and frappe.db.exists("Sales Person", cof.custom_sales_person):
		sp = cof.custom_sales_person
	if not sp and getattr(cof, "sales_team", None):
		for st in cof.sales_team:
			st_sp = st.get("sales_person") if isinstance(st, dict) else getattr(st, "sales_person", None)
			if st_sp and frappe.db.exists("Sales Person", st_sp):
				sp = st_sp
				break
	if not sp and getattr(cof, "sales_person", None) and frappe.db.exists("Sales Person", cof.sales_person):
		sp = cof.sales_person

	sp_email, sp_mobile = _get_sales_person_contact_info(sp) if sp else ("", "")

	desc = (description or "").strip()
	contact = contact.strip() if contact is not None else None
	saved_contact = frappe.db.get_value("Call List", doc_id, "contact") if doc_id else None
	if contact and contact == saved_contact:
		contact_id = saved_contact
	else:
		contact_id = _resolve_call_contact(cof, contact, cof.customer, "Customer")
	if contact and not contact_id:
		desc = _add_contact_to_description(desc, contact)

	if doc_id and frappe.db.exists("Call List", doc_id):
		cl = frappe.get_doc("Call List", doc_id)
		cl.subject = subject
		cl.start_date = start_date
		cl.start_timing = start_timing
		if hasattr(cl, "end_date"):
			cl.end_date = end_date
		if hasattr(cl, "end_timing"):
			cl.end_timing = end_timing
		cl.status = status or "Scheduled"
		if hasattr(cl, "direction"):
			cl.direction = direction or "Outbound"
		cl.description = desc
		if contact is not None:
			cl.contact = contact_id
		if not cl.name1 or not frappe.db.exists("Customer", cl.name1):
			cl.related_to = "Customer"
			cl.name1 = cust_name
		if sp:
			cl.custom_sales_person = sp
			if not cl.get("sales_team") or len(cl.get("sales_team")) == 0:
				cl.append("sales_team", {
					"doctype": "Sales Team",
					"sales_person": sp,
					"team_name": sp,
					"allocated_percentage": 100,
					"mobile_no": sp_mobile or "",
					"email_id": sp_email or "",
				})
			else:
				cl.sales_team[0].sales_person = sp
				cl.sales_team[0].team_name = sp
				cl.sales_team[0].mobile_no = sp_mobile or ""
				cl.sales_team[0].email_id = sp_email or ""
		cl.save(ignore_permissions=True)
		frappe.db.commit()
		return {"success": True, "name": cl.name}
	else:
		data = {
			"doctype": "Call List",
			"custom_date": frappe.utils.nowdate(),
			"subject": subject,
			"start_date": start_date,
			"start_timing": start_timing,
			"end_date": end_date,
			"end_timing": end_timing,
			"status": status or "Scheduled",
			"direction": direction or "Outbound",
			"related_to": "Customer",
			"name1": cust_name,
			"contact": contact_id,
			"description": desc,
			"reference": "Customer Order Form",
			"reference_to": name,
			"duration": duration,
		}
		if sp:
			data["custom_sales_person"] = sp
			data["sales_team"] = [{
				"doctype": "Sales Team",
				"sales_person": sp,
				"team_name": sp,
				"allocated_percentage": 100,
				"mobile_no": sp_mobile or "",
				"email_id": sp_email or "",
			}]
		doc = frappe.get_doc(data)
		doc.insert(ignore_permissions=True)
		frappe.db.commit()
		return {"success": True, "name": doc.name}


@frappe.whitelist()
def save_cof_appointment(name, subject, scheduled_time, details=None, phone=None, email=None, participants=None, doc_id=None):
	"""Inserts or updates an Appointment linked to Customer Order Form."""
	if not name or not subject or not scheduled_time:
		frappe.throw(_("Subject and scheduled time are required"))

	scheduled_time = scheduled_time.replace("T", " ") if "T" in str(scheduled_time) else str(scheduled_time)

	parsed_participants = []
	if participants:
		if isinstance(participants, str):
			try:
				parsed_participants = json.loads(participants)
			except Exception:
				parsed_participants = [{"user": p.strip()} for p in participants.split(",") if p.strip()]
		elif isinstance(participants, list):
			parsed_participants = [{"user": p} if isinstance(p, str) else p for p in participants]

	if doc_id and frappe.db.exists("Appointment", doc_id):
		ap = frappe.get_doc("Appointment", doc_id)
		ap.subject = subject
		if hasattr(ap, "custom_subject"):
			ap.custom_subject = subject
		ap.scheduled_time = scheduled_time
		if hasattr(ap, "customer_phone_number") and phone:
			ap.customer_phone_number = phone
		if hasattr(ap, "customer_email") and email:
			ap.customer_email = email
		if hasattr(ap, "customer_details"):
			ap.customer_details = details or ""
		if hasattr(ap, "details"):
			ap.details = details or ""
		if hasattr(ap, "description"):
			ap.description = details or ""
		if parsed_participants and hasattr(ap, "custom_participants"):
			ap.set("custom_participants", parsed_participants)
		ap.save(ignore_permissions=True)
		frappe.db.commit()
		return {"success": True, "name": ap.name}
	else:
		cof = frappe.get_doc("Customer Order Form", name)
		user_email = frappe.session.user if (frappe.session and frappe.session.user and frappe.session.user != "Guest") else "admin@example.com"
		cust_email = email or getattr(cof, "contact_email", None) or user_email
		if not parsed_participants:
			parsed_participants = [{"user": frappe.session.user if (frappe.session and frappe.session.user and frappe.session.user != "Guest") else "Administrator"}]

		data = {
			"doctype": "Appointment",
			"appointment_with": "Customer",
			"party": cof.customer_name or cof.customer or "",
			"subject": subject,
			"customer_name": cof.customer_name or cof.customer or "",
			"customer_phone_number": phone or getattr(cof, "contact_mobile", "") or "",
			"customer_email": cust_email,
			"customer_details": details or "",
			"details": details or "",
			"description": details or "",
			"scheduled_time": scheduled_time,
			"status": "Open",
			"reference": "Customer Order Form",
			"reference_to": name,
		}
		if parsed_participants:
			data["custom_participants"] = parsed_participants
		doc = frappe.get_doc(data)
		doc.insert(ignore_permissions=True)
		frappe.db.commit()
		return {"success": True, "name": doc.name}


@frappe.whitelist()
def save_cof_task(name, subject, priority="Medium", exp_end_date=None, description=None, users=None, doc_id=None):
	"""Inserts or updates a Task linked to Customer Order Form."""
	if not name or not subject:
		frappe.throw(_("Name and subject are required"))

	if exp_end_date:
		exp_end_date = exp_end_date.replace("T", " ") if "T" in str(exp_end_date) else str(exp_end_date)

	parsed_users = []
	if users:
		if isinstance(users, str):
			try:
				parsed_users = json.loads(users)
			except Exception:
				parsed_users = [{"user": u.strip()} for u in users.split(",") if u.strip()]
		elif isinstance(users, list):
			parsed_users = [{"user": u} if isinstance(u, str) else u for u in users]
	if not parsed_users:
		current_user = frappe.session.user if (frappe.session and frappe.session.user and frappe.session.user != "Guest") else "Administrator"
		parsed_users = [{"user": current_user}]

	if doc_id and frappe.db.exists("Task", doc_id):
		tk = frappe.get_doc("Task", doc_id)
		tk.subject = subject
		tk.priority = priority or "Medium"
		if exp_end_date:
			tk.exp_end_date = exp_end_date
		tk.description = description or ""
		if parsed_users and hasattr(tk, "custom_users"):
			tk.set("custom_users", parsed_users)
		tk.save(ignore_permissions=True)
		frappe.db.commit()
		return {"success": True, "name": tk.name}
	else:
		data = {
			"doctype": "Task",
			"subject": subject,
			"priority": priority or "Medium",
			"description": description or "",
			"reference": "Customer Order Form",
			"reference_to": name,
			"status": "Open",
		}
		if exp_end_date:
			data["exp_end_date"] = exp_end_date
		if parsed_users:
			data["custom_users"] = parsed_users
		doc = frappe.get_doc(data)
		doc.insert(ignore_permissions=True)
		frappe.db.commit()
		return {"success": True, "name": doc.name}


@frappe.whitelist()
def get_cof_activities(name):
	"""Returns all notes, calls, appointments, tasks, comments, and audit logs for Customer Order Form."""
	if not name:
		return {}

	# Notes
	n_rows = []
	if frappe.db.exists("DocType", "CRM Note"):
		n_rows = frappe.get_all(
			"CRM Note",
			filters={"parent": name, "parenttype": "Customer Order Form"},
			fields=["name", "note", "added_by", "added_on"],
			order_by="added_on desc",
		)

	# Calls
	c_rows = []
	if frappe.db.exists("DocType", "Call List"):
		c_rows = frappe.db.sql("""
			SELECT name, owner, creation, subject, status, start_date, start_timing, end_date, end_timing, description, direction, name1, contact, custom_sales_person
			FROM `tabCall List`
			WHERE reference = 'Customer Order Form' AND reference_to = %(name)s
			ORDER BY creation DESC
			LIMIT 100
		""", {"name": name}, as_dict=True)

	# Appointments
	a_rows = []
	if frappe.db.exists("DocType", "Appointment"):
		a_rows = frappe.db.sql("""
			SELECT name, owner, creation, subject, status, scheduled_time, customer_details, customer_phone_number, customer_email, party, customer_name
			FROM `tabAppointment`
			WHERE reference = 'Customer Order Form' AND reference_to = %(name)s
			ORDER BY creation DESC
			LIMIT 100
		""", {"name": name}, as_dict=True)

	# Tasks
	t_rows = []
	if frappe.db.exists("DocType", "Task"):
		t_rows = frappe.db.sql("""
			SELECT name, owner, creation, subject, status, priority, exp_end_date, description
			FROM `tabTask`
			WHERE reference = 'Customer Order Form' AND reference_to = %(name)s
			ORDER BY creation DESC
			LIMIT 100
		""", {"name": name}, as_dict=True)

	# Comments
	comm_rows = []
	if frappe.db.exists("DocType", "Comment"):
		comm_rows = frappe.get_all(
			"Comment",
			filters={"reference_doctype": "Customer Order Form", "reference_name": name, "comment_type": "Comment"},
			fields=["name", "content", "owner", "creation"],
			order_by="creation desc",
			limit_page_length=100,
		)

	all_users = set()
	for n in n_rows:
		if n.get("added_by"): all_users.add(n.added_by)
	for cl in c_rows:
		if cl.get("owner"): all_users.add(cl.owner)
	for ap in a_rows:
		if ap.get("owner"): all_users.add(ap.owner)
	for tk in t_rows:
		if tk.get("owner"): all_users.add(tk.owner)
	for c in comm_rows:
		if c.get("owner"): all_users.add(c.owner)

	user_map = {}
	if all_users:
		u_data = frappe.get_all("User", filters={"name": ["in", list(all_users)]}, fields=["name", "full_name"])
		user_map = {u.name: (u.full_name or u.name) for u in u_data}

	notes = []
	for n in n_rows:
		notes.append({
			"id": n.name,
			"name": n.name,
			"note": n.note or "",
			"by": user_map.get(n.added_by) or n.added_by,
			"owner": n.added_by,
			"creation": str(n.added_on or ""),
			"type": "Note",
		})

	calls = []
	contact_names = get_contact_full_names(cl.contact for cl in c_rows)
	for cl in c_rows:
		desc_text = cl.description or ""
		call_contact = ""
		m = re.search(r"(?:Contact Person|Contact):\s*([^\n\r]+)", desc_text)
		if m:
			call_contact = m.group(1).strip()
		calls.append({
			"id": cl.name,
			"name": cl.name,
			"subject": cl.subject or "Call",
			"status": cl.status or "Scheduled",
			"start_date": str(cl.start_date or ""),
			"start_timing": str(cl.start_timing or ""),
			"end_date": str(cl.end_date or ""),
			"end_timing": str(cl.end_timing or ""),
			"direction": cl.direction or "Outbound",
			"duration": 15,
			"name1": cl.name1 or "",
			"contact": cl.contact or "",
			# Calls logged before the contact was linked only have its name in the description
			"contact_name": contact_names.get(cl.contact) or call_contact,
			"description": desc_text,
			"custom_sales_person": cl.get("custom_sales_person") or "",
			"by": user_map.get(cl.owner) or cl.owner,
			"owner": cl.owner,
			"creation": str(cl.creation or ""),
			"type": "Call",
		})

	appointments = []
	for ap in a_rows:
		appointments.append({
			"id": ap.name,
			"name": ap.name,
			"subject": ap.subject or "Appointment",
			"status": ap.status or "Open",
			"scheduled_time": str(ap.scheduled_time or ""),
			"details": ap.customer_details or "",
			"phone": ap.customer_phone_number or "",
			"email": ap.customer_email or "",
			"party": ap.party or ap.customer_name or "",
			"by": user_map.get(ap.owner) or ap.owner,
			"owner": ap.owner,
			"creation": str(ap.creation or ""),
			"type": "Appointment",
		})

	tasks = []
	for tk in t_rows:
		tasks.append({
			"id": tk.name,
			"name": tk.name,
			"subject": tk.subject or "Task",
			"status": tk.status or "Open",
			"priority": tk.priority or "Medium",
			"exp_end_date": str(tk.exp_end_date or ""),
			"description": tk.description or "",
			"by": user_map.get(tk.owner) or tk.owner,
			"owner": tk.owner,
			"creation": str(tk.creation or ""),
			"type": "Task",
		})

	comments = []
	for c in comm_rows:
		comments.append({
			"id": c.name,
			"name": c.name,
			"content": c.content or "",
			"by": user_map.get(c.owner) or c.owner,
			"owner": c.owner,
			"creation": str(c.creation),
			"type": "Comment",
		})

	# Audit Logs
	audit_logs = []
	try:
		vers = frappe.db.get_all(
			"Version",
			filters={"ref_doctype": "Customer Order Form", "docname": name},
			fields=["name", "data", "owner", "creation"],
			order_by="creation desc", limit=30
		)
		for v in vers:
			v_data = json.loads(v.data or "{}")
			changed = v_data.get("changed") or []
			lines = []
			for ch in changed:
				lines.append(f"• {ch[0]}: '{ch[1] or '—'}' → '{ch[2] or '—'}'")
			content = "\n".join(lines) if lines else "Document updated"
			audit_logs.append({
				"subject": "Customer Order Form updated",
				"owner": user_map.get(v.owner) or frappe.utils.get_fullname(v.owner) or v.owner,
				"creation": str(v.creation),
				"content": content
			})
	except Exception:
		pass

	doc_meta = frappe.db.get_value("Customer Order Form", name, ["owner", "creation", "quotation_id"], as_dict=True)
	if doc_meta:
		audit_logs.append({
			"subject": "COF created",
			"owner": frappe.utils.get_fullname(doc_meta.owner) or doc_meta.owner,
			"creation": str(doc_meta.creation),
			"content": f"Created from quotation {doc_meta.quotation_id}" if doc_meta.quotation_id else "Document created"
		})

	return {
		"notes": notes,
		"calls": calls,
		"appointments": appointments,
		"tasks": tasks,
		"comments": comments,
		"audit_logs": audit_logs,
		"history": build_cof_history_logs(name),
	}


@frappe.whitelist()
def get_new_cof_meta(quotation=None):
	"""
	Returns metadata and quotation information for the New Customer Order Form wizard.
	"""
	user = frappe.session.user
	user_fullname = frappe.utils.get_fullname(user) or user

	# Approver: default to sales manager or Suresh M. or current user's reports_to
	approver = "Suresh M."
	try:
		emp = frappe.db.get_value("Employee", {"user_id": user}, ["reports_to"], as_dict=True)
		if emp and emp.reports_to:
			mgr_user = frappe.db.get_value("Employee", emp.reports_to, "user_id")
			if mgr_user:
				approver = frappe.utils.get_fullname(mgr_user) or approver
	except Exception:
		pass

	# Available Quotations
	quotations = []
	try:
		q_filters = {"docstatus": ["<", 2]}
		quotations = frappe.get_all(
			"Quotation",
			filters=q_filters,
			fields=["name", "party_name", "customer_name", "grand_total", "net_total", "status", "transaction_date"],
			order_by="modified desc",
			limit=40
		)
	except Exception:
		pass

	# Tax templates
	tax_templates = ["Output GST In-state - 64NS TG", "Output GST Out-state - 64NS TG"]
	try:
		templates = frappe.get_all("Sales Taxes and Charges Template", fields=["name"], limit=20)
		if templates:
			tax_templates = [t.name for t in templates]
	except Exception:
		pass

	# Companies
	companies = []
	try:
		comp_rows = frappe.get_all("Company", fields=["name"], limit=10)
		if comp_rows:
			companies = [c.name for c in comp_rows]
	except Exception:
		pass

	# Preloaded Quotation details
	quote_data = None
	target_qtn = quotation
	if not target_qtn and quotations:
		confirmed = [q for q in quotations if q.get("status") in ["Confirmed", "Ordered"]]
		target_qtn = confirmed[0]["name"] if confirmed else quotations[0]["name"]

	if target_qtn and frappe.db.exists("Quotation", target_qtn):
		try:
			qdoc = frappe.get_doc("Quotation", target_qtn)
			cust_name = qdoc.get("party_name") or qdoc.get("customer_name") or ""
			cust_title = qdoc.get("customer_name") or cust_name

			# Items
			raw_items = qdoc.get("items") or []
			items = []

			# Fetch Supplier Quotations linked to opportunity or quotation
			opp_name = qdoc.get("opportunity")
			sq_lookup = {}
			sq_default = None
			try:
				sq_conditions = []
				sq_vals = []
				if opp_name:
					sq_conditions.append("sq.opportunity = %s")
					sq_vals.append(opp_name)
				if target_qtn:
					sq_conditions.append("sq.quotation_id = %s")
					sq_vals.append(target_qtn)

				if sq_conditions:
					sq_rows = frappe.db.sql(f"""
						SELECT sq.name as sq_name, sq.supplier, sqi.item_code, sqi.rate, sqi.opportunity_item, sqi.recommended_
						FROM `tabSupplier Quotation` sq
						JOIN `tabSupplier Quotation Item` sqi ON sqi.parent = sq.name
						WHERE ({" OR ".join(sq_conditions)}) AND sq.docstatus < 2
						ORDER BY sqi.recommended_ DESC, sq.modified DESC
					""", tuple(sq_vals), as_dict=True)

					for r in sq_rows:
						if not sq_default:
							sq_default = r.sq_name
						if r.opportunity_item and r.opportunity_item not in sq_lookup:
							sq_lookup[r.opportunity_item] = r
						if r.item_code and r.item_code not in sq_lookup:
							sq_lookup[r.item_code] = r
			except Exception as e:
				frappe.log_error("Error fetching SQ for COF meta", str(e))

			# Quotation Item has no ORC fields: read them from the opportunity's ORC
			orc_rows = match_orc_items(opp_name, raw_items)
			for it, orc_row in zip(raw_items, orc_rows):
				qty = flt(it.get("qty") or 1)
				rate = flt(it.get("rate") or 0)
				sell = flt(it.get("amount") or (qty * rate))
				orc_amt = orc_row["orc_amount"] if orc_row else 0.0
				deliv = "Hardware"
				ig = str(it.get("item_group") or "").lower()
				iname = str(it.get("item_name") or it.get("item_code") or "").lower()
				if "sub" in ig or "support" in iname or "service" in ig:
					deliv = "Subscription"
				elif "cloud" in ig or "cloud" in iname:
					deliv = "Cloud service"
				elif "licen" in ig or "licen" in iname:
					deliv = "Perpetual license"

				item_code = it.get("item_code") or ""
				opp_item_id = it.get("opportunity_item") or it.get("name")
				matched_sq = sq_lookup.get(opp_item_id) or sq_lookup.get(item_code)

				sq_name = it.get("supplier_quotation")
				if not sq_name and matched_sq:
					sq_name = matched_sq.get("sq_name")
				elif not sq_name and sq_default:
					sq_name = sq_default

				if sq_name and not frappe.db.exists("Supplier Quotation", sq_name):
					sq_name = ""

				sq_rate = matched_sq.get("rate") if matched_sq else None
				buy_rate = flt(it.get("purchase_rate") or sq_rate or 0)
				if not buy_rate and rate:
					buy_rate = flt(rate * 0.7)
				buy = flt(it.get("purchase_amount") or (qty * buy_rate))

				items.append({
					"item_code": item_code,
					"name": it.get("item_name") or item_code or "Item",
					"desc": it.get("description") or it.get("item_name") or "",
					"brand": it.get("brand") or "Fortinet",
					"type": it.get("opportunity_type") or "New",
					"deliv": deliv,
					"sq": sq_name or "",
					"uom": it.get("uom") or "Nos",
					"conversion_factor": flt(it.get("conversion_factor") or 1.0) or 1.0,
					"qty": qty,
					"rate": rate,
					"buy": buy_rate,
					"orc": orc_amt,
					"orc_id": orc_row["orc_id"] if orc_row else "",
					"opportunity_item": it.get("opportunity_item") or ""
				})

			# Contacts
			quotation_contacts = []
			customer_contacts = []
			seen_contact_ids = set()

			# 1. Active Quotation contacts (from qdoc.contact_list)
			for c in (qdoc.get("contact_list") or []):
				c_user = c.get("user_name") or c.get("name") or ""
				full_name = c_user
				email = c.get("email_id") or ""
				phone = c.get("mobile_no") or ""
				role = c.get("designation") or "Contact"
				if c_user and frappe.db.exists("Contact", c_user):
					c_doc = frappe.get_doc("Contact", c_user)
					full_name = f"{c_doc.first_name or ''} {c_doc.last_name or ''}".strip() or c_user
					email = email or c_doc.email_id or ""
					phone = phone or c_doc.mobile_no or ""
					role = role or c_doc.designation or "Contact"

				c_words = [w for w in re.sub(r"[^a-zA-Z0-9\s]", "", full_name).split() if w]
				initials = (c_words[0][0] + (c_words[1][0] if len(c_words) > 1 else "")).upper() if c_words else "CT"
				seen_contact_ids.add(c_user)
				seen_contact_ids.add(full_name)
				is_prim = bool(cint(c.get("poc") or 0)) or (c_user == qdoc.get("contact_person"))
				item_dict = {
					"name": c_user or full_name,
					"docname": c_user,
					"full_name": full_name,
					"initials": initials,
					"role": role,
					"email": email,
					"phone": phone,
					"is_primary": is_prim,
					"selected": True
				}
				quotation_contacts.append(item_dict)
				customer_contacts.append(dict(item_dict))

			# If contact_list was empty but contact_person exists
			if not quotation_contacts and qdoc.get("contact_person") and frappe.db.exists("Contact", qdoc.get("contact_person")):
				cp = frappe.get_doc("Contact", qdoc.get("contact_person"))
				fn = f"{cp.first_name or ''} {cp.last_name or ''}".strip() or cp.name
				c_words = [w for w in re.sub(r"[^a-zA-Z0-9\s]", "", fn).split() if w]
				initials = (c_words[0][0] + (c_words[1][0] if len(c_words) > 1 else "")).upper() if c_words else "CT"
				seen_contact_ids.add(cp.name)
				seen_contact_ids.add(fn)
				item_dict = {
					"name": cp.name,
					"docname": cp.name,
					"full_name": fn,
					"initials": initials,
					"role": cp.designation or "Contact",
					"email": cp.email_id or "",
					"phone": cp.mobile_no or "",
					"is_primary": True,
					"selected": True
				}
				quotation_contacts.append(item_dict)
				customer_contacts.append(dict(item_dict))

			# 2. Customer linked contacts (available to select in modal)
			if cust_name:
				c_rows = frappe.db.sql("""
					SELECT c.name, c.first_name, c.last_name, c.email_id, c.mobile_no, c.phone, c.designation, c.is_primary_contact
					FROM `tabDynamic Link` dl
					JOIN `tabContact` c ON c.name = dl.parent
					WHERE dl.link_doctype = 'Customer' AND dl.link_name = %s
				""", (cust_name,), as_dict=True)
				for cr in c_rows:
					if cr.name in seen_contact_ids:
						continue
					seen_contact_ids.add(cr.name)
					fn = f"{cr.get('first_name') or ''} {cr.get('last_name') or ''}".strip() or cr.name
					c_words = [w for w in re.sub(r"[^a-zA-Z0-9\s]", "", fn).split() if w]
					initials = (c_words[0][0] + (c_words[1][0] if len(c_words) > 1 else "")).upper() if c_words else "CT"
					is_prim = bool(cint(cr.get("is_primary_contact") or 0)) and not any(x.get("is_primary") for x in quotation_contacts)
					is_sel = not quotation_contacts
					c_item = {
						"name": cr.name,
						"docname": cr.name,
						"full_name": fn,
						"initials": initials,
						"role": cr.get("designation") or "Contact",
						"email": cr.get("email_id") or "",
						"phone": cr.get("mobile_no") or cr.get("phone") or "",
						"is_primary": is_prim,
						"selected": is_sel
					}
					customer_contacts.append(c_item)
					if not quotation_contacts:
						quotation_contacts.append(c_item)

			if quotation_contacts and not any(x.get("is_primary") for x in quotation_contacts):
				quotation_contacts[0]["is_primary"] = True
				quotation_contacts[0]["selected"] = True

			# Addresses (Customer & Quotation)
			customer_addresses = []
			seen_addr_names = set()

			def format_addr_line(ar):
				parts = [ar.get("address_line1"), ar.get("address_line2"), ar.get("city"), ar.get("state"), ar.get("pincode")]
				return ", ".join(filter(None, [p.strip() for p in parts if p and p.strip()]))

			def clean_html_line(text):
				return re.sub(r"<[^>]+>", ", ", text or "").replace("\n", ", ").strip(", ")

			if cust_name:
				a_rows = frappe.db.sql("""
					SELECT a.name, a.address_title, a.address_line1, a.address_line2, a.city, a.state, a.pincode, a.address_type, a.is_primary_address, a.is_shipping_address, a.gstin
					FROM `tabDynamic Link` dl
					JOIN `tabAddress` a ON a.name = dl.parent
					WHERE dl.link_doctype = 'Customer' AND dl.link_name = %s
				""", (cust_name,), as_dict=True)
				for ar in a_rows:
					seen_addr_names.add(ar.name)
					disp = format_addr_line(ar)
					customer_addresses.append({
						"name": ar.name,
						"title": ar.get("address_title") or ar.name,
						"display": disp,
						"line": disp,
						"gstin": ar.get("gstin") or "",
						"type": ar.get("address_type") or "Billing",
						"is_primary": bool(cint(ar.get("is_primary_address") or 0)),
						"is_shipping": bool(cint(ar.get("is_shipping_address") or 0))
					})

			# Ensure quotation's customer_address and shipping_address_name are present in customer_addresses
			for addr_id, is_ship, q_disp in [
				(qdoc.get("customer_address"), False, qdoc.get("address_display")),
				(qdoc.get("shipping_address_name"), True, qdoc.get("shipping_address"))
			]:
				if addr_id and addr_id not in seen_addr_names:
					seen_addr_names.add(addr_id)
					if frappe.db.exists("Address", addr_id):
						ar = frappe.get_doc("Address", addr_id).as_dict()
						disp = format_addr_line(ar)
						customer_addresses.append({
							"name": ar.name,
							"title": ar.get("address_title") or ar.name,
							"display": disp,
							"line": disp,
							"gstin": ar.get("gstin") or "",
							"type": ar.get("address_type") or ("Shipping" if is_ship else "Billing"),
							"is_primary": bool(cint(ar.get("is_primary_address") or 0)),
							"is_shipping": bool(cint(ar.get("is_shipping_address") or 0))
						})
					elif q_disp:
						disp = clean_html_line(q_disp)
						customer_addresses.append({
							"name": addr_id,
							"title": addr_id,
							"display": disp,
							"line": disp,
							"gstin": "",
							"type": "Shipping" if is_ship else "Billing",
							"is_primary": False,
							"is_shipping": is_ship
						})

			billing_address = None
			if qdoc.get("customer_address"):
				billing_address = next((a for a in customer_addresses if a["name"] == qdoc.get("customer_address")), None)
			if not billing_address and customer_addresses:
				billing_address = next((a for a in customer_addresses if a.get("is_primary")), customer_addresses[0])

			shipping_address = None
			if qdoc.get("shipping_address_name"):
				shipping_address = next((a for a in customer_addresses if a["name"] == qdoc.get("shipping_address_name")), None)
			if not shipping_address:
				shipping_address = billing_address

			# Company Addresses
			comp_name = qdoc.get("company") or (companies[0] if companies else "")
			company_addresses = []
			company_address = None
			if comp_name:
				comp_links = frappe.get_all(
					"Dynamic Link",
					filters={"link_doctype": "Company", "link_name": comp_name, "parenttype": "Address"},
					fields=["parent"]
				)
				if comp_links:
					ca_names = [l.parent for l in comp_links if l.parent]
					ca_rows = frappe.get_all(
						"Address",
						filters={"name": ["in", ca_names]},
						fields=["name", "address_title", "address_line1", "address_line2", "city", "state", "pincode", "gstin", "is_primary_address"]
					)
					for ad in ca_rows:
						parts = [ad.address_line1, ad.address_line2, ad.city, f"{ad.state or ''} {ad.pincode or ''}".strip()]
						disp = ", ".join([p.strip() for p in parts if p and p.strip()]).strip(", ")
						item_dict = {
							"name": ad.name,
							"title": ad.address_title or comp_name,
							"display": disp or ad.name,
							"line": disp or ad.name,
							"gstin": ad.get("gstin") or "",
							"is_primary": bool(ad.is_primary_address)
						}
						company_addresses.append(item_dict)
						if ad.is_primary_address and not company_address:
							company_address = item_dict

			if not company_address:
				company_address = company_addresses[0] if company_addresses else {
					"name": "",
					"title": comp_name,
					"display": "Madhapur, Hyderabad, Telangana 500081",
					"line": "Madhapur, Hyderabad, Telangana 500081",
					"gstin": "36AAACZ3151C1ZO",
					"is_primary": True
				}
				if not company_addresses:
					company_addresses = [company_address]

			# Files / Attachments
			files = []
			f_rows = frappe.get_all("File", filters={"attached_to_doctype": "Quotation", "attached_to_name": target_qtn}, fields=["file_name", "file_url", "file_size"])
			for f in f_rows:
				files.append({
					"file_name": f.file_name,
					"file_url": f.file_url,
					"file_size": f"{round((f.file_size or 102400) / 1024)} KB"
				})

			quote_data = {
				"quotation_id": qdoc.name,
				"subject": qdoc.get("subject") or qdoc.get("title") or "",
				"customer": cust_name,
				"customer_title": cust_title,
				"opportunity": qdoc.get("opportunity") or "",
				"sales_person": qdoc.get("custom_sales_person") or qdoc.get("sales_person") or user_fullname,
				"company": comp_name,
				"company_address_line": company_address.get("display") if company_address else "Madhapur, Hyderabad, Telangana 500081",
				"items": items,
				"contacts": quotation_contacts,
				"customer_contacts": customer_contacts,
				"billing_address": billing_address,
				"shipping_address": shipping_address,
				"company_address": company_address,
				"customer_addresses": customer_addresses,
				"company_addresses": company_addresses,
				"addresses": customer_addresses,
				"selected_billing_address": billing_address.get("name") if billing_address else "",
				"selected_shipping_address": shipping_address.get("name") if shipping_address else "",
				"files": files,
				"tax_template": qdoc.get("taxes_and_charges") or (tax_templates[0] if tax_templates else ""),
				"payment_terms_template": qdoc.get("payment_terms_template") or "",
				"terms": qdoc.get("terms") or "",
				"payment_schedule": [ps.as_dict() for ps in (qdoc.get("payment_schedule") or [])],
				"custom_payment_terms": [c.as_dict() for c in (qdoc.get("custom_payment_terms") or [])],
				"custom_payment_terms_reason": qdoc.get("custom_payment_terms_reason") or ""
			}
		except Exception as e:
			frappe.log_error(f"Error fetching quote data in get_new_cof_meta: {str(e)}")

	return {
		"current_user": {
			"fullname": user_fullname,
			"email": user
		},
		"approver": approver,
		"quotations": quotations,
		"tax_templates": tax_templates,
		"companies": companies,
		"quote_data": quote_data
	}


def _set_new_cof_totals(doc_dict, quotation):
	"""Fill quantity, tax rows and totals of a new COF from its items and tax template."""
	q = quotation or frappe._dict()
	conv = flt(q.get("conversion_rate")) or 1.0
	template = doc_dict.get("taxes_and_charges") or q.get("taxes_and_charges")

	# Use the quotation's own tax rows unless another template was picked in the wizard
	if q.get("taxes") and template == q.get("taxes_and_charges"):
		source_rows = q.get("taxes")
		tax_category = q.get("tax_category")
	elif template and frappe.db.exists("Sales Taxes and Charges Template", template):
		tmpl = frappe.get_doc("Sales Taxes and Charges Template", template)
		source_rows = tmpl.get("taxes") or []
		tax_category = tmpl.get("tax_category")
	else:
		source_rows, tax_category = [], q.get("tax_category")

	net = 0.0
	for it in doc_dict["items"]:
		it["base_rate"] = flt(it["rate"] * conv, 2)
		it["base_amount"] = flt(it["amount"] * conv, 2)
		net += flt(it["amount"])
	net = flt(net, 2)

	running = net
	taxes = []
	for t in source_rows:
		amount = flt(t.get("tax_amount"), 2) if t.get("charge_type") == "Actual" else flt(net * flt(t.get("rate")) / 100, 2)
		running = flt(running + amount, 2)
		taxes.append({
			"doctype": "Sales Taxes and Charges",
			"charge_type": t.get("charge_type"),
			"account_head": t.get("account_head"),
			"description": t.get("description"),
			"cost_center": t.get("cost_center"),
			"account_currency": t.get("account_currency"),
			"gst_tax_type": t.get("gst_tax_type"),
			"rate": flt(t.get("rate")),
			"tax_amount": amount,
			"tax_amount_after_discount_amount": amount,
			"total": running,
			"base_tax_amount": flt(amount * conv, 2),
			"base_tax_amount_after_discount_amount": flt(amount * conv, 2),
			"base_total": flt(running * conv, 2),
		})

	doc_dict.update({
		"taxes_and_charges": template or None,
		"tax_category": tax_category or None,
		"taxes": taxes,
		"total_quantity": sum(flt(it["qty"]) for it in doc_dict["items"]),
	})
	for field in ("currency", "conversion_rate", "selling_price_list", "price_list_currency", "plc_conversion_rate"):
		if q.get(field):
			doc_dict[field] = q.get(field)

	tax_total = flt(running - net, 2)
	for field, value in (
		("total", net),
		("net_total", net),
		("total_taxes_and_charges", tax_total),
		("grand_total", running),
		("rounded_total", rounded(running)),
	):
		doc_dict[field] = value
		doc_dict["base_" + field] = flt(value * conv, 2)


def _new_cof_sales_team(quotation, sales_person, amount):
	"""Sales Team of a new COF: the quotation's rows, else its sales person at 100%."""
	rows = [
		{f: r.get(f) for f in ("sales_person", "team_name", "contact_no", "mobile_no", "email_id", "commission_rate", "allocated_percentage")}
		for r in ((quotation.get("sales_team") if quotation else None) or [])
		if r.get("sales_person")
	]
	if not rows and sales_person:
		email, mobile = _get_sales_person_contact_info(sales_person)
		rows = [{"sales_person": sales_person, "contact_no": mobile, "mobile_no": mobile, "email_id": email, "allocated_percentage": 100.0}]
	for r in rows:
		r["doctype"] = "Sales Team"
		r["allocated_amount"] = flt(amount * flt(r["allocated_percentage"]) / 100, 2)
	return rows


@frappe.whitelist()
def create_new_cof(data):
	"""
	Creates a new Customer Order Form document from the New COF wizard.
	"""
	if not frappe.has_permission("Customer Order Form", "write"):
		frappe.throw(_("Not permitted to create Customer Order Forms"), frappe.PermissionError)

	if isinstance(data, str):
		data = json.loads(data)

	po_no = (data.get("po_no") or "").strip()
	raw_p = (data.get("priority") or "").strip()
	priority_map = {
		"Normal": "Normal [10 Days]",
		"Low": "Normal [10 Days]",
		"Medium": "Medium [1 Week]",
		"High": "High [3-4 Days]",
		"Urgent": "Same Day [Today]",
		"Same Day": "Same Day [Today]",
		"Offer": "Offer Priority",
		"Back to Back": "Back to Back [4-6 Weeks]",
	}
	valid_priorities = [
		"",
		"Normal [10 Days]",
		"Medium [1 Week]",
		"High [3-4 Days]",
		"Same Day [Today]",
		"Offer Priority",
		"Back to Back [4-6 Weeks]",
	]
	priority = raw_p if raw_p in valid_priorities else priority_map.get(raw_p, "Medium [1 Week]")
	customer = data.get("customer")
	qtn_id = data.get("quotation_id")
	company = data.get("company") or "64 Network Security Pvt Ltd - TG"
	tax_template = data.get("tax_template") or ""
	action = data.get("action") or "draft"

	# Validate mandatory Customer PO Attachment
	po_att = data.get("po_attachment") or {}
	file_url = po_att.get("file_url") or ""
	if not file_url and not (po_att.get("name") or po_att.get("file_name")):
		frappe.throw(_("Customer PO attachment is mandatory to create Customer Order Form."))

	sp_input = data.get("sales_person") or frappe.utils.get_fullname(frappe.session.user)
	valid_sp = sp_input if (sp_input and frappe.db.exists("Sales Person", sp_input)) else None
	if not valid_sp and qtn_id:
		q_sp = frappe.db.get_value("Quotation", qtn_id, "custom_sales_person") or frappe.db.get_value("Quotation", qtn_id, "sales_person")
		if q_sp and frappe.db.exists("Sales Person", q_sp):
			valid_sp = q_sp
	if not valid_sp:
		emp_sp = frappe.db.get_value("Sales Person", {"user_id": frappe.session.user}, "name")
		valid_sp = emp_sp or frappe.db.get_value("Sales Person", {"enabled": 1}, "name")

	doc_dict = {
		"doctype": "Customer Order Form",
		"customer": customer,
		"customer_name": data.get("customer_name") or customer,
		"quotation_id": qtn_id,
		"customers_purchase_order": po_no,
		"po_ref_number": po_no,
		"custom_po_attachment": file_url,
		"priority": priority,
		"company_name": company,
		"custom_sales_person": valid_sp,
		"sales_person": sp_input or (valid_sp or ""),
		"customer_address": data.get("bill_address_name") or None,
		"address": data.get("bill_address_text") or "",
		"shipping_address_name": data.get("ship_address_name") or None,
		"shipping_address": data.get("ship_address_text") or "",
		"company_address": data.get("company_address_name") or None,
		"company_address_display": data.get("company_address_text") or "",
		"taxes_and_charges": tax_template,
		"payment_terms_template": data.get("payment_terms_template") or None,
		"terms": data.get("terms") or "",
		"description": data.get("note") or "",
		"subject": (data.get("subject") or "").strip(),
		"workflow_state": "Draft",
		"status": "Draft",
		"docstatus": 0
	}

	# Items
	raw_items = data.get("items") or []
	items = []

	# Pre-load available Supplier Quotations for quotation or opportunity as fallback
	sq_lookup = {}
	sq_default = None
	opp_name = frappe.db.get_value("Quotation", qtn_id, "opportunity") if qtn_id else None
	try:
		sq_conditions = []
		sq_vals = []
		if opp_name:
			sq_conditions.append("sq.opportunity = %s")
			sq_vals.append(opp_name)
		if qtn_id:
			sq_conditions.append("sq.quotation_id = %s")
			sq_vals.append(qtn_id)

		if sq_conditions:
			sq_rows = frappe.db.sql(f"""
				SELECT sq.name as sq_name, sq.supplier, sqi.item_code, sqi.rate, sqi.opportunity_item, sqi.recommended_
				FROM `tabSupplier Quotation` sq
				JOIN `tabSupplier Quotation Item` sqi ON sqi.parent = sq.name
				WHERE ({" OR ".join(sq_conditions)}) AND sq.docstatus < 2
				ORDER BY sqi.recommended_ DESC, sq.modified DESC
			""", tuple(sq_vals), as_dict=True)

			for r in sq_rows:
				if not sq_default:
					sq_default = r.sq_name
				if r.opportunity_item and r.opportunity_item not in sq_lookup:
					sq_lookup[r.opportunity_item] = r
				if r.item_code and r.item_code not in sq_lookup:
					sq_lookup[r.item_code] = r
	except Exception as e:
		frappe.log_error("Error resolving SQ fallback in create_new_cof", str(e))

	for it, orc_row in zip(raw_items, match_orc_items(opp_name, raw_items)):
		item_code = it.get("item_code") or it.get("name") or "Item"
		qty = flt(it.get("qty") or 1)
		rate = flt(it.get("rate") or 0)
		buy_rate = flt(it.get("buy") or it.get("purchase_rate") or 0)
		orc_amt = orc_row["orc_amount"] if orc_row else flt(it.get("orc") or it.get("orc_amount") or 0)

		sq_candidate = it.get("sq") or it.get("supplier_quotation")
		if sq_candidate in ("—", "None", "undefined", "", None):
			sq_candidate = None

		# Check if sq_candidate exists in Supplier Quotation doctype
		if sq_candidate and not frappe.db.exists("Supplier Quotation", sq_candidate):
			sq_candidate = None

		# If still not valid, look up from quotation/opportunity
		if not sq_candidate:
			matched_sq = sq_lookup.get(it.get("opportunity_item")) or sq_lookup.get(item_code)
			if matched_sq:
				sq_candidate = matched_sq.get("sq_name")
				if not buy_rate and matched_sq.get("rate"):
					buy_rate = flt(matched_sq.get("rate"))
			elif sq_default:
				sq_candidate = sq_default

		# Final verify exists in database
		if sq_candidate and not frappe.db.exists("Supplier Quotation", sq_candidate):
			sq_candidate = None

		uom = it.get("uom") or (frappe.db.get_value("Item", item_code, "stock_uom") if (item_code and frappe.db.exists("Item", item_code)) else None) or "Nos"
		conversion_factor = flt(it.get("conversion_factor") or 1.0) or 1.0

		items.append({
			"doctype": "Customer Order Form Item",
			"item_code": item_code,
			"item_name": it.get("name") or it.get("item_code") or "Item",
			"description": it.get("desc") or it.get("description") or "",
			"brand": it.get("brand") or "",
			"opportunity_type": it.get("type") or "New",
			"uom": uom,
			"stock_uom": uom,
			"conversion_factor": conversion_factor,
			"qty": qty,
			"rate": rate,
			"amount": qty * rate,
			"purchase_rate": buy_rate,
			"purchase_amount": qty * buy_rate,
			"orc": 1 if orc_amt > 0 else 0,
			"orc_amount": orc_amt,
			"orc_id": orc_row["orc_id"] if orc_row else None,
			"supplier_quotation": sq_candidate
		})
	doc_dict["items"] = items

	# Taxes, totals and sales team come from the linked quotation
	quotation = frappe.get_doc("Quotation", qtn_id) if qtn_id else None
	_set_new_cof_totals(doc_dict, quotation)
	doc_dict["sales_team"] = _new_cof_sales_team(quotation, valid_sp, doc_dict["base_rounded_total"])

	# Contacts
	raw_contacts = data.get("contacts") or []
	contact_list = []
	primary_c = None
	for c in raw_contacts:
		is_prim = bool(c.get("is_primary"))
		if is_prim and not primary_c:
			primary_c = c
		contact_list.append({
			"doctype": "Renewal Contacts",
			"user_name": c.get("docname") or c.get("name") or "",
			"email_id": c.get("email") or "",
			"mobile_no": c.get("phone") or "",
			"designation": c.get("role") or "",
			"poc": 1 if is_prim else 0
		})
	doc_dict["contact_list"] = contact_list

	if not primary_c and raw_contacts:
		primary_c = raw_contacts[0]
	if primary_c:
		doc_dict["contact_person"] = primary_c.get("docname") or primary_c.get("name") or None
		doc_dict["contact_display"] = primary_c.get("name") or ""
		doc_dict["contact_email"] = primary_c.get("email") or ""
		doc_dict["contact_mobile"] = primary_c.get("phone") or ""

	# Payment schedule
	raw_schedule = data.get("schedule") or []
	pay_schedule = []
	base_date = data.get("po_date") or data.get("del_date") or nowdate()

	# Fetch linked quotation's payment schedule if available
	qtn_sched = []
	if qtn_id and frappe.db.exists("Quotation", qtn_id):
		try:
			qtn_sched = frappe.get_all(
				"Payment Schedule",
				filters={"parent": qtn_id, "parenttype": "Quotation"},
				fields=["*"],
				order_by="idx asc"
			)
		except Exception:
			pass

	seen_dates = set()
	for idx, ps in enumerate(raw_schedule):
		# Resolve due_date
		due_d = ps.get("due_date")
		if not due_d and idx < len(qtn_sched) and qtn_sched[idx].get("due_date"):
			due_d = qtn_sched[idx].get("due_date")
		if not due_d:
			due_str = str(ps.get("due") or ps.get("description") or ps.get("label") or "")
			match = re.search(r"(\d+)\s*days?", due_str, re.I)
			days = int(match.group(1)) if match else (15 if "delivery" in due_str.lower() else 0)
			due_d = add_days(base_date, days)

		due_d_str = str(due_d)
		while due_d_str in seen_dates:
			due_d_str = str(add_days(due_d_str, 1))
		seen_dates.add(due_d_str)

		# Validate payment_term link: only set if valid doc exists
		p_term = ps.get("payment_term") or ps.get("label")
		if p_term and not frappe.db.exists("Payment Term", p_term):
			p_term = None

		# Calculate percentage & amount
		pct = flt(ps.get("pct") or ps.get("invoice_portion") or 0)
		amt = flt(ps.get("amt") or ps.get("payment_amount") or 0)
		if not amt and pct and doc_dict.get("grand_total"):
			amt = round(flt(doc_dict.get("grand_total")) * pct / 100.0, 2)

		# Description = milestone name (like the quotation: "Advance",
		# "On delivery (15 days)"), not the due text ("on order").
		lbl = str(ps.get("label") or ps.get("payment_term") or "").strip()
		due_txt = str(ps.get("due") or "").strip()
		if lbl and lbl != "Term":
			desc = lbl
			d_match = re.search(r"(\d+)\s*days?", due_txt, re.I)
			if d_match and not re.search(r"\d+\s*days?", lbl, re.I) and "advance" not in lbl.lower():
				desc = f"{lbl} ({d_match.group(1)} days)"
		else:
			desc = ps.get("description") or due_txt or "Payment"
		if not desc or desc == "Term":
			desc = f"Payment ({pct}%)"

		pay_schedule.append({
			"doctype": "Payment Schedule",
			"payment_term": p_term,
			"description": desc,
			"due_date": due_d_str,
			"invoice_portion": pct,
			"payment_amount": amt
		})

	if not pay_schedule and qtn_sched:
		for qs in qtn_sched:
			p_term = qs.get("payment_term")
			if p_term and not frappe.db.exists("Payment Term", p_term):
				p_term = None
			due_d_str = str(qs.get("due_date") or base_date)
			while due_d_str in seen_dates:
				due_d_str = str(add_days(due_d_str, 1))
			seen_dates.add(due_d_str)
			pay_schedule.append({
				"doctype": "Payment Schedule",
				"payment_term": p_term,
				"description": qs.get("description") or "Payment",
				"due_date": due_d_str,
				"invoice_portion": flt(qs.get("invoice_portion") or 0),
				"payment_amount": flt(qs.get("payment_amount") or 0)
			})

	if not pay_schedule:
		grand_amt = flt(doc_dict.get("grand_total") or 0)
		pay_schedule.append({
			"doctype": "Payment Schedule",
			"payment_term": None,
			"description": "100% on PO",
			"due_date": str(base_date),
			"invoice_portion": 100.0,
			"payment_amount": grand_amt
		})

	doc_dict["payment_schedule"] = pay_schedule

	doc = frappe.get_doc(doc_dict)
	doc.insert(ignore_permissions=True)

	# Link uploaded PO file to Customer Order Form
	if file_url:
		target_file_id = po_att.get("file_id")
		if target_file_id and frappe.db.exists("File", target_file_id):
			frappe.db.set_value("File", target_file_id, {
				"attached_to_doctype": "Customer Order Form",
				"attached_to_name": doc.name,
				"attached_to_field": "custom_po_attachment"
			})
		else:
			# Check if Frappe's attach_files_to_document hook already attached a file to this COF
			existing_file = frappe.db.get_value(
				"File",
				{"attached_to_doctype": "Customer Order Form", "attached_to_name": doc.name, "file_url": file_url},
				"name"
			)
			if not existing_file:
				unattached = frappe.db.get_value("File", {"file_url": file_url, "attached_to_name": ["in", ["", None]]}, "name")
				if unattached:
					frappe.db.set_value("File", unattached, {
						"attached_to_doctype": "Customer Order Form",
						"attached_to_name": doc.name,
						"attached_to_field": "custom_po_attachment"
					})
					target_file_id = unattached
				else:
					try:
						new_f = frappe.get_doc({
							"doctype": "File",
							"file_url": file_url,
							"file_name": po_att.get("name") or po_att.get("file_name") or "Customer_PO.pdf",
							"attached_to_doctype": "Customer Order Form",
							"attached_to_name": doc.name,
							"attached_to_field": "custom_po_attachment",
							"is_private": 1
						})
						new_f.insert(ignore_permissions=True)
						target_file_id = new_f.name
					except Exception:
						pass
			else:
				target_file_id = existing_file

		# Prevent duplicate attachments on the same COF:
		# If any other File is linked to this COF with the same file_url or name, detach it
		if target_file_id:
			other_files = frappe.db.get_all(
				"File",
				filters={
					"attached_to_doctype": "Customer Order Form",
					"attached_to_name": doc.name,
					"name": ["!=", target_file_id]
				},
				fields=["name", "file_url", "file_name"]
			)
			target_fname = (po_att.get("name") or po_att.get("file_name") or "").strip()
			for of in other_files:
				if of.file_url == file_url or (target_fname and of.file_name == target_fname):
					frappe.db.set_value("File", of.name, {
						"attached_to_doctype": None,
						"attached_to_name": None,
						"attached_to_field": None
					})

	if action in ["submit", "approval"]:
		try:
			doc.workflow_state = "Waiting For Approval"
			doc.status = "Waiting For Approval"
			doc.save(ignore_permissions=True)
		except Exception:
			pass

	note_text = (data.get("note") or "").strip()
	if note_text:
		try:
			doc.add_comment("Comment", f"Note to Approver: {note_text}")
		except Exception:
			pass

	return {
		"status": "success",
		"name": doc.name,
		"message": _("Customer Order Form {0} created successfully").format(doc.name)
	}


@frappe.whitelist()
def search_customers_v3(query="", names=None):
	if isinstance(names, str):
		try:
			names = json.loads(names)
		except Exception:
			names = [x.strip() for x in names.split(",") if x.strip()]
	names = [str(x).strip() for x in (names or []) if str(x).strip()]

	if names:
		rows = frappe.get_all(
			"Customer",
			filters={"name": ["in", names]},
			fields=["name", "customer_name", "customer_group", "territory", "account_manager", "gstin", "gst_category"],
			limit_page_length=len(names),
			order_by="customer_name asc",
		)
	else:
		query = (query or "").strip()
		or_filters = build_customer_search_or_filters(query)
		rows = frappe.get_all(
			"Customer",
			filters={"disabled": 0},
			or_filters=or_filters,
			fields=["name", "customer_name", "customer_group", "territory", "account_manager", "gstin", "gst_category"],
			limit_page_length=50,
			order_by="customer_name asc",
		)

	meta_map = get_customer_filter_meta_map([r.name for r in rows])
	for r in rows:
		info = meta_map.get(str(r.name), {})
		r["am"] = info.get("am", "")
		r["territory"] = info.get("territory", "") or (r.get("territory") or "")
		r["sub"] = info.get("sub", "")
	return rows


@frappe.whitelist()
def get_submitted_quotations(search=None):
	"""
	Returns submitted quotations (docstatus = 1) for creating a new COF.
	"""
	filters = {"docstatus": 1}
	or_filters = None
	if search:
		s = f"%{search.strip()}%"
		or_filters = [
			["name", "like", s],
			["party_name", "like", s],
			["customer_name", "like", s]
		]

	return frappe.get_all(
		"Quotation",
		filters=filters,
		or_filters=or_filters,
		fields=["name", "party_name", "customer_name", "grand_total", "net_total", "status", "transaction_date", "opportunity"],
		order_by="modified desc",
		limit=100
	)


@frappe.whitelist()
def get_customer_quotations(customer=None):
	"""Returns quotations for a specific customer or active quotations generally"""
	filters = {"docstatus": ["<", 2]}
	or_filters = None
	if customer:
		real_name = customer
		if not frappe.db.exists("Customer", customer):
			resolved = frappe.db.get_value("Customer", {"customer_name": customer}, "name")
			if resolved:
				real_name = resolved
		or_filters = {
			"party_name": ["in", [customer, real_name]],
			"customer_name": ["in", [customer, real_name]],
		}

	return frappe.get_all(
		"Quotation",
		filters=filters,
		or_filters=or_filters,
		fields=["name", "party_name", "customer_name", "grand_total", "net_total", "status", "transaction_date", "opportunity"],
		order_by="modified desc",
		limit=50
	)


@frappe.whitelist()
def get_customer_details(customer):
	"""
	Returns customer contacts, addresses, company details, and available quotations for a Customer.
	"""
	if not customer:
		return {}

	if not frappe.db.exists("Customer", customer):
		real_name = frappe.db.get_value("Customer", {"customer_name": customer}, "name")
		if real_name:
			customer = real_name
		else:
			return {}

	cust_doc = frappe.get_doc("Customer", customer)
	cust_name = cust_doc.name
	cust_title = cust_doc.customer_name or cust_name

	words = [w for w in re.sub(r"[^a-zA-Z0-9\s]", "", cust_title).split() if w]
	cust_initials = (words[0][0] + (words[1][0] if len(words) > 1 else words[0][:2])).upper() if words else "CU"

	# Contacts
	contacts = []
	con_links = frappe.get_all(
		"Dynamic Link",
		filters={"link_doctype": "Customer", "link_name": cust_name, "parenttype": "Contact"},
		fields=["parent"],
	)
	if con_links:
		contacts_raw = frappe.get_all(
			"Contact",
			filters={"name": ["in", [x.parent for x in con_links]]},
			fields=["name", "first_name", "last_name", "email_id", "mobile_no", "phone", "designation", "is_primary_contact"],
		)
		for cr in contacts_raw:
			fn = f"{cr.first_name or ''} {cr.last_name or ''}".strip() or cr.name
			c_words = [w for w in re.sub(r"[^a-zA-Z0-9\s]", "", fn).split() if w]
			initials = (c_words[0][0] + (c_words[1][0] if len(c_words) > 1 else "")).upper() if c_words else "CT"
			contacts.append({
				"name": cr.name,
				"docname": cr.name,
				"full_name": fn,
				"initials": initials,
				"email": cr.email_id or "",
				"phone": cr.mobile_no or cr.phone or "",
				"role": cr.designation or "Contact",
				"is_primary": bool(cr.is_primary_contact),
				"selected": bool(cr.is_primary_contact)
			})
	if contacts and not any(x.get("is_primary") for x in contacts):
		contacts[0]["is_primary"] = True
		contacts[0]["selected"] = True

	# Addresses
	customer_addresses = []
	billing_address = None
	shipping_address = None
	addr_links = frappe.get_all(
		"Dynamic Link",
		filters={"link_doctype": "Customer", "link_name": cust_name, "parenttype": "Address"},
		fields=["parent"],
	)
	if addr_links:
		a_rows = frappe.get_all(
			"Address",
			filters={"name": ["in", [x.parent for x in addr_links]]},
			fields=["name", "address_title", "address_type", "address_line1", "address_line2", "city", "state", "pincode", "gstin", "is_primary_address", "is_shipping_address"],
		)
		for ar in a_rows:
			parts = [ar.address_line1, ar.address_line2, ar.city, f"{ar.state or ''} {ar.pincode or ''}".strip()]
			disp = ", ".join([p.strip() for p in parts if p and p.strip()]).strip(", ")
			addr_obj = {
				"name": ar.name,
				"title": ar.address_title or ar.name,
				"type": ar.address_type or "Address",
				"display": disp or ar.name,
				"line": disp or ar.name,
				"gstin": ar.gstin or "",
				"is_primary": bool(ar.is_primary_address),
				"is_shipping": bool(ar.is_shipping_address)
			}
			customer_addresses.append(addr_obj)
			if ar.is_primary_address and not billing_address:
				billing_address = addr_obj
			if ar.is_shipping_address and not shipping_address:
				shipping_address = addr_obj

	if not billing_address and customer_addresses:
		billing_address = customer_addresses[0]
	if not shipping_address:
		shipping_address = billing_address

	# Quotations for this customer
	quotations = frappe.get_all(
		"Quotation",
		filters={"party_name": cust_name, "docstatus": ["<", 2]},
		fields=["name", "party_name", "customer_name", "grand_total", "net_total", "status", "transaction_date", "opportunity"],
		order_by="modified desc",
		limit=30
	)

	return {
		"customer": cust_name,
		"customer_title": cust_title,
		"customer_initials": cust_initials,
		"contacts": contacts,
		"customer_contacts": contacts,
		"customer_addresses": customer_addresses,
		"billing_address": billing_address,
		"shipping_address": shipping_address,
		"quotations": quotations
	}


# ====================================================================
# Team & Access endpoints (parity with opp_list_v3 & quote_list_v3)
# ====================================================================

def _sales_person_of(user):
	from renewal_module import access
	emp = access.employee_of(user)
	if not emp:
		return None
	return frappe.db.get_value("Sales Person", {"employee": emp, "enabled": 1}, "name") \
		or frappe.db.get_value("Sales Person", {"employee": emp}, "name")


def _uname(user):
	if not user:
		return ""
	return frappe.db.get_value("User", user, "full_name") or user


def _cof_sales_team_field():
	meta = frappe.get_meta("Customer Order Form")
	for df in meta.fields:
		if df.fieldtype == "Table" and df.options == "Sales Team":
			return df.fieldname
	return None


def _cof_team_rows(name, tf):
	return frappe.get_all("Sales Team", filters={"parenttype": "Customer Order Form", "parent": name, "parentfield": tf},
						  fields=["name", "sales_person", "allocated_percentage", "allocated_amount"], order_by="idx asc")


def _cof_refresh_amounts(name, tf):
	amount = flt(frappe.db.get_value("Customer Order Form", name, "rounded_total") or frappe.db.get_value("Customer Order Form", name, "grand_total") or frappe.db.get_value("Customer Order Form", name, "net_total"))
	for r in _cof_team_rows(name, tf):
		frappe.db.set_value("Sales Team", r.name, "allocated_amount", amount * flt(r.allocated_percentage) / 100)


def _cof_new_team_row(name, tf, sp, pct, idx):
	frappe.get_doc({"doctype": "Sales Team", "parent": name, "parenttype": "Customer Order Form", "parentfield": tf,
					"sales_person": sp, "allocated_percentage": pct, "idx": idx}).db_insert()


def _cof_move_sales_team(name, old_user, new_user):
	"""Reassign: the old owner's row in the Sales Team becomes the new owner's."""
	tf = _cof_sales_team_field()
	if not tf:
		return
	new_sp = _sales_person_of(new_user)
	if not new_sp:
		frappe.throw(frappe._("{0} has no Sales Person. Link a Sales Person to their Employee first.").format(_uname(new_user)))
	old_sp = _sales_person_of(old_user)
	rows = _cof_team_rows(name, tf)
	new_row = next((r for r in rows if r.sales_person == new_sp), None)
	old_row = next((r for r in rows if old_sp and r.sales_person == old_sp), None)
	if old_row and new_row:
		frappe.db.set_value("Sales Team", new_row.name, "allocated_percentage",
							flt(new_row.allocated_percentage) + flt(old_row.allocated_percentage))
		frappe.db.delete("Sales Team", {"name": old_row.name})
	elif old_row:
		frappe.db.set_value("Sales Team", old_row.name, "sales_person", new_sp)
	elif not new_row:
		_cof_new_team_row(name, tf, new_sp, max(0, 100 - sum(flt(r.allocated_percentage) for r in rows)), len(rows) + 1)
	_cof_refresh_amounts(name, tf)


def _cof_credit_of(name, user):
	tf, sp = _cof_sales_team_field(), _sales_person_of(user)
	if not tf or not sp:
		return 0
	return flt(frappe.db.get_value("Sales Team", {"parenttype": "Customer Order Form", "parent": name,
												  "parentfield": tf, "sales_person": sp}, "allocated_percentage"))


def _cof_set_credit(name, user, pct):
	"""Add person: give this person pct% in the Sales Team. The owner's row gives (or gets back) the difference."""
	tf = _cof_sales_team_field()
	if not tf:
		return
	pct = max(0.0, min(100.0, flt(pct)))
	sp = _sales_person_of(user)
	if not sp:
		if pct:
			frappe.throw(frappe._("{0} has no Sales Person. Link a Sales Person to their Employee first.").format(_uname(user)))
		return
	owner_sp = _sales_person_of(frappe.db.get_value("Customer Order Form", name, "owner"))
	rows = _cof_team_rows(name, tf)
	if not rows and owner_sp and pct:
		_cof_new_team_row(name, tf, owner_sp, 100, 1)
		rows = _cof_team_rows(name, tf)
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
		_cof_new_team_row(name, tf, sp, pct, len(rows) + 1)
	_cof_refresh_amounts(name, tf)


def _cof_for(name, ptype="read", user=None):
	doc = frappe.get_doc("Customer Order Form", name)
	user = user or frappe.session.user
	if not has_cof_permission(doc, ptype, user=user):
		frappe.throw(frappe._("Not permitted on {0}").format(name), frappe.PermissionError)
	return doc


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
def set_cof_visibility(name, visibility, teams=None):
	"""Team & Access card: change Visibility (Private / Team / Global) and Teams with permissions on one Customer Order Form."""
	from renewal_module import access
	from frappe.utils import cint

	if visibility not in ("Private", "Team", "Global"):
		frappe.throw(frappe._("Pick Private, Team or Global"))
	doc = _cof_for(name, "write")

	vf, tf = access.visibility_field("Customer Order Form"), access.teams_field("Customer Order Form")
	if not vf or not tf:
		from frappe.custom.doctype.custom_field.custom_field import create_custom_fields
		meta = frappe.get_meta("Customer Order Form")
		last = meta.fields[-1].fieldname if meta.fields else None
		create_custom_fields({"Customer Order Form": [
			{"fieldname": "siq_access_section", "label": "Access", "fieldtype": "Section Break", "collapsible": 1, "insert_after": last},
			{"fieldname": "siq_visibility", "label": "Visibility", "fieldtype": "Select", "options": "Private\nTeam\nGlobal",
			 "default": "Private", "insert_after": "siq_access_section", "in_standard_filter": 1},
			{"fieldname": "siq_teams", "label": "Teams", "fieldtype": "Table MultiSelect", "options": "SaleIQ Record Team",
			 "insert_after": "siq_visibility", "depends_on": "eval:doc.siq_visibility=='Team'"},
		]}, update=True)
		frappe.clear_cache(doctype="Customer Order Form")
		vf, tf = access.visibility_field("Customer Order Form"), access.teams_field("Customer Order Form")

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

	doc.db_set(vf, visibility)
	if tf:
		frappe.db.delete("SaleIQ Record Team", {"parenttype": "Customer Order Form", "parent": name, "parentfield": tf})
		if visibility == "Team":
			for idx, tr in enumerate(team_records, 1):
				frappe.get_doc({
					"doctype": "SaleIQ Record Team",
					"parent": name,
					"parenttype": "Customer Order Form",
					"parentfield": tf,
					"team": tr["team"],
					"read": tr["read"],
					"write": tr["write"],
					"share": tr["share"],
					"idx": idx,
				}).db_insert()

	saved_teams = []
	if visibility == "Team" and tf:
		saved_teams = frappe.get_all(
			"SaleIQ Record Team",
			filters={"parenttype": "Customer Order Form", "parent": name, "parentfield": tf},
			fields=["team", "read", "write", "share"],
			order_by="idx asc",
		)

	# Propagate access and sync DocShares to all relative linked records (Quotation, Opportunity, etc.)
	try:
		access.propagate_access("Customer Order Form", name, visibility=visibility, teams=team_records)
	except Exception:
		frappe.log_error(frappe.get_traceback(), "Failed to propagate access for Customer Order Form " + str(name))

	team_labels = [tr["team"] for tr in team_records]
	doc.add_comment("Info", frappe._("Visibility set to {0}{1}").format(
		visibility, (" · " + ", ".join(team_labels)) if visibility == "Team" else ""))
	return {"visibility": visibility, "teams": saved_teams}


@frappe.whitelist()
def preview_reassign(name, to_user, keep_access=0):
	"""Modal: who gains and who loses access if this COF goes to to_user."""
	from renewal_module import access
	doc = _cof_for(name, "write")
	old = doc.owner
	gets, loses = [], []
	if to_user != old:
		gets.append(_uname(to_user))
	if not frappe.utils.cint(keep_access) and old != to_user and old not in ("Administrator", "Guest"):
		loses.append(_uname(old))
	emp = access.employee_of(to_user)
	teams = list(access.user_teams(to_user, emp).keys()) if emp else []
	return {"teams": teams, "gets": gets, "loses": loses}


@frappe.whitelist()
def reassign_cof(name, to_user, keep_access=0, reason=None):
	"""Modal: change owner, move Sales Team % row, optionally keep old owner via DocShare."""
	doc = _cof_for(name, "write")
	old = doc.owner
	if not frappe.db.exists("User", {"name": to_user, "enabled": 1}):
		frappe.throw(frappe._("User {0} does not exist or is disabled").format(to_user))

	try:
		_cof_move_sales_team(name, old, to_user)
	except Exception:
		pass

	values = {"owner": to_user}
	sp = _sales_person_of(to_user)
	if sp:
		if frappe.get_meta("Customer Order Form").has_field("custom_sales_person"):
			values["custom_sales_person"] = sp
		if frappe.get_meta("Customer Order Form").has_field("sales_person"):
			values["sales_person"] = sp
	frappe.db.set_value("Customer Order Form", name, values)

	if frappe.utils.cint(keep_access) and old not in ("Administrator", "Guest"):
		frappe.share.add_docshare("Customer Order Form", name, old, read=1, write=1, share=0, notify=0,
								  flags={"ignore_share_permission": True})

	doc.add_comment("Comment", frappe._("Reassigned from {0} to {1}{2}").format(
		_uname(old), _uname(to_user), (" · " + reason) if reason else ""))
	return {"owner": to_user, "owner_name": _uname(to_user)}


@frappe.whitelist()
def get_cof_shares(name):
	"""Shared with + Pre-sales: people this COF is shared with, their credit % and designation."""
	from renewal_module import access
	_cof_for(name, "read")
	rows = frappe.get_all("DocShare", filters={"share_doctype": "Customer Order Form", "share_name": name, "everyone": 0},
						  fields=["user", "write", "share"], order_by="creation asc")
	out = []
	for r in rows:
		emp = access.employee_of(r.user)
		role = (frappe.db.get_value("Employee", emp, "designation") or "") if emp else ""
		out.append({"user": r.user, "name": _uname(r.user), "write": r.write, "share": r.share,
					"credit": _cof_credit_of(name, r.user), "role": role,
					"presales": "pre" in role.lower() and "sale" in role.lower()})
	return out


@frappe.whitelist()
def share_cof(name, user, write=0, share=0, credit=0):
	"""Add person / change: share it (Read always, Edit and Share optional) and set their Sales Team credit %."""
	doc = frappe.get_doc("Customer Order Form", name)
	user_curr = frappe.session.user
	if not (has_cof_permission(doc, "write", user=user_curr) or has_cof_permission(doc, "share", user=user_curr)):
		frappe.throw(frappe._("You cannot share {0}").format(name), frappe.PermissionError)
	if not frappe.db.exists("User", {"name": user, "enabled": 1}):
		frappe.throw(frappe._("Pick an active user"))
	if user == doc.owner:
		frappe.throw(frappe._("{0} is the owner").format(_uname(user)))
	try:
		_cof_set_credit(name, user, credit)
	except Exception:
		pass
	frappe.share.add_docshare("Customer Order Form", name, user, read=1, write=frappe.utils.cint(write), share=frappe.utils.cint(share),
							 notify=0, flags={"ignore_share_permission": True})
	try:
		from renewal_module import access
		access.propagate_share("Customer Order Form", name, user, write=write, share=share)
	except Exception:
		frappe.log_error(frappe.get_traceback(), "Failed to propagate share for Customer Order Form " + str(name))
	can = ["Read"] + (["Edit"] if frappe.utils.cint(write) else []) + (["Share"] if frappe.utils.cint(share) else [])
	doc.add_comment("Comment", frappe._("Shared with {0} · {1} · {2}% credit").format(_uname(user), ", ".join(can), flt(credit)))
	return get_cof_shares(name)


@frappe.whitelist()
def unshare_cof(name, user):
	"""Stop sharing with that person; their Sales Team % goes back to the owner."""
	doc = _cof_for(name, "write")
	try:
		_cof_set_credit(name, user, 0)
	except Exception:
		pass
	frappe.db.delete("DocShare", {"share_doctype": "Customer Order Form", "share_name": name, "user": user})
	try:
		from renewal_module import access
		access.propagate_unshare("Customer Order Form", name, user)
	except Exception:
		pass
	doc.add_comment("Comment", frappe._("Stopped sharing with {0}").format(_uname(user)))
	return get_cof_shares(name)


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
	"""Team & Access card: reports to, sales team, customer teams and brands for one Customer Order Form."""
	from renewal_module import access
	doc = _cof_for(name, "read")

	chain = [frappe.db.get_value("Employee", e, "employee_name") or e
			 for e in access.boss_chain(access.employee_of(doc.owner))]

	# Owner's team(s) - show only member team(s), omitting hierarchical parent/ancestor teams
	owner_emp = access.employee_of(doc.owner)
	owner_teams_map = access.user_teams(doc.owner, owner_emp) if doc.owner else {}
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

	sales, tf = [], _cof_sales_team_field()
	if tf:
		for r in _cof_team_rows(name, tf):
			sales.append({"name": frappe.db.get_value("Sales Person", r.sales_person, "sales_person_name") or r.sales_person,
						  "pct": flt(r.allocated_percentage)})

	cust_teams = []
	party = doc.customer or doc.customer_name
	if party:
		ctf = access.teams_field("Customer")
		if ctf:
			cust_teams = frappe.get_all("SaleIQ Record Team", filters={"parenttype": "Customer", "parent": party,
																		"parentfield": ctf}, pluck="team")

	tbl, bf = access.brand_table("Customer Order Form")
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
	"""Footer: everyone who can open this COF, and why.
	When Private, strictly limits to the owner, their management hierarchy (reports-to chain),
	any directly shared users, and System Managers."""
	from renewal_module import access
	doc = _cof_for(name, "read")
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
			"detail": "COF Owner",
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

	# 3. Explicit shares (DocShare)
	shares = frappe.get_all("DocShare", filters={"share_doctype": "Customer Order Form", "share_name": name, "read": 1},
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

	# 4. If Team visibility: include members of assigned teams
	if vis == "Team":
		tf = access.teams_field("Customer Order Form")
		rec_teams = [r.team for r in doc.get(tf)] if (tf and doc.get(tf)) else []
		if not rec_teams and doc.get("siq_teams"):
			rec_teams = [t.get("team") if isinstance(t, dict) else t for t in doc.get("siq_teams")]
			rec_teams = [t for t in rec_teams if t]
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
					out.append({
						"user": u.name,
						"name": u.full_name or u.name,
						"why": "Team",
						"detail": f"Member of {hit[0]}",
						"can": "View, Edit, Share",
					})
					seen.add(u.name)

	# 5. If Global visibility: include everyone whose role allows Customer Order Form
	if vis == "Global":
		all_users = frappe.get_all("User", filters={"enabled": 1, "user_type": "System User",
													"name": ["not in", ["Administrator", "Guest"]]},
								   fields=["name", "full_name"])
		for u in all_users:
			if u.name in seen:
				continue
			level, ticks, roles = access.role_access(u.name, "Customer Order Form")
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


# Aliases for parity
set_opportunity_visibility = set_cof_visibility
set_quotation_visibility = set_cof_visibility
reassign_opportunity = reassign_cof
reassign_quotation = reassign_cof
get_opportunity_shares = get_cof_shares
get_quotation_shares = get_cof_shares
share_opportunity = share_cof
share_quotation = share_cof
unshare_opportunity = unshare_cof
unshare_quotation = unshare_cof


def _get_cof_for_edit(name):
	if not name:
		frappe.throw(_("COF ID is required"))
	doc = frappe.get_doc("Customer Order Form", name)
	if not has_cof_permission(doc, "write", user=frappe.session.user):
		frappe.throw(_("Not permitted to edit Customer Order Form {0}").format(name), frappe.PermissionError)
	if doc.docstatus == 2:
		frappe.throw(_("Cannot modify a cancelled Customer Order Form"))
	return doc


@frappe.whitelist()
def update_cof_item_description(name, item_row_name, description=None):
	"""Update the (rich text) description of one COF item row.
	Works before and after submit (description is not a financial field)."""
	doc = _get_cof_for_edit(name)
	row = next((r for r in (doc.get("items") or []) if r.name == item_row_name), None)
	if not row:
		frappe.throw(_("Item row {0} not found in {1}").format(item_row_name, name))
	description = frappe.utils.sanitize_html(description or "")
	frappe.db.set_value("Customer Order Form Item", row.name, "description", description, update_modified=False)
	doc.add_comment("Edit", _("Updated description of item {0}").format(row.item_name or row.item_code or row.idx))
	frappe.db.set_value("Customer Order Form", name, "modified", frappe.utils.now(), update_modified=False)
	return {"status": "success", "description": description}


@frappe.whitelist()
def update_cof_subject(name, subject=None):
	"""Set / change the COF subject (custom field `subject`)."""
	doc = _get_cof_for_edit(name)
	subject = (subject or "").strip()
	old = doc.get("subject") or ""
	frappe.db.set_value("Customer Order Form", name, "subject", subject)
	if old != subject:
		doc.add_comment("Edit", _("Subject changed: {0} → {1}").format(old or "—", subject or "—"))
	return {"status": "success", "subject": subject}
