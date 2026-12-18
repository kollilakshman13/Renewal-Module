import frappe
from frappe.utils import add_days, flt, get_last_day, getdate, nowdate
from dateutil import relativedelta

from renewal_module.renewal_module.report.sales_based_on_timespan.test_timespan import (
	add_to_date,
	get_timespan_date_range,
)

# Reused from the existing opp_reports module so the sales-person fieldname
# stays consistent across pages. Scope resolution (self/team/manager) is
# handled locally below instead — opp_reports._resolve_scope requires the
# logged-in user to have a linked Employee record and throws otherwise.
from renewal_module.custom_module.page.opp_reports.opp_reports import (
	SALES_PERSON_FIELD,
)

# Confirmed from the real production query: sales_stage, opportunity_type,
# brand, amount, and the date field all live on Opportunity Item (not on
# Opportunity itself) — the dashboard queries Opportunity Item directly now.
ITEM_DOCTYPE = "Opportunity Item"
BRAND_FIELD = "brand"
OPP_TYPE_FIELD = "opportunity_type"
STAGE_FIELD = "sales_stage"
ITEM_AMOUNT_FIELD = "amount"
FORECAST_FIELD = "forecast"

# TODO confirm: Opportunity Item's own date field, used for both the
# "committed" window and (as a proxy, since no separate field was evident)
# the Closed Won date. If there IS a distinct closed-won date field, give it
# to me and I'll split this back into two.
DATE_FIELD = "expected_date"

# TODO confirm: exact `opportunity_type` value used for "New" (everything else is
# treated as Renewal/Additional).
NEW_TYPE_VALUE = "New"

def _parse_multi(value):
	"""Normalizes a filter value that may arrive as None, a single string,
	a list, or a '|||'-joined string (how the frontend multiselects send
	multiple selections) into a clean list."""
	if not value or value in (None, "", "All Brands"):
		return []
	if isinstance(value, (list, tuple)):
		return [v for v in value if v]
	return [v for v in str(value).split("|||") if v]

# Doctypes for the Activity section (Calls / Appointments created per period).
# TODO confirm: "Call List" owner field — assumed to be the standard `owner`
# field (creator). If calls are tracked via a different field (e.g. an
# assigned-to or "created_by" custom field), tell me and I'll swap it in
# _owner_scope_filters / _activity_count.
CALL_DOCTYPE = "Call List"
APPOINTMENT_DOCTYPE = "Appointment"


# ---------- scope resolution: self / team / manager / admin ----------
# scope values: "self" (creator only), "team" (direct reportees), "manager"
# (full downline). System Manager / Administrator always see everything,
# optionally narrowed to one salesperson via the `sales_person` arg.

def _is_admin(user):
	return user == "Administrator" or "System Manager" in frappe.get_roles(user)


def _direct_reportee_users(user):
	employee = frappe.db.get_value("Employee", {"user_id": user}, "name")
	if not employee:
		return []
	reportee_names = frappe.get_all("Employee", filters={"reports_to": employee}, pluck="name")
	if not reportee_names:
		return []
	return [
		u for u in frappe.get_all("Employee", filters={"name": ["in", reportee_names]}, pluck="user_id") if u
	]


def _downline_users(user):
	"""Full recursive downline (reportees of reportees, etc.) for a manager/head."""
	employee = frappe.db.get_value("Employee", {"user_id": user}, "name")
	if not employee:
		return []
	all_employees = frappe.get_all("Employee", fields=["name", "reports_to", "user_id"])
	children_map = {}
	for e in all_employees:
		children_map.setdefault(e.reports_to, []).append(e)

	downline, stack = [], list(children_map.get(employee, []))
	while stack:
		emp = stack.pop()
		downline.append(emp)
		stack.extend(children_map.get(emp.name, []))
	return [e.user_id for e in downline if e.user_id]


def _sales_person_opp_names(sales_person_list):
	"""Opportunity names where any of these people appear in the Sales Team
	child table. Takes a list and does ONE query with an `in` filter instead
	of one query per selected sales person."""
	if not sales_person_list:
		return []
	return list(set(frappe.get_all(
		"Sales Team",
		filters={SALES_PERSON_FIELD: ["in", sales_person_list]},
		pluck="parent",
	)))

def _scope_filters(scope, sales_person=None):
	user = frappe.session.user

	if _is_admin(user):
		# System Manager / Administrator: see everything, or narrowed to one
		# or more selected salespersons.
		sp_list = _parse_multi(sales_person)
		if sp_list:
			opp_names = _sales_person_opp_names(sp_list)
			return {"parent": ["in", opp_names or ["__none__"]]}
		return {}

	if scope == "self":
		# Self can only see what they created.
		return {"owner": user}

	if scope == "team":
		users = _direct_reportee_users(user)
		users.append(user)
		return {"owner": ["in", users]}

	if scope == "manager":
		users = _downline_users(user)
		users.append(user)
		return {"owner": ["in", users]}

	# Unknown/unset scope: safest default is self-only.
	return {"owner": user}


