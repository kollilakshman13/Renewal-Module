// ============================================================================
// ORC Lists page (route: orc-list-v3) — List / Detail / New-Edit form
// Markup: orc_list_v3.html (frappe.templates["orc_lists"])
// Styles: orc_list_v3.css (scoped under .orc-wrap)
// Server: orc_list_v3.py (whitelisted methods below)
// ============================================================================
// Change this if your app's module folder is named differently.
const ORC_API = "renewal_module.custom_module.page.orc_list_v3.orc_list_v3";
// Pages that the Connections menu opens.
const ORC_ROUTES = {
"Opportunity": "opp-list-v3",
"Quotation": "quote-list",
"Customer Order Form": "cof-list-v3",
"ORC List": "orc-list-v3",
"Journal Entry": "List/Journal Entry",
};
const ORC_STATUS_STYLE = {
"Open": { c: "var(--orc-blue)", bg: "var(--orc-blue-bg)" },
"Approved": { c: "var(--orc-green)", bg: "var(--orc-green-bg)" },
"Waiting For Payment": { c: "var(--orc-amber)", bg: "var(--orc-amber-bg)" },
"Payout": { c: "var(--orc-purple)", bg: "var(--orc-purple-bg)" },
"Closed": { c: "var(--orc-gray)", bg: "var(--orc-gray-bg)" },
"Duplicate": { c: "var(--orc-red)", bg: "var(--orc-red-bg)" },
};
// KPI cards above the list. f = the filter a click applies (same as KPI_CARD_FILTERS in orc_list_v3.py).
const ORC_KPI_CARDS = [
{ key: "total", label: "Total Commission", bg: "#eef2ff", c: "#1d2b86", f: ["!=", "Duplicate"], val: "commission", sub: (k) => `before TDS · ${orcCount(k.count)}` },
{ key: "net", label: "Net Payable", bg: "#f0f9ff", c: "#0369a1", f: ["!=", "Duplicate"], val: "net", sub: (k) => `after ${orcShortINR(k.tds)} TDS` },
{ key: "open", label: "Pending Approval", bg: "#f5f0ff", c: "#6d28d9", f: ["in", ["Open"]], val: "open_net", sub: (k) => `${orcCount(k.open_count)} waiting` },
{ key: "pay", label: "To Be Paid", bg: "#fff4e6", c: "#c2410c", f: ["in", ["Approved", "Waiting For Payment", "Payout"]], val: "pay_net", sub: (k) => `${orcCount(k.pay_count)} approved, not paid` },
{ key: "paid", label: "Paid", bg: "#ecfdf5", c: "#065f46", f: ["in", ["Closed"]], val: "paid_net", sub: (k) => `${orcCount(k.paid_count)} settled` },
];
const orcCount = (n) => `${n || 0} ${n === 1 ? "ORC" : "ORCs"}`;
const orcShortINR = (n) => {
	n = flt(n);
	const a = Math.abs(n);
	if (a >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
	if (a >= 1e5) return `₹${(n / 1e5).toFixed(2)} L`;
	return `₹${Math.round(n).toLocaleString("en-IN")}`;
};
const ORC_ACT_STYLE = {
Note: { c: "var(--orc-blue)", bg: "var(--orc-blue-bg)", ic: "ti-notes" },
Call: { c: "var(--orc-green)", bg: "var(--orc-green-bg)", ic: "ti-phone" },
Appointment: { c: "var(--orc-purple)", bg: "var(--orc-purple-bg)", ic: "ti-calendar" },
Task: { c: "var(--orc-amber)", bg: "var(--orc-amber-bg)", ic: "ti-checkbox" },
};
const ORC_TDS_RATE = 0.02; // (-)TDS @ 2%
frappe.pages['orc-list-v3'].on_page_load = function (wrapper) {
	frappe.orc_list_v3_page = new orclistv3page(wrapper);
};
frappe.pages['orc-list-v3'].on_page_show = function (wrapper) {
const pageWrapper = wrapper || $(".page")[0] || document.body;
$("body").attr("data-route", "orc-list-v3");
ensureorclistv3Assets();
bindorclistv3ModalCloseHandlers();
	bindorclistv3RouterHandler();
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
if (!frappe.orc_list_v3_page || frappe.orc_list_v3_page.wrapper !== pageWrapper) {
frappe.orc_list_v3_page = new orclistv3page(pageWrapper);
}
frappe.orc_list_v3_page.render();
});
});
};
function ensureorclistv3Assets() {
if (!document.querySelector('link[data-orc-list-v3-fonts="1"]')) {
const link = document.createElement("link");
link.rel = "stylesheet";
link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
link.setAttribute("data-orc-list-v3-fonts", "1");
document.head.appendChild(link);
}
if (!document.querySelector('link[data-orc-list-v3-tabler-icons="1"]')) {
const tabler = document.createElement("link");
tabler.rel = "stylesheet";
tabler.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css";
tabler.setAttribute("data-orc-list-v3-tabler-icons", "1");
document.head.appendChild(tabler);
}
}
let orclistv3ModalCloseHandlersBound = false;
/**
 * Attaches global click and keyboard (Escape) handlers to close any open
 * Bootstrap modals or Frappe msgprint dialogs that appear on this page.
 * Guards against double-binding with the `orclistv3ModalCloseHandlersBound` flag.
 */
