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
from frappe.utils import cint
 
BYPASS_ROLES = {"System Manager", "Administrator"}

# who the record belongs to (besides the creator), for documents that are not Opportunity
OWNER_FIELDS = {"Lead": "lead_owner", "Business Requirement": "requirement_owner"}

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

    doc_owner = (doc.get("opportunity_owner") if hasattr(doc, "get") else getattr(doc, "opportunity_owner", None)) or doc.owner

    is_owner = doc.owner == user or (getattr(doc, "opportunity_owner", None) == user) or user in _assigned(doc)

    if level == "Own":

        if is_owner:

            step("y", "Own record", "Records Own: they created it or it is assigned to them")

        else:

            step("n", "Own record", "Records Own: only their own records, and the owner is " + _uname(doc_owner))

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

        step("n", "Own record", "Owner is " + _uname(doc_owner))
 
    # 4 their people

    if not ok:

        owner_emp = employee_of(doc_owner)

        if emp and owner_emp and emp in boss_chain(owner_emp):

            if vis == "Private" and not rule.managers_see_private:

                step("n", "Their people", _uname(doc_owner) + " reports to them, but the record is Private and managers do not see Private")

            else:

                step("y", "Their people", _uname(doc_owner) + " reports to them")

                ok = True

        else:

            step("n", "Their people", _uname(doc_owner) + " does not report to them")
 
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


# ------------------------------------------------------------------ Team users and Linked documents access sync

def get_team_users(team_name):
    """Returns set of user IDs who belong to this team (lead, follow reporting line, team_members, parent team leads)."""
    if not team_name or not frappe.db.exists("Team", team_name):
        return set()
    try:
        from renewal_module.custom_module.page.saleiq_team.saleiq_team import _fields
        F = _fields()
    except Exception:
        return set()

    team = frappe.get_doc("Team", team_name)
    users = set()
    lead_emp = team.get(F.lead)
    if lead_emp:
        u = frappe.db.get_value("Employee", lead_emp, "user_id")
        if u:
            users.add(u)
        if team.get(F.follow):
            users.update(_people_below(lead_emp))

    # Hand-added members
    for m in frappe.get_all(F.child, filters={"parenttype": "Team", "parent": team_name}, fields=[F.user]):
        u = m.get(F.user)
        if u:
            users.add(u)

    # Leads of parent teams in hierarchy
    curr = team.parent_team
    seen_parents = {team_name}
    while curr and curr not in seen_parents:
        seen_parents.add(curr)
        pt = frappe.db.get_value("Team", curr, ["name", "parent_team", F.lead], as_dict=True)
        if not pt:
            break
        if pt.get(F.lead):
            u = frappe.db.get_value("Employee", pt.get(F.lead), "user_id")
            if u:
                users.add(u)
        curr = pt.parent_team

    return {u for u in users if u}


