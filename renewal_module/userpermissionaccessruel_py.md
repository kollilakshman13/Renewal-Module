import frappe



def _get_matching_access_rules(document_type, user):
    """Return Access Rule docs relevant to this user for this doctype.
    User-specific rule takes priority; otherwise all matching role rules are combined."""
 
    user_rule = frappe.db.get_value(
        "Access Rule",
        {"document_type": document_type, "user": user},
        "name"
    )
    if user_rule:
        return [frappe.get_cached_doc("Access Rule", user_rule)]
 
    roles = frappe.get_roles(user)
    if not roles:
        return []
 
    rule_names = frappe.get_all(
        "Access Rule",
        filters={
            "document_type": document_type,
            "role": ["in", roles],
            "user": ["in", ["", None]]
        },
        pluck="name"
    )
    return [frappe.get_cached_doc("Access Rule", n) for n in rule_names]
 
 
def generic_has_permission(doc, ptype, user):
    ptype = (ptype or "read").lower()
 
    if "System Manager" in frappe.get_roles(user):
        return True
 
    rules = _get_matching_access_rules(doc.doctype, user)
 
    for rule in rules:
        if not rule.get(f"can_{ptype}"):
            continue  # this rule doesn't grant this action; check next rule
 
        if rule.scope == "All Records":
            return True
 
        if rule.scope == "Own Only":
            if doc.owner == user:
                return True
 
        elif rule.scope == "Own + Reports Hierarchy":
            if doc.owner == user:
                return True
            if doc.owner in _get_direct_report_users(user):
                return True
 
        elif rule.scope == "Own + Sales Tree":
            if doc.owner == user:
                return True
 
            if rule.sales_person_in_child_table:
                sales_persons_on_doc = frappe.get_all(
                    "Sales Team",
                    filters={"parenttype": doc.doctype, "parent": doc.name},
                    pluck="sales_person"
                )
                for sp in sales_persons_on_doc:
                    if is_sales_user_or_team(sp, user):
                        return True
            else:
                sp_field = rule.sales_person_field
                if sp_field:
                    sales_person = doc.get(sp_field)
                    if sales_person and is_sales_user_or_team(sales_person, user):
                        return True
 
        elif rule.scope == "Own + Team":
            if doc.owner == user:
                return True
            team_field = rule.team_field
            if team_field:
                # doc-level single team link check
                if doc.get(team_field) in get_user_teams(user):
                    return True
 
    # fall back: owner/assigned always allowed to read their own
    if _is_owner_or_assigned(doc, user) and ptype == "read":
        return True
 
    return False

def is_tech_user_or_team(owner, user):

    owner_emp = frappe.db.get_value("Employee", {"user_id": owner}, "name")

    user_emp = frappe.db.get_value("Employee", {"user_id": user}, "name")
 
    if not owner_emp or not user_emp:

        return False
 
    owner_lead = frappe.db.get_value("Employee", owner_emp, "reports_to")

    if owner_lead:

        lead_user = frappe.db.get_value("Employee", owner_lead, "user_id")

        if lead_user == user:

            return True
 
    if owner_lead:

        siblings = frappe.db.get_all(

            "Employee",

            filters={"reports_to": owner_lead},

            pluck="user_id"

        )

        if user in siblings:

            return True

    return False
 
 
def is_sales_user_or_team(sales_person, user):

    employee = frappe.db.get_value("Employee", {"user_id": user}, "name")

    if not employee:

        return False
 
    sp = frappe.db.get_value(

        "Sales Person",

        {"employee": employee},

        ["name", "lft", "rgt"],

        as_dict=True

    )

    if not sp:

        return False
 
    if sp.name == sales_person:

        return True
 
    children = frappe.db.get_all(

        "Sales Person",

        filters={

            "lft": (">", sp.lft),

            "rgt": ("<", sp.rgt),

            "is_group": 0

        },

        pluck="name"

    )

    return sales_person in children
 
 
def get_tech_team_users(user):

    users = {user}

    emp = frappe.db.get_value("Employee", {"user_id": user}, "name")

    if not emp:

        return list(users)
 
    lead = frappe.db.get_value("Employee", emp, "reports_to")

    if lead:

        lead_user = frappe.db.get_value("Employee", lead, "user_id")

        if lead_user:

            users.add(lead_user)

        team = frappe.db.get_all(

            "Employee",

            filters={"reports_to": lead},

            pluck="user_id"

        )

        users.update(team)

    return list(filter(None, users))
 
 
