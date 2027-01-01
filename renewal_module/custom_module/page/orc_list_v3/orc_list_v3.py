# Copyright (c) 2026, 64 Network Security Pvt. Ltd.

# Server methods for the custom "orc-lists" desk page (ORC List doctype).

#

# Called from orc_lists.js as:

#   renewal_module.renewal_module.page.orc_lists.orc_lists.<method>

# If your module folder is named differently, change the API constant at the top of orc_lists.js.
 
import json
import re
import calendar
from datetime import date, timedelta
 
import frappe
from frappe import _
from frappe.utils import cint, flt, now_datetime, getdate, strip_html
 
DT = "ORC List"
ITEM_DT = "ORC Item"
TDS_RATE = 0.02  # (-)TDS @ 2%
TDS_THRESHOLD = 15000  # yearly commission per PAN from which TDS is deducted
 
LIST_FIELDS = [
	"name", "customer_name", "sales_partner", "opportunity_id", "company",
	"status", "workflow_state", "grand_total", "docstatus", "modified",
]
FILTER_KEYS = ("status", "company", "sales_partner", "workflow_state", "customer_name")
SORTABLE = {"modified", "name", "customer_name", "sales_partner", "status", "grand_total"}
 
OP_ALIAS_MAP = {
	"equals": "=",
	"not equals": "!=",
	"greater than": ">",
	"less than": "<",
	"greater than or equal to": ">=",
	"less than or equal to": "<=",
	"on": "=",
	"not on": "!=",
	"after": ">",
	"before": "<",
	"on or after": ">=",
	"on or before": "<=",
}
 
STATUS_COLORS = {
	"Open": "#2563eb",
	"Approved": "#10b981",
	"Waiting For Payment": "#d97706",
	"Payout": "#8b5cf6",
	"Closed": "#64748b",
	"Duplicate": "#ef4444",
}
 
HEADER_FIELDS = (

	"sales_partner", "account_holder", "contact_person", "opportunity_id",

	"company", "status", "customer_name", "pan_number", "balance_amount",

	"cof_id", "sales_invoice_id",

)
 
 
# ----------------------------------------------------------------- helpers
 
def _parse(value, default=None):

	if value is None or value == "":

		return default

	if isinstance(value, str):

		return json.loads(value)

	return value
 
 
def _select_options(doctype, fieldname):

	df = frappe.get_meta(doctype).get_field(fieldname)

	if not df or not df.options:

		return []

	return [o for o in df.options.split("\n") if o.strip()]
 
 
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

		frappe.log_error(frappe.get_traceback(), "ORC Lists: audit log failed")
 
 
SALES_RESTRICTED_ORC_ROLES = {"Sales User", "Sales Manager"}


