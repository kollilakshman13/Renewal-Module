import frappe

# @frappe.whitelist()
# def get_ticket_counts():
#     statuses = ["Open","Created", "Resolved", "Pending", "Closed", "On Hold","OEM Escalated","Client Input Pending","Overdue"] 
#     counts = {}

#     user = frappe.session.user
#     roles = frappe.get_roles(user)

#     tech_support_roles = [
#         "L1 - Tech Support",
#         "Tech Support",
#         "L2 - Tech Support",
#         "L3 - Tech Support"
#     ]

#     filters = {}
#     is_tech_support = any(role in roles for role in tech_support_roles)

#     # Apply filter only if tech support
#     if is_tech_support:
#         filters["working_agent"] = user

#     total = frappe.db.count("Issue", filters)

#     for status in statuses:
#         status_filters = filters.copy()
#         status_filters["status"] = status
#         counts[status] = frappe.db.count("Issue", status_filters)

#     counts["total"] = total
#     counts["is_tech_support"] = is_tech_support
#     counts["current_user"] = user

#     return counts


def get_employee_reportees(session_user):
    employee = frappe.db.get_value("Employee", {"user_id": session_user}, "name")
    if not employee:
        return []
    
    # Fetch direct reportees
    direct_reportees = frappe.db.get_all(
        "Employee",
        filters={"reports_to": employee, "status": "Active"},
        fields=["name", "user_id"]
    )
    
    reportees = [r["user_id"] for r in direct_reportees if r["user_id"]]
    
    # Recursive search to get all levels of reportees
    to_check = [r["name"] for r in direct_reportees]
    checked = set()
    while to_check:
        emp_name = to_check.pop(0)
        if emp_name in checked:
            continue
        checked.add(emp_name)
        sub_emps = frappe.db.get_all(
            "Employee",
            filters={"reports_to": emp_name, "status": "Active"},
            fields=["name", "user_id"]
        )
        for sub in sub_emps:
            if sub["user_id"] and sub["user_id"] not in reportees:
                reportees.append(sub["user_id"])
            if sub["name"] not in checked and sub["name"] not in to_check:
                to_check.append(sub["name"])
                
    return reportees


def get_dashboard_allowed_users(session_user):
    cache_key = f"sd_allowed_users_{session_user}"
    cached = frappe.cache().get_value(cache_key)
    if cached is not None:
        return cached

    session_roles = frappe.get_roles(session_user)
    is_session_manager = "System Manager" in session_roles or session_user == "Administrator"
    
    allowed_users = []
    
    # 1. Custom Team members
    active_teams = frappe.db.sql("""
        SELECT DISTINCT tm.parent 
        FROM `tabTeam Members` tm
        JOIN `tabTeam` t ON t.name = tm.parent
        WHERE tm.user = %s AND t.is_active = 1
    """, (session_user,))
    
    if active_teams:
        team_names = [r[0] for r in active_teams]
        member_rows = frappe.db.sql("""
            SELECT DISTINCT user 
            FROM `tabTeam Members` 
            WHERE parent IN %s AND user IS NOT NULL AND user != ''
        """, (team_names,), as_dict=True)
        allowed_users.extend([r["user"] for r in member_rows])

    # 2. Employee reportees
    reportees = get_employee_reportees(session_user)
    if reportees:
        allowed_users.extend(reportees)
        
    allowed_users = list(set(allowed_users))
    if allowed_users and session_user not in allowed_users:
        allowed_users.append(session_user)
        
    if not allowed_users and is_session_manager:
        allowed_users = []
        
    frappe.cache().set_value(cache_key, allowed_users, expires_in_sec=600)
    return allowed_users


@frappe.whitelist()
def get_dashboard_user_filter_list(doctype, txt, searchfield, start, page_len, filters):
    session_user = frappe.session.user
    session_roles = frappe.get_roles(session_user)
    is_manager = "System Manager" in session_roles or session_user == "Administrator"

    allowed_users = get_dashboard_allowed_users(session_user)
    if is_manager and not allowed_users:
        # Managers can see all active Users
        return frappe.db.sql("""
            SELECT name, full_name 
            FROM `tabUser` 
            WHERE (name LIKE %(txt)s OR full_name LIKE %(txt)s)
              AND enabled = 1
              AND user_type = 'System User'
            ORDER BY full_name ASC
            LIMIT %(start)s, %(page_len)s
        """, {
            "txt": f"%{txt}%",
            "start": int(start),
            "page_len": int(page_len)
        })
    else:
        # Leads, regular members, and managers with teams only see teammates / reportees
        if not allowed_users:
            allowed_users = [session_user]
            
        return frappe.db.sql("""
            SELECT name, full_name 
            FROM `tabUser` 
            WHERE name IN %(allowed_users)s
              AND (name LIKE %(txt)s OR full_name LIKE %(txt)s)
              AND enabled = 1
            ORDER BY full_name ASC
            LIMIT %(start)s, %(page_len)s
        """, {
            "allowed_users": allowed_users,
            "txt": f"%{txt}%",
            "start": int(start),
            "page_len": int(page_len)
        })


@frappe.whitelist()
def get_dashboard_user_permissions():
    session_user = frappe.session.user
    cache_key = f"sd_user_perms_{session_user}"
    cached = frappe.cache().get_value(cache_key)
    if cached is not None:
        return cached

    session_roles = frappe.get_roles(session_user)
    is_manager = "System Manager" in session_roles or session_user == "Administrator"
    
    is_team_lead = False
    
    # Check Team Lead
    active_teams = frappe.db.sql("""
        SELECT DISTINCT tm.parent 
        FROM `tabTeam Members` tm
        JOIN `tabTeam` t ON t.name = tm.parent
        WHERE tm.user = %s AND tm.role_in_team = 'Team Lead' AND t.is_active = 1
    """, (session_user,))
    if active_teams:
        is_team_lead = True
        
    # Check Employee Reports
    if get_employee_reportees(session_user):
        is_team_lead = True
        
    teammates = get_dashboard_allowed_users(session_user)

    perms = {
        "is_manager": is_manager,
        "is_team_lead": is_team_lead,
        "teammates": teammates
    }
    frappe.cache().set_value(cache_key, perms, expires_in_sec=600)
    return perms


def check_and_get_user_filter(user_filter=None):
    session_user = frappe.session.user
    session_roles = frappe.get_roles(session_user)
    is_manager = "System Manager" in session_roles or session_user == "Administrator"

    allowed_users = get_dashboard_allowed_users(session_user)
    
    is_team_lead = False
    active_teams = frappe.db.sql("""
        SELECT DISTINCT tm.parent 
        FROM `tabTeam Members` tm
        JOIN `tabTeam` t ON t.name = tm.parent
        WHERE tm.user = %s AND tm.role_in_team = 'Team Lead' AND t.is_active = 1
    """, (session_user,))
    if active_teams:
        is_team_lead = True
    if get_employee_reportees(session_user):
        is_team_lead = True

    if not is_manager and not allowed_users:
        return session_user

    if user_filter:
        if is_manager and not allowed_users:
            if not frappe.db.exists("User", user_filter):
                frappe.throw("Invalid User")
            return user_filter
        else:
            if user_filter in allowed_users:
                return user_filter
            else:
                frappe.throw("Not authorized to view this user's data")

    if is_manager:
        return None
    elif is_team_lead:
        return None
    else:
        return session_user


def get_user_dashboard_conditions(user=None):
    session_user = frappe.session.user
    allowed_users = get_dashboard_allowed_users(session_user)

    user_cond = ""
    user_val = {}

    if user:
        roles = frappe.get_roles(user)
        is_l1 = "L1 - Tech Support" in roles or "Tech Support" in roles
        is_l2 = "L2 - Tech Support" in roles
        is_l3 = "L3 - Tech Support" in roles
        sales_roles = ["Sales User", "Sales Manager", "Sales Master Manager", "Tech Sales", "Account Manager"]
        is_sales_person = any(role in roles for role in sales_roles)

        conditions = []
        if is_l1:
            conditions.append("(working_agent = %(user)s OR _assign LIKE %(user_assign)s OR owner = %(user)s)")
            user_val["user_assign"] = f'%"{user}"%'
        elif is_l2 or is_l3:
            conditions.append("(_assign LIKE %(user_assign)s OR owner = %(user)s)")
            user_val["user_assign"] = f'%"{user}"%'
        elif is_sales_person:
            conditions.append("(sales_person = %(user)s OR owner = %(user)s)")
        else:
            conditions.append("(working_agent = %(user)s OR _assign LIKE %(user_assign)s OR owner = %(user)s)")
            user_val["user_assign"] = f'%"{user}"%'

        if conditions:
            user_cond = " AND (" + " OR ".join(conditions) + ")"
            user_val["user"] = user

    elif allowed_users:
        member_conditions = []
        for idx, member in enumerate(allowed_users):
            m_key = f"member_{idx}"
            m_assign_key = f"member_assign_{idx}"
            member_conditions.append(f"(working_agent = %({m_key})s OR _assign LIKE %({m_assign_key})s OR owner = %({m_key})s)")
            user_val[m_key] = member
            user_val[m_assign_key] = f'%"{member}"%'

        if member_conditions:
            user_cond = " AND (" + " OR ".join(member_conditions) + ")"

    return user_cond, user_val


