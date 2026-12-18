"""Renewal Dashboard: Renewal List due in a period (by End Date), in the COF Summary layout.

Period = renewals whose End Date falls in it. "Action needed" and "Upcoming" are as of today.
Row visibility is the same as the Renewals v3 page (get_user_renewal_permission).
"""

import json
from collections import defaultdict

import frappe
from frappe.utils import add_days, add_years, flt, getdate, nowdate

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
)
from renewal_module.custom_module.page.renewals_v3.renewals_v3 import get_user_renewal_permission
from renewal_module.custom_module.sales_person_scope import dropdown_options

# Outcome of a renewal, from its Status. Renewal rate = won / (won + lost).
WON = ("Renewed", "Upgraded", "Cofed")
LOST = ("Lost", "New Lost", "Cancelled", "Out Of Business")
OPEN = ("Active", "New Opp", "Awaiting Response", "Draft", "AutoCreated", "Auto Created")
# Left out of every count unless picked in the Status filter
EXCLUDED = ("Duplicate", "Void")
# Anything else (X-Renewal, X-Opp, Product Changed, ...) counts as due but is neither won nor lost: "other"

GRAN_LABEL = {"d": "Daily", "w": "Weekly", "m": "Monthly", "q": "Quarterly"}
UPCOMING_DAYS = 30
TABLE_LIMIT = 15
BRAND_SQL = "coalesce(nullif(ri.item_brand, ''), nullif(ri.brand, ''), 'No Brand')"


def _outcome(status):
	if status in WON:
		return "won"
	if status in LOST:
		return "lost"
	if status in OPEN:
		return "open"
	return "other"


def _check_access():
	if not frappe.has_permission("Renewal List", "read"):
		frappe.throw("Not permitted to view Renewal List", frappe.PermissionError)


def _perm(alias="r"):
	"""Same rows the user sees on the Renewals v3 page. Returns " and (...)" or ""."""
	cond = get_user_renewal_permission(frappe.session.user, alias)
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


def _where(sales_users, brands, statuses, vals):
	"""Filters shared by every query (not the date). Adds its values to vals."""
	cond = []
	if statuses:
		cond.append("r.status in %(statuses)s")
		vals["statuses"] = tuple(statuses)
	else:
		cond.append("ifnull(r.status, '') not in %(excluded)s")
		vals["excluded"] = EXCLUDED
	if sales_users:
		cond.append("r.sales_user in %(sales_users)s")
		vals["sales_users"] = tuple(sales_users)
	if brands:
		cond.append(f"""exists (select 1 from `tabRenewal Item` ri where ri.parent = r.name
			and ri.parenttype = 'Renewal List' and {BRAND_SQL} in %(brands)s)""")
		vals["brands"] = tuple(brands)
	return " and ".join(cond) + _perm()


def _rows(start, end, sales_users, brands, statuses):
	vals = {"start": start, "end": end}
	where = _where(sales_users, brands, statuses, vals)
	return frappe.db.sql(
		f"""select r.name, r.customer_name, r.status, r.sales_user, r.sales_team, r.end_date,
			ifnull(r.total_amount, 0) v
		from `tabRenewal List` r
		where r.end_date between %(start)s and %(end)s and {where}""",
		vals, as_dict=True)


def _brands_of(names):
	"""{renewal name: [brands]} from its items"""
	out = defaultdict(set)
	if not names:
		return out
	for p, b in frappe.db.sql(
		f"""select ri.parent, {BRAND_SQL} from `tabRenewal Item` ri
		where ri.parenttype = 'Renewal List' and ri.parent in %(n)s""", {"n": tuple(names)}):
		out[p].add(b)
	return out


def _tally(rows):
	t = {"n": 0, "v": 0.0, "won": 0, "won_v": 0.0, "lost": 0, "lost_v": 0.0, "open": 0, "open_v": 0.0, "other": 0}
	for r in rows:
		o = _outcome(r.status)
		t["n"] += 1
		t["v"] += flt(r.v)
		t[o] += 1
		if o != "other":
			t[o + "_v"] += flt(r.v)
	closed = t["won"] + t["lost"]
	t["rate"] = round(t["won"] / closed * 100, 1) if closed else None
	return t


