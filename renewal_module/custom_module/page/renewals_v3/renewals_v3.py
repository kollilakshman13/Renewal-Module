# Copyright (c) 2026, 64 Network Security Pvt. Ltd.
# Server methods for the custom "renewals-v3" desk page (Renewal List doctype).
#
# Called from renewals_v3.js as:
#   renewal_module.custom_module.page.renewals_v3.renewals_v3.<method>

import json
 
import frappe

from frappe import _

from frappe.utils import add_days, add_months, cint, flt, get_first_day, get_last_day, getdate, now_datetime, nowdate, strip_html

from renewal_module.custom_module.page.opp_list_v3.opp_list_v3 import (
	_add_contact_to_description,
	_resolve_call_contact,
	get_contact_full_names,
	get_customer_filter_meta_map,
	get_user_sales_person,
	search_customer_names_by_query,
)
 
DT = "Renewal List"

CONTACTS_DT = "Renewal Contacts"
 
# Activity doctypes — the same ones the opp-list / renewals pages use.

# Field names are looked up from each doctype's meta, first match wins.

ACT_SPEC = {

	"Call": {

		"doctype": "Call List",

		"title": ("subject", "call_subject", "title"),

		"date": ("start_date", "custom_date", "date", "call_date", "scheduled_time"),

		"text": ("description", "notes", "remarks", "call_summary"),

		"done": ("Held", "Completed", "Closed", "Done", "Answered"),

		"close_to": ("Held", "Completed", "Closed", "Done"),

	},

	"Appointment": {

		"doctype": "Appointment",

		"title": ("subject", "customer_name"),

		"date": ("scheduled_time",),

		"text": ("customer_details", "description", "notes"),

		"done": ("Closed", "Completed"),

		"close_to": ("Closed", "Completed"),

	},

	"Task": {

		"doctype": "Task",

		"title": ("subject",),

		"date": ("exp_end_date", "exp_start_date"),

		"text": ("description",),

		"done": ("Completed",),

		"close_to": ("Completed",),

	},

}

REF_DT_FIELDS = ("reference", "reference_doctype", "reference_type")

REF_NAME_FIELDS = ("reference_to", "reference_name", "reference_docname")
 
LIST_FIELDS = [

	"name", "customer_name", "product_name", "status", "start_date", "end_date",

	"renewal_owner", "total_amount", "total_quantity", "modified", "creation",

]

OPTION_FIELDS = {"name": "name", "customer_name": "customer_name", "renewal_owner": "renewal_owner"}
 
 
# ----------------------------------------------------------------- meta helpers
 
def _parse(value, default=None):

	if value is None or value == "":

		return default

	if isinstance(value, str):

		return json.loads(value)

	return value
 
 
def _first(doctype, candidates):

	if not frappe.db.exists("DocType", doctype):

		return None

	meta = frappe.get_meta(doctype)

	for f in candidates:

		if meta.has_field(f):

			return f

	return None
 
 
def _options(doctype, fieldname):

	df = frappe.get_meta(doctype).get_field(fieldname)

	if not df or not df.options:

		return []

	return [o for o in df.options.split("\n") if o.strip()]
 
 
def _cfg():

	"""Field names on Renewal List and its child tables, read once per request."""

	if getattr(frappe.local, "_rl_cfg", None):

		return frappe.local._rl_cfg

	meta = frappe.get_meta(DT)

	items_df = meta.get_field("items")

	item_dt = items_df.options if items_df else None

	contacts_df = next((d for d in meta.get_table_fields() if d.options == CONTACTS_DT), None)

	notes_df = next((d for d in meta.get_table_fields() if d.options == "CRM Note"), None)

	owner_df = meta.get_field("renewal_owner")
 
	cfg = frappe._dict(

		item_dt=item_dt,

		item_brand=_first(item_dt, ("item_brand", "brand")) if item_dt else None,

		item_invoice=_first(item_dt, ("invoice_no", "sales_invoice")) if item_dt else None,

		contacts_field=contacts_df.fieldname if contacts_df else None,

		notes_field=notes_df.fieldname if notes_df else None,

		source_field=_first(DT, ("source", "renewal_source", "custom_source")),

		opp_field=_first(DT, ("opportunity", "opportunity_id", "custom_opportunity")),

		competitor_field=_first(DT, ("competitor", "custom_competitor")),

		owner_doctype=(owner_df.options if owner_df and owner_df.fieldtype == "Link" else None),

		has_total_qty=meta.has_field("total_quantity"),

		has_total_amount=meta.has_field("total_amount"),

	)

	if cfg.contacts_field:

		cfg.ct_contact = _first(CONTACTS_DT, ("user_name", "contact"))

		cfg.ct_mobile = _first(CONTACTS_DT, ("mobile_no", "mobile"))

		cfg.ct_email = _first(CONTACTS_DT, ("email_id", "email"))

		cfg.ct_designation = _first(CONTACTS_DT, ("designation",))

		cfg.ct_poc = _first(CONTACTS_DT, ("poc", "is_poc"))

	frappe.local._rl_cfg = cfg

	return cfg
 
 
def _log(name, subject, content=""):

	"""Audit entry in the standard Activity Log doctype (same pattern as quote-list)."""

	try:

		frappe.get_doc({

			"doctype": "Activity Log",

			"subject": subject,

			"content": content,

			"reference_doctype": DT,

			"reference_name": name,

			"communication_date": now_datetime(),

			"user": frappe.session.user,

			"full_name": frappe.utils.get_fullname(frappe.session.user),

			"status": "Success",

		}).insert(ignore_permissions=True)

	except Exception:

		frappe.log_error(frappe.get_traceback(), "Renewal List: audit log failed")
 
 
SALES_RESTRICTED_RENEWAL_ROLES = {"Sales User", "Sales Manager", "Geetha - Sales Manager", "Pallavi - HR - Role"}


def _get_renewal_role_policy(user):
	"""Return Renewal List permission policy based on Role Permission Manager.

	Keeps strict Team / Hierarchy / Private restrictions for Sales User / Sales Manager accounts,
	while allowing other roles in Role Permission Manager (e.g. Accounts User, Arya - Accounts Manager,
	Renewal Manager, Renewal Support) to follow DocPerm / Custom DocPerm.
	"""
	if not user or user == "Guest":
		return "block", []

	roles = set(frappe.get_roles(user))
	if user == "Administrator" or "System Manager" in roles:
		return "bypass", []

	table = "Custom DocPerm" if frappe.db.exists("Custom DocPerm", {"parent": DT}) else "DocPerm"
	all_rows = frappe.get_all(
		table,
		filters={"parent": DT, "permlevel": 0, "read": 1},
		fields=["role", "if_owner", "read", "write", "create", "delete", "share", "print", "email", "export", "import", "report"],
		limit_page_length=0,
	)
	matched = [r for r in all_rows if r.role in roles]
	if not matched:
		return "block", []

	non_sales = [r for r in matched if r.role not in SALES_RESTRICTED_RENEWAL_ROLES]
	if non_sales:
		if any(not cint(r.if_owner) for r in non_sales):
			return "role_all", non_sales
		return "role_own", non_sales

	return "sales_restricted", matched


def _renewal_company_perm_sql(user, table_alias="`tabRenewal List`"):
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


def _user_allows_renewal_company(user, doc):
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


def _is_renewal_owner_or_assigned(doc, user):
	"""Return True if user owns or is assigned to the Renewal List record."""
	owner_user = _renewal_owner_user(doc)
	if user == owner_user or doc.owner == user:
		return True
	if doc.get("_assign"):
		try:
			assigns = frappe.parse_json(doc._assign or "[]")
			if isinstance(assigns, list) and user in assigns:
				return True
		except Exception:
			pass
	return False


def get_user_renewal_permission(user, table_alias="`tabRenewal List`"):
	"""
	Returns the permission filter SQL for the specified user on Renewal List.
	  - Administrator / System Manager: full access ("").
	  - Non-Sales roles with Renewal List Read permission (if_owner = 0): full access per Role Permission Manager.
	  - Non-Sales roles with Renewal List Read permission (if_owner = 1): restricted to own/assigned records.
	  - Sales User / Sales Manager: strictly enforces Own, Hierarchy (reports_to), Team, Global, and DocShare.
	  - Users with no Renewal List Read role: blocked ("1=0").
	"""
	if not user or user == "Administrator":
		return ""

	is_default_alias = table_alias == "`tabRenewal List`"
	cache_key = f"renewals_v3_perm_v2_{user}"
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

	mode, _role_rows = _get_renewal_role_policy(user)
	t = table_alias
	esc = frappe.db.escape

	if mode == "bypass":
		cond = ""
	elif mode == "block":
		cond = "1=0"
	elif mode == "role_all":
		cond = _renewal_company_perm_sql(user, t)
	elif mode == "role_own":
		from renewal_module import access
		cfg = _cfg()
		emp = access.employee_of(user)
		own_ro = emp if (cfg.owner_doctype == "Employee" and emp) else user
		user_json = "%" + frappe.as_json(user) + "%"
		cond = (
			f"({t}.owner = {esc(user)} OR ifnull({t}.renewal_owner, '') = {esc(own_ro)} "
			f"OR ifnull({t}._assign, '') like {esc(user_json)})"
		)
		comp_sql = _renewal_company_perm_sql(user, t)
		if comp_sql:
			cond += f" AND {comp_sql}"
	else:
		from renewal_module import access

		cfg = _cfg()
		emp = access.employee_of(user)
		own_ro = emp if (cfg.owner_doctype == "Employee" and emp) else user

		user_json = "%" + frappe.as_json(user) + "%"
		ors = [
			f"{t}.owner = {esc(user)}",
			f"ifnull({t}.renewal_owner, '') = {esc(own_ro)}",
			f"ifnull({t}._assign, '') like {esc(user_json)}",
		]

		# 2. Subordinates in employee hierarchy
		below_users = []
		below_emps = []
		if emp:
			out_u, out_e, lvl, n = [], [], [emp], 0
			while lvl and n < 30:
				rows = frappe.get_all(
					"Employee",
					filters={"reports_to": ["in", lvl]},
					fields=["name", "user_id"],
					limit_page_length=0,
				)
				out_e += [r.name for r in rows if r.name]
				out_u += [r.user_id for r in rows if r.user_id]
				lvl = [r.name for r in rows]
				n += 1
			below_users = out_u
			below_emps = out_e

		if below_users:
			below_u_sql = ", ".join(esc(u) for u in below_users)
			ors.append(f"{t}.owner in ({below_u_sql})")
			if cfg.owner_doctype != "Employee":
				ors.append(f"ifnull({t}.renewal_owner, '') in ({below_u_sql})")
		if below_emps and cfg.owner_doctype == "Employee":
			below_e_sql = ", ".join(esc(e) for e in below_emps)
			ors.append(f"ifnull({t}.renewal_owner, '') in ({below_e_sql})")

		# 3. Team visibility (if siq_visibility field exists)
		vf = access.visibility_field(DT)
		tf = access.teams_field(DT)
		if vf:
			teams = list(access.user_teams(user, emp).keys())
			if teams and tf:
				teams_sql = ", ".join(esc(x) for x in teams)
				ors.append(
					f"(ifnull({t}.`{vf}`, 'Private') = 'Team' and exists ("
					f"select 1 from `tabSaleIQ Record Team` srt where srt.parent = {t}.name"
					f" and srt.parenttype = 'Renewal List' and srt.team in ({teams_sql})))"
				)

			# 4. Global visibility (when role allows Renewal List)
			level, _ticks, _roles = access.role_access(user, DT)
			if level != "None":
				ors.append(f"ifnull({t}.`{vf}`, 'Private') = 'Global'")

		# 5. Explicit shares (DocShare)
		ors.append(
			f"{t}.name in (select ds.share_name from `tabDocShare` ds "
			f"where ds.share_doctype = 'Renewal List' and ds.`read` = 1 "
			f"and (ds.user = {esc(user)} or ds.everyone = 1))"
		)

		cond = "(" + " OR ".join(ors) + ")"

		comp_sql = _renewal_company_perm_sql(user, t)
		if comp_sql:
			cond += f" AND {comp_sql}"

	if is_default_alias:
		try:
			frappe.cache().set_value(cache_key, cond, expires_in_sec=180)
		except Exception:
			pass
		setattr(frappe.local, cache_key, cond)
	return cond


