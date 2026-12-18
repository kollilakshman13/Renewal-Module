import json
from collections import defaultdict
from datetime import timedelta

import frappe
from frappe.utils import add_days, flt, getdate, nowdate

from renewal_module.custom_module.page.opportunity_dashboard.opportunity_dashboard import (
	_fmt_inr,
	_get_all_period_labels,
	_get_period_info,
)
from renewal_module.custom_module.page.orc_dashboard.orc_dashboard import (
	_bucket_key,
	_bucket_label,
	_buckets,
	_grans_for,
	_ranked,
)
from renewal_module.custom_module.page.supplier_quotation_report.supplier_quotation_report import (
	NO_SALES_PERSON,
	SALES_PERSON_SQL,
)
from renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_ import get_user_sq_permission
from renewal_module.custom_module.sales_person_scope import dropdown_options

# Same status as the Supplier Quotation Report. ERPNext marks drafts "Expired" too once Valid Till
# passes, so the status field can't be trusted; it is worked out from docstatus and Valid Till:
#   Draft     = not submitted (docstatus 0)
#   Submitted = submitted and still valid (Valid Till today or later, or not set)
#   Expired   = submitted and Valid Till has passed
# Cancelled quotations (docstatus 2) are left out, as on the report.
STATUSES = ["Draft", "Submitted", "Expired"]
STATUS_SQL = """(CASE
	WHEN sq.docstatus = 0 THEN 'Draft'
	WHEN sq.valid_till IS NULL OR sq.valid_till >= %(today)s THEN 'Submitted'
	ELSE 'Expired'
END)"""
# Brand of a quotation line: its own, else the Item's (same as the report)
BRAND_SQL = "COALESCE(NULLIF(sqi.brand, ''), NULLIF(it.brand, ''), 'No Brand')"
# Sales person of the quotation (from its linked Opportunity), as a value usable in a WHERE / SELECT
SP_OF_SQ = f"""IFNULL((SELECT {SALES_PERSON_SQL} FROM `tabOpportunity` opp WHERE opp.name = sq.opportunity), %(no_sp)s)"""
GRAN_LABEL = {"d": "Daily", "w": "Weekly", "m": "Monthly", "q": "Quarterly"}
EXPIRING_DAYS = 15  # same window as the report's "Expiring soon" alert


def _check_access():
	if not frappe.has_permission("Supplier Quotation", "read"):
		frappe.throw("Not permitted to view Supplier Quotations", frappe.PermissionError)


def _perm():
	"""Row visibility, same as the Supplier Quote List v3 page and the Supplier Quotation Report.
	Returns " and (...)" or ""."""
	cond = get_user_sq_permission(frappe.session.user, "sq")
	return f" and ({cond})" if cond else ""


def _as_list(val):
	if not val:
		return []
	if isinstance(val, str):
		try:
			val = json.loads(val)
		except ValueError:
			val = [val]
	return [v for v in val if v]


@frappe.whitelist()
def get_dashboard_meta():
	_check_access()
	suppliers = frappe.db.sql_list(
		f"""select sq.supplier from `tabSupplier Quotation` sq
		where sq.docstatus < 2 and ifnull(sq.supplier, '') != ''{_perm()}
		group by sq.supplier order by sum(sq.base_grand_total) desc"""
	)
	brands = frappe.db.sql_list(
		f"""select {BRAND_SQL} as brand from `tabSupplier Quotation Item` sqi
		join `tabSupplier Quotation` sq on sq.name = sqi.parent
		left join `tabItem` it on it.name = sqi.item_code
		where sq.docstatus < 2{_perm()}
		group by brand order by sum(sqi.base_net_amount) desc"""
	)
	sales_persons = frappe.db.sql_list(
		f"""select {SP_OF_SQ} as sp from `tabSupplier Quotation` sq
		where sq.docstatus < 2{_perm()}
		group by sp order by sp = %(no_sp)s, sum(sq.base_grand_total) desc""",
		{"no_sp": NO_SALES_PERSON},
	)
	return {
		"suppliers": suppliers,
		"brands": brands,
		# only the user's own sales person and the ones below it, unless they see every quotation
		"sales_persons": dropdown_options(get_user_sq_permission(frappe.session.user, "sq"), sales_persons),
		"statuses": STATUSES,
		"period_labels": _get_all_period_labels(),
	}


# ---------- data ----------

def _filters(suppliers, brands, status, vals, sales_persons=None):
	"""Supplier / brand / status / sales person conditions shared by the period rows and the all-time actions."""
	cond = ""
	vals["no_sp"] = NO_SALES_PERSON
	if sales_persons:
		cond += f" and {SP_OF_SQ} in %(sales_persons)s"
		vals["sales_persons"] = tuple(sales_persons)
	if suppliers:
		cond += " and sq.supplier in %(suppliers)s"
		vals["suppliers"] = tuple(suppliers)
	if status in STATUSES:
		cond += f" and {STATUS_SQL} = %(status)s"
		vals["status"] = status
	if brands:
		cond += f""" and exists (select 1 from `tabSupplier Quotation Item` sqi
			left join `tabItem` it on it.name = sqi.item_code
			where sqi.parent = sq.name and {BRAND_SQL} in %(brands)s)"""
		vals["brands"] = tuple(brands)
	return cond


