import json
from datetime import datetime, date, timedelta

import frappe
from frappe.utils import flt, getdate, today

from renewal_module.renewal_module.report.sales_based_on_timespan.test_timespan import get_timespan_date_range


from renewal_module.custom_module.page.review_dashboard_1.review_dashboard_1 import (
	_is_admin, _direct_reportee_users,
)


from renewal_module.custom_module.page.review_dashboard_1.review_dashboard_1 import (
	_is_admin, _direct_reportee_users, SUPPORT_PCT, MDF_PCT,
)


# ---------------------------------------------------------------------------
# Constants
# NOTE: confirm these against the real `sales_stage` select options / custom
# fields on Opportunity Item before relying on this file.
# sales_stage and amount live on Opportunity Item (child table), not Opportunity.
# ---------------------------------------------------------------------------

WON_STAGE = "Closed Won"
LOST_STAGE = "Closed Lost"
DEAD_STAGE = "Dead"
COMMITTED_STAGE = "Order Committed"  # TODO: confirm this is the exact sales_stage value used

def _get_all_sales_stages():
	"""
	Live list of every Sales Stage, in the doctype's natural creation order
	(idx), so the funnel table always matches whatever stages actually exist
	rather than a hardcoded guess.
	"""
	return frappe.db.sql_list(
		"select name from `tabSales Stage` order by idx asc"
	)  # TODO: confirm the doctype name is exactly "Sales Stage" and the
	   # display-name field is `name` (not a separate label field)

# ---------------------------------------------------------------------------
# Shared helpers
# ---------------------------------------------------------------------------

def _get_scope_conditions(scope):
	"""
	Team-based visibility now applies unconditionally, regardless of the
	`scope` argument callers pass (existing callers still pass
	scope="organization", which is now effectively ignored — kept only so
	those call sites don't need to change). Admins see everything;
	everyone else is restricted to Opportunities where they or a direct
	reportee is on the Sales Team, matching opp-insights.
	"""
	opp_names = _team_scoped_opportunity_names()
	if opp_names is None:
		return ""
	name_list = ", ".join(frappe.db.escape(n) for n in opp_names) if opp_names else "'__none__'"
	return f" and `tabOpportunity`.name in ({name_list})"


def _get_sales_department_name():
	"""
	Resolves the actual Department record name for "Sales" under the current
	default company, so the department name's company-abbreviation suffix
	(e.g. "Sales - 64NS-TG") never needs to be hardcoded — this works
	correctly regardless of which company/deployment the code runs in.
	"""
	default_company = frappe.defaults.get_user_default("Company") or frappe.defaults.get_global_default("company")
	if not default_company:
		frappe.log_error(
			title="sales_dashboard: no default company",
			message="Could not resolve a default company to look up the Sales department.",
		)
		return None

	department_name = frappe.db.get_value(
		"Department",
		{"department_name": "Sales", "company": default_company},
		"name",
	)
	if not department_name:
		frappe.log_error(
			title="sales_dashboard: Sales department not found",
			message=f"No Department found with department_name='Sales' for company='{default_company}'.",
		)
	return department_name



# get_timespan_date_range (sales_based_on_timespan.test_timespan) is a
# fiscal-year-specific helper — it may not support month/week/quarter presets.
# This maps those presets to (period, offset) so _period_bounds can resolve
# them directly when the custom helper can't.
_TIMESPAN_FALLBACK = {
	"last week": ("weekly", -1), "this week": ("weekly", 0), "next week": ("weekly", 1),
	"last month": ("monthly", -1), "this month": ("monthly", 0), "next month": ("monthly", 1),
	"last quarter": ("quarterly", -1), "this quarter": ("quarterly", 0), "next quarter": ("quarterly", 1),
	"last year": ("yearly", -1), "this year": ("yearly", 0), "next year": ("yearly", 1),
}


def _resolve_date_range(filters):
	"""
	Resolve (date1, date2) from filters.timespan (preset) or
	filters.from_date/to_date (custom). Returns (None, None) if neither is set.
	Tries get_timespan_date_range first; falls back to _period_bounds for
	presets it doesn't support (e.g. month/week/quarter).
	"""
	timespan = filters.get("timespan")
	if timespan and timespan != "custom":
		try:
			date_range = get_timespan_date_range(timespan)
			if not date_range:
				raise ValueError(f"get_timespan_date_range returned nothing for '{timespan}'")
			date1 = datetime.strptime(str(date_range[0]), "%Y-%m-%d").date()
			date2 = datetime.strptime(str(date_range[1]), "%Y-%m-%d").date()
			return date1, date2
		except Exception:
			frappe.log_error(
				title="sales_dashboard: get_timespan_date_range fallback",
				message=f"timespan='{timespan}' — falling back to _period_bounds. {frappe.get_traceback()}",
			)
			if timespan in _TIMESPAN_FALLBACK:
				period, offset = _TIMESPAN_FALLBACK[timespan]
				return _period_bounds(period, offset)
			return None, None

	if filters.get("from_date") and filters.get("to_date"):
		return getdate(filters.get("from_date")), getdate(filters.get("to_date"))

	return None, None


def _get_date_condition(filters, date1, date2):
	"""SQL date condition, keyed off filters.based_on. Mirrors the supplied snippet."""
	if date1 is None or date2 is None:
		return ""

	based_on = filters.get("based_on")
	if based_on == "Creation":
		return f" and DATE(`tabOpportunity`.creation) >= '{date1}' and DATE(`tabOpportunity`.creation) <= '{date2}'"
	elif based_on == "Committed Date":
		return f" and DATE(`tabOpportunity Item`.custom_committed_date) >= '{date1}' and DATE(`tabOpportunity Item`.custom_committed_date) <= '{date2}'"
	else:
		return f" and DATE(`tabOpportunity Item`.expected_date) >= '{date1}' and DATE(`tabOpportunity Item`.expected_date) <= '{date2}'"


def _get_brand_salesperson_conditions(filters):
	"""Conditions for the brand, item group (Opportunity Item), territory (Opportunity) and
	salesperson (Sales Team) multi-selects."""
	conditions = ""
	brands = filters.get("brand") or []
	salespersons = filters.get("salesperson") or []
	item_groups = filters.get("item_group") or []
	territories = filters.get("territory") or []

	if item_groups:
		ig_list = ", ".join(frappe.db.escape(g) for g in item_groups)
		conditions += f" and `tabOpportunity Item`.item_group in ({ig_list})"

	if territories:
		tr_list = ", ".join(frappe.db.escape(t) for t in territories)
		conditions += f" and `tabOpportunity`.territory in ({tr_list})"

	if brands:
		brand_list = ", ".join(frappe.db.escape(b) for b in brands)
		conditions += f" and `tabOpportunity Item`.brand in ({brand_list})"  # TODO: confirm fieldname

	if salespersons:
		sp_list = ", ".join(frappe.db.escape(s) for s in salespersons)
		# Subquery, not a join — joining Sales Team directly would fan out rows
		# (1 per team member) and inflate sum(amount) whenever a team has >1 person.
		conditions += f" and `tabOpportunity`.name in (select parent from `tabSales Team` where sales_person in ({sp_list}))"

	return conditions


