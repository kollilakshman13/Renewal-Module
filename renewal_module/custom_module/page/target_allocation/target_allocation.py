# Copyright (c) 2026, 64 Network Security Pvt. Ltd.
# Sales Targets page — server APIs
# Call as: renewal_module.custom_module.page.sales_targets.sales_targets.<method>

import frappe
from frappe import _
from frappe.utils import flt, getdate

MONTHS = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"]
# seasonal default when a target has no Monthly Distribution: Q1 22%, Q2 24%, Q3 25%, Q4 29%
DEFAULT_WEIGHTS = [q / 3 for q in (0.22, 0.24, 0.25, 0.29) for _ in range(3)]


# ------------------------------------------------------------------ helpers
def _fy(fiscal_year):
	fy = frappe.db.get_value("Fiscal Year", fiscal_year, ["name", "year_start_date", "year_end_date"], as_dict=True)
	if not fy:
		frappe.throw(_("Fiscal Year {0} not found").format(fiscal_year))
	return fy


def _month_index(fy_start, date):
	"""0 = first month of the FY (Apr), 11 = last (Mar)."""
	s, d = getdate(fy_start), getdate(date)
	return (d.year - s.year) * 12 + (d.month - s.month)


def _distributions(names):
	"""{distribution: [12 weights in FY month order]} from ERPNext Monthly Distribution."""
	out = {}
	if not names:
		return out
	rows = frappe.get_all(
		"Monthly Distribution Percentage",
		filters={"parent": ("in", list(names)), "parenttype": "Monthly Distribution"},
		fields=["parent", "month", "percentage_allocation"],
	)
	full = ["April", "May", "June", "July", "August", "September", "October", "November", "December", "January", "February", "March"]
	for r in rows:
		w = out.setdefault(r.parent, [0] * 12)
		if r.month in full:
			w[full.index(r.month)] = flt(r.percentage_allocation) / 100
	return out


def _company():
	return frappe.defaults.get_user_default("Company") or frappe.db.get_single_value("Global Defaults", "default_company")


def _children(child_doctype, parent_doctype, parents, fields):
	if not parents:
		return {}
	rows = frappe.get_all(
		child_doctype,
		filters={"parent": ("in", parents), "parenttype": parent_doctype},
		fields=["parent"] + fields,
		order_by="idx asc",
	)
	out = {}
	for r in rows:
		out.setdefault(r.parent, []).append(r)
	return out


