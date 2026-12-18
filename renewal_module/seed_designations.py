# renewal_module/seed_designations.py

# One-time load of the designations from the design (screen 5) into the Designation doctype,

# with category, reports-to, roles, brands, default access, approval limit and head flag.

#

# Run:

#   bench --site test.64network.com execute renewal_module.custom_module.seed_designations.execute

# To also create roles that do not exist yet on the site (e.g. Pre-Sales, Support User):

#   ... execute renewal_module.custom_module.seed_designations.execute --kwargs "{'create_roles': 1}"

# To also overwrite the SaleIQ fields on designations that already have them:

#   bench --site test.64network.com execute renewal_module.custom_module.seed_designations.execute --kwargs "{'overwrite': 1}"

#

# Safe to run more than once. It never deletes anything, and your other designations are left as they are.
 
import frappe
 
DATA = [

    {"name": "Managing Director", "category": "Management", "parent": "", "brands": [], "acc": [1, 1, 1, 1], "roles": ["System Manager", "Sales Manager", "Employee"], "limit": 100, "head": 1},

    {"name": "Regional Manager", "category": "Management", "parent": "Managing Director", "brands": [], "acc": [1, 1, 1, 0], "roles": ["Sales Manager", "Sales User", "Employee"], "limit": 25, "head": 0},

    {"name": "Regional Business Manager", "category": "Management", "parent": "Regional Manager", "brands": [], "acc": [1, 1, 1, 0], "roles": ["Sales Manager", "Sales User", "Employee"], "limit": 20, "head": 0},

    {"name": "Branch Business Manager", "category": "Sales", "parent": "Regional Business Manager", "brands": [], "acc": [1, 1, 1, 0], "roles": ["Sales Manager", "Sales User", "Employee"], "limit": 15, "head": 1},

    {"name": "Branch Sales Manager", "category": "Sales", "parent": "Branch Business Manager", "brands": [], "acc": [1, 1, 1, 0], "roles": ["Sales Manager", "Sales User", "Employee"], "limit": 10, "head": 0},

    {"name": "Business Development Manager", "category": "Sales", "parent": "Branch Sales Manager", "brands": [], "acc": [1, 0, 0, 0], "roles": ["Sales User", "Employee"], "limit": 5, "head": 0},

    {"name": "Account Manager", "category": "Sales", "parent": "Business Development Manager", "brands": [], "acc": [1, 0, 0, 0], "roles": ["Sales User", "Employee"], "limit": 3, "head": 0},

    {"name": "Inside Sales Executive", "category": "Sales", "parent": "Account Manager", "brands": [], "acc": [1, 0, 0, 0], "roles": ["Sales User", "Employee"], "limit": 0, "head": 0},

    {"name": "Sales Coordinator", "category": "Sales", "parent": "Inside Sales Executive", "brands": [], "acc": [1, 0, 0, 0], "roles": ["Sales User", "Employee"], "limit": 0, "head": 0},

    {"name": "Branch Technical Manager", "category": "Technical", "parent": "Regional Business Manager", "brands": [], "acc": [1, 1, 1, 0], "roles": ["Support Manager", "Support User", "Employee"], "limit": 0, "head": 1},

    {"name": "Technical Manager", "category": "Technical", "parent": "Branch Technical Manager", "brands": [], "acc": [1, 1, 1, 0], "roles": ["Support Manager", "Support User", "Employee"], "limit": 0, "head": 0},

    {"name": "Pre-Sales Engineer", "category": "Technical", "parent": "Technical Manager", "brands": ["Fortinet", "Sophos"], "acc": [1, 0, 0, 0], "roles": ["Pre-Sales", "Employee"], "limit": 0, "head": 0},

    {"name": "Technical Engineer L3", "category": "Technical", "parent": "Technical Manager", "brands": [], "acc": [1, 0, 0, 0], "roles": ["Support User", "Employee"], "limit": 0, "head": 0},

    {"name": "Technical Engineer L2", "category": "Technical", "parent": "Technical Engineer L3", "brands": [], "acc": [1, 0, 0, 0], "roles": ["Support User", "Employee"], "limit": 0, "head": 0},

    {"name": "Technical Engineer L1", "category": "Technical", "parent": "Technical Engineer L2", "brands": [], "acc": [1, 0, 0, 0], "roles": ["Support User", "Employee"], "limit": 0, "head": 0},

    {"name": "Technical Coordinator", "category": "Technical", "parent": "Technical Engineer L1", "brands": [], "acc": [1, 0, 0, 0], "roles": ["Support User", "Employee"], "limit": 0, "head": 0},

    {"name": "Accounts & Purchase Head", "category": "Accounts", "parent": "Managing Director", "brands": [], "acc": [1, 1, 1, 0], "roles": ["Accounts Manager", "Accounts User", "Purchase Manager", "Purchase User", "Employee"], "limit": 100, "head": 1},

    {"name": "Accounts Manager", "category": "Accounts", "parent": "Accounts & Purchase Head", "brands": [], "acc": [1, 1, 1, 0], "roles": ["Accounts Manager", "Accounts User", "Employee"], "limit": 10, "head": 0},

    {"name": "Senior Accountant", "category": "Accounts", "parent": "Accounts Manager", "brands": [], "acc": [1, 0, 0, 0], "roles": ["Accounts User", "Employee"], "limit": 0, "head": 0},

    {"name": "Accounts Executive", "category": "Accounts", "parent": "Senior Accountant", "brands": [], "acc": [1, 0, 0, 0], "roles": ["Accounts User", "Employee"], "limit": 0, "head": 0},

    {"name": "Accounts Assistant", "category": "Accounts", "parent": "Accounts Executive", "brands": [], "acc": [1, 0, 0, 0], "roles": ["Accounts User", "Employee"], "limit": 0, "head": 0},

    {"name": "Purchase Manager", "category": "Purchase", "parent": "Accounts & Purchase Head", "brands": [], "acc": [1, 1, 1, 0], "roles": ["Purchase Manager", "Purchase User", "Employee"], "limit": 10, "head": 1},

    {"name": "Purchase Executive", "category": "Purchase", "parent": "Purchase Manager", "brands": ["Fortinet", "Sophos"], "acc": [1, 0, 0, 0], "roles": ["Purchase User", "Employee"], "limit": 0, "head": 0},

    {"name": "Purchase Coordinator", "category": "Purchase", "parent": "Purchase Executive", "brands": [], "acc": [1, 0, 0, 0], "roles": ["Purchase User", "Employee"], "limit": 0, "head": 0},

    {"name": "HR Manager", "category": "HR", "parent": "Managing Director", "brands": [], "acc": [1, 1, 1, 0], "roles": ["HR Manager", "HR User", "Employee"], "limit": 0, "head": 1},

    {"name": "HR Executive", "category": "HR", "parent": "HR Manager", "brands": [], "acc": [1, 0, 0, 0], "roles": ["HR User", "Employee"], "limit": 0, "head": 0},

    {"name": "HR Assistant", "category": "HR", "parent": "HR Executive", "brands": [], "acc": [1, 0, 0, 0], "roles": ["HR User", "Employee"], "limit": 0, "head": 0},

    {"name": "Service Delivery Manager", "category": "Support", "parent": "Managing Director", "brands": [], "acc": [1, 1, 1, 0], "roles": ["Support Manager", "Support User", "Employee"], "limit": 5, "head": 1},

    {"name": "NOC / SOC Engineer L3", "category": "Support", "parent": "Service Delivery Manager", "brands": [], "acc": [1, 0, 0, 0], "roles": ["Support User", "Employee"], "limit": 0, "head": 0},

    {"name": "NOC / SOC Engineer L2", "category": "Support", "parent": "NOC / SOC Engineer L3", "brands": [], "acc": [1, 0, 0, 0], "roles": ["Support User", "Employee"], "limit": 0, "head": 0},

    {"name": "NOC / SOC Engineer L1", "category": "Support", "parent": "NOC / SOC Engineer L2", "brands": [], "acc": [1, 0, 0, 0], "roles": ["Support User", "Employee"], "limit": 0, "head": 0},

    {"name": "Helpdesk Executive", "category": "Support", "parent": "NOC / SOC Engineer L1", "brands": [], "acc": [1, 0, 0, 0], "roles": ["Support User", "Employee"], "limit": 0, "head": 0},

    {"name": "Project Manager", "category": "Projects", "parent": "Managing Director", "brands": [], "acc": [1, 1, 1, 0], "roles": ["Projects Manager", "Projects User", "Employee"], "limit": 0, "head": 1},

    {"name": "Implementation Engineer", "category": "Projects", "parent": "Project Manager", "brands": [], "acc": [1, 0, 0, 0], "roles": ["Projects User", "Employee"], "limit": 0, "head": 0},

    {"name": "Project Coordinator", "category": "Projects", "parent": "Implementation Engineer", "brands": [], "acc": [1, 0, 0, 0], "roles": ["Projects User", "Employee"], "limit": 0, "head": 0},

    {"name": "Renewals Manager", "category": "Renewals", "parent": "Managing Director", "brands": [], "acc": [1, 1, 1, 0], "roles": ["Sales Manager", "Sales User", "Employee"], "limit": 10, "head": 1},

    {"name": "Renewals Executive", "category": "Renewals", "parent": "Renewals Manager", "brands": ["Fortinet", "Sophos"], "acc": [1, 0, 0, 0], "roles": ["Sales User", "Employee"], "limit": 0, "head": 0},

    {"name": "Marketing Manager", "category": "Marketing", "parent": "Managing Director", "brands": [], "acc": [1, 1, 1, 0], "roles": ["Marketing Manager", "Marketing User", "Employee"], "limit": 0, "head": 1},

    {"name": "Marketing Executive", "category": "Marketing", "parent": "Marketing Manager", "brands": [], "acc": [1, 0, 0, 0], "roles": ["Marketing User", "Employee"], "limit": 0, "head": 0},

    {"name": "Digital Marketing Executive", "category": "Marketing", "parent": "Marketing Executive", "brands": [], "acc": [1, 0, 0, 0], "roles": ["Marketing User", "Employee"], "limit": 0, "head": 0},

    {"name": "Operations Manager", "category": "Operations", "parent": "Managing Director", "brands": [], "acc": [1, 1, 1, 0], "roles": ["Stock Manager", "Stock User", "Employee"], "limit": 0, "head": 1},

    {"name": "Logistics Executive", "category": "Operations", "parent": "Operations Manager", "brands": [], "acc": [1, 0, 0, 0], "roles": ["Stock User", "Employee"], "limit": 0, "head": 0},

    {"name": "Store / Warehouse Executive", "category": "Operations", "parent": "Logistics Executive", "brands": [], "acc": [1, 0, 0, 0], "roles": ["Stock User", "Employee"], "limit": 0, "head": 0},

    {"name": "Admin Manager", "category": "Admin", "parent": "Managing Director", "brands": [], "acc": [1, 1, 1, 0], "roles": ["Employee"], "limit": 0, "head": 1},

    {"name": "Admin Executive", "category": "Admin", "parent": "Admin Manager", "brands": [], "acc": [1, 0, 0, 0], "roles": ["Employee"], "limit": 0, "head": 0},

    {"name": "Front Office Executive", "category": "Admin", "parent": "Admin Executive", "brands": [], "acc": [1, 0, 0, 0], "roles": ["Employee"], "limit": 0, "head": 0},

    {"name": "IT Manager", "category": "IT", "parent": "Managing Director", "brands": [], "acc": [1, 1, 1, 0], "roles": ["System Manager", "Employee"], "limit": 0, "head": 1},

    {"name": "System Administrator", "category": "IT", "parent": "IT Manager", "brands": [], "acc": [1, 0, 0, 0], "roles": ["System Manager", "Employee"], "limit": 0, "head": 0}

]
 
 
def execute(overwrite=0, create_roles=0):

    overwrite = int(overwrite or 0)

    create_roles = int(create_roles or 0)

    made_roles = []

    if create_roles:

        for row in DATA:

            for r in row["roles"]:

                if not frappe.db.exists("Role", r):

                    frappe.get_doc({"doctype": "Role", "role_name": r, "desk_access": 1}).insert(ignore_permissions=True)

                    made_roles.append(r)

    created, updated, skipped = [], [], []

    missing_roles, missing_brands = set(), set()
 
    # 1. create the designations that do not exist yet (no reports-to yet, parents may not exist)

    for row in DATA:

        if not frappe.db.exists("Designation", row["name"]):

            doc = frappe.new_doc("Designation")

            doc.designation_name = row["name"]

            doc.insert(ignore_permissions=True)

            created.append(row["name"])
 
    # 2. fill the SaleIQ fields, now that every parent exists

    for row in DATA:

        doc = frappe.get_doc("Designation", row["name"])

        already_set = bool(doc.siq_parent_designation or doc.siq_category or doc.get("siq_roles"))

        if already_set and not overwrite and row["name"] not in created:

            skipped.append(row["name"])

            continue
 
        roles = []

        for r in row["roles"]:

            if frappe.db.exists("Role", r):

                roles.append(r)

            else:

                missing_roles.add(r)

        brands = []

        for b in row["brands"]:

            if frappe.db.exists("Brand", b):

                brands.append(b)

            else:

                missing_brands.add(b)
 
        own, reports_to, team, glob = (row["acc"] + [0, 0, 0, 0])[:4]

        doc.siq_category = row["category"] or None

        doc.siq_parent_designation = row["parent"] or None

        doc.siq_is_head = row["head"]

        doc.siq_approval_limit = row["limit"]

        doc.siq_acc_own = own

        doc.siq_acc_reports_to = reports_to

        doc.siq_acc_team = team

        doc.siq_acc_global = glob

        doc.set("siq_roles", [{"role": r, "is_primary": 1 if i == 0 else 0} for i, r in enumerate(roles)])

        doc.set("siq_brands", [{"brand": b} for b in brands])

        doc.save(ignore_permissions=True)

        if row["name"] not in created:

            updated.append(row["name"])
 
    frappe.db.commit()
 
    if made_roles:

        print("Roles created: " + ", ".join(made_roles))

    print("Created  ({0}): {1}".format(len(created), ", ".join(created) or "-"))

    print("Updated  ({0}): {1}".format(len(updated), ", ".join(updated) or "-"))

    print("Skipped  ({0}, already set; run with overwrite=1 to replace): {1}".format(len(skipped), ", ".join(skipped) or "-"))

    if missing_roles:

        print("Roles not on this site, left out: " + ", ".join(sorted(missing_roles))

              + "  (run again with create_roles=1 and overwrite=1 to add them)")

    if missing_brands:

        print("Brands not on this site, left out: " + ", ".join(sorted(missing_brands)))
 