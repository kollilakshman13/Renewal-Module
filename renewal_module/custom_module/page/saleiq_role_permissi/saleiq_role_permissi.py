# renewal_module/custom_module/page/saleiq_role_permissions/saleiq_role_permissions.py

# Server methods for the Role permissions page. No new doctype: reads and writes Frappe's own

# Custom DocPerm (the same records the standard Role Permissions Manager uses), permlevel 0 only.

#

#   Records = All  -> one row, If Owner off

#   Records = Own  -> one row, If Owner on

#   Records = None -> no row for this role

# The access engine (later) narrows "All" by Private / Team / Global, reporting line, customer team and brands.
 
import frappe

from frappe import _

from frappe.permissions import setup_custom_perms
 
ALLOWED = ("System Manager",)

LOCKED_ROLES = {"System Manager", "Administrator", "All", "Guest", "Desk User"}

TICKS = ["read", "create", "write", "delete", "submit", "cancel", "print", "email", "export", "import", "report", "share"]
 
# Documents shown by default, grouped. Doctypes that do not exist on the site are skipped.

DOCS = [

    ("CRM", ["Customer", "Contact", "Address"]),

    ("Sales", ["Opportunity", "Quotation", "ORC List", "Customer Order Form", "Renewal List"]),

    ("Selling & Accounts", ["Sales Order", "Sales Invoice"]),

    ("Buying", ["Supplier Quotation", "Purchase Order"]),

    ("Support", ["Issue"]),

]
 
 
def _check():

    frappe.only_for(ALLOWED)
 
 
def _rows(doctype, role=None):

    """Effective permlevel-0 rows: Custom DocPerm if the doctype has any, else the standard DocPerm."""

    table = "Custom DocPerm" if frappe.db.exists("Custom DocPerm", {"parent": doctype}) else "DocPerm"

    flt = {"parent": doctype, "permlevel": 0}

    if role:

        flt["role"] = role

    return table, frappe.get_all(table, filters=flt, fields=["name", "role", "if_owner"] + TICKS, order_by="if_owner asc")
 
 
def _doc_info(doctype):

    m = frappe.get_meta(doctype)

    return {"doctype": doctype, "submittable": int(m.is_submittable or 0), "importable": int(m.allow_import or 0),

            "module": m.module, "custom": int(m.custom or 0)}
 
 
def _state(doctype, role):

    table, rows = _rows(doctype, role)

    if not rows:

        return {"level": "None", "ticks": {t: 0 for t in TICKS}, "custom": table == "Custom DocPerm"}

    row = next((r for r in rows if not r.if_owner), rows[0])

    return {"level": "Own" if row.if_owner else "All", "ticks": {t: int(row.get(t) or 0) for t in TICKS},

            "custom": table == "Custom DocPerm"}
 
 
def _workflow(doctype, role):

    wf = frappe.get_all("Workflow", filters={"document_type": doctype, "is_active": 1}, pluck="name")

    if not wf:

        return None

    allowed = set(frappe.get_all("Workflow Transition", filters={"parent": wf[0]}, pluck="allowed"))

    return {"name": wf[0], "role_can_move": role in allowed}
 
 
# ------------------------------------------------------------------ read
 
@frappe.whitelist()

def get_roles():

    _check()

    roles = frappe.get_all("Role", filters={"disabled": 0, "name": ["not in", ["All", "Guest", "Administrator", "Desk User"]]},

                           fields=["name", "desk_access", "is_custom"], order_by="name asc", limit_page_length=0)

    counts = dict(frappe.db.sql("""

        select hr.role, count(distinct u.name) from `tabHas Role` hr

        join `tabUser` u on u.name = hr.parent and hr.parenttype = 'User'

        where u.enabled = 1 and u.user_type = 'System User' and u.name not in ('Administrator', 'Guest')

        group by hr.role"""))

    by_desig = {}

    for r in frappe.get_all("Designation Role", filters={"parenttype": "Designation"}, fields=["parent", "role"], limit_page_length=0):

        by_desig.setdefault(r.role, []).append(r.parent)

    for r in roles:

        r.users = counts.get(r.name, 0)

        r.designations = sorted(set(by_desig.get(r.name, [])))

        r.saleiq = 1 if r.designations else 0

        r.locked = 1 if r.name in LOCKED_ROLES else 0

        r.description = None

    if frappe.get_meta("Role").has_field("description"):

        desc = dict(frappe.get_all("Role", fields=["name", "description"], as_list=True))

        for r in roles:

            r.description = desc.get(r.name)

    return roles
 
 
@frappe.whitelist()

