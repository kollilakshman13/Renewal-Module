import frappe
from frappe.utils import nowdate, flt, getdate
from datetime import timedelta
import json
from renewal_module.renewal_module.report.sales_based_on_timespan.test_timespan import get_timespan_date_range

ORG_ROLES = ("System Manager", "Administrator", "Sales Master Manager", "Admin User")


def _get_team_members_map():
	"""
	Returns a dictionary of real teams from tabTeam mapping to their member user emails.
	"""
	team_docs = frappe.db.get_all("Team", fields=["name", "team_name", "siq_lead"])
	team_map = {}
	for t in team_docs:
		t_name = t.name
		users = set()
		for tm in frappe.db.sql("SELECT user FROM `tabTeam Members` WHERE parent = %s", t_name, as_dict=True):
			if tm.user:
				users.add(tm.user)
		if t.siq_lead:
			sub_emps = frappe.db.sql("""
				SELECT user_id FROM `tabEmployee` 
				WHERE (reports_to = %s OR name = %s) AND user_id IS NOT NULL AND user_id != ""
			""", (t.siq_lead, t.siq_lead), as_dict=True)
			for e in sub_emps:
				users.add(e.user_id)
		team_map[t_name] = list(users)
	return team_map


def _get_user_scope_access(user=None):
	"""
	Determines the user's allowed scopes, default scope, and assigned teams.
	Only real team names that exist in tabTeam are used.
	"""
	if not user:
		user = frappe.session.user

	roles = set(frappe.get_roles(user))
	can_view_org = bool(roles & set(ORG_ROLES))

	real_teams = [t.name for t in frappe.db.get_all("Team")]
	all_people = _get_real_sales_persons_and_teams()
	user_name = frappe.utils.get_fullname(user) or user
	user_sp = next((p for p in all_people if p["user"] == user or p["name"] == user_name), None)

	emp = frappe.db.get_value("Employee", {"user_id": user}, "name")

	# 1. Direct membership in tabTeam Members
	tm_teams = [r[0] for r in frappe.db.sql("SELECT parent FROM `tabTeam Members` WHERE user = %s", user)]

	# 2. Team lead in tabTeam
	lead_teams = []
	if emp:
		lead_teams += [r[0] for r in frappe.db.sql("SELECT name FROM `tabTeam` WHERE siq_lead = %s", emp)]

	user_teams = []
	if tm_teams:
		user_teams = [t for t in tm_teams if t in real_teams]
	elif lead_teams:
		user_teams = [t for t in lead_teams if t in real_teams]

	# If user has no specific team in tabTeam, check user_sp["team"]
	if not user_teams and user_sp and user_sp.get("team") in real_teams:
		user_teams.append(user_sp["team"])

	primary_team = user_teams[0] if user_teams else (user_sp["team"] if user_sp else "Sales")

	is_team_lead = bool(lead_teams) or any(r[0] == "Team Lead" for r in frappe.db.sql("SELECT role_in_team FROM `tabTeam Members` WHERE user = %s", user)) or "Sales Manager" in roles
	can_view_team = is_team_lead or len(user_teams) > 0 or can_view_org

	allowed_scopes = ["my"]
	if can_view_team:
		allowed_scopes.append("team")
	if can_view_org:
		allowed_scopes.append("org")

	return {
		"user": user,
		"can_view_org": can_view_org,
		"can_view_team": can_view_team,
		"allowed_scopes": allowed_scopes,
		"default_scope": "org" if can_view_org else ("team" if can_view_team else "my"),
		"user_teams": user_teams,
		"primary_team": primary_team,
		"user_sp": user_sp["name"] if user_sp else None
	}


def _fmt_inr(val):
	"""Format value in Rupees to Indian numbering: Cr, L, K, or exact amount."""
	val = flt(val)
	abs_val = abs(val)
	if abs_val >= 10000000.0:
		return f"₹{(val / 10000000.0):.2f} Cr"
	elif abs_val >= 100000.0:
		return f"₹{(val / 100000.0):.2f} L"
	elif abs_val >= 1000.0:
		return f"₹{(val / 1000.0):.1f} K"
	elif abs_val > 0:
		return f"₹{val:,.0f}"
	return "₹0"


def _get_real_sales_persons_and_teams():
	"""
	Returns all real enabled sales persons mapped to their user email,
	employee, and team strictly from tabTeam and tabTeam Members.
	"""
	sp_rows = frappe.db.sql("""
		SELECT
			sp.name,
			sp.sales_person_name,
			sp.parent_sales_person,
			sp.department,
			e.user_id,
			sp.employee
		FROM `tabSales Person` sp
		LEFT JOIN `tabEmployee` e ON e.name = sp.employee
		WHERE sp.enabled = 1
		ORDER BY sp.name ASC
	""", as_dict=True)

	real_teams = [t.name for t in frappe.db.get_all("Team")]

	# 1. Lead / reporting line mapping from tabTeam
	lead_team_map = {}
	for t in frappe.db.get_all("Team", fields=["name", "siq_lead"]):
		if t.siq_lead:
			lead_team_map[t.siq_lead] = t.name
			for sub in frappe.db.sql("SELECT name FROM `tabEmployee` WHERE reports_to = %s", t.siq_lead, as_dict=True):
				lead_team_map[sub.name] = t.name

	# 2. Direct mapping from tabTeam Members
	tm_rows = frappe.db.sql("""
		SELECT parent as team, user, role_in_team
		FROM `tabTeam Members`
	""", as_dict=True)
	tm_team_map = {m.user: m.team for m in tm_rows if m.user and m.team in real_teams}

	real_people = []
	for sp in sp_rows:
		user = sp.user_id or ""
		name = sp.name
		emp = sp.employee or ""

		# Resolve team strictly against real teams from tabTeam
		team = tm_team_map.get(user)
		if not team and emp:
			team = lead_team_map.get(emp)
		if not team or team not in real_teams:
			team = "Sales"

		# Check if this person has opportunities or targets in the DB
		opp_cnt = frappe.db.count("Opportunity", {"custom_sales_person": name}) or frappe.db.count("Opportunity", {"sales_person": name}) or frappe.db.count("Opportunity", {"opportunity_owner": user}) or frappe.db.count("Opportunity", {"owner": user})
		tgt_cnt = frappe.db.count("Sales Target", {"sales_person": name})

		if opp_cnt > 0 or tgt_cnt > 0 or sp.department == "Sales - 64NS-TG":
			real_people.append({
				"name": name,
				"full_name": sp.sales_person_name or name,
				"user": user,
				"team": team,
				"opp_count": opp_cnt,
				"has_target": tgt_cnt > 0,
			})

	# Sort by opportunity count descending
	real_people.sort(key=lambda x: x["opp_count"], reverse=True)
	return real_people


@frappe.whitelist()
def get_dashboard_meta():
	"""
	Returns real current user, real team, real sales people, and real brands.
	"""
	user = frappe.session.user
	user_name = frappe.utils.get_fullname(user) or user
	user_access = _get_user_scope_access(user)

	people = _get_real_sales_persons_and_teams()

	# Current user's sales person and team
	user_sp = next((p for p in people if p["user"] == user or p["name"] == user_name), None)
	if not user_sp and people:
		user_sp = people[0]

	user_team = user_access["primary_team"] or (user_sp["team"] if user_sp else "Sales Team")

	# Get master list of all real brands from tabOpportunity Item
	brand_rows = frappe.db.sql("""
		SELECT DISTINCT brand
		FROM `tabOpportunity Item`
		WHERE brand IS NOT NULL AND brand != ''
		GROUP BY brand
		ORDER BY SUM(amount) DESC
	""", as_dict=True)
	brands = [b.brand for b in brand_rows if b.brand]

	all_teams = sorted(list(set([p["team"] for p in people if p.get("team")])))

	return {
		"user_sales_person": user_sp["name"] if user_sp else "",
		"user_team": user_team,
		"can_view_org": user_access["can_view_org"],
		"allowed_scopes": user_access["allowed_scopes"],
		"default_scope": user_access["default_scope"],
		"user_teams": user_access["user_teams"],
		"all_teams": all_teams,
		"people": people,
		"brands": brands,
		"period_labels": _get_all_period_labels(),
	}


