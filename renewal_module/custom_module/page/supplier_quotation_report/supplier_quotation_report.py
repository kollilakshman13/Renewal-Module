import frappe
from frappe.utils import add_days, add_months, add_years, flt, getdate, nowdate

from renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_ import get_user_sq_permission
from renewal_module.custom_module.sales_person_scope import dropdown_options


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

# Status shown on the report. ERPNext marks drafts "Expired" too once Valid Till passes,
# so the report works it out from docstatus and Valid Till instead of the status field:
#   Draft     = not submitted (docstatus 0)
#   Submitted = submitted and still valid (Valid Till today or later, or not set)
#   Expired   = submitted and Valid Till has passed
# Cancelled quotations (docstatus 2) are left out.
REPORT_STATUSES = ("Draft", "Submitted", "Expired")

STATUS_SQL = """CASE
	WHEN sq.docstatus = 0 THEN 'Draft'
	WHEN sq.valid_till IS NULL OR sq.valid_till >= %(today)s THEN 'Submitted'
	ELSE 'Expired'
END"""

# Sales person of a quotation: from its linked Opportunity (the Sales Person field, else the first
# Sales Team row). Needs the Opportunity joined as `opp`. Quotations with no opportunity have none.
SALES_PERSON_SQL = """COALESCE(NULLIF(opp.custom_sales_person, ''),
	(SELECT st.sales_person FROM `tabSales Team` st
		WHERE st.parent = opp.name AND st.parenttype = 'Opportunity' AND IFNULL(st.sales_person, '') != ''
		ORDER BY st.idx LIMIT 1))"""
NO_SALES_PERSON = "No Sales Person"


@frappe.whitelist()
def get_sq_report_data(period="This month", from_date=None, to_date=None, supplier=None, status=None, opportunity=None, customer=None, sales_person=None):
	"""Item-level rows for the Supplier Quotation Report page.

	One row per Supplier Quotation Item, with its quotation's header values.
	period: same options as the COF Report / Opportunity Profit Report (This/Last/Next week, month,
	quarter, year; All time; Custom). The period is on the quotation date (transaction_date).
	Visibility follows the Supplier Quote List v3 page (get_user_sq_permission).
	"""
	if not frappe.has_permission("Supplier Quotation", "read"):
		frappe.throw(frappe._("Not permitted to view Supplier Quotations"), frappe.PermissionError)

	if period == "Custom" and not (from_date and to_date):
		period = "This month"
	today = getdate(nowdate())
	frm, to = _period_range(period or "This month", today, from_date, to_date)
	if frm > to:
		frappe.throw(frappe._("From date must be before To date"))
	start, end = str(frm), str(to)

	conditions = [
		"sq.docstatus < 2",
		"sq.transaction_date BETWEEN %(start)s AND %(end)s",
	]
	params = {"start": start, "end": end, "today": str(today)}

	perm = get_user_sq_permission(frappe.session.user, "sq")
	if perm:
		conditions.append(perm)
	if supplier:
		conditions.append("sq.supplier = %(supplier)s")
		params["supplier"] = supplier
	if opportunity:
		conditions.append("sq.opportunity = %(opportunity)s")
		params["opportunity"] = opportunity
	if status in REPORT_STATUSES:
		conditions.append(f"({STATUS_SQL}) = %(status)s")
		params["status"] = status

	rows = frappe.db.sql(
		f"""
		SELECT
			sq.name AS sq,
			sq.supplier,
			COALESCE(NULLIF(sq.supplier_name, ''), sq.supplier) AS supplier_name,
			sq.transaction_date,
			sq.valid_till,
			sq.docstatus,
			({STATUS_SQL}) AS status,
			sq.opportunity,
			COALESCE(NULLIF(opp.customer_name, ''), opp.party_name) AS customer,
			{SALES_PERSON_SQL} AS sales_person,
			sq.quotation_id,
			sq.base_net_total AS sq_net,
			sq.base_total_taxes_and_charges AS sq_tax,
			sqi.name AS row_name,
			sqi.item_code,
			sqi.item_name,
			sqi.qty,
			sqi.base_net_rate AS rate,
			sqi.base_net_amount AS net,
			sqi.recommended_ AS recommended,
			sqi.opportunity_item,
			COALESCE(NULLIF(sqi.brand, ''), NULLIF(item.brand, ''), 'No Brand') AS brand,
			COALESCE(NULLIF(sqi.item_group, ''), 'No Item Group') AS item_group
		FROM `tabSupplier Quotation` sq
		INNER JOIN `tabSupplier Quotation Item` sqi
			ON sqi.parent = sq.name AND sqi.parenttype = 'Supplier Quotation'
		LEFT JOIN `tabItem` item ON item.name = sqi.item_code
		LEFT JOIN `tabOpportunity` opp ON opp.name = sq.opportunity
		WHERE {" AND ".join(conditions)}
		ORDER BY sq.transaction_date DESC, sq.name DESC, sqi.idx
		""",
		params,
		as_dict=True,
	)

	for r in rows:
		r.net = flt(r.net)
		# The item's share of the quotation's taxes (GST), in proportion to its net amount
		r.tax = r.net * flt(r.sq_tax) / flt(r.sq_net) if flt(r.sq_net) else 0.0
		r.gross = r.net + r.tax
		r.recommended = 1 if r.recommended else 0
		r.sales_person = r.sales_person or NO_SALES_PERSON
		for key in ("transaction_date", "valid_till"):
			if r.get(key):
				r[key] = str(r[key])
		for key in ("sq_net", "sq_tax"):
			r.pop(key, None)

	# Customer (from the linked Opportunity) filter: applied after the query so the dropdown
	# lists every customer that has quotations under the other filters.
	# Sales person: same idea, so the dropdown lists every sales person under the other filters
	sales_persons = sorted({r.sales_person for r in rows}, key=lambda c: (c == NO_SALES_PERSON, c.lower()))
	# only the user's own sales person and the ones below it, unless they see every quotation
	sales_persons = dropdown_options(perm, sales_persons)
	if sales_person:
		rows = [r for r in rows if r.sales_person == sales_person]
		if sales_person not in sales_persons:
			sales_persons.insert(0, sales_person)
	customers = sorted({r.customer for r in rows if r.customer}, key=lambda c: c.lower())
	if customer:
		rows = [r for r in rows if r.customer == customer]
		if customer not in customers:
			customers.insert(0, customer)

	return {
		"from_date": start,
		"to_date": end,
		"today": str(today),
		# Export button: only for roles with Export ticked on Supplier Quotation (Role Permission Manager)
		"can_export": bool(frappe.has_permission("Supplier Quotation", "export")),
		"rows": rows,
		"suppliers": _suppliers(perm),
		"customers": customers,
		"sales_persons": sales_persons,
	}


def _suppliers(perm):
	"""Suppliers that have at least one quotation the user can see, for the Supplier filter."""
	where = "sq.docstatus < 2" + (f" AND {perm}" if perm else "")
	return frappe.db.sql_list(
		f"SELECT DISTINCT sq.supplier FROM `tabSupplier Quotation` sq WHERE {where} ORDER BY sq.supplier"
	)