def get_role_perms(role):

    _check()

    if not frappe.db.exists("Role", role):

        frappe.throw(_("Role {0} not found").format(role))

    shown, groups = set(), []

    for g, dts in DOCS:

        items = []

        for dt in dts:

            if not frappe.db.exists("DocType", dt):

                continue

            shown.add(dt)

            items.append(dict(_doc_info(dt), **_state(dt, role), workflow=_workflow(dt, role)))

        if items:

            groups.append({"group": g, "docs": items})
 
    # other documents this role can open (standard or custom perms), not in the list above

    other = set(frappe.get_all("Custom DocPerm", filters={"role": role, "permlevel": 0}, pluck="parent"))

    std = set(frappe.get_all("DocPerm", filters={"role": role, "permlevel": 0}, pluck="parent"))

    for dt in std:

        if not frappe.db.exists("Custom DocPerm", {"parent": dt}):

            other.add(dt)

    other = sorted(d for d in other - shown if frappe.db.exists("DocType", d) and not frappe.db.get_value("DocType", d, "istable"))

    others = [dict(_doc_info(dt), **_state(dt, role), workflow=_workflow(dt, role)) for dt in other]

    return {"role": role, "groups": groups, "others": others, "locked": 1 if role in LOCKED_ROLES else 0}
 
 
@frappe.whitelist()

def search_doctypes(q=""):

    _check()

    q = (q or "").strip()

    return frappe.get_all("DocType", filters={"istable": 0, "issingle": 0, "name": ["like", f"%{q}%"]},

                          pluck="name", order_by="name asc", limit_page_length=20)
 
 
@frappe.whitelist()

def get_doc_state(doctype, role):

    _check()

    return dict(_doc_info(doctype), **_state(doctype, role), workflow=_workflow(doctype, role))
 
 
# ------------------------------------------------------------------ write
 
def _apply(doctype, role, level, ticks):

    setup_custom_perms(doctype)        # copies the standard rows to Custom DocPerm the first time

    rows = frappe.get_all("Custom DocPerm", filters={"parent": doctype, "role": role, "permlevel": 0},

                          pluck="name", order_by="if_owner asc")

    if level == "None":

        for n in rows:

            frappe.delete_doc("Custom DocPerm", n, ignore_permissions=True, force=True)

        return

    info = _doc_info(doctype)

    vals = {t: 1 if ticks.get(t) else 0 for t in TICKS}

    if not info["submittable"]:

        vals["submit"] = vals["cancel"] = 0

    vals["read"] = 1 if (vals["read"] or vals["write"] or vals["create"]) else 0

    vals["if_owner"] = 1 if level == "Own" else 0

    if rows:

        doc = frappe.get_doc("Custom DocPerm", rows[0])

        for extra in rows[1:]:

            frappe.delete_doc("Custom DocPerm", extra, ignore_permissions=True, force=True)

    else:

        doc = frappe.get_doc({"doctype": "Custom DocPerm", "parent": doctype, "parenttype": "DocType",

                              "parentfield": "permissions", "role": role, "permlevel": 0})

    doc.update(vals)

    doc.save(ignore_permissions=True) if not doc.is_new() else doc.insert(ignore_permissions=True)
 
 
@frappe.whitelist()

def save_role_perms(role, changes):

    """changes = [{doctype, level: All|Own|None, ticks: {read: 1, ...}}]"""

    _check()

    if role in LOCKED_ROLES:

        frappe.throw(_("{0} cannot be changed here").format(role))

    changes = frappe.parse_json(changes) or []

    done = []

    for c in changes:

        dt = c.get("doctype")

        if not dt or not frappe.db.exists("DocType", dt):

            continue

        _apply(dt, role, c.get("level") or "None", c.get("ticks") or {})

        try:

            from frappe.core.doctype.doctype.doctype import validate_permissions_for_doctype

            validate_permissions_for_doctype(dt, for_remove=False)

        except ImportError:

            pass

        frappe.clear_cache(doctype=dt)

        done.append(dt)

    return {"saved": done}
 
 
@frappe.whitelist()

def reset_doctype(doctype):

    """Back to the standard permissions for this document (for ALL roles)."""

    _check()

    frappe.db.delete("Custom DocPerm", {"parent": doctype})

    frappe.clear_cache(doctype=doctype)

    return "ok"
 
 
@frappe.whitelist()

def create_role(name, description=None, copy_from=None):

    _check()

    name = (name or "").strip()

    if not name:

        frappe.throw(_("Role name is required"))

    if frappe.db.exists("Role", name):

        frappe.throw(_("Role {0} already exists").format(name))

    role = frappe.get_doc({"doctype": "Role", "role_name": name, "desk_access": 1})

    if description and frappe.get_meta("Role").has_field("description"):

        role.description = description

    role.insert()

    if copy_from and frappe.db.exists("Role", copy_from):

        dts = set(frappe.get_all("Custom DocPerm", filters={"role": copy_from}, pluck="parent")) \
        | set(frappe.get_all("DocPerm", filters={"role": copy_from}, pluck="parent"))

        for dt in dts:

            table, _rows0 = _rows(dt)

            src = frappe.get_all(table, filters={"parent": dt, "role": copy_from},

                                 fields=["permlevel", "if_owner", "amend"] + TICKS)

            if not src:

                continue

            setup_custom_perms(dt)

            for s in src:

                d = frappe.get_doc(dict(s, doctype="Custom DocPerm", parent=dt, parenttype="DocType",

                                        parentfield="permissions", role=name))

                d.insert(ignore_permissions=True)

            frappe.clear_cache(doctype=dt)

    return role.name
 
 
