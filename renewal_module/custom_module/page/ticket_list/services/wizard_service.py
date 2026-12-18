import json
import frappe
from frappe.utils import now_datetime, flt, getdate, get_datetime
from renewal_module.renewal_module.report.sales_based_on_timespan.test_timespan import add_to_date, get_timespan_date_range
from renewal_module.permissions import issue_permission_query, issue_has_permission

def ensure_technician_visit_doctype():
	global _technician_visit_doctype_ensured
	if _technician_visit_doctype_ensured:
		return
	if not frappe.db.exists("DocType", "Technician Visit") or not frappe.db.has_column("Technician Visit", "status"):
		try:
			frappe.reload_doc("custom_module", "doctype", "technician_visit", force=True)
			frappe.db.updatedb("Technician Visit")
			frappe.db.commit()
		except Exception:
			pass
	_technician_visit_doctype_ensured = True


@frappe.whitelist()
def get_customer_sales_person(customer):
    """Return the first Sales Person from Customer > Sales Team child table"""
    if not customer:
        return ""

    sales_team = frappe.get_all(
        "Sales Team",
        filters={"parent": customer, "parenttype": "Customer"},
        fields=["sales_person"],
        order_by="idx asc",
        limit_page_length=1
    )

    if sales_team:
        return sales_team[0].get("sales_person", "")

    return ""


@frappe.whitelist()
def create_issue_ticket(doc_data):
	"""
	Create an Issue document from the new ticket wizard.
	Handles Internal tickets where 'customer' field is mandatory on Issue doctype but not required for internal operations.
	"""
	import json
	if isinstance(doc_data, str):
		doc_data = json.loads(doc_data)

	ticket_type = doc_data.get("ticket_type") or "External"
	contacts = doc_data.pop("issue_contact_list", None) or []
	renewals = doc_data.pop("active_renewals", None) or []

	doc = frappe.new_doc("Issue")
	doc.update(doc_data)
	if not doc.status:
		doc.status = "Created"
	doc.ticket_type = ticket_type

	if contacts:
		for c in contacts:
			doc.append("issue_contact_list", c)

	if renewals:
		for r in renewals:
			doc.append("active_renewals", r)

	ignore_mand = False
	if ticket_type == "Internal":
		ignore_mand = True
		if not doc.customer:
			internal_cust = frappe.db.get_value("Customer", {"customer_name": "Internal"}, "name") or frappe.db.get_value("Customer", {"name": "Internal"}, "name")
			if internal_cust:
				doc.customer = internal_cust

	doc.insert(ignore_mandatory=ignore_mand, ignore_permissions=True)

	# Explicitly sync category, sub_category, and internal fields to tabIssue
	fields_to_sync = {
		"ticket_type": ticket_type,
		"employee_id": doc_data.get("employee_id"),
		"person_name": doc_data.get("person_name"),
		"location": doc_data.get("location"),
		"contact_email": doc_data.get("contact_email"),
		"contact_number": doc_data.get("contact_number"),
		"category": doc_data.get("category"),
		"sub_category": doc_data.get("sub_category"),
		"impact": doc_data.get("impact"),
		"custom_query_type": doc_data.get("category") or doc_data.get("custom_query_type"),
		"issue_type": doc_data.get("category") or doc_data.get("issue_type"),
	}

	for field_name, val in fields_to_sync.items():
		if val is not None and str(val).strip():
			try:
				frappe.db.set_value("Issue", doc.name, field_name, str(val).strip())
				setattr(doc, field_name, str(val).strip())
			except Exception as e:
				frappe.log_error(f"Error setting field {field_name}: {e}", "Issue Creation")

	frappe.db.commit()

	return doc.as_dict()


@frappe.whitelist()
def get_sla_tasks_for_subscription(subscription_name):
	if not subscription_name:
		return []

	# Try to find item_group from Renewal Item child table first
	item_group = frappe.db.get_value("Renewal Item", {"parent": subscription_name}, "item_group")

	if not item_group:
		# Fallback: get product_name from Renewal List
		product_name = frappe.db.get_value("Renewal List", subscription_name, "product_name")
		if product_name:
			# Try by item_code
			item_group = frappe.db.get_value("Item", {"item_code": product_name}, "item_group")
			if not item_group:
				# Try by item_name
				item_group = frappe.db.get_value("Item", {"item_name": product_name}, "item_group")

	if not item_group:
		return []

	# Fetch active SLA Tasks for this item_group, ordered by sequence
	return frappe.get_all(
		"SLA Task",
		filters={"item_group": item_group, "status": "Active"},
		fields=["name", "task_name", "description", "sequence"],
		order_by="sequence asc"
	)


