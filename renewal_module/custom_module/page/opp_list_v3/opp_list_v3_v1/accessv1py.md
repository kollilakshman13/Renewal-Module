# renewal_module/custom_module/access.py

# SaleIQ access engine: decides whether a person can see a record.

# Used now by the "Check access" tester on the Access levels page, and later by the hooks.py

# permission_query_conditions / has_permission for documents whose engine is ON.

#

# Steps (1 and 2 must pass; then any one of 3 to 6 is enough):

#   1 Role allows the document (Records All or Own)   2 Brand limit

#   3 Own record   4 Their people (owner reports to them)   5 Team   6 Global or shared
 
import json
 
import frappe
 
BYPASS_ROLES = {"System Manager", "Administrator"}

TICKS = ["read", "create", "write", "delete", "submit", "cancel", "print", "email", "export", "import", "report", "share"]

TICK_LABEL = {"read": "View", "create": "Create", "write": "Edit", "delete": "Delete", "submit": "Submit", "cancel": "Cancel",

              "print": "Print", "email": "Email", "export": "Export", "import": "Import", "report": "Report", "share": "Share"}
 
 
# ------------------------------------------------------------------ settings and fields
 
def get_rules():

    if not frappe.db.exists("DocType", "SaleIQ Access Settings"):

        return {}

    return {r.document_type: r for r in frappe.get_cached_doc("SaleIQ Access Settings").rules}
 
 
def visibility_field(doctype):

    for df in frappe.get_meta(doctype).fields:

        if df.fieldtype == "Select" and set(["Private", "Team", "Global"]) <= set((df.options or "").split("\n")):

            return df.fieldname

    return None
 
 
def teams_field(doctype):

    for df in frappe.get_meta(doctype).fields:

        if df.fieldtype in ("Table MultiSelect", "Table") and df.options == "SaleIQ Record Team":

            return df.fieldname

    return None
 
 
def brand_table(doctype):

    """(table fieldname, brand fieldname) for the first child table whose rows have a Brand link."""

    for df in frappe.get_meta(doctype).fields:

        if df.fieldtype == "Table" and df.options:

            for c in frappe.get_meta(df.options).fields:

                if c.fieldtype == "Link" and c.options == "Brand":

                    return df.fieldname, c.fieldname

    return None, None
 
 
# ------------------------------------------------------------------ people and teams
 
def employee_of(user):

    return frappe.db.get_value("Employee", {"user_id": user, "status": "Active"}, "name") \
    or frappe.db.get_value("Employee", {"user_id": user}, "name")
 
 
def boss_chain(emp):

    out, p, n = [], frappe.db.get_value("Employee", emp, "reports_to") if emp else None, 0

    while p and n < 60:

        out.append(p)

        p = frappe.db.get_value("Employee", p, "reports_to")

        n += 1

    return out
 
 
def user_brands(emp):

    if not emp:

        return []

    meta = frappe.get_meta("Employee")

    for df in meta.fields:

        if df.fieldtype == "Table MultiSelect" and (df.label or "").strip().lower() == "brands":

            link = next((c.fieldname for c in frappe.get_meta(df.options).fields if c.fieldtype == "Link" and c.options == "Brand"), None)

            if link:

                return frappe.get_all(df.options, filters={"parent": emp, "parenttype": "Employee", "parentfield": df.fieldname}, pluck=link)

    return []
 
 
