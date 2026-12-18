import frappe
import json
from datetime import datetime
from frappe.utils import flt, now_datetime, getdate, get_datetime
from renewal_module.renewal_module.report.sales_based_on_timespan.test_timespan import add_to_date, get_timespan_date_range

@frappe.whitelist()
def get_contact_list(start=0, page_length=20, search_txt=None, filter_type="All", contact_id=None, full_name=None, company_name=None, status=None, filters=None):
    if not frappe.has_permission("Contact", "read"):
        frappe.throw("You do not have permission to access Contacts.", frappe.PermissionError)

    try:
        start = int(start or 0)
        page_length = int(page_length or 20)
    except (ValueError, TypeError):
        start = 0
        page_length = 20

    conditions = []
    values = {}
    parent_doctype = "Contact"

    def get_child_table_for_field(parent_doctype, fieldname):
        try:
            meta = frappe.get_meta(parent_doctype)
            for df in meta.fields:
                if df.fieldtype == "Table":
                    child_meta = frappe.get_meta(df.options)
                    if fieldname in [f.fieldname for f in child_meta.fields]:
                        return df.options
        except Exception as e:
            frappe.log_error(f"Error detecting child table for {fieldname}: {str(e)}")
        return None

    # basic filters
    if search_txt:
        conditions.append("(first_name LIKE %(search)s OR last_name LIKE %(search)s OR email_id LIKE %(search)s OR phone LIKE %(search)s OR mobile_no LIKE %(search)s OR company_name LIKE %(search)s)")
        values["search"] = f"%{search_txt}%"

    if contact_id:
        conditions.append("name LIKE %(contact_id)s")
        values["contact_id"] = f"%{contact_id}%"

    if full_name:
        conditions.append("full_name LIKE %(full_name)s")
        values["full_name"] = f"%{full_name}%"

    if company_name:
        conditions.append("company_name = %(company_name)s")
        values["company_name"] = company_name

    if status:
        conditions.append("status = %(status)s")
        values["status"] = status

    # additional advanced filters
    if filters:
        try:
            filters_obj = json.loads(filters) if isinstance(filters, str) else filters
        except Exception as e:
            frappe.log_error(f"Error parsing filters: {str(e)}")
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
                    elif len(f) == 3:
                        field, operator, val = f[0], f[1], f[2]
                    else:
                        # Standard operator candidates to locate index dynamically
                        op_candidates = ["=", "!=", "like", "not like", "in", "not in", "between", "is", ">", "<", ">=", "<=", "==", "<>", "contains", "does not contain", "after", "before", "on or after", "on or before", "timespan", "fiscal year", "equals", "not equals", "nin"]
                        op_idx = -1
                        for i, val_item in enumerate(f):
                            if isinstance(val_item, str) and val_item.lower() in op_candidates:
                                op_idx = i
                                break
                        
                        if op_idx != -1:
                            field = f[op_idx - 1]
                            operator = f[op_idx]
                            first_val = f[op_idx + 1]
                            if str(operator).lower() == "between":
                                if isinstance(first_val, (list, tuple)):
                                    val = first_val
                                elif isinstance(first_val, str) and "," in first_val:
                                    val = [v.strip() for v in first_val.split(",")]
                                elif op_idx + 2 < len(f):
                                    val = [first_val, f[op_idx + 2]]
                                else:
                                    val = first_val
                            else:
                                val = first_val
                        else:
                            field = f[-3]
                            operator = (f[-2] or "=")
                            val = f[-1]
                else:
                    continue
            except Exception as e:
                frappe.log_error(f"Error processing filter {f}: {str(e)}")
                continue

            if not field:
                continue

            if "." in field:
                field = field.split(".")[-1]

            field_mapping = {
                "id": "name",
                "fullname": "full_name",
                "contact_name": "full_name"
            }
            field = field_mapping.get(field.lower(), field)

            operator = (operator or "=").lower()
            key = f"f_{field}_{len(values)}"
            child_table = get_child_table_for_field(parent_doctype, field)

            def add_condition(cond_str, **kwargs):
                if child_table:
                    conditions.append(
                        "`tabContact`.`name` IN ("
                        f"SELECT parent FROM `tab{child_table}` WHERE {cond_str}"
                        ")"
                    )
                else:
                    conditions.append(f"`tabContact`.{cond_str}")
                values.update(kwargs)

            try:
                if operator in ("=", "==", "equals"):
                    add_condition(f"`{field}` = %({key})s", **{key: val})

                elif operator in ("!=", "<>", "not equals"):
                    add_condition(f"`{field}` != %({key})s", **{key: val})

                elif operator in ("like", "contains"):
                    add_condition(f"`{field}` LIKE %({key})s", **{key: f"%{val}%"})

                elif operator in ("not like", "does not contain"):
                    add_condition(f"`{field}` NOT LIKE %({key})s", **{key: f"%{val}%"})

                elif operator in (">", "<", ">=", "<=", "after", "before", "on or after", "on or before"):
                    sql_op = {
                        ">": ">", "<": "<", ">=": ">=", "<=": "<=",
                        "after": ">", "before": "<",
                        "on or after": ">=", "on or before": "<="
                    }.get(operator, "=")
                    add_condition(f"`{field}` {sql_op} %({key})s", **{key: val})

                elif operator == "in":
                    if isinstance(val, str):
                        val = [v.strip() for v in val.split(",") if v.strip()]
                    if isinstance(val, (list, tuple)) and val:
                        placeholders = []
                        for i, v in enumerate(val):
                            kk = f"{key}_{i}"
                            placeholders.append(f"%({kk})s")
                            values[kk] = v
                        add_condition(f"`{field}` IN ({', '.join(placeholders)})")

                elif operator in ("not in", "nin"):
                    if isinstance(val, str):
                        val = [v.strip() for v in val.split(",") if v.strip()]
                    if isinstance(val, (list, tuple)) and val:
                        placeholders = []
                        for i, v in enumerate(val):
                            kk = f"{key}_{i}"
                            placeholders.append(f"%({kk})s")
                            values[kk] = v
                        add_condition(f"`{field}` NOT IN ({', '.join(placeholders)})")

                elif operator == "between":
                    if isinstance(val, str) and "," in val:
                        val = [v.strip() for v in val.split(",")]
                    if isinstance(val, (list, tuple)) and len(val) == 2:
                        start_key = f"{key}_start"
                        end_key = f"{key}_end"
                        add_condition(
                            f"`{field}` BETWEEN %({start_key})s AND %({end_key})s",
                            **{start_key: val[0], end_key: val[1]}
                        )

                elif operator == "timespan":
                    start_date, end_date = get_timespan_date_range(val) or (None, None)
                    if start_date and end_date:
                        start_date = get_datetime(f"{start_date} 00:00:00")
                        end_date = get_datetime(f"{end_date} 23:59:59")
                        start_key = f"{key}_start"
                        end_key = f"{key}_end"
                        add_condition(
                            f"`{field}` BETWEEN %({start_key})s AND %({end_key})s",
                            **{start_key: start_date, end_key: end_date}
                        )

                elif operator == "fiscal year":
                    if val:
                        fy_start, fy_end = None, None
                        if isinstance(val, (list, tuple)) and len(val) == 2:
                            fy_start, fy_end = val[0], val[1]
                        elif isinstance(val, str) and "," in val:
                            parts = [v.strip() for v in val.split(",")]
                            if len(parts) == 2:
                                fy_start, fy_end = parts[0], parts[1]
                        
                        if not fy_start or not fy_end:
                            fy = frappe.db.get_value("Fiscal Year", str(val), ["year_start_date", "year_end_date"], as_dict=True)
                            if fy:
                                fy_start, fy_end = fy.year_start_date, fy.year_end_date

                        if fy_start and fy_end:
                            start_key = f"{key}_start"
                            end_key = f"{key}_end"
                            add_condition(
                                f"`{field}` BETWEEN %({start_key})s AND %({end_key})s",
                                **{start_key: fy_start, end_key: fy_end}
                            )

                elif operator == "is":
                    val_lower = str(val).lower()
                    if child_table:
                        if val_lower in ("set", "not null"):
                            conditions.append(
                                f"`tabContact`.`name` IN ("
                                f"SELECT parent FROM `tab{child_table}` "
                                f"WHERE `{field}` IS NOT NULL AND `{field}` != ''"
                                f")"
                            )
                        elif val_lower in ("not set", "null"):
                            conditions.append(
                                f"`tabContact`.`name` NOT IN ("
                                f"SELECT parent FROM `tab{child_table}` "
                                f"WHERE `{field}` IS NOT NULL AND `{field}` != ''"
                                f")"
                            )
                    else:
                        if val_lower in ("set", "not null"):
                            conditions.append(f"`tabContact`.`{field}` IS NOT NULL AND `tabContact`.`{field}` != ''")
                        elif val_lower in ("not set", "null"):
                            conditions.append(f"(`tabContact`.`{field}` IS NULL OR `tabContact`.`{field}` = '')")
            except Exception as e:
                frappe.log_error(f"Operator processing error for {operator}: {str(e)}")

    where_clause = " AND ".join(conditions) if conditions else "1=1"

    query = f"""
        SELECT
            name, first_name, last_name, email_id, phone, mobile_no, designation, company_name, image, is_primary_contact, is_billing_contact, creation, status
        FROM
            `tabContact`
        WHERE
            {where_clause}
        ORDER BY
            modified DESC
        LIMIT %(start)s, %(length)s
    """

    values["start"] = start
    values["length"] = page_length

    contacts = frappe.db.sql(query, values, as_dict=True)

    contact_names = [c["name"] for c in contacts]
    links_by_parent = {}
    if contact_names:
        links_data = frappe.db.sql("""
            SELECT parent, link_doctype, link_name, link_title
            FROM `tabDynamic Link`
            WHERE parenttype = 'Contact' AND parent IN %(parents)s
        """, {"parents": tuple(contact_names)}, as_dict=True)
        for link in links_data:
            links_by_parent.setdefault(link.parent, []).append({
                "link_doctype": link.link_doctype,
                "link_name": link.link_name,
                "link_title": link.link_title
            })

    for c in contacts:
        c["full_name"] = " ".join(filter(None, [c.get("first_name"), c.get("last_name")])) or c.get("name")
        c["links"] = links_by_parent.get(c["name"], [])

    # Filtered count for pagination
    total_query = f"SELECT COUNT(*) FROM `tabContact` WHERE {where_clause}"
    total = frappe.db.sql(total_query, values)[0][0]

    # Global overview stats: cached in Redis, only fetched on initial load (start == 0)
    stats = None
    if start == 0:
        cache_key = "contact_list_stats"
        cached_stats = frappe.cache().get_value(cache_key)
        if cached_stats:
            stats = cached_stats
        else:
            total_contacts = frappe.db.count("Contact")
            primary_contacts = frappe.db.count("Contact", filters={"is_primary_contact": 1})
            linked_accounts = frappe.db.sql("""
                SELECT COUNT(DISTINCT parent) FROM `tabDynamic Link` WHERE parenttype = 'Contact'
            """)[0][0] or 0

            current_month_start = now_datetime().replace(day=1, hour=0, minute=0, second=0, microsecond=0)
            added_this_month = frappe.db.count("Contact", filters={"creation": [">=", current_month_start]})

            stats = {
                "total_contacts": total_contacts,
                "primary_contacts": primary_contacts,
                "linked_accounts": linked_accounts,
                "added_this_month": added_this_month
            }
            frappe.cache().set_value(cache_key, stats, expires_in_sec=600)

    return {
        "contacts": contacts,
        "total": int(total),
        "stats": stats
    }

