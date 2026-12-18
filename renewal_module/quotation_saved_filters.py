# Creates 20 shared ("global") saved filters on the Quotation list.
# Run in: bench --site <your-site> console
#   exec(open("/home/frappe/frappe-bench/quotation_saved_filters.py").read())
# A List Filter with an empty "for_user" is visible to all users.
#exec(open("/home/frappe/frappe-bench/apps/renewal_module/renewal_module/quotation_saved_filters.py").read())

import json
import frappe

def q(field, op, val):
    return ["Quotation", field, op, val, False]

LIVE = q("status", "in", ["Open", "Replied"])          # quotes still waiting for the customer
WON  = q("status", "in", ["Ordered", "Partially Ordered"])

HIGH_VALUE = 500000   # change to your own "big deal" amount (company currency)

FILTERS = {
    # ---- Pipeline / follow-up ----
    "Drafts - Not Submitted":        [q("docstatus", "=", 0)],
    "Open - All":                    [LIVE],
    "Open - Sent This Month":        [LIVE, q("transaction_date", "Timespan", "this month")],
    "Open - Sent Last Month":        [LIVE, q("transaction_date", "Timespan", "last month")],
    "Replied - Awaiting Order":      [q("status", "=", "Replied")],
    "High Value - Open":             [LIVE, q("base_grand_total", ">", HIGH_VALUE)],

    # ---- Validity / expiry ----
    "Expiring - This Week":          [LIVE, q("valid_till", "Timespan", "this week")],
    "Expiring - Next Week":          [LIVE, q("valid_till", "Timespan", "next week")],
    "Expiring - This Month":         [LIVE, q("valid_till", "Timespan", "this month")],
    "Expired - Last Month":          [q("status", "=", "Expired"), q("valid_till", "Timespan", "last month")],

    # ---- Converted to order ----
    "Ordered - This Month":          [WON, q("transaction_date", "Timespan", "this month")],
    "Ordered - Last Month":          [WON, q("transaction_date", "Timespan", "last month")],
    "Ordered - This Quarter":        [WON, q("transaction_date", "Timespan", "this quarter")],
    "Partially Ordered":             [q("status", "=", "Partially Ordered")],

    # ---- Lost ----
    "Lost - This Month":             [q("status", "=", "Lost"), q("transaction_date", "Timespan", "this month")],
    "Lost - This Quarter":           [q("status", "=", "Lost"), q("transaction_date", "Timespan", "this quarter")],

    # ---- Link to Opportunity ----
    "From Opportunity - Open":       [LIVE, q("opportunity", "is", "set")],
    "Without Opportunity":           [q("docstatus", "=", 1), q("opportunity", "is", "not set")],

    # ---- Newly created ----
    "Created - This Week":           [q("creation", "Timespan", "this week")],
    "Created - This Month":          [q("creation", "Timespan", "this month")],
}

for name, flt in FILTERS.items():
    if frappe.db.exists("List Filter", {"filter_name": name, "reference_doctype": "Quotation"}):
        print("skip (exists):", name)
        continue
    frappe.get_doc({
        "doctype": "List Filter",
        "reference_doctype": "Quotation",
        "filter_name": name,
        "for_user": "",              # empty = shared with everyone
        "filters": json.dumps(flt),
    }).insert(ignore_permissions=True)
    print("created:", name)

frappe.db.commit()