def _owner_scope_filters(scope, sales_person=None):
	"""Same self/team/manager/admin resolution as _scope_filters, but keyed
	on a plain `owner` field — used for doctypes (Call List, Appointment)
	that don't have a Sales Team child table to filter sales_person through."""
	user = frappe.session.user

	if _is_admin(user):
		sp_list = _parse_multi(sales_person)
		if sp_list:
			return {"owner": ["in", sp_list]}
		return {}

	if scope == "self":
		return {"owner": user}

	if scope == "team":
		users = _direct_reportee_users(user)
		users.append(user)
		return {"owner": ["in", users]}

	if scope == "manager":
		users = _downline_users(user)
		users.append(user)
		return {"owner": ["in", users]}

	return {"owner": user}


def _activity_count(doctype, start, end, scope_filters):
	"""Distinct count of records of `doctype` created in this window."""
	filters = dict(scope_filters)
	filters["creation"] = ["between", [start, end]]
	return len(frappe.get_all(doctype, filters=filters, pluck="name"))


WON_STAGE = "Closed Won"
# Terminal negative stages — excluded from the funnel and from "committed" pipeline.
LOST_STAGES = ["Closed Lost", "Dead"]

SUPPORT_PCT = 0.10
MDF_PCT = 0.10

# Forward-moving stages only (Closed Lost/Dead excluded — they're dead ends, not funnel steps).
FUNNEL_STAGES = [
	"Initial Analysis",
	"POC/Demos/Webinar/Session",
	"Prospecting",
	"Proposal",
	"Negotiation",
	"Order Committed",
	"Closed Won",
]
# TODO confirm: placeholder targets until a real target source is wired up
# (opp-dashboard has the same open placeholder for its period target source).
FUNNEL_TARGETS = {
	"Initial Analysis": 9200000,
	"POC/Demos/Webinar/Session": 8000000,
	"Prospecting": 7200000,
	"Proposal": 5600000,
	"Negotiation": 3600000,
	"Order Committed": 2600000,
	"Closed Won": 2200000,
}
# Gradient applied by position after sorting by value (not by stage name),
# so the blue-to-green taper stays smooth regardless of which stage lands where.
FUNNEL_GRADIENT = ["#3b66f0", "#5c58dd", "#6a4fd6", "#4f8fc7", "#3f9fb0", "#2fa78f", "#1fb177"]


# ---------- shared date-range helpers ----------

def _fy_start(today):
	# Uses the org's actual configured Fiscal Year (via the shared timespan
	# utility) instead of assuming an April 1 start. "this year" is the
	# accepted value for this custom get_timespan_date_range (matches the
	# {"value": "this year", "label": "This Year"} option used elsewhere).
	date_range = get_timespan_date_range("this year")
	if not date_range:
		# Fallback so a bad/unrecognised timespan value never crashes the page.
		year = today.year if today.month >= 4 else today.year - 1
		return getdate(f"{year}-04-01")
	return getdate(date_range[0])


# def _week_bounds_list(today, count=52):
# 	start = _fy_start(today)
# 	weeks = []
# 	for i in range(count):
# 		ws = getdate(add_to_date(start, weeks=i))
# 		we = add_days(ws, 6)
# 		weeks.append({"wk": i + 1, "start": ws, "end": we})
# 	return weeks

def _week_bounds_list(today, count=52):
	fy_start = _fy_start(today)

	# Week 1 is a short week: fy_start through the following Sunday.
	# Every week after that is a full Monday-Sunday block.
	days_to_sunday = (6 - fy_start.weekday()) % 7  # weekday(): Mon=0 ... Sun=6
	week1_end = add_days(fy_start, days_to_sunday)

	weeks = [{"wk": 1, "start": fy_start, "end": week1_end}]
	for i in range(2, count + 1):
		ws = add_days(week1_end, 1 + (i - 2) * 7)
		we = add_days(ws, 6)
		weeks.append({"wk": i, "start": ws, "end": we})

	return weeks


def _period_bounds_list(today, granularity):
	"""Returns buckets in the same shape as _week_bounds_list:
	[{"label": ..., "start": date, "end": date}, ...]
	granularity: 'monthly' | 'quarterly' | 'yearly'
	"""
	fy_start = _fy_start(today)

	if granularity == "monthly":
		buckets = []
		month_start = fy_start.replace(day=1)
		for i in range(12):
			ms = month_start + relativedelta.relativedelta(months=i)
			me = getdate(get_last_day(ms))
			buckets.append({
				"label": ms.strftime("%b %Y"),
				"start": ms,
				"end": me,
			})
		return buckets

	if granularity == "quarterly":
		buckets = []
		month_start = fy_start.replace(day=1)
		for i in range(4):
			qs = month_start + relativedelta.relativedelta(months=i * 3)
			qe = getdate(get_last_day(qs + relativedelta.relativedelta(months=2)))
			buckets.append({
				"label": f"Q{i+1} FY{qs.year}",
				"start": qs,
				"end": qe,
			})
		return buckets

	if granularity == "yearly":
		# Multiple fiscal years side by side: a few years back through the
		# current FY. TODO confirm: how many years back you want shown —
		# defaulting to 3 (current + 2 prior) until confirmed.
		buckets = []
		for i in range(2, -1, -1):
			ys = fy_start.replace(year=fy_start.year - i)
			ye = getdate(get_last_day(ys.replace(year=ys.year + 1) - relativedelta.relativedelta(days=1)))
			buckets.append({
				"label": f"FY{ys.year}",
				"start": ys,
				"end": ye,
			})
		return buckets

	frappe.throw(f"Unknown granularity: {granularity}")



