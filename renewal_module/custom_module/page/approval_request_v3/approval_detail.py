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


def get_payment_history(customer):
	"""Payment behaviour from submitted Sales Invoices. None when the customer has no invoices."""
	if not customer:
		return None

	rows = frappe.db.sql(
		"""
		SELECT si.name, si.posting_date, COALESCE(si.due_date, si.posting_date) AS due_date,
			si.base_grand_total, si.outstanding_amount,
			GREATEST(
				COALESCE((SELECT MAX(pe.posting_date)
					FROM `tabPayment Entry Reference` per
					INNER JOIN `tabPayment Entry` pe ON pe.name = per.parent
					WHERE pe.docstatus = 1 AND per.reference_doctype = 'Sales Invoice' AND per.reference_name = si.name), '1900-01-01'),
				COALESCE((SELECT MAX(je.posting_date)
					FROM `tabJournal Entry Account` jea
					INNER JOIN `tabJournal Entry` je ON je.name = jea.parent
					WHERE je.docstatus = 1 AND jea.reference_type = 'Sales Invoice' AND jea.reference_name = si.name), '1900-01-01')
			) AS paid_on
		FROM `tabSales Invoice` si
		WHERE si.customer = %s AND si.docstatus = 1 AND si.is_return = 0
		ORDER BY si.posting_date DESC, si.creation DESC
		""",
		(customer,),
		as_dict=True,
	)
	if not rows:
		return None

	today = getdate(nowdate())
	overdue = 0.0
	settled_delays = []
	on_time = judged = 0
	recent = []

	for r in rows:
		due = getdate(r.due_date)
		is_open = flt(r.outstanding_amount) > 0.5
		paid_on = getdate(r.paid_on)
		days_late = None

		if is_open:
			if due < today:
				overdue += flt(r.outstanding_amount)
				days_late = date_diff(today, due)
		elif paid_on.year > 1900:
			days_late = max(0, date_diff(paid_on, due))
			settled_delays.append(days_late)

		if days_late is None:
			continue  # not due yet, or settled without a payment date
		judged += 1
		if days_late == 0:
			on_time += 1
		if len(recent) < 8:
			recent.append({"invoice": r.name, "days_late": days_late, "open": is_open})

	recent.reverse()
	return {
		"lifetime_revenue": sum(flt(r.base_grand_total) for r in rows),
		"invoice_count": len(rows),
		"on_time_pct": round(on_time * 100.0 / judged) if judged else None,
		"avg_delay": round(sum(settled_delays) / len(settled_delays)) if settled_delays else None,
		"overdue": overdue,
		"recent": recent,
		"since": getdate(rows[-1].posting_date).year,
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

	# Some COFs are saved without totals. The linked quotation has them when its net total is the same.
	totals = {"net": flt(doc.net_total), "tax": flt(doc.total_taxes_and_charges), "grand": flt(doc.grand_total), "source": ""}
	if not totals["grand"]:
		if quotation and flt(quotation.grand_total) and abs(flt(quotation.net_total) - sell) < 1:
			totals = {
				"net": flt(quotation.net_total), "tax": flt(quotation.total_taxes_and_charges),
				"grand": flt(quotation.grand_total), "source": quotation.name,
			}
		else:
			totals = {"net": sell, "tax": None, "grand": None, "source": "items"}

	schedule = doc.get("payment_schedule") or []
	if not schedule and quotation:
		schedule = frappe.get_all(
			"Payment Schedule",
			filters={"parent": quotation.name, "parenttype": "Quotation"},
			fields=["description", "payment_term", "invoice_portion", "payment_amount"],
			order_by="idx asc",
		)
	terms = [{
		"label": strip_html(cstr(ps.get("description") or ps.get("payment_term") or "Payment")),
		"portion": flt(ps.get("invoice_portion")),
		"amount": flt(ps.get("payment_amount")) or flt(totals["grand"]) * flt(ps.get("invoice_portion")) / 100,
	} for ps in schedule]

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
