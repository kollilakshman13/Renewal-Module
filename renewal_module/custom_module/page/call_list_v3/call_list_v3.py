import html
import json
import re
from datetime import timedelta

import frappe
from frappe import _
from frappe.utils import (
	add_days, add_months, cint, get_datetime, get_first_day, get_last_day, getdate, now_datetime, nowdate, strip_html, time_diff_in_seconds,
)

# ===========================================================================
# Call List V3 — PART 1: list view + Scheduled agenda
# ===========================================================================

CALL_DT = "Call List"
STATUSES = ["Scheduled", "Held", "Not Responding", "Cancelled"]

# outcome groups used by the "All outcomes" filter (same groups as the dashboard)
OUTCOME_GROUPS = {
	"Positive": ["Interested", "Requirement received", "Quote requested", "Demo requested", "Needs site visit"],
	"Later": ["Call back later", "Follow-up scheduled", "Sent details on email/WhatsApp"],
	"Negative": ["Not interested", "Already purchased", "Budget not approved", "Went with competitor"],
	"Not reached": ["No answer", "Busy", "Switched off", "Wrong number"],
}
NOT_REACHED = tuple(OUTCOME_GROUPS["Not reached"])


def _has(dt, col):
	try:
		return frappe.db.has_column(dt, col)
	except Exception:
		return False


def _user_names(users):
	users = [u for u in set(users or []) if u]
	if not users:
		return {}
	return {
		u.name: (u.full_name or u.name)
		for u in frappe.get_all("User", filters={"name": ["in", users]}, fields=["name", "full_name"])
	}


# ===========================================================================
# Who can see a call. Connected in hooks.py through renewal_module.access, so it also applies to the standard Call List.
#   Administrator, System Manager: all calls
#   everyone else (after their role): calls they created, calls of people below them, calls of their Sales Persons,
#   calls they are on (Our team) and calls shared with them
# ===========================================================================
SEE_ALL_ROLES = {"System Manager"}


def _sees_all_calls(user):
	return user == "Administrator" or bool(SEE_ALL_ROLES & set(frappe.get_roles(user)))


def _call_people(user):
	"""(users, sales persons) whose calls this user sees: themself and everyone below, at any level.
	People who left count too, so their old calls stay with their manager."""
	cache = getattr(frappe.local, "clv3_people", None)
	if cache is None:
		cache = frappe.local.clv3_people = {}
	if user in cache:
		return cache[user]
	emps = frappe.get_all("Employee", fields=["name", "user_id", "reports_to"], limit_page_length=0)
	user_of = {e.name: e.user_id for e in emps}
	below = {}
	for e in emps:
		below.setdefault(e.reports_to, []).append(e.name)
	mine = [e.name for e in emps if e.user_id == user]

	# 1. Employee "Reports to"
	users, seen, stack = {user}, set(mine), list(mine)
	while stack:
		for name in below.get(stack.pop(), []):
			if name not in seen:
				seen.add(name)
				stack.append(name)
				if user_of.get(name):
					users.add(user_of[name])

	# 2. Sales Person tree: their own record and those given in User Permissions, with everyone under them
	tree = frappe.get_all("Sales Person", fields=["name", "lft", "rgt", "employee"], limit_page_length=0)
	sales = {p.doc for p in frappe.permissions.get_user_permissions(user).get("Sales Person", []) if p.applicable_for in (None, "", CALL_DT)}
	for top in tree:
		if top.employee and top.employee in mine:
			sales |= {s.name for s in tree if s.lft >= top.lft and s.rgt <= top.rgt}
	users |= {user_of[s.employee] for s in tree if s.name in sales and user_of.get(s.employee)}
	cache[user] = (users, sales)
	return cache[user]


def get_user_call_permission(user=None):
	"""SQL condition for every Call List query (permission_query_conditions). "" = all calls."""
	user = user or frappe.session.user
	if _sees_all_calls(user):
		return ""
	users, sales = _call_people(user)
	esc = frappe.db.escape
	t = f"`tab{CALL_DT}`"
	in_list = lambda values: ", ".join(esc(v) for v in sorted(values))
	ors = [f"{t}.owner IN ({in_list(users)})"]
	if sales:
		if _has(CALL_DT, "custom_sales_person"):
			ors.append(f"{t}.custom_sales_person IN ({in_list(sales)})")
		ors.append(f"""EXISTS (SELECT 1 FROM `tabSales Team` clst WHERE clst.parent = {t}.name AND clst.parenttype = '{CALL_DT}'
			AND clst.sales_person IN ({in_list(sales)}))""")
	field = frappe.get_meta(CALL_DT).get_field(OUR_TEAM_FIELD)
	if field:
		ors.append(f"""EXISTS (SELECT 1 FROM `tab{field.options}` clot WHERE clot.parent = {t}.name AND clot.parenttype = '{CALL_DT}'
			AND clot.parentfield = '{OUR_TEAM_FIELD}' AND clot.user = {esc(user)})""")
	ors.append(f"""EXISTS (SELECT 1 FROM `tabDocShare` clds WHERE clds.share_doctype = '{CALL_DT}' AND clds.share_name = {t}.name
		AND clds.`read` = 1 AND (clds.user = {esc(user)} OR clds.everyone = 1))""")
	return "(" + " OR ".join(ors) + ")"


def has_call_permission(doc, ptype=None, user=None):
	"""Same rule for one call (has_permission hook). The role still decides what may be done with it."""
	user = user or frappe.session.user
	if _sees_all_calls(user) or doc.is_new():
		return True
	users, sales = _call_people(user)
	if doc.owner in users or doc.get("custom_sales_person") in sales:
		return True
	if any(r.sales_person in sales for r in doc.get("sales_team") or []) or any(r.user == user for r in doc.get(OUR_TEAM_FIELD) or []):
		return True
	share = {"share_doctype": CALL_DT, "share_name": doc.name, "read": 1}
	return bool(frappe.db.exists("DocShare", {**share, "user": user}) or frappe.db.exists("DocShare", {**share, "everyone": 1}))


def _can(doc, ptype):
	"""Frappe's check also refuses a call when its Sales Team has someone outside the user's own Sales Persons.
	On this page the rule above decides instead, so every call in the list can be opened."""
	if frappe.has_permission(CALL_DT, ptype, doc):
		return True
	is_owner = doc.owner == frappe.session.user
	role = frappe.permissions.get_role_permissions(doc.meta, frappe.session.user, is_owner=is_owner)
	allowed = is_owner if ptype in (role.get("if_owner") or {}) else bool(role.get(ptype))
	return allowed and has_call_permission(doc, ptype)


def _check(doc, ptype="read"):
	if not _can(doc, ptype):
		frappe.throw(_("You do not have access to this call"), frappe.PermissionError)
	doc.flags.ignore_permissions = True  # checked here


def _team_users():
	"""Me + everyone below me."""
	return list(_call_people(frappe.session.user)[0])


def _period_range(period):
	"""(from, to) for the date filter; (None, None) = any time."""
	today = getdate(nowdate())
	week_start = add_days(today, -today.weekday())  # Monday
	if period == "today":
		return today, today
	if period == "this_week":
		return week_start, add_days(week_start, 6)
	if period == "last_week":
		return add_days(week_start, -7), add_days(week_start, -1)
	if period == "this_month":
		return get_first_day(today), get_last_day(today)
	if period == "last_month":
		last = add_months(today, -1)
		return get_first_day(last), get_last_day(last)
	return None, None


def _my_calls_filter():
	"""Calls I own, and calls where I was picked in Our team."""
	me = frappe.session.user
	field = frappe.get_meta(CALL_DT).get_field(OUR_TEAM_FIELD)
	on_call = frappe.get_all(field.options, filters={"parenttype": CALL_DT, "parentfield": OUR_TEAM_FIELD, "user": me}, pluck="parent") if field else []
	if not on_call:
		return [CALL_DT, "owner", "=", me]
	own = frappe.get_all(CALL_DT, filters={"owner": me}, pluck="name", limit_page_length=0)
	return [CALL_DT, "name", "in", list(set(own + on_call))]


