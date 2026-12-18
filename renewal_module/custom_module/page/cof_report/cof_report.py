# renewal_module/custom_module/page/cof_report/cof_report.py
# COF Item-wise Profit: one row per COF item line, with profit, vendor and sales person.
import frappe
from frappe.utils import getdate, nowdate, flt, cint

# shared with the COF Summary page (fields, filters, period ranges)
from renewal_module.custom_module.page.cof_summary.cof_summary import (
    DT, ORC_SIGN, _fields, _where, _list, _period_range,
)

PAGE_LEN = 50
GROUPS = ("None", "Sales person", "Customer", "Brand", "Supplier", "Status", "Month")


# ---------------------------------------------------------------- extra fields for this report
def _link_field(doctype, target):
    for df in frappe.get_meta(doctype).fields:
        if df.fieldtype == "Link" and df.options == target:
            return df.fieldname
    return None


def _xfields():
    f = _fields()
    m = frappe.get_meta(DT)
    f.customer_name = "customer_name" if m.has_field("customer_name") else None
    f.quotation = _link_field(DT, "Quotation")
    f.opportunity = _link_field(DT, "Opportunity")
    if f.item_dt:
        cm = frappe.get_meta(f.item_dt)
        pick = lambda names: next((n for n in names if cm.has_field(n)), None)
        f.item.update(
            item_code=pick(["item_code"]), item_name=pick(["item_name", "description"]),
            rate=pick(["rate", "base_rate", "net_rate"]),
            supplier=_link_field(f.item_dt, "Supplier"),
            sq=_link_field(f.item_dt, "Supplier Quotation"),
            quotation=_link_field(f.item_dt, "Quotation"),
        )
    return f


@frappe.whitelist()
def get_field_map():
    """Debug helper: which fields this report found."""
    return _xfields()


def _exprs(f):
    """SQL pieces for each column (ci = item row, c = COF)."""
    i = f.item
    sell = f"ifnull(ci.`{i.sell}`, 0)"
    if i.buy:
        buy = f"ifnull(ci.`{i.buy}`, 0)"
    elif i.buy_rate and i.qty:
        buy = f"ifnull(ci.`{i.buy_rate}`, 0) * ifnull(ci.`{i.qty}`, 0)"
    else:
        buy = "0"
    orc = f"ifnull(ci.`{i.orc}`, 0)" if i.orc else "0"
    qty = f"ci.`{i.qty}`" if i.qty else "1"
    gp = f"({sell} - {buy})"
    np = f"({gp} + ({ORC_SIGN}) * {orc})"
    # Sales Person field if filled, else everyone in the Sales Team table, else the creator
    team = f"(select nullif(group_concat(st.sales_person order by st.idx separator ', '), '') from `tabSales Team` st where st.parent = c.name and st.parenttype = '{DT}')"
    parts = ([f"nullif(c.`{f.sales_person}`, '')"] if f.sales_person else []) + ([team] if f.sales_team else [])
    sp = "c.owner" if not parts else parts[0] if len(parts) == 1 else f"coalesce({', '.join(parts)})"
    cust_name = f"c.`{f.customer_name}`" if f.customer_name else (f"(select customer_name from tabCustomer where name = c.`{f.customer}`)" if f.customer else "''")
    from renewal_module.custom_module.page.cof_summary.cof_summary import _sp_expr
    return frappe._dict(
        sp_one=_sp_expr(f),
        sell=sell, buy=buy, orc=orc, qty=qty, gp=gp, np=np, sp=sp,
        margin=f"(case when {sell} = 0 then null else {np} / {sell} * 100 end)",
        rate=f"ci.`{i.rate}`" if i.rate else f"({sell} / nullif({qty}, 0))",
        brate=f"ci.`{i.buy_rate}`" if i.buy_rate else f"({buy} / nullif({qty}, 0))",
        customer=f"c.`{f.customer}`" if f.customer else "''", cust_name=cust_name,
        status=f"ifnull(c.`{f.status}`, '')" if f.status else "''",
        date=f"date(c.`{f.date}`)",
        brand=f"ci.`{i.brand}`" if i.brand else "''",
        supplier=f"ci.`{i.supplier}`" if i.supplier else "''",
        sq=f"ci.`{i.sq}`" if i.sq else "''",
        quotation=f"c.`{f.quotation}`" if f.quotation else (f"ci.`{i.quotation}`" if i.quotation else "''"),
        opportunity=f"c.`{f.opportunity}`" if f.opportunity else "''",  # replaced below when only the quotation has it
        item_code=f"ci.`{i.item_code}`" if i.item_code else "''",
        item_name=f"ci.`{i.item_name}`" if i.item_name else "''",
    )