def _period_bounds(period, offset=0):
	"""
	(start, end) dates for period keyword ("weekly"|"monthly"|"quarterly"|"yearly"),
	offset by `offset` periods (e.g. -1 = previous, +1 = next).
	"yearly" is fiscal-year aware via the Fiscal Year doctype.
	"""
	base = getdate(today())

	if period == "weekly":
		start = base - timedelta(days=base.weekday()) + timedelta(weeks=offset)
		end = start + timedelta(days=6)

	elif period == "monthly":
		month_index = base.month - 1 + offset
		year = base.year + month_index // 12
		month = month_index % 12 + 1
		start = date(year, month, 1)
		next_month_index = month_index + 1
		next_year = base.year + next_month_index // 12
		next_month = next_month_index % 12 + 1
		end = date(next_year, next_month, 1) - timedelta(days=1)

	elif period == "quarterly":
		quarter_index = (base.month - 1) // 3 + offset
		year = base.year + quarter_index // 4
		quarter = quarter_index % 4
		start_month = quarter * 3 + 1
		start = date(year, start_month, 1)
		next_quarter_start_month = start_month + 3
		next_year = year
		if next_quarter_start_month > 12:
			next_quarter_start_month -= 12
			next_year += 1
		end = date(next_year, next_quarter_start_month, 1) - timedelta(days=1)

	else:  # yearly -> fiscal year aware
		fy = frappe.db.get_value(
			"Fiscal Year",
			{"year_start_date": ["<=", base], "year_end_date": [">=", base]},
			["year_start_date", "year_end_date"],
			as_dict=True,
		)
		if fy:
			start, end = getdate(fy.year_start_date), getdate(fy.year_end_date)
			if offset:
				start = start.replace(year=start.year + offset)
				end = end.replace(year=end.year + offset)
		else:
			start = date(base.year + offset, 1, 1)
			end = date(base.year + offset, 12, 31)

	return start, end


BASE_JOIN = """
	from `tabOpportunity`
	left join `tabOpportunity Item` on `tabOpportunity Item`.parent = `tabOpportunity`.name
	where `tabOpportunity`.docstatus < 2
"""


def _count_and_amount(conditions, stage_filter="", extra=""):
	"""
	Counts distinct Opportunities and sums Opportunity Item.amount.
	sales_stage and amount both live on Opportunity Item, so stage_filter
	should reference `tabOpportunity Item`.sales_stage.
	"""
	row = frappe.db.sql(
		f"""
		select count(distinct `tabOpportunity`.name) as cnt,
			sum(`tabOpportunity Item`.amount) as amt
		{BASE_JOIN}
		{conditions} {stage_filter} {extra}
		""",
		as_dict=True,
	)
	cnt = row[0].cnt if row else 0
	amt = flt(row[0].amt) if row else 0
	return cnt, amt


def _split_new_renewal(conditions, stage_filter=""):
	"""
	Splits count/amount by Opportunity Item.opportunity_type into New vs Renewal.
	TODO: confirm the exact values stored in opportunity_type — "New"/"Renewal" assumed
	(case-insensitive match applied below as a safeguard).
	"""
	rows = frappe.db.sql(
		f"""
		select `tabOpportunity Item`.opportunity_type as otype,
			count(distinct `tabOpportunity`.name) as cnt,
			sum(`tabOpportunity Item`.amount) as amt
		{BASE_JOIN}
		{conditions} {stage_filter}
		group by `tabOpportunity Item`.opportunity_type
		""",
		as_dict=True,
	)
	by_type = {(r.otype or "").strip().lower(): r for r in rows}
	new_row = by_type.get("new")
	renewal_row = by_type.get("renewal")
	return {
		"new_amount": flt(new_row.amt) if new_row else 0,
		"new_count": new_row.cnt if new_row else 0,
		"renewal_amount": flt(renewal_row.amt) if renewal_row else 0,
		"renewal_count": renewal_row.cnt if renewal_row else 0,
	}



TARGET_FRACTIONS = {
	"weekly": 1 / 52,
	"monthly": 1 / 12,
	"quarterly": 1 / 4,
	"yearly": 1,
}


def _resolve_period_type(filters, period):
	"""
	Determines which fixed-fraction bucket applies: prefers the timespan
	preset (e.g. filters.timespan = "last month" -> "monthly") and falls
	back to the Weekly/Monthly/Quarterly/Yearly period toggle otherwise.
	"""
	timespan = (filters.get("timespan") or "").lower()
	if "week" in timespan:
		return "weekly"
	if "month" in timespan:
		return "monthly"
	if "quarter" in timespan:
		return "quarterly"
	if "year" in timespan:
		return "yearly"
	return period


def _get_target_amount(scope, filters, date1, date2, period_type):
	"""
	Sums the full fiscal-year `bottomline_target` for fiscal year(s) overlapping
	(date1, date2), then applies a fixed fraction based on period_type
	(1/12 for a month, 1/4 for a quarter, 1/52 for a week, full for a year).
	TODO: confirm Sales Target fieldnames; if targets are already broken out
	monthly/weekly in the doctype, use those figures directly instead.
	"""
	fy_names = frappe.db.sql_list(
		"select name from `tabFiscal Year` where year_start_date <= %s and year_end_date >= %s",
		(date2, date1),
	)
	if not fy_names:
		return 0, 0

	conditions = ""

	# Team-based visibility, same rule as everywhere else on the dashboard:
	# admins see every Sales Person's target; everyone else only sees
	# themself + direct reportees.
	user = frappe.session.user
	if not _is_admin(user):
		reportee_users = _direct_reportee_users(user)
		reportee_users.append(user)
		visible_sp_list = _user_sales_persons(reportee_users)
		visible_sp_escaped = ", ".join(frappe.db.escape(s) for s in visible_sp_list) if visible_sp_list else "'__none__'"
		conditions += f" and sales_person in ({visible_sp_escaped})"

	salespersons = filters.get("salesperson") or []
	if salespersons:
		sp_list = ", ".join(frappe.db.escape(s) for s in salespersons)
		conditions += f" and sales_person in ({sp_list})"

	fy_list = ", ".join(frappe.db.escape(fy) for fy in fy_names)
	rows = frappe.db.sql(
		f"""
		select sales_person, bottomline_target
		from `tabSales Target`
		where fiscal_year in ({fy_list})
		{conditions}
		""",
		as_dict=True,
	)
	fraction = TARGET_FRACTIONS.get(period_type, 1)
	total = sum(flt(r.bottomline_target) for r in rows) * fraction
	user_count = len({r.sales_person for r in rows})
	return total, user_count


# ---------------------------------------------------------------------------
# Whitelisted endpoints (match the four frappe.call methods in sales_dashboard.js)
# ---------------------------------------------------------------------------

