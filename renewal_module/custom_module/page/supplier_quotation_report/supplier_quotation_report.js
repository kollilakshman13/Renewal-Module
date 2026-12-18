const SQR_ROUTE = "supplier-quotation-report";
const SQR_METHOD = "renewal_module.custom_module.page.supplier_quotation_report.supplier_quotation_report.get_sq_report_data";

frappe.pages[SQR_ROUTE].on_page_load = function (wrapper) {
	$("body").attr("data-route", SQR_ROUTE);
	frappe.supplier_quotation_report = new SupplierQuotationReport(wrapper);
};

frappe.pages[SQR_ROUTE].on_page_show = function (wrapper) {
	$("body").attr("data-route", SQR_ROUTE);
	sqrEnsureAssets();
	if (!frappe.supplier_quotation_report || frappe.supplier_quotation_report.wrapper !== wrapper) {
		frappe.supplier_quotation_report = new SupplierQuotationReport(wrapper);
	}
	const page = frappe.supplier_quotation_report;
	const start = () => loadSupportLayout(wrapper, () => page.render());
	if (typeof loadSupportLayout === "function" && window._sqrSupportThemeLoaded) return start();
	frappe.require(
		["/assets/renewal_module/css/issue_themes/support_theme2.css", "/assets/renewal_module/js/issue_themes/support_layout2.js"],
		() => {
			window._sqrSupportThemeLoaded = true;
			setTimeout(start, 10);
		}
	);
};

