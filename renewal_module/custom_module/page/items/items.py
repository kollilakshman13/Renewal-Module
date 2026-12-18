import frappe
from frappe import _
import json

FIELD_MAPPING = {
    "name": "item_name",
    "code": "item_code",
    "group": "item_group",
    "brand": "brand",
    "uom": "stock_uom",
    "sales_uom": "sales_uom",
    "purchase_uom": "purchase_uom",
    "rate": "standard_rate",
    "buying_rate": "valuation_rate",
    "stock": "is_stock_item",
    "hasVariants": "has_variants",
    "renewalOption": "renewal_option",
    "tenure": "tenure",
    "years": "years",
    "months": "months",
    "description": "description",
    "valuation_method": "valuation_method",
    "warranty_period": "warranty_period",
    "safety_stock": "safety_stock",
    "tax_rate": "tax_rate",
    "gst_hsn_code": "gst_hsn_code"
}

@frappe.whitelist()
def get_items_list(filters=None, start=0, page_length=10, search_text=None, group_filters=None, brand_filters=None, uom=None, disabled=None, status_chip=None):
    """
    Fetch paginated and filtered items list matching standard Item doctype schema.
    """
    start = int(start or 0)
    page_length = int(page_length or 10)

    query_filters = {}

    if isinstance(filters, str):
        try:
            query_filters = json.loads(filters)
        except Exception:
            query_filters = {}
    elif isinstance(filters, dict):
        query_filters = filters.copy()

    if search_text:
        query_filters["item_code"] = ["like", f"%{search_text.strip()}%"]

    if group_filters:
        if isinstance(group_filters, str):
            try:
                group_filters = json.loads(group_filters)
            except Exception:
                group_filters = [group_filters]
        if isinstance(group_filters, list) and group_filters:
            query_filters["item_group"] = ["in", group_filters]

    if brand_filters:
        if isinstance(brand_filters, str):
            try:
                brand_filters = json.loads(brand_filters)
            except Exception:
                brand_filters = [brand_filters]
        if isinstance(brand_filters, list) and brand_filters:
            query_filters["brand"] = ["in", brand_filters]

    if uom:
        query_filters["stock_uom"] = uom

    if disabled is not None and disabled != "":
        query_filters["disabled"] = int(disabled)

    if status_chip == "Active":
        query_filters["disabled"] = 0
    elif status_chip == "Disabled":
        query_filters["disabled"] = 1

    total = frappe.db.count("Item", filters=query_filters)

    fields = [
        "name",
        "item_code",
        "item_name",
        "item_group",
        "brand",
        "stock_uom",
        "sales_uom",
        "purchase_uom",
        "standard_rate",
        "valuation_rate",
        "last_purchase_rate",
        "disabled",
        "is_stock_item",
        "is_sales_item",
        "is_purchase_item",
        "has_variants",
        "description",
        "renewal_option",
        "tenure",
        "years",
        "months",
        "valuation_method",
        "warranty_period",
        "safety_stock",
        "tax_rate",
        "gst_hsn_code",
        "creation",
        "modified"
    ]

    rows = frappe.get_all(
        "Item",
        fields=fields,
        filters=query_filters,
        start=start,
        page_length=page_length,
        order_by="modified desc"
    )

    # Fetch actual stock quantities for returned items
    item_codes = [r["name"] for r in rows]
    stock_map = {}
    if item_codes:
        bin_data = frappe.get_all(
            "Bin",
            fields=["item_code", "sum(actual_qty) as total_stock"],
            filters={"item_code": ["in", item_codes]},
            group_by="item_code"
        )
        for b in bin_data:
            stock_map[b["item_code"]] = b.get("total_stock") or 0

    for r in rows:
        r["stock_qty"] = stock_map.get(r["name"], 0)

    return {
        "items": rows,
        "total": total,
        "start": start,
        "page_length": page_length
    }

@frappe.whitelist()
def get_uom_list():
    """
    Fetch all UOM names for dropdown filtering.
    """
    return frappe.get_all("UOM", fields=["name"], order_by="name asc")

@frappe.whitelist()
def get_hsn_code_list():
    """
    Fetch GST HSN Codes for dropdown options.
    """
    try:
        return frappe.get_all("GST HSN Code", fields=["name", "hsn_code", "description"], limit_page_length=100, order_by="hsn_code asc")
    except Exception:
        return []

