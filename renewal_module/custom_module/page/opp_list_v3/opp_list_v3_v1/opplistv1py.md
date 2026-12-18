import frappe
from frappe.utils import flt, cint, getdate, nowdate
import json
import re
from datetime import date, timedelta
import calendar

VALID_SORT_FIELDS = {
	"name",
	"title",
	"customer_name",
	"subject",
	"party_name",
	"sales_stage",
	"status",
	"custom_status",
	"opportunity_amount",
	"probability",
	"expected_closing",
	"opportunity_owner",
	"modified",
	"creation",
}

VALID_ADV_OPS = {
	"=",
	"!=",
	">",
	"<",
	">=",
	"<=",
	"like",
	"not like",
	"in",
	"not in",
	"is",
	"between",
	"timespan",
	"fiscal year",
	"descendants of",
	"descendants of (inclusive)",
	"not descendants of",
	"ancestors of",
	"not ancestors of",
}

OP_ALIAS_MAP = {
	"equals": "=",
	"not equals": "!=",
	"like": "like",
	"not like": "not like",
	"in": "in",
	"not in": "not in",
	"is": "is",
	">": ">",
	"<": "<",
	">=": ">=",
	"<=": "<=",
	"greater than": ">",
	"less than": "<",
	"greater than or equal to": ">=",
	"less than or equal to": "<=",
	"between": "between",
	"timespan": "timespan",
	"fiscal year": "fiscal year",
	"on": "=",
	"not on": "!=",
	"after": ">",
	"before": "<",
	"on or after": ">=",
	"on or before": "<=",
	"contains": "like",
	"does not contain": "not like",
	"descendants of": "descendants of",
	"descendants of (inclusive)": "descendants of (inclusive)",
	"not descendants of": "not descendants of",
	"ancestors of": "ancestors of",
	"not ancestors of": "not ancestors of",
}


def get_base_fiscal_year_start():
	"""
	Determines the base start year for fiscal calculations.
	First checks system's Quotation/Opportunity series configuration
	to reflect the active business fiscal year (e.g. QTN.2526 / 2526 -> 2025).
	Falls back to calendar date (April 1 to March 31 cycle).
	"""
	if hasattr(frappe.local, "opp_list_v3_base_fy_start"):
		return frappe.local.opp_list_v3_base_fy_start

	val = None
	try:
		ns = frappe.db.get_value("Property Setter", {"doc_type": "Quotation", "field_name": "naming_series", "property": "default"}, "value")
		if ns:
			m = re.search(r"(\d{2})(\d{2})", ns)
			if m:
				y1 = int(m.group(1))
				y2 = int(m.group(2))
				if y2 == (y1 + 1) % 100:
					val = 2000 + y1
	except Exception:
		pass

	if not val:
		try:
			latest_series = frappe.db.sql("SELECT name FROM `tabSeries` WHERE name LIKE 'QTN%' ORDER BY name DESC LIMIT 10", as_dict=True)
			for s in latest_series:
				m = re.search(r"QTN(\d{2})(\d{2})", s.name)
				if m:
					y1 = int(m.group(1))
					y2 = int(m.group(2))
					if y2 == (y1 + 1) % 100:
						val = 2000 + y1
						break
		except Exception:
			pass

	if not val:
		today = getdate(nowdate())
		val = today.year if today.month >= 4 else today.year - 1

	frappe.local.opp_list_v3_base_fy_start = val
	return val


def get_fiscal_quarter_dates(today, offset_quarters=0):
	"""
	Returns (start_date, end_date) for financial quarters starting April 1 (01-04):
	Q1: Apr 01 - Jun 30
	Q2: Jul 01 - Sep 30
	Q3: Oct 01 - Dec 31
	Q4: Jan 01 - Mar 31
	"""
	fy_year = get_base_fiscal_year_start()
	if 4 <= today.month <= 6:
		q_idx = 1
	elif 7 <= today.month <= 9:
		q_idx = 2
	elif 10 <= today.month <= 12:
		q_idx = 3
	else:
		q_idx = 4

	total_q = (fy_year * 4 + (q_idx - 1)) + offset_quarters
	target_fy_year = total_q // 4
	target_q_idx = (total_q % 4) + 1

	if target_q_idx == 1:
		return f"{target_fy_year}-04-01", f"{target_fy_year}-06-30"
	elif target_q_idx == 2:
		return f"{target_fy_year}-07-01", f"{target_fy_year}-09-30"
	elif target_q_idx == 3:
		return f"{target_fy_year}-10-01", f"{target_fy_year}-12-31"
	else:
		return f"{target_fy_year + 1}-01-01", f"{target_fy_year + 1}-03-31"


def get_timespan_range(span):
	"""
	Calculates (start_date, end_date) strings (YYYY-MM-DD) for standard timespans,
	matching opp_list.js timespan ranges.
	"""
	today = getdate(nowdate())
	span = str(span or "").strip().lower()

	if span == "today":
		return str(today), str(today)
	elif span == "yesterday":
		y = today - timedelta(days=1)
		return str(y), str(y)
	elif span == "tomorrow":
		t = today + timedelta(days=1)
		return str(t), str(t)
	elif span == "this week":
		start = today - timedelta(days=today.weekday())
		end = start + timedelta(days=6)
		return str(start), str(end)
	elif span == "last week":
		start = today - timedelta(days=today.weekday() + 7)
		end = start + timedelta(days=6)
		return str(start), str(end)
	elif span == "next week":
		start = today - timedelta(days=today.weekday() - 7)
		end = start + timedelta(days=6)
		return str(start), str(end)
	elif span == "this month":
		start = today.replace(day=1)
		_, last_day = calendar.monthrange(today.year, today.month)
		end = today.replace(day=last_day)
		return str(start), str(end)
	elif span == "last month":
		first_this_month = today.replace(day=1)
		prev_month_end = first_this_month - timedelta(days=1)
		start = prev_month_end.replace(day=1)
		return str(start), str(prev_month_end)
	elif span == "next month":
		_, last_day = calendar.monthrange(today.year, today.month)
		next_month_start = today.replace(day=last_day) + timedelta(days=1)
		_, next_last_day = calendar.monthrange(next_month_start.year, next_month_start.month)
		return str(next_month_start), str(next_month_start.replace(day=next_last_day))
	elif span == "last 6 months":
		start = today - timedelta(days=182)
		return str(start), str(today)
	# Fiscal Quarters (01-04 to 31-03 cycle)
	elif span in ("this quarter", "this fiscal quarter"):
		return get_fiscal_quarter_dates(today, offset_quarters=0)
	elif span in ("last quarter", "last fiscal quarter"):
		return get_fiscal_quarter_dates(today, offset_quarters=-1)
	elif span in ("next quarter", "next fiscal quarter"):
		return get_fiscal_quarter_dates(today, offset_quarters=1)

	# Fiscal Years (01-04 to 31-03 cycle)
	elif span in ("this year", "this fiscal year", "current year", "current fiscal year"):
		sy = get_base_fiscal_year_start()
		return f"{sy}-04-01", f"{sy + 1}-03-31"
	elif span in ("last year", "last fiscal year", "previous year", "previous fiscal year"):
		sy = get_base_fiscal_year_start() - 1
		return f"{sy}-04-01", f"{sy + 1}-03-31"
	elif span in ("next year", "next fiscal year"):
		sy = get_base_fiscal_year_start() + 1
		return f"{sy}-04-01", f"{sy + 1}-03-31"

	# Calendar Year (01-01 to 12-31) if explicitly selected
	elif span in ("this calendar year", "current calendar year"):
		return f"{today.year}-01-01", f"{today.year}-12-31"
	elif span in ("last calendar year", "previous calendar year"):
		return f"{today.year - 1}-01-01", f"{today.year - 1}-12-31"
	elif span == "next calendar year":
		return f"{today.year + 1}-01-01", f"{today.year + 1}-12-31"

	# Calendar Quarters if explicitly selected
	elif span == "this calendar quarter":
		quarter = (today.month - 1) // 3
		start_month = quarter * 3 + 1
		start = date(today.year, start_month, 1)
		end_month = start_month + 2
		_, last_day = calendar.monthrange(today.year, end_month)
		return str(start), str(date(today.year, end_month, last_day))
	elif span == "last calendar quarter":
		quarter = (today.month - 1) // 3
		if quarter == 0:
			year = today.year - 1
			start_month = 10
			end_month = 12
		else:
			year = today.year
			start_month = (quarter - 1) * 3 + 1
			end_month = start_month + 2
		start = date(year, start_month, 1)
		_, last_day = calendar.monthrange(year, end_month)
		return str(start), str(date(year, end_month, last_day))
	elif span == "next calendar quarter":
		quarter = (today.month - 1) // 3
		if quarter == 3:
			year = today.year + 1
			start_month = 1
			end_month = 3
		else:
			year = today.year
			start_month = (quarter + 1) * 3 + 1
			end_month = start_month + 2
		start = date(year, start_month, 1)
		_, last_day = calendar.monthrange(year, end_month)
		return str(start), str(date(year, end_month, last_day))

	elif span.startswith("last ") and "day" in span:
		m = re.search(r"\d+", span)
		days = int(m.group(0)) if m else 30
		return str(today - timedelta(days=days)), str(today)
	elif span.startswith("next ") and "day" in span:
		m = re.search(r"\d+", span)
		days = int(m.group(0)) if m else 30
		return str(today), str(today + timedelta(days=days))

	return None, None


def build_sql_condition(table_sql, col_name, op, val, param_prefix, params):
	"""
	Builds a parameterized SQL condition snippet for parent or child fields.
	"""
	if col_name == "status" and table_sql == "`tabOpportunity`":
		col_sql = f"IFNULL(NULLIF({table_sql}.`custom_status`, ''), {table_sql}.`status`)"
	else:
		col_sql = f"{table_sql}.`{col_name}`"
	op_lower = str(op or "").strip().lower()
	op_lower = OP_ALIAS_MAP.get(op_lower, op_lower)

	if op_lower in ("descendants of", "descendants of (inclusive)", "not descendants of", "ancestors of", "not ancestors of"):
		ref_doctype = "Territory" if col_name == "territory" else "Customer Group" if col_name == "customer_group" else None
		if not ref_doctype:
			try:
				f_meta = frappe.get_meta("Opportunity").get_field(col_name)
				ref_doctype = f_meta.options if f_meta and f_meta.fieldtype == "Link" else None
			except Exception:
				pass

		nodes = []
		if ref_doctype and val:
			try:
				from frappe.database.query import get_nested_set_hierarchy_result
				nodes = get_nested_set_hierarchy_result(ref_doctype, str(val).strip(), op_lower)
			except Exception:
				nodes = []

		if not nodes and op_lower == "descendants of (inclusive)":
			nodes = [str(val).strip()]

		if not nodes:
			return "1=1" if "not" in op_lower else "1=0"

		placeholders = []
		for j, it in enumerate(nodes):
			p_key = f"{param_prefix}_ns_{j}"
			params[p_key] = it
			placeholders.append(f"%({p_key})s")

		if "not" in op_lower:
			return f"{col_sql} NOT IN ({', '.join(placeholders)})"
		else:
			return f"{col_sql} IN ({', '.join(placeholders)})"

	if op_lower == "fiscal year":
		fy_val = str(val or "").strip()
		fy_data = frappe.db.get_value("Fiscal Year", fy_val, ["year_start_date", "year_end_date"], as_dict=True)
		if not fy_data:
			try:
				from erpnext.accounts.utils import get_fiscal_year
				fy = get_fiscal_year(date=nowdate())
				fy_data = {"year_start_date": fy[1], "year_end_date": fy[2]}
			except Exception:
				pass
		if fy_data:
			p_from = f"{param_prefix}_fy_from"
			p_to = f"{param_prefix}_fy_to"
			params[p_from] = f"{fy_data['year_start_date']} 00:00:00"
			params[p_to] = f"{fy_data['year_end_date']} 23:59:59"
			return f"{col_sql} BETWEEN %({p_from})s AND %({p_to})s"
		return None

	if op_lower == "is":
		if str(val).strip().lower() == "set":
			return f"({col_sql} IS NOT NULL AND {col_sql} != '')"
		else:
			return f"({col_sql} IS NULL OR {col_sql} = '')"

	if op_lower in ("like", "not like"):
		v_str = str(val or "")
		params[param_prefix] = v_str if "%" in v_str else f"%{v_str}%"
		return f"{col_sql} {op_lower.upper()} %({param_prefix})s"

	if op_lower in ("in", "not in"):
		items = []
		if isinstance(val, (list, tuple)):
			items = [str(x).strip() for x in val if str(x).strip()]
		elif isinstance(val, str):
			items = [x.strip() for x in val.split(",") if x.strip()]
		if not items:
			return None
		placeholders = []
		for j, it in enumerate(items):
			p_key = f"{param_prefix}_{j}"
			params[p_key] = it
			placeholders.append(f"%({p_key})s")
		return f"{col_sql} {op_lower.upper()} ({', '.join(placeholders)})"

	if op_lower == "timespan":
		start_date, end_date = get_timespan_range(val)
		if not start_date or not end_date:
			return None
		p_from = f"{param_prefix}_ts_from"
		p_to = f"{param_prefix}_ts_to"
		params[p_from] = f"{start_date} 00:00:00"
		params[p_to] = f"{end_date} 23:59:59"
		return f"{col_sql} BETWEEN %({p_from})s AND %({p_to})s"

	if op_lower == "between":
		v1, v2 = "", ""
		if isinstance(val, (list, tuple)):
			if len(val) >= 2:
				v1, v2 = str(val[0] or "").strip(), str(val[1] or "").strip()
			elif len(val) == 1:
				v1 = str(val[0] or "").strip()
		elif isinstance(val, str) and "," in val:
			parts = val.split(",", 1)
			v1, v2 = parts[0].strip(), parts[1].strip()
		elif isinstance(val, dict):
			v1, v2 = str(val.get("from") or "").strip(), str(val.get("to") or "").strip()
		else:
			v1 = str(val or "").strip()

		if v1 and v2:
			p_from = f"{param_prefix}_b_from"
			p_to = f"{param_prefix}_b_to"
			params[p_from] = v1
			params[p_to] = f"{v2} 23:59:59" if (len(v2) == 10 and "-" in v2) else v2
			return f"{col_sql} BETWEEN %({p_from})s AND %({p_to})s"
		elif v1:
			p_from = f"{param_prefix}_b_from"
			params[p_from] = v1
			return f"{col_sql} >= %({p_from})s"
		elif v2:
			p_to = f"{param_prefix}_b_to"
			params[p_to] = f"{v2} 23:59:59" if (len(v2) == 10 and "-" in v2) else v2
			return f"{col_sql} <= %({p_to})s"
		return None

	if op_lower in ("=", "!=", ">", "<", ">=", "<="):
		params[param_prefix] = val
		if table_sql == "`tabOpportunity`" and col_name in ("creation", "modified") and isinstance(val, str) and len(val.strip()) == 10 and "-" in val:
			return f"DATE({col_sql}) {op_lower} %({param_prefix})s"
		return f"{col_sql} {op_lower} %({param_prefix})s"

	return None