@frappe.whitelist()
def get_ticket_counts(user_filter=None):

    statuses = [
        "Open", "Created", "Resolved", "Pending",
        "Closed", "On Hold", "OEM Escalated",
        "Client Input Pending", "Overdue"
    ]

    user = check_and_get_user_filter(user_filter)
    
    session_user = frappe.session.user
    session_roles = frappe.get_roles(session_user)
    is_session_manager = "System Manager" in session_roles or session_user == "Administrator"
    
    active_teams = frappe.db.sql("""
        SELECT DISTINCT tm.parent 
        FROM `tabTeam Members` tm
        JOIN `tabTeam` t ON t.name = tm.parent
        WHERE tm.user = %s AND t.is_active = 1
    """, (session_user,))
    is_team_lead = False
    if active_teams:
        team_names = [r[0] for r in active_teams]
        is_team_lead = bool(frappe.db.sql("""
            SELECT name FROM `tabTeam Members`
            WHERE parent IN %s AND user = %s AND role_in_team = 'Team Lead'
        """, (team_names, session_user)))

    roles = frappe.get_roles(user) if user else []
    is_l1 = "L1 - Tech Support" in roles or "Tech Support" in roles
    is_l2 = "L2 - Tech Support" in roles
    is_l3 = "L3 - Tech Support" in roles
    sales_roles = ["Sales User", "Sales Manager", "Sales Master Manager", "Tech Sales"]
    is_sales_person = any(role in roles for role in sales_roles)

    # Admin / System Manager with no user filter → see everything
    if not user and is_session_manager:
        counts = {}
        for status in statuses:
            counts[status] = frappe.db.count("Issue", {"status": status})
        counts["total"] = frappe.db.count("Issue")
        counts["is_tech_support"] = False
        counts["is_l1"] = False
        counts["is_l2"] = False
        counts["is_l3"] = False
        counts["is_sales_person"] = False
        counts["current_user"] = user
        return counts

    # Otherwise, apply conditions
    user_cond, user_val = get_user_dashboard_conditions(user)

    counts = {}

    # Total counts
    if user_cond:
        total = frappe.db.sql(f"SELECT COUNT(*) FROM `tabIssue` WHERE 1=1 {user_cond}", user_val)[0][0] or 0
    else:
        total = frappe.db.count("Issue")

    # Status counts
    for status in statuses:
        if status == "Created" and user:
            created_conditions = []
            if is_l1:
                # L1: unassigned tickets created by the user OR assigned to the user
                created_conditions.append("((working_agent IS NULL OR working_agent = '') AND owner = %(user)s) OR _assign LIKE %(user_assign)s")
                user_val["user_assign"] = f'%"{user}"%'
            elif is_l2 or is_l3:
                # L2 / L3: tickets assigned to them OR created by them
                created_conditions.append("(_assign LIKE %(user_assign)s OR owner = %(user)s)")
                user_val["user_assign"] = f'%"{user}"%'
            elif is_sales_person:
                # Sales Person: tickets they are salesperson for OR created by them
                created_conditions.append("(sales_person = %(user)s OR owner = %(user)s)")
            else:
                # Fallback condition for specific user
                created_conditions.append("(working_agent = %(user)s OR _assign LIKE %(user_assign)s OR owner = %(user)s)")
                user_val["user_assign"] = f'%"{user}"%'
                
            if created_conditions:
                created_cond = " AND (" + " OR ".join(created_conditions) + ")"
                counts[status] = frappe.db.sql(f"SELECT COUNT(*) FROM `tabIssue` WHERE status = 'Created' {created_cond}", user_val)[0][0] or 0
            else:
                counts[status] = frappe.db.count("Issue", filters={"status": "Created"})
        else:
            if user_cond:
                val = user_val.copy()
                val["status"] = status
                counts[status] = frappe.db.sql(f"SELECT COUNT(*) FROM `tabIssue` WHERE status = %(status)s {user_cond}", val)[0][0] or 0
            else:
                counts[status] = frappe.db.count("Issue", filters={"status": status})

    counts["total"] = total
    counts["is_tech_support"] = is_l1 or is_l2 or is_l3
    counts["is_l1"] = is_l1
    counts["is_l2"] = is_l2
    counts["is_l3"] = is_l3
    counts["is_sales_person"] = is_sales_person
    counts["current_user"] = user

    return counts


from frappe.utils import nowdate
from frappe.utils import today

@frappe.whitelist()
def get_todays_sla_issues(user_filter=None):
    user = check_and_get_user_filter(user_filter)
    
    session_user = frappe.session.user
    session_roles = frappe.get_roles(session_user)
    is_session_manager = "System Manager" in session_roles or session_user == "Administrator"
    
    allowed_users = get_dashboard_allowed_users(session_user)
    
    roles = frappe.get_roles(user) if user else []
    today = nowdate()

    base_filters = [
        ["sla_resolution_by", ">=", f"{today} 00:00:00"],
        ["sla_resolution_by", "<=", f"{today} 23:59:59"],
        ["status", "!=", "Closed"]
    ]

    is_l1 = "L1 - Tech Support" in roles or "Tech Support" in roles
    is_l2 = "L2 - Tech Support" in roles
    is_l3 = "L3 - Tech Support" in roles
    sales_roles = ["Sales User", "Sales Manager", "Sales Master Manager", "Tech Sales"]
    is_sales_person = any(role in roles for role in sales_roles)

    if user:
        or_conds = []
        if is_l1:
            or_conds.append(["working_agent", "=", user])
            or_conds.append(["_assign", "like", f'%"{user}"%'])
            or_conds.append(["owner", "=", user])
        elif is_l2 or is_l3:
            or_conds.append(["_assign", "like", f'%"{user}"%'])
            or_conds.append(["owner", "=", user])
        elif is_sales_person:
            or_conds.append(["sales_person", "=", user])
            or_conds.append(["owner", "=", user])
        else:
            or_conds.append(["working_agent", "=", user])
            or_conds.append(["_assign", "like", f'%"{user}"%'])
            or_conds.append(["owner", "=", user])
        
        if or_conds:
            issues = frappe.get_all(
                "Issue",
                filters=base_filters,
                or_filters=or_conds,
                fields=["*"]
            )
            total_count = len(issues)
            return {"data": issues, "total_count": total_count}

    elif allowed_users:
        # Team Lead / Supervisor: show today's SLA issues for all team members
        or_conds = []
        for member in allowed_users:
            or_conds.append(["working_agent", "=", member])
            or_conds.append(["_assign", "like", f'%"{member}"%'])
            or_conds.append(["owner", "=", member])
            
        if or_conds:
            issues = frappe.get_all(
                "Issue",
                filters=base_filters,
                or_filters=or_conds,
                fields=["*"]
            )
            total_count = len(issues)
            return {"data": issues, "total_count": total_count}

    # Otherwise standard logic (System Manager with no user filter)
    filters = list(base_filters)

    issues = frappe.get_all(
        "Issue",
        filters=filters,
        fields=["*"]
    )
    total_count = frappe.db.count("Issue", filters=filters) or 0
    return {"data": issues, "total_count": total_count}

# @frappe.whitelist()
# def todays_due_tasks(offset=0, limit=5):
#     """
#     Fetch tasks that are supposed to be completed today.
#     Admin sees all tasks; other users see only their tasks.
#     """
#     today = nowdate()
#     user = frappe.session.user
 
#     filters = {
#         "status": "Open",  # Only open tasks
#         "date": today  ,     # Due today
#         "allocated_to": user
#     }
 
#     # Restrict to user if not admin
#     if frappe.session.user != "Administrator":
#         filters["owner"] = frappe.session.user
 
#     tasks = frappe.get_all(
#         "Task",
#         #filters=filters,
#         fields=["*"],
#         order_by="creation asc",
#         start=offset,
#         page_length=limit
#     )
#     total_count = frappe.db.count("Task")#, filters=filters) or 0
#     return {"data":tasks,"total_count":total_count}

