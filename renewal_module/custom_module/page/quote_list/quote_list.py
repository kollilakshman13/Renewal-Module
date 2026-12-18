import frappe
from frappe import _

@frappe.whitelist()
def get_crm_notes(parent, parenttype):
    return frappe.get_all(
        "CRM Note",
        filters={"parent": parent, "parenttype": parenttype},
        fields=["name", "note", "added_by", "added_on"],
        order_by="added_on desc",
    )


@frappe.whitelist()
def update_crm_note(name, note):
    if not name:
        frappe.throw(_("Note name is required"))
    row = frappe.db.get_value("CRM Note", name, ["name", "parent", "parenttype"], as_dict=True)
    if not row:
        frappe.throw(_("Note not found"), frappe.DoesNotExistError)
    if row.parenttype and not frappe.has_permission(row.parenttype, "read"):
        frappe.throw(_("Not permitted"), frappe.PermissionError)

    frappe.db.set_value("CRM Note", name, "note", note)
    return {"name": name, "note": note}


@frappe.whitelist()
def get_system_users(system_users_only=False):
    if not frappe.session.user or frappe.session.user == "Guest":
        frappe.throw(_("Not permitted"), frappe.PermissionError)

    filters = {"enabled": 1}
    if str(system_users_only).lower() in ("true", "1", "yes"):
        filters["user_type"] = "System User"
    return frappe.get_all(
        "User",
        filters=filters,
        fields=["name", "full_name"],
        limit_page_length=0,
        order_by="full_name asc",
        ignore_permissions=True,
    )


@frappe.whitelist()
def get_all_quotations(filters=None):
    if not frappe.has_permission("Quotation", "read"):
        frappe.throw(_("Not permitted"), frappe.PermissionError)

    parsed_filters = []
    if filters:
        if isinstance(filters, str):
            filters_str = filters.strip()
            if filters_str and filters_str not in ("undefined", "null"):
                try:
                    parsed_filters = frappe.parse_json(filters_str)
                except Exception:
                    parsed_filters = []
        elif isinstance(filters, (list, tuple, dict)):
            parsed_filters = filters

    fields = [
        "name", "status", "subject", "custom_status",
        "party_name", "customer_name",
        "owner", "grand_total",
        "transaction_date", "valid_till",
        "opportunity", "modified", "creation"
    ]

    quotes = frappe.get_list(
        "Quotation",
        fields=fields,
        filters=parsed_filters or [],
        limit_page_length=0,
        order_by="modified desc",
    )
    if not quotes:
        return []

    try:
        quote_names = [q["name"] for q in quotes]

        approval_map = {}
        if frappe.db.table_exists("Payment Terms Approval"):
            approvals = frappe.get_all(
                "Payment Terms Approval",
                filters={"quotation": ["in", quote_names]},
                fields=["name", "quotation", "status", "creation"],
                order_by="creation desc",
            )
            for a in approvals:
                qname = a["quotation"]
                if qname not in approval_map:
                    approval_map[qname] = []
                approval_map[qname].append(a)

        cpt_map = {}
        if frappe.db.table_exists("Custom Payment Terms"):
            cpt_rows = frappe.get_all(
                "Custom Payment Terms",
                filters={"parent": ["in", quote_names], "parenttype": "Quotation"},
                fields=["parent", "type", "advance", "on_delivery", "after_delivery"],
            )
            for row in cpt_rows:
                p = row["parent"]
                if p not in cpt_map:
                    cpt_map[p] = {}
                cpt_map[p][row["type"]] = row

        for q in quotes:
            qname = q["name"]
            apps = approval_map.get(qname, [])
            pending = next((a for a in apps if a.get("status") == "Pending"), None)
            if pending:
                q["pt_approval_status"] = "Pending"
                continue

            latest_decision = next((a for a in apps if a.get("status") in ("Approved", "Rejected")), None)
            if latest_decision:
                q["pt_approval_status"] = latest_decision["status"]
                continue

            terms = cpt_map.get(qname, {})
            pct = terms.get("Percentage")
            if pct:
                adv = frappe.utils.flt(pct.get("advance", 0))
                ond = frappe.utils.flt(pct.get("on_delivery", 0))
                aft = frappe.utils.flt(pct.get("after_delivery", 0))
                days = terms.get("Days", {})
                ond_days = frappe.utils.cint(days.get("on_delivery", 0))
                needs = False
                if adv == 50 and ond == 50 and aft == 0:
                    needs = (ond_days > 15)
                elif (adv, ond, aft) in [(100, 0, 0), (0, 100, 0)]:
                    needs = False
                else:
                    needs = True
                q["pt_approval_status"] = "Required" if needs else ""
            else:
                q["pt_approval_status"] = ""
    except Exception as e:
        frappe.log_error(f"Error computing pt_approval_status: {e}", "Quote List")
        for q in quotes:
            q["pt_approval_status"] = ""

    return quotes


