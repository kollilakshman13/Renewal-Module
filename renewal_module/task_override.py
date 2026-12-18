"""Task controller override.

ERPNext's daily job (set_tasks_as_overdue -> Task.update_status) writes status "Overdue" on tasks
past their end date. On this site it never worked: Task.exp_end_date is a Datetime here and
ERPNext compares it with a date, so the job failed every day ("can't compare datetime.datetime
to datetime.date"). Writing "Overdue" would also wipe out the stage people set on the SaleIQ
Tasks page (Working / Pending Review), sending a task back to "Start working".

So the stage is left as people set it. Being late is worked out from exp_end_date wherever it is
shown (Tasks page list, tabs, KPIs and detail), not stored in the status.
"""

from erpnext.projects.doctype.task.task import Task


class CustomTask(Task):
    def update_status(self):
        return