def _periods_data_bulk(buckets, scope_filters, brand=None):
	"""Same as _weeks_data_bulk but works for any bucket list (weeks, months,
	quarters, years) — buckets need 'start'/'end'/'label' keys instead of 'wk'."""
	if not buckets:
		return []
	range_start, range_end = buckets[0]["start"], buckets[-1]["end"]

	filters = _base_filters(scope_filters, brand)
	filters[STAGE_FIELD] = ["not in", LOST_STAGES]
	filters[DATE_FIELD] = ["between", [range_start, range_end]]

	rows = frappe.get_all(
		ITEM_DOCTYPE, filters=filters,
		fields=[ITEM_AMOUNT_FIELD, STAGE_FIELD, DATE_FIELD],
	)

	result = []
	for b in buckets:
		b_start, b_end = getdate(b["start"]), getdate(b["end"])
		won = {"value": 0, "qty": 0}
		committed = {"value": 0, "qty": 0}
		for r in rows:
			row_date = getdate(r.get(DATE_FIELD))
			if b_start <= row_date <= b_end:
				bucket = won if r.get(STAGE_FIELD) == WON_STAGE else committed
				bucket["value"] += flt(r.get(ITEM_AMOUNT_FIELD))
				bucket["qty"] += 1
		result.append({
			"label": b["label"], "start": str(b["start"]), "end": str(b["end"]),
			"won": won, "committed": committed,
		})
	return result



def _calendar_week(today, offset_weeks=0):
	"""Mon-Sun calendar week, offset by whole weeks from this week."""
	monday = add_days(today, -today.weekday() + offset_weeks * 7)
	return monday, add_days(monday, 6)


def _period_bounds(today, period):
	"""period: last_week / this_week / next_week / this_month / next_month"""
	if period == "last_week":
		return _calendar_week(today, -1)
	if period == "this_week":
		return _calendar_week(today, 0)
	if period == "next_week":
		return _calendar_week(today, 1)
	if period == "this_month":
		return today.replace(day=1), getdate(get_last_day(today))
	if period == "next_month":
		next_month_first = today.replace(day=1) + relativedelta.relativedelta(months=1)
		return next_month_first, getdate(get_last_day(next_month_first))
	frappe.throw(f"Unknown period: {period}")


# ---------- query helpers ----------

def _base_filters(scope_filters, brand=None):
	filters = dict(scope_filters)
	filters[FORECAST_FIELD] = "Include"
	brand_list = _parse_multi(brand)
	if brand_list:
		filters[BRAND_FIELD] = ["in", brand_list] if len(brand_list) > 1 else brand_list[0]
	return filters


def _apply_type_filter(filters, opp_type):
	filters = dict(filters)
	if opp_type == "new":
		filters[OPP_TYPE_FIELD] = NEW_TYPE_VALUE
	elif opp_type == "renewal":
		filters[OPP_TYPE_FIELD] = ["!=", NEW_TYPE_VALUE]
	return filters


def _sum_and_count(filters):
	"""qty counts distinct Opportunities (parent), not item rows — matches
	_created()'s convention so every KPI/split/funnel qty across the
	dashboard means 'N opportunities', not 'N item rows'."""
	rows = frappe.get_all(ITEM_DOCTYPE, filters=filters, fields=[ITEM_AMOUNT_FIELD, "parent"])
	total = sum(flt(r.get(ITEM_AMOUNT_FIELD)) for r in rows)
	qty = len({r.get("parent") for r in rows})
	return {"value": total, "qty": qty}


def _closed_won(start, end, scope_filters, brand=None, opp_type=None):
	filters = _base_filters(scope_filters, brand)
	filters[STAGE_FIELD] = WON_STAGE
	filters[DATE_FIELD] = ["between", [start, end]]
	return _sum_and_count(_apply_type_filter(filters, opp_type))


def _committed(start, end, scope_filters, brand=None, opp_type=None):
	filters = _base_filters(scope_filters, brand)
	filters[STAGE_FIELD] = ["not in", [WON_STAGE] + LOST_STAGES]
	filters[DATE_FIELD] = ["between", [start, end]]
	return _sum_and_count(_apply_type_filter(filters, opp_type))


