import json
import frappe
from frappe.utils import now_datetime, flt, getdate, get_datetime
from renewal_module.renewal_module.report.sales_based_on_timespan.test_timespan import add_to_date, get_timespan_date_range
from renewal_module.permissions import issue_permission_query, issue_has_permission
from .detail_service import get_ticket_detail

def _normalize_comment_mentions(content: str) -> str:
    """Ensure mention markup matches Frappe's expected data-id attribute.

    Without data-id, Frappe's notify_mentions raises a KeyError when parsing mentions.
    """
    if not content:
        return content

    try:
        # pyrefly: ignore [missing-import]
        from bs4 import BeautifulSoup
    except Exception:
        return content

    try:
        soup = BeautifulSoup(content, "html.parser")
    except Exception:
        return content

    for node in soup.find_all(class_="mention"):
        email = (
            node.get("data-id")
            or node.get("data-mention-email")
            or node.get("data-email")
        )

        if not email:
            href = node.get("href", "")
            if href.startswith("mailto:"):
                email = href.split("mailto:", 1)[1].split("?", 1)[0]

        label = node.get("data-mention-name") or node.get_text(strip=True)

        if email:
            node["data-id"] = email
            node["data-mention-email"] = email
            if not node.get("href"):
                node["href"] = f"mailto:{email}"
        else:
            # If we cannot resolve an email, drop the mention class to avoid notify_mentions crash
            node.attrs.pop("class", None)

        node.attrs.pop("contenteditable", None)
        if label:
            node["data-label"] = label

    return str(soup)


@frappe.whitelist()
def add_custom_comment(docname, content):
    if not docname or not content:
        frappe.throw("Missing required fields")

    # Normalize mention markup so notify_mentions works safely
    content = _normalize_comment_mentions(content)

    doc = frappe.get_doc("Issue", docname)
    doc.add_comment("Comment", content)

    frappe.db.commit()

    return {"message": "Comment added successfully"}


@frappe.whitelist()
def update_working_agent(issue_name, working_agent):
    if not issue_name:
        frappe.throw("Issue Name is required")

    if not (issue_has_permission(issue_name, "write", frappe.session.user) or frappe.has_permission("Issue", "write", issue_name)):
        frappe.throw("Not permitted", frappe.PermissionError)

    # Read the current working_agent AND status BEFORE overwriting
    current_data = frappe.db.get_value(
        "Issue", issue_name, ["working_agent", "custom_agent_history", "status"], as_dict=True
    )
    old_agent   = current_data.working_agent if current_data else None
    raw_history = current_data.custom_agent_history if current_data else None
    current_status = current_data.status if current_data else None

    update_values = {"working_agent": working_agent}

    agent_changed = old_agent and old_agent != working_agent

    if agent_changed:
        # Keep the single "most-recent previous" field for backward compat
        update_values["custom_previous_agent"] = old_agent

        # Append a timestamped entry to the full history JSON
        try:
            history = json.loads(raw_history) if raw_history and raw_history.strip() else []
        except Exception:
            history = []

        history.append({
            "from_agent": old_agent,
            "to_agent":   working_agent or "",
            "timestamp":  str(frappe.utils.now_datetime()),
            "changed_by": frappe.session.user,
        })
        update_values["custom_agent_history"] = json.dumps(history)

    # Auto-transition: if status is "Created" or "Assigned", move to "Open"
    # when a working agent is being set (regardless of whether it changed)
    status_updated = False
    if working_agent and current_status in ("Created", "Assigned"):
        update_values["status"] = "Open"
        status_updated = True

    frappe.db.set_value("Issue", issue_name, update_values)

    # Sync standard ToDo assignments
    if working_agent:
        from frappe.desk.form.assign_to import add as assign_to_add, remove as assign_to_remove
        if old_agent:
            try:
                assign_to_remove("Issue", issue_name, old_agent)
            except Exception:
                pass

        assigned_users = frappe.get_all("ToDo", filters={
            "reference_type": "Issue",
            "reference_name": issue_name,
            "status": "Open"
        }, pluck="allocated_to")
        if working_agent not in assigned_users:
            try:
                assign_to_add({
                    "assign_to": json.dumps([working_agent]),
                    "doctype": "Issue",
                    "name": issue_name,
                    "description": "Manual Working Agent assignment",
                    "assigned_by": frappe.session.user
                }, ignore_permissions=True)
            except Exception:
                pass

    frappe.db.commit()

    return {
        "status": "success",
        "message": f"Working agent updated to {working_agent}",
        "previous_agent": old_agent if agent_changed else None,
        "status_updated": status_updated,
        "new_status": update_values.get("status", current_status),
    }


