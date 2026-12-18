import json
import frappe
from frappe.utils import now_datetime, flt, getdate, get_datetime
from renewal_module.renewal_module.report.sales_based_on_timespan.test_timespan import add_to_date, get_timespan_date_range
from renewal_module.permissions import issue_permission_query, issue_has_permission

def build_ticket_query_conditions(status=None, priority=None, working_agent=None, search=None, filters=None, ticket_type=None):
	conditions = ["1=1"]
	values = {}

	# ── Ticket Type filter ────────────────────────────────────────────────────
	# "External" (or no selection) shows tickets where ticket_type is 'External' OR blank/NULL
	# "Internal" shows only explicitly Internal tickets
	if ticket_type == "Internal":
		conditions.append("ticket_type = 'Internal'")
	elif ticket_type == "External":
		conditions.append("(ticket_type = 'External' OR ticket_type IS NULL OR ticket_type = '')")

	current_user = frappe.session.user
	permission_filter = issue_permission_query(current_user)
	
	if permission_filter and permission_filter != "1=1":
		conditions.append(permission_filter)
	elif permission_filter == "1=0":
		conditions.append(permission_filter)

	parent_doctype = "Issue"

	def get_child_table_for_field(parent_doctype, fieldname):
		meta = frappe.get_meta(parent_doctype)
		for df in meta.fields:
			if df.fieldtype == "Table":
				child_meta = frappe.get_meta(df.options)
				if fieldname in [f.fieldname for f in child_meta.fields]:
					return df.options
		return None

	if status:
		status_list = status
		if isinstance(status_list, str):
			try:
				parsed = json.loads(status_list)
				if isinstance(parsed, (list, tuple)):
					status_list = parsed
				else:
					status_list = [status_list]
			except Exception:
				status_list = [s.strip() for s in status_list.split(",") if s.strip()]

		if isinstance(status_list, (list, tuple)):
			status_list = [s for s in status_list if s]

		if isinstance(status_list, (list, tuple)) and len(status_list) > 1:
			placeholders = []
			for idx, st in enumerate(status_list):
				key = f"status_{idx}"
				placeholders.append(f"%({key})s")
				values[key] = st
			conditions.append(f"status IN ({', '.join(placeholders)})")
		elif isinstance(status_list, (list, tuple)) and len(status_list) == 1:
			conditions.append("status = %(status)s")
			values["status"] = status_list[0]
		elif isinstance(status_list, str) and status_list:
			conditions.append("status = %(status)s")
			values["status"] = status_list

	if priority:
		conditions.append("priority = %(priority)s")
		values["priority"] = priority
	
	if working_agent:
		agent_list = working_agent
		if isinstance(agent_list, str):
			try:
				parsed = json.loads(agent_list)
				if isinstance(parsed, (list, tuple)):
					agent_list = parsed
				else:
					agent_list = [agent_list]
			except Exception:
				agent_list = [a.strip() for a in agent_list.split(",") if a.strip()]

		if isinstance(agent_list, (list, tuple)):
			agent_list = [a for a in agent_list if a]

		if isinstance(agent_list, (list, tuple)) and len(agent_list) == 1:
			conditions.append("working_agent = %(working_agent_single)s")
			values["working_agent_single"] = agent_list[0]
		elif isinstance(agent_list, (list, tuple)) and len(agent_list) > 1:
			placeholders = []
			for idx, ag in enumerate(agent_list):
				key = f"working_agent_{idx}"
				placeholders.append(f"%({key})s")
				values[key] = ag
			conditions.append(f"working_agent IN ({', '.join(placeholders)})")
		elif isinstance(agent_list, str) and agent_list:
			conditions.append("working_agent = %(working_agent_single)s")
			values["working_agent_single"] = agent_list

	if search:
		like = f"%{search}%"
		conditions.append("""(
			name LIKE %(like)s OR
			subject LIKE %(like)s OR
			customer LIKE %(like)s OR
			working_agent LIKE %(like)s OR
			priority LIKE %(like)s OR
			status LIKE %(like)s
		)""")
		values["like"] = like

	if filters:
		try:
			filters_obj = json.loads(filters) if isinstance(filters, str) else filters
		except Exception:
			filters_obj = []

		for f in (filters_obj or []):
			try:
				if isinstance(f, dict):
					field = f.get("fieldname") or f.get("field") or ""
					operator = (f.get("operator") or "=").lower()
					val = f.get("value")
				elif isinstance(f, (list, tuple)):
					if len(f) == 4:
						_, field, operator, val = f
					else:
						field, operator, val = f[0], f[1], f[2]
				else:
					continue
			except Exception:
				continue

			if "." in field:
				field = field.split(".")[-1]

			if field == "sla_status" and val == "breached":
				conditions.append("(agreement_status = 'Failed' OR (sla_resolution_by IS NOT NULL AND sla_resolution_by < NOW()))")
				continue

			if field in ("pending_calls", "has_pending_call") and val == "yes":
				conditions.append("`tabIssue`.`name` IN (SELECT reference_to FROM `tabCall List` WHERE status = 'Scheduled' AND reference = 'Issue' AND owner = %(current_user)s)")
				values["current_user"] = current_user
				continue

			key = f"f_{field}_{len(values)}"
			operator = (operator or "=").lower()

			child_table = get_child_table_for_field(parent_doctype, field)

			def field_condition(cond_str, **kwargs):
				if child_table:
					conditions.append(f"`tab{parent_doctype}`.`name` IN (SELECT parent FROM `tab{child_table}` WHERE {cond_str})")
				else:
					conditions.append(cond_str)
				for k, v in kwargs.items():
					values[k] = v

			if operator in ("=", "==", "equals", "is"):
				if field == "sales_person" and val == current_user:
					conditions.append(f"(`sales_person` = %({key})s OR `owner` = %({key})s)")
					values[key] = val
				else:
					field_condition(f"`{field}` = %({key})s", **{key: val})
			elif operator in ("!=", "<>", "not equals", "not equal", "is not"):
				field_condition(f"`{field}` != %({key})s", **{key: val})
			elif operator in ("like", "contains"):
				if field == "_assign" and current_user in val:
					conditions.append(f"(`_assign` LIKE %({key})s OR `owner` = %(f_owner_{key})s)")
					values[key] = val if "%" in val else f"%{val}%"
					values[f"f_owner_{key}"] = current_user
				else:
					field_condition(f"`{field}` LIKE %({key})s", **{key: f"%{val}%"})
			elif operator in ("not like", "does not contain"):
				field_condition(f"`{field}` NOT LIKE %({key})s", **{key: f"%{val}%"})
			elif operator in (">", "<", ">=", "<=", "after", "before", "on or after", "on or before"):
				sql_op = {">": ">","<": "<",">=": ">=","<=": "<=","after": ">","before": "<","on or after": ">=","on or before": "<=",}[operator]
				field_condition(f"`{field}` {sql_op} %({key})s", **{key: val})
			elif operator == "in":
				if isinstance(val, str):
					val = [v.strip() for v in val.split(",") if v.strip()]
				if isinstance(val, (list, tuple)) and val:
					placeholders = []
					for i, v in enumerate(val):
						kk = f"{key}_{i}"
						placeholders.append(f"%({kk})s")
						values[kk] = v
					field_condition(f"`{field}` IN ({', '.join(placeholders)})")
			elif operator in ("not in", "nin"):
				if isinstance(val, str):
					val = [v.strip() for v in val.split(",") if v.strip()]
				if isinstance(val, (list, tuple)) and val:
					placeholders = []
					for i, v in enumerate(val):
						kk = f"{key}_{i}"
						placeholders.append(f"%({kk})s")
						values[kk] = v
					field_condition(f"`{field}` NOT IN ({', '.join(placeholders)})")
			elif operator == "between":
				if isinstance(val, str) and "," in val:
					val = [v.strip() for v in val.split(",")]
				if isinstance(val, (list, tuple)) and len(val) == 2:
					start_key = f"{key}_start"
					end_key = f"{key}_end"
					field_condition(f"`{field}` BETWEEN %({start_key})s AND %({end_key})s",
									**{start_key: val[0], end_key: val[1]})
			elif operator == "timespan":
				start_date, end_date = get_timespan_date_range(val) or (None, None)
				if start_date and end_date:
					start_date = get_datetime(f"{start_date} 00:00:00")
					end_date = get_datetime(f"{end_date} 23:59:59")
					start_key = f"{key}_start"
					end_key = f"{key}_end"
					field_condition(f"`{field}` BETWEEN %({start_key})s AND %({end_key})s",
									**{start_key: start_date, end_key: end_date})
			elif operator == "is":
				val_lower = str(val).lower()
				if child_table:
					if val_lower in ("set", "not null"):
						conditions.append(
							f"`tab{parent_doctype}`.`name` IN ("
							f"SELECT parent FROM `tab{child_table}` "
							f"WHERE `{field}` IS NOT NULL AND `{field}` != ''"
							f")"
						)
					elif val_lower in ("not set", "null"):
						conditions.append(
							f"(`tab{parent_doctype}`.`name` NOT IN ("
							f"SELECT parent FROM `tab{child_table}` "
							f"WHERE `{field}` IS NOT NULL AND `{field}` != ''"
							f"))"
						)
				else:
					if val_lower in ("set", "not null"):
						conditions.append(f"`{field}` IS NOT NULL AND `{field}` != ''")
					elif val_lower in ("not set", "null"):
						conditions.append(f"(`{field}` IS NULL OR `{field}` = '')")
			elif operator == "fiscal year":
				if val:
					fy = frappe.db.get_value("Fiscal Year", val, ["year_start_date", "year_end_date"], as_dict=True)
					if fy:
						start_key = f"{key}_start"
						end_key = f"{key}_end"
						field_condition(f"`{field}` BETWEEN %({start_key})s AND %({end_key})s",
										**{start_key: fy.year_start_date, end_key: fy.year_end_date})

	return conditions, values


