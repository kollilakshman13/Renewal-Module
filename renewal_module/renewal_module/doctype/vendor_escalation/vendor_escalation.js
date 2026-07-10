// Copyright (c) 2026, Aravind Mandala and contributors
// For license information, please see license.txt

frappe.ui.form.on("Vendor Escalation", {
	refresh(frm) {
		if (frm.fields_dict.internal_oem_notes) {
			const crm_notes = new erpnext.utils.CRMNotes({
				frm: frm,
				notes_wrapper: $(frm.fields_dict.internal_oem_notes.wrapper),
			});
			crm_notes.refresh();
		}
	}
});
