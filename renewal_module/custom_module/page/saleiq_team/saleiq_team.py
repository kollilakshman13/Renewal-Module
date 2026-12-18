# renewal_module/custom_module/page/saleiq_team/saleiq_team.py

# Server methods for the Teams page. Works on your existing Team doctype (tree) and its Team Members table.

# Field names are found by their labels, so it works whether the fields are named siq_... or custom_...

#

# Membership:

#   - Team Members rows = people added by hand (with Role in Team, Is Primary, Can Read / Write / Share).

#   - If "Follow the reporting line" is ticked, everyone below the Team Lead (Employee -> Reports to)

#     is also a member. They are worked out live and are NOT saved in Team Members.
 
import frappe

from frappe import _
 
ALLOWED = ("System Manager", "HR Manager")
 
 
def _can(ptype="read"):

    """System Manager / HR Manager can do everything. Anyone else needs that permission on the Team doctype
    (Role Permission Manager), e.g. Sales Manager with Read sees the page but cannot change teams."""

    if frappe.session.user == "Administrator" or set(ALLOWED) & set(frappe.get_roles()):

        return True

    return bool(frappe.has_permission("Team", ptype))


def _check(ptype="read"):

    if not _can(ptype):

        frappe.throw(_("You need {0} permission on Team for this").format(_(ptype.title())), frappe.PermissionError)
 
 
# ------------------------------------------------------------------ field names
 
def _find(meta, label=None, prefix=None, link=None):

    for df in meta.fields:

        lb = (df.label or "").strip().lower()

        if label and lb == label:

            return df.fieldname

    for df in meta.fields:

        lb = (df.label or "").strip().lower()

        if prefix and lb.startswith(prefix):

            return df.fieldname

    if link:

        for df in meta.fields:

            if df.fieldtype == "Link" and df.options == link:

                return df.fieldname

    return None
 
 
def _fields():

    tm = frappe.get_meta("Team")

    tf = tm.get_field("team_members")

    if not tf:

        frappe.throw(_("Team has no team_members table"))

    child = tf.options

    cm = frappe.get_meta(child)

    f = frappe._dict(

        type=_find(tm, label="team type", prefix="team type"),

        lead=_find(tm, label="team lead", link="Employee"),

        lead_name=_find(tm, label="team lead name"),

        follow=_find(tm, prefix="follow"),

        child=child,

        user=_find(cm, label="user", link="User"),

        role=_find(cm, prefix="role"),

        primary=_find(cm, prefix="is prim"),

        read=_find(cm, prefix="can re"),

        write=_find(cm, prefix="can w"),

        share=_find(cm, prefix="can sh"),

    )

    missing = [lb for k, lb in (("type", "Team Type"), ("lead", "Team Lead"), ("follow", "Follow the reporting line"),

                                ("user", "User (in Team Members)")) if not f[k]]

    if missing:

        frappe.throw(_("Team is missing these fields: {0}").format(", ".join(missing)))

    f.type_options = [o for o in ((tm.get_field(f.type).options or "").split("\n")) if o]

    f.role_options = [o for o in ((cm.get_field(f.role).options or "").split("\n")) if o] if f.role else []

    return f
 
 
# ------------------------------------------------------------------ read
 
@frappe.whitelist()

