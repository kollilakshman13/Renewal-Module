# renewal_module/custom_module/page/saleiq_user_profile/saleiq_user_profile.py

# Server methods for the User profile page. No new doctype:

#   User (names, roles, Block Modules, enabled), Employee (read only + Brands table),

#   Designation Role (roles from designation), Team (read only), Activity Log / Version (activity).

#

# Reading: System Manager or HR Manager. Changing roles, modules, login: System Manager only

# (so nobody can give themselves more roles).
 
import json
 
import frappe

from frappe import _
 
READ = ("System Manager", "HR Manager")

WRITE = ("System Manager",)

AUTO_ROLES = {"All", "Guest", "Administrator", "Desk User"}
 
 
def _can_read():

    frappe.only_for(READ)
 
 
def _has(roles):

    return frappe.session.user == "Administrator" or bool(set(roles) & set(frappe.get_roles()))


def _can_read_others():

    return _has(READ)


# User details a person may change on their own profile (mobile and name need a WRITE role).
# Everything else on the page needs a WRITE role.
SELF_FIELDS = ("language", "time_zone")

ALL_FIELDS = ("first_name", "last_name", "mobile_no") + SELF_FIELDS


def _editable_fields(user):

    if _has(WRITE):

        return ALL_FIELDS

    return SELF_FIELDS if user == frappe.session.user else ()


def _page_ok(page):

    try:

        return bool(frappe.get_doc("Page", page).is_permitted())

    except Exception:

        return False


def _can_read_user(user):

    """Anyone may open their own profile (read-only). Other people's profiles need a READ role."""

    if user and user == frappe.session.user:

        return

    _can_read()


def _can_write():

    frappe.only_for(WRITE)
 
 
def _user(user):

    if not user or not frappe.db.exists("User", user):

        frappe.throw(_("User {0} not found").format(user))

    if user in ("Administrator", "Guest"):

        frappe.throw(_("{0} cannot be managed here").format(user))

    return frappe.get_doc("User", user)
 
 
def _brand_field():

    """Employee -> Brands (Table MultiSelect of User Brand). Found by label, so siq_ or custom_ both work."""

    meta = frappe.get_meta("Employee")

    for df in meta.fields:

        if df.fieldtype == "Table MultiSelect" and (df.label or "").strip().lower() == "brands":

            child = frappe.get_meta(df.options)

            link = next((c.fieldname for c in child.fields if c.fieldtype == "Link" and c.options == "Brand"), None)

            return df.fieldname, df.options, link

    return None, None, None
 
 
def _designation_roles(designation):

    if not designation:

        return []

    return frappe.get_all("Designation Role", filters={"parent": designation, "parenttype": "Designation"},

                          pluck="role", order_by="idx asc")
 
 
def _employee_of(user):

    return frappe.db.get_value("Employee", {"user_id": user, "status": "Active"}, "name") \
    or frappe.db.get_value("Employee", {"user_id": user}, "name")
 
 
def _rp_field():

    """Designation -> Role Profile field (Link to Role Profile), whatever it is named."""

    for df in frappe.get_meta("Designation").fields:

        if df.fieldtype == "Link" and df.options == "Role Profile":

            return df.fieldname

    return None
 
 
def _profile_roles(profile):

    return frappe.get_all("Has Role", filters={"parent": profile, "parenttype": "Role Profile"}, pluck="role", order_by="idx asc")
 
 
def _user_profiles(u):

    """(profiles, link fieldname or None). v15/v16: table role_profiles; older: role_profile_name."""

    if u.meta.has_field("role_profiles"):

        child = u.meta.get_field("role_profiles").options

        link = next((f.fieldname for f in frappe.get_meta(child).fields if f.fieldtype == "Link" and f.options == "Role Profile"), "role_profile")

        return [r.get(link) for r in u.get("role_profiles") if r.get(link)], link

    return ([u.role_profile_name] if u.get("role_profile_name") else []), None
 
 
def _old_designations(emp):

    """Designations this employee had before, from the Employee version history (newest first)."""

    out, events = [], []

    if not emp:

        return out, events

    for v in frappe.get_all("Version", filters={"ref_doctype": "Employee", "docname": emp},

                            fields=["data", "owner", "creation"], order_by="creation desc", limit_page_length=50):

        try:

            data = json.loads(v.data or "{}")

        except Exception:

            continue

        for ch in data.get("changed") or []:

            if len(ch) >= 3 and ch[0] in ("designation", "reports_to"):

                events.append({"field": ch[0], "old": ch[1], "new": ch[2], "by": v.owner, "on": str(v.creation)})

                if ch[0] == "designation" and ch[1] and ch[1] not in out:

                    out.append(ch[1])

    return out, events
 
 