def _get_orc_role_policy(user):
	"""Return ORC List permission policy based on Role Permission Manager.

	Keeps strict Team / Hierarchy / Private restrictions for Sales User / Sales Manager accounts,
	while allowing other roles in Role Permission Manager (e.g. Arya - Accounts Manager,
	Accounts & Purchase) to follow DocPerm / Custom DocPerm.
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

	non_sales = [r for r in matched if r.role not in SALES_RESTRICTED_ORC_ROLES]
	if non_sales:
		if any(not cint(r.if_owner) for r in non_sales):
			return "role_all", non_sales
		return "role_own", non_sales

	return "sales_restricted", matched


def _orc_company_perm_sql(user, table_alias="`tabORC List`"):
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


def _user_allows_orc_company(user, doc):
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


def _is_orc_owner_or_assigned(doc, user):
	"""Return True if user owns or is assigned to the ORC List record."""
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


def get_user_orc_permission(user, table_alias="`tabORC List`"):
	"""
	Returns the permission filter SQL for the specified user on ORC List.
	  - Administrator / System Manager: full access ("").
	  - Non-Sales roles with ORC List Read permission (if_owner = 0): full access per Role Permission Manager.
	  - Non-Sales roles with ORC List Read permission (if_owner = 1): restricted to own/assigned records.
	  - Sales User / Sales Manager: strictly enforces Own, Hierarchy (reports_to), Team, Global, and DocShare.
	  - Users with no ORC List Read role: blocked ("1=0").
	"""
	if not user or user == "Administrator":
		return ""

	is_default_alias = table_alias == "`tabORC List`"
	cache_key = f"orc_list_v3_perm_v2_{user}"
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

	mode, _role_rows = _get_orc_role_policy(user)
	t = table_alias
	esc = frappe.db.escape

	if mode == "bypass":
		cond = ""
	elif mode == "block":
		cond = "1=0"
	elif mode == "role_all":
		cond = _orc_company_perm_sql(user, t)
	elif mode == "role_own":
		user_json = "%" + frappe.as_json(user) + "%"
		cond = f"({t}.owner = {esc(user)} OR ifnull({t}._assign, '') like {esc(user_json)})"
		comp_sql = _orc_company_perm_sql(user, t)
		if comp_sql:
			cond += f" AND {comp_sql}"
	else:
		from renewal_module import access

		emp = access.employee_of(user)
		user_json = "%" + frappe.as_json(user) + "%"
		ors = [
			f"{t}.owner = {esc(user)}",
			f"ifnull({t}._assign, '') like {esc(user_json)}",
		]

		below_users = []
		if emp:
			out_u, lvl, n = [], [emp], 0
			while lvl and n < 30:
				rows = frappe.get_all(
					"Employee",
					filters={"reports_to": ["in", lvl]},
					fields=["name", "user_id"],
					limit_page_length=0,
				)
				out_u += [r.user_id for r in rows if r.user_id]
				lvl = [r.name for r in rows]
				n += 1
			below_users = out_u

		if below_users:
			below_sql = ", ".join(esc(u) for u in below_users)
			ors.append(f"{t}.owner in ({below_sql})")

		vf = access.visibility_field(DT)
		tf = access.teams_field(DT)
		if vf:
			teams = list(access.user_teams(user, emp).keys())
			if teams and tf:
				teams_sql = ", ".join(esc(x) for x in teams)
				ors.append(
					f"(ifnull({t}.`{vf}`, 'Private') = 'Team' and exists ("
					f"select 1 from `tabSaleIQ Record Team` srt where srt.parent = {t}.name"
					f" and srt.parenttype = 'ORC List' and srt.team in ({teams_sql})))"
				)

			level, _ticks, _roles = access.role_access(user, DT)
			if level != "None":
				ors.append(f"ifnull({t}.`{vf}`, 'Private') = 'Global'")

		ors.append(
			f"{t}.name in (select ds.share_name from `tabDocShare` ds "
			f"where ds.share_doctype = 'ORC List' and ds.`read` = 1 "
			f"and (ds.user = {esc(user)} or ds.everyone = 1))"
		)

		cond = "(" + " OR ".join(ors) + ")"

		comp_sql = _orc_company_perm_sql(user, t)
		if comp_sql:
			cond += f" AND {comp_sql}"

	if is_default_alias:
		try:
			frappe.cache().set_value(cache_key, cond, expires_in_sec=180)
		except Exception:
			pass
		setattr(frappe.local, cache_key, cond)
	return cond


# KPI cards above the list: card key -> the list filters a click applies.
# Same groups as the ORC List Report page; Duplicate and cancelled ORCs are never counted.
KPI_TO_PAY = ("Approved", "Waiting For Payment", "Payout")
KPI_CARD_FILTERS = {
	"total": [[DT, "status", "!=", "Duplicate"]],
	"net": [[DT, "status", "!=", "Duplicate"]],
	"open": [[DT, "status", "=", "Open"]],
	"pay": [[DT, "status", "in", list(KPI_TO_PAY)]],
	"paid": [[DT, "status", "=", "Closed"]],
}


def _list_kpis(filters, or_filters=None):
	"""Totals for the KPI cards, over every ORC that matches the filters and the user may see.

	Net is sub_total - tds_tax: on some older ORCs grand_total was saved before TDS was applied.
	"""
	rows = _orc_get_list(
		fields=["name", "status", "sub_total", "tds_tax"],
		filters=[*filters, [DT, "docstatus", "<", 2], [DT, "status", "!=", "Duplicate"]],
		or_filters=or_filters,
		limit_page_length=0,
	)
	k = dict.fromkeys(
		("commission", "tds", "net", "count", "open_net", "open_count", "pay_net", "pay_count", "paid_net", "paid_count"), 0
	)
	# keyed by name: a filter on a child table (ORC Item) can return the same ORC more than once
	for r in {r.name: r for r in rows}.values():
		net = flt(r.sub_total) - flt(r.tds_tax)
		k["commission"] += flt(r.sub_total)
		k["tds"] += flt(r.tds_tax)
		k["net"] += net
		k["count"] += 1
		group = {"Open": "open", "Closed": "paid"}.get(r.status) or ("pay" if r.status in KPI_TO_PAY else None)
		if group:
			k[f"{group}_net"] += net
			k[f"{group}_count"] += 1
	return k


def _orc_get_list(**kwargs):
	"""Execute an ORC List query enforcing Team & Access permissions."""
	from frappe.model.db_query import DatabaseQuery

	class _OrcListQuery(DatabaseQuery):
		def build_match_conditions(self, as_condition=True):
			if not as_condition:
				return []
			return get_user_orc_permission(self.user) or ""

	return _OrcListQuery(DT, user=frappe.session.user).execute(**kwargs)


def has_orc_permission(doc, ptype="read", user=None, visited=None):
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

	mode, role_rows = _get_orc_role_policy(user)
	if mode == "bypass":
		return True
	if mode == "block":
		return False

	if not _user_allows_orc_company(user, doc):
		return False

	ptype = (ptype or "read").lower()
	ptype_col = ptype if ptype in ("read", "write", "create", "delete", "share", "print", "email", "export", "import", "report") else "read"
	is_owner = _is_orc_owner_or_assigned(doc, user)

	if mode in ("role_all", "role_own"):
		if any(cint(r.get(ptype_col)) and (not cint(r.if_owner) or is_owner) for r in role_rows):
			return True
		if not (SALES_RESTRICTED_ORC_ROLES & set(frappe.get_roles(user))):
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

	owner = doc.get("owner") or ""
	emp = access.employee_of(user)
	owner_emp = access.employee_of(owner)
	if emp and owner_emp and emp in access.boss_chain(owner_emp):
		return True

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

	if vis == "Global" and ptype in ("read", "print", "email", "report"):
		level, _ticks, _roles = access.role_access(user, DT)
		if level != "None":
			return True

	share_field = ptype if ptype in ("read", "write", "share") else "read"
	if frappe.db.exists("DocShare", {"share_doctype": DT, "share_name": doc.name, "user": user, share_field: 1}):
		return True
	if share_field == "read" and frappe.db.exists("DocShare", {"share_doctype": DT, "share_name": doc.name, "everyone": 1, "read": 1}):
		return True

	return False


def _get_orc(name, ptype="read"):

	doc = frappe.get_doc(DT, name)

	if not has_orc_permission(doc, ptype):

		frappe.throw(_("Not permitted to {0} ORC {1}").format(ptype, name), frappe.PermissionError)

	return doc
 
 
def _commission_amount(row):
	# Commission Amount = Qty x Rate / Value (Unit Rate, Value, or Percentage)
	ctype = row.get("commission_type")
	qty = flt(row.get("qty") or 1)
	rate_val = flt(row.get("rate_value") or 0)
	if ctype == "Percentage":
		return qty * (rate_val / 100.0)
	elif ctype == "Value":
		return rate_val
	return qty * rate_val


def match_orc_items(opportunity, items):
	"""Find the ORC line of each quotation / COF / opportunity item of an opportunity.

	Returns a list aligned with ``items``: {"orc_id", "orc_amount"} (amount is for the whole
	line) or None. Duplicate and cancelled ORCs are ignored; a submitted ORC wins over a
	draft, then the newest wins, so a repeated ORC is not counted twice.
	"""
	if not opportunity or not items:
		return [None] * len(items or [])

	rows = frappe.db.sql("""
		SELECT oi.name, oi.parent, oi.opportunity_item, oi.item_code, oi.qty, oi.commission_amount
		FROM `tabORC Item` oi
		JOIN `tabORC List` o ON o.name = oi.parent
		WHERE oi.parenttype = 'ORC List' AND o.opportunity_id = %s AND o.docstatus < 2
			AND IFNULL(o.workflow_state, '') NOT IN ('Duplicate', 'Cancelled')
			AND IFNULL(o.status, '') NOT IN ('Duplicate', 'Cancelled')
		ORDER BY o.docstatus DESC, o.creation DESC, oi.idx ASC
	""", opportunity, as_dict=True)

	used, out = set(), []
	for it in items:
		link, code, qty = it.get("opportunity_item"), it.get("item_code"), flt(it.get("qty") or 1)
		free = [r for r in rows if r.name not in used]
		# older ORCs were saved without opportunity_item: match those on item and quantity
		row = next((r for r in free if link and r.opportunity_item == link), None) or next(
			(r for r in free if r.item_code == code and flt(r.qty or 1) == qty and not (link and r.opportunity_item)), None
		)
		if row:
			used.add(row.name)
		out.append({"orc_id": row.parent, "orc_amount": flt(row.commission_amount)} if row else None)
	return out


def _tds_remaining(pan, name=None, on_date=None):
	"""Commission this PAN can still earn in the financial year before TDS starts.

	Counts every ORC of the PAN created in that year, except Duplicate and cancelled ones
	and the ORC being saved. Reads all of them, also those the user cannot open.
	"""
	pan = (pan or "").strip()
	if not pan:
		return flt(TDS_THRESHOLD)
	day = getdate(on_date)
	start = date(day.year if day.month >= 4 else day.year - 1, 4, 1)
	earned = frappe.db.sql("""
		SELECT SUM(sub_total) FROM `tabORC List`
		WHERE TRIM(pan_number) = %s AND creation >= %s AND creation < %s
			AND docstatus < 2 AND IFNULL(status, '') NOT IN ('Duplicate', 'Cancelled') AND name != %s
	""", (pan, start, date(start.year + 1, 4, 1), name or ""))[0][0]
	return max(flt(TDS_THRESHOLD) - flt(earned), 0.0)


@frappe.whitelist()
def get_tds_context(pan_number=None, name=None):
	"""TDS rule for a PAN: deduct `rate` once the ORC's sub total reaches `remaining`."""
	if not (frappe.has_permission(DT, "create") or frappe.has_permission(DT, "write")):
		frappe.throw(_("Not permitted"), frappe.PermissionError)
	created = frappe.db.get_value(DT, name, "creation") if name else None
	return {"rate": TDS_RATE, "remaining": _tds_remaining(pan_number, name, created)}


def _has_payment(name):
	return bool(name and frappe.db.exists("Journal Entry", {"orc_id": name, "docstatus": ("<", 2)}))