TIMESPANS = [
	("last year", "Last Year"), ("last 6 months", "Last 6 Months"),
	("last quarter", "Last Quarter"), ("last month", "Last Month"),
	("last week", "Last Week"), ("this week", "This Week"),
	("this month", "This Month"), ("this quarter", "This Quarter"),
	("this year", "This Year"), ("next week", "Next Week"),
	("next month", "Next Month"), ("next quarter", "Next Quarter"),
	("next 6 months", "Next 6 Months"), ("custom", "Custom"),
]


def _fmt_range(s, e):
	return f"{s.strftime('%d %b %Y')} – {e.strftime('%d %b %Y')}"


def _get_all_period_labels(fiscal_year="2026-2027"):
	labels = {}
	for val, label in TIMESPANS:
		if val == "custom":
			labels[label] = "Pick From & To date"
		else:
			s, e = map(getdate, get_timespan_date_range(val))
			labels[label] = _fmt_range(s, e)
	return labels


def _get_period_info(period, fiscal_year="2026-2027", from_date=None, to_date=None):
	today = getdate(nowdate())
	key = period.lower()
	if key == "custom" and from_date and to_date:
		start_date, end_date = getdate(from_date), getdate(to_date)
	else:
		rng = get_timespan_date_range(key) or get_timespan_date_range("this month")
		start_date, end_date = map(getdate, rng)

	tf = ((end_date - start_date).days + 1) / 365.0
	past = end_date < today
	if past:
		left = "Closed period"
	elif start_date > today:
		left = "Upcoming period"
	else:
		left = f"{(end_date - today).days} days left"
	return {
		"start_date": start_date, "end_date": end_date, "tf": tf, "past": past,
		"left": left, "sub": _fmt_range(start_date, end_date),
		"period_labels": _get_all_period_labels(fiscal_year),
	}


# Opportunity Type grouping for the New / Renewal split (item line's Opportunity Type).
# "New" = New only; "Renewal" = Renewal + Additional + Add-on + Upgrade.
RENEWAL_TYPES = ("Renewal", "Additional", "Add-on", "Upgrade")


def _forecast_value(forecast):
	"""Dashboard Forecast filter: 'Include' (default) / 'Exclude' on Opportunity Item.forecast, or None for All."""
	if forecast is None:
		return "Include"
	return forecast if forecast in ("Include", "Exclude") else None


def _committed_deals_where(match_users, start_date, end_date, brands, p="cd_", forecast=None):
	"""WHERE clause (Opportunity alias `o`) for the "Top committed deals" of a period.
	Built only from fields Opp List can filter on, so "View all in Opp List" opens with the same
	filters in its own fields (Owner, Sales Stage, Expected Closing, Opportunity Item Forecast / Brand)."""
	owners = [u for u in (match_users or []) if u and "@" in u] or ["__none__"]
	params = {f"{p}users": tuple(owners), f"{p}start": start_date, f"{p}end": end_date}
	cond = f"""(o.opportunity_owner IN %({p}users)s OR o.owner IN %({p}users)s)
		AND o.sales_stage IN ('Order Committed', 'Negotiation', 'Proposal', 'Initial Analysis', 'Prospecting')
		AND o.expected_closing BETWEEN %({p}start)s AND %({p}end)s"""
	if brands:
		cond += f"\n\t\tAND EXISTS (SELECT 1 FROM `tabOpportunity Item` oi WHERE oi.parent = o.name AND oi.brand IN %({p}brands)s)"
		params[f"{p}brands"] = tuple(brands)
	if forecast:
		cond += f"\n\t\tAND EXISTS (SELECT 1 FROM `tabOpportunity Item` fi WHERE fi.parent = o.name AND fi.forecast = %({p}forecast)s)"
		params[f"{p}forecast"] = forecast
	return cond, params


def get_committed_deals_condition(dash):
	"""
	For opp-list-v3: SQL condition on `tabOpportunity` matching the dashboard's committed deals
	for the dashboard filters in `dash` (scope, period, from_date, to_date, brands, sps).
	The filters (not the opportunity IDs) travel in the URL, so it works for any number of deals.
	"""
	dash = frappe.parse_json(dash) if isinstance(dash, str) else (dash or {})
	brands = dash.get("brands") or []
	sps = dash.get("sps") or []
	res = _resolve_scope(dash.get("scope") or "org", sps)
	if not res:
		return "1=0", {}
	pinfo = _get_period_info(dash.get("period") or "This Month", dash.get("fiscal_year") or "2026-2027",
		dash.get("from_date"), dash.get("to_date"))
	if pinfo["past"]:
		return "1=0", {}
	cond, params = _committed_deals_where(res["match_users"], pinfo["start_date"], pinfo["end_date"], brands, p="dash_",
		forecast=_forecast_value(dash.get("forecast")))
	return f"`tabOpportunity`.`name` IN (SELECT o.name FROM `tabOpportunity` o WHERE {cond})", params