@frappe.whitelist()
def save_ticket_checklist_state(ticket_name, checklist_state):
	"""Saves the checklist state (JSON string) to the Issue doctype."""
	if not ticket_name or not checklist_state:
		frappe.throw("Ticket name and checklist state are required")
	
	if not (issue_has_permission(ticket_name, "write", frappe.session.user) or frappe.has_permission("Issue", "write", doc=ticket_name)):
		frappe.throw("Not permitted to write to this Issue", frappe.PermissionError)
		
	frappe.db.set_value("Issue", ticket_name, "custom_checklist_state", checklist_state, update_modified=True)
	frappe.clear_document_cache("Issue", ticket_name)
	frappe.db.commit()
	return {"status": "success"}


@frappe.whitelist()
def get_customer_addresses(customer):
	"""Retrieves dynamic addresses linked to a customer, enforcing read permissions."""
	if not customer:
		return []

	# Enforce authorization
	if not frappe.has_permission("Customer", "read", customer):
		frappe.throw(frappe._("Not permitted to view customer addresses"), frappe.PermissionError)

	# Query using prepared statements (SQL Injection Prevention)
	return frappe.db.sql(
		"""
		SELECT 
			addr.name, addr.address_title, addr.address_line1, addr.address_line2, 
			addr.city, addr.state, addr.pincode, addr.country, addr.is_primary_address
		FROM `tabAddress` addr
		INNER JOIN `tabDynamic Link` dl ON dl.parent = addr.name
		WHERE dl.link_doctype = 'Customer' 
		  AND dl.link_name = %s
		ORDER BY addr.is_primary_address DESC, addr.creation DESC
		""",
		(customer,),
		as_dict=True
	)


@frappe.whitelist()
def get_customer_contacts(customer):
	"""Retrieves dynamic contacts linked to a customer, enforcing read permissions."""
	if not customer:
		return []

	# Enforce authorization
	if not frappe.has_permission("Customer", "read", customer):
		frappe.throw(frappe._("Not permitted to view customer contacts"), frappe.PermissionError)

	# Query using prepared statements (SQL Injection Prevention)
	return frappe.db.sql(
		"""
		SELECT 
			c.name, c.first_name, c.last_name, c.email_id, c.mobile_no, c.phone, c.designation, c.is_primary_contact
		FROM `tabContact` c
		INNER JOIN `tabDynamic Link` dl ON dl.parent = c.name
		WHERE dl.link_doctype = 'Customer' 
		  AND dl.link_name = %s
		ORDER BY c.is_primary_contact DESC, c.creation DESC
		""",
		(customer,),
		as_dict=True
	)


def format_custom_time_slot(val):
	if not val:
		return ""
	val_str = str(val).strip()
	if not val_str:
		return ""
	import re
	if re.search(r'am|pm', val_str, re.IGNORECASE):
		return re.sub(r'\s*(am|pm)', lambda m: " " + m.group(1).upper(), val_str, flags=re.IGNORECASE)
	match = re.match(r'^(\d{1,2})(?::(\d{2}))?$', val_str)
	if match:
		hrs = int(match.group(1))
		mins = match.group(2) if match.group(2) else "00"
		if 0 <= hrs <= 23:
			period = "AM"
			display_hrs = hrs
			if hrs >= 12:
				period = "PM"
				if hrs > 12:
					display_hrs = hrs - 12
			elif hrs == 0:
				display_hrs = 12
			elif 1 <= hrs <= 7:
				period = "PM"
			return f"{display_hrs}:{mins} {period}"
	return val_str