@frappe.whitelist()
def get_dashboard_meta():
	_check_access()
	p = _perm()
	sales_users = frappe.db.sql_list(
		f"""select distinct r.sales_user from `tabRenewal List` r
		where ifnull(r.sales_user, '') != ''{p} order by r.sales_user""")
	brands = frappe.db.sql_list(
		f"""select distinct {BRAND_SQL} b from `tabRenewal Item` ri
		join `tabRenewal List` r on r.name = ri.parent and ri.parenttype = 'Renewal List'
		where 1=1{p} order by b""")
	# the statuses really in use (the Select options are out of date), most used first
	statuses = frappe.db.sql_list(
		f"""select r.status from `tabRenewal List` r where ifnull(r.status, '') != ''{p}
		group by r.status order by count(*) desc""")
	return {
		# only the user's own sales person and the ones below it, unless they see every renewal
		"sales_users": dropdown_options(get_user_renewal_permission(frappe.session.user, "r"), sales_users),
		"brands": [b for b in brands if b != "No Brand"],
		"statuses": statuses,
		"groups": {"won": WON, "lost": LOST, "open": OPEN, "excluded": EXCLUDED},
		"period_labels": _get_all_period_labels(),
	}


@frappe.whitelist()
def get_dashboard_data(period="This Month", sales_users=None, brands=None, statuses=None, from_date=None, to_date=None):
	_check_access()
	sales_users, brands, statuses = _as_list(sales_users), _as_list(brands), _as_list(statuses)
	pinfo = _get_period_info(period, from_date=from_date, to_date=to_date)
	start, end = pinfo["start_date"], pinfo["end_date"]
	today = getdate(nowdate())

	rows = _rows(start, end, sales_users, brands, statuses)
	cur = _tally(rows)
	cur["customers"] = len({r.customer_name for r in rows if r.customer_name})
	cur["overdue"] = sum(1 for r in rows if _outcome(r.status) == "open" and r.end_date and r.end_date < today)

	# same dates last year
	c_start, c_end = getdate(add_years(start, -1)), getdate(add_years(end, -1))
	cmp = _tally(_rows(c_start, c_end, sales_users, brands, statuses))

	# chart: renewals due per bucket, split by outcome
	days = (end - start).days + 1
	grans = _grans_for(days)
	series = {}
	for g in grans:
		acc = {k: {"won": 0, "lost": 0, "open": 0, "other": 0, "v": 0.0} for k in _buckets(start, end, g)}
		for r in rows:
			k = _bucket_key(r.end_date, g)
			if k in acc:
				acc[k][_outcome(r.status)] += 1
				acc[k]["v"] += flt(r.v)
		pts, keys = [], list(acc)
		for i, k in enumerate(keys):
			b_end = add_days(keys[i + 1], -1) if i + 1 < len(keys) else end
			a = acc[k]
			pts.append({
				"label": _bucket_label(k, g, days > 400),
				"won": a["won"], "lost": a["lost"], "open": a["open"], "other": a["other"],
				"count": a["won"] + a["lost"] + a["open"] + a["other"],
				"value": flt(a["v"], 2), "value_fmt": _fmt_inr(a["v"]),
				"from": str(max(k, start)), "to": str(min(getdate(b_end), end)),
			})
		series[g] = pts

	# status breakdown
	st = defaultdict(lambda: [0, 0.0])
	for r in rows:
		st[r.status or "Not set"][0] += 1
		st[r.status or "Not set"][1] += flt(r.v)
	order = {"open": 0, "other": 1, "won": 2, "lost": 3}
	stages = sorted(
		({"name": s, "group": _outcome(s), "count": v[0], "amount": _fmt_inr(v[1])} for s, v in st.items()),
		key=lambda x: (order[x["group"]], -x["count"]))

	# comparison table + brand mix
	brand_of = _brands_of([r.name for r in rows])
	groups = {"su": defaultdict(list), "br": defaultdict(list), "st": defaultdict(list), "cu": defaultdict(list)}
	for r in rows:
		groups["su"][r.sales_user or "Not set"].append(r)
		groups["st"][r.sales_team or "Not set"].append(r)
		groups["cu"][r.customer_name or "Not set"].append(r)
		for b in brand_of.get(r.name) or {"No Brand"}:
			groups["br"][b].append(r)
	table, totals = {}, {}
	for key, acc in groups.items():
		ranked = sorted(((name, _tally(rs)) for name, rs in acc.items()), key=lambda kv: (-kv[1]["n"], -kv[1]["v"]))
		totals[key] = len(ranked)
		table[key] = [{
			"name": name, "n": t["n"], "v": t["v"], "v_fmt": _fmt_inr(t["v"]),
			"won": t["won"], "lost": t["lost"], "open": t["open"], "rate": t["rate"],
		} for name, t in ranked[:TABLE_LIMIT]]
	top_b = max([b["n"] for b in table["br"]] or [1])
	brand_mix = [dict(b, w=round(b["n"] / top_b * 100)) for b in table["br"][:8]]

	return {
		"status": "success",
		"period_start": str(start),
		"period_end": str(end),
		"compare_start": str(c_start),
		"compare_end": str(c_end),
		"period_labels": pinfo["period_labels"],
		"today": str(today),
		"cur": dict(cur, v_fmt=_fmt_inr(cur["v"]), won_v_fmt=_fmt_inr(cur["won_v"]),
			lost_v_fmt=_fmt_inr(cur["lost_v"]), open_v_fmt=_fmt_inr(cur["open_v"])),
		"cmp": dict(cmp, v_fmt=_fmt_inr(cmp["v"])),
		"grans": [{"key": g, "label": GRAN_LABEL[g]} for g in grans],
		"series": series,
		"stages": stages,
		"table": table,
		"table_total": totals,
		"brand_mix": brand_mix,
		"actions": _actions(sales_users, brands, today),
		"upcoming": _upcoming(sales_users, brands, today),
		"groups": {"won": WON, "lost": LOST, "open": OPEN},
	}


