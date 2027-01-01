# renewal_module/custom_module/page/opportunity_dashboard_v4/opportunity_dashboard_v4.py
#
# Opportunity Dashboard V3 plus five sections of the first Opportunity Dashboard: Target vs achieved,
# Period breakdown, Opportunity aging, Why deals were lost, Activity.
# Rows, dates, stages, permissions and filters all come from V3 (see the notes there), so the five sections
# add up to the V3 numbers beside them. A change to a V3 rule also changes this page.
# Won and lost lines count by Closure Date; when it is empty, by Expected Date (V3's rule, see _load there).
import frappe
from frappe.utils import add_days, add_years, flt, getdate, nowdate

from renewal_module.custom_module.page.opportunity_dashboard.opportunity_dashboard import RENEWAL_TYPES, _activity_cards
from renewal_module.custom_module.page.opportunity_dashboard_v3 import opportunity_dashboard_v3 as v3
# called by this page's JS under this module's path
from renewal_module.custom_module.page.opportunity_dashboard_v3.opportunity_dashboard_v3 import export_excel, search_options  # noqa: F401

COMMITTED = ("Order Committed", "Negotiation", "Proposal")
AGES = (("0 – 30 days", 0, 30), ("31 – 60 days", 31, 60), ("61 – 90 days", 61, 90), ("Over 90 days", 91, None))
TOP_REASONS = 6
# performance rating: closed won as % of the target expected by today, highest first; below the last one = Poor
RATINGS = (("Excellent", 100), ("Good", 80), ("Average", 60))


@frappe.whitelist()
def get_summary(period="This month", from_date=None, to_date=None, sales_person=None, brand=None, customer=None,
	opp_type=None, group_by="Sales person", scope=None, forecast=None):
	args = {"sales_person": sales_person, "brand": brand, "customer": customer, "opp_type": opp_type, "scope": scope, "forecast": forecast}
	out = v3.get_summary(period=period, from_date=from_date, to_date=to_date, group_by=group_by, **args)
	today = getdate(nowdate())
	frm, to = v3._period_range(period, today, from_date, to_date)
	rows = v3._filtered(args)
	cur = v3._between(rows, frm, to)
	out.update({
		"today": str(today), "achieved": _achieved(cur, frm, to, today, args), "daily": _daily(cur),
		"soon": _soon(rows, today), "late_all": _late_all(rows, today), "aging": _aging(rows, today), "lost_reasons": _lost_reasons(cur), "activity": _activity(rows, frm, to, today, args),
	})
	_add_lost(out["months"], rows)
	last = v3._between(rows, *v3._year_before(frm, to)) if out["compare"] else []
	out.update(_item_groups(cur, last))
	out["performance"] = _performance(out, rows, cur, frm, to, today, args)
	return out


def _rating(pct):
	return next((name for name, least in RATINGS if pct >= least), "Poor")


def _performance(out, rows, cur, frm, to, today, args):
	"""Rating of the whole selection and of each sales person: topline closed won against the part of the target
	expected by today (a finished period expects all of it). why: the reason when there is no rating at all."""
	days = (to - frm).days + 1
	share = 1 if to < today else max(0, (today - frm).days + 1) / days
	won, com, targets = {}, {}, {t["name"]: t["target"] for t in out["targets"] or []}
	names = {r.sp for r in cur}
	for r in cur:
		tag = won if r.stage == v3.WON else com if r.stage in COMMITTED else None
		if tag is not None:
			tag[r.sp] = tag.get(r.sp, 0) + r.v

	def rate(name, target, w, c):
		x = {"name": name, "target": target, "won": w, "com": c, "expected": target * share, "rating": None, "pct": None}
		if x["expected"] > 0:
			x["pct"], x["pct_com"] = 100 * w / x["expected"], 100 * (w + c) / x["expected"]
			x["rating"], x["rating_com"] = _rating(x["pct"]), _rating(x["pct_com"])
			# won value each level needs today, lowest first
			x["levels"] = [{"name": n, "need": least * x["expected"] / 100} for n, least in reversed(RATINGS)]
		return x

	people = [rate(n, targets.get(n, 0), won.get(n, 0), com.get(n, 0)) for n in (names | set(targets)) - {v3.NOT_SET}]
	people.sort(key=lambda p: (p["pct"] is None, -(p["pct"] or 0), -p["won"], p["name"]))
	res = {
		"team": rate(None, sum(targets.values()), sum(won.values()), sum(com.values())), "people": people, "limits": dict(RATINGS),
		"why": "scope" if out["targets"] is None else "future" if share <= 0 else None if targets else "target",
	}
	if len(people) == 1 and v3.NOT_SET not in names:
		p = people[0]
		p["me"] = any(x["name"] == p["name"] and x["user"] == frappe.session.user for x in v3._scope(args.get("scope")).people)
		# the person's own calls: the Activity section counts everybody in the scope, also people without deals
		p["calls"] = _activity(rows, frm, to, today, dict(args, sales_person=frappe.as_json([p["name"]])))[0]["value"]
	return res