@frappe.whitelist()
def get_filter_options():
	brands = frappe.db.sql_list(
		"select distinct brand from `tabOpportunity Item` where brand is not null and brand != ''"
	)  # TODO: confirm fieldname

	user = frappe.session.user
	if _is_admin(user):
		salespersons = frappe.db.sql_list(
			"select name from `tabSales Person` where enabled = 1 order by name"
		)
	else:
		users = _direct_reportee_users(user)
		users.append(user)
		sp_list = _user_sales_persons(users)
		salespersons = frappe.get_all(
			"Sales Person",
			filters={"name": ["in", sp_list or ["__none__"]], "enabled": 1},
			fields=["name"],
			order_by="name",
			pluck="name",
		)

	item_groups = frappe.db.sql_list(
		"select distinct item_group from `tabOpportunity Item` where ifnull(item_group, '') != '' order by item_group"
	)
	territories = frappe.db.sql_list(
		"select distinct territory from `tabOpportunity` where ifnull(territory, '') != '' order by territory"
	)
	return {"brands": sorted(brands, key=lambda b: b.lower()), "salespersons": salespersons,
		"item_groups": item_groups, "territories": territories}


@frappe.whitelist()
def get_kpi_data(scope="organization", period="weekly", filters=None):
	filters = json.loads(filters) if filters else {}

	conditions = _get_scope_conditions(scope)
	conditions += _get_brand_salesperson_conditions(filters)

	date1, date2 = _resolve_date_range(filters)
	if date1 is None:
		date1, date2 = _period_bounds(period)
	conditions += _get_date_condition(filters, date1, date2)

	# ---- Current period figures (unchanged from before) ----
	funnel_count, funnel_amount = _count_and_amount(
		conditions,
		f"and `tabOpportunity Item`.sales_stage not in ('{WON_STAGE}', '{LOST_STAGE}', '{DEAD_STAGE}', '{COMMITTED_STAGE}')",
	)
	achieved_count, achieved_amount = _count_and_amount(
		conditions, f"and `tabOpportunity Item`.sales_stage = '{WON_STAGE}'"
	)
	lost_count, _ = _count_and_amount(
		conditions, f"and `tabOpportunity Item`.sales_stage = '{LOST_STAGE}'"
	)
	committed_count, committed_amount = _count_and_amount(
		conditions, f"and `tabOpportunity Item`.sales_stage = '{COMMITTED_STAGE}'"
	)

	achieved_split = _split_new_renewal(conditions, f"and `tabOpportunity Item`.sales_stage = '{WON_STAGE}'")
	committed_split = _split_new_renewal(conditions, f"and `tabOpportunity Item`.sales_stage = '{COMMITTED_STAGE}'")
	funnel_split = _split_new_renewal(
		conditions,
		f"and `tabOpportunity Item`.sales_stage not in ('{WON_STAGE}', '{LOST_STAGE}', '{DEAD_STAGE}', '{COMMITTED_STAGE}')",
	)

	closed_total = achieved_count + lost_count
	win_rate = round((achieved_count / closed_total) * 100, 1) if closed_total else None

	target_amount, target_user_count = _get_target_amount(
		scope, filters, date1, date2, _resolve_period_type(filters, period)
	)
	
	
	net_profit = _get_net_profit(conditions, f"and `tabOpportunity Item`.sales_stage = '{WON_STAGE}'")
	target_achievement_pct = (
		round((net_profit / target_amount) * 100, 1)
		if target_amount
		else None
	)

	# ---- Previous period figures, for the "vs Last Period" badges ----
	# Same rule as Top Revenue Customers' growth%: a timespan preset (This
	# Month, This Week, etc.) compares to the same preset one step back;
	# a custom date range compares to an equal-length window right before it.
	prev_start, prev_end = _resolve_previous_range(filters, date1, date2, period)

	prev_conditions = _get_scope_conditions(scope)
	prev_conditions += _get_brand_salesperson_conditions(filters)
	prev_conditions += _get_date_condition(filters, prev_start, prev_end)

	prev_achieved_count, prev_achieved_amount = _count_and_amount(
		prev_conditions, f"and `tabOpportunity Item`.sales_stage = '{WON_STAGE}'"
	)
	prev_committed_count, prev_committed_amount = _count_and_amount(
		prev_conditions, f"and `tabOpportunity Item`.sales_stage = '{COMMITTED_STAGE}'"
	)
	prev_funnel_count, prev_funnel_amount = _count_and_amount(
		prev_conditions,
		f"and `tabOpportunity Item`.sales_stage not in ('{WON_STAGE}', '{LOST_STAGE}', '{DEAD_STAGE}', '{COMMITTED_STAGE}')",
	)
	prev_lost_count, _ = _count_and_amount(
		prev_conditions, f"and `tabOpportunity Item`.sales_stage = '{LOST_STAGE}'"
	)
	prev_closed_total = prev_achieved_count + prev_lost_count
	prev_win_rate = round((prev_achieved_count / prev_closed_total) * 100, 1) if prev_closed_total else None

	def pct_change(current, previous):
		if not previous:
			return None
		return round(((current - previous) / previous) * 100, 1)

	comparisons = {
		"achieved_amount_change": pct_change(achieved_amount, prev_achieved_amount),
		"committed_amount_change": pct_change(committed_amount, prev_committed_amount),
		"funnel_amount_change": pct_change(funnel_amount, prev_funnel_amount),
		"win_rate_change": (
			round(win_rate - prev_win_rate, 1)
			if win_rate is not None and prev_win_rate is not None
			else None
		),  # percentage-point difference, not percent-change-of-a-percent
	}

	return {
		"funnel_count": funnel_count,
		"funnel_amount": funnel_amount,
		"achieved_count": achieved_count,
		"achieved_amount": achieved_amount,
		"win_rate": win_rate,
		"target_amount": target_amount,
		"target_user_count": target_user_count,
		"committed_count": committed_count,
		"committed_amount": committed_amount,
		"achieved_split": achieved_split,
		"committed_split": committed_split,
		"funnel_split": funnel_split,
		"comparisons": comparisons,
		"net_profit": net_profit,
		"target_achievement_pct": target_achievement_pct,
	}


