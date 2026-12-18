import frappe
import json
from frappe import _
from renewal_module.user_permissions1 import task_has_permission, task_permission_query


def _get_task_doc(task_name: str, ptype: str = "read"):
    """Load a Task doc and enforce document-level permission."""
    if not task_name:
        frappe.throw(_("Task not specified."))

    doc = frappe.get_doc("Task", task_name)
    if not task_has_permission(doc, ptype, frappe.session.user):
        frappe.throw(_("Not permitted"), frappe.PermissionError)
    return doc


def _build_task_filters(status=None, id=None, filters=None):
    """Build Frappe list filters so the custom page matches standard Task permissions."""
    frappe_filters = []

    if status:
        status_list = status
        if isinstance(status_list, str):
            try:
                parsed = json.loads(status_list)
                if isinstance(parsed, (list, tuple)):
                    status_list = parsed
                else:
                    status_list = [status_list]
            except Exception:
                status_list = [s.strip() for s in status_list.split(",") if s.strip()]

        if isinstance(status_list, (list, tuple)):
            status_list = [s for s in status_list if s]

        if isinstance(status_list, (list, tuple)) and len(status_list) > 1:
            frappe_filters.append(["Task", "status", "in", list(status_list)])
        elif isinstance(status_list, (list, tuple)) and len(status_list) == 1:
            frappe_filters.append(["Task", "status", "=", status_list[0]])
        elif isinstance(status_list, str) and status_list:
            frappe_filters.append(["Task", "status", "=", status_list])

    if id:
        frappe_filters.append(["Task", "name", "like", f"%{id}%"])

    if filters:
        try:
            filters_obj = json.loads(filters) if isinstance(filters, str) else filters
        except Exception:
            filters_obj = []

        for f in (filters_obj or []):
            try:
                doctype = "Task"
                if isinstance(f, dict):
                    doctype = f.get("doctype") or "Task"
                    field = f.get("fieldname") or f.get("field") or ""
                    operator = (f.get("operator") or "=").lower().strip()
                    val = f.get("value")
                elif isinstance(f, (list, tuple)):
                    if len(f) >= 4:
                        doctype, field, operator, val = f[0], f[1], f[2], f[3]
                    elif len(f) == 3:
                        field, operator, val = f[0], f[1], f[2]
                    else:
                        continue
                    doctype = doctype or "Task"
                    operator = (operator or "=").lower().strip()
                else:
                    continue
            except Exception:
                continue

            if not field:
                continue

            if "." in field:
                field = field.split(".", 1)[1]

            if operator in ("=", "=="):
                operator = "="
            elif operator in ("!=", "<>", "not equals"):
                operator = "!="
            elif operator in ("like", "contains"):
                operator = "like"
                val = f"%{val}%"
            elif operator in ("not like", "does not contain"):
                operator = "not like"
                val = f"%{val}%"
            elif operator == "after":
                operator = ">"
            elif operator == "before":
                operator = "<"
            elif operator == "on or after":
                operator = ">="
            elif operator == "on or before":
                operator = "<="
            elif operator in ("in", "not in", "nin") and isinstance(val, str):
                val = [v.strip() for v in val.split(",") if v.strip()]
                operator = "not in" if operator in ("not in", "nin") else "in"
            elif operator == "between" and isinstance(val, str) and "," in val:
                val = [v.strip() for v in val.split(",", 1)]
            elif operator == "is":
                val_lower = str(val).lower().strip()
                if val_lower in ("set", "not null"):
                    val = "set"
                elif val_lower in ("not set", "null"):
                    val = "not set"

            frappe_filters.append([doctype or "Task", field, operator, val])

    return frappe_filters


@frappe.whitelist()
def get_list_data(start=0, page_length=20, status=None, id=None, filters=None):
    """
    Fetch paginated list of Task records.
    Uses Frappe's standard `get_list` so permissions match the normal Task list view.
    """
    start = int(start or 0)
    page_length = int(page_length or 20)
    frappe_filters = _build_task_filters(status=status, id=id, filters=filters)

    current_user = frappe.session.user
    try:
        permission_filter = task_permission_query(current_user) or ""
    except Exception:
        frappe.log_error(frappe.get_traceback(), "tasks.get_list_data permission query error")
        return {"data": [], "total": 0}

    conditions = ["`tabTask`.`docstatus` != 2"]
    values = {}
    param_counter = 0

    if permission_filter == "1=0":
        return {"data": [], "total": 0}
    if permission_filter and permission_filter not in ("1=1", ""):
        conditions.append(f"({permission_filter.replace('%', '%%')})")

    for f in frappe_filters:
        if not isinstance(f, (list, tuple)) or len(f) < 4:
            continue

        doctype = f[0] or "Task"
        field_name = f[1]
        operator = str(f[2]).lower().strip()
        field_value = f[3]

        if doctype and doctype != "Task":
            continue
        if not field_name:
            continue

        if "." in field_name:
            field_parts = field_name.split(".", 1)
            if len(field_parts) == 2:
                doctype = field_parts[0] or doctype
                field_name = field_parts[1]
            if doctype and doctype != "Task":
                continue

        if not field_name.replace("_", "").isalnum():
            continue

        column = f"`tabTask`.`{field_name}`"

        if operator in ("=", "=="):
            key = f"param_{param_counter}"
            param_counter += 1
            conditions.append(f"{column} = %({key})s")
            values[key] = field_value
        elif operator in ("!=", "<>", "not equals"):
            key = f"param_{param_counter}"
            param_counter += 1
            conditions.append(f"{column} != %({key})s")
            values[key] = field_value
        elif operator in ("like", "contains"):
            key = f"param_{param_counter}"
            param_counter += 1
            conditions.append(f"{column} LIKE %({key})s")
            values[key] = field_value
        elif operator in ("not like", "does not contain"):
            key = f"param_{param_counter}"
            param_counter += 1
            conditions.append(f"{column} NOT LIKE %({key})s")
            values[key] = field_value
        elif operator in ("in", "not in", "nin"):
            if isinstance(field_value, str):
                field_value = [v.strip() for v in field_value.split(",") if v.strip()]
            if not isinstance(field_value, (list, tuple)):
                field_value = [field_value]

            placeholders = []
            for value in field_value:
                key = f"param_{param_counter}"
                param_counter += 1
                placeholders.append(f"%({key})s")
                values[key] = value

            if placeholders:
                sql_operator = "NOT IN" if operator in ("not in", "nin") else "IN"
                conditions.append(f"{column} {sql_operator} ({', '.join(placeholders)})")
        elif operator == "between":
            if isinstance(field_value, str):
                field_value = [v.strip() for v in field_value.split(",", 1)]
            if isinstance(field_value, (list, tuple)) and len(field_value) == 2:
                key_start = f"param_{param_counter}"
                param_counter += 1
                key_end = f"param_{param_counter}"
                param_counter += 1
                conditions.append(f"{column} BETWEEN %({key_start})s AND %({key_end})s")
                values[key_start] = field_value[0]
                values[key_end] = field_value[1]
        elif operator == "is":
            value_text = str(field_value).lower().strip()
            if value_text in ("set", "not null"):
                conditions.append(f"{column} IS NOT NULL")
            elif value_text in ("not set", "null"):
                conditions.append(f"{column} IS NULL")

    try:
        where_clause = " AND ".join(conditions) if conditions else "1=1"
        total_sql = f"SELECT COUNT(*) AS total FROM `tabTask` WHERE {where_clause}"
        total_result = frappe.db.sql(total_sql, values, as_dict=True)
        total = int((total_result[0] or {}).get("total", 0)) if total_result else 0
    except Exception:
        frappe.log_error(frappe.get_traceback(), "tasks.get_list_data COUNT error")
        return {"data": [], "total": 0}

    try:
        values["limit_start"] = start
        values["page_length"] = page_length
        data_sql = f"""
            SELECT
                name,
                subject,
                status,
                priority,
                exp_start_date,
                exp_end_date,
                project,
                modified,
                creation,
                modified_by,
                _comments
            FROM `tabTask`
            WHERE {where_clause}
            ORDER BY modified DESC
            LIMIT %(limit_start)s, %(page_length)s
        """
        data = frappe.db.sql(data_sql, values, as_dict=True)
        for r in data:
            raw = r.get("_comments") or "[]"
            try:
                parsed = json.loads(raw)
                r["comment_count"] = len(parsed) if isinstance(parsed, list) else 0
            except Exception:
                r["comment_count"] = 0
    except Exception:
        frappe.log_error(frappe.get_traceback(), "tasks.get_list_data SELECT error")
        return {"data": [], "total": 0}

    return {
        "data": data,
        "total": total,
    }


def _safe_has_permission(ptype):
    """Returns True/False for Task permission without raising exceptions."""
    try:
        return bool(frappe.has_permission(doctype="Task", ptype=ptype))
    except Exception:
        return False


@frappe.whitelist()
def get_task_permissions():
    """
    Returns boolean dictionary indicating if the current user has
    permissions for 'Task' doctype. Uses a safe wrapper so non-admin
    users with role-based permissions get True, and those without get False
    (never an exception).
    """
    return {
        "read":   _safe_has_permission("read"),
        "write":  _safe_has_permission("write"),
        "delete": _safe_has_permission("delete"),
        "export": _safe_has_permission("export"),
        "print":  _safe_has_permission("print"),
    }


