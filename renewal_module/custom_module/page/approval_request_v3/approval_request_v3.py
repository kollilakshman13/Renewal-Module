# Copyright (c) 2026, 64 Network Security Pvt. Ltd. and contributors
# For license information, please see license.txt

import json
from datetime import datetime, timedelta
import frappe
from frappe import _
from frappe.model.workflow import apply_workflow
from frappe.utils import cint, flt, get_datetime, now_datetime, getdate, format_datetime, formatdate

from renewal_module import access
from renewal_module.custom_module.page.cof_list_v3.cof_list_v3 import get_user_cof_permission, has_cof_permission
from renewal_module.custom_module.page.orc_list_v3.orc_list_v3 import get_user_orc_permission
from renewal_module.custom_module.page.quote_list_v3.quote_list_v3 import (
	approve_payment_terms_approval,
	get_user_quotation_permission,
	has_quotation_permission,
)
from renewal_module.custom_module.page.approval_request_v3.approval_detail import build_detail


def format_inr(val):
	try:
		val = float(val or 0)
	except (ValueError, TypeError):
		return "₹0"
	s = f"{val:,.0f}"
	parts = s.split(",")
	if len(parts) <= 1:
		return f"₹{s}"
	last_three = parts[-1]
	rest = "".join(parts[:-1])
	res = ""
	while len(rest) > 2:
		res = "," + rest[-2:] + res
		rest = rest[:-2]
	if rest:
		res = rest + res
	return f"₹{res},{last_three}"


def format_inr_lakhs(val):
	try:
		v = float(val or 0)
	except (ValueError, TypeError):
		return "₹0"
	if v >= 10000000:
		return f"₹{v / 10000000:.1f}Cr"
	elif v >= 100000:
		return f"₹{v / 100000:.1f}L"
	elif v >= 1000:
		return f"₹{v / 1000:.1f}K"
	else:
		return f"₹{v:,.0f}"


def calculate_waiting(dt):
	if not dt:
		return "—", False
	try:
		if isinstance(dt, str):
			dt = getdate(dt) if " " not in dt else datetime.fromisoformat(dt.replace("Z", ""))
		now = datetime.now()
		diff = now - dt
		total_seconds = int(diff.total_seconds())
		if total_seconds < 0:
			total_seconds = 0
		days = total_seconds // 86400
		hours = (total_seconds % 86400) // 3600
		minutes = (total_seconds % 3600) // 60

		is_urgent = days >= 1

		if days > 0:
			return f"{days}d", is_urgent
		elif hours > 0:
			return f"{hours}h", False
		else:
			return f"{max(minutes, 1)}m", False
	except Exception:
		return "—", False


def get_user_approval_context(user=None):
	"""
	Computes the permission and approval context for the given (or current) user.
	Determines which doctypes the user can read and whether they have approval authority.
	"""
	user = user or frappe.session.user
	user_roles = set(frappe.get_roles(user))
	is_admin = user == "Administrator"
	is_sys_mgr = is_admin or "System Manager" in user_roles

	can_read_pt = bool(is_admin or frappe.has_permission("Payment Terms Approval", "read", user=user))
	can_read_cof = bool(is_admin or frappe.has_permission("Customer Order Form", "read", user=user))
	can_read_orc = bool(is_admin or frappe.has_permission("ORC List", "read", user=user))
	can_read_ar = bool(frappe.db.exists("DocType", "Approval Request") and (is_admin or frappe.has_permission("Approval Request", "read", user=user)))

	accessible_types = []
	if can_read_pt:
		accessible_types.append("PT")
	if can_read_orc:
		accessible_types.append("ORC")
	if can_read_cof:
		accessible_types.append("COF")

	can_export_pt = bool(is_admin or (can_read_pt and frappe.has_permission("Payment Terms Approval", "export", user=user)))
	can_export_cof = bool(is_admin or (can_read_cof and frappe.has_permission("Customer Order Form", "export", user=user)))
	can_export_orc = bool(is_admin or (can_read_orc and frappe.has_permission("ORC List", "export", user=user)))
	can_export_ar = bool(is_admin or (can_read_ar and frappe.has_permission("Approval Request", "export", user=user)))

	can_export_map = {
		"All": bool(is_admin or is_sys_mgr or can_export_pt or can_export_cof or can_export_orc or can_export_ar),
		"PT": can_export_pt,
		"COF": can_export_cof,
		"ORC": can_export_orc,
	}
	user_can_export = can_export_map["All"]

	return {
		"user": user,
		"user_roles": user_roles,
		"is_admin": is_admin,
		"is_sys_mgr": is_sys_mgr,
		"can_read_pt": can_read_pt,
		"can_read_cof": can_read_cof,
		"can_read_orc": can_read_orc,
		"can_read_ar": can_read_ar,
		"user_can_approve": is_sys_mgr,
		"user_can_export": user_can_export,
		"can_export_map": can_export_map,
		"accessible_types": accessible_types,
		"has_any_access": bool(accessible_types or can_read_ar),
	}