def get_visible_sales_persons(user):

    emp = frappe.db.get_value("Employee", {"user_id": user}, "name")

    if not emp:

        return []
 
    sp = frappe.db.get_value(

        "Sales Person",

        {"employee": emp},

        ["name", "lft", "rgt"],

        as_dict=True

    )

    if not sp:

        return []
 
    children = frappe.db.get_all(

        "Sales Person",

        filters={

            "lft": (">", sp.lft),

            "rgt": ("<", sp.rgt)

        },

        pluck="name"

    )

    return [sp.name] + children
 
 
def get_user_teams(user: str) -> list[str]:

    """Return list of Team names where this user is a member (via Team Members child)."""

    if not user:

        return []

    return frappe.get_all(

        "Team Members",

        filters={"parenttype": "Team", "user": user},

        pluck="parent"

    )
 
 
def _assigned_to_exists_sql(doctype: str, user: str) -> str:

    """SQL EXISTS for ToDo assignments, safe to OR into permission queries."""

    return f"""

        EXISTS (

            SELECT 1 FROM `tabToDo` td

            WHERE td.reference_type = {frappe.db.escape(doctype)}

              AND td.reference_name = `tab{doctype}`.name

              AND td.status IN ('Open','Pending','Overdue')

              AND td.allocated_to = {frappe.db.escape(user)}

        )

    """
 
 
def _is_owner_or_assigned(doc, user: str) -> bool:

    if getattr(doc, "owner", None) == user:

        return True

    try:

        assigns = frappe.parse_json(getattr(doc, "_assign", "[]") or "[]")

    except Exception:

        assigns = []

    return isinstance(assigns, list) and user in assigns
 
 
def _get_direct_report_users(team_lead_user: str) -> list[str]:

    """Return direct-report user IDs for a team lead (Employee.reports_to based)."""

    if not team_lead_user:

        return []
 
    lead_emp = frappe.db.get_value("Employee", {"user_id": team_lead_user}, "name")

    if not lead_emp:

        return []
 
    users = frappe.get_all(

        "Employee",

        filters={"reports_to": lead_emp},

        pluck="user_id",

    )

    return [u for u in users if u]
 

def _assigned_to_exists_sql(doctype: str, user: str) -> str:
    """SQL EXISTS for ToDo assignments, safe to OR into permission queries."""
    return f"""
        EXISTS (
            SELECT 1 FROM `tabToDo` td
            WHERE td.reference_type = {frappe.db.escape(doctype)}
              AND td.reference_name = `tab{doctype}`.name
              AND td.status IN ('Open','Pending','Overdue')
              AND td.allocated_to = {frappe.db.escape(user)}
        )
    """

def _is_owner_or_assigned(doc, user: str) -> bool:
    if getattr(doc, "owner", None) == user:
        return True
 
    try:
        assigns = frappe.parse_json(getattr(doc, "_assign", "[]") or "[]")
    except Exception:
        assigns = []
    return isinstance(assigns, list) and user in assigns

def _get_direct_report_users(team_lead_user: str) -> list[str]:
    """Return direct-report user IDs for a team lead (Employee.reports_to based)."""
    if not team_lead_user:
        return []
 
    lead_emp = frappe.db.get_value("Employee", {"user_id": team_lead_user}, "name")
    if not lead_emp:
        return []
 
    users = frappe.get_all(
        "Employee",
        filters={"reports_to": lead_emp},
        pluck="user_id",
    )
    return [u for u in users if u]


