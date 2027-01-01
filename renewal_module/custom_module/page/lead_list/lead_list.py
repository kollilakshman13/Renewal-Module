import json

import frappe
from frappe import _
from frappe.utils import cint, flt, nowdate, getdate, date_diff, add_days, get_first_day, add_months, strip_html


# ---------------------------------------------------------------------------
# Leads page (route: lead-list)
#   lead-list            -> list
#   lead-list/new        -> new lead wizard (frappe.route_options = { br: "BR-26-0001" } to prefill)
#   lead-list/LD-26-0030 -> one lead
#
# Works on the standard Lead doctype. Optional custom fields on Lead (used when present):
#   business_requirement (Link Business Requirement), interested_in (Small Text),
#   temperature (Select, e.g. Cold/Warm/Hot), expected_value (Currency),
#   next_follow_up (Date), follow_up_type (Select), customer (Link Customer),
#   lost_reason (Small Text), opportunity (Link Opportunity)
# ---------------------------------------------------------------------------

TABS = {
	"New": ["Lead", "Open"],
	"Contacted": ["Replied"],
	"Interested": ["Interested"],
	"Converted": ["Converted", "Opportunity", "Quotation"],
	"Lost": ["Lost Quotation", "Do Not Contact"],
}
CLOSED = TABS["Converted"] + TABS["Lost"]
# used only when Lead has no Select field with options for these
DEFAULT_FOLLOW_TYPES = ["Call", "Meeting", "Email", "Site visit", "Demo", "Send proposal", "WhatsApp"]
DEFAULT_TEMPERATURES = ["Cold", "Warm", "Hot"]
MANAGER_ROLES = ("Sales Manager", "System Manager")


def _has(doctype, fieldname):
	try:
		return frappe.get_meta(doctype).has_field(fieldname)
	except Exception:
		return False


def _opt(doctype, fieldname, wanted):
	"""Return wanted if it is a valid option of a Select field (or the field is not a Select)."""
	try:
		df = frappe.get_meta(doctype).get_field(fieldname)
	except Exception:
		return None
	if not df:
		return None
	if df.fieldtype != "Select":
		return wanted
	opts = [o.strip() for o in (df.options or "").split("\n")]
	return wanted if wanted in opts else None


def _set(doc, fieldname, value, select=False):
	if not _has(doc.doctype, fieldname):
		return False
	if select:
		value = _opt(doc.doctype, fieldname, value)
		if value is None:
			return False
	doc.set(fieldname, value)
	return True


def _field_options(fieldname, fallback):
	"""Options of a Select field on Lead (as set in Customize Form); fallback when the field is missing or not a Select."""
	try:
		df = frappe.get_meta("Lead").get_field(fieldname)
	except Exception:
		df = None
	if df and df.fieldtype == "Select":
		opts = [o.strip() for o in (df.options or "").split("\n") if o.strip()]
		if opts:
			return opts
	return list(fallback)


def _follow_types():
	return _field_options("follow_up_type", DEFAULT_FOLLOW_TYPES)


def _temperatures():
	return _field_options("temperature", DEFAULT_TEMPERATURES)


