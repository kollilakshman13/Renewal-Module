# Copyright (c) 2026, 64 Network Security Pvt. Ltd. and contributors
# For license information, please see license.txt

"""
Data for the Payment Terms, COF and ORC detail views of the Approval Request v3 page.

Nothing here is whitelisted. Callers must check that the user may read the request first
(see approval_request_v3.get_approval_detail).
Values that are not recorded are returned as None, never estimated.
"""

import json

import frappe
from erpnext.accounts.party import get_payment_terms_template
from frappe.utils import cint, cstr, date_diff, flt, format_datetime, formatdate, getdate, nowdate, strip_html

# Limits used by the hint in the approval summary. The standard terms come from the customer, see get_standard_terms.
PAYMENT_POLICY = {
	"min_advance_pct": 30,
	"max_last_payment_days": 60,
	"min_on_time_pct": 80,
	"credit_cost_pct_per_day": 0.03,
}


def _dt(value):
	return format_datetime(value, "dd MMM yyyy, HH:mm") if value else ""


def _d(value):
	return formatdate(value, "dd MMM yyyy") if value else ""


def _full_name(user):
	return (frappe.utils.get_fullname(user) or user) if user else ""


# ------------------------------------------------------------------ standard payment terms


def get_standard_terms(customer, company=None):
	"""Default Payment Terms Template of the customer as advance / on delivery / after delivery.

	Like ERPNext, falls back to the template of the Customer Group and then the Company.
	Returns None when no template is set.
	"""
	template = get_payment_terms_template(customer, "Customer", company) if customer else None
	if not template:
		return None

	rows = frappe.get_all(
		"Payment Terms Template Detail",
		filters={"parent": template, "parenttype": "Payment Terms Template"},
		fields=["payment_term", "invoice_portion", "credit_days"],
		order_by="credit_days asc, idx asc",
		limit_page_length=0,
	)
	terms = {"template": template, "adv": 0.0, "del": 0.0, "aft": 0.0, "del_days": 0, "aft_days": 0}
	for row in rows:
		pct, day = flt(row.invoice_portion), cint(row.credit_days)
		# "100% along with PO" is saved with 1 credit day, "Against Invoice" with 0
		if day <= 1 and "invoice" not in cstr(row.payment_term).lower():
			terms["adv"] += pct
		elif not terms["del"] or day == terms["del_days"]:
			terms["del"] += pct
			terms["del_days"] = day
		else:
			terms["aft"] += pct
			terms["aft_days"] = day - terms["del_days"]  # counted from the delivery payment
	return terms if rows else None


# ------------------------------------------------------------------ customer payment history


PAYMENT_HISTORY_CACHE_SECONDS = 300


def get_payment_history(customer):
	"""Payment behaviour from submitted Sales Invoices. None when the customer has no invoices.

	All the counting is done by the database in one query that returns at most 8 rows, so a customer
	with thousands of invoices costs no more memory than one with ten. The result is cached per
	customer for a few minutes: opening the same customer's requests one after another reads it once.
	"""
	if not customer:
		return None
	key = f"apprv3_payment_history::{customer}"
	cached = frappe.cache().get_value(key)
	if cached is not None:
		return cached or None
	history = _payment_history_query(customer)
	frappe.cache().set_value(key, history or {}, expires_in_sec=PAYMENT_HISTORY_CACHE_SECONDS)
	return history