def _item_groups(cur, last):
	"""Item group mix: same shape and rules as V3's Brand mix. group_order: the seven groups with the most lines, any date."""
	def by(rows):
		groups = {}
		for r in rows:
			groups.setdefault(r.item_group or v3.NOT_SET, []).append(r)
		return groups
	now, before, every = by(cur), by(last), by(v3._load())
	return {
		"item_groups": sorted(({"name": k, "v": v3._sum(ls), "pv": v3._sum(before.get(k, []))} for k, ls in now.items()), key=lambda g: -g["v"]),
		"group_order": sorted((k for k in every if k not in (v3.NOT_SET, "Others")), key=lambda k: (-len(every[k]), k))[:7],
	}


def _add_lost(months, rows):
	"""Closed Lost value and lines of each month, this financial year and last, beside V3's won ones."""
	by_month = {}
	for r in v3._pick(rows, "lost"):
		if r.dt:
			by_month.setdefault((r.dt.year, r.dt.month), []).append(r)
	for m in months:
		for tag, year in (("cur", m["year"]), ("prev", m["year"] - 1)):
			ls = by_month.get((year, m["month"]), [])
			m[tag].update(lost_v=v3._sum(ls), lost_n=len(ls))


def _soon(rows, today):
	"""Open lines expected from today to 45 days ahead. The period does not apply (V3 shows only those inside the
	period, so This month stops at the month's end); a click opens Opp Insights with these same dates."""
	ls = v3._pick(rows, "soon", today=today)
	top = [v3._line(r, today) for r in sorted(ls, key=lambda r: -r.v)[:5]]
	return dict(v3._stat(ls), rows=top, **{"from": str(today), "to": str(add_days(today, v3.SOON_DAYS))})


def _late_all(rows, today):
	"""Every late line whatever the period, for the small label on the Past expected date card, and the dates its click opens."""
	ls = v3._pick(rows, "late", today=today)
	return dict(v3._stat(ls), **{"from": str(min((r.exp for r in ls), default=today)), "to": str(add_days(today, -1))})


# ---------------------------------------------------------------- target vs achieved
def _costs(rows):
	"""{item row: (supplier cost, ORC commission)}; cost None = not known.
	Cost = the recommended line of the newest supplier quotation, else the item line's SPQ amount."""
	opps = tuple({r.opp for r in rows if r.item_row})
	if not opps:
		return {}
	# oldest first: the newest document wins, and a line with several documents is still counted once
	quoted = {(q.opp, q.item_code, flt(q.qty)): flt(q.amount) for q in frappe.db.sql("""
		select s.opportunity opp, i.item_code, i.qty, i.amount from `tabSupplier Quotation` s
		join `tabSupplier Quotation Item` i on i.parent = s.name
		where i.recommended_ = 1 and s.docstatus < 2 and s.opportunity in %s order by s.creation""", (opps,), as_dict=True)}
	orc = {(q.opp, q.item_code, flt(q.qty)): flt(q.amount) for q in frappe.db.sql("""
		select l.opportunity_id opp, i.item_code, i.qty, i.commission_amount amount from `tabORC List` l
		join `tabORC Item` i on i.parent = l.name
		where l.docstatus = 1 and ifnull(l.status, '') != 'Duplicate' and l.opportunity_id in %s order by l.creation""", (opps,), as_dict=True)}
	out = {}
	for i in frappe.db.sql("""select name, parent, item_code, qty, spq_amount, orc from `tabOpportunity Item`
		where parenttype = 'Opportunity' and parent in %s""", (opps,), as_dict=True):
		key = (i.parent, i.item_code, flt(i.qty))
		cost = quoted.get(key, flt(i.spq_amount) if flt(i.spq_amount) > 0 else None)
		out[i.name] = (cost, orc.get(key, 0) if i.orc else 0)
	return out


def _bottomline(r, costs):
	"""Same formula as the Opportunity Dashboard: 80% of (value - cost - ORC), or 12% of value when the cost is not known."""
	cost, orc = costs.get(r.item_row, (None, 0))
	return r.v * 0.12 if cost is None else (r.v - cost - orc) * 0.8


