# renewal_module/custom_module/page/saleiq_access_levels/saleiq_access_levels.py

# Server methods for the Access levels page: the per-document engine settings (SaleIQ Access Settings),

# the "Add fields" button (Visibility + Teams on a document) and the "Check access" tester.
 
import frappe

from frappe import _

from frappe.custom.doctype.custom_field.custom_field import create_custom_fields
 
from renewal_module import access
 
ALLOWED = ("System Manager",)

LABELS = {"Issue": "Tickets", "Renewal List": "Renewals", "ORC List": "ORC", "Customer Order Form": "COF"}
 
 
def _check():

    frappe.only_for(ALLOWED)
 
 
def _settings():

    if not frappe.db.exists("DocType", "SaleIQ Access Settings"):

        frappe.throw(_("Run access_setup first (it creates SaleIQ Access Settings)"))

    return frappe.get_single("SaleIQ Access Settings")
 
 
def _row(r):

    dt = r.document_type

    vf, tf = access.visibility_field(dt), access.teams_field(dt)

    tbl, _bf = access.brand_table(dt)

    counts = None

    if vf:

        counts = {"Private": 0, "Team": 0, "Global": 0, "": 0}

        for v, n in frappe.db.sql(f"select ifnull(`{vf}`, ''), count(*) from `tab{dt}` group by 1"):

            counts[v if v in counts else ""] = n

    return {

        "doctype": dt, "label": LABELS.get(dt, dt),

        "enabled": int(r.enabled or 0), "default_visibility": r.default_visibility or "Team",

        "managers_see_private": int(r.managers_see_private or 0), "brand_limit": int(r.brand_limit or 0),

        "customer_team": int(r.customer_team or 0),

        "has_fields": bool(vf and tf), "brand_possible": bool(tbl), "counts": counts,

    }
 
 
# ------------------------------------------------------------------ settings
 
@frappe.whitelist()

def get_settings():

    _check()

    return [_row(r) for r in _settings().rules]
 
 
@frappe.whitelist()

def save_rule(doctype, data):

    _check()

    d = frappe._dict(frappe.parse_json(data))

    s = _settings()

    row = next((r for r in s.rules if r.document_type == doctype), None)

    if not row:

        frappe.throw(_("{0} is not in the list").format(doctype))

    if d.get("enabled") and not (access.visibility_field(doctype) and access.teams_field(doctype)):

        frappe.throw(_("Add the Visibility and Teams fields to {0} first").format(doctype))

    for k in ("enabled", "managers_see_private", "brand_limit", "customer_team"):

        if k in d:

            row.set(k, 1 if d.get(k) else 0)

    if d.get("default_visibility") in ("Private", "Team", "Global"):

        row.default_visibility = d.default_visibility

    s.save()

    frappe.clear_cache(doctype=doctype)

    return _row(row)
 
 
@frappe.whitelist()

def add_rule(doctype):

    _check()

    if not frappe.db.exists("DocType", doctype):

        frappe.throw(_("{0} does not exist").format(doctype))

    s = _settings()

    if any(r.document_type == doctype for r in s.rules):

        frappe.throw(_("{0} is already in the list").format(doctype))

    s.append("rules", {"document_type": doctype, "enabled": 0, "default_visibility": "Team",

                       "managers_see_private": 1, "brand_limit": 1 if access.brand_table(doctype)[0] else 0, "customer_team": 0})

    s.save()

    return _row(s.rules[-1])
 
 
@frappe.whitelist()

def search_doctypes(q=""):

    _check()

    q = (q or "").strip()

    return frappe.get_all("DocType", filters={"istable": 0, "issingle": 0, "name": ["like", f"%{q}%"]},

                          pluck="name", order_by="name asc", limit_page_length=20)
 
 
@frappe.whitelist()

def add_fields(doctype):

    """Add Visibility (Private / Team / Global) and Teams to the document, in a collapsible Access section at the end.

    Existing records get the rule's 'start as' value."""

    _check()

    s = _settings()

    row = next((r for r in s.rules if r.document_type == doctype), None)

    if not row:

        frappe.throw(_("{0} is not in the list").format(doctype))

    if access.visibility_field(doctype) and access.teams_field(doctype):

        return _row(row)

    meta = frappe.get_meta(doctype)

    last = meta.fields[-1].fieldname if meta.fields else None

    default = row.default_visibility or "Team"

    create_custom_fields({doctype: [

        {"fieldname": "siq_access_section", "label": "Access", "fieldtype": "Section Break", "collapsible": 1, "insert_after": last},

        {"fieldname": "siq_visibility", "label": "Visibility", "fieldtype": "Select", "options": "Private\nTeam\nGlobal",

         "default": default, "insert_after": "siq_access_section", "in_standard_filter": 1,

         "description": "Private: owner and their managers. Team: the teams below. Global: everyone whose role allows it."},

        {"fieldname": "siq_teams", "label": "Teams", "fieldtype": "Table MultiSelect", "options": "SaleIQ Record Team",

         "insert_after": "siq_visibility", "depends_on": "eval:doc.siq_visibility=='Team'"},

    ]}, update=True)

    frappe.db.commit()

    frappe.clear_cache(doctype=doctype)

    frappe.db.sql(f"update `tab{doctype}` set siq_visibility = %s where ifnull(siq_visibility, '') = ''", default)

    frappe.db.commit()

    return _row(row)
 
 
