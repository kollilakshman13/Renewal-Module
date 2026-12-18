frappe.pages['renewal-dashboard'].on_page_load = function (wrapper) {
	// Rendering happens in on_page_show, inside the shared support layout
};

frappe.pages['renewal-dashboard'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "renewal-dashboard");
	ensureRenewalDashboardFonts();

	const ensureSupportLayoutLoaded = (cb) => {
		if (typeof loadSupportLayout === "function") return cb();
		frappe.require(["/assets/renewal_module/js/issue_themes/support_layout2.js"], () => setTimeout(cb, 10));
		frappe.require(["/assets/renewal_module/css/issue_themes/support_theme2.css"]);
	};

	ensureSupportLayoutLoaded(() => {
		loadSupportLayout(pageWrapper, () => {
			if (!frappe.renewal_dashboard_page || frappe.renewal_dashboard_page.wrapper !== pageWrapper) {
				frappe.renewal_dashboard_page = new RenewalDashboardPage(pageWrapper);
			}
			frappe.renewal_dashboard_page.render();
		});
	});
};

function ensureRenewalDashboardFonts() {
	// same fonts as COF Summary
	if (document.querySelector('link[data-cof-summary-fonts="1"]')) return;
	const link = document.createElement("link");
	link.rel = "stylesheet";
	link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
	link.setAttribute("data-cof-summary-fonts", "1");
	document.head.appendChild(link);
}

const RND_ROUTE = "renewal-dashboard";
const RND_API = "renewal_module.custom_module.page.renewal_dashboard.renewal_dashboard";
const RND_DEFAULT_PERIOD = "This Month";
const RND_EXCLUDED = ["Duplicate", "Void"]; // left out unless picked in the Status filter (same as the server)
// "Comparison by" table: data key and the Renewal List filter a row click sets
const RND_GROUPS = {
	su: { label: "Sales person", field: "sales_user", multi: true },
	br: { label: "Brand", field: "brand", multi: true },
	st: { label: "Sales team", field: "sales_team" },
	cu: { label: "Customer", field: "customer_name" },
};
const RND_MULTI = { sales_user: "sales_users", brand: "brands", status: "statuses" }; // filter key -> state array
const rndEsc = (s) => frappe.utils.escape_html(s == null ? "" : String(s));
// data-go="{...}": the Renewal List filters a click on this element opens (see openList)
const rndGo = (go) => (go ? `data-go="${rndEsc(JSON.stringify(go))}"` : "");
const rndPl = (n, w, many) => `${n} ${n === 1 ? w : many || w + "s"}`;

