# Copyright (c) 2026, 64 Network Security Pvt. Ltd. and contributors
# For license information, please see license.txt

from collections import defaultdict
from datetime import timedelta

import frappe
from frappe.utils import flt, formatdate, getdate, nowdate

from renewal_module.custom_module.page.approval_request_v3.approval_request_v3 import (
	_get_scope_users,
	fetch_all_approval_records,
	filter_records,
	get_customer_info,
	get_user_approval_context,
)
from renewal_module.custom_module.page.cof_list_v3.cof_list_v3 import get_user_cof_permission
from renewal_module.custom_module.page.opportunity_dashboard.opportunity_dashboard import (
	_fmt_inr,
	_get_all_period_labels,
	_get_period_info,
)
from renewal_module.custom_module.page.orc_dashboard.orc_dashboard import (
	_bucket_key,
	_bucket_label,
	_buckets,
	_grans_for,
	_ranked,
)
from renewal_module.custom_module.page.orc_list_v3.orc_list_v3 import get_user_orc_permission

DEFAULT_PERIOD = "This Month"
ALL_TIME = "All time"
TYPE_LABEL = {"PT": "Payment terms", "ORC": "ORC", "COF": "Customer Order Form"}
STATUSES = ["Pending", "Approved", "Rejected"]
GRAN_LABEL = {"d": "Daily", "w": "Weekly", "m": "Monthly", "q": "Quarterly"}
HIGH_VALUE_RANGE = "> 10L"  # an amount range of the Approval Request list, so the click can open it


def _agg(rows):
	return {"count": len(rows), "amount": _fmt_inr(sum(flt(r["amount"]) for r in rows))}


def _period(period, from_date, to_date, records):
	"""(period, start, end, labels). "All time" runs from the first request this user can see to today."""
	today = getdate(nowdate())
	dates = [getdate(r["created_at"]) for r in records if r.get("created_at")]
	first = min(dates, default=today)
	labels = {ALL_TIME: f"{formatdate(first)} - {formatdate(today)}", **_get_all_period_labels()}
	if period not in labels or period == ALL_TIME:
		return ALL_TIME, first, max(dates + [today]), labels
	info = _get_period_info(period, from_date=from_date, to_date=to_date)
	return period, info["start_date"], info["end_date"], labels


def _series(rows, start, end):
	days = (end - start).days + 1
	grans = _grans_for(days)
	series = {}
	for g in grans:
		agg = {k: [0.0, 0] for k in _buckets(start, end, g)}
		for r in rows:
			bucket = agg[_bucket_key(getdate(r["created_at"]), g)]
			bucket[0] += flt(r["amount"])
			bucket[1] += 1
		keys = list(agg)
		series[g] = []
		for i, k in enumerate(keys):
			# Each bar's own dates (inside the period), so a click can open just those requests
			bar_end = keys[i + 1] - timedelta(days=1) if i + 1 < len(keys) else end
			series[g].append({
				"label": _bucket_label(k, g, days > 400),
				"value": flt(agg[k][0], 2),
				"value_fmt": _fmt_inr(agg[k][0]),
				"count": agg[k][1],
				"from": str(max(k, start)),
				"to": str(min(bar_end, end)),
			})
	return [{"key": g, "label": GRAN_LABEL[g]} for g in grans], series


def _by(rows, field, limit=10):
	acc = defaultdict(lambda: [0.0, 0])
	for r in rows:
		acc[r.get(field) or "(not set)"][0] += flt(r["amount"])
		acc[r.get(field) or "(not set)"][1] += 1
	return _ranked(acc, limit)


def _allowed_types(ctx):
	"""Request types this user can really see. A role may open the document type while the COF / ORC
	list rules still block every record ("1=0")."""
	rules = {"COF": get_user_cof_permission, "ORC": get_user_orc_permission}
	return [
		t for t in ctx["accessible_types"]
		if ctx["is_sys_mgr"] or t not in rules or rules[t](ctx["user"]) != "1=0"
	]


