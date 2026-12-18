import json
from collections import defaultdict
from datetime import timedelta

import frappe
from frappe.utils import flt, getdate, nowdate

from renewal_module.custom_module.page.orc_list_v3.orc_list_v3 import get_user_orc_permission
from renewal_module.custom_module.page.orc_list_report.orc_list_report import ORC_SP_SQL
from renewal_module.custom_module.page.supplier_quotation_report.supplier_quotation_report import NO_SALES_PERSON
from renewal_module.custom_module.sales_person_scope import dropdown_options
from renewal_module.custom_module.page.opportunity_dashboard.opportunity_dashboard import (
	_fmt_inr,
	_get_all_period_labels,
	_get_period_info,
)

STATUSES = ["Open", "Approved", "Waiting For Payment", "Payout", "Closed", "Duplicate"]
PENDING = ("Open", "Approved", "Waiting For Payment", "Payout")
GRAN_LABEL = {"d": "Daily", "w": "Weekly", "m": "Monthly", "q": "Quarterly"}


def _check_access():
	if not frappe.has_permission("ORC List", "read"):
		frappe.throw("Not permitted to view ORC List", frappe.PermissionError)


def _perm(alias="o"):
	"""Row visibility, same as the ORC List v3 page and the ORC List Report (own, team, reports-to...),
	so the dashboard never counts ORCs the user can't open there. Returns " and (...)" or ""."""
	cond = get_user_orc_permission(frappe.session.user, alias)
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
	partners = frappe.db.sql_list(
		f"""select o.sales_partner from `tabORC List` o
		where ifnull(o.sales_partner, '') != '' and o.docstatus < 2{_perm()}
		group by o.sales_partner order by sum(o.sub_total) desc"""
	)
	brands = frappe.db.sql_list(
		f"""select i.brand from `tabORC Item` i
		join `tabORC List` o on o.name = i.parent and i.parenttype = 'ORC List'
		where ifnull(i.brand, '') != '' and o.docstatus < 2{_perm()}
		group by i.brand order by sum(i.commission_amount) desc"""
	)
	sales_persons = frappe.db.sql_list(
		f"""select {ORC_SP_SQL} as sp from `tabORC List` o where o.docstatus < 2{_perm()}
		group by sp order by sp = '{NO_SALES_PERSON}', sum(o.sub_total) desc"""
	)
	return {
		"partners": partners,
		"brands": brands,
		# only the user's own sales person and the ones below it, unless they see every ORC
		"sales_persons": dropdown_options(get_user_orc_permission(frappe.session.user, "o"), sales_persons),
		"statuses": STATUSES,
		"period_labels": _get_all_period_labels(),
	}


# ---------- chart buckets ----------