def _sync_balance(doc, old_grand=None):
	"""Balance follows the grand total until a payment is entered or someone types another balance."""
	balance = flt(doc.balance_amount)
	follows = not balance or (old_grand is not None and abs(balance - flt(old_grand)) < 0.01)
	if follows and not _has_payment(None if doc.is_new() else doc.name):
		doc.balance_amount = doc.grand_total


def _set_totals(doc):
	total_qty = 0
	sub_total = 0

	for row in doc.items:
		qty = flt(row.qty or 1)
		rate_val = flt(row.rate_value or 0)
		comm_amt = _commission_amount(row.as_dict())
		row.commission_amount = comm_amt

		# Ensure mandatory child table fields are never missing or None
		r = flt(row.rate or row.base_rate or rate_val or 0)
		row.rate = r

		br = flt(row.base_rate or r or rate_val or 0)
		row.base_rate = br

		ba = flt(row.base_amount or (qty * br) or 0)
		row.base_amount = ba

		if not flt(row.amount):
			row.amount = ba or (qty * r) or comm_amt

		total_qty += qty
		sub_total += comm_amt

	doc.total_qty = total_qty
	doc.sub_total = sub_total
	# TDS applies once the PAN's ORCs of the financial year, this one included, reach the threshold
	new = doc.is_new()
	if sub_total >= _tds_remaining(doc.pan_number, None if new else doc.name, None if new else doc.creation):
		doc.tds_tax = flt(sub_total * TDS_RATE, 2)
	else:
		doc.tds_tax = 0.0
	doc.grand_total = flt(sub_total - doc.tds_tax, 2)
 
 
# ----------------------------------------------------------------- timespan & helpers

def _resolve_timespan(span):
	if not span:
		return None, None
	span = str(span).strip().lower()
	today = date.today()
	year = today.year

	if span in ("today",):
		return str(today), str(today)
	elif span in ("yesterday",):
		y = today - timedelta(days=1)
		return str(y), str(y)
	elif span in ("tomorrow",):
		t = today + timedelta(days=1)
		return str(t), str(t)
	elif span in ("this week",):
		start = today - timedelta(days=today.weekday())
		end = start + timedelta(days=6)
		return str(start), str(end)
	elif span in ("last week",):
		start = today - timedelta(days=today.weekday() + 7)
		end = start + timedelta(days=6)
		return str(start), str(end)
	elif span in ("next week",):
		start = today - timedelta(days=today.weekday() - 7)
		end = start + timedelta(days=6)
		return str(start), str(end)
	elif span in ("this month",):
		start = date(year, today.month, 1)
		_, last_day = calendar.monthrange(year, today.month)
		return str(start), str(date(year, today.month, last_day))
	elif span in ("last month",):
		month = today.month - 1 or 12
		y = year if today.month > 1 else year - 1
		start = date(y, month, 1)
		_, last_day = calendar.monthrange(y, month)
		return str(start), str(date(y, month, last_day))
	elif span in ("next month",):
		month = today.month + 1 if today.month < 12 else 1
		y = year if today.month < 12 else year + 1
		start = date(y, month, 1)
		_, last_day = calendar.monthrange(y, month)
		return str(start), str(date(y, month, last_day))
	elif span in ("this fiscal year", "this year", "current fiscal year"):
		sy = year if today.month >= 4 else year - 1
		return f"{sy}-04-01", f"{sy + 1}-03-31"
	elif span in ("last fiscal year", "last year", "previous fiscal year"):
		sy = (year if today.month >= 4 else year - 1) - 1
		return f"{sy}-04-01", f"{sy + 1}-03-31"
	elif span in ("next fiscal year", "next year"):
		sy = (year if today.month >= 4 else year - 1) + 1
		return f"{sy}-04-01", f"{sy + 1}-03-31"
	elif span in ("this calendar year", "current calendar year"):
		return f"{year}-01-01", f"{year}-12-31"
	elif span in ("last calendar year", "previous calendar year"):
		return f"{year - 1}-01-01", f"{year - 1}-12-31"
	elif span == "next calendar year":
		return f"{year + 1}-01-01", f"{year + 1}-12-31"
	elif span.startswith("last ") and "day" in span:
		m = re.search(r"\d+", span)
		days = int(m.group(0)) if m else 30
		return str(today - timedelta(days=days)), str(today)
	elif span.startswith("next ") and "day" in span:
		m = re.search(r"\d+", span)
		days = int(m.group(0)) if m else 30
		return str(today), str(today + timedelta(days=days))
	return None, None


# ----------------------------------------------------------------- list

@frappe.whitelist()
def search_orc_ids(txt=""):
	if not frappe.has_permission(DT, "read"):
		frappe.throw(_("Not permitted to view ORC List"), frappe.PermissionError)
	q_trim = (txt or "").strip()
	or_filters = None
	if q_trim:
		like = f"%{q_trim}%"
		or_filters = [
			["name", "like", like],
			["customer_name", "like", like],
			["opportunity_id", "like", like],
			["sales_partner", "like", like],
		]
	rows = _orc_get_list(
		fields=["name", "customer_name", "opportunity_id"],
		or_filters=or_filters,
		order_by="modified desc",
		limit_page_length=50,
	)
	return [
		{
			"v": str(r.name),
			"t": r.name,
			"s": r.customer_name or r.opportunity_id or "",
		}
		for r in rows
	]


