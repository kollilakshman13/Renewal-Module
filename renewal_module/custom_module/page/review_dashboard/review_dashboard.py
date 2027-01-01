import frappe

from frappe.utils import add_days, add_months, date_diff, nowdate, flt, getdate
from frappe.utils import add_months, nowdate, flt

MANAGER_ROLES = ("Sales Manager", "System Manager")


def _is_manager():
	return bool(set(frappe.get_roles()) & set(MANAGER_ROLES))


# ---------------------------------------------------------------------
# Who may see what: the same rule as Opportunity Dashboard V4.
#   1. the Opportunity permission rule (renewal_module.access), as in the Opportunity list
#   2. the user's scope: Organization for ORG_ROLES, My Team for sales managers.
#      Everyone else sees only their own deals on the review pages.
# Everything on Review Dashboard and Opp Review Report reads its deals through _visible().
# ---------------------------------------------------------------------
def _scope_names():
	"""Sales Person names (and user ids) this user may review; None = everybody."""
	from renewal_module.custom_module.page.opportunity_dashboard_v3.opportunity_dashboard_v3 import _scope

	names = _scope(None if _is_manager() else "my").names
	# a manager always keeps their own deals, also when they are in no team
	return names if names is None else names | _scope("my").names


def _visible(opps=None, since=None):
	"""{opportunity: {"sp": user id, "sp_name": Sales Person}} for the deals this user may see,
	out of `opps` or of those changed since a date. The person is the deal's sales person, as on V4,
	and its owner when no sales person is filled in."""
	from renewal_module.access import pqc_opportunity
	from renewal_module.custom_module.page.opportunity_dashboard_v3.opportunity_dashboard_v3 import _people_names

	if opps is not None and not opps:
		return {}
	# the permission SQL can hold % signs
	conds = [f"({(pqc_opportunity(frappe.session.user) or '1=1').replace('%', '%%')})"]
	if opps is not None:
		conds.append("`tabOpportunity`.name in %(opps)s")
	if since:
		conds.append("`tabOpportunity`.modified >= %(since)s")
	rows = frappe.db.sql(f"""
		select `tabOpportunity`.name, coalesce(nullif(`tabOpportunity`.custom_sales_person, ''), nullif(`tabOpportunity`.sales_person, ''),
			nullif(`tabOpportunity`.opportunity_owner, ''), `tabOpportunity`.owner) person
		from `tabOpportunity` where {" and ".join(conds)}
	""", {"opps": tuple(opps or ()), "since": since}, as_dict=True)

	names, by_user = _scope_names(), _people_names()
	user_of = {sp: user for user, sp in by_user.items()}
	out = {}
	for r in rows:
		name = by_user.get(r.person, r.person)
		if names is None or name in names:
			user = user_of.get(name, r.person)
			out[r.name] = {"sp": user, "sp_name": name if user in by_user else (frappe.utils.get_fullname(user) or name)}
	return out


def _check_visible(opportunity):
	if opportunity not in _visible([opportunity]):
		frappe.throw(frappe._("You are not allowed to review {0}.").format(opportunity), frappe.PermissionError)


@frappe.whitelist()
def get_team():
	"""
	People for the Team strip.
	Managers see the people of their scope with a deal changed in the last 12 months.
	Everyone else sees only themselves.
	"""
	if not _is_manager():
		users = [frappe.session.user]
	else:
		found = _visible(since=add_months(nowdate(), -12)).values()
		users = list({v["sp"] for v in found if v["sp"] not in ("Administrator", "Guest")})

	if not users:
		return {"is_manager": _is_manager(), "people": []}

	info = frappe.get_all(
		"User",
		filters={"name": ["in", users], "enabled": 1},
		fields=["name", "full_name", "user_image"],
	)
	people = sorted(
		[{"user": u.name, "full_name": u.full_name or u.name, "image": u.user_image} for u in info],
		key=lambda p: (p["full_name"] or "").lower(),
	)
	return {"is_manager": _is_manager(), "people": people}


