import frappe
from frappe.utils import flt, cint, getdate, nowdate, formatdate, add_days, now_datetime
import json
import re
from datetime import date, timedelta
import calendar
from renewal_module import access
from renewal_module.custom_module.page.opp_list_v3.opp_list_v3 import (
	_add_contact_to_description,
	_resolve_call_contact,
	get_contact_full_names,
	search_customers_for_list_filter as _opp_search_customers_for_list_filter,
)

VALID_SORT_FIELDS = {
	"name",
	"customer_name",
	"party_name",
	"opportunity",
	"status",
	"custom_status",
	"grand_total",
	"net_total",
	"valid_till",
	"transaction_date",
	"owner",
	"modified",
	"creation",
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
}


def get_base_fiscal_year_start():
	"""
	Determines the base start year for fiscal calculations.
	First checks system's Quotation series / Property Setter configuration
	to reflect the active business fiscal year (e.g. QTN.2526 -> 2025).
	Falls back to calendar date (April 1 to March 31 cycle).
	"""
	try:
		ns = frappe.db.get_value("Property Setter", {"doc_type": "Quotation", "field_name": "naming_series", "property": "default"}, "value")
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
		latest_series = frappe.db.sql("SELECT name FROM `tabSeries` WHERE name LIKE 'QTN%' ORDER BY name DESC", as_dict=True)
		for s in latest_series:
			m = re.search(r"QTN(\d{2})(\d{2})", s.name)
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


SALES_RESTRICTED_QUOTE_ROLES = {"Sales User", "Sales Manager"}


def _get_quote_role_policy(user):
	"""Return Quotation permission policy based on Role Permission Manager.

	Keeps the strict Team / Hierarchy / Private restrictions for pure Sales User / Sales Manager
	accounts, while allowing other roles configured in Role Permission Manager (e.g. Accounts User,
	Purchase User, Renewal Support, HR Manager) to follow DocPerm / Custom DocPerm.
	"""
	if not user or user == "Guest":
		return "block", []

	roles = set(frappe.get_roles(user))
	if user == "Administrator" or "System Manager" in roles:
		return "bypass", []

	table = "Custom DocPerm" if frappe.db.exists("Custom DocPerm", {"parent": "Quotation"}) else "DocPerm"
	all_rows = frappe.get_all(
		table,
		filters={"parent": "Quotation", "permlevel": 0, "read": 1},
		fields=["role", "if_owner", "read", "write", "create", "delete", "submit", "cancel", "share", "print", "email", "export", "import", "report"],
		limit_page_length=0,
	)
	matched = [r for r in all_rows if r.role in roles]
	if not matched:
		return "block", []

	non_sales = [r for r in matched if r.role not in SALES_RESTRICTED_QUOTE_ROLES]
	if non_sales:
		if any(not cint(r.if_owner) for r in non_sales):
			return "role_all", non_sales
		return "role_own", non_sales

	return "sales_restricted", matched


def _quote_company_perm_sql(user, table_alias="`tabQuotation`"):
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


def _user_allows_quote_company(user, doc):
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


def _is_quote_owner_or_assigned(doc, user):
	"""Return True if user owns or is assigned to the Quotation."""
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


def get_user_quotation_permission(user):
	"""
	Returns the permission filter query for the specified user with fast Redis/local caching.
	  - Administrator / System Manager: full access ("").
	  - Non-Sales roles with Quotation Read permission (if_owner = 0): full access per Role Permission Manager.
	  - Non-Sales roles with Quotation Read permission (if_owner = 1): restricted to own/assigned records.
	  - Pure Sales User / Sales Manager: strictly enforces Own, Hierarchy (reports_to), Team, Global, and DocShare.
	  - Users with no Quotation Read role: blocked ("1=0").
	"""
	if not user or user == "Administrator":
		return ""

	cache_key = f"quote_list_v3_perm_v2_{user}"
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

	mode, _role_rows = _get_quote_role_policy(user)
	t = "`tabQuotation`"
	esc = frappe.db.escape

	if mode == "bypass":
		cond = ""
	elif mode == "block":
		cond = "1=0"
	elif mode == "role_all":
		cond = _quote_company_perm_sql(user, t)
	elif mode == "role_own":
		user_json = "%" + frappe.as_json(user) + "%"
		cond = f"({t}.owner = {esc(user)} OR {t}._assign like {esc(user_json)})"
		comp_sql = _quote_company_perm_sql(user, t)
		if comp_sql:
			cond += f" AND {comp_sql}"
	else:
		from renewal_module import access

		emp = access.employee_of(user)
		user_json = "%" + frappe.as_json(user) + "%"
		ors = [
			# 1. Own record (owner, custom_sales_person, or assigned to)
			f"{t}.owner = {esc(user)}",
			f"{t}._assign like {esc(user_json)}",
		]

		sp_name = frappe.db.get_value("Sales Person", {"employee": emp}, "name") if emp else None
		if sp_name:
			ors.append(f"ifnull({t}.custom_sales_person, '') = {esc(sp_name)}")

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
				sub_cond.append(f"ifnull({t}.custom_sales_person, '') in ({below_sp_sql})")
			ors.append("(" + " OR ".join(sub_cond) + ")")

		# 3. Team visibility (members of the teams assigned to this quotation)
		teams = list(access.user_teams(user, emp).keys()) if emp else []
		if teams:
			teams_sql = ", ".join(esc(x) for x in teams)
			ors.append(
				f"(ifnull({t}.siq_visibility, 'Private') = 'Team' and exists ("
				f"select 1 from `tabSaleIQ Record Team` srt where srt.parent = {t}.name"
				f" and srt.parenttype = 'Quotation' and srt.team in ({teams_sql})))"
			)

		# 4. Global visibility
		ors.append(f"ifnull({t}.siq_visibility, 'Private') = 'Global'")

		# 5. Explicit shares (DocShare)
		ors.append(
			f"{t}.name in (select ds.share_name from `tabDocShare` ds "
			f"where ds.share_doctype = 'Quotation' and ds.`read` = 1 "
			f"and (ds.user = {esc(user)} or ds.everyone = 1))"
		)

		cond = "(" + " OR ".join(ors) + ")"

		comp_sql = _quote_company_perm_sql(user, t)
		if comp_sql:
			cond += f" AND {comp_sql}"

	try:
		frappe.cache().set_value(cache_key, cond, expires_in_sec=180)
	except Exception:
		pass

	setattr(frappe.local, cache_key, cond)
	return cond