def _sq_rows(start, end, suppliers, brands, status, today, sales_persons=None):
	vals = {"start": start, "end": end, "today": today}
	cond = _filters(suppliers, brands, status, vals, sales_persons)
	return frappe.db.sql(
		f"""select sq.name, sq.transaction_date as d, sq.valid_till, {STATUS_SQL} as status,
			sq.supplier, ifnull(sq.opportunity, '') as opportunity, {SP_OF_SQ} as sales_person,
			ifnull(sq.base_grand_total, 0) as value
		from `tabSupplier Quotation` sq
		where sq.docstatus < 2 and sq.transaction_date between %(start)s and %(end)s{cond}{_perm()}""",
		vals,
		as_dict=True,
	)


def _item_rows(names, brands):
	"""Lines of these quotations (only the chosen brands' lines when a brand filter is on)."""
	if not names:
		return []
	vals = {"names": tuple(names)}
	cond = "sqi.parent in %(names)s"
	if brands:
		cond += f" and {BRAND_SQL} in %(brands)s"
		vals["brands"] = tuple(brands)
	return frappe.db.sql(
		f"""select {BRAND_SQL} as brand,
			COALESCE(NULLIF(sqi.item_group, ''), 'No Item Group') as item_group,
			ifnull(sqi.base_net_amount, 0) as amount
		from `tabSupplier Quotation Item` sqi
		left join `tabItem` it on it.name = sqi.item_code
		where {cond}""",
		vals,
		as_dict=True,
	)


def _actions(suppliers, brands, today, sales_persons=None):
	"""Live, all-time view: what needs someone's attention today (the period filter does not apply)."""
	vals = {"today": today, "soon": add_days(today, EXPIRING_DAYS)}
	base = "sq.docstatus < 2" + _filters(suppliers, brands, None, vals, sales_persons) + _perm()

	def agg(extra):
		r = frappe.db.sql(
			f"""select count(*) as n, ifnull(sum(sq.base_grand_total), 0) as v
			from `tabSupplier Quotation` sq where {base} and {extra}""",
			vals,
			as_dict=True,
		)[0]
		return {"count": r.n, "amount": _fmt_inr(r.v)}

	stale = agg("sq.docstatus = 0 and sq.valid_till < %(today)s")
	open_drafts = agg("sq.docstatus = 0 and (sq.valid_till is null or sq.valid_till >= %(today)s)")
	expiring = agg("sq.docstatus = 1 and sq.valid_till between %(today)s and %(soon)s")
	nxt = frappe.db.sql(
		f"""select sq.name, sq.supplier, sq.valid_till, ifnull(sq.base_grand_total, 0) as v
		from `tabSupplier Quotation` sq
		where {base} and sq.docstatus = 0 and sq.valid_till >= %(today)s
		order by sq.valid_till, sq.name limit 1""",
		vals,
		as_dict=True,
	)
	if nxt:
		n = nxt[0]
		days = (getdate(n.valid_till) - getdate(today)).days
		when = "expires today" if days == 0 else "expires tomorrow" if days == 1 else f"expires in {days} days"
		open_drafts["next"] = f"{n.name} ({n.supplier}, {_fmt_inr(n.v)}) {when}"
	return {"stale": stale, "drafts": open_drafts, "expiring": expiring, "expiring_days": EXPIRING_DAYS}


def _links(suppliers, brands, today, sales_persons=None):
	"""All time: how many quotations are tied to the rest of the sales flow."""
	vals = {"today": today}
	base = "sq.docstatus < 2" + _filters(suppliers, brands, None, vals, sales_persons) + _perm()
	r = frappe.db.sql(
		f"""select count(*) as n,
			sum(ifnull(sq.opportunity, '') != '') as opp,
			sum(ifnull(sq.quotation_id, '') != '') as quo,
			sum(ifnull(sq.cof_id, '') != '') as cof,
			sum(exists (select 1 from `tabPurchase Order Item` poi
				join `tabPurchase Order` po on po.name = poi.parent and po.docstatus < 2
				where poi.supplier_quotation = sq.name)) as po
		from `tabSupplier Quotation` sq where {base}""",
		vals,
		as_dict=True,
	)[0]
	total = r.n or 0

	def row(name, n, warn=False):
		n = int(n or 0)
		share = n / total * 100 if total else 0
		return {"name": name, "count": n, "share": f"{share:.1f}%", "w": max(1 if n else 0, round(share)), "warn": warn}

	return {
		"total": total,
		"rows": [
			row("Linked to Opportunity", r.opp),
			row("Linked to customer Quotation", r.quo),
			row("Linked to Customer Order Form", r.cof),
			row("Converted to Purchase Order", r.po, warn=True),
		],
	}