def _payment_history_query(customer):
	today = getdate(nowdate())
	rows = frappe.db.sql(
		"""
		WITH inv AS (
			SELECT si.name, si.posting_date, si.creation, COALESCE(si.due_date, si.posting_date) AS due_date,
				si.base_grand_total, si.outstanding_amount
			FROM `tabSales Invoice` si
			WHERE si.customer = %(customer)s AND si.docstatus = 1 AND si.is_return = 0
		),
		pe AS (
			SELECT per.reference_name AS name, MAX(p.posting_date) AS paid_on
			FROM `tabPayment Entry Reference` per
			INNER JOIN `tabPayment Entry` p ON p.name = per.parent
			WHERE p.docstatus = 1 AND per.reference_doctype = 'Sales Invoice' AND per.reference_name IN (SELECT name FROM inv)
			GROUP BY per.reference_name
		),
		je AS (
			SELECT jea.reference_name AS name, MAX(j.posting_date) AS paid_on
			FROM `tabJournal Entry Account` jea
			INNER JOIN `tabJournal Entry` j ON j.name = jea.parent
			WHERE j.docstatus = 1 AND jea.reference_type = 'Sales Invoice' AND jea.reference_name IN (SELECT name FROM inv)
			GROUP BY jea.reference_name
		),
		joined AS (
			SELECT inv.*, inv.outstanding_amount > 0.5 AS is_open,
				GREATEST(COALESCE(pe.paid_on, '1900-01-01'), COALESCE(je.paid_on, '1900-01-01')) AS paid_on
			FROM inv
			LEFT JOIN pe ON pe.name = inv.name
			LEFT JOIN je ON je.name = inv.name
		),
		judged AS (
			SELECT joined.*,
				CASE
					WHEN is_open THEN CASE WHEN due_date < %(today)s THEN DATEDIFF(%(today)s, due_date) END
					WHEN paid_on > '1900-01-01' THEN GREATEST(0, DATEDIFF(paid_on, due_date))
				END AS days_late
			FROM joined
		),
		totals AS (
			SELECT judged.*,
				COUNT(*) OVER () AS invoice_count,
				SUM(base_grand_total) OVER () AS lifetime_revenue,
				MIN(posting_date) OVER () AS first_date,
				SUM(CASE WHEN is_open AND due_date < %(today)s THEN outstanding_amount ELSE 0 END) OVER () AS overdue,
				SUM(outstanding_amount) OVER () AS unpaid,
				MIN(CASE WHEN is_open AND due_date < %(today)s THEN due_date END) OVER () AS oldest_due,
				SUM(CASE WHEN posting_date >= %(year_ago)s THEN base_grand_total ELSE 0 END) OVER () AS billed_12m,
				SUM(days_late IS NOT NULL) OVER () AS judged_count,
				SUM(days_late = 0) OVER () AS on_time_count,
				SUM(CASE WHEN NOT is_open THEN days_late END) OVER () AS settled_days,
				SUM(NOT is_open AND days_late IS NOT NULL) OVER () AS settled_count,
				ROW_NUMBER() OVER (ORDER BY days_late IS NULL, posting_date DESC, creation DESC) AS rn
			FROM judged
		)
		SELECT * FROM totals WHERE rn <= 8 ORDER BY rn
		""",
		{"customer": customer, "today": today, "year_ago": frappe.utils.add_days(today, -365)},
		as_dict=True,
	)
	if not rows:
		return None

	top = rows[0]
	judged = cint(top.judged_count)
	settled = cint(top.settled_count)
	recent = [{"invoice": r.name, "days_late": cint(r.days_late), "open": bool(r.is_open)} for r in rows if r.days_late is not None]
	recent.reverse()
	return {
		"lifetime_revenue": flt(top.lifetime_revenue),
		"invoice_count": cint(top.invoice_count),
		"on_time_pct": round(cint(top.on_time_count) * 100.0 / judged) if judged else None,
		"avg_delay": round(flt(top.settled_days) / settled) if settled else None,
		"overdue": flt(top.overdue),
		"recent": recent,
		"since": getdate(top.first_date).year,
		# used by the COF customer insight
		"unpaid": flt(top.unpaid),
		"oldest_due": cstr(top.oldest_due or ""),
		"billed_12m": flt(top.billed_12m),
	}


# ------------------------------------------------------------------ payment terms approval


def _opportunity_item_for(row, by_name, by_code):
	if row.get("opportunity_item") in by_name:
		return by_name[row.opportunity_item]
	matches = by_code.get(row.item_code) or []
	exact = [m for m in matches if flt(m.qty) == flt(row.qty) and flt(m.rate) == flt(row.rate)]
	if exact:
		return exact[0]
	return matches[0] if len(matches) == 1 else None


def _opportunity_items(opportunity):
	"""Opportunity Item rows as (by name, by item code)."""
	rows = frappe.get_all(
		"Opportunity Item",
		filters={"parent": opportunity, "parenttype": "Opportunity"},
		fields=["name", "item_code", "qty", "rate", "spq_rate", "spq_amount", "orc", "commission_type", "rate_value", "opportunity_type"],
		limit_page_length=0,
	) if opportunity else []
	by_code = {}
	for r in rows:
		by_code.setdefault(r.item_code, []).append(r)
	return {r.name: r for r in rows}, by_code


