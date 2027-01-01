import re

import frappe
from frappe import _
from frappe.utils import cstr, flt, get_datetime, get_fullname, get_time, getdate, now_datetime, nowdate, nowtime


# ===========================================================================
# YOUR APPOINTMENT DOCTYPE
#   Left side  = key the page uses (do not change)
#   Right side = fieldname in your Appointment doctype
#   Fields marked (optional) do not exist yet — the page works without them
#   and starts using them as soon as you add them (Customize Form).
# ===========================================================================
APPOINTMENT_DOCTYPE = "Appointment"

FIELD_MAP = {
	"with": "appointment_with",          # Link → DocType ("Customer" / "Lead")
	"party": "party",                    # Dynamic Link → the customer / lead id
	"cname": "customer_name",            # name shown on the page
	"email": "customer_email",
	"phone": "customer_phone_number",
	"subject": "subject",                # purpose (one line)
	"details": "customer_details",       # notes / longer description
	"date": "custom_start_date",
	"from": "custom_start_time",
	"end_date": "custom_end_date",
	"to": "custom_end_time",
	"scheduled": "scheduled_time",       # Datetime, kept in sync with start date + time
	"status": "status",
	"issue": "custom_issue_id",          # set → shown as Support Visit
	"opportunity": "custom_opportunity_id",
	"mode": "custom_appointment_mode",   # Select: Physical / Virtual
	"vendor": "custom_vendor",           # Link → Supplier (OEM / vendor joining)
	"platform": "custom_meeting_platform",  # Select: Microsoft Teams / Google Meet / Zoom / Other
	"link": "custom_meeting_link",       # Data — meeting URL
	"type": "custom_appointment_type",   # (optional) Select: Sales Visit / Product Demo / Support Visit
	"location": "custom_location",       # (optional) Data
	"checkin": "custom_check_in_time",   # (optional) Datetime
	"visit_status": "custom_visit_status",  # Select: Scheduled / In Meeting / Completed / Cancelled
	"date2": "custom_option_2_date",     # (optional) Date — second time the customer offered
	"from2": "custom_option_2_start",    # (optional) Time
	"to2": "custom_option_2_end",        # (optional) Time
	# --- added for the new 3-step form (all optional — add them in Customize Form)
	"call": "custom_source_call",        # (optional) Link → Call List — the call this visit was booked from
	"location_type": "custom_location_type",  # (optional) Select: Customer site / Our office / Other / Online
	"other_type": "custom_other_purpose",     # (optional) Data — typed purpose when type = Other
	# --- added for the appointment page (all optional)
	"slot_confirmed": "custom_slot_confirmed",  # (optional) Check — keeps option 2 after a slot is confirmed
	"attended": "custom_attended_contacts",     # (optional) Small Text — customer contacts who attended (Contact ids, comma separated)
	"outcome": "custom_visit_outcome",          # (optional) Select/Data — Opp pending / Lead created / Opportunity created / Linked / Follow-up / No requirement
	"lead": "custom_lead_id",                   # (optional) Link → Lead created from this visit
	"checkout": "custom_check_out_time",        # (optional) Datetime — when the visit was completed
	# --- added for Complete Visit (optional — without them the answers are saved as a comment)
	"budget": "custom_budget",                  # (optional) Currency / Data — approx. budget
	"decide_by": "custom_decision_date",        # (optional) Date — decision expected by
	"current_setup": "custom_current_setup",    # (optional) Data / Small Text — what the customer uses today
}

# without custom_visit_outcome the outcome is kept as a line "Outcome: …" in the notes field
OUTCOME_LINE = re.compile(r"^Outcome: (.+)$", re.M)

# Contact: Check field that marks a decision maker (optional — shows the "Decision maker" tag)
CONTACT_DM_FIELD = "custom_decision_maker"

# Sales person(s) = users in this Table MultiSelect (child doctype field: user)
PARTICIPANTS_FIELD = "custom_participants"

# Customer contacts and vendor contacts: Table MultiSelect fields whose child doctype
# has one Link → Contact field named "contact"
CONTACTS_FIELD = "custom_contacts"
VCONTACTS_FIELD = "custom_vendor_contacts"
CONTACT_CHILD_FIELD = "contact"

# "Teams" for picking people = Department of the user's Employee record
TEAM_SOURCE = "Department"

# Page status → your Status options. The first option that exists in your
# Select field is used, so this works with "Open/Closed" or "Scheduled/Completed".
STATUS_MAP = {
	"Scheduled": ["Scheduled", "Open", "Unverified"],
	"In Meeting": ["In Meeting"],
	"Completed": ["Completed", "Closed"],
	"Cancelled": ["Cancelled"],
}

MAX_ROWS = 500


# ---------------------------------------------------------------------------
# helpers
# ---------------------------------------------------------------------------
def _meta_fields():
	"""{page key: fieldname} only for fields that really exist in the doctype."""
	meta = frappe.get_meta(APPOINTMENT_DOCTYPE)
	return {k: f for k, f in FIELD_MAP.items() if f and meta.has_field(f)}


def _hhmm(value):
	"""Time / timedelta / datetime / string -> 'HH:MM'."""
	if not value:
		return ""
	try:
		t = get_time(value)
		return "{:02d}:{:02d}".format(t.hour, t.minute)
	except Exception:
		return cstr(value)[:5]


def _date(value):
	return getdate(value).isoformat() if value else ""


def _status_options():
	df = frappe.get_meta(APPOINTMENT_DOCTYPE).get_field(FIELD_MAP["status"])
	return [o.strip() for o in cstr(df.options if df else "").split("\n") if o.strip()]


def _to_doc_status(page_status):
	opts = _status_options()
	for o in STATUS_MAP.get(page_status, [page_status]):
		if o in opts:
			return o
	frappe.throw(_("Add a Select field 'custom_visit_status' to {0} with the options Scheduled, In Meeting, Completed, Cancelled (Customize Form)").format(APPOINTMENT_DOCTYPE))


def _page_status(d, fields):
	"""Page status: from custom_visit_status when it is set, else from the standard Status."""
	vs = cstr(d.get(fields["visit_status"])) if "visit_status" in fields else ""
	return vs or _to_page_status(cstr(d.get(fields["status"])) if "status" in fields else "")


def _set_status(doc, fields, page_status):
	"""Write the page status. With custom_visit_status it goes there, and the standard
	Status is kept in step (Open while scheduled / in meeting, Closed when done / cancelled)."""
	if "visit_status" in fields:
		doc.set(fields["visit_status"], page_status)
		std = "Closed" if page_status in ("Completed", "Cancelled") else "Open"
		if "status" in fields and std in _status_options():
			doc.set(fields["status"], std)
	elif "status" in fields:
		doc.set(fields["status"], _to_doc_status(page_status))


def _to_page_status(value):
	for page, opts in STATUS_MAP.items():
		if value in opts:
			return page
	return value or "Scheduled"


def _user_names(users):
	users = [u for u in set(users or []) if u]
	if not users:
		return {}
	return {u.name: (u.full_name or u.name) for u in frappe.get_all("User", filters={"name": ["in", users]}, fields=["name", "full_name"])}


def _multi(field, child_field, names):
	"""{appointment: [value, …]} from a Table MultiSelect field (empty when the field does not exist)."""
	df = frappe.get_meta(APPOINTMENT_DOCTYPE).get_field(field)
	if not names or not df or not df.options:
		return {}
	out = {}
	for p in frappe.get_all(df.options, filters={"parenttype": APPOINTMENT_DOCTYPE, "parentfield": field, "parent": ["in", names]}, fields=["parent", child_field], order_by="idx asc"):
		if p.get(child_field):
			out.setdefault(p.parent, []).append(p.get(child_field))
	return out


def _participants(names):
	"""{appointment: [user, …]} from the participants Table MultiSelect."""
	return _multi(PARTICIPANTS_FIELD, "user", names)


def _contact_names(contacts):
	contacts = [c for c in set(contacts or []) if c]
	if not contacts:
		return {}
	return {c.name: (c.full_name or " ".join(filter(None, [c.first_name, c.last_name])) or c.name)
		for c in frappe.get_all("Contact", filters={"name": ["in", contacts]}, fields=["name", "full_name", "first_name", "last_name"])}


def _row(d, fields, parts, names, extra=None):
	g = lambda k: d.get(fields[k]) if k in fields else None
	start = g("scheduled")
	frm = _hhmm(g("from")) or _hhmm(start)
	users = parts.get(d.get("name"), [])
	status = _page_status(d, fields)
	opp = cstr(g("opportunity"))
	return {
		"id": d.get("name"),
		"customer": cstr(g("cname")) or cstr(g("party")),
		"party": cstr(g("party")),
		"party_type": cstr(g("with")),
		"contact": cstr(g("email")) or cstr(g("phone")),
		"email": cstr(g("email")),
		"phone": cstr(g("phone")),
		"type": cstr(g("type")) or ("Support Visit" if g("issue") else "Sales Visit"),
		"date": _date(g("date")) or _date(start),
		"from": frm,
		"to": _hhmm(g("to")) or frm,
		"rep": users[0] if users else "",
		"rep_name": names.get(users[0], users[0]) if users else "",
		"reps": users,
		"rep_names": [names.get(u, u) for u in users],
		"location": cstr(g("location")),
		"purpose": cstr(g("subject")),
		"details": cstr(g("details")),
		"status": status,
		"checkin": _hhmm(g("checkin")),
		"opportunity": opp,
		"outcome": (cstr(g("outcome")) or _outcome_line(g("details")) or ("Opportunity created" if opp else "Lead created" if g("lead") else "Opp pending")) if status == "Completed" else "",
		"slot2": _slot2(g),
		"subject": cstr(g("subject")),
		"mode": cstr(g("mode")) or "Physical",
		"platform": cstr(g("platform")),
		"link": cstr(g("link")),
		"vendor": cstr(g("vendor")),
		"call": cstr(g("call")),
		"location_type": cstr(g("location_type")),
		"other_type": cstr(g("other_type")),
		"description": OUTCOME_LINE.sub("", cstr(g("details"))).strip(),
		"slot_confirmed": (bool(g("slot_confirmed")) if "slot_confirmed" in fields else None),
		"lead": cstr(g("lead")),
		"checkout": _hhmm(g("checkout")),
		**((extra or {}).get(d.get("name")) or {}),
	}


