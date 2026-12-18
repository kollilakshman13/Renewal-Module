# renewal_module/custom_module/quotation_hooks.py

import frappe
from frappe import _

def validate_payment_terms_approval(doc, method):
    """Block submit and non-Draft status changes if payment terms need
    approval and no matching Approved request exists. Never blocks saving
    as Draft — the approval request itself depends on the doc already existing."""

    # Only enforce when the document is being submitted, or moving out of Draft.
    is_submit_attempt = method == "before_submit"
    is_status_change = (doc.custom_status or "Draft") != "Draft"

    if not is_submit_attempt and not is_status_change:
        return

    needs_approval = _payment_terms_need_approval(doc)
    if not needs_approval:
        return

    approval = frappe.db.get_value(
        "Payment Terms Approval",
        {"quotation": doc.name, "status": "Approved"},
        [
            "approved_advance_pct",
            "approved_on_delivery_pct",
            "approved_after_delivery_pct",
            "approved_on_delivery_days",
            "approved_after_delivery_days",
        ],
        as_dict=True,
        order_by="creation desc",
    )

    current = _current_payment_term_values(doc)

    if not approval or not _values_match(approval, current):
        frappe.throw(
            _("This quotation's payment terms require approval before "
              "the status can change or the document can be submitted. "
              "Please request or wait for approval on the current payment terms first."),
            title=_("Approval Required")
        )


def _payment_terms_need_approval(doc):
    cpt = {row.type: row for row in (doc.custom_payment_terms or [])}
    pct = cpt.get("Percentage")
    if not pct:
        return False
    adv = frappe.utils.flt(pct.advance)
    ond = frappe.utils.flt(pct.on_delivery)
    aft = frappe.utils.flt(pct.after_delivery)

    days_row = cpt.get("Days")
    on_delivery_days = frappe.utils.cint(days_row.on_delivery) if days_row else 0

    # 50% Advance / 50% On Delivery: approval required if On Delivery days > 15
    if adv == 50 and ond == 50 and aft == 0:
        return on_delivery_days > 15

    fixed_combos = [
        (100, 0, 0),
        (0, 100, 0),
    ]
    if (adv, ond, aft) in fixed_combos:
        return False
    return True


def _current_payment_term_values(doc):
    cpt = {row.type: row for row in (doc.custom_payment_terms or [])}
    pct = cpt.get("Percentage")
    days = cpt.get("Days")
    return {
        "advance_pct": frappe.utils.flt(pct.advance) if pct else 0,
        "on_delivery_pct": frappe.utils.flt(pct.on_delivery) if pct else 0,
        "after_delivery_pct": frappe.utils.flt(pct.after_delivery) if pct else 0,
        "on_delivery_days": frappe.utils.cint(days.on_delivery) if days else 0,
        "after_delivery_days": frappe.utils.cint(days.after_delivery) if days else 0,
    }


def _values_match(approval, current):
    pct_match = (
        frappe.utils.flt(approval.approved_advance_pct) == current["advance_pct"]
        and frappe.utils.flt(approval.approved_on_delivery_pct) == current["on_delivery_pct"]
        and frappe.utils.flt(approval.approved_after_delivery_pct) == current["after_delivery_pct"]
    )
    if not pct_match:
        return False
    if approval.get("approved_on_delivery_days") is not None:
        if frappe.utils.cint(approval.approved_on_delivery_days) != current["on_delivery_days"]:
            return False
    if approval.get("approved_after_delivery_days") is not None:
        if frappe.utils.cint(approval.approved_after_delivery_days) != current["after_delivery_days"]:
            return False
    return True

# renewal_module/custom_module/payment_terms_approval_hooks.py
import frappe
from frappe.utils import flt, cint

def on_approval_update(doc, method):
    """The one and only place custom_payment_terms + payment_schedule get
    rebuilt from an Approved Payment Terms Approval request."""
    if doc.status != "Approved":
        return

    quotation = frappe.get_doc("Quotation", doc.quotation)

    quotation.set("custom_payment_terms", [])
    quotation.append("custom_payment_terms", {
        "type": "Percentage",
        "advance": str(doc.approved_advance_pct or 0),
        "on_delivery": str(doc.approved_on_delivery_pct or 0),
        "after_delivery": str(doc.approved_after_delivery_pct or 0),
    })
    quotation.append("custom_payment_terms", {
        "type": "Days",
        "advance": "0",
        "on_delivery": str(doc.approved_on_delivery_days or 0),
        "after_delivery": str(doc.approved_after_delivery_days or 0),
    })

    from frappe.utils import add_days, nowdate

    grand_total = quotation.grand_total or quotation.rounded_total or 0
    adv = flt(doc.approved_advance_pct)
    delv = flt(doc.approved_on_delivery_pct)
    aftr = flt(doc.approved_after_delivery_pct)
    del_days = cint(doc.approved_on_delivery_days)
    after_days = cint(doc.approved_after_delivery_days)

    base_date = quotation.transaction_date or nowdate()

    quotation.set("payment_schedule", [])

    if adv:
        quotation.append("payment_schedule", {
            "description": "Advance",
            "due_date_based_on": "Day(s) after invoice date",
            "credit_days": 0,
            "due_date": base_date,
            "invoice_portion": adv,
            "payment_amount": grand_total * adv / 100,
        })

    cumulative_days = 0
    if delv:
        cumulative_days = del_days
        quotation.append("payment_schedule", {
            "description": f"On Delivery ({del_days} days)" if del_days else "On Delivery",
            "due_date_based_on": "Day(s) after invoice date",
            "credit_days": cumulative_days,
            "due_date": add_days(base_date, cumulative_days),
            "invoice_portion": delv,
            "payment_amount": grand_total * delv / 100,
        })

    if aftr:
        cumulative_days += after_days
        quotation.append("payment_schedule", {
            "description": f"After Delivery ({after_days} days)",
            "due_date_based_on": "Day(s) after invoice date",
            "credit_days": cumulative_days,
            "due_date": add_days(base_date, cumulative_days),
            "invoice_portion": aftr,
            "payment_amount": grand_total * aftr / 100,
        })

    seen_dates = set()
    for row in quotation.payment_schedule:
        if row.due_date in seen_dates:
            frappe.throw(
                _("Two payment milestones would fall on the same due date ({0}). "
                  "Adjust the approved days so each milestone has a distinct date.").format(row.due_date)
            )
        seen_dates.add(row.due_date)    
    quotation.save(ignore_permissions=True)

    # supersede any other Active/Approved rows for this quotation
    frappe.db.sql("""
        UPDATE `tabPayment Terms Approval`
        SET status = 'Superseded'
        WHERE quotation = %s AND name != %s AND status = 'Approved'
    """, (doc.quotation, doc.name))


