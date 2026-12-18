const RRP_ROUTE = "renewals-report";
const RRP_METHOD = "renewal_module.custom_module.page.renewals_report.renewals_report.get_renewals_report_data";

frappe.pages[RRP_ROUTE].on_page_load = function (wrapper) {
	$("body").attr("data-route", RRP_ROUTE);
	frappe.renewals_report = new RenewalsReport(wrapper);
};

frappe.pages[RRP_ROUTE].on_page_show = function (wrapper) {
	$("body").attr("data-route", RRP_ROUTE);
	rrpEnsureAssets();
	if (!frappe.renewals_report || frappe.renewals_report.wrapper !== wrapper) {
		frappe.renewals_report = new RenewalsReport(wrapper);
	}
	const page = frappe.renewals_report;
	const start = () => loadSupportLayout(wrapper, () => page.render());
	if (typeof loadSupportLayout === "function" && window._rrpSupportThemeLoaded) return start();
	frappe.require(
		["/assets/renewal_module/css/issue_themes/support_theme2.css", "/assets/renewal_module/js/issue_themes/support_layout2.js"],
		() => {
			window._rrpSupportThemeLoaded = true;
			setTimeout(start, 10);
		}
	);
};

// Same fonts / icon set as the other v3 pages (shared data-* markers, so they load once)
function rrpEnsureAssets() {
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

// Same periods as the Supplier Quotation Report (quarter and year follow the April–March FY).
// The period is on the renewal's End Date.
const RRP_PERIOD_GROUPS = [
	["THIS", ["This week", "This month", "This quarter", "This year"]],
	["LAST", ["Last week", "Last month", "Last quarter", "Last year"]],
	["NEXT", ["Next week", "Next month", "Next quarter", "Next year"]],
	["", ["All time", "Custom"]],
];
const RRP_DEFAULT_PERIOD = "This month";
const RRP_GROUPS = [
	{ v: "rn", l: "Renewal", icon: "ti-refresh" },
	{ v: "cu", l: "Customer", icon: "ti-building" },
	{ v: "su", l: "Sales Person", icon: "ti-user" },
	{ v: "tm", l: "Sales Team", icon: "ti-users-group" },
	{ v: "br", l: "Brand", icon: "ti-award" },
	{ v: "ig", l: "Item Group", icon: "ti-category" },
	{ v: "ss", l: "Status", icon: "ti-flag" },
];
// Status chip colour by outcome (won / lost / open / other), as worked out on the server
const RRP_CHIP = {
	won: ["#ecfdf5", "#065f46"],
	lost: ["#fff1f2", "#be123c"],
	open: ["#eff6ff", "#1d4ed8"],
	other: ["#f1f3f9", "#4b5270"],
};
const RRP_OUTCOME = { won: "Renewed", lost: "Lost", open: "Open", other: "Other" };
const RRP_SOON_DAYS = 15; // open renewals due within this many days are flagged
const RRP_PAGE_SIZE = 20;
const RRP_FILTER_LABELS = {
	won: "Renewed",
	lost: "Lost",
	open: "Still open",
	closed: "Renewed or lost",
	overdue: "Open, past end date",
	soon: `Open, due ≤ ${RRP_SOON_DAYS} days`,
	noval: "No Total Amount",
};

const rrpEsc = (s) => frappe.utils.escape_html(String(s ?? ""));
const rrpMoney = (v) => "₹" + Math.round(v || 0).toLocaleString("en-IN");
const rrpShort = (v) => {
	const a = Math.abs(v || 0), sign = v < 0 ? "-" : "";
	if (a >= 1e7) return sign + "₹" + (a / 1e7).toFixed(2) + " Cr";
	if (a >= 1e5) return sign + "₹" + (a / 1e5).toFixed(2) + "L";
	return sign + "₹" + Math.round(a).toLocaleString("en-IN");
};
const rrpPl = (n, w, many) => `${n} ${n === 1 ? w : many || w + "s"}`;
const rrpInitials = (s) => String(s || "?").replace(/[^A-Za-z0-9 ]/g, " ").trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";
const rrpFirstWord = (s) => String(s || "").split(/[\s(]/)[0];
const rrpChip = (status, outcome) => {
	if (!status) return "";
	const c = status === "Awaiting Response" ? ["#fff7ed", "#c2410c"] : RRP_CHIP[outcome] || RRP_CHIP.other;
	return `<span class="rrp-stg" style="background:${c[0]};color:${c[1]}">${rrpEsc(status)}</span>`;
};
// Renewal ID → its detail view on the Renewals v3 page
const rrpRnLink = (id) => id
	? `<a class="rrp-opp-link" href="/app/renewals-v3/${encodeURIComponent(id)}" data-rn="${rrpEsc(id)}" title="Open in Renewals v3">${rrpEsc(id)}</a>`
	: "";
const rrpDate = (d) => (d ? frappe.datetime.str_to_user(d) : "—");
// A fixed colour per customer, so the same customer always gets the same avatar
const RRP_AV = [["#2f4de0", "#fff"], ["#6d28d9", "#fff"], ["#0f766e", "#fff"], ["#b45309", "#fff"], ["#be185d", "#fff"], ["#0369a1", "#fff"]];
const rrpAvColor = (s) => {
	let h = 0;
	for (const ch of String(s || "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
	return RRP_AV[h % RRP_AV.length];
};

class RenewalsReport {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.state = { period: RRP_DEFAULT_PERIOD, from: null, to: null, sales_user: "", customer: "", status: "", q: "", sort: "", dir: "desc", group: "rn", filter: "", tile: "", page: 1 };
		this.data = null;
		this.open = new Set();
	}

	// ---------- Filters in the URL ----------
	// /app/renewals-report?period=Custom&from=2026-11-01&to=2026-11-30&status=Active&group=su …
	// Only what differs from the defaults is written, so the plain page keeps a plain URL.

	readUrl() {
		const q = new URLSearchParams(window.location.search);
		if (!Array.from(q.keys()).length) return; // no query: keep the filters this page already has
		const get = (k) => String(q.get(k) || "").trim();
		const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v));
		const periods = RRP_PERIOD_GROUPS.reduce((a, g) => a.concat(g[1]), []);
		const s = {
			period: RRP_DEFAULT_PERIOD, from: null, to: null, sales_user: "", customer: "", status: "", q: "",
			sort: "", dir: "desc", group: "rn", filter: "", tile: "", page: 1,
		};
		const period = get("period");
		if (period === "Custom") {
			const from = get("from"), to = get("to");
			if (isDate(from) && isDate(to) && from <= to) Object.assign(s, { period, from, to });
		} else if (periods.includes(period)) {
			s.period = period;
		}
		s.sales_user = get("sales_user");
		s.customer = get("customer");
		s.status = get("status").slice(0, 60);
		s.q = get("q").slice(0, 100);
		if (RRP_GROUPS.some((g) => g.v === get("group"))) s.group = get("group");
		if (Object.prototype.hasOwnProperty.call(RRP_FILTER_LABELS, get("filter"))) s.filter = get("filter");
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
		const path = `/app/${RRP_ROUTE}`;
		if (window.location.pathname !== path) return; // a late reply after leaving the page
		const s = this.state;
		const q = new URLSearchParams();
		if (s.period !== RRP_DEFAULT_PERIOD) q.set("period", s.period);
		if (s.period === "Custom" && s.from && s.to) {
			q.set("from", s.from);
			q.set("to", s.to);
		}
		["sales_user", "customer", "status", "q"].forEach((k) => s[k] && q.set(k, s[k]));
		if (s.group !== "rn") q.set("group", s.group);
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
		return s.period === RRP_DEFAULT_PERIOD && !s.sales_user && !s.customer && !s.status && !s.q
			&& !s.filter && !s.tile && s.group === "rn" && !s.sort;
	}

	// Back to how the page opens: default period, no filters, no search, grouped by renewal, default sort
	clearAll() {
		Object.assign(this.state, {
			period: RRP_DEFAULT_PERIOD, sales_user: "", customer: "", status: "", q: "",
			filter: "", tile: "", group: "rn", sort: "", dir: "desc", page: 1,
		});
		this.open.clear();
		this.$root.find('[data-el="q"]').val("");
		this.$root.find(".rrp-dd").removeClass("is-open");
		this.renderFilters();
		this.load();
	}

	// Filters handed over by another page (set frappe.renewals_report_preset before routing here).
	// Used once: it replaces this page's filters, then is cleared.
	applyPreset() {
		const p = frappe.renewals_report_preset;
		if (!p) return;
		frappe.renewals_report_preset = null;
		const allowed = ["period", "from", "to", "sales_user", "customer", "status", "q", "sort", "dir", "filter", "tile", "group"];
		const picked = {};
		allowed.forEach((k) => { if (p[k] !== undefined && p[k] !== null) picked[k] = p[k]; });
		Object.assign(this.state, { sales_user: "", customer: "", status: "", q: "", sort: "", dir: "desc", filter: "", tile: "", group: "rn", page: 1 }, picked);
		if (!RRP_GROUPS.some((g) => g.v === this.state.group)) this.state.group = "rn";
		if (this.open) this.open.clear();
		this.$root.find('[data-el="q"]').val(this.state.q || "");
		this.scrollOnLoad = !!(picked.filter || picked.tile || picked.q || picked.status || picked.sales_user);
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) {
				setTimeout(waitForContent, 50);
				return;
			}
			$content.empty().append(frappe.render_template("renewals_report", {}));
			this.$content = $content;
			this.$root = $content.find(".rrp");
			this.readUrl(); // a refreshed or shared link brings its filters back
			this.applyPreset(); // filters handed over by another page (wins over the URL)
			this.activateSidebarWhenReady();
			this.bind();
			this.makeDates();
			this.renderFilters();
			this.load();
		};
		waitForContent();
	}

	// Highlight this page's sidebar link and open every menu above it
	setActiveSidebar() {
		const $links = $(`.side-nav-link[data-page="${RRP_ROUTE}"]`);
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
		$r.on("click", "[data-act=dashboard]", () => frappe.set_route("renewal-dashboard"));
		$r.on("click", "[data-act=expand-all]", () => this.toggleAll());
		$r.on("click", ".rrp-fbtn", (e) => {
			e.stopPropagation();
			const $dd = $(e.currentTarget).closest(".rrp-dd");
			const wasOpen = $dd.hasClass("is-open");
			$r.find(".rrp-dd").removeClass("is-open");
			if (!wasOpen) {
				$dd.addClass("is-open");
				$dd.find(".rrp-search").val("").trigger("input").trigger("focus");
			}
		});
		$r.on("click", ".rrp-menu", (e) => e.stopPropagation());
		$r.on("input", ".rrp-search", (e) => {
			const q = String(e.currentTarget.value || "").toLowerCase();
			$(e.currentTarget).closest(".rrp-menu").find("button[data-v]").each(function () {
				$(this).toggle(!q || $(this).text().toLowerCase().includes(q));
			});
		});
		$r.on("click", ".rrp-menu button[data-v]", (e) => {
			const $b = $(e.currentTarget);
			const key = $b.closest(".rrp-dd").data("dd");
			$r.find(".rrp-dd").removeClass("is-open");
			this.pick(key, String($b.attr("data-v") ?? ""));
		});
		// KPI tiles and alert cards: each one filters the table and groups it the way that
		// explains that number, then scrolls to the table. Clicking the active one again resets.
		const openTile = ($a) => {
			const tile = String($a.data("tile") || "");
			if (this.state.tile === tile) return this.setFilter("", "rn", "");
			this.setFilter(String($a.data("filter") || ""), String($a.data("group") || "rn"), tile);
			this.scrollToTable();
		};
		$r.on("click", ".rrp-kpi, .rrp-alert", (e) => openTile($(e.currentTarget)));
		$r.on("keydown", ".rrp-kpi, .rrp-alert", (e) => {
			if (e.key !== "Enter" && e.key !== " ") return;
			e.preventDefault();
			openTile($(e.currentTarget));
		});
		$r.on("click", "[data-act=clear-filter]", () => this.setFilter("", "rn", ""));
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
			const firstDir = key === "name" || key === "end" ? "asc" : "desc";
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
		$r.on("click", "a.rrp-opp-link", (e) => {
			e.stopPropagation(); // don't expand / collapse the row
			if (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) return; // let the browser open a new tab
			e.preventDefault();
			frappe.set_route("renewals-v3", String($(e.currentTarget).data("rn")));
		});
		$r.on("click", "tr.rrp-row", (e) => {
			const key = String($(e.currentTarget).data("k"));
			this.open.has(key) ? this.open.delete(key) : this.open.add(key);
			this.applyOpenState();
		});
		$r.on("click", ".rrp-pg button[data-p]", (e) => {
			this.state.page = Number($(e.currentTarget).data("p"));
			this.open.clear();
			this.renderTable();
		});
		$(document).off("click.rrp").on("click.rrp", () => {
			if (this.$root) this.$root.find(".rrp-dd").removeClass("is-open");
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
		const el = this.$root && this.$root.find(".rrp-tbl").get(0);
		if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "start" });
	}

	// ---------- Filters ----------

	renderFilters() {
		const s = this.state;
		this.$root.find('[data-dd="period"]').html(`
			<button type="button" class="rrp-fbtn ${s.period !== RRP_DEFAULT_PERIOD ? "is-set" : ""}" title="Period on the renewal's End Date"><i class="ti ti-calendar"></i><span>${rrpEsc(__(s.period))}</span><i class="ti ti-chevron-down"></i></button>
			<div class="rrp-menu"><div class="lb">End date in</div>
				${RRP_PERIOD_GROUPS.map(([g, list]) => (g ? `<div class="grp">${g}</div>` : '<div class="sep"></div>')
			+ list.map((p) => `<button type="button" data-v="${rrpEsc(p)}" class="${p === s.period ? "on" : ""}">${rrpEsc(__(p))}<i class="ti ti-check ck"></i></button>`).join("")).join("")}
			</div>`);
		this.$root.find('[data-el="range"]').toggle(s.period === "Custom");

		const users = (this.data && this.data.sales_users) || [];
		this.dd("sales_user", "ti-user", s.sales_user || "Sales Person",
			[{ v: "", l: "All Sales Persons" }].concat(users.map((x) => ({ v: x, l: x }))), s.sales_user, true, !!s.sales_user);
		const custs = (this.data && this.data.customers) || [];
		this.dd("customer", "ti-building", s.customer || "Customer",
			[{ v: "", l: "All Customers" }].concat(custs.map((x) => ({ v: x, l: x }))), s.customer, true, !!s.customer);
		const sts = (this.data && this.data.statuses) || [];
		this.dd("status", "ti-flag", s.status || "Status",
			[{ v: "", l: "All (no Duplicate / Void)" }].concat(sts.map((x) => ({ v: x, l: x }))), s.status, true, !!s.status);

		const g = RRP_GROUPS.find((x) => x.v === s.group);
		this.$root.find('[data-dd="group"]').html(`
			<button type="button" class="rrp-fbtn"><i class="ti ti-layout-list"></i><small>Group by:</small><span>${rrpEsc(g.l)}</span><i class="ti ti-chevron-down"></i></button>
			<div class="rrp-menu"><div class="lb">Group rows by</div>
				${RRP_GROUPS.map((x) => `<button type="button" data-v="${x.v}" class="${x.v === s.group ? "on" : ""}"><i class="ti ${x.icon}"></i>${rrpEsc(x.l)}<i class="ti ti-check ck"></i></button>`).join("")}
			</div>`);
	}

	dd(key, icon, label, options, current, searchable, isSet) {
		this.$root.find(`[data-dd="${key}"]`).html(`
			<button type="button" class="rrp-fbtn ${isSet ? "is-set" : ""}"><i class="ti ${icon}"></i><span>${rrpEsc(label)}</span><i class="ti ti-chevron-down"></i></button>
			<div class="rrp-menu">
				${searchable ? '<input class="rrp-search" type="text" placeholder="Search">' : ""}
				${options.map((o) => `<button type="button" data-v="${rrpEsc(o.v)}" class="${o.v === current ? "on" : ""}">${rrpEsc(o.l)}<i class="ti ti-check ck"></i></button>`).join("")}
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
		this.$root.find('[data-el="table"]').html('<div class="rrp-loading"><div class="rrp-spinner"></div><span>Loading report…</span></div>');
		frappe.call({
			method: RRP_METHOD,
			args: {
				period: s.period,
				from_date: s.period === "Custom" ? s.from : null,
				to_date: s.period === "Custom" ? s.to : null,
				sales_user: s.sales_user || null,
				status: s.status || null,
				customer: s.customer || null,
			},
			callback: (r) => {
				this.data = r.message || { rows: [] };
				// Export only for users with Export permission on Renewal List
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
				// Opened from another page with a filter: bring the filtered table into view
				if (this.scrollOnLoad) {
					this.scrollOnLoad = false;
					setTimeout(() => this.scrollToTable(), 100);
				}
			},
			error: () => {
				this.$root.find('[data-el="table"]').html('<div class="rrp-empty">Couldn\'t load the report. Try Refresh.</div>');
			},
		});
	}

	// Days from today to each row's End Date
	prepare() {
		const today = this.data.today;
		for (const r of this.data.rows || []) {
			r.days = r.end_date ? frappe.datetime.get_day_diff(r.end_date, today) : null;
		}
	}

	renderAll() {
		this.renderContext();
		this.renderKpis();
		this.renderAlerts();
		this.renderTable();
	}

	// Totals over item rows; renewal counts are distinct renewals (a renewal has several item rows)
	sum(rows) {
		const t = { value: 0, qty: 0, items: 0, won: 0, lost: 0, open: 0, other: 0, wonV: 0, lostV: 0, openV: 0 };
		const seen = new Set();
		for (const r of rows) {
			t.value += r.value || 0;
			t.qty += r.qty || 0;
			if (r.row_name) t.items += 1;
			if (r.outcome === "won") t.wonV += r.value || 0;
			if (r.outcome === "lost") t.lostV += r.value || 0;
			if (r.outcome === "open") t.openV += r.value || 0;
			if (!seen.has(r.rn)) {
				seen.add(r.rn);
				t[r.outcome] += 1;
			}
		}
		t.renewals = seen.size;
		t.rate = t.won + t.lost ? Math.round((t.won / (t.won + t.lost)) * 100) : null;
		return t;
	}

	rnCount(rows) {
		return new Set(rows.map((r) => r.rn)).size;
	}

	// ---------- Filter sets (KPI tiles + alerts) ----------

	// Loaded rows narrowed by the search box: KPI tiles, alerts, table and export all use these
	searchRows() {
		const rows = (this.data && this.data.rows) || [];
		const q = (this.state.q || "").toLowerCase();
		if (!q) return rows;
		return rows.filter((r) => [r.rn, r.customer, r.product_name, r.item_code, r.item_name, r.brand, r.item_group, r.status, r.sales_user, r.sales_team, r.invoice_no]
			.some((v) => v && String(v).toLowerCase().includes(q)));
	}

	filterRows(key) {
		const rows = this.searchRows();
		switch (key) {
			case "won": case "lost": case "open": return rows.filter((r) => r.outcome === key);
			case "closed": return rows.filter((r) => r.outcome === "won" || r.outcome === "lost");
			case "overdue": return rows.filter((r) => r.outcome === "open" && r.days !== null && r.days < 0);
			case "soon": return rows.filter((r) => r.outcome === "open" && r.days !== null && r.days >= 0 && r.days <= RRP_SOON_DAYS);
			case "noval": return rows.filter((r) => !r.has_value);
			default: return rows;
		}
	}

	renderContext() {
		const p = this.state.period;
		const label = p === "Custom" ? __("Custom range") : __(p);
		const range = p === "All time" ? __("all dates") : `${rrpDate(this.data.from_date)} – ${rrpDate(this.data.to_date)}`;
		this.$root.find('[data-el="ctx"] span').text(`${__("End date")} · ${label} · ${range}`);
	}

	renderKpis() {
		const rows = this.searchRows();
		const t = this.sum(rows);
		const custs = new Set(rows.map((r) => r.customer).filter(Boolean)).size;
		const users = new Set(rows.map((r) => r.sales_user).filter(Boolean)).size;
		const K = [
			{ id: "k-value", f: "", g: "cu", v: rrpShort(t.value), l: "Renewal Value", s: `${rrpPl(t.renewals, "renewal")} · ${rrpPl(custs, "customer")}`, bg: "#eef2ff", c: "#1d2b86" },
			{ id: "k-due", f: "", g: "rn", v: String(t.renewals), l: "Renewals Due", s: `${rrpPl(users, "sales user")} · ${rrpPl(t.items, "item")}`, bg: "#f0f9ff", c: "#0369a1" },
			{ id: "k-won", f: "won", g: "rn", v: String(t.won), l: "Renewed", s: `${rrpShort(t.wonV)}${t.rate !== null ? ` · ${t.rate}% renewal rate` : ""}`, bg: "#ecfdf5", c: "#065f46" },
			{ id: "k-lost", f: "lost", g: "su", v: String(t.lost), l: "Lost", s: t.lost ? `${rrpShort(t.lostV)} lost` : "None lost", bg: "#fff1f2", c: "#be123c" },
			{ id: "k-open", f: "open", g: "su", v: String(t.open), l: "Still Open", s: t.open ? `${rrpShort(t.openV)} to renew or close` : "Nothing open", bg: "#fff4e6", c: "#c2410c" },
		];
		this.$root.find('[data-el="kpis"]').html(K.map((k) => {
			const empty = k.f && !this.filterRows(k.f).length;
			const cls = [this.state.tile === k.id ? "is-active" : "", empty ? "is-empty" : ""].join(" ");
			const groupLabel = RRP_GROUPS.find((x) => x.v === k.g).l;
			return `<div class="rrp-kpi ${cls}" data-tile="${k.id}" data-filter="${k.f}" data-group="${k.g}" style="background:${k.bg}" role="button" tabindex="0" title="Show in table, grouped by ${groupLabel}">
				<div class="v" style="color:${k.c}">${rrpEsc(k.v)}</div>
				<div class="l">${rrpEsc(k.l)}</div>
				<div class="s">${rrpEsc(k.s)}</div>
			</div>`;
		}).join(""));
	}

	// ---------- Needs attention ----------

	renderAlerts() {
		const over = this.filterRows("overdue"), soon = this.filterRows("soon"), noval = this.filterRows("noval");
		const firstNames = (rows, key) => Array.from(new Set(rows.map((r) => rrpFirstWord(r[key])).filter(Boolean))).slice(0, 3).join(", ");
		const nOver = this.rnCount(over), nSoon = this.rnCount(soon), nNoval = this.rnCount(noval);
		const A = [
			{
				k: "overdue", g: "su", icon: "ti-alarm", bg: "#fef2f2", c: "#dc2626", x: "Past end date, still open",
				y: nOver ? `${rrpPl(nOver, "renewal")} · ${firstNames(over, "sales_user")}` : "Nothing overdue in this period",
				z: nOver ? `${rrpShort(this.sum(over).value)} to renew or mark lost` : "All clear",
			},
			{
				k: "soon", g: "rn", icon: "ti-clock", bg: "#fff7ed", c: "#c2410c", x: `Due in ${RRP_SOON_DAYS} days`,
				y: nSoon ? `${rrpPl(nSoon, "renewal")} · ${firstNames(soon, "customer")}` : `Nothing due in the next ${RRP_SOON_DAYS} days`,
				z: nSoon ? `${rrpShort(this.sum(soon).value)} to follow up` : "All clear",
			},
			{
				k: "noval", g: "rn", icon: "ti-receipt-off", bg: "#eef2ff", c: "#4338ca", x: "No Total Amount",
				y: nNoval ? `${nNoval === 1 ? "1 renewal has" : nNoval + " renewals have"} no amount` : "Every renewal has an amount",
				z: nNoval ? "Value missing from the totals" : "All good",
			},
		];
		const total = A.filter((a) => this.filterRows(a.k).length).length;
		this.$root.find('[data-el="attn"]').html(`
			<div class="rrp-attn-h"><i class="ti ti-bulb"></i>Needs attention<small>${total} alert${total === 1 ? "" : "s"} · click to filter table</small></div>
			<div class="rrp-attn-grid">
				${A.map((a) => {
			const empty = !this.filterRows(a.k).length;
			return `<div class="rrp-alert ${this.state.tile === "a-" + a.k ? "is-active" : ""} ${empty ? "is-empty" : ""}" data-tile="a-${a.k}" data-filter="${a.k}" data-group="${a.g}" style="background:${a.bg}" role="button" tabindex="0">
						<div class="rrp-alert-ic" style="color:${a.c}"><i class="ti ${a.icon}"></i></div>
						<div><div class="x">${rrpEsc(a.x)}</div><div class="y">${rrpEsc(a.y)}</div><div class="z" style="color:${a.c}">${rrpEsc(a.z)}</div></div>
					</div>`;
		}).join("")}
			</div>`);

		this.renderChips();
	}

	// One chip per active filter (click to remove), plus "Clear all" when more than one is set
	renderChips() {
		const s = this.state;
		const g = RRP_GROUPS.find((x) => x.v === s.group).l;
		const chips = [];
		if (s.tile) chips.push(`<span class="rrp-chip" data-act="clear-filter">Showing: ${rrpEsc(s.filter ? RRP_FILTER_LABELS[s.filter] : "All renewals")} · by ${rrpEsc(g)}<i class="ti ti-x"></i></span>`);
		[["sales_user", "Sales Person", s.sales_user], ["customer", "Customer", s.customer], ["status", "Status", s.status], ["q", "Search", s.q && `"${s.q}"`]].forEach(([k, l, v]) => {
			if (v) chips.push(`<span class="rrp-chip" data-clear="${k}">${l}: ${rrpEsc(v)}<i class="ti ti-x"></i></span>`);
		});
		if (chips.length > 1) chips.push('<span class="rrp-chip rrp-chip-clear" data-clear="all">Clear all<i class="ti ti-filter-off"></i></span>');
		this.$root.find('[data-el="chips"]').html(chips.join(""));
	}

	// ---------- Table ----------

	groupKey(r) {
		switch (this.state.group) {
			case "cu": return r.customer || "No Customer";
			case "su": return r.sales_user || "No Sales Person";
			case "tm": return r.sales_team || "No Sales Team";
			case "br": return r.brand || "No Brand";
			case "ig": return r.item_group || "No Item Group";
			case "ss": return r.status || "No Status";
			default: return r.rn;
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
				if (x === null) return 1; // blanks always last
				if (y === null) return -1;
				return (x < y ? -1 : 1) * m;
			});
		} else if (this.state.group !== "rn") {
			groups.sort((a, b) => b.t.renewals - a.t.renewals || b.t.value - a.t.value);
		}
		return groups;
	}

	sortValue(g, key) {
		switch (key) {
			case "name": return String(this.state.group === "rn" ? g.rows[0].customer || g.key : g.key).toLowerCase();
			case "renewals": return g.t.renewals;
			case "items": return g.t.items;
			case "qty": return g.t.qty;
			case "value": return g.t.value;
			case "rate": return g.t.rate;
			case "end": { const r = this.soonestOpen(g.rows) || g.rows[0]; return r && r.end_date ? r.end_date : null; }
			default: return null;
		}
	}

	// The open row due first (null when nothing in the group is open)
	soonestOpen(rows) {
		return rows.filter((r) => r.outcome === "open" && r.end_date).sort((a, b) => (a.end_date < b.end_date ? -1 : 1))[0] || null;
	}

	// End Date with how far away it is; open renewals past it or close to it in red
	endCell(r, date) {
		const d = date || r.end_date;
		if (!d) return '<td data-label="End Date"><span style="color:#c2410c;font-weight:600">—</span><div class="rrp-mt" style="color:#c2410c">not set</div></td>';
		const days = frappe.datetime.get_day_diff(d, this.data.today);
		if (r.outcome !== "open") return `<td data-label="End Date">${rrpDate(d)}<div class="rrp-mt">${rrpEsc(RRP_OUTCOME[r.outcome])}</div></td>`;
		let rel, style = "";
		if (days < 0) { rel = `overdue ${rrpPl(-days, "day")}`; style = ' style="color:#dc2626"'; }
		else {
			rel = days === 0 ? "today" : `in ${rrpPl(days, "day")}`;
			if (days <= RRP_SOON_DAYS) style = ' style="color:#dc2626"';
		}
		return `<td data-label="End Date"${style}>${rrpDate(d)}<div class="rrp-mt"${style}>${rel}</div></td>`;
	}

	// End Date for a group row: the open renewal due first, with how many are overdue
	groupEndCell(rows) {
		const r = this.soonestOpen(rows);
		if (!r) return `<td data-label="End Date"><span class="rrp-mt">${__("nothing open")}</span></td>`;
		const html = this.endCell(r);
		const over = this.rnCount(rows.filter((x) => x.outcome === "open" && x.days !== null && x.days < 0));
		return over ? html.replace(/<\/td>$/, `<div class="rrp-mt" style="color:#dc2626">${rrpPl(over, "renewal")} overdue</div></td>`) : html;
	}

	outcomeCell(t, single) {
		if (single) {
			const o = single.outcome;
			const c = { won: "#065f46", lost: "#be123c", open: "#1d4ed8", other: "#6b7190" }[o];
			return `<td data-label="Outcome"><b style="color:${c}">${o === "won" ? "✓ " : o === "lost" ? "✕ " : ""}${rrpEsc(RRP_OUTCOME[o])}</b></td>`;
		}
		const rate = t.rate === null ? '<span class="rrp-mt">—</span>' : `<b class="rrp-rate ${t.rate >= 70 ? "good" : t.rate < 40 ? "bad" : ""}">${t.rate}%</b>`;
		return `<td data-label="Renewed / Lost"><span style="color:#065f46;font-weight:600">${t.won}</span> / <span style="color:#be123c;font-weight:600">${t.lost}</span><div class="rrp-mt">${rate}${t.open ? ` · ${t.open} open` : ""}</div></td>`;
	}

	usersCell(rows) {
		const users = Array.from(new Set(rows.map((r) => r.sales_user).filter(Boolean)));
		if (!users.length) return '<td class="tl" data-label="Sales Person"><span class="rrp-mt">—</span></td>';
		return `<td class="tl" data-label="Sales Person">${users.length === 1 ? rrpEsc(users[0]) : rrpEsc(users[0]) + `<div class="rrp-mt">+${users.length - 1} more</div>`}</td>`;
	}

	// One item line under a group. Every column is filled:
	//   by Renewal      → Brand / Item Group, then Qty × Rate
	//   other groupings → Status, then Qty × Rate
	itemRow(k, r, sub, isRn) {
		if (!r.row_name) {
			return `<tr class="rrp-item" data-p="${k}" style="display:none"><td class="tl" colspan="8"><span class="rrp-mt">${__("No item lines")} · ${sub}</span></td></tr>`;
		}
		const qty = `<td data-label="Qty × Rate">${rrpEsc(r.qty || 0)} × ${rrpMoney(r.rate)}</td>`;
		const col2 = isRn
			? `<td class="tl" data-label="Brand">${rrpEsc(r.brand || "—")}<div class="rrp-mt">${rrpEsc(r.item_group || "")}</div></td>`
			: `<td data-label="Status">${rrpChip(r.status, r.outcome)}</td>`;
		return `<tr class="rrp-item" data-p="${k}" style="display:none">
			<td class="tl"><div style="font-weight:600;color:#161a33">${rrpEsc(r.item_name || r.item_code)}</div><div class="rrp-mt">${sub}</div></td>
			${col2}${qty}
			<td class="tl" data-label="Sales Person">${rrpEsc(r.sales_user || "—")}</td>
			<td data-label="Qty">${rrpEsc(r.qty || 0)}</td>
			<td data-label="Value">${r.value ? rrpMoney(r.value) : '<span class="rrp-mt">—</span>'}</td>
			${this.outcomeCell(null, r)}
			${this.endCell(r, r.item_end)}
		</tr>`;
	}

	renderTable() {
		const s = this.state;
		const groups = this.buildGroups();
		const pages = Math.max(1, Math.ceil(groups.length / RRP_PAGE_SIZE));
		if (s.page > pages) s.page = pages;
		this.syncUrl();
		this.$root.find("[data-act=clear-all]").prop("disabled", this.isDefault());
		const pageGroups = groups.slice((s.page - 1) * RRP_PAGE_SIZE, s.page * RRP_PAGE_SIZE);
		const allRows = this.filterRows(s.filter);
		const $t = this.$root.find('[data-el="table"]');

		if (!groups.length) {
			$t.html(s.q
				? `<div class="rrp-empty">Nothing matches "${rrpEsc(s.q)}". <button type="button" class="rrp-link" data-clear="q">Clear search</button></div>`
				: s.filter
					? `<div class="rrp-empty">No renewals are "${rrpEsc(RRP_FILTER_LABELS[s.filter])}" in this period. <button type="button" class="rrp-link" data-act="clear-filter">Show all</button></div>`
					: '<div class="rrp-empty">No renewals are due in this period for these filters.</div>');
			this.$root.find('[data-el="count"]').text("0 renewals");
			this.$root.find('[data-el="pager"]').empty();
			return;
		}

		const isRn = s.group === "rn";
		const label = RRP_GROUPS.find((g) => g.v === s.group).l;
		// Sortable header cell: arrow shows the active sort column and direction
		const th = (key, text, cls = "") => {
			const on = s.sort === key;
			const arrow = on ? (s.dir === "asc" ? "ti-arrow-up" : "ti-arrow-down") : "ti-arrows-sort";
			return `<th class="rrp-sortable ${cls} ${on ? "is-sorted" : ""}" data-sort="${key}" title="Sort by ${rrpEsc(text)}">${rrpEsc(text)}<i class="ti ${arrow}"></i></th>`;
		};
		let h = '<table class="rrp-table"><thead><tr>';
		h += isRn
			? `${th("name", "Renewal", "tl")}<th class="tl">Product / Brand</th><th class="tl">Status / Qty × Rate</th>`
			: `${th("name", label, "tl")}${th("renewals", "Renewals / Status")}${th("items", "Items / Qty × Rate")}`;
		h += '<th class="tl">Sales Person</th>' + th("qty", "Qty") + th("value", "Value") + th("rate", isRn ? "Outcome" : "Renewed / Lost") + th("end", "End Date");
		h += "</tr></thead><tbody>";

		pageGroups.forEach((g, i) => {
			const k = String(i);
			const first = g.rows[0];
			if (isRn) {
				const c = rrpAvColor(first.customer);
				h += `<tr class="rrp-row" data-k="${k}">
					<td class="tl"><div class="rrp-name"><i class="ti ti-chevron-right chev"></i><span class="rrp-av" style="background:${c[0]};color:${c[1]}">${rrpEsc(rrpInitials(first.customer))}</span>
						<div style="min-width:0"><b class="ttl" style="display:block">${rrpEsc(first.customer || first.rn)}</b><div class="rrp-mt">${rrpRnLink(first.rn)} · ${rrpPl(g.t.items, "item")}${first.start_date ? ` · from ${rrpDate(first.start_date)}` : ""}</div></div></div></td>
					<td class="tl" data-label="Product">${first.product_name ? `<span class="rrp-prod">${rrpEsc(first.product_name)}</span>` : '<span class="rrp-mt">—</span>'}<div class="rrp-mt">${rrpEsc(Array.from(new Set(g.rows.map((r) => r.brand))).join(", "))}${first.invoice_no ? ` · ${rrpEsc(first.invoice_no)}` : ""}</div></td>
					<td class="tl" data-label="Status">${rrpChip(first.status, first.outcome)}</td>
					${this.usersCell(g.rows)}
					<td data-label="Qty">${g.t.qty}</td>
					<td data-label="Value"><b>${first.has_value || g.t.value ? rrpMoney(g.t.value) : '<span class="rrp-mt" style="color:#4338ca">not set</span>'}</b></td>
					${this.outcomeCell(g.t, first)}
					${this.endCell(first)}
				</tr>`;
				g.rows.forEach((r) => {
					h += this.itemRow(k, r, rrpEsc(r.item_code || ""), true);
				});
			} else {
				let badge;
				if (s.group === "ss") badge = rrpChip(g.key, first.outcome);
				else {
					const c = s.group === "cu" ? rrpAvColor(g.key)
						: s.group === "su" || s.group === "tm" ? ["#eef2ff", "#1d2b86"]
							: s.group === "br" ? ["#f5f0ff", "#6d28d9"] : ["#ecfdf5", "#065f46"];
					const sub = s.group === "cu"
						? `<div class="rrp-mt">${rrpPl(new Set(g.rows.map((r) => r.brand)).size, "brand")}</div>`
						: s.group === "su" || s.group === "tm"
							? `<div class="rrp-mt">${rrpPl(new Set(g.rows.map((r) => r.customer)).size, "customer")}</div>`
							: "";
					badge = `<span class="rrp-av" style="background:${c[0]};color:${c[1]}">${rrpEsc(rrpInitials(g.key))}</span><div style="min-width:0"><b class="ttl" style="display:block">${rrpEsc(g.key)}</b>${sub}</div>`;
				}
				h += `<tr class="rrp-row" data-k="${k}">
					<td class="tl"><div class="rrp-name"><i class="ti ti-chevron-right chev"></i>${badge}</div></td>
					<td data-label="Renewals">${g.t.renewals}</td><td data-label="Items">${g.t.items}</td>
					${this.usersCell(g.rows)}
					<td data-label="Qty">${g.t.qty}</td>
					<td data-label="Value"><b>${rrpMoney(g.t.value)}</b></td>
					${this.outcomeCell(g.t)}
					${this.groupEndCell(g.rows)}
				</tr>`;
				g.rows.forEach((r) => {
					h += this.itemRow(k, r, [rrpRnLink(r.rn), rrpEsc(r.customer || "")].filter(Boolean).join(" · "), false);
				});
			}
		});

		const tot = this.sum(allRows);
		h += `<tr class="rrp-total"><td class="tl">Total</td><td data-label="Renewals">${rrpPl(tot.renewals, "renewal")}</td><td data-label="Items">${rrpPl(tot.items, "item")}</td><td></td>
			<td data-label="Qty">${tot.qty}</td><td data-label="Value"><b>${rrpMoney(tot.value)}</b></td>${this.outcomeCell(tot)}<td></td></tr>`;
		h += "</tbody></table>";
		$t.html(h);

		const unit = isRn ? rrpPl(groups.length, "renewal") : rrpPl(groups.length, label.toLowerCase() + " group");
		this.$root.find('[data-el="count"]').text(`${unit} · ${rrpPl(tot.items, "item")}`);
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
		const $t = this.$root.find(".rrp-table");
		$t.find("tr.rrp-row").each((_, el) => {
			const k = String($(el).data("k"));
			const open = this.open.has(k);
			$t.find(`tr.rrp-item[data-p="${k}"]`).toggle(open);
			$(el).find(".chev").attr("class", `ti ti-chevron-${open ? "down" : "right"} chev`);
		});
		const keys = $t.find("tr.rrp-row").map((_, el) => String($(el).data("k"))).get();
		const allOpen = keys.length && keys.every((k) => this.open.has(k));
		this.$root.find("[data-act=expand-all]").text(allOpen ? "Collapse all" : "Expand all");
	}

	toggleAll() {
		const keys = this.$root.find("tr.rrp-row").map((_, el) => String($(el).data("k"))).get();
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
		const head = ["Renewal", "Customer", "Status", "Outcome", "Sales Person", "Sales Team", "Start Date", "End Date", "Product", "Invoice No", "Item Code", "Item Name", "Brand", "Item Group", "Qty", "Rate", "Item Amount", "Value (share of Total Amount)"];
		const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
		const lines = [head.map(q).join(",")].concat(rows.map((r) => [
			r.rn, r.customer, r.status, RRP_OUTCOME[r.outcome], r.sales_user, r.sales_team, r.start_date, r.end_date, r.product_name, r.invoice_no,
			r.item_code, r.item_name, r.row_name ? r.brand : "", r.row_name ? r.item_group : "", r.qty, (r.rate || 0).toFixed(2), (r.amount || 0).toFixed(2), (r.value || 0).toFixed(2),
		].map(q).join(",")));
		const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
		const a = document.createElement("a");
		a.href = URL.createObjectURL(blob);
		a.download = `renewals_${this.data.from_date}_${this.data.to_date}.csv`;
		document.body.appendChild(a);
		a.click();
		setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
	}
}