def _outcome_line(details):
	m = OUTCOME_LINE.search(cstr(details))
	return m.group(1).strip() if m else ""


OPT2_RE = re.compile(r"Option 2:\s*(\d{4}-\d{2}-\d{2})\s+(\d{1,2}:\d{2})\s*[–-]\s*(\d{1,2}:\d{2})")


def _slot2(g):
	"""Second time option: from the option-2 fields, else from the 'Option 2: …' line in the notes."""
	if g("date2"):
		frm = _hhmm(g("from2"))
		return {"date": _date(g("date2")), "from": frm, "to": _hhmm(g("to2")) or frm}
	m = OPT2_RE.search(cstr(g("details")))
	return {"date": m.group(1), "from": m.group(2).zfill(5), "to": m.group(3).zfill(5)} if m else None


def _set_slot2(doc, fields, date, frm, to):
	"""Save (or clear, when date is empty) the second option."""
	if "date2" in fields:
		_set(doc, fields, "date2", date or None)
		_set(doc, fields, "from2", frm or None)
		_set(doc, fields, "to2", to or None)
	if "details" in fields:
		lines = [l for l in cstr(doc.get(fields["details"])).split("\n") if not OPT2_RE.search(l)]
		if date and "date2" not in fields:
			lines.append("Option 2: {0} {1}–{2}".format(date, frm, to))
		doc.set(fields["details"], "\n".join(l for l in lines if l.strip()))


def _rows(docs):
	fields = _meta_fields()
	ids = [d.get("name") for d in docs]
	parts = _participants(ids)
	names = _user_names([u for us in parts.values() for u in us])
	cts = _multi(CONTACTS_FIELD, CONTACT_CHILD_FIELD, ids)
	vcts = _multi(VCONTACTS_FIELD, CONTACT_CHILD_FIELD, ids)
	cn = _contact_names([c for cs in list(cts.values()) + list(vcts.values()) for c in cs])
	vendors = [d.get(fields["vendor"]) for d in docs if "vendor" in fields and d.get(fields["vendor"])]
	vn = {s.name: s.supplier_name or s.name for s in frappe.get_all("Supplier", filters={"name": ["in", vendors]}, fields=["name", "supplier_name"])} if vendors else {}
	extra = {}
	for i in ids:
		c, v = cts.get(i, []), vcts.get(i, [])
		e = {"contacts": c, "contact_names": [cn.get(x, x) for x in c], "vcontacts": v, "vcontact_names": [cn.get(x, x) for x in v]}
		if c:
			e["contact"] = ", ".join(e["contact_names"])
		extra[i] = e
	rows = [_row(d, fields, parts, names, extra) for d in docs]
	for r in rows:
		r["vendor_name"] = vn.get(r["vendor"], r["vendor"])
	return rows


def _set_contacts(doc, field, contacts):
	"""Replace a contacts Table MultiSelect with these Contact names (skips when the field does not exist)."""
	if not frappe.get_meta(APPOINTMENT_DOCTYPE).has_field(field):
		return False
	seen = []
	for c in contacts or []:
		if c and c not in seen and frappe.db.exists("Contact", c):
			seen.append(c)
	doc.set(field, [{CONTACT_CHILD_FIELD: c} for c in seen])
	return True


def _set(doc, fields, key, value):
	if key in fields:
		doc.set(fields[key], value)


def _set_times(doc, fields, date, frm, to):
	_set(doc, fields, "date", date)
	_set(doc, fields, "end_date", date)
	_set(doc, fields, "from", frm)
	_set(doc, fields, "to", to)
	if date and frm:
		_set(doc, fields, "scheduled", get_datetime("{0} {1}:00".format(date, frm[:5])))


def _set_reps(doc, users):
	"""Replace the participants (Table MultiSelect) with these users, in order, no duplicates."""
	if not frappe.get_meta(APPOINTMENT_DOCTYPE).has_field(PARTICIPANTS_FIELD):
		frappe.throw(_("Field '{0}' not found in {1}").format(PARTICIPANTS_FIELD, APPOINTMENT_DOCTYPE))
	seen = []
	for u in users or []:
		if u and u not in seen and frappe.db.exists("User", u):
			seen.append(u)
	doc.set(PARTICIPANTS_FIELD, [{"user": u} for u in seen])


# ---------------------------------------------------------------------------
# API
# ---------------------------------------------------------------------------
@frappe.whitelist()
def get_appointments(from_date=None, to_date=None):
	"""List of appointments for the page. Respects user permissions."""
	if not frappe.db.exists("DocType", APPOINTMENT_DOCTYPE):
		return {"ok": False, "message": _("DocType {0} not found").format(APPOINTMENT_DOCTYPE)}
	fields = _meta_fields()
	date_f = fields.get("date") or fields.get("scheduled")
	if not date_f:
		return {"ok": False, "message": _("No date field found in {0}. Check FIELD_MAP in appointment_list.py").format(APPOINTMENT_DOCTYPE)}

	filters = {}
	if from_date and to_date:
		filters[date_f] = ["between", [from_date, to_date]]
	elif from_date:
		filters[date_f] = [">=", from_date]

	docs = frappe.get_list(
		APPOINTMENT_DOCTYPE,
		filters=filters,
		fields=["name"] + list(set(fields.values())),
		order_by="{0} desc".format(date_f),
		limit_page_length=MAX_ROWS,
	)
	return {"ok": True, "rows": _rows(docs), "missing": [k for k in FIELD_MAP if k not in fields]}


# ---------------------------------------------------------------------------
# Settings for the new form — all read from the site, nothing fixed in the page
# ---------------------------------------------------------------------------
DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
DEFAULT_TYPES = ["Sales Visit", "Product Demo", "Support Visit"]


@frappe.whitelist()
def get_settings():
	"""Working hours per weekday, holidays, slot length and appointment types.
	Hours, slot length and holidays come from ERPNext's Appointment Booking Settings.
	Types come from the options of the Appointment type field (when it exists)."""
	out = {"hours": {}, "step": 30, "durations": [30, 60, 90, 120], "holidays": [], "types": DEFAULT_TYPES, "source": "default"}

	if frappe.db.exists("DocType", "Appointment Booking Settings"):
		st = frappe.get_single("Appointment Booking Settings")
		dur = int(st.get("appointment_duration") or 0)
		if dur > 0:
			out["step"] = dur if dur <= 60 else 60
			out["durations"] = [dur * i for i in (1, 2, 3, 4)]
		for row in st.get("availability_of_slots") or []:
			day = row.get("day_of_week")
			if day in DAYS and row.get("from_time") and row.get("to_time"):
				# weekday number as JavaScript counts it: Sunday = 0 … Saturday = 6
				js_day = str((DAYS.index(day) + 1) % 7)
				out["hours"].setdefault(js_day, []).append([_hhmm(row.get("from_time")), _hhmm(row.get("to_time"))])
		if out["hours"]:
			out["source"] = "Appointment Booking Settings"
		if st.get("holiday_list"):
			hols = frappe.get_all("Holiday", filters={"parent": st.holiday_list, "holiday_date": [">=", frappe.utils.add_days(nowdate(), -62)]},
				fields=["holiday_date", "description"], order_by="holiday_date asc", limit_page_length=400)
			out["holidays"] = [_date(h.holiday_date) for h in hols]
			# names for the calendar ("Christmas Day")
			out["holiday_names"] = {_date(h.holiday_date): re.sub(r"<[^>]+>", "", cstr(h.description)).strip() for h in hols if cstr(h.description).strip()}
			out["holiday_list"] = st.holiday_list

	if not out["hours"]:
		# nothing set in Appointment Booking Settings: Monday–Saturday, 09:00–13:00 and 14:00–18:00
		out["hours"] = {str(d): [["09:00", "13:00"], ["14:00", "18:00"]] for d in range(1, 7)}

	df = frappe.get_meta(APPOINTMENT_DOCTYPE).get_field(FIELD_MAP.get("type"))
	if df and df.fieldtype == "Select":
		types = [o.strip() for o in cstr(df.options).split("\n") if o.strip()]
		if types:
			out["types"] = types
	return out


@frappe.whitelist()
def get_busy_range(start, end, except_name=None):
	"""Every participant's bookings between two dates (inclusive), across ALL appointments."""
	fields = _meta_fields()
	date_f = fields.get("date")
	if not start or not end or not date_f:
		return []
	filters = {date_f: ["between", [start, end]]}
	if except_name:
		filters["name"] = ["!=", except_name]
	if "visit_status" in fields:
		filters[fields["visit_status"]] = ["!=", "Cancelled"]
	elif "status" in fields:
		cancelled = [o for o in STATUS_MAP["Cancelled"] if o in _status_options()]
		if cancelled:
			filters[fields["status"]] = ["not in", cancelled]
	docs = frappe.get_all(APPOINTMENT_DOCTYPE, filters=filters, fields=["name"] + list(set(fields.values())), limit_page_length=5000)
	out = []
	for r in _rows(docs):
		for u in r["reps"]:
			out.append({"id": r["id"], "user": u, "date": r["date"], "from": r["from"], "to": r["to"], "customer": r["customer"]})
	return out


