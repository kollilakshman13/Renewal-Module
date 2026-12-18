# Creates 20 shared ("global") saved filters on the Renewal List list.
# Built from the live form's fields and the status values actually stored in your data.
# Run in: bench --site <your-site> console
#   exec(open("/home/frappe/frappe-bench/apps/renewal_module/renewal_module/renewal_list_saved_filters.py").read(), globals())
# A List Filter with an empty "for_user" is visible to all users.
# Existing private filters are NOT changed. Re-running skips filters that already exist.

import json
import frappe

DT = "Renewal List"

def r(field, op, val):
    return [DT, field, op, val, False]

# Status groups (values as stored in your records)
PENDING = r("status", "in", ["Active", "Awaiting Response"])        # still to be renewed
WON     = r("status", "in", ["Renewed", "Upgraded"])
LOST    = r("status", "in", ["Lost", "New Lost", "New Opp"])        # same grouping your team uses today

def ends(span):
    return r("end_date", "Timespan", span)

FILTERS = {
    # ---- Due for renewal (work to do) ----
    "Due - This Month":                  [PENDING, ends("this month")],
    "Due - Next Month":                  [PENDING, ends("next month")],
    "Due - Next Quarter":                [PENDING, ends("next quarter")],
    "Due - Next 6 Months":               [PENDING, ends("next 6 months")],
    "Overdue - Ended Last Month, Still Active": [PENDING, ends("last month")],
    "Awaiting Customer Response":        [r("status", "=", "Awaiting Response")],
    "Cofed - Order Form Raised":         [r("status", "=", "Cofed")],
    "Due Next Month - No Opportunity":   [PENDING, ends("next month"), r("opportunity_id", "is", "not set")],

    # ---- Renewed / won ----
    "Renewed - This Month":              [WON, ends("this month")],
    "Renewed - Last Month":              [WON, ends("last month")],
    "Renewed - This Quarter":            [WON, ends("this quarter")],

    # ---- Lost ----
    "Lost - This Month":                 [LOST, ends("this month")],
    "Lost - Last Month":                 [LOST, ends("last month")],
    "Lost - Next Month":                 [LOST, ends("next month")],
    "Lost - Next 6 Months":              [LOST, ends("next 6 months")],

    # ---- All renewals by end date (any status) ----
    "All Renewals - This Month":         [ends("this month")],
    "All Renewals - Last Month":         [ends("last month")],
    "All Renewals - Next Month":         [ends("next month")],
    "All Renewals - This Quarter":       [ends("this quarter")],

    # ---- Data check ----
    "Missing Renewal Owner":             [PENDING, r("renewal_owner", "is", "not set")],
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