def _renewal_get_list(**kwargs):
	"""Execute a Renewal List query enforcing Team & Access permissions instead of if_owner-only filtering."""
	from frappe.model.db_query import DatabaseQuery

	class _RenewalListQuery(DatabaseQuery):
		def build_match_conditions(self, as_condition=True):
			if not as_condition:
				return []
			return get_user_renewal_permission(self.user) or ""

	return _RenewalListQuery(DT, user=frappe.session.user).execute(**kwargs)


def _renewal_owner_user(doc):
	"""Resolve the User ID of the renewal's owner (renewal_owner or doc.owner)."""
	cfg = _cfg()
	ro = doc.get("renewal_owner") or ""
	if ro:
		if cfg.owner_doctype == "Employee":
			uid = frappe.db.get_value("Employee", ro, "user_id")
			if uid:
				return uid
		else:
			return ro
	return doc.owner or ""


def has_renewal_permission(doc, ptype="read", user=None, visited=None):
	if not doc:
		return False
	if isinstance(doc, (str, int)):
		doc = frappe.get_doc(DT, doc)

	if visited is None:
		visited = set()
	key = (DT, doc.name, ptype)
	if key in visited:
		return False
	visited.add(key)

	user = user or frappe.session.user
	if not user or user == "Guest":
		return False

	mode, role_rows = _get_renewal_role_policy(user)
	if mode == "bypass":
		return True
	if mode == "block":
		return False

	if not _user_allows_renewal_company(user, doc):
		return False

	ptype = (ptype or "read").lower()
	ptype_col = ptype if ptype in ("read", "write", "create", "delete", "share", "print", "email", "export", "import", "report") else "read"
	is_owner = _is_renewal_owner_or_assigned(doc, user)

	if mode in ("role_all", "role_own"):
		if any(cint(r.get(ptype_col)) and (not cint(r.if_owner) or is_owner) for r in role_rows):
			return True
		if not (SALES_RESTRICTED_RENEWAL_ROLES & set(frappe.get_roles(user))):
			share_field = ptype if ptype in ("read", "write", "share") else "read"
			if frappe.db.exists("DocShare", {"share_doctype": DT, "share_name": doc.name, "user": user, share_field: 1}):
				return True
			if share_field == "read" and frappe.db.exists("DocShare", {"share_doctype": DT, "share_name": doc.name, "everyone": 1, "read": 1}):
				return True
			return False

	# Sales User / Sales Manager strict visibility rules
	if is_owner:
		return True

	from renewal_module import access

	# 2. Employee reporting hierarchy (managers above owner)
	owner_user = _renewal_owner_user(doc)
	emp = access.employee_of(user)
	owner_emp = access.employee_of(owner_user)
	if emp and owner_emp and emp in access.boss_chain(owner_emp):
		return True

	# 3. Team visibility
	vf = access.visibility_field(DT)
	vis = ((doc.get(vf) if vf else None) or "Private").strip()
	if vis == "Team":
		tf = access.teams_field(DT)
		team_rows = frappe.get_all(
			"SaleIQ Record Team",
			filters={"parenttype": DT, "parent": doc.name, "parentfield": tf or "siq_teams"},
			fields=["team", "read", "write", "share"],
		)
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

	# 4. Global visibility
	if vis == "Global" and ptype in ("read", "print", "email", "report"):
		level, _ticks, _roles = access.role_access(user, DT)
		if level != "None":
			return True

	# 5. Explicit DocShare
	share_field = ptype if ptype in ("read", "write", "share") else "read"
	if frappe.db.exists("DocShare", {"share_doctype": DT, "share_name": doc.name, "user": user, share_field: 1}):
		return True
	if share_field == "read" and frappe.db.exists("DocShare", {"share_doctype": DT, "share_name": doc.name, "everyone": 1, "read": 1}):
		return True

	return False


def _get_renewal(name, ptype="read"):
	doc = frappe.get_doc(DT, name)
	if not has_renewal_permission(doc, ptype):
		frappe.throw(_("Not permitted to {0} Renewal {1}").format(ptype, name), frappe.PermissionError)
	return doc
 
 
def _owner_labels(values):

	cfg = _cfg()

	values = [v for v in set(values) if v]

	if not values:

		return {}

	if cfg.owner_doctype == "User":

		return {u.name: (u.full_name or u.name) for u in frappe.get_all("User", filters={"name": ["in", values]}, fields=["name", "full_name"])}

	if cfg.owner_doctype == "Employee":

		return {e.name: e.employee_name for e in frappe.get_all("Employee", filters={"name": ["in", values]}, fields=["name", "employee_name"])}

	return {v: v for v in values}
 
 
# ----------------------------------------------------------------- filters
 
def _card_filters(key):

	today = nowdate()

	first, last = str(get_first_day(today)), str(get_last_day(today))

	m_from, m_to = f"{first} 00:00:00", f"{last} 23:59:59"

	return {

		"due": [["status", "=", "Active"], ["end_date", "between", [first, last]]],

		"overdue": [["end_date", "<", today], ["status", "not in", ["Renewed", "Lost"]]],

		"renewed": [["status", "=", "Renewed"], ["modified", "between", [m_from, m_to]]],

		"lost": [["status", "=", "Lost"], ["modified", "between", [m_from, m_to]]],

	}.get(key, [])
 
 
def _build_filters(f):

	cfg = _cfg()

	conds = []

	if f.get("ids"):

		conds.append(["name", "in", f["ids"]])

	if f.get("customers"):

		conds.append(["customer_name", "in", f["customers"]])

	if f.get("owners"):

		conds.append(["renewal_owner", "in", f["owners"]])

	if f.get("status"):

		conds.append(["status", "=", f["status"]])

	if f.get("brand") and cfg.item_dt and cfg.item_brand:

		conds.append([cfg.item_dt, cfg.item_brand, "=", f["brand"]])

	if f.get("source") and cfg.source_field:

		conds.append([cfg.source_field, "=", f["source"]])

	if f.get("end_from"):

		conds.append(["end_date", ">=", f["end_from"]])

	if f.get("end_to"):

		conds.append(["end_date", "<=", f["end_to"]])

	if f.get("card"):

		conds.extend(_card_filters(f["card"]))

	if f.get("adv"):

		for row in f.get("adv") or []:

			if not isinstance(row, (list, tuple)) or len(row) < 3:

				continue

			if len(row) >= 4:

				dt, fn, op, val = row[0] or DT, row[1], row[2], row[3]

			else:

				dt, fn, op, val = DT, row[0], row[1], row[2]

			op_lower = str(op or "").strip().lower()

			if op_lower in ("in", "not in") and isinstance(val, str):

				val = [x.strip() for x in val.split(",") if x.strip()]

			elif op_lower in ("like", "not like") and isinstance(val, str):

				if not val.startswith("%") and not val.endswith("%"):

					val = f"%{val}%"

			elif op_lower == "between":

				if isinstance(val, str):

					val = [x.strip() for x in val.split(",") if x.strip()]

				if not isinstance(val, (list, tuple)) or len(val) < 2:

					continue

			elif op_lower == "is":

				val = str(val or "set").strip().lower()

			conds.append([dt, fn, op, val])

	return conds
 
 
def _count(filters):

	return len(_renewal_get_list(filters=filters, pluck="name", distinct=True, limit_page_length=0))
 
 
def _stats():

	return {k: _count(_card_filters(k)) for k in ("due", "overdue", "renewed", "lost")}
 
 
# ----------------------------------------------------------------- list
 
@frappe.whitelist()

def get_form_meta():

	cfg = _cfg()

	return {

		"statuses": _options(DT, "status") or ["Draft", "Active", "New Opp", "Cofed", "Renewed", "Lost"],

		"brands": frappe.get_all("Brand", pluck="name", order_by="name asc", limit_page_length=500),

		"has_source": bool(cfg.source_field),

		"sources": _options(DT, cfg.source_field) if cfg.source_field else [],

		"has_competitor": bool(cfg.competitor_field),

		"has_contacts": bool(cfg.contacts_field),

		"owner_doctype": cfg.owner_doctype or "User",

	}
 
 
@frappe.whitelist()

def get_list_data(filters=None, start=0, page_length=20):

	cfg = _cfg()

	conds = _build_filters(_parse(filters, {}) or {})
 
	rows = _renewal_get_list(

		fields=LIST_FIELDS + ([cfg.source_field] if cfg.source_field else []),

		filters=conds,

		group_by=f"`tab{DT}`.`name`",

		order_by=f"`tab{DT}`.`modified` desc, `tab{DT}`.`creation` desc",

		start=cint(start),

		page_length=cint(page_length) or 20,

	)

	total = _count(conds)
 
	# first item line per renewal (code + brand) for the Product column

	names = [r.name for r in rows]

	if names and cfg.item_dt:

		item_fields = ["parent", "item_code", "item_name"]

		if cfg.item_brand:

			item_fields.append(f"{cfg.item_brand} as brand")

		if cfg.item_invoice:

			item_fields.append(f"{cfg.item_invoice} as invoice_no")

		first_item = {}

		for it in frappe.get_all(cfg.item_dt, filters={"parent": ["in", names], "parenttype": DT},

				fields=item_fields, order_by="idx asc"):

			first_item.setdefault(it.parent, it)

		for r in rows:

			it = first_item.get(r.name) or {}

			r["item_code"] = it.get("item_code")

			r["brand"] = it.get("brand")

			r["source"] = _source_label(r.get(cfg.source_field) if cfg.source_field else None, it.get("invoice_no"), None)
 
	owners = _owner_labels([r.renewal_owner for r in rows])

	for r in rows:

		r["owner_name"] = owners.get(r.renewal_owner, r.renewal_owner)
 
	out = {"rows": rows, "total": total}

	if cint(start) == 0:

		out["stats"] = _stats()

	return out
 
 
@frappe.whitelist()