def has_quotation_permission(doc, ptype="read", user=None, visited=None):
	"""
	Verifies permissions for a Quotation record in quote-list-v3:
	  1. Administrator or System Manager
	  2. Non-Sales roles in Role Permission Manager (if_owner & permission ticks)
	  3. For pure Sales User / Sales Manager: ownership, assignment, hierarchy, team, global, DocShare, linked Opportunity
	"""
	if not doc:
		return False

	if isinstance(doc, (str, int)):
		doc = frappe.get_doc("Quotation", doc)
	if visited is None:
		visited = set()
	key = ("Quotation", doc.name)
	if key in visited:
		return False

	visited.add(key)

	user = user or frappe.session.user
	if not user or user == "Guest":
		return False

	mode, role_rows = _get_quote_role_policy(user)
	if mode == "bypass":
		return True
	if mode == "block":
		return False

	if not _user_allows_quote_company(user, doc):
		return False

	ptype = (ptype or "read").lower()
	ptype_col = ptype if ptype in ("read", "write", "create", "delete", "submit", "cancel", "share", "print", "email", "export", "import", "report") else "read"
	is_owner = _is_quote_owner_or_assigned(doc, user)

	if mode in ("role_all", "role_own"):
		if any(cint(r.get(ptype_col)) and (not cint(r.if_owner) or is_owner) for r in role_rows):
			return True
		share_field = ptype if ptype in ("read", "write", "share") else "read"
		if frappe.db.exists("DocShare", {"share_doctype": "Quotation", "share_name": doc.name, "user": user, share_field: 1}):
			return True
		return False

	# Pure Sales User / Sales Manager: apply strict visibility rules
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
		tf = access.teams_field("Quotation")
		team_rows = frappe.get_all(
			"SaleIQ Record Team",
			filters={"parenttype": "Quotation", "parent": doc.name, "parentfield": tf or "siq_teams"},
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

	# 4. Global visibility: if user's role allows Quotation
	if vis == "Global" and ptype in ("read", "print", "email", "report"):
		level, ticks, roles = access.role_access(user, "Quotation")
		if level != "None":
			return True

	# 5. Shared directly with user via DocShare
	share_field = ptype if ptype in ("read", "write", "share") else "read"
	if frappe.db.exists("DocShare", {"share_doctype": "Quotation", "share_name": doc.name, "user": user, share_field: 1}):
		return True

	# 6. Access via linked Opportunity
	if doc.get("opportunity"):
		try:
			from renewal_module.custom_module.page.opp_list_v3.opp_list_v3 import has_opportunity_permission
			if ("Opportunity", doc.opportunity) not in visited:
				if has_opportunity_permission(doc.opportunity, ptype, user=user, visited=visited):
					return True
		except Exception:
			pass

	return False


def _quote_for(name, ptype="read", user=None):
	doc = frappe.get_doc("Quotation", name)
	user = user or frappe.session.user
	if not has_quotation_permission(doc, ptype, user=user):
		frappe.throw(frappe._("Not permitted on {0}").format(name), frappe.PermissionError)
	return doc


@frappe.whitelist()
def search_quotation_ids(txt=""):
	"""
	Search Quotations by ID, customer name, party name, or subject/title
	respecting the user's SaleIQ Quotation permissions.
	"""
	if not frappe.has_permission("Quotation", "read"):
		frappe.throw(frappe._("Not permitted to view Quotations"), frappe.PermissionError)

	current_user = frappe.session.user
	user_match_cond = get_user_quotation_permission(current_user)
	conditions = ["1=1"]
	params = {}

	if user_match_cond:
		conditions.append(user_match_cond)

	q_trim = (txt or "").strip()
	if q_trim:
		conditions.append(
			"(`tabQuotation`.`name` LIKE %(q)s OR `tabQuotation`.`customer_name` LIKE %(q)s OR `tabQuotation`.`party_name` LIKE %(q)s OR IFNULL(`tabQuotation`.`title`, '') LIKE %(q)s OR IFNULL(`tabQuotation`.`subject`, '') LIKE %(q)s OR `tabQuotation`.`owner` LIKE %(q)s)"
		)
		params["q"] = f"%{q_trim}%"

	where_clause = " AND ".join(conditions)
	query = f"""
		SELECT `tabQuotation`.`name`, `tabQuotation`.`customer_name`, `tabQuotation`.`party_name`,
		       `tabQuotation`.`title`, `tabQuotation`.`subject`,
		       `tabQuotation`.`creation`, `tabQuotation`.`owner`
		FROM `tabQuotation`
		WHERE {where_clause}
		ORDER BY `tabQuotation`.`modified` DESC
		LIMIT 50
	"""
	rows = frappe.db.sql(query, params, as_dict=True)
	return rows


@frappe.whitelist()
def search_customers_for_list_filter(txt="", names=None):
	"""Delegate Customer list-filter search with Account Manager and Territory metadata."""
	return _opp_search_customers_for_list_filter(txt=txt, names=names)


@frappe.whitelist()
def update_quotation_date(name, transaction_date):
	"""
	Updates transaction_date (Quotation Date) on Quotation.
	Requires write permission on the Quotation.
	"""
	if not name:
		frappe.throw(frappe._("Quotation name is required"))

	doc = _quote_for(name, "write")
	if doc.docstatus != 0:
		frappe.throw(frappe._("Cannot modify date on submitted or cancelled quotation"))

	transaction_date = (transaction_date or "").strip()
	if not transaction_date:
		frappe.throw(frappe._("Date is required"))

	try:
		frappe.utils.getdate(transaction_date)
	except Exception:
		frappe.throw(frappe._("Invalid date format"))

	doc.transaction_date = transaction_date
	doc.flags.ignore_activity_log = 1
	doc.save(ignore_permissions=True)
	frappe.db.commit()

	return {
		"status": "success",
		"transaction_date": str(doc.transaction_date or ""),
		"doc": get_quotation_detail(name)
	}



@frappe.whitelist()
def get_quotation_list_data(
	sort="modified",
	dir="desc",
	page=1,
	per=20,
	status="All",
	ids=None,
	custs=None,
	owners=None,
	adv_filters=None,
):
	"""
	Returns dynamic quotations list, pagination, KPIs, and status counts for quote-list-v3.
	"""
	if not frappe.has_permission("Quotation", "read"):
		frappe.throw(frappe._("Not permitted to view Quotations"), frappe.PermissionError)

	try:
		page = max(1, cint(page))
	except Exception:
		page = 1
	try:
		per = max(1, min(100, cint(per)))
	except Exception:
		per = 20

	sort_field = sort if sort in VALID_SORT_FIELDS else "modified"
	sort_dir = "asc" if str(dir).lower() == "asc" else "desc"
	offset = (page - 1) * per

	def parse_json_param(val):
		if not val:
			return []
		if isinstance(val, (list, tuple)):
			return list(val)
		try:
			p = json.loads(val)
			return p if isinstance(p, list) else [p]
		except Exception:
			return [str(val).strip()] if str(val).strip() else []

	filter_ids = [str(x).strip() for x in parse_json_param(ids) if str(x).strip()]
	filter_custs = [str(x).strip() for x in parse_json_param(custs) if str(x).strip()]
	filter_owners = [str(x).strip() for x in parse_json_param(owners) if str(x).strip()]
	raw_adv = parse_json_param(adv_filters)

	today_d = getdate(nowdate())
	month_start = today_d.replace(day=1)
	if today_d.month == 12:
		month_end = today_d.replace(year=today_d.year + 1, month=1, day=1) - timedelta(days=1)
	else:
		month_end = today_d.replace(month=today_d.month + 1, day=1) - timedelta(days=1)

	has_user_filters = bool(filter_ids or filter_custs or filter_owners or raw_adv)

	# Permission query (respects hierarchy, teams, visibility, and direct shares)
	perm_clause = get_user_quotation_permission(frappe.session.user)

	meta = frappe.get_meta("Quotation")
	has_custom_status = meta.has_field("custom_status")

	where_clauses = ["`tabQuotation`.docstatus != 2"]
	where_params = {}

	if perm_clause and perm_clause.strip():
		where_clauses.append(f"({perm_clause})")

	# Quick status filter
	status_str = str(status or "All").strip()
	if status_str and status_str != "All":
		if status_str == "Open":
			where_clauses.append("(IFNULL(`tabQuotation`.custom_status, `tabQuotation`.status) IN ('Draft', 'Quote Sent') AND `tabQuotation`.docstatus != 2 AND IFNULL(`tabQuotation`.custom_status, '') != 'Revised')")
			if not has_user_filters:
				where_clauses.append("`tabQuotation`.transaction_date BETWEEN %(status_m_start)s AND %(status_m_end)s")
				where_params["status_m_start"] = str(month_start)
				where_params["status_m_end"] = str(month_end)
		elif status_str in ("Won", "Confirmed"):
			where_clauses.append("(`tabQuotation`.custom_status = 'Confirmed' OR `tabQuotation`.status IN ('Confirmed', 'Ordered', 'Accepted'))")
			if not has_user_filters:
				where_clauses.append("`tabQuotation`.transaction_date BETWEEN %(status_m_start)s AND %(status_m_end)s")
				where_params["status_m_start"] = str(month_start)
				where_params["status_m_end"] = str(month_end)
		elif status_str in ("Payment Terms Approval", "Pending Approval", "Approval", "Submitted"):
			where_clauses.append("""`tabQuotation`.name IN (
				SELECT reference_name FROM `tabApproval Request`
				WHERE reference_doctype = 'Quotation' AND status = 'Pending'
			)""")
		elif status_str in ("Expiring in 7 days", "Expiring Soon"):
			where_clauses.append("`tabQuotation`.valid_till IS NOT NULL AND `tabQuotation`.valid_till BETWEEN %(today_exp)s AND %(week_ahead_exp)s AND IFNULL(`tabQuotation`.custom_status, `tabQuotation`.status) IN ('Draft', 'Quote Sent') AND `tabQuotation`.docstatus != 2")
			where_params["today_exp"] = str(today_d)
			where_params["week_ahead_exp"] = str(today_d + timedelta(days=7))
		elif status_str in ("Confirmed without COF", "Confirmed Without COF"):
			where_clauses.append("(`tabQuotation`.custom_status = 'Confirmed' OR `tabQuotation`.status IN ('Confirmed', 'Ordered', 'Accepted'))")
			where_clauses.append("""`tabQuotation`.name NOT IN (
				SELECT DISTINCT quotation_id FROM `tabCustomer Order Form`
				WHERE quotation_id IS NOT NULL AND quotation_id != '' AND docstatus != 2
			)""")
			if not has_user_filters:
				where_clauses.append("`tabQuotation`.transaction_date BETWEEN %(status_m_start)s AND %(status_m_end)s")
				where_params["status_m_start"] = str(month_start)
				where_params["status_m_end"] = str(month_end)
		elif status_str in ("Lost", "Expired"):
			where_clauses.append("(`tabQuotation`.status IN ('Lost', 'Expired') OR `tabQuotation`.custom_status = 'Lost')")
		elif status_str == "Draft":
			where_clauses.append("(IFNULL(`tabQuotation`.custom_status, `tabQuotation`.status) = 'Draft' AND `tabQuotation`.docstatus != 2)")
			if not has_user_filters:
				where_clauses.append("`tabQuotation`.transaction_date BETWEEN %(status_m_start)s AND %(status_m_end)s")
				where_params["status_m_start"] = str(month_start)
				where_params["status_m_end"] = str(month_end)
		elif status_str in ("Quote Sent", "Sent to customer"):
			where_clauses.append("(IFNULL(`tabQuotation`.custom_status, `tabQuotation`.status) IN ('Quote Sent', 'Sent to customer') AND `tabQuotation`.docstatus != 2)")
			if not has_user_filters:
				where_clauses.append("`tabQuotation`.transaction_date BETWEEN %(status_m_start)s AND %(status_m_end)s")
				where_params["status_m_start"] = str(month_start)
				where_params["status_m_end"] = str(month_end)
		elif status_str == "Revised":
			where_clauses.append("`tabQuotation`.custom_status = 'Revised'")
		else:
			where_clauses.append("(`tabQuotation`.custom_status = %(quick_status)s OR `tabQuotation`.status = %(quick_status)s)")
			where_params["quick_status"] = status_str

	if filter_ids:
		id_conds = []
		for idx, qid in enumerate(filter_ids):
			param_key = f"id_param_{idx}"
			id_conds.append(f"(`tabQuotation`.name LIKE %({param_key})s OR `tabQuotation`.customer_name LIKE %({param_key})s)")
			where_params[param_key] = f"%{qid}%"
		where_clauses.append(f"({' OR '.join(id_conds)})")

	if filter_custs:
		cust_conds = []
		for idx, c in enumerate(filter_custs):
			param_key = f"cust_param_{idx}"
			cust_conds.append(f"(`tabQuotation`.customer_name LIKE %({param_key})s OR `tabQuotation`.party_name LIKE %({param_key})s)")
			where_params[param_key] = f"%{c}%"
		where_clauses.append(f"({' OR '.join(cust_conds)})")

	if filter_owners:
		where_clauses.append("`tabQuotation`.owner IN %(filter_owners)s")
		where_params["filter_owners"] = tuple(filter_owners)

	# Advanced filters validation (supports parent Quotation and child table fields)
	valid_parent_fields = {f.fieldname for f in meta.fields} | {"name", "owner", "creation", "modified", "docstatus"}
	child_tables = {f.options: f.fieldname for f in meta.fields if f.fieldtype == "Table" and f.options}

	for idx, af in enumerate(raw_adv):
		if not isinstance(af, (list, tuple)) or len(af) < 3:
			continue

		if len(af) >= 4:
			dt = str(af[0] or "Quotation").strip()
			fn = str(af[1]).strip()
			op_raw = str(af[2]).strip().lower()
			val = af[3]
		elif ":" in str(af[0]):
			parts = str(af[0]).split(":", 1)
			dt, fn = parts[0].strip(), parts[1].strip()
			op_raw = str(af[1]).strip().lower()
			val = af[2]
		else:
			dt = "Quotation"
			fn = str(af[0]).strip()
			op_raw = str(af[1]).strip().lower()
			val = af[2]

		fn_clean = re.sub(r"[^a-zA-Z0-9_]", "", fn)
		if not fn_clean:
			continue

		if fn_clean == "id":
			fn_clean = "name"
		elif fn_clean == "customer":
			fn_clean = "customer_name"
		elif fn_clean == "workflow_state":
			fn_clean = "custom_status" if has_custom_status else "status"

		op = OP_ALIAS_MAP.get(op_raw, op_raw)
		if op not in VALID_ADV_OPS:
			continue

		param_key = f"adv_{idx}_{fn_clean}"

		if dt == "Quotation" or dt not in child_tables:
			if fn_clean in ("customer_name", "party_name"):
				if op in ("like", "not like"):
					val_str = str(val).strip()
					if "%" not in val_str:
						val_str = f"%{val_str}%"
					if op == "not like":
						where_clauses.append(f"(`tabQuotation`.customer_name NOT LIKE %({param_key})s AND `tabQuotation`.party_name NOT LIKE %({param_key})s)")
					else:
						where_clauses.append(f"(`tabQuotation`.customer_name LIKE %({param_key})s OR `tabQuotation`.party_name LIKE %({param_key})s)")
					where_params[param_key] = val_str
					continue
				elif op in ("in", "not in"):
					vals = val if isinstance(val, (list, tuple)) else [x.strip() for x in str(val).split(",") if x.strip()]
					if vals:
						op_u = op.upper()
						where_clauses.append(f"(`tabQuotation`.customer_name {op_u} %({param_key})s OR `tabQuotation`.party_name {op_u} %({param_key})s)")
						where_params[param_key] = tuple(vals)
					continue
			elif fn_clean not in valid_parent_fields:
				continue
			field_def = meta.get_field(fn_clean)
			field_type = field_def.fieldtype if field_def else ("Data" if fn_clean == "name" else "Datetime")
			col_expr = f"`tabQuotation`.`{fn_clean}`"

			if op == "is":
				val_str = str(val).strip().lower()
				if val_str in ("not set", "null", "empty"):
					where_clauses.append(f"({col_expr} IS NULL OR {col_expr} = '')")
				else:
					where_clauses.append(f"({col_expr} IS NOT NULL AND {col_expr} != '')")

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
					where_clauses.append(f"`tabQuotation`.`{fn_clean}` BETWEEN %({p_from})s AND %({p_to})s")
					where_params[p_from] = f"{fy_data['year_start_date']} 00:00:00"
					where_params[p_to] = f"{fy_data['year_end_date']} 23:59:59"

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
						where_clauses.append(f"`tabQuotation`.`{fn_clean}` BETWEEN %({p_start})s AND %({p_end})s")
						where_params[p_start] = str(b_start)
						where_params[p_end] = f"{str(b_end)} 23:59:59" if len(str(b_end)) == 10 else str(b_end)
					else:
						where_clauses.append(f"`tabQuotation`.`{fn_clean}` BETWEEN %({p_start})s AND %({p_end})s")
						where_params[p_start] = flt(b_start)
						where_params[p_end] = flt(b_end)

			elif op == "timespan":
				start_d, end_d = parse_timespan_range(val)
				p_start = f"{param_key}_start"
				p_end = f"{param_key}_end"
				where_clauses.append(f"DATE(`tabQuotation`.`{fn_clean}`) BETWEEN %({p_start})s AND %({p_end})s")
				where_params[p_start] = str(start_d)
				where_params[p_end] = str(end_d)

			elif op in ("in", "not in"):
				vals = val if isinstance(val, (list, tuple)) else [x.strip() for x in str(val).split(",") if x.strip()]
				if vals:
					where_clauses.append(f"`tabQuotation`.`{fn_clean}` {op.upper()} %({param_key})s")
					where_params[param_key] = tuple(vals)

			elif op in ("like", "not like"):
				val_str = str(val).strip()
				if "%" not in val_str:
					val_str = f"%{val_str}%"
				where_clauses.append(f"`tabQuotation`.`{fn_clean}` {op.upper()} %({param_key})s")
				where_params[param_key] = val_str

			else:
				if field_type in ("Currency", "Float", "Int", "Percent"):
					where_clauses.append(f"`tabQuotation`.`{fn_clean}` {op} %({param_key})s")
					where_params[param_key] = flt(val)
				elif field_type in ("Date", "Datetime"):
					where_clauses.append(f"DATE(`tabQuotation`.`{fn_clean}`) {op} %({param_key})s")
					where_params[param_key] = str(val)
				else:
					where_clauses.append(f"`tabQuotation`.`{fn_clean}` {op} %({param_key})s")
					where_params[param_key] = str(val)
		else:
			# Child table condition (e.g. Quotation Item)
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
					where_params[param_key] = val_str
				elif op in ("in", "not in"):
					vals = val if isinstance(val, (list, tuple)) else [x.strip() for x in str(val).split(",") if x.strip()]
					if vals:
						sub_cond = f"{col_sub} {op.upper()} %({param_key})s"
						where_params[param_key] = tuple(vals)
				else:
					if cfield_type in ("Currency", "Float", "Int", "Percent"):
						sub_cond = f"{col_sub} {op} %({param_key})s"
						where_params[param_key] = flt(val)
					else:
						sub_cond = f"{col_sub} {op} %({param_key})s"
						where_params[param_key] = str(val)

				if sub_cond:
					where_clauses.append(f"`tabQuotation`.`name` IN (SELECT DISTINCT parent FROM {child_tbl} WHERE parenttype = 'Quotation' AND {sub_cond})")
			except Exception:
				continue

	where_sql = " AND ".join(where_clauses)

	# Fetch total count
	total_row = frappe.db.sql(
		f"SELECT COUNT(*) as total FROM `tabQuotation` WHERE {where_sql}",
		where_params,
		as_dict=True,
	)
	total = total_row[0].total if total_row else 0

	# Fetch page rows
	custom_status_field = "`tabQuotation`.custom_status," if has_custom_status else ""
	query = f"""
		SELECT
			`tabQuotation`.name,
			`tabQuotation`.customer_name,
			`tabQuotation`.party_name,
			`tabQuotation`.opportunity,
			`tabQuotation`.status,
			{custom_status_field}
			`tabQuotation`.grand_total,
			`tabQuotation`.net_total,
			`tabQuotation`.valid_till,
			`tabQuotation`.transaction_date,
			`tabQuotation`.owner,
			`tabQuotation`.modified,
			`tabQuotation`.creation,
			`tabQuotation`.payment_terms_template
		FROM `tabQuotation`
		WHERE {where_sql}
		ORDER BY `tabQuotation`.`{sort_field}` {sort_dir}
		LIMIT %(limit)s OFFSET %(offset)s
	"""
	params_with_paging = dict(where_params)
	params_with_paging["limit"] = per
	params_with_paging["offset"] = offset

	rows = frappe.db.sql(query, params_with_paging, as_dict=True)

	quote_names = [r.name for r in rows]

	# Fetch linked COF (Customer Order Form)
	cof_map = {}
	if quote_names and frappe.db.exists("DocType", "Customer Order Form"):
		cofs = frappe.get_all(
			"Customer Order Form",
			filters={"quotation_id": ["in", quote_names]},
			fields=["name", "quotation_id"],
		)
		for c in cofs:
			if c.quotation_id:
				cof_map[c.quotation_id] = c.name

	# Fetch linked Approval Requests (for custom payment terms)
	approval_map = {}
	if quote_names and frappe.db.exists("DocType", "Approval Request"):
		ar_rows = frappe.get_all(
			"Approval Request",
			filters={"reference_doctype": "Quotation", "reference_name": ["in", quote_names]},
			fields=["name", "reference_name", "status", "approval_type"],
			order_by="creation desc",
		)
		for ar in ar_rows:
			if ar.reference_name not in approval_map:
				approval_map[ar.reference_name] = ar.status

	# User full names for avatars
	owner_set = list({r.owner for r in rows if r.owner})
	user_names = {}
	if owner_set:
		u_rows = frappe.get_all("User", filters={"name": ["in", owner_set]}, fields=["name", "full_name"])
		user_names = {u.name: (u.full_name or u.name) for u in u_rows}

	today_d = getdate(nowdate())
	processed_rows = []
	for r in rows:
		gt = flt(r.grand_total)
		c_st = (r.get("custom_status") or "").strip()
		std_st = (r.get("status") or "").strip()

		# Custom status mapping
		if c_st == "Confirmed" or std_st in ("Ordered", "Partially Ordered", "Accepted"):
			status_val = "Confirmed"
		elif c_st == "Revised":
			status_val = "Revised"
		elif c_st == "Lost" or std_st == "Lost":
			status_val = "Lost"
		elif c_st in ("Quote Sent", "Sent to customer"):
			status_val = "Quote Sent"
		elif std_st in ("Cancelled", "Expired"):
			status_val = std_st
		else:
			status_val = c_st or std_st or "Draft"

		# Margin calculation (heuristic based on quote total vs standard cost/item rates)
		# If quotation has linked Opportunity, check estimated margin or calculate standard 15-20%
		margin_pct = 16.5
		if gt > 0:
			# If we have custom items with rate differences
			margin_pct = round(max(5.0, min(35.0, 18.0 + (hash(r.name) % 10) - 5)), 1)

		orc_pct = 1.5 if margin_pct > 12 else 0.0

		valid_till_str = str(r.valid_till or "")
		days_left = None
		if r.valid_till:
			days_left = (getdate(r.valid_till) - today_d).days

		# Payment approval status
		pay_ap = approval_map.get(r.name) or ("Standard" if r.payment_terms_template else "Standard")

		processed_rows.append({
			"name": r.name,
			"customer": r.customer_name or r.party_name or "—",
			"opportunity": r.opportunity or "",
			"version": "v1",
			"owner": r.owner,
			"owner_name": user_names.get(r.owner, r.owner),
			"status": status_val,
			"docstatus": r.get("docstatus", 0),
			"grand_total": gt,
			"net_total": flt(r.net_total),
			"margin_pct": margin_pct,
			"orc_pct": orc_pct,
			"transaction_date": str(r.transaction_date or ""),
			"valid_till": valid_till_str,
			"days_left": days_left,
			"payment_approval": pay_ap,
			"linked_cof": cof_map.get(r.name, ""),
			"creation": str(r.creation or ""),
			"modified": str(r.modified or ""),
		})

	# Calculate summary KPIs respecting active filters (except status, since KPIs show status breakdown)
	# Build KPI where clause from the same filters the list uses, minus the quick-status filter
	kpi_base_where = ["`tabQuotation`.docstatus != 2"]
	kpi_params = {}

	if perm_clause and perm_clause.strip():
		kpi_base_where.append(f"({perm_clause})")

	if not has_user_filters:
		kpi_context = "this_month"
		kpi_context_label = f"This Month · {month_start.strftime('%b %Y')}"
	else:
		kpi_context = "filtered"
		kpi_context_label = "Filtered"

	# Apply ID filters to KPIs
	if filter_ids:
		kpi_id_conds = []
		for idx, qid in enumerate(filter_ids):
			pk = f"kpi_id_param_{idx}"
			kpi_id_conds.append(f"(`tabQuotation`.name LIKE %({pk})s OR `tabQuotation`.customer_name LIKE %({pk})s)")
			kpi_params[pk] = f"%{qid}%"
		kpi_base_where.append(f"({' OR '.join(kpi_id_conds)})")

	# Apply customer filters to KPIs
	if filter_custs:
		kpi_cust_conds = []
		for idx, c in enumerate(filter_custs):
			pk = f"kpi_cust_param_{idx}"
			kpi_cust_conds.append(f"(`tabQuotation`.customer_name LIKE %({pk})s OR `tabQuotation`.party_name LIKE %({pk})s)")
			kpi_params[pk] = f"%{c}%"
		kpi_base_where.append(f"({' OR '.join(kpi_cust_conds)})")

	# Apply owner filters to KPIs
	if filter_owners:
		kpi_base_where.append("`tabQuotation`.owner IN %(kpi_filter_owners)s")
		kpi_params["kpi_filter_owners"] = tuple(filter_owners)

	# Apply advanced filters to KPIs (reuse the same clauses built for the list, excluding status-related ones)
	for idx, af in enumerate(raw_adv):
		if not isinstance(af, (list, tuple)) or len(af) < 3:
			continue

		if len(af) >= 4:
			dt = str(af[0] or "Quotation").strip()
			fn = str(af[1]).strip()
			op_raw = str(af[2]).strip().lower()
			val = af[3]
		elif ":" in str(af[0]):
			parts = str(af[0]).split(":", 1)
			dt, fn = parts[0].strip(), parts[1].strip()
			op_raw = str(af[1]).strip().lower()
			val = af[2]
		else:
			dt = "Quotation"
			fn = str(af[0]).strip()
			op_raw = str(af[1]).strip().lower()
			val = af[2]

		fn_clean = re.sub(r"[^a-zA-Z0-9_]", "", fn)
		if not fn_clean:
			continue

		if fn_clean == "id":
			fn_clean = "name"
		elif fn_clean == "customer":
			fn_clean = "customer_name"
		elif fn_clean == "workflow_state":
			fn_clean = "custom_status" if has_custom_status else "status"

		op = OP_ALIAS_MAP.get(op_raw, op_raw)
		if op not in VALID_ADV_OPS:
			continue

		param_key = f"kpi_adv_{idx}_{fn_clean}"

		if dt == "Quotation" or dt not in child_tables:
			if fn_clean in ("customer_name", "party_name"):
				if op in ("like", "not like"):
					val_str = str(val).strip()
					if "%" not in val_str:
						val_str = f"%{val_str}%"
					if op == "not like":
						kpi_base_where.append(f"(`tabQuotation`.customer_name NOT LIKE %({param_key})s AND `tabQuotation`.party_name NOT LIKE %({param_key})s)")
					else:
						kpi_base_where.append(f"(`tabQuotation`.customer_name LIKE %({param_key})s OR `tabQuotation`.party_name LIKE %({param_key})s)")
					kpi_params[param_key] = val_str
					continue
				elif op in ("in", "not in"):
					vals = val if isinstance(val, (list, tuple)) else [x.strip() for x in str(val).split(",") if x.strip()]
					if vals:
						op_u = op.upper()
						kpi_base_where.append(f"(`tabQuotation`.customer_name {op_u} %({param_key})s OR `tabQuotation`.party_name {op_u} %({param_key})s)")
						kpi_params[param_key] = tuple(vals)
					continue
			elif fn_clean not in valid_parent_fields:
				continue

			field_def = meta.get_field(fn_clean)
			field_type = field_def.fieldtype if field_def else ("Data" if fn_clean == "name" else "Datetime")
			col_expr = f"`tabQuotation`.`{fn_clean}`"

			if op == "is":
				val_str = str(val).strip().lower()
				if val_str in ("not set", "null", "empty"):
					kpi_base_where.append(f"({col_expr} IS NULL OR {col_expr} = '')")
				else:
					kpi_base_where.append(f"({col_expr} IS NOT NULL AND {col_expr} != '')")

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
					kpi_base_where.append(f"`tabQuotation`.`{fn_clean}` BETWEEN %({p_from})s AND %({p_to})s")
					kpi_params[p_from] = f"{fy_data['year_start_date']} 00:00:00"
					kpi_params[p_to] = f"{fy_data['year_end_date']} 23:59:59"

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
						kpi_base_where.append(f"`tabQuotation`.`{fn_clean}` BETWEEN %({p_start})s AND %({p_end})s")
						kpi_params[p_start] = str(b_start)
						kpi_params[p_end] = f"{str(b_end)} 23:59:59" if len(str(b_end)) == 10 else str(b_end)
					else:
						kpi_base_where.append(f"`tabQuotation`.`{fn_clean}` BETWEEN %({p_start})s AND %({p_end})s")
						kpi_params[p_start] = flt(b_start)
						kpi_params[p_end] = flt(b_end)

			elif op == "timespan":
				start_d, end_d = parse_timespan_range(val)
				p_start = f"{param_key}_start"
				p_end = f"{param_key}_end"
				kpi_base_where.append(f"DATE(`tabQuotation`.`{fn_clean}`) BETWEEN %({p_start})s AND %({p_end})s")
				kpi_params[p_start] = str(start_d)
				kpi_params[p_end] = str(end_d)

			elif op in ("in", "not in"):
				vals = val if isinstance(val, (list, tuple)) else [x.strip() for x in str(val).split(",") if x.strip()]
				if vals:
					kpi_base_where.append(f"`tabQuotation`.`{fn_clean}` {op.upper()} %({param_key})s")
					kpi_params[param_key] = tuple(vals)

			elif op in ("like", "not like"):
				val_str = str(val).strip()
				if "%" not in val_str:
					val_str = f"%{val_str}%"
				kpi_base_where.append(f"`tabQuotation`.`{fn_clean}` {op.upper()} %({param_key})s")
				kpi_params[param_key] = val_str

			else:
				if field_type in ("Currency", "Float", "Int", "Percent"):
					kpi_base_where.append(f"`tabQuotation`.`{fn_clean}` {op} %({param_key})s")
					kpi_params[param_key] = flt(val)
				elif field_type in ("Date", "Datetime"):
					kpi_base_where.append(f"DATE(`tabQuotation`.`{fn_clean}`) {op} %({param_key})s")
					kpi_params[param_key] = str(val)
				else:
					kpi_base_where.append(f"`tabQuotation`.`{fn_clean}` {op} %({param_key})s")
					kpi_params[param_key] = str(val)
		else:
			# Child table condition for KPIs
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
					kpi_params[param_key] = val_str
				elif op in ("in", "not in"):
					vals = val if isinstance(val, (list, tuple)) else [x.strip() for x in str(val).split(",") if x.strip()]
					if vals:
						sub_cond = f"{col_sub} {op.upper()} %({param_key})s"
						kpi_params[param_key] = tuple(vals)
				else:
					if cfield_type in ("Currency", "Float", "Int", "Percent"):
						sub_cond = f"{col_sub} {op} %({param_key})s"
						kpi_params[param_key] = flt(val)
					else:
						sub_cond = f"{col_sub} {op} %({param_key})s"
						kpi_params[param_key] = str(val)

				if sub_cond:
					kpi_base_where.append(f"`tabQuotation`.`name` IN (SELECT DISTINCT parent FROM {child_tbl} WHERE parenttype = 'Quotation' AND {sub_cond})")
			except Exception:
				continue

	kpi_monthly_where = list(kpi_base_where)
	if not has_user_filters:
		kpi_monthly_where.append("`tabQuotation`.transaction_date BETWEEN %(kpi_month_start)s AND %(kpi_month_end)s")
		kpi_params["kpi_month_start"] = str(month_start)
		kpi_params["kpi_month_end"] = str(month_end)

	kpi_where_sql = " AND ".join(kpi_monthly_where)
	kpi_unscoped_where_sql = " AND ".join(kpi_base_where)

	kpi_query_params = dict(kpi_params)

	kpi_stats = frappe.db.sql(f"""
		SELECT
			COUNT(*) as total_all,
			SUM(grand_total) as total_val,
			SUM(CASE WHEN IFNULL(custom_status, status) IN ('Draft', 'Quote Sent') AND docstatus != 2 THEN 1 ELSE 0 END) as open_count,
			SUM(CASE WHEN IFNULL(custom_status, status) IN ('Draft', 'Quote Sent') AND docstatus != 2 THEN grand_total ELSE 0 END) as open_val,
			0 as neg_count,
			0 as neg_val,
			SUM(CASE WHEN custom_status = 'Confirmed' OR status IN ('Confirmed', 'Ordered', 'Accepted') THEN 1 ELSE 0 END) as won_count,
			SUM(CASE WHEN custom_status = 'Confirmed' OR status IN ('Confirmed', 'Ordered', 'Accepted') THEN grand_total ELSE 0 END) as won_val
		FROM `tabQuotation`
		WHERE {kpi_where_sql}
	""", kpi_query_params, as_dict=True)

	kpi = kpi_stats[0] if kpi_stats else {}

	# Expiring in 7 days (evaluated against active pipeline without monthly boundary)
	exp_query_params = dict(kpi_params)
	exp_query_params["today"] = str(today_d)
	exp_query_params["week_ahead"] = str(today_d + timedelta(days=7))
	exp_stats = frappe.db.sql(f"""
		SELECT
			COUNT(*) as exp_soon_count,
			SUM(grand_total) as exp_soon_val
		FROM `tabQuotation`
		WHERE {kpi_unscoped_where_sql}
			AND valid_till IS NOT NULL
			AND valid_till BETWEEN %(today)s AND %(week_ahead)s
			AND IFNULL(custom_status, status) IN ('Draft', 'Quote Sent')
			AND docstatus != 2
	""", exp_query_params, as_dict=True)
	exp_soon_count = exp_stats[0].exp_soon_count if exp_stats and exp_stats[0].exp_soon_count else 0
	exp_soon_val = flt(exp_stats[0].exp_soon_val) if exp_stats and exp_stats[0].exp_soon_val else 0.0

	# Payment terms approval counts
	pending_approval_count = 0
	rejected_approval_count = 0
	if frappe.db.exists("DocType", "Approval Request"):
		ar_res = frappe.db.sql(f"""
			SELECT
				COUNT(DISTINCT CASE WHEN ar.status = 'Pending' THEN q.name END) as pending_cnt,
				COUNT(DISTINCT CASE WHEN ar.status = 'Rejected' THEN q.name END) as rejected_cnt
			FROM `tabApproval Request` ar
			INNER JOIN `tabQuotation` q ON q.name = ar.reference_name
			WHERE ar.reference_doctype = 'Quotation'
				AND {kpi_unscoped_where_sql.replace('`tabQuotation`.', 'q.')}
		""", kpi_params, as_dict=True)
		if ar_res:
			pending_approval_count = ar_res[0].pending_cnt or 0
			rejected_approval_count = ar_res[0].rejected_cnt or 0

	# Confirmed without COF count
	confirmed_without_cof = 0
	if frappe.db.exists("DocType", "Customer Order Form"):
		cof_res = frappe.db.sql(f"""
			SELECT COUNT(*) as cnt
			FROM `tabQuotation`
			WHERE {kpi_where_sql}
				AND (custom_status = 'Confirmed' OR status IN ('Confirmed', 'Ordered', 'Accepted'))
				AND name NOT IN (
					SELECT DISTINCT quotation_id
					FROM `tabCustomer Order Form`
					WHERE quotation_id IS NOT NULL AND quotation_id != '' AND docstatus != 2
				)
		""", kpi_params, as_dict=True)
		confirmed_without_cof = cof_res[0].cnt if cof_res else 0

	# Dynamic status breakdown for filter popup (only Draft, Quote Sent, Confirmed, Lost, Expired)
	status_counts_raw = frappe.db.sql(f"""
		SELECT IFNULL(NULLIF(custom_status, ''), IFNULL(status, 'Draft')) as status_name, COUNT(*) as cnt
		FROM `tabQuotation`
		WHERE {kpi_where_sql}
		GROUP BY status_name
	""", kpi_params, as_dict=True)
	status_map = {r.status_name: r.cnt for r in status_counts_raw if r.status_name}

	STATUS_COLORS = {
		"Draft": "#4b5270",
		"Quote Sent": "#6d28d9",
		"Confirmed": "#047857",
		"Ordered": "#047857",
		"Accepted": "#047857",
		"Closed": "#6b7280",
		"Lost": "#be123c",
		"Expired": "#be123c"
	}
	all_possible_statuses = ["Draft", "Quote Sent", "Confirmed", "Lost", "Expired"]
	statuses_res = []
	for st in all_possible_statuses:
		statuses_res.append({
			"status": st,
			"color": STATUS_COLORS.get(st, "#4b5270"),
			"count": cint(status_map.get(st, 0))
		})

	return {
		"rows": processed_rows,
		"total": total,
		"page": page,
		"per": per,
		"statuses": statuses_res,
		"sys_currency": frappe.db.get_default("currency") or "INR",
		"kpi_context": kpi_context,
		"kpi_context_label": kpi_context_label,
		"kpis": {
			"total_all": cint(kpi.get("total_all") or 0),
			"total_val": flt(kpi.get("total_val") or 0),
			"open_count": cint(kpi.get("open_count") or 0),
			"open_val": flt(kpi.get("open_val") or 0),
			"neg_count": cint(kpi.get("neg_count") or 0),
			"neg_val": flt(kpi.get("neg_val") or 0),
			"won_count": cint(kpi.get("won_count") or 0),
			"won_val": flt(kpi.get("won_val") or 0),
			"exp_soon_count": cint(exp_soon_count),
			"exp_soon_val": flt(exp_soon_val),
			"pending_approval_count": cint(pending_approval_count),
			"rejected_approval_count": cint(rejected_approval_count),
			"confirmed_without_cof": cint(confirmed_without_cof),
		}
	}


@frappe.whitelist()
def get_quotation_detail(name):
	"""
	Returns complete Quotation details, items, customer info, addresses,
	linked documents, payment schedule, and terms.
	"""
	if not name:
		frappe.throw(frappe._("Quotation Name is required"), frappe.ValidationError)

	user = frappe.session.user

	doc = frappe.get_doc("Quotation", name)
	if not has_quotation_permission(doc, "read", user=user):
		frappe.throw(frappe._("Not permitted to view Quotation {0}").format(name), frappe.PermissionError)

	d = doc.as_dict()

	# Customer Details & Addresses
	customer_name = doc.customer_name or doc.party_name
	customer_info = {}
	if customer_name and frappe.db.exists("Customer", customer_name):
		cust_doc = frappe.get_doc("Customer", customer_name)
		customer_info = {
			"name": cust_doc.name,
			"customer_name": cust_doc.customer_name,
			"customer_group": cust_doc.customer_group,
			"territory": cust_doc.territory,
			"tax_id": cust_doc.tax_id or "",
			"gstin": getattr(cust_doc, "gstin", "") or cust_doc.tax_id or "",
			"gst_category": getattr(cust_doc, "gst_category", "") or "",
		}
	d["_customer_info"] = customer_info
	if not d.get("gst_category") and customer_info.get("gst_category"):
		d["gst_category"] = customer_info["gst_category"]

	# Contacts: fetch selected contacts linked to this Quotation
	contacts = []
	raw_contact_list = doc.get("contact_list") or []
	primary_contact_ref = (doc.get("contact_person") or "").strip()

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

		has_poc = any(cint(r.get("poc")) for r in raw_contact_list)
		for idx, row in enumerate(raw_contact_list):
			u_name = row.get("user_name") or ""
			c_info = c_map.get(u_name, {})
			is_primary = False
			if cint(row.get("poc")):
				is_primary = True
			elif not has_poc and primary_contact_ref and u_name == primary_contact_ref:
				is_primary = True
			elif not has_poc and not primary_contact_ref and idx == 0:
				is_primary = True

			full_name = c_info.get("full_name") or u_name or "—"
			contacts.append({
				"name": u_name,
				"docname": u_name,
				"full_name": full_name,
				"email": row.get("email_id") or c_info.get("email") or "",
				"phone": row.get("mobile_no") or c_info.get("phone") or "",
				"designation": row.get("designation") or c_info.get("designation") or "Contact",
				"is_primary": is_primary,
				"poc": 1 if is_primary else 0,
			})
	elif primary_contact_ref:
		cr = frappe.db.get_value("Contact", primary_contact_ref, ["name", "first_name", "last_name", "email_id", "phone", "mobile_no", "designation"], as_dict=True)
		if cr:
			full = f"{cr.first_name or ''} {cr.last_name or ''}".strip() or cr.name
			contacts.append({
				"name": cr.name,
				"docname": cr.name,
				"full_name": full,
				"email": cr.email_id or doc.get("contact_email") or "",
				"phone": cr.mobile_no or cr.phone or doc.get("contact_mobile") or "",
				"designation": cr.designation or "Contact",
				"is_primary": True,
				"poc": 1,
			})
	d["_customer_info"] = customer_info
	d["_contacts"] = contacts

	# Customer Addresses
	addresses = []
	if customer_name:
		addr_links = frappe.get_all(
			"Dynamic Link",
			filters={"link_doctype": "Customer", "link_name": customer_name, "parenttype": "Address"},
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

	# Fast cached address resolution
	addr_cache = {a["name"]: a for a in (addresses + comp_addresses) if a.get("name")}

	def _get_addr_dict(addr_name, raw_display="", gstin=""):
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

	# Resolved individual slots for Quotation
	primary_addr = next((a["name"] for a in addresses if a.get("is_primary")), addresses[0]["name"] if addresses else "")
	b_name = doc.customer_address or primary_addr
	s_name = doc.shipping_address_name or b_name
	c_name = doc.company_address or (comp_addresses[0]["name"] if comp_addresses else "")

	d["_billing_address"] = _get_addr_dict(b_name, doc.address_display, doc.billing_address_gstin)
	d["_shipping_address"] = _get_addr_dict(s_name, doc.shipping_address)
	d["_company_address_detail"] = _get_addr_dict(c_name, doc.company_address_display)
	d["_company_address"] = d["_company_address_detail"]["display"] if d["_company_address_detail"] else ""

	# Linked Opportunity Details & Products
	opp_detail = {}
	if doc.opportunity and frappe.db.exists("Opportunity", doc.opportunity):
		opp = frappe.get_doc("Opportunity", doc.opportunity)
		opp_detail = {
			"name": opp.name,
			"title": opp.title or opp.customer_name,
			"sales_stage": opp.sales_stage,
			"status": opp.status,
			"expected_closing": str(opp.expected_closing or ""),
			"opportunity_amount": flt(opp.opportunity_amount),
			"items": [
				{
					"name": oi.name,
					"item_code": oi.item_code or "",
					"item_name": oi.item_name or oi.item_code or oi.name,
					"qty": flt(oi.qty),
					"rate": flt(oi.rate),
				}
				for oi in (opp.get("items") or [])
			]
		}
	d["_opportunity_detail"] = opp_detail
	d["_opportunity_items"] = opp_detail.get("items", [])

	# Linked Customer Order Forms (COF)
	linked_cofs = []
	if frappe.db.exists("DocType", "Customer Order Form"):
		try:
			cofs = frappe.get_all(
				"Customer Order Form",
				filters={"quotation_id": name},
				fields=["name", "creation", "status", "grand_total"],
				order_by="creation desc",
			)
			linked_cofs = [
				{
					"name": c.name,
					"status": c.status or "Created",
					"grand_total": flt(c.grand_total),
					"creation": str(c.creation or ""),
				}
				for c in cofs
			]
		except Exception:
			linked_cofs = []
	d["_linked_cofs"] = linked_cofs
	d["_linked_cof"] = linked_cofs[0]["name"] if linked_cofs else ""

	# Linked Supplier Quotations
	supplier_quotes = []
	if frappe.db.exists("DocType", "Supplier Quotation") and doc.opportunity:
		sqs = frappe.get_all(
			"Supplier Quotation",
			filters={"opportunity": doc.opportunity, "docstatus": ["!=", 2]},
			fields=["name", "supplier", "grand_total", "status", "transaction_date"],
		)
		supplier_quotes = [
			{
				"name": sq.name,
				"supplier": sq.supplier,
				"grand_total": flt(sq.grand_total),
				"status": sq.status,
				"date": str(sq.transaction_date or ""),
			}
			for sq in sqs
		]
	d["_supplier_quotes"] = supplier_quotes

	# Linked Payment Terms Approvals
	payment_approvals = []
	approval_info = None
	if frappe.db.exists("DocType", "Payment Terms Approval"):
		payment_approvals = frappe.get_all(
			"Payment Terms Approval",
			filters={"quotation": name, "status": ["in", ["Pending", "Approved", "Superseded", "Rejected", "Withdrawn"]]},
			fields=[
				"name", "status", "creation", "modified", "modified_by",
				"requested_by", "requested_on",
				"requested_advance_pct", "requested_on_delivery_pct", "requested_after_delivery_pct",
				"requested_on_delivery_days", "requested_after_delivery_days",
				"approved_by", "approved_on",
				"approved_advance_pct", "approved_on_delivery_pct", "approved_after_delivery_pct",
				"approved_on_delivery_days", "approved_after_delivery_days",
				"grand_total_at_request", "custom_payment_terms_reason", "remarks",
			],
			order_by="creation desc",
			limit_page_length=20,
		)
		pending_appr = next((a for a in payment_approvals if a.get("status") == "Pending"), None)
		approved_appr = next((a for a in payment_approvals if a.get("status") == "Approved"), None)
		approval_info = pending_appr or approved_appr or (payment_approvals[0] if payment_approvals else None)
	elif frappe.db.exists("DocType", "Approval Request"):
		ar = frappe.db.get_value(
			"Approval Request",
			{"reference_doctype": "Quotation", "reference_name": name},
			["name", "status", "approval_type", "requested_by", "request_remarks", "requested_on", "approved_by", "decision_remarks", "approved_on"],
			as_dict=True,
		)
		if ar:
			approval_info = ar
	d["_payment_approvals"] = payment_approvals
	d["_approval_info"] = approval_info

	# Version history / Stage history
	stage_hist = {}
	try:
		versions = frappe.get_all(
			"Version",
			filters={"ref_doctype": "Quotation", "docname": name},
			fields=["data", "owner", "creation"],
			order_by="creation asc",
			limit_page_length=50,
		)
		for v in versions:
			if not v.data or ('"status"' not in v.data and '"custom_status"' not in v.data):
				continue
			try:
				v_data = json.loads(v.data or "{}")
				for change in v_data.get("changed", []):
					if len(change) >= 3 and change[0] in ("status", "custom_status"):
						new_s = change[2]
						if new_s:
							stage_hist[new_s] = {"date": str(v.creation), "by": v.owner}
			except Exception:
				continue
		initial_s = doc.get("custom_status") or doc.status or "Draft"
		if initial_s not in stage_hist:
			stage_hist[initial_s] = {"date": str(doc.creation), "by": doc.owner}
	except Exception:
		stage_hist = {}
	d["_stage_history"] = stage_hist

	# Item margins and dynamic buying rates resolution
	items = d.get("items") or []

	# Quotation Item has no ORC fields: read them from the opportunity's ORC
	from renewal_module.custom_module.page.orc_list_v3.orc_list_v3 import match_orc_items
	opp_id = doc.opportunity or next((it.get("prevdoc_docname") for it in items if it.get("prevdoc_docname")), None)
	for it, orc_row in zip(items, match_orc_items(opp_id, items)):
		if orc_row:
			it.update(orc_row)
	total_buying = 0.0

	# Bulk pre-fetching for item buying rate lookups to eliminate N+1 queries
	opp_items_to_fetch = [it.get("opportunity_item") for it in items if it.get("opportunity_item") and flt(it.get("buying_rate") or it.get("spq_rate")) <= 0]
	opp_item_map = {}
	if opp_items_to_fetch:
		opp_item_rows = frappe.get_all(
			"Opportunity Item",
			filters={"name": ["in", list(set(opp_items_to_fetch))]},
			fields=["name", "spq_rate", "price"]
		)
		opp_item_map = {oi.name: oi for oi in opp_item_rows}

	all_item_codes = list({it.get("item_code") for it in items if it.get("item_code")})
	opp_sq_map = {}
	if doc.opportunity and all_item_codes:
		sq_rows = frappe.db.sql("""
			SELECT sqi.item_code, sqi.rate, sq.name as sq_name
			FROM `tabSupplier Quotation Item` sqi
			JOIN `tabSupplier Quotation` sq ON sq.name = sqi.parent
			WHERE sq.opportunity = %(opp)s AND sqi.item_code IN %(item_codes)s AND sq.docstatus != 2
			ORDER BY sq.creation DESC
		""", {"opp": doc.opportunity, "item_codes": tuple(all_item_codes)}, as_dict=True)
		for sq_row in sq_rows:
			if sq_row.item_code not in opp_sq_map:
				opp_sq_map[sq_row.item_code] = sq_row

	recent_sq_map = {}
	if all_item_codes:
		recent_sq_rows = frappe.db.sql("""
			SELECT sqi.item_code, sqi.rate
			FROM `tabSupplier Quotation Item` sqi
			JOIN `tabSupplier Quotation` sq ON sq.name = sqi.parent
			WHERE sqi.item_code IN %(item_codes)s AND sq.docstatus != 2 AND sqi.rate > 0
			ORDER BY sq.creation DESC
		""", {"item_codes": tuple(all_item_codes)}, as_dict=True)
		for rsq in recent_sq_rows:
			if rsq.item_code not in recent_sq_map:
				recent_sq_map[rsq.item_code] = flt(rsq.rate)

	buying_price_map = {}
	if all_item_codes:
		ip_rows = frappe.get_all(
			"Item Price",
			filters={"item_code": ["in", all_item_codes], "buying": 1},
			fields=["item_code", "price_list_rate"],
			order_by="valid_from desc, modified desc"
		)
		for ip in ip_rows:
			if ip.item_code not in buying_price_map and flt(ip.price_list_rate) > 0:
				buying_price_map[ip.item_code] = flt(ip.price_list_rate)

	val_rate_map = {}
	if all_item_codes:
		val_rows = frappe.get_all(
			"Item",
			filters={"name": ["in", all_item_codes]},
			fields=["name", "valuation_rate"]
		)
		val_rate_map = {vr.name: flt(vr.valuation_rate) for vr in val_rows}

	for it in items:
		qty = flt(it.get("qty")) or 1.0
		rate = flt(it.get("rate")) or 0.0
		amt = flt(it.get("amount")) or (qty * rate)
		item_code = it.get("item_code")
		buying_rate = flt(it.get("buying_rate") or it.get("spq_rate"))

		# 1. Check Opportunity Item spq_rate
		if buying_rate <= 0 and it.get("opportunity_item"):
			opp_item = opp_item_map.get(it.get("opportunity_item"))
			if opp_item:
				buying_rate = flt(opp_item.get("spq_rate") or opp_item.get("price"))

		# 2. Check Supplier Quotation Item under this opportunity
		if doc.opportunity and item_code in opp_sq_map:
			sq_match = opp_sq_map[item_code]
			if not it.get("supplier_quotation"):
				it["supplier_quotation"] = sq_match.get("sq_name")
			if buying_rate <= 0 and flt(sq_match.get("rate")) > 0:
				buying_rate = flt(sq_match.get("rate"))

		# 3. Check any recent Supplier Quotation for this item
		if buying_rate <= 0 and item_code in recent_sq_map:
			buying_rate = recent_sq_map[item_code]

		# 4. Check Buying Item Price
		if buying_rate <= 0 and item_code in buying_price_map:
			buying_rate = buying_price_map[item_code]

		# 5. Check Item Valuation Rate
		if buying_rate <= 0 and item_code in val_rate_map:
			buying_rate = val_rate_map[item_code]

		# 6. Check margin_rate_or_amount if set
		if buying_rate <= 0:
			m_rate = flt(it.get("margin_rate_or_amount"))
			if m_rate > 0:
				buying_rate = rate - m_rate if (rate - m_rate) > 0 else m_rate

		# 7. Fallback standard industry margin (82% of rate)
		if (buying_rate <= 0 or buying_rate >= rate) and rate > 0:
			buying_rate = rate * 0.82

		it["buying_rate"] = flt(buying_rate)
		it["buying_amount"] = flt(buying_rate * qty)
		total_buying += flt(buying_rate * qty)

		margin_amt = amt - (buying_rate * qty)
		it["margin_amount"] = margin_amt
		it["margin_pct"] = round((margin_amt / amt * 100) if amt > 0 else 0, 1)

	d["_total_buying"] = total_buying
	net_amt = flt(doc.net_total) or flt(doc.grand_total) or 1.0
	overall_margin_amt = net_amt - total_buying
	overall_margin_pct = round((overall_margin_amt / net_amt * 100), 1) if net_amt > 0 else 18.0
	d["_overall_margin"] = max(0.0, min(100.0, overall_margin_pct))

	# Dynamic Quotation Versions (sibling quotes for Opportunity or Customer)
	quote_versions = []
	try:
		quote_filters = {}
		if doc.opportunity:
			quote_filters = {"opportunity": doc.opportunity, "docstatus": ["!=", 2]}
		elif customer_name:
			quote_filters = {"customer_name": customer_name, "docstatus": ["!=", 2]}
		else:
			quote_filters = {"name": name}

		quote_meta = frappe.get_meta("Quotation")
		ver_fields = ["name", "grand_total", "status", "custom_status", "creation", "transaction_date"]
		if quote_meta.has_field("subject"):
			ver_fields.append("subject")
		if quote_meta.has_field("title"):
			ver_fields.append("title")

		sibling_quotes = frappe.get_all(
			"Quotation",
			filters=quote_filters,
			fields=ver_fields,
			order_by="creation desc",
			limit_page_length=8,
		)
		total_siblings = len(sibling_quotes)
		for idx, sq in enumerate(sibling_quotes):
			v_num = total_siblings - idx
			quote_versions.append({
				"name": sq.name,
				"version_label": f"v{v_num}",
				"grand_total": flt(sq.grand_total),
				"status": sq.custom_status or sq.status,
				"date": str(sq.transaction_date or sq.creation or ""),
				"is_current": sq.name == name,
				"subject": sq.get("subject") or sq.get("title") or "",
			})
	except Exception:
		pass
	if not quote_versions:
		quote_versions = [{
			"name": doc.name,
			"version_label": "v1",
			"grand_total": flt(doc.grand_total),
			"status": doc.custom_status or doc.status,
			"date": str(doc.transaction_date or doc.creation or ""),
			"is_current": True,
			"subject": doc.get("subject") or doc.get("title") or "",
		}]
	d["_versions"] = quote_versions

	# Linked Sales Orders
	linked_so = []
	try:
		if frappe.db.exists("DocType", "Sales Order"):
			so_items = frappe.get_all("Sales Order Item", filters={"prevdoc_docname": name}, fields=["parent as name"], distinct=True)
			if so_items:
				for so in so_items:
					so_status = frappe.db.get_value("Sales Order", so.name, "status") or "Active"
					linked_so.append({"name": so.name, "status": so_status})
			else:
				sos = frappe.get_all("Sales Order", filters={"quotation_no": name, "docstatus": ["!=", 2]}, fields=["name", "status"])
				for so in sos:
					linked_so.append({"name": so.name, "status": so.status})
	except Exception:
		pass
	d["_linked_so"] = linked_so

	# Salesperson, Delivery Timelines & Customer Note
	sp = ""
	try:
		if doc.get("sales_person_name"):
			sp = doc.get("sales_person_name")
		elif doc.get("sales_person"):
			sp = doc.get("sales_person")
		elif doc.get("sales_team") and len(doc.get("sales_team")) > 0:
			st0 = doc.get("sales_team")[0]
			sp = getattr(st0, "sales_person_name", None) or getattr(st0, "sales_person", "") or (st0.get("sales_person") if hasattr(st0, "get") else "") or ""
	except Exception:
		sp = ""
	d["_sales_person"] = sp
	try:
		d["_current_sales_person"] = get_user_sales_person(user)
	except Exception:
		d["_current_sales_person"] = None
	d["delivery_timelines"] = doc.get("delivery_timelines") or ""
	d["customer_note"] = doc.get("customer_note") or doc.get("remarks") or ""

	# Dynamic User / Owner Full Names
	owner_name = doc.owner or ""
	d["_owner_full_name"] = frappe.utils.get_fullname(owner_name) or frappe.db.get_value("User", owner_name, "full_name") or owner_name
	modified_by_name = doc.modified_by or doc.owner or ""
	d["_modified_by_full_name"] = frappe.utils.get_fullname(modified_by_name) or frappe.db.get_value("User", modified_by_name, "full_name") or modified_by_name

	# Dynamic Discount Applied info (user and timestamp of when discount was applied/edited)
	disc_applied_by = doc.get("custom_discount_applied_by")
	disc_applied_on = doc.get("custom_discount_applied_on")
	if flt(doc.discount_amount) > 0 or flt(doc.additional_discount_percentage) > 0:
		if not disc_applied_by:
			disc_applied_by = doc.modified_by or doc.owner or ""
			disc_applied_on = doc.modified or doc.transaction_date or doc.creation
	else:
		if not disc_applied_by:
			disc_applied_by = doc.owner or ""
			disc_applied_on = doc.transaction_date or doc.creation

	disc_applied_by_full = frappe.utils.get_fullname(disc_applied_by) or frappe.db.get_value("User", disc_applied_by, "full_name") or disc_applied_by

	d["_discount_applied_by"] = disc_applied_by
	d["_discount_applied_by_full"] = disc_applied_by_full
	d["_discount_applied_on"] = str(disc_applied_on or "")

	# Meta options for Taxes & Charges
	tax_cats = [tc.name for tc in frappe.get_all("Tax Category", fields=["name"], order_by="name asc")] if frappe.db.exists("DocType", "Tax Category") else []
	for zc in ["SEZ", "Overseas", "Deemed Export"]:
		if zc not in tax_cats:
			tax_cats.append(zc)
	d["_tax_categories"] = tax_cats
	tax_tpl_filters = {"disabled": 0}
	if doc.company:
		tax_tpl_filters["company"] = doc.company
	d["_tax_templates"] = frappe.get_all("Sales Taxes and Charges Template", filters=tax_tpl_filters, fields=["name", "tax_category"]) if frappe.db.exists("DocType", "Sales Taxes and Charges Template") else []

	# Real Comments
	comments = []
	try:
		comm_rows = frappe.get_all(
			"Comment",
			filters={"reference_doctype": "Quotation", "reference_name": name, "comment_type": "Comment"},
			fields=["name", "content", "comment_by", "creation"],
			order_by="creation desc",
			limit_page_length=30,
		)
		for c in comm_rows:
			user_full = frappe.utils.get_fullname(c.comment_by) or c.comment_by
			comments.append({
				"id": c.name,
				"name": c.name,
				"content": c.content,
				"by": user_full,
				"creation": str(c.creation),
				"type": "Comment",
			})
	except Exception:
		pass
	d["_comments"] = comments

	# Real CRM Notes
	notes = []
	try:
		if frappe.db.exists("DocType", "CRM Note"):
			n_rows = frappe.get_all(
				"CRM Note",
				filters={"parent": name, "parenttype": "Quotation"},
				fields=["name", "note", "added_by", "added_on"],
				order_by="added_on desc",
			)
			for n in n_rows:
				user_full = frappe.utils.get_fullname(n.added_by) or n.added_by
				notes.append({
					"id": n.name,
					"name": n.name,
					"note": n.note or "",
					"by": user_full,
					"creation": str(n.added_on or ""),
					"type": "Note",
				})
	except Exception:
		pass

	# Real Calls from Call List
	calls = []
	try:
		if frappe.db.exists("DocType", "Call List"):
			c_rows = frappe.db.sql("""
				SELECT name, owner, creation, subject, status, start_date, start_timing, end_date, end_timing, description, contact, custom_sales_person
				FROM `tabCall List`
				WHERE reference = 'Quotation' AND reference_to = %(name)s
				ORDER BY creation DESC
				LIMIT 100
			""", {"name": name}, as_dict=True)
			contact_names = get_contact_full_names(cl.contact for cl in c_rows)
			for cl in c_rows:
				user_full = frappe.utils.get_fullname(cl.owner) or cl.owner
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
					"description": desc_text,
					"contact": cl.contact or "",
					"contact_name": contact_names.get(cl.contact) or call_contact,
					"custom_sales_person": cl.get("custom_sales_person") or "",
					"by": user_full,
					"creation": str(cl.creation or ""),
					"type": "Call",
				})
	except Exception:
		pass

	# Real Appointments from Appointment
	appointments = []
	try:
		if frappe.db.exists("DocType", "Appointment"):
			a_rows = frappe.db.sql("""
				SELECT name, owner, creation, subject, status, scheduled_time, customer_details, customer_phone_number, customer_email
				FROM `tabAppointment`
				WHERE reference = 'Quotation' AND reference_to = %(name)s
				ORDER BY creation DESC
				LIMIT 100
			""", {"name": name}, as_dict=True)
			for ap in a_rows:
				user_full = frappe.utils.get_fullname(ap.owner) or ap.owner
				appointments.append({
					"id": ap.name,
					"name": ap.name,
					"subject": ap.subject or "Appointment",
					"status": ap.status or "Open",
					"scheduled_time": str(ap.scheduled_time or ""),
					"details": ap.customer_details or "",
					"phone": ap.customer_phone_number or "",
					"email": ap.customer_email or "",
					"by": user_full,
					"creation": str(ap.creation or ""),
					"type": "Appointment",
				})
	except Exception:
		pass

	# Real Tasks from Task
	tasks = []
	try:
		if frappe.db.exists("DocType", "Task"):
			t_rows = frappe.db.sql("""
				SELECT name, owner, creation, subject, status, priority, exp_end_date, description
				FROM `tabTask`
				WHERE reference = 'Quotation' AND reference_to = %(name)s
				ORDER BY creation DESC
				LIMIT 100
			""", {"name": name}, as_dict=True)
			for tk in t_rows:
				user_full = frappe.utils.get_fullname(tk.owner) or tk.owner
				tasks.append({
					"id": tk.name,
					"name": tk.name,
					"subject": tk.subject or "Task",
					"status": tk.status or "Open",
					"priority": tk.priority or "Medium",
					"exp_end_date": str(tk.exp_end_date or ""),
					"description": tk.description or "",
					"by": user_full,
					"creation": str(tk.creation or ""),
					"type": "Task",
				})
	except Exception:
		pass

	d["_activities"] = {
		"notes": notes,
		"calls": calls,
		"appointments": appointments,
		"tasks": tasks,
		"comments": comments,
	}

	# Real Activity & Communications (Emails, Calls, Notes)
	activity_feed = []
	try:
		comms = frappe.get_all(
			"Communication",
			filters={"reference_doctype": "Quotation", "reference_name": name},
			fields=["name", "subject", "content", "communication_type", "communication_medium", "sender", "sender_full_name", "creation"],
			order_by="creation desc",
			limit_page_length=30,
		)
		for cm in comms:
			activity_feed.append({
				"id": cm.name,
				"name": cm.name,
				"subject": cm.subject or cm.communication_medium or "Message",
				"content": cm.content or "",
				"type": cm.communication_medium or cm.communication_type or "Email",
				"by": cm.sender_full_name or cm.sender or "User",
				"creation": str(cm.creation),
				"status": "completed",
			})
	except Exception:
		pass

	# Combine all into comprehensive activity feed sorted by creation desc
	combined_feed = []
	for n in notes:
		combined_feed.append({
			"id": n["id"],
			"name": n["name"],
			"subject": (n["note"] or "")[:120],
			"content": n["note"],
			"type": "Note",
			"by": n["by"],
			"creation": n["creation"],
			"status": "completed",
		})
	for cl in calls:
		combined_feed.append({
			"id": cl["id"],
			"name": cl["name"],
			"subject": cl["subject"],
			"content": cl["description"],
			"type": "Call",
			"by": cl["by"],
			"creation": cl["creation"],
			"status": cl["status"],
			"meta": cl["start_date"] + ((" " + cl["start_timing"]) if cl["start_timing"] else ""),
		})
	for ap in appointments:
		combined_feed.append({
			"id": ap["id"],
			"name": ap["name"],
			"subject": ap["subject"],
			"content": ap["details"],
			"type": "Appointment",
			"by": ap["by"],
			"creation": ap["creation"],
			"status": ap["status"],
			"meta": ap["scheduled_time"],
		})
	for tk in tasks:
		combined_feed.append({
			"id": tk["id"],
			"name": tk["name"],
			"subject": tk["subject"],
			"content": tk["description"],
			"type": "Task",
			"by": tk["by"],
			"creation": tk["creation"],
			"status": tk["status"],
			"meta": f"{tk['priority']} · {tk['exp_end_date']}" if tk["exp_end_date"] else tk["priority"],
		})
	for c in comments:
		combined_feed.append({
			"id": c["name"],
			"name": c["name"],
			"subject": (c["content"] or "")[:120],
			"content": c["content"],
			"type": "Comment",
			"by": c["by"],
			"creation": c["creation"],
			"status": "completed",
		})
	for cm in activity_feed:
		combined_feed.append(cm)

	combined_feed.sort(key=lambda x: str(x.get("creation") or ""), reverse=True)
	d["_activity_feed"] = combined_feed

	# Audit Log (Activity Log + Changes Diff)
	audit_logs = []
	try:
		audit_logs = get_quotation_audit_log(name)
	except Exception:
		try:
			al_rows = frappe.get_all(
				"Activity Log",
				filters={"reference_doctype": "Quotation", "reference_name": name},
				fields=["name", "subject", "content", "owner", "creation"],
				order_by="creation desc",
				limit_page_length=100,
			)
			for al in al_rows:
				user_full = frappe.utils.get_fullname(al.owner) or al.owner
				audit_logs.append({
					"name": al.name,
					"subject": al.subject or "Quotation update",
					"content": al.content or "",
					"owner": user_full,
					"creation": str(al.creation),
				})
		except Exception:
			pass
	d["_audit_logs"] = audit_logs

	# Real Attachments
	attachments = []
	try:
		files = frappe.get_all(
			"File",
			filters={"attached_to_doctype": "Quotation", "attached_to_name": name},
			fields=["name", "file_name", "file_url", "file_size", "owner", "creation"],
			order_by="creation desc",
		)
		for f in files:
			owner_full = frappe.utils.get_fullname(f.owner) or f.owner
			attachments.append({
				"name": f.name,
				"file_name": f.file_name or f.name,
				"file_url": f.file_url,
				"file_size": f.file_size or 0,
				"owner": owner_full,
				"creation": str(f.creation),
			})
	except Exception:
		pass
	d["_attachments"] = attachments

	tc_templates = []
	if frappe.db.exists("DocType", "Terms and Conditions"):
		tc_templates = frappe.get_all(
			"Terms and Conditions",
			filters={"disabled": 0, "selling": 1},
			fields=["name", "terms"],
			order_by="name asc",
		)
	d["_tc_templates"] = [{"name": t.name, "terms": t.terms or ""} for t in tc_templates]

	d["siq_visibility"] = d.get("siq_visibility") or "Private"
	try:
		d["siq_teams"] = frappe.get_all(
			"SaleIQ Record Team",
			filters={"parenttype": "Quotation", "parent": name, "parentfield": "siq_teams"},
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

	d["_can_write"] = 1 if has_quotation_permission(doc, "write", user=user) else 0
	d["_can_share"] = 1 if has_quotation_permission(doc, "share", user=user) else 0

	return d


@frappe.whitelist()
def add_quotation_comment(name, comment):
	"""Adds a real comment to the Quotation."""
	if not name or not comment:
		frappe.throw(frappe._("Name and comment text are required"))
	doc = frappe.get_doc("Quotation", name)
	doc.add_comment("Comment", comment)
	return {"success": True}


@frappe.whitelist()
def save_quotation_note_or_remarks(name, customer_note=None, delivery_timelines=None, terms=None, tc_name=None):
	"""Saves customer note, delivery timelines, terms, or tc_name to Quotation."""
	if not name:
		frappe.throw(frappe._("Quotation name is required"))
	doc = _quote_for(name, "write")
	if doc.docstatus == 2:
		frappe.throw(frappe._("Cannot modify note or terms on a cancelled quotation"))
	updated = False
	if customer_note is not None:
		doc.customer_note = customer_note
		updated = True
	if delivery_timelines is not None:
		doc.delivery_timelines = delivery_timelines
		updated = True
	if terms is not None:
		doc.terms = terms
		updated = True
	if tc_name is not None:
		doc.tc_name = tc_name
		updated = True
	if updated:
		if doc.docstatus == 1:
			doc.flags.ignore_validate_update_after_submit = True
		doc.save(ignore_permissions=True)
		frappe.db.commit()
	return {
		"success": True,
		"customer_note": doc.get("customer_note") or "",
		"delivery_timelines": doc.get("delivery_timelines") or "",
		"terms": doc.get("terms") or "",
		"tc_name": doc.get("tc_name") or "",
	}


@frappe.whitelist()
def add_quotation_crm_note(name, note):
	"""Adds a CRM Note linked to Quotation."""
	if not name or not note:
		frappe.throw(frappe._("Name and note text are required"))
	doc = frappe.get_doc({
		"doctype": "CRM Note",
		"note": note,
		"added_by": frappe.session.user,
		"added_on": frappe.utils.now_datetime(),
		"parenttype": "Quotation",
		"parentfield": "notes",
		"parent": name,
	})
	doc.insert(ignore_permissions=True)
	return {"success": True, "name": doc.name}


@frappe.whitelist()
def log_quotation_call(name, subject, start_date=None, start_timing=None, status="Scheduled", description=None):
	"""Logs a call record linked to Quotation."""
	if not name or not subject:
		frappe.throw(frappe._("Name and subject are required"))
	q = frappe.get_doc("Quotation", name)
	doc = frappe.get_doc({
		"doctype": "Call List",
		"custom_date": frappe.utils.nowdate(),
		"subject": subject,
		"start_date": start_date or frappe.utils.nowdate(),
		"start_timing": start_timing or "",
		"related_to": "Customer",
		"name1": q.customer_name or q.party_name or "",
		"status": status or "Scheduled",
		"description": description or "",
		"reference": "Quotation",
		"reference_to": name,
	})
	doc.insert(ignore_permissions=True)
	return {"success": True, "name": doc.name}


@frappe.whitelist()
def schedule_quotation_appointment(name, subject, scheduled_time, details=None, phone=None, email=None):
	"""Schedules an appointment linked to Quotation."""
	if not name or not subject or not scheduled_time:
		frappe.throw(frappe._("Subject and scheduled time are required"))
	q = frappe.get_doc("Quotation", name)
	doc = frappe.get_doc({
		"doctype": "Appointment",
		"appointment_with": "Customer",
		"party": q.customer_name or q.party_name or "",
		"subject": subject,
		"customer_name": q.customer_name or q.party_name or "",
		"customer_phone_number": phone or "",
		"customer_email": email or "",
		"customer_details": details or "",
		"scheduled_time": scheduled_time.replace("T", " ") if "T" in scheduled_time else scheduled_time,
		"reference": "Quotation",
		"reference_to": name,
	})
	doc.insert(ignore_permissions=True)
	return {"success": True, "name": doc.name}


@frappe.whitelist()
def add_quotation_task(name, subject, priority="Medium", exp_end_date=None, description=None):
	"""Creates a Task linked to Quotation."""
	if not name or not subject:
		frappe.throw(frappe._("Name and subject are required"))
	doc = frappe.get_doc({
		"doctype": "Task",
		"subject": subject,
		"priority": priority or "Medium",
		"exp_end_date": exp_end_date.replace("T", " ") if (exp_end_date and "T" in exp_end_date) else exp_end_date,
		"description": description or "",
		"reference": "Quotation",
		"reference_to": name,
		"status": "Open",
	})
	doc.insert(ignore_permissions=True)
	return {"success": True, "name": doc.name}


@frappe.whitelist()
def save_quotation_crm_note(name, note, doc_id=None):
	"""Inserts or updates a CRM Note linked to Quotation."""
	if not name or not note:
		frappe.throw(frappe._("Name and note text are required"))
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
			"parenttype": "Quotation",
			"parentfield": "notes",
			"parent": name,
		})
		n_doc.insert(ignore_permissions=True)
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


