import json
import frappe
from frappe.utils import now_datetime, flt, getdate, get_datetime
from renewal_module.renewal_module.report.sales_based_on_timespan.test_timespan import add_to_date, get_timespan_date_range
from renewal_module.permissions import issue_permission_query, issue_has_permission

@frappe.whitelist()
def get_issue_notes(issue_name):
    """Return Issue child table custom_note (list)"""
    if not frappe.db.exists("Issue", issue_name):
        return {"notes": []}
    issue = frappe.get_doc("Issue", issue_name)
    # Convert to simple dict list
    notes = []
    for n in (issue.custom_note or []):
        notes.append({
            "idx": n.idx,
            "note": n.note,
            "timestamp": n.timestamp,
            "owner": n.owner,
            "created_by": n.created_by or n.owner,
            "custom_role": n.custom_role or ""
        })
    return {"notes": notes}


@frappe.whitelist()
def add_issue_note(issue_name, note_text):
    """Add a note row to Issue.custom_note and return updated list"""
    if not frappe.db.exists("Issue", issue_name):
        frappe.throw("Issue not found")

    issue = frappe.get_doc("Issue", issue_name)
    user = frappe.session.user

    # 🟢 Fetch user full name and role profile
    user_doc = frappe.get_doc("User", user)
    full_name = user_doc.full_name or user
    role_profile = user_doc.role_profile_name or ""

    # Add the note with role profile instead of role
    issue.append("custom_note", {
        "note": note_text,
        "timestamp": now_datetime(),
        "owner": user,
        "created_by": full_name,
        "custom_role": role_profile,  # ✅ Use Role Profile name here
    })

    issue.save(ignore_permissions=True)
    frappe.db.commit()

    return get_issue_notes(issue_name)


@frappe.whitelist()
def update_issue_note(issue_name, idx, note_text):
    """Edit a note by idx"""
    if not frappe.db.exists("Issue", issue_name):
        frappe.throw("Issue not found")

    issue = frappe.get_doc("Issue", issue_name)
    found = False

    for n in issue.custom_note:
        if n.idx == int(idx):
            n.note = note_text
            found = True
            break

    if not found:
        frappe.throw("Note not found")

    issue.save(ignore_permissions=True)
    frappe.db.commit()

    return get_issue_notes(issue_name)


@frappe.whitelist()
def delete_issue_note(issue_name, idx):
    """Delete a note by idx"""
    if not frappe.db.exists("Issue", issue_name):
        frappe.throw("Issue not found")

    issue = frappe.get_doc("Issue", issue_name)
    issue.custom_note = [n for n in issue.custom_note if n.idx != int(idx)]

    issue.save(ignore_permissions=True)
    frappe.db.commit()

    return get_issue_notes(issue_name)


def ensure_vendor_escalation_contact_doctype():
	global _vendor_escalation_doctype_ensured
	if _vendor_escalation_doctype_ensured:
		return
	if not frappe.db.exists("DocType", "Vendor Escalation Contact"):
		try:
			frappe.reload_doc("renewal_module", "doctype", "vendor_escalation_contact", force=True)
			frappe.db.updatedb("Vendor Escalation Contact")
			frappe.db.commit()
		except Exception:
			pass
	if not frappe.db.exists("DocType", "Vendor Escalation"):
		try:
			frappe.reload_doc("renewal_module", "doctype", "vendor_escalation", force=True)
			frappe.db.updatedb("Vendor Escalation")
			frappe.db.commit()
		except Exception:
			pass
	_vendor_escalation_doctype_ensured = True


@frappe.whitelist()
def search_supplier_ignore_permissions(doctype, txt, searchfield, start, page_len, filters):
	"""Search Supplier records bypassing role/doctype permission checks.

	This is required when the logged-in user does not have a Supplier role but
	still needs to pick a supplier inside the Escalate-to-Vendor dialog.
	"""
	return frappe.db.sql(
		"""
		SELECT name, supplier_name
		FROM `tabSupplier`
		WHERE (
			name LIKE %(txt)s
			OR supplier_name LIKE %(txt)s
		)
		ORDER BY name ASC
		LIMIT %(start)s, %(page_len)s
		""",
		{"txt": f"%{txt}%", "start": int(start), "page_len": int(page_len)},
	)