@frappe.whitelist()
def get_people():
	"""Everyone who can be added: active system users, with their team (Department) and designation."""
	users = frappe.get_all("User", filters={"enabled": 1, "user_type": "System User", "name": ["not in", ["Administrator", "Guest"]]}, fields=["name", "full_name"])
	emp = {}
	for e in frappe.get_all("Employee", filters={"user_id": ["is", "set"], "status": "Active"}, fields=["user_id", "department", "designation"]):
		emp[e.user_id] = e
	out = []
	for u in users:
		e = emp.get(u.name) or {}
		team = cstr(e.get("department")) if TEAM_SOURCE == "Department" else ""
		# "Sales - ABC" → "Sales"
		team = team.rsplit(" - ", 1)[0] if team else ""
		out.append({"user": u.name, "name": u.full_name or u.name, "team": team or "Other", "designation": cstr(e.get("designation"))})
	return sorted(out, key=lambda x: (x["team"] == "Other", x["team"].lower(), x["name"].lower()))


@frappe.whitelist()
def search_suppliers(txt=""):
	"""OEM / vendor search for the new form."""
	txt = cstr(txt).strip()
	rows = frappe.get_list(
		"Supplier",
		filters={"disabled": 0},
		or_filters=({"name": ["like", "%{0}%".format(txt)], "supplier_name": ["like", "%{0}%".format(txt)]} if txt else None),
		fields=["name", "supplier_name", "supplier_group", "country"],
		order_by="supplier_name asc",
		limit_page_length=15,
	)
	return [{"value": r.name, "label": r.supplier_name or r.name, "sub": " · ".join(x for x in [r.supplier_group, r.country] if x and not x.startswith("All "))} for r in rows]


def _linked_contacts(doctype, name):
	cnames = frappe.get_all("Dynamic Link", filters={"parenttype": "Contact", "link_doctype": doctype, "link_name": name}, pluck="parent")
	if not cnames:
		return []
	meta = frappe.get_meta("Contact")
	fields = ["name", "full_name", "first_name", "last_name", "email_id", "mobile_no", "phone"] + (["designation"] if meta.has_field("designation") else [])
	return [{
		"value": c.name,
		"label": c.full_name or " ".join(filter(None, [c.first_name, c.last_name])) or c.name,
		"email": c.email_id or "",
		"phone": c.mobile_no or c.phone or "",
		"designation": cstr(c.get("designation")),
	} for c in frappe.get_all("Contact", filters={"name": ["in", cnames]}, fields=fields, order_by="full_name asc")]


@frappe.whitelist()
def get_supplier_info(supplier):
	if not supplier or not frappe.db.exists("Supplier", supplier):
		return {"label": supplier, "contacts": []}
	return {"label": frappe.db.get_value("Supplier", supplier, "supplier_name") or supplier, "contacts": _linked_contacts("Supplier", supplier)}


@frappe.whitelist()
def get_day_busy(date, except_name=None):
	"""Every participant's bookings on one date, across ALL appointments (for free / busy)."""
	fields = _meta_fields()
	date_f = fields.get("date")
	if not date or not date_f:
		return []
	filters = {date_f: date}
	if except_name:
		filters["name"] = ["!=", except_name]
	if "visit_status" in fields:
		filters[fields["visit_status"]] = ["!=", "Cancelled"]
	elif "status" in fields:
		cancelled = [o for o in STATUS_MAP["Cancelled"] if o in _status_options()]
		if cancelled:
			filters[fields["status"]] = ["not in", cancelled]
	docs = frappe.get_all(APPOINTMENT_DOCTYPE, filters=filters, fields=["name"] + list(set(fields.values())), limit_page_length=1000)
	out = []
	for r in _rows(docs):
		for u in r["reps"]:
			out.append({"id": r["id"], "user": u, "from": r["from"], "to": r["to"], "customer": r["customer"]})
	return out


@frappe.whitelist()
def get_masters():
	"""Customers (with contacts + address) and sales persons (users) for the page."""
	customers = frappe.get_list("Customer", filters={"disabled": 0}, fields=["name", "customer_name"], order_by="customer_name asc", limit_page_length=2000)
	names = [c.name for c in customers]
	out = {c.name: {"label": c.customer_name or c.name, "contacts": [], "addr": ""} for c in customers}

	if names:
		links = frappe.get_all("Dynamic Link", filters={"parenttype": "Contact", "link_doctype": "Customer", "link_name": ["in", names]}, fields=["parent", "link_name"])
		if links:
			contacts = {
				c.name: c for c in frappe.get_all(
					"Contact", filters={"name": ["in", list({l.parent for l in links})]},
					fields=["name", "full_name", "first_name", "last_name", "email_id", "mobile_no", "phone"],
				)
			}
			for l in links:
				c = contacts.get(l.parent)
				if c and l.link_name in out:
					out[l.link_name]["contacts"].append({
						"value": c.name,
						"label": c.full_name or " ".join(filter(None, [c.first_name, c.last_name])) or c.name,
						"email": c.email_id or "",
						"phone": c.mobile_no or c.phone or "",
					})

		alinks = frappe.get_all("Dynamic Link", filters={"parenttype": "Address", "link_doctype": "Customer", "link_name": ["in", names]}, fields=["parent", "link_name"])
		if alinks:
			addrs = {
				a.name: ", ".join(filter(None, [a.address_line1, a.city]))
				for a in frappe.get_all("Address", filters={"name": ["in", list({l.parent for l in alinks})]}, fields=["name", "address_line1", "city"])
			}
			for l in alinks:
				if l.link_name in out and not out[l.link_name]["addr"]:
					out[l.link_name]["addr"] = addrs.get(l.parent, "")

	# sales persons = users linked to an enabled Sales Person (via Employee); else all system users
	users = frappe.db.sql_list("""
		SELECT DISTINCT e.user_id FROM `tabSales Person` sp
		INNER JOIN `tabEmployee` e ON e.name = sp.employee
		WHERE sp.enabled = 1 AND IFNULL(e.user_id, '') != ''
	""")
	if not users:
		users = frappe.get_all("User", filters={"enabled": 1, "user_type": "System User", "name": ["not in", ["Administrator", "Guest"]]}, pluck="name")
	un = _user_names(users)
	reps = sorted([{"value": u, "label": un.get(u, u)} for u in users], key=lambda x: x["label"].lower())
	return {"customers": out, "reps": reps}


@frappe.whitelist()
def search_customers(txt=""):
	"""Customer search for the new form: name + territory only (no long address text)."""
	txt = cstr(txt).strip()
	rows = frappe.get_list(
		"Customer",
		filters={"disabled": 0},
		or_filters=({"name": ["like", "%{0}%".format(txt)], "customer_name": ["like", "%{0}%".format(txt)]} if txt else None),
		fields=["name", "customer_name", "territory", "customer_group"],
		order_by="customer_name asc",
		limit_page_length=15,
	)
	team = _customer_sales([r.name for r in rows])
	return [{
		"value": r.name,
		"label": r.customer_name or r.name,
		"sub": " · ".join(x for x in [r.territory, r.customer_group] if x and not x.startswith("All ")),
		"sales": ", ".join(team.get(r.name, {}).get("names", [])),
	} for r in rows]


def _customer_sales(customers):
	"""{customer: {"names": [sales person names], "users": [their users]}}
	from the Customer's Sales Team table, plus its Account Manager (a user)."""
	out = {}
	if not customers:
		return out
	sp_rows = frappe.get_all("Sales Team", filters={"parenttype": "Customer", "parent": ["in", customers]}, fields=["parent", "sales_person"], order_by="idx asc")
	sps = list({r.sales_person for r in sp_rows if r.sales_person})
	sp_user = {}
	if sps:
		emp = {s.name: s.employee for s in frappe.get_all("Sales Person", filters={"name": ["in", sps]}, fields=["name", "employee"])}
		emp_user = {e.name: e.user_id for e in frappe.get_all("Employee", filters={"name": ["in", [e for e in emp.values() if e]]}, fields=["name", "user_id"])}
		sp_user = {s: emp_user.get(e) for s, e in emp.items()}
	for r in sp_rows:
		d = out.setdefault(r.parent, {"names": [], "users": []})
		if r.sales_person not in d["names"]:
			d["names"].append(r.sales_person)
		u = sp_user.get(r.sales_person)
		if u and u not in d["users"]:
			d["users"].append(u)
	if frappe.get_meta("Customer").has_field("account_manager"):
		for c in frappe.get_all("Customer", filters={"name": ["in", customers], "account_manager": ["is", "set"]}, fields=["name", "account_manager"]):
			d = out.setdefault(c.name, {"names": [], "users": []})
			if c.account_manager not in d["users"]:
				d["users"].append(c.account_manager)
				if not d["names"]:
					d["names"].append(_user_names([c.account_manager]).get(c.account_manager, c.account_manager))
	return out


@frappe.whitelist()
def search_items(txt=""):
	"""Item search for "Add product": code, name, group · brand and the selling price."""
	txt = cstr(txt).strip()
	filters = {"disabled": 0}
	if frappe.get_meta("Item").has_field("is_sales_item"):
		filters["is_sales_item"] = 1
	rows = frappe.get_list(
		"Item",
		filters=filters,
		or_filters=({"name": ["like", "%{0}%".format(txt)], "item_name": ["like", "%{0}%".format(txt)]} if txt else None),
		fields=["name", "item_name", "item_group", "brand"],
		order_by="item_name asc",
		limit_page_length=15,
	)
	rates = {}
	if rows:
		for p in frappe.get_all("Item Price", filters={"item_code": ["in", [r.name for r in rows]], "selling": 1}, fields=["item_code", "price_list_rate"], order_by="modified desc"):
			rates.setdefault(p.item_code, flt(p.price_list_rate))
	return [{
		"value": r.name,
		"label": r.item_name or r.name,
		"sub": " · ".join(x for x in [r.item_group, r.brand] if x and not x.startswith("All ")),
		"rate": rates.get(r.name, 0),
	} for r in rows]


