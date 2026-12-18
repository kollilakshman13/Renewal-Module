# Creates 20 shared ("global") saved filters on the ORC List list.
# Built from the live form's fields and the status values stored in your data.
# Run in: bench --site <your-site> console
#   exec(open("/home/frappe/frappe-bench/apps/renewal_module/renewal_module/orc_list_saved_filters.py").read(), globals())
# A List Filter with an empty "for_user" is visible to all users.
# Existing private filters are NOT changed. Re-running skips filters that already exist.

import json
import frappe

DT = "ORC List"
IT = "ORC Item"

def o(field, op, val):
    return [DT, field, op, val, False]

def i(field, op, val):
    return [IT, field, op, val, False]

def status(s):
    return o("status", "=", s)

PAY_PENDING = o("status", "in", ["Approved", "Waiting For Payment"])
LIVE        = o("status", "not in", ["Closed", "Duplicate"])
CLOSED      = status("Closed")

def created(span):
    return o("creation", "Timespan", span)

HIGH_VALUE = 10000   # change to your own "big commission" amount

FILTERS = {
    # ---- Approval & payment queue ----
    "Open - Awaiting Approval":          [status("Open")],
    "Drafts - Not Submitted":            [o("docstatus", "=", 0), o("status", "!=", "Duplicate")],
    "Approved - Payment Not Started":    [status("Approved")],
    "Waiting For Payment":               [status("Waiting For Payment")],
    "Payout":                            [status("Payout")],
    "Payment Pending - All":             [PAY_PENDING],
    "Balance Pending":                   [LIVE, o("balance_amount", "!=", "0")],

    # ---- Closed ----
    "Closed - This Month":               [CLOSED, created("this month")],
    "Closed - Last Month":               [CLOSED, created("last month")],
    "Closed - This Quarter":             [CLOSED, created("this quarter")],

    # ---- Created (your current filters, now shared) ----
    "Created - This Month":              [created("this month")],
    "Created - Last Month":              [created("last month")],
    "Created - This Quarter":            [created("this quarter")],
    "Created - This Year":               [created("this year")],

    # ---- Data checks ----
    "Duplicates":                        [status("Duplicate")],
    "Approved - No Sales Invoice Linked": [o("status", "in", ["Approved", "Waiting For Payment", "Payout"]), o("sales_invoice_id", "is", "not set")],
    "No Order Form (COF) Linked":        [o("status", "!=", "Duplicate"), o("cof_id", "is", "not set")],

    # ---- By deal type / value (this quarter) ----
    "Renewal ORCs - This Quarter":       [i("opportunity_type", "=", "Renewal"), o("status", "!=", "Duplicate"), created("this quarter")],
    "New Business ORCs - This Quarter":  [i("opportunity_type", "=", "New"), o("status", "!=", "Duplicate"), created("this quarter")],
    "High Value - This Quarter":         [o("grand_total", ">", HIGH_VALUE), o("status", "!=", "Duplicate"), created("this quarter")],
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