def user_teams(user, emp):

    """{team: how} for active teams the person is in (lead, added by hand, below the lead), plus

    teams below a team they lead (the parent team's lead sees its sub-teams)."""

    try:

        from renewal_module.custom_module.page.saleiq_team.saleiq_team import _fields

        F = _fields()

    except Exception:

        return {}

    teams = frappe.get_all("Team", filters={"is_active": 1}, fields=["name", "parent_team", F.lead, F.follow], limit_page_length=0)

    hand = set(frappe.get_all(F.child, filters={"parenttype": "Team", "parentfield": "team_members", F.user: user}, pluck="parent"))

    chain = boss_chain(emp)

    out = {}

    for t in teams:

        if emp and t.get(F.lead) == emp:

            out[t.name] = "lead"

        elif t.name in hand:

            out[t.name] = "added by hand"

        elif t.get(F.follow) and t.get(F.lead) and t.get(F.lead) in chain:

            out[t.name] = "below the lead"

    kids = {}

    for t in teams:

        kids.setdefault(t.parent_team, []).append(t.name)

    for t, how in list(out.items()):

        if how != "lead":

            continue

        stack = list(kids.get(t, []))

        while stack:

            k = stack.pop()

            if k not in out:

                out[k] = "lead of a parent team"

                stack.extend(kids.get(k, []))

    return out
 
 
# ------------------------------------------------------------------ role step
 
def role_access(user, doctype):

    """('All' | 'Own' | 'None', {tick: 1}, [roles that allow it])"""

    roles = set(frappe.get_roles(user))

    table = "Custom DocPerm" if frappe.db.exists("Custom DocPerm", {"parent": doctype}) else "DocPerm"

    rows = frappe.get_all(table, filters={"parent": doctype, "permlevel": 0, "read": 1},

                          fields=["role", "if_owner"] + TICKS, limit_page_length=0)

    rows = [r for r in rows if r.role in roles]

    if not rows:

        return "None", {}, []

    level = "All" if any(not r.if_owner for r in rows) else "Own"

    ticks = {t: 1 for t in TICKS if any(r.get(t) for r in rows)}

    return level, ticks, sorted({r.role for r in rows})
 
 
# ------------------------------------------------------------------ explain one record
 
def explain(user, doctype, name, doc=None):

    doc = doc or frappe.get_doc(doctype, name)

    rule = get_rules().get(doctype)

    emp = employee_of(user)

    uname = frappe.db.get_value("User", user, "full_name") or user

    steps, ok = [], None
 
    def step(state, title, text):

        steps.append({"state": state, "title": title, "text": text})
 
    # bypass

    if BYPASS_ROLES & set(frappe.get_roles(user)):

        step("y", "System Manager", "System Managers see every record")

        return _result(uname, True, steps, doc, rule, "All", {t: 1 for t in TICKS}, ["System Manager"])
 
    # 1 role

    level, ticks, roles = role_access(user, doctype)

    if level == "None":

        step("n", "Role allows", "None of their roles can open " + doctype)

        return _result(uname, False, steps, doc, rule, level, ticks, roles)

    step("y", "Role allows", ", ".join(roles) + " · Records " + level)
 
    # Own level is strict

    is_owner = doc.owner == user or user in _assigned(doc)

    if level == "Own":

        if is_owner:

            step("y", "Own record", "Records Own: they created it or it is assigned to them")

        else:

            step("n", "Own record", "Records Own: only their own records, and the owner is " + _uname(doc.owner))

        return _result(uname, is_owner, steps, doc, rule, level, ticks, roles)
 
    # engine off: the role alone decides

    if not rule or not rule.enabled:

        step("y", "Access engine", "Off for " + doctype + ", so the role alone decides")

        return _result(uname, True, steps, doc, rule, level, ticks, roles)
 
    # 2 brand

    if rule.brand_limit:

        mine = user_brands(emp)

        tbl, bf = brand_table(doctype)

        if not mine:

            step("y", "Brand", uname + " has no brand limit")

        elif not tbl:

            step("y", "Brand", doctype + " items have no brand")

        else:

            have = sorted({r.get(bf) for r in doc.get(tbl) if r.get(bf)})

            hit = [b for b in have if b in mine]

            if hit or not have:

                step("y", "Brand", ("Items include " + ", ".join(hit)) if hit else "No item has a brand")

            else:

                step("n", "Brand", "Items are " + ", ".join(have) + "; " + uname + " has " + ", ".join(mine))

                return _result(uname, False, steps, doc, rule, level, ticks, roles)

    else:

        step("-", "Brand", "Brand limit is off for " + doctype)
 
    vf, tf = visibility_field(doctype), teams_field(doctype)

    vis = (doc.get(vf) if vf else None) or rule.default_visibility or "Team"
 
    # 3 own

    if is_owner:

        step("y", "Own record", "They created it or it is assigned to them")

        ok = True

    else:

        step("n", "Own record", "Owner is " + _uname(doc.owner))
 
    # 4 their people

    if not ok:

        owner_emp = employee_of(doc.owner)

        if emp and owner_emp and emp in boss_chain(owner_emp):

            if vis == "Private" and not rule.managers_see_private:

                step("n", "Their people", _uname(doc.owner) + " reports to them, but the record is Private and managers do not see Private")

            else:

                step("y", "Their people", _uname(doc.owner) + " reports to them")

                ok = True

        else:

            step("n", "Their people", _uname(doc.owner) + " does not report to them")
 
    # 5 team

    if not ok:

        if vis != "Team":

            step("n", "Team", "Record is " + vis)

        else:

            rec_teams = [r.team for r in doc.get(tf)] if tf else []

            mine = user_teams(user, emp)

            hit = [t for t in rec_teams if t in mine]

            if hit:

                step("y", "Team", "Record is Team · " + ", ".join(rec_teams) + " · " + uname + " is in " + hit[0] + " (" + mine[hit[0]] + ")")

                ok = True

            elif not rec_teams:

                step("n", "Team", "Record is Team but no team is set on it")

            else:

                step("n", "Team", "Record is Team · " + ", ".join(rec_teams) + " · " + uname + " is not in these teams")
 
    # 6 global or shared

    if not ok:

        shared = frappe.db.exists("DocShare", {"share_doctype": doctype, "share_name": name, "user": user, "read": 1}) \
        or frappe.db.exists("DocShare", {"share_doctype": doctype, "share_name": name, "everyone": 1, "read": 1})

        if vis == "Global":

            step("y", "Global or shared", "Record is Global")

            ok = True

        elif shared:

            step("y", "Global or shared", "Shared with them directly")

            ok = True

        else:

            step("n", "Global or shared", "Not Global and not shared with them")

    else:

        for t in ("Their people", "Team", "Global or shared"):

            if not any(s["title"] == t for s in steps):

                step("-", t, "Not checked (already allowed)")
 
    return _result(uname, bool(ok), steps, doc, rule, level, ticks, roles, vis)
 
 
