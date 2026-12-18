import json
import frappe
from frappe.utils import escape_html

@frappe.whitelist()
def get_address_list(search_txt=None, filter_type="All", start=0, page_length=100, filters=None):
    """
    Fetch address list with dynamic links for left rail grouped list view.
    `filters` is a JSON string from frappe.ui.FilterGroup: [[doctype, fieldname, op, value], ...]
    """
    if not frappe.has_permission("Address", "read"):
        frappe.throw("You do not have permission to read Address records.", frappe.PermissionError)

    try:
        start = int(start or 0)
        page_length = int(page_length or 100)
    except (ValueError, TypeError):
        start = 0
        page_length = 100

    # Base chip/type filter dict
    chip_filters = {}

    if filter_type and filter_type != "All":
        if filter_type == "Primary":
            chip_filters["is_primary_address"] = 1
        elif filter_type == "Shipping":
            chip_filters["is_shipping_address"] = 1
        elif filter_type == "Disabled":
            chip_filters["disabled"] = 1
        else:
            # Filter by address_type (e.g. Billing, Office, Warehouse, etc.)
            chip_filters["address_type"] = filter_type

    # Parse advanced saved filters from frappe.ui.FilterGroup
    # Format: [[doctype, fieldname, operator, value], ...]
    saved_conditions = []
    if filters:
        try:
            parsed = json.loads(filters) if isinstance(filters, str) else filters
            if isinstance(parsed, list):
                for f in parsed:
                    if isinstance(f, (list, tuple)) and len(f) >= 4:
                        fieldname = f[1]
                        operator = f[2]
                        value = f[3]
                        if fieldname and operator:
                            saved_conditions.append([fieldname, operator, value])
        except Exception:
            pass

    # Combine chip_filters dict + saved_conditions into a single list for frappe.get_all
    all_filters = []
    for k, v in chip_filters.items():
        all_filters.append(["Address", k, "=", v])
    for cond in saved_conditions:
        all_filters.append(["Address"] + list(cond))

    or_filters = []
    if search_txt and search_txt.strip():
        st = f"%{search_txt.strip()}%"
        or_filters = [
            ["name", "like", st],
            ["address_title", "like", st],
            ["address_type", "like", st],
            ["city", "like", st],
            ["state", "like", st],
            ["country", "like", st],
            ["pincode", "like", st],
            ["address_line1", "like", st],
            ["address_line2", "like", st],
            ["email_id", "like", st],
            ["phone", "like", st],
            ["gstin", "like", st],
            ["fax", "like", st]
        ]
        try:
            linked_address_names = frappe.get_all(
                "Dynamic Link",
                filters={
                    "parenttype": "Address",
                    "link_name": ["like", st]
                },
                pluck="parent",
                limit=100
            )
            if linked_address_names:
                or_filters.append(["name", "in", linked_address_names])
        except Exception:
            pass


    fields = [
        "name",
        "address_title",
        "address_type",
        "address_line1",
        "address_line2",
        "city",
        "state",
        "country",
        "pincode",
        "email_id",
        "phone",
        "fax",
        "gstin",
        "gst_category",
        "tax_category",
        "is_primary_address",
        "is_shipping_address",
        "disabled"
    ]

    addresses = frappe.get_all(
        "Address",
        filters=all_filters if all_filters else {},
        or_filters=or_filters if or_filters else None,
        fields=fields,
        order_by="modified desc",
        start=start,
        page_length=page_length
    )

    address_names = [a["name"] for a in addresses]

    # Fetch dynamic links for these addresses via indexed SQL
    links_by_address = {}
    if address_names:
        links = frappe.db.sql("""
            SELECT parent, link_doctype, link_name, link_title
            FROM `tabDynamic Link`
            WHERE parenttype = 'Address' AND parent IN %(parents)s
        """, {"parents": tuple(address_names)}, as_dict=True)
        for l in links:
            parent_name = l["parent"]
            if parent_name not in links_by_address:
                links_by_address[parent_name] = []
            links_by_address[parent_name].append({
                "link_doctype": l.get("link_doctype"),
                "link_name": l.get("link_name"),
                "link_title": l.get("link_title") or l.get("link_name")
            })

    for addr in addresses:
        addr["links"] = links_by_address.get(addr["name"], [])
        # Compute primary group label (e.g. linked customer or address title)
        if addr["links"]:
            first_link = addr["links"][0]
            addr["group_label"] = first_link.get("link_title") or first_link.get("link_name") or addr.get("address_title") or "Other"
        else:
            addr["group_label"] = addr.get("address_title") or "Other Addresses"

    # Fast count in MySQL without loading all documents into memory
    if not or_filters:
        total_count = frappe.db.count("Address", filters=all_filters if all_filters else None)
    else:
        from frappe.model.db_query import DatabaseQuery
        dq = DatabaseQuery("Address")
        count_res = dq.execute(
            filters=all_filters if all_filters else None,
            or_filters=or_filters,
            fields=["count(name) as total"]
        )
        total_count = count_res[0]["total"] if count_res else 0

    return {
        "addresses": addresses,
        "total_count": total_count,
        "start": start,
        "page_length": page_length,
        "user_permissions": {
            "create": frappe.has_permission("Address", "create"),
            "write": frappe.has_permission("Address", "write"),
            "delete": frappe.has_permission("Address", "delete")
        }
    }


