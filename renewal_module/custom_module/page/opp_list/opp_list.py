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
def add_crm_note(parent, note):
    if not parent:
        frappe.throw(_("Opportunity is required"))
    if not frappe.has_permission("Opportunity", "write"):
        frappe.throw(_("Not permitted"), frappe.PermissionError)

    row = frappe.get_doc({
        "doctype": "CRM Note",
        "note": note,
        "added_by": frappe.session.user,
        "added_on": frappe.utils.now_datetime(),
        "parenttype": "Opportunity",
        "parentfield": "notes",
        "parent": parent,
    })
    row.insert()
    return {
        "name": row.name,
        "note": row.note,
        "added_by": row.added_by,
        "added_on": str(row.added_on),
        "doctype": "CRM Note",
        "parent": parent,
        "parenttype": "Opportunity",
        "parentfield": "notes",
    }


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
def get_all_opportunities():
    if not frappe.has_permission("Opportunity", "read"):
        frappe.throw(_("Not permitted"), frappe.PermissionError)

    fields = [
        "name", "title", "status", "custom_status", "party_name", "customer_name",
        "owner", "opportunity_owner", "opportunity_amount", "creation", "modified",
        "expected_closing", "sales_stage", "opportunity_type", "company", "transaction_date", "territory"
    ]

    return frappe.get_list(
        "Opportunity",
        fields=fields,
        limit_page_length=0,
        order_by="modified desc",
    )


@frappe.whitelist()
def get_opportunity_activities(parent):
    if not parent:
        return {"notes": [], "calls": [], "appointments": [], "tasks": [], "comments": []}

    if not frappe.has_permission("Opportunity", "read"):
        frappe.throw(_("Not permitted"), frappe.PermissionError)

    parent_str = str(parent).strip()

    notes = frappe.get_all(
        "CRM Note",
        filters={"parent": parent_str, "parenttype": "Opportunity"},
        fields=["name", "note", "added_by", "added_on"],
        order_by="added_on desc",
    )

    calls = frappe.db.sql("""
        SELECT name, owner, creation, subject, status, start_date, start_timing
        FROM `tabCall List`
        WHERE reference = 'Opportunity' AND reference_to = %(parent)s
        ORDER BY creation DESC
        LIMIT 100
    """, {"parent": parent_str}, as_dict=True)

    appointments = frappe.db.sql("""
        SELECT name, owner, creation, subject, status, scheduled_time
        FROM `tabAppointment`
        WHERE reference = 'Opportunity' AND reference_to = %(parent)s
        ORDER BY creation DESC
        LIMIT 100
    """, {"parent": parent_str}, as_dict=True)

    tasks = frappe.db.sql("""
        SELECT name, owner, creation, subject, status, priority, exp_end_date
        FROM `tabTask`
        WHERE reference = 'Opportunity' AND reference_to = %(parent)s
        ORDER BY creation DESC
        LIMIT 100
    """, {"parent": parent_str}, as_dict=True)

    comments = frappe.db.sql("""
        SELECT name, content, comment_type, owner, creation
        FROM `tabComment`
        WHERE reference_doctype = 'Opportunity' AND reference_name = %(parent)s AND comment_type = 'Comment'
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