def _spq_rate(opp):
	"""Supplier cost per unit recorded on an Opportunity Item, 0 when there is none."""
	if not opp:
		return 0.0
	if flt(opp.spq_rate):
		return flt(opp.spq_rate)
	return flt(opp.spq_amount) / flt(opp.qty) if flt(opp.qty) else 0.0


def _quotation_items(quotation):
	"""
	Quotation lines with margin. Cost is the SPQ rate on the linked Opportunity Item, ORC is deducted.
	Margin stays None for lines where no cost is recorded.
	"""
	by_name, by_code = _opportunity_items(quotation.get("opportunity"))

	items = []
	net = cost = 0.0
	missing = 0
	for row in quotation.get("items") or []:
		opp = _opportunity_item_for(row, by_name, by_code)
		amount = flt(row.net_amount) or flt(row.amount)
		qty = flt(row.qty)
		net += amount
		margin_pct = None

		spq_rate = _spq_rate(opp)
		if spq_rate > 0:
			orc = 0.0
			if cint(opp.orc):
				orc = flt(opp.rate_value) * (1 if opp.commission_type == "Value" else qty)
			line_cost = spq_rate * qty + orc
			cost += line_cost
			margin_pct = round((amount - line_cost) / amount * 100, 1) if amount else None
		else:
			missing += 1

		items.append({
			"name": row.item_name or row.item_code,
			"code": row.item_code,
			"brand": row.brand or "",
			"type": (opp.opportunity_type if opp else "") or "",
			"qty": qty,
			"amount": amount,
			"margin_pct": margin_pct,
		})

	margin_pct = round((net - cost) / net * 100, 1) if net and items and not missing else None
	return items, margin_pct, missing


def _pta_terms(row, prefix):
	terms = {
		"adv": flt(row.get(f"{prefix}_advance_pct")),
		"del": flt(row.get(f"{prefix}_on_delivery_pct")),
		"aft": flt(row.get(f"{prefix}_after_delivery_pct")),
		"del_days": cint(row.get(f"{prefix}_on_delivery_days")),
		"aft_days": cint(row.get(f"{prefix}_after_delivery_days")),
	}
	return terms if terms["adv"] + terms["del"] + terms["aft"] else None


def get_terms_history(quotation, current):
	"""Every payment terms request on the quotation, oldest first, like the quote list v3 approval history."""
	if not quotation:
		return []
	rows = frappe.get_all(
		"Payment Terms Approval",
		filters={"quotation": quotation},
		fields=[
			"name", "status", "owner", "creation", "modified", "modified_by", "requested_by", "requested_on",
			"requested_advance_pct", "requested_on_delivery_pct", "requested_after_delivery_pct",
			"requested_on_delivery_days", "requested_after_delivery_days",
			"approved_by", "approved_on",
			"approved_advance_pct", "approved_on_delivery_pct", "approved_after_delivery_pct",
			"approved_on_delivery_days", "approved_after_delivery_days",
			"grand_total_at_request", "custom_payment_terms_reason", "remarks",
		],
		order_by="creation asc",
		limit_page_length=50,
	)
	history = []
	for row in rows:
		decided = row.status not in ("Pending", "Withdrawn")
		history.append({
			"id": row.name,
			"current": row.name == current,
			"status": row.status,
			"requested": _pta_terms(row, "requested"),
			"approved": _pta_terms(row, "approved") if row.status in ("Approved", "Superseded") else None,
			"requested_by": _full_name(row.requested_by or row.owner),
			"requested_on": _dt(row.requested_on or row.creation),
			"decided_by": _full_name(row.approved_by or row.modified_by) if decided else "",
			"decided_on": _dt(row.approved_on or row.modified) if decided else "",
			"grand_total": flt(row.grand_total_at_request),
			"reason": strip_html(cstr(row.custom_payment_terms_reason)).strip(),
			"remark": strip_html(cstr(row.remarks)).strip(),
		})
	return history