@frappe.whitelist()
def get_filter_options():
	"""Every choice of the filters on Opp Review Report, keyed by the field of a review line.
	Customers are those of the opportunities this user may see; the rest are the site's own lists."""
	visible = _visible()
	customers = set()
	for o in frappe.get_all("Opportunity", fields=["name", "customer_name", "party_name"], limit_page_length=0):
		if o.name in visible:
			customers.add(o.customer_name or o.party_name or o.name)

	def select(field):
		df = frappe.get_meta("Opportunity Item").get_field(field)
		return [v.strip() for v in (df.options or "").split("\n") if v.strip()] if df else []

	def names(doctype, root):
		return [n for n in frappe.get_all(doctype, pluck="name", order_by="name", limit_page_length=0) if n != root]

	return {
		"cust": sorted(customers, key=str.lower),
		"stage": select("sales_stage"),
		"group": names("Item Group", "All Item Groups"),
		"brand": names("Brand", None),
		"terr": names("Territory", "All Territories"),
		"type": select("opportunity_type"),
	}


# ---------------------------------------------------------------------
# Part 2: line-level data for the review board
# ---------------------------------------------------------------------
CLOSED_STAGES = ("Closed Won", "Closed Lost", "Dead")


def _d(v):
	"""Date or datetime -> 'YYYY-MM-DD' (or None)."""
	return str(v)[:10] if v else None


@frappe.whitelist()
def get_review_lines(from_date, to_date, who="all"):
	"""
	Every Opportunity Item line whose expected date, date history or closure
	touches the window [from_date, to_date], with its history in the shape the
	dashboard engine uses:
	    log = [[event, old_date, new_date, reason_category, logged_on], ...]
	    event = "Created" | "Date Change" | "Closed Won" | "Closed Lost" | "Dead"
	"""
	if not _is_manager():
		who = frappe.session.user

	has_row_id = frappe.db.has_column("Opportunity Activity Log", "item_row_id")
	params = {"f": from_date, "t": to_date, "closed": CLOSED_STAGES}

	touch = """(
		(l.event_type = 'Date Change' AND (l.old_date BETWEEN %(f)s AND %(t)s OR l.new_date BETWEEN %(f)s AND %(t)s))
		OR (l.event_type = 'Stage Change' AND l.to_value IN %(closed)s AND DATE(l.changed_on) BETWEEN %(f)s AND %(t)s)
	)"""
	# 1. log rows that touch the window (read separately, so no cross-table compare in SQL)
	row_id_col = "l.item_row_id" if has_row_id else "NULL"
	hits = frappe.db.sql(f"""
		SELECT l.opportunity, l.item_row, {row_id_col} AS item_row_id
		FROM `tabOpportunity Activity Log` l
		WHERE l.scope = 'Item' AND {touch}
	""", params, as_dict=True)
	row_ids = {h.item_row_id for h in hits if h.item_row_id}
	pairs = {(h.opportunity, str(h.item_row)) for h in hits if not h.item_row_id and h.item_row}
	params["rids"] = tuple(row_ids) or ("",)
	params["popps"] = tuple({p[0] for p in pairs}) or ("",)

	# 2. item lines: expected in the window, or named by the log rows above
	lines = frappe.db.sql("""
		SELECT
			oi.name AS row_id, oi.idx, oi.parent AS opp,
			oi.item_code, oi.item_name, oi.brand, oi.item_group,
			oi.sales_stage, oi.qty, oi.rate, oi.amount, oi.spq_rate,
			oi.expected_date, oi.opportunity_type,
			o.customer_name, o.party_name,
			o.sales_stage AS opp_stage, o.creation AS opp_created, o.expected_closing, o.territory
		FROM `tabOpportunity Item` oi
		JOIN `tabOpportunity` o ON o.name = oi.parent
		WHERE oi.parenttype = 'Opportunity'
			AND (oi.expected_date BETWEEN %(f)s AND %(t)s
				OR oi.name IN %(rids)s
				OR oi.parent IN %(popps)s)
		ORDER BY oi.parent, oi.idx
	""", params, as_dict=True)

	# lines picked only through an older log row (row number, no row id) must match that exact row
	f_d, t_d = getdate(from_date), getdate(to_date)
	lines = [
		ln for ln in lines
		if (ln.expected_date and f_d <= getdate(ln.expected_date) <= t_d)
		or ln.row_id in row_ids
		or (ln.opp, str(ln.idx)) in pairs
	]

	# only deals this user may see, and of them the chosen person's
	seen = _visible({ln.opp for ln in lines})
	lines = [ln for ln in lines if ln.opp in seen and who in ("all", seen[ln.opp]["sp"])]
	return {"lines": _with_history(lines, seen)}


