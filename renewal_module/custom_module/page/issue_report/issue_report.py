import datetime
import frappe
from frappe import _
from frappe.utils import getdate, nowdate
from renewal_module.permissions import issue_permission_query, get_all_child_users


def get_role_context(user):
    """
    Determine the current user's role scope for the Issue Report.
    Returns a dict with:
      - role:         'admin' | 'team_lead' | 'agent'
      - label:        Human-readable scope label
      - user_name:    Display name of the current user
      - team_members: List of dicts {email, name} visible to this user
    """
    user_roles = frappe.get_roles(user)
    user_name = frappe.db.get_value("User", user, "full_name") or user
    employee = frappe.db.get_value("Employee", {"user_id": user}, "name")
    sp_name = frappe.db.get_value("Sales Person", {"employee": employee}, "name") if employee else ""
    is_technical_user = any(r in user_roles for r in ['L1 - Tech Support', 'L2 - Tech Support', 'L3 - Tech Support', 'Tech Support', 'Technical User'])
    
    # In this system, tabIssue.sales_person stores the email, so we must use the email as the sp_name
    user_sp_name = user if sp_name else ""
    
    base_context = {
        "user_email": user,
        "user_sp_name": user_sp_name,
        "is_technical_user": is_technical_user
    }

    # ── Admin roles ────────────────────────────────────────────────────────
    if any(r in user_roles for r in ["System Manager", "Arya - Accounts Manager", "Renewal Manager"]):
        base_context.update({
            "role": "admin",
            "label": "All Tickets (Admin View)",
            "user_name": user_name,
            "team_members": []  # frontend will show "All agents"
        })
        return base_context

    # ── Resolve child users (always includes the user themselves) ─────────
    child_users = get_all_child_users(user)

    # ── Team Lead: has subordinates beyond themselves ─────────────────────
    if len(child_users) > 1:
        members = []
        for u in child_users:
            name = frappe.db.get_value("User", u, "full_name") or u.split("@")[0].title()
            members.append({"email": u, "name": name})
        members.sort(key=lambda x: x["name"])
        base_context.update({
            "role": "team_lead",
            "label": f"My Team ({len(members)} members)",
            "user_name": user_name,
            "team_members": members
        })
        return base_context

    # ── Normal Agent ──────────────────────────────────────────────────────
    base_context.update({
        "role": "agent",
        "label": "My Tickets Only",
        "user_name": user_name,
        "team_members": [{"email": user, "name": user_name}]
    })
    return base_context