def generic_permission_query(user, document_type):
    if "System Manager" in frappe.get_roles(user):
        return ""
 
    rules = _get_matching_access_rules(document_type, user)
    conditions = []
 
    for rule in rules:
        if not rule.can_read:
            continue
 
        if rule.scope == "All Records":
            return ""  # no filter at all — sees everything
 
        if rule.scope == "Own Only":
            conditions.append(f"`tab{document_type}`.owner = {frappe.db.escape(user)}")
 
        elif rule.scope == "Own + Reports Hierarchy":
            conditions.append(f"`tab{document_type}`.owner = {frappe.db.escape(user)}")
            team_users = _get_direct_report_users(user)
            if team_users:
                team_sql = ", ".join(frappe.db.escape(u) for u in team_users)
                conditions.append(f"`tab{document_type}`.owner IN ({team_sql})")
 
        elif rule.scope == "Own + Sales Tree":

            conditions.append(f"`tab{document_type}`.owner = {frappe.db.escape(user)}")
 
            sales_persons = get_visible_sales_persons(user)

            if sales_persons:

                sp_sql = ", ".join(frappe.db.escape(sp) for sp in sales_persons)
 
                if rule.sales_person_in_child_table:

                    conditions.append(f"""

                        EXISTS (

                            SELECT 1 FROM `tabSales Team` st

                            WHERE st.parenttype = {frappe.db.escape(document_type)}

                              AND st.parent = `tab{document_type}`.name

                              AND st.sales_person IN ({sp_sql})

                        )

                    """)

                elif rule.sales_person_field:

                    conditions.append(f"`tab{document_type}`.{rule.sales_person_field} IN ({sp_sql})")
 
 
        elif rule.scope == "Own + Team":
            conditions.append(f"`tab{document_type}`.owner = {frappe.db.escape(user)}")
            team_field = rule.team_field
            if team_field:
                user_teams = get_user_teams(user)
                if user_teams:
                    team_sql = ", ".join(frappe.db.escape(t) for t in user_teams)
                    conditions.append(f"`tab{document_type}`.{team_field} IN ({team_sql})")
 
    conditions.append(_assigned_to_exists_sql(document_type, user))
 
    deduped = list(dict.fromkeys(c for c in conditions if c))
    return "(" + " OR ".join(deduped) + ")" if deduped else "1=0"


def opportunity_permission_query(user):

    return generic_permission_query(user, "Opportunity")
 
 
def quotation_permission_query(user):

    return generic_permission_query(user, "Quotation")
 
 
def orc_permission_query(user):

    return generic_permission_query(user, "ORC List")

def is_account_user_or_manager(user):
    roles = frappe.get_roles(user)
    return "Accounts User" in roles or "Accounts Manager" in roles

def common_permission_query(user, doctype, sales_person_field=None):
 
    if "System Manager" in frappe.get_roles(user):

        return ""
 
    conditions = []
 
    # TECH SIDE (creator based)

    conditions.append(f"`tab{doctype}`.owner = '{user}'")
 
    tech_users = get_tech_team_users(user)

    if tech_users:

        tech_list = "', '".join(tech_users)

        conditions.append(f"`tab{doctype}`.owner IN ('{tech_list}')")
 
    # SALES SIDE

    if sales_person_field:

        sales_persons = get_visible_sales_persons(user)

        if sales_persons:

            sp_list = "', '".join(sales_persons)

            conditions.append(

                f"`tab{doctype}`.{sales_person_field} IN ('{sp_list}')"

            )
 
    return "(" + " OR ".join(conditions) + ")" if conditions else "1=0"


def has_common_permission(doc, user, sales_person_field=None):
 
    if "System Manager" in frappe.get_roles(user):

        return True
 
    if is_account_user_or_manager(user):

        return True
 
    if doc.owner == user:

        return True
 
    if is_tech_user_or_team(doc.owner, user):

        return True
 
    if sales_person_field:

        sales_person = doc.get(sales_person_field)

        if sales_person and is_sales_user_or_team(sales_person, user):

            return True
 
    if doc._assign and user in frappe.parse_json(doc._assign):

        return True
 
    return False
 

def cof_has_permission(doc, ptype, user):

    ptype = (ptype or "read").lower()
 
    if "System Manager" in frappe.get_roles(user):

        return True
 
    if is_account_user_or_manager(user):

        if ptype in ("read", "write", "submit"):

            return True   # write/submit allowed; field-guard limits edits to status only

        return False       # no create/delete/cancel/amend
 
    return generic_has_permission(doc, ptype, user)
 
 
def cof_permission_query(user):

    if "System Manager" in frappe.get_roles(user):

        return ""
 
    if is_account_user_or_manager(user):

        return ""
 
    return generic_permission_query(user, "Customer Order Form")
 