@frappe.whitelist()
def get_older_open_lines(before, who="all"):
	"""Lines still open whose expected date is before `before`, in the shape of get_review_lines
	(the older deals under the Date passed tab of Opp Review Report)."""
	if not _is_manager():
		who = frappe.session.user

	lines = frappe.db.sql("""
		SELECT
			oi.name AS row_id, oi.idx, oi.parent AS opp,
			oi.item_code, oi.item_name, oi.brand, oi.item_group,
			oi.sales_stage, oi.qty, oi.rate, oi.amount, oi.spq_rate,
			oi.expected_date, oi.opportunity_type,
			o.customer_name, o.party_name,
			o.sales_stage AS opp_stage, o.creation AS opp_created, o.expected_closing, o.territory
		FROM `tabOpportunity Item` oi
		JOIN `tabOpportunity` o ON o.name = oi.parent
		WHERE oi.parenttype = 'Opportunity' AND oi.expected_date < %(before)s
		ORDER BY oi.parent, oi.idx
	""", {"before": getdate(before)}, as_dict=True)
	lines = [ln for ln in lines if (ln.sales_stage or ln.opp_stage or "").strip() not in CLOSED_STAGES]

	seen = _visible({ln.opp for ln in lines})
	lines = [ln for ln in lines if ln.opp in seen and who in ("all", seen[ln.opp]["sp"])]
	return {"lines": _with_history(lines, seen)}