STATUS_COLORS = {
	"Open": "#2f4de0",
	"Replied": "#0ea5e9",
	"Quotation": "#8b5cf6",
	"Converted": "#10b981",
	"Lost": "#e11d48",
	"Closed": "#64748b",
	"Partially Closed": "#d97706",
}


@frappe.whitelist()
def get_opportunity_list_data(
	sort="modified",
	dir="desc",
	page=1,
	per=20,
	status="All",
	ids=None,
	custs=None,
	owners=None,
	adv_filters=None,
):
	"""
	Returns dynamic opportunities, pagination, KPIs, and status counts for opp-list-v3.
	"""
	if not frappe.has_permission("Opportunity", "read"):
		frappe.throw(frappe._("Not permitted to view Opportunities"), frappe.PermissionError)

	_ensure_opportunity_item_discount_field()

	# 1. Validate sorting
	sort_field = str(sort or "modified").strip()
	if sort_field not in VALID_SORT_FIELDS:
		sort_field = "modified"

	sort_dir = str(dir or "desc").strip().lower()
	if sort_dir not in ("asc", "desc"):
		sort_dir = "desc"

	page = max(1, cint(page or 1))
	per = max(1, min(100, cint(per or 20)))
	offset = (page - 1) * per

	# 2. Parse parameters
	if isinstance(ids, str):
		try:
			ids = json.loads(ids)
		except Exception:
			ids = [x.strip() for x in ids.split(",") if x.strip()]
	ids = [str(x).strip() for x in (ids or []) if str(x).strip()]

	if isinstance(custs, str):
		try:
			custs = json.loads(custs)
		except Exception:
			custs = [x.strip() for x in custs.split(",") if x.strip()]
	custs = [str(x).strip() for x in (custs or []) if str(x).strip()]

	if isinstance(owners, str):
		try:
			owners = json.loads(owners)
		except Exception:
			owners = [x.strip() for x in owners.split(",") if x.strip()]
	owners = [str(x).strip() for x in (owners or []) if str(x).strip()]

	if isinstance(adv_filters, str):
		try:
			adv_filters = json.loads(adv_filters)
		except Exception:
			adv_filters = []
	adv_filters = adv_filters or []

	# 3. Build parameterized WHERE clause
	conditions = ["1=1"]
	params = {}

	# User-based permissions (aligning with opp_list and renewal_module.user_permissions)
	current_user = frappe.session.user
	user_match_cond = ""
	try:
		from frappe.desk.reportview import build_match_conditions
		user_match_cond = build_match_conditions("Opportunity", user=current_user)
	except Exception:
		user_match_cond = ""

	if not user_match_cond:
		try:
			from renewal_module.user_permissions import opportunity_permission_query
			pf = opportunity_permission_query(current_user)
			if pf and str(pf).strip():
				user_match_cond = str(pf).strip()
		except Exception:
			pass

	if user_match_cond:
		conditions.append(user_match_cond)

	status_val = str(status or "All").strip()
	if status_val and status_val != "All":
		conditions.append("IFNULL(NULLIF(`tabOpportunity`.`custom_status`, ''), `tabOpportunity`.`status`) = %(status)s")
		params["status"] = status_val

	if ids:
		placeholders = [f"%(id_{i})s" for i in range(len(ids))]
		conditions.append(f"`tabOpportunity`.`name` IN ({', '.join(placeholders)})")
		for i, v in enumerate(ids):
			params[f"id_{i}"] = v

	if custs:
		placeholders = [f"%(cust_{i})s" for i in range(len(custs))]
		conditions.append(f"(`tabOpportunity`.`party_name` IN ({', '.join(placeholders)}) OR `tabOpportunity`.`customer_name` IN ({', '.join(placeholders)}))")
		for i, v in enumerate(custs):
			params[f"cust_{i}"] = v

	if owners:
		placeholders_own = [f"%(owner_{i})s" for i in range(len(owners))]
		conditions.append(f"(`tabOpportunity`.`opportunity_owner` IN ({', '.join(placeholders_own)}) OR `tabOpportunity`.`owner` IN ({', '.join(placeholders_own)}))")
		for i, v in enumerate(owners):
			params[f"owner_{i}"] = v

	# Advanced filters validation (supports parent Opportunity and child table fields)
	meta = frappe.get_meta("Opportunity")
	valid_parent_fields = {f.fieldname for f in meta.fields} | {"name", "owner", "creation", "modified", "modified_by", "custom_status", "title", "subject"}
	child_tables = {f.options: f.fieldname for f in meta.fields if f.fieldtype == "Table" and f.options}

	for idx, cond in enumerate(adv_filters):
		if not isinstance(cond, (list, tuple)) or len(cond) < 3:
			continue

		if len(cond) >= 4:
			dt = str(cond[0] or "Opportunity").strip()
			fn = str(cond[1]).strip()
			op = str(cond[2]).strip().lower()
			val = cond[3]
		elif ":" in str(cond[0]):
			parts = str(cond[0]).split(":", 1)
			dt, fn = parts[0].strip(), parts[1].strip()
			op = str(cond[1]).strip().lower()
			val = cond[2]
		else:
			dt = "Opportunity"
			fn = str(cond[0]).strip()
			op = str(cond[1]).strip().lower()
			val = cond[2]

		op = OP_ALIAS_MAP.get(op, op)

		if op not in VALID_ADV_OPS:
			continue

		param_key = f"adv_{idx}"

		if dt == "Opportunity" or dt not in child_tables:
			if fn not in valid_parent_fields:
				continue
			cond_sql = build_sql_condition("`tabOpportunity`", fn, op, val, param_key, params)
			if cond_sql:
				conditions.append(cond_sql)
		else:
			try:
				cmeta = frappe.get_meta(dt)
				valid_child_fields = {cf.fieldname for cf in cmeta.fields} | {"name", "owner", "creation", "modified"}
				if fn not in valid_child_fields:
					continue

				child_table_name = f"`tab{dt}`"
				child_cond = build_sql_condition(child_table_name, fn, op, val, param_key, params)
				if child_cond:
					conditions.append(f"`tabOpportunity`.`name` IN (SELECT DISTINCT parent FROM {child_table_name} WHERE parenttype = 'Opportunity' AND {child_cond})")
			except Exception:
				continue

	where_clause = " AND ".join(conditions)

	# 4. Total matching count
	total_count_query = f"SELECT COUNT(*) FROM `tabOpportunity` WHERE {where_clause}"
	total = frappe.db.sql(total_count_query, params)[0][0]

	# 5. Order by clause (matching opp_list model: modified desc by default)
	if sort_field in ("modified", "creation"):
		order_clause = f"`tabOpportunity`.`{sort_field}` {sort_dir.upper()}"
	elif sort_field in ("opportunity_amount", "probability"):
		order_clause = f"`tabOpportunity`.`{sort_field}` {sort_dir.upper()}, `tabOpportunity`.`modified` DESC"
	else:
		order_clause = f"CASE WHEN `tabOpportunity`.`{sort_field}` IS NULL OR `tabOpportunity`.`{sort_field}` = '' THEN 1 ELSE 0 END, `tabOpportunity`.`{sort_field}` {sort_dir.upper()}, `tabOpportunity`.`modified` DESC"

	# 6. Fetch rows
	fields = [
		"`tabOpportunity`.`name`",
		"`tabOpportunity`.`title`",
		"`tabOpportunity`.`subject`",
		"`tabOpportunity`.`customer_name`",
		"`tabOpportunity`.`party_name`",
		"`tabOpportunity`.`opportunity_from`",
		"`tabOpportunity`.`opportunity_type`",
		"`tabOpportunity`.`territory`",
		"`tabOpportunity`.`sales_stage`",
		"`tabOpportunity`.`status`",
		"`tabOpportunity`.`custom_status`",
		"`tabOpportunity`.`opportunity_amount`",
		"`tabOpportunity`.`probability`",
		"`tabOpportunity`.`expected_closing`",
		"`tabOpportunity`.`opportunity_owner`",
		"`tabOpportunity`.`owner`",
		"`tabOpportunity`.`currency`",
		"`tabOpportunity`.`modified`",
	]
	rows_query = f"""
		SELECT {', '.join(fields)}
		FROM `tabOpportunity`
		WHERE {where_clause}
		ORDER BY {order_clause}
		LIMIT %(limit)s OFFSET %(offset)s
	"""
	query_params = dict(params, limit=per, offset=offset)
	rows = frappe.db.sql(rows_query, query_params, as_dict=True)

	# 7. Dynamic KPIs (system-wide or filtered as appropriate with user-based permissions)
	today = nowdate()
	today_date = getdate(today)
	month_start = str(today_date.replace(day=1))
	last_day = calendar.monthrange(today_date.year, today_date.month)[1]
	month_end = str(today_date.replace(day=last_day))
	base_perm_clause = f"WHERE {user_match_cond}" if user_match_cond else ""

	# User-based KPIs
	kpi_rows = frappe.db.sql(f"""
		SELECT
			COUNT(*) as total_count,
			SUM(CASE WHEN status NOT IN ('Converted', 'Lost', 'Closed') THEN IFNULL(opportunity_amount, 0) ELSE 0 END) as open_pipeline,
			SUM(CASE WHEN status NOT IN ('Converted', 'Lost', 'Closed') THEN 1 ELSE 0 END) as open_count,
			SUM(CASE WHEN status NOT IN ('Converted', 'Lost', 'Closed') THEN (IFNULL(opportunity_amount, 0) * IFNULL(probability, 0) / 100.0) ELSE 0 END) as weighted_pipeline,
			SUM(CASE WHEN status NOT IN ('Converted', 'Lost', 'Closed') AND expected_closing BETWEEN %(m_start)s AND %(m_end)s THEN IFNULL(opportunity_amount, 0) ELSE 0 END) as month_val,
			SUM(CASE WHEN status NOT IN ('Converted', 'Lost', 'Closed') AND expected_closing BETWEEN %(m_start)s AND %(m_end)s THEN 1 ELSE 0 END) as month_count,
			SUM(CASE WHEN status = 'Converted' THEN IFNULL(opportunity_amount, 0) ELSE 0 END) as won_val,
			SUM(CASE WHEN status = 'Converted' THEN 1 ELSE 0 END) as won_count,
			SUM(CASE WHEN status IN ('Converted', 'Lost', 'Closed') THEN 1 ELSE 0 END) as closed_count
		FROM `tabOpportunity`
		{base_perm_clause}
	""", {"m_start": month_start, "m_end": month_end}, as_dict=True)

	kpi_row = kpi_rows[0] if kpi_rows else {}

	total_all = cint(kpi_row.get("total_count") or 0)
	open_pipeline = flt(kpi_row.get("open_pipeline") or 0)
	open_count = cint(kpi_row.get("open_count") or 0)
	weighted_pipeline = flt(kpi_row.get("weighted_pipeline") or 0)
	month_val = flt(kpi_row.get("month_val") or 0)
	month_count = cint(kpi_row.get("month_count") or 0)
	won_val = flt(kpi_row.get("won_val") or 0)
	won_count = cint(kpi_row.get("won_count") or 0)
	closed_count = cint(kpi_row.get("closed_count") or 0)
	win_rate = round((won_count / closed_count * 100)) if closed_count > 0 else 0

	# 8. Dynamic Statuses and Counts based on custom_status (user-based)
	status_counts_db = frappe.db.sql(f"""
		SELECT IFNULL(NULLIF(custom_status, ''), IFNULL(status, 'Open')) as status_name, COUNT(*) as cnt
		FROM `tabOpportunity`
		{base_perm_clause}
		GROUP BY status_name
	""", as_dict=True)

	counts_map = {r.status_name: cint(r.cnt) for r in status_counts_db}

	# Prioritize custom_status options
	cs_field = meta.get_field("custom_status") or meta.get_field("status")
	options = [s.strip() for s in (cs_field.options or "").split("\n") if s.strip()] if cs_field else []
	for s in counts_map:
		if s not in options:
			options.append(s)

	dynamic_statuses = []
	for s in options:
		color = STATUS_COLORS.get(s, "#4b5270")
		dynamic_statuses.append({
			"status": s,
			"color": color,
			"count": counts_map.get(s, 0)
		})

	fiscal_years = get_cached_fiscal_years()

	sys_currency = frappe.db.get_default("currency") or "INR"

	return {
		"rows": rows,
		"total": total,
		"page": page,
		"per": per,
		"sort": sort_field,
		"dir": sort_dir,
		"sys_currency": sys_currency,
		"fiscal_years": fiscal_years,
		"kpis": {
			"total_all": total_all,
			"open_pipeline": open_pipeline,
			"open_count": open_count,
			"weighted_pipeline": weighted_pipeline,
			"month_val": month_val,
			"month_count": month_count,
			"won_val": won_val,
			"won_count": won_count,
			"win_rate": win_rate,
		},
		"statuses": dynamic_statuses,
	}