def _assigned(doc):

    try:

        return json.loads(doc.get("_assign") or "[]")

    except Exception:

        return []
 
 
def _uname(user):

    return frappe.db.get_value("User", user, "full_name") or user
 
 
def _result(uname, ok, steps, doc, rule, level, ticks, roles, vis=None):

    return {

        "ok": ok, "person": uname, "steps": steps,

        "actions": [TICK_LABEL[t] for t in TICKS if ticks.get(t)] if ok else [],

        "roles": roles, "level": level,

        "visibility": vis, "engine": bool(rule and rule.enabled),

        "record": {"name": doc.name, "owner": _uname(doc.owner)},

    }
 
 
# ------------------------------------------------------------------ hooks (lists and forms)

# hooks.py:

#   permission_query_conditions = {"Opportunity": "renewal_module.custom_module.access.pqc_opportunity", ...}

#   has_permission = {"Opportunity": "renewal_module.custom_module.access.has_perm", ...}

# Both do nothing for a document whose engine is OFF on the Access levels page.
 
def _people_below(emp):

    """User ids of everyone below this employee (any level)."""

    out, level, n = [], [emp], 0

    while level and n < 30:

        rows = frappe.get_all("Employee", filters={"reports_to": ["in", level]}, fields=["name", "user_id"], limit_page_length=0)

        out += [r.user_id for r in rows if r.user_id]

        level = [r.name for r in rows]

        n += 1

    return out
 
 