@frappe.whitelist()
def get_task_activity(task_name):
    """Return chronological activity timeline for a task."""
    if not task_name:
        return []

    doc = _get_task_doc(task_name, "read")
    activity = []

    # --- 1. Comments ---
    comments = frappe.get_all(
        "Comment",
        filters={"reference_doctype": "Task", "reference_name": task_name},
        fields=["content", "creation", "owner", "comment_type", "comment_email"],
        order_by="creation desc"
    )

    comment_type_map = {
        "Comment": ("Commented", "warning"),
        "Like": ("Liked", "info"),
        "Info": ("Info Added", "secondary"),
        "Label": ("Label Added", "secondary"),
        "Workflow": ("Workflow Updated", "purple"),
        "Created": ("Document Created", "danger"),
        "Submitted": ("Submitted", "success"),
        "Cancelled": ("Cancelled", "danger"),
        "Updated": ("Updated", "info"),
        "Deleted": ("Deleted", "danger"),
        "Assigned": ("Assigned", "info"),
        "Assignment Completed": ("Assignment Completed", "success"),
        "Attachment": ("File Attached", "info"),
        "Attachment Removed": ("File Removed", "dark"),
        "Shared": ("Shared", "primary"),
        "Unshared": ("Unshared", "dark"),
        "Bot": ("Bot Activity", "secondary"),
        "Relinked": ("Relinked", "warning"),
        "Edit": ("Edited", "info")
    }

    for c in comments:
        user_fullname = frappe.utils.get_fullname(c.owner)
        comment_label, comment_color = comment_type_map.get(c.comment_type, ("Activity", "info"))
        desc = frappe.utils.strip_html_tags(c.content or "")

        activity.append({
            "type": c.comment_type,
            "title": f"{c.comment_email or user_fullname} {comment_label}",
            "description": desc,
            "timestamp": frappe.utils.format_datetime(c.creation, "medium"),
            "by": user_fullname,
            "color": comment_color,
            "is_html": True
        })

    # --- 2. Communications (Emails) ---
    communications = frappe.get_all(
        "Communication",
        filters={"reference_doctype": "Task", "reference_name": task_name},
        fields=["subject", "content", "sender_full_name", "creation", "communication_type", "sender", "recipients"],
        order_by="creation desc"
    )
    
    for c in communications:
        activity.append({
            "type": "Communication",
            "title": f"Notification sent to {c.recipients}" or "Communication Added",
            "description": c.content or "",
            "timestamp": frappe.utils.format_datetime(c.creation, "medium"),
            "by": c.sender_full_name or "System",
            "color": "info",
            "is_html": True
        })

    # --- 3. Status Changes ---
    versions = frappe.get_all(
        "Version",
        filters={"ref_doctype": "Task", "docname": task_name},
        fields=["data", "creation", "owner"],
        order_by="creation desc"
    )
    
    for v in versions:
        data = frappe.parse_json(v.data)
        if data and "changed" in data:
            for change in data["changed"]:
                if change[0] == "status":
                    old_status, new_status = change[1], change[2]
                    user_fullname = frappe.utils.get_fullname(v.owner)
                    activity.append({
                        "type": "Status Change",
                        "title": f'Status Changed to "{new_status}"',
                        "description": f'Status updated from {old_status or "None"} to {new_status}.',
                        "timestamp": frappe.utils.format_datetime(v.creation, "medium"),
                        "by": user_fullname,
                        "color": "info",
                        "is_html": False
                    })

    # --- 4. Created Event ---
    activity.append({
        "type": "Created",
        "title": "Task Created",
        "description": "Task record created.",
        "timestamp": frappe.utils.format_datetime(doc.creation, "medium"),
        "by": frappe.utils.get_fullname(doc.owner) if doc.owner else frappe.session.user,
        "color": "danger",
        "is_html": False
    })

    activity.sort(key=lambda x: frappe.utils.get_datetime(x["timestamp"]), reverse=True)
    return activity


def _normalize_comment_mentions(content: str) -> str:
    """Ensure mention markup matches Frappe's expected data-id attribute."""
    if not content:
        return content

    try:
        from bs4 import BeautifulSoup
        soup = BeautifulSoup(content, 'html.parser')
    except Exception:
        return content

    for node in soup.find_all(class_="mention"):
        data_id = node.get("data-id", "")
        if data_id and "@" in data_id:
            node["data-mention-email"] = data_id

    return str(soup)


@frappe.whitelist()
def add_task_comment(task_name, content):
    """Add a comment to a task."""
    if not task_name or not content:
        frappe.throw("Missing required fields")

    # Normalize mention markup
    content = _normalize_comment_mentions(content)

    doc = _get_task_doc(task_name, "read")
    doc.add_comment("Comment", content)
    frappe.db.commit()

    # Mentioned users are emailed (and get a bell notification) by Frappe itself when the
    # comment is saved, so no extra email is sent here (it used to arrive twice).

    return {"message": "Comment added successfully"}


@frappe.whitelist()
def get_task_details(task_name):
    """Fetch task details."""
    if not task_name:
        return {}

    doc = _get_task_doc(task_name, "read")
    data = doc.as_dict()

    # Add readable display fields for detail UI
    data["owner_full_name"] = frappe.utils.get_fullname(doc.owner) if doc.owner else ""
    data["modified_by_full_name"] = frappe.utils.get_fullname(doc.modified_by) if doc.modified_by else ""

    assignee_emails = []
    for row in (doc.custom_users or []):
        email = getattr(row, "user", None)
        if email:
            assignee_emails.append(email)

    assignee_names = []
    if assignee_emails:
        users = frappe.get_all(
            "User",
            filters={"name": ["in", assignee_emails]},
            fields=["name", "full_name"]
        )
        name_map = {u.name: (u.full_name or u.name) for u in users}
        assignee_names = [name_map.get(email, email) for email in assignee_emails]

    data["assignees_display"] = assignee_names
    
    # Add activity
    data["activity"] = get_task_activity(task_name)
    
    return data


@frappe.whitelist()
def get_task_notes(task_name):
    """Return Task child table custom_note (ticketss-style model)."""
    if not task_name:
        return {"notes": []}

    doc = _get_task_doc(task_name, "read")
    notes = []

    for row in (doc.custom_note or []):
        owner = row.owner or ""
        created_by = getattr(row, "created_by", None) or owner
        custom_role = getattr(row, "custom_role", "") or ""
        notes.append({
            "idx": row.idx,
            "name": row.name,
            "description": row.note,
            "note": row.note,
            "note_type": "Internal",
            "creation": row.timestamp or row.creation,
            "timestamp": row.timestamp or row.creation,
            "owner": owner,
            "created_by": created_by,
            "custom_role": custom_role,
        })

    notes.sort(key=lambda x: x.get("creation") or "", reverse=True)
    return {"notes": notes}


@frappe.whitelist()
def add_task_note(task_name, note_text):
    """Add a note row to Task.custom_note and return updated notes."""
    if not task_name or not note_text:
        frappe.throw("Missing task_name or note_text")

    doc = _get_task_doc(task_name, "write")
    user = frappe.session.user
    user_doc = frappe.get_doc("User", user)
    full_name = user_doc.full_name or user
    role_profile = user_doc.role_profile_name or ""

    row = doc.append("custom_note", {
        "note": note_text,
        "timestamp": frappe.utils.now_datetime(),
        "owner": user,
    })

    if hasattr(row, "created_by"):
        row.created_by = full_name
    if hasattr(row, "custom_role"):
        row.custom_role = role_profile

    doc.save(ignore_permissions=True)
    frappe.db.commit()

    return get_task_notes(task_name)


@frappe.whitelist()
def update_task_note(task_name, idx, note_text):
    """Edit a task note row by idx."""
    doc = _get_task_doc(task_name, "write")
    found = False

    for row in (doc.custom_note or []):
        if row.idx == int(idx):
            row.note = note_text
            found = True
            break

    if not found:
        frappe.throw("Note not found")

    doc.save(ignore_permissions=True)
    frappe.db.commit()

    return get_task_notes(task_name)


@frappe.whitelist()
def delete_task_note(task_name, idx):
    """Delete a task note row by idx."""
    doc = _get_task_doc(task_name, "write")
    doc.custom_note = [row for row in (doc.custom_note or []) if row.idx != int(idx)]

    doc.save(ignore_permissions=True)
    frappe.db.commit()

    return get_task_notes(task_name)


@frappe.whitelist()
def get_task_calls(task_name):
    """Return Call List docs linked to this Task."""
    if not task_name:
        return []

    _get_task_doc(task_name, "read")

    try:
        return frappe.get_list(
            "Call List",
            filters={"reference": "Task", "reference_to": task_name},
            fields=[
                "name",
                "subject",
                "status",
                "owner",
                "name1",
                "start_date",
                "start_timing",
                "end_date",
                "end_timing",
                "creation",
            ],
            order_by="creation desc",
        )
    except Exception:
        frappe.log_error(frappe.get_traceback(), "get_task_calls")
        return []


@frappe.whitelist()
def get_task_appointments(task_name):
    """Return Appointment docs linked to this Task."""
    if not task_name:
        return []

    _get_task_doc(task_name, "read")

    try:
        appointments = frappe.get_list(
            "Appointment",
            filters={"reference": "Task", "reference_to": task_name},
            fields=[
                "name",
                "customer_name",
                "status",
                "creation",
                "custom_start_date",
                "custom_end_date",
                "custom_start_time",
                "custom_end_time",
                "customer_phone_number",
                "customer_email",
                "subject",
                "owner",
            ],
            order_by="creation desc",
        )

        if not appointments:
            return appointments

        field = frappe.get_meta("Appointment").get_field("custom_participants")
        child_doctype = field.options if field else None
        if not child_doctype or not frappe.db.exists("DocType", child_doctype):
            for row in appointments:
                row.custom_participants = []
            return appointments

        docnames = [row.name for row in appointments]
        participant_rows = frappe.get_all(
            child_doctype,
            filters={
                "parent": ["in", docnames],
                "parenttype": "Appointment",
                "parentfield": "custom_participants",
            },
            fields=["parent", "user"],
        )

        participants_by_parent = {}
        for participant in participant_rows:
            participants_by_parent.setdefault(participant.parent, []).append(participant.user)

        for row in appointments:
            row.custom_participants = participants_by_parent.get(row.name, [])

        return appointments
    except Exception:
        frappe.log_error(frappe.get_traceback(), "get_task_appointments")
        return []


@frappe.whitelist()
def get_related_tasks(task_name):
    """Return child tasks where parent_task points to this task."""
    if not task_name:
        return []

    _get_task_doc(task_name, "read")

    try:
        tasks = frappe.get_list(
            "Task",
            filters={"parent_task": task_name},
            fields=["name", "subject", "status", "priority", "creation", "exp_end_date", "owner"],
            order_by="creation desc",
        )

        if not tasks:
            return tasks

        field = frappe.get_meta("Task").get_field("custom_users")
        child_doctype = field.options if field else "Task Users"
        if not child_doctype or not frappe.db.exists("DocType", child_doctype):
            child_doctype = "Task Users"

        task_names = [task.get("name") for task in tasks if task.get("name")]
        users_by_task = {}
        if task_names:
            rows = frappe.get_all(
                child_doctype,
                filters={
                    "parent": ["in", task_names],
                    "parenttype": "Task",
                    "parentfield": "custom_users",
                },
                fields=["parent", "user", "idx"],
                order_by="idx asc",
                ignore_permissions=True,
            )
            for row in rows:
                parent = row.get("parent")
                user = row.get("user")
                if not parent or not user:
                    continue
                users_by_task.setdefault(parent, []).append({
                    "user": user,
                    "idx": row.get("idx"),
                })

        for task in tasks:
            task["custom_users"] = users_by_task.get(task.get("name"), [])

        return tasks
    except Exception:
        frappe.log_error(frappe.get_traceback(), "get_related_tasks")
        return []