def can_approve_record(record, ctx):
	"""
	Evaluates whether the current user is permitted to approve/reject a given record.
	- Status must be 'Pending'
	- User must have approver role (System Manager or Administrator)
	- Requester cannot self-approve (unless Administrator)
	"""
	st = record.get("status") or "Pending"
	if st != "Pending":
		return False

	if not ctx.get("is_sys_mgr"):
		return False

	user = ctx.get("user")
	is_admin = ctx.get("is_admin")

	# Self-approval restriction
	raised_by = record.get("raised_by_email")
	if not is_admin and raised_by and raised_by == user:
		return False

	return True


def _get_scope_users(user):
	"""Return [user] plus all subordinate Employee user_ids reporting directly or indirectly to user."""
	users = [user] if user else []
	emp = access.employee_of(user) if user else None
	if not emp:
		return users

	seen = {user} if user else set()
	lvl = [emp]
	depth = 0
	while lvl and depth < 30:
		rows = frappe.get_all(
			"Employee",
			filters={"reports_to": ["in", lvl]},
			fields=["name", "user_id"],
			limit_page_length=0,
		)
		for r in rows:
			if r.user_id and r.user_id not in seen:
				seen.add(r.user_id)
				users.append(r.user_id)
		lvl = [r.name for r in rows]
		depth += 1
	return users


