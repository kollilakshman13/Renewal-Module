import frappe
from frappe.desk.form.assign_to import add, remove

def run():
    doctype = "Issue"
    name = "ISS260014"
    user = "anil.p@64network.com"
    
    # 1. Print initial state
    print("Initial _assign:", frappe.db.get_value(doctype, name, "_assign"))
    
    # 2. Add assignment
    print("Adding assignment for user:", user)
    add({
        "doctype": doctype,
        "name": name,
        "assign_to": [user]
    })
    print("After add, _assign:", frappe.db.get_value(doctype, name, "_assign"))
    
    # 3. Remove assignment
    print("Removing assignment for user:", user)
    remove(doctype, name, user)
    print("After remove, _assign:", frappe.db.get_value(doctype, name, "_assign"))

