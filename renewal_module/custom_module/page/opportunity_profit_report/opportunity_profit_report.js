const OPR_ROUTE = "opportunity-profit-report";
const OPR_METHOD = "renewal_module.custom_module.page.opportunity_profit_report.opportunity_profit_report.get_profit_report_data";

frappe.pages[OPR_ROUTE].on_page_load = function (wrapper) {
	$("body").attr("data-route", OPR_ROUTE);
	frappe.opportunity_profit_report = new OpportunityProfitReport(wrapper);
};

frappe.pages[OPR_ROUTE].on_page_show = function (wrapper) {
	$("body").attr("data-route", OPR_ROUTE);
	oprEnsureAssets();
	if (!frappe.opportunity_profit_report || frappe.opportunity_profit_report.wrapper !== wrapper) {
		frappe.opportunity_profit_report = new OpportunityProfitReport(wrapper);
	}
	const page = frappe.opportunity_profit_report;
	const start = () => loadSupportLayout(wrapper, () => page.render());
	if (typeof loadSupportLayout === "function" && window._oprSupportThemeLoaded) return start();
	frappe.require(
		["/assets/renewal_module/css/issue_themes/support_theme2.css", "/assets/renewal_module/js/issue_themes/support_layout2.js"],
		() => {
			window._oprSupportThemeLoaded = true;
			setTimeout(start, 10);
		}
	);
};