# ------------------------------------------------------------------ 4a: all target data for one FY
@frappe.whitelist()
def get_target_data(fiscal_year):
	"""Everything the tree, list, detail and summary views need (except achieved / last year,
	which come from get_achieved and get_basis)."""
	frappe.has_permission("Sales Target", "read", throw=True)
	fy = _fy(fiscal_year)

	# --- Sales Person tree (reports-to) + designation from Employee
	sp = frappe.get_all(
		"Sales Person",
		fields=["name", "sales_person_name", "parent_sales_person", "is_group", "enabled", "employee", "lft"],
		order_by="lft asc",
	)
	emp_ids = [s.employee for s in sp if s.employee]
	desig = dict(frappe.get_all("Employee", filters={"name": ("in", emp_ids)}, fields=["name", "designation"], as_list=True)) if emp_ids else {}
	for s in sp:
		s["designation"] = desig.get(s.employee) or ""

	# --- Territory tree (company → zones → states → territories)
	territories = frappe.get_all(
		"Territory", fields=["name", "territory_name", "parent_territory", "is_group", "lft"], order_by="lft asc"
	)

	# --- Sales Targets (drafts + active), all versions
	targets = frappe.get_all(
		"Sales Target",
		filters={"fiscal_year": fiscal_year, "docstatus": ("<", 2)},
		fields=[
			"name", "sales_person", "employee", "designation", "reports_to", "territory", "version",
			"effective_from", "previous_target", "status", "docstatus", "is_new_joiner", "reason",
			"topline_target", "bottomline_target", "margin_percent", "target_distribution", "owner", "modified",
		],
		order_by="sales_person asc, version asc",
	)
	names = [t.name for t in targets]
	brand_rows = _children("Sales Target Brand", "Sales Target", names, ["category", "brand", "topline", "bottomline"])
	act_rows = _children("Sales Target Activity", "Sales Target", names, ["activity_type", "monthly_target"])
	dist = _distributions({t.target_distribution for t in targets if t.target_distribution})

	people = {}
	for t in targets:
		p = people.setdefault(t.sales_person, {"sales_person": t.sales_person, "versions": []})
		p.update(
			employee=t.employee, designation=t.designation, reports_to=t.reports_to, territory=t.territory,
			activities={a.activity_type: a.monthly_target for a in act_rows.get(t.name, [])},
		)
		p["versions"].append(
			{
				"name": t.name,
				"v": t.version,
				"from": _month_index(fy.year_start_date, t.effective_from),
				"status": t.status,
				"draft": t.docstatus == 0,
				"is_new_joiner": t.is_new_joiner,
				"reason": t.reason,
				"by": t.owner,
				"on": t.modified,
				"weights": dist.get(t.target_distribution) or DEFAULT_WEIGHTS,
				# brand key "_all" = overall target not split by brand yet
				"top": {(r.brand or "_all"): flt(r.topline) for r in brand_rows.get(t.name, [])},
				"bot": {(r.brand or "_all"): flt(r.bottomline) for r in brand_rows.get(t.name, [])},
				"category": {(r.brand or "_all"): r.category for r in brand_rows.get(t.name, [])},
			}
		)

	# --- top-down node targets (company / territory / team) + category → brand split
	nodes = frappe.get_all(
		"Sales Target Node",
		filters={"fiscal_year": fiscal_year},
		fields=["name", "node_type", "node_name", "parent_node", "topline", "bottomline", "split_topline", "not_split_topline", "modified"],
	)
	splits = _children("Sales Target Node Split", "Sales Target Node", [n.name for n in nodes], ["category", "brand", "topline", "bottomline"])
	for n in nodes:
		n["splits"] = splits.get(n.name, [])

	brands = frappe.get_all("Brand", fields=["name"], order_by="name asc", pluck="name")

	# category of each brand = the Item Group most of its items belong to (used for the category → brand split)
	brand_category = {}
	for r in frappe.db.sql(
		"""SELECT brand, item_group, COUNT(*) AS n FROM `tabItem`
		WHERE IFNULL(brand, '') != '' GROUP BY brand, item_group ORDER BY n DESC""",
		as_dict=True,
	):
		brand_category.setdefault(r.brand, r.item_group)

	return {
		"company": _company(),
		"brand_category": brand_category,
		"fy": {"name": fy.name, "start": fy.year_start_date, "end": fy.year_end_date, "months": MONTHS},
		"sales_persons": sp,
		"territories": territories,
		"people": list(people.values()),
		"nodes": nodes,
		"brands": brands,
	}


# ------------------------------------------------------------------ 4b: achieved (topline & bottom line)
# Source settings — change here if achieved should come from another document.
ACHIEVED_DOCTYPE = "Sales Invoice"        # header doctype (submitted only; returns count as negative)
ACHIEVED_ITEM_DOCTYPE = "Sales Invoice Item"
ACHIEVED_DATE_FIELD = "posting_date"
# bottom line = net amount - cost; cost = incoming_rate x stock_qty (same as ERPNext Gross Profit report)