def get_payment_terms_detail(rec):
	doc = frappe.get_doc("Payment Terms Approval", rec["id"])
	quotation = None
	if doc.quotation and frappe.db.exists("Quotation", doc.quotation):
		quotation = frappe.get_doc("Quotation", doc.quotation)

	requested = {
		"adv": flt(doc.requested_advance_pct),
		"del": flt(doc.requested_on_delivery_pct),
		"aft": flt(doc.requested_after_delivery_pct),
		"del_days": cint(doc.requested_on_delivery_days),
		"aft_days": cint(doc.requested_after_delivery_days),
	}
	approved = None
	if doc.status in ("Approved", "Superseded"):
		approved = {
			"adv": flt(doc.approved_advance_pct),
			"del": flt(doc.approved_on_delivery_pct),
			"aft": flt(doc.approved_after_delivery_pct),
			"del_days": cint(doc.approved_on_delivery_days),
			"aft_days": cint(doc.approved_after_delivery_days),
		}
		if not (approved["adv"] + approved["del"] + approved["aft"]):
			approved = None  # approved before the terms were recorded

	detail = {
		"kind": "PT",
		"policy": PAYMENT_POLICY,
		"standard": None,
		"requested": requested,
		"approved": approved,
		"reason": doc.custom_payment_terms_reason or "",
		"requested_by": _full_name(doc.requested_by or doc.owner),
		"requested_on": _dt(doc.requested_on or doc.creation),
		"grand_total": flt(doc.grand_total_at_request),
		"quotation": None,
		"items": [],
		"margin_pct": None,
		"items_without_cost": 0,
		"industry": "",
		"history": None,
	}

	timeline = []
	customer = None
	if quotation:
		items, margin_pct, missing = _quotation_items(quotation)
		customer = quotation.party_name if quotation.quotation_to == "Customer" else None
		if flt(quotation.grand_total):
			detail["grand_total"] = flt(quotation.grand_total)
		detail.update({
			"quotation": {
				"name": quotation.name,
				"docstatus": quotation.docstatus,
				"opportunity": quotation.get("opportunity") or "",
				"valid_till": _d(quotation.valid_till),
				"transaction_date": cstr(quotation.transaction_date or ""),
				"expired": bool(quotation.valid_till and getdate(quotation.valid_till) < getdate(nowdate())),
				"net_total": flt(quotation.net_total),
				"tax": flt(quotation.total_taxes_and_charges),
				"grand_total": flt(quotation.grand_total),
			},
			"items": items,
			"margin_pct": margin_pct,
			"items_without_cost": missing,
		})
		timeline.append({"title": "Quotation drafted", "sub": f"{_dt(quotation.creation)} · {_full_name(quotation.owner)}", "state": "done"})

	if customer:
		detail["industry"] = frappe.db.get_value("Customer", customer, "industry") or ""
		detail["history"] = get_payment_history(customer)
		detail["standard"] = get_standard_terms(customer, quotation.company)

	detail["terms_history"] = get_terms_history(doc.quotation, doc.name)

	timeline.append({
		"title": "Custom terms requested",
		"sub": f"{detail['requested_on']} · {detail['requested_by']}",
		"state": "done",
	})
	if rec["status"] == "Pending":
		timeline.append({"title": "Waiting for decision", "sub": "Approve applies the terms to the quotation", "state": "current"})
		timeline.append({"title": "Quote unlocked", "sub": "Status, Submit and PDF", "state": "next"})
	else:
		who = doc.approved_by or doc.modified_by
		timeline.append({
			"title": f"Request {doc.status.lower()}",
			"sub": f"{_dt(doc.approved_on or doc.modified)} · {_full_name(who)}",
			"state": "done" if doc.status == "Approved" else "stopped",
		})
	detail["timeline"] = timeline

	if rec["status"] != "Pending":
		detail["decision"] = {
			"status": doc.status,
			"by": _full_name(doc.approved_by or doc.modified_by),
			"on": _dt(doc.approved_on or doc.modified),
			"remark": doc.remarks or "",
		}

	return detail


# ------------------------------------------------------------------ customer order form


