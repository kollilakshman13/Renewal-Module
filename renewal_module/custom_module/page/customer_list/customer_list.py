import frappe
from datetime import datetime
from frappe.utils import flt, now_datetime, getdate, get_datetime
from renewal_module.renewal_module.report.sales_based_on_timespan.test_timespan import add_to_date, get_timespan_date_range
import json

@frappe.whitelist()
def get_customer_list(start=0, page_length=20, account_manager=None, territory=None, customer_group=None, customer_name=None, filters=None):
    try:
        start = int(start or 0)
        page_length = int(page_length or 20)
    except (ValueError, TypeError):
        start = 0
        page_length = 20

    conditions = []
    values = {}

    parent_doctype = "Customer"

    # --- Helper: Detect child table for a field ---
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
    
    # Basic filters
    if account_manager:
        conditions.append("`tabCustomer`.`account_manager` = %(acc_mgr)s")
        values["acc_mgr"] = account_manager

    if territory:
        conditions.append("`tabCustomer`.`territory` = %(terr)s")
        values["terr"] = territory

    if customer_group:
        conditions.append("`tabCustomer`.`customer_group` = %(cust_grp)s")
        values["cust_grp"] = customer_group

    if customer_name:
        conditions.append("`tabCustomer`.`customer_name` LIKE %(cust_name)s")
        values["cust_name"] = f"%{customer_name}%"

    # Advanced filters
    if filters:
        try:
            filters_obj = json.loads(filters) if isinstance(filters, str) else filters
        except Exception as e:
            frappe.log_error(f"Filter parsing error: {str(e)}")
            filters_obj = []

        for f in (filters_obj or []):
            try:
                if isinstance(f, dict):
                    field = f.get("fieldname") or f.get("field") or ""
                    operator = (f.get("operator") or "=").lower()
                    val = f.get("value")
                elif isinstance(f, (list, tuple)) and len(f) >= 3:
                    field = f[-3]
                    operator = (f[-2] or "=").lower()
                    val = f[-1]
                else:
                    continue
            except Exception as e:
                frappe.log_error(f"Filter item parsing error: {str(e)}")
                continue

            if "." in field:
                field = field.split(".")[-1]

            key = f"f_{field}_{len(values)}"

            # Detect child table dynamically
            child_table = get_child_table_for_field(parent_doctype, field)

            # Function to build condition
            def add_condition(cond_str, **kwargs):
                if child_table:
                    conditions.append(
                        f"`tabCustomer`.`name` IN ("
                        f"SELECT parent FROM `tab{child_table}` WHERE {cond_str}"
                        f")"
                    )
                else:
                    conditions.append(f"tabCustomer.{cond_str}")
                values.update(kwargs)

            # Operators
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

                elif operator == "is":
                    val_lower = str(val).lower()
                    if child_table:
                        if val_lower in ("set", "not null"):
                            conditions.append(
                                f"`tabCustomer`.`name` IN ("
                                f"SELECT parent FROM `tab{child_table}` "
                                f"WHERE `{field}` IS NOT NULL AND `{field}` != ''"
                                f")"
                            )
                        elif val_lower in ("not set", "null"):
                            conditions.append(
                                f"`tabCustomer`.`name` NOT IN ("
                                f"SELECT parent FROM `tab{child_table}` "
                                f"WHERE `{field}` IS NOT NULL AND `{field}` != ''"
                                f")"
                            )
                    else:
                        if val_lower in ("set", "not null"):
                            conditions.append(f"`tabCustomer`.`{field}` IS NOT NULL AND `tabCustomer`.`{field}` != ''")
                        elif val_lower in ("not set", "null"):
                            conditions.append(f"(`tabCustomer`.`{field}` IS NULL OR `tabCustomer`.`{field}` = '')")

                elif operator == "fiscal year":
                    if val:
                        fy = frappe.db.get_value("Fiscal Year", val, ["year_start_date", "year_end_date"], as_dict=True)
                        if fy:
                            start_key = f"{key}_start"
                            end_key = f"{key}_end"
                            add_condition(
                                f"`{field}` BETWEEN %({start_key})s AND %({end_key})s",
                                **{start_key: fy.year_start_date, end_key: fy.year_end_date}
                            )
                            
            except Exception as e:
                frappe.log_error(f"Operator processing error for {operator}: {str(e)}")
                continue

    # Build WHERE clause
    where_clause = " AND ".join(conditions) if conditions else "1=1"

    try:
        query = f"""
            SELECT
                `tabCustomer`.`name`,
                `tabCustomer`.`customer_name`,
                `tabCustomer`.`customer_type`,
                `tabCustomer`.`customer_group`,
                `tabCustomer`.`custom_customer_status`,
                `tabCustomer`.`territory`,
                `tabCustomer`.`industry`,
                `tabCustomer`.`account_manager`,
                `tabCustomer`.`customer_primary_contact`,
                `tabCustomer`.`mobile_no`,
                `tabCustomer`.`email_id`,
                `tabCustomer`.`image`,
                `tabCustomer`.`employees`,
                `tabCustomer`.`modified`,
                `tabCustomer`.`_comments`
            FROM `tabCustomer`
            WHERE {where_clause}
            ORDER BY `tabCustomer`.`modified` DESC
            LIMIT %(start)s, %(length)s
        """

        values["start"] = start
        values["length"] = page_length

        rows = frappe.db.sql(query, values, as_dict=True)
        
        for r in rows:
            try:
                r["comment_count"] = len(json.loads(r.get("_comments") or "[]"))
            except Exception:
                r["comment_count"] = 0

        total_query = f"SELECT COUNT(*) FROM `tabCustomer` WHERE {where_clause}"
        total = frappe.db.sql(total_query, values)[0][0]

        return {"rows": rows, "total": int(total)}
        
    except Exception as e:
        frappe.log_error(f"Customer list query error: {str(e)}")
        frappe.throw(f"Error fetching customer list: {str(e)}")

@frappe.whitelist()
def get_system_users(system_users_only=False):
    filters = {"enabled": 1}
    if str(system_users_only).lower() in ("true", "1", "yes"):
        filters["user_type"] = "System User"
    return frappe.get_all(
        "User",
        filters=filters,
        fields=["name", "full_name"],
        limit_page_length=0,
        order_by="full_name asc",
        ignore_permissions=True
    )

@frappe.whitelist()
def get_customer_filters():
    # 1. Fetch Account Managers (System Users that are enabled)
    account_managers = frappe.get_all(
        "User",
        filters={"enabled": 1},
        fields=["name", "full_name"],
        order_by="full_name asc",
        ignore_permissions=True
    )

    # 2. Fetch Territories (full tree)
    territories = frappe.get_all(
        "Territory",
        fields=["name"],
        order_by="name asc",
        ignore_permissions=True
    )

    # 3. Fetch Customer Groups
    customer_groups = frappe.get_all(
        "Customer Group",
        fields=["name"],
        order_by="name asc",
        ignore_permissions=True
    )

    return {
        "account_manager": [
            {"value": u.name, "label": u.full_name or u.name}
            for u in account_managers
        ],
        "territory": [t.name for t in territories],
        "customer_group": [g.name for g in customer_groups]
    }