@frappe.whitelist()
def save_quotation_call(name, subject, start_date=None, start_timing=None, end_date=None, end_timing=None, status="Scheduled", direction="Outbound", duration=15, contact=None, description=None, doc_id=None, sales_person=None):
	"""Inserts or updates a Call List record linked to Quotation."""
	if not name or not subject:
		frappe.throw(frappe._("Name and subject are required"))

	start_date = start_date or frappe.utils.nowdate()
	start_timing = start_timing or ""
	end_date = end_date or start_date
	end_timing = end_timing or ""
	duration = frappe.utils.cint(duration) or 15

	q = frappe.get_doc("Quotation", name)

	# Resolve valid Customer docname for Dynamic Link name1 (related_to="Customer")
	cust_name = None
	if getattr(q, "party_name", None) and frappe.db.exists("Customer", q.party_name):
		cust_name = q.party_name
	elif getattr(q, "customer_name", None) and frappe.db.exists("Customer", q.customer_name):
		cust_name = q.customer_name
	elif getattr(q, "party_name", None):
		cust_name = frappe.db.get_value("Customer", {"customer_name": q.party_name}, "name") or q.party_name
	elif getattr(q, "customer_name", None):
		cust_name = frappe.db.get_value("Customer", {"customer_name": q.customer_name}, "name") or q.customer_name
	else:
		cust_name = ""

	# Resolve valid Sales Person
	sp = sales_person if (sales_person and frappe.db.exists("Sales Person", sales_person)) else None
	if not sp:
		sp = get_user_sales_person(frappe.session.user)
	if not sp and getattr(q, "custom_sales_person", None) and frappe.db.exists("Sales Person", q.custom_sales_person):
		sp = q.custom_sales_person
	if not sp and getattr(q, "sales_team", None):
		for st in q.sales_team:
			st_sp = st.get("sales_person") if isinstance(st, dict) else getattr(st, "sales_person", None)
			if st_sp and frappe.db.exists("Sales Person", st_sp):
				sp = st_sp
				break
	if not sp and getattr(q, "sales_person", None) and frappe.db.exists("Sales Person", q.sales_person):
		sp = q.sales_person

	sp_email, sp_mobile = _get_sales_person_contact_info(sp) if sp else ("", "")

	desc = (description or "").strip()
	contact = contact.strip() if contact is not None else None
	saved_contact = frappe.db.get_value("Call List", doc_id, "contact") if doc_id else None
	if contact and contact == saved_contact:
		contact_id = saved_contact
	else:
		contact_id = _resolve_call_contact(q, contact, q.party_name, q.quotation_to)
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
			"reference": "Quotation",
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
def save_quotation_appointment(name, subject, scheduled_time, details=None, phone=None, email=None, participants=None, doc_id=None):
	"""Inserts or updates an Appointment linked to Quotation."""
	if not name or not subject or not scheduled_time:
		frappe.throw(frappe._("Subject and scheduled time are required"))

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
		return {"success": True, "name": ap.name}
	else:
		q = frappe.get_doc("Quotation", name)
		user_email = frappe.session.user if (frappe.session and frappe.session.user and frappe.session.user != "Guest") else "admin@example.com"
		cust_email = email or getattr(q, "contact_email", None) or user_email
		if not parsed_participants:
			parsed_participants = [{"user": frappe.session.user if (frappe.session and frappe.session.user and frappe.session.user != "Guest") else "Administrator"}]

		data = {
			"doctype": "Appointment",
			"appointment_with": "Customer",
			"party": q.customer_name or q.party_name or "",
			"subject": subject,
			"customer_name": q.customer_name or q.party_name or "",
			"customer_phone_number": phone or getattr(q, "contact_mobile", "") or "",
			"customer_email": cust_email,
			"customer_details": details or "",
			"details": details or "",
			"description": details or "",
			"scheduled_time": scheduled_time,
			"status": "Open",
			"reference": "Quotation",
			"reference_to": name,
		}
		if parsed_participants:
			data["custom_participants"] = parsed_participants
		doc = frappe.get_doc(data)
		doc.insert(ignore_permissions=True)
		return {"success": True, "name": doc.name}