def get_filter_options(key, txt="", selected=None):

	field = OPTION_FIELDS.get(key)

	if not field:

		frappe.throw(_("Invalid filter"))

	cfg = _cfg()

	txt = (txt or "").strip()
 
	filters = [[field, "is", "set"]]

	or_filters = None

	if txt:

		or_filters = [[field, "like", f"%{txt}%"]]

		if field == "renewal_owner" and cfg.owner_doctype == "User":

			users = frappe.get_all("User", filters={"full_name": ["like", f"%{txt}%"]}, pluck="name", limit_page_length=20)

			if users:

				or_filters.append([field, "in", users])

		elif field == "customer_name":

			matching_custs = search_customer_names_by_query(txt, limit=50)

			if matching_custs:

				or_filters.append([field, "in", matching_custs])

	values = _renewal_get_list(

		fields=[field], filters=filters, or_filters=or_filters, distinct=True,

		order_by=f"{field} {'desc' if field == 'name' else 'asc'}", limit_page_length=50, pluck=field,

	)

	values = list(dict.fromkeys((_parse(selected, []) or []) + values))

	if field == "customer_name":

		cust_meta = get_customer_filter_meta_map([v for v in values if v])

		out = []

		for v in values:

			if not v:

				continue

			info = cust_meta.get(str(v), {})

			out.append({

				"value": v,

				"label": info.get("customer_name") or v,

				"sub": info.get("sub") or "",

				"am": info.get("am") or "",

				"territory": info.get("territory") or "",

			})

		return out

	labels = _owner_labels(values) if field == "renewal_owner" else {}

	return [{"value": v, "label": labels.get(v, v)} for v in values if v]
 
 
# ----------------------------------------------------------------- detail
 
def _source_label(source_value, invoice_no, opportunity):

	if source_value:

		return source_value

	if invoice_no:

		return "Sales Invoice"

	if opportunity:

		return "Lost Opportunity"

	return "Manual"
 
 
def _call_sales_person(doc):
	"""Sales Person for a call logged on this renewal: the user's own, else the renewal's."""
	sp = get_user_sales_person(frappe.session.user)
	if not sp and doc.get("sales_user") and frappe.db.exists("Sales Person", doc.get("sales_user")):
		sp = doc.get("sales_user")
	if not sp and doc.get("renewal_owner"):
		sp = get_user_sales_person(doc.get("renewal_owner"))
	return sp or ""


def _view(doc):

	cfg = _cfg()

	items = []
	for r in doc.get("items") or []:
		items.append({
			"name": r.name,
			"item_code": r.get("item_code"),
			"item_name": r.get("item_name"),
			"description": r.get("description") or "",
			"brand": r.get(cfg.item_brand) if cfg.item_brand else None,
			"invoice_no": r.get(cfg.item_invoice) if cfg.item_invoice else None,
			"qty": flt(r.get("qty")),
			"rate": flt(r.get("rate")),
			"amount": flt(r.get("amount")) or flt(r.get("qty")) * flt(r.get("rate")),
			"start_date": r.get("start_date") or doc.start_date,
			"end_date": r.get("end_date") or doc.end_date,
		})

	item = items[0] if items else {}
 
	contacts = []

	if cfg.contacts_field:

		for c in doc.get(cfg.contacts_field) or []:

			contact = c.get(cfg.ct_contact) if cfg.ct_contact else None

			contacts.append({

				"contact": contact,

				"full_name": (frappe.db.get_value("Contact", contact, "full_name") if contact else None) or contact or "",

				"designation": c.get(cfg.ct_designation) if cfg.ct_designation else "",

				"mobile_no": c.get(cfg.ct_mobile) if cfg.ct_mobile else "",

				"email_id": c.get(cfg.ct_email) if cfg.ct_email else "",

				"poc": cint(c.get(cfg.ct_poc)) if cfg.ct_poc else 0,

			})

		if contacts and not any(c["poc"] for c in contacts):

			contacts[0]["poc"] = 1
 
	opportunity = doc.get(cfg.opp_field) if cfg.opp_field else None

	source = _source_label(doc.get(cfg.source_field) if cfg.source_field else None, item.get("invoice_no"), opportunity)

	reference = None

	if source == "Sales Invoice" and item.get("invoice_no"):

		reference = {"doctype": "Sales Invoice", "name": item["invoice_no"]}

	elif source == "Lost Opportunity" and opportunity:

		reference = {"doctype": "Opportunity", "name": opportunity}

	from renewal_module import access
	vf = access.visibility_field(DT)
	tf = access.teams_field(DT)
	siq_visibility = (doc.get(vf) if vf else None) or "Private"
	siq_teams = []
	if tf:
		siq_teams = frappe.get_all(
			"SaleIQ Record Team",
			filters={"parenttype": DT, "parent": doc.name, "parentfield": tf},
			fields=["team", "read", "write", "share"],
			order_by="idx asc",
		)
	owner_user = _renewal_owner_user(doc)

	return {

		"name": doc.name,

		"product_name": doc.get("product_name") or item.get("item_name") or doc.name,

		"customer_name": doc.get("customer_name"),

		"status": doc.get("status"),

		"start_date": doc.get("start_date"),

		"end_date": doc.get("end_date"),

		"owner": doc.owner,

		"owner_user": owner_user,

		"call_sales_person": _call_sales_person(doc),

		"renewal_owner": doc.get("renewal_owner"),

		"owner_name": _owner_labels([doc.get("renewal_owner")]).get(doc.get("renewal_owner"), doc.get("renewal_owner")) or _uname(owner_user),

		"total_quantity": flt(doc.get("total_quantity")) or item.get("qty", 0),

		"total_amount": flt(doc.get("total_amount")) or item.get("amount", 0),

		"item": item,

		"items": items,

		"contacts": contacts,

		"source": source,

		"opportunity": opportunity,

		"reference": reference,

		"competitor": doc.get(cfg.competitor_field) if cfg.competitor_field else None,

		"docstatus": doc.docstatus,

		"siq_visibility": siq_visibility,

		"siq_teams": siq_teams,

	}
 
 
@frappe.whitelist()

def get_doc_detail(name):

	doc = _get_renewal(name)

	return {

		"view": _view(doc),

		"can_write": has_renewal_permission(doc, "write"),

		"can_share": has_renewal_permission(doc, "share"),

		"activity": _get_activity(name),

		"connections": _get_connections(doc),

	}
 
 
def _ref_filters(doctype, name):

	dtf = _first(doctype, REF_DT_FIELDS)

	nf = _first(doctype, REF_NAME_FIELDS)

	if not nf:

		return None, None, None

	f = {nf: name}

	if dtf:

		f[dtf] = DT

	return f, dtf, nf
 
 
def _get_activity(name):

	feed = []

	for kind, spec in ACT_SPEC.items():

		dt = spec["doctype"]

		if not frappe.db.exists("DocType", dt):

			continue

		filters, _dtf, _nf = _ref_filters(dt, name)

		if not filters:

			continue

		title_f = _first(dt, spec["title"])

		date_f = _first(dt, spec["date"])

		text_f = _first(dt, spec["text"])

		meta_dt = frappe.get_meta(dt)
		has_status = meta_dt.has_field("status")

		extra_candidates = {
			"Call": ("direction", "name1", "contact", "start_date", "start_timing"),
			"Appointment": ("customer_name", "customer_phone_number", "customer_email"),
			"Task": ("priority",),
		}.get(kind, ())
		fields = list(dict.fromkeys(
			["name", "owner", "creation"]
			+ [f for f in (title_f, date_f, text_f) if f]
			+ [f for f in extra_candidates if meta_dt.has_field(f)]
		))

		if has_status:

			fields.append("status")

			filters["status"] = ["!=", "Cancelled"]

		try:

			rows = frappe.get_list(dt, filters=filters, fields=fields, order_by="creation desc", limit_page_length=100)

		except frappe.PermissionError:

			continue

		contact_names = get_contact_full_names(r.get("contact") for r in rows) if kind == "Call" else {}

		for r in rows:

			status = r.get("status")
			when_val = r.get(date_f) if date_f else r.creation
			if kind == "Call" and r.get("start_date"):
				when_val = f"{r.get('start_date')} {r.get('start_timing')}" if r.get("start_timing") else r.get("start_date")

			chips = []
			if kind == "Call":
				chips = [x for x in (contact_names.get(r.get("contact")) or r.get("name1"), r.get("direction"), status) if x]
			elif kind == "Appointment":
				chips = [x for x in (r.get("customer_name"), r.get("customer_phone_number"), r.get("customer_email")) if x]
			elif kind == "Task":
				chips = [x for x in (f"{r.get('priority')} priority" if r.get("priority") else "", status) if x]

			feed.append({

				"kind": kind, "id": r.name, "type": kind,

				"title": strip_html(str(r.get(title_f) or "")) if title_f else r.name,

				"text": strip_html(str(r.get(text_f) or ""))[:300] if text_f else "",

				"by": r.owner,
				"who": frappe.utils.get_fullname(r.owner),

				"when": when_val,
				"chips": chips,
				"status_raw": status or "",

				"status": "Completed" if (not has_status or status in spec["done"]) else "Scheduled",

			})
 
	# Notes: CRM Note child rows if the doctype has them, otherwise Info comments with subject "Note"

	cfg = _cfg()

	if cfg.notes_field:

		for n in frappe.get_all("CRM Note", filters={"parent": name, "parenttype": DT, "parentfield": cfg.notes_field},

				fields=["name", "note", "added_by", "added_on", "creation"], order_by="creation desc"):

			feed.append({"kind": "Note", "id": n.name, "type": "Note", "title": "Note",

				"text": strip_html(n.note or "")[:300], "by": n.added_by, "who": frappe.utils.get_fullname(n.added_by),

				"when": n.added_on or n.creation, "chips": [], "status": "Completed"})

	else:

		for n in frappe.get_all("Comment", filters={"reference_doctype": DT, "reference_name": name,

				"comment_type": "Info", "subject": "Note"}, fields=["name", "content", "owner", "creation"], order_by="creation desc"):

			feed.append({"kind": "Note", "id": n.name, "type": "Note", "title": "Note",

				"text": strip_html(n.content or "")[:300], "by": n.owner, "who": frappe.utils.get_fullname(n.owner),

				"when": n.creation, "chips": [], "status": "Completed"})
 
	feed.sort(key=lambda x: str(x.get("when") or ""), reverse=True)
 
	comments = [

		{"id": c.name, "by": c.owner, "who": frappe.utils.get_fullname(c.owner), "content": c.content, "when": c.creation}

		for c in frappe.get_all("Comment", filters={"reference_doctype": DT, "reference_name": name, "comment_type": "Comment"},

			fields=["name", "content", "owner", "creation"], order_by="creation desc")

	]
 
	files = frappe.get_all("File", filters={"attached_to_doctype": DT, "attached_to_name": name},

		fields=["name", "file_name", "file_url", "file_size", "owner", "creation"], order_by="creation desc")

	for f in files:

		f["who"] = frappe.utils.get_fullname(f.owner)
 
	audit = [

		{"who": frappe.utils.get_fullname(a.owner), "text": a.subject, "detail": a.content or "", "when": a.creation}

		for a in frappe.get_all("Activity Log", filters={"reference_doctype": DT, "reference_name": name},

			fields=["subject", "content", "owner", "creation"], order_by="creation desc", limit_page_length=100)

	]

	for v in frappe.get_all("Version", filters={"ref_doctype": DT, "docname": name},

			fields=["data", "owner", "creation"], order_by="creation desc", limit_page_length=50):

		try:

			data = json.loads(v.data or "{}")

		except Exception:

			continue

		changes = [f"{c[0]}: {c[1] or '—'} → {c[2] or '—'}" for c in data.get("changed", [])]

		if data.get("added") or data.get("removed") or data.get("row_changed"):

			changes.append("Child table changed")

		if changes:

			audit.append({"who": frappe.utils.get_fullname(v.owner), "text": "Fields updated", "detail": "; ".join(changes), "when": v.creation})

	audit.sort(key=lambda x: str(x.get("when") or ""), reverse=True)
 
	return {"feed": feed, "comments": comments, "files": files, "audit": audit}
 
 