def _sent_for_approval(doctype, name):
	"""(when, who) of the latest move to Waiting For Approval, from the version log."""
	for v in frappe.get_all(
		"Version",
		filters={"ref_doctype": doctype, "docname": name},
		fields=["data", "owner", "creation"],
		order_by="creation desc",
		limit_page_length=50,
	):
		try:
			changed = json.loads(v.data or "{}").get("changed") or []
		except ValueError:
			continue
		if any(len(c) > 2 and c[0] == "workflow_state" and c[2] == "Waiting For Approval" for c in changed):
			return v.creation, v.owner
	return None, None


def _comments(doctype, name):
	return [{
		"by": _full_name(c.owner) or c.comment_by,
		"when": frappe.utils.pretty_date(c.creation),
		"text": strip_html(c.content or "").strip(),
	} for c in frappe.get_all(
		"Comment",
		filters={"comment_type": "Comment", "reference_doctype": doctype, "reference_name": name},
		fields=["owner", "comment_by", "content", "creation"],
		order_by="creation desc",
		limit_page_length=10,
	)]


def get_customer_insight(customer, current_cof=None, this_amount=0.0):
	"""What the approver needs to know about the customer before approving an order.

	Money at risk (overdue, unpaid, other open orders, this order), how the customer pays,
	how big this order is against their usual one, and how their earlier COFs went.
	"""
	if not customer:
		return None
	today = getdate(nowdate())
	history = get_payment_history(customer)

	# unpaid, overdue, oldest overdue and last-12-month billing come from the cached payment history
	unpaid = frappe._dict(
		unpaid=history["unpaid"] if history else 0.0,
		overdue=history["overdue"] if history else 0.0,
		oldest_due=(history["oldest_due"] or None) if history else None,
		billed_12m=history["billed_12m"] if history else 0.0,
	)
	last_payment = frappe.db.get_value(
		"Payment Entry",
		{"party_type": "Customer", "party": customer, "payment_type": "Receive", "docstatus": 1},
		["posting_date", "paid_amount"],
		order_by="posting_date desc, creation desc",
		as_dict=True,
	)
	credit_limit = flt(frappe.db.sql(
		"""SELECT MAX(credit_limit) FROM `tabCustomer Credit Limit`
		WHERE parent = %s AND parenttype = 'Customer'""",
		(customer,),
	)[0][0])

	# earlier COFs counted by the database, one row per workflow state
	by_state = frappe.db.sql(
		"""SELECT COALESCE(NULLIF(workflow_state, ''), 'Draft') AS state, COUNT(*) AS n,
			COALESCE(SUM(grand_total), 0) AS amount,
			SUM(grand_total > 0) AS n_valued, COALESCE(SUM(CASE WHEN grand_total > 0 THEN grand_total END), 0) AS valued
		FROM `tabCustomer Order Form`
		WHERE customer = %s AND name != %s
		GROUP BY COALESCE(NULLIF(workflow_state, ''), 'Draft')""",
		(customer, current_cof or ""),
		as_dict=True,
	)
	closed_states = ("Closed", "Rejected", "Duplicate", "Draft", "Cancelled")
	open_rows = [r for r in by_state if r.state not in closed_states]
	done_rows = [r for r in by_state if r.state in ("Closed", "Approved")]
	n_valued = sum(cint(r.n_valued) for r in done_rows)
	usual = sum(flt(r.valued) for r in done_rows) / n_valued if n_valued else 0.0
	count = lambda state: sum(cint(r.n) for r in by_state if r.state == state)
	rejected = count("Rejected")
	duplicate = count("Duplicate")
	open_count = sum(cint(r.n) for r in open_rows)
	cof_total = sum(cint(r.n) for r in by_state)
	cof_done = sum(cint(r.n) for r in done_rows)

	this_amount = flt(this_amount)
	open_amount = sum(flt(r.amount) for r in open_rows)
	exposure = flt(unpaid.unpaid) + open_amount + this_amount
	oldest_days = date_diff(today, unpaid.oldest_due) if unpaid.oldest_due else 0
	size_x = round(this_amount / usual, 1) if usual and this_amount else None

	reasons = []
	tone = "green"
	if not history:
		tone = "grey"
		reasons.append("New customer, no invoices yet: no payment record to go on.")
	if flt(unpaid.overdue) > 0:
		tone = "red"
		reasons.append(f"Overdue invoices, the oldest {oldest_days} days past due.")
	if credit_limit and exposure > credit_limit:
		tone = "red"
		reasons.append("This order takes the customer over the credit limit.")
	if history and history["on_time_pct"] is not None and history["on_time_pct"] < PAYMENT_POLICY["min_on_time_pct"]:
		tone = "red" if tone == "red" else "amber"
		reasons.append(f"Pays late: only {history['on_time_pct']}% of invoices paid on time.")
	if size_x and size_x >= 2:
		tone = "red" if tone == "red" else "amber"
		reasons.append(f"This order is {size_x}× their usual order.")
	if rejected:
		reasons.append(f"{rejected} earlier COF{'s were' if rejected > 1 else ' was'} rejected.")
	if not reasons:
		reasons.append("Pays on time, nothing overdue, usual order size.")
	headline = {
		"green": "Low risk: safe to approve.",
		"amber": "Some risk: check before approving.",
		"red": "High risk: check before approving.",
		"grey": "New customer: no history to judge.",
	}[tone]

	return {
		"verdict": {"tone": tone, "text": headline, "reasons": reasons},
		"overdue": flt(unpaid.overdue),
		"oldest_days": oldest_days,
		"unpaid": flt(unpaid.unpaid),
		"open_cofs": open_count,
		"open_amount": open_amount,
		"this_amount": this_amount,
		"exposure": exposure,
		"credit_limit": credit_limit or None,
		"on_time_pct": history["on_time_pct"] if history else None,
		"avg_delay": history["avg_delay"] if history else None,
		"last_payment": {"on": _d(last_payment.posting_date), "amount": flt(last_payment.paid_amount),
			"days_ago": date_diff(today, last_payment.posting_date)} if last_payment else None,
		"usual_order": usual or None,
		"size_x": size_x,
		"billed_12m": flt(unpaid.billed_12m),
		"billed_total": history["lifetime_revenue"] if history else 0.0,
		"since": history["since"] if history else None,
		"cof_count": cof_total,
		"cof_done": cof_done,
		"cof_rejected": rejected,
		"cof_duplicate": duplicate,
	}