def format_custom_duration(val):
	if not val:
		return ""
	val_str = str(val).strip()
	if not val_str:
		return ""
	import re
	if re.search(r'[-/]|half|full', val_str, re.IGNORECASE):
		return val_str

	if re.match(r'^\d+(\.\d+)?$', val_str):
		num = float(val_str)
		if num == 1:
			return "1 hour"
		elif 0 < num <= 12:
			num_str = str(int(num)) if num.is_integer() else str(num)
			return f"{num_str} hours"
		elif num > 12:
			num_str = str(int(num)) if num.is_integer() else str(num)
			return f"{num_str} mins"

	lower = val_str.lower()
	d_match = re.search(r'(\d+(?:\.\d+)?)\s*(?:days?|d)(?=\d|\s|$)', lower)
	h_match = re.search(r'(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)(?=\d|\s|$)', lower)
	m_match = re.search(r'(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|m)(?=\d|\s|$)', lower)

	parts = []
	if d_match:
		d = float(d_match.group(1))
		d_str = str(int(d)) if d.is_integer() else str(d)
		parts.append("1 day" if d == 1 else f"{d_str} days")
	if h_match:
		h = float(h_match.group(1))
		h_str = str(int(h)) if h.is_integer() else str(h)
		parts.append("1 hour" if h == 1 else f"{h_str} hours")
	if m_match:
		m = float(m_match.group(1))
		m_str = str(int(m)) if m.is_integer() else str(m)
		parts.append("1 min" if m == 1 else f"{m_str} mins")

	if parts:
		return " ".join(parts)

	return val_str


@frappe.whitelist()
def create_technician_visit(doc_data, name=None):
	"""Creates or updates a Technician Visit document, enforcing write permission on the linked Issue."""
	import json
	if isinstance(doc_data, str):
		doc_data = json.loads(doc_data)

	issue_name = doc_data.get("issue")
	if not issue_name:
		frappe.throw(frappe._("Issue reference is required"))

	if not (issue_has_permission(issue_name, "write", frappe.session.user) or frappe.has_permission("Issue", "write", doc=issue_name)):
		frappe.throw("Not permitted", frappe.PermissionError)

	# Ensure the DocType and database schema are synchronized
	ensure_technician_visit_doctype()

	if doc_data.get("time_slot"):
		doc_data["time_slot"] = format_custom_time_slot(doc_data["time_slot"])
	if doc_data.get("estimated_duration"):
		doc_data["estimated_duration"] = format_custom_duration(doc_data["estimated_duration"])

	tech_fullname = frappe.db.get_value("User", doc_data.get("assigned_technician"), "full_name") or doc_data.get("assigned_technician")

	if name:
		# Update existing scheduled visit
		doc = frappe.get_doc("Technician Visit", name)
		doc.update(doc_data)
		doc.save(ignore_permissions=True)
		comment_text = f"<b>Technician Visit Updated:</b> <a href='/app/technician-visit/{doc.name}' target='_blank'>{doc.name}</a><br>Date: {doc.visit_date}<br>Time Slot: {doc.time_slot}<br>Assigned Technician: {tech_fullname}"
	else:
		# Insert new technician visit using Frappe ORM
		doc = frappe.new_doc("Technician Visit")
		doc.update(doc_data)
		doc.insert(ignore_permissions=True)
		comment_text = f"<b>Technician Visit Scheduled:</b> <a href='/app/technician-visit/{doc.name}' target='_blank'>{doc.name}</a><br>Date: {doc.visit_date}<br>Time Slot: {doc.time_slot}<br>Assigned Technician: {tech_fullname}"

	# Automatically change Issue support type to Physical Support and add a timeline comment
	issue_doc = frappe.get_doc("Issue", doc.issue)
	issue_doc.custom_support_type = "Physical Support"
	issue_doc.save(ignore_permissions=True)

	issue_doc.add_comment("Comment", text=comment_text)

	# Parallelly create/update Appointment
	try:
		create_or_update_parallel_appointment(doc)
	except Exception as e:
		frappe.log_error(title="Failed to schedule parallel Appointment", message=frappe.get_traceback())

	# Commit database transaction
	frappe.db.commit()

	return doc.name