@frappe.whitelist()
def get_customer_info(customer):
	"""Contacts + first address of one customer (new form, after picking the customer)."""
	if not customer or not frappe.db.exists("Customer", customer):
		return {"label": customer, "contacts": [], "addr": ""}
	out = {"label": frappe.db.get_value("Customer", customer, "customer_name") or customer, "contacts": _linked_contacts("Customer", customer), "addr": ""}
	anames = frappe.get_all("Dynamic Link", filters={"parenttype": "Address", "link_doctype": "Customer", "link_name": customer}, pluck="parent")
	if anames:
		a = frappe.db.get_value("Address", anames[0], ["address_line1", "city"], as_dict=True) or {}
		out["addr"] = ", ".join(filter(None, [a.get("address_line1"), a.get("city")]))
	team = _customer_sales([customer]).get(customer, {})
	out["reps"] = team.get("users", [])
	un = _user_names(out["reps"])
	out["rep_names"] = [un.get(u, u) for u in out["reps"]]
	return out


PARTY_TYPES = ("Customer", "Prospect", "Lead")


def _party_label(ptype, name):
	"""Display name of a Customer / Prospect / Lead."""
	if ptype == "Customer":
		return frappe.db.get_value("Customer", name, "customer_name") or name
	if ptype == "Prospect":
		return frappe.db.get_value("Prospect", name, "company_name") or name
	if ptype == "Lead":
		v = frappe.db.get_value("Lead", name, ["company_name", "lead_name"], as_dict=True) or {}
		return v.get("company_name") or v.get("lead_name") or name
	return name


def _first_address(ptype, name):
	anames = frappe.get_all("Dynamic Link", filters={"parenttype": "Address", "link_doctype": ptype, "link_name": name}, pluck="parent")
	if not anames:
		return ""
	a = frappe.db.get_value("Address", anames[0], ["address_line1", "address_line2", "city"], as_dict=True) or {}
	return ", ".join(filter(None, [a.get("address_line1"), a.get("address_line2"), a.get("city")]))


def _party_calls(ptype, name):
	"""Recent calls of this party (Call List: related_to / name1) — for "Link a call"."""
	if not frappe.db.exists("DocType", "Call List"):
		return []
	meta = frappe.get_meta("Call List")
	if not (meta.has_field("related_to") and meta.has_field("name1")):
		return []
	rows = frappe.get_list("Call List", filters={"related_to": ptype, "name1": name},
		fields=["name", "subject"] + (["start_date"] if meta.has_field("start_date") else []),
		order_by="creation desc", limit_page_length=6)
	return [{"name": r.name, "subject": cstr(r.subject), "date": _date(r.get("start_date"))} for r in rows]


@frappe.whitelist()
def search_parties(ptype="Customer", txt=""):
	"""New form search: Customers, Prospects or Leads (name + territory, no long text)."""
	txt = cstr(txt).strip()
	like = "%{0}%".format(txt)
	if ptype == "Customer":
		return search_customers(txt)
	if ptype == "Prospect":
		if not frappe.db.exists("DocType", "Prospect"):
			return []
		rows = frappe.get_list("Prospect",
			or_filters=({"name": ["like", like], "company_name": ["like", like]} if txt else None),
			fields=["name", "company_name", "territory", "industry"], order_by="company_name asc", limit_page_length=15)
		return [{"value": r.name, "label": r.company_name or r.name,
			"sub": " · ".join(x for x in [r.territory, r.industry] if x and not x.startswith("All ")), "sales": ""} for r in rows]
	if ptype == "Lead":
		rows = frappe.get_list("Lead", filters={"status": ["not in", ["Converted", "Do Not Contact"]]},
			or_filters=({"name": ["like", like], "lead_name": ["like", like], "company_name": ["like", like]} if txt else None),
			fields=["name", "lead_name", "company_name", "status", "territory"], order_by="modified desc", limit_page_length=15)
		return [{"value": r.name, "label": r.company_name or r.lead_name or r.name,
			"sub": " · ".join(x for x in [r.lead_name if r.company_name else "", r.status, r.territory] if x and not x.startswith("All ")), "sales": ""} for r in rows]
	return []


@frappe.whitelist()
def get_party_info(ptype, name):
	"""Contacts, first address, sales persons and recent calls of one Customer / Prospect / Lead."""
	if ptype not in PARTY_TYPES or not name or not frappe.db.exists(ptype, name):
		return {"label": name, "contacts": [], "addr": "", "reps": [], "rep_names": [], "calls": []}
	if ptype == "Customer":
		out = get_customer_info(name)
		out["addr"] = _first_address("Customer", name) or out.get("addr", "")
	else:
		out = {"label": _party_label(ptype, name), "contacts": _linked_contacts(ptype, name), "addr": _first_address(ptype, name), "reps": []}
		owner_f = "prospect_owner" if ptype == "Prospect" else "lead_owner"
		if frappe.get_meta(ptype).has_field(owner_f):
			owner = frappe.db.get_value(ptype, name, owner_f)
			if owner and frappe.db.exists("User", owner):
				out["reps"] = [owner]
		un = _user_names(out["reps"])
		out["rep_names"] = [un.get(u, u) for u in out["reps"]]
	out["calls"] = _party_calls(ptype, name)
	return out


@frappe.whitelist()
def create_appointment(data):
	"""Create one Appointment from the page's new form (Customer, Prospect or Lead)."""
	data = frappe.parse_json(data) if isinstance(data, str) else data
	ptype = data.get("ptype") or "Customer"
	party = data.get("customer")
	if ptype not in PARTY_TYPES:
		frappe.throw(_("Related to must be Customer, Prospect or Lead"))
	if not party or not data.get("date"):
		frappe.throw(_("{0} and date are required").format(_(ptype)))
	if not frappe.db.exists(ptype, party):
		frappe.throw(_("{0} {1} not found").format(_(ptype), party))
	fields = _meta_fields()
	doc = frappe.new_doc(APPOINTMENT_DOCTYPE)

	# appointment type must be one of the Select options (Customize Form → custom_appointment_type)
	atype = cstr(data.get("type")).strip()
	if atype and "type" in fields:
		df = frappe.get_meta(APPOINTMENT_DOCTYPE).get_field(fields["type"])
		if df.fieldtype == "Select" and atype not in [o.strip() for o in cstr(df.options).split("\n")]:
			frappe.throw(_("Add '{0}' to the options of {1} → {2} (Customize Form), then save again").format(atype, APPOINTMENT_DOCTYPE, df.label or fields["type"]))

	contacts = data.get("contacts") or ([data.get("contact")] if data.get("contact") else [])
	email = phone = ""
	first = next((c for c in contacts if c and frappe.db.exists("Contact", c)), None)
	if first:
		c = frappe.db.get_value("Contact", first, ["email_id", "mobile_no", "phone"], as_dict=True) or {}
		email, phone = c.get("email_id") or "", c.get("mobile_no") or c.get("phone") or ""
	if not email and ptype == "Customer":
		email = frappe.db.get_value("Customer", party, "email_id") or ""
	if ptype == "Lead" and not (email or phone):
		l = frappe.db.get_value("Lead", party, ["email_id", "mobile_no", "phone"], as_dict=True) or {}
		email, phone = l.get("email_id") or "", l.get("mobile_no") or l.get("phone") or ""

	_set(doc, fields, "with", ptype)
	_set(doc, fields, "party", party)
	_set(doc, fields, "cname", _party_label(ptype, party))
	_set(doc, fields, "email", email)
	_set(doc, fields, "phone", phone)
	_set(doc, fields, "type", atype or None)
	_set(doc, fields, "location", data.get("location"))
	_set(doc, fields, "location_type", data.get("location_type"))
	_set(doc, fields, "mode", data.get("mode"))
	_set(doc, fields, "platform", data.get("platform"))
	_set(doc, fields, "link", data.get("link"))
	_set(doc, fields, "other_type", cstr(data.get("other_type")).strip() if atype == "Other" else "")
	call = cstr(data.get("call")).strip()
	if call and frappe.db.exists("DocType", "Call List") and frappe.db.exists("Call List", call):
		_set(doc, fields, "call", call)
	else:
		call = ""
	if data.get("vendor") and frappe.db.exists("Supplier", data.get("vendor")):
		_set(doc, fields, "vendor", data.get("vendor"))
	_set_status(doc, fields, "Scheduled")
	_set_times(doc, fields, data.get("date"), data.get("from"), data.get("to"))

	# description (new form) — older callers send "purpose"
	description = cstr(data.get("description") or data.get("purpose")).strip()
	subject = cstr(data.get("subject")).strip() or (description.split("\n")[0][:140] if description else "{0} · {1}".format(atype or "Visit", party))
	_set(doc, fields, "subject", subject[:140])
	notes = [description] if description else []
	if atype == "Other" and data.get("other_type") and "other_type" not in fields:
		notes.append(_("Purpose: {0}").format(data.get("other_type")))
	if data.get("location_type") and "location_type" not in fields:
		notes.append(_("Where: {0}").format(data.get("location_type")))
	if data.get("location") and "location" not in fields:
		notes.append(_("Location: {0}").format(data.get("location")))
	if data.get("mode") and "mode" not in fields:
		notes.append(_("Type: {0}").format(data.get("mode")))
	if data.get("link") and "link" not in fields:
		notes.append(_("Meeting: {0} {1}").format(data.get("platform") or "", data.get("link")))
	if call and "call" not in fields:
		notes.append(_("From call: {0}").format(call))
	if len(contacts) > 1 and not frappe.get_meta(APPOINTMENT_DOCTYPE).has_field(CONTACTS_FIELD):
		notes.append(_("Contacts: {0}").format(", ".join(_contact_names(contacts).values())))
	_set(doc, fields, "details", "\n".join(notes))
	s2 = data.get("slot2") or {}
	if s2.get("date"):
		_set_slot2(doc, fields, s2.get("date"), s2.get("from"), s2.get("to"))

	reps = data.get("reps") or ([data.get("rep")] if data.get("rep") else [])
	if reps:
		_set_reps(doc, reps)
	_set_contacts(doc, CONTACTS_FIELD, contacts)
	_set_contacts(doc, VCONTACTS_FIELD, data.get("vcontacts") or [])
	doc.insert()
	if call:
		doc.add_comment("Info", _("Booked from call {0}").format(call))
	return {"name": doc.name, "row": _rows([doc.as_dict()])[0]}