def get_cof_detail(rec):
	doc = frappe.get_doc("Customer Order Form", rec["id"])
	quotation = None
	if doc.get("quotation_id"):
		quotation = frappe.db.get_value(
			"Quotation", doc.quotation_id,
			["name", "opportunity", "status", "custom_status", "docstatus", "net_total", "total_taxes_and_charges", "grand_total", "creation", "owner"],
			as_dict=True,
		)

	items = []
	sell = buy = orc = 0.0
	missing = 0
	orc_ids = []
	for row in doc.get("items") or []:
		amount = flt(row.amount)
		buying = flt(row.get("purchase_amount")) or flt(row.get("purchase_rate")) * flt(row.qty)
		orc_amount = flt(row.get("orc_amount"))
		sell += amount
		buy += buying
		orc += orc_amount
		if not buying:
			missing += 1
		if row.get("orc_id") and row.orc_id not in orc_ids:
			orc_ids.append(row.orc_id)
		items.append({
			"code": row.item_code,
			"name": row.item_name or row.item_code,
			"brand": row.brand or "",
			"type": row.get("opportunity_type") or "",
			"qty": flt(row.qty),
			"sell": amount,
			"buy": buying or None,
			"orc": orc_amount or None,
			"margin": amount - buying - orc_amount if buying else None,
		})

	# Totals only from the COF itself: a COF saved without totals shows 0, never the quotation's.
	# Net total is the COF's own "total" field (amount before tax). Nothing is taken from the quotation.
	totals = {
		"net": flt(doc.get("total")),
		"tax": flt(doc.total_taxes_and_charges),
		"grand": flt(doc.grand_total),
		"source": "",
	}

	# Exactly the COF's own payment schedule, as saved on it: nothing from the quotation, nothing estimated.
	terms = [{
		"term": cstr(ps.payment_term),
		"label": strip_html(cstr(ps.description)).strip(),
		"due_date": _d(ps.due_date),
		"portion": flt(ps.invoice_portion),
		"amount": flt(ps.payment_amount),
	} for ps in (doc.get("payment_schedule") or [])]

	links = []
	if quotation:
		status = quotation.custom_status or quotation.status or ""
		links.append({"tag": "QTN", "doctype": "Quotation", "id": quotation.name, "status": status})
		if quotation.opportunity:
			links.append({
				"tag": "OPP", "doctype": "Opportunity", "id": quotation.opportunity,
				"status": frappe.db.get_value("Opportunity", quotation.opportunity, "status") or "",
			})
	for name in set(orc_ids) | set(frappe.get_all("ORC List", filters={"cof_id": doc.name}, pluck="name")):
		state = frappe.db.get_value("ORC List", name, ["workflow_state", "status"], as_dict=True)
		if state:
			links.append({"tag": "ORC", "doctype": "ORC List", "id": name, "status": state.workflow_state or state.status or ""})

	state = doc.workflow_state or doc.status
	sent_on, sent_by = _sent_for_approval(doc.doctype, doc.name)
	timeline = []
	if quotation:
		timeline.append({"title": f"Quotation {quotation.name} created", "sub": f"{_dt(quotation.creation)} · {_full_name(quotation.owner)}", "state": "done"})
	timeline.append({"title": "COF created", "sub": f"{_dt(doc.creation)} · {_full_name(doc.owner)}", "state": "done"})
	if sent_on:
		timeline.append({"title": "Sent for approval", "sub": f"{_dt(sent_on)} · {_full_name(sent_by)}", "state": "done"})
	if state == "Waiting For Approval":
		timeline.append({"title": "Waiting for decision", "sub": "Approve submits the COF", "state": "current"})
	else:
		timeline.append({
			"title": f"COF {cstr(state).lower()}",
			"sub": f"Last updated {_dt(doc.modified)} · {_full_name(doc.modified_by)}",
			"state": "stopped" if state == "Rejected" else "done",
		})

	margin = sell - buy - orc if items and not missing else None
	return {
		"kind": "COF",
		"workflow_state": state,
		"opportunity": (quotation.opportunity if quotation else "") or "",
		"raised_by": _full_name(doc.owner),
		"raised_on": _d(doc.creation),
		"items": items,
		"items_without_cost": missing,
		"total_sell": sell,
		"total_buy": buy or None,
		"total_orc": orc,
		"margin": margin,
		"margin_pct": round(margin / sell * 100, 1) if margin is not None and sell else None,
		"totals": totals,
		"terms": terms,
		"links": links,
		"timeline": timeline,
		"comments": _comments(doc.doctype, doc.name),
		"insight": get_customer_insight(doc.get("customer"), doc.name, flt(doc.grand_total) or sell),
	}


