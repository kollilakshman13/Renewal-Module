import frappe

from frappe.utils import add_months, nowdate, flt, getdate
from frappe.utils import add_months, nowdate, flt

MANAGER_ROLES = ("Sales Manager", "System Manager")


def _is_manager():
	return bool(set(frappe.get_roles()) & set(MANAGER_ROLES))


@frappe.whitelist()
def get_team():
	"""
	People for the Team strip.
	Managers see every opportunity owner active in the last 12 months.
	Everyone else sees only themselves.
	"""
	me = frappe.session.user
	if not _is_manager():
		users = [me]
	else:
		since = add_months(nowdate(), -12)
		rows = frappe.db.sql("""
			SELECT DISTINCT COALESCE(NULLIF(o.opportunity_owner, ''), o.owner) AS user
			FROM `tabOpportunity` o
			WHERE o.modified >= %s
		""", (since,), as_dict=True)
		users = [r.user for r in rows if r.user and r.user not in ("Administrator", "Guest")]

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
	owner_sql = "COALESCE(NULLIF(o.opportunity_owner, ''), o.owner)"
	params = {"f": from_date, "t": to_date, "who": who, "closed": CLOSED_STAGES}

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

	who_cond = "" if who == "all" else f"AND {owner_sql} = %(who)s"

	# 2. item lines: expected in the window, or named by the log rows above
	lines = frappe.db.sql(f"""
		SELECT
			oi.name AS row_id, oi.idx, oi.parent AS opp,
			oi.item_code, oi.item_name, oi.brand, oi.item_group,
			oi.sales_stage, oi.qty, oi.rate, oi.amount, oi.spq_rate,
			oi.expected_date, oi.opportunity_type,
			o.customer_name, o.party_name, {owner_sql} AS owner_user,
			o.sales_stage AS opp_stage, o.creation AS opp_created, o.expected_closing, o.territory
		FROM `tabOpportunity Item` oi
		JOIN `tabOpportunity` o ON o.name = oi.parent
		WHERE oi.parenttype = 'Opportunity'
			{who_cond}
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





	if not lines:
		return {"lines": []}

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

		if ln.owner_user not in user_names:
			user_names[ln.owner_user] = frappe.utils.get_fullname(ln.owner_user) or ln.owner_user
		profit = None
		if ln.spq_rate:
			profit = flt(ln.qty) * (flt(ln.rate) - flt(ln.spq_rate))

		out.append({
			"key": ln.row_id,
			"opp": ln.opp,
			"row": ln.idx,
			"cust": ln.customer_name or ln.party_name or ln.opp,
			"sp": ln.owner_user,
			"sp_name": user_names[ln.owner_user],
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

	return {"lines": out}

# ---------------------------------------------------------------------
# Part 5: review verdicts and notes (Opportunity Review doctype)
# ---------------------------------------------------------------------
VERDICT_TO_DOC = {"go": "Confident", "risk": "At Risk", "drop": "Drop"}
VERDICT_FROM_DOC = {v: k for k, v in VERDICT_TO_DOC.items()}


@frappe.whitelist()
def get_reviews(period_type, period_start, who="all"):
	"""Verdicts and notes recorded for one review period."""
	if not frappe.db.exists("DocType", "Opportunity Review"):
		return []
	if not _is_manager():
		who = frappe.session.user
	filters = {"period_type": (period_type or "").title(), "period_start": period_start}
	if who != "all":
		filters["sales_person"] = who
	rows = frappe.get_all(
		"Opportunity Review",
		filters=filters,
		fields=["opportunity", "item_row_id", "verdict", "note"],
	)
	return [{
		"opportunity": r.opportunity,
		"item_row_id": r.item_row_id or "",
		"verdict": VERDICT_FROM_DOC.get(r.verdict or "", ""),
		"note": r.note or "",
	} for r in rows]


@frappe.whitelist()
def save_review(opportunity, period_type, period_start, period_end, item_row_id=None, verdict=None, note=None):
	"""
	Create or update the verdict / note for a deal (item_row_id empty) or one line, for one period.
	Pass verdict=None or note=None to leave that value unchanged. The record is removed when both end up empty.
	"""
	if not _is_manager():
		frappe.throw(frappe._("Only sales managers can record review verdicts."))

	period_type = (period_type or "").title()
	item_row_id = item_row_id or ""
	filters = {"opportunity": opportunity, "period_type": period_type, "period_start": period_start}
	filters["item_row_id"] = item_row_id if item_row_id else ["is", "not set"]
	name = frappe.db.get_value("Opportunity Review", filters, "name")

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
		doc.sales_person = owner.get("opportunity_owner") or owner.get("owner")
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
	doc.flags.date_change_reason = {"category": category, "reason": reason or category}
	doc.save()

	if period_type and period_start:
		note = category + (": " + reason if reason else "")
		for m in moved:
			save_review(opportunity, period_type, period_start, period_end,
						item_row_id=m["row"], verdict="drop", note=note)

	return {"moved": moved, "expected_closing": str(doc.expected_closing or "")}