def _get_connections(doc):

	cfg = _cfg()

	out = []
 
	def add(label, doctype, names):

		names = [n for n in dict.fromkeys(names) if n]

		out.append({"label": label, "doctype": doctype, "names": names, "count": len(names)})
 
	invoices = [r.get(cfg.item_invoice) for r in doc.get("items") or []] if cfg.item_invoice else []

	add("Sales Invoice", "Sales Invoice", invoices)
 
	if cfg.opp_field:

		add("Source Opportunity", "Opportunity", [doc.get(cfg.opp_field)])
 
	# Opportunities raised to renew this record (Opportunity Item.custom_renewal_id)

	if _first("Opportunity Item", ("custom_renewal_id",)):

		add("Renewal Opportunities", "Opportunity",

			frappe.get_all("Opportunity Item", filters={"custom_renewal_id": doc.name}, pluck="parent"))

	return out
 
 
# ----------------------------------------------------------------- actions
 
@frappe.whitelist()

def set_status(name, status):

	doc = _get_renewal(name, "write")

	statuses = _options(DT, "status")

	if statuses and status not in statuses:

		frappe.throw(_("Invalid status {0}").format(status))

	old = doc.status

	if old == status:

		return status

	if doc.docstatus == 1:

		doc.db_set("status", status)

	else:

		doc.status = status

		doc.save()

	_log(name, "Status changed", f"{old or '—'} → {status}")

	return status


HEADER_FIELDS = (
	"product_name", "customer_name", "renewal_owner",
	"start_date", "end_date", "status",
	"source", "competitor", "opportunity",
)


@frappe.whitelist()
def update_renewal_field(name, fieldname, value):
	doc = _get_renewal(name, "write")
	if doc.docstatus != 0:
		frappe.throw(_("{0} is submitted and cannot be edited").format(name))
	if fieldname not in HEADER_FIELDS:
		frappe.throw(_("Field {0} cannot be edited").format(fieldname))

	cfg = _cfg()
	value = (value or "").strip() if isinstance(value, str) else value

	if fieldname == "customer_name":
		if not value:
			frappe.throw(_("Customer is required"))
		if not frappe.db.exists("Customer", value):
			frappe.throw(_("Customer {0} not found").format(value))
		old_val = doc.get("customer_name")
		doc.customer_name = value
	elif fieldname == "product_name":
		if not value:
			frappe.throw(_("Product Name is required"))
		old_val = doc.get("product_name")
		doc.product_name = value
	elif fieldname == "renewal_owner":
		if value and cfg.owner_doctype and not frappe.db.exists(cfg.owner_doctype, value):
			frappe.throw(_("{0} {1} not found").format(cfg.owner_doctype, value))
		old_val = doc.get("renewal_owner")
		doc.renewal_owner = value or None
	elif fieldname == "status":
		statuses = _options(DT, "status")
		if statuses and value not in statuses:
			frappe.throw(_("Invalid status {0}").format(value))
		old_val = doc.get("status")
		doc.status = value
	elif fieldname in ("start_date", "end_date"):
		if not value:
			frappe.throw(_("Date cannot be empty"))
		old_val = doc.get(fieldname)
		doc.set(fieldname, value)
		if doc.start_date and doc.end_date and getdate(doc.end_date) <= getdate(doc.start_date):
			frappe.throw(_("End Date must be after Start Date"))
		if cfg.item_dt and doc.get("items") and len(doc.items) == 1:
			item_meta = frappe.get_meta(cfg.item_dt)
			if item_meta.has_field(fieldname):
				doc.items[0].set(fieldname, value)
	elif fieldname == "source":
		if not cfg.source_field:
			frappe.throw(_("Source field is not configured on Renewal List"))
		old_val = doc.get(cfg.source_field)
		doc.set(cfg.source_field, value)
	elif fieldname == "competitor":
		if not cfg.competitor_field:
			frappe.throw(_("Competitor field is not configured on Renewal List"))
		old_val = doc.get(cfg.competitor_field)
		doc.set(cfg.competitor_field, value)
	elif fieldname == "opportunity":
		if not cfg.opp_field:
			frappe.throw(_("Opportunity field is not configured on Renewal List"))
		old_val = doc.get(cfg.opp_field)
		doc.set(cfg.opp_field, value or None)

	doc.flags.ignore_permissions = True
	doc.flags.ignore_links = True
	doc.save()
	_log(doc.name, "Field updated", f"{fieldname}: {old_val or '—'} → {value or '—'}")
	return get_doc_detail(name)


@frappe.whitelist()
def save_renewal_items(name, items):
	items = _parse(items, [])
	doc = _get_renewal(name, "write")
	if doc.docstatus != 0:
		frappe.throw(_("{0} is submitted and cannot be edited").format(name))

	cfg = _cfg()
	if not cfg.item_dt:
		frappe.throw(_("Items table is not configured"))

	existing_by_name = {it.name: it.as_dict() for it in (doc.get("items") or []) if getattr(it, "name", None)}
	existing_list = [it.as_dict() for it in (doc.get("items") or [])]
	item_meta = frappe.get_meta(cfg.item_dt)

	doc.set("items", [])
	for idx, i in enumerate(items):
		item_code = (i.get("item_code") or "").strip()
		if not item_code:
			continue
		if not frappe.db.exists("Item", item_code):
			frappe.throw(_("Item {0} not found").format(item_code))

		orig = existing_by_name.get(i.get("name"))
		if not orig and idx < len(existing_list):
			orig = existing_list[idx]

		item_master = frappe.db.get_value(
			"Item", item_code, ["item_name", "description", "stock_uom", "brand"], as_dict=True
		) or {}

		qty = flt(i.get("qty") or 1)
		rate = flt(i.get("rate") or 0)
		amount = qty * rate
		s_date = i.get("start_date") or doc.start_date
		e_date = i.get("end_date") or doc.end_date
		if s_date and e_date and getdate(e_date) <= getdate(s_date):
			frappe.throw(_("Item End Date must be after Start Date"))

		row_data = {
			"item_code": item_code,
			"item_name": (i.get("item_name") or "").strip() or item_master.get("item_name") or item_code,
			"description": i.get("description") if "description" in i else ((orig and orig.get("description")) or item_master.get("description") or item_master.get("item_name") or item_code),
			"qty": qty,
			"rate": rate,
			"amount": amount,
			"uom": (orig and orig.get("uom")) or item_master.get("stock_uom"),
			"stock_uom": (orig and orig.get("stock_uom")) or item_master.get("stock_uom"),
			"conversion_factor": 1,
			"stock_qty": qty,
			"start_date": s_date,
			"end_date": e_date,
		}
		if cfg.item_brand:
			row_data[cfg.item_brand] = i.get("brand") if i.get("brand") is not None else ((orig and orig.get(cfg.item_brand)) or item_master.get("brand"))
		if cfg.item_invoice:
			row_data[cfg.item_invoice] = i.get("invoice_no") if "invoice_no" in i else (orig and orig.get(cfg.item_invoice))

		if orig:
			for k, v in orig.items():
				if k not in row_data and k not in ("name", "idx", "creation", "modified", "modified_by", "owner", "docstatus", "parent", "parentfield", "parenttype"):
					if v is not None:
						row_data[k] = v

		filtered = {k: v for k, v in row_data.items() if item_meta.has_field(k)}
		doc.append("items", filtered)

	if cfg.has_total_qty:
		doc.total_quantity = sum(flt(r.qty) for r in doc.items)
	if cfg.has_total_amount:
		doc.total_amount = sum(flt(r.get("amount")) or flt(r.qty) * flt(r.get("rate")) for r in doc.items)

	doc.flags.ignore_permissions = True
	doc.flags.ignore_links = True
	doc.save()
	_log(doc.name, "Items updated", f"Total items: {len(doc.items)}, Amount: {doc.total_amount}")
	return get_doc_detail(name)
 
 
@frappe.whitelist()

def add_activity(name, activity_type, subject, description=None, date=None):

	doc = _get_renewal(name)

	subject = (subject or "").strip()

	if not subject:

		frappe.throw(_("Subject is required"))
 
	if activity_type == "Note":

		cfg = _cfg()

		text = subject + (f"<br>{description}" if description else "")

		if cfg.notes_field:

			full = frappe.get_doc(DT, name)

			full.append(cfg.notes_field, {"note": text, "added_by": frappe.session.user, "added_on": now_datetime()})

			full.save()

		else:

			frappe.get_doc({"doctype": "Comment", "comment_type": "Info", "subject": "Note", "content": text,

				"reference_doctype": DT, "reference_name": name}).insert(ignore_permissions=True)

	else:

		spec = ACT_SPEC.get(activity_type)

		if not spec:

			frappe.throw(_("Unknown activity type {0}").format(activity_type))

		dt = spec["doctype"]

		filters, dtf, nf = _ref_filters(dt, name)

		if not nf:

			frappe.throw(_("{0} has no reference field to link it to this renewal").format(dt))

		meta = frappe.get_meta(dt)

		act = frappe.new_doc(dt)

		act.set(nf, name)

		if dtf:

			act.set(dtf, DT)

		title_f, date_f, text_f = _first(dt, spec["title"]), _first(dt, spec["date"]), _first(dt, spec["text"])

		if title_f:

			act.set(title_f, subject)

		if text_f and description:

			act.set(text_f, description)

		if date_f:

			act.set(date_f, date or (nowdate() if meta.get_field(date_f).fieldtype == "Date" else now_datetime()))
 
		if activity_type == "Call" and meta.has_field("status"):

			opts = _options(dt, "status")

			done = next((s for s in spec["close_to"] if s in opts), None)

			if done:

				act.status = done  # a logged call has already happened

		if activity_type == "Appointment":

			_fill_appointment(act, meta, doc)

		if activity_type == "Task" and meta.has_field("status"):

			act.status = "Open"

		act.insert()
 
	_log(name, f"{activity_type} added", subject)

	return _get_activity(name)
 
 
def _fill_appointment(act, meta, renewal):

	cfg = _cfg()

	customer = renewal.get("customer_name")

	poc = None

	if cfg.contacts_field:

		rows = renewal.get(cfg.contacts_field) or []

		poc = next((r for r in rows if cfg.ct_poc and cint(r.get(cfg.ct_poc))), rows[0] if rows else None)

	values = {

		"customer_name": customer,

		"customer_email": (poc.get(cfg.ct_email) if poc and cfg.ct_email else None) or frappe.db.get_value("User", frappe.session.user, "email"),

		"customer_phone_number": poc.get(cfg.ct_mobile) if poc and cfg.ct_mobile else None,

		"appointment_with": "Customer",

		"party": customer,

		"status": "Open",

	}

	for f, v in values.items():

		if v and meta.has_field(f) and not act.get(f):

			act.set(f, v)
 
 
@frappe.whitelist()

def complete_activity(name, activity_type, activity_id):

	_get_renewal(name)

	spec = ACT_SPEC.get(activity_type)

	if not spec:

		frappe.throw(_("This activity cannot be completed"))

	dt = spec["doctype"]

	opts = _options(dt, "status")

	target = next((s for s in spec["close_to"] if s in opts), None)

	if not target:

		frappe.throw(_("{0} has no completed status").format(dt))

	act = frappe.get_doc(dt, activity_id)

	act.status = target

	act.save()

	_log(name, f"{activity_type} completed", act.name)

	return _get_activity(name)