@frappe.whitelist()
def get_list_data(
	search=None,
	filters=None,
	ids=None,
	custs=None,
	customers=None,
	partners=None,
	sales_partners=None,
	status=None,
	adv_filters=None,
	start=0,
	page_length=20,
	order_by="modified desc",
	card=None,
):
	filters_list = []

	# Parse IDs
	if ids:
		ids_list = _parse(ids, [])
		if isinstance(ids_list, str):
			ids_list = [x.strip() for x in ids_list.split(",") if x.strip()]
		if ids_list:
			filters_list.append([DT, "name", "in", ids_list])

	# Parse Customers
	cust_val = customers or custs
	if cust_val:
		cust_list = _parse(cust_val, [])
		if isinstance(cust_list, str):
			cust_list = [x.strip() for x in cust_list.split(",") if x.strip()]
		if cust_list:
			filters_list.append([DT, "customer_name", "in", cust_list])

	# Parse Sales Partners
	sp_val = sales_partners or partners
	if sp_val:
		sp_list = _parse(sp_val, [])
		if isinstance(sp_list, str):
			sp_list = [x.strip() for x in sp_list.split(",") if x.strip()]
		if sp_list:
			filters_list.append([DT, "sales_partner", "in", sp_list])

	# Parse Status
	if status and str(status).strip() != "All":
		filters_list.append([DT, "status", "=", str(status).strip()])

	# Parse Advanced Filters
	if adv_filters:
		adv_list = _parse(adv_filters, []) or []
		for cond in adv_list:
			if not isinstance(cond, (list, tuple)) or len(cond) < 3:
				continue
			if len(cond) >= 4:
				dt = str(cond[0] or DT).strip()
				fn = str(cond[1]).strip()
				op = str(cond[2]).strip().lower()
				val = cond[3]
			elif ":" in str(cond[0]):
				parts = str(cond[0]).split(":", 1)
				dt, fn = parts[0].strip(), parts[1].strip()
				op = str(cond[1]).strip().lower()
				val = cond[2]
			else:
				dt = DT
				fn = str(cond[0]).strip()
				op = str(cond[1]).strip().lower()
				val = cond[2]

			op = OP_ALIAS_MAP.get(op, op)

			if op == "timespan":
				s_date, e_date = _resolve_timespan(val)
				if s_date and e_date:
					filters_list.append([dt, fn, "between", [s_date, e_date]])
			elif op == "fiscal year":
				fy_match = re.match(r"^(\d{4})-(\d{4})$", str(val).strip())
				if fy_match:
					s_date = f"{fy_match.group(1)}-04-01"
					e_date = f"{fy_match.group(2)}-03-31"
					filters_list.append([dt, fn, "between", [s_date, e_date]])
			elif op == "between":
				if isinstance(val, (list, tuple)) and len(val) >= 2:
					v0, v1 = val[0], val[1]
				elif isinstance(val, str) and "," in val:
					v0, v1 = [x.strip() for x in val.split(",", 1)]
				else:
					v0, v1 = val, ""
				filters_list.append([dt, fn, "between", [v0, v1]])
			elif op in ("in", "not in"):
				if isinstance(val, str):
					val_items = [x.strip() for x in val.split(",") if x.strip()]
				elif isinstance(val, (list, tuple)):
					val_items = list(val)
				else:
					val_items = [val]
				filters_list.append([dt, fn, op, val_items])
			elif op == "is":
				v_lower = str(val).lower()
				if v_lower in ("set", "not set"):
					filters_list.append([dt, fn, "is", v_lower])
			else:
				filters_list.append([dt, fn, op, val])

	# Legacy filters dict support
	f = _parse(filters, {}) or {}
	if isinstance(f, dict):
		for k in FILTER_KEYS:
			if f.get(k) and not any(cond[1] == k for cond in filters_list):
				filters_list.append([DT, k, "=", f[k]])

	or_filters = None
	if search:
		like = f"%{search}%"
		or_filters = [
			["name", "like", like],
			["customer_name", "like", like],
			["sales_partner", "like", like],
			["opportunity_id", "like", like],
		]

	# KPI cards: ORCs created this month until the user filters the list, then whatever the filters match.
	# (ORC List has no posting date, so the month is by creation, like the ORC List Report page.)
	if filters_list or or_filters:
		kpi_context, kpi_context_label, kpi_filters = "filtered", "Filtered", list(filters_list)
	else:
		today = getdate()
		month_end = today.replace(day=calendar.monthrange(today.year, today.month)[1])
		kpi_context, kpi_context_label = "this_month", f"This Month · {today.strftime('%b %Y')}"
		kpi_filters = [[DT, "creation", "between", [str(today.replace(day=1)), str(month_end)]]]
	kpis = _list_kpis(kpi_filters, or_filters)
	if card in KPI_CARD_FILTERS:  # list exactly the ORCs the card counted
		filters_list = [*kpi_filters, *KPI_CARD_FILTERS[card], [DT, "docstatus", "<", 2]]

	field, _sep, direction = (order_by or "modified desc").partition(" ")
	if field not in SORTABLE:
		field = "modified"
	direction = "asc" if direction.strip().lower() == "asc" else "desc"

	rows = _orc_get_list(
		fields=LIST_FIELDS,
		filters=filters_list,
		or_filters=or_filters,
		order_by=f"{field} {direction}",
		start=cint(start),
		page_length=cint(page_length) or 20,
	)

	total = len(_orc_get_list(filters=filters_list, or_filters=or_filters, pluck="name", limit_page_length=0))

	# Dynamic status counts
	all_statuses = _select_options(DT, "status") or ["Open", "Approved", "Waiting For Payment", "Payout", "Closed", "Duplicate"]
	perm_sql = get_user_orc_permission(frappe.session.user)
	where_perm = f"WHERE {perm_sql}" if perm_sql else ""
	status_counts = frappe.db.sql(f"SELECT status, COUNT(*) as cnt FROM `tab{DT}` {where_perm} GROUP BY status", as_dict=True)
	count_map = {row["status"]: row["cnt"] for row in status_counts}
	statuses_list = [
		{
			"status": st,
			"count": count_map.get(st, 0),
			"color": STATUS_COLORS.get(st, "#3b82f6"),
		}
		for st in all_statuses
	]

	out = {"rows": rows, "total": total, "statuses": statuses_list, "kpis": kpis}
	out.update(kpi_context=kpi_context, kpi_context_label=kpi_context_label)

	if cint(start) == 0:
		out["options"] = {
			"status": all_statuses,
			"company": sorted({c for c in _orc_get_list(pluck="company", limit_page_length=0) if c}),
			"sales_partner": sorted({p for p in _orc_get_list(pluck="sales_partner", limit_page_length=0) if p}),
		}

	return out
 
 
# ----------------------------------------------------------------- detail
 
@frappe.whitelist()
def get_customer_sales_team(customer_name):
	if not customer_name:
		return {"sales_person": None, "sales_team": []}
	cust = frappe.db.get_value("Customer", customer_name, ["name", "sales_person"], as_dict=True)
	if not cust:
		return {"sales_person": None, "sales_team": []}
	sp = cust.sales_person
	st = frappe.get_all(
		"Sales Team",
		filters={"parent": cust.name, "parenttype": "Customer"},
		fields=["sales_person", "team_name", "allocated_percentage", "contact_no", "mobile_no", "email_id"],
		order_by="idx asc"
	)
	if not sp and st:
		sp = st[0].get("sales_person")
	return {"sales_person": sp, "sales_team": st}


@frappe.whitelist()

def get_doc_detail(name):

	doc = _get_orc(name)

	cust_st_data = get_customer_sales_team(doc.customer_name) if getattr(doc, "customer_name", None) else {"sales_person": None, "sales_team": []}

	from renewal_module import access
	vf = access.visibility_field(DT)
	tf = access.teams_field(DT)
	doc_dict = doc.as_dict()
	doc_dict["owner_name"] = _uname(doc.owner)
	doc_dict["has_payment"] = _has_payment(doc.name)
	doc_dict["siq_visibility"] = (doc.get(vf) if vf else None) or "Private"
	if tf:
		doc_dict["siq_teams"] = frappe.get_all(
			"SaleIQ Record Team",
			filters={"parenttype": DT, "parent": doc.name, "parentfield": tf},
			fields=["team", "read", "write", "share"],
			order_by="idx asc",
		)
	else:
		doc_dict["siq_teams"] = []

	return {

		"doc": doc_dict,

		"can_write": has_orc_permission(doc, "write"),

		"can_share": has_orc_permission(doc, "share"),

		"transitions": _get_transitions(doc),

		"activity": _get_activity(name),

		"connections": _get_connections(doc),

		"customer_sales_team": cust_st_data.get("sales_team", []),

		"customer_sales_person": cust_st_data.get("sales_person"),

	}
 
 
@frappe.whitelist()
def get_form_meta():
	opts = _select_options(ITEM_DT, "commission_type")
	if not opts or len(opts) < 2:
		opts = ["Unit Rate", "Value"]
	return {
		"status": _select_options(DT, "status"),
		"commission_type": opts,
	}
 
 
def _get_transitions(doc):

	try:

		from frappe.model.workflow import get_transitions, get_workflow_name

		if not get_workflow_name(DT):

			return []

		return [{"action": t.get("action"), "next_state": t.get("next_state")} for t in get_transitions(doc)]

	except Exception:

		return []
 
 
