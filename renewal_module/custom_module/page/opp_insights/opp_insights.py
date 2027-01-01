import frappe
from dateutil import relativedelta
from frappe.utils import add_days, flt, get_last_day, getdate

from renewal_module.renewal_module.report.sales_based_on_timespan.test_timespan import (
	get_timespan_date_range,
)

ITEM_DOCTYPE = "Opportunity Item"
BRAND_FIELD = "brand"
OPP_TYPE_FIELD = "opportunity_type"
STAGE_FIELD = "sales_stage"
FORECAST_FIELD = "forecast"
DATE_FIELD = "expected_date"
NEW_TYPE_VALUE = "New"

WON_STAGE = "Closed Won"
LOST_STAGES = ["Closed Lost", "Dead"]
CLOSURE_STAGES = [WON_STAGE, "Closed Lost"]  # the stages that have a Closure Date

SUPPORT_PCT = 0.10
MDF_PCT = 0.10


def _parse_multi(value):
	"""Normalize a filter value (None, string, list, or '|||'-joined string) into a clean list."""
	if not value or value in (None, "", "All Brands"):
		return []
	if isinstance(value, (list, tuple)):
		return [v for v in value if v]
	return [v for v in str(value).split("|||") if v]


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


def _fy_start(today):
	date_range = get_timespan_date_range("this year")
	if not date_range:
		year = today.year if today.month >= 4 else today.year - 1
		return getdate(f"{year}-04-01")
	return getdate(date_range[0])


def _week_bounds_list(today, count=52):
	fy_start = _fy_start(today)
	days_to_sunday = (6 - fy_start.weekday()) % 7  # weekday(): Mon=0 ... Sun=6
	week1_end = add_days(fy_start, days_to_sunday)

	weeks = [{"wk": 1, "start": fy_start, "end": week1_end}]
	for i in range(2, count + 1):
		ws = add_days(week1_end, 1 + (i - 2) * 7)
		we = add_days(ws, 6)
		weeks.append({"wk": i, "start": ws, "end": we})

	return weeks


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


def _parse_multi_local(value):
	if not value:
		return []
	if isinstance(value, (list, tuple)):
		return [v for v in value if v]
	return [v for v in str(value).split("|||") if v]


def _user_sales_persons(users):
	"""Resolve a list of User ids to their linked Sales Person names, via
	User -> Employee -> Sales Person. Local to opp-insights only — the
	dashboard's own scope logic is untouched."""
	if not users:
		return []
	employees = frappe.get_all("Employee", filters={"user_id": ["in", users]}, pluck="name")
	if not employees:
		return []
	return frappe.get_all("Sales Person", filters={"employee": ["in", employees]}, pluck="name")


def _oi_sales_person_opp_names(sales_person_list):
	"""Opportunity names where any of these Sales Person names appear in the
	Sales Team child table's actual `sales_person` field — NOT the shared
	dashboard helper, which is wired to filter on `owner` instead due to a
	field-name mismatch in SALES_PERSON_FIELD."""
	if not sales_person_list:
		return []
	return list(set(frappe.get_all(
		"Sales Team",
		filters={"sales_person": ["in", sales_person_list]},
		pluck="parent",
	)))


def _oi_scope_filters(scope, sales_person=None):
	user = frappe.session.user

	if _is_admin(user):
		sp_list = _parse_multi(sales_person)
		if sp_list:
			opp_names = _oi_sales_person_opp_names(sp_list)
			return {"parent": ["in", opp_names or ["__none__"]]}
		return {}

	if scope == "self":
		allowed_sp_list = _user_sales_persons([user])
	elif scope == "team":
		users = _direct_reportee_users(user)
		users.append(user)
		allowed_sp_list = _user_sales_persons(users)
	elif scope == "manager":
		users = _downline_users(user)
		users.append(user)
		allowed_sp_list = _user_sales_persons(users)
	else:
		allowed_sp_list = _user_sales_persons([user])

	# Honor the user's Sales Person filter selection, but never let it
	# widen visibility beyond what their scope already allows — a
	# non-admin can narrow to one of their own team's Sales Persons,
	# not pick someone outside their team.
	selected_sp_list = _parse_multi(sales_person)
	if selected_sp_list:
		sp_list = [sp for sp in selected_sp_list if sp in allowed_sp_list]
	else:
		sp_list = allowed_sp_list

	frappe.log_error(
		title="opp-insights sp filter debug",
		message=f"user={user} scope={scope} raw_sales_person={sales_person!r} "
		        f"allowed_sp_list={allowed_sp_list} selected_sp_list={selected_sp_list} sp_list={sp_list}",
	)

	opp_names = _oi_sales_person_opp_names(sp_list)
	return {"parent": ["in", opp_names or ["__none__"]]}