@frappe.whitelist()
def get_quotation_activities(parent):
    if not parent:
        return {"notes": [], "calls": [], "appointments": [], "tasks": [], "comments": []}

    if not frappe.has_permission("Quotation", "read"):
        frappe.throw(_("Not permitted"), frappe.PermissionError)

    parent_str = str(parent).strip()

    notes = frappe.get_all(
        "CRM Note",
        filters={"parent": parent_str, "parenttype": "Quotation"},
        fields=["name", "note", "added_by", "added_on"],
        order_by="added_on desc",
    )

    calls = frappe.db.sql("""
        SELECT name, owner, creation, subject, status, start_date, start_timing
        FROM `tabCall List`
        WHERE reference = 'Quotation' AND reference_to = %(parent)s
        ORDER BY creation DESC
        LIMIT 100
    """, {"parent": parent_str}, as_dict=True)

    appointments = frappe.db.sql("""
        SELECT name, owner, creation, subject, status, scheduled_time
        FROM `tabAppointment`
        WHERE reference = 'Quotation' AND reference_to = %(parent)s
        ORDER BY creation DESC
        LIMIT 100
    """, {"parent": parent_str}, as_dict=True)

    tasks = frappe.db.sql("""
        SELECT name, owner, creation, subject, status, priority, exp_end_date
        FROM `tabTask`
        WHERE reference = 'Quotation' AND reference_to = %(parent)s
        ORDER BY creation DESC
        LIMIT 100
    """, {"parent": parent_str}, as_dict=True)

    comments = frappe.db.sql("""
        SELECT name, content, comment_type, owner, creation
        FROM `tabComment`
        WHERE reference_doctype = 'Quotation' AND reference_name = %(parent)s AND comment_type = 'Comment'
        ORDER BY creation DESC
        LIMIT 100
    """, {"parent": parent_str}, as_dict=True)

    return {
        "notes": notes or [],
        "calls": calls or [],
        "appointments": appointments or [],
        "tasks": tasks or [],
        "comments": comments or [],
    }


@frappe.whitelist()
def get_quotation_audit_log(parent):
    if not parent:
        return []
    if not frappe.has_permission("Quotation", "read"):
        frappe.throw(_("Not permitted"), frappe.PermissionError)

    parent_str = str(parent).strip()

    # 1. Fetch Activity Log records (field-level change diffs)
    logs = frappe.get_all(
        "Activity Log",
        filters={
            "reference_doctype": "Quotation",
            "reference_name": parent_str,
        },
        fields=["name", "subject", "content", "owner", "creation"],
        order_by="creation desc",
        limit_page_length=200,
        ignore_permissions=True,
    )

    # 2. Fetch Comments (comments, shares, assignments, attachments)
    comments = frappe.get_all(
        "Comment",
        filters={
            "reference_doctype": "Quotation",
            "reference_name": parent_str,
            "comment_type": ["in", ["Comment", "Shared", "Assigned", "Attachment"]],
        },
        fields=["name", "comment_type", "content", "owner", "creation"],
        order_by="creation desc",
        limit_page_length=50,
        ignore_permissions=True,
    )
    subj_map = {
        "Shared": "Document shared",
        "Assigned": "Quotation assigned",
        "Attachment": "Attachment added",
        "Comment": "Comment added",
    }
    for c in comments:
        clean_c = frappe.utils.strip_html(c.content or "").strip() or c.content or ""
        logs.append({
            "name": c.name,
            "subject": subj_map.get(c.comment_type, "Comment"),
            "content": clean_c,
            "owner": c.owner or "System",
            "creation": c.creation,
        })

    # 3. Check if "Quotation created" already exists in records
    has_creation_log = any((l.get("subject") or "").strip().lower() == "quotation created" for l in logs)

    # 4. Synthesize creation and submission milestones if missing
    qdoc = frappe.db.get_value(
        "Quotation",
        parent_str,
        ["name", "creation", "owner", "docstatus"],
        as_dict=True,
    )
    if qdoc:
        if not has_creation_log:
            logs.append({
                "name": f"synthetic_create_{qdoc.name}",
                "subject": "Quotation created",
                "content": "",
                "owner": qdoc.owner or "System",
                "creation": qdoc.creation,
            })

        has_submit_log = any("submitted" in (l.get("subject") or "").lower() for l in logs)
        if qdoc.docstatus == 1 and not has_submit_log:
            import datetime
            sub_time = qdoc.creation + datetime.timedelta(seconds=1)
            logs.append({
                "name": f"synthetic_submit_{qdoc.name}",
                "subject": "Quotation submitted",
                "content": "",
                "owner": qdoc.owner or "System",
                "creation": sub_time,
            })

    # Sort all events chronologically descending (newest first)
    logs.sort(key=lambda x: str(x.get("creation") or ""), reverse=True)
    return logs


@frappe.whitelist()
def add_quotation_activity_log(parent, subject, content="", ignore_permissions=False):
    if not parent or not subject:
        return None
    if not ignore_permissions and not frappe.has_permission("Quotation", "read"):
        frappe.throw(_("Not permitted"), frappe.PermissionError)

    user = (frappe.session.user if (getattr(frappe, "session", None) and getattr(frappe.session, "user", None)) else "Administrator")

    doc = frappe.get_doc({
        "doctype": "Activity Log",
        "subject": subject,
        "content": content or "",
        "reference_doctype": "Quotation",
        "reference_name": str(parent).strip(),
        "communication_date": frappe.utils.now_datetime(),
        "status": "Linked",
        "user": user,
    })
    doc.insert(ignore_permissions=True)
    return doc.as_dict()


