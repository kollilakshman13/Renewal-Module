import json
import frappe
from frappe.utils import now_datetime, flt, getdate, get_datetime
from renewal_module.renewal_module.report.sales_based_on_timespan.test_timespan import add_to_date, get_timespan_date_range
from renewal_module.permissions import issue_permission_query, issue_has_permission
from .notes_service import ensure_vendor_escalation_contact_doctype
from .wizard_service import ensure_technician_visit_doctype

@frappe.whitelist()
def get_ticket_detail(issue_name):
	"""Detail payload for ticket_list detail view without changing UI."""
	if not issue_name:
		frappe.throw("Issue name is required")

	if not (issue_has_permission(issue_name, "read", frappe.session.user) or frappe.has_permission("Issue", "read", issue_name)):
		frappe.throw("Not permitted", frappe.PermissionError)

	ensure_technician_visit_doctype()
	ensure_vendor_escalation_contact_doctype()

	global _previous_agent_field_ensured
	if not _previous_agent_field_ensured:
		# pyrefly: ignore [missing-import]
		from renewal_module.issue_hooks import ensure_custom_previous_agent_field
		ensure_custom_previous_agent_field()
		_previous_agent_field_ensured = True

	issue = frappe.get_doc("Issue", issue_name)

	assignees = []
	raw_assign = issue.get("_assign")
	if raw_assign:
		try:
			parsed = json.loads(raw_assign) if isinstance(raw_assign, str) else raw_assign
			if isinstance(parsed, list):
				assignees = parsed
		except Exception:
			assignees = []

	activity = get_issue_activity(issue_name)
	contact_rows = []
	for row in issue.get("issue_contact_list") or []:
		contact_rows.append(
			{
				"name": row.get("name"),
				"user_name": row.get("user_name"),
				"email_id": row.get("email_id"),
				"mobile_no": row.get("mobile_no"),
				"designation": row.get("designation"),
				"tpoc": row.get("tpoc"),
			}
		)

	customer_contacts = []
	if issue.customer:
		linked_contacts = frappe.db.sql("""
			SELECT c.name, c.first_name, c.last_name, c.email_id, c.mobile_no, c.designation
			FROM `tabContact` c
			JOIN `tabDynamic Link` dl ON dl.parent = c.name
			WHERE dl.link_doctype = 'Customer'
			  AND dl.link_name = %s
			  AND c.email_id IS NOT NULL AND c.email_id != ''
		""", (issue.customer,), as_dict=True)
		for c in linked_contacts:
			full_name = " ".join([part for part in [c.get("first_name"), c.get("last_name")] if part]).strip()
			customer_contacts.append({
				"name": c.get("name"),
				"user_name": full_name or c.get("name"),
				"email_id": c.get("email_id"),
				"mobile_no": c.get("mobile_no"),
				"designation": c.get("designation"),
				"tpoc": 0
			})

	active_renewals = []
	for row in issue.get("active_renewals") or []:
		active_renewals.append(
			{
				"item": row.get("item") or row.get("item_name"),
				"start_date": row.get("start_date"),
				"end_date": row.get("end_date"),
				"quantity": row.get("quantity"),
				"amount": row.get("amount"),
				"renewal_id": row.get("renewal_id"),
			}
		)

	customer_territory = None
	if issue.customer:
		customer_territory = frappe.db.get_value("Customer", issue.customer, "territory")

	_user_details_cache = {}

	# Resolve user details for working_agent, raised_by, sales_person
	def get_user_details(user_id):
		if not user_id:
			return {"full_name": "", "user_image": "", "role_profile": "", "designation": ""}
		if user_id in _user_details_cache:
			return _user_details_cache[user_id]
		user_data = frappe.db.get_value(
			"User", user_id,
			["full_name", "user_image", "role_profile_name"],
			as_dict=True
		)
		if user_data:
			# Also try to get designation from linked Employee record
			designation = frappe.db.get_value("Employee", {"user_id": user_id}, "designation") or ""
			res = {
				"full_name":    user_data.get("full_name") or user_id,
				"user_image":   user_data.get("user_image") or "",
				"role_profile": user_data.get("role_profile_name") or "",
				"designation":  designation,
			}
		else:
			res = {"full_name": user_id, "user_image": "", "role_profile": "", "designation": ""}
		_user_details_cache[user_id] = res
		return res

	def get_user_role(user_id):
		if not user_id:
			return ""
		roles = [r.role for r in frappe.get_all("Has Role", filters={"parent": user_id}, fields=["role"])]
		generic_roles = {"All", "Guest", "System Manager", "Administrator", "Blogger", "Customer", "Supplier", "Analytics User"}
		specific_roles = [r for r in roles if r not in generic_roles]
		if specific_roles:
			return specific_roles[0]
		if roles:
			return roles[0]
		return "Support Agent"

	def get_user_total_logged_seconds(user_id):
		if not user_id:
			return 0
		total_seconds = 0
		for log in issue.get("time_logs") or []:
			if log.user == user_id:
				if log.to_time:
					if log.time_duration:
						total_seconds += int(log.time_duration)
					elif log.from_time:
						total_seconds += int((get_datetime(log.to_time) - get_datetime(log.from_time)).total_seconds())
				elif log.from_time:
					# Active log, calculate elapsed up to now
					from_time = get_datetime(log.from_time)
					elapsed = int((now_datetime() - from_time).total_seconds())
					if elapsed > 0:
						total_seconds += elapsed
		return total_seconds

	def format_seconds_to_readable(seconds):
		if not seconds or seconds <= 0:
			return "0s"
		days = seconds // 86400
		remaining = seconds % 86400
		hours = remaining // 3600
		remaining %= 3600
		minutes = remaining // 60
		secs = remaining % 60
		
		parts = []
		if days:
			parts.append(f"{days}d")
		if hours:
			parts.append(f"{hours}h")
		if minutes:
			parts.append(f"{minutes}m")
		if secs or not parts:
			parts.append(f"{secs}s")
		return " ".join(parts)

	working_agent = issue.get("working_agent")
	working_agent_details = get_user_details(working_agent)
	raised_by_details = get_user_details(issue.raised_by or issue.owner)

	# Fetch Present Agent's Role and Total Time
	working_agent_role = get_user_role(working_agent) if working_agent else ""
	working_agent_seconds = get_user_total_logged_seconds(working_agent) if working_agent else 0
	working_agent_time_formatted = format_seconds_to_readable(working_agent_seconds)

	# ── Fetch Previous Agent (most-recent, for backward compat) ──────────────
	previous_agent = issue.get("custom_previous_agent")
	if not previous_agent:
		# Fallback: derive from time_logs for older issues
		sorted_logs = sorted(
			[log for log in (issue.get("time_logs") or []) if log.user and log.from_time],
			key=lambda x: get_datetime(x.from_time),
			reverse=True
		)
		for log in sorted_logs:
			if log.user != working_agent:
				previous_agent = log.user
				break

	previous_agent_details         = None
	previous_agent_role            = ""
	previous_agent_time_formatted  = "0s"
	if previous_agent:
		previous_agent_details        = get_user_details(previous_agent)
		previous_agent_role           = get_user_role(previous_agent)
		previous_agent_seconds        = get_user_total_logged_seconds(previous_agent)
		previous_agent_time_formatted = format_seconds_to_readable(previous_agent_seconds)

	# ── Full Agent History (all changes, newest first) ────────────────────────
	raw_history = issue.get("custom_agent_history") or ""
	try:
		history_raw = json.loads(raw_history) if raw_history.strip() else []
	except Exception:
		history_raw = []

	# Enrich each history entry with user details
	_seen_users = {}  # cache to avoid duplicate DB hits

	def _cached_user_details(uid):
		if uid not in _seen_users:
			_seen_users[uid] = get_user_details(uid)
		return _seen_users[uid]

	agent_history = []
	for entry in reversed(history_raw):   # most-recent first
		from_uid = entry.get("from_agent") or ""
		to_uid   = entry.get("to_agent")   or ""
		by_uid   = entry.get("changed_by") or ""

		def _role_label(uid):
			"""Return role_profile, fallback to designation, fallback empty."""
			if not uid:
				return ""
			d = _cached_user_details(uid)
			return d.get("role_profile") or d.get("designation") or ""

		agent_history.append({
			"from_agent":         from_uid,
			"from_agent_name":    _cached_user_details(from_uid).get("full_name", from_uid) if from_uid else "",
			"from_agent_image":   _cached_user_details(from_uid).get("user_image", "")      if from_uid else "",
			"from_agent_role":    _role_label(from_uid),
			"to_agent":           to_uid,
			"to_agent_name":      _cached_user_details(to_uid).get("full_name", to_uid)     if to_uid   else "",
			"to_agent_image":     _cached_user_details(to_uid).get("user_image", "")        if to_uid   else "",
			"to_agent_role":      _role_label(to_uid),
			"timestamp":          entry.get("timestamp") or "",
			"changed_by":         by_uid,
			"changed_by_name":    _cached_user_details(by_uid).get("full_name", by_uid)     if by_uid   else "",
		})

	# Resolve sales person
	sales_person_details = {"full_name": issue.sales_person or "", "user_image": ""}
	if issue.sales_person:
		if frappe.db.exists("User", issue.sales_person):
			sales_person_details = get_user_details(issue.sales_person)
		else:
			emp_user = None
			employee_id = frappe.db.get_value("Sales Person", issue.sales_person, "employee")
			if employee_id:
				emp_user = frappe.db.get_value("Employee", employee_id, "user_id")
			if emp_user:
				sales_person_details = get_user_details(emp_user)

	time_logs = []
	for row in issue.get("time_logs") or []:
		sec = getattr(row, "time_duration", None)
		if sec is None or sec == 0:
			sec = frappe.db.get_value("Issue Time Log", row.name, "time_duration")
		if (sec is None or sec == 0) and getattr(row, "duration", None) is not None:
			sec = int(row.duration * 3600)
		if (sec is None or sec == 0) and row.from_time and row.to_time:
			sec = int((get_datetime(row.to_time) - get_datetime(row.from_time)).total_seconds())
		time_logs.append({
			"name": row.name,
			"user": row.user,
			"from_time": str(row.from_time) if row.from_time else None,
			"to_time": str(row.to_time) if row.to_time else None,
			"time_duration": sec or 0,
		})

	vendor_escalations = frappe.get_all(
		"Vendor Escalation",
		filters={"issue": issue_name},
		fields=[
			"name", "select_vendor_oem", "vendor_partner", "url",
			"user_name", "password",
			"subject", "escalation_type", "escalation_status", "description",
			"creation", "modified"
		],
		order_by="creation desc"
	)

	if vendor_escalations:
		esc_names = [e.name for e in vendor_escalations]
		all_notes = frappe.get_all(
			"CRM Note",
			filters={"parent": ["in", esc_names], "parenttype": "Vendor Escalation"},
			fields=["note", "added_by", "added_on", "name", "idx", "parent"],
			order_by="added_on desc"
		)
		notes_by_esc = {}
		for n in all_notes:
			notes_by_esc.setdefault(n.parent, []).append(n)

		all_contacts = []
		try:
			all_contacts = frappe.get_all(
				"Vendor Escalation Contact",
				filters={"parent": ["in", esc_names], "parenttype": "Vendor Escalation"},
				fields=["contact_person_name", "email_id", "contact_number", "is_poc", "name", "idx", "parent"],
				order_by="idx asc"
			)
		except Exception:
			all_contacts = []
		contacts_by_esc = {}
		for c in all_contacts:
			contacts_by_esc.setdefault(c.parent, []).append(c)

		for esc in vendor_escalations:
			esc_notes = notes_by_esc.get(esc.name, [])
			esc["notes"] = esc_notes
			esc["internal_oem_notes"] = esc_notes[0].note if esc_notes else ""
			esc["contacts"] = contacts_by_esc.get(esc.name, [])
	else:
		for esc in vendor_escalations:
			esc["notes"] = []
			esc["internal_oem_notes"] = ""
			esc["contacts"] = []

	technician_visits = []
	if frappe.db.table_exists("Technician Visit"):
		technician_visits = frappe.get_all(
			"Technician Visit",
			filters={"issue": issue_name},
			fields=[
				"name", "status", "visit_type", "visit_date", "visit_priority", "time_slot",
				"estimated_duration", "assigned_technician", "customer_contact",
				"location", "on_site_contact", "why_remote_failed", "number_of_attempts",
				"last_attempt_date", "diagnostic_findings", "availability_notes"
			],
			order_by="creation desc"
		)

	why_remote_failed_options = []
	try:
		meta = frappe.get_meta("Technician Visit")
		field = meta.get_field("why_remote_failed")
		if field and field.options:
			why_remote_failed_options = [opt.strip() for opt in field.options.split("\n") if opt.strip()]
	except Exception:
		pass

	# Fetch dynamic checklist items
	checklist_items = []
	query_type = issue.get("custom_query_type") or issue.get("issue_type")
	active_sub = issue.get("active_subscription")
	custom_model = frappe.db.get_value("Renewal List", active_sub, "product_name") if active_sub else ""
	custom_asset = frappe.db.get_value("Renewal List", active_sub, "serial_nos") if active_sub else ""
	if query_type:
		item_group = None
		if active_sub:
			item_group = frappe.db.get_value("Renewal Item", {"parent": active_sub}, "item_group")
			if not item_group:
				product_name = frappe.db.get_value("Renewal List", active_sub, "product_name")
				if product_name:
					item_group = frappe.db.get_value("Item", {"item_code": product_name}, "item_group")
					if not item_group:
						item_group = frappe.db.get_value("Item", {"item_name": product_name}, "item_group")
		
		# Try to fetch SLA Task
		sla_task_name = None
		if item_group:
			sla_task_name = frappe.db.get_value("SLA Task", {"task_name": query_type, "item_group": item_group, "status": "Active"}, "name")
		
		if not sla_task_name:
			sla_task_name = frappe.db.get_value("SLA Task", {"task_name": query_type, "status": "Active"}, "name")
		
		if not sla_task_name:
			sla_task_name = frappe.db.get_value("SLA Task", {"name": query_type, "status": "Active"}, "name")
			
		if sla_task_name:
			checklist_items = frappe.get_all(
				"SLA Checklist",
				filters={"parent": sla_task_name, "parenttype": "SLA Task"},
				fields=["support_level", "activity", "sequence"],
				order_by="sequence asc",
				ignore_permissions=True
			)

	# Calculate response deadline and assigned tiers
	from datetime import timedelta
	from erpnext.support.doctype.service_level_agreement.service_level_agreement import get_expected_time_for, get_response_and_resolution_duration
	
	t1_dt = None
	t2_dt = None
	t3_dt = None

	if issue.service_level_agreement:
		try:
			priority_info = get_response_and_resolution_duration(issue)
			allotted_seconds = priority_info.get("response_time") or 14400.0
			start_dt = get_datetime(issue.get("service_level_agreement_creation") or issue.creation)
			
			# L1 Support (25%)
			l1_info = dict(priority_info)
			l1_info["response_time"] = allotted_seconds * 0.25
			t1_dt = get_expected_time_for("response", l1_info, start_dt)
			
			# L2 Support (75%)
			l2_info = dict(priority_info)
			l2_info["response_time"] = allotted_seconds * 0.75
			t2_dt = get_expected_time_for("response", l2_info, start_dt)
			
			# L3 Support (100% - equals the actual response_by)
			t3_dt = get_datetime(issue.response_by) if issue.response_by else None
			if not t3_dt:
				t3_dt = get_expected_time_for("response", priority_info, start_dt)
		except Exception:
			pass

	# Fallback if no SLA applied or calculation failed
	if not t1_dt or not t2_dt or not t3_dt:
		creation_dt = get_datetime(issue.creation)
		response_by_dt = issue.get("response_by")
		if not response_by_dt:
			prio = issue.get("priority")
			hours_map = {
				"Critical": 1,
				"High": 2,
				"Medium": 4,
				"Low": 8
			}
			hrs = hours_map.get(prio, 4)
			response_by_dt = creation_dt + timedelta(hours=hrs)
		else:
			response_by_dt = get_datetime(response_by_dt)
		
		total_sec = (response_by_dt - creation_dt).total_seconds()
		t1_dt = creation_dt + timedelta(seconds=total_sec * 0.25)
		t2_dt = creation_dt + timedelta(seconds=total_sec * 0.75)
		t3_dt = response_by_dt

	# Fetch open ToDos to check assigned levels
	assigned_users = frappe.get_all("ToDo", filters={
		"reference_type": "Issue",
		"reference_name": issue_name,
		"status": "Open"
	}, pluck="allocated_to")

	has_l1_assigned = False
	has_l2_assigned = False
	has_l3_assigned = False

	for u in assigned_users:
		r = frappe.get_roles(u)
		if "L3 - Tech Support" in r:
			has_l3_assigned = True
		if "L2 - Tech Support" in r:
			has_l2_assigned = True
		if "L1 - Tech Support" in r:
			has_l1_assigned = True

	# Resolve claiming and escalation details for L1, L2, L3
	l1_claim_user = None
	l1_claim_name = None
	l1_claim_time = None
	l2_claim_user = None
	l2_claim_name = None
	l2_claim_time = None
	l3_claim_user = None
	l3_claim_name = None
	l3_claim_time = None

	def get_user_fullname(uid):
		if not uid:
			return ""
		return frappe.db.get_value("User", uid, "full_name") or uid

	log_users = list({log.user for log in issue.get("time_logs") or [] if log.user})
	user_roles_map = {}
	for u in log_users:
		user_roles_map[u] = frappe.get_roles(u)

	sorted_logs = sorted(
		[log for log in (issue.get("time_logs") or []) if log.user and log.from_time],
		key=lambda x: get_datetime(x.from_time)
	)

	for log in sorted_logs:
		roles = user_roles_map.get(log.user, [])
		if "L1 - Tech Support" in roles and not l1_claim_user:
			l1_claim_user = log.user
			l1_claim_name = get_user_fullname(log.user)
			l1_claim_time = str(log.from_time)
		elif "L2 - Tech Support" in roles and not l2_claim_user:
			l2_claim_user = log.user
			l2_claim_name = get_user_fullname(log.user)
			l2_claim_time = str(log.from_time)
		elif "L3 - Tech Support" in roles and not l3_claim_user:
			l3_claim_user = log.user
			l3_claim_name = get_user_fullname(log.user)
			l3_claim_time = str(log.from_time)

	# Fetch escalation ToDos to check when ticket was escalated
	escalation_todos = frappe.get_all(
		"ToDo",
		filters={
			"reference_type": "Issue",
			"reference_name": issue_name,
			"description": ["like", "Escalated to %"]
		},
		fields=["allocated_to", "creation", "description"],
		order_by="creation asc"
	)

	l2_escalated_user = None
	l2_escalated_name = None
	l2_escalated_time = None
	l3_escalated_user = None
	l3_escalated_name = None
	l3_escalated_time = None

	for todo in escalation_todos:
		desc = todo.description or ""
		if "Escalated to L2" in desc and not l2_escalated_user:
			l2_escalated_user = todo.allocated_to
			l2_escalated_name = get_user_fullname(todo.allocated_to)
			l2_escalated_time = str(todo.creation)
		elif "Escalated to L3" in desc and not l3_escalated_user:
			l3_escalated_user = todo.allocated_to
			l3_escalated_name = get_user_fullname(todo.allocated_to)
			l3_escalated_time = str(todo.creation)

	# Resolve accurate resolution date and first response date
	sla_res_dt = issue.get("sla_resolution_date") or issue.get("custom_resolved_date")
	if not sla_res_dt and issue.status in ("Resolved", "Closed"):
		ver = frappe.db.sql("""
			SELECT creation FROM `tabVersion`
			WHERE ref_doctype = 'Issue' AND docname = %s
			AND data LIKE '%%"status"%%"Resolved"%%'
			ORDER BY creation ASC LIMIT 1
		""", (issue_name,), as_dict=True)
		if ver:
			sla_res_dt = ver[0].creation
		else:
			sla_res_dt = issue.modified

	first_responded_on = None
	if issue.get("first_response_time"):
		try:
			first_responded_on = get_datetime(issue.creation) + timedelta(seconds=float(issue.first_response_time))
		except Exception:
			pass
	if not first_responded_on:
		first_comms = frappe.get_all(
			"Communication",
			filters={
				"reference_doctype": "Issue",
				"reference_name": issue_name,
				"sent_or_received": "Sent"
			},
			fields=["creation"],
			order_by="creation asc",
			limit=1
		)
		if first_comms:
			first_responded_on = first_comms[0].creation

	return {
		"sla_resolution_date": str(sla_res_dt) if sla_res_dt else None,
		"custom_resolved_date": str(issue.get("custom_resolved_date")) if issue.get("custom_resolved_date") else None,
		"first_responded_on": str(first_responded_on) if first_responded_on else None,
		"l1_claim_user": l1_claim_user,
		"l1_claim_name": l1_claim_name,
		"l1_claim_time": l1_claim_time,
		"l2_claim_user": l2_claim_user,
		"l2_claim_name": l2_claim_name,
		"l2_claim_time": l2_claim_time,
		"l3_claim_user": l3_claim_user,
		"l3_claim_name": l3_claim_name,
		"l3_claim_time": l3_claim_time,
		"l2_escalated_user": l2_escalated_user,
		"l2_escalated_name": l2_escalated_name,
		"l2_escalated_time": l2_escalated_time,
		"l3_escalated_user": l3_escalated_user,
		"l3_escalated_name": l3_escalated_name,
		"l3_escalated_time": l3_escalated_time,
		"active_subscription": issue.get("active_subscription"),
		"response_by": str(t3_dt) if t3_dt else None,
		"sla_t1": str(t1_dt) if t1_dt else None,
		"sla_t2": str(t2_dt) if t2_dt else None,
		"sla_t3": str(t3_dt) if t3_dt else None,
		"has_l1_assigned": has_l1_assigned,
		"has_l2_assigned": has_l2_assigned,
		"has_l3_assigned": has_l3_assigned,
		"active_renewals": active_renewals,
		"name": issue.name,
		"ticket_type": issue.get("ticket_type") or "External",
		"subject": issue.subject,
		"status": issue.status,
		"priority": issue.priority,
		"customer": issue.customer,
		"raised_by": issue.raised_by,
		"raised_via_channel": issue.raised_via_channel,
		"owner": issue.owner,
		"sales_person": issue.sales_person,
		"working_agent": working_agent,
		"working_agent_details": working_agent_details,
		"working_agent_role": working_agent_role,
		"working_agent_time_formatted": working_agent_time_formatted,
		"previous_agent": previous_agent,
		"previous_agent_details": previous_agent_details,
		"previous_agent_role": previous_agent_role,
		"previous_agent_time_formatted": previous_agent_time_formatted,
		"agent_history": agent_history,           # ← full history list (all changes)
		"raised_by_details": raised_by_details,
		"sales_person_details": sales_person_details,
		"custom_query_type": issue.get("custom_query_type") or issue.get("issue_type"),
		"category": issue.get("category") or issue.get("custom_query_type"),
		"sub_category": issue.get("sub_category"),
		"impact": issue.get("impact"),
		"employee_id": issue.get("employee_id"),
		"person_name": issue.get("person_name"),
		"location": issue.get("location") or issue.get("custom_location"),
		"contact_email": issue.get("contact_email"),
		"contact_number": issue.get("contact_number"),
		"department": issue.get("department"),
		"custom_support_type": issue.get("custom_support_type"),
		"description": issue.description or "",
		"creation": issue.creation,
		"modified": issue.modified,
		"assignees": assignees,
		"customer_territory": customer_territory,
		"issue_contact_list": contact_rows,
		"customer_contact_list": customer_contacts,
		"activity": activity or [],
		"sla_resolution_by": issue.get("sla_resolution_by") or issue.get("resolution_by"),
		"agreement_status": issue.get("agreement_status"),
		"custom_oem_id": issue.get("custom_oem_id"),
		"resolution_details": issue.get("resolution_details") or "",
		"scope_of_work": issue.get("scope_of_work") or "",
		"time_logs": time_logs,
		"vendor_escalations": vendor_escalations,
		"technician_visits": technician_visits,
		"why_remote_failed_options": why_remote_failed_options,
		"checklist_items": checklist_items,
		"custom_checklist_state": issue.get("custom_checklist_state") or "",
		"custom_model": custom_model,
		"custom_asset": custom_asset,
	}