# ------------------------------------------------------------------ read
 
@frappe.whitelist()

def search_users(q=""):

    _can_read()

    q = (q or "").strip()

    flt = {"user_type": "System User", "name": ["not in", ["Administrator", "Guest"]]}

    or_flt = [["full_name", "like", f"%{q}%"], ["name", "like", f"%{q}%"]] if q else None

    users = frappe.get_all("User", filters=flt, or_filters=or_flt, fields=["name", "full_name", "enabled"],

                           order_by="full_name asc", limit_page_length=20)

    desig = dict(frappe.get_all("Employee", filters={"user_id": ["in", [u.name for u in users] or ["-"]]},

                                fields=["user_id", "designation"], as_list=True))

    for u in users:

        u.designation = desig.get(u.name)

    return users
 
 
@frappe.whitelist()

def get_profile(user):

    _can_read_user(user)

    u = _user(user)

    roles = [r.role for r in u.get("roles") if r.role not in AUTO_ROLES]

    blocked = [b.module for b in u.get("block_modules")]
 
    emp_name = _employee_of(user)

    emp, below, sp, brands = None, [], None, []

    cat = None

    d_roles, left, extra = [], [], []

    old_desigs, events = [], []

    bf, bchild, blink = _brand_field()

    if emp_name:

        e = frappe.get_doc("Employee", emp_name)

        emp = {

            "name": e.name, "employee_name": e.employee_name, "designation": e.designation,

            "reports_to": e.reports_to,

            "reports_to_name": frappe.db.get_value("Employee", e.reports_to, "employee_name") if e.reports_to else None,

            "company": e.company, "date_of_joining": str(e.date_of_joining) if e.date_of_joining else None,

        }

        below = frappe.get_all("Employee", filters={"reports_to": e.name, "status": "Active"}, pluck="employee_name",

                               order_by="employee_name asc")

        spd = frappe.db.get_value("Sales Person", {"employee": e.name}, ["name", "parent_sales_person"], as_dict=True)

        sp = spd or None

        if bf and blink:

            brands = [r.get(blink) for r in e.get(bf) if r.get(blink)]

        if e.designation and frappe.get_meta("Designation").has_field("siq_category"):

            cat = frappe.db.get_value("Designation", e.designation, "siq_category")

        d_roles = _designation_roles(e.designation)

        old_desigs, events = _old_designations(e.name)
 
    old_roles = set()

    for d in old_desigs:

        if d != (emp or {}).get("designation"):

            old_roles.update(_designation_roles(d))

    for r in roles:

        if r in d_roles:

            continue

        (left if r in old_roles else extra).append(r)
 
    # all roles for the picker + suggestions (roles used by designations of the same category)

    all_roles = frappe.get_all("Role", filters={"disabled": 0, "name": ["not in", list(AUTO_ROLES)]},

                               pluck="name", order_by="name asc")

    suggested = []

    if cat:

        same = frappe.get_all("Designation", filters={"siq_category": cat}, pluck="name")

        if same:

            suggested = sorted(set(frappe.get_all("Designation Role", filters={"parent": ["in", same], "parenttype": "Designation"},

                                                  pluck="role")))
 
    modules = frappe.get_all("Module Def", pluck="name", order_by="name asc")
 
    teams = _teams_of(user, emp_name)

    shared = frappe.db.count("DocShare", {"user": user})
 
    activity = []

    for a in frappe.get_all("Activity Log", filters={"user": user, "operation": ["in", ["Login", "Logout"]]},

                            fields=["operation", "status", "ip_address", "creation"], order_by="creation desc",

                            limit_page_length=8):

        activity.append({"title": a.operation + ("" if (a.status or "Success") == "Success" else " (failed)"),

                         "sub": a.ip_address or "", "on": str(a.creation)})

    for ev in events[:8]:

        if ev["field"] == "designation":

            activity.append({"title": "Designation changed", "sub": f"{ev['old'] or '—'} → {ev['new'] or '—'} · by {ev['by']}", "on": ev["on"]})

        else:

            o = frappe.db.get_value("Employee", ev["old"], "employee_name") if ev["old"] else "no one"

            n = frappe.db.get_value("Employee", ev["new"], "employee_name") if ev["new"] else "no one"

            activity.append({"title": "Reports to changed", "sub": f"{o} → {n} · by {ev['by']}", "on": ev["on"]})

    activity.sort(key=lambda x: x["on"], reverse=True)
 
    # role profiles: from designation, extra ones, and where each role comes from

    rpf = _rp_field()

    desig_profile = frappe.db.get_value("Designation", emp["designation"], rpf) if (emp and emp.get("designation") and rpf) else None

    have_profiles, _link = _user_profiles(u)

    all_profiles = [{"name": p, "roles": _profile_roles(p)} for p in frappe.get_all("Role Profile", pluck="name", order_by="name asc", limit_page_length=0)]

    pr = {p["name"]: p["roles"] for p in all_profiles}

    role_from = {}

    for p in have_profiles:

        for r in pr.get(p, []):

            role_from.setdefault(r, []).append(p)

    loose = [r for r in roles if r not in role_from]
 
    return {

        "desig_profile": desig_profile, "profiles": have_profiles, "all_profiles": all_profiles,

        "multi": u.meta.has_field("role_profiles"), "role_from": role_from, "loose_roles": loose,

        "user": {"name": u.name, "first_name": u.first_name, "last_name": u.last_name, "full_name": u.full_name,

                 "mobile_no": u.mobile_no, "language": u.language, "time_zone": u.time_zone,

                 "enabled": u.enabled, "last_login": str(u.last_login) if u.last_login else None,

                 "user_image": u.user_image},

        "employee": emp, "below": below, "sales_person": sp, "category": cat,

        "designation_roles": d_roles, "extra_roles": extra, "left_roles": left,

        "all_roles": all_roles, "suggested_roles": suggested,

        "modules": modules, "blocked": blocked,

        "brands": brands, "brand_field": bool(bf and blink),

        "all_brands": frappe.get_all("Brand", pluck="name", order_by="name asc"),

        "teams": teams, "shared": shared, "activity": activity[:12],

        "can_write": _has(WRITE),

        "can_switch": _can_read_others(),

        "editable": list(_editable_fields(user)),

        # choices for the details form, from the system instead of free text
        "languages": frappe.get_all("Language", filters={"enabled": 1}, fields=["name", "language_name"],
                                    order_by="language_name asc", limit_page_length=0),

        "time_zones": _time_zones(),

        # links shown only when the viewer can open them
        "links": {"people": _page_ok("saleiq-people"), "teams": _page_ok("saleiq-team")
                  and bool(frappe.has_permission("Team", "read") or _has(READ))},

        "me": frappe.session.user,

    }
 
 