@frappe.whitelist()
def get_list_data(start=0, page_length=20, status=None, priority=None, working_agent=None, search=None, filters=None, ticket_type=None):
	start = int(start or 0)
	page_length = int(page_length or 20)

	conditions, values = build_ticket_query_conditions(
		status=status,
		priority=priority,
		working_agent=working_agent,
		search=search,
		filters=filters,
		ticket_type=ticket_type,
	)

	where_clause = " AND ".join(conditions)
	total = frappe.db.sql(f"SELECT COUNT(*) FROM `tabIssue` WHERE {where_clause}", values)[0][0]

	status_rows = frappe.db.sql(
		f"""
		SELECT status, COUNT(*) AS count
		FROM `tabIssue`
		WHERE {where_clause}
		GROUP BY status
		""",
		values,
		as_dict=True
	)
	status_counts = {}
	for row in status_rows:
		status = row.get("status") or ""
		status_counts[status] = int(row.get("count") or 0)

	issues = frappe.db.sql(
		f"""
		SELECT name, subject, priority, status, customer, custom_query_type,
		       working_agent, creation, sla_resolution_by, agreement_status, modified, _comments, _assign,
		       ticket_type
		FROM `tabIssue`
		WHERE {where_clause}
		ORDER BY modified DESC
		LIMIT {start}, {page_length}
		""",
		values,
		as_dict=True
	)

	# Bulk fetch user details for working agents to avoid N+1 queries
	agents = {r.get("working_agent") for r in issues if r.get("working_agent")}
	users_map = {}
	if agents:
		user_rows = frappe.get_all(
			"User",
			filters={"name": ["in", list(agents)]},
			fields=["name", "first_name", "last_name", "user_image"]
		)
		users_map = {u.name: u for u in user_rows}

	for r in issues:
		raw = r.get("_comments") or "[]"
		try:
			parsed = json.loads(raw)
			if isinstance(parsed, list):
				r["comment_count"] = len(parsed)
			else:
				r["comment_count"] = 0
		except Exception:
			r["comment_count"] = 0

		# --- Add agent image / initials ---
		agent = r.get("working_agent")
		r["assigned_to_image"] = None
		r["assigned_to_initials"] = None
		if agent and agent in users_map:
			user_data = users_map[agent]
			if user_data.get("user_image"):
				r["assigned_to_image"] = user_data.get("user_image")
			else:
				first_name = user_data.get("first_name") or ""
				last_name = user_data.get("last_name") or ""
				initials = (first_name[0] if first_name else "") + (last_name[0] if last_name else "")
				r["assigned_to_initials"] = initials or agent[0].upper()
		elif agent:
			r["assigned_to_initials"] = agent[0].upper()

	return {
		"data": issues,
		"total": total,
		"status_counts": status_counts
	}


@frappe.whitelist()
def get_dashboard_tickets(start=0, page_length=200, status=None, priority=None, working_agent=None, search=None, filters=None, ticket_type=None):
	"""Dashboard list data for ticket_list page."""
	return get_list_data(
		start=start,
		page_length=page_length,
		status=status,
		priority=priority,
		working_agent=working_agent,
		search=search,
		filters=filters,
		ticket_type=ticket_type,
	)


@frappe.whitelist()
def get_customer_filters():
    # Allowed roles
    allowed_roles = ["L1 - Tech Support",
        "Tech Support",
        "L2 - Tech Support",
        "L3 - Tech Support"
    ]

    # Fetch users who are enabled and have at least one of the allowed roles
    working_agent = frappe.db.sql(
        """
        SELECT DISTINCT u.name, u.full_name
        FROM `tabUser` u
        JOIN `tabHas Role` r ON r.parent = u.name
        WHERE u.enabled = 1
          AND r.role IN (%s)
        ORDER BY u.full_name ASC
        """ % (", ".join(["%s"] * len(allowed_roles))),
        tuple(allowed_roles),
        as_dict=True
    )

    return {
        "working_agent": [
            {"value": u.name, "label": u.full_name or u.name}
            for u in working_agent
        ]
    }