def _get_activity(name):

	ref = {"reference_doctype": DT, "reference_name": name}
 
	feed = []
 
	# Notes and Calls -> Communication (medium Other / Phone)

	for c in frappe.get_all(

		"Communication",

		filters={**ref, "communication_medium": ["in", ["Phone", "Other"]], "communication_type": "Communication"},

		fields=["name", "subject", "content", "communication_medium", "communication_date", "owner"],

		order_by="communication_date desc",

	):

		feed.append({

			"kind": "Communication", "id": c.name,

			"type": "Call" if c.communication_medium == "Phone" else "Note",

			"title": c.subject, "text": strip_html(c.content or ""),

			"who": frappe.utils.get_fullname(c.owner), "when": c.communication_date,

			"status": "Completed",

		})
 
	# Tasks -> ToDo

	for t in frappe.get_all(

		"ToDo",

		filters={"reference_type": DT, "reference_name": name, "status": ["!=", "Cancelled"]},

		fields=["name", "description", "status", "date", "allocated_to", "creation"],

		order_by="creation desc",

	):

		feed.append({

			"kind": "ToDo", "id": t.name, "type": "Task",

			"title": strip_html(t.description or "")[:140], "text": "",

			"who": frappe.utils.get_fullname(t.allocated_to) if t.allocated_to else "",

			"when": t.date or t.creation,

			"status": "Completed" if t.status == "Closed" else "Scheduled",

		})
 
	# Appointments -> Event (linked through Event Participants)

	event_names = frappe.get_all(

		"Event Participants",

		filters={"reference_doctype": DT, "reference_docname": name},

		pluck="parent",

	)

	if event_names:

		for e in frappe.get_all(

			"Event",

			filters={"name": ["in", event_names], "status": ["!=", "Cancelled"]},

			fields=["name", "subject", "description", "starts_on", "status", "owner"],

		):

			feed.append({

				"kind": "Event", "id": e.name, "type": "Appointment",

				"title": e.subject, "text": strip_html(e.description or ""),

				"who": frappe.utils.get_fullname(e.owner), "when": e.starts_on,

				"status": "Completed" if e.status in ("Completed", "Closed") else "Scheduled",

			})
 
	feed.sort(key=lambda x: str(x.get("when") or ""), reverse=True)
 
	comments = [

		{"id": c.name, "who": frappe.utils.get_fullname(c.owner), "content": c.content, "when": c.creation}

		for c in frappe.get_all(

			"Comment",

			filters={**ref, "comment_type": "Comment"},

			fields=["name", "content", "owner", "creation"],

			order_by="creation desc",

		)

	]
 
	files = frappe.get_all(

		"File",

		filters={"attached_to_doctype": DT, "attached_to_name": name},

		fields=["name", "file_name", "file_url", "file_size", "owner", "creation"],

		order_by="creation desc",

	)

	for f in files:

		f["who"] = frappe.utils.get_fullname(f.owner)
 
	audit = [

		{"who": frappe.utils.get_fullname(a.owner), "text": a.subject, "detail": a.content or "", "when": a.creation}

		for a in frappe.get_all(

			"Activity Log",

			filters=ref,

			fields=["subject", "content", "owner", "creation"],

			order_by="creation desc",

			limit_page_length=100,

		)

	]

	# field-level changes Frappe records itself

	for v in frappe.get_all(

		"Version",

		filters={"ref_doctype": DT, "docname": name},

		fields=["data", "owner", "creation"],

		order_by="creation desc",

		limit_page_length=50,

	):

		try:

			data = json.loads(v.data or "{}")

		except Exception:

			continue

		changes = [f"{c[0]}: {c[1] or '—'} → {c[2] or '—'}" for c in data.get("changed", [])]

		if data.get("added") or data.get("removed") or data.get("row_changed"):

			changes.append("Items changed")

		if changes:

			audit.append({"who": frappe.utils.get_fullname(v.owner), "text": "Fields updated", "detail": "; ".join(changes), "when": v.creation})

	audit.sort(key=lambda x: str(x.get("when") or ""), reverse=True)
 
	return {"feed": feed, "comments": comments, "files": files, "audit": audit}
 
 
def _first_field(doctype, candidates):

	if not frappe.db.exists("DocType", doctype):

		return None

	meta = frappe.get_meta(doctype)

	for f in candidates:

		if meta.has_field(f):

			return f

	return None
 
 
def _get_connections(doc):
	out = []

	def add(label, doctype, names, filter_field=None, filter_value=None):
		out.append({
			"label": label, "doctype": doctype, "names": names, "count": len(names),
			"filter_field": filter_field, "filter_value": filter_value,
		})

	opp = doc.get("opportunity_id")
	add("Opportunity", "Opportunity", [opp] if opp else [], "name", opp)

	q_field = _first_field("Quotation", ["opportunity"]) or "opportunity"
	q_names = frappe.get_list("Quotation", filters={q_field: opp}, pluck="name") if (opp and q_field) else []
	add("Quotation", "Quotation", q_names, q_field, opp)

	cof_names = []
	if doc.get("cof_id"):
		cof_names = [doc.cof_id]
	elif q_names:
		cof_names = frappe.get_list("Customer Order Form", filters={"quotation_id": ["in", q_names]}, pluck="name")
	add("Customer Order Form", "Customer Order Form", cof_names, "quotation_id" if q_names else "name", q_names[0] if len(q_names) == 1 else (doc.get("cof_id") or None))

	# Journal Entry (linked to ORC via orc_id)
	je_names = frappe.get_list("Journal Entry", filters={"orc_id": doc.name}, pluck="name")
	add("Journal Entry", "Journal Entry", je_names, "orc_id", doc.name)

	return out
 
 
# ----------------------------------------------------------------- actions
 
@frappe.whitelist()

def apply_workflow_action(name, action):

	from frappe.model.workflow import apply_workflow
 
	doc = _get_orc(name)

	before = doc.get("workflow_state")

	doc = apply_workflow(doc.as_dict(), action)

	_log(name, f"Workflow: {action}", f"{before or '—'} → {doc.get('workflow_state')}")

	return {"workflow_state": doc.get("workflow_state"), "status": doc.get("status")}
 
 
@frappe.whitelist()

def set_status(name, status):

	doc = _get_orc(name, "write")

	if status not in _select_options(DT, "status"):

		frappe.throw(_("Invalid status {0}").format(status))

	old = doc.status

	if old == status:

		return status

	if doc.docstatus == 1:

		doc.db_set("status", status)  # submitted doc: update without re-validating

	else:

		doc.status = status

		doc.save()

	_log(name, "Status changed", f"{old or '—'} → {status}")

	return status
 
 