@frappe.whitelist()
def get_funnel_data(scope="organization", period="weekly", filters=None):
	filters = json.loads(filters) if filters else {}

	conditions = _get_scope_conditions(scope)
	conditions += _get_brand_salesperson_conditions(filters)

	date1, date2 = _resolve_date_range(filters)
	if date1 is None:
		date1, date2 = _period_bounds(period)
	conditions += _get_date_condition(filters, date1, date2)

	rows = frappe.db.sql(
		f"""
		select `tabOpportunity Item`.sales_stage as stage,
			count(distinct `tabOpportunity`.name) as cnt,
			sum(`tabOpportunity Item`.amount) as amt
		{BASE_JOIN}
		{conditions}
		group by `tabOpportunity Item`.sales_stage
		""",
		as_dict=True,
	)
	by_stage = {r.stage: r for r in rows}

	stages = []
	for stage in _get_all_sales_stages():
		row = by_stage.get(stage)
		cnt = row.cnt if row else 0
		amt = flt(row.amt) if row else 0
		stages.append({"stage": stage, "cnt": cnt, "amount": amt})

	# Highest amount first, zero-value stages naturally sink to the bottom.
	stages.sort(key=lambda s: s["amount"], reverse=True)

	# Conversion is now based on the named Closed Won stage rather than
	# stage position, since sorting by amount means "first"/"last" no
	# longer correspond to "top of funnel"/"bottom of funnel".
	total_cnt = sum(s["cnt"] for s in stages)
	won_row = by_stage.get(WON_STAGE)
	won_cnt = won_row.cnt if won_row else 0
	overall_conversion = round((won_cnt / total_cnt) * 100, 1) if total_cnt else None

	return {"stages": stages, "overall_conversion": overall_conversion}


@frappe.whitelist()
def get_period_cards(scope="organization", period="weekly", filters=None):
	filters = json.loads(filters) if filters else {}

	previous_start, previous_end = _period_bounds(period, offset=-1)
	current_start, current_end = _period_bounds(period, offset=0)
	next_start, next_end = _period_bounds(period, offset=1)

	previous = _period_card_metrics(scope, filters, previous_start, previous_end)
	current = _period_card_metrics(scope, filters, current_start, current_end)
	next_ = _period_card_metrics(scope, filters, next_start, next_end, committed_only=True)

	return {"previous": previous, "current": current, "next": next_}


def _period_card_metrics(scope, filters, start, end, committed_only=False):
	conditions = _get_scope_conditions(scope)
	conditions += _get_brand_salesperson_conditions(filters)
	# TODO: confirm which date field each metric (won/committed/created) should key off —
	# this currently keys everything off Opportunity creation date.
	conditions += f" and DATE(`tabOpportunity`.creation) >= '{start}' and DATE(`tabOpportunity`.creation) <= '{end}'"

	won_count, won_amount = _count_and_amount(conditions, f"and `tabOpportunity Item`.sales_stage = '{WON_STAGE}'")
	committed_count, committed_amount = _count_and_amount(
		conditions, f"and `tabOpportunity Item`.sales_stage = '{COMMITTED_STAGE}'"
	)

	created_count, created_amount = (0, 0)
	if not committed_only:
		created_count, created_amount = _count_and_amount(conditions)

	result = {
		"won_amount": won_amount, "won_count": won_count,
		"committed_amount": committed_amount, "committed_count": committed_count,
		"created_amount": created_amount, "created_count": created_count,
		"new_won": 0, "renewal_won": won_amount,          # TODO: New vs Renewal split, currently unsplit
		"new_committed_count": 0, "renewal_committed_count": committed_count,
		"new_created": 0, "renewal_created": created_amount,
	}

	if committed_only:
		result["new_committed"] = 0
		result["renewal_committed"] = committed_amount
	else:
		cust_metrics = _new_customers_metrics(conditions, start, end)
		result["new_customers"] = cust_metrics["new_customers"]
		result["first_time_buyers"] = cust_metrics["first_time_buyers"]

	return result


_PERIOD_TYPE_LABELS = {
	"weekly": "Week",
	"monthly": "Month",
	"quarterly": "Quarter",
	"yearly": "Year",
}


@frappe.whitelist()
def get_next_period_committed(scope="organization", filters=None):
	filters = json.loads(filters) if filters else {}

	conditions = _get_scope_conditions(scope)
	conditions += _get_brand_salesperson_conditions(filters)

	# Resolve which period type + offset the current Date Range filter represents,
	# then advance ONE MORE step forward from it — "next" is always relative to
	# whatever the person currently has selected, not a fixed calendar window.
	timespan = (filters.get("timespan") or "").lower()
	if timespan in _TIMESPAN_FALLBACK:
		period_type, current_offset = _TIMESPAN_FALLBACK[timespan]
	else:
		# No preset selected (custom range, or nothing) — fall back to weekly.
		period_type, current_offset = "weekly", 0

	next_offset = current_offset + 1
	start, end = _period_bounds(period_type, offset=next_offset)

	# Forward-looking window, so this must filter on when the deal is EXPECTED
	# to close/commit, not when the Opportunity record was created (creation
	# date is always today or in the past, so it would always return zero rows
	# for a future window).
	conditions += f" and DATE(`tabOpportunity Item`.expected_date) >= '{start}' and DATE(`tabOpportunity Item`.expected_date) <= '{end}'"

	# "Committed" here means any still-open opportunity (not Won/Lost/Dead) —
	# same definition as Opportunity Aging's "open" bucket, not just the
	# Order Committed stage specifically.
	open_condition = f"and `tabOpportunity Item`.sales_stage not in ('{WON_STAGE}', '{LOST_STAGE}', '{DEAD_STAGE}')"
	count, amount = _count_and_amount(conditions, open_condition)
	split = _split_new_renewal(conditions, open_condition)

	label = f"Next {_PERIOD_TYPE_LABELS.get(period_type, 'Period')} Committed"

	return {
		"amount": amount,
		"count": count,
		"new_amount": split["new_amount"],
		"new_count": split["new_count"],
		"renewal_amount": split["renewal_amount"],
		"renewal_count": split["renewal_count"],
		"label": label,
	}




def _new_customers_metrics(conditions, start, end):
	"""
	New Records: Customer master records created within (start, end).
	First-Time Buyers: customers whose Customer record predates this period
	(already existed before `start`), but who have a Closed Won Opportunity
	within this period that is their first-ever Closed Won Opportunity
	(no earlier Closed Won recorded before `start`).
	"""
	new_records_row = frappe.db.sql(
		f"""
		select count(*) as cnt
		from `tabCustomer`
		where DATE(`tabCustomer`.creation) >= '{start}' and DATE(`tabCustomer`.creation) <= '{end}'
		""",
		as_dict=True,
	)
	new_records = new_records_row[0].cnt if new_records_row else 0

	first_time_row = frappe.db.sql(
		f"""
		select count(distinct `tabCustomer`.name) as cnt
		from `tabCustomer`
		join `tabOpportunity` on `tabOpportunity`.party_name = `tabCustomer`.name
		join `tabOpportunity Item` on `tabOpportunity Item`.parent = `tabOpportunity`.name
		where DATE(`tabCustomer`.creation) < '{start}'
			and `tabOpportunity`.docstatus < 2
			and `tabOpportunity Item`.sales_stage = '{WON_STAGE}'
			{conditions}
			and not exists (
				select 1
				from `tabOpportunity` o2
				join `tabOpportunity Item` oi2 on oi2.parent = o2.name
				where o2.party_name = `tabCustomer`.name
					and o2.docstatus < 2
					and oi2.sales_stage = '{WON_STAGE}'
					and DATE(o2.creation) < '{start}'
			)
		""",
		as_dict=True,
	)
	first_time_buyers = first_time_row[0].cnt if first_time_row else 0

	return {"new_customers": new_records, "first_time_buyers": first_time_buyers}