@frappe.whitelist()
def get_dashboard_data(period="This Month", suppliers=None, brands=None, status="All", from_date=None, to_date=None, sales_persons=None):
	_check_access()
	suppliers, brands, sales_persons = _as_list(suppliers), _as_list(brands), _as_list(sales_persons)
	today = getdate(nowdate())
	pinfo = _get_period_info(period, from_date=from_date, to_date=to_date)
	start, end = pinfo["start_date"], pinfo["end_date"]

	rows = _sq_rows(start, end, suppliers, brands, status, today, sales_persons)
	items = _item_rows([r.name for r in rows], brands)

	# Status split
	stat = {s: [0, 0.0] for s in STATUSES}
	for r in rows:
		stat[r.status][0] += 1
		stat[r.status][1] += flt(r.value)
	total_n = len(rows)
	total_v = sum(flt(r.value) for r in rows)

	# Rankings: suppliers on the quotation's grand total, brands / item groups on line net amounts
	sup_acc, brand_acc, group_acc, sp_acc = (defaultdict(lambda: [0.0, 0]) for _ in range(4))
	for r in rows:
		sup_acc[r.supplier or "(no supplier)"][0] += flt(r.value)
		sup_acc[r.supplier or "(no supplier)"][1] += 1
		sp_acc[r.sales_person][0] += flt(r.value)
		sp_acc[r.sales_person][1] += 1
	for i in items:
		for acc, key in ((brand_acc, i.brand), (group_acc, i.item_group)):
			acc[key][0] += flt(i.amount)
			acc[key][1] += 1

	# Competition: opportunities in the period quoted by 2+ different suppliers
	opp_sups = defaultdict(set)
	for r in rows:
		if r.opportunity:
			opp_sups[r.opportunity].add(r.supplier)
	multi = sum(1 for s in opp_sups.values() if len(s) > 1)

	# Validity: days from quotation date to Valid Till
	spans = [(getdate(r.valid_till) - getdate(r.d)).days for r in rows if r.valid_till and r.d]
	avg_valid = round(sum(spans) / len(spans)) if spans else None

	# Chart
	days = (end - start).days + 1
	grans = _grans_for(days)
	series = {}
	for g in grans:
		keys = _buckets(start, end, g)
		agg = {k: [0.0, 0] for k in keys}
		for r in rows:
			k = _bucket_key(getdate(r.d), g)
			if k in agg:
				agg[k][0] += flt(r.value)
				agg[k][1] += 1
		ordered = list(agg.items())
		series[g] = []
		for idx, (k, v) in enumerate(ordered):
			# Each bar's own date range (clipped to the period), so a click can open just those quotations
			b_end = ordered[idx + 1][0] - timedelta(days=1) if idx + 1 < len(ordered) else end
			series[g].append({
				"label": _bucket_label(k, g, days > 400),
				"value": flt(v[0], 2),
				"value_fmt": _fmt_inr(v[0]),
				"count": v[1],
				"from": str(max(k, start)),
				"to": str(min(b_end, end)),
			})

	last = frappe.db.sql(
		f"""select sq.name, sq.transaction_date from `tabSupplier Quotation` sq
		where sq.docstatus < 2{_perm()} order by sq.transaction_date desc, sq.name desc limit 1""",
		{},
		as_dict=True,
	)

	def pct(a, b):
		return f"{a / b * 100:.1f}%" if b else "–"

	return {
		"status": "success",
		"period_sub": pinfo["sub"],
		"period_start": str(start),
		"period_end": str(end),
		"period_labels": pinfo["period_labels"],
		"last_sq": f"{getdate(last[0].transaction_date).strftime('%d %b %Y')} ({last[0].name})" if last else None,
		"kpis": {
			"count": total_n,
			"suppliers": len({r.supplier for r in rows if r.supplier}),
			"sales_persons": len({r.sales_person for r in rows if r.sales_person != NO_SALES_PERSON}),
			"value": _fmt_inr(total_v),
			"avg": _fmt_inr(total_v / total_n) if total_n else "–",
			"draft": stat["Draft"][0],
			"draft_amt": _fmt_inr(stat["Draft"][1]),
			"submitted": stat["Submitted"][0],
			"submitted_amt": _fmt_inr(stat["Submitted"][1]),
			"expired": stat["Expired"][0],
			"expired_pct": pct(stat["Expired"][0], total_n),
			"competition": pct(multi, len(opp_sups)),
			"multi": multi,
			"opps": len(opp_sups),
		},
		"grans": [{"key": g, "label": GRAN_LABEL[g]} for g in grans],
		"series": series,
		"stat": [
			{
				"name": s,
				"count": v[0],
				"amount": _fmt_inr(v[1]),
				"pct": round(v[0] / total_n * 100, 1) if total_n else 0,
			}
			for s, v in stat.items()
		],
		"avg_validity": f"{avg_valid} days" if avg_valid is not None else "–",
		"suppliers": _ranked(sup_acc, 8),
		"brands": _ranked(brand_acc, 8),
		"groups": _ranked(group_acc, 8),
		"sales_persons": _ranked(sp_acc, 8),
		"actions": _actions(suppliers, brands, today, sales_persons),
		"links": _links(suppliers, brands, today, sales_persons),
		"today": str(today),
	}
