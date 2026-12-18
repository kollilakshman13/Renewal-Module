"""Fill Reference DocType / Reference Name on the emails Frappe sends for bell notifications.

Frappe's Notification Log (mentions, assignments, shares...) sends its email with
frappe.sendmail() but without reference_doctype / reference_name, so the Email Queue row
was not linked to the document (e.g. the Task the comment was made on).
Flow: Notification Log before_insert remembers its document -> Frappe's after_insert
queues the email -> Email Queue before_insert copies the reference -> our Notification
Log after_insert (runs after Frappe's) clears it again.
"""

import frappe


def remember_reference(doc, method=None):
    if doc.document_type and doc.document_name:
        frappe.flags.tq_notification_ref = (doc.document_type, doc.document_name)


def forget_reference(doc, method=None):
    frappe.flags.tq_notification_ref = None


def fill_email_reference(doc, method=None):
    ref = frappe.flags.get("tq_notification_ref")
    if ref and not doc.reference_doctype and not doc.reference_name:
        doc.reference_doctype, doc.reference_name = ref