@frappe.whitelist()
def get_customer_details(name, start_date=None, end_date=None):
    if not frappe.has_permission("Customer", "read", name):
        frappe.throw("You do not have permission to access this customer.", frappe.PermissionError)

    customer = frappe.get_doc("Customer", name)
    # ---------------- Addresses ----------------
    address_links = frappe.get_all(
        "Dynamic Link",
        filters={
            "link_doctype": "Customer",
            "link_name": name,
            "parenttype": "Address",
        },
        fields=["parent"],
    )

    addresses = []
    if address_links:
        addresses = frappe.get_all(
            "Address",
            filters={"name": ["in", [d.parent for d in address_links]]},
            fields=["*"],
        )

    # ---------------- Contacts ----------------
    contact_links = frappe.get_all(
        "Dynamic Link",
        filters={
            "link_doctype": "Customer",
            "link_name": name,
            "parenttype": "Contact",
        },
        fields=["parent"],
    )

    contacts = []
    contact_emails = set()
    if contact_links:
        for cl in contact_links:
            contact = frappe.get_doc("Contact", cl.parent)
            c_emails = [e.email_id for e in contact.email_ids if e.email_id]
            if getattr(contact, "email_id", None):
                c_emails.append(contact.email_id)
            contact_emails.update([e.strip() for e in c_emails if e and e.strip()])

            contacts.append({
                "name": contact.name,
                "full_name": contact.full_name,
                "designation": contact.designation,
                "status": contact.status,
                "company_name": contact.company_name,
                "address": contact.address,
                "is_primary_contact": contact.is_primary_contact,
                "is_billing_contact": contact.is_billing_contact,
                "custom_linked_in": contact.custom_linked_in,
                "department": contact.department,
                "linked_counts": {},

                "phones": [
                    {
                        "phone": p.phone,
                        "is_primary_phone": p.is_primary_phone,
                        "is_primary_mobile_no": p.is_primary_mobile_no
                    }
                    for p in contact.phone_nos
                ],
                "emails": [
                    {
                        "email_id": e.email_id,
                        "is_primary": e.is_primary
                    }
                    for e in contact.email_ids
                ]
            })

    active_renewals = []    
    try:
        active_list = frappe.db.sql("""
            SELECT
                rl.product_name AS item,
                rl.total_quantity AS quantity,
                rl.start_date,
                rl.end_date,
                rl.name AS renewal_id,
                COALESCE(i.brand, 'Others') AS brand
            FROM `tabRenewal List` rl
            LEFT JOIN `tabItem` i ON i.name = rl.product_name
            WHERE rl.customer_name = %s AND rl.status = 'Active'
            ORDER BY rl.end_date ASC
        """, (name,), as_dict=True) or []
        for each_data in active_list:
            active_renewals.append({
                'item': each_data.item,
                'quantity': each_data.quantity,
                'start_date': each_data.start_date,
                'end_date': each_data.end_date,
                'renewal_id': each_data.renewal_id,
                'brand': each_data.brand
            })
    except Exception:
        pass

    new_renewals = []
    try:
        new_list = frappe.db.sql("""
            SELECT
                rl.product_name AS item,
                rl.total_quantity AS quantity,
                rl.start_date,
                rl.end_date,
                rl.name AS renewal_id,
                COALESCE(i.brand, 'Others') AS brand
            FROM `tabRenewal List` rl
            LEFT JOIN `tabItem` i ON i.name = rl.product_name
            WHERE rl.customer_name = %s AND rl.status = 'New Opp'
            ORDER BY rl.end_date ASC
        """, (name,), as_dict=True) or []
        for each_data in new_list:
            new_renewals.append({
                'item': each_data.item,
                'quantity': each_data.quantity,
                'start_date': each_data.start_date,
                'end_date': each_data.end_date,
                'renewal_id': each_data.renewal_id,
                'brand': each_data.brand
            })
    except Exception:
        pass

    sales_team = []
    for row in (customer.sales_team or []):
        mobile_no = getattr(row, "mobile_no", "")
        email_id = getattr(row, "email_id", "")
        team_name = getattr(row, "team_name", "")

        # If fields are empty in the child table, auto-fetch from Sales Person -> Employee
        if not mobile_no or not email_id or not team_name:
            try:
                sp_doc = frappe.get_doc("Sales Person", row.sales_person)
                if not team_name:
                    team_name = getattr(sp_doc, "parent_sales_person", "")
                if sp_doc.employee and (not mobile_no or not email_id):
                    emp = frappe.get_doc("Employee", sp_doc.employee)
                    if not mobile_no:
                        mobile_no = getattr(emp, "cell_number", "")
                    if not email_id:
                        email_id = getattr(emp, "prefered_email", "") or getattr(emp, "company_email", "")
            except Exception:
                pass

        sales_team.append({
            "name": row.name,
            "sales_person": row.sales_person,
            "team_name": team_name or "",
            "mobile_no": mobile_no or "",
            "email_id": email_id or "",
            "allocated_percentage": row.allocated_percentage
        })

    gstin_status = {}
    pan_status = {}
    if getattr(customer, "gstin", None) and frappe.db.exists("DocType", "GSTIN"):
        gstin_status = frappe.db.get_value(
            "GSTIN", customer.gstin, ["status", "last_updated_on"], as_dict=True
        ) or {}

    if getattr(customer, "pan", None) and frappe.db.exists("DocType", "PAN"):
        pan_status = frappe.db.get_value(
            "PAN", customer.pan, ["pan_status", "last_updated_on"], as_dict=True
        ) or {}

    # Live dynamic queries to fetch actual stats from ERPNext / database Doctype
    annual_billing = 0
    total_unpaid = 0
    total_overdue = 0
    total_upcoming = 0
    use_date_filter = bool(start_date and end_date)

    annual_net_billing = 0
    annual_tax_billing = 0
    if use_date_filter:
        try:
            total_unpaid = frappe.db.sql("""
                SELECT SUM(outstanding_amount)
                FROM `tabSales Invoice`
                WHERE customer = %s AND docstatus = 1 AND posting_date BETWEEN %s AND %s
            """, (name, start_date, end_date))[0][0] or 0
            billing_res = frappe.db.sql("""
                SELECT SUM(grand_total), SUM(net_total), SUM(total_taxes_and_charges)
                FROM `tabSales Invoice`
                WHERE customer = %s AND docstatus = 1 AND posting_date BETWEEN %s AND %s
            """, (name, start_date, end_date))[0]
            annual_billing = float(billing_res[0] or 0)
            annual_net_billing = float(billing_res[1] or 0)
            annual_tax_billing = float(billing_res[2] or (annual_billing - annual_net_billing if annual_billing >= annual_net_billing else 0))
        except Exception:
            pass
    else:
        try:
            total_unpaid = frappe.db.sql("""
                SELECT SUM(outstanding_amount)
                FROM `tabSales Invoice`
                WHERE customer = %s AND docstatus = 1
            """, (name,))[0][0] or 0
            billing_res = frappe.db.sql("""
                SELECT SUM(grand_total), SUM(net_total), SUM(total_taxes_and_charges)
                FROM `tabSales Invoice`
                WHERE customer = %s AND docstatus = 1
            """, (name,))[0]
            annual_billing = float(billing_res[0] or 0)
            annual_net_billing = float(billing_res[1] or 0)
            annual_tax_billing = float(billing_res[2] or (annual_billing - annual_net_billing if annual_billing >= annual_net_billing else 0))
        except Exception:
            pass

    try:
        from frappe.utils import today
        today_date = getdate(today())
        date_cond = "AND posting_date BETWEEN %s AND %s" if use_date_filter else ""
        date_args = (name, start_date, end_date) if use_date_filter else (name,)

        unpaid_invoices = frappe.db.sql(f"""
            SELECT name, grand_total, outstanding_amount, due_date
            FROM `tabSales Invoice`
            WHERE customer = %s AND docstatus = 1 AND outstanding_amount > 0
            {date_cond}
        """, date_args, as_dict=True)

        inv_names = [inv["name"] for inv in unpaid_invoices]
        ps_by_inv = {}
        if inv_names:
            ps_rows = frappe.db.sql("""
                SELECT parent, due_date, payment_amount
                FROM `tabPayment Schedule`
                WHERE parent IN %s AND parenttype = 'Sales Invoice'
                ORDER BY due_date ASC
            """, (inv_names,), as_dict=True)
            for r in ps_rows:
                ps_by_inv.setdefault(r["parent"], []).append(r)

        for inv in unpaid_invoices:
            out = float(inv.get("outstanding_amount") or 0.0)
            schedules = ps_by_inv.get(inv["name"], [])
            if not schedules:
                due = getdate(inv.get("due_date")) if inv.get("due_date") else today_date
                if due < today_date:
                    total_overdue += out
                else:
                    total_upcoming += out
            else:
                grand = float(inv.get("grand_total") or 0.0)
                paid = max(0.0, grand - out)
                for s in schedules:
                    term_amt = float(s.get("payment_amount") or 0.0)
                    if paid >= term_amt:
                        paid -= term_amt
                        term_unpaid = 0.0
                    else:
                        term_unpaid = term_amt - paid
                        paid = 0.0

                        if term_unpaid > 0:
                            s_due = getdate(s.get("due_date")) if s.get("due_date") else today_date
                            if s_due < today_date:
                                total_overdue += term_unpaid
                            else:
                                total_upcoming += term_unpaid

        total_overdue = round(max(0.0, min(float(total_unpaid), total_overdue)), 2)
        total_upcoming = round(max(0.0, float(total_unpaid) - total_overdue), 2)
    except Exception:
        total_overdue = 0
        total_upcoming = total_unpaid

    open_opps = 0
    opps_list = []
    quotes_list = []
    orders_list = []
    invoices_list = []
    delivery_notes_count = 0
    payment_entries_count = 0
    issues_count = 0
    appointments_count = 0
    demos_count = 0
    call_list_count = 0

    dt_start = None
    dt_end = None
    try:
        import datetime
        if use_date_filter:
            from frappe.utils import get_datetime
            dt_start = get_datetime(start_date + " 00:00:00")
            dt_end = get_datetime(end_date + " 23:59:59")
        else:
            today = datetime.date.today()
            start_year = today.year if today.month >= 4 else today.year - 1
            dt_start = datetime.datetime(start_year, 4, 1, 0, 0, 0)
            dt_end = datetime.datetime(start_year + 1, 3, 31, 23, 59, 59)

        opp_filters = {"party_name": name}
        quote_filters = {"party_name": name}
        order_filters = {"customer": name}
        invoice_filters = {"customer": name}
        delivery_notes_filters = {"customer": name}
        payment_entries_filters = {"party_type": "Customer", "party": name}
        issue_filters = {"customer": name}
        appt_filters = {"party": name}
        demo_filters = {"party_name": name, "sales_stage": "POC/Demos/Webinar/Session"}
        call_filters = {"reference": "Customer", "reference_to": name}

        open_opp_filters = {"party_name": name, "status": "Open"}

        if use_date_filter:
            opp_filters["creation"] = ["between", [dt_start, dt_end]]
            quote_filters["creation"] = ["between", [dt_start, dt_end]]
            order_filters["creation"] = ["between", [dt_start, dt_end]]
            invoice_filters["creation"] = ["between", [dt_start, dt_end]]
            delivery_notes_filters["creation"] = ["between", [dt_start, dt_end]]
            payment_entries_filters["creation"] = ["between", [dt_start, dt_end]]
            issue_filters["creation"] = ["between", [dt_start, dt_end]]
            appt_filters["scheduled_time"] = ["between", [dt_start, dt_end]]
            demo_filters["creation"] = ["between", [dt_start, dt_end]]
            open_opp_filters["creation"] = ["between", [dt_start, dt_end]]
            call_filters["creation"] = ["between", [dt_start, dt_end]]

        open_opps = frappe.db.count("Opportunity", filters=open_opp_filters)
        opps_list = [{"a": flt(o.opportunity_amount or 0)} for o in frappe.get_all("Opportunity", filters=opp_filters, fields=["opportunity_amount"])]
        quotes_list = [{"a": flt(q.grand_total or 0)} for q in frappe.get_all("Quotation", filters=quote_filters, fields=["grand_total"])]
        orders_list = [{"a": flt(so.grand_total or 0)} for so in frappe.get_all("Sales Order", filters=order_filters, fields=["grand_total"])]
        invoices_list = [{"a": flt(si.grand_total or 0)} for si in frappe.get_all("Sales Invoice", filters=invoice_filters, fields=["grand_total"])]
        delivery_notes_count = frappe.db.count("Delivery Note", filters=delivery_notes_filters)
        payment_entries_count = frappe.db.count("Payment Entry", filters=payment_entries_filters)
        issues_count = frappe.db.count("Issue", filters=issue_filters)
        appointments_count = frappe.db.count("Appointment", filters=appt_filters)
        demos_count = frappe.db.count("Opportunity", filters=demo_filters)
        call_list_count = frappe.db.count("Call List", filters=call_filters)
    except Exception:
        pass

    opp_brands = []
    opp_groups = []
    try:
        date_clause = "AND si.posting_date BETWEEN %(start_date)s AND %(end_date)s" if use_date_filter else ""
        params = {
            "customer": name,
            "start_date": start_date if use_date_filter else None,
            "end_date": end_date if use_date_filter else None
        }
        opp_brands = frappe.db.sql(f"""
            SELECT
                COALESCE(NULLIF(i.brand, ''), 'Others') AS label,
                SUM(sii.amount) AS value
            FROM `tabSales Invoice Item` sii
            INNER JOIN `tabSales Invoice` si ON si.name = sii.parent
            LEFT JOIN `tabItem` i ON i.name = sii.item_code
            WHERE
                si.customer = %(customer)s
                AND si.docstatus = 1
                {date_clause}
            GROUP BY label
            ORDER BY value DESC
        """, params, as_dict=True) or []

        opp_groups = frappe.db.sql(f"""
            SELECT
                COALESCE(NULLIF(sii.item_group, ''), COALESCE(NULLIF(i.item_group, ''), 'Others')) AS label,
                SUM(sii.amount) AS value
            FROM `tabSales Invoice Item` sii
            INNER JOIN `tabSales Invoice` si ON si.name = sii.parent
            LEFT JOIN `tabItem` i ON i.name = sii.item_code
            WHERE
                si.customer = %(customer)s
                AND si.docstatus = 1
                {date_clause}
            GROUP BY label
            ORDER BY value DESC
        """, params, as_dict=True) or []
    except Exception as e:
        frappe.log_error(f"get_customer_details brand/group query error: {str(e)}")

    try:
        cof_filters = {"customer": name}
        if use_date_filter:
            cof_filters["creation"] = ["between", [dt_start, dt_end]]
        cof_count = frappe.db.count("Customer Order Form", filters=cof_filters)
    except Exception:
        cof_count = 0

    renewals_db = []
    renewals_sum = 0
    try:
        ren_list = frappe.db.sql("""
            SELECT
                rl.name,
                rl.product_name,
                rl.total_quantity,
                rl.start_date,
                rl.end_date,
                rl.status,
                COALESCE(i.brand, 'Others') AS brand
            FROM `tabRenewal List` rl
            LEFT JOIN `tabItem` i ON i.name = rl.product_name
            WHERE rl.customer_name = %s
        """, (name,), as_dict=True) or []
        for r in ren_list:
            renewals_db.append({
                "item": r.product_name,
                "quantity": flt(r.total_quantity or 0),
                "start_date": str(r.start_date) if r.start_date else None,
                "end_date": str(r.end_date) if r.end_date else None,
                "status": r.status,
                "renewal_id": r.name,
                "brand": r.brand
            })
    except Exception:
        pass

    connection_counts = {
        "Opportunity": frappe.db.count("Opportunity", {"party_name": name}),
        "Quotation": frappe.db.count("Quotation", {"party_name": name}),
        "Customer Order Form": cof_count,
        "Sales Order": frappe.db.count("Sales Order", {"customer": name}),
        "Sales Invoice": frappe.db.count("Sales Invoice", {"customer": name}),
        "Renewal List": len(renewals_db) if renewals_db else frappe.db.count("Renewal List", {"customer_name": name}),
        "Payment Entry": payment_entries_count if not use_date_filter else frappe.db.count("Payment Entry", {"party_name": name}),
        "Issue": issues_count if not use_date_filter else frappe.db.count("Issue", {"customer": name}),
        "Call List": call_list_count if not use_date_filter else frappe.db.count("Call List", {"name1": name}),
    }

    # Ensure any linked contact who already has an active User account with "Customer" role is in portal_users
    existing_portal_users = {row.user for row in (getattr(customer, "portal_users", None) or []) if getattr(row, "user", None)}
    if contact_emails:
        active_customer_users = frappe.db.sql("""
            SELECT DISTINCT u.email
            FROM `tabUser` u
            INNER JOIN `tabHas Role` hr ON hr.parent = u.name
            WHERE u.email IN %s
              AND u.enabled = 1
              AND hr.role = 'Customer'
        """, (tuple(contact_emails),), as_dict=True)

        missing_emails = [r["email"] for r in active_customer_users if r.get("email") and r["email"] not in existing_portal_users]
        if missing_emails:
            try:
                for m_email in missing_emails:
                    customer.append("portal_users", {"user": m_email})
                    existing_portal_users.add(m_email)
                customer.save(ignore_permissions=True)
                frappe.db.commit()
            except Exception as e:
                frappe.logger().error(f"Error syncing portal users for customer {name}: {e}")

    return {
        "connection_counts": connection_counts,
        "outstanding": total_unpaid,
        "overdue": total_overdue,
        "upcoming_due": total_upcoming,
        "billed_ytd": annual_billing,
        "billed_net": annual_net_billing,
        "billed_tax": annual_tax_billing,
        "open_opps": open_opps,
        "opps": opps_list,
        "quotes": quotes_list,
        "orders": orders_list,
        "invoices": invoices_list,
        "delivery_notes_count": delivery_notes_count,
        "cof_count": cof_count,
        "payment_entries_count": payment_entries_count,
        "issues_count": issues_count,
        "appointments_count": appointments_count,
        "demos_count": demos_count,
        "call_list_count": call_list_count,
        "renewals_db": renewals_db,
        "customer_name": customer.customer_name,
        "image": getattr(customer, "image", "") or getattr(customer, "customer_logo", "") or "",
        "industry": customer.industry,
        "tax_id": customer.tax_id,
        "gstin": getattr(customer, "gstin", ""),
        "gst_category": getattr(customer, "gst_category", ""),
        "pan": getattr(customer, "pan", ""),
        "tax_category": getattr(customer, "tax_category", ""),
        "tax_withholding_category": getattr(customer, "tax_withholding_category", ""),
        "gstin_status": gstin_status.get("status", ""),
        "gstin_last_updated_on": gstin_status.get("last_updated_on"),
        "pan_status": pan_status.get("pan_status", ""),
        "pan_last_updated_on": pan_status.get("last_updated_on"),
        "territory": customer.territory,
        "member_of": customer.member_of,
        "email_id": customer.email_id,
        "mobile_no": customer.mobile_no,
        "customer_primary_contact": customer.customer_primary_contact,
        "customer_primary_address": customer.customer_primary_address,
        "primary_address": customer.primary_address,
        "website": customer.website,
        "custom_customer_status": customer.custom_customer_status,
        "image": customer.image,
        "addresses": addresses,
        "contacts": contacts,
        "custom_phone_number":customer.custom_phone_number,
        "custom_linked_in":customer.custom_linked_in,
        "account_manager": customer.account_manager,
        "employees": customer.employees,
        "industry": customer.industry,
        "customer_type": customer.customer_type,
        "renewals": active_renewals,
        "new_renewals": new_renewals,
        "sales_team": sales_team,
        "sales_person":customer.sales_person,
        "report_to":customer.team_name,
        "payment_terms": getattr(customer, "payment_terms", ""),
        "loyalty_program": getattr(customer, "loyalty_program", ""),
        "loyalty_program_tier": getattr(customer, "loyalty_program_tier", ""),
        "credit_limits": [
            {
                "name": row.name,
                "company": getattr(row, "company", ""),
                "credit_limit": getattr(row, "credit_limit", 0),
                "bypass_credit_limit_check": getattr(row, "bypass_credit_limit_check", 0)
            }
            for row in (getattr(customer, "credit_limits", None) or [])
        ],
        "accounts": [
            {
                "name": row.name,
                "company": getattr(row, "company", ""),
                "account": getattr(row, "account", ""),
                "account_currency": getattr(row, "account_currency", ""),
                "default_account": getattr(row, "default_account", 0)
            }
            for row in (getattr(customer, "accounts", None) or [])
        ],
        "portal_users": [
            {
                "name": row.name,
                "user": getattr(row, "user", "")
            }
            for row in (getattr(customer, "portal_users", None) or [])
        ],
        "so_required": getattr(customer, "so_required", 0),
        "dn_required": getattr(customer, "dn_required", 0),
        "is_frozen": getattr(customer, "is_frozen", 0),
        "disabled": getattr(customer, "disabled", 0),
        "brands": opp_brands,
        "item_groups": opp_groups
    }