@frappe.whitelist()
def get_achieved(fiscal_year):
	"""Achieved topline & bottom line per sales person, brand and FY month.
	Returns {"months_done": n, "current_month": i, "data": {sales_person: {brand: [[top, bot] x 12]}}}
	brand "_none" = items without a brand."""
	frappe.has_permission("Sales Target", "read", throw=True)
	fy = _fy(fiscal_year)

	rows = frappe.db.sql(
		f"""
		SELECT
			st.sales_person,
			COALESCE(NULLIF(it.brand, ''), '_none') AS brand,
			YEAR(h.{ACHIEVED_DATE_FIELD}) AS y,
			MONTH(h.{ACHIEVED_DATE_FIELD}) AS m,
			SUM(it.base_net_amount * st.allocated_percentage / 100) AS top,
			SUM((it.base_net_amount - IFNULL(it.incoming_rate, 0) * it.stock_qty) * st.allocated_percentage / 100) AS bot
		FROM `tab{ACHIEVED_DOCTYPE}` h
		JOIN `tab{ACHIEVED_ITEM_DOCTYPE}` it ON it.parent = h.name
		JOIN `tabSales Team` st ON st.parent = h.name AND st.parenttype = %(dt)s
		WHERE h.docstatus = 1
			AND h.{ACHIEVED_DATE_FIELD} BETWEEN %(start)s AND %(end)s
		GROUP BY st.sales_person, brand, y, m
		""",
		{"dt": ACHIEVED_DOCTYPE, "start": fy.year_start_date, "end": fy.year_end_date},
		as_dict=True,
	)

	data = {}
	start = getdate(fy.year_start_date)
	for r in rows:
		i = (r.y - start.year) * 12 + (r.m - start.month)
		if not 0 <= i < 12:
			continue
		cell = data.setdefault(r.sales_person, {}).setdefault(r.brand, [[0, 0] for _ in range(12)])[i]
		cell[0] += flt(r.top, 2)
		cell[1] += flt(r.bot, 2)

	# months fully finished in this FY (for "YTD") and the month in progress
	today = getdate()
	cur = _month_index(fy.year_start_date, today)
	return {
		"months_done": max(0, min(cur, 12)),
		"current_month": cur if 0 <= cur < 12 else None,
		"data": data,
	}


# ------------------------------------------------------------------ 4c: last year, renewals, suggested target
RENEWAL_DOCTYPE = "Renewal List"
RENEWAL_OWNER_FIELD = "renewal_owner"     # User, Employee or Sales Person — detected from the field's Link
RENEWAL_DATE_FIELD = "end_date"           # renewal falls due on this date
RENEWAL_AMOUNT_FIELD = "total_amount"
RENEWAL_LOST = ("Lost",)                  # never counted
RENEWAL_DONE = ("Renewed", "Cofed")       # last year's renewals that actually came back


def _previous_fy(fy):
	from frappe.utils import add_days
	return frappe.db.get_value("Fiscal Year", {"year_end_date": add_days(fy.year_start_date, -1)}, "name")


def _owner_to_sales_person():
	"""Map renewal_owner values to Sales Person names (works for User, Employee or Sales Person links)."""
	link = frappe.get_meta(RENEWAL_DOCTYPE).get_field(RENEWAL_OWNER_FIELD)
	target = link.options if link else "User"
	sp = frappe.get_all("Sales Person", filters={"enabled": 1, "is_group": 0}, fields=["name", "employee"])
	if target == "Sales Person":
		return {s.name: s.name for s in sp}
	if target == "Employee":
		return {s.employee: s.name for s in sp if s.employee}
	users = dict(frappe.get_all("Employee", filters={"user_id": ("is", "set")}, fields=["name", "user_id"], as_list=True))
	return {users[s.employee]: s.name for s in sp if s.employee in users}


def _renewal_item_table():
	"""Find the child table of Renewal List that holds item_code (one item per renewal) — for the brand."""
	for df in frappe.get_meta(RENEWAL_DOCTYPE).get_table_fields():
		if frappe.get_meta(df.options).has_field("item_code"):
			return df.options
	return None


