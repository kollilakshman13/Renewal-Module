# renewal_module/access_setup.py

# One-time setup for the Access levels page. Creates 3 small doctypes (custom, stored in the database only):

#   SaleIQ Record Team    child table: team (Link Team)  -> used later by the Teams field on each record

#   SaleIQ Access Rule    child table: one row per document (engine on/off, default visibility, options)

#   SaleIQ Access Settings  Single: holds the rules

# and fills in one rule per SaleIQ document, all with the engine OFF (nothing changes for users yet).

# Safe to run again: it skips anything that already exists.

#

#   bench --site dev.64network.com execute renewal_module.access_setup.execute
 
import frappe
 
MODULE = "Custom Module"
 
DOCS = [  # document, new records start as

    ("Customer", "Team"),

    ("Contact", "Team"),

    ("Opportunity", "Team"),

    ("Quotation", "Team"),

    ("ORC List", "Team"),

    ("Customer Order Form", "Global"),

    ("Renewal List", "Team"),

    ("Issue", "Global"),

]
 
 
def _doctype(name, fields, istable=0, issingle=0, perms=None):

    if frappe.db.exists("DocType", name):

        print(f"exists  {name}")

        return

    frappe.get_doc({

        "doctype": "DocType",

        "name": name,

        "module": MODULE,

        "custom": 1,

        "istable": istable,

        "issingle": issingle,

        "editable_grid": 1 if istable else 0,

        "fields": fields,

        "permissions": perms or [],

    }).insert()

    print(f"created {name}")
 
 
def execute():

    if not frappe.db.exists("Module Def", MODULE):

        frappe.throw(f"Module {MODULE} not found. Change MODULE at the top of this file to your module name.")
 
    _doctype("SaleIQ Record Team", istable=1, fields=[

        {"fieldname": "team", "label": "Team", "fieldtype": "Link", "options": "Team", "reqd": 1, "in_list_view": 1},

    ])
 
    _doctype("SaleIQ Access Rule", istable=1, fields=[

        {"fieldname": "document_type", "label": "Document", "fieldtype": "Link", "options": "DocType", "reqd": 1, "in_list_view": 1},

        {"fieldname": "enabled", "label": "Access engine on", "fieldtype": "Check", "in_list_view": 1},

        {"fieldname": "default_visibility", "label": "New records start as", "fieldtype": "Select",

         "options": "Private\nTeam\nGlobal", "default": "Team", "in_list_view": 1},

        {"fieldname": "managers_see_private", "label": "Managers see Private", "fieldtype": "Check", "default": "1"},

        {"fieldname": "brand_limit", "label": "Brand limit applies", "fieldtype": "Check"},

        {"fieldname": "customer_team", "label": "Customer team applies", "fieldtype": "Check"},

    ])
 
    _doctype("SaleIQ Access Settings", issingle=1, fields=[

        {"fieldname": "rules", "label": "Rules", "fieldtype": "Table", "options": "SaleIQ Access Rule"},

    ], perms=[{"role": "System Manager", "read": 1, "write": 1, "create": 1}])
 
    frappe.db.commit()

    frappe.clear_cache()
 
    # one rule per document, engine OFF

    s = frappe.get_single("SaleIQ Access Settings")

    have = {r.document_type for r in s.rules}

    added = []

    for dt, vis in DOCS:

        if dt in have or not frappe.db.exists("DocType", dt):

            continue

        brand = 1 if dt in ("Opportunity", "Quotation") else 0

        s.append("rules", {"document_type": dt, "enabled": 0, "default_visibility": vis,

                           "managers_see_private": 1, "brand_limit": brand, "customer_team": 1 if dt != "Issue" else 0})

        added.append(dt)

    if added:

        s.save()

        frappe.db.commit()

    print("rules added: " + (", ".join(added) or "none (already there)"))

    print("Done. The access engine is OFF for every document; nothing changes for users yet.")
 