def _base_filters(scope="My", direction=None, outcome=None, search=None, period=None):
	"""Filters shared by the table rows and the tab counts."""
	f, of = [], []
	p_from, p_to = _period_range(period)
	if p_from:
		f.append([CALL_DT, "start_date", ">=", p_from])
		f.append([CALL_DT, "start_date", "<=", p_to])
	if scope == "My":
		f.append(_my_calls_filter())
	elif scope == "Team" and _sees_all_calls(frappe.session.user):
		f.append([CALL_DT, "owner", "in", _team_users()])
	# My team for everyone else needs no filter: the permission rule already gives their own calls and their team's.
	# "All" (Everyone) is offered only to users who see all calls.
	if direction:
		f.append([CALL_DT, "direction", "=", direction])
	if outcome and _has(CALL_DT, "outcome"):
		values = OUTCOME_GROUPS.get(outcome) or [outcome]
		f.append([CALL_DT, "outcome", "in", values])
	if search and search.strip():
		q = f"%{search.strip()}%"
		of = [
			[CALL_DT, "name", "like", q],
			[CALL_DT, "subject", "like", q],
			[CALL_DT, "name1", "like", q],
			[CALL_DT, "description", "like", q],
		]
	return f, of


ADV_OPS = {"=", "!=", ">", "<", ">=", "<=", "like", "not like", "in", "not in", "is", "between", "timespan"}
STD_FIELDS = {"name", "owner", "creation", "modified", "modified_by"}


def _adv_filters(adv):
	"""Standard 'Filter' conditions from the list: [doctype, field, operator, value].
	Only Call List and its child tables, only real fields, only known operators."""
	if not adv:
		return []
	rows = json.loads(adv) if isinstance(adv, str) else adv
	meta = frappe.get_meta(CALL_DT)
	allowed = {CALL_DT: {f.fieldname for f in meta.fields} | STD_FIELDS}
	for tf in meta.get_table_fields():
		allowed[tf.options] = {f.fieldname for f in frappe.get_meta(tf.options).fields}
	out = []
	for r in rows or []:
		if not isinstance(r, (list, tuple)) or len(r) < 4:
			continue
		dt, field, op, val = r[0], r[1], str(r[2] or "").lower(), r[3]
		if dt not in allowed or field not in allowed[dt] or op not in ADV_OPS:
			continue
		out.append([dt, field, op, val])
	return out


def _scope_only(scope):
	f, _ = _base_filters(scope)
	return f


def _tab_filter(tab):
	today = nowdate()
	if tab == "Today":
		return [[CALL_DT, "start_date", "=", today]]
	if tab in STATUSES:
		return [[CALL_DT, "status", "=", tab]]
	return []


def _count(filters, or_filters=None):
	# get_list respects the user's permissions
	return len(frappe.get_list(CALL_DT, filters=filters, or_filters=or_filters or None, pluck="name", limit_page_length=0))


def _party_names(rows):
	"""Display name for the Dynamic Link (related_to + name1)."""
	out, by_type = {}, {}
	for r in rows:
		if r.related_to and r.name1:
			by_type.setdefault(r.related_to, set()).add(r.name1)
	title_field = {"Customer": "customer_name", "Supplier": "supplier_name", "Prospect": "company_name", "Lead": "lead_name"}
	for dt, names in by_type.items():
		if dt == "Contact":
			for c in frappe.get_all("Contact", filters={"name": ["in", list(names)]}, fields=["name", "first_name", "last_name"]):
				out[(dt, c.name)] = " ".join([x for x in [c.first_name, c.last_name] if x]) or c.name
		elif dt in title_field and frappe.db.exists("DocType", dt):
			tf = title_field[dt]
			for d in frappe.get_all(dt, filters={"name": ["in", list(names)]}, fields=["name", tf]):
				out[(dt, d.name)] = d.get(tf) or d.name
	return out


def _contacts(rows):
	"""Contact name, designation and phone for each call: contact if set, else the linked Contact,
	else the Customer's primary contact."""
	contact_of = {}
	for r in rows:
		c = r.get("contact")
		if not c and r.related_to == "Contact":
			c = r.name1
		contact_of[r.name] = c
	cust = [r.name1 for r in rows if r.related_to == "Customer" and not contact_of.get(r.name) and r.name1]
	if cust:
		prim = {d.name: d.customer_primary_contact for d in frappe.get_all(
			"Customer", filters={"name": ["in", list(set(cust))]}, fields=["name", "customer_primary_contact"])}
		for r in rows:
			if not contact_of.get(r.name) and r.related_to == "Customer":
				contact_of[r.name] = prim.get(r.name1)
	ids = [c for c in contact_of.values() if c]
	info = {}
	if ids:
		for c in frappe.get_all("Contact", filters={"name": ["in", list(set(ids))]},
				fields=["name", "first_name", "last_name", "mobile_no", "phone", "designation"]):
			info[c.name] = {
				"name": " ".join([x for x in [c.first_name, c.last_name] if x]) or c.name,
				"phone": c.mobile_no or c.phone or "",
				"role": c.designation or "",
			}
	return {k: info.get(v, {}) for k, v in contact_of.items()}


def _minutes(r):
	"""Call length in minutes from start/end date + time; 0 if unknown."""
	if not r.start_timing or not r.end_timing:
		return 0
	try:
		start = f"{r.start_date} {r.start_timing}"
		end = f"{r.end_date or r.start_date} {r.end_timing}"
		secs = time_diff_in_seconds(end, start)
		return max(0, round(secs / 60))
	except Exception:
		return 0


def _leads_from_calls(scope, since):
	"""Leads made from a call since a date (Lead.custom_source_call, added with the Lead part)."""
	if not _has("Lead", "custom_source_call"):
		return 0
	f = [["Lead", "custom_source_call", "is", "set"], ["Lead", "creation", ">=", since]]
	if scope == "My":
		f.append(["Lead", "owner", "=", frappe.session.user])
	elif scope == "Team":
		f.append(["Lead", "owner", "in", _team_users()])
	try:
		return len(frappe.get_list("Lead", filters=f, pluck="name", limit_page_length=0))
	except frappe.PermissionError:
		return 0


def _kpis(scope):
	"""The 5 tiles: always today / this week, whatever filters the table uses."""
	today = getdate(nowdate())
	week_start = add_days(today, -today.weekday())
	week_end = add_days(week_start, 6)
	sf = _scope_only(scope)
	week = [[CALL_DT, "start_date", ">=", week_start], [CALL_DT, "start_date", "<=", week_end]]

	held_week = frappe.get_list(
		CALL_DT, filters=sf + week + [[CALL_DT, "status", "=", "Held"]],
		fields=["name", "start_date", "start_timing", "end_date", "end_timing"], limit_page_length=0,
	)
	mins = [m for m in (_minutes(r) for r in held_week) if m]
	return {
		"today": _count(sf + _tab_filter("Today")),
		"today_held": _count(sf + _tab_filter("Today") + [[CALL_DT, "status", "=", "Held"]]),
		"today_todo": _count(sf + _tab_filter("Today") + [[CALL_DT, "status", "=", "Scheduled"]]),
		"scheduled": _count(sf + [[CALL_DT, "status", "=", "Scheduled"]]),
		"overdue": _count(sf + [[CALL_DT, "status", "=", "Scheduled"], [CALL_DT, "start_date", "<", nowdate()]]),
		"held_week": len(held_week),
		"avg_min": round(sum(mins) / len(mins)) if mins else 0,
		"not_responding_week": _count(sf + week + [[CALL_DT, "status", "=", "Not Responding"]]),
		"leads_week": _leads_from_calls(scope, week_start),
	}


