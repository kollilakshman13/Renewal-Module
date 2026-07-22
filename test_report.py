import frappe

frappe.init(site="renewal.test")
frappe.connect()

frappe.session.user = "Administrator" # or some other user

from renewal_module.custom_module.page.issue_report.issue_report import get_report_data

try:
    data = get_report_data()
    print("Role:", data.get('role_context', {}).get('role'))
    print("Agents:", len(data.get('agents', [])))
    print("Salespersons:", len(data.get('salespersons', [])))
except Exception as e:
    import traceback
    traceback.print_exc()