def _target(kind, frm, to, args):
	"""Total target for the days of the period, for the same people and by the same rules as V3's Target vs won.
	None = targets do not apply (customer or type filter, or more than one financial year)."""
	if v3._list(args.get("customer")) or v3._list(args.get("opp_type")):
		return None
	fy = v3._fy_start(to)
	if frm < fy:
		return None
	name, brands = f"{fy.year}-{fy.year + 1}", v3._list(args.get("brand"))
	col = {"topline": "topline_target", "bottomline": "bottomline_target"}[kind]
	if brands:
		rows = frappe.db.sql(f"""select t.sales_person sp, sum(if(d.{col} > 0, d.{col}, d.target_amount)) t
			from `tabSub Target Details List` d join `tabSales Target` t on t.name = d.parent
			where d.category_type = 'Brand' and d.category in %s and d.fiscal_year = %s
			group by t.sales_person""", (tuple(brands), name), as_dict=True)
	else:
		rows = frappe.db.sql(f"""select sales_person sp, sum(if({col} > 0, {col}, target_amount)) t
			from `tabSales Target` where fiscal_year = %s group by sales_person""", name, as_dict=True)
	allowed = [v3._scope(args.get("scope")).names]
	if v3._list(args.get("sales_person")):
		allowed.append(v3._wanted_people(args))
	if not v3._sees_all():
		allowed.append(v3._team())
	share = ((to - frm).days + 1) / (getdate(add_years(fy, 1)) - fy).days
	return sum(flt(r.t) * share for r in rows if all(a is None or r.sp in a for a in allowed))


def _achieved(cur, frm, to, today, args):
	won, com = v3._pick(cur, "won"), [r for r in cur if r.stage in COMMITTED]
	costs = _costs(won + com)
	out = {"past": to < today, "future": frm > today, "days_left": (to - today).days, "renewal_types": RENEWAL_TYPES}
	for kind, value in (("topline", lambda r: r.v), ("bottomline", lambda r: _bottomline(r, costs))):
		b = out[kind] = {"target": _target(kind, frm, to, args)}
		for tag, ls in (("won", won), ("com", com)):
			b[tag] = sum(value(r) for r in ls)
			b[tag + "_ren"] = sum(value(r) for r in ls if r.type in RENEWAL_TYPES)
			b[tag + "_new"] = b[tag] - b[tag + "_ren"]
	return out


def _daily(cur):
	"""{date: [won, committed]} for the period breakdown."""
	out = {}
	for r in cur:
		if r.stage == v3.WON or r.stage in COMMITTED:
			out.setdefault(str(r.dt), [0, 0])[0 if r.stage == v3.WON else 1] += r.v
	return out


# ---------------------------------------------------------------- aging, lost, activity
def _aging(rows, today):
	"""Every open line by days since the opportunity was created; the period does not apply."""
	opn = [r for r in rows if r.is_open]
	out = []
	for label, lo, hi in AGES:
		ls = [r for r in opn if (today - r.created).days >= lo and (hi is None or (today - r.created).days <= hi)]
		out.append({"label": label, **v3._stat(ls), "to": str(add_days(today, -lo)),
			"from": "2000-01-01" if hi is None else str(add_days(today, -hi))})
	return {"buckets": out, "past30": v3._stat([r for r in opn if (today - r.created).days > 30])}


def _lost_reasons(cur):
	"""Closed Lost lines by reason: the item line's, else the opportunity's. The reason is typed by hand, so
	capitals and a full stop at the end are ignored when grouping."""
	lost = v3._pick(cur, "lost")
	if not lost:
		return {"rows": [], "count": 0}
	opps = tuple({r.opp for r in lost})
	by_opp = dict(frappe.db.sql("select name, opp_lost_reason from `tabOpportunity` where name in %s", (opps,)))
	by_item = dict(frappe.db.sql("select name, opp_lost_reason from `tabOpportunity Item` where parent in %s", (opps,)))
	groups, text = {}, {}
	for r in lost:
		reason = " ".join(((by_item.get(r.item_row) or "").strip() or by_opp.get(r.opp) or "").split())
		key = reason.lower().rstrip(". ")
		text.setdefault(key, reason)
		groups.setdefault(key, []).append(r)
	rows = sorted(({"reason": text[k] if k else None, **v3._stat(ls)} for k, ls in groups.items()), key=lambda x: (-x["v"], -x["n"]))
	return {"rows": rows[:TOP_REASONS], "count": len(rows)}


def _activity(rows, frm, to, today, args):
	"""The Opportunity Dashboard's own cards. Calls, appointments, customers and tasks follow the period, scope and
	sales person only; demos and opportunities created follow every filter."""
	people, picked = v3._scope(args.get("scope")).people, v3._list(args.get("sales_person"))
	if picked:
		want = v3._wanted_people(args)
		people = [p for p in people if p["name"] in want]
	lines = [frappe._dict(opp_name=r.opp, stage=r.stage, deal_date=r.dt, topline=r.v, creation=r.created, opp_type=r.type) for r in rows]
	scoped = v3._scope(args.get("scope")).value != "org" or bool(picked)
	return _activity_cards(lines, frm, to, today, people, scoped)