@frappe.whitelist()
def get_all_connection_counts(customer_id):
    if not customer_id:
        return {}
    config = [
        ("Opportunity", "party_name"),
        ("Quotation", "party_name"),
        ("Customer Order Form", "customer"),
        ("Sales Order", "customer"),
        ("Sales Invoice", "customer"),
        ("Renewal List", "customer_name"),
        ("Payment Entry", "party_name"),
        ("Issue", "customer"),
        ("Call List", "name1"),
    ]
    counts = {}
    for dt, fld in config:
        try:
            counts[dt] = frappe.db.count(dt, {fld: customer_id})
        except Exception:
            counts[dt] = 0
    return counts


@frappe.whitelist()
def get_connection_count(doctype, customer_id, customer_field="customer"):
    """
    Get live count of documents linked to a customer.
    Identical pattern to customers.py — called per-badge from the Connections tab.
    """
    try:
        if not doctype or not customer_id:
            return 0
        filters = {customer_field: customer_id}
        count = frappe.db.count(doctype, filters)
        return count
    except Exception as e:
        frappe.log_error(f"customer_list.get_connection_count error: {str(e)}")
        return 0


@frappe.whitelist()
def get_insights_by_period(customer, start_date, end_date):
    """
    Return billed amounts grouped by brand and item group for a customer.

    When start_date and end_date are both empty/None the date filter is omitted,
    returning all-time data ("All" option).  Otherwise only submitted Sales
    Invoices whose posting_date falls within [start_date, end_date] are included.
    """
    if not frappe.has_permission("Customer", "read", customer):
        frappe.throw("Not permitted", frappe.PermissionError)

    # Decide whether to apply a date range filter
    use_dates = bool(start_date and end_date)
    date_clause = "AND si.posting_date BETWEEN %(start_date)s AND %(end_date)s" if use_dates else ""
    params = {"customer": customer, "start_date": start_date or "", "end_date": end_date or ""}

    try:
        # ── By Brand ────────────────────────────────────────────────────────────
        brands_raw = frappe.db.sql(f"""
            SELECT
                COALESCE(NULLIF(i.brand, ''), 'Others') AS brand,
                SUM(sii.amount) AS total
            FROM `tabSales Invoice Item` sii
            INNER JOIN `tabSales Invoice` si
                ON si.name = sii.parent
            LEFT JOIN `tabItem` i
                ON i.name = sii.item_code
            WHERE
                si.customer  = %(customer)s
                AND si.docstatus = 1
                {date_clause}
            GROUP BY brand
            ORDER BY total DESC
        """, params, as_dict=True)

        # ── By Item Group ────────────────────────────────────────────────────────
        groups_raw = frappe.db.sql(f"""
            SELECT
                COALESCE(NULLIF(sii.item_group, ''), COALESCE(NULLIF(i.item_group, ''), 'Others')) AS item_group,
                SUM(sii.amount) AS total
            FROM `tabSales Invoice Item` sii
            INNER JOIN `tabSales Invoice` si
                ON si.name = sii.parent
            LEFT JOIN `tabItem` i
                ON i.name = sii.item_code
            WHERE
                si.customer  = %(customer)s
                AND si.docstatus = 1
                {date_clause}
            GROUP BY item_group
            ORDER BY total DESC
        """, params, as_dict=True)

        return {
            "brands":      [{"brand": r.brand, "total": flt(r.total)} for r in (brands_raw or [])],
            "item_groups": [{"item_group": r.item_group, "total": flt(r.total)} for r in (groups_raw or [])]
        }

    except Exception as e:
        frappe.log_error(f"get_insights_by_period error: {str(e)}")
        return {"brands": [], "item_groups": []}


@frappe.whitelist()
def get_monthly_billing(customer, start_date, end_date):
    """
    Return month-wise billed amounts (submitted Sales Invoices) for a customer.
    Each row: { month: 'Apr 2024', amount: 123456.78, net_amount: 100000.0, tax_amount: 23456.78 }
    """
    if not frappe.has_permission("Customer", "read", customer):
        frappe.throw("Not permitted", frappe.PermissionError)

    use_dates = bool(start_date and end_date)
    date_clause = "AND si.posting_date BETWEEN %(start_date)s AND %(end_date)s" if use_dates else ""
    params = {"customer": customer, "start_date": start_date or "", "end_date": end_date or ""}

    try:
        rows = frappe.db.sql(f"""
            SELECT
                DATE_FORMAT(si.posting_date, '%%b %%Y') AS month_label,
                DATE_FORMAT(si.posting_date, '%%Y-%%m')  AS month_key,
                SUM(si.grand_total) AS total,
                SUM(si.net_total) AS net_total,
                SUM(si.total_taxes_and_charges) AS tax_total
            FROM `tabSales Invoice` si
            WHERE
                si.customer  = %(customer)s
                AND si.docstatus = 1
                {date_clause}
            GROUP BY month_key
            ORDER BY month_key ASC
        """, params, as_dict=True)

        res = []
        for r in (rows or []):
            grand = round(float(r.total or 0.0), 2)
            net = round(float(r.net_total or 0.0), 2)
            tax = round(float(r.tax_total or 0.0), 2)
            if net == 0.0 and tax == 0.0:
                net = grand
            elif net == 0.0 and tax > 0.0:
                net = max(0.0, round(grand - tax, 2))
            elif tax == 0.0 and grand > net:
                tax = round(grand - net, 2)
            res.append({
                "month": r.month_label,
                "amount": grand,
                "net_amount": net,
                "tax_amount": tax
            })
        return res
    except Exception as e:
        frappe.log_error(f"get_monthly_billing error: {str(e)}")
        return []


