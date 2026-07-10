import frappe


def get_context(context):
    user = frappe.session.user if frappe.session.user else ""
    roles = frappe.get_roles(user) if user else []
    support_roles = {"L1 - Tech Support", "L2 - Tech Support", "L3 - Tech Support", "Tech Support"}
    sales_roles = {"Sales User", "Sales Manager"}

    if user == "Administrator" or "Administrator" in roles or "System Manager" in roles:
        context.support_home_href = "/app"
        return

    if any(role in support_roles for role in roles):
        context.support_home_href = "/app/support-dashboard-te-1"
    elif any(role in sales_roles for role in roles):
        context.support_home_href = "/app/opp-list"
    else:
        context.support_home_href = "/app"