@frappe.whitelist()
def get_opportunity_context(opportunity_id):
	if not opportunity_id or not frappe.db.exists("Opportunity", opportunity_id):
		return {}

	opp = frappe.get_doc("Opportunity", opportunity_id)
	cust = opp.party_name if opp.opportunity_from == "Customer" else getattr(opp, "customer_name", "")
	company = opp.company or frappe.defaults.get_user_default("Company")

	cof_id = None
	sales_partner = getattr(opp, "custom_sales_partner", None) or getattr(opp, "sales_partner", None)
	contact_person = None
	pan_number = None

	# 1. Look for linked COF via Quotation
	cof_res = frappe.db.sql("""
		SELECT cof.name, cof.referral_sales_partner
		FROM `tabCustomer Order Form` cof
		JOIN `tabQuotation` qtn ON cof.quotation_id = qtn.name
		WHERE qtn.opportunity = %s
		ORDER BY cof.creation DESC LIMIT 1
	""", opportunity_id, as_dict=True)

	if cof_res:
		cof_id = cof_res[0].name
		if cof_res[0].referral_sales_partner and not sales_partner:
			sales_partner = cof_res[0].referral_sales_partner

	# 2. Check if an existing ORC has details for this opportunity
	prev_orc = frappe.db.get_value(
		"ORC List",
		{"opportunity_id": opportunity_id},
		["sales_partner", "contact_person", "cof_id", "pan_number"],
		as_dict=True,
	)
	if prev_orc:
		if not cof_id and prev_orc.cof_id:
			cof_id = prev_orc.cof_id
		if not sales_partner and prev_orc.sales_partner:
			sales_partner = prev_orc.sales_partner
		if prev_orc.contact_person:
			contact_person = prev_orc.contact_person
		if prev_orc.pan_number:
			pan_number = prev_orc.pan_number

	# 3. If sales_partner has bank_details, resolve contact_person and pan_number
	if sales_partner and (not contact_person or not pan_number):
		try:
			sp_doc = frappe.get_doc("Sales Partner", sales_partner)
			if getattr(sp_doc, "bank_details", None):
				first_bank = sp_doc.bank_details[0]
				if not contact_person and getattr(first_bank, "person", None):
					contact_person = first_bank.person
				if not pan_number and getattr(first_bank, "pan_number", None):
					pan_number = first_bank.pan_number
		except Exception:
			pass

	# 4. Standard ORC Items (where each.orc == 1)
	items = []
	for it in opp.items:
		if getattr(it, "orc", 0) == 1 or str(getattr(it, "orc", 0)) == "1":
			qty = flt(it.qty or 1)
			rate_val = flt(getattr(it, "rate_value", None) if getattr(it, "rate_value", None) not in (None, "") else getattr(it, "orc_amount", 0) or 0)
			ctype = getattr(it, "commission_type", None) or "Unit Rate"
			comm_amt = rate_val if ctype == "Value" else (qty * (rate_val / 100.0) if ctype == "Percentage" else qty * rate_val)
			rate = flt(it.rate or 0)
			base_rate = flt(it.base_rate or rate or 0)
			base_amount = flt(it.base_amount or (qty * base_rate) or 0)
			amount = flt(it.amount or (qty * rate) or base_amount or 0)

			items.append({
				"item_code": it.item_code or "",
				"item_name": it.item_name or "",
				"qty": qty,
				"rate_value": rate_val,
				"commission_type": ctype,
				"commission_amount": comm_amt,
				"rate": rate,
				"base_rate": base_rate,
				"base_amount": base_amount,
				"amount": amount,
				"opportunity_item": it.name or "",
			})

	# If no items explicitly flagged with orc == 1, fallback to opp items
	if not items and opp.items:
		for it in opp.items:
			qty = flt(it.qty or 1)
			rate_val = flt(getattr(it, "rate_value", None) if getattr(it, "rate_value", None) not in (None, "") else getattr(it, "orc_amount", 0) or 0)
			ctype = getattr(it, "commission_type", None) or "Unit Rate"
			comm_amt = rate_val if ctype == "Value" else (qty * (rate_val / 100.0) if ctype == "Percentage" else qty * rate_val)
			rate = flt(it.rate or 0)
			base_rate = flt(it.base_rate or rate or 0)
			base_amount = flt(it.base_amount or (qty * base_rate) or 0)
			amount = flt(it.amount or (qty * rate) or base_amount or 0)

			items.append({
				"item_code": it.item_code or "",
				"item_name": it.item_name or "",
				"qty": qty,
				"rate_value": rate_val,
				"commission_type": ctype,
				"commission_amount": comm_amt,
				"rate": rate,
				"base_rate": base_rate,
				"base_amount": base_amount,
				"amount": amount,
				"opportunity_item": it.name or "",
			})

	return {
		"customer_name": cust,
		"company": company,
		"cof_id": cof_id,
		"sales_partner": sales_partner,
		"contact_person": contact_person,
		"pan_number": pan_number,
		"items": items,
	}


@frappe.whitelist()
def save_orc(data):

	data = _parse(data, {})

	name = data.get("name")

	items = data.get("items") or []
 
	if not data.get("customer_name") or not data.get("company"):

		frappe.throw(_("Customer Name and Company are required"))

	if not [i for i in items if i.get("item_code")]:

		frappe.throw(_("Add at least one item"))
 
	if name:

		doc = _get_orc(name, "write")

		if doc.docstatus != 0:

			frappe.throw(_("{0} is submitted and cannot be edited").format(name))

	else:

		doc = frappe.new_doc(DT)
 
	if not name and not data.get("account_holder"):

		frappe.throw(_("Account Holder is required"))

	old_grand = flt(doc.grand_total) if name else None

	for f in HEADER_FIELDS:

		if f in data:

			doc.set(f, data.get(f))

	if doc.pan_number:

		doc.pan_number = doc.pan_number.strip().upper()
 
	existing_items_by_name = {it.name: it.as_dict() for it in doc.items if getattr(it, "name", None)} if name else {}
	existing_items_list = [it.as_dict() for it in doc.items] if name else []

	doc.set("items", [])
	for idx, i in enumerate(items):
		if not i.get("item_code"):
			continue
		orig = existing_items_by_name.get(i.get("name"))
		if not orig and idx < len(existing_items_list):
			orig = existing_items_list[idx]

		qty = flt(i.get("qty") or 1)
		rate_val = flt(i.get("rate_value") or 0)
		ctype = i.get("commission_type") or "Unit Rate"

		orig_rate = flt(orig.get("rate")) if orig else 0
		orig_base_rate = flt(orig.get("base_rate")) if orig else 0
		rate = flt(i.get("rate") or orig_rate or rate_val or 0)
		base_rate = flt(i.get("base_rate") or orig_base_rate or rate or 0)
		base_amount = flt(i.get("base_amount") or (orig and orig.get("base_amount")) or (qty * base_rate) or 0)
		amount = flt(i.get("amount") or (orig and orig.get("amount")) or (qty * rate) or base_amount or 0)

		row_data = {
			"item_code": i.get("item_code"),
			"item_name": i.get("item_name") or (orig and orig.get("item_name")) or "",
			"qty": qty,
			"rate": rate,
			"base_rate": base_rate,
			"base_amount": base_amount,
			"amount": amount,
			"rate_value": rate_val,
			"commission_type": ctype,
			"opportunity_item": i.get("opportunity_item") or (orig and orig.get("opportunity_item")) or "",
		}
		if orig:
			for extra in ("uom", "brand", "item_group", "description", "opportunity_item", "sales_stage", "expected_date", "forecast", "opportunity_type", "renewal_id", "purchase_rate", "purchase_amount", "supplier", "margin"):
				if orig.get(extra) is not None and extra not in row_data:
					row_data[extra] = orig.get(extra)
		doc.append("items", row_data)

	_set_totals(doc)
	_sync_balance(doc, old_grand)

	if name:
		doc.save()
		_log(doc.name, "ORC edited", f"Grand Total {doc.grand_total}")
	else:
		doc.insert()
		_log(doc.name, "ORC created", f"From {doc.opportunity_id or 'manual entry'}")

	return doc.name


@frappe.whitelist()
def update_orc_field(name, fieldname, value):
	doc = _get_orc(name, "write")
	if doc.docstatus != 0:
		frappe.throw(_("{0} is submitted and cannot be edited").format(name))
	if fieldname not in HEADER_FIELDS:
		frappe.throw(_("Field {0} cannot be edited").format(fieldname))
	old_val = doc.get(fieldname)
	doc.set(fieldname, value)
	if fieldname == "pan_number" and doc.pan_number:
		doc.pan_number = doc.pan_number.strip().upper()
	old_grand = flt(doc.grand_total)
	_set_totals(doc)
	if fieldname != "balance_amount":
		_sync_balance(doc, old_grand)
	doc.save()
	_log(doc.name, "Field updated", f"{fieldname}: {old_val} → {value}")
	return get_doc_detail(name)


