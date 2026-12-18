import frappe
from frappe.utils import getdate
from renewal_module.renewal_module.report.sales_based_on_timespan.test_timespan import get_timespan_date_range


def _parse_multi(val):
    if not val:
        return []
    if isinstance(val, (list, tuple)):
        return [str(v).strip() for v in val if str(v).strip()]
    delims = "|||" if "|||" in val else ","
    return [str(v).strip() for v in str(val).split(delims) if str(v).strip()]


@frappe.whitelist()
def get_renewal_report(
    customer=None,
    brand=None,
    item_group=None,
    timespan=None,
    from_date=None,
    to_date=None,
    page=1,
    page_length=50,
):
    page = int(page or 1)
    page_length = int(page_length or 50)

    conditions = ["1=1"]
    values = {}

    cust_list = _parse_multi(customer)
    if cust_list:
        if len(cust_list) == 1:
            conditions.append("rl.customer_name = %(customer)s")
            values["customer"] = cust_list[0]
        else:
            placeholders = ", ".join(f"%(cust_{i})s" for i in range(len(cust_list)))
            conditions.append(f"rl.customer_name IN ({placeholders})")
            for i, c in enumerate(cust_list):
                values[f"cust_{i}"] = c

    brand_list = _parse_multi(brand)
    if brand_list:
        if len(brand_list) == 1:
            conditions.append("TRIM(COALESCE(ri.item_brand, ri.brand)) = %(brand)s")
            values["brand"] = brand_list[0]
        else:
            placeholders = ", ".join(f"%(brand_{i})s" for i in range(len(brand_list)))
            conditions.append(f"TRIM(COALESCE(ri.item_brand, ri.brand)) IN ({placeholders})")
            for i, b in enumerate(brand_list):
                values[f"brand_{i}"] = b

    ig_list = _parse_multi(item_group)
    if ig_list:
        if len(ig_list) == 1:
            conditions.append("TRIM(ri.item_group) = %(item_group)s")
            values["item_group"] = ig_list[0]
        else:
            placeholders = ", ".join(f"%(ig_{i})s" for i in range(len(ig_list)))
            conditions.append(f"TRIM(ri.item_group) IN ({placeholders})")
            for i, g in enumerate(ig_list):
                values[f"ig_{i}"] = g

    # Handle Timespan filter taking reference from opp_insights / test_timespan
    if timespan and str(timespan).strip().lower() not in ("custom", "custom range"):
        date_range = get_timespan_date_range(str(timespan).strip().lower())
        if date_range:
            from_date, to_date = str(date_range[0]), str(date_range[1])

    if from_date:
        conditions.append("rl.end_date >= %(from_date)s")
        values["from_date"] = from_date
    if to_date:
        conditions.append("rl.end_date <= %(to_date)s")
        values["to_date"] = to_date

    where = " AND ".join(conditions)
    joins = """
        FROM `tabRenewal List` rl
        LEFT JOIN `tabRenewal Item` ri
            ON ri.parent = rl.name AND ri.parenttype = 'Renewal List'
    """

    total = frappe.db.sql(f"SELECT COUNT(*) {joins} WHERE {where}", values)[0][0]

    values.update({"limit": page_length, "offset": (page - 1) * page_length})
    rows = frappe.db.sql(f"""
        SELECT
            rl.customer_name,
            rl.name AS id,
            ri.item_code AS product,
            TRIM(ri.item_group) AS item_group,
            ri.qty,
            rl.start_date,
            rl.end_date,
            rl.renewal_owner AS sales_person,
            TRIM(COALESCE(ri.item_brand, ri.brand)) AS brand
        {joins}
        WHERE {where}
        ORDER BY rl.creation DESC, rl.name ASC, ri.idx ASC
        LIMIT %(limit)s OFFSET %(offset)s
    """, values, as_dict=True)

    return {"rows": rows, "total": total, "page": page, "page_length": page_length}


@frappe.whitelist()
def get_customers(txt="", limit=20):
    filters = {}
    if txt:
        filters["customer_name"] = ["like", f"%{txt}%"]
    return frappe.get_all(
        "Customer",
        filters=filters,
        fields=["name as value", "customer_name as label", "territory", "industry"],
        order_by="customer_name",
        limit_page_length=int(limit or 20),
    )


@frappe.whitelist()
def get_brands():
    from renewal_module.custom_module.page.review_dashboard_1.review_dashboard_1 import get_brands as _get_brands
    return _get_brands()


@frappe.whitelist()
def get_item_groups():
    return frappe.get_all(
        "Item Group",
        fields=["name as value", "name as label"],
        order_by="name",
    )