def _opp_from_quotation(e):
    """No Opportunity link on the COF: take it from the linked Quotation (Quotation.opportunity)."""
    if e.opportunity == "''" and e.quotation != "''":
        # 1) Quotation.opportunity  2) else Quotation Item made from an Opportunity (prevdoc_docname)
        head = f"(select nullif(qq.opportunity, '') from `tabQuotation` qq where qq.name = {e.quotation})" \
            if frappe.get_meta("Quotation").has_field("opportunity") else "null"
        item = f"""(select qi.prevdoc_docname from `tabQuotation Item` qi where qi.parent = {e.quotation}
            and qi.prevdoc_doctype = 'Opportunity' and ifnull(qi.prevdoc_docname, '') != '' limit 1)"""
        e.opportunity = f"coalesce({head}, {item})"
    return e


def _group_key(e, by):
    return {
        "Sales person": e.sp_one, "Customer": f"coalesce(nullif({e.cust_name}, ''), {e.customer})", "Brand": e.brand,
        "Supplier": e.supplier, "Status": e.status, "Month": f"date_format({e.date}, '%%Y-%%m')",
    }.get(by)


SORTS = {"cust": "cust_name", "item": "item_name", "qty": "qty", "rate": "rate", "val": "sell", "brate": "brate",
         "buy": "buy", "orc": "orc", "gp": "gp", "np": "np", "mg": "margin", "vendor": "supplier", "sp": "sales_person",
         "date": "dt"}