@frappe.whitelist()
def get_five_year_billing(customer):
    """
    Return fiscal-year wise billed amounts (submitted Sales Invoices) for a customer for the last 5 fiscal years,
    including With Tax (Grand Total), Without Tax (Net Total), Tax Amount, and Outstanding Amount.
    """
    if not frappe.has_permission("Customer", "read", customer):
        frappe.throw("Not permitted", frappe.PermissionError)

    import datetime as dt
    now = dt.datetime.now()
    current_fy_start_year = now.year if now.month >= 4 else now.year - 1

    fy_list = []
    for i in range(4, -1, -1):
        sy = current_fy_start_year - i
        label = f"{str(sy)[2:]}-{str(sy+1)[2:]}"
        fy_list.append({
            "label": label,
            "start_date": dt.date(sy, 4, 1),
            "end_date": dt.date(sy+1, 3, 31),
            "amount": 0.0,
            "net_amount": 0.0,
            "tax_amount": 0.0,
            "outstanding": 0.0,
            "paid_amount": 0.0
        })

    start_period = f"{current_fy_start_year - 4}-04-01"
    end_period = f"{current_fy_start_year + 1}-03-31"

    try:
        invoices = frappe.db.sql("""
            SELECT posting_date, grand_total, net_total, total_taxes_and_charges, outstanding_amount
            FROM `tabSales Invoice`
            WHERE customer = %s AND docstatus = 1 AND posting_date BETWEEN %s AND %s
        """, (customer, start_period, end_period), as_dict=True)

        for inv in invoices:
            p_date = inv.posting_date
            if isinstance(p_date, str):
                p_date = dt.datetime.strptime(p_date, "%Y-%m-%d").date()
            elif isinstance(p_date, dt.datetime):
                p_date = p_date.date()
            
            for fy in fy_list:
                if fy["start_date"] <= p_date <= fy["end_date"]:
                    grand = float(inv.grand_total or 0.0)
                    net = float(inv.net_total or 0.0)
                    tax = float(inv.total_taxes_and_charges or 0.0)
                    out = float(inv.outstanding_amount or 0.0)
                    paid = max(0.0, grand - out)
                    if net == 0.0 and tax == 0.0:
                        net = grand
                    elif net == 0.0 and tax > 0.0:
                        net = max(0.0, grand - tax)
                    elif tax == 0.0 and grand > net:
                        tax = grand - net

                    fy["amount"] += grand
                    fy["net_amount"] += net
                    fy["tax_amount"] += tax
                    fy["outstanding"] += out
                    fy["paid_amount"] += paid
                    break
    except Exception as e:
        frappe.log_error(f"get_five_year_billing error: {str(e)}")
        
    return [{
        "fy": fy["label"], 
        "amount": round(fy["amount"], 2), 
        "net_amount": round(fy["net_amount"], 2),
        "tax_amount": round(fy["tax_amount"], 2),
        "outstanding": round(fy["outstanding"], 2),
        "paid_amount": round(fy["paid_amount"], 2)
    } for fy in fy_list]


@frappe.whitelist()
def get_customer_payment_metrics(customer, start_date=None, end_date=None):
    """
    Returns four financial cycle metrics for the Overview cards:
      avg_revenue_cycle_days  – avg days between consecutive posted invoices (current fiscal year)
      last_payment            – { date, amount } of the most recent Payment Entry (all-time, summing whole day)
      avg_payment_cycle_days  – avg days from invoice posting date to payment reference_date (all-time)
      pending_invoices    – total amount of still-outstanding invoices (all-time)
    """
    if not frappe.has_permission("Customer", "read", customer):
        frappe.throw("Not permitted", frappe.PermissionError)

    params = {"customer": customer}

    # Determine current fiscal year start
    from frappe.utils import getdate, today
    today_date = getdate(today())
    if today_date.month >= 4:
        fy_start = getdate(f"{today_date.year}-04-01")
    else:
        fy_start = getdate(f"{today_date.year - 1}-04-01")
    
    fy_label = f"FY {fy_start.year % 100:02d}-{((fy_start.year + 1) % 100):02d}"

    result = {
        "avg_revenue_cycle_days": None,
        "fiscal_year_label":      fy_label,
        "last_payment_date":      None,
        "last_payment_amount":    None,
        "avg_payment_cycle_days": None,
        "pending_invoice_count":  0,
    }

    try:
        # ── 1. Avg Revenue Cycle Days (Fiscal Year View) ──────────────────────
        dates_raw = frappe.db.sql("""
            SELECT posting_date
            FROM `tabSales Invoice`
            WHERE customer = %(customer)s
              AND docstatus = 1
            ORDER BY posting_date ASC
        """, params, as_dict=False)

        dates = [r[0] for r in dates_raw if r[0]]
        if dates:
            creation_datetime = frappe.db.get_value("Customer", customer, "creation")
            creation_date = getdate(creation_datetime) if creation_datetime else None

            start_calc_date = fy_start
            if creation_date:
                start_calc_date = max(fy_start, creation_date)

            fy_dates = [d for d in dates if d >= start_calc_date]
            if fy_dates:
                fy_gaps = [max(0, (fy_dates[0] - start_calc_date).days)]
                for i in range(1, len(fy_dates)):
                    fy_gaps.append(max(0, (fy_dates[i] - fy_dates[i - 1]).days))
                fy_gaps.append(max(0, (today_date - fy_dates[-1]).days))
                
                result["avg_revenue_cycle_days"] = round(sum(fy_gaps) / len(fy_dates))
            else:
                result["avg_revenue_cycle_days"] = None
    except Exception as e:
        frappe.log_error(f"avg_revenue_cycle_days error: {e}")


    try:
        # ── 2. Last Payment (All-time, summing all payments on that date) ──────
        last_pe_date_raw = frappe.db.sql("""
            SELECT pe.reference_date
            FROM `tabPayment Entry` pe
            WHERE pe.party_type = 'Customer'
              AND pe.party      = %(customer)s
              AND pe.docstatus  = 1
            ORDER BY pe.reference_date DESC
            LIMIT 1
        """, params)
        if last_pe_date_raw and last_pe_date_raw[0][0]:
            last_date = last_pe_date_raw[0][0]
            sum_pe = frappe.db.sql("""
                SELECT SUM(pe.paid_amount)
                FROM `tabPayment Entry` pe
                WHERE pe.party_type   = 'Customer'
                  AND pe.party        = %(customer)s
                  AND pe.docstatus    = 1
                  AND pe.reference_date = %(reference_date)s
            """, {"customer": customer, "reference_date": last_date})
            result["last_payment_date"]   = str(last_date)
            result["last_payment_amount"] = float(sum_pe[0][0] or 0)
    except Exception as e:
        frappe.log_error(f"last_payment error: {e}")

    try:
        # ── 3. Avg Payment Cycle Days (All-time) ──────────────────────────────
        # Modified to measure from sales invoice posting date to payment posting date
        pay_cycles = frappe.db.sql("""
            SELECT DATEDIFF(pe.reference_date, si.posting_date) AS diff
            FROM `tabPayment Entry` pe
            INNER JOIN `tabPayment Entry Reference` per
                ON per.parent = pe.name
            INNER JOIN `tabSales Invoice` si
                ON si.name = per.reference_name
            WHERE pe.party_type        = 'Customer'
              AND pe.party             = %(customer)s
              AND pe.docstatus         = 1
              AND per.reference_doctype = 'Sales Invoice'
              AND si.docstatus          = 1
        """, params, as_dict=False)
        diffs = [r[0] for r in pay_cycles if r[0] is not None]
        if diffs:
            result["avg_payment_cycle_days"] = round(sum(diffs) / len(diffs))
    except Exception as e:
        frappe.log_error(f"avg_payment_cycle_days error: {e}")

    try:
        # ── 4. Pending Invoices (All-time) ────────────────────────────────────
        # Returns the count of pending/overdue invoices
        pending = frappe.db.sql("""
            SELECT DATEDIFF(CURDATE(), si.due_date) AS overdue_days
            FROM `tabSales Invoice` si
            WHERE si.customer          = %(customer)s
              AND si.docstatus         = 1
              AND si.outstanding_amount > 0
              AND si.due_date          < CURDATE()
        """, params, as_dict=False)
        overdue = [r[0] for r in pending if r[0] is not None and r[0] > 0]
        result["pending_invoice_count"] = len(overdue)
    except Exception as e:
        frappe.log_error(f"pending_invoice_count error: {e}")

    return result


@frappe.whitelist()
def update_customer_sales_team(customer_id, sales_team):
    if not customer_id:
        frappe.throw("Customer not specified")

    if isinstance(sales_team, str):
        sales_team = json.loads(sales_team or "[]")

    if not isinstance(sales_team, (list, tuple)):
        frappe.throw("Invalid sales team data")

    customer = frappe.get_doc("Customer", customer_id)

    cleaned_rows = []
    allowed_fields = {
        "name",
        "sales_person",
        "team_name",
        "mobile_no",
        "email_id",
        "allocated_percentage"
    }
    for row in sales_team:
        if not isinstance(row, dict):
            continue
        cleaned = {field: row.get(field) for field in allowed_fields if field in row}
        cleaned_rows.append(cleaned)

    customer.set("sales_team", cleaned_rows)
    customer.save()
    frappe.db.commit()

    response_team = []
    for row in (customer.sales_team or []):
        mobile_no = getattr(row, "mobile_no", "")
        email_id = getattr(row, "email_id", "")
        team_name = getattr(row, "team_name", "")

        # If fields are empty in the child table, auto-fetch from Sales Person -> Employee
        if not mobile_no or not email_id or not team_name:
            try:
                sp_doc = frappe.get_doc("Sales Person", row.sales_person)
                if not team_name:
                    team_name = getattr(sp_doc, "parent_sales_person", "")
                if sp_doc.employee and (not mobile_no or not email_id):
                    emp = frappe.get_doc("Employee", sp_doc.employee)
                    if not mobile_no:
                        mobile_no = getattr(emp, "cell_number", "")
                    if not email_id:
                        email_id = getattr(emp, "prefered_email", "") or getattr(emp, "company_email", "")
            except Exception:
                pass

        response_team.append({
            "name": row.name,
            "sales_person": row.sales_person,
            "team_name": team_name or "",
            "mobile_no": mobile_no or "",
            "email_id": email_id or "",
            "allocated_percentage": row.allocated_percentage
        })

    return {
        "sales_team": response_team
    }


@frappe.whitelist()
def update_customer_settings(customer_id, settings=None):
    if not customer_id:
        frappe.throw("Customer not specified")

    if isinstance(settings, str):
        settings = json.loads(settings or "{}")

    if not isinstance(settings, dict):
        settings = {}

    customer = frappe.get_doc("Customer", customer_id)
    meta = frappe.get_meta("Customer")

    allowed_fields = ["so_required", "dn_required", "is_frozen", "disabled"]
    updated = {}
    for field in allowed_fields:
        if field in settings and meta.has_field(field):
            value = settings.get(field)
            if isinstance(value, str):
                value = 1 if value.lower() in ("1", "true", "yes") else 0
            value = 1 if value else 0
            customer.set(field, value)
            updated[field] = value

    customer.save()
    frappe.db.commit()

    response = {}
    for field in allowed_fields:
        if meta.has_field(field):
            response[field] = getattr(customer, field, 0) or 0
    return response


