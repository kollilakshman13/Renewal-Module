import frappe

@frappe.whitelist()
def get_supplier_contacts(supplier):
	"""
	Fetch all contacts linked to the given supplier (by name or supplier_name),
	ignoring owner/user permissions so that all users (including sales persons)
	can see all supplier contacts.
	"""
	if not supplier:
		return []

	supplier = str(supplier).strip()
	if not supplier:
		return []

	# 1. Resolve canonical supplier docname & supplier_name
	sup_names = frappe.get_all(
		"Supplier",
		filters={"name": supplier},
		fields=["name", "supplier_name"],
		limit=1,
		ignore_permissions=True,
	)
	if not sup_names:
		sup_names = frappe.get_all(
			"Supplier",
			filters={"supplier_name": supplier},
			fields=["name", "supplier_name"],
			limit=1,
			ignore_permissions=True,
		)
	if not sup_names:
		sup_names = frappe.get_all(
			"Supplier",
			filters=[["Supplier", "supplier_name", "like", f"%{supplier}%"]],
			fields=["name", "supplier_name"],
			limit=1,
			ignore_permissions=True,
		)

	link_names = [supplier]
	sup_name = supplier
	canonical_name = supplier

	if sup_names:
		canonical_name = sup_names[0].name
		sup_name = sup_names[0].supplier_name or canonical_name
		if canonical_name not in link_names:
			link_names.append(canonical_name)
		if sup_name and sup_name not in link_names:
			link_names.append(sup_name)

	# 2. Query contacts linked to this supplier with ignore_permissions=True
	contacts = frappe.get_all(
		"Contact",
		fields=["name", "first_name", "last_name", "email_id", "mobile_no", "designation", "company_name"],
		filters=[
			["Dynamic Link", "link_doctype", "=", "Supplier"],
			["Dynamic Link", "link_name", "in", link_names],
		],
		limit_page_length=100,
		ignore_permissions=True,
	)

	# Direct SQL fallback to guarantee all linked contacts are found
	if not contacts:
		contacts = frappe.db.sql(
			"""
			select distinct
				c.name, c.first_name, c.last_name, c.email_id, c.mobile_no, c.designation, c.company_name
			from `tabContact` c
			inner join `tabDynamic Link` dl on dl.parent = c.name
			where dl.link_doctype = 'Supplier' and dl.link_name in %s
			order by c.creation desc
			""",
			(tuple(link_names),),
			as_dict=True,
		)

	res = []
	seen = set()
	for c in (contacts or []):
		c_name = c.get("name") if isinstance(c, dict) else c.name
		if not c_name or c_name in seen:
			continue
		seen.add(c_name)
		first_name = c.get("first_name") if isinstance(c, dict) else c.first_name
		last_name = c.get("last_name") if isinstance(c, dict) else c.last_name
		full_name = " ".join([p for p in [first_name, last_name] if p]).strip() or c_name
		email_id = c.get("email_id") if isinstance(c, dict) else c.email_id
		mobile_no = c.get("mobile_no") if isinstance(c, dict) else c.mobile_no
		designation = c.get("designation") if isinstance(c, dict) else c.designation
		company_name = c.get("company_name") if isinstance(c, dict) else c.company_name

		res.append({
			"docname": c_name,
			"name": full_name,
			"email": email_id or "",
			"phone": mobile_no or "",
			"role": designation or "",
			"company": company_name or sup_name,
		})

	return res


@frappe.whitelist()
def add_supplier_contact(first_name, last_name=None, email=None, phone=None, role=None, supplier=None):
	"""
	Create a new Contact doc linked to the Supplier, ignoring restrictive docperms.
	"""
	if not first_name:
		frappe.throw("First Name is required")

	# Resolve canonical supplier docname
	target_supplier = None
	if supplier:
		sup_names = frappe.get_all(
			"Supplier",
			filters={"name": supplier},
			fields=["name"],
			limit=1,
			ignore_permissions=True,
		)
		if not sup_names:
			sup_names = frappe.get_all(
				"Supplier",
				filters={"supplier_name": supplier},
				fields=["name"],
				limit=1,
				ignore_permissions=True,
			)
		if sup_names:
			target_supplier = sup_names[0].name
		else:
			target_supplier = supplier

	contact = frappe.new_doc("Contact")
	contact.first_name = first_name.strip()
	if last_name:
		contact.last_name = last_name.strip()
	if role:
		contact.designation = role.strip()
	if email:
		contact.append("email_ids", {"email_id": email.strip(), "is_primary": 1})
	if phone:
		contact.append("phone_nos", {"phone": phone.strip(), "is_primary_mobile_no": 1})
	if target_supplier:
		contact.append("links", {"link_doctype": "Supplier", "link_name": target_supplier})

	contact.flags.ignore_permissions = True
	contact.insert(ignore_permissions=True)

	full_name = " ".join([p for p in [contact.first_name, contact.last_name] if p]).strip() or contact.name
	return {
		"docname": contact.name,
		"name": full_name,
		"email": email or "",
		"phone": phone or "",
		"role": role or "",
		"company": supplier or "",
	}


@frappe.whitelist()
def update_crm_note(name, note):
	if not name:
		frappe.throw("Note name is required")
	row = frappe.db.get_value("CRM Note", name, ["name", "parent", "parenttype"], as_dict=True)
	if not row:
		frappe.throw("Note not found", frappe.DoesNotExistError)
	if row.parenttype and not frappe.has_permission(row.parenttype, "read"):
		frappe.throw("Not permitted", frappe.PermissionError)

	frappe.db.set_value("CRM Note", name, "note", note)
	return {"name": name, "note": note}

