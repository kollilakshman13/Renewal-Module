// sales_partner_utils.js
window.renewal_module = window.renewal_module || {};
window.renewal_module.sales_partner_utils = window.renewal_module.sales_partner_utils || {};

window.renewal_module.sales_partner_utils.openAddBankDetailDialog = function (salesPartnerName, callback) {
	if (!salesPartnerName) {
		frappe.msgprint(__("Please select a Sales Partner first."));
		return;
	}

	const d = new frappe.ui.Dialog({
		title: __("Add Bank Details for {0}", [salesPartnerName]),
		fields: [
			{
				fieldtype: "Link",
				fieldname: "person",
				label: __("Contact Person"),
				options: "Contact",
				reqd: 1,
				get_query: () => {
					return {
						filters: [
							["Dynamic Link", "link_doctype", "=", "Sales Partner"],
							["Dynamic Link", "link_name", "=", salesPartnerName]
						]
					};
				}
			},
			{ fieldtype: "Data", fieldname: "account_name", label: __("Account Name"), reqd: 1 },
			{ fieldtype: "Data", fieldname: "bank_name", label: __("Bank Name"), reqd: 1 },
			{ fieldtype: "Data", fieldname: "ac_number", label: __("A/C Number"), reqd: 1 },
			{ fieldtype: "Data", fieldname: "branch", label: __("Branch"), reqd: 1 },
			{ fieldtype: "Data", fieldname: "ifsc_code", label: __("IFSC Code"), reqd: 1 },
			{ fieldtype: "Data", fieldname: "pan_number", label: __("PAN Number") },
			{ fieldtype: "Attach", fieldname: "pan_card", label: __("PAN Card") }
		],
		primary_action_label: __("Add Bank Detail"),
		primary_action: function (values) {
			d.hide();
			frappe.call({
				method: "frappe.client.get",
				args: { doctype: "Sales Partner", name: salesPartnerName },
				callback: function (r) {
					if (!r.message) {
						frappe.msgprint(__("Could not load Sales Partner."));
						return;
					}
					const doc = r.message;
					doc.bank_details = doc.bank_details || [];
					doc.bank_details.push(values);

					frappe.call({
						method: "frappe.client.save",
						args: { doc: doc },
						callback: function (sr) {
							if (sr.message) {
								frappe.show_alert({ message: __("Bank details added successfully"), indicator: "green" });
								const added = values;
								added._label = values.account_name ? `${values.person} (${values.account_name})` : values.person;
								if (typeof callback === "function") {
									callback(added);
								}
							}
						},
						error: function () {
							frappe.msgprint(__("Failed to save bank details."));
						}
					});
				}
			});
		}
	});

	d.show();
};