@frappe.whitelist()
def get_list_data(tab="All", scope="My", direction=None, outcome=None, search=None, period="", page=1, page_size=20, adv=None, customers=None):
	page = cint(page) or 1
	page_size = min(cint(page_size) or 20, 1000)
	base, ors = _base_filters(scope, direction, outcome, search, period)
	base = base + _adv_filters(adv)
	customers = [c for c in (json.loads(customers) if isinstance(customers, str) else (customers or [])) if c]
	if customers:
		base.append([CALL_DT, "name1", "in", customers])

	fields = ["name", "subject", "status", "direction", "related_to", "name1",
		"start_date", "start_timing", "end_date", "end_timing", "owner"]
	for extra in ["outcome", "contact"]:
		if _has(CALL_DT, extra):
			fields.append(extra)

	filters = base + _tab_filter(tab)
	total = _count(filters, ors)
	rows = frappe.get_list(
		CALL_DT, filters=filters, or_filters=ors or None, fields=fields,
		order_by="start_date desc, start_timing desc, creation desc",
		limit_start=(page - 1) * page_size, limit_page_length=page_size,
	)

	parties = _party_names(rows)
	contacts = _contacts(rows)
	users = _user_names([r.owner for r in rows])

	records = []
	for r in rows:
		c = contacts.get(r.name) or {}
		records.append({
			"name": r.name,
			"subject": r.subject or "",
			"status": r.status or "",
			"direction": r.direction or "",
			"outcome": r.get("outcome") or "",
			"related_to": r.related_to or "",
			"party": r.name1 or "",
			"party_display": parties.get((r.related_to, r.name1)) or r.name1 or "",
			"contact_name": c.get("name", ""),
			"contact_role": c.get("role", ""),
			"contact_phone": c.get("phone", ""),
			"start_date": str(r.start_date or ""),
			"start_time": str(r.start_timing or ""),
			"minutes": _minutes(r),
			"owner_name": users.get(r.owner) or r.owner,
		})

	tab_counts = {"All": _count(base, ors)}
	for tb in ["Today"] + STATUSES:
		tab_counts[tb] = _count(base + _tab_filter(tb), ors)

	return {
		"records": records,
		"total_count": total,
		"tab_counts": tab_counts,
		"kpis": _kpis(scope),
		"customer_titles": _customer_titles(customers),
		"has_outcome": _has(CALL_DT, "outcome"),
	}


@frappe.whitelist()
def get_scheduled_calls(scope="My", search=None, range="week"):
	"""Scheduled calls for the agenda: every overdue one, plus today up to the end of the range."""
	today = getdate(nowdate())
	week_end = add_days(today, 6 - today.weekday())  # Sunday
	end = {"week": week_end, "next": add_days(week_end, 7), "month": get_last_day(today)}.get(range, week_end)
	base, ors = _base_filters(scope, None, None, search)
	filters = base + [[CALL_DT, "status", "=", "Scheduled"], [CALL_DT, "start_date", "<=", end]]

	fields = ["name", "subject", "related_to", "name1", "start_date", "start_timing", "description", "owner"]
	for extra in ["contact"]:
		if _has(CALL_DT, extra):
			fields.append(extra)
	rows = frappe.get_list(
		CALL_DT, filters=filters, or_filters=ors or None, fields=fields,
		order_by="start_date asc, start_timing asc", limit_page_length=500,
	)
	parties = _party_names(rows)
	contacts = _contacts(rows)
	users = _user_names([r.owner for r in rows])

	out = []
	for r in rows:
		c = contacts.get(r.name) or {}
		agenda = _html_to_text(r.description).replace("\n", " ")
		out.append({
			"name": r.name,
			"subject": r.subject or "",
			"party_display": parties.get((r.related_to, r.name1)) or r.name1 or "",
			"contact_name": c.get("name", ""),
			"contact_phone": c.get("phone", ""),
			"start_date": str(r.start_date or ""),
			"start_time": str(r.start_timing or ""),
			"agenda": (agenda[:140] + "…") if len(agenda) > 140 else agenda,
			"owner_name": users.get(r.owner) or r.owner,
		})
	return {"records": out, "today": str(today)}


def _set_if(doc, field, value):
	if doc.meta.has_field(field):
		doc.set(field, value)


CLOCK_GRACE = timedelta(minutes=5)  # the user's clock may differ a little from the server's


def _check_happened(date, time):
	"""A call that is logged or marked as done can't start in the future."""
	if get_datetime(f"{getdate(date)} {time or '00:00:00'}") > now_datetime() + CLOCK_GRACE:
		frappe.throw(_("This call is in the future. A call that is done needs a date and start time that have passed."))


def _check_upcoming(date, time, what=None):
	"""A scheduled call or follow-up can't be in the past."""
	if get_datetime(f"{getdate(date)} {time}") < now_datetime() - CLOCK_GRACE:
		frappe.throw(_("{0} is in the past. Pick a later date or time.").format(what or _("The scheduled time")))


def _check_end(start_date, start_time, end_date, end_time):
	if end_time and get_datetime(f"{getdate(end_date or start_date)} {end_time}") < get_datetime(f"{getdate(start_date)} {start_time}"):
		frappe.throw(_("End time is before the start time"))


@frappe.whitelist()
def mark_done(name, outcome=None, notes=None, start_time=None, end_time=None, date=None):
	"""✓ Done on a scheduled call: Held (or Not Responding when the customer wasn't reached).
	date = the day the call really took place (the planned day if it is not sent)."""
	doc = frappe.get_doc(CALL_DT, name)
	_check(doc, "write")
	if date:
		doc.start_date = doc.end_date = str(getdate(date))
		_set_if(doc, "custom_date", doc.start_date)
	if start_time:
		doc.start_timing = start_time
	if end_time:
		doc.end_timing = end_time
		doc.end_date = doc.end_date or doc.start_date
	if doc.start_date:
		_check_happened(doc.start_date, doc.start_timing)
		if doc.start_timing:
			_check_end(doc.start_date, doc.start_timing, doc.end_date, doc.end_timing)
	outcome = outcome or ""
	doc.status = "Not Responding" if outcome in NOT_REACHED else "Held"
	_set_if(doc, "outcome", outcome)
	note = (notes or "").strip()
	if note:
		doc.description = (doc.description + "\n\n" if doc.description else "") + note
	doc.save()
	return {"name": doc.name, "status": doc.status}


DEFAULT_MINUTES = 15  # length of a call when no end time was given


def _end_after(date, time, minutes=DEFAULT_MINUTES):
	"""(end date, end time) of a call that starts at date and time."""
	end = get_datetime(f"{getdate(date)} {time}") + timedelta(minutes=minutes)
	return str(end.date()), end.strftime("%H:%M:%S")


@frappe.whitelist()
def reschedule_call(name, date, time, reason=None):
	"""Reschedule from the agenda: moves the call, keeps it Scheduled, leaves a comment."""
	if not date or not time:
		frappe.throw(_("Pick the new date and time"))
	_check_upcoming(date, time, _("The new time"))
	doc = frappe.get_doc(CALL_DT, name)
	_check(doc, "write")
	_set_if(doc, "rescheduled_date", doc.start_date)
	if doc.meta.has_field("rescheduled_time"):
		doc.rescheduled_time = doc.start_timing
	# the end moves with the start, so the call keeps its length
	length = 0
	if doc.start_date and doc.start_timing and doc.end_timing:
		old = get_datetime(f"{doc.end_date or doc.start_date} {doc.end_timing}") - get_datetime(f"{doc.start_date} {doc.start_timing}")
		length = old.total_seconds() / 60
	doc.start_date = date
	doc.start_timing = time
	doc.end_date, doc.end_timing = _end_after(date, time, length if length > 0 else DEFAULT_MINUTES)
	doc.status = "Scheduled"
	doc.save()
	msg = _("Rescheduled to {0} {1}").format(frappe.utils.formatdate(date), time)
	if (reason or "").strip():
		msg += " — " + reason.strip()
	doc.add_comment("Comment", msg)
	return {"name": doc.name}


# ===========================================================================
# PART 2 — New call form (Log a call / Schedule a call)
# ===========================================================================
def _party_meta(dt, names):
	"""Title, territory and account manager / prospect owner for Customers or Prospects."""
	if not names:
		return {}
	if dt == "Customer":
		recs = frappe.get_all("Customer", filters={"name": ["in", names]},
			fields=["name", "customer_name as title", "territory", "account_manager as am"])
	else:
		recs = frappe.get_all("Prospect", filters={"name": ["in", names]},
			fields=["name", "company_name as title", "territory", "prospect_owner as am"])
	users = _user_names([r.am for r in recs])
	return {r.name: {"title": r.title or r.name, "territory": r.territory or "", "am_name": users.get(r.am, r.am or "")} for r in recs}


def _related_options():
	f = frappe.get_meta(CALL_DT).get_field("related_to")
	return (f.options or "").split("\n") if f else []