def _actions(sales_users, brands, today):
	"""As of today, any End Date (not limited to the period); open renewals only."""
	vals = {"today": today, "soon": add_days(today, UPCOMING_DAYS), "open": OPEN}
	where = _where(sales_users, brands, list(OPEN), vals)

	def agg(extra):
		r = frappe.db.sql(
			f"""select count(*) n, ifnull(sum(r.total_amount), 0) v, min(r.end_date) oldest
			from `tabRenewal List` r where {where} and {extra}""", vals, as_dict=True)[0]
		return {"count": r.n, "amount": _fmt_inr(r.v), "oldest": (today - r.oldest).days if r.oldest and r.oldest < today else 0}

	return {
		"overdue": agg("r.end_date < %(today)s"),
		"due_soon": agg("r.end_date between %(today)s and %(soon)s"),
		"awaiting": agg("r.status = 'Awaiting Response'"),
		"no_date": agg("r.end_date is null"),
		"days": UPCOMING_DAYS,
	}


def _upcoming(sales_users, brands, today):
	"""Open renewals due from today to UPCOMING_DAYS ahead, soonest first."""
	vals = {"today": today, "soon": add_days(today, UPCOMING_DAYS)}
	where = _where(sales_users, brands, list(OPEN), vals)
	rows = frappe.db.sql(
		f"""select r.name, r.customer_name, r.product_name, r.status, r.sales_user, r.end_date,
			ifnull(r.total_amount, 0) v
		from `tabRenewal List` r
		where r.end_date between %(today)s and %(soon)s and {where}
		order by r.end_date, r.total_amount desc limit 12""", vals, as_dict=True)
	return [{
		"name": r.name, "customer": r.customer_name, "product": r.product_name, "status": r.status,
		"sales_user": r.sales_user, "end_date": str(r.end_date), "days": (r.end_date - today).days,
		"v_fmt": _fmt_inr(r.v) if r.v else "—",
	} for r in rows]