def _created(start, end, scope_filters, brand=None, opp_type=None):
	"""Opportunities actually created in this window — any stage, keyed off
	the item's own `creation` timestamp rather than expected/won date.
	qty counts distinct Opportunities (parent), not item rows — a single
	opportunity with multiple items should only count once."""
	filters = _base_filters(scope_filters, brand)
	filters["creation"] = ["between", [start, end]]
	filters = _apply_type_filter(filters, opp_type)
	rows = frappe.get_all(ITEM_DOCTYPE, filters=filters, fields=[ITEM_AMOUNT_FIELD, "parent"])
	total = sum(flt(r.get(ITEM_AMOUNT_FIELD)) for r in rows)
	qty = len({r.get("parent") for r in rows})
	return {"value": total, "qty": qty}

def _weeks_data_bulk(weeks, scope_filters, brand=None):
	"""Single-query replacement for the old per-week _closed_won/_committed
	loop (was 104 separate queries for 52 weeks — one per won/committed
	call). Pulls every item once for the full 52-week range, then buckets
	in Python by week + won/committed."""
	if not weeks:
		return []
	range_start, range_end = weeks[0]["start"], weeks[-1]["end"]

	filters = _base_filters(scope_filters, brand)
	filters[STAGE_FIELD] = ["not in", LOST_STAGES]
	filters[DATE_FIELD] = ["between", [range_start, range_end]]

	rows = frappe.get_all(
		ITEM_DOCTYPE, filters=filters,
		fields=[ITEM_AMOUNT_FIELD, STAGE_FIELD, DATE_FIELD],
	)

	buckets = {
		w["wk"]: {"won": {"value": 0, "qty": 0}, "committed": {"value": 0, "qty": 0}}
		for w in weeks
	}

	for w in weeks:
		w["_start"] = getdate(w["start"])
		w["_end"] = getdate(w["end"])

	for r in rows:
		row_date = getdate(r.get(DATE_FIELD))
		# Small list (52), linear scan is fine and avoids extra query per row.
		for w in weeks:
			if w["_start"] <= row_date <= w["_end"]:
				key = "won" if r.get(STAGE_FIELD) == WON_STAGE else "committed"
				buckets[w["wk"]][key]["value"] += flt(r.get(ITEM_AMOUNT_FIELD))
				buckets[w["wk"]][key]["qty"] += 1
				break

	return [
		{
			"wk": w["wk"], "start": str(w["start"]), "end": str(w["end"]),
			"won": buckets[w["wk"]]["won"],
			"committed": buckets[w["wk"]]["committed"],
		}
		for w in weeks
	]



def _brand_split(fetch_fn, start, end, scope_filters):
	# Only the brands that actually have matching items in this range.
	filters = _base_filters(scope_filters)
	filters[STAGE_FIELD] = WON_STAGE if fetch_fn is _closed_won else ["not in", [WON_STAGE] + LOST_STAGES]
	filters[DATE_FIELD] = ["between", [start, end]]
	brands = frappe.get_all(ITEM_DOCTYPE, filters=filters, pluck=BRAND_FIELD, distinct=True)
	brands = [b for b in brands if b]
	return {b: fetch_fn(start, end, scope_filters, brand=b) for b in brands}


# ---------- whitelisted endpoints ----------
@frappe.whitelist()
def get_brands():
	return frappe.get_all(
		"Brand",
		fields=["name as value", "brand as label"],
		order_by="brand",
	)
@frappe.whitelist()
def get_sales_persons():
	if not _is_admin(frappe.session.user):
		return []
	return frappe.get_all(
		"Employee",
		filters={"user_id": ["!=", ""], "status": "Active"},
		fields=["user_id as value", "employee_name as label"],
		order_by="employee_name",
	)


