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