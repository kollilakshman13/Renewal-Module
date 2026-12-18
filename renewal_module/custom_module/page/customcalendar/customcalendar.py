import json
import re
from datetime import datetime, time

import frappe
from frappe.utils import add_days, get_datetime, getdate


def _to_datetime(date_value, time_value=None):
    """Build a datetime from date + optional time strings safely."""
    if not date_value:
        return None
    if isinstance(date_value, datetime):
        return date_value

    base_date = getdate(date_value)
    if not time_value:
        return datetime.combine(base_date, time.min)

    if isinstance(time_value, datetime):
        return time_value

    time_str = str(time_value).strip()
    for fmt in ("%H:%M:%S", "%H:%M"):
        try:
            parsed_time = datetime.strptime(time_str, fmt).time()
            return datetime.combine(base_date, parsed_time)
        except ValueError:
            continue

    return datetime.combine(base_date, time.min)


def _resolve_holiday_list(explicit_holiday_list=None, target_user=None):
    if explicit_holiday_list:
        return explicit_holiday_list

    user = target_user or frappe.session.user
    employee = frappe.db.get_value(
        "Employee",
        {"user_id": user},
        ["name", "default_shift", "company"],
        as_dict=True,
    )
    if employee:
        shift_type = employee.get("default_shift")
        if shift_type:
            holiday_list = frappe.db.get_value("Shift Type", shift_type, "holiday_list")
            if holiday_list:
                return holiday_list

        company = employee.get("company")
        if company:
            company_holiday_list = frappe.db.get_value("Company", company, "default_holiday_list")
            if company_holiday_list:
                return company_holiday_list

    default_company = frappe.defaults.get_user_default("Company")
    if default_company:
        company_holiday_list = frappe.db.get_value("Company", default_company, "default_holiday_list")
        if company_holiday_list:
            return company_holiday_list

    return None


def _normalize_for_compare(dt_value):
    """Normalize datetimes to naive local values for safe comparisons."""
    if not dt_value:
        return None
    if dt_value.tzinfo is not None and dt_value.utcoffset() is not None:
        return dt_value.astimezone().replace(tzinfo=None)
    return dt_value


def _clean_title(value, fallback=""):
    """Return a safe, single-line title for calendar event labels."""
    text = frappe.utils.strip_html_tags(str(value or "")).strip()
    if not text:
        text = fallback
    return re.sub(r"\s+", " ", text)


def _parse_list_arg(value):
    try:
        parsed = json.loads(value) if isinstance(value, str) else (value or [])
    except Exception:
        parsed = []

    if isinstance(parsed, str):
        parsed = [parsed]

    cleaned = []
    seen = set()
    for item in parsed or []:
        text = str(item or "").strip()
        if text and text not in seen:
            cleaned.append(text)
            seen.add(text)
    return cleaned


def _get_child_users_map(child_doctype, parenttype, parents):
    parent_names = [name for name in (parents or []) if name]
    if not parent_names:
        return {}

    rows = frappe.get_all(
        child_doctype,
        filters={
            "parenttype": parenttype,
            "parent": ["in", parent_names],
        },
        fields=["parent", "user"],
        limit_page_length=max(100, len(parent_names) * 5),
    )

    out = {}
    for row in rows:
        parent = row.get("parent")
        user = str(row.get("user") or "").strip()
        if not parent or not user:
            continue
        out.setdefault(parent, set()).add(user)
    return out


def _get_sales_persons_for_users(users):
    user_list = [user for user in (users or []) if user]
    if not user_list:
        return set()

    employees = frappe.get_all(
        "Employee",
        filters={"user_id": ["in", user_list]},
        fields=["name"],
        limit_page_length=max(100, len(user_list) * 2),
    )
    employee_names = [row.get("name") for row in employees if row.get("name")]
    if not employee_names:
        return set()

    sales_people = frappe.get_all(
        "Sales Person",
        filters={"employee": ["in", employee_names]},
        fields=["name", "is_group"],
        limit_page_length=max(100, len(employee_names) * 2),
    )
    return {row.get("name") for row in sales_people if row.get("name") and not row.get("is_group")}