@frappe.whitelist()
def get_opportunity_aging(scope="organization", period="weekly", filters=None):
	filters = json.loads(filters) if filters else {}

	conditions = _get_scope_conditions(scope)
	conditions += _get_brand_salesperson_conditions(filters)

	date1, date2 = _resolve_date_range(filters)
	if date1 is None:
		date1, date2 = _period_bounds(period)
	conditions += f" and DATE(`tabOpportunity`.creation) >= '{date1}' and DATE(`tabOpportunity`.creation) <= '{date2}'"

	# "Open" = not Closed Won, Closed Lost, or Dead.
	# TODO: confirm whether Order Committed should count as "open" here —
	# currently treated as still open since it hasn't formally closed yet.
	open_condition = f"and `tabOpportunity Item`.sales_stage not in ('{WON_STAGE}', '{LOST_STAGE}', '{DEAD_STAGE}')"

	rows = frappe.db.sql(
		f"""
		select `tabOpportunity`.name as opp_name,
			DATEDIFF(CURDATE(), DATE(`tabOpportunity`.creation)) as age_days
		{BASE_JOIN}
		{conditions} {open_condition}
		group by `tabOpportunity`.name
		""",
		as_dict=True,
	)

	buckets = {"0_30": 0, "31_60": 0, "61_90": 0, "90_plus": 0}
	for r in rows:
		age = r.age_days or 0
		if age <= 30:
			buckets["0_30"] += 1
		elif age <= 60:
			buckets["31_60"] += 1
		elif age <= 90:
			buckets["61_90"] += 1
		else:
			buckets["90_plus"] += 1

	total = sum(buckets.values())

	def pct(n):
		return round((n / total) * 100, 1) if total else 0

	return {
		"buckets": buckets,
		"percentages": {k: pct(v) for k, v in buckets.items()},
		"total": total,
	}



@frappe.whitelist()
def get_won_by_brand(scope="organization", filters=None):
	filters = json.loads(filters) if filters else {}

	conditions = _get_scope_conditions(scope)
	conditions += _get_brand_salesperson_conditions(filters)

	date1, date2 = _resolve_date_range(filters)
	if date1 is None:
		date1, date2 = _period_bounds("weekly")
	conditions += _get_date_condition(filters, date1, date2)

	rows = frappe.db.sql(
		f"""
		select `tabOpportunity Item`.brand as brand,
			sum(`tabOpportunity Item`.amount) as amt
		{BASE_JOIN}
		{conditions} and `tabOpportunity Item`.sales_stage = '{WON_STAGE}'
		group by `tabOpportunity Item`.brand
		order by amt desc
		""",
		as_dict=True,
	)  # TODO: confirm brand fieldname on Opportunity Item

	brands = [{"brand": r.brand or "Unspecified", "amount": flt(r.amt)} for r in rows]
	total = sum(b["amount"] for b in brands)

	return {"brands": brands, "total": total}




def _amount_by_brand(conditions, stage_filter=""):
	rows = frappe.db.sql(
		f"""
		select `tabOpportunity Item`.brand as brand,
			sum(`tabOpportunity Item`.amount) as amt
		{BASE_JOIN}
		{conditions} {stage_filter}
		group by `tabOpportunity Item`.brand
		order by amt desc
		""",
		as_dict=True,
	)  # TODO: confirm brand fieldname on Opportunity Item
	brands = [{"brand": r.brand or "Unspecified", "amount": flt(r.amt)} for r in rows]
	total = sum(b["amount"] for b in brands)
	return {"brands": brands, "total": total}


@frappe.whitelist()
def get_committed_by_brand(scope="organization", filters=None):
	filters = json.loads(filters) if filters else {}
	conditions = _get_scope_conditions(scope)
	conditions += _get_brand_salesperson_conditions(filters)
	date1, date2 = _resolve_date_range(filters)
	if date1 is None:
		date1, date2 = _period_bounds("weekly")
	conditions += _get_date_condition(filters, date1, date2)
	return _amount_by_brand(conditions, f"and `tabOpportunity Item`.sales_stage = '{COMMITTED_STAGE}'")


@frappe.whitelist()
def get_next_period_committed_by_brand(scope="organization", filters=None):
	filters = json.loads(filters) if filters else {}
	conditions = _get_scope_conditions(scope)
	conditions += _get_brand_salesperson_conditions(filters)

	timespan = (filters.get("timespan") or "").lower()
	if timespan in _TIMESPAN_FALLBACK:
		period_type, current_offset = _TIMESPAN_FALLBACK[timespan]
	else:
		period_type, current_offset = "weekly", 0
	next_offset = current_offset + 1
	start, end = _period_bounds(period_type, offset=next_offset)

	conditions += f" and DATE(`tabOpportunity Item`.expected_date) >= '{start}' and DATE(`tabOpportunity Item`.expected_date) <= '{end}'"
	open_condition = f"and `tabOpportunity Item`.sales_stage not in ('{WON_STAGE}', '{LOST_STAGE}', '{DEAD_STAGE}')"
	return _amount_by_brand(conditions, open_condition)



def _resolve_previous_range(filters, date1, date2, period):
	"""
	(prev_start, prev_end) — the period immediately preceding (date1, date2),
	used for growth% comparison. Uses the timespan preset's own period type
	when available (so "this month" compares to "last month"); otherwise
	falls back to an equal-length window immediately before date1.
	"""
	timespan = (filters.get("timespan") or "").lower()
	if timespan in _TIMESPAN_FALLBACK:
		period_type, offset = _TIMESPAN_FALLBACK[timespan]
		return _period_bounds(period_type, offset - 1)

	delta_days = (date2 - date1).days + 1
	prev_end = date1 - timedelta(days=1)
	prev_start = prev_end - timedelta(days=delta_days - 1)
	return prev_start, prev_end