@frappe.whitelist()
def get_enabled_users():
    """Get list of enabled users for mentions."""
    users = frappe.get_all(
        "User",
        filters={"enabled": 1},
        fields=["name", "full_name", "email"],
        order_by="full_name asc",
        ignore_permissions=True,
    )
    return users


@frappe.whitelist()
def get_users_basic_info(users):
    """Fetch minimal User info safely (image + name)."""
    if isinstance(users, str):
        users = frappe.parse_json(users)

    if not users:
        return []

    return frappe.get_all(
        "User",
        filters={"name": ["in", users]},
        fields=["name", "full_name", "user_image"],
        ignore_permissions=True,
    )


@frappe.whitelist()
def send_task_email(task_name, recipients, subject, content, cc="", bcc="", send_me_a_copy=0, attachments=None):
    """
    Sends an email from the Task and logs it as a Communication.
    """
    if not task_name or not recipients or not subject or not content:
        frappe.throw("Missing required fields for email")

    _get_task_doc(task_name, "read")
    user = frappe.session.user
    
    # Optional attachments handling
    parsed_attachments = []
    if attachments:
        if isinstance(attachments, str):
            try:
                attachments = frappe.parse_json(attachments)
            except Exception:
                attachments = []
        for att in attachments:
            if isinstance(att, dict) and att.get("file_url"):
                parsed_attachments.append({"file_url": att.get("file_url")})
            elif isinstance(att, str):
                parsed_attachments.append({"file_url": att})

    cc_list = [e.strip() for e in cc.split(",")] if cc else []
    if frappe.utils.cint(send_me_a_copy):
        user_email = frappe.db.get_value("User", user, "email") or user
        if user_email not in cc_list and user_email not in recipients:
            cc_list.append(user_email)
            
    final_cc = ", ".join(cc_list)

    frappe.sendmail(
        recipients=recipients,
        cc=final_cc,
        bcc=bcc,
        subject=subject,
        message=content,
        reference_doctype="Task",
        reference_name=task_name,
        attachments=parsed_attachments,
        sender=user,
        reply_to=user,
        now=True
    )

    return {"message": "Email sent"}


# =====================================================================
# SaleIQ Tasks board (list / detail / 3-step wizard)
# =====================================================================
from datetime import timedelta

DEFAULT_TASK_TYPES = ["Follow-up", "Demo", "Pricing", "Site survey", "Proposal", "Meeting", "Other"]
OPEN_STATUSES = ("Open", "Working", "Pending Review", "Overdue")
LINK_DOCTYPES = [
    "Business Requirement", "Lead", "Opportunity", "Appointment", "Customer",
    "Call List", "Issue", "Quotation", "Customer Order Form", "Supplier Quotation",
    "Renewal List", "ORC List",
]
TITLE_FIELDS = ("customer_name", "party_name", "lead_name", "company_name", "customer",
                "supplier_name", "title", "name1", "subject")


def _parse(value, default=None):
    if value is None or value == "":
        return default
    if isinstance(value, str):
        try:
            return json.loads(value)
        except Exception:
            return value
    return value


def _team_users(user):
    """Users in the same Employee department as `user` (including user)."""
    dept = frappe.db.get_value("Employee", {"user_id": user, "status": "Active"}, "department")
    if not dept:
        return [user]
    users = frappe.get_all(
        "Employee",
        filters={"department": dept, "status": "Active", "user_id": ["is", "set"]},
        pluck="user_id",
    )
    return list(set(users + [user]))


def _assigned_sql(users, values, key):
    values[key] = tuple(users) or ("",)
    return (
        "(`tabTask`.owner IN %({k})s OR EXISTS (SELECT 1 FROM `tabTask Users` tu "
        "WHERE tu.parent = `tabTask`.name AND tu.parenttype = 'Task' AND tu.user IN %({k})s))"
    ).format(k=key)


def _as_list(v):
    v = _parse(v, [])
    if v in (None, ""):
        return []
    if isinstance(v, (list, tuple)):
        return [x for x in v if x not in (None, "")]
    return [v]


def _in_sql(col, items, values, key, negate=False):
    values[key] = tuple(items) or ("",)
    return f"{col} {'NOT IN' if negate else 'IN'} %({key})s"


# fields the advanced filter may use on Task itself (meta fields + standard columns)
TASK_STD_FIELDS = {"name", "owner", "creation", "modified", "modified_by", "docstatus"}


def _adv_condition(dt, fn, op, val, key, values):
    """One advanced-filter condition (Task field or a Task child-table field), Opp list v3 style."""
    from renewal_module.custom_module.page.opp_list_v3.opp_list_v3 import (
        OP_ALIAS_MAP, VALID_ADV_OPS, build_sql_condition,
    )

    op = OP_ALIAS_MAP.get(str(op or "").strip().lower(), str(op or "").strip().lower())
    if op not in VALID_ADV_OPS or op.endswith("descendants of") or "ancestors of" in op:
        return None

    task_meta = frappe.get_meta("Task")
    child_tables = {f.options: f.fieldname for f in task_meta.fields
                    if f.fieldtype in ("Table", "Table MultiSelect") and f.options}

    if dt in ("", None, "Task") or dt not in child_tables:
        if fn not in TASK_STD_FIELDS and not task_meta.has_field(fn):
            return None
        table, meta = "`tabTask`", task_meta
    else:
        meta = frappe.get_meta(dt)
        if fn not in TASK_STD_FIELDS and not meta.has_field(fn):
            return None
        table = f"`tab{dt}`"

    # a plain date compared with a Datetime column -> compare the date part
    df = meta.get_field(fn)
    is_dt = (df and df.fieldtype == "Datetime") or fn in ("creation", "modified")
    if is_dt and op in ("=", "!=", ">", "<", ">=", "<=") and isinstance(val, str) and len(val.strip()) == 10:
        values[key] = val.strip()
        cond = f"DATE({table}.`{fn}`) {op} %({key})s"
    else:
        cond = build_sql_condition(table, fn, op, val, key, values)
    if not cond:
        return None
    if table == "`tabTask`":
        return cond
    return (f"`tabTask`.name IN (SELECT DISTINCT parent FROM {table} "
            f"WHERE parenttype = 'Task' AND {cond})")


def _parse_adv(adv_filters):
    if isinstance(adv_filters, str) and adv_filters.strip().startswith("%"):
        from urllib.parse import unquote
        adv_filters = unquote(adv_filters)  # old pages link with an encoded ?filters= value
    out = []
    for cond in _as_list(adv_filters):
        if not isinstance(cond, (list, tuple)) or len(cond) < 3:
            continue
        if len(cond) >= 4:
            out.append((str(cond[0] or "Task"), str(cond[1]), cond[2], cond[3]))
        elif ":" in str(cond[0]):
            dt, fn = str(cond[0]).split(":", 1)
            out.append((dt, fn, cond[1], cond[2]))
        else:
            out.append(("Task", str(cond[0]), cond[1], cond[2]))
    return out


def _board_conditions(scope="my", search=None, quick=None, adv_filters=None, filters=None):
    """WHERE parts for the board.

    quick: {"ids": [...], "assigned": [...], "types": [...], "statuses": [...], "priorities": [...],
            "references": [...] ("__none__" = not linked), "owners": [...], "due": "today|week|..."}
    adv_filters: [[doctype, fieldname, op, value], ...]  (Task or Task child tables)
    filters: legacy ?filters= deep-link format, treated like adv_filters.
    """
    user = frappe.session.user
    conditions = ["`tabTask`.docstatus != 2", "IFNULL(`tabTask`.is_template, 0) = 0"]
    values = {}

    perm = task_permission_query(user) or ""
    if perm == "1=0":
        return None, None
    if perm and perm not in ("1=1", ""):
        conditions.append(f"({perm.replace('%', '%%')})")

    if scope == "my":
        conditions.append(_assigned_sql([user], values, "scope_users"))
    elif scope == "team":
        conditions.append(_assigned_sql(_team_users(user), values, "scope_users"))

    if search:
        values["search"] = f"%{search.strip()}%"
        conditions.append(
            "(`tabTask`.name LIKE %(search)s OR `tabTask`.subject LIKE %(search)s "
            "OR `tabTask`.reference_to LIKE %(search)s OR `tabTask`.description LIKE %(search)s)"
        )

    q = _parse(quick, {}) or {}
    if not isinstance(q, dict):
        q = {}
    ids = _as_list(q.get("ids"))
    if ids:
        conditions.append(_in_sql("`tabTask`.name", ids, values, "q_ids"))
    types = _as_list(q.get("types"))
    if types:
        none = "__none__" in types
        rest = [t for t in types if t != "__none__"]
        parts = ([_in_sql("`tabTask`.type", rest, values, "q_types")] if rest else []) + (["IFNULL(`tabTask`.type, '') = ''"] if none else [])
        conditions.append("(" + " OR ".join(parts) + ")")
    statuses = [x for x in _as_list(q.get("statuses")) if x]
    if statuses:
        conditions.append("(" + " OR ".join(_status_sql(st, values, f"q_st{i}") for i, st in enumerate(statuses)) + ")")
    prios = _as_list(q.get("priorities"))
    if prios:
        conditions.append(_in_sql("`tabTask`.priority", prios, values, "q_prios"))
    refs = _as_list(q.get("references"))
    if refs:
        none = "__none__" in refs
        rest = [r for r in refs if r != "__none__"]
        parts = ([_in_sql("`tabTask`.reference", rest, values, "q_refs")] if rest else []) + (["IFNULL(`tabTask`.reference, '') = ''"] if none else [])
        conditions.append("(" + " OR ".join(parts) + ")")
    owners = _as_list(q.get("owners"))
    if owners:
        conditions.append(_in_sql("`tabTask`.owner", owners, values, "q_owners"))
    assigned = _as_list(q.get("assigned"))
    if assigned:
        values["q_assigned"] = tuple(assigned)
        conditions.append("EXISTS (SELECT 1 FROM `tabTask Users` qa WHERE qa.parent = `tabTask`.name "
                          "AND qa.parenttype = 'Task' AND qa.user IN %(q_assigned)s)")

    due = q.get("due")
    if due:
        today = frappe.utils.nowdate()
        values["today"] = today
        if due == "today":
            conditions.append("DATE(`tabTask`.exp_end_date) = %(today)s")
        elif due == "week":
            values["week_start"] = frappe.utils.get_first_day_of_week(today)
            values["week_end"] = frappe.utils.get_last_day_of_week(today)
            conditions.append("DATE(`tabTask`.exp_end_date) BETWEEN %(week_start)s AND %(week_end)s")
        elif due == "next7":
            values["next7"] = frappe.utils.add_days(today, 7)
            conditions.append("DATE(`tabTask`.exp_end_date) BETWEEN %(today)s AND %(next7)s")
        elif due == "overdue":
            conditions.append(
                "(`tabTask`.status = 'Overdue' OR (`tabTask`.status IN ('Open','Working','Pending Review') "
                "AND `tabTask`.exp_end_date < NOW()))"
            )
        elif due == "none":
            conditions.append("`tabTask`.exp_end_date IS NULL")

    for i, (dt, fn, op, val) in enumerate(_parse_adv(adv_filters) + _parse_adv(filters)):
        if not fn or not fn.replace("_", "").isalnum():
            continue
        try:
            cond = _adv_condition(dt, fn, op, val, f"adv_{i}", values)
        except Exception:
            frappe.log_error(frappe.get_traceback(), "tasks advanced filter")
            cond = None
        if cond:
            conditions.append(cond)

    return conditions, values