@frappe.whitelist()
def get_dashboard_data(scope="team", brand=None, sales_person=None):
	scope_filters = _scope_filters(scope, sales_person)
	today = getdate(nowdate())

	lw_start, lw_end = _period_bounds(today, "last_week")
	tw_start, tw_end = _period_bounds(today, "this_week")
	nw_start, nw_end = _period_bounds(today, "next_week")
	tm_start, tm_end = _period_bounds(today, "this_month")
	nm_start, nm_end = _period_bounds(today, "next_month")

	# def combo(start, end, opp_type):
	# 	"""This Week's New/Renewal split combines Won + Committed for that type."""
	# 	won = _closed_won(start, end, scope_filters, brand, opp_type)
	# 	com = _committed(start, end, scope_filters, brand, opp_type)
	# 	return {"value": won["value"] + com["value"], "qty": won["qty"] + com["qty"]}

	data = {
		"last_week": {
			"won": _closed_won(lw_start, lw_end, scope_filters, brand),
			"won_new": _closed_won(lw_start, lw_end, scope_filters, brand, "new"),
			"won_renewal": _closed_won(lw_start, lw_end, scope_filters, brand, "renewal"),
			"created": _created(lw_start, lw_end, scope_filters, brand),
			"created_new": _created(lw_start, lw_end, scope_filters, brand, "new"),
			"created_renewal": _created(lw_start, lw_end, scope_filters, brand, "renewal"),
		},
		"this_week": {
			"won": _closed_won(tw_start, tw_end, scope_filters, brand),
			"committed": _committed(tw_start, tw_end, scope_filters, brand),
			"won_new": _closed_won(tw_start, tw_end, scope_filters, brand, "new"),
			"won_renewal": _closed_won(tw_start, tw_end, scope_filters, brand, "renewal"),
			"committed_new": _committed(tw_start, tw_end, scope_filters, brand, "new"),
			"committed_renewal": _committed(tw_start, tw_end, scope_filters, brand, "renewal"),
			"created": _created(tw_start, tw_end, scope_filters, brand),
			"created_new": _created(tw_start, tw_end, scope_filters, brand, "new"),
			"created_renewal": _created(tw_start, tw_end, scope_filters, brand, "renewal"),
		},
		"next_week": {
			"total": _committed(nw_start, nw_end, scope_filters, brand),
			"new": _committed(nw_start, nw_end, scope_filters, brand, "new"),
			"renewal": _committed(nw_start, nw_end, scope_filters, brand, "renewal"),
			"created": _created(nw_start, nw_end, scope_filters, brand),
		},
		"this_month": {
            "won": _closed_won(tm_start, tm_end, scope_filters, brand),
            "committed": _committed(tm_start, tm_end, scope_filters, brand),
            "won_new": _closed_won(tm_start, tm_end, scope_filters, brand, "new"),
            "won_renewal": _closed_won(tm_start, tm_end, scope_filters, brand, "renewal"),
            "committed_new": _committed(tm_start, tm_end, scope_filters, brand, "new"),
            "committed_renewal": _committed(tm_start, tm_end, scope_filters, brand, "renewal"),
            "created": _created(tm_start, tm_end, scope_filters, brand),
            "created_new": _created(tm_start, tm_end, scope_filters, brand, "new"),
            "created_renewal": _created(tm_start, tm_end, scope_filters, brand, "renewal"),
        },
		"next_month": {
			"total": _committed(nm_start, nm_end, scope_filters, brand),
			"new": _committed(nm_start, nm_end, scope_filters, brand, "new"),
			"renewal": _committed(nm_start, nm_end, scope_filters, brand, "renewal"),
			"created": _created(nm_start, nm_end, scope_filters, brand),
		},
		"weeks": [],
		"brand_split": {
			"last_week_won": _brand_split(_closed_won, lw_start, lw_end, scope_filters),
			"next_week_committed": _brand_split(_committed, nw_start, nw_end, scope_filters),
			"this_month": _brand_split(_committed, tm_start, tm_end, scope_filters),
			"next_month": _brand_split(_committed, nm_start, nm_end, scope_filters),
		},
		"funnel": [],
		"activity": {},
	}

	owner_scope_filters = _owner_scope_filters(scope, sales_person)
	activity_periods = {
		"last_week": (lw_start, lw_end),
		"this_week": (tw_start, tw_end),
		"next_week": (nw_start, nw_end),
		"this_month": (tm_start, tm_end),
		"next_month": (nm_start, nm_end),
	}
	for period_name, (p_start, p_end) in activity_periods.items():
		data["activity"][period_name] = {
			"calls": _activity_count(CALL_DOCTYPE, p_start, p_end, owner_scope_filters),
			"appointments": _activity_count(APPOINTMENT_DOCTYPE, p_start, p_end, owner_scope_filters),
		}

	data["weeks"] = _weeks_data_bulk(_week_bounds_list(today), scope_filters, brand)

	stage_aggs = []
	for stage in FUNNEL_STAGES:
		filters = _base_filters(scope_filters, brand)
		filters[STAGE_FIELD] = stage
		filters[DATE_FIELD] = ["between", [tm_start, tm_end]]
		agg = _sum_and_count(filters)
		stage_aggs.append({
			"name": stage, "value": agg["value"], "qty": agg["qty"],
			"target": FUNNEL_TARGETS.get(stage),
		})

	# Shape the funnel by value, largest first, instead of the fixed pipeline
	# sequence — with real data the stages aren't always monotonically
	# decreasing in that order (e.g. Closed Won's cumulative count), which
	# broke the taper.
	stage_aggs.sort(key=lambda s: s["value"], reverse=True)
	for i, s in enumerate(stage_aggs):
		s["color"] = FUNNEL_GRADIENT[i % len(FUNNEL_GRADIENT)]

	prev_qty = None
	for s in stage_aggs:
		change_pct, is_drop = None, None
		if prev_qty:
			if s["qty"] <= prev_qty:
				change_pct = round(((prev_qty - s["qty"]) / prev_qty) * 100)
				is_drop = True
			else:
				change_pct = round(((s["qty"] - prev_qty) / prev_qty) * 100)
				is_drop = False
		s["change_pct"] = change_pct
		s["is_drop"] = is_drop
		prev_qty = s["qty"]

	data["funnel"] = stage_aggs

	return data


@frappe.whitelist()
def get_period_view(scope="team", brand=None, sales_person=None, granularity="weekly"):
	scope_filters = _scope_filters(scope, sales_person)
	today = getdate(nowdate())

	if granularity == "weekly":
		buckets = _week_bounds_list(today)
		for b in buckets:
			b["label"] = f"WEEK {b['wk']}"
		return _periods_data_bulk(buckets, scope_filters, brand)

	buckets = _period_bounds_list(today, granularity)
	return _periods_data_bulk(buckets, scope_filters, brand)