@frappe.whitelist()
def toggle_task_status(name, task_id):
	_get_renewal(name)
	tk = frappe.get_doc("Task", task_id)
	new_status = "Open" if tk.status in ("Completed", "Closed") else "Completed"
	tk.status = new_status
	tk.flags.ignore_permissions = True
	tk.save()
	_log(name, f"Task marked {new_status}", tk.subject or tk.name)
	return _get_activity(name)


@frappe.whitelist()
def save_renewal_activity(name, activity_type, payload):
	doc = _get_renewal(name)
	data = _parse(payload, {})
	doc_id = data.get("doc_id")
	text = (data.get("text") or "").strip()
	if not text:
		frappe.throw(_("Subject / Note text is required"))

	if activity_type == "Note":
		cfg = _cfg()
		if doc_id:
			if cfg.notes_field:
				frappe.db.set_value("CRM Note", doc_id, "note", text)
			else:
				frappe.db.set_value("Comment", doc_id, "content", text)
		else:
			if cfg.notes_field:
				full = frappe.get_doc(DT, name)
				full.append(cfg.notes_field, {"note": text, "added_by": frappe.session.user, "added_on": now_datetime()})
				full.flags.ignore_permissions = True
				full.flags.ignore_links = True
				full.save()
			else:
				frappe.get_doc({
					"doctype": "Comment",
					"comment_type": "Info",
					"subject": "Note",
					"content": text,
					"reference_doctype": DT,
					"reference_name": name,
				}).insert(ignore_permissions=True)
		_log(name, "Note updated" if doc_id else "Note added", text[:80])
		return _get_activity(name)

	spec = ACT_SPEC.get(activity_type)
	if not spec:
		frappe.throw(_("Unknown activity type {0}").format(activity_type))

	dt = spec["doctype"]
	meta = frappe.get_meta(dt)
	filters, dtf, nf = _ref_filters(dt, name)
	if not nf and not doc_id:
		frappe.throw(_("{0} has no reference field to link it to this renewal").format(dt))

	act = frappe.get_doc(dt, doc_id) if doc_id else frappe.new_doc(dt)
	if not doc_id and nf:
		act.set(nf, name)
		if dtf:
			act.set(dtf, DT)

	title_f = _first(dt, spec["title"])
	if title_f:
		act.set(title_f, text)
	text_f = _first(dt, spec["text"])
	if text_f and "body" in data:
		act.set(text_f, data.get("body") or "")

	if activity_type == "Call":
		s_date = data.get("date") or nowdate()
		e_date = data.get("end_date") or s_date
		s_time = data.get("time") or "09:00"
		e_time = data.get("end_time") or "09:15"
		if meta.has_field("custom_date"):
			act.custom_date = s_date
		if meta.has_field("start_date"):
			act.start_date = s_date
		if meta.has_field("start_timing"):
			act.start_timing = s_time
		if meta.has_field("end_date"):
			act.end_date = e_date
		if meta.has_field("end_timing"):
			act.end_timing = e_time
		if meta.has_field("status") and data.get("call_status"):
			act.status = data.get("call_status")
		if meta.has_field("direction") and data.get("direction"):
			act.direction = data.get("direction")
		if meta.has_field("related_to") and not act.get("related_to"):
			act.related_to = "Customer"
		if meta.has_field("name1") and not act.get("name1") and doc.get("customer_name"):
			act.name1 = doc.get("customer_name")
		if meta.has_field("contact") and data.get("contact") is not None:
			contact = data.get("contact").strip()
			if contact != (act.get("contact") or ""):
				act.contact = _resolve_call_contact(doc, contact, doc.get("customer_name"), "Customer")
			if contact and not act.contact and text_f:
				act.set(text_f, _add_contact_to_description(act.get(text_f), contact))
		if meta.has_field("custom_sales_person") and not act.get("custom_sales_person"):
			act.custom_sales_person = _call_sales_person(doc) or None
		if meta.has_field("sales_team") and act.get("custom_sales_person") and not act.get("sales_team"):
			act.append("sales_team", {
				"sales_person": act.custom_sales_person,
				"team_name": act.custom_sales_person,
				"allocated_percentage": 100,
			})
	elif activity_type == "Appointment":
		sched = f"{data.get('date') or nowdate()} {data.get('time') or '11:00'}:00"
		if meta.has_field("scheduled_time"):
			act.scheduled_time = sched
		if meta.has_field("customer_phone_number") and data.get("phone") is not None:
			act.customer_phone_number = data.get("phone")
		if meta.has_field("customer_email") and data.get("email"):
			act.customer_email = data.get("email")
		if meta.has_field("custom_participants"):
			parts = [u for u in (data.get("participants") or []) if u] or ([frappe.session.user] if not doc_id else [])
			if parts or data.get("participants") is not None:
				act.set("custom_participants", [{"user": u} for u in (parts or [frappe.session.user])])
		_fill_appointment(act, meta, doc)
	elif activity_type == "Task":
		due = f"{data.get('date') or nowdate()} {data.get('time') or '18:00'}:00"
		if meta.has_field("exp_end_date"):
			act.exp_end_date = due
		if meta.has_field("priority") and data.get("priority"):
			act.priority = data.get("priority")
		if meta.has_field("custom_users"):
			users_list = [u for u in (data.get("assignees") or []) if u] or [frappe.session.user]
			act.set("custom_users", [{"user": u} for u in users_list])
		if not doc_id and meta.has_field("status"):
			act.status = "Open"

	act.flags.ignore_permissions = True
	if doc_id:
		act.save()
	else:
		act.insert()

	_log(name, f"{activity_type} updated" if doc_id else f"{activity_type} added", text)
	return _get_activity(name)
 
 
@frappe.whitelist()

def add_comment(name, content):

	doc = _get_renewal(name)

	if not strip_html(content or "").strip():

		frappe.throw(_("Comment is empty"))

	doc.add_comment("Comment", content)

	return _get_activity(name)
 
 
@frappe.whitelist()

def log_attachment(name, file_name):

	_get_renewal(name)

	_log(name, "File attached", file_name)

	return _get_activity(name)


@frappe.whitelist()
def get_customer_available_contacts(customer_name):
	if not customer_name:
		return []

	contact_links = frappe.get_all(
		"Dynamic Link",
		filters={"link_doctype": "Customer", "link_name": customer_name, "parenttype": "Contact"},
		fields=["parent"],
	)
	if not contact_links:
		return []

	c_names = list(dict.fromkeys(cl.parent for cl in contact_links if cl.parent))
	c_rows = frappe.get_all(
		"Contact",
		filters={"name": ["in", c_names]},
		fields=["name", "first_name", "last_name", "full_name", "email_id", "phone", "mobile_no", "designation"],
		limit_page_length=100,
	)

	out = []
	for cr in c_rows:
		full = cr.full_name or f"{cr.first_name or ''} {cr.last_name or ''}".strip() or cr.name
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
	if not customer_name:
		frappe.throw(_("Customer is required"))
	if not first_name or not str(first_name).strip():
		frappe.throw(_("First name is required"))

	doc = frappe.get_doc({
		"doctype": "Contact",
		"first_name": str(first_name).strip(),
		"last_name": (last_name or "").strip(),
		"designation": (designation or "").strip(),
		"status": "Open",
		"email_ids": [{"email_id": email.strip(), "is_primary": 1}] if email and email.strip() else [],
		"phone_nos": [{"phone": phone.strip(), "is_primary_mobile_no": 1}] if phone and phone.strip() else [],
		"links": [{"link_doctype": "Customer", "link_name": customer_name.strip()}],
	})
	doc.insert(ignore_permissions=True)
	full = doc.full_name or f"{doc.first_name or ''} {doc.last_name or ''}".strip() or doc.name

	return {
		"name": doc.name,
		"docname": doc.name,
		"full_name": full,
		"email": (email or "").strip(),
		"phone": (phone or "").strip(),
		"designation": (designation or "").strip(),
	}


@frappe.whitelist()
def save_renewal_contacts(name, contacts):
	contacts = _parse(contacts, [])
	doc = _get_renewal(name, "write")
	if doc.docstatus != 0:
		frappe.throw(_("{0} is submitted and cannot be edited").format(name))

	cfg = _cfg()
	if not cfg.contacts_field:
		frappe.throw(_("Contacts table is not configured on Renewal List"))

	rows = []
	for c in contacts or []:
		contact_id = (c.get("contact") or c.get("user_name") or c.get("docname") or "").strip()
		if not contact_id:
			continue
		r = {}
		if cfg.ct_contact:
			r[cfg.ct_contact] = contact_id
		if cfg.ct_designation:
			r[cfg.ct_designation] = c.get("designation") or ""
		if cfg.ct_mobile:
			r[cfg.ct_mobile] = c.get("mobile_no") or c.get("phone") or ""
		if cfg.ct_email:
			r[cfg.ct_email] = c.get("email_id") or c.get("email") or ""
		if cfg.ct_poc:
			r[cfg.ct_poc] = 1 if (c.get("poc") or c.get("is_primary")) else 0
		rows.append(r)

	if cfg.ct_poc and rows and not any(r.get(cfg.ct_poc) for r in rows):
		rows[0][cfg.ct_poc] = 1

	doc.set(cfg.contacts_field, rows)
	doc.flags.ignore_permissions = True
	doc.flags.ignore_links = True
	doc.save()
	_log(doc.name, "Contacts updated", f"Total contacts: {len(rows)}")
	return get_doc_detail(name)
 
 
@frappe.whitelist()

def search_users(txt=""):

	like = f"%{txt}%"

	return frappe.get_all(

		"User",

		filters={"enabled": 1, "user_type": "System User", "name": ["not in", ["Administrator", "Guest"]]},

		or_filters=[["name", "like", like], ["full_name", "like", like]],

		fields=["name", "full_name"],

		limit_page_length=8,

		order_by="full_name asc",

	)


def _check_wizard_perm():
	if not (frappe.has_permission(DT, "create") or frappe.has_permission(DT, "write")):
		frappe.throw(_("Not permitted"), frappe.PermissionError)


def _item_rate(item_code, customer=None, standard_rate=None):
	if not item_code:
		return 0.0
	if standard_rate is None:
		standard_rate = frappe.db.get_value("Item", item_code, "standard_rate")
	if flt(standard_rate) > 0:
		return flt(standard_rate)
	price_list = (
		(frappe.db.get_value("Customer", customer, "default_price_list") if customer else None)
		or frappe.db.get_single_value("Selling Settings", "selling_price_list")
		or "Standard Selling"
	)
	if customer:
		cust_rate = frappe.db.get_value(
			"Item Price",
			{"item_code": item_code, "selling": 1, "customer": customer},
			"price_list_rate",
		)
		if flt(cust_rate) > 0:
			return flt(cust_rate)
	pl_rate = frappe.db.get_value(
		"Item Price",
		{"item_code": item_code, "selling": 1, "price_list": price_list},
		"price_list_rate",
	)
	if flt(pl_rate) > 0:
		return flt(pl_rate)
	any_rate = frappe.db.get_value(
		"Item Price",
		{"item_code": item_code, "selling": 1},
		"price_list_rate",
	)
	return flt(any_rate)