@frappe.whitelist()
def create_vendor_escalation(doc_data):
	"""Create a Vendor Escalation document ignoring user permissions."""
	import json
	if isinstance(doc_data, str):
		doc_data = json.loads(doc_data)

	oem_notes = doc_data.pop("internal_oem_notes", None)
	contacts_data = doc_data.pop("contacts", None)

	name = doc_data.get("name")
	if name and frappe.db.exists("Vendor Escalation", name):
		doc = frappe.get_doc("Vendor Escalation", name)
		try:
			doc.set("contacts", [])
		except Exception:
			pass
		doc.update(doc_data)
	else:
		doc = frappe.new_doc("Vendor Escalation")
		doc.update(doc_data)

	if contacts_data is not None:
		for c in contacts_data:
			try:
				doc.append("contacts", {
					"contact_person_name": c.get("contact_person_name"),
					"email_id": c.get("email_id"),
					"contact_number": c.get("contact_number"),
					"is_poc": c.get("is_poc") or 0
				})
			except Exception:
				pass

	if name and frappe.db.exists("Vendor Escalation", name):
		doc.save(ignore_permissions=True)
	else:
		doc.insert(ignore_permissions=True, ignore_links=True)

	if oem_notes and oem_notes.strip():
		doc.append("notes", {
			"note": oem_notes.strip(),
			"added_by": frappe.session.user,
			"added_on": frappe.utils.now()
		})
		doc.save(ignore_permissions=True)

	# Update issue status to OEM Escalated
	issue_name = doc_data.get("issue")
	if issue_name:
		issue = frappe.get_doc("Issue", issue_name)
		issue.status = "OEM Escalated"
		issue.save(ignore_permissions=True)


@frappe.whitelist()
def get_supplier_contacts(supplier_name):
	"""Fetch contact details for a selected Supplier ignoring user permissions."""
	if not supplier_name:
		return []

	try:
		contacts = frappe.db.sql(
			"""
			SELECT 
				c.name, c.first_name, c.last_name, c.email_id, c.mobile_no, c.phone, c.designation
			FROM 
				`tabContact` c
			INNER JOIN 
				`tabDynamic Link` dl ON dl.parent = c.name
			WHERE 
				dl.link_doctype = 'Supplier' AND dl.link_name = %s
			""",
			(supplier_name,),
			as_dict=True
		)
		return contacts
	except Exception:
		return []


@frappe.whitelist()
def add_escalation_note(escalation_name, note_text):
	"""Add a note to an existing Vendor Escalation document."""
	if not frappe.db.exists("Vendor Escalation", escalation_name):
		frappe.throw("Vendor Escalation not found")

	doc = frappe.get_doc("Vendor Escalation", escalation_name)
	doc.append("notes", {
		"note": note_text.strip(),
		"added_by": frappe.session.user,
		"added_on": frappe.utils.now()
	})
	doc.save(ignore_permissions=True)
	frappe.db.commit()

	# Return updated notes list
	notes = frappe.get_all(
		"CRM Note",
		filters={"parent": escalation_name, "parenttype": "Vendor Escalation"},
		fields=["note", "added_by", "added_on", "name", "idx"],
		order_by="added_on desc"
	)
	return notes


@frappe.whitelist()
def update_escalation_note(escalation_name, idx, note_text):
	"""Edit an escalation note by idx"""
	if not frappe.db.exists("Vendor Escalation", escalation_name):
		frappe.throw("Vendor Escalation not found")

	doc = frappe.get_doc("Vendor Escalation", escalation_name)
	found = False

	for n in doc.notes:
		if n.idx == int(idx):
			n.note = note_text
			found = True
			break

	if not found:
		frappe.throw("Note not found")

	doc.save(ignore_permissions=True)
	frappe.db.commit()

	# Return updated notes list
	notes = frappe.get_all(
		"CRM Note",
		filters={"parent": escalation_name, "parenttype": "Vendor Escalation"},
		fields=["note", "added_by", "added_on", "name", "idx"],
		order_by="added_on desc"
	)
	return notes


@frappe.whitelist()
def delete_escalation_note(escalation_name, idx):
	"""Delete an escalation note by idx"""
	if not frappe.db.exists("Vendor Escalation", escalation_name):
		frappe.throw("Vendor Escalation not found")

	doc = frappe.get_doc("Vendor Escalation", escalation_name)
	doc.notes = [n for n in doc.notes if n.idx != int(idx)]

	doc.save(ignore_permissions=True)
	frappe.db.commit()

	# Return updated notes list
	notes = frappe.get_all(
		"CRM Note",
		filters={"parent": escalation_name, "parenttype": "Vendor Escalation"},
		fields=["note", "added_by", "added_on", "name", "idx"],
		order_by="added_on desc"
	)
	return notes

