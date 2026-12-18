# renewal_module/custom_module/page/saleiq_people/saleiq_people.py

# Server methods for the People page. No new doctype: it reads and saves Employee, Sales Person and User.
 
import frappe

from frappe import _
 
ALLOWED = ("System Manager", "HR Manager")

API = "renewal_module.custom_module.page.saleiq_people.saleiq_people"
 
 
def _check():

    # The page has these roles too; the API checks again so a direct call cannot bypass the page.

    frappe.only_for(ALLOWED)
 
 
# ------------------------------------------------------------------ read
 
@frappe.whitelist()

def get_people():

    _check()

    emps = frappe.get_all(

        "Employee",

        filters={"status": "Active"},

        fields=["name", "employee_name", "designation", "department", "reports_to", "user_id", "company"],

        order_by="employee_name asc",

        limit_page_length=0,

    )
 
    # Sales Person linked to each employee (one query)

    sps = frappe.get_all(

        "Sales Person",

        filters={"employee": ["is", "set"]},

        fields=["name", "employee", "parent_sales_person", "enabled"],

        limit_page_length=0,

    )

    sp_by_emp = {s.employee: s for s in sps}
 
    # login status (one query)

    users = [e.user_id for e in emps if e.user_id]

    enabled = {}

    if users:

        for u in frappe.get_all("User", filters={"name": ["in", users]}, fields=["name", "enabled"], limit_page_length=0):

            enabled[u.name] = u.enabled
 
    for e in emps:

        sp = sp_by_emp.get(e.name)

        e.sales_person = sp.name if sp else None

        e.sales_parent = sp.parent_sales_person if sp else None

        e.user_enabled = enabled.get(e.user_id) if e.user_id else None

    return emps
 
 
@frappe.whitelist()

def get_form_options():

    _check()

    desigs = frappe.get_all(

        "Designation",

        fields=["name", "siq_category", "siq_parent_designation"] + ([_rp_field()] if _rp_field() else []),

        order_by="name asc",

        limit_page_length=0,

    )

    rpf = _rp_field()

    for d in desigs:

        d.role_profile = d.pop(rpf, None) if rpf else None

    roles = frappe.get_all(

        "Designation Role",

        filters={"parenttype": "Designation"},

        fields=["parent", "role"],

        order_by="parent asc, idx asc",

        limit_page_length=0,

    )

    by = {d.name: d for d in desigs}

    for d in desigs:

        d.roles = []

    for r in roles:

        if r.parent in by:

            by[r.parent].roles.append(r.role)
 
    field = frappe.get_meta("Designation").get_field("siq_category")

    categories = [c for c in ((field.options if field else "") or "").split("\n") if c]

    companies = frappe.get_all("Company", pluck="name", order_by="name asc")

    genders = frappe.get_all("Gender", pluck="name", order_by="name asc")

    return {

        "designations": desigs,

        "categories": categories,

        "companies": companies,

        "default_company": frappe.defaults.get_user_default("Company") or (companies[0] if companies else None),

        "genders": genders,

    }
 
 
# ------------------------------------------------------------------ helpers
 
def _designation_roles(designation):

    if not designation:

        return []

    return frappe.get_all(

        "Designation Role",

        filters={"parent": designation, "parenttype": "Designation"},

        pluck="role",

        order_by="idx asc",

    )
 
 
def _rp_field():

    """Designation -> Role Profile field (Link to Role Profile), whatever it is named."""

    for df in frappe.get_meta("Designation").fields:

        if df.fieldtype == "Link" and df.options == "Role Profile":

            return df.fieldname

    return None
 
 
def _designation_profile(designation):

    f = _rp_field()

    return frappe.db.get_value("Designation", designation, f) if (f and designation) else None
 
 
def _user_profiles(user):

    """Role profiles on a User doc: v15/v16 table role_profiles, older single role_profile_name."""

    if user.meta.has_field("role_profiles"):

        child = user.meta.get_field("role_profiles").options

        link = next((f.fieldname for f in frappe.get_meta(child).fields if f.fieldtype == "Link" and f.options == "Role Profile"), "role_profile")

        return [r.get(link) for r in user.get("role_profiles") if r.get(link)], link

    return ([user.role_profile_name] if user.get("role_profile_name") else []), None
 
 