@frappe.whitelist()
def search_parties(txt=None):
	"""Customers and Prospects matching the company name, or a contact's name / phone / email."""
	txt = (txt or "").strip()
	if len(txt) < 2:
		return []
	q = f"%{txt}%"
	found = {"Customer": [], "Prospect": []}
	for c in frappe.get_list("Customer", filters={"disabled": 0}, or_filters=[["customer_name", "like", q], ["name", "like", q]],
			pluck="name", limit_page_length=8):
		found["Customer"].append(c)
	if frappe.db.exists("DocType", "Prospect"):
		for p in frappe.get_list("Prospect", or_filters=[["company_name", "like", q], ["name", "like", q]], pluck="name", limit_page_length=6):
			found["Prospect"].append(p)

	via = {}
	for l in frappe.db.sql("""
		SELECT dl.link_doctype, dl.link_name, c.name AS contact,
			TRIM(CONCAT(IFNULL(c.first_name,''),' ',IFNULL(c.last_name,''))) AS cname
		FROM `tabContact` c
		JOIN `tabDynamic Link` dl ON dl.parent = c.name AND dl.parenttype = 'Contact'
		WHERE dl.link_doctype IN ('Customer','Prospect')
		  AND (c.first_name LIKE %(q)s OR c.last_name LIKE %(q)s OR c.mobile_no LIKE %(q)s
		       OR c.phone LIKE %(q)s OR c.email_id LIKE %(q)s)
		LIMIT 10
	""", {"q": q}, as_dict=True):
		if l.link_name not in found[l.link_doctype]:
			found[l.link_doctype].append(l.link_name)
		via[(l.link_doctype, l.link_name)] = l.cname or l.contact

	out = []
	for dt in ["Customer", "Prospect"]:
		meta = _party_meta(dt, found[dt])
		for n in found[dt]:
			m = meta.get(n)
			if m:
				out.append({"doctype": dt, "name": n, "title": m["title"], "territory": m["territory"],
					"am_name": m["am_name"], "via": via.get((dt, n), "")})
	return out[:12]


@frappe.whitelist()
def get_party_info(doctype, name):
	"""Contacts (phone / email / designation) of a Customer or Prospect, plus its address count."""
	if doctype not in ("Customer", "Prospect"):
		frappe.throw(_("Only Customer or Prospect"))
	meta = _party_meta(doctype, [name]).get(name) or {}
	contacts = frappe.db.sql("""
		SELECT c.name, c.first_name, c.last_name, c.designation, c.mobile_no, c.phone, c.email_id, c.is_primary_contact
		FROM `tabContact` c
		JOIN `tabDynamic Link` dl ON dl.parent = c.name AND dl.parenttype = 'Contact'
		WHERE dl.link_doctype = %(dt)s AND dl.link_name = %(n)s
		ORDER BY c.is_primary_contact DESC, c.modified DESC
	""", {"dt": doctype, "n": name}, as_dict=True)
	addresses = frappe.db.sql("""
		SELECT a.city FROM `tabAddress` a
		JOIN `tabDynamic Link` dl ON dl.parent = a.name AND dl.parenttype = 'Address'
		WHERE dl.link_doctype = %(dt)s AND dl.link_name = %(n)s
	""", {"dt": doctype, "n": name}, as_dict=True)
	return {
		"doctype": doctype, "name": name, "title": meta.get("title", name),
		"territory": meta.get("territory", ""), "am_name": meta.get("am_name", ""),
		"city": next((a.city for a in addresses if a.city), ""), "sites": len(addresses),
		"sales_team": [r["sales_person"] for r in _party_sales_team(doctype, name)],
		"contacts": [{
			"name": c.name,
			"full_name": " ".join([x for x in [c.first_name, c.last_name] if x]) or c.name,
			"designation": c.designation or "",
			"phone": c.mobile_no or c.phone or "",
			"email": c.email_id or "",
			"primary": cint(c.is_primary_contact),
		} for c in contacts],
	}


def _field_options(field):
	f = frappe.get_meta(CALL_DT).get_field(field)
	return [x for x in (f.options or "").split("\n") if x.strip()] if f else []


def _my_sales_person():
	emp = frappe.db.get_value("Employee", {"user_id": frappe.session.user, "status": "Active"}, "name")
	return (emp and frappe.db.get_value("Sales Person", {"employee": emp, "enabled": 1}, "name")) or ""  # team leads are groups


def _party_sales_team(party_dt, party_name):
	"""Sales Team of the customer, copied to its calls. Prospects have none."""
	if party_dt != "Customer" or not party_name:
		return []
	rows = frappe.get_all("Sales Team", filters={"parenttype": "Customer", "parentfield": "sales_team", "parent": party_name},
		fields=["sales_person", "allocated_percentage", "contact_no", "commission_rate", "team_name", "mobile_no", "email_id"], order_by="idx asc")
	return [{k: v for k, v in r.items() if v not in (None, "")} for r in rows]


def _picked_members(picked, party_dt, party_name, keep=()):
	"""Picked contacts of this customer, and new people who are added to it. Returns Contact names. keep: already on the call."""
	own = set(frappe.get_all("Dynamic Link", filters={"parenttype": "Contact", "link_doctype": party_dt, "link_name": party_name}, pluck="parent")) | set(keep)
	out = []
	for m in picked or []:
		if m.get("name"):
			if m["name"] not in own:
				frappe.throw(_("{0} is not a contact of {1}").format(m["name"], party_name))
			out.append(m["name"])
		else:
			if not ((m.get("first") or "").strip() and (m.get("phone") or "").strip()):
				frappe.throw(_("New contact needs a first name and phone no"))
			out.append(_make_contact(m, party_dt, party_name))
	return out


@frappe.whitelist()
def get_company_users():
	"""Everyone of our company with a login (no customer portal users), for the Our team picker."""
	users = frappe.get_all("User", filters={"enabled": 1, "user_type": ["!=", "Website User"], "name": ["not in", ["Administrator", "Guest"]]},
		pluck="name", order_by="full_name asc", limit_page_length=0)
	return _user_cards(users)


@frappe.whitelist()
def get_call_form_defaults():
	"""The login user (call owner) and the choices of the form."""
	return {
		"me": (_user_cards([frappe.session.user]) or [{}])[0],
		"has_outcome_field": _has(CALL_DT, "outcome"),
		"prospect_allowed": "Prospect" in _related_options(),
		# the choices of the two reminder fields, so the form always offers what Call List accepts
		"reminders": _field_options("popup_reminder_time"), "email_reminders": _field_options("email_reminder_time"),
	}


def _default_company():
	return (frappe.defaults.get_user_default("Company")
		or frappe.db.get_single_value("Global Defaults", "default_company")
		or frappe.db.get_value("Company", {}, "name"))


def _make_contact(c, link_dt, link_name, primary=False):
	doc = frappe.new_doc("Contact")
	doc.first_name = (c.get("first") or "").strip()
	doc.last_name = (c.get("last") or "").strip()
	if doc.meta.has_field("designation"):
		doc.designation = (c.get("role") or "").strip()
	if (c.get("phone") or "").strip():
		doc.append("phone_nos", {"phone": c.get("phone").strip(), "is_primary_mobile_no": 1, "is_primary_phone": 1})
	if (c.get("email") or "").strip():
		doc.append("email_ids", {"email_id": c.get("email").strip(), "is_primary": 1})
	doc.append("links", {"link_doctype": link_dt, "link_name": link_name})
	if primary:
		doc.is_primary_contact = 1
	doc.insert()
	return doc.name


def _make_address(p, link_dt, link_name, title):
	a = frappe.new_doc("Address")
	a.address_title = title
	a.address_type = "Billing"
	a.address_line1 = (p.get("addr") or "").strip()
	a.city = (p.get("city") or "").strip()
	a.state = (p.get("state") or "").strip()
	a.pincode = (p.get("pin") or "").strip()
	a.country = "India"
	if a.meta.has_field("gst_category"):
		a.gst_category = "Unregistered"
	a.is_primary_address = 1
	a.append("links", {"link_doctype": link_dt, "link_name": link_name})
	a.insert()
	return a.name


def _make_prospect(np):
	company = (np.get("company") or "").strip()
	if not company:
		frappe.throw(_("Company name is required"))
	if frappe.db.exists("Customer", {"customer_name": company}):
		frappe.throw(_("{0} is already a Customer — pick it from the search instead.").format(company))
	if frappe.db.exists("Prospect", {"company_name": company}):
		frappe.throw(_("{0} is already a Prospect — pick it from the search instead.").format(company))
	p = frappe.new_doc("Prospect")
	p.company_name = company
	p.company = _default_company()
	p.prospect_owner = frappe.session.user
	p.insert()
	return p.name