@frappe.whitelist()
def get_users_basic_info(users):
    """
    Fetch minimal User info safely (image + name)
    Works even if caller has no User permission
    """
    if isinstance(users, str):
        users = json.loads(users)

    if not users:
        return []

    return frappe.get_all(
        "User",
        filters={"name": ["in", users]},
        fields=["name", "full_name", "user_image"],
        ignore_permissions=True
    )


@frappe.whitelist()
def get_enabled_users():
	"""
	Get list of enabled users with their details.
	This method bypasses direct User doctype access by using the database query.
	Returns users who are enabled and have valid email addresses.
	"""
	try:
		# Query the database directly to get users, bypassing permission checks
		users = frappe.db.get_list(
			"User",
			filters={"enabled": 1},
			fields=["name", "email", "full_name"],
			order_by="full_name asc",
            ignore_permissions=True
		)
		
		# Format the response
		return [
			{
				"name": u.get("full_name") or u.get("name"),
				"email": u.get("email") or u.get("name"),
				"user_id": u.get("name")
			}
			for u in users
		]
	except Exception as e:
		frappe.log_error(frappe.get_traceback(), "get_enabled_users error")
		return []


def is_task_shared_with_user(task_name, user):
    """Returns True if the task is shared with the user or shared with everyone."""
    shared_docs = frappe.share.get_shared("Task", user=user) or []
    if task_name in shared_docs:
        return True

    everyone_shared = frappe.db.exists(
        "DocShare",
        {
            "share_doctype": "Task",
            "share_name": task_name,
            "everyone": 1,
            "read": 1
        }
    )
    if everyone_shared:
        return True

    return False