class RenewalDashboardPage {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.page = frappe.ui.make_app_page({ parent: wrapper, title: "", single_column: true });
		this.state = {
			period: RND_DEFAULT_PERIOD,
			from_date: null,
			to_date: null,
			sales_users: [],
			brands: [],
			statuses: [],
			open: null,
			q: { sales_user: "", brand: "", status: "" },
			gran: null,
			metric: "count",
			cmp: "su"
		};
		this.meta = null;
		this.data = null;
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) return setTimeout(waitForContent, 50);
			$content.empty().append(frappe.render_template("renewal_dashboard", {}));
			this.$root = $("#renewal-dashboard-root");
			this.readUrl(); // a refreshed or shared link brings its filters back
			this.activateSidebarWhenReady();
			this.bindEvents();
			this.renderFilterBar();
			this.fetchMeta();
		};
		waitForContent();
	}

	ref(name) {
		return this.$root.find(`[data-ref="${name}"]`);
	}

	// Highlight "Renewal Dashboard" in the sidebar and open the menus above it
	setActiveSidebar() {
		const $links = $(`.side-nav-link[data-page="${RND_ROUTE}"]`);
		if (!$links.length) return false;
		$(".side-nav-link").removeClass("active-menu");
		$(".side-nav-item").removeClass("active-menu-item");
		$(".menu-parent").removeClass("active");
		$links.each(function () {
			$(this).addClass("active-menu");
			$(this).closest(".side-nav-item").addClass("active-menu-item");
			$(this).parents(".menu-parent").addClass("active");
		});
		if (window.syncSupportSidebarArrows) window.syncSupportSidebarArrows();
		return true;
	}

	// The sidebar is loaded from /support_nav1 asynchronously: retry until our link is there
	activateSidebarWhenReady(tries = 0) {
		if (this.setActiveSidebar() && tries > 0) return;
		if (tries < 20) setTimeout(() => this.activateSidebarWhenReady(tries + 1), 150);
	}

	// ---------- filters in the URL ----------
	// /app/renewal-dashboard?period=Last+Month&sales_user=A&brand=X&status=Active&status=New+Opp
	// Only what differs from the defaults is written, so the plain page keeps a plain URL.

	readUrl() {
		const q = new URLSearchParams(window.location.search);
		if (!Array.from(q.keys()).length) return; // no query: keep the filters this page already has
		const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || "") && !isNaN(Date.parse(v));
		const uniq = (arr) => Array.from(new Set(arr.map((v) => String(v).trim()).filter(Boolean)));
		const st = this.state;
		st.period = q.get("period") || RND_DEFAULT_PERIOD;
		st.from_date = st.to_date = null;
		if (st.period === "Custom") {
			const from = q.get("from"), to = q.get("to");
			if (isDate(from) && isDate(to) && from <= to) { st.from_date = from; st.to_date = to; }
			else st.period = RND_DEFAULT_PERIOD;
		}
		Object.entries(RND_MULTI).forEach(([k, arr]) => (st[arr] = uniq(q.getAll(k))));
		st.open = null;
	}

	// Once the option lists are in: drop anything from the URL that isn't a real option
	checkState() {
		const st = this.state;
		const m = this.meta || {};
		if (m.period_labels && !Object.prototype.hasOwnProperty.call(m.period_labels, st.period)) {
			Object.assign(st, { period: RND_DEFAULT_PERIOD, from_date: null, to_date: null });
		}
		if (m.sales_users) st.sales_users = st.sales_users.filter((v) => m.sales_users.includes(v));
		if (m.brands) st.brands = st.brands.filter((v) => m.brands.includes(v));
		if (m.statuses) st.statuses = st.statuses.filter((v) => m.statuses.includes(v));
	}

	syncUrl() {
		const path = `/app/${RND_ROUTE}`;
		if (window.location.pathname !== path) return; // a late call after leaving the page
		const st = this.state;
		const q = new URLSearchParams();
		if (st.period !== RND_DEFAULT_PERIOD) q.set("period", st.period);
		if (st.period === "Custom" && st.from_date && st.to_date) { q.set("from", st.from_date); q.set("to", st.to_date); }
		Object.entries(RND_MULTI).forEach(([k, arr]) => st[arr].forEach((v) => q.append(k, v)));
		const url = path + (q.toString() ? "?" + q.toString() : "");
		// replaceState: changing a filter doesn't add a Back step
		if (url !== window.location.pathname + window.location.search) {
			window.history.replaceState(window.history.state, "", url);
		}
	}

	isDefaultFilters() {
		const st = this.state;
		return st.period === RND_DEFAULT_PERIOD && !st.sales_users.length && !st.brands.length && !st.statuses.length;
	}

	// ---------- hand-off to the Renewals Report (or the Renewal List view) ----------
	// Every click carries `extra`, on top of the dashboard's own period (End Date) and filters:
	//   status: [..]          replaces the status filter
	//   end_date: [op, val]   replaces the period (e.g. ["<", today]); all_time: true drops it
	//   from / to             a chart bar's dates
	//   sales_user / brand: [..], sales_team / customer_name: "x"
	// The Renewals Report shows it when it can; otherwise the Renewal List view does (see toReportPreset).
	openList(extra) {
		const preset = this.toReportPreset(extra || {});
		if (!preset) return this.openListView(extra);
		frappe.renewals_report_preset = preset; // the report reads it once, on load
		frappe.set_route("renewals-report");
	}

	// The same rows as Renewals Report filters, or null when the report can't show exactly them:
	// it filters one sales user / status at a time and needs an End Date in a period.
	toReportPreset(extra) {
		const st = this.state, d = this.data, g = (d && d.groups) || {};
		if (!d || st.sales_users.length > 1 || st.brands.length > 1 || st.statuses.length > 1) return null;
		if (extra.end_date && !["<", "between"].includes(extra.end_date[0])) return null; // e.g. "no end date"
		const same = (a, b) => a && b && a.length === b.length && a.every((x) => b.includes(x));
		const p = { period: "Custom", from: extra.from || d.period_start, to: extra.to || d.period_end, group: "rn" };
		if (extra.all_time) Object.assign(p, { period: "All time", from: null, to: null });

		// status: one status → the report's Status filter; a whole outcome group → its tile filter
		const statuses = extra.status || st.statuses;
		if (statuses.length === 1) p.status = statuses[0];
		else if (statuses.length) {
			const f = same(statuses, g.won) ? "won" : same(statuses, g.lost) ? "lost" : same(statuses, g.open) ? "open"
				: same(statuses, (g.won || []).concat(g.lost || [])) ? "closed" : null;
			if (!f) return null;
			p.filter = f;
			p.tile = { won: "k-won", lost: "k-lost", open: "k-open" }[f] || "";
			if (f === "lost" || f === "open") p.group = "su";
		}

		// End Date: before today = overdue (any date); a range = Custom dates
		if (extra.end_date) {
			const [op, v] = extra.end_date;
			if (op === "<") Object.assign(p, { period: "All time", from: null, to: null, filter: "overdue", tile: "a-overdue", group: "su" });
			else {
				Object.assign(p, { period: "Custom", from: v[0], to: v[1] });
				if (p.filter === "open" && v[1] < d.today) Object.assign(p, { filter: "overdue", tile: "a-overdue" });
			}
		}

		const users = extra.sales_user || st.sales_users;
		if (users.length) p.sales_user = users[0];
		if (extra.customer_name) p.customer = extra.customer_name;
		// brand and sales team have no filter on the report: its search box finds them
		const brands = extra.brand || st.brands;
		if (brands.length && extra.sales_team) return null; // two searches at once: the list view can do both
		if (brands.length) {
			p.q = brands[0];
			if (extra.brand) p.group = "br";
		}
		if (extra.sales_team) Object.assign(p, { q: extra.sales_team, group: "tm" });
		return p;
	}

	// Renewal List view with the same filters (also the header's "Open renewal list" button)
	openListView(extra) {
		const st = this.state, d = this.data;
		const ro = {};
		if (extra.end_date) ro.end_date = extra.end_date;
		else if (!extra.all_time && d) ro.end_date = ["between", [extra.from || d.period_start, extra.to || d.period_end]];
		const statuses = extra.status || st.statuses;
		ro.status = statuses.length ? ["in", statuses] : ["not in", RND_EXCLUDED];
		const users = extra.sales_user || st.sales_users;
		if (users.length) ro.sales_user = ["in", users];
		const brands = extra.brand || st.brands;
		if (brands.length) ro["Renewal Item.item_brand"] = ["in", brands];
		if (extra.sales_team) ro.sales_team = extra.sales_team;
		if (extra.customer_name) ro.customer_name = extra.customer_name;
		frappe.route_options = ro;
		frappe.set_route("List", "Renewal List");
	}

	// ---------- data ----------

	fetchMeta() {
		this.showLoading("Loading renewals…");
		frappe.call({
			method: `${RND_API}.get_dashboard_meta`,
			callback: (r) => { this.meta = r.message || {}; this.checkState(); this.renderFilterBar(); this.fetchData(); },
			error: () => { this.meta = {}; this.fetchData(); }
		});
	}

	fetchData(isRefresh = false) {
		const st = this.state;
		this.syncUrl(); // every filter change and Reset ends here
		if (st.period === "Custom" && !(st.from_date && st.to_date)) {
			this.renderAll();
			this.hideLoading();
			return;
		}
		this.showLoading(isRefresh ? "Refreshing…" : "Loading renewals…");
		frappe.call({
			method: `${RND_API}.get_dashboard_data`,
			args: {
				period: st.period,
				from_date: st.from_date,
				to_date: st.to_date,
				sales_users: JSON.stringify(st.sales_users),
				brands: JSON.stringify(st.brands),
				statuses: JSON.stringify(st.statuses)
			},
			callback: (r) => {
				if (r && r.message && r.message.status === "success") {
					this.data = r.message;
					this.state.gran = null;
				}
				this.renderAll();
				this.hideLoading();
			},
			error: () => { this.renderAll(); this.hideLoading(); }
		});
	}

	showLoading(text) {
		if (!this.$root) return;
		this.ref("subtitle").text(__(text));
		this.$root.find(".rnd-refresh").addClass("spinning");
		this.$root.addClass("is-loading");
	}

	hideLoading() {
		if (!this.$root) return;
		this.$root.find(".rnd-refresh").removeClass("spinning");
		this.$root.removeClass("is-loading");
	}

	// ₹ in lakhs / crores (same as COF Summary)
	inr(v) {
		v = flt(v);
		if (Math.abs(v) >= 1e7) return "₹" + (v / 1e7).toFixed(2) + " Cr";
		if (Math.abs(v) >= 1e5) return "₹" + (v / 1e5).toFixed(1) + "L";
		return format_currency(v, "INR", 0);
	}

	// ---------- rendering ----------

	renderAll() {
		this.renderFilterBar();
		this.renderSubtitle();
		this.renderBody();
	}

	periodLabels() {
		return (this.data && this.data.period_labels) || (this.meta && this.meta.period_labels) || {};
	}

	renderSubtitle() {
		const st = this.state, d = this.data;
		const f = (s) => (s ? frappe.datetime.str_to_user(s) : "");
		if (st.period === "Custom" && !(st.from_date && st.to_date)) {
			this.ref("subtitle").text(__("Custom · pick a From and To date"));
			return;
		}
		if (!d) { this.ref("subtitle").text(__("Could not load renewal data.")); return; }
		this.ref("subtitle").text(`${__("End date")} ${st.period !== "Custom" ? __(st.period) + " · " : ""}${f(d.period_start)} – ${f(d.period_end)} ${__("compared with")} ${f(d.compare_start)} – ${f(d.compare_end)}`);
	}

	// ---------- filter bar: labelled fields, like COF Summary ----------

	periodGroups() {
		const groups = { THIS: [], LAST: [], NEXT: [], "": [] };
		Object.keys(this.periodLabels()).forEach((k) => {
			const w = k.split(" ")[0].toUpperCase();
			(groups[w] || groups[""]).push(k);
		});
		return Object.entries(groups).filter(([, ks]) => ks.length);
	}

	renderFilterBar() {
		if (!this.$root) return;
		const st = this.state;
		const multiText = (arr) => (!arr.length ? "" : arr[0] + (arr.length > 1 ? ` +${arr.length - 1}` : ""));
		const box = (key, val, ph, clearable) => `
			<button type="button" class="rnd-in ${clearable && val ? "set" : ""} ${st.open === key ? "open" : ""}" data-filter="${key}">
				<span class="t ${val ? "" : "ph"}">${rndEsc(val || ph)}</span>
				${clearable && val ? `<span class="x" data-clear="${key}" title="${__("Clear")}">✕</span>` : `<i>▾</i>`}
			</button>`;
		const field = (key, label, inner) => `<div class="rnd-f ${st.open === key ? "is-open" : ""}"><label>${__(label)}</label>${inner}${st.open === key ? this.dropHtml(key) : ""}</div>`;
		const custom = st.period === "Custom";
		this.ref("fbar").toggleClass("custom", custom).html(`
			${st.open ? `<div class="rnd-backdrop"></div>` : ""}
			${field("period", "Period (end date)", box("period", __(st.period), "", false))}
			${custom ? `<div class="rnd-f"><label>${__("From")}</label><div class="rnd-date" data-date="from_date"></div></div>
			<div class="rnd-f"><label>${__("To")}</label><div class="rnd-date" data-date="to_date"></div></div>` : ""}
			${field("sales_user", "Sales person", box("sales_user", multiText(st.sales_users), __("All sales persons"), true))}
			${field("brand", "Brand", box("brand", multiText(st.brands), __("All brands"), true))}
			${field("status", "Status", box("status", multiText(st.statuses), __("All (no Duplicate / Void)"), true))}
			<button type="button" class="rnd-reset" ${this.isDefaultFilters() ? "disabled" : ""} title="${__("Reset period, sales user, brand and status")}"><span>⟲</span> ${__("Reset filters")}</button>
		`);
		if (custom) this.renderCustomRange();
		const $q = this.$root.find(".rnd-dd-q");
		if ($q.length) {
			$q.trigger("focus");
			const len = $q.val().length;
			$q[0].setSelectionRange(len, len);
		}
		if (st.open) {
			const $btn = this.$root.find(`.rnd-in[data-filter="${st.open}"]`);
			if ($btn.length && $btn[0].getBoundingClientRect().left + 300 > window.innerWidth - 16) this.$root.find(".rnd-dd").addClass("right");
		}
	}

	dropHtml(key) {
		const st = this.state, m = this.meta || {};
		if (key === "period") {
			return `<div class="rnd-dd tall"><div class="rnd-dd-list">${this.periodGroups().map(([g, ks]) =>
				(g ? `<div class="rnd-grp">${g}</div>` : `<div class="rnd-sep"></div>`)
				+ ks.map((k) => `<div class="rnd-opt ${k === st.period ? "on" : ""}" data-filter="period" data-val="${rndEsc(k)}"><span class="lbl">${rndEsc(__(k))}</span></div>`).join("")
			).join("")}</div></div>`;
		}
		// multi-select: chips, search, list (selected first), Clear / Done
		const sel = st[RND_MULTI[key]];
		const all = { sales_user: m.sales_users, brand: m.brands, status: m.statuses }[key] || [];
		const grp = m.groups || {};
		const note = (v) => (key !== "status" ? "" : (grp.won || []).includes(v) ? __("won") : (grp.lost || []).includes(v) ? __("lost") : (grp.open || []).includes(v) ? __("open") : (grp.excluded || []).includes(v) ? __("left out by default") : "");
		const txt = (st.q[key] || "").toLowerCase();
		const hit = (v) => !txt || v.toLowerCase().includes(txt);
		// what was selected when the dropdown opened is listed first (order fixed while it stays open)
		const pinned = (this.pinned || []).filter(hit);
		const rows = pinned.concat(all.filter((v) => hit(v) && !pinned.includes(v)).slice(0, 200));
		return `<div class="rnd-dd wide">
			<div class="rnd-chips">${sel.map((v) => `<span class="rnd-chip">${rndEsc(v)}<span data-rm="${rndEsc(v)}" data-filter="${key}">✕</span></span>`).join("")}</div>
			<input class="rnd-dd-q" data-filter="${key}" value="${rndEsc(st.q[key])}" placeholder="${__("Search")}" autocomplete="off">
			<div class="rnd-dd-list">${rows.length ? rows.map((v) => {
			const on = sel.includes(v), n = note(v);
			return `<div class="rnd-opt ${on ? "sel" : ""}" data-filter="${key}" data-val="${rndEsc(v)}"><span class="rnd-ck">${on ? "✓" : ""}</span><span class="lbl">${rndEsc(v)}</span>${n ? `<small>${n}</small>` : ""}</div>`;
		}).join("") : `<div class="rnd-hint">${__("No match")}</div>`}</div>
			<div class="rnd-dd-foot"><span>${sel.length ? __("{0} selected", [sel.length]) : __("None selected = all")}</span>
				<span><button type="button" data-a="clear" data-filter="${key}">${__("Clear")}</button><button type="button" data-a="done">${__("Done")}</button></span></div>
		</div>`;
	}

	// Custom period: separate From and To date fields (as on COF Summary).
	renderCustomRange() {
		const st = this.state;
		const ctrls = {};
		this.$root.find(".rnd-date").each((_, el) => {
			const key = el.getAttribute("data-date");
			const ctrl = frappe.ui.form.make_control({
				df: {
					fieldtype: "Date",
					fieldname: "rnd_" + key,
					placeholder: key === "from_date" ? __("From date") : __("To date"),
					change: () => {
						const v = ctrl.get_value() || null;
						if (v === st[key]) return;
						st[key] = v;
						if (st.from_date && st.to_date) {
							if (st.from_date > st.to_date) {
								frappe.show_alert({ message: __("From date must be on or before To date"), indicator: "orange" });
								return;
							}
							this.fetchData();
						}
					}
				},
				parent: $(el),
				only_input: true,
				render_input: true
			});
			if (st[key]) ctrl.set_input(st[key]);
			ctrls[key] = ctrl;
		});
		if (!st.from_date && !st.open && ctrls.from_date) setTimeout(() => ctrls.from_date.$input && ctrls.from_date.$input.focus(), 50);
	}

	// ---------- body ----------

	renderBody() {
		const d = this.data;
		const cards = ["actions", "mix", "chart", "stages", "table", "upcoming"];
		if (!d) {
			const msg = this.state.period === "Custom" && !(this.state.from_date && this.state.to_date)
				? __("Pick a From and To date to load the dashboard.") : __("Could not load renewal data.");
			this.ref("kpis").html(`<div class="rnd-card rnd-kpi-empty"><div class="rnd-empty">${msg}</div></div>`);
			cards.forEach((c) => this.ref(c).find(".rnd-card-body").html(`<div class="rnd-empty">—</div>`));
			return;
		}
		this.renderKpis(d);
		this.renderActions(d);
		this.renderMix(d);
		this.renderChart(d);
		this.renderStages(d);
		this.renderTable(d);
		this.renderUpcoming(d);
	}

	// ▲ / ▼ chip against the same dates last year (COF Summary style)
	vs(cur, prev, mode, goodUp = true) {
		if (cur === null || cur === undefined || prev === null || prev === undefined) return "";
		const diff = cur - prev;
		let txt;
		if (mode === "pts") txt = Math.abs(diff).toFixed(1) + " pts";
		else txt = prev ? Math.abs(Math.round((diff / prev) * 100)) + "%" : cur ? "new" : "";
		if (!txt) return "";
		if (Math.round(diff * 10) === 0) return `<span class="rnd-chip">${txt}</span>`;
		return `<span class="rnd-chip ${diff > 0 === goodUp ? "good" : "bad"}">${diff > 0 ? "▲" : "▼"} ${txt}</span>`;
	}

	renderKpis(d) {
		const c = d.cur, p = d.cmp, g = d.groups;
		const tag = (txt, cls, go) => (txt ? `<span class="rnd-tag ${cls || ""}" ${rndGo(go)}>${rndEsc(txt)}</span>` : "");
		const pc = (x) => (x === null || x === undefined ? "—" : flt(x).toFixed(1) + "%");
		const ly = __("last year");
		const tiles = [
			{
				l: __("Renewals due"), v: String(c.n), chip: this.vs(c.n, p.n),
				s: `${c.v_fmt} · ${rndPl(c.customers, "customer")}`,
				x: tag(`${p.n} ${ly}`),
				go: {}
			},
			{
				l: __("Renewed"), v: String(c.won), chip: this.vs(c.won, p.won),
				s: `${c.won_v_fmt} ${__("won")}`,
				x: tag(g.won.join(" · "), "green"),
				go: { status: g.won }
			},
			{
				l: __("Lost"), v: String(c.lost), chip: this.vs(c.lost, p.lost, "pct", false),
				s: `${c.lost_v_fmt} ${__("lost")}`,
				x: tag(`${p.lost} ${ly}`),
				go: { status: g.lost }
			},
			{
				l: __("Still open"), v: String(c.open), attn: c.overdue > 0,
				chip: `<span class="rnd-chip info">${__("to work on")}</span>`,
				s: `${c.open_v_fmt} ${__("not yet renewed or lost")}`,
				x: c.overdue
					? tag(`⏳ ${c.overdue} ${__("past end date")}`, "amber", { status: g.open, end_date: ["between", [d.period_start, this.yesterday(d.today)]] })
					: tag(__("None past end date")),
				go: { status: g.open }
			},
			{
				l: __("Renewal rate"), v: pc(c.rate), chip: c.rate === null ? "" : this.vs(c.rate, p.rate, "pts"),
				s: `${c.won} ${__("won of")} ${c.won + c.lost} ${__("closed")}`,
				x: tag(`${pc(p.rate)} ${ly}`),
				go: { status: g.won.concat(g.lost) }
			},
		];
		this.ref("kpis").html(tiles.map((t) => `
			<div class="rnd-card rnd-kpi ${t.attn ? "attn" : ""}" role="button" tabindex="0" ${rndGo(t.go)} title="${__("Open in Renewals Report")}">
				<div class="rnd-kpi-top"><span>${t.l}</span>${t.chip || ""}</div>
				<div class="rnd-kpi-v">${rndEsc(t.v)}</div><div class="rnd-kpi-s">${rndEsc(t.s)}</div>
				${t.x ? `<div class="rnd-kpi-x">${t.x}</div>` : ""}
			</div>`).join(""));
	}

	yesterday(today) {
		return frappe.datetime.add_days(today, -1);
	}

	renderActions(d) {
		const a = d.actions, g = d.groups, today = d.today;
		const scope = this.state.sales_users.length || this.state.brands.length ? __("selected filters") : __("all renewals");
		this.ref("actions-sub").text(`${__("as of today")} · ${__("open renewals")} · ${scope}`);
		const row = (cls, icon, title, sub, label, go, n) => `
			<div class="rnd-act ${n ? cls : "muted"}">
				<span class="rnd-act-i">${icon}</span>
				<div class="rnd-act-t"><b>${title}</b><small>${sub}</small></div>
				<button type="button" class="rnd-btn" ${n ? rndGo(go) : "disabled"}>${label}</button>
			</div>`;
		const soon = frappe.datetime.add_days(today, a.days);
		this.ref("actions").find(".rnd-card-body").html(
			row("warn", "⏳", `${rndPl(a.overdue.count, "renewal")} ${__("past their end date")}`,
				`${rndEsc(a.overdue.amount)} ${__("still open")}${a.overdue.oldest ? ` · ${__("oldest {0} days", [a.overdue.oldest])}` : ""}: ${__("renew, mark lost or close")}`,
				`${__("Review")} ${a.overdue.count}`, { status: g.open, end_date: ["<", today] }, a.overdue.count)
			+ row("info", "📅", `${rndPl(a.due_soon.count, "renewal")} ${__("due in the next {0} days", [a.days])}`,
				`${rndEsc(a.due_soon.amount)} ${__("to follow up before the end date")}`,
				__("Open"), { status: g.open, end_date: ["between", [today, soon]] }, a.due_soon.count)
			+ row("info", "✉", `${rndPl(a.awaiting.count, "renewal")} ${__("awaiting customer response")}`,
				`${rndEsc(a.awaiting.amount)}${a.awaiting.oldest ? ` · ${__("oldest end date {0} days ago", [a.awaiting.oldest])}` : ""}`,
				__("View"), { status: ["Awaiting Response"], all_time: true }, a.awaiting.count)
			+ (a.no_date.count ? row("info", "?", `${rndPl(a.no_date.count, "open renewal")} ${__("with no end date")}`,
				`${rndEsc(a.no_date.amount)} · ${__("never shows in a period")}`,
				__("Fix"), { status: g.open, end_date: ["is", "not set"] }, a.no_date.count) : "")
			+ `<div class="rnd-note">${__("Counts are as of today, not limited to the period. Click a button to open those renewals.")}</div>`
		);
	}

	renderMix(d) {
		const $b = this.ref("mix").find(".rnd-card-body");
		const list = d.brand_mix || [];
		if (!list.length) { $b.html(`<div class="rnd-empty">${__("No renewals due in this period")}</div>`); return; }
		$b.html(list.map((r) => `
			<div class="rnd-br" ${r.name === "No Brand" ? "" : rndGo({ brand: [r.name] })} title="${rndEsc(`${r.name}: ${r.n} due · ${r.won} renewed · ${r.lost} lost · ${r.open} open`)}">
				<span class="rnd-bn">${rndEsc(r.name)}</span>
				<span class="rnd-bb rnd-stack">${this.stack(r)}</span>
				<span class="rnd-bv"><b>${r.n}</b><em>${rndEsc(r.v_fmt)}</em></span>
			</div>`).join("")
			+ `<div class="rnd-note">${this.legend()} · ${__("A renewal with items of several brands counts under each.")}</div>`);
	}

	// one bar split won / lost / open / other, width = share of the biggest row
	stack(r) {
		const tot = r.won + r.lost + r.open + (r.other || 0) || 1, w = (r.w || 100) / tot;
		return ["won", "lost", "open"].map((k) => (r[k] ? `<span class="s-${k}" style="width:${r[k] * w}%"></span>` : "")).join("")
			+ (r.n - r.won - r.lost - r.open > 0 ? `<span class="s-other" style="width:${(r.n - r.won - r.lost - r.open) * w}%"></span>` : "");
	}

	legend() {
		return `<span class="rnd-leg"><i class="s-won"></i>${__("Renewed")}<i class="s-lost"></i>${__("Lost")}<i class="s-open"></i>${__("Open")}<i class="s-other"></i>${__("Other")}</span>`;
	}

	renderChart(d) {
		const st = this.state;
		const grans = d.grans || [];
		const gran = grans.some((g) => g.key === st.gran) ? st.gran : (grans[0] || {}).key;
		const pts = (d.series || {})[gran] || [];
		const isVal = st.metric === "value";
		const gName = { d: "day", w: "week", m: "month", q: "quarter" }[gran] || "period";
		this.ref("chart-title").text(`${isVal ? __("Renewal value due") : __("Renewals due")} ${__("by")} ${__(gName)}`);
		this.ref("chart-sub").text(isVal ? __("total amount · by end date") : __("count by outcome · by end date"));
		this.ref("chart-segs").html(
			`<div class="rnd-seg">${grans.map((g) => `<button type="button" class="${g.key === gran ? "on" : ""}" data-gran="${g.key}">${rndEsc(g.label)}</button>`).join("")}</div>`
			+ `<div class="rnd-seg"><button type="button" class="${isVal ? "" : "on"}" data-metric="count">${__("Count")}</button><button type="button" class="${isVal ? "on" : ""}" data-metric="value">${__("Value")}</button></div>`
		);
		const $b = this.ref("chart").find(".rnd-card-body");
		if (!pts.length) { $b.html(`<div class="rnd-empty">${__("No data")}</div>`); return; }
		const val = (p) => (isVal ? flt(p.value) : flt(p.count));
		const fmt = (x) => (isVal ? this.inr(x) : String(Math.round(x || 0)));
		// y scale with round ticks (as COF Summary); an empty period still gets a readable axis
		const raw = Math.max(...pts.map(val), isVal ? 1000 : 3);
		const pow = Math.pow(10, Math.floor(Math.log10(raw / 3)));
		let step = [1, 2, 2.5, 5, 10].map((k) => k * pow).find((s) => s * 3 >= raw) || pow * 10;
		if (!isVal) step = Math.max(1, Math.ceil(step));
		const top = step * Math.ceil(raw / step), H = 200;
		const ticks = []; for (let t = 0; t <= top + 1e-9; t += step) ticks.push(t);
		const h = (x) => (Math.max(0, x) / top) * H;
		const every = pts.length > 24 ? 3 : pts.length > 16 ? 2 : 1;
		const grid = ticks.map((t) => `<div class="rnd-gl" style="bottom:${Math.round(h(t))}px"><span>${fmt(t)}</span></div>`).join("");
		const bar = (p) => {
			if (isVal) return p.value ? `<span class="rnd-b1" style="height:${Math.max(2, h(p.value))}px"></span>` : "";
			// stacked count: other at the bottom, then lost, open, won on top
			return `<span class="rnd-stackv">${["other", "lost", "open", "won"].map((k) => (p[k] ? `<span class="s-${k}" style="height:${h(p[k])}px"></span>` : "")).join("")}</span>`;
		};
		const cols = pts.map((p, i) => `
			<div class="rnd-mc ${p.count ? "click" : ""}" data-i="${i}" ${p.count ? rndGo({ from: p.from, to: p.to }) : ""}>
				${bar(p)}<div class="rnd-ml">${i % every === 0 ? rndEsc(p.label) : ""}</div></div>`).join("");
		const empty = !d.cur.n;
		const periodName = st.period === "Custom" ? __("this custom range") : __(st.period).toLowerCase();
		$b.html(`${isVal ? "" : `<div class="rnd-mleg">${this.legend()}</div>`}
			<div class="rnd-chart ${pts.length > 16 ? "dense" : ""}" style="height:${H}px">${grid}<div class="rnd-cols">${cols}</div><div class="rnd-tip" hidden></div>
			${empty ? `<div class="rnd-chart-empty"><b>${__("No renewals due in {0}", [rndEsc(periodName)])}</b></div>` : ""}</div>
			<div class="rnd-note">${__("Hover a bar for figures. Click a bar to open those renewals.")}</div>`);
		const $tip = $b.find(".rnd-tip");
		$b.find(".rnd-mc").on("mouseenter", (e) => {
			const $c = $(e.currentTarget), p = pts[+$c.attr("data-i")];
			const line = (k, label) => `<div><i class="s-${k}"></i>${label}<span>${p[k]}</span></div>`;
			$tip.html(`<b>${rndEsc(p.label)}</b>
				${line("won", __("Renewed"))}${line("lost", __("Lost"))}${line("open", __("Open"))}${p.other ? line("other", __("Other")) : ""}
				<div class="tot">${__("Due")}<span>${p.count} · ${rndEsc(p.value_fmt)}</span></div>`).prop("hidden", false);
			const left = $c.position().left + $c.outerWidth() / 2;
			$tip.css({ left: Math.max(70, Math.min(left, $b.find(".rnd-chart").width() - 70)) });
		}).on("mouseleave", () => $tip.prop("hidden", true));
	}

	renderStages(d) {
		const $b = this.ref("stages").find(".rnd-card-body");
		const list = d.stages || [];
		if (!list.length) { $b.html(`<div class="rnd-empty">${__("No renewals due in this period")}</div>`); return; }
		const bars = list.filter((s) => s.group === "open" || s.group === "other");
		const done = list.filter((s) => s.group === "won" || s.group === "lost");
		const max = Math.max(1, ...bars.map((s) => s.count));
		$b.html(bars.map((s) => `
				<div class="rnd-st" role="button" tabindex="0" ${rndGo({ status: [s.name] })}>
					<span class="rnd-sn">${rndEsc(__(s.name))}<small>${s.group === "open" ? __("open") : __("neither won nor lost")}</small></span>
					<span class="rnd-sb"><span class="${s.group === "other" ? "oth" : ""}" style="width:${Math.max(2, (s.count / max) * 100)}%"></span></span>
					<span class="rnd-sc"><b>${s.count}</b> ${rndEsc(s.amount)}</span>
				</div>`).join("")
			+ (done.length ? `<div class="rnd-st-done">${done.map((s) => `
				<div class="rnd-st" role="button" tabindex="0" ${rndGo({ status: [s.name] })}>
					<span class="rnd-sn ${s.group === "won" ? "ok" : "rej"}">${s.group === "won" ? "✓" : "✕"} ${rndEsc(__(s.name))}</span>
					<span class="rnd-sn rnd-faint">${s.group === "won" ? __("renewed") : __("lost")} · ${__("not in the bars")}</span>
					<span class="rnd-sc"><b>${s.count}</b> ${rndEsc(s.amount)}</span>
				</div>`).join("")}</div>` : "")
			+ `<div class="rnd-note">${__("Bars show renewals still to be decided. Click a status to open those renewals.")}</div>`);
	}

	renderTable(d) {
		const st = this.state, G = RND_GROUPS[st.cmp];
		const $seg = this.ref("groups").empty();
		Object.entries(RND_GROUPS).forEach(([key, g]) => $(`<button type="button">${__(g.label)}</button>`)
			.toggleClass("on", st.cmp === key).on("click", () => { st.cmp = key; this.renderTable(this.data); }).appendTo($seg));
		const rows = (d.table || {})[st.cmp] || [];
		const total = (d.table_total || {})[st.cmp] || 0;
		const pc = (x) => (x === null || x === undefined ? "—" : Math.round(x) + "%");
		const goFor = (r) => (["Not set", "No Brand"].includes(r.name) ? null : { [G.field]: G.multi ? [r.name] : r.name });
		const rateCls = (x) => (x === null || x === undefined ? "" : x >= 70 ? "good" : x < 40 ? "bad" : "");
		const body = rows.length ? rows.map((r, i) => `
			<div class="rnd-tr" ${rndGo(goFor(r))} title="${__("Open in Renewals Report")}">
				<div class="rnd-tn">${rndEsc(r.name)}</div>
				<div class="rnd-tc"><b>${r.n}</b></div>
				<div class="rnd-tc g">${r.won}</div>
				<div class="rnd-tc b">${r.lost}</div>
				<div class="rnd-tc">${r.open}</div>
				<div class="rnd-tc"><span class="rnd-d ${rateCls(r.rate)}">${pc(r.rate)}</span></div>
				<div class="rnd-tc"><b>${rndEsc(r.v_fmt)}</b></div>
				<div class="rnd-tc"><b>#${i + 1}</b></div>
			</div>`).join("") : `<div class="rnd-empty">${__("No renewals for these filters")}</div>`;
		this.ref("table").find(".rnd-card-body").html(`
			<div class="rnd-th"><div>${rndEsc(__(G.label).toUpperCase())}</div><div class="rnd-r">${__("DUE")}</div><div class="rnd-r">${__("RENEWED")}</div><div class="rnd-r">${__("LOST")}</div><div class="rnd-r">${__("OPEN")}</div><div class="rnd-r">${__("RATE")}</div><div class="rnd-r">${__("VALUE")}</div><div class="rnd-r">${__("RANK")}</div></div>
			<div class="rnd-tbody">${body}</div>`);
		this.ref("table-hint").text(!rows.length ? "" : total > rows.length ? __("Top {0} of {1} · by renewals due · rate = renewed ÷ (renewed + lost)", [rows.length, total]) : __("By renewals due · rate = renewed ÷ (renewed + lost)"));
	}

	renderUpcoming(d) {
		const list = d.upcoming || [], days = (d.actions || {}).days || 30;
		this.ref("upcoming-sub").text(`${__("open renewals due in the next {0} days", [days])} · ${__("as of today")} · ${__("soonest first")}`);
		const $b = this.ref("upcoming").find(".rnd-card-body");
		if (!list.length) { $b.html(`<div class="rnd-empty">${__("No open renewals due in the next {0} days", [days])}</div>`); return; }
		$b.html(list.map((r) => `
			<div class="rnd-up" data-doc="${rndEsc(r.name)}" role="button" tabindex="0" title="${__("Open")} ${rndEsc(r.name)}">
				<span class="rnd-days ${r.days <= 7 ? "hot" : ""}">${r.days === 0 ? __("today") : __("in {0} d", [r.days])}</span>
				<div class="rnd-up-t"><b>${rndEsc(r.customer || r.name)}</b><small>${rndEsc(r.product || "")}</small></div>
				<span class="rnd-up-m">${rndEsc(frappe.datetime.str_to_user(r.end_date))}</span>
				<span class="rnd-up-m">${rndEsc(r.sales_user || "")}</span>
				<span class="rnd-tag">${rndEsc(r.status)}</span>
				<b class="rnd-up-v">${rndEsc(r.v_fmt)}</b>
			</div>`).join("")
			+ (list.length >= 12 ? `<div class="rnd-note">${__("Showing the 12 soonest. Use “Open” in Action needed for the full list.")}</div>` : ""));
	}

	// ---------- events ----------

	bindEvents() {
		const me = this;
		const $r = this.$root;
		const st = this.state;
		const arrOf = (key) => st[RND_MULTI[key]];

		$r.on("click", ".rnd-in", function (e) {
			const key = $(this).data("filter");
			if ($(e.target).closest("[data-clear]").length) {
				e.stopPropagation();
				arrOf(key).length = 0;
				st.open = null;
				me.dirty = false;
				me.renderFilterBar();
				me.fetchData();
				return;
			}
			if (st.open && st.open !== key) return me.closeMenu(key);
			if (st.open === key) return me.closeMenu();
			me.openMenu(key);
		});
		$r.on("click", ".rnd-backdrop", () => me.closeMenu());
		$r.on("mousedown", ".rnd-opt", function (e) {
			e.preventDefault();
			const key = $(this).data("filter");
			const val = String($(this).attr("data-val"));
			if (key === "period") {
				st.period = val;
				st.open = null;
				if (val !== "Custom") { st.from_date = null; st.to_date = null; }
				else if (!(st.from_date && st.to_date) && me.data) {
					// as on COF Summary: Custom starts from the range already on screen
					st.from_date = me.data.period_start;
					st.to_date = me.data.period_end;
				}
				me.renderFilterBar();
				me.fetchData();
			} else {
				const arr = arrOf(key);
				const i = arr.indexOf(val);
				i >= 0 ? arr.splice(i, 1) : arr.push(val);
				me.dirty = true;
				me.renderFilterBar();
			}
		});
		$r.on("mousedown", "[data-rm]", function (e) {
			e.preventDefault();
			const arr = arrOf($(this).data("filter"));
			arr.splice(arr.indexOf(String($(this).attr("data-rm"))), 1);
			me.dirty = true;
			me.renderFilterBar();
		});
		$r.on("mousedown", "[data-a]", function (e) {
			e.preventDefault();
			if ($(this).data("a") === "clear") {
				arrOf($(this).data("filter")).length = 0;
				me.dirty = true;
				me.renderFilterBar();
			} else me.closeMenu();
		});
		$r.on("input", ".rnd-dd-q", frappe.utils.debounce(function () {
			st.q[$(this).data("filter")] = $(this).val();
			me.renderFilterBar();
		}, 200));
		$r.on("keydown", ".rnd-dd-q", (e) => { if (e.key === "Escape") me.closeMenu(); });
		$r.on("click", ".rnd-reset", () => {
			Object.assign(st, { period: RND_DEFAULT_PERIOD, from_date: null, to_date: null, sales_users: [], brands: [], statuses: [], open: null, q: { sales_user: "", brand: "", status: "" } });
			me.dirty = false;
			me.renderFilterBar();
			me.fetchData();
		});
		$r.on("click", '[data-act="refresh"]', () => me.fetchData(true));
		$r.on("click", '[data-act="report"]', () => me.openList({}));
		$r.on("click", '[data-act="list"]', () => me.openListView({}));
		$r.on("click", "[data-gran]", function () { st.gran = $(this).data("gran"); me.renderChart(me.data); });
		$r.on("click", "[data-metric]", function () { st.metric = $(this).data("metric"); me.renderChart(me.data); });

		// one renewal: open its form
		$r.on("click keydown", ".rnd-up[data-doc]", function (e) {
			if (e.type === "keydown" && e.key !== "Enter") return;
			frappe.set_route("Form", "Renewal List", $(this).attr("data-doc"));
		});

		// Every tile, bar, row and button carrying data-go opens the Renewals Report with those filters
		const go = (el) => {
			let extra = null;
			try { extra = JSON.parse(el.getAttribute("data-go")); } catch (e) { return; }
			if (extra) me.openList(extra);
		};
		$r.on("click", "[data-go]", function (e) {
			e.stopPropagation();
			go(this);
		});
		$r.on("keydown", "[data-go]", function (e) {
			if (e.key === "Enter" || e.key === " ") {
				e.preventDefault();
				go(this);
			}
		});
	}

	openMenu(key) {
		const st = this.state;
		st.open = key;
		this.pinned = RND_MULTI[key] ? [...st[RND_MULTI[key]]] : [];
		this.renderFilterBar();
	}

	// Multi-select filters apply once, when the dropdown closes (as on COF Summary)
	closeMenu(openNext) {
		const dirty = this.dirty;
		this.dirty = false;
		this.state.q = { sales_user: "", brand: "", status: "" };
		if (openNext) this.openMenu(openNext);
		else { this.state.open = null; this.pinned = []; this.renderFilterBar(); }
		if (dirty) this.fetchData();
	}
}