_PAST_DUE = "IFNULL(`tabTask`.exp_end_date < NOW(), 0)"


def _status_sql(status, values, key):
    """WHERE part for one status, matching what the list shows: an Open / Working / Pending Review
    task past its end date is shown (and filtered) as Overdue."""
    values[key] = status
    if status in ("Open", "Working", "Pending Review"):
        return f"(`tabTask`.status = %({key})s AND NOT {_PAST_DUE})"
    if status == "Overdue":
        return ("(`tabTask`.status = 'Overdue' OR (`tabTask`.status IN ('Open','Working','Pending Review') "
                f"AND {_PAST_DUE}))")
    return f"`tabTask`.status = %({key})s"


def _status_options():
    f = frappe.get_meta("Task").get_field("status")
    return [o for o in ((f.options or "").split("\n") if f else []) if o]


TAB_SQL = {
    "all": "1=1",
    # past-due tasks are shown as Overdue, so they belong to the Overdue tab only
    "open": "(`tabTask`.status = 'Open' AND NOT IFNULL(`tabTask`.exp_end_date < NOW(), 0))",
    "working": "(`tabTask`.status = 'Working' AND NOT IFNULL(`tabTask`.exp_end_date < NOW(), 0))",
    "review": "(`tabTask`.status = 'Pending Review' AND NOT IFNULL(`tabTask`.exp_end_date < NOW(), 0))",
    "overdue": "(`tabTask`.status = 'Overdue' OR (`tabTask`.status IN ('Open','Working','Pending Review') AND `tabTask`.exp_end_date < NOW()))",
    "done": "`tabTask`.status = 'Completed'",
}


def _user_cards(users):
    """full_name / designation / department for a list of users."""
    users = [u for u in set(users or []) if u]
    if not users:
        return {}
    out = {u.name: {"user": u.name, "full_name": u.full_name or u.name, "image": u.user_image,
                    "designation": "", "department": ""}
           for u in frappe.get_all("User", filters={"name": ["in", users]},
                                   fields=["name", "full_name", "user_image"], ignore_permissions=True)}
    for e in frappe.get_all("Employee", filters={"user_id": ["in", users]},
                            fields=["user_id", "designation", "department"], ignore_permissions=True):
        if e.user_id in out:
            out[e.user_id]["designation"] = e.designation or ""
            out[e.user_id]["department"] = _clean_dept(e.department)
    for u in users:
        out.setdefault(u, {"user": u, "full_name": u, "image": None, "designation": "", "department": ""})
    return out


def _clean_dept(dept):
    """'Technical - 64N' -> 'Technical'"""
    if not dept:
        return ""
    return dept.rsplit(" - ", 1)[0] if " - " in dept else dept


def _link_titles(pairs):
    """{(doctype, name): title} for linked records."""
    by_dt = {}
    for dt, dn in pairs:
        if dt and dn:
            by_dt.setdefault(dt, set()).add(dn)
    titles = {}
    for dt, names in by_dt.items():
        try:
            if not frappe.db.exists("DocType", dt):
                continue
            meta = frappe.get_meta(dt)
            field = next((f for f in TITLE_FIELDS if meta.has_field(f)), None) or meta.title_field
            if not field:
                continue
            for r in frappe.get_all(dt, filters={"name": ["in", list(names)]},
                                    fields=["name", field], ignore_permissions=True):
                titles[(dt, r.name)] = r.get(field) or ""
        except Exception:
            continue
    return titles


@frappe.whitelist()
def get_tasks_board(start=0, page_length=20, scope="my", tab="all", search=None, quick=None,
                    adv_filters=None, filters=None):
    start, page_length = int(start or 0), int(page_length or 20)
    conditions, values = _board_conditions(scope, search, quick, adv_filters, filters)
    empty_counts = {k: 0 for k in TAB_SQL}
    if conditions is None:
        return {"data": [], "total": 0, "counts": empty_counts, "kpis": {}}

    where = " AND ".join(conditions)

    # Tab counts (respecting scope + search + dropdown filters)
    counts_sql = ", ".join(f"SUM(CASE WHEN {sql} THEN 1 ELSE 0 END) AS `{k}`" for k, sql in TAB_SQL.items())
    row = frappe.db.sql(f"SELECT {counts_sql} FROM `tabTask` WHERE {where}", values, as_dict=True)
    counts = {k: int((row[0] or {}).get(k) or 0) for k in TAB_SQL} if row else empty_counts

    tab_where = where + " AND " + TAB_SQL.get(tab, "1=1")
    values.update({"limit_start": start, "page_length": page_length})
    data = frappe.db.sql(
        f"""SELECT name, subject, status, priority, type, reference, reference_to, custom_department,
                   exp_start_date, exp_end_date, expected_time, owner, creation, modified, _comments
            FROM `tabTask` WHERE {tab_where}
            ORDER BY `tabTask`.modified DESC, `tabTask`.name DESC
            LIMIT %(limit_start)s, %(page_length)s""",
        values, as_dict=True,
    )

    names = [d.name for d in data]
    assignees, products = {}, {}
    if names:
        for r in frappe.get_all("Task Users", filters={"parent": ["in", names], "parenttype": "Task"},
                                fields=["parent", "user", "idx"], order_by="idx asc", ignore_permissions=True):
            assignees.setdefault(r.parent, []).append(r.user)
        for r in frappe.get_all("Task Product", filters={"parent": ["in", names], "parenttype": "Task"},
                                fields=["parent", "item_code"], ignore_permissions=True):
            products.setdefault(r.parent, []).append(r.item_code)

    cards = _user_cards([u for us in assignees.values() for u in us])
    titles = _link_titles([(d.reference, d.reference_to) for d in data])

    for d in data:
        try:
            d["comment_count"] = len(json.loads(d.pop("_comments") or "[]"))
        except Exception:
            d["comment_count"] = 0
        d["assignees"] = [cards[u] for u in assignees.get(d.name, []) if u in cards]
        d["product_count"] = len(products.get(d.name, []))
        d["linked_title"] = titles.get((d.reference, d.reference_to), "")

    return {"data": data, "total": counts.get(tab, 0), "counts": counts, "kpis": _board_kpis(where, values)}


def _board_kpis(where, values):
    today = frappe.utils.nowdate()
    v = dict(values, today=today, week_start=frappe.utils.get_first_day_of_week(today))
    k = frappe.db.sql(
        f"""SELECT
              SUM(status = 'Open' AND NOT IFNULL(exp_end_date < NOW(), 0)) AS open_total,
              SUM(status = 'Working' AND NOT IFNULL(exp_end_date < NOW(), 0)) AS working,
              SUM(DATE(exp_end_date) = %(today)s AND status IN ('Open','Working','Pending Review','Overdue')) AS due_today,
              SUM(status = 'Overdue' OR (status IN ('Open','Working','Pending Review') AND exp_end_date < NOW())) AS overdue,
              MIN(CASE WHEN status = 'Overdue' OR (status IN ('Open','Working','Pending Review') AND exp_end_date < NOW())
                       THEN exp_end_date END) AS oldest_overdue,
              SUM(status = 'Pending Review' AND NOT IFNULL(exp_end_date < NOW(), 0)) AS review,
              SUM(status = 'Completed' AND COALESCE(completed_on, DATE(modified)) >= %(week_start)s) AS done_week,
              AVG(CASE WHEN status = 'Completed' AND COALESCE(completed_on, DATE(modified)) >= %(week_start)s
                       THEN DATEDIFF(COALESCE(completed_on, DATE(modified)), DATE(creation)) END) AS avg_days
            FROM `tabTask` WHERE {where}""",
        v, as_dict=True,
    )[0]
    due_types = frappe.db.sql(
        f"""SELECT IFNULL(NULLIF(type, ''), 'task') AS type, COUNT(*) AS n FROM `tabTask`
            WHERE {where} AND DATE(exp_end_date) = %(today)s
              AND status IN ('Open','Working','Pending Review','Overdue')
            GROUP BY IFNULL(NULLIF(type, ''), 'task') ORDER BY n DESC LIMIT 2""",
        v, as_dict=True,
    )
    oldest_days = 0
    if k.oldest_overdue:
        oldest_days = max(0, frappe.utils.date_diff(today, k.oldest_overdue))
    return {
        "open": int(k.open_total or 0),
        "working": int(k.working or 0),
        "due_today": int(k.due_today or 0),
        "due_today_types": [{"type": r.type, "n": r.n} for r in due_types],
        "overdue": int(k.overdue or 0),
        "oldest_overdue_days": oldest_days,
        "review": int(k.review or 0),
        "done_week": int(k.done_week or 0),
        "avg_days": round(float(k.avg_days), 1) if k.avg_days is not None else None,
    }