def get_sales_person_from_user(user_id):
    if not user_id:
        return None
    if frappe.db.exists("Sales Person", {"name": user_id, "enabled": 1}):
        return user_id
    
    emp = frappe.db.get_value("Employee", {"user_id": user_id}, "name")
    if emp:
        sp = frappe.db.get_value("Sales Person", {"employee": emp, "enabled": 1}, "name")
        if sp:
            return sp
            
    emp = frappe.db.get_value("Employee", {"company_email": user_id}, "name")
    if not emp:
        emp = frappe.db.get_value("Employee", {"prefered_email": user_id}, "name")
    if emp:
        sp = frappe.db.get_value("Sales Person", {"employee": emp, "enabled": 1}, "name")
        if sp:
            return sp
            
    user_fullname = frappe.db.get_value("User", user_id, "full_name")
    if user_fullname:
        sp = frappe.db.get_value("Sales Person", {"sales_person_name": user_fullname, "enabled": 1}, "name")
        if sp:
            return sp
            
    sp = frappe.db.get_value("Sales Person", {"name": user_id}, "name")
    if sp:
        return sp

    return None


@frappe.whitelist()
def get_sales_person_details(sales_person):
    if not sales_person:
        return {}
    
    resolved_sp = get_sales_person_from_user(sales_person)
    if resolved_sp:
        sales_person = resolved_sp

    email = ""
    mobile = ""
    team_name = ""
    try:
        sp_doc = frappe.get_doc("Sales Person", sales_person)
        team_name = getattr(sp_doc, "parent_sales_person", "")
        if sp_doc.employee:
            emp = frappe.get_doc("Employee", sp_doc.employee)
            email = getattr(emp, "prefered_email", "") or getattr(emp, "company_email", "")
            mobile = getattr(emp, "cell_number", "")
    except Exception:
        pass
    return {
        "sales_person": sales_person,
        "email": email,
        "mobile": mobile,
        "team_name": team_name
    }


@frappe.whitelist()
def get_crm_notes(parent):
    return frappe.get_all(
        "CRM Note",
        filters={"parent": parent, "parenttype": "Customer"},
        fields=["name", "note", "added_by", "added_on"],
        order_by="added_on desc",
    )


@frappe.whitelist()
def toggle_portal_user(customer_id, email, enable):
    if not customer_id or not email:
        frappe.throw("Customer ID and Email are required.")

    import re
    if not re.match(r"[^@]+@[^@]+\.[^@]+", email):
        frappe.throw("Invalid email address format.")

    if not frappe.has_permission("Customer", "write", doc=customer_id):
        frappe.throw("You do not have write permission for this Customer.", frappe.PermissionError)

    enable = int(enable)
    customer = frappe.get_doc("Customer", customer_id)

    original_user = frappe.session.user
    frappe.session.user = "Administrator"
    try:
        if enable:
            if not frappe.db.exists("User", email):
                user = frappe.new_doc("User")
                user.email = email
                user.username = email
                contact_name = frappe.db.get_value("Contact", {"email_id": email}, "full_name")
                user.first_name = contact_name or email.split("@")[0]
                user.user_type = "Website User"
                user.send_welcome_email = 0
                user.insert(ignore_permissions=True)
            
            user = frappe.get_doc("User", email)
            user_changed = False
            if not user.enabled:
                user.enabled = 1
                user_changed = True
            
            if "Customer" not in [r.role for r in user.roles]:
                user.append_roles("Customer")
                user_changed = True

            if user_changed:
                user.save(ignore_permissions=True)

            already_exists = False
            for row in (getattr(customer, "portal_users", None) or []):
                if row.user == email:
                    already_exists = True
                    break
            if not already_exists:
                customer.append("portal_users", {
                    "user": email
                })
                customer.save(ignore_permissions=True)
                frappe.db.commit()

        else:
            removed = False
            for row in list(getattr(customer, "portal_users", None) or []):
                if row.user == email:
                    customer.remove(row)
                    removed = True
            if removed:
                customer.save(ignore_permissions=True)
                frappe.db.commit()

            if frappe.db.exists("User", email):
                user = frappe.get_doc("User", email)
                other_portal_links = frappe.db.count("Portal User", {"user": email, "parent": ["!=", customer_id]})
                if user.user_type == "Website User" and other_portal_links == 0 and user.enabled:
                    user.enabled = 0
                    user.save(ignore_permissions=True)
    finally:
        frappe.session.user = original_user

    customer.reload()

    return {
        "portal_users": [
            {
                "name": row.name,
                "user": getattr(row, "user", "")
            }
            for row in (getattr(customer, "portal_users", None) or [])
        ]
    }


@frappe.whitelist()
def get_recent_activities(customer_id):
    """
    Fetch the most recent activities across all customer-related doctypes
    Returns the latest 5 activities from Opportunity, Quotation, Customer Order Form,
    Sales Order, Sales Invoice, Renewal List, Issue, and Call List
    """
    try:
        activities = []
        
        # Define doctypes and their specific fields
        doctypes_config = [
            {
                "doctype": "Opportunity",
                "customer_field": "party_name",
                "fields": ["name", "creation", "modified", "status", "opportunity_type", "transaction_date","total"],
                "icon": "fa-handshake-o",
                "color": "#667eea"
            },
            {
                "doctype": "Quotation",
                "customer_field": "party_name",
                "fields": ["name", "creation", "modified", "status", "transaction_date", "grand_total"],
                "icon": "fa-file-text-o",
                "color": "#f093fb"
            },
            {
                "doctype": "Customer Order Form",
                "customer_field": "customer",
                "fields": ["name", "creation", "modified", "status", "total"],
                "icon": "fa-wpforms",
                "color": "#4facfe"
            },
            {
                "doctype": "Sales Order",
                "customer_field": "customer",
                "fields": ["name", "creation", "modified", "status", "transaction_date", "grand_total"],
                "icon": "fa-shopping-cart",
                "color": "#43e97b"
            },
            {
                "doctype": "Sales Invoice",
                "customer_field": "customer",
                "fields": ["name", "creation", "modified", "status", "posting_date", "grand_total", "outstanding_amount"],
                "icon": "fa-file-invoice",
                "color": "#fa709a"
            },
            {
                "doctype": "Renewal List",
                "customer_field": "customer_name",
                "fields": ["name", "creation", "modified", "status", "start_date", "end_date","total_amount"],
                "icon": "fa-refresh",
                "color": "#a8edea"
            },
            {
                "doctype": "Issue",
                "customer_field": "customer",
                "fields": ["name", "creation", "modified", "status", "priority", "subject"],
                "icon": "fa-exclamation-circle",
                "color": "#ff6b6b"
            },
            {
                "doctype": "Call List",
                "customer_field": "name1",
                "fields": ["name", "creation", "modified", "status", "start_date", "subject"],
                "icon": "fa-phone",
                "color": "#48c6ef"
            },
            {
                 "doctype": "Payment Entry",
                 "customer_field": "party",
                 "fields": ["name", "creation", "modified", "status", "posting_date", "paid_amount","total_allocated_amount"],
                 "icon": "fa-credit-card",
                 "color": "#f7971e"
            }
        ]
        
        # Fetch latest 5 records from each doctype
        for config in doctypes_config:
            try:
                filters = {config["customer_field"]: customer_id}
                records = frappe.get_all(
                    config["doctype"],
                    filters=filters,
                    fields=config["fields"],
                    order_by="creation desc",
                    limit=5
                )
                
                # Add all records (up to 5) from this doctype
                for record in records:
                    activities.append({
                        "doctype": config["doctype"],
                        "name": record.name,
                        "creation": record.creation,
                        "modified": record.modified,
                        "status": record.get("status"),
                        "icon": config["icon"],
                        "color": config["color"],
                        "details": record
                    })
            except Exception as e:
                frappe.log_error(f"Error fetching {config['doctype']}: {str(e)}")
                continue
        
        # Sort by creation date and return all (up to 5 from each doctype)
        activities.sort(key=lambda x: x["creation"], reverse=True)
        return activities
        
    except Exception as e:
        frappe.log_error(f"Error fetching recent activities for {customer_id}: {str(e)}", "Recent Activities Error")
        return []


@frappe.whitelist()
def rename_or_merge_customer(old_name, new_name, merge=0):
    """Rename or merge a Customer from the custom customers page.

    Core Frappe merge internally deletes the old record after relinking,
    which requires delete permission. For this custom page we allow the
    operation for users who can write the source Customer and can access the
    target Customer, then perform the merge with controlled permission bypass.
    """
    from frappe.model.rename_doc import rename_doc as model_rename_doc

    old_name = str(old_name or "").strip()
    new_name = str(new_name or "").strip()
    merge = str(merge).lower() in ("1", "true", "yes")

    if not old_name or not new_name:
        frappe.throw(frappe._("Both current and new customer names are required."))

    if old_name == new_name and not merge:
        return old_name

    source_doc = frappe.get_doc("Customer", old_name)
    source_doc.check_permission("write")

    if merge:
        if old_name == new_name:
            frappe.throw(frappe._("Please select another existing Customer to merge into."))

        if not frappe.db.exists("Customer", new_name):
            frappe.throw(
                frappe._("Customer {0} does not exist.").format(frappe.bold(new_name))
            )

        target_doc = frappe.get_doc("Customer", new_name)
        if not (target_doc.has_permission("read") or target_doc.has_permission("write")):
            frappe.throw(
                frappe._("You do not have permission to merge into Customer {0}.").format(
                    frappe.bold(new_name)
                ),
                frappe.PermissionError,
            )

    result = model_rename_doc(
        doctype="Customer",
        old=old_name,
        new=new_name,
        merge=merge,
        ignore_permissions=merge,
        show_alert=False,
    )

    if not merge:
        # For a simple rename: old customer no longer exists, new_name is the customer.
        final_name = str(result or new_name).strip()
        _sync_contact_company_name(old_name, final_name)
    else:
        # For a merge: old record is deleted, contacts were relinked to new_name.
        _sync_contact_company_name(old_name, str(new_name).strip())

    return result


def _sync_contact_company_name(old_customer_name, new_customer_name):
    if not new_customer_name:
        return

    try:
        # Find all Contact names linked to the new customer name (post-rename)
        linked_contacts = frappe.get_all(
            "Dynamic Link",
            filters={
                "link_doctype": "Customer",
                "link_name": new_customer_name,
                "parenttype": "Contact",
            },
            fields=["parent"],
            ignore_permissions=True,
        )

        for dl in linked_contacts:
            contact_name = dl.get("parent")
            if not contact_name:
                continue
            try:
                current_company = frappe.db.get_value(
                    "Contact", contact_name, "company_name"
                )
                # Only update when company_name still holds the old customer name
                # (or when it matches old_customer_name exactly)
                if str(current_company or "").strip() == str(old_customer_name or "").strip():
                    frappe.db.set_value(
                        "Contact",
                        contact_name,
                        "company_name",
                        new_customer_name,
                        update_modified=False,
                    )
            except Exception:
                # Non-fatal: log and continue for remaining contacts
                frappe.log_error(
                    f"Failed to update company_name for Contact {contact_name}",
                    "rename_or_merge_customer._sync_contact_company_name",
                )
    except Exception:
        frappe.log_error(
            f"Failed to sync Contact.company_name after customer rename {old_customer_name} → {new_customer_name}",
            "rename_or_merge_customer._sync_contact_company_name",
        )