def get_linked_documents(doctype, name, doc=None):
    """
    Returns list of dicts [{'doctype': dt, 'name': dn}] of relative documents
    linked to the given record across the sales cycle (Quotation, Opportunity, COF, Supplier Quotation).
    """
    linked = []
    seen = {(doctype, name)}

    def add(dt, dn):
        if dt and dn and (dt, dn) not in seen and frappe.db.exists(dt, dn):
            seen.add((dt, dn))
            linked.append({"doctype": dt, "name": dn})

    if doctype == "Quotation":
        doc = doc or frappe.get_doc("Quotation", name)
        # 1. Opportunity
        if doc.get("opportunity"):
            add("Opportunity", doc.opportunity)
        # 2. Customer Order Form
        if frappe.db.exists("DocType", "Customer Order Form"):
            for cof_name in frappe.get_all("Customer Order Form", filters={"quotation_id": name}, pluck="name"):
                add("Customer Order Form", cof_name)
        # 3. Supplier Quotation
        if frappe.db.exists("DocType", "Supplier Quotation") and doc.get("opportunity"):
            for sq_name in frappe.get_all("Supplier Quotation", filters={"opportunity": doc.opportunity, "docstatus": ["!=", 2]}, pluck="name"):
                add("Supplier Quotation", sq_name)

    elif doctype == "Opportunity":
        doc = doc or frappe.get_doc("Opportunity", name)
        # 1. Quotations
        q_names = frappe.get_all("Quotation", filters={"opportunity": name, "docstatus": ["!=", 2]}, pluck="name")
        for qn in q_names:
            add("Quotation", qn)
        # 2. Customer Order Form (linked via quotations)
        if frappe.db.exists("DocType", "Customer Order Form") and q_names:
            for cof_name in frappe.get_all("Customer Order Form", filters={"quotation_id": ["in", q_names]}, pluck="name"):
                add("Customer Order Form", cof_name)
        # 3. Supplier Quotation
        if frappe.db.exists("DocType", "Supplier Quotation"):
            for sq_name in frappe.get_all("Supplier Quotation", filters={"opportunity": name, "docstatus": ["!=", 2]}, pluck="name"):
                add("Supplier Quotation", sq_name)

    elif doctype == "Customer Order Form":
        doc = doc or frappe.get_doc("Customer Order Form", name)
        # 1. Quotation & Opportunity
        q_name = doc.get("quotation_id")
        if q_name:
            add("Quotation", q_name)
            q_opp = frappe.db.get_value("Quotation", q_name, "opportunity")
            if q_opp:
                add("Opportunity", q_opp)

    elif doctype == "Supplier Quotation":
        doc = doc or frappe.get_doc("Supplier Quotation", name)
        if doc.get("opportunity"):
            add("Opportunity", doc.opportunity)
            for qn in frappe.get_all("Quotation", filters={"opportunity": doc.opportunity, "docstatus": ["!=", 2]}, pluck="name"):
                add("Quotation", qn)

    return linked


def sync_team_docshares(doctype, name, visibility=None, teams=None):
    """
    Handles Global visibility (DocShare with everyone=1).
    Team access is managed exclusively via SaleIQ Record Team, NOT DocShare.
    Cleans up any rogue DocShare rows that were auto-created for team members.
    """
    if not doctype or not name or not frappe.db.exists(doctype, name):
        return

    vf = visibility_field(doctype)
    tf = teams_field(doctype)

    if visibility is None and vf:
        visibility = frappe.db.get_value(doctype, name, vf)

    # 1. Handle Global visibility: share with everyone
    if visibility == "Global":
        if not frappe.db.exists("DocShare", {"share_doctype": doctype, "share_name": name, "everyone": 1, "read": 1}):
            try:
                frappe.share.add_docshare(doctype, name, user=None, read=1, write=0, share=0, everyone=1, notify=0, flags={"ignore_share_permission": True})
            except Exception:
                pass
        return

    # If not Global, remove everyone share if it existed from earlier
    frappe.db.delete("DocShare", {"share_doctype": doctype, "share_name": name, "everyone": 1})

    # 2. Cleanup: Team members access via SaleIQ Record Team, not DocShare.
    # Remove any DocShare records for team members on this document (so they do not pollute "Shared with").
    if teams is None and tf:
        teams = frappe.get_all(
            "SaleIQ Record Team",
            filters={"parenttype": doctype, "parent": name, "parentfield": tf},
            fields=["team", "read", "write", "share"]
        )

    if teams:
        team_names = [t.get("team") if isinstance(t, dict) else t for t in teams if t]
        team_users = set()
        for t_name in team_names:
            if t_name:
                team_users.update(get_team_users(t_name))
        for u in team_users:
            if doctype == "Opportunity":
                try:
                    from renewal_module.custom_module.page.opp_list_v3.opp_list_v3 import _credit_of
                    if _credit_of(name, u) > 0:
                        continue
                except Exception:
                    pass
            frappe.db.delete("DocShare", {
                "share_doctype": doctype,
                "share_name": name,
                "user": u,
                "everyone": 0
            })