@frappe.whitelist()
def get_users_with_role_query(doctype, txt, searchfield, start, page_len, filters):
    return frappe.db.sql("""
        SELECT u.name, u.full_name, u.user_image, emp.designation
        FROM `tabUser` u
        LEFT JOIN `tabEmployee` emp ON emp.user_id = u.name
        WHERE u.name LIKE %(txt)s
        AND u.name IN (
            SELECT parent FROM `tabHas Role` WHERE role = 'Tech Support'
        )
        AND u.enabled = 1
        ORDER BY u.full_name ASC
        LIMIT %(start)s, %(page_len)s
    """, {
        "txt": f"%{txt}%",
        "start": int(start),
        "page_len": int(page_len)
    })


@frappe.whitelist()
def get_cc_emails(issue):
    """Return CC email list for Issue based on working agent, sales person, and assignees."""

    def normalize_email(value):
        if not value:
            return None
        value = str(value).strip()
        return value or None

    def get_user_email(user_id):
        user_id = normalize_email(user_id)
        if not user_id:
            return None
        if "@" in user_id:
            return user_id
        email = frappe.db.get_value("User", user_id, "email")
        return normalize_email(email) or user_id

    def get_employee_record(employee_id):
        if not employee_id:
            return None
        return frappe.db.get_value(
            "Employee",
            employee_id,
            ["user_id", "company_email", "personal_email", "reports_to"],
            as_dict=True,
        )

    def get_employee_by_user(user_id):
        if not user_id:
            return None
        return frappe.db.get_value(
            "Employee",
            {"user_id": user_id},
            ["name", "user_id", "company_email", "personal_email", "reports_to"],
            as_dict=True,
        )

    def get_employee_email(employee_id):
        record = get_employee_record(employee_id)
        if not record:
            return None
        user_email = get_user_email(record.get("user_id"))
        return user_email or normalize_email(record.get("company_email")) or normalize_email(record.get("personal_email"))

    def get_employee_chain_emails(employee_id, max_depth=3):
        emails = []
        current = employee_id
        depth = 0
        while current and depth < max_depth:
            reports_to = frappe.db.get_value("Employee", current, "reports_to")
            if not reports_to:
                break
            manager_email = get_employee_email(reports_to)
            if manager_email:
                emails.append(manager_email)
            current = reports_to
            depth += 1
        return emails

    def get_user_chain_emails(user_id):
        user_id = normalize_email(user_id)
        if not user_id:
            return []
        emp = get_employee_by_user(user_id)
        if not emp:
            return []
        return get_employee_chain_emails(emp.get("name"))

    def get_sales_person_emails(sales_person):
        sales_person = normalize_email(sales_person)
        if not sales_person:
            return []
        if "@" in sales_person:
            return [email for email in [get_user_email(sales_person)] if email]
        employee_id = frappe.db.get_value("Sales Person", sales_person, "employee")
        if not employee_id:
            return []
        emails = []
        employee_email = get_employee_email(employee_id)
        if employee_email:
            emails.append(employee_email)
        emails.extend(get_employee_chain_emails(employee_id))
        return emails

    issue_doc = frappe.get_doc("Issue", issue)
    cc_emails = []

    if issue_doc.working_agent:
        cc_emails.append(get_user_email(issue_doc.working_agent))
        cc_emails.extend(get_user_chain_emails(issue_doc.working_agent))

    if getattr(issue_doc, "employee", None):
        cc_emails.append(get_employee_email(issue_doc.employee))
        cc_emails.extend(get_employee_chain_emails(issue_doc.employee))

    sales_person = issue_doc.sales_person or getattr(issue_doc, "custom_sales_person", None)
    cc_emails.extend(get_sales_person_emails(sales_person))

    assignees = frappe.db.get_all(
        "ToDo",
        filters={"reference_type": "Issue", "reference_name": issue},
        pluck="allocated_to",
    )
    for user_id in assignees:
        cc_emails.append(get_user_email(user_id))
        cc_emails.extend(get_user_chain_emails(user_id))

    # Fetch emails of employees with MD / Managing Director designation to exclude them
    md_employees = frappe.db.get_all(
        "Employee",
        filters={"designation": ["in", ["Director", "MD"]]},
        fields=["company_email", "personal_email", "user_id"],
    )
    excluded_emails = set()
    for emp in md_employees:
        if emp.get("company_email"):
            excluded_emails.add(emp["company_email"].strip().lower())
        if emp.get("personal_email"):
            excluded_emails.add(emp["personal_email"].strip().lower())
        if emp.get("user_id"):
            u_email = get_user_email(emp["user_id"])
            if u_email:
                excluded_emails.add(u_email.strip().lower())

    # De-duplicate, preserve order, and exclude MD emails
    seen = set()
    cleaned = []
    for email in cc_emails:
        email = normalize_email(email)
        if not email:
            continue
        key = email.lower()
        if key in excluded_emails or key in seen:
            continue
        seen.add(key)
        cleaned.append(email)

    return cleaned


