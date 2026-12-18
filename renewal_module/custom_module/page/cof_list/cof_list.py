import frappe
from frappe import _


@frappe.whitelist()
def get_crm_notes(parent, parenttype):
    return frappe.get_all(
        "CRM Note",
        filters={"parent": parent, "parenttype": parenttype},
        fields=["name", "note", "added_by", "added_on"],
        order_by="added_on desc",
    )


@frappe.whitelist()
def update_crm_note(name, note):
    if not name:
        frappe.throw(_("Note name is required"))
    row = frappe.db.get_value("CRM Note", name, ["name", "parent", "parenttype"], as_dict=True)
    if not row:
        frappe.throw(_("Note not found"), frappe.DoesNotExistError)
    if row.parenttype and not frappe.has_permission(row.parenttype, "read"):
        frappe.throw(_("Not permitted"), frappe.PermissionError)

    frappe.db.set_value("CRM Note", name, "note", note)
    return {"name": name, "note": note}


@frappe.whitelist()
def get_system_users(system_users_only=False):
    if not frappe.session.user or frappe.session.user == "Guest":
        frappe.throw(_("Not permitted"), frappe.PermissionError)

    filters = {"enabled": 1}
    if str(system_users_only).lower() in ("true", "1", "yes"):
        filters["user_type"] = "System User"

    return frappe.get_all(
        "User",
        filters=filters,
        fields=["name", "full_name"],
        limit_page_length=0,
        order_by="full_name asc",
        ignore_permissions=True,
    )


@frappe.whitelist()
def get_all_cofs(filters=None):
    if not frappe.has_permission("Customer Order Form", "read"):
        frappe.throw(_("Not permitted"), frappe.PermissionError)

    parsed_filters = []
    if filters:
        if isinstance(filters, str):
            filters_str = filters.strip()
            if filters_str and filters_str not in ("undefined", "null"):
                try:
                    parsed_filters = frappe.parse_json(filters_str)
                except Exception:
                    parsed_filters = []
        elif isinstance(filters, (list, tuple, dict)):
            parsed_filters = filters

    fields = [
        "name", "subject", "status", "customer",
        "owner", "grand_total", "creation", "modified"
    ]

    return frappe.get_list(
        "Customer Order Form",
        fields=fields,
        filters=parsed_filters or [],
        limit_page_length=0,
        order_by="modified desc",
    )


@frappe.whitelist()
def get_cof_activities(parent):
    if not parent:
        return {"notes": [], "calls": [], "appointments": [], "tasks": [], "comments": []}

    if not frappe.has_permission("Customer Order Form", "read"):
        frappe.throw(_("Not permitted"), frappe.PermissionError)

    parent_str = str(parent).strip()

    notes = frappe.get_all(
        "CRM Note",
        filters={"parent": parent_str, "parenttype": "Customer Order Form"},
        fields=["name", "note", "added_by", "added_on"],
        order_by="added_on desc",
    )

    calls = frappe.db.sql("""
        SELECT name, owner, creation, subject, status, start_date, start_timing
        FROM `tabCall List`
        WHERE reference = 'Customer Order Form' AND reference_to = %(parent)s
        ORDER BY creation DESC
        LIMIT 100
    """, {"parent": parent_str}, as_dict=True)

    appointments = frappe.db.sql("""
        SELECT name, owner, creation, subject, status, scheduled_time
        FROM `tabAppointment`
        WHERE reference = 'Customer Order Form' AND reference_to = %(parent)s
        ORDER BY creation DESC
        LIMIT 100
    """, {"parent": parent_str}, as_dict=True)

    tasks = frappe.db.sql("""
        SELECT name, owner, creation, subject, status, priority, exp_end_date
        FROM `tabTask`
        WHERE reference = 'Customer Order Form' AND reference_to = %(parent)s
        ORDER BY creation DESC
        LIMIT 100
    """, {"parent": parent_str}, as_dict=True)

    comments = frappe.db.sql("""
        SELECT name, content, comment_type, owner, creation
        FROM `tabComment`
        WHERE reference_doctype = 'Customer Order Form' AND reference_name = %(parent)s AND comment_type = 'Comment'
        ORDER BY creation DESC
        LIMIT 100
    """, {"parent": parent_str}, as_dict=True)

    return {
        "notes": notes or [],
        "calls": calls or [],
        "appointments": appointments or [],
        "tasks": tasks or [],
        "comments": comments or [],
    }