@frappe.whitelist()
def get_address_permissions():
    """
    Returns boolean dictionary indicating if current user has
    create, write, and delete permissions for Address doctype.
    """
    return {
        "create": frappe.has_permission("Address", "create"),
        "write": frappe.has_permission("Address", "write"),
        "delete": frappe.has_permission("Address", "delete")
    }


@frappe.whitelist()
def get_address_detail(address_name):
    """
    Fetch comprehensive details of a single Address document including comments and dynamic links.
    """
    if not address_name:
        frappe.throw("Address name is required")

    if not frappe.has_permission("Address", "read", doc=address_name):
        frappe.throw(f"You do not have permission to read Address {address_name}", frappe.PermissionError)

    doc = frappe.get_doc("Address", address_name)
    data = doc.as_dict()

    # Attach dynamic links
    data["links"] = [l.as_dict() for l in doc.get("links", [])]

    # Fetch comments / activity
    comments = frappe.get_all(
        "Comment",
        filters={"reference_doctype": "Address", "reference_name": address_name},
        fields=["name", "content", "creation", "owner", "comment_type", "comment_by"],
        order_by="creation desc",
        limit_page_length=20
    )
    for c in comments:
        c["by_name"] = c.get("comment_by") or frappe.db.get_value("User", c.owner, "full_name") or c.owner
    data["activity"] = comments

    # Permissions info
    data["can_write"] = frappe.has_permission("Address", "write", doc=address_name)
    data["can_delete"] = frappe.has_permission("Address", "delete", doc=address_name)

    return data


@frappe.whitelist()
def save_address(address_name=None, doc_data=None):
    """
    Create or update an Address record.
    """
    if not doc_data:
        frappe.throw("Document data is missing")

    if isinstance(doc_data, str):
        try:
            doc_data = json.loads(doc_data)
        except Exception as e:
            frappe.throw(f"Invalid document data JSON: {str(e)}")

    if address_name and frappe.db.exists("Address", address_name):
        if not frappe.has_permission("Address", "write", doc=address_name):
            frappe.throw("You do not have permission to edit this Address.", frappe.PermissionError)
        doc = frappe.get_doc("Address", address_name)
    else:
        if not frappe.has_permission("Address", "create"):
            frappe.throw("You do not have permission to create Address records.", frappe.PermissionError)
        doc = frappe.new_doc("Address")

    # Update fields
    updatable_fields = [
        "address_title",
        "address_type",
        "country",
        "address_line1",
        "address_line2",
        "city",
        "state",
        "pincode",
        "county",
        "phone",
        "fax",
        "email_id",
        "gstin",
        "gst_category",
        "tax_category",
        "is_primary_address",
        "is_shipping_address",
        "disabled"
    ]

    for field in updatable_fields:
        if field in doc_data:
            val = doc_data.get(field)
            if field in ["is_primary_address", "is_shipping_address", "disabled"]:
                val = 1 if val in [1, True, "1", "true"] else 0
            doc.set(field, val)

    # Handle child links
    if "links" in doc_data:
        doc.set("links", [])
        for l in doc_data["links"]:
            if isinstance(l, dict) and l.get("link_doctype") and l.get("link_name"):
                doc.append("links", {
                    "link_doctype": l.get("link_doctype"),
                    "link_name": l.get("link_name"),
                    "link_title": l.get("link_title") or l.get("link_name")
                })

    doc.save()
    frappe.db.commit()

    return doc.as_dict()


@frappe.whitelist()
def delete_address(address_name):
    """
    Delete an Address record.
    """
    if not address_name:
        frappe.throw("Address name is required")

    if not frappe.has_permission("Address", "delete", doc=address_name):
        frappe.throw(f"You do not have permission to delete Address {address_name}", frappe.PermissionError)

    frappe.delete_doc("Address", address_name)
    frappe.db.commit()
    return {"status": "success", "message": f"Address {address_name} deleted successfully."}


@frappe.whitelist()
def search_link_names(doctype, txt=None):
    """
    Search for documents of a given Link Doctype (e.g. Customer, Supplier, Contact, Lead) for autocomplete.
    """
    if not doctype or not frappe.db.exists("DocType", doctype):
        return []

    if not frappe.has_permission(doctype, "read"):
        return []

    search_field = "name"
    meta = frappe.get_meta(doctype)
    if meta.search_fields:
        search_fields = [f.strip() for f in meta.search_fields.split(",") if f.strip()]
    else:
        search_fields = ["name"]

    or_filters = []
    if txt and txt.strip():
        st = f"%{txt.strip()}%"
        for sf in search_fields:
            or_filters.append([sf, "like", st])
        if "name" not in search_fields:
            or_filters.append(["name", "like", st])

    title_field = meta.title_field or "name"
    fields = list(set(["name", title_field]))

    has_account_manager = meta.has_field("account_manager")
    if has_account_manager:
        fields.append("account_manager")

    results = frappe.get_all(
        doctype,
        or_filters=or_filters if or_filters else None,
        fields=fields,
        limit_page_length=20
    )

    out = []
    for r in results:
        val = r["name"]
        title = r.get(title_field) or val
        lbl = f"{val} ({title})" if title and title != val else val
        
        desc = ""
        if has_account_manager and r.get("account_manager"):
            desc = f"Account Manager: {r['account_manager']}"

        out.append({
            "value": val,
            "label": lbl,
            "name": val,
            "title": title,
            "description": desc,
            "account_manager": r.get("account_manager") or ""
        })

    return out