# ------------------------------------------------------------------ ORC


def get_orc_detail(rec, records):
	doc = frappe.get_doc("ORC List", rec["id"])
	by_name, by_code = _opportunity_items(doc.opportunity_id)

	items = []
	sell = buy = orc = 0.0
	missing = from_spq = 0
	for row in doc.get("items") or []:
		qty = flt(row.qty)
		amount = flt(row.amount)
		commission = flt(row.commission_amount)
		buying = flt(row.purchase_amount)
		if not buying:
			# Many ORC items are saved without a cost; the SPQ on the opportunity has it
			buying = _spq_rate(_opportunity_item_for(row, by_name, by_code)) * qty
			from_spq += 1 if buying else 0
		sell += amount
		buy += buying
		orc += commission
		missing += 0 if buying else 1
		items.append({
			"code": row.item_code,
			"name": row.item_name or row.item_code,
			"brand": row.brand or "",
			"type": row.opportunity_type or "",
			"qty": qty,
			"sell": amount,
			"buy": buying or None,
			"commission_type": row.commission_type or "",
			"rate_value": flt(row.rate_value),
			"orc": commission,
			"margin": amount - buying - commission if buying else None,
		})

	gross = flt(doc.sub_total) or orc
	tds = flt(doc.tds_tax)
	payable = flt(doc.grand_total)
	calculated = not payable and gross > 0
	if calculated:
		payable = gross - tds

	links = []
	if doc.opportunity_id:
		links.append({
			"tag": "OPP", "doctype": "Opportunity", "id": doc.opportunity_id,
			"status": frappe.db.get_value("Opportunity", doc.opportunity_id, "status") or "",
		})
	if doc.cof_id:
		cof = frappe.db.get_value("Customer Order Form", doc.cof_id, ["workflow_state", "status"], as_dict=True) or {}
		links.append({"tag": "COF", "doctype": "Customer Order Form", "id": doc.cof_id, "status": cof.get("workflow_state") or cof.get("status") or ""})

	state = doc.workflow_state or doc.status
	sent_on, sent_by = _sent_for_approval(doc.doctype, doc.name)
	timeline = [{"title": "ORC created", "sub": f"{_dt(doc.creation)} · {_full_name(doc.owner)}", "state": "done"}]
	if sent_on:
		timeline.append({"title": "Sent for approval", "sub": f"{_dt(sent_on)} · {_full_name(sent_by)}", "state": "done"})
	if rec["status"] == "Pending":
		timeline.append({"title": "Waiting for decision", "sub": "Approve submits the ORC", "state": "current"})
		timeline.append({"title": "Payout", "sub": "Accounts pays the partner", "state": "next"})
	else:
		timeline.append({
			"title": f"ORC {cstr(state).lower()}",
			"sub": f"Last updated {_dt(doc.modified)} · {_full_name(doc.modified_by)}",
			"state": "stopped" if rec["status"] == "Rejected" else "done",
		})

	comments = _comments(doc.doctype, doc.name)
	for note in doc.get("notes") or []:
		comments.append({
			"by": _full_name(note.added_by),
			"when": frappe.utils.pretty_date(note.added_on) if note.added_on else "",
			"text": strip_html(note.note or "").strip(),
		})

	# Other ORCs of this partner or opportunity, limited to the ones this user can already see
	visible = [r["id"] for r in records if r["doctype"] == "ORC List" and r["id"] != doc.name]
	others = []
	if visible:
		or_filters = [["sales_partner", "=", doc.sales_partner or ""]]
		if doc.opportunity_id:
			or_filters.append(["opportunity_id", "=", doc.opportunity_id])
		for r in frappe.get_all(
			"ORC List",
			filters={"name": ["in", visible]},
			or_filters=or_filters,
			fields=["name", "customer_name", "opportunity_id", "workflow_state", "status", "grand_total", "creation"],
			order_by="creation desc",
			limit_page_length=0,
		):
			others.append({
				"id": r.name,
				"customer": r.customer_name or "",
				"amount": flt(r.grand_total),
				"when": formatdate(r.creation, "MMM yyyy"),
				"status": r.workflow_state or r.status or "",
				"same_opportunity": bool(doc.opportunity_id and r.opportunity_id == doc.opportunity_id),
			})
	others.sort(key=lambda o: not o["same_opportunity"])

	margin = sell - buy - gross if items and not missing else None
	return {
		"kind": "ORC",
		"workflow_state": state,
		"partner": doc.sales_partner or "",
		"contact": doc.contact_person or "",
		"pan": doc.pan_number or "",
		"company": doc.company or "",
		"opportunity": doc.opportunity_id or "",
		"raised_by": _full_name(doc.owner),
		"raised_on": _d(doc.creation),
		"items": items,
		"items_without_cost": missing,
		"items_cost_from_spq": from_spq,
		"total_sell": sell,
		"total_buy": buy or None,
		"gross": gross,
		"tds": tds,
		"payable": payable,
		"payable_calculated": calculated,
		"margin_before": margin + gross if margin is not None else None,
		"margin": margin,
		"margin_pct": round(margin / sell * 100, 1) if margin is not None and sell else None,
		"same_opportunity_count": len([o for o in others if o["same_opportunity"]]),
		"other_count": len(others),
		"others": others[:5],
		"links": links,
		"timeline": timeline,
		"comments": comments,
	}


# ------------------------------------------------------------------ entry point


def build_detail(rec, records):
	"""Extra data for one accessible record, or None when the type has no dedicated view."""
	if rec["doctype"] == "Payment Terms Approval":
		detail = get_payment_terms_detail(rec)
	elif rec["doctype"] == "Customer Order Form":
		detail = get_cof_detail(rec)
	elif rec["doctype"] == "ORC List":
		detail = get_orc_detail(rec, records)
	else:
		return None

	return detail
