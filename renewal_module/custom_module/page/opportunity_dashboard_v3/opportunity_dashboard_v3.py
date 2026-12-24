# renewal_module/custom_module/page/opportunity_dashboard_v3/opportunity_dashboard_v3.py
#
# How it works: _load() reads every opportunity line this user may see. Every number on the page, every
# click (it opens Opp Insights) and the Excel file filter those same rows in Python, so they always agree.
#   date  = Closed Won and Closed Lost: the item line's Closure Date. Every other line, and a won or lost line
#           without a Closure Date: the Expected Date, else the opportunity's Expected Closing, else the day
#           it was raised. Periods are full, not cut at today
#   stage = the item line's Sales Stage, else the opportunity's
#   value = the item line's amount (before tax); an opportunity with no items keeps its own amount
import frappe
from frappe import _
from frappe.permissions import can_export
from frappe.utils import add_days, add_months, add_years, cint, flt, get_last_day, getdate, nowdate

WON, LOST, DEAD = "Closed Won", "Closed Lost", "Dead"
CLOSED = (WON, LOST, DEAD)
POC = "POC / Demos / Webinar / Session"
OPEN_STAGES = ["Prospecting", "Initial Analysis", POC, "Proposal", "Negotiation", "Order Committed"]
# stage names used by older records
OLD_STAGES = {"Proposal/Price Quote": "Proposal", "Proposal Sent": "Proposal", "Negotiation/Review": "Negotiation"}
COF_SKIP = ("Duplicate", "Cancelled")  # an order form in these states does not count (same as COF Summary)
SOON_DAYS = 45
NOT_SET = "Not set"
GROUPS = {"Sales person": "sp", "Customer": "cust", "Brand": "brand", "Type": "type"}
FILTERS = {"sales_person": "sp", "brand": "brand", "customer": "cust", "opp_type": "type"}


# ---------------------------------------------------------------- dates
def _fy_start(d):
	"""Indian financial year starts on 1 April."""
	return getdate(f"{d.year if d.month >= 4 else d.year - 1}-04-01")


def _period_range(period, today, from_date=None, to_date=None):
	"""(from, to): the full period, e.g. This month = 1st to last day. Same dates as the Opportunity Dashboard."""
	from renewal_module.renewal_module.report.sales_based_on_timespan.test_timespan import get_timespan_date_range

	if period == "Custom" and from_date and to_date:
		frm, to = getdate(from_date), getdate(to_date)
		if frm > to:
			frappe.throw(_("From date must be before To date"))
		return frm, to
	if period == "All time":
		return getdate("1900-01-01"), getdate("2999-12-31")
	frm, to = get_timespan_date_range((period or "").lower()) or get_timespan_date_range("this month")
	return getdate(frm), getdate(to)


def _year_before(frm, to):
	"""The same dates one year earlier; a period that ends on a month's last day still does (29 February)."""
	l_to = getdate(add_years(to, -1))
	return getdate(add_years(frm, -1)), getdate(get_last_day(l_to)) if to == getdate(get_last_day(to)) else l_to


def _is_next(period):
	return (period or "").startswith("Next ")


# ---------------------------------------------------------------- rows
def _stage(raw):
	s = (raw or "").strip()
	if s in CLOSED or s in OPEN_STAGES:
		return s
	if s in OLD_STAGES:
		return OLD_STAGES[s]
	if "POC" in s or "Demo" in s:
		return POC
	return "Initial Analysis"  # blank or unknown: still open, nothing decided


def _people_names():
	"""{user id: Sales Person name}, for the few opportunities that have no sales person filled in."""
	return dict(frappe.db.sql("""select e.user_id, sp.name from `tabSales Person` sp
		join `tabEmployee` e on e.name = sp.employee where ifnull(e.user_id, '') != ''"""))