@frappe.whitelist()
def update_appointment(name, values):
	"""Assign sales person, confirm time, check in, cancel."""
	values = frappe.parse_json(values) if isinstance(values, str) else values
	fields = _meta_fields()
	doc = frappe.get_doc(APPOINTMENT_DOCTYPE, name)
	doc.check_permission("write")

	if "reps" in values:
		_set_reps(doc, values.get("reps") or [])
	elif "rep" in values:
		_set_reps(doc, [values.get("rep")] if values.get("rep") else [])
	if values.get("date"):
		_set_times(doc, fields, values.get("date"), values.get("from"), values.get("to"))
	if "date2" in values:
		_set_slot2(doc, fields, values.get("date2"), values.get("from2"), values.get("to2"))
	if "slot_confirmed" in values:
		_set(doc, fields, "slot_confirmed", 1 if values.get("slot_confirmed") else 0)
	if values.get("status"):
		_set_status(doc, fields, values.get("status"))
	if "checkin" in values:
		if "checkin" in fields:
			ft = frappe.get_meta(APPOINTMENT_DOCTYPE).get_field(fields["checkin"]).fieldtype
			doc.set(fields["checkin"], now_datetime() if ft == "Datetime" else nowtime())
		doc.add_comment("Info", _("Checked in at {0} by {1}").format(nowtime()[:5], get_fullname()))

	doc.save()
	return {"name": doc.name, "row": _rows([doc.as_dict()])[0]}


# ===========================================================================
# Appointment page (screen 2): description points, people who attended,
# customer, the call it came from, Business Requirement and activity
#   Description points = Comments on the appointment (comment_type "Comment"),
#   text starts with "[Tag] " when a tag other than General was picked.
#   System lines (check-in, booked from call) are comment_type "Info".
# ===========================================================================
NOTE_TAGS = ("General", "Current setup", "Decision", "Budget", "Concern")
ATTENDEES_MARK = "<!--apl-attendees:"
NOTE_RE = re.compile(r"^\[(Current setup|Decision|Budget|Concern)\]\s*")


def _plain(html):
	return re.sub(r"<[^>]+>", "", cstr(html)).replace("&nbsp;", " ").strip()


def _visit_comments(name):
	return frappe.get_all("Comment", filters={"reference_doctype": APPOINTMENT_DOCTYPE, "reference_name": name, "comment_type": ["in", ["Comment", "Info"]]},
		fields=["name", "comment_type", "content", "owner", "comment_email", "creation"], order_by="creation desc", limit_page_length=300)


def _attended(doc, fields, comments=None):
	"""Contact ids ticked as attended: from custom_attended_contacts, else the latest attendees comment."""
	if "attended" in fields:
		return [x.strip() for x in cstr(doc.get(fields["attended"])).split(",") if x.strip()]
	for c in comments if comments is not None else _visit_comments(doc.name):
		if ATTENDEES_MARK in cstr(c.content):
			ids = cstr(c.content).split(ATTENDEES_MARK, 1)[1].split("-->", 1)[0]
			return [x.strip() for x in ids.split(",") if x.strip()]
	return None


@frappe.whitelist()
def get_visit(name):
	"""Everything the appointment page needs beyond the list row."""
	doc = frappe.get_doc(APPOINTMENT_DOCTYPE, name)
	doc.check_permission("read")
	fields = _meta_fields()
	row = _rows([doc.as_dict()])[0]
	comments = _visit_comments(name)
	users = _user_names([c.owner for c in comments] + [doc.owner])

	notes, acts = [], []
	for c in comments:
		text = _plain(c.content)
		if c.comment_type == "Comment" and ATTENDEES_MARK not in cstr(c.content) and not text.startswith("Checked in at"):
			m = NOTE_RE.match(text)
			notes.append({"id": c.name, "tag": m.group(1) if m else "General", "text": NOTE_RE.sub("", text),
				"by": c.owner, "by_name": users.get(c.owner, c.owner), "at": cstr(c.creation)[:16], "mine": c.owner == frappe.session.user})
		elif text and ATTENDEES_MARK not in cstr(c.content):
			acts.append({"t": text, "at": cstr(c.creation)[:16], "by": users.get(c.owner, c.owner), "kind": "info"})
	acts.append({"t": _("Appointment created") + (" " + _("from call {0}").format(row["call"]) if row.get("call") else ""),
		"at": cstr(doc.creation)[:16], "by": users.get(doc.owner, doc.owner), "kind": "created"})

	# the party and all its contacts (People card)
	ptype, party = row["party_type"] or "Customer", row["party"]
	contacts, addr = [], ""
	if ptype in PARTY_TYPES and party and frappe.db.exists(ptype, party):
		contacts = _linked_contacts(ptype, party)
		addr = _first_address(ptype, party)
		dm = frappe.get_meta("Contact").has_field(CONTACT_DM_FIELD)
		dms = set(frappe.get_all("Contact", filters={"name": ["in", [c["value"] for c in contacts]], CONTACT_DM_FIELD: 1}, pluck="name")) if dm and contacts else set()
		for c in contacts:
			c["dm"] = c["value"] in dms
	invited = row.get("contacts") or []
	contacts.sort(key=lambda c: (c["value"] not in invited, c["label"].lower()))
	attended = _attended(doc, fields, comments)

	call = None
	if row.get("call") and frappe.db.exists("DocType", "Call List") and frappe.db.exists("Call List", row["call"]):
		cm = frappe.get_meta("Call List")
		cf = ["name", "subject", "status"] + [f for f in ("custom_outcome", "description", "start_date") if cm.has_field(f)]
		c = frappe.db.get_value("Call List", row["call"], cf, as_dict=True) or {}
		call = {"name": c.get("name"), "subject": cstr(c.get("subject")), "status": cstr(c.get("status")),
			"outcome": cstr(c.get("custom_outcome")), "notes": _plain(c.get("description")), "date": _date(c.get("start_date"))}

	br = None
	if frappe.db.exists("DocType", BR_DOCTYPE):
		bn = _br_name_for(name)
		if bn:
			b = frappe.get_doc(BR_DOCTYPE, bn)
			br = {"name": bn, "status": cstr(b.get("status")), "reqs": len(b.get(_rq()) or []), "lead": cstr(b.get("lead")), "opportunity": cstr(b.get("opportunity"))}

	return {
		"row": row, "notes": notes, "acts": acts[:20],
		"party": {"type": ptype, "name": party, "label": row["customer"], "addr": addr},
		"contacts": contacts, "attended": attended if attended is not None else invited,
		"call": call, "br": br,
		"lead": _visit_lead(row, br, comments), "opportunity": _visit_opp(name, row, br),
	}


@frappe.whitelist()
def add_visit_note(name, text, tag="General"):
	doc = frappe.get_doc(APPOINTMENT_DOCTYPE, name)
	doc.check_permission("write")
	text = cstr(text).strip()
	if not text:
		frappe.throw(_("Write something first"))
	tag = tag if tag in NOTE_TAGS else "General"
	doc.add_comment("Comment", ("[{0}] ".format(tag) if tag != "General" else "") + frappe.utils.escape_html(text))
	return get_visit(name)


@frappe.whitelist()
def delete_visit_note(name, note):
	doc = frappe.get_doc(APPOINTMENT_DOCTYPE, name)
	doc.check_permission("write")
	c = frappe.get_doc("Comment", note)
	if c.reference_doctype != APPOINTMENT_DOCTYPE or c.reference_name != name or c.comment_type != "Comment":
		frappe.throw(_("This point does not belong to {0}").format(name))
	if c.owner != frappe.session.user and "System Manager" not in frappe.get_roles():
		frappe.throw(_("Only {0} can delete this point").format(get_fullname(c.owner)))
	frappe.delete_doc("Comment", note, ignore_permissions=True)
	return get_visit(name)


@frappe.whitelist()
def set_attended(name, contacts="[]"):
	"""Customer contacts who attended the visit."""
	doc = frappe.get_doc(APPOINTMENT_DOCTYPE, name)
	doc.check_permission("write")
	contacts = frappe.parse_json(contacts) if isinstance(contacts, str) else (contacts or [])
	contacts = [c for c in contacts if c and frappe.db.exists("Contact", c)]
	fields = _meta_fields()
	if "attended" in fields:
		doc.set(fields["attended"], ",".join(contacts))
		doc.save()
	else:
		names = _contact_names(contacts)
		label = ", ".join(names.get(c, c) for c in contacts) or _("nobody")
		doc.add_comment("Comment", _("Customer attendees: {0}").format(frappe.utils.escape_html(label)) + "{0}{1}-->".format(ATTENDEES_MARK, ",".join(contacts)))
	return get_visit(name)