def _build_wizard_contacts(customer=None, preferred_contact=None, extra_rows=None, limit=2):
	contacts = []
	seen = set()

	def _add(contact_id, full_name="", designation="", mobile_no="", email_id="", poc=0):
		cid = (contact_id or "").strip()
		if not cid or cid in seen or (limit and len(contacts) >= limit):
			return
		seen.add(cid)
		contacts.append({
			"contact": cid,
			"full_name": full_name or cid,
			"designation": designation or "",
			"mobile_no": mobile_no or "",
			"email_id": email_id or "",
			"poc": 1 if poc else 0,
		})

	for r in extra_rows or []:
		if limit and len(contacts) >= limit:
			break
		cid = (r.get("user_name") or r.get("contact") or "").strip()
		if not cid:
			continue
		cmeta = frappe.db.get_value("Contact", cid, ["full_name", "designation", "mobile_no", "phone", "email_id"], as_dict=True) or {}
		_add(
			cid,
			cmeta.get("full_name") or cid,
			r.get("designation") or cmeta.get("designation") or "",
			r.get("mobile_no") or cmeta.get("mobile_no") or cmeta.get("phone") or "",
			r.get("email_id") or cmeta.get("email_id") or "",
			cint(r.get("poc")),
		)

	if preferred_contact and (not limit or len(contacts) < limit):
		cmeta = frappe.db.get_value("Contact", preferred_contact, ["full_name", "designation", "mobile_no", "phone", "email_id"], as_dict=True)
		if cmeta:
			_add(
				preferred_contact,
				cmeta.get("full_name") or preferred_contact,
				cmeta.get("designation") or "",
				cmeta.get("mobile_no") or cmeta.get("phone") or "",
				cmeta.get("email_id") or "",
				1 if not contacts else 0,
			)

	if customer and (not limit or len(contacts) < limit):
		for c in get_customer_available_contacts(customer) or []:
			if limit and len(contacts) >= limit:
				break
			_add(
				c.get("docname") or c.get("name"),
				c.get("full_name") or "",
				c.get("designation") or "",
				c.get("phone") or "",
				c.get("email") or "",
				1 if not contacts else 0,
			)

	if contacts:
		poc_idx = next((i for i, c in enumerate(contacts) if c.get("poc")), 0)
		for i, c in enumerate(contacts):
			c["poc"] = 1 if i == poc_idx else 0
	return contacts


def _resolve_item_dates(item_meta, raw_start, raw_end, fallback_start=None):
	sdate = str(raw_start or fallback_start or nowdate())[:10]
	if raw_end:
		try:
			if getdate(raw_end) > getdate(sdate):
				return sdate, str(raw_end)[:10]
		except Exception:
			pass
	years = cint((item_meta or {}).get("years"))
	months = cint((item_meta or {}).get("months"))
	total_months = (years * 12) + months
	if total_months <= 0:
		total_months = 12
	edate = str(add_days(add_months(sdate, total_months), -1))[:10]
	return sdate, edate


def _is_item_renewal(item_meta, child_row=None):
	im = item_meta or {}
	cr = child_row or {}
	opt = (cr.get("renewal_option") or im.get("renewal_option") or "").strip().lower()
	if opt in ("yes", "pay per use"):
		return True
	if opt == "no":
		return False
	if cint(im.get("years")) > 0 or cint(im.get("months")) > 0 or (im.get("tenure") or cr.get("tenure")):
		return True
	if (cr.get("newadd") or cr.get("opportunity_type") or "").strip() in ("Renewal", "Additional", "Upgrade"):
		return True
	return False


@frappe.whitelist()
def get_item_details(item_code, customer=None):
	_check_wizard_perm()
	code = (item_code or "").strip()
	if not code:
		return {}
	item = frappe.db.get_value(
		"Item",
		code,
		["name", "item_name", "brand", "description", "stock_uom", "standard_rate", "renewal_option", "tenure", "years", "months"],
		as_dict=True,
	)
	if not item:
		frappe.throw(_("Item {0} not found").format(code))
	rate = _item_rate(code, customer=customer, standard_rate=item.get("standard_rate"))
	return {
		"item_code": item.get("name") or code,
		"item_name": item.get("item_name") or code,
		"brand": item.get("brand") or "",
		"description": item.get("description") or item.get("item_name") or code,
		"stock_uom": item.get("stock_uom") or "",
		"rate": rate,
		"renewal_option": item.get("renewal_option") or "",
		"is_renewal": 1 if _is_item_renewal(item) else 0,
	}


@frappe.whitelist()
@frappe.validate_and_sanitize_search_inputs
def search_source_opportunities(doctype, txt, searchfield, start, page_len, filters):
	_check_wizard_perm()
	f = _parse(filters, {}) or {}
	if not isinstance(f, dict):
		f = {}
	customer = (f.get("customer") or f.get("party_name") or "").strip()
	txt_val = (txt or "").strip()
	like = f"%{txt_val}%"
	conds = ["1=1"]
	params = {
		"like": like,
		"start": cint(start) or 0,
		"page_len": min(cint(page_len) or 20, 50),
	}
	if customer:
		conds.append("(party_name = %(customer)s OR customer_name = %(customer)s)")
		params["customer"] = customer
	if txt_val:
		conds.append(
			"(name LIKE %(like)s OR party_name LIKE %(like)s OR customer_name LIKE %(like)s "
			"OR title LIKE %(like)s OR sales_stage LIKE %(like)s OR status LIKE %(like)s)"
		)
	rows = frappe.db.sql(
		f"""
		SELECT name, party_name, customer_name, sales_stage, status, transaction_date
		FROM `tabOpportunity`
		WHERE {' AND '.join(conds)}
		ORDER BY CASE WHEN sales_stage = 'Closed Lost' OR status = 'Lost' THEN 0 ELSE 1 END, modified DESC
		LIMIT %(start)s, %(page_len)s
		""",
		params,
		as_dict=True,
	)
	out = []
	for r in rows:
		cust_label = r.get("customer_name") or r.get("party_name") or ""
		stage = r.get("sales_stage") or r.get("status") or ""
		dt_str = str(r.get("transaction_date") or "")
		desc = " · ".join(p for p in (cust_label, stage, dt_str) if p)
		out.append([r["name"], desc])
	return out


@frappe.whitelist()
def get_source_details(source_type, name, silent=0):
	_check_wizard_perm()
	src = (source_type or "").strip()
	docname = (name or "").strip()
	is_silent = cint(silent)
	if not docname:
		return {}

	if src == "Sales Invoice":
		si = frappe.db.get_value(
			"Sales Invoice",
			docname,
			["name", "customer", "customer_name", "posting_date", "contact_person"],
			as_dict=True,
		)
		if not si:
			if is_silent:
				return {}
			frappe.throw(_("Sales Invoice {0} not found").format(docname))
		customer = si.get("customer") or si.get("customer_name") or ""
		si_item_fields = [
			"item_code", "item_name", "brand", "qty", "rate", "uom", "description",
			"start_date", "end_date", "service_start_date", "service_end_date",
		]
		si_meta = frappe.get_meta("Sales Invoice Item")
		for extra_f in ("renewal_option", "newadd", "tenure"):
			if si_meta.has_field(extra_f):
				si_item_fields.append(extra_f)
		raw_items = frappe.get_all(
			"Sales Invoice Item",
			filters={"parent": docname},
			fields=si_item_fields,
			order_by="idx asc",
			ignore_permissions=True,
		)
		items = []
		for r in raw_items:
			code = r.get("item_code") or ""
			im = frappe.db.get_value(
				"Item",
				code,
				["item_name", "brand", "standard_rate", "renewal_option", "tenure", "years", "months"],
				as_dict=True,
			) or {} if code else {}
			rate = flt(r.get("rate")) or (_item_rate(code, customer=customer, standard_rate=im.get("standard_rate")) if code else 0.0)
			sdate, edate = _resolve_item_dates(
				im,
				r.get("start_date") or r.get("service_start_date"),
				r.get("end_date") or r.get("service_end_date"),
				si.get("posting_date"),
			)
			ren_opt = r.get("renewal_option") or im.get("renewal_option") or ""
			items.append({
				"item_code": code,
				"item_name": r.get("item_name") or im.get("item_name") or code,
				"brand": r.get("brand") or im.get("brand") or "",
				"qty": flt(r.get("qty")) or 1,
				"rate": rate,
				"uom": r.get("uom") or "",
				"renewal_option": ren_opt,
				"is_renewal": 1 if _is_item_renewal(im, r) else 0,
				"start_date": sdate,
				"end_date": edate,
			})
		contacts = _build_wizard_contacts(customer=customer, preferred_contact=si.get("contact_person"))
		return {
			"source_type": "Sales Invoice",
			"name": si["name"],
			"customer_name": customer,
			"renewal_owner": "",
			"items": items,
			"contacts": contacts,
		}

	if src in ("Opportunity", "Lost Opportunity"):
		opp = frappe.db.get_value(
			"Opportunity",
			docname,
			["name", "opportunity_from", "party_name", "customer_name", "opportunity_owner", "status", "sales_stage", "contact_person"],
			as_dict=True,
		)
		if not opp:
			if is_silent:
				return {}
			frappe.throw(_("Opportunity {0} not found").format(docname))
		customer = ""
		if opp.get("opportunity_from") == "Customer" and opp.get("party_name") and frappe.db.exists("Customer", opp["party_name"]):
			customer = opp["party_name"]
		elif opp.get("customer_name") and frappe.db.exists("Customer", opp["customer_name"]):
			customer = opp["customer_name"]
		elif opp.get("party_name") and frappe.db.exists("Customer", opp["party_name"]):
			customer = opp["party_name"]
		else:
			customer = opp.get("party_name") or opp.get("customer_name") or ""

		opp_item_fields = ["item_code", "item_name", "brand", "qty", "rate", "price", "base_rate", "uom", "description"]
		opp_meta = frappe.get_meta("Opportunity Item")
		for extra_f in ("opportunity_type", "renewal_option"):
			if opp_meta.has_field(extra_f):
				opp_item_fields.append(extra_f)
		raw_items = frappe.get_all(
			"Opportunity Item",
			filters={"parent": docname},
			fields=opp_item_fields,
			order_by="idx asc",
			ignore_permissions=True,
		)
		items = []
		for r in raw_items:
			code = r.get("item_code") or ""
			im = frappe.db.get_value(
				"Item",
				code,
				["item_name", "brand", "standard_rate", "renewal_option", "tenure", "years", "months"],
				as_dict=True,
			) or {} if code else {}
			rate = flt(r.get("rate")) or flt(r.get("price")) or flt(r.get("base_rate"))
			if not rate and code:
				rate = _item_rate(code, customer=customer, standard_rate=im.get("standard_rate"))
			sdate, edate = _resolve_item_dates(im, None, None)
			ren_opt = r.get("renewal_option") or im.get("renewal_option") or ""
			items.append({
				"item_code": code,
				"item_name": r.get("item_name") or im.get("item_name") or code,
				"brand": r.get("brand") or im.get("brand") or "",
				"qty": flt(r.get("qty")) or 1,
				"rate": rate,
				"uom": r.get("uom") or "",
				"renewal_option": ren_opt,
				"is_renewal": 1 if _is_item_renewal(im, r) else 0,
				"start_date": sdate,
				"end_date": edate,
			})
		opp_contacts = []
		if frappe.db.exists("DocType", CONTACTS_DT):
			opp_contacts = frappe.get_all(
				CONTACTS_DT,
				filters={"parenttype": "Opportunity", "parent": docname},
				fields=["*"],
				order_by="idx asc",
				ignore_permissions=True,
			)
		contacts = _build_wizard_contacts(
			customer=customer,
			preferred_contact=opp.get("contact_person"),
			extra_rows=opp_contacts,
		)
		return {
			"source_type": "Lost Opportunity",
			"name": opp["name"],
			"customer_name": customer,
			"renewal_owner": opp.get("opportunity_owner") or "",
			"items": items,
			"contacts": contacts,
		}

	return {}
 
 
