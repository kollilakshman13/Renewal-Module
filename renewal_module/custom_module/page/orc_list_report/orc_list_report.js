const ORR_ROUTE = "orc-list-report";
const ORR_METHOD = "renewal_module.custom_module.page.orc_list_report.orc_list_report.get_orc_report_data";

frappe.pages[ORR_ROUTE].on_page_load = function (wrapper) {
	$("body").attr("data-route", ORR_ROUTE);
	frappe.orc_list_report = new OrcListReport(wrapper);
};

frappe.pages[ORR_ROUTE].on_page_show = function (wrapper) {
	$("body").attr("data-route", ORR_ROUTE);
	orrEnsureAssets();
	if (!frappe.orc_list_report || frappe.orc_list_report.wrapper !== wrapper) {
		frappe.orc_list_report = new OrcListReport(wrapper);
	}
	const page = frappe.orc_list_report;
	const start = () => loadSupportLayout(wrapper, () => page.render());
	if (typeof loadSupportLayout === "function" && window._orrSupportThemeLoaded) return start();
	frappe.require(
		["/assets/renewal_module/css/issue_themes/support_theme2.css", "/assets/renewal_module/js/issue_themes/support_layout2.js"],
		() => {
			window._orrSupportThemeLoaded = true;
			setTimeout(start, 10);
		}
	);
};