WIZARD_FIELDS = ["type", "subject", "description", "priority", "status", "custom_department", "custom_users",
                 "exp_start_date", "exp_end_date", "reference", "reference_to", "products"]


def _wizard_fields():
    """Label / required / hidden / options of the Task fields the New Task form shows,
    read from the Task doctype (Customize Form changes included)."""
    meta = frappe.get_meta("Task")
    out = {}
    for fn in WIZARD_FIELDS:
        f = meta.get_field(fn)
        if not f:
            continue
        out[fn] = {
            "label": _(f.label) if f.label else fn.replace("_", " ").title(),
            "fieldtype": f.fieldtype,
            "reqd": int(f.reqd or 0),
            "hidden": int(f.hidden or 0),
            "default": f.default or "",
            "description": _(f.description) if f.description else "",
            "options": [o for o in (f.options or "").split("\n") if o] if f.fieldtype == "Select" else (f.options or ""),
        }
    return out


@frappe.whitelist()
def get_board_meta():
    """Options the list filters and the wizard need."""
    all_types = _task_type_names() or list(DEFAULT_TASK_TYPES)

    dept_field = frappe.get_meta("Task").get_field("custom_department")
    departments = [d for d in ((dept_field.options or "").split("\n") if dept_field else []) if d]

    link_doctypes = [dt for dt in LINK_DOCTYPES if frappe.db.exists("DocType", dt)]

    # People: enabled system users, enriched with Employee designation / department
    users = frappe.get_all("User", filters={"enabled": 1, "user_type": "System User",
                                            "name": ["not in", ["Administrator", "Guest"]]},
                           pluck="name", ignore_permissions=True)
    cards = _user_cards(users)
    people = sorted(cards.values(), key=lambda p: ((p["department"] or "zzz").lower(), p["full_name"].lower()))

    teams = {}
    for p in people:
        if p["department"]:
            teams.setdefault(p["department"], []).append(p["user"])
    if frappe.db.exists("DocType", "User Group"):
        for g in frappe.get_all("User Group", pluck="name", ignore_permissions=True):
            members = frappe.get_all("User Group Member", filters={"parent": g}, pluck="user", ignore_permissions=True)
            members = [m for m in members if m in cards]
            if members and g not in teams:
                teams[g] = members

    return {
        "types": all_types,
        "departments": departments,
        "fields": _wizard_fields(),
        "link_doctypes": link_doctypes,
        "people": people,
        "teams": [{"name": k, "users": v} for k, v in teams.items()],
        "me": frappe.session.user,
    }


def _task_window(doc):
    """(start_datetime, end_datetime) of a task; start derived from end - expected_time."""
    end = frappe.utils.get_datetime(doc.get("exp_end_date")) if doc.get("exp_end_date") else None
    start = frappe.utils.get_datetime(doc.get("exp_start_date")) if doc.get("exp_start_date") else None
    hours = frappe.utils.flt(doc.get("expected_time"))
    if end and hours:
        derived = end - timedelta(hours=hours)
        # only trust it when it lands on the stored start date (older tasks use expected_time as work estimate)
        if not start or derived.date() == start.date():
            return derived, end
    return start, end


def _linked_info(doc):
    """Customer / contact / owner / requirements for the linked record."""
    info = {"title": "", "customer": "", "contact": "", "account_owner": "", "requirements": [], "products": []}
    dt, dn = doc.reference, doc.reference_to
    if not dt or not dn or not frappe.db.exists("DocType", dt) or not frappe.db.exists(dt, dn):
        return info
    try:
        rec = frappe.get_doc(dt, dn)
        meta = rec.meta
        info["title"] = _link_titles([(dt, dn)]).get((dt, dn), "")
        for f in ("customer_name", "party_name", "customer", "lead_name", "company_name"):
            if meta.has_field(f) and rec.get(f):
                info["customer"] = rec.get(f)
                break
        for f in ("contact_display", "contact_person", "customer_contact", "contact_name"):
            if meta.has_field(f) and rec.get(f):
                info["contact"] = rec.get(f)
                break
        for f in ("opportunity_owner", "lead_owner", "account_manager", "custom_account_manager"):
            if meta.has_field(f) and rec.get(f):
                info["account_owner"] = frappe.utils.get_fullname(rec.get(f))
                break
        if not info["account_owner"]:
            info["account_owner"] = frappe.utils.get_fullname(rec.owner)
        for tf in meta.get_table_fields():
            if tf.options == "Opportunity Requirement":
                info["requirements"] = [{"idx": r.idx, "requirement": r.requirement, "met": r.met}
                                        for r in rec.get(tf.fieldname) or []]
            elif tf.options == "Opportunity Requirement Product":
                info["products"] = [{"requirement": r.requirement, "item_code": r.item_code}
                                    for r in rec.get(tf.fieldname) or []]
        info["contact_info"] = _record_contact(rec)
    except Exception:
        frappe.log_error(frappe.get_traceback(), "tasks._linked_info")
    return info


def _record_contact(rec):
    """Name / email / phone / designation of the linked record's contact person."""
    meta = rec.meta
    g = lambda f: rec.get(f) if meta.has_field(f) else None
    out = {"name": "", "email": "", "phone": "", "designation": "", "contact": ""}
    cname = None
    for f in ("contact_person", "contact", "customer_primary_contact"):
        v = g(f)
        if v and frappe.db.exists("Contact", v):
            cname = v
            break
    if cname:
        c = frappe.db.get_value("Contact", cname, ["first_name", "middle_name", "last_name", "email_id",
                                                     "mobile_no", "phone", "designation"], as_dict=True) or {}
        out.update(contact=cname,
                   name=" ".join(x for x in (c.get("first_name"), c.get("middle_name"), c.get("last_name")) if x) or cname,
                   email=c.get("email_id") or "", phone=c.get("mobile_no") or c.get("phone") or "",
                   designation=c.get("designation") or "")
    # values stored on the record itself fill any gaps
    out["email"] = out["email"] or g("contact_email") or g("email_id") or g("raised_by") or ""
    out["phone"] = out["phone"] or g("contact_mobile") or g("contact_number") or g("mobile_no") or ""
    if not out["name"]:
        disp = g("contact_display") or g("contact_name") or ""
        out["name"] = frappe.utils.strip_html(str(disp)).strip() if disp else ""
    return out if any(out[k] for k in ("name", "email", "phone")) else None


@frappe.whitelist()
def get_linked_record_info(reference, reference_to):
    """Requirements / products of a record, for the wizard's step 3."""
    doc = frappe._dict(reference=reference, reference_to=reference_to)
    info = _linked_info(doc)
    codes = list({p["item_code"] for p in info["products"] if p.get("item_code")})
    names = {i.name: i.item_name for i in frappe.get_all("Item", filters={"name": ["in", codes]},
                                                          fields=["name", "item_name"])} if codes else {}
    for p in info["products"]:
        p["item_name"] = names.get(p["item_code"], p["item_code"])
    return info


@frappe.whitelist()
def get_task_view(task_name):
    """Everything the detail screen shows."""
    doc = _get_task_doc(task_name, "read")
    data = doc.as_dict()
    start, end = _task_window(doc)
    data["start_dt"] = str(start) if start else None
    data["end_dt"] = str(end) if end else None
    data["owner_full_name"] = frappe.utils.get_fullname(doc.owner)
    data["can_write"] = task_has_permission(doc, "write", frappe.session.user)
    data["can_delete"] = bool(frappe.has_permission("Task", "delete"))

    users = [r.user for r in (doc.custom_users or []) if r.user]
    cards = _user_cards(users)
    data["assignees"] = [dict(cards.get(u) or {"user": u, "full_name": u}) for u in users]

    item_codes = [r.item_code for r in (doc.get("products") or []) if r.item_code]
    item_names = {i.name: i.item_name for i in frappe.get_all("Item", filters={"name": ["in", item_codes]},
                                                               fields=["name", "item_name"])} if item_codes else {}
    data["product_list"] = [{"item_code": c, "item_name": item_names.get(c, c)} for c in item_codes]
    data["linked"] = _linked_info(doc)
    data["activities"] = get_task_activities(doc.name)
    return data


def _task_activity_feed(doc):
    feed = []
    for c in frappe.get_all("Comment", filters={"reference_doctype": "Task", "reference_name": doc.name,
                                                "comment_type": ["in", ["Comment", "Info", "Assigned", "Attachment"]]},
                            fields=["name", "content", "creation", "owner", "comment_type"], order_by="creation desc"):
        feed.append({"kind": "comment" if c.comment_type == "Comment" else "update",
                     "user": c.owner, "by": frappe.utils.get_fullname(c.owner),
                     "verb": "commented" if c.comment_type == "Comment" else c.comment_type.lower(),
                     "html": c.content or "", "at": str(c.creation)})

    labels = {"status": "status", "priority": "priority", "exp_end_date": "due date",
              "subject": "subject", "type": "type", "exp_start_date": "start date"}
    for v in frappe.get_all("Version", filters={"ref_doctype": "Task", "docname": doc.name},
                            fields=["data", "creation", "owner"], order_by="creation desc"):
        d = frappe.parse_json(v.data) or {}
        parts = []
        for ch in d.get("changed") or []:
            if ch[0] in labels:
                parts.append(f"changed {labels[ch[0]]} from {ch[1] or '—'} to {ch[2] or '—'}")
        for tbl in ("added", "removed"):
            users = [row[1].get("user") for row in d.get(tbl) or []
                     if row and row[0] == "custom_users" and isinstance(row[1], dict) and row[1].get("user")]
            if users:
                names = ", ".join(frappe.utils.get_fullname(u) for u in users)
                parts.append(("assigned to " if tbl == "added" else "unassigned ") + names)
        if parts:
            feed.append({"kind": "update", "user": v.owner, "by": frappe.utils.get_fullname(v.owner),
                         "verb": "; ".join(parts), "html": "", "at": str(v.creation)})

    for c in frappe.get_all("Communication", filters={"reference_doctype": "Task", "reference_name": doc.name},
                            fields=["subject", "creation", "sender_full_name", "recipients"], order_by="creation desc"):
        feed.append({"kind": "update", "user": None, "by": c.sender_full_name or "System",
                     "verb": f"emailed {c.recipients or ''}: {c.subject or ''}", "html": "", "at": str(c.creation)})

    origin = f" from {doc.reference} {doc.reference_to}" if doc.reference and doc.reference_to else ""
    feed.append({"kind": "created", "user": doc.owner, "by": frappe.utils.get_fullname(doc.owner),
                 "verb": f"created this task{origin}", "html": "", "at": str(doc.creation)})
    feed.sort(key=lambda x: x["at"], reverse=True)
    return feed