// Same fonts / icon set as the other v3 pages (shared data-* markers, so they load once)
function sqrEnsureAssets() {
	if (!document.querySelector('link[data-opp-list-v3-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
		link.setAttribute("data-opp-list-v3-fonts", "1");
		document.head.appendChild(link);
	}
	if (!document.querySelector('link[data-opp-list-v3-tabler-icons="1"]')) {
		const tabler = document.createElement("link");
		tabler.rel = "stylesheet";
		tabler.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css";
		tabler.setAttribute("data-opp-list-v3-tabler-icons", "1");
		document.head.appendChild(tabler);
	}
}

// Same periods as the COF Report / Opportunity Profit Report (quarter and year follow the April–March FY)
const SQR_PERIOD_GROUPS = [
	["THIS", ["This week", "This month", "This quarter", "This year"]],
	["LAST", ["Last week", "Last month", "Last quarter", "Last year"]],
	["NEXT", ["Next week", "Next month", "Next quarter", "Next year"]],
	["", ["All time", "Custom"]],
];
const SQR_DEFAULT_PERIOD = "This quarter";
// Report status (worked out on the server from docstatus + Valid Till; Cancelled is left out)
const SQR_STATUSES = [
	{ v: "Draft", l: "Draft" },
	{ v: "Submitted", l: "Submitted (still valid)" },
	{ v: "Expired", l: "Expired" },
];
const SQR_GROUPS = [
	{ v: "sq", l: "Supplier Quotation", icon: "ti-file-invoice" },
	{ v: "sup", l: "Supplier", icon: "ti-building-store" },
	{ v: "opp", l: "Opportunity", icon: "ti-briefcase" },
	{ v: "cu", l: "Customer", icon: "ti-building" },
	{ v: "sp", l: "Sales Person", icon: "ti-user" },
	{ v: "br", l: "Brand", icon: "ti-award" },
	{ v: "ig", l: "Item Group", icon: "ti-category" },
	{ v: "st", l: "Status", icon: "ti-flag" },
];
const SQR_CHIP = {
	"Draft": ["#f1f3f9", "#4b5270"],
	"Submitted": ["#eff6ff", "#1d4ed8"],
	"Expired": ["#fff4e6", "#c2410c"],
};
const SQR_EXPIRING_DAYS = 15; // submitted quotes running out within this many days are flagged
const SQR_HOT_DAYS = 10; // Valid Till shown in red when this close
const SQR_PAGE_SIZE = 20;
const SQR_FILTER_LABELS = {
	valid: "Valid now",
	rec: "Has recommended lines",
	cmp: "Compared opportunities",
	exp: `Expiring ≤ ${SQR_EXPIRING_DAYS} days`,
	nvt: "No Valid Till",
	single: "Single-supplier opportunities",
};

const sqrEsc = (s) => frappe.utils.escape_html(String(s ?? ""));
const sqrMoney = (v) => "₹" + Math.round(v || 0).toLocaleString("en-IN");
const sqrShort = (v) => {
	const a = Math.abs(v || 0), sign = v < 0 ? "-" : "";
	if (a >= 1e7) return sign + "₹" + (a / 1e7).toFixed(2) + " Cr";
	if (a >= 1e5) return sign + "₹" + (a / 1e5).toFixed(2) + "L";
	return sign + "₹" + Math.round(a).toLocaleString("en-IN");
};
const sqrPl = (n, w, many) => `${n} ${n === 1 ? w : many || w + "s"}`;
const sqrInitials = (s) => String(s || "?").replace(/[^A-Za-z0-9 ]/g, " ").trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";
const sqrFirstWord = (s) => String(s || "").split(/[\s(]/)[0];
const sqrChip = (s) => {
	if (!s) return "";
	const c = SQR_CHIP[s] || ["#f1f3f9", "#4b5270"];
	return `<span class="sqr-stg" style="background:${c[0]};color:${c[1]}">${sqrEsc(s)}</span>`;
};
// Quotation ID → its detail view on the Supplier Quote List v3 page
const sqrSqLink = (id) => id
	? `<a class="sqr-opp-link" href="/app/supplier-quote-list-/${encodeURIComponent(id)}" data-sq="${sqrEsc(id)}" title="Open in Supplier Quotations">${sqrEsc(id)}</a>`
	: "";
// Opportunity ID → its detail view on the Opp List v3 page
const sqrOppLink = (id) => id
	? `<a class="sqr-opp-link" href="/app/opp-list-v3/${encodeURIComponent(id)}" data-opp="${sqrEsc(id)}" title="Open in Opp List v3">${sqrEsc(id)}</a>`
	: "";
const sqrDate = (d) => (d ? frappe.datetime.str_to_user(d) : "—");
// A fixed colour per supplier, so the same supplier always gets the same avatar
const SQR_AV = [["#2f4de0", "#fff"], ["#6d28d9", "#fff"], ["#0f766e", "#fff"], ["#b45309", "#fff"], ["#be185d", "#fff"], ["#0369a1", "#fff"]];
const sqrAvColor = (s) => {
	let h = 0;
	for (const ch of String(s || "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
	return SQR_AV[h % SQR_AV.length];
};

class SupplierQuotationReport {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.state = { period: SQR_DEFAULT_PERIOD, from: null, to: null, supplier: "", customer: "", sales_person: "", status: "", q: "", sort: "", dir: "desc", group: "sq", filter: "", tile: "", page: 1 };
		this.data = null;
		this.open = new Set();
	}

	// ---------- Filters in the URL ----------
	// /app/supplier-quotation-report?period=Custom&from=2026-11-01&to=2026-11-30&status=Draft&group=sup …
	// Only what differs from the defaults is written, so the plain page keeps a plain URL.

	readUrl() {
		const q = new URLSearchParams(window.location.search);
		if (!Array.from(q.keys()).length) return; // no query: keep the filters this page already has
		const get = (k) => String(q.get(k) || "").trim();
		const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v));
		const periods = SQR_PERIOD_GROUPS.reduce((a, g) => a.concat(g[1]), []);
		const s = {
			period: SQR_DEFAULT_PERIOD, from: null, to: null, supplier: "", customer: "", sales_person: "", status: "", q: "",
			sort: "", dir: "desc", group: "sq", filter: "", tile: "", page: 1,
		};
		const period = get("period");
		if (period === "Custom") {
			const from = get("from"), to = get("to");
			if (isDate(from) && isDate(to) && from <= to) Object.assign(s, { period, from, to });
		} else if (periods.includes(period)) {
			s.period = period;
		}
		s.supplier = get("supplier");
		s.customer = get("customer");
		s.sales_person = get("sales_person");
		if (SQR_STATUSES.some((x) => x.v === get("status"))) s.status = get("status");
		s.q = get("q").slice(0, 100);
		if (SQR_GROUPS.some((g) => g.v === get("group"))) s.group = get("group");
		if (Object.prototype.hasOwnProperty.call(SQR_FILTER_LABELS, get("filter"))) s.filter = get("filter");
		if (/^[\w :-]{1,40}$/.test(get("tile"))) s.tile = get("tile");
		if (/^[a-z]{1,12}$/.test(get("sort"))) {
			s.sort = get("sort");
			s.dir = get("dir") === "asc" ? "asc" : "desc";
		}
		s.page = Math.max(1, parseInt(get("page"), 10) || 1);
		Object.assign(this.state, s);
		this.open.clear();
		this.$root.find('[data-el="q"]').val(s.q);
	}

	// Called whenever the table is redrawn, which every filter, sort and page change ends in.
	// replaceState: changing a filter doesn't add a Back step.
	syncUrl() {
		const path = `/app/${SQR_ROUTE}`;
		if (window.location.pathname !== path) return; // a late reply after leaving the page
		const s = this.state;
		const q = new URLSearchParams();
		if (s.period !== SQR_DEFAULT_PERIOD) q.set("period", s.period);
		if (s.period === "Custom" && s.from && s.to) {
			q.set("from", s.from);
			q.set("to", s.to);
		}
		["supplier", "customer", "sales_person", "status", "q"].forEach((k) => s[k] && q.set(k, s[k]));
		if (s.group !== "sq") q.set("group", s.group);
		if (s.filter) q.set("filter", s.filter);
		if (s.tile) q.set("tile", s.tile);
		if (s.sort) {
			q.set("sort", s.sort);
			q.set("dir", s.dir);
		}
		if (s.page > 1) q.set("page", s.page);
		const qs = q.toString();
		const url = path + (qs ? "?" + qs : "");
		if (url !== window.location.pathname + window.location.search) {
			window.history.replaceState(window.history.state, "", url);
		}
	}

	// Nothing differs from how the page opens: Clear filters has nothing to do
	isDefault() {
		const s = this.state;
		return s.period === SQR_DEFAULT_PERIOD && !s.supplier && !s.customer && !s.sales_person && !s.status && !s.q
			&& !s.filter && !s.tile && s.group === "sq" && !s.sort;
	}

	// Back to how the page opens: default period, no filters, no search, grouped by quotation, default sort
	clearAll() {
		Object.assign(this.state, {
			period: SQR_DEFAULT_PERIOD, supplier: "", customer: "", sales_person: "", status: "", q: "",
			filter: "", tile: "", group: "sq", sort: "", dir: "desc", page: 1,
		});
		this.open.clear();
		this.$root.find('[data-el="q"]').val("");
		this.$root.find(".sqr-dd").removeClass("is-open");
		this.renderFilters();
		this.load();
	}

	// Filters handed over by another page (the Supplier Quotation Dashboard sets
	// frappe.sq_report_preset before routing here). Used once: it replaces this page's filters, then is cleared.
	applyPreset() {
		const p = frappe.sq_report_preset;
		if (!p) return;
		frappe.sq_report_preset = null;
		const allowed = ["period", "from", "to", "supplier", "customer", "sales_person", "status", "q", "sort", "dir", "filter", "tile", "group"];
		const picked = {};
		allowed.forEach((k) => { if (p[k] !== undefined && p[k] !== null) picked[k] = p[k]; });
		Object.assign(this.state, { supplier: "", customer: "", sales_person: "", status: "", q: "", sort: "", dir: "desc", filter: "", tile: "", group: "sq", page: 1 }, picked);
		if (!SQR_GROUPS.some((g) => g.v === this.state.group)) this.state.group = "sq";
		if (this.open) this.open.clear();
		this.$root.find('[data-el="q"]').val(this.state.q || "");
		this.scrollOnLoad = !!(picked.filter || picked.tile || picked.q || picked.status || picked.supplier || picked.sales_person);
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) {
				setTimeout(waitForContent, 50);
				return;
			}
			$content.empty().append(frappe.render_template("supplier_quotation_report", {}));
			this.$content = $content;
			this.$root = $content.find(".sqr");
			this.readUrl(); // a refreshed or shared link brings its filters back
			this.applyPreset(); // filters handed over by the Supplier Quotation Dashboard (wins over the URL)
			this.activateSidebarWhenReady();
			this.bind();
			this.makeDates();
			this.renderFilters();
			this.load();
		};
		waitForContent();
	}

	// Highlight this page's sidebar link and open every menu above it (CRM > Reports > ...)
	setActiveSidebar() {
		const $links = $(`.side-nav-link[data-page="${SQR_ROUTE}"]`);
		if (!$links.length) return false;
		$(".side-nav-link").removeClass("active-menu");
		$(".side-nav-item").removeClass("active-menu-item");
		$(".menu-parent").removeClass("active");
		$links.each(function () {
			$(this).addClass("active-menu");
			$(this).closest(".side-nav-item").addClass("active-menu-item");
			$(this).parents(".menu-parent").addClass("active");
			let $p = $(this).closest(".menu-parent");
			let guard = 0;
			while ($p.length && guard++ < 10) {
				$p.addClass("active");
				const parentId = $p.attr("data-parent-id");
				$p = parentId ? $(`.menu-parent[data-menu-id="${parentId}"]`) : $();
			}
		});
		if (window.syncSupportSidebarArrows) window.syncSupportSidebarArrows();
		return true;
	}

	// The sidebar is loaded from /support_nav1 asynchronously: retry until our link is there
	activateSidebarWhenReady(tries = 0) {
		if (this.setActiveSidebar() && tries > 0) return;
		if (tries < 20) setTimeout(() => this.activateSidebarWhenReady(tries + 1), 150);
	}

	bind() {
		const $r = this.$root;
		$r.on("click", "[data-act=refresh]", () => this.load());
		$r.on("click", "[data-act=export]", () => this.exportCsv());
		$r.on("click", "[data-act=expand-all]", () => this.toggleAll());
		$r.on("click", ".sqr-fbtn", (e) => {
			e.stopPropagation();
			const $dd = $(e.currentTarget).closest(".sqr-dd");
			const wasOpen = $dd.hasClass("is-open");
			$r.find(".sqr-dd").removeClass("is-open");
			if (!wasOpen) {
				$dd.addClass("is-open");
				$dd.find(".sqr-search").val("").trigger("input").trigger("focus");
			}
		});
		$r.on("click", ".sqr-menu", (e) => e.stopPropagation());
		$r.on("input", ".sqr-search", (e) => {
			const q = String(e.currentTarget.value || "").toLowerCase();
			$(e.currentTarget).closest(".sqr-menu").find("button[data-v]").each(function () {
				$(this).toggle(!q || $(this).text().toLowerCase().includes(q));
			});
		});
		$r.on("click", ".sqr-menu button[data-v]", (e) => {
			const $b = $(e.currentTarget);
			const key = $b.closest(".sqr-dd").data("dd");
			$r.find(".sqr-dd").removeClass("is-open");
			this.pick(key, String($b.data("v") ?? ""));
		});
		// KPI tiles and alert cards: each one filters the table and groups it the way that
		// explains that number, then scrolls to the table. Clicking the active one again resets.
		const openTile = ($a) => {
			const tile = String($a.data("tile") || "");
			if (this.state.tile === tile) return this.setFilter("", "sq", "");
			this.setFilter(String($a.data("filter") || ""), String($a.data("group") || "sq"), tile);
			this.scrollToTable();
		};
		$r.on("click", ".sqr-kpi, .sqr-alert", (e) => openTile($(e.currentTarget)));
		$r.on("keydown", ".sqr-kpi, .sqr-alert", (e) => {
			if (e.key !== "Enter" && e.key !== " ") return;
			e.preventDefault();
			openTile($(e.currentTarget));
		});
		$r.on("click", "[data-act=clear-filter]", () => this.setFilter("", "sq", ""));
		$r.on("click", "[data-act=clear-all]", () => this.clearAll());
		// Filter chips: remove one filter, or clear them all
		$r.on("click", "[data-clear]", (e) => {
			const key = String($(e.currentTarget).data("clear"));
			const s = this.state;
			if (key === "q") {
				s.q = "";
				$r.find('[data-el="q"]').val("");
				this.refreshView();
				return;
			}
			if (key === "all") return this.clearAll();
			s[key] = "";
			s.page = 1;
			this.renderFilters();
			this.load();
		});
		// Free-text search across the loaded rows (no server round trip)
		let qTimer;
		$r.on("input", '[data-el="q"]', (e) => {
			clearTimeout(qTimer);
			const v = String(e.currentTarget.value || "").trim();
			qTimer = setTimeout(() => {
				if (v === this.state.q) return;
				this.state.q = v;
				this.refreshView();
			}, 200);
		});
		// Sortable headers: first click = most useful order, second = reverse, third = default
		$r.on("click", "th[data-sort]", (e) => {
			const key = String($(e.currentTarget).data("sort"));
			const s = this.state;
			const firstDir = key === "name" || key === "valid" ? "asc" : "desc";
			if (s.sort !== key) {
				s.sort = key;
				s.dir = firstDir;
			} else if (s.dir === firstDir) {
				s.dir = firstDir === "asc" ? "desc" : "asc";
			} else {
				s.sort = "";
			}
			s.page = 1;
			this.open.clear();
			this.renderTable();
		});
		$r.on("click", "a.sqr-opp-link", (e) => {
			e.stopPropagation(); // don't expand / collapse the row
			if (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) return; // let the browser open a new tab
			e.preventDefault();
			const $a = $(e.currentTarget);
			if ($a.data("sq")) frappe.set_route("supplier-quote-list-", String($a.data("sq")));
			else frappe.set_route("opp-list-v3", String($a.data("opp")));
		});
		$r.on("click", "tr.sqr-row", (e) => {
			const key = String($(e.currentTarget).data("k"));
			this.open.has(key) ? this.open.delete(key) : this.open.add(key);
			this.applyOpenState();
		});
		$r.on("click", ".sqr-pg button[data-p]", (e) => {
			this.state.page = Number($(e.currentTarget).data("p"));
			this.open.clear();
			this.renderTable();
		});
		$(document).off("click.sqr").on("click.sqr", () => {
			if (this.$root) this.$root.find(".sqr-dd").removeClass("is-open");
		});
	}

	setFilter(key, group, tile) {
		this.state.filter = key;
		this.state.tile = tile || "";
		if (group) this.state.group = group;
		this.state.page = 1;
		this.open.clear();
		this.renderFilters(); // the Group by button shows the new grouping
		this.renderKpis();
		this.renderAlerts();
		this.renderTable();
	}

	// Re-draw everything that depends on the search box (no reload)
	refreshView() {
		this.state.page = 1;
		this.open.clear();
		this.renderKpis();
		this.renderAlerts();
		this.renderTable();
	}

	scrollToTable() {
		const el = this.$root && this.$root.find(".sqr-tbl").get(0);
		if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "start" });
	}

	// ---------- Filters ----------

	renderFilters() {
		const s = this.state;
		this.$root.find('[data-dd="period"]').html(`
			<button type="button" class="sqr-fbtn ${s.period !== SQR_DEFAULT_PERIOD ? "is-set" : ""}"><i class="ti ti-calendar"></i><span>${sqrEsc(__(s.period))}</span><i class="ti ti-chevron-down"></i></button>
			<div class="sqr-menu">
				${SQR_PERIOD_GROUPS.map(([g, list]) => (g ? `<div class="grp">${g}</div>` : '<div class="sep"></div>')
			+ list.map((p) => `<button type="button" data-v="${sqrEsc(p)}" class="${p === s.period ? "on" : ""}">${sqrEsc(__(p))}<i class="ti ti-check ck"></i></button>`).join("")).join("")}
			</div>`);
		this.$root.find('[data-el="range"]').toggle(s.period === "Custom");

		const sups = (this.data && this.data.suppliers) || [];
		this.dd("supplier", "ti-building-store", s.supplier || "Supplier",
			[{ v: "", l: "All Suppliers" }].concat(sups.map((x) => ({ v: x, l: x }))), s.supplier, true, !!s.supplier);
		const custs = (this.data && this.data.customers) || [];
		this.dd("customer", "ti-building", s.customer || "Customer",
			[{ v: "", l: "All Customers" }].concat(custs.map((x) => ({ v: x, l: x }))), s.customer, true, !!s.customer);
		const sps = (this.data && this.data.sales_persons) || [];
		this.dd("sales_person", "ti-user", s.sales_person || "Sales Person",
			[{ v: "", l: "All Sales Persons" }].concat(sps.map((x) => ({ v: x, l: x }))), s.sales_person, true, !!s.sales_person);
		const st = SQR_STATUSES.find((x) => x.v === s.status);
		this.dd("status", "ti-flag", st ? st.l : "Status",
			[{ v: "", l: "All Statuses" }].concat(SQR_STATUSES), s.status, false, !!s.status);

		const g = SQR_GROUPS.find((x) => x.v === s.group);
		this.$root.find('[data-dd="group"]').html(`
			<button type="button" class="sqr-fbtn"><i class="ti ti-layout-list"></i><small>Group by:</small><span>${sqrEsc(g.l)}</span><i class="ti ti-chevron-down"></i></button>
			<div class="sqr-menu"><div class="lb">Group rows by</div>
				${SQR_GROUPS.map((x) => `<button type="button" data-v="${x.v}" class="${x.v === s.group ? "on" : ""}"><i class="ti ${x.icon}"></i>${sqrEsc(x.l)}<i class="ti ti-check ck"></i></button>`).join("")}
			</div>`);
	}

	dd(key, icon, label, options, current, searchable, isSet) {
		this.$root.find(`[data-dd="${key}"]`).html(`
			<button type="button" class="sqr-fbtn ${isSet ? "is-set" : ""}"><i class="ti ${icon}"></i><span>${sqrEsc(label)}</span><i class="ti ti-chevron-down"></i></button>
			<div class="sqr-menu">
				${searchable ? '<input class="sqr-search" type="text" placeholder="Search">' : ""}
				${options.map((o) => `<button type="button" data-v="${sqrEsc(o.v)}" class="${o.v === current ? "on" : ""}">${sqrEsc(o.l)}<i class="ti ti-check ck"></i></button>`).join("")}
			</div>`);
	}

	pick(key, value) {
		const s = this.state;
		if (key === "group") {
			s.group = value;
			s.page = 1;
			this.open.clear();
			this.renderFilters();
			this.renderAlerts(); // keeps the "Showing … · by …" chip in step
			this.renderTable();
			return;
		}
		if (key === "period") {
			s.period = value;
			s.page = 1;
			s.filter = "";
			s.tile = "";
			this.renderFilters();
			// Custom keeps the current From / To (pre-filled from the last range) and reloads with them
			if (value !== "Custom" || (s.from && s.to)) this.load();
			return;
		}
		s[key] = value;
		s.page = 1;
		s.filter = "";
		s.tile = "";
		this.renderFilters();
		this.load();
	}

	// Inline From / To date controls, shown only for Custom (same as the other reports)
	makeDates() {
		const mk = (ref, key) => {
			const ctrl = frappe.ui.form.make_control({
				parent: this.$root.find(`[data-el="${ref}"]`).empty(),
				df: {
					fieldtype: "Date",
					fieldname: key,
					placeholder: key === "from" ? __("From") : __("To"),
					change: () => {
						if (this._syncingDates) return;
						const v = ctrl.get_value() || null;
						if (v === this.state[key]) return;
						this.state[key] = v;
						const { from, to } = this.state;
						if (this.state.period !== "Custom" || !from || !to) return;
						if (from > to) {
							frappe.show_alert({ message: __("From date must be before To date"), indicator: "orange" });
							return;
						}
						this.state.page = 1;
						this.state.filter = "";
						this.state.tile = "";
						this.load();
					},
				},
				render_input: true,
			});
			return ctrl;
		};
		this.dates = { from: mk("f-from", "from"), to: mk("f-to", "to") };
		if (this.state.from) this.setDates(this.state.from, this.state.to);
	}

	setDates(from, to) {
		if (!this.dates) return;
		this._syncingDates = true;
		Promise.all([this.dates.from.set_value(from), this.dates.to.set_value(to)])
			.finally(() => setTimeout(() => (this._syncingDates = false), 0));
	}

	// ---------- Data ----------

	load() {
		const s = this.state;
		this.$root.find('[data-el="table"]').html('<div class="sqr-loading"><div class="sqr-spinner"></div><span>Loading report…</span></div>');
		frappe.call({
			method: SQR_METHOD,
			args: {
				period: s.period,
				from_date: s.period === "Custom" ? s.from : null,
				to_date: s.period === "Custom" ? s.to : null,
				supplier: s.supplier || null,
				status: s.status || null,
				customer: s.customer || null,
				sales_person: s.sales_person || null,
			},
			callback: (r) => {
				this.data = r.message || { rows: [] };
				// Export only for users with Export permission on the doctype
				this.$root.find("[data-act=export]").toggle(!!this.data.can_export);
				this.open.clear();
				this.prepare();
				// keep Custom ready with the range just shown
				if (s.period !== "Custom" && this.data.from_date && s.period !== "All time") {
					s.from = this.data.from_date;
					s.to = this.data.to_date;
					this.setDates(s.from, s.to);
				}
				this.renderFilters();
				this.renderAll();
				// Opened from the dashboard with a filter: bring the filtered table into view
				if (this.scrollOnLoad) {
					this.scrollOnLoad = false;
					setTimeout(() => this.scrollToTable(), 100);
				}
			},
			error: () => {
				this.$root.find('[data-el="table"]').html('<div class="sqr-empty">Couldn\'t load the report. Try Refresh.</div>');
			},
		});
	}

	// Per-load lookups: quotation headers, suppliers per opportunity, days to Valid Till
	prepare() {
		const rows = this.data.rows || [];
		const today = this.data.today;
		this.oppSuppliers = new Map();
		this.sqHasRec = new Set();
		for (const r of rows) {
			r.days = r.valid_till ? frappe.datetime.get_day_diff(r.valid_till, today) : null;
			if (r.opportunity) {
				if (!this.oppSuppliers.has(r.opportunity)) this.oppSuppliers.set(r.opportunity, new Set());
				this.oppSuppliers.get(r.opportunity).add(r.supplier);
			}
			if (r.recommended) this.sqHasRec.add(r.sq);
		}
	}

	renderAll() {
		this.renderContext();
		this.renderKpis();
		this.renderAlerts();
		this.renderTable();
	}

	sum(rows) {
		return rows.reduce((a, r) => {
			a.net += r.net || 0;
			a.tax += r.tax || 0;
			a.gross += r.gross || 0;
			if (r.recommended) {
				a.rec += r.net || 0;
				a.recLines += 1;
			}
			a.items += 1;
			return a;
		}, { net: 0, tax: 0, gross: 0, rec: 0, recLines: 0, items: 0 });
	}

	quoteCount(rows) {
		return new Set(rows.map((r) => r.sq)).size;
	}

	// ---------- Filter sets (KPI tiles + alerts) ----------

	isExpiring(r) {
		return r.status === "Submitted" && r.days !== null && r.days >= 0 && r.days <= SQR_EXPIRING_DAYS;
	}

	// Loaded rows narrowed by the search box: KPI tiles, alerts, table and export all use these
	searchRows() {
		const rows = (this.data && this.data.rows) || [];
		const q = (this.state.q || "").toLowerCase();
		if (!q) return rows;
		return rows.filter((r) => [r.sq, r.supplier, r.supplier_name, r.opportunity, r.customer, r.sales_person, r.quotation_id, r.item_code, r.item_name, r.brand, r.item_group, r.status]
			.some((v) => v && String(v).toLowerCase().includes(q)));
	}

	filterRows(key) {
		const rows = this.searchRows();
		const nSup = (r) => (r.opportunity && this.oppSuppliers.get(r.opportunity) ? this.oppSuppliers.get(r.opportunity).size : 0);
		switch (key) {
			case "valid": return rows.filter((r) => r.status === "Submitted");
			case "rec": return rows.filter((r) => this.sqHasRec.has(r.sq));
			case "cmp": return rows.filter((r) => nSup(r) > 1);
			case "exp": return rows.filter((r) => this.isExpiring(r));
			case "nvt": return rows.filter((r) => !r.valid_till);
			case "single": return rows.filter((r) => nSup(r) === 1);
			default: return rows;
		}
	}

	// Lowest vs highest quote on each opportunity that has 2+ suppliers.
	// Each supplier counts with its lowest quotation (net) for that opportunity.
	savings(rows) {
		const byOpp = new Map();
		for (const r of rows) {
			if (!r.opportunity || this.oppSuppliers.get(r.opportunity).size < 2) continue;
			if (!byOpp.has(r.opportunity)) byOpp.set(r.opportunity, new Map());
			const sqs = byOpp.get(r.opportunity);
			const k = r.supplier + "\u0000" + r.sq;
			sqs.set(k, (sqs.get(k) || 0) + (r.net || 0));
		}
		let total = 0, opps = 0;
		byOpp.forEach((sqs) => {
			const best = new Map(); // supplier -> lowest quotation net
			sqs.forEach((net, k) => {
				const sup = k.split("\u0000")[0];
				best.set(sup, best.has(sup) ? Math.min(best.get(sup), net) : net);
			});
			if (best.size < 2) return;
			const v = Array.from(best.values());
			total += Math.max(...v) - Math.min(...v);
			opps += 1;
		});
		return { total, opps };
	}

	renderContext() {
		const p = this.state.period;
		const label = p === "Custom" ? __("Custom range") : __(p);
		const range = p === "All time" ? __("all dates") : `${sqrDate(this.data.from_date)} – ${sqrDate(this.data.to_date)}`;
		this.$root.find('[data-el="ctx"] span').text(`${label} · ${range}`);
	}

	renderKpis() {
		const rows = this.searchRows();
		const t = this.sum(rows);
		const sups = new Set(rows.map((r) => r.supplier)).size;
		const opps = new Set(rows.filter((r) => r.opportunity).map((r) => r.opportunity)).size;
		const valid = this.filterRows("valid");
		const recOpps = new Set(rows.filter((r) => r.recommended && r.opportunity).map((r) => r.opportunity)).size;
		const sav = this.savings(rows);
		const K = [
			{ id: "k-value", f: "", g: "sup", v: sqrShort(t.net), l: "Quoted Value (net)", s: `Grand ${sqrShort(t.gross)} incl. GST`, bg: "#eef2ff", c: "#1d2b86" },
			{ id: "k-quotes", f: "", g: "sq", v: String(this.quoteCount(rows)), l: "Quotations", s: `${sqrPl(sups, "supplier")} · ${sqrPl(opps, "opportunity", "opportunities")}`, bg: "#f0f9ff", c: "#0369a1" },
			{ id: "k-valid", f: "valid", g: "sq", v: sqrShort(this.sum(valid).net), l: "Valid Now", s: `${this.quoteCount(valid)} submitted, not expired`, bg: "#ecfdf5", c: "#065f46" },
			{ id: "k-rec", f: "rec", g: "opp", v: sqrShort(t.rec), l: "Recommended", s: t.recLines ? `${sqrPl(t.recLines, "line")} · ${sqrPl(recOpps, "opportunity", "opportunities")}` : "No lines ticked yet", bg: "#f5f0ff", c: "#6d28d9" },
			{ id: "k-sav", f: "cmp", g: "opp", v: sqrShort(sav.total), l: "Savings Found", s: sav.opps ? `Lowest vs highest · ${sqrPl(sav.opps, "opp")}` : "Needs 2+ suppliers per opp", bg: "#fff4e6", c: "#c2410c" },
		];
		this.$root.find('[data-el="kpis"]').html(K.map((k) => {
			const empty = k.f && !this.filterRows(k.f).length;
			const cls = [this.state.tile === k.id ? "is-active" : "", empty ? "is-empty" : ""].join(" ");
			const groupLabel = SQR_GROUPS.find((x) => x.v === k.g).l;
			return `<div class="sqr-kpi ${cls}" data-tile="${k.id}" data-filter="${k.f}" data-group="${k.g}" style="background:${k.bg}" role="button" tabindex="0" title="Show in table, grouped by ${groupLabel}">
				<div class="v" style="color:${k.c}">${sqrEsc(k.v)}</div>
				<div class="l">${sqrEsc(k.l)}</div>
				<div class="s">${sqrEsc(k.s)}</div>
			</div>`;
		}).join(""));
	}

	// ---------- Needs attention ----------

	renderAlerts() {
		const exp = this.filterRows("exp"), nvt = this.filterRows("nvt"), single = this.filterRows("single");
		const expSups = Array.from(new Set(exp.map((r) => sqrFirstWord(r.supplier_name)))).slice(0, 3).join(", ");
		const nvtQ = this.quoteCount(nvt);
		const firstNvt = nvt[0];
		const singleOpps = new Set(single.map((r) => r.opportunity)).size;
		const A = [
			{
				k: "exp", g: "sq", icon: "ti-clock", bg: "#fef2f2", c: "#dc2626", x: "Expiring soon",
				y: exp.length ? `${sqrPl(this.quoteCount(exp), "submitted quote")} · ${expSups}` : `Nothing runs out in ${SQR_EXPIRING_DAYS} days`,
				z: exp.length ? `${sqrShort(this.sum(exp).gross)} valid ≤ ${SQR_EXPIRING_DAYS} days` : "All clear",
			},
			{
				k: "nvt", g: "sq", icon: "ti-calendar-off", bg: "#fff7ed", c: "#c2410c", x: "No Valid Till date",
				y: nvtQ === 1 ? `${sqrFirstWord(firstNvt.supplier_name)} · ${firstNvt.sq} (${firstNvt.status})` : nvtQ ? `${nvtQ} quotations` : "Every quotation has one",
				z: nvtQ ? `${sqrShort(this.sum(nvt).gross)} quoted` : "All good",
			},
			{
				k: "single", g: "opp", icon: "ti-users", bg: "#eef2ff", c: "#4338ca", x: "Single quote only",
				y: singleOpps ? `${singleOpps === 1 ? "1 opportunity has" : singleOpps + " opportunities have"} 1 supplier` : "Every opportunity compared",
				z: singleOpps ? `${sqrShort(this.sum(single).net)} not compared` : "All good",
			},
		];
		const total = A.filter((a) => this.filterRows(a.k).length).length;
		this.$root.find('[data-el="attn"]').html(`
			<div class="sqr-attn-h"><i class="ti ti-bulb"></i>Needs attention<small>${total} alert${total === 1 ? "" : "s"} · click to filter table</small></div>
			<div class="sqr-attn-grid">
				${A.map((a) => {
			const empty = !this.filterRows(a.k).length;
			return `<div class="sqr-alert ${this.state.tile === "a-" + a.k ? "is-active" : ""} ${empty ? "is-empty" : ""}" data-tile="a-${a.k}" data-filter="${a.k}" data-group="${a.g}" style="background:${a.bg}" role="button" tabindex="0">
						<div class="sqr-alert-ic" style="color:${a.c}"><i class="ti ${a.icon}"></i></div>
						<div><div class="x">${sqrEsc(a.x)}</div><div class="y">${sqrEsc(a.y)}</div><div class="z" style="color:${a.c}">${sqrEsc(a.z)}</div></div>
					</div>`;
		}).join("")}
			</div>`);

		this.renderChips();
	}

	// One chip per active filter (click to remove), plus "Clear all" when more than one is set
	renderChips() {
		const s = this.state;
		const g = SQR_GROUPS.find((x) => x.v === s.group).l;
		const chips = [];
		if (s.tile) chips.push(`<span class="sqr-chip" data-act="clear-filter">Showing: ${sqrEsc(s.filter ? SQR_FILTER_LABELS[s.filter] : "All quotations")} · by ${sqrEsc(g)}<i class="ti ti-x"></i></span>`);
		const st = SQR_STATUSES.find((x) => x.v === s.status);
		[["supplier", "Supplier", s.supplier], ["customer", "Customer", s.customer], ["sales_person", "Sales Person", s.sales_person], ["status", "Status", st && st.l], ["q", "Search", s.q && `"${s.q}"`]].forEach(([k, l, v]) => {
			if (v) chips.push(`<span class="sqr-chip" data-clear="${k}">${l}: ${sqrEsc(v)}<i class="ti ti-x"></i></span>`);
		});
		if (chips.length > 1) chips.push('<span class="sqr-chip sqr-chip-clear" data-clear="all">Clear all<i class="ti ti-filter-off"></i></span>');
		this.$root.find('[data-el="chips"]').html(chips.join(""));
	}

	// ---------- Table ----------

	groupKey(r) {
		switch (this.state.group) {
			case "sup": return r.supplier_name || r.supplier;
			case "opp": return r.opportunity || "No Opportunity";
			case "cu": return r.customer || "No Customer";
			case "sp": return r.sales_person || "No Sales Person";
			case "br": return r.brand || "No Brand";
			case "ig": return r.item_group || "No Item Group";
			case "st": return r.status;
			default: return r.sq;
		}
	}

	buildGroups() {
		const map = new Map();
		for (const r of this.filterRows(this.state.filter)) {
			const k = this.groupKey(r);
			if (!map.has(k)) map.set(k, { key: k, rows: [] });
			map.get(k).rows.push(r);
		}
		const groups = Array.from(map.values());
		groups.forEach((g) => (g.t = this.sum(g.rows)));
		const { sort, dir } = this.state;
		if (sort) {
			const m = dir === "asc" ? 1 : -1;
			groups.sort((a, b) => {
				const x = this.sortValue(a, sort), y = this.sortValue(b, sort);
				if (x === y) return 0;
				if (x === null) return 1; // blanks (no Valid Till) always last
				if (y === null) return -1;
				return (x < y ? -1 : 1) * m;
			});
		} else if (this.state.group !== "sq") {
			groups.sort((a, b) => b.t.net - a.t.net);
		}
		return groups;
	}

	sortValue(g, key) {
		switch (key) {
			case "name": return String(this.state.group === "sq" ? g.rows[0].supplier_name || g.key : g.key).toLowerCase();
			case "quotes": return this.quoteCount(g.rows);
			case "items": return g.rows.length;
			case "net": return g.t.net;
			case "tax": return g.t.tax;
			case "gross": return g.t.gross;
			case "rec": return g.t.rec;
			case "valid": { const r = this.soonestValid(g.rows); return r ? r.valid_till : null; }
			default: return null;
		}
	}

	// The row whose Valid Till comes first (null when none of them has one)
	soonestValid(rows) {
		return rows.filter((r) => r.valid_till).sort((a, b) => (a.valid_till < b.valid_till ? -1 : 1))[0] || null;
	}

	numCells(t, recCell) {
		// data-label: shown above each value when the table turns into cards on small screens
		const rec = recCell !== undefined ? recCell
			: t.rec ? `<b style="color:#065f46">${sqrMoney(t.rec)}</b>` : '<span class="sqr-mt">—</span>';
		return `<td data-label="Net">${sqrMoney(t.net)}</td>
			<td data-label="GST">${t.tax ? sqrMoney(t.tax) : '<span class="sqr-mt">—</span>'}</td>
			<td data-label="Grand Total"><b>${sqrMoney(t.gross)}</b></td>
			<td data-label="Recommended">${rec}</td>`;
	}

	validTillCell(r) {
		if (!r.valid_till) return '<td data-label="Valid Till"><span style="color:#c2410c;font-weight:600">—</span><div class="sqr-mt" style="color:#c2410c">not set</div></td>';
		const d = r.days;
		let rel, style = "";
		if (d >= 0) {
			rel = d === 0 ? "today" : `in ${sqrPl(d, "day")}`;
			if (r.status === "Submitted" && d <= SQR_HOT_DAYS) style = ' style="color:#dc2626"';
		} else {
			rel = `${r.status === "Draft" ? "lapsed" : "expired"} ${sqrPl(-d, "day")} ago`;
		}
		return `<td data-label="Valid Till"${style}>${sqrDate(r.valid_till)}<div class="sqr-mt"${style}>${rel}</div></td>`;
	}

	// Valid Till for a group row: the soonest date in the group, with how many quotes have none
	groupValidCell(rows) {
		const r = this.soonestValid(rows);
		if (!r) return this.validTillCell(rows[0]);
		const html = this.validTillCell(r);
		const missing = this.quoteCount(rows.filter((x) => !x.valid_till));
		return missing ? html.replace(/<\/td>$/, `<div class="sqr-mt" style="color:#c2410c">${sqrPl(missing, "quote")} not set</div></td>`) : html;
	}

	// One item line under a group. Every column is filled:
	//   by Supplier Quotation → Brand / Item Group, then Qty × Rate
	//   other groupings       → Status, then Qty × Rate
	itemRow(k, r, sub, isSq) {
		const rec = r.recommended ? '<span class="sqr-rec">✓ Recommended</span>' : '<span class="sqr-mt">—</span>';
		const qty = `<td data-label="Qty × Rate">${sqrEsc(r.qty || 0)} × ${sqrMoney(r.rate)}</td>`;
		const col2 = isSq
			? `<td class="tl" data-label="Brand">${sqrEsc(r.brand || "—")}<div class="sqr-mt">${sqrEsc(r.item_group || "")}</div></td>`
			: `<td data-label="Status">${sqrChip(r.status)}</td>`;
		return `<tr class="sqr-item" data-p="${k}" style="display:none">
			<td class="tl"><div style="font-weight:600;color:#161a33">${sqrEsc(r.item_name || r.item_code)}</div><div class="sqr-mt">${sub}</div></td>
			${col2}${qty}
			${this.numCells(this.sum([r]), rec)}
			${this.validTillCell(r)}
		</tr>`;
	}

	renderTable() {
		const s = this.state;
		const groups = this.buildGroups();
		const pages = Math.max(1, Math.ceil(groups.length / SQR_PAGE_SIZE));
		if (s.page > pages) s.page = pages;
		this.syncUrl();
		this.$root.find("[data-act=clear-all]").prop("disabled", this.isDefault());
		const pageGroups = groups.slice((s.page - 1) * SQR_PAGE_SIZE, s.page * SQR_PAGE_SIZE);
		const allRows = this.filterRows(s.filter);
		const $t = this.$root.find('[data-el="table"]');

		if (!groups.length) {
			$t.html(s.q
				? `<div class="sqr-empty">Nothing matches "${sqrEsc(s.q)}". <button type="button" class="sqr-link" data-clear="q">Clear search</button></div>`
				: s.filter
					? `<div class="sqr-empty">No quotations are "${sqrEsc(SQR_FILTER_LABELS[s.filter])}" in this period. <button type="button" class="sqr-link" data-act="clear-filter">Show all</button></div>`
					: '<div class="sqr-empty">No supplier quotations match these filters.</div>');
			this.$root.find('[data-el="count"]').text("0 items");
			this.$root.find('[data-el="pager"]').empty();
			return;
		}

		const isSq = s.group === "sq";
		const label = SQR_GROUPS.find((g) => g.v === s.group).l;
		// Sortable header cell: arrow shows the active sort column and direction
		const th = (key, text, cls = "") => {
			const on = s.sort === key;
			const arrow = on ? (s.dir === "asc" ? "ti-arrow-up" : "ti-arrow-down") : "ti-arrows-sort";
			return `<th class="sqr-sortable ${cls} ${on ? "is-sorted" : ""}" data-sort="${key}" title="Sort by ${sqrEsc(text)}">${sqrEsc(text)}<i class="ti ${arrow}"></i></th>`;
		};
		let h = '<table class="sqr-table"><thead><tr>';
		h += isSq
			? `${th("name", "Supplier Quotation", "tl")}<th class="tl">Opportunity / Brand</th><th class="tl">Status / Qty × Rate</th>`
			: `${th("name", label, "tl")}${th("quotes", "Quotes / Status")}${th("items", "Items / Qty × Rate")}`;
		h += th("net", "Net") + th("tax", "GST") + th("gross", "Grand Total") + th("rec", "Recommended") + th("valid", "Valid Till");
		h += "</tr></thead><tbody>";

		pageGroups.forEach((g, i) => {
			const k = String(i);
			const first = g.rows[0];
			if (isSq) {
				const c = sqrAvColor(first.supplier);
				h += `<tr class="sqr-row" data-k="${k}">
					<td class="tl"><div class="sqr-name"><i class="ti ti-chevron-right chev"></i><span class="sqr-av" style="background:${c[0]};color:${c[1]}">${sqrEsc(sqrInitials(first.supplier_name))}</span>
						<div style="min-width:0"><b class="ttl" style="display:block">${sqrEsc(first.supplier_name)}</b><div class="sqr-mt">${sqrSqLink(first.sq)} · ${sqrPl(g.rows.length, "item")} · ${sqrDate(first.transaction_date)}</div></div></div></td>
					<td class="tl" data-label="Opportunity">${first.opportunity ? `${sqrOppLink(first.opportunity)}<div class="sqr-mt">${sqrEsc(first.customer || "")}</div>` : '<span class="sqr-mt">—</span>'}</td>
					<td class="tl" data-label="Status">${sqrChip(first.status)}</td>
					${this.numCells(g.t)}
					${this.validTillCell(first)}
				</tr>`;
				g.rows.forEach((r) => {
					h += this.itemRow(k, r, sqrEsc(r.item_code || ""), true);
				});
			} else {
				let badge;
				if (s.group === "st") badge = sqrChip(g.key);
				else {
					const c = s.group === "sup" ? sqrAvColor(first.supplier)
						: s.group === "opp" || s.group === "cu" || s.group === "sp" ? ["#eef2ff", "#1d2b86"]
							: s.group === "br" ? ["#f5f0ff", "#6d28d9"] : ["#ecfdf5", "#065f46"];
					const title = s.group === "opp" && first.opportunity ? sqrOppLink(g.key) : sqrEsc(g.key);
					const sub = s.group === "opp" && first.opportunity
						? `<div class="sqr-mt">${sqrEsc(first.customer || "")} · ${sqrPl(this.oppSuppliers.get(first.opportunity).size, "supplier")}</div>`
						: s.group === "cu" || s.group === "sp"
							? `<div class="sqr-mt">${sqrPl(new Set(g.rows.filter((r) => r.opportunity).map((r) => r.opportunity)).size, "opportunity", "opportunities")} · ${sqrPl(new Set(g.rows.map((r) => r.supplier)).size, "supplier")}</div>`
							: "";
					badge = `<span class="sqr-av" style="background:${c[0]};color:${c[1]}">${sqrEsc(sqrInitials(g.key))}</span><div style="min-width:0"><b class="ttl" style="display:block">${title}</b>${sub}</div>`;
				}
				h += `<tr class="sqr-row" data-k="${k}">
					<td class="tl"><div class="sqr-name"><i class="ti ti-chevron-right chev"></i>${badge}</div></td>
					<td data-label="Quotations">${this.quoteCount(g.rows)}</td><td data-label="Items">${g.rows.length}</td>
					${this.numCells(g.t)}
					${this.groupValidCell(g.rows)}
				</tr>`;
				g.rows.forEach((r) => {
					const where = s.group === "cu" || s.group === "opp"
						? [sqrEsc(r.supplier_name), sqrSqLink(r.sq), s.group === "cu" ? sqrOppLink(r.opportunity) : ""]
						: [sqrEsc(r.supplier_name), sqrSqLink(r.sq), sqrEsc(r.customer || "")];
					h += this.itemRow(k, r, where.filter(Boolean).join(" · "), false);
				});
			}
		});

		const tot = this.sum(allRows);
		const quotes = this.quoteCount(allRows);
		h += `<tr class="sqr-total"><td class="tl">Total</td><td data-label="Quotations">${sqrPl(quotes, "quote")}</td><td data-label="Items">${sqrPl(allRows.length, "item")}</td>${this.numCells(tot)}<td></td></tr>`;
		h += "</tbody></table>";
		$t.html(h);

		const unit = isSq ? sqrPl(groups.length, "quotation") : sqrPl(groups.length, label.toLowerCase() + " group");
		this.$root.find('[data-el="count"]').text(`${unit} · ${sqrPl(allRows.length, "item")}`);
		this.renderPager(pages);
		// While searching, open every group on the page so the matching item lines show straight away
		if (s.q) pageGroups.forEach((_, i) => this.open.add(String(i)));
		this.applyOpenState();
	}

	renderPager(pages) {
		const p = this.state.page;
		const $p = this.$root.find('[data-el="pager"]');
		if (pages <= 1) return $p.empty();
		const nums = [];
		for (let i = Math.max(1, p - 2); i <= Math.min(pages, p + 2); i++) nums.push(i);
		$p.html(`
			<button type="button" data-p="${p - 1}" ${p <= 1 ? "disabled" : ""} aria-label="Previous page"><i class="ti ti-chevron-left"></i></button>
			${nums.map((i) => `<button type="button" data-p="${i}" class="${i === p ? "on" : ""}">${i}</button>`).join("")}
			<button type="button" data-p="${p + 1}" ${p >= pages ? "disabled" : ""} aria-label="Next page"><i class="ti ti-chevron-right"></i></button>`);
	}

	applyOpenState() {
		const $t = this.$root.find(".sqr-table");
		$t.find("tr.sqr-row").each((_, el) => {
			const k = String($(el).data("k"));
			const open = this.open.has(k);
			$t.find(`tr.sqr-item[data-p="${k}"]`).toggle(open);
			$(el).find(".chev").attr("class", `ti ti-chevron-${open ? "down" : "right"} chev`);
		});
		const keys = $t.find("tr.sqr-row").map((_, el) => String($(el).data("k"))).get();
		const allOpen = keys.length && keys.every((k) => this.open.has(k));
		this.$root.find("[data-act=expand-all]").text(allOpen ? "Collapse all" : "Expand all");
	}

	toggleAll() {
		const keys = this.$root.find("tr.sqr-row").map((_, el) => String($(el).data("k"))).get();
		const allOpen = keys.length && keys.every((k) => this.open.has(k));
		this.open = allOpen ? new Set() : new Set(keys);
		this.applyOpenState();
	}

	// ---------- Export ----------

	exportCsv() {
		if (!this.data || !this.data.can_export) {
			frappe.show_alert({ message: __("You don't have permission to export"), indicator: "red" });
			return;
		}
		const rows = this.filterRows(this.state.filter);
		if (!rows.length) {
			frappe.show_alert({ message: __("Nothing to export"), indicator: "orange" });
			return;
		}
		const head = ["Supplier Quotation", "Date", "Valid Till", "Status", "Supplier", "Opportunity", "Customer", "Sales Person", "Item Code", "Item Name", "Brand", "Item Group", "Qty", "Rate", "Net", "GST", "Grand Total", "Recommended"];
		const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
		const lines = [head.map(q).join(",")].concat(rows.map((r) => [
			r.sq, r.transaction_date, r.valid_till, r.status, r.supplier_name, r.opportunity, r.customer, r.sales_person, r.item_code, r.item_name, r.brand, r.item_group,
			r.qty, (r.rate || 0).toFixed(2), (r.net || 0).toFixed(2), (r.tax || 0).toFixed(2), (r.gross || 0).toFixed(2), r.recommended ? "Yes" : "No",
		].map(q).join(",")));
		const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
		const a = document.createElement("a");
		a.href = URL.createObjectURL(blob);
		a.download = `supplier_quotations_${this.data.from_date}_${this.data.to_date}.csv`;
		document.body.appendChild(a);
		a.click();
		setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
	}
}
