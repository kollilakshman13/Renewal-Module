import frappe
from frappe import _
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

def can_manage_contact_portal_access(contact, user=None):
    """
    Check if user has permission to approve/reject/request/manage portal access for this contact.
    Allowed users:
    1. Administrator / admin
    2. Users with role 'System Manager'
    3. Contact creator (contact.owner)
    4. Account Manager or Sales Person linked to the contact's Customer
    5. User allocated to this contact (via ToDo assignment) or linked as contact.user
    """
    if not user:
        user = frappe.session.user

    if not user or user == "Guest":
        return False

    if user in ("Administrator", "admin"):
        return True

    user_roles = frappe.get_roles(user)
    if "System Manager" in user_roles:
        return True

    if isinstance(contact, str):
        if not frappe.db.exists("Contact", contact):
            return False
        contact = frappe.get_doc("Contact", contact)

    u_clean = user.lower().strip()

    # 1. Contact Creator
    if contact.owner and contact.owner.lower().strip() == u_clean:
        return True

    # 2. Contact Linked User
    if contact.get("user") and contact.user.lower().strip() == u_clean:
        return True

    # 3. Explicit ToDo Assignment
    if frappe.db.exists("ToDo", {"reference_type": "Contact", "reference_name": contact.name, "allocated_to": user, "status": "Open"}):
        return True

    def _matches_sales_person(sp_name, target_user):
        if not sp_name:
            return False
        if sp_name.lower().strip() == target_user:
            return True
        try:
            sp_data = frappe.db.get_value("Sales Person", sp_name, ["sales_person_name", "employee"], as_dict=True)
            if sp_data:
                if (sp_data.get("sales_person_name") or "").lower().strip() == target_user:
                    return True
                emp_id = sp_data.get("employee")
                if emp_id and frappe.db.exists("Employee", emp_id):
                    emp_data = frappe.db.get_value("Employee", emp_id, ["user_id", "company_email", "personal_email"], as_dict=True)
                    if emp_data:
                        for k in ("user_id", "company_email", "personal_email"):
                            val = (emp_data.get(k) or "").lower().strip()
                            if val and val == target_user:
                                return True
        except Exception:
            pass
        return False

    # 4. Account Manager or Sales Person for Contact's linked Customer(s)
    customer_names = frappe.get_all("Dynamic Link", filters={
        "parenttype": "Contact",
        "parent": contact.name,
        "link_doctype": "Customer"
    }, pluck="link_name")

    for cust_name in customer_names:
        cust_doc = frappe.db.get_value("Customer", cust_name, ["account_manager", "sales_person"], as_dict=True)
        if cust_doc:
            am = (cust_doc.get("account_manager") or "").lower().strip()
            sp = (cust_doc.get("sales_person") or "").lower().strip()
            if am == u_clean or sp == u_clean:
                return True
            # Check Sales Person record
            if cust_doc.get("sales_person") and _matches_sales_person(cust_doc.get("sales_person"), u_clean):
                return True

        # Check Sales Team child table
        sales_team = frappe.get_all("Sales Team", filters={"parent": cust_name, "parenttype": "Customer"}, fields=["sales_person", "email_id"])
        for st in sales_team:
            if (st.get("email_id") or "").lower().strip() == u_clean:
                return True
            if st.get("sales_person") and _matches_sales_person(st.get("sales_person"), u_clean):
                return True

    return False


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

    # Resolve Customer Portal Access & Pending Requests
    c_email = (doc.email_id or "").strip().lower()
    if not c_email:
        for e in emails:
            if e.get("email_id"):
                c_email = e["email_id"].strip().lower()
                if e.get("is_primary"):
                    break

    user_doc = None
    if c_email:
        user_doc = frappe.db.get_value("User", {"email": c_email}, ["name", "enabled", "creation", "modified", "last_login", "user_type"], as_dict=True)
    if not user_doc and doc.user and frappe.db.exists("User", doc.user):
        u = frappe.get_doc("User", doc.user)
        if u.user_type == "Website User" or (c_email and u.email and u.email.strip().lower() == c_email):
            user_doc = {"name": u.name, "enabled": u.enabled, "creation": u.creation, "modified": u.modified, "last_login": u.last_login, "user_type": u.user_type}

    # Query latest Notification Log for Access Request
    access_req_log = frappe.get_all("Notification Log",
        filters={
            "document_type": "Contact",
            "document_name": contact_name,
            "subject": ["like", "%Portal Access Request%"]
        },
        fields=["name", "subject", "email_content", "creation"],
        order_by="creation desc",
        limit=1
    )

    # Query latest Notification Log for Revocation Request
    revoke_req_log = frappe.get_all("Notification Log",
        filters={
            "document_type": "Contact",
            "document_name": contact_name,
            "subject": ["like", "%Revocation Request%"]
        },
        fields=["name", "subject", "email_content", "creation"],
        order_by="creation desc",
        limit=1
    )

    user_exists = user_doc is not None
    user_enabled = bool(user_exists and user_doc.get("enabled"))
    user_modified = user_doc.get("modified") or user_doc.get("creation") if user_doc else None

    has_access_req = bool(access_req_log)
    access_req_time = access_req_log[0].creation if has_access_req else None

    has_revoke_req = bool(revoke_req_log)
    revoke_req_time = revoke_req_log[0].creation if has_revoke_req else None

    portal_status = "none"
    pending_action = None

    if user_enabled:
        if has_revoke_req and (not user_modified or revoke_req_time > user_modified):
            portal_status = "revoke_requested"
            pending_action = {
                "type": "revoke",
                "log_name": revoke_req_log[0].name,
                "created": frappe.utils.format_datetime(revoke_req_time, "dd-MM-yyyy HH:mm"),
                "subject": revoke_req_log[0].subject,
                "content": revoke_req_log[0].email_content
            }
        else:
            portal_status = "active"
    elif user_exists and not user_enabled:
        if has_access_req and (not user_modified or access_req_time > user_modified):
            portal_status = "access_requested"
            pending_action = {
                "type": "access",
                "log_name": access_req_log[0].name,
                "created": frappe.utils.format_datetime(access_req_time, "dd-MM-yyyy HH:mm"),
                "subject": access_req_log[0].subject,
                "content": access_req_log[0].email_content
            }
        else:
            portal_status = "disabled"
    else:
        if has_access_req:
            portal_status = "access_requested"
            pending_action = {
                "type": "access",
                "log_name": access_req_log[0].name,
                "created": frappe.utils.format_datetime(access_req_time, "dd-MM-yyyy HH:mm"),
                "subject": access_req_log[0].subject,
                "content": access_req_log[0].email_content
            }
        else:
            portal_status = "none"

    portal_access = {
        "status": portal_status,
        "email": c_email,
        "user_name": user_doc.get("name") if user_doc else None,
        "has_user": user_exists,
        "is_enabled": user_enabled,
        "last_login": frappe.utils.format_datetime(user_doc.get("last_login"), "dd-MM-yyyy HH:mm") if (user_doc and user_doc.get("last_login")) else None,
        "pending_action": pending_action,
        "can_manage": can_manage_contact_portal_access(doc)
    }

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
        "linked_renewals": linked_renewals,
        "portal_access": portal_access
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