@frappe.whitelist()
def get_drill_down(scope="team", brand=None, period=None, segment=None,
                    opp_type=None, wk=None, stage=None, sales_person=None, limit=20):
	scope_filters = _scope_filters(scope, sales_person)
	filters = _base_filters(scope_filters, brand)

	if stage:
		# Funnel click: open pipeline snapshot at that stage, no date filter.
		today = getdate(nowdate())
		tm_start, tm_end = _period_bounds(today, "this_month")
		filters[STAGE_FIELD] = stage
		filters[DATE_FIELD] = ["between", [tm_start, tm_end]]

	elif wk:
		today = getdate(nowdate())
		week = next((w for w in _week_bounds_list(today) if w["wk"] == int(wk)), None)
		if not week:
			frappe.throw("Invalid week number")
		filters[STAGE_FIELD] = WON_STAGE if segment == "won" else ["not in", [WON_STAGE] + LOST_STAGES]
		filters[DATE_FIELD] = ["between", [week["start"], week["end"]]]

	elif period:
		today = getdate(nowdate())
		start, end = _period_bounds(today, period)
		if segment == "created":
			# Any stage — filtered by when the item was actually created, not
			# by expected/won date.
			filters["creation"] = ["between", [start, end]]
		else:
			if segment == "won" or (period == "last_week" and not segment):
				filters[STAGE_FIELD] = WON_STAGE
			elif segment == "committed" or period in ("next_week", "this_month", "next_month"):
				filters[STAGE_FIELD] = ["not in", [WON_STAGE] + LOST_STAGES]
			# else: This Week combined New/Renewal split (no single segment given) —
			# left unfiltered by stage, approximated across both Won and open items.
			filters[DATE_FIELD] = ["between", [start, end]]

	filters = _apply_type_filter(filters, opp_type)

	# Step 1: matching Opportunity Item names — everything needed to filter
	# (stage/date/type/brand) lives on this doctype directly now.
	item_names = frappe.get_all(ITEM_DOCTYPE, filters=filters, pluck="name", order_by="parent desc")
	if not item_names:
		return {"rows": [], "total": 0}

	# Step 2: full row detail with Buying/ORC Amount, matched the same way as
	# the existing report (correlated by item_code/qty/description — there's
	# no stored link field). The only thing pulled from Opportunity is
	# party_name (customer) — everything else is Opportunity Item's own data.
	items = frappe.db.sql(
		"""
		select
			`tabOpportunity Item`.parent as opportunity,
			`tabOpportunity`.party_name as customer,
			`tabOpportunity Item`.item_code,
			`tabOpportunity Item`.item_name,
			`tabOpportunity Item`.brand,
			`tabOpportunity Item`.qty as qty,
			`tabOpportunity Item`.rate as rate,
			`tabOpportunity Item`.amount as amount,
			`tabOpportunity Item`.creation as creation,
			(CASE WHEN tpq.amount IS NULL THEN 0 ELSE tpq.amount END) as buying_amount,
			(CASE WHEN `tabOpportunity Item`.orc = 1 AND torc.commission_amount IS NOT NULL
				THEN torc.commission_amount ELSE 0 END) as orc_amount
		from `tabOpportunity Item`
		left join `tabOpportunity` on `tabOpportunity`.name = `tabOpportunity Item`.parent
		left join (
			select tsq.name as name, tsqi.item_code as item_code, tsqi.rate as rate,
				tsqi.description as description, tsqi.qty as qty, tsqi.amount as amount,
				tsq.opportunity as opportunity
			from `tabSupplier Quotation` tsq
			left join `tabSupplier Quotation Item` tsqi
				on tsqi.parent = tsq.name and tsqi.recommended_ = 1
		) as tpq on tpq.opportunity = `tabOpportunity Item`.parent
			and `tabOpportunity Item`.item_code = tpq.item_code
			and `tabOpportunity Item`.qty = tpq.qty
			and `tabOpportunity Item`.description = tpq.description
		left join (
			select toi2.commission_amount as commission_amount, tol.opportunity_id as opportunity_id,
				toi2.item_code as item_code, toi2.qty as qty, toi2.rate as rate,
				toi2.description as description
			from `tabORC Item` toi2
			left join `tabORC List` tol on toi2.parent = tol.name
			where tol.docstatus = 1 and tol.status != 'Duplicate'
		) as torc on torc.opportunity_id = `tabOpportunity Item`.parent
			and `tabOpportunity Item`.item_code = torc.item_code
			and `tabOpportunity Item`.qty = torc.qty
			and `tabOpportunity Item`.rate = torc.rate
			and `tabOpportunity Item`.description = torc.description
		where `tabOpportunity Item`.name in %(item_names)s
		group by `tabOpportunity Item`.name
		order by `tabOpportunity Item`.parent desc
		""",
		{"item_names": tuple(item_names)},
		as_dict=True,
	)

	# Step 3: Margin / Net Profit — totals come from Opportunity Item, not Opportunity.
	for it in items:
		selling_amount = flt(it["amount"])
		buying_amount = flt(it["buying_amount"])
		orc_amount = flt(it["orc_amount"])
		margin = selling_amount - buying_amount - orc_amount
		it["amount"] = selling_amount
		it["buying_amount"] = buying_amount
		it["orc_amount"] = orc_amount
		it["margin"] = margin
		it["net_profit"] = margin - (margin * SUPPORT_PCT) - (margin * MDF_PCT)

	total = len(items)
	return {"rows": items[: int(limit)], "total": total}