def get_cached_fiscal_years():
	cache = frappe.cache()
	fys = cache.get_value("opp_list_v3_fiscal_years")
	if fys is None:
		fys = [
			{"name": f.name, "start": str(f.year_start_date), "end": str(f.year_end_date)}
			for f in frappe.get_all("Fiscal Year", fields=["name", "year_start_date", "year_end_date"], order_by="year_start_date desc")
		]
		cache.set_value("opp_list_v3_fiscal_years", fys, expires_in_sec=86400)
	return fys


@frappe.whitelist()
def get_opportunity_stage_history(name, opp_doc=None):
	"""
	Returns stage history { stageName: { date, by } } for an Opportunity.
	Uses frappe.get_all on Version on the server after verifying Opportunity read permission.
	"""
	if not name:
		return {}

	if opp_doc is None:
		if not frappe.has_permission("Opportunity", "read", doc=name):
			frappe.throw(frappe._("Not permitted to view Opportunity {0}").format(name), frappe.PermissionError)
		opp_doc = frappe.db.get_value("Opportunity", name, ["sales_stage", "creation", "owner", "modified", "modified_by"], as_dict=True) or {}

	hist = {}

	try:
		versions = frappe.get_all(
			"Version",
			filters={"ref_doctype": "Opportunity", "docname": name},
			fields=["data", "owner", "creation"],
			order_by="creation asc",
			limit_page_length=50,
		)
		first = None
		for v in versions:
			if not v.data or '"sales_stage"' not in v.data:
				continue
			data = {}
			try:
				data = json.loads(v.data or "{}")
			except Exception:
				continue
			for change in data.get("changed", []):
				if len(change) >= 3 and change[0] == "sales_stage":
					old_val, new_val = change[1], change[2]
					if first is None and old_val:
						first = old_val
					if new_val:
						hist[new_val] = {"date": str(v.creation), "by": v.owner}

		initial = first or opp_doc.get("sales_stage")
		if initial and initial not in hist:
			hist[initial] = {"date": str(opp_doc.get("creation")), "by": opp_doc.get("owner")}
	except Exception:
		if opp_doc.get("sales_stage"):
			hist[opp_doc.get("sales_stage")] = {"date": str(opp_doc.get("modified")), "by": opp_doc.get("modified_by")}

	return hist


def _ensure_opportunity_item_discount_field():
	"""
	Ensures custom_discount_percentage and discount_percentage columns and Custom Field
	exist on Opportunity Item so Frappe persists item discounts.
	"""
	try:
		cols = frappe.db.get_table_columns("Opportunity Item")
		if "custom_discount_percentage" not in cols:
			frappe.db.sql("ALTER TABLE `tabOpportunity Item` ADD COLUMN `custom_discount_percentage` DECIMAL(21,9) DEFAULT 0.0")
		if "discount_percentage" not in cols:
			frappe.db.sql("ALTER TABLE `tabOpportunity Item` ADD COLUMN `discount_percentage` DECIMAL(21,9) DEFAULT 0.0")

		if not frappe.db.exists("Custom Field", {"dt": "Opportunity Item", "fieldname": "custom_discount_percentage"}):
			cf = frappe.get_doc({
				"doctype": "Custom Field",
				"dt": "Opportunity Item",
				"fieldname": "custom_discount_percentage",
				"label": "Discount %",
				"fieldtype": "Percent",
				"insert_after": "rate",
				"is_system_generated": 0,
			})
			cf.flags.ignore_permissions = True
			cf.flags.ignore_validate = True
			cf.insert()
			frappe.clear_cache(doctype="Opportunity Item")
			frappe.clear_cache(doctype="Opportunity")
	except Exception:
		pass


@frappe.whitelist()
def save_opportunity_item_discount(opportunity, item_name, discount_percentage):
	"""Explicitly updates and persists an Opportunity Item's discount percentage."""
	if not opportunity or not item_name:
		frappe.throw(frappe._("Opportunity and item are required"))

	_ensure_opportunity_item_discount_field()
	d_val = flt(discount_percentage)
	frappe.db.set_value("Opportunity Item", item_name, {
		"custom_discount_percentage": d_val,
		"discount_percentage": d_val
	}, update_modified=False)
	return {"status": "success", "discount": d_val}


@frappe.whitelist()
def get_opportunity_detail(name):
	"""
	Loads and returns Opportunity document as dict after verifying permissions
	using opportunity_has_permission from renewal_module.user_permissions.
	"""
	if not name:
		frappe.throw(frappe._("Opportunity ID is required"), frappe.ValidationError)

	#from renewal_module.user_permissions import opportunity_has_permission

	_ensure_opportunity_item_discount_field()

	doc = frappe.get_doc("Opportunity", name)
	user = frappe.session.user

	if not frappe.has_permission("Opportunity", "read", doc, user=user):
		frappe.throw(
			frappe._("Not permitted to view Opportunity {0}").format(name),
			frappe.PermissionError,
		)

	d = doc.as_dict()

	# Normalize discount percentage across all child items
	for it in d.get("items", []):
		disc = flt(it.get("custom_discount_percentage") or it.get("discount_percentage") or 0.0)
		if not disc and flt(it.get("price")) > flt(it.get("rate") or 0) > 0:
			price = flt(it.get("price"))
			rate = flt(it.get("rate"))
			disc = round(((price - rate) / price) * 100, 2)
		it["custom_discount_percentage"] = disc
		it["discount_percentage"] = disc

	try:
		d["_stage_history"] = get_opportunity_stage_history(name, opp_doc=d)
	except Exception:
		d["_stage_history"] = {}

	try:
		qtns = frappe.get_all(
			"Quotation",
			filters={"opportunity": name, "docstatus": ["!=", 2]},
			fields=["name", "status"],
		)
		q_names = [q.name for q in qtns]
		if q_names:
			q_items = frappe.get_all(
				"Quotation Item",
				filters={"parent": ["in", q_names]},
				fields=["item_code", "parent"],
			)
			d["_quoted_item_codes"] = list(set([qi.item_code for qi in q_items]))
			won_qtns = set([q.name for q in qtns if q.status in ("Ordered", "Accepted")])
			d["_won_item_codes"] = list(set([qi.item_code for qi in q_items if qi.parent in won_qtns]))
		else:
			d["_quoted_item_codes"] = []
			d["_won_item_codes"] = []
	except Exception:
		d["_quoted_item_codes"] = []
		d["_won_item_codes"] = []

	try:
		req_prods = d.get("custom_requirement_products") or []
		req_codes = list(set([p.get("item_code") for p in req_prods if p.get("item_code")]))
		if req_codes:
			items_info = frappe.get_all(
				"Item",
				filters={"name": ["in", req_codes]},
				fields=["name", "item_name", "item_group", "brand", "standard_rate"],
			)
			found_names = {it.name for it in items_info}
			missing = [c for c in req_codes if c not in found_names]
			if missing:
				items_by_name = frappe.get_all(
					"Item",
					filters={"item_name": ["in", missing]},
					fields=["name", "item_name", "item_group", "brand", "standard_rate"],
				)
				items_info.extend(items_by_name)

			info_map = {}
			for it in items_info:
				info_map[it.name] = it
				if it.get("item_name"):
					info_map[it.item_name] = it
			d["_req_product_info"] = info_map
		else:
			d["_req_product_info"] = {}
	except Exception:
		d["_req_product_info"] = {}

	# Supplier Quotations & Best Buy Rates
	try:
		sq_list = frappe.get_all(
			"Supplier Quotation",
			filters={"opportunity": name, "docstatus": ["!=", 2]},
			fields=[
				"name",
				"supplier",
				"supplier_name",
				"transaction_date",
				"valid_till",
				"grand_total",
				"status",
				"owner",
			],
			order_by="transaction_date desc, modified desc",
		)
		sq_names = [s.name for s in sq_list]
		supplier_names = list(set([s.supplier for s in sq_list if s.supplier]))

		sup_group_map = {}
		if supplier_names:
			sup_data = frappe.get_all(
				"Supplier",
				filters={"name": ["in", supplier_names]},
				fields=["name", "supplier_name", "supplier_group"],
			)
			for sd in sup_data:
				sup_group_map[sd.name] = sd.supplier_group or "Distributor"

		sq_items = []
		if sq_names:
			sq_items = frappe.get_all(
				"Supplier Quotation Item",
				filters={"parent": ["in", sq_names]},
				fields=[
					"parent",
					"item_code",
					"item_name",
					"qty",
					"rate",
					"amount",
					"lead_time_days",
				],
			)

		items_by_sq = {}
		best_rates = {}
		item_quotes_count = {}

		for it in sq_items:
			items_by_sq.setdefault(it.parent, []).append(it)
			code = it.item_code
			if code:
				item_quotes_count.setdefault(code, set()).add(it.parent)

		for s in sq_list:
			s["supplier_group"] = sup_group_map.get(s.supplier, "Distributor")
			s["items"] = items_by_sq.get(s.name, [])
			for it in s["items"]:
				code = it.item_code
				r = flt(it.rate)
				if r > 0 and code:
					curr = best_rates.get(code)
					if not curr or r < curr["rate"]:
						best_rates[code] = {
							"rate": r,
							"supplier": s.supplier_name or s.supplier,
							"supplier_group": s["supplier_group"],
							"sq_name": s.name,
							"transaction_date": str(s.transaction_date or ""),
						}

		for code, s_set in item_quotes_count.items():
			if code in best_rates:
				best_rates[code]["quotes_count"] = len(s_set)

		d["_supplier_quotations"] = sq_list
		d["_best_buy_prices"] = best_rates
	except Exception:
		d["_supplier_quotations"] = []
		d["_best_buy_prices"] = {}

	# Opportunity History & Activity Logs
	try:
		logs = frappe.get_all(
			"Opportunity Activity Log",
			filters={"opportunity": name},
			fields=[
				"name",
				"event_type",
				"scope",
				"item_row",
				"item_name",
				"from_value",
				"to_value",
				"old_date",
				"new_date",
				"days_shifted",
				"value_delta",
				"extended_stage",
				"extended_days",
				"reason_category",
				"reason",
				"changed_by",
				"changed_on",
			],
			order_by="changed_on desc",
		)
		users = list({lg.changed_by for lg in logs if lg.changed_by})
		u_map = {}
		if users:
			u_data = frappe.get_all("User", filters={"name": ["in", users]}, fields=["name", "full_name"])
			u_map = {u.name: (u.full_name or u.name) for u in u_data}
		for lg in logs:
			lg["user_fullname"] = u_map.get(lg.changed_by) or lg.changed_by or ""
		d["_activity_logs"] = logs
	except Exception:
		d["_activity_logs"] = []

	return d


@frappe.whitelist()
def get_customer_renewals(customer):
	"""
	Safely returns active renewals and their items for a customer.
	Avoids client-side reportview queries on child table 'Renewal Item'.
	"""
	if not customer:
		return []

	if not (frappe.has_permission("Opportunity", "read") or frappe.has_permission("Renewal List", "read")):
		frappe.throw(frappe._("Not permitted"), frappe.PermissionError)

	cust_str = str(customer).strip()
	heads = frappe.get_all(
		"Renewal List",
		filters={"customer_name": cust_str, "status": "Active"},
		fields=["name", "end_date", "start_date", "total_amount", "customer_name"],
		order_by="end_date asc",
		limit=100,
	)
	if not heads:
		return []

	head_names = [h.name for h in heads]
	head_map = {h.name: h for h in heads}

	items = frappe.db.sql("""
		SELECT parent, item_code, item_name, description, brand, item_group,
		       uom, stock_uom, qty, amount, rate, serial_no, end_date, start_date
		FROM `tabRenewal Item`
		WHERE parent IN %(head_names)s AND parenttype = 'Renewal List'
	""", {"head_names": tuple(head_names)}, as_dict=True)

	item_codes = list({r.item_code for r in items if r.item_code})
	item_info = {}
	if item_codes:
		has_tenure = frappe.get_meta("Item").has_field("custom_tenure")
		item_fields = ["name", "brand", "item_group", "stock_uom"] + (["custom_tenure"] if has_tenure else [])
		info_rows = frappe.get_all(
			"Item",
			filters={"name": ["in", item_codes]},
			fields=item_fields,
		)
		for row in info_rows:
			item_info[row.name] = row

	rows = []
	for r in items:
		d = head_map.get(r.parent, {})
		qty = flt(r.qty) or 1
		amount = flt(r.amount) or (flt(r.rate) * qty)
		meta_it = item_info.get(r.item_code, {})
		brand = r.brand or meta_it.get("brand") or "—"
		item_group = r.item_group or meta_it.get("item_group") or "Renewal"
		uom = r.uom or r.stock_uom or meta_it.get("stock_uom") or "Nos"
		tenure = meta_it.get("custom_tenure") or ""

		rows.append({
			"renId": r.parent,
			"end": str(r.end_date or d.get("end_date") or ""),
			"start_date": str(r.start_date or d.get("start_date") or ""),
			"item_code": r.item_code,
			"item_name": r.item_name or r.item_code,
			"description": r.description or "",
			"brand": brand,
			"item_group": item_group,
			"uom": uom,
			"qty": qty,
			"amount": amount,
			"rate": flt(r.rate) or (amount / qty if qty else 0),
			"serial": r.serial_no or "",
			"tenure": tenure,
		})
	return rows