# ---------------------------------------------------------------- main
@frappe.whitelist()
def get_rows(period="This year", from_date=None, to_date=None, sales_person=None, brand=None, customer=None,
             status=None, q=None, group_by="None", sort="dt", sort_dir="desc", page=1, all_rows=0, grp=None,
             cof=None, snapshot=None):
    f = _xfields()
    if not f.item_dt or not f.item.sell:
        frappe.throw("Could not find the COF items table or its amount field. Check get_field_map.")
    frm, to = _period_range(period, getdate(nowdate()), from_date, to_date)
    fa = {"sales_person": _list(sales_person), "brand": _list(brand), "customer": _list(customer)}
    where, vals = _where(f, frm, to, fa)
    e = _opp_from_quotation(_exprs(f))

    extra = []
    st = _list(status)
    if st and f.status:
        if "Draft" in st:  # summary counts an empty state as Draft
            st = st + [""]
        extra.append(f"{e.status} in %(st)s")
        vals["st"] = tuple(st)
    cofs = _list(cof)  # specific COFs
    if cofs:
        extra.append("c.name in %(cofs)s")
        vals["cofs"] = tuple(cofs)
    if snapshot:  # "pending_so" / "draft": same rule as the COF Summary tiles
        from renewal_module.custom_module.page.cof_summary.cof_summary import snapshot_cond
        cond, cvals = snapshot_cond(f, snapshot)
        if cond:
            extra.append(f"({cond})")
            vals.update(cvals)
    if (q or "").strip():
        extra.append(f"(c.name like %(q)s or {e.customer} like %(q)s or {e.cust_name} like %(q)s or {e.item_code} like %(q)s or {e.item_name} like %(q)s)")
        vals["q"] = f"%{q.strip()}%"
    if fa["brand"] and f.item.brand:  # brand filter on the line itself, not only "COF has this brand"
        extra.append(f"{e.brand} in %(brand)s")
    where = " and ".join([where] + extra)
    vals["pdt"] = DT
    # left join: COFs without item lines (often drafts) still show, so COF counts match the COF Summary
    base = f"from `tab{DT}` c left join `tab{f.item_dt}` ci on ci.parent = c.name and ci.parenttype = %(pdt)s where {where}"

    tot = frappe.db.sql(f"""select count(*) n, count(distinct c.name) cofs, sum({e.sell}) sell, sum({e.buy}) buy,
        sum({e.orc}) orc, sum({e.gp}) gp, sum({e.np}) np, sum({e.qty}) qty,
        sum(case when {e.buy} = 0 then 1 else 0 end) nobuy, sum(case when {e.orc} != 0 then 1 else 0 end) orc_n {base}""", vals, as_dict=True)[0]
    totals = {k: flt(tot[k]) for k in ("n", "cofs", "sell", "buy", "orc", "gp", "np", "qty", "nobuy", "orc_n")}
    totals["margin"] = totals["np"] / totals["sell"] * 100 if totals["sell"] else None

    gkey = _group_key(e, group_by) if group_by in GROUPS else None
    pg = max(cint(page), 1)
    order = SORTS.get(sort, "dt") + (" asc" if sort_dir == "asc" else " desc")
    rows, groups, groups_total = [], [], 0

    if gkey and grp is None and not cint(all_rows):
        # grouped view: one summary row per group (paged); lines load when a group is opened
        gsort = {"val": "sell", "buy": "buy", "orc": "orc", "gp": "gp", "np": "np", "mg": "margin"}.get(sort)
        gorder = f"{gsort} {'asc' if sort_dir == 'asc' else 'desc'}" if gsort else ("grp asc" if sort in ("cust", "sp", "vendor", "item") else "sell desc")
        groups_total = cint(frappe.db.sql(f"select count(distinct {gkey}) {base}", vals)[0][0])
        if frappe.db.sql(f"select 1 {base} and ifnull({gkey}, '') = '' limit 1", vals):
            groups_total += 1  # count(distinct) skips the empty group
        groups = frappe.db.sql(f"""select ifnull({gkey}, '') grp, count(*) n, count(distinct c.name) cofs, sum({e.sell}) sell,
            sum({e.buy}) buy, sum({e.orc}) orc, sum({e.gp}) gp, sum({e.np}) np, sum({e.qty}) qty,
            (case when sum({e.sell}) = 0 then null else sum({e.np}) / sum({e.sell}) * 100 end) margin
            {base} group by grp order by {gorder} limit {PAGE_LEN} offset {(pg - 1) * PAGE_LEN}""", vals, as_dict=True)
    else:
        if gkey and grp is not None:  # lines of one opened group
            if grp in ("", "__none__"):
                base += f" and ifnull({gkey}, '') = ''"
            else:
                base += f" and {gkey} = %(grpv)s"
                vals["grpv"] = grp
            n = cint(frappe.db.sql(f"select count(*) {base}", vals)[0][0])
            totals = dict(totals, n=n)
        elif gkey:  # export: keep groups together
            order = f"grp asc, {order}"
        limit = "limit 20000" if cint(all_rows) else f"limit {PAGE_LEN} offset {(pg - 1) * PAGE_LEN}"
        rows = frappe.db.sql(f"""select c.name cof, {e.date} dt, {e.customer} customer, {e.cust_name} cust_name,
                {e.quotation} quotation, {e.opportunity} opportunity, {e.status} status,
                {e.item_code} item_code, {e.item_name} item_name, {e.qty} qty, {e.rate} rate, {e.sell} sell,
                {e.brate} brate, {e.buy} buy, {e.orc} orc, {e.gp} gp, {e.np} np, {e.margin} margin,
                {e.brand} brand, {e.supplier} supplier, {e.sq} sq, {e.sp} sales_person,
                {gkey or "''"} grp
            {base} order by {order} {limit}""", vals, as_dict=True)

    return {
        "rows": rows, "totals": totals, "groups": groups, "groups_total": groups_total, "page": pg, "page_len": PAGE_LEN,
        "period": {"from": str(frm), "to": str(to)},
        "has": {"supplier": bool(f.item.supplier), "sq": bool(f.item.sq), "quotation": bool(f.quotation or f.item.quotation),
                "opportunity": e.opportunity != "''", "status": bool(f.status)},
    }


@frappe.whitelist()
def get_labels(values=None):
    """Display names for filter chips: {"customer": [ids], "sales_person": [ids]} -> {"customer:ID": "Name"}."""
    values = frappe.parse_json(values) if isinstance(values, str) else (values or {})
    src = {"customer": ("Customer", "customer_name"), "sales_person": ("Sales Person", "sales_person_name")}
    out = {}
    for kind, ids in (values or {}).items():
        if kind not in src or not ids:
            continue
        dt, field = src[kind]
        for r in frappe.get_all(dt, filters={"name": ["in", list(ids)[:200]]}, fields=["name", field]):
            out[f"{kind}:{r.name}"] = r.get(field) or r.name
    return out


@frappe.whitelist()
def get_statuses():
    f = _fields()
    if not f.status:
        return []
    return frappe.db.sql_list(f"select distinct `{f.status}` from `tab{DT}` where ifnull(`{f.status}`, '') != '' order by 1")