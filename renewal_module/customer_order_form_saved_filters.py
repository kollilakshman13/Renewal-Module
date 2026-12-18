# Creates 20 shared ("global") saved filters on the Customer Order Form list.
# Built from the live form's fields and status values.
# Run in: bench --site <your-site> console
#   exec(open("/home/frappe/frappe-bench/customer_order_form_saved_filters.py").read())
# A List Filter with an empty "for_user" is visible to all users.
# Re-running skips filters that already exist.
#exec(open("/home/frappe/frappe-bench/apps/renewal_module/renewal_module/customer_order_form_saved_filters.py").read(), globals())

import json
import frappe

DT = "Customer Order Form"
IT = "Customer Order Form Item"

def c(field, op, val):
    return [DT, field, op, val, False]

def i(field, op, val):
    return [IT, field, op, val, False]

# Same "closure" rule your team already uses: anything past approval
CLOSED = c("status", "not in", ["Waiting For Approval", "Draft", "Rejected", "Duplicate", None])

# Approved but not yet Closed = work still in progress after approval
IN_PROGRESS = c("status", "in", [
    "Approved", "Pending Sales Order", "Pending Purchase Order", "Pending Client Input",
    "Waiting For Payment", "Pending Inward Material", "Pending Customer Invoice",
])

def status(s):
    return c("status", "=", s)

def created(span):
    return c("creation", "Timespan", span)

HIGH_VALUE = 500000   # change to your own "big order" amount (company currency)

FILTERS = {
    # ---- Approval desk ----
    "Waiting For Approval":            [status("Waiting For Approval")],
    "Drafts - Not Submitted":          [status("Draft")],
    "Rejected - This Month":           [status("Rejected"), created("this month")],

    # ---- Fulfilment queue (after approval) ----
    "In Progress - All":               [IN_PROGRESS],
    "Approved - Next Step Pending":    [status("Approved")],
    "Pending Sales Order":             [status("Pending Sales Order")],
    "Pending Purchase Order":          [status("Pending Purchase Order")],
    "Pending Inward Material":         [status("Pending Inward Material")],
    "Pending Customer Invoice":        [status("Pending Customer Invoice")],
    "Waiting For Payment":             [status("Waiting For Payment")],
    "Pending Client Input":            [status("Pending Client Input")],
    "Urgent - In Progress":            [IN_PROGRESS, c("priority", "in", ["Same Day [Today]", "High [3-4 Days]"])],

    # ---- Closures ----
    "Closures - This Month":           [CLOSED, created("this month")],
    "Closures - Last Month":           [CLOSED, created("last month")],
    "Closures - This Quarter":         [CLOSED, created("this quarter")],
    "Closures - This Year":            [CLOSED, created("this year")],

    # ---- Order type / value (this month) ----
    "New Business Orders - This Month": [CLOSED, i("opportunity_type", "=", "New"), created("this month")],
    "Renewal Orders - This Month":     [CLOSED, i("opportunity_type", "=", "Renewal"), created("this month")],
    "High Value Orders - This Month":  [CLOSED, c("base_grand_total", ">", HIGH_VALUE), created("this month")],

    # ---- Data check ----
    "Missing Quotation Link":          [CLOSED, c("quotation_id", "is", "not set")],
}

for name, flt in FILTERS.items():
    if frappe.db.exists("List Filter", {"filter_name": name, "reference_doctype": DT}):
        print("skip (exists):", name)
        continue
    frappe.get_doc({
        "doctype": "List Filter",
        "reference_doctype": DT,
        "filter_name": name,
        "for_user": "",              # empty = shared with everyone
        "filters": json.dumps(flt),
    }).insert(ignore_permissions=True)
    print("created:", name)

frappe.db.commit()