function bindorclistv3ModalCloseHandlers() {
if (orclistv3ModalCloseHandlersBound) return;
orclistv3ModalCloseHandlersBound = true;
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
.off("click.orclistv3ModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']")
.on("click.orclistv3ModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']", function (e) {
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

let orclistv3RouterBound = false;
function bindorclistv3RouterHandler() {
	if (orclistv3RouterBound) return;
	orclistv3RouterBound = true;

	if (frappe.router && frappe.router.on) {
		frappe.router.on("change", () => {
			const route = frappe.get_route();
			if (route && route[0] === "orc-list-v3" && frappe.orc_list_v3_page) {
				frappe.orc_list_v3_page.setActiveSidebar();
				if (frappe.orc_list_v3_page.$content && frappe.orc_list_v3_page.$content.find(".orc-wrap").length) {
					frappe.orc_list_v3_page.handleRoute();
				}
			}
		});
	}

	$(window).off("popstate.orcFilterSync").on("popstate.orcFilterSync", () => {
		const route = (frappe.get_route && frappe.get_route()) || [];
		if (route[0] === "orc-list-v3" && frappe.orc_list_v3_page) {
			if (frappe.orc_list_v3_page.$content && frappe.orc_list_v3_page.$content.find(".orc-wrap").length) {
				frappe.orc_list_v3_page.handleRoute();
			}
		}
	});
}

class orclistv3page {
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
		if ($content.find(".orc-wrap").length) {
			this.$content = $content;
			this.setActiveSidebar();
			this.handleRoute();
			return;
		}
		$content.empty().html(frappe.render_template("orc_list_v3", {}));
		this.$content = $content;
		this.initState();
		this.bindEvents();
		this.loadFormMeta();
		this.setupResponsiveMode();
		this.setActiveSidebar();

		const ro = frappe.route_options;
		if (ro && ro.name) {
			const targetName = ro.name;
			frappe.route_options = null;
			frappe.set_route("orc-list-v3", targetName);
			this.handleRoute();
			return;
		}
		this.handleRoute();
	};
	waitForContent();
}

getRouteParams() {
	const route = (frappe.get_route && frappe.get_route()) || [];
	if (route[0] !== "orc-list-v3") return null;

	const p1 = route[1] ? decodeURIComponent(route[1]).trim() : "";
	const p2 = route[2] ? decodeURIComponent(route[2]).trim() : "";

	if (!p1 || p1 === "list") {
		return { view: "list", name: null };
	}
	if (p1 === "new") {
		return { view: "form", name: null };
	}
	if (p1 === "edit" && p2) {
		return { view: "form", name: p2 };
	}
	if (p2 === "edit" && p1) {
		return { view: "form", name: p1 };
	}
	if (p1 === "detail" && p2) {
		return { view: "detail", name: p2 };
	}
	return { view: "detail", name: p1 };
}

async handleRoute() {
	if (!this.$content || !this.$content.length) return;
	const params = this.getRouteParams();
	if (!params) return;

	const routeKey = params.view + ":" + (params.name || "") + ":" + (window.location.search || "");
	const now = Date.now();
	const hasRouteOpts = Boolean(frappe.route_options && Object.keys(frappe.route_options).length);
	if (!hasRouteOpts && this._lastLoadedRouteKey === routeKey && (now - (this._lastLoadTime || 0)) < 400) {
		return;
	}
	this._lastLoadedRouteKey = routeKey;
	this._lastLoadTime = now;

	if (params.view === "list") {
		this.showView("list");
		await this.applyUrlFilters();
		if (this.listDirty || !this.list || !this.list.rows || !this.list.rows.length) {
			this.fetchList(true);
		} else {
			this.renderRows();
			this.renderListMeta();
		}
		return;
	}

	if (params.view === "form") {
		await this.openForm(params.name);
		return;
	}

	if (params.view === "detail") {
		await this.openDetail(params.name);
		return;
	}
}

setupResponsiveMode() {
	const updateSize = (w) => {
		if (!this.$content || !this.$content.length) return;
		const $root = this.$content.find(".orc-wrap");
		if (!$root.length) return;
		const width = w || $root.width() || $(window).width() || 1200;
		let mode = "desktop";
		if (width < 768) {
			mode = "mobile";
		} else if (width < 1100) {
			mode = "tablet";
		}
		$root.attr("data-win-mode", mode);
		$root.toggleClass("orc-win-mobile", mode === "mobile");
		$root.toggleClass("orc-win-tablet", mode === "tablet");
		$root.toggleClass("orc-win-desktop", mode === "desktop");
	};
	this.updateResponsiveMode = updateSize;

	if (window.ResizeObserver) {
		const $root = this.$content.find(".orc-wrap");
		if ($root.length) {
			this.resizeObserver = new ResizeObserver((entries) => {
				for (let entry of entries) {
					const width = entry.contentRect ? entry.contentRect.width : $(entry.target).width();
					updateSize(width);
				}
			});
			this.resizeObserver.observe($root[0]);
		}
	}

	$(window).off("resize.orcwin").on("resize.orcwin", () => updateSize());
	updateSize();
}
initState() {
	this._listState = null;
	this.list = this.listState();
	this.dynamicStatuses = [];
	this.listDirty = false;
	this.detail = null;
	this.currentName = null;
	this.editingItemIdx = null;
	this.tab = "activity";
	this.actFilter = "All";
	this.form = { name: null, items: [], ctrls: {}, dirty: false, loading: false };
	this.formMeta = { status: Object.keys(ORC_STATUS_STYLE), commission_type: ["Unit Rate", "Value"] };
	this.mentions = {};
}

listState() {
	if (!this._listState) {
		let restored = {};
		try {
			restored = JSON.parse(sessionStorage.getItem("orc_list_v3_state") || localStorage.getItem("orc_list_v3_state") || "{}");
		} catch (e) { }
		this._listState = {
			rows: [],
			total: 0,
			pageSize: 20,
			sortField: "modified",
			sortDir: "desc",
			selected: new Set(),
			ids: Array.isArray(restored.ids) ? restored.ids : [],
			custs: Array.isArray(restored.custs) ? restored.custs : [],
			partners: Array.isArray(restored.partners) ? restored.partners : [],
			status: restored.status || "All",
			card: ORC_KPI_CARDS.some((c) => c.key === restored.card) ? restored.card : null,
			kpis: null,
			adv: Array.isArray(restored.adv) ? restored.adv : [],
			advLabels: Array.isArray(restored.advLabels) ? restored.advLabels : [],
			custLabel: restored.custLabel || {},
			partnerLabel: restored.partnerLabel || {},
			activeSaved: restored.activeSaved || null,
			activeSig: null,
			page: Number(restored.page) || 1,
		};
	}
	this.list = this._listState;
	return this._listState;
}

saveListState(updateUrl = true) {
	try {
		const L = this.listState();
		const data = {
			ids: L.ids,
			custs: L.custs,
			partners: L.partners,
			status: L.status,
			card: L.card,
			adv: L.adv,
			advLabels: L.advLabels,
			custLabel: L.custLabel,
			partnerLabel: L.partnerLabel,
			activeSaved: L.activeSaved || null,
			page: L.page || 1,
			pageSize: L.pageSize || 20,
		};
		sessionStorage.setItem("orc_list_v3_state", JSON.stringify(data));
		localStorage.setItem("orc_list_v3_state", JSON.stringify(data));
		if (updateUrl) {
			this.updateUrlWithFilters();
		}
	} catch (e) { }
}

updateUrlWithFilters() {
	try {
		const route = (frappe.get_route && frappe.get_route()) || [];
		if (route[0] !== "orc-list-v3") return;
		if (route[1] && route[1] !== "list") return;
		if (this.$content && (this.$content.find("#orc-view-detail").hasClass("orc-active") || this.$content.find("#orc-view-form").hasClass("orc-active"))) {
			return;
		}

		const L = this.listState();
		const newUrl = new URL(window.location.href);

		if (L.ids && L.ids.length) {
			newUrl.searchParams.set("id", L.ids.map(encodeURIComponent).join(","));
		} else {
			newUrl.searchParams.delete("id");
		}

		if (L.custs && L.custs.length) {
			newUrl.searchParams.set("customer", L.custs.map(encodeURIComponent).join(","));
		} else {
			newUrl.searchParams.delete("customer");
		}

		if (L.partners && L.partners.length) {
			newUrl.searchParams.set("sales_partner", L.partners.map(encodeURIComponent).join(","));
		} else {
			newUrl.searchParams.delete("sales_partner");
		}

		if (L.status && L.status !== "All") {
			newUrl.searchParams.set("status", L.status);
		} else {
			newUrl.searchParams.delete("status");
		}

		if (L.card) {
			newUrl.searchParams.set("card", L.card);
		} else {
			newUrl.searchParams.delete("card");
		}

		if (L.adv && L.adv.length) {
			const standardAdvFilters = L.adv.map(c => {
				if (c.length >= 4) return [c[0] || "ORC List", c[1], c[2], c[3]];
				return ["ORC List", c[0], c[1], c[2]];
			});
			newUrl.searchParams.set("filters", JSON.stringify(standardAdvFilters));
		} else {
			newUrl.searchParams.delete("filters");
		}

		if (L.page && L.page > 1) {
			newUrl.searchParams.set("page", L.page);
		} else {
			newUrl.searchParams.delete("page");
		}

		window.history.replaceState({}, "", newUrl.toString());
	} catch (err) {
		console.error("Failed to update URL with filters:", err);
	}
}

async applyUrlFilters() {
	const params = new URLSearchParams(window.location.search);
	const hasFilterParams = params.has("filters") || params.has("customer") || params.has("party_name") || params.has("customer_name") || params.has("id") || params.has("name") || params.has("sales_partner") || params.has("partner") || params.has("status") || params.has("card") || params.has("page");

	const L = this.listState();

	if (hasFilterParams) {
		L.ids = [];
		L.custs = [];
		L.partners = [];
		L.status = "All";
		L.card = ORC_KPI_CARDS.some((c) => c.key === params.get("card")) ? params.get("card") : null;
		L.adv = [];
		L.advLabels = [];
		L.page = 1;

		const pageRaw = params.get("page");
		if (pageRaw && !isNaN(+pageRaw) && +pageRaw > 0) {
			L.page = +pageRaw;
		}

		const idRaw = params.get("id") || params.get("name") || "";
		if (idRaw) {
			L.ids = idRaw.split(",").map(i => {
				try { return decodeURIComponent(i.trim()); } catch (e) { return i.trim(); }
			}).filter(Boolean);
		}

		const customerRaw = params.get("customer") || params.get("customer_name") || params.get("party_name") || "";
		if (customerRaw) {
			L.custs = customerRaw.split(",").map(c => {
				try { return decodeURIComponent(c.trim()); } catch (e) { return c.trim(); }
			}).filter(Boolean);
		}

		const partnerRaw = params.get("sales_partner") || params.get("partner") || "";
		if (partnerRaw) {
			L.partners = partnerRaw.split(",").map(p => {
				try { return decodeURIComponent(p.trim()); } catch (e) { return p.trim(); }
			}).filter(Boolean);
		}

		const statusRaw = params.get("status") || "";
		if (statusRaw) {
			try { L.status = decodeURIComponent(statusRaw).trim() || "All"; } catch (e) { L.status = statusRaw.trim() || "All"; }
		}

		const filtersRaw = params.get("filters") || "";
		if (filtersRaw) {
			let parsed = null;
			try {
				parsed = JSON.parse(filtersRaw);
			} catch (e1) {
				try {
					parsed = JSON.parse(decodeURIComponent(filtersRaw));
				} catch (e2) { }
			}

			if (parsed && Array.isArray(parsed)) {
				const fields = await this.advFieldList().catch(() => []);
				const getFieldObj = (dt, fn) => {
					return (fields || []).find(f => (f.doctype === dt && f.fieldname === fn) || f.fieldname === fn || f.key === fn);
				};

				parsed.forEach(c => {
					if (!c) return;
					let dt = "ORC List", fn = "", op = "=", val = "";
					if (Array.isArray(c)) {
						if (c.length >= 4) {
							dt = c[0] || "ORC List";
							fn = c[1];
							op = c[2] || "=";
							val = c[3];
						} else if (c.length === 3) {
							fn = c[0];
							op = c[1] || "=";
							val = c[2];
						} else if (c.length === 2) {
							fn = c[0];
							op = "=";
							val = c[1];
						}
					} else if (typeof c === "object") {
						dt = c.doctype || "ORC List";
						fn = c.fieldname || "";
						op = c.operator || "=";
						val = c.value;
					}

					if (!fn) return;
					const opLower = String(op).toLowerCase().trim();
					let cleanVal = val;
					if (typeof cleanVal === "string") cleanVal = cleanVal.trim();

					if ((fn === "customer_name" || fn === "customer" || fn === "party_name") && (opLower === "=" || opLower === "in" || opLower === "equals" || opLower === "==")) {
						const arr = Array.isArray(cleanVal) ? cleanVal : [cleanVal];
						arr.forEach(item => {
							const s = String(item || "").trim();
							if (s && !L.custs.includes(s)) L.custs.push(s);
						});
					} else if ((fn === "sales_partner" || fn === "partner") && (opLower === "=" || opLower === "in" || opLower === "equals" || opLower === "==")) {
						const arr = Array.isArray(cleanVal) ? cleanVal : [cleanVal];
						arr.forEach(item => {
							const s = String(item || "").trim();
							if (s && !L.partners.includes(s)) L.partners.push(s);
						});
					} else if ((fn === "name" || fn === "id") && (opLower === "=" || opLower === "in" || opLower === "equals" || opLower === "==")) {
						const arr = Array.isArray(cleanVal) ? cleanVal : [cleanVal];
						arr.forEach(item => {
							const s = String(item || "").trim();
							if (s && !L.ids.includes(s)) L.ids.push(s);
						});
					} else if (fn === "status" && (opLower === "=" || opLower === "equals" || opLower === "==")) {
						L.status = Array.isArray(cleanVal) ? cleanVal[0] : cleanVal;
					} else {
						const key = dt && dt !== "ORC List" ? `${dt}:${fn}` : fn;
						const f = getFieldObj(dt, fn) || { label: fn, fieldtype: "Data" };
						let displayVal = cleanVal;
						if (Array.isArray(cleanVal)) {
							displayVal = cleanVal.join(opLower === "between" ? " - " : ", ");
						}
						L.adv.push([dt || "ORC List", fn, op, cleanVal, key]);
						L.advLabels.push([`${f.label || fn} ${op}`, String(displayVal)]);
					}
				});
			}
		}

		if (L.custs.length) {
			const missing = L.custs.filter(v => !L.custLabel[v]);
			if (missing.length) {
				try {
					const custs = await frappe.db.get_list("Customer", {
						fields: ["name", "customer_name"],
						filters: { name: ["in", missing] },
						limit: missing.length,
					});
					custs.forEach(c => { L.custLabel[c.name] = c.customer_name || c.name; });
				} catch (e) { }
			}
		}

		if (L.partners.length) {
			const missing = L.partners.filter(v => !L.partnerLabel[v]);
			if (missing.length) {
				try {
					const parts = await frappe.db.get_list("Sales Partner", {
						fields: ["name", "partner_name"],
						filters: { name: ["in", missing] },
						limit: missing.length,
					});
					parts.forEach(p => { L.partnerLabel[p.name] = p.partner_name || p.name; });
				} catch (e) { }
			}
		}

		this.saveListState(false);
	}
}

listFilters() {
	const L = this.listState(), f = [];
	if (L.ids && L.ids.length) f.push(["ORC List", "name", "in", L.ids]);
	if (L.custs && L.custs.length) f.push(["ORC List", "customer_name", "in", L.custs]);
	if (L.partners && L.partners.length) f.push(["ORC List", "sales_partner", "in", L.partners]);
	if (L.status && L.status !== "All") f.push(["ORC List", "status", "=", L.status]);
	const card = ORC_KPI_CARDS.find((c) => c.key === L.card);
	if (card) f.push(["ORC List", "status", card.f[0], card.f[1]]);
	(L.adv || []).forEach((c) => {
		if (c.length >= 4) {
			f.push([c[0], c[1], c[2], c[3]]);
		} else {
			f.push(["ORC List", c[0], c[1], c[2]]);
		}
	});
	return f;
}

async loadSavedFilters(force) {
	if (this.savedFilters && !force) return this.savedFilters;
	this.savedFilters = await frappe.db.get_list("List Filter", {
		fields: ["name", "filter_name", "for_user", "filters"],
		filters: { reference_doctype: "ORC List" },
		or_filters: [["for_user", "=", frappe.session.user], ["for_user", "is", "not set"]],
		order_by: "filter_name asc",
		limit: 100,
	}).catch(() => []);
	return this.savedFilters;
}

call(method, args) {
	if (frappe.xcall) {
		return frappe.xcall(`${ORC_API}.${method}`, args || {});
	}
	return new Promise((resolve, reject) => {
		frappe.call({
			method: `${ORC_API}.${method}`,
			args: args || {},
			callback: (r) => resolve(r ? r.message : null),
			error: (err) => reject(err),
		});
	});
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
	this.closePopups(false);
	if (this.updateResponsiveMode) this.updateResponsiveMode();
	window.scrollTo(0, 0);
}

loadFormMeta() {
	if (this._formMetaPromise) return this._formMetaPromise;
	this._formMetaPromise = this.call("get_form_meta").then((m) => {
		if (!m) return;
		if (m.status && m.status.length) this.formMeta.status = m.status;
		if (m.commission_type && m.commission_type.length) this.formMeta.commission_type = m.commission_type;
		return m;
	});
	return this._formMetaPromise;
}

brandColor(b) {
	const PAL = [["#fff1f2", "#c81e3a"], ["#e0f2fe", "#0369a1"], ["#eef2ff", "#3730a3"], ["#ecfdf5", "#047857"], ["#fff7ed", "#c2410c"], ["#fdf4ff", "#a21caf"], ["#f0fdfa", "#0f766e"]];
	if (!b) return ["#f1f3f9", "#4b5270"];
	let h = 0;
	for (let i = 0; i < b.length; i++) h = (h * 31 + b.charCodeAt(i)) % 997;
	return PAL[h % PAL.length];
}

adjustPopupPosition($pop) {
	if (!$pop || !$pop.length) return;
	const $root = this.$content ? this.$content.find(".orc-wrap") : null;
	const rootW = ($root && $root.length) ? $root.width() : 0;
	const winW = rootW || $(window).width() || window.innerWidth || 1200;
	if (winW <= 768) {
		$pop.css({ left: "", right: "", "max-width": "", width: "" });
		return;
	}
	$pop.css({ left: "", right: "", "max-width": "" });

	const isAdv = $pop.hasClass("orc-adv");
	const isSv = $pop.hasClass("orc-sv");
	if (isSv) {
		$pop.css({ left: "auto", right: "0" });
		return;
	}
	const rect = $pop[0].getBoundingClientRect();
	if (rect.right > winW - 12) {
		$pop.css({ left: "auto", right: "0" });
	}
	const r2 = $pop[0].getBoundingClientRect();
	if (r2.left < 10) {
		const maxW = isAdv ? Math.min(500, winW - 20) : Math.min(320, winW - 20);
		$pop.css({ left: "0", right: "auto", "max-width": maxW + "px" });
	}
}

closePops() {
	this.closePopups(true);
}

closePopups(applyPending = true) {
	if (this._activePickClose) {
		const fn = this._activePickClose;
		this._activePickClose = null;
		fn(applyPending);
	}
	if (this.$content) {
		this.$content.find(".orc-fb .orc-pop").remove();
		this.$content.find(".od-actions .orc-pop").removeClass("is-open").hide();
	}
}

// ======================================================================
// Events (delegated once per render)
// ======================================================================
bindEvents() {
	const $c = this.$content;
	$c.off(".orc");

	// ---- list
	$c.on("click.orc", "#orc-refresh-list-btn", async (e) => {
		const $rBtn = $(e.currentTarget);
		if ($rBtn.hasClass("is-refreshing")) return;
		$rBtn.addClass("is-refreshing");
		try {
			await this.fetchList(true);
		} finally {
			$rBtn.removeClass("is-refreshing");
		}
	});
	$c.on("click.orc", "#orc-new-btn", () => {
		frappe.set_route("orc-list-v3", "new");
		this.handleRoute();
	});
	$c.on("click.orc", ".orc-table thead th[data-sort]", (e) => this.setSort($(e.currentTarget).data("sort")));
	$c.on("click.orc", "#orc-table-body tr[data-name]", (e) => {
		const name = $(e.currentTarget).data("name");
		if (name) {
			frappe.set_route("orc-list-v3", name);
			this.handleRoute();
		}
	});
	$c.on("click.orc", "#orc-table-body .orc-c-cb", (e) => e.stopPropagation());
	$c.on("change.orc", "#orc-table-body .orc-cb", (e) => {
		const name = $(e.currentTarget).data("name");
		if (e.currentTarget.checked) {
			this.list.selected.add(name);
			$(e.currentTarget).closest("tr").addClass("orc-row-selected");
		} else {
			this.list.selected.delete(name);
			$(e.currentTarget).closest("tr").removeClass("orc-row-selected");
		}
		this.renderListMeta();
	});
	$c.on("change.orc", "#orc-cb-all", (e) => {
		const on = e.currentTarget.checked;
		this.list.rows.forEach((r) => (on ? this.list.selected.add(r.name) : this.list.selected.delete(r.name)));
		this.renderRows();
	});

	// ---- detail
	$c.on("click.orc", "#orc-refresh-detail-btn", async (e) => {
		const $rBtn = $(e.currentTarget);
		if ($rBtn.hasClass("is-refreshing") || !this.currentName) return;
		$rBtn.addClass("is-refreshing");
		try {
			await this.reloadDetail();
		} finally {
			$rBtn.removeClass("is-refreshing");
		}
	});
	$c.on("click.orc", "#orc-d-back", () => this.backToList());
	$c.on("click.orc", "#orc-d-copy", () => {
		frappe.utils.copy_to_clipboard(this.currentName);
	});
	$c.on("click.orc", "[data-open-orc]", (e) => {
		e.preventDefault();
		const name = $(e.currentTarget).data("open-orc");
		if (name) {
			frappe.set_route("orc-list-v3", name);
			this.handleRoute();
		}
	});
	$c.on("click.orc", "[data-open-opp]", (e) => this.routeTo("Opportunity", [$(e.currentTarget).data("open-opp")]));
	$c.on("click.orc", ".od-actions [data-pop]", (e) => {
		if ($(e.target).closest(".orc-pop").length) return;
		e.stopPropagation();
		const $btn = $(e.currentTarget);
		const $pop = $btn.find(".orc-pop");
		const wasOpen = $pop.hasClass("is-open");
		this.closePopups(false);
		if (!wasOpen) {
			$pop.addClass("is-open").show();
		}
	});
	$c.on("click.orc", "[data-open-item]", (e) => {
		e.preventDefault();
		e.stopPropagation();
		this.closePopups(true);
		const code = $(e.currentTarget).data("open-item");
		if (code) {
			frappe.set_route("Form", "Item", code);
		}
	});
	$c.on("click.orc", ".od-menu-add-btn", (e) => {
		e.preventDefault();
		e.stopPropagation();
		const dt = $(e.currentTarget).data("add-doctype");
		if (dt === "Journal Entry") {
			this.createJournalEntry();
		}
	});
	$c.on("click.orc", ".od-menu-i[data-conn]", (e) => this.openConnection(Number($(e.currentTarget).data("conn"))));
	$c.on("click.orc", ".od-menu-i[data-action]", (e) => this.applyWorkflow($(e.currentTarget).data("action")));
	$c.on("click.orc", ".od-tab", (e) => this.setTab($(e.currentTarget).data("tab")));
	$c.on("click.orc", "#od-attach-btn", () => this.addAttachment());

	// ---- inline field editing
	$c.on("click.orc", ".od-kv-row .od-inline-edit-btn", (e) => {
		e.preventDefault();
		e.stopPropagation();
		const $row = $(e.currentTarget).closest(".od-kv-row");
		this.startInlineEditField($row);
	});
	$c.on("click.orc", ".od-kv-row .od-val-text.editable", (e) => {
		const $text = $(e.currentTarget);
		if ($text.hasClass("od-link") && $text.attr("data-open-opp")) {
			return; // allow opening opportunity link
		}
		e.preventDefault();
		e.stopPropagation();
		const $row = $text.closest(".od-kv-row");
		this.startInlineEditField($row);
	});
	$c.on("click.orc", ".od-kv-row .od-btn-cancel", (e) => {
		e.preventDefault();
		e.stopPropagation();
		const $row = $(e.currentTarget).closest(".od-kv-row");
		this.cancelInlineEditField($row);
	});
	$c.on("click.orc", ".od-kv-row .od-btn-save", (e) => {
		e.preventDefault();
		e.stopPropagation();
		const $row = $(e.currentTarget).closest(".od-kv-row");
		this.saveInlineEditField($row);
	});
	$c.on("keydown.orc", ".od-kv-row .od-inline-input", (e) => {
		if (e.key === "Enter") {
			e.preventDefault();
			const $row = $(e.currentTarget).closest(".od-kv-row");
			this.saveInlineEditField($row);
		} else if (e.key === "Escape") {
			e.preventDefault();
			const $row = $(e.currentTarget).closest(".od-kv-row");
			this.cancelInlineEditField($row);
		}
	});

	// ---- inline item row editing
	$c.on("click.orc", "#orc-d-add-item-btn", (e) => {
		e.preventDefault();
		if (!this.detail || !this.detail.doc) return;
		if (!this.detail.doc.items) this.detail.doc.items = [];
		const newIdx = this.detail.doc.items.length;
		this.detail.doc.items.push({
			item_code: "",
			item_name: "",
			qty: 1,
			rate_value: 0,
			commission_type: "Unit Rate",
			amount: 0,
			_is_new: true,
		});
		this.editingItemIdx = newIdx;
		this.renderDetailItems();
		setTimeout(() => {
			this.$content.find(`.od-item-editing[data-idx="${newIdx}"] .od-item-code-input`).focus();
		}, 50);
	});
	$c.on("click.orc", '[data-act="edit-item"]', (e) => {
		e.preventDefault();
		e.stopPropagation();
		const idx = Number($(e.currentTarget).data("idx"));
		this.editingItemIdx = idx;
		this.renderDetailItems();
	});
	$c.on("click.orc", '[data-act="cancel-item"]', (e) => {
		e.preventDefault();
		e.stopPropagation();
		const idx = Number($(e.currentTarget).data("idx"));
		const it = (this.detail.doc.items || [])[idx];
		if (it && it._is_new) {
			this.detail.doc.items.splice(idx, 1);
		}
		this.editingItemIdx = null;
		this.renderDetailItems();
	});
	$c.on("click.orc", '[data-act="save-item"]', (e) => {
		e.preventDefault();
		e.stopPropagation();
		const idx = Number($(e.currentTarget).data("idx"));
		const $tr = $(e.currentTarget).closest("tr");
		const item_code = ($tr.find(".od-item-code-input").val() || "").trim();
		const item_name = ($tr.find(".od-item-name-input").val() || "").trim();
		const qty = flt($tr.find(".od-item-qty-input").val()) || 0;
		const rate_value = flt($tr.find(".od-item-rate-input").val()) || 0;
		const commission_type = $tr.find(".od-item-ctype-input").val() || "Unit Rate";

		if (!item_code) {
			frappe.msgprint(__("Item Code is required"));
			return;
		}

		const items = this.detail.doc.items || [];
		if (items[idx]) {
			items[idx].item_code = item_code;
			items[idx].item_name = item_name;
			items[idx].qty = qty;
			items[idx].rate_value = rate_value;
			items[idx].commission_type = commission_type;
			delete items[idx]._is_new;
		}

		this.call("save_orc_items", {
			name: this.currentName,
			items: JSON.stringify(items),
		}).then((res) => {
			if (res) {
				this.editingItemIdx = null;
				this.detail = res;
				this.listDirty = true;
				this.renderDetail();
				this.toast(__("Items saved successfully"));
			}
		});
	});
	$c.on("click.orc", '[data-act="del-item"]', (e) => {
		e.preventDefault();
		e.stopPropagation();
		const idx = Number($(e.currentTarget).data("idx"));
		const items = this.detail.doc.items || [];
		const it = items[idx];
		if (!it) return;

		frappe.confirm(__("Delete item <b>{0}</b>?", [this.esc(it.item_code || "item")]), () => {
			items.splice(idx, 1);
			this.call("save_orc_items", {
				name: this.currentName,
				items: JSON.stringify(items),
			}).then((res) => {
				if (res) {
					this.editingItemIdx = null;
					this.detail = res;
					this.listDirty = true;
					this.renderDetail();
					this.toast(__("Item removed"));
				}
			});
		});
	});
	$c.on("input.orc", ".od-item-qty-input, .od-item-rate-input", (e) => {
		const $tr = $(e.currentTarget).closest("tr");
		const qty = flt($tr.find(".od-item-qty-input").val()) || 0;
		const rate = flt($tr.find(".od-item-rate-input").val()) || 0;
		const ctype = $tr.find(".od-item-ctype-input").val();
		const amt = ctype === "Percentage" ? qty * (rate / 100) : qty * rate;
		$tr.find(".od-item-live-amt").text(this.fmtINR(amt));
	});
	const updateDetailLiveAmt = ($tr) => {
		const qty = flt($tr.find(".od-item-qty-input").val()) || 0;
		const rateVal = flt($tr.find(".od-item-rate-input").val()) || 0;
		const ctype = $tr.find(".od-item-ctype-input").val() || "Unit Rate";
		const amt = ctype === "Percentage" ? qty * (rateVal / 100) : (ctype === "Value" ? rateVal : qty * rateVal);
		$tr.find(".od-item-live-amt").text(this.fmtINR(amt));
	};
	$c.on("change.orc", ".od-item-ctype-input", (e) => {
		updateDetailLiveAmt($(e.currentTarget).closest("tr"));
	});
	$c.on("input.orc", ".od-item-qty-input, .od-item-rate-input", (e) => {
		updateDetailLiveAmt($(e.currentTarget).closest("tr"));
	});

	// ---- form / wizard
	$c.on("click.orc", "#orc-f-back, #orc-f-discard, .orc-wiz-discard", () => this.discardForm());
	$c.on("click.orc", "#orc-f-save", () => this.saveForm());
	$c.on("click.orc", "#orc-add-row", () => this.addItemRow());
	$c.on("click.orc", ".orc-row-del", (e) => this.removeItemRow(Number($(e.currentTarget).data("idx"))));
	$c.on("click.orc", ".orc-wiz-next", (e) => {
		const nextStep = Number($(e.currentTarget).data("next"));
		this.goToWizardStep(nextStep);
	});
	$c.on("click.orc", ".orc-wiz-prev", (e) => {
		const prevStep = Number($(e.currentTarget).data("prev"));
		this.setWizardStep(prevStep);
	});
	$c.on("click.orc", ".orc-wizard-step", (e) => {
		const targetStep = Number($(e.currentTarget).data("step"));
		this.goToWizardStep(targetStep);
	});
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
	$(document).off("click.orcListV3").on("click.orcListV3", () => this.closePopups(true));
	$(document).off("keydown.orcListV3").on("keydown.orcListV3", (e) => {
		if (e.key !== "Escape") return;
		if ($(".modal.show:visible").length) return;
		if (!this.$content || !$("body").is("[data-route='orc-list-v3']")) return;
		if (this.$content.find("#orc-view-detail").hasClass("orc-active")) this.backToList();
	});
}

// ======================================================================
// LIST & FILTERS
// ======================================================================

renderListBar() {
	const L = this.listState();
	const $f = this.$content.find('[data-l="fbtns"]');
	if (!$f.length) return;
	const chev = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6l6 -6"></path></svg>`;
	const bd = (n) => (n ? `<span class="bd">${n}</span>` : "");
	$f.html(`
		<span class="orc-fb"><button class="orc-fbtn ${L.ids && L.ids.length ? "on" : ""}" data-pick="id"><span class="lbl">ID</span>${bd(L.ids ? L.ids.length : 0)}${chev}</button></span>
		<span class="orc-fb"><button class="orc-fbtn ${L.custs && L.custs.length ? "on" : ""}" data-pick="cust"><span class="lbl">Customer</span>${bd(L.custs ? L.custs.length : 0)}${chev}</button></span>
		<span class="orc-fb"><button class="orc-fbtn ${L.partners && L.partners.length ? "on" : ""}" data-pick="partner"><span class="lbl">Sales Partner</span>${bd(L.partners ? L.partners.length : 0)}${chev}</button></span>
		<span class="orc-fb"><button class="orc-fbtn ${L.status && L.status !== "All" ? "on" : ""}" data-pick="status"><span class="lbl">${(!L.status || L.status === "All") ? "Status" : "Status: " + frappe.utils.escape_html(L.status)}</span>${chev}</button></span>`);

	$f.off("click.orcf").on("click.orcf", "[data-pick]", (e) => {
		e.stopPropagation();
		const kind = $(e.currentTarget).data("pick");
		const $host = $(e.currentTarget).parent();
		const wasOpen = $host.find(".orc-pop").length;
		this.closePopups(true);
		if (!wasOpen) this.openListPick(kind, $host);
	});

	this.renderAdvButton();
}

async openListPick(kind, $host) {
	const esc = frappe.utils.escape_html, L = this.listState();
	const ini = (s) => (s || "?").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
	L.custLabel = L.custLabel || {};
	L.partnerLabel = L.partnerLabel || {};
	L.custMeta = L.custMeta || {};

	// Customers with their Account Manager and Territory (same search as the Opportunity list).
	// args: { txt } to search, or { names } to look up known customers.
	const fetchCustomers = async (args) => {
		const r = await frappe.call({
			method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.search_customers_for_list_filter",
			args,
		}).catch(() => null);
		const custs = (r && r.message) || [];
		custs.forEach((c) => { L.custLabel[c.v] = c.t; L.custMeta[c.v] = c; });
		return custs;
	};

	// ---- Status: single choice with dynamic counts
	if (kind === "status") {
		let statuses = this.dynamicStatuses;
		if (!statuses || !statuses.length) {
			try {
				const res = await this.call("get_list_data", { start: 0, page_length: 1 });
				if (res && res.statuses) {
					statuses = res.statuses;
					this.dynamicStatuses = statuses;
				}
			} catch (e) { }
		}
		statuses = (statuses || []).slice();
		const totalAll = statuses.reduce((t, s) => t + (s.count || 0), 0);
		const allOpt = { status: "All", color: "#c3c9de", count: totalAll };

		let opts = [];
		if (L.status && L.status !== "All") {
			let sel = statuses.filter(s => s.status === L.status);
			if (!sel.length) {
				const ST_COLS = {
					"Open": "#2563eb",
					"Approved": "#10b981",
					"Waiting For Payment": "#d97706",
					"Payout": "#8b5cf6",
					"Closed": "#64748b",
					"Duplicate": "#ef4444",
				};
				sel = [{ status: L.status, color: ST_COLS[L.status] || "#3b82f6", count: "" }];
			}
			const rest = statuses.filter(s => s.status !== L.status);
			opts = [allOpt, ...sel, ...rest];
		} else {
			opts = [allOpt, ...statuses];
		}

		const $p = $(`<span class="orc-pop orc-pop-status">${opts.map((s) => `
			<button class="op ${L.status === s.status ? "on" : ""}" data-st="${esc(s.status)}">
				<span class="dot" style="background:${s.color}"></span>
				<b>${s.status === "All" ? "All statuses" : esc(s.status)}</b>
				<span class="n">${s.count !== undefined ? s.count : ""}</span>
			</button>`).join("")}</span>`).appendTo($host);
		this.adjustPopupPosition($p);

		$p.on("click", (e) => e.stopPropagation());

		$p.on("click", "[data-st]", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const chosen = $(e.currentTarget).data("st");
			L.status = (chosen === L.status) ? "All" : chosen;
			L.card = null;
			L.page = 1;
			this.saveListState();
			$p.remove();
			this.fetchList(true);
		});
		return;
	}

	// ---- ID / Customer / Sales Partner: searchable multi-select
	const key = kind === "id" ? "ids" : kind === "cust" ? "custs" : "partners";
	const picked = (L[key] || []).map((v) => String(v));
	let isDirty = false;

	if (kind === "cust" && picked.length) {
		const missing = picked.filter(v => !L.custMeta[v]);
		if (missing.length) await fetchCustomers({ names: JSON.stringify(missing) });
	} else if (kind === "partner" && picked.length) {
		const missing = picked.filter(v => !L.partnerLabel[v]);
		if (missing.length) {
			const pts = await frappe.db.get_list("Sales Partner", {
				fields: ["name"],
				filters: { name: ["in", missing] },
				limit: missing.length,
			}).catch(() => []);
			pts.forEach(p => { L.partnerLabel[p.name] = p.name; });
		}
	}

	const placeholder = kind === "id" ? "Search ID or customer" : kind === "cust" ? "Search customer, manager, territory" : "Search sales partner";
	const $p = $(`<span class="orc-pop">
		<span class="q">
			<input placeholder="${placeholder}" autocomplete="off">
			<button class="orc-q-clear" type="button" style="display:none;" title="Clear search" aria-label="Clear search">×</button>
		</span>
		<span class="ls"><span class="none">Loading…</span></span>
		<span class="ft"><button class="clr">Clear</button><button class="ok">Done</button></span></span>`).appendTo($host);
	this.adjustPopupPosition($p);
	$p.on("click", (e) => e.stopPropagation());

	const search = async (q) => {
		let res = [];
		const qTrim = (q || "").trim();
		const qLower = qTrim.toLowerCase();

		if (kind === "id") {
			try {
				const r = await this.call("search_orc_ids", { txt: qTrim });
				res = r || [];
			} catch (e) {
				const rows = await frappe.db.get_list("ORC List", {
					fields: ["name", "customer_name", "opportunity_id"],
					or_filters: qTrim ? [["name", "like", `%${qTrim}%`], ["customer_name", "like", `%${qTrim}%`], ["opportunity_id", "like", `%${qTrim}%`]] : [],
					order_by: "modified desc", limit: 50,
				}).catch(() => []);
				res = rows.map((r) => ({ v: String(r.name), t: r.name, s: r.customer_name || r.opportunity_id || "" }));
			}
		} else if (kind === "cust") {
			res = await fetchCustomers({ txt: qTrim });
		} else if (kind === "partner") {
			res = await frappe.db.get_list("Sales Partner", {
				fields: ["name"],
				or_filters: qTrim ? [["name", "like", `%${qTrim}%`]] : [],
				order_by: "name asc", limit: 50,
			}).catch(() => []);
			res = res.map((r) => ({ v: String(r.name), t: r.name, s: "" }));
			res.forEach((r) => { L.partnerLabel[r.v] = r.t; });
		}

		picked.forEach((v) => {
			if (!res.some((r) => String(r.v) === String(v))) {
				const t = kind === "cust" ? (L.custLabel[v] || v) : kind === "partner" ? (L.partnerLabel[v] || v) : v;
				const meta = (kind === "cust" && L.custMeta[v]) || {};
				const s = meta.s || "";
				if (!qLower || [v, t, s].some((x) => String(x).toLowerCase().includes(qLower))) {
					res.push({ v: String(v), t, s, am: meta.am, territory: meta.territory });
				}
			}
		});

		const selectedItems = [];
		const unselectedItems = [];
		res.forEach((r) => {
			if (picked.includes(String(r.v))) {
				selectedItems.push(r);
			} else {
				unselectedItems.push(r);
			}
		});

		const sortFn = (a, b) => (a.t || "").localeCompare(b.t || "", undefined, { numeric: true, sensitivity: "base" });
		selectedItems.sort(sortFn);
		unselectedItems.sort(sortFn);

		draw(selectedItems.concat(unselectedItems));
	};

	const draw = (res) => {
		$p.find(".ls").html(res.length ? res.map((r) => {
			const on = picked.includes(String(r.v)), c = this.brandColor(r.t);
			const tip = [r.t, r.am && `Account Manager: ${r.am}`, r.territory && `Territory: ${r.territory}`].filter(Boolean).join(" · ");
			return `<button class="op ${on ? "on" : ""}" data-v="${esc(r.v)}" title="${esc(tip)}">
				<span class="orc-lck ${on ? "on" : ""}">${on ? "✓" : ""}</span>
				${kind === "cust" || kind === "partner" ? `<span class="av" style="background:${c[0]};color:${c[1]}">${esc(ini(r.t))}</span>` : ""}
				<span style="min-width:0;flex-grow:1"><b style="${kind === "id" ? "color:var(--orc-accent-dark)" : ""}">${esc(r.t)}</b>${r.s ? `<span class="s">${esc(r.s)}</span>` : ""}</span>
			</button>`;
		}).join("") : `<span class="none">No matches</span>`);
	};

	$p.on("click", "[data-v]", (e) => {
		e.preventDefault();
		e.stopPropagation();
		const v = String($(e.currentTarget).attr("data-v") || "");
		const i = picked.indexOf(v);
		if (i >= 0) {
			picked.splice(i, 1);
		} else {
			picked.push(v);
		}
		isDirty = true;
		const on = i < 0;
		$(e.currentTarget).toggleClass("on", on).find(".orc-lck").toggleClass("on", on).text(on ? "✓" : "");
	});

	const apply = () => {
		this._activePickClose = null;
		L[key] = picked.slice();
		L.page = 1;
		this.saveListState();
		$p.remove();
		this.fetchList(true);
	};

	this._activePickClose = (shouldApply) => {
		if (shouldApply && isDirty) {
			apply();
		} else {
			$p.remove();
		}
	};

	$p.find(".ok").on("click", (e) => {
		e.preventDefault();
		e.stopPropagation();
		apply();
	});

	$p.find(".clr").on("click", (e) => {
		e.preventDefault();
		e.stopPropagation();
		picked.length = 0;
		apply();
	});

	let t;
	const $qInp = $p.find(".q input");
	const $qClr = $p.find(".orc-q-clear");

	$qInp.on("input", (e) => {
		clearTimeout(t);
		const val = e.target.value;
		$qClr.toggle(Boolean(val && val.length > 0));
		const q = val.trim();
		t = setTimeout(() => search(q), 250);
	}).on("keydown", (e) => {
		if (e.key === "Enter") apply();
		else if (e.key === "Escape") {
			if ($qInp.val()) {
				e.stopPropagation();
				$qInp.val("");
				$qClr.hide();
				search("");
			}
		}
	}).trigger("focus");

	$qClr.on("click", (e) => {
		e.preventDefault();
		e.stopPropagation();
		$qInp.val("").trigger("focus");
		$qClr.hide();
		search("");
	});

	search("");
}

renderListChips() {
	const esc = frappe.utils.escape_html, L = this.listState();
	const chips = []
		.concat((L.ids || []).map((v) => ["ID", v, () => { L.ids = L.ids.filter((x) => x !== v); }]))
		.concat((L.custs || []).map((v) => ["Customer", (L.custLabel || {})[v] || v, () => { L.custs = L.custs.filter((x) => x !== v); }]))
		.concat((L.partners || []).map((v) => ["Sales Partner", (L.partnerLabel || {})[v] || v, () => { L.partners = L.partners.filter((x) => x !== v); }]))
		.concat((L.status && L.status !== "All") ? [["Status", L.status, () => { L.status = "All"; }]] : [])
		.concat(ORC_KPI_CARDS.filter((c) => c.key === L.card).map((c) => ["Card", L.kpiCtx === "this_month" ? `${c.label} (${L.kpiLabel})` : c.label, () => { L.card = null; }]))
		.concat((L.advLabels || []).map((lab, i) => [lab[0], lab[1], () => { L.adv.splice(i, 1); L.advLabels.splice(i, 1); }]));

	const $c = this.$content.find('#orc-chips');
	if (!chips.length) {
		$c.empty().removeClass("orc-lchips");
		return;
	}
	$c.addClass("orc-lchips").html(chips.map((c, i) => `<span class="orc-lchip"><em>${esc(c[0])}</em>: ${esc(c[1])}<button data-chip="${i}" aria-label="Remove filter">×</button></span>`).join("")
		+ `<button class="clrall" data-l="clrall">Clear all</button>`);

	$c.off("click").on("click", "[data-chip]", (e) => {
		const idx = +$(e.currentTarget).data("chip");
		if (chips[idx]) {
			chips[idx][2]();
			L.page = 1;
			this.saveListState();
			this.fetchList(true);
		}
	}).on("click", '[data-l="clrall"]', () => {
		Object.assign(L, { ids: [], custs: [], partners: [], status: "All", card: null, adv: [], advLabels: [], page: 1 });
		this.saveListState();
		this.fetchList(true);
	});
}

async advFieldList() {
	if (this.advFields) return this.advFields;
	await new Promise((res) => frappe.model.with_doctype("ORC List", res));
	const OK = ["Data", "Link", "Select", "Date", "Datetime", "Currency", "Int", "Float", "Percent", "Check", "Small Text", "Text", "Long Text", "Dynamic Link", "Autocomplete", "Duration", "Rating"];
	const meta = frappe.get_meta("ORC List");

	const stdParentFields = [
		{ doctype: "ORC List", fieldname: "name", key: "name", label: "ID", fieldtype: "Link", options: "ORC List" },
		{ doctype: "ORC List", fieldname: "owner", key: "owner", label: "Created By", fieldtype: "Link", options: "User" },
		{ doctype: "ORC List", fieldname: "creation", key: "creation", label: "Created Date", fieldtype: "Datetime" },
		{ doctype: "ORC List", fieldname: "modified", key: "modified", label: "Last Modified Date", fieldtype: "Datetime" },
		{ doctype: "ORC List", fieldname: "modified_by", key: "modified_by", label: "Last Modified By", fieldtype: "Link", options: "User" },
	];
	const stdFieldNames = new Set(stdParentFields.map((f) => f.fieldname));

	const parentFields = stdParentFields.concat(
		(meta.fields || [])
			.filter((f) => OK.includes(f.fieldtype) && f.label && !f.hidden && !stdFieldNames.has(f.fieldname))
			.map((f) => ({
				doctype: "ORC List",
				fieldname: f.fieldname,
				key: f.fieldname,
				label: f.label,
				fieldtype: f.fieldtype,
				options: f.options
			}))
	).sort((a, b) => a.label.localeCompare(b.label));

	const childTables = (meta.fields || []).filter((f) => f.fieldtype === "Table" && f.options);
	const childFields = [];

	for (const t of childTables) {
		try {
			await new Promise((res) => frappe.model.with_doctype(t.options, res));
			const cmeta = frappe.get_meta(t.options);
			const groupLabel = t.label || t.options;
			(cmeta.fields || [])
				.filter((cf) => OK.includes(cf.fieldtype) && cf.label && !cf.hidden)
				.forEach((cf) => {
					childFields.push({
						doctype: t.options,
						fieldname: cf.fieldname,
						key: `${t.options}:${cf.fieldname}`,
						label: `${groupLabel}: ${cf.label}`,
						fieldtype: cf.fieldtype,
						options: cf.options,
						is_child: true,
						table_field: t.fieldname
					});
				});
		} catch (e) { }
	}

	childFields.sort((a, b) => a.label.localeCompare(b.label));
	this.advFields = parentFields.concat(childFields);
	return this.advFields;
}

advOps(ft) {
	const isDate = ["Date", "Datetime"].includes(ft);
	const isNum = ["Currency", "Int", "Float", "Percent"].includes(ft);
	const isCheck = ft === "Check";
	const isSelect = ft === "Select";
	const isLink = ft === "Link";

	if (isCheck) {
		return [
			["=", __("Equals")],
			["!=", __("Not Equals")],
			["is", __("Is")]
		];
	}

	if (isDate) {
		return [
			["=", __("On")],
			["!=", __("Not On")],
			[">", __("After")],
			["<", __("Before")],
			[">=", __("On or After")],
			["<=", __("On or Before")],
			["Between", __("Between")],
			["Timespan", __("Timespan")],
			["fiscal year", __("Fiscal Year")],
			["is", __("Is")]
		];
	}

	if (isNum) {
		return [
			["=", __("Equals")],
			["!=", __("Not Equals")],
			[">", __("Greater Than")],
			["<", __("Less Than")],
			[">=", __("Greater Than Or Equal To")],
			["<=", __("Less Than Or Equal To")],
			["Between", __("Between")],
			["in", __("In")],
			["not in", __("Not In")],
			["is", __("Is")]
		];
	}

	if (isSelect) {
		return [
			["=", __("Equals")],
			["!=", __("Not Equals")],
			["in", __("In")],
			["not in", __("Not In")],
			["is", __("Is")]
		];
	}

	const ops = [
		["=", __("Equals")],
		["!=", __("Not Equals")],
		["like", __("Like")],
		["not like", __("Not Like")],
		["in", __("In")],
		["not in", __("Not In")],
		[">", __("Greater Than")],
		["<", __("Less Than")],
		[">=", __("Greater Than Or Equal To")],
		["<=", __("Less Than Or Equal To")],
		["Between", __("Between")],
		["is", __("Is")]
	];

	if (isLink) {
		ops.push(["descendants of", __("Descendants Of")]);
		ops.push(["not descendants of", __("Not Descendants Of")]);
	}

	return ops;
}

renderAdvButton() {
	const L = this.listState();
	const $slot = this.$content.find('[data-l="more"]');
	if (!$slot.length) return;
	const n = (L.adv || []).length;
	const chev = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6l6 -6"></path></svg>`;
	$slot.html(`<span class="orc-fb" data-l="advwrap"><button class="orc-fbtn ${n ? "on" : ""}" data-l="advbtn">
		<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 6h16M7 12h10M10 18h4"></path></svg>
		<span class="lbl">filter</span>${n ? `<span class="bd">${n}</span>` : ""}${chev}</button></span>`);
	$slot.find('[data-l="advbtn"]').off("click").on("click", (e) => {
		e.stopPropagation();
		const $w = $slot.find('[data-l="advwrap"]');
		const open = $w.find(".orc-pop").length;
		this.closePopups(true);
		if (!open) this.openAdv($w);
	});
	this.renderSavedButton();
}

async openAdv($host) {
	const esc = frappe.utils.escape_html, L = this.listState();
	const fields = await this.advFieldList();
	const fmeta = (fn) => fields.find((f) => f.key === fn || f.fieldname === fn || (f.doctype + ":" + f.fieldname) === fn) || fields[0];

	const rows = (L.adv || []).map((c) => {
		let key = c[0];
		let op = c[1];
		let val = c[2];
		if (c.length >= 4 && c[0] && c[1]) {
			if (c[0] !== "ORC List") {
				key = `${c[0]}:${c[1]}`;
			} else {
				key = c[1];
			}
			op = c[2];
			val = c[3];
		}
		const vClean = typeof val === "string" ? val.replace(/^%|%$/g, "") : val;
		const f = fmeta(key);
		return [f ? f.key : key, op, vClean];
	});
	if (!rows.length) rows.push(["status", "=", "Open"]);

	const $p = $(`<span class="orc-pop orc-adv">
		<span class="hd"><b>Advanced filter</b><span>All conditions must match</span></span>
		<span class="rows"></span>
		<span class="af"><button class="clr">Clear all</button><span class="orc-adv-acts"><button class="cc">Cancel</button><button class="ap">Apply</button></span></span>
	</span>`).appendTo($host);
	this.adjustPopupPosition($p);
	$p.on("click", (e) => e.stopPropagation());

	const valInput = (f, op, v) => {
		const opLower = String(op || "").toLowerCase();
		if (opLower === "is") {
			return `<select data-k="v"><option value="set" ${v === "set" ? "selected" : ""}>set</option><option value="not set" ${v === "not set" ? "selected" : ""}>not set</option></select>`;
		}
		if (opLower === "fiscal year") {
			const fys = ["2026-2027", "2025-2026", "2024-2025", "2023-2024", "2022-2023"];
			const curFy = v || fys[0] || "";
			return `<select data-k="v">${fys.map((fy) => `<option value="${esc(fy)}" ${fy === curFy ? "selected" : ""}>${esc(fy)}</option>`).join("")}</select>`;
		}
		if (opLower === "timespan") {
			const spans = [
				["this fiscal year", "This Fiscal Year"],
				["last fiscal year", "Last Fiscal Year"],
				["next fiscal year", "Next Fiscal Year"],
				["today", "Today"],
				["yesterday", "Yesterday"],
				["tomorrow", "Tomorrow"],
				["this week", "This Week"],
				["last week", "Last Week"],
				["next week", "Next Week"],
				["this month", "This Month"],
				["last month", "Last Month"],
				["next month", "Next Month"],
				["last 7 days", "Last 7 Days"],
				["last 30 days", "Last 30 Days"],
				["last 60 days", "Last 60 Days"],
				["last 90 days", "Last 90 Days"],
				["this calendar year", "This Calendar Year"],
				["last calendar year", "Last Calendar Year"],
				["next calendar year", "Next Calendar Year"],
			];
			const curSpan = (v || "this fiscal year").toLowerCase();
			return `<select data-k="v">${spans.map(([sp, lbl]) => `<option value="${sp}" ${sp === curSpan ? "selected" : ""}>${lbl}</option>`).join("")}</select>`;
		}
		if (opLower === "between") {
			let v0 = "", v1 = "";
			if (Array.isArray(v)) {
				v0 = v[0] || "";
				v1 = v[1] || "";
			} else if (typeof v === "string" && v.includes(",")) {
				const parts = v.split(",");
				v0 = parts[0].trim();
				v1 = parts[1].trim();
			} else if (v !== undefined && v !== null) {
				v0 = v;
			}
			const isDate = ["Date", "Datetime"].includes(f.fieldtype);
			const isNum = ["Currency", "Int", "Float", "Percent"].includes(f.fieldtype);
			if (isDate) {
				return `<span style="display:inline-flex;align-items:center;gap:4px;width:100%;min-width:0;">
					<input type="date" data-k="v_start" value="${esc(v0)}" style="font-size:11px;padding:0 3px;height:28px;border:1px solid #dde2f3;border-radius:6px;width:calc(50% - 10px);min-width:0;box-sizing:border-box;">
					<span style="font-size:11px;color:#8a90ad;flex-shrink:0;">to</span>
					<input type="date" data-k="v_end" value="${esc(v1)}" style="font-size:11px;padding:0 3px;height:28px;border:1px solid #dde2f3;border-radius:6px;width:calc(50% - 10px);min-width:0;box-sizing:border-box;">
				</span>`;
			}
			return `<span style="display:inline-flex;align-items:center;gap:4px;width:100%;min-width:0;">
				<input ${isNum ? 'type="number"' : 'type="text"'} data-k="v_start" value="${esc(v0)}" placeholder="${isNum ? 'Min' : 'From'}" style="font-size:11.5px;padding:0 6px;height:28px;border:1px solid #dde2f3;border-radius:6px;width:calc(50% - 10px);min-width:0;box-sizing:border-box;">
				<span style="font-size:11px;color:#8a90ad;flex-shrink:0;">to</span>
				<input ${isNum ? 'type="number"' : 'type="text"'} data-k="v_end" value="${esc(v1)}" placeholder="${isNum ? 'Max' : 'To'}" style="font-size:11.5px;padding:0 6px;height:28px;border:1px solid #dde2f3;border-radius:6px;width:calc(50% - 10px);min-width:0;box-sizing:border-box;">
			</span>`;
		}
		const targetDoc = (f.fieldtype === "Link" && f.options) ? f.options : null;
		if (targetDoc && !["between", "timespan", "fiscal year", "is"].includes(opLower)) {
			const valStr = Array.isArray(v) ? v.join(", ") : (v === undefined ? "" : v);
			return `<div class="orc-v-link-wrap">
				<input type="text" data-k="v" class="orc-v-link-input" data-doctype="${esc(targetDoc)}" value="${esc(valStr)}" placeholder="${["in", "not in"].includes(opLower) ? "Select or enter comma-separated" : "Select " + esc(f.label || targetDoc)}" autocomplete="off">
				<div class="orc-v-link-menu">
					<div class="orc-v-link-list"></div>
				</div>
			</div>`;
		}
		if (["in", "not in"].includes(opLower)) {
			const valStr = Array.isArray(v) ? v.join(", ") : (v === undefined ? "" : v);
			return `<input data-k="v" value="${esc(valStr)}" placeholder="Values separated by commas">`;
		}
		if (f.fieldtype === "Check") return `<select data-k="v"><option value="1" ${v == 1 ? "selected" : ""}>Yes</option><option value="0" ${v == 0 && v !== "" ? "selected" : ""}>No</option></select>`;
		if (f.fieldtype === "Select") {
			const opts = (f.options || "").split("\n").map((o) => o.trim()).filter(Boolean);
			return `<select data-k="v">${opts.map((o) => `<option value="${esc(o)}" ${o === v ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
		}
		if (["Date", "Datetime"].includes(f.fieldtype)) return `<input type="date" data-k="v" value="${esc(v || "")}">`;
		const num = ["Currency", "Int", "Float", "Percent"].includes(f.fieldtype);
		return `<input data-k="v" ${num ? 'type="number"' : ""} value="${esc(v === undefined ? "" : v)}" placeholder="${num ? "Number" : "Text"}">`;
	};

	const draw = () => {
		$p.find(".rows").html(rows.map((r, i) => {
			const f = fmeta(r[0]);
			const ops = this.advOps(f.fieldtype);
			if (!ops.some((o) => o[0].toLowerCase() === String(r[1] || "").toLowerCase())) r[1] = ops[0][0];
			return `<span class="cr" data-i="${i}">
				<span class="lead">${i ? "and" : "where"}</span>
				<div class="orc-f-drop">
					<button type="button" class="orc-f-btn" data-act="toggle-f">
						<span class="f-txt">${esc(f.label)}</span>
						<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 9l6 6l6 -6"></path></svg>
					</button>
					<div class="orc-f-menu">
						<div class="orc-f-search-wrap">
							<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2.5"><circle cx="11" cy="11" r="8"></circle><path d="M21 21l-4.35-4.35"></path></svg>
							<input type="text" class="orc-f-q" placeholder="Search field..." autocomplete="off">
							<button class="orc-f-q-clear" type="button" style="display:none;" title="Clear search" aria-label="Clear search">×</button>
						</div>
						<div class="orc-f-list">
							${fields.map((x) => {
								let name = x.label;
								let tag = "";
								if (x.label && x.label.includes(": ")) {
									const parts = x.label.split(": ");
									tag = parts[0];
									name = parts.slice(1).join(": ");
								}
								const isSel = x.key === f.key;
								return `<div class="orc-f-opt ${isSel ? 'on' : ''}" data-val="${esc(x.key)}" title="${esc(x.label)}">
									<span class="f-name">${esc(name)}</span>
									${tag ? `<span class="f-tag">${esc(tag)}</span>` : ""}
									${isSel ? `<span class="f-chk">✓</span>` : ""}
								</div>`;
							}).join("")}
							<div class="orc-f-empty">No fields match</div>
						</div>
					</div>
				</div>
				<select data-k="op">${ops.map((o) => `<option value="${esc(o[0])}" ${o[0].toLowerCase() === String(r[1] || "").toLowerCase() ? "selected" : ""}>${esc(o[1])}</option>`).join("")}</select>
				${valInput(f, r[1], r[2])}
				<button class="rm" data-rm="${i}" aria-label="Remove condition">×</button>
			</span>`;
		}).join("") + `<button class="add">+ Add condition</button>`);
	};
	draw();

	$p.on("click", '[data-act="toggle-f"]', (e) => {
		e.stopPropagation();
		const $drop = $(e.currentTarget).closest(".orc-f-drop");
		const $cr = $(e.currentTarget).closest(".cr");
		const $menu = $drop.find(".orc-f-menu");
		const wasOpen = $menu.hasClass("open");
		$p.find(".orc-f-menu, .orc-v-link-menu").removeClass("open");
		$p.find(".cr").css("z-index", "");
		if (!wasOpen) {
			$cr.css("z-index", "100");
			$menu.addClass("open");
			$menu.find(".orc-f-q").val("").trigger("focus");
			$menu.find(".orc-f-q-clear").hide();
			$menu.find(".orc-f-opt").show();
		}
	});

	$p.on("click", ".orc-f-menu", (e) => e.stopPropagation());

	$p.on("input", ".orc-f-q", (e) => {
		const raw = String(e.target.value || "");
		const q = raw.toLowerCase().trim();
		const $menu = $(e.currentTarget).closest(".orc-f-menu");
		$menu.find(".orc-f-q-clear").toggle(Boolean(raw.length > 0));
		const $list = $menu.find(".orc-f-list");
		let count = 0;
		$list.find(".orc-f-opt").each(function () {
			const val = String($(this).data("val") || "").toLowerCase();
			const txt = $(this).text().toLowerCase();
			const match = !q || txt.includes(q) || val.includes(q);
			$(this).toggle(match);
			if (match) count++;
		});
		$list.find(".orc-f-empty").toggle(count === 0);
	});

	$p.on("click", ".orc-f-q-clear", (e) => {
		e.stopPropagation();
		const $wrap = $(e.currentTarget).closest(".orc-f-search-wrap");
		const $inp = $wrap.find(".orc-f-q");
		$inp.val("").trigger("focus");
		$(e.currentTarget).hide();
		const $menu = $wrap.closest(".orc-f-menu");
		$menu.find(".orc-f-opt").show();
		$menu.find(".orc-f-empty").hide();
	});

	$p.on("click", ".orc-f-opt", (e) => {
		e.stopPropagation();
		const i = +$(e.currentTarget).closest(".cr").data("i");
		const v = $(e.currentTarget).data("val");
		const f = fmeta(v);
		const firstOp = this.advOps(f.fieldtype)[0][0];
		const firstOpLower = String(firstOp || "").toLowerCase();
		let initVal = "";
		if (firstOpLower === "is") initVal = "set";
		else if (firstOpLower === "timespan") initVal = "this fiscal year";
		else if (firstOpLower === "fiscal year") initVal = "2026-2027";
		else if (firstOpLower === "between") initVal = ["", ""];
		else if (f.fieldtype === "Check") initVal = "1";
		else if (f.fieldtype === "Select") {
			const firstOpt = (f.options || "").split("\n").map(s => s.trim()).filter(Boolean)[0];
			initVal = firstOpt || "";
		}
		rows[i] = [v, firstOp, initVal];
		draw();
	});

	// Link field dropdown search & select
	let linkSearchTimer = null;
	const fetchLinkOptions = ($wrap, q) => {
		const $inp = $wrap.find(".orc-v-link-input");
		const dt = $inp.data("doctype");
		const $menu = $wrap.find(".orc-v-link-menu");
		const $list = $wrap.find(".orc-v-link-list");
		$list.html(`<div class="orc-v-link-loading">Loading...</div>`);
		$menu.addClass("open");
		$wrap.closest(".cr").css("z-index", "100");

		frappe.call({
			type: "GET",
			method: "frappe.desk.search.search_link",
			args: { doctype: dt, txt: q || "", page_length: 25 },
			callback: (r) => {
				const items = (r && r.message) || [];
				if (!items.length) {
					$list.html(`<div class="orc-v-link-empty">No results found</div>`);
					return;
				}
				$list.html(items.map((item) => `
					<div class="orc-v-link-opt" data-val="${esc(item.value)}">
						<div class="opt-val">${esc(item.value)}</div>
						${item.description && item.description !== item.value ? `<div class="opt-desc">${esc(item.description)}</div>` : ""}
					</div>
				`).join(""));
			}
		});
	};

	$p.on("focus click", ".orc-v-link-input", function (e) {
		e.stopPropagation();
		const $wrap = $(this).closest(".orc-v-link-wrap");
		$p.find(".orc-f-menu").removeClass("open");
		$p.find(".orc-v-link-menu").not($wrap.find(".orc-v-link-menu")).removeClass("open");
		fetchLinkOptions($wrap, $(this).val());
	});

	$p.on("click", ".orc-v-link-menu", (e) => e.stopPropagation());

	$p.on("input", ".orc-v-link-input", function () {
		const $wrap = $(this).closest(".orc-v-link-wrap");
		const i = +$(this).closest(".cr").data("i");
		const val = $(this).val();
		rows[i][2] = val;
		clearTimeout(linkSearchTimer);
		linkSearchTimer = setTimeout(() => {
			const lastWord = val.includes(",") ? val.split(",").pop().trim() : val.trim();
			fetchLinkOptions($wrap, lastWord);
		}, 250);
	});

	$p.on("click", ".orc-v-link-opt", function (e) {
		e.stopPropagation();
		const $wrap = $(this).closest(".orc-v-link-wrap");
		const $inp = $wrap.find(".orc-v-link-input");
		const $menu = $wrap.find(".orc-v-link-menu");
		const i = +$wrap.closest(".cr").data("i");
		const selVal = String($(this).data("val") || "");
		const opLower = String(rows[i] && rows[i][1] || "").toLowerCase();

		if (["in", "not in"].includes(opLower)) {
			const current = ($inp.val() || "").split(",").map(s => s.trim()).filter(Boolean);
			if (!current.includes(selVal)) current.push(selVal);
			const newVal = current.join(", ");
			$inp.val(newVal);
			rows[i][2] = newVal;
		} else {
			$inp.val(selVal);
			rows[i][2] = selVal;
			$menu.removeClass("open");
			$wrap.closest(".cr").css("z-index", "");
		}
	});

	$p.on("click", (e) => {
		if (!$(e.target).closest(".orc-f-drop").length) {
			$p.find(".orc-f-menu.open").removeClass("open");
		}
		if (!$(e.target).closest(".orc-v-link-wrap").length) {
			$p.find(".orc-v-link-menu.open").removeClass("open");
		}
		if (!$(e.target).closest(".orc-f-drop, .orc-v-link-wrap").length) {
			$p.find(".cr").css("z-index", "");
		}
	});

	$p.on("change input", "[data-k]", (e) => {
		const i = +$(e.currentTarget).closest(".cr").data("i");
		const k = $(e.currentTarget).data("k");
		const v = $(e.currentTarget).val();
		if (k === "op") {
			rows[i][1] = v;
			const opLower = String(v || "").toLowerCase();
			if (opLower === "is") rows[i][2] = "set";
			else if (opLower === "timespan") rows[i][2] = "this fiscal year";
			else if (opLower === "fiscal year") rows[i][2] = "2026-2027";
			else if (opLower === "between") rows[i][2] = ["", ""];
			else if (Array.isArray(rows[i][2])) rows[i][2] = "";
			draw();
		} else if (k === "v_start") {
			if (!Array.isArray(rows[i][2])) rows[i][2] = [v, ""];
			else rows[i][2][0] = v;
		} else if (k === "v_end") {
			if (!Array.isArray(rows[i][2])) rows[i][2] = ["", v];
			else rows[i][2][1] = v;
		} else {
			rows[i][2] = v;
		}
	});

	$p.on("click", "[data-rm]", (e) => { rows.splice(+$(e.currentTarget).data("rm"), 1); draw(); });
	$p.on("click", ".add", () => {
		rows.push(["status", "=", "Open"]);
		draw();
	});
	$p.find(".cc").on("click", () => $p.remove());
	$p.find(".clr").on("click", () => { L.adv = []; L.advLabels = []; L.page = 1; this.saveListState(); $p.remove(); this.fetchList(true); });

	const syncAndApplyAdv = () => {
		$p.find(".rows .cr").each(function () {
			const i = +$(this).data("i");
			if (rows[i]) {
				const op = rows[i][1];
				const opLower = String(op || "").toLowerCase();
				if (opLower === "between") {
					const v0 = $(this).find('[data-k="v_start"]').val();
					const v1 = $(this).find('[data-k="v_end"]').val();
					rows[i][2] = [v0, v1];
				} else if (opLower !== "is") {
					const v = $(this).find('[data-k="v"]').val();
					if (v !== undefined) rows[i][2] = v;
				}
			}
		});
		const ok = rows.filter((r) => {
			const opL = String(r[1] || "").toLowerCase();
			if (opL === "is") return true;
			if (opL === "timespan" || opL === "fiscal year") return !!r[2];
			if (opL === "between") {
				if (Array.isArray(r[2])) return (r[2][0] !== "" && r[2][0] !== undefined) || (r[2][1] !== "" && r[2][1] !== undefined);
				return r[2] !== "" && r[2] !== undefined && r[2] !== null;
			}
			return r[2] !== "" && r[2] !== undefined && r[2] !== null;
		});
		L.adv = ok.map((r) => {
			const f = fmeta(r[0]);
			let val = r[2];
			const opL = String(r[1] || "").toLowerCase();
			if (["like", "not like"].includes(opL) && typeof val === "string") {
				val = `%${val}%`;
			}
			return [f.doctype || "ORC List", f.fieldname, r[1], val, f.key];
		});
		L.advLabels = ok.map((r) => {
			const f = fmeta(r[0]);
			const opTxt = (this.advOps(f.fieldtype).find((o) => o[0].toLowerCase() === String(r[1] || "").toLowerCase()) || [r[1], r[1]])[1];
			let v = r[2];
			const opL = String(r[1] || "").toLowerCase();
			if (opL === "between") {
				let v0 = Array.isArray(v) ? v[0] : "";
				let v1 = Array.isArray(v) ? v[1] : "";
				if (["Date", "Datetime"].includes(f.fieldtype)) {
					v0 = v0 ? frappe.datetime.str_to_user(v0) : "";
					v1 = v1 ? frappe.datetime.str_to_user(v1) : "";
				} else if (f.fieldtype === "Currency") {
					v0 = v0 !== "" ? format_currency(v0) : "";
					v1 = v1 !== "" ? format_currency(v1) : "";
				}
				v = `${v0 || "…"} to ${v1 || "…"}`;
			} else if (opL === "timespan") {
				v = String(v || "");
			} else if (opL === "fiscal year") {
				v = String(v || "");
			} else {
				if (f.fieldtype === "Currency" && v !== "") v = format_currency(v);
				else if (["Date", "Datetime"].includes(f.fieldtype) && opL !== "is") v = frappe.datetime.str_to_user(v);
				else if (f.fieldtype === "Check") v = v == 1 ? "Yes" : "No";
				else if (Array.isArray(v)) v = v.join(", ");
			}
			return [`${f.label} ${opTxt}`, String(v)];
		});
		L.page = 1;
		return ok;
	};

	$p.find(".ap").on("click", () => {
		syncAndApplyAdv();
		this.saveListState();
		$p.remove();
		this.fetchList(true);
	});
}

renderSavedButton() {
	const L = this.listState();
	const $slot = this.$content.find('[data-l="more"]');
	if (!$slot.length) return;
	const sig = JSON.stringify(this.listFilters());
	if (L.activeSaved && L.activeSig !== sig) L.activeSaved = null;
	$slot.find('[data-l="svwrap"]').remove();
	const $w = $(`<span class="orc-fb" data-l="svwrap"><button class="orc-fbtn ${L.activeSaved ? "on" : ""}" data-l="svbtn">
		<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 7v14l-6 -4l-6 4v-14a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4z"></path></svg>
		<span class="lbl">${frappe.utils.escape_html(L.activeSaved || "Saved filters")}</span>
		<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6l6 -6"></path></svg></button></span>`).appendTo($slot);
	$w.find('[data-l="svbtn"]').off("click").on("click", (e) => {
		e.stopPropagation();
		const open = $w.find(".orc-pop").length;
		this.closePopups(true);
		if (!open) this.openSaved($w);
	});
}

async openSaved($host) {
	const esc = frappe.utils.escape_html, L = this.listState();
	const me = frappe.session.user;
	const $p = $(`<span class="orc-pop orc-sv"><span class="cap">SAVED FILTERS</span>
		<span class="q">
			<input class="orc-sv-q" placeholder="Search saved filters..." autocomplete="off">
			<button class="orc-q-clear orc-sv-q-clear" type="button" style="display:none;" title="Clear search" aria-label="Clear search">×</button>
		</span>
		<span class="lst"><span class="none">Loading…</span></span>
		<span class="save"><span class="lb">Save current filters</span>
		<span class="orc-sv-save-row"><input placeholder="${this.listFilters().length ? "e.g. My Open Deals" : "Apply some filters first"}"><button disabled>Save</button></span></span></span>`).appendTo($host);
	this.adjustPopupPosition($p);
	$p.on("click", (e) => e.stopPropagation());
	const fields = await this.advFieldList();
	const label = (fn) => (fields.find((f) => f.fieldname === fn || f.key === fn) || { label: fn }).label;

	const describe = (arr) => arr.map((c) => {
		const [, fn, op, v] = c.length >= 4 ? c : ["ORC List"].concat(c);
		let val = "";
		if (Array.isArray(v)) {
			const clean = v.filter((x) => x !== null && x !== undefined && x !== "");
			val = clean.length > 2 ? `${clean.length} selected` : clean.join(", ");
		} else {
			val = String(v === null || v === undefined ? "" : v).replace(/^%|%$/g, "");
		}
		return `${label(fn)} ${op} ${val}`;
	}).join(" · ") || "No conditions";

	const $q = $p.find(".orc-sv-q");
	const $qClr = $p.find(".orc-sv-q-clear");
	setTimeout(() => $q.trigger("focus"), 0);

	const renderListItems = () => {
		const list = this.savedFilters || [];
		if (!list.length) {
			$p.find(".lst").html(`<span class="none">No saved filters yet.</span>`);
			return;
		}
		const q = ($q.val() || "").trim().toLowerCase();
		const rowsHtml = list.reduce((acc, f) => {
			let arr = [];
			try { arr = JSON.parse(f.filters || "[]"); } catch (e) { arr = []; }
			const desc = describe(arr);
			if (q && !String(f.filter_name || "").toLowerCase().includes(q) && !desc.toLowerCase().includes(q)) {
				return acc;
			}
			const mine = f.for_user === me;
			acc.push(`<span class="it ${L.activeSaved === f.filter_name ? "on" : ""}">
				<button class="go" data-apply="${esc(f.name)}"><span class="dot"></span><span style="min-width:0">
					<b>${esc(f.filter_name)} ${mine ? "" : `<span class="sh">SHARED</span>`}</b><span class="s">${esc(desc)}</span></span></button>
				${mine ? `<button class="del" data-del="${esc(f.name)}" title="Delete">×</button>` : ""}
			</span>`);
			return acc;
		}, []);
		$p.find(".lst").html(rowsHtml.length ? rowsHtml.join("") : `<span class="none">No saved filters match.</span>`);
	};

	const draw = async (force) => {
		await this.loadSavedFilters(force);
		renderListItems();
	};
	draw();

	$q.on("input", () => {
		$qClr.toggle(Boolean(($q.val() || "").length > 0));
		renderListItems();
	});

	$qClr.on("click", (e) => {
		e.stopPropagation();
		$q.val("").trigger("focus");
		$qClr.hide();
		renderListItems();
	});

	$p.on("click", "[data-apply]", async (e) => {
		const f = this.savedFilters.find((x) => x.name === $(e.currentTarget).data("apply"));
		if (!f) return;
		let arr = [];
		try { arr = JSON.parse(f.filters || "[]"); } catch (er) { arr = []; }
		Object.assign(L, { ids: [], custs: [], partners: [], status: "All", card: null, adv: [], advLabels: [], page: 1 });
		arr.forEach((c) => {
			const [dt, fn, op, v] = c.length === 4 || c.length === 5 ? c : ["ORC List"].concat(c);
			// a saved KPI card
			const card = fn === "status" && !L.card && ORC_KPI_CARDS.find((k) => JSON.stringify(k.f) === JSON.stringify([op, v]));
			if (card) { L.card = card.key; return; }
			if (fn === "name" && op === "in") L.ids = [].concat(v);
			else if (fn === "customer_name" && op === "in") L.custs = [].concat(v);
			else if (fn === "sales_partner" && op === "in") L.partners = [].concat(v);
			else if (fn === "status" && op === "=") L.status = v;
			else {
				const key = dt && dt !== "ORC List" ? `${dt}:${fn}` : fn;
				L.adv.push([dt || "ORC List", fn, op, v, key]);
				L.advLabels.push([`${label(fn)} ${op}`, Array.isArray(v) ? v.join(", ") : String(v).replace(/^%|%$/g, "")]);
			}
		});
		if (L.custs.length) {
			const names = await frappe.db.get_list("Customer", { fields: ["name", "customer_name"], filters: { name: ["in", L.custs] }, limit: L.custs.length });
			L.custLabel = L.custLabel || {};
			names.forEach((n) => { L.custLabel[n.name] = n.customer_name || n.name; });
		}
		if (L.partners.length) {
			const names = await frappe.db.get_list("Sales Partner", { fields: ["name", "partner_name"], filters: { name: ["in", L.partners] }, limit: L.partners.length });
			L.partnerLabel = L.partnerLabel || {};
			names.forEach((n) => { L.partnerLabel[n.name] = n.partner_name || n.name; });
		}
		L.activeSaved = f.filter_name;
		L.activeSig = JSON.stringify(this.listFilters());
		this.saveListState();
		$p.remove();
		this.fetchList(true);
	});

	$p.on("click", "[data-del]", async (e) => {
		const name = $(e.currentTarget).data("del");
		const f = this.savedFilters.find((x) => x.name === name);
		const fName = f ? f.filter_name : name;
		frappe.confirm(
			__("Are you sure you want to delete filter {0}?", [`<b>${frappe.utils.escape_html(fName)}</b>`]),
			async () => {
				await frappe.db.delete_doc("List Filter", name);
				if (L.activeSaved === fName) L.activeSaved = null;
				draw(true);
				this.renderSavedButton();
				frappe.show_alert({ message: __("Filter deleted"), indicator: "green" });
			}
		);
	});

	const $in = $p.find(".save input"), $btn = $p.find(".save button");
	const canSave = () => this.listFilters().length && ($in.val() || "").trim();
	$in.on("input", () => $btn.prop("disabled", !canSave()));
	const save = async () => {
		if (!canSave()) return;
		const filter_name = $in.val().trim();
		const filters = JSON.stringify(this.listFilters());
		const existing = (this.savedFilters || []).find((x) => x.filter_name === filter_name && x.for_user === me);
		if (existing) await frappe.db.set_value("List Filter", existing.name, "filters", filters);
		else await frappe.db.insert({ doctype: "List Filter", reference_doctype: "ORC List", filter_name, for_user: me, filters });
		L.activeSaved = filter_name;
		L.activeSig = filters;
		await this.loadSavedFilters(true);
		this.saveListState();
		$p.remove();
		this.renderSavedButton();
		frappe.show_alert({ message: __("Filter saved"), indicator: "green" });
	};
	$btn.on("click", save);
	$in.on("keydown", (e) => { if (e.key === "Enter") save(); });
}

fetchList(reset = false) {
	const L = this.listState();
	if (reset) {
		L.page = 1;
	}
	const start = Math.max(0, ((L.page || 1) - 1) * L.pageSize);
	this.$content.find("#orc-loading").show();
	this.$content.find("#orc-empty").hide();
	const req = (this._listReq = (this._listReq || 0) + 1);
	return this.call("get_list_data", {
		ids: L.ids,
		customers: L.custs,
		sales_partners: L.partners,
		status: L.status,
		card: L.card,
		adv_filters: L.adv,
		start,
		page_length: L.pageSize,
		order_by: `${L.sortField} ${L.sortDir}`,
	}).then((res) => {
		if (req !== this._listReq) return; // a newer request is on its way
		res = res || { rows: [], total: 0 };
		L.kpis = res.kpis || null;
		L.kpiCtx = res.kpi_context;
		L.kpiLabel = res.kpi_context_label || "";
		L.rows = res.rows || [];
		L.total = res.total || 0;
		if (res.statuses) this.dynamicStatuses = res.statuses;
		this.listDirty = false;
		this.renderRows();
	}).catch((err) => {
		console.error("ORC List fetch failed", err);
	}).finally(() => {
		if (req === this._listReq) this.$content.find("#orc-loading").hide();
	});
}

// KPI cards: this month's ORCs by default, or what the filters match once any filter is set.
// Clicking a card lists the ORCs it counted; clicking it again removes that.
renderKpis() {
	const L = this.listState(), k = L.kpis;
	const $k = this.$content.find('[data-l="kpis"]');
	if (!k) {
		$k.empty();
		return;
	}
	const month = L.kpiCtx === "this_month";
	$k.html(`<div class="orc-kpi-ctx"><span class="${month ? "" : "is-filtered"}"><i class="ti ${month ? "ti-calendar" : "ti-filter"}"></i> ${this.esc(L.kpiLabel)}</span></div>` + ORC_KPI_CARDS.map((c) => `
		<button type="button" class="orc-kpi ${L.card === c.key ? "is-active" : ""}" data-card="${c.key}" style="background:${c.bg}" aria-pressed="${L.card === c.key}" title="${this.esc(`${c.label}: ${this.fmtINR(k[c.val])}`)}">
			<span class="v" style="color:${c.c}">${orcShortINR(k[c.val])}</span>
			<span class="l">${c.label}</span>
			<span class="s">${c.sub(k)}</span>
		</button>`).join(""));
	$k.off("click.orckpi").on("click.orckpi", "[data-card]", (e) => {
		const key = $(e.currentTarget).data("card");
		L.card = L.card === key ? null : key;
		this.saveListState();
		this.fetchList(true);
	});
}

renderRows() {
	const L = this.listState();
	const $body = this.$content.find("#orc-table-body");
	$body.html(L.rows.map((r) => {
		const isSel = L.selected.has(r.name);
		const cust = r.customer_name || "";
		const partner = r.sales_partner || "";
		const company = r.company || "";
		const oppId = r.opportunity_id || "";
		return `
		<tr data-name="${this.esc(r.name)}" class="${isSel ? "orc-row-selected" : ""}">
			<td class="orc-c-cb orc-col-cb"><input type="checkbox" class="orc-cb" data-name="${this.esc(r.name)}" ${isSel ? "checked" : ""}></td>
			<td class="orc-col-name">
				<div class="orc-id" title="${this.esc(r.name)}">${this.esc(r.name)}</div>
				${oppId ? `<div class="orc-sub" title="${this.esc(oppId)}">${this.esc(oppId)}</div>` : ""}
			</td>
			<td class="orc-col-cust" title="${this.esc(cust)}">
				${cust ? `<span class="orc-cell-truncate">${this.esc(cust)}</span>` : `<span class="orc-empty-dash">—</span>`}
			</td>
			<td class="orc-col-partner" title="${this.esc(partner)}">
				${partner ? `<span class="orc-cell-truncate">${this.esc(partner)}</span>` : `<span class="orc-empty-dash">—</span>`}
			</td>
			<td class="orc-col-company" title="${this.esc(company)}">
				${company ? `<span class="orc-cell-truncate">${this.esc(company)}</span>` : `<span class="orc-empty-dash">—</span>`}
			</td>
			<td class="orc-col-status">${this.badge(r.status)}</td>
			<td style="text-align:right;" class="orc-amt orc-col-amt">${this.fmtINR(r.grand_total)}</td>
		</tr>`;
	}).join(""));
	this.$content.find("#orc-empty").toggle(L.rows.length === 0);
	this.$content.find(".orc-table thead th[data-sort]").each((i, th) => {
		const $th = $(th);
		$th.find(".orc-sort").remove();
		if ($th.data("sort") === L.sortField) {
			$th.append(`<i class="ti ${L.sortDir === "asc" ? "ti-arrow-up" : "ti-arrow-down"} orc-sort"></i>`);
		}
	});
	this.renderKpis();
	this.renderListBar();
	this.renderListChips();
	this.renderListMeta();
	this.renderPagination();
}

renderPagination() {
	const L = this.listState();
	const total = L.total || 0;
	const per = L.pageSize || 20;
	const pages = Math.max(1, Math.ceil(total / per));
	if (L.page > pages) L.page = pages;
	if (L.page < 1) L.page = 1;
	const from = total ? (L.page - 1) * per + 1 : 0;
	const to = Math.min(L.page * per, total);
	const nums = [];
	for (let p = Math.max(1, L.page - 2); p <= Math.min(pages, L.page + 2); p++) nums.push(p);

	const $foot = this.$content.find('[data-l="foot"]');
	$foot.html(`
		<span>Showing ${from}–${to} of ${total}</span>
		<span class="orc-pg">
			<button data-pg="${L.page - 1}" ${L.page <= 1 ? "disabled" : ""}>‹</button>
			${nums.map((p) => `<button data-pg="${p}" class="${p === L.page ? "on" : ""}">${p}</button>`).join("")}
			<button data-pg="${L.page + 1}" ${L.page >= pages ? "disabled" : ""}>›</button>
		</span>
	`);

	$foot.off("click.orcpg").on("click.orcpg", "[data-pg]", (e) => {
		e.preventDefault();
		const p = +$(e.currentTarget).data("pg");
		if (p >= 1 && p <= pages && p !== L.page) {
			L.page = p;
			this.saveListState();
			this.fetchList(false);
		}
	});
}

renderListMeta() {
	const L = this.listState();
	const sel = L.selected.size ? ` · ${L.selected.size} selected` : "";
	this.$content.find("#orc-count").text(`${L.total}${sel}`);
	this.$content.find("#orc-cb-all").prop("checked", L.rows.length > 0 && L.rows.every((r) => L.selected.has(r.name)));
}

setSort(field) {
	const L = this.listState();
	if (L.sortField === field) L.sortDir = L.sortDir === "asc" ? "desc" : "asc";
	else { L.sortField = field; L.sortDir = field === "grand_total" ? "desc" : "asc"; }
	this.fetchList(true);
}

setPageSize(n) {
	const L = this.listState();
	L.pageSize = n;
	L.page = 1;
	this.saveListState();
	this.fetchList(false);
}

backToList() {
	const route = (frappe.get_route && frappe.get_route()) || [];
	if (route[0] === "orc-list-v3" && route[1]) {
		frappe.set_route("orc-list-v3");
		this.handleRoute();
		return;
	}
	this.showView("list");
	this.updateUrlWithFilters();
	if (this.listDirty) this.fetchList(true);
}


// ======================================================================
// DETAIL
// ======================================================================
openDetail(name) {
	if (!name) return Promise.resolve();
	const route = (frappe.get_route && frappe.get_route()) || [];
	if (route[0] === "orc-list-v3" && route[1] !== name) {
		frappe.set_route("orc-list-v3", name);
	}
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
	const canEdit = d.can_write && doc.docstatus === 0;

	// Reset item editing if index is out of bounds
	if (this.editingItemIdx !== null && this.editingItemIdx !== undefined) {
		if (this.editingItemIdx >= (doc.items || []).length) {
			this.editingItemIdx = null;
		}
	}

	const renderFieldRow = (label, fieldname, val, isLink, linkAttr) => {
		const hasVal = val !== undefined && val !== null && String(val).trim() !== "";
		const displayVal = hasVal ? this.esc(val) : "—";
		const inputVal = hasVal ? this.esc(val) : "";
		if (!canEdit) {
			return `<div class="od-kv-row"><span>${label}</span><span class="${isLink ? 'od-link od-mono' : ''}" ${linkAttr || ""}>${displayVal}</span></div>`;
		}
		return `
			<div class="od-kv-row" data-fieldname="${fieldname}">
				<span>${label}</span>
				<div class="od-kv-val-wrap">
					<div class="od-kv-display">
						<span class="od-val-text editable ${isLink ? 'od-link od-mono' : ''}" ${linkAttr || ""} title="${__("Click to edit")}">${displayVal}</span>
						<button type="button" class="od-inline-edit-btn" title="${__("Edit")}"><i class="ti ti-pencil"></i></button>
					</div>
					<div class="od-kv-editor" style="display:none;">
						<input type="text" class="od-inline-input" value="${inputVal}" placeholder="${label}" />
						<button type="button" class="od-btn-save" title="${__("Save")}"><i class="ti ti-check"></i></button>
						<button type="button" class="od-btn-cancel" title="${__("Cancel")}"><i class="ti ti-x"></i></button>
					</div>
				</div>
			</div>
		`;
	};

	// header
	$c.find("#orc-d-id, #orc-d-crumb").text(doc.name);
	$c.find("#orc-d-status").replaceWith($(this.badge(doc.status)).attr("id", "orc-d-status"));
	//$c.find("#orc-d-wf").text(doc.workflow_state || __("No workflow state"));
	$c.find("#orc-d-sub").html(`
		<span>${__("Customer")} <b>${this.esc(doc.customer_name || "—")}</b></span>
		<span>${__("Partner")} <b>${this.esc(doc.sales_partner || "—")}</b></span>
		<span>${__("Company")} <b>${this.esc(doc.company || "—")}</b></span>`);

	// Add item button visibility
	$c.find("#orc-d-add-item-btn").toggle(canEdit);

	// party + reference
	$c.find("#orc-d-party").html(
		renderFieldRow(__("Customer"), "customer_name", doc.customer_name) +
		renderFieldRow(__("PAN Number"), "pan_number", doc.pan_number) +
		renderFieldRow(__("Account Holder"), "account_holder", doc.account_holder) +
		renderFieldRow(__("Contact Person"), "contact_person", doc.contact_person)
	);
	$c.find("#orc-d-ref").html(
		renderFieldRow(
			__("Opportunity"),
			"opportunity_id",
			doc.opportunity_id,
			!!doc.opportunity_id,
			doc.opportunity_id ? `data-open-opp="${this.esc(doc.opportunity_id)}"` : ""
		) +
		renderFieldRow(__("Sales Partner"), "sales_partner", doc.sales_partner) +
		renderFieldRow(__("Company"), "company", doc.company) +
		(doc.amended_from
			? `<div class="od-kv-row"><span>${__("Amended From")}</span><span class="od-link od-mono" data-open-orc="${this.esc(doc.amended_from)}">${this.esc(doc.amended_from)}</span></div>`
			: "")
	);

	// items
	this.renderDetailItems();

	// summary
	// a zero balance is only "Settled" when a payment entry exists; older ORCs never had a balance saved
	const balNum = flt(doc.balance_amount);
	const balClear = !balNum && !!doc.has_payment;
	const balText = balNum ? this.fmtINR(balNum) : "—";
	const tdsPct = flt(doc.sub_total) && flt(doc.tds_tax) ? flt((flt(doc.tds_tax) / flt(doc.sub_total)) * 100, 1) : ORC_TDS_RATE * 100;
	$c.find("#orc-d-totals").html(`
		<div class="od-sum-label">${__("Grand Total")}</div>
		<div class="od-sum-big">${this.fmtINR(doc.grand_total)}</div>
		<div class="od-sum-note">${__("After TDS deduction")}</div>
		<div class="od-sum-rows">
			<div class="od-sum-row"><span>${__("Total Qty")}</span><b>${flt(doc.total_qty)}</b></div>
			<div class="od-sum-row"><span>${__("Sub Total")}</span><b>${this.fmtINR(doc.sub_total)}</b></div>
			<div class="od-sum-row od-neg"><span>(-) TDS @ ${tdsPct}%</span><b>− ${this.fmtINR(doc.tds_tax)}</b></div>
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

	this.renderTeamAccess(doc);
	this.renderConnections();
	this.renderWorkflowMenu();
	this.acts = null;
	this.loadActivity();
}
userFullName(uid) {
	if (!uid) return "—";
	try {
		if (typeof frappe.user_info === "function") {
			const info = frappe.user_info(uid);
			if (info && info.fullname && info.fullname !== "You" && info.fullname !== __("You")) {
				return info.fullname;
			}
		}
	} catch (e) { }
	return uid === "Administrator" ? "Administrator" : uid;
}
renderTeamAccess(doc) {
	const $box = this.$content.find("#orc-d-team-access");
	if (!$box.length || !doc) return;

	const API_TA = `${ORC_API}.`;
	const esc = this.esc.bind(this);
	const ownerUid = doc.owner || "";
	let ownerName = doc.owner_name || (ownerUid ? this.userFullName(ownerUid) : null) || ownerUid || "";
	if (ownerName === "You" || ownerName === __("You")) {
		ownerName = (frappe.boot && frappe.boot.user && (frappe.boot.user.fullname || frappe.boot.user.full_name))
			|| (typeof frappe.user_info === "function" && frappe.user_info(ownerUid) && frappe.user_info(ownerUid).fullname)
			|| (ownerUid === "Administrator" ? "Administrator" : ownerUid)
			|| "";
	}
	const ownerIni = ownerName.split(" ").filter(Boolean).map((w) => w[0]).join("").toUpperCase().slice(0, 2) || "OR";

	const canWrite = !!(this.detail && this.detail.can_write && doc.docstatus === 0);
	const canShare = !!(this.detail && this.detail.can_share && doc.docstatus === 0);
	const canManageAccess = canWrite || canShare;

	const vis = doc.siq_visibility || "Private";
	const teams = (doc.siq_teams || []).map((t) => {
		if (typeof t === "string") return { team: t, read: 1, write: 0, share: 0 };
		return {
			team: t.team,
			read: t.read != null ? (parseInt(t.read, 10) || 0) : 1,
			write: parseInt(t.write, 10) || 0,
			share: parseInt(t.share, 10) || 0,
		};
	}).filter((x) => x.team);

	const VIS_ICON = {
		Private: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>',
		Team: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>',
		Global: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>',
	};
	const VIS_HINT = {
		Private: __("Only the owner and their managers"),
		Team: __("Owner, managers and everyone in these teams"),
		Global: __("Everyone whose role allows ORC List"),
	};
	const segBtn = (v) => {
		const on = v === vis;
		return `<button type="button" class="orcv3-ta-seg-btn ${on ? "active" : ""}" data-vis="${esc(v)}" style="display:inline-flex;align-items:center;gap:4px;border-radius:6px;padding:3px 9px;font-size:11px;cursor:pointer;white-space:nowrap;${on
			? "background:#fff;color:#1e40af;border:1px solid #e2e8f0;box-shadow:0 1px 2px rgba(0,0,0,0.05);font-weight:600;"
			: "background:transparent;color:#64748b;border:1px solid transparent;font-weight:500;"}">${VIS_ICON[v]} ${esc(v)}</button>`;
	};
	const teamCanTxt = (t) => {
		const rights = ["View", "Read"];
		if (t.write) rights.push("Edit");
		if (t.share) rights.push("Share");
		return rights.join(", ");
	};
	const teamChip = (t) => {
		const tName = typeof t === "string" ? t : t.team;
		const tObj = typeof t === "object" ? t : (teams.find((x) => x.team === tName) || { team: tName, read: 1, write: 0, share: 0 });
		return `<span class="orcv3-ta-team-chip" data-team="${esc(tName)}" title="${esc(tName)} · ${canManageAccess ? __("click to change permissions") : __("view permissions")}" style="display:inline-flex;align-items:center;gap:5px;background:#dbeafe;color:#1d4ed8;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:${canManageAccess ? "pointer" : "default"};">
			<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
			${esc(tName)} · ${esc(teamCanTxt(tObj))}
			<button type="button" class="orcv3-ta-team-eye" data-team="${esc(tName)}" title="${__("View team members")}" style="width:16px;height:16px;border-radius:50%;background:#bfdbfe;color:#1d4ed8;display:inline-flex;align-items:center;justify-content:center;font-size:10px;line-height:1;border:none;cursor:pointer;padding:0;margin-left:2px;">
				<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
			</button>
			${canManageAccess ? `<button type="button" class="orcv3-ta-team-x" title="${__("Remove team")}" style="width:14px;height:14px;border-radius:50%;background:#bfdbfe;color:#1d4ed8;display:inline-flex;align-items:center;justify-content:center;font-size:11px;line-height:1;border:none;cursor:pointer;padding:0;">×</button>` : ""}
		</span>`;
	};
	const opt = (key, title, text, on, locked) => `<label class="orcv3-sp-opt" style="display:flex;gap:10px;align-items:flex-start;padding:9px 11px;border:1px solid ${on ? "#c7d2fe" : "#e2e8f0"};background:${on ? "#eef2ff" : "#fff"};border-radius:9px;cursor:${locked ? "default" : "pointer"};margin:0;">
			<input type="checkbox" data-k="${esc(key)}" ${on ? "checked" : ""} ${locked ? "disabled" : ""} style="width:16px;height:16px;margin-top:2px;accent-color:#2f4de0;flex-shrink:0;">
			<span><b style="font-size:12.5px;color:#0f172a;">${esc(title)}</b><span style="display:block;font-size:11.5px;color:#64748b;line-height:1.35;">${esc(text)}</span></span></label>`;

	$box.html(`
		<div class="orcv3-team-access-head" style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
			<b style="font-size:14px;font-weight:700;color:#0f172a;">${__("Team & Access")}</b>
			${canWrite ? `
				<button type="button" class="orcv3-btn-reassign" style="display:inline-flex;align-items:center;gap:5px;background:#eff6ff;color:#2563eb;border:1px solid #bfdbfe;border-radius:6px;padding:3px 10px;font-size:11.5px;font-weight:600;cursor:pointer;">
					<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>
					${__("Reassign")}
				</button>
			` : ""}
		</div>
		<div class="orcv3-ta-body" style="display:flex;flex-direction:column;gap:11px;font-size:12.5px;">
			<div class="orcv3-ta-row" style="display:flex;align-items:center;">
				<span class="orcv3-ta-label" style="width:96px;flex-shrink:0;color:#64748b;font-size:12px;">${__("Owner")}</span>
				<div class="orcv3-ta-val" style="display:inline-flex;align-items:center;gap:7px;min-width:0;">
					<span style="width:22px;height:22px;border-radius:50%;background:#fce7f3;color:#db2777;font-size:10px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${esc(ownerIni)}</span>
					<b style="color:#0f172a;font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(ownerName || "—")}</b>
				</div>
			</div>

			<div class="orcv3-ta-row" style="display:flex;align-items:flex-start;">
				<span class="orcv3-ta-label" style="width:96px;flex-shrink:0;color:#64748b;font-size:12px;">${__("Reports to")}</span>
				<div class="orcv3-ta-val orcv3-ta-reports" style="color:#334155;font-size:12.5px;font-weight:500;min-width:0;flex:1;"><span style="color:#94a3b8;">…</span></div>
			</div>

			<div class="orcv3-ta-row orcv3-ta-row-sales" style="display:flex;align-items:flex-start;flex-wrap:wrap;">
				<span class="orcv3-ta-label" style="width:96px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:3px;">${__("Sales team")}</span>
				<div class="orcv3-ta-val orcv3-ta-sales" style="color:#334155;font-size:12.5px;font-weight:500;min-width:0;flex:1;"><span style="color:#94a3b8;">…</span></div>
				<div class="orcv3-ta-members-box orcv3-ta-sales-members-box" style="display:none;width:100%;margin-top:6px;"></div>
			</div>

			<div class="orcv3-ta-row orcv3-ta-row-cust" style="display:flex;align-items:flex-start;flex-wrap:wrap;">
				<span class="orcv3-ta-label" style="width:96px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:2px;">${__("Customer team")}</span>
				<div class="orcv3-ta-val orcv3-ta-cust" style="display:flex;flex-direction:column;gap:4px;min-width:0;flex:1;"><span style="color:#94a3b8;">…</span></div>
				<div class="orcv3-ta-members-box orcv3-ta-cust-members-box" style="display:none;width:100%;margin-top:6px;"></div>
			</div>

			<div class="orcv3-ta-row" style="display:flex;align-items:flex-start;">
				<span class="orcv3-ta-label" style="width:96px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:2px;">${__("Pre-sales")}</span>
				<div class="orcv3-ta-val orcv3-ta-presales" style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0;flex:1;"><span style="color:#94a3b8;">…</span></div>
			</div>

			<div class="orcv3-ta-row orcv3-ta-row-vis" style="display:flex;align-items:flex-start;flex-wrap:wrap;gap:6px;">
				<span class="orcv3-ta-label" style="width:96px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:5px;">${__("Visibility")}</span>
				<div class="orcv3-ta-val" style="display:flex;flex-direction:column;gap:6px;min-width:0;flex:1 1 160px;max-width:100%;">
					<div class="orcv3-ta-segmented" style="display:inline-flex;align-items:center;background:#f1f5f9;border-radius:8px;padding:3px;gap:2px;width:max-content;max-width:100%;flex-wrap:wrap;box-sizing:border-box;${canManageAccess ? "" : "pointer-events:none;opacity:0.8;"}">
						${segBtn("Private")}${segBtn("Team")}${segBtn("Global")}
					</div>
					<div class="orcv3-ta-teams-wrap" style="display:${vis === "Team" ? "flex" : "none"};align-items:center;gap:6px;flex-wrap:wrap;">
						<div class="orcv3-ta-teams" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
							${teams.map(teamChip).join("")}
						</div>
						${canManageAccess ? `<button type="button" class="orcv3-ta-add-team" style="display:inline-flex;align-items:center;gap:4px;border:1.5px dashed #93c5fd;background:#fff;color:#2563eb;border-radius:999px;padding:2px 10px;font-size:11px;font-weight:600;cursor:pointer;">+ ${__("Add team")}</button>` : ""}
					</div>
					<div class="orcv3-ta-members-box orcv3-ta-vis-members-box" style="display:none;width:100%;margin-top:6px;"></div>
					<div class="orcv3-ta-team-find" style="display:none;max-width:240px;"></div>
					<div class="orcv3-ta-team-panel"></div>
					<span class="orcv3-ta-vis-hint" style="font-size:11px;color:#64748b;line-height:1.35;">${esc(VIS_HINT[vis] || VIS_HINT.Private)}</span>
				</div>
			</div>

			<div class="orcv3-ta-row" style="display:flex;align-items:flex-start;">
				<span class="orcv3-ta-label" style="width:96px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:3px;">${__("Shared with")}</span>
				<div class="orcv3-ta-val orcv3-ta-shared" style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0;flex:1;">
					<span style="font-size:11px;color:#94a3b8;">${__("Loading…")}</span>
				</div>
			</div>

			<div class="orcv3-ta-row" style="display:flex;align-items:flex-start;">
				<span class="orcv3-ta-label" style="width:96px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:2px;">${__("Brand")}</span>
				<div class="orcv3-ta-val orcv3-ta-brand" style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0;flex:1;"><span style="color:#94a3b8;">…</span></div>
			</div>
		</div>

		<div class="orcv3-ta-foot" style="border-top:1px solid #f1f5f9;margin-top:14px;padding-top:12px;display:flex;align-items:center;justify-content:space-between;font-size:12px;">
			<span class="orcv3-ta-count" style="color:#94a3b8;">${__("Counting who can see this ORC…")}</span>
			<a href="javascript:void(0)" class="orcv3-ta-view-list" style="color:#2563eb;font-weight:600;text-decoration:none;cursor:pointer;">${__("View list →")}</a>
		</div>
		<div class="orcv3-ta-seelist" style="display:none;"></div>
	`);

	const saveVis = (newVis, newTeams) => {
		frappe.call({
			method: API_TA + "set_orc_visibility",
			args: { name: doc.name, visibility: newVis, teams: JSON.stringify(newTeams) },
			freeze: true,
		}).then((r) => {
			const m = r.message || {};
			doc.siq_visibility = m.visibility;
			doc.siq_teams = (m.teams || []).map((t) => (typeof t === "string" ? { team: t, read: 1, write: 0, share: 0 } : t));
			if (this.detail && this.detail.doc && this.detail.doc.name === doc.name) {
				this.detail.doc.siq_visibility = doc.siq_visibility;
				this.detail.doc.siq_teams = doc.siq_teams;
			}
			this.renderTeamAccess(doc);
			this.toast(__("Visibility: {0}", [m.visibility]));
		});
	};

	const AVC = [["#fce7f3", "#db2777"], ["#e0f2fe", "#0284c7"], ["#dcfce7", "#15803d"], ["#fef3c7", "#b45309"], ["#ede9fe", "#6d28d9"]];
	const TEAM_IC = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>';
	const inlinePicker = ($f, { kind, exclude = [], onPick }) => {
		$f.empty().show().css({ position: "relative", display: "flex", "align-items": "center", gap: "6px" });
		const $wrap = $(`<div style="flex:1;min-width:0;display:flex;align-items:center;gap:6px;height:26px;padding:0 10px;background:#fff;border:1.5px solid #2f4de0;border-radius:999px;box-shadow:0 0 0 3px rgba(47,77,224,0.12);">
			<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2.6" stroke-linecap="round" style="flex-shrink:0"><circle cx="11" cy="11" r="7"></circle><line x1="21" y1="21" x2="16.6" y2="16.6"></line></svg>
			<input type="text" placeholder="${kind === "team" ? __("Search a team…") : __("Search a person…")}" style="flex:1;min-width:0;border:none;outline:none;background:transparent;font-size:11.5px;color:#0f172a;padding:0;height:22px;box-shadow:none;">
		</div>`).appendTo($f);
		const $in = $wrap.find("input");
		const closePicker = () => {
			$f.hide().empty();
			if (kind === "team" && vis !== "Team" && (!doc.siq_teams || !doc.siq_teams.length) && !$box.find(".orcv3-ta-team-panel").children().length) {
				this.renderTeamAccess(doc);
			}
		};
		$(`<button type="button" title="${__("Close")}" style="width:20px;height:20px;border-radius:50%;border:none;background:#eff6ff;color:#2563eb;font-size:12px;line-height:1;cursor:pointer;padding:0;flex-shrink:0;">×</button>`)
			.appendTo($f).on("click", closePicker);
		const $list = $(`<div style="display:none;position:absolute;left:0;top:31px;z-index:30;width:${kind === "team" ? 240 : 280}px;max-width:calc(100vw - 32px);background:#fff;border:1px solid #e2e8f0;border-radius:10px;box-shadow:0 8px 24px rgba(15,23,42,0.12);padding:4px;max-height:260px;overflow-y:auto;box-sizing:border-box;"></div>`).appendTo($f);

		const teamRow = (t) => {
			const added = exclude.includes(t.name);
			return `<div class="orcv3-pick-it" data-v="${esc(t.name)}" data-label="${esc(t.label)}" data-off="${added ? 1 : 0}" style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:7px;cursor:${added ? "default" : "pointer"};${added ? "opacity:.55;" : ""}">
				<span style="width:22px;height:22px;border-radius:6px;background:#dbeafe;color:#1d4ed8;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${TEAM_IC}</span>
				<span style="flex:1;min-width:0;line-height:1.25;"><b style="display:block;font-size:12px;font-weight:600;color:#0f172a;">${esc(t.label)}</b><span style="display:block;font-size:10.5px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${t.lead ? __("Lead: {0}", [esc(t.lead)]) : __("No lead")}</span></span>
				${added ? `<span style="font-size:10.5px;color:#16a34a;font-weight:700;white-space:nowrap;">✓ ${__("added")}</span>`
					: `<span style="font-size:10.5px;color:#94a3b8;white-space:nowrap;">${t.members} ${t.members === 1 ? __("person") : __("people")}</span>`}
			</div>`;
		};
		const personRow = (p) => {
			const c = AVC[[...p.user].reduce((a, ch) => a + ch.charCodeAt(0), 0) % AVC.length];
			const ini = (p.full_name || p.user).split(" ").filter(Boolean).map((w) => w[0]).join("").toUpperCase().slice(0, 2);
			return `<div class="orcv3-pick-it" data-v="${esc(p.user)}" data-label="${esc(p.full_name)}" data-off="0" style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:7px;cursor:pointer;">
				<span style="width:22px;height:22px;border-radius:50%;background:${c[0]};color:${c[1]};font-size:9.5px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${esc(ini)}</span>
				<span style="flex:1;min-width:0;line-height:1.25;"><b style="display:block;font-size:12px;font-weight:600;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(p.full_name)}</b>
					<span style="display:block;font-size:10.5px;color:#1d4ed8;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc((p.teams || []).join(", ") || __("No team"))}</span>
					<span style="display:block;font-size:10.5px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(p.user)}</span></span>
				${p.role ? `<span title="${esc(p.role)}" style="font-size:10px;font-weight:600;color:#475569;background:#f1f5f9;border-radius:999px;padding:1px 7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:92px;flex-shrink:0;">${esc(p.role)}</span>` : ""}
			</div>`;
		};

		let seq = 0;
		const method = API_TA + (kind === "team" ? "search_teams_for_access" : "search_people_for_access");
		const search = frappe.utils.debounce(() => {
			const q = ($in.val() || "").trim(), my = ++seq;
			frappe.call({ method, args: { txt: q } }).then((r) => {
				if (my !== seq) return;
				const res = r.message || [];
				$list.html(res.length ? res.map(kind === "team" ? teamRow : personRow).join("")
					: `<div style="padding:9px 10px;font-size:11.5px;color:#94a3b8;">${q ? __("No {0} matches “{1}”", [kind === "team" ? __("team") : __("person"), esc(q)]) : __("Nothing to show")}</div>`).show();
			});
		}, 250);
		$list.on("mouseenter", '.orcv3-pick-it[data-off="0"]', (e) => $(e.currentTarget).css("background", "#eff6ff"))
			.on("mouseleave", ".orcv3-pick-it", (e) => $(e.currentTarget).css("background", ""))
			.on("mousedown", ".orcv3-pick-it", (e) => {
				e.preventDefault();
				const $it = $(e.currentTarget);
				if ($it.attr("data-off") === "1") return;
				$f.hide().empty();
				onPick($it.attr("data-v"), $it.attr("data-label"));
			});
		$in.on("input focus", search)
			.on("keydown", (e) => { if (e.key === "Escape") closePicker(); })
			.on("blur", () => setTimeout(() => $list.hide(), 150));
		setTimeout(() => {
			$in.focus();
			search();
		}, 50);
	};

	const showTeamMembersBox = ($container, teamName) => {
		if (!$container || !$container.length) return;
		if ($container.is(":visible") && $container.attr("data-loaded-team") === teamName) {
			$container.slideUp(150, () => $container.empty().removeAttr("data-loaded-team"));
			return;
		}
		$container.attr("data-loaded-team", teamName);
		$container.html(`
			<div style="border:1px solid #cbd5e1;background:#f8fafc;border-radius:10px;padding:10px;box-shadow:0 1px 3px rgba(0,0,0,0.05);width:100%;box-sizing:border-box;">
				<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;padding-bottom:6px;border-bottom:1px solid #e2e8f0;">
					<div style="display:flex;align-items:center;gap:6px;">
						<span style="font-size:12px;font-weight:700;color:#0f172a;">👥 ${esc(teamName)}</span>
						<span class="orcv3-mb-count" style="font-size:10.5px;background:#e2e8f0;color:#475569;border-radius:999px;padding:1px 7px;font-weight:600;">${__("Loading…")}</span>
					</div>
					<button type="button" class="orcv3-mb-close" style="background:none;border:none;color:#94a3b8;font-size:16px;line-height:1;cursor:pointer;padding:0 4px;" title="${__("Close")}">×</button>
				</div>
				<div class="orcv3-mb-list" style="display:flex;flex-direction:column;gap:5px;max-height:180px;overflow-y:auto;">
					<span style="font-size:11.5px;color:#94a3b8;padding:4px 0;">${__("Loading team members…")}</span>
				</div>
			</div>
		`).slideDown(150);

		$container.find(".orcv3-mb-close").on("click", (e) => {
			e.stopPropagation();
			$container.slideUp(150, () => $container.empty().removeAttr("data-loaded-team"));
		});

		frappe.call({
			method: API_TA + "get_team_members",
			args: { team: teamName },
		}).then((r) => {
			if ($container.attr("data-loaded-team") !== teamName) return;
			const data = r.message || { count: 0, members: [] };
			const members = data.members || [];
			$container.find(".orcv3-mb-count").text(`${data.count || members.length} ${members.length === 1 ? __("member") : __("members")}`);
			if (!members.length) {
				$container.find(".orcv3-mb-list").html(`<span style="font-size:11.5px;color:#94a3b8;padding:4px 0;">${__("No members found in this team.")}</span>`);
				return;
			}
			const html = members.map((m) => {
				const ini = (m.name || m.user || "?").split(" ").filter(Boolean).map((w) => w[0]).join("").toUpperCase().slice(0, 2) || "U";
				const isLead = (m.role || "").toLowerCase().includes("lead");
				const bg = isLead ? "#dcfce7" : "#e0e7ff";
				const color = isLead ? "#15803d" : "#4338ca";
				return `
					<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 8px;background:#fff;border:1px solid #e2e8f0;border-radius:7px;">
						<div style="display:flex;align-items:center;gap:7px;min-width:0;flex:1;">
							<span style="width:22px;height:22px;border-radius:50%;background:${bg};color:${color};font-size:9.5px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${esc(ini)}</span>
							<div style="min-width:0;line-height:1.2;">
								<b style="display:block;font-size:11.5px;font-weight:600;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(m.name || m.user)}</b>
								<span style="display:block;font-size:10px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(m.designation || m.email || m.user)}</span>
							</div>
						</div>
						<span style="font-size:10px;font-weight:600;padding:2px 7px;border-radius:999px;background:${isLead ? "#dcfce7" : "#f1f5f9"};color:${isLead ? "#15803d" : "#475569"};white-space:nowrap;flex-shrink:0;">
							${esc(m.role || "Member")}
						</span>
					</div>
				`;
			}).join("");
			$container.find(".orcv3-mb-list").html(html);
		});
	};

	const openTeamPanel = (teamName) => {
		const cur = teams.find((x) => x.team === teamName) || { team: teamName, read: 1, write: 0, share: 0 };
		$box.find(".orcv3-ta-team-panel").html(`<div style="margin-top:8px;border:1.5px solid #2f4de0;background:#f8fafc;border-radius:12px;padding:12px;box-sizing:border-box;">
			<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
				<b style="font-size:13px;color:#0f172a;">${__("Set access for {0}", [esc(teamName)])}</b>
				<span style="font-size:11px;background:#dbeafe;color:#1d4ed8;border-radius:999px;padding:2px 8px;font-weight:600;">${__("Team")}</span>
			</div>
			<div style="font-size:11.5px;color:#64748b;margin-bottom:10px;">${__("Tick what members of {0} can do on this ORC. Their role can still limit it.", [esc(teamName)])}</div>
			<div class="orcv3-tp-members" style="margin-bottom:10px;background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;">
				<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;">
					<span style="font-size:11px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:.04em;">${__("Team Members")}</span>
					<span class="orcv3-tp-members-count" style="font-size:10.5px;color:#64748b;">${__("Loading…")}</span>
				</div>
				<div class="orcv3-tp-members-list" style="display:flex;flex-direction:column;gap:4px;max-height:120px;overflow-y:auto;font-size:11.5px;color:#64748b;">
					${__("Loading…")}
				</div>
			</div>
			<div style="display:flex;flex-direction:column;gap:6px;">
				${opt("view", __("View · always"), __("See it in lists and reports: name, customer, partner, amount"), true, true)}
				${opt("read", __("Read · always"), __("Open full details: items, bank details, notes, files, history"), true, true)}
				${opt("write", __("Edit"), __("Change status, items, details; add notes and files"), !!cur.write, false)}
				${opt("share", __("Share"), __("Share this ORC with other people or teams"), !!cur.share, false)}
			</div>
			<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;">
				<button type="button" class="orcv3-tp-cancel" style="border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:8px;padding:6px 14px;font-size:12px;font-weight:600;cursor:pointer;">${__("Cancel")}</button>
				<button type="button" class="orcv3-tp-save" data-team="${esc(teamName)}" style="background:#2f4de0;color:#fff;border:none;border-radius:8px;padding:6px 16px;font-size:12px;font-weight:600;cursor:pointer;">${__("Save Permissions")}</button>
			</div>
		</div>`);

		frappe.call({
			method: API_TA + "get_team_members",
			args: { team: teamName },
		}).then((r) => {
			const data = r.message || { count: 0, members: [] };
			const members = data.members || [];
			const $p = $box.find(".orcv3-ta-team-panel");
			$p.find(".orcv3-tp-members-count").text(`${members.length} ${members.length === 1 ? __("person") : __("people")}`);
			if (!members.length) {
				$p.find(".orcv3-tp-members-list").html(`<span style="color:#94a3b8;">${__("No members assigned to this team")}</span>`);
				return;
			}
			$p.find(".orcv3-tp-members-list").html(members.map((m) => {
				const isLead = (m.role || "").toLowerCase().includes("lead");
				return `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:2px 0;">
					<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"><b style="color:#0f172a;">${esc(m.name || m.user)}</b>${m.designation ? ` <span style="color:#64748b;">(${esc(m.designation)})</span>` : ""}</span>
					<span style="font-size:9.5px;padding:1px 6px;border-radius:999px;background:${isLead ? "#dcfce7" : "#f1f5f9"};color:${isLead ? "#15803d" : "#64748b"};font-weight:600;flex-shrink:0;">${esc(m.role || "Member")}</span>
				</div>`;
			}).join(""));
		});
	};

	$box.off(".orcv3ta");
	$box.on("change.orcv3ta", ".orcv3-ta-team-panel .orcv3-sp-opt input", (e) => {
		const on = e.currentTarget.checked;
		$(e.currentTarget).closest(".orcv3-sp-opt").css({ background: on ? "#eef2ff" : "#fff", "border-color": on ? "#c7d2fe" : "#e2e8f0" });
	});
	$box.on("click.orcv3ta", ".orcv3-tp-cancel", () => {
		$box.find(".orcv3-ta-team-panel").empty();
		$box.find(".orcv3-ta-team-find").hide().empty();
		if (vis !== "Team" && (!doc.siq_teams || !doc.siq_teams.length)) {
			this.renderTeamAccess(doc);
		}
	});
	$box.on("click.orcv3ta", ".orcv3-tp-save", (e) => {
		const tName = $(e.currentTarget).attr("data-team");
		const w = $box.find('.orcv3-ta-team-panel input[data-k="write"]').is(":checked") ? 1 : 0;
		const s = $box.find('.orcv3-ta-team-panel input[data-k="share"]').is(":checked") ? 1 : 0;
		const existing = teams.find((x) => x.team === tName);
		if (existing) {
			existing.read = 1;
			existing.write = w;
			existing.share = s;
		} else {
			teams.push({ team: tName, read: 1, write: w, share: s });
		}
		$box.find(".orcv3-ta-team-panel").empty();
		saveVis("Team", teams);
	});
	$box.on("click.orcv3ta", ".orcv3-ta-team-chip", (e) => {
		if (!canManageAccess) return;
		if ($(e.target).closest(".orcv3-ta-team-x, .orcv3-ta-team-eye").length) return;
		openTeamPanel($(e.currentTarget).attr("data-team"));
	});
	$box.on("click.orcv3ta", ".orcv3-ta-team-eye", (e) => {
		e.stopPropagation();
		const t = $(e.currentTarget).attr("data-team") || $(e.currentTarget).closest(".orcv3-ta-team-chip").attr("data-team");
		showTeamMembersBox($box.find(".orcv3-ta-vis-members-box"), t);
	});

	const pickTeam = (cb) => inlinePicker($box.find(".orcv3-ta-team-find"), { kind: "team", exclude: teams.map((x) => x.team), onPick: cb });

	$box.on("click.orcv3ta", ".orcv3-ta-seg-btn", (e) => {
		if (!canManageAccess) return;
		const v = $(e.currentTarget).attr("data-vis");
		if (v === vis) {
			if (v === "Team") {
				pickTeam((t) => {
					if (!teams.find((x) => x.team === t)) {
						teams.push({ team: t, read: 1, write: 0, share: 0 });
					}
					openTeamPanel(t);
				});
			}
			return;
		}
		if (v === "Team") {
			if (!teams.length) {
				$box.find(".orcv3-ta-teams-wrap").show();
				$box.find(".orcv3-ta-seg-btn").removeClass("active").css({ background: "transparent", color: "#64748b", border: "1px solid transparent", "font-weight": "500" });
				$(e.currentTarget).addClass("active").css({ background: "#fff", color: "#1e40af", border: "1px solid #e2e8f0", "box-shadow": "0 1px 2px rgba(0,0,0,0.05)", "font-weight": "600" });
				$box.find(".orcv3-ta-vis-hint").text(VIS_HINT["Team"]);
				pickTeam((t) => {
					if (!teams.find((x) => x.team === t)) {
						teams.push({ team: t, read: 1, write: 0, share: 0 });
					}
					openTeamPanel(t);
				});
				return;
			}
			saveVis("Team", teams);
			return;
		}
		if (v === "Global") {
			frappe.confirm(__("Make this ORC <b>Global</b>? Everyone whose role allows ORC List will see it."), () => saveVis("Global", teams));
			return;
		}
		saveVis(v, teams);
	});
	$box.on("click.orcv3ta", ".orcv3-ta-add-team", () => {
		if (!canManageAccess) return;
		pickTeam((t) => {
			if (!teams.find((x) => x.team === t)) {
				teams.push({ team: t, read: 1, write: 0, share: 0 });
			}
			openTeamPanel(t);
		});
	});
	$box.on("click.orcv3ta", ".orcv3-ta-team-x", (e) => {
		if (!canManageAccess) return;
		e.stopPropagation();
		const tName = $(e.currentTarget).closest(".orcv3-ta-team-chip").attr("data-team");
		const left = teams.filter((x) => x.team !== tName);
		if (!left.length) {
			frappe.msgprint(__("Team needs at least one team. Choose Private or Global instead."));
			return;
		}
		$box.find(".orcv3-ta-team-panel").empty();
		saveVis("Team", left);
	});
	$box.on("click.orcv3ta", ".orcv3-btn-reassign", () => {
		this.openReassignModal(doc);
	});

	const $shared = $box.find(".orcv3-ta-shared");
	$box.find(".orcv3-ta-body").after('<div class="orcv3-ta-share-panel"></div>');
	const $panel = $box.find(".orcv3-ta-share-panel");
	let shares = [];
	const canTxt = (s) => ["View", "Read"].concat(s.write ? ["Edit"] : [], s.share ? ["Share"] : []).join(", ");
	const drawShares = (list) => {
		shares = list || [];
		$shared.html(`${shares.filter((s) => !s.presales).map((s) => `<span class="orcv3-ta-share-chip" data-user="${esc(s.user)}" title="${esc(s.user)} · ${canManageAccess ? __("click to change") : __("shared user")}" style="display:inline-flex;align-items:center;gap:5px;background:#fef3c7;color:#b45309;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:${canManageAccess ? "pointer" : "default"};">${esc(s.name)} · ${esc(canTxt(s))}${canManageAccess ? `<button type="button" class="orcv3-ta-share-x" title="${__("Stop sharing")}" style="width:14px;height:14px;border-radius:50%;background:#fde68a;color:#b45309;display:inline-flex;align-items:center;justify-content:center;font-size:11px;line-height:1;border:none;cursor:pointer;padding:0;">×</button>` : ""}</span>`).join("")}
			${canManageAccess ? `<button type="button" class="orcv3-ta-btn-add-person" style="display:inline-flex;align-items:center;gap:4px;border:1.5px dashed #93c5fd;background:#fff;color:#2563eb;border-radius:999px;padding:2px 10px;font-size:11px;font-weight:600;cursor:pointer;">+ ${__("Add person")}</button>
			<div class="orcv3-ta-share-find" style="display:none;width:100%;"></div>` : (shares.filter((s) => !s.presales).length ? "" : '<span style="color:#94a3b8;">—</span>')}`);
		const ps = shares.filter((s) => s.presales);
		$box.find(".orcv3-ta-presales").html(ps.length ? ps.map((s) => `<span class="orcv3-ta-share-chip" data-user="${esc(s.user)}" title="${esc(s.role || "")} · ${canManageAccess ? __("click to change") : __("pre-sales user")}" style="display:inline-flex;align-items:center;gap:6px;background:#f3e8ff;color:#7c3aed;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:${canManageAccess ? "pointer" : "default"};">${esc(s.name)} · ${esc(canTxt(s))}${canManageAccess ? `<button type="button" class="orcv3-ta-share-x" title="${__("Stop sharing")}" style="width:14px;height:14px;border-radius:50%;background:#e9d5ff;color:#7c3aed;display:inline-flex;align-items:center;justify-content:center;font-size:11px;line-height:1;border:none;cursor:pointer;padding:0;">×</button>` : ""}</span>`).join("") : '<span style="color:#94a3b8;">—</span>');
	};
	const openPanel = (user, label) => {
		const cur = shares.find((s) => s.user === user);
		const nm = cur ? cur.name : (label || this.userFullName(user) || user);
		$panel.html(`<div style="margin-top:12px;border:1.5px solid #2f4de0;border-radius:12px;padding:12px;">
			<b style="font-size:13px;color:#0f172a;">${cur ? __("Change access for {0}", [esc(nm)]) : __("Share with {0}", [esc(nm)])}</b>
			<div style="font-size:11.5px;color:#64748b;margin:2px 0 10px;">${__("Tick what {0} can do on this ORC. Their role can still limit it.", [esc(nm)])}</div>
			<div style="display:flex;flex-direction:column;gap:6px;">
				${opt("view", __("View · always"), __("See it in lists and reports: name, customer, partner, amount"), true, true)}
				${opt("read", __("Read · always"), __("Open full details: items, bank details, notes, files, history"), true, true)}
				${opt("write", __("Edit"), __("Change status, items, details; add notes and files"), cur ? !!cur.write : false, false)}
				${opt("share", __("Share"), __("Share this ORC with other people or teams"), cur ? !!cur.share : false, false)}
			</div>
			<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">
				<button type="button" class="orcv3-sp-cancel" style="border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:8px;padding:6px 14px;font-size:12.5px;font-weight:600;cursor:pointer;">${__("Cancel")}</button>
				<button type="button" class="orcv3-sp-save" data-user="${esc(user)}" style="background:#2f4de0;color:#fff;border:none;border-radius:8px;padding:6px 16px;font-size:12.5px;font-weight:600;cursor:pointer;">${cur ? __("Save") : __("Share")}</button>
			</div></div>`);
	};

	$box.on("click.orcv3ta", ".orcv3-ta-btn-add-person", () => {
		if (!canManageAccess) return;
		inlinePicker($shared.find(".orcv3-ta-share-find"), { kind: "person", onPick: (u, label) => openPanel(u, label) });
	});
	$box.on("click.orcv3ta", ".orcv3-ta-share-chip", (e) => {
		if (!canManageAccess) return;
		if ($(e.target).closest(".orcv3-ta-share-x").length) return;
		openPanel($(e.currentTarget).attr("data-user"));
	});
	$box.on("click.orcv3ta", ".orcv3-ta-share-x", (e) => {
		if (!canManageAccess) return;
		e.stopPropagation();
		const user = $(e.currentTarget).closest(".orcv3-ta-share-chip").attr("data-user");
		frappe.call({ method: API_TA + "unshare_orc", args: { name: doc.name, user } }).then((r) => {
			$panel.empty();
			drawShares(r.message);
			this.toast(__("Removed"), "orange");
		});
	});
	$box.on("change.orcv3ta", ".orcv3-ta-share-panel .orcv3-sp-opt input", (e) => {
		const on = e.currentTarget.checked;
		$(e.currentTarget).closest(".orcv3-sp-opt").css({ background: on ? "#eef2ff" : "#fff", "border-color": on ? "#c7d2fe" : "#e2e8f0" });
	});
	$box.on("click.orcv3ta", ".orcv3-sp-cancel", () => {
		$panel.empty();
		$shared.find(".orcv3-ta-share-find").hide().empty();
	});
	$box.on("click.orcv3ta", ".orcv3-sp-save", (e) => {
		const user = $(e.currentTarget).attr("data-user");
		const k = (key) => ($panel.find(`input[data-k="${key}"]`).is(":checked") ? 1 : 0);
		frappe.call({ method: API_TA + "share_orc", args: { name: doc.name, user, write: k("write"), share: k("share"), credit: 0 } })
			.then((r) => {
				$panel.empty();
				drawShares(r.message);
				this.toast(__("Saved"));
			});
	});

	frappe.call({ method: API_TA + "get_orc_shares", args: { name: doc.name } }).then((r) => drawShares(r.message));

	const dash = '<span style="color:#94a3b8;">—</span>';
	frappe.call({ method: API_TA + "get_team_access", args: { name: doc.name } }).then((r) => {
		const m = r.message || {};
		$box.find(".orcv3-ta-reports").html((m.reports_to || []).length ? m.reports_to.map((n) => esc(n)).join(" → ") : dash);

		const ownerTeams = m.owner_teams || [];
		if (ownerTeams.length) {
			const badges = ownerTeams.map((t) => `
				<span class="orcv3-ta-sales-team-btn" data-team="${esc(t.name)}" title="${__("Click to view members of {0}", [esc(t.label || t.name)])}" style="display:inline-flex;align-items:center;gap:5px;background:#e0f2fe;color:#0369a1;border:1px solid #bae6fd;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:pointer;">
					<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
					${esc(t.label || t.name)}
					<span style="display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;border-radius:50%;background:#bae6fd;color:#0284c7;font-size:10px;">
						<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
					</span>
				</span>
			`).join("");
			const splitInfo = (m.sales_team || []).length ? `<span style="color:#64748b;font-size:11.5px;margin-left:4px;">(${m.sales_team.map((s) => `${esc(s.name)} ${flt(s.pct)}%`).join(", ")})</span>` : "";
			$box.find(".orcv3-ta-sales").html(`<div style="display:inline-flex;align-items:center;flex-wrap:wrap;gap:4px;">${badges}${splitInfo}</div>`);
		} else if ((m.sales_team || []).length) {
			$box.find(".orcv3-ta-sales").html(m.sales_team.map((s) => `${esc(s.name)} ${flt(s.pct)}%`).join(" · "));
		} else {
			$box.find(".orcv3-ta-sales").html(dash);
		}

		const custTeams = m.customer_teams || [];
		if (custTeams.length) {
			const custBadges = custTeams.map((t) => `
				<span class="orcv3-ta-cust-team-btn" data-team="${esc(t)}" title="${__("Click to view members of {0}", [esc(t)])}" style="display:inline-flex;align-items:center;gap:5px;background:#d1fae5;color:#047857;border:1px solid #a7f3d0;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:pointer;">
					<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
					${esc(t)}
					<span style="display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;border-radius:50%;background:#a7f3d0;color:#047857;font-size:10px;">
						<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
					</span>
				</span>
			`).join("");
			$box.find(".orcv3-ta-cust").html(`<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">${custBadges}</div><span style="font-size:11px;color:#64748b;line-height:1.35;">${__("Teams set on this customer")}</span>`);
		} else {
			$box.find(".orcv3-ta-cust").html(dash);
		}

		$box.find(".orcv3-ta-brand").html((m.brands || []).length
			? m.brands.map((b) => `<span style="background:#ffedd5;color:#c2410c;border-radius:6px;padding:2px 8px;font-size:11px;font-weight:700;">${esc(b.brand)}</span>${b.head ? `<span style="color:#64748b;font-size:12px;">${__("head")}: <b style="color:#0f172a;font-weight:700;">${esc(b.head)}</b></span>` : ""}`).join(" ")
			: dash);
	});

	$box.on("click.orcv3ta", ".orcv3-ta-sales-team-btn", (e) => {
		showTeamMembersBox($box.find(".orcv3-ta-sales-members-box"), $(e.currentTarget).attr("data-team"));
	});
	$box.on("click.orcv3ta", ".orcv3-ta-cust-team-btn", (e) => {
		showTeamMembersBox($box.find(".orcv3-ta-cust-members-box"), $(e.currentTarget).attr("data-team"));
	});

	let seeData = null;
	const WHY = { "Own record": __("Owner"), "Their people": __("Manager"), "Team": __("Team"), "Global or shared": __("Global / shared"), "System Manager": __("Admin"), "Access engine": __("Role") };
	const WHY_C = { "Own record": ["#fce7f3", "#db2777"], "Their people": ["#e0e7ff", "#3730a3"], "Team": ["#dbeafe", "#1d4ed8"], "Global or shared": ["#dcfce7", "#15803d"], "System Manager": ["#fee2e2", "#b91c1c"] };
	const drawSeeList = () => {
		const cols = "display:grid;grid-template-columns:minmax(0,1fr) 86px 64px;gap:6px;";
		$box.find(".orcv3-ta-seelist").html(`<div style="margin-top:10px;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
			<div style="${cols}padding:7px 10px;background:#f8fafc;font-size:10.5px;font-weight:700;color:#64748b;letter-spacing:.04em;text-transform:uppercase;"><span>${__("Person")}</span><span>${__("Why")}</span><span style="text-align:right;">${__("Can")}</span></div>
			<div style="max-height:260px;overflow-y:auto;">${(seeData.people || []).map((p) => {
			const c = WHY_C[p.why] || ["#f1f5f9", "#475569"];
			return `<div style="${cols}align-items:center;padding:6px 10px;border-top:1px solid #f1f5f9;font-size:12px;">
					<span style="min-width:0;line-height:1.25;"><b style="display:block;font-weight:600;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(p.name)}</b><span style="display:block;font-size:10.5px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${esc(p.detail)}">${esc(p.detail || p.user)}</span></span>
					<span><span style="background:${c[0]};color:${c[1]};border-radius:999px;padding:1px 8px;font-size:10.5px;font-weight:600;white-space:nowrap;">${esc(WHY[p.why] || p.why)}</span></span>
					<span style="text-align:right;font-size:11px;color:#334155;">${esc(p.can || __("View"))}</span></div>`;
		}).join("")}</div></div>`);
	};
	frappe.call({ method: API_TA + "get_who_can_see", args: { name: doc.name } }).then((r) => {
		seeData = r.message || { count: 0, people: [] };
		$box.find(".orcv3-ta-count").css("color", "#475569").html(`<b style="color:#0f172a;font-weight:700;">${seeData.count} ${seeData.count === 1 ? __("person") : __("people")}</b> ${__("can see this ORC")}`);
	});
	$box.on("click.orcv3ta", ".orcv3-ta-view-list", (e) => {
		e.preventDefault();
		if (!seeData) return;
		const $l = $box.find(".orcv3-ta-seelist"), $a = $(e.currentTarget);
		if ($l.is(":visible")) {
			$l.hide();
			$a.text(__("View list →"));
			return;
		}
		drawSeeList();
		$l.show();
		$a.text(__("Hide ↑"));
	});
}
openReassignModal(doc) {
	const esc = this.esc.bind(this);
	const docId = doc.name || "";
	const cust = doc.customer_name || "";
	const brand = ((doc.items || []).find((x) => x.brand) || {}).brand || "";
	const partner = doc.sales_partner || "";
	const ownerUid = doc.owner || "";
	let currentOwner = doc.owner_name || (ownerUid ? this.userFullName(ownerUid) : null) || ownerUid || "";
	if (currentOwner === "You" || currentOwner === __("You")) {
		currentOwner = (frappe.boot && frappe.boot.user && (frappe.boot.user.fullname || frappe.boot.user.full_name))
			|| (typeof frappe.user_info === "function" && frappe.user_info(ownerUid) && frappe.user_info(ownerUid).fullname)
			|| (ownerUid === "Administrator" ? "Administrator" : ownerUid)
			|| "";
	}

	$(".orcv3-reassign-ov").remove();

	const $ov = $(`
		<div class="orc-ov orcv3-reassign-ov" style="position:fixed;inset:0;z-index:2000;background:rgba(15,23,42,0.48);backdrop-filter:blur(2px);display:flex;align-items:center;justify-content:center;padding:16px;overflow-y:auto;">
			<div class="orcv3-reassign-dialog" style="background:#fff;width:540px;max-width:100%;border-radius:14px;box-shadow:0 20px 40px rgba(15,23,42,0.2);padding:24px;position:relative;animation:orcv3FadeIn 0.2s ease-out;box-sizing:border-box;">
				<div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:18px;">
					<div>
						<h3 style="font-size:17.5px;font-weight:700;color:#0f172a;margin:0 0 4px;">${__("Reassign {0}", [esc(docId)])}</h3>
						<div style="font-size:12.5px;color:#64748b;font-weight:500;">
							${[esc(cust), esc(brand), esc(partner)].filter(Boolean).join(" · ")}
						</div>
					</div>
					<button type="button" class="orcv3-reassign-close" style="width:28px;height:28px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;color:#64748b;display:flex;align-items:center;justify-content:center;font-size:16px;cursor:pointer;padding:0;transition:all 0.15s;" title="${__("Close")}">
						<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
					</button>
				</div>

				<div style="display:grid;grid-template-columns:1fr 24px 1.25fr;align-items:center;gap:8px;margin-bottom:12px;">
					<div>
						<label style="display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:6px;">${__("From")}</label>
						<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:9px 12px;display:flex;align-items:center;gap:6px;min-height:40px;box-sizing:border-box;min-width:0;overflow:hidden;">
							<b style="font-size:13px;color:#0f172a;white-space:nowrap;">${esc(currentOwner)}</b>
							<span style="font-size:11.5px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(ownerUid)}</span>
						</div>
					</div>
					<div style="text-align:center;padding-top:20px;color:#94a3b8;font-size:16px;font-weight:600;">→</div>
					<div>
						<label style="display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:6px;">${__("To")}</label>
						<div class="orcv3-reassign-to-wrap"></div>
					</div>
				</div>

				<div style="display:flex;align-items:center;gap:8px;font-size:12.5px;margin-bottom:16px;">
					<span style="color:#64748b;">${__("New team")}</span>
					<span id="orcv3-reassign-team-chip" style="background:#eff6ff;color:#2563eb;font-weight:700;font-size:12px;padding:2px 10px;border-radius:999px;">—</span>
					<span style="color:#64748b;">${__("from the new owner")}</span>
				</div>

				<div style="background:#fffdf0;border:1px solid #fef08a;border-radius:10px;padding:12px 14px;display:flex;align-items:flex-start;gap:10px;margin-bottom:16px;">
					<input type="checkbox" id="orcv3-reassign-keep-chk" checked style="width:16px;height:16px;accent-color:#2563eb;cursor:pointer;margin-top:2px;">
					<label for="orcv3-reassign-keep-chk" style="margin:0;cursor:pointer;">
						<b style="display:block;font-size:13px;color:#78350f;font-weight:700;">${__("Keep {0}'s access", [esc(currentOwner)])}</b>
						<span style="display:block;font-size:11.5px;color:#92400e;margin-top:2px;line-height:1.35;">${__('Only for this ORC. They\'ll be added under "Shared with".')}</span>
					</label>
				</div>

				<div style="margin-bottom:16px;">
					<label style="display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:6px;">${__("Reason")}</label>
					<div style="position:relative;">
						<select id="orcv3-reassign-reason-select" style="width:100%;height:38px;border:1px solid #cbd5e1;border-radius:8px;padding:0 30px 0 12px;font-size:13px;color:#0f172a;background:#fff;appearance:none;cursor:pointer;outline:none;">
							<option value="Territory change" selected>${__("Territory change")}</option>
							<option value="Workload rebalancing">${__("Workload rebalancing")}</option>
							<option value="Leave of absence">${__("Leave of absence")}</option>
							<option value="Account reassignment">${__("Account reassignment")}</option>
							<option value="Escalation">${__("Escalation")}</option>
							<option value="Other">${__("Other")}</option>
						</select>
						<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="position:absolute;right:12px;top:13px;pointer-events:none;"><polyline points="6 9 12 15 18 9"></polyline></svg>
					</div>
				</div>

				<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:20px;">
					<div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:12px 14px;">
						<div style="font-size:11px;font-weight:700;color:#15803d;letter-spacing:0.5px;text-transform:uppercase;margin-bottom:8px;">${__("GETS ACCESS")}</div>
						<div id="orcv3-gets-access-list" style="display:flex;flex-direction:column;gap:5px;font-size:12.5px;color:#166534;font-weight:500;">
							<span style="color:#64748b">${__("Pick a person")}</span>
						</div>
					</div>
					<div style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:12px 14px;">
						<div style="font-size:11px;font-weight:700;color:#b91c1c;letter-spacing:0.5px;text-transform:uppercase;margin-bottom:8px;">${__("LOSES ACCESS")}</div>
						<div id="orcv3-loses-access-val" style="font-size:12.5px;color:#64748b;">
							${__("Nobody")}
						</div>
					</div>
				</div>

				<div style="border-top:1px solid #f1f5f9;padding-top:16px;display:flex;align-items:center;justify-content:flex-end;gap:10px;">
					<button type="button" class="orcv3-reassign-cancel-btn" style="border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:8px;padding:8px 18px;font-size:13px;font-weight:600;cursor:pointer;">${__("Cancel")}</button>
					<button type="button" class="orcv3-reassign-submit-btn" style="background:#2563eb;color:#fff;border:none;border-radius:8px;padding:8px 22px;font-size:13px;font-weight:600;cursor:pointer;box-shadow:0 1px 2px rgba(37,99,235,0.2);">${__("Reassign")}</button>
				</div>
			</div>
		</div>
	`).appendTo("body");

	const close = () => {
		$ov.remove();
		$(document).off("keydown.orcv3reassign");
	};

	$ov.find(".orcv3-reassign-close, .orcv3-reassign-cancel-btn").on("click", close);
	$ov.on("click", (e) => {
		if ($(e.target).hasClass("orcv3-reassign-ov")) close();
	});
	$(document).off("keydown.orcv3reassign").on("keydown.orcv3reassign", (e) => {
		if (e.key === "Escape") close();
	});

	const API = `${ORC_API}.`;
	const keep = () => $ov.find("#orcv3-reassign-keep-chk").is(":checked");
	const loadPreview = () => {
		const to = toCtl.get_value();
		if (!to) {
			$ov.find("#orcv3-reassign-team-chip").text("—");
			$ov.find("#orcv3-gets-access-list").html(`<span style="color:#64748b">${__("Pick a person")}</span>`);
			$ov.find("#orcv3-loses-access-val").text(__("Nobody"));
			return;
		}
		frappe.call({ method: API + "preview_reassign", args: { name: doc.name, to_user: to, keep_access: keep() ? 1 : 0 } }).then((r) => {
			if (toCtl.get_value() !== to) return;
			const p = r.message || {};
			$ov.find("#orcv3-reassign-team-chip").text((p.teams || []).join(", ") || __("No team"));
			$ov.find("#orcv3-gets-access-list").html((p.gets || []).length
				? p.gets.map((n) => `<div class="orcv3-ga-item">✓ ${esc(n)}</div>`).join("")
				: `<span style="color:#64748b">${__("Nobody new")}</span>`);
			$ov.find("#orcv3-loses-access-val").html((p.loses || []).length
				? p.loses.map((n) => `<div style="color:#b91c1c;font-weight:600">✕ ${esc(n)}</div>`).join("")
				: __("Nobody"));
		});
	};

	const toCtl = frappe.ui.form.make_control({
		parent: $ov.find(".orcv3-reassign-to-wrap"),
		df: {
			fieldtype: "Link",
			fieldname: "to_user",
			options: "User",
			placeholder: __("Search a person…"),
			get_query: () => ({ filters: { enabled: 1, user_type: "System User" } }),
			change: () => loadPreview(),
		},
		render_input: true,
	});
	if (toCtl && toCtl.refresh) toCtl.refresh();
	$ov.find("#orcv3-reassign-keep-chk").on("change", loadPreview);

	$ov.find(".orcv3-reassign-submit-btn").on("click", () => {
		const to = toCtl.get_value();
		if (!to) {
			this.toast(__("Pick a person"), "orange");
			return;
		}
		const $btn = $ov.find(".orcv3-reassign-submit-btn").prop("disabled", true).text(__("Reassigning…"));
		frappe.call({
			method: API + "reassign_orc",
			args: { name: doc.name, to_user: to, keep_access: keep() ? 1 : 0, reason: $ov.find("#orcv3-reassign-reason-select").val() },
		}).then((r) => {
			const m = r.message || {};
			doc.owner = m.owner;
			doc.owner_name = m.owner_name;
			close();
			this.reloadDetail();
			this.toast(__("Reassigned to {0}", [m.owner_name]));
		}).catch(() => {}).then(() => $btn.prop("disabled", false).text(__("Reassign")));
	});
}

renderDetailItems() {
	const doc = this.detail.doc;
	const items = doc.items || [];
	const canEdit = this.detail.can_write && doc.docstatus === 0;
	const $tbody = this.$content.find("#orc-d-items");
	this.$content.find("#orc-d-itemmeta").text(`${items.length} item${items.length === 1 ? "" : "s"} · Qty ${doc.total_qty || 0}`);

	if (!items.length) {
		$tbody.html(`<tr><td colspan="6" class="od-empty">${__("No items")}</td></tr>`);
		return;
	}

	const ctypeOptions = (this.formMeta && this.formMeta.commission_type && this.formMeta.commission_type.length > 1)
		? this.formMeta.commission_type
		: ["Unit Rate", "Value"];

	let html = items.map((i, idx) => {
		const isEditing = this.editingItemIdx === idx;
		const commAmt = i.commission_amount != null
			? flt(i.commission_amount)
			: (i.commission_type === "Value" ? flt(i.rate_value) : (i.commission_type === "Percentage" ? flt(i.qty) * (flt(i.rate_value) / 100) : flt(i.qty) * flt(i.rate_value)));

		if (isEditing) {
			return `
			<tr class="od-item-editing" data-idx="${idx}">
				<td>
					<input type="text" class="od-inline-input od-item-code-input" value="${this.esc(i.item_code || "")}" placeholder="Item Code" style="width:100%;font-weight:600;" />
					<input type="text" class="od-inline-input od-item-name-input" value="${this.esc(i.item_name || "")}" placeholder="Item Name (optional)" style="width:100%;margin-top:3px;font-size:11px;" />
				</td>
				<td class="orc-num">
					<input type="number" step="any" class="od-inline-input od-item-qty-input" value="${flt(i.qty) || 1}" style="width:70px;text-align:right;" />
				</td>
				<td class="orc-num">
					<input type="number" step="any" class="od-inline-input od-item-rate-input" value="${i.rate_value !== undefined ? flt(i.rate_value) : 0}" style="width:90px;text-align:right;" />
				</td>
				<td>
					<select class="od-inline-input od-item-ctype-input" style="width:110px;">
						${ctypeOptions.map(opt => `<option value="${this.esc(opt)}" ${i.commission_type === opt ? "selected" : ""}>${this.esc(opt)}</option>`).join("")}
					</select>
				</td>
				<td class="orc-num">
					<b class="od-item-live-amt" style="color:var(--orc-ink);">${this.fmtINR(commAmt)}</b>
				</td>
				<td style="white-space:nowrap;text-align:right;">
					<button type="button" class="od-item-act-btn save" data-act="save-item" data-idx="${idx}" title="${__("Save Row")}"><i class="ti ti-check"></i></button>
					<button type="button" class="od-item-act-btn cancel" data-act="cancel-item" data-idx="${idx}" title="${__("Cancel")}"><i class="ti ti-x"></i></button>
				</td>
			</tr>`;
		}
		return `
		<tr data-idx="${idx}">
			<td>
				<span class="od-chip od-link" data-open-item="${this.esc(i.item_code)}" style="cursor:pointer;" title="${__("View Item {0}", [this.esc(i.item_code)])}">${this.esc(i.item_code)}</span>
				<div class="orc-sub">${this.esc(i.item_name || "")}</div>
			</td>
			<td class="orc-num">${flt(i.qty)}</td>
			<td class="orc-num">${format_number(i.rate_value || 0)}</td>
			<td>${this.esc(i.commission_type || "—")}</td>
			<td class="orc-num"><b>${this.fmtINR(commAmt)}</b></td>
			<td style="white-space:nowrap;text-align:right;">
				${canEdit ? `
					<button type="button" class="od-item-btn" data-act="edit-item" data-idx="${idx}" title="${__("Edit Row")}"><i class="ti ti-pencil"></i></button>
					<button type="button" class="od-item-btn del" data-act="del-item" data-idx="${idx}" title="${__("Delete Row")}"><i class="ti ti-trash"></i></button>
				` : ""}
			</td>
		</tr>`;
	}).join("");
	$tbody.html(html);
}

startInlineEditField($row) {
	if (!this.detail || !this.detail.can_write || this.detail.doc.docstatus !== 0) return;
	this.$content.find(".od-kv-row.is-editing").each((_, el) => {
		const $r = $(el);
		$r.removeClass("is-editing");
		$r.find(".od-kv-editor").hide();
		$r.find(".od-kv-display").show();
	});
	$row.addClass("is-editing");
	$row.find(".od-kv-display").hide();
	const $editor = $row.find(".od-kv-editor");
	$editor.css("display", "inline-flex").show();
	const $input = $editor.find(".od-inline-input");
	$input.focus().select();
}

cancelInlineEditField($row) {
	$row.removeClass("is-editing");
	$row.find(".od-kv-editor").hide();
	$row.find(".od-kv-display").show();
}

saveInlineEditField($row) {
	const fieldname = $row.data("fieldname");
	const val = $row.find(".od-inline-input").val();
	$row.removeClass("is-editing");
	this.saveFieldInline(fieldname, val);
}

saveFieldInline(fieldname, value) {
	if (!this.currentName || !fieldname) return;
	const trimmed = (value || "").trim();
	this.call("update_orc_field", { name: this.currentName, fieldname, value: trimmed }).then((res) => {
		if (res) {
			this.detail = res;
			this.listDirty = true;
			this.renderDetail();
			this.toast(__("Field updated successfully"));
		}
	}).catch(() => {
		this.renderDetail();
	});
}

// ---- connections
renderConnections() {
	const conns = this.detail.connections || [];
	this.$content.find("#orc-pop-conn").html(`<div class="od-menu-h">${__("Linked documents")}</div>` +
		(conns.length ? conns.map((c, i) => `
			<div class="od-menu-i ${c.count ? "" : "od-off"}" data-conn="${i}">
				<span>${this.esc(c.label)}</span>
				<div class="od-menu-i-right">
					<small>${c.count}</small>
					${c.doctype === "Journal Entry" ? `
						<button type="button" class="od-menu-add-btn" data-add-doctype="${this.esc(c.doctype)}" title="${__("New Journal Entry for this ORC")}"><i class="ti ti-plus"></i></button>
					` : ""}
				</div>
			</div>`).join("") : `<div class="od-menu-empty">${__("No linked documents")}</div>`));
}

createJournalEntry() {
	this.closePopups(true);
	const doc = (this.detail && this.detail.doc) || {};
	const orcId = doc.name || this.currentName;
	if (!orcId) return;

	frappe.route_options = {
		orc_id: orcId,
		company: doc.company || "",
		pan_number: doc.pan_number || "",
	};

	frappe.model.with_doctype("Journal Entry", () => {
		frappe.new_doc("Journal Entry", {
			orc_id: orcId,
			company: doc.company || "",
			pan_number: doc.pan_number || "",
		});
	});
}

openConnection(i) {
	const c = (this.detail.connections || [])[i];
	if (!c || !c.count) return;
	this.closePopups(true);
	this.routeTo(c.doctype, c.names, c.filter_field, c.filter_value);
}

routeTo(doctype, names, filterField, filterValue) {
	names = Array.isArray(names) ? names : (names ? [names] : []);

	// If single document, open detail view directly
	if (names.length === 1) {
		const singleName = names[0];
		if (doctype === "Opportunity") {
			return frappe.set_route("opp-list-v3", singleName);
		}
		if (doctype === "Quotation") {
			return frappe.set_route("quote-list", singleName);
		}
		if (doctype === "Customer Order Form") {
			return frappe.set_route("cof-list-v3", singleName);
		}
		if (doctype === "ORC List") {
			frappe.set_route("orc-list-v3", singleName);
			return this.handleRoute();
		}
		if (doctype === "Journal Entry") {
			return frappe.set_route("Form", "Journal Entry", singleName);
		}
		return frappe.set_route("Form", doctype, singleName);
	}

	// Multiple documents -> navigate to respective page/list view with filter applied
	if (doctype === "Opportunity") {
		if (filterField && filterValue) {
			frappe.route_options = { [filterField]: filterValue };
		}
		return frappe.set_route("opp-list-v3");
	}

	if (doctype === "Quotation") {
		const oppId = filterValue || (this.detail && this.detail.doc && this.detail.doc.opportunity_id);
		if (oppId) {
			frappe.route_options = { opportunity: oppId };
		}
		return frappe.set_route("quote-list");
	}

	if (doctype === "Customer Order Form") {
		if (filterField && filterValue) {
			frappe.route_options = { [filterField]: filterValue };
		}
		return frappe.set_route("cof-list-v3");
	}

	if (doctype === "Journal Entry") {
		const orcName = (this.detail && this.detail.doc && this.detail.doc.name) || this.currentName;
		frappe.route_options = { orc_id: orcName };
		return frappe.set_route("List", "Journal Entry");
	}

	if (doctype === "ORC List") {
		return frappe.set_route("orc-list-v3");
	}

	// Fallback for standard Frappe DocTypes
	if (filterField && filterValue) {
		frappe.route_options = { [filterField]: filterValue };
	}
	frappe.set_route("List", doctype);
}
// ---- workflow
renderWorkflowMenu() {
	const doc = this.detail.doc;
	const tr = this.detail.transitions || [];
	const canWrite = this.detail.can_write && doc.docstatus === 0;
	const $wfBtn = this.$content.find('.od-actions [data-pop="wf"]');

	if (!canWrite || !tr || !tr.length) {
		$wfBtn.hide();
		return;
	}
	$wfBtn.show();

	this.$content.find("#orc-pop-wf").html(
		`<div class="od-menu-h">${__("Workflow")} · ${this.esc(doc.workflow_state || "—")}</div>` +
		tr.map((t) => `
			<div class="od-menu-i ${/reject|cancel|duplicate/i.test(t.action) ? "od-danger" : ""}" data-action="${this.esc(t.action)}">
				<span>${this.esc(t.action)}</span><small>→ ${this.esc(t.next_state)}</small>
			</div>`).join("")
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
// ---- activity (opp_list_v3 model)
userFullName(uid) {
	if (!uid) return "—";
	try {
		if (typeof frappe.user_info === "function") {
			const info = frappe.user_info(uid);
			if (info && info.fullname && info.fullname !== "You" && info.fullname !== __("You")) {
				return info.fullname;
			}
		}
		if (frappe.boot && frappe.boot.user_info && frappe.boot.user_info[uid]) {
			const info = frappe.boot.user_info[uid];
			if (info.fullname && info.fullname !== "You" && info.fullname !== __("You")) {
				return info.fullname;
			}
		}
		if (frappe.boot && frappe.boot.user && (uid === frappe.session.user || uid === frappe.boot.user.name)) {
			const fn = frappe.boot.user.fullname || frappe.boot.user.full_name;
			if (fn && fn !== "You" && fn !== __("You")) return fn;
		}
		if (frappe.user && typeof frappe.user.full_name === "function") {
			const fn = frappe.user.full_name(uid);
			if (fn && fn !== uid && fn !== "You" && fn !== __("You")) return fn;
		}
	} catch (e) { }
	return uid === "Administrator" ? "Administrator" : uid;
}

brandColor(b) {
	const PAL = [["#fff1f2", "#c81e3a"], ["#e0f2fe", "#0369a1"], ["#eef2ff", "#3730a3"], ["#ecfdf5", "#047857"], ["#fff7ed", "#c2410c"], ["#fdf4ff", "#a21caf"], ["#f0fdfa", "#0f766e"]];
	if (!b) return ["#f1f3f9", "#4b5270"];
	let h = 0;
	for (let i = 0; i < b.length; i++) h = (h * 31 + b.charCodeAt(i)) % 997;
	return PAL[h % PAL.length];
}

actTypes() {
	return {
		Note: ["#eef2ff", "#4338ca", "M14 3v4a1 1 0 0 0 1 1h4M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2zM9 13h6M9 17h4"],
		Call: ["#d9f7ea", "#047857", "M5 4h4l2 5l-2.5 1.5a11 11 0 0 0 5 5l1.5 -2.5l5 2v4a2 2 0 0 1 -2 2a16 16 0 0 1 -15 -15a2 2 0 0 1 2 -2"],
		Appointment: ["#fff0e2", "#c2410c", "M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2zM16 3v4M8 3v4M4 11h16"],
		Task: ["#ffe4e6", "#be123c", "M9 11l3 3l8 -8M20 12v6a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2h9"],
		Comment: ["#f1f3f9", "#4b5270", "M8 9h8M8 13h6M18 4a3 3 0 0 1 3 3v8a3 3 0 0 1 -3 3h-5l-5 3v-3h-2a3 3 0 0 1 -3 -3v-8a3 3 0 0 1 3 -3h12z"],
	};
}

async loadUsers() {
	if (this.users) return this.users;
	this.users = await frappe.db.get_list("User", { filters: { enabled: 1, user_type: "System User" }, fields: ["name", "full_name"], order_by: "full_name asc", limit: 500 });
	return this.users;
}

userPicker($host, users, selected, ph) {
	const esc = this.esc;
	const ini = (n) => (n || "?").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
	let q = "";
	$host.addClass("orc-ms").html(`<div class="box"></div><div class="list"></div>`);
	const draw = () => {
		const chips = selected.map((u) => {
			const x = users.find((y) => y.name === u) || { name: u, full_name: u };
			const c = this.brandColor(x.full_name);
			return `<span class="chip" style="background:${c[0]};color:${c[1]}"><span class="a">${esc(ini(x.full_name))}</span>${esc(x.full_name || x.name)}<button data-rm="${esc(u)}">×</button></span>`;
		}).join("");
		$host.find(".box").html(chips + `<input placeholder="${selected.length ? "Add more" : esc(ph)}" value="${esc(q)}">`);
		const list = users.filter((u) => !q || ((u.full_name || "") + " " + u.name).toLowerCase().includes(q.toLowerCase())).slice(0, 50);
		$host.find(".list").html(list.map((u) => {
			const on = selected.includes(u.name), c = this.brandColor(u.full_name);
			return `<button class="opt ${on ? "on" : ""}" data-u="${esc(u.name)}"><span class="a" style="background:${c[0]};color:${c[1]}">${esc(ini(u.full_name))}</span>
				<span><b>${esc(u.full_name || u.name)}</b><span class="s">${esc(u.name)}</span></span><span class="ck">${on ? "✓" : ""}</span></button>`;
		}).join("") || `<div style="padding:12px;color:#8a90ad;font-size:12px">No users found</div>`);
	};
	draw();
	$host.on("mousedown", ".opt", (e) => { e.preventDefault(); const u = $(e.currentTarget).data("u"); const i = selected.indexOf(u); i >= 0 ? selected.splice(i, 1) : selected.push(u); draw(); $host.find("input").trigger("focus"); });
	$host.on("click", "[data-rm]", (e) => { e.stopPropagation(); selected.splice(selected.indexOf($(e.currentTarget).data("rm")), 1); draw(); });
	$host.on("click", ".box", () => { $host.addClass("open"); $host.find("input").trigger("focus"); });
	$host.on("input", "input", (e) => { q = e.target.value; const pos = e.target.selectionStart; draw(); $host.find("input").trigger("focus")[0].setSelectionRange(pos, pos); });
	$host.on("focusout", () => setTimeout(() => { if (!$host[0].contains(document.activeElement)) { $host.removeClass("open"); } }, 120));
	return selected;
}

_getCaretCoordinates(textarea, position) {
	try {
		const div = document.createElement("div");
		const computed = window.getComputedStyle(textarea);
		const props = [
			"direction", "boxSizing", "width", "overflowX", "overflowY",
			"borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth",
			"paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
			"fontStyle", "fontVariant", "fontWeight", "fontStretch", "fontSize",
			"lineHeight", "fontFamily", "textAlign", "textTransform", "letterSpacing", "wordSpacing"
		];
		div.style.position = "absolute";
		div.style.visibility = "hidden";
		div.style.top = "0";
		div.style.left = "-9999px";
		div.style.whiteSpace = "pre-wrap";
		div.style.wordWrap = "break-word";
		props.forEach((p) => { if (computed[p]) div.style[p] = computed[p]; });
		div.style.width = (textarea.clientWidth || 500) + "px";
		div.textContent = (textarea.value || "").substring(0, position);
		const span = document.createElement("span");
		span.textContent = (textarea.value || "").substring(position, position + 1) || "@";
		div.appendChild(span);
		document.body.appendChild(div);
		const top = span.offsetTop - (textarea.scrollTop || 0);
		const left = span.offsetLeft - (textarea.scrollLeft || 0);
		const height = span.offsetHeight || 18;
		document.body.removeChild(div);
		return { top, left, height };
	} catch (e) {
		return { top: 8, left: 10, height: 18 };
	}
}

async loadActivity() {
	const doc = this.detail && this.detail.doc;
	if (!doc) return;
	const plain = (h) => $("<div>").html(h || "").text().trim();
	const today = frappe.datetime.get_today();

	const actData = await new Promise((resolve) => {
		frappe.call({
			method: "renewal_module.custom_module.page.orc_list_v3.orc_list_v3.get_orc_activities",
			args: { parent: doc.name },
			callback: (r) => resolve(r && r.message ? r.message : null),
			error: () => resolve(null)
		});
	});

	let notesList = [], callsList = [], apptsList = [], tasksList = [], commentsList = [];
	if (actData) {
		notesList = actData.notes || [];
		callsList = actData.calls || [];
		apptsList = actData.appointments || [];
		tasksList = actData.tasks || [];
		commentsList = actData.comments || [];
	}

	if (!notesList.length && doc.notes && doc.notes.length) {
		notesList = doc.notes;
	}

	const A = [];
	notesList.forEach((n) => A.push({
		type: "Note", id: n.name, title: "Note", body: plain(n.note),
		when: n.added_on || n.creation, by: n.added_by || n.owner, status: "Completed"
	}));
	callsList.forEach((c) => {
		const st = c.status || c.call_status || "";
		A.push({
			type: "Call", id: c.name, title: c.subject || c.call_subject || "Call", body: plain(c.description || c.notes || ""),
			when: c.start_date ? (c.start_date + (c.start_timing ? " " + c.start_timing : "")) : (c.custom_date || c.date || c.creation),
			by: c.owner, status: st === "Scheduled" ? "Scheduled" : "Completed",
			chips: [c.contact_name || c.name1 || c.contact || c.contact_person, c.direction || c.call_direction, st].filter(Boolean),
			_from_comm: c._from_comm
		});
	});
	apptsList.forEach((a) => A.push({
		type: "Appointment", id: a.name, title: a.subject || a.custom_subject || "Appointment", body: plain(a.customer_details || a.details || a.description || ""),
		when: a.scheduled_time || a.starts_on || a.creation, by: a.owner, status: (a.status === "Closed" || a.status === "Completed") ? "Completed" : "Scheduled",
		chips: [a.customer_name || a.party, a.customer_phone_number, a.customer_email].filter(Boolean),
		_from_event: a._from_event
	}));
	tasksList.forEach((t) => {
		const endDay = t.exp_end_date ? String(t.exp_end_date).slice(0, 10) : "";
		const prodChips = Array.isArray(t.products)
			? t.products.map((p) => (typeof p === "object" ? (p.item_code || p.name) : p)).filter(Boolean)
			: [];
		A.push({
			type: "Task", id: t.name, title: t.subject || "Task", body: plain(t.description || ""),
			when: t.exp_end_date || t.date || t.creation, by: t.owner,
			status: (t.status === "Completed" || t.status === "Closed") ? "Completed" : (endDay && endDay >= today ? "Scheduled" : (endDay ? "Scheduled" : "Completed")),
			chips: [t.priority ? t.priority + " priority" : "", t.status, ...prodChips.map((p) => "📦 " + p)].filter(Boolean),
			_from_todo: t._from_todo
		});
	});
	commentsList.forEach((c) => A.push({
		type: "Comment", id: c.name, title: this.userFullName(c.owner) + " commented", body: plain(c.content),
		when: c.creation, by: c.owner, status: "Completed"
	}));

	this.acts = A;
	this.actTab = this.actTab || "Activity";
	this.actFF = this.actFF || "Scheduled";
	this.renderActivity();
}

renderActivity() {
	if (!this.acts) {
		this.loadActivity();
		return;
	}
	const esc = this.esc, AT = this.actTypes();
	const today = frappe.datetime.get_today();
	const A = this.acts || [];
	const TABS = [["Activity", null], ["Notes", "Note"], ["Calls", "Call"], ["Appointments", "Appointment"], ["Tasks", "Task"], ["Comments", "Comment"]];
	const tabType = (TABS.find((t) => t[0] === this.actTab) || [])[1];
	const showFF = ["Call", "Appointment", "Task"].includes(tabType);
	const vis = A.filter((a) => !tabType ? a.status === "Scheduled" : a.type === tabType && (!showFF || this.actFF === "All" || a.status === this.actFF));
	const ini = (u) => this.userFullName(u || "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
	const fd = (s) => frappe.datetime.str_to_user((s || "").slice(0, 10));
	const tm = (s) => (s || "").length > 10 ? s.slice(11, 16) : "";
	const dayLabel = (s) => {
		const d = (s || "").slice(0, 10);
		if (d === today) return "Today";
		if (d === frappe.datetime.add_days(today, -1)) return "Yesterday";
		return (window.moment ? moment(d).format("ddd, DD MMM") : fd(d));
	};
	const PEN = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4l10.5 -10.5a2.8 2.8 0 0 0 -4 -4l-10.5 10.5v4"></path><path d="M13.5 6.5l4 4"></path></svg>`;

	const tabs = TABS.map(([k, t]) => {
		const on = this.actTab === k, c = t ? AT[t][1] : "#7c3aed", bg = t ? AT[t][0] : "#f5f3ff";
		const n = A.filter((a) => (t ? a.type === t : a.status === "Scheduled")).length;
		return `<button class="olv3-tab orc-tab ${on ? "on" : ""}" data-tab="${k}" style="${on ? `border:1.5px solid ${c};background:${bg};color:${c}` : ""}">
			<i style="background:${c}"></i>${k}<em style="${on ? `color:${c}` : ""}">${n}</em></button>`;
	}).join("");

	const item = (a, last) => {
		const t = AT[a.type], sched = a.status === "Scheduled";
		const overdue = sched && (a.when || "").slice(0, 10) < today;
		const card = overdue ? "border:1px solid #fecdd3;background:#fff7f8" : sched ? `border:1px solid ${t[1]}33;background:${t[0]}66` : "border:1px solid #eef1fb;background:#fff";
		const sts = overdue ? "background:#ffe4e6;color:#be123c" : sched ? "background:#fff1d6;color:#92400e" : "background:#e3f7ee;color:#065f46";
		const when = sched ? (a.type === "Task" ? (overdue ? "Overdue" : "Due " + fd(a.when)) : fd(a.when) + (tm(a.when) ? " · " + tm(a.when) : "")) : (tm(a.when) || fd(a.when)) + " · " + this.userFullName(a.by);
		const pal = this.brandColor(a.by || "");
		const canEdit = !a._from_comm && !a._from_event && !a._from_todo && a.type !== "Comment";
		return `<div class="olv3-fi orc-fi">
			<span class="rail"><span class="ico" style="background:${t[0]};color:${t[1]}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${t[2]}"></path></svg></span>${last ? "" : `<span class="ln"></span>`}</span>
			<div class="crd" style="${card}">
				${a.type === "Task" ? `<button class="tk ${sched ? "" : "done"}" data-task="${esc(a.id)}" data-from-todo="${a._from_todo ? "1" : "0"}" title="Mark done">${sched ? "" : "✓"}</button>` : ""}
				<div style="flex-grow:1;min-width:0">
					<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
						<b class="ttl ${a.type === "Task" && !sched ? "strike" : ""}">${esc(a.title)}</b>
						<span class="tg" style="background:${t[0]};color:${t[1]}">${a.type}</span>
						<span class="sts" style="${sts}">${overdue ? "Overdue" : a.status}</span>
						${canEdit ? `<button class="olv3-act-edit orc-act-edit" data-act-type="${a.type}" data-act-id="${esc(a.id)}" title="Edit ${a.type}">${PEN}</button>` : ""}
					</div>
					${a.body ? `<div class="body">${esc(a.body)}</div>` : ""}
					${(a.chips || []).length ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">${a.chips.map((c) => `<span class="fch">${esc(c)}</span>`).join("")}</div>` : ""}
				</div>
				<span style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;flex-shrink:0">
					<span class="when">${esc(when)}</span>
					<span class="olv3-av2 orc-av2" style="background:${pal[0]};color:${pal[1]}" title="${esc(this.userFullName(a.by))}">${esc(ini(a.by))}</span>
				</span>
			</div>
		</div>`;
	};

	const upcoming = vis.filter((a) => a.status === "Scheduled").sort((x, y) => (x.when < y.when ? -1 : 1));
	const done = vis.filter((a) => a.status !== "Scheduled").sort((x, y) => (x.when < y.when ? 1 : -1));
	const groups = [];
	if (upcoming.length) groups.push(["Upcoming", upcoming, "#92400e"]);
	done.forEach((a) => {
		const L = dayLabel(a.when);
		const g = groups.find((x) => x[0] === L);
		g ? g[1].push(a) : groups.push([L, [a], "#4b5270"]);
	});
	const feed = groups.map(([L, arr, c]) => `
		<div class="olv3-grp orc-grp"><b style="color:${c}">${esc(L)}</b><hr><span>${arr.length} item${arr.length > 1 ? "s" : ""}</span></div>
		${arr.map((a, k) => item(a, k === arr.length - 1)).join("")}`).join("")
		|| `<div class="olv3-empty od-empty">${!tabType ? "No pending activities. You are all caught up." : "Nothing here for this filter."}</div>`;

	const nUp = A.filter((a) => a.status === "Scheduled").length, nDone = A.length - nUp;
	const $box = this.$content.find("#orc-activity").html(`
		<div class="olv3-head orc-act-head"><b>Activity</b><span class="sub" style="font-size:11px">${nUp} upcoming · ${nDone} done</span></div>
		<div class="olv3-tabs orc-tabs">${tabs}</div>
		${showFF || tabType ? `<div class="olv3-sub orc-act-sub">
			${showFF ? `<span style="font-size:12px;color:#8a90ad">Show</span>
			<span class="olv3-ff orc-ff">${["Scheduled", "Completed", "All"].map((k) => `<button data-ff="${k}" class="${this.actFF === k ? "on" : ""}">${k}</button>`).join("")}</span>` : ""}
			${tabType ? `<button class="olv3-addact orc-addact" data-addact="${tabType}" style="background:${AT[tabType][1]}">
				<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"></path></svg>
				${{ Note: "Add note", Call: "Log call", Appointment: "Schedule appointment", Task: "Add task", Comment: "Add comment" }[tabType]}</button>` : ""}
		</div>` : ""}
		<div class="olv3-feed orc-feed">${feed}</div>`);

	$box.find("[data-tab]").on("click", (e) => { this.actTab = $(e.currentTarget).data("tab"); this.actFF = "Scheduled"; this.renderActivity(); });
	$box.find("[data-ff]").on("click", (e) => { this.actFF = $(e.currentTarget).data("ff"); this.renderActivity(); });
	$box.find("[data-addact]").on("click", (e) => this.openActForm($(e.currentTarget).data("addact")));
	$box.find(".olv3-act-edit, .orc-act-edit").on("click", (e) => {
		e.preventDefault();
		e.stopPropagation();
		const type = $(e.currentTarget).data("actType");
		const id = $(e.currentTarget).data("actId");
		this.openActForm(type, id);
	});
	$box.find("[data-task]").on("click", async (e) => {
		const id = $(e.currentTarget).data("task");
		const fromTodo = $(e.currentTarget).data("fromTodo") === "1" || $(e.currentTarget).data("fromTodo") === 1;
		const a = this.acts.find((x) => x.type === "Task" && String(x.id) === String(id));
		const newStatus = (a && a.status === "Scheduled") ? "Completed" : "Open";
		if (fromTodo) {
			await frappe.db.set_value("ToDo", id, "status", newStatus === "Completed" ? "Closed" : "Open");
		} else {
			await frappe.db.set_value("Task", id, "status", newStatus);
		}
		if (a) a.status = newStatus === "Completed" ? "Completed" : "Scheduled";
		this.renderActivity();
	});

	// Also update counts in attachments / audit box
	const files = (this.detail && this.detail.activity && this.detail.activity.files) || [];
	const audit = (this.detail && this.detail.activity && this.detail.activity.audit) || [];
	this.$content.find("#od-cnt-attachments").text(files.length);
	this.$content.find("#od-cnt-audit").text(audit.length);
	this.renderOtherPanes();
}

renderOtherPanes() {
	const a = (this.detail && this.detail.activity) || { files: [], audit: [] };
	const $c = this.$content;
	$c.find("#od-cnt-attachments").text(a.files.length);
	$c.find("#od-cnt-audit").text(a.audit.length);

	$c.find("#od-files").html(a.files.length ? a.files.map((f) => `
		<a class="od-file" href="${this.esc(f.file_url)}" target="_blank" rel="noopener">
			<div class="od-file-ic">${this.esc(((f.file_name || "").split(".").pop() || "").toUpperCase().slice(0, 4))}</div>
			<div style="flex:1;min-width:0;">
				<b title="${this.esc(f.file_name)}">${this.esc(f.file_name)}</b>
				<span class="orc-file-sub">${f.file_size ? this.fileSize(f.file_size) + " · " : ""}${this.esc(f.who)} · ${this.esc(this.when(f.creation))}</span>
			</div>
		</a>`).join("") : `<div class="od-empty" style="padding:14px 8px;font-size:12px;">${__("No attachments.")}</div>`);

	$c.find("#od-audit").html(a.audit.length ? a.audit.map((x) => `
		<div class="od-ev">
			<div class="od-ev-ic" style="background:var(--orc-accent-light);color:var(--orc-accent-dark);"><i class="ti ti-history"></i></div>
			<div class="od-ev-body">
				<div class="od-ev-top"><span class="od-ev-title">${this.esc(x.text)}</span><span class="od-ev-time">${this.esc(this.when(x.when))}</span></div>
				${x.detail ? `<div class="od-ev-text">${this.esc(x.detail)}</div>` : ""}
				<div class="od-ev-foot">${__("by")} ${this.esc(x.who)}</div>
			</div>
		</div>`).join("") : `<div class="od-empty">${__("No audit entries yet.")}</div>`);
}

setTab(tab) {
	this.tab = tab;
	this.renderOtherPanes();
}

async openActForm(type, docId = null, opts = {}) {
	const isEdit = Boolean(docId);
	const esc = this.esc, AT = this.actTypes(), t = AT[type], doc = this.detail.doc;
	const today = frappe.datetime.get_today();
	const TITLE = isEdit ? `Edit ${type}` : { Note: "Add note", Call: "Log call", Appointment: "Schedule appointment", Task: "Add task", Comment: "Add comment" }[type];
	const BTN_LABEL = isEdit ? "Save changes" : (type === "Call" ? "Log call" : { Note: "Save note", Appointment: "Schedule", Task: "Add task", Comment: "Post comment" }[type]);
	const contact = doc.contact_person || "";
	const segs = (name, optsList, on) => `<div class="seg" data-seg="${name}">${optsList.map(([v, dot]) => `<button data-v="${v}" class="${v === on ? "on" : ""}">${dot ? `<i style="background:${dot}"></i>` : ""}${v}</button>`).join("")}</div>`;

	const custSalesPerson = (this.detail && this.detail.customer_sales_person) || (doc.sales_person) || "";
	const custSalesTeam = (this.detail && this.detail.customer_sales_team) || [];
	const spDisplay = custSalesPerson || (custSalesTeam[0] ? custSalesTeam[0].sales_person : "") || frappe.session.user_fullname || frappe.session.user;

	if (type === "Call") {
		await new Promise((resolve) => frappe.require(["/assets/renewal_module/js/issue_themes/shared/call_contact_field.js"], resolve));
	}

	const BODY = {
		Note: `<div><div class="sec">NOTE <span style="color:#be123c">*</span></div><textarea data-k="text" style="height:140px" placeholder="Write a note about this ORC…"></textarea></div>`,
		Call: `
			<div><div class="sec">CALL STATUS</div>${segs("callSt", [["Scheduled", "#2f4de0"], ["Held", "#047857"], ["Cancelled", "#be123c"]], "Held")}</div>
			<div><div class="sec">DIRECTION</div>${segs("dir", [["Outbound"], ["Inbound"]], "Outbound")}</div>
			<div><div class="sec">SUBJECT <span style="color:#be123c">*</span></div><input data-k="text" placeholder="e.g. Follow-up call regarding commission / payout"></div>
			<div class="g2" style="margin-top:8px">
				<div><div class="sec">START DATE</div><input type="date" data-k="date" value="${today}"></div>
				<div><div class="sec">START TIME</div><input type="time" data-k="time" value="${window.moment ? moment().format("HH:mm") : "10:00"}"></div>
			</div>
			<div class="g2" style="margin-top:8px">
				<div><div class="sec">END DATE</div><input type="date" data-k="end_date" value="${today}"></div>
				<div><div class="sec">END TIME</div><input type="time" data-k="end_time" value="${window.moment ? moment().add(15, "minutes").format("HH:mm") : "10:15"}"></div>
			</div>
			<div class="g2" style="margin-top:8px">
				<div><div class="sec">REFERENCE TO</div><input value="${esc(doc.name)}" readonly style="background:#f8fafc;color:#6b7280;cursor:default;"></div>
				<div><div class="sec">SALES TEAM / PERSON</div><input data-k="sales_team_sp" value="${esc(spDisplay)}" readonly style="background:#f8fafc;color:#6b7280;cursor:default;"></div>
			</div>
			<div style="margin-top:8px"><div class="sec">CONTACT PERSON</div><div data-contact-host></div></div>
			<div style="margin-top:8px"><div class="sec">DESCRIPTION / SUMMARY</div><textarea data-k="body" placeholder="Call notes, discussion summary, next steps…"></textarea></div>`,
		Appointment: `
			<div><div class="sec">SUBJECT <span style="color:#be123c">*</span></div><input data-k="text" placeholder="e.g. Partner meeting, ORC verification"></div>
			<div class="g2">
				<div><div class="sec">DATE <span style="color:#be123c">*</span></div><input type="date" data-k="date" value="${frappe.datetime.add_days(today, 1)}"></div>
				<div><div class="sec">TIME <span style="color:#be123c">*</span></div><input type="time" data-k="time" value="11:00"></div>
			</div>
			<div class="when"></div>
			<div class="g2">
				<div><div class="sec">PARTY / CUSTOMER</div><div class="cust"><span class="av">${esc((doc.sales_partner || doc.customer_name || "?").slice(0, 2).toUpperCase())}</span>
					<span><b style="color:#2f4de0">${esc(doc.sales_partner || doc.customer_name || "")}</b><div class="s">${esc(contact)}</div></span></div></div>
				<div><div class="sec">PHONE</div><input data-k="phone" placeholder="Phone number"></div>
			</div>
			<div style="margin-top:8px"><div class="sec">EMAIL <span style="color:#be123c">*</span></div><input type="email" data-k="email" value="${esc(frappe.session.user)}" placeholder="contact@email.com"></div>
			<div style="margin-top:8px"><div class="sec">PARTICIPANTS</div><div data-ms="pp"></div></div>
			<div style="margin-top:8px"><div class="sec">DETAILS / AGENDA</div><textarea data-k="body" placeholder="Appointment agenda, location, meeting link…"></textarea></div>`,
		Task: `
			<div><div class="sec">SUBJECT <span style="color:#be123c">*</span></div><input data-k="text" placeholder="e.g. Verify PAN details and commission slab"></div>
			<div><div class="sec">PRIORITY</div>${segs("prio", [["Low", "#64748b"], ["Medium", "#b45309"], ["High", "#be123c"]], "Medium")}</div>
			<div class="g2">
				<div><div class="sec">EXPECTED END DATE</div><input type="date" data-k="date" value="${frappe.datetime.add_days(today, 1)}"></div>
				<div><div class="sec">TIME</div><input type="time" data-k="time" value="18:00"></div>
			</div>
			<div class="when"></div>
			<div><div class="sec">ASSIGN TO <span style="color:#be123c">*</span></div><div data-ms="as"></div></div>
			<div class="orc-task-products-sec" style="margin-top:8px">
				<div class="sec" style="display:flex;align-items:center;justify-content:space-between">
					<span>PRODUCTS / SOLUTIONS</span>
					<button type="button" class="orc-task-add-prod-btn" data-act="task-add-prod" style="font-size:11px;color:#2f4de0;background:none;border:none;cursor:pointer;font-weight:600">+ Add product</button>
				</div>
				<div class="orc-task-products-list" style="display:flex;flex-wrap:wrap;gap:6px;min-height:28px;align-items:center;padding:4px 0">
					<span class="sub orc-task-no-prods" style="color:#94a3b8;font-size:12px">No products linked</span>
				</div>
			</div>
			<div style="margin-top:8px"><div class="sec">DESCRIPTION</div><textarea data-k="body" placeholder="Task description and instructions for assignee…"></textarea></div>`,
		Comment: `
			<div class="rel-wrap" style="position:relative;">
				<div class="sec">COMMENT <span style="color:#be123c">*</span></div>
				<textarea data-k="text" id="orcCommentText" style="height:140px" placeholder="Write a comment… type @ to mention someone"></textarea>
				<div id="orcMentionDropdown" class="mention-dropdown hidden"></div>
			</div>`,
	};

	$(".orc-af-ov").remove();
	const $ov = $(`
		<div class="orc-af-ov">
			<div class="orc-af-dlg ${type === "Comment" ? "orc-af-comment" : ""}" style="--ac:${t[1]};--acbg:${t[0]}" role="dialog" aria-label="${TITLE}">
				<div class="hd" style="background:${t[0]};border-bottom:none;">
					<span class="ico" style="color:${t[1]}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${t[2]}"></path></svg></span>
					<div style="flex-grow:1"><div class="ttl" style="color:${t[1]}">${TITLE}</div>
					<div style="font-size:12px;color:#5b6180;margin-top:2px">${esc(doc.name)} · ${esc(doc.sales_partner || doc.customer_name || "")}</div></div>
					<button class="x" data-act="close" aria-label="Close">×</button>
				</div>
				<div class="bd">${BODY[type]}</div>
				<div class="ft"><button class="c" data-act="close">Cancel</button><button class="s" data-act="save" style="background:${t[1]}">${BTN_LABEL}</button></div>
			</div>
		</div>`).appendTo("body");

	const close = () => { $ov.remove(); $(document).off("keydown.orcaf"); };
	$(document).on("keydown.orcaf", (e) => { if (e.key === "Escape") close(); });
	$ov.on("mousedown", (e) => { if (e.target === $ov[0]) close(); });
	$ov.on("click", '[data-act="close"]', close);

	const val = (k) => ($ov.find(`[data-k="${k}"]`).val() || "").trim();
	const seg = (n) => $ov.find(`[data-seg="${n}"] button.on`).data("v");
	$ov.on("click", ".seg button", (e) => { $(e.currentTarget).addClass("on").siblings().removeClass("on"); syncBtn(); });
	const syncWhen = () => {
		const d = val("date"), tm = val("time");
		$ov.find(".when").text(d ? (type === "Task" ? "Due " : "") + (window.moment ? moment(`${d} ${tm || "00:00"}`).format("ddd, DD MMM · h:mm A") : d) : "");
	};
	$ov.on("input change", '[data-k="date"],[data-k="time"]', syncWhen);
	syncWhen();
	const syncBtn = () => {
		if (type === "Call" && !isEdit) $ov.find('[data-act="save"]').text(seg("callSt") === "Scheduled" ? "Schedule call" : "Log call");
	};

	let pp = [], as = [frappe.session.user];
	if (type === "Appointment" || type === "Task") {
		const users = await this.loadUsers();
		if (type === "Appointment") pp = this.userPicker($ov.find('[data-ms="pp"]'), users, [frappe.session.user], "Search & select participants");
		if (type === "Task") as = this.userPicker($ov.find('[data-ms="as"]'), users, as, "Search & select users");
	}

	let selectedProducts = [];
	let renderTaskProducts = null;
	if (type === "Task") {
		// Populate products from doc.items by default if available
		if (doc.items && doc.items.length) {
			doc.items.forEach((item) => {
				if (item.item_code && !selectedProducts.some((x) => x.item_code === item.item_code)) {
					selectedProducts.push({
						item_code: item.item_code,
						item_name: item.item_name || item.item_code,
						brand: item.brand || ""
					});
				}
			});
		}

		const $prodList = $ov.find(".orc-task-products-list");
		renderTaskProducts = () => {
			if (!selectedProducts.length) {
				$prodList.html(`<span class="sub orc-task-no-prods" style="color:#94a3b8;font-size:12px">No products linked</span>`);
				return;
			}
			$prodList.html(selectedProducts.map((p, idx) => {
				const c = this.brandColor(p.brand || p.item_name);
				const nm = p.item_name || p.item_code;
				return `<span class="orc-task-prod-pill" style="display:inline-flex;align-items:center;gap:6px;background:#fff;border:1px solid #cbd5e1;padding:3px 8px;border-radius:6px;font-size:12px;color:#1e293b">
					<span style="display:inline-block;width:16px;height:16px;line-height:16px;text-align:center;border-radius:4px;background:${c[0]};color:${c[1]};font-size:10px;font-weight:700">${esc((p.brand || nm || "?")[0].toUpperCase())}</span>
					<b style="font-weight:600">${esc(nm)}</b>
					<button type="button" class="orc-task-prod-del" data-p-idx="${idx}" style="background:none;border:none;color:#94a3b8;cursor:pointer;padding:0 2px;font-size:14px;line-height:1;margin-left:2px" title="Remove product">×</button>
				</span>`;
			}).join(""));
		};
		renderTaskProducts();

		$ov.on("click", ".orc-task-prod-del", (e) => {
			e.stopPropagation();
			const idx = +$(e.currentTarget).data("p-idx");
			if (!isNaN(idx) && idx >= 0 && idx < selectedProducts.length) {
				selectedProducts.splice(idx, 1);
				renderTaskProducts();
			}
		});

		$ov.on("click", '[data-act="task-add-prod"]', (e) => {
			e.stopPropagation();
			const d = new frappe.ui.form.ControlLink({
				df: { options: "Item", label: "Select Item" },
				parent: $("<div>").appendTo("body"),
				only_input: true
			});
			const prodDlg = new frappe.ui.Dialog({
				title: __("Add Product to Task"),
				fields: [{ fieldtype: "Link", options: "Item", fieldname: "item_code", label: __("Item"), reqd: 1 }],
				primary_action_label: __("Add"),
				primary_action: (values) => {
					if (values.item_code && !selectedProducts.some((x) => x.item_code === values.item_code)) {
						selectedProducts.push({
							item_code: values.item_code,
							item_name: values.item_code,
							brand: ""
						});
						renderTaskProducts();
					}
					prodDlg.hide();
				}
			});
			prodDlg.show();
		});
	}

	$ov.find('[data-k="text"]').trigger("focus");

	// @-mention autocomplete for Comment
	const mentionMap = {};
	if (type === "Comment") {
		const $dd = $ov.find("#orcMentionDropdown");
		const $ta = $ov.find("#orcCommentText");
		let activeIndex = 0;
		let mentionList = [];

		const selectMention = (name, email) => {
			if (!name || !email) return;
			const ta = $ta[0];
			const caret = ta.selectionStart;
			const before = ta.value.slice(0, caret).replace(/@([^\s@]*)$/, "@" + name + " ");
			const after = ta.value.slice(caret);
			ta.value = before + after;
			mentionMap[name] = email;
			$dd.addClass("hidden").hide();
			ta.focus();
			const pos = before.length;
			ta.setSelectionRange(pos, pos);
		};

		const updateActiveItem = () => {
			const $items = $dd.find(".mention-item");
			$items.removeClass("active");
			if ($items.length && activeIndex >= 0 && activeIndex < $items.length) {
				$items.eq(activeIndex).addClass("active");
				const el = $items.eq(activeIndex)[0];
				if (el && typeof el.scrollIntoView === "function") {
					el.scrollIntoView({ block: "nearest" });
				}
			}
		};

		$ta.on("keydown.orcm", (e) => {
			if ($dd.is(":visible") && !$dd.hasClass("hidden") && mentionList.length) {
				if (e.key === "ArrowDown") {
					e.preventDefault();
					activeIndex = (activeIndex + 1) % mentionList.length;
					updateActiveItem();
					return;
				}
				if (e.key === "ArrowUp") {
					e.preventDefault();
					activeIndex = (activeIndex - 1 + mentionList.length) % mentionList.length;
					updateActiveItem();
					return;
				}
				if (e.key === "Enter" || e.key === "Tab") {
					e.preventDefault();
					const chosen = mentionList[activeIndex] || mentionList[0];
					if (chosen) selectMention(chosen.full_name || chosen.name, chosen.name);
					return;
				}
				if (e.key === "Escape") {
					e.preventDefault();
					$dd.addClass("hidden").hide();
					return;
				}
			}
		});

		$ta.on("input.orcm keyup.orcm", async (e) => {
			if (["ArrowDown", "ArrowUp", "Enter"].includes(e.key) && $dd.is(":visible")) return;
			const ta = e.currentTarget;
			const caret = ta.selectionStart;
			const before = (ta.value || "").slice(0, caret);
			const m = before.match(/@([^\s@]*)$/);
			if (!m) { $dd.addClass("hidden").hide(); return; }
			const q = (m[1] || "").toLowerCase();
			const users = await this.loadUsers();
			mentionList = (users || []).filter((u) => !q || ((u.full_name || "") + " " + u.name).toLowerCase().includes(q)).slice(0, 8);
			if (!mentionList.length) { $dd.addClass("hidden").hide(); return; }
			activeIndex = 0;

			const ini = (n) => (n || "?").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
			$dd.html(mentionList.map((u, idx) => `
				<div class="mention-item ${idx === 0 ? "active" : ""}" data-email="${esc(u.name)}" data-name="${esc(u.full_name || u.name)}">
					<div class="mention-avatar">${esc(ini(u.full_name || u.name))}</div>
					<div style="flex-grow:1;min-width:0">
						<div class="mention-name">${esc(u.full_name || u.name)}</div>
						<div class="mention-role">${esc(u.name)}</div>
					</div>
				</div>`).join(""));

			const coords = this._getCaretCoordinates(ta, caret);
			const taOffsetTop = ta.offsetTop || 28;
			const taOffsetLeft = ta.offsetLeft || 0;
			let ddTop = taOffsetTop + (coords.top || 8) + (coords.height || 18) + 4;
			let ddLeft = taOffsetLeft + (coords.left || 8);
			const maxLeft = Math.max(10, (ta.offsetWidth || 500) - 310);
			ddLeft = Math.min(Math.max(10, ddLeft), maxLeft);
			if ((coords.top || 0) > 75) {
				ddTop = Math.max(10, taOffsetTop + (coords.top || 8) - 195);
			}
			$dd.css({ top: ddTop + "px", left: ddLeft + "px" }).removeClass("hidden").show();
		});

		$ov.on("click", ".mention-item", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const $item = $(e.currentTarget);
			selectMention($item.data("name"), $item.data("email"));
		});

		$ov.on("click", (e) => {
			if (!$(e.target).closest("#orcCommentText, #orcMentionDropdown").length) {
				$dd.addClass("hidden").hide();
			}
		});
	}

	let callContact = null;
	if (type === "Call") {
		// An ORC's contact can belong to the customer or to the sales partner
		callContact = renewal_module.call_contact_field.create({
			$host: $ov.find("[data-contact-host]"),
			parties: [{ type: "Customer", name: doc.customer_name }, { type: "Sales Partner", name: doc.sales_partner }],
		});
		if (!isEdit) callContact.set(doc.contact_person);
	}

	// Pre-populate fields in Edit Mode
	if (isEdit) {
		if (type === "Note") {
			const existing = (doc.notes || []).find((n) => String(n.name) === String(docId)) || (this.acts || []).find((a) => a.type === "Note" && String(a.id) === String(docId));
			if (existing) {
				$ov.find('[data-k="text"]').val(existing.note || existing.body || existing.title || "");
			}
		} else if (type === "Call") {
			frappe.call({
				method: "frappe.client.get",
				args: { doctype: "Call List", name: docId },
				callback: (r) => {
					const c = r.message;
					if (!c) return;
					$ov.find('[data-k="text"]').val(c.subject || "");
					if (c.start_date || c.custom_date) $ov.find('[data-k="date"]').val(c.start_date || c.custom_date);
					if (c.start_timing) $ov.find('[data-k="time"]').val(c.start_timing);
					if (c.end_date) $ov.find('[data-k="end_date"]').val(c.end_date);
					if (c.end_timing) $ov.find('[data-k="end_time"]').val(c.end_timing);
					callContact.set(c.contact);
					if (c.description) $ov.find('[data-k="body"]').val(c.description);
					if (c.status) {
						$ov.find('[data-seg="callSt"] button').removeClass("on").filter(`[data-v="${c.status}"]`).addClass("on");
					}
					if (c.direction) {
						$ov.find('[data-seg="dir"] button').removeClass("on").filter(`[data-v="${c.direction}"]`).addClass("on");
					}
					if (c.custom_sales_person || (c.sales_team && c.sales_team[0] && c.sales_team[0].sales_person)) {
						$ov.find('[data-k="sales_team_sp"]').val(c.custom_sales_person || c.sales_team[0].sales_person);
					}
					syncWhen();
					syncBtn();
				}
			});
		} else if (type === "Appointment") {
			frappe.call({
				method: "frappe.client.get",
				args: { doctype: "Appointment", name: docId },
				callback: (r) => {
					const a = r.message;
					if (!a) return;
					$ov.find('[data-k="text"]').val(a.subject || a.custom_subject || "");
					if (a.scheduled_time) {
						$ov.find('[data-k="date"]').val(a.scheduled_time.slice(0, 10));
						$ov.find('[data-k="time"]').val(a.scheduled_time.slice(11, 16));
					}
					if (a.customer_phone_number) $ov.find('[data-k="phone"]').val(a.customer_phone_number);
					if (a.customer_email) $ov.find('[data-k="email"]').val(a.customer_email);
					if (a.customer_details || a.details || a.description) $ov.find('[data-k="body"]').val(a.customer_details || a.details || a.description);
					if (Array.isArray(a.custom_participants) && a.custom_participants.length) {
						pp = a.custom_participants.map((row) => row.user).filter(Boolean);
						this.loadUsers().then((users) => {
							pp = this.userPicker($ov.find('[data-ms="pp"]'), users, pp, "Search & select participants");
						});
					}
					syncWhen();
				}
			});
		} else if (type === "Task") {
			frappe.call({
				method: "frappe.client.get",
				args: { doctype: "Task", name: docId },
				callback: (r) => {
					const tk = r.message;
					if (!tk) return;
					$ov.find('[data-k="text"]').val(tk.subject || "");
					if (tk.exp_end_date) {
						$ov.find('[data-k="date"]').val(tk.exp_end_date.slice(0, 10));
						$ov.find('[data-k="time"]').val(tk.exp_end_date.slice(11, 16) || "18:00");
					}
					if (tk.priority) {
						$ov.find('[data-seg="prio"] button').removeClass("on").filter(`[data-v="${tk.priority}"]`).addClass("on");
					}
					if (tk.description) $ov.find('[data-k="body"]').val(tk.description);
					if (Array.isArray(tk.products) && tk.products.length) {
						selectedProducts = tk.products.map((p) => {
							const code = p.item_code || p.name;
							return {
								item_code: code,
								item_name: code,
								brand: ""
							};
						});
						if (typeof renderTaskProducts === "function") renderTaskProducts();
					}
					if (Array.isArray(tk.custom_users) && tk.custom_users.length) {
						as = tk.custom_users.map((row) => row.user).filter(Boolean);
						this.loadUsers().then((users) => {
							as = this.userPicker($ov.find('[data-ms="as"]'), users, as, "Search & select users");
						});
					}
					syncWhen();
				}
			});
		}
	}

	$ov.on("click", '[data-act="save"]', async () => {
		const text = val("text");
		if (!text) { frappe.show_alert({ message: __("Please enter a subject"), indicator: "orange" }); return; }
		const dt = `${val("date") || today} ${val("time") || "00:00"}:00`;
		const $btn = $ov.find('[data-act="save"]').prop("disabled", true);
		try {
			if (type === "Note") {
				if (isEdit) {
					await this.call("update_orc_note", { name: docId, note: text });
				} else {
					await this.call("add_orc_note", { parent: doc.name, note: text });
				}
			}
			if (type === "Call") {
				const picked = await callContact.resolve();
				if (!picked.ok) { $btn.prop("disabled", false); return; }
				const startDate = val("date") || today;
				const startTime = val("time") || (window.moment ? moment().format("HH:mm") : "10:00");
				const endDate = val("end_date") || startDate;
				const endTime = val("end_time") || (window.moment ? moment().add(15, "minutes").format("HH:mm") : "10:15");
				const relTo = doc.customer_name ? "Customer" : (doc.contact_person ? "Contact" : "Customer");
				const custName = doc.customer_name || doc.contact_person || doc.sales_partner || "";
				const callDesc = val("body") || "";

				// Resolve Customer Sales Team and Sales Person
				let custSalesTeam = (this.detail && this.detail.customer_sales_team) || [];
				let custSalesPerson = (this.detail && this.detail.customer_sales_person) || "";
				if ((!custSalesTeam || !custSalesTeam.length) && doc.customer_name) {
					try {
						const rCust = await frappe.call({
							method: "renewal_module.custom_module.page.orc_list_v3.orc_list_v3.get_customer_sales_team",
							args: { customer_name: doc.customer_name }
						});
						if (rCust && rCust.message) {
							custSalesTeam = rCust.message.sales_team || [];
							custSalesPerson = rCust.message.sales_person || "";
						}
					} catch (e) {
						console.warn("Could not fetch customer sales team", e);
					}
				}

				const spToUse = custSalesPerson || (custSalesTeam[0] ? custSalesTeam[0].sales_person : null);
				const salesTeamRows = (custSalesTeam && custSalesTeam.length)
					? custSalesTeam.map(st => ({
						doctype: "Sales Team",
						sales_person: st.sales_person,
						team_name: st.team_name || "",
						allocated_percentage: st.allocated_percentage || 100,
						contact_no: st.contact_no || "",
						mobile_no: st.mobile_no || "",
						email_id: st.email_id || "",
					}))
					: (spToUse ? [{
						doctype: "Sales Team",
						sales_person: spToUse,
						team_name: spToUse,
						allocated_percentage: 100
					}] : []);

				if (isEdit) {
					await frappe.call({
						method: "frappe.client.set_value",
						args: {
							doctype: "Call List",
							name: docId,
							fieldname: {
								subject: text,
								custom_date: startDate,
								start_date: startDate,
								start_timing: startTime,
								end_date: endDate,
								end_timing: endTime,
								status: seg("callSt") || "Held",
								direction: seg("dir") || "Outbound",
								duration: 15,
								related_to: relTo,
								name1: custName,
								contact: picked.value,
								description: callDesc,
								reference: "ORC List",
								reference_to: doc.name,
								custom_opportunity: doc.opportunity_id || "",
								custom_sales_person: spToUse,
							}
						}
					});
					if (salesTeamRows.length) {
						await new Promise((resolve) => {
							frappe.call({
								method: "frappe.client.get",
								args: { doctype: "Call List", name: docId },
								callback: (r) => {
									const clDoc = r.message;
									if (clDoc) {
										clDoc.sales_team = salesTeamRows;
										frappe.call({
											method: "frappe.client.save",
											args: { doc: clDoc },
											callback: resolve,
											error: resolve
										});
									} else {
										resolve();
									}
								},
								error: resolve
							});
						});
					}
				} else {
					await frappe.call({
						method: "frappe.client.insert",
						args: {
							doc: {
								doctype: "Call List",
								subject: text,
								custom_date: startDate,
								start_date: startDate,
								start_timing: startTime,
								end_date: endDate,
								end_timing: endTime,
								status: seg("callSt") || "Held",
								direction: seg("dir") || "Outbound",
								related_to: relTo,
								name1: custName,
								contact: picked.value,
								description: callDesc,
								reference: "ORC List",
								reference_to: doc.name,
								custom_opportunity: doc.opportunity_id || "",
								custom_sales_person: spToUse,
								sales_team: salesTeamRows,
							}
						}
					});
				}
			}
			if (type === "Appointment") {
				const custName = doc.sales_partner || doc.customer_name || "Valued Partner";
				const custEmail = val("email") || frappe.session.user;
				const custPhone = val("phone") || "";
				const participants = (pp && pp.length ? pp : [frappe.session.user]).map((u) => ({ user: u }));
				if (isEdit) {
					await new Promise((resolve, reject) => {
						frappe.call({
							method: "frappe.client.get",
							args: { doctype: "Appointment", name: docId },
							callback: (r) => {
								const ap = r.message;
								if (!ap) return reject(new Error("Appointment not found"));
								ap.subject = text;
								ap.scheduled_time = dt;
								ap.customer_phone_number = custPhone;
								ap.customer_email = custEmail;
								ap.customer_details = val("body") || "";
								ap.details = val("body") || "";
								ap.custom_participants = participants;
								frappe.call({
									method: "frappe.client.save",
									args: { doc: ap },
									callback: (r2) => (r2 && r2.message ? resolve(r2.message) : reject(new Error("Failed to save appointment"))),
									error: reject
								});
							},
							error: reject
						});
					});
				} else {
					await frappe.call({
						method: "frappe.client.insert",
						args: {
							doc: {
								doctype: "Appointment",
								subject: text,
								customer_name: custName,
								customer_email: custEmail,
								customer_phone_number: custPhone,
								scheduled_time: dt,
								status: "Open",
								customer_details: val("body") || "",
								details: val("body") || "",
								description: val("body") || "",
								custom_participants: participants,
								reference: "ORC List",
								reference_to: doc.name,
							}
						}
					});
				}
			}
			if (type === "Task") {
				const users = (as && as.length ? as : [frappe.session.user]).map((u) => ({ user: u }));
				const taskProducts = (selectedProducts || []).map((p) => ({
					doctype: "Task Product",
					item_code: p.item_code
				}));
				if (isEdit) {
					await new Promise((resolve, reject) => {
						frappe.call({
							method: "frappe.client.get",
							args: { doctype: "Task", name: docId },
							callback: (r) => {
								const tk = r.message;
								if (!tk) return reject(new Error("Task not found"));
								tk.subject = text;
								tk.priority = seg("prio") || "Medium";
								tk.exp_end_date = dt;
								tk.description = val("body") || "";
								tk.custom_users = users;
								tk.products = taskProducts;
								frappe.call({
									method: "frappe.client.save",
									args: { doc: tk },
									callback: (r2) => (r2 && r2.message ? resolve(r2.message) : reject(new Error("Failed to save task"))),
									error: reject
								});
							},
							error: reject
						});
					});
				} else {
					await frappe.call({
						method: "frappe.client.insert",
						args: {
							doc: {
								doctype: "Task",
								subject: text,
								priority: seg("prio") || "Medium",
								status: "Open",
								exp_end_date: dt,
								description: val("body") || "",
								custom_users: users,
								reference: "ORC List",
								reference_to: doc.name,
								products: taskProducts
							}
						}
					});
				}
			}
			if (type === "Comment") {
				let html = text;
				Object.keys(mentionMap).forEach((nameKey) => {
					const email = mentionMap[nameKey];
					const span = `<span class="mention" data-id="${esc(email)}" data-value="${esc(nameKey)}" data-denotation-char="@">@${esc(nameKey)}</span>`;
					html = html.split("@" + nameKey).join(span);
				});
				await new Promise((resolve, reject) => {
					frappe.call({
						method: "frappe.desk.form.utils.add_comment",
						args: {
							reference_doctype: "ORC List",
							reference_name: doc.name,
							content: html,
							comment_email: frappe.session.user,
							comment_by: frappe.session.user_fullname || frappe.session.user,
						},
						callback: (r) => (r && r.message ? resolve(r.message) : reject(new Error("Failed to post comment"))),
						error: reject
					});
				});
			}
			close();
			frappe.show_alert({ message: __(isEdit ? `${type} updated successfully` : `${TITLE} saved successfully`), indicator: "green" });
			await this.loadActivity();
		} catch (err) {
			$btn.prop("disabled", false);
			frappe.msgprint({ title: __("Error"), indicator: "red", message: err.message || __("Could not save activity") });
		}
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
				if (this.detail) this.detail.activity = act;
				this.renderOtherPanes();
			});
		},
	});
}
// ======================================================================
// NEW / EDIT FORM & WIZARD
// ======================================================================
fieldDefs() {
	const customerQuery = () => {
		const cust = this.form.ctrls.customer_name && this.form.ctrls.customer_name.get_value();
		return cust
			? { query: "frappe.contacts.doctype.contact.contact.contact_query", filters: { link_doctype: "Customer", link_name: cust } }
			: {};
	};
	const contactQuery = () => {
		const partner = this.form.ctrls.sales_partner && this.form.ctrls.sales_partner.get_value();
		if (partner) {
			return { filters: { company_name: partner } };
		}
		const cust = this.form.ctrls.customer_name && this.form.ctrls.customer_name.get_value();
		return cust
			? { query: "frappe.contacts.doctype.contact.contact.contact_query", filters: { link_doctype: "Customer", link_name: cust } }
			: {};
	};
	return {
		opportunity_id: {
			fieldtype: "Link",
			options: "Opportunity",
			label: __("Opportunity ID"),
			reqd: 1,
			onchange: () => this.onOpportunityChange(),
		},
		cof_id: {
			fieldtype: "Link",
			options: "Customer Order Form",
			label: __("COF ID"),
			onchange: () => this.onCOFChange(),
		},
		sales_invoice_id: {
			fieldtype: "Link",
			options: "Sales Invoice",
			label: __("Sales Invoice ID"),
			onchange: () => this.onSalesInvoiceChange(),
		},
		status: {
			fieldtype: "Select",
			options: (this.formMeta.status || []).join("\n"),
			label: __("Status"),
		},
		customer_name: {
			fieldtype: "Link",
			options: "Customer",
			label: __("Customer Name"),
			reqd: 1,
			onchange: () => this.onCustomerChange(),
		},
		company: {
			fieldtype: "Link",
			options: "Company",
			label: __("Company"),
			reqd: 1,
		},
		sales_partner: {
			fieldtype: "Link",
			options: "Sales Partner",
			label: __("Sales Partner"),
			reqd: 1,
			onchange: () => this.onSalesPartnerChange(),
		},
		account_holder: {
			fieldtype: "Link",
			options: "Contact",
			label: __("Account Holder"),
			reqd: 1,
			get_query: contactQuery,
			onchange: () => this.onAccountHolderChange(),
		},
		contact_person: {
			fieldtype: "Link",
			options: "Contact",
			label: __("Contact Person"),
			reqd: 1,
			get_query: contactQuery,
			onchange: () => this.onContactPersonChange(),
		},
		pan_number: {
			fieldtype: "Data",
			label: __("PAN Number"),
			reqd: 1,
			length: 10,
			placeholder: __("Auto-filled from Bank Details / 10-char PAN"),
			onchange: () => this.loadTdsContext(),
		},
		balance_amount: {
			fieldtype: "Currency",
			label: __("Balance Amount"),
			placeholder: __("Defaults to Grand Total"),
			onchange: () => {
				// follows the grand total until another amount is typed
				const v = flt(this.form.ctrls.balance_amount.get_value());
				this.form.balanceAuto = !v || Math.abs(v - flt(this.form.grand)) < 0.01;
			},
		},
	};
}
async openForm(name, prefill) {
	if (!prefill && frappe.route_options) {
		prefill = Object.assign({}, frappe.route_options);
		frappe.route_options = null;
	}
	await this.loadFormMeta();
	const route = (frappe.get_route && frappe.get_route()) || [];
	if (route[0] === "orc-list-v3") {
		if (name && route[1] !== "edit" && route[2] !== "edit") {
			frappe.set_route("orc-list-v3", "edit", name);
		} else if (!name && route[1] !== "new") {
			frappe.set_route("orc-list-v3", "new");
		}
	}
	if (name && (!this.detail || !this.detail.doc || this.detail.doc.name !== name)) {
		this.currentName = name;
		this.showView("form");
		this.$content.find("#orc-f-title").text(__("Edit {0}", [name]));
		this.$content.find("#orc-f-crumb").text(name);
		return this.call("get_doc_detail", { name }).then((res) => {
			if (!res || !res.doc) return this.backToList();
			this.detail = res;
			return this._populateForm(name, prefill);
		}).catch(() => this.backToList());
	}
	return this._populateForm(name, prefill);
}
_populateForm(name, prefill) {
	if (!prefill && frappe.route_options) {
		prefill = Object.assign({}, frappe.route_options);
		frappe.route_options = null;
	}
	if (prefill) {
		if (prefill.opportunity && !prefill.opportunity_id) {
			prefill.opportunity_id = prefill.opportunity;
		}
	}
	const doc = name ? this.detail.doc : Object.assign({
		status: (this.formMeta.status || [])[0] || "Open",
		company: frappe.defaults.get_user_default("Company"),
	}, prefill || {});
	this.form = { name: name || null, items: [], ctrls: {}, dirty: false, loading: true, step: 1 };
	this.form.balanceAuto = !doc.has_payment && (!flt(doc.balance_amount) || Math.abs(flt(doc.balance_amount) - flt(doc.grand_total)) < 0.01);
	this.showView("form");
	this.$content.find("#orc-f-title").text(name ? __("Edit {0}", [name]) : __("New ORC"));
	this.$content.find("#orc-f-crumb").text(name || __("New ORC"));
	this.$content.find("#orc-f-badge").text(doc.status || "Draft");

	// Initialize Wizard to Step 1
	this.setWizardStep(1);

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
		name: i.name,
		item_code: i.item_code || "",
		item_name: i.item_name || "",
		qty: i.qty != null ? flt(i.qty) : 1,
		rate_value: flt(i.rate_value),
		commission_type: i.commission_type || (this.formMeta.commission_type || [])[0] || "Unit Rate",
		rate: flt(i.rate || i.rate_value || 0),
		base_rate: flt(i.base_rate || i.rate || 0),
		base_amount: flt(i.base_amount || 0),
		amount: flt(i.amount || 0),
	}));
	this.renderItemRows();
	this.recalcTotals();
	return Promise.all(pending).finally(() => {
		setTimeout(() => {
			this.form.loading = false;
			this.loadTdsContext();
			if (!name && (doc.opportunity_id || doc.opportunity)) {
				this.onOpportunityChange(doc.opportunity_id || doc.opportunity);
			}
		}, 50);
	});
}

// ----------------------------------------------------------------------
// Wizard Navigation & Validation
// ----------------------------------------------------------------------
setWizardStep(step) {
	step = Number(step) || 1;
	if (step < 1) step = 1;
	if (step > 3) step = 3;
	this.form.step = step;

	const $c = this.$content;
	$c.find(".orc-wizard-step").each(function () {
		const s = Number($(this).data("step"));
		$(this).toggleClass("is-active", s === step);
		$(this).toggleClass("is-done", s < step);
	});
	$c.find(".orc-wizard-connector").each(function (idx) {
		$(this).toggleClass("is-done", idx + 1 < step);
	});

	$c.find(".orc-wizard-panel").addClass("d-none");
	$c.find(`.orc-wizard-panel[data-panel="${step}"]`).removeClass("d-none");

	const stepDescs = {
		1: __("Step 1 of 3: Source Reference & Customer Details"),
		2: __("Step 2 of 3: Sales Partner & Bank Information"),
		3: __("Step 3 of 3: Commission Items & Totals Summary"),
	};
	$c.find("#orc-wizard-step-desc").text(stepDescs[step] || "");

	if (step === 3) {
		const count = (this.form.items || []).filter((i) => i.item_code).length;
		const totalQty = (this.form.items || []).reduce((s, i) => s + (Number(i.qty) || 0), 0);
		$c.find("#orc-wiz-item-count").text(`${count} item(s) · Qty: ${totalQty}`);
	}
	window.scrollTo({ top: 0, behavior: "smooth" });
}

validateStep(step) {
	const ctrls = this.form.ctrls;
	const val = (f) => (ctrls[f] ? ctrls[f].get_value() : "") || "";
	let ok = true;
	const missing = [];

	if (step === 1) {
		if (!val("opportunity_id")) {
			ok = false;
			missing.push(__("Opportunity ID"));
			this.$content.find('[data-ctrl="opportunity_id"]').addClass("orc-invalid");
		}
		if (!val("customer_name")) {
			ok = false;
			missing.push(__("Customer Name"));
			this.$content.find('[data-ctrl="customer_name"]').addClass("orc-invalid");
		}
		if (!val("company")) {
			ok = false;
			missing.push(__("Company"));
			this.$content.find('[data-ctrl="company"]').addClass("orc-invalid");
		}
	} else if (step === 2) {
		if (!val("sales_partner")) {
			ok = false;
			missing.push(__("Sales Partner"));
			this.$content.find('[data-ctrl="sales_partner"]').addClass("orc-invalid");
		}
		if (!val("account_holder")) {
			ok = false;
			missing.push(__("Account Holder"));
			this.$content.find('[data-ctrl="account_holder"]').addClass("orc-invalid");
		}
		if (!val("contact_person")) {
			ok = false;
			missing.push(__("Contact Person"));
			this.$content.find('[data-ctrl="contact_person"]').addClass("orc-invalid");
		}
		if (!val("pan_number")) {
			ok = false;
			missing.push(__("PAN Number"));
			this.$content.find('[data-ctrl="pan_number"]').addClass("orc-invalid");
		}
	} else if (step === 3) {
		const items = (this.form.items || []).filter((i) => i.item_code);
		if (!items.length) {
			ok = false;
			missing.push(__("At least one item with valid Item Code"));
		}
	}

	if (!ok) {
		this.toast(__("Please fill mandatory fields: {0}", [missing.join(", ")]), "red");
	}
	return ok;
}

goToWizardStep(targetStep) {
	targetStep = Number(targetStep) || 1;
	const currentStep = this.form.step || 1;

	if (targetStep > currentStep) {
		for (let s = currentStep; s < targetStep; s++) {
			if (!this.validateStep(s)) return;
		}
	}
	this.setWizardStep(targetStep);
}

// ----------------------------------------------------------------------
// Auto-Fetch Handlers (Standard ORC Logic)
// ----------------------------------------------------------------------
onOpportunityChange(oppIdOverride) {
	const oppId = oppIdOverride || (this.form.ctrls.opportunity_id && this.form.ctrls.opportunity_id.get_value());
	if (!oppId) return;

	this.call("get_opportunity_context", { opportunity_id: oppId }).then((ctx) => {
		if (!ctx) return;

		if (ctx.customer_name && this.form.ctrls.customer_name) {
			this.form.ctrls.customer_name.set_value(ctx.customer_name);
		}
		if (ctx.company && this.form.ctrls.company) {
			this.form.ctrls.company.set_value(ctx.company);
		}
		if (ctx.cof_id && this.form.ctrls.cof_id) {
			this.form.ctrls.cof_id.set_value(ctx.cof_id);
		}
		if (ctx.sales_partner && this.form.ctrls.sales_partner) {
			this.form.ctrls.sales_partner.set_value(ctx.sales_partner);
		}
		if (ctx.contact_person && this.form.ctrls.contact_person) {
			this.form.ctrls.contact_person.set_value(ctx.contact_person);
		}
		if (ctx.pan_number && this.form.ctrls.pan_number) {
			this.form.ctrls.pan_number.set_value(ctx.pan_number);
		}

		if (ctx.items && ctx.items.length) {
			this.form.items = ctx.items;
			this.form.dirty = true;
			this.renderItemRows();
			this.recalcTotals();
			this.toast(__("Fetched {0} commission item(s) from Opportunity {1}", [ctx.items.length, oppId]), "green");
		}
	}).catch(() => {
		frappe.call({
			method: "frappe.client.get",
			args: { doctype: "Opportunity", name: oppId },
			callback: (res) => {
				const opp = res.message;
				if (!opp) return;

				const cust = opp.party_name || opp.customer_name || (opp.opportunity_from === "Customer" ? opp.party_name : null);
				if (cust && this.form.ctrls.customer_name) {
					this.form.ctrls.customer_name.set_value(cust);
				}
				if (opp.company && this.form.ctrls.company) {
					this.form.ctrls.company.set_value(opp.company);
				}
				const partner = opp.custom_sales_partner || opp.sales_partner;
				if (partner && this.form.ctrls.sales_partner && !this.form.ctrls.sales_partner.get_value()) {
					this.form.ctrls.sales_partner.set_value(partner);
				}
				const oppItems = (opp.items || []).filter((each) => each.orc === 1 || each.orc === "1");
				const sourceItems = oppItems.length ? oppItems : (opp.items || []);
				if (sourceItems.length > 0) {
					this.form.items = sourceItems.map((each) => {
						const qty = flt(each.qty || 1);
						const rateVal = flt(each.rate_value || each.rate || 0);
						const ctype = each.commission_type || "Unit Rate";
						const rate = flt(each.rate || rateVal || 0);
						const baseRate = flt(each.base_rate || rate || 0);
						const baseAmt = flt(each.base_amount || (qty * baseRate) || 0);
						const amt = flt(each.amount || (qty * rate) || baseAmt || 0);

						return {
							item_code: each.item_code || "",
							item_name: each.item_name || "",
							qty: qty,
							rate_value: rateVal,
							commission_type: ctype,
							rate: rate,
							base_rate: baseRate,
							base_amount: baseAmt,
							amount: amt,
							opportunity_item: each.name || "",
						};
					});
					this.form.dirty = true;
					this.renderItemRows();
					this.recalcTotals();
					this.toast(__("Fetched {0} commission item(s) from Opportunity {1}", [this.form.items.length, oppId]), "green");
				}
			},
		});
	});
}

onCOFChange() {
	const cofId = this.form.ctrls.cof_id && this.form.ctrls.cof_id.get_value();
	if (!cofId) return;

	frappe.call({
		method: "frappe.client.get",
		args: { doctype: "Customer Order Form", name: cofId },
		callback: (res) => {
			const cof = res.message;
			if (!cof) return;

			if (cof.customer && this.form.ctrls.customer_name) {
				this.form.ctrls.customer_name.set_value(cof.customer);
			}
			if (cof.company_name && this.form.ctrls.company) {
				this.form.ctrls.company.set_value(cof.company_name);
			}
			if (cof.referral_sales_partner && this.form.ctrls.sales_partner) {
				this.form.ctrls.sales_partner.set_value(cof.referral_sales_partner);
			}
			if (cof.contact_person && this.form.ctrls.contact_person) {
				this.form.ctrls.contact_person.set_value(cof.contact_person);
			}

			// Items from COF if present
			if (cof.items && cof.items.length) {
				const orcItems = cof.items.filter((i) => i.orc === 1 || i.orc === "1");
				const itemsToUse = orcItems.length ? orcItems : cof.items;
				this.form.items = itemsToUse.map((i) => ({
					item_code: i.item_code || "",
					item_name: i.item_name || "",
					qty: flt(i.qty || 1),
					rate_value: flt(i.rate_value != null && i.rate_value !== "" ? i.rate_value : (i.orc_amount || 0)),
					commission_type: i.commission_type || "Unit Rate",
					rate: flt(i.rate || 0),
					base_rate: flt(i.base_rate || i.rate || 0),
					base_amount: flt(i.base_amount || 0),
					amount: flt(i.amount || 0),
				}));
				this.form.dirty = true;
				this.renderItemRows();
				this.recalcTotals();
				this.toast(__("Fetched data from COF {0}", [cofId]), "green");
			}
		},
	});
}

onSalesInvoiceChange() {
	const invId = this.form.ctrls.sales_invoice_id && this.form.ctrls.sales_invoice_id.get_value();
	if (!invId) return;

	frappe.call({
		method: "frappe.client.get",
		args: { doctype: "Sales Invoice", name: invId },
		callback: (res) => {
			const inv = res.message;
			if (!inv) return;
			if (inv.customer && this.form.ctrls.customer_name) {
				this.form.ctrls.customer_name.set_value(inv.customer);
			}
			if (inv.company && this.form.ctrls.company) {
				this.form.ctrls.company.set_value(inv.company);
			}
		},
	});
}

onCustomerChange() {
	const cust = this.form.ctrls.customer_name && this.form.ctrls.customer_name.get_value();
	if (!cust) return;

	frappe.db.get_value("Customer", cust, ["default_sales_partner"]).then((r) => {
		const v = (r && r.message) || {};
		if (v.default_sales_partner && this.form.ctrls.sales_partner && !this.form.ctrls.sales_partner.get_value()) {
			this.form.ctrls.sales_partner.set_value(v.default_sales_partner);
		}
	});
}

onSalesPartnerChange() {
	const partner = this.form.ctrls.sales_partner && this.form.ctrls.sales_partner.get_value();
	if (!partner) return;

	frappe.call({
		method: "frappe.client.get",
		args: { doctype: "Sales Partner", name: partner },
		callback: (res) => {
			const sp = res.message;
			if (!sp) return;
			const bankDetails = sp.bank_details || [];
			if (bankDetails.length > 0) {
				const first = bankDetails[0];
				if (first.person && this.form.ctrls.contact_person && !this.form.ctrls.contact_person.get_value()) {
					this.form.ctrls.contact_person.set_value(first.person);
				}
				if (first.person && this.form.ctrls.account_holder) {
					this.form.ctrls.account_holder.set_value(first.person);
				}
				if (first.pan_number && this.form.ctrls.pan_number) {
					this.form.ctrls.pan_number.set_value(first.pan_number);
				}
			}
		},
	});
}

onContactPersonChange() {
	const contact = this.form.ctrls.contact_person && this.form.ctrls.contact_person.get_value();
	const partner = this.form.ctrls.sales_partner && this.form.ctrls.sales_partner.get_value();
	if (!contact || !partner) return;

	frappe.call({
		method: "frappe.client.get",
		args: { doctype: "Sales Partner", name: partner },
		callback: (res) => {
			const sp = res.message;
			if (!sp) return;
			const bankDetails = sp.bank_details || [];
			const match = bankDetails.find((b) => b.person === contact) || bankDetails[0];
			if (match) {
				if (match.person && this.form.ctrls.account_holder) {
					this.form.ctrls.account_holder.set_value(match.person);
				}
				if (match.pan_number && this.form.ctrls.pan_number) {
					this.form.ctrls.pan_number.set_value(match.pan_number);
				}
			}
		},
	});
}

// PAN belongs to the account holder: take it from that person's bank row
onAccountHolderChange() {
	const form = this.form;
	const holder = form.ctrls.account_holder && form.ctrls.account_holder.get_value();
	const partner = form.ctrls.sales_partner && form.ctrls.sales_partner.get_value();
	if (!holder || !partner) return;

	frappe.call({
		method: "frappe.client.get",
		args: { doctype: "Sales Partner", name: partner },
		callback: (res) => {
			if (this.form !== form) return;
			const row = ((res.message && res.message.bank_details) || []).find((b) => b.person === holder);
			if (row && row.pan_number) form.ctrls.pan_number.set_value(row.pan_number);
		},
	});
}

// TDS depends on what this PAN already earned in the financial year
loadTdsContext() {
	const form = this.form;
	const pan = String((form.ctrls.pan_number && form.ctrls.pan_number.get_value()) || "").trim();
	if (form.tdsPan === pan) return;
	form.tdsPan = pan;
	this.call("get_tds_context", { pan_number: pan, name: form.name }).then((ctx) => {
		if (this.form !== form || form.tdsPan !== pan) return;
		form.tds = ctx;
		this.recalcTotals();
	}).catch(() => { form.tdsPan = null; });
}

calcAmount(it) {
	// Commission Amount calculation matching standard ORC:
	// Unit Rate: Qty x Rate
	// Value: Rate (fixed value)
	// Percentage: Qty x (Rate / 100)
	const ctype = it.commission_type || "Unit Rate";
	const qty = Number(it.qty) || 0;
	const rateVal = Number(it.rate_value) || 0;
	if (ctype === "Percentage") {
		return qty * (rateVal / 100.0);
	} else if (ctype === "Value") {
		return rateVal;
	}
	return qty * rateVal;
}
renderItemRows() {
	const $body = this.$content.find("#orc-item-rows").empty();
	const types = (this.formMeta && this.formMeta.commission_type && this.formMeta.commission_type.length > 1)
		? this.formMeta.commission_type
		: ["Unit Rate", "Value"];
	this.form.items.forEach((it, idx) => {
		const $tr = $(`
		<tr>
			<td><div class="orc-item-ctrl"></div><div class="orc-item-name">${this.esc(it.item_name || "")}</div></td>
			<td><input class="orc-num orc-row-qty" type="number" min="0" step="1" data-idx="${idx}" value="${it.qty}"></td>
			<td><input class="orc-num orc-row-rate" type="number" min="0" step="0.01" data-idx="${idx}" value="${it.rate_value}"></td>
			<td><select class="orc-row-ctype" data-idx="${idx}">
				${types.map((t) => `<option value="${this.esc(t)}" ${t === it.commission_type ? "selected" : ""}>${this.esc(t)}</option>`).join("")}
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
	const defaultType = (this.formMeta && this.formMeta.commission_type && this.formMeta.commission_type[0]) || "Unit Rate";
	this.form.items.push({
		item_code: "", item_name: "", qty: 1, rate_value: 0,
		commission_type: defaultType,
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
	// TDS applies once the PAN's ORCs of the financial year, this one included, reach 15,000
	const rule = this.form.tds || { rate: ORC_TDS_RATE, remaining: 15000 };
	const tds = sub >= rule.remaining ? Math.round(sub * rule.rate * 100) / 100 : 0;
	const grand = Math.round((sub - tds) * 100) / 100;
	const $c = this.$content;
	$c.find("#f-total_qty").val(totalQty);
	$c.find("#f-sub_total").val(sub.toFixed(2));
	$c.find("#f-tds_tax").val(tds.toFixed(2));
	$c.find("#f-grand_total").val(grand.toFixed(2));
	this.form.grand = grand;
	const bal = this.form.ctrls.balance_amount;
	if (bal && this.form.balanceAuto && flt(bal.get_value()) !== grand) bal.set_value(grand);
	return { totalQty, sub, tds, grand };
}
saveForm() {
	if (!this.validateStep(1)) {
		this.setWizardStep(1);
		return;
	}
	if (!this.validateStep(2)) {
		this.setWizardStep(2);
		return;
	}
	if (!this.validateStep(3)) {
		this.setWizardStep(3);
		return;
	}

	const ctrls = this.form.ctrls;
	const val = (f) => (ctrls[f] ? ctrls[f].get_value() : "") || "";
	const items = this.form.items.filter((i) => i.item_code);
	if (!items.length) return this.toast(__("Add at least one item"), "red");

	const data = { name: this.form.name, items };
	[
		"sales_partner", "account_holder", "contact_person", "opportunity_id",
		"cof_id", "sales_invoice_id", "company", "status", "customer_name",
		"pan_number", "balance_amount"
	].forEach((f) => { data[f] = val(f); });

	const $btn = this.$content.find("#orc-f-save").prop("disabled", true);
	this.call("save_orc", { data }).then((name) => {
		this.toast(this.form.name ? __("{0} updated", [name]) : __("{0} created", [name]));
		this.form.dirty = false;
		this.listDirty = true;
		this.detail = null;
		frappe.set_route("orc-list-v3", name);
		this.handleRoute();
	}).finally(() => $btn.prop("disabled", false));
}
discardForm() {
	const leave = () => {
		this.form.dirty = false;
		if (this.form.name) {
			frappe.set_route("orc-list-v3", this.form.name);
		} else {
			frappe.set_route("orc-list-v3");
		}
		this.handleRoute();
	};
	if (!this.form.dirty) return leave();
	frappe.confirm(__("Discard unsaved changes?"), leave);
}
// ======================================================================
// Sidebar
// ======================================================================
setActiveSidebar() {
const route = frappe.get_route();
const baseRoute = route[0]; // "orc-list-v3"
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