def _default_temperature():
	t = _temperatures()
	return "Warm" if "Warm" in t else (t[len(t) // 2] if t else "")


def _lead_lines(ld):
	"""Requirement lines of the BR that this lead is for (Lead.br_lines, e.g. "L1,L3"); empty = not recorded."""
	return [x.strip() for x in (ld.get("br_lines") or "").split(",") if x.strip()]


def _user_name(u):
	if not u:
		return ""
	return frappe.db.get_value("User", u, "full_name") or u


def _initials(name):
	parts = [p for p in (name or "").replace(".", " ").split() if p]
	return ((parts[0][0] if parts else "?") + (parts[1][0] if len(parts) > 1 else "")).upper()


def _is_manager():
	return bool(set(frappe.get_roles()) & set(MANAGER_ROLES))


def _tab_of(lead):
	st = lead.get("status") or "Lead"
	if st in TABS["Converted"]:
		return "Converted"
	if st in TABS["Lost"]:
		return "Lost"
	if (lead.get("qualification_status") or "") == "Qualified":
		return "Qualified"
	for k in ("Interested", "Contacted", "New"):
		if st in TABS[k]:
			return k
	return "New"


def _select_fields():
	base = ["name", "lead_name", "company_name", "status", "source", "lead_owner", "email_id",
		"mobile_no", "city", "state", "creation", "modified", "qualification_status"]
	opt = ["business_requirement", "interested_in", "temperature", "expected_value", "next_follow_up",
		"follow_up_type", "customer", "opportunity"]
	return [f for f in base if f in ("name", "creation", "modified") or _has("Lead", f)] + [f for f in opt if _has("Lead", f)]


def _open_followups(names):
	"""Earliest open follow-up (ToDo) per lead: {lead: {date, description}}."""
	if not names:
		return {}
	out = {}
	for t in frappe.get_all("ToDo",
		filters={"reference_type": "Lead", "reference_name": ["in", names], "status": "Open"},
		fields=["reference_name", "date", "description"], order_by="date asc", limit_page_length=0):
		if t.reference_name not in out:
			out[t.reference_name] = {"date": str(t.date or ""), "description": frappe.utils.strip_html(t.description or "")[:80]}
	return out


def _source_ref(lead):
	"""Show where a lead came from: the BR's source document when there is one."""
	br = lead.get("business_requirement")
	if br and frappe.db.exists("Business Requirement", br):
		v = frappe.db.get_value("Business Requirement", br, "*", as_dict=True) or {}
		return v.get("source") or lead.get("source") or "", v.get("source_ref") or v.get("source_name") or br
	return lead.get("source") or "", ""


ADV_OPS = ("=", "!=", ">", "<", ">=", "<=", "like", "not like", "between", "is")
ADV_STD = ("name", "owner", "creation", "modified", "lead_owner")


def _adv_filters(adv):
	"""Advanced filter rows [[field, op, value], ...] -> safe frappe filters. Unknown fields/operators are skipped."""
	out = []
	if not isinstance(adv, list):
		return out
	meta = frappe.get_meta("Lead")
	for row in adv:
		if not isinstance(row, (list, tuple)) or len(row) != 3:
			continue
		f, op, v = row
		op = str(op or "").lower()
		if op not in ADV_OPS or not f:
			continue
		if f not in ADV_STD and not meta.has_field(f):
			continue
		if f in ("creation", "modified") and op in ("=", "between"):
			# date-only value on a datetime column: compare whole days
			if op == "=":
				out.append([f, "between", [v, v]])
				continue
		if op in ("like", "not like"):
			v = str(v or "")
			if "%" not in v:
				v = f"%{v}%"
		elif op == "is":
			v = "not set" if str(v).lower() == "not set" else "set"
		elif op == "between":
			if not isinstance(v, (list, tuple)) or len(v) != 2 or not v[0] or not v[1]:
				continue
			v = [v[0], v[1]]
		out.append([f, op, v])
	return out


# ---------------------------------------------------------------------------
# LIST
# ---------------------------------------------------------------------------
@frappe.whitelist()
def get_lead_list(tab="All", filters=None, start=0, page_len=20, sort="creation desc"):
	if isinstance(filters, str):
		filters = json.loads(filters or "{}")
	filters = filters or {}
	fields = _select_fields()

	cond = []
	if filters.get("owner") and _has("Lead", "lead_owner"):
		cond.append(["lead_owner", "=", filters["owner"]])
	if filters.get("source") and _has("Lead", "source"):
		cond.append(["source", "=", filters["source"]])
	if filters.get("temperature") and _has("Lead", "temperature"):
		cond.append(["temperature", "=", filters["temperature"]])
	if filters.get("id"):
		cond.append(["name", "like", f"%{filters['id']}%"])
	cond.extend(_adv_filters(filters.get("adv")))
	or_cond = []
	q = (filters.get("q") or filters.get("company") or "").strip()
	if q:
		for f in ("company_name", "lead_name", "email_id", "mobile_no", "name"):
			if f == "name" or _has("Lead", f):
				or_cond.append([f, "like", f"%{q}%"])

	# get_list (not get_all) applies the same permission rules as the Lead list in Desk:
	# your team / reports-to logic from hooks.py, User Permissions and shared leads.
	rows = frappe.get_list("Lead", filters=cond, or_filters=or_cond or None, fields=fields,
		order_by="creation desc", limit_page_length=0)

	fu = _open_followups([r.name for r in rows])
	today = getdate(nowdate())
	counts = {k: 0 for k in ("All", "New", "Contacted", "Interested", "Qualified", "Converted", "Lost")}
	items = []
	for r in rows:
		t = _tab_of(r)
		counts["All"] += 1
		counts[t] += 1
		nf = r.get("next_follow_up")
		nf_txt = ""
		if fu.get(r.name):
			nf = fu[r.name]["date"] or nf
			nf_txt = fu[r.name]["description"]
		if filters.get("follow_up"):
			d = getdate(nf) if nf else None
			want = filters["follow_up"]
			if want == "overdue" and not (d and d < today and t not in ("Converted", "Lost")):
				continue
			if want == "today" and not (d and d == today):
				continue
			if want == "week" and not (d and 0 <= date_diff(d, today) <= 7):
				continue
			if want == "none" and d:
				continue
		if tab and tab != "All" and t != tab:
			continue
		src, src_ref = _source_ref(r)
		items.append({
			"name": r.name,
			"lead_name": r.get("lead_name") or "",
			"company_name": r.get("company_name") or r.get("lead_name") or r.name,
			"customer": r.get("customer") or "",
			"city": r.get("city") or "",
			"state": r.get("state") or "",
			"status": r.get("status") or "",
			"tab": t,
			"interested_in": r.get("interested_in") or "",
			"business_requirement": r.get("business_requirement") or "",
			"source": src,
			"source_ref": src_ref or (r.get("email_id") or ""),
			"temperature": r.get("temperature") or "",
			"expected_value": flt(r.get("expected_value")),
			"next_follow_up": str(nf or ""),
			"next_follow_up_text": nf_txt or (r.get("follow_up_type") or ""),
			"opportunity": r.get("opportunity") or "",
			"owner": r.get("lead_owner") or "",
			"owner_name": _user_name(r.get("lead_owner")),
			"creation": str(r.creation),
		})

	# KPIs (on all leads, not the tab)
	open_rows = [r for r in rows if _tab_of(r) not in ("Converted", "Lost")]
	month_start = get_first_day(today)
	due = overdue = 0
	for r in open_rows:
		d = (fu.get(r.name) or {}).get("date") or r.get("next_follow_up")
		if d:
			d = getdate(d)
			if d <= today:
				due += 1
			if d < today:
				overdue += 1
	conv_month = 0
	for r in rows:
		if _tab_of(r) == "Converted":
			if r.modified and getdate(r.modified) >= month_start:
				conv_month += 1
	since = add_days(today, -90)
	recent = [r for r in rows if getdate(r.creation) >= getdate(since)]
	recent_conv = [r for r in recent if _tab_of(r) == "Converted"]
	kpis = {
		"open": len(open_rows),
		"added_month": len([r for r in rows if getdate(r.creation) >= month_start]),
		"expected": sum(flt(r.get("expected_value")) for r in open_rows),
		"due": due,
		"overdue": overdue,
		"converted_month": conv_month,
		"conv_rate": round(100.0 * len(recent_conv) / len(recent)) if recent else 0,
	}

	start, page_len = cint(start), cint(page_len) or 20
	return {
		"rows": items[start:start + page_len],
		"total": len(items),
		"counts": counts,
		"kpis": kpis,
		"owners": _visible_owner_options(),
		"sources": frappe.get_all("Lead Source", pluck="name") if frappe.db.exists("DocType", "Lead Source") else [],
		"has": {f: _has("Lead", f) for f in ("temperature", "expected_value", "interested_in", "business_requirement")},
		"temperatures": _temperatures(),
	}


def _visible_owner_options():
	"""Owner filter: only owners of leads this user is allowed to see."""
	if not _has("Lead", "lead_owner"):
		return []
	users = [u for u in frappe.get_list("Lead", fields=["lead_owner"], distinct=True,
		limit_page_length=0, pluck="lead_owner") if u]
	return sorted([{"user": u, "name": _user_name(u)} for u in set(users)], key=lambda x: (x["name"] or "").lower())


def _owner_options():
	rows = frappe.db.sql("""
		SELECT DISTINCT u.name, u.full_name FROM `tabUser` u
		INNER JOIN `tabHas Role` hr ON hr.parent = u.name AND hr.parenttype = 'User'
		WHERE u.enabled = 1 AND u.user_type = 'System User' AND hr.role IN ('Sales User', 'Sales Manager')
		ORDER BY u.full_name
	""", as_dict=True)
	return [{"user": r.name, "name": r.full_name or r.name} for r in rows]


# ---------------------------------------------------------------------------
# NEW
# ---------------------------------------------------------------------------
@frappe.whitelist()
def get_new_context(br=None, lines=None):
	out = {
		"me": frappe.session.user,
		"me_name": _user_name(frappe.session.user),
		"owners": _owner_options(),
		"sources": frappe.get_all("Lead Source", pluck="name") if frappe.db.exists("DocType", "Lead Source") else [],
		"industries": frappe.get_all("Industry Type", pluck="name") if frappe.db.exists("DocType", "Industry Type") else [],
		"follow_types": _follow_types(),
		"temperatures": _temperatures(),
		"default_temperature": _default_temperature(),
		"has": {f: _has("Lead", f) for f in ("business_requirement", "interested_in", "temperature", "expected_value",
			"next_follow_up", "follow_up_type", "customer")},
		"br": None,
	}
	if br and frappe.db.exists("Business Requirement", br):
		d = frappe.get_doc("Business Requirement", br)
		is_prospect = d.get("party_type") == "Prospect"
		cust = d.get("customer") or ""
		cust_name = d.get("prospect_name") if is_prospect else (frappe.db.get_value("Customer", cust, "customer_name") if cust else "")
		if isinstance(lines, str):
			lines = json.loads(lines or "null")
		sel = set(lines or [])
		reqs = [l for l in (d.get("requirements") or []) if l.get("need") and (not sel or (l.get("line_id") or f"L{l.idx}") in sel)]
		line_ids = [l.get("line_id") or f"L{l.idx}" for l in reqs]
		lines = [l.get("need") for l in reqs]
		def _in_sel(p):
			pl = [x.strip() for x in (p.get("lines") or "").split(",") if x.strip()]
			return not sel or not pl or bool(set(pl) & sel)
		value = sum(flt(p.get("amount") or (flt(p.get("qty")) * flt(p.get("rate")))) for p in (d.get("products") or []) if _in_sel(p))
		city = state = ""
		if cust:
			addr = frappe.db.sql("""
				SELECT a.city, a.state FROM `tabDynamic Link` dl INNER JOIN `tabAddress` a ON a.name = dl.parent
				WHERE dl.parenttype = 'Address' AND dl.link_doctype = 'Customer' AND dl.link_name = %s
				ORDER BY a.is_primary_address DESC LIMIT 1""", cust, as_dict=True)
			if addr:
				city, state = addr[0].city or "", addr[0].state or ""
		designation = ""
		if d.get("contact"):
			designation = frappe.db.get_value("Contact", d.get("contact"), "designation") or ""
		out["br"] = {
			"name": d.name,
			"party_type": "New company" if is_prospect else "Existing customer",
			"customer": "" if is_prospect else cust,
			"company_name": cust_name or "",
			"contact": d.get("contact") or "",
			"contact_name": d.get("contact_name") or "",
			"mobile": d.get("contact_phone") or "",
			"email": d.get("contact_email") or "",
			"designation": designation,
			"city": city,
			"state": state,
			"interested_in": "; ".join(lines)[:240],
			"lines": len(lines),
			"line_ids": line_ids,
			"expected_value": value,
			"source": d.get("source") or "",
			"source_ref": d.get("source_ref") or d.get("source_name") or "",
			"owner": d.get("requirement_owner") or frappe.session.user,
		}
	return out


@frappe.whitelist()
def get_customer_info(customer):
	"""Customer details and all its contacts, for the new-lead form (also when it is opened from a Business Requirement)."""
	if not customer or not frappe.db.exists("Customer", customer):
		return {}
	cmeta = frappe.get_meta("Customer")
	cf = [f for f in ("customer_name", "customer_group", "territory", "industry", "website", "customer_type",
		"tax_id", "gstin", "mobile_no", "email_id", "customer_primary_contact", "account_manager") if cmeta.has_field(f)]
	cust = frappe.db.get_value("Customer", customer, cf, as_dict=True) or {}

	contacts = frappe.db.sql("""
		SELECT c.name, c.full_name, c.first_name, c.last_name, c.designation, c.department, c.email_id,
			c.mobile_no, c.phone, c.is_primary_contact
		FROM `tabDynamic Link` dl INNER JOIN `tabContact` c ON c.name = dl.parent
		WHERE dl.parenttype = 'Contact' AND dl.link_doctype = 'Customer' AND dl.link_name = %s
		GROUP BY c.name, c.full_name, c.first_name, c.last_name, c.designation, c.department, c.email_id,
			c.mobile_no, c.phone, c.is_primary_contact
		ORDER BY c.is_primary_contact DESC, c.first_name
	""", customer, as_dict=True)
	# emails / numbers kept only in the contact's child tables
	names = [c.name for c in contacts]
	emails, phones = {}, {}
	if names:
		for r in frappe.db.sql("""SELECT parent, email_id FROM `tabContact Email` WHERE parent IN %(n)s
			ORDER BY is_primary DESC, idx""", {"n": tuple(names)}, as_dict=True):
			emails.setdefault(r.parent, r.email_id)
		for r in frappe.db.sql("""SELECT parent, phone FROM `tabContact Phone` WHERE parent IN %(n)s
			ORDER BY is_primary_mobile_no DESC, is_primary_phone DESC, idx""", {"n": tuple(names)}, as_dict=True):
			phones.setdefault(r.parent, r.phone)

	addr = frappe.db.sql("""
		SELECT a.name, a.address_title, a.address_line1, a.address_line2, a.city, a.state, a.pincode, a.country,
			a.gstin, a.is_primary_address
		FROM `tabDynamic Link` dl INNER JOIN `tabAddress` a ON a.name = dl.parent
		WHERE dl.parenttype = 'Address' AND dl.link_doctype = 'Customer' AND dl.link_name = %s
			AND IFNULL(a.disabled, 0) = 0
		ORDER BY a.is_primary_address DESC, a.modified DESC LIMIT 1""", customer, as_dict=True) \
		if frappe.db.has_column("Address", "gstin") else frappe.db.sql("""
		SELECT a.name, a.address_title, a.address_line1, a.address_line2, a.city, a.state, a.pincode, a.country,
			'' AS gstin, a.is_primary_address
		FROM `tabDynamic Link` dl INNER JOIN `tabAddress` a ON a.name = dl.parent
		WHERE dl.parenttype = 'Address' AND dl.link_doctype = 'Customer' AND dl.link_name = %s
			AND IFNULL(a.disabled, 0) = 0
		ORDER BY a.is_primary_address DESC, a.modified DESC LIMIT 1""", customer, as_dict=True)
	a = addr[0] if addr else {}

	open_opps = frappe.db.count("Opportunity", {"party_name": customer, "status": ["not in", ["Lost", "Closed", "Converted"]]}) \
		if frappe.db.exists("DocType", "Opportunity") else 0
	return {
		"customer": customer,
		"customer_name": cust.get("customer_name") or customer,
		"customer_group": cust.get("customer_group") or "",
		"territory": cust.get("territory") or "",
		"industry": cust.get("industry") or "",
		"website": cust.get("website") or "",
		"customer_type": cust.get("customer_type") or "",
		"gstin": a.get("gstin") or cust.get("gstin") or cust.get("tax_id") or "",
		"address": ", ".join(x for x in [a.get("address_line1"), a.get("address_line2")] if x),
		"city": a.get("city") or "",
		"state": a.get("state") or "",
		"pincode": a.get("pincode") or "",
		"country": a.get("country") or "",
		"open_opportunities": open_opps,
		"open_leads": _open_leads_count(customer),
		"account_manager": cust.get("account_manager") or "",
		"account_manager_name": _user_name(cust.get("account_manager")) if cust.get("account_manager") else "",
		"account_manager_active": 1 if (cust.get("account_manager") and cint(frappe.db.get_value("User", cust.get("account_manager"), "enabled"))) else 0,
		"primary_contact": cust.get("customer_primary_contact") or "",
		"contacts": [{
			"contact": c.name,
			"name": c.full_name or " ".join(x for x in [c.first_name, c.last_name] if x) or c.name,
			"designation": c.designation or "",
			"department": c.department or "",
			"email": c.email_id or emails.get(c.name) or "",
			"mobile": c.mobile_no or c.phone or phones.get(c.name) or "",
			"primary": 1 if (cint(c.is_primary_contact) or c.name == cust.get("customer_primary_contact")) else 0,
		} for c in contacts],
	}


@frappe.whitelist()
def add_customer_contact(customer, full_name, mobile, email=None, designation=None, department=None):
	"""'+ Add contact' in the new-lead form: creates a Contact on the customer and returns the refreshed contact list."""
	if not customer or not frappe.db.exists("Customer", customer):
		frappe.throw(_("Customer not found"))
	full_name, mobile = (full_name or "").strip(), (mobile or "").strip()
	if not full_name or not mobile:
		frappe.throw(_("Name and mobile are required"))
	parts = full_name.split()
	c = frappe.new_doc("Contact")
	c.first_name = parts[0]
	if len(parts) > 1:
		c.last_name = " ".join(parts[1:])
	if designation:
		c.designation = designation.strip()
	if department and c.meta.has_field("department"):
		c.department = department.strip()
	c.append("phone_nos", {"phone": mobile, "is_primary_mobile_no": 1})
	if (email or "").strip():
		c.append("email_ids", {"email_id": email.strip(), "is_primary": 1})
	c.append("links", {"link_doctype": "Customer", "link_name": customer})
	c.insert()
	info = get_customer_info(customer)
	return {"contact": c.name, "contacts": info.get("contacts", [])}


@frappe.whitelist()
def create_lead(data):
	if isinstance(data, str):
		data = json.loads(data)
	data = data or {}
	company = (data.get("company_name") or "").strip()
	person = (data.get("lead_name") or "").strip()
	mobile = (data.get("mobile") or "").strip()
	if not company:
		frappe.throw(_("Company is required"))
	if not person:
		frappe.throw(_("Contact person is required"))
	if not mobile:
		frappe.throw(_("Mobile is required"))
	if not (data.get("interested_in") or "").strip():
		frappe.throw(_("Tell us what they are interested in"))
	if not data.get("next_follow_up"):
		frappe.throw(_("Next follow-up date is required"))

	me = frappe.session.user
	assignee = (data.get("owner") or "").strip() or me
	if assignee != me and not cint(frappe.db.get_value("User", assignee, "enabled")):
		frappe.throw(_("{0} is not an active user. Pick someone else to assign to.").format(_user_name(assignee)))

	# new company: create the Customer first (assigned to the same person)
	new_customer = False
	if not data.get("customer"):
		data["customer"] = _create_customer(company, data, assignee)
		new_customer = True

	parts = person.split()
	ld = frappe.new_doc("Lead")
	_set(ld, "first_name", parts[0])
	if len(parts) > 1:
		_set(ld, "last_name", " ".join(parts[1:]))
	_set(ld, "lead_name", person)
	_set(ld, "company_name", company)
	_set(ld, "mobile_no", mobile)
	if data.get("email"):
		_set(ld, "email_id", data["email"].strip())
	for f, k in (("job_title", "designation"), ("designation", "designation"), ("city", "city"), ("state", "state")):
		if data.get(k):
			_set(ld, f, data[k])
	if data.get("industry"):
		_set(ld, "industry", data["industry"])
	for f in ("territory", "country", "website"):
		if data.get(f):
			_set(ld, f, data[f])
	if data.get("customer_group") and _has("Lead", "customer_group"):
		ld.customer_group = data["customer_group"]
	if data.get("source") and frappe.db.exists("Lead Source", data["source"]):
		_set(ld, "source", data["source"])
	_set(ld, "lead_owner", assignee)
	_set(ld, "status", "Lead", select=True)
	_set(ld, "qualification_status", "Unqualified", select=True)
	if data.get("customer") and _has("Lead", "customer"):
		ld.customer = data["customer"]
	_set(ld, "interested_in", data.get("interested_in").strip())
	_set(ld, "temperature", data.get("temperature") or _default_temperature(), select=True)
	_set(ld, "expected_value", flt(data.get("expected_value")))
	_set(ld, "next_follow_up", data.get("next_follow_up"))
	_set(ld, "follow_up_type", data.get("follow_up_type") or (_follow_types() or [""])[0], select=True)
	br = data.get("business_requirement")
	if br and frappe.db.exists("Business Requirement", br):
		_set(ld, "business_requirement", br)
		if data.get("br_lines"):
			_set(ld, "br_lines", ",".join(data.get("br_lines")))
	ld.flags.ignore_mandatory = True
	ld.insert()

	# first follow-up as a ToDo for the owner
	_add_todo(ld.name, data.get("next_follow_up"), data.get("follow_up_type") or "Call",
		data.get("note") or "", assignee)

	# contacts: the new company's contact is created; existing contacts (one or more) are linked to the lead
	if new_customer:
		_create_contact(data["customer"], ld.name, person, mobile, data.get("email"), data.get("designation"))
	else:
		for c in (data.get("contacts") or ([data["contact"]] if data.get("contact") else [])):
			_link_contact(c, ld.name)

	# account owner inactive -> move the whole account to the new sales person
	if not new_customer and cint(data.get("transfer")) and assignee:
		_transfer_account(data["customer"], assignee, cint(data.get("transfer_opps")), ld.name)
	if data.get("note"):
		_note(ld, data["note"])

	# link back to the Business Requirement: which requirements went to this lead
	if br and frappe.db.exists("Business Requirement", br):
		br_lines = data.get("br_lines") or []
		try:
			from renewal_module.custom_module.page.business_requirements.business_requirements import link_lead_lines
			link_lead_lines(br, ld.name, br_lines)
		except ImportError:
			bdoc = frappe.get_doc("Business Requirement", br)
			if _has("Business Requirement", "lead"):
				bdoc.lead = ld.name
			_set(bdoc, "status", "Lead", select=True)
			bdoc.flags.ignore_permissions = True
			bdoc.save()
		bdoc = frappe.get_doc("Business Requirement", br)
		bdoc.add_comment("Comment", _("Lead {0} created for {1}.").format(ld.name, ", ".join(br_lines) or _("all requirements")))
		ld.add_comment("Comment", _("Lead created from {0}.").format(br))
	return {"name": ld.name}


# ---------------------------------------------------------------------------
# NEW LEAD: customer / contacts / account transfer
# ---------------------------------------------------------------------------
CLOSED_LEAD = ("Converted", "Opportunity", "Lost Quotation", "Do Not Contact", "Quotation")
CLOSED_OPP = ("Lost", "Closed", "Converted")


def _open_leads_count(customer):
	if not _has("Lead", "customer"):
		return 0
	return frappe.db.count("Lead", {"customer": customer, "status": ["not in", CLOSED_LEAD]})


def _create_customer(company, data, assignee):
	"""New company on the lead form: create the Customer, owned by the assignee."""
	existing = frappe.db.get_value("Customer", {"customer_name": company}, "name")
	if existing:
		frappe.throw(_("Customer {0} already exists. Pick it under Existing customer.").format(existing))
	c = frappe.new_doc("Customer")
	c.customer_name = company
	_set(c, "customer_type", "Company", select=True)
	c.customer_group = data.get("customer_group") or frappe.db.get_single_value("Selling Settings", "customer_group") \
		or frappe.db.get_value("Customer Group", {"is_group": 0}, "name")
	c.territory = data.get("territory") or frappe.db.get_single_value("Selling Settings", "territory") \
		or frappe.db.get_value("Territory", {"is_group": 0}, "name")
	if data.get("industry"):
		_set(c, "industry", data["industry"])
	if data.get("website"):
		_set(c, "website", data["website"])
	_set(c, "account_manager", assignee)
	c.insert()  # your Customer mandatory fields apply; the error tells the user what is missing
	return c.name


def _create_contact(customer, lead, person, mobile, email=None, designation=None):
	parts = person.split()
	ct = frappe.new_doc("Contact")
	ct.first_name = parts[0]
	if len(parts) > 1:
		ct.last_name = " ".join(parts[1:])
	if designation:
		_set(ct, "designation", designation)
	if mobile:
		ct.append("phone_nos", {"phone": mobile, "is_primary_mobile_no": 1})
	if email:
		ct.append("email_ids", {"email_id": email, "is_primary": 1})
	ct.append("links", {"link_doctype": "Customer", "link_name": customer})
	ct.append("links", {"link_doctype": "Lead", "link_name": lead})
	ct.insert()
	return ct.name


def _link_contact(contact, lead):
	"""Add the lead to the contact's links, so the contact shows on the lead."""
	if not contact or not frappe.db.exists("Contact", contact):
		return
	ct = frappe.get_doc("Contact", contact)
	if any(l.link_doctype == "Lead" and l.link_name == lead for l in ct.links):
		return
	ct.append("links", {"link_doctype": "Lead", "link_name": lead})
	ct.flags.ignore_permissions = True
	ct.flags.ignore_mandatory = True
	ct.save()


def _transfer_account(customer, to_user, with_opps=False, this_lead=None):
	"""Account owner left: customer, its open leads (and, if asked, open opportunities) move to to_user."""
	if not frappe.has_permission("Customer", "write", customer):
		frappe.throw(_("You can't transfer {0}: you don't have edit access to this customer.").format(customer))
	old = frappe.db.get_value("Customer", customer, "account_manager") if _has("Customer", "account_manager") else None
	if _has("Customer", "account_manager"):
		frappe.db.set_value("Customer", customer, "account_manager", to_user)
	moved_leads = 0
	if _has("Lead", "customer") and _has("Lead", "lead_owner"):
		for name in frappe.get_all("Lead", filters={"customer": customer, "status": ["not in", CLOSED_LEAD], "name": ["!=", this_lead or ""]}, pluck="name"):
			frappe.db.set_value("Lead", name, "lead_owner", to_user)
			moved_leads += 1
	moved_opps = 0
	if with_opps and frappe.db.exists("DocType", "Opportunity") and _has("Opportunity", "opportunity_owner"):
		for name in frappe.get_all("Opportunity", filters={"party_name": customer, "status": ["not in", CLOSED_OPP]}, pluck="name"):
			frappe.db.set_value("Opportunity", name, "opportunity_owner", to_user)
			moved_opps += 1
	frappe.get_doc("Customer", customer).add_comment("Info", _("Account transferred from {0} to {1}: {2} open lead(s){3} moved.").format(
		_user_name(old) if old else _("nobody"), _user_name(to_user), moved_leads,
		_(", {0} open opportunit(ies)").format(moved_opps) if with_opps else ""))
	return {"leads": moved_leads, "opportunities": moved_opps}


# ---------------------------------------------------------------------------
# DETAIL: contacts, business requirements, activities, reassign
# ---------------------------------------------------------------------------
# Same activity doctypes as the opp-list / renewals pages: linked with reference / reference_to.
ACT_SPEC = {
	"call": {"doctype": "Call List", "label": "Call",
		"title": ("subject", "call_subject", "title"), "date": ("custom_date", "date", "call_date", "scheduled_time"),
		"text": ("description", "notes", "remarks", "call_summary"),
		"done": ("Completed", "Closed", "Done", "Answered"), "close_to": ("Completed", "Closed", "Done")},
	"meeting": {"doctype": "Appointment", "label": "Meeting",
		"title": ("subject", "customer_name"), "date": ("scheduled_time",),
		"text": ("customer_details", "description", "notes"),
		"done": ("Closed", "Completed"), "close_to": ("Closed", "Completed")},
	"task": {"doctype": "Task", "label": "Task",
		"title": ("subject",), "date": ("exp_end_date", "exp_start_date"),
		"text": ("description",),
		"done": ("Completed", "Cancelled"), "close_to": ("Completed",)},
}
REF_DT_FIELDS = ("reference", "reference_doctype", "reference_type")
REF_NAME_FIELDS = ("reference_to", "reference_name", "reference_docname")


def _first(doctype, candidates):
	if not frappe.db.exists("DocType", doctype):
		return None
	meta = frappe.get_meta(doctype)
	return next((f for f in candidates if meta.has_field(f)), None)


def _act_cfg(kind):
	sp = ACT_SPEC.get(kind)
	if not sp or not frappe.db.exists("DocType", sp["doctype"]):
		return None
	dt = sp["doctype"]
	return {
		"dt": dt, "label": sp["label"],
		"ref": _first(dt, REF_DT_FIELDS), "ref_to": _first(dt, REF_NAME_FIELDS),
		"title": _first(dt, sp["title"]), "date": _first(dt, sp["date"]), "text": _first(dt, sp["text"]),
		"status": "status" if frappe.get_meta(dt).has_field("status") else None,
		"done": sp["done"], "close_to": sp["close_to"],
	}


def _lead_activities(lead):
	out = []
	today = getdate(nowdate())
	for kind in ACT_SPEC:
		c = _act_cfg(kind)
		if not c or not c["ref"] or not c["ref_to"]:
			continue
		fields = ["name", "owner", "creation"] + [f for f in (c["title"], c["date"], c["text"], c["status"]) if f]
		for r in frappe.get_all(c["dt"], filters={c["ref"]: "Lead", c["ref_to"]: lead}, fields=list(dict.fromkeys(fields)),
			order_by="creation desc", limit_page_length=50):
			when = r.get(c["date"]) if c["date"] else None
			st = r.get(c["status"]) if c["status"] else ""
			done = st in c["done"]
			out.append({
				"kind": kind, "label": c["label"], "doctype": c["dt"], "name": r.name,
				"title": strip_html(str(r.get(c["title"]) or "")) if c["title"] else r.name,
				"text": strip_html(str(r.get(c["text"]) or ""))[:200] if c["text"] else "",
				"date": str(when or ""), "status": st or "", "done": done,
				"overdue": bool(when and not done and getdate(when) < today),
				"by": _user_name(r.owner), "sort": str(when or r.creation),
			})
	out.sort(key=lambda x: x["sort"], reverse=True)
	return out


def _lead_contacts(ld):
	rows = frappe.db.sql("""
		SELECT c.name, c.full_name, c.first_name, c.last_name, c.designation, c.email_id, c.mobile_no, c.phone
		FROM `tabDynamic Link` dl INNER JOIN `tabContact` c ON c.name = dl.parent
		WHERE dl.parenttype = 'Contact' AND dl.link_doctype = 'Lead' AND dl.link_name = %s
		ORDER BY c.full_name""", ld.name, as_dict=True)
	return [{
		"contact": r.name,
		"name": r.full_name or " ".join(x for x in [r.first_name, r.last_name] if x) or r.name,
		"designation": r.designation or "", "email": r.email_id or "", "mobile": r.mobile_no or r.phone or "",
		"main": 1 if (r.mobile_no and r.mobile_no == ld.get("mobile_no")) or (r.email_id and r.email_id == ld.get("email_id")) else 0,
	} for r in rows]


def _lead_brs(ld):
	if not frappe.db.exists("DocType", "Business Requirement"):
		return []
	names = []
	if ld.get("business_requirement"):
		names.append(ld.get("business_requirement"))
	if frappe.db.has_column("Business Requirement Line", "lead"):
		names += frappe.get_all("Business Requirement Line", filters={"lead": ld.name, "parenttype": "Business Requirement"}, pluck="parent")
	if _has("Business Requirement", "lead"):
		names += frappe.get_all("Business Requirement", filters={"lead": ld.name}, pluck="name")
	out = []
	for n in dict.fromkeys(names):
		if not frappe.db.exists("Business Requirement", n):
			continue
		b = frappe.get_doc("Business Requirement", n)
		lines = b.get("requirements") or []
		mine = [l for l in lines if l.get("lead") == ld.name] if frappe.db.has_column("Business Requirement Line", "lead") else []
		if not mine and n == ld.get("business_requirement"):
			ids = set(_lead_lines(ld))
			mine = [l for l in lines if not ids or (l.get("line_id") or f"L{l.idx}") in ids]
		out.append({
			"name": n, "status": b.get("status") or "", "creation": str(b.creation),
			"total": len(lines),
			"lines": [{"id": (l.get("line_id") or f"L{l.idx}"), "need": l.get("need") or ""} for l in mine],
		})
	return out


def _account_info(customer):
	if not customer or not frappe.db.exists("Customer", customer) or not _has("Customer", "account_manager"):
		return {}
	am = frappe.db.get_value("Customer", customer, "account_manager")
	return {
		"customer": customer,
		"account_manager": am or "",
		"account_manager_name": _user_name(am) if am else "",
		"account_manager_active": 1 if (am and cint(frappe.db.get_value("User", am, "enabled"))) else 0,
		"open_leads": _open_leads_count(customer),
		"open_opportunities": frappe.db.count("Opportunity", {"party_name": customer, "status": ["not in", CLOSED_OPP]})
			if frappe.db.exists("DocType", "Opportunity") else 0,
	}


@frappe.whitelist()
def add_lead_activity(name, kind, data):
	"""Log a call / schedule a meeting / add a task on the lead (Call List, Appointment, Task)."""
	if isinstance(data, str):
		data = json.loads(data)
	ld = frappe.get_doc("Lead", name)
	ld.check_permission("write")
	c = _act_cfg(kind)
	if not c:
		frappe.throw(_("{0} is not set up on this site").format(ACT_SPEC.get(kind, {}).get("doctype", kind)))
	if not c["ref"] or not c["ref_to"]:
		frappe.throw(_("{0} has no reference / reference_to fields to link it to the lead").format(c["dt"]))
	title = (data.get("title") or "").strip()
	if not title:
		frappe.throw(_("Write a subject"))
	doc = frappe.new_doc(c["dt"])
	doc.set(c["ref"], "Lead")
	doc.set(c["ref_to"], name)
	if c["title"]:
		doc.set(c["title"], title)
	if c["text"] and data.get("text"):
		doc.set(c["text"], data["text"])
	when = data.get("date") or nowdate()
	if c["date"]:
		if frappe.get_meta(c["dt"]).get_field(c["date"]).fieldtype == "Datetime":
			when = f"{when} {data.get('time') or '10:00'}:00" if len(str(when)) <= 10 else when
		doc.set(c["date"], when)
	who = data.get("user") or ld.get("lead_owner") or frappe.session.user
	meta = frappe.get_meta(c["dt"])
	if kind == "meeting":
		_set(doc, "customer_name", ld.get("lead_name") or ld.get("company_name") or name)
		_set(doc, "customer_email", ld.get("email_id") or "")
		_set(doc, "customer_phone_number", ld.get("mobile_no") or "")
		if meta.has_field("appointment_with"):
			doc.appointment_with = "Lead"
			_set(doc, "party", name)
		if meta.has_field("custom_participants"):
			child = meta.get_field("custom_participants").options
			uf = next((f.fieldname for f in frappe.get_meta(child).fields if f.fieldtype == "Link" and f.options == "User"), "user")
			doc.append("custom_participants", {uf: who})
	if kind == "task" and meta.has_field("custom_users"):
		child = meta.get_field("custom_users").options
		uf = next((f.fieldname for f in frappe.get_meta(child).fields if f.fieldtype == "Link" and f.options == "User"), "user")
		doc.append("custom_users", {uf: who})
	if kind == "call" and cint(data.get("done")) and c["status"]:
		st = next((x for x in c["close_to"] if x in _options(c["dt"], c["status"])), None)
		if st:
			doc.set(c["status"], st)
	doc.flags.ignore_mandatory = True
	doc.insert()
	if kind == "task" and not meta.has_field("custom_users") and who:
		try:
			from frappe.desk.form.assign_to import add as assign
			assign({"doctype": c["dt"], "name": doc.name, "assign_to": [who]})
		except Exception:
			pass
	return get_lead_detail(name)


def _options(doctype, fieldname):
	df = frappe.get_meta(doctype).get_field(fieldname)
	return [o for o in (df.options or "").split("\n") if o.strip()] if df else []


@frappe.whitelist()
def add_lead_comment(name, text):
	ld = frappe.get_doc("Lead", name)
	ld.check_permission("read")
	if not (text or "").strip():
		frappe.throw(_("Write a comment"))
	ld.add_comment("Comment", frappe.utils.escape_html(text.strip()))
	return get_lead_detail(name)


@frappe.whitelist()
def close_lead_activity(name, kind, docname):
	ld = frappe.get_doc("Lead", name)
	ld.check_permission("write")
	c = _act_cfg(kind)
	if not c or not c["status"]:
		frappe.throw(_("Can't mark this done"))
	doc = frappe.get_doc(c["dt"], docname)
	if doc.get(c["ref_to"]) != name:
		frappe.throw(_("Not an activity of this lead"))
	st = next((x for x in c["close_to"] if x in _options(c["dt"], c["status"])), None)
	if not st:
		frappe.throw(_("No done status on {0}").format(c["dt"]))
	doc.set(c["status"], st)
	doc.flags.ignore_mandatory = True
	doc.save()
	return get_lead_detail(name)


@frappe.whitelist()
def reassign_lead(name, to_user, account=0, opps=0):
	"""Change Assigned to (lead_owner). Open follow-ups move too. Optionally move the whole account."""
	ld = frappe.get_doc("Lead", name)
	ld.check_permission("write")
	if not to_user or not cint(frappe.db.get_value("User", to_user, "enabled")):
		frappe.throw(_("Pick an active user"))
	old = ld.get("lead_owner")
	_set(ld, "lead_owner", to_user)
	ld.flags.ignore_mandatory = True
	ld.save()
	for t in frappe.get_all("ToDo", filters={"reference_type": "Lead", "reference_name": name, "status": "Open"}, pluck="name"):
		frappe.db.set_value("ToDo", t, "allocated_to", to_user)
	moved = None
	if cint(account) and ld.get("customer"):
		moved = _transfer_account(ld.get("customer"), to_user, cint(opps), name)
	ld.add_comment("Info", _("Reassigned from {0} to {1}{2}.").format(
		_user_name(old) if old else _("nobody"), _user_name(to_user), _(" with the account") if moved else ""))
	return get_lead_detail(name)


@frappe.whitelist()
def link_lead_contact(name, contact):
	ld = frappe.get_doc("Lead", name)
	ld.check_permission("write")
	_link_contact(contact, name)
	return get_lead_detail(name)


@frappe.whitelist()
def unlink_lead_contact(name, contact):
	ld = frappe.get_doc("Lead", name)
	ld.check_permission("write")
	ct = frappe.get_doc("Contact", contact)
	ct.links = [l for l in ct.links if not (l.link_doctype == "Lead" and l.link_name == name)]
	ct.flags.ignore_permissions = True
	ct.flags.ignore_mandatory = True
	ct.save()
	return get_lead_detail(name)


@frappe.whitelist()
def get_customer_contacts(name):
	"""Contacts of the lead's customer, for the Contacts tab picker."""
	ld = frappe.get_doc("Lead", name)
	ld.check_permission("read")
	if not ld.get("customer"):
		return []
	return (get_customer_info(ld.get("customer")) or {}).get("contacts", [])


def _add_todo(lead, date, ftype, note, owner):
	if not date:
		return None
	desc = f"{ftype or 'Follow-up'}" + (f": {note}" if note else "")
	t = frappe.get_doc({
		"doctype": "ToDo",
		"allocated_to": owner or frappe.session.user,
		"description": desc,
		"date": date,
		"reference_type": "Lead",
		"reference_name": lead,
		"priority": "Medium",
		"status": "Open",
	})
	t.insert(ignore_permissions=True)
	return t.name


def _note(ld, text):
	"""Activity note: Lead's CRM Note table when it has one, else a comment."""
	if ld.meta.has_field("notes"):
		ld.append("notes", {"note": text, "added_by": frappe.session.user, "added_on": frappe.utils.now_datetime()})
		ld.flags.ignore_permissions = True
		ld.flags.ignore_mandatory = True
		ld.save()
	else:
		ld.add_comment("Comment", text)


# ---------------------------------------------------------------------------
# DETAIL
# ---------------------------------------------------------------------------
@frappe.whitelist()
def get_lead_detail(name):
	ld = frappe.get_doc("Lead", name)
	ld.check_permission("read")
	g = ld.get
	today = getdate(nowdate())

	# requirements from the BR, with the price sales accepted on each line (if any)
	reqs = []
	br = g("business_requirement") or ""
	prs = []
	if frappe.db.exists("DocType", "Price Request") and _has("Price Request", "reference_doctype"):
		refs = [("Lead", name)] + ([("Business Requirement", br)] if br else [])
		for dt, dn in refs:
			for p in frappe.get_all("Price Request", filters={"reference_doctype": dt, "reference_name": dn},
				fields=["name", "status", "creation"] + [f for f in ("route_to", "chosen_total") if _has("Price Request", f)],
				order_by="creation desc"):
				if p.name not in [x["name"] for x in prs]:
					pdoc = frappe.get_doc("Price Request", p.name)
					prs.append({
						"name": p.name,
						"status": p.status or "",
						"lines": len(pdoc.get("lines") or []),
						"route_to": p.get("route_to") or "",
						"total": flt(p.get("chosen_total")) or sum(flt(l.get("chosen_rate")) * (flt(l.get("qty")) or 1) for l in pdoc.get("lines") or []),
						"_doc": pdoc,
					})
	if br and frappe.db.exists("Business Requirement", br):
		bd = frappe.get_doc("Business Requirement", br)
		meta = frappe.get_meta("Business Requirement Line")
		dfield = "details" if meta.has_field("details") else ("description" if meta.has_field("description") else None)
		mine = set(_lead_lines(ld))
		for l in (bd.get("requirements") or []):
			lid = l.get("line_id") or f"L{l.idx}"
			if mine and lid not in mine:
				continue
			advised = None
			for p in prs:
				for pl in (p["_doc"].get("lines") or []):
					if (pl.get("source_line") or pl.get("line_id")) == lid and flt(pl.get("chosen_rate")):
						iname = frappe.db.get_value("Item", pl.get("chosen_item"), "item_name") if pl.get("chosen_item") else ""
						advised = {
							"item": iname or pl.get("chosen_item") or "",
							"rate": flt(pl.get("chosen_rate")),
							"supplier": frappe.db.get_value("Supplier", pl.get("chosen_supplier"), "supplier_name") if pl.get("chosen_supplier") else "",
							"pr": p["name"],
						}
						# vendor-suggested products keep their own name on the Supplier Quotation
						if pl.get("chosen_sq") and pl.get("chosen_item") == "VENDOR-SUGGESTION":
							nm = frappe.db.get_value("Supplier Quotation Item",
								{"parent": pl.get("chosen_sq"), "price_request_line": pl.get("line_id")}, "item_name") \
								if _has("Supplier Quotation Item", "price_request_line") else None
							if nm:
								advised["item"] = nm
			reqs.append({
				"line_id": lid,
				"need": l.get("need") or "",
				"details": (l.get(dfield) or "") if dfield else "",
				"qty": flt(l.get("qty")) or 1,
				"advised": advised,
			})
	for p in prs:
		p.pop("_doc", None)

	# timeline: follow-ups (ToDo), notes, comments
	tl = []
	for t in frappe.get_all("ToDo", filters={"reference_type": "Lead", "reference_name": name},
		fields=["name", "date", "description", "status", "allocated_to", "modified"], order_by="date desc"):
		d = getdate(t.date) if t.date else None
		tl.append({
			"kind": "followup",
			"todo": t.name,
			"title": frappe.utils.strip_html(t.description or "Follow-up"),
			"date": str(t.date or ""),
			"by": _user_name(t.allocated_to),
			"done": t.status == "Closed",
			"cancelled": t.status == "Cancelled",
			"overdue": t.status == "Open" and d is not None and d < today,
			"sort": str(t.date or t.modified),
		})
	if ld.meta.has_field("notes"):
		for n in (ld.get("notes") or []):
			tl.append({"kind": "note", "title": frappe.utils.strip_html(n.get("note") or ""), "date": str(n.get("added_on") or ""),
				"by": _user_name(n.get("added_by")), "done": True, "sort": str(n.get("added_on") or "")})
	for c in frappe.get_all("Comment", filters={"reference_doctype": "Lead", "reference_name": name, "comment_type": "Comment"},
		fields=["content", "creation", "owner"], order_by="creation desc", limit_page_length=30):
		tl.append({"kind": "comment", "title": frappe.utils.strip_html(c.content or ""), "date": str(c.creation),
			"by": _user_name(c.owner), "done": True, "sort": str(c.creation)})
	for p in prs:
		if p["status"] in ("Accepted",):
			tl.append({"kind": "price", "title": f"Price request {p['name']} accepted", "date": "",
				"by": "", "done": True, "sort": ""})
	tl.append({"kind": "created", "title": "Lead created" + (f" from {br}" if br else ""), "date": str(ld.creation),
		"by": _user_name(ld.owner), "done": True, "sort": str(ld.creation)})
	open_fu = sorted([x for x in tl if x["kind"] == "followup" and not x["done"] and not x.get("cancelled")], key=lambda x: x["date"])
	rest = sorted([x for x in tl if x not in open_fu], key=lambda x: x["sort"] or "", reverse=True)
	tl = open_fu + rest

	nf = open_fu[0] if open_fu else None
	src, src_ref = _source_ref(ld.as_dict())
	priced = sum(1 for r in reqs if r["advised"])
	activities = len([x for x in tl if x["kind"] in ("note", "comment", "followup")])
	contact_ok = bool(g("mobile_no") or g("email_id") or g("phone"))
	tab = _tab_of(ld.as_dict())
	return {
		"name": ld.name,
		"lead_name": g("lead_name") or "",
		"company_name": g("company_name") or g("lead_name") or ld.name,
		"customer": g("customer") or "",
		"existing": bool(g("customer")) or (bool(frappe.db.exists("Customer", {"customer_name": g("company_name")})) if g("company_name") else False),
		"status": g("status") or "",
		"tab": tab,
		"qualification_status": g("qualification_status") or "",
		"interested_in": g("interested_in") or "",
		"temperature": g("temperature") or "",
		"expected_value": flt(g("expected_value")),
		"source": src,
		"source_ref": src_ref,
		"business_requirement": br,
		"br_lines": _lead_lines(ld),
		"opportunity": g("opportunity") or "",
		"designation": g("job_title") or g("designation") or "",
		"mobile": g("mobile_no") or g("phone") or "",
		"email": g("email_id") or "",
		"city": g("city") or "",
		"state": g("state") or "",
		"industry": g("industry") or "",
		"territory": g("territory") or "",
		"owner": g("lead_owner") or "",
		"owner_name": _user_name(g("lead_owner")),
		"creation": str(ld.creation),
		"age_days": date_diff(today, getdate(ld.creation)),
		"next_follow_up": nf,
		"activities": activities,
		"requirements": reqs,
		"priced": priced,
		"price_requests": prs,
		"timeline": tl[:40],
		"checks": {
			"company": bool(g("company_name")),
			"contact": contact_ok,
			"requirement": bool(reqs or g("interested_in")),
			"prices": bool(priced) or any(p["status"] == "Accepted" for p in prs),
			"confirmed": (g("qualification_status") or "") == "Qualified" or (g("status") or "") == "Interested",
		},
		"follow_types": _follow_types(),
		"temperatures": _temperatures(),
		"default_temperature": _default_temperature(),
		"owners": _owner_options(),
		"industries": frappe.get_all("Industry Type", pluck="name") if frappe.db.exists("DocType", "Industry Type") else [],
		"has": {f: _has("Lead", f) for f in ("temperature", "expected_value", "interested_in", "qualification_status")},
		"can_edit": frappe.has_permission("Lead", "write", ld),
		"creator": ld.owner,
		"creator_name": _user_name(ld.owner),
		"lead_contacts": _lead_contacts(ld),
		"brs": _lead_brs(ld),
		"acts": _lead_activities(ld.name),
		"act_kinds": [k for k in ACT_SPEC if frappe.db.exists("DocType", ACT_SPEC[k]["doctype"])],
		"account": _account_info(g("customer")),
	}


@frappe.whitelist()
def update_lead(name, data):
	if isinstance(data, str):
		data = json.loads(data)
	ld = frappe.get_doc("Lead", name)
	ld.check_permission("write")
	m = {
		"lead_name": "lead_name", "company_name": "company_name", "mobile": "mobile_no", "email": "email_id",
		"designation": "job_title", "city": "city", "state": "state", "industry": "industry",
		"owner": "lead_owner", "interested_in": "interested_in", "expected_value": "expected_value",
	}
	for k, f in m.items():
		if k in data:
			_set(ld, f, data[k])
	if "temperature" in data:
		_set(ld, "temperature", data["temperature"], select=True)
	if "qualification_status" in data:
		_set(ld, "qualification_status", data["qualification_status"], select=True)
		if data["qualification_status"] == "Qualified" and (ld.status or "") in TABS["New"] + TABS["Contacted"]:
			_set(ld, "status", "Interested", select=True)
	if "status" in data:
		_set(ld, "status", data["status"], select=True)
	ld.flags.ignore_mandatory = True
	ld.save()
	return get_lead_detail(name)


@frappe.whitelist()
def log_activity(name, note, status=None):
	ld = frappe.get_doc("Lead", name)
	ld.check_permission("write")
	if not (note or "").strip():
		frappe.throw(_("Write what happened"))
	if status:
		_set(ld, "status", status, select=True)
	elif (ld.status or "") in TABS["New"]:
		_set(ld, "status", "Replied", select=True)  # first contact made
	_note(ld, note.strip())
	if not ld.meta.has_field("notes"):
		ld.flags.ignore_mandatory = True
		ld.save()
	return get_lead_detail(name)


@frappe.whitelist()
def add_followup(name, date, ftype=None, note=None, owner=None):
	ld = frappe.get_doc("Lead", name)
	ld.check_permission("write")
	if not date:
		frappe.throw(_("Pick a date"))
	_add_todo(name, date, ftype or "Call", note or "", owner or ld.get("lead_owner") or frappe.session.user)
	_sync_next_follow_up(ld)
	return get_lead_detail(name)


@frappe.whitelist()
def close_followup(name, todo, outcome=None):
	ld = frappe.get_doc("Lead", name)
	ld.check_permission("write")
	t = frappe.get_doc("ToDo", todo)
	if t.reference_type != "Lead" or t.reference_name != name:
		frappe.throw(_("Not a follow-up of this lead"))
	t.status = "Closed"
	t.save(ignore_permissions=True)
	if outcome:
		_note(ld, f"{frappe.utils.strip_html(t.description or 'Follow-up')} — {outcome}")
		ld.reload()
	if (ld.status or "") in TABS["New"]:
		_set(ld, "status", "Replied", select=True)
	_sync_next_follow_up(ld)
	return get_lead_detail(name)


def _sync_next_follow_up(ld):
	if not _has("Lead", "next_follow_up"):
		ld.flags.ignore_mandatory = True
		ld.save()
		return
	nxt = frappe.get_all("ToDo", filters={"reference_type": "Lead", "reference_name": ld.name, "status": "Open"},
		fields=["date"], order_by="date asc", limit_page_length=1)
	ld.next_follow_up = nxt[0].date if nxt else None
	ld.flags.ignore_mandatory = True
	ld.save()


@frappe.whitelist()
def mark_lost(name, reason):
	ld = frappe.get_doc("Lead", name)
	ld.check_permission("write")
	if not (reason or "").strip():
		frappe.throw(_("Give a reason"))
	if not _set(ld, "status", "Lost Quotation", select=True):
		_set(ld, "status", "Do Not Contact", select=True)
	_set(ld, "lost_reason", reason.strip())
	ld.flags.ignore_mandatory = True
	ld.save()
	ld.add_comment("Comment", _("Marked lost: {0}").format(reason.strip()))
	for t in frappe.get_all("ToDo", filters={"reference_type": "Lead", "reference_name": name, "status": "Open"}, pluck="name"):
		frappe.db.set_value("ToDo", t, "status", "Cancelled")
	return get_lead_detail(name)


@frappe.whitelist()
def get_convert_context(name):
	"""What the opp-list new form needs to open prefilled from this lead."""
	ld = frappe.get_doc("Lead", name)
	ld.check_permission("read")
	cust = ld.get("customer") or ""
	if not cust and ld.get("company_name"):
		cust = frappe.db.get_value("Customer", {"customer_name": ld.company_name}, "name") or ""
	items = []
	br = ld.get("business_requirement") or ""
	if br and frappe.db.exists("Business Requirement", br):
		bd = frappe.get_doc("Business Requirement", br)
		mine = set(_lead_lines(ld))
		for p in (bd.get("products") or []):
			if not p.get("item_code"):
				continue
			plines = {x.strip() for x in (p.get("lines") or "").split(",") if x.strip()}
			if mine and plines and not (plines & mine):
				continue
			items.append({
				"item_code": p.item_code,
				"item_name": p.get("item_name") or "",
				"qty": flt(p.get("qty")) or 1,
				"rate": flt(p.get("rate")),
				"buy_rate": flt(p.get("buy_rate")) if p.meta.has_field("buy_rate") else 0,
				"description": p.get("description") or "",
			})
	contact = ""
	if cust and (ld.get("email_id") or ld.get("mobile_no")):
		c = frappe.db.sql("""
			SELECT c.name FROM `tabDynamic Link` dl INNER JOIN `tabContact` c ON c.name = dl.parent
			WHERE dl.parenttype = 'Contact' AND dl.link_doctype = 'Customer' AND dl.link_name = %s
			AND (c.email_id = %s OR c.mobile_no = %s) LIMIT 1""", (cust, ld.get("email_id") or "-", ld.get("mobile_no") or "-"))
		contact = c[0][0] if c else ""
	return {
		"lead": ld.name,
		"opportunity_from": "Customer" if cust else "Lead",
		"party_name": cust or ld.name,
		"customer": cust,
		"customer_name": ld.get("company_name") or "",
		"contact_person": contact,
		"contact_name": ld.get("lead_name") or "",
		"contact_email": ld.get("email_id") or "",
		"contact_mobile": ld.get("mobile_no") or "",
		"title": ld.get("interested_in") or "",
		"business_requirement": br,
		"br_lines": _lead_lines(ld),
		"expected_value": flt(ld.get("expected_value")),
		"source": ld.get("source") or "",
		"items": items,
	}


@frappe.whitelist()
def mark_converted(name, opportunity):
	"""Call from the opp-list new form after the Opportunity is saved (or use the hook in the notes)."""
	ld = frappe.get_doc("Lead", name)
	_set(ld, "status", "Opportunity", select=True) or _set(ld, "status", "Converted", select=True)
	_set(ld, "opportunity", opportunity)
	ld.flags.ignore_mandatory = True
	ld.flags.ignore_permissions = True
	ld.save()
	for t in frappe.get_all("ToDo", filters={"reference_type": "Lead", "reference_name": name, "status": "Open"}, pluck="name"):
		frappe.db.set_value("ToDo", t, "status", "Closed")
	br = ld.get("business_requirement")
	if br and frappe.db.exists("Business Requirement", br):
		bd = frappe.get_doc("Business Requirement", br)
		mine = set(_lead_lines(ld))
		ch = False
		if not bd.get("opportunity") and _has("Business Requirement", "opportunity"):
			bd.opportunity = opportunity
			ch = True
		if _has("Business Requirement Line", "opportunity"):
			for l in (bd.get("requirements") or []):
				lid = l.get("line_id") or f"L{l.idx}"
				if (lid in mine) or (not mine and l.get("lead") == ld.name):
					l.opportunity = opportunity
					ch = True
		try:
			from renewal_module.custom_module.page.business_requirements.business_requirements import _refresh_br_status
			_refresh_br_status(bd)
			ch = True
		except ImportError:
			ch = _set(bd, "status", "Opportunity", select=True) or ch
		if ch:
			bd.flags.ignore_permissions = True
			bd.save()
	ld.add_comment("Comment", _("Converted to Opportunity {0}.").format(opportunity))
	return {"ok": 1}