def _load():
	"""Every opportunity line the user may see (same permission rule as the Opportunity list)."""
	if getattr(frappe.local, "_od3_rows", None) is not None:
		return frappe.local._od3_rows
	from renewal_module.access import pqc_opportunity

	cond = pqc_opportunity(frappe.session.user) or "1=1"
	# no query values here: the permission SQL can hold % signs
	rows = frappe.db.sql(f"""
		select `tabOpportunity`.name opp, `tabOpportunity`.transaction_date raised_on,
			coalesce(if(coalesce(nullif(oi.sales_stage, ''), `tabOpportunity`.sales_stage) in ('Closed Won', 'Closed Lost'), oi.custom_closure_date, null),
				oi.expected_date, `tabOpportunity`.expected_closing, `tabOpportunity`.transaction_date,
				date(`tabOpportunity`.creation)) dt,
			coalesce(nullif(`tabOpportunity`.custom_sales_person, ''), nullif(`tabOpportunity`.sales_person, ''),
				nullif(`tabOpportunity`.opportunity_owner, ''), `tabOpportunity`.owner) sp,
			`tabOpportunity`.party_name cust, `tabOpportunity`.customer_name cust_name,
			coalesce(nullif(oi.sales_stage, ''), `tabOpportunity`.sales_stage) stage,
			coalesce(nullif(oi.opportunity_type, ''), nullif(`tabOpportunity`.opportunity_type, ''), 'New') type,
			oi.name item_row, oi.item_group, date(`tabOpportunity`.creation) created,
			nullif(trim(oi.brand), '') brand, coalesce(oi.item_name, oi.item_code) item, oi.qty,
			coalesce(oi.expected_date, `tabOpportunity`.expected_closing) exp,
			coalesce(oi.amount, `tabOpportunity`.opportunity_amount, 0) v, oi.forecast
		from `tabOpportunity` left join `tabOpportunity Item` oi
			on oi.parent = `tabOpportunity`.name and oi.parenttype = 'Opportunity'
		where ({cond})
		order by `tabOpportunity`.transaction_date desc, `tabOpportunity`.name desc, oi.idx
	""", as_dict=True)
	people = _people_names()
	for r in rows:
		r.stage = _stage(r.stage)
		r.is_open = r.stage not in CLOSED
		r.v = flt(r.v)
		r.sp = people.get(r.sp, r.sp) or NOT_SET
		r.brand = r.brand or NOT_SET
		r.cust = r.cust or NOT_SET
		r.cust_name = r.cust_name or r.cust
	frappe.local._od3_rows = rows
	return rows


def _with_cof():
	"""Opportunities that already have a Customer Order Form (opportunity > quotation > COF)."""
	return set(frappe.db.sql_list("""select distinct q.opportunity from `tabQuotation` q
		join `tabCustomer Order Form` c on c.quotation_id = q.name
		where ifnull(q.opportunity, '') != '' and c.docstatus < 2
		and ifnull(c.workflow_state, '') not in %s""", (COF_SKIP,)))


def _list(v):
	"""Filters come as a JSON list (multi-select) or a single value."""
	if isinstance(v, str) and v.strip().startswith("["):
		v = frappe.parse_json(v)
	return [str(x) for x in (v if isinstance(v, (list, tuple)) else [v]) if x]


def _scope(asked=None):
	"""My / My Team / Organization and the sales persons in it, by the same rules as the Opportunity Dashboard.
	It only narrows the rows of _load(): it never shows an opportunity the user may not see."""
	cache = getattr(frappe.local, "_od3_scope", None)
	if cache is None:
		cache = frappe.local._od3_scope = {}
	if asked in cache:
		return cache[asked]
	from renewal_module.custom_module.page.opportunity_dashboard import opportunity_dashboard as old

	user = frappe.session.user
	access = old._get_user_scope_access(user)
	scope = asked if asked in access["allowed_scopes"] else access["default_scope"]
	people, members = old._get_real_sales_persons_and_teams(), old._get_team_members_map()
	all_teams = sorted({p["team"] for p in people if p["team"]})
	in_team = lambda p, teams: p["team"] in teams or any(p["user"] and p["user"] in members.get(t, []) for t in teams)
	teams = []
	if scope == "my":
		# a user who is not in the sales person list gets their own name, never somebody else's
		own = access["user_sp"] or _people_names().get(user) or frappe.utils.get_fullname(user)
		people = [p for p in people if p["name"] == access["user_sp"]]
		names, label = {own, user}, f"{_('My')} ({own})"
	elif scope == "team":
		teams = all_teams if access["can_view_org"] else (access["user_teams"] or [access["primary_team"]])
		people = [p for p in people if in_team(p, teams)]
		names, label = {p["name"] for p in people}, f"{_('My Team')} ({', '.join(teams)})"
	else:
		teams, names, label = all_teams, None, _("Organization")  # None = everybody
	out = cache[asked] = frappe._dict(
		value=scope, allowed=access["allowed_scopes"], default=access["default_scope"], label=label, names=names,
		people=people, teams={t: {p["name"] for p in people if in_team(p, [t])} for t in teams})
	return out