@frappe.whitelist()
def get_report_data(from_date=None, to_date=None, status=None, priority=None, category=None, assigned_to=None, salesperson=None, period=None):
    current_user = frappe.session.user
    
    # 1. Resolve date range from period or inputs
    today = getdate(nowdate())
    
    if period == 'Today':
        from_date = today
        to_date = today
    elif period == 'This Week':
        from_date = today - datetime.timedelta(days=today.weekday())
        to_date = from_date + datetime.timedelta(days=6)
    elif period == 'This Month':
        from_date = today.replace(day=1)
        next_month = today.replace(day=28) + datetime.timedelta(days=4)
        to_date = next_month - datetime.timedelta(days=next_month.day)
    elif period == 'Quarter':
        quarter = (today.month - 1) // 3 + 1
        from_date = datetime.date(today.year, 3 * quarter - 2, 1)
        if quarter == 4:
            to_date = datetime.date(today.year, 12, 31)
        else:
            to_date = datetime.date(today.year, 3 * quarter + 1, 1) - datetime.timedelta(days=1)
    else:
        # Default date inputs
        if from_date:
            from_date = getdate(from_date)
        else:
            from_date = today.replace(day=1) # start of month
            
        if to_date:
            to_date = getdate(to_date)
        else:
            next_month = today.replace(day=28) + datetime.timedelta(days=4)
            to_date = next_month - datetime.timedelta(days=next_month.day) # end of month

    # 2. Build where conditions and params
    conditions = ["`tabIssue`.opening_date BETWEEN %(from_date)s AND %(to_date)s"]
    params = {
        "from_date": from_date,
        "to_date": to_date
    }
    
    # Apply role-based and user permissions
    perm_query = issue_permission_query(current_user)
    if perm_query:
        conditions.append(perm_query)
        
    # Additional filters
    if status and status != 'All Statuses' and status != 'All':
        conditions.append("`tabIssue`.status = %(status)s")
        params["status"] = status
        
    if priority and priority != 'All Priorities' and priority != 'All':
        conditions.append("`tabIssue`.priority = %(priority)s")
        params["priority"] = priority
        
    if category and category != 'All Categories' and category != 'All':
        conditions.append("`tabIssue`.issue_type = %(category)s")
        params["category"] = category
        
    user_roles = frappe.get_roles(current_user)
    is_admin = any(role in user_roles for role in ["System Manager", "Arya - Accounts Manager", "Renewal Manager"])

    if assigned_to == 'Me':
        if is_admin:
            assigned_to = 'All Agents'
        else:
            is_tech = any(r in user_roles for r in ['L1 - Tech Support', 'L2 - Tech Support', 'L3 - Tech Support', 'Tech Support', 'Technical User'])
            if is_tech:
                assigned_to = current_user
            else:
                assigned_to = 'All Agents'
        
    if salesperson == 'Me':
        if is_admin:
            salesperson = 'All Salespersons'
        else:
            employee = frappe.db.get_value("Employee", {"user_id": current_user}, "name")
            sp_name = frappe.db.get_value("Sales Person", {"employee": employee}, "name") if employee else ""
            if sp_name:
                # tabIssue.sales_person stores the email, so use current_user
                salesperson = current_user
            else:
                salesperson = 'All Salespersons'

    if assigned_to and assigned_to != 'All Agents' and assigned_to != 'All':
        conditions.append("`tabIssue`.working_agent = %(assigned_to)s")
        params["assigned_to"] = assigned_to
        
    if salesperson and salesperson != 'All Salespersons' and salesperson != 'All':
        conditions.append("`tabIssue`.sales_person = %(salesperson)s")
        params["salesperson"] = salesperson

    where_clause = " AND ".join(conditions)
    
    # 3. Query all issues in the range matching permissions and filters
    # We fetch relevant fields safely.
    query = f"""
        SELECT 
            `tabIssue`.name,
            `tabIssue`.customer,
            `tabIssue`.customer_name,
            `tabIssue`.company,
            `tabIssue`.issue_type,
            `tabIssue`.priority,
            `tabIssue`.status,
            `tabIssue`.working_agent,
            `tabIssue`.opening_date,
            `tabIssue`.opening_time,
            `tabIssue`.custom_resolved_date,
            `tabIssue`.resolution_time,
            `tabIssue`.agreement_status,
            `tabIssue`.raised_via_channel,
            `tabIssue`.creation
        FROM 
            `tabIssue`
        WHERE 
            {where_clause}
        ORDER BY 
            `tabIssue`.creation DESC
    """
    
    issues = frappe.db.sql(query, params, as_dict=True)
    
    # 4. Fetch list of all issue types, agents, statuses, priorities for filter dropdowns
    categories = frappe.db.get_all("Issue Type", pluck="name")

    # ── Role context ───────────────────────────────────────────────────────
    # Resolved early so we can scope the agents dropdown below.
    role_context = get_role_context(current_user)
    
    # Also fetch all customers associated with the filtered issues to get their details
    customer_ids = list(set([i.customer for i in issues if i.customer]))
    customer_details = {}
    if customer_ids:
        placeholders = ", ".join(["%s"] * len(customer_ids))
        cust_query = f"""
            SELECT name, customer_name, customer_type, represents_company FROM `tabCustomer` 
            WHERE name IN ({placeholders})
        """
        cust_list = frappe.db.sql(cust_query, tuple(customer_ids), as_dict=True)
        for c in cust_list:
            customer_details[c['name']] = {
                "name": c['customer_name'] or c['name'],
                "type": c['customer_type'] or "",
                "company": c['represents_company'] or ""
            }

    # Format the tickets list for the frontend
    formatted_tickets = []
    for i in issues:
        cust_info = customer_details.get(i.customer, {
            "name": i.customer_name or i.customer or "Guest",
            "type": "",
            "company": ""
        })
        
        av = "".join([part[0].upper() for part in cust_info['name'].split(" ") if part])[:2]
        if not av:
            av = "G"
            
        colors = ['#2f4de0', '#7c3aed', '#0b8c78', '#b87800', '#c42b2b', '#0e6fba', '#5b21b6', '#065f46', '#92400e', '#1e3a5f']
        col_idx = hash(cust_info['name']) % len(colors)
        col = colors[col_idx]
        
        customer_obj = {
            "nm": cust_info['name'],
            "co": i.company or cust_info.get('company') or "",
            "av": av,
            "col": col,
            "type": cust_info.get('type') or "Company"
        }
        
        prio_map = {
            "Critical": {"l": "🚨 Critical", "cls": "b-dg", "h": 2},
            "High": {"l": "🔴 High", "cls": "b-dg", "h": 4},
            "Medium": {"l": "🟡 Medium", "cls": "b-wn", "h": 8},
            "Low": {"l": "🟢 Low", "cls": "b-ok", "h": 24}
        }
        priority_obj = prio_map.get(i.priority, {"l": i.priority or "Low", "cls": "b-ok", "h": 24})
        
        rh = 0
        if i.resolution_time:
            rh = round(float(i.resolution_time) / 3600.0, 1)
        elif i.custom_resolved_date and i.opening_date:
            try:
                res_dt = getdate(i.custom_resolved_date)
                op_dt = getdate(i.opening_date)
                rh = round(float((res_dt - op_dt).total_seconds()) / 3600.0, 1)
            except Exception:
                pass
        
        sla_met = None
        if i.status in ['Resolved', 'Closed']:
            sla_met = (i.agreement_status == 'Fulfilled')
            
        formatted_tickets.append({
            "id": i.name,
            "c": customer_obj,
            "p": priority_obj,
            "cat": i.issue_type or "General",
            "st": i.status,
            "a": i.working_agent or "Unassigned",
            "created": str(i.opening_date or getdate(i.creation)),
            "resolved": str(i.custom_resolved_date) if i.custom_resolved_date else None,
            "rh": rh if i.status in ['Resolved', 'Closed'] else None,
            "slaMet": sla_met,
            "slaTarget": priority_obj['h'],
            "channel": i.raised_via_channel or "Customer Portal"
        })

    # ── Scope the Agents dropdown by role ────────────────────────────────
    # Admin  → all distinct working_agents in the system
    # Team Lead → only team members that appear in the filtered issues
    # Agent  → only themselves
    agents_list = []

    if role_context["role"] in ["admin", "team_lead"]:
        tech_agents_sql = """
            SELECT DISTINCT `tabUser`.name as email, `tabUser`.full_name
            FROM `tabUser`
            JOIN `tabHas Role` ON `tabUser`.name = `tabHas Role`.parent
            WHERE `tabHas Role`.role IN ('L1 - Tech Support', 'L2 - Tech Support', 'L3 - Tech Support', 'Tech Support')
              AND `tabUser`.enabled = 1
        """
        db_agents = frappe.db.sql(tech_agents_sql, as_dict=True)
        agent_emails = set()
        for a in db_agents:
            email = a["email"]
            full_name = a["full_name"] or email.split("@")[0].title()
            agents_list.append({"email": email, "name": full_name})
            agent_emails.add(email)
            
        if role_context["role"] == "team_lead" and current_user not in agent_emails:
            agents_list.append({"email": current_user, "name": role_context["user_name"]})

    else:  # agent
        agents_list = [{"email": current_user, "name": role_context["user_name"]}]

    agents_list.sort(key=lambda x: x["name"])

    # ── Scope the Salespersons dropdown by permissions ─────────
    salespersons_list = []
    
    sp_conds = ["`tabIssue`.sales_person IS NOT NULL", "`tabIssue`.sales_person != ''"]
    is_technical_user = role_context.get("is_technical_user", False)
    if role_context["role"] not in ["admin"] and not is_technical_user:
        if perm_query:
            sp_conds.append(perm_query)
            
    sp_where = " AND ".join(sp_conds)
    sp_sql = f"SELECT DISTINCT sales_person FROM `tabIssue` WHERE {sp_where}"
    salespersons_list = [sp["sales_person"] for sp in frappe.db.sql(sp_sql, as_dict=True)]
    
    user_sp_name = role_context.get("user_sp_name")
    if user_sp_name and user_sp_name not in salespersons_list:
        salespersons_list.append(user_sp_name)
        
    if role_context.get("role") == "team_lead":
        for member in role_context.get("team_members", []):
            if member["email"] not in salespersons_list:
                salespersons_list.append(member["email"])
                
    # Restrict dropdown list for salesperson-related user
    employee = frappe.db.get_value("Employee", {"user_id": current_user}, "name")
    sp_record_name = frappe.db.get_value("Sales Person", {"employee": employee}, "name") if employee else ""
    if sp_record_name and role_context["role"] not in ["admin"]:
        user_sp = frappe.db.get_value("Sales Person", sp_record_name, ["lft", "rgt"], as_dict=True)
        if user_sp:
            descendants = frappe.db.get_all(
                "Sales Person",
                filters={
                    "lft": (">=", user_sp["lft"]),
                    "rgt": ("<=", user_sp["rgt"])
                },
                pluck="employee"
            )
            allowed_emails = []
            if descendants:
                allowed_emails = frappe.db.get_all(
                    "Employee",
                    filters={"name": ("in", descendants)},
                    pluck="user_id"
                )
                allowed_emails = [email for email in allowed_emails if email]
            salespersons_list = [email for email in salespersons_list if email in allowed_emails]
            
    salespersons_list.sort()

    # 5. Aggregate summary stats
    total_count = len(formatted_tickets)
    resolved_count = sum(1 for t in formatted_tickets if t['st'] in ['Resolved', 'Closed'])
    open_count = sum(1 for t in formatted_tickets if t['st'] in ['Created', 'Open', 'Assigned'])
    in_progress_count = sum(1 for t in formatted_tickets if t['st'] in ['OEM Escalated', 'Client Input Pending'])
    
    sla_breaches = sum(1 for t in formatted_tickets if t['slaMet'] is False)
    
    sla_resolved_total = sum(1 for t in formatted_tickets if t['slaMet'] is not None)
    sla_met_count = sum(1 for t in formatted_tickets if t['slaMet'] is True)
    sla_compliance_rate = round((sla_met_count / sla_resolved_total * 100), 1) if sla_resolved_total > 0 else 100.0
    
    breached_tickets_rh = [t['rh'] for t in formatted_tickets if t['slaMet'] is False and t['rh'] is not None]
    avg_breach_duration = round(sum(breached_tickets_rh) / len(breached_tickets_rh), 1) if breached_tickets_rh else 0.0
    
    at_risk_count = sum(1 for t in formatted_tickets if t['st'] not in ['Resolved', 'Closed'] and t['p']['l'] in ['🚨 Critical', '🔴 High'])

    # 6. Aggregate Technician Performance
    tech_data = {}
    for t in formatted_tickets:
        agent = t['a']
        if agent == 'Unassigned':
            continue
        if agent not in tech_data:
            user_info = frappe.db.get_value("User", agent, ["full_name", "role_profile_name"], as_dict=True)
            agent_name = (user_info.get("full_name") if user_info else None) or agent.split("@")[0].title()
            role = user_info.get("role_profile_name") if user_info else None
            if not role:
                emp = frappe.db.get_value("Employee", {"user_id": agent}, ["designation", "name"], as_dict=True)
                if emp and emp.designation:
                    role = emp.designation
                else:
                    role = ""
                
            av = "".join([part[0].upper() for part in agent_name.split(" ") if part])[:2]
            colors = ['#0b8c78', '#c42b2b', '#2f4de0', '#7c3aed', '#b87800']
            col = colors[hash(agent_name) % len(colors)]
            
            tech_data[agent] = {
                "nm": agent_name,
                "role": role,
                "av": av,
                "col": col,
                "assigned": 0,
                "res": 0,
                "rh_sum": 0.0,
                "sla_met": 0,
                "sla_total": 0,
                "breaches": 0
            }
            
        tech_data[agent]["assigned"] += 1
        if t['st'] in ['Resolved', 'Closed']:
            tech_data[agent]["res"] += 1
            if t['rh'] is not None:
                tech_data[agent]["rh_sum"] += t['rh']
            if t['slaMet'] is not None:
                tech_data[agent]["sla_total"] += 1
                if t['slaMet'] is True:
                    tech_data[agent]["sla_met"] += 1
                else:
                    tech_data[agent]["breaches"] += 1

    formatted_techs = []
    for agent, d in tech_data.items():
        rate = round((d['res'] / d['assigned'] * 100), 1) if d['assigned'] > 0 else 0.0
        avg_time = round(d['rh_sum'] / d['res'], 1) if d['res'] > 0 else 0.0
        sla_pct = round(d['sla_met'] / d['sla_total'] * 100) if d['sla_total'] > 0 else 100
        
        time_score = max(0.0, (24.0 - avg_time) / 24.0 * 20.0)
        score = int(sla_pct * 0.5 + rate * 0.3 + time_score)
        score = min(100, max(0, score))
        
        csat = round(3.0 + (sla_pct / 100.0) * 2.0, 1)
        
        formatted_techs.append({
            "nm": d['nm'],
            "role": d['role'],
            "av": d['av'],
            "col": d['col'],
            "assigned": d['assigned'],
            "res": d['res'],
            "rate": rate,
            "avg": f"{avg_time}h",
            "sla": sla_pct,
            "breach": d['breaches'],
            "csat": f"{csat} ★",
            "score": score
        })
        
    formatted_techs.sort(key=lambda x: x['rate'], reverse=True)

    # 7. Aggregate Customer-wise
    cust_data = {}
    for t in formatted_tickets:
        c_name = t['c']['nm']
        c_company = t['c']['co']
        c_av = t['c']['av']
        c_col = t['c']['col']
        c_type = t['c']['type']
        
        key = (c_name, c_company)
        if key not in cust_data:
            cust_data[key] = {
                "nm": c_name,
                "co": c_company,
                "av": c_av,
                "col": c_col,
                "type": c_type,
                "total": 0,
                "open": 0,
                "res": 0,
                "sla_met": 0,
                "sla_total": 0,
                "breaches": 0,
                "rh_sum": 0.0
            }
            
        d = cust_data[key]
        d["total"] += 1
        if t['st'] in ['Open', 'Created', 'In Progress']:
            d["open"] += 1
        elif t['st'] in ['Resolved', 'Closed']:
            d["res"] += 1
            if t['rh'] is not None:
                d["rh_sum"] += t['rh']
            if t['slaMet'] is not None:
                d["sla_total"] += 1
                if t['slaMet'] is True:
                    d["sla_met"] += 1
                else:
                    d["breaches"] += 1

    formatted_custs = []
    for (nm, co), d in cust_data.items():
        rate = round((d['res'] / d['total'] * 100), 1) if d['total'] > 0 else 0.0
        sla_pct = round(d['sla_met'] / d['sla_total'] * 100) if d['sla_total'] > 0 else 100
        avg_time = round(d['rh_sum'] / d['res'], 1) if d['res'] > 0 else 0.0
        
        csat = round(3.0 + (sla_pct / 100.0) * 2.0, 1)
        
        formatted_custs.append({
            "nm": nm,
            "co": co,
            "av": d['av'],
            "col": d['col'],
            "type": d['type'],
            "total": d['total'],
            "open": d['open'],
            "res": d['res'],
            "rate": rate,
            "sla": sla_pct,
            "breach": d['breaches'],
            "avg": f"{avg_time}h",
            "csat": f"{csat} ★"
        })
        
    formatted_custs.sort(key=lambda x: x['total'], reverse=True)

    # 8. Resolution Time stats
    resolved_tickets = [t for t in formatted_tickets if t['st'] in ['Resolved', 'Closed']]
    resolved_rh = [t['rh'] for t in resolved_tickets if t['rh'] is not None]
    
    avg_resolution_time = round(sum(resolved_rh) / len(resolved_rh), 1) if resolved_rh else 0.0
    
    resolved_rh.sort()
    n = len(resolved_rh)
    if n == 0:
        median_resolution_time = 0.0
    elif n % 2 == 1:
        median_resolution_time = resolved_rh[n // 2]
    else:
        median_resolution_time = round((resolved_rh[n // 2 - 1] + resolved_rh[n // 2]) / 2.0, 1)
        
    longest_resolution = f"{resolved_rh[-1]}h" if resolved_rh else "0h"
    
    fcr_count = sum(1 for t in resolved_tickets if t['rh'] is not None and t['rh'] <= 2.0)
    fcr_rate = round((fcr_count / len(resolved_tickets) * 100), 1) if resolved_tickets else 0.0

    return {
        "tickets": formatted_tickets,
        "categories": categories,
        "agents": agents_list,
        "salespersons": salespersons_list,
        "role_context": role_context,
        "summary": {
            "total": total_count,
            "resolved": resolved_count,
            "open": open_count,
            "progress": in_progress_count,
            "breached": sla_breaches,
            "sla_compliance": sla_compliance_rate,
            "avg_breach_duration": avg_breach_duration,
            "at_risk": at_risk_count
        },
        "technicians": formatted_techs,
        "customers": formatted_custs,
        "resolution_stats": {
            "avg": avg_resolution_time,
            "median": median_resolution_time,
            "longest": longest_resolution,
            "fcr": fcr_rate
        }
    }