@frappe.whitelist()
def get_top_revenue_customers(scope="organization", period="weekly", filters=None):
	filters = json.loads(filters) if filters else {}

	conditions = _get_scope_conditions(scope)
	conditions += _get_brand_salesperson_conditions(filters)

	date1, date2 = _resolve_date_range(filters)
	if date1 is None:
		date1, date2 = _period_bounds(period)

	prev_start, prev_end = _resolve_previous_range(filters, date1, date2, period)

	# Filter on Opportunity Item.expected_date, not Opportunity.creation —
	# expected_date is repurposed as the actual close date once an
	# opportunity is Won, so "this month" here correctly means "closed
	# this month", matching _get_date_condition's own default behavior.
	current_conditions = conditions + f" and DATE(`tabOpportunity Item`.expected_date) >= '{date1}' and DATE(`tabOpportunity Item`.expected_date) <= '{date2}'"
	previous_conditions = conditions + f" and DATE(`tabOpportunity Item`.expected_date) >= '{prev_start}' and DATE(`tabOpportunity Item`.expected_date) <= '{prev_end}'"

	current_rows = frappe.db.sql(
		f"""
		select `tabOpportunity`.party_name as customer,
			sum(`tabOpportunity Item`.amount) as revenue,
			count(distinct `tabOpportunity`.name) as orders,
			max(`tabOpportunity Item`.expected_date) as last_order
		{BASE_JOIN}
		{current_conditions} and `tabOpportunity Item`.sales_stage = '{WON_STAGE}'
		group by `tabOpportunity`.party_name
		order by revenue desc
		limit 10
		""",
		as_dict=True,
	)

	if not current_rows:
		return {"customers": []}

	customer_names = [r.customer for r in current_rows]
	cust_list = ", ".join(frappe.db.escape(c) for c in customer_names)

	prev_rows = frappe.db.sql(
		f"""
		select `tabOpportunity`.party_name as customer,
			sum(`tabOpportunity Item`.amount) as revenue
		{BASE_JOIN}
		{previous_conditions} and `tabOpportunity Item`.sales_stage = '{WON_STAGE}'
			and `tabOpportunity`.party_name in ({cust_list})
		group by `tabOpportunity`.party_name
		""",
		as_dict=True,
	)
	prev_by_customer = {r.customer: flt(r.revenue) for r in prev_rows}

	customers = []
	for r in current_rows:
		revenue = flt(r.revenue)
		prev_revenue = prev_by_customer.get(r.customer, 0)
		if prev_revenue:
			growth_pct = round(((revenue - prev_revenue) / prev_revenue) * 100, 1)
		else:
			growth_pct = None  # no prior-period baseline to compare against

		customers.append({
			"customer": r.customer,
			"revenue": revenue,
			"orders": r.orders,
			"last_order": frappe.utils.formatdate(r.last_order) if r.last_order else "—",
			"growth_pct": growth_pct,
		})

	return {"customers": customers}




@frappe.whitelist()
def get_dashboard_stage_groups():
	"""
	Dynamic groupings derived from the live Sales Stage list, used by the
	frontend for drill-through click filters — so these never go stale
	against a hardcoded guess if stages are added/renamed/removed later.
	"""
	all_stages = _get_all_sales_stages()
	excluded_from_funnel = {WON_STAGE, LOST_STAGE, DEAD_STAGE, COMMITTED_STAGE}
	excluded_from_next_period = {WON_STAGE, LOST_STAGE, DEAD_STAGE}

	funnel_stages = [s for s in all_stages if s not in excluded_from_funnel]
	next_period_stages = [s for s in all_stages if s not in excluded_from_next_period]

	return {
		"funnel_stages": funnel_stages,
		"next_period_stages": next_period_stages,
	}



@frappe.whitelist()
def get_salesperson_performance(scope="organization", period="weekly", filters=None):
	filters = json.loads(filters) if filters else {}

	base_conditions = _get_scope_conditions(scope)
	base_conditions += _get_brand_salesperson_conditions(filters)

	date1, date2 = _resolve_date_range(filters)
	if date1 is None:
		date1, date2 = _period_bounds(period)

	timespan = (filters.get("timespan") or "").lower()
	if timespan in _TIMESPAN_FALLBACK:
		period_type, current_offset = _TIMESPAN_FALLBACK[timespan]
	else:
		period_type, current_offset = "weekly", 0
	next_start, next_end = _period_bounds(period_type, offset=current_offset + 1)

	sales_department = _get_sales_department_name()

	if not sales_department:
		salespersons = []  # TODO: no matching Department found for department_name="Sales" — check the log for details
	else:
		department_sp_list = frappe.db.sql_list(
			"""
			select sp.name
			from `tabSales Person` sp
			inner join `tabEmployee` emp on emp.name = sp.employee
			where sp.enabled = 1
				and emp.department = %s
			order by sp.name
			""",
			(sales_department,),
		)  # TODO: confirm Sales Person's link-to-Employee fieldname is "employee"

		# Intersect with the viewer's own team-visibility scope — same rule
		# as the dashboard's Sales Person filter dropdown and every other
		# query: admins see everyone in the department, everyone else only
		# sees themself + direct reportees, even within the Sales department.
		user = frappe.session.user
		if _is_admin(user):
			salespersons = department_sp_list
		else:
			users = _direct_reportee_users(user)
			users.append(user)
			visible_sp_list = set(_user_sales_persons(users))
			salespersons = [sp for sp in department_sp_list if sp in visible_sp_list]

	open_condition = f"and `tabOpportunity Item`.sales_stage not in ('{WON_STAGE}', '{LOST_STAGE}', '{DEAD_STAGE}')"

	results = []
	for sp in salespersons:
		sp_condition = base_conditions + f" and `tabOpportunity`.name in (select parent from `tabSales Team` where sales_person = {frappe.db.escape(sp)})"

		# "Open Opps" now scoped to the current Date Range filter (via
		# expected_date), not an unfiltered all-time count.
		period_condition = sp_condition + f" and DATE(`tabOpportunity Item`.expected_date) >= '{date1}' and DATE(`tabOpportunity Item`.expected_date) <= '{date2}'"
		open_count, _ = _count_and_amount(period_condition, open_condition)

		won_count, won_amount = _count_and_amount(period_condition, f"and `tabOpportunity Item`.sales_stage = '{WON_STAGE}'")
		lost_count, _ = _count_and_amount(period_condition, f"and `tabOpportunity Item`.sales_stage = '{LOST_STAGE}'")

		closed_total = won_count + lost_count
		win_rate = round((won_count / closed_total) * 100, 1) if closed_total else None

		commit_condition = sp_condition + f" and DATE(`tabOpportunity Item`.expected_date) >= '{next_start}' and DATE(`tabOpportunity Item`.expected_date) <= '{next_end}'"
		_, commit_amount = _count_and_amount(commit_condition, open_condition)

		results.append({
			"sales_person": sp,
			"open_opps": open_count,
			"won_amount": won_amount,
			"commit_amount": commit_amount,
			"win_rate": win_rate,
		})

	results.sort(key=lambda r: r["won_amount"], reverse=True)

	return {"salespersons": results}




def _user_sales_persons(users):
	"""Resolve User ids to their linked Sales Person names, via User -> Employee -> Sales Person."""
	if not users:
		return []
	employees = frappe.get_all("Employee", filters={"user_id": ["in", users]}, pluck="name")
	if not employees:
		return []
	return frappe.get_all("Sales Person", filters={"employee": ["in", employees]}, pluck="name")


def _team_scoped_opportunity_names():
	"""
	Team-based visibility: admins (per _is_admin) see everything.
	Everyone else sees Opportunities whose Sales Team includes themself or
	one of their direct reportees — matching opp-insights' default "team"
	scope (self + direct reportees, not the full downline).
	Returns None for "no restriction" (admin), else a list (possibly
	empty) of visible Opportunity names.
	"""
	user = frappe.session.user
	if _is_admin(user):
		return None

	users = _direct_reportee_users(user)
	users.append(user)
	sp_list = _user_sales_persons(users)
	if not sp_list:
		return []

	return list(set(frappe.get_all(
		"Sales Team",
		filters={"sales_person": ["in", sp_list]},
		pluck="parent",
	)))