@frappe.whitelist()
def fix_stale_contact_company_names():
    frappe.only_for("System Manager")

    fixed = 0
    errors = 0

    # Get all (contact, link_name) pairs from Dynamic Link where link_doctype = Customer
    linked = frappe.db.sql("""
        SELECT dl.parent AS contact_name, dl.link_name AS customer_name,
               c.company_name AS current_company
        FROM `tabDynamic Link` dl
        JOIN `tabContact` c ON c.name = dl.parent
        WHERE dl.link_doctype = 'Customer'
          AND dl.parenttype = 'Contact'
          AND dl.link_name IS NOT NULL
          AND dl.link_name != ''
    """, as_dict=True)

    for row in linked:
        contact_name = row.get("contact_name")
        customer_name = str(row.get("customer_name") or "").strip()
        current_company = str(row.get("current_company") or "").strip()

        if not contact_name or not customer_name:
            continue

        # Only update when there is a mismatch
        if current_company != customer_name:
            try:
                frappe.db.set_value(
                    "Contact",
                    contact_name,
                    "company_name",
                    customer_name,
                    update_modified=False,
                )
                fixed += 1
            except Exception:
                frappe.log_error(
                    f"fix_stale_contact_company_names: Failed for Contact {contact_name}",
                    "fix_stale_contact_company_names",
                )
                errors += 1

    frappe.db.commit()
    return {
        "fixed": fixed,
        "errors": errors,
        "message": f"Updated company_name on {fixed} contact(s). Errors: {errors}.",
    }


@frappe.whitelist()
def get_users_basic_info(users):
    """
    Fetch minimal User info safely (image + name)
    Handles permission errors gracefully
    """
    try:
        if isinstance(users, str):
            try:
                users = json.loads(users)
            except (json.JSONDecodeError, ValueError):
                users = []

        if not users or not isinstance(users, (list, tuple)):
            return []

        # Attempt to fetch with ignore_permissions=True
        try:
            return frappe.get_all(
                "User",
                filters={"name": ["in", users]},
                fields=["name", "full_name", "user_image", "email"],
                ignore_permissions=True
            )
        except frappe.PermissionError:
            # If still denied, try with current user's permissions
            try:
                return frappe.get_all(
                    "User",
                    filters={"name": ["in", users]},
                    fields=["name", "full_name", "email"],
                    order_by="full_name"
                )
            except frappe.PermissionError:
                # Last resort: return minimal safe data
                frappe.log_error(f"Permission denied for users: {users}")
                return []
                
    except Exception as e:
        frappe.log_error(f"Error fetching user info: {str(e)}")
        return []

def _add_docshare_rw(doctype, name, user_email):
    if not doctype or not name or not user_email:
        return False

    try:
        frappe.share.add_docshare(
            doctype,
            name,
            user=user_email,
            read=1,
            write=1,
            notify=0,
            flags={"ignore_share_permission": True},
        )
        return True
    except Exception as e:
        frappe.log_error(
            title="Customer Share Update Error",
            message=f"Doctype: {doctype}\nName: {name}\nUser: {user_email}\nError: {str(e)}",
        )
        return False

def _share_customer_linked_docs(customer_id, user_email):
    shared_count = 0

    names_by_doctype = {
        "Customer": [customer_id],
        "Contact": frappe.db.sql(
            """
            SELECT DISTINCT parent
            FROM `tabDynamic Link`
            WHERE link_doctype = 'Customer'
              AND link_name = %s
              AND parenttype = 'Contact'
            """,
            (customer_id,),
            pluck="parent",
        )
        or [],
        "Address": frappe.db.sql(
            """
            SELECT DISTINCT parent
            FROM `tabDynamic Link`
            WHERE link_doctype = 'Customer'
              AND link_name = %s
              AND parenttype = 'Address'
            """,
            (customer_id,),
            pluck="parent",
        )
        or [],
        "Opportunity": frappe.get_all("Opportunity", filters={"party_name": customer_id}, pluck="name", ignore_permissions=True) or [],
        "Quotation": frappe.get_all("Quotation", filters={"party_name": customer_id}, pluck="name", ignore_permissions=True) or [],
        "Customer Order Form": frappe.get_all("Customer Order Form", filters={"customer": customer_id}, pluck="name", ignore_permissions=True) or [],
        "Sales Order": frappe.get_all("Sales Order", filters={"customer": customer_id}, pluck="name", ignore_permissions=True) or [],
        "Sales Invoice": frappe.get_all("Sales Invoice", filters={"customer": customer_id}, pluck="name", ignore_permissions=True) or [],
        "Renewal List": frappe.get_all("Renewal List", filters={"customer_name": customer_id}, pluck="name", ignore_permissions=True) or [],
        "Issue": frappe.get_all("Issue", filters={"customer": customer_id}, pluck="name", ignore_permissions=True) or [],
        "Call List": (
            (frappe.get_all(
                "Call List",
                filters={"name1": customer_id},
                pluck="name",
                ignore_permissions=True,
            ) or [])
            +
            (frappe.get_all(
                "Call List",
                filters={"related_to": "Customer", "name1": customer_id},
                pluck="name",
                ignore_permissions=True,
            ) or [])
        ),
        "ORC List": frappe.get_all("ORC List", filters={"customer_name": customer_id}, pluck="name", ignore_permissions=True) or [],
        #"Payment Entry": frappe.get_all("Payment Entry", filters={"party_type": "Customer", "party_name": customer_id}, pluck="name", ignore_permissions=True) or [],
    }

    for doctype, names in names_by_doctype.items():
        unique_names = {str(name).strip() for name in (names or []) if name}
        for name in unique_names:
            if _add_docshare_rw(doctype, name, user_email):
                shared_count += 1

    return shared_count

@frappe.whitelist()
def assign_account_manager_and_share(customer_id, user_email):
    customer_id = str(customer_id or "").strip()
    user_email = str(user_email or "").strip()

    if not customer_id:
        frappe.throw("Customer not specified")

    if not user_email:
        frappe.throw("User not specified")

    if not frappe.db.exists("Customer", customer_id):
        frappe.throw(f"Customer {customer_id} does not exist.")

    if not frappe.db.exists("User", user_email):
        frappe.throw(f"User {user_email} does not exist.")

    customer = frappe.get_doc("Customer", customer_id)
    customer.check_permission("write")

    employee = frappe.db.get_value(
        "Employee",
        {"user_id": user_email},
        ["name", "employee_name", "cell_number"],
        as_dict=True,
    )

    sales_person_value = ""
    team_name = ""
    mobile_no = ""

    if employee:
        sales_person_value = employee.employee_name or ""
        mobile_no = employee.cell_number or ""
        sales_person_row = frappe.db.get_value(
            "Sales Person",
            {"employee": employee.name},
            ["name", "parent_sales_person"],
            as_dict=True,
        )
        if sales_person_row and sales_person_row.get("name"):
            sales_person_value = sales_person_row.get("name")
        team_name = (sales_person_row or {}).get("parent_sales_person") or ""

    # Ensure Sales Team mobile is filled using Employee cell_number first,
    # then fallback to User mobile fields if needed.
    if not mobile_no:
        mobile_no = (
            frappe.db.get_value("User", user_email, "mobile_no")
            or frappe.db.get_value("User", user_email, "phone")
            or ""
        )

    customer.account_manager = user_email
    customer.team_name = team_name

    if sales_person_value:
        customer.sales_person = sales_person_value
        customer.set("sales_team", [])
        customer.append(
            "sales_team",
            {
                "sales_person": sales_person_value,
                "team_name": team_name,
                "mobile_no": mobile_no,
                "email_id": user_email,
                "allocated_percentage": 100,
            },
        )

    customer.flags.ignore_mandatory = True
    customer.save()

    shared_doc_count = _share_customer_linked_docs(customer_id, user_email)
    frappe.db.commit()

    return {
        "account_manager": customer.account_manager,
        "sales_person": customer.sales_person,
        "team_name": customer.team_name,
        "mobile_no": mobile_no,
        "shared_doc_count": shared_doc_count,
    }


@frappe.whitelist()
def can_change_account_manager(customer_id):
    customer_id = str(customer_id or "").strip()
    if not customer_id:
        return {"allowed": False, "reason": "missing_customer"}

    if not frappe.db.exists("Customer", customer_id):
        return {"allowed": False, "reason": "invalid_customer"}

    current_user = frappe.session.user
    account_manager = frappe.db.get_value("Customer", customer_id, "account_manager") or ""

    is_current_account_manager = current_user == account_manager
    has_share_permission = frappe.has_permission("Customer", "share", customer_id)

    return {
        "allowed": bool(is_current_account_manager and has_share_permission),
        "is_current_account_manager": bool(is_current_account_manager),
        "has_share_permission": bool(has_share_permission),
        "account_manager": account_manager,
        "current_user": current_user,
    }


@frappe.whitelist()
def apply_assignment_rule(doctype, name):
    """Apply assignment rule for a document manually."""
    doc = frappe.get_doc(doctype, name)

    # Try new assignment rule engine (safe across versions)
    try:
        from frappe.automation.doctype.assignment_rule.assignment_rule import apply as apply_rule
        apply_rule(doc)
        return {"status": "success"}
    except ImportError:
        frappe.throw("Assignment rule engine not found in this Frappe version")

    return {"status": "failed"}


@frappe.whitelist()
def get_customer_permissions():
    """
    Returns boolean dictionary indicating if the current user has 
    'write' and 'delete' permissions for 'Customer' doctype.
    """
    return {
        "write": frappe.has_permission("Customer", "write"),
        "delete": frappe.has_permission("Customer", "delete"),
        "export": frappe.has_permission("Customer", "export"),
        "print": frappe.has_permission("Customer", "print")
    }


@frappe.whitelist()
def get_sales_person_for_user(user_email):
    user_email = str(user_email or "").strip()
    if not user_email:
        return {}

    employee = frappe.db.get_value(
        "Employee",
        {"user_id": user_email},
        ["name", "employee_name", "cell_number"],
        as_dict=True,
    )
    sales_person = ""
    team_name = ""
    mobile_no = ""

    if employee:
        sales_person = employee.employee_name or ""
        mobile_no = employee.cell_number or ""
        sales_person_row = frappe.db.get_value(
            "Sales Person",
            {"employee": employee.name},
            ["name", "parent_sales_person"],
            as_dict=True,
        )
        if sales_person_row and sales_person_row.get("name"):
            sales_person = sales_person_row.get("name")
        team_name = (sales_person_row or {}).get("parent_sales_person") or ""
    
    if not mobile_no and employee:
        mobile_no = (
            frappe.db.get_value("User", user_email, "mobile_no")
            or frappe.db.get_value("User", user_email, "phone")
            or ""
        )

    return {
        "sales_person": sales_person,
        "team_name": team_name,
        "mobile_no": mobile_no
    }


@frappe.whitelist()
def save_contact(docname=None, customer_id=None, first_name=None, middle_name=None, last_name=None, email=None, phone=None, designation=None, department=None, status=None, gender=None, is_primary=0, emails=None, phones=None, custom_linked_in=None, date_of_birth=None, company_name=None, address=None):
    if not customer_id:
        frappe.throw("Customer is required.")

    if not first_name:
        frappe.throw("First Name is required.")

    if not designation:
        frappe.throw("Designation is required.")

    if not department:
        frappe.throw("Department is required.")

    if not gender:
        frappe.throw("Gender is required.")

    is_primary = int(is_primary)

    if docname:
        contact = frappe.get_doc("Contact", docname)
    else:
        contact = frappe.new_doc("Contact")
        contact.append("links", {
            "link_doctype": "Customer",
            "link_name": customer_id
        })

    contact.first_name = first_name
    contact.middle_name = middle_name
    contact.last_name = last_name
    contact.designation = designation
    contact.department = department
    contact.status = status or "Open"
    contact.gender = gender
    contact.is_primary_contact = is_primary
    contact.custom_linked_in = custom_linked_in
    contact.date_of_birth = date_of_birth or None
    contact.company_name = customer_id
    contact.address = address

    # Set email
    contact.email_ids = []
    if emails:
        import json
        email_list = json.loads(emails)
        for em in email_list:
            contact.append("email_ids", {
                "email_id": em.get("email_id"),
                "is_primary": em.get("is_primary", 0)
            })
    elif email:
        contact.append("email_ids", {
            "email_id": email,
            "is_primary": 1
        })

    # Set phone
    contact.phone_nos = []
    if phones:
        import json
        phone_list = json.loads(phones)
        for ph in phone_list:
            contact.append("phone_nos", {
                "phone": ph.get("phone"),
                "is_primary_phone": ph.get("is_primary_phone", 0),
                "is_primary_mobile_no": ph.get("is_primary_mobile_no", 0)
            })
    elif phone:
        contact.append("phone_nos", {
            "phone": phone,
            "is_primary_phone": 1,
            "is_primary_mobile_no": 1
        })

    contact.save(ignore_permissions=True)
    return contact.name


