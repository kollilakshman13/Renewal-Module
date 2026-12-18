import json

import frappe
from frappe.utils import cint, cstr


@frappe.whitelist()
def get_filters():
    owners = frappe.get_all(
        "User",
        filters={"enabled": 1},
        fields=["name as value", "full_name as label", "user_image"],
    )
    return {"owners": owners}


@frappe.whitelist()
def get_customer_options(search_text="", limit=20):
    """Return supplier names for the party autocomplete used by the page."""
    try:
        limit = int(limit or 20)
    except Exception:
        limit = 20
    limit = max(1, min(limit, 50))

    txt = (search_text or "").strip()
    where = ["ifnull(supplier, '') != ''"]
    values = {"limit": limit}

    if txt:
        where.append("(supplier like %(txt)s or ifnull(supplier_name, '') like %(txt)s)")
        values["txt"] = f"%{txt}%"

    rows = frappe.db.sql(
        f"""
        select distinct
            ifnull(supplier_name, supplier) as party_name
        from `tabSupplier Quotation`
        where {' and '.join(where)}
        order by party_name asc
        limit %(limit)s
        """,
        values,
        as_dict=True,
    )

    return [r.get("party_name") for r in rows if r.get("party_name")]


@frappe.whitelist()
def get_users_basic_info(users):
    users = frappe.parse_json(users) if isinstance(users, str) else users
    if not users:
        return []
    return frappe.get_all(
        "User",
        filters={"name": ["in", users]},
        fields=["name", "full_name", "user_image"],
    )


@frappe.whitelist()
def get_sales_person_details(sales_person=None, employee=None):
    # Reuse existing implementation used by quotation page.
    from renewal_module.custom_module.page.quotation_list.quotation_list import get_sales_person_details as _impl

    return _impl(sales_person=sales_person, employee=employee)


@frappe.whitelist()
def get_quotation_analytics(quotation=None):
    if not quotation:
        return {
            "brandwise": {"total": 0, "rows": []},
            "stage_amounts": [],
            "sales_profit": {"sales": 0, "supplier": 0, "commission": 0, "profit": 0},
        }

    try:
        doc = frappe.get_doc("Supplier Quotation", quotation)
        items = doc.get("items") or []

        def as_float(value):
            try:
                if value is None:
                    return 0.0
                if isinstance(value, str):
                    cleaned = value.replace(",", "").strip()
                    cleaned = "".join(ch for ch in cleaned if ch.isdigit() or ch in ".-")
                    if not cleaned:
                        return 0.0
                    return float(cleaned)
                return float(value)
            except Exception:
                return 0.0

        brand_totals = {}
        grand_total = 0.0
        for item in items:
            brand = (item.get("brand") or "Others").strip() or "Others"
            qty = as_float(item.get("qty"))
            rate = as_float(item.get("rate"))
            amount = as_float(item.get("amount")) or (qty * rate)
            if amount <= 0:
                continue
            brand_totals[brand] = as_float(brand_totals.get(brand)) + amount
            grand_total += amount

        brand_rows = []
        for brand, amount in sorted(brand_totals.items(), key=lambda entry: entry[1], reverse=True)[:3]:
            pct = (amount / grand_total * 100.0) if grand_total > 0 else 0.0
            brand_rows.append({"brand": brand, "amount": amount, "percentage": pct})

        total_amount = as_float(doc.get("grand_total") or doc.get("total") or 0)

        return {
            "brandwise": {"total": grand_total, "rows": brand_rows},
            "stage_amounts": [],
            "sales_profit": {"sales": total_amount, "supplier": 0, "commission": 0, "profit": 0},
        }
    except Exception:
        return {
            "brandwise": {"total": 0, "rows": []},
            "stage_amounts": [],
            "sales_profit": {"sales": 0, "supplier": 0, "commission": 0, "profit": 0},
        }


@frappe.whitelist()
def make_quotation_from_quotation(source_name, target_doc=None):
    return {}


