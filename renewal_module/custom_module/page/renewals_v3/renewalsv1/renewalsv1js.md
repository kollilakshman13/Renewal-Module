// ============================================================================
// Renewal List page (route: renewal-list) — List / Detail / New-Edit wizard
// Markup: renewal_list.html (frappe.templates["renewal_list"])
// Styles: renewal_list.css (scoped under .rl-wrap)
// Server: renewal_list.py (whitelisted methods)
// The template uses inline handlers that call window.rlPage (this page instance).
// ============================================================================
// Change this if your page methods live elsewhere (e.g. renewal_module.api).
const RN_API = "renewal_module.renewal_module.page.renewal_list.renewal_list";
// Custom pages the Connections menu opens (anything else opens the standard form).
const RN_ROUTES = {
"Opportunity": "opp-list",
};
const RN_BADGE = {
"Active": "rn-b-active",
"New Opp": "rn-b-newopp",
"Cofed": "rn-b-cofed",
"Renewed": "rn-b-renewed",
"Lost": "rn-b-lost",
};
const RN_ACT = {
Note: { c: "var(--rn-blue)", bg: "var(--rn-blue-bg)", ic: "note" },
Call: { c: "var(--rn-green)", bg: "var(--rn-green-bg)", ic: "phone" },
Appointment: { c: "var(--rn-purple)", bg: "var(--rn-purple-bg)", ic: "cal" },
Task: { c: "var(--rn-amber)", bg: "var(--rn-amber-bg)", ic: "task" },
};
const RN_CARDS = [
{ key: "due", label: "Due this month", sub: "Active, end date this month", ic: "cal", c: "var(--rn-accent-dark)", bg: "var(--rn-accent-light)" },
{ key: "overdue", label: "Overdue Today", sub: "End date passed, not closed", ic: "alert", c: "var(--rn-red)", bg: "var(--rn-red-bg)" },
{ key: "renewed", label: "Renewed this month", sub: "Marked renewed this month", ic: "trophy", c: "var(--rn-orange)", bg: "var(--rn-orange-bg)" },
{ key: "lost", label: "Lost this month", sub: "Lost to competitor", ic: "flag", c: "var(--rn-red)", bg: "var(--rn-red-bg)" },
];
// Multi-select toolbar dropdowns: key → label, server option key, filter key
const RN_MS = {
id: { label: "ID", key: "name", filter: "ids" },
customer: { label: "Customer", key: "customer_name", filter: "customers" },
owner: { label: "Owner", key: "renewal_owner", filter: "owners" },
};
const RN_SOURCES = ["Sales Invoice", "Lost Opportunity", "Manual"];
const RN_STEPS = [
["Customer & Source", "Who and where from"],
["Item & Term", "Product, qty, dates"],
["Contacts", "Customer contacts"],
["Review", "Check and save"],
];
frappe.pages['renewal-list'].on_page_load = function (wrapper) {
new RenewalListPage(wrapper);
};
frappe.pages['renewal-list'].on_page_show = function (wrapper) {
const pageWrapper = wrapper || $(".page")[0] || document.body;
$("body").attr("data-route", "renewal-list");
ensureRenewalListAssets();
bindRenewalListModalCloseHandlers();
const ensureSupportLayoutLoaded = (cb) => {
if (typeof DOMPurify === "undefined") {
frappe.require("https://cdn.jsdelivr.net/npm/dompurify@2.4.0/dist/purify.min.js");
}
if (typeof loadSupportLayout === "function") return cb();
frappe.require(["/assets/renewal_module/js/issue_themes/support_layout2.js"], () => {
setTimeout(cb, 10);
});
frappe.require(["/assets/renewal_module/css/issue_themes/support_theme2.css"]);
};
ensureSupportLayoutLoaded(() => {
loadSupportLayout(pageWrapper, () => {
if (!frappe.renewal_list_page || frappe.renewal_list_page.wrapper !== pageWrapper) {
frappe.renewal_list_page = new RenewalListPage(pageWrapper);
}
frappe.renewal_list_page.render();
});
});
};
function ensureRenewalListAssets() {
if (!document.querySelector('link[data-renewal-list-fonts="1"]')) {
const link = document.createElement("link");
link.rel = "stylesheet";
link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@600;700;800&family=DM+Sans:wght@400;500;600;700&display=swap";
link.setAttribute("data-renewal-list-fonts", "1");
document.head.appendChild(link);
}
}
let renewalListModalCloseHandlersBound = false;
/**
Global click and Escape handlers that close Bootstrap modals / Frappe msgprint
dialogs on this page. Bound once.
/
function bindRenewalListModalCloseHandlers() {
if (renewalListModalCloseHandlersBound) return;
renewalListModalCloseHandlersBound = true;
$(document)
.off("click.msgprintclose")
.on("click.msgprintclose", ".msgprint-dialog .btn-modal-close, .msgprint-dialog .modal-header .close, .msgprint-dialog .btn-close, .msgprint-dialog [data-dismiss='modal']", function (e) {
e.preventDefault();
e.stopPropagation();
if (frappe.msg_dialog && typeof frappe.msg_dialog.hide === "function") {
frappe.msg_dialog.hide();
return;
}
$(this).closest(".msgprint-dialog").remove();
$(".modal-backdrop").remove();
});
$(document)
.off("click.renewalListModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']")
.on("click.renewalListModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']", function (e) {
e.preventDefault();
e.stopPropagation();
const $modal = $(this).closest(".modal");
if ($modal.length && $modal.modal) $modal.modal("hide");
else if ($modal.length) $modal.removeClass("show").hide();
$(".modal-backdrop").remove();
});
}
class RenewalListPage {
constructor(wrapper) {
this.wrapper = wrapper;
this.page = frappe.ui.make_app_page({
parent: wrapper,
title: "",
single_column: true,
});
}
// ======================================================================
// Setup + helpers
// ======================================================================
render() {
const waitForContent = () => {
const $content = $("#support-page-content");
if (!$content.length) {
setTimeout(waitForContent, 50);
return;
}
$content.empty().html(frappe.render_template("renewal_list", {}));
this.$content = $content;
window.rlPage = this;
this.initState();
this.bindDocumentEvents();
this.bindCommentBox();
this.setActiveSidebar();
this.loadMeta().then(() => {
Object.keys(RN_MS).forEach((k) => this.renderMS(k));
this.renderStatusSelect();
this.fetchList(true);
const ro = frappe.route_options;
if (ro && ro.name) {
frappe.route_options = null;
this.openDetail(ro.name);
}
});
};
waitForContent();
}
initState() {
this.L = {
rows: [], total: 0, stats: {}, pageSize: 20,
ms: { id: new Map(), customer: new Map(), owner: new Map() },
status: "", more: { brand: "", source: "", from: "", to: "" },
card: "", selected: new Set(),
};
this.msOpts = { id: [], customer: [], owner: [] };
this.meta = { statuses: ["Draft", "Active", "New Opp", "Cofed", "Renewed", "Lost"], brands: [], has_source: false, sources: [], has_competitor: false, has_contacts: true, owner_doctype: "User" };
this.listDirty = false;
this.detail = null;
this.tab = "activity";
this.actFilter = "Scheduled";
this.W = null;
this.mentions = {};
this.chips = [];
}
$(sel) {
return this.$content.find(sel);
}
el(id) {
return this.$content.find(`#${id}`)[0];
}
call(method, args) {
return frappe.call({ method: `${RN_API}.${method}`, args: args || {} }).then((r) => r.message);
}
esc(v) {
return frappe.utils.escape_html(v == null ? "" : String(v));
}
ic(name, style) {
return `<svg class="rn-ic"${style ? ` style="${style}"` : ""}><use href="#rl-i-${name}"/></svg>`;
}
inr(n) {
return format_currency(n || 0, "INR");
}
fmtDate(d) {
if (!d) return "—";
try {
return frappe.datetime.str_to_user(d);
} catch (e) {
return String(d);
}
}
today() {
return frappe.datetime.get_today();
}
daysLeft(d) {
return frappe.datetime.get_day_diff(d, this.today());
}
badge(s) {
return `<span class="rn-badge ${RN_BADGE[s] || "rn-b-other"}">${this.esc(s || "—")}</span>`;
}
urgency(r) {
if (r.status !== "Active" || !r.end_date) {
return { cls: "none", text: r.status === "Renewed" ? __("Renewed") : r.status === "Lost" ? __("Lost") : "—" };
}
const d = this.daysLeft(r.end_date);
if (d < 0) return { cls: "red", text: __("{0} day(s) overdue", [-d]) };
if (d === 0) return { cls: "red", text: __("Due today") };
if (d <= 7) return { cls: "red", text: __("in {0} day(s)", [d]) };
if (d <= 30) return { cls: "orange", text: __("in {0} days", [d]) };
return { cls: "green", text: __("in {0} days", [d]) };
}
toast(message, indicator) {
frappe.show_alert({ message, indicator: indicator || "green" });
}
showView(name) {
this.$(".rn-view").removeClass("rn-active");
this.$(`#rn-view-${name}`).addClass("rn-active");
this.closePops();
window.scrollTo(0, 0);
}
loadMeta() {
return this.call("get_form_meta").then((m) => {
if (!m) return;
Object.assign(this.meta, m);
const brands = this.el("rn-f-brand");
brands.innerHTML = `<option value="">${__("Any")}</option>` + (m.brands || []).map((b) => `<option value="${this.esc(b)}">${this.esc(b)}</option>`).join("");
const sources = (m.sources && m.sources.length) ? m.sources : RN_SOURCES;
this.el("rn-f-source").innerHTML = `<option value="">${__("Any")}</option>` + sources.map((s) => `<option value="${this.esc(s)}">${this.esc(s)}</option>`).join("");
this.$("#rn-f-source-row").toggle(!!m.has_source);
}).catch(() => {});
}
bindDocumentEvents() {
$(document).off("click.renewalList").on("click.renewalList", () => this.closePops());
$(document).off("keydown.renewalList").on("keydown.renewalList", (e) => {
if (e.key !== "Escape") return;
if ($(".modal.show:visible").length) return;
if (!this.$content || $("body").attr("data-route") !== "renewal-list") return;
if (this.$("#rn-view-detail").hasClass("rn-active")) this.back();
});
}
closePops() {
if (this.$content) this.$(".rn-pop").removeClass("rn-open");
}
togglePop(name, e) {
if (e) e.stopPropagation();
const $p = this.$(`#rn-pop-${name}`);
const was = $p.hasClass("rn-open");
this.closePops();
if (was) return;
if (name === "filter") {
this.el("rn-f-brand").value = this.L.more.brand;
this.el("rn-f-source").value = this.L.more.source;
this.el("rn-f-from").value = this.L.more.from;
this.el("rn-f-to").value = this.L.more.to;
}
if (name === "saved") this.renderSaved();
$p.addClass("rn-open");
if (name.startsWith("ms-")) {
const k = name.slice(3);
const inp = $p.find(".rn-ms-search input")[0];
if (inp) {
inp.value = "";
setTimeout(() => inp.focus(), 0);
}
this.msLoad(k, "");
}
}
// ======================================================================
// LIST
// ======================================================================
listFilters() {
const L = this.L;
return {
ids: [...L.ms.id.keys()],
customers: [...L.ms.customer.keys()],
owners: [...L.ms.owner.keys()],
status: L.status,
brand: L.more.brand,
source: L.more.source,
end_from: L.more.from,
end_to: L.more.to,
card: L.card,
};
}
fetchList(reset) {
const L = this.L;
const start = reset ? 0 : L.rows.length;
if (reset) this.$("#rn-body").html(`<tr><td colspan="9" class="rn-loading">${__("Loading renewals…")}</td></tr>`);
this.$("#rn-more").prop("disabled", true);
return this.call("get_list_data", { filters: this.listFilters(), start, page_length: L.pageSize }).then((res) => {
res = res || { rows: [], total: 0 };
L.rows = reset ? (res.rows || []) : L.rows.concat(res.rows || []);
L.total = res.total || 0;
if (res.stats) L.stats = res.stats;
this.listDirty = false;
this.renderList();
});
}
refreshList() {
clearTimeout(this._listTimer);
this._listTimer = setTimeout(() => this.fetchList(true), 200);
}
renderStats() {
this.$("#rn-stats").html(RN_CARDS.map((c) => `
<div class="rn-stat ${this.L.card === c.key ? "rn-on" : ""}" onclick="rlPage.setCard('${c.key}')">
<div class="rn-stat-top"><span class="rn-stat-label">${c.label}</span><span class="rn-stat-ic" style="background:${c.bg};color:${c.c};">${this.ic(c.ic)}</span></div>
<div class="rn-stat-val" style="color:${c.c};">${this.L.stats[c.key] != null ? this.L.stats[c.key] : "—"}</div>
<div class="rn-stat-sub">${c.sub}</div>
</div>`).join(""));
}
renderList() {
const L = this.L;
this.$("#rn-body").html(L.rows.map((r, i) => {
const u = this.urgency(r);
return `<tr onclick="rlPage.openDetail(${i})">
<td class="rn-c-cb" onclick="event.stopPropagation()"><input type="checkbox" class="rn-cb" ${L.selected.has(r.name) ? "checked" : ""} onchange="rlPage.toggleOne(${i}, this.checked)"></td>
<td><div class="rn-id"><span class="rn-dot ${u.cls}"></span>${this.esc(r.name)}</div><div class="rn-sub">${this.esc(r.source || "")}</div></td>
<td>${this.esc(r.customer_name || "—")}</td>
<td><div class="rn-prod" title="${this.esc(r.product_name)}">${this.esc(r.product_name || r.item_code || "—")}</div>${r.brand ? `<span class="rn-brand">${this.esc(r.brand)}</span>` : ""}</td>
<td>${this.fmtDate(r.end_date)}<div class="rn-due ${u.cls}">${u.text}</div></td>
<td class="rn-num">${flt(r.total_quantity)}</td>
<td class="rn-num"><b>${this.inr(r.total_amount)}</b></td>
<td>${this.esc(r.owner_name || r.renewal_owner || "—")}</td>
<td>${this.badge(r.status)}</td>
</tr>`;
}).join(""));
this.$("#rn-empty").toggle(L.rows.length === 0);
this.renderListMeta();
this.renderStats();
this.renderChips();
}
renderListMeta() {
const L = this.L;
const sel = L.selected.size ? ` · ${L.selected.size} ${__("selected")}` : "";
this.$("#rn-count").text(`${L.rows.length} ${__("of")} ${L.total}${sel}`);
this.$("#rn-more").prop("disabled", L.rows.length >= L.total);
this.$("#rn-cb-all").prop("checked", L.rows.length > 0 && L.rows.every((r) => L.selected.has(r.name)));
}
setCard(k) {
this.L.card = this.L.card === k ? "" : k;
this.fetchList(true);
}
setStatus(v) {
this.L.status = v;
this.fetchList(true);
}
renderStatusSelect() {
this.el("rn-status").innerHTML = `<option value="">${__("Status")}</option>` +
this.meta.statuses.map((s) => `<option value="${this.esc(s)}" ${this.L.status === s ? "selected" : ""}>${this.esc(s)}</option>`).join("");
}
setPage(n) {
this.L.pageSize = n;
this.$(".rn-pg").each((i, b) => $(b).toggleClass("rn-on", Number($(b).data("size")) === n));
this.fetchList(true);
}
loadMore() {
this.fetchList(false);
}
toggleOne(i, on) {
const r = this.L.rows[i];
if (!r) return;
if (on) this.L.selected.add(r.name);
else this.L.selected.delete(r.name);
this.renderListMeta();
}
toggleAll(on) {
this.L.rows.forEach((r) => (on ? this.L.selected.add(r.name) : this.L.selected.delete(r.name)));
this.renderList();
}
// ---- multi-select dropdowns (server-side search)
renderMS(k) {
const m = RN_MS[k];
const n = this.L.ms[k].size;
this.el(`rn-ms-${k}`).innerHTML = `
<div class="rn-multi">
<button class="rn-multi-trigger ${n ? "rn-has" : ""}" onclick="rlPage.togglePop('ms-${k}', event)"><span>${m.label}${n ? ` (${n})` : ""}</span>${this.ic("down")}</button>
<div class="rn-pop" id="rn-pop-ms-${k}" onclick="event.stopPropagation()">
<div class="rn-ms-search"><input placeholder="${__("Search {0}...", [m.label.toLowerCase()])}" oninput="rlPage.msSearch('${k}', this.value)"></div>
<div class="rn-ms-list" id="rn-ms-list-${k}"><div class="rn-sub" style="padding:8px;">${__("Loading…")}</div></div>
<div class="rn-ms-foot"><span onclick="rlPage.msClear('${k}')">${__("Clear")}</span><span onclick="rlPage.closePops()">${__("Done")}</span></div>
</div>
</div>`;
}
msLoad(k, txt) {
const sel = this.L.ms[k];
return this.call("get_filter_options", { key: RN_MS[k].key, txt, selected: [...sel.keys()] }).then((opts) => {
opts = opts || [];
opts.sort((a, b) => (sel.has(b.value) - sel.has(a.value)));
this.msOpts[k] = opts;
this.msList(k);
});
}
msList(k) {
const sel = this.L.ms[k];
const opts = this.msOpts[k];
this.el(`rn-ms-list-${k}`).innerHTML = opts.length
? opts.map((o, i) => `<label class="rn-ms-opt"><input type="checkbox" ${sel.has(o.value) ? "checked" : ""} onchange="rlPage.msToggle('${k}', ${i}, this.checked)">${this.esc(o.label)}</label>`).join("")
: `<div class="rn-sub" style="padding:8px;">${__("No matches")}</div>`;
}
msSearch(k, q) {
clearTimeout(this._msTimer);
this._msTimer = setTimeout(() => this.msLoad(k, q || ""), 250);
}
msToggle(k, i, on) {
const o = this.msOpts[k][i];
if (!o) return;
if (on) this.L.ms[k].set(o.value, o.label);
else this.L.ms[k].delete(o.value);
this.msUpdateTrigger(k);
this.refreshList();
}
msClear(k) {
this.L.ms[k].clear();
this.msList(k);
this.msUpdateTrigger(k);
this.refreshList();
}
msUpdateTrigger(k) {
const n = this.L.ms[k].size;
const $t = this.$(`#rn-ms-${k} .rn-multi-trigger`);
$t.toggleClass("rn-has", n > 0);
$t.find("span").text(RN_MS[k].label + (n ? ` (${n})` : ""));
}
// ---- more filters + chips
applyMore() {
this.L.more = {
brand: this.el("rn-f-brand").value,
source: this.el("rn-f-source").value,
from: this.el("rn-f-from").value,
to: this.el("rn-f-to").value,
};
this.closePops();
this.fetchList(true);
}
clearMore() {
this.L.more = { brand: "", source: "", from: "", to: "" };
this.closePops();
this.fetchList(true);
}
clearAll() {
const L = this.L;
Object.values(L.ms).forEach((m) => m.clear());
L.status = "";
L.more = { brand: "", source: "", from: "", to: "" };
L.card = "";
Object.keys(RN_MS).forEach((k) => this.renderMS(k));
this.renderStatusSelect();
this.fetchList(true);
}
renderChips() {
const L = this.L;
const chips = [];
Object.keys(RN_MS).forEach((k) => L.ms[k].forEach((label, value) => chips.push({ kind: "ms", k, value, text: `${RN_MS[k].label}: ${label}` })));
if (L.status) chips.push({ kind: "status", text: `${__("Status")}: ${L.status}` });
if (L.more.brand) chips.push({ kind: "more", k: "brand", text: `${__("Brand")}: ${L.more.brand}` });
if (L.more.source) chips.push({ kind: "more", k: "source", text: `${__("Source")}: ${L.more.source}` });
if (L.more.from) chips.push({ kind: "more", k: "from", text: `${__("End from")}: ${this.fmtDate(L.more.from)}` });
if (L.more.to) chips.push({ kind: "more", k: "to", text: `${__("End to")}: ${this.fmtDate(L.more.to)}` });
if (L.card) chips.push({ kind: "card", text: RN_CARDS.find((c) => c.key === L.card).label });
this.chips = chips;
this.$("#rn-chips").html(chips.map((c, i) => `<span class="rn-chip">${this.esc(c.text)}<button onclick="rlPage.removeChip(${i})">×</button></span>`).join(""));
const moreN = ["brand", "source", "from", "to"].filter((k) => L.more[k]).length;
this.$("#rn-filter-cnt").text(moreN);
this.$("#rn-filter-tb").toggleClass("rn-has", moreN > 0);
}
removeChip(i) {
const c = this.chips[i];
if (!c) return;
if (c.kind === "ms") {
this.L.ms[c.k].delete(c.value);
this.msUpdateTrigger(c.k);
} else if (c.kind === "status") {
this.L.status = "";
this.renderStatusSelect();
} else if (c.kind === "card") {
this.L.card = "";
} else {
this.L.more[c.k] = "";
}
this.fetchList(true);
}
// ---- saved filters (per user, this browser)
savedKey() {
return `renewal_list_saved_filters_${frappe.session.user}`;
}
getSaved() {
try {
return JSON.parse(localStorage.getItem(this.savedKey()) || "[]");
} catch (e) {
return [];
}
}
setSaved(list) {
try {
localStorage.setItem(this.savedKey(), JSON.stringify(list));
} catch (e) {
this.toast(__("Could not save filter in this browser"), "red");
}
}
renderSaved() {
const saved = this.getSaved();
this.$("#rn-saved-list").html(saved.length
? saved.map((s, i) => `<div class="rn-saved-i" onclick="rlPage.useSaved(${i})">${this.ic("bookmark")}${this.esc(s.name)}<small onclick="event.stopPropagation();rlPage.delSaved(${i})">✕</small></div>`).join("")
: `<div class="rn-sub" style="padding:4px 2px 8px;">${__("No saved filters yet")}</div>`);
}
saveFilter() {
const name = (this.el("rn-saved-name").value || "").trim();
if (!name) return this.toast(__("Give the filter a name"), "orange");
const L = this.L;
const saved = this.getSaved();
saved.push({
name,
f: {
ms: Object.fromEntries(Object.keys(RN_MS).map((k) => [k, [...L.ms[k].entries()]])),
status: L.status,
more: Object.assign({}, L.more),
card: L.card,
},
});
this.setSaved(saved);
this.el("rn-saved-name").value = "";
this.renderSaved();
this.toast(__("Saved "{0}"", [name]));
}
useSaved(i) {
const s = this.getSaved()[i];
if (!s) return;
const f = s.f || {};
Object.keys(RN_MS).forEach((k) => (this.L.ms[k] = new Map((f.ms && f.ms[k]) || [])));
this.L.status = f.status || "";
this.L.more = Object.assign({ brand: "", source: "", from: "", to: "" }, f.more || {});
this.L.card = f.card || "";
Object.keys(RN_MS).forEach((k) => this.renderMS(k));
this.renderStatusSelect();
this.closePops();
this.fetchList(true);
}
delSaved(i) {
const saved = this.getSaved();
saved.splice(i, 1);
this.setSaved(saved);
this.renderSaved();
}
back() {
this.showView("list");
if (this.listDirty) this.fetchList(true);
}
// ======================================================================
// DETAIL
// ======================================================================
openNew() {
this.openForm(null);
}
openDetail(arg) {
const name = typeof arg === "number" ? (this.L.rows[arg] || {}).name : arg;
if (!name) return Promise.resolve();
this.showView("detail");
this.$("#rd-crumb").text(name);
return this.call("get_doc_detail", { name }).then((res) => {
if (!res) return;
this.detail = res;
this.renderDetail();
}).catch(() => this.back());
}
reloadDetail() {
this.listDirty = true;
return this.openDetail(this.detail.view.name);
}
renderDetail() {
const v = this.detail.view;
const it = v.item || {};
const u = this.urgency(v);
const poc = (v.contacts || []).find((c) => c.poc) || (v.contacts || [])[0];
this.$("#rd-crumb").text(v.product_name);
const endColor = u.cls === "red" ? "var(--rn-red)" : u.cls === "orange" ? "var(--rn-amber)" : "inherit";
this.$("#rd-hc-product").html(`
<div class="rd-hc-lbl">${this.ic("box")}${__("Product")}</div>
<div class="rd-hc-title"><h2>${this.esc(v.product_name)}</h2>${this.badge(v.status)}</div>
<div class="rd-hc-tags">
<span class="rd-idchip">${this.esc(v.name)}</span>
<button class="rd-copy" title="${__("Copy ID")}" onclick="rlPage.copyId()">${this.ic("copy", "width:13px;height:13px;")}</button>
${it.item_code ? `<span class="rd-chip" style="margin:0;">${this.esc(it.item_code)}</span>` : ""}
${it.brand ? `<span class="rn-brand">${this.esc(it.brand)}</span>` : ""}
<span class="rd-urg ${u.cls}">${u.text}</span>
</div>
<div class="rd-meta-row">
<div><div class="rd-mi-l">${__("Start Date")}</div><div class="rd-mi-v">${this.fmtDate(v.start_date)}</div></div>
<div><div class="rd-mi-l">${__("End Date")}</div><div class="rd-mi-v" style="color:${endColor};">${this.fmtDate(v.end_date)}</div></div>
<div><div class="rd-mi-l">${__("Qty")}</div><div class="rd-mi-v">${flt(v.total_quantity)}</div></div>
<div><div class="rd-mi-l">${__("Amount")}</div><div class="rd-mi-v" style="color:var(--rn-accent-dark);">${this.inr(v.total_amount)}</div></div>
</div>`);
const ref = v.reference;
this.$("#rd-hc-customer").html(`
<div class="rd-hc-lbl">${this.ic("user")}${__("Customer")}</div>
<div class="rd-hc-title"><h3><a class="rn-link" href="/app/customer/${encodeURIComponent(v.customer_name || "")}" title="${this.esc(v.customer_name)}">${this.esc(v.customer_name || "—")}</a></h3></div>
<div class="rd-cust-rows">
<div class="rd-cust-row">${this.ic("user")}<span class="l">${__("Owner")}</span><b>${this.esc(v.owner_name || "—")}</b></div>
<div class="rd-cust-row">${this.ic("users")}<span class="l">${__("POC")}</span><b>${poc ? this.esc(poc.full_name) + (poc.designation ? " · " + this.esc(poc.designation) : "") : "—"}</b></div>
<div class="rd-cust-row">${this.ic("phone")}<span class="l">${__("Mobile")}</span><b class="rn-mono">${poc ? this.esc(poc.mobile_no || "—") : "—"}</b></div>
<div class="rd-cust-row">${this.ic("link")}<span class="l">${__("Source")}</span><b>${this.esc(v.source)}${ref ? ` · <span class="rn-link rn-mono" onclick="rlPage.openRef()">${this.esc(ref.name)}</span>` : ""}${v.competitor ? ` · ${this.esc(v.competitor)}` : ""}</b></div>
</div>`);
this.$("#rd-itemmeta").text(it.item_code ? `1 ${__("item")} · ${__("Qty")} ${flt(it.qty)}` : "");
this.$("#rd-items").html(it.item_code ? `<tr>
<td><span class="rd-chip">${this.esc(it.item_code)}</span><div class="rn-sub">${this.esc(it.item_name || "")}</div></td>
<td>${it.brand ? `<span class="rn-brand">${this.esc(it.brand)}</span>` : "—"}</td>
<td style="white-space:nowrap;">${this.fmtDate(it.start_date)}<div class="rn-sub">${__("to")} ${this.fmtDate(it.end_date)}</div></td>
<td class="rn-mono">${this.esc(it.invoice_no || "—")}</td>
<td class="rn-num">${flt(it.qty)}</td><td class="rn-num">${this.inr(it.rate)}</td><td class="rn-num"><b>${this.inr(it.amount)}</b></td>
</tr>` : `<tr><td colspan="7" class="rd-empty">${__("No item")}</td></tr>`);
// time to renewal
let ttr = "";
if (v.start_date && v.end_date) {
const d = this.daysLeft(v.end_date);
const total = Math.max(1, frappe.datetime.get_day_diff(v.end_date, v.start_date));
const elapsed = Math.min(total, Math.max(0, frappe.datetime.get_day_diff(this.today(), v.start_date)));
const pct = Math.round((elapsed / total) * 100);
const bar = u.cls === "red" ? "var(--rn-red)" : u.cls === "orange" ? "#f59e0b" : u.cls === "green" ? "var(--rn-green)" : "var(--rn-gray)";
const big = v.status === "Active" ? (d < 0 ? __("{0}d overdue", [-d]) : d === 0 ? __("Today") : __("{0} days", [d])) : this.esc(v.status);
ttr = `<div class="rd-lbl">${__("Time to renewal")}</div>
<div class="rd-ttr-big ${u.cls}">${big}</div>
<div class="rn-sub">${__("End date")} ${this.fmtDate(v.end_date)}</div>
<div class="rd-bar"><span style="width:${pct}%;background:${bar};"></span></div>
<div class="rd-bar-l"><span>${this.fmtDate(v.start_date)}</span><span>${pct}% ${__("of term")}</span></div>`;
}
this.$("#rd-ttr").html(ttr || `<div class="rd-lbl">${__("Time to renewal")}</div><div class="rd-empty">${__("No dates set")}</div>`);
const contacts = v.contacts || [];
this.$("#rd-ctmeta").text(contacts.length);
this.$("#rd-contacts").html(contacts.length ? contacts.map((c) => `
<div class="rd-crow ${c.poc ? "rd-poc" : ""}">
<div class="rd-av">${this.esc((c.full_name || "?").split(" ").map((x) => x[0] || "").join("").slice(0, 2).toUpperCase())}</div>
<div style="min-width:0;">
<b>${this.esc(c.full_name || c.contact)} ${c.poc ? '<span class="rd-poc-tag">POC</span>' : ""}</b>
<div class="rn-sub">${this.esc(c.designation || "")}</div>
<div class="rd-cline">${this.ic("phone")}${this.esc(c.mobile_no || "—")}</div>
<div class="rd-cline">${this.ic("mail")}${this.esc(c.email_id || "—")}</div>
</div>
</div>`).join("") : `<div class="rd-empty">${__("No contacts")}</div>`);
this.renderReminders();
this.renderConnections();
this.renderStatusMenu();
this.renderActivity();
}
copyId() {
frappe.utils.copy_to_clipboard(this.detail.view.name);
}
editCurrent() {
if (!this.detail.can_write) return this.toast(__("You don't have permission to edit this renewal"), "red");
this.openForm(this.detail.view.name);
}
routeTo(doctype, name) {
const page = RN_ROUTES[doctype];
if (page) {
frappe.route_options = { name };
frappe.set_route(page);
} else {
frappe.set_route("Form", doctype, name);
}
}
openRef() {
const ref = this.detail.view.reference;
if (ref) this.routeTo(ref.doctype, ref.name);
}
// ---- connections
renderConnections() {
const conns = this.detail.connections || [];
this.$("#rn-pop-conn").html(`<div class="rd-menu-h">${__("Linked documents")}</div>` + (conns.length
? conns.map((c, i) => `<div class="rd-menu-i ${c.count ? "" : "rd-off"}" onclick="rlPage.openConnection(${i})"><span>${this.esc(c.label)}</span><small>${c.count}</small></div>`).join("")
: `<div class="rd-empty">${__("Nothing linked")}</div>`));
}
openConnection(i) {
const c = (this.detail.connections || [])[i];
if (!c || !c.count) return;
this.closePops();
if (c.names.length === 1) return this.routeTo(c.doctype, c.names[0]);
frappe.route_options = { name: ["in", c.names] };
frappe.set_route("List", c.doctype);
}
// ---- status
renderStatusMenu() {
const v = this.detail.view;
this.stList = this.meta.statuses.filter((s) => s !== v.status && s !== "Draft");
this.$("#rn-pop-st").html(`<div class="rd-menu-h">${__("Mark as")}</div>` + (this.detail.can_write
? this.stList.map((s, i) => `<div class="rd-menu-i ${s === "Lost" ? "rd-danger" : ""}" onclick="rlPage.setRecStatus(${i})"><span>${this.esc(s)}</span>${this.badge(s)}</div>`).join("")
: `<div class="rd-empty">${__("No write permission")}</div>`));
}
setRecStatus(i) {
const s = this.stList[i];
if (!s) return;
this.closePops();
const run = () => this.call("set_status", { name: this.detail.view.name, status: s }).then(() => {
this.toast(__("Marked {0}", [s]));
this.reloadDetail();
});
if (s === "Renewed" || s === "Lost") {
frappe.confirm(__("Mark {0} as <b>{1}</b>?", [this.esc(this.detail.view.name), s]), run);
} else {
run();
}
}
// ---- reminders (ToDo)
renderReminders() {
const rem = this.detail.reminders || [];
this.$("#rd-rem").html(rem.length ? rem.map((x, i) => `
<div class="rd-rem-i">${this.ic("clock")}
<div style="flex:1;min-width:0;"><b>${this.fmtDate(x.date)}</b><div class="rn-sub">${this.esc(x.note || __("Reminder"))} · ${this.esc(x.to_name || x.allocated_to)}</div></div>
<span class="rd-rem-done" onclick="rlPage.closeReminder(${i})">${__("Done")}</span>
</div>`).join("") : `<div class="rd-empty">${__("No reminders set")}</div>`);
}
openReminder() {
this.closePops();
const v = this.detail.view;
const ownerIsUser = this.meta.owner_doctype === "User" && v.renewal_owner;
const d = new frappe.ui.Dialog({
title: __("Set Reminder"),
fields: [
{ fieldname: "quick", fieldtype: "HTML" },
{ fieldname: "date", fieldtype: "Date", label: __("Remind on"), reqd: 1 },
{ fieldname: "allocated_to", fieldtype: "Link", options: "User", label: __("Assign to"), default: ownerIsUser ? v.renewal_owner : frappe.session.user },
{ fieldname: "note", fieldtype: "Small Text", label: __("Note"), placeholder: __("e.g. Call customer to confirm renewal") },
],
primary_action_label: __("Save Reminder"),
primary_action: (vals) => {
this.call("add_reminder", { name: v.name, date: vals.date, allocated_to: vals.allocated_to, note: vals.note }).then((rem) => {
d.hide();
this.detail.reminders = rem || [];
this.renderReminders();
this.toast(__("Reminder saved"));
this.refreshActivity();
});
},
});
const $q = d.fields_dict.quick.$wrapper;
$q.html(`<div class="rl-quick">${[90, 60, 30, 7].map((n) => `<button type="button" data-d="${n}">${__("{0} days before", [n])}</button>`).join("")}</div>`);
const pick = (n) => {
let date = v.end_date ? frappe.datetime.add_days(v.end_date, -n) : frappe.datetime.add_days(this.today(), 1);
if (date < this.today()) date = frappe.datetime.add_days(this.today(), 1);
d.set_value("date", date);
$q.find("button").each((i, b) => $(b).toggleClass("rl-on", Number($(b).data("d")) === n));
};
$q.on("click", "button", (e) => pick(Number($(e.currentTarget).data("d"))));
d.show();
pick(30);
}
closeReminder(i) {
const x = (this.detail.reminders || [])[i];
if (!x) return;
this.call("close_reminder", { name: this.detail.view.name, todo: x.name }).then((rem) => {
this.detail.reminders = rem || [];
this.renderReminders();
});
}
// ---- activity
setActivity(act) {
if (act && this.detail) this.detail.activity = act;
this.renderActivity();
}
refreshActivity() {
return this.call("get_doc_detail", { name: this.detail.view.name }).then((res) => {
if (res) this.setActivity(res.activity);
});
}
renderActivity() {
const a = (this.detail && this.detail.activity) || { feed: [], comments: [], files: [], audit: [] };
const types = ["Call", "Appointment", "Task"];
this.$("#rd-c-activity").text(a.feed.length);
types.forEach((t) => this.$(`#rd-c-${t}`).text(a.feed.filter((e) => e.type === t).length));
this.$("#rd-c-comments").text(a.comments.length);
this.$("#rd-c-attachments").text(a.files.length);
this.$("#rd-c-audit").text(a.audit.length);
const tab = this.tab;
const isFeed = tab === "activity" || types.includes(tab);
const addTypes = tab === "activity" ? ["Note", "Call", "Appointment", "Task"] : types.includes(tab) ? [tab] : [];
this.$("#rd-add").html(addTypes.map((t) => `<button onclick="rlPage.addActivity('${t}')">${this.ic(RN_ACT[t].ic)}${__(t)}</button>`).join(""));
this.feed = a.feed.filter((e) => (tab === "activity" || e.type === tab) && (this.actFilter === "All" || e.status === this.actFilter));
const what = tab === "activity" ? __("activity") : __(tab).toLowerCase() + "s";
this.$("#rd-feed").html(this.feed.length ? this.feed.map((e, i) => {
const s = RN_ACT[e.type] || RN_ACT.Note;
const canComplete = e.status === "Scheduled" && e.kind !== "Note";
return `<div class="rd-ev">
<div class="rd-ev-ic" style="background:${s.bg};color:${s.c};">${this.ic(s.ic)}</div>
<div class="rd-ev-body">
<div class="rd-ev-top"><span class="rd-ev-title">${this.esc(e.title)}</span><span class="rd-ev-time">${this.esc(this.fmtDate(e.when))}</span></div>
${e.text ? `<div class="rd-ev-text">${this.esc(e.text)}</div>` : ""}
<div class="rd-ev-foot"><span style="color:${s.c};">${__(e.type)}</span>${e.who ? ` · ${this.esc(e.who)}` : ""}
<span class="rd-pill ${e.status === "Completed" ? "cmp" : "sch"}">${__(e.status)}</span>
${canComplete ? `<span class="rd-ev-act" onclick="rlPage.complete(${i})">${__("Mark completed")}</span>` : ""}
</div>
</div>
</div>`;
}).join("") : `<div class="rd-empty">${__("No {0} {1} yet.", [this.actFilter === "All" ? "" : __(this.actFilter).toLowerCase(), what])}</div>`);
this.$("#rd-comments").html(a.comments.length ? a.comments.map((c) => `
<div class="rd-ev">
<div class="rd-ev-ic" style="background:var(--rn-gray-bg);color:var(--rn-gray);">${this.esc((c.who || "?").charAt(0))}</div>
<div class="rd-ev-body">
<div class="rd-ev-top"><span class="rd-ev-title">${this.esc(c.who)}</span><span class="rd-ev-time">${this.esc(this.fmtDate(c.when))}</span></div>
<div class="rd-ev-text">${frappe.dom.remove_script_and_style(c.content || "")}</div>
</div>
</div>`).join("") : `<div class="rd-empty">${__("No comments yet.")}</div>`);
this.$("#rd-files").html(a.files.length ? a.files.map((f) => `
<a class="rd-file" href="${this.esc(f.file_url)}" target="_blank" rel="noopener">
<div class="rd-file-ic">${this.esc(((f.file_name || "").split(".").pop() || "").toUpperCase().slice(0, 4))}</div>
<div style="flex:1;min-width:0;"><b style="font-size:13px;">${this.esc(f.file_name)}</b>
<div class="rn-sub">${f.file_size ? this.fileSize(f.file_size) + " · " : ""}${this.esc(f.who)} · ${this.esc(this.fmtDate(f.creation))}</div></div>
</a>`).join("") : `<div class="rd-empty">${__("No attachments.")}</div>`);
this.$("#rd-audit").html(a.audit.length ? a.audit.map((x) => `
<div class="rd-ev">
<div class="rd-ev-ic" style="background:var(--rn-accent-light);color:var(--rn-accent-dark);">${this.ic("clock")}</div>
<div class="rd-ev-body">
<div class="rd-ev-top"><span class="rd-ev-title" style="font-weight:600;">${this.esc(x.text)}</span><span class="rd-ev-time">${this.esc(this.fmtDate(x.when))}</span></div>
${x.detail ? `<div class="rd-ev-text">${this.esc(x.detail)}</div>` : ""}
<div class="rd-ev-foot">${__("by")} ${this.esc(x.who)}</div>
</div>
</div>`).join("") : `<div class="rd-empty">${__("No audit entries yet.")}</div>`);
this.$(".rd-tab").each((i, b) => $(b).toggleClass("rd-on", $(b).data("tab") === tab));
const pane = isFeed ? "feed" : tab;
this.$(".rd-pane").each((i, p) => $(p).toggleClass("rd-on", p.id === `rd-pane-${pane}`));
this.$(".rd-seg button").each((i, b) => $(b).toggleClass("rd-on", $(b).data("f") === this.actFilter));
}
fileSize(bytes) {
const b = Number(bytes) || 0;
if (b >= 1048576) return `${(b / 1048576).toFixed(1)} MB`;
if (b >= 1024) return `${Math.round(b / 1024)} KB`;
return `${b} B`;
}
setTab(t) {
this.tab = t;
this.renderActivity();
}
setActFilter(f) {
this.actFilter = f;
this.renderActivity();
}
addActivity(type) {
const v = this.detail.view;
const poc = (v.contacts || []).find((c) => c.poc) || (v.contacts || [])[0];
const fields = [
{ fieldname: "subject", fieldtype: "Data", label: __("Subject"), reqd: 1,
default: type === "Call" ? __("Call with {0}", [(poc && poc.full_name) || v.customer_name || ""]) : type === "Appointment" ? __("Renewal meeting — {0}", [v.customer_name || ""]) : "" },
{ fieldname: "description", fieldtype: "Small Text", label: __("Details") },
];
if (type === "Appointment") fields.push({ fieldname: "date", fieldtype: "Datetime", label: __("Scheduled Time"), reqd: 1 });
if (type === "Task") fields.push({ fieldname: "date", fieldtype: "Date", label: __("Due Date") });
const d = new frappe.ui.Dialog({
title: __("New {0}", [__(type)]),
fields,
primary_action_label: __("Add"),
primary_action: (vals) => {
this.call("add_activity", { name: v.name, activity_type: type, subject: vals.subject, description: vals.description, date: vals.date }).then((act) => {
d.hide();
this.toast(__("{0} added", [__(type)]));
this.setActivity(act);
});
},
});
d.show();
}
complete(i) {
const e = (this.feed || [])[i];
if (!e) return;
this.call("complete_activity", { name: this.detail.view.name, activity_type: e.kind, activity_id: e.id }).then((act) => this.setActivity(act));
}
// ---- comments with @mention
bindCommentBox() {
const ta = this.el("rd-comment");
if (!ta) return;
$(ta).off(".rlMention")
.on("input.rlMention", () => this.onMentionInput())
.on("keydown.rlMention", (e) => this.onMentionKey(e));
this.$("#rd-mention-list").off(".rlMention")
.on("click.rlMention", ".rd-mention-i", (e) => {
e.stopPropagation();
this.pickMention($(e.currentTarget).data("user"), $(e.currentTarget).data("full"));
});
}
onMentionInput() {
const ta = this.el("rd-comment");
const m = ta.value.slice(0, ta.selectionStart).match(/(^|\s)@([\w.])$/);
const $list = this.$("#rd-mention-list");
if (!m) return $list.removeClass("rn-open");
clearTimeout(this._mentionTimer);
this._mentionTimer = setTimeout(() => {
this.call("search_users", { txt: m[2] }).then((users) => {
users = users || [];
if (!users.length) return $list.removeClass("rn-open");
$list.html(users.map((u, i) => `
<div class="rd-mention-i ${i === 0 ? "rd-on" : ""}" data-user="${this.esc(u.name)}" data-full="${this.esc(u.full_name || u.name)}">
${this.esc(u.full_name || u.name)}<small>${this.esc(u.name)}</small>
</div>`).join("")).addClass("rn-open");
});
}, 200);
}
onMentionKey(e) {
const $list = this.$("#rd-mention-list");
if (!$list.hasClass("rn-open")) {
if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) this.addComment();
return;
}
const $items = $list.find(".rd-mention-i");
let i = $items.index($items.filter(".rd-on"));
if (e.key === "ArrowDown" || e.key === "ArrowUp") {
e.preventDefault();
i = (i + (e.key === "ArrowDown" ? 1 : -1) + $items.length) % $items.length;
$items.removeClass("rd-on").eq(i).addClass("rd-on");
} else if (e.key === "Enter" || e.key === "Tab") {
e.preventDefault();
const $on = $items.eq(Math.max(i, 0));
this.pickMention($on.data("user"), $on.data("full"));
} else if (e.key === "Escape") {
e.stopPropagation();
$list.removeClass("rn-open");
}
}
pickMention(user, full) {
const ta = this.el("rd-comment");
const pos = ta.selectionStart;
const before = ta.value.slice(0, pos).replace(/@([\w.])$/, `@${full} `);
ta.value = before + ta.value.slice(pos);
ta.focus();
ta.selectionStart = ta.selectionEnd = before.length;
this.mentions[full] = user;
this.$("#rd-mention-list").removeClass("rn-open");
}
addComment() {
const ta = this.el("rd-comment");
const text = (ta.value || "").trim();
if (!text) return this.toast(__("Write a comment first"), "orange");
let html = this.esc(text).replace(/
/g, "<br>");
Object.keys(this.mentions).forEach((full) => {
const token = this.esc(`@${full}`);
if (!html.includes(token)) return;
const span = `<span class="mention" data-id="${this.esc(this.mentions[full])}" data-value="${this.esc(full)}" data-denotation-char="@"><span><span class="ql-mention-denotation-char">@</span>${this.esc(full)}</span></span>`;
html = html.split(token).join(span);
});
this.call("add_comment", { name: this.detail.view.name, content: `<p>${html}</p>` }).then((act) => {
ta.value = "";
this.mentions = {};
this.setActivity(act);
});
}
addAttachment() {
const name = this.detail.view.name;
new frappe.ui.FileUploader({
doctype: "Renewal List",
docname: name,
folder: "Home/Attachments",
on_success: (file) => {
this.call("log_attachment", { name, file_name: file.file_name }).then((act) => {
this.toast(__("{0} attached", [file.file_name]));
this.setActivity(act);
});
},
});
}
// ======================================================================
// NEW / EDIT WIZARD
// ======================================================================
ctrlDefs() {
const cust = () => this.wval("customer_name");
return {
customer_name: { fieldtype: "Link", options: "Customer", label: __("Customer"), reqd: 1 },
renewal_owner: { fieldtype: "Link", options: this.meta.owner_doctype || "User", label: __("Renewal Owner"), reqd: 1 },
status: { fieldtype: "Select", options: this.meta.statuses.join("
"), label: __("Status") },
invoice_no: {
fieldtype: "Link", options: "Sales Invoice", label: __("Sales Invoice No."), reqd: 1,
get_query: () => ({ filters: Object.assign({ docstatus: 1 }, cust() ? { customer: cust() } : {}) }),
},
opportunity: {
fieldtype: "Link", options: "Opportunity", label: __("Opportunity ID"), reqd: 1,
get_query: () => ({ filters: cust() ? { party_name: cust() } : {} }),
},
competitor: { fieldtype: "Data", label: __("Competitor"), placeholder: __("Who is the customer renewing with?") },
item_code: { fieldtype: "Link", options: "Item", label: __("Item Code"), reqd: 1, onchange: () => this.onItem() },
product_name: { fieldtype: "Data", label: __("Product Name"), placeholder: __("Shown as the renewal title") },
start_date: { fieldtype: "Date", label: __("Start Date"), reqd: 1, onchange: () => this.onStart() },
end_date: { fieldtype: "Date", label: __("End Date"), reqd: 1 },
};
}
wval(f) {
const c = this.W && this.W.ctrls[f];
return c ? (c.get_value() || "") : "";
}
openForm(name) {
if (name && (!this.detail || this.detail.view.name !== name)) {
return this.openDetail(name).then(() => this.openForm(name));
}
const v = name ? this.detail.view : null;
const it = (v && v.item) || {};
const today = this.today();
this.W = {
name: name || null, step: 0, ctrls: {}, dirty: false, loading: true, term: null,
source: v ? v.source : "",
contacts: v && v.contacts.length
? v.contacts.map((c) => Object.assign({}, c))
: [{ contact: "", full_name: "", designation: "", mobile_no: "", email_id: "", poc: 1 }],
};
this.showView("form");
this.$("#rw-crumb").text(name ? __("Edit {0}", [name]) : __("New Renewal"));
const values = v ? {
customer_name: v.customer_name, renewal_owner: v.renewal_owner, status: v.status,
invoice_no: it.invoice_no, opportunity: v.opportunity, competitor: v.competitor,
item_code: it.item_code, product_name: v.product_name, start_date: v.start_date, end_date: v.end_date,
} : {
status: "Active", start_date: today,
end_date: frappe.datetime.add_days(frappe.datetime.add_months(today, 12), -1),
renewal_owner: (this.meta.owner_doctype || "User") === "User" ? frappe.session.user : "",
};
const defs = this.ctrlDefs();
const pending = [];
this.$("#rn-view-form [data-ctrl]").each((i, el) => {
const f = $(el).data("ctrl");
const df = Object.assign({ fieldname: f }, defs[f]);
const userChange = df.onchange;
df.onchange = () => {
if (this.W.loading) return;
this.W.dirty = true;
$(el).removeClass("rw-bad");
if (userChange) userChange();
};
$(el).empty().removeClass("rw-bad");
const ctrl = frappe.ui.form.make_control({ df, parent: $(el), render_input: true });
ctrl.refresh();
this.W.ctrls[f] = ctrl;
if (values[f] != null && values[f] !== "") pending.push(ctrl.set_value(values[f]));
});
this.el("rw-brand").value = it.brand || "";
this.el("rw-qty").value = v ? flt(it.qty) || 1 : 1;
this.el("rw-rate").value = v ? flt(it.rate) : 0;
this.$("#rw-term button").removeClass("rn-on");
this.$("input[name='rw-src']").each((i, r) => { r.checked = r.value === this.W.source; });
this.setSource(this.W.source, true);
this.calc();
this.renderContacts();
this.goStep(0);
Promise.all(pending).finally(() => setTimeout(() => { this.W.loading = false; }, 50));
}
setSource(src, silent) {
this.W.source = src;
this.$("#rw-src label").each((i, l) => $(l).toggleClass("rw-on", $(l).data("src") === src));
this.$("[data-src-only]").each((i, el) => {
const only = $(el).data("src-only");
const ok = only === src && (only !== "Manual" || this.meta.has_competitor);
$(el).toggleClass("rw-show", ok).removeClass("rw-bad");
});
if (!silent) this.W.dirty = true;
}
onItem() {
const code = this.wval("item_code");
if (!code) {
this.el("rw-brand").value = "";
return;
}
frappe.db.get_value("Item", code, ["item_name", "brand"]).then((r) => {
const m = (r && r.message) || {};
this.el("rw-brand").value = m.brand || "";
if (!this.wval("product_name") && m.item_name) this.W.ctrls.product_name.set_value(m.item_name);
});
}
calc() {
const q = Number(this.el("rw-qty").value) || 0;
const r = Number(this.el("rw-rate").value) || 0;
this.$("#rw-total").text(this.inr(q * r));
if (this.W && !this.W.loading) this.W.dirty = true;
}
onStart() {
if (this.W.term) this.setTerm(this.W.term);
}
setTerm(m) {
const s = this.wval("start_date");
if (!s) return this.toast(__("Pick a start date first"), "orange");
this.W.term = m;
this.W.ctrls.end_date.set_value(frappe.datetime.add_days(frappe.datetime.add_months(s, m), -1));
this.$("#rw-term button").each((i, b) => $(b).toggleClass("rn-on", Number($(b).data("m")) === m));
}
// ---- contacts step
renderContacts() {
const $wrap = this.$("#rw-contacts").empty();
if (!this.meta.has_contacts) {
$wrap.html(`<div class="rw-hint">${__("Renewal List has no Renewal Contacts table, so contacts are skipped.")}</div>`);
return;
}
this.W.contacts.forEach((c, i) => {
const $row = $(`
<div class="rw-ct">
<div class="rw-ct-h"><b>${__("Contact")} ${i + 1}</b>
<div style="display:flex;align-items:center;">
<label><input type="radio" name="rw-poc" ${c.poc ? "checked" : ""} onchange="rlPage.setPoc(${i})"> POC</label>
${this.W.contacts.length > 1 ? `<button class="rw-ct-del" title="${__("Remove")}" onclick="rlPage.delContact(${i})">${this.ic("x", "width:13px;height:13px;")}</button>` : ""}
</div>
</div>
<div class="rw-grid">
<div class="rw-f rw-ct-ctrl"></div>
<div class="rw-f"><label>${__("Designation")}</label><input data-k="designation" value="${this.esc(c.designation)}"></div>
<div class="rw-f"><label>${__("Mobile")}</label><input data-k="mobile_no" value="${this.esc(c.mobile_no)}"></div>
<div class="rw-f"><label>${__("Email")}</label><input data-k="email_id" value="${this.esc(c.email_id)}"></div>
</div>
</div>`);
$wrap.append($row);
$row.find("input[data-k]").on("input", (e) => {
c[$(e.currentTarget).data("k")] = e.currentTarget.value;
this.W.dirty = true;
});
const ctrl = frappe.ui.form.make_control({
df: {
fieldtype: "Link", options: "Contact", fieldname: "contact", label: __("Contact"),
get_query: () => {
const cust = this.wval("customer_name");
return cust ? { query: "frappe.contacts.doctype.contact.contact.contact_query", filters: { link_doctype: "Customer", link_name: cust } } : {};
},
onchange: () => {
const val = ctrl.get_value();
if (val === c.contact) return;
c.contact = val || "";
this.W.dirty = true;
if (!val) return;
frappe.db.get_value("Contact", val, ["full_name", "designation", "mobile_no", "phone", "email_id"]).then((r) => {
const m = (r && r.message) || {};
c.full_name = m.full_name || val;
c.designation = m.designation || c.designation;
c.mobile_no = m.mobile_no || m.phone || c.mobile_no;
c.email_id = m.email_id || c.email_id;
$row.find("input[data-k='designation']").val(c.designation || "");
$row.find("input[data-k='mobile_no']").val(c.mobile_no || "");
$row.find("input[data-k='email_id']").val(c.email_id || "");
});
},
},
parent: $row.find(".rw-ct-ctrl"),
render_input: true,
});
ctrl.refresh();
if (c.contact) ctrl.$input.val(c.contact);
});
}
setPoc(i) {
this.W.contacts.forEach((c, j) => { c.poc = j === i ? 1 : 0; });
this.W.dirty = true;
}
delContact(i) {
const wasPoc = this.W.contacts[i].poc;
this.W.contacts.splice(i, 1);
if (wasPoc && this.W.contacts[0]) this.W.contacts[0].poc = 1;
this.W.dirty = true;
this.renderContacts();
}
addContact() {
this.W.contacts.push({ contact: "", full_name: "", designation: "", mobile_no: "", email_id: "", poc: 0 });
this.renderContacts();
}
// ---- steps
goStep(n) {
this.W.step = n;
this.$("#rw-steps").html(RN_STEPS.map(([t, s], i) => `
<div class="rw-step ${i < n ? "rw-done" : i === n ? "rw-now" : ""}" onclick="rlPage.jump(${i})">
<div class="rw-n">${i < n ? "✓" : i + 1}</div><div><b>${__(t)}</b><small>${__(s)}</small></div>
</div>`).join(""));
this.$(".rw-panel").each((i, p) => $(p).toggleClass("rw-on", Number($(p).data("step")) === n));
this.$("#rw-prev").css("visibility", n === 0 ? "hidden" : "visible");
this.$("#rw-next").text(n === RN_STEPS.length - 1 ? (this.W.name ? __("Save Changes") : __("Create Renewal")) : __("Next"));
this.$("#rw-stepnote").text(__("Step {0} of {1}", [n + 1, RN_STEPS.length]));
if (n === 3) this.renderReview();
}
bad(f, isBad) {
this.$(`[data-ctrl="${f}"]`).toggleClass("rw-bad", isBad);
return !isBad;
}
validate(n) {
if (n === 0) {
if (!this.W.source) {
this.toast(__("Choose where this renewal comes from"), "orange");
return false;
}
let ok = this.bad("customer_name", !this.wval("customer_name"));
ok = this.bad("renewal_owner", !this.wval("renewal_owner")) && ok;
if (this.W.source === "Sales Invoice") ok = this.bad("invoice_no", !this.wval("invoice_no")) && ok;
if (this.W.source === "Lost Opportunity") ok = this.bad("opportunity", !this.wval("opportunity")) && ok;
if (!ok) this.toast(__("Fill the highlighted fields"), "red");
return ok;
}
if (n === 1) {
const s = this.wval("start_date");
const e = this.wval("end_date");
let ok = this.bad("item_code", !this.wval("item_code"));
ok = this.bad("start_date", !s) && ok;
ok = this.bad("end_date", !e || (s && e <= s)) && ok;
if (!ok) this.toast(s && e && e <= s ? __("End Date must be after Start Date") : __("Fill the highlighted fields"), "red");
return ok;
}
if (n === 2 && this.meta.has_contacts && !this.W.contacts.some((c) => c.contact)) {
this.toast(__("Pick at least one contact"), "orange");
return false;
}
return true;
}
step(d) {
if (d > 0 && !this.validate(this.W.step)) return;
if (d > 0 && this.W.step === RN_STEPS.length - 1) return this.save();
this.goStep(Math.max(0, Math.min(RN_STEPS.length - 1, this.W.step + d)));
}
jump(i) {
if (i <= this.W.step) return this.goStep(i);
for (let s = this.W.step; s < i; s++) {
if (!this.validate(s)) return this.goStep(s);
}
this.goStep(i);
}
formData() {
const qty = Number(this.el("rw-qty").value) || 0;
const rate = Number(this.el("rw-rate").value) || 0;
const src = this.W.source;
return {
name: this.W.name,
customer_name: this.wval("customer_name"),
renewal_owner: this.wval("renewal_owner"),
status: this.wval("status"),
source: src,
invoice_no: src === "Sales Invoice" ? this.wval("invoice_no") : "",
opportunity: src === "Lost Opportunity" ? this.wval("opportunity") : "",
competitor: src === "Manual" ? this.wval("competitor") : "",
product_name: this.wval("product_name"),
start_date: this.wval("start_date"),
end_date: this.wval("end_date"),
item: { item_code: this.wval("item_code"), qty, rate },
contacts: this.W.contacts.filter((c) => c.contact),
};
}
renderReview() {
const f = this.formData();
const row = (l, v) => `<div class="rd-kv-row"><span>${l}</span><span>${v || "—"}</span></div>`;
const ref = f.invoice_no || f.opportunity;
this.$("#rw-review").html(`
<div class="rw-rcard"><h4>${__("Customer & Source")} <span onclick="rlPage.jump(0)">${__("Edit")}</span></h4>
${row(__("Customer"), this.esc(f.customer_name))}
${row(__("Source"), this.esc(f.source))}
${ref ? row(__("Reference"), `<span class="rn-mono">${this.esc(ref)}</span>`) : ""}
${f.competitor ? row(__("Competitor"), this.esc(f.competitor)) : ""}
${row(__("Owner"), this.esc(f.renewal_owner))}
${row(__("Status"), this.badge(f.status))}
</div>
<div class="rw-rcard"><h4>${__("Item & Term")} <span onclick="rlPage.jump(1)">${__("Edit")}</span></h4>
${row(__("Item"), `<span class="rn-mono">${this.esc(f.item.item_code)}</span>`)}
${row(__("Product"), this.esc(f.product_name))}
${row(__("Brand"), this.el("rw-brand").value ? `<span class="rn-brand">${this.esc(this.el("rw-brand").value)}</span>` : "")}
${row(__("Qty × Rate"), `${f.item.qty} × ${this.inr(f.item.rate)}`)}
${row(__("Total"), `<b style="color:var(--rn-accent-dark);">${this.inr(f.item.qty * f.item.rate)}</b>`)}
${row(__("Term"), `${this.fmtDate(f.start_date)} – ${this.fmtDate(f.end_date)}`)}
</div>
${this.meta.has_contacts ? `<div class="rw-rcard" style="grid-column:1/-1;"><h4>${__("Contacts")} <span onclick="rlPage.jump(2)">${__("Edit")}</span></h4>
${f.contacts.map((c) => row(`${this.esc(c.full_name || c.contact)}${c.poc ? ' <span class="rd-poc-tag">POC</span>' : ""}`,
[c.designation, c.mobile_no, c.email_id].filter(Boolean).map((x) => this.esc(x)).join(" · "))).join("")}
</div>` : ""}`);
}
save() {
const $btn = this.$("#rw-next").prop("disabled", true);
const isEdit = !!this.W.name;
this.call("save_renewal", { data: this.formData() }).then((name) => {
this.toast(isEdit ? __("{0} updated", [name]) : __("{0} created", [name]));
this.W.dirty = false;
this.listDirty = true;
this.detail = null;
this.openDetail(name);
}).finally(() => $btn.prop("disabled", false));
}
discard() {
const leave = () => {
const name = this.W && this.W.name;
if (this.W) this.W.dirty = false;
if (name) this.openDetail(name);
else this.back();
};
if (!this.W || !this.W.dirty) return leave();
frappe.confirm(__("Discard unsaved changes?"), leave);
}
// ======================================================================
// Sidebar
// ======================================================================
setActiveSidebar() {
const baseRoute = frappe.get_route()[0];
$(".side-nav-link").removeClass("active-menu");
$(".side-nav-item").removeClass("active-menu-item");
$(".menu-parent").removeClass("active");
$(".side-nav-link[data-page]").each(function () {
const linkPage = $(this).data("page");
if (!linkPage || linkPage !== baseRoute) return;
$(this).addClass("active-menu");
$(this).closest(".side-nav-item").addClass("active-menu-item");
const $parent = $(this).closest(".menu-parent");
if ($parent.length) {
$parent.addClass("active");
$parent.closest(".sub-menu").each((idx, el) => {
const $ancestor = $(el).closest(".menu-parent");
if ($ancestor.length) $ancestor.addClass("active");
});
}
});
if (window.syncSupportSidebarArrows) window.syncSupportSidebarArrows();
}
}