def _type_key(name):
    import re
    return re.sub(r"[^a-z0-9]", "", (name or "").lower())


def _task_type_names():
    """Real Task Type records, oldest first, one per spelling ("Follow Up" and "Follow-up" count once)."""
    if not frappe.db.exists("DocType", "Task Type"):
        return []
    out, seen = [], set()
    for t in frappe.get_all("Task Type", pluck="name", order_by="creation asc"):
        if _type_key(t) not in seen:
            seen.add(_type_key(t))
            out.append(t)
    return out


def _ensure_task_type(name):
    if not name or not frappe.db.exists("DocType", "Task Type"):
        return None
    stored = frappe.db.get_value("Task Type", name, "name")
    if stored:
        return stored  # exact record, with its stored spelling
    # reuse an existing type spelled differently ("Follow-up" -> "Follow Up") instead of creating a near-duplicate
    for t in _task_type_names():
        if _type_key(t) == _type_key(name):
            return t
    frappe.get_doc({"doctype": "Task Type", "description": name}).insert(ignore_permissions=True, set_name=name)
    return name


@frappe.whitelist()
def save_task(data, task_name=None):
    """Create (task_name empty) or update a task from the wizard."""
    data = frappe._dict(_parse(data, {}) or {})
    if not (data.subject or "").strip():
        frappe.throw(_("Subject is required"))
    users = [u for u in (data.users or []) if u]
    if not users:
        frappe.throw(_("Assign the task to at least one person"))

    if task_name:
        doc = _get_task_doc(task_name, "write")
    else:
        doc = frappe.new_doc("Task")
        doc.status = "Open"

    doc.subject = data.subject.strip()
    doc.description = data.description or ""
    doc.priority = data.priority or "Medium"
    if doc.meta.has_field("custom_department"):
        doc.custom_department = data.department or ""
    doc.type = _ensure_task_type(data.type)

    start = frappe.utils.get_datetime(data.start) if data.start else None
    end = frappe.utils.get_datetime(data.end) if data.end else None
    if start and end and end < start:
        frappe.throw(_("End must be after start"))
    doc.exp_start_date = start.date() if start else None
    doc.exp_end_date = end
    doc.expected_time = round((end - start).total_seconds() / 3600.0, 2) if start and end else 0

    doc.reference = data.reference or None
    doc.reference_to = data.reference_to if data.reference else None

    doc.set("custom_users", [{"user": u} for u in dict.fromkeys(users)])
    if doc.meta.has_field("products"):
        doc.set("products", [{"item_code": p} for p in dict.fromkeys(data.products or []) if p])

    if task_name:
        doc.save(ignore_permissions=True)  # write access checked above with task_has_permission
    else:
        doc.insert()
    return {"name": doc.name}


@frappe.whitelist()
def set_task_status(task_name, status):
    allowed = [o for o in (frappe.get_meta("Task").get_field("status").options or "").split("\n") if o]
    if status not in allowed:
        frappe.throw(_("Invalid status"))
    doc = _get_task_doc(task_name, "write")
    old = doc.status
    doc.status = status
    if old != status:
        _task_audit(doc.name, [f"Status changed from '{old or '—'}' to '{status}'"], "Status changed")
    if status == "Completed":
        doc.completed_by = doc.completed_by or frappe.session.user
        doc.completed_on = doc.completed_on or frappe.utils.nowdate()
    # a status change must not fail because an unrelated required field is empty on an old task
    # (e.g. 2023-24 tasks with no one in Assigned To)
    doc.flags.ignore_mandatory = True
    doc.save(ignore_permissions=True)
    return {"status": doc.status}


# ---------------------------------------------------------------------
# Filter options for the list's quick-filter popups (live from Task data)
# ---------------------------------------------------------------------
@frappe.whitelist()
def get_task_filter_options(kind, txt="", scope="all", names=None):
    """Options (value, label, sub, count) for one quick filter button.

    kind: id | assigned | type | status | priority | reference | owner
    Counts are for tasks this user can see within `scope`.
    """
    txt = (txt or "").strip()
    conditions, values = _board_conditions(scope)
    if conditions is None:
        return []
    where = " AND ".join(conditions)
    like = f"%{txt}%"
    values["txt"] = like
    picked = _as_list(names)

    if kind == "id":
        values["picked"] = tuple(picked) or ("",)
        rows = frappe.db.sql(
            f"""SELECT `tabTask`.name AS v, `tabTask`.subject AS s FROM `tabTask`
                WHERE {where} AND (`tabTask`.name LIKE %(txt)s OR `tabTask`.subject LIKE %(txt)s
                                   OR `tabTask`.name IN %(picked)s)
                ORDER BY `tabTask`.modified DESC LIMIT 50""", values, as_dict=True)
        return [{"v": r.v, "t": r.v, "s": r.s or ""} for r in rows]

    if kind in ("assigned", "owner"):
        if kind == "assigned":
            sql = f"""SELECT tu.user AS v, COUNT(DISTINCT `tabTask`.name) AS n
                      FROM `tabTask` JOIN `tabTask Users` tu ON tu.parent = `tabTask`.name AND tu.parenttype = 'Task'
                      WHERE {where} GROUP BY tu.user"""
        else:
            sql = f"""SELECT `tabTask`.owner AS v, COUNT(*) AS n FROM `tabTask`
                      WHERE {where} GROUP BY `tabTask`.owner"""
        counts = {r.v: r.n for r in frappe.db.sql(sql, values, as_dict=True)}
        users = frappe.get_all("User", filters={"enabled": 1, "user_type": "System User",
                                                "name": ["not in", ["Guest"]]},
                               or_filters=[["name", "like", like], ["full_name", "like", like]] if txt else None,
                               fields=["name", "full_name"], limit=200, ignore_permissions=True)
        known = {u.name for u in users}
        extra = [u for u in list(counts) + picked if u and u not in known]
        if extra:
            users += frappe.get_all("User", filters={"name": ["in", extra]}, fields=["name", "full_name"],
                                    ignore_permissions=True)
        cards = _user_cards([u.name for u in users])
        out = []
        for u in users:
            label = u.full_name or u.name
            if txt and txt.lower() not in f"{label} {u.name}".lower() and u.name not in picked:
                continue
            if not counts.get(u.name) and u.name not in picked:
                continue
            c = cards.get(u.name) or {}
            out.append({"v": u.name, "t": label, "s": c.get("designation") or c.get("department") or u.name,
                        "n": int(counts.get(u.name, 0))})
        # people with tasks first, then alphabetical
        out.sort(key=lambda r: (-r["n"], r["t"].lower()))
        return out[:100]

    if kind == "status":
        opts = _status_options()
        if not opts:
            return []
        v2 = dict(values)
        sums = ", ".join(f"SUM(CASE WHEN {_status_sql(o, v2, f'so{i}')} THEN 1 ELSE 0 END) AS `c{i}`"
                         for i, o in enumerate(opts))
        row = (frappe.db.sql(f"SELECT {sums} FROM `tabTask` WHERE {where}", v2, as_dict=True) or [{}])[0]
        out = []
        for i, o in enumerate(opts):
            if txt and txt.lower() not in _(o).lower():
                continue
            out.append({"v": o, "t": _(o), "n": int(row.get(f"c{i}") or 0)})
        return out  # the Status field's own order, zero counts kept (like priority)

    column = {"type": "type", "priority": "priority", "reference": "reference"}.get(kind)
    if not column:
        return []
    rows = frappe.db.sql(
        f"""SELECT IFNULL(NULLIF(`tabTask`.`{column}`, ''), '__none__') AS v, COUNT(*) AS n
            FROM `tabTask` WHERE {where} GROUP BY v ORDER BY n DESC""", values, as_dict=True)
    counts = {r.v: int(r.n) for r in rows}
    if kind == "type":
        # real Task Type records only (not the wizard's suggestions)
        known = frappe.get_all("Task Type", pluck="name") if frappe.db.exists("DocType", "Task Type") else []
    elif kind == "priority":
        f = frappe.get_meta("Task").get_field("priority")
        known = [o for o in (f.options or "").split("\n") if o] if f else []
    else:
        known = []
    vals = list(dict.fromkeys(list(counts) + known + [p for p in picked if p]))
    none_label = {"type": "No type", "reference": "Not linked", "priority": "No priority"}[kind]
    out = []
    for v in vals:
        label = none_label if v == "__none__" else v
        if txt and txt.lower() not in label.lower():
            continue
        n = counts.get(v, 0)
        # hide options no visible task uses (priority keeps its fixed list)
        if not n and kind != "priority" and v not in picked:
            continue
        out.append({"v": v, "t": label, "n": n})
    if kind == "priority":
        order = {"Urgent": 0, "High": 1, "Medium": 2, "Low": 3}
        out.sort(key=lambda r: order.get(r["v"], 9))
    else:
        out.sort(key=lambda r: (-r["n"], r["t"].lower()))
    return out