def _get_payment_terms_data(d):
    if not d:
        return None
    cpt = {row.type: row for row in (getattr(d, "custom_payment_terms", None) or [])}
    pct = cpt.get("Percentage")
    days = cpt.get("Days")
    if pct or days:
        return {
            "adv": frappe.utils.flt(pct.advance) if pct else 0,
            "ond": frappe.utils.flt(pct.on_delivery) if pct else 0,
            "aft": frappe.utils.flt(pct.after_delivery) if pct else 0,
            "ond_days": frappe.utils.cint(days.on_delivery) if days else 0,
            "aft_days": frappe.utils.cint(days.after_delivery) if days else 0,
        }
    # Fallback to payment_schedule
    sched = getattr(d, "payment_schedule", None) or []
    if sched:
        parts = []
        for s in sched:
            desc = getattr(s, "description", None) or (s.get("description") if isinstance(s, dict) else None) or "Milestone"
            portion = frappe.utils.flt(getattr(s, "invoice_portion", None) or (s.get("invoice_portion") if isinstance(s, dict) else 0))
            cdays = frappe.utils.cint(getattr(s, "credit_days", None) or (s.get("credit_days") if isinstance(s, dict) else 0))
            parts.append(f"{desc}: {portion}%" + (f" [{cdays}d]" if cdays else ""))
        return {"summary": ", ".join(parts)}
    return None


def _get_text_diff_snippet(s1, s2, context=20):
    old_clean = frappe.utils.strip_html(str(s1 or "")).strip()
    new_clean = frappe.utils.strip_html(str(s2 or "")).strip()

    if not old_clean and not new_clean:
        return "—"
    if not old_clean:
        snippet = (new_clean[:57] + "...") if len(new_clean) > 60 else new_clean
        return f"'—' → '{snippet}'"
    if not new_clean:
        snippet = (old_clean[:57] + "...") if len(old_clean) > 60 else old_clean
        return f"'{snippet}' → '—'"

    if old_clean == new_clean:
        return f"'{old_clean[:40]}'"

    # Find common prefix length
    p = 0
    while p < len(old_clean) and p < len(new_clean) and old_clean[p] == new_clean[p]:
        p += 1

    # Find common suffix length
    s = 0
    while s < (len(old_clean) - p) and s < (len(new_clean) - p) and old_clean[len(old_clean) - 1 - s] == new_clean[len(new_clean) - 1 - s]:
        s += 1

    old_diff = old_clean[max(0, p - context) : len(old_clean) - s + context].strip()
    new_diff = new_clean[max(0, p - context) : len(new_clean) - s + context].strip()

    prefix_ell = "..." if p > context else ""
    suffix_ell1 = "..." if (len(old_clean) - s) < (len(old_clean) - context) else ""
    suffix_ell2 = "..." if (len(new_clean) - s) < (len(new_clean) - context) else ""

    old_snippet = f"{prefix_ell}{old_diff}{suffix_ell1}"
    new_snippet = f"{prefix_ell}{new_diff}{suffix_ell2}"

    if len(old_snippet) > 60:
        old_snippet = old_snippet[:57] + "..."
    if len(new_snippet) > 60:
        new_snippet = new_snippet[:57] + "..."

    return f"'{old_snippet}' → '{new_snippet}'"