@frappe.whitelist()
def todays_due_tasks(offset=0, limit=5, user_filter=None):
    from frappe.utils import nowdate

    today = nowdate()
    user = check_and_get_user_filter(user_filter)

    session_user = frappe.session.user
    session_roles = frappe.get_roles(session_user)
    is_session_manager = "System Manager" in session_roles or session_user == "Administrator"
    
    allowed_users = get_dashboard_allowed_users(session_user)

    # Base filters: Open tasks due today
    filters = {
        "status": "Open",
        "exp_end_date": today
    }

    # Fetch all matching tasks
    tasks = frappe.get_all(
        "Task",
        filters=filters,
        fields=["name", "subject", "status","exp_start_date", "exp_end_date","priority","description"],
        order_by="creation asc",
        page_length=0
    )

    final_tasks = []

    for t in tasks:
        doc = frappe.get_doc("Task", t.name)

        # Admin sees everything
        if not user and is_session_manager:
            final_tasks.append(doc)
            continue

        # Handle missing field safely
        users = getattr(doc, "custom_users", None)

        if not users:
            continue
        assigned = []

        # Case 1 — list of strings
        if isinstance(users, list) and users and isinstance(users[0], str):
            assigned = [u.lower() for u in users]

        # Case 2 — child table list of objects
        elif isinstance(users, list) and hasattr(users[0], "user"):
            assigned = [u.user.lower() for u in users]

        if user:
            if user.lower() in assigned:
                final_tasks.append(doc)
        elif allowed_users:
            if any(mu.lower() in assigned for mu in allowed_users):
                final_tasks.append(doc)

    total_count = len(final_tasks)

    final_tasks = final_tasks[int(offset): int(offset)+int(limit)] 
    # Convert docs to response dict
    result = [
        {
            "name": d.name,
            "subject": d.subject,
            "status": d.status,
            "start_date": d.exp_start_date,
            "due_date": d.exp_end_date,
            "priority": d.priority,
            "description": d.description,
            "custom_users": d.custom_users
        }
        for d in final_tasks
    ]

    return {"data": result, "total_count": total_count}


@frappe.whitelist()
def today_calls(offset=0, limit=5, user_filter=None):
    today = nowdate()
    user = check_and_get_user_filter(user_filter)
    roles = frappe.get_roles(user) if user else []

    offset = int(offset)
    limit = int(limit)
    limit_clause = f"LIMIT {offset}, {limit}"

    user_cond = ""
    query_params = {"today": today}
    
    session_user = frappe.session.user
    allowed_users = get_dashboard_allowed_users(session_user)

    if user:
        user_cond = " AND (cl.owner = %(user)s OR st.sales_person = %(user)s)"
        query_params["user"] = user
    elif allowed_users:
        member_conditions = []
        for idx, member in enumerate(allowed_users):
            m_key = f"member_{idx}"
            member_conditions.append(f"(cl.owner = %({m_key})s OR st.sales_person = %({m_key})s)")
            query_params[m_key] = member
        user_cond = " AND (" + " OR ".join(member_conditions) + ")"

    query = f"""
        SELECT DISTINCT cl.*
        FROM `tabCall List` cl
        LEFT JOIN `tabSales Team` st ON st.parent = cl.name AND st.parentfield = 'sales_team'
        WHERE cl.start_date = %(today)s
        {user_cond}
        ORDER BY cl.start_timing ASC
        {limit_clause}
    """
    call_list = frappe.db.sql(query, query_params, as_dict=True)

    count_query = f"""
        SELECT COUNT(DISTINCT cl.name)
        FROM `tabCall List` cl
        LEFT JOIN `tabSales Team` st ON st.parent = cl.name AND st.parentfield = 'sales_team'
        WHERE cl.start_date = %(today)s
        {user_cond}
    """
    total_count = frappe.db.sql(count_query, query_params)[0][0] or 0

    return {
        "data": call_list,
        "total_count": total_count
    }

from frappe.utils import nowdate

@frappe.whitelist()
def today_appointments(offset=0, limit=5, user_filter=None):
    today = nowdate()
    user = check_and_get_user_filter(user_filter)

    # Ensure integers for SQL LIMIT
    offset = int(offset)
    limit = int(limit)

    limit_clause = f"LIMIT {offset}, {limit}"

    user_cond = ""
    query_params = {"today": today}
    
    session_user = frappe.session.user
    allowed_users = get_dashboard_allowed_users(session_user)

    if user:
        user_cond = " AND mu.user = %(user)s"
        query_params["user"] = user
    elif allowed_users:
        member_conditions = []
        for idx, member in enumerate(allowed_users):
            m_key = f"member_{idx}"
            member_conditions.append(f"mu.user = %({m_key})s")
            query_params[m_key] = member
        user_cond = " AND (" + " OR ".join(member_conditions) + ")"

    query = f"""
        SELECT a.*
        FROM `tabAppointment` a
        LEFT JOIN `tabMultiselect Users` mu
            ON mu.parent = a.name
            AND mu.parentfield = 'custom_participants'
        WHERE
            DATE(a.scheduled_time) = %(today)s
            AND a.status != 'Completed'
            {user_cond}
        ORDER BY a.scheduled_time ASC
        {limit_clause}
    """

    data = frappe.db.sql(query, query_params, as_dict=True)

    # Count total
    count_query = f"""
        SELECT COUNT(*)
        FROM `tabAppointment` a
        LEFT JOIN `tabMultiselect Users` mu
            ON mu.parent = a.name
            AND mu.parentfield = 'custom_participants'
        WHERE
            DATE(a.scheduled_time) = %(today)s
            AND a.status != 'Completed'
            {user_cond}
    """

    total_count = frappe.db.sql(count_query, query_params)[0][0]

    return {
        "data": data,
        "total_count": total_count
    }


@frappe.whitelist()
def overdue_tickets(offset=0, limit=5, user_filter=None):
    from frappe.utils import now_datetime
    today = nowdate()
    # use full datetime, not date
    current_dt = now_datetime()

    # Base filters for overdue tickets
    base_filters = [
        ["status", "=", "Open"],
        ["sla_resolution_by", "<", current_dt]
    ]

    user = check_and_get_user_filter(user_filter)
    
    session_user = frappe.session.user
    session_roles = frappe.get_roles(session_user)
    is_session_manager = "System Manager" in session_roles or session_user == "Administrator"
    
    team_members = get_dashboard_allowed_users(session_user)

    roles = frappe.get_roles(user) if user else []

    is_l1 = "L1 - Tech Support" in roles or "Tech Support" in roles
    is_l2 = "L2 - Tech Support" in roles
    is_l3 = "L3 - Tech Support" in roles
    sales_roles = ["Sales User", "Sales Manager", "Sales Master Manager", "Tech Sales"]
    is_sales_person = any(role in roles for role in sales_roles)

    if user:
        or_conds = []
        if is_l1:
            or_conds.append(["working_agent", "=", user])
            or_conds.append(["_assign", "like", f'%"{user}"%'])
            or_conds.append(["owner", "=", user])
        elif is_l2 or is_l3:
            or_conds.append(["_assign", "like", f'%"{user}"%'])
            or_conds.append(["owner", "=", user])
        elif is_sales_person:
            or_conds.append(["sales_person", "=", user])
            or_conds.append(["owner", "=", user])
        else:
            # Fallback for other users (including managers when specifically selected)
            or_conds.append(["working_agent", "=", user])
            or_conds.append(["_assign", "like", f'%"{user}"%'])
            or_conds.append(["owner", "=", user])
        
        if or_conds:
            issues = frappe.get_all(
                "Issue",
                filters=base_filters,
                or_filters=or_conds,
                fields=["*"],
                order_by="sla_resolution_by asc",
                start=offset,
                page_length=limit
            )
            total_count = len(frappe.get_all(
                "Issue",
                filters=base_filters,
                or_filters=or_conds,
                fields=["name"]
            ))
            return {"data": issues, "total_count": total_count}

    elif team_members:
        # Team Lead overview: show overdue tickets for all team members
        or_conds = []
        for member in team_members:
            or_conds.append(["working_agent", "=", member])
            or_conds.append(["_assign", "like", f'%"{member}"%'])
            or_conds.append(["owner", "=", member])
            
        if or_conds:
            issues = frappe.get_all(
                "Issue",
                filters=base_filters,
                or_filters=or_conds,
                fields=["*"],
                order_by="sla_resolution_by asc",
                start=offset,
                page_length=limit
            )
            total_count = len(frappe.get_all(
                "Issue",
                filters=base_filters,
                or_filters=or_conds,
                fields=["name"]
            ))
            return {"data": issues, "total_count": total_count}

    # Otherwise standard logic
    filters = list(base_filters)

    issues = frappe.get_all(
        "Issue",
        filters=filters,
        fields=["*"],
        order_by="sla_resolution_by asc",
        start=offset,
        page_length=limit
    )
    total_count = frappe.db.count("Issue", filters=filters) or 0
    return {"data": issues, "total_count": total_count}

@frappe.whitelist()
def get_todays_oem_issues(offset=0, limit=5, user_filter=None):
    check_and_get_user_filter(user_filter)
    return {"data": [], "total_count": 0}