@frappe.whitelist()
def get_task_filter_fields():
    """Fields the advanced filter offers: Task fields + child-table fields (Opp list v3 model)."""
    ok = {"Data", "Link", "Select", "Date", "Datetime", "Currency", "Int", "Float", "Percent", "Check",
          "Small Text", "Text", "Long Text", "Text Editor", "Dynamic Link", "Autocomplete", "Duration", "Rating"}
    meta = frappe.get_meta("Task")
    std = [
        {"doctype": "Task", "fieldname": "name", "label": "ID", "fieldtype": "Link", "options": "Task"},
        {"doctype": "Task", "fieldname": "owner", "label": "Created By", "fieldtype": "Link", "options": "User"},
        {"doctype": "Task", "fieldname": "creation", "label": "Created On", "fieldtype": "Datetime"},
        {"doctype": "Task", "fieldname": "modified", "label": "Last Updated On", "fieldtype": "Datetime"},
        {"doctype": "Task", "fieldname": "modified_by", "label": "Last Updated By", "fieldtype": "Link", "options": "User"},
    ]
    seen = {f["fieldname"] for f in std}
    parent = std + [
        {"doctype": "Task", "fieldname": f.fieldname, "label": f.label, "fieldtype": f.fieldtype, "options": f.options}
        for f in meta.fields
        if f.fieldtype in ok and f.label and not f.hidden and f.fieldname not in seen
    ]
    parent.sort(key=lambda f: f["label"].lower())
    child = []
    for t in meta.fields:
        if t.fieldtype not in ("Table", "Table MultiSelect") or not t.options or t.hidden:
            continue
        for cf in frappe.get_meta(t.options).fields:
            if cf.fieldtype in ok and cf.label and not cf.hidden:
                child.append({"doctype": t.options, "fieldname": cf.fieldname,
                              "label": f"{t.label or t.options}: {cf.label}",
                              "fieldtype": cf.fieldtype, "options": cf.options, "is_child": 1})
    child.sort(key=lambda f: f["label"].lower())
    for f in parent + child:
        f["key"] = f["fieldname"] if f["doctype"] == "Task" else f"{f['doctype']}:{f['fieldname']}"
    from renewal_module.custom_module.page.opp_list_v3.opp_list_v3 import get_cached_fiscal_years
    return {"fields": parent + child, "fiscal_years": get_cached_fiscal_years()}


def _tenure_label(r):
    """'1 Year', '3 Years', '6 Months' from Item.tenure + years / months."""
    unit = (r.get("tenure") or "").strip()
    n = frappe.utils.cint(r.get("years") if unit == "Years" else r.get("months") if unit == "Months" else 0)
    if not n:
        return ""
    word = unit[:-1] if n == 1 else unit
    return f"{n} {word}"


@frappe.whitelist()
def search_task_items(txt="", names=None, limit=20):
    """Items for the New Task product picker: name, code, tenure and HSN code.

    txt: search item code / name / HSN.  names: return these items instead (to label picked ones).
    """
    meta = frappe.get_meta("Item")
    fields = ["name", "item_name"] + [f for f in ("tenure", "years", "months", "gst_hsn_code") if meta.has_field(f)]
    names = [n for n in _as_list(names) if n]
    if names:
        rows = frappe.get_list("Item", filters={"name": ["in", names]}, fields=fields, limit_page_length=0)
    else:
        txt = (txt or "").strip()
        or_filters = None
        if txt:
            like = f"%{txt}%"
            or_filters = [["name", "like", like], ["item_name", "like", like]]
            if meta.has_field("gst_hsn_code"):
                or_filters.append(["gst_hsn_code", "like", like])
        rows = frappe.get_list("Item", filters={"disabled": 0}, or_filters=or_filters, fields=fields,
                               order_by="item_name asc", limit_page_length=min(frappe.utils.cint(limit) or 20, 50))
    return [{"item_code": r.name, "item_name": r.item_name or r.name, "tenure": _tenure_label(r),
             "hsn": r.get("gst_hsn_code") or ""} for r in rows]



# ---------------------------------------------------------------------
# Detail view: inline edit + Quote-list-v3 style activity panel
# ---------------------------------------------------------------------
def _task_audit(task_name, lines, subject="Task updated"):
    """Record a change on the task's Audit Log (Activity Log, same as Quote list v3)."""
    lines = [l for l in (lines or []) if l]
    if not lines:
        return
    try:
        frappe.get_doc({
            "doctype": "Activity Log",
            "subject": subject,
            "content": "\n".join(lines),
            "reference_doctype": "Task",
            "reference_name": task_name,
            "user": frappe.session.user,
            "full_name": frappe.utils.get_fullname(frappe.session.user),
            "status": "Success",
        }).insert(ignore_permissions=True)
    except Exception:
        frappe.log_error(frappe.get_traceback(), "tasks: audit log")


def _fmt_audit(v):
    if v in (None, ""):
        return "—"
    if isinstance(v, (list, tuple)):
        return ", ".join(str(x) for x in v) or "—"
    return str(v)


@frappe.whitelist()
def update_task_inline(task_name, data):
    """Save the detail page's inline edits. Only the keys sent are changed; every change is audited."""
    data = frappe._dict(_parse(data, {}) or {})
    doc = _get_task_doc(task_name, "write")
    meta = doc.meta
    label = lambda fn, d=None: _(meta.get_field(fn).label) if meta.get_field(fn) else (d or fn)
    lines = []

    def setf(fn, new, shown_old=None, shown_new=None):
        old = doc.get(fn)
        if (old or "") == (new or ""):
            return
        doc.set(fn, new)
        lines.append(f"{label(fn)} changed from '{_fmt_audit(shown_old if shown_old is not None else old)}' "
                     f"to '{_fmt_audit(shown_new if shown_new is not None else new)}'")

    if "subject" in data:
        if not (data.subject or "").strip():
            frappe.throw(_("{0} is required").format(label("subject")))
        setf("subject", data.subject.strip())
    if "description" in data:
        old_txt = frappe.utils.strip_html(doc.description or "").strip()
        new_txt = frappe.utils.strip_html(data.description or "").strip()
        if old_txt != new_txt:
            doc.description = data.description or ""
            lines.append(f"{label('description')} updated")
    if "priority" in data:
        setf("priority", data.priority or None)
    if "type" in data:
        setf("type", _ensure_task_type(data.type) if data.type else None)
    if "department" in data and meta.has_field("custom_department"):
        setf("custom_department", data.department or None)

    if "start" in data or "end" in data:
        start = frappe.utils.get_datetime(data.start) if data.get("start") else None
        end = frappe.utils.get_datetime(data.end) if data.get("end") else None
        if start and end and end < start:
            frappe.throw(_("End must be after start"))
        old_start, old_end = _task_window(doc)
        fmt = lambda d: d.strftime("%d-%m-%Y %H:%M") if d else "—"
        if fmt(old_start) != fmt(start) or fmt(old_end) != fmt(end):
            if fmt(old_start) != fmt(start):
                lines.append(f"{label('exp_start_date')} changed from '{fmt(old_start)}' to '{fmt(start)}'")
            if fmt(old_end) != fmt(end):
                lines.append(f"{label('exp_end_date')} changed from '{fmt(old_end)}' to '{fmt(end)}'")
            doc.exp_start_date = start.date() if start else None
            doc.exp_end_date = end
            doc.expected_time = round((end - start).total_seconds() / 3600.0, 2) if start and end else 0

    if "reference" in data:
        ref = data.reference or None
        ref_to = data.get("reference_to") if ref else None
        if ref and not ref_to:
            frappe.throw(_("Choose the {0} to link to").format(ref))
        old = f"{doc.reference or ''} {doc.reference_to or ''}".strip()
        new = f"{ref or ''} {ref_to or ''}".strip()
        if old != new:
            doc.reference, doc.reference_to = ref, ref_to
            lines.append(f"{label('reference')} changed from '{old or '—'}' to '{new or '—'}'")

    if "users" in data:
        users = list(dict.fromkeys(u for u in (data.users or []) if u))
        if not users:
            frappe.throw(_("Assign the task to at least one person"))
        old = [r.user for r in (doc.custom_users or []) if r.user]
        if set(old) != set(users):
            names = lambda us: [frappe.utils.get_fullname(u) for u in us]
            added, removed = [u for u in users if u not in old], [u for u in old if u not in users]
            doc.set("custom_users", [{"user": u} for u in users])
            if added:
                lines.append(f"{label('custom_users')}: added {', '.join(names(added))}")
            if removed:
                lines.append(f"{label('custom_users')}: removed {', '.join(names(removed))}")

    if "products" in data and meta.has_field("products"):
        prods = list(dict.fromkeys(p for p in (data.products or []) if p))
        old = [r.item_code for r in (doc.get("products") or []) if r.item_code]
        if old != prods:
            added, removed = [p for p in prods if p not in old], [p for p in old if p not in prods]
            doc.set("products", [{"item_code": p} for p in prods])
            if added:
                lines.append(f"{label('products')}: added {', '.join(added)}")
            if removed:
                lines.append(f"{label('products')}: removed {', '.join(removed)}")

    if not lines:
        return get_task_view(doc.name)
    doc.save(ignore_permissions=True)  # write access checked above
    _task_audit(doc.name, lines)
    return get_task_view(doc.name)


def _task_customer(doc):
    """Customer docname for a task (from its linked record), for calls / appointments."""
    dt, dn = doc.reference, doc.reference_to
    if not dt or not dn or not frappe.db.exists(dt, dn):
        return ""
    if dt == "Customer":
        return dn
    rec = frappe.get_doc(dt, dn)
    for f in ("customer", "party_name", "customer_name", "name1"):
        v = rec.get(f) if rec.meta.has_field(f) else None
        if v and frappe.db.exists("Customer", v):
            return v
        if v:
            by_name = frappe.db.get_value("Customer", {"customer_name": v}, "name")
            if by_name:
                return by_name
    return ""