def _timespan_range(today, timespan):
	if timespan == "this_week":
		return _period_bounds(today, "this_week")
	if timespan == "last_week":
		return _period_bounds(today, "last_week")
	if timespan == "this_month":
		return _period_bounds(today, "this_month")
	if timespan == "last_month":
		last_month_first = today.replace(day=1) - relativedelta.relativedelta(months=1)
		return last_month_first, getdate(get_last_day(last_month_first))
	if timespan == "this_quarter":
		fy_start = _fy_start(today)
		months_since_fy_start = (today.year - fy_start.year) * 12 + (today.month - fy_start.month)
		quarter_index = months_since_fy_start // 3
		qs = fy_start + relativedelta.relativedelta(months=quarter_index * 3)
		qe = getdate(get_last_day(qs + relativedelta.relativedelta(months=2)))
		return qs, qe
	if timespan == "last_quarter":
		fy_start = _fy_start(today)
		months_since_fy_start = (today.year - fy_start.year) * 12 + (today.month - fy_start.month)
		quarter_index = months_since_fy_start // 3
		this_qs = fy_start + relativedelta.relativedelta(months=quarter_index * 3)
		last_qs = this_qs - relativedelta.relativedelta(months=3)
		last_qe = getdate(get_last_day(last_qs + relativedelta.relativedelta(months=2)))
		return last_qs, last_qe
	if timespan == "this_year":
		fy_start = _fy_start(today)
		return fy_start, getdate(get_last_day(fy_start.replace(year=fy_start.year + 1) - relativedelta.relativedelta(days=1)))
	if timespan == "last_year":
		fy_start = _fy_start(today)
		last_fy_start = fy_start.replace(year=fy_start.year - 1)
		return last_fy_start, getdate(get_last_day(last_fy_start.replace(year=last_fy_start.year + 1) - relativedelta.relativedelta(days=1)))
	frappe.throw(f"Unknown timespan: {timespan}")


def _closure_item_names(start, end, stages=None):
	"""Based On = Closure Date: won and lost items by Closure Date, or by Expected Date when it is empty.
	Same rule as Opportunity Dashboard V3 / V4: an item with no stage of its own has the opportunity's."""
	stages = [s for s in stages or CLOSURE_STAGES if s in CLOSURE_STAGES]
	if not stages:
		return []  # only open stages picked: they have no Closure Date
	return frappe.db.sql_list("""
		select oi.name from `tabOpportunity Item` oi join `tabOpportunity` o on o.name = oi.parent
		where oi.parenttype = 'Opportunity' and coalesce(nullif(oi.sales_stage, ''), o.sales_stage) in %s
			and coalesce(oi.custom_closure_date, oi.expected_date, o.expected_closing, o.transaction_date, date(o.creation)) between %s and %s
	""", (stages, getdate(start), getdate(end)))