def _renewals(start, end):
	"""{sales_person: {brand: {"due": amount, "done": amount}}} for renewals falling due between start and end."""
	child = _renewal_item_table()
	brand_sql = "COALESCE(NULLIF(i.brand, ''), '_none')" if child else "'_none'"
	join_sql = (
		f"LEFT JOIN `tab{child}` c ON c.parent = r.name AND c.parenttype = %(dt)s LEFT JOIN `tabItem` i ON i.name = c.item_code"
		if child else ""
	)
	rows = frappe.db.sql(
		f"""
		SELECT r.{RENEWAL_OWNER_FIELD} AS owner, {brand_sql} AS brand, r.status,
			SUM(r.{RENEWAL_AMOUNT_FIELD}) AS amount
		FROM `tab{RENEWAL_DOCTYPE}` r {join_sql}
		WHERE r.docstatus < 2
			AND r.{RENEWAL_DATE_FIELD} BETWEEN %(start)s AND %(end)s
			AND IFNULL(r.status, '') NOT IN %(lost)s
		GROUP BY owner, brand, r.status
		""",
		{"dt": RENEWAL_DOCTYPE, "start": start, "end": end, "lost": RENEWAL_LOST},
		as_dict=True,
	)
	to_sp, out = _owner_to_sales_person(), {}
	for r in rows:
		sp = to_sp.get(r.owner)
		if not sp:
			continue
		cell = out.setdefault(sp, {}).setdefault(r.brand, {"due": 0, "done": 0})
		cell["due"] += flt(r.amount)
		if r.status in RENEWAL_DONE:
			cell["done"] += flt(r.amount)
	return out


def suggest(ly, ly_b, ly_ren, ren, growth=15, renewal_rate=90):
	"""Suggested target — never below last year.
	topline = LY x (1 + growth) + extra renewals (this year's renewals x renewal rate, above what renewed last year)
	bottom line = LY bottom line x (1 + growth) + extra renewals x LY margin"""
	g, rr = max(flt(growth), 0) / 100, flt(renewal_rate) / 100
	extra = max(0, flt(ren) * rr - flt(ly_ren))
	margin = flt(ly_b) / flt(ly) if flt(ly) else 0
	top = flt(ly) * (1 + g) + extra
	bot = flt(ly_b) * (1 + g) + extra * margin
	return flt(max(top, ly), 2), flt(max(bot, ly_b), 2)


@frappe.whitelist()
def get_basis(fiscal_year, growth=15, renewal_rate=90):
	"""Per sales person and brand: last-year topline & bottom line, last year's renewals that came back,
	this year's renewals due, and the suggested target. Brand "_none" = no brand on the item.
	People with no history get a suggestion only from renewals; the page adds the team-average base for them."""
	frappe.has_permission("Sales Target", "read", throw=True)
	fy = _fy(fiscal_year)
	prev = _previous_fy(fy)
	ly_ach = get_achieved(prev)["data"] if prev else {}
	ren_now = _renewals(fy.year_start_date, fy.year_end_date)
	ren_ly = {}
	if prev:
		p = _fy(prev)
		ren_ly = _renewals(p.year_start_date, p.year_end_date)

	out = {}
	for sp in set(ly_ach) | set(ren_now) | set(ren_ly):
		brands = set(ly_ach.get(sp, {})) | set(ren_now.get(sp, {})) | set(ren_ly.get(sp, {}))
		for b in brands:
			months = ly_ach.get(sp, {}).get(b) or []
			ly = sum(m[0] for m in months)
			ly_b = sum(m[1] for m in months)
			ly_ren = ren_ly.get(sp, {}).get(b, {}).get("done", 0)
			ren = ren_now.get(sp, {}).get(b, {}).get("due", 0)
			s_top, s_bot = suggest(ly, ly_b, ly_ren, ren, growth, renewal_rate)
			out.setdefault(sp, {})[b] = {
				"ly": flt(ly, 2), "ly_bot": flt(ly_b, 2), "ly_renewed": flt(ly_ren, 2), "renewals": flt(ren, 2),
				"sug_top": s_top, "sug_bot": s_bot,
			}
	return {"previous_fy": prev, "growth": flt(growth), "renewal_rate": flt(renewal_rate), "data": out}


# ------------------------------------------------------------------ 4d: save APIs used by the page forms
# All amounts from the page arrive in ₹ Lakhs and are stored in rupees.
from frappe.utils import add_months, cint

LAKH = 100000
ACT_TYPES = ["Calls", "Meetings", "Site visits", "Demos / POCs", "New opportunities", "Quotes sent"]


def _can_write():
	frappe.has_permission("Sales Target", "write", throw=True)


def _root(doctype):
	return frappe.get_all(doctype, order_by="lft asc", limit=1, pluck="name")[0]