def _set_val(doc, field, value):
	if value not in (None, "") and doc.meta.has_field(field):
		doc.set(field, value)


def _new_call(d, party_dt, party_name, contact, status, subject, start_date, start_time, end_date=None, end_time=None,
		description="", outcome="", reference=None, reference_to=None):
	call = frappe.new_doc(CALL_DT)
	call.subject = subject
	call.status = status
	call.direction = d.get("direction") or "Outbound"
	call.related_to = party_dt
	call.name1 = party_name
	call.start_date = start_date
	call.start_timing = start_time
	# without an end time Frappe would fill in the current time
	if end_time:
		call.end_date, call.end_timing = end_date or start_date, end_time
	else:
		call.end_date, call.end_timing = _end_after(start_date, start_time)
	call.description = description or ""
	_set_val(call, "custom_date", start_date)
	_set_val(call, "contact", contact)
	_set_val(call, "outcome", outcome)
	# the call owner is doc.owner (the login user). Sales Person: the login user's own, else the first of the customer's Sales Team
	mine = _my_sales_person()
	sales_team = _party_sales_team(party_dt, party_name) or ([{"sales_person": mine, "allocated_percentage": 100}] if mine else [])
	_set_val(call, "custom_sales_person", mine or (sales_team[0]["sales_person"] if sales_team else None))
	for row in sales_team:
		call.append("sales_team", row)
	# who else was on the call: our people (Users) and the customer's people (Contacts)
	if call.meta.has_field(OUR_TEAM_FIELD):
		for user in dict.fromkeys(d.get("our_team") or []):
			call.append(OUR_TEAM_FIELD, {"user": user})
	if call.meta.has_field(MEMBERS_FIELD):
		for c in dict.fromkeys(d.get("customer_members") or []):
			if c != contact:
				call.append(MEMBERS_FIELD, {"reference_doctype": "Contact", "reference_docname": c})
	if reference and reference_to:
		call.reference = reference
		call.reference_to = reference_to
		if reference == "Opportunity":
			_set_val(call, "custom_opportunity", reference_to)
	if status == "Scheduled":
		_set_val(call, "popup_reminder_time", d.get("reminder"))
		_set_val(call, "email_reminder_time", d.get("email_reminder"))
	call.insert()
	return call.name


@frappe.whitelist()
def save_call(data):
	"""Saves the new call (and a new Prospect / Contact / Address if asked, and the follow-up call).
	One request = one transaction: if anything fails, nothing is saved."""
	d = json.loads(data) if isinstance(data, str) else (data or {})
	mode = d.get("mode") or "log"

	if not (d.get("subject") or "").strip():
		frappe.throw(_("Subject is required"))
	if not d.get("start_date") or not d.get("start_time"):
		frappe.throw(_("Date and start time are required"))
	_check_end(d["start_date"], d["start_time"], d.get("end_date"), d.get("end_time"))
	fu = d.get("follow_up")
	if mode == "sch":
		_check_upcoming(d["start_date"], d["start_time"])
	else:
		_check_happened(d["start_date"], d["start_time"])
		if fu and fu.get("date") and fu.get("time"):
			_check_upcoming(fu["date"], fu["time"], _("The follow-up"))

	related = _related_options()
	res = {}
	contact = d.get("contact") or ""
	np = d.get("new_prospect")
	if np:
		if "Prospect" not in related:
			frappe.throw(_("Add 'Prospect' to the options of Call List → Related To (Customize Form) first."))
		if not ((np.get("first") or "").strip() and (np.get("phone") or "").strip()):
			frappe.throw(_("Contact first name and phone no are required"))
		if not ((np.get("addr") or "").strip() and (np.get("city") or "").strip()):
			frappe.throw(_("Address and city are required"))
		party_dt = "Prospect"
		party_name = _make_prospect(np)
		contact = _make_contact(np, "Prospect", party_name, primary=True)
		_make_address(np, "Prospect", party_name, np.get("company"))
		res["prospect"] = party_name
	else:
		party_dt = d.get("party_doctype")
		party_name = d.get("party_name")
		if party_dt not in ("Customer", "Prospect") or not party_name or not frappe.db.exists(party_dt, party_name):
			frappe.throw(_("Pick the customer"))
		if party_dt not in related:
			frappe.throw(_("Add '{0}' to the options of Call List → Related To (Customize Form) first.").format(party_dt))
		nc = d.get("new_contact")
		if nc:
			if not ((nc.get("first") or "").strip() and (nc.get("phone") or "").strip()):
				frappe.throw(_("New contact needs a first name and phone no"))
			contact = _make_contact(nc, party_dt, party_name)
			res["contact_created"] = contact
	if not contact:
		frappe.throw(_("Pick the contact"))

	d["customer_members"] = _picked_members(d.get("customer_team"), party_dt, party_name)

	if mode == "sch":
		status = "Scheduled"
	else:
		if _has(CALL_DT, "outcome") and not d.get("outcome"):
			frappe.throw(_("Pick the outcome"))
		status = "Not Responding" if d.get("outcome") in NOT_REACHED else "Held"

	call_name = _new_call(
		d, party_dt, party_name, contact, status, d.get("subject").strip(),
		d.get("start_date"), d.get("start_time"), d.get("end_date"), d.get("end_time"),
		description=d.get("notes") or "", outcome=d.get("outcome") if mode == "log" else "",
		reference=d.get("rel_dt") or None, reference_to=d.get("rel_name") or None,
	)
	res["call"] = call_name

	if mode != "sch" and fu and fu.get("date") and fu.get("time"):
		res["follow_up"] = _new_call(
			dict(d, direction="Outbound"), party_dt, party_name, contact, "Scheduled",
			(fu.get("subject") or "").strip() or f"Follow-up: {d.get('subject').strip()}",
			fu.get("date"), fu.get("time"), fu.get("date"), None,
			reference=CALL_DT, reference_to=call_name,
		)

	res.update({"party_doctype": party_dt, "party_name": party_name, "contact": contact, "status": status})
	return res



# ===========================================================================
# Bulk actions for ticked rows in the list
# ===========================================================================
@frappe.whitelist()
def bulk_action(names, action):
	names = json.loads(names) if isinstance(names, str) else (names or [])
	if action not in ("cancel", "delete"):
		frappe.throw(_("Unknown action"))
	done, skipped = 0, []
	for n in names[:1000]:
		frappe.db.savepoint("clv3_bulk")
		try:
			if action == "delete":
				frappe.delete_doc(CALL_DT, n)  # checks the user's delete permission
			else:
				doc = frappe.get_doc(CALL_DT, n)
				if doc.status != "Scheduled":
					skipped.append(n)
					continue
				_check(doc, "write")
				doc.status = "Cancelled"
				doc.save()
			done += 1
		except Exception:
			frappe.db.rollback(save_point="clv3_bulk")
			skipped.append(n)
	return {"done": done, "skipped": skipped}



# ===========================================================================
# Customer filter in the list
# ===========================================================================
def _customer_titles(names):
	out = {}
	if not names:
		return out
	for dt in ("Customer", "Prospect"):
		if frappe.db.exists("DocType", dt):
			for n, m in _party_meta(dt, names).items():
				out[n] = m["title"]
	return out