@frappe.whitelist()
def get_task_activities(task_name):
    """Notes, calls, appointments, sub-tasks, comments and audit log of a task (Quote list v3 model)."""
    doc = _get_task_doc(task_name, "read")
    name = doc.name
    users = set()

    notes = []
    for r in doc.get("custom_note") or []:
        notes.append({"id": r.name, "note": r.note or "", "owner": r.owner, "by": r.get("created_by") or "",
                      "creation": str(r.get("timestamp") or r.get("created_on") or r.creation or "")})
        users.add(r.owner)

    calls = []
    if frappe.db.exists("DocType", "Call List"):
        for c in frappe.db.sql("""SELECT name, owner, creation, subject, status, start_date, start_timing, end_date,
                                         end_timing, description, direction, related_to, name1
                                  FROM `tabCall List` WHERE reference='Task' AND reference_to=%s
                                  ORDER BY creation DESC LIMIT 100""", name, as_dict=True):
            calls.append({"id": c.name, "subject": c.subject or "Call", "status": c.status or "Scheduled",
                          "start_date": str(c.start_date or ""), "start_timing": str(c.start_timing or "")[:5],
                          "end_date": str(c.end_date or ""), "end_timing": str(c.end_timing or "")[:5],
                          "direction": c.direction or "Outbound", "description": c.description or "",
                          "customer": c.name1 if c.related_to == "Customer" else "", "owner": c.owner,
                          "creation": str(c.creation)})
            users.add(c.owner)

    appointments = []
    if frappe.db.exists("DocType", "Appointment"):
        for a in frappe.db.sql("""SELECT name, owner, creation, subject, status, scheduled_time, customer_details,
                                         customer_phone_number, customer_email, customer_name
                                  FROM `tabAppointment` WHERE reference='Task' AND reference_to=%s
                                  ORDER BY creation DESC LIMIT 100""", name, as_dict=True):
            parts = [r.user for r in frappe.get_all("Multiselect Users", filters={"parent": a.name, "parenttype": "Appointment"},
                                                     fields=["user"], ignore_permissions=True)] if frappe.db.exists("DocType", "Multiselect Users") else []
            appointments.append({"id": a.name, "subject": a.subject or "Appointment", "status": a.status or "Open",
                                 "scheduled_time": str(a.scheduled_time or ""), "details": a.customer_details or "",
                                 "phone": a.customer_phone_number or "", "email": a.customer_email or "",
                                 "customer_name": a.customer_name or "", "participants": parts,
                                 "owner": a.owner, "creation": str(a.creation)})
            users.add(a.owner)

    tasks = []
    for t in frappe.db.sql("""SELECT name, owner, creation, subject, status, priority, exp_end_date, description
                              FROM `tabTask` WHERE (reference='Task' AND reference_to=%(n)s) OR parent_task=%(n)s
                              ORDER BY creation DESC LIMIT 100""", {"n": name}, as_dict=True):
        assignees = [r.user for r in frappe.get_all("Task Users", filters={"parent": t.name, "parenttype": "Task"},
                                                     fields=["user"], ignore_permissions=True)]
        tasks.append({"id": t.name, "subject": t.subject or "Task", "status": t.status or "Open",
                      "priority": t.priority or "", "exp_end_date": str(t.exp_end_date or ""),
                      "description": t.description or "", "users": assignees, "owner": t.owner,
                      "creation": str(t.creation)})
        users.add(t.owner)

    comments = []
    for c in frappe.get_all("Comment", filters={"reference_doctype": "Task", "reference_name": name, "comment_type": "Comment"},
                            fields=["name", "content", "owner", "creation"], order_by="creation desc", limit_page_length=200):
        comments.append({"id": c.name, "content": c.content or "", "owner": c.owner, "creation": str(c.creation)})
        users.add(c.owner)

    # Audit log: our change records + standard timeline items + versions + creation
    audit = []
    for l in frappe.get_all("Activity Log", filters={"reference_doctype": "Task", "reference_name": name},
                            fields=["name", "subject", "content", "owner", "creation"], order_by="creation desc",
                            limit_page_length=200, ignore_permissions=True):
        audit.append(l)
    subj = {"Shared": "Task shared", "Assigned": "Task assigned", "Attachment": "Attachment added",
            "Info": "Update", "Attachment Removed": "Attachment removed"}
    for c in frappe.get_all("Comment", filters={"reference_doctype": "Task", "reference_name": name,
                                                "comment_type": ["in", list(subj)]},
                            fields=["name", "comment_type", "content", "owner", "creation"], order_by="creation desc",
                            limit_page_length=100, ignore_permissions=True):
        audit.append({"name": c.name, "subject": subj[c.comment_type],
                      "content": frappe.utils.strip_html(c.content or "").strip(), "owner": c.owner, "creation": c.creation})
    for v in frappe.get_all("Version", filters={"ref_doctype": "Task", "docname": name},
                            fields=["name", "data", "owner", "creation"], order_by="creation desc", ignore_permissions=True):
        d = frappe.parse_json(v.data) or {}
        lines = [f"{ch[0]} changed from '{_fmt_audit(ch[1])}' to '{_fmt_audit(ch[2])}'" for ch in d.get("changed") or []]
        if lines:
            audit.append({"name": v.name, "subject": "Task updated", "content": "\n".join(lines), "owner": v.owner, "creation": v.creation})
    origin = f"From {doc.reference} {doc.reference_to}" if doc.reference and doc.reference_to else ""
    audit.append({"name": f"created_{name}", "subject": "Task created", "content": origin, "owner": doc.owner, "creation": doc.creation})
    for a in audit:
        users.add(a.get("owner"))
        a["creation"] = str(a.get("creation") or "")
    audit.sort(key=lambda x: x["creation"], reverse=True)

    names = {u: frappe.utils.get_fullname(u) for u in users if u}
    for lst in (notes, calls, appointments, tasks, comments, audit):
        for r in lst:
            r["by"] = r.get("by") or names.get(r.get("owner")) or r.get("owner") or ""
    imgs = {u.name: u.user_image for u in frappe.get_all("User", filters={"name": ["in", [u for u in users if u]]},
                                                        fields=["name", "user_image"])} if users else {}
    for r in audit:
        r["image"] = imgs.get(r.get("owner")) or ""
    return {"notes": notes, "calls": calls, "appointments": appointments, "tasks": tasks,
            "comments": comments, "audit_logs": audit, "customer": _task_customer(doc)}


@frappe.whitelist()
def save_task_activity_note(task_name, note, doc_id=None):
    """Add or edit a note row on Task.custom_note."""
    if not (note or "").strip():
        frappe.throw(_("Note is required"))
    doc = _get_task_doc(task_name, "write")
    row = next((r for r in doc.get("custom_note") or [] if doc_id and r.name == doc_id), None)
    if row:
        row.note = note
    else:
        row = doc.append("custom_note", {"note": note, "timestamp": frappe.utils.now_datetime()})
        if hasattr(row, "created_by"):
            row.created_by = frappe.utils.get_fullname(frappe.session.user)
        if hasattr(row, "created_on"):
            row.created_on = frappe.utils.now_datetime()
    doc.save(ignore_permissions=True)
    return {"ok": 1}


@frappe.whitelist()
def save_task_call(task_name, subject, status="Held", direction="Outbound", start_date=None, start_timing=None,
                   end_date=None, end_timing=None, customer=None, description=None, doc_id=None):
    """Log / schedule a call (Call List) linked to the task."""
    if not (subject or "").strip():
        frappe.throw(_("Subject is required"))
    task = _get_task_doc(task_name, "read")
    customer = customer or _task_customer(task)
    if not customer or not frappe.db.exists("Customer", customer):
        frappe.throw(_("Choose the customer for this call"))
    start_date = start_date or frappe.utils.nowdate()
    fields = {"subject": subject.strip(), "status": status or "Held", "direction": direction or "Outbound",
              "start_date": start_date, "start_timing": start_timing or None, "end_date": end_date or start_date,
              "end_timing": end_timing or None, "description": description or "",
              "related_to": "Customer", "name1": customer}
    if doc_id and frappe.db.exists("Call List", doc_id):
        cl = frappe.get_doc("Call List", doc_id)
        cl.update(fields)
        cl.save(ignore_permissions=True)
    else:
        from renewal_module.custom_module.page.quote_list_v3.quote_list_v3 import get_user_sales_person
        sp = get_user_sales_person(frappe.session.user)
        cl = frappe.get_doc(dict(fields, doctype="Call List", custom_date=frappe.utils.nowdate(),
                                 reference="Task", reference_to=task.name))
        if sp:
            cl.custom_sales_person = sp
            cl.append("sales_team", {"sales_person": sp, "allocated_percentage": 100})
        cl.insert(ignore_permissions=True)
    return {"name": cl.name}


@frappe.whitelist()
def save_task_appointment(task_name, subject, scheduled_time, customer_name=None, email=None, phone=None,
                          details=None, participants=None, status=None, doc_id=None):
    """Schedule / edit an Appointment linked to the task."""
    if not (subject or "").strip() or not scheduled_time:
        frappe.throw(_("Subject, date and time are required"))
    task = _get_task_doc(task_name, "read")
    linked = _linked_info(task)
    customer_name = (customer_name or linked.get("customer") or linked.get("title") or "").strip()
    if not customer_name:
        frappe.throw(_("Customer name is required"))
    if not (email or "").strip():
        frappe.throw(_("Customer email is required"))
    parts = [{"user": u} for u in dict.fromkeys(_as_list(participants) or [frappe.session.user]) if u]
    fields = {"subject": subject.strip(), "scheduled_time": str(scheduled_time).replace("T", " "),
              "customer_name": customer_name, "customer_email": email.strip(), "customer_phone_number": phone or "",
              "customer_details": details or ""}
    if doc_id and frappe.db.exists("Appointment", doc_id):
        ap = frappe.get_doc("Appointment", doc_id)
        ap.update(fields)
        if status:
            ap.status = status
        if ap.meta.has_field("custom_participants"):
            ap.set("custom_participants", parts)
        ap.save(ignore_permissions=True)
    else:
        cust = _task_customer(task)
        ap = frappe.get_doc(dict(fields, doctype="Appointment", status=status or "Open", reference="Task", reference_to=task.name))
        if cust:
            ap.appointment_with, ap.party = "Customer", cust
        if ap.meta.has_field("custom_participants"):
            ap.set("custom_participants", parts)
        ap.insert(ignore_permissions=True)
    return {"name": ap.name}


@frappe.whitelist()
def save_task_subtask(task_name, subject, priority="Medium", exp_end_date=None, description=None, users=None, doc_id=None):
    """Add / edit a follow-up task linked to this task."""
    if not (subject or "").strip():
        frappe.throw(_("Subject is required"))
    parent = _get_task_doc(task_name, "read")
    us = [{"user": u} for u in dict.fromkeys(_as_list(users) or [frappe.session.user]) if u]
    if doc_id and frappe.db.exists("Task", doc_id):
        tk = _get_task_doc(doc_id, "write")
    else:
        tk = frappe.new_doc("Task")
        tk.status = "Open"
        tk.reference, tk.reference_to = "Task", parent.name
    tk.subject = subject.strip()
    tk.priority = priority or "Medium"
    tk.description = description or ""
    if exp_end_date:
        tk.exp_end_date = str(exp_end_date).replace("T", " ")
        tk.exp_start_date = frappe.utils.getdate(tk.exp_end_date)
    tk.set("custom_users", us)
    if tk.is_new():
        tk.insert()
    else:
        tk.save(ignore_permissions=True)
    return {"name": tk.name}