def _get_net_profit(conditions, stage_filter=""):
	"""
	Same Margin/Net Profit formula as opp-insights' get_full_report:
	Margin = Selling - (Buying + ORC), but only when Buying Amount is
	actually known (> 0) — otherwise Margin is 0, not a misleading
	Selling-minus-ORC figure. Net Profit further deducts Support% and MDF%.
	"""
	rows = frappe.db.sql(
		f"""
		select
			`tabOpportunity Item`.amount as amount,
			(CASE WHEN tpq.amount IS NULL THEN 0 ELSE tpq.amount END) as buying_amount,
			(CASE WHEN `tabOpportunity Item`.orc = 1 AND torc.commission_amount IS NOT NULL
				THEN torc.commission_amount ELSE 0 END) as orc_amount
		from `tabOpportunity`
		left join `tabOpportunity Item` on `tabOpportunity Item`.parent = `tabOpportunity`.name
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
		where `tabOpportunity`.docstatus < 2
		{conditions} {stage_filter}
		""",
		as_dict=True,
	)

	net_profit_total = 0
	for r in rows:
		selling = flt(r.amount)
		buying = flt(r.buying_amount)
		orc = flt(r.orc_amount)
		margin = (selling - (buying + orc)) if buying else 0
		net_profit_total += margin - (margin * SUPPORT_PCT) - (margin * MDF_PCT)

	return net_profit_total






# Renewal Data
RENEWAL_DOCTYPE = "Renewal List"
RENEWAL_STATUS_ACTIVE = "Active"
RENEWAL_STATUS_RENEWED = "Renewed"
RENEWAL_STATUS_COFED = "Cofed"
RENEWAL_STATUS_NEW_OPP = "New Opp"
RENEWAL_STATUS_LOST = "Lost"
RENEWAL_STATUS_DRAFT = "Draft"


def _renewal_scope_conditions():
	"""
	Same team-visibility rule as everywhere else: admins see everything;
	everyone else sees only Renewal List records where renewal_owner is
	themself or a direct reportee. renewal_owner is a User field, so this
	is a direct match — no Employee/Sales Person hop needed.
	"""
	user = frappe.session.user
	if _is_admin(user):
		return ""

	users = _direct_reportee_users(user)
	users.append(user)
	user_list = ", ".join(frappe.db.escape(u) for u in users)
	return f" and renewal_owner in ({user_list})"


@frappe.whitelist()
def get_renewal_health(scope="organization", period="weekly", filters=None):
	filters = json.loads(filters) if filters else {}

	date1, date2 = _resolve_date_range(filters)
	if date1 is None:
		date1, date2 = _period_bounds(period)

	scope_condition = _renewal_scope_conditions()

	# "This Month Renewals" (label stays generic — actually follows whatever
	# the Date Range filter shows) = renewals due (end_date) in this period,
	# excluding New Opp status entirely per decision.
	due_condition = (
		f" and DATE(end_date) >= '{date1}' and DATE(end_date) <= '{date2}'"
		f" and status != '{RENEWAL_STATUS_NEW_OPP}'"
		f"{scope_condition}"
	)
	# New Opp shown separately — same period window, but NOT counted toward
	# total_due_count or the percentage strip (per decision to keep it
	# outside the main breakdown).
	new_opp_condition = (
		f" and DATE(end_date) >= '{date1}' and DATE(end_date) <= '{date2}'"
		f" and status = '{RENEWAL_STATUS_NEW_OPP}'"
		f"{scope_condition}"
	)
	new_opp_count, new_opp_amount = _count_and_amount_renewal(new_opp_condition)

	due_rows = frappe.db.sql(
		f"select status, count(*) as cnt, sum(total_amount) as amt from `tab{RENEWAL_DOCTYPE}` where 1=1 {due_condition} group by status",
		as_dict=True,
	)
	by_status = {r.status: r for r in due_rows}
	total_due_count = sum(r.cnt for r in due_rows)
	total_due_amount = sum(flt(r.amt) for r in due_rows)

	got_order_count = (by_status.get(RENEWAL_STATUS_RENEWED, {}).get("cnt", 0) if by_status.get(RENEWAL_STATUS_RENEWED) else 0) \
		+ (by_status.get(RENEWAL_STATUS_COFED, {}).get("cnt", 0) if by_status.get(RENEWAL_STATUS_COFED) else 0)
	lost_count = by_status.get(RENEWAL_STATUS_LOST, {}).get("cnt", 0) if by_status.get(RENEWAL_STATUS_LOST) else 0
	active_count = by_status.get(RENEWAL_STATUS_ACTIVE, {}).get("cnt", 0) if by_status.get(RENEWAL_STATUS_ACTIVE) else 0
	draft_count = by_status.get(RENEWAL_STATUS_DRAFT, {}).get("cnt", 0) if by_status.get(RENEWAL_STATUS_DRAFT) else 0


	def pct(n):
		return round((n / total_due_count) * 100, 1) if total_due_count else 0

	# New Renewal Created — Renewal List records created within the period.
	# TODO: confirm this is what "New Renewal Created" should mean; assumed
	# as creation-date-in-period since that matches the original mock's intent.
	created_condition = f" and DATE(creation) >= '{date1}' and DATE(creation) <= '{date2}'{scope_condition}"
	created_count, created_amount = _count_and_amount_renewal(created_condition)

	prev_start, prev_end = _resolve_previous_range(filters, date1, date2, period)
	prev_created_condition = f" and DATE(creation) >= '{prev_start}' and DATE(creation) <= '{prev_end}'{scope_condition}"
	prev_created_count, _ = _count_and_amount_renewal(prev_created_condition)

	created_change_pct = (
		round(((created_count - prev_created_count) / prev_created_count) * 100, 1)
		if prev_created_count
		else None
	)

	# Overdue — Active status with end_date in the past, regardless of the
	# Date Range filter (an overdue renewal is overdue right now, not
	# scoped to whatever period is selected).
	today_str = frappe.utils.nowdate()
	overdue_condition = f" and status = '{RENEWAL_STATUS_ACTIVE}' and DATE(end_date) < '{today_str}'{scope_condition}"
	overdue_count, overdue_amount = _count_and_amount_renewal(overdue_condition)

	return {
		"due_this_period": {"count": total_due_count, "amount": total_due_amount},
		"new_opp": {"count": new_opp_count, "amount": new_opp_amount},
		"new_created": {"count": created_count, "amount": created_amount, "change_pct": created_change_pct},
		"overdue": {"count": overdue_count, "amount": overdue_amount},
		"status_breakdown": {
			"got_order": {"count": got_order_count, "pct": pct(got_order_count)},
			"active": {"count": active_count, "pct": pct(active_count)},
			"draft": {"count": draft_count, "pct": pct(draft_count)},
			"lost": {"count": lost_count, "pct": pct(lost_count)},
		},
	}