@frappe.whitelist()
def create_visit_br(name):
	"""Business Requirement from this visit (or the one already made). The description points are copied in."""
	if not frappe.db.exists("DocType", BR_DOCTYPE):
		frappe.throw(_("DocType {0} not found").format(BR_DOCTYPE))
	br = _get_or_create_br(name)
	v = get_visit(name)
	lines = [x for x in [v["row"].get("subject"), v["row"].get("description")] if x]
	lines += [("{0}: ".format(n["tag"]) if n["tag"] != "General" else "") + n["text"] for n in reversed(v["notes"])]
	if frappe.get_meta(BR_DOCTYPE).has_field("source_details"):
		br.source_details = "\n".join(lines)
		br.save()
	return {"name": br.name}


# ---------------------------------------------------------------------------
# Lead / Opportunity from a completed visit
#   Lead: created here (standard Lead doctype) and linked back.
#   Opportunity: made on the opp-list new form; that form calls
#   link_visit_opportunity after saving to link it back here.
# ---------------------------------------------------------------------------
LEAD_MARK = re.compile(r"Lead (\S+) created from this appointment")
OPP_APPT_FIELD = "custom_appointment"   # (optional) Opportunity: Link → Appointment it came from


def _visit_lead(row, br, comments):
	if row.get("lead"):
		return row["lead"]
	if br and br.get("lead"):
		return br["lead"]
	for c in comments:
		m = LEAD_MARK.search(_plain(c.content))
		if m and frappe.db.exists("Lead", m.group(1)):
			return m.group(1)
	return ""


def _visit_opp(name, row, br):
	if row.get("opportunity"):
		return row["opportunity"]
	if br and br.get("opportunity"):
		return br["opportunity"]
	if frappe.get_meta("Opportunity").has_field(OPP_APPT_FIELD):
		return frappe.db.get_value("Opportunity", {OPP_APPT_FIELD: name}, "name") or ""
	return ""


def _set_outcome(doc, fields, label):
	if "outcome" in fields:
		doc.set(fields["outcome"], label)
	elif "details" in fields:
		lines = [l for l in cstr(doc.get(fields["details"])).split("\n") if not OUTCOME_LINE.match(l)]
		doc.set(fields["details"], "\n".join([l for l in lines if l.strip()] + ["Outcome: " + label]))


@frappe.whitelist()
def create_visit_lead(name):
	"""Lead from a completed visit: company, main contact, sales person and the description points."""
	doc = frappe.get_doc(APPOINTMENT_DOCTYPE, name)
	doc.check_permission("write")
	fields = _meta_fields()
	v = get_visit(name)
	if v.get("lead"):
		return {"lead": v["lead"], "existing": True, "row": v["row"]}
	row = v["row"]
	cid = next(iter(v.get("attended") or []), None) or next(iter(row.get("contacts") or []), None)
	c = frappe.db.get_value("Contact", cid, ["first_name", "last_name", "email_id", "mobile_no", "phone", "designation"], as_dict=True) if cid and frappe.db.exists("Contact", cid) else {}
	c = c or {}
	email = c.get("email_id") or row.get("email") or ""
	lead_name = None
	if email and frappe.get_meta("Lead").has_field("email_id"):
		lead_name = frappe.db.get_value("Lead", {"email_id": email, "status": ["not in", ["Converted", "Do Not Contact"]]}, "name")
	existing = bool(lead_name)
	if not lead_name:
		meta = frappe.get_meta("Lead")
		lead = frappe.new_doc("Lead")
		person = " ".join(x for x in [c.get("first_name"), c.get("last_name")] if x)
		values = {
			"first_name": c.get("first_name") or row["customer"],
			"last_name": c.get("last_name"),
			"lead_name": person or row["customer"],
			"company_name": row["customer"],
			"email_id": email,
			"mobile_no": c.get("mobile_no") or row.get("phone"),
			"phone": c.get("phone"),
			"job_title": c.get("designation"),
			"lead_owner": (row.get("reps") or [frappe.session.user])[0],
			"status": "Open",
			OPP_APPT_FIELD: name,
		}
		if meta.has_field("source"):
			df = meta.get_field("source")
			if df.fieldtype == "Link" and frappe.db.exists(df.options, "Appointment"):
				values["source"] = "Appointment"
			elif df.fieldtype == "Select" and "Appointment" in cstr(df.options).split("\n"):
				values["source"] = "Appointment"
		for k, val in values.items():
			if val and meta.has_field(k):
				lead.set(k, val)
		lead.insert()
		lead_name = lead.name
		pts = [("{0}: ".format(n["tag"]) if n["tag"] != "General" else "") + n["text"] for n in reversed(v.get("notes") or [])]
		lead.add_comment("Comment", frappe.utils.escape_html(_("From appointment {0}").format(name) + ("\n" + "\n".join(pts) if pts else "")))

	_set(doc, fields, "lead", lead_name)
	_set_outcome(doc, fields, "Lead created")
	doc.save()
	doc.add_comment("Info", _("Lead {0} created from this appointment").format(lead_name) if not existing else _("Lead {0} created from this appointment (it already existed for {1})").format(lead_name, email))
	bn = _br_name_for(name) if frappe.db.exists("DocType", BR_DOCTYPE) else None
	if bn and frappe.get_meta(BR_DOCTYPE).has_field("lead") and not frappe.db.get_value(BR_DOCTYPE, bn, "lead"):
		frappe.db.set_value(BR_DOCTYPE, bn, "lead", lead_name)
	return {"lead": lead_name, "existing": existing, "row": _rows([doc.as_dict()])[0]}


@frappe.whitelist()
def get_opp_prefill(name):
	"""What the opp-list new form needs to start an opportunity from this visit (passed as frappe.route_options)."""
	v = get_visit(name)
	row = v["row"]
	items = []
	br = v.get("br")
	if br:
		b = frappe.get_doc(BR_DOCTYPE, br["name"])
		for p in b.get(_pd()) or []:
			if p.get("item_code"):
				items.append({"item_code": p.item_code, "item_name": cstr(p.get("item_name")), "qty": flt(p.get("qty")) or 1, "rate": flt(p.get("rate"))})
	cid = next(iter(v.get("attended") or []), None) or next(iter(row.get("contacts") or []), None)
	return {
		"opportunity_from": row["party_type"] or "Customer", "party_name": row["party"], "customer_name": row["customer"],
		"contact_person": cid or "", "contacts": v.get("attended") or row.get("contacts") or [],
		"from_appointment": name, "business_requirement": br["name"] if br else "", "lead": v.get("lead") or "",
		"items": items, "notes": "\n".join(("{0}: ".format(n["tag"]) if n["tag"] != "General" else "") + n["text"] for n in reversed(v.get("notes") or [])),
	}


@frappe.whitelist()
def link_visit_opportunity(name, opportunity):
	"""Called by the opp-list new form after it saves an opportunity started from this appointment."""
	doc = frappe.get_doc(APPOINTMENT_DOCTYPE, name)
	doc.check_permission("write")
	if not frappe.db.exists("Opportunity", opportunity):
		frappe.throw(_("Opportunity {0} not found").format(opportunity))
	fields = _meta_fields()
	_set(doc, fields, "opportunity", opportunity)
	_set_outcome(doc, fields, "Opportunity created")
	doc.save()
	doc.add_comment("Info", _("Opportunity {0} created from this appointment").format(opportunity))
	if frappe.get_meta("Opportunity").has_field(OPP_APPT_FIELD) and not frappe.db.get_value("Opportunity", opportunity, OPP_APPT_FIELD):
		frappe.db.set_value("Opportunity", opportunity, OPP_APPT_FIELD, name)
	bn = _br_name_for(name) if frappe.db.exists("DocType", BR_DOCTYPE) else None
	if bn and frappe.get_meta(BR_DOCTYPE).has_field("opportunity") and not frappe.db.get_value(BR_DOCTYPE, bn, "opportunity"):
		frappe.db.set_value(BR_DOCTYPE, bn, "opportunity", opportunity)
	return {"name": doc.name, "row": _rows([doc.as_dict()])[0]}


# ---------------------------------------------------------------------------
# Complete Visit (3 steps: Qualification · Outcome · Review)
# ---------------------------------------------------------------------------
OUTCOMES = {"opp": "Opp pending", "link": "Linked", "follow": "Follow-up", "none": "No requirement"}


@frappe.whitelist()
def get_party_opps(name):
	"""Open opportunities of the appointment's customer / prospect / lead (for "Add to existing opportunity")."""
	row = _rows([frappe.get_doc(APPOINTMENT_DOCTYPE, name).as_dict()])[0]
	if not row["party"]:
		return []
	meta = frappe.get_meta("Opportunity")
	f = ["name", "status", "transaction_date"] + [x for x in ("title", "opportunity_type", "expected_closing") if meta.has_field(x)]
	rows = frappe.get_list("Opportunity", filters={"opportunity_from": row["party_type"] or "Customer", "party_name": row["party"], "status": ["not in", ["Lost", "Closed", "Converted"]]},
		fields=f, order_by="modified desc", limit_page_length=30)
	return [{"value": o.name, "label": " · ".join(x for x in [o.name, cstr(o.get("title")), cstr(o.get("opportunity_type")), o.status] if x)} for o in rows]