def get_data():

    _check()

    F = _fields()

    tfields = ["name", "team_name", "is_active", "description", "parent_team", "is_group", "lft", F.type, F.lead, F.follow]

    teams = frappe.get_all("Team", fields=tfields, order_by="lft asc", limit_page_length=0)

    for t in teams:

        t.type = t.pop(F.type, None) or ""

        t.lead = t.pop(F.lead, None) or ""

        t.follow = 1 if t.pop(F.follow, None) else 0

        t.members = []

        t.additional = []

    by = {t.name: t for t in teams}
 
    # hand-added members

    keys = [("user", F.user), ("role", F.role), ("is_primary", F.primary), ("can_read", F.read),

            ("can_write", F.write), ("can_share", F.share)]

    mfields = ["name", "parent", "idx"] + [fn for _k, fn in keys if fn]

    rows = frappe.get_all(F.child, filters={"parenttype": "Team", "parentfield": "team_members"},

                          fields=mfields, order_by="parent asc, idx asc", limit_page_length=0)

    member_users = set()

    for r in rows:

        if r.parent not in by:

            continue

        m = {"row": r.name}

        for k, fn in keys:

            m[k] = r.get(fn) if fn else None

        by[r.parent].members.append(m)

        if m["user"]:

            member_users.add(m["user"])
 
    # Additional Teams (shown read-only on the page)

    af = frappe.get_meta("Team").get_field("additional_teams")

    if af and af.options:

        am = frappe.get_meta(af.options)

        lf = _find(am, link="Team")

        if lf:

            for r in frappe.get_all(af.options, filters={"parenttype": "Team", "parentfield": "additional_teams"},

                                    fields=["parent", lf], limit_page_length=0):

                if r.parent in by and r.get(lf):

                    by[r.parent].additional.append(r.get(lf))
 
    people = frappe.get_all("Employee", filters={"status": "Active"},

                            fields=["name", "employee_name", "designation", "reports_to", "user_id"],

                            order_by="employee_name asc", limit_page_length=0)

    # Parent team names, so "part of X" still reads well when X itself is not shown
    names = {t.name: t.team_name for t in teams}

    for t in teams:

        t.parent_team_name = names.get(t.parent_team) or t.parent_team or ""

    # Users who cannot edit teams see only their own teams (see _scope)
    scoped = not _can("write")

    if scoped:

        teams, people = _scope(teams, people)

        member_users = {m["user"] for t in teams for m in t.members if m["user"]}

    users = {}

    if member_users:

        for u in frappe.get_all("User", filters={"name": ["in", list(member_users)]}, fields=["name", "full_name"],

                                limit_page_length=0):

            users[u.name] = u.full_name or u.name
 
    cats = {}

    if frappe.get_meta("Designation").has_field("siq_category"):

        cats = dict(frappe.get_all("Designation", fields=["name", "siq_category"], as_list=True))
 
    return {

        "teams": teams,

        "people": people,

        "users": users,

        "categories": cats,

        "type_options": F.type_options,

        "role_options": F.role_options,

        "has": {"role": bool(F.role), "is_primary": bool(F.primary), "can_read": bool(F.read),

                "can_write": bool(F.write), "can_share": bool(F.share)},

        "can": {"create": _can("create"), "write": _can("write"), "delete": _can("delete")},

        "scoped": scoped,

    }
 
 
def _scope(teams, people):

    """Keep only the teams the session user belongs to, the same way the page counts members:

      - teams they lead or are a member of (by hand, or by reporting to the lead when "Follow" is ticked)
      - sub-teams of the teams they lead (the parent team's lead sees the sub-team)
      - teams whose lead reports (directly or not) to them (managers above the lead)

    People are cut down to those teams' members, plus the user and the managers above each lead."""

    me = frappe.session.user

    by_e = {p.name: p for p in people}

    emp_of = {p.user_id: p.name for p in people if p.user_id}

    kids = {}

    for p in people:

        if p.reports_to:

            kids.setdefault(p.reports_to, []).append(p.name)

    def below(emp):

        out, stack = set(), list(kids.get(emp, []))

        while stack:

            x = stack.pop()

            if x not in out:

                out.add(x)

                stack.extend(kids.get(x, []))

        return out

    def members(t):

        out = set()

        if t.lead:

            out.add(t.lead)

            if t.follow:

                out |= below(t.lead)

        for m in t.members:

            if m["user"]:

                out.add(emp_of.get(m["user"]) or "U:" + m["user"])

        return out

    my_emp = emp_of.get(me)

    my_key = my_emp or "U:" + me

    my_below = below(my_emp) if my_emp else set()

    mem = {t.name: members(t) for t in teams}

    keep = {t.name for t in teams if my_key in mem[t.name] or (t.lead and t.lead in my_below)}

    # sub-teams of teams I lead
    led = [t.name for t in teams if my_emp and t.lead == my_emp]

    children = {}

    for t in teams:

        if t.parent_team:

            children.setdefault(t.parent_team, []).append(t.name)

    stack, seen = list(led), set(led)

    while stack:

        for c in children.get(stack.pop(), []):

            keep.add(c)

            if c not in seen:

                seen.add(c)

                stack.append(c)

    # "Name and lead only": a team I am in only as a member, which has a sub-team I am also in
    # (e.g. Sales, when I am in Team Vijay under it). I see its name and lead, not its people.
    full = seen | {t.name for t in teams if t.lead and t.lead in my_below}

    member_of = {t.name for t in teams if my_key in mem[t.name]}

    def has_my_subteam(name):

        stack, done = list(children.get(name, [])), set()

        while stack:

            c = stack.pop()

            if c in member_of:

                return True

            if c not in done:

                done.add(c)

                stack.extend(children.get(c, []))

        return False

    for t in teams:

        t.summary = 0

        if t.name in keep and t.name in member_of and t.name not in full and has_my_subteam(t.name):

            t.summary, t.members, t.follow, t.additional = 1, [], 0, []

            mem[t.name] = {t.lead} if t.lead else set()

    teams = [t for t in teams if t.name in keep]

    want = {my_emp} if my_emp else set()

    for t in teams:

        want |= {k for k in mem[t.name] if not k.startswith("U:")}

        p, n = by_e.get(t.lead), 0

        while p and p.reports_to and n < 60:    # managers above the lead, for "who sees records"

            want.add(p.reports_to)

            p, n = by_e.get(p.reports_to), n + 1

    people = [p for p in people if p.name in want]

    return teams, people


