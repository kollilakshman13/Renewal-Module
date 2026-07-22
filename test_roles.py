import frappe
frappe.init(site="renewal.test")
frappe.connect()

roles = frappe.db.get_all("Role", pluck="name")
print("All roles:", roles)