def _diff_quotation_items(before_items, doc_items):
    old_rows = before_items or []
    new_rows = doc_items or []

    old_by_name = {r.name: r for r in old_rows if getattr(r, "name", None)}
    new_by_name = {r.name: r for r in new_rows if getattr(r, "name", None)}

    child_meta = frappe.get_meta("Quotation Item")
    ignored_item_fields = {
        "name", "owner", "creation", "modified", "modified_by", "parent",
        "parentfield", "parenttype", "docstatus", "idx", "__islocal",
        "item_tax_rate", "pricing_rules", "gross_profit", "col_break1",
        "col_break2", "col_break3", "col_break4", "column_break_ylrv",
        "column_break_18", "column_break_20", "column_break_30", "column_break_45",
    }
    auto_calculated_item_fields = {
        "amount", "net_amount", "base_amount", "base_net_amount",
        "stock_qty", "actual_qty", "valuation_rate",
        "taxable_value", "cgst_amount", "sgst_amount", "igst_amount",
        "cess_amount", "cess_non_advol_amount",
    }

    changes = []

    # Check updated rows
    for rname, new_r in new_by_name.items():
        if rname in old_by_name:
            old_r = old_by_name[rname]
            label = new_r.item_name or new_r.item_code or "Item"
            sub = []

            # Priority fields
            if round(frappe.utils.flt(old_r.qty), 2) != round(frappe.utils.flt(new_r.qty), 2):
                sub.append(f"Qty {frappe.utils.flt(old_r.qty):g} → {frappe.utils.flt(new_r.qty):g}")
            if round(frappe.utils.flt(old_r.rate), 2) != round(frappe.utils.flt(new_r.rate), 2):
                sub.append(f"Rate ₹{frappe.utils.flt(old_r.rate):,.2f} → ₹{frappe.utils.flt(new_r.rate):,.2f}")
            if round(frappe.utils.flt(getattr(old_r, "discount_percentage", 0)), 2) != round(frappe.utils.flt(getattr(new_r, "discount_percentage", 0)), 2):
                sub.append(f"Discount {frappe.utils.flt(old_r.discount_percentage):g}% → {frappe.utils.flt(new_r.discount_percentage):g}%")

            # Check description change (pinpoint where it changed)
            old_desc = frappe.utils.strip_html(str(getattr(old_r, "description", "") or "")).strip()
            new_desc = frappe.utils.strip_html(str(getattr(new_r, "description", "") or "")).strip()
            if old_desc != new_desc:
                diff_snip = _get_text_diff_snippet(old_desc, new_desc)
                sub.append(f"Description: {diff_snip}")

            # Check item name change
            old_name = (getattr(old_r, "item_name", "") or "").strip()
            new_name = (getattr(new_r, "item_name", "") or "").strip()
            if old_name and new_name and old_name != new_name:
                sub.append(f"Name: '{old_name}' → '{new_name}'")

            handled_fields = {"qty", "rate", "discount_percentage", "description", "item_name"}

            # Check all remaining item fields dynamically
            for df in child_meta.fields:
                f = df.fieldname
                if f in handled_fields or f in ignored_item_fields or f in auto_calculated_item_fields:
                    continue
                if df.fieldtype in ("Section Break", "Column Break", "Tab Break", "HTML", "Button", "Read Only", "Heading"):
                    continue

                old_v = getattr(old_r, f, None)
                new_v = getattr(new_r, f, None)

                if df.fieldtype in ("Currency", "Float", "Percent"):
                    if round(frappe.utils.flt(old_v), 2) != round(frappe.utils.flt(new_v), 2):
                        lbl = df.label or f.replace("_", " ").title()
                        sub.append(f"{lbl}: {frappe.utils.flt(old_v):g} → {frappe.utils.flt(new_v):g}")
                elif df.fieldtype in ("Int", "Check"):
                    if frappe.utils.cint(old_v) != frappe.utils.cint(new_v):
                        lbl = df.label or f.replace("_", " ").title()
                        sub.append(f"{lbl}: {frappe.utils.cint(old_v)} → {frappe.utils.cint(new_v)}")
                elif df.fieldtype in ("Date", "Datetime"):
                    old_d = str(old_v or "").split(".")[0].strip()
                    new_d = str(new_v or "").split(".")[0].strip()
                    if old_d != new_d:
                        lbl = df.label or f.replace("_", " ").title()
                        sub.append(f"{lbl}: {old_d or '—'} → {new_d or '—'}")
                else:
                    old_s = frappe.utils.strip_html(str(old_v or "")).strip()
                    new_s = frappe.utils.strip_html(str(new_v or "")).strip()
                    if old_s != new_s:
                        lbl = df.label or f.replace("_", " ").title()
                        if len(old_s) > 40 or len(new_s) > 40:
                            diff_snip = _get_text_diff_snippet(old_s, new_s)
                            sub.append(f"{lbl}: {diff_snip}")
                        else:
                            sub.append(f"{lbl}: '{old_s or '—'}' → '{new_s or '—'}'")

            if sub:
                changes.append(f"• {label}: {', '.join(sub)}")
        else:
            label = new_r.item_name or new_r.item_code or "Item"
            changes.append(f"• Added item: {label} (Qty: {new_r.qty}, Rate: ₹{frappe.utils.flt(new_r.rate):,.2f})")

    # Check removed rows
    for rname, old_r in old_by_name.items():
        if rname not in new_by_name:
            label = old_r.item_name or old_r.item_code or "Item"
            changes.append(f"• Removed item: {label}")

    return changes