def _activity_cards(opp_rows, start_date, end_date, today, active_people, scoped):
	"""Activity row. Calls / Appointments / New customers / Tasks are counted with the list pages'
	own get_list functions and the exact filters the card's click sends to that page, so the
	number on the card is the number the page shows. Demos / Opportunities created come from the
	dashboard's opportunity rows and open opp-insights."""
	import json
	from renewal_module.custom_module.page.call_lists.call_lists import get_list_data as calls_list
	from renewal_module.custom_module.page.appointments.appointments import get_list_data as appts_list
	from renewal_module.custom_module.page.tasks.tasks import get_list_data as tasks_list
	from renewal_module.custom_module.page.customers.customers import get_customer_list

	d0, d1 = str(start_date), str(end_date)
	t0, t1 = f"{d0} 00:00:00", f"{d1} 23:59:59"
	now = frappe.utils.now()
	users = [p["user"] for p in active_people if p.get("user")]
	names = [p["name"] for p in active_people if p.get("name")]

	def total(fn, flt_list, **kw):
		try:
			r = fn(start=0, page_length=1, filters=json.dumps(flt_list), **kw) or {}
			return int(r.get("total") or 0)
		except Exception:
			frappe.log_error(frappe.get_traceback(), "opportunity_dashboard activity count")
			return 0

	def by_owner(dt):
		return [[dt, "owner", "in", users or ["__none__"], False]] if scoped else []

	def pct(a, b):
		return f"{min(100, round(a / b * 100))}%" if b else "0%"

	# Calls (Call List, call date in period, Sales Team person in scope)
	f_calls = [["Call List", "start_date", "between", [d0, d1], False]]
	if scoped:
		f_calls.append(["Sales Team", "sales_person", "in", names or ["__none__"], False])
	calls_total = total(calls_list, f_calls)
	calls_held = total(calls_list, f_calls, status="Held")
	per_person = round(calls_held / max(1, len(active_people)))

	# Appointments (scheduled in period)
	f_appts = [["Appointment", "scheduled_time", "between", [t0, t1], False]] + by_owner("Appointment")
	appts_total = total(appts_list, f_appts)
	# Notes only (not links): counted directly, the list page's filter ignores >= / <
	a_base = {"scheduled_time": ["between", [t0, t1]]}
	if scoped:
		a_base["owner"] = ["in", users or ["__none__"]]
	appts_closed = frappe.db.count("Appointment", {**a_base, "status": "Closed"})
	appts_up = frappe.db.count("Appointment", [["scheduled_time", "between", [now, t1]]] + [[k, *v] if isinstance(v, list) else [k, "=", v] for k, v in a_base.items() if k != "scheduled_time"])

	# Demos / POCs and Opportunities created (dashboard opportunity rows)
	demo_opps, demo_amt = set(), 0.0
	created, created_amt, created_ren = set(), 0.0, set()
	for o in opp_rows:
		stage = (o.stage or "")
		d_date = getdate(o.deal_date) if o.deal_date else today
		if ("POC" in stage or "Demo" in stage) and start_date <= d_date <= end_date:
			demo_opps.add(o.opp_name)
			demo_amt += flt(o.topline)
		if o.creation and start_date <= getdate(o.creation) <= end_date:
			created.add(o.opp_name)
			created_amt += flt(o.topline)
			if o.opp_type in RENEWAL_TYPES:
				created_ren.add(o.opp_name)

	# New customers (created in period)
	f_cust = [["Customer", "creation", "between", [t0, t1], False]] + by_owner("Customer")
	cust_total = total(get_customer_list, [f[1:4] for f in f_cust])

	# Tasks (created in period)
	f_tasks = [["Task", "creation", "between", [t0, t1], False]] + by_owner("Task")
	tasks_total = total(tasks_list, f_tasks)
	tasks_done = total(tasks_list, f_tasks, status="Completed")
	t_over = [["creation", "between", [t0, t1]], ["status", "not in", ["Completed", "Cancelled", "Template"]], ["exp_end_date", "<", now]]
	if scoped:
		t_over.append(["owner", "in", users or ["__none__"]])
	tasks_over = frappe.db.count("Task", t_over)

	return [
		{
			"label": "Calls", "value": str(calls_held), "of": f"/ {calls_total}", "w": pct(calls_held, calls_total),
			"color": "#2557d6", "bar": "#2f6fed", "note": f"held · {per_person} per person",
			"link": {"page": "call-lists", "status": "Held", "filters": f_calls},
		},
		{
			"label": "Appointments", "value": str(appts_total), "of": "", "w": "100%" if appts_total else "0%",
			"color": "#5b3fc0", "bar": "#6a4fd6", "note": f"{appts_closed} closed · {appts_up} upcoming",
			"link": {"page": "appointments", "filters": f_appts},
		},
		{
			"label": "Demos / POCs", "value": str(len(demo_opps)), "of": _fmt_inr(demo_amt) if demo_opps else "",
			"w": "100%" if demo_opps else "0%", "color": "#1f7a8c", "bar": "#2f8f9f",
			"note": "opportunities in POC / Demo stage",
			"link": {"insights": {"stages": ["POC / Demos / Webinar / Session"], "what": "Demos / POCs"}},
		},
		{
			"label": "Opportunities created", "value": str(len(created)), "of": _fmt_inr(created_amt),
			"w": "100%" if created else "0%", "color": "#2557d6", "bar": "#3b7ef8",
			"note": f"New {len(created) - len(created_ren)} · Renewal {len(created_ren)}",
			"link": {"insights": {"created_from": d0, "created_to": d1, "no_dates": 1, "what": "Opportunities created"}},
		},
		{
			"label": "New customers", "value": str(cust_total), "of": "", "w": "100%" if cust_total else "0%",
			"color": "#0f7a4a", "bar": "#22b573", "note": "customers created in the period",
			"link": {"page": "customers", "filters": f_cust},
		},
		{
			"label": "Tasks done", "value": str(tasks_done), "of": f"/ {tasks_total}", "w": pct(tasks_done, tasks_total),
			"color": "#9a6400", "bar": "#f0b429", "note": f"{tasks_over} overdue",
			"link": {"page": "tasks", "filters": f_tasks},
		},
	]


def get_dashboard_item_names(dash, skip_dates=False):
	"""
	For opp-insights: Opportunity Item names matching a dashboard click, using the dashboard's
	own rules (scope people, stage = item stage else opportunity stage, deal date =
	closure / expected / transaction / expected closing / creation date).
	`dash` keys: scope, sps, brands, period, fiscal_year, from_date, to_date (dashboard filters)
	plus the clicked item: from, to, stages, brand, item_group, opp_type,
	person (Sales person performance row), open_only / age_min / age_max / no_dates (Aging card).
	"""
	dash = frappe.parse_json(dash) if isinstance(dash, str) else (dash or {})
	res = _resolve_scope(dash.get("scope") or "org", dash.get("sps") or [])
	if not res or not res["match_users"]:
		return []

	params = {"users": res["match_users"]}
	conds = ["""(
		o.custom_sales_person IN %(users)s OR o.sales_person IN %(users)s
		OR o.opportunity_owner IN %(users)s OR o.owner IN %(users)s
	)"""]

	# Sales person row: same attribution as the dashboard table (one owner field per row;
	# rows matching nobody in scope are counted under the first person in the table)
	person = dash.get("person")
	if person:
		active = res["active_people"]
		sp_expr = "COALESCE(NULLIF(o.custom_sales_person, ''), NULLIF(o.sales_person, ''), NULLIF(o.opportunity_owner, ''), o.owner)"
		me = next((p for p in active if p["name"] == person), None)
		if not me:
			return []
		if active and active[0]["name"] == person:
			others = [k for p in active[1:] for k in (p["name"], p["user"]) if k and k not in (me["name"], me["user"])]
			if others:
				params["p_others"] = tuple(others)
				conds.append(f"{sp_expr} NOT IN %(p_others)s")
		else:
			params["p_keys"] = tuple(k for k in (me["name"], me["user"]) if k)
			conds.append(f"{sp_expr} IN %(p_keys)s")

	# Opportunities created card: created in the period, any deal date
	if dash.get("created_from") and dash.get("created_to"):
		params.update({"c_from": getdate(dash["created_from"]), "c_to": getdate(dash["created_to"])})
		conds.append("DATE(o.creation) BETWEEN %(c_from)s AND %(c_to)s")

	# Aging card: open opportunities by days since created, any date
	if dash.get("open_only"):
		conds.append("IFNULL(COALESCE(NULLIF(oi.sales_stage, ''), o.sales_stage), '') NOT IN ('Closed Won', 'Closed Lost', 'Dead')")
	if dash.get("age_min") is not None or dash.get("age_max") is not None:
		params["today"] = getdate(nowdate())
		age_expr = "DATEDIFF(%(today)s, DATE(o.creation))"
		if dash.get("age_min") is not None:
			params["age_min"] = int(dash["age_min"])
			conds.append(f"{age_expr} >= %(age_min)s")
		if dash.get("age_max") is not None:
			params["age_max"] = int(dash["age_max"])
			conds.append(f"{age_expr} <= %(age_max)s")

	if not skip_dates and not dash.get("no_dates"):
		start, end = dash.get("from"), dash.get("to")
		if not (start and end):
			pinfo = _get_period_info(dash.get("period") or "This Month", dash.get("fiscal_year") or "2026-2027",
				dash.get("from_date"), dash.get("to_date"))
			start, end = pinfo["start_date"], pinfo["end_date"]
		params.update({"d_start": getdate(start), "d_end": getdate(end)})
		conds.append("COALESCE(oi.custom_closure_date, oi.expected_date, o.transaction_date, o.expected_closing, DATE(o.creation)) BETWEEN %(d_start)s AND %(d_end)s")

	stage_expr = "COALESCE(NULLIF(oi.sales_stage, ''), o.sales_stage)"
	stages = [s for s in (dash.get("stages") or []) if s]
	if stages:
		parts = []
		plain = [s for s in stages if "POC" not in s and "Demo" not in s]
		if plain:
			params["stages"] = tuple(plain)
			parts.append(f"{stage_expr} IN %(stages)s")
		if len(plain) != len(stages):
			parts.append(f"({stage_expr} LIKE '%%POC%%' OR {stage_expr} LIKE '%%Demo%%')")
		conds.append("(" + " OR ".join(parts) + ")")

	def in_list(field, values, key, blank_cond):
		values = [v for v in (values if isinstance(values, (list, tuple)) else [values]) if v]
		if not values:
			return
		parts = []
		named = [v for v in values if v != "Others"]
		if named:
			params[key] = tuple(named)
			parts.append(f"{field} IN %({key})s")
		if len(named) != len(values):
			parts.append(blank_cond)
		conds.append("(" + " OR ".join(parts) + ")")

	fc = _forecast_value(dash.get("forecast")) if "forecast" in dash else None
	if fc:
		params["fc"] = fc
		conds.append("oi.forecast = %(fc)s")

	in_list("oi.brand", dash.get("brands") or [], "f_brands", "IFNULL(TRIM(oi.brand), '') = ''")
	in_list("oi.brand", dash.get("brand") or [], "c_brand", "IFNULL(TRIM(oi.brand), '') = ''")
	in_list("oi.item_group", dash.get("item_group") or [], "c_ig", "IFNULL(oi.item_group, '') = ''")

	type_expr = "COALESCE(NULLIF(oi.opportunity_type, ''), o.opportunity_type, 'New')"
	if dash.get("opp_type") in ("Renewal", "New"):
		params["renewal_types"] = RENEWAL_TYPES
		conds.append(f"{type_expr} {'IN' if dash['opp_type'] == 'Renewal' else 'NOT IN'} %(renewal_types)s")
	opp_types = [t for t in (dash.get("opp_types") or []) if t]
	if opp_types:
		params["opp_types"] = tuple(opp_types)
		conds.append(f"{type_expr} IN %(opp_types)s")

	return frappe.db.sql_list(f"""
		SELECT oi.name
		FROM `tabOpportunity Item` oi
		JOIN `tabOpportunity` o ON o.name = oi.parent
		WHERE {" AND ".join(conds)}
	""", params)


