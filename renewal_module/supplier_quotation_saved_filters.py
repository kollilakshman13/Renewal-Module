# Creates 20 shared ("global") saved filters on the Supplier Quotation list.
# Built from the live form's fields and status values.
# Run in: bench --site <your-site> console
#   exec(open("/home/frappe/frappe-bench/apps/renewal_module/renewal_module/supplier_quotation_saved_filters.py").read(), globals())
# A List Filter with an empty "for_user" is visible to all users.
# Re-running skips filters that already exist.

import json
import frappe

DT = "Supplier Quotation"
IT = "Supplier Quotation Item"

def s(field, op, val):
    return [DT, field, op, val, False]

def i(field, op, val):
    return [IT, field, op, val, False]

VALID = s("status", "in", ["Draft", "Submitted"])   # not yet expired or cancelled

def dated(span):
    return s("transaction_date", "Timespan", span)

HIGH_VALUE = 500000   # change to your own "big quote" amount (company currency)

FILTERS = {
    # ---- Validity (most quotes end as Expired, so watch these) ----
    "Valid - Not Expired":              [VALID],
    "Expiring - This Week":             [VALID, s("valid_till", "Timespan", "this week")],
    "Expiring - Next Week":             [VALID, s("valid_till", "Timespan", "next week")],
    "Expired - This Month":             [s("status", "=", "Expired"), s("valid_till", "Timespan", "this month")],
    "Expired - Last Month":             [s("status", "=", "Expired"), s("valid_till", "Timespan", "last month")],

    # ---- Draft / submitted ----
    "Drafts - Not Submitted":           [s("docstatus", "=", 0), s("status", "=", "Draft")],
    "Submitted - This Month":           [s("docstatus", "=", 1), dated("this month")],
    "Cancelled":                        [s("docstatus", "=", 2)],

    # ---- Received by quotation date ----
    "Received - Today":                 [dated("today")],
    "Received - This Week":             [dated("this week")],
    "Received - Last Week":             [dated("last week")],
    "Received - This Month":            [dated("this month")],
    "Received - Last Month":            [dated("last month")],
    "Received - This Quarter":          [dated("this quarter")],

    # ---- Links to sales documents ----
    "Linked to Opportunity - This Month":  [s("opportunity", "is", "set"), dated("this month")],
    "Without Opportunity - This Month":    [s("opportunity", "is", "not set"), dated("this month")],
    "Linked to Order Form (COF) - This Month": [s("cof_id", "is", "set"), dated("this month")],
    "Valid - Not Used in Customer Quote":  [VALID, s("quotation_id", "is", "not set")],

    # ---- Value / recommendation ----
    "Recommended - This Month":         [i("recommended_", "=", 1), dated("this month")],
    "High Value - This Month":          [s("base_grand_total", ">", HIGH_VALUE), dated("this month")],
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