# ----------------------------------------------------------------- save (new / edit)
 
@frappe.whitelist()

def save_renewal(data):

	cfg = _cfg()

	data = _parse(data, {})

	name = data.get("name")

	item_in = data.get("item") or {}
 
	if not data.get("customer_name"):

		frappe.throw(_("Customer is required"))

	if not item_in.get("item_code"):

		frappe.throw(_("Item is required"))

	if not data.get("start_date") or not data.get("end_date"):

		frappe.throw(_("Start and End Date are required"))

	if getdate(data["end_date"]) <= getdate(data["start_date"]):

		frappe.throw(_("End Date must be after Start Date"))
 
	if name:

		doc = _get_renewal(name, "write")

		if doc.docstatus != 0:

			frappe.throw(_("{0} is submitted and cannot be edited").format(name))

	else:

		doc = frappe.new_doc(DT)
 
	source = data.get("source") or "Manual"

	opp_id = (data.get("opportunity") or "").strip()
	inv_no = (data.get("invoice_no") or "").strip()

	if source == "Lost Opportunity":
		if not opp_id:
			frappe.throw(_("Opportunity ID is required"))
		if not frappe.db.exists("Opportunity", opp_id):
			frappe.throw(_("Opportunity {0} does not exist").format(opp_id))
	elif source == "Sales Invoice" and inv_no and not frappe.db.exists("Sales Invoice", inv_no):
		frappe.throw(_("Sales Invoice {0} does not exist").format(inv_no))

	item = frappe.db.get_value("Item", item_in["item_code"], ["item_name", "description", "stock_uom", "brand"], as_dict=True) or {}
 
	doc.customer_name = data.get("customer_name")

	doc.renewal_owner = data.get("renewal_owner")

	if data.get("status"):

		doc.status = data["status"]

	doc.product_name = (data.get("product_name") or "").strip() or item.get("item_name") or item_in["item_code"]

	doc.start_date = data["start_date"]

	doc.end_date = data["end_date"]

	if cfg.source_field:

		doc.set(cfg.source_field, source)

	if cfg.opp_field:

		doc.set(cfg.opp_field, opp_id if source == "Lost Opportunity" else doc.get(cfg.opp_field))

	if cfg.competitor_field:

		doc.set(cfg.competitor_field, data.get("competitor") if source == "Manual" else None)
 
	# one item line per renewal — update the first row in place so other custom fields on it are kept

	qty, rate = flt(item_in.get("qty")) or 1, flt(item_in.get("rate"))

	values = {

		"item_code": item_in["item_code"],

		"item_name": item.get("item_name") or item_in["item_code"],

		"description": item.get("description") or item.get("item_name"),

		"qty": qty, "rate": rate, "amount": qty * rate,

		"uom": item.get("stock_uom"), "stock_uom": item.get("stock_uom"),

		"conversion_factor": 1, "stock_qty": qty,

		"start_date": data["start_date"], "end_date": data["end_date"],

	}

	if cfg.item_brand:
		values[cfg.item_brand] = item_in.get("brand") or item.get("brand")

	if cfg.item_invoice:
		values[cfg.item_invoice] = item_in.get("invoice_no") or data.get("invoice_no")

	item_meta = frappe.get_meta(cfg.item_dt)
	values = {k: v for k, v in values.items() if item_meta.has_field(k)}
	row = doc.items[0] if doc.get("items") else doc.append("items", {})
	row.update(values)

	if cfg.contacts_field and "contacts" in data:
		rows = []

		for c in data.get("contacts") or []:

			if not c.get("contact"):

				continue

			r = {}

			if cfg.ct_contact:

				r[cfg.ct_contact] = c.get("contact")

			if cfg.ct_designation:

				r[cfg.ct_designation] = c.get("designation")

			if cfg.ct_mobile:

				r[cfg.ct_mobile] = c.get("mobile_no")

			if cfg.ct_email:

				r[cfg.ct_email] = c.get("email_id")

			if cfg.ct_poc:

				r[cfg.ct_poc] = 1 if c.get("poc") else 0

			rows.append(r)

		doc.set(cfg.contacts_field, rows)
 
	if cfg.has_total_qty:

		doc.total_quantity = sum(flt(r.qty) for r in doc.items)

	if cfg.has_total_amount:

		doc.total_amount = sum(flt(r.get("amount")) or flt(r.qty) * flt(r.get("rate")) for r in doc.items)
 
	if name:

		doc.flags.ignore_permissions = True

		doc.save()

		_log(doc.name, "Renewal edited", f"{doc.product_name} · {doc.start_date} → {doc.end_date}")

	else:

		doc.insert()

		_log(doc.name, "Renewal created", f"From {source}")

	return doc.name


@frappe.whitelist()
def save_renewals(items):
	rows = _parse(items, [])
	if isinstance(rows, dict):
		rows = [rows]
	if not isinstance(rows, list) or not rows:
		frappe.throw(_("At least one renewal item is required"))
	created = []
	for payload in rows:
		created.append(save_renewal(payload))
	return created


# ----------------------------------------------------------------- Team & Access


def _uname(u):
	if not u:
		return ""
	return frappe.db.get_value("User", u, "full_name") or u


def _person_name(doctype, value):
	if not value:
		return ""
	if doctype == "Employee":
		return frappe.db.get_value("Employee", value, "employee_name") or value
	if doctype == "User":
		return frappe.db.get_value("User", value, "full_name") or value
	return value


def _team_meta():
	meta = frappe.get_meta("Team")
	lead = meta.get_field("siq_lead") or next((df for df in meta.fields if (df.label or "").strip().lower() == "team lead"), None)
	follow = meta.get_field("siq_follow_reporting_line") or next((df for df in meta.fields if "follow" in (df.label or "").lower()), None)
	members = meta.get_field("team_members") or next((df for df in meta.fields if df.fieldtype == "Table" and "member" in (df.label or "").lower()), None)
	return meta, lead, follow, members


def _chain_people(user):
	"""The user plus everyone above them in the reporting line (Employee > Reports To)."""
	from renewal_module import access
	out = [user] if user else []
	for e in access.boss_chain(access.employee_of(user) if user else None):
		u = frappe.db.get_value("Employee", e, "user_id")
		if u and u not in out:
			out.append(u)
	return out


def _ensure_renewal_access_fields():
	"""Ensure siq_visibility and siq_teams custom fields exist on Renewal List."""
	from renewal_module import access
	vf, tf = access.visibility_field(DT), access.teams_field(DT)
	if vf and tf:
		return vf, tf
	from frappe.custom.doctype.custom_field.custom_field import create_custom_fields
	meta = frappe.get_meta(DT)
	last = meta.fields[-1].fieldname if meta.fields else None
	create_custom_fields({DT: [
		{"fieldname": "siq_access_section", "label": "Access", "fieldtype": "Section Break", "collapsible": 1, "insert_after": last},
		{"fieldname": "siq_visibility", "label": "Visibility", "fieldtype": "Select", "options": "Private\nTeam\nGlobal",
		 "default": "Private", "insert_after": "siq_access_section", "in_standard_filter": 1},
		{"fieldname": "siq_teams", "label": "Teams", "fieldtype": "Table MultiSelect", "options": "SaleIQ Record Team",
		 "insert_after": "siq_visibility", "depends_on": "eval:doc.siq_visibility=='Team'"},
	]}, update=True)
	frappe.clear_cache(doctype=DT)
	return access.visibility_field(DT), access.teams_field(DT)