# ------------------------------------------------------------------ check access
 
@frappe.whitelist()

def search_users(q=""):

    _check()

    q = (q or "").strip()

    return frappe.get_all("User", filters={"user_type": "System User", "enabled": 1, "name": ["not in", ["Administrator", "Guest"]]},

                          or_filters=[["full_name", "like", f"%{q}%"], ["name", "like", f"%{q}%"]] if q else None,

                          fields=["name", "full_name"], order_by="full_name asc", limit_page_length=15)
 
 
@frappe.whitelist()

def search_records(doctype, q=""):

    _check()

    meta = frappe.get_meta(doctype)

    title = meta.title_field if meta.title_field and meta.title_field != "name" else None

    q = (q or "").strip()

    fields = ["name", "owner"] + ([title] if title else [])

    or_f = ([["name", "like", f"%{q}%"]] + ([[title, "like", f"%{q}%"]] if title else [])) if q else None

    rows = frappe.get_all(doctype, fields=fields, or_filters=or_f, order_by="modified desc", limit_page_length=15)

    users = {}

    for r in rows:

        r.title = r.get(title) if title else None

        if r.owner not in users:

            users[r.owner] = frappe.db.get_value("User", r.owner, "full_name") or r.owner

        r.owner_name = users[r.owner]

    return rows
 
 
@frappe.whitelist()

def check(user, doctype, name):

    _check()

    if not frappe.db.exists(doctype, name):

        frappe.throw(_("{0} {1} not found").format(doctype, name))

    return access.explain(user, doctype, name)

def _match(doctype, filters):

    """Records that match the filters from the Change visibility box."""

    vf = access.visibility_field(doctype)

    if not vf:

        frappe.throw(_("Add the fields to {0} first").format(doctype))

    flt = [list(f)[:4] for f in (frappe.parse_json(filters) if filters else [])]

    meta = frappe.get_meta(doctype)

    title = meta.title_field if meta.title_field and meta.title_field != "name" else None

    fields = ["name", "owner", f"{vf} as visibility"] + ([f"{title} as title"] if title else [])

    rows = frappe.get_all(doctype, filters=flt, fields=fields, order_by="modified desc", limit_page_length=0)

    return vf, flt, rows
 
 
@frappe.whitelist()

def preview_visibility(doctype, filters=None):

    """How many records match, split by Private / Team / Global, plus the first 5."""

    _check()

    vf, flt, rows = _match(doctype, filters)

    counts = {"Private": 0, "Team": 0, "Global": 0, "Not set": 0}

    for r in rows:

        counts[r.visibility if r.visibility in counts else "Not set"] += 1

    return {"matched": len(rows), "total": frappe.db.count(doctype), "counts": counts, "sample": rows[:5]}
 
 
@frappe.whitelist()

def set_visibility(doctype, visibility, filters=None, teams=None):

    """Set Visibility (and Teams, when Team) only on the records that match the filters."""

    _check()

    if visibility not in ("Private", "Team", "Global"):

        frappe.throw(_("Pick Private, Team or Global"))

    teams = [t for t in (frappe.parse_json(teams) if teams else []) if t]

    if visibility == "Team" and not teams:

        frappe.throw(_("Pick at least one team"))

    vf, flt, rows = _match(doctype, filters)

    tf = access.teams_field(doctype)

    names = [r.name for r in rows]

    for i in range(0, len(names), 1000):

        part = tuple(names[i:i + 1000])

        frappe.db.sql(f"update `tab{doctype}` set `{vf}` = %s where name in %s", (visibility, part))

        if visibility == "Team" and tf:

            frappe.db.sql("delete from `tabSaleIQ Record Team` where parenttype = %s and parentfield = %s and parent in %s",

                          (doctype, tf, part))

            for n in part:

                for idx, t in enumerate(teams, 1):

                    frappe.get_doc({"doctype": "SaleIQ Record Team", "parent": n, "parenttype": doctype,

                                    "parentfield": tf, "team": t, "idx": idx}).db_insert()

    frappe.db.commit()

    frappe.clear_cache(doctype=doctype)

    row = next((r for r in _settings().rules if r.document_type == doctype), None)

    return {"changed": len(names), "row": _row(row)}
 