def _resolve_scope(scope, sps):
	"""Resolve scope (my / team / org, permission-checked) and the Sales person / Team filter
	into the active people and the user / sales person keys used to match Opportunities."""
	user = frappe.session.user
	user_name = frappe.utils.get_fullname(user) or user
	user_access = _get_user_scope_access(user)

	# Security: Disallow 'org' if user lacks org permissions
	if scope == "org" and not user_access["can_view_org"]:
		scope = user_access["default_scope"]

	# Security: Disallow 'team' if user lacks team permissions
	if scope == "team" and not user_access["can_view_team"]:
		scope = "my"

	all_people = _get_real_sales_persons_and_teams()
	if not all_people:
		return None

	user_sp = next((p for p in all_people if p["user"] == user or p["name"] == user_name), all_people[0])
	user_team = user_access["primary_team"] or user_sp["team"]

	team_members_map = _get_team_members_map()

	# 1. Resolve Scope Base People
	if scope == "my":
		scope_people = [user_sp]
		scope_label = f"My opportunities ({user_sp['name']})"
	elif scope == "team":
		if user_access["can_view_org"]:
			user_allowed_teams = list(set([p["team"] for p in all_people if p.get("team")]))
		else:
			user_allowed_teams = user_access["user_teams"] or [user_team]

		team_users = set()
		for t in user_allowed_teams:
			team_users.update(team_members_map.get(t, []))

		scope_people = [
			p for p in all_people 
			if p.get("team") in user_allowed_teams or p.get("user") in team_users
		]
		if not scope_people:
			scope_people = [user_sp]

		team_name_str = ", ".join(user_allowed_teams) if user_allowed_teams else user_team
		scope_label = f"My Team ({team_name_str})"
	else:
		scope_people = all_people
		scope_label = "Organization"

	# 2. Resolve Active People based on Sales Person or Team filter ('sps')
	if sps:
		all_known_teams = set(list(team_members_map.keys()) + [p.get("team") for p in all_people if p.get("team")])
		sel_teams = [x for x in sps if x in all_known_teams]
		sel_individuals = [x for x in sps if x not in all_known_teams]

		filtered_people = []

		if sel_teams:
			team_users = set()
			for t in sel_teams:
				team_users.update(team_members_map.get(t, []))
			for p in scope_people:
				if p.get("team") in sel_teams or p.get("user") in team_users:
					if p not in filtered_people:
						filtered_people.append(p)

		if sel_individuals:
			indiv_people = [
				p for p in scope_people 
				if p["name"] in sel_individuals or p["user"] in sel_individuals
			]
			if sel_teams:
				for p in indiv_people:
					if p not in filtered_people:
						filtered_people.append(p)
			else:
				filtered_people = indiv_people

		active_people = filtered_people if filtered_people else scope_people

		# Update scope label subtitle if team or person selected
		if sel_teams and not sel_individuals:
			if scope == "org":
				scope_label = f"Organization ({', '.join(sel_teams)})"
			else:
				scope_label = f"My Team ({', '.join(sel_teams)})"
	else:
		active_people = scope_people

	active_user_emails = [p["user"] for p in active_people if p["user"]]
	active_names = [p["name"] for p in active_people]
	match_users = tuple(set(active_user_emails + active_names)) or ("",)

	return {
		"scope": scope, "scope_label": scope_label, "user_access": user_access,
		"all_people": all_people, "active_people": active_people, "match_users": match_users,
	}