def _brand_category(brand):
	if not brand:
		return None
	return frappe.db.sql(
		"""SELECT item_group FROM `tabItem` WHERE brand = %s GROUP BY item_group ORDER BY COUNT(*) DESC LIMIT 1""",
		brand,
	)[0][0] if frappe.db.exists("Item", {"brand": brand}) else None


def _active(sales_person, fiscal_year):
	return frappe.get_all(
		"Sales Target",
		filters={"sales_person": sales_person, "fiscal_year": fiscal_year, "docstatus": 1},
		fields=["name", "version", "effective_from", "territory", "is_new_joiner"],
		order_by="version desc",
	)


def _delete_drafts(sales_person, fiscal_year):
	for name in frappe.get_all(
		"Sales Target", filters={"sales_person": sales_person, "fiscal_year": fiscal_year, "docstatus": 0}, pluck="name"
	):
		frappe.delete_doc("Sales Target", name)


@frappe.whitelist()
def save_person_target(fiscal_year, sales_person, rows, from_month=0, reason=None, territory=None,
		activities=None, activity_people=None, is_new_joiner=0):
	"""Give (or change) a person's target.
	rows: [{"brand": "Fortinet" | "" (= not split by brand), "top": lakhs, "bot": lakhs}]
	from_month: 0 = Apr ... 11 = Mar.
	- No target yet            → v1 from that month (new joiner) or the whole year.
	- from_month after the version in force → new version (revision) from that month; reason required.
	- from_month on/before it  → correction: the version in force is cancelled and replaced (same start month)."""
	_can_write()
	rows = frappe.parse_json(rows) or []
	activities = frappe.parse_json(activities) if activities else None
	fy = _fy(fiscal_year)
	eff = add_months(fy.year_start_date, cint(from_month))

	_delete_drafts(sales_person, fiscal_year)
	active = _active(sales_person, fiscal_year)
	latest = active[0] if active else None
	prev_acts = None
	if latest:
		prev_acts = frappe.get_all("Sales Target Activity", filters={"parent": latest.name, "parenttype": "Sales Target"},
			fields=["activity_type", "monthly_target"])
		if getdate(eff) <= getdate(latest.effective_from):
			eff = latest.effective_from
			reason = reason or _("Correction")
			frappe.get_doc("Sales Target", latest.name).cancel()

	doc = frappe.new_doc("Sales Target")
	doc.update({
		"sales_person": sales_person,
		"fiscal_year": fiscal_year,
		"territory": territory or (latest and latest.territory)
			or frappe.db.get_value("Sales Target", {"sales_person": sales_person}, "territory") or _root("Territory"),
		"effective_from": eff,
		"reason": reason,
		"is_new_joiner": cint(is_new_joiner) or (latest.is_new_joiner if latest else 0),
	})
	for r in rows:
		if flt(r.get("top")) <= 0:
			continue
		brand = r.get("brand") or None
		doc.append("brands", {
			"brand": brand,
			"category": _brand_category(brand),
			"topline": flt(r.get("top")) * LAKH,
			"bottomline": flt(r.get("bot")) * LAKH,
		})
	if not doc.brands:
		frappe.throw(_("Add at least one topline amount"))

	acts = activities if activities is not None else {a.activity_type: a.monthly_target for a in (prev_acts or [])}
	for act, n in (acts or {}).items():
		if act in ACT_TYPES and cint(n) > 0:
			doc.append("monthly_activity_targets", {"activity_type": act, "monthly_target": cint(n)})

	doc.insert()
	doc.submit()

	# "apply the same activity targets to everyone with this designation"
	for sp in frappe.parse_json(activity_people) or []:
		if sp != sales_person:
			_set_activities(sp, fiscal_year, acts or {})
	return {"name": doc.name, "version": doc.version}


def _set_activities(sales_person, fiscal_year, acts):
	active = _active(sales_person, fiscal_year)
	if not active:
		return
	doc = frappe.get_doc("Sales Target", active[0].name)
	doc.set("monthly_activity_targets", [])
	for act, n in acts.items():
		if act in ACT_TYPES and cint(n) > 0:
			doc.append("monthly_activity_targets", {"activity_type": act, "monthly_target": cint(n)})
	doc.save()