def propagate_access(doctype, name, visibility=None, teams=None, visited=None):
    """
    Propagates access (visibility and teams) to all relative linked documents.
    For example, if Quotation is given access to Team Shakti, its linked Opportunity
    and Customer Order Form(s) also receive Team Shakti.
    """
    if visited is None:
        visited = set()

    key = (doctype, name)
    if key in visited:
        return
    visited.add(key)

    if not frappe.db.exists(doctype, name):
        return

    vf = visibility_field(doctype)
    tf = teams_field(doctype)

    if visibility is None and vf:
        visibility = frappe.db.get_value(doctype, name, vf)

    if teams is None and tf:
        teams = frappe.get_all(
            "SaleIQ Record Team",
            filters={"parenttype": doctype, "parent": name, "parentfield": tf},
            fields=["team", "read", "write", "share"],
            order_by="idx asc"
        )

    # 1. Sync DocShares for the source record itself
    sync_team_docshares(doctype, name, visibility=visibility, teams=teams)

    # 2. Get relative linked documents
    linked_docs = get_linked_documents(doctype, name)
    if not linked_docs:
        return

    team_dicts = []
    for t in (teams or []):
        if isinstance(t, str):
            team_dicts.append({"team": t.strip(), "read": 1, "write": 0, "share": 0})
        elif isinstance(t, dict):
            team_dicts.append({
                "team": (t.get("team") or "").strip(),
                "read": int(t.get("read", 1)),
                "write": int(t.get("write", 0)),
                "share": int(t.get("share", 0))
            })

    source_label = f"{doctype} {name}"

    for item in linked_docs:
        rel_dt = item["doctype"]
        rel_name = item["name"]
        if (rel_dt, rel_name) in visited:
            continue

        rel_vf = visibility_field(rel_dt)
        rel_tf = teams_field(rel_dt)

        if not rel_vf or not rel_tf:
            try:
                from frappe.custom.doctype.custom_field.custom_field import create_custom_fields
                meta = frappe.get_meta(rel_dt)
                last = meta.fields[-1].fieldname if meta.fields else None
                create_custom_fields({rel_dt: [
                    {"fieldname": "siq_access_section", "label": "Access", "fieldtype": "Section Break", "collapsible": 1, "insert_after": last},
                    {"fieldname": "siq_visibility", "label": "Visibility", "fieldtype": "Select", "options": "Private\nTeam\nGlobal",
                     "default": "Private", "insert_after": "siq_access_section", "in_standard_filter": 1},
                    {"fieldname": "siq_teams", "label": "Teams", "fieldtype": "Table MultiSelect", "options": "SaleIQ Record Team",
                     "insert_after": "siq_visibility", "depends_on": "eval:doc.siq_visibility=='Team'"},
                ]}, update=True)
                frappe.clear_cache(doctype=rel_dt)
                rel_vf = visibility_field(rel_dt)
                rel_tf = teams_field(rel_dt)
            except Exception:
                pass

        if not rel_vf:
            continue

        curr_rel_vis = frappe.db.get_value(rel_dt, rel_name, rel_vf) or "Private"

        if visibility == "Team" and team_dicts:
            if curr_rel_vis != "Global":
                frappe.db.set_value(rel_dt, rel_name, rel_vf, "Team", update_modified=False)

            if rel_tf:
                existing_rows = frappe.get_all(
                    "SaleIQ Record Team",
                    filters={"parenttype": rel_dt, "parent": rel_name, "parentfield": rel_tf},
                    fields=["name", "team", "read", "write", "share"]
                )
                existing_map = {r["team"]: r for r in existing_rows}

                added_teams = []
                idx = len(existing_rows) + 1
                for st in team_dicts:
                    t_name = st["team"]
                    if not t_name:
                        continue
                    if t_name not in existing_map:
                        frappe.get_doc({
                            "doctype": "SaleIQ Record Team",
                            "parent": rel_name,
                            "parenttype": rel_dt,
                            "parentfield": rel_tf,
                            "team": t_name,
                            "read": st["read"],
                            "write": st["write"],
                            "share": st["share"],
                            "idx": idx,
                        }).db_insert()
                        idx += 1
                        added_teams.append(t_name)
                    else:
                        row = existing_map[t_name]
                        new_r = max(row.read, st["read"])
                        new_w = max(row.write, st["write"])
                        new_s = max(row.share, st["share"])
                        if (new_r, new_w, new_s) != (row.read, row.write, row.share):
                            frappe.db.set_value("SaleIQ Record Team", row.name, {
                                "read": new_r, "write": new_w, "share": new_s
                            }, update_modified=False)

                sync_team_docshares(rel_dt, rel_name)

                if added_teams:
                    try:
                        rdoc = frappe.get_doc(rel_dt, rel_name)
                        rdoc.add_comment("Info", frappe._("Team access added from {0}: {1}").format(
                            source_label, ", ".join(added_teams)
                        ))
                    except Exception:
                        pass

        elif visibility == "Global":
            if curr_rel_vis == "Private":
                frappe.db.set_value(rel_dt, rel_name, rel_vf, "Global", update_modified=False)
            sync_team_docshares(rel_dt, rel_name, visibility="Global")
            try:
                rdoc = frappe.get_doc(rel_dt, rel_name)
                rdoc.add_comment("Info", frappe._("Visibility updated to Global from {0}").format(source_label))
            except Exception:
                pass

        propagate_access(rel_dt, rel_name, visited=visited)


