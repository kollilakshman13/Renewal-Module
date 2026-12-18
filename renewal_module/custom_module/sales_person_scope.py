"""Which sales persons a user may pick in a page's Sales person filter.

Users who see every record of the page (its permission rule is empty: Administrator, System Manager,
roles with full read) get every sales person that appears in their data.
Everyone else gets their own Sales Person and every sales person below it: children in the
Sales Person tree, plus the sales persons of employees who report to them (any level).
Their own sales person comes first, then the rest in tree order.
"""

import frappe


def team_sales_persons(user=None):
	"""Own Sales Person + everyone below it, own first then tree order. [] if the user has no Sales Person."""
	from renewal_module import access

	user = user or frappe.session.user
	key = f"_sp_scope_team_{user}"
	if getattr(frappe.local, key, None) is not None:
		return getattr(frappe.local, key)
	names = set()
	emp = access.employee_of(user)
	own = []
	if emp:
		for sp in frappe.get_all("Sales Person", filters={"employee": emp}, fields=["name", "lft", "rgt"]):
			own.append(sp.name)
			names.update(frappe.get_all("Sales Person", filters={"lft": [">=", sp.lft], "rgt": ["<=", sp.rgt]}, pluck="name"))
		below = access._people_below(emp)
		if below:
			emps = frappe.get_all("Employee", filters={"user_id": ["in", list(below)]}, pluck="name")
			if emps:
				names.update(frappe.get_all("Sales Person", filters={"employee": ["in", emps]}, pluck="name"))
	order = {r.name: r.lft or 0 for r in frappe.get_all("Sales Person", filters={"name": ["in", list(names)]}, fields=["name", "lft"])} if names else {}
	out = sorted(names, key=lambda n: (n not in own, order.get(n, 0), n.lower()))
	setattr(frappe.local, key, out)
	return out


def dropdown_options(perm_cond, in_data, user=None):
	"""Options for a Sales person filter.

	perm_cond: the page's row permission SQL for this user ("" = sees everything).
	in_data:   sales persons found in the rows the user can see (any order).
	Full access -> in_data as given. Otherwise -> the user's team; if they have no Sales Person,
	fall back to in_data so the filter still works.
	"""
	if not perm_cond or (user or frappe.session.user) == "Administrator":
		return list(in_data)
	team = team_sales_persons(user)
	return team or list(in_data)