@frappe.whitelist()
def save_address(docname=None, customer_id=None, address_title=None, address_type=None, address_line1=None, address_line2=None, city=None, state=None, country=None, pincode=None, gstin=None, tax_category=None, gst_category=None, is_primary_billing=0, is_primary_shipping=0, disabled=0):
    if not customer_id:
        frappe.throw("Customer is required.")

    is_primary_billing = int(is_primary_billing)
    is_primary_shipping = int(is_primary_shipping)
    disabled = int(disabled)

    if docname:
        address = frappe.get_doc("Address", docname)
    else:
        address = frappe.new_doc("Address")
        address.append("links", {
            "link_doctype": "Customer",
            "link_name": customer_id
        })

    address.address_title = address_title
    address.address_type = address_type
    address.address_line1 = address_line1
    address.address_line2 = address_line2
    address.city = city
    address.state = state
    address.country = country
    address.pincode = pincode
    address.gstin = gstin
    address.tax_category = tax_category
    address.gst_category = gst_category
    address.is_primary_address = is_primary_billing
    address.is_shipping_address = is_primary_shipping
    address.disabled = disabled

    address.save(ignore_permissions=True)
    return address.name


@frappe.whitelist()
def get_contact_emails(customer=None):
    """
    Fetch:
    1. Contact emails linked to a customer (if provided)
    2. All active system user emails in the company
    """

    emails = set()

    # 🟢 1. Get Contact emails linked to Customer
    if customer:
        linked_contacts = frappe.db.sql("""
            SELECT c.email_id
            FROM `tabContact` c
            JOIN `tabDynamic Link` dl ON dl.parent = c.name
            WHERE dl.link_doctype = 'Customer'
              AND dl.link_name = %s
              AND c.email_id IS NOT NULL
        """, (customer,), as_dict=True)
        emails.update([c.email_id for c in linked_contacts if c.email_id])

    else:
        # If no customer passed, get all contacts with email
        all_contacts = frappe.get_all("Contact", fields=["email_id"], filters={"email_id": ["!=", ""]})
        emails.update([c.email_id for c in all_contacts if c.email_id])

    # 🟢 2. Get Active System Users (excluding Guest / Administrator)
    system_users = frappe.get_all(
        "User",
        filters={
            "enabled": 1,
            "name": ["not in", ["Administrator", "Guest"]],
            "user_type":"System User",
            "email": ["!=", ""]
        },
        fields=["email"]
    )
    emails.update([u.email for u in system_users if u.email])

    # Convert to sorted list
    return sorted(list(emails))

@frappe.whitelist()
def send_issue_email(recipients=None, cc=None, bcc=None, subject=None, content=None, customer=None, issue=None, attachments=None, send_me_a_copy=0):
    """Send email from Customer page ensuring file attachments are correctly linked to the Communication."""
    # Support both customer and issue parameters for backward compatibility
    if not customer and not issue:
        frappe.throw("Missing customer or issue parameter")
    if not subject or not content or not recipients:
        frappe.throw("Missing required fields")

    from frappe.core.doctype.communication.email import add_attachments

    # normalize attachments: accept list/dict/str; resolve file_url -> File name
    resolved_attachments = []
    try:
        import json
        if isinstance(attachments, str):
            try:
                attachments = json.loads(attachments)
            except Exception:
                # allow comma-separated urls
                if "," in attachments:
                    attachments = [a.strip() for a in attachments.split(",") if a.strip()]
                else:
                    attachments = [attachments]

        if attachments:
            if isinstance(attachments, dict):
                attachments = [attachments]

            if isinstance(attachments, list):
                for att in attachments:
                    file_url = None
                    if isinstance(att, dict):
                        file_url = att.get("file_url") or att.get("file_name") or att.get("name")
                    elif isinstance(att, str):
                        file_url = att

                    if not file_url:
                        continue

                    file_name = frappe.db.get_value("File", {"file_url": file_url}, "name")
                    if file_name:
                        resolved_attachments.append(file_name)
    except Exception:
        frappe.log_error(message=frappe.get_traceback(), title="send_issue_email attachment resolution failed")

    # If user wants a copy, add current user's email to recipients (avoid duplicates)
    try:
        if send_me_a_copy:
            current_user = frappe.session.user
            current_email = frappe.db.get_value("User", current_user, "email") or current_user

            def _to_list(value):
                if not value:
                    return []
                if isinstance(value, (list, tuple)):
                    return [v for v in value if v]
                return [v.strip() for v in str(value).split(",") if v.strip()]

            rec_list = _to_list(recipients)
            rec_set = {r.strip().lower() for r in rec_list if r}
            if current_email and current_email.strip().lower() not in rec_set:
                rec_list.append(current_email)

            recipients = ", ".join(rec_list)
    except Exception:
        frappe.log_error(message=frappe.get_traceback(), title="send_issue_email send_me_a_copy failed")

    comm = frappe.get_doc({
        "doctype": "Communication",
        "subject": subject,
        "content": content,
        "sender": frappe.session.user,
        "recipients": recipients,
        "cc": cc or None,
        "bcc": bcc or None,
        "communication_medium": "Email",
        "sent_or_received": "Sent",
        "reference_doctype": "Customer",
        "reference_name": customer,
        "has_attachment": 1 if resolved_attachments else 0,
        "communication_type": "Communication",
    })
    comm.insert(ignore_permissions=True)

    if resolved_attachments:
        add_attachments(comm.name, resolved_attachments)

    comm.send_email(send_me_a_copy=False)

    return {"message": "Email sent"}


@frappe.whitelist()
def get_customer_emails(customer):
    """Fetch communication logs for a customer, ignoring permissions to ensure they display."""
    return frappe.get_all(
        "Communication",
        fields=["name", "subject", "content", "sender", "recipients", "creation"],
        filters={
            "reference_doctype": "Customer",
            "reference_name": customer,
            "communication_medium": "Email",
            "communication_type": "Communication"
        },
        order_by="creation desc",
        limit=100
    )


def get_contact_linked_counts_internal(contact_name, contact_emails=None):
    if contact_emails is None:
        try:
            c_doc = frappe.get_doc("Contact", contact_name)
            contact_emails = [e.email_id for e in c_doc.email_ids if e.email_id]
        except Exception:
            contact_emails = []

    email_tuple = tuple(contact_emails) or ('',)
    has_emails = 1 if contact_emails else 0

    counts = {
        "opportunity": 0,
        "quotation": 0,
        "customer_order_form": 0,
        "sales_order": 0,
        "sales_invoice": 0,
        "renewal_list": 0,
        "issue": 0
    }

    # 1. Opportunity
    try:
        counts["opportunity"] = frappe.db.sql("""
            SELECT COUNT(DISTINCT o.name) FROM `tabOpportunity` o
            LEFT JOIN `tabRenewal Contacts` rc ON rc.parent = o.name AND rc.parenttype = 'Opportunity'
            WHERE o.contact_person = %(c)s
            OR rc.user_name = %(c)s
            OR (%(has_emails)s = 1 AND o.contact_email IN %(emails)s)
        """, {"c": contact_name, "emails": email_tuple, "has_emails": has_emails})[0][0] or 0
    except Exception:
        try:
            counts["opportunity"] = frappe.db.count("Opportunity", filters={"contact_person": contact_name})
        except Exception:
            counts["opportunity"] = 0

    # 2. Quotation
    try:
        counts["quotation"] = frappe.db.sql("""
            SELECT COUNT(DISTINCT q.name) FROM `tabQuotation` q
            LEFT JOIN `tabRenewal Contacts` rc ON rc.parent = q.name AND rc.parenttype = 'Quotation'
            WHERE q.contact_person = %(c)s
            OR rc.user_name = %(c)s
            OR (%(has_emails)s = 1 AND q.contact_email IN %(emails)s)
        """, {"c": contact_name, "emails": email_tuple, "has_emails": has_emails})[0][0] or 0
    except Exception:
        try:
            counts["quotation"] = frappe.db.count("Quotation", filters={"contact_person": contact_name})
        except Exception:
            counts["quotation"] = 0

    # 3. Customer Order Form
    try:
        counts["customer_order_form"] = frappe.db.sql("""
            SELECT COUNT(DISTINCT co.name) FROM `tabCustomer Order Form` co
            LEFT JOIN `tabRenewal Contacts` rc ON rc.parent = co.name AND rc.parenttype = 'Customer Order Form'
            WHERE co.contact_person = %(c)s
            OR rc.user_name = %(c)s
            OR (%(has_emails)s = 1 AND co.contact_email IN %(emails)s)
        """, {"c": contact_name, "emails": email_tuple, "has_emails": has_emails})[0][0] or 0
    except Exception:
        try:
            counts["customer_order_form"] = frappe.db.count("Customer Order Form", filters={"contact_person": contact_name})
        except Exception:
            counts["customer_order_form"] = 0

    # 4. Sales Order
    try:
        counts["sales_order"] = frappe.db.sql("""
            SELECT COUNT(DISTINCT so.name) FROM `tabSales Order` so
            LEFT JOIN `tabRenewal Contacts` rc ON rc.parent = so.name AND rc.parenttype = 'Sales Order'
            WHERE so.contact_person = %(c)s
            OR rc.user_name = %(c)s
            OR (%(has_emails)s = 1 AND (so.contact_email IN %(emails)s OR rc.email_id IN %(emails)s))
        """, {"c": contact_name, "emails": email_tuple, "has_emails": has_emails})[0][0] or 0
    except Exception:
        try:
            counts["sales_order"] = frappe.db.count("Sales Order", filters={"contact_person": contact_name})
        except Exception:
            counts["sales_order"] = 0

    # 5. Sales Invoice
    try:
        counts["sales_invoice"] = frappe.db.sql("""
            SELECT COUNT(DISTINCT si.name) FROM `tabSales Invoice` si
            LEFT JOIN `tabRenewal Contacts` rc ON rc.parent = si.name AND rc.parenttype = 'Sales Invoice'
            WHERE si.contact_person = %(c)s
            OR rc.user_name = %(c)s
            OR (%(has_emails)s = 1 AND (si.contact_email IN %(emails)s OR rc.email_id IN %(emails)s))
        """, {"c": contact_name, "emails": email_tuple, "has_emails": has_emails})[0][0] or 0
    except Exception:
        try:
            counts["sales_invoice"] = frappe.db.count("Sales Invoice", filters={"contact_person": contact_name})
        except Exception:
            counts["sales_invoice"] = 0

    # 6. Renewal List
    try:
        counts["renewal_list"] = frappe.db.sql("""
            SELECT COUNT(DISTINCT rl.name) FROM `tabRenewal List` rl
            LEFT JOIN `tabRenewal Contacts` rc ON rc.parent = rl.name AND rc.parenttype = 'Renewal List'
            WHERE rc.user_name = %(c)s
            OR (%(has_emails)s = 1 AND rc.email_id IN %(emails)s)
        """, {"c": contact_name, "emails": email_tuple, "has_emails": has_emails})[0][0] or 0
    except Exception:
        try:
            counts["renewal_list"] = frappe.db.count("Renewal List", filters={"customer_name": info.get("company_name")}) if info.get("company_name") else 0
        except Exception:
            counts["renewal_list"] = 0

    # 7. Issue
    try:
        counts["issue"] = frappe.db.sql("""
            SELECT COUNT(DISTINCT i.name) FROM `tabIssue` i
            LEFT JOIN `tabIssue Contact List` ic ON ic.parent = i.name AND ic.parenttype = 'Issue'
            WHERE i.contact = %(c)s
            OR ic.user_name = %(c)s
            OR (%(has_emails)s = 1 AND (i.raised_by IN %(emails)s OR i.contact_email IN %(emails)s OR ic.email_id IN %(emails)s))
        """, {"c": contact_name, "emails": email_tuple, "has_emails": has_emails})[0][0] or 0
    except Exception:
        try:
            counts["issue"] = frappe.db.count("Issue", filters={"raised_by": ["in", contact_emails]}) if contact_emails else 0
        except Exception:
            counts["issue"] = 0

    return counts