def fetch_all_approval_records():
	"""
	Fetches approval records strictly respecting Frappe user permissions and user/team/hierarchy scope.
	System Managers / Administrators see all accessible records; other users see only their own,
	subordinates', team, global, or explicitly shared records matching v3 list-view permissions.
	Each record also carries a `can_approve` boolean indicating if the current user can approve/reject it.
	"""
	ctx = get_user_approval_context()
	if not ctx["has_any_access"]:
		return []

	records = []
	seen_ids = set()
	user = ctx["user"]
	is_admin = ctx["is_admin"]
	is_sys_mgr = ctx["is_sys_mgr"]
	scope_users = _get_scope_users(user) if not is_sys_mgr else []

	# -------------------------------------------------------------
	# 1. Payment Terms Approval (PT)
	# -------------------------------------------------------------
	if ctx["can_read_pt"] and frappe.db.exists("DocType", "Payment Terms Approval"):
		try:
			allowed_ids = None
			if not is_admin:
				allowed_ids = set(frappe.get_list("Payment Terms Approval", pluck="name", limit_page_length=0))

			if is_admin or allowed_ids:
				where_conditions = []
				query_args = {}
				if allowed_ids is not None:
					where_conditions.append("pta.name IN %(allowed_ids)s")
					query_args["allowed_ids"] = tuple(allowed_ids)

				if not is_sys_mgr:
					qtn_perm = get_user_quotation_permission(user)
					query_args["scope_users"] = tuple(scope_users) if scope_users else (user,)
					if qtn_perm == "1=0":
						where_conditions.append("(pta.requested_by IN %(scope_users)s OR pta.owner IN %(scope_users)s)")
					elif qtn_perm:
						where_conditions.append(
							f"(pta.requested_by IN %(scope_users)s OR pta.owner IN %(scope_users)s "
							f"OR (IFNULL(pta.quotation, '') != '' AND {qtn_perm}))"
						)

				where_clause = ("WHERE " + " AND ".join(where_conditions)) if where_conditions else ""

				pt_rows = frappe.db.sql(f"""
					SELECT 
						pta.name AS id,
						'PT' AS type,
						'Payment terms' AS type_label,
						COALESCE(NULLIF(`tabQuotation`.customer_name, ''), NULLIF(`tabQuotation`.party_name, ''), 'Unknown Customer') AS customer,
						COALESCE(pta.quotation, 'PT Ref') AS reference,
						COALESCE(pta.quotation, '') AS quotation_id,
						COALESCE(NULLIF(u.full_name, ''), pta.requested_by, 'Sales') AS raised_by,
						pta.requested_by AS raised_by_email,
						COALESCE(pta.grand_total_at_request, `tabQuotation`.grand_total, 0.0) AS amount,
						pta.status,
						COALESCE(pta.requested_on, pta.creation) AS created_at,
						'Payment Terms Approval' AS doctype,
						COALESCE(NULLIF(pta.remarks, ''), NULLIF(pta.custom_payment_terms_reason, ''), 'Payment terms approval request') AS remarks
					FROM `tabPayment Terms Approval` pta
					LEFT JOIN `tabQuotation` ON `tabQuotation`.name = pta.quotation
					LEFT JOIN `tabUser` u ON u.name = pta.requested_by
					{where_clause}
					ORDER BY pta.creation DESC
				""", query_args, as_dict=True)

				for r in pt_rows:
					if r.id in seen_ids:
						continue
					st = r.status or "Pending"
					if st not in ("Pending", "Approved", "Rejected", "Withdrawn", "Superseded"):
						st = "Pending"
					amt = flt(r.amount)
					waiting_str, is_urgent = calculate_waiting(r.created_at)

					rec = {
						"id": r.id,
						"type": "PT",
						"type_label": "Payment terms",
						"customer": r.customer,
						"reference": r.reference,
						"reference_doctype": "Quotation" if r.quotation_id else "",
						"reference_name": r.quotation_id or "",
						"raised_by": r.raised_by,
						"raised_by_email": r.raised_by_email,
						"amount": amt,
						"amount_formatted": format_inr(amt),
						"margin": None,
						"margin_formatted": "—",
						"waiting": waiting_str,
						"is_urgent": is_urgent,
						"status": st,
						"created_at": r.created_at,
						"doctype": r.doctype,
						"remarks": r.remarks
					}
					rec["can_approve"] = can_approve_record(rec, ctx)
					records.append(rec)
					seen_ids.add(r.id)
		except Exception as e:
			frappe.log_error(f"Error fetching Payment Terms Approval: {e}")

	# -------------------------------------------------------------
	# 2. Customer Order Form (COF)
	# -------------------------------------------------------------
	if ctx["can_read_cof"] and frappe.db.exists("DocType", "Customer Order Form"):
		try:
			cof_perm = "" if is_sys_mgr else get_user_cof_permission(user)
			if cof_perm != "1=0":
				# Fetch COF item margin map
				cof_margins = {}
				margin_rows = frappe.db.sql("""
					SELECT 
						parent,
						SUM(amount) AS selling,
						SUM(purchase_amount) AS buying
					FROM `tabCustomer Order Form Item`
					WHERE parent IS NOT NULL AND parent != ''
					GROUP BY parent
				""", as_dict=True)
				for mr in margin_rows:
					s = float(mr.selling or 0)
					b = float(mr.buying or 0)
					if s > 0 and b > 0 and s > b:
						cof_margins[mr.parent] = round(((s - b) / s) * 100.0, 1)

				where_conditions = [
					"(`tabCustomer Order Form`.workflow_state IN ('Waiting For Approval', 'Approved', 'Rejected') OR `tabCustomer Order Form`.status IN ('Waiting For Approval', 'Approved', 'Rejected'))"
				]
				if cof_perm:
					where_conditions.append(cof_perm)

				where_str = "WHERE " + " AND ".join(where_conditions)

				cof_rows = frappe.db.sql(f"""
					SELECT 
						`tabCustomer Order Form`.name AS id,
						'COF' AS type,
						'COF' AS type_label,
						COALESCE(NULLIF(`tabCustomer Order Form`.customer_name, ''), NULLIF(`tabCustomer Order Form`.customer, ''), 'Customer') AS customer,
						COALESCE(NULLIF(`tabCustomer Order Form`.quotation_id, ''), `tabCustomer Order Form`.name) AS reference,
						COALESCE(`tabCustomer Order Form`.quotation_id, '') AS quotation_id,
						COALESCE(NULLIF(u.full_name, ''), NULLIF(`tabCustomer Order Form`.custom_sales_person, ''), `tabCustomer Order Form`.owner, 'Sales') AS raised_by,
						`tabCustomer Order Form`.owner AS raised_by_email,
						COALESCE(`tabCustomer Order Form`.grand_total, 0.0) AS amount,
						`tabCustomer Order Form`.workflow_state,
						`tabCustomer Order Form`.status,
						`tabCustomer Order Form`.creation AS created_at,
						'Customer Order Form' AS doctype,
						CONCAT('Order Form for ', COALESCE(NULLIF(`tabCustomer Order Form`.customer_name, ''), NULLIF(`tabCustomer Order Form`.customer, ''), 'Customer')) AS remarks
					FROM `tabCustomer Order Form`
					LEFT JOIN `tabUser` u ON u.name = `tabCustomer Order Form`.owner
					{where_str}
					ORDER BY `tabCustomer Order Form`.modified DESC
				""", as_dict=True)

				for r in cof_rows:
					if r.id in seen_ids:
						continue
					wf = r.workflow_state or r.status or "Waiting For Approval"
					if wf == "Waiting For Approval":
						st = "Pending"
					elif wf == "Approved":
						st = "Approved"
					elif wf == "Rejected":
						st = "Rejected"
					else:
						st = "Pending"

					amt = flt(r.amount)
					waiting_str, is_urgent = calculate_waiting(r.created_at)
					margin_val = cof_margins.get(r.id)

					rec = {
						"id": r.id,
						"type": "COF",
						"type_label": "COF",
						"customer": r.customer,
						"reference": r.reference,
						"reference_doctype": "Quotation" if r.quotation_id else "Customer Order Form",
						"reference_name": r.quotation_id or r.id,
						"raised_by": r.raised_by,
						"raised_by_email": r.raised_by_email,
						"amount": amt,
						"amount_formatted": format_inr(amt),
						"margin": margin_val,
						"margin_formatted": f"{margin_val:.1f}%" if margin_val is not None else "—",
						"waiting": waiting_str,
						"is_urgent": is_urgent,
						"status": st,
						"created_at": r.created_at,
						"doctype": r.doctype,
						"remarks": r.remarks
					}
					rec["can_approve"] = can_approve_record(rec, ctx)
					records.append(rec)
					seen_ids.add(r.id)
		except Exception as e:
			frappe.log_error(f"Error fetching Customer Order Form: {e}")

	# -------------------------------------------------------------
	# 3. ORC List (ORC)
	# -------------------------------------------------------------
	if ctx["can_read_orc"] and frappe.db.exists("DocType", "ORC List"):
		try:
			orc_perm = "" if is_sys_mgr else get_user_orc_permission(user, table_alias="orc")
			if orc_perm != "1=0":
				where_conditions = [
					"(orc.workflow_state IN ('Waiting For Approval', 'Approved', 'Rejected') OR orc.status IN ('Waiting For Approval', 'Approved', 'Open'))"
				]
				if orc_perm:
					where_conditions.append(orc_perm)

				where_str = "WHERE " + " AND ".join(where_conditions)

				orc_rows = frappe.db.sql(f"""
					SELECT 
						orc.name AS id,
						'ORC' AS type,
						'ORC' AS type_label,
						COALESCE(NULLIF(orc.customer_name, ''), 'Partner Client') AS customer,
						COALESCE(NULLIF(orc.sales_partner, ''), NULLIF(orc.opportunity_id, ''), NULLIF(orc.cof_id, ''), orc.name) AS reference,
						COALESCE(orc.sales_partner, '') AS sales_partner,
						COALESCE(orc.opportunity_id, '') AS opportunity_id,
						COALESCE(orc.cof_id, '') AS cof_id,
						COALESCE(NULLIF(u.full_name, ''), orc.owner, 'Partner') AS raised_by,
						orc.owner AS raised_by_email,
						COALESCE(orc.grand_total, 0.0) AS amount,
						orc.workflow_state,
						orc.status,
						orc.creation AS created_at,
						'ORC List' AS doctype,
						CONCAT('ORC commission payout for ', COALESCE(NULLIF(orc.sales_partner, ''), 'partner')) AS remarks
					FROM `tabORC List` orc
					LEFT JOIN `tabUser` u ON u.name = orc.owner
					{where_str}
					ORDER BY orc.modified DESC
				""", as_dict=True)

				for r in orc_rows:
					if r.id in seen_ids:
						continue
					wf = r.workflow_state or r.status or "Waiting For Approval"
					if wf == "Draft":
						continue  # drafts have status Open but were not sent for approval
					if wf in ("Waiting For Approval", "Open"):
						st = "Pending"
					elif wf == "Approved":
						st = "Approved"
					elif wf in ("Rejected", "Duplicate"):
						st = "Rejected"
					else:
						st = "Approved"

					amt = flt(r.amount)
					waiting_str, is_urgent = calculate_waiting(r.created_at)

					if r.sales_partner:
						orc_ref_dt, orc_ref_name = "", ""
					elif r.opportunity_id:
						orc_ref_dt, orc_ref_name = "Opportunity", r.opportunity_id
					elif r.cof_id:
						orc_ref_dt, orc_ref_name = "Customer Order Form", r.cof_id
					else:
						orc_ref_dt, orc_ref_name = "ORC List", r.id

					rec = {
						"id": r.id,
						"type": "ORC",
						"type_label": "ORC",
						"customer": r.customer,
						"reference": r.reference,
						"reference_doctype": orc_ref_dt,
						"reference_name": orc_ref_name,
						"raised_by": r.raised_by,
						"raised_by_email": r.raised_by_email,
						"amount": amt,
						"amount_formatted": format_inr(amt),
						"margin": None,
						"margin_formatted": "—",
						"waiting": waiting_str,
						"is_urgent": is_urgent,
						"status": st,
						"created_at": r.created_at,
						"doctype": r.doctype,
						"remarks": r.remarks
					}
					rec["can_approve"] = can_approve_record(rec, ctx)
					records.append(rec)
					seen_ids.add(r.id)
		except Exception as e:
			frappe.log_error(f"Error fetching ORC List: {e}")

	# -------------------------------------------------------------
	# 4. Approval Request DocType (if any exist)
	# -------------------------------------------------------------
	if ctx["can_read_ar"] and frappe.db.exists("DocType", "Approval Request"):
		try:
			ar_list = frappe.get_list(
				"Approval Request",
				fields=[
					"name", "approval_type", "customer", "requested_by", "owner",
					"request_remarks", "status", "reference_doctype",
					"reference_name", "amount", "requested_on", "creation"
				],
				limit_page_length=100
			)
			scope_users_set = set(scope_users) if not is_sys_mgr else set()
			for ar in ar_list:
				if ar.name in seen_ids:
					continue
				if not is_sys_mgr:
					is_own_or_sub = (ar.requested_by in scope_users_set) or (ar.owner in scope_users_set)
					has_ref_access = False
					if not is_own_or_sub and ar.reference_name:
						if ar.reference_doctype == "Quotation":
							has_ref_access = has_quotation_permission(ar.reference_name, "read", user=user)
						elif ar.reference_doctype == "Customer Order Form":
							has_ref_access = has_cof_permission(ar.reference_name, "read", user=user)
					if not is_own_or_sub and not has_ref_access:
						continue
				amt = flt(ar.amount)
				waiting_str, is_urgent = calculate_waiting(ar.requested_on or ar.creation)
				st = ar.status or "Pending"
				user_name = frappe.db.get_value("User", ar.requested_by, "full_name") or ar.requested_by or "Administrator"
				cust_name = ar.customer or "Customer"
				typ = "PT" if "payment" in (ar.approval_type or "").lower() else "COF"

				rec = {
					"id": ar.name,
					"type": typ,
					"type_label": ar.approval_type or "Approval",
					"customer": cust_name,
					"reference": ar.reference_name or "—",
					"reference_doctype": ar.reference_doctype or "",
					"reference_name": ar.reference_name or "",
					"raised_by": user_name,
					"raised_by_email": ar.requested_by,
					"amount": amt,
					"amount_formatted": format_inr(amt),
					"margin": None,
					"margin_formatted": "—",
					"waiting": waiting_str,
					"is_urgent": is_urgent,
					"status": st,
					"created_at": ar.requested_on or ar.creation,
					"doctype": "Approval Request",
					"remarks": ar.request_remarks or "Approval Request"
				}
				rec["can_approve"] = can_approve_record(rec, ctx)
				records.append(rec)
				seen_ids.add(ar.name)
		except Exception as e:
			frappe.log_error(f"Error fetching Approval Request DocType: {e}")

	# Sort all records: Pending first, then by created_at desc
	status_priority = {"Pending": 0, "Approved": 1, "Rejected": 2}
	# Two stable passes: newest first, then group by status priority (keeps newest-first within each status)
	records.sort(key=lambda x: str(x.get("created_at") or ""), reverse=True)
	records.sort(key=lambda x: status_priority.get(x["status"], 3))

	return records