// Same fonts / icon set as the other v3 pages (shared data-* markers, so they load once)
function orrEnsureAssets() {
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

// Same periods as the other report pages (quarter and year follow the April–March FY).
// ORC List has no posting date, so the period is on the date the ORC was created.
const ORR_PERIOD_GROUPS = [
	["THIS", ["This week", "This month", "This quarter", "This year"]],
	["LAST", ["Last week", "Last month", "Last quarter", "Last year"]],
	["NEXT", ["Next week", "Next month", "Next quarter", "Next year"]],
	["", ["All time", "Custom"]],
];
const ORR_DEFAULT_PERIOD = "This month";
const ORR_FLOW = ["Open", "Approved", "Waiting For Payment", "Payout", "Closed"];
const ORR_STATUSES = ORR_FLOW.concat(["Duplicate"]);
const ORR_TO_PAY = ["Approved", "Waiting For Payment", "Payout"];
const ORR_GROUPS = [
	{ v: "orc", l: "ORC", icon: "ti-receipt" },
	{ v: "pt", l: "Sales Partner", icon: "ti-user-star" },
	{ v: "cu", l: "Customer", icon: "ti-building" },
	{ v: "op", l: "Opportunity", icon: "ti-briefcase" },
	{ v: "sp", l: "Sales Person", icon: "ti-user" },
	{ v: "st", l: "Status", icon: "ti-flag" },
	{ v: "br", l: "Brand", icon: "ti-award" },
	{ v: "ig", l: "Item Group", icon: "ti-category" },
	{ v: "ct", l: "Commission Type", icon: "ti-percentage" },
];
const ORR_CHIP = {
	"Open": ["#eff6ff", "#1d4ed8"],
	"Approved": ["#f5f0ff", "#6d28d9"],
	"Waiting For Payment": ["#fff4e6", "#c2410c"],
	"Payout": ["#f0f9ff", "#0369a1"],
	"Closed": ["#ecfdf5", "#065f46"],
	"Duplicate": ["#f1f3f9", "#4b5270"],
};
const ORR_OLD_DAYS = 30; // Open ORCs older than this are flagged
const ORR_HIGH_PCT = 25; // ORC above this % of the deal value is flagged (median ORC is ~10%, so this catches the top ~12%)
const ORR_PAGE_SIZE = 20;
const ORR_FILTER_LABELS = {
	open: "Pending approval",
	pay: "To be paid",
	paid: "Paid (Closed)",
	old: `Approval pending ${ORR_OLD_DAYS}+ days`,
	inv: "Waiting for customer payment",
	high: `ORC above ${ORR_HIGH_PCT}% of deal`,
	dup: "Duplicates only",
};
ORR_FLOW.forEach((x) => (ORR_FILTER_LABELS["s:" + x] = "Status: " + x));

const orrEsc = (s) => frappe.utils.escape_html(String(s ?? ""));
const orrMoney = (v) => "₹" + Math.round(v || 0).toLocaleString("en-IN");
const orrShort = (v) => {
	const a = Math.abs(v || 0), sign = v < 0 ? "-" : "";
	if (a >= 1e7) return sign + "₹" + (a / 1e7).toFixed(2) + " Cr";
	if (a >= 1e5) return sign + "₹" + (a / 1e5).toFixed(2) + "L";
	return sign + "₹" + Math.round(a).toLocaleString("en-IN");
};
const orrPl = (n, w, many) => `${n} ${n === 1 ? w : many || w + "s"}`;
const orrInitials = (s) => String(s || "?").replace(/[^A-Za-z0-9 ]/g, " ").trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";
const orrFirstWord = (s) => String(s || "").split(/[\s(-]/)[0];
const orrChip = (s) => {
	if (!s) return "";
	const c = ORR_CHIP[s] || ["#f1f3f9", "#4b5270"];
	return `<span class="orr-stg" style="background:${c[0]};color:${c[1]}">${orrEsc(s)}</span>`;
};
// ORC ID → its detail view on the ORC List v3 page
const orrOrcLink = (id) => id
	? `<a class="orr-opp-link" href="/app/orc-list-v3/${encodeURIComponent(id)}" data-orc="${orrEsc(id)}" title="Open in ORC List">${orrEsc(id)}</a>`
	: "";
// Opportunity ID → its detail view on the Opp List v3 page
const orrOppLink = (id) => id
	? `<a class="orr-opp-link" href="/app/opp-list-v3/${encodeURIComponent(id)}" data-opp="${orrEsc(id)}" title="Open in Opp List v3">${orrEsc(id)}</a>`
	: "";
const orrDate = (d) => (d ? frappe.datetime.str_to_user(d) : "—");
// A fixed colour per sales partner, so the same partner always gets the same avatar
const ORR_AV = [["#2f4de0", "#fff"], ["#6d28d9", "#fff"], ["#0f766e", "#fff"], ["#b45309", "#fff"], ["#be185d", "#fff"], ["#0369a1", "#fff"]];
const orrAvColor = (s) => {
	let h = 0;
	for (const ch of String(s || "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
	return ORR_AV[h % ORR_AV.length];
};

class OrcListReport {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.state = { period: ORR_DEFAULT_PERIOD, from: null, to: null, partner: "", customer: "", sales_person: "", status: "", q: "", sort: "", dir: "desc", group: "orc", filter: "", tile: "", page: 1 };
		this.data = null;
		this.open = new Set();
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) {
				setTimeout(waitForContent, 50);
				return;
			}
			$content.empty().append(frappe.render_template("orc_list_report", {}));
			this.$content = $content;
			this.$root = $content.find(".orr");
			this.readUrl(); // a refreshed or shared link brings its filters back
			this.applyPreset(); // a click on the ORC Dashboard wins over the URL
			this.activateSidebarWhenReady();
			this.bind();
			this.makeDates();
			this.renderFilters();
			this.load();
		};
		waitForContent();
	}

	// Filters handed over by another page (the ORC Dashboard sets frappe.orc_list_report_preset
	// before routing here). Used once: it replaces this page's filters, then is cleared.
	applyPreset() {
		const p = frappe.orc_list_report_preset;
		if (!p) return;
		frappe.orc_list_report_preset = null;
		const allowed = ["period", "from", "to", "partner", "customer", "sales_person", "status", "q", "filter", "tile", "group"];
		const picked = {};
		allowed.forEach((k) => { if (p[k] !== undefined && p[k] !== null) picked[k] = p[k]; });
		Object.assign(this.state, { partner: "", customer: "", sales_person: "", status: "", q: "", filter: "", tile: "", group: "orc", page: 1 }, picked);
		if (!ORR_GROUPS.some((g) => g.v === this.state.group)) this.state.group = "orc";
		this.open.clear();
		this.$root.find('[data-el="q"]').val(this.state.q || "");
		this.scrollOnLoad = !!(picked.filter || picked.tile || picked.q || picked.sales_person);
	}

	// ---------- Filters in the URL ----------
	// /app/orc-list-report?period=Custom&from=2026-11-01&to=2026-11-30&status=Approved&group=pt …
	// Only what differs from the defaults is written, so the plain page keeps a plain URL.

	readUrl() {
		const q = new URLSearchParams(window.location.search);
		if (!Array.from(q.keys()).length) return; // no query: keep the filters this page already has
		const get = (k) => String(q.get(k) || "").trim();
		const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v));
		const periods = ORR_PERIOD_GROUPS.reduce((a, g) => a.concat(g[1]), []);
		const s = {
			period: ORR_DEFAULT_PERIOD, from: null, to: null, partner: "", customer: "", sales_person: "", status: "", q: "",
			sort: "", dir: "desc", group: "orc", filter: "", tile: "", page: 1,
		};
		const period = get("period");
		if (period === "Custom") {
			const from = get("from"), to = get("to");
			if (isDate(from) && isDate(to) && from <= to) Object.assign(s, { period, from, to });
		} else if (periods.includes(period)) {
			s.period = period;
		}
		s.partner = get("partner");
		s.customer = get("customer");
		s.sales_person = get("sales_person");
		if (ORR_STATUSES.includes(get("status"))) s.status = get("status");
		s.q = get("q").slice(0, 100);
		if (ORR_GROUPS.some((g) => g.v === get("group"))) s.group = get("group");
		if (Object.prototype.hasOwnProperty.call(ORR_FILTER_LABELS, get("filter"))) s.filter = get("filter");
		if (s.filter && /^[\w :-]{1,40}$/.test(get("tile"))) s.tile = get("tile");
		if (/^[a-z]{1,12}$/.test(get("sort"))) {
			s.sort = get("sort");
			s.dir = get("dir") === "asc" ? "asc" : "desc";
		}
		s.page = Math.max(1, parseInt(get("page"), 10) || 1);
		Object.assign(this.state, s);
		this.open.clear();
		this.$root.find('[data-el="q"]').val(s.q);
	}

	// Nothing differs from how the page opens: Clear filters has nothing to do
	isDefault() {
		const s = this.state;
		return s.period === ORR_DEFAULT_PERIOD && !s.partner && !s.customer && !s.sales_person && !s.status && !s.q
			&& !s.filter && !s.tile && s.group === "orc" && !s.sort;
	}

	// Back to how the page opens: default period, no filters, no search, grouped by ORC, default sort
	clearAll() {
		Object.assign(this.state, {
			period: ORR_DEFAULT_PERIOD, partner: "", customer: "", sales_person: "", status: "", q: "",
			filter: "", tile: "", group: "orc", sort: "", dir: "desc", page: 1,
		});
		this.open.clear();
		this.$root.find('[data-el="q"]').val("");
		this.$root.find(".orr-dd").removeClass("is-open");
		this.renderFilters();
		this.load();
	}

	// Called whenever the table is redrawn, which every filter, sort and page change ends in.
	// replaceState: changing a filter doesn't add a Back step.
	syncUrl() {
		const path = `/app/${ORR_ROUTE}`;
		if (window.location.pathname !== path) return; // a late reply after leaving the page
		const s = this.state;
		const q = new URLSearchParams();
		if (s.period !== ORR_DEFAULT_PERIOD) q.set("period", s.period);
		if (s.period === "Custom" && s.from && s.to) {
			q.set("from", s.from);
			q.set("to", s.to);
		}
		["partner", "customer", "sales_person", "status", "q"].forEach((k) => s[k] && q.set(k, s[k]));
		if (s.group !== "orc") q.set("group", s.group);
		if (s.filter) q.set("filter", s.filter);
		if (s.filter && s.tile) q.set("tile", s.tile);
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

	// Highlight this page's sidebar link and open every menu above it
	setActiveSidebar() {
		const $links = $(`.side-nav-link[data-page="${ORR_ROUTE}"]`);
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
		$r.on("click", ".orr-fbtn", (e) => {
			e.stopPropagation();
			const $dd = $(e.currentTarget).closest(".orr-dd");
			const wasOpen = $dd.hasClass("is-open");
			$r.find(".orr-dd").removeClass("is-open");
			if (!wasOpen) {
				$dd.addClass("is-open");
				$dd.find(".orr-search").val("").trigger("input").trigger("focus");
			}
		});
		$r.on("click", ".orr-menu", (e) => e.stopPropagation());
		$r.on("input", ".orr-search", (e) => {
			const q = String(e.currentTarget.value || "").toLowerCase();
			$(e.currentTarget).closest(".orr-menu").find("button[data-v]").each(function () {
				$(this).toggle(!q || $(this).text().toLowerCase().includes(q));
			});
		});
		$r.on("click", ".orr-menu button[data-v]", (e) => {
			const $b = $(e.currentTarget);
			const key = $b.closest(".orr-dd").data("dd");
			$r.find(".orr-dd").removeClass("is-open");
			this.pick(key, String($b.data("v") ?? ""));
		});
		// KPI tiles, status-flow steps and alert cards: each one filters the table and groups it
		// the way that explains that number, then scrolls to the table. Clicking it again resets.
		const openTile = ($a) => {
			const tile = String($a.data("tile") || "");
			if (this.state.tile === tile) return this.setFilter("", "orc", "");
			this.setFilter(String($a.data("filter") || ""), String($a.data("group") || "orc"), tile);
			this.scrollToTable();
		};
		const tiles = ".orr-kpi, .orr-alert, .orr-fl, .orr-dup";
		$r.on("click", tiles, (e) => openTile($(e.currentTarget)));
		$r.on("keydown", tiles, (e) => {
			if (e.key !== "Enter" && e.key !== " ") return;
			e.preventDefault();
			openTile($(e.currentTarget));
		});
		$r.on("click", "[data-act=clear-filter]", () => this.setFilter("", "orc", ""));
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
			const firstDir = key === "name" ? "asc" : "desc";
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
		$r.on("click", "a.orr-opp-link", (e) => {
			e.stopPropagation(); // don't expand / collapse the row
			if (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) return; // let the browser open a new tab
			e.preventDefault();
			const $a = $(e.currentTarget);
			if ($a.data("orc")) frappe.set_route("orc-list-v3", String($a.data("orc")));
			else frappe.set_route("opp-list-v3", String($a.data("opp")));
		});
		$r.on("click", "tr.orr-row", (e) => {
			const key = String($(e.currentTarget).data("k"));
			this.open.has(key) ? this.open.delete(key) : this.open.add(key);
			this.applyOpenState();
		});
		$r.on("click", ".orr-pg button[data-p]", (e) => {
			this.state.page = Number($(e.currentTarget).data("p"));
			this.open.clear();
			this.renderTable();
		});
		$(document).off("click.orr").on("click.orr", () => {
			if (this.$root) this.$root.find(".orr-dd").removeClass("is-open");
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
		this.renderFlow();
		this.renderAlerts();
		this.renderTable();
	}

	// Re-draw everything that depends on the search box (no reload)
	refreshView() {
		this.state.page = 1;
		this.open.clear();
		this.renderKpis();
		this.renderFlow();
		this.renderAlerts();
		this.renderTable();
	}

	scrollToTable() {
		const el = this.$root && this.$root.find(".orr-tbl").get(0);
		if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "start" });
	}

	// ---------- Filters ----------

	renderFilters() {
		const s = this.state;
		this.$root.find('[data-dd="period"]').html(`
			<button type="button" class="orr-fbtn ${s.period !== ORR_DEFAULT_PERIOD ? "is-set" : ""}"><i class="ti ti-calendar"></i><span>${orrEsc(__(s.period))}</span><i class="ti ti-chevron-down"></i></button>
			<div class="orr-menu"><div class="lb">ORC created date</div>
				${ORR_PERIOD_GROUPS.map(([g, list]) => (g ? `<div class="grp">${g}</div>` : '<div class="sep"></div>')
			+ list.map((p) => `<button type="button" data-v="${orrEsc(p)}" class="${p === s.period ? "on" : ""}">${orrEsc(__(p))}<i class="ti ti-check ck"></i></button>`).join("")).join("")}
			</div>`);
		this.$root.find('[data-el="range"]').toggle(s.period === "Custom");

		const d = this.data || {};
		this.dd("partner", "ti-user-star", s.partner || "Sales Partner",
			[{ v: "", l: "All Sales Partners" }].concat((d.sales_partners || []).map((x) => ({ v: x, l: x }))), s.partner, true, !!s.partner);
		this.dd("customer", "ti-building", s.customer || "Customer",
			[{ v: "", l: "All Customers" }].concat((d.customers || []).map((x) => ({ v: x, l: x }))), s.customer, true, !!s.customer);
		this.dd("sales_person", "ti-user", s.sales_person || "Sales Person",
			[{ v: "", l: "All Sales Persons" }].concat((d.sales_persons || []).map((x) => ({ v: x, l: x }))), s.sales_person, true, !!s.sales_person);
		this.dd("status", "ti-flag", s.status || "Status",
			[{ v: "", l: "All Statuses" }].concat(ORR_STATUSES.map((x) => ({ v: x, l: x }))), s.status, false, !!s.status);

		const g = ORR_GROUPS.find((x) => x.v === s.group);
		this.$root.find('[data-dd="group"]').html(`
			<button type="button" class="orr-fbtn"><i class="ti ti-layout-list"></i><small>Group by:</small><span>${orrEsc(g.l)}</span><i class="ti ti-chevron-down"></i></button>
			<div class="orr-menu"><div class="lb">Group rows by</div>
				${ORR_GROUPS.map((x) => `<button type="button" data-v="${x.v}" class="${x.v === s.group ? "on" : ""}"><i class="ti ${x.icon}"></i>${orrEsc(x.l)}<i class="ti ti-check ck"></i></button>`).join("")}
			</div>`);
	}

	dd(key, icon, label, options, current, searchable, isSet) {
		this.$root.find(`[data-dd="${key}"]`).html(`
			<button type="button" class="orr-fbtn ${isSet ? "is-set" : ""}"><i class="ti ${icon}"></i><span>${orrEsc(label)}</span><i class="ti ti-chevron-down"></i></button>
			<div class="orr-menu">
				${searchable ? '<input class="orr-search" type="text" placeholder="Search">' : ""}
				${options.map((o) => `<button type="button" data-v="${orrEsc(o.v)}" class="${o.v === current ? "on" : ""}">${orrEsc(o.l)}<i class="ti ti-check ck"></i></button>`).join("")}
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
		s.page = 1;
		s.filter = "";
		s.tile = "";
		if (key === "period") {
			s.period = value;
			this.renderFilters();
			// Custom keeps the current From / To (pre-filled from the last range) and reloads with them
			if (value !== "Custom" || (s.from && s.to)) this.load();
			return;
		}
		s[key] = value;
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
		this.$root.find('[data-el="table"]').html('<div class="orr-loading"><div class="orr-spinner"></div><span>Loading report…</span></div>');
		frappe.call({
			method: ORR_METHOD,
			args: {
				period: s.period,
				from_date: s.period === "Custom" ? s.from : null,
				to_date: s.period === "Custom" ? s.to : null,
				sales_partner: s.partner || null,
				customer: s.customer || null,
				sales_person: s.sales_person || null,
				status: s.status || null,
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
				this.$root.find('[data-el="table"]').html('<div class="orr-empty">Couldn\'t load the report. Try Refresh.</div>');
			},
		});
	}

	// Per-load lookups: age of each ORC, ORC-level totals (for the ORC % alert)
	prepare() {
		const rows = this.data.rows || [];
		const today = this.data.today;
		this.orcSum = new Map();
		for (const r of rows) {
			r.age = r.orc_date ? frappe.datetime.get_day_diff(today, r.orc_date) : 0;
			if (!this.orcSum.has(r.orc)) this.orcSum.set(r.orc, []);
			this.orcSum.get(r.orc).push(r);
		}
		this.orcSum.forEach((list, k) => this.orcSum.set(k, this.sum(list)));
		// Duplicates are kept out of every total; picking Status = Duplicate shows them as the list
		this.counted = this.state.status === "Duplicate" ? rows : rows.filter((r) => r.status !== "Duplicate");
		this.dups = rows.filter((r) => r.status === "Duplicate");
	}

	renderAll() {
		this.renderContext();
		this.renderKpis();
		this.renderFlow();
		this.renderAlerts();
		this.renderTable();
	}

	sum(rows) {
		return rows.reduce((a, r) => {
			a.deal += r.deal || 0;
			a.orc += r.commission || 0;
			a.tds += r.tds || 0;
			a.net += r.net || 0;
			a.items += 1;
			return a;
		}, { deal: 0, orc: 0, tds: 0, net: 0, items: 0 });
	}

	orcCount(rows) {
		return new Set(rows.map((r) => r.orc)).size;
	}

	pctOf(t) {
		return t.deal ? (t.orc / t.deal) * 100 : 0;
	}

	// ---------- Filter sets (KPI tiles, status flow, alerts) ----------

	// Does a row match the search box?
	matchQ(r) {
		const q = (this.state.q || "").toLowerCase();
		if (!q) return true;
		return [r.orc, r.sales_partner, r.sales_person, r.customer, r.customer_label, r.opportunity, r.cof, r.invoice, r.item_code, r.item_name, r.brand, r.item_group, r.commission_type, r.status]
			.some((v) => v && String(v).toLowerCase().includes(q));
	}

	// Rows for a KPI tile / flow step / alert, narrowed by the search box.
	// KPIs, the status flow, alerts, the table and Export all use these.
	filterRows(key) {
		if (key === "dup") return (this.dups || []).filter((r) => this.matchQ(r));
		const rows = (this.counted || []).filter((r) => this.matchQ(r));
		if (key && key.startsWith("s:")) return rows.filter((r) => r.status === key.slice(2));
		switch (key) {
			case "open": return rows.filter((r) => r.status === "Open");
			case "pay": return rows.filter((r) => ORR_TO_PAY.includes(r.status));
			case "paid": return rows.filter((r) => r.status === "Closed");
			case "old": return rows.filter((r) => r.status === "Open" && r.age > ORR_OLD_DAYS);
			case "inv": return rows.filter((r) => r.status === "Waiting For Payment");
			case "high": return rows.filter((r) => this.pctOf(this.orcSum.get(r.orc)) > ORR_HIGH_PCT);
			default: return rows;
		}
	}

	renderContext() {
		const p = this.state.period;
		const label = p === "Custom" ? __("Custom range") : __(p);
		const range = p === "All time" ? __("all dates") : `${orrDate(this.data.from_date)} – ${orrDate(this.data.to_date)}`;
		this.$root.find('[data-el="ctx"] span').text(`${label} · ${range} · by ORC created date`);
	}

	renderKpis() {
		const t = this.sum(this.filterRows(""));
		const open = this.filterRows("open"), pay = this.filterRows("pay"), paid = this.filterRows("paid");
		const K = [
			{ id: "k-orc", f: "", g: "pt", v: orrMoney(t.orc), l: "ORC Commission", s: `on ${orrShort(t.deal)} deal value · ${this.pctOf(t).toFixed(1)}%`, bg: "#eef2ff", c: "#1d2b86" },
			{ id: "k-net", f: "", g: "orc", v: orrMoney(t.net), l: "Net Payable", s: `after ${orrMoney(t.tds)} TDS`, bg: "#f0f9ff", c: "#0369a1" },
			{ id: "k-open", f: "open", g: "orc", v: orrMoney(this.sum(open).net), l: "Pending Approval", s: `${orrPl(this.orcCount(open), "ORC")} waiting`, bg: "#f5f0ff", c: "#6d28d9" },
			{ id: "k-pay", f: "pay", g: "orc", v: orrMoney(this.sum(pay).net), l: "To Be Paid", s: `${orrPl(this.orcCount(pay), "ORC")} approved, not paid`, bg: "#fff4e6", c: "#c2410c" },
			{ id: "k-paid", f: "paid", g: "pt", v: orrMoney(this.sum(paid).net), l: "Paid (Closed)", s: `${orrPl(this.orcCount(paid), "ORC")} settled`, bg: "#ecfdf5", c: "#065f46" },
		];
		this.$root.find('[data-el="kpis"]').html(K.map((k) => {
			const empty = k.f && !this.filterRows(k.f).length;
			const cls = [this.state.tile === k.id ? "is-active" : "", empty ? "is-empty" : ""].join(" ");
			const groupLabel = ORR_GROUPS.find((x) => x.v === k.g).l;
			return `<div class="orr-kpi ${cls}" data-tile="${k.id}" data-filter="${k.f}" data-group="${k.g}" style="background:${k.bg}" role="button" tabindex="0" title="Show in table, grouped by ${groupLabel}">
				<div class="v" style="color:${k.c}">${orrEsc(k.v)}</div>
				<div class="l">${orrEsc(k.l)}</div>
				<div class="s">${orrEsc(k.s)}</div>
			</div>`;
		}).join(""));
	}

	// Open → Approved → Waiting For Payment → Payout → Closed, plus Duplicates (not counted)
	renderFlow() {
		const steps = ORR_FLOW.map((x, i) => {
			const rows = this.filterRows("s:" + x);
			const c = ORR_CHIP[x];
			const id = "f-" + x;
			return `<div class="orr-fl ${this.state.tile === id ? "is-active" : ""}" data-tile="${orrEsc(id)}" data-filter="s:${orrEsc(x)}" data-group="orc" style="background:${c[0]};color:${c[1]}" role="button" tabindex="0">
					<span class="a">${orrEsc(x)} · ${this.orcCount(rows)}</span><span class="b">${orrMoney(this.sum(rows).net)}</span>
				</div>${i < ORR_FLOW.length - 1 ? '<span class="orr-fl-arrow" aria-hidden="true">→</span>' : ""}`;
		}).join("");
		const dupN = this.orcCount(this.filterRows("dup"));
		this.$root.find('[data-el="flow"]').html(`
			<span class="orr-flow-h">Status flow</span>${steps}
			<div class="orr-dup ${this.state.tile === "f-dup" ? "is-active" : ""}" data-tile="f-dup" data-filter="dup" data-group="orc" role="button" tabindex="0" style="display:inline-flex;align-items:center">Duplicate · ${dupN} (not counted)</div>`);
	}

	// ---------- Needs attention ----------

	renderAlerts() {
		const old = this.filterRows("old"), inv = this.filterRows("inv"), high = this.filterRows("high");
		const oldN = this.orcCount(old), invN = this.orcCount(inv), highN = this.orcCount(high);
		const invDue = Array.from(new Map(inv.filter((r) => r.invoice).map((r) => [r.orc, r.invoice_outstanding || 0])).values()).reduce((a, b) => a + b, 0);
		const highMax = Math.max(0, ...Array.from(new Set(high.map((r) => r.orc))).map((o) => this.pctOf(this.orcSum.get(o))));
		const A = [
			{
				k: "old", g: "orc", icon: "ti-clock", bg: "#fef2f2", c: "#dc2626", x: `Approval pending ${ORR_OLD_DAYS}+ days`,
				y: oldN === 1 ? `${orrFirstWord(old[0].sales_partner)} · ${old[0].orc} · ${old[0].age} days` : oldN ? `${orrPl(oldN, "ORC")} · oldest ${Math.max(...old.map((r) => r.age))} days` : "None in this period",
				z: oldN ? `${orrMoney(this.sum(old).net)} net payable on hold` : "All clear",
			},
			{
				k: "inv", g: "orc", icon: "ti-receipt", bg: "#fff7ed", c: "#c2410c", x: "Customer invoice unpaid",
				y: invN ? `${orrPl(invN, "ORC")} · ${Array.from(new Set(inv.map((r) => orrFirstWord(r.customer_label)))).slice(0, 3).join(", ")}` : "None waiting for payment",
				z: invN ? (invDue ? `${orrShort(invDue)} due from customers` : `${orrMoney(this.sum(inv).net)} ORC waiting`) : "All clear",
			},
			{
				k: "high", g: "pt", icon: "ti-percentage", bg: "#eef2ff", c: "#4338ca", x: "High ORC rate",
				y: highN ? `${orrPl(highN, "ORC")} · ${Array.from(new Set(high.map((r) => orrFirstWord(r.sales_partner)))).slice(0, 3).join(", ")}` : `None above ${ORR_HIGH_PCT}%`,
				z: highN ? `up to ${highMax.toFixed(1)}% of deal value` : "All good",
			},
		];
		const total = A.filter((a) => this.filterRows(a.k).length).length;
		this.$root.find('[data-el="attn"]').html(`
			<div class="orr-attn-h"><i class="ti ti-bulb"></i>Needs attention<small>${total} alert${total === 1 ? "" : "s"} · click to filter table</small></div>
			<div class="orr-attn-grid">
				${A.map((a) => {
			const empty = !this.filterRows(a.k).length;
			return `<div class="orr-alert ${this.state.tile === "a-" + a.k ? "is-active" : ""} ${empty ? "is-empty" : ""}" data-tile="a-${a.k}" data-filter="${a.k}" data-group="${a.g}" style="background:${a.bg}" role="button" tabindex="0">
						<div class="orr-alert-ic" style="color:${a.c}"><i class="ti ${a.icon}"></i></div>
						<div><div class="x">${orrEsc(a.x)}</div><div class="y">${orrEsc(a.y)}</div><div class="z" style="color:${a.c}">${orrEsc(a.z)}</div></div>
					</div>`;
		}).join("")}
			</div>`);

		this.renderChips();
	}

	// One chip per active filter (click to remove), plus "Clear all" when more than one is set
	renderChips() {
		const s = this.state;
		const g = ORR_GROUPS.find((x) => x.v === s.group).l;
		const chips = [];
		if (s.tile) chips.push(`<span class="orr-chip" data-act="clear-filter">Showing: ${orrEsc(s.filter ? ORR_FILTER_LABELS[s.filter] : "All ORCs")} · by ${orrEsc(g)}<i class="ti ti-x"></i></span>`);
		[["partner", "Sales Partner", s.partner], ["customer", "Customer", s.customer], ["sales_person", "Sales Person", s.sales_person], ["status", "Status", s.status], ["q", "Search", s.q && `"${s.q}"`]].forEach(([k, l, v]) => {
			if (v) chips.push(`<span class="orr-chip" data-clear="${k}">${l}: ${orrEsc(v)}<i class="ti ti-x"></i></span>`);
		});
		if (chips.length > 1) chips.push('<span class="orr-chip orr-chip-clear" data-clear="all">Clear all<i class="ti ti-filter-off"></i></span>');
		this.$root.find('[data-el="chips"]').html(chips.join(""));
	}

	// ---------- Table ----------

	groupKey(r) {
		switch (this.state.group) {
			case "pt": return r.sales_partner || "No Sales Partner";
			case "cu": return r.customer_label || "No Customer";
			case "sp": return r.sales_person || "No Sales Person";
			case "op": return r.opportunity || "No Opportunity";
			case "st": return r.status;
			case "br": return r.brand;
			case "ig": return r.item_group;
			case "ct": return r.commission_type;
			default: return r.orc;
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
				if (x === null) return 1; // blanks (no deal value) always last
				if (y === null) return -1;
				return (x < y ? -1 : 1) * m;
			});
		} else if (this.state.group !== "orc") {
			groups.sort((a, b) => b.t.orc - a.t.orc);
		}
		return groups;
	}

	sortValue(g, key) {
		switch (key) {
			case "name": return String(this.state.group === "orc" ? g.rows[0].sales_partner || g.key : g.key).toLowerCase();
			case "orcs": return this.orcCount(g.rows);
			case "items": return g.rows.filter((r) => r.row_name).length;
			case "deal": return g.t.deal;
			case "orc": return g.t.orc;
			case "tds": return g.t.tds;
			case "net": return g.t.net;
			case "pct": return g.t.deal ? this.pctOf(g.t) : null;
			default: return null;
		}
	}

	numCells(t) {
		// data-label: shown above each value when the table turns into cards on small screens
		const p = this.pctOf(t);
		const hot = p > ORR_HIGH_PCT;
		const pct = t.deal
			? `<span class="orr-pct"><b style="color:${hot ? "#c2410c" : "#161a33"}">${p.toFixed(1)}%</b><span class="bar"><span style="width:${Math.min(100, (p / (ORR_HIGH_PCT * 1.6)) * 100).toFixed(0)}%;background:${hot ? "#ea580c" : "#2f4de0"}"></span></span></span>`
			: '<span class="orr-mt">—</span>';
		return `<td data-label="Deal Value">${t.deal ? orrMoney(t.deal) : '<span class="orr-mt">—</span>'}</td>
			<td data-label="ORC Amount"><b>${orrMoney(t.orc)}</b></td>
			<td data-label="TDS">${t.tds ? orrMoney(t.tds) : '<span class="orr-mt">—</span>'}</td>
			<td data-label="Net Payable"><span class="orr-net">${orrMoney(t.net)}</span></td>
			<td data-label="ORC % of Deal">${pct}</td>`;
	}

	statusNote(r) {
		switch (r.status) {
			case "Open": return [`pending ${orrPl(r.age, "day")}`, r.age > ORR_OLD_DAYS];
			case "Approved": return ["ready for payout", false];
			case "Waiting For Payment": return [r.invoice ? `customer due ${orrMoney(r.invoice_outstanding)}` : "customer payment pending", true];
			case "Payout": return ["payment in process", false];
			case "Closed": return ["paid", false];
			default: return ["not counted", false];
		}
	}

	// One item line under a group. Every column is filled:
	//   by ORC          → Commission type, then Qty × selling rate
	//   other groupings → Status, then Commission type
	itemRow(k, r, sub, isOrc) {
		const detail = !r.row_name ? "no items on this ORC"
			: r.commission_type === "Unit Rate" ? `${orrMoney(r.rate_value)} × ${r.qty}`
				: r.commission_type === "Value" ? `fixed ${orrMoney(r.rate_value)}` : "";
		const commission = `<td class="tl" data-label="Commission"><div style="font-weight:600">${orrEsc(r.row_name ? r.commission_type : "—")}</div><div class="orr-mt">${orrEsc(detail)}</div></td>`;
		const qty = `<td class="tl" data-label="Qty × Rate">${r.row_name ? `${orrEsc(r.qty)} × ${orrMoney(r.rate)}` : '<span class="orr-mt">—</span>'}</td>`;
		const status = `<td class="tl" data-label="Status">${orrChip(r.status)}</td>`;
		return `<tr class="orr-item" data-p="${k}" style="display:none">
			<td class="tl"><div style="font-weight:600;color:#161a33">${orrEsc(r.item_name || r.item_code || "—")}</div><div class="orr-mt">${sub}</div></td>
			${isOrc ? commission + qty : status + commission}
			${this.numCells(this.sum([r]))}
		</tr>`;
	}

	renderTable() {
		const s = this.state;
		const groups = this.buildGroups();
		const pages = Math.max(1, Math.ceil(groups.length / ORR_PAGE_SIZE));
		if (s.page > pages) s.page = pages;
		this.syncUrl();
		this.$root.find("[data-act=clear-all]").prop("disabled", this.isDefault());
		const pageGroups = groups.slice((s.page - 1) * ORR_PAGE_SIZE, s.page * ORR_PAGE_SIZE);
		const allRows = this.filterRows(s.filter);
		const $t = this.$root.find('[data-el="table"]');

		if (!groups.length) {
			$t.html(s.q
				? `<div class="orr-empty">Nothing matches "${orrEsc(s.q)}". <button type="button" class="orr-link" data-clear="q">Clear search</button></div>`
				: s.filter
					? `<div class="orr-empty">No ORCs are "${orrEsc(ORR_FILTER_LABELS[s.filter])}" in this period. <button type="button" class="orr-link" data-act="clear-filter">Show all</button></div>`
					: '<div class="orr-empty">No ORC records in this period. Pick another period.</div>');
			this.$root.find('[data-el="count"]').text("0 items");
			this.$root.find('[data-el="pager"]').empty();
			return;
		}

		const isOrc = s.group === "orc";
		const label = ORR_GROUPS.find((g) => g.v === s.group).l;
		// Sortable header cell: arrow shows the active sort column and direction
		const th = (key, text, cls = "") => {
			const on = s.sort === key;
			const arrow = on ? (s.dir === "asc" ? "ti-arrow-up" : "ti-arrow-down") : "ti-arrows-sort";
			return `<th class="orr-sortable ${cls} ${on ? "is-sorted" : ""}" data-sort="${key}" title="Sort by ${orrEsc(text)}">${orrEsc(text)}<i class="ti ${arrow}"></i></th>`;
		};
		let h = '<table class="orr-table"><thead><tr>';
		h += isOrc
			? `${th("name", "ORC / Sales Partner", "tl")}<th class="tl">Customer / Commission</th><th class="tl">Status / Qty × Rate</th>`
			: `${th("name", label, "tl")}${th("orcs", "ORCs / Status", "tl")}${th("items", "Items / Commission", "tl")}`;
		h += th("deal", "Deal Value") + th("orc", "ORC Amount") + th("tds", "TDS") + th("net", "Net Payable") + th("pct", "ORC % of Deal");
		h += "</tr></thead><tbody>";

		pageGroups.forEach((g, i) => {
			const k = String(i);
			const first = g.rows[0];
			if (isOrc) {
				const c = orrAvColor(first.sales_partner);
				const [note, warn] = this.statusNote(first);
				const noTds = !g.t.tds && g.t.orc ? " · no TDS" : "";
				h += `<tr class="orr-row" data-k="${k}">
					<td class="tl"><div class="orr-name"><i class="ti ti-chevron-right chev"></i><span class="orr-av" style="background:${c[0]};color:${c[1]}">${orrEsc(orrInitials(first.sales_partner))}</span>
						<div style="min-width:0"><b class="ttl" style="display:block">${orrEsc(first.sales_partner || "No Sales Partner")}</b><div class="orr-mt">${orrOrcLink(first.orc)} · ${orrPl(first.row_name ? g.rows.length : 0, "item")} · ${orrDate(first.orc_date)}${noTds}</div></div></div></td>
					<td class="tl" data-label="Customer"><div style="font-weight:600">${orrEsc(first.customer_label || "—")}</div><div class="orr-mt">${[orrOppLink(first.opportunity), orrEsc(first.cof || "")].filter(Boolean).join(" · ")}</div></td>
					<td class="tl" data-label="Status">${orrChip(first.status)}<div class="orr-mt"${warn ? ' style="color:#b91c1c"' : ""}>${orrEsc(note)}</div></td>
					${this.numCells(g.t)}
				</tr>`;
				g.rows.forEach((r) => {
					h += this.itemRow(k, r, orrEsc([r.brand, r.item_group].filter(Boolean).join(" · ")), true);
				});
			} else {
				let badge;
				if (s.group === "st") badge = orrChip(g.key);
				else {
					const c = s.group === "pt" ? orrAvColor(first.sales_partner)
						: s.group === "cu" || s.group === "op" || s.group === "sp" ? ["#eef2ff", "#1d2b86"]
							: s.group === "br" ? ["#f5f0ff", "#6d28d9"]
								: s.group === "ig" ? ["#ecfdf5", "#065f46"] : ["#fff4e6", "#c2410c"];
					const title = s.group === "op" && first.opportunity ? orrOppLink(g.key) : orrEsc(g.key);
					const partners = new Set(g.rows.map((r) => r.sales_partner).filter(Boolean)).size;
					const sub = s.group === "op" ? `${orrEsc(first.customer_label || "")} · ${orrPl(partners, "partner")}`
						: s.group === "cu" || s.group === "sp" ? `${orrPl(new Set(g.rows.map((r) => r.opportunity).filter(Boolean)).size, "opportunity", "opportunities")} · ${orrPl(partners, "partner")}`
							: "";
					badge = `<span class="orr-av" style="background:${c[0]};color:${c[1]}">${orrEsc(orrInitials(g.key))}</span><div style="min-width:0"><b class="ttl" style="display:block">${title}</b>${sub ? `<div class="orr-mt">${sub}</div>` : ""}</div>`;
				}
				h += `<tr class="orr-row" data-k="${k}">
					<td class="tl"><div class="orr-name"><i class="ti ti-chevron-right chev"></i>${badge}</div></td>
					<td class="tl" data-label="ORC records">${this.orcCount(g.rows)}</td><td class="tl" data-label="Items">${g.rows.filter((r) => r.row_name).length}</td>
					${this.numCells(g.t)}
				</tr>`;
				g.rows.forEach((r) => {
					const where = [orrEsc(r.sales_partner || ""), orrOrcLink(r.orc), s.group === "cu" ? orrOppLink(r.opportunity) : s.group === "op" ? "" : orrEsc(r.customer_label || "")];
					h += this.itemRow(k, r, where.filter(Boolean).join(" · "), false);
				});
			}
		});

		const tot = this.sum(allRows);
		h += `<tr class="orr-total"><td class="tl">Total</td><td class="tl" data-label="ORC records">${orrPl(this.orcCount(allRows), "ORC")}</td><td class="tl" data-label="Items">${orrPl(allRows.filter((r) => r.row_name).length, "item")}</td>${this.numCells(tot)}</tr>`;
		h += "</tbody></table>";
		$t.html(h);

		const unit = isOrc ? orrPl(groups.length, "ORC record") : orrPl(groups.length, "group");
		this.$root.find('[data-el="count"]').text(`${unit} · ${orrPl(allRows.filter((r) => r.row_name).length, "item")}`);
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
		const $t = this.$root.find(".orr-table");
		$t.find("tr.orr-row").each((_, el) => {
			const k = String($(el).data("k"));
			const open = this.open.has(k);
			$t.find(`tr.orr-item[data-p="${k}"]`).toggle(open);
			$(el).find(".chev").attr("class", `ti ti-chevron-${open ? "down" : "right"} chev`);
		});
		const keys = $t.find("tr.orr-row").map((_, el) => String($(el).data("k"))).get();
		const allOpen = keys.length && keys.every((k) => this.open.has(k));
		this.$root.find("[data-act=expand-all]").text(allOpen ? "Collapse all" : "Expand all");
	}

	toggleAll() {
		const keys = this.$root.find("tr.orr-row").map((_, el) => String($(el).data("k"))).get();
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
		const head = ["ORC", "Created", "Status", "Sales Partner", "Sales Person", "Customer", "Opportunity", "COF", "Item Code", "Item Name", "Brand", "Item Group", "Commission Type", "Qty", "Rate", "Rate / Value", "Deal Value", "ORC Amount", "TDS", "Net Payable"];
		const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
		const lines = [head.map(q).join(",")].concat(rows.map((r) => [
			r.orc, r.orc_date, r.status, r.sales_partner, r.sales_person, r.customer_label, r.opportunity, r.cof, r.item_code, r.item_name, r.brand, r.item_group, r.commission_type,
			r.qty, (r.rate || 0).toFixed(2), (r.rate_value || 0).toFixed(2), (r.deal || 0).toFixed(2), (r.commission || 0).toFixed(2), (r.tds || 0).toFixed(2), (r.net || 0).toFixed(2),
		].map(q).join(",")));
		const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
		const a = document.createElement("a");
		a.href = URL.createObjectURL(blob);
		a.download = `orc_report_${this.data.from_date}_${this.data.to_date}.csv`;
		document.body.appendChild(a);
		a.click();
		setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
	}
}
