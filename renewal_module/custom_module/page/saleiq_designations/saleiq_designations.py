# renewal_module/custom_module/page/saleiq_designations/saleiq_designations.py

# Server methods for the Designations page.
 
import frappe

from frappe import _

from frappe.utils import flt
 
ALLOWED = ("System Manager", "HR Manager")
 
 
def _check():

    # The page has these roles too; the API checks again so a direct call cannot bypass the page.

    frappe.only_for(ALLOWED)
 
 
def _rp_field():

    """Designation -> Role Profile field (Link to Role Profile). Found by type, so siq_ or custom_ both work."""

    for df in frappe.get_meta("Designation").fields:

        if df.fieldtype == "Link" and df.options == "Role Profile":

            return df.fieldname

    return None
 
 
def _profile_roles(profile):

    if not profile:

        return []

    return frappe.get_all("Has Role", filters={"parent": profile, "parenttype": "Role Profile"}, pluck="role", order_by="idx asc")
 
 
@frappe.whitelist()

def get_designations():

    _check()

    rows = frappe.get_all(

        "Designation",

        fields=[

            "name", "siq_category", "siq_parent_designation", "siq_is_head",

            "siq_approval_limit", "siq_acc_own", "siq_acc_reports_to",

            "siq_acc_team", "siq_acc_global",

        ] + ([_rp_field()] if _rp_field() else []),

        order_by="name asc",

        limit_page_length=0,

    )
 
    # One query per child table, then group in Python (no query per designation).

    roles = frappe.get_all(

        "Designation Role",

        filters={"parenttype": "Designation"},

        fields=["parent", "role", "idx"],

        order_by="parent asc, idx asc",

        limit_page_length=0,

    )

    brands = frappe.get_all(

        "Designation Brand",

        filters={"parenttype": "Designation"},

        fields=["parent", "brand"],

        order_by="parent asc, idx asc",

        limit_page_length=0,

    )
 
    rpf = _rp_field()

    by_name = {r.name: r for r in rows}

    for r in rows:

        r.role_profile = r.pop(rpf, None) if rpf else None

        r.roles = []

        r.brands = []

        r.employees = 0

    for x in roles:

        if x.parent in by_name:

            by_name[x.parent].roles.append(x.role)

    for x in brands:

        if x.parent in by_name:

            by_name[x.parent].brands.append(x.brand)
 
    # Active employees per designation (shown in the details panel).

    counts = frappe.db.sql(

        """select designation, count(name) as n

           from `tabEmployee`

           where status = 'Active' and ifnull(designation, '') != ''

           group by designation""",

        as_dict=True,

    )

    for c in counts:

        if c.designation in by_name:

            by_name[c.designation].employees = c.n
 
    return rows
 
 
@frappe.whitelist()

def get_form_options():

    _check()

    roles = frappe.get_all(

        "Role",

        filters={"disabled": 0, "name": ["not in", ["Administrator", "Guest", "All", "Desk User"]]},

        pluck="name",

        order_by="name asc",

        limit_page_length=0,

    )

    brands = frappe.get_all("Brand", pluck="name", order_by="name asc", limit_page_length=0)

    field = frappe.get_meta("Designation").get_field("siq_category")

    categories = [c for c in ((field.options if field else "") or "").split("\n") if c]

    profiles = [{"name": p, "roles": _profile_roles(p)}

                for p in frappe.get_all("Role Profile", pluck="name", order_by="name asc", limit_page_length=0)]

    return {"roles": roles, "brands": brands, "categories": categories, "profiles": profiles,

            "has_profile_field": bool(_rp_field())}
 
 
@frappe.whitelist()