@frappe.whitelist()
def make_supplier_quotation_from_opportunity(opportunity_name, items_payload=None):
    """
    Create Supplier Quotation from Opportunity with taxes and all details filled.
    """
    from erpnext.controllers.accounts_controller import get_default_taxes_and_charges, get_taxes_and_charges
    from frappe.utils import cstr, get_link_to_form
    
    try:
        # Parse payload
        if isinstance(items_payload, str):
            items_payload = frappe.parse_json(items_payload)
        else:
            items_payload = items_payload or {}
        
        # Get Opportunity document
        opportunity = frappe.get_doc("Opportunity", opportunity_name)
        
        # Create new Supplier Quotation
        supplier_quotation = frappe.new_doc("Supplier Quotation")
        
        # Map supplier from payload (comes from first item's supplier)
        supplier_name = cstr(items_payload.get("supplier") or "").strip()
        supplier_quotation.supplier = supplier_name
        supplier_quotation.supplier_name = supplier_name
        supplier_quotation.opportunity = opportunity_name
        
        # Set transaction dates
        supplier_quotation.transaction_date = items_payload.get("transaction_date") or frappe.utils.nowdate()
        supplier_quotation.valid_till = items_payload.get("valid_till") or frappe.utils.add_days(frappe.utils.nowdate(), 7)
        
        # Map company and user info
        supplier_quotation.company = cstr(items_payload.get("company") or frappe.defaults.get_defaults().get("company") or "").strip()
        supplier_quotation.owner = cstr(items_payload.get("owner") or frappe.session.user).strip()
        
        # Map contact
        if items_payload.get("contact_person"):
            supplier_quotation.contact_person = cstr(items_payload.get("contact_person")).strip()
        
        # Map sales team if provided
        if isinstance(items_payload.get("sales_team"), list):
            for team_member in items_payload.get("sales_team"):
                if isinstance(team_member, dict):
                    supplier_quotation.append("sales_team", {
                        "sales_person": team_member.get("sales_person"),
                        "allocated_percentage": team_member.get("allocated_percentage", 0),
                        "commission_rate": team_member.get("commission_rate", 0),
                    })
        
        # Add items
        selected_row_names = set(items_payload.get("selected_row_names", []))
        items_list = items_payload.get("items", [])
        
        for item_data in items_list:
            if selected_row_names and str(item_data.get("name") or "").strip() not in selected_row_names:
                continue
            
            # Create new item row
            new_item = {
                "item_code": item_data.get("item_code", ""),
                "item_name": item_data.get("item_name", ""),
                "description": item_data.get("description", ""),
                "qty": item_data.get("qty", 1),
                "uom": item_data.get("uom") or item_data.get("stock_uom") or "Nos",
                "rate": item_data.get("rate", 0),
                "amount": item_data.get("amount", 0),
                "supplier": item_data.get("supplier", ""),
            }
            
            # Map custom fields from original item
            for key in item_data:
                if key.startswith("custom_") and key not in new_item:
                    new_item[key] = item_data.get(key)
            
            supplier_quotation.append("items", new_item)
        
        # Get and set taxes from default template
        try:
            taxes_template = get_default_taxes_and_charges(
                "Purchase Taxes and Charges Template",
                company=supplier_quotation.company
            ) or {}
            
            if isinstance(taxes_template, dict) and taxes_template.get("taxes"):
                supplier_quotation.update(taxes_template)
            else:
                # Fallback: try to get any available template
                fallback_template = frappe.db.get_value(
                    "Purchase Taxes and Charges Template",
                    {"company": supplier_quotation.company, "disabled": 0},
                    "name",
                    order_by="is_default desc, modified desc",
                )
                if fallback_template:
                    fallback_taxes = get_taxes_and_charges(
                        "Purchase Taxes and Charges Template",
                        fallback_template
                    )
                    if fallback_taxes:
                        supplier_quotation.taxes_and_charges = fallback_template
                        supplier_quotation.set("taxes", [])
                        for tax_row in fallback_taxes:
                            supplier_quotation.append("taxes", tax_row)
        except Exception as tax_error:
            frappe.log_error(f"Error setting taxes: {str(tax_error)}", "make_supplier_quotation_from_opportunity")
        
        # Run totals calculation directly. Avoid set_missing_values(), which can fail
        # on heavily customized doctypes when expected docfields are absent.
        try:
            supplier_quotation.run_method("calculate_taxes_and_totals")
        except Exception as calc_error:
            frappe.log_error(f"Error calculating totals: {str(calc_error)}", "make_supplier_quotation_from_opportunity")
        
        # Save the document
        supplier_quotation.insert()
        
        return {
            "success": True,
            "supplier_quotation_name": supplier_quotation.name,
            "message": f"Supplier Quotation {get_link_to_form('Supplier Quotation', supplier_quotation.name)} created successfully"
        }
    
    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "make_supplier_quotation_from_opportunity")
        return {
            "success": False,
            "message": f"Error creating Supplier Quotation: {str(e)}"
        }