@frappe.whitelist()
def set_activity(fiscal_year, sales_person, activity_type, monthly_target):
	"""Change one monthly activity target on the target in force (no new version needed)."""
	_can_write()
	active = _active(sales_person, fiscal_year)
	if not active:
		frappe.throw(_("Give {0} a topline target first").format(sales_person))
	doc = frappe.get_doc("Sales Target", active[0].name)
	row = next((r for r in doc.monthly_activity_targets if r.activity_type == activity_type), None)
	if cint(monthly_target) <= 0:
		if row:
			doc.remove(row)
	elif row:
		row.monthly_target = cint(monthly_target)
	else:
		doc.append("monthly_activity_targets", {"activity_type": activity_type, "monthly_target": cint(monthly_target)})
	doc.save()
	return doc.name


@frappe.whitelist()
def give_target(name):
	"""Submit a draft Sales Target (made in the Desk form) — the target is given."""
	_can_write()
	doc = frappe.get_doc("Sales Target", name)
	if doc.docstatus == 0:
		doc.submit()
	return doc.name


# ---------- top-down node targets
def _node(fiscal_year, node_type, ref):
	field = {"Company": "company", "Territory": "territory", "Team": "team"}[node_type]
	return frappe.db.get_value("Sales Target Node", {"fiscal_year": fiscal_year, "node_type": node_type, field: ref})


def _upsert_node(fiscal_year, node_type, ref, top, bot):
	name = _node(fiscal_year, node_type, ref)
	if flt(top) <= 0:
		if name:
			frappe.delete_doc("Sales Target Node", name)
		return None
	doc = frappe.get_doc("Sales Target Node", name) if name else frappe.new_doc("Sales Target Node")
	field = {"Company": "company", "Territory": "territory", "Team": "team"}[node_type]
	doc.update({"fiscal_year": fiscal_year, "node_type": node_type, field: ref,
		"topline": flt(top) * LAKH, "bottomline": min(flt(bot), flt(top)) * LAKH})
	doc.save()
	return doc


@frappe.whitelist()
def save_nodes(fiscal_year, nodes):
	"""nodes: [{"node_type": "Company" | "Territory" | "Team", "ref": name (empty for Company), "top": lakhs, "bot": lakhs}]"""
	_can_write()
	for n in frappe.parse_json(nodes) or []:
		ref = n.get("ref") or (_company() if n["node_type"] == "Company" else None)
		_upsert_node(fiscal_year, n["node_type"], ref, n.get("top"), n.get("bot"))
	return "ok"


@frappe.whitelist()
def save_splits(fiscal_year, nodes):
	"""Brand split view. nodes: [{"node_type", "ref", "cats": {category: {top, bot}}, "brands": {brand: {top, bot}}}]
	Replaces that node's split rows."""
	_can_write()
	root_group = _root("Item Group")
	for n in frappe.parse_json(nodes) or []:
		ref = n.get("ref") or (_company() if n["node_type"] == "Company" else None)
		name = _node(fiscal_year, n["node_type"], ref)
		if not name:
			frappe.throw(_("Set the overall target for {0} first").format(ref))
		doc = frappe.get_doc("Sales Target Node", name)
		doc.set("splits", [])
		for cat, v in (n.get("cats") or {}).items():
			if flt(v.get("top")) > 0:
				doc.append("splits", {"category": cat, "topline": flt(v["top"]) * LAKH,
					"bottomline": min(flt(v.get("bot")), flt(v["top"])) * LAKH})
		for brand, v in (n.get("brands") or {}).items():
			if flt(v.get("top")) > 0:
				doc.append("splits", {"category": v.get("category") or _brand_category(brand) or root_group, "brand": brand,
					"topline": flt(v["top"]) * LAKH, "bottomline": min(flt(v.get("bot")), flt(v["top"])) * LAKH})
		doc.save()
	return "ok"