def _qstart(d):
	return d.replace(month=(d.month - 1) // 3 * 3 + 1, day=1)


def _add_months(d, n):
	y, m = divmod(d.month - 1 + n, 12)
	return d.replace(year=d.year + y, month=m + 1, day=1)


def _bucket_key(d, g):
	if g == "d":
		return d
	if g == "w":
		return d - timedelta(days=d.weekday())
	if g == "m":
		return d.replace(day=1)
	return _qstart(d)


def _buckets(start, end, g):
	out, d = [], _bucket_key(start, g)
	while d <= end:
		out.append(d)
		if g == "d":
			d = d + timedelta(days=1)
		elif g == "w":
			d = d + timedelta(days=7)
		else:
			d = _add_months(d, 1 if g == "m" else 3)
	return out


def _bucket_label(d, g, long_range):
	if g == "d":
		return str(d.day)
	if g == "w":
		return d.strftime("%d %b")
	if g == "m":
		return d.strftime("%b %y") if long_range else d.strftime("%b")
	return "Q%d %s" % ((d.month - 1) // 3 + 1, d.strftime("%y"))


def _grans_for(days):
	if days <= 10:
		return ["d"]
	if days <= 45:
		return ["d", "w"]
	if days <= 100:
		return ["w", "m"]
	if days <= 200:
		return ["m", "w"]
	if days <= 400:
		return ["m", "q"]
	return ["q", "m"]


# ---------- data ----------

def _sp_cond(sales_persons, vals):
	"""" and <ORC sales person> in (...)" or ""."""
	if not sales_persons:
		return ""
	vals["sales_persons"] = tuple(sales_persons)
	return f" and {ORC_SP_SQL} in %(sales_persons)s"


def _orc_rows(start, end, partners, brands, status, sales_persons=None):
	cond = ["o.docstatus < 2", "date(o.creation) between %(start)s and %(end)s"]
	vals = {"start": start, "end": end}
	sp = _sp_cond(sales_persons, vals)
	if sp:
		cond.append(sp[5:])
	if partners:
		cond.append("o.sales_partner in %(partners)s")
		vals["partners"] = tuple(partners)
	if status and status != "All":
		cond.append("o.status = %(status)s")
		vals["status"] = status
	if brands:
		cond.append(
			"""exists (select 1 from `tabORC Item` bi where bi.parent = o.name
			and bi.parenttype = 'ORC List' and bi.brand in %(brands)s)"""
		)
		vals["brands"] = tuple(brands)
	return frappe.db.sql(
		f"""select o.name, date(o.creation) as d, o.status, ifnull(o.sales_partner, '') as partner,
			ifnull(o.customer_name, '') as customer, ifnull(o.sub_total, 0) as sub_total,
			{ORC_SP_SQL} as sales_person,
			ifnull(o.tds_tax, 0) as tds, ifnull(o.grand_total, 0) as grand_total
		from `tabORC List` o where {' and '.join(cond)}{_perm()}""",
		vals,
		as_dict=True,
	)


def _item_rows(names, brands):
	if not names:
		return []
	cond = "i.parent in %(names)s and i.parenttype = 'ORC List'"
	vals = {"names": tuple(names)}
	if brands:
		cond += " and i.brand in %(brands)s"
		vals["brands"] = tuple(brands)
	return frappe.db.sql(
		f"""select i.parent, ifnull(nullif(i.brand, ''), '(no brand)') as brand,
			ifnull(nullif(i.item_group, ''), '(no group)') as item_group,
			ifnull(nullif(i.commission_type, ''), '(not set)') as commission_type,
			ifnull(i.commission_amount, 0) as commission, ifnull(i.base_amount, 0) as deal,
			ifnull(i.margin, 0) as margin
		from `tabORC Item` i where {cond}""",
		vals,
		as_dict=True,
	)


def _ranked(acc, limit):
	rows = sorted(acc.items(), key=lambda kv: -kv[1][0])
	total = sum(v[0] for _, v in rows) or 1
	top = rows[0][1][0] if rows and rows[0][1][0] else 1
	return [
		{
			"name": name,
			"value": flt(v[0], 2),
			"value_fmt": _fmt_inr(v[0]),
			"count": v[1],
			"share": round(v[0] / total * 100),
			"w": max(1, round(v[0] / top * 100)) if v[0] else 0,
		}
		for name, v in rows[:limit]
	]


def _actions(partners, sales_persons=None):
	"""Live, all-time view: what is waiting on someone today (period filter does not apply)."""
	vals = {}
	cond = "o.docstatus < 2" + _perm() + _sp_cond(sales_persons, vals)
	if partners:
		cond += " and o.sales_partner in %(partners)s"
		vals["partners"] = tuple(partners)
	by_status = {
		r.status: r
		for r in frappe.db.sql(
			f"""select o.status, count(*) as n, ifnull(sum(o.grand_total), 0) as amt
			from `tabORC List` o where {cond} group by o.status""",
			vals,
			as_dict=True,
		)
	}

	def st(s):
		r = by_status.get(s)
		return {"count": r.n if r else 0, "amount": _fmt_inr(r.amt if r else 0)}

	pcond = "parenttype = 'Sales Partner'"
	if partners:
		pcond += " and parent in %(partners)s"
	elif _perm() or sales_persons:
		# Restricted users / a sales person filter: only the partners on those ORCs
		pcond += f""" and parent in (select o.sales_partner from `tabORC List` o
			where o.docstatus < 2 and ifnull(o.sales_partner, '') != ''{_perm()}{_sp_cond(sales_persons, vals)})"""
	inv = frappe.db.sql(
		f"""select count(*) as n, ifnull(sum(outstanding_amount > 0), 0) as unpaid,
			ifnull(sum(amount), 0) as amount, ifnull(sum(outstanding_amount), 0) as outstanding,
			count(distinct parent) as partners
		from `tabInvoice Outstanding` where {pcond}""",
		vals,
		as_dict=True,
	)[0]
	led = frappe.db.sql(
		f"""select count(*) as n, ifnull(sum(paid_amount), 0) as paid,
			ifnull(sum(outstanding_amount), 0) as outstanding
		from `tabTransaction Details` where {pcond}""",
		vals,
		as_dict=True,
	)[0]
	led_total = flt(led.paid) + flt(led.outstanding)
	return {
		"approved": st("Approved"),
		"waiting": st("Waiting For Payment"),
		"payout": st("Payout"),
		"open": st("Open"),
		"duplicate": st("Duplicate"),
		"invoices": {
			"count": inv.n,
			"unpaid": int(inv.unpaid),
			"partners": inv.partners,
			"amount": _fmt_inr(inv.amount),
			"outstanding": _fmt_inr(inv.outstanding),
			"pct": round(flt(inv.outstanding) / flt(inv.amount) * 100) if flt(inv.amount) else 0,
		},
		"ledger": {
			"count": led.n,
			"paid": _fmt_inr(led.paid),
			"outstanding": _fmt_inr(led.outstanding),
			"total": _fmt_inr(led_total),
			"pct": round(flt(led.paid) / led_total * 100, 1) if led_total else 0,
		},
	}


@frappe.whitelist()
def get_dashboard_data(period="This Month", partners=None, brands=None, status="All", from_date=None, to_date=None, sales_persons=None):
	_check_access()
	partners, brands, sales_persons = _as_list(partners), _as_list(brands), _as_list(sales_persons)
	pinfo = _get_period_info(period, from_date=from_date, to_date=to_date)
	start, end = pinfo["start_date"], pinfo["end_date"]

	rows = _orc_rows(start, end, partners, brands, status, sales_persons)
	# Duplicates are shown in the pipeline only, unless the user filters on them.
	live = rows if status == "Duplicate" else [r for r in rows if r.status != "Duplicate"]
	items = _item_rows([r.name for r in live], brands)

	stage = {s: [0, 0.0] for s in STATUSES}
	for r in rows:
		if r.status in stage:
			stage[r.status][0] += 1
			stage[r.status][1] += flt(r.grand_total)
	smax = max((v[1] for v in stage.values()), default=0) or 1

	partner_acc, brand_acc, group_acc, type_acc, sp_acc = (defaultdict(lambda: [0.0, 0]) for _ in range(5))
	for r in live:
		key = r.partner or "(no partner)"
		partner_acc[key][0] += flt(r.sub_total)
		partner_acc[key][1] += 1
		sp_acc[r.sales_person][0] += flt(r.sub_total)
		sp_acc[r.sales_person][1] += 1
	deal = margin = commission = 0.0
	for i in items:
		for acc, key in ((brand_acc, i.brand), (group_acc, i.item_group), (type_acc, i.commission_type)):
			acc[key][0] += flt(i.commission)
			acc[key][1] += 1
		deal += flt(i.deal)
		margin += flt(i.margin)
		commission += flt(i.commission)

	days = (end - start).days + 1
	grans = _grans_for(days)
	series = {}
	for g in grans:
		keys = _buckets(start, end, g)
		agg = {k: [0.0, 0] for k in keys}
		for r in live:
			k = _bucket_key(getdate(r.d), g)
			if k in agg:
				agg[k][0] += flt(r.sub_total)
				agg[k][1] += 1
		ordered = list(agg.items())
		series[g] = []
		for idx, (k, v) in enumerate(ordered):
			# Each bar's own date range (clipped to the period), so a click can open just those ORCs
			b_end = ordered[idx + 1][0] - timedelta(days=1) if idx + 1 < len(ordered) else end
			series[g].append({
				"label": _bucket_label(k, g, days > 400),
				"value": flt(v[0], 2),
				"value_fmt": _fmt_inr(v[0]),
				"count": v[1],
				"from": str(max(k, start)),
				"to": str(min(b_end, end)),
			})

	pending = [r for r in live if r.status in PENDING]
	closed = [r for r in live if r.status == "Closed"]
	last = frappe.db.sql(f"select max(date(o.creation)) from `tabORC List` o where o.docstatus < 2{_perm()}", {})[0][0]

	def pct(a, b):
		return f"{a / b * 100:.1f}%" if b else "–"

	return {
		"status": "success",
		"period_sub": pinfo["sub"],
		"period_start": str(start),
		"period_end": str(end),
		"period_labels": pinfo["period_labels"],
		"last_orc": getdate(last).strftime("%d %b %Y") if last else None,
		"kpis": {
			"count": len(live),
			"partners": len({r.partner for r in live if r.partner}),
			"customers": len({r.customer for r in live if r.customer}),
			"sub_total": _fmt_inr(sum(flt(r.sub_total) for r in live)),
			"tds": _fmt_inr(sum(flt(r.tds) for r in live)),
			"grand_total": _fmt_inr(sum(flt(r.grand_total) for r in live)),
			"pending": len(pending),
			"pending_amt": _fmt_inr(sum(flt(r.grand_total) for r in pending)),
			"closed": len(closed),
			"closed_amt": _fmt_inr(sum(flt(r.grand_total) for r in closed)),
		},
		"grans": [{"key": g, "label": GRAN_LABEL[g]} for g in grans],
		"series": series,
		"stages": [
			{"name": s, "count": v[0], "amount": _fmt_inr(v[1]), "w": max(1, round(v[1] / smax * 100)) if v[1] else 0}
			for s, v in stage.items()
		],
		"partners": _ranked(partner_acc, 6),
		"brands": _ranked(brand_acc, 8),
		"groups": _ranked(group_acc, 8),
		"ctypes": _ranked(type_acc, 3),
		"sales_persons": _ranked(sp_acc, 8),
		"econ": {
			"deal": _fmt_inr(deal),
			"margin": _fmt_inr(margin),
			"commission": _fmt_inr(commission),
			"pct_deal": pct(commission, deal),
			"pct_margin": pct(commission, margin),
		},
		"actions": _actions(partners, sales_persons),
		"today": str(getdate(nowdate())),
	}