@frappe.whitelist()
def get_overview_data(period=None, from_date=None, to_date=None, user_filter=None):
    from frappe.utils import getdate, now_datetime
    import datetime

    # Get date range
    today = getdate()
    if period == 'today':
        start = today
        end = today
    elif period == 'week':
        start = today - datetime.timedelta(days=today.weekday())
        end = start + datetime.timedelta(days=6)
    elif period == 'month':
        start = today.replace(day=1)
        next_month = today.replace(day=28) + datetime.timedelta(days=4)
        end = next_month - datetime.timedelta(days=next_month.day)
    elif period == 'quarter':
        month = today.month
        year = today.year
        if month >= 4:
            quarter = (month - 4) // 3 + 1
            if quarter == 1:
                start = datetime.date(year, 4, 1)
                end = datetime.date(year, 6, 30)
            elif quarter == 2:
                start = datetime.date(year, 7, 1)
                end = datetime.date(year, 9, 30)
            elif quarter == 3:
                start = datetime.date(year, 10, 1)
                end = datetime.date(year, 12, 31)
        else:
            start = datetime.date(year, 1, 1)
            end = datetime.date(year, 3, 31)
    elif period == 'year':
        # Fiscal Year: April 1 to March 31 of next year
        if today.month >= 4:
            start = datetime.date(today.year, 4, 1)
            end = datetime.date(today.year + 1, 3, 31)
        else:
            start = datetime.date(today.year - 1, 4, 1)
            end = datetime.date(today.year, 3, 31)
    elif from_date and to_date:
        start = getdate(from_date)
        end = getdate(to_date)
    else:
        # Default to month
        start = today.replace(day=1)
        next_month = today.replace(day=28) + datetime.timedelta(days=4)
        end = next_month - datetime.timedelta(days=next_month.day)

    user = check_and_get_user_filter(user_filter)
    cache_key = f"sd_ov_{period}_{from_date}_{to_date}_{user_filter}_{user}"
    cached_data = frappe.cache().get_value(cache_key)
    if cached_data:
        cached_data["permissions"] = get_dashboard_user_permissions()
        return cached_data

    user_cond, user_val = get_user_dashboard_conditions(user)
    # Query params
    params = {"start": start, "end": end, "now": now_datetime()}
    params.update(user_val)

    # ═══════════════════════════════════════════════════════════════════════════
    # 1. OVERVIEW TAB & KPIS
    # ═══════════════════════════════════════════════════════════════════════════
    
    # Total Tickets
    total = frappe.db.sql(f"""
        SELECT COUNT(*) FROM `tabIssue` 
        WHERE opening_date BETWEEN %(start)s AND %(end)s {user_cond}
    """, params)[0][0] or 0

    # Resolved Tickets (by actual resolution date in period)
    resolved = frappe.db.sql(f"""
        SELECT COUNT(*) FROM `tabIssue` 
        WHERE COALESCE(custom_resolved_date, DATE(modified)) BETWEEN %(start)s AND %(end)s 
          AND status IN ('Resolved', 'Closed') {user_cond}
    """, params)[0][0] or 0

    # SLA compliance overall (by actual resolution date in period)
    sla_stats = frappe.db.sql(f"""
        SELECT agreement_status, COUNT(*) FROM `tabIssue`
        WHERE COALESCE(custom_resolved_date, DATE(modified)) BETWEEN %(start)s AND %(end)s
          AND agreement_status IN ('Fulfilled', 'Failed') {user_cond}
        GROUP BY agreement_status
    """, params)
    sla_dict = dict(sla_stats)
    fulfilled = sla_dict.get('Fulfilled', 0)
    failed = sla_dict.get('Failed', 0)
    sla_total = fulfilled + failed
    sla_rate = round((fulfilled / sla_total) * 100) if sla_total > 0 else 0

    # Average Resolution Time (by actual resolution date in period)
    avg_res_time = frappe.db.sql(f"""
        SELECT AVG(resolution_time) FROM `tabIssue`
        WHERE COALESCE(custom_resolved_date, DATE(modified)) BETWEEN %(start)s AND %(end)s
          AND status IN ('Resolved', 'Closed')
          AND resolution_time > 0 {user_cond}
    """, params)[0][0]
    avg_res_hours = round(avg_res_time / 3600, 1) if avg_res_time else 0.0

    # CSAT Score (Simulated)
    if sla_total == 0:
        csat = 0
    else:
        csat = round(sla_rate * 0.8 + 20)
        if csat > 100:
            csat = 100

    # Ticket Volume Trend (Daily)
    daily_trend = []
    curr = start
    while curr <= end:
        if period == "year" or period == "quarter":
            lbl = curr.strftime("%b '%y")
        elif period == "week":
            lbl = curr.strftime("%a")
        else:
            lbl = curr.strftime("%d %b")
            
        daily_trend.append({
            "date": curr.strftime("%Y-%m-%d"),
            "day": lbl,
            "total": 0,
            "resolved": 0
        })
        curr += datetime.timedelta(days=1)

    trend_total_query = frappe.db.sql(f"""
        SELECT opening_date, COUNT(*) FROM `tabIssue`
        WHERE opening_date BETWEEN %(start)s AND %(end)s {user_cond}
        GROUP BY opening_date
    """, params)
    
    trend_resolved_query = frappe.db.sql(f"""
        SELECT COALESCE(custom_resolved_date, DATE(modified)) as res_date, COUNT(*) FROM `tabIssue`
        WHERE COALESCE(custom_resolved_date, DATE(modified)) BETWEEN %(start)s AND %(end)s
          AND status IN ('Resolved', 'Closed') {user_cond}
        GROUP BY res_date
    """, params)

    total_map = {str(r[0]): r[1] for r in trend_total_query}
    resolved_map = {str(r[0]): r[1] for r in trend_resolved_query}

    for dt in daily_trend:
        dt["total"] = total_map.get(dt["date"], 0)
        dt["resolved"] = resolved_map.get(dt["date"], 0)

    # Status Donut
    status_query = frappe.db.sql(f"""
        SELECT status, COUNT(*) FROM `tabIssue`
        WHERE opening_date BETWEEN %(start)s AND %(end)s {user_cond}
        GROUP BY status
    """, params)
    status_map = dict(status_query)

    # Categories (top 5 custom_query_type)
    category_query = frappe.db.sql(f"""
        SELECT COALESCE(custom_query_type, 'Other') as category, COUNT(*) as count FROM `tabIssue`
        WHERE opening_date BETWEEN %(start)s AND %(end)s {user_cond}
        GROUP BY category
        ORDER BY count DESC
        LIMIT 5
    """, params, as_dict=True)
    top_categories = [c["category"] for c in category_query]

    # SLA compliance by priority - 1 batched query
    prio_raw = frappe.db.sql(f"""
        SELECT priority, agreement_status, COUNT(*) as count FROM `tabIssue`
        WHERE COALESCE(custom_resolved_date, DATE(modified)) BETWEEN %(start)s AND %(end)s
          AND priority IN ('Low', 'Medium', 'High', 'Critical')
          AND agreement_status IN ('Fulfilled', 'Failed') {user_cond}
        GROUP BY priority, agreement_status
    """, params, as_dict=True)
    prio_map = {}
    for r in prio_raw:
        prio_map.setdefault(r["priority"], {})[r["agreement_status"]] = r["count"]

    sla_by_priority = []
    for prio in ["Low", "Medium", "High", "Critical"]:
        p_dict = prio_map.get(prio, {})
        p_fulfilled = p_dict.get('Fulfilled', 0)
        p_failed = p_dict.get('Failed', 0)
        p_total = p_fulfilled + p_failed
        p_rate = round((p_fulfilled / p_total) * 100) if p_total > 0 else 0
        sla_by_priority.append({
            "priority": prio,
            "rate": p_rate
        })

    # Technician Workload (top 4 working agents)
    tech_query = frappe.db.sql(f"""
        SELECT working_agent, COUNT(*) as count FROM `tabIssue`
        WHERE opening_date BETWEEN %(start)s AND %(end)s
          AND working_agent IS NOT NULL AND working_agent != '' {user_cond}
        GROUP BY working_agent
        ORDER BY count DESC
        LIMIT 4
    """, params, as_dict=True)
    
    tech_workload = []
    top_agent_emails = [t["working_agent"] for t in tech_query if t.get("working_agent")]
    users_raw = frappe.get_all("User", filters={"name": ["in", top_agent_emails]}, fields=["name", "full_name"]) if top_agent_emails else []
    u_map = {u["name"]: u["full_name"] for u in users_raw}
    for t in tech_query:
        email = t["working_agent"]
        full_name = u_map.get(email) or email.split("@")[0].title()
        initials = "".join([part[0].upper() for part in full_name.split(" ") if part])[:2]
        tech_workload.append({
            "name": full_name,
            "email": email,
            "initials": initials,
            "count": t["count"]
        })

    # Heatmap (Weekday x Hour)
    heatmap_raw = frappe.db.sql(f"""
        SELECT WEEKDAY(creation) as wday, HOUR(creation) as hr, COUNT(*) as count FROM `tabIssue`
        WHERE opening_date BETWEEN %(start)s AND %(end)s {user_cond}
        GROUP BY wday, hr
    """, params, as_dict=True)
    
    h_hours = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18]
    heatmap = [[0 for _ in h_hours] for _ in range(7)]
    for h in heatmap_raw:
        wd = h["wday"]
        hr = h["hr"]
        if 0 <= wd < 7 and hr in h_hours:
            hr_idx = h_hours.index(hr)
            heatmap[wd][hr_idx] = h["count"]

    # ═══════════════════════════════════════════════════════════════════════════
    # 2. VOLUME & TRENDS TAB
    # ═══════════════════════════════════════════════════════════════════════════
    
    # Split period into 4 weeks/intervals
    range_days = (end - start).days + 1
    step = max(1, range_days // 4)
    weekly_bar = []
    for i in range(4):
        w_start = start + datetime.timedelta(days=i*step)
        w_end = min(end, w_start + datetime.timedelta(days=step-1)) if i < 3 else end
        w_params = {"w_start": w_start, "w_end": w_end}
        w_params.update(user_val)
        
        if w_start == w_end:
            lbl = w_start.strftime("%d %b '%y")
        elif w_start.month == w_end.month:
            lbl = f"{w_start.strftime('%d')}-{w_end.strftime('%d %b')}"
        else:
            lbl = f"{w_start.strftime('%d %b')}-{w_end.strftime('%d %b')}"
            
        if period == "year":
            lbl = f"{w_start.strftime('%b %y')}-{w_end.strftime('%b %y')}"
        elif period == "quarter":
            lbl = w_start.strftime("%b %y")
            
        w_new = frappe.db.sql(f"""
            SELECT COUNT(*) FROM `tabIssue` 
            WHERE opening_date BETWEEN %(w_start)s AND %(w_end)s {user_cond}
        """, w_params)[0][0] or 0
        w_res = frappe.db.sql(f"""
            SELECT COUNT(*) FROM `tabIssue` 
            WHERE COALESCE(custom_resolved_date, DATE(modified)) BETWEEN %(w_start)s AND %(w_end)s 
              AND status IN ('Resolved', 'Closed') {user_cond}
        """, w_params)[0][0] or 0
        weekly_bar.append({"lbl": lbl, "new": w_new, "res": w_res})

    # Priority distribution for donut - 1 query
    prio_dist_query = frappe.db.sql(f"""
        SELECT priority, COUNT(*) as count FROM `tabIssue`
        WHERE opening_date BETWEEN %(start)s AND %(end)s {user_cond}
        GROUP BY priority
    """, params, as_dict=True)
    prio_dist_map = {r["priority"]: r["count"] for r in prio_dist_query}
    priority_donut = {
        "low": prio_dist_map.get("Low", 0),
        "medium": prio_dist_map.get("Medium", 0),
        "high": prio_dist_map.get("High", 0),
        "critical": prio_dist_map.get("Critical", 0)
    }

    # Dynamic Stack (1 query per interval instead of N categories x N intervals)
    monthly_stack_data = []
    stack_intervals = min(5, range_days) if range_days > 0 else 1
    stack_step = max(1, range_days // stack_intervals)
    
    for i in range(stack_intervals):
        s_start = start + datetime.timedelta(days=i*stack_step)
        s_end = min(end, s_start + datetime.timedelta(days=stack_step-1)) if i < stack_intervals - 1 else end
        
        if s_start > end:
            break
            
        if s_start == s_end:
            s_lbl = s_start.strftime("%d %b '%y")
        elif s_start.month == s_end.month:
            s_lbl = f"{s_start.strftime('%d')}-{s_end.strftime('%d %b')}"
        else:
            s_lbl = f"{s_start.strftime('%d %b')}-{s_end.strftime('%d %b')}"
            
        if period == "year" or period == "quarter":
            s_lbl = f"{s_start.strftime('%b %y')}-{s_end.strftime('%b %y')}" if s_start.month != s_end.month else s_start.strftime('%b %y')
        
        s_params = {"m_start": s_start, "m_end": s_end}
        s_params.update(user_val)
        
        c_raw = frappe.db.sql(f"""
            SELECT COALESCE(custom_query_type, 'Other') as cat, COUNT(*) as c_count
            FROM `tabIssue`
            WHERE opening_date BETWEEN %(m_start)s AND %(m_end)s {user_cond}
            GROUP BY cat
        """, s_params, as_dict=True)
        c_map = {r["cat"]: r["c_count"] for r in c_raw}
        vals = [c_map.get(cat, 0) for cat in top_categories]
        monthly_stack_data.append({"lbl": s_lbl, "vals": vals})
        
    monthly_stack = {
        "categories": top_categories,
        "data": monthly_stack_data
    }

    # ═══════════════════════════════════════════════════════════════════════════
    # 3. SLA COMPLIANCE TAB
    # ═══════════════════════════════════════════════════════════════════════════
    
    # SLA Breach Count
    breaches = frappe.db.sql(f"""
        SELECT COUNT(*) FROM `tabIssue`
        WHERE (
            (status IN ('Resolved', 'Closed') AND COALESCE(custom_resolved_date, DATE(modified)) BETWEEN %(start)s AND %(end)s AND agreement_status = 'Failed')
            OR
            (status NOT IN ('Resolved', 'Closed') AND DATE(sla_resolution_by) BETWEEN %(start)s AND %(end)s AND sla_resolution_by < %(now)s)
        ) {user_cond}
    """, params)[0][0] or 0

    # Avg Breach Duration
    avg_breach_sec = frappe.db.sql(f"""
        SELECT AVG(resolution_time) FROM `tabIssue`
        WHERE COALESCE(custom_resolved_date, DATE(modified)) BETWEEN %(start)s AND %(end)s
          AND agreement_status = 'Failed'
          AND resolution_time > 0 {user_cond}
    """, params)[0][0] or 0
    avg_breach_hours = round(avg_breach_sec / 3600, 1)

    # At-risk
    now_dt = now_datetime()
    tomorrow_dt = now_dt + datetime.timedelta(days=1)
    risk_params = {"now": now_dt, "tomorrow": tomorrow_dt}
    risk_params.update(user_val)
    at_risk = frappe.db.sql(f"""
        SELECT COUNT(*) FROM `tabIssue`
        WHERE status NOT IN ('Resolved', 'Closed')
          AND sla_resolution_by BETWEEN %(now)s AND %(tomorrow)s {user_cond.replace('opening_date', 'creation')}
    """, risk_params)[0][0] or 0

    # SLA Compliance by Category - 1 batched query
    cat_sla_raw = frappe.db.sql(f"""
        SELECT COALESCE(custom_query_type, 'Other') as cat, agreement_status, COUNT(*) as count
        FROM `tabIssue`
        WHERE COALESCE(custom_resolved_date, DATE(modified)) BETWEEN %(start)s AND %(end)s
          AND agreement_status IN ('Fulfilled', 'Failed') {user_cond}
        GROUP BY cat, agreement_status
    """, params, as_dict=True)
    cat_sla_map = {}
    for r in cat_sla_raw:
        cat_sla_map.setdefault(r["cat"], {})[r["agreement_status"]] = r["count"]

    category_sla = []
    for cat in top_categories:
        c_dict = cat_sla_map.get(cat, {})
        f_count = c_dict.get('Fulfilled', 0)
        tot_count = f_count + c_dict.get('Failed', 0)
        c_rate = round((f_count / tot_count) * 100) if tot_count > 0 else 0
        category_sla.append({"category": cat, "rate": c_rate})

    # Weekly breaches trend
    weekly_breach = []
    for i in range(4):
        w_start = start + datetime.timedelta(days=i*step)
        w_end = min(end, w_start + datetime.timedelta(days=step-1)) if i < 3 else end
        w_params = {"w_start": w_start, "w_end": w_end, "now": now_datetime()}
        w_params.update(user_val)
        
        if w_start == w_end:
            lbl = w_start.strftime("%d %b '%y")
        elif w_start.month == w_end.month:
            lbl = f"{w_start.strftime('%d')}-{w_end.strftime('%d %b')}"
        else:
            lbl = f"{w_start.strftime('%d %b')}-{w_end.strftime('%d %b')}"
            
        if period == "year":
            lbl = f"{w_start.strftime('%b %y')}-{w_end.strftime('%b %y')}"
        elif period == "quarter":
            lbl = w_start.strftime("%b %y")
            
        w_breaches = frappe.db.sql(f"""
            SELECT COUNT(*) FROM `tabIssue`
            WHERE (
                (status IN ('Resolved', 'Closed') AND COALESCE(custom_resolved_date, DATE(modified)) BETWEEN %(w_start)s AND %(w_end)s AND agreement_status = 'Failed')
                OR
                (status NOT IN ('Resolved', 'Closed') AND DATE(sla_resolution_by) BETWEEN %(w_start)s AND %(w_end)s AND sla_resolution_by < %(now)s)
            ) {user_cond}
        """, w_params)[0][0] or 0
        weekly_breach.append({"lbl": lbl, "v": w_breaches})

    # Recent SLA Breaches
    breached_tickets_raw = frappe.db.sql(f"""
        SELECT name, customer, custom_query_type, priority, sla_resolution_by, modified, working_agent, status
        FROM `tabIssue`
        WHERE (
            (status IN ('Resolved', 'Closed') AND COALESCE(custom_resolved_date, DATE(modified)) BETWEEN %(start)s AND %(end)s AND agreement_status = 'Failed')
            OR
            (status NOT IN ('Resolved', 'Closed') AND DATE(sla_resolution_by) BETWEEN %(start)s AND %(end)s AND sla_resolution_by < %(now)s)
        ) {user_cond}
        ORDER BY modified DESC
        LIMIT 5
    """, params, as_dict=True)

    breached_agents = [bt["working_agent"] for bt in breached_tickets_raw if bt.get("working_agent")]
    b_users = frappe.get_all("User", filters={"name": ["in", breached_agents]}, fields=["name", "full_name"]) if breached_agents else []
    b_map = {u["name"]: u["full_name"] for u in b_users}

    breached_tickets = []
    for bt in breached_tickets_raw:
        breach_hours_str = ""
        if bt["sla_resolution_by"]:
            end_time = bt["modified"]
            if bt["status"] not in ('Resolved', 'Closed'):
                end_time = now_dt
            diff = (end_time - bt["sla_resolution_by"]).total_seconds()
            breach_hours_str = f"+{round(diff / 3600, 1)}h" if diff > 0 else "0h"
        
        deadline_str = bt["sla_resolution_by"].strftime("%d %b, %I %p") if bt["sla_resolution_by"] else ""
        agent_name = b_map.get(bt["working_agent"]) or (bt["working_agent"].split("@")[0].title() if bt["working_agent"] else "")
            
        breached_tickets.append({
            "name": bt["name"],
            "customer": bt["customer"] or "",
            "category": bt["custom_query_type"] or "Other",
            "priority": bt["priority"] or "Low",
            "deadline": deadline_str,
            "breach_by": breach_hours_str,
            "assigned_to": agent_name,
            "status": bt["status"]
        })

    # ═══════════════════════════════════════════════════════════════════════════
    # 4. TECHNICIAN PERFORMANCE TAB - Batched queries
    # ═══════════════════════════════════════════════════════════════════════════
    
    all_techs = frappe.db.sql(f"""
        SELECT working_agent, COUNT(*) as assigned FROM `tabIssue`
        WHERE opening_date BETWEEN %(start)s AND %(end)s
          AND working_agent IS NOT NULL AND working_agent != '' {user_cond}
        GROUP BY working_agent
    """, params, as_dict=True)
    
    all_agent_emails = [t["working_agent"] for t in all_techs if t.get("working_agent")]
    tech_table = []
    if all_agent_emails:
        t_batch_params = params.copy()
        t_batch_params["agents"] = tuple(all_agent_emails)
        
        t_res_raw = frappe.db.sql(f"""
            SELECT working_agent, COUNT(*) as resolved, 
                   AVG(CASE WHEN resolution_time > 0 THEN resolution_time ELSE NULL END) as avg_sec
            FROM `tabIssue`
            WHERE DATE(modified) BETWEEN %(start)s AND %(end)s
              AND status IN ('Resolved', 'Closed')
              AND working_agent IN %(agents)s
            GROUP BY working_agent
        """, t_batch_params, as_dict=True)
        t_res_map = {r["working_agent"]: r for r in t_res_raw}

        t_sla_raw = frappe.db.sql(f"""
            SELECT working_agent, agreement_status, COUNT(*) as count
            FROM `tabIssue`
            WHERE opening_date BETWEEN %(start)s AND %(end)s
              AND working_agent IN %(agents)s
              AND agreement_status IN ('Fulfilled', 'Failed')
            GROUP BY working_agent, agreement_status
        """, t_batch_params, as_dict=True)
        t_sla_map = {}
        for r in t_sla_raw:
            t_sla_map.setdefault(r["working_agent"], {})[r["agreement_status"]] = r["count"]

        t_users = frappe.get_all("User", filters={"name": ["in", all_agent_emails]}, fields=["name", "full_name"])
        t_u_map = {u["name"]: u["full_name"] for u in t_users}

        for t in all_techs:
            email = t["working_agent"]
            assigned = t["assigned"]
            res_info = t_res_map.get(email, {})
            t_resolved = res_info.get("resolved", 0)
            rate = round((t_resolved / assigned) * 100) if assigned > 0 else 0
            
            t_avg_sec = res_info.get("avg_sec") or 0
            t_avg_time = round(t_avg_sec / 3600, 1)
            
            sla_info = t_sla_map.get(email, {})
            t_fulfilled = sla_info.get('Fulfilled', 0)
            t_sla_total = t_fulfilled + sla_info.get('Failed', 0)
            t_sla_rate = round((t_fulfilled / t_sla_total) * 100) if t_sla_total > 0 else 0
            
            t_csat = round(t_sla_rate * 0.8 + 20)
            if t_csat > 100: t_csat = 100
            t_breaches = sla_info.get('Failed', 0)
            t_score = round(rate * 0.3 + t_sla_rate * 0.4 + t_csat * 0.3)
            
            full_name = t_u_map.get(email) or email.split("@")[0].title()
            initials = "".join([part[0].upper() for part in full_name.split(" ") if part])[:2]
            
            tech_table.append({
                "name": full_name,
                "initials": initials,
                "assigned": assigned,
                "resolved": t_resolved,
                "rate": f"{rate}%",
                "avg_time": f"{t_avg_time}h",
                "sla_rate": f"{t_sla_rate}%",
                "csat": f"{t_csat}%",
                "breaches": t_breaches,
                "score": t_score
            })

    # Tech Daily (Batched query instead of looping)
    tech_daily = []
    tech_labels = []
    top_4_emails = [a["email"] for a in tech_workload[:4] if a.get("email")]
    if top_4_emails:
        td_params = params.copy()
        td_params["agents"] = tuple(top_4_emails)
        
        if range_days == 1:
            hours = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18]
            tech_labels = ["9 AM", "10 AM", "11 AM", "12 PM", "1 PM", "2 PM", "3 PM", "4 PM", "5 PM", "6 PM"]
            td_raw = frappe.db.sql(f"""
                SELECT working_agent, HOUR(modified) as unit, COUNT(*) as cnt
                FROM `tabIssue`
                WHERE DATE(modified) = %(start)s
                  AND status IN ('Resolved', 'Closed')
                  AND working_agent IN %(agents)s
                GROUP BY working_agent, unit
            """, td_params, as_dict=True)
            td_map = {(r["working_agent"], r["unit"]): r["cnt"] for r in td_raw}
            for hr in hours:
                tech_daily.append([td_map.get((em, hr), 0) for em in top_4_emails])
        elif range_days <= 7:
            tech_labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
            td_raw = frappe.db.sql(f"""
                SELECT working_agent, WEEKDAY(modified) as unit, COUNT(*) as cnt
                FROM `tabIssue`
                WHERE DATE(modified) BETWEEN %(start)s AND %(end)s
                  AND status IN ('Resolved', 'Closed')
                  AND working_agent IN %(agents)s
                GROUP BY working_agent, unit
            """, td_params, as_dict=True)
            td_map = {(r["working_agent"], r["unit"]): r["cnt"] for r in td_raw}
            for d_idx in range(7):
                tech_daily.append([td_map.get((em, d_idx), 0) for em in top_4_emails])
        elif range_days <= 35:
            curr = start
            date_list = []
            while curr <= end:
                tech_labels.append(curr.strftime("%d %b") if range_days <= 15 else str(curr.day))
                date_list.append(curr)
                curr += datetime.timedelta(days=1)
            td_raw = frappe.db.sql(f"""
                SELECT working_agent, DATE(modified) as unit, COUNT(*) as cnt
                FROM `tabIssue`
                WHERE DATE(modified) BETWEEN %(start)s AND %(end)s
                  AND status IN ('Resolved', 'Closed')
                  AND working_agent IN %(agents)s
                GROUP BY working_agent, unit
            """, td_params, as_dict=True)
            td_map = {(r["working_agent"], str(r["unit"])): r["cnt"] for r in td_raw}
            for dt_item in date_list:
                tech_daily.append([td_map.get((em, str(dt_item)), 0) for em in top_4_emails])
        else:
            curr = start.replace(day=1)
            months = []
            while curr <= end:
                months.append((curr.year, curr.month))
                curr = curr.replace(year=curr.year + 1, month=1) if curr.month == 12 else curr.replace(month=curr.month + 1)
            td_raw = frappe.db.sql(f"""
                SELECT working_agent, YEAR(modified) as yr, MONTH(modified) as mo, COUNT(*) as cnt
                FROM `tabIssue`
                WHERE DATE(modified) BETWEEN %(start)s AND %(end)s
                  AND status IN ('Resolved', 'Closed')
                  AND working_agent IN %(agents)s
                GROUP BY working_agent, yr, mo
            """, td_params, as_dict=True)
            td_map = {(r["working_agent"], r["yr"], r["mo"]): r["cnt"] for r in td_raw}
            for yr, mo in months:
                tech_labels.append(datetime.date(yr, mo, 1).strftime("%b %y"))
                tech_daily.append([td_map.get((em, yr, mo), 0) for em in top_4_emails])

    # ═══════════════════════════════════════════════════════════════════════════
    # 5. RESOLUTION ANALYTICS TAB
    # ═══════════════════════════════════════════════════════════════════════════
    
    # Longest resolution
    longest_sec = frappe.db.sql(f"""
        SELECT MAX(resolution_time) FROM `tabIssue`
        WHERE COALESCE(custom_resolved_date, DATE(modified)) BETWEEN %(start)s AND %(end)s
          AND status IN ('Resolved', 'Closed') {user_cond}
    """, params)[0][0] or 0
    longest_hours = round(longest_sec / 3600, 1)

    # Median resolution
    all_res_times = [float(x[0]) for x in frappe.db.sql(f"""
        SELECT resolution_time FROM `tabIssue`
        WHERE COALESCE(custom_resolved_date, DATE(modified)) BETWEEN %(start)s AND %(end)s
          AND status IN ('Resolved', 'Closed')
          AND resolution_time > 0 {user_cond}
        ORDER BY resolution_time
    """, params) if x[0]]
    
    if all_res_times:
        mid = len(all_res_times) // 2
        median_sec = all_res_times[mid] if len(all_res_times) % 2 != 0 else (all_res_times[mid-1] + all_res_times[mid]) / 2.0
        median_hours = round(median_sec / 3600, 1)
    else:
        median_hours = 0.0

    # 1st Contact Resolution Rate
    fcr_count = frappe.db.sql(f"""
        SELECT COUNT(*) FROM `tabIssue`
        WHERE COALESCE(custom_resolved_date, DATE(modified)) BETWEEN %(start)s AND %(end)s
          AND status IN ('Resolved', 'Closed')
          AND first_response_time IS NOT NULL AND first_response_time > 0 {user_cond}
    """, params)[0][0] or 0
    fcr_rate = round((fcr_count / resolved) * 100) if resolved > 0 else 0

    # Resolution Time by Category - 1 batched query
    cat_time_raw = frappe.db.sql(f"""
        SELECT COALESCE(custom_query_type, 'Other') as cat, AVG(resolution_time) as avg_sec
        FROM `tabIssue`
        WHERE COALESCE(custom_resolved_date, DATE(modified)) BETWEEN %(start)s AND %(end)s
          AND status IN ('Resolved', 'Closed') {user_cond}
        GROUP BY cat
    """, params, as_dict=True)
    cat_time_map = {r["cat"]: r["avg_sec"] for r in cat_time_raw}
    category_time = [{"category": cat, "avg_hours": round((cat_time_map.get(cat) or 0) / 3600, 1)} for cat in top_categories]

    # Time Distribution - 1 single query with conditional counts
    time_dist_raw = frappe.db.sql(f"""
        SELECT 
            COUNT(CASE WHEN resolution_time <= 7200 THEN 1 END) as less_2h,
            COUNT(CASE WHEN resolution_time > 7200 AND resolution_time <= 28800 THEN 1 END) as between_2_8h,
            COUNT(CASE WHEN resolution_time > 28800 AND resolution_time <= 86400 THEN 1 END) as between_8_24h,
            COUNT(CASE WHEN resolution_time > 86400 THEN 1 END) as more_24h
        FROM `tabIssue`
        WHERE COALESCE(custom_resolved_date, DATE(modified)) BETWEEN %(start)s AND %(end)s
          AND status IN ('Resolved', 'Closed') {user_cond}
    """, params, as_dict=True)[0]
    time_dist = {
        "less_2h": time_dist_raw["less_2h"] or 0,
        "between_2_8h": time_dist_raw["between_2_8h"] or 0,
        "between_8_24h": time_dist_raw["between_8_24h"] or 0,
        "more_24h": time_dist_raw["more_24h"] or 0
    }

    # Channel resolution times
    channel_stats = frappe.db.sql(f"""
        SELECT COALESCE(raised_via_channel, 'Portal') as channel, COUNT(*) as count, AVG(resolution_time) as avg_sec FROM `tabIssue`
        WHERE COALESCE(custom_resolved_date, DATE(modified)) BETWEEN %(start)s AND %(end)s
          AND status IN ('Resolved', 'Closed') {user_cond}
        GROUP BY channel
    """, params, as_dict=True)
    
    channel_time = []
    for cs in channel_stats:
        channel_time.append({
            "channel": cs["channel"],
            "count": cs["count"],
            "avg_hours": round(cs["avg_sec"] / 3600, 1) if cs["avg_sec"] else 0.0
        })

    # Return unified payload with embedded fresh permissions
    res = {
        "permissions": get_dashboard_user_permissions(),
        "kpis": {
            "total": total,
            "resolved": resolved,
            "sla": sla_rate,
            "avgres": f"{avg_res_hours}h",
            "csat": csat
        },
        "trend": daily_trend,
        "status": status_map,
        "categories": category_query,
        "sla_by_priority": sla_by_priority,
        "tech_workload": tech_workload,
        "heatmap": heatmap,
        
        # Remaining Tab Data
        "volume": {
            "weekly_bar": weekly_bar,
            "priority_donut": priority_donut,
            "monthly_stack": monthly_stack
        },
        "sla": {
            "kpis": {
                "rate": sla_rate,
                "breaches": breaches,
                "avg_duration": avg_breach_hours,
                "at_risk": at_risk
            },
            "category_sla": category_sla,
            "weekly_breach": weekly_breach,
            "breached_tickets": breached_tickets
        },
        "tech": {
            "table": tech_table,
            "daily_bar": tech_daily,
            "tech_workload": tech_workload,
            "labels": tech_labels
        },
        "resolution": {
            "kpis": {
                "avg": avg_res_hours,
                "median": median_hours,
                "longest": longest_hours,
                "first_contact": fcr_rate
            },
            "category_time": category_time,
            "time_dist": time_dist,
            "channel_time": channel_time
        }
    }
    frappe.cache().set_value(cache_key, res, expires_in_sec=180)
    return res

@frappe.whitelist()
def get_overview_kpis(period=None, from_date=None, to_date=None, user_filter=None):
    res = get_overview_data(period=period, from_date=from_date, to_date=to_date, user_filter=user_filter)
    return res["kpis"]


@frappe.whitelist()
def get_user_today_kpis(user_filter=None):
    from frappe.utils import nowdate, now_datetime
    import datetime
    
    today_str = nowdate()
    now_dt = now_datetime()
    
    user = check_and_get_user_filter(user_filter)
    roles = frappe.get_roles(user) if user else []
    
    is_l1 = "L1 - Tech Support" in roles or "Tech Support" in roles
    is_l2 = "L2 - Tech Support" in roles
    is_l3 = "L3 - Tech Support" in roles
    sales_roles = ["Sales User", "Sales Manager", "Sales Master Manager", "Tech Sales", "Account Manager"]
    is_sales_person = any(role in roles for role in sales_roles)
    
    is_user_manager = not user or "System Manager" in roles or user == "Administrator"
    
    user_cond, user_val = get_user_dashboard_conditions(user)

    params = {"today": today_str, "now": now_dt}
    params.update(user_val)
    
    # 1. Open Tickets (currently open, status not in Resolved, Closed, OEM Escalated)
    open_count = frappe.db.sql(f"""
        SELECT COUNT(*) FROM `tabIssue`
        WHERE status NOT IN ('Resolved', 'Closed', 'OEM Escalated') {user_cond}
    """, params)[0][0] or 0
    
    # 2. Closed Tickets (status Closed or Resolved, closed/resolved today)
    closed_count = frappe.db.sql(f"""
        SELECT COUNT(*) FROM `tabIssue`
        WHERE status IN ('Closed', 'Resolved')
          AND DATE(modified) = %(today)s {user_cond}
    """, params)[0][0] or 0
    
    # 3. SLA Breached Tickets (unresolved tickets past their SLA resolution deadline)
    sla_breached_count = frappe.db.sql(f"""
        SELECT COUNT(*) FROM `tabIssue`
        WHERE status NOT IN ('Resolved', 'Closed')
          AND (agreement_status = 'Failed' OR sla_resolution_by < %(now)s) {user_cond}
    """, params)[0][0] or 0
    
    # 4. OEM Escalated Tickets (currently OEM Escalated status)
    oem_escalated_count = frappe.db.sql(f"""
        SELECT COUNT(*) FROM `tabIssue`
        WHERE status = 'OEM Escalated' {user_cond}
    """, params)[0][0] or 0
    
    # 5. Created Today
    created_count = frappe.db.sql(f"""
        SELECT COUNT(*) FROM `tabIssue`
        WHERE opening_date = %(today)s {user_cond}
    """, params)[0][0] or 0
    
    # 6. Resolved Today
    resolved_count = frappe.db.sql(f"""
        SELECT COUNT(*) FROM `tabIssue`
        WHERE status IN ('Resolved', 'Closed')
          AND DATE(modified) = %(today)s {user_cond}
    """, params)[0][0] or 0
    
    # 7. Overdue Tickets (status open and resolution deadline in past)
    overdue_count = frappe.db.sql(f"""
        SELECT COUNT(*) FROM `tabIssue`
        WHERE status NOT IN ('Resolved', 'Closed')
          AND sla_resolution_by < %(now)s {user_cond.replace('opening_date', 'creation')}
    """, params)[0][0] or 0

    # Client Pending
    client_pending_count = frappe.db.sql(f"""
        SELECT COUNT(*) FROM `tabIssue`
        WHERE status IN ('Client Input Pending', 'Pending') {user_cond}
    """, params)[0][0] or 0
    
    # Critical Open
    critical_open_count = frappe.db.sql(f"""
        SELECT COUNT(*) FROM `tabIssue`
        WHERE status NOT IN ('Resolved', 'Closed')
          AND priority IN ('Critical', 'High') {user_cond}
    """, params)[0][0] or 0
    
    # SLA Due Today
    sla_due_today_count = frappe.db.sql(f"""
        SELECT COUNT(*) FROM `tabIssue`
        WHERE status NOT IN ('Resolved', 'Closed')
          AND DATE(sla_resolution_by) = %(today)s {user_cond}
    """, params)[0][0] or 0

    # 8. Tasks Today
    tasks_count = todays_due_tasks(offset=0, limit=1, user_filter=user_filter)["total_count"]
    
    # 9. Calls Today
    calls_count = today_calls(offset=0, limit=1, user_filter=user_filter)["total_count"]
    
    # 10. Appointments Today
    appointments_count = today_appointments(offset=0, limit=1, user_filter=user_filter)["total_count"]

    return {
        "open": open_count,
        "closed": closed_count,
        "sla_breached": sla_breached_count,
        "oem_escalated": oem_escalated_count,
        "created": created_count,
        "resolved": resolved_count,
        "overdue": overdue_count,
        "client_pending": client_pending_count,
        "critical_open": critical_open_count,
        "sla_due_today": sla_due_today_count,
        "tasks": tasks_count,
        "calls": calls_count,
        "appointments": appointments_count,
        "user_info": {
            "is_l1": is_l1,
            "is_l2": is_l2,
            "is_l3": is_l3,
            "is_sales_person": is_sales_person,
            "is_manager": is_user_manager,
            "user": user
        }
    }


@frappe.whitelist()
def get_user_today_kpi_list(user_filter=None, kpi_type=None, offset=0, limit=10):
    from frappe.utils import nowdate, now_datetime
    import json
    
    offset = int(offset or 0)
    limit = int(limit or 10)
    
    today_str = nowdate()
    now_dt = now_datetime()
    
    user = check_and_get_user_filter(user_filter)
    roles = frappe.get_roles(user) if user else []
    
    is_l1 = "L1 - Tech Support" in roles or "Tech Support" in roles
    is_l2 = "L2 - Tech Support" in roles
    is_l3 = "L3 - Tech Support" in roles
    sales_roles = ["Sales User", "Sales Manager", "Sales Master Manager", "Tech Sales", "Account Manager"]
    is_sales_person = any(role in roles for role in sales_roles)
    
    is_user_manager = not user or "System Manager" in roles or user == "Administrator"
    
    # Fetch Tasks, Calls, and Appointments separately
    if kpi_type == "tasks":
        res = todays_due_tasks(offset=offset, limit=limit, user_filter=user_filter)
        tasks_data = []
        for t in res.get("data", []):
            users = t.get("custom_users") or []
            user_list = []
            if isinstance(users, list):
                for u in users:
                    if isinstance(u, dict):
                        user_list.append(u.get("user") or u.get("name") or "")
                    elif isinstance(u, str):
                        user_list.append(u)
                    elif hasattr(u, "user"):
                        user_list.append(u.user)
                    else:
                        user_list.append(str(u))
            agent = ", ".join(filter(None, user_list))

            tasks_data.append({
                "doctype": "Task",
                "name": t.get("name"),
                "title": t.get("subject"),
                "customer": "",
                "assigned_users": user_list,
                "agent": agent,
                "query_type": "",
                "sla": "",
                "status": t.get("status"),
                "priority": t.get("priority") or "",
                "date": str(t.get("due_date") or t.get("exp_end_date") or "")
            })
        return tasks_data

    elif kpi_type == "calls":
        res = today_calls(offset=offset, limit=limit, user_filter=user_filter)
        calls_data = []
        for c in res.get("data", []):
            start_date = str(c.get("start_date") or "")
            start_timing = str(c.get("start_timing") or "")
            date_display = f"{start_date} {start_timing}".strip() if start_date else ""
            calls_data.append({
                "doctype": "Call List",
                "name": c.get("name"),
                "title": c.get("subject") or c.get("name1") or "",
                "customer": c.get("name1") or "",
                "owner": c.get("owner") or "",
                "query_type": "",
                "sla": "",
                "status": c.get("status"),
                "priority": "",
                "date": date_display
            })
        return calls_data

    elif kpi_type == "appointments":
        res = today_appointments(offset=offset, limit=limit, user_filter=user_filter)
        appts_data = []
        for a in res.get("data", []):
            appt_name = a.get("name")
            # Fetch participants from child table
            participants = []
            try:
                part_rows = frappe.db.get_all(
                    "Multiselect Users",
                    filters={"parent": appt_name, "parentfield": "custom_participants"},
                    fields=["user"],
                    order_by="idx asc"
                )
                participants = [p.user for p in part_rows if p.user]
            except Exception:
                participants = []

            scheduled_time = a.get("scheduled_time")
            appts_data.append({
                "doctype": "Appointment",
                "name": appt_name,
                "title": a.get("customer_name") or a.get("customer_details") or "Appointment",
                "customer": a.get("customer_name") or "",
                "owner": a.get("owner") or "",
                "query_type": "",
                "sla": "",
                "status": a.get("status"),
                "priority": "",
                "date": str(scheduled_time) if scheduled_time else "",
                "participants": participants
            })
        return appts_data

    user_cond, user_val = get_user_dashboard_conditions(user)

    params = {"today": today_str, "now": now_dt}
    params.update(user_val)

    kpi_cond = ""
    if kpi_type == "open":
        kpi_cond = "status NOT IN ('Resolved', 'Closed', 'OEM Escalated')"
    elif kpi_type == "closed":
        kpi_cond = "status IN ('Closed', 'Resolved') AND DATE(modified) = %(today)s"
    elif kpi_type == "sla_breached":
        kpi_cond = "status NOT IN ('Resolved', 'Closed') AND (agreement_status = 'Failed' OR sla_resolution_by < %(now)s)"
    elif kpi_type == "oem_escalated":
        kpi_cond = "status = 'OEM Escalated'"
    elif kpi_type == "created":
        kpi_cond = "opening_date = %(today)s"
    elif kpi_type == "resolved":
        kpi_cond = "status IN ('Resolved', 'Closed') AND DATE(modified) = %(today)s"
    elif kpi_type == "overdue":
        kpi_cond = "status NOT IN ('Resolved', 'Closed') AND sla_resolution_by < %(now)s"
    elif kpi_type == "client_pending":
        kpi_cond = "status IN ('Client Input Pending', 'Pending')"
    elif kpi_type == "critical_open":
        kpi_cond = "status NOT IN ('Resolved', 'Closed') AND priority IN ('Critical', 'High')"
    elif kpi_type == "sla_due_today":
        kpi_cond = "status NOT IN ('Resolved', 'Closed') AND DATE(sla_resolution_by) = %(today)s"
    else:
        kpi_cond = "status NOT IN ('Resolved', 'Closed')"

    query = f"""
        SELECT name, subject, status, priority, customer, customer_name, working_agent, _assign, custom_query_type, agreement_status, sla_resolution_by
        FROM `tabIssue`
        WHERE {kpi_cond} {user_cond}
        ORDER BY creation DESC
        LIMIT {offset}, {limit}
    """
    rows = frappe.db.sql(query, params, as_dict=True)
    
    tickets_data = []
    for r in rows:
        agent = r.working_agent or ""
        if not agent and r._assign:
            try:
                assigned_list = json.loads(r._assign)
                if isinstance(assigned_list, list):
                    agent = ", ".join(assigned_list)
                else:
                    agent = str(r._assign)
            except Exception:
                agent = str(r._assign).replace("[", "").replace("]", "").replace('"', "")

        tickets_data.append({
            "doctype": "Issue",
            "name": r.name,
            "title": r.subject,
            "customer": r.customer_name or r.customer or "",
            "agent": agent,
            "working_agent": r.working_agent or "",
            "query_type": r.custom_query_type or "",
            "sla": r.agreement_status or "",
            "sla_resolution_by": str(r.sla_resolution_by) if r.sla_resolution_by else "",
            "status": r.status,
            "priority": r.priority or ""
        })
    return tickets_data