@frappe.whitelist()
def search_call_customers(txt=None, picked=None):
	"""Customers (and Prospects) for the list's Customer filter.
	Empty search = customers with the most recent calls. Search matches name, account manager or territory.
	Ticked ones are always included."""
	txt = (txt or "").strip()
	picked = json.loads(picked) if isinstance(picked, str) else (picked or [])
	found = {"Customer": [], "Prospect": []}

	if not txt:
		seen = 0
		for r in frappe.get_list(CALL_DT, filters={"related_to": ["in", ["Customer", "Prospect"]], "name1": ["is", "set"]},
				fields=["related_to", "name1"], order_by="modified desc", limit_page_length=400):
			if r.name1 not in found[r.related_to]:
				found[r.related_to].append(r.name1)
				seen += 1
				if seen >= 40:
					break
	else:
		q = f"%{txt}%"
		users = frappe.get_all("User", or_filters=[["full_name", "like", q], ["name", "like", q]], pluck="name", limit_page_length=20)
		ors = [["customer_name", "like", q], ["name", "like", q], ["territory", "like", q]]
		if users:
			ors.append(["account_manager", "in", users])
		found["Customer"] = frappe.get_list("Customer", filters={"disabled": 0}, or_filters=ors, pluck="name",
			order_by="customer_name asc", limit_page_length=40)
		if frappe.db.exists("DocType", "Prospect"):
			pors = [["company_name", "like", q], ["territory", "like", q]]
			if users:
				pors.append(["prospect_owner", "in", users])
			found["Prospect"] = frappe.get_list("Prospect", or_filters=pors, pluck="name", limit_page_length=10)

	for n in picked:
		if n not in found["Customer"] and n not in found["Prospect"]:
			dt = "Customer" if frappe.db.exists("Customer", n) else "Prospect"
			found[dt].insert(0, n)

	out = []
	for dt in ("Customer", "Prospect"):
		if not found[dt] or (dt == "Prospect" and not frappe.db.exists("DocType", "Prospect")):
			continue
		meta = _party_meta(dt, found[dt])
		for n in found[dt]:
			m = meta.get(n)
			if m:
				out.append({"doctype": dt, "name": n, "title": m["title"], "am_name": m["am_name"], "territory": m["territory"]})
	return out



# ===========================================================================
# PART 3 — Call page (detail view)
# ===========================================================================
def _linked_by_source(doctype, call, fields):
	"""Records made from this call (Lead / Opportunity / Appointment with custom_source_call)."""
	if not frappe.db.exists("DocType", doctype) or not _has(doctype, "custom_source_call"):
		return []
	try:
		return frappe.get_list(doctype, filters={"custom_source_call": call}, fields=fields, order_by="creation desc", limit_page_length=20)
	except Exception:
		return []


# Our people who joined the call (Table MultiSelect of Users). sales_team is the sales team of the customer.
OUR_TEAM_FIELD = "our_team"

# Customer people who joined the call.
# Child table of Contacts (Frappe's standard "Event Participants").
MEMBERS_FIELD = "custom_customer_members"


def _customer_members(doc):
	return [r.reference_docname for r in (doc.get(MEMBERS_FIELD) or []) if r.reference_doctype == "Contact" and r.reference_docname]


def _contact_cards(names):
	if not names:
		return []
	info = {c.name: c for c in frappe.get_all("Contact", filters={"name": ["in", names]},
		fields=["name", "first_name", "last_name", "designation", "mobile_no", "phone"])}
	return [{
		"name": n,
		"full_name": " ".join([x for x in [info[n].first_name, info[n].last_name] if x]) or n,
		"designation": info[n].designation or "",
		"phone": info[n].mobile_no or info[n].phone or "",
	} for n in names if n in info]


def _user_cards(users):
	"""Name of the User; designation and mobile of the Employee with that login."""
	if not users:
		return []
	info = {u.name: u for u in frappe.get_all("User", filters={"name": ["in", users]}, fields=["name", "full_name", "mobile_no"], limit_page_length=0)}
	emp = {e.user_id: e for e in frappe.get_all("Employee", filters={"user_id": ["in", users]}, fields=["user_id", "designation", "cell_number"], limit_page_length=0)}
	out = []
	for n in users:
		if n in info:
			e = emp.get(n) or {}
			out.append({"name": n, "full_name": info[n].full_name or n, "designation": e.get("designation") or "",
				"phone": e.get("cell_number") or info[n].mobile_no or ""})
	return out


@frappe.whitelist()
def get_call_detail(name):
	doc = frappe.get_doc(CALL_DT, name)
	_check(doc, "read")
	g = doc.get

	# customer
	party = {"doctype": doc.related_to or "", "name": doc.name1 or "", "title": doc.name1 or "", "am_name": "", "territory": "", "open_opps": 0}
	if doc.related_to in ("Customer", "Prospect") and doc.name1:
		m = _party_meta(doc.related_to, [doc.name1]).get(doc.name1) or {}
		party.update({"title": m.get("title", doc.name1), "am_name": m.get("am_name", ""), "territory": m.get("territory", "")})
		try:
			party["open_opps"] = frappe.db.count("Opportunity", {"party_name": doc.name1, "status": ["not in", ["Lost", "Closed", "Converted"]]})
		except Exception:
			party["open_opps"] = 0
	elif doc.related_to and doc.name1:
		party["title"] = _party_names([doc]).get((doc.related_to, doc.name1)) or doc.name1

	# contact
	contact = {}
	cname = g("contact") or (doc.name1 if doc.related_to == "Contact" else None)
	if not cname and doc.related_to == "Customer" and doc.name1:
		cname = frappe.db.get_value("Customer", doc.name1, "customer_primary_contact")
	if cname and frappe.db.exists("Contact", cname):
		c = frappe.db.get_value("Contact", cname, ["name", "first_name", "last_name", "designation", "mobile_no", "phone", "email_id"], as_dict=True)
		contact = {"name": c.name, "full_name": " ".join([x for x in [c.first_name, c.last_name] if x]) or c.name,
			"designation": c.designation or "", "phone": c.mobile_no or c.phone or "", "email": c.email_id or ""}
	contacts = []
	if doc.related_to in ("Customer", "Prospect") and doc.name1:
		contacts = (get_party_info(doc.related_to, doc.name1) or {}).get("contacts", [])

	# people
	our_members = _user_cards([r.user for r in (g(OUR_TEAM_FIELD) or []) if r.user])
	owner_card = (_user_cards([doc.owner]) or [{}])[0]
	owner_name = owner_card.get("full_name") or doc.owner

	# linked records
	linked = []
	for c in frappe.get_list(CALL_DT, filters={"reference": CALL_DT, "reference_to": doc.name},
			fields=["name", "subject", "status", "start_date", "start_timing", "owner"],
			order_by="start_date asc", limit_page_length=20):
		linked.append({"kind": "call", "doctype": CALL_DT, "name": c.name, "title": c.subject or c.name, "status": c.status,
			"date": str(c.start_date or ""), "time": str(c.start_timing or ""), "who": _user_names([c.owner]).get(c.owner, c.owner)})
	for l in _linked_by_source("Lead", doc.name, ["name", "lead_name", "company_name", "status"]):
		linked.append({"kind": "lead", "doctype": "Lead", "name": l.name, "title": l.company_name or l.lead_name or l.name, "status": l.status or ""})
	for o in _linked_by_source("Opportunity", doc.name, ["name", "party_name", "status"]):
		linked.append({"kind": "opp", "doctype": "Opportunity", "name": o.name, "title": o.party_name or o.name, "status": o.status or ""})
	for a in _linked_by_source("Appointment", doc.name, ["name", "scheduled_time", "status"]):
		linked.append({"kind": "apt", "doctype": "Appointment", "name": a.name, "title": str(a.get("scheduled_time") or ""), "status": a.get("status") or ""})
	if doc.reference and doc.reference_to and not (doc.reference == CALL_DT and any(x["name"] == doc.reference_to for x in linked)):
		linked.insert(0, {"kind": "source", "doctype": doc.reference, "name": doc.reference_to, "title": _("This call was made from it"), "status": ""})

	# last calls with this customer
	hist = []
	if doc.related_to and doc.name1:
		fields = ["name", "subject", "status", "start_date"] + (["outcome"] if _has(CALL_DT, "outcome") else [])
		for h in frappe.get_list(CALL_DT, filters={"related_to": doc.related_to, "name1": doc.name1}, fields=fields,
				order_by="start_date desc, creation desc", limit_page_length=5):
			hist.append({"name": h.name, "subject": h.subject or h.name, "status": h.status, "date": str(h.start_date or ""),
				"outcome": h.get("outcome") or "", "this": h.name == doc.name})

	return {
		"name": doc.name, "subject": doc.subject or "", "status": doc.status or "", "direction": doc.direction or "Outbound",
		"outcome": g("outcome") or "", "notes": _html_to_text(doc.description),
		"start_date": str(doc.start_date or ""), "start_time": str(doc.start_timing or ""),
		"end_date": str(doc.end_date or ""), "end_time": str(doc.end_timing or ""), "minutes": _minutes(doc),
		"reminder": g("popup_reminder_time") or "", "email_reminder": g("email_reminder_time") or "",
		"owner": doc.owner, "owner_name": owner_name, "created": str(doc.creation),
		"call_owner": owner_name, "owner_card": owner_card, "others": [m["full_name"] for m in our_members],
		"sales_team": [r.sales_person for r in (doc.get("sales_team") or []) if r.sales_person],
		"our_members": our_members, "customer_members": _contact_cards(_customer_members(doc)),
		"reference": doc.reference or "", "reference_to": doc.reference_to or "",
		"party": party, "contact": contact, "contacts": contacts,
		"linked": linked, "history": hist, "activities": _call_activities(doc),
		"can_write": _can(doc, "write"),
		"has_outcome": _has(CALL_DT, "outcome"),
	}