@frappe.whitelist()
def get_item_groups():
	"""
	Returns active item groups with their item counts for sales items.
	"""
	groups = frappe.db.sql("""
		SELECT 
			ig.name, 
			COUNT(i.name) AS item_count
		FROM `tabItem Group` ig
		LEFT JOIN `tabItem` i ON i.item_group = ig.name AND i.disabled = 0 AND i.is_sales_item = 1
		WHERE ig.name != 'All Item Groups'
		GROUP BY ig.name
		ORDER BY item_count DESC, ig.name ASC
	""", as_dict=True)
	return groups

@frappe.whitelist()
def get_opportunity_activities(parent):
    if not parent:
        return {"notes": [], "calls": [], "appointments": [], "tasks": [], "comments": []}

    if not frappe.has_permission("Opportunity", "read"):
        frappe.throw(_("Not permitted"), frappe.PermissionError)

    parent_str = str(parent).strip()

    notes = frappe.get_all(
        "CRM Note",
        filters={"parent": parent_str, "parenttype": "Opportunity"},
        fields=["name", "note", "added_by", "added_on"],
        order_by="added_on desc",
    )

    calls = frappe.db.sql("""
        SELECT name, owner, creation, subject, status, start_date, start_timing
        FROM `tabCall List`
        WHERE reference = 'Opportunity' AND reference_to = %(parent)s
        ORDER BY creation DESC
        LIMIT 100
    """, {"parent": parent_str}, as_dict=True)

    appointments = frappe.db.sql("""
        SELECT name, owner, creation, subject, status, scheduled_time
        FROM `tabAppointment`
        WHERE reference = 'Opportunity' AND reference_to = %(parent)s
        ORDER BY creation DESC
        LIMIT 100
    """, {"parent": parent_str}, as_dict=True)

    tasks = frappe.db.sql("""
        SELECT name, owner, creation, subject, status, priority, exp_end_date
        FROM `tabTask`
        WHERE reference = 'Opportunity' AND reference_to = %(parent)s
        ORDER BY creation DESC
        LIMIT 100
    """, {"parent": parent_str}, as_dict=True)

    comments = frappe.db.sql("""
        SELECT name, content, comment_type, owner, creation
        FROM `tabComment`
        WHERE reference_doctype = 'Opportunity' AND reference_name = %(parent)s AND comment_type = 'Comment'
        ORDER BY creation DESC
        LIMIT 100
    """, {"parent": parent_str}, as_dict=True)

    return {
        "notes": notes or [],
        "calls": calls or [],
        "appointments": appointments or [],
        "tasks": tasks or [],
        "comments": comments or [],
    }

	
@frappe.whitelist()
def get_opportunity_tasks(opportunity):
	if not opportunity:
		return []

	parent_str = str(opportunity).strip()
	tasks = frappe.db.sql("""
		SELECT name, owner, creation, modified, subject, status, priority, exp_end_date, completed_on, description
		FROM `tabTask`
		WHERE (reference = 'Opportunity' AND reference_to = %(opp)s)
		   OR reference_to = %(opp)s
		ORDER BY creation DESC
		LIMIT 200
	""", {"opp": parent_str}, as_dict=True)

	if not tasks:
		return []

	task_names = [t["name"] for t in tasks]

	# Fetch linked products from Task Product
	try:
		prod_rows = frappe.db.sql("""
			SELECT tp.parent, tp.item_code, i.item_name, i.brand, i.item_group
			FROM `tabTask Product` tp
			LEFT JOIN `tabItem` i ON i.name = tp.item_code
			WHERE tp.parent IN %(parents)s
		""", {"parents": task_names}, as_dict=True)
	except Exception:
		prod_rows = []

	prod_map = {}
	for pr in prod_rows:
		prod_map.setdefault(pr["parent"], []).append({
			"item_code": pr["item_code"],
			"item_name": pr.get("item_name") or pr["item_code"],
			"brand": pr.get("brand") or "",
			"item_group": pr.get("item_group") or "",
		})

	# Fetch assigned users from Task Users
	try:
		user_rows = frappe.db.sql("""
			SELECT tu.parent, tu.user, u.full_name
			FROM `tabTask Users` tu
			LEFT JOIN `tabUser` u ON u.name = tu.user
			WHERE tu.parent IN %(parents)s
		""", {"parents": task_names}, as_dict=True)
	except Exception:
		user_rows = []

	user_map = {}
	for ur in user_rows:
		user_map.setdefault(ur["parent"], []).append({
			"user": ur["user"],
			"full_name": ur.get("full_name") or ur["user"]
		})

	unassigned_owners = list({t.get("owner") for t in tasks if not user_map.get(t.get("name")) and t.get("owner")})
	owner_map = {}
	if unassigned_owners:
		u_rows = frappe.get_all("User", filters={"name": ["in", unassigned_owners]}, fields=["name", "full_name"])
		owner_map = {u.name: (u.full_name or u.name) for u in u_rows}

	for t in tasks:
		if t.get("exp_end_date"):
			t["exp_end_date"] = str(t["exp_end_date"])
		if t.get("completed_on"):
			t["completed_on"] = str(t["completed_on"])
		t["products"] = prod_map.get(t["name"], [])
		t["assigned_users"] = user_map.get(t["name"], [])
		if t["assigned_users"]:
			t["assignee"] = t["assigned_users"][0]["full_name"]
		elif t.get("owner"):
			t["assignee"] = owner_map.get(t.get("owner")) or t.get("owner")
		else:
			t["assignee"] = ""

	return tasks


@frappe.whitelist()
def toggle_task_status(task_id):
	if not task_id:
		return None
	task = frappe.get_doc("Task", task_id)
	if task.status in ("Completed", "Closed"):
		task.status = "Open"
		task.completed_on = None
	else:
		task.status = "Completed"
		task.completed_on = frappe.utils.nowdate()
	task.save(ignore_permissions=True)
	return {"name": task.name, "status": task.status, "completed_on": task.completed_on}


@frappe.whitelist()
def log_opportunity_date_change(opportunity, new_date, reason_category=None, reason=None, scope="Opportunity", item_name=None):
	"""
	Updates the Opportunity expected_closing (or item expected_date) and writes an Opportunity Activity Log entry.
	"""
	if not opportunity:
		frappe.throw(frappe._("Opportunity is required"))
	if not new_date:
		frappe.throw(frappe._("New close date is required"))

	doc = frappe.get_doc("Opportunity", opportunity)
	user = frappe.session.user

	old_date = doc.expected_closing
	item_row = None
	item_row_id = None
	if scope == "Item" and item_name:
		clean_name = item_name.strip()
		for it in (doc.items or []):
			if (it.item_name or "").strip() == clean_name or (it.item_code or "").strip() == clean_name or it.name == clean_name:
				old_date = it.expected_date
				it.expected_date = new_date
				item_row = str(it.idx or "")
				item_row_id = it.name
				break
	else:
		doc.expected_closing = new_date

	old_str = str(old_date) if old_date else ""
	new_str = str(new_date)

	days_shifted = 0
	if old_date and new_date:
		days_shifted = frappe.utils.date_diff(new_date, old_date)

	# Mark flag so on_opportunity_update does not create a duplicate log
	doc.flags.activity_logged = True
	doc.save(ignore_permissions=True)

	# Create Activity Log entry
	log = frappe.new_doc("Opportunity Activity Log")
	log.opportunity = opportunity
	log.event_type = "Date Change"
	log.scope = scope or "Opportunity"
	if item_name:
		log.item_name = item_name.strip()
	if item_row:
		log.item_row = item_row
	if item_row_id and frappe.db.has_column("Opportunity Activity Log", "item_row_id"):
		log.item_row_id = item_row_id
	log.old_date = old_date
	log.new_date = new_date
	log.days_shifted = days_shifted
	log.from_value = frappe.utils.formatdate(old_str) if old_str else ""
	log.to_value = frappe.utils.formatdate(new_str) if new_str else ""
	log.reason_category = reason_category or ("Other" if scope == "Item" else "Close date updated")
	log.reason = reason or (f"Item {item_name} expected date shifted" if scope == "Item" else "Close date shifted")
	log.changed_by = user
	log.changed_on = frappe.utils.now_datetime()
	log.insert(ignore_permissions=True)

	return {
		"status": "success",
		"expected_closing": str(doc.expected_closing),
		"log_name": log.name,
	}


@frappe.whitelist()
def update_opportunity_subject(name, subject):
	"""
	Updates subject (and title / custom_subject) on Opportunity.
	"""
	if not name:
		frappe.throw(frappe._("Opportunity name is required"))

	doc = frappe.get_doc("Opportunity", name)
	if doc.docstatus == 2:
		frappe.throw(frappe._("Cannot modify subject on cancelled opportunity"))

	subject = (subject or "").strip()
	valid_cols = set(frappe.db.get_table_columns("Opportunity"))
	fields_to_update = {}

	if "subject" in valid_cols:
		fields_to_update["subject"] = subject
	if "custom_subject" in valid_cols:
		fields_to_update["custom_subject"] = subject
	if "title" in valid_cols:
		fields_to_update["title"] = subject or frappe.db.get_value("Opportunity", name, "customer_name") or frappe.db.get_value("Opportunity", name, "party_name") or name

	if fields_to_update:
		frappe.db.set_value("Opportunity", name, fields_to_update, update_modified=True)
		frappe.db.commit()

	return {
		"status": "success",
		"subject": subject,
		"doc": get_opportunity_detail(name),
	}


@frappe.whitelist()
def get_opportunity_history_logs(opportunity):
	"""
	Returns all Opportunity Activity Log entries for an opportunity.
	"""
	if not opportunity:
		return []
	logs = frappe.get_all(
		"Opportunity Activity Log",
		filters={"opportunity": opportunity},
		fields=[
			"name",
			"event_type",
			"scope",
			"item_row",
			"item_name",
			"from_value",
			"to_value",
			"old_date",
			"new_date",
			"days_shifted",
			"value_delta",
			"extended_stage",
			"extended_days",
			"reason_category",
			"reason",
			"changed_by",
			"changed_on",
		],
		order_by="changed_on desc",
	)
	users = list({lg.changed_by for lg in logs if lg.changed_by})
	u_map = {}
	if users:
		u_data = frappe.get_all("User", filters={"name": ["in", users]}, fields=["name", "full_name"])
		u_map = {u.name: (u.full_name or u.name) for u in u_data}
	for lg in logs:
		lg["user_fullname"] = u_map.get(lg.changed_by) or lg.changed_by or ""
	return logs


# Set to True once the reason popup is live on the pages where reps edit item dates.
# While False, a date push without a reason is still saved and logged as "Other / No reason given".
ENFORCE_DATE_CHANGE_REASON = False


