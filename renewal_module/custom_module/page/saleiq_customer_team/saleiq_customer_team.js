frappe.pages['saleiq-customer-team'].on_page_load = function(wrapper) {
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Customer Team',
		single_column: true
	});
}