def _wanted_people(args):
	"""Names picked in the Sales person filter; a picked team counts as everybody in it."""
	teams, want = _scope(args.get("scope")).teams, set()
	for x in _list(args.get("sales_person")):
		want |= teams.get(x, {x})
	return want


def _filtered(args):
	"""All dates, page filters applied."""
	rows, names = _load(), _scope(args.get("scope")).names
	if names is not None:
		rows = [r for r in rows if r.sp in names]
	if args.get("forecast") in ("Include", "Exclude"):  # the item line's own Forecast; anything else = all lines
		rows = [r for r in rows if r.forecast == args["forecast"]]
	for arg, key in FILTERS.items():
		picked = _list(args.get(arg))
		want = _wanted_people(args) if arg == "sales_person" else set(picked)
		if picked:
			rows = [r for r in rows if r[key] in want]
	return rows


def _between(rows, frm, to):
	return [r for r in rows if r.dt and frm <= r.dt <= to]


# ---------------------------------------------------------------- small sums
def _sum(rows):
	return sum(r.v for r in rows)


def _opps(rows):
	return len({r.opp for r in rows})


def _stat(rows):
	return {"n": len(rows), "opps": _opps(rows), "v": _sum(rows)}


def _win_rate(rows):
	"""Won lines out of the lines that were decided (won + lost). Dead lines are left out."""
	won = sum(1 for r in rows if r.stage == WON)
	lost = sum(1 for r in rows if r.stage == LOST)
	return won * 100.0 / (won + lost) if won + lost else None


def _by(rows, key):
	out = {}
	for r in rows:
		out.setdefault(r[key], []).append(r)
	return out


def _pick(rows, kind, value=None, today=None):
	"""The rows behind one tile / bar / name. Used for the number on the page AND the report a click opens."""
	if kind == "raised":
		return rows
	if kind == "open":
		return [r for r in rows if r.is_open]
	if kind in ("won", "lost", "dead"):
		st = {"won": WON, "lost": LOST, "dead": DEAD}[kind]
		return [r for r in rows if r.stage == st]
	if kind == "stage":
		return [r for r in rows if r.stage == value]
	if kind == "late":
		return [r for r in rows if r.is_open and r.exp and r.exp < today]
	if kind == "soon":
		end = getdate(add_days(today, SOON_DAYS))
		return [r for r in rows if r.is_open and r.exp and today <= r.exp <= end]
	if kind == "nocof":
		have = _with_cof()
		return [r for r in rows if r.stage == WON and r.opp not in have]
	if kind in ("sp", "cust", "brand", "type"):
		return [r for r in rows if r[kind] == value]
	if kind == "sp_won":
		return [r for r in rows if r.stage == WON and r.sp == value]
	if kind == "cust_won":
		return [r for r in rows if r.stage == WON and r.cust == value]
	frappe.throw(_("Unknown list"))


def _line(r, today):
	return {
		"opp": r.opp, "cust": r.cust_name, "sp": r.sp, "brand": r.brand, "type": r.type, "stage": r.stage,
		"item": r.item, "exp": str(r.exp) if r.exp else None, "v": r.v,
		"late": (today - r.exp).days if r.is_open and r.exp and r.exp < today else 0,
	}