def _diff_generic_child_table(table_label, before_rows, doc_rows):
    old_rows = before_rows or []
    new_rows = doc_rows or []

    if not old_rows and not new_rows:
        return []

    child_doctype = None
    if new_rows:
        child_doctype = getattr(new_rows[0], "doctype", None)
    elif old_rows:
        child_doctype = getattr(old_rows[0], "doctype", None)

    if not child_doctype:
        if len(new_rows) != len(old_rows):
            diff_count = len(new_rows) - len(old_rows)
            action = f"added {diff_count} row(s)" if diff_count > 0 else f"removed {abs(diff_count)} row(s)"
            return [f"• {action}"]
        return []

    child_meta = frappe.get_meta(child_doctype)
    ignored_fields = {"name", "owner", "creation", "modified", "modified_by", "parent", "parentfield", "parenttype", "docstatus", "idx", "__islocal"}

    def get_key(r, i):
        r_name = getattr(r, "name", None)
        if r_name and not str(r_name).startswith("new-"):
            return str(r_name)
        return str(getattr(r, "idx", i))

    old_map = {get_key(r, i): r for i, r in enumerate(old_rows)}
    new_map = {get_key(r, i): r for i, r in enumerate(new_rows)}

    changes = []
    for k, new_r in new_map.items():
        if k in old_map:
            old_r = old_map[k]
            row_sub = []
            for df in child_meta.fields:
                f = df.fieldname
                if f in ignored_fields or df.fieldtype in ("Section Break", "Column Break", "Tab Break", "HTML", "Button", "Read Only", "Heading"):
                    continue
                old_v = getattr(old_r, f, None)
                new_v = getattr(new_r, f, None)
                if str(old_v or "").strip() != str(new_v or "").strip():
                    lbl = df.label or f.replace("_", " ").title()
                    old_c = frappe.utils.strip_html(str(old_v or "")).strip()
                    new_c = frappe.utils.strip_html(str(new_v or "")).strip()
                    if len(old_c) > 40 or len(new_c) > 40:
                        diff_snip = _get_text_diff_snippet(old_c, new_c)
                        row_sub.append(f"{lbl}: {diff_snip}")
                    else:
                        row_sub.append(f"{lbl}: '{old_c or '—'}' → '{new_c or '—'}'")
            if row_sub:
                row_label = getattr(new_r, "item_name", None) or getattr(new_r, "user_name", None) or getattr(new_r, "description", None) or "Row"
                changes.append(f"• {row_label}: {', '.join(row_sub)}")
        else:
            changes.append(f"• Added 1 row")

    for k, old_r in old_map.items():
        if k not in new_map:
            changes.append(f"• Removed 1 row")

    return changes


def _diff_quotation_contacts(before_contacts, doc_contacts):
    old_rows = before_contacts or []
    new_rows = doc_contacts or []

    def get_key(c):
        return (getattr(c, "user_name", None) or getattr(c, "email_id", None) or getattr(c, "name", None) or "").strip()

    old_map = {get_key(r): r for r in old_rows if get_key(r)}
    new_map = {get_key(r): r for r in new_rows if get_key(r)}

    changes = []

    # Check updated contacts
    for key, new_c in new_map.items():
        if key in old_map:
            old_c = old_map[key]
            label = getattr(new_c, "user_name", None) or getattr(new_c, "email_id", None) or "Contact"
            sub = []
            old_poc = frappe.utils.cint(getattr(old_c, "poc", 0))
            new_poc = frappe.utils.cint(getattr(new_c, "poc", 0))
            if old_poc != new_poc:
                if new_poc == 1:
                    sub.append("Marked as Primary")
                else:
                    sub.append("Removed as Primary")

            old_desig = (getattr(old_c, "designation", None) or "").strip()
            new_desig = (getattr(new_c, "designation", None) or "").strip()
            if old_desig != new_desig:
                sub.append(f"Designation: '{old_desig or '—'}' → '{new_desig or '—'}'")

            old_email = (getattr(old_c, "email_id", None) or "").strip()
            new_email = (getattr(new_c, "email_id", None) or "").strip()
            if old_email != new_email:
                sub.append(f"Email: '{old_email or '—'}' → '{new_email or '—'}'")

            old_mob = (getattr(old_c, "mobile_no", None) or "").strip()
            new_mob = (getattr(new_c, "mobile_no", None) or "").strip()
            if old_mob != new_mob:
                sub.append(f"Mobile: '{old_mob or '—'}' → '{new_mob or '—'}'")

            if sub:
                changes.append(f"• {label}: {', '.join(sub)}")
        else:
            # Added contact
            label = getattr(new_c, "user_name", None) or getattr(new_c, "email_id", None) or "Contact"
            details = []
            if getattr(new_c, "designation", None):
                details.append(str(new_c.designation).strip())
            if frappe.utils.cint(getattr(new_c, "poc", 0)) == 1:
                details.append("Primary")
            detail_str = f" ({', '.join(details)})" if details else ""
            changes.append(f"• Added contact: {label}{detail_str}")

    # Check removed contacts
    for key, old_c in old_map.items():
        if key not in new_map:
            label = getattr(old_c, "user_name", None) or getattr(old_c, "email_id", None) or "Contact"
            desig = (getattr(old_c, "designation", None) or "").strip()
            desig_str = f" ({desig})" if desig else ""
            changes.append(f"• Removed contact: {label}{desig_str}")

    return changes