def query_conditions(user, doctype):

    """SQL condition for list views, reports and search. Empty string = no extra filter."""

    user = user or frappe.session.user

    rule = get_rules().get(doctype)

    if not rule or not rule.enabled or user == "Administrator" or (BYPASS_ROLES & set(frappe.get_roles(user))):

        return ""

    level, _t, _r = role_access(user, doctype)

    if level != "All":

        return ""          # Own: Frappe already limits to the user's own records; None: Frappe already blocks

    t = f"`tab{doctype}`"

    esc = frappe.db.escape

    emp = employee_of(user)

    vf, tf = visibility_field(doctype), teams_field(doctype)

    vis = f"ifnull({t}.`{vf}`, {esc(rule.default_visibility or 'Team')})" if vf else esc(rule.default_visibility or "Team")
 
    ors = [f"{t}.owner = {esc(user)}", f"{t}._assign like {esc('%' + json.dumps(user) + '%')}"]

    below = _people_below(emp) if emp else []

    if below:

        own_people = f"{t}.owner in ({', '.join(esc(u) for u in below)})"

        ors.append(own_people if rule.managers_see_private else f"({own_people} and {vis} != 'Private')")

    teams = list(user_teams(user, emp).keys())

    if teams and tf:

        ors.append(f"({vis} = 'Team' and exists (select 1 from `tabSaleIQ Record Team` srt where srt.parent = {t}.name"

                   f" and srt.parenttype = {esc(doctype)} and srt.team in ({', '.join(esc(x) for x in teams)})))")

    ors.append(f"{vis} = 'Global'")

    ors.append(f"{t}.name in (select ds.share_name from `tabDocShare` ds where ds.share_doctype = {esc(doctype)}"

               f" and ds.`read` = 1 and (ds.user = {esc(user)} or ds.everyone = 1))")

    cond = "(" + " or ".join(ors) + ")"
 
    if rule.brand_limit:

        mine = user_brands(emp)

        tbl, bf = brand_table(doctype)

        if mine and tbl:

            child = frappe.get_meta(doctype).get_field(tbl).options

            ct = f"`tab{child}`"

            cond += (f" and (not exists (select 1 from {ct} b where b.parent = {t}.name and b.parenttype = {esc(doctype)} and ifnull(b.`{bf}`, '') != '')"

                     f" or exists (select 1 from {ct} b where b.parent = {t}.name and b.parenttype = {esc(doctype)}"

                     f" and b.`{bf}` in ({', '.join(esc(x) for x in mine)})))")

    return cond

def _allow(doctype):
    return True
 
def has_perm(doc, ptype=None, user=None, debug=False):
    """Single record (form, link, API). True = allowed, False = blocked.
    Newer Frappe treats a hook that returns nothing as 'no', so we always answer clearly."""
    user = user or frappe.session.user
    if not doc or getattr(doc, "is_new", lambda: False)() or ptype == "create":
        return _allow(doc.doctype) if doc else None
    rule = get_rules().get(doc.doctype)
    if not rule or not rule.enabled or user == "Administrator" or (BYPASS_ROLES & set(frappe.get_roles(user))):
        return _allow(doc.doctype)
    try:
        res = explain(user, doc.doctype, doc.name, doc=doc)
    except Exception:
        frappe.log_error(frappe.get_traceback(), "SaleIQ access check failed for " + str(doc.doctype) + " " + str(doc.name))
        return _allow(doc.doctype)
    return _allow(doc.doctype) if res["ok"] else False
 
 
# one small function per document, because hooks.py needs a function name for each

def pqc_customer(user=None, doctype=None): return query_conditions(user, "Customer")

def pqc_contact(user=None, doctype=None): return query_conditions(user, "Contact")

def pqc_opportunity(user=None, doctype=None): return query_conditions(user, "Opportunity")

def pqc_quotation(user=None, doctype=None): return query_conditions(user, "Quotation")

def pqc_orc_list(user=None, doctype=None): return query_conditions(user, "ORC List")

def pqc_customer_order_form(user=None, doctype=None): return query_conditions(user, "Customer Order Form")

def pqc_renewal_list(user=None, doctype=None): return query_conditions(user, "Renewal List")

def pqc_issue(user=None, doctype=None): return query_conditions(user, "Issue")
 