def _apply_scope(records, scope, ctx):
	"""(records, scope, scopes the user can pick). `records` already holds only what the user may see;
	a scope narrows that to requests raised by the user, or by the user and the people below them."""
	user = ctx["user"]
	team = set(_get_scope_users(user))
	scopes = [{"key": "my", "label": "My requests"}]
	if len(team) > 1:
		scopes.append({"key": "team", "label": "My team"})
	scopes.append({"key": "all", "label": "Organization" if ctx["is_sys_mgr"] else "All I can see"})
	if scope not in [s["key"] for s in scopes]:
		scope = "all"
	if scope != "all":
		people = {user} if scope == "my" else team
		records = [r for r in records if r.get("raised_by_email") in people]
	return records, scope, scopes


@frappe.whitelist()
def get_dashboard_data(period=DEFAULT_PERIOD, category="All", customers=None, raisers=None, status="All", from_date=None, to_date=None, scope="all"):
	"""Everything on the dashboard, from the approval requests this user has permission to see."""
	ctx = get_user_approval_context()
	types = _allowed_types(ctx)
	if not types:
		return {"status": "no_access"}

	records, scope, scopes = _apply_scope(fetch_all_approval_records(), scope, ctx)
	period, start, end, labels = _period(period, from_date, to_date, records)
	matching = filter_records(records, category=category, customer=customers, raised_by=raisers)
	rows = filter_records(matching, status=status, from_date=start, to_date=end)

	split = {s: [r for r in rows if r["status"] == s] for s in STATUSES}
	# Withdrawn and superseded payment terms requests
	split.update({s: [r for r in rows if r["status"] == s] for s in sorted({r["status"] for r in rows} - set(STATUSES))})
	approved, rejected = len(split["Approved"]), len(split["Rejected"])
	margins = [flt(r["margin"]) for r in rows if r.get("margin") is not None]
	urgent = filter_records(split["Pending"], urgent=1)
	customers = sorted({r["customer"] for r in records if r.get("customer")}, key=str.lower)
	grans, series = _series(rows, start, end)

	# As of today: what is waiting now, whatever the period
	pending = filter_records(matching, status="Pending")
	waiting_long = filter_records(pending, urgent=1)
	oldest = sorted(pending, key=lambda r: r["created_at"])

	return {
		"status": "success",
		"scope": scope,
		"scopes": scopes,
		# who the Approval Request list must be limited to, to show the same requests
		"scope_raisers": [] if scope == "all" else (
			sorted({r["raised_by"] for r in records}) or [frappe.utils.get_fullname(ctx["user"])]
		),
		"period": period,
		"period_start": str(start),
		"period_end": str(end),
		"period_labels": labels,
		"options": {
			"types": [{"value": t, "label": TYPE_LABEL[t]} for t in types],
			"customers": customers,
			"customer_info": get_customer_info(customers),
			"raisers": sorted({r["raised_by"] for r in records if r.get("raised_by")}, key=str.lower),
			"statuses": STATUSES + sorted({r["status"] for r in records} - set(STATUSES)),
		},
		"kpis": {
			"total": _agg(rows),
			"customers": len({r["customer"] for r in rows}),
			"avg": _fmt_inr(sum(flt(r["amount"]) for r in rows) / len(rows)) if rows else "–",
			"pending": _agg(split["Pending"]),
			"urgent": _agg(urgent),
			"approved": _agg(split["Approved"]),
			"rejected": _agg(split["Rejected"]),
			"approval_rate": f"{approved / (approved + rejected) * 100:.1f}%" if approved + rejected else "–",
			"decided": approved + rejected,
			"avg_margin": f"{sum(margins) / len(margins):.1f}%" if margins else "–",
			"with_margin": len(margins),
		},
		"actions": {
			"waiting_long": _agg(waiting_long),
			"new": _agg([r for r in pending if not r.get("is_urgent")]),
			"high_value": _agg(filter_records(pending, amount_range=HIGH_VALUE_RANGE)),
			"high_value_range": HIGH_VALUE_RANGE,
		},
		"types": [{**t, "label": TYPE_LABEL.get(t["name"], t["name"])} for t in _by(rows, "type")],
		"grans": grans,
		"series": series,
		"stat": [{"name": s, **_agg(r)} for s, r in split.items()],
		"customers": _by(rows, "customer"),
		"raisers": _by(rows, "raised_by"),
		"oldest": [
			{k: r[k] for k in ("id", "type", "customer", "raised_by", "waiting", "is_urgent")} | {"amount": _fmt_inr(r["amount"])}
			for r in oldest[:6]
		],
		"pending_total": len(pending),
	}