# ---------------------------------------------------------------- targets
def _targets(frm, to, args):
	"""{sales person: target} from Sales Target of that financial year, for the days of the period.
	With a brand filter the brand rows of the target are used. None = targets do not apply."""
	if _list(args.get("customer")) or _list(args.get("opp_type")):
		return None  # targets are not set per customer or type
	fy = _fy_start(to)
	if frm < fy:
		return None  # more than one financial year
	name = f"{fy.year}-{fy.year + 1}"
	brands = _list(args.get("brand"))
	if brands:
		rows = frappe.db.sql("""select t.sales_person sp, sum(if(d.topline_target > 0, d.topline_target, d.target_amount)) t
			from `tabSub Target Details List` d join `tabSales Target` t on t.name = d.parent
			where d.category_type = 'Brand' and d.category in %s and d.fiscal_year = %s
			group by t.sales_person""", (tuple(brands), name), as_dict=True)
	else:
		rows = frappe.db.sql("""select sales_person sp, sum(if(topline_target > 0, topline_target, target_amount)) t
			from `tabSales Target` where fiscal_year = %s group by sales_person""", name, as_dict=True)
	days_in_fy = (getdate(add_years(fy, 1)) - fy).days
	share = ((to - frm).days + 1) / days_in_fy
	out = {r.sp: flt(r.t) * share for r in rows if flt(r.t) > 0}
	names = _scope(args.get("scope")).names
	if names is not None:
		out = {k: v for k, v in out.items() if k in names}
	if _list(args.get("sales_person")):
		asked = _wanted_people(args)
		out = {k: v for k, v in out.items() if k in asked}
	if not _sees_all():  # someone else's target only if they are in this user's team
		team = _team()
		out = {k: v for k, v in out.items() if k in team}
	return out


def _sees_all():
	from renewal_module.custom_module.page.opp_list_v3.opp_list_v3 import _get_opp_role_policy

	return _get_opp_role_policy(frappe.session.user)[0] in ("bypass", "role_all")


def _team():
	from renewal_module.custom_module.page.cof_summary.cof_summary import _team_sales_persons

	return set(_team_sales_persons(frappe.session.user))


# ---------------------------------------------------------------- main
def _brand_order():
	"""All brands by number of lines, any date: keeps each brand's colour the same whatever is filtered."""
	g = _by(_load(), "brand")
	return sorted((b for b in g if b not in (NOT_SET, "Others")), key=lambda b: (-len(g[b]), b))[:7]