def on_opportunity_update(doc, method=None):
	"""
	Hook called on Opportunity update.
	Comprehensive audit logger: automatically detects date changes, stage changes,
	deal value changes, owner reassignments, closure status changes, item additions,
	item removals, and item edits, logging them into Opportunity Activity Log.

	Item date change reasons come from the save request, in either:
	  - doc.flags.date_change_reason            (set by a server-side save method), or
	  - doc.get("__date_change_reason")         (sent by the browser along with the doc)
	Shape: {"category": "...", "reason": "...",
	        "items": {"<Opportunity Item row name>": {"category": "...", "reason": "..."}}}
	The top-level category/reason apply to every changed line; "items" overrides single lines.
	"""
	# Always persist item discount percentages to tabOpportunity Item if present
	try:
		for it in doc.get("items", []):
			disc = it.get("custom_discount_percentage")
			if disc is None or disc == "":
				disc = it.get("discount_percentage")
			if disc is not None and getattr(it, "name", None):
				d_val = flt(disc)
				frappe.db.set_value("Opportunity Item", it.name, {
					"custom_discount_percentage": d_val,
					"discount_percentage": d_val
				}, update_modified=False)
	except Exception:
		pass

	if getattr(doc.flags, "activity_logged", False):
		return

	old_doc = doc.get_doc_before_save()
	if not old_doc:
		return

	user = frappe.session.user

	# NEW: item_row_id is optional until the field is added to Opportunity Activity Log
	has_row_id = frappe.db.has_column("Opportunity Activity Log", "item_row_id")

	# NEW: reason sent with the save (popup), shared by all changed lines, with per-line overrides
	reason_input = doc.flags.get("date_change_reason") or doc.get("__date_change_reason") or {}
	if isinstance(reason_input, str):
		try:
			reason_input = frappe.parse_json(reason_input) or {}
		except Exception:
			reason_input = {}
	item_reasons = reason_input.get("items") or {}

	def _date_reason_for(row_name):
		one = item_reasons.get(row_name) or {}
		src = one if (one.get("category") or one.get("reason")) else reason_input
		return (src.get("category") or "").strip(), (src.get("reason") or "").strip()

	def _insert_log(event_type, scope="Opportunity", item_name=None, item_row=None, item_row_id=None,
					old_date=None, new_date=None, days_shifted=0, value_delta=0,
					from_value="", to_value="", reason_category=None, reason=None):
		# Deduplicate if exact same event was logged within the last 5 seconds
		# NEW: for item rows, match on the row id too, so two lines with the same item name are both logged
		if has_row_id and item_row_id:
			recent = frappe.db.sql("""
				SELECT name FROM `tabOpportunity Activity Log`
				WHERE opportunity = %s AND event_type = %s AND scope = %s
				  AND item_row_id = %s
				  AND (to_value = %s OR (to_value IS NULL AND %s IS NULL))
				  AND TIMESTAMPDIFF(SECOND, creation, NOW()) < 5
				LIMIT 1
			""", (doc.name, event_type, scope, item_row_id, to_value, to_value))
		else:
			recent = frappe.db.sql("""
				SELECT name FROM `tabOpportunity Activity Log`
				WHERE opportunity = %s AND event_type = %s AND scope = %s
				  AND (item_name = %s OR (item_name IS NULL AND %s IS NULL))
				  AND (to_value = %s OR (to_value IS NULL AND %s IS NULL))
				  AND TIMESTAMPDIFF(SECOND, creation, NOW()) < 5
				LIMIT 1
			""", (doc.name, event_type, scope, item_name, item_name, to_value, to_value))
		if recent:
			return

		log = frappe.new_doc("Opportunity Activity Log")
		log.opportunity = doc.name
		log.event_type = event_type
		log.scope = scope
		if item_name:
			log.item_name = item_name
		if item_row:
			log.item_row = str(item_row)
		if item_row_id and has_row_id:
			log.item_row_id = item_row_id
		if old_date:
			log.old_date = old_date
		if new_date:
			log.new_date = new_date
		if days_shifted:
			log.days_shifted = days_shifted
		if value_delta:
			log.value_delta = value_delta
		log.from_value = str(from_value) if from_value is not None else ""
		log.to_value = str(to_value) if to_value is not None else ""
		log.reason_category = reason_category or ""
		log.reason = reason or ""
		log.changed_by = user
		log.changed_on = frappe.utils.now_datetime()
		log.insert(ignore_permissions=True)

	# 1. Closures: Check if opportunity was marked Closed Won, Closed Lost, or Dead
	closed_stages = ["Closed Won", "Closed Lost", "Dead"]
	old_stage = (old_doc.sales_stage or "").strip()
	new_stage = (doc.sales_stage or "").strip()
	old_status = (old_doc.status or "").strip()
	new_status = (doc.status or "").strip()

	if new_stage in closed_stages and new_stage != old_stage:
		_insert_log(
			event_type=new_stage,
			scope="Opportunity",
			from_value=old_stage or old_status,
			to_value=new_stage,
			reason_category="Deal closure",
			reason=f"Opportunity transitioned to {new_stage}"
		)
	elif new_status in ["Lost", "Closed", "Converted"] and new_status != old_status and new_stage not in closed_stages:
		ev = "Closed Won" if new_status == "Converted" else ("Closed Lost" if new_status == "Lost" else "Status Change")
		_insert_log(
			event_type=ev,
			scope="Opportunity",
			from_value=old_status,
			to_value=new_status,
			reason_category="Deal closure",
			reason=f"Opportunity status changed from {old_status} to {new_status}"
		)
	elif new_stage and old_stage and new_stage != old_stage and new_stage not in closed_stages:
		# 2. Opportunity Stage Change (pipeline progression)
		_insert_log(
			event_type="Stage Change",
			scope="Opportunity",
			from_value=old_stage,
			to_value=new_stage,
			reason_category="Stage progression",
			reason=f"Opportunity stage moved from {old_stage} to {new_stage}"
		)

	# 3. Opportunity Close Date Change
	if doc.expected_closing and old_doc.expected_closing and str(doc.expected_closing) != str(old_doc.expected_closing):
		shift = frappe.utils.date_diff(doc.expected_closing, old_doc.expected_closing)
		_insert_log(
			event_type="Date Change",
			scope="Opportunity",
			old_date=old_doc.expected_closing,
			new_date=doc.expected_closing,
			days_shifted=shift,
			from_value=frappe.utils.formatdate(str(old_doc.expected_closing)),
			to_value=frappe.utils.formatdate(str(doc.expected_closing)),
			reason_category="Close date updated",
			reason=f"Opportunity close date shifted from {old_doc.expected_closing} to {doc.expected_closing} ({'+' if shift >= 0 else ''}{shift}d)"
		)

	# 4. Opportunity Owner Change
	old_owner = (old_doc.opportunity_owner or old_doc.owner or "").strip()
	new_owner = (doc.opportunity_owner or doc.owner or "").strip()
	if old_owner and new_owner and old_owner != new_owner:
		old_name = frappe.utils.get_fullname(old_owner) or old_owner
		new_name = frappe.utils.get_fullname(new_owner) or new_owner
		_insert_log(
			event_type="Owner Change",
			scope="Opportunity",
			from_value=old_name,
			to_value=new_name,
			reason_category="Owner reassignment",
			reason=f"Opportunity owner reassigned from {old_name} to {new_name}"
		)

	# 5. Opportunity Total Value Change
	old_total = flt(old_doc.opportunity_amount or 0)
	new_total = flt(doc.opportunity_amount or 0)
	if abs(new_total - old_total) >= 1:
		v_delta = new_total - old_total
		_insert_log(
			event_type="Value Change",
			scope="Opportunity",
			value_delta=v_delta,
			from_value=frappe.utils.fmt_money(old_total, currency=doc.currency),
			to_value=frappe.utils.fmt_money(new_total, currency=doc.currency),
			reason_category="Deal value revised",
			reason=f"Opportunity total amount revised from {frappe.utils.fmt_money(old_total, currency=doc.currency)} to {frappe.utils.fmt_money(new_total, currency=doc.currency)} ({'+' if v_delta >= 0 else ''}{frappe.utils.fmt_money(v_delta, currency=doc.currency)})"
		)

	# 6. Opportunity Probability Change
	old_prob = flt(old_doc.probability or 0)
	new_prob = flt(doc.probability or 0)
	if old_prob != new_prob:
		_insert_log(
			event_type="Probability Change",
			scope="Opportunity",
			from_value=f"{int(old_prob)}%",
			to_value=f"{int(new_prob)}%",
			reason_category="Forecast update",
			reason=f"Win probability updated from {int(old_prob)}% to {int(new_prob)}%"
		)

	# 7. Item-Level Changes
	old_items_map = {}
	for old_it in (old_doc.items or []):
		if old_it.name:
			old_items_map[old_it.name] = old_it
		if old_it.item_code:
			old_items_map[old_it.item_code] = old_it

	new_item_keys = set()
	for it in (doc.items or []):
		key = it.name if (it.name and it.name in old_items_map) else it.item_code
		if it.name:
			new_item_keys.add(it.name)
		if it.item_code:
			new_item_keys.add(it.item_code)

		old_it = old_items_map.get(key)
		itemName = (it.item_name or it.item_code or "").strip()

		# 7a. Item Added
		# NEW: also stores the line's first expected date (new_date) and its row id
		if not old_it:
			amt = flt(it.amount or 0)
			_insert_log(
				event_type="Item Added",
				scope="Item",
				item_name=itemName,
				item_row=it.idx,
				item_row_id=it.name,
				new_date=it.get("expected_date"),
				to_value=itemName,
				value_delta=amt,
				reason_category="Scope added",
				reason=f"Added item {itemName} (Qty: {it.qty}, Rate: {it.rate}, Amount: {frappe.utils.fmt_money(amt, currency=doc.currency)})"
			)
			continue

		# 7b. Item Expected Date Change
		old_exp = old_it.expected_date if old_it else None
		new_exp = it.expected_date
		if new_exp and str(new_exp) != str(old_exp or ""):
			if not old_exp:
				# NEW: date set for the first time. Logged without an old date, so it never counts as a slip.
				_insert_log(
					event_type="Date Change",
					scope="Item",
					item_name=itemName,
					item_row=it.idx,
					item_row_id=it.name,
					new_date=new_exp,
					days_shifted=0,
					from_value="",
					to_value=frappe.utils.formatdate(str(new_exp)),
					reason_category="",
					reason=f"Expected date set to {frappe.utils.formatdate(str(new_exp))} for {itemName}"
				)
			else:
				shift = frappe.utils.date_diff(new_exp, old_exp)
				category, reason = _date_reason_for(it.name)
				if not reason and not category:
					# NEW: a push to a later date needs a reason once enforcement is switched on
					if ENFORCE_DATE_CHANGE_REASON and shift > 0:
						frappe.throw(frappe._("Please give a reason for moving the expected date of {0} from {1} to {2}.").format(
							itemName, frappe.utils.formatdate(str(old_exp)), frappe.utils.formatdate(str(new_exp))))
					category = "Other"
					reason = "No reason given"
				_insert_log(
					event_type="Date Change",
					scope="Item",
					item_name=itemName,
					item_row=it.idx,
					item_row_id=it.name,
					old_date=old_exp,
					new_date=new_exp,
					days_shifted=shift,
					from_value=frappe.utils.formatdate(str(old_exp)),
					to_value=frappe.utils.formatdate(str(new_exp)),
					reason_category=category or "Other",
					reason=reason or category
				)

		# 7c. Item Sales Stage Change
		old_stg = (old_it.sales_stage or old_doc.sales_stage or "").strip()
		new_stg = (it.sales_stage or "").strip()
		if new_stg and old_stg and new_stg != old_stg:
			_insert_log(
				event_type="Stage Change",
				scope="Item",
				item_name=itemName,
				item_row=it.idx,
				item_row_id=it.name,
				from_value=old_stg,
				to_value=new_stg,
				reason_category="Stage progression",
				reason=f"Stage updated from {old_stg} to {new_stg} for {itemName}"
			)

		# 7d. Item Value/Rate/Qty Change
		old_item_amt = flt(old_it.amount or 0)
		new_item_amt = flt(it.amount or 0)
		old_item_qty = flt(old_it.qty or 0)
		new_item_qty = flt(it.qty or 0)
		old_item_rate = flt(old_it.rate or 0)
		new_item_rate = flt(it.rate or 0)
		if abs(new_item_amt - old_item_amt) >= 0.01 or old_item_qty != new_item_qty or old_item_rate != new_item_rate:
			amt_delta = new_item_amt - old_item_amt
			_insert_log(
				event_type="Value Change",
				scope="Item",
				item_name=itemName,
				item_row=it.idx,
				item_row_id=it.name,
				value_delta=amt_delta,
				from_value=frappe.utils.fmt_money(old_item_amt, currency=doc.currency),
				to_value=frappe.utils.fmt_money(new_item_amt, currency=doc.currency),
				reason_category="Price revision",
				reason=f"Item {itemName} pricing changed — Qty: {old_item_qty} → {new_item_qty}, Rate: {old_item_rate} → {new_item_rate}, Amount: {frappe.utils.fmt_money(old_item_amt, currency=doc.currency)} → {frappe.utils.fmt_money(new_item_amt, currency=doc.currency)}"
			)

	# 8. Item Removed
	# NEW: keeps the removed line's row number and row id, so its history stays linked
	for old_it in (old_doc.items or []):
		it_key = old_it.name or old_it.item_code
		if it_key and it_key not in new_item_keys:
			del_itemName = (old_it.item_name or old_it.item_code or "").strip()
			del_amt = flt(old_it.amount or 0)
			_insert_log(
				event_type="Item Removed",
				scope="Item",
				item_name=del_itemName,
				item_row=old_it.idx,
				item_row_id=old_it.name,
				from_value=del_itemName,
				value_delta=-del_amt,
				reason_category="Scope reduced",
				reason=f"Removed item {del_itemName} from Opportunity items"
			)

			