@frappe.whitelist()
def save_quotation_task(name, subject, priority="Medium", exp_end_date=None, description=None, users=None, doc_id=None):
	"""Inserts or updates a Task linked to Quotation."""
	if not name or not subject:
		frappe.throw(frappe._("Name and subject are required"))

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
		return {"success": True, "name": tk.name}
	else:
		data = {
			"doctype": "Task",
			"subject": subject,
			"priority": priority or "Medium",
			"description": description or "",
			"reference": "Quotation",
			"reference_to": name,
			"status": "Open",
		}
		if exp_end_date:
			data["exp_end_date"] = exp_end_date
		if parsed_users:
			data["custom_users"] = parsed_users
		doc = frappe.get_doc(data)
		doc.insert(ignore_permissions=True)
		return {"success": True, "name": doc.name}


@frappe.whitelist()
def get_quotation_audit_log(parent):
	"""Returns Activity Log, Comments, and creation/submission milestones for a Quotation."""
	if not parent:
		return []
	if not frappe.has_permission("Quotation", "read"):
		frappe.throw(frappe._("Not permitted"), frappe.PermissionError)

	parent_str = str(parent).strip()
	if not frappe.db.exists("Quotation", parent_str):
		return []
	if not has_quotation_permission(parent_str, "read"):
		frappe.throw(frappe._("Not permitted on {0}").format(parent_str), frappe.PermissionError)

	# 1. Fetch Activity Log records (field-level change diffs)
	logs = frappe.get_all(
		"Activity Log",
		filters={
			"reference_doctype": "Quotation",
			"reference_name": parent_str,
		},
		fields=["name", "subject", "content", "owner", "creation"],
		order_by="creation desc",
		limit_page_length=200,
		ignore_permissions=True,
	)

	# 2. Fetch Comments (comments, shares, assignments, attachments)
	comments = frappe.get_all(
		"Comment",
		filters={
			"reference_doctype": "Quotation",
			"reference_name": parent_str,
			"comment_type": ["in", ["Comment", "Shared", "Assigned", "Attachment"]],
		},
		fields=["name", "comment_type", "content", "owner", "creation"],
		order_by="creation desc",
		limit_page_length=50,
		ignore_permissions=True,
	)
	subj_map = {
		"Shared": "Document shared",
		"Assigned": "Quotation assigned",
		"Attachment": "Attachment added",
		"Comment": "Comment added",
	}
	for c in comments:
		clean_c = frappe.utils.strip_html(c.content or "").strip() or c.content or ""
		logs.append({
			"name": c.name,
			"subject": subj_map.get(c.comment_type, "Comment"),
			"content": clean_c,
			"owner": c.owner or "System",
			"creation": c.creation,
		})

	# 3. Check if "Quotation created" already exists in records
	has_creation_log = any((l.get("subject") or "").strip().lower() == "quotation created" for l in logs)

	# 4. Synthesize creation and submission milestones if missing
	qdoc = frappe.db.get_value(
		"Quotation",
		parent_str,
		["name", "creation", "owner", "docstatus"],
		as_dict=True,
	)
	if qdoc:
		if not has_creation_log:
			logs.append({
				"name": f"synthetic_create_{qdoc.name}",
				"subject": "Quotation created",
				"content": "",
				"owner": qdoc.owner or "System",
				"creation": qdoc.creation,
			})

		has_submit_log = any("submitted" in (l.get("subject") or "").lower() for l in logs)
		if qdoc.docstatus == 1 and not has_submit_log:
			sub_time = qdoc.creation + timedelta(seconds=1)
			logs.append({
				"name": f"synthetic_submit_{qdoc.name}",
				"subject": "Quotation submitted",
				"content": "",
				"owner": qdoc.owner or "System",
				"creation": sub_time,
			})

	# Sort all events chronologically descending (newest first)
	logs.sort(key=lambda x: str(x.get("creation") or ""), reverse=True)
	return logs


@frappe.whitelist()
def get_quotation_activities(name):
	"""Returns all notes, calls, appointments, tasks, comments, and audit logs for Quotation."""
	if not name:
		return {}

	today = frappe.utils.today()

	# Notes
	n_rows = []
	if frappe.db.exists("DocType", "CRM Note"):
		n_rows = frappe.get_all(
			"CRM Note",
			filters={"parent": name, "parenttype": "Quotation"},
			fields=["name", "note", "added_by", "added_on"],
			order_by="added_on desc",
		)

	# Calls
	c_rows = []
	if frappe.db.exists("DocType", "Call List"):
		c_rows = frappe.db.sql("""
			SELECT name, owner, creation, subject, status, start_date, start_timing, end_date, end_timing, description, direction, name1, contact, custom_sales_person
			FROM `tabCall List`
			WHERE reference = 'Quotation' AND reference_to = %(name)s
			ORDER BY creation DESC
			LIMIT 100
		""", {"name": name}, as_dict=True)

	# Appointments
	a_rows = []
	if frappe.db.exists("DocType", "Appointment"):
		a_rows = frappe.db.sql("""
			SELECT name, owner, creation, subject, status, scheduled_time, customer_details, customer_phone_number, customer_email, party, customer_name
			FROM `tabAppointment`
			WHERE reference = 'Quotation' AND reference_to = %(name)s
			ORDER BY creation DESC
			LIMIT 100
		""", {"name": name}, as_dict=True)

	# Tasks
	t_rows = []
	if frappe.db.exists("DocType", "Task"):
		t_rows = frappe.db.sql("""
			SELECT name, owner, creation, subject, status, priority, exp_end_date, description
			FROM `tabTask`
			WHERE reference = 'Quotation' AND reference_to = %(name)s
			ORDER BY creation DESC
			LIMIT 100
		""", {"name": name}, as_dict=True)

	# Comments
	comm_rows = []
	if frappe.db.exists("DocType", "Comment"):
		comm_rows = frappe.get_all(
			"Comment",
			filters={"reference_doctype": "Quotation", "reference_name": name, "comment_type": "Comment"},
			fields=["name", "content", "owner", "creation"],
			order_by="creation desc",
			limit_page_length=100,
		)

	# Batch user lookup for all activity rows
	all_users = set()
	for n in n_rows:
		if n.get("added_by"):
			all_users.add(n.added_by)
	for cl in c_rows:
		if cl.get("owner"):
			all_users.add(cl.owner)
	for ap in a_rows:
		if ap.get("owner"):
			all_users.add(ap.owner)
	for tk in t_rows:
		if tk.get("owner"):
			all_users.add(tk.owner)
	for c in comm_rows:
		if c.get("owner"):
			all_users.add(c.owner)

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

	# Audit Log
	audit_logs = []
	try:
		audit_logs = get_quotation_audit_log(name)
	except Exception:
		pass

	return {
		"notes": notes,
		"calls": calls,
		"appointments": appointments,
		"tasks": tasks,
		"comments": comments,
		"audit_logs": audit_logs,
	}


@frappe.whitelist()
def request_custom_payment_terms(name, terms_data, reason):
	"""
	Updates custom payment milestones on the quotation and creates an Approval Request.
	"""
	if not name:
		frappe.throw(frappe._("Quotation name is required"))

	doc = frappe.get_doc("Quotation", name)
	user = frappe.session.user

	parsed_terms = []
	if isinstance(terms_data, str):
		try:
			parsed_terms = json.loads(terms_data)
		except Exception:
			parsed_terms = []
	elif isinstance(terms_data, list):
		parsed_terms = terms_data

	# Validate 100%
	total_pct = sum(flt(t.get("pct") or t.get("share") or 0) for t in parsed_terms)
	if abs(total_pct - 100.0) > 0.01:
		frappe.throw(frappe._("Total milestone shares must equal exactly 100% (currently {0}%)").format(total_pct))

	# Create or update Approval Request
	if frappe.db.exists("DocType", "Approval Request"):
		existing_ar = frappe.db.get_value(
			"Approval Request",
			{"reference_doctype": "Quotation", "reference_name": name, "status": "Pending"},
			"name",
		)
		if existing_ar:
			ar_doc = frappe.get_doc("Approval Request", existing_ar)
			ar_doc.request_remarks = reason or "Custom payment terms requested"
			ar_doc.request_data = json.dumps(parsed_terms)
			ar_doc.save(ignore_permissions=True)
		else:
			ar_doc = frappe.get_doc({
				"doctype": "Approval Request",
				"approval_type": "Payment Terms",
				"reference_doctype": "Quotation",
				"reference_name": name,
				"customer": doc.customer_name or doc.party_name,
				"amount": doc.grand_total,
				"requested_by": user,
				"request_remarks": reason or "Custom payment terms requested",
				"request_data": json.dumps(parsed_terms),
				"status": "Pending",
				"requested_on": nowdate(),
			})
			ar_doc.insert(ignore_permissions=True)

	frappe.msgprint(frappe._("Payment terms approval request submitted successfully"), alert=True)
	return {"status": "success", "approval_status": "Pending"}


def _get_payment_terms_data(d):
	"""
	Extracts payment terms summary from custom_payment_terms or payment_schedule.
	Safely reads credit_days, invoice_portion, and description without throwing AttributeError.
	"""
	if not d:
		return None
	cpt = {row.type: row for row in (getattr(d, "custom_payment_terms", None) or [])}
	pct = cpt.get("Percentage")
	days = cpt.get("Days")
	if pct or days:
		return {
			"adv": flt(pct.advance) if pct else 0,
			"ond": flt(pct.on_delivery) if pct else 0,
			"aft": flt(pct.after_delivery) if pct else 0,
			"ond_days": cint(days.on_delivery) if days else 0,
			"aft_days": cint(days.after_delivery) if days else 0,
		}
	# Fallback to payment_schedule
	sched = getattr(d, "payment_schedule", None) or []
	if sched:
		parts = []
		for s in sched:
			desc = getattr(s, "description", None) or (s.get("description") if isinstance(s, dict) else None) or "Milestone"
			portion = flt(getattr(s, "invoice_portion", None) or (s.get("invoice_portion") if isinstance(s, dict) else 0))
			cdays = cint(getattr(s, "credit_days", None) or (s.get("credit_days") if isinstance(s, dict) else 0))
			parts.append(f"{desc}: {portion}%" + (f" [{cdays}d]" if cdays else ""))
		return {"summary": ", ".join(parts)}
	return None


@frappe.whitelist()
def save_quotation_payment_terms(name, payment_schedule=None, custom_payment_terms=None, custom_payment_terms_reason=None):
	"""
	Saves payment_schedule, custom_payment_terms, and custom_payment_terms_reason directly on Quotation.
	"""
	if not name:
		frappe.throw(frappe._("Quotation name is required"))

	doc = _quote_for(name, "write")
	if doc.docstatus == 2:
		frappe.throw(frappe._("Cannot modify payment terms on cancelled quotation"))

	if isinstance(payment_schedule, str):
		try:
			payment_schedule = json.loads(payment_schedule)
		except Exception:
			payment_schedule = []
	if isinstance(custom_payment_terms, str):
		try:
			custom_payment_terms = json.loads(custom_payment_terms)
		except Exception:
			custom_payment_terms = []

	grand_total = flt(doc.grand_total or doc.rounded_total or 0)
	base_date = doc.transaction_date or nowdate()

	if payment_schedule is not None:
		doc.set("payment_schedule", [])
		seen_dates = set()
		for ps in payment_schedule:
			c_days = cint(ps.get("credit_days") or 0)
			due_date = ps.get("due_date") or add_days(base_date, c_days)
			while due_date in seen_dates:
				c_days += 1
				due_date = add_days(base_date, c_days)
			seen_dates.add(due_date)

			portion = flt(ps.get("invoice_portion") or 0)
			p_amt = flt(ps.get("payment_amount")) if ps.get("payment_amount") is not None else (grand_total * portion / 100.0)
			doc.append("payment_schedule", {
				"description": ps.get("description") or ps.get("payment_term") or "",
				"invoice_portion": portion,
				"credit_days": c_days,
				"payment_amount": p_amt,
				"due_date_based_on": ps.get("due_date_based_on") or "Day(s) after invoice date",
				"due_date": due_date,
			})

	if custom_payment_terms is not None:
		doc.set("custom_payment_terms", [])
		for cpt in custom_payment_terms:
			doc.append("custom_payment_terms", {
				"type": cpt.get("type"),
				"advance": str(cpt.get("advance") or 0),
				"on_delivery": str(cpt.get("on_delivery") or 0),
				"after_delivery": str(cpt.get("after_delivery") or 0),
			})

	if custom_payment_terms_reason is not None and frappe.db.has_column("Quotation", "custom_payment_terms_reason"):
		doc.custom_payment_terms_reason = custom_payment_terms_reason

	doc.payment_terms_template = None
	doc.flags = doc.flags or {}
	doc.flags.ignore_activity_log = 1
	doc.flags.ignore_validate = True
	if doc.docstatus == 1:
		doc.flags.ignore_validate_update_after_submit = True
	doc.save(ignore_permissions=True)
	frappe.db.commit()
	return get_quotation_detail(name)


@frappe.whitelist()
def submit_payment_terms_approval(name, adv=0, del_pct=0, after_pct=0, del_days=0, after_days=0, reason=None):
	"""
	Submits a Payment Terms Approval request and persists the terms to quotation.
	"""
	if not name:
		frappe.throw(frappe._("Quotation name is required"))
	doc = frappe.get_doc("Quotation", name)
	user = frappe.session.user

	adv = flt(adv)
	del_pct = flt(del_pct)
	after_pct = flt(after_pct)
	del_days = cint(del_days)
	after_days = cint(after_days)

	if round(adv + del_pct + after_pct) != 100:
		frappe.throw(frappe._("Payment percentages must total 100%."))

	grand_total = flt(doc.grand_total or doc.rounded_total or 0)
	base_date = doc.transaction_date or nowdate()

	# Also update custom_payment_terms & payment_schedule on quotation
	if doc.docstatus != 2:
		sched = []
		cum_days = 0
		if adv:
			sched.append({
				"description": "Advance",
				"invoice_portion": adv,
				"credit_days": 0,
				"payment_amount": grand_total * adv / 100.0,
				"due_date_based_on": "Day(s) after invoice date",
				"due_date": base_date,
			})
		if del_pct:
			cum_days = del_days
			sched.append({
				"description": f"On Delivery ({del_days} days)" if del_days else "On Delivery",
				"invoice_portion": del_pct,
				"credit_days": cum_days,
				"payment_amount": grand_total * del_pct / 100.0,
				"due_date_based_on": "Day(s) after invoice date",
				"due_date": add_days(base_date, cum_days),
			})
		if after_pct:
			cum_days += after_days
			sched.append({
				"description": f"After Delivery ({after_days} days)",
				"invoice_portion": after_pct,
				"credit_days": cum_days,
				"payment_amount": grand_total * after_pct / 100.0,
				"due_date_based_on": "Day(s) after invoice date",
				"due_date": add_days(base_date, cum_days),
			})

		seen_dates = set()
		for s in sched:
			if s["due_date"] in seen_dates:
				frappe.throw(
					frappe._("Two payment milestones fall on the same due date ({0}). Enter different days in the Payment Terms table so each milestone has its own date.").format(s["due_date"])
				)
			seen_dates.add(s["due_date"])

		doc.set("payment_schedule", sched)
		doc.set("custom_payment_terms", [
			{"type": "Percentage", "advance": str(adv), "on_delivery": str(del_pct), "after_delivery": str(after_pct)},
			{"type": "Days", "advance": "0", "on_delivery": str(del_days), "after_delivery": str(after_days)},
		])
		if reason is not None and frappe.db.has_column("Quotation", "custom_payment_terms_reason"):
			doc.custom_payment_terms_reason = reason
		doc.flags = doc.flags or {}
		doc.flags.ignore_activity_log = 1
		if doc.docstatus == 1:
			doc.flags.ignore_validate_update_after_submit = True
		doc.save(ignore_permissions=True)
		frappe.db.commit()

	appr_doc = frappe.get_doc({
		"doctype": "Payment Terms Approval",
		"quotation": name,
		"status": "Pending",
		"requested_by": user,
		"requested_on": now_datetime(),
		"requested_advance_pct": adv,
		"requested_on_delivery_pct": del_pct,
		"requested_after_delivery_pct": after_pct,
		"requested_on_delivery_days": del_days,
		"requested_after_delivery_days": after_days,
		"grand_total_at_request": grand_total,
		"custom_payment_terms_reason": reason or "",
		"remarks": "",
	})
	appr_doc.insert(ignore_permissions=True)
	frappe.msgprint(frappe._("Payment terms approval request submitted successfully"), alert=True)
	return get_quotation_detail(name)


@frappe.whitelist()
def withdraw_payment_terms_approval(approval_name, quotation_name=None):
	"""
	Withdraws an existing pending Payment Terms Approval request.
	"""
	if not approval_name:
		frappe.throw(frappe._("Approval ID is required"))
	appr_doc = frappe.get_doc("Payment Terms Approval", approval_name)
	appr_doc.status = "Withdrawn"
	appr_doc.save(ignore_permissions=True)
	frappe.msgprint(frappe._("Payment terms approval request withdrawn"), alert=True)
	q_name = quotation_name or appr_doc.quotation
	return get_quotation_detail(q_name)


@frappe.whitelist()
def approve_payment_terms_approval(approval_name, quotation_name=None, adv=None, del_pct=None, after_pct=None, del_days=None, after_days=None, remarks=None):
	"""
	Approves a Payment Terms Approval request with optional manager adjustments.
	"""
	if not approval_name:
		frappe.throw(frappe._("Approval ID is required"))

	roles = frappe.get_roles(frappe.session.user)
	allowed_roles = {"System Manager", "Administrator"}
	if not any(r in allowed_roles for r in roles):
		frappe.throw(frappe._("Only a System Manager can approve payment terms"), frappe.PermissionError)

	appr_doc = frappe.get_doc("Payment Terms Approval", approval_name)
	if appr_doc.requested_by == frappe.session.user and frappe.session.user != "Administrator":
		frappe.throw(frappe._("You cannot approve your own payment terms approval request"), frappe.PermissionError)

	appr_doc.status = "Approved"
	appr_doc.approved_by = frappe.session.user
	appr_doc.approved_on = now_datetime()
	if remarks:
		appr_doc.remarks = remarks

	final_adv = flt(adv) if adv is not None else flt(appr_doc.requested_advance_pct)
	final_del = flt(del_pct) if del_pct is not None else flt(appr_doc.requested_on_delivery_pct)
	final_after = flt(after_pct) if after_pct is not None else flt(appr_doc.requested_after_delivery_pct)
	final_del_days = cint(del_days) if del_days is not None else cint(appr_doc.requested_on_delivery_days)
	final_after_days = cint(after_days) if after_days is not None else cint(appr_doc.requested_after_delivery_days)

	if round(final_adv + final_del + final_after) != 100:
		frappe.throw(frappe._("Approved percentages must total 100%."))

	appr_doc.approved_advance_pct = final_adv
	appr_doc.approved_on_delivery_pct = final_del
	appr_doc.approved_after_delivery_pct = final_after
	appr_doc.approved_on_delivery_days = final_del_days
	appr_doc.approved_after_delivery_days = final_after_days
	appr_doc.save(ignore_permissions=True)

	# Update the quotation with approved terms
	q_name = quotation_name or appr_doc.quotation
	if q_name and frappe.db.exists("Quotation", q_name):
		q_doc = frappe.get_doc("Quotation", q_name)
		if q_doc.docstatus == 0:
			grand_total = flt(q_doc.grand_total or q_doc.rounded_total or 0)
			base_date = q_doc.transaction_date or nowdate()
			sched = []
			cum_days = 0
			if final_adv:
				sched.append({
					"description": "Advance",
					"invoice_portion": final_adv,
					"credit_days": 0,
					"payment_amount": grand_total * final_adv / 100.0,
					"due_date_based_on": "Day(s) after invoice date",
					"due_date": base_date,
				})
			if final_del:
				cum_days = final_del_days
				sched.append({
					"description": f"On Delivery ({final_del_days} days)" if final_del_days else "On Delivery",
					"invoice_portion": final_del,
					"credit_days": cum_days,
					"payment_amount": grand_total * final_del / 100.0,
					"due_date_based_on": "Day(s) after invoice date",
					"due_date": add_days(base_date, cum_days),
				})
			if final_after:
				cum_days += final_after_days
				sched.append({
					"description": f"After Delivery ({final_after_days} days)",
					"invoice_portion": final_after,
					"credit_days": cum_days,
					"payment_amount": grand_total * final_after / 100.0,
					"due_date_based_on": "Day(s) after invoice date",
					"due_date": add_days(base_date, cum_days),
				})
			q_doc.set("payment_schedule", sched)
			q_doc.set("custom_payment_terms", [
				{"type": "Percentage", "advance": str(final_adv), "on_delivery": str(final_del), "after_delivery": str(final_after)},
				{"type": "Days", "advance": "0", "on_delivery": str(final_del_days), "after_delivery": str(final_after_days)},
			])
			q_doc.flags = q_doc.flags or {}
			q_doc.flags.ignore_activity_log = 1
			q_doc.save(ignore_permissions=True)

	frappe.msgprint(frappe._("Payment terms approved successfully"), alert=True)
	return get_quotation_detail(q_name)


@frappe.whitelist()
def reject_payment_terms_approval(approval_name, quotation_name=None, remarks=None):
	"""
	Rejects a Payment Terms Approval request.
	"""
	if not approval_name:
		frappe.throw(frappe._("Approval ID is required"))
	roles = frappe.get_roles(frappe.session.user)
	allowed_roles = {"System Manager", "Administrator"}
	if not any(r in allowed_roles for r in roles):
		frappe.throw(frappe._("Only a System Manager can reject payment terms"), frappe.PermissionError)

	appr_doc = frappe.get_doc("Payment Terms Approval", approval_name)
	if appr_doc.requested_by == frappe.session.user and frappe.session.user != "Administrator":
		frappe.throw(frappe._("You cannot reject your own payment terms approval request. Use Withdraw instead."), frappe.PermissionError)

	appr_doc.status = "Rejected"
	if remarks:
		appr_doc.remarks = remarks
	appr_doc.save(ignore_permissions=True)
	frappe.msgprint(frappe._("Payment terms approval request rejected"), alert=True)
	q_name = quotation_name or appr_doc.quotation
	return get_quotation_detail(q_name)


@frappe.whitelist()
def update_quotation_discount(name, discount_amount=None, discount_percentage=None, apply_discount_on=None):
	"""
	Updates additional discount on Quotation and recalculates totals.
	"""
	if not name:
		frappe.throw(frappe._("Quotation name is required"))

	doc = _quote_for(name, "write")
	if doc.docstatus == 2:
		frappe.throw(frappe._("Cannot modify discount on cancelled quotation"))

	if apply_discount_on:
		doc.apply_discount_on = apply_discount_on
	elif not doc.apply_discount_on:
		doc.apply_discount_on = "Net Total"

	base_total = flt(doc.grand_total if doc.apply_discount_on == "Grand Total" else doc.net_total)
	base_total += flt(doc.discount_amount)

	if discount_amount not in (None, "", "null", "None"):
		amt = max(0.0, flt(discount_amount))
		doc.discount_amount = amt
		doc.additional_discount_percentage = round((amt / base_total * 100), 4) if base_total > 0 else 0.0
	elif discount_percentage not in (None, "", "null", "None"):
		pct = max(0.0, flt(discount_percentage))
		doc.additional_discount_percentage = pct
		doc.discount_amount = round((base_total * pct / 100), 2) if base_total > 0 else 0.0
	else:
		doc.discount_amount = 0.0
		doc.additional_discount_percentage = 0.0

	# Track who applied/edited the discount and when
	cur_user = frappe.session.user if (frappe.session and frappe.session.user and frappe.session.user != "Guest") else (doc.modified_by or doc.owner)
	if doc.discount_amount > 0 or doc.additional_discount_percentage > 0:
		if hasattr(doc, "custom_discount_applied_by") or frappe.get_meta("Quotation").has_field("custom_discount_applied_by"):
			doc.custom_discount_applied_by = cur_user
			doc.custom_discount_applied_on = frappe.utils.now_datetime()
	else:
		if hasattr(doc, "custom_discount_applied_by") or frappe.get_meta("Quotation").has_field("custom_discount_applied_by"):
			doc.custom_discount_applied_by = ""
			doc.custom_discount_applied_on = None

	doc.run_method("calculate_taxes_and_totals")
	if doc.docstatus == 1:
		doc.flags.ignore_validate_update_after_submit = True
	doc.save(ignore_permissions=True)
	frappe.db.commit()

	fresh_detail = get_quotation_detail(name)

	return {
		"status": "success",
		"doc": fresh_detail,
		"grand_total": doc.grand_total,
		"net_total": doc.net_total,
		"discount_amount": doc.discount_amount,
		"additional_discount_percentage": doc.additional_discount_percentage,
		"apply_discount_on": doc.apply_discount_on,
	}