# ---------- filters and sorting, shared with the Approval Dashboard ----------

AMOUNT_RANGES = ["Any", "< 1L", "1L - 10L", "> 10L"]
DATE_RANGES = {"All time": None, "Today": 1, "This week": 7, "This month": 30, "This quarter": 90}
# Sort key of the list -> record field. Waiting is sorted on the request date.
SORT_FIELDS = {
	"id": "id", "type": "type", "customer": "customer", "reference": "reference", "raised_by": "raised_by",
	"amount": "amount", "margin": "margin", "waiting": "created_at", "status": "status",
}
# Fields of the advanced filter and how their values are compared
ADVANCED_FIELDS = {
	"id": "text", "customer": "text", "reference": "text", "raised_by": "text", "remarks": "text",
	"amount": "number", "margin": "number", "created_at": "date",
}


def _names(value, all_value=None):
	"""Lower-case names from a JSON list, a comma separated text or a list."""
	if not value or value == all_value:
		return []
	if isinstance(value, str):
		try:
			value = json.loads(value) if value.startswith("[") else value.split(",")
		except ValueError:
			value = value.split(",")
	return [str(v).strip().lower() for v in value if str(v).strip()]


def _advanced_match(record, condition):
	"""One [field, operator, value] condition of the advanced filter."""
	field, op, value = condition
	kind = ADVANCED_FIELDS.get(field)
	actual = record.get(field)
	if kind == "text":
		actual, value = str(actual or "").lower(), str(value).strip().lower()
		return {"like": value in actual, "not like": value not in actual, "=": actual == value, "!=": actual != value}.get(op, True)
	if kind is None:
		return True
	if actual is None:
		return False
	actual, value = (getdate(actual), getdate(value)) if kind == "date" else (flt(actual), flt(value))
	return {"=": actual == value, ">=": actual >= value, "<=": actual <= value}.get(op, True)