@frappe.whitelist()
def save_orc_items(name, items):
	items = _parse(items, [])
	doc = _get_orc(name, "write")
	if doc.docstatus != 0:
		frappe.throw(_("{0} is submitted and cannot be edited").format(name))

	existing_items_by_name = {it.name: it.as_dict() for it in doc.items if getattr(it, "name", None)}
	existing_items_list = [it.as_dict() for it in doc.items]

	doc.set("items", [])
	for idx, i in enumerate(items):
		if not i.get("item_code"):
			continue

		orig = existing_items_by_name.get(i.get("name"))
		if not orig and idx < len(existing_items_list):
			orig = existing_items_list[idx]

		qty = flt(i.get("qty") or 1)
		rate_val = flt(i.get("rate_value") or 0)
		ctype = i.get("commission_type") or "Unit Rate"

		orig_rate = flt(orig.get("rate")) if orig else 0
		orig_base_rate = flt(orig.get("base_rate")) if orig else 0
		rate = flt(i.get("rate") or orig_rate or rate_val or 0)
		base_rate = flt(i.get("base_rate") or orig_base_rate or rate or 0)
		base_amount = flt(i.get("base_amount") or (orig and orig.get("base_amount")) or (qty * base_rate) or 0)
		amount = flt(i.get("amount") or (orig and orig.get("amount")) or (qty * rate) or base_amount or 0)

		row_data = {
			"item_code": i.get("item_code"),
			"item_name": i.get("item_name") or (orig and orig.get("item_name")) or "",
			"qty": qty,
			"rate": rate,
			"base_rate": base_rate,
			"base_amount": base_amount,
			"amount": amount,
			"rate_value": rate_val,
			"commission_type": ctype,
		}

		if orig:
			for extra in ("uom", "brand", "item_group", "description", "opportunity_item", "sales_stage", "expected_date", "forecast", "opportunity_type", "renewal_id", "purchase_rate", "purchase_amount", "supplier", "margin"):
				if orig.get(extra) is not None and extra not in row_data:
					row_data[extra] = orig.get(extra)

		doc.append("items", row_data)

	old_grand = flt(doc.grand_total)
	_set_totals(doc)
	_sync_balance(doc, old_grand)
	doc.save()
	_log(doc.name, "Items updated", f"Total items: {len(doc.items)}, Grand Total: {doc.grand_total}")
	return get_doc_detail(name)
 
 
@frappe.whitelist()

def add_activity(name, activity_type, subject, description=None, date=None):

	doc = _get_orc(name)

	subject = (subject or "").strip()

	if not subject:

		frappe.throw(_("Subject is required"))
 
	if activity_type in ("Note", "Call"):

		frappe.get_doc({

			"doctype": "Communication",

			"communication_type": "Communication",

			"communication_medium": "Phone" if activity_type == "Call" else "Other",

			"subject": subject,

			"content": description or subject,

			"sent_or_received": "Sent",

			"communication_date": now_datetime(),

			"reference_doctype": DT,

			"reference_name": doc.name,

			"status": "Linked",

		}).insert(ignore_permissions=True)

	elif activity_type == "Task":

		frappe.get_doc({

			"doctype": "ToDo",

			"description": subject + (f"<br>{description}" if description else ""),

			"reference_type": DT,

			"reference_name": doc.name,

			"allocated_to": frappe.session.user,

			"date": getdate(date) if date else None,

			"status": "Open",

		}).insert(ignore_permissions=True)

	elif activity_type == "Appointment":

		frappe.get_doc({

			"doctype": "Event",

			"subject": subject,

			"description": description,

			"starts_on": date or now_datetime(),

			"event_type": "Private",

			"status": "Open",

			"event_participants": [{"reference_doctype": DT, "reference_docname": doc.name}],

		}).insert(ignore_permissions=True)

	else:

		frappe.throw(_("Unknown activity type {0}").format(activity_type))
 
	_log(doc.name, f"{activity_type} added", subject)

	return _get_activity(doc.name)
 
 
@frappe.whitelist()

def complete_activity(name, kind, activity_id):

	_get_orc(name)

	if kind == "ToDo":

		frappe.db.set_value("ToDo", activity_id, "status", "Closed")

	elif kind == "Event":

		frappe.db.set_value("Event", activity_id, "status", "Completed")

	else:

		frappe.throw(_("This activity cannot be completed"))

	_log(name, "Activity completed", f"{kind} {activity_id}")

	return _get_activity(name)
 
 
@frappe.whitelist()

def add_comment(name, content):

	doc = _get_orc(name)

	if not strip_html(content or "").strip():

		frappe.throw(_("Comment is empty"))

	doc.add_comment("Comment", content)

	return _get_activity(name)
 
 
@frappe.whitelist()

def log_attachment(name, file_name):

	_get_orc(name)

	_log(name, "File attached", file_name)

	return _get_activity(name)
 
 