@frappe.whitelist()
def set_renewal_visibility(name, visibility, teams=None):
	"""Team & Access card: change Visibility (Private / Team / Global) and Teams with permissions on one Renewal."""
	from renewal_module import access

	if visibility not in ("Private", "Team", "Global"):
		frappe.throw(_("Pick Private, Team or Global"))

	doc = frappe.get_doc(DT, name)
	user_curr = frappe.session.user
	if not (has_renewal_permission(doc, "write", user_curr) or has_renewal_permission(doc, "share", user_curr)):
		frappe.throw(_("You cannot change access on {0}").format(name), frappe.PermissionError)

	vf, tf = _ensure_renewal_access_fields()
	if not vf or not tf:
		frappe.throw(_("Could not configure Visibility and Teams fields on Renewal List"))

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

	frappe.db.set_value(DT, name, vf, visibility, update_modified=False)
	frappe.db.delete("SaleIQ Record Team", {"parenttype": DT, "parent": name, "parentfield": tf})
	if visibility == "Team":
		for idx, tr in enumerate(team_records, 1):
			frappe.get_doc({
				"doctype": "SaleIQ Record Team",
				"parent": name,
				"parenttype": DT,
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
			filters={"parenttype": DT, "parent": name, "parentfield": tf},
			fields=["team", "read", "write", "share"],
			order_by="idx asc",
		)

	try:
		access.propagate_access(DT, name, visibility=visibility, teams=team_records)
	except Exception:
		frappe.log_error(frappe.get_traceback(), "Failed to propagate access for Renewal List " + str(name))

	for tr in team_records:
		for u in access.get_team_users(tr["team"]):
			frappe.db.delete("DocShare", {
				"share_doctype": DT,
				"share_name": name,
				"user": u,
				"everyone": 0,
			})

	team_labels = []
	for tr in team_records:
		perms = ["Read"]
		if tr.get("write"):
			perms.append("Edit")
		if tr.get("share"):
			perms.append("Share")
		team_labels.append(f"{tr['team']} ({', '.join(perms)})")

	detail_txt = f"{visibility}" + ((" · " + ", ".join(team_labels)) if visibility == "Team" else "")
	doc.add_comment("Info", _("Visibility set to {0}").format(detail_txt))
	_log(name, "Visibility updated", detail_txt)
	return {"visibility": visibility, "teams": saved_teams}


@frappe.whitelist()
def preview_reassign(name, to_user, keep_access=0):
	"""Reassign modal: who gets and who loses access if the owner changes to to_user."""
	from renewal_module import access
	doc = _get_renewal(name, "write")
	if not to_user or not frappe.db.exists("User", {"name": to_user, "enabled": 1}):
		return {"teams": [], "gets": [], "loses": []}
	current_owner = _renewal_owner_user(doc)
	old, new = _chain_people(current_owner), _chain_people(to_user)
	keep = cint(keep_access)
	return {
		"teams": list(access.user_teams(to_user, access.employee_of(to_user)).keys()),
		"gets": [_uname(u) for u in new if u not in old],
		"loses": [_uname(u) for u in old if u not in new and not (keep and u == current_owner)],
	}


@frappe.whitelist()
def reassign_renewal(name, to_user, keep_access=0, reason=None):
	"""Change the owner of one Renewal. Keep access = share it with the old owner."""
	from renewal_module import access
	doc = _get_renewal(name, "write")
	if not frappe.db.exists("User", {"name": to_user, "enabled": 1, "user_type": "System User"}):
		frappe.throw(_("Pick an active user"))

	old_user = _renewal_owner_user(doc)
	if to_user == old_user:
		frappe.throw(_("{0} already owns this renewal").format(_uname(old_user)))

	cfg = _cfg()
	values = {"owner": to_user}
	new_renewal_owner = to_user
	if cfg.owner_doctype == "Employee":
		emp = access.employee_of(to_user)
		if emp:
			values["renewal_owner"] = emp
			new_renewal_owner = emp
	else:
		values["renewal_owner"] = to_user

	frappe.db.set_value(DT, name, values)

	if cint(keep_access) and old_user and old_user not in ("Administrator", "Guest", to_user):
		frappe.share.add_docshare(
			DT, name, old_user,
			read=1, write=1, share=0, notify=0,
			flags={"ignore_share_permission": True},
		)

	reason_txt = (reason or "").strip()
	msg = _("Reassigned from {0} to {1}{2}").format(
		_uname(old_user), _uname(to_user), (" · " + reason_txt) if reason_txt else ""
	)
	doc.add_comment("Info", msg)
	_log(name, "Owner reassigned", msg)
	return {
		"owner": to_user,
		"renewal_owner": new_renewal_owner,
		"owner_name": _uname(to_user),
	}


@frappe.whitelist()
def get_renewal_shares(name):
	"""Shared with + Pre-sales: people this renewal is shared with and their designation."""
	from renewal_module import access
	doc = _get_renewal(name, "read")
	owner_user = _renewal_owner_user(doc)
	rows = frappe.get_all(
		"DocShare",
		filters={"share_doctype": DT, "share_name": name, "everyone": 0},
		fields=["user", "write", "share"],
		order_by="creation asc",
	)

	tf = access.teams_field(DT)
	team_users = set()
	if tf:
		assigned_teams = frappe.get_all(
			"SaleIQ Record Team",
			filters={"parenttype": DT, "parent": name, "parentfield": tf},
			pluck="team",
		)
		for t_name in assigned_teams:
			team_users.update(access.get_team_users(t_name))

	out = []
	for r in rows:
		if not r.user or r.user == owner_user or r.user == doc.owner:
			if r.user in (owner_user, doc.owner):
				frappe.db.delete("DocShare", {"share_doctype": DT, "share_name": name, "user": r.user, "everyone": 0})
			continue
		if r.user in team_users:
			frappe.db.delete("DocShare", {"share_doctype": DT, "share_name": name, "user": r.user, "everyone": 0})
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
def share_renewal(name, user, write=0, share=0, credit=0):
	"""Add person / change: share it (Read always, Edit and Share optional)."""
	doc = frappe.get_doc(DT, name)
	user_curr = frappe.session.user
	if not (has_renewal_permission(doc, "write", user_curr) or has_renewal_permission(doc, "share", user_curr)):
		frappe.throw(_("You cannot share {0}").format(name), frappe.PermissionError)
	if not frappe.db.exists("User", {"name": user, "enabled": 1}):
		frappe.throw(_("Pick an active user"))

	owner_user = _renewal_owner_user(doc)
	if user == owner_user or user == doc.owner:
		frappe.throw(_("{0} is the owner").format(_uname(user)))

	frappe.share.add_docshare(
		DT, name, user,
		read=1, write=cint(write), share=cint(share),
		notify=0, flags={"ignore_share_permission": True},
	)
	can = ["Read"] + (["Edit"] if cint(write) else []) + (["Share"] if cint(share) else [])
	msg = _("Shared with {0} · {1}").format(_uname(user), ", ".join(can))
	doc.add_comment("Info", msg)
	_log(name, "Access shared", msg)
	return get_renewal_shares(name)


@frappe.whitelist()
def unshare_renewal(name, user):
	"""Stop sharing this renewal with a user."""
	doc = frappe.get_doc(DT, name)
	user_curr = frappe.session.user
	if not (has_renewal_permission(doc, "write", user_curr) or has_renewal_permission(doc, "share", user_curr)):
		frappe.throw(_("You cannot unshare {0}").format(name), frappe.PermissionError)
	try:
		frappe.share.remove(DT, name, user, flags={"ignore_share_permission": True})
	except Exception:
		frappe.db.delete("DocShare", {"share_doctype": DT, "share_name": name, "user": user})
	msg = _("Stopped sharing with {0}").format(_uname(user))
	doc.add_comment("Info", msg)
	_log(name, "Access unshared", msg)
	return get_renewal_shares(name)


@frappe.whitelist()
def search_teams_for_access(txt=""):
	"""+ Add team dropdown: active teams with their lead and how many members."""
	if not frappe.session.user or frappe.session.user == "Guest":
		frappe.throw(_("Not permitted"), frappe.PermissionError)
	meta, lead, follow, members = _team_meta()
	txt = (txt or "").strip()
	has_tn = meta.has_field("team_name")
	or_f = ([["name", "like", f"%{txt}%"]] + ([["team_name", "like", f"%{txt}%"]] if has_tn else [])) if txt else None
	fields = ["name"] + (["team_name"] if has_tn else []) + ([lead.fieldname] if lead else []) + ([follow.fieldname] if follow else [])
	rows = frappe.get_all(
		"Team",
		filters={"is_active": 1} if meta.has_field("is_active") else {},
		or_filters=or_f,
		fields=fields,
		order_by="name asc",
		limit_page_length=15,
	)
	if not rows:
		return []

	team_names = [r.name for r in rows]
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
		out.append({
			"name": r.name,
			"label": r.get("team_name") or r.name,
			"lead": _person_name(lead.options, lead_val) if lead else "",
			"members": len(team_ppl),
		})
	return out


@frappe.whitelist()
def search_people_for_access(txt=""):
	"""+ Add person dropdown: active users with their teams and designation."""
	if not frappe.session.user or frappe.session.user == "Guest":
		frappe.throw(_("Not permitted"), frappe.PermissionError)
	from renewal_module import access
	txt = (txt or "").strip()
	or_f = [["full_name", "like", f"%{txt}%"], ["name", "like", f"%{txt}%"]] if txt else None
	users = frappe.get_all(
		"User",
		filters={"enabled": 1, "user_type": "System User", "name": ["not in", ["Administrator", "Guest"]]},
		or_filters=or_f,
		fields=["name", "full_name"],
		order_by="full_name asc",
		limit_page_length=10,
	)
	out = []
	for u in users:
		emp = access.employee_of(u.name)
		out.append({
			"user": u.name,
			"full_name": u.full_name or u.name,
			"teams": list(access.user_teams(u.name, emp).keys()) if emp else [],
			"role": (frappe.db.get_value("Employee", emp, "designation") or "") if emp else "",
		})
	return out


@frappe.whitelist()
def get_team_members(team):
	"""Returns members of a Team (Lead, subordinates, and hand-added members)."""
	if not frappe.session.user or frappe.session.user == "Guest":
		frappe.throw(_("Not permitted"), frappe.PermissionError)
	if not team or not frappe.db.exists("Team", team):
		return {"team": team, "label": team, "count": 0, "members": []}

	from renewal_module import access
	t_doc = frappe.get_doc("Team", team)
	lead_emp = t_doc.get("siq_lead")
	follow = t_doc.get("siq_follow_reporting_line")

	seen_users = set()
	members = []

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
	"""Team & Access card: reports to, sales team, customer teams and brands for one Renewal."""
	from renewal_module import access
	doc = _get_renewal(name, "read")
	cfg = _cfg()

	owner_user = _renewal_owner_user(doc)
	owner_emp = access.employee_of(owner_user)
	chain = [frappe.db.get_value("Employee", e, "employee_name") or e for e in access.boss_chain(owner_emp)]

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
			"is_subteam": bool(t_doc and t_doc.parent_team),
		})
	owner_teams.sort(key=lambda x: (0 if x["is_subteam"] else 1, x["label"]))

	sales_rows = []
	opp_name = doc.get(cfg.opp_field) if cfg.opp_field else None
	if opp_name and frappe.db.exists("Opportunity", opp_name):
		odoc = frappe.get_doc("Opportunity", opp_name)
		for row in odoc.get("sales_team") or []:
			sp = getattr(row, "sales_person", "") or ""
			sp_label = frappe.db.get_value("Sales Person", sp, "sales_person_name") or sp
			pct = flt(getattr(row, "allocated_percentage", getattr(row, "incentives", 0)))
			sales_rows.append({"name": sp_label, "pct": pct})
	elif doc.get("sales_user"):
		sp = doc.get("sales_user")
		sp_label = frappe.db.get_value("Sales Person", sp, "sales_person_name") or sp
		sales_rows.append({"name": sp_label, "pct": 100.0})

	cust_teams = []
	cust = doc.get("customer_name")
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

	tbl, bf = access.brand_table(DT)
	if not tbl and cfg.item_brand:
		tbl, bf = "items", cfg.item_brand
	brands = sorted({r.get(bf) for r in (doc.get(tbl) or []) if r.get(bf)}) if tbl and bf else []
	head_df = next(
		(df for df in frappe.get_meta("Brand").fields if df.fieldtype == "Link" and df.options in ("User", "Employee")
		 and any(w in (df.label or "").lower() for w in ("head", "manager", "owner"))),
		None,
	)
	brand_rows = [
		{"brand": b, "head": _person_name(head_df.options, frappe.db.get_value("Brand", b, head_df.fieldname)) if head_df else ""}
		for b in brands
	]

	return {
		"reports_to": chain,
		"sales_team": sales_rows,
		"owner_teams": owner_teams,
		"customer_teams": cust_teams,
		"brands": brand_rows,
	}


@frappe.whitelist()
def get_who_can_see(name):
	"""Footer: everyone who can open this Renewal, and why."""
	from renewal_module import access
	doc = _get_renewal(name, "read")
	vf = access.visibility_field(DT)
	vis = ((doc.get(vf) if vf else None) or "Private").strip()

	owner_user = _renewal_owner_user(doc)
	owner_name = _uname(owner_user)

	out = []
	seen = set()

	if owner_user and frappe.db.get_value("User", owner_user, "enabled"):
		out.append({
			"user": owner_user,
			"name": owner_name,
			"why": "Own record",
			"detail": "Renewal Owner",
			"can": "View, Edit, Share",
		})
		seen.add(owner_user)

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

	if vis == "Team":
		tf = access.teams_field(DT)
		team_rows = frappe.get_all(
			"SaleIQ Record Team",
			filters={"parenttype": DT, "parent": name, "parentfield": tf},
			fields=["team", "read", "write", "share"],
		) if tf else []
		team_perm_map = {r.team: r for r in team_rows}
		rec_teams = list(team_perm_map.keys())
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

	shares = frappe.get_all(
		"DocShare",
		filters={"share_doctype": DT, "share_name": name, "read": 1, "everyone": 0},
		fields=["user", "write", "share"],
	)
	for s in shares:
		if s.user and s.user not in seen and frappe.db.get_value("User", s.user, "enabled"):
			can_list = ["View"]
			if s.write:
				can_list.append("Edit")
			if s.share:
				can_list.append("Share")
			out.append({
				"user": s.user,
				"name": _uname(s.user),
				"why": "Global or shared",
				"detail": "Shared with them directly",
				"can": ", ".join(can_list),
			})
			seen.add(s.user)

	if vis == "Global":
		all_users = frappe.get_all(
			"User",
			filters={"enabled": 1, "user_type": "System User", "name": ["not in", ["Administrator", "Guest"]]},
			fields=["name", "full_name"],
		)
		for u in all_users:
			if u.name in seen:
				continue
			level, ticks, _roles = access.role_access(u.name, DT)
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

 