@frappe.whitelist()
def complete_visit(name, data):
	data = frappe.parse_json(data) if isinstance(data, str) else data
	doc = frappe.get_doc(APPOINTMENT_DOCTYPE, name)
	doc.check_permission("write")
	fields = _meta_fields()
	if _page_status(doc, fields) != "In Meeting":
		frappe.throw(_("Check in first — only a visit that is In Meeting can be completed"))
	out = data.get("outcome")
	if out not in OUTCOMES:
		frappe.throw(_("Choose the visit outcome"))
	row = _rows([doc.as_dict()])[0]
	notes = []

	# qualification
	q = [("budget", _("Budget"), cstr(data.get("budget")).strip()), ("decide_by", _("Decision expected by"), cstr(data.get("decide_by")).strip()),
		("current_setup", _("Current setup"), cstr(data.get("current_setup")).strip())]
	for key, label, val in q:
		if not val:
			continue
		if key in fields:
			doc.set(fields[key], val)
		else:
			notes.append("{0}: {1}".format(label, val))

	follow = None
	if out == "link":
		opp = cstr(data.get("opportunity")).strip()
		if not opp or not frappe.db.exists("Opportunity", opp):
			frappe.throw(_("Select the opportunity"))
		_set(doc, fields, "opportunity", opp)
		if "opportunity" not in fields:
			notes.append(_("Linked to {0}").format(opp))
		bn = _br_name_for(name) if frappe.db.exists("DocType", BR_DOCTYPE) else None
		if bn and frappe.get_meta(BR_DOCTYPE).has_field("opportunity") and not frappe.db.get_value(BR_DOCTYPE, bn, "opportunity"):
			frappe.db.set_value(BR_DOCTYPE, bn, "opportunity", opp)
	elif out == "follow":
		fdate = cstr(data.get("follow_date")).strip()
		if not fdate:
			frappe.throw(_("Pick the next visit date"))
		if getdate(fdate) < getdate(nowdate()):
			frappe.throw(_("The next visit date is in the past"))
		purpose = cstr(data.get("follow_purpose")).strip()
		res = create_appointment({
			"ptype": row["party_type"] or "Customer", "customer": row["party"], "contacts": row.get("contacts") or [],
			"reps": row["reps"], "type": row["type"] if row["type"] in [o.strip() for o in cstr((frappe.get_meta(APPOINTMENT_DOCTYPE).get_field(fields["type"]).options if "type" in fields else "")).split("\n")] else "",
			"other_type": row.get("other_type"), "mode": row["mode"], "location": row["location"], "location_type": row.get("location_type"), "link": row["link"],
			"date": fdate, "from": row["from"], "to": row["to"], "call": row.get("call"),
			"subject": purpose or _("Follow-up: {0}").format(row["subject"] or row["customer"]),
			"description": _("Follow-up of {0}").format(name),
		})
		follow = res
		notes.append(_("Follow-up visit {0} on {1}").format(res["name"], fdate))
	elif out == "none" and cstr(data.get("reason")).strip():
		notes.append(_("No requirement: {0}").format(cstr(data.get("reason")).strip()))

	label = OUTCOMES[out]
	if "outcome" in fields:
		doc.set(fields["outcome"], label)
	elif "details" in fields:
		lines = [l for l in cstr(doc.get(fields["details"])).split("\n") if not OUTCOME_LINE.match(l)]
		doc.set(fields["details"], "\n".join([l for l in lines if l.strip()] + ["Outcome: " + label]))
	if "checkout" in fields:
		ft = frappe.get_meta(APPOINTMENT_DOCTYPE).get_field(fields["checkout"]).fieldtype
		doc.set(fields["checkout"], now_datetime() if ft == "Datetime" else nowtime())
	_set_status(doc, fields, "Completed")
	doc.save()
	if notes:
		doc.add_comment("Info", frappe.utils.escape_html(" · ".join(notes)))
	doc.add_comment("Info", _("Visit completed · {0} · {1} by {2}").format(label, nowtime()[:5], get_fullname()))
	return {"name": doc.name, "row": _rows([doc.as_dict()])[0], "follow_up": follow["name"] if follow else None, "follow_row": follow["row"] if follow else None}


# ===========================================================================
# Business Requirement for a visit
#   Everything captured on the visit (requirements, proposed solution, tasks)
#   is saved in ONE Business Requirement:
#     source = "Meeting", source_doctype = APPOINTMENT_DOCTYPE,
#     source_name / source_ref = the appointment id
#   It is created on the first save and is the same record the
#   business-requirements page shows. Tasks are ERPNext Tasks with
#   reference = "Business Requirement" and reference_to = the BR id.
# ===========================================================================
BR_DOCTYPE = "Business Requirement"
BR_SERIES = "BR-.YY.-.####"
BR_OPEN_STATUS = "Open"
BR_DONE_STATUS = "Completed"
TASK_PRODUCTS = "products"   # Task: Table MultiSelect → Task Product (item_code)
TASK_REQS = "custom_br_requirements"  # (optional) Task: Small Text — requirement line ids, e.g. "L1,L3"


# The two child tables of Business Requirement are found by their child doctype,
# so the table fieldnames in your doctype can be anything.
REQ_CHILD = "Business Requirement Line"      # rows: line_id, need, description, qty, unit, brand, item_code
PROD_CHILD = "Business Requirement Product"  # rows: item_code, item_name, item_group, qty, rate, amount, meets_lines
PROD_MEETS = "meets_lines"                   # Small Text on the product row: requirement line ids it meets, e.g. "L1,L3"


def _br_table(child, must_have):
	meta = frappe.get_meta(BR_DOCTYPE)
	tables = meta.get_table_fields()
	for df in tables:
		if df.options == child:
			return df.fieldname
	for df in tables:  # child doctype named differently: match by a field it must have
		if frappe.get_meta(df.options).has_field(must_have):
			return df.fieldname
	frappe.throw(_("{0} has no table for {1}. Add a Table field with Options = {1}").format(BR_DOCTYPE, child))


def _rq():
	"""Fieldname of the requirements table in Business Requirement."""
	return _br_table(REQ_CHILD, "need")


def _pd():
	"""Fieldname of the proposed products table in Business Requirement."""
	return _br_table(PROD_CHILD, "rate")


def _names_of(users):
	users = [u for u in set(users or []) if u]
	if not users:
		return {}
	return {u.name: (u.full_name or u.name) for u in frappe.get_all("User", filters={"name": ["in", users]}, fields=["name", "full_name"])}


def _br_name_for(appt):
	"""Business Requirement already created from this appointment, or None."""
	if frappe.db.has_column(BR_DOCTYPE, "source_name"):
		name = frappe.db.get_value(BR_DOCTYPE, {"source_name": appt}, "name")
		if name:
			return name
	return frappe.db.get_value(BR_DOCTYPE, {"source": "Meeting", "source_ref": appt}, "name")


def _get_or_create_br(appt):
	name = _br_name_for(appt)
	if name:
		br = frappe.get_doc(BR_DOCTYPE, name)
		br.check_permission("write")
		return br

	a = frappe.get_doc(APPOINTMENT_DOCTYPE, appt)
	a.check_permission("read")
	row = _rows([a.as_dict()])[0]

	is_cust = row["party_type"] == "Customer" and bool(row["party"]) and bool(frappe.db.exists("Customer", row["party"]))
	contact = frappe.db.get_value("Contact", {"email_id": row["email"]}, "name") if row["email"] else None

	values = {
		"naming_series": BR_SERIES,
		"source": "Meeting",
		"source_doctype": APPOINTMENT_DOCTYPE,
		"source_name": appt,
		"source_ref": appt,
		"source_details": "\n".join(x for x in [row["purpose"], row["details"]] if x),
		"party_type": "Customer" if is_cust else "Prospect",
		"customer": row["party"] if is_cust else None,
		"prospect_name": None if is_cust else row["customer"],
		"contact": contact,
		"contact_name": frappe.db.get_value("Contact", contact, "full_name") if contact else None,
		"contact_email": row["email"],
		"contact_phone": row["phone"],
		"requirement_owner": row["rep"] or frappe.session.user,
		"requirement_date": nowdate(),
		"priority": "Medium",
		"status": "New",
	}
	meta = frappe.get_meta(BR_DOCTYPE)
	br = frappe.new_doc(BR_DOCTYPE)
	for k, v in values.items():
		if v not in (None, "") and meta.has_field(k):
			br.set(k, v)
	br.insert()
	br.add_comment("Comment", _("Captured during the visit {0} by {1}").format(appt, get_fullname()))
	return br


def _br_tasks(br_name, prod_links=None):
	"""Tasks of a Business Requirement. prod_links = {item_code: [line ids]} — used to show which
	requirements a task belongs to when Task has no custom_br_requirements field."""
	if not br_name or not all(frappe.db.has_column("Task", c) for c in ("reference", "reference_to")):
		return []
	has_prod = frappe.db.has_column("Task", "br_products")
	has_reqs = frappe.db.has_column("Task", TASK_REQS)
	rows = frappe.get_all(
		"Task",
		filters={"reference": BR_DOCTYPE, "reference_to": br_name},
		fields=["name", "subject", "status", "exp_end_date"] + (["br_products"] if has_prod else []) + ([TASK_REQS] if has_reqs else []),
		order_by="creation asc",
	)
	users = {}
	udf = frappe.get_meta("Task").get_field("custom_users")
	if rows and udf and udf.options:
		for u in frappe.get_all(udf.options, filters={"parenttype": "Task", "parentfield": "custom_users", "parent": ["in", [r.name for r in rows]]}, fields=["parent", "user"]):
			users.setdefault(u.parent, []).append(u.user)
	names = _names_of([u for us in users.values() for u in us])

	# products of each task: Task.products (Table MultiSelect → Task Product: item_code)
	tprods = {}
	pdf = frappe.get_meta("Task").get_field(TASK_PRODUCTS)
	if rows and pdf and pdf.options:
		for p in frappe.get_all(pdf.options, filters={"parenttype": "Task", "parentfield": TASK_PRODUCTS, "parent": ["in", [r.name for r in rows]]}, fields=["parent", "item_code"], order_by="idx asc"):
			tprods.setdefault(p.parent, []).append(p.item_code)
	return [{
		"id": t.name,
		"t": cstr(t.subject),
		"done": t.status in (BR_DONE_STATUS, "Closed"),
		"due": _date(t.exp_end_date),
		"users": users.get(t.name, []),
		"who": [names.get(u, u) for u in users.get(t.name, [])],
		"prods": tprods.get(t.name) or [x.strip() for x in cstr(t.get("br_products")).split(",") if x.strip()],
		"reqs": _task_reqs(t, tprods.get(t.name) or [], has_reqs, prod_links or {}),
	} for t in rows]