@frappe.whitelist()
def get_new_opp_meta():
	"""
	Returns initial meta information for the New Opportunity wizard:
	current user info, Sales Persons (referenced from opp_list.js), recent customers with sales teams,
	sales stages, brands, and item groups.
	"""
	user = frappe.session.user
	fullname = frappe.utils.get_fullname(user) or user
	role = "Sales User"
	user_roles = frappe.get_roles(user)
	if "System Manager" in user_roles:
		role = "System Manager"
	elif "Sales Manager" in user_roles:
		role = "Sales Manager"

	# Sales Persons from 'Sales Person' doctype (matching opp_list.js)
	sales_persons = frappe.get_all(
		"Sales Person",
		filters={"enabled": 1},
		fields=["name", "sales_person_name", "employee"],
		order_by="sales_person_name asc",
		limit_page_length=100
	)
	emp_ids = [sp.employee for sp in sales_persons if sp.employee]
	emp_map = {}
	if emp_ids:
		emps = frappe.get_all(
			"Employee",
			filters={"name": ["in", emp_ids]},
			fields=["name", "company_email", "personal_email", "cell_number"]
		)
		for e in emps:
			emp_map[e.name] = e

	sp_list = []
	for sp in sales_persons:
		emp = emp_map.get(sp.employee, {})
		sp_list.append({
			"name": sp.name,
			"fullname": sp.sales_person_name or sp.name,
			"employee": sp.employee or "",
			"email": emp.get("company_email") or emp.get("personal_email") or "",
			"mobile": emp.get("cell_number") or ""
		})

	# Recent customers with their sales team owners
	recent_customers = frappe.get_all(
		"Customer",
		filters={"disabled": 0},
		fields=["name", "customer_name", "customer_group", "territory"],
		order_by="creation desc",
		limit_page_length=20
	)
	cust_names = [c.name for c in recent_customers]
	sp_map = {}
	if cust_names:
		sales_teams = frappe.get_all(
			"Sales Team",
			filters={"parenttype": "Customer", "parent": ["in", cust_names]},
			fields=["parent", "sales_person", "allocated_percentage"],
			order_by="idx asc"
		)
		for st in sales_teams:
			if st.parent not in sp_map:
				sp_map[st.parent] = []
			sp_map[st.parent].append(st.sales_person)

	for c in recent_customers:
		team = sp_map.get(c.name, [])
		c["owner"] = team[0] if team else "Sales Team"
		c["team"] = team
		c["orders"] = frappe.db.count("Sales Order", {"customer": c.name, "docstatus": 1})
		c["city"] = c.territory or "Hyderabad"
		c["since"] = "2021"

	# Item Groups
	item_groups = [g.name for g in frappe.get_all("Item Group", filters={"is_group": 0}, fields=["name"], order_by="name asc", limit=50)]

	# Brands
	brands = [b.name for b in frappe.get_all("Brand", fields=["name"], order_by="name asc", limit=100)]
	if not brands:
		brands = ["Fortinet", "Sophos", "Cisco", "Microsoft", "Palo Alto"]

	# Sales Stages (Opportunity doctype)
	stages = [s.name for s in frappe.get_all("Sales Stage", fields=["name"], order_by="idx asc", limit=30)]
	if not stages:
		stages = ["Initial Analysis", "POC/Demos/Webinar/Session", "Proposal", "Negotiation", "Order Committed"]

	# Opportunity Item Sales Stages (from DocType Opportunity Item select options)
	item_stages = []
	try:
		opp_item_meta = frappe.get_meta("Opportunity Item")
		f_stage = opp_item_meta.get_field("sales_stage")
		if f_stage and f_stage.options:
			item_stages = [s.strip() for s in f_stage.options.split("\n") if s.strip()]
	except Exception:
		pass
	if not item_stages:
		item_stages = ["Initial Analysis", "POC/Demos/Webinar/Session", "Proposal", "Negotiation", "Order Expected", "Closed Won", "Closed Lost", "Dead", "Order Committed"]

	# Forecast Options
	forecast_options = ["Include", "Exclude"]
	try:
		opp_item_meta = frappe.get_meta("Opportunity Item")
		f_fc = opp_item_meta.get_field("forecast")
		if f_fc and f_fc.options:
			fcs = [s.strip() for s in f_fc.options.split("\n") if s.strip()]
			if fcs:
				forecast_options = fcs
	except Exception:
		pass

	# Opportunity Types
	types = [t.name for t in frappe.get_all("Opportunity Type", fields=["name"], order_by="name asc", limit=30)]
	if not types:
		types = ["Sales", "Maintenance", "Support", "Hub"]

	# Lead Sources
	sources = [s.name for s in frappe.get_all("Lead Source", fields=["name"], order_by="name asc", limit=30)]
	if not sources:
		sources = ["Existing Customer", "Reference", "Cold Calling", "Supplier Reference", "Advertisement", "Exhibition"]

	# Companies (matching opp_list.js)
	companies = [c.name for c in frappe.get_all("Company", fields=["name"], order_by="name asc")]
	if not companies:
		companies = ["64 Network Security Pvt Ltd - TG"]
	default_company = frappe.db.get_single_value("Global Defaults", "default_company") or "64 Network Security Pvt Ltd - TG"

	return {
		"current_user": {
			"email": user,
			"fullname": fullname,
			"role": role,
			"ini": "".join([w[0] for w in fullname.split() if w][:2]).upper() or "U"
		},
		"sales_persons": sp_list,
		"users": sp_list,
		"recent_customers": recent_customers,
		"item_groups": item_groups,
		"brands": brands,
		"stages": stages,
		"item_stages": item_stages,
		"forecast_options": forecast_options,
		"types": types,
		"sources": sources,
		"companies": companies,
		"default_company": default_company
	}


@frappe.whitelist()
def search_customers_for_opp(query=""):
	"""
	Searches customers by name, customer_name, territory, city,
	including their assigned sales person from Sales Team child table (as in opp_list.js).
	"""
	query = (query or "").strip()
	filters = {"disabled": 0}
	or_filters = None
	if query:
		or_filters = [
			["name", "like", f"%{query}%"],
			["customer_name", "like", f"%{query}%"],
			["territory", "like", f"%{query}%"]
		]
	rows = frappe.get_all(
		"Customer",
		filters=filters,
		or_filters=or_filters,
		fields=["name", "customer_name", "territory", "customer_group"],
		limit_page_length=20,
		order_by="customer_name asc"
	)
	cust_names = [r.name for r in rows]
	sp_map = {}
	if cust_names:
		sales_teams = frappe.get_all(
			"Sales Team",
			filters={"parenttype": "Customer", "parent": ["in", cust_names]},
			fields=["parent", "sales_person", "allocated_percentage"],
			order_by="idx asc"
		)
		for st in sales_teams:
			if st.parent not in sp_map:
				sp_map[st.parent] = []
			sp_map[st.parent].append(st.sales_person)

	for r in rows:
		team = sp_map.get(r.name, [])
		r["city"] = r.territory or "Hyderabad"
		r["owner"] = team[0] if team else "Sales Team"
		r["team"] = team
		r["orders"] = frappe.db.count("Sales Order", {"customer": r.name, "docstatus": 1}) or 0
		r["since"] = "2021"
	return rows


@frappe.whitelist()
def get_customer_detail_for_opp(customer):
	"""
	Fetches full customer detail: sales team, salesperson, contacts, and active renewals,
	referencing the exact flow from opp_list.js.
	"""
	if not customer:
		return {}

	if not frappe.db.exists("Customer", customer):
		real_name = frappe.db.get_value("Customer", {"customer_name": customer}, "name")
		if real_name:
			customer = real_name
		else:
			return {}

	doc = frappe.get_doc("Customer", customer)
	sales_team = []
	for st in (doc.sales_team or []):
		sales_team.append({
			"sales_person": st.sales_person,
			"allocated_percentage": flt(st.allocated_percentage) or 100.0,
			"email_id": getattr(st, "email_id", "") or getattr(st, "sales_person_email", ""),
			"mobile_no": getattr(st, "mobile_no", "") or getattr(st, "sales_person_mobile", "")
		})

	first_sp = sales_team[0]["sales_person"] if sales_team else (doc.get("default_sales_partner") or doc.get("sales_person") or "")
	
	# Fetch linked Contacts via Dynamic Link
	contact_links = frappe.get_all(
		"Dynamic Link",
		filters={"link_doctype": "Customer", "link_name": customer, "parenttype": "Contact"},
		fields=["parent"]
	)
	contacts = []
	if contact_links:
		c_names = [l.parent for l in contact_links]
		c_rows = frappe.get_all(
			"Contact",
			filters={"name": ["in", c_names]},
			fields=["name", "first_name", "last_name", "email_id", "phone", "mobile_no", "designation"],
			limit_page_length=50
		)
		for c in c_rows:
			fn = f"{c.first_name or ''} {c.last_name or ''}".strip() or c.name
			contacts.append({
				"id": c.name,
				"name": fn,
				"des": c.designation or "Contact",
				"mob": c.mobile_no or c.phone or "",
				"email": c.email_id or "",
				"ini": "".join([w[0] for w in fn.replace("Dr. ", "").split() if w][:2]).upper() or "C"
			})

	# Fetch Active renewals from Renewal List doctype
	renewals_data = []
	try:
		ren_rows = frappe.get_all(
			"Renewal List",
			fields=["name", "customer_name", "start_date", "end_date", "product_name",
					"description", "total_amount", "total_quantity"],
			filters={"customer_name": customer, "status": "Active"},
			limit_page_length=100,
			order_by="end_date asc"
		)
		for r in ren_rows:
			renewals_data.append({
				"id": r.name,
				"renId": r.name,
				"name": r.product_name or r.name,
				"customer": r.customer_name or "",
				"start_date": str(r.start_date or ""),
				"end": str(r.end_date or ""),
				"brand": "—",
				"group": "Renewal",
				"qty": flt(r.total_quantity) or 1,
				"rate": flt(r.total_amount) or 0,
				"amount": flt(r.total_amount) or 0,
				"serial": r.get("serial_nos") or "",
				"description": r.get("description") or "",
				"desc": r.get("description") or ""
			})
	except Exception:
		pass

	orders_cnt = frappe.db.count("Sales Order", {"customer": customer, "docstatus": 1})

	return {
		"name": doc.name,
		"customer_name": doc.customer_name or doc.name,
		"city": doc.territory or "Hyderabad",
		"territory": doc.territory or "",
		"gstin": doc.get("gstin") or "",
		"company": doc.get("company") or "64 Network Security Pvt Ltd - TG",
		"customer_group": doc.customer_group or "",
		"orders": orders_cnt,
		"since": "2021",
		"owner": first_sp or "Sales Team",
		"sales_team": sales_team,
		"contacts": contacts,
		"renewals": renewals_data
	}


@frappe.whitelist()
def get_customer_contacts_for_opp(customer):
	"""
	Returns all contacts linked to Customer via Dynamic Link.
	"""
	if not customer:
		return []
	links = frappe.get_all(
		"Dynamic Link",
		filters={"link_doctype": "Customer", "link_name": customer, "parenttype": "Contact"},
		fields=["parent"]
	)
	if not links:
		return []
	c_names = [l.parent for l in links]
	contacts = frappe.get_all(
		"Contact",
		filters={"name": ["in", c_names]},
		fields=["name", "first_name", "last_name", "email_id", "phone", "mobile_no", "designation"],
		limit_page_length=100
	)
	out = []
	for c in contacts:
		fn = f"{c.first_name or ''} {c.last_name or ''}".strip() or c.name
		mob = c.mobile_no or c.phone or ""
		email = c.email_id or ""
		des = c.designation or "Contact"
		out.append({
			"id": c.name,
			"name": fn,
			"des": des,
			"mob": mob,
			"email": email,
			"ini": "".join([w[0] for w in fn.replace("Dr. ", "").split() if w][:2]).upper() or "C"
		})
	return out


@frappe.whitelist()
def create_customer_contact_for_opp(customer, first_name, last_name=None, designation=None, email=None, phone=None):
	"""
	Creates a new Contact linked to Customer and returns formatted record.
	"""
	if not customer:
		frappe.throw(frappe._("Customer is required"))
	if not first_name:
		frappe.throw(frappe._("First name is required"))

	doc = frappe.get_doc({
		"doctype": "Contact",
		"first_name": first_name.strip(),
		"last_name": (last_name or "").strip(),
		"designation": (designation or "").strip(),
		"status": "Open",
		"email_ids": [{"email_id": email.strip(), "is_primary": 1}] if email and email.strip() else [],
		"phone_nos": [{"phone": phone.strip(), "is_primary_mobile_no": 1}] if phone and phone.strip() else [],
		"links": [{"link_doctype": "Customer", "link_name": customer.strip()}],
	})
	doc.status = "Open"
	doc.insert(ignore_permissions=True)
	frappe.db.set_value("Contact", doc.name, "status", "Open", update_modified=False)
	fn = f"{doc.first_name or ''} {doc.last_name or ''}".strip() or doc.name
	return {
		"id": doc.name,
		"name": fn,
		"des": doc.designation or "Contact",
		"mob": phone or "",
		"email": email or "",
		"status": "Open",
		"ini": "".join([w[0] for w in fn.replace("Dr. ", "").split() if w][:2]).upper() or "C"
	}


@frappe.whitelist()
def search_items_catalog_for_opp(query="", group="All", brand="All", tenure="All"):
	"""
	Returns items from Item table matching query and filters, referencing opp_list.js flow.
	"""
	filters = {"disabled": 0}
	if group and group != "All":
		filters["item_group"] = group
	if brand and brand != "All":
		filters["brand"] = brand

	or_filters = None
	q = (query or "").strip()
	if q:
		or_filters = [
			["name", "like", f"%{q}%"],
			["item_name", "like", f"%{q}%"],
			["brand", "like", f"%{q}%"],
			["item_group", "like", f"%{q}%"]
		]

	item_meta = frappe.get_meta("Item")
	has_tenure = item_meta.has_field("tenure")
	has_years = item_meta.has_field("years")
	has_months = item_meta.has_field("months")

	fields = ["name", "item_name", "item_code", "item_group", "brand", "standard_rate", "description", "stock_uom"]
	if has_tenure:
		fields.append("tenure")
	if has_years:
		fields.append("years")
	if has_months:
		fields.append("months")

	items = frappe.get_all(
		"Item",
		filters=filters,
		or_filters=or_filters,
		fields=fields,
		limit_page_length=1500,
		order_by="item_name asc"
	)

	out = []
	for it in items:
		tenure_val = it.get("tenure") or ""
		if not tenure_val:
			y = it.get("years")
			m = it.get("months")
			if y and str(y) != "0":
				tenure_val = f"{y} year{'s' if str(y) != '1' else ''}"
			elif m and str(m) != "0":
				tenure_val = f"{m} month{'s' if str(m) != '1' else ''}"
			else:
				tenure_val = "Perpetual"

		if tenure and tenure != "All" and tenure_val.lower() != tenure.lower():
			continue

		out.append({
			"code": it.get("item_code") or it.name,
			"name": it.item_name or it.name,
			"group": it.item_group or "General",
			"brand": it.brand or "—",
			"tenure": tenure_val,
			"rate": flt(it.standard_rate or 0),
			"desc": it.description or "",
			"uom": it.stock_uom or "Nos"
		})
	return out