function oprEnsureAssets() {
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

// Same periods as the COF Report page (quarter and year follow the April–March FY)
const OPR_PERIOD_GROUPS = [
	["THIS", ["This week", "This month", "This quarter", "This year"]],
	["LAST", ["Last week", "Last month", "Last quarter", "Last year"]],
	["NEXT", ["Next week", "Next month", "Next quarter", "Next year"]],
	["", ["All time", "Custom"]],
];
const OPR_DEFAULT_PERIOD = "This month";
const OPR_DEAL_TYPES = ["New", "Renewal", "Additional", "Add-on", "Monthly Usage"];
const OPR_STATUSES = ["Open", "Partially Closed", "Closed"];
const OPR_GROUPS = [
	{ v: "opp", l: "Opportunity", icon: "ti-briefcase" },
	{ v: "cu", l: "Customer", icon: "ti-building" },
	{ v: "sp", l: "Sales Person", icon: "ti-user" },
	{ v: "ty", l: "Deal Type", icon: "ti-tag" },
	{ v: "br", l: "Brand", icon: "ti-award" },
	{ v: "ig", l: "Item Group", icon: "ti-category" },
];
const OPR_CHIP = {
	"Open": ["#eff6ff", "#1d4ed8"],
	"Partially Closed": ["#fff4e6", "#c2410c"],
	"Closed": ["#ecfdf5", "#065f46"],
	"New": ["#eef2ff", "#4338ca"],
	"Renewal": ["#ecfdf5", "#065f46"],
	"Additional": ["#f0f9ff", "#0369a1"],
	"Add-on": ["#f1f3f9", "#4b5270"],
	"Monthly Usage": ["#f5f0ff", "#6d28d9"],
	"Initial Analysis": ["#f1f3f9", "#4b5270"],
	"Prospecting": ["#f0f9ff", "#0369a1"],
	"POC/Demos/Webinar/Session": ["#f0f9ff", "#0369a1"],
	"Proposal": ["#f0f9ff", "#0369a1"],
	"Negotiation": ["#f5f0ff", "#6d28d9"],
	"Order Committed": ["#fff4e6", "#c2410c"],
	"Closed Won": ["#ecfdf5", "#065f46"],
	"Closed Lost": ["#fef2f2", "#dc2626"],
	"Dead": ["#fef2f2", "#dc2626"],
};
const OPR_LOW_MARGIN = 5; // % — items below this are flagged
const OPR_HIGH_DISCOUNT = 10; // % — items above this are flagged
const OPR_SOON_DAYS = 7; // deals closing within this many days are flagged
const OPR_PAGE_SIZE = 20;

const oprEsc = (s) => frappe.utils.escape_html(String(s ?? ""));
const oprMoney = (v) => "₹" + Math.round(v || 0).toLocaleString("en-IN");
const oprShort = (v) => {
	const a = Math.abs(v || 0), sign = v < 0 ? "-" : "";
	if (a >= 1e7) return sign + "₹" + (a / 1e7).toFixed(2) + " Cr";
	if (a >= 1e5) return sign + "₹" + (a / 1e5).toFixed(2) + "L";
	return sign + "₹" + Math.round(a).toLocaleString("en-IN");
};
const oprPct = (p, n) => (n ? (p / n) * 100 : 0);
const oprInitials = (s) => String(s || "?").trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
const oprChip = (s) => {
	if (!s) return "";
	const c = OPR_CHIP[s] || ["#f1f3f9", "#4b5270"];
	return `<span class="opr-stg" style="background:${c[0]};color:${c[1]}">${oprEsc(s)}</span>`;
};
// Opportunity ID as a link to its detail view on the Opp List v3 page
const oprOppLink = (id) => id
	? `<a class="opr-opp-link" href="/app/opp-list-v3/${encodeURIComponent(id)}" data-opp="${oprEsc(id)}" title="Open in Opp List v3">${oprEsc(id)}</a>`
	: "";
const oprDate = (d) => (d ? frappe.datetime.str_to_user(d) : "—");

class OpportunityProfitReport {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.state = { period: OPR_DEFAULT_PERIOD, from: null, to: null, sales_person: "", deal_type: "", status: "", customer: "", q: "", sort: "", dir: "desc", group: "opp", alert: "", page: 1 };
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
			$content.empty().append(frappe.render_template("opportunity_profit_report", {}));
			this.$content = $content;
			this.$root = $content.find(".opr");
			this.activateSidebarWhenReady();
			this.bind();
			this.makeDates();
			this.renderFilters();
			this.load();
		};
		waitForContent();
	}

	// Highlight this page's sidebar link and open every menu above it
	// (e.g. CRM > Reports > Opportunity Profit Report), like the theme's reapplyActiveStates.
	setActiveSidebar() {
		const $links = $(`.side-nav-link[data-page="${OPR_ROUTE}"]`);
		if (!$links.length) return false;

		$(".side-nav-link").removeClass("active-menu");
		$(".side-nav-item").removeClass("active-menu-item");
		$(".menu-parent").removeClass("active");

		$links.each(function () {
			$(this).addClass("active-menu");
			$(this).closest(".side-nav-item").addClass("active-menu-item");
			// all menu parents in the DOM chain (nested Reports menu and its parent menu)
			$(this).parents(".menu-parent").addClass("active");
			// and any parent named by data-parent-id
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

	// Nothing differs from how the page opens: Clear filters has nothing to do
	isDefault() {
		const s = this.state;
		return s.period === OPR_DEFAULT_PERIOD && !s.sales_person && !s.deal_type && !s.status && !s.customer
			&& !s.q && !s.alert && s.group === "opp" && !s.sort;
	}

	// Back to how the page opens: default period, no filters, no search, grouped by opportunity, default sort
	clearAll() {
		Object.assign(this.state, {
			period: OPR_DEFAULT_PERIOD, sales_person: "", deal_type: "", status: "", customer: "", q: "",
			alert: "", group: "opp", sort: "", dir: "desc", page: 1,
		});
		this.open.clear();
		this.$root.find('[data-el="q"]').val("");
		this.$root.find(".opr-dd").removeClass("is-open");
		this.renderFilters();
		this.load();
	}

	bind() {
		const $r = this.$root;
		$r.on("click", "[data-act=refresh]", () => this.load());
		$r.on("click", "[data-act=export]", () => this.exportCsv());
		$r.on("click", "[data-act=clear-all]", () => this.clearAll());
		$r.on("click", "[data-act=expand-all]", () => this.toggleAll());
		$r.on("click", ".opr-fbtn", (e) => {
			e.stopPropagation();
			const $dd = $(e.currentTarget).closest(".opr-dd");
			const wasOpen = $dd.hasClass("is-open");
			$r.find(".opr-dd").removeClass("is-open");
			if (!wasOpen) {
				$dd.addClass("is-open");
				$dd.find(".opr-search").val("").trigger("input").trigger("focus");
			}
		});
		$r.on("click", ".opr-menu", (e) => e.stopPropagation());
		$r.on("input", ".opr-search", (e) => {
			const q = String(e.currentTarget.value || "").toLowerCase();
			$(e.currentTarget).closest(".opr-menu").find("button[data-v]").each(function () {
				$(this).toggle(!q || $(this).text().toLowerCase().includes(q));
			});
		});
		$r.on("click", ".opr-menu button[data-v]", (e) => {
			const $b = $(e.currentTarget);
			const key = $b.closest(".opr-dd").data("dd");
			$r.find(".opr-dd").removeClass("is-open");
			this.pick(key, String($b.data("v") ?? ""));
		});
		$r.on("click", ".opr-alert", (e) => {
			const $a = $(e.currentTarget);
			if ($a.hasClass("is-empty")) return;
			const key = $a.data("alert");
			this.state.alert = this.state.alert === key ? "" : key;
			this.state.page = 1;
			this.open.clear();
			this.renderAlerts();
			this.renderTable();
		});
		$r.on("click", "[data-act=clear-alert]", () => {
			this.state.alert = "";
			this.state.page = 1;
			this.renderAlerts();
			this.renderTable();
		});
		// Filter chips: remove one filter, or clear them all
		$r.on("click", "[data-clear]", (e) => {
			const key = String($(e.currentTarget).data("clear"));
			const s = this.state;
			if (key === "q") {
				s.q = "";
				$r.find('[data-el="q"]').val("");
				s.page = 1;
				this.open.clear();
				this.renderKpis();
				this.renderAlerts();
				this.renderTable();
				return;
			}
			if (key === "all") {
				Object.assign(s, { sales_person: "", deal_type: "", status: "", customer: "", q: "", alert: "" });
				$r.find('[data-el="q"]').val("");
			} else {
				s[key] = "";
			}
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
				this.state.page = 1;
				this.open.clear();
				this.renderKpis();
				this.renderAlerts();
				this.renderTable();
			}, 200);
		});
		// Sortable column headers: click once for highest first, again for lowest first, third time resets
		$r.on("click", "th[data-sort]", (e) => {
			const key = String($(e.currentTarget).data("sort"));
			const s = this.state;
			const firstDir = key === "name" || key === "closing" ? "asc" : "desc";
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
		$r.on("click", "a.opr-opp-link", (e) => {
			e.stopPropagation(); // don't expand / collapse the row
			if (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) return; // let the browser open a new tab
			e.preventDefault();
			frappe.set_route("opp-list-v3", String($(e.currentTarget).data("opp")));
		});
		$r.on("click", "tr.opr-row", (e) => {
			const key = String($(e.currentTarget).data("k"));
			this.open.has(key) ? this.open.delete(key) : this.open.add(key);
			this.applyOpenState();
		});
		$r.on("click", ".opr-pg button[data-p]", (e) => {
			this.state.page = Number($(e.currentTarget).data("p"));
			this.open.clear();
			this.renderTable();
		});
		$(document).off("click.opr").on("click.opr", () => {
			if (this.$root) this.$root.find(".opr-dd").removeClass("is-open");
		});
	}

	// ---------- Filters ----------

	renderFilters() {
		const s = this.state;
		this.$root.find('[data-dd="period"]').html(`
			<button type="button" class="opr-fbtn ${s.period !== OPR_DEFAULT_PERIOD ? "is-set" : ""}"><i class="ti ti-calendar"></i><span>${oprEsc(__(s.period))}</span><i class="ti ti-chevron-down"></i></button>
			<div class="opr-menu">
				${OPR_PERIOD_GROUPS.map(([g, list]) => (g ? `<div class="grp">${g}</div>` : '<div class="sep"></div>')
			+ list.map((p) => `<button type="button" data-v="${oprEsc(p)}" class="${p === s.period ? "on" : ""}">${oprEsc(__(p))}<i class="ti ti-check ck"></i></button>`).join("")).join("")}
			</div>`);
		this.$root.find('[data-el="range"]').toggle(s.period === "Custom");

		const custs = (this.data && this.data.customers) || [];
		this.dd("customer", "ti-building", s.customer || "Customer",
			[{ v: "", l: "All Customers" }].concat(custs.map((x) => ({ v: x, l: x }))), s.customer, true, !!s.customer);

		const sps = (this.data && this.data.sales_persons) || [];
		this.dd("sales_person", "ti-user", s.sales_person || "Sales Person",
			[{ v: "", l: this.data && this.data.all_sales_persons === false ? "All My Team" : "All Sales Persons" }].concat(sps.map((x) => ({ v: x, l: x }))), s.sales_person, true, !!s.sales_person);
		this.dd("deal_type", "ti-tag", s.deal_type || "Deal Type",
			[{ v: "", l: "All Deal Types" }].concat(OPR_DEAL_TYPES.map((x) => ({ v: x, l: x }))), s.deal_type, false, !!s.deal_type);
		this.dd("status", "ti-flag", s.status || "Status",
			[{ v: "", l: "All Statuses" }].concat(OPR_STATUSES.map((x) => ({ v: x, l: x }))), s.status, false, !!s.status);

		const g = OPR_GROUPS.find((x) => x.v === s.group);
		const $g = this.$root.find('[data-dd="group"]');
		$g.html(`
			<button type="button" class="opr-fbtn"><i class="ti ti-layout-list"></i><small>Group by:</small><span>${oprEsc(g.l)}</span><i class="ti ti-chevron-down"></i></button>
			<div class="opr-menu"><div class="lb">Group rows by</div>
				${OPR_GROUPS.map((x) => `<button type="button" data-v="${x.v}" class="${x.v === s.group ? "on" : ""}"><i class="ti ${x.icon}"></i>${oprEsc(x.l)}<i class="ti ti-check ck"></i></button>`).join("")}
			</div>`);
	}

	dd(key, icon, label, options, current, searchable, isSet) {
		this.$root.find(`[data-dd="${key}"]`).html(`
			<button type="button" class="opr-fbtn ${isSet ? "is-set" : ""}"><i class="ti ${icon}"></i><span>${oprEsc(label)}</span><i class="ti ti-chevron-down"></i></button>
			<div class="opr-menu">
				${searchable ? '<input class="opr-search" type="text" placeholder="Search">' : ""}
				${options.map((o) => `<button type="button" data-v="${oprEsc(o.v)}" class="${o.v === current ? "on" : ""}">${oprEsc(o.l)}<i class="ti ti-check ck"></i></button>`).join("")}
			</div>`);
	}

	pick(key, value) {
		const s = this.state;
		if (key === "group") {
			s.group = value;
			s.page = 1;
			this.open.clear();
			this.renderFilters();
			this.renderTable();
			return;
		}
		if (key === "period") {
			s.period = value;
			s.page = 1;
			s.alert = "";
			this.renderFilters();
			// Custom keeps the current From / To (pre-filled from the last range) and reloads with them
			if (value !== "Custom" || (s.from && s.to)) this.load();
			return;
		}
		s[key] = value;
		s.page = 1;
		s.alert = "";
		this.renderFilters();
		this.load();
	}

	// Inline From / To date controls, shown only for Custom (same as COF Report)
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
						this.state.alert = "";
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
		this.$root.find('[data-el="table"]').html('<div class="opr-loading"><div class="opr-spinner"></div><span>Loading report…</span></div>');
		frappe.call({
			method: OPR_METHOD,
			args: {
				period: s.period,
				from_date: s.period === "Custom" ? s.from : null,
				to_date: s.period === "Custom" ? s.to : null,
				sales_person: s.sales_person || null,
				deal_type: s.deal_type || null,
				status: s.status || null,
				customer: s.customer || null,
			},
			callback: (r) => {
				this.data = r.message || { rows: [] };
				// Export only for users with Export permission on Opportunity
				this.$root.find("[data-act=export]").toggle(!!this.data.can_export);
				this.open.clear();
				// keep Custom ready with the range just shown
				if (s.period !== "Custom" && this.data.from_date && s.period !== "All time") {
					s.from = this.data.from_date;
					s.to = this.data.to_date;
					this.setDates(s.from, s.to);
				}
				this.renderFilters();
				this.renderAll();
			},
			error: () => {
				this.$root.find('[data-el="table"]').html('<div class="opr-empty">Couldn\'t load the report. Try Refresh.</div>');
			},
		});
	}

	renderAll() {
		this.renderContext();
		this.renderKpis();
		this.renderAlerts();
		this.renderTable();
	}

	sum(rows) {
		return rows.reduce((a, r) => {
			a.gross += r.gross || 0;
			a.net += r.net || 0;
			a.cost += r.cost || 0;
			a.orc += r.orc_amount || 0;
			a.items += 1;
			if (r.has_cost) {
				// profit and margin only count items that have an SPQ cost
				a.profit += r.profit || 0;
				a.netCosted += r.net || 0;
				a.costed += 1;
			} else {
				a.noCost += 1;
			}
			return a;
		}, { gross: 0, net: 0, cost: 0, orc: 0, profit: 0, netCosted: 0, costed: 0, noCost: 0, items: 0 });
	}

	renderContext() {
		const p = this.state.period;
		const label = p === "Custom" ? __("Custom range") : __(p);
		const range = p === "All time" ? __("all dates") : `${oprDate(this.data.from_date)} – ${oprDate(this.data.to_date)}`;
		this.$root.find('[data-el="ctx"] span').text(`${label} · ${range}`);
	}

	renderKpis() {
		const rows = this.searchRows();
		const t = this.sum(rows);
		const margin = oprPct(t.profit, t.netCosted);
		const low = rows.filter((r) => this.isLowMargin(r)).length;
		const orcItems = rows.filter((r) => (r.orc_amount || 0) > 0).length;
		const disc = t.gross - t.net;
		const profitSub = !t.items ? "Net − SPQ − ORC"
			: t.noCost ? `on ${t.costed} of ${t.items} items with SPQ` : "Net − SPQ − ORC";
		const K = [
			{ v: oprShort(t.net), l: "Net Value", s: `Gross ${oprShort(t.gross)}`, bg: "#eef2ff", c: "#1d2b86" },
			{ v: t.costed ? oprShort(t.profit) : "—", l: "Profit", s: profitSub, bg: "#ecfdf5", c: t.profit < 0 ? "#dc2626" : "#065f46" },
			{
				v: t.costed ? `${margin.toFixed(1)}%` : "—", l: "Margin",
				s: !t.costed ? "No items with SPQ cost" : low ? `${low} item${low > 1 ? "s" : ""} below ${OPR_LOW_MARGIN}%` : `on ${oprShort(t.netCosted)} costed net`,
				bg: "#f0f9ff", c: "#0369a1",
			},
			{ v: oprShort(t.orc), l: "ORC Commission", s: `on ${orcItems} item${orcItems === 1 ? "" : "s"}`, bg: "#f5f0ff", c: "#6d28d9" },
			{ v: oprShort(disc), l: "Discount Given", s: `${oprPct(disc, t.gross).toFixed(1)}% of gross`, bg: "#fff4e6", c: "#c2410c" },
		];
		this.$root.find('[data-el="kpis"]').html(K.map((k) => `
			<div class="opr-kpi" style="background:${k.bg}">
				<div class="v" style="color:${k.c}">${oprEsc(k.v)}</div>
				<div class="l">${oprEsc(k.l)}</div>
				<div class="s">${oprEsc(k.s)}</div>
			</div>`).join(""));
	}

	// ---------- Needs attention ----------

	isLowMargin(r) {
		return !!r.has_cost && (r.net || 0) > 0 && oprPct(r.profit, r.net) < OPR_LOW_MARGIN;
	}

	isHighDiscount(r) {
		const pct = (r.gross || 0) > 0 ? oprPct(r.gross - r.net, r.gross) : 0;
		return Math.max(pct, r.discount_pct || 0) > OPR_HIGH_DISCOUNT;
	}

	isClosingSoon(r) {
		if (!r.closing_date || r.status === "Closed") return false;
		const days = frappe.datetime.get_day_diff(r.closing_date, this.data.today);
		return days >= 0 && days <= OPR_SOON_DAYS;
	}

	alertRows(key) {
		const rows = this.searchRows();
		if (key === "low") return rows.filter((r) => this.isLowMargin(r));
		if (key === "disc") return rows.filter((r) => this.isHighDiscount(r));
		if (key === "soon") return rows.filter((r) => this.isClosingSoon(r));
		return rows;
	}

	renderAlerts() {
		const low = this.alertRows("low"), disc = this.alertRows("disc"), soon = this.alertRows("soon");
		const worst = low.slice().sort((a, b) => oprPct(a.profit, a.net) - oprPct(b.profit, b.net))[0];
		const soonOpps = new Set(soon.map((r) => r.opportunity));
		const discGiven = this.sum(disc);
		const A = [
			{
				k: "low", icon: "ti-trending-down", bg: "#fef2f2", c: "#dc2626", x: "Low margin",
				y: low.length ? `${low.length} item${low.length > 1 ? "s" : ""} below ${OPR_LOW_MARGIN}% · worst: ${worst.customer || worst.opportunity}` : `No items below ${OPR_LOW_MARGIN}%`,
				z: low.length ? `${oprPct(worst.profit, worst.net).toFixed(1)}% lowest margin` : "All good",
			},
			{
				k: "disc", icon: "ti-discount", bg: "#fff7ed", c: "#c2410c", x: "High discount",
				y: disc.length ? `${disc.length} item${disc.length > 1 ? "s" : ""} above ${OPR_HIGH_DISCOUNT}%` : `No items above ${OPR_HIGH_DISCOUNT}%`,
				z: disc.length ? `${oprShort(discGiven.gross - discGiven.net)} given` : "All good",
			},
			{
				k: "soon", icon: "ti-clock", bg: "#eef2ff", c: "#4338ca", x: "Closing soon",
				y: soonOpps.size ? `${soonOpps.size} deal${soonOpps.size > 1 ? "s" : ""} in the next ${OPR_SOON_DAYS} days` : `Nothing due in ${OPR_SOON_DAYS} days`,
				z: soonOpps.size ? `${oprShort(this.sum(soon).net)} to close` : "All clear",
			},
		];
		const total = A.filter((a) => this.alertRows(a.k).length).length;
		this.$root.find('[data-el="attn"]').html(`
			<div class="opr-attn-h"><i class="ti ti-bulb"></i>Needs attention<small>${total} alert${total === 1 ? "" : "s"} · click to filter table</small></div>
			<div class="opr-attn-grid">
				${A.map((a) => {
			const empty = !this.alertRows(a.k).length;
			return `<div class="opr-alert ${this.state.alert === a.k ? "is-active" : ""} ${empty ? "is-empty" : ""}" data-alert="${a.k}" style="background:${a.bg}">
						<div class="opr-alert-ic" style="color:${a.c}"><i class="ti ${a.icon}"></i></div>
						<div><div class="x">${oprEsc(a.x)}</div><div class="y">${oprEsc(a.y)}</div><div class="z" style="color:${a.c}">${oprEsc(a.z)}</div></div>
					</div>`;
		}).join("")}
			</div>`);

		this.renderChips();
	}

	// One chip per active filter (click to remove), plus "Clear all" when more than one is set
	renderChips() {
		const s = this.state;
		const labels = { low: "Low margin", disc: "High discount", soon: "Closing soon" };
		const chips = [];
		if (s.alert) chips.push(`<span class="opr-chip" data-act="clear-alert">Showing: ${labels[s.alert]}<i class="ti ti-x"></i></span>`);
		[["customer", "Customer"], ["sales_person", "Sales Person"], ["deal_type", "Deal Type"], ["status", "Status"], ["q", "Search"]].forEach(([k, l]) => {
			if (s[k]) chips.push(`<span class="opr-chip" data-clear="${k}">${l}: ${oprEsc(k === "q" ? `"${s[k]}"` : s[k])}<i class="ti ti-x"></i></span>`);
		});
		if (chips.length > 1) chips.push('<span class="opr-chip opr-chip-clear" data-clear="all">Clear all<i class="ti ti-filter-off"></i></span>');
		this.$root.find('[data-el="chips"]').html(chips.join(""));
	}

	// Loaded rows narrowed by the search box: KPI cards, alerts and the table all use these
	searchRows() {
		const rows = (this.data && this.data.rows) || [];
		const q = (this.state.q || "").toLowerCase();
		if (!q) return rows;
		return rows.filter((r) => [r.opportunity, r.customer, r.item_code, r.item_name, r.sales_person, r.brand, r.item_group, r.deal_type, r.status, r.sales_stage]
			.some((v) => v && String(v).toLowerCase().includes(q)));
	}

	// Rows shown in the table: search, then the active alert
	visibleRows() {
		return this.alertRows(this.state.alert);
	}

	sortValue(g, key) {
		switch (key) {
			case "name": return String(this.state.group === "opp" ? g.rows[0].customer || g.key : g.key).toLowerCase();
			case "net": return g.t.net;
			case "cost": return g.t.cost;
			case "orc": return g.t.orc;
			case "profit": return g.t.costed ? g.t.profit : null;
			case "margin": return g.t.costed ? oprPct(g.t.profit, g.t.netCosted) : null;
			case "closing": return this.closingOf(g.rows);
			case "opps": return new Set(g.rows.map((r) => r.opportunity)).size;
			case "items": return g.rows.length;
			default: return null;
		}
	}

	// ---------- Table ----------

	groupKey(r) {
		switch (this.state.group) {
			case "cu": return r.customer || "No Customer";
			case "sp": return r.sales_person || "Not Assigned";
			case "ty": return r.deal_type || "Not Set";
			case "br": return r.brand || "No Brand";
			case "ig": return r.item_group || "No Item Group";
			default: return r.opportunity;
		}
	}

	buildGroups() {
		const map = new Map();
		for (const r of this.visibleRows()) {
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
				if (x === null) return 1; // blanks (no SPQ / no date) always last
				if (y === null) return -1;
				return (x < y ? -1 : 1) * m;
			});
		} else if (this.state.group !== "opp") {
			groups.sort((a, b) => b.t.net - a.t.net);
		}
		return groups;
	}

	numCells(t) {
		const costCell = t.cost
			? oprMoney(t.cost) + (t.noCost ? `<div class="opr-mt" style="color:#c2410c">${t.noCost} without SPQ</div>` : "")
			: t.noCost ? '<span class="opr-mt" style="color:#c2410c;font-weight:700">SPQ not set</span>' : oprMoney(0);
		// data-label: shown above each value when the table turns into cards on small screens
		const head = `<td data-label="Net">${oprMoney(t.net)}</td>
			<td data-label="SPQ Cost">${costCell}</td>
			<td data-label="ORC">${t.orc ? oprMoney(t.orc) : '<span class="opr-mt">—</span>'}</td>`;
		if (!t.costed) {
			// no SPQ cost on any item here: profit is unknown, not zero
			return head + `<td data-label="Profit"><span class="opr-mt" title="No SPQ cost">—</span></td><td data-label="Margin"><span class="opr-mt">—</span></td>`;
		}
		const m = oprPct(t.profit, t.netCosted);
		const col = m < OPR_LOW_MARGIN ? "#dc2626" : m < 12 ? "#f59e0b" : "#10b981";
		const w = Math.max(0, Math.min(100, (m / 30) * 100));
		const part = t.noCost ? `<div class="opr-mt">on ${t.costed} of ${t.items} items</div>` : "";
		return head + `<td data-label="Profit" class="opr-profit ${t.profit < 0 ? "neg" : ""}">${oprMoney(t.profit)}${part}</td>
			<td data-label="Margin"><span class="opr-mg"><b style="color:${m < OPR_LOW_MARGIN ? "#dc2626" : "#161a33"}">${m.toFixed(1)}%</b><span class="b"><span style="width:${w}%;background:${col}"></span></span></span></td>`;
	}

	// Earliest closing date of a set of item rows (item Expected Date, else Opportunity Expected Closing)
	closingOf(rows) {
		return rows.map((r) => r.closing_date).filter(Boolean).sort()[0] || null;
	}

	closingCell(date, status) {
		if (!date) return '<td data-label="Closing"><span class="opr-mt">—</span></td>';
		const d = frappe.datetime.get_day_diff(date, this.data.today);
		let rel = d === 0 ? "today" : d > 0 ? `in ${d} day${d > 1 ? "s" : ""}` : `${-d} day${d < -1 ? "s" : ""} ago`;
		let style = "";
		if (status === "Closed") rel = "closed";
		else if (d < 0) style = ' style="color:#dc2626"';
		return `<td data-label="Closing">${oprDate(date)}<div class="opr-mt"${style}>${rel}</div></td>`;
	}

	renderTable() {
		const s = this.state;
		const groups = this.buildGroups();
		const pages = Math.max(1, Math.ceil(groups.length / OPR_PAGE_SIZE));
		if (s.page > pages) s.page = pages;
		this.$root.find("[data-act=clear-all]").prop("disabled", this.isDefault());
		const pageGroups = groups.slice((s.page - 1) * OPR_PAGE_SIZE, s.page * OPR_PAGE_SIZE);
		const allRows = this.visibleRows();
		const $t = this.$root.find('[data-el="table"]');

		if (!groups.length) {
			$t.html(`<div class="opr-empty">${s.q ? `Nothing matches "${oprEsc(s.q)}". <button type="button" class="opr-link" data-clear="q">Clear search</button>` : "No opportunities match these filters."}</div>`);
			this.$root.find('[data-el="count"]').text("0 items");
			this.$root.find('[data-el="pager"]').empty();
			return;
		}

		const isOpp = s.group === "opp";
		const label = OPR_GROUPS.find((g) => g.v === s.group).l;
		// Sortable header cell: shows an arrow on the active sort column
		const th = (key, text, cls = "") => {
			const on = s.sort === key;
			const arrow = on ? (s.dir === "asc" ? "ti-arrow-up" : "ti-arrow-down") : "ti-arrows-sort";
			return `<th class="opr-sortable ${cls} ${on ? "is-sorted" : ""}" data-sort="${key}" title="Sort by ${oprEsc(text)}">${oprEsc(text)}<i class="ti ${arrow}"></i></th>`;
		};
		let h = "<table class=\"opr-table\"><thead><tr>";
		h += isOpp
			? `${th("name", "Opportunity", "tl")}<th class="tl">Sales Person / Deal Type</th><th class="tl">Status / Stage</th>`
			: `${th("name", label, "tl")}${th("opps", "Opps / Status")}${th("items", "Items / Deal Type")}`;
		h += th("net", "Net") + th("cost", "SPQ Cost") + th("orc", "ORC") + th("profit", "Profit") + th("margin", "Margin");
		h += th("closing", "Closing");
		h += "</tr></thead><tbody>";

		pageGroups.forEach((g, i) => {
			const k = String(i);
			const first = g.rows[0];
			if (isOpp) {
				h += `<tr class="opr-row" data-k="${k}">
					<td class="tl"><div class="opr-name"><i class="ti ti-chevron-right chev"></i><span class="opr-av">${oprEsc(oprInitials(first.customer))}</span>
						<div style="min-width:0"><b class="ttl" style="display:block">${oprEsc(first.customer || first.opportunity)}</b><div class="opr-mt">${oprOppLink(first.opportunity)} · ${g.rows.length} item${g.rows.length > 1 ? "s" : ""}</div></div></div></td>
					<td class="tl" data-label="Sales Person">${first.sales_person ? `<span class="opr-pa">${oprEsc(oprInitials(first.sales_person))}</span>${oprEsc(first.sales_person)}` : '<span class="opr-mt">—</span>'}</td>
					<td class="tl" data-label="Status">${oprChip(first.status)}</td>
					${this.numCells(g.t)}
					${this.closingCell(this.closingOf(g.rows), first.status)}
				</tr>`;
				g.rows.forEach((r) => {
					h += `<tr class="opr-item" data-p="${k}" style="display:none">
						<td class="tl"><div style="font-weight:600;color:#161a33">${oprEsc(r.item_name || r.item_code)}</div><div class="opr-mt">${oprEsc([r.brand, r.item_group, `Qty ${r.qty || 0}`].filter(Boolean).join(" · "))}</div></td>
						<td class="tl" data-label="Deal Type">${oprChip(r.deal_type)}</td>
						<td class="tl" data-label="Stage">${oprChip(r.sales_stage)}</td>
						${this.numCells(this.sum([r]))}
						${this.closingCell(r.closing_date, r.status)}
					</tr>`;
				});
			} else {
				const opps = new Set(g.rows.map((r) => r.opportunity)).size;
				let badge;
				if (s.group === "sp") badge = `<span class="opr-pa">${oprEsc(oprInitials(g.key))}</span><b>${oprEsc(g.key)}</b>`;
				else if (s.group === "ty") badge = oprChip(g.key);
				else {
					const c = s.group === "br" ? ["#f5f0ff", "#6d28d9"]
						: s.group === "cu" ? ["#eef2ff", "#1d2b86"]
							: ["#ecfdf5", "#065f46"];
					badge = `<span class="opr-av" style="background:${c[0]};color:${c[1]}">${oprEsc(oprInitials(g.key))}</span><b class="ttl">${oprEsc(g.key)}</b>`;
				}
				h += `<tr class="opr-row" data-k="${k}">
					<td class="tl"><div class="opr-name"><i class="ti ti-chevron-right chev"></i>${badge}</div></td>
					<td data-label="Opportunities">${opps}</td><td data-label="Items">${g.rows.length}</td>
					${this.numCells(g.t)}
					${this.closingCell(this.closingOf(g.rows), g.rows.every((r) => r.status === "Closed") ? "Closed" : "")}
				</tr>`;
				g.rows.forEach((r) => {
					h += `<tr class="opr-item" data-p="${k}" style="display:none">
						<td class="tl"><div style="font-weight:600;color:#161a33">${oprEsc(r.item_name || r.item_code)}</div><div class="opr-mt">${s.group === "cu"
							? [oprOppLink(r.opportunity), oprEsc(r.sales_person || ""), oprEsc(r.brand || "")].filter(Boolean).join(" · ")
							: `${oprEsc(r.customer || "")} · ${oprOppLink(r.opportunity)}`}</div></td>
						<td data-label="Status">${oprChip(r.status) || '<span class="opr-mt">—</span>'}</td>
						<td data-label="Deal Type">${oprChip(r.deal_type) || '<span class="opr-mt">—</span>'}<div class="opr-mt">Qty ${r.qty || 0}</div></td>
						${this.numCells(this.sum([r]))}
						${this.closingCell(r.closing_date, r.status)}
					</tr>`;
				});
			}
		});

		const tot = this.sum(allRows);
		const oppCount = new Set(allRows.map((r) => r.opportunity)).size;
		h += `<tr class="opr-total"><td class="tl">Total</td>${isOpp ? "<td></td><td></td>" : `<td data-label="Opportunities">${oppCount}</td><td data-label="Items">${allRows.length}</td>`}${this.numCells(tot)}<td></td></tr>`;
		h += "</tbody></table>";
		$t.html(h);

		const unit = isOpp ? "opportunit" : label.toLowerCase();
		const plural = isOpp ? (groups.length === 1 ? "y" : "ies") : groups.length === 1 ? "" : "s";
		this.$root.find('[data-el="count"]').text(`${groups.length} ${unit}${plural} · ${allRows.length} item${allRows.length === 1 ? "" : "s"}`);
		this.renderPager(pages);
		// While searching, open every group on the page so the matching item lines
		// (with their values, status and deal type) are visible straight away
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
		const $t = this.$root.find(".opr-table");
		$t.find("tr.opr-row").each((_, el) => {
			const k = String($(el).data("k"));
			const open = this.open.has(k);
			$t.find(`tr.opr-item[data-p="${k}"]`).toggle(open);
			$(el).find(".chev").attr("class", `ti ti-chevron-${open ? "down" : "right"} chev`);
		});
		const keys = $t.find("tr.opr-row").map((_, el) => String($(el).data("k"))).get();
		const allOpen = keys.length && keys.every((k) => this.open.has(k));
		this.$root.find("[data-act=expand-all]").text(allOpen ? "Collapse all" : "Expand all");
	}

	toggleAll() {
		const keys = this.$root.find("tr.opr-row").map((_, el) => String($(el).data("k"))).get();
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
		const rows = this.visibleRows();
		if (!rows.length) {
			frappe.show_alert({ message: __("Nothing to export"), indicator: "orange" });
			return;
		}
		const head = ["Opportunity", "Customer", "Status", "Sales Person", "Closing Date", "Item Code", "Item Name", "Deal Type", "Sales Stage", "Brand", "Item Group", "Qty", "Gross", "Net", "SPQ Cost", "ORC", "Profit", "Margin %"];
		const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
		const lines = [head.map(q).join(",")].concat(rows.map((r) => [
			r.opportunity, r.customer, r.status, r.sales_person, r.closing_date, r.item_code, r.item_name, r.deal_type, r.sales_stage, r.brand, r.item_group,
			r.qty, (r.gross || 0).toFixed(2), (r.net || 0).toFixed(2), (r.cost || 0).toFixed(2), (r.orc_amount || 0).toFixed(2), r.has_cost ? (r.profit || 0).toFixed(2) : "",
			r.has_cost && r.net ? oprPct(r.profit, r.net).toFixed(2) : "",
		].map(q).join(",")));
		const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
		const a = document.createElement("a");
		a.href = URL.createObjectURL(blob);
		a.download = `opportunity_profit_${this.data.from_date}_${this.data.to_date}.csv`;
		document.body.appendChild(a);
		a.click();
		setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
	}
}
