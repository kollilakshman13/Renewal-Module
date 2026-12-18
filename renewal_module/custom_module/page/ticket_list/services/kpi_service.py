import json
import frappe
from frappe.utils import now_datetime, flt, getdate, get_datetime
from renewal_module.renewal_module.report.sales_based_on_timespan.test_timespan import add_to_date, get_timespan_date_range
from renewal_module.permissions import issue_permission_query, issue_has_permission
from .query_service import build_ticket_query_conditions

@frappe.whitelist()
def get_kpi_counts(status=None, priority=None, working_agent=None, search=None, filters=None, ticket_type=None):
	"""
	Returns accurate KPI counts for the ticket_list dashboard,
	fully constrained by user permissions and the exact role metrics:
	- Total Tickets: visible tickets count matching permission_filter across all statuses.
	- Total Open: open statuses count matching permission_filter.
	- My Total: count of all tickets (any status) where working_agent = user.
	- My Open, My Closed, SLA Breaches, OEM Escalated, Avg Resolution Time: working agent base.
	- Detailed dynamic counts for KPI trends and call metrics.
	"""
	user = frappe.session.user
	conditions, values = build_ticket_query_conditions(
		status=status,
		priority=priority,
		working_agent=working_agent,
		search=search,
		filters=filters,
		ticket_type=ticket_type
	)

	# Base conditions matching page filters (status, priority, working_agent, etc.)
	where_clause_base = " AND ".join(conditions)

	# Helper to build "My..." condition clause
	my_clause = "1=1"
	my_vals = dict(values)
	if not working_agent:
		user_roles = frappe.get_roles(user)
		is_manager = any(r in user_roles for r in ("System Manager", "Administrator", "Arya - Accounts Manager", "Renewal Manager")) or user == "Administrator"
		has_tech_role = not is_manager and any(r in user_roles for r in ("L1 - Tech Support", "L2 - Tech Support", "L3 - Tech Support", "Tech Support"))
		if has_tech_role:
			sales_person_name = None
			employee = frappe.db.get_value("Employee", {"user_id": user}, "name")
			if employee:
				sales_person_name = frappe.db.get_value("Sales Person", {"employee": employee}, "name")

			if sales_person_name:
				my_clause = "(working_agent = %(kpi_user)s OR sales_person = %(kpi_sales_person)s OR sales_person = %(kpi_user)s)"
				my_vals["kpi_user"] = user
				my_vals["kpi_sales_person"] = sales_person_name
			else:
				my_clause = "working_agent = %(kpi_user)s"
				my_vals["kpi_user"] = user

	# Execute a SINGLE consolidated query for all 12 issue metrics
	kpi_res = frappe.db.sql(
		f"""
		SELECT
			COUNT(*) AS total_tickets,
			SUM(CASE WHEN status IN ('Open', 'Assigned', 'Created', 'assigned', 'created', 'open') THEN 1 ELSE 0 END) AS total_open,
			SUM(CASE WHEN {my_clause} THEN 1 ELSE 0 END) AS my_total,
			SUM(CASE WHEN {my_clause} AND status IN ('Open', 'Assigned', 'Created', 'assigned', 'created', 'open') THEN 1 ELSE 0 END) AS my_open,
			SUM(CASE WHEN {my_clause} AND status = 'Open' THEN 1 ELSE 0 END) AS my_open_only,
			SUM(CASE WHEN {my_clause} AND status = 'OEM Escalated' THEN 1 ELSE 0 END) AS my_oem_only,
			SUM(CASE WHEN {my_clause} AND status IN ('Resolved', 'Closed') THEN 1 ELSE 0 END) AS my_closed,
			SUM(CASE WHEN {my_clause} AND status IN ('Open', 'Assigned', 'Created', 'assigned', 'created', 'open') AND priority IN ('Critical', 'High') THEN 1 ELSE 0 END) AS my_open_high,
			SUM(CASE WHEN {my_clause} AND status IN ('Resolved', 'Closed') AND modified >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 ELSE 0 END) AS my_closed_7days,
			SUM(CASE WHEN {my_clause} AND status IN ('Open', 'Assigned', 'Created', 'assigned', 'created', 'open') AND (agreement_status = 'Failed' OR (sla_resolution_by IS NOT NULL AND sla_resolution_by < NOW())) THEN 1 ELSE 0 END) AS sla_breaches,
			SUM(CASE WHEN {my_clause} AND status = 'OEM Escalated' THEN 1 ELSE 0 END) AS vendor_escalations,
			AVG(CASE WHEN {my_clause} AND status IN ('Resolved', 'Closed') AND user_resolution_time IS NOT NULL AND user_resolution_time > 0 THEN user_resolution_time ELSE NULL END) AS avg_result
		FROM `tabIssue`
		WHERE {where_clause_base}
		""",
		my_vals,
		as_dict=True
	)

	row = kpi_res[0] if kpi_res else {}
	total_tickets = row.get("total_tickets") or 0
	total_open = row.get("total_open") or 0
	my_total = row.get("my_total") or 0
	my_open = row.get("my_open") or 0
	my_open_only = row.get("my_open_only") or 0
	my_oem_only = row.get("my_oem_only") or 0
	my_closed = row.get("my_closed") or 0
	my_open_high = row.get("my_open_high") or 0
	my_closed_7days = row.get("my_closed_7days") or 0
	sla_breaches = row.get("sla_breaches") or 0
	vendor_escalations = row.get("vendor_escalations") or 0
	avg_result = row.get("avg_result")
	avg_hours = round(float(avg_result) / 3600, 1) if avg_result else 0

	# ── Unique escalated vendor customer names (only if vendor_escalations > 0)
	escalated_names = ""
	if vendor_escalations > 0:
		escalated_rows = frappe.db.sql(
			f"""
			SELECT DISTINCT customer FROM `tabIssue`
			WHERE {where_clause_base} AND {my_clause} AND status = 'OEM Escalated' AND customer IS NOT NULL AND customer != ''
			LIMIT 3
			""",
			my_vals
		)
		escalated_names = ", ".join([r[0].split(" ")[0] for r in escalated_rows]) if escalated_rows else ""

	# ── Pending calls metrics (consolidated single query)
	call_owner_condition = "owner = %(kpi_user)s"
	call_values = {"kpi_user": user}
	if working_agent:
		agent_list = working_agent
		if isinstance(agent_list, str):
			try:
				parsed = json.loads(agent_list)
				if isinstance(parsed, (list, tuple)):
					agent_list = parsed
				else:
					agent_list = [agent_list]
			except Exception:
				agent_list = [a.strip() for a in agent_list.split(",") if a.strip()]

		if isinstance(agent_list, (list, tuple)):
			agent_list = [a for a in agent_list if a]

		if isinstance(agent_list, (list, tuple)) and len(agent_list) == 1:
			call_owner_condition = "owner = %(call_agent_single)s"
			call_values["call_agent_single"] = agent_list[0]
		elif isinstance(agent_list, (list, tuple)) and len(agent_list) > 1:
			placeholders = []
			for idx, ag in enumerate(agent_list):
				key = f"call_agent_{idx}"
				placeholders.append(f"%({key})s")
				call_values[key] = ag
			call_owner_condition = f"owner IN ({', '.join(placeholders)})"
		elif isinstance(agent_list, str) and agent_list:
			call_owner_condition = "owner = %(call_agent_single)s"
			call_values["call_agent_single"] = agent_list

	call_type_join = ""
	call_type_where = ""
	if ticket_type == "Internal":
		call_type_join = " JOIN `tabIssue` ON `tabIssue`.`name` = `tabCall List`.`reference_to` AND `tabCall List`.`reference` = 'Issue' "
		call_type_where = " AND `tabIssue`.`ticket_type` = 'Internal' "
	elif ticket_type == "External":
		call_type_join = " JOIN `tabIssue` ON `tabIssue`.`name` = `tabCall List`.`reference_to` AND `tabCall List`.`reference` = 'Issue' "
		call_type_where = " AND (`tabIssue`.`ticket_type` = 'External' OR `tabIssue`.`ticket_type` IS NULL OR `tabIssue`.`ticket_type` = '') "

	calls_res = frappe.db.sql(
		f"""
		SELECT
			COUNT(*) AS pending_calls,
			SUM(CASE WHEN DATE(`tabCall List`.`start_date`) = CURDATE() THEN 1 ELSE 0 END) AS calls_today
		FROM `tabCall List`
		{call_type_join}
		WHERE `tabCall List`.`status` = 'Scheduled'
		  AND `tabCall List`.{call_owner_condition}
		  {call_type_where}
		""",
		call_values,
		as_dict=True
	)
	calls_row = calls_res[0] if calls_res else {}
	pending_calls = calls_row.get("pending_calls") or 0
	calls_today = calls_row.get("calls_today") or 0

	return {
		"total_tickets": int(total_tickets or 0),
		"total_open": int(total_open or 0),
		"my_total": int(my_total or 0),
		"my_open": int(my_open or 0),
		"my_open_only": int(my_open_only or 0),
		"my_oem_only": int(my_oem_only or 0),
		"my_closed": int(my_closed or 0),
		"my_open_high": int(my_open_high or 0),
		"my_closed_7days": int(my_closed_7days or 0),
		"sla_breaches": int(sla_breaches or 0),
		"vendor_escalations": int(vendor_escalations or 0),
		"escalated_names": escalated_names,
		"avg_resolution_hours": avg_hours,
		"pending_calls": int(pending_calls or 0),
		"calls_today": int(calls_today or 0),
	}