@frappe.whitelist()
def get_summary(period="This month", from_date=None, to_date=None, sales_person=None, brand=None, customer=None,
	opp_type=None, group_by="Sales person", scope=None, forecast=None):
	today = getdate(nowdate())
	args = {"sales_person": sales_person, "brand": brand, "customer": customer, "opp_type": opp_type, "scope": scope, "forecast": forecast}
	frm, to = _period_range(period, today, from_date, to_date)
	rows = _filtered(args)
	cur = _between(rows, frm, to)
	has_ly = period != "All time" and not _is_next(period)
	l_frm, l_to = _year_before(frm, to) if has_ly else (None, None)
	ly = _between(rows, l_frm, l_to) if has_ly else []

	late, soon, opn = (_pick(cur, k, today=today) for k in ("late", "soon", "open"))
	won = _pick(cur, "won")
	kpis = {
		"raised": _stat(cur), "open": dict(_stat(opn), forecast=_sum([r for r in opn if r.forecast == "Include"])),
		"won": _stat(won), "lost": _stat(_pick(cur, "lost")),
		"late": dict(_stat(late), over30=sum(1 for r in late if (today - r.exp).days > 30)),
		"nocof": _stat(_pick(won, "nocof")),
	}
	last = {k: _stat(_pick(ly, k)) for k in ("raised", "won", "lost")} if has_ly else None

	# months: this financial year against the last one (page filters apply, the period does not)
	fy, months = _fy_start(today), []
	by_month = {}
	for r in rows:
		if r.dt:
			by_month.setdefault((r.dt.year, r.dt.month), []).append(r)
	for i in range(12):
		d = getdate(add_months(fy, i))
		m = {"year": d.year, "month": d.month}
		for tag, yr in (("cur", d.year), ("prev", d.year - 1)):
			ls = by_month.get((yr, d.month), [])
			w = _pick(ls, "won")
			m[tag] = {"v": _sum(w), "n": len(w), "wr": _win_rate(ls)}
		m["future"] = d > today and not m["cur"]["n"]
		months.append(m)

	# funnel: highest value on top, same as the Opportunity Dashboard
	stages = _by(opn, "stage")
	funnel = sorted(({"stage": s, **_stat(stages.get(s, []))} for s in OPEN_STAGES), key=lambda s: (-s["v"], -s["opps"]))
	outcomes = [{"stage": s, **_stat(_pick(cur, "stage", s))} for s in CLOSED]

	won_sp = _by(won, "sp")
	tg = _targets(frm, to, args)
	targets = None if tg is None else sorted(
		({"name": k, "target": t, "v": _sum(won_sp.get(k, []))} for k, t in tg.items()), key=lambda r: -r["v"] / r["target"])

	b_cur, b_ly = _by(cur, "brand"), _by(ly, "brand")
	brands = sorted(({"name": k, "v": _sum(v), "pv": _sum(b_ly.get(k, []))} for k, v in b_cur.items()), key=lambda r: -r["v"])

	key = GROUPS.get(group_by) or "sp"
	g_cur, g_ly = _by(cur, key), _by(ly, key)

	def cell(ls):
		return {"o": _opps(ls), "v": _sum(ls), "w": _sum(_pick(ls, "won")), "r": _win_rate(ls)}

	table = [{"key": k, "name": v[0].cust_name if key == "cust" else k, "cur": cell(v),
		"prev": cell(g_ly.get(k, [])) if has_ly else None} for k, v in g_cur.items()]
	table.sort(key=lambda r: (-r["cur"]["v"], r["name"]))

	c_won, c_all, c_ly = _by(won, "cust"), _by(cur, "cust"), _by(_pick(ly, "won"), "cust")
	top = sorted((k for k in c_won if _sum(c_won[k]) > 0 and k != NOT_SET), key=lambda k: -_sum(c_won[k]))[:10]
	customers = [{"key": k, "name": c_won[k][0].cust_name, "v": _sum(c_won[k]), "n": len(c_won[k]), "o": _opps(c_all[k]),
		"r": _win_rate(c_all[k]), "pv": _sum(c_ly.get(k, [])) if has_ly else None} for k in top]

	def biggest(ls):
		return [_line(r, today) for r in sorted(ls, key=lambda r: -r.v)[:5]]

	if period == "All time" and cur:  # show the real first and last date
		frm, to = min(r.dt for r in cur), max(r.dt for r in cur)
	view = _scope(scope)
	return {
		"scope": {k: view[k] for k in ("value", "allowed", "default", "label")},
		"period": {"from": str(frm), "to": str(to)},
		"compare": {"from": str(l_frm), "to": str(l_to)} if has_ly else None,
		"kpis": kpis, "last": last, "months": months, "funnel": funnel, "outcomes": outcomes, "open": _stat(opn),
		"targets": targets, "brands": brands, "brand_order": _brand_order(),
		"chase": biggest(late), "soon": dict(_stat(soon), rows=biggest(soon)),
		"table": table, "total": cell(cur), "customers": customers,
		"can_export": bool(can_export("Opportunity")),
	}