@frappe.whitelist()
def get_calendar_events(start=None, end=None, sources=None, holiday_list=None, users=None):
    """Return normalized FullCalendar events from multiple doctypes."""
    start_dt = get_datetime(start) if start else get_datetime(add_days(frappe.utils.today(), -30))
    end_dt = get_datetime(end) if end else get_datetime(add_days(frappe.utils.today(), 90))
    start_dt = _normalize_for_compare(start_dt)
    end_dt = _normalize_for_compare(end_dt)

    sources_list = _parse_list_arg(sources)
    if not sources_list:
        sources_list = ["holidays", "appointments", "call_lists", "tasks"]

    selected_users = _parse_list_arg(users) or [frappe.session.user]
    selected_user_set = set(selected_users)

    events = []
    summary = {
        "holidays": 0,
        "appointments": 0,
        "call_lists": 0,
        "tasks": 0,
    }

    if "holidays" in sources_list:
        holiday_list_map = {}
        if holiday_list:
            holiday_list_map[holiday_list] = set(selected_users)
        else:
            for user in selected_users:
                resolved_list = _resolve_holiday_list(target_user=user) or "__default__"
                holiday_list_map.setdefault(resolved_list, set()).add(user)

        seen_holidays = set()
        for selected_holiday_list, holiday_users in holiday_list_map.items():
            holiday_filters = {
                "holiday_date": ["between", [start_dt.date(), end_dt.date()]],
            }
            if selected_holiday_list != "__default__":
                holiday_filters["parent"] = selected_holiday_list

            holidays = frappe.get_all(
                "Holiday",
                filters=holiday_filters,
                fields=["name", "holiday_date", "description", "weekly_off", "parent"],
                order_by="holiday_date asc",
            )

            for row in holidays:
                unique_id = f"{row.parent}::{row.name}::{row.holiday_date}"
                if unique_id in seen_holidays:
                    continue
                seen_holidays.add(unique_id)

                event_title = _clean_title(row.description, "Holiday")
                events.append(
                    {
                        "id": f"Holiday::{unique_id}",
                        "title": event_title,
                        "start": str(row.holiday_date),
                        "end": str(add_days(row.holiday_date, 1)),
                        "allDay": True,
                        "classNames": ["evt-holiday"],
                        "extendedProps": {
                            "source": "holiday",
                            "holiday_list": row.parent,
                            "weekly_off": bool(row.weekly_off),
                            "users": sorted(holiday_users),
                        },
                    }
                )
        summary["holidays"] = len([e for e in events if e.get("extendedProps", {}).get("source") == "holiday"])

    if "appointments" in sources_list:
        appointment_fields = [
            "name",
            "status",
            "customer_name",
            "scheduled_time",
            "owner",
        ]
        if frappe.db.has_column("Appointment", "custom_start_date"):
            appointment_fields.append("custom_start_date")
        if frappe.db.has_column("Appointment", "custom_start_time"):
            appointment_fields.append("custom_start_time")
        if frappe.db.has_column("Appointment", "custom_end_date"):
            appointment_fields.append("custom_end_date")
        if frappe.db.has_column("Appointment", "custom_end_time"):
            appointment_fields.append("custom_end_time")

        appointments = frappe.get_all(
            "Appointment",
            fields=appointment_fields,
            order_by="scheduled_time asc",
            limit_page_length=500,
        )
        appointment_names = [row.get("name") for row in appointments if row.get("name")]
        appointment_participants = _get_child_users_map("Multiselect Users", "Appointment", appointment_names)

        for row in appointments:
            participant_users = appointment_participants.get(row.get("name"), set())
            owner = row.get("owner")
            if selected_user_set and owner not in selected_user_set and not (participant_users & selected_user_set):
                continue

            start_value = _to_datetime(
                row.get("custom_start_date"),
                row.get("custom_start_time"),
            )
            if not start_value and row.get("scheduled_time"):
                start_value = get_datetime(row.get("scheduled_time"))
            start_value = _normalize_for_compare(start_value)

            end_value = _to_datetime(
                row.get("custom_end_date"),
                row.get("custom_end_time"),
            )
            end_value = _normalize_for_compare(end_value)

            if not start_value:
                continue
            if start_value > end_dt or start_value < start_dt:
                continue

            event_title = _clean_title(row.get("customer_name") or row.get("name"), row.get("name"))
            events.append(
                {
                    "id": f"Appointment::{row.get('name')}",
                    "title": f"Appointment: {event_title}",
                    "start": start_value.isoformat(),
                    "end": end_value.isoformat() if end_value else None,
                    "allDay": False,
                    "classNames": ["evt-appointment"],
                    "extendedProps": {
                        "source": "appointment",
                        "docname": row.get("name"),
                        "doctype": "Appointment",
                        "route": f"/app/appointment/{row.get('name')}",
                        "status": row.get("status"),
                        "owner": owner,
                        "participants": sorted(participant_users),
                    },
                }
            )
        summary["appointments"] = len([e for e in events if e.get("extendedProps", {}).get("source") == "appointment"])

    if "call_lists" in sources_list:
        call_fields = ["name", "subject", "status", "start_date", "start_timing", "end_date", "end_timing", "owner"]
        if frappe.db.has_column("Call List", "custom_sales_person"):
            call_fields.append("custom_sales_person")

        call_lists = frappe.get_all(
            "Call List",
            fields=call_fields,
            order_by="start_date asc",
            limit_page_length=500,
        )
        allowed_sales_people = _get_sales_persons_for_users(selected_users)

        for row in call_lists:
            owner = row.get("owner")
            sales_person = row.get("custom_sales_person")
            if selected_user_set and owner not in selected_user_set and sales_person not in allowed_sales_people:
                continue

            start_value = _to_datetime(row.get("start_date"), row.get("start_timing"))
            end_value = _to_datetime(row.get("end_date"), row.get("end_timing"))
            start_value = _normalize_for_compare(start_value)
            end_value = _normalize_for_compare(end_value)
            if not start_value:
                continue
            if start_value > end_dt or start_value < start_dt:
                continue

            call_subject = _clean_title(row.get("subject"), row.get("name"))
            events.append(
                {
                    "id": f"CallList::{row.get('name')}",
                    "title": f"Call: {call_subject}",
                    "start": start_value.isoformat(),
                    "end": end_value.isoformat() if end_value else None,
                    "allDay": False,
                    "classNames": ["evt-call-list"],
                    "extendedProps": {
                        "source": "call_list",
                        "docname": row.get("name"),
                        "doctype": "Call List",
                        "route": f"/app/call-list/{row.get('name')}",
                        "status": row.get("status"),
                        "owner": owner,
                        "sales_person": sales_person,
                    },
                }
            )
        summary["call_lists"] = len([e for e in events if e.get("extendedProps", {}).get("source") == "call_list"])

    if "tasks" in sources_list:
        task_fields = ["name", "subject", "status", "exp_start_date", "exp_end_date", "owner"]
        if frappe.db.has_column("Task", "assigned_to"):
            task_fields.append("assigned_to")

        tasks = frappe.get_all(
            "Task",
            fields=task_fields,
            order_by="exp_start_date asc",
            limit_page_length=500,
        )
        task_names = [row.get("name") for row in tasks if row.get("name")]
        task_users = _get_child_users_map("Task Users", "Task", task_names)

        for row in tasks:
            owner = row.get("owner")
            assigned_to = row.get("assigned_to")
            participant_users = task_users.get(row.get("name"), set())
            if selected_user_set and owner not in selected_user_set and assigned_to not in selected_user_set and not (participant_users & selected_user_set):
                continue

            start_value = get_datetime(row.get("exp_start_date")) if row.get("exp_start_date") else None
            end_value = get_datetime(row.get("exp_end_date")) if row.get("exp_end_date") else None
            start_value = _normalize_for_compare(start_value)
            end_value = _normalize_for_compare(end_value)
            if not start_value and end_value:
                start_value = end_value
            if not start_value:
                continue
            if start_value > end_dt or start_value < start_dt:
                continue

            task_subject = _clean_title(row.get("subject"), row.get("name"))
            events.append(
                {
                    "id": f"Task::{row.get('name')}",
                    "title": f"Task: {task_subject}",
                    "start": start_value.isoformat(),
                    "end": end_value.isoformat() if end_value else None,
                    "allDay": False,
                    "classNames": ["evt-task"],
                    "extendedProps": {
                        "source": "task",
                        "docname": row.get("name"),
                        "doctype": "Task",
                        "route": f"/app/task/{row.get('name')}",
                        "status": row.get("status"),
                        "owner": owner,
                        "assigned_to": assigned_to,
                        "participants": sorted(participant_users),
                    },
                }
            )
        summary["tasks"] = len([e for e in events if e.get("extendedProps", {}).get("source") == "task"])

    return {"events": events, "summary": summary}