def _time_zones():

    from frappe.utils.momentjs import get_all_timezones

    return get_all_timezones()


def _teams_of(user, emp):

    """Teams the person is in: as lead, added by hand, or below the lead of a team that follows the reporting line."""

    try:

        from renewal_module.custom_module.page.saleiq_team.saleiq_team import _fields

        F = _fields()

    except Exception:

        return []

    teams = frappe.get_all("Team", filters={"is_active": 1},

                           fields=["name", "team_name", "parent_team", F.type, F.lead, F.follow], limit_page_length=0)

    hand = set(frappe.get_all(F.child, filters={"parenttype": "Team", "parentfield": "team_members", F.user: user},

                              pluck="parent"))

    chain = []

    p, n = (frappe.db.get_value("Employee", emp, "reports_to") if emp else None), 0

    while p and n < 60:

        chain.append(p)

        p = frappe.db.get_value("Employee", p, "reports_to")

        n += 1

    out = []

    for t in teams:

        how = None

        if emp and t.get(F.lead) == emp:

            how = "Lead"

        elif t.name in hand:

            how = "Added by hand"

        elif t.get(F.follow) and t.get(F.lead) and t.get(F.lead) in chain:

            how = "Reports to lead"

        if how:

            out.append({"name": t.name, "team_name": t.team_name, "type": t.get(F.type), "parent_team": t.parent_team,

                        "lead_name": frappe.db.get_value("Employee", t.get(F.lead), "employee_name") if t.get(F.lead) else None,

                        "how": how})

    return out
 
 
# ------------------------------------------------------------------ write
 
@frappe.whitelist()