def get_issue_activity(issue_name):
    """Return chronological activity timeline for an issue."""
    if not issue_name:
        return []
    
    activity = []
    _fullname_cache = {}

    def _get_name(uid):
        if not uid:
            return ""
        if uid not in _fullname_cache:
            _fullname_cache[uid] = frappe.utils.get_fullname(uid) or uid
        return _fullname_cache[uid]

    comments = frappe.get_all(
        "Comment",
        filters={"reference_doctype": "Issue", "reference_name": issue_name},
        fields=["content", "creation", "owner", "comment_type", "comment_email"],
        order_by="creation desc"
    )

    comment_type_map = {
        "Comment": ("Commented", "warning"),
        "Like": ("Liked", "info"),
        "Info": ("Info Added", "secondary"),
        "Label": ("Label Added", "secondary"),
        "Workflow": ("Workflow Updated", "purple"),
        "Created": ("Document Created", "danger"),
        "Submitted": ("Submitted", "success"),
        "Cancelled": ("Cancelled", "danger"),
        "Updated": ("Updated", "info"),
        "Deleted": ("Deleted", "danger"),
        "Assigned": ("Assigned", "info"),
        "Assignment Completed": ("Assignment Completed", "success"),
        "Attachment": ("File Attached", "info"),
        "Attachment Removed": ("File Removed", "dark"),
        "Shared": ("Shared", "primary"),
        "Unshared": ("Unshared", "dark"),
        "Bot": ("Bot Activity", "secondary"),
        "Relinked": ("Relinked", "warning"),
        "Edit": ("Edited", "info")
    }

    for c in comments:
        user_fullname = _get_name(c.owner)
        comment_label, comment_color = comment_type_map.get(c.comment_type, ("Activity", "info"))
        desc = frappe.utils.strip_html_tags(c.content or "")

        activity.append({
            "type": c.comment_type,
            "title": f"{c.comment_email or user_fullname} {comment_label}",
            "description": desc,
            "timestamp": str(c.creation),
            "display": frappe.utils.format_datetime(c.creation, "medium"),
            "by": user_fullname,
            "color": comment_color,
            "is_html": False
        })

    communications = frappe.get_all(
        "Communication",
        filters={"reference_doctype": "Issue", "reference_name": issue_name},
        fields=["subject", "content", "sender_full_name", "creation", "communication_type", "sender", "recipients", "cc", "sent_or_received"],
        order_by="creation desc"
    )
    for c in communications:
        comm_title = "Communication Added"
        if c.sent_or_received == "Received":
            comm_title = f"Email received from {c.sender_full_name or c.sender or 'Customer'}"
        elif c.recipients:
            comm_title = f"Notification sent to {c.recipients}"
        elif c.sender_full_name:
            comm_title = f"Email sent by {c.sender_full_name}"

        activity.append({
            "type": "Communication",
            "title": comm_title,
            "description": c.content or "",
            "timestamp": str(c.creation),
            "display": frappe.utils.format_datetime(c.creation, "medium"),
            "by": c.sender_full_name or "System",
            "color": "info",
            "is_html": True,
            "subject": c.subject or "",
            "recipients": c.recipients or "",
            "cc": c.cc or "",
            "sender": c.sender or "",
            "sender_full_name": c.sender_full_name or "",
            "sent_or_received": c.sent_or_received or ""
        })

    versions = frappe.get_all(
        "Version",
        filters={"ref_doctype": "Issue", "docname": issue_name},
        fields=["data", "creation", "owner"],
        order_by="creation desc",
        limit=50
    )
    for v in versions:
        data = frappe.parse_json(v.data)
        if data and "changed" in data:
            for change in data["changed"]:
                if change[0] == "status":
                    old_status, new_status = change[1], change[2]
                    user_fullname = _get_name(v.owner)
                    activity.append({
                        "type": "Status Change",
                        "title": f'Status Changed to "{new_status}"',
                        "description": f'Status updated from {old_status or "None"} to {new_status}.',
                        "timestamp": str(v.creation),
                        "display": frappe.utils.format_datetime(v.creation, "medium"),
                        "by": user_fullname,
                        "color": "info",
                        "is_html": False
                    })

    issue = frappe.db.get_value(
        "Issue", issue_name, ["creation", "raised_by"], as_dict=True
    )
    if issue:
        user_fullname = _get_name(issue.raised_by)
        activity.append({
            "type": "Created",
            "title": "Ticket Created",
            "description": "Ticket submitted by user.",
            "timestamp": str(issue.creation),
            "display": frappe.utils.format_datetime(issue.creation, "medium"),
            "by": user_fullname,
            "color": "danger",
            "is_html": False
        })

    # Fetch and integrate time logs into the Activity Timeline
    time_logs = frappe.get_all(
        "Issue Time Log",
        filters={"parent": issue_name, "parenttype": "Issue"},
        fields=["user", "from_time", "to_time", "time_duration", "creation"],
        order_by="creation desc"
    )
    for log in time_logs:
        user_fullname = _get_name(log.user)
        duration_desc = ""
        if log.time_duration:
            total_seconds = int(log.time_duration)
            hours = total_seconds // 3600
            minutes = (total_seconds % 3600) // 60
            seconds = total_seconds % 60
            duration_parts = []
            if hours: duration_parts.append(f"{hours}h")
            if minutes: duration_parts.append(f"{minutes}m")
            if seconds or not duration_parts: duration_parts.append(f"{seconds}s")
            duration_desc = f"Duration: {' '.join(duration_parts)}."
        else:
            duration_desc = "Timer started / running."

        activity.append({
            "type": "Time Log",
            "title": f"Time Logged by {user_fullname}",
            "description": f"{duration_desc} From: {frappe.utils.format_datetime(log.from_time, 'medium')} Till: {frappe.utils.format_datetime(log.to_time, 'medium') if log.to_time else 'Active'}",
            "timestamp": str(log.from_time or log.creation),
            "display": frappe.utils.format_datetime(log.from_time or log.creation, "medium"),
            "by": user_fullname,
            "color": "success" if log.to_time else "warning",
            "is_html": False
        })

    activity.sort(key=lambda x: frappe.utils.get_datetime(x["timestamp"]), reverse=True)
    return activity