@frappe.whitelist()
def create_item(item_data):
    """
    Create a new Item matching standard Item doctype mandatory fields and fieldtypes.
    """
    if isinstance(item_data, str):
        item_data = json.loads(item_data)

    code = item_data.get("code") or item_data.get("item_code")
    if not code or not str(code).strip():
        frappe.throw(_("Item Code is mandatory."))

    name = item_data.get("name") or item_data.get("item_name") or code

    item_group = item_data.get("group") or item_data.get("item_group")
    if not item_group or not str(item_group).strip():
        frappe.throw(_("Item Group is mandatory."))

    stock_uom = item_data.get("uom") or item_data.get("stock_uom")
    if not stock_uom or not str(stock_uom).strip():
        frappe.throw(_("Stock UOM is mandatory."))

    rate_val = item_data.get("rate") if item_data.get("rate") is not None else item_data.get("standard_rate")
    if rate_val is None or str(rate_val).strip() == "":
        frappe.throw(_("Standard Selling Rate is mandatory."))

    hsn_code = item_data.get("gst_hsn_code") or item_data.get("hsn_code")
    if not hsn_code or not str(hsn_code).strip():
        frappe.throw(_("HSN/SAC Code is mandatory."))

    tax_rate = item_data.get("tax_rate")
    if tax_rate is None or str(tax_rate).strip() == "":
        frappe.throw(_("Tax Rate is mandatory."))

    valuation_method = item_data.get("valuation_method")
    if not valuation_method or not str(valuation_method).strip():
        frappe.throw(_("Valuation Method is mandatory."))

    renewal_option = item_data.get("renewalOption") or item_data.get("renewal_option")
    if hasattr(frappe.get_meta("Item"), "renewal_option") and (not renewal_option or not str(renewal_option).strip()):
        frappe.throw(_("Renewal Option is mandatory."))

    tenure = item_data.get("tenure")
    if hasattr(frappe.get_meta("Item"), "tenure") and (not tenure or not str(tenure).strip()):
        frappe.throw(_("Tenure is mandatory."))

    doc = frappe.new_doc("Item")
    doc.item_code = str(code).strip()
    doc.item_name = str(name).strip()

    doc.item_group = str(item_group).strip()
    doc.brand = item_data.get("brand") or None
    doc.stock_uom = str(stock_uom).strip()
    doc.sales_uom = item_data.get("sales_uom") or doc.stock_uom
    doc.purchase_uom = item_data.get("purchase_uom") or doc.stock_uom

    doc.standard_rate = float(rate_val or 0)
    doc.valuation_rate = float(item_data.get("buying_rate") or item_data.get("valuation_rate") or 0)

    doc.is_stock_item = 1 if (item_data.get("stock") in [True, 1, "1"] or item_data.get("is_stock_item") in [True, 1, "1"]) else 0
    doc.is_sales_item = 1 if (item_data.get("is_sales_item") in [True, 1, "1", None]) else 0
    doc.is_purchase_item = 1 if (item_data.get("is_purchase_item") in [True, 1, "1", None]) else 0
    doc.has_variants = 1 if (item_data.get("hasVariants") in [True, 1, "1"] or item_data.get("has_variants") in [True, 1, "1"]) else 0

    doc.description = item_data.get("description") or ""
    doc.valuation_method = str(valuation_method).strip()
    doc.warranty_period = str(item_data.get("warranty_period") or "")
    doc.safety_stock = float(item_data.get("safety_stock") or 0)

    if hasattr(doc, "gst_hsn_code"):
        doc.gst_hsn_code = str(hsn_code).strip()

    # Renewal Option mandatory field
    if hasattr(doc, "renewal_option"):
        doc.renewal_option = str(renewal_option).strip()
    if hasattr(doc, "tenure"):
        doc.tenure = str(tenure).strip()
    if hasattr(doc, "years"):
        doc.years = str(item_data.get("years") if item_data.get("years") is not None else "0")
    if hasattr(doc, "months"):
        doc.months = str(item_data.get("months") if item_data.get("months") is not None else "0")
    if hasattr(doc, "tax_rate") and item_data.get("tax_rate") is not None:
        doc.tax_rate = str(item_data.get("tax_rate"))

    doc.insert(ignore_permissions=True)
    frappe.db.commit()

    return {"success": True, "item_code": doc.item_code, "name": doc.name}

@frappe.whitelist()
def update_item(item_code, item_data):
    """
    Update existing Item fields cleanly matching Item doctype field types.
    """
    if isinstance(item_data, str):
        item_data = json.loads(item_data)

    doc = frappe.get_doc("Item", item_code)

    for key, val in item_data.items():
        fieldname = FIELD_MAPPING.get(key, key)
        if hasattr(doc, fieldname):
            df = doc.meta.get_field(fieldname)
            if df:
                if df.fieldtype in ["Check", "Int"]:
                    val = int(val) if val is not None and val != "" else 0
                elif df.fieldtype in ["Float", "Currency"]:
                    val = float(val) if val is not None and val != "" else 0.0
                elif df.fieldtype in ["Data", "Select", "Text", "Text Editor", "Small Text", "Link"]:
                    val = str(val) if val is not None else ""

            setattr(doc, fieldname, val)

    doc.save(ignore_permissions=True)
    frappe.db.commit()

    return {"success": True, "item_code": doc.item_code}

@frappe.whitelist()
def get_item_details(item_code):
    """
    Get complete item details, warehouse stock breakdown, and price list rates.
    """
    if not item_code:
        frappe.throw(_("Item Code is required."))

    doc = frappe.get_doc("Item", item_code)

    warehouses = frappe.get_all(
        "Bin",
        fields=["warehouse", "actual_qty", "reserved_qty"],
        filters={"item_code": item_code}
    )

    prices = frappe.get_all(
        "Item Price",
        fields=["price_list", "price_list_rate", "currency", "valid_from"],
        filters={"item_code": item_code}
    )

    return {
        "item": doc.as_dict(),
        "warehouses": warehouses,
        "prices": prices
    }