def get_item_names(dash):
	"""For Opp Insights: the Opportunity Item names behind a click on this page, by this page's own rules,
	so the report adds up to the clicked number. Not whitelisted: opp_insights.get_full_report calls it.
	`dash`: scope, customer, kind (late / soon / nocof) come from the click; sps, brands, opp_types, item_group,
	stages and the dates come from the report's own filter controls, which start with what was clicked."""
	rows = _filtered({"scope": dash.get("scope"), "sales_person": dash.get("sps"), "brand": dash.get("brands"),
		"customer": dash.get("customer"), "opp_type": dash.get("opp_types")})
	stages = {_stage(s) for s in _list(dash.get("stages"))}
	if stages:
		rows = [r for r in rows if r.stage in stages]
	if _list(dash.get("item_group")):
		rows = [r for r in rows if r.item_group in _list(dash["item_group"])]
	if dash.get("created_from") and dash.get("created_to"):
		frm, to = getdate(dash["created_from"]), getdate(dash["created_to"])
		rows = [r for r in rows if frm <= r.created <= to]
	elif not dash.get("no_dates"):
		rows = _between(rows, getdate(dash.get("from")), getdate(dash.get("to")))
	if dash.get("kind") in ("late", "soon", "nocof"):
		rows = _pick(rows, dash["kind"], today=getdate(nowdate()))
	return [r.item_row for r in rows if r.item_row]


@frappe.whitelist()
def search_options(kind, txt="", limit=50, scope=None):
	"""Choices for the filters: only what is on opportunities this user may see, in the chosen scope.
	Sales person lists the teams first, then the people, same as the Opportunity Dashboard.
	A customer also shows its sales person and territory, and can be searched by them."""
	key = FILTERS.get(kind)
	if not key:
		return []
	names, count, txt = {}, {}, (txt or "").strip().lower()
	if key == "sp":
		view = _scope(scope)
		return [{"value": t, "label": t, "sub": "", "team": 1} for t in view.teams if txt in t.lower()] + [
			{"value": p["name"], "label": p["name"], "sub": p["team"] or ""} for p in view.people
			if txt in p["name"].lower() or txt in (p["team"] or "").lower()]
	for r in _filtered({"scope": scope}):
		names[r[key]] = r.cust_name if key == "cust" else r[key]
		count[r[key]] = count.get(r[key], 0) + 1
	sub = {}
	if key == "cust" and names:
		for c in frappe.db.sql("select name, sales_person, territory from `tabCustomer` where name in %s", (tuple(names),), as_dict=True):
			sub[c.name] = " · ".join(x for x in (c.sales_person, c.territory) if x)
	hits = [k for k in names if k != NOT_SET and (not txt or any(txt in x.lower() for x in (k, names[k], sub.get(k, ""))))]
	hits.sort(key=lambda k: (-count[k], names[k]))
	return [{"value": k, "label": names[k], "sub": sub.get(k, "")} for k in hits[: min(cint(limit) or 50, 100)]]


@frappe.whitelist()
def export_excel(period="This month", from_date=None, to_date=None, sales_person=None, brand=None, customer=None, opp_type=None, scope=None, forecast=None):
	"""All opportunity lines of the period with the page filters."""
	from frappe.utils.xlsxutils import make_xlsx

	can_export("Opportunity", raise_exception=True)
	today = getdate(nowdate())
	frm, to = _period_range(period, today, from_date, to_date)
	rows = _between(_filtered({"sales_person": sales_person, "brand": brand, "customer": customer, "opp_type": opp_type, "scope": scope, "forecast": forecast}), frm, to)

	def safe(x):  # a name starting with = + - @ must stay text in Excel
		return "'" + x if isinstance(x, str) and x[:1] in "=+-@" and x else x

	data = [["Opportunity", "Raised on", "Closing date", "Customer", "Sales person", "Item", "Brand", "Type", "Stage", "Forecast", "Expected date", "Days late", "Qty", "Value"]]
	for r in rows:
		data.append([safe(x) for x in (r.opp, r.raised_on, r.dt, r.cust_name, r.sp, r.item, r.brand, r.type, r.stage, r.forecast, r.exp,
			_line(r, today)["late"] or None, flt(r.qty), r.v)])
	xlsx = make_xlsx(data, "Opportunity lines", column_widths=[18, 12, 12, 34, 24, 34, 16, 12, 22, 11, 14, 10, 8, 14])
	frappe.response["filename"] = f"Opportunity {'All time' if period == 'All time' else f'{frm} to {to}'}.xlsx"
	frappe.response["filecontent"] = xlsx.getvalue()
	frappe.response["type"] = "binary"
