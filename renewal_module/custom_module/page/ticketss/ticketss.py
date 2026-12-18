import json

import frappe
# pyrefly: ignore [missing-import]
from frappe.utils import now_datetime, flt, getdate, get_datetime
# pyrefly: ignore [missing-import]
from renewal_module.renewal_module.report.sales_based_on_timespan.test_timespan import add_to_date, get_timespan_date_range
# pyrefly: ignore [missing-import]
from renewal_module.permissions import issue_permission_query, issue_has_permission


@frappe.whitelist()
def get_dashboard_tickets(start=0, page_length=200, status=None, priority=None, working_agent=None, search=None, filters=None):
    """Dashboard list data for ticket_list page."""
    return get_list_data(
        start=start,
        page_length=page_length,
        status=status,
        priority=priority,
        working_agent=working_agent,
        search=search,
        filters=filters,
    )


@frappe.whitelist()
def get_kpi_counts(status=None, priority=None, working_agent=None, search=None, filters=None):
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
        filters=filters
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

    # Execute a SINGLE consolidated query for all 13 issue metrics in ticketss
    kpi_res = frappe.db.sql(
        f"""
        SELECT
            COUNT(*) AS total_tickets,
            SUM(CASE WHEN status IN ('Open', 'Assigned', 'Created', 'assigned', 'created', 'open') THEN 1 ELSE 0 END) AS total_open,
            SUM(CASE WHEN {my_clause} THEN 1 ELSE 0 END) AS my_total,
            SUM(CASE WHEN {my_clause} AND status IN ('Open', 'Assigned', 'Created', 'assigned', 'created', 'open') THEN 1 ELSE 0 END) AS my_open,
            SUM(CASE WHEN {my_clause} AND status = 'Open' THEN 1 ELSE 0 END) AS my_open_only,
            SUM(CASE WHEN {my_clause} AND status = 'In Progress' THEN 1 ELSE 0 END) AS my_inprog_only,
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
    my_inprog_only = row.get("my_inprog_only") or 0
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

    calls_res = frappe.db.sql(
        f"""
        SELECT
            COUNT(*) AS pending_calls,
            SUM(CASE WHEN DATE(start_date) = CURDATE() THEN 1 ELSE 0 END) AS calls_today
        FROM `tabCall List`
        WHERE status = 'Scheduled'
          AND {call_owner_condition}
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
        "my_inprog_only": int(my_inprog_only or 0),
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


_technician_visit_doctype_ensured = False
_vendor_escalation_doctype_ensured = False
_previous_agent_field_ensured = False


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


def ensure_vendor_escalation_contact_doctype():
    global _vendor_escalation_doctype_ensured
    if _vendor_escalation_doctype_ensured:
        return
    if not frappe.db.exists("DocType", "Vendor Escalation Contact"):
        try:
            frappe.reload_doc("renewal_module", "doctype", "vendor_escalation_contact", force=True)
            frappe.db.updatedb("Vendor Escalation Contact")
            frappe.db.commit()
        except Exception:
            pass
    if not frappe.db.exists("DocType", "Vendor Escalation"):
        try:
            frappe.reload_doc("renewal_module", "doctype", "vendor_escalation", force=True)
            frappe.db.updatedb("Vendor Escalation")
            frappe.db.commit()
        except Exception:
            pass
    _vendor_escalation_doctype_ensured = True


@frappe.whitelist()
def get_ticket_detail(issue_name):
    """Detail payload for ticket_list detail view without changing UI."""
    if not issue_name:
        frappe.throw("Issue name is required")

    # if not frappe.has_permission("Issue", "read", issue_name):
    # 	frappe.throw("Not permitted", frappe.PermissionError)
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



### notes, call, appointment, task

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
def get_issue_notes(issue_name):
    """Return Issue child table custom_note (list)"""
    if not frappe.db.exists("Issue", issue_name):
        return {"notes": []}
    issue = frappe.get_doc("Issue", issue_name)
    # Convert to simple dict list
    notes = []
    for n in (issue.custom_note or []):
        notes.append({
            "idx": n.idx,
            "note": n.note,
            "timestamp": n.timestamp,
            "owner": n.owner,
            "created_by": n.created_by or n.owner,
            "custom_role": n.custom_role or ""
        })
    return {"notes": notes}

@frappe.whitelist()
def add_issue_note(issue_name, note_text):
    """Add a note row to Issue.custom_note and return updated list"""
    if not frappe.db.exists("Issue", issue_name):
        frappe.throw("Issue not found")

    issue = frappe.get_doc("Issue", issue_name)
    user = frappe.session.user

    # 🟢 Fetch user full name and role profile
    user_doc = frappe.get_doc("User", user)
    full_name = user_doc.full_name or user
    role_profile = user_doc.role_profile_name or ""

    # Add the note with role profile instead of role
    issue.append("custom_note", {
        "note": note_text,
        "timestamp": now_datetime(),
        "owner": user,
        "created_by": full_name,
        "custom_role": role_profile,  # ✅ Use Role Profile name here
    })

    issue.save(ignore_permissions=True)
    frappe.db.commit()

    return get_issue_notes(issue_name)



@frappe.whitelist()
def update_issue_note(issue_name, idx, note_text):
    """Edit a note by idx"""
    if not frappe.db.exists("Issue", issue_name):
        frappe.throw("Issue not found")

    issue = frappe.get_doc("Issue", issue_name)
    found = False

    for n in issue.custom_note:
        if n.idx == int(idx):
            n.note = note_text
            found = True
            break

    if not found:
        frappe.throw("Note not found")

    issue.save(ignore_permissions=True)
    frappe.db.commit()

    return get_issue_notes(issue_name)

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

@frappe.whitelist()
def delete_issue_note(issue_name, idx):
    """Delete a note by idx"""
    if not frappe.db.exists("Issue", issue_name):
        frappe.throw("Issue not found")

    issue = frappe.get_doc("Issue", issue_name)
    issue.custom_note = [n for n in issue.custom_note if n.idx != int(idx)]

    issue.save(ignore_permissions=True)
    frappe.db.commit()

    return get_issue_notes(issue_name)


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

def build_ticket_query_conditions(status=None, priority=None, working_agent=None, search=None, filters=None):
    conditions = ["1=1"]
    values = {}

    current_user = frappe.session.user
    permission_filter = issue_permission_query(current_user)
    
    if permission_filter and permission_filter != "1=1":
        conditions.append(permission_filter)
    elif permission_filter == "1=0":
        conditions.append(permission_filter)

    parent_doctype = "Issue"

    def get_child_table_for_field(parent_doctype, fieldname):
        meta = frappe.get_meta(parent_doctype)
        for df in meta.fields:
            if df.fieldtype == "Table":
                child_meta = frappe.get_meta(df.options)
                if fieldname in [f.fieldname for f in child_meta.fields]:
                    return df.options
        return None

    if status:
        status_list = status
        if isinstance(status_list, str):
            try:
                parsed = json.loads(status_list)
                if isinstance(parsed, (list, tuple)):
                    status_list = parsed
                else:
                    status_list = [status_list]
            except Exception:
                status_list = [s.strip() for s in status_list.split(",") if s.strip()]

        if isinstance(status_list, (list, tuple)):
            status_list = [s for s in status_list if s]

        if isinstance(status_list, (list, tuple)) and len(status_list) > 1:
            placeholders = []
            for idx, st in enumerate(status_list):
                key = f"status_{idx}"
                placeholders.append(f"%({key})s")
                values[key] = st
            conditions.append(f"status IN ({', '.join(placeholders)})")
        elif isinstance(status_list, (list, tuple)) and len(status_list) == 1:
            conditions.append("status = %(status)s")
            values["status"] = status_list[0]
        elif isinstance(status_list, str) and status_list:
            conditions.append("status = %(status)s")
            values["status"] = status_list

    if priority:
        conditions.append("priority = %(priority)s")
        values["priority"] = priority
    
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
            conditions.append("working_agent = %(working_agent_single)s")
            values["working_agent_single"] = agent_list[0]
        elif isinstance(agent_list, (list, tuple)) and len(agent_list) > 1:
            placeholders = []
            for idx, ag in enumerate(agent_list):
                key = f"working_agent_{idx}"
                placeholders.append(f"%({key})s")
                values[key] = ag
            conditions.append(f"working_agent IN ({', '.join(placeholders)})")
        elif isinstance(agent_list, str) and agent_list:
            conditions.append("working_agent = %(working_agent_single)s")
            values["working_agent_single"] = agent_list

    if search:
        like = f"%{search}%"
        conditions.append("""(
            name LIKE %(like)s OR
            subject LIKE %(like)s OR
            customer LIKE %(like)s OR
            working_agent LIKE %(like)s OR
            priority LIKE %(like)s OR
            status LIKE %(like)s
        )""")
        values["like"] = like

    if filters:
        try:
            filters_obj = json.loads(filters) if isinstance(filters, str) else filters
        except Exception:
            filters_obj = []

        for f in (filters_obj or []):
            try:
                if isinstance(f, dict):
                    field = f.get("fieldname") or f.get("field") or ""
                    operator = (f.get("operator") or "=").lower()
                    val = f.get("value")
                elif isinstance(f, (list, tuple)):
                    if len(f) == 4:
                        _, field, operator, val = f
                    else:
                        field, operator, val = f[0], f[1], f[2]
                else:
                    continue
            except Exception:
                continue

            if "." in field:
                field = field.split(".")[-1]

            if field == "sla_status" and val == "breached":
                conditions.append("(agreement_status = 'Failed' OR (sla_resolution_by IS NOT NULL AND sla_resolution_by < NOW()))")
                continue

            if field in ("pending_calls", "has_pending_call") and val == "yes":
                conditions.append("`tabIssue`.`name` IN (SELECT reference_to FROM `tabCall List` WHERE status = 'Scheduled' AND reference = 'Issue' AND owner = %(current_user)s)")
                values["current_user"] = current_user
                continue

            key = f"f_{field}_{len(values)}"
            operator = (operator or "=").lower()

            child_table = get_child_table_for_field(parent_doctype, field)

            def field_condition(cond_str, **kwargs):
                if child_table:
                    conditions.append(f"`tab{parent_doctype}`.`name` IN (SELECT parent FROM `tab{child_table}` WHERE {cond_str})")
                else:
                    conditions.append(cond_str)
                for k, v in kwargs.items():
                    values[k] = v

            if operator in ("=", "==", "equals", "is"):
                if field == "sales_person" and val == current_user:
                    conditions.append(f"(`sales_person` = %({key})s OR `owner` = %({key})s)")
                    values[key] = val
                else:
                    field_condition(f"`{field}` = %({key})s", **{key: val})
            elif operator in ("!=", "<>", "not equals", "not equal", "is not"):
                field_condition(f"`{field}` != %({key})s", **{key: val})
            elif operator in ("like", "contains"):
                if field == "_assign" and current_user in val:
                    conditions.append(f"(`_assign` LIKE %({key})s OR `owner` = %(f_owner_{key})s)")
                    values[key] = val if "%" in val else f"%{val}%"
                    values[f"f_owner_{key}"] = current_user
                else:
                    field_condition(f"`{field}` LIKE %({key})s", **{key: f"%{val}%"})
            elif operator in ("not like", "does not contain"):
                field_condition(f"`{field}` NOT LIKE %({key})s", **{key: f"%{val}%"})
            elif operator in (">", "<", ">=", "<=", "after", "before", "on or after", "on or before"):
                sql_op = {">": ">","<": "<",">=": ">=","<=": "<=","after": ">","before": "<","on or after": ">=","on or before": "<=",}[operator]
                field_condition(f"`{field}` {sql_op} %({key})s", **{key: val})
            elif operator == "in":
                if isinstance(val, str):
                    val = [v.strip() for v in val.split(",") if v.strip()]
                if isinstance(val, (list, tuple)) and val:
                    placeholders = []
                    for i, v in enumerate(val):
                        kk = f"{key}_{i}"
                        placeholders.append(f"%({kk})s")
                        values[kk] = v
                    field_condition(f"`{field}` IN ({', '.join(placeholders)})")
            elif operator in ("not in", "nin"):
                if isinstance(val, str):
                    val = [v.strip() for v in val.split(",") if v.strip()]
                if isinstance(val, (list, tuple)) and val:
                    placeholders = []
                    for i, v in enumerate(val):
                        kk = f"{key}_{i}"
                        placeholders.append(f"%({kk})s")
                        values[kk] = v
                    field_condition(f"`{field}` NOT IN ({', '.join(placeholders)})")
            elif operator == "between":
                if isinstance(val, str) and "," in val:
                    val = [v.strip() for v in val.split(",")]
                if isinstance(val, (list, tuple)) and len(val) == 2:
                    start_key = f"{key}_start"
                    end_key = f"{key}_end"
                    field_condition(f"`{field}` BETWEEN %({start_key})s AND %({end_key})s",
                                    **{start_key: val[0], end_key: val[1]})
            elif operator == "timespan":
                start_date, end_date = get_timespan_date_range(val) or (None, None)
                if start_date and end_date:
                    start_date = get_datetime(f"{start_date} 00:00:00")
                    end_date = get_datetime(f"{end_date} 23:59:59")
                    start_key = f"{key}_start"
                    end_key = f"{key}_end"
                    field_condition(f"`{field}` BETWEEN %({start_key})s AND %({end_key})s",
                                    **{start_key: start_date, end_key: end_date})
            elif operator == "is":
                val_lower = str(val).lower()
                if child_table:
                    if val_lower in ("set", "not null"):
                        conditions.append(
                            f"`tab{parent_doctype}`.`name` IN ("
                            f"SELECT parent FROM `tab{child_table}` "
                            f"WHERE `{field}` IS NOT NULL AND `{field}` != ''"
                            f")"
                        )
                    elif val_lower in ("not set", "null"):
                        conditions.append(
                            f"(`tab{parent_doctype}`.`name` NOT IN ("
                            f"SELECT parent FROM `tab{child_table}` "
                            f"WHERE `{field}` IS NOT NULL AND `{field}` != ''"
                            f"))"
                        )
                else:
                    if val_lower in ("set", "not null"):
                        conditions.append(f"`{field}` IS NOT NULL AND `{field}` != ''")
                    elif val_lower in ("not set", "null"):
                        conditions.append(f"(`{field}` IS NULL OR `{field}` = '')")
            elif operator == "fiscal year":
                if val:
                    fy = frappe.db.get_value("Fiscal Year", val, ["year_start_date", "year_end_date"], as_dict=True)
                    if fy:
                        start_key = f"{key}_start"
                        end_key = f"{key}_end"
                        field_condition(f"`{field}` BETWEEN %({start_key})s AND %({end_key})s",
                                        **{start_key: fy.year_start_date, end_key: fy.year_end_date})

    return conditions, values


@frappe.whitelist()
def get_list_data(start=0, page_length=20, status=None, priority=None, working_agent=None, search=None, filters=None):
    start = int(start or 0)
    page_length = int(page_length or 20)

    conditions, values = build_ticket_query_conditions(
        status=status,
        priority=priority,
        working_agent=working_agent,
        search=search,
        filters=filters
    )

    where_clause = " AND ".join(conditions)
    total = frappe.db.sql(f"SELECT COUNT(*) FROM `tabIssue` WHERE {where_clause}", values)[0][0]

    status_rows = frappe.db.sql(
        f"""
        SELECT status, COUNT(*) AS count
        FROM `tabIssue`
        WHERE {where_clause}
        GROUP BY status
        """,
        values,
        as_dict=True
    )
    status_counts = {}
    for row in status_rows:
        status = row.get("status") or ""
        status_counts[status] = int(row.get("count") or 0)

    issues = frappe.db.sql(
        f"""
        SELECT name, subject, priority, status, customer, custom_query_type,
               working_agent, creation, sla_resolution_by, agreement_status, modified, _comments, _assign
        FROM `tabIssue`
        WHERE {where_clause}
        ORDER BY modified DESC
        LIMIT {start}, {page_length}
        """,
        values,
        as_dict=True
    )

    # Bulk fetch user details for working agents to avoid N+1 queries
    agents = {r.get("working_agent") for r in issues if r.get("working_agent")}
    users_map = {}
    if agents:
        user_rows = frappe.get_all(
            "User",
            filters={"name": ["in", list(agents)]},
            fields=["name", "first_name", "last_name", "user_image"]
        )
        users_map = {u.name: u for u in user_rows}

    for r in issues:
        raw = r.get("_comments") or "[]"
        try:
            parsed = json.loads(raw)
            if isinstance(parsed, list):
                r["comment_count"] = len(parsed)
            else:
                r["comment_count"] = 0
        except Exception:
            r["comment_count"] = 0

        # --- Add agent image / initials ---
        agent = r.get("working_agent")
        r["assigned_to_image"] = None
        r["assigned_to_initials"] = None
        if agent and agent in users_map:
            user_data = users_map[agent]
            if user_data.get("user_image"):
                r["assigned_to_image"] = user_data.get("user_image")
            else:
                first_name = user_data.get("first_name") or ""
                last_name = user_data.get("last_name") or ""
                initials = (first_name[0] if first_name else "") + (last_name[0] if last_name else "")
                r["assigned_to_initials"] = initials or agent[0].upper()
        elif agent:
            r["assigned_to_initials"] = agent[0].upper()

    return {
        "data": issues,
        "total": total,
        "status_counts": status_counts
    }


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
        fields=["subject", "content", "sender_full_name", "creation", "communication_type", "sender", "recipients", "cc"],
        order_by="creation desc"
    )
    for c in communications:
        activity.append({
            "type": "Communication",
            "title": f"Notification sent to {c.recipients}" or "Communication Added",
            "description": c.content or "",
            "timestamp": str(c.creation),
            "display": frappe.utils.format_datetime(c.creation, "medium"),
            "by": c.sender_full_name or "System",
            "color": "info",
            "is_html": True,
            "subject": c.subject or "",
            "recipients": c.recipients or "",
            "cc": c.cc or ""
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


def _normalize_comment_mentions(content: str) -> str:
    """Ensure mention markup matches Frappe's expected data-id attribute.

    Without data-id, Frappe's notify_mentions raises a KeyError when parsing mentions.
    """
    if not content:
        return content

    try:
        # pyrefly: ignore [missing-import]
        from bs4 import BeautifulSoup
    except Exception:
        return content

    try:
        soup = BeautifulSoup(content, "html.parser")
    except Exception:
        return content

    for node in soup.find_all(class_="mention"):
        email = (
            node.get("data-id")
            or node.get("data-mention-email")
            or node.get("data-email")
        )

        if not email:
            href = node.get("href", "")
            if href.startswith("mailto:"):
                email = href.split("mailto:", 1)[1].split("?", 1)[0]

        label = node.get("data-mention-name") or node.get_text(strip=True)

        if email:
            node["data-id"] = email
            node["data-mention-email"] = email
            if not node.get("href"):
                node["href"] = f"mailto:{email}"
        else:
            # If we cannot resolve an email, drop the mention class to avoid notify_mentions crash
            node.attrs.pop("class", None)

        node.attrs.pop("contenteditable", None)
        if label:
            node["data-label"] = label

    return str(soup)


@frappe.whitelist()
def add_custom_comment(docname, content):
    if not docname or not content:
        frappe.throw("Missing required fields")

    # Normalize mention markup so notify_mentions works safely
    content = _normalize_comment_mentions(content)

    doc = frappe.get_doc("Issue", docname)
    doc.add_comment("Comment", content)

    frappe.db.commit()

    return {"message": "Comment added successfully"}

@frappe.whitelist()
def update_working_agent(issue_name, working_agent):
    if not issue_name:
        frappe.throw("Issue Name is required")

    #frappe.has_permission("Issue", "write", throw=True)
    if not (issue_has_permission(issue_name, "write", frappe.session.user) or frappe.has_permission("Issue", "write", issue_name)):
        frappe.throw("Not permitted", frappe.PermissionError)

    # Read the current working_agent AND status BEFORE overwriting
    current_data = frappe.db.get_value(
        "Issue", issue_name, ["working_agent", "custom_agent_history", "status"], as_dict=True
    )
    old_agent   = current_data.working_agent if current_data else None
    raw_history = current_data.custom_agent_history if current_data else None
    current_status = current_data.status if current_data else None

    update_values = {"working_agent": working_agent}

    agent_changed = old_agent and old_agent != working_agent

    if agent_changed:
        # Keep the single "most-recent previous" field for backward compat
        update_values["custom_previous_agent"] = old_agent

        # Append a timestamped entry to the full history JSON
        try:
            history = json.loads(raw_history) if raw_history and raw_history.strip() else []
        except Exception:
            history = []

        history.append({
            "from_agent": old_agent,
            "to_agent":   working_agent or "",
            "timestamp":  str(frappe.utils.now_datetime()),
            "changed_by": frappe.session.user,
        })
        update_values["custom_agent_history"] = json.dumps(history)

    # Auto-transition: if status is "Created" or "Assigned", move to "Open"
    # when a working agent is being set (regardless of whether it changed)
    status_updated = False
    if working_agent and current_status in ("Created", "Assigned"):
        update_values["status"] = "Open"
        status_updated = True

    frappe.db.set_value("Issue", issue_name, update_values)

    # Sync standard ToDo assignments
    if working_agent:
        from frappe.desk.form.assign_to import add as assign_to_add, remove as assign_to_remove
        if old_agent:
            try:
                assign_to_remove("Issue", issue_name, old_agent)
            except Exception:
                pass

        assigned_users = frappe.get_all("ToDo", filters={
            "reference_type": "Issue",
            "reference_name": issue_name,
            "status": "Open"
        }, pluck="allocated_to")
        if working_agent not in assigned_users:
            try:
                assign_to_add({
                    "assign_to": json.dumps([working_agent]),
                    "doctype": "Issue",
                    "name": issue_name,
                    "description": "Manual Working Agent assignment",
                    "assigned_by": frappe.session.user
                }, ignore_permissions=True)
            except Exception:
                pass

    frappe.db.commit()

    return {
        "status": "success",
        "message": f"Working agent updated to {working_agent}",
        "previous_agent": old_agent if agent_changed else None,
        "status_updated": status_updated,
        "new_status": update_values.get("status", current_status),
    }


@frappe.whitelist()
def get_users_with_role_query(doctype, txt, searchfield, start, page_len, filters):
    return frappe.db.sql("""
        SELECT u.name, u.full_name, u.user_image, emp.designation
        FROM `tabUser` u
        LEFT JOIN `tabEmployee` emp ON emp.user_id = u.name
        WHERE u.name LIKE %(txt)s
        AND u.name IN (
            SELECT parent FROM `tabHas Role` WHERE role = 'Tech Support'
        )
        AND u.enabled = 1
        ORDER BY u.full_name ASC
        LIMIT %(start)s, %(page_len)s
    """, {
        "txt": f"%{txt}%",
        "start": int(start),
        "page_len": int(page_len)
    })

@frappe.whitelist()
def get_cc_emails(issue):
    """Return CC email list for Issue based on working agent, sales person, and assignees."""

    def normalize_email(value):
        if not value:
            return None
        value = str(value).strip()
        return value or None

    def get_user_email(user_id):
        user_id = normalize_email(user_id)
        if not user_id:
            return None
        if "@" in user_id:
            return user_id
        email = frappe.db.get_value("User", user_id, "email")
        return normalize_email(email) or user_id

    def get_employee_record(employee_id):
        if not employee_id:
            return None
        return frappe.db.get_value(
            "Employee",
            employee_id,
            ["user_id", "company_email", "personal_email", "reports_to"],
            as_dict=True,
        )

    def get_employee_by_user(user_id):
        if not user_id:
            return None
        return frappe.db.get_value(
            "Employee",
            {"user_id": user_id},
            ["name", "user_id", "company_email", "personal_email", "reports_to"],
            as_dict=True,
        )

    def get_employee_email(employee_id):
        record = get_employee_record(employee_id)
        if not record:
            return None
        user_email = get_user_email(record.get("user_id"))
        return user_email or normalize_email(record.get("company_email")) or normalize_email(record.get("personal_email"))

    def get_employee_chain_emails(employee_id, max_depth=3):
        emails = []
        current = employee_id
        depth = 0
        while current and depth < max_depth:
            reports_to = frappe.db.get_value("Employee", current, "reports_to")
            if not reports_to:
                break
            manager_email = get_employee_email(reports_to)
            if manager_email:
                emails.append(manager_email)
            current = reports_to
            depth += 1
        return emails

    def get_user_chain_emails(user_id):
        user_id = normalize_email(user_id)
        if not user_id:
            return []
        emp = get_employee_by_user(user_id)
        if not emp:
            return []
        return get_employee_chain_emails(emp.get("name"))

    def get_sales_person_emails(sales_person):
        sales_person = normalize_email(sales_person)
        if not sales_person:
            return []
        if "@" in sales_person:
            return [email for email in [get_user_email(sales_person)] if email]
        employee_id = frappe.db.get_value("Sales Person", sales_person, "employee")
        if not employee_id:
            return []
        emails = []
        employee_email = get_employee_email(employee_id)
        if employee_email:
            emails.append(employee_email)
        emails.extend(get_employee_chain_emails(employee_id))
        return emails

    issue_doc = frappe.get_doc("Issue", issue)
    cc_emails = []

    if issue_doc.working_agent:
        cc_emails.append(get_user_email(issue_doc.working_agent))
        cc_emails.extend(get_user_chain_emails(issue_doc.working_agent))

    if getattr(issue_doc, "employee", None):
        cc_emails.append(get_employee_email(issue_doc.employee))
        cc_emails.extend(get_employee_chain_emails(issue_doc.employee))

    sales_person = issue_doc.sales_person or getattr(issue_doc, "custom_sales_person", None)
    cc_emails.extend(get_sales_person_emails(sales_person))

    assignees = frappe.db.get_all(
        "ToDo",
        filters={"reference_type": "Issue", "reference_name": issue},
        pluck="allocated_to",
    )
    for user_id in assignees:
        cc_emails.append(get_user_email(user_id))
        cc_emails.extend(get_user_chain_emails(user_id))

    # Fetch emails of employees with MD / Managing Director designation to exclude them
    md_employees = frappe.db.get_all(
        "Employee",
        filters={"designation": ["in", ["Director", "MD"]]},
        fields=["company_email", "personal_email", "user_id"],
    )
    excluded_emails = set()
    for emp in md_employees:
        if emp.get("company_email"):
            excluded_emails.add(emp["company_email"].strip().lower())
        if emp.get("personal_email"):
            excluded_emails.add(emp["personal_email"].strip().lower())
        if emp.get("user_id"):
            u_email = get_user_email(emp["user_id"])
            if u_email:
                excluded_emails.add(u_email.strip().lower())


    # De-duplicate, preserve order
    seen = set()
    cleaned = []
    for email in cc_emails:
        email = normalize_email(email)
        if not email:
            continue
        key = email.lower()
        if key in excluded_emails or key in seen:
            continue
        seen.add(key)
        cleaned.append(email)

    return cleaned

@frappe.whitelist()
def get_contact_emails(customer=None):
    """
    Fetch:
    1. Contact emails linked to a customer (if provided)
    2. All active system user emails in the company
    """

    emails = set()

    # 🟢 1. Get Contact emails linked to Customer
    if customer:
        linked_contacts = frappe.db.sql("""
            SELECT c.email_id
            FROM `tabContact` c
            JOIN `tabDynamic Link` dl ON dl.parent = c.name
            WHERE dl.link_doctype = 'Customer'
              AND dl.link_name = %s
              AND c.email_id IS NOT NULL
        """, (customer,), as_dict=True)
        emails.update([c.email_id for c in linked_contacts if c.email_id])

    else:
        # If no customer passed, get all contacts with email
        all_contacts = frappe.get_all("Contact", fields=["email_id"], filters={"email_id": ["!=", ""]})
        emails.update([c.email_id for c in all_contacts if c.email_id])

    # 🟢 2. Get Active System Users (excluding Guest / Administrator)
    system_users = frappe.get_all(
        "User",
        filters={
            "enabled": 1,
            "name": ["not in", ["Administrator", "Guest"]],
            "user_type":"System User",
            "email": ["!=", ""]
        },
        fields=["email"]
    )
    emails.update([u.email for u in system_users if u.email])

    # Convert to sorted list
    return sorted(list(emails))

@frappe.whitelist()
def send_issue_email(recipients=None, cc=None, bcc=None, subject=None, content=None, issue=None, attachments=None, send_me_a_copy=0):
    """Send email from Issue page ensuring file attachments are correctly linked to the Communication."""
    if not issue or not subject or not content or not recipients:
        frappe.throw("Missing required fields")

    # pyrefly: ignore [missing-import]
    from frappe.core.doctype.communication.email import add_attachments

    # normalize attachments: accept list/dict/str; resolve file_url -> File name
    resolved_attachments = []
    try:
        import json
        if isinstance(attachments, str):
            try:
                attachments = json.loads(attachments)
            except Exception:
                # allow comma-separated urls
                if "," in attachments:
                    attachments = [a.strip() for a in attachments.split(",") if a.strip()]
                else:
                    attachments = [attachments]

        if attachments:
            if isinstance(attachments, dict):
                attachments = [attachments]

            if isinstance(attachments, list):
                for att in attachments:
                    file_url = None
                    if isinstance(att, dict):
                        file_url = att.get("file_url") or att.get("file_name") or att.get("name")
                    elif isinstance(att, str):
                        file_url = att

                    if not file_url:
                        continue

                    file_name = frappe.db.get_value("File", {"file_url": file_url}, "name")
                    if file_name:
                        resolved_attachments.append(file_name)
    except Exception:
        frappe.log_error(message=frappe.get_traceback(), title="send_issue_email attachment resolution failed")

    # If user wants a copy, add current user's email to recipients (avoid duplicates)
    try:
        if send_me_a_copy:
            current_user = frappe.session.user
            current_email = frappe.db.get_value("User", current_user, "email") or current_user

            def _to_list(value):
                if not value:
                    return []
                if isinstance(value, (list, tuple)):
                    return [v for v in value if v]
                return [v.strip() for v in str(value).split(",") if v.strip()]

            rec_list = _to_list(recipients)
            rec_set = {r.strip().lower() for r in rec_list if r}
            if current_email and current_email.strip().lower() not in rec_set:
                rec_list.append(current_email)

            recipients = ", ".join(rec_list)
    except Exception:
        frappe.log_error(message=frappe.get_traceback(), title="send_issue_email send_me_a_copy failed")

    comm = frappe.get_doc({
        "doctype": "Communication",
        "subject": subject,
        "content": content,
        "sender": frappe.session.user,
        "recipients": recipients,
        "cc": cc or None,
        "bcc": bcc or None,
        "communication_medium": "Email",
        "sent_or_received": "Sent",
        "reference_doctype": "Issue",
        "reference_name": issue,
        "has_attachment": 1 if resolved_attachments else 0,
        "communication_type": "Communication",
    })
    comm.insert(ignore_permissions=True)

    if resolved_attachments:
        add_attachments(comm.name, resolved_attachments)

    comm.send_email(send_me_a_copy=False)

    return {"message": "Email sent"}


@frappe.whitelist()
def attach_file_to_issue(file_url, issue_name):
    """Link uploaded file to the created Issue document"""
    file_doc_name = frappe.db.get_value("File", {"file_url": file_url}, "name")
    if file_doc_name:
        frappe.db.set_value("File", file_doc_name, {
            "attached_to_doctype": "Issue",
            "attached_to_name": issue_name
        })
        frappe.db.commit()
        return True
    return False

@frappe.whitelist()
def get_customer_filters():
    # Allowed roles
    allowed_roles = ["L1 - Tech Support",
        "Tech Support",
        "L2 - Tech Support",
        "L3 - Tech Support"
    ]

    # Fetch users who are enabled and have at least one of the allowed roles
    working_agent = frappe.db.sql(
        """
        SELECT DISTINCT u.name, u.full_name
        FROM `tabUser` u
        JOIN `tabHas Role` r ON r.parent = u.name
        WHERE u.enabled = 1
          AND r.role IN (%s)
        ORDER BY u.full_name ASC
        """ % (", ".join(["%s"] * len(allowed_roles))),
        tuple(allowed_roles),
        as_dict=True
    )

    return {
        "working_agent": [
            {"value": u.name, "label": u.full_name or u.name}
            for u in working_agent
        ]
    }



@frappe.whitelist()
def search_supplier_ignore_permissions(doctype, txt, searchfield, start, page_len, filters):
    """Search Supplier records bypassing role/doctype permission checks.

    This is required when the logged-in user does not have a Supplier role but
    still needs to pick a supplier inside the Escalate-to-Vendor dialog.
    """
    return frappe.db.sql(
        """
        SELECT name, supplier_name
        FROM `tabSupplier`
        WHERE (
            name LIKE %(txt)s
            OR supplier_name LIKE %(txt)s
        )
        ORDER BY name ASC
        LIMIT %(start)s, %(page_len)s
        """,
        {"txt": f"%{txt}%", "start": int(start), "page_len": int(page_len)},
    )


@frappe.whitelist()
def create_vendor_escalation(doc_data):
    """Create a Vendor Escalation document ignoring user permissions."""
    import json
    if isinstance(doc_data, str):
        doc_data = json.loads(doc_data)

    oem_notes = doc_data.pop("internal_oem_notes", None)
    contacts_data = doc_data.pop("contacts", None)

    name = doc_data.get("name")
    if name and frappe.db.exists("Vendor Escalation", name):
        doc = frappe.get_doc("Vendor Escalation", name)
        try:
            doc.set("contacts", [])
        except Exception:
            pass
        doc.update(doc_data)
    else:
        doc = frappe.new_doc("Vendor Escalation")
        doc.update(doc_data)

    if contacts_data is not None:
        for c in contacts_data:
            try:
                doc.append("contacts", {
                    "contact_person_name": c.get("contact_person_name"),
                    "email_id": c.get("email_id"),
                    "contact_number": c.get("contact_number"),
                    "is_poc": c.get("is_poc") or 0
                })
            except Exception:
                pass

    if name and frappe.db.exists("Vendor Escalation", name):
        doc.save(ignore_permissions=True)
    else:
        doc.insert(ignore_permissions=True, ignore_links=True)

    if oem_notes and oem_notes.strip():
        doc.append("notes", {
            "note": oem_notes.strip(),
            "added_by": frappe.session.user,
            "added_on": frappe.utils.now()
        })
        doc.save(ignore_permissions=True)

    # Update issue status to OEM Escalated
    issue_name = doc_data.get("issue")
    if issue_name:
        issue = frappe.get_doc("Issue", issue_name)
        issue.status = "OEM Escalated"
        issue.save(ignore_permissions=True)


@frappe.whitelist()
def get_supplier_contacts(supplier_name):
    """Fetch contact details for a selected Supplier ignoring user permissions."""
    if not supplier_name:
        return []

    try:
        contacts = frappe.db.sql(
            """
            SELECT 
                c.name, c.first_name, c.last_name, c.email_id, c.mobile_no, c.phone, c.designation
            FROM 
                `tabContact` c
            INNER JOIN 
                `tabDynamic Link` dl ON dl.parent = c.name
            WHERE 
                dl.link_doctype = 'Supplier' AND dl.link_name = %s
            """,
            (supplier_name,),
            as_dict=True
        )
        return contacts
    except Exception:
        return []


@frappe.whitelist()
def add_escalation_note(escalation_name, note_text):
    """Add a note to an existing Vendor Escalation document."""
    if not frappe.db.exists("Vendor Escalation", escalation_name):
        frappe.throw("Vendor Escalation not found")

    doc = frappe.get_doc("Vendor Escalation", escalation_name)
    doc.append("notes", {
        "note": note_text.strip(),
        "added_by": frappe.session.user,
        "added_on": frappe.utils.now()
    })
    doc.save(ignore_permissions=True)
    frappe.db.commit()

    # Return updated notes list
    notes = frappe.get_all(
        "CRM Note",
        filters={"parent": escalation_name, "parenttype": "Vendor Escalation"},
        fields=["note", "added_by", "added_on", "name", "idx"],
        order_by="added_on desc"
    )
    return notes


@frappe.whitelist()
def update_escalation_note(escalation_name, idx, note_text):
    """Edit an escalation note by idx"""
    if not frappe.db.exists("Vendor Escalation", escalation_name):
        frappe.throw("Vendor Escalation not found")

    doc = frappe.get_doc("Vendor Escalation", escalation_name)
    found = False

    for n in doc.notes:
        if n.idx == int(idx):
            n.note = note_text
            found = True
            break

    if not found:
        frappe.throw("Note not found")

    doc.save(ignore_permissions=True)
    frappe.db.commit()

    # Return updated notes list
    notes = frappe.get_all(
        "CRM Note",
        filters={"parent": escalation_name, "parenttype": "Vendor Escalation"},
        fields=["note", "added_by", "added_on", "name", "idx"],
        order_by="added_on desc"
    )
    return notes


@frappe.whitelist()
def delete_escalation_note(escalation_name, idx):
    """Delete an escalation note by idx"""
    if not frappe.db.exists("Vendor Escalation", escalation_name):
        frappe.throw("Vendor Escalation not found")

    doc = frappe.get_doc("Vendor Escalation", escalation_name)
    doc.notes = [n for n in doc.notes if n.idx != int(idx)]

    doc.save(ignore_permissions=True)
    frappe.db.commit()

    # Return updated notes list
    notes = frappe.get_all(
        "CRM Note",
        filters={"parent": escalation_name, "parenttype": "Vendor Escalation"},
        fields=["note", "added_by", "added_on", "name", "idx"],
        order_by="added_on desc"
    )
    return notes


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
    
    # if not frappe.has_permission("Issue", "write", doc=ticket_name):
    # 	frappe.throw("Not permitted to write to this Issue", frappe.PermissionError)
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

    # Enforce authorization: user must have write permission on the Issue
    #frappe.has_permission("Issue", "write", doc=issue_name, throw=True)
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