def _count_and_amount_renewal(condition):
	row = frappe.db.sql(
		f"select count(*) as cnt, sum(total_amount) as amt from `tab{RENEWAL_DOCTYPE}` where 1=1 {condition}",
		as_dict=True,
	)
	cnt = row[0].cnt if row else 0
	amt = flt(row[0].amt) if row else 0
	return cnt, amt



@frappe.whitelist()
def get_upcoming_renewals(scope="organization", bucket="30", filters=None):
	filters = json.loads(filters) if filters else {}
	scope_condition = _renewal_scope_conditions()

	today_str = frappe.utils.nowdate()
	bucket_days = {"30": 30, "60": 60, "90": 90}.get(str(bucket), 30)
	future_date = frappe.utils.add_days(today_str, bucket_days)

	# "Upcoming" = still Active, end_date between today and the bucket
	# window — Renewed/Cofed/Lost/Draft/New Opp aren't "upcoming" anymore,
	# they've already been resolved one way or another.
	condition = (
		f" and status = '{RENEWAL_STATUS_ACTIVE}'"
		f" and DATE(end_date) >= '{today_str}' and DATE(end_date) <= '{future_date}'"
		f"{scope_condition}"
	)

	rows = frappe.db.sql(
		f"""
		select name, customer_name as customer, end_date, total_amount, total_quantity, renewal_owner
		from `tab{RENEWAL_DOCTYPE}`
		where 1=1 {condition}
		order by end_date desc
		""",
		as_dict=True,
	)

	# Bucket summary counts — computed once, independent of which bucket the
	# caller asked for, so the three cards always show correct totals no
	# matter which one is currently "selected" on the frontend.
	counts = {}
	for days, key in [(30, "30"), (60, "60"), (90, "90")]:
		fd = frappe.utils.add_days(today_str, days)
		c = frappe.db.sql(
			f"""
			select count(*) as cnt
			from `tab{RENEWAL_DOCTYPE}`
			where 1=1
				and status = '{RENEWAL_STATUS_ACTIVE}'
				and DATE(end_date) >= '{today_str}' and DATE(end_date) <= '{fd}'
				{scope_condition}
			""",
			as_dict=True,
		)
		counts[key] = c[0].cnt if c else 0

	today_date = getdate(today_str)
	renewals = []
	for r in rows:
		days_left = (getdate(r.end_date) - today_date).days
		renewals.append({
			"name": r.name,
			"customer": r.customer,
			"end_date": frappe.utils.formatdate(r.end_date),
			"amount": flt(r.total_amount),
			"qty": flt(r.total_quantity),
			"days_left": days_left,
		})

	return {"counts": counts, "renewals": renewals}



@frappe.whitelist()
def get_renewals_by_brand(scope="organization", period="weekly", filters=None):
	filters = json.loads(filters) if filters else {}

	date1, date2 = _resolve_date_range(filters)
	if date1 is None:
		date1, date2 = _period_bounds(period)

	scope_condition = _renewal_scope_conditions()
	# scope_condition's field references are unqualified ("renewal_owner in (...)")
	# and safe here since Renewal List is the only table with that column in
	# this join.

	rows = frappe.db.sql(
		f"""
		select `tabRenewal Item`.item_brand as brand,
			sum(`tabRenewal Item`.amount) as amt
		from `tab{RENEWAL_DOCTYPE}`
		left join `tabRenewal Item` on `tabRenewal Item`.parent = `tab{RENEWAL_DOCTYPE}`.name
		where `tab{RENEWAL_DOCTYPE}`.docstatus < 2
			and DATE(`tab{RENEWAL_DOCTYPE}`.end_date) >= '{date1}'
			and DATE(`tab{RENEWAL_DOCTYPE}`.end_date) <= '{date2}'
			and `tab{RENEWAL_DOCTYPE}`.status != '{RENEWAL_STATUS_NEW_OPP}'
			{scope_condition}
		group by `tabRenewal Item`.item_brand
		order by amt desc
		""",
		as_dict=True,
	)

	brands = [{"brand": r.brand or "Unspecified", "amount": flt(r.amt)} for r in rows]
	total = sum(b["amount"] for b in brands)

	return {"brands": brands, "total": total}




@frappe.whitelist()
def get_renewal_trend(scope="organization", period="weekly", filters=None):
	filters = json.loads(filters) if filters else {}

	date1, date2 = _resolve_date_range(filters)
	if date1 is None:
		date1, date2 = _period_bounds(period)

	# Whichever Fiscal Year contains the currently selected Date Range
	# determines which Apr–Mar (or whatever the FY is configured as) window
	# this chart shows — always all 12 months of that year, regardless of
	# how narrow the actual Date Range selection is.
	fy = frappe.db.get_value(
		"Fiscal Year",
		{"year_start_date": ["<=", date1], "year_end_date": [">=", date1]},
		["year_start_date", "year_end_date"],
		as_dict=True,
	)
	if not fy:
		return {"months": []}

	fy_start = getdate(fy.year_start_date)
	scope_condition = _renewal_scope_conditions()

	months = []
	cursor = fy_start
	fy_end = getdate(fy.year_end_date)
	fy_label = f"FY {fy_start.year}-{fy_end.year}" if fy_start.year != fy_end.year else f"FY {fy_start.year}"
	for _ in range(12):
		month_start = date(cursor.year, cursor.month, 1)
		next_month_index = cursor.month  # 1-12, will roll to next month below
		if cursor.month == 12:
			month_end = date(cursor.year, 12, 31)
			next_cursor = date(cursor.year + 1, 1, 1)
		else:
			next_cursor = date(cursor.year, cursor.month + 1, 1)
			month_end = next_cursor - timedelta(days=1)

		row = frappe.db.sql(
			f"""
			select count(*) as cnt, sum(total_amount) as amt
			from `tab{RENEWAL_DOCTYPE}`
			where DATE(creation) >= '{month_start}' and DATE(creation) <= '{month_end}'
			{scope_condition}
			""",
			as_dict=True,
		)
		cnt = row[0].cnt if row else 0
		amt = flt(row[0].amt) if row else 0

		months.append({
			"label": month_start.strftime("%b"),
			"count": cnt,
			"amount": amt,
		})

		cursor = next_cursor

	max_amount = max((m["amount"] for m in months), default=0)
	for m in months:
		m["height_pct"] = round((m["amount"] / max_amount) * 100, 1) if max_amount else 0

	today_fy = frappe.db.get_value(
		"Fiscal Year",
		{"year_start_date": ["<=", frappe.utils.nowdate()], "year_end_date": [">=", frappe.utils.nowdate()]},
		"name",
	)
	shown_fy_name = frappe.db.get_value(
		"Fiscal Year",
		{"year_start_date": fy.year_start_date, "year_end_date": fy.year_end_date},
		"name",
	)
	is_current_fy = (today_fy == shown_fy_name)

	return {"months": months, "fy_label": fy_label, "is_current_fy": is_current_fy}