@frappe.whitelist()
def get_orc_activities(parent):
	if not parent:
		return {"notes": [], "calls": [], "appointments": [], "tasks": [], "comments": []}

	parent_str = str(parent).strip()

	# CRM Notes
	notes = frappe.get_all(
		"CRM Note",
		filters={"parent": parent_str},
		fields=["name", "note", "added_by", "added_on"],
		order_by="added_on desc",
	)

	# Calls: either Call List referencing ORC List, or Communication phone/call
	calls = frappe.db.sql("""
		SELECT cl.name, cl.owner, cl.creation, cl.subject, cl.status, cl.start_date, cl.start_timing,
			cl.direction, cl.name1, cl.contact, cl.description,
			CONCAT_WS(' ', NULLIF(c.first_name, ''), NULLIF(c.last_name, '')) AS contact_name
		FROM `tabCall List` cl
		LEFT JOIN `tabContact` c ON c.name = cl.contact
		WHERE cl.reference = 'ORC List' AND cl.reference_to = %(parent)s
		ORDER BY cl.creation DESC
		LIMIT 100
	""", {"parent": parent_str}, as_dict=True)

	# Also include Communication calls if any exist
	comm_calls = frappe.get_all(
		"Communication",
		filters={"reference_doctype": DT, "reference_name": parent_str, "communication_medium": "Phone", "communication_type": "Communication"},
		fields=["name", "subject", "content", "communication_date", "owner"],
		order_by="communication_date desc",
		limit_page_length=50
	)
	for cc in comm_calls:
		calls.append({
			"name": cc.name,
			"owner": cc.owner,
			"creation": cc.communication_date,
			"subject": cc.subject,
			"status": "Completed",
			"start_date": str(cc.communication_date)[:10] if cc.communication_date else None,
			"start_timing": str(cc.communication_date)[11:16] if cc.communication_date and len(str(cc.communication_date)) > 10 else None,
			"direction": "Outbound",
			"description": strip_html(cc.content or ""),
			"_from_comm": True,
		})

	# Appointments: Appointment referencing ORC List or Event participants
	appointments = frappe.db.sql("""
		SELECT name, owner, creation, subject, status, scheduled_time, customer_phone_number, customer_email, customer_details
		FROM `tabAppointment`
		WHERE (reference = 'ORC List' AND reference_to = %(parent)s)
		ORDER BY creation DESC
		LIMIT 100
	""", {"parent": parent_str}, as_dict=True)

	event_names = frappe.get_all("Event Participants", filters={"reference_doctype": DT, "reference_docname": parent_str}, pluck="parent")
	if event_names:
		evts = frappe.get_all("Event", filters={"name": ["in", event_names], "status": ["!=", "Cancelled"]},
			fields=["name", "subject", "description", "starts_on", "status", "owner"], limit_page_length=50)
		for e in evts:
			appointments.append({
				"name": e.name,
				"owner": e.owner,
				"creation": e.starts_on,
				"subject": e.subject,
				"status": "Closed" if e.status in ("Completed", "Closed") else "Open",
				"scheduled_time": e.starts_on,
				"details": strip_html(e.description or ""),
				"_from_event": True,
			})

	# Tasks: Task referencing ORC List or ToDo
	tasks = frappe.db.sql("""
		SELECT name, owner, creation, subject, status, priority, exp_end_date, description
		FROM `tabTask`
		WHERE (reference = 'ORC List' AND reference_to = %(parent)s)
		ORDER BY creation DESC
		LIMIT 100
	""", {"parent": parent_str}, as_dict=True)

	todos = frappe.get_all("ToDo", filters={"reference_type": DT, "reference_name": parent_str, "status": ["!=", "Cancelled"]},
		fields=["name", "description", "status", "date", "allocated_to", "creation"], limit_page_length=50)
	for t in todos:
		tasks.append({
			"name": t.name,
			"owner": t.allocated_to or frappe.session.user,
			"creation": t.creation,
			"subject": strip_html(t.description or "")[:140],
			"status": "Completed" if t.status == "Closed" else "Open",
			"priority": "Medium",
			"exp_end_date": t.date or t.creation,
			"description": t.description or "",
			"_from_todo": True,
		})

	# Comments
	comments = frappe.db.sql("""
		SELECT name, content, comment_type, owner, creation
		FROM `tabComment`
		WHERE reference_doctype = 'ORC List' AND reference_name = %(parent)s AND comment_type = 'Comment'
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
def add_orc_note(parent, note):
	if not parent:
		frappe.throw(_("ORC is required"))
	row = frappe.get_doc({
		"doctype": "CRM Note",
		"note": note,
		"added_by": frappe.session.user,
		"added_on": frappe.utils.now_datetime(),
		"parenttype": "ORC List",
		"parentfield": "notes",
		"parent": parent,
	})
	row.insert(ignore_permissions=True)
	return {
		"name": row.name,
		"note": row.note,
		"added_by": row.added_by,
		"added_on": str(row.added_on),
		"doctype": "CRM Note",
		"parent": parent,
		"parenttype": "ORC List",
		"parentfield": "notes",
	}


@frappe.whitelist()
def update_orc_note(name, note):
	if not name:
		frappe.throw(_("Note name is required"))
	frappe.db.set_value("CRM Note", name, "note", note)
	return {"name": name, "note": note}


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


def _ensure_orc_access_fields():
	"""Ensure siq_visibility and siq_teams custom fields exist on ORC List."""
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
def set_orc_visibility(name, visibility, teams=None):
	"""Team & Access card: change Visibility (Private / Team / Global) and Teams with permissions on one ORC."""
	from renewal_module import access

	if visibility not in ("Private", "Team", "Global"):
		frappe.throw(_("Pick Private, Team or Global"))

	doc = frappe.get_doc(DT, name)
	user_curr = frappe.session.user
	if not (has_orc_permission(doc, "write", user_curr) or has_orc_permission(doc, "share", user_curr)):
		frappe.throw(_("You cannot change access on {0}").format(name), frappe.PermissionError)

	vf, tf = _ensure_orc_access_fields()
	if not vf or not tf:
		frappe.throw(_("Could not configure Visibility and Teams fields on ORC List"))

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
		frappe.log_error(frappe.get_traceback(), "Failed to propagate access for ORC List " + str(name))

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
	doc = _get_orc(name, "write")
	if not to_user or not frappe.db.exists("User", {"name": to_user, "enabled": 1}):
		return {"teams": [], "gets": [], "loses": []}
	current_owner = doc.owner or ""
	old, new = _chain_people(current_owner), _chain_people(to_user)
	keep = cint(keep_access)
	return {
		"teams": list(access.user_teams(to_user, access.employee_of(to_user)).keys()),
		"gets": [_uname(u) for u in new if u not in old],
		"loses": [_uname(u) for u in old if u not in new and not (keep and u == current_owner)],
	}


@frappe.whitelist()
def reassign_orc(name, to_user, keep_access=0, reason=None):
	"""Change the owner of one ORC. Keep access = share it with the old owner."""
	doc = _get_orc(name, "write")
	if not frappe.db.exists("User", {"name": to_user, "enabled": 1, "user_type": "System User"}):
		frappe.throw(_("Pick an active user"))

	old_user = doc.owner or ""
	if to_user == old_user:
		frappe.throw(_("{0} already owns this ORC").format(_uname(old_user)))

	frappe.db.set_value(DT, name, "owner", to_user)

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
	return {"owner": to_user, "owner_name": _uname(to_user)}


@frappe.whitelist()
def get_orc_shares(name):
	"""Shared with + Pre-sales: people this ORC is shared with and their designation."""
	from renewal_module import access
	doc = _get_orc(name, "read")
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
		if not r.user or r.user == doc.owner:
			if r.user == doc.owner:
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
def share_orc(name, user, write=0, share=0, credit=0):
	"""Add person / change: share it (Read always, Edit and Share optional)."""
	doc = frappe.get_doc(DT, name)
	user_curr = frappe.session.user
	if not (has_orc_permission(doc, "write", user_curr) or has_orc_permission(doc, "share", user_curr)):
		frappe.throw(_("You cannot share {0}").format(name), frappe.PermissionError)
	if not frappe.db.exists("User", {"name": user, "enabled": 1}):
		frappe.throw(_("Pick an active user"))

	if user == doc.owner:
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
	return get_orc_shares(name)


@frappe.whitelist()
def unshare_orc(name, user):
	"""Stop sharing this ORC with a user."""
	doc = frappe.get_doc(DT, name)
	user_curr = frappe.session.user
	if not (has_orc_permission(doc, "write", user_curr) or has_orc_permission(doc, "share", user_curr)):
		frappe.throw(_("You cannot unshare {0}").format(name), frappe.PermissionError)
	try:
		frappe.share.remove(DT, name, user, flags={"ignore_share_permission": True})
	except Exception:
		frappe.db.delete("DocShare", {"share_doctype": DT, "share_name": name, "user": user})
	msg = _("Stopped sharing with {0}").format(_uname(user))
	doc.add_comment("Info", msg)
	_log(name, "Access unshared", msg)
	return get_orc_shares(name)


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
	"""Team & Access card: reports to, sales team, customer teams and brands for one ORC."""
	from renewal_module import access
	doc = _get_orc(name, "read")

	owner_user = doc.owner or ""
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
	opp_name = doc.get("opportunity_id")
	if opp_name and frappe.db.exists("Opportunity", opp_name):
		odoc = frappe.get_doc("Opportunity", opp_name)
		for row in odoc.get("sales_team") or []:
			sp = getattr(row, "sales_person", "") or ""
			sp_label = frappe.db.get_value("Sales Person", sp, "sales_person_name") or sp
			pct = flt(getattr(row, "allocated_percentage", getattr(row, "incentives", 0)))
			sales_rows.append({"name": sp_label, "pct": pct})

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
	"""Footer: everyone who can open this ORC, and why."""
	from renewal_module import access
	doc = _get_orc(name, "read")
	vf = access.visibility_field(DT)
	vis = ((doc.get(vf) if vf else None) or "Private").strip()

	owner_user = doc.owner or ""
	owner_name = _uname(owner_user)

	out = []
	seen = set()

	if owner_user and frappe.db.get_value("User", owner_user, "enabled"):
		out.append({
			"user": owner_user,
			"name": owner_name,
			"why": "Own record",
			"detail": "ORC Owner",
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

 