def _with_history(lines, seen):
	"""Item rows -> review lines with their log. `seen` is _visible() of their opportunities."""
	if not lines:
		return []

	has_row_id = frappe.db.has_column("Opportunity Activity Log", "item_row_id")
	opps = tuple({l.opp for l in lines})
	row_id_col = "l.item_row_id" if has_row_id else "NULL"
	logs = frappe.db.sql(f"""
		SELECT l.opportunity, l.scope, l.event_type, l.item_row, {row_id_col} AS item_row_id,
			l.old_date, l.new_date, l.to_value, l.reason_category, l.reason, l.changed_by, l.changed_on
		FROM `tabOpportunity Activity Log` l
		WHERE l.opportunity IN %(opps)s
			AND l.event_type IN ('Item Added', 'Date Change', 'Stage Change', 'Closed Won', 'Closed Lost', 'Dead')
		ORDER BY l.changed_on, l.creation
	""", {"opps": opps}, as_dict=True)

	by_row, by_idx, opp_close = {}, {}, {}
	for g in logs:
		if g.scope == "Item":
			if g.item_row_id:
				by_row.setdefault(g.item_row_id, []).append(g)
			elif g.item_row:
				by_idx.setdefault((g.opportunity, str(g.item_row)), []).append(g)
		elif g.event_type in CLOSED_STAGES:
			opp_close[(g.opportunity, g.event_type)] = _d(g.changed_on)

	user_names = {}

	def _fn(u):
		if u and u not in user_names:
			user_names[u] = frappe.utils.get_fullname(u) or u
		return user_names.get(u, u or "")

	out = []
	for ln in lines:
		events = by_row.get(ln.row_id) or by_idx.get((ln.opp, str(ln.idx))) or []
		added = next((e for e in events if e.event_type == "Item Added"), None)
		changes = [e for e in events if e.event_type == "Date Change"]
		moves = [e for e in changes if e.old_date]

		first_date = (
			(added and _d(added.new_date))
			or (moves and _d(moves[0].old_date))
			or (changes and _d(changes[0].new_date))
			or _d(ln.expected_date)
			or _d(ln.expected_closing)
		)
		if not first_date:
			continue
		first_on = (added and _d(added.changed_on)) or _d(ln.opp_created)
		log = [["Created", None, first_date, "", first_on]]
		last_on = first_on
		for e in moves:
			on = _d(e.changed_on)
			log.append(["Date Change", _d(e.old_date), _d(e.new_date), e.reason_category or "", on, e.reason or "", _fn(e.changed_by)])
			last_on = max(last_on, on)

		stage = (ln.sales_stage or ln.opp_stage or "").strip()
		if stage in CLOSED_STAGES:
			hit = [e for e in events if e.event_type == "Stage Change" and (e.to_value or "").strip() == stage]
			close_on = (hit and _d(hit[-1].changed_on)) or opp_close.get((ln.opp, stage)) or _d(ln.expected_date) or first_date
			close_on = min(max(close_on, last_on), nowdate())
			log.append([stage, None, close_on, "", close_on])

		profit = None
		if ln.spq_rate:
			profit = flt(ln.qty) * (flt(ln.rate) - flt(ln.spq_rate))

		out.append({
			"key": ln.row_id,
			"opp": ln.opp,
			"row": ln.idx,
			"cust": ln.customer_name or ln.party_name or ln.opp,
			"sp": seen[ln.opp]["sp"],
			"sp_name": seen[ln.opp]["sp_name"],
			"item": ln.item_name or ln.item_code,
			"brand": ln.brand or "",
			"group": ln.item_group or "",
			"terr": ln.territory or "",
			"stage": stage,
			"type": ln.opportunity_type or "",
			"amt": flt(ln.amount),
			"profit": profit,
			"log": log,
		})

	return out


# ---------------------------------------------------------------------
# Opp Insights click-through: the same rules as opdE in review_dashboard.js.
# Keep the two in step.
# ---------------------------------------------------------------------
REVIEW_STAGES = ("Initial Analysis", "POC/Demos/Webinar/Session", "Prospecting", "Proposal", "Negotiation", "Order Committed")
REVIEW_OUT = {"Closed Won": "won", "Closed Lost": "lost", "Dead": "dead"}