@frappe.whitelist()
def approve_portal_access(contact_name):
    """Approve a Customer Portal access request and provision login."""
    if not can_manage_contact_portal_access(contact_name):
        frappe.throw(_("Permission denied. Only System Managers, Administrators, the contact creator, or the assigned Account Manager can approve portal access."), frappe.PermissionError)

    contact = frappe.get_doc("Contact", contact_name)
    email = (contact.email_id or "").strip().lower()
    if not email:
        for e in contact.email_ids:
            if e.email_id:
                email = e.email_id.strip().lower()
                if e.is_primary:
                    break

    if not email:
        frappe.throw(_("Please add a primary email address to this contact before granting portal access."))

    user = None
    old_ignore = getattr(frappe.flags, "ignore_permissions", False)
    current_session_user = frappe.session.user
    frappe.flags.ignore_permissions = True
    frappe.set_user("Administrator")
    try:
        if frappe.db.exists("User", email):
            user = frappe.get_doc("User", email)
            # Verify user belongs to this contact before enabling
            u_name = (user.full_name or user.first_name or "").strip().lower()
            c_name = f"{contact.first_name or ''} {contact.last_name or ''}".strip().lower()
            if u_name and c_name:
                u_words = set(u_name.split())
                c_words = set(c_name.split())
                if not u_words.intersection(c_words):
                    frappe.throw(
                        _("The user {0} already belongs to '{1}'. Cannot grant portal access to '{2}' under another person's email address.")
                        .format(email, user.full_name or user.first_name, contact.first_name or contact.name)
                    )
            user.enabled = 1
            if not any(r.role == "Customer" for r in user.roles):
                user.append("roles", {"role": "Customer"})
            user.flags.ignore_permissions = True
            user.save(ignore_permissions=True)
        else:
            user = frappe.get_doc({
                "doctype": "User",
                "email": email,
                "first_name": contact.first_name or contact.name,
                "last_name": contact.last_name or "",
                "user_type": "Website User",
                "roles": [{"role": "Customer"}],
                "send_welcome_email": 0,
                "enabled": 1
            })
            user.flags.ignore_permissions = True
            user.insert(ignore_permissions=True)

        frappe.db.set_value("Contact", contact_name, {
            "user": user.name,
            "email_id": email
        })

        # Clear pending access request notifications for this contact
        frappe.db.delete("Notification Log", {
            "document_type": "Contact",
            "document_name": contact_name,
            "subject": ["like", "%Portal Access Request%"]
        })
    finally:
        frappe.flags.ignore_permissions = old_ignore
        frappe.set_user(current_session_user)

    return {
        "status": "success",
        "message": _("Portal access granted successfully for {0}.").format(email),
        "user": user.name
    }