@frappe.whitelist()
def update_call(name, data):
	"""Edit on the call page: subject, direction, outcome, notes, date and times, contact, our team, customer team."""
	d = json.loads(data) if isinstance(data, str) else (data or {})
	doc = frappe.get_doc(CALL_DT, name)
	_check(doc, "write")
	if "subject" in d:
		if not (d.get("subject") or "").strip():
			frappe.throw(_("Subject is required"))
		doc.subject = d["subject"].strip()
	for k, f in (("direction", "direction"), ("start_date", "start_date"), ("start_time", "start_timing"), ("end_time", "end_timing")):
		if d.get(k):
			doc.set(f, d[k])
	if d.get("start_date"):
		doc.end_date = d["start_date"]
	if "notes" in d:
		doc.description = d.get("notes") or ""
	if "outcome" in d and doc.meta.has_field("outcome") and doc.status != "Scheduled":
		doc.outcome = d.get("outcome") or ""
		if doc.status in ("Held", "Not Responding") and d.get("outcome"):
			doc.status = "Not Responding" if d["outcome"] in NOT_REACHED else "Held"
	_update_people(doc, d)
	doc.save()
	return {"name": doc.name}


def _update_people(doc, d):
	"""contact = one {name} or new person, customer_team = list of them, our_team = list of Users. Only what is sent changes."""
	if "our_team" in d:
		_no_field(doc, OUR_TEAM_FIELD)
		want = list(dict.fromkeys(u for u in d.get("our_team") or [] if u))
		had = [r.user for r in doc.get(OUR_TEAM_FIELD)]
		new = [u for u in want if u not in had]
		ok = frappe.get_all("User", filters={"name": ["in", new], "enabled": 1, "user_type": ["!=", "Website User"]}, pluck="name") if new else []
		for u in new:
			if u not in ok:
				frappe.throw(_("{0} is not an active user of our company").format(u))
		doc.set(OUR_TEAM_FIELD, [r for r in doc.get(OUR_TEAM_FIELD) if r.user in want])
		for u in new:
			doc.append(OUR_TEAM_FIELD, {"user": u})
		_renumber(doc, OUR_TEAM_FIELD)

	if "contact" not in d and "customer_team" not in d:
		return
	if doc.related_to not in ("Customer", "Prospect") or not doc.name1:
		frappe.throw(_("Contacts can only be changed on a call with a customer"))
	_no_field(doc, MEMBERS_FIELD)
	had = _customer_members(doc)
	if "contact" in d:
		_no_field(doc, "contact")
		picked = _picked_members([d["contact"]] if d.get("contact") else [], doc.related_to, doc.name1, keep=[doc.contact] if doc.contact else [])
		if not picked:
			frappe.throw(_("Pick the contact"))
		doc.contact = picked[0]
	want = _picked_members(d.get("customer_team"), doc.related_to, doc.name1, keep=had) if "customer_team" in d else had
	want = [c for c in dict.fromkeys(want) if c != doc.get("contact")]  # the person spoken to is not listed twice
	doc.set(MEMBERS_FIELD, [r for r in doc.get(MEMBERS_FIELD) if r.reference_doctype != "Contact" or r.reference_docname in want])
	for c in want:
		if c not in had:
			doc.append(MEMBERS_FIELD, {"reference_doctype": "Contact", "reference_docname": c})
	_renumber(doc, MEMBERS_FIELD)


def _renumber(doc, field):
	for i, r in enumerate(doc.get(field), 1):
		r.idx = i


def _no_field(doc, field):
	if not doc.meta.has_field(field):
		frappe.throw(_("Field {0} is missing on Call List").format(field))


@frappe.whitelist()
def cancel_call(name):
	doc = frappe.get_doc(CALL_DT, name)
	_check(doc, "write")
	doc.status = "Cancelled"
	doc.save()
	return {"name": doc.name}


@frappe.whitelist()
def add_follow_up(name, date, time, subject=None):
	"""＋ Follow-up call: a new Scheduled call for the same customer and contact, linked to this one."""
	if not date or not time:
		frappe.throw(_("Pick the date and time"))
	_check_upcoming(date, time, _("The follow-up"))
	src = frappe.get_doc(CALL_DT, name)
	_check(src, "read")
	d = {"direction": "Outbound", "customer_members": _customer_members(src),
		"our_team": [r.user for r in (src.get(OUR_TEAM_FIELD) or []) if r.user]}
	new = _new_call(d, src.related_to, src.name1, src.get("contact"), "Scheduled",
		(subject or "").strip() or _("Follow up: {0}").format(src.subject or ""), date, time, date, None,
		reference=CALL_DT, reference_to=src.name)
	return {"name": new}


# ===========================================================================
# Activity tab of the call page (same model as quote-list-v3)
# Notes = CRM Note rows, Calls = Call List, Appointments, Tasks (all linked by reference), Comments, Audit log
# ===========================================================================
def _html_to_text(value):
	text = re.sub(r"(?i)<br\s*/?>|</(p|div|li)>", "\n", value or "")
	return html.unescape(strip_html(text)).strip()


def _text_to_html(value):
	return frappe.utils.escape_html((value or "").strip()).replace("\n", "<br>")


def _call_activities(doc):
	ref = {"reference": CALL_DT, "reference_to": doc.name}
	items = []

	def add(kind, r, title, body, when, by, pending, chips=(), **extra):
		items.append({"type": kind, "id": r.name, "title": title, "body": body, "when": str(when or r.creation), "by": by or "",
			"pending": bool(pending), "chips": [c for c in chips if c], **extra})

	for n in frappe.get_all("CRM Note", filters={"parenttype": CALL_DT, "parent": doc.name}, fields=["name", "note", "added_by", "added_on", "creation"]):
		add("Note", n, _("Note"), _html_to_text(n.note), n.added_on, n.added_by, False)

	for a in frappe.get_all("Appointment", filters=ref, order_by="creation desc", limit_page_length=100, fields=["name", "subject", "status",
			"customer_details", "scheduled_time", "customer_name", "customer_phone_number", "customer_email", "owner", "creation"]):
		add("Appointment", a, a.subject or _("Appointment"), _html_to_text(a.customer_details), a.scheduled_time, a.owner, a.status != "Closed",
			[a.customer_name, a.customer_phone_number, a.customer_email], phone=a.customer_phone_number or "", email=a.customer_email or "")

	for t in frappe.get_all("Task", filters=ref, order_by="creation desc", limit_page_length=100, fields=["name", "subject", "status", "priority",
			"exp_end_date", "description", "owner", "creation"]):
		add("Task", t, t.subject or _("Task"), _html_to_text(t.description), t.exp_end_date, t.owner, t.status not in ("Completed", "Cancelled"),
			[f"{t.priority} priority" if t.priority else "", t.status], doctype="Task", priority=t.priority or "Medium", due=str(t.exp_end_date or ""))
	# simple to-dos added on the call before this tab used Tasks
	for t in frappe.get_all("ToDo", filters={"reference_type": CALL_DT, "reference_name": doc.name, "status": ["!=", "Cancelled"]},
			fields=["name", "description", "status", "date", "allocated_to", "owner", "creation"]):
		add("Task", t, _html_to_text(t.description) or _("To do"), "", t.date, t.allocated_to or t.owner, t.status == "Open", [_("To do")], doctype="ToDo", due=str(t.date or ""))

	for c in frappe.get_all("Comment", filters={"reference_doctype": CALL_DT, "reference_name": doc.name, "comment_type": "Comment"},
			fields=["name", "content", "owner", "creation"], order_by="creation desc", limit_page_length=100):
		add("Comment", c, "", _html_to_text(c.content), c.creation, c.owner, False,
			mentions=[html.unescape(m) for m in re.findall(r'data-value="([^"]*)"', c.content or "")])

	audit = _call_audit(doc)
	names = _user_names([x["by"] for x in items + audit])
	for x in items + audit:
		x["by_name"] = names.get(x["by"], x["by"])
		if x.get("type") == "Comment":
			x["title"] = _("{0} commented").format(x["by_name"])
	return {"items": items, "audit": audit}