@frappe.whitelist()
def create_new_opportunity_record(data):
	"""
	Creates a new Opportunity document in Frappe ERPNext.
	"""
	if isinstance(data, str):
		data = json.loads(data)

	cust = data.get("customer") or data.get("party_name")
	if not cust:
		frappe.throw(frappe._("Customer is required"))

	title = data.get("title") or data.get("subject") or f"Opportunity for {cust}"

	doc = frappe.new_doc("Opportunity")
	doc.opportunity_from = "Customer"
	doc.party_name = cust
	doc.customer_name = cust
	company = data.get("company") or frappe.db.get_single_value("Global Defaults", "default_company") or "64 Network Security Pvt Ltd - TG"
	if not frappe.db.exists("Company", company):
		company = frappe.db.get_value("Company", {}, "name") or company
	doc.company = company
	doc.title = title
	doc.custom_subject = title
	doc.subject = title
	doc.description = data.get("note") or data.get("notes") or ""

	owner = data.get("owner_email") or data.get("owner")
	if owner and frappe.db.exists("User", owner):
		doc.opportunity_owner = owner

	# Resolve Sales Stage
	raw_stage = data.get("stage") or "Initial Analysis"
	if not frappe.db.exists("Sales Stage", raw_stage):
		stage_map = {
			"Qualification": "Initial Analysis",
			"Needs analysis": "Initial Analysis",
			"Needs Analysis": "Initial Analysis",
			"Discovery": "Prospecting"
		}
		raw_stage = stage_map.get(raw_stage)
		if not raw_stage or not frappe.db.exists("Sales Stage", raw_stage):
			raw_stage = frappe.db.get_value("Sales Stage", {}, "name", order_by="idx asc") or "Initial Analysis"
	doc.sales_stage = raw_stage

	# Resolve Opportunity Type
	raw_otype = data.get("otype") or "Sales"
	if not frappe.db.exists("Opportunity Type", raw_otype):
		type_map = {
			"New business": "Sales",
			"Upgrade / expansion": "Sales",
			"Renewal": "Maintenance"
		}
		raw_otype = type_map.get(raw_otype) or "Sales"
		if not frappe.db.exists("Opportunity Type", raw_otype):
			raw_otype = frappe.db.get_value("Opportunity Type", {}, "name") or "Sales"
	doc.opportunity_type = raw_otype

	# Resolve Source
	raw_source = data.get("source") or "Existing Customer"
	if not frappe.db.exists("Lead Source", raw_source):
		source_map = {
			"Existing customer": "Existing Customer",
			"Cold call": "Cold Calling",
			"Referral": "Reference",
			"OEM lead": "Supplier Reference",
			"Website": "Advertisement",
			"Event": "Exhibition"
		}
		raw_source = source_map.get(raw_source) or "Existing Customer"
		if not frappe.db.exists("Lead Source", raw_source):
			raw_source = frappe.db.get_value("Lead Source", {}, "name") or "Existing Customer"
	doc.source = raw_source
	doc.status = "Open"
	doc.custom_status = "Open"

	if data.get("close"):
		doc.expected_closing = data.get("close")
	if data.get("prob"):
		doc.probability = flt(data.get("prob"))

	# Primary Contact & Contacts list
	primary_id = data.get("primary")
	contacts = data.get("contacts") or []

	primary_ct = None
	for ct in contacts:
		if ct.get("id") == primary_id or ct.get("name") == primary_id:
			primary_ct = ct
			break
	if not primary_ct and contacts:
		primary_ct = contacts[0]

	# Ensure we have a valid contact person linked to customer
	valid_contact_person = None
	if primary_id and frappe.db.exists("Contact", primary_id):
		valid_contact_person = primary_id
	else:
		c_link = frappe.get_all("Dynamic Link", filters={"link_doctype": "Customer", "link_name": cust, "parenttype": "Contact"}, fields=["parent"], limit=1)
		if c_link and frappe.db.exists("Contact", c_link[0].parent):
			valid_contact_person = c_link[0].parent
		elif primary_ct:
			names = (primary_ct.get("name") or "Contact").split()
			fn = names[0]
			ln = " ".join(names[1:]) if len(names) > 1 else ""
			mob = primary_ct.get("mob") or primary_ct.get("phone") or "9849012345"
			em = primary_ct.get("email") or "contact@example.com"
			new_c = frappe.get_doc({
				"doctype": "Contact",
				"first_name": fn,
				"last_name": ln,
				"designation": primary_ct.get("des") or "Contact",
				"status": "Open",
				"email_ids": [{"email_id": em, "is_primary": 1}],
				"phone_nos": [{"phone": mob, "is_primary_mobile_no": 1}],
				"links": [{"link_doctype": "Customer", "link_name": cust}],
			})
			new_c.status = "Open"
			new_c.insert(ignore_permissions=True)
			frappe.db.set_value("Contact", new_c.name, "status", "Open", update_modified=False)
			valid_contact_person = new_c.name

	doc.contact_person = valid_contact_person

	if primary_ct:
		doc.contact_email = primary_ct.get("email") or "contact@example.com"
		doc.contact_mobile = primary_ct.get("mob") or primary_ct.get("phone") or "9849012345"
	elif valid_contact_person:
		c_info = frappe.db.get_value("Contact", valid_contact_person, ["email_id", "mobile_no", "phone"], as_dict=True) or {}
		doc.contact_email = c_info.get("email_id") or "contact@example.com"
		doc.contact_mobile = c_info.get("mobile_no") or c_info.get("phone") or "9849012345"
	else:
		doc.contact_email = "contact@example.com"
		doc.contact_mobile = "9849012345"

	for ct in contacts:
		c_user = ct.get("id") or ct.get("name") or ""
		doc.append("contact_list", {
			"user_name": c_user if frappe.db.exists("Contact", c_user) else valid_contact_person,
			"mobile_no": ct.get("mob") or ct.get("phone") or doc.contact_mobile,
			"email_id": ct.get("email") or doc.contact_email,
			"designation": ct.get("des") or ct.get("designation") or "Contact",
			"poc": 1 if (ct.get("id") == primary_id or ct.get("name") == primary_id or not doc.contact_list) else 0
		})

	if not doc.contact_list and valid_contact_person:
		doc.append("contact_list", {
			"user_name": valid_contact_person,
			"mobile_no": doc.contact_mobile,
			"email_id": doc.contact_email,
			"designation": "Contact",
			"poc": 1
		})

	# Items
	lines = data.get("lines") or []
	tot_amt = 0
	for l in lines:
		qty = flt(l.get("qty") or 1)
		rate = flt(l.get("rate") or 0)
		amt = qty * rate
		bp = flt(l.get("bp") or 0)
		tot_amt += amt

		orc_obj = l.get("orc")
		has_orc = 1 if (orc_obj or l.get("orc")) else 0
		orc_type = orc_obj.get("type") if (orc_obj and isinstance(orc_obj, dict)) else (l.get("commission_type") or None)
		orc_val = str(orc_obj.get("val") or "") if (orc_obj and isinstance(orc_obj, dict)) else str(l.get("rate_value") or "")
		if has_orc:
			if orc_type == "Rate" or not orc_type or orc_type not in ("Unit Rate", "Value"):
				orc_type = "Unit Rate"
			orc_val = flt(orc_val) if orc_val else 0.0
		else:
			has_orc = 0
			orc_type = None
			orc_val = 0.0

		it_code = l.get("code") or l.get("item_code") or ""
		if it_code and not frappe.db.exists("Item", it_code):
			it_code = frappe.db.get_value("Item", {"is_sales_item": 1}, "name") or it_code

		it_stage = l.get("stage") or doc.sales_stage
		if not frappe.db.exists("Sales Stage", it_stage):
			it_stage = doc.sales_stage

		item_row = {
			"item_code": it_code,
			"item_name": l.get("name") or l.get("item_name") or it_code,
			"description": l.get("long") or l.get("descr") or l.get("description") or "",
			"qty": qty,
			"rate": rate,
			"amount": amt,
			"spq_rate": bp,
			"spq_amount": qty * bp,
			"opportunity_type": l.get("type") or "New",
			"renewal_id": l.get("renId") or "",
			"sales_stage": it_stage,
			"forecast": l.get("fc") or "Include",
			"expected_date": l.get("exp") or None,
			"orc": has_orc,
			"commission_type": orc_type,
			"rate_value": orc_val,
			"brand": l.get("brand") or "",
			"item_group": l.get("group") or ""
		}
		doc.append("items", item_row)

	doc.opportunity_amount = tot_amt

	# Sales Team & Sales Person (referencing opp_list.js lines 9123-9150)
	sp_name = data.get("sales_person") or data.get("owner")
	if sp_name:
		doc.sales_person = sp_name

	sales_team_input = data.get("sales_team") or []
	if not sales_team_input and sp_name:
		sales_team_input = [{
			"sales_person": sp_name,
			"allocated_percentage": flt(data.get("split")) or 100.0,
			"email_id": doc.contact_email,
			"mobile_no": doc.contact_mobile
		}]

	for st in sales_team_input:
		st_sp = st.get("sales_person")
		if st_sp and frappe.db.exists("Sales Person", st_sp):
			doc.append("sales_team", {
				"sales_person": st_sp,
				"allocated_percentage": flt(st.get("allocated_percentage")) or 100.0,
				"email_id": st.get("email_id") or doc.contact_email,
				"mobile_no": st.get("mobile_no") or doc.contact_mobile
			})

	for it in (doc.items or []):
		if getattr(it, "orc", 0):
			ct = getattr(it, "commission_type", None)
			if ct == "Rate" or not ct or ct not in ("Unit Rate", "Value"):
				it.commission_type = "Unit Rate"
		else:
			it.commission_type = None

	doc.flags.ignore_permissions = True
	doc.insert()

	return {
		"success": True,
		"name": doc.name,
		"title": doc.title,
		"verb": "saved as draft" if data.get("is_draft") else "created",
		"customer": cust
	}





@frappe.whitelist()
def set_opportunity_visibility(name, visibility, teams=None):
	"""Team & Access card: change Visibility (Private / Team / Global) and Teams on one opportunity."""
	from renewal_module import access

	if visibility not in ("Private", "Team", "Global"):
		frappe.throw(frappe._("Pick Private, Team or Global"))
	doc = frappe.get_doc("Opportunity", name)
	if not frappe.has_permission("Opportunity", "write", doc):
		frappe.throw(frappe._("You cannot change access on {0}").format(name), frappe.PermissionError)

	vf, tf = access.visibility_field("Opportunity"), access.teams_field("Opportunity")
	if not vf or not tf:
		frappe.throw(frappe._("Add the Visibility and Teams fields to Opportunity first (Access levels page)"))

	teams = list(dict.fromkeys(t for t in (frappe.parse_json(teams) if teams else []) if t))
	for t in teams:
		if not frappe.db.exists("Team", t):
			frappe.throw(frappe._("Team {0} not found").format(t))
	if visibility == "Team" and not teams:
		frappe.throw(frappe._("Pick at least one team"))

	frappe.db.set_value("Opportunity", name, vf, visibility, update_modified=False)
	frappe.db.delete("SaleIQ Record Team", {"parenttype": "Opportunity", "parent": name, "parentfield": tf})
	for idx, t in enumerate(teams, 1):
		frappe.get_doc({"doctype": "SaleIQ Record Team", "parent": name, "parenttype": "Opportunity",
						"parentfield": tf, "team": t, "idx": idx}).db_insert()

	doc.add_comment("Info", frappe._("Visibility set to {0}{1}").format(
		visibility, (" · " + ", ".join(teams)) if visibility == "Team" else ""))
	return {"visibility": visibility, "teams": teams}



def _uname(u):
	return frappe.db.get_value("User", u, "full_name") or u


def _chain_people(user):
	"""The user plus everyone above them in the reporting line (Employee > Reports To)."""
	from renewal_module import access
	out = [user] if user else []
	for e in access.boss_chain(access.employee_of(user) if user else None):
		u = frappe.db.get_value("Employee", e, "user_id")
		if u and u not in out:
			out.append(u)
	return out


@frappe.whitelist()
def preview_reassign(name, to_user, keep_access=0):
	"""Reassign box: who gets and who loses access if the owner changes to to_user."""
	from renewal_module import access
	doc = frappe.get_doc("Opportunity", name)
	if not frappe.has_permission("Opportunity", "write", doc):
		frappe.throw(frappe._("You cannot reassign {0}").format(name), frappe.PermissionError)
	old, new = _chain_people(doc.owner), _chain_people(to_user)
	keep = frappe.utils.cint(keep_access)
	return {
		"teams": list(access.user_teams(to_user, access.employee_of(to_user)).keys()),
		"gets": [_uname(u) for u in new if u not in old],
		"loses": [_uname(u) for u in old if u not in new and not (keep and u == doc.owner)],
	}




def _sales_person_of(user):
	"""The Sales Person linked to this user's Employee."""
	from renewal_module import access
	emp = access.employee_of(user) if user else None
	return frappe.db.get_value("Sales Person", {"employee": emp}, "name") if emp else None


def _sales_team_field():
	return next((df.fieldname for df in frappe.get_meta("Opportunity").fields
				 if df.fieldtype == "Table" and df.options == "Sales Team"), None)


def _team_rows(name, tf):
	return frappe.get_all("Sales Team", filters={"parenttype": "Opportunity", "parent": name, "parentfield": tf},
						  fields=["name", "sales_person", "allocated_percentage", "allocated_amount"], order_by="idx asc")