ACTIVITY_PERIODS = [
	{"key": "last_week", "label": "Last Week"},
	{"key": "this_week", "label": "This Week"},
	{"key": "next_week", "label": "Next Week"},
	{"key": "this_month", "label": "This Month"},
	{"key": "next_month", "label": "Next Month"},
]


def _activity_scope_filters(scope, sales_person=None):
	user = frappe.session.user
	if _is_admin(user):
		return {}
	if scope == "self":
		return {"owner": user}
	if scope == "team":
		users = _direct_reportee_users(user)
		users.append(user)
		return {"owner": ["in", users]}
	if scope == "manager":
		users = _downline_users(user)
		users.append(user)
		return {"owner": ["in", users]}
	return {"owner": user}


@frappe.whitelist()
def get_activity_data(scope="team", sales_person=None):
	scope_filters = _activity_scope_filters(scope, sales_person)
	today = getdate(nowdate())
	out = {}
	for p in ACTIVITY_PERIODS:
		start, end = _period_bounds(today, p["key"])
		call_filters = dict(scope_filters)
		call_filters["creation"] = ["between", [start, end]]
		appt_filters = dict(scope_filters)
		appt_filters["creation"] = ["between", [start, end]]
		out[p["key"]] = {
			"calls": frappe.db.count("Call List", filters=call_filters),
			"appointments": frappe.db.count("Appointment", filters=appt_filters),
		}
	return out


@frappe.whitelist()
def get_activity_drill_down(scope="team", sales_person=None, period=None, kind="calls", limit=20):
	scope_filters = _activity_scope_filters(scope, sales_person)
	today = getdate(nowdate())
	start, end = _period_bounds(today, period)
	filters = dict(scope_filters)
	filters["creation"] = ["between", [start, end]]

	doctype = "Call List" if kind == "calls" else "Appointment"
	fields = ["name", "creation", "status", "owner"]
	if doctype == "Call List":
		pass
	else:
		fields += ["customer_name", "scheduled_time"]

	rows = frappe.get_all(doctype, filters=filters, fields=fields, order_by="creation desc", limit_page_length=0)
	total = len(rows)
	return {"rows": rows[: int(limit)], "total": total, "kind": kind}




def _first_time_buyer_names(start, end, scope_filters):
	"""Customers (party_name) whose EARLIEST Opportunity ever was created in
	this window — their first-ever deal, not just any deal created now."""
	filters = dict(scope_filters)
	# admin/sales-person scope keys on `parent` (Opportunity Item's parent
	# field) — Opportunity itself uses `name` for the same concept.
	if "parent" in filters:
		filters["name"] = filters.pop("parent")

	opps = frappe.get_all(
		"Opportunity", filters=filters,
		fields=["party_name", "creation"], order_by="party_name",
	)
	first_seen = {}
	for o in opps:
		if not o.party_name:
			continue
		if o.party_name not in first_seen or o.creation < first_seen[o.party_name]:
			first_seen[o.party_name] = o.creation
	return [
		cust for cust, first_dt in first_seen.items()
		if start <= getdate(first_dt) <= end
	]


def _new_customer_records_count(start, end, scope_filters):
	"""Customer doctype records actually created in this window."""
	filters = dict(scope_filters)
	if "parent" in filters:
		# Customer has no `parent` concept — TODO confirm: admin narrowed to
		# specific salesperson(s) currently falls back to unfiltered (all
		# new customers) for this metric since there's no clean mapping.
		filters = {}
	filters["creation"] = ["between", [start, end]]
	return frappe.db.count("Customer", filters=filters)


def _pct_change(curr, prev):
	if not prev:
		return None
	return round(((curr - prev) / prev) * 100)