def filter_records(records, category=None, status=None, search=None, raised_by=None, customer=None, date_range=None,
	amount_range=None, from_date=None, to_date=None, urgent=0, advanced=None):
	"""Records matching every given filter. An empty value or "All" / "Any" / "Anyone" / "All time" means no filter."""
	if category and category != "All":
		category = "PT" if category == "Payment terms" else category
		records = [x for x in records if x["type"] == category]
	if status and status.lower() != "all":
		records = [x for x in records if x["status"].lower() == status.lower()]
	if cint(urgent):
		records = [x for x in records if x["status"] == "Pending" and x.get("is_urgent")]
	if search and search.strip():
		q = search.strip().lower()
		records = [x for x in records if any(q in (x.get(f) or "").lower() for f in ("id", "customer", "raised_by", "reference", "remarks"))]

	raisers, customers = _names(raised_by, "Anyone"), _names(customer, "All")
	if raisers:
		records = [x for x in records if (x.get("raised_by") or "").lower() in raisers]
	if customers:
		records = [x for x in records if (x.get("customer") or "").lower() in customers]

	if from_date and to_date:
		start, end = getdate(from_date), getdate(to_date)
		records = [x for x in records if x.get("created_at") and start <= getdate(x["created_at"]) <= end]
	elif DATE_RANGES.get(date_range):
		cutoff = datetime.now() - timedelta(days=DATE_RANGES[date_range])
		records = [x for x in records if not x.get("created_at") or get_datetime(x["created_at"]) >= cutoff]

	if amount_range == "< 1L":
		records = [x for x in records if flt(x["amount"]) < 100000]
	elif amount_range == "1L - 10L":
		records = [x for x in records if 100000 <= flt(x["amount"]) <= 1000000]
	elif amount_range == "> 10L":
		records = [x for x in records if flt(x["amount"]) > 1000000]

	for condition in (json.loads(advanced) if isinstance(advanced, str) and advanced else advanced or []):
		if len(condition) == 3 and condition[2] not in (None, ""):
			records = [x for x in records if _advanced_match(x, condition)]
	return records


