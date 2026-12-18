import frappe
from frappe.utils import add_days, add_months, add_years, cint, flt, getdate, nowdate

# Roles that get the strict Own / Hierarchy / Team / Global / Share visibility
SALES_RESTRICTED_OPP_ROLES = {"Sales User", "Sales Manager"}


# ---------------------------------------------------------------- period range
# Same logic as the COF Report / COF Summary pages.

def _fy_start(d):
	"""Indian financial year starts on 1 April."""
	return getdate(f"{d.year if d.month >= 4 else d.year - 1}-04-01")


def _period_range(period, today, from_date=None, to_date=None):
	"""This / Last / Next + week / month / quarter / year (quarter and year follow the FY), or Custom."""
	if period == "Custom" and from_date and to_date:
		return getdate(from_date), getdate(to_date)
	if period == "All time":
		return getdate("2000-01-01"), getdate("2100-12-31")
	which, _, unit = (period or "This month").partition(" ")
	k = {"Last": -1, "Next": 1}.get(which, 0)
	if unit == "week":  # Monday to Sunday
		start = getdate(add_days(today, -today.weekday() + 7 * k))
		return start, getdate(add_days(start, 6))
	if unit == "month":
		start = getdate(add_months(today.replace(day=1), k))
		return start, getdate(add_days(add_months(start, 1), -1))
	fy = _fy_start(today)
	if unit == "quarter":
		months_in = (today.year - fy.year) * 12 + today.month - fy.month
		start = getdate(add_months(fy, (months_in // 3) * 3 + 3 * k))
		return start, getdate(add_days(add_months(start, 3), -1))
	start = getdate(add_years(fy, k))  # year = financial year
	return start, getdate(add_days(add_years(start, 1), -1))


# ---------------------------------------------------------------- opportunity permissions
# Same rules as the Opp List v3 page, so users see the same opportunities here.

def _employee_of(user):
	return frappe.db.get_value("Employee", {"user_id": user, "status": "Active"}, "name") \
		or frappe.db.get_value("Employee", {"user_id": user}, "name")


def _boss_chain(emp):
	out, p, n = [], frappe.db.get_value("Employee", emp, "reports_to") if emp else None, 0
	while p and n < 60:
		out.append(p)
		p = frappe.db.get_value("Employee", p, "reports_to")
		n += 1
	return out


def _people_below(emp):
	"""User ids of everyone reporting to this employee, directly or indirectly."""
	out = []
	if not emp:
		return out
	lvl, n = [emp], 0
	while lvl and n < 30:
		rows = frappe.get_all("Employee", filters={"reports_to": ["in", lvl]}, fields=["name", "user_id"], limit_page_length=0)
		out += [r.user_id for r in rows if r.user_id]
		lvl = [r.name for r in rows]
		n += 1
	return out


def _allowed_sales_persons(user):
	"""Sales persons this user may see: None = all (full Opportunity access), else a list.

	Same rule as the COF Report: the user's own Sales Person, everyone below it in the
	Sales Person tree, and the Sales Persons of employees who report to the user.
	"""
	if _get_opp_role_policy(user) in ("bypass", "role_all"):
		return None
	emp = _employee_of(user)
	if not emp:
		return []
	names = set()
	for sp in frappe.get_all("Sales Person", filters={"employee": emp}, fields=["name", "lft", "rgt"]):
		names.update(frappe.get_all("Sales Person", filters={"lft": [">=", sp.lft], "rgt": ["<=", sp.rgt]}, pluck="name"))
	below_users = _people_below(emp)
	if below_users:
		emps = frappe.get_all("Employee", filters={"user_id": ["in", below_users]}, pluck="name")
		if emps:
			names.update(frappe.get_all("Sales Person", filters={"employee": ["in", emps]}, pluck="name"))
	return sorted(names)


def _find_field(meta, label=None, prefix=None, link=None):
	for df in meta.fields:
		if label and (df.label or "").strip().lower() == label:
			return df.fieldname
	for df in meta.fields:
		if prefix and (df.label or "").strip().lower().startswith(prefix):
			return df.fieldname
	if link:
		for df in meta.fields:
			if df.fieldtype == "Link" and df.options == link:
				return df.fieldname
	return None


def _team_fields():
	"""Fieldnames on Team / its members table (they are picked by label, as on the SaleIQ Team page)."""
	tm = frappe.get_meta("Team")
	tf = tm.get_field("team_members")
	if not tf:
		return None
	cm = frappe.get_meta(tf.options)
	f = frappe._dict(
		lead=_find_field(tm, label="team lead", link="Employee"),
		follow=_find_field(tm, prefix="follow"),
		child=tf.options,
		user=_find_field(cm, label="user", link="User"),
	)
	return f if f.lead and f.user else None


def _user_teams(user, emp):
	"""Active teams the person is in (lead, added by hand, below the lead), plus sub-teams of teams they lead."""
	try:
		F = _team_fields()
	except Exception:
		return []
	if not F:
		return []
	fields = ["name", "parent_team", F.lead] + ([F.follow] if F.follow else [])
	teams = frappe.get_all("Team", filters={"is_active": 1}, fields=fields, limit_page_length=0)
	hand = set(frappe.get_all(F.child, filters={"parenttype": "Team", "parentfield": "team_members", F.user: user}, pluck="parent"))
	chain = _boss_chain(emp)
	out = {}
	for t in teams:
		if emp and t.get(F.lead) == emp:
			out[t.name] = "lead"
		elif t.name in hand:
			out[t.name] = "added by hand"
		elif F.follow and t.get(F.follow) and t.get(F.lead) and t.get(F.lead) in chain:
			out[t.name] = "below the lead"
	kids = {}
	for t in teams:
		kids.setdefault(t.parent_team, []).append(t.name)
	for t, how in list(out.items()):
		if how != "lead":
			continue
		stack = list(kids.get(t, []))
		while stack:
			k = stack.pop()
			if k not in out:
				out[k] = "lead of a parent team"
				stack.extend(kids.get(k, []))
	return list(out.keys())


def _get_opp_role_policy(user):
	"""bypass / block / role_all / role_own / sales_restricted, from Role Permission Manager."""
	if not user or user == "Guest":
		return "block"
	roles = set(frappe.get_roles(user))
	if user == "Administrator" or "System Manager" in roles:
		return "bypass"
	table = "Custom DocPerm" if frappe.db.exists("Custom DocPerm", {"parent": "Opportunity"}) else "DocPerm"
	rows = frappe.get_all(
		table,
		filters={"parent": "Opportunity", "permlevel": 0, "read": 1},
		fields=["role", "if_owner"],
		limit_page_length=0,
	)
	matched = [r for r in rows if r.role in roles]
	if not matched:
		return "block"
	non_sales = [r for r in matched if r.role not in SALES_RESTRICTED_OPP_ROLES]
	if non_sales:
		return "role_all" if any(not cint(r.if_owner) for r in non_sales) else "role_own"
	return "sales_restricted"


def _opp_company_perm_sql(user, t):
	"""SQL condition for the user's Company User Permissions, if any are set."""
	try:
		comps = [p.get("doc") for p in frappe.defaults.get_user_permissions(user).get("Company", []) if p.get("doc")]
		if comps:
			return f"(ifnull({t}.company, '') = '' OR {t}.company in ({', '.join(frappe.db.escape(c) for c in comps)}))"
	except Exception:
		pass
	return ""


def get_user_opportunity_permission(user):
	"""SQL condition limiting `tabOpportunity` to what the user may see ("" = everything, "1=0" = nothing)."""
	if not user or user == "Administrator":
		return ""

	cache_key = f"opp_profit_report_perm_{user}"
	try:
		cached = frappe.cache().get_value(cache_key)
		if cached is not None:
			return cached
	except Exception:
		pass

	mode = _get_opp_role_policy(user)
	t = "`tabOpportunity`"
	esc = frappe.db.escape

	if mode == "bypass":
		cond = ""
	elif mode == "block":
		cond = "1=0"
	elif mode == "role_all":
		cond = _opp_company_perm_sql(user, t)
	elif mode == "role_own":
		user_json = "%" + frappe.as_json(user) + "%"
		cond = (
			f"({t}.owner = {esc(user)} OR ifnull({t}.opportunity_owner, '') = {esc(user)} "
			f"OR {t}._assign like {esc(user_json)})"
		)
		comp_sql = _opp_company_perm_sql(user, t)
		if comp_sql:
			cond += f" AND {comp_sql}"
	else:
		emp = _employee_of(user)
		user_json = "%" + frappe.as_json(user) + "%"
		ors = [
			# 1. Own record (owner, opportunity owner, or assigned to)
			f"{t}.owner = {esc(user)}",
			f"ifnull({t}.opportunity_owner, '') = {esc(user)}",
			f"{t}._assign like {esc(user_json)}",
		]

		# 2. People reporting to this user, directly or indirectly
		below = _people_below(emp)
		if below:
			below_sql = ", ".join(esc(u) for u in below)
			ors.append(f"({t}.owner in ({below_sql}) or {t}.opportunity_owner in ({below_sql}))")

		# 3. Team visibility
		teams = _user_teams(user, emp) if emp else []
		if teams:
			teams_sql = ", ".join(esc(x) for x in teams)
			ors.append(
				f"(ifnull({t}.siq_visibility, 'Private') = 'Team' and exists ("
				f"select 1 from `tabSaleIQ Record Team` srt where srt.parent = {t}.name"
				f" and srt.parenttype = 'Opportunity' and srt.team in ({teams_sql})))"
			)

		# 4. Global visibility
		ors.append(f"ifnull({t}.siq_visibility, 'Private') = 'Global'")

		# 5. Explicit shares
		ors.append(
			f"{t}.name in (select ds.share_name from `tabDocShare` ds "
			f"where ds.share_doctype = 'Opportunity' and ds.`read` = 1 "
			f"and (ds.user = {esc(user)} or ds.everyone = 1))"
		)

		cond = "(" + " OR ".join(ors) + ")"
		comp_sql = _opp_company_perm_sql(user, t)
		if comp_sql:
			cond += f" AND {comp_sql}"

	try:
		frappe.cache().set_value(cache_key, cond, expires_in_sec=180)
	except Exception:
		pass
	return cond


# ---------------------------------------------------------------- report


def _orc_amount(row):
	"""ORC commission for one Opportunity Item.

	Unit Rate -> rate_value x qty, Value -> rate_value as a fixed amount.
	Only counted when the ORC checkbox is ticked.
	"""
	if not row.get("orc"):
		return 0.0
	rate_value = flt(str(row.get("rate_value") or "0").replace(",", "").strip())
	if (row.get("commission_type") or "").strip() == "Unit Rate":
		return rate_value * flt(row.get("qty"))
	return rate_value


@frappe.whitelist()
def get_profit_report_data(period="This month", from_date=None, to_date=None, sales_person=None, deal_type=None, status=None, customer=None):
	"""Item-level rows for the Opportunity Profit Report page.

	Profit = Net (amount) - SPQ cost (spq_amount) - ORC commission.
	period: same options as the COF Report (This/Last/Next week, month, quarter, year; All time; Custom).
	Closing date of each item row (used for the period, sorting and the Closing column):
	item Expected Date first, else the Opportunity's Expected Closing, else the Opportunity date.
	"""
	if not frappe.has_permission("Opportunity", "read"):
		frappe.throw(frappe._("Not permitted to view Opportunities"), frappe.PermissionError)

	if period == "Custom" and not (from_date and to_date):
		period = "This month"
	frm, to = _period_range(period or "This month", getdate(nowdate()), from_date, to_date)
	if frm > to:
		frappe.throw(frappe._("From date must be before To date"))
	start, end = str(frm), str(to)

	conditions = [
		"`tabOpportunity`.docstatus < 2",
		"COALESCE(oi.expected_date, `tabOpportunity`.expected_closing, `tabOpportunity`.transaction_date) BETWEEN %(start)s AND %(end)s",
	]
	params = {"start": start, "end": end}

	user = frappe.session.user
	perm = get_user_opportunity_permission(user)
	if perm:
		conditions.append(perm)

	# Sales person access: same rule as the COF Report (own Sales Person + everyone below)
	allowed = _allowed_sales_persons(user)  # None = every sales person
	if sales_person and allowed is not None and sales_person not in allowed:
		sales_person = "__no_access__"  # never let the filter reach someone outside the team
	if sales_person:
		conditions.append("`tabOpportunity`.custom_sales_person = %(sales_person)s")
		params["sales_person"] = sales_person
	elif allowed is not None:
		# an opportunity with no sales person counts only if the user created / owns it
		params["acc_user"] = user
		no_sp = (
			"(ifnull(`tabOpportunity`.custom_sales_person, '') = '' AND "
			"(`tabOpportunity`.owner = %(acc_user)s OR ifnull(`tabOpportunity`.opportunity_owner, '') = %(acc_user)s))"
		)
		if allowed:
			params["acc_sp"] = tuple(allowed)
			conditions.append(f"(`tabOpportunity`.custom_sales_person IN %(acc_sp)s OR {no_sp})")
		else:
			conditions.append(no_sp)
	if status:
		conditions.append("`tabOpportunity`.custom_status = %(status)s")
		params["status"] = status
	if deal_type:
		conditions.append("oi.opportunity_type = %(deal_type)s")
		params["deal_type"] = deal_type

	rows = frappe.db.sql(
		f"""
		SELECT
			`tabOpportunity`.name AS opportunity,
			COALESCE(NULLIF(`tabOpportunity`.customer_name, ''), `tabOpportunity`.party_name) AS customer,
			`tabOpportunity`.custom_status AS status,
			`tabOpportunity`.custom_sales_person AS sales_person,
			`tabOpportunity`.expected_closing,
			`tabOpportunity`.transaction_date,
			oi.expected_date AS item_expected_date,
			COALESCE(oi.expected_date, `tabOpportunity`.expected_closing, `tabOpportunity`.transaction_date) AS closing_date,
			oi.item_code, oi.item_name, oi.qty, oi.price, oi.amount, oi.spq_amount,
			oi.custom_discount_percentage AS discount_pct,
			oi.orc, oi.commission_type, oi.rate_value,
			oi.opportunity_type AS deal_type, oi.sales_stage, oi.forecast,
			COALESCE(NULLIF(oi.brand, ''), NULLIF(item.brand, ''), 'No Brand') AS brand,
			COALESCE(NULLIF(oi.item_group, ''), 'No Item Group') AS item_group
		FROM `tabOpportunity`
		INNER JOIN `tabOpportunity Item` oi
			ON oi.parent = `tabOpportunity`.name AND oi.parenttype = 'Opportunity'
		LEFT JOIN `tabItem` item ON item.name = oi.item_code
		WHERE {" AND ".join(conditions)}
		ORDER BY COALESCE(oi.expected_date, `tabOpportunity`.expected_closing, `tabOpportunity`.transaction_date) DESC,
			`tabOpportunity`.name, oi.idx
		""",
		params,
		as_dict=True,
	)

	for r in rows:
		net = flt(r.amount)
		gross = flt(r.price) * flt(r.qty) if flt(r.price) > 0 else net
		r.net = net
		r.gross = max(gross, net)
		r.cost = flt(r.spq_amount)
		r.orc_amount = _orc_amount(r)
		# No SPQ cost = profit unknown: left blank and kept out of the Profit / Margin totals
		r.has_cost = 1 if r.cost > 0 else 0
		r.profit = (net - r.cost - r.orc_amount) if r.has_cost else None
		for key in ("expected_closing", "transaction_date", "item_expected_date", "closing_date"):
			if r.get(key):
				r[key] = str(r[key])
		for key in ("price", "amount", "spq_amount", "rate_value"):
			r.pop(key, None)

	# Customer filter: applied after the query so the dropdown can list every customer
	# that has deals under the other filters (and the user's permissions).
	customers = sorted({r.customer for r in rows if r.customer}, key=lambda c: c.lower())
	if customer:
		rows = [r for r in rows if r.customer == customer]
		if customer not in customers:
			customers.insert(0, customer)

	if allowed is None:
		sales_persons =frappe.get_all("Sales Person", filters={"is_group": 0}, pluck="name", order_by="name")
	else:
		sales_persons = allowed

	return {
		"from_date": start,
		"to_date": end,
		"today": nowdate(),
		# Export button: only for roles with Export ticked on Opportunity (Role Permission Manager)
		"can_export": bool(frappe.has_permission("Opportunity", "export")),
		"rows": rows,
		"sales_persons": sales_persons,
		"customers": customers,
		"all_sales_persons": allowed is None,
	}