def _diff_quotation_taxes(before_taxes, doc_taxes):
    old_rows = before_taxes or []
    new_rows = doc_taxes or []

    def get_tax_key(t):
        return (getattr(t, "description", None) or getattr(t, "account_head", None) or getattr(t, "name", None) or "").strip()

    old_map = {get_tax_key(r): r for r in old_rows if get_tax_key(r)}
    new_map = {get_tax_key(r): r for r in new_rows if get_tax_key(r)}

    changes = []
    for key, new_t in new_map.items():
        if key in old_map:
            old_t = old_map[key]
            label = getattr(new_t, "description", None) or getattr(new_t, "account_head", None) or "Tax"
            sub = []
            if round(frappe.utils.flt(getattr(old_t, "rate", 0)), 2) != round(frappe.utils.flt(getattr(new_t, "rate", 0)), 2):
                sub.append(f"Rate {frappe.utils.flt(old_t.rate):.2f}% → {frappe.utils.flt(new_t.rate):.2f}%")
            if round(frappe.utils.flt(getattr(old_t, "tax_amount", 0)), 2) != round(frappe.utils.flt(getattr(new_t, "tax_amount", 0)), 2):
                sub.append(f"Amount ₹{frappe.utils.flt(old_t.tax_amount):,.2f} → ₹{frappe.utils.flt(new_t.tax_amount):,.2f}")
            if sub:
                changes.append(f"• {label}: {', '.join(sub)}")
        else:
            label = getattr(new_t, "description", None) or getattr(new_t, "account_head", None) or "Tax"
            changes.append(f"• Added tax: {label} (Rate: {frappe.utils.flt(getattr(new_t, 'rate', 0)):.2f}%, Amount: ₹{frappe.utils.flt(getattr(new_t, 'tax_amount', 0)):,.2f})")

    for key, old_t in old_map.items():
        if key not in new_map:
            label = getattr(old_t, "description", None) or getattr(old_t, "account_head", None) or "Tax"
            changes.append(f"• Removed tax: {label}")

    return changes


def _diff_quotation_sales_team(before_st, doc_st):
    old_rows = before_st or []
    new_rows = doc_st or []

    def get_st_key(s):
        return (getattr(s, "sales_person", None) or getattr(s, "name", None) or "").strip()

    old_map = {get_st_key(r): r for r in old_rows if get_st_key(r)}
    new_map = {get_st_key(r): r for r in new_rows if get_st_key(r)}

    changes = []
    for key, new_s in new_map.items():
        if key in old_map:
            old_s = old_map[key]
            label = getattr(new_s, "sales_person", None) or "Salesperson"
            sub = []
            if round(frappe.utils.flt(getattr(old_s, "allocated_percentage", 0)), 2) != round(frappe.utils.flt(getattr(new_s, "allocated_percentage", 0)), 2):
                sub.append(f"Allocation {frappe.utils.flt(old_s.allocated_percentage):.1f}% → {frappe.utils.flt(new_s.allocated_percentage):.1f}%")
            if sub:
                changes.append(f"• {label}: {', '.join(sub)}")
        else:
            label = getattr(new_s, "sales_person", None) or "Salesperson"
            changes.append(f"• Added sales team member: {label} (Allocation: {frappe.utils.flt(getattr(new_s, 'allocated_percentage', 0)):.1f}%)")

    for key, old_s in old_map.items():
        if key not in new_map:
            label = getattr(old_s, "sales_person", None) or "Salesperson"
            changes.append(f"• Removed sales team member: {label}")

    return changes


def on_quotation_insert(doc, method=None):
    if getattr(doc.flags, "ignore_activity_log", False):
        return

    add_quotation_activity_log(
        doc.name,
        "Quotation created",
        "",
        ignore_permissions=True,
    )


