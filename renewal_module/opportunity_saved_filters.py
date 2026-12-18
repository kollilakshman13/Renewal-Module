# Creates 20 shared ("global") saved filters on the Opportunity list.
# Run:  bench --site <your-site> console   then paste this whole file.
# A List Filter with an empty "for_user" is visible to all users.
#exec(open("/home/frappe/frappe-bench/apps/renewal_module/renewal_module/opportunity_saved_filters.py").read())

import json
import frappe

OPEN = ["Opportunity Item", "sales_stage", "not in", ["Closed Won", "Closed Lost"], False]

def item(field, op, val):
    return ["Opportunity Item", field, op, val, False]

def opp(field, op, val):
    return ["Opportunity", field, op, val, False]

FILTERS = {
    # ---- Funnel (open deals by expected closing) ----
    "01 Funnel - This Month":        [OPEN, item("expected_date", "Timespan", "this month")],
    "02 Funnel - Next Month":        [OPEN, item("expected_date", "Timespan", "next month")],
    "03 Funnel - This Quarter":      [OPEN, item("expected_date", "Timespan", "this quarter")],
    "04 Funnel - Next Quarter":      [OPEN, item("expected_date", "Timespan", "next quarter")],
    "05 Slipped - Due Last Month":   [OPEN, item("expected_date", "Timespan", "last month")],
    "06 Proposal - This Month":      [item("sales_stage", "=", "Proposal"), item("expected_date", "Timespan", "this month")],

    # ---- Forecast / opportunity type ----
    "07 Forecast - This Month":      [OPEN, item("forecast", "=", "Include"), item("expected_date", "Timespan", "this month")],
    "08 New Business - This Month":  [item("opportunity_type", "=", "New"), item("forecast", "=", "Include"), item("expected_date", "Timespan", "this month")],
    "09 Renewals - This Month":      [item("opportunity_type", "=", "Renewal"), item("forecast", "=", "Include"), item("expected_date", "Timespan", "this month")],
    "10 Renewals - Next Month":      [item("opportunity_type", "=", "Renewal"), OPEN, item("expected_date", "Timespan", "next month")],
    "11 Renewals - This Quarter":    [item("opportunity_type", "=", "Renewal"), OPEN, item("expected_date", "Timespan", "this quarter")],

    # ---- Closures ----
    "12 Won - This Month":           [item("sales_stage", "=", "Closed Won"), item("expected_date", "Timespan", "this month")],
    "13 Won - Last Month":           [item("sales_stage", "=", "Closed Won"), item("expected_date", "Timespan", "last month")],
    "14 Won - This Quarter":         [item("sales_stage", "=", "Closed Won"), item("expected_date", "Timespan", "this quarter")],
    "15 Won - This Year":            [item("sales_stage", "=", "Closed Won"), item("expected_date", "Timespan", "this year")],
    "16 Lost - This Month":          [item("sales_stage", "=", "Closed Lost"), item("expected_date", "Timespan", "this month")],
    "17 Lost - This Quarter":        [item("sales_stage", "=", "Closed Lost"), item("expected_date", "Timespan", "this quarter")],

    # ---- Newly created ----
    "18 Created - This Week":        [opp("creation", "Timespan", "this week")],
    "19 Created - Last Week":        [opp("creation", "Timespan", "last week")],
    "20 Created - This Month":       [opp("creation", "Timespan", "this month")],
}

for name, flt in FILTERS.items():
    if frappe.db.exists("List Filter", {"filter_name": name, "reference_doctype": "Opportunity"}):
        print("skip (exists):", name)
        continue
    frappe.get_doc({
        "doctype": "List Filter",
        "reference_doctype": "Opportunity",
        "filter_name": name,
        "for_user": "",              # empty = shared with everyone
        "filters": json.dumps(flt),
    }).insert(ignore_permissions=True)
    print("created:", name)

frappe.db.commit()