@frappe.whitelist()
def get_contact_details(contact_name):
    if not frappe.has_permission("Contact", "read", contact_name):
        frappe.throw("You do not have permission to access this Contact.", frappe.PermissionError)

    if not frappe.db.exists("Contact", contact_name):
        frappe.throw(f"Contact {contact_name} does not exist.")

    doc = frappe.get_doc("Contact", contact_name)

    phones = [{"phone": p.phone, "is_primary_phone": p.is_primary_phone, "is_primary_mobile_no": p.is_primary_mobile_no} for p in doc.phone_nos]
    emails = [{"email_id": e.email_id, "is_primary": e.is_primary} for e in doc.email_ids]
    links = [{"link_doctype": l.link_doctype, "link_name": l.link_name, "link_title": l.link_title} for l in doc.links]

    def format_addr(address_name):
        try:
            addr = frappe.get_doc("Address", address_name)
            parts = [
                addr.address_title,
                addr.address_line1,
                addr.address_line2,
                addr.city,
                addr.state,
                addr.pincode,
                addr.country
            ]
            return ", ".join([p for p in parts if p])
        except Exception:
            return ""

    address_display = ""
    address_title = doc.address or ""
    address_name = doc.address

    if not address_name:
        address_links = frappe.get_all(
            "Dynamic Link",
            filters={
                "link_doctype": "Contact",
                "link_name": contact_name,
                "parenttype": "Address",
            },
            fields=["parent"],
        )
        if address_links:
            address_name = address_links[0].parent
        else:
            for link in links:
                cust_addr_links = frappe.get_all(
                    "Dynamic Link",
                    filters={
                        "link_doctype": link["link_doctype"],
                        "link_name": link["link_name"],
                        "parenttype": "Address",
                    },
                    fields=["parent"],
                )
                if cust_addr_links:
                    address_name = cust_addr_links[0].parent
                    break

    if address_name:
        address_display = format_addr(address_name)
        if not address_title:
            try:
                addr_doc = frappe.get_doc("Address", address_name)
                address_title = addr_doc.address_title or address_name
            except Exception:
                address_title = address_name

    # Opportunities count, Renewals count where this contact person is directly involved
    open_opportunities = 0
    linked_renewals = 0

    try:
        open_opportunities = frappe.db.sql("""
            SELECT COUNT(DISTINCT name)
            FROM `tabOpportunity`
            WHERE status = 'Open'
            AND (
                contact_person = %(contact_name)s
                OR name IN (
                    SELECT parent FROM `tabRenewal Contacts`
                    WHERE parenttype = 'Opportunity' AND user_name = %(contact_name)s
                )
            )
        """, {"contact_name": contact_name})[0][0] or 0
    except Exception as e:
        frappe.log_error(f"Error fetching open opportunities for contact {contact_name}: {str(e)}")
        open_opportunities = 0

    try:
        linked_renewals = frappe.db.sql("""
            SELECT COUNT(DISTINCT name)
            FROM `tabRenewal List`
            WHERE name IN (
                SELECT parent FROM `tabRenewal Contacts`
                WHERE parenttype = 'Renewal List' AND user_name = %(contact_name)s
            )
        """, {"contact_name": contact_name})[0][0] or 0
    except Exception as e:
        frappe.log_error(f"Error fetching linked renewals for contact {contact_name}: {str(e)}")
        linked_renewals = 0


    return {
        "name": doc.name,
        "first_name": doc.first_name,
        "last_name": doc.last_name,
        "full_name": doc.full_name,
        "salutation": doc.salutation,
        "gender": doc.gender,
        "designation": doc.designation,
        "department": doc.department,
        "company_name": doc.company_name,
        "image": doc.image,
        "is_primary_contact": doc.is_primary_contact,
        "is_billing_contact": doc.is_billing_contact,
        "creation": doc.creation,
        "status": doc.status,
        "user": doc.user,
        "custom_linked_in": doc.custom_linked_in,
        "date_of_birth": doc.date_of_birth,
        "phones": phones,
        "emails": emails,
        "links": links,
        "address": address_title,
        "address_display": address_display,
        "open_opportunities": open_opportunities,
        "linked_renewals": linked_renewals
    }