# ------------------------------------------------------------------ role profiles

# People get Role Profiles; a profile is a group of roles. Permissions stay on the roles.

# v15 / v16: a user can have several profiles (User -> role_profiles). Older: one (User -> role_profile_name).
 
def _desig_profile_field():

    """Designation -> Role Profile field (Link to Role Profile), whatever it is named."""

    for df in frappe.get_meta("Designation").fields:

        if df.fieldtype == "Link" and df.options == "Role Profile":

            return df.fieldname

    return None
 
 
def _profile_users():

    """{profile: set(users)} for enabled system users."""

    meta = frappe.get_meta("User")

    out = {}

    if meta.has_field("role_profiles"):

        child = meta.get_field("role_profiles").options

        link = next((f.fieldname for f in frappe.get_meta(child).fields if f.fieldtype == "Link" and f.options == "Role Profile"), "role_profile")

        rows = frappe.db.sql(f"""select c.`{link}`, c.parent from `tab{child}` c

            join `tabUser` u on u.name = c.parent

            where c.parenttype = 'User' and u.enabled = 1 and u.user_type = 'System User'""")

    else:

        rows = frappe.db.sql("""select role_profile_name, name from `tabUser`

            where ifnull(role_profile_name, '') != '' and enabled = 1 and user_type = 'System User'""")

    for prof, user in rows:

        out.setdefault(prof, set()).add(user)

    return out
 
 
@frappe.whitelist()

def get_profiles():

    _check()

    users = _profile_users()

    profiles = []

    for p in frappe.get_all("Role Profile", pluck="name", order_by="name asc", limit_page_length=0):

        roles = frappe.get_all("Has Role", filters={"parent": p, "parenttype": "Role Profile"}, pluck="role", order_by="idx asc")

        profiles.append({"name": p, "roles": roles, "users": len(users.get(p, ()))})

    desig = {}

    rpf = _desig_profile_field()

    if rpf:

        for d in frappe.get_all("Designation", filters={rpf: ["is", "set"]}, fields=["name", rpf]):

            desig.setdefault(d.get(rpf), []).append(d.name)

    for p in profiles:

        p["designations"] = sorted(desig.get(p["name"], []))

    return {"profiles": profiles, "multi": frappe.get_meta("User").has_field("role_profiles")}
 
 
@frappe.whitelist()

def save_profile_roles(profile, roles):

    """Replace the roles in a Role Profile. Frappe then updates every user with that profile."""

    _check()

    roles = [r for r in dict.fromkeys(frappe.parse_json(roles) or []) if r not in LOCKED_ROLES]

    for r in roles:

        if not frappe.db.exists("Role", r):

            frappe.get_doc({"doctype": "Role", "role_name": r, "desk_access": 1}).insert()

    doc = frappe.get_doc("Role Profile", profile)

    doc.set("roles", [{"role": r} for r in roles])

    doc.save()

    # keep the designations that use this profile in step (their role list is what the People page adds)

    rpf = _desig_profile_field()

    if rpf and frappe.get_meta("Designation").has_field("siq_roles"):

        for dn in frappe.get_all("Designation", filters={rpf: profile}, pluck="name"):

            d = frappe.get_doc("Designation", dn)

            d.set("siq_roles", [{"role": r, "is_primary": 1 if i == 0 else 0} for i, r in enumerate(roles)])

            d.save(ignore_permissions=True)

    return {"profile": doc.name, "roles": roles}
 
 
@frappe.whitelist()

def create_profile(name, roles):

    _check()

    name = (name or "").strip()

    if not name:

        frappe.throw(_("Profile name is required"))

    if frappe.db.exists("Role Profile", name):

        frappe.throw(_("Role profile {0} already exists").format(name))

    roles = [r for r in dict.fromkeys(frappe.parse_json(roles) or []) if r not in LOCKED_ROLES]

    for r in roles:

        if not frappe.db.exists("Role", r):

            frappe.get_doc({"doctype": "Role", "role_name": r, "desk_access": 1}).insert()

    doc = frappe.get_doc({"doctype": "Role Profile", "role_profile": name, "roles": [{"role": r} for r in roles]})

    doc.insert()

    return doc.name
 