def propagate_share(doctype, name, user, write=0, share=0):
    """Propagate user direct share (DocShare) to linked relative documents."""
    linked_docs = get_linked_documents(doctype, name)
    for item in linked_docs:
        rel_dt = item["doctype"]
        rel_name = item["name"]
        try:
            frappe.share.add_docshare(
                rel_dt,
                rel_name,
                user,
                read=1,
                write=int(write),
                share=int(share),
                notify=0,
                flags={"ignore_share_permission": True}
            )
            rdoc = frappe.get_doc(rel_dt, rel_name)
            rdoc.add_comment("Info", frappe._("Shared with {0} (propagated from {1} {2})").format(
                _uname(user), doctype, name
            ))
        except Exception:
            pass


def propagate_unshare(doctype, name, user):
    """Remove user direct share from linked relative documents."""
    linked_docs = get_linked_documents(doctype, name)
    for item in linked_docs:
        rel_dt = item["doctype"]
        rel_name = item["name"]
        try:
            frappe.share.remove(rel_dt, rel_name, user)
        except Exception:
            frappe.db.delete("DocShare", {"share_doctype": rel_dt, "share_name": rel_name, "user": user})


def copy_access_to_new_doc(source_doctype, source_name, target_doctype, target_name):
    """When a new linked document is created (e.g. Quotation from Opportunity, or COF from Quotation),
    copy visibility and teams from the parent/source document and sync DocShare."""
    if not source_doctype or not source_name or not target_doctype or not target_name:
        return
    src_vf = visibility_field(source_doctype)
    src_tf = teams_field(source_doctype)
    if not src_vf:
        return
    vis = frappe.db.get_value(source_doctype, source_name, src_vf) or "Private"
    teams = []
    if src_tf:
        teams = frappe.get_all(
            "SaleIQ Record Team",
            filters={"parenttype": source_doctype, "parent": source_name, "parentfield": src_tf},
            fields=["team", "read", "write", "share"],
            order_by="idx asc"
        )
    propagate_access(target_doctype, target_name, visibility=vis, teams=teams)