@frappe.whitelist()
def get_permitted_call_list(issue_name=None):
    """Return Call List docs that the current user can read or are shared with the user."""
    if not issue_name:
        return []

    current_user = frappe.session.user

    docs = frappe.get_all(
        "Call List",
        filters={"reference":"Issue", "reference_to": issue_name},
        fields=[
            "name", "name1", "subject", "status", "owner",
            "start_date", "start_timing", "end_date", "end_timing",
            "description"
        ],
        order_by="creation desc"
    )

    permitted = []
    shared_docs = frappe.share.get_shared("Call List", user=current_user) or []

    for d in docs:
        docname = d.name
        has_perm = frappe.has_permission("Call List", "read", docname)
        is_shared = docname in shared_docs
        is_everyone = frappe.db.exists(
            "DocShare",
            {
                "share_doctype": "Call List",
                "share_name": docname,
                "everyone": 1,
                "read": 1
            }
        )

        if has_perm or is_shared or is_everyone:
            permitted.append(d)

    return permitted


@frappe.whitelist()
def get_permitted_appointments(issue_name=None):
    """Return Appointment docs linked to the issue via custom_issue_id that the user can read."""
    if not issue_name:
        return []

    current_user = frappe.session.user

    docs = frappe.get_all(
        "Appointment",
        filters={"reference":"Issue", "reference_to": issue_name},
        fields=[
            "name",
            "party",
            "subject",
            "customer_name",
            "customer_phone_number",
            "customer_email",
            "custom_start_date",
            "custom_start_time",
            "custom_end_date",
            "custom_end_time",
            "scheduled_time",
            "status",
            "owner",
        ],
        order_by="custom_start_date desc"
    )

    permitted = []
    shared_docs = frappe.share.get_shared("Appointment", user=current_user) or []

    for d in docs:
        docname = d.name
        has_perm = frappe.has_permission("Appointment", "read", docname)
        is_shared = docname in shared_docs
        is_everyone = frappe.db.exists(
            "DocShare",
            {
                "share_doctype": "Appointment",
                "share_name": docname,
                "everyone": 1,
                "read": 1
            }
        )

        if has_perm or is_shared or is_everyone:
            permitted.append(d)

    if not permitted:
        return permitted

    field = frappe.get_meta("Appointment").get_field("custom_participants")
    child_doctype = field.options if field else None
    if not child_doctype or not frappe.db.exists("DocType", child_doctype):
        for d in permitted:
            d.custom_participants = []
        return permitted

    docnames = [d.name for d in permitted]
    participant_rows = frappe.get_all(
        child_doctype,
        filters={
            "parent": ["in", docnames],
            "parenttype": "Appointment",
            "parentfield": "custom_participants",
        },
        fields=["parent", "user"],
    )

    participants_by_parent = {}
    for row in participant_rows:
        participants_by_parent.setdefault(row.parent, []).append(row.user)

    for d in permitted:
        d.custom_participants = participants_by_parent.get(d.name, [])

    return permitted


@frappe.whitelist()
def get_tasks_with_children(issue_name):
    if not issue_name:
        return []

    tasks = frappe.db.get_all(
        "Task",
        filters={"reference":"Issue", "reference_to": issue_name},
        fields=[
            "name",
            "subject",
            "status",
            "priority",
            "description",
            "exp_end_date",
            "creation",
            "completed_on",
            "modified"
        ],
        order_by="creation desc"
    )
    if not tasks:
        return []

    task_names = [t["name"] for t in tasks]

    children = frappe.db.get_all(
        "Task Users",
        filters={"parent": ["in", task_names]},
        fields=["parent", "user", "idx"],
        order_by="parent, idx"
    )

    child_map = {}
    for c in children:
        child_map.setdefault(c.parent, []).append({
            "user": c.user,
            "idx": c.idx
        })

    current_user = frappe.session.user
    permitted = []

    for task in tasks:
        name = task["name"]
        has_perm = frappe.has_permission("Task", "read", name)
        is_shared = is_task_shared_with_user(name, current_user)
        is_child_user = any(u["user"] == current_user for u in child_map.get(name, []))
        if not (has_perm or is_shared or is_child_user):
            continue
        task["custom_users"] = child_map.get(name, [])
        permitted.append(task)

    return permitted