@frappe.whitelist()
@frappe.validate_and_sanitize_search_inputs
def search_items_for_link(doctype, txt, searchfield, start, page_len, filters=None):
    from renewal_module.custom_module.page.quotation_list.quotation_list import search_items_for_link as _impl

    return _impl(doctype, txt, searchfield, start, page_len, filters)


@frappe.whitelist()
def get_list_data(start=0, page_length=20, status="", probability="", owners=None, filters="[]"):
    parent_doctype = "Supplier Quotation"

    try:
        start = int(start or 0)
    except Exception:
        start = 0
    try:
        page_length = int(page_length or 20)
    except Exception:
        page_length = 20

    start = max(0, start)
    page_length = max(1, min(page_length, 200))

    conditions = ["docstatus != 2"]
    values = {"start": start, "page_length": page_length}

    if status:
        conditions.append("`status` = %(status)s")
        values["status"] = status

    if owners:
        owner_list = owners
        if isinstance(owner_list, str):
            try:
                parsed = json.loads(owner_list)
                owner_list = parsed if isinstance(parsed, (list, tuple)) else [owner_list]
            except Exception:
                owner_list = [x.strip() for x in owner_list.split(",") if x.strip()]

        if isinstance(owner_list, (list, tuple)):
            owner_list = [o for o in owner_list if o]

        if owner_list:
            owner_placeholders = []
            assign_clauses = []
            for i, owner in enumerate(owner_list):
                own_key = f"own_{i}"
                ass_key = f"ass_{i}"
                values[own_key] = owner
                values[ass_key] = f'%"{owner}"%'
                owner_placeholders.append(f"%({own_key})s")
                assign_clauses.append(f"`_assign` like %({ass_key})s")

            owner_in_clause = f"`owner` in ({', '.join(owner_placeholders)})"
            conditions.append(f"({owner_in_clause} or {' or '.join(assign_clauses)})")

    filter_rows = []
    if filters:
        try:
            filter_rows = json.loads(filters) if isinstance(filters, str) else (filters or [])
        except Exception:
            filter_rows = []

    # Optional: import helpers for timespan; reuse what tickets page uses
    try:
        from renewal_module.renewal_module.report.sales_based_on_timespan.test_timespan import (
            add_to_date, get_timespan_date_range
        )
    except Exception:
        add_to_date = None
        get_timespan_date_range = None

    meta = frappe.get_meta(parent_doctype)
    core_fields = {
        "name",
        "owner",
        "creation",
        "modified",
        "docstatus",
        "idx",
        "_assign",
        "_comments",
        "_liked_by",
        "_seen",
        "_user_tags",
    }

    def add_condition(fieldname, operator, value):
        fieldname = cstr(fieldname).strip()
        if not fieldname:
            return
        if "." in fieldname:
            fieldname = fieldname.split(".")[-1]
        if fieldname not in core_fields and not meta.has_field(fieldname):
            return

        op = cstr(operator or "=").strip().lower()
        key = f"f_{fieldname}_{len(values)}"

        if op in ("=", "=="):
            conditions.append(f"`{fieldname}` = %({key})s")
            values[key] = value
        elif op in ("!=", "<>", "not equals"):
            conditions.append(f"`{fieldname}` != %({key})s")
            values[key] = value
        elif op in ("like", "contains"):
            conditions.append(f"`{fieldname}` like %({key})s")
            values[key] = f"%{value}%"
        elif op in ("not like", "does not contain"):
            conditions.append(f"`{fieldname}` not like %({key})s")
            values[key] = f"%{value}%"
        elif op in (">", "<", ">=", "<="):
            conditions.append(f"`{fieldname}` {op} %({key})s")
            values[key] = value
        elif op == "in":
            seq = value
            if isinstance(seq, str):
                try:
                    parsed = json.loads(seq)
                    seq = parsed if isinstance(parsed, (list, tuple)) else [seq]
                except Exception:
                    seq = [v.strip() for v in seq.split(",") if v.strip()]
            if isinstance(seq, (list, tuple)) and seq:
                placeholders = []
                for i, val in enumerate(seq):
                    seq_key = f"{key}_{i}"
                    placeholders.append(f"%({seq_key})s")
                    values[seq_key] = val
                conditions.append(f"`{fieldname}` in ({', '.join(placeholders)})")
        elif op in ("not in", "nin"):
            seq = value
            if isinstance(seq, str):
                try:
                    parsed = json.loads(seq)
                    if isinstance(parsed, (list, tuple)):
                        seq = parsed
                    else:
                        seq = [seq]
                except Exception:
                    seq = [v.strip() for v in seq.split(",") if v.strip()]
            if isinstance(seq, (list, tuple)) and seq:
                ph = []
                for i, v in enumerate(seq):
                    kk = f"{key}_{i}"
                    ph.append(f"%({kk})s")
                    values[kk] = v
                conditions.append(f"`{fieldname}` not in ({', '.join(ph)})")
        elif op == "between":
            rng = value
            if isinstance(rng, str) and "," in rng:
                rng = [v.strip() for v in rng.split(",")]
            if isinstance(rng, (list, tuple)) and len(rng) == 2:
                k1, k2 = f"{key}_start", f"{key}_end"
                conditions.append(f"`{fieldname}` between %({k1})s and %({k2})s")
                values[k1] = rng[0]
                values[k2] = rng[1]
        elif op == "timespan" and get_timespan_date_range:
            start_date, end_date = get_timespan_date_range(value) or (None, None)
            if start_date and end_date:
                k1, k2 = f"{key}_start", f"{key}_end"
                conditions.append(f"`{fieldname}` between %({k1})s and %({k2})s")
                values[k1] = f"{start_date} 00:00:00"
                values[k2] = f"{end_date} 23:59:59"
        elif op == "is":
            val_lower = cstr(value).strip().lower()
            if val_lower in ("set", "not null"):
                conditions.append(f"`{fieldname}` is not null and `{fieldname}` != ''")
            elif val_lower in ("not set", "null"):
                conditions.append(f"(`{fieldname}` is null or `{fieldname}` = '')")

    if isinstance(filter_rows, list):
        for row in filter_rows:
            if not row:
                continue
            if isinstance(row, dict):
                add_condition(row.get("field") or row.get("fieldname"), row.get("operator") or row.get("op") or "=", row.get("value"))
                continue
            if isinstance(row, (list, tuple)):
                if len(row) >= 4:
                    add_condition(row[1], row[2], row[3])
                elif len(row) == 3:
                    add_condition(row[0], row[1], row[2])

    where_sql = " and ".join(conditions) if conditions else "1=1"

    rows = frappe.db.sql(
        f"""
        select
            name,
            supplier,
            supplier_name,
            status,
            grand_total,
            transaction_date,
            valid_till,
            owner,
            creation,
            modified,
            _assign,
            docstatus,
            currency
        from `tab{parent_doctype}`
        where {where_sql}
        order by modified desc
        limit %(start)s, %(page_length)s
        """,
        values,
        as_dict=True,
    )

    total = frappe.db.sql(
        f"""
        select count(*) as total
        from `tab{parent_doctype}`
        where {where_sql}
        """,
        values,
        as_dict=True,
    )[0]["total"]

    for row in rows:
        row["party_name"] = row.get("supplier_name") or row.get("supplier") or ""

    return {"data": rows, "total": total}


@frappe.whitelist()
def get_enabled_users():
    """
    Get list of enabled users with their details.
    This method bypasses direct User doctype access by using the database query.
    Returns users who are enabled and have valid email addresses.
    """
    try:
        # Query the database directly to get users, bypassing permission checks
        users = frappe.db.get_list(
            "User",
            filters={"enabled": 1},
            fields=["name", "email", "full_name"],
            order_by="full_name asc",
            ignore_permissions=True
        )
        
        # Format the response
        return [
            {
                "name": u.get("full_name") or u.get("name"),
                "email": u.get("email") or u.get("name"),
                "user_id": u.get("name")
            }
            for u in users
        ]
    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "get_enabled_users error")
        return []