def check_user_has_access(doc, user, ptype="read", visited=None):
    """
    Checks if user has access to this doc via ownership, assignment, hierarchy, team, global,
    or relative linked documents.
    """
    if not doc or not user or user == "Guest":
        return False
    if visited is None:
        visited = set()
    key = (doc.doctype, doc.name)
    if key in visited:
        return False
    visited.add(key)
    if user == "Administrator" or "System Manager" in frappe.get_roles(user):
        return True

    owner = doc.get("opportunity_owner") or doc.owner or ""
    if user == owner:
        return True
    if doc.get("_assign"):
        try:
            assigns = frappe.parse_json(doc._assign or "[]")
            if isinstance(assigns, list) and user in assigns:
                return True
        except Exception:
            pass

    emp = employee_of(user)
    owner_emp = employee_of(owner)
    if emp and owner_emp:
        bosses = boss_chain(owner_emp)
        if emp in bosses:
            return True

    # Sales Person check
    if emp:
        sp_name = frappe.db.get_value("Sales Person", {"employee": emp}, "name")
        if sp_name and (doc.get("custom_sales_person") == sp_name or doc.get("sales_person") == sp_name):
            return True
        for st in (doc.get("sales_team") or []):
            st_sp = st.get("sales_person") if isinstance(st, dict) else getattr(st, "sales_person", None)
            if sp_name and st_sp == sp_name:
                return True

    # Visibility & Teams on doc
    vf = visibility_field(doc.doctype)
    tf = teams_field(doc.doctype)
    vis = (doc.get(vf) if vf else None) or "Private"
    if vis == "Global":
        return True
    if vis == "Team" and tf:
        team_rows = frappe.get_all(
            "SaleIQ Record Team",
            filters={"parenttype": doc.doctype, "parent": doc.name, "parentfield": tf},
            fields=["team", "read", "write", "share"]
        )
        if team_rows:
            user_teams_map = user_teams(user, emp)
            for tr in team_rows:
                t_name = tr.get("team")
                if t_name and t_name in user_teams_map:
                    if ptype in ("read", "print", "email", "report"):
                        if cint(tr.get("read", 1)) or cint(tr.get("write", 0)) or cint(tr.get("share", 0)):
                            return True
                    elif ptype == "write":
                        if cint(tr.get("write", 0)):
                            return True
                    elif ptype == "share":
                        if cint(tr.get("share", 0)):
                            return True
                    else:
                        return True

    # Check relative linked documents!
    linked_docs = get_linked_documents(doc.doctype, doc.name, doc=doc)
    for ldoc in linked_docs:
        l_dt = ldoc["doctype"]
        l_dn = ldoc["name"]
        l_vf = visibility_field(l_dt)
        l_tf = teams_field(l_dt)
        l_vis = frappe.db.get_value(l_dt, l_dn, l_vf) if l_vf else None
        if l_vis == "Global":
            return True
        if l_vis == "Team" and l_tf:
            l_teams = frappe.get_all(
                "SaleIQ Record Team",
                filters={"parenttype": l_dt, "parent": l_dn, "parentfield": l_tf},
                fields=["team", "read", "write", "share"]
            )
            if l_teams:
                user_teams_map = user_teams(user, emp)
                for tr in l_teams:
                    if tr.team in user_teams_map:
                        if ptype in ("read", "print", "email", "report"):
                            if cint(tr.get("read", 1)) or cint(tr.get("write", 0)) or cint(tr.get("share", 0)):
                                return True
                        elif ptype == "write":
                            if cint(tr.get("write", 0)):
                                return True
                        elif ptype == "share":
                            if cint(tr.get("share", 0)):
                                return True
                        else:
                            return True

    return False