def on_quotation_update(doc, method=None):
    if getattr(doc.flags, "ignore_activity_log", False):
        return

    user = frappe.session.user if (getattr(frappe, "session", None) and getattr(frappe.session, "user", None)) else "Administrator"
    before = doc.get_doc_before_save()

    if not before:
        exists = frappe.db.exists("Activity Log", {
            "reference_doctype": "Quotation",
            "reference_name": doc.name,
            "subject": "Quotation created"
        })
        if not exists:
            on_quotation_insert(doc)
        return

    # 1. Payment Terms
    old_pt = _get_payment_terms_data(before)
    new_pt = _get_payment_terms_data(doc)
    if old_pt and new_pt:
        if "summary" in old_pt or "summary" in new_pt:
            if old_pt.get("summary") != new_pt.get("summary"):
                add_quotation_activity_log(
                    doc.name,
                    "Payment terms modified",
                    f"• Payment schedule: '{old_pt.get('summary', '—')}' → '{new_pt.get('summary', '—')}'",
                    ignore_permissions=True,
                )
        else:
            diffs = []
            if old_pt["adv"] != new_pt["adv"]:
                diffs.append(f"• Advance: {old_pt['adv']}% → {new_pt['adv']}%")
            if old_pt["ond"] != new_pt["ond"] or old_pt["ond_days"] != new_pt["ond_days"]:
                diffs.append(f"• On Delivery: {old_pt['ond']}% [{old_pt['ond_days']}d] → {new_pt['ond']}% [{new_pt['ond_days']}d]")
            if old_pt["aft"] != new_pt["aft"] or old_pt["aft_days"] != new_pt["aft_days"]:
                diffs.append(f"• After Delivery: {old_pt['aft']}% [{old_pt['aft_days']}d] → {new_pt['aft']}% [{new_pt['aft_days']}d]")
            if diffs:
                add_quotation_activity_log(
                    doc.name,
                    "Payment terms modified",
                    "\n".join(diffs),
                    ignore_permissions=True,
                )

    # 2. Status change
    old_status = (getattr(before, "custom_status", None) or getattr(before, "status", None) or "Draft").strip()
    new_status = (getattr(doc, "custom_status", None) or getattr(doc, "status", None) or "Draft").strip()
    if old_status != new_status:
        add_quotation_activity_log(
            doc.name,
            f"Status changed to {new_status}",
            f"• Status: '{old_status}' → '{new_status}'",
            ignore_permissions=True,
        )

    # 3. Delivery Timelines
    old_del = (getattr(before, "delivery_timelines", None) or "").strip()
    new_del = (getattr(doc, "delivery_timelines", None) or "").strip()
    if old_del != new_del:
        add_quotation_activity_log(
            doc.name,
            "Delivery timeline updated",
            f"• Delivery timeline: '{old_del or '—'}' → '{new_del or '—'}'",
            ignore_permissions=True,
        )

    # 4. Customer Note
    old_note = (getattr(before, "customer_note", None) or "").strip()
    new_note = (getattr(doc, "customer_note", None) or "").strip()
    if old_note != new_note:
        preview = new_note if len(new_note) <= 200 else new_note[:197] + "..."
        add_quotation_activity_log(
            doc.name,
            "Customer note updated",
            f"• Note: \"{preview}\"",
            ignore_permissions=True,
        )

    # 5. Company
    old_comp = (getattr(before, "company", None) or "").strip()
    new_comp = (getattr(doc, "company", None) or "").strip()
    if old_comp != new_comp:
        add_quotation_activity_log(
            doc.name,
            "Company updated",
            f"• Company: '{old_comp or '—'}' → '{new_comp or '—'}'",
            ignore_permissions=True,
        )

    # 6. Valid Till
    old_vt = str(getattr(before, "valid_till", None) or "").strip()
    new_vt = str(getattr(doc, "valid_till", None) or "").strip()
    if old_vt != new_vt:
        add_quotation_activity_log(
            doc.name,
            "Valid till date updated",
            f"• Valid till: '{old_vt or '—'}' → '{new_vt or '—'}'",
            ignore_permissions=True,
        )

    # 7. Items Table
    item_changes = _diff_quotation_items(getattr(before, "items", None), getattr(doc, "items", None))
    if item_changes:
        add_quotation_activity_log(
            doc.name,
            "Items updated",
            "\n".join(item_changes),
            ignore_permissions=True,
        )

    # 8. Grand Total change (if not already logged under items)
    if not item_changes:
        old_gt = round(frappe.utils.flt(getattr(before, "grand_total", None) or getattr(before, "rounded_total", 0)), 2)
        new_gt = round(frappe.utils.flt(getattr(doc, "grand_total", None) or getattr(doc, "rounded_total", 0)), 2)
        if old_gt and new_gt and old_gt != new_gt:
            add_quotation_activity_log(
                doc.name,
                "Total amount updated",
                f"• Grand total: ₹{old_gt:,.2f} → ₹{new_gt:,.2f}",
                ignore_permissions=True,
            )

    # 9. Contacts Table (contact_list)
    contact_changes = _diff_quotation_contacts(getattr(before, "contact_list", None), getattr(doc, "contact_list", None))
    if contact_changes:
        add_quotation_activity_log(
            doc.name,
            "Contacts updated",
            "\n".join(contact_changes),
            ignore_permissions=True,
        )

    # 10. Customer change (party_name / customer_name)
    old_party = (getattr(before, "customer_name", None) or getattr(before, "party_name", None) or "").strip()
    new_party = (getattr(doc, "customer_name", None) or getattr(doc, "party_name", None) or "").strip()
    if old_party != new_party:
        add_quotation_activity_log(
            doc.name,
            "Customer updated",
            f"• Customer: '{old_party or '—'}' → '{new_party or '—'}'",
            ignore_permissions=True,
        )

    # 11. Primary contact (contact_person) if changed independently of contact_list
    if not contact_changes:
        old_cp = (getattr(before, "contact_person", None) or "").strip()
        new_cp = (getattr(doc, "contact_person", None) or "").strip()
        if old_cp != new_cp:
            add_quotation_activity_log(
                doc.name,
                "Primary contact updated",
                f"• Primary contact: '{old_cp or '—'}' → '{new_cp or '—'}'",
                ignore_permissions=True,
            )

    # 12. Taxes Table (taxes)
    tax_changes = _diff_quotation_taxes(getattr(before, "taxes", None), getattr(doc, "taxes", None))
    if tax_changes:
        add_quotation_activity_log(
            doc.name,
            "Taxes updated",
            "\n".join(tax_changes),
            ignore_permissions=True,
        )

    # 13. Sales Team Table (sales_team)
    sales_team_changes = _diff_quotation_sales_team(getattr(before, "sales_team", None), getattr(doc, "sales_team", None))
    if sales_team_changes:
        add_quotation_activity_log(
            doc.name,
            "Sales team updated",
            "\n".join(sales_team_changes),
            ignore_permissions=True,
        )

    # 14. ANY other child tables on Quotation (packed_items, pricing_rules, custom tables)
    meta = doc.meta
    known_tables = {"items", "custom_payment_terms", "payment_schedule", "contact_list", "taxes", "sales_team"}
    table_fieldnames = set()
    for df in meta.fields:
        if df.fieldtype == "Table":
            table_fieldnames.add(df.fieldname)
            if df.fieldname not in known_tables:
                old_tbl = getattr(before, df.fieldname, None) or []
                new_tbl = getattr(doc, df.fieldname, None) or []
                t_label = df.label or df.fieldname.replace("_", " ").title()
                table_diffs = _diff_generic_child_table(t_label, old_tbl, new_tbl)
                if table_diffs:
                    add_quotation_activity_log(
                        doc.name,
                        f"{t_label} updated",
                        "\n".join(table_diffs),
                        ignore_permissions=True,
                    )

    # 15. ANY other standard or custom scalar field on Quotation
    ignored_fields = {
        "modified", "modified_by", "creation", "owner", "docstatus", "idx",
        "_user_tags", "_comments", "_assign", "_liked_by", "_seen",
        "naming_series", "amended_from", "amendment_date",
        "flags", "__islocal", "localname",
        # Auto-calculated tax/charges HTML & calculation displays
        "gst_breakup_table", "other_charges_calculation", "tax_breakup",
        "taxes_and_charges_calculation", "section_gst_breakup",
    }
    specialized_fields = {
        "custom_status", "status", "delivery_timelines", "customer_note",
        "company", "valid_till", "party_name", "customer_name",
        "contact_person", "contact_email", "contact_mobile", "contact_display",
    }
    auto_calculated_totals = {
        "total", "base_total", "net_total", "base_net_total",
        "base_grand_total", "base_rounded_total", "rounded_total",
        "total_taxes_and_charges", "base_total_taxes_and_charges",
        "rounding_adjustment", "base_rounding_adjustment",
        "in_words", "base_in_words",
    }
    suppress_totals = bool(item_changes or tax_changes)
    other_field_changes = []

    for df in meta.fields:
        f = df.fieldname
        if (
            f in ignored_fields
            or f in specialized_fields
            or f in table_fieldnames
            or (suppress_totals and f in auto_calculated_totals)
            or df.fieldtype in ("Section Break", "Column Break", "Tab Break", "HTML", "Button", "Read Only", "Heading")
        ):
            continue

        old_val = getattr(before, f, None)
        new_val = getattr(doc, f, None)

        if df.fieldtype in ("Currency", "Float", "Percent"):
            if round(frappe.utils.flt(old_val), 2) != round(frappe.utils.flt(new_val), 2):
                label = df.label or f.replace("_", " ").title()
                other_field_changes.append(f"• {label}: ₹{frappe.utils.flt(old_val):,.2f} → ₹{frappe.utils.flt(new_val):,.2f}")
        elif df.fieldtype in ("Int", "Check"):
            if frappe.utils.cint(old_val) != frappe.utils.cint(new_val):
                label = df.label or f.replace("_", " ").title()
                other_field_changes.append(f"• {label}: {frappe.utils.cint(old_val)} → {frappe.utils.cint(new_val)}")
        elif df.fieldtype in ("Date", "Datetime"):
            old_d = str(old_val or "").strip()
            new_d = str(new_val or "").strip()
            if old_d != new_d:
                label = df.label or f.replace("_", " ").title()
                other_field_changes.append(f"• {label}: {old_d or '—'} → {new_d or '—'}")
        else:
            old_raw = str(old_val or "")
            new_raw = str(new_val or "")
            if "<" in old_raw or "<" in new_raw or df.fieldtype in ("Text Editor", "Code", "HTML Editor"):
                old_str = frappe.utils.strip_html(old_raw).strip()
                new_str = frappe.utils.strip_html(new_raw).strip()
            else:
                old_str = old_raw.strip()
                new_str = new_raw.strip()

            if old_str != new_str:
                label = df.label or f.replace("_", " ").title()
                if len(old_str) > 40 or len(new_str) > 40:
                    diff_snip = _get_text_diff_snippet(old_str, new_str)
                    other_field_changes.append(f"• {label}: {diff_snip}")
                else:
                    other_field_changes.append(f"• {label}: '{old_str or '—'}' → '{new_str or '—'}'")

    if other_field_changes:
        if len(other_field_changes) == 1:
            first_label = other_field_changes[0].split(":")[0].replace("• ", "").strip()
            add_quotation_activity_log(
                doc.name,
                f"{first_label} updated",
                "\n".join(other_field_changes),
                ignore_permissions=True,
            )
        else:
            add_quotation_activity_log(
                doc.name,
                "Quotation details updated",
                "\n".join(other_field_changes),
                ignore_permissions=True,
            )


def on_quotation_submit(doc, method=None):
    add_quotation_activity_log(
        doc.name,
        "Quotation submitted",
        f"Quotation {doc.name} submitted",
        ignore_permissions=True,
    )


def on_quotation_cancel(doc, method=None):
    add_quotation_activity_log(
        doc.name,
        "Quotation cancelled",
        f"Quotation {doc.name} cancelled",
        ignore_permissions=True,
    )