@frappe.whitelist()
def get_full_report(scope="team", brand=None, period=None, segment=None,
                     opp_type=None, wk=None, stage=None, sales_person=None,
                     based_on=None, timespan=None, custom_from=None, custom_to=None,
                     party=None, item_group=None, sales_stage=None, forecast=None,
                     group_by="customer", limit=100, offset=0, dash=None, opportunity_type=None):
	if dash:
		# Opened from the Opportunity Dashboard. The dashboard's fixed parts (scope, aging,
		# type) stay; stage / brand / item group / sales person / dates come from this page's
		# filter controls (pre-filled from the dashboard click), resolved with the dashboard's rules.
		from renewal_module.custom_module.page.opportunity_dashboard.opportunity_dashboard import get_dashboard_item_names
		d = frappe.parse_json(dash) if isinstance(dash, str) else dict(dash)
		d.pop("forecast", None)  # this page's Forecast control applies it (below)
		d["stages"] = _parse_multi(sales_stage)
		d["brands"] = _parse_multi(brand)
		d["brand"] = None
		d["item_group"] = _parse_multi(item_group)
		d["opp_types"] = _parse_multi(opportunity_type)
		d["opp_type"] = None  # the Opportunity Type control replaces the dashboard's New / Renewal split
		sps = _parse_multi(sales_person)
		if d.get("person") and sps != [d["person"]]:
			d["person"] = None
		if not d.get("person"):
			d["sps"] = sps
		d["from"] = d["to"] = d["created_from"] = d["created_to"] = None
		rng = None
		if custom_from and custom_to:
			rng = (custom_from, custom_to)
		elif timespan:
			rng = get_timespan_date_range(timespan)
			if not rng:
				frappe.throw(f"Unknown timespan: {timespan}")
		if rng and based_on == "creation":
			d["created_from"], d["created_to"], d["no_dates"] = str(rng[0]), str(rng[1]), 1
		elif rng:
			d["from"], d["to"], d["no_dates"] = str(rng[0]), str(rng[1]), 0
		else:
			d["no_dates"] = 1
		review, expected_only, no_match = d.get("src") == "review", False, False
		if not review and based_on == "closure":
			# the dashboards already count won and lost items by Closure Date; other stages have none
			d["stages"] = [s for s in d["stages"] or CLOSURE_STAGES if s in CLOSURE_STAGES]
			no_match = not d["stages"]  # only open stages picked
		elif not review and rng and based_on == "expected" and d["stages"] and set(d["stages"]) <= set(CLOSURE_STAGES):
			# a won / lost click opens on Closure Date, so Expected Date was picked by the user: use that date itself
			expected_only, d["no_dates"] = True, 1
		if d.get("src") == "v3":  # Opportunity Dashboard V3 counts by its own rules
			from renewal_module.custom_module.page.opportunity_dashboard_v3.opportunity_dashboard_v3 import get_item_names
			names = get_item_names(d)
		elif d.get("src") == "review":  # Review Dashboard: commits, slips and wins by its date history
			from renewal_module.custom_module.page.review_dashboard.review_dashboard import get_insight_item_names
			names = get_insight_item_names(d)
		else:
			names = get_dashboard_item_names(d)
		if review and based_on == "closure" and rng:
			names = list(set(names) & set(_closure_item_names(*rng)))
		if no_match:
			names = []
		filters = {"name": ["in", names or ["__none__"]]}
		if expected_only:
			filters[DATE_FIELD] = ["between", [getdate(rng[0]), getdate(rng[1])]]
		brand = item_group = sales_stage = None  # already applied above
	else:
		scope_filters = _oi_scope_filters(scope, sales_person)
		filters = _base_filters(scope_filters, brand)

	# New explicit filters (based_on/timespan/custom range) take priority
	# over the dashboard's pre-filled period/segment/wk/stage args when
	# present — this lets the user override what the "More" link pre-filled.
	if dash:
		pass
	elif timespan or custom_from or based_on:
		date_field = "creation" if based_on == "creation" else DATE_FIELD
		if custom_from and custom_to:
			start, end = getdate(custom_from), getdate(custom_to)
		elif timespan:
			date_range = get_timespan_date_range(timespan)
			if not date_range:
				frappe.throw(f"Unknown timespan: {timespan}")
			start, end = getdate(date_range[0]), getdate(date_range[1])
		else:
			today = getdate(frappe.utils.nowdate())
			start, end = _period_bounds(today, "this_month")
		if based_on == "closure":
			filters["name"] = ["in", _closure_item_names(start, end, _parse_multi(sales_stage)) or ["__none__"]]
			sales_stage = None  # already applied
		else:
			filters[date_field] = ["between", [start, end]]

	elif stage:
		today = getdate(frappe.utils.nowdate())
		tm_start, tm_end = _period_bounds(today, "this_month")
		filters[STAGE_FIELD] = stage
		filters[DATE_FIELD] = ["between", [tm_start, tm_end]]

	elif wk:
		today = getdate(frappe.utils.nowdate())
		week = next((w for w in _week_bounds_list(today) if w["wk"] == int(wk)), None)
		if not week:
			frappe.throw("Invalid week number")
		filters[STAGE_FIELD] = WON_STAGE if segment == "won" else ["not in", [WON_STAGE] + LOST_STAGES]
		filters[DATE_FIELD] = ["between", [week["start"], week["end"]]]

	elif period:
		today = getdate(frappe.utils.nowdate())
		start, end = _period_bounds(today, period)
		if segment == "created":
			filters["creation"] = ["between", [start, end]]
		else:
			if segment == "won" or (period == "last_week" and not segment):
				filters[STAGE_FIELD] = WON_STAGE
			elif segment == "committed" or period in ("next_week", "this_month", "next_month"):
				filters[STAGE_FIELD] = ["not in", [WON_STAGE] + LOST_STAGES]
			filters[DATE_FIELD] = ["between", [start, end]]

	filters = _apply_type_filter(filters, opp_type)

	# New multiselect filters — override brand/stage from the base filters
	# if the user picked something explicitly here.
	party_list = _parse_multi_local(party)
	if party_list:
		# party lives on Opportunity, not Opportunity Item — resolve to
		# matching Opportunity names first, then filter items by parent.
		opp_names = frappe.get_all("Opportunity", filters={"party_name": ["in", party_list]}, pluck="name")
		filters["parent"] = ["in", opp_names or ["__none__"]]

	item_group_list = _parse_multi_local(item_group)
	if item_group_list:
		filters["item_group"] = ["in", item_group_list]

	opp_type_list = _parse_multi_local(opportunity_type)
	if opp_type_list and not dash:
		filters["opportunity_type"] = ["in", opp_type_list]

	sales_stage_list = _parse_multi_local(sales_stage)
	if sales_stage_list:
		filters[STAGE_FIELD] = ["in", sales_stage_list]

	# Forecast is a plain Include/Exclude select on Opportunity Item — no
	# filter applied at all when left as "None" (the default).
	if forecast in ("Include", "Exclude"):
		filters["forecast"] = forecast

		# Step 1: Get ALL matching Opportunity Item names — no pagination here,
	# since we need every item to group correctly by customer before we can
	# paginate by customer (not by raw item row).
	all_item_names = frappe.get_all(ITEM_DOCTYPE, filters=filters, pluck="name", order_by="parent desc")
	if not all_item_names:
		return {"rows": [], "total": 0, "total_customers": 0}

	# Step 2: Full row detail with Buying/ORC Amount and customer info
	items = frappe.db.sql(
		"""
		select
			`tabOpportunity Item`.parent as opportunity,
			`tabOpportunity`.party_name as customer,
			`tabOpportunity`.subject as subject,
			`tabOpportunity Item`.item_code,
			`tabOpportunity Item`.item_name,
			`tabOpportunity Item`.brand,
			`tabOpportunity Item`.opportunity_type,
			`tabOpportunity Item`.forecast,
			`tabOpportunity Item`.qty as qty,
			`tabOpportunity Item`.rate as rate,
			`tabOpportunity Item`.amount as amount,
			`tabOpportunity Item`.creation as creation,
			`tabOpportunity Item`.expected_date as expected_date,
			`tabOpportunity Item`.sales_stage as sales_stage,
			(CASE WHEN tpq.amount IS NULL THEN 0 ELSE tpq.amount END) as buying_amount,
			(CASE WHEN `tabOpportunity Item`.orc = 1 AND torc.commission_amount IS NOT NULL
				THEN torc.commission_amount ELSE 0 END) as orc_amount,
			sp.sales_persons as sales_person
		from `tabOpportunity Item`
		left join `tabOpportunity` on `tabOpportunity`.name = `tabOpportunity Item`.parent
		left join (
			select parent, group_concat(distinct sales_person separator ', ') as sales_persons
			from `tabSales Team`
			group by parent
		) as sp on sp.parent = `tabOpportunity Item`.parent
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
		{"item_names": tuple(all_item_names)},
		as_dict=True,
	)

	# Step 3: Calculate Margin / Net Profit
	# Margin = Selling - (Buying + ORC), but only when Buying Amount is
	# actually known (> 0) — if Buying Amount is 0 (unmatched/missing
	# purchase data), Margin should show 0 rather than a misleading
	# Selling-minus-ORC figure.
	# Grand totals for the summary cards — accumulated over every item
	# matching the current filters, BEFORE Step 4 slices `rows` down to
	# whichever page/tab of groups is being returned. So the cards always
	# reflect the full filtered set, unaffected by pagination or group_by.
	totals = {"selling_amount": 0, "buying_amount": 0, "orc_amount": 0, "margin": 0, "net_profit": 0}
	for it in items:
		selling_amount = flt(it["amount"])
		buying_amount = flt(it["buying_amount"])
		orc_amount = flt(it["orc_amount"])

		if buying_amount:
			margin = selling_amount - (buying_amount + orc_amount)
		else:
			margin = 0

		net_profit = margin - (margin * SUPPORT_PCT) - (margin * MDF_PCT)

		it["amount"] = selling_amount
		it["buying_amount"] = buying_amount
		it["orc_amount"] = orc_amount
		it["margin"] = margin
		it["net_profit"] = net_profit

		totals["selling_amount"] += selling_amount
		totals["buying_amount"] += buying_amount
		totals["orc_amount"] += orc_amount
		totals["margin"] += margin
		totals["net_profit"] += net_profit

		# Step 4: Group by the requested key, sort by total value (matches the
	# frontend's own grouping/sort order), then paginate the GROUPS — not the
	# raw item rows — so a group's opportunities never get cut mid-group.
	# group_by="customer" is the original/default behavior, unchanged.
	GROUP_KEY_FIELD = {
		"customer": "customer",
		"brand": "brand",
		"sales_stage": "sales_stage",
	}

	def _group_keys_for_item(it, group_by):
		# sales_person is a comma-joined string (an item can have several
		# sales team members) — split it so the item counts under EACH
		# named person's bucket. This means summing every sales-person
		# bucket's total can exceed the true grand total when an item has
		# more than one person on it; that's expected, not a bug.
		if group_by == "sales_person":
			raw = it.get("sales_person") or ""
			names = [n.strip() for n in raw.split(",") if n.strip()]
			return names or ["Unknown"]
		key_field = GROUP_KEY_FIELD.get(group_by, "customer")
		return [it.get(key_field) or "Unknown"]

	groups = {}
	group_order = []
	for it in items:
		for key in _group_keys_for_item(it, group_by):
			if key not in groups:
				groups[key] = {"total": 0, "items": []}
				group_order.append(key)
			groups[key]["total"] += flt(it["amount"])
			groups[key]["items"].append(it)

	sorted_keys = sorted(group_order, key=lambda k: groups[k]["total"], reverse=True)
	total_groups = len(sorted_keys)

	limit = int(limit)
	offset = int(offset)
	page_keys = sorted_keys[offset: offset + limit] if limit > 0 else sorted_keys

	rows = []
	for key in page_keys:
		rows.extend(groups[key]["items"])

	return {"rows": rows, "total": len(items), "total_customers": total_groups, "totals": totals}

@frappe.whitelist()
def get_parties(txt="", limit=20):
	filters = {}
	if txt:
		filters["customer_name"] = ["like", f"%{txt}%"]
	customers = frappe.get_all(
		"Customer",
		filters=filters,
		fields=["name as value", "customer_name as label", "territory", "industry"],
		order_by="customer_name",
		limit_page_length=int(limit),
	)

	# Sales Person isn't a direct Customer field — pulled from the Sales
	# Team child table via any Opportunity linked to this customer.
	# TODO confirm: if Customer has a more direct/default sales person field
	# in your setup, tell me and I'll switch to reading it straight off
	# Customer instead of this per-customer lookup.
	for c in customers:
		sp = frappe.db.sql(
			"""
			select st.sales_person
			from `tabSales Team` st
			inner join `tabOpportunity` o on o.name = st.parent
			where o.party_name = %(customer)s
			limit 1
			""",
			{"customer": c["value"]},
			as_dict=True,
		)
		c["sales_person"] = sp[0]["sales_person"] if sp else None

	return customers

@frappe.whitelist()
def get_item_groups():
	return frappe.get_all(
		"Item Group",
		fields=["name as value", "name as label"],
		order_by="name",
	)


@frappe.whitelist()
def get_opportunity_types():
	# Opportunity Type values used on item lines (New, Renewal, Additional, Add-on, Upgrade ...)
	types = frappe.db.sql_list("""
		SELECT DISTINCT opportunity_type FROM `tabOpportunity Item`
		WHERE IFNULL(opportunity_type, '') != '' ORDER BY opportunity_type
	""")
	return [{"value": t, "label": t} for t in types]


@frappe.whitelist()
def get_sales_stages():
	# Same stage list used by the dashboard's funnel, plus the two terminal
	# negative stages so this report can also show Closed Lost / Dead.
	stages = [
		"Initial Analysis", "POC/Demos/Webinar/Session", "Prospecting",
		"Proposal", "Negotiation", "Order Committed", "Closed Won",
		"Closed Lost", "Dead",
	]
	return [{"value": s, "label": s} for s in stages]    


@frappe.whitelist()
def get_sales_person_options():
	user = frappe.session.user

	if _is_admin(user):
		return frappe.get_all(
			"Sales Person",
			fields=["name as value", "name as label"],
			order_by="name",
		)

	# Same visibility as the report's default "team" scope: the logged-in
	# user's own Sales Person plus their direct reportees'. So User A sees
	# Sales Persons for anyone reporting directly to A (plus A themself),
	# and User D sees D plus D's own direct team — not the full downline.
	users = _direct_reportee_users(user)
	users.append(user)
	sp_list = _user_sales_persons(users)

	return frappe.get_all(
		"Sales Person",
		filters={"name": ["in", sp_list or ["__none__"]]},
		fields=["name as value", "name as label"],
		order_by="name",
	)


@frappe.whitelist()
def get_brands():
	return frappe.get_all(
		"Brand",
		fields=["name as value", "brand as label"],
		order_by="brand",
	)