def sort_records(records, sort_field=None, sort_order=None):
	"""Sort on a list column. Without one the records keep their order: pending first, then newest."""
	field = SORT_FIELDS.get(sort_field)
	if not field:
		return records
	reverse = (sort_order or "").lower() == "desc"
	if sort_field == "waiting":
		reverse = not reverse  # waiting longest = oldest request
	known = [x for x in records if x.get(field) not in (None, "")]
	blank = [x for x in records if x.get(field) in (None, "")]
	key = (lambda x: x[field].lower()) if field not in ("amount", "margin", "created_at") else (lambda x: x[field])
	return sorted(known, key=key, reverse=reverse) + blank  # rows without a value always come last


def get_customer_info(customers):
	"""{customer name on the request: {"sales_person", "territory"}} for the Customer filters."""
	customers = list(customers)
	if not customers:
		return {}
	rows = frappe.get_all(
		"Customer",
		or_filters={"name": ["in", customers], "customer_name": ["in", customers]},
		fields=["name", "customer_name", "territory"],
	)
	# the database ignores upper/lower case when it matches names, so the lookups here must too
	team = {}
	for t in frappe.get_all(
		"Sales Team",
		filters={"parenttype": "Customer", "parent": ["in", [r.name for r in rows]]},
		fields=["parent", "sales_person"],
		order_by="idx",
	):
		team.setdefault(t.parent.lower(), []).append(t.sales_person)
	info = {}
	for r in rows:
		details = {"sales_person": ", ".join(filter(None, team.get(r.name.lower(), []))), "territory": r.territory or ""}
		info.setdefault((r.customer_name or r.name).lower(), details)
		info[r.name.lower()] = details
	return {c: info[c.lower()] for c in customers if c.lower() in info}