import frappe
from frappe import _

def notify_on_request(doc, method):
    """Send an email to Accounts + System Manager users when a new
    Payment Terms Approval request is created."""
    if doc.status != "Pending":
        return

    recipients = _get_approver_emails()
    if not recipients:
        return

    quotation_url = frappe.utils.get_url_to_form("Quotation", doc.quotation)

    frappe.sendmail(
        recipients=recipients,
        subject=_("Payment Terms Approval Required — {0}").format(doc.quotation),
        message=_(
            "A payment terms approval request has been raised for Quotation "
            "<b>{quotation}</b>.<br><br>"
            "Requested by: {requested_by}<br>"
            "Advance: {adv}%<br>"
            "On Delivery: {ond}%<br>"
            "After Delivery: {aft}%<br><br>"
            "<a href='{link}'>Open Quotation</a> to review and approve."
        ).format(
            quotation=doc.quotation,
            requested_by=doc.requested_by,
            adv=doc.requested_advance_pct,
            ond=doc.requested_on_delivery_pct,
            aft=doc.requested_after_delivery_pct,
            link=quotation_url,
        ),
    )


def _get_approver_emails():
    """Users with System Manager role, plus anyone in an 'Accounts' role if it exists."""
    emails = set()

    sys_managers = frappe.get_all(
        "Has Role",
        filters={"role": "System Manager", "parenttype": "User"},
        fields=["parent"],
    )
    for row in sys_managers:
        user_email = frappe.db.get_value("User", row.parent, "email")
        if user_email and frappe.db.get_value("User", row.parent, "enabled"):
            emails.add(user_email)

    # If you have a dedicated "Accounts Manager" or similar role, add it here too.
    if frappe.db.exists("Role", "Accounts Manager"):
        acct_users = frappe.get_all(
            "Has Role",
            filters={"role": "Accounts Manager", "parenttype": "User"},
            fields=["parent"],
        )
        for row in acct_users:
            user_email = frappe.db.get_value("User", row.parent, "email")
            if user_email and frappe.db.get_value("User", row.parent, "enabled"):
                emails.add(user_email)

    return list(emails)




import frappe
from frappe import _


def validate_approver_role(doc, method):
    """Only System Manager may set status to Approved / fill approved_by."""
    if doc.status != "Approved":
        return

    if "System Manager" not in frappe.get_roles(frappe.session.user):
        frappe.throw(
            _("Only a System Manager can approve payment terms."),
            title=_("Not Permitted")
        )

    doc.approved_by = frappe.session.user
    doc.approved_on = frappe.utils.now_datetime()


def notify_on_request(doc, method):
    """Send an email to approvers when a new Payment Terms Approval request is created."""
    if doc.status != "Pending":
        return

    recipients = _get_approver_emails()
    if not recipients:
        return

    quotation_url = frappe.utils.get_url_to_form("Quotation", doc.quotation)

    frappe.sendmail(
        recipients=recipients,
        subject=_("Payment Terms Approval Required — {0}").format(doc.quotation),
        message=_(
            "A payment terms approval request has been raised for Quotation "
            "<b>{quotation}</b>.<br><br>"
            "Requested by: {requested_by}<br>"
            "Advance: {adv}%<br>"
            "On Delivery: {ond}%<br>"
            "After Delivery: {aft}%<br><br>"
            "<a href='{link}'>Open Quotation</a> to review and approve."
        ).format(
            quotation=doc.quotation,
            requested_by=doc.requested_by,
            adv=doc.requested_advance_pct,
            ond=doc.requested_on_delivery_pct,
            aft=doc.requested_after_delivery_pct,
            link=quotation_url,
        ),
    )


def _get_approver_emails():
    emails = set()
    sys_managers = frappe.get_all(
        "Has Role",
        filters={"role": "System Manager", "parenttype": "User"},
        fields=["parent"],
    )
    for row in sys_managers:
        if frappe.db.get_value("User", row.parent, "enabled"):
            user_email = frappe.db.get_value("User", row.parent, "email")
            if user_email:
                emails.add(user_email)
    return list(emails)

