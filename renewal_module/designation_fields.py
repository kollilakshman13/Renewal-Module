# renewal_module/setup/designation_fields.py

# Adds the SaleIQ access fields to the standard Designation doctype.

# Run once:  bench --site <your-site> execute renewal_module.setup.designation_fields.execute

# Safe to run again (update=True only updates the same fields).
 
from frappe.custom.doctype.custom_field.custom_field import create_custom_fields
 
CATEGORIES = "\n".join([

    "", "Management", "Sales", "Technical", "Support", "Projects", "Renewals",

    "Accounts", "Purchase", "HR", "Marketing", "Operations", "Admin", "IT",

])
 
 
def execute():

    create_custom_fields({

        "Designation": [

            dict(fieldname="siq_section", label="SaleIQ Access", fieldtype="Section Break",

                 insert_after="designation_name"),

            dict(fieldname="siq_category", label="Category", fieldtype="Select",

                 options=CATEGORIES, insert_after="siq_section", in_list_view=1, in_standard_filter=1),

            dict(fieldname="siq_parent_designation", label="Reports to (designation)", fieldtype="Link",

                 options="Designation", insert_after="siq_category"),

            dict(fieldname="siq_is_head", label="Head of category", fieldtype="Check",

                 insert_after="siq_parent_designation"),
 
            dict(fieldname="siq_col_1", fieldtype="Column Break", insert_after="siq_is_head"),

            dict(fieldname="siq_approval_limit", label="Approval limit %", fieldtype="Percent",

                 insert_after="siq_col_1",

                 description="0 = cannot approve, 100 = no limit"),

            dict(fieldname="siq_acc_own", label="Access: Own", fieldtype="Check", default="1",

                 insert_after="siq_approval_limit"),

            dict(fieldname="siq_acc_reports_to", label="Access: Reports to", fieldtype="Check",

                 insert_after="siq_acc_own"),

            dict(fieldname="siq_acc_team", label="Access: Team", fieldtype="Check",

                 insert_after="siq_acc_reports_to"),

            dict(fieldname="siq_acc_global", label="Access: Global", fieldtype="Check",

                 insert_after="siq_acc_team"),
 
            dict(fieldname="siq_section_roles", label="Roles & Brands", fieldtype="Section Break",

                 insert_after="siq_acc_global"),

            dict(fieldname="siq_roles", label="Roles (first = primary)", fieldtype="Table",

                 options="Designation Role", insert_after="siq_section_roles"),

            dict(fieldname="siq_brands", label="Brands (empty = all brands)", fieldtype="Table MultiSelect",

                 options="Designation Brand", insert_after="siq_roles"),

        ]

    }, update=True)
 