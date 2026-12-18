// ============================================================================
// ORC Lists page (route: orc-lists) — List / Detail / New-Edit form
// Markup: orc_lists.html (frappe.templates["orc_lists"])
// Styles: orc_lists.css (scoped under .orc-wrap)
// Server: orc_lists.py (whitelisted methods below)
// ============================================================================
// Change this if your app's module folder is named differently.
const ORC_API = "renewal_module.renewal_module.page.orc_lists.orc_lists";
// Pages that the Connections menu opens.
const ORC_ROUTES = {
"Opportunity": "opp-list",
"Quotation": "quote-list",
"Customer Order Form": "cof-list",
"ORC List": "orc-lists",
};
const ORC_STATUS_STYLE = {
"Open": { c: "var(--orc-blue)", bg: "var(--orc-blue-bg)" },
"Approved": { c: "var(--orc-green)", bg: "var(--orc-green-bg)" },
"Waiting For Payment": { c: "var(--orc-amber)", bg: "var(--orc-amber-bg)" },
"Payout": { c: "var(--orc-purple)", bg: "var(--orc-purple-bg)" },
"Closed": { c: "var(--orc-gray)", bg: "var(--orc-gray-bg)" },
"Duplicate": { c: "var(--orc-red)", bg: "var(--orc-red-bg)" },
};
const ORC_ACT_STYLE = {
Note: { c: "var(--orc-blue)", bg: "var(--orc-blue-bg)", ic: "ti-notes" },
Call: { c: "var(--orc-green)", bg: "var(--orc-green-bg)", ic: "ti-phone" },
Appointment: { c: "var(--orc-purple)", bg: "var(--orc-purple-bg)", ic: "ti-calendar" },
Task: { c: "var(--orc-amber)", bg: "var(--orc-amber-bg)", ic: "ti-checkbox" },
};
const ORC_TDS_RATE = 0.02; // (-)TDS @ 2%
frappe.pages['orc-lists'].on_page_load = function (wrapper) {
new orclistspage(wrapper);
};
frappe.pages['orc-lists'].on_page_show = function (wrapper) {
const pageWrapper = wrapper || $(".page")[0] || document.body;
$("body").attr("data-route", "orc-lists");
ensureorclistsAssets();
bindorclistsModalCloseHandlers();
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
if (!frappe.orc_lists_page || frappe.orc_lists_page.wrapper !== pageWrapper) {
frappe.orc_lists_page = new orclistspage(pageWrapper);
}
frappe.orc_lists_page.render();
});
});
};
function ensureorclistsAssets() {
if (!document.querySelector('link[data-orc-lists-fonts="1"]')) {
const link = document.createElement("link");
link.rel = "stylesheet";
link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
link.setAttribute("data-orc-lists-fonts", "1");
document.head.appendChild(link);
}
if (!document.querySelector('link[data-orc-lists-tabler-icons="1"]')) {
const tabler = document.createElement("link");
tabler.rel = "stylesheet";
tabler.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css";
tabler.setAttribute("data-orc-lists-tabler-icons", "1");
document.head.appendChild(tabler);
}
}
let orclistsModalCloseHandlersBound = false;
/**
Attaches global click and keyboard (Escape) handlers to close any open
Bootstrap modals or Frappe msgprint dialogs that appear on this page.
Guards against double-binding with the `orclistsModalCloseHandlersBound` flag.
/
function bindorclistsModalCloseHandlers() {
if (orclistsModalCloseHandlersBound) return;
orclistsModalCloseHandlersBound = true;
$(document)
.off("click.msgprintclose")
.on("click.msgprintclose", ".msgprint-dialog .btn-modal-close, .msgprint-dialog .modal-header .close, .msgprint-dialog .btn-close, .msgprint-dialog [data-dismiss='modal']", function (e) {
e.preventDefault();
e.stopPropagation();
if (frappe.msg_dialog && typeof frappe.msg_dialog.hide === "function") {
frappe.msg_dialog.hide();
return;
}
const $dialog = $(this).closest(".msgprint-dialog");
$dialog.remove();
$(".modal-backdrop").remove();
});
$(document)
.off("click.orclistsModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']")
.on("click.orclistsModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']", function (e) {
e.preventDefault();
e.stopPropagation();
const $modal = $(this).closest(".modal");
if ($modal.length && $modal.modal) {
$modal.modal("hide");
} else if ($modal.length) {
$modal.removeClass("show").hide();
}
$(".modal-backdrop").remove();
});
document.addEventListener("keydown", function (event) {
if (event.key !== "Escape") return;
const visibleModal = $(".modal.show:visible, .modal:visible").last();
if (!visibleModal.length) return;
if (visibleModal.modal) {
visibleModal.modal("hide");
} else {
visibleModal.removeClass("show").hide();
}
$(".modal-backdrop").remove();
}, true);
}
class orclistspage {
constructor(wrapper) {
this.wrapper = wrapper;
this.page = frappe.ui.make_app_page({
parent: wrapper,
title: "",
single_column: true,
});
}
// ======================================================================
// Setup
// ======================================================================
render() {
const waitForContent = () => {
const $content = $("#support-page-content");
if (!$content.length) {
setTimeout(waitForContent, 50);
return;
}
$content.empty().html(frappe.render_template("orc_lists", {}));
this.$content = $content;
this.initState();
this.bindEvents();
this.loadFormMeta();
this.fetchList(true);
this.setActiveSidebar();
const ro = frappe.route_options;
if (ro && ro.name) {
frappe.route_options = null;
this.openDetail(ro.name);
}
};
waitForContent();
}
initState() {
this.list = {
rows: [],
total: 0,
pageSize: 20,
search: "",
filters: { status: "", company: "", sales_partner: "" },
sortField: "modified",
sortDir: "desc",
selected: new Set(),
optionsLoaded: false,
};
this.listDirty = false;
this.detail = null;
this.currentName = null;
this.tab = "activity";
this.actFilter = "All";
this.form = { name: null, items: [], ctrls: {}, dirty: false, loading: false };
this.formMeta = { status: Object.keys(ORC_STATUS_STYLE), commission_type: ["Unit Rate"] };
this.mentions = {};
}
call(method, args) {
return frappe.call({ method: `${ORC_API}.${method}`, args: args || {} }).then((r) => r.message);
}
esc(v) {
return frappe.utils.escape_html(v == null ? "" : String(v));
}
fmtINR(n) {
return format_currency(n || 0, "INR");
}
fileSize(bytes) {
const b = Number(bytes) || 0;
if (b >= 1048576) return `${(b / 1048576).toFixed(1)} MB`;
if (b >= 1024) return `${Math.round(b / 1024)} KB`;
return `${b} B`;
}
toast(message, indicator) {
frappe.show_alert({ message, indicator: indicator || "green" });
}
badge(status) {
const s = ORC_STATUS_STYLE[status] || ORC_STATUS_STYLE["Open"];
return `<span class="orc-badge" style="background:${s.bg};color:${s.c};">${this.esc(status || "—")}</span>`;
}
when(v) {
if (!v) return "";
try {
return frappe.datetime.str_to_user(v);
} catch (e) {
return String(v);
}
}
showView(name) {
this.$content.find(".orc-view").removeClass("orc-active");
this.$content.find(`#orc-view-${name}`).addClass("orc-active");
this.closePops();
window.scrollTo(0, 0);
}
loadFormMeta() {
this.call("get_form_meta").then((m) => {
if (!m) return;
if (m.status && m.status.length) this.formMeta.status = m.status;
if (m.commission_type && m.commission_type.length) this.formMeta.commission_type = m.commission_type;
});
}
// ======================================================================
// Events (delegated once per render)
// ======================================================================
bindEvents() {
const $c = this.$content;
$c.off(".orc");
// ---- list
let searchTimer = null;
$c.on("input.orc", "#orc-search-input", (e) => {
clearTimeout(searchTimer);
const v = $(e.currentTarget).val();
searchTimer = setTimeout(() => {
this.list.search = (v || "").trim();
this.fetchList(true);
}, 300);
});
$c.on("click.orc", "#orc-new-btn", () => this.openForm(null));
$c.on("click.orc", "[data-pop]", (e) => this.togglePop($(e.currentTarget).data("pop"), e));
$c.on("click.orc", ".orc-pop, .od-mention-list", (e) => e.stopPropagation());
$c.on("click.orc", "#orc-filter-apply", () => this.applyFilters());
$c.on("click.orc", "#orc-filter-clear", () => this.clearFilters());
$c.on("click.orc", ".orc-chip button", (e) => this.removeFilter($(e.currentTarget).data("key")));
$c.on("click.orc", "#orc-saved-save", () => this.saveFilter());
$c.on("click.orc", ".orc-saved-item", (e) => this.useSaved(Number($(e.currentTarget).data("idx"))));
$c.on("click.orc", ".orc-saved-del", (e) => {
e.stopPropagation();
this.deleteSaved(Number($(e.currentTarget).data("idx")));
});
$c.on("click.orc", ".orc-table thead th[data-sort]", (e) => this.setSort($(e.currentTarget).data("sort")));
$c.on("click.orc", ".orc-pg", (e) => this.setPageSize(Number($(e.currentTarget).data("size"))));
$c.on("click.orc", "#orc-loadmore", () => this.fetchList(false));
$c.on("click.orc", "#orc-table-body tr[data-name]", (e) => this.openDetail($(e.currentTarget).data("name")));
$c.on("click.orc", "#orc-table-body .orc-c-cb", (e) => e.stopPropagation());
$c.on("change.orc", "#orc-table-body .orc-cb", (e) => {
const name = $(e.currentTarget).data("name");
if (e.currentTarget.checked) this.list.selected.add(name);
else this.list.selected.delete(name);
this.renderListMeta();
});
$c.on("change.orc", "#orc-cb-all", (e) => {
const on = e.currentTarget.checked;
this.list.rows.forEach((r) => (on ? this.list.selected.add(r.name) : this.list.selected.delete(r.name)));
this.renderRows();
});
// ---- detail
$c.on("click.orc", "#orc-d-back", () => this.backToList());
$c.on("click.orc", "#orc-d-copy", () => {
frappe.utils.copy_to_clipboard(this.currentName);
});
$c.on("click.orc", "#orc-d-edit", () => this.openForm(this.currentName));
$c.on("click.orc", "[data-open-orc]", (e) => this.openDetail($(e.currentTarget).data("open-orc")));
$c.on("click.orc", "[data-open-opp]", (e) => this.routeTo("Opportunity", [$(e.currentTarget).data("open-opp")]));
$c.on("click.orc", ".od-menu-i[data-conn]", (e) => this.openConnection(Number($(e.currentTarget).data("conn"))));
$c.on("click.orc", ".od-menu-i[data-action]", (e) => this.applyWorkflow($(e.currentTarget).data("action")));
$c.on("click.orc", ".od-menu-i[data-status]", (e) => this.changeStatus($(e.currentTarget).data("status")));
$c.on("click.orc", ".od-tab", (e) => this.setTab($(e.currentTarget).data("tab")));
$c.on("click.orc", ".od-seg button", (e) => this.setActFilter($(e.currentTarget).data("f")));
$c.on("click.orc", ".od-add button", (e) => this.addActivity($(e.currentTarget).data("add")));
$c.on("click.orc", "[data-complete]", (e) => {
const $el = $(e.currentTarget);
this.completeActivity($el.data("kind"), $el.data("complete"));
});
$c.on("click.orc", "#od-comment-btn", () => this.addComment());
$c.on("input.orc", "#od-comment-input", () => this.onMentionInput());
$c.on("keydown.orc", "#od-comment-input", (e) => this.onMentionKey(e));
$c.on("click.orc", ".od-mention-i", (e) => this.pickMention($(e.currentTarget).data("user"), $(e.currentTarget).data("full")));
$c.on("click.orc", "#od-attach-btn", () => this.addAttachment());
// ---- form
$c.on("click.orc", "#orc-f-back, #orc-f-discard", () => this.discardForm());
$c.on("click.orc", "#orc-f-save", () => this.saveForm());
$c.on("click.orc", "#orc-add-row", () => this.addItemRow());
$c.on("click.orc", ".orc-row-del", (e) => this.removeItemRow(Number($(e.currentTarget).data("idx"))));
$c.on("input.orc", ".orc-row-qty, .orc-row-rate", (e) => {
const $i = $(e.currentTarget);
const it = this.form.items[Number($i.data("idx"))];
if (!it) return;
it[$i.hasClass("orc-row-qty") ? "qty" : "rate_value"] = Number($i.val()) || 0;
$i.closest("tr").find(".orc-row-amt").text(this.fmtINR(this.calcAmount(it)));
this.form.dirty = true;
this.recalcTotals();
});
$c.on("change.orc", ".orc-row-ctype", (e) => {
const $i = $(e.currentTarget);
const it = this.form.items[Number($i.data("idx"))];
if (!it) return;
it.commission_type = $i.val();
this.form.dirty = true;
$i.closest("tr").find(".orc-row-amt").text(this.fmtINR(this.calcAmount(it)));
this.recalcTotals();
});
// ---- document-level (bound once)
$(document).off("click.orcLists").on("click.orcLists", () => this.closePops());
$(document).off("keydown.orcLists").on("keydown.orcLists", (e) => {
if (e.key !== "Escape") return;
if ($(".modal.show:visible").length) return;
if (!this.$content || !$("body").is("[data-route='orc-lists']")) return;
if (this.$content.find("#orc-view-detail").hasClass("orc-active")) this.backToList();
});
}
closePops() {
if (!this.$content) return;
this.$content.find(".orc-pop").removeClass("orc-open");
}
togglePop(name, e) {
e.stopPropagation();
const $pop = this.$content.find(`#orc-pop-${name}`);
const wasOpen = $pop.hasClass("orc-open");
this.closePops();
if (wasOpen) return;
if (name === "filter") {
this.$content.find("#orc-filter-status").val(this.list.filters.status);
this.$content.find("#orc-filter-company").val(this.list.filters.company);
this.$content.find("#orc-filter-partner").val(this.list.filters.sales_partner);
} else if (name === "saved") {
this.renderSaved();
}
$pop.addClass("orc-open");
}
// ======================================================================
// LIST
// ======================================================================
fetchList(reset) {
const L = this.list;
const start = reset ? 0 : L.rows.length;
if (reset) this.$content.find("#orc-loading").show();
this.$content.find("#orc-loadmore").prop("disabled", true);
return this.call("get_list_data", {
search: L.search,
filters: L.filters,
start,
page_length: L.pageSize,
order_by: `${L.sortField} ${L.sortDir}`,
}).then((res) => {
res = res || { rows: [], total: 0 };
L.rows = reset ? res.rows || [] : L.rows.concat(res.rows || []);
L.total = res.total || 0;
if (res.options && !L.optionsLoaded) this.fillFilterOptions(res.options);
this.listDirty = false;
this.renderRows();
}).catch((err) => {
console.error("ORC List fetch failed", err);
}).finally(() => {
this.$content.find("#orc-loading").hide();
});
}
fillFilterOptions(opts) {
const fill = (sel, values) => {
const $s = this.$content.find(sel);
$s.find("option:not(:first)").remove();
(values || []).forEach((v) => $s.append(`<option value="${this.esc(v)}">${this.esc(v)}</option>`));
};
fill("#orc-filter-status", opts.status);
fill("#orc-filter-company", opts.company);
fill("#orc-filter-partner", opts.sales_partner);
this.list.optionsLoaded = true;
}
renderRows() {
const L = this.list;
const $body = this.$content.find("#orc-table-body");
$body.html(L.rows.map((r) => `
<tr data-name="${this.esc(r.name)}">
<td class="orc-c-cb"><input type="checkbox" class="orc-cb" data-name="${this.esc(r.name)}" ${L.selected.has(r.name) ? "checked" : ""}></td>
<td><div class="orc-id">${this.esc(r.name)}</div><div class="orc-sub">${this.esc(r.opportunity_id || "—")}</div></td>
<td>${this.esc(r.customer_name || "—")}</td>
<td>${this.esc(r.sales_partner || "—")}</td>
<td>${this.esc(r.company || "—")}</td>
<td>${this.badge(r.status)}</td>
<td style="text-align:right;" class="orc-amt">${this.fmtINR(r.grand_total)}</td>
</tr>`).join(""));
this.$content.find("#orc-empty").toggle(L.rows.length === 0);
this.$content.find(".orc-table thead th[data-sort]").each((i, th) => {
const $th = $(th);
$th.find(".orc-sort").remove();
if ($th.data("sort") === L.sortField) {
$th.append(`<i class="ti ${L.sortDir === "asc" ? "ti-arrow-up" : "ti-arrow-down"} orc-sort"></i>`);
}
});
this.renderListMeta();
this.renderFilterState();
}
renderListMeta() {
const L = this.list;
const sel = L.selected.size ? ` · ${L.selected.size} selected` : "";
this.$content.find("#orc-count").text(`${L.rows.length} of ${L.total}${sel}`);
this.$content.find("#orc-loadmore").prop("disabled", L.rows.length >= L.total);
this.$content.find("#orc-cb-all").prop("checked", L.rows.length > 0 && L.rows.every((r) => L.selected.has(r.name)));
}
renderFilterState() {
const labels = { status: "Status", company: "Company", sales_partner: "Sales Partner" };
const f = this.list.filters;
const active = Object.keys(labels).filter((k) => f[k]);
this.$content.find("#orc-filter-dot").text(active.length);
this.$content.find("#orc-filter-btn").toggleClass("orc-has", active.length > 0);
this.$content.find("#orc-chips").html(active.map((k) =>
`<span class="orc-chip">${labels[k]}: ${this.esc(f[k])}<button data-key="${k}">×</button></span>`
).join(""));
}
setSort(field) {
const L = this.list;
if (L.sortField === field) L.sortDir = L.sortDir === "asc" ? "desc" : "asc";
else { L.sortField = field; L.sortDir = field === "grand_total" ? "desc" : "asc"; }
this.fetchList(true);
}
setPageSize(n) {
this.list.pageSize = n;
this.$content.find(".orc-pg").each((i, b) => $(b).toggleClass("orc-on", Number($(b).data("size")) === n));
this.fetchList(true);
}
applyFilters() {
this.list.filters = {
status: this.$content.find("#orc-filter-status").val() || "",
company: this.$content.find("#orc-filter-company").val() || "",
sales_partner: this.$content.find("#orc-filter-partner").val() || "",
};
this.closePops();
this.fetchList(true);
}
clearFilters() {
this.list.filters = { status: "", company: "", sales_partner: "" };
this.closePops();
this.fetchList(true);
}
removeFilter(key) {
this.list.filters[key] = "";
this.fetchList(true);
}
// ---- saved filters (kept per user in this browser)
savedKey() {
return `orc_lists_saved_filters_${frappe.session.user}`;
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
this.$content.find("#orc-saved-list").html(saved.length ? saved.map((s, i) => {
const n = Object.values(s.f || {}).filter(Boolean).length;
return `<div class="orc-saved-item" data-idx="${i}"><span>${this.esc(s.name)}</span><small>${n} filter${n === 1 ? "" : "s"}</small><i class="ti ti-x orc-saved-del" data-idx="${i}"></i></div>`;
}).join("") : `<div class="orc-sub" style="padding:4px 2px 8px;">${__("No saved filters yet.")}</div>`);
}
saveFilter() {
const name = (this.$content.find("#orc-saved-name").val() || "").trim();
if (!name) return this.toast(__("Give the filter a name"), "orange");
if (!Object.values(this.list.filters).some(Boolean)) return this.toast(__("Apply a filter first, then save it"), "orange");
const saved = this.getSaved();
saved.push({ name, f: Object.assign({}, this.list.filters) });
this.setSaved(saved);
this.$content.find("#orc-saved-name").val("");
this.renderSaved();
this.toast(__("Saved "{0}"", [name]));
}
useSaved(idx) {
const s = this.getSaved()[idx];
if (!s) return;
this.list.filters = Object.assign({ status: "", company: "", sales_partner: "" }, s.f);
this.closePops();
this.fetchList(true);
}
deleteSaved(idx) {
const saved = this.getSaved();
saved.splice(idx, 1);
this.setSaved(saved);
this.renderSaved();
}
backToList() {
this.showView("list");
if (this.listDirty) this.fetchList(true);
}
// ======================================================================
// DETAIL
// ======================================================================
openDetail(name) {
if (!name) return;
this.currentName = name;
this.showView("detail");
this.$content.find("#orc-d-id, #orc-d-crumb").text(name);
this.$content.find("#orc-d-sub").html(`<span>${__("Loading…")}</span>`);
return this.call("get_doc_detail", { name }).then((res) => {
if (!res) return;
this.detail = res;
this.renderDetail();
}).catch(() => this.backToList());
}
reloadDetail() {
this.listDirty = true;
return this.openDetail(this.currentName);
}
renderDetail() {
const d = this.detail;
const doc = d.doc;
const $c = this.$content;
const kv = (label, val, cls, attr) =>
`<div class="od-kv-row"><span>${label}</span><span class="${cls || ""}" ${attr || ""}>${this.esc(val || "—")}</span></div>`;
// header
$c.find("#orc-d-id, #orc-d-crumb").text(doc.name);
$c.find("#orc-d-status").replaceWith($(this.badge(doc.status)).attr("id", "orc-d-status"));
$c.find("#orc-d-wf").text(doc.workflow_state || __("No workflow state"));
$c.find("#orc-d-sub").html(`
<span>${__("Customer")} <b>${this.esc(doc.customer_name || "—")}</b></span>
<span>${__("Partner")} <b>${this.esc(doc.sales_partner || "—")}</b></span>
<span>${__("Company")} <b>${this.esc(doc.company || "—")}</b></span>`);
const canEdit = d.can_write && doc.docstatus === 0;
$c.find("#orc-d-edit").toggleClass("orc-disabled", !canEdit)
.attr("title", canEdit ? "" : __("Submitted or no write permission"));
// party + reference
$c.find("#orc-d-party").html(
kv(__("Customer"), doc.customer_name) +
kv(__("PAN Number"), doc.pan_number, "od-mono") +
kv(__("Account Holder"), doc.account_holder) +
kv(__("Contact Person"), doc.contact_person)
);
$c.find("#orc-d-ref").html(
kv(__("Opportunity"), doc.opportunity_id, doc.opportunity_id ? "od-link od-mono" : "",
doc.opportunity_id ? `data-open-opp="${this.esc(doc.opportunity_id)}"` : "") +
kv(__("Sales Partner"), doc.sales_partner) +
kv(__("Company"), doc.company) +
(doc.amended_from
? kv(__("Amended From"), doc.amended_from, "od-link od-mono", `data-open-orc="${this.esc(doc.amended_from)}"`)
: "")
);
// items
const items = doc.items || [];
$c.find("#orc-d-itemmeta").text(`${items.length} item${items.length === 1 ? "" : "s"} · Qty ${doc.total_qty || 0}`);
$c.find("#orc-d-items").html(items.length ? items.map((i) => `
<tr>
<td><span class="od-chip" title="${this.esc(i.item_code)}">${this.esc(i.item_code)}</span><div class="orc-sub">${this.esc(i.item_name || "")}</div></td>
<td class="orc-num">${flt(i.qty)}</td>
<td class="orc-num">${format_number(i.rate_value || 0)}</td>
<td>${this.esc(i.commission_type || "—")}</td>
<td class="orc-num"><b>${this.fmtINR(i.amount)}</b></td>
</tr>`).join("") : `<tr><td colspan="5" class="od-empty">${__("No items")}</td></tr>`);
// summary
const balNum = parseFloat(doc.balance_amount);
const balClear = !isNaN(balNum) && balNum === 0;
const balText = isNaN(balNum) ? (doc.balance_amount || "—") : this.fmtINR(balNum);
$c.find("#orc-d-totals").html(`
<div class="od-sum-label">${__("Grand Total")}</div>
<div class="od-sum-big">${this.fmtINR(doc.grand_total)}</div>
<div class="od-sum-note">${__("After TDS deduction")}</div>
<div class="od-sum-rows">
<div class="od-sum-row"><span>${__("Total Qty")}</span><b>${flt(doc.total_qty)}</b></div>
<div class="od-sum-row"><span>${__("Sub Total")}</span><b>${this.fmtINR(doc.sub_total)}</b></div>
<div class="od-sum-row od-neg"><span>(-) TDS @ 2%</span><b>− ${this.fmtINR(doc.tds_tax)}</b></div>
</div>
<div class="od-bal ${balClear ? "od-clear" : "od-due"}">
<span>${__("Balance")}</span><span>${balClear ? __("Settled") : this.esc(balText)}</span>
</div>`);
// progress
const flow = ["Open", "Approved", "Waiting For Payment", "Payout", "Closed"];
const idx = flow.indexOf(doc.status);
$c.find("#orc-d-steps").html(doc.status === "Duplicate"
? `<div class="od-step od-dup"><i class="od-n">!</i>${__("Marked as duplicate")}</div>`
: flow.map((s, i) => {
const cls = i < idx ? "od-done" : i === idx ? "od-now" : "";
return `<div class="od-step ${cls}"><i class="od-n">${i < idx ? "✓" : i + 1}</i>${s}</div>`;
}).join(""));
this.renderConnections();
this.renderWorkflowMenu();
this.renderActivity();
}
// ---- connections
renderConnections() {
const conns = this.detail.connections || [];
this.$content.find("#orc-pop-conn").html(`<div class="od-menu-h">${__("Linked documents")}</div>` +
conns.map((c, i) => `
<div class="od-menu-i ${c.count ? "" : "od-off"}" data-conn="${i}">
<span>${this.esc(c.label)}</span><small>${c.count}</small>
</div>`).join(""));
}
openConnection(i) {
const c = (this.detail.connections || [])[i];
if (!c || !c.count) return;
this.closePops();
if (c.doctype === "ORC List" && c.names.length === 1) return this.openDetail(c.names[0]);
this.routeTo(c.doctype, c.names, c.filter_field, c.filter_value);
}
routeTo(doctype, names, filterField, filterValue) {
const page = ORC_ROUTES[doctype];
if (!page) return frappe.set_route("Form", doctype, names[0]);
if (names.length === 1) frappe.route_options = { name: names[0] };
else if (filterField) frappe.route_options = { [filterField]: filterValue };
frappe.set_route(page);
}
// ---- workflow + status
renderWorkflowMenu() {
const doc = this.detail.doc;
const tr = this.detail.transitions || [];
const statuses = (this.formMeta.status || []).filter((s) => s !== doc.status);
const canWrite = this.detail.can_write;
this.$content.find("#orc-pop-wf").html(
`<div class="od-menu-h">${__("Workflow")} · ${this.esc(doc.workflow_state || "—")}</div>` +
(tr.length
? tr.map((t) => `
<div class="od-menu-i ${/reject|cancel|duplicate/i.test(t.action) ? "od-danger" : ""}" data-action="${this.esc(t.action)}">
<span>${this.esc(t.action)}</span><small>→ ${this.esc(t.next_state)}</small>
</div>`).join("")
: `<div class="od-menu-empty">${__("No workflow actions for you at this stage.")}</div>`) +
(canWrite
? `<div class="od-menu-h" style="margin-top:6px;">${__("Set status")}</div>` +
statuses.map((s) => `<div class="od-menu-i" data-status="${this.esc(s)}"><span>${this.esc(s)}</span></div>`).join("")
: "")
);
}
applyWorkflow(action) {
this.closePops();
frappe.confirm(__("Apply <b>{0}</b> on {1}?", [this.esc(action), this.esc(this.currentName)]), () => {
this.call("apply_workflow_action", { name: this.currentName, action }).then((r) => {
this.toast(__("{0} → {1}", [action, (r && r.workflow_state) || ""]));
this.reloadDetail();
});
});
}
changeStatus(status) {
this.closePops();
this.call("set_status", { name: this.currentName, status }).then(() => {
this.toast(__("Status changed to {0}", [status]));
this.reloadDetail();
});
}
// ---- activity
renderActivity() {
const a = (this.detail && this.detail.activity) || { feed: [], comments: [], files: [], audit: [] };
const $c = this.$content;
$c.find("#od-cnt-activity").text(a.feed.length);
$c.find("#od-cnt-comments").text(a.comments.length);
$c.find("#od-cnt-attachments").text(a.files.length);
$c.find("#od-cnt-audit").text(a.audit.length);
const feed = a.feed.filter((e) => this.actFilter === "All" || e.status === this.actFilter);
$c.find("#od-feed").html(feed.length ? feed.map((e) => {
const s = ORC_ACT_STYLE[e.type] || ORC_ACT_STYLE.Note;
const canComplete = e.status === "Scheduled" && (e.kind === "ToDo" || e.kind === "Event");
return `
<div class="od-ev">
<div class="od-ev-ic" style="background:${s.bg};color:${s.c};"><i class="ti ${s.ic}"></i></div>
<div class="od-ev-body">
<div class="od-ev-top"><span class="od-ev-title">${this.esc(e.title)}</span><span class="od-ev-time">${this.esc(this.when(e.when))}</span></div>
${e.text ? `<div class="od-ev-text">${this.esc(e.text)}</div>` : ""}
<div class="od-ev-foot">
<span style="color:${s.c};">${e.type}</span>${e.who ? ` · <span>${this.esc(e.who)}</span>` : ""}
<span class="od-pill ${e.status === "Completed" ? "od-cmp" : "od-sch"}">${e.status}</span>
${canComplete ? `<span class="od-ev-act" data-kind="${e.kind}" data-complete="${this.esc(e.id)}">${__("Mark completed")}</span>` : ""}
</div>
</div>
</div>`;
}).join("") : `<div class="od-empty">${__("No activity yet.")}</div>`);
$c.find("#od-comments").html(a.comments.length ? a.comments.map((cm) => `
<div class="od-ev">
<div class="od-ev-ic" style="background:var(--orc-gray-bg);color:var(--orc-gray);">${this.esc((cm.who || "?").charAt(0))}</div>
<div class="od-ev-body">
<div class="od-ev-top"><span class="od-ev-title">${this.esc(cm.who)}</span><span class="od-ev-time">${this.esc(this.when(cm.when))}</span></div>
<div class="od-ev-text">${frappe.dom.remove_script_and_style(cm.content || "")}</div>
</div>
</div>`).join("") : `<div class="od-empty">${__("No comments yet.")}</div>`);
$c.find("#od-files").html(a.files.length ? a.files.map((f) => `
<a class="od-file" href="${this.esc(f.file_url)}" target="_blank" rel="noopener">
<div class="od-file-ic">${this.esc(((f.file_name || "").split(".").pop() || "").toUpperCase().slice(0, 4))}</div>
<div style="flex:1;min-width:0;"><b>${this.esc(f.file_name)}</b>
<span class="orc-sub">${f.file_size ? this.fileSize(f.file_size) + " · " : ""}${this.esc(f.who)} · ${this.esc(this.when(f.creation))}</span></div>
</a>`).join("") : `<div class="od-empty">${__("No attachments.")}</div>`);
$c.find("#od-audit").html(a.audit.length ? a.audit.map((x) => `
<div class="od-ev">
<div class="od-ev-ic" style="background:var(--orc-accent-light);color:var(--orc-accent-dark);"><i class="ti ti-history"></i></div>
<div class="od-ev-body">
<div class="od-ev-top"><span class="od-ev-title">${this.esc(x.text)}</span><span class="od-ev-time">${this.esc(this.when(x.when))}</span></div>
${x.detail ? `<div class="od-ev-text">${this.esc(x.detail)}</div>` : ""}
<div class="od-ev-foot">${__("by")} ${this.esc(x.who)}</div>
</div>
</div>`).join("") : `<div class="od-empty">${__("No audit entries yet.")}</div>`);
$c.find(".od-tab").each((i, b) => $(b).toggleClass("od-on", $(b).data("tab") === this.tab));
$c.find(".od-pane").each((i, p) => $(p).toggleClass("od-on", p.id === `od-pane-${this.tab}`));
$c.find(".od-seg button").each((i, b) => $(b).toggleClass("od-on", $(b).data("f") === this.actFilter));
}
setActivity(activity) {
if (activity && this.detail) this.detail.activity = activity;
this.renderActivity();
}
setTab(tab) {
this.tab = tab;
this.renderActivity();
}
setActFilter(f) {
this.actFilter = f;
this.renderActivity();
}
addActivity(type) {
const fields = [
{ fieldname: "subject", fieldtype: "Data", label: __("Subject"), reqd: 1,
default: type === "Call" ? __("Call with {0}", [this.detail.doc.sales_partner || this.detail.doc.customer_name || ""]) : "" },
{ fieldname: "description", fieldtype: "Small Text", label: __("Details") },
];
if (type === "Appointment") fields.push({ fieldname: "date", fieldtype: "Datetime", label: __("Starts On"), reqd: 1 });
if (type === "Task") fields.push({ fieldname: "date", fieldtype: "Date", label: __("Due Date") });
const dlg = new frappe.ui.Dialog({
title: __("New {0}", [type]),
fields,
primary_action_label: __("Add"),
primary_action: (v) => {
this.call("add_activity", {
name: this.currentName, activity_type: type,
subject: v.subject, description: v.description, date: v.date,
}).then((act) => {
dlg.hide();
this.toast(__("{0} added", [type]));
this.setActivity(act);
});
},
});
dlg.show();
}
completeActivity(kind, id) {
this.call("complete_activity", { name: this.currentName, kind, activity_id: id }).then((act) => this.setActivity(act));
}
// ---- comments with @mention
onMentionInput() {
const ta = this.$content.find("#od-comment-input")[0];
const before = ta.value.slice(0, ta.selectionStart);
const m = before.match(/(^|\s)@([\w.])$/);
const $list = this.$content.find("#od-mention-list");
if (!m) return $list.removeClass("orc-open");
clearTimeout(this._mentionTimer);
this._mentionTimer = setTimeout(() => {
this.call("search_users", { txt: m[2] }).then((users) => {
users = users || [];
if (!users.length) return $list.removeClass("orc-open");
$list.html(users.map((u, i) => `
<div class="od-mention-i ${i === 0 ? "od-on" : ""}" data-user="${this.esc(u.name)}" data-full="${this.esc(u.full_name || u.name)}">
${this.esc(u.full_name || u.name)}<small>${this.esc(u.name)}</small>
</div>`).join("")).addClass("orc-open");
});
}, 200);
}
onMentionKey(e) {
const $list = this.$content.find("#od-mention-list");
if (!$list.hasClass("orc-open")) {
if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) this.addComment();
return;
}
const $items = $list.find(".od-mention-i");
let i = $items.index($items.filter(".od-on"));
if (e.key === "ArrowDown" || e.key === "ArrowUp") {
e.preventDefault();
i = (i + (e.key === "ArrowDown" ? 1 : -1) + $items.length) % $items.length;
$items.removeClass("od-on").eq(i).addClass("od-on");
} else if (e.key === "Enter" || e.key === "Tab") {
e.preventDefault();
const $on = $items.eq(Math.max(i, 0));
this.pickMention($on.data("user"), $on.data("full"));
} else if (e.key === "Escape") {
e.stopPropagation();
$list.removeClass("orc-open");
}
}
pickMention(user, full) {
const ta = this.$content.find("#od-comment-input")[0];
const pos = ta.selectionStart;
const before = ta.value.slice(0, pos).replace(/@([\w.])$/, `@${full} `);
ta.value = before + ta.value.slice(pos);
ta.focus();
ta.selectionStart = ta.selectionEnd = before.length;
this.mentions[full] = user;
this.$content.find("#od-mention-list").removeClass("orc-open");
}
addComment() {
const $ta = this.$content.find("#od-comment-input");
const text = ($ta.val() || "").trim();
if (!text) return this.toast(__("Write a comment first"), "orange");
let html = this.esc(text).replace(/
/g, "<br>");
Object.keys(this.mentions).forEach((full) => {
const token = this.esc(`@${full}`);
if (!html.includes(token)) return;
const span = `<span class="mention" data-id="${this.esc(this.mentions[full])}" data-value="${this.esc(full)}" data-denotation-char="@"><span><span class="ql-mention-denotation-char">@</span>${this.esc(full)}</span></span>`;
html = html.split(token).join(span);
});
this.call("add_comment", { name: this.currentName, content: `<p>${html}</p>` }).then((act) => {
$ta.val("");
this.mentions = {};
this.setActivity(act);
});
}
// ---- attachments
addAttachment() {
new frappe.ui.FileUploader({
doctype: "ORC List",
docname: this.currentName,
folder: "Home/Attachments",
on_success: (file) => {
this.call("log_attachment", { name: this.currentName, file_name: file.file_name }).then((act) => {
this.toast(__("{0} attached", [file.file_name]));
this.setActivity(act);
});
},
});
}
// ======================================================================
// NEW / EDIT FORM
// ======================================================================
fieldDefs() {
const customerQuery = () => {
const cust = this.form.ctrls.customer_name && this.form.ctrls.customer_name.get_value();
return cust
? { query: "frappe.contacts.doctype.contact.contact.contact_query", filters: { link_doctype: "Customer", link_name: cust } }
: {};
};
return {
sales_partner: { fieldtype: "Link", options: "Sales Partner", label: __("Sales Partner") },
company: { fieldtype: "Link", options: "Company", label: __("Company"), reqd: 1 },
account_holder: { fieldtype: "Link", options: "Contact", label: __("Account Holder"), get_query: customerQuery },
status: { fieldtype: "Select", options: (this.formMeta.status || []).join("
"), label: __("Status") },
contact_person: { fieldtype: "Link", options: "Contact", label: __("Contact Person"), get_query: customerQuery },
customer_name: { fieldtype: "Link", options: "Customer", label: __("Customer Name"), reqd: 1 },
opportunity_id: {
fieldtype: "Link", options: "Opportunity", label: __("Opportunity ID"),
onchange: () => this.onOpportunityChange(),
},
pan_number: { fieldtype: "Data", label: __("PAN Number"), length: 10 },
balance_amount: { fieldtype: "Data", label: __("Balance Amount"), placeholder: __("Defaults to Grand Total") },
};
}
openForm(name, prefill) {
if (name && (!this.detail || this.detail.doc.name !== name)) {
return this.openDetail(name).then(() => this.openForm(name, prefill));
}
const doc = name ? this.detail.doc : Object.assign({
status: (this.formMeta.status || [])[0] || "Open",
company: frappe.defaults.get_user_default("Company"),
}, prefill || {});
this.form = { name: name || null, items: [], ctrls: {}, dirty: false, loading: true };
this.showView("form");
this.$content.find("#orc-f-title").text(name ? __("Edit {0}", [name]) : __("New ORC"));
this.$content.find("#orc-f-crumb").text(name || __("New ORC"));
// header controls
const defs = this.fieldDefs();
const pending = [];
this.$content.find("#orc-view-form [data-ctrl]").each((i, el) => {
const fieldname = $(el).data("ctrl");
const df = Object.assign({ fieldname }, defs[fieldname]);
const userChange = df.onchange;
df.onchange = () => {
if (this.form.loading) return;
this.form.dirty = true;
$(el).removeClass("orc-invalid");
if (userChange) userChange();
};
$(el).empty().removeClass("orc-invalid");
const ctrl = frappe.ui.form.make_control({ df, parent: $(el), render_input: true });
ctrl.refresh();
this.form.ctrls[fieldname] = ctrl;
if (doc[fieldname] != null && doc[fieldname] !== "") pending.push(ctrl.set_value(doc[fieldname]));
});
// items
this.form.items = (doc.items && doc.items.length ? doc.items : [{}]).map((i) => ({
item_code: i.item_code || "",
item_name: i.item_name || "",
qty: i.qty != null ? flt(i.qty) : 1,
rate_value: flt(i.rate_value),
commission_type: i.commission_type || (this.formMeta.commission_type || [])[0] || "Unit Rate",
}));
this.renderItemRows();
this.recalcTotals();
Promise.all(pending).finally(() => {
setTimeout(() => { this.form.loading = false; }, 50);
});
}
onOpportunityChange() {
const opp = this.form.ctrls.opportunity_id.get_value();
if (!opp) return;
frappe.db.get_value("Opportunity", opp, ["party_name", "opportunity_from", "company"]).then((r) => {
const v = (r && r.message) || {};
if (v.opportunity_from === "Customer" && v.party_name && !this.form.ctrls.customer_name.get_value()) {
this.form.ctrls.customer_name.set_value(v.party_name);
}
if (v.company && !this.form.ctrls.company.get_value()) this.form.ctrls.company.set_value(v.company);
});
}
calcAmount(it) {
// Commission Amount = Qty × Rate / Value. Keep in sync with _commission_amount() in orc_lists.py.
return (Number(it.qty) || 0) * (Number(it.rate_value) || 0);
}
renderItemRows() {
const $body = this.$content.find("#orc-item-rows").empty();
const types = this.formMeta.commission_type || ["Unit Rate"];
this.form.items.forEach((it, idx) => {
const $tr = $(`
<tr>
<td><div class="orc-item-ctrl"></div><div class="orc-item-name">${this.esc(it.item_name || "")}</div></td>
<td><input class="orc-num orc-row-qty" type="number" min="0" step="1" data-idx="${idx}" value="${it.qty}"></td>
<td><input class="orc-num orc-row-rate" type="number" min="0" step="0.01" data-idx="${idx}" value="${it.rate_value}"></td>
<td><select class="orc-row-ctype" data-idx="${idx}">
${types.map((t) => `<option ${t === it.commission_type ? "selected" : ""}>${this.esc(t)}</option>`).join("")}
</select></td>
<td class="orc-row-amt">${this.fmtINR(this.calcAmount(it))}</td>
<td><button class="orc-row-del" data-idx="${idx}" title="${__("Remove row")}"><i class="ti ti-x"></i></button></td>
</tr>`);
$body.append($tr);
const ctrl = frappe.ui.form.make_control({
df: {
fieldtype: "Link", options: "Item", fieldname: "item_code", placeholder: __("Item code"),
onchange: () => {
const v = ctrl.get_value();
if (v === it.item_code) return;
it.item_code = v || "";
this.form.dirty = true;
if (!v) {
it.item_name = "";
$tr.find(".orc-item-name").text("");
return;
}
frappe.db.get_value("Item", v, "item_name").then((r) => {
it.item_name = (r && r.message && r.message.item_name) || "";
$tr.find(".orc-item-name").text(it.item_name);
});
},
},
parent: $tr.find(".orc-item-ctrl"),
only_input: true,
render_input: true,
});
ctrl.refresh();
if (it.item_code) ctrl.$input.val(it.item_code);
});
}
addItemRow() {
this.form.items.push({
item_code: "", item_name: "", qty: 1, rate_value: 0,
commission_type: (this.formMeta.commission_type || [])[0] || "Unit Rate",
});
this.form.dirty = true;
this.renderItemRows();
this.recalcTotals();
}
removeItemRow(idx) {
if (this.form.items.length === 1) return this.toast(__("At least one item row is required"), "orange");
this.form.items.splice(idx, 1);
this.form.dirty = true;
this.renderItemRows();
this.recalcTotals();
}
recalcTotals() {
const items = this.form.items;
const totalQty = items.reduce((s, i) => s + (Number(i.qty) || 0), 0);
const sub = items.reduce((s, i) => s + this.calcAmount(i), 0);
const tds = Math.round(sub * ORC_TDS_RATE * 100) / 100;
const grand = Math.round((sub - tds) * 100) / 100;
const $c = this.$content;
$c.find("#f-total_qty").val(totalQty);
$c.find("#f-sub_total").val(sub.toFixed(2));
$c.find("#f-tds_tax").val(tds.toFixed(2));
$c.find("#f-grand_total").val(grand.toFixed(2));
return { totalQty, sub, tds, grand };
}
saveForm() {
const ctrls = this.form.ctrls;
const val = (f) => (ctrls[f] ? ctrls[f].get_value() : "") || "";
let ok = true;
["customer_name", "company"].forEach((f) => {
if (!val(f)) {
ok = false;
this.$content.find(`[data-ctrl="${f}"]`).addClass("orc-invalid");
}
});
if (!ok) return this.toast(__("Customer Name and Company are required"), "red");
const items = this.form.items.filter((i) => i.item_code);
if (!items.length) return this.toast(__("Add at least one item"), "red");
const data = { name: this.form.name, items };
["sales_partner", "account_holder", "contact_person", "opportunity_id", "company",
"status", "customer_name", "pan_number", "balance_amount"].forEach((f) => { data[f] = val(f); });
const $btn = this.$content.find("#orc-f-save").prop("disabled", true);
this.call("save_orc", { data }).then((name) => {
this.toast(this.form.name ? __("{0} updated", [name]) : __("{0} created", [name]));
this.form.dirty = false;
this.listDirty = true;
this.detail = null;
this.openDetail(name);
}).finally(() => $btn.prop("disabled", false));
}
discardForm() {
const leave = () => {
this.form.dirty = false;
if (this.form.name) this.openDetail(this.form.name);
else this.backToList();
};
if (!this.form.dirty) return leave();
frappe.confirm(__("Discard unsaved changes?"), leave);
}
// ======================================================================
// Sidebar
// ======================================================================
setActiveSidebar() {
const route = frappe.get_route();
const baseRoute = route[0]; // "orc-lists"
// Reset states
$(".side-nav-link").removeClass("active-menu");
$(".side-nav-item").removeClass("active-menu-item");
$(".menu-parent").removeClass("active");
// Use data-page for reliable matching
$(".side-nav-link[data-page]").each(function () {
const linkPage = $(this).data("page");
if (!linkPage) return;
if (linkPage === baseRoute) {
$(this).addClass("active-menu");
const $item = $(this).closest(".side-nav-item");
$item.addClass("active-menu-item");
const $parent = $(this).closest(".menu-parent");
if ($parent.length) {
$parent.addClass("active");
$parent.closest(".sub-menu").each((idx, el) => {
const $ancestor = $(el).closest(".menu-parent");
if ($ancestor.length) {
$ancestor.addClass("active");
}
});
}
}
});
if (window.syncSupportSidebarArrows) {
window.syncSupportSidebarArrows();
}
}
}
