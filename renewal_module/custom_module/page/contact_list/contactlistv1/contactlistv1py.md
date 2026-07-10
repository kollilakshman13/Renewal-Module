import json
import frappe


@frappe.whitelist()
def get_contacts(limit=50, start=0, status=None, name=None, full_name=None, company_name=None, filters=None):
	limit = cint(limit) or 50
	start = cint(start)
	limit = max(1, min(limit, 200))
	start = max(0, start)

	conditions = ["1=1"]
	values = {}

	if status and str(status).strip():
		conditions.append("`status` = %(status)s")
		values["status"] = str(status).strip()

	if name and str(name).strip():
		conditions.append("`name` LIKE %(name)s")
		values["name"] = f"%{str(name).strip()}%"

	if full_name and str(full_name).strip():
		conditions.append("`full_name` LIKE %(full_name)s")
		values["full_name"] = f"%{str(full_name).strip()}%"

	if company_name and str(company_name).strip():
		conditions.append("`company_name` LIKE %(company_name)s")
		values["company_name"] = f"%{str(company_name).strip()}%"

	_apply_extra_filters(conditions, values, filters)
	where_clause = " AND ".join(conditions)

	total = frappe.db.sql(
		f"SELECT COUNT(*) FROM `tabContact` WHERE {where_clause}",
		values,
	)[0][0]

	contacts = frappe.db.sql(
		f"""
		SELECT
			name,
			full_name,
			designation,
			department,
			email_id,
			mobile_no,
			image,
			status,
			company_name,
			modified
		FROM `tabContact`
		WHERE {where_clause}
		ORDER BY modified DESC
		LIMIT %(start)s, %(limit)s
		""",
		{**values, "start": start, "limit": limit},
		as_dict=True,
	)

	formatted_contacts = []
	for contact in contacts:
		full_name = (contact.get("full_name") or contact.get("name") or "Contact").strip()
		formatted_contacts.append(
			{
				"name": contact.get("name"),
				"full_name": full_name,
				"designation": (contact.get("designation") or "Not specified").strip(),
				"department": (contact.get("department") or "Not assigned").strip(),
				"company_name": (contact.get("company_name") or "Not assigned").strip(),
				"email_id": (contact.get("email_id") or "").strip(),
				"mobile_no": (contact.get("mobile_no") or "").strip(),
				"image": contact.get("image") or "",
				"status": _get_display_status(contact.get("status")),
				"initials": _get_initials(full_name),
			}
		)

	return {
		"count": total,
		"contacts": formatted_contacts,
	}


def _apply_extra_filters(conditions, values, filters):
	if not filters:
		return

	try:
		filters_obj = json.loads(filters) if isinstance(filters, str) else filters
	except Exception:
		filters_obj = []

	field_mapping = {
		"id": "name",
		"fullname": "full_name",
		"contact_name": "full_name",
		"customer_name": "company_name",
	}

	for item in filters_obj or []:
		if isinstance(item, dict):
			field = (item.get("fieldname") or item.get("field") or "").strip()
			operator = (item.get("operator") or "=").strip().lower()
			value = item.get("value")
		elif isinstance(item, (list, tuple)) and len(item) >= 3:
			field = str(item[-3] or "").strip()
			operator = str(item[-2] or "=").strip().lower()
			value = item[-1]
		else:
			continue

		if not field:
			continue

		field = field.split(".")[-1]
		field = field_mapping.get(field.lower(), field)
		param_key = f"filter_{field}_{len(values)}"

		if operator in ("like", "contains"):
			conditions.append(f"`{field}` LIKE %({param_key})s")
			values[param_key] = f"%{value}%"
		elif operator in ("=", "==", "equals"):
			conditions.append(f"`{field}` = %({param_key})s")
			values[param_key] = value
		elif operator in ("!=", "<>", "not equals"):
			conditions.append(f"`{field}` != %({param_key})s")
			values[param_key] = value
		elif operator == "is":
			value_text = str(value or "").strip().lower()
			if value_text in ("set", "not null"):
				conditions.append(f"`{field}` IS NOT NULL AND `{field}` != ''")
			elif value_text in ("not set", "null"):
				conditions.append(f"(`{field}` IS NULL OR `{field}` = '')")


def _get_display_status(status):
	status = (status or "").strip()
	return status or "Passive"


def _get_initials(full_name):
	parts = [part for part in (full_name or "").split() if part]
	if not parts:
		return "CT"
	if len(parts) == 1:
		return parts[0][:2].upper()
	return f"{parts[0][0]}{parts[1][0]}".upper()


def cint(value):
	try:
		return int(value)
	except (TypeError, ValueError):
		return 0