@frappe.whitelist()
def get_contact_emails(customer=None):
    """
    Fetch:
    1. Contact emails linked to a customer (if provided)
    2. All active system user emails in the company
    """

    emails = set()

    # 🟢 1. Get Contact emails linked to Customer
    if customer:
        linked_contacts = frappe.db.sql("""
            SELECT c.email_id
            FROM `tabContact` c
            JOIN `tabDynamic Link` dl ON dl.parent = c.name
            WHERE dl.link_doctype = 'Customer'
              AND dl.link_name = %s
              AND c.email_id IS NOT NULL
        """, (customer,), as_dict=True)
        emails.update([c.email_id for c in linked_contacts if c.email_id])

    else:
        # If no customer passed, get all contacts with email
        all_contacts = frappe.get_all("Contact", fields=["email_id"], filters={"email_id": ["!=", ""]})
        emails.update([c.email_id for c in all_contacts if c.email_id])

    # 🟢 2. Get Active System Users (excluding Guest / Administrator)
    system_users = frappe.get_all(
        "User",
        filters={
            "enabled": 1,
            "name": ["not in", ["Administrator", "Guest"]],
            "user_type":"System User",
            "email": ["!=", ""]
        },
        fields=["email"]
    )
    emails.update([u.email for u in system_users if u.email])

    # Convert to sorted list
    return sorted(list(emails))


@frappe.whitelist()
def send_issue_email(recipients=None, cc=None, bcc=None, subject=None, content=None, issue=None, attachments=None, send_me_a_copy=0):
    """Send email from Issue page ensuring file attachments are correctly linked to the Communication."""
    if not issue or not subject or not content or not recipients:
        frappe.throw("Missing required fields")

    # pyrefly: ignore [missing-import]
    from frappe.core.doctype.communication.email import add_attachments

    # normalize attachments: accept list/dict/str; resolve file_url -> File name
    resolved_attachments = []
    try:
        import json
        if isinstance(attachments, str):
            try:
                attachments = json.loads(attachments)
            except Exception:
                # allow comma-separated urls
                if "," in attachments:
                    attachments = [a.strip() for a in attachments.split(",") if a.strip()]
                else:
                    attachments = [attachments]

        if attachments:
            if isinstance(attachments, dict):
                attachments = [attachments]

            if isinstance(attachments, list):
                for att in attachments:
                    file_url = None
                    if isinstance(att, dict):
                        file_url = att.get("file_url") or att.get("file_name") or att.get("name")
                    elif isinstance(att, str):
                        file_url = att

                    if not file_url:
                        continue

                    file_name = frappe.db.get_value("File", {"file_url": file_url}, "name")
                    if file_name:
                        resolved_attachments.append(file_name)
    except Exception:
        frappe.log_error(message=frappe.get_traceback(), title="send_issue_email attachment resolution failed")

    # If user wants a copy, add current user's email to recipients (avoid duplicates)
    try:
        if send_me_a_copy:
            current_user = frappe.session.user
            current_email = frappe.db.get_value("User", current_user, "email") or current_user

            def _to_list(value):
                if not value:
                    return []
                if isinstance(value, (list, tuple)):
                    return [v for v in value if v]
                return [v.strip() for v in str(value).split(",") if v.strip()]

            rec_list = _to_list(recipients)
            rec_set = {r.strip().lower() for r in rec_list if r}
            if current_email and current_email.strip().lower() not in rec_set:
                rec_list.append(current_email)

            recipients = ", ".join(rec_list)
    except Exception:
        frappe.log_error(message=frappe.get_traceback(), title="send_issue_email send_me_a_copy failed")

    comm = frappe.get_doc({
        "doctype": "Communication",
        "subject": subject,
        "content": content,
        "sender": frappe.session.user,
        "recipients": recipients,
        "cc": cc or None,
        "bcc": bcc or None,
        "communication_medium": "Email",
        "sent_or_received": "Sent",
        "reference_doctype": "Issue",
        "reference_name": issue,
        "has_attachment": 1 if resolved_attachments else 0,
        "communication_type": "Communication",
    })
    comm.insert(ignore_permissions=True)

    if resolved_attachments:
        add_attachments(comm.name, resolved_attachments)

    comm.send_email(send_me_a_copy=False)

    return {"message": "Email sent"}


@frappe.whitelist()
def attach_file_to_issue(file_url, issue_name):
    """Link uploaded file to the created Issue document"""
    file_doc_name = frappe.db.get_value("File", {"file_url": file_url}, "name")
    if file_doc_name:
        frappe.db.set_value("File", file_doc_name, {
            "attached_to_doctype": "Issue",
            "attached_to_name": issue_name
        })
        frappe.db.commit()
        return True
    return False