def _set_user_profile(user, new_profile, old_profile=None):

    """Give the user the designation's profile (and drop the old designation's profile). Frappe then

    sets the user's roles to the roles of all their profiles. Returns a message or None."""

    have, link = _user_profiles(user)

    if user.meta.has_field("role_profiles"):

        keep = [p for p in have if p != old_profile or p == new_profile]

        if new_profile and new_profile not in keep:

            keep.append(new_profile)

        if keep == have:

            return None

        user.set("role_profiles", [{link: p} for p in keep])

        user.save(ignore_permissions=True)

        return _("Role profiles now: {0}").format(", ".join(keep) or "none")

    if (user.get("role_profile_name") or None) == new_profile:

        return None

    user.role_profile_name = new_profile

    user.save(ignore_permissions=True)

    return _("Role profile set to {0}").format(new_profile)
 
 
def _loop_check(employee, reports_to):

    """Raise if reports_to is the employee or anyone below them."""

    p, n = reports_to, 0

    while p and n < 60:

        if p == employee:

            frappe.throw(_("{0} cannot report to themselves or to someone below them").format(employee))

        p = frappe.db.get_value("Employee", p, "reports_to")

        n += 1
 
 
def sync_roles(employee_doc):

    """Designation with a Role Profile: give the login that profile (Frappe then sets its roles).

    Designation without one: add its roles, never remove (old behaviour).

    Returns (added, left, profile_msg); left = roles the login has from an old designation."""

    uid = employee_doc.get("user_id")

    if not uid or uid in ("Administrator", "Guest") or not frappe.db.exists("User", uid):

        return [], [], None

    user = frappe.get_doc("User", uid)

    before = employee_doc.get_doc_before_save() if hasattr(employee_doc, "get_doc_before_save") else None

    new_profile = _designation_profile(employee_doc.designation)

    if new_profile:

        old_profile = _designation_profile(before.designation) if (before and before.designation != employee_doc.designation) else None

        return [], [], _set_user_profile(user, new_profile, old_profile)

    # designation without a role profile: old behaviour, add its roles

    want = [r for r in _designation_roles(employee_doc.designation) if frappe.db.exists("Role", r)]

    have = {r.role for r in user.get("roles")}

    missing = [r for r in want if r not in have]

    if missing:

        user.add_roles(*missing)

    left = []

    if before and before.designation and before.designation != employee_doc.designation:

        left = [r for r in _designation_roles(before.designation) if r in have and r not in want]

    return missing, left, None
 
 
def sync_sales_person(employee_doc):

    """Keep Sales Person -> Parent in step with Employee -> Reports to (only for employees that have a Sales Person)."""

    sp = frappe.db.get_value("Sales Person", {"employee": employee_doc.name}, "name")

    if not sp:

        return None

    if not employee_doc.reports_to:

        return _("{0}: no manager, Sales Person parent left as it is").format(sp)

    parent_sp = frappe.db.get_value("Sales Person", {"employee": employee_doc.reports_to}, "name")

    if not parent_sp:

        return _("{0} has no Sales Person, so the Sales Person tree was not changed").format(employee_doc.reports_to)

    if frappe.db.get_value("Sales Person", sp, "parent_sales_person") == parent_sp:

        return None

    if not frappe.db.get_value("Sales Person", parent_sp, "is_group"):

        try:

            frappe.db.set_value("Sales Person", parent_sp, "is_group", 1)

        except Exception:

            return _("Could not make {0} a group in the Sales Person tree").format(parent_sp)

    doc = frappe.get_doc("Sales Person", sp)

    doc.parent_sales_person = parent_sp

    doc.save()

    return None
 
 
def _after_employee_change(emp):

    msgs = []

    added, left, profile_msg = sync_roles(emp)

    if profile_msg:

        msgs.append(profile_msg)

    if added:

        msgs.append(_("Login roles added: {0}").format(", ".join(added)))

    if left:

        msgs.append(_("Still on the login from the old designation: {0}. Remove them on the profile if no longer needed.").format(", ".join(left)))

    sp_msg = sync_sales_person(emp)

    if sp_msg:

        msgs.append(sp_msg)

    return msgs
 
 
# ------------------------------------------------------------------ write
 
@frappe.whitelist()