@frappe.whitelist()
def get_contact_person_linked_data(contact_name):
    if not frappe.has_permission("Contact", "read", contact_name):
        frappe.throw("You do not have permission to access this Contact.", frappe.PermissionError)

    if not frappe.db.exists("Contact", contact_name):
        frappe.throw(f"Contact {contact_name} does not exist.")

    contact_doc = frappe.get_doc("Contact", contact_name)
    contact_emails = [e.email_id for e in contact_doc.email_ids if e.email_id]

    phones = [{"phone": p.phone, "is_primary_phone": p.is_primary_phone, "is_primary_mobile_no": p.is_primary_mobile_no} for p in contact_doc.phone_nos]
    emails = [{"email_id": e.email_id, "is_primary": e.is_primary} for e in contact_doc.email_ids]

    address_display = ""
    if contact_doc.address:
        try:
            addr = frappe.get_doc("Address", contact_doc.address)
            parts = [addr.address_title, addr.address_line1, addr.address_line2, addr.city, addr.state, addr.pincode, addr.country]
            address_display = ", ".join([p for p in parts if p])
        except Exception:
            address_display = contact_doc.address or ""

    info = {
        "name": contact_doc.name,
        "full_name": contact_doc.full_name,
        "first_name": contact_doc.first_name,
        "last_name": contact_doc.last_name,
        "salutation": contact_doc.salutation,
        "designation": contact_doc.designation,
        "department": contact_doc.department,
        "company_name": contact_doc.company_name,
        "status": contact_doc.status,
        "gender": contact_doc.gender,
        "custom_linked_in": contact_doc.custom_linked_in,
        "date_of_birth": contact_doc.date_of_birth,
        "is_primary_contact": contact_doc.is_primary_contact,
        "is_billing_contact": contact_doc.is_billing_contact,
        "phones": phones,
        "emails": emails,
        "address_display": address_display
    }

    counts = get_contact_linked_counts_internal(contact_name, contact_emails)

    email_tuple = tuple(contact_emails) or ('',)
    has_emails = 1 if contact_emails else 0

    linked_records = {
        "opportunity": [],
        "quotation": [],
        "customer_order_form": [],
        "sales_order": [],
        "sales_invoice": [],
        "renewal_list": [],
        "issue": []
    }

    # 1. Opportunity
    try:
        opps = frappe.db.sql("""
            SELECT DISTINCT
                o.name, o.status, COALESCE(o.opportunity_amount, 0) as amount,
                o.transaction_date as date, o.customer_name as title
            FROM `tabOpportunity` o
            LEFT JOIN `tabRenewal Contacts` rc ON rc.parent = o.name AND rc.parenttype = 'Opportunity'
            WHERE o.contact_person = %(c)s
            OR rc.user_name = %(c)s
            OR (%(has_emails)s = 1 AND o.contact_email IN %(emails)s)
            ORDER BY o.creation DESC LIMIT 100
        """, {"c": contact_name, "emails": email_tuple, "has_emails": has_emails}, as_dict=True) or []
        linked_records["opportunity"] = opps
    except Exception:
        pass

    # 2. Quotation
    try:
        quos = frappe.db.sql("""
            SELECT DISTINCT
                q.name, q.status, COALESCE(q.grand_total, 0) as amount,
                q.transaction_date as date, q.customer_name as title
            FROM `tabQuotation` q
            LEFT JOIN `tabRenewal Contacts` rc ON rc.parent = q.name AND rc.parenttype = 'Quotation'
            WHERE q.contact_person = %(c)s
            OR rc.user_name = %(c)s
            OR (%(has_emails)s = 1 AND q.contact_email IN %(emails)s)
            ORDER BY q.creation DESC LIMIT 100
        """, {"c": contact_name, "emails": email_tuple, "has_emails": has_emails}, as_dict=True) or []
        linked_records["quotation"] = quos
    except Exception:
        pass

    # 3. Customer Order Form
    try:
        cofs = frappe.db.sql("""
            SELECT DISTINCT
                c.name, COALESCE(c.workflow_state, c.status, 'Open') as status,
                COALESCE(c.total, c.grand_total, 0) as amount,
                c.creation as date, c.customer_name as title
            FROM `tabCustomer Order Form` c
            LEFT JOIN `tabRenewal Contacts` rc ON rc.parent = c.name AND rc.parenttype = 'Customer Order Form'
            WHERE c.contact_person = %(c)s
            OR rc.user_name = %(c)s
            OR (%(has_emails)s = 1 AND c.contact_email IN %(emails)s)
            ORDER BY c.creation DESC LIMIT 100
        """, {"c": contact_name, "emails": email_tuple, "has_emails": has_emails}, as_dict=True) or []
        linked_records["customer_order_form"] = cofs
    except Exception:
        pass

    # 4. Sales Order
    try:
        sos = frappe.db.sql("""
            SELECT DISTINCT
                so.name, so.status, COALESCE(so.grand_total, 0) as amount,
                so.transaction_date as date, so.customer_name as title
            FROM `tabSales Order` so
            LEFT JOIN `tabRenewal Contacts` rc ON rc.parent = so.name AND rc.parenttype = 'Sales Order'
            WHERE so.contact_person = %(c)s
            OR rc.user_name = %(c)s
            OR (%(has_emails)s = 1 AND (so.contact_email IN %(emails)s OR rc.email_id IN %(emails)s))
            ORDER BY so.creation DESC LIMIT 100
        """, {"c": contact_name, "emails": email_tuple, "has_emails": has_emails}, as_dict=True) or []
        linked_records["sales_order"] = sos
    except Exception:
        pass

    # 5. Sales Invoice
    try:
        sis = frappe.db.sql("""
            SELECT DISTINCT
                si.name, si.status, COALESCE(si.grand_total, 0) as amount,
                si.posting_date as date, si.customer_name as title
            FROM `tabSales Invoice` si
            LEFT JOIN `tabRenewal Contacts` rc ON rc.parent = si.name AND rc.parenttype = 'Sales Invoice'
            WHERE si.contact_person = %(c)s
            OR rc.user_name = %(c)s
            OR (%(has_emails)s = 1 AND (si.contact_email IN %(emails)s OR rc.email_id IN %(emails)s))
            ORDER BY si.creation DESC LIMIT 100
        """, {"c": contact_name, "emails": email_tuple, "has_emails": has_emails}, as_dict=True) or []
        linked_records["sales_invoice"] = sis
    except Exception:
        pass

    # 6. Renewal List
    try:
        rls = frappe.db.sql("""
            SELECT DISTINCT
                rl.name, rl.status, rl.product_name as title,
                rl.start_date as date, rl.end_date
            FROM `tabRenewal List` rl
            LEFT JOIN `tabRenewal Contacts` rc ON rc.parent = rl.name AND rc.parenttype = 'Renewal List'
            WHERE rc.user_name = %(c)s
            OR (%(has_emails)s = 1 AND rc.email_id IN %(emails)s)
            ORDER BY rl.creation DESC LIMIT 100
        """, {"c": contact_name, "emails": email_tuple, "has_emails": has_emails}, as_dict=True) or []
        linked_records["renewal_list"] = rls
    except Exception:
        pass

    # 7. Issue
    try:
        issues = frappe.db.sql("""
            SELECT DISTINCT
                i.name, i.status, i.subject as title,
                i.opening_date as date, i.priority
            FROM `tabIssue` i
            LEFT JOIN `tabIssue Contact List` ic ON ic.parent = i.name AND ic.parenttype = 'Issue'
            WHERE i.contact = %(c)s
            OR ic.user_name = %(c)s
            OR (%(has_emails)s = 1 AND (i.raised_by IN %(emails)s OR i.contact_email IN %(emails)s OR ic.email_id IN %(emails)s))
            ORDER BY i.creation DESC LIMIT 100
        """, {"c": contact_name, "emails": email_tuple, "has_emails": has_emails}, as_dict=True) or []
        linked_records["issue"] = issues
    except Exception:
        pass

    return {
        "info": info,
        "counts": counts,
        "linked_records": linked_records
    }


@frappe.whitelist(allow_guest=True)
def upload_customer_logo(customer_name=None, file_url=None):
    if not customer_name:
        customer_name = frappe.form_dict.get("customer_name") or frappe.request.form.get("customer_name")

    if not customer_name:
        return {"status": "error", "message": "Customer name is required."}

    if not file_url:
        file_url = frappe.form_dict.get("file_url")

    if not file_url and "file" in frappe.request.files:
        file_obj = frappe.request.files["file"]
        file_content = file_obj.read()
        file_name = file_obj.filename
        try:
            from frappe.utils.file_manager import save_file
            saved_file = save_file(
                file_name=file_name,
                content=file_content,
                dt="Customer",
                dn=customer_name,
                is_private=0
            )
            file_url = saved_file.file_url
        except Exception:
            try:
                doc = frappe.get_doc({
                    "doctype": "File",
                    "file_name": file_name,
                    "attached_to_doctype": "Customer",
                    "attached_to_name": customer_name,
                    "is_private": 0,
                    "content": file_content
                })
                doc.flags.ignore_permissions = True
                doc.insert(ignore_permissions=True)
                file_url = doc.file_url
            except Exception as e:
                return {"status": "error", "message": f"Failed to save file: {str(e)}"}

    if not file_url:
        return {"status": "error", "message": "No file uploaded."}

    try:
        customer_meta = frappe.get_meta("Customer")
        update_dict = {}
        if customer_meta.has_field("image"):
            update_dict["image"] = file_url
        if customer_meta.has_field("customer_logo"):
            update_dict["customer_logo"] = file_url

        if update_dict:
            frappe.db.set_value("Customer", customer_name, update_dict)

        frappe.db.commit()
        return {"status": "success", "file_url": file_url}
    except Exception as e:
        return {"status": "error", "message": str(e)}