def _call_audit(doc):
	"""Field changes (Version), shares / assignments / attachments (Comment) and the creation of the call, newest first."""
	meta = frappe.get_meta(CALL_DT)
	row_label = {"sales_team": "sales_person", OUR_TEAM_FIELD: "user", MEMBERS_FIELD: "reference_docname"}

	def short(v):
		text = _html_to_text(str(v)) if v not in (None, "") else ""
		return text[:140] + "…" if len(text) > 140 else text

	page_label = {OUR_TEAM_FIELD: _("In call member"), MEMBERS_FIELD: _("Customer member")}  # same names as on the page

	def label(field):
		if field in page_label:
			return page_label[field]
		return _(meta.get_label(field) or field) if meta.has_field(field) else field

	out = []
	for v in frappe.get_all("Version", filters={"ref_doctype": CALL_DT, "docname": doc.name}, fields=["data", "owner", "creation"],
			order_by="creation desc", limit_page_length=200):
		data = json.loads(v.data or "{}")
		lines = [{"label": label(f), "old": short(old), "new": short(new)} for f, old, new in data.get("changed") or []]
		# re-saved child rows are logged as removed + added: show only real differences
		rows = {k: [(t, r.get(row_label[t])) for t, r in data.get(k) or [] if t in row_label and r.get(row_label[t])] for k in ("removed", "added")}
		users = _user_names([who for k in rows for t, who in rows[k] if t == OUR_TEAM_FIELD])
		rows = {k: [(t, users.get(who, who) if t == OUR_TEAM_FIELD else who) for t, who in rows[k]] for k in rows}
		lines += [{"label": label(t), "old": who, "new": ""} for t, who in rows["removed"] if (t, who) not in rows["added"]]
		lines += [{"label": label(t), "old": "", "new": who} for t, who in rows["added"] if (t, who) not in rows["removed"]]
		lines = [x for x in lines if x["old"] or x["new"]]
		if lines:
			out.append({"kind": "Updated", "subject": _("updated the call"), "lines": lines, "by": v.owner, "at": str(v.creation)})
	subjects = {"Shared": _("shared the call"), "Assigned": _("assigned the call"), "Attachment": _("changed an attachment"), "Info": _("updated the call")}
	for c in frappe.get_all("Comment", filters={"reference_doctype": CALL_DT, "reference_name": doc.name, "comment_type": ["in", list(subjects)]},
			fields=["comment_type", "content", "owner", "creation"], limit_page_length=50):
		out.append({"kind": c.comment_type, "subject": subjects[c.comment_type], "lines": [{"text": short(c.content)}] if c.content else [], "by": c.owner, "at": str(c.creation)})
	out.append({"kind": "Created", "subject": _("created this call"), "lines": [], "by": doc.owner, "at": str(doc.creation)})
	return sorted(out, key=lambda x: x["at"], reverse=True)


def _call_for_activity(name, ptype="write"):
	doc = frappe.get_doc(CALL_DT, name)
	_check(doc, ptype)
	return doc


def _linked_activity(doctype, doc_id, call):
	"""An activity record, only if it belongs to this call."""
	d = frappe.get_doc(doctype, doc_id)
	link = {"CRM Note": ("parenttype", "parent"), "ToDo": ("reference_type", "reference_name")}.get(doctype, ("reference", "reference_to"))
	if (d.get(link[0]), d.get(link[1])) != (CALL_DT, call):
		frappe.throw(_("{0} {1} is not linked to this call").format(_(doctype), doc_id))
	return d


@frappe.whitelist()
def get_activity_users():
	return frappe.get_all("User", filters={"enabled": 1, "user_type": "System User"}, fields=["name", "full_name"], order_by="full_name asc", limit_page_length=0)


@frappe.whitelist()
def save_call_activity(name, kind, data, doc_id=None):
	"""Add or edit a Note, Appointment, Task or Comment from the Activity tab."""
	d = json.loads(data) if isinstance(data, str) else (data or {})
	text = (d.get("text") or "").strip()
	if not text:
		frappe.throw(_("Please fill in the first field"))
	if kind == "Comment":
		from frappe.desk.form.utils import add_comment

		call = _call_for_activity(name, "read")
		content = _text_to_html(text)
		for u in frappe.get_all("User", filters={"name": ["in", d.get("mentions") or [""]], "enabled": 1}, fields=["name", "full_name"]):
			who = frappe.utils.escape_html(u.full_name or u.name)
			content = content.replace("@" + who, f'<span class="mention" data-id="{frappe.utils.escape_html(u.name)}" data-value="{who}" data-denotation-char="@">@{who}</span>')
		return {"name": add_comment(CALL_DT, call.name, content, frappe.session.user, frappe.utils.get_fullname()).name}

	call = _call_for_activity(name)
	users = [{"user": u} for u in dict.fromkeys(d.get("users") or []) if u]
	body = (d.get("body") or "").strip()
	when = f"{d.get('date')} {d.get('time') or '00:00'}:00" if d.get("date") else None

	if kind == "Note":
		doc = _linked_activity("CRM Note", doc_id, call.name) if doc_id else frappe.get_doc({"doctype": "CRM Note", "parenttype": CALL_DT,
			"parentfield": "notes", "parent": call.name, "added_by": frappe.session.user, "added_on": now_datetime()})
		doc.note = _text_to_html(text)
	elif kind == "Task":
		if not doc_id and not users:
			frappe.throw(_("Pick who the task is assigned to"))
		doc = _linked_activity("Task", doc_id, call.name) if doc_id else frappe.get_doc({"doctype": "Task", "status": "Open",
			"reference": CALL_DT, "reference_to": call.name})
		doc.update({"subject": text, "priority": d.get("priority") or "Medium", "exp_end_date": when})
		if body != _html_to_text(doc.description):  # leave a formatted description alone unless it was edited
			doc.description = _text_to_html(body)
		if users:
			doc.set("custom_users", users)
	elif kind == "Appointment":
		if not when or not d.get("time"):
			frappe.throw(_("Pick the date and time"))
		if not (d.get("email") or "").strip():
			frappe.throw(_("Customer email is required"))
		if doc_id:
			doc = _linked_activity("Appointment", doc_id, call.name)
		else:
			# without a customer the Appointment stays Unverified and mails the customer to confirm
			if not call.related_to or not call.name1:
				frappe.throw(_("This call has no customer"))
			doc = frappe.get_doc({"doctype": "Appointment", "status": "Open", "appointment_with": call.related_to, "party": call.name1,
				"customer_name": _party_names([call]).get((call.related_to, call.name1)) or call.name1, "reference": CALL_DT, "reference_to": call.name})
		doc.update({"subject": text, "scheduled_time": when, "customer_details": body, "customer_email": d["email"].strip(),
			"customer_phone_number": (d.get("phone") or "").strip()})
		if users:
			doc.set("custom_participants", users)
	else:
		frappe.throw(_("Unknown activity"))
	# allowed because the user can edit this call (same as quote-list-v3)
	doc.save(ignore_permissions=True)
	return {"name": doc.name}


@frappe.whitelist()
def get_activity_people(name, kind, doc_id):
	"""Users on a Task / Appointment, for its edit form."""
	_call_for_activity(name, "read")
	doc = _linked_activity(kind, doc_id, name)
	return [r.user for r in doc.get("custom_users" if kind == "Task" else "custom_participants") or [] if r.user]


@frappe.whitelist()
def toggle_call_task(name, doctype, doc_id):
	_call_for_activity(name)
	if doctype not in ("Task", "ToDo"):
		frappe.throw(_("Unknown activity"))
	doc = _linked_activity(doctype, doc_id, name)
	done = "Completed" if doctype == "Task" else "Closed"
	doc.status = "Open" if doc.status in ("Completed", "Closed", "Cancelled") else done
	doc.save(ignore_permissions=True)
	return {"status": doc.status}