def has_perm(doc, ptype=None, user=None, debug=False):
    """Single record (form, link, API). True = allowed, False = blocked.
    Newer Frappe treats a hook that returns nothing as 'no', so we always answer clearly."""
    user = user or frappe.session.user
    if not doc or getattr(doc, "is_new", lambda: False)() or ptype == "create":
        return _allow(doc.doctype) if doc else None
    if user == "Administrator" or (BYPASS_ROLES & set(frappe.get_roles(user))):
        return _allow(doc.doctype)

    if doc.doctype == "Opportunity":
        try:
            from renewal_module.custom_module.page.opp_list_v3.opp_list_v3 import has_opportunity_permission
            return has_opportunity_permission(doc, ptype or "read", user=user)
        except Exception:
            pass
    elif doc.doctype == "Quotation":
        try:
            from renewal_module.custom_module.page.quote_list_v3.quote_list_v3 import has_quotation_permission
            return has_quotation_permission(doc, ptype or "read", user=user)
        except Exception:
            pass
    elif doc.doctype == "Customer Order Form":
        try:
            from renewal_module.custom_module.page.cof_list_v3.cof_list_v3 import has_cof_permission
            return has_cof_permission(doc, ptype or "read", user=user)
        except Exception:
            pass
    elif doc.doctype == "Renewal List":
        try:
            from renewal_module.custom_module.page.renewals_v3.renewals_v3 import has_renewal_permission
            return has_renewal_permission(doc, ptype or "read", user=user)
        except Exception:
            pass
    elif doc.doctype == "ORC List":
        try:
            from renewal_module.custom_module.page.orc_list_v3.orc_list_v3 import has_orc_permission
            return has_orc_permission(doc, ptype or "read", user=user)
        except Exception:
            pass
    elif doc.doctype == "Supplier Quotation":
        try:
            from renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_ import has_sq_permission
            return has_sq_permission(doc, ptype or "read", user=user)
        except Exception:
            pass

    elif doc.doctype == "Call List":
        from renewal_module.custom_module.page.call_list_v3.call_list_v3 import has_call_permission
        return has_call_permission(doc, ptype or "read", user=user)

    # Dynamic check for linked and team access:
    try:
        if check_user_has_access(doc, user, ptype or "read"):
            return True
    except Exception:
        pass

    rule = get_rules().get(doc.doctype)
    if not rule or not rule.enabled:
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

def pqc_opportunity(user=None, doctype=None):
    try:
        from renewal_module.custom_module.page.opp_list_v3.opp_list_v3 import get_user_opportunity_permission
        return get_user_opportunity_permission(user)
    except Exception:
        pass
    return query_conditions(user, "Opportunity")


def pqc_quotation(user=None, doctype=None):
    try:
        from renewal_module.custom_module.page.quote_list_v3.quote_list_v3 import get_user_quotation_permission
        return get_user_quotation_permission(user)
    except Exception:
        pass
    return query_conditions(user, "Quotation")


def pqc_orc_list(user=None, doctype=None):
    try:
        from renewal_module.custom_module.page.orc_list_v3.orc_list_v3 import get_user_orc_permission
        return get_user_orc_permission(user)
    except Exception:
        pass
    return query_conditions(user, "ORC List")


def pqc_customer_order_form(user=None, doctype=None):
    try:
        from renewal_module.custom_module.page.cof_list_v3.cof_list_v3 import get_user_cof_permission
        return get_user_cof_permission(user)
    except Exception:
        pass
    return query_conditions(user, "Customer Order Form")

def pqc_renewal_list(user=None, doctype=None):
    try:
        from renewal_module.custom_module.page.renewals_v3.renewals_v3 import get_user_renewal_permission
        return get_user_renewal_permission(user)
    except Exception:
        pass
    return query_conditions(user, "Renewal List")


def pqc_supplier_quotation(user=None, doctype=None):
    try:
        from renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_ import get_user_sq_permission
        return get_user_sq_permission(user)
    except Exception:
        pass
    return query_conditions(user, "Supplier Quotation")

def pqc_call_list(user=None, doctype=None):
    from renewal_module.custom_module.page.call_list_v3.call_list_v3 import get_user_call_permission
    return get_user_call_permission(user)

def pqc_issue(user=None, doctype=None): return query_conditions(user, "Issue")
def pqc_lead(user=None, doctype=None): return query_conditions(user, "Lead")

def pqc_business_requirement(user=None, doctype=None): return query_conditions(user, "Business Requirement")