@frappe.whitelist()
def create_contact(contact_data):
    if not frappe.has_permission("Contact", "create"):
        frappe.throw("You do not have permission to create Contacts.", frappe.PermissionError)

    if isinstance(contact_data, str):
        contact_data = json.loads(contact_data)

    doc = frappe.new_doc("Contact")
    doc.salutation = contact_data.get("salutation")
    doc.gender = contact_data.get("gender")
    doc.first_name = contact_data.get("first_name")
    doc.last_name = contact_data.get("last_name")
    doc.designation = contact_data.get("designation")
    doc.department = contact_data.get("department")
    doc.company_name = contact_data.get("company_name")
    doc.status = contact_data.get("status")
    doc.user = contact_data.get("user")
    doc.address = contact_data.get("address")
    doc.custom_linked_in = contact_data.get("custom_linked_in")
    doc.location = contact_data.get("location")
    doc.date_of_birth = contact_data.get("date_of_birth")
    doc.is_primary_contact = contact_data.get("is_primary_contact", 0)
    doc.is_billing_contact = contact_data.get("is_billing_contact", 0)

    for email in contact_data.get("emails", []):
        if email.get("email_id"):
            doc.append("email_ids", {
                "email_id": email.get("email_id"),
                "is_primary": email.get("is_primary", 0)
            })

    for phone in contact_data.get("phones", []):
        if phone.get("phone"):
            doc.append("phone_nos", {
                "phone": phone.get("phone"),
                "is_primary_phone": phone.get("is_primary_phone", 0),
                "is_primary_mobile_no": phone.get("is_primary_mobile_no", 0)
            })

    for link in contact_data.get("links", []):
        if link.get("link_name"):
            doc.append("links", {
                "link_doctype": link.get("link_doctype"),
                "link_name": link.get("link_name")
            })

    doc.insert()
    try:
        frappe.cache().delete_value("contact_list_stats")
    except Exception:
        pass
    return doc.name


