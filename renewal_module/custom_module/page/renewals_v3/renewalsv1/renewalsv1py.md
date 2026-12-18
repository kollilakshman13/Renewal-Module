# Copyright (c) 2026, 64 Network Security Pvt. Ltd.

# Server methods for the custom "renewal-list" desk page (Renewal List doctype).

#

# Called from renewal_list.js as:

#   renewal_module.renewal_module.page.renewal_list.renewal_list.<method>

# If you keep page methods in renewal_module/api.py instead, move these functions there

# and change RN_API at the top of renewal_list.js.
 
import json
 
import frappe

from frappe import _

from frappe.utils import cint, flt, get_first_day, get_last_day, getdate, now_datetime, nowdate, strip_html
 
DT = "Renewal List"

CONTACTS_DT = "Renewal Contacts"
 
# Activity doctypes — the same ones the opp-list / renewals pages use.

# Field names are looked up from each doctype's meta, first match wins.

ACT_SPEC = {

	"Call": {

		"doctype": "Call List",

		"title": ("subject", "call_subject", "title"),

		"date": ("custom_date", "date", "call_date", "scheduled_time"),

		"text": ("description", "notes", "remarks", "call_summary"),

		"done": ("Completed", "Closed", "Done", "Answered"),

		"close_to": ("Completed", "Closed", "Done"),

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

	"renewal_owner", "total_amount", "total_quantity", "modified",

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
 
 
def _get_renewal(name, ptype="read"):

	doc = frappe.get_doc(DT, name)

	doc.check_permission(ptype)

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

	return conds
 
 
def _count(filters):

	return len(frappe.get_list(DT, filters=filters, pluck="name", distinct=True, limit_page_length=0))
 
 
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
 
	rows = frappe.get_list(

		DT,

		fields=LIST_FIELDS + ([cfg.source_field] if cfg.source_field else []),

		filters=conds,

		order_by="modified desc, creation desc",

		start=cint(start),

		page_length=cint(page_length) or 20,

		distinct=True,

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
 
	values = frappe.get_list(

		DT, fields=[field], filters=filters, or_filters=or_filters, distinct=True,

		order_by=f"{field} {'desc' if field == 'name' else 'asc'}", limit_page_length=50, pluck=field,

	)

	values = list(dict.fromkeys((_parse(selected, []) or []) + values))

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
 
 
def _view(doc):

	cfg = _cfg()

	first = doc.items[0] if doc.get("items") else None

	item = {}

	if first:

		item = {

			"item_code": first.get("item_code"),

			"item_name": first.get("item_name"),

			"brand": first.get(cfg.item_brand) if cfg.item_brand else None,

			"invoice_no": first.get(cfg.item_invoice) if cfg.item_invoice else None,

			"qty": flt(first.get("qty")),

			"rate": flt(first.get("rate")),

			"amount": flt(first.get("amount")) or flt(first.get("qty")) * flt(first.get("rate")),

			"start_date": first.get("start_date") or doc.start_date,

			"end_date": first.get("end_date") or doc.end_date,

		}
 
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
 
	return {

		"name": doc.name,

		"product_name": doc.get("product_name") or item.get("item_name") or doc.name,

		"customer_name": doc.get("customer_name"),

		"status": doc.get("status"),

		"start_date": doc.get("start_date"),

		"end_date": doc.get("end_date"),

		"renewal_owner": doc.get("renewal_owner"),

		"owner_name": _owner_labels([doc.get("renewal_owner")]).get(doc.get("renewal_owner"), doc.get("renewal_owner")),

		"total_quantity": flt(doc.get("total_quantity")) or item.get("qty", 0),

		"total_amount": flt(doc.get("total_amount")) or item.get("amount", 0),

		"item": item,

		"contacts": contacts,

		"source": source,

		"opportunity": opportunity,

		"reference": reference,

		"competitor": doc.get(cfg.competitor_field) if cfg.competitor_field else None,

		"docstatus": doc.docstatus,

	}
 
 
@frappe.whitelist()

def get_doc_detail(name):

	doc = _get_renewal(name)

	return {

		"view": _view(doc),

		"can_write": frappe.has_permission(DT, "write", doc),

		"activity": _get_activity(name),

		"reminders": _get_reminders(name),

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

		has_status = frappe.get_meta(dt).has_field("status")

		fields = ["name", "owner", "creation"] + [f for f in (title_f, date_f, text_f) if f]

		if has_status:

			fields.append("status")

			filters["status"] = ["!=", "Cancelled"]

		try:

			rows = frappe.get_list(dt, filters=filters, fields=fields, order_by="creation desc", limit_page_length=100)

		except frappe.PermissionError:

			continue

		for r in rows:

			status = r.get("status")

			feed.append({

				"kind": kind, "id": r.name, "type": kind,

				"title": strip_html(str(r.get(title_f) or "")) if title_f else r.name,

				"text": strip_html(str(r.get(text_f) or ""))[:300] if text_f else "",

				"who": frappe.utils.get_fullname(r.owner),

				"when": r.get(date_f) if date_f else r.creation,

				"status": "Completed" if (not has_status or status in spec["done"]) else "Scheduled",

			})
 
	# Notes: CRM Note child rows if the doctype has them, otherwise Info comments with subject "Note"

	cfg = _cfg()

	if cfg.notes_field:

		for n in frappe.get_all("CRM Note", filters={"parent": name, "parenttype": DT, "parentfield": cfg.notes_field},

				fields=["name", "note", "added_by", "added_on", "creation"], order_by="creation desc"):

			feed.append({"kind": "Note", "id": n.name, "type": "Note", "title": "Note",

				"text": strip_html(n.note or "")[:300], "who": frappe.utils.get_fullname(n.added_by),

				"when": n.added_on or n.creation, "status": "Completed"})

	else:

		for n in frappe.get_all("Comment", filters={"reference_doctype": DT, "reference_name": name,

				"comment_type": "Info", "subject": "Note"}, fields=["name", "content", "owner", "creation"], order_by="creation desc"):

			feed.append({"kind": "Note", "id": n.name, "type": "Note", "title": "Note",

				"text": strip_html(n.content or "")[:300], "who": frappe.utils.get_fullname(n.owner),

				"when": n.creation, "status": "Completed"})
 
	feed.sort(key=lambda x: str(x.get("when") or ""), reverse=True)
 
	comments = [

		{"id": c.name, "who": frappe.utils.get_fullname(c.owner), "content": c.content, "when": c.creation}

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
 
 
def _get_reminders(name):

	rows = frappe.get_all("ToDo",

		filters={"reference_type": DT, "reference_name": name, "status": "Open"},

		fields=["name", "date", "allocated_to", "description"], order_by="date asc")

	for r in rows:

		r["to_name"] = frappe.utils.get_fullname(r.allocated_to) if r.allocated_to else ""

		r["note"] = strip_html(r.description or "")

	return rows
 
 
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
 
 
@frappe.whitelist()

def add_reminder(name, date, allocated_to=None, note=None):

	doc = _get_renewal(name)

	if not date:

		frappe.throw(_("Pick a reminder date"))

	allocated_to = allocated_to or frappe.session.user

	note = (note or "").strip() or _("Follow up on renewal {0}").format(doc.get("product_name") or name)

	frappe.get_doc({

		"doctype": "ToDo",

		"allocated_to": allocated_to,

		"assigned_by": frappe.session.user,

		"date": getdate(date),

		"description": note,

		"reference_type": DT,

		"reference_name": name,

		"status": "Open",

		"priority": "Medium",

	}).insert(ignore_permissions=True)

	_log(name, "Reminder set", f"{date} → {frappe.utils.get_fullname(allocated_to)}")

	return _get_reminders(name)
 
 
@frappe.whitelist()

def close_reminder(name, todo):

	_get_renewal(name)

	if frappe.db.get_value("ToDo", todo, "reference_name") != name:

		frappe.throw(_("Reminder does not belong to this renewal"))

	frappe.db.set_value("ToDo", todo, "status", "Closed")

	_log(name, "Reminder closed", todo)

	return _get_reminders(name)
 
 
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

		doc.set(cfg.opp_field, data.get("opportunity") if source == "Lost Opportunity" else doc.get(cfg.opp_field))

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

		values[cfg.item_brand] = item.get("brand")

	if cfg.item_invoice and source == "Sales Invoice":

		values[cfg.item_invoice] = data.get("invoice_no")

	item_meta = frappe.get_meta(cfg.item_dt)

	values = {k: v for k, v in values.items() if item_meta.has_field(k)}

	row = doc.items[0] if doc.get("items") else doc.append("items", {})

	row.update(values)
 
	if cfg.contacts_field:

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

		doc.save()

		_log(doc.name, "Renewal edited", f"{doc.product_name} · {doc.start_date} → {doc.end_date}")

	else:

		doc.insert()

		_log(doc.name, "Renewal created", f"From {source}")

	return doc.name
 