def _task_reqs(t, prods, has_reqs, prod_links):
	if has_reqs and cstr(t.get(TASK_REQS)).strip():
		return [x.strip() for x in cstr(t.get(TASK_REQS)).split(",") if x.strip()]
	out = []
	for c in prods:
		for l in prod_links.get(c, []):
			if l not in out:
				out.append(l)
	return out


def _br_payload(br):
	"""What the appointment page needs to draw the three cards."""
	if not br:
		return {"ok": True, "br": None, "reqs": [], "prods": [], "tasks": []}
	reqs = [{
		"id": cstr(l.get("line_id")) or l.name,
		"t": cstr(l.get("need")),
		"d": cstr(l.get("description")),
		"qty": flt(l.get("qty")) or 1,
		"unit": cstr(l.get("unit")),
		"brand": cstr(l.get("brand")),
		"item": cstr(l.get("item_code")),
	} for l in br.get(_rq()) or []]
	prods = [{
		"id": p.name,
		"item": cstr(p.get("item_code")),
		"iname": cstr(p.get("item_name")) or cstr(p.get("item_code")),
		"cat": cstr(p.get("item_group")),
		"qty": flt(p.get("qty")) or 1,
		"rate": flt(p.get("rate")),
		"amt": flt(p.get("amount")),
		"links": [x.strip() for x in cstr(p.get(PROD_MEETS)).split(",") if x.strip()],
	} for p in br.get(_pd()) or []]
	return {
		"ok": True,
		"br": {
			"name": br.name,
			"status": br.get("status"),
			"priority": br.get("priority"),
			"lead": br.get("lead"),
			"opportunity": br.get("opportunity"),
			"total": flt(br.get("solution_total")),
		},
		"reqs": reqs,
		"prods": prods,
		"tasks": _br_tasks(br.name, {p["item"]: p["links"] for p in prods}),
	}


def _recalc(br):
	for p in br.get(_pd()) or []:
		p.amount = flt(p.qty) * flt(p.rate)
	if frappe.get_meta(BR_DOCTYPE).has_field("solution_total"):
		br.solution_total = sum(flt(p.amount) for p in br.get(_pd()) or [])


def _next_line_id(br):
	n = 0
	for l in br.get(_rq()) or []:
		s = cstr(l.get("line_id"))
		if s[:1] == "L" and s[1:].isdigit():
			n = max(n, int(s[1:]))
	return "L{0}".format(n + 1)


def _task_of(br_name, task):
	t = frappe.get_doc("Task", task)
	if t.get("reference") != BR_DOCTYPE or t.get("reference_to") != br_name:
		frappe.throw(_("Task {0} does not belong to {1}").format(task, br_name))
	return t


# ---------------------------------------------------------------------------
# API used by the appointment detail page (all take the appointment id)
# ---------------------------------------------------------------------------
@frappe.whitelist()
def get_visit_br(name):
	if not frappe.db.exists("DocType", BR_DOCTYPE):
		return {"ok": False, "error": _("DocType {0} not found").format(BR_DOCTYPE)}
	br_name = _br_name_for(name)
	br = frappe.get_doc(BR_DOCTYPE, br_name) if br_name else None
	if br:
		br.check_permission("read")
	return _br_payload(br)


@frappe.whitelist()
def br_save_requirement(name, need, qty=1, unit=None, line_id=None, description=None):
	need = cstr(need).strip()
	if not need:
		frappe.throw(_("Requirement is empty"))
	br = _get_or_create_br(name)
	if line_id:
		row = next((l for l in br.get(_rq()) if cstr(l.get("line_id")) == line_id or l.name == line_id), None)
		if not row:
			frappe.throw(_("Requirement {0} not found").format(line_id))
		row.update({"need": need, "description": cstr(description).strip(), "qty": flt(qty) or 1, "unit": unit or ""})
	else:
		br.append(_rq(), {"line_id": _next_line_id(br), "need": need, "description": cstr(description).strip(), "qty": flt(qty) or 1, "unit": unit or ""})
	br.save()
	return _br_payload(br)


@frappe.whitelist()
def br_remove_requirement(name, line_id):
	br = _get_or_create_br(name)
	br.set(_rq(), [l for l in br.get(_rq()) if cstr(l.get("line_id")) != line_id and l.name != line_id])
	for p in br.get(_pd()) or []:
		p.set(PROD_MEETS, ",".join(x for x in cstr(p.get(PROD_MEETS)).split(",") if x.strip() and x.strip() != line_id))
	br.save()
	return _br_payload(br)


@frappe.whitelist()
def br_set_priority(name, priority):
	if priority not in ("High", "Medium", "Low"):
		frappe.throw(_("Invalid priority"))
	br = _get_or_create_br(name)
	br.priority = priority
	br.save()
	return _br_payload(br)


@frappe.whitelist()
def br_save_product(name, item=None, qty=1, rate=None, links="[]", row=None):
	br = _get_or_create_br(name)
	links = frappe.parse_json(links) if isinstance(links, str) else (links or [])
	qty = flt(qty) or 1

	if row:
		p = next((x for x in br.get(_pd()) if x.name == row), None)
		if not p:
			frappe.throw(_("Product row not found"))
		p.qty = qty
		if rate not in (None, ""):
			p.rate = flt(rate)
		p.set(PROD_MEETS, ",".join(links))
	else:
		if not item or not frappe.db.exists("Item", item):
			frappe.throw(_("Select a valid item"))
		if rate in (None, "", 0, "0"):
			rate = frappe.db.get_value("Item Price", {"item_code": item, "selling": 1}, "price_list_rate") or 0
		info = frappe.db.get_value("Item", item, ["item_name", "item_group"], as_dict=True) or {}
		br.append(_pd(), {
			"item_code": item,
			"item_name": info.get("item_name"),
			"item_group": info.get("item_group"),
			"qty": qty,
			"rate": flt(rate),
			PROD_MEETS: ",".join(links),
		})
	_recalc(br)
	br.save()
	return _br_payload(br)


@frappe.whitelist()
def br_remove_product(name, row):
	br = _get_or_create_br(name)
	br.set(_pd(), [p for p in br.get(_pd()) if p.name != row])
	_recalc(br)
	br.save()
	return _br_payload(br)


@frappe.whitelist()
def br_save_task(name, subject, due=None, users="[]", prods="[]", task=None, reqs="[]"):
	subject = cstr(subject).strip()
	if not subject:
		frappe.throw(_("Task is empty"))
	if not all(frappe.db.has_column("Task", c) for c in ("reference", "reference_to")):
		frappe.throw(_("Task needs the fields 'reference' and 'reference_to'"))
	br = _get_or_create_br(name)
	users = frappe.parse_json(users) if isinstance(users, str) else (users or [])
	prods = frappe.parse_json(prods) if isinstance(prods, str) else (prods or [])
	reqs = frappe.parse_json(reqs) if isinstance(reqs, str) else (reqs or [])

	t = _task_of(br.name, task) if task else frappe.new_doc("Task")
	t.subject = subject
	t.exp_end_date = due or None
	if not task:
		t.status = BR_OPEN_STATUS
		t.reference = BR_DOCTYPE
		t.reference_to = br.name
		if frappe.get_meta("Task").has_field("custom_users"):
			for u in users or [frappe.session.user]:
				t.append("custom_users", {"user": u})
	tmeta = frappe.get_meta("Task")
	if tmeta.has_field(TASK_REQS):
		t.set(TASK_REQS, ",".join(reqs))
	if tmeta.has_field(TASK_PRODUCTS):
		t.set(TASK_PRODUCTS, [{"item_code": c} for c in prods if c and frappe.db.exists("Item", c)])
	elif tmeta.has_field("br_products"):
		t.br_products = ", ".join(prods)
	if not task and tmeta.has_field("custom_department"):
		df = tmeta.get_field("custom_department")
		if "Sales" in cstr(df.options).split("\n"):
			t.custom_department = "Sales"
	t.save() if task else t.insert()
	return _br_payload(br)


@frappe.whitelist()
def br_toggle_task(name, task):
	br_name = _br_name_for(name)
	t = _task_of(br_name, task)
	t.status = BR_OPEN_STATUS if t.status in (BR_DONE_STATUS, "Closed") else BR_DONE_STATUS
	t.save()
	return _br_payload(frappe.get_doc(BR_DOCTYPE, br_name))


@frappe.whitelist()
def br_remove_task(name, task):
	br_name = _br_name_for(name)
	_task_of(br_name, task)
	frappe.delete_doc("Task", task)
	return _br_payload(frappe.get_doc(BR_DOCTYPE, br_name))