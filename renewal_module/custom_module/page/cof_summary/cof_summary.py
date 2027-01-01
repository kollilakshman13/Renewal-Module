# renewal_module/custom_module/page/cof_summary/cof_summary.py
import frappe
from frappe.utils import getdate, nowdate, add_months, add_days, add_years, flt, cint

DT = "Customer Order Form"
ORC_SIGN = -1  # margin = sell - buy - orc. Change to +1 if ORC is income for you (sell - buy + orc).
SKIP_STATUS = ("Duplicate", "Cancelled")
WAIT_STATE = "Waiting For Approval"   # workflow state names used by the KPI tiles
SO_PENDING_STATE = "Pending Sales Order"
DRAFT_STATES = ("", "Draft")           # draft = not submitted (docstatus 0) and in one of these states


# ---------------------------------------------------------------- dates
def _fy_start(d):
    """Indian financial year starts on 1 April."""
    return getdate(f"{d.year if d.month >= 4 else d.year - 1}-04-01")


def _period_range(period, today, from_date=None, to_date=None):
    """This / Last / Next + week / month / quarter / year (quarter and year follow the FY), or Custom."""
    if period == "Custom" and from_date and to_date:
        return getdate(from_date), getdate(to_date)
    if period == "FY to date":  # old name, still accepted
        return _fy_start(today), today
    if period == "All time":
        return getdate("2000-01-01"), getdate("2100-12-31")
    which, _, unit = (period or "This year").partition(" ")
    k = {"Last": -1, "Next": 1}.get(which, 0)
    if unit == "week":  # Monday to Sunday
        start = getdate(add_days(today, -today.weekday() + 7 * k))
        return start, getdate(add_days(start, 6))
    if unit == "month":
        start = getdate(add_months(today.replace(day=1), k))
        return start, getdate(add_days(add_months(start, 1), -1))
    fy = _fy_start(today)
    if unit == "quarter":
        months_in = (today.year - fy.year) * 12 + today.month - fy.month
        start = getdate(add_months(fy, (months_in // 3) * 3 + 3 * k))
        return start, getdate(add_days(add_months(start, 3), -1))
    start = getdate(add_years(fy, k))  # year = financial year
    return start, getdate(add_days(add_years(start, 1), -1))


def _compare_range(period, compare, frm, to):
    if compare == "Same period last year":
        return getdate(add_years(frm, -1)), getdate(add_years(to, -1))
    if compare == "Previous period":
        if period == "This month":
            p_from = getdate(add_months(frm, -1))
        elif period == "This quarter":
            p_from = getdate(add_months(frm, -3))
        elif period == "Custom":  # same length, right before
            p_from = getdate(add_days(frm, -((to - frm).days + 1)))
        else:  # FY to date -> same days of last FY
            p_from = getdate(add_years(frm, -1))
        return p_from, getdate(add_days(p_from, (to - frm).days))
    return None, None  # Target


# ---------------------------------------------------------------- fields (picked from your doctype)
def _pick(meta, names, default=None):
    for n in names:
        if meta.has_field(n):
            return n
    return default


def _fields():
    m = frappe.get_meta(DT)
    f = frappe._dict(
        date=_pick(m, ["transaction_date", "posting_date", "cof_date", "custom_cof_date", "order_date", "date"], "creation"),
        customer=_pick(m, ["customer", "party_name", "custom_customer", "customer_name"]),
        total=_pick(m, ["grand_total", "rounded_total", "total", "net_total", "custom_grand_total", "custom_total"]),
        status=_pick(m, ["workflow_state", "status"]),
        sales_person=None, sales_team=None, item_dt=None, item=frappe._dict(),
    )
    for df in m.fields:  # sales person: direct Link field, else Sales Team child table
        if df.fieldtype == "Link" and df.options == "Sales Person" and not f.sales_person:
            f.sales_person = df.fieldname
        if df.fieldtype == "Table" and df.options == "Sales Team" and not f.sales_team:
            f.sales_team = df.fieldname
    for df in m.fields:  # items table = first child table that has item_code
        if df.fieldtype == "Table" and df.options not in ("Sales Team",) and frappe.get_meta(df.options).has_field("item_code"):
            cm = frappe.get_meta(df.options)
            f.item_dt = df.options
            f.item = frappe._dict(
                sell=_pick(cm, ["amount", "base_amount", "net_amount"]),
                buy=_pick(cm, ["purchase_amount", "custom_purchase_amount", "buying_amount", "custom_buying_amount"]),
                buy_rate=_pick(cm, ["purchase_rate", "custom_purchase_rate", "buying_rate", "custom_buying_rate"]),
                qty=_pick(cm, ["qty", "quantity"]),
                orc=_pick(cm, ["orc_amount", "custom_orc_amount"]),
                brand=_pick(cm, ["brand", "custom_brand"]),
            )
            break
    return f


@frappe.whitelist()
def get_field_map():
    """Debug helper: shows which COF fields this page is using."""
    return _fields()


# ---------------------------------------------------------------- query helpers
def _list(v):
    """Filters come as a JSON list (multi-select) or a single value."""
    if not v:
        return []
    if isinstance(v, str) and v.strip().startswith("["):
        v = frappe.parse_json(v)
    return [x for x in (v if isinstance(v, (list, tuple)) else [v]) if x]


def _sp_expr(f):
    """Sales person of a COF: the Sales Person field if filled, else the first row of the Sales Team table, else the creator."""
    parts = []
    if f.sales_person:
        parts.append(f"nullif(c.`{f.sales_person}`, '')")
    if f.sales_team:
        parts.append(f"(select st.sales_person from `tabSales Team` st where st.parent = c.name "
                     f"and st.parenttype = '{DT}' order by st.idx limit 1)")
    if not parts:
        return "c.owner"
    return parts[0] if len(parts) == 1 else f"coalesce({', '.join(parts)})"


def _value_expr(f):
    """Value of one COF (alias c): sum of its item amounts (before tax), same number the COF Report shows.
    The header grand_total includes tax and stays 0 on new COFs, so it is only the fallback."""
    if f.item_dt and f.item.sell:
        return (f"(select ifnull(sum(vi.`{f.item.sell}`), 0) from `tab{f.item_dt}` vi "
                f"where vi.parent = c.name and vi.parenttype = '{DT}')")
    return f"ifnull(c.`{f.total}`, 0)" if f.total else "0"


# ---------------------------------------------------------------- access (team-wise sales persons)
def _cof_policy(user):
    """('all' | 'restricted', COF permission SQL on `tabCustomer Order Form`) — same rule as the COF list."""
    try:
        from renewal_module.custom_module.page.cof_list_v3.cof_list_v3 import _get_cof_role_policy, get_user_cof_permission
    except Exception:
        return "all", ""
    mode, _rows = _get_cof_role_policy(user)
    if mode in ("bypass", "role_all"):
        return "all", ""
    if mode == "block":
        # no COF role (e.g. Sales Master Manager): on these pages the team rule alone decides,
        # so a team lead still sees their own team's COFs; someone with no team sees nothing
        return "team_only", ""
    return "restricted", get_user_cof_permission(user) or ""


def _team_sales_persons(user):
    """The user's own Sales Person + everyone below it (Sales Person tree and Employee 'reports to')."""
    from renewal_module import access
    emp = access.employee_of(user)
    if not emp:
        return []
    names = set()
    for sp in frappe.get_all("Sales Person", filters={"employee": emp}, fields=["name", "lft", "rgt"]):
        names.update(frappe.get_all("Sales Person", filters={"lft": [">=", sp.lft], "rgt": ["<=", sp.rgt]}, pluck="name"))
    below_users = access._people_below(emp)
    if below_users:
        emps = frappe.get_all("Employee", filters={"user_id": ["in", below_users]}, pluck="name")
        if emps:
            names.update(frappe.get_all("Sales Person", filters={"employee": ["in", emps]}, pluck="name"))
    return sorted(names)


def user_access(user=None):
    """{'all': bool, 'sales_persons': [...] or None (= every one), 'cof_cond': sql} for this request's user."""
    user = user or frappe.session.user
    key = f"_cof_summary_access_{user}"
    if getattr(frappe.local, key, None) is not None:
        return getattr(frappe.local, key)
    mode, cond = _cof_policy(user)
    team = None if mode == "all" else _team_sales_persons(user)
    if mode == "team_only" and not team:
        cond = "1=0"  # no COF role and no sales team: nothing to show
    out = frappe._dict(user=user, all=mode == "all", cof_cond=cond, sales_persons=team)
    setattr(frappe.local, key, out)
    return out


@frappe.whitelist()
def get_access():
    """For the page: which sales persons this user may pick (None = all)."""
    a = user_access()
    return {"all": a.all, "sales_persons": a.sales_persons}


def _where(f, frm, to, flt_args):
    cond = [f"c.`{f.date}` between %(frm)s and %(to)s", "c.docstatus < 2"]
    vals = {"frm": frm, "to": to}
    acc = user_access()
    if not acc.all:
        # 1) the normal COF permission rule (own, reports-to, team, global, shared)
        if acc.cof_cond:
            cond.append(f"c.name in (select `tab{DT}`.name from `tab{DT}` where {acc.cof_cond})")
        # 2) and only their own team's sales persons; a COF with no sales person counts only if they created it
        allowed = acc.sales_persons or []
        asked = flt_args.get("sales_person") or []
        if asked:  # never let the URL / filter reach a sales person outside the team
            flt_args = dict(flt_args, sales_person=[s for s in asked if s in allowed] or ["__no_access__"])
        else:
            vals["acc_user"] = acc.user
            sp = _sp_expr(f)
            no_sp = f"(ifnull({sp}, '') = '' and c.owner = %(acc_user)s)"
            if allowed:
                vals["acc_sp"] = tuple(allowed)
                cond.append(f"({sp} in %(acc_sp)s or {no_sp})")
            else:
                cond.append(no_sp)
    if f.status:
        cond.append(f"ifnull(c.`{f.status}`, '') not in %(skip)s")
        vals["skip"] = SKIP_STATUS
    if flt_args.get("customer") and f.customer:
        cond.append(f"c.`{f.customer}` in %(customer)s")
        vals["customer"] = tuple(flt_args["customer"])
    if flt_args.get("sales_person"):
        # main sales person of the COF (Sales Person field, else first Sales Team row): the same rule
        # the "by sales person" table counts with, so the COF Report shows the same COFs
        vals["sp"] = tuple(flt_args["sales_person"])
        cond.append(f"{_sp_expr(f)} in %(sp)s")
    if flt_args.get("brand") and f.item_dt and f.item.brand:
        cond.append(f"exists (select 1 from `tab{f.item_dt}` bi where bi.parent = c.name and bi.`{f.item.brand}` in %(brand)s)")
        vals["brand"] = tuple(flt_args["brand"])
    return " and ".join(cond), vals


def _totals(f, frm, to, flt_args):
    """count, order value, rejected, sell/buy/orc from items."""
    if not frm:
        return None
    where, vals = _where(f, frm, to, flt_args)
    total_expr = f"sum({_value_expr(f)})"
    rej_expr = f"sum(case when c.`{f.status}` = 'Rejected' then 1 else 0 end)" if f.status else "0"
    wait_expr = f"sum(case when c.`{f.status}` = %(wait)s then 1 else 0 end)" if f.status else "0"
    head = frappe.db.sql(f"select count(*) n, {total_expr} v, {rej_expr} rej, {wait_expr} wt from `tab{DT}` c where {where}",
                         dict(vals, wait=WAIT_STATE), as_dict=True)[0]
    out = frappe._dict(cofs=cint(head.n), value=flt(head.v), rejected=cint(head.rej), waiting=cint(head.wt),
                       sell=0, buy=0, orc=0, margin=None, gp=None)
    i = f.item
    if f.item_dt and i.sell:
        if i.buy:
            buy = f"sum(ci.`{i.buy}`)"
        elif i.buy_rate and i.qty:
            buy = f"sum(ci.`{i.buy_rate}` * ci.`{i.qty}`)"
        else:
            buy = "0"
        orc = f"sum(ci.`{i.orc}`)" if i.orc else "0"
        r = frappe.db.sql(f"""select sum(ci.`{i.sell}`) s, {buy} b, {orc} o
            from `tab{DT}` c join `tab{f.item_dt}` ci on ci.parent = c.name and ci.parenttype = %(pdt)s
            where {where}""", dict(vals, pdt=DT), as_dict=True)[0]
        out.update(sell=flt(r.s), buy=flt(r.b), orc=flt(r.o))
        if out.sell and (i.buy or i.buy_rate):
            out.gp = out.sell - out.buy + ORC_SIGN * out.orc
            out.margin = out.gp / out.sell * 100
        out.value = out.sell  # same as the report's Selling amount
    return out


def _by_month(f, frm, to, flt_args):
    where, vals = _where(f, frm, to, flt_args)
    rows = frappe.db.sql(f"""select date_format(c.`{f.date}`, '%%Y-%%m') m, sum({_value_expr(f)}) v, count(*) n
        from `tab{DT}` c where {where} group by m""", vals, as_dict=True)
    out = {r.m: {"v": flt(r.v), "n": cint(r.n), "margin": None} for r in rows}
    i = f.item  # margin % per month from the items table
    if f.item_dt and i.sell and (i.buy or (i.buy_rate and i.qty)):
        buy = f"sum(ci.`{i.buy}`)" if i.buy else f"sum(ci.`{i.buy_rate}` * ci.`{i.qty}`)"
        orc = f"sum(ci.`{i.orc}`)" if i.orc else "0"
        for r in frappe.db.sql(f"""select date_format(c.`{f.date}`, '%%Y-%%m') m, sum(ci.`{i.sell}`) s, {buy} b, {orc} o
                from `tab{DT}` c join `tab{f.item_dt}` ci on ci.parent = c.name and ci.parenttype = %(pdt)s
                where {where} group by m""", dict(vals, pdt=DT), as_dict=True):
            if flt(r.s) and r.m in out:
                out[r.m]["margin"] = (flt(r.s) - flt(r.b) + ORC_SIGN * flt(r.o)) / flt(r.s) * 100
    return out


STAGE_ORDER = ["Draft", "Waiting For Approval", "Approved", "Pending Sales Order", "Pending Purchase Order",
               "Waiting For Payment", "Pending Inward Material", "Pending Customer Invoice", "Closed", "Rejected"]


def _stages(f, frm, to, flt_args):
    """COFs of the period, by current workflow state."""
    if not f.status:
        return []
    where, vals = _where(f, frm, to, flt_args)
    total_expr = f"sum({_value_expr(f)})"
    rows = frappe.db.sql(f"""select ifnull(c.`{f.status}`, '') st, count(*) n, {total_expr} v
        from `tab{DT}` c where {where} group by st""", vals, as_dict=True)
    order = {k: i for i, k in enumerate(STAGE_ORDER)}
    rows.sort(key=lambda r: order.get(r.st, 50))
    return [{"stage": r.st or "Draft", "n": cint(r.n), "v": flt(r.v)} for r in rows]


# ---------------------------------------------------------------- step 3: groups, targets
def _group_expr(f, by):
    """SQL expression that gives the group key for one COF row (alias c)."""
    if by == "Customer":
        return f"c.`{f.customer}`" if f.customer else None
    if by == "Sales person":
        return _sp_expr(f)
    return None


def _groups(f, frm, to, flt_args, by):
    """{key: {v, n, sell, buy, orc, margin}} for Customer / Sales person / Brand."""
    if not frm:
        return {}
    where, vals = _where(f, frm, to, flt_args)
    vals = dict(vals, pdt=DT)
    i = f.item
    out = {}
    if f.item_dt and i.sell:
        buy = f"sum(ci.`{i.buy}`)" if i.buy else (f"sum(ci.`{i.buy_rate}` * ci.`{i.qty}`)" if i.buy_rate and i.qty else "0")
        orc = f"sum(ci.`{i.orc}`)" if i.orc else "0"
        key = f"ci.`{i.brand}`" if by == "Brand" else _group_expr(f, by)
        if not key:
            return {}
        rows = frappe.db.sql(f"""select {key} k, count(distinct c.name) n, sum(ci.`{i.sell}`) s, {buy} b, {orc} o
            from `tab{DT}` c join `tab{f.item_dt}` ci on ci.parent = c.name and ci.parenttype = %(pdt)s
            where {where} group by k""", vals, as_dict=True)
        for r in rows:
            k = r.k or "Not set"
            m = (flt(r.s) - flt(r.b) + ORC_SIGN * flt(r.o)) / flt(r.s) * 100 if flt(r.s) and (i.buy or i.buy_rate) else None
            out[k] = {"v": flt(r.s), "n": cint(r.n), "buy": flt(r.b), "orc": flt(r.o), "margin": m}
    elif f.total and by != "Brand":
        key = _group_expr(f, by)
        if not key:
            return {}
        rows = frappe.db.sql(f"select {key} k, count(*) n, sum({_value_expr(f)}) v from `tab{DT}` c where {where} group by k", vals, as_dict=True)
        out = {(r.k or "Not set"): {"v": flt(r.v), "n": cint(r.n), "margin": None} for r in rows}
    # owner fallback -> show full names
    if by == "Sales person" and not f.sales_person and not f.sales_team:
        out = {(frappe.utils.get_fullname(k) if k != "Not set" else k): v for k, v in out.items()}
    return out


def _targets(frm, to):
    """Sales Person targets (Sales Person > Targets table) for the fiscal year, pro-rated to the period."""
    try:
        from erpnext.accounts.utils import get_fiscal_year
        fy_name = get_fiscal_year(to)[0]
    except Exception:
        return {}
    rows = frappe.db.sql("""select parent sp, sum(target_amount) t from `tabTarget Detail`
        where parenttype = 'Sales Person' and fiscal_year = %s group by parent""", fy_name, as_dict=True)
    frac = min(1.0, ((to - frm).days + 1) / 365.0)
    return {r.sp: flt(r.t) * frac for r in rows if flt(r.t)}


# ---------------------------------------------------------------- filter search (multi-selects)
@frappe.whitelist()
def search_options(kind, txt="", limit=20):
    """Options for the Sales person / Brand / Customer multi-selects. Customer needs 2+ letters (70k rows)."""
    txt, limit = (txt or "").strip(), min(cint(limit) or 20, 50)
    like = f"%{txt}%"
    if kind == "sales_person":
        # team leads are group nodes in the Sales Person tree, so groups are included too (only the root is skipped)
        rows = frappe.db.sql("""select name value, sales_person_name label from `tabSales Person`
            where ifnull(parent_sales_person, '') != '' and ifnull(enabled, 1) = 1
            and (name like %s or sales_person_name like %s)
            order by sales_person_name limit %s""", (like, like, 200), as_dict=True)
        allowed = user_access().sales_persons
        if allowed is not None:  # team-wise: only their own sales person and the people below
            rows = [r for r in rows if r.value in allowed]
    elif kind == "brand":
        rows = frappe.db.sql("""select name value, name label from `tabBrand` where name like %s
            order by name limit %s""", (like, limit), as_dict=True)
    elif kind == "customer":
        if len(txt) < 2:
            return []
        rows = frappe.db.sql("""select c.name value, c.customer_name label, c.territory,
                coalesce(nullif(u.full_name, ''), c.account_manager) account_manager
            from `tabCustomer` c left join `tabUser` u on u.name = c.account_manager
            where c.disabled = 0 and (c.name like %s or c.customer_name like %s)
            order by (c.customer_name like %s) desc, c.customer_name limit %s""", (like, like, f"{txt}%", limit), as_dict=True)
        return [{"value": r.value, "label": r.label or r.value, "account_manager": r.account_manager or "",
                 "territory": r.territory or ""} for r in rows]
    else:
        return []
    return [{"value": r.value, "label": r.label or r.value} for r in rows]


# ---------------------------------------------------------------- today's position (not tied to the period)
def _so_link():
    """Where Sales Order points back to the COF: a Link field on Sales Order, else on Sales Order Item."""
    for dt in ("Sales Order", "Sales Order Item"):
        for df in frappe.get_meta(dt).fields:
            if df.fieldtype == "Link" and df.options == DT:
                return dt, df.fieldname
    return None, None


def _snapshot(f, flt_args):
    """Sales order pending + draft COFs as of today; sales person / brand / customer filters still apply."""
    where, vals = _where(f, getdate("2000-01-01"), getdate("2100-12-31"), flt_args)
    total_expr = f"sum({_value_expr(f)})"
    age = f"datediff(curdate(), date(c.`{f.date}`))"
    def q(extra, v, names=False):
        r = frappe.db.sql(f"""select count(*) n, {total_expr} v, max({age}) oldest, sum(case when {age} > 7 then 1 else 0 end) old7
            from `tab{DT}` c where {where} and {extra}""", dict(vals, **v), as_dict=True)[0]
        out = {"n": cint(r.n), "v": flt(r.v), "oldest": cint(r.oldest), "old7": cint(r.old7)}
        if names and out["n"]:  # for the tile click (list filtered by these COFs)
            out["names"] = frappe.db.sql_list(f"select c.name from `tab{DT}` c where {where} and {extra} limit 500", dict(vals, **v))
        return out
    pending = q(*snapshot_cond(f, "pending_so")) if f.status else None
    draft = q(*snapshot_cond(f, "draft"))
    return {"pending_so": pending, "draft": draft, "status_field": f.status, "so_link": list(_so_link())}


def snapshot_cond(f, kind):
    """SQL condition (alias c) + values for the 'today' tiles. Shared with the COF Report (?snapshot=...)."""
    if kind == "pending_so" and f.status:
        so_dt, so_field = _so_link()
        # workflow state alone is not enough: some COFs still show "Pending Sales Order" after the SO is made,
        # so also require that no Sales Order (draft or submitted) links to the COF
        no_so = f" and not exists (select 1 from `tab{so_dt}` so where so.`{so_field}` = c.name and so.docstatus < 2)" if so_dt else ""
        return f"c.`{f.status}` = %(sop)s" + no_so, {"sop": SO_PENDING_STATE}
    if kind == "draft":
        if f.status:
            return f"c.docstatus = 0 and ifnull(c.`{f.status}`, '') in %(dst)s", {"dst": DRAFT_STATES}
        return "c.docstatus = 0", {}
    return None, {}


# ---------------------------------------------------------------- main
@frappe.whitelist()
def get_summary(period="This year", compare="Same period last year", from_date=None, to_date=None,
                sales_person=None, brand=None, customer=None, group_by="Sales person", table_limit=25):
    today = getdate(nowdate())
    frm, to = _period_range(period, today, from_date, to_date)
    c_from, c_to = _compare_range(period, compare, frm, to)
    fa = {"sales_person": _list(sales_person), "brand": _list(brand), "customer": _list(customer)}
    f = _fields()

    cur = _totals(f, frm, to, fa)
    cmp = _totals(f, c_from, c_to, fa) if c_from else None

    # month chart: this FY vs last FY, by month
    fy = _fy_start(today)
    this_fy = _by_month(f, fy, today, fa)
    last_fy = _by_month(f, getdate(add_years(fy, -1)), getdate(add_days(fy, -1)), fa)
    months = []
    for k in range(12):
        d = getdate(add_months(fy, k))
        ly = getdate(add_months(fy, k - 12))
        key, lkey = d.strftime("%Y-%m"), ly.strftime("%Y-%m")
        a, b = this_fy.get(key) or {}, last_fy.get(lkey) or {}
        months.append({"label": d.strftime("%b"), "year": d.year, "cur": a.get("v", 0), "prev": b.get("v", 0),
                       "cur_n": a.get("n", 0), "prev_n": b.get("n", 0), "cur_m": a.get("margin"), "prev_m": b.get("margin"),
                       "future": d > today})

    # comparison table (selected group), brand mix, movers, targets
    g_cur = _groups(f, frm, to, fa, group_by)
    g_cmp = _groups(f, c_from, c_to, fa, group_by) if c_from else {}
    tg = _targets(frm, to)
    allowed = user_access().sales_persons
    if allowed is not None:  # targets only for their own team
        tg = {k: v for k, v in tg.items() if k in allowed}
    table = []
    for k, v in g_cur.items():
        o = g_cmp.get(k) or {}
        table.append({"name": k, "v": v["v"], "n": v["n"], "margin": v.get("margin"),
                      "pv": o.get("v"), "pn": o.get("n"), "pmargin": o.get("margin"),
                      "target": tg.get(k) if group_by == "Sales person" else None})
    for k, o in g_cmp.items():  # had business before, nothing now
        if k not in g_cur:
            table.append({"name": k, "v": 0, "n": 0, "margin": None, "pv": o["v"], "pn": o["n"], "pmargin": o.get("margin"),
                          "target": tg.get(k) if group_by == "Sales person" else None})
    table.sort(key=lambda r: -r["v"])
    prev_rank = {r["name"]: i + 1 for i, r in enumerate(sorted(table, key=lambda r: -(r["pv"] or 0)))}
    for i, r in enumerate(table):
        r["rank"], r["prank"] = i + 1, prev_rank.get(r["name"]) if r["pv"] else None

    b_cur = _groups(f, frm, to, fa, "Brand")
    b_cmp = _groups(f, c_from, c_to, fa, "Brand") if c_from else {}
    sp_cur = table if group_by == "Sales person" else [{"name": k, "v": v["v"], "target": tg.get(k)} for k, v in _groups(f, frm, to, fa, "Sales person").items()]
    c_cur = g_cur if group_by == "Customer" else _groups(f, frm, to, fa, "Customer")
    c_cmp = g_cmp if group_by == "Customer" else (_groups(f, c_from, c_to, fa, "Customer") if c_from else {})
    movers = [{"name": k, "v": (c_cur.get(k) or {}).get("v", 0), "pv": (c_cmp.get(k) or {}).get("v", 0)} for k in set(c_cur) | set(c_cmp)]
    movers = sorted(movers, key=lambda r: -abs(r["v"] - r["pv"]))[:6] if c_from else []

    return {
        "table": table[:cint(table_limit) or 25], "table_total": len(table), "group_by": group_by,
        "brand_mix": {"cur": {k: v["v"] for k, v in b_cur.items()}, "cmp": {k: v["v"] for k, v in b_cmp.items()}},
        "targets": [{"name": r["name"], "v": r["v"], "target": r.get("target")} for r in sp_cur if r.get("target")],
        "movers": movers,
        "period": {"from": str(frm), "to": str(to)},
        "compare": {"from": str(c_from) if c_from else None, "to": str(c_to) if c_to else None},
        "cur": cur, "cmp": cmp, "months": months, "snapshot": _snapshot(f, fa), "stages": _stages(f, frm, to, fa),
        "fields": f,  # remove later; helps check the picked field names
    }