def _refresh_amounts(name, tf):
	amount = flt(frappe.db.get_value("Opportunity", name, "opportunity_amount"))
	for r in _team_rows(name, tf):
		frappe.db.set_value("Sales Team", r.name, "allocated_amount", amount * flt(r.allocated_percentage) / 100)


def _new_team_row(name, tf, sp, pct, idx):
	frappe.get_doc({"doctype": "Sales Team", "parent": name, "parenttype": "Opportunity", "parentfield": tf,
					"sales_person": sp, "allocated_percentage": pct, "idx": idx}).db_insert()


def _move_sales_team(name, old_user, new_user):
	"""Reassign: the old owner's row in the Sales Team becomes the new owner's."""
	tf = _sales_team_field()
	if not tf:
		return
	new_sp = _sales_person_of(new_user)
	if not new_sp:
		frappe.throw(frappe._("{0} has no Sales Person. Link a Sales Person to their Employee first.").format(_uname(new_user)))
	old_sp = _sales_person_of(old_user)
	rows = _team_rows(name, tf)
	new_row = next((r for r in rows if r.sales_person == new_sp), None)
	old_row = next((r for r in rows if old_sp and r.sales_person == old_sp), None)
	if old_row and new_row:
		frappe.db.set_value("Sales Team", new_row.name, "allocated_percentage",
							flt(new_row.allocated_percentage) + flt(old_row.allocated_percentage))
		frappe.db.delete("Sales Team", {"name": old_row.name})
	elif old_row:
		frappe.db.set_value("Sales Team", old_row.name, "sales_person", new_sp)
	elif not new_row:
		_new_team_row(name, tf, new_sp, max(0, 100 - sum(flt(r.allocated_percentage) for r in rows)), len(rows) + 1)
	_refresh_amounts(name, tf)


def _credit_of(name, user):
	tf, sp = _sales_team_field(), _sales_person_of(user)
	if not tf or not sp:
		return 0
	return flt(frappe.db.get_value("Sales Team", {"parenttype": "Opportunity", "parent": name,
												  "parentfield": tf, "sales_person": sp}, "allocated_percentage"))


def _set_credit(name, user, pct):
	"""Add person: give this person pct% in the Sales Team. The owner's row gives (or gets back) the difference."""
	tf = _sales_team_field()
	if not tf:
		return
	pct = max(0.0, min(100.0, flt(pct)))
	sp = _sales_person_of(user)
	if not sp:
		if pct:
			frappe.throw(frappe._("{0} has no Sales Person. Link a Sales Person to their Employee first.").format(_uname(user)))
		return
	owner_sp = _sales_person_of(frappe.db.get_value("Opportunity", name, "owner"))
	rows = _team_rows(name, tf)
	if not rows and owner_sp and pct:
		_new_team_row(name, tf, owner_sp, 100, 1)
		rows = _team_rows(name, tf)
	mine = next((r for r in rows if r.sales_person == sp), None)
	own = next((r for r in rows if owner_sp and r.sales_person == owner_sp), None)
	diff = pct - flt(mine.allocated_percentage if mine else 0)
	if not diff:
		return
	if own:
		if diff > flt(own.allocated_percentage):
			frappe.throw(frappe._("The owner has only {0}% to give").format(flt(own.allocated_percentage)))
		frappe.db.set_value("Sales Team", own.name, "allocated_percentage", flt(own.allocated_percentage) - diff)
	elif diff > 0:
		frappe.throw(frappe._("The owner is not in the Sales Team, so there is no share to give"))
	if mine and pct:
		frappe.db.set_value("Sales Team", mine.name, "allocated_percentage", pct)
	elif mine:
		frappe.db.delete("Sales Team", {"name": mine.name})
	else:
		_new_team_row(name, tf, sp, pct, len(rows) + 1)
	_refresh_amounts(name, tf)





@frappe.whitelist()
def reassign_opportunity(name, to_user, keep_access=0, reason=None):
	"""Change the owner of one opportunity. Keep access = share it with the old owner."""
	doc = frappe.get_doc("Opportunity", name)
	if not frappe.has_permission("Opportunity", "write", doc):
		frappe.throw(frappe._("You cannot reassign {0}").format(name), frappe.PermissionError)
	if not frappe.db.exists("User", {"name": to_user, "enabled": 1}):
		frappe.throw(frappe._("Pick an active user"))
	old = doc.owner
	if to_user == old:
		frappe.throw(frappe._("{0} already owns this opportunity").format(_uname(old)))

	_move_sales_team(name, old, to_user)
	values = {"owner": to_user}
	if frappe.get_meta("Opportunity").has_field("opportunity_owner"):
		values["opportunity_owner"] = to_user
	frappe.db.set_value("Opportunity", name, values)

	if frappe.utils.cint(keep_access) and old not in ("Administrator", "Guest"):
		frappe.share.add("Opportunity", name, old, read=1, write=1, share=0, notify=0,
						 flags={"ignore_share_permission": True})

	doc.add_comment("Info", frappe._("Reassigned from {0} to {1}{2}").format(
		_uname(old), _uname(to_user), (" · " + reason) if reason else ""))
	return {"owner": to_user, "owner_name": _uname(to_user)}




def _opp_for(name, ptype):
	doc = frappe.get_doc("Opportunity", name)
	if not frappe.has_permission("Opportunity", ptype, doc):
		frappe.throw(frappe._("Not permitted on {0}").format(name), frappe.PermissionError)
	return doc


@frappe.whitelist()
def get_opportunity_shares(name):
	"""Shared with + Pre-sales: people this opportunity is shared with, their credit % and designation."""
	from renewal_module import access
	_opp_for(name, "read")
	rows = frappe.get_all("DocShare", filters={"share_doctype": "Opportunity", "share_name": name, "everyone": 0},
						  fields=["user", "write", "share"], order_by="creation asc")
	out = []
	for r in rows:
		emp = access.employee_of(r.user)
		role = (frappe.db.get_value("Employee", emp, "designation") or "") if emp else ""
		out.append({"user": r.user, "name": _uname(r.user), "write": r.write, "share": r.share,
					"credit": _credit_of(name, r.user), "role": role,
					"presales": "pre" in role.lower() and "sale" in role.lower()})
	return out
	

@frappe.whitelist()
def share_opportunity(name, user, write=0, share=0, credit=0):
	"""Add person / change: share it (Read always, Edit and Share optional) and set their Sales Team credit %."""
	doc = frappe.get_doc("Opportunity", name)
	if not (frappe.has_permission("Opportunity", "write", doc) or frappe.has_permission("Opportunity", "share", doc)):
		frappe.throw(frappe._("You cannot share {0}").format(name), frappe.PermissionError)
	if not frappe.db.exists("User", {"name": user, "enabled": 1}):
		frappe.throw(frappe._("Pick an active user"))
	if user == doc.owner:
		frappe.throw(frappe._("{0} is the owner").format(_uname(user)))
	_set_credit(name, user, credit)
	frappe.share.add("Opportunity", name, user, read=1, write=frappe.utils.cint(write), share=frappe.utils.cint(share),
					 notify=0, flags={"ignore_share_permission": True})
	can = ["Read"] + (["Edit"] if frappe.utils.cint(write) else []) + (["Share"] if frappe.utils.cint(share) else [])
	doc.add_comment("Info", frappe._("Shared with {0} · {1} · {2}% credit").format(_uname(user), ", ".join(can), flt(credit)))
	return get_opportunity_shares(name)


@frappe.whitelist()
def unshare_opportunity(name, user):
	"""× on a chip: stop sharing; their Sales Team % goes back to the owner."""
	doc = _opp_for(name, "write")
	_set_credit(name, user, 0)
	frappe.db.delete("DocShare", {"share_doctype": "Opportunity", "share_name": name, "user": user})
	doc.add_comment("Info", frappe._("Stopped sharing with {0}").format(_uname(user)))
	return get_opportunity_shares(name)
	"""× on a chip: stop sharing with that person."""
	doc = _opp_for(name, "write")
	frappe.db.delete("DocShare", {"share_doctype": "Opportunity", "share_name": name, "user": user})
	doc.add_comment("Info", frappe._("Stopped sharing with {0}").format(_uname(user)))
	return get_opportunity_shares(name)



def _team_meta():
	meta = frappe.get_meta("Team")
	lead = next((df for df in meta.fields if (df.label or "").strip().lower() == "team lead"), None)
	members = next((df for df in meta.fields if df.fieldtype == "Table" and df.fieldname == "team_members"), None) \
		or next((df for df in meta.fields if df.fieldtype == "Table" and "member" in (df.label or "").lower()), None)
	return meta, lead, members


def _person_name(doctype, value):
	if not value:
		return ""
	if doctype == "Employee":
		return frappe.db.get_value("Employee", value, "employee_name") or value
	if doctype == "User":
		return frappe.db.get_value("User", value, "full_name") or value
	return value


@frappe.whitelist()
def search_teams_for_access(txt=""):
	"""+ Add team dropdown: active teams with their lead and how many members."""
	meta, lead, members = _team_meta()
	txt = (txt or "").strip()
	has_tn = meta.has_field("team_name")
	or_f = ([["name", "like", f"%{txt}%"]] + ([["team_name", "like", f"%{txt}%"]] if has_tn else [])) if txt else None
	fields = ["name"] + (["team_name"] if has_tn else []) + ([lead.fieldname] if lead else [])
	rows = frappe.get_all("Team", filters={"is_active": 1} if meta.has_field("is_active") else {}, or_filters=or_f,
						  fields=fields, order_by="name asc", limit_page_length=15)
	out = []
	for r in rows:
		cnt = frappe.db.count(members.options, {"parenttype": "Team", "parent": r.name, "parentfield": members.fieldname}) if members else 0
		out.append({"name": r.name, "label": r.get("team_name") or r.name,
					"lead": _person_name(lead.options, r.get(lead.fieldname)) if lead else "", "members": cnt})
	return out


@frappe.whitelist()
def search_people_for_access(txt=""):
	"""+ Add person dropdown: active users with their teams and designation."""
	from renewal_module import access
	txt = (txt or "").strip()
	or_f = [["full_name", "like", f"%{txt}%"], ["name", "like", f"%{txt}%"]] if txt else None
	users = frappe.get_all("User", filters={"enabled": 1, "user_type": "System User", "name": ["not in", ["Administrator", "Guest"]]},
						   or_filters=or_f, fields=["name", "full_name"], order_by="full_name asc", limit_page_length=10)
	out = []
	for u in users:
		emp = access.employee_of(u.name)
		out.append({"user": u.name, "full_name": u.full_name or u.name,
					"teams": list(access.user_teams(u.name, emp).keys()) if emp else [],
					"role": (frappe.db.get_value("Employee", emp, "designation") or "") if emp else ""})
	return out



@frappe.whitelist()
def get_team_access(name):
	"""Team & Access card: reports to, sales team, customer teams and brands for one opportunity."""
	from renewal_module import access
	doc = _opp_for(name, "read")

	chain = [frappe.db.get_value("Employee", e, "employee_name") or e
			 for e in access.boss_chain(access.employee_of(doc.owner))]

	sales, tf = [], _sales_team_field()
	if tf:
		for r in _team_rows(name, tf):
			sales.append({"name": frappe.db.get_value("Sales Person", r.sales_person, "sales_person_name") or r.sales_person,
						  "pct": flt(r.allocated_percentage)})

	cust_teams = []
	if doc.opportunity_from == "Customer" and doc.party_name:
		ctf = access.teams_field("Customer")
		if ctf:
			cust_teams = frappe.get_all("SaleIQ Record Team", filters={"parenttype": "Customer", "parent": doc.party_name,
																		 "parentfield": ctf}, pluck="team")

	tbl, bf = access.brand_table("Opportunity")
	brands = sorted({r.get(bf) for r in doc.get(tbl) if r.get(bf)}) if tbl else []
	head_df = next((df for df in frappe.get_meta("Brand").fields if df.fieldtype == "Link" and df.options in ("User", "Employee")
					and any(w in (df.label or "").lower() for w in ("head", "manager", "owner"))), None)
	brand_rows = [{"brand": b, "head": _person_name(head_df.options, frappe.db.get_value("Brand", b, head_df.fieldname)) if head_df else ""}
				  for b in brands]

	return {"reports_to": chain, "sales_team": sales, "customer_teams": cust_teams, "brands": brand_rows}


@frappe.whitelist()
def get_who_can_see(name):
	"""Footer: everyone who can open this opportunity, and why (asks the access engine for each active user)."""
	from renewal_module import access
	doc = _opp_for(name, "read")
	users = frappe.get_all("User", filters={"enabled": 1, "user_type": "System User", "name": ["not in", ["Administrator", "Guest"]]},
						   fields=["name", "full_name"], limit_page_length=0)
	out = []
	for u in users:
		try:
			res = access.explain(u.name, "Opportunity", name, doc=doc)
		except Exception:
			continue
		if not res.get("ok"):
			continue
		st = next((s for s in reversed(res["steps"]) if s["state"] == "y" and s["title"] not in ("Role allows", "Brand")), None)
		out.append({"user": u.name, "name": u.full_name or u.name,
					"why": st["title"] if st else "Role", "detail": st["text"] if st else "",
					"can": ", ".join(a for a in res.get("actions", []) if a in ("View", "Edit", "Share", "Delete"))})
	order = {"Own record": 0, "Their people": 1, "Team": 2, "Global or shared": 3}
	out.sort(key=lambda x: (order.get(x["why"], 9), x["name"]))
	return {"count": len(out), "people": out}