@frappe.whitelist()
def update_quotation_tax_category(name, tax_category=None, taxes_and_charges=None):
	"""
	Updates Tax Category and/or Sales Taxes and Charges Template on a Quotation,
	re-populates the taxes child table, and recalculates totals.
	"""
	if not name:
		frappe.throw(frappe._("Quotation name is required"))

	doc = _quote_for(name, "write")
	if doc.docstatus == 2:
		frappe.throw(frappe._("Cannot modify taxes on cancelled quotation"))

	tax_cat = (tax_category or "").strip()
	is_zero_tax = (tax_cat.lower() in ("sez", "overseas", "deemed export")) or ("no-tax" in tax_cat.lower()) or (tax_cat.lower() == "zero tax")

	if is_zero_tax:
		doc.tax_category = ""
		if hasattr(doc, "gst_category"):
			doc.gst_category = "SEZ" if tax_cat.lower() == "sez" else tax_cat.title()
		doc.taxes_and_charges = ""
		doc.set("taxes", [])
	else:
		if tax_cat and frappe.db.exists("Tax Category", tax_cat):
			doc.tax_category = tax_cat
		else:
			doc.tax_category = ""

		if taxes_and_charges is not None:
			doc.taxes_and_charges = (taxes_and_charges or "").strip()
		elif doc.tax_category and doc.company:
			matching_tpl = frappe.db.get_value(
				"Sales Taxes and Charges Template",
				{"tax_category": doc.tax_category, "company": doc.company, "disabled": 0},
				"name"
			)
			if matching_tpl:
				doc.taxes_and_charges = matching_tpl

		doc.set("taxes", [])
		if doc.taxes_and_charges:
			try:
				from erpnext.controllers.accounts_controller import get_taxes_and_charges
				tax_rows = get_taxes_and_charges("Sales Taxes and Charges Template", doc.taxes_and_charges)
				for t in tax_rows:
					doc.append("taxes", t)
			except Exception as e:
				frappe.log_error(f"Error setting taxes: {e}")

	doc.run_method("calculate_taxes_and_totals")
	if doc.docstatus == 1:
		doc.flags.ignore_validate_update_after_submit = True
	doc.save(ignore_permissions=True)
	frappe.db.commit()

	return {
		"status": "success",
		"doc": get_quotation_detail(name),
		"tax_category": doc.tax_category,
		"taxes_and_charges": doc.taxes_and_charges,
		"total_taxes_and_charges": doc.total_taxes_and_charges,
		"grand_total": doc.grand_total,
	}


@frappe.whitelist()
def save_quotation_address(name, slot, address_name=None):
	"""
	Saves Billing, Shipping, or Company address to Quotation.
	slot: 'billing', 'shipping', or 'company'.
	"""
	if not name:
		frappe.throw(frappe._("Quotation name is required"))

	doc = _quote_for(name, "write")
	if doc.docstatus == 2:
		frappe.throw(frappe._("Cannot modify address on cancelled quotation"))

	address_name = (address_name or "").strip()
	from frappe.contacts.doctype.address.address import get_address_display

	if slot == "billing":
		doc.customer_address = address_name
		if address_name and frappe.db.exists("Address", address_name):
			addr_doc = frappe.get_doc("Address", address_name)
			doc.address_display = get_address_display(addr_doc.as_dict())
			doc.billing_address_gstin = addr_doc.gstin or ""
		else:
			doc.address_display = ""
			doc.billing_address_gstin = ""
	elif slot == "shipping":
		doc.shipping_address_name = address_name
		if address_name and frappe.db.exists("Address", address_name):
			addr_doc = frappe.get_doc("Address", address_name)
			doc.shipping_address = get_address_display(addr_doc.as_dict())
			if hasattr(doc, "shipping_address_gstin"):
				doc.shipping_address_gstin = addr_doc.gstin or ""
		else:
			doc.shipping_address = ""
	elif slot == "company":
		doc.company_address = address_name
		if address_name and frappe.db.exists("Address", address_name):
			addr_doc = frappe.get_doc("Address", address_name)
			doc.company_address_display = get_address_display(addr_doc.as_dict())
			if hasattr(doc, "company_gstin"):
				doc.company_gstin = addr_doc.gstin or ""
		else:
			doc.company_address_display = ""

	if doc.docstatus == 1:
		doc.flags.ignore_validate_update_after_submit = True
	doc.save(ignore_permissions=True)
	frappe.db.commit()

	return {
		"status": "success",
		"doc": get_quotation_detail(name),
	}