def save_details(user, data):

    allowed = _editable_fields(user)

    if not allowed:

        raise frappe.PermissionError

    u = _user(user)

    d = frappe._dict(frappe.parse_json(data))

    blocked = [f for f in d if f in ALL_FIELDS and f not in allowed and (d.get(f) or None) != (u.get(f) or None)]

    if blocked:

        frappe.throw(_("Only a System Manager can change: {0}").format(", ".join(blocked)), frappe.PermissionError)

    if "first_name" in allowed and "first_name" in d and not (d.first_name or "").strip():

        frappe.throw(_("First name is required"))

    if d.get("language") and not frappe.db.exists("Language", {"name": d.language, "enabled": 1}):

        frappe.throw(_("Unknown language {0}").format(d.language))

    if d.get("time_zone") and d.time_zone not in _time_zones():

        frappe.throw(_("Unknown time zone {0}").format(d.time_zone))

    for f in allowed:

        if f in d:

            u.set(f, (d.get(f) or "").strip() or None)

    u.save()

    return "ok"
 
 
@frappe.whitelist()

def add_roles(user, roles):

    _can_write()

    u = _user(user)

    roles = [r for r in (frappe.parse_json(roles) or []) if r not in AUTO_ROLES and frappe.db.exists("Role", r)]

    if roles:

        u.add_roles(*roles)

    return {"added": len(roles)}
 
 
@frappe.whitelist()

def remove_role(user, role):

    _can_write()

    u = _user(user)

    emp = _employee_of(user)

    desig = frappe.db.get_value("Employee", emp, "designation") if emp else None

    if role in _designation_roles(desig):

        frappe.throw(_("{0} comes from the designation {1}. Change it on the Designations page.").format(role, desig))

    if user == frappe.session.user and role == "System Manager":

        frappe.throw(_("You cannot remove System Manager from yourself"))

    u.remove_roles(role)

    return "ok"
 
 
@frappe.whitelist()

def set_module(user, module, on):

    _can_write()

    u = _user(user)

    on = str(on) in ("1", "true", "True")

    rows = [b for b in u.get("block_modules") if b.module != module]

    u.set("block_modules", rows)

    if not on:

        u.append("block_modules", {"module": module})

    u.save()

    return "ok"
 
 
@frappe.whitelist()

def set_brands(user, brands):

    """brands = [] means All brands."""

    _can_write()

    _user(user)

    bf, bchild, blink = _brand_field()

    if not (bf and blink):

        frappe.throw(_("Employee has no Brands field (Table MultiSelect of User Brand)"))

    emp = _employee_of(user)

    if not emp:

        frappe.throw(_("{0} has no Employee record, so brands cannot be saved").format(user))

    brands = [b for b in (frappe.parse_json(brands) or []) if frappe.db.exists("Brand", b)]

    e = frappe.get_doc("Employee", emp)

    e.set(bf, [{blink: b} for b in dict.fromkeys(brands)])

    e.flags.siq_synced = True          # People page hook: nothing to sync for a brand change

    e.save()

    return "ok"
 
 
@frappe.whitelist()

def set_enabled(user, enabled):

    _can_write()

    u = _user(user)

    enabled = 1 if str(enabled) in ("1", "true", "True") else 0

    if user == frappe.session.user and not enabled:

        frappe.throw(_("You cannot disable your own login"))

    u.enabled = enabled

    u.save()

    return "ok"
 
 
@frappe.whitelist()

def reset_password(user):

    _can_write()

    u = _user(user)

    u.reset_password(send_email=True)

    return "ok"
 
 
# ------------------------------------------------------------------ role profiles
 
@frappe.whitelist()

def add_profiles(user, profiles):

    """Give the user extra role profiles (v15/v16). Frappe then sets the roles of all their profiles."""

    _can_write()

    u = _user(user)

    have, link = _user_profiles(u)

    new = [p for p in (frappe.parse_json(profiles) or []) if p not in have and frappe.db.exists("Role Profile", p)]

    if not new:

        return {"added": 0}

    if link:

        u.set("role_profiles", [{link: p} for p in have + new])

    else:

        if have:

            frappe.throw(_("This site allows one role profile per user. Change the designation's profile instead."))

        u.role_profile_name = new[0]

    u.save()

    return {"added": len(new)}
 
 
@frappe.whitelist()

def remove_profile(user, profile):

    _can_write()

    u = _user(user)

    emp = _employee_of(user)

    rpf = _rp_field()

    desig = frappe.db.get_value("Employee", emp, "designation") if emp else None

    if desig and rpf and frappe.db.get_value("Designation", desig, rpf) == profile:

        frappe.throw(_("{0} comes from the designation {1}. Change it on the Designations or People page.").format(profile, desig))

    have, link = _user_profiles(u)

    if profile not in have:

        return "ok"

    if link:

        u.set("role_profiles", [{link: p} for p in have if p != profile])

    else:

        u.role_profile_name = None

    u.save()

    return "ok"
 