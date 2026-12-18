import frappe
from frappe.utils import add_days, add_months, add_years, flt, getdate, nowdate

from renewal_module.custom_module.page.orc_list_v3.orc_list_v3 import get_user_orc_permission
from renewal_module.custom_module.page.supplier_quotation_report.supplier_quotation_report import (
	NO_SALES_PERSON,
	SALES_PERSON_SQL,
)
from renewal_module.custom_module.sales_person_scope import dropdown_options

# Sales person of an ORC (needs `tabORC List` as o): its COF's Sales Person, else its Opportunity's
# (Sales Person field, else first Sales Team row), else "No Sales Person".
ORC_SP_SQL = f"""COALESCE(
	(SELECT NULLIF(cf.custom_sales_person, '') FROM `tabCustomer Order Form` cf WHERE cf.name = o.cof_id),
	(SELECT {SALES_PERSON_SQL} FROM `tabOpportunity` opp WHERE opp.name = o.opportunity_id),
	'{NO_SALES_PERSON}')"""


# ---------------------------------------------------------------- period range
# Same logic as the COF Report / Opportunity Profit Report pages.

def _fy_start(d):
	"""Indian financial year starts on 1 April."""
	return getdate(f"{d.year if d.month >= 4 else d.year - 1}-04-01")


def _period_range(period, today, from_date=None, to_date=None):
	"""This / Last / Next + week / month / quarter / year (quarter and year follow the FY), or Custom."""
	if period == "Custom" and from_date and to_date:
		return getdate(from_date), getdate(to_date)
	if period == "All time":
		return getdate("2000-01-01"), getdate("2100-12-31")
	which, _, unit = (period or "This month").partition(" ")
	k = {"Last": -1, "Next": 1}.get(which, 0)
	if unit == "week":  # Monday to Sunday
		start = getdate(add_days(today, -today.weekday() + 7 * k))
		return start, getdate(add_days(start, 6))
	if unit == "month":
		start = getdate(add_months(today.replace(day=1), k))
		return start, getdate(add_days(add_months(start, 1), -1))
	fy = _fy_start(today)
	if unit == "quarter":
		months_in = (today.year - fy.year) * 12 + today.month - fy.month
		start = getdate(add_months(fy, (months_in // 3) * 3 + 3 * k))
		return start, getdate(add_days(add_months(start, 3), -1))
	start = getdate(add_years(fy, k))  # year = financial year
	return start, getdate(add_days(add_years(start, 1), -1))

# ORC List has no posting date, so the period is on the date the ORC was created.
# Amounts per item:
#   deal       = ORC Item amount (qty × selling rate)
#   commission = ORC Item commission_amount (Unit Rate × qty, or a fixed Value); these add up to sub_total
#   tds        = the ORC's stored tds_tax, shared across its items by commission
#   net        = commission − tds (net payable to the Sales Partner)
# grand_total is not used: on some older ORCs it was saved before TDS was applied.
STATUSES = ("Open", "Approved", "Waiting For Payment", "Payout", "Closed", "Duplicate")


@frappe.whitelist()
def get_orc_report_data(period="This month", from_date=None, to_date=None, sales_partner=None, customer=None, status=None, sales_person=None):
	"""Item-level rows for the ORC List Report page (one row per ORC Item; an ORC with no items gets one row).

	period: same options as the other report pages (This/Last/Next week, month, quarter, year; All time; Custom).
	Visibility follows the ORC List v3 page (get_user_orc_permission). Cancelled ORCs are left out.
	"""
	if not frappe.has_permission("ORC List", "read"):
		frappe.throw(frappe._("Not permitted to view ORC List"), frappe.PermissionError)

	if period == "Custom" and not (from_date and to_date):
		period = "This month"
	today = getdate(nowdate())
	frm, to = _period_range(period or "This month", today, from_date, to_date)
	if frm > to:
		frappe.throw(frappe._("From date must be before To date"))

	conditions = ["o.docstatus < 2", "DATE(o.creation) BETWEEN %(start)s AND %(end)s"]
	params = {"start": str(frm), "end": str(to)}

	perm = get_user_orc_permission(frappe.session.user, "o")
	if perm:
		conditions.append(perm)
	if sales_partner:
		conditions.append("o.sales_partner = %(sales_partner)s")
		params["sales_partner"] = sales_partner
	if customer:
		conditions.append("o.customer_name = %(customer)s")
		params["customer"] = customer
	if status in STATUSES:
		conditions.append("o.status = %(status)s")
		params["status"] = status

	rows = frappe.db.sql(
		f"""
		SELECT
			o.name AS orc,
			DATE(o.creation) AS orc_date,
			o.status,
			o.sales_partner,
			{ORC_SP_SQL} AS sales_person,
			o.customer_name AS customer,
			COALESCE(NULLIF(c.customer_name, ''), o.customer_name) AS customer_label,
			o.opportunity_id AS opportunity,
			o.cof_id AS cof,
			o.sales_invoice_id AS invoice,
			si.outstanding_amount AS invoice_outstanding,
			o.sub_total AS orc_sub,
			o.tds_tax AS orc_tds,
			i.name AS row_name,
			i.item_code,
			i.item_name,
			COALESCE(NULLIF(i.brand, ''), NULLIF(it.brand, ''), 'No Brand') AS brand,
			COALESCE(NULLIF(i.item_group, ''), NULLIF(it.item_group, ''), 'No Item Group') AS item_group,
			COALESCE(NULLIF(i.commission_type, ''), 'Not set') AS commission_type,
			i.qty,
			i.rate,
			i.rate_value,
			i.amount AS deal,
			i.commission_amount AS commission
		FROM `tabORC List` o
		LEFT JOIN `tabORC Item` i ON i.parent = o.name AND i.parenttype = 'ORC List' AND i.parentfield = 'items'
		LEFT JOIN `tabItem` it ON it.name = i.item_code
		LEFT JOIN `tabCustomer` c ON c.name = o.customer_name
		LEFT JOIN `tabSales Invoice` si ON si.name = o.sales_invoice_id AND si.docstatus = 1
		WHERE {" AND ".join(conditions)}
		ORDER BY o.creation DESC, o.name DESC, i.idx
		""",
		params,
		as_dict=True,
	)

	for r in rows:
		sub, tds = flt(r.pop("orc_sub")), flt(r.pop("orc_tds"))
		if r.row_name is None:  # ORC saved without items: carry its header totals on one row
			r.commission = sub
			r.deal = 0
			r.brand, r.item_group, r.commission_type = "No Brand", "No Item Group", "Not set"
		r.deal = flt(r.deal)
		r.commission = flt(r.commission)
		r.tds = flt(tds * r.commission / sub, 2) if sub else 0
		r.net = r.commission - r.tds
		r.qty = flt(r.qty)
		r.rate = flt(r.rate)
		r.rate_value = flt(r.rate_value)
		r.invoice_outstanding = flt(r.invoice_outstanding) if r.invoice else None
		r.orc_date = str(r.orc_date) if r.orc_date else None

	# Sales person: applied after the query so the dropdown lists every one under the other filters
	sales_persons = sorted({r.sales_person for r in rows}, key=lambda c: (c == NO_SALES_PERSON, c.lower()))
	# only the user's own sales person and the ones below it, unless they see every ORC
	sales_persons = dropdown_options(perm, sales_persons)
	if sales_person:
		rows = [r for r in rows if r.sales_person == sales_person]
		if sales_person not in sales_persons:
			sales_persons.insert(0, sales_person)

	return {
		"from_date": str(frm),
		"to_date": str(to),
		"today": str(today),
		# Export button: only for roles with Export ticked on ORC List (Role Permission Manager)
		"can_export": bool(frappe.has_permission("ORC List", "export")),
		"rows": rows,
		"sales_partners": _distinct("sales_partner", perm),
		"customers": _distinct("customer_name", perm),
		"sales_persons": sales_persons,
	}


def _distinct(field, perm):
	cond = "o.docstatus < 2" + (f" AND {perm}" if perm else "")
	return [
		x[0]
		for x in frappe.db.sql(
			f"SELECT DISTINCT o.`{field}` FROM `tabORC List` o WHERE {cond} AND IFNULL(o.`{field}`, '') != '' ORDER BY o.`{field}`"
		)
	]