def parse_time_from_slot(time_slot_str):
	if not time_slot_str:
		return "09:00:00"
	parts = time_slot_str.split("-")
	start_part = parts[0].strip()
	try:
		from datetime import datetime
		for fmt in ("%I:%M %p", "%I:%M%p", "%H:%M:%S", "%H:%M"):
			try:
				dt = datetime.strptime(start_part, fmt)
				return dt.strftime("%H:%M:%S")
			except ValueError:
				continue
	except Exception:
		pass
	return "09:00:00"


def add_duration_to_time(start_time_str, duration_str):
	try:
		from datetime import datetime, timedelta
		start_t = datetime.strptime(start_time_str, "%H:%M:%S")
		hours = 1
		if duration_str:
			import re
			nums = re.findall(r'\d+', duration_str)
			if nums:
				val = int(nums[0])
				if "min" in duration_str.lower():
					start_t += timedelta(minutes=val)
					return start_t.strftime("%H:%M:%S")
				else:
					hours = val
		start_t += timedelta(hours=hours)
		return start_t.strftime("%H:%M:%S")
	except Exception:
		return "17:00:00"


def create_or_update_parallel_appointment(tech_visit_doc):
	# Find existing appointment
	existing_appt = frappe.db.get_value(
		"Appointment",
		{
			"reference": "Issue",
			"reference_to": tech_visit_doc.issue,
			"customer_details": f"Technician Visit: {tech_visit_doc.name}"
		},
		"name"
	)

	if existing_appt:
		appt_doc = frappe.get_doc("Appointment", existing_appt)
	else:
		appt_doc = frappe.new_doc("Appointment")
		appt_doc.reference = "Issue"
		appt_doc.reference_to = tech_visit_doc.issue
		appt_doc.customer_details = f"Technician Visit: {tech_visit_doc.name}"

	# Gather details
	issue_doc = frappe.get_doc("Issue", tech_visit_doc.issue)
	customer_name = issue_doc.customer
	customer_email = "no-email@example.com"
	customer_phone_number = ""

	if tech_visit_doc.customer_contact:
		contact_info = frappe.db.get_value(
			"Contact",
			tech_visit_doc.customer_contact,
			["first_name", "last_name", "email_id", "mobile_no", "phone"],
			as_dict=True
		)
		if contact_info:
			full_name = " ".join([part for part in (contact_info.first_name, contact_info.last_name) if part]).strip()
			if full_name:
				customer_name = full_name
			if contact_info.email_id:
				customer_email = contact_info.email_id
			if contact_info.mobile_no or contact_info.phone:
				customer_phone_number = contact_info.mobile_no or contact_info.phone

	if not customer_name:
		customer_name = issue_doc.customer or "Default Customer"

	if customer_email == "no-email@example.com" and issue_doc.customer:
		customer_email = frappe.db.get_value("Customer", issue_doc.customer, "email_id") or "no-email@example.com"

	if not customer_phone_number and issue_doc.customer:
		customer_phone_number = frappe.db.get_value("Customer", issue_doc.customer, "mobile_no") or ""

	# Time Slot / Duration calculations
	start_time_str = parse_time_from_slot(tech_visit_doc.time_slot)
	end_time_str = add_duration_to_time(start_time_str, tech_visit_doc.estimated_duration)
	visit_date_str = str(tech_visit_doc.visit_date)

	appt_doc.customer_name = customer_name
	appt_doc.customer_email = customer_email
	appt_doc.customer_phone_number = customer_phone_number
	appt_doc.appointment_with = "Customer"
	appt_doc.party = issue_doc.customer
	appt_doc.subject = f"Technician Visit: {tech_visit_doc.visit_type or 'On-site Visit'}"
	appt_doc.custom_start_date = tech_visit_doc.visit_date
	appt_doc.custom_start_time = start_time_str
	appt_doc.custom_end_date = tech_visit_doc.visit_date
	appt_doc.custom_end_time = end_time_str
	appt_doc.scheduled_time = f"{visit_date_str} {start_time_str}"
	appt_doc.status = "Open"

	# Handle participants
	if tech_visit_doc.assigned_technician:
		appt_doc.set("custom_participants", [{"user": tech_visit_doc.assigned_technician}])
	else:
		appt_doc.set("custom_participants", [])

	appt_doc.save(ignore_permissions=True)