# ------------------------------------------------------------------ write
 
def _descendant_of(team, maybe_parent):

    """True if maybe_parent is team itself or below team."""

    p, n = maybe_parent, 0

    while p and n < 60:

        if p == team:

            return True

        p = frappe.db.get_value("Team", p, "parent_team")

        n += 1

    return False
 
 
@frappe.whitelist()

def save_team(data):

    F = _fields()

    d = frappe._dict(frappe.parse_json(data))

    _check("write" if d.name else "create")

    name = (d.team_name or "").strip()

    if not name:

        frappe.throw(_("Team name is required"))

    parent = d.parent_team or None

    if parent and not frappe.db.exists("Team", parent):

        frappe.throw(_("Team {0} does not exist").format(parent))

    if d.lead and not frappe.db.exists("Employee", d.lead):

        frappe.throw(_("Employee {0} does not exist").format(d.lead))
 
    if d.name:

        doc = frappe.get_doc("Team", d.name)

        if parent and _descendant_of(doc.name, parent):

            frappe.throw(_("A team cannot be part of itself or of one of its sub-teams"))

    else:

        doc = frappe.new_doc("Team")

        if (frappe.get_meta("Team").autoname or "").lower() == "prompt":

            doc.name = name
 
    if parent and not frappe.db.get_value("Team", parent, "is_group"):

        frappe.db.set_value("Team", parent, "is_group", 1)
 
    doc.team_name = name

    doc.description = d.description or None

    doc.parent_team = parent

    doc.set(F.type, d.type or None)

    doc.set(F.lead, d.lead or None)

    doc.set(F.follow, 1 if d.follow else 0)

    doc.is_active = 1 if (d.is_active is None or d.is_active) else 0

    doc.save() if not doc.is_new() else doc.insert()

    return doc.name
 
 
@frappe.whitelist()

def delete_team(name):

    _check("delete")

    kids = frappe.get_all("Team", filters={"parent_team": name}, pluck="team_name")

    if kids:

        frappe.throw(_("Move or delete its sub-teams first: {0}").format(", ".join(kids)))

    frappe.delete_doc("Team", name)

    return "ok"
 
 
@frappe.whitelist()

def add_members(team, users):

    _check("write")

    F = _fields()

    users = frappe.parse_json(users) or []

    doc = frappe.get_doc("Team", team)

    have = {r.get(F.user) for r in doc.get("team_members")}

    role = ("Member" if "Member" in F.role_options else (F.role_options[0] if F.role_options else None))

    added = []

    for u in users:

        if not u or u in have or not frappe.db.exists("User", u):

            continue

        row = {F.user: u}

        if F.role and role:

            row[F.role] = role

        if F.read:

            row[F.read] = 1

        doc.append("team_members", row)

        added.append(u)

    if added:

        doc.save()

    return {"added": len(added)}
 
 
@frappe.whitelist()

def remove_member(team, row):

    _check("write")

    doc = frappe.get_doc("Team", team)

    doc.set("team_members", [r for r in doc.get("team_members") if r.name != row])

    doc.save()

    return "ok"
 
 
@frappe.whitelist()

def set_member(team, row, key, value):

    """Change one value on a member row: role, is_primary, can_read, can_write, can_share."""

    _check("write")

    F = _fields()

    fmap = {"role": F.role, "is_primary": F.primary, "can_read": F.read, "can_write": F.write, "can_share": F.share}

    fn = fmap.get(key)

    if not fn:

        frappe.throw(_("Unknown member field {0}").format(key))

    doc = frappe.get_doc("Team", team)

    for r in doc.get("team_members"):

        if r.name == row:

            r.set(fn, value if key == "role" else (1 if str(value) in ("1", "true", "True") else 0))

            break

    else:

        frappe.throw(_("Member row not found"))

    doc.save()

    return "ok"
 