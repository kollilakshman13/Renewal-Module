import frappe
from frappe.utils import now_datetime, get_datetime
from datetime import timedelta
import json
import sys

def get_agents_by_role(role):
    # Retrieve all enabled users with the given role
    users = frappe.db.sql("""
        SELECT DISTINCT u.name
        FROM `tabUser` u
        JOIN `tabHas Role` r ON r.parent = u.name
        WHERE u.enabled = 1 AND r.role = %s
    """, (role,), as_dict=True)
    return [u.name for u in users]

def get_next_agent(role, ignore_agents=None):
    agents = get_agents_by_role(role)
    if ignore_agents:
        agents = [a for a in agents if a not in ignore_agents]
    if not agents:
        return None
    
    # Count open assignments (open ToDos) per agent for Issue doctype
    counts = frappe.db.sql("""
        SELECT allocated_to as agent, COUNT(*) as open_count
        FROM `tabToDo`
        WHERE reference_type = 'Issue'
          AND status = 'Open'
          AND allocated_to IN %s
        GROUP BY allocated_to
    """, (agents,), as_dict=True)
    
    # Build dictionary of counts
    count_dict = {a: 0 for a in agents}
    for c in counts:
        if c.agent in count_dict:
            count_dict[c.agent] = c.open_count
            
    # Return agent with minimum count
    return min(count_dict, key=count_dict.get)

def assign_initial_l1(doc, method=None):
    # This runs after_insert hook
    if not doc.working_agent:
        creator = doc.owner
        creator_roles = frappe.get_roles(creator) if creator else []
        support_roles = {"L1 - Tech Support", "L2 - Tech Support", "L3 - Tech Support"}
        
        if any(role in support_roles for role in creator_roles):
            assignee = creator
            desc = "Initial assignment to creator (Support User)"
        else:
            assignee = get_next_agent("L1 - Tech Support")
            desc = "Initial L1 Tech Support assignment"

        if assignee:
            from frappe.desk.form.assign_to import add as assign_to_add
            assign_to_add({
                "assign_to": json.dumps([assignee]),
                "doctype": "Issue",
                "name": doc.name,
                "description": desc,
                "assigned_by": "Administrator"
            }, ignore_permissions=True)
            
            # Set the Issue status to "Assigned"
            doc.db_set("status", "Assigned")

def escalate_tickets():
    now = now_datetime()
    
    # Find all unresolved issues where status is Created or Assigned
    issues = frappe.get_all("Issue", filters={
        "status": ["in", ["Created", "Assigned"]],
    }, fields=[
        "name", "working_agent", "response_by", "priority", "creation", "status",
        "service_level_agreement", "service_level_agreement_creation"
    ])
    print(f"[DEBUG] escalate_tickets found issues: {issues}", file=sys.stderr)
    
    for issue in issues:
        # If working agent is set, someone claimed it, so skip escalation
        if issue.working_agent:
            continue
            
        # Determine the response deadline
        deadline = issue.get("response_by")
        creation = get_datetime(issue.get("creation"))
        if not deadline:
            priority = issue.get("priority")
            hours_map = {
                "Critical": 1,
                "High": 2,
                "Medium": 4,
                "Low": 8
            }
            hours = hours_map.get(priority, 4)
            deadline = creation + timedelta(hours=hours)
        else:
            deadline = get_datetime(deadline)
            
        # Calculate total SLA duration in seconds
        total_seconds = (deadline - creation).total_seconds()
        if total_seconds <= 0:
            continue
            
        # Check current assigned users and ToDo descriptions to determine level
        todos = frappe.get_all("ToDo", filters={
            "reference_type": "Issue",
            "reference_name": issue.name,
            "status": "Open"
        }, fields=["allocated_to", "description"])
        
        assigned_users = [t.allocated_to for t in todos if t.allocated_to]
        
        is_l2 = False
        is_l3 = False
        
        for t in todos:
            desc = t.description or ""
            if "Escalated to L3 - Tech Support" in desc:
                is_l3 = True
            elif "Escalated to L2 - Tech Support" in desc:
                is_l2 = True
            else:
                # Fallback: if not escalated by the system, check user roles
                roles = frappe.get_roles(t.allocated_to) if t.allocated_to else []
                if "L3 - Tech Support" in roles:
                    is_l3 = True
                if "L2 - Tech Support" in roles:
                    is_l2 = True
                
        # Calculate time thresholds (respecting SLA working hours if SLA exists)
        l1_threshold = None
        l2_threshold = None
        
        if issue.get("service_level_agreement"):
            try:
                from erpnext.support.doctype.service_level_agreement.service_level_agreement import get_expected_time_for, get_response_and_resolution_duration
                priority_info = get_response_and_resolution_duration(issue)
                allotted_seconds = priority_info.get("response_time") or 14400.0
                start_dt = get_datetime(issue.get("service_level_agreement_creation") or issue.creation)
                
                # L1 threshold (25%)
                l1_info = dict(priority_info)
                l1_info["response_time"] = allotted_seconds * 0.25
                l1_threshold = get_expected_time_for("response", l1_info, start_dt)
                
                # L2 threshold (75%)
                l2_info = dict(priority_info)
                l2_info["response_time"] = allotted_seconds * 0.75
                l2_threshold = get_expected_time_for("response", l2_info, start_dt)
            except Exception:
                pass
                
        if not l1_threshold or not l2_threshold:
            # Fallback to calendar math
            l1_threshold = creation + timedelta(seconds=total_seconds * 0.25)
            l2_threshold = creation + timedelta(seconds=total_seconds * 0.75)
        
        target_role = None

        if now > l2_threshold:
            # Ticket should be with L3
            if not is_l3:
                target_role = "L3 - Tech Support"
        elif now > l1_threshold:
            # Ticket should be with L2
            if not is_l2 and not is_l3:
                target_role = "L2 - Tech Support"

        if target_role:
            new_agent = get_next_agent(target_role, ignore_agents=assigned_users)
            if not new_agent:
                new_agent = get_next_agent(target_role)

            if new_agent and new_agent not in assigned_users:
                # Add new user to the assignment
                from frappe.desk.form.assign_to import add as assign_to_add
                assign_to_add({
                    "assign_to": json.dumps([new_agent]),
                    "doctype": "Issue",
                    "name": issue.name,
                    "description": f"Escalated to {target_role} due to SLA response breach threshold",
                    "assigned_by": "Administrator"
                }, ignore_permissions=True)

                # Append comment to issue for audit and update status to "Assigned"
                doc = frappe.get_doc("Issue", issue.name)
                doc.status = "Assigned"
                doc.add_comment("Comment", text=f"Escalated to {target_role} due to SLA response breach threshold. Assigned: {new_agent}")
                doc.save(ignore_permissions=True)
                frappe.db.commit()
                
                frappe.logger().info(f"Escalated Issue {issue.name} by adding {target_role} user: {new_agent}")