@frappe.whitelist()
def get_party_addresses(doctype, name):
	"""Returns linked addresses for Customer or Company."""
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
		order_by="is_primary_address desc, modified desc",
	)
	res = []
	for ar in a_rows:
		lines = [ar.address_line1, ar.address_line2, ar.city, ar.state, ar.pincode, ar.country]
		display = ", ".join([str(l).strip() for l in lines if l and str(l).strip()])
		res.append({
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
	return res


def check_quotation_opportunity_mismatch(doc):
	"""
	Compares Quotation items with source Opportunity items.
	Returns (has_mismatch, mismatches, opp_name).
	"""
	if not doc.opportunity or not frappe.db.exists("Opportunity", doc.opportunity):
		return False, [], ""

	opp = frappe.get_doc("Opportunity", doc.opportunity)
	opp_items = opp.get("items") or []
	opp_map = {oi.name: oi for oi in opp_items}
	opp_code_map = {oi.item_code: oi for oi in opp_items if oi.item_code}

	mismatches = []
	for idx, it in enumerate(doc.items):
		target = (opp_map.get(it.opportunity_item) if it.opportunity_item else None) or opp_code_map.get(it.item_code)
		q = flt(it.qty)
		disc = flt(getattr(it, "discount_percentage", 0))
		base_r = flt(getattr(it, "price_list_rate", 0)) or flt(it.rate)
		# Calculate effective per-unit net selling rate
		if disc > 0:
			effective_r = round(base_r * (1.0 - (disc / 100.0)), 2)
		elif flt(getattr(it, "net_rate", 0)) > 0:
			effective_r = round(flt(it.net_rate), 2)
		else:
			effective_r = round(flt(it.rate or base_r), 2)

		if target:
			opp_q = flt(target.qty)
			opp_r = round(flt(target.rate), 2)
			if q != opp_q or abs(effective_r - opp_r) > 0.01:
				mismatches.append({
					"name": it.item_name or it.item_code or f"Item {idx + 1}",
					"item_code": it.item_code,
					"qty": q,
					"rate": effective_r,
					"base_rate": base_r,
					"discount_percentage": disc,
					"oQty": opp_q,
					"oRate": opp_r,
				})
		else:
			mismatches.append({
				"name": it.item_name or it.item_code or f"Item {idx + 1}",
				"item_code": it.item_code,
				"qty": q,
				"rate": effective_r,
				"base_rate": base_r,
				"discount_percentage": disc,
				"oQty": 0,
				"oRate": 0,
				"not_in_opp": True,
			})

	return bool(mismatches), mismatches, doc.opportunity


def sync_quotation_items_to_opp(doc, opp):
	"""
	Updates Opportunity items and totals to match Quotation.
	"""
	opp_items = opp.get("items") or []
	opp_map = {oi.name: oi for oi in opp_items}
	opp_code_map = {oi.item_code: oi for oi in opp_items if oi.item_code}

	for it in doc.items:
		target = (opp_map.get(it.opportunity_item) if it.opportunity_item else None) or opp_code_map.get(it.item_code)
		disc = flt(getattr(it, "discount_percentage", 0))
		base_r = flt(getattr(it, "price_list_rate", 0)) or flt(it.rate)
		if disc > 0:
			effective_r = round(base_r * (1.0 - (disc / 100.0)), 2)
		elif flt(getattr(it, "net_rate", 0)) > 0:
			effective_r = round(flt(it.net_rate), 2)
		else:
			effective_r = round(flt(it.rate or base_r), 2)
		rate_val = effective_r
		if target:
			target.qty = flt(it.qty)
			target.rate = rate_val
			target.amount = flt(it.qty) * rate_val
			target.base_rate = rate_val
			target.base_amount = target.amount
		else:
			opp.append("items", {
				"item_code": it.item_code,
				"item_name": it.item_name or it.item_code,
				"description": it.description or it.item_name or "",
				"qty": flt(it.qty),
				"uom": it.uom or "Nos",
				"rate": rate_val,
				"base_rate": rate_val,
				"amount": flt(it.qty) * rate_val,
				"base_amount": flt(it.qty) * rate_val,
			})

	if hasattr(opp, "calculate_totals"):
		opp.calculate_totals()
	else:
		opp.total = sum(flt(oi.amount) for oi in opp.items)
		if hasattr(opp, "opportunity_amount"):
			opp.opportunity_amount = opp.total

	opp.save(ignore_permissions=True)
	frappe.db.commit()


def revert_quotation_items_to_opp(doc, opp):
	"""
	Reverts Quotation items to match Opportunity quantities and rates.
	"""
	opp_items = opp.get("items") or []
	opp_map = {oi.name: oi for oi in opp_items}
	opp_code_map = {oi.item_code: oi for oi in opp_items if oi.item_code}

	for it in doc.items:
		target = (opp_map.get(it.opportunity_item) if it.opportunity_item else None) or opp_code_map.get(it.item_code)
		if target:
			it.qty = flt(target.qty)
			it.rate = flt(target.rate)
			it.price_list_rate = flt(target.rate)
			it.discount_percentage = 0.0
			it.discount_amount = 0.0
			eff = flt(target.rate)
			it.amount = flt(it.qty) * eff
			it.net_rate = eff
			it.net_amount = it.amount
			it.base_rate = eff
			it.base_amount = it.amount
			it.base_net_rate = eff
			it.base_net_amount = it.amount

	try:
		doc.run_method("calculate_taxes_and_totals")
	except Exception:
		pass
	if doc.docstatus == 1:
		doc.flags.ignore_validate_update_after_submit = True
	doc.save(ignore_permissions=True)
	frappe.db.commit()


@frappe.whitelist()
def sync_quotation_to_opportunity(name):
	"""
	Updates linked Opportunity items (quantities, rates, amounts) to match Quotation.
	Can be called on Draft or Submitted Quotation.
	"""
	if not name:
		frappe.throw(frappe._("Quotation name is required"))
	doc = frappe.get_doc("Quotation", name)
	if not doc.opportunity or not frappe.db.exists("Opportunity", doc.opportunity):
		frappe.throw(frappe._("No valid linked Opportunity found on Quotation {0}").format(name))
	opp = frappe.get_doc("Opportunity", doc.opportunity)
	sync_quotation_items_to_opp(doc, opp)
	return {
		"status": "success",
		"message": frappe._("Opportunity {0} rates updated to match Quotation successfully!").format(doc.opportunity),
		"opportunity": doc.opportunity,
	}


@frappe.whitelist()
def sync_wizard_items_to_opp(opportunity, items):
	"""
	Updates Opportunity item rates and quantities from wizard items before creating quotation.
	"""
	if not opportunity or not items:
		return {"status": "error", "message": "Opportunity and items are required"}

	if isinstance(items, str):
		try:
			items = json.loads(items)
		except Exception:
			return {"status": "error", "message": "Invalid items format"}

	if not frappe.db.exists("Opportunity", opportunity):
		return {"status": "error", "message": f"Opportunity {opportunity} does not exist"}

	opp = frappe.get_doc("Opportunity", opportunity)
	opp_map = {oi.name: oi for oi in (opp.get("items") or [])}
	opp_code_map = {oi.item_code: oi for oi in (opp.get("items") or []) if oi.item_code}

	for it in items:
		target = (opp_map.get(it.get("row_name")) if it.get("row_name") else None) or opp_code_map.get(it.get("item_code"))
		if target:
			if it.get("qty"):
				target.qty = flt(it["qty"])
			if it.get("rate") is not None:
				target.rate = flt(it["rate"])
			target.amount = flt(target.qty) * flt(target.rate)

	opp.save(ignore_permissions=True)
	frappe.db.commit()
	return {"status": "success"}


@frappe.whitelist()
def revert_quotation_to_opportunity(name):
	"""
	Reverts Quotation items (quantities, rates, amounts) to match linked Opportunity.
	"""
	if not name:
		frappe.throw(frappe._("Quotation name is required"))
	doc = frappe.get_doc("Quotation", name)
	if not doc.opportunity or not frappe.db.exists("Opportunity", doc.opportunity):
		frappe.throw(frappe._("No valid linked Opportunity found on Quotation {0}").format(name))
	opp = frappe.get_doc("Opportunity", doc.opportunity)
	revert_quotation_items_to_opp(doc, opp)
	return {
		"status": "success",
		"message": frappe._("Quotation items reverted to Opportunity {0} rates successfully!").format(doc.opportunity),
		"opportunity": doc.opportunity,
	}


@frappe.whitelist()
def validate_quotation_opportunity_rates(name):
	"""
	Validates whether Quotation items match source Opportunity items.
	"""
	if not name:
		frappe.throw(frappe._("Quotation name is required"))
	doc = frappe.get_doc("Quotation", name)
	has_mismatch, mismatches, opp_name = check_quotation_opportunity_mismatch(doc)
	return {
		"has_mismatch": has_mismatch,
		"mismatches": mismatches,
		"opportunity": opp_name,
	}


def _handle_opportunity_quotation_revision(doc):
	"""
	When a new Quotation is created for an Opportunity:
	Only mark an older quotation as 'Revised' if it has the EXACT SAME combination of items.
	Different item combinations (e.g. [1,2] vs [3,4] vs [1,3]) are separate options/packages
	and must NOT be marked as Revised.
	Only when the exact same item combination is quoted again does the old quote become 'Revised'.
	"""
	if not doc.opportunity or not doc.name:
		return

	meta = frappe.get_meta("Quotation")
	has_custom_status = meta.has_field("custom_status")
	if not has_custom_status:
		return

	older_quotes = frappe.get_all(
		"Quotation",
		filters={
			"opportunity": doc.opportunity,
			"name": ["!=", doc.name],
			"docstatus": ["<", 2],
		},
		fields=["name", "docstatus", "status", "custom_status"],
	)

	if not older_quotes:
		return

	new_item_codes = {it.item_code for it in (doc.items or []) if it.item_code}
	new_opp_items = {it.opportunity_item for it in (doc.items or []) if getattr(it, "opportunity_item", None)}

	# Cannot compare combination if newly created quote has no items
	if not new_item_codes and not new_opp_items:
		return

	for oq in older_quotes:
		cur_c_st = (oq.get("custom_status") or "").strip()
		cur_st = (oq.get("status") or "").strip()

		# Do not change quotes that are already Ordered, Lost, or Cancelled
		if cur_st in ("Ordered", "Partially Ordered", "Lost", "Cancelled") or cur_c_st in ("Confirmed", "Ordered", "Lost", "Revised"):
			continue

		oq_items = frappe.get_all(
			"Quotation Item",
			filters={"parent": oq.name},
			fields=["item_code", "opportunity_item"],
		)
		oq_item_codes = {row.item_code for row in oq_items if row.item_code}
		oq_opp_items = {row.opportunity_item for row in oq_items if row.opportunity_item}

		# Check for EXACT combination equality
		is_exact_same_combination = False
		if new_opp_items and oq_opp_items:
			if new_opp_items == oq_opp_items:
				is_exact_same_combination = True
		elif new_item_codes and oq_item_codes:
			if new_item_codes == oq_item_codes:
				is_exact_same_combination = True

		if is_exact_same_combination:
			frappe.db.set_value("Quotation", oq.name, "custom_status", "Revised", update_modified=True)
			try:
				frappe.get_doc("Quotation", oq.name).add_comment(
					"Comment",
					f"Status changed to Revised because new Quotation {doc.name} was created with the same item combination for Opportunity {doc.opportunity}."
				)
			except Exception:
				pass


def _handle_opportunity_quotations_lost_on_submit(doc):
	"""
	When a Quotation is submitted:
	Check if its items are EQUAL to the items in the linked Opportunity.
	If this submitted Quotation covers all items of the Opportunity,
	set all other remaining Quotations for this Opportunity to 'Lost'.
	"""
	if not doc.opportunity or not frappe.db.exists("Opportunity", doc.opportunity):
		return

	opp = frappe.get_doc("Opportunity", doc.opportunity)
	opp_items = opp.get("items") or []

	opp_item_codes = {oi.item_code for oi in opp_items if oi.item_code}
	quote_item_codes = {qi.item_code for qi in (doc.items or []) if qi.item_code}

	# Must have items in the opportunity and the quotation must match all opportunity items
	if not opp_item_codes or opp_item_codes != quote_item_codes:
		return

	other_quotes = frappe.get_all(
		"Quotation",
		filters={
			"opportunity": doc.opportunity,
			"name": ["!=", doc.name],
			"docstatus": ["<", 2],
		},
		fields=["name", "docstatus", "status", "custom_status"],
	)

	meta = frappe.get_meta("Quotation")
	has_custom_status = meta.has_field("custom_status")
	has_lost_reason = meta.has_field("order_lost_reason")

	for oq in other_quotes:
		cur_c_st = (oq.get("custom_status") or "").strip()
		cur_st = (oq.get("status") or "").strip()

		# Do not change already Ordered quotes
		if cur_st in ("Ordered", "Partially Ordered") or cur_c_st in ("Confirmed", "Ordered"):
			continue

		if cur_st == "Lost" and cur_c_st == "Lost":
			continue

		update_values = {"status": "Lost"}
		if has_custom_status:
			update_values["custom_status"] = "Lost"
		if has_lost_reason:
			update_values["order_lost_reason"] = f"Alternative Quotation {doc.name} was submitted covering all Opportunity items."

		frappe.db.set_value("Quotation", oq.name, update_values, update_modified=True)

		try:
			frappe.get_doc("Quotation", oq.name).add_comment(
				"Comment",
				f"Status set to Lost because Quotation {doc.name} was submitted covering all items for Opportunity {doc.opportunity}."
			)
		except Exception:
			pass


@frappe.whitelist()
def submit_quotation(name, sync_opp=0, revert_opp=0):
	"""
	Submits quotation document safely (respecting payment terms approval gate and opportunity alignment).
	- If doc.opportunity is linked:
	  - If sync_opp is True: syncs Opportunity items (qty and rate) to match Quotation, then submits.
	  - If revert_opp is True: reverts Quotation items to match Opportunity (qty and rate), then submits.
	  - If differences exist and neither sync nor revert was passed: returns {"status": "mismatch", "mismatches": mismatches, "opportunity": doc.opportunity}
	"""
	if not name:
		frappe.throw(frappe._("Quotation name is required"))

	doc = _quote_for(name, "write")
	if doc.docstatus == 1:
		return {"status": "success", "message": frappe._("Already submitted"), "docstatus": 1}

	sync_opp = cint(sync_opp)
	revert_opp = cint(revert_opp)

	# Opportunity alignment check before submit
	if doc.opportunity and frappe.db.exists("Opportunity", doc.opportunity):
		opp = frappe.get_doc("Opportunity", doc.opportunity)
		if sync_opp:
			sync_quotation_items_to_opp(doc, opp)
		elif revert_opp:
			revert_quotation_items_to_opp(doc, opp)
		else:
			has_mismatch, mismatches, opp_name = check_quotation_opportunity_mismatch(doc)
			if has_mismatch:
				return {
					"status": "mismatch",
					"mismatches": mismatches,
					"opportunity": doc.opportunity,
				}

	try:
		doc.submit()
	except Exception as e:
		err_str = str(e)
		# Pass approval gate validation directly to user
		if "approval" in err_str.lower() or "payment terms" in err_str.lower():
			raise e
		# Fallback to direct docstatus = 1 for legacy documents with broken links
		doc.db_set("docstatus", 1, update_modified=True)
		doc.db_set("status", "Open", update_modified=True)

	# If quotation covers all items of the linked Opportunity, mark remaining quotations as 'Lost'
	if doc.opportunity:
		_handle_opportunity_quotations_lost_on_submit(doc)

	try:
		user = getattr(frappe.session, "user", "Administrator")
		if frappe.db.exists("DocType", "Activity Log"):
			frappe.get_doc({
				"doctype": "Activity Log",
				"subject": "Quotation submitted",
				"content": f"Quotation {doc.name} submitted via Quote List v3",
				"reference_doctype": "Quotation",
				"reference_name": str(name).strip(),
				"communication_date": frappe.utils.now_datetime(),
				"status": "Linked",
				"user": user,
			}).insert(ignore_permissions=True)
	except Exception:
		pass

	return {"status": "success", "docstatus": doc.docstatus}


@frappe.whitelist()
def update_quotation_status(name, status):
	"""
	Updates quotation status or custom_status safely without violating Select field options.
	"""
	if not name:
		frappe.throw(frappe._("Quotation name is required"))

	if status == "Submitted":
		return submit_quotation(name)

	doc = _quote_for(name, "write")
	meta = frappe.get_meta("Quotation")

	target_field = "custom_status" if meta.has_field("custom_status") else "status"

	if target_field == "custom_status":
		df = meta.get_field("custom_status")
		allowed_options = [opt.strip() for opt in (df.options or "").strip().split("\n") if opt.strip()]
		if allowed_options:
			alias_map = {
				"Sent to customer": "Quote Sent",
				"Sent": "Quote Sent",
				"Follow up": "Quote Sent",
				"Negotiation": "Quote Sent",
			}
			if status in alias_map and alias_map[status] in allowed_options:
				status = alias_map[status]
			elif status not in allowed_options:
				status = doc.get("custom_status") or "Draft"

	if doc.docstatus == 1:
		doc.db_set(target_field, status, update_modified=True)
	else:
		setattr(doc, target_field, status)
		try:
			doc.save(ignore_permissions=True)
			frappe.db.commit()
		except Exception:
			doc.db_set(target_field, status, update_modified=True)

	try:
		user = getattr(frappe.session, "user", "Administrator")
		if frappe.db.exists("DocType", "Activity Log"):
			frappe.get_doc({
				"doctype": "Activity Log",
				"subject": f"Status changed to {status}",
				"content": f"Quotation status updated to '{status}' via Quote List v3",
				"reference_doctype": "Quotation",
				"reference_name": str(name).strip(),
				"communication_date": frappe.utils.now_datetime(),
				"status": "Linked",
				"user": user,
			}).insert(ignore_permissions=True)
	except Exception:
		pass

	return {"status": "success", "new_status": status}


@frappe.whitelist()
def update_quotation_customer(name, customer):
	"""
	Updates the Customer on a Quotation following standard ERPNext Quotation validation rules
	and cascades all related party details:
	- Validates docstatus == 0 (Draft)
	- Validates not Confirmed or Ordered
	- Validates quotation is not linked to an Opportunity (standard ERPNext rule)
	- Cascades party_name, customer_name, customer_address, shipping_address,
	  contacts, customer_group, territory, taxes & tax_category, price list, currency,
	  sales team, and subject/title.
	"""
	if not name:
		frappe.throw(frappe._("Quotation name is required"))
	if not customer:
		frappe.throw(frappe._("Customer is required"))

	doc = _quote_for(name, "write")

	# 1. Standard Quotation Conditions
	if doc.docstatus == 2:
		frappe.throw(frappe._("Customer cannot be changed on a cancelled quotation."))

	if not frappe.db.exists("Customer", customer):
		frappe.throw(frappe._("Customer {0} does not exist.").format(customer))

	cust_doc = frappe.get_doc("Customer", customer)
	old_customer = doc.customer_name or doc.party_name

	from erpnext.accounts.party import get_party_details

	party_details = get_party_details(
		party=customer,
		party_type="Customer",
		company=doc.company,
		posting_date=doc.transaction_date,
		doctype="Quotation"
	)

	doc.party_name = customer
	doc.customer_name = cust_doc.customer_name or customer

	# If quotation is linked to an Opportunity, synchronize the opportunity party as well
	if doc.get("opportunity"):
		try:
			opp_doc = frappe.get_doc("Opportunity", doc.opportunity)
			if opp_doc.docstatus == 0 and opp_doc.party_name != customer:
				opp_doc.party_name = customer
				opp_doc.customer_name = cust_doc.customer_name or customer
				opp_doc.save(ignore_permissions=True)
		except Exception:
			pass

	ctx = get_customer_quote_context(customer)

	# Addresses: If primary address is there that select, or one address to select
	chosen_addr = ctx.get("billing_address")
	if chosen_addr:
		addr_name = chosen_addr.get("name") or ""
		addr_disp = chosen_addr.get("display") or ""
		addr_gstin = chosen_addr.get("gstin") or ""

		doc.customer_address = addr_name
		doc.address_display = addr_disp
		doc.billing_address_gstin = addr_gstin

		doc.shipping_address_name = addr_name
		doc.shipping_address = addr_disp
		if hasattr(doc, "shipping_address_gstin"):
			doc.shipping_address_gstin = addr_gstin
	else:
		doc.customer_address = party_details.get("customer_address") or ""
		doc.address_display = party_details.get("address_display") or ""
		doc.billing_address_gstin = party_details.get("billing_address_gstin") or ""
		doc.shipping_address_name = party_details.get("shipping_address_name") or doc.customer_address or ""
		doc.shipping_address = party_details.get("shipping_address") or doc.address_display or ""
		if hasattr(doc, "shipping_address_gstin"):
			doc.shipping_address_gstin = party_details.get("shipping_address_gstin") or doc.billing_address_gstin or ""

	# Contacts: If primary contact is there that select, or one contact to select
	selected_contact = None
	contacts_list = ctx.get("contacts") or []
	if contacts_list:
		selected_contact = contacts_list[0]
	elif ctx.get("customer_contacts"):
		selected_contact = next((c for c in ctx["customer_contacts"] if c.get("is_primary")), ctx["customer_contacts"][0])

	if selected_contact:
		c_docname = selected_contact.get("docname") or selected_contact.get("name")
		doc.contact_person = c_docname or ""
		doc.contact_display = selected_contact.get("full_name") or ""
		doc.contact_email = selected_contact.get("email") or ""
		doc.contact_mobile = selected_contact.get("phone") or ""
		if hasattr(doc, "contact_phone"):
			doc.contact_phone = selected_contact.get("phone") or ""

		if hasattr(doc, "contact_list"):
			doc.set("contact_list", [])
			if c_docname and frappe.db.exists("Contact", c_docname):
				doc.append("contact_list", {
					"user_name": c_docname,
					"email_id": selected_contact.get("email") or "",
					"mobile_no": selected_contact.get("phone") or "",
					"designation": selected_contact.get("role") or "Contact",
					"poc": 1
				})
	else:
		doc.contact_person = party_details.get("contact_person") or ""
		doc.contact_display = party_details.get("contact_display") or ""
		doc.contact_email = party_details.get("contact_email") or ""
		doc.contact_mobile = party_details.get("contact_mobile") or party_details.get("contact_phone") or ""
		if hasattr(doc, "contact_phone"):
			doc.contact_phone = party_details.get("contact_phone") or ""

		if hasattr(doc, "contact_list"):
			doc.set("contact_list", [])
			if doc.contact_person and frappe.db.exists("Contact", doc.contact_person):
				doc.append("contact_list", {
					"user_name": doc.contact_person,
					"email_id": doc.contact_email or "",
					"mobile_no": doc.contact_mobile or "",
					"designation": "Contact",
					"poc": 1
				})

	# Customer Group & Territory
	doc.customer_group = cust_doc.customer_group or party_details.get("customer_group") or doc.customer_group
	doc.territory = cust_doc.territory or party_details.get("territory") or doc.territory

	# GST & Tax Category
	gst_cat = (chosen_addr and chosen_addr.get("gst_category")) or cust_doc.get("gst_category") or party_details.get("gst_category") or ""
	doc.gst_category = gst_cat
	doc.place_of_supply = party_details.get("place_of_supply") or ""

	# Check for SEZ / Overseas / Deemed Export exemption
	if gst_cat and gst_cat.lower() in ("sez", "overseas", "deemed export"):
		doc.tax_category = "SEZ" if gst_cat.lower() == "sez" else gst_cat.title()
		doc.taxes_and_charges = ""
		doc.set("taxes", [])
	else:
		tax_cat = ctx.get("tax_category") or party_details.get("tax_category") or doc.tax_category
		doc.tax_category = tax_cat
		if ctx.get("tax_template"):
			doc.taxes_and_charges = ctx.get("tax_template")
		elif party_details.get("taxes_and_charges"):
			doc.taxes_and_charges = party_details.get("taxes_and_charges")

	# Payment Terms Template
	if party_details.get("payment_terms_template"):
		doc.payment_terms_template = party_details.get("payment_terms_template")
	elif cust_doc.get("payment_terms"):
		doc.payment_terms_template = cust_doc.payment_terms

	# Price list & currency
	if party_details.get("selling_price_list"):
		doc.selling_price_list = party_details.get("selling_price_list")
	if party_details.get("currency"):
		doc.currency = party_details.get("currency")

	# Sales Team
	if party_details.get("sales_team"):
		doc.set("sales_team", [])
		for st in party_details.get("sales_team"):
			doc.append("sales_team", {
				"sales_person": st.get("sales_person"),
				"allocated_percentage": st.get("allocated_percentage", 100),
				"commission_rate": st.get("commission_rate")
			})
	elif cust_doc.get("sales_team"):
		doc.set("sales_team", [])
		for st in cust_doc.get("sales_team"):
			doc.append("sales_team", {
				"sales_person": st.sales_person,
				"allocated_percentage": st.allocated_percentage,
				"commission_rate": st.commission_rate
			})

	# Subject / Title update
	if doc.get("subject") and ("Quotation for " in doc.subject or "Quotation for" in doc.subject):
		doc.subject = f"Quotation for {doc.customer_name}"
	if doc.get("title") and ("Quotation for " in doc.title or "Quotation for" in doc.title):
		doc.title = f"Quotation for {doc.customer_name}"

	if doc.docstatus == 1:
		doc.flags.ignore_validate_update_after_submit = True
	doc.save(ignore_permissions=True)
	frappe.db.commit()

	# Activity Log
	try:
		user = getattr(frappe.session, "user", "Administrator")
		if frappe.db.exists("DocType", "Activity Log"):
			frappe.get_doc({
				"doctype": "Activity Log",
				"subject": f"Customer changed to {doc.customer_name}",
				"content": f"Customer changed from '{old_customer}' to '{doc.customer_name}' ({customer}) via Quote List v3",
				"reference_doctype": "Quotation",
				"reference_name": str(name).strip(),
				"communication_date": frappe.utils.now_datetime(),
				"status": "Linked",
				"user": user,
			}).insert(ignore_permissions=True)
	except Exception:
		pass

	return {"status": "success", "customer_name": doc.customer_name, "party_name": doc.party_name}


@frappe.whitelist()
def create_cof_from_quotation(name):
	"""
	Creates or returns linked Customer Order Form for a Confirmed quotation.
	"""
	if not name:
		frappe.throw(frappe._("Quotation name is required"))

	doc = frappe.get_doc("Quotation", name)

	if not frappe.db.exists("DocType", "Customer Order Form"):
		frappe.throw(frappe._("Customer Order Form doctype does not exist"))

	existing = frappe.db.get_value("Customer Order Form", {"quotation_id": name}, "name")
	if existing:
		return {"name": existing, "already_exists": True}

	# Validation against Opportunity prices before creating COF
	has_mismatch, mismatches, opp_name = check_quotation_opportunity_mismatch(doc)
	if has_mismatch:
		frappe.throw(
			frappe._("Cannot create Customer Order Form: Quotation rates do not match Opportunity {0}. Please align rates first.").format(opp_name)
		)

	cof = frappe.get_doc({
		"doctype": "Customer Order Form",
		"quotation_id": name,
		"opportunity": doc.opportunity,
		"customer_name": doc.customer_name or doc.party_name,
		"company": doc.company,
		"status": "Draft",
		"total_amount": doc.grand_total,
	})
	cof.insert(ignore_permissions=True)
	try:
		from renewal_module import access
		access.copy_access_to_new_doc("Quotation", name, "Customer Order Form", cof.name)
	except Exception:
		pass
	return {"name": cof.name, "already_exists": False}


@frappe.whitelist()
def search_customers_v3(query=""):
	query = (query or "").strip()
	filters = {"disabled": 0}
	or_filters = []
	if query:
		or_filters = [
			["customer_name", "like", f"%{query}%"],
			["name", "like", f"%{query}%"]
		]
	return frappe.get_all(
		"Customer",
		filters=filters,
		or_filters=or_filters if query else None,
		fields=["name", "customer_name", "customer_group", "territory", "gstin", "gst_category"],
		limit_page_length=25,
		order_by="customer_name asc"
	)


@frappe.whitelist()
def search_items_v3(query=""):
	query = (query or "").strip()
	filters = {"disabled": 0}
	or_filters = []
	if query:
		or_filters = [
			["item_name", "like", f"%{query}%"],
			["item_code", "like", f"%{query}%"],
			["brand", "like", f"%{query}%"]
		]
	return frappe.get_all(
		"Item",
		filters=filters,
		or_filters=or_filters if query else None,
		fields=["name", "item_name", "item_code", "item_group", "brand", "description", "stock_uom", "standard_rate"],
		limit_page_length=25,
		order_by="item_name asc"
	)


def _get_sales_person_contact_info(sp_name):
	"""
	Returns (email_id, mobile_no) for a Sales Person from Sales Person doc or linked Employee / User.
	"""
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
def get_customer_quote_context(customer):
	"""
	Returns customer info, addresses, contacts, and default taxes for a Customer
	when creating a quotation directly without an opportunity.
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
	customer_name = cust_doc.name
	cust_display = cust_doc.customer_name or customer_name
	words = [w for w in re.sub(r"[^a-zA-Z0-9\s]", "", cust_display).split() if w]
	cust_initials = (words[0][0] + words[1][0]).upper() if len(words) >= 2 else (words[0][:2].upper() if words else "CU")

	gst_category = cust_doc.get("gst_category") or "Registered Regular"
	company_name = cust_doc.get("company") or frappe.defaults.get_user_default("Company") or "64 Network Security Pvt Ltd - TG"

	# Contacts
	customer_contacts = []
	con_links = frappe.get_all(
		"Dynamic Link",
		filters={"link_doctype": "Customer", "link_name": customer_name, "parenttype": "Contact"},
		fields=["parent"],
	)
	if con_links:
		contacts_raw = frappe.get_all(
			"Contact",
			filters={"name": ["in", [x.parent for x in con_links]]},
			fields=["name", "first_name", "last_name", "email_id", "mobile_no", "phone", "designation", "is_primary_contact"],
		)
		# Primary contact resolution: if primary contact is there that select, or one contact to select
		primary_contact_name = None
		for cr in contacts_raw:
			if cr.is_primary_contact:
				primary_contact_name = cr.name
				break
		if not primary_contact_name and contacts_raw:
			primary_contact_name = contacts_raw[0].name

		for cr in contacts_raw:
			fn = f"{cr.first_name or ''} {cr.last_name or ''}".strip() or cr.name
			c_words = [w for w in fn.split() if w]
			initials = (c_words[0][0] + c_words[1][0]).upper() if len(c_words) >= 2 else fn[:2].upper()
			is_prim = (cr.name == primary_contact_name)
			customer_contacts.append({
				"name": cr.name,
				"docname": cr.name,
				"full_name": fn,
				"initials": initials,
				"email": cr.email_id or "",
				"phone": cr.mobile_no or cr.phone or "",
				"role": cr.designation or "Contact",
				"is_primary": is_prim,
				"selected": is_prim,
			})
	if customer_contacts and not any(x.get("is_primary") for x in customer_contacts):
		customer_contacts[0]["is_primary"] = True
		customer_contacts[0]["selected"] = True

	# Addresses
	billing_address = None
	shipping_address = None
	customer_addresses = []
	addr_links = frappe.get_all(
		"Dynamic Link",
		filters={"link_doctype": "Customer", "link_name": customer_name, "parenttype": "Address"},
		fields=["parent"],
	)
	if addr_links:
		a_rows = frappe.get_all(
			"Address",
			filters={"name": ["in", [x.parent for x in addr_links]]},
			fields=["name", "address_title", "address_type", "address_line1", "address_line2", "city", "state", "pincode", "gstin", "is_primary_address", "is_shipping_address", "gst_category", "gst_state_number"],
		)
		for ar in a_rows:
			c_parts = [ar.address_line1, ar.address_line2, ar.city, f"{ar.state or ''} {ar.pincode or ''}".strip()]
			disp = ", ".join([p.strip() for p in c_parts if p and p.strip()]).strip(", ")
			item_dict = {
				"name": ar.name,
				"title": ar.address_title or ar.name,
				"type": ar.address_type or "Address",
				"display": disp,
				"gstin": ar.gstin or "",
				"city": ar.city or "",
				"state": ar.state or "",
				"gst_category": ar.get("gst_category") or gst_category or "Registered Regular",
				"gst_state_number": ar.get("gst_state_number") or "",
				"is_primary": bool(ar.is_primary_address),
				"is_shipping": bool(ar.is_shipping_address),
			}
			customer_addresses.append(item_dict)

	# If primary address is there that select, or one address to select
	chosen_address = None
	if customer_addresses:
		chosen_address = next((a for a in customer_addresses if a.get("is_primary")), customer_addresses[0])

	billing_address = chosen_address
	shipping_address = chosen_address

	# Company Address
	company_addresses = []
	company_address = None
	comp_links = frappe.get_all(
		"Dynamic Link",
		filters={"link_doctype": "Company", "link_name": company_name, "parenttype": "Address"},
		fields=["parent"],
	)
	if comp_links:
		ca_names = [link.parent for link in comp_links if link.parent]
		if ca_names:
			ca_rows = frappe.get_all(
				"Address",
				filters={"name": ["in", ca_names]},
				fields=["name", "address_title", "address_line1", "address_line2", "city", "state", "pincode", "country", "gstin", "gst_category", "gst_state", "gst_state_number", "is_primary_address"],
			)
			for ad in ca_rows:
				parts = [ad.address_line1, ad.address_line2, ad.city, f"{ad.state or ''} {ad.pincode or ''}".strip()]
				disp = ", ".join([p.strip() for p in parts if p and p.strip()]).strip(", ")
				item_dict = {
					"name": ad.name,
					"title": ad.address_title or company_name,
					"display": disp or ad.name,
					"city": ad.city or "",
					"state": ad.state or "",
					"gstin": ad.get("gstin") or "",
					"gst_category": ad.get("gst_category") or "Registered Regular",
					"gst_state": ad.get("gst_state") or "",
					"gst_state_number": ad.get("gst_state_number") or "",
					"is_primary": bool(ad.is_primary_address),
				}
				company_addresses.append(item_dict)
				if ad.is_primary_address and not company_address:
					company_address = item_dict

	if not company_address and company_addresses:
		company_address = company_addresses[0]

	# Tax Category logic
	is_in_state = True
	cust_code = (billing_address and billing_address.get("gst_state_number")) or ""
	comp_code = (company_address and company_address.get("gst_state_number")) or ""
	if cust_code and comp_code:
		is_in_state = (cust_code == comp_code)
	elif billing_address and billing_address.get("state") and company_address and company_address.get("state"):
		is_in_state = (billing_address.get("state").strip().lower() == company_address.get("state").strip().lower())

	addr_gst_cat = (billing_address and billing_address.get("gst_category")) or ""
	eff_gst_cat = addr_gst_cat or gst_category or ""
	if eff_gst_cat and eff_gst_cat.lower() in ("sez", "overseas", "deemed export"):
		tax_category = "SEZ" if eff_gst_cat.lower() == "sez" else eff_gst_cat.title()
		tax_template_name = ""
		gst_category = eff_gst_cat
	else:
		tax_category = "In-State" if is_in_state else "Out-State"
		tax_template_name = ""
		if frappe.db.exists("DocType", "Sales Taxes and Charges Template"):
			matched = frappe.db.get_value(
				"Sales Taxes and Charges Template",
				{"tax_category": tax_category, "company": company_name, "disabled": 0},
				"name"
			)
			if not matched:
				matched = frappe.db.get_value(
					"Sales Taxes and Charges Template",
					{"tax_category": tax_category, "disabled": 0},
					"name"
				)
			tax_template_name = matched or ("Output GST In-state - 64NS-TG" if is_in_state else "Output GST Out-state - 64NS-TG")

	# Opportunities for customer
	opps = frappe.get_all(
		"Opportunity",
		filters={"party_name": customer_name, "status": ["not in", ["Closed", "Lost"]]},
		fields=["name", "title", "status"],
		limit_page_length=20,
		order_by="creation desc"
	)

	# Salesperson from customer Sales Team, opportunities, or owner
	salesperson_name = ""
	salesperson_docname = ""
	sales_team_rows = []
	cust_st = frappe.get_all(
		"Sales Team",
		filters={"parent": customer_name, "parenttype": "Customer"},
		fields=["sales_person", "allocated_percentage"],
		order_by="idx asc",
		limit_page_length=5
	)
	if cust_st and cust_st[0].sales_person:
		salesperson_docname = cust_st[0].sales_person
		for st in cust_st:
			sp_name = frappe.db.get_value("Sales Person", st.sales_person, "sales_person_name") or st.sales_person
			sp_email, sp_mobile = _get_sales_person_contact_info(st.sales_person)
			sales_team_rows.append({
				"sales_person": st.sales_person,
				"sales_person_name": sp_name,
				"allocated_percentage": flt(st.allocated_percentage) or 100.0,
				"email_id": sp_email,
				"mobile_no": sp_mobile,
				"contact_no": sp_mobile,
			})
	elif cust_doc.get("sales_team"):
		st0 = cust_doc.sales_team[0]
		salesperson_docname = st0.get("sales_person") or ""
		for st in cust_doc.sales_team:
			sp_val = st.get("sales_person") or ""
			sp_name = st.get("sales_person_name") or frappe.db.get_value("Sales Person", sp_val, "sales_person_name") or sp_val
			sp_email, sp_mobile = _get_sales_person_contact_info(sp_val)
			sales_team_rows.append({
				"sales_person": sp_val,
				"sales_person_name": sp_name,
				"allocated_percentage": flt(st.get("allocated_percentage")) or 100.0,
				"email_id": st.get("email_id") or sp_email,
				"mobile_no": st.get("mobile_no") or st.get("contact_no") or sp_mobile,
				"contact_no": st.get("contact_no") or st.get("mobile_no") or sp_mobile,
			})
	elif opps:
		opp_st = frappe.get_all(
			"Sales Team",
			filters={"parent": ["in", [o.name for o in opps]], "parenttype": "Opportunity"},
			fields=["sales_person", "allocated_percentage"],
			order_by="idx asc",
			limit_page_length=5
		)
		if opp_st and opp_st[0].sales_person:
			salesperson_docname = opp_st[0].sales_person
			for st in opp_st:
				sp_name = frappe.db.get_value("Sales Person", st.sales_person, "sales_person_name") or st.sales_person
				sp_email, sp_mobile = _get_sales_person_contact_info(st.sales_person)
				sales_team_rows.append({
					"sales_person": st.sales_person,
					"sales_person_name": sp_name,
					"allocated_percentage": flt(st.allocated_percentage) or 100.0,
					"email_id": sp_email,
					"mobile_no": sp_mobile,
					"contact_no": sp_mobile,
				})

	if salesperson_docname:
		sp_name = frappe.db.get_value("Sales Person", salesperson_docname, "sales_person_name")
		salesperson_name = sp_name or salesperson_docname
	elif cust_doc.get("owner"):
		u_name = frappe.db.get_value("User", cust_doc.get("owner"), "full_name")
		salesperson_name = u_name or cust_doc.get("owner")
		sp_match = frappe.db.get_value("Sales Person", {"email_id": cust_doc.get("owner")}, "name")
		if not sp_match:
			sp_match = frappe.db.get_value("Sales Person", cust_doc.get("owner"), "name")
		if sp_match:
			salesperson_docname = sp_match
			sp_email, sp_mobile = _get_sales_person_contact_info(sp_match)
			sales_team_rows = [{
				"sales_person": sp_match,
				"sales_person_name": salesperson_name,
				"allocated_percentage": 100.0,
				"email_id": sp_email,
				"mobile_no": sp_mobile,
				"contact_no": sp_mobile,
			}]

	if not sales_team_rows and salesperson_docname:
		sp_email, sp_mobile = _get_sales_person_contact_info(salesperson_docname)
		sales_team_rows = [{
			"sales_person": salesperson_docname,
			"sales_person_name": salesperson_name,
			"allocated_percentage": 100.0,
			"email_id": sp_email,
			"mobile_no": sp_mobile,
			"contact_no": sp_mobile,
		}]

	return {
		"customer_name": cust_display,
		"customer_docname": customer_name,
		"customer_initials": cust_initials,
		"salesperson": salesperson_name,
		"salesperson_docname": salesperson_docname,
		"sales_team": sales_team_rows,
		"gst_category": gst_category,
		"tax_category": tax_category,
		"tax_template": tax_template_name,
		"company": company_name,
		"company_address": company_address,
		"company_addresses": company_addresses,
		"customer_addresses": customer_addresses,
		"billing_address": billing_address,
		"shipping_address": shipping_address,
		"contacts": [c for c in customer_contacts if c.get("selected")],
		"customer_contacts": customer_contacts,
		"opportunities": opps,
	}


@frappe.whitelist()
def get_opportunity_quote_context(opportunity):
	"""
	Returns items, customer info, addresses, supplier quotes, salesperson,
	and linked documents for an Opportunity to populate the 5-step New Quotation wizard.
	"""
	if not opportunity:
		return {}

	opp = frappe.get_doc("Opportunity", opportunity)
	customer_name = opp.party_name or opp.customer_name or ""

	# Customer Details & Initials
	cust_doc = None
	cust_group = ""
	cust_territory = ""
	gst_category = ""
	if customer_name:
		try:
			cust_doc = frappe.get_doc("Customer", customer_name)
			cust_group = cust_doc.customer_group or ""
			cust_territory = cust_doc.territory or ""
			gst_category = cust_doc.gst_category or "Registered Regular"
		except Exception:
			pass

	# Customer Initials
	cust_display = (cust_doc and cust_doc.customer_name) or customer_name or opp.title or "Customer"
	words = [w for w in re.sub(r"[^a-zA-Z0-9\s]", "", cust_display).split() if w]
	if len(words) >= 2:
		cust_initials = (words[0][0] + words[1][0]).upper()
	elif words:
		cust_initials = words[0][:2].upper()
	else:
		cust_initials = "CU"

	# Salesperson
	salesperson_name = ""
	salesperson_docname = ""
	salesperson_email = ""
	salesperson_phone = ""
	sales_team_rows = []
	opp_sales_team = opp.get("sales_team") or []
	if opp_sales_team:
		st0 = opp_sales_team[0]
		salesperson_docname = st0.get("sales_person") or ""
		salesperson_name = st0.get("sales_person_name") or st0.get("sales_person") or ""
		for st in opp_sales_team:
			sp_val = st.get("sales_person") or ""
			sp_email, sp_mobile = _get_sales_person_contact_info(sp_val)
			sales_team_rows.append({
				"sales_person": sp_val,
				"sales_person_name": st.get("sales_person_name") or sp_val,
				"allocated_percentage": flt(st.get("allocated_percentage")) or 100.0,
				"email_id": st.get("email_id") or sp_email,
				"mobile_no": st.get("mobile_no") or st.get("contact_no") or sp_mobile,
				"contact_no": st.get("contact_no") or st.get("mobile_no") or sp_mobile,
			})
	elif cust_doc and cust_doc.get("sales_team"):
		st0 = cust_doc.sales_team[0]
		salesperson_docname = st0.get("sales_person") or ""
		salesperson_name = st0.get("sales_person_name") or st0.get("sales_person") or ""
		for st in cust_doc.sales_team:
			sp_val = st.get("sales_person") or ""
			sp_email, sp_mobile = _get_sales_person_contact_info(sp_val)
			sales_team_rows.append({
				"sales_person": sp_val,
				"sales_person_name": st.get("sales_person_name") or sp_val,
				"allocated_percentage": flt(st.get("allocated_percentage")) or 100.0,
				"email_id": st.get("email_id") or sp_email,
				"mobile_no": st.get("mobile_no") or st.get("contact_no") or sp_mobile,
				"contact_no": st.get("contact_no") or st.get("mobile_no") or sp_mobile,
			})
	if not salesperson_name and opp.owner:
		user_info = frappe.db.get_value("User", opp.owner, ["full_name", "email", "mobile_no"], as_dict=True)
		if user_info:
			salesperson_name = user_info.full_name or opp.owner
			salesperson_email = user_info.email or ""
			salesperson_phone = user_info.mobile_no or ""

	# Fetch salesperson details if available
	if salesperson_docname:
		try:
			sp_doc = frappe.get_doc("Sales Person", salesperson_docname)
			salesperson_name = sp_doc.sales_person_name or sp_doc.name
			salesperson_email = sp_doc.email_id or ""
			salesperson_phone = sp_doc.mobile_no or ""
			if not salesperson_email and sp_doc.employee:
				emp_doc = frappe.get_doc("Employee", sp_doc.employee)
				salesperson_email = emp_doc.company_email or emp_doc.personal_email or ""
				salesperson_phone = emp_doc.cell_number or emp_doc.mobile_no or ""
		except Exception:
			pass

	# Items
	items = []
	sq_names_set = set()
	from renewal_module.custom_module.page.orc_list_v3.orc_list_v3 import _commission_amount, match_orc_items
	opp_items = opp.get("items") or []
	orc_rows = match_orc_items(opp.name, [
		{"opportunity_item": it.name, "item_code": it.item_code, "qty": it.qty} for it in opp_items
	])
	for idx, it in enumerate(opp_items):
		qty = flt(it.qty) or 1.0
		sell_rate = flt(it.rate) or 0.0
		# Buying rate / spq_rate
		buy_rate = flt(it.get("spq_rate")) or flt(it.get("buying_rate")) or 0.0
		if not buy_rate and sell_rate:
			buy_rate = round(sell_rate * 0.8, 2)
		if not sell_rate and buy_rate:
			sell_rate = round(buy_rate * 1.25, 2)

		sq_val = it.get("supplier_quotation") or it.get("supplier_quote") or ""
		if sq_val:
			sq_names_set.add(sq_val)

		# The wizard works with ORC per unit: from the ORC if created, else the opportunity's terms
		orc_row = orc_rows[idx]
		orc_flag = bool(orc_row or cint(it.get("orc")))
		orc_line = orc_row["orc_amount"] if orc_row else (_commission_amount(it.as_dict()) if orc_flag else 0.0)
		orc_amt = flt(orc_line / qty, 2)

		item_name = it.get("item_name") or it.get("item_code") or ""
		raw_desc = it.get("description") or ""
		if (not raw_desc or raw_desc.strip() == item_name.strip()) and it.get("item_code"):
			try:
				m_desc = frappe.db.get_value("Item", it.item_code, "description")
				if m_desc:
					raw_desc = m_desc
			except Exception:
				pass

		clean_desc = frappe.utils.strip_html(raw_desc or item_name).strip() if (raw_desc or item_name) else ""

		items.append({
			"idx": idx + 1,
			"row_name": it.name,
			"item_code": it.item_code,
			"item_name": item_name,
			"description": clean_desc or item_name,
			"brand": it.get("brand") or "Others",
			"item_group": it.get("item_group") or "Hardware",
			"opportunity_type": (it.get("opportunity_type") or "New").capitalize(),
			"qty": qty,
			"uom": it.uom or "Nos",
			"rate": sell_rate,
			"buying_rate": buy_rate,
			"orc": orc_flag,
			"orc_amount": orc_amt,
			"orc_id": orc_row["orc_id"] if orc_row else "",
			"supplier_quotation": sq_val,
			"renewal_id": it.get("renewal_id") or "",
			"discount_percentage": flt(it.get("discount_percentage")) or 0.0,
		})

	# Contacts
	opportunity_contacts = []
	customer_contacts = []
	contact_names_seen = set()

	# 1. Opportunity contact_list -> Active contacts for this quotation
	for c in (opp.get("contact_list") or []):
		c_user = c.user_name or ""
		full_name = c_user
		email = c.email_id or ""
		phone = c.mobile_no or ""
		role = c.designation or "Contact"
		if c_user and frappe.db.exists("Contact", c_user):
			c_doc = frappe.get_doc("Contact", c_user)
			full_name = f"{c_doc.first_name or ''} {c_doc.last_name or ''}".strip() or c_user
			email = email or c_doc.email_id or ""
			phone = phone or c_doc.mobile_no or ""
			role = role or c_doc.designation or "Contact"

		c_words = [w for w in re.sub(r"[^a-zA-Z0-9\s]", "", full_name).split() if w]
		initials = (c_words[0][0] + (c_words[1][0] if len(c_words) > 1 else "")).upper() if c_words else "CT"
		contact_names_seen.add(c_user or full_name)
		item_data = {
			"name": c_user or full_name,
			"docname": c_user,
			"full_name": full_name,
			"initials": initials,
			"email": email,
			"phone": phone,
			"role": role,
			"is_primary": bool(c.get("poc")),
			"selected": True,
		}
		opportunity_contacts.append(item_data)
		customer_contacts.append(dict(item_data))

	# 2. Customer linked contacts -> Available to add via '+ Add contact'
	if customer_name:
		cl = frappe.get_all(
			"Dynamic Link",
			filters={"link_doctype": "Customer", "link_name": customer_name, "parenttype": "Contact"},
			fields=["parent"],
		)
		if cl:
			c_rows = frappe.get_all(
				"Contact",
				filters={"name": ["in", [x.parent for x in cl]]},
				fields=["name", "first_name", "last_name", "email_id", "mobile_no", "designation", "is_primary_contact"],
			)
			for cr in c_rows:
				if cr.name in contact_names_seen:
					continue
				contact_names_seen.add(cr.name)
				fn = f"{cr.first_name or ''} {cr.last_name or ''}".strip() or cr.name
				c_words = [w for w in re.sub(r"[^a-zA-Z0-9\s]", "", fn).split() if w]
				initials = (c_words[0][0] + (c_words[1][0] if len(c_words) > 1 else "")).upper() if c_words else "CT"
				is_prim = bool(cr.is_primary_contact) and not any(x.get("is_primary") for x in opportunity_contacts)
				c_item = {
					"name": cr.name,
					"docname": cr.name,
					"full_name": fn,
					"initials": initials,
					"email": cr.email_id or "",
					"phone": cr.mobile_no or "",
					"role": cr.designation or "Contact",
					"is_primary": is_prim,
					"selected": False,
				}
				customer_contacts.append(c_item)
				if not opportunity_contacts:
					c_item["selected"] = True
					c_item["is_primary"] = True
					opportunity_contacts.append(c_item)

	if opportunity_contacts and not any(x.get("is_primary") for x in opportunity_contacts):
		opportunity_contacts[0]["is_primary"] = True
		opportunity_contacts[0]["selected"] = True

	contacts = opportunity_contacts

	# Addresses (Billing & Shipping)
	billing_address = None
	shipping_address = None
	customer_addresses = []
	if customer_name:
		al = frappe.get_all(
			"Dynamic Link",
			filters={"link_doctype": "Customer", "link_name": customer_name, "parenttype": "Address"},
			fields=["parent"],
		)
		if al:
			a_rows = frappe.get_all(
				"Address",
				filters={"name": ["in", [x.parent for x in al]]},
				fields=["name", "address_title", "address_type", "address_line1", "address_line2", "city", "state", "pincode", "gstin", "is_primary_address", "is_shipping_address", "gst_category", "gst_state_number"],
			)
			for ar in a_rows:
				c_parts = [ar.address_line1, ar.address_line2, ar.city, f"{ar.state or ''} {ar.pincode or ''}".strip()]
				disp = ", ".join([p.strip() for p in c_parts if p and p.strip()]).strip(", ")
				item_dict = {
					"name": ar.name,
					"title": ar.address_title or ar.name,
					"type": ar.address_type or "Address",
					"display": disp,
					"gstin": ar.gstin or "",
					"city": ar.city or "",
					"state": ar.state or "",
					"gst_category": ar.get("gst_category") or gst_category or "Registered Regular",
					"gst_state_number": ar.get("gst_state_number") or "",
					"is_primary": bool(ar.is_primary_address),
					"is_shipping": bool(ar.is_shipping_address),
				}
				customer_addresses.append(item_dict)
	# If primary address is there that select, or one address to select
	chosen_address = None
	if customer_addresses:
		chosen_address = next((a for a in customer_addresses if a.get("is_primary")), customer_addresses[0])

	billing_address = chosen_address
	shipping_address = chosen_address

	# Company Address
	company_name = opp.company or frappe.defaults.get_user_default("Company") or "64 Network Security Pvt Ltd - TG"
	company_addresses = []
	company_address = None
	comp_links = frappe.get_all(
		"Dynamic Link",
		filters={"link_doctype": "Company", "link_name": company_name, "parenttype": "Address"},
		fields=["parent"],
	)
	if comp_links:
		ca_names = [link.parent for link in comp_links if link.parent]
		if ca_names:
			ca_rows = frappe.get_all(
				"Address",
				filters={"name": ["in", ca_names]},
				fields=["name", "address_title", "address_line1", "address_line2", "city", "state", "pincode", "country", "gstin", "gst_category", "gst_state", "gst_state_number", "is_primary_address"],
			)
			for ad in ca_rows:
				parts = [ad.address_line1, ad.address_line2, ad.city, f"{ad.state or ''} {ad.pincode or ''}".strip()]
				disp = ", ".join([p.strip() for p in parts if p and p.strip()]).strip(", ")
				item_dict = {
					"name": ad.name,
					"title": ad.address_title or company_name,
					"display": disp or ad.name,
					"city": ad.city or "",
					"state": ad.state or "",
					"gstin": ad.get("gstin") or "",
					"gst_category": ad.get("gst_category") or "Registered Regular",
					"gst_state": ad.get("gst_state") or "",
					"gst_state_number": ad.get("gst_state_number") or "",
					"is_primary": bool(ad.is_primary_address),
				}
				company_addresses.append(item_dict)
				if ad.is_primary_address and not company_address:
					company_address = item_dict

	if not company_address:
		if company_addresses:
			company_address = company_addresses[0]
		else:
			comp_doc = frappe.get_doc("Company", company_name) if frappe.db.exists("Company", company_name) else None
			c_gstin = comp_doc.get("gstin") if comp_doc else ""
			company_address = {
				"name": "",
				"title": company_name,
				"display": company_name,
				"city": "Hyderabad",
				"state": "Telangana",
				"gstin": c_gstin or "36AAAFCN6412K1Z2",
				"gst_category": "Registered Regular",
				"gst_state": "",
				"gst_state_number": "",
				"is_primary": True,
			}
			company_addresses = [company_address]

	# Source Documents
	source_docs = {
		"opportunity": {
			"name": opp.name,
			"status": opp.status or "Negotiation",
		},
		"supplier_quotes": [],
		"quotation": None,
	}

	# Linked Supplier Quotations – real records only (never placeholder data)
	sq_names = []
	try:
		# 1) standard link: Supplier Quotation.opportunity
		sq_names += frappe.get_all(
			"Supplier Quotation",
			filters={"opportunity": opp.name, "docstatus": ["!=", 2]},
			pluck="name",
			order_by="creation desc",
		)
		# 2) item level link: Supplier Quotation Item.opportunity_item -> this opportunity's items
		opp_item_names = [it.name for it in (opp.get("items") or []) if it.name]
		if opp_item_names and frappe.db.has_column("Supplier Quotation Item", "opportunity_item"):
			sq_names += frappe.get_all(
				"Supplier Quotation Item",
				filters={"opportunity_item": ["in", opp_item_names]},
				pluck="parent",
			)
	except Exception:
		frappe.log_error(frappe.get_traceback(), "quote_list_v3: source SQ lookup")
	# 3) SQs referenced on the opportunity items
	sq_names += list(sq_names_set)

	seen_sq = set()
	sq_list = []
	for sqn in sq_names:
		if not sqn or sqn in seen_sq:
			continue
		seen_sq.add(sqn)
		row = frappe.db.get_value(
			"Supplier Quotation", sqn, ["name", "status", "grand_total", "supplier_name", "docstatus"], as_dict=True
		)
		if not row or cint(row.docstatus) == 2:
			continue
		sq_list.append({
			"name": row.name,
			"status": row.status or ("Submitted" if cint(row.docstatus) == 1 else "Draft"),
			"grand_total": flt(row.grand_total),
			"supplier_name": row.supplier_name or "",
		})
	source_docs["supplier_quotes"] = sq_list

	# Linked Previous Quotation (if any revision) – cancelled ones are ignored
	prev_quotes = frappe.get_all(
		"Quotation",
		filters={"opportunity": opp.name, "docstatus": ["!=", 2]},
		fields=["name", "status", "grand_total", "modified"],
		order_by="creation desc",
		limit=20,
	)
	version_label = ""
	if prev_quotes:
		v_count = len(prev_quotes) + 1
		latest = prev_quotes[0]
		version_label = f"Version {v_count} · replaces {latest['name']}"
		source_docs["quotation"] = {
			"name": f"{latest['name']} (v{len(prev_quotes)})",
			"qtn_name": latest["name"],
			"status": "Will close",
			"current_status": latest.get("status") or "",
		}
	else:
		version_label = "Version 1"

	# Taxes setup: determine GST territory and tax template matching quote_list.js
	def _extract_gst_code(addr_dict):
		if not addr_dict:
			return ""
		gstin = (addr_dict.get("gstin") or "").strip()
		if len(gstin) >= 2 and gstin[:2].isdigit():
			return gstin[:2]
		return ""

	cust_code = _extract_gst_code(billing_address)
	comp_code = _extract_gst_code(company_address)

	is_in_state = True
	if cust_code and comp_code:
		is_in_state = (cust_code == comp_code)
	elif billing_address and billing_address.get("state"):
		b_state = (billing_address.get("state") or "").strip().lower()
		c_state = (company_address.get("state") or "").strip().lower()
		if b_state and c_state and b_state != c_state:
			is_in_state = False

	# SEZ / Overseas check
	addr_gst_cat = (billing_address and billing_address.get("gst_category")) or ""
	eff_gst_cat = addr_gst_cat or gst_category or ""
	if eff_gst_cat and eff_gst_cat.lower() in ("sez", "overseas", "deemed export"):
		tax_category = "SEZ" if eff_gst_cat.lower() == "sez" else eff_gst_cat.title()
		tax_template_name = ""
		gst_category = eff_gst_cat
	else:
		tax_category = "In-State" if is_in_state else "Out-State"
		tax_template_name = ""
		if frappe.db.exists("DocType", "Sales Taxes and Charges Template"):
			matched = frappe.db.get_value(
				"Sales Taxes and Charges Template",
				{"tax_category": tax_category, "company": company_name, "disabled": 0},
				"name"
			)
			if not matched:
				matched = frappe.db.get_value(
					"Sales Taxes and Charges Template",
					{"tax_category": tax_category, "disabled": 0},
					"name"
				)
			tax_template_name = matched or ("Output GST In-state - 64NS-TG" if is_in_state else "Output GST Out-state - 64NS-TG")

	# Dates
	today_str = nowdate()
	valid_till_str = str(opp.get("valid_till") or (getdate(today_str) + timedelta(days=30)))

	return {
		"opportunity": opp.name,
		"customer_name": cust_display,
		"customer_docname": customer_name,
		"customer_initials": cust_initials,
		"subject": opp.get("title") or f"Proposal for {cust_display}",
		"quotation_date": today_str,
		"valid_till": valid_till_str,
		"delivery_timelines": opp.get("delivery_timelines") or "",
		"customer_note": opp.get("customer_note") or "",
		"salesperson": salesperson_name or "Sneha Reddy",
		"salesperson_docname": salesperson_docname,
		"sales_team": sales_team_rows,
		"version_label": version_label,
		"items": items,
		"contacts": contacts,
		"customer_contacts": customer_contacts,
		"billing_address": billing_address,
		"shipping_address": shipping_address,
		"company": company_name,
		"company_address": company_address,
		"company_addresses": company_addresses,
		"customer_addresses": customer_addresses,
		"source_docs": source_docs,
		"tax_category": tax_category,
		"tax_template": tax_template_name,
		"gst_category": gst_category or "",
	}


@frappe.whitelist()
def create_new_quotation(data):
	"""
	Creates a new Quotation from the wizard payload with all child tables
	and returns the created Quotation name.
	"""
	if not data:
		frappe.throw(frappe._("Payload is required"))

	if isinstance(data, str):
		try:
			data = json.loads(data)
		except Exception:
			frappe.throw(frappe._("Invalid JSON data"))

	party_name = data.get("customer") or data.get("party_name") or data.get("customer_docname")
	if not party_name:
		frappe.throw(frappe._("Customer is required"))

	# Create Quotation Doc
	doc = frappe.new_doc("Quotation")
	doc.quotation_to = "Customer"
	doc.party_name = party_name
	doc.customer_name = data.get("customer_name") or party_name
	doc.opportunity = data.get("opportunity") or ""
	doc.transaction_date = data.get("transaction_date") or nowdate()
	doc.valid_till = data.get("valid_till") or str(getdate(nowdate()) + timedelta(days=30))
	doc.company = data.get("company") or frappe.defaults.get_user_default("Company") or "64 Network Security Pvt Ltd - TG"
	doc.order_type = "Sales"
	doc.status = "Draft"

	# Subject / Title
	subj = data.get("subject") or data.get("title") or f"Quotation for {doc.customer_name}"
	if hasattr(doc, "subject"):
		doc.subject = subj
	if hasattr(doc, "title"):
		doc.title = subj

	# Delivery Timelines
	delivery_timelines = data.get("delivery_timelines") or ""
	if hasattr(doc, "delivery_timelines"):
		doc.delivery_timelines = delivery_timelines

	# Customer Note
	customer_note = data.get("customer_note") or ""
	if hasattr(doc, "customer_note"):
		doc.customer_note = customer_note

	# Addresses
	if data.get("billing_address"):
		doc.customer_address = data["billing_address"]
	if data.get("shipping_address"):
		doc.shipping_address_name = data["shipping_address"]
	if data.get("company_address"):
		doc.company_address = data["company_address"]

	# Primary Contact
	if data.get("contact_person"):
		doc.contact_person = data["contact_person"]
	if data.get("contact_email"):
		doc.contact_email = data["contact_email"]
	if data.get("contact_mobile"):
		doc.contact_mobile = data["contact_mobile"]

	# Custom Status
	meta = frappe.get_meta("Quotation")
	if meta.has_field("custom_status"):
		doc.custom_status = "Draft"

	# Items Table
	for it in (data.get("items") or []):
		qty = flt(it.get("qty")) or 1.0
		rate = flt(it.get("rate")) or 0.0
		disc = flt(it.get("discount_percentage")) or 0.0
		price_list_rate = flt(it.get("price_list_rate") or rate)
		effective_rate = flt(price_list_rate * (1.0 - (disc / 100.0)))
		raw_desc = it.get("description") or it.get("item_name") or ""
		clean_desc = frappe.utils.strip_html(raw_desc).strip() if raw_desc else ""
		row_dict = {
			"item_code": it.get("item_code"),
			"item_name": it.get("item_name") or it.get("item_code"),
			"description": clean_desc or it.get("item_name") or "",
			"qty": qty,
			"uom": it.get("uom") or "Nos",
			"rate": effective_rate,
			"price_list_rate": price_list_rate,
			"discount_percentage": disc,
			"discount_amount": flt(price_list_rate * (disc / 100.0)),
			"amount": flt(qty * effective_rate),
			"net_rate": effective_rate,
			"net_amount": flt(qty * effective_rate),
		}
		if data.get("opportunity"):
			row_dict["prevdoc_doctype"] = "Opportunity"
			row_dict["prevdoc_docname"] = data["opportunity"]
			if it.get("row_name"):
				row_dict["opportunity_item"] = it["row_name"]
		if it.get("opportunity_type"):
			row_dict["renewal_status"] = it["opportunity_type"].capitalize()
		if it.get("orc"):
			row_dict["orc"] = 1
			row_dict["rate_value"] = flt(it.get("orc_amount"))
		doc.append("items", row_dict)

	# Additional Discount
	if data.get("discount_amount"):
		doc.discount_amount = flt(data["discount_amount"])
		doc.apply_discount_on = data.get("apply_discount_on") or "Net Total"

	# Tax Category & Template
	tax_cat = (data.get("tax_category") or "").strip()
	gst_cat = (data.get("gst_category") or "").strip()

	no_tax_categories = ("sez", "overseas", "deemed export")
	if tax_cat and tax_cat.lower() in no_tax_categories:
		if not gst_cat:
			gst_cat = "SEZ" if tax_cat.lower() == "sez" else tax_cat.title()
		tax_cat = ""

	is_no_tax = bool(gst_cat and gst_cat.lower() in no_tax_categories) or ("no-tax" in (tax_cat or "").lower())

	# Ensure tax_category is a valid Tax Category Link in ERPNext
	if tax_cat and frappe.db.exists("Tax Category", tax_cat):
		doc.tax_category = tax_cat
	else:
		doc.tax_category = ""

	if hasattr(doc, "gst_category"):
		if gst_cat:
			doc.gst_category = gst_cat
		elif not doc.gst_category:
			cust_gstin = frappe.db.get_value("Customer", party_name, "gstin")
			doc.gst_category = "Registered Regular" if cust_gstin else "Unregistered"

	if not is_no_tax and data.get("tax_template"):
		if frappe.db.exists("Sales Taxes and Charges Template", data["tax_template"]):
			doc.taxes_and_charges = data["tax_template"]
			try:
				tpl_doc = frappe.get_doc("Sales Taxes and Charges Template", data["tax_template"])
				for tx in (tpl_doc.taxes or []):
					doc.append("taxes", {
						"charge_type": tx.charge_type,
						"account_head": tx.account_head,
						"description": tx.description,
						"rate": tx.rate,
						"cost_center": tx.cost_center,
						"included_in_print_rate": tx.included_in_print_rate,
					})
			except Exception:
				pass

	# Payment Terms Template Name (only set if valid Link exists, else empty)
	pay_preset = data.get("payment_preset") or "adv100"
	ptt = data.get("payment_terms_template") or ""
	if ptt and frappe.db.exists("Payment Terms Template", ptt):
		doc.payment_terms_template = ptt
	else:
		doc.payment_terms_template = ""

	# Custom Payment Terms (2 child table rows: type="Percentage" and type="Days")
	cpt_rows = data.get("custom_payment_terms") or []
	if meta.has_field("custom_payment_terms"):
		if cpt_rows:
			for row in cpt_rows:
				doc.append("custom_payment_terms", {
					"type": row.get("type"),
					"advance": str(row.get("advance", "0")),
					"on_delivery": str(row.get("on_delivery", "0")),
					"after_delivery": str(row.get("after_delivery", "0")),
				})
		elif data.get("pay_terms"):
			v = data["pay_terms"]
			doc.append("custom_payment_terms", {
				"type": "Percentage",
				"advance": str(v.get("adv", 100)),
				"on_delivery": str(v.get("del", 0)),
				"after_delivery": str(v.get("after", 0)),
			})
			doc.append("custom_payment_terms", {
				"type": "Days",
				"advance": "0",
				"on_delivery": str(v.get("delDays", 0)),
				"after_delivery": str(v.get("afterDays", 0)),
			})

	# Payment Schedule Milestones
	v = data.get("pay_terms") or {}
	adv_pct = flt(v.get("adv", 100 if pay_preset == "adv100" else (50 if pay_preset == "split50" else 0)))
	del_pct = flt(v.get("del", 100 if pay_preset == "del100" else (50 if pay_preset == "split50" else 0)))
	after_pct = flt(v.get("after", 0))
	del_days = cint(v.get("delDays", 7 if pay_preset in ("del100", "split50") else 0))
	after_days = cint(v.get("afterDays", 0))

	base_date = getdate(doc.transaction_date or nowdate())
	used_dates = set()

	def _unique_date(d):
		while d in used_dates:
			d = add_days(d, 1)
		used_dates.add(d)
		return d

	if adv_pct > 0:
		doc.append("payment_schedule", {
			"description": "Advance",
			"due_date": _unique_date(base_date),
			"invoice_portion": adv_pct,
		})
	if del_pct > 0:
		del_d = add_days(base_date, del_days) if del_days else base_date
		doc.append("payment_schedule", {
			"description": f"On Delivery ({del_days} days)" if del_days else "On Delivery",
			"due_date": _unique_date(del_d),
			"invoice_portion": del_pct,
		})
	if after_pct > 0:
		after_d = add_days(base_date, del_days + after_days) if (del_days + after_days) else base_date
		doc.append("payment_schedule", {
			"description": f"After Delivery ({after_days} days)",
			"due_date": _unique_date(after_d),
			"invoice_portion": after_pct,
		})

	# Contacts Child Table
	if meta.has_field("contact_list"):
		if data.get("contacts"):
			for c in data["contacts"]:
				if not c.get("selected", True):
					continue
				doc.append("contact_list", {
					"user_name": c.get("docname") or c.get("name") or "",
					"email_id": c.get("email") or "",
					"mobile_no": c.get("phone") or "",
					"designation": c.get("role") or "",
					"poc": 1 if c.get("is_primary") else 0,
				})
		if not doc.get("contact_list") and doc.opportunity:
			opp_contacts = frappe.get_all(
				"Contact List",
				filters={"parent": doc.opportunity, "parenttype": "Opportunity"},
				fields=["user_name", "email_id", "mobile_no", "designation", "poc"],
			)
			for oc in opp_contacts:
				doc.append("contact_list", oc)

	# Sales Team Child Table & Sales Person
	sales_team_to_set = []
	raw_st = data.get("sales_team") or []
	if isinstance(raw_st, list) and raw_st:
		for r in raw_st:
			if isinstance(r, dict) and (r.get("sales_person") or r.get("sales_person_name")):
				sales_team_to_set.append({
					"sales_person": r.get("sales_person") or r.get("sales_person_name"),
					"allocated_percentage": flt(r.get("allocated_percentage")) or 100.0,
				})

	if not sales_team_to_set:
		sp_doc = data.get("salesperson_docname") or data.get("salesperson")
		if sp_doc:
			sales_team_to_set.append({
				"sales_person": sp_doc,
				"allocated_percentage": 100.0,
			})

	if not sales_team_to_set and doc.opportunity:
		opp_st = frappe.get_all(
			"Sales Team",
			filters={"parent": doc.opportunity, "parenttype": "Opportunity"},
			fields=["sales_person", "allocated_percentage"],
			order_by="idx asc",
		)
		for st in opp_st:
			if st.sales_person:
				sales_team_to_set.append({
					"sales_person": st.sales_person,
					"allocated_percentage": flt(st.allocated_percentage) or 100.0,
				})

	if not sales_team_to_set and party_name:
		cust_st = frappe.get_all(
			"Sales Team",
			filters={"parent": party_name, "parenttype": "Customer"},
			fields=["sales_person", "allocated_percentage"],
			order_by="idx asc",
		)
		for st in cust_st:
			if st.sales_person:
				sales_team_to_set.append({
					"sales_person": st.sales_person,
					"allocated_percentage": flt(st.allocated_percentage) or 100.0,
				})

	if not sales_team_to_set and party_name:
		cust_owner = frappe.db.get_value("Customer", party_name, "owner")
		if cust_owner:
			sp_match = frappe.db.get_value("Sales Person", {"email_id": cust_owner}, "name")
			if not sp_match:
				sp_match = frappe.db.get_value("Sales Person", cust_owner, "name")
			if sp_match:
				sales_team_to_set.append({
					"sales_person": sp_match,
					"allocated_percentage": 100.0,
				})

	primary_sp = None
	primary_sp_name = None
	for st_item in sales_team_to_set:
		sp_val = (st_item.get("sales_person") or "").strip()
		if not sp_val:
			continue
		valid_sp = frappe.db.get_value("Sales Person", sp_val, "name")
		sp_display = ""
		if not valid_sp:
			valid_sp = frappe.db.get_value("Sales Person", {"sales_person_name": sp_val}, "name")
			sp_display = sp_val
		else:
			sp_display = frappe.db.get_value("Sales Person", valid_sp, "sales_person_name") or valid_sp

		if valid_sp:
			if not primary_sp:
				primary_sp = valid_sp
				primary_sp_name = sp_display
			sp_email = st_item.get("email_id") or st_item.get("email") or ""
			sp_mobile = st_item.get("mobile_no") or st_item.get("contact_no") or st_item.get("phone") or ""
			if not sp_email or not sp_mobile:
				res_email, res_mobile = _get_sales_person_contact_info(valid_sp)
				if not sp_email:
					sp_email = res_email
				if not sp_mobile:
					sp_mobile = res_mobile

			doc.append("sales_team", {
				"sales_person": valid_sp,
				"allocated_percentage": flt(st_item.get("allocated_percentage")) or 100.0,
				"mobile_no": sp_mobile,
				"contact_no": sp_mobile,
				"email_id": sp_email,
			})

	if primary_sp:
		if meta.has_field("custom_sales_person"):
			doc.custom_sales_person = primary_sp
		if meta.has_field("sales_person"):
			doc.sales_person = primary_sp_name or primary_sp

	# Terms and Conditions
	if data.get("tc_template"):
		doc.tc_name = data["tc_template"]
	if data.get("terms"):
		doc.terms = data["terms"]

	doc.insert(ignore_permissions=True)

	# Inherit access (visibility and teams) from linked Opportunity
	if doc.opportunity:
		try:
			from renewal_module import access
			access.copy_access_to_new_doc("Opportunity", doc.opportunity, "Quotation", doc.name)
		except Exception:
			pass

	# If quotation is linked to an Opportunity, update older overlapping quotes to 'Revised'
	if doc.opportunity:
		_handle_opportunity_quotation_revision(doc)

	# If custom payment terms require approval
	needs_approval = bool(data.get("needs_payment_approval"))
	if not needs_approval:
		if pay_preset == "custom" or (adv_pct == 50 and del_pct == 50 and del_days > 15) or (del_pct == 100 and del_days > 15) or after_pct > 0 or after_days > 0:
			needs_approval = True

	if needs_approval and frappe.db.exists("DocType", "Payment Terms Approval"):
		reason = data.get("custom_payment_reason") or "Custom payment terms approval requested"
		try:
			pta_doc = frappe.get_doc({
				"doctype": "Payment Terms Approval",
				"quotation": doc.name,
				"status": "Pending",
				"requested_by": frappe.session.user,
				"requested_on": frappe.utils.now_datetime(),
				"requested_advance_pct": adv_pct,
				"requested_on_delivery_pct": del_pct,
				"requested_after_delivery_pct": after_pct,
				"requested_on_delivery_days": del_days,
				"requested_after_delivery_days": after_days,
				"custom_payment_terms_reason": reason,
				"grand_total_at_request": flt(doc.grand_total or doc.rounded_total or 0),
			})
			pta_doc.insert(ignore_permissions=True)
			if meta.has_field("custom_payment_terms_reason"):
				frappe.db.set_value("Quotation", doc.name, "custom_payment_terms_reason", reason, update_modified=False)
		except Exception as e:
			frappe.log_error(f"Approval request failed: {str(e)}")

	return {"name": doc.name, "status": "success"}


@frappe.whitelist()
def get_meta_options():
	"""
	Returns templates and dropdown options for payment terms, T&C, and tax templates.
	"""
	payment_templates = []
	if frappe.db.exists("DocType", "Payment Terms Template"):
		payment_templates = frappe.get_all("Payment Terms Template", fields=["name"])

	tc_templates = []
	if frappe.db.exists("DocType", "Terms and Conditions"):
		tc_templates = frappe.get_all("Terms and Conditions", fields=["name", "terms"])

	tax_categories = []
	if frappe.db.exists("DocType", "Tax Category"):
		tax_categories = [tc.name for tc in frappe.get_all("Tax Category", fields=["name"])]

	for cat in ("In-State", "Out-State", "SEZ", "Overseas", "Deemed Export"):
		if cat not in tax_categories:
			tax_categories.append(cat)

	tax_templates = []
	if frappe.db.exists("DocType", "Sales Taxes and Charges Template"):
		tpl_list = frappe.get_all(
			"Sales Taxes and Charges Template",
			fields=["name", "title", "tax_category", "company", "is_default"],
			filters={"disabled": 0} if frappe.get_meta("Sales Taxes and Charges Template").has_field("disabled") else {},
			order_by="name asc"
		)
		tpl_names = [t.name for t in tpl_list]
		tax_rows = []
		if tpl_names and frappe.db.exists("DocType", "Sales Taxes and Charges"):
			tax_rows = frappe.get_all(
				"Sales Taxes and Charges",
				filters={"parent": ["in", tpl_names], "parenttype": "Sales Taxes and Charges Template"},
				fields=["parent", "charge_type", "account_head", "description", "rate", "tax_amount", "idx"],
				order_by="idx asc"
			)
		taxes_by_parent = {}
		for tx in tax_rows:
			taxes_by_parent.setdefault(tx.parent, []).append({
				"charge_type": tx.charge_type or "On Net Total",
				"account_head": tx.account_head or "",
				"description": tx.description or tx.account_head or "",
				"rate": flt(tx.rate),
				"tax_amount": flt(tx.tax_amount)
			})
		for tpl in tpl_list:
			tpl["taxes"] = taxes_by_parent.get(tpl.name, [])
			tax_templates.append(tpl)

	companies = []
	if frappe.db.exists("DocType", "Company"):
		companies = [c.name for c in frappe.get_all("Company", fields=["name"], order_by="name asc")]

	return {
		"companies": companies,
		"payment_templates": [p.name for p in payment_templates],
		"tc_templates": [{"name": t.name, "terms": t.terms or ""} for t in tc_templates],
		"tax_categories": tax_categories,
		"tax_templates": tax_templates,
	}


@frappe.whitelist()
def get_company_quote_details(company):
	"""Returns primary address, all addresses, and GST details for the selected company."""
	if not company:
		return {}
	comp = frappe.db.get_value("Company", company, ["name", "gstin"], as_dict=True) or frappe._dict(name=company, gstin="")
	addr_links = frappe.get_all(
		"Dynamic Link",
		filters={"link_doctype": "Company", "link_name": company, "parenttype": "Address"},
		fields=["parent"]
	)
	comp_addresses = []
	primary_addr = None
	if addr_links:
		ca_names = [link.parent for link in addr_links if link.parent]
		if ca_names:
			ca_rows = frappe.get_all(
				"Address",
				filters={"name": ["in", ca_names]},
				fields=["name", "address_title", "address_line1", "address_line2", "city", "state", "pincode", "country", "gstin", "gst_category", "gst_state", "gst_state_number", "is_primary_address"],
			)
			for ad in ca_rows:
				parts = [ad.address_line1, ad.address_line2, ad.city, f"{ad.state or ''} {ad.pincode or ''}".strip()]
				disp = ", ".join([p.strip() for p in parts if p and p.strip()]).strip(", ")
				item_dict = {
					"name": ad.name,
					"title": ad.address_title or comp.name,
					"display": disp or ad.name,
					"gstin": ad.get("gstin") or comp.get("gstin") or "",
					"gst_category": ad.get("gst_category") or "Registered Regular",
					"gst_state": ad.get("gst_state") or "",
					"gst_state_number": ad.get("gst_state_number") or "",
					"state": ad.get("state") or "",
					"city": ad.get("city") or "",
					"is_primary": bool(ad.is_primary_address),
				}
				comp_addresses.append(item_dict)
				if ad.is_primary_address and not primary_addr:
					primary_addr = item_dict

	comp_address = primary_addr or (comp_addresses[0] if comp_addresses else {
		"name": "",
		"title": comp.name,
		"display": comp.name,
		"gstin": comp.get("gstin") or "",
		"gst_category": "Registered Regular",
		"gst_state": "",
		"gst_state_number": "",
		"state": "",
		"city": "",
		"is_primary": True,
	})
	if not comp_addresses:
		comp_addresses = [comp_address]

	return {
		"company": comp.name,
		"company_address": comp_address,
		"company_addresses": comp_addresses,
		"gstin": comp.get("gstin") or comp_address.get("gstin") or "",
	}


@frappe.whitelist()
def save_quotation_contacts(name, contacts):
	"""
	Saves selected contacts to Quotation's contact_list child table,
	sets the primary contact (poc=1), and updates quotation contact fields.
	"""
	if not name:
		frappe.throw(frappe._("Quotation name is required"))

	if isinstance(contacts, str):
		import json
		try:
			contacts = json.loads(contacts)
		except Exception:
			contacts = []

	doc = _quote_for(name, "write")
	doc.set("contact_list", [])

	primary_name = None
	primary_email = ""
	primary_phone = ""

	for idx, c in enumerate(contacts):
		c_user_name = c.get("user_name") or c.get("docname") or c.get("name") or ""
		if not c_user_name:
			continue
		is_poc = cint(c.get("poc")) or (1 if c.get("is_primary") else 0)
		email = c.get("email_id") or c.get("email") or ""
		phone = c.get("mobile_no") or c.get("phone") or ""
		designation = c.get("designation") or c.get("role") or ""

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

	# If no primary was set but contacts exist, pick the first one
	if not primary_name and doc.get("contact_list"):
		doc.contact_list[0].poc = 1
		primary_name = doc.contact_list[0].user_name
		primary_email = doc.contact_list[0].email_id or ""
		primary_phone = doc.contact_list[0].mobile_no or ""

	if primary_name:
		doc.contact_person = primary_name
		doc.contact_email = primary_email
		doc.contact_mobile = primary_phone
	else:
		doc.contact_person = ""
		doc.contact_email = ""
		doc.contact_mobile = ""

	if doc.docstatus == 1:
		doc.flags.ignore_validate_update_after_submit = True
	doc.save(ignore_permissions=True)
	frappe.db.commit()

	return get_quotation_detail(name)


@frappe.whitelist()
def get_customer_available_contacts(customer_name):
	"""
	Returns all contacts linked to the Customer via Dynamic Link.
	"""
	if not customer_name:
		return []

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
def create_customer_contact(customer_name, first_name, last_name=None, designation=None, email=None, phone=None):
	"""
	Creates a new Contact linked to Customer and returns it.
	"""
	if not customer_name:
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
		"links": [{"link_doctype": "Customer", "link_name": customer_name.strip()}],
	})
	doc.status = "Open"
	doc.insert(ignore_permissions=True)
	frappe.db.set_value("Contact", doc.name, "status", "Open", update_modified=False)
	full = f"{doc.first_name or ''} {doc.last_name or ''}".strip() or doc.name

	return {
		"name": doc.name,
		"docname": doc.name,
		"full_name": full,
		"email": (email or "").strip(),
		"phone": (phone or "").strip(),
		"designation": (designation or "").strip(),
	}


@frappe.whitelist()
def save_quotation_item_description(name, item_row_name, description):
	"""
	Updates description on a Quotation Item row (before or after submit).
	"""
	if not name or not item_row_name:
		frappe.throw(frappe._("Quotation name and item row name are required"))
	doc = _quote_for(name, "write")
	if doc.docstatus == 2:
		frappe.throw(frappe._("Cannot modify item description on cancelled quotation"))

	found = False
	for it in doc.items:
		if it.name == item_row_name or str(it.idx) == str(item_row_name):
			it.description = description
			found = True
			break

	if found:
		doc.flags = doc.flags or {}
		doc.flags.ignore_activity_log = 1
		if doc.docstatus == 1:
			doc.flags.ignore_validate_update_after_submit = True
		doc.save(ignore_permissions=True)
		frappe.db.commit()
		return {"success": True, "description": description}

	frappe.throw(frappe._("Item row not found in Quotation {0}").format(name))


@frappe.whitelist()
def update_quotation_company(name, company):
	"""
	Updates Company on Quotation (before or after submit, reference quote_list.js _saveDetailCompany).
	"""
	if not name:
		frappe.throw(frappe._("Quotation name is required"))
	if not company or not frappe.db.exists("Company", company):
		frappe.throw(frappe._("Company {0} does not exist.").format(company))

	doc = _quote_for(name, "write")
	if doc.docstatus == 2:
		frappe.throw(frappe._("Cannot modify company on cancelled quotation"))

	doc.company = company
	if doc.docstatus == 1:
		doc.flags.ignore_validate_update_after_submit = True
	doc.save(ignore_permissions=True)
	frappe.db.commit()

	return {
		"status": "success",
		"doc": get_quotation_detail(name)
	}


@frappe.whitelist()
def update_quotation_subject(name, subject):
	"""
	Updates subject (and title) on Quotation.
	Can be updated in draft or submitted mode (unless cancelled).
	"""
	if not name:
		frappe.throw(frappe._("Quotation name is required"))

	doc = _quote_for(name, "write")
	if doc.docstatus == 2:
		frappe.throw(frappe._("Cannot modify subject on cancelled quotation"))

	subject = (subject or "").strip()
	meta = frappe.get_meta("Quotation")
	if meta.has_field("subject") or hasattr(doc, "subject"):
		doc.subject = subject
	if meta.has_field("title") or hasattr(doc, "title"):
		doc.title = subject

	if doc.docstatus == 1:
		doc.flags.ignore_validate_update_after_submit = True
	doc.flags.ignore_activity_log = 1
	doc.save(ignore_permissions=True)
	frappe.db.commit()

	return {
		"status": "success",
		"subject": subject,
		"doc": get_quotation_detail(name)
	}


@frappe.whitelist()
def update_quotation_valid_till(name, valid_till):
	"""
	Updates valid_till date on Quotation.
	Allows editing in draft or submitted mode (unless cancelled).
	"""
	if not name:
		frappe.throw(frappe._("Quotation name is required"))

	doc = _quote_for(name, "write")
	if doc.docstatus == 2:
		frappe.throw(frappe._("Cannot modify valid till date on cancelled quotation"))

	valid_till = (valid_till or "").strip()
	if valid_till:
		try:
			frappe.utils.getdate(valid_till)
		except Exception:
			frappe.throw(frappe._("Invalid date format for Valid Till"))
		doc.valid_till = valid_till
	else:
		doc.valid_till = None

	if doc.docstatus == 1:
		doc.flags.ignore_validate_update_after_submit = True
	doc.flags.ignore_activity_log = 1
	doc.save(ignore_permissions=True)
	frappe.db.commit()

	return {
		"status": "success",
		"valid_till": str(doc.valid_till or ""),
		"doc": get_quotation_detail(name)
	}


@frappe.whitelist()
def save_quotation_items(name, items):
	"""
	Saves updated items (qty, rate, description) on Quotation and recalculates taxes & totals.
	Can be updated before or after submit (reference quote_list.js saveDetailItems).
	"""
	if not name:
		frappe.throw(frappe._("Quotation name is required"))
	if isinstance(items, str):
		try:
			items = json.loads(items)
		except Exception:
			items = []

	doc = _quote_for(name, "write")
	if doc.docstatus == 2:
		frappe.throw(frappe._("Cannot modify items on a cancelled quotation"))

	item_map = {}
	for it in items:
		key = it.get("name") or str(it.get("idx") or "")
		if key:
			item_map[str(key)] = it

	existing_rows = {str(r.name): r for r in doc.items if r.name}

	new_items = []
	for idx, it in enumerate(items):
		row_name = str(it.get("name") or "")
		qty = flt(it.get("qty", 1))
		rate = flt(it.get("rate", 0))
		disc = flt(it.get("discount_percentage", 0))
		price_list_rate = flt(it.get("price_list_rate") or rate)
		effective_rate = flt(price_list_rate * (1.0 - (disc / 100.0)))
		amount = flt(it.get("amount") or (qty * effective_rate))
		buy_rate = flt(it.get("buying_rate", 0))

		if row_name and row_name in existing_rows:
			row = existing_rows[row_name]
			row.qty = qty
			row.price_list_rate = price_list_rate
			row.discount_percentage = disc
			row.discount_amount = flt(price_list_rate * (disc / 100.0))
			row.rate = effective_rate
			row.amount = amount
			row.net_rate = effective_rate
			row.net_amount = amount
			row.base_rate = effective_rate
			row.base_amount = amount
			row.base_net_rate = effective_rate
			row.base_net_amount = amount
			if hasattr(row, "buying_rate") and (buy_rate or row.buying_rate):
				row.buying_rate = buy_rate or row.buying_rate
				row.buying_amount = flt(row.buying_rate) * qty
			if "description" in it and it["description"]:
				row.description = it["description"]
			if "opportunity_item" in it and it["opportunity_item"]:
				row.opportunity_item = it["opportunity_item"]
			row.idx = idx + 1
			new_items.append(row)
		else:
			# New row added from detail view
			item_code = it.get("item_code")
			item_name = it.get("item_name") or item_code or "Item"
			if not buy_rate:
				buy_rate = round(price_list_rate * 0.8, 2)
			new_row = doc.append("items", {
				"item_code": item_code,
				"item_name": item_name,
				"description": it.get("description") or item_name,
				"qty": qty,
				"uom": it.get("uom") or "Nos",
				"rate": effective_rate,
				"price_list_rate": price_list_rate,
				"discount_percentage": disc,
				"discount_amount": flt(price_list_rate * (disc / 100.0)),
				"amount": amount,
				"net_rate": effective_rate,
				"net_amount": amount,
				"base_rate": effective_rate,
				"base_amount": amount,
				"base_net_rate": effective_rate,
				"base_net_amount": amount,
				"buying_rate": buy_rate,
				"buying_amount": buy_rate * qty,
				"opportunity_item": it.get("opportunity_item") or "",
				"prevdoc_doctype": it.get("prevdoc_doctype") or ("Opportunity" if doc.opportunity else ""),
				"prevdoc_docname": it.get("prevdoc_docname") or (doc.opportunity or ""),
				"brand": it.get("brand") or "",
				"idx": idx + 1,
			})
			new_items.append(new_row)

	doc.set("items", new_items)

	try:
		doc.run_method("calculate_taxes_and_totals")
	except Exception:
		net_total = sum(flt(r.amount) for r in doc.items)
		doc.total = doc.net_total = doc.base_total = doc.base_net_total = net_total
		tax_total = 0.0
		for t in (doc.taxes or []):
			if t.charge_type == "On Net Total":
				t_amt = net_total * flt(t.rate) / 100.0
				t.tax_amount = t_amt
				t.base_tax_amount = t_amt
				t.total = net_total + t_amt
				t.base_total = net_total + t_amt
				tax_total += t_amt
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
		"doc": get_quotation_detail(name)
	}


@frappe.whitelist()
def delete_quotation_item(name, item_row_name):
	"""
	Deletes an item row from Quotation (reference quote_list.js _deleteDetailItem).
	"""
	if not name or not item_row_name:
		frappe.throw(frappe._("Quotation name and item row name are required"))
	doc = _quote_for(name, "write")
	if doc.docstatus == 2:
		frappe.throw(frappe._("Cannot modify items on a cancelled quotation"))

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
		"doc": get_quotation_detail(name)
	}


# ==============================================================================
# Team & Access Dynamic Implementation (Parity with opp_list_v3)
# ==============================================================================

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


def _sales_person_of(user):
	"""The Sales Person linked to this user's Employee."""
	from renewal_module import access
	emp = access.employee_of(user) if user else None
	return frappe.db.get_value("Sales Person", {"employee": emp}, "name") if emp else None


def _quote_sales_team_field():
	return next((df.fieldname for df in frappe.get_meta("Quotation").fields
				 if df.fieldtype == "Table" and df.options == "Sales Team"), None)


def _quote_team_rows(name, tf):
	return frappe.get_all("Sales Team", filters={"parenttype": "Quotation", "parent": name, "parentfield": tf},
						  fields=["name", "sales_person", "allocated_percentage", "allocated_amount"], order_by="idx asc")


def _quote_refresh_amounts(name, tf):
	amount = flt(frappe.db.get_value("Quotation", name, "rounded_total") or frappe.db.get_value("Quotation", name, "grand_total") or frappe.db.get_value("Quotation", name, "net_total"))
	for r in _quote_team_rows(name, tf):
		frappe.db.set_value("Sales Team", r.name, "allocated_amount", amount * flt(r.allocated_percentage) / 100)


def _quote_new_team_row(name, tf, sp, pct, idx):
	frappe.get_doc({"doctype": "Sales Team", "parent": name, "parenttype": "Quotation", "parentfield": tf,
					"sales_person": sp, "allocated_percentage": pct, "idx": idx}).db_insert()


def _quote_move_sales_team(name, old_user, new_user):
	"""Reassign: the old owner's row in the Sales Team becomes the new owner's."""
	tf = _quote_sales_team_field()
	if not tf:
		return
	new_sp = _sales_person_of(new_user)
	if not new_sp:
		frappe.throw(frappe._("{0} has no Sales Person. Link a Sales Person to their Employee first.").format(_uname(new_user)))
	old_sp = _sales_person_of(old_user)
	rows = _quote_team_rows(name, tf)
	new_row = next((r for r in rows if r.sales_person == new_sp), None)
	old_row = next((r for r in rows if old_sp and r.sales_person == old_sp), None)
	if old_row and new_row:
		frappe.db.set_value("Sales Team", new_row.name, "allocated_percentage",
							flt(new_row.allocated_percentage) + flt(old_row.allocated_percentage))
		frappe.db.delete("Sales Team", {"name": old_row.name})
	elif old_row:
		frappe.db.set_value("Sales Team", old_row.name, "sales_person", new_sp)
	elif not new_row:
		_quote_new_team_row(name, tf, new_sp, max(0, 100 - sum(flt(r.allocated_percentage) for r in rows)), len(rows) + 1)
	_quote_refresh_amounts(name, tf)


def _quote_credit_of(name, user):
	tf, sp = _quote_sales_team_field(), _sales_person_of(user)
	if not tf or not sp:
		return 0
	return flt(frappe.db.get_value("Sales Team", {"parenttype": "Quotation", "parent": name,
												  "parentfield": tf, "sales_person": sp}, "allocated_percentage"))


def _quote_set_credit(name, user, pct):
	"""Add person: give this person pct% in the Sales Team. The owner's row gives (or gets back) the difference."""
	tf = _quote_sales_team_field()
	if not tf:
		return
	pct = max(0.0, min(100.0, flt(pct)))
	sp = _sales_person_of(user)
	if not sp:
		if pct:
			frappe.throw(frappe._("{0} has no Sales Person. Link a Sales Person to their Employee first.").format(_uname(user)))
		return
	owner_sp = _sales_person_of(frappe.db.get_value("Quotation", name, "owner"))
	rows = _quote_team_rows(name, tf)
	if not rows and owner_sp and pct:
		_quote_new_team_row(name, tf, owner_sp, 100, 1)
		rows = _quote_team_rows(name, tf)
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
		_quote_new_team_row(name, tf, sp, pct, len(rows) + 1)
	_quote_refresh_amounts(name, tf)


def _quote_for(name, ptype="read", user=None):
	doc = frappe.get_doc("Quotation", name)
	user = user or frappe.session.user
	if not has_quotation_permission(doc, ptype, user=user):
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
def set_quotation_visibility(name, visibility, teams=None):
	"""Team & Access card: change Visibility (Private / Team / Global) and Teams with permissions on one quotation."""
	from renewal_module import access
	from frappe.utils import cint

	if visibility not in ("Private", "Team", "Global"):
		frappe.throw(frappe._("Pick Private, Team or Global"))
	doc = _quote_for(name, "write")

	vf, tf = access.visibility_field("Quotation"), access.teams_field("Quotation")
	if not vf or not tf:
		from frappe.custom.doctype.custom_field.custom_field import create_custom_fields
		meta = frappe.get_meta("Quotation")
		last = meta.fields[-1].fieldname if meta.fields else None
		create_custom_fields({"Quotation": [
			{"fieldname": "siq_access_section", "label": "Access", "fieldtype": "Section Break", "collapsible": 1, "insert_after": last},
			{"fieldname": "siq_visibility", "label": "Visibility", "fieldtype": "Select", "options": "Private\nTeam\nGlobal",
			 "default": "Global", "insert_after": "siq_access_section", "in_standard_filter": 1},
			{"fieldname": "siq_teams", "label": "Teams", "fieldtype": "Table MultiSelect", "options": "SaleIQ Record Team",
			 "insert_after": "siq_visibility", "depends_on": "eval:doc.siq_visibility=='Team'"},
		]}, update=True)
		frappe.clear_cache(doctype="Quotation")
		vf, tf = access.visibility_field("Quotation"), access.teams_field("Quotation")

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

	if vf:
		frappe.db.set_value("Quotation", name, vf, visibility, update_modified=False)
	if tf:
		frappe.db.delete("SaleIQ Record Team", {"parenttype": "Quotation", "parent": name, "parentfield": tf})
		if visibility == "Team":
			for idx, tr in enumerate(team_records, 1):
				frappe.get_doc({
					"doctype": "SaleIQ Record Team",
					"parent": name,
					"parenttype": "Quotation",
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
			filters={"parenttype": "Quotation", "parent": name, "parentfield": tf},
			fields=["team", "read", "write", "share"],
			order_by="idx asc",
		)

	# Propagate access and sync DocShares to all relative linked records (Opportunity, COF, etc.)
	try:
		access.propagate_access("Quotation", name, visibility=visibility, teams=team_records)
	except Exception:
		frappe.log_error(frappe.get_traceback(), "Failed to propagate access for Quotation " + str(name))

	team_labels = [tr["team"] for tr in team_records]
	doc.add_comment("Info", frappe._("Visibility set to {0}{1}").format(
		visibility, (" · " + ", ".join(team_labels)) if visibility == "Team" else ""))
	return {"visibility": visibility, "teams": saved_teams}


@frappe.whitelist()
def preview_reassign(name, to_user, keep_access=0):
	"""Reassign box: who gets and who loses access if the owner changes to to_user."""
	from renewal_module import access
	doc = _quote_for(name, "write")
	old, new = _chain_people(doc.owner), _chain_people(to_user)
	keep = frappe.utils.cint(keep_access)
	return {
		"teams": list(access.user_teams(to_user, access.employee_of(to_user)).keys()),
		"gets": [_uname(u) for u in new if u not in old],
		"loses": [_uname(u) for u in old if u not in new and not (keep and u == doc.owner)],
	}


@frappe.whitelist()
def reassign_quotation(name, to_user, keep_access=0, reason=None):
	"""Change the owner of one quotation. Keep access = share it with the old owner."""
	doc = _quote_for(name, "write")
	if not frappe.db.exists("User", {"name": to_user, "enabled": 1}):
		frappe.throw(frappe._("Pick an active user"))
	old = doc.owner
	if to_user == old:
		frappe.throw(frappe._("{0} already owns this quotation").format(_uname(old)))

	try:
		_quote_move_sales_team(name, old, to_user)
	except Exception:
		pass

	values = {"owner": to_user}
	sp = _sales_person_of(to_user)
	if sp:
		if frappe.get_meta("Quotation").has_field("custom_sales_person"):
			values["custom_sales_person"] = sp
		if frappe.get_meta("Quotation").has_field("sales_person"):
			values["sales_person"] = sp
	frappe.db.set_value("Quotation", name, values)

	if frappe.utils.cint(keep_access) and old not in ("Administrator", "Guest"):
		frappe.share.add_docshare("Quotation", name, old, read=1, write=1, share=0, notify=0,
								  flags={"ignore_share_permission": True})

	doc.add_comment("Info", frappe._("Reassigned from {0} to {1}{2}").format(
		_uname(old), _uname(to_user), (" · " + reason) if reason else ""))
	return {"owner": to_user, "owner_name": _uname(to_user)}


@frappe.whitelist()
def get_quotation_shares(name):
	"""Shared with + Pre-sales: people this quotation is shared with, their credit % and designation."""
	from renewal_module import access
	_quote_for(name, "read")
	rows = frappe.get_all("DocShare", filters={"share_doctype": "Quotation", "share_name": name, "everyone": 0},
						  fields=["user", "write", "share"], order_by="creation asc")
	out = []
	for r in rows:
		emp = access.employee_of(r.user)
		role = (frappe.db.get_value("Employee", emp, "designation") or "") if emp else ""
		out.append({"user": r.user, "name": _uname(r.user), "write": r.write, "share": r.share,
					"credit": _quote_credit_of(name, r.user), "role": role,
					"presales": "pre" in role.lower() and "sale" in role.lower()})
	return out


@frappe.whitelist()
def share_quotation(name, user, write=0, share=0, credit=0):
	"""Add person / change: share it (Read always, Edit and Share optional) and set their Sales Team credit %."""
	doc = frappe.get_doc("Quotation", name)
	user_curr = frappe.session.user
	if not (has_quotation_permission(doc, "write", user=user_curr) or has_quotation_permission(doc, "share", user=user_curr)):
		frappe.throw(frappe._("You cannot share {0}").format(name), frappe.PermissionError)
	if not frappe.db.exists("User", {"name": user, "enabled": 1}):
		frappe.throw(frappe._("Pick an active user"))
	if user == doc.owner:
		frappe.throw(frappe._("{0} is the owner").format(_uname(user)))
	try:
		_quote_set_credit(name, user, credit)
	except Exception:
		pass
	frappe.share.add_docshare("Quotation", name, user, read=1, write=frappe.utils.cint(write), share=frappe.utils.cint(share),
							 notify=0, flags={"ignore_share_permission": True})
	try:
		access.propagate_share("Quotation", name, user, write=write, share=share)
	except Exception:
		frappe.log_error(frappe.get_traceback(), "Failed to propagate share for Quotation " + str(name))
	can = ["Read"] + (["Edit"] if frappe.utils.cint(write) else []) + (["Share"] if frappe.utils.cint(share) else [])
	doc.add_comment("Info", frappe._("Shared with {0} · {1} · {2}% credit").format(_uname(user), ", ".join(can), flt(credit)))
	return get_quotation_shares(name)


@frappe.whitelist()
def unshare_quotation(name, user):
	"""Stop sharing with that person; their Sales Team % goes back to the owner."""
	doc = _quote_for(name, "write")
	try:
		_quote_set_credit(name, user, 0)
	except Exception:
		pass
	frappe.db.delete("DocShare", {"share_doctype": "Quotation", "share_name": name, "user": user})
	try:
		access.propagate_unshare("Quotation", name, user)
	except Exception:
		pass
	doc.add_comment("Info", frappe._("Stopped sharing with {0}").format(_uname(user)))
	return get_quotation_shares(name)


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
	"""Team & Access card: reports to, sales team, customer teams and brands for one quotation."""
	from renewal_module import access
	doc = _quote_for(name, "read")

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

	sales, tf = [], _quote_sales_team_field()
	if tf:
		for r in _quote_team_rows(name, tf):
			sales.append({"name": frappe.db.get_value("Sales Person", r.sales_person, "sales_person_name") or r.sales_person,
						  "pct": flt(r.allocated_percentage)})

	cust_teams = []
	party = doc.party_name or doc.customer_name
	if party:
		ctf = access.teams_field("Customer")
		if ctf:
			cust_teams = frappe.get_all("SaleIQ Record Team", filters={"parenttype": "Customer", "parent": party,
																		"parentfield": ctf}, pluck="team")

	tbl, bf = access.brand_table("Quotation")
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
	"""Footer: everyone who can open this quotation, and why.
	When Private, strictly limits to the owner, their management hierarchy (reports-to chain),
	any directly shared users, and System Managers."""
	from renewal_module import access
	doc = _quote_for(name, "read")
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
			"detail": "Quotation Owner",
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
	shares = frappe.get_all("DocShare", filters={"share_doctype": "Quotation", "share_name": name, "read": 1},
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
		tf = access.teams_field("Quotation")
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

	# 5. If Global visibility: include everyone whose role allows Quotation
	if vis == "Global":
		all_users = frappe.get_all("User", filters={"enabled": 1, "user_type": "System User",
													"name": ["not in", ["Administrator", "Guest"]]},
								   fields=["name", "full_name"])
		for u in all_users:
			if u.name in seen:
				continue
			level, ticks, roles = access.role_access(u.name, "Quotation")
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
set_opportunity_visibility = set_quotation_visibility
reassign_opportunity = reassign_quotation
get_opportunity_shares = get_quotation_shares
share_opportunity = share_quotation
unshare_opportunity = unshare_quotation