def save_person(name, designation=None, reports_to=None):

    """Change designation and/or manager of an existing employee."""

    _check()

    emp = frappe.get_doc("Employee", name)

    reports_to = reports_to or None

    if reports_to:

        if not frappe.db.exists("Employee", reports_to):

            frappe.throw(_("Employee {0} does not exist").format(reports_to))

        _loop_check(name, reports_to)

    if designation and not frappe.db.exists("Designation", designation):

        frappe.throw(_("Designation {0} does not exist").format(designation))

    emp.designation = designation or None

    emp.reports_to = reports_to

    emp.flags.siq_synced = True          # the doc_events hook below should not run the sync twice

    emp.save()

    return {"name": emp.name, "messages": _after_employee_change(emp)}
 
 
@frappe.whitelist()

def move_person(name, reports_to=None):

    """Drag-and-drop: change only whom the employee reports to."""

    _check()

    designation = frappe.db.get_value("Employee", name, "designation")

    return save_person(name, designation, reports_to)
 
 
@frappe.whitelist()

def add_person(data):

    """Create Employee, optionally the User (login) and the Sales Person."""

    _check()

    d = frappe._dict(frappe.parse_json(data))

    for f, label in (("first_name", "First name"), ("gender", "Gender"), ("date_of_birth", "Date of birth"),

                     ("date_of_joining", "Date of joining"), ("company", "Company"), ("designation", "Designation")):

        if not d.get(f):

            frappe.throw(_("{0} is required").format(label))

    if d.reports_to and not frappe.db.exists("Employee", d.reports_to):

        frappe.throw(_("Employee {0} does not exist").format(d.reports_to))
 
    email = (d.email or "").strip().lower()

    if d.create_login:

        if not email:

            frappe.throw(_("Enter a work email to create the login"))

        if frappe.db.exists("User", email):

            frappe.throw(_("A login with {0} already exists").format(email))
 
    emp = frappe.new_doc("Employee")

    emp.first_name = d.first_name.strip()

    emp.last_name = (d.last_name or "").strip()

    emp.gender = d.gender

    emp.date_of_birth = d.date_of_birth

    emp.date_of_joining = d.date_of_joining

    emp.company = d.company

    emp.designation = d.designation

    emp.reports_to = d.reports_to or None

    emp.status = "Active"

    if email:

        emp.company_email = email

    emp.flags.siq_synced = True

    emp.insert()
 
    messages = []

    if d.create_login:

        user = frappe.get_doc({

            "doctype": "User",

            "email": email,

            "first_name": emp.first_name,

            "last_name": emp.last_name,

            "user_type": "System User",

            "send_welcome_email": 1,

        })

        user.insert()

        prof = _designation_profile(emp.designation)

        if prof:

            _set_user_profile(frappe.get_doc("User", user.name), prof)

        emp.user_id = user.name

        emp.flags.siq_synced = True

        emp.save()

        messages.append(_("Login created for {0}; invite email sent").format(email))
 
    if d.create_sales_person:

        parent_sp = frappe.db.get_value("Sales Person", {"employee": emp.reports_to}, "name") if emp.reports_to else None

        if parent_sp and not frappe.db.get_value("Sales Person", parent_sp, "is_group"):

            frappe.db.set_value("Sales Person", parent_sp, "is_group", 1)

        root = frappe.db.get_value("Sales Person", [["is_group", "=", 1], ["parent_sales_person", "is", "not set"]], "name")

        sp = frappe.get_doc({

            "doctype": "Sales Person",

            "sales_person_name": emp.employee_name or emp.first_name,

            "employee": emp.name,

            "parent_sales_person": parent_sp or root,

            "is_group": 0,

            "enabled": 1,

        })

        sp.insert()

        messages.append(_("Sales Person {0} created under {1}").format(sp.name, parent_sp or root))
 
    messages += _after_employee_change(emp)

    return {"name": emp.name, "messages": messages}
 
 
# ------------------------------------------------------------------ hook (Employee saved anywhere, e.g. in Desk)
 
def on_employee_update(doc, method=None):

    """hooks.py: doc_events = {"Employee": {"on_update": "<API>.on_employee_update"}}"""

    if doc.flags.get("siq_synced"):

        return

    try:

        _after_employee_change(doc)

    except Exception:

        frappe.log_error(frappe.get_traceback(), "SaleIQ: role / sales person sync failed for " + doc.name)
 