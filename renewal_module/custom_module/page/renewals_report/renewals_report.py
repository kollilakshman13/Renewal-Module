"""Renewals Report: item-level rows of the Renewal List, in the Supplier Quotation Report layout.

The period is on the renewal's End Date (when it is due). Visibility follows the Renewals v3 page.
"""

import frappe
from frappe.utils import flt, getdate, nowdate

from renewal_module.custom_module.page.renewal_dashboard.renewal_dashboard import EXCLUDED, LOST, OPEN, WON
from renewal_module.custom_module.page.renewals_v3.renewals_v3 import get_user_renewal_permission
from renewal_module.custom_module.sales_person_scope import dropdown_options
from renewal_module.custom_module.page.supplier_quotation_report.supplier_quotation_report import _period_range

BRAND_SQL = "COALESCE(NULLIF(ri.item_brand, ''), NULLIF(ri.brand, ''), 'No Brand')"


def _outcome(status):
	if status in WON:
		return "won"
	if status in LOST:
		return "lost"
	if status in OPEN:
		return "open"
	return "other"


@frappe.whitelist()
def get_renewals_report_data(period="This month", from_date=None, to_date=None, sales_user=None, status=None, customer=None):
	"""One row per Renewal Item, with its renewal's header values.

	Renewals without items still come back as one row. Each row's `value` is its share of the
	renewal's Total Amount (by item amount, or equally when items have no amount), so any
	grouping adds up to the renewals' totals. Duplicate and Void are left out unless picked as Status.
	"""
	if not frappe.has_permission("Renewal List", "read"):
		frappe.throw(frappe._("Not permitted to view Renewal List"), frappe.PermissionError)

	if period == "Custom" and not (from_date and to_date):
		period = "This month"
	today = getdate(nowdate())
	frm, to = _period_range(period or "This month", today, from_date, to_date)
	if frm > to:
		frappe.throw(frappe._("From date must be before To date"))
	start, end = str(frm), str(to)

	conditions = ["r.end_date BETWEEN %(start)s AND %(end)s"]
	params = {"start": start, "end": end}
	perm = get_user_renewal_permission(frappe.session.user, "r")
	if perm:
		conditions.append(f"({perm})")
	if status:
		conditions.append("r.status = %(status)s")
		params["status"] = status
	else:
		conditions.append("IFNULL(r.status, '') NOT IN %(excluded)s")
		params["excluded"] = EXCLUDED
	if sales_user:
		conditions.append("r.sales_user = %(sales_user)s")
		params["sales_user"] = sales_user

	rows = frappe.db.sql(
		f"""
		SELECT
			r.name AS rn,
			r.customer_name AS customer,
			r.status,
			r.sales_user,
			r.sales_team,
			r.start_date,
			r.end_date,
			r.product_name,
			r.invoice_no,
			IFNULL(r.total_amount, 0) AS rn_total,
			ri.name AS row_name,
			ri.item_code,
			ri.item_name,
			IFNULL(ri.qty, 0) AS qty,
			IFNULL(ri.rate, 0) AS rate,
			IFNULL(ri.amount, 0) AS amount,
			ri.end_date AS item_end,
			IF(ri.name IS NULL, NULL, {BRAND_SQL}) AS brand,
			IF(ri.name IS NULL, NULL, COALESCE(NULLIF(ri.item_group, ''), 'No Item Group')) AS item_group
		FROM `tabRenewal List` r
		LEFT JOIN `tabRenewal Item` ri ON ri.parent = r.name AND ri.parenttype = 'Renewal List'
		WHERE {" AND ".join(conditions)}
		ORDER BY r.end_date, r.name, ri.idx
		""",
		params,
		as_dict=True,
	)

	# value per row: the renewal's Total Amount shared out over its items
	by_rn = {}
	for r in rows:
		by_rn.setdefault(r.rn, []).append(r)
	for rn_rows in by_rn.values():
		total = flt(rn_rows[0].rn_total) or sum(flt(x.amount) for x in rn_rows)
		amt = sum(flt(x.amount) for x in rn_rows)
		for x in rn_rows:
			x.value = total * flt(x.amount) / amt if amt else total / len(rn_rows)

	for r in rows:
		r.outcome = _outcome(r.status)
		r.has_value = 1 if flt(r.rn_total) else 0
		r.brand = r.brand or "No Brand"
		r.item_group = r.item_group or "No Item Group"
		for key in ("start_date", "end_date", "item_end"):
			if r.get(key):
				r[key] = str(r[key])
		r.pop("rn_total", None)

	# Customer filter: applied after the query so the dropdown lists every customer under the other filters
	customers = sorted({r.customer for r in rows if r.customer}, key=lambda c: c.lower())
	if customer:
		rows = [r for r in rows if r.customer == customer]
		if customer not in customers:
			customers.insert(0, customer)

	return {
		"from_date": start,
		"to_date": end,
		"today": str(today),
		"can_export": bool(frappe.has_permission("Renewal List", "export")),
		"rows": rows,
		"sales_users": _sales_users(perm),
		"statuses": _statuses(perm),
		"customers": customers,
		"groups": {"won": WON, "lost": LOST, "open": OPEN, "excluded": EXCLUDED},
	}


def _sales_users(perm):
	"""Sales person filter: the user's own sales person and the ones below it, unless they see every renewal."""
	where = "IFNULL(r.sales_user, '') != ''" + (f" AND ({perm})" if perm else "")
	in_data = frappe.db.sql_list(f"SELECT DISTINCT r.sales_user FROM `tabRenewal List` r WHERE {where} ORDER BY r.sales_user")
	return dropdown_options(perm, in_data)


def _statuses(perm):
	"""The statuses really in use (the Select options are out of date), most used first."""
	where = "IFNULL(r.status, '') != ''" + (f" AND ({perm})" if perm else "")
	return frappe.db.sql_list(f"SELECT r.status FROM `tabRenewal List` r WHERE {where} GROUP BY r.status ORDER BY COUNT(*) DESC")