@frappe.whitelist()
def reject_portal_access(contact_name, reason=None):
    """Reject a Customer Portal access request."""
    if not can_manage_contact_portal_access(contact_name):
        frappe.throw(_("Permission denied. Only System Managers, Administrators, the contact creator, or the assigned Account Manager can reject portal access requests."), frappe.PermissionError)

    current_session_user = frappe.session.user
    frappe.set_user("Administrator")
    try:
        frappe.db.delete("Notification Log", {
            "document_type": "Contact",
            "document_name": contact_name,
            "subject": ["like", "%Portal Access Request%"]
        })
    finally:
        frappe.set_user(current_session_user)

    return {
        "status": "success",
        "message": _("Portal access request for {0} has been rejected.").format(contact_name)
    }


@frappe.whitelist()
def approve_portal_revocation(contact_name):
    """Approve a Customer Portal access revocation request and disable user login."""
    if not can_manage_contact_portal_access(contact_name):
        frappe.throw(_("Permission denied. Only System Managers, Administrators, the contact creator, or the assigned Account Manager can approve revocation requests."), frappe.PermissionError)

    contact = frappe.get_doc("Contact", contact_name)
    target_user = None

    if contact.email_id and frappe.db.exists("User", contact.email_id):
        target_user = contact.email_id
    elif contact.user and frappe.db.exists("User", contact.user):
        target_user = contact.user

    old_ignore = getattr(frappe.flags, "ignore_permissions", False)
    current_session_user = frappe.session.user
    frappe.flags.ignore_permissions = True
    frappe.set_user("Administrator")
    try:
        if target_user:
            u = frappe.get_doc("User", target_user)
            u.enabled = 0
            u.flags.ignore_permissions = True
            u.save(ignore_permissions=True)

        frappe.db.delete("Notification Log", {
            "document_type": "Contact",
            "document_name": contact_name,
            "subject": ["like", "%Revocation Request%"]
        })
    finally:
        frappe.flags.ignore_permissions = old_ignore
        frappe.set_user(current_session_user)

    return {
        "status": "success",
        "message": _("Portal access revoked and user login deactivated for {0}.").format(contact_name)
    }


@frappe.whitelist()
def reject_portal_revocation(contact_name):
    """Dismiss a revocation request, keeping access active."""
    if not can_manage_contact_portal_access(contact_name):
        frappe.throw(_("Permission denied. Only System Managers, Administrators, the contact creator, or the assigned Account Manager can dismiss revocation requests."), frappe.PermissionError)

    current_session_user = frappe.session.user
    frappe.set_user("Administrator")
    try:
        frappe.db.delete("Notification Log", {
            "document_type": "Contact",
            "document_name": contact_name,
            "subject": ["like", "%Revocation Request%"]
        })
    finally:
        frappe.set_user(current_session_user)

    return {
        "status": "success",
        "message": _("Revocation request dismissed. Portal access remains active.")
    }


@frappe.whitelist()
def toggle_portal_access(contact_name, enable=True):
    """Manually enable or disable portal access for a contact."""
    if not can_manage_contact_portal_access(contact_name):
        frappe.throw(_("Permission denied. Only System Managers, Administrators, the contact creator, or the assigned Account Manager can toggle portal access."), frappe.PermissionError)

    enable = frappe.parse_json(enable) if isinstance(enable, str) else bool(enable)

    if enable:
        return approve_portal_access(contact_name)
    else:
        return approve_portal_revocation(contact_name)


@frappe.whitelist()
def send_portal_password_reset(contact_name):
    """Send password reset email to contact's portal user."""
    if not can_manage_contact_portal_access(contact_name):
        frappe.throw(_("Permission denied. Only System Managers, Administrators, the contact creator, or the assigned Account Manager can send password reset instructions."), frappe.PermissionError)

    contact = frappe.get_doc("Contact", contact_name)
    email = (contact.email_id or "").strip().lower()
    if not email and contact.user and frappe.db.exists("User", contact.user):
        email = frappe.db.get_value("User", contact.user, "email")

    if not email or not frappe.db.exists("User", email):
        frappe.throw(_("No registered User found for this contact."))

    old_ignore = getattr(frappe.flags, "ignore_permissions", False)
    current_session_user = frappe.session.user
    frappe.flags.ignore_permissions = True
    frappe.set_user("Administrator")
    try:
        from frappe.core.doctype.user.user import reset_password
        reset_password(email)
    finally:
        frappe.flags.ignore_permissions = old_ignore
        frappe.set_user(current_session_user)

    return {
        "status": "success",
        "message": _("Password reset instructions sent to {0}.").format(email)
    }