@frappe.whitelist()
def get_dashboard_data(scope="org", period="This Month", brands=None, sps=None, fiscal_year="2026-2027", from_date=None, to_date=None, forecast="Include"):
	"""
	Dynamic Opportunity Dashboard Data.
	Calculates exact targets and achieved metrics adhering to:
	1. Scope ('my', 'team', 'org')
	2. Sales person multi-filter ('sps')
	3. Brand multi-filter ('brands') querying tabSub Target Details List & tabOpportunity Item
	4. Period filter ('This Week', 'Last Week', 'This Month', 'Last Month', 'This Quarter', 'This Year')
	5. Dynamic Topline & Bottomline targets and achieved values from Sales Target and Opportunity DocTypes.
	"""
	brands = frappe.parse_json(brands) if isinstance(brands, str) else (brands or [])
	sps = frappe.parse_json(sps) if isinstance(sps, str) else (sps or [])
	forecast = _forecast_value(forecast)

	res = _resolve_scope(scope, sps)
	if not res:
		return {"status": "error", "message": "No sales persons found in database"}
	scope, scope_label, user_access = res["scope"], res["scope_label"], res["user_access"]
	all_people, active_people, match_users = res["all_people"], res["active_people"], res["match_users"]

	# 3. Period configuration
	pinfo = _get_period_info(period, fiscal_year, from_date, to_date)
	start_date = pinfo["start_date"]
	end_date = pinfo["end_date"]
	tf = pinfo["tf"]
	left_text = pinfo["left"]

	# 4. Master brand distribution and Sub-targets from DB
	brand_totals = frappe.db.sql("""
		SELECT
			oi.brand,
			SUM(CASE WHEN oi.sales_stage = 'Closed Won' OR o.sales_stage = 'Closed Won' THEN oi.amount ELSE 0 END) as won,
			SUM(CASE WHEN oi.sales_stage IN ('Order Committed', 'Negotiation', 'Proposal') THEN oi.amount ELSE 0 END) as com,
			SUM(oi.amount) as total
		FROM `tabOpportunity Item` oi
		JOIN `tabOpportunity` o ON o.name = oi.parent
		WHERE oi.brand IS NOT NULL AND oi.brand != ''
		GROUP BY oi.brand
		ORDER BY won DESC
	""", as_dict=True)

	all_brands_list = [b.brand for b in brand_totals]
	total_org_brand_won = sum(flt(b.won) for b in brand_totals) or 1.0

	# Sub Target Details by (sales_person, brand)
	sub_target_rows = frappe.db.sql("""
		SELECT
			parent,
			category as brand,
			IFNULL(topline_target, target_amount) as topline_target,
			IFNULL(bottomline_target, target_amount) as bottomline_target,
			target_amount
		FROM `tabSub Target Details List`
		WHERE category_type = 'Brand' AND fiscal_year = %s
	""", (fiscal_year,), as_dict=True)

	# Map: person_name -> {brand: {"topline": float, "bottomline": float}}
	person_brand_targets = {}
	for st in sub_target_rows:
		p_key = st.parent.split("-")[0].strip()
		person_brand_targets.setdefault(p_key, {})[st.brand] = {
			"topline": flt(st.topline_target or st.target_amount),
			"bottomline": flt(st.bottomline_target or st.target_amount),
		}

	# Parent Sales Target by person
	parent_target_rows = frappe.db.sql("""
		SELECT
			sales_person,
			IFNULL(topline_target, target_amount) as topline_target,
			IFNULL(bottomline_target, target_amount) as bottomline_target,
			target_amount
		FROM `tabSales Target`
		WHERE fiscal_year = %s
	""", (fiscal_year,), as_dict=True)
	person_parent_targets = {
		r.sales_person: {
			"topline": flt(r.topline_target or r.target_amount),
			"bottomline": flt(r.bottomline_target or r.target_amount),
		} for r in parent_target_rows
	}

	# Compute Brand Share (bShare) if brand filter is applied
	if brands:
		sel_brand_won = sum(flt(b.won) for b in brand_totals if b.brand in brands)
		b_share = (sel_brand_won / total_org_brand_won) if total_org_brand_won else 0.2
		if b_share <= 0:
			b_share = len(brands) * 0.15
	else:
		b_share = 1.0

	# 5. Calculate dynamic period targets (Topline and Bottomline) per person
	# ONLY sales persons with explicit targets in `tabSales Target` have targets (no artificial 2.4 Cr defaults)
	person_targets = {}
	for p in active_people:
		p_name = p["name"]
		parent_rec = person_parent_targets.get(p_name)
		has_actual_target = bool(parent_rec and (flt(parent_rec.get("topline")) > 0 or flt(parent_rec.get("bottomline")) > 0))

		if brands:
			brand_dict = person_brand_targets.get(p_name, {})
			p_sub_top = sum(brand_dict.get(b, {}).get("topline", 0.0) for b in brands)
			p_sub_bot = sum(brand_dict.get(b, {}).get("bottomline", 0.0) for b in brands)

			if p_sub_top > 0 or p_sub_bot > 0:
				ann_top = p_sub_top
				ann_bot = p_sub_bot
			elif has_actual_target:
				ann_top = parent_rec.get("topline", 0.0) * b_share
				ann_bot = parent_rec.get("bottomline", 0.0) * b_share
			else:
				ann_top = 0.0
				ann_bot = 0.0
		else:
			if has_actual_target:
				ann_top = flt(parent_rec.get("topline", 0.0))
				ann_bot = flt(parent_rec.get("bottomline", 0.0))
			else:
				ann_top = 0.0
				ann_bot = 0.0

		person_targets[p_name] = {
			"topline": ann_top * tf,
			"bottomline": ann_bot * tf,
			"ann_topline": ann_top,
			"ann_bottomline": ann_bot,
			"has_target": has_actual_target,
		}

	total_period_topline_target = sum(t["topline"] for t in person_targets.values())
	total_period_bottomline_target = sum(t["bottomline"] for t in person_targets.values())
	total_monthly_topline_target = sum(t["ann_topline"] / 12.0 for t in person_targets.values())

	# 6. Real Opportunities Query with dynamic Topline & Bottomline calculation
	brand_cond = ""
	brand_params = {"users": match_users}
	if brands:
		brand_cond = "AND oi.brand IN %(brands)s"
		brand_params["brands"] = tuple(brands)
	# Forecast filter: item lines only; opportunities without items have no forecast value
	itemless_cond = ""
	if forecast:
		brand_cond += " AND oi.forecast = %(forecast)s"
		brand_params["forecast"] = forecast
		itemless_cond = "AND 1 = 0"

	opp_rows = frappe.db.sql(f"""
		SELECT
			o.name as opp_name,
			o.customer_name,
			COALESCE(NULLIF(oi.sales_stage, ''), o.sales_stage) as stage,
			COALESCE(NULLIF(oi.opportunity_type, ''), o.opportunity_type, 'New') as opp_type,
			oi.brand,
			COALESCE(NULLIF(oi.item_group, ''), 'Others') as item_group,
			COALESCE(oi.custom_closure_date, oi.expected_date, o.transaction_date, o.expected_closing, DATE(o.creation)) as deal_date,
			IFNULL(oi.amount, IFNULL(o.opportunity_amount, 0)) as topline,
			(
				CASE
					WHEN tpq.amount IS NOT NULL AND oi.orc = 1 THEN (oi.amount - (tpq.amount + IFNULL(torc.commission_amount, 0))) * 0.8
					WHEN tpq.amount IS NOT NULL THEN (oi.amount - tpq.amount) * 0.8
					WHEN oi.spq_amount > 0 AND oi.orc = 1 THEN (oi.amount - (oi.spq_amount + IFNULL(torc.commission_amount, 0))) * 0.8
					WHEN oi.spq_amount > 0 THEN (oi.amount - oi.spq_amount) * 0.8
					ELSE oi.amount * 0.12
				END
			) as bottomline,
			COALESCE(NULLIF(o.custom_sales_person, ''), NULLIF(o.sales_person, ''), NULLIF(o.opportunity_owner, ''), o.owner) as sp,
			o.opp_lost_reason,
			o.creation
		FROM `tabOpportunity Item` oi
		JOIN `tabOpportunity` o ON o.name = oi.parent
		LEFT JOIN (
			SELECT tsqi.item_code, tsqi.amount, tsq.opportunity, tsqi.qty
			FROM `tabSupplier Quotation` tsq
			JOIN `tabSupplier Quotation Item` tsqi ON tsqi.parent = tsq.name
			WHERE tsqi.recommended_ = 1
		) tpq ON tpq.opportunity = o.name AND tpq.item_code = oi.item_code AND tpq.qty = oi.qty
		LEFT JOIN (
			SELECT toi2.item_code, toi2.commission_amount, tol.opportunity_id, toi2.qty
			FROM `tabORC List` tol
			JOIN `tabORC Item` toi2 ON toi2.parent = tol.name
			WHERE tol.docstatus = 1 AND tol.status != 'Duplicate'
		) torc ON torc.opportunity_id = o.name AND torc.item_code = oi.item_code AND torc.qty = oi.qty
		WHERE (
			o.custom_sales_person IN %(users)s
			OR o.sales_person IN %(users)s
			OR o.opportunity_owner IN %(users)s
			OR o.owner IN %(users)s
		)
		{brand_cond}

		UNION ALL

		SELECT
			o.name as opp_name,
			o.customer_name,
			o.sales_stage as stage,
			COALESCE(NULLIF(o.opportunity_type, ''), 'New') as opp_type,
			'Others' as brand,
			'Others' as item_group,
			COALESCE(o.transaction_date, o.expected_closing, DATE(o.creation)) as deal_date,
			IFNULL(o.opportunity_amount, 0) as topline,
			IFNULL(o.opportunity_amount, 0) * 0.12 as bottomline,
			COALESCE(NULLIF(o.custom_sales_person, ''), NULLIF(o.sales_person, ''), NULLIF(o.opportunity_owner, ''), o.owner) as sp,
			o.opp_lost_reason,
			o.creation
		FROM `tabOpportunity` o
		WHERE NOT EXISTS (SELECT 1 FROM `tabOpportunity Item` oi WHERE oi.parent = o.name)
		  {itemless_cond}
		  AND (
			o.custom_sales_person IN %(users)s
			OR o.sales_person IN %(users)s
			OR o.opportunity_owner IN %(users)s
			OR o.owner IN %(users)s
		  )
		ORDER BY deal_date DESC
	""", brand_params, as_dict=True)

	# 7. Aggregate metrics
	person_stats = {}
	for p in active_people:
		person_stats[p["name"]] = {"won_topline": 0.0, "com_topline": 0.0}

	stage_summary = {
		"Initial Analysis": {"amt": 0.0, "cnt": 0, "ids": set()},
		"POC / Demos / Webinar / Session": {"amt": 0.0, "cnt": 0, "ids": set()},
		"Prospecting": {"amt": 0.0, "cnt": 0, "ids": set()},
		"Proposal": {"amt": 0.0, "cnt": 0, "ids": set()},
		"Negotiation": {"amt": 0.0, "cnt": 0, "ids": set()},
		"Order Committed": {"amt": 0.0, "cnt": 0, "ids": set()},
	}

	today = getdate(nowdate())
	aging_buckets = {
		"0 – 30 days": {"amt": 0.0, "cnt": 0, "ids": set()},
		"31 – 60 days": {"amt": 0.0, "cnt": 0, "ids": set()},
		"61 – 90 days": {"amt": 0.0, "cnt": 0, "ids": set()},
		"Over 90 days": {"amt": 0.0, "cnt": 0, "ids": set()},
	}

	period_won_opps = set()
	period_open_opps = set()
	period_lost_opps = set()
	period_dead_opps = set()

	topline_won = 0.0
	bottomline_won = 0.0
	topline_won_ren = 0.0
	topline_com = 0.0
	bottomline_com = 0.0
	topline_com_ren = 0.0
	topline_fun = 0.0
	topline_lost = 0.0
	topline_dead = 0.0

	period_brand_won = {}
	period_brand_com = {}
	bottomline_won_ren = 0.0
	bottomline_com_ren = 0.0
	period_ig_won = {}
	period_ig_com = {}
	# Day-wise won / committed (topline) inside the period, for the period breakdown
	daily = {}

	for o in opp_rows:
		stage = (o.stage or "").strip()
		t_amt = flt(o.topline)
		b_amt = flt(o.bottomline)
		d_date = getdate(o.deal_date) if o.deal_date else today
		opp_id = o.opp_name
		is_renewal = (o.opp_type in RENEWAL_TYPES)
		b_name = (o.brand or "Others").strip() or "Others"

		matched_sp = next((p["name"] for p in active_people if p["name"] == o.sp or p["user"] == o.sp), active_people[0]["name"])
		pst = person_stats[matched_sp]

		is_in_period = (start_date <= d_date <= end_date)

		if stage == "Closed Won":
			if is_in_period:
				topline_won += t_amt
				bottomline_won += b_amt
				if is_renewal:
					topline_won_ren += t_amt
					bottomline_won_ren += b_amt
				period_won_opps.add(opp_id)
				pst["won_topline"] += t_amt
				period_brand_won[b_name] = period_brand_won.get(b_name, 0.0) + t_amt
				ig_name = (o.item_group or "Others").strip() or "Others"
				period_ig_won[ig_name] = period_ig_won.get(ig_name, 0.0) + t_amt
				daily.setdefault(str(d_date), [0.0, 0.0])[0] += t_amt
		elif stage == "Closed Lost":
			if is_in_period:
				period_lost_opps.add(opp_id)
				topline_lost += t_amt
		elif stage == "Dead":
			if is_in_period:
				period_dead_opps.add(opp_id)
				topline_dead += t_amt
		else:
			# Open Funnel: Option A applies the period filter (expected closure in period)
			if is_in_period:
				period_open_opps.add(opp_id)
				topline_fun += t_amt

				# Funnel stage breakdown for period open deals
				std_stage = stage
				if "POC" in stage or "Demo" in stage:
					std_stage = "POC / Demos / Webinar / Session"
				if std_stage in stage_summary:
					stage_summary[std_stage]["amt"] += t_amt
					stage_summary[std_stage]["ids"].add(opp_id)

			# Committed Deals (Order Committed, Negotiation, Proposal strictly in period)
			if stage in ("Order Committed", "Negotiation", "Proposal"):
				if is_in_period:
					topline_com += t_amt
					bottomline_com += b_amt
					if is_renewal:
						topline_com_ren += t_amt
						bottomline_com_ren += b_amt
					pst["com_topline"] += t_amt
					daily.setdefault(str(d_date), [0.0, 0.0])[1] += t_amt
					if not pinfo["past"]:
						period_brand_com[b_name] = period_brand_com.get(b_name, 0.0) + t_amt
						ig_name = (o.item_group or "Others").strip() or "Others"
						period_ig_com[ig_name] = period_ig_com.get(ig_name, 0.0) + t_amt

			# Aging
			cdate = getdate(o.creation) if o.creation else d_date
			days_old = (today - cdate).days
			if days_old <= 30:
				aging_buckets["0 – 30 days"]["amt"] += t_amt
				aging_buckets["0 – 30 days"]["ids"].add(opp_id)
			elif days_old <= 60:
				aging_buckets["31 – 60 days"]["amt"] += t_amt
				aging_buckets["31 – 60 days"]["ids"].add(opp_id)
			elif days_old <= 90:
				aging_buckets["61 – 90 days"]["amt"] += t_amt
				aging_buckets["61 – 90 days"]["ids"].add(opp_id)
			else:
				aging_buckets["Over 90 days"]["amt"] += t_amt
				aging_buckets["Over 90 days"]["ids"].add(opp_id)

	# Counts are distinct opportunities (an opportunity can have several item lines)
	for b in list(stage_summary.values()) + list(aging_buckets.values()):
		b["cnt"] = len(b.pop("ids"))

	won_cnt = len(period_won_opps)
	fun_cnt = len(period_open_opps)
	lost_cnt = len(period_lost_opps)
	dead_cnt = len(period_dead_opps)

	# 8b. Target vs achieved card (Bottomline / Topline, with New vs Renewal split)
	def _perf_block(target, won, com, won_ren, com_ren):
		gap = max(0.0, target - won)
		won_new = max(0.0, won - won_ren)
		com_new = max(0.0, com - com_ren)
		if target > 0 and gap <= 0:
			msg_ok, msg = True, f"Target achieved. Closed won is {_fmt_inr(won - target)} above target."
		elif target <= 0:
			msg_ok, msg = True, "No sales target assigned for this selection."
		elif com >= gap:
			msg_ok = True
			msg = f"Committed deals cover the gap {com / gap:.2f}×. If {round(gap / com * 100)}% of committed value closes, the target is met."
		else:
			msg_ok = False
			msg = f"Committed deals cover only {round(com / gap * 100) if gap else 0}% of the gap. {_fmt_inr(gap - com)} more is needed beyond committed to meet the target."
		return {
			"target": target, "won": won, "gap": gap, "com": com,
			"won_new": won_new, "won_ren": won_ren, "com_new": com_new, "com_ren": com_ren,
			"target_f": _fmt_inr(target), "won_f": _fmt_inr(won), "gap_f": _fmt_inr(gap), "com_f": _fmt_inr(com),
			"won_new_f": _fmt_inr(won_new), "won_ren_f": _fmt_inr(won_ren),
			"com_new_f": _fmt_inr(com_new), "com_ren_f": _fmt_inr(com_ren),
			"pct": round(won / target * 100) if target else 0,
			"new_share": round(won_new / won * 100) if won else 0,
			"msg": msg, "msg_ok": msg_ok,
		}

	perf = {
		"bottomline": _perf_block(total_period_bottomline_target, bottomline_won, bottomline_com, bottomline_won_ren, bottomline_com_ren),
		"topline": _perf_block(total_period_topline_target, topline_won, topline_com, topline_won_ren, topline_com_ren),
		"left": left_text,
		"past": pinfo["past"],
	}

	# 9. Sales Person Performance Table
	people_table = []
	for p in active_people:
		p_name = p["name"]
		st_info = person_stats[p_name]
		p_tgt = person_targets.get(p_name, {"topline": 0.0, "bottomline": 0.0, "has_target": False})
		p_topline_t = p_tgt["topline"]

		p_won_top = st_info["won_topline"]
		p_pct = round((p_won_top / p_topline_t * 100.0) if p_topline_t else 0.0)
		pw = f"{min(100, p_pct)}%" if p_topline_t else "0%"
		pc = "#22b573" if p_pct >= 75 else ("#f0b429" if p_pct >= 55 else "#e6584f")

		p_com = st_info["com_topline"]

		people_table.append({
			"name": p_name,
			"team": p["team"],
			"ini": "".join([x[0] for x in p_name.split() if x])[:2],
			"target": _fmt_inr(p_topline_t),
			"won": _fmt_inr(p_won_top),
			"pct": f"{p_pct}%",
			"pct_val": p_pct,
			"pw": pw,
			"pc": pc,
			"com": _fmt_inr(p_com),
		})
	people_table.sort(key=lambda x: x["pct_val"], reverse=True)

	# 10. Funnel by Stage (pipeline order, each stage narrower than the one above = funnel shape)
	f_colors = ["#3b66f0", "#5c58dd", "#6a4fd6", "#4f73c7", "#2f8f9f", "#1f8f6a"]
	stage_order = [
		"Prospecting",
		"Initial Analysis",
		"POC / Demos / Webinar / Session",
		"Proposal",
		"Negotiation",
		"Order Committed",
	]
	f_widths = [100, 89, 78, 67, 56, 45, 38]  # last value = bottom edge of the final stage
	# Highest amount on top, ₹0 stages at the bottom (ties keep pipeline order); width follows position
	sorted_stage_names = sorted(
		stage_order,
		key=lambda n: (-stage_summary.get(n, {}).get("amt", 0.0), -stage_summary.get(n, {}).get("cnt", 0)),
	)
	funnel = []
	for idx, s_name in enumerate(sorted_stage_names):
		s_val = stage_summary.get(s_name, {"amt": 0.0, "cnt": 0})
		w_top, w_bottom = f_widths[idx], f_widths[idx + 1]
		funnel.append({
			"stage": s_name,
			"value": _fmt_inr(s_val["amt"]),
			"qty": f"{s_val['cnt']} opps",
			"w": f"{w_top}%",
			# % of own width cut from each side at the bottom, so it meets the next stage's top
			"cut": f"{((w_top - w_bottom) / 2.0 / w_top * 100.0):.2f}%",
			"c": f_colors[idx % len(f_colors)],
		})
	funnel_sub = f"Open line items  ·  {_fmt_inr(topline_fun)}  ·  {fun_cnt} opportunities"

	outcomes = [
		{"label": "Closed Won", "value": _fmt_inr(topline_won), "qty": f"{won_cnt} opps", "bg": "#eef8f2", "color": "#0f7a4a"},
		{"label": "Closed Lost", "value": _fmt_inr(topline_lost), "qty": f"{lost_cnt} opps", "bg": "#fdf1f0", "color": "#c43d34"},
		{"label": "Dead", "value": _fmt_inr(topline_dead), "qty": f"{dead_cnt} opps", "bg": "#f3f4f7", "color": "#4a5268"},
	]

	# 11. Real Brand split cards (Top 7 for active period - only brands with dynamic activity)
	active_b_names = [b for b in set(list(period_brand_won.keys()) + list(period_brand_com.keys())) if b]

	if brands:
		candidate_brands = [b for b in brands]
	else:
		candidate_brands = [b for b in active_b_names if (period_brand_won.get(b, 0.0) > 0 or period_brand_com.get(b, 0.0) > 0)]

	# Sort by period total (won + com) descending
	candidate_brands.sort(
		key=lambda b: (period_brand_won.get(b, 0.0) + period_brand_com.get(b, 0.0)),
		reverse=True
	)
	brand_query = candidate_brands[:7]

	max_brand_val = max(
		[(period_brand_won.get(b, 0.0) + period_brand_com.get(b, 0.0)) for b in brand_query] or [1.0]
	) or 1.0

	brands_list = []
	for b_name in brand_query:
		b_won = period_brand_won.get(b_name, 0.0)
		b_com = period_brand_com.get(b_name, 0.0)
		brands_list.append({
			"name": b_name,
			"won": _fmt_inr(b_won),
			"com": _fmt_inr(b_com),
			"total": _fmt_inr(b_won + b_com),
			"ww": f"{min(100.0, (b_won / max_brand_val * 100.0)):.1f}%",
			"cw": f"{min(100.0, (b_com / max_brand_val * 100.0)):.1f}%",
		})

	brand_sub = f"{period} · {pinfo['sub']}" if period in ("This Week", "Last Week") else pinfo["sub"]

	# 11b. Item group split (Top 7 for active period)
	ig_names = [g for g in set(list(period_ig_won.keys()) + list(period_ig_com.keys()))
		if period_ig_won.get(g, 0.0) > 0 or period_ig_com.get(g, 0.0) > 0]
	ig_names.sort(key=lambda g: period_ig_won.get(g, 0.0) + period_ig_com.get(g, 0.0), reverse=True)
	ig_names = ig_names[:7]
	max_ig_val = max([period_ig_won.get(g, 0.0) + period_ig_com.get(g, 0.0) for g in ig_names] or [1.0]) or 1.0
	item_groups_list = []
	for g in ig_names:
		g_won = period_ig_won.get(g, 0.0)
		g_com = period_ig_com.get(g, 0.0)
		item_groups_list.append({
			"name": g,
			"won": _fmt_inr(g_won),
			"com": _fmt_inr(g_com),
			"total": _fmt_inr(g_won + g_com),
			"ww": f"{min(100.0, g_won / max_ig_val * 100.0):.1f}%",
			"cw": f"{min(100.0, g_com / max_ig_val * 100.0):.1f}%",
		})

	# 12. Month-wise Chart (12 Months FY 2026-27 from real Opportunity data)
	fy_year_prefix = fiscal_year.split("-")[0] if "-" in fiscal_year else "2026"
	next_year_prefix = str(int(fy_year_prefix) + 1)
	months_def = [
		("Apr", f"{fy_year_prefix}-04-01", f"{fy_year_prefix}-04-30"),
		("May", f"{fy_year_prefix}-05-01", f"{fy_year_prefix}-05-31"),
		("Jun", f"{fy_year_prefix}-06-01", f"{fy_year_prefix}-06-30"),
		("Jul", f"{fy_year_prefix}-07-01", f"{fy_year_prefix}-07-31"),
		("Aug", f"{fy_year_prefix}-08-01", f"{fy_year_prefix}-08-31"),
		("Sep", f"{fy_year_prefix}-09-01", f"{fy_year_prefix}-09-30"),
		("Oct", f"{fy_year_prefix}-10-01", f"{fy_year_prefix}-10-31"),
		("Nov", f"{fy_year_prefix}-11-01", f"{fy_year_prefix}-11-30"),
		("Dec", f"{fy_year_prefix}-12-01", f"{fy_year_prefix}-12-31"),
		("Jan", f"{next_year_prefix}-01-01", f"{next_year_prefix}-01-31"),
		("Feb", f"{next_year_prefix}-02-01", f"{next_year_prefix}-02-28"),
		("Mar", f"{next_year_prefix}-03-01", f"{next_year_prefix}-03-31"),
	]

	chart_month_data = []
	for mname, mstart, mend in months_def:
		m_won = sum(flt(r["topline"]) for r in opp_rows if r["stage"] == "Closed Won" and r["deal_date"] and mstart <= str(r["deal_date"]) <= mend)
		m_com = sum(flt(r["topline"]) for r in opp_rows if r["stage"] in ("Order Committed", "Negotiation", "Proposal") and r["deal_date"] and mstart <= str(r["deal_date"]) <= mend)
		chart_month_data.append((mname, m_won, m_com, mstart, mend))

	max_month_val = max([(w + c) for _, w, c, _s, _e in chart_month_data] or [1.0]) or 1.0
	cur_month_abbr = today.strftime("%b")

	chart_months = []
	for mname, mwon, mcom, mstart, mend in chart_month_data:
		total_m = mwon + mcom
		total_height = min(140.0, (total_m / max_month_val) * 140.0) if max_month_val else 0.0
		wh = (mwon / total_m * total_height) if total_m else 0.0
		ch = total_height - wh
		chart_months.append({
			"name": mname,
			"total": _fmt_inr(total_m),
			"wh": f"{wh:.0f}px",
			"ch": f"{ch:.0f}px",
			"lc": "#2f4de0" if mname == cur_month_abbr else "#5b6378",
			"lw": "700" if mname == cur_month_abbr else "400",
			"start": mstart,
			"end": mend,
			"won": _fmt_inr(mwon),
			"com": _fmt_inr(mcom),
		})

	# 13. Real Opportunity Aging
	max_aging_amt = max([b["amt"] for b in aging_buckets.values()] or [1.0]) or 1.0
	aging = []
	colors_map = {
		"0 – 30 days": ("#0f7a4a", "#22b573"),
		"31 – 60 days": ("#9a6400", "#f0b429"),
		"61 – 90 days": ("#b4560f", "#ef8a3c"),
		"Over 90 days": ("#c43d34", "#e6584f"),
	}
	for k, b in aging_buckets.items():
		cl = colors_map.get(k, ("#5b6378", "#3b7ef8"))
		aging.append({
			"label": k,
			"value": _fmt_inr(b["amt"]),
			"qty": f"{b['cnt']} opps",
			"w": f"{max(20, round(b['amt'] / max_aging_amt * 100))}%",
			"color": cl[0],
			"bar": cl[1],
		})
	past_30_cnt = aging_buckets["31 – 60 days"]["cnt"] + aging_buckets["61 – 90 days"]["cnt"] + aging_buckets["Over 90 days"]["cnt"]
	past_30_amt = aging_buckets["31 – 60 days"]["amt"] + aging_buckets["61 – 90 days"]["amt"] + aging_buckets["Over 90 days"]["amt"]
	aging_note = f"{past_30_cnt} open opportunities ({_fmt_inr(past_30_amt)}) are past the 30-day deal clock."

	# 14. Top Committed Deals (Filtered strictly by Period / Time)
	deal_cond, deal_params = _committed_deals_where(match_users, start_date, end_date, brands, forecast=forecast)

	deals = []
	deal_ids = []
	if not pinfo["past"]:
		# Amount = only the item lines that match the Forecast / Brand filters (same as every
		# other card); an opportunity without item lines (Forecast = All only) keeps its own amount.
		line_cond = "fi.parent = o.name"
		if "cd_forecast" in deal_params:
			line_cond += " AND fi.forecast = %(cd_forecast)s"
		if "cd_brands" in deal_params:
			line_cond += " AND fi.brand IN %(cd_brands)s"
		# Query deals strictly expected/closing within the active period window
		deals_period = frappe.db.sql(f"""
			SELECT
				o.name as id,
				o.customer_name as cust,
				COALESCE((SELECT fi.brand FROM `tabOpportunity Item` fi WHERE {line_cond} AND fi.brand IS NOT NULL AND fi.brand != '' ORDER BY fi.amount DESC LIMIT 1), 'Others') as brand,
				o.sales_stage as stage,
				CASE
					WHEN EXISTS (SELECT 1 FROM `tabOpportunity Item` ei WHERE ei.parent = o.name)
						THEN IFNULL((SELECT SUM(fi.amount) FROM `tabOpportunity Item` fi WHERE {line_cond}), 0)
					ELSE IFNULL(o.opportunity_amount, 0)
				END as amt,
				o.expected_closing as date,
				COALESCE(u.full_name, o.custom_sales_person, o.sales_person, o.opportunity_owner, o.owner) as owner
			FROM `tabOpportunity` o
			LEFT JOIN `tabUser` u ON u.name = COALESCE(NULLIF(o.opportunity_owner, ''), o.owner)
			WHERE {deal_cond}
			ORDER BY amt DESC
		""", deal_params, as_dict=True)

		# Card shows the top 6; "View all in Opp List" re-runs the same filters there
		deal_ids = [d.id for d in deals_period]
		for d in deals_period[:6]:
			d_date = str(d.date) if d.date else "Open"
			if d.date:
				try:
					d_date = getdate(d.date).strftime("%d %b")
				except Exception:
					d_date = str(d.date)
			deals.append({
				"id": d.id,
				"cust": d.cust or "Customer",
				"brand": d.brand or "Others",
				"stage": d.stage or "Open",
				"amt": _fmt_inr(d.amt),
				"date": d_date,
				"owner": d.owner or "Owner",
			})

	deals_sub = f"Expected close {pinfo['sub']}  ·  {len(deal_ids)} deals" if not pinfo["past"] else "Period closed  ·  0 open deals"

	# 15. Real Lost Reasons (Filtered strictly by Period / Time)
	lost_brand_cond = ""
	lost_params = {
		"users": match_users,
		"start_date": start_date,
		"end_date": end_date,
	}
	if brands:
		lost_brand_cond = "AND oi.brand IN %(brands)s"
		lost_params["brands"] = tuple(brands)
	if forecast:
		lost_brand_cond += " AND oi.forecast = %(forecast)s"
		lost_params["forecast"] = forecast

	# Query lost reasons strictly falling into the active period window
	lost_period_rows = frappe.db.sql(f"""
		SELECT
			COALESCE(NULLIF(oi.opp_lost_reason, ''), NULLIF(o.opp_lost_reason, ''), 'Price issue') as reason,
			count(DISTINCT o.name) as cnt,
			sum(IFNULL(oi.amount, IFNULL(o.opportunity_amount, 0))) as amt
		FROM `tabOpportunity Item` oi
		JOIN `tabOpportunity` o ON o.name = oi.parent
		WHERE (oi.sales_stage = 'Closed Lost' OR o.sales_stage = 'Closed Lost')
			AND (
				o.custom_sales_person IN %(users)s
				OR o.sales_person IN %(users)s
				OR o.opportunity_owner IN %(users)s
				OR o.owner IN %(users)s
			)
			AND COALESCE(oi.custom_closure_date, oi.expected_date, o.transaction_date, o.expected_closing, DATE(o.creation)) BETWEEN %(start_date)s AND %(end_date)s
			{lost_brand_cond}
		GROUP BY reason
		ORDER BY amt DESC
		LIMIT 6
	""", lost_params, as_dict=True)

	lost = []
	if lost_period_rows:
		max_lost = max([flt(l.amt) for l in lost_period_rows] or [1.0]) or 1.0
		for l in lost_period_rows:
			lost.append({
				"reason": l.reason[:28],
				"value": _fmt_inr(l.amt),
				"qty": f"{l.cnt} opps",
				"w": f"{max(25, round(flt(l.amt) / max_lost * 100))}%",
			})

	lost_sub = f"Closed Lost + Dead  ·  {lost_cnt + dead_cnt} opps  ·  {_fmt_inr(topline_lost + topline_dead)}"

	# 17. Activity cards: real counts, each from the same backend as the page its click opens
	activity = _activity_cards(opp_rows, start_date, end_date, today, active_people,
		scoped=bool(scope in ("my", "team") or sps))

	return {
		"status": "success",
		"forecast": forecast or "All",
		"scope": scope,
		"scope_label": scope_label,
		"period": period,
		"active_people": active_people,
		"all_people": all_people,
		"all_brands": all_brands_list,
		"people": people_table,
		"funnel": funnel,
		"funnelSub": funnel_sub,
		"outcomes": outcomes,
		"brands": brands_list,
		"brandSub": brand_sub,
		"months": chart_months,
		"monthlyTargetText": f"Monthly target {_fmt_inr(total_monthly_topline_target)}",
		"aging": aging,
		"agingNote": aging_note,
		"deals": deals,
		"deal_count": len(deal_ids),
		"dealsSub": deals_sub,
		"noDeals": len(deals) == 0,
		"lost": lost,
		"lostSub": lost_sub,
		"period_labels": pinfo.get("period_labels", {}),
		"perf": perf,
		"item_groups": item_groups_list,
		"period_start": str(start_date),
		"period_end": str(end_date),
		"today": str(today),
		"daily": {k: [round(v[0], 2), round(v[1], 2)] for k, v in daily.items()},
		"activity": activity,
		"allowed_scopes": user_access["allowed_scopes"],
		"user_teams": user_access["user_teams"],
	}