def _bucket(gran, day):
	"""First day of the week / month / quarter / year (FY from 1 April; W1 ends on the first Sunday)."""
	d = getdate(day)
	fy = getdate(f"{d.year if d.month >= 4 else d.year - 1}-04-01")
	if gran == "year":
		return fy
	if gran == "quarter":
		return d.replace(month=(d.month - 1) // 3 * 3 + 1, day=1)
	if gran == "month":
		return d.replace(day=1)
	return max(fy, getdate(add_days(d, -d.weekday())))


def _state_at(log, day, strict=False):
	exp, closed, seen = None, None, False
	for e in log:
		if e[4] >= day if strict else e[4] > day:
			break
		seen = True
		if e[0] in ("Created", "Date Change"):
			exp = e[2]
		else:
			closed = (e[0], e[4])
	return (exp, closed) if seen else None


def _eval_period(start, end, gran, lines):
	today = nowdate()
	if start > today:
		return []
	ref, rows = min(end, today), []
	for ln in lines:
		before, now = _state_at(ln["log"], start, strict=True), _state_at(ln["log"], ref)
		if not now or (now[1] and now[1][1] < start):
			continue
		committed = bool(before and not before[1] and start <= before[0] <= end)
		exp, closed = now
		if not committed and not (closed[1] <= end if closed else start <= exp <= end):
			continue
		rows.append(frappe._dict(
			ln=ln, committed=committed, first=ln["log"][0][2],
			out=REVIEW_OUT[closed[0]] if closed else ("slip" if exp > end else "open"),
			slips=sum(1 for e in ln["log"] if e[0] == "Date Change" and e[4] <= ref and _bucket(gran, e[2]) > _bucket(gran, e[1])),
		))
	return rows


def get_insight_item_names(dash):
	"""For Opp Insights: the Opportunity Item names behind a clicked number on this page.
	Not whitelisted: opp_insights.get_full_report calls it. `set`, `period`, `who`, `terr`, `first` and `keep`
	come from the click; stages, brands, item_group, opp_types, sps and the dates come from the report's own
	filter controls, which start with what was clicked."""
	p = dash.get("period") or {}
	start, end, kind = str(getdate(p.get("s"))), str(getdate(p.get("e"))), p.get("type")
	# other dates chosen in the report: the same question, asked for those dates
	if not dash.get("no_dates") and dash.get("from") and (dash["from"], dash["to"]) != (start, end):
		start, end, kind = str(getdate(dash["from"])), str(getdate(dash["to"])), "custom"
	if kind not in ("week", "month", "quarter", "year"):
		kind = "week" if date_diff(end, start) <= 55 else "month"

	# same loading window as the page, so the same lines are looked at
	win = dash.get("window") or [start, end]
	lines = get_review_lines(min(str(getdate(win[0])), start), max(str(getdate(win[1])), end), dash.get("who") or "all")["lines"]

	keep = dash.get("keep") or {}
	for field, values in (
		("stage", dash.get("stages")), ("brand", dash.get("brands")), ("group", dash.get("item_group")),
		("type", dash.get("opp_types")), ("terr", dash.get("terr")), ("brand", keep.get("brand")), ("group", keep.get("group")),
	):
		if values:
			lines = [ln for ln in lines if ln[field] in values]

	sets = {
		"committed": lambda r: r.committed and r.slips < 2,
		"low_trust": lambda r: r.committed and r.slips >= 2,
		"commits": lambda r: r.committed,
		"commits_won": lambda r: r.committed and r.out == "won",
		"commits_lost": lambda r: r.committed and r.out in ("lost", "dead"),
		"slipped": lambda r: r.committed and r.out == "slip",
		"moved_out": lambda r: r.out == "slip",
		"won": lambda r: r.out == "won",
		"open": lambda r: r.out == "open",
		"lost": lambda r: r.out in ("lost", "dead"),
		"no_stage": lambda r: r.out == "open" and r.ln["stage"] not in REVIEW_STAGES,
		"active": lambda r: r.out in ("won", "open"),
		"due": lambda r: r.out != "slip",
		"fresh": lambda r: r.out != "slip" and start <= r.first <= end,
		"slip_in": lambda r: r.out != "slip" and r.first < start,
		"pull_in": lambda r: r.out != "slip" and r.first > end,
	}
	test = sets.get(dash.get("set"))
	if not test:
		frappe.throw(frappe._("Unknown Review Dashboard filter"))
	rows = [r for r in _eval_period(start, end, kind, lines) if test(r)]
	if dash.get("first"):
		rows = [r for r in rows if dash["first"][0] <= r.first <= dash["first"][1]]
	names = [r.ln["key"] for r in rows]

	extra = {}
	if dash.get("sps"):
		extra["parent"] = ["in", frappe.get_all("Sales Team", filters={"parenttype": "Opportunity", "sales_person": ["in", dash["sps"]]}, pluck="parent") or [""]]
	if dash.get("created_from"):
		extra["creation"] = ["between", [dash["created_from"], dash["created_to"]]]
	if names and extra:
		names = frappe.get_all("Opportunity Item", filters={"name": ["in", names], **extra}, pluck="name")
	return names


# ---------------------------------------------------------------------
# Part 5: review verdicts and notes (Opportunity Review doctype)
# ---------------------------------------------------------------------
VERDICT_TO_DOC = {"go": "Confident", "risk": "At Risk", "drop": "Drop"}
VERDICT_FROM_DOC = {v: k for k, v in VERDICT_TO_DOC.items()}


def _sales_person_for_user(user):
	"""Sales Person linked to a user through Employee, or None when there is no link."""
	if not user:
		return None
	employees = frappe.get_all("Employee", filters={"user_id": user}, pluck="name")
	if not employees:
		return None
	return frappe.db.get_value("Sales Person", {"employee": ["in", employees]}, "name", order_by="enabled desc")


@frappe.whitelist()
def get_reviews(period_type, period_start, who="all"):
	"""Verdicts and notes recorded for one review period."""
	if not frappe.db.exists("DocType", "Opportunity Review"):
		return []
	if not _is_manager():
		who = frappe.session.user
	filters = {"period_type": (period_type or "").title(), "period_start": period_start}
	rows = frappe.get_all(
		"Opportunity Review",
		filters=filters,
		fields=["opportunity", "item_row_id", "verdict", "note"],
	)
	seen = _visible({r.opportunity for r in rows})
	rows = [r for r in rows if r.opportunity in seen and who in ("all", seen[r.opportunity]["sp"])]
	return [{
		"opportunity": r.opportunity,
		"item_row_id": r.item_row_id or "",
		"verdict": VERDICT_FROM_DOC.get(r.verdict or "", ""),
		"note": r.note or "",
	} for r in rows]


@frappe.whitelist()
def get_discussions(who="all"):
	"""Every saved discussion of the deals this user may see, latest first: one row per answered line,
	with the deal's next follow-up of the same period. A deal with only a follow-up gets one row (item empty)."""
	if not frappe.db.exists("DocType", "Opportunity Review"):
		return []
	if not _is_manager():
		who = frappe.session.user

	saved = frappe.get_all(
		"Opportunity Review",
		fields=["name", "opportunity", "item_row_id", "item_name", "period_type", "period_start", "period_end",
			"verdict", "note", "reviewed_by", "reviewed_on", "modified"],
		limit_page_length=0,
	)
	seen = _visible({r.opportunity for r in saved})
	saved = [r for r in saved if r.opportunity in seen and who in ("all", seen[r.opportunity]["sp"])]
	if not saved:
		return []

	opps = list({r.opportunity for r in saved})
	deals = {o.name: o for o in frappe.get_all("Opportunity", filters={"name": ["in", opps]},
		fields=["name", "customer_name", "party_name", "territory", "sales_stage"], limit_page_length=0)}
	items = {}
	for it in frappe.get_all("Opportunity Item", filters={"parent": ["in", opps], "parenttype": "Opportunity"},
			fields=["name", "parent", "item_name", "item_code", "brand", "item_group", "sales_stage", "opportunity_type", "amount"],
			order_by="idx", limit_page_length=0):
		items.setdefault(it.parent, []).append(it)

	talks = {}
	for r in saved:
		t = talks.setdefault((r.opportunity, r.period_type, str(r.period_start)), {"deal": None, "lines": []})
		if r.item_row_id:
			t["lines"].append(r)
		else:
			t["deal"] = r

	out = []
	for (opp, period_type, start), t in talks.items():
		deal, o, all_items = t["deal"], deals[opp], items.get(opp, [])
		for r in t["lines"] or [deal]:
			is_line = r is not deal
			own = [it for it in all_items if it.name == r.item_row_id] if is_line else all_items
			of = own or all_items  # the line was deleted from the deal: filter it by the rest of the deal
			last = max([x for x in (r, deal) if x], key=lambda x: x.reviewed_on or x.modified)
			out.append({
				"id": r.name,
				"opp": opp,
				"cust": o.customer_name or o.party_name or opp,
				"sp": seen[opp]["sp"],
				"sp_name": seen[opp]["sp_name"],
				"terr": o.territory or "",
				"item": ((own and (own[0].item_name or own[0].item_code)) or r.item_name or "") if is_line else "",
				"amt": sum(flt(it.amount) for it in own),
				# lists: a deal's row matches a filter when one of its items does
				"brand": list({it.brand or "" for it in of}) or [""],
				"group": list({it.item_group or "" for it in of}) or [""],
				"stage": list({(it.sales_stage or o.sales_stage or "").strip() for it in of}) or [(o.sales_stage or "").strip()],
				"type": list({it.opportunity_type or "" for it in of}) or [""],
				"ptype": (period_type or "").lower(),
				"start": _d(r.period_start),
				"end": _d(r.period_end),
				"answer": VERDICT_FROM_DOC.get(r.verdict or "", "") if is_line else "",
				"note": (r.note or "") if is_line else "",
				"next": (deal.note or "") if deal else "",
				"by": frappe.utils.get_fullname(last.reviewed_by) if last.reviewed_by else "",
				"on": str(last.reviewed_on or last.modified)[:16],
			})
	return sorted(out, key=lambda x: (x["on"], x["id"]), reverse=True)


@frappe.whitelist()
def download_discussions(ids):
	"""Excel file of the discussions listed on the page (ids, in their order). Read again here, so nobody
	gets a deal they may not see."""
	from frappe.desk.utils import provide_binary_file
	from frappe.utils.xlsxutils import make_xlsx

	rows = {r["id"]: r for r in get_discussions()}
	answers = {"go": frappe._("Yes"), "risk": frappe._("Not sure"), "drop": frappe._("No")}

	def text(v):
		return "'" + v if v.startswith("=") else v  # typed text, never a formula

	data = [[frappe._(h) for h in ("Reviewed On", "Reviewed By", "Period", "From", "To", "Customer", "Opportunity", "Item",
		"Amount", "Sales Person", "Answer", "Blocker / Reason", "Next Follow-up")]]
	for r in (rows[i] for i in frappe.parse_json(ids) if i in rows):
		data.append([
			frappe.utils.get_datetime(r["on"]), text(r["by"]), frappe._(r["ptype"].title()), getdate(r["start"]), getdate(r["end"]) if r["end"] else None,
			text(r["cust"]), r["opp"], text(r["item"] or frappe._("Whole deal")), r["amt"], text(r["sp_name"]),
			answers.get(r["answer"], ""), text(r["note"]), text(r["next"]),
		])
	xlsx = make_xlsx(data, "Discussions", column_widths=[18, 20, 10, 12, 12, 34, 16, 40, 14, 22, 10, 40, 40])
	provide_binary_file(f"Review Discussions {nowdate()}", "xlsx", xlsx.getvalue())


@frappe.whitelist()
def save_review(opportunity, period_type, period_start, period_end, item_row_id=None, verdict=None, note=None):
	"""
	Create or update the verdict / note for a deal (item_row_id empty) or one line, for one period.
	Pass verdict=None or note=None to leave that value unchanged. The record is removed when both end up empty.
	"""
	if not _is_manager():
		frappe.throw(frappe._("Only sales managers can record review verdicts."))
	_check_visible(opportunity)

	period_type = (period_type or "").title()
	item_row_id = item_row_id or ""
	filters = {"opportunity": opportunity, "period_type": period_type, "period_start": period_start}
	filters["item_row_id"] = item_row_id if item_row_id else ["is", "not set"]
	# get_all treats "not set" as NULL or empty; db.get_value only matches NULL
	name = next(iter(frappe.get_all("Opportunity Review", filters=filters, pluck="name", limit=1)), None)

	if name:
		doc = frappe.get_doc("Opportunity Review", name)
	else:
		doc = frappe.new_doc("Opportunity Review")
		doc.opportunity = opportunity
		doc.item_row_id = item_row_id
		doc.period_type = period_type
		doc.period_start = period_start
		doc.period_end = period_end
		owner = frappe.db.get_value("Opportunity", opportunity, ["opportunity_owner", "owner"], as_dict=True) or {}
		doc.sales_person = _sales_person_for_user(owner.get("opportunity_owner") or owner.get("owner"))
		if item_row_id:
			doc.item_name = frappe.db.get_value("Opportunity Item", item_row_id, "item_name")

	if verdict is not None:
		doc.verdict = VERDICT_TO_DOC.get(verdict, "")
	if note is not None:
		doc.note = note
	doc.reviewed_by = frappe.session.user
	doc.reviewed_on = frappe.utils.now_datetime()

	if not (doc.verdict or "").strip() and not (doc.note or "").strip():
		if name:
			frappe.delete_doc("Opportunity Review", name, ignore_permissions=True)
		return {"deleted": 1}

	doc.save(ignore_permissions=True)
	return {"name": doc.name}	






# ---------------------------------------------------------------------------
# Part 12 · Discussion section: move item dates from the review
# Paste at the END of opportunity_dashboard.py (uses _is_manager, CLOSED_STAGES
# and save_review, which are already in the file).
# ---------------------------------------------------------------------------

@frappe.whitelist()
def move_line_dates(opportunity, lines, category, reason=None,
					period_type=None, period_start=None, period_end=None):
	"""
	Move the expected date of one or more Opportunity Item rows that will not close
	in the review period.

	lines: JSON list like [{"row": "<Opportunity Item name>", "date": "2026-11-28"}, ...]

	- Saves the new date on each item row.
	- Sets the Opportunity's expected_closing to the earliest date among its open lines.
	- Passes the reason to on_opportunity_update, so the Activity Log gets one
	  "Date Change" entry per line with this category and reason.
	- Records the line as "Drop" in Opportunity Review for this period, with the reason as note.
	"""
	if not _is_manager():
		frappe.throw(frappe._("Only sales managers can move dates from the review."))
	_check_visible(opportunity)

	lines = frappe.parse_json(lines) if isinstance(lines, str) else (lines or [])
	if not lines:
		frappe.throw(frappe._("No lines to move."))
	category = (category or "").strip()
	if not category:
		frappe.throw(frappe._("Reason is required to move a date."))
	reason = (reason or "").strip()
	p_end = getdate(period_end) if period_end else None

	doc = frappe.get_doc("Opportunity", opportunity)
	rows = {it.name: it for it in doc.items}

	moved = []
	for ln in lines:
		row = ln.get("row")
		new_date = ln.get("date")
		it = rows.get(row)
		if not it:
			frappe.throw(frappe._("Item line {0} is not in {1}.").format(row, opportunity))
		
		stage = (it.get("sales_stage") or doc.sales_stage or "").strip()

		if stage in CLOSED_STAGES:
			frappe.throw(frappe._("{0} is already {1}. Only open lines can be moved.").format(it.item_name or it.item_code, stage))
			
		if not new_date:
			frappe.throw(frappe._("Pick a new date for {0}.").format(it.item_name or it.item_code))
		if p_end and getdate(new_date) <= p_end:
			frappe.throw(frappe._("New date for {0} is still inside this period. Pick a date after {1}.")
						 .format(it.item_name or it.item_code, frappe.utils.formatdate(p_end)))
		moved.append({"row": row, "old": str(it.expected_date or ""), "new": str(getdate(new_date))})
		it.expected_date = getdate(new_date)

	# Header date = earliest expected date among open lines
	open_dates = [getdate(it.expected_date) for it in doc.items
				  if it.expected_date and (it.get("sales_stage") or doc.sales_stage or "").strip() not in CLOSED_STAGES]
	if open_dates:
		doc.expected_closing = min(open_dates)

	# Picked up by on_opportunity_update (shared reason for every moved line)
	doc._date_change_reason_category = category
	doc._date_change_reason = reason or category
	doc.save()

	if period_type and period_start:
		note = category + (": " + reason if reason else "")
		for m in moved:
			save_review(opportunity, period_type, period_start, period_end,
						item_row_id=m["row"], verdict="drop", note=note)

	return {"moved": moved, "expected_closing": str(doc.expected_closing or "")}