def save_designation(data):

    _check()

    d = frappe._dict(frappe.parse_json(data))
 
    rpf = _rp_field()

    if not rpf:

        frappe.throw(_("Add the Role Profile field to Designation first (Link to Role Profile)"))

    profile = (d.role_profile or "").strip()

    if not profile:

        frappe.throw(_("Pick a role profile"))

    if not frappe.db.exists("Role Profile", profile):

        frappe.throw(_("Role profile {0} does not exist").format(profile))

    # The old role list is kept in step with the profile, so the People page keeps adding the right roles.

    roles = _profile_roles(profile)
 
    limit = flt(d.limit)

    if limit < 0 or limit > 100:

        frappe.throw(_("Approval limit must be between 0 and 100"))
 
    if d.is_new:

        new_name = (d.designation_name or "").strip()

        if not new_name:

            frappe.throw(_("Enter a designation name"))

        if frappe.db.exists("Designation", new_name):

            frappe.throw(_("{0} already exists").format(new_name))

        doc = frappe.new_doc("Designation")

        doc.designation_name = new_name

    else:

        doc = frappe.get_doc("Designation", d.name)
 
    parent = d.parent or None

    if parent:

        if not frappe.db.exists("Designation", parent):

            frappe.throw(_("Reports-to designation {0} does not exist").format(parent))

        if not d.is_new:

            # stop loops: the new parent must not be this designation or anything below it

            p, n = parent, 0

            while p and n < 50:

                if p == doc.name:

                    frappe.throw(_("{0} cannot report to itself or to a designation below it").format(doc.name))

                p = frappe.db.get_value("Designation", p, "siq_parent_designation")

                n += 1
 
    acc = d.acc or {}

    doc.siq_category = d.category or None

    doc.siq_parent_designation = parent

    doc.siq_is_head = 1 if d.is_head else 0

    doc.siq_approval_limit = limit

    doc.siq_acc_own = 1 if acc.get("own") else 0

    doc.siq_acc_reports_to = 1 if acc.get("reports_to") else 0

    doc.siq_acc_team = 1 if acc.get("team") else 0

    doc.siq_acc_global = 1 if acc.get("global") else 0

    doc.set(rpf, profile)

    doc.set("siq_roles", [{"role": r, "is_primary": 1 if i == 0 else 0} for i, r in enumerate(roles)])

    # Brand access is set per person on the User profile, not here. Only touch brands if a caller sends them.

    if "brands" in d:

        doc.set("siq_brands", [{"brand": b} for b in (d.brands or []) if b])
 
    above = d.insert_above if d.is_new else None

    if above:

        if not frappe.db.exists("Designation", above):

            frappe.throw(_("Designation {0} does not exist").format(above))

        if parent:

            _loop_check(above, parent)   # the new one cannot sit below the designation it goes above
 
    if d.is_new:

        doc.insert()

    else:

        doc.save()
 
    if above:

        # "Add above": the existing designation now reports to the new one

        below_doc = frappe.get_doc("Designation", above)

        below_doc.siq_parent_designation = doc.name

        below_doc.save()

    return doc.name
 
 
def _loop_check(name, parent):

    """Raise if `parent` is `name` itself or any designation below it."""

    p, n = parent, 0

    while p and n < 50:

        if p == name:

            frappe.throw(_("{0} cannot report to itself or to a designation below it").format(name))

        p = frappe.db.get_value("Designation", p, "siq_parent_designation")

        n += 1
 
 
@frappe.whitelist()

def move_designation(name, parent=None):

    """Drag-and-drop: change only who this designation reports to."""

    _check()

    if not frappe.db.exists("Designation", name):

        frappe.throw(_("Designation {0} does not exist").format(name))

    parent = parent or None

    if parent:

        if not frappe.db.exists("Designation", parent):

            frappe.throw(_("Reports-to designation {0} does not exist").format(parent))

        _loop_check(name, parent)

    doc = frappe.get_doc("Designation", name)

    old = doc.siq_parent_designation

    doc.siq_parent_designation = parent

    doc.save()

    return {"name": name, "old_parent": old, "parent": parent}
 
 
@frappe.whitelist()

def delete_designation(name):

    """Delete only when no active employee holds it. Designations below it move up one level."""

    _check()

    if not frappe.db.exists("Designation", name):

        frappe.throw(_("Designation {0} does not exist").format(name))

    n = frappe.db.count("Employee", {"designation": name, "status": "Active"})

    if n:

        frappe.throw(_("{0} active employee(s) still have {1}. Change their designation first.").format(n, name))
 
    parent = frappe.db.get_value("Designation", name, "siq_parent_designation")

    below = frappe.get_all("Designation", filters={"siq_parent_designation": name}, pluck="name")

    for k in below:

        child = frappe.get_doc("Designation", k)

        child.siq_parent_designation = parent

        child.save()
 
    # delete_doc also refuses if other documents (old employees, job openings...) still link to it

    frappe.delete_doc("Designation", name)

    return {"moved_up": below, "to": parent}
 