@frappe.whitelist()
def get_new_customers_data(scope="team", sales_person=None):
	scope_filters = _scope_filters(scope, sales_person)
	today = getdate(nowdate())

	tm_start, tm_end = _period_bounds(today, "this_month")
	last_month_first = tm_start - relativedelta.relativedelta(months=1)
	lm_start, lm_end = last_month_first, getdate(get_last_day(last_month_first))

	tw_start, tw_end = _period_bounds(today, "this_week")
	lw_start, lw_end = _period_bounds(today, "last_week")

	def counts(start, end):
		return {
			"new_records": _new_customer_records_count(start, end, scope_filters),
			"first_time_buyers": len(_first_time_buyer_names(start, end, scope_filters)),
		}

	tm, lm = counts(tm_start, tm_end), counts(lm_start, lm_end)
	tw, lw = counts(tw_start, tw_end), counts(lw_start, lw_end)

	return {
		"this_month": {
			"new_records": tm["new_records"], "new_records_prev": lm["new_records"],
			"new_records_change": _pct_change(tm["new_records"], lm["new_records"]),
			"first_time_buyers": tm["first_time_buyers"], "first_time_buyers_prev": lm["first_time_buyers"],
			"first_time_buyers_change": _pct_change(tm["first_time_buyers"], lm["first_time_buyers"]),
		},
		"this_week": {
			"new_records": tw["new_records"], "new_records_prev": lw["new_records"],
			"new_records_change": _pct_change(tw["new_records"], lw["new_records"]),
			"first_time_buyers": tw["first_time_buyers"], "first_time_buyers_prev": lw["first_time_buyers"],
			"first_time_buyers_change": _pct_change(tw["first_time_buyers"], lw["first_time_buyers"]),
		},
	}

@frappe.whitelist()
def get_new_customers_drill_down(scope="team", sales_person=None, period="this_month", kind="records", limit=20):
	scope_filters = _scope_filters(scope, sales_person)
	today = getdate(nowdate())

	if period == "this_month":
		start, end = _period_bounds(today, "this_month")
	elif period == "this_week":
		start, end = _period_bounds(today, "this_week")
	else:
		frappe.throw(f"Unknown period: {period}")

	if kind == "records":
		filters = dict(scope_filters)
		if "parent" in filters:
			# Customer has no salesperson link the way Opportunity does —
			# TODO confirm: admin narrowed to specific salesperson(s) falls
			# back to unfiltered here, matching get_new_customers_data.
			filters = {}
		filters["creation"] = ["between", [start, end]]
		rows = frappe.get_all(
			"Customer", filters=filters,
			fields=["name", "customer_name", "creation"],
			order_by="creation desc",
		)
	elif kind == "buyers":
		names = _first_time_buyer_names(start, end, scope_filters)
		if not names:
			rows = []
		else:
			customer_names = frappe.get_all(
				"Customer", filters={"name": ["in", names]},
				fields=["name", "customer_name", "creation"],
				order_by="creation desc",
			)
			rows = customer_names
	else:
		frappe.throw(f"Unknown kind: {kind}")

	total = len(rows)
	return {"rows": rows[: int(limit)], "total": total, "kind": kind}



RENEWAL_DOCTYPE = "Renewal List"
RENEWAL_OWNER_FIELD = "renewal_owner"


def _renewal_scope_filters():
	"""renewal_owner = current user, except System Manager/Administrator who
	see everything (no owner restriction)."""
	user = frappe.session.user
	if _is_admin(user):
		return {}
	return {RENEWAL_OWNER_FIELD: user}


@frappe.whitelist()
def get_renewals_data():
	scope_filters = _renewal_scope_filters()
	today = getdate(nowdate())
	tm_start, tm_end = _period_bounds(today, "this_month")

	def sum_and_count(filters):
		rows = frappe.get_all(RENEWAL_DOCTYPE, filters=filters, fields=["total_amount"])
		return {"value": sum(flt(r.get("total_amount")) for r in rows), "qty": len(rows)}

	# This Month: renewals whose end_date falls in this month.
	this_month_filters = dict(scope_filters)
	this_month_filters["end_date"] = ["between", [tm_start, tm_end]]
	this_month = sum_and_count(this_month_filters)

	# New Created: renewals whose start_date falls in this month.
	new_created_filters = dict(scope_filters)
	new_created_filters["start_date"] = ["between", [tm_start, tm_end]]
	new_created = sum_and_count(new_created_filters)

	# Overdue: status = Active and end_date is in the past.
	overdue_filters = dict(scope_filters)
	overdue_filters["status"] = "Active"
	overdue_filters["end_date"] = ["<", today]
	overdue = sum_and_count(overdue_filters)

	return {
		"this_month": this_month,
		"new_created": new_created,
		"overdue": overdue,
	}



@frappe.whitelist()
def get_renewals_drill_down(segment="this_month", limit=20):
	scope_filters = _renewal_scope_filters()
	today = getdate(nowdate())
	tm_start, tm_end = _period_bounds(today, "this_month")

	filters = dict(scope_filters)
	if segment == "this_month":
		filters["end_date"] = ["between", [tm_start, tm_end]]
	elif segment == "new_created":
		filters["start_date"] = ["between", [tm_start, tm_end]]
	elif segment == "overdue":
		filters["status"] = "Active"
		filters["end_date"] = ["<", today]
	else:
		frappe.throw(f"Unknown segment: {segment}")

	rows = frappe.get_all(
		RENEWAL_DOCTYPE, filters=filters,
		fields=["name", "customer_name", "renewal_owner", "start_date", "end_date", "total_amount", "status"],
		order_by="end_date asc",
	)
	total = len(rows)
	return {"rows": rows[: int(limit)], "total": total}