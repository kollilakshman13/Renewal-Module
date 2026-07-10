import frappe
from frappe import _

def get_context(context):
	"""Pass context for page rendering"""
	context.no_cache = 1
	context.show_sidebar = False
	return context


@frappe.whitelist()
def get_crm_notes(parent):
    return frappe.get_all(
        "CRM Note",
        filters={"parent": parent, "parenttype": "Opportunity"},
        fields=["name", "note", "added_by", "added_on"],
        order_by="added_on desc",
    )

@frappe.whitelist()
def get_system_users(system_users_only=False):
    filters = {"enabled": 1}
    if str(system_users_only).lower() in ("true", "1", "yes"):
        filters["user_type"] = "System User"
    return frappe.get_all(
        "User",
        filters=filters,
        fields=["name", "full_name"],
        limit_page_length=0,
        order_by="full_name asc",
        ignore_permissions=True
    )