@frappe.whitelist()
def save_company_target(fiscal_year, brands, teams):
	"""Company target drawer.
	brands: {brand: {"top": lakhs, "bot": lakhs}} → Company node + its brand split.
	teams: {team_sales_person: {brand | "_all": topline lakhs}} → Team nodes + their brand split."""
	_can_write()
	brands, teams = frappe.parse_json(brands) or {}, frappe.parse_json(teams) or {}
	root_group = _root("Item Group")
	company = _company()

	top = sum(flt(v.get("top")) for v in brands.values())
	bot = sum(flt(v.get("bot")) for v in brands.values())
	doc = _upsert_node(fiscal_year, "Company", company, top, bot)
	if doc:
		keep = [r for r in doc.splits if not r.brand]
		doc.set("splits", keep)
		for b, v in brands.items():
			if flt(v.get("top")) > 0:
				doc.append("splits", {"category": _brand_category(b) or root_group, "brand": b,
					"topline": flt(v["top"]) * LAKH, "bottomline": min(flt(v.get("bot")), flt(v["top"])) * LAKH})
		doc.save()

	for team, by_brand in teams.items():
		t_top = sum(flt(v) for v in by_brand.values())
		tdoc = _upsert_node(fiscal_year, "Team", team, t_top, 0)
		if tdoc:
			tdoc.set("splits", [])
			for b, v in by_brand.items():
				if b != "_all" and flt(v) > 0:
					tdoc.append("splits", {"category": _brand_category(b) or root_group, "brand": b, "topline": flt(v) * LAKH})
			tdoc.save()
	return "ok"


@frappe.whitelist()
def copy_previous_fy(fiscal_year, growth=10, mode="empty", with_activity=1):
	"""Copy last FY's targets (the version in force at year end) into this FY as v1, + growth %.
	mode "empty" = only people with no target this FY; "all" = replace everyone's targets."""
	_can_write()
	fy = _fy(fiscal_year)
	prev = _previous_fy(fy)
	if not prev:
		frappe.throw(_("No previous fiscal year found before {0}").format(fiscal_year))
	f = 1 + flt(growth) / 100
	copied = 0
	for sp in frappe.get_all("Sales Target", filters={"fiscal_year": prev, "docstatus": 1}, pluck="sales_person", distinct=True):
		src = _active(sp, prev)[0]
		has_now = _active(sp, fiscal_year)
		if has_now and mode != "all":
			continue
		for t in has_now:
			frappe.get_doc("Sales Target", t.name).cancel()
		_delete_drafts(sp, fiscal_year)
		s = frappe.get_doc("Sales Target", src.name)
		doc = frappe.new_doc("Sales Target")
		doc.update({"sales_person": sp, "fiscal_year": fiscal_year, "territory": s.territory,
			"effective_from": fy.year_start_date, "target_distribution": s.target_distribution,
			"reason": _("Copied from {0} +{1}%").format(prev, flt(growth))})
		for r in s.brands:
			doc.append("brands", {"category": r.category, "brand": r.brand,
				"topline": flt(r.topline) * f, "bottomline": flt(r.bottomline) * f})
		if cint(with_activity):
			for a in s.monthly_activity_targets:
				doc.append("monthly_activity_targets", {"activity_type": a.activity_type, "monthly_target": a.monthly_target})
		doc.insert()
		doc.submit()
		copied += 1
	return {"copied": copied, "previous_fy": prev}


@frappe.whitelist()
def get_copy_preview(fiscal_year):
	"""People and topline (lakhs) that Copy last FY would copy."""
	frappe.has_permission("Sales Target", "read", throw=True)
	fy = _fy(fiscal_year)
	prev = _previous_fy(fy)
	out = []
	if prev:
		for sp in frappe.get_all("Sales Target", filters={"fiscal_year": prev, "docstatus": 1}, pluck="sales_person", distinct=True):
			src = _active(sp, prev)[0]
			top = frappe.db.get_value("Sales Target", src.name, "topline_target")
			out.append({"sales_person": sp, "top": flt(top) / LAKH, "has_now": bool(_active(sp, fiscal_year))})
	return {"previous_fy": prev, "people": out}