@frappe.whitelist()
def get_approval_list(category=None, status=None, search=None, raised_by=None, customer=None, date_range=None, amount_range=None,
	page=1, page_size=10, from_date=None, to_date=None, urgent=0, advanced=None, sort_field=None, sort_order=None):
	"""
	Returns dynamic list of approval requests from the database filtered by user permissions.
	"""
	ctx = get_user_approval_context()
	if not ctx["has_any_access"]:
		return {
			"rows": [],
			"total_count": 0,
			"page": 1,
			"page_size": cint(page_size) or 10,
			"total_pages": 1,
			"category_counts": {"All": 0, "PT": 0, "ORC": 0, "COF": 0},
			"status_counts": {"Pending": 0, "Approved": 0, "Rejected": 0, "All": 0},
			"user_can_approve": False,
			"user_can_export": False,
			"can_export_map": {"All": False, "PT": False, "ORC": False, "COF": False},
			"accessible_types": [],
			"has_any_access": False,
			"filter_options": {"customers": [], "raisers": [], "amounts": [], "dates": []}
		}

	page = cint(page) or 1
	page_size = cint(page_size) or 10

	items = fetch_all_approval_records()

	# Determine active status (default to "Pending" if not specified)
	active_st = (status or "Pending").strip()

	# Category counts matching the currently active status filter
	if active_st.lower() == "all":
		status_items = items
	else:
		status_items = [x for x in items if x["status"].lower() == active_st.lower()]

	cat_counts = {
		"All": len(status_items),
		"PT": len([x for x in status_items if x["type"] == "PT"]),
		"ORC": len([x for x in status_items if x["type"] == "ORC"]),
		"COF": len([x for x in status_items if x["type"] == "COF"])
	}

	# Overall status counts
	status_counts = {
		"Pending": len([x for x in items if x["status"] == "Pending"]),
		"Approved": len([x for x in items if x["status"] == "Approved"]),
		"Rejected": len([x for x in items if x["status"] == "Rejected"]),
		"All": len(items)
	}

	filters = {
		"category": category, "search": search, "raised_by": raised_by, "customer": customer, "date_range": date_range,
		"amount_range": amount_range, "from_date": from_date, "to_date": to_date, "advanced": advanced,
	}
	filtered = sort_records(filter_records(items, status=active_st, urgent=urgent, **filters), sort_field, sort_order)

	total_filtered = len(filtered)

	# Pagination. The last page can disappear after requests are decided
	total_pages = max(1, (total_filtered + page_size - 1) // page_size)
	page = max(1, min(page, total_pages))
	start = (page - 1) * page_size
	end = start + page_size
	paged_rows = filtered[start:end]

	# Distinct filter options extracted from accessible items
	all_customers = sorted(list(set(x["customer"] for x in items if x.get("customer") and x["customer"] != "Unknown Customer")))
	all_raisers = sorted(list(set(x["raised_by"] for x in items if x.get("raised_by"))))

	# Determine if user can export for the requested category
	cat_key = category or "All"
	cat_map = {"Payment terms": "PT", "PT": "PT", "ORC": "ORC", "COF": "COF"}
	cat_key = cat_map.get(cat_key, cat_key)
	category_can_export = ctx["can_export_map"].get(cat_key, ctx["user_can_export"])

	return {
		"rows": paged_rows,
		"total_count": total_filtered,
		"page": page,
		"page_size": page_size,
		"total_pages": total_pages,
		"category_counts": cat_counts,
		"status_counts": status_counts,
		"user_can_approve": ctx["user_can_approve"],
		"user_can_export": category_can_export,
		"can_export_map": ctx["can_export_map"],
		"accessible_types": ctx["accessible_types"],
		"has_any_access": ctx["has_any_access"],
		"filter_options": {
			"customers": all_customers,
			"customer_info": get_customer_info(all_customers),
			"raisers": all_raisers,
			"amounts": AMOUNT_RANGES,
			"dates": list(DATE_RANGES)
		}
	}


def _approve_payment_terms(request_id, remarks=None, terms=None):
	if isinstance(terms, str):
		terms = json.loads(terms) if terms else None
	kwargs = {}
	if terms:
		kwargs = {
			"adv": flt(terms.get("adv")),
			"del_pct": flt(terms.get("del")),
			"after_pct": flt(terms.get("aft")),
			"del_days": cint(terms.get("del_days")),
			"after_days": cint(terms.get("aft_days")),
		}
		if any(v < 0 for v in kwargs.values()):
			frappe.throw(_("Payment terms cannot be negative."))
		if abs(kwargs["adv"] + kwargs["del_pct"] + kwargs["after_pct"] - 100) > 0.01:
			frappe.throw(_("Approved percentages must total 100%."))
	approve_payment_terms_approval(request_id, remarks=remarks, **kwargs)
	frappe.clear_last_message()  # this page shows its own confirmation


@frappe.whitelist()
def update_approval_status(request_id, request_type=None, status="Approved", remarks=None, terms=None):
	"""
	Approve or reject a single request dynamically in the database with strict permission validation.
	`status` can also be "Resubmit" for a Customer Order Form or ORC, which sends it back to Draft.
	`terms` (adv, del, aft, del_days, aft_days) lets the approver change payment terms while approving.
	"""
	if not request_id:
		frappe.throw(_("Request ID is required"))
	if status not in ("Approved", "Rejected", "Resubmit"):
		frappe.throw(_("Invalid status {0}").format(status))

	current_user = frappe.session.user
	ctx = get_user_approval_context(current_user)

	if not ctx["user_can_approve"]:
		frappe.throw(_("You do not have permission to approve or reject requests."), frappe.PermissionError)

	now_str = now_datetime().strftime("%Y-%m-%d %H:%M:%S")
	user_full_name = frappe.db.get_value("User", current_user, "full_name") or current_user

	# 1. Payment Terms Approval
	if frappe.db.exists("Payment Terms Approval", request_id):
		if not frappe.has_permission("Payment Terms Approval", "read", doc=request_id):
			frappe.throw(_("You do not have access to this Payment Terms Approval request."), frappe.PermissionError)

		doc = frappe.get_doc("Payment Terms Approval", request_id)
		if doc.status not in ("Pending", "Open", "Waiting For Approval"):
			frappe.throw(_("This request has already been {0}.").format(doc.status.lower()))
		if not ctx["is_admin"] and doc.requested_by == current_user:
			frappe.throw(_("You cannot approve your own payment terms approval request."), frappe.PermissionError)
		if status == "Resubmit":
			frappe.throw(_("Only a COF or ORC can be sent back for resubmission."))

		if status == "Approved":
			# Shared with the quotation page: records the approved terms and applies them to the quotation
			_approve_payment_terms(request_id, remarks, terms)
			frappe.db.commit()
			return {"success": True, "id": request_id, "status": status, "message": f"{request_id} has been approved"}

		doc.status = status
		doc.approved_by = current_user
		doc.approved_on = now_str
		if remarks:
			doc.remarks = remarks
		doc.save(ignore_permissions=True)
		frappe.db.commit()
		return {"success": True, "id": request_id, "status": status, "message": f"{request_id} has been {status.lower()}"}

	# 2. Customer Order Form
	if frappe.db.exists("Customer Order Form", request_id):
		if not frappe.has_permission("Customer Order Form", "read", doc=request_id):
			frappe.throw(_("You do not have access to this Customer Order Form."), frappe.PermissionError)

		doc = frappe.get_doc("Customer Order Form", request_id)
		current_wf = doc.workflow_state or doc.status or "Draft"
		if current_wf != "Waiting For Approval":
			frappe.throw(_("Customer Order Form is not waiting for approval (Current status: {0}).").format(current_wf))
		if not ctx["is_admin"] and doc.owner == current_user:
			frappe.throw(_("You cannot approve your own Customer Order Form."), frappe.PermissionError)

		# The workflow submits the COF on approval and keeps its status field in step
		action = {"Approved": "Approve", "Rejected": "Reject", "Resubmit": "Resubmit"}[status]
		apply_workflow(doc, action)
		if remarks:
			label = {"Approved": "approved", "Rejected": "rejected", "Resubmit": "sent back for resubmission"}[status]
			doc.add_comment("Comment", text=f"Order Form {label} by {user_full_name}. Remarks: {frappe.utils.escape_html(remarks)}")
		frappe.db.commit()
		return {"success": True, "id": request_id, "status": status, "message": f"{request_id} has been {status.lower()}"}

	# 3. ORC List
	if frappe.db.exists("ORC List", request_id):
		if not frappe.has_permission("ORC List", "read", doc=request_id):
			frappe.throw(_("You do not have access to this ORC List document."), frappe.PermissionError)

		doc = frappe.get_doc("ORC List", request_id)
		current_wf = doc.workflow_state or doc.status or "Draft"
		if current_wf not in ("Waiting For Approval", "Open"):
			frappe.throw(_("ORC request is not waiting for approval (Current status: {0}).").format(current_wf))
		if not ctx["is_admin"] and doc.owner == current_user:
			frappe.throw(_("You cannot approve your own ORC request."), frappe.PermissionError)

		if status in ("Approved", "Resubmit"):
			# Approve also submits the ORC, Resubmit sends it back to draft
			apply_workflow(doc, "Approve" if status == "Approved" else "Resubmit")
		else:
			# The workflow's Reject action sets status to "Draft", which ORC List does not allow.
			# Move only the workflow state; save() still checks the transition is permitted.
			doc.workflow_state = "Rejected"
			doc.save()
			doc.add_comment("Workflow", _("Rejected"))
		if remarks:
			doc.add_comment("Comment", text=f"ORC {'sent back for resubmission' if status == 'Resubmit' else status.lower()} by {user_full_name}. Remarks: {frappe.utils.escape_html(remarks)}")
		frappe.db.commit()
		return {"success": True, "id": request_id, "status": status, "message": f"{request_id} has been {status.lower()}"}

	if status == "Resubmit":
		frappe.throw(_("Only a COF or ORC can be sent back for resubmission."))

	# 4. Approval Request
	if frappe.db.exists("Approval Request", request_id):
		if not frappe.has_permission("Approval Request", "read", doc=request_id):
			frappe.throw(_("You do not have access to this Approval Request."), frappe.PermissionError)

		doc = frappe.get_doc("Approval Request", request_id)
		if doc.status not in ("Pending", "Open", "Waiting For Approval"):
			frappe.throw(_("This request has already been {0}.").format(doc.status.lower()))
		if not ctx["is_admin"] and doc.requested_by == current_user:
			frappe.throw(_("You cannot approve your own approval request."), frappe.PermissionError)

		doc.status = status
		doc.approved_by = current_user
		doc.approved_on = now_str
		if remarks:
			doc.decision_remarks = remarks
		doc.save(ignore_permissions=True)
		frappe.db.commit()
		return {"success": True, "id": request_id, "status": status, "message": f"{request_id} has been {status.lower()}"}

	frappe.throw(_("Request document {0} not found.").format(request_id), frappe.DoesNotExistError)


@frappe.whitelist()
def bulk_update_status(requests, status="Approved", remarks=None):
	"""
	Bulk approve or reject multiple requests dynamically in the database with strict permission validation.
	"""
	if isinstance(requests, str):
		requests = json.loads(requests)

	if not requests:
		frappe.throw(_("No requests provided"))

	current_user = frappe.session.user
	ctx = get_user_approval_context(current_user)
	if not ctx["user_can_approve"]:
		frappe.throw(_("You do not have permission to approve or reject requests."), frappe.PermissionError)

	results = []
	errors = []
	for req in requests:
		req_id = req if isinstance(req, str) else req.get("id")
		req_type = None if isinstance(req, str) else req.get("type")
		frappe.db.savepoint("bulk_approval")
		try:
			res = update_approval_status(req_id, req_type, status, remarks)
			results.append(res)
		except Exception as e:
			# Undo a half-applied request so the next commit does not save it
			frappe.db.rollback(save_point="bulk_approval")
			errors.append(f"{req_id}: {str(e)}")

	count = len(results)
	if not count and errors:
		frappe.throw(errors[0])

	return {
		"success": True,
		"count": count,
		"errors": errors,
		"status": status,
		"message": f"Successfully updated {count} requests to {status}"
	}


@frappe.whitelist()
def get_approval_detail(request_id):
	"""
	Returns a single accessible approval record by ID, with the data for its detail view.
	`detail` is set for Payment Terms Approval, Customer Order Form and ORC List.
	"""
	req_id = (request_id or "").strip()
	if not req_id:
		return None

	records = fetch_all_approval_records()
	for rec in records:
		if rec.get("id") == req_id:
			rec["detail"] = build_detail(rec, records)
			return rec
	return None
