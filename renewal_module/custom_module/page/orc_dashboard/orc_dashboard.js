frappe.pages['orc-dashboard'].on_page_load = function (wrapper) {
	// Rendering happens in on_page_show, inside the shared support layout
};

frappe.pages['orc-dashboard'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "orc-dashboard");
	ensureOrcDashboardFonts();

	const ensureSupportLayoutLoaded = (cb) => {
		if (typeof loadSupportLayout === "function") return cb();
		frappe.require(["/assets/renewal_module/js/issue_themes/support_layout2.js"], () => setTimeout(cb, 10));
		frappe.require(["/assets/renewal_module/css/issue_themes/support_theme2.css"]);
	};

	ensureSupportLayoutLoaded(() => {
		loadSupportLayout(pageWrapper, () => {
			if (!frappe.orc_dashboard_page || frappe.orc_dashboard_page.wrapper !== pageWrapper) {
				frappe.orc_dashboard_page = new OrcDashboardPage(pageWrapper);
			}
			frappe.orc_dashboard_page.render();
		});
	});
};

function ensureOrcDashboardFonts() {
	// same fonts as COF Summary
	if (document.querySelector('link[data-cof-summary-fonts="1"]')) return;
	const link = document.createElement("link");
	link.rel = "stylesheet";
	link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
	link.setAttribute("data-cof-summary-fonts", "1");
	document.head.appendChild(link);
}

const ORCD_ROUTE = "orc-dashboard";
const ORCD_API = "renewal_module.custom_module.page.orc_dashboard.orc_dashboard";
const ORCD_DEFAULT_PERIOD = "This Month";
// Status rows (as COF Summary stages): amber = needs action; Closed / Duplicate sit under the bars
const ORCD_STAGE_ACT = ["Open", "Approved"];
const ORCD_STAGE_DONE = ["Closed", "Duplicate"];
const ORCD_STAGE_NOTE = {
	"Open": "draft, to approve",
	"Approved": "approved, not paid",
	"Waiting For Payment": "waiting for customer payment",
	"Payout": "payout in progress",
};
// "Comparison by" table: data key, report group, "blank" name, count unit
const ORCD_GROUPS = {
	pt: { label: "Sales partner", key: "partners", group: "pt", blank: "(no partner)", unit: "ORCs" },
	br: { label: "Brand", key: "brands", group: "br", blank: "(no brand)", unit: "Items" },
	ig: { label: "Item group", key: "groups", group: "ig", blank: "(no group)", unit: "Items" },
	ct: { label: "Commission type", key: "ctypes", group: "ct", blank: "(not set)", unit: "Items" },
	sp: { label: "Sales person", key: "sales_persons", group: "sp", blank: null, unit: "ORCs" },
};
const orcdEsc = (s) => frappe.utils.escape_html(s == null ? "" : String(s));
// data-go="{...}": the ORC List Report preset a click on this element opens (see openReport)
const orcdGo = (go) => (go ? `data-go="${orcdEsc(JSON.stringify(go))}"` : "");
const orcdPl = (n, w, many) => `${n} ${n === 1 ? w : many || w + "s"}`;

class OrcDashboardPage {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.page = frappe.ui.make_app_page({ parent: wrapper, title: "", single_column: true });
		this.state = {
			period: ORCD_DEFAULT_PERIOD,
			from_date: null,
			to_date: null,
			partners: [],
			brands: [],
			sales_persons: [],
			status: "All",
			open: null,
			q: { partner: "", brand: "", sales_person: "" },
			gran: null,
			metric: "value",
			cmp: "pt"
		};
		this.meta = null;
		this.data = null;
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) return setTimeout(waitForContent, 50);
			$content.empty().append(frappe.render_template("orc_dashboard", {}));
			this.$root = $("#orc-dashboard-root");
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

	// Highlight "ORC Dashboard" in the sidebar and open the ORC menu above it
	setActiveSidebar() {
		const $links = $(`.side-nav-link[data-page="${ORCD_ROUTE}"]`);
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
	// /app/orc-dashboard?period=Last+Month&partner=A&partner=B&brand=X&status=Closed
	// Only what differs from the defaults is written, so the plain page keeps a plain URL.

	readUrl() {
		const q = new URLSearchParams(window.location.search);
		if (!Array.from(q.keys()).length) return; // no query: keep the filters this page already has
		const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || "") && !isNaN(Date.parse(v));
		const uniq = (arr) => Array.from(new Set(arr.map((v) => String(v).trim()).filter(Boolean)));
		const st = this.state;
		st.period = q.get("period") || ORCD_DEFAULT_PERIOD;
		st.from_date = st.to_date = null;
		if (st.period === "Custom") {
			const from = q.get("from"), to = q.get("to");
			if (isDate(from) && isDate(to) && from <= to) {
				st.from_date = from;
				st.to_date = to;
			}
		}
		st.partners = uniq(q.getAll("partner"));
		st.brands = uniq(q.getAll("brand"));
		st.sales_persons = uniq(q.getAll("sales_person"));
		st.status = q.get("status") || "All";
		st.open = null;
	}

	// Once the option lists are in: drop anything from the URL that isn't a real option
	checkState() {
		const st = this.state;
		const m = this.meta || {};
		if (m.period_labels && !Object.prototype.hasOwnProperty.call(m.period_labels, st.period)) {
			Object.assign(st, { period: ORCD_DEFAULT_PERIOD, from_date: null, to_date: null });
		}
		if (m.partners) st.partners = st.partners.filter((p) => m.partners.includes(p));
		if (m.brands) st.brands = st.brands.filter((b) => m.brands.includes(b));
		if (m.sales_persons) st.sales_persons = st.sales_persons.filter((p) => m.sales_persons.includes(p));
		if (st.status !== "All" && !(m.statuses || []).includes(st.status)) st.status = "All";
	}

	syncUrl() {
		const path = `/app/${ORCD_ROUTE}`;
		if (window.location.pathname !== path) return; // a late call after leaving the page
		const st = this.state;
		const q = new URLSearchParams();
		if (st.period !== ORCD_DEFAULT_PERIOD) q.set("period", st.period);
		if (st.period === "Custom" && st.from_date && st.to_date) {
			q.set("from", st.from_date);
			q.set("to", st.to_date);
		}
		st.partners.forEach((p) => q.append("partner", p));
		st.brands.forEach((b) => q.append("brand", b));
		st.sales_persons.forEach((p) => q.append("sales_person", p));
		if (st.status !== "All") q.set("status", st.status);
		const qs = q.toString();
		const url = path + (qs ? "?" + qs : "");
		// replaceState: changing a filter doesn't add a Back step
		if (url !== window.location.pathname + window.location.search) {
			window.history.replaceState(window.history.state, "", url);
		}
	}

	// ---------- hand-off to the ORC List Report ----------

	// What the report should show for a click: the dashboard's own period (as exact dates),
	// partner and status, plus whatever the clicked element adds (a tile filter, grouping, search).
	reportPreset(extra) {
		const st = this.state;
		const d = this.data;
		const base = { period: "Custom", from: d && d.period_start, to: d && d.period_end };
		if (st.partners.length === 1) base.partner = st.partners[0];
		if (st.sales_persons.length === 1) base.sales_person = st.sales_persons[0];
		if (st.status !== "All") base.status = st.status;
		return Object.assign(base, extra || {});
	}

	openReport(extra) {
		frappe.orc_list_report_preset = this.reportPreset(extra);
		frappe.set_route("orc-list-report");
	}

	// ---------- data ----------

	fetchMeta() {
		this.showLoading("Loading ORC dashboard…");
		frappe.call({
			method: `${ORCD_API}.get_dashboard_meta`,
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
		this.showLoading(isRefresh ? "Refreshing…" : "Loading ORC dashboard…");
		frappe.call({
			method: `${ORCD_API}.get_dashboard_data`,
			args: {
				period: st.period,
				from_date: st.from_date,
				to_date: st.to_date,
				partners: JSON.stringify(st.partners),
				brands: JSON.stringify(st.brands),
				sales_persons: JSON.stringify(st.sales_persons),
				status: st.status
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
		this.$root.find(".orcd-refresh").addClass("spinning");
		this.$root.addClass("is-loading");
	}

	hideLoading() {
		if (!this.$root) return;
		this.$root.find(".orcd-refresh").removeClass("spinning");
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
		if (!d) { this.ref("subtitle").text(__("Could not load ORC data.")); return; }
		const bits = [
			`${st.period !== "Custom" ? __(st.period) + " · " : ""}${f(d.period_start)} – ${f(d.period_end)}`,
			st.partners.length ? `${__("Partner")}: ${st.partners.length === 1 ? st.partners[0] : st.partners.length + " " + __("selected")}` : "",
			st.brands.length ? `${__("Brand")}: ${st.brands.length === 1 ? st.brands[0] : st.brands.length + " " + __("selected")}` : "",
			st.sales_persons.length ? `${__("Sales person")}: ${st.sales_persons.length === 1 ? st.sales_persons[0] : st.sales_persons.length + " " + __("selected")}` : "",
			st.status !== "All" ? `${__("Status")}: ${__(st.status)}` : "",
		].filter(Boolean);
		this.ref("subtitle").text(bits.join("  ·  "));
	}

	// ---------- filter bar: labelled fields, like COF Summary ----------

	// period options grouped THIS / LAST / NEXT / other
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
			<button type="button" class="orcd-in ${clearable && val ? "set" : ""} ${st.open === key ? "open" : ""}" data-filter="${key}">
				<span class="t ${val ? "" : "ph"}">${orcdEsc(val || ph)}</span>
				${clearable && val ? `<span class="x" data-clear="${key}" title="${__("Clear")}">✕</span>` : `<i>▾</i>`}
			</button>`;
		const field = (key, label, inner) => `<div class="orcd-f ${st.open === key ? "is-open" : ""}"><label>${__(label)}</label>${inner}${st.open === key ? this.dropHtml(key) : ""}</div>`;

		const custom = st.period === "Custom";
		const anyFilter = st.partners.length || st.brands.length || st.sales_persons.length || st.status !== "All" || st.period !== ORCD_DEFAULT_PERIOD;
		this.ref("fbar").toggleClass("custom", custom).html(`
			${st.open ? `<div class="orcd-backdrop"></div>` : ""}
			${field("period", "Period", box("period", __(st.period), "", false))}
			${custom ? `<div class="orcd-f"><label>${__("From")}</label><div class="orcd-date" data-date="from_date"></div></div>
			<div class="orcd-f"><label>${__("To")}</label><div class="orcd-date" data-date="to_date"></div></div>` : ""}
			${field("partner", "Sales partner", box("partner", multiText(st.partners), __("All partners"), true))}
			${field("brand", "Brand", box("brand", multiText(st.brands), __("All brands"), true))}
			${field("sales_person", "Sales person", box("sales_person", multiText(st.sales_persons), __("All sales persons"), true))}
			${field("status", "Status", box("status", st.status === "All" ? "" : __(st.status), __("All statuses"), true))}
			<button type="button" class="orcd-reset" ${anyFilter ? "" : "disabled"} title="${__("Reset period, partner, brand, sales person and status")}"><span>⟲</span> ${__("Reset filters")}</button>
		`);
		if (custom) this.renderCustomRange();
		const $q = this.$root.find(".orcd-dd-q");
		if ($q.length) {
			$q.trigger("focus");
			const len = $q.val().length;
			$q[0].setSelectionRange(len, len);
		}
		if (st.open) {
			const $btn = this.$root.find(`.orcd-in[data-filter="${st.open}"]`);
			if ($btn.length && $btn[0].getBoundingClientRect().left + 300 > window.innerWidth - 16) this.$root.find(".orcd-dd").addClass("right");
		}
	}

	dropHtml(key) {
		const st = this.state, m = this.meta || {};
		if (key === "period") {
			return `<div class="orcd-dd tall"><div class="orcd-dd-list">${this.periodGroups().map(([g, ks]) =>
				(g ? `<div class="orcd-grp">${g}</div>` : `<div class="orcd-sep"></div>`)
				+ ks.map((k) => `<div class="orcd-opt ${k === st.period ? "on" : ""}" data-filter="period" data-val="${orcdEsc(k)}"><span class="lbl">${orcdEsc(__(k))}</span></div>`).join("")
			).join("")}</div></div>`;
		}
		if (key === "status") {
			return `<div class="orcd-dd"><div class="orcd-dd-list">${["All"].concat(m.statuses || []).map((s) =>
				`<div class="orcd-opt ${s === st.status ? "on" : ""}" data-filter="status" data-val="${orcdEsc(s)}"><span class="lbl">${orcdEsc(s === "All" ? __("All statuses") : __(s))}</span></div>`).join("")}</div></div>`;
		}
		// multi-select: chips, search, list (selected first), Clear / Done
		const sel = this.selOf(key);
		const all = (key === "partner" ? m.partners : key === "sales_person" ? m.sales_persons : m.brands) || [];
		const txt = (st.q[key] || "").toLowerCase();
		const hit = (v) => !txt || v.toLowerCase().includes(txt);
		// what was selected when the dropdown opened is listed first (order fixed while it stays open)
		const pinned = (this.pinned || []).filter(hit);
		const rows = pinned.concat(all.filter((v) => hit(v) && !pinned.includes(v)).slice(0, 200));
		return `<div class="orcd-dd wide">
			<div class="orcd-chips">${sel.map((v) => `<span class="orcd-chip">${orcdEsc(v)}<span data-rm="${orcdEsc(v)}" data-filter="${key}">✕</span></span>`).join("")}</div>
			<input class="orcd-dd-q" data-filter="${key}" value="${orcdEsc(st.q[key])}" placeholder="${__("Search")}" autocomplete="off">
			<div class="orcd-dd-list">${rows.length ? rows.map((v) => {
			const on = sel.includes(v);
			return `<div class="orcd-opt ${on ? "sel" : ""}" data-filter="${key}" data-val="${orcdEsc(v)}"><span class="orcd-ck">${on ? "✓" : ""}</span><span class="lbl">${orcdEsc(v)}</span></div>`;
		}).join("") : `<div class="orcd-hint">${__("No match")}</div>`}</div>
			<div class="orcd-dd-foot"><span>${sel.length ? __("{0} selected", [sel.length]) : __("None selected = all")}</span>
				<span><button type="button" data-a="clear" data-filter="${key}">${__("Clear")}</button><button type="button" data-a="done">${__("Done")}</button></span></div>
		</div>`;
	}

	// Custom period: separate From and To date fields (as on COF Summary).
	// Loads once both are set and From is not after To.
	renderCustomRange() {
		const st = this.state;
		const ctrls = {};
		this.$root.find(".orcd-date").each((_, el) => {
			const key = el.getAttribute("data-date");
			const ctrl = frappe.ui.form.make_control({
				df: {
					fieldtype: "Date",
					fieldname: "orcd_" + key,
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
		const cards = ["actions", "blockers", "chart", "stages", "table", "econ"];
		if (!d) {
			const msg = this.state.period === "Custom" && !(this.state.from_date && this.state.to_date)
				? __("Pick a From and To date to load the dashboard.") : __("Could not load ORC data.");
			this.ref("kpis").html(`<div class="orcd-card orcd-kpi-empty"><div class="orcd-empty">${msg}</div></div>`);
			cards.forEach((c) => this.ref(c).find(".orcd-card-body").html(`<div class="orcd-empty">—</div>`));
			return;
		}
		this.renderKpis(d);
		this.renderActions(d);
		this.renderBlockers(d);
		this.renderChart(d);
		this.renderStages(d);
		this.renderTable(d);
		this.renderEcon(d);
	}

	renderKpis(d) {
		const k = d.kpis, a = d.actions || {};
		const tag = (txt, cls, go) => (txt ? `<span class="orcd-tag ${cls || ""}" ${orcdGo(go)}>${orcdEsc(txt)}</span>` : "");
		const chip = (txt, cls) => `<span class="orcd-chip ${cls || ""}">${orcdEsc(txt)}</span>`;
		const all = (extra) => Object.assign({ period: "All time", from: null, to: null }, extra);
		const approved = (a.approved || {}).count || 0;
		const tiles = [
			{
				l: __("ORC records"), v: String(k.count),
				s: `${orcdPl(k.partners, "partner")} · ${orcdPl(k.customers, "customer")}`,
				x: "",
				go: { group: "orc" }
			},
			{
				l: __("Commission"), v: k.sub_total,
				s: __("sub total before TDS"),
				x: tag(`${__("TDS")} ${k.tds}`, "", { tile: "k-net", group: "orc" }),
				go: { tile: "k-orc", group: "pt" }
			},
			{
				l: __("Net payable"), v: k.grand_total,
				s: __("grand total to partners"),
				x: "",
				go: { tile: "k-net", group: "orc" }
			},
			{
				l: __("Pending payout"), v: String(k.pending), chip: chip(__("not closed"), "info"), attn: k.pending > 0,
				s: k.pending ? `${k.pending_amt} ${__("not yet closed")}` : __("Nothing pending"),
				x: approved ? tag(`⏳ ${approved} ${__("approved, not paid")}`, "amber", all({ filter: "s:Approved", tile: "f-Approved", group: "pt" })) : tag(__("No approved ORCs waiting")),
				go: { filter: "pay", tile: "k-pay", group: "orc" }
			},
			{
				l: __("Paid & closed"), v: String(k.closed),
				s: `${k.closed_amt} ${__("settled")}`,
				x: "",
				go: { filter: "paid", tile: "k-paid", group: "pt" }
			},
		];
		this.ref("kpis").html(tiles.map((t) => `
			<div class="orcd-card orcd-kpi ${t.attn ? "attn" : ""}" role="button" tabindex="0" ${orcdGo(t.go)} title="${__("Show in ORC List Report")}">
				<div class="orcd-kpi-top"><span>${t.l}</span>${t.chip || ""}</div>
				<div class="orcd-kpi-v">${orcdEsc(t.v)}</div><div class="orcd-kpi-s">${orcdEsc(t.s)}</div>
				${t.x ? `<div class="orcd-kpi-x">${t.x}</div>` : ""}
			</div>`).join(""));
	}

	renderActions(d) {
		const a = d.actions;
		const scope = this.state.partners.length || this.state.sales_persons.length ? __("selected filters") : __("all ORCs");
		this.ref("actions-sub").text(`${__("as of today")} · ${scope}`);
		// These are all-time numbers, so the report opens on "All time"
		const all = (extra) => Object.assign({ period: "All time", from: null, to: null }, extra);
		const btn = (label, go, n) => `<button type="button" class="orcd-btn" ${n ? orcdGo(all(go)) : "disabled"}>${label}</button>`;
		const row = (cls, icon, title, sub, buttons, n) => `
			<div class="orcd-act ${n ? cls : "muted"}">
				<span class="orcd-act-i">${icon}</span>
				<div class="orcd-act-t"><b>${title}</b><small>${sub}</small></div>
				<div class="orcd-act-b">${buttons}</div>
			</div>`;
		const pay = a.waiting.count + a.payout.count;
		this.ref("actions").find(".orcd-card-body").html(
			row("warn", "⏳", `${orcdPl(a.approved.count, "approved ORC")} ${__("not yet paid")}`,
				`${orcdEsc(a.approved.amount)} ${__("net payable to sales partners")}`,
				btn(`${__("Review")} ${a.approved.count}`, { filter: "s:Approved", tile: "f-Approved", group: "pt" }, a.approved.count), a.approved.count)
			+ row("info", "₹", `${pay} ${__("in payment stage")}`,
				`${a.waiting.count} ${__("Waiting For Payment")} (${orcdEsc(a.waiting.amount)}) · ${a.payout.count} ${__("Payout")} (${orcdEsc(a.payout.amount)})`,
				btn(__("Waiting"), { filter: "s:Waiting For Payment", tile: "f-Waiting For Payment", group: "orc" }, a.waiting.count)
				+ btn(__("Payout"), { filter: "s:Payout", tile: "f-Payout", group: "orc" }, a.payout.count), pay)
			+ row("info", "✎", `${orcdPl(a.open.count, "Open draft")} ${__("to approve")} · ${orcdPl(a.duplicate.count, "duplicate")}`,
				`${__("Open")} ${orcdEsc(a.open.amount)} · ${__("Duplicate drafts")} ${orcdEsc(a.duplicate.amount)} ${__("to cancel or delete")}`,
				btn(`${__("Approve")} ${a.open.count}`, { filter: "open", tile: "k-open", group: "orc" }, a.open.count)
				+ btn(`${__("Duplicates")} ${a.duplicate.count}`, { filter: "dup", tile: "f-dup", group: "orc" }, a.duplicate.count), a.open.count + a.duplicate.count)
			+ `<div class="orcd-note">${__("Counts are as of today, not limited to the period. Click a button to open those ORCs.")}</div>`
		);
	}

	renderBlockers(d) {
		const inv = d.actions.invoices, led = d.actions.ledger;
		const all = (extra) => Object.assign({ period: "All time", from: null, to: null }, extra);
		const bar = (title, val, pct, cls, note, go) => `
			<div class="orcd-blk" role="button" tabindex="0" ${orcdGo(all(go))}>
				<div class="orcd-blk-top"><b>${title}</b><span><b>${pct}%</b> ${orcdEsc(val)}</span></div>
				<span class="orcd-bb"><span class="${cls}" style="width:${Math.max(pct ? 1 : 0, pct)}%"></span></span>
				<small>${note}</small>
			</div>`;
		this.ref("blockers").find(".orcd-card-body").html(
			bar(__("Customer invoices outstanding"), `${inv.outstanding} ${__("of")} ${inv.amount}`, inv.pct, "warn",
				`${inv.unpaid} ${__("of")} ${orcdPl(inv.count, "invoice")} ${__("still unpaid, across")} ${orcdPl(inv.partners, "partner")}`,
				{ filter: "inv", tile: "a-inv", group: "orc" })
			+ bar(__("Partner ledger paid"), `${led.paid} ${__("of")} ${led.total}`, led.pct, "ok",
				`${orcdEsc(led.outstanding)} ${__("outstanding across")} ${orcdPl(led.count, "transaction line")}`,
				{ filter: "pay", tile: "k-pay", group: "pt" })
			+ `<div class="orcd-note">${__("Amber = customer money still to come in. Click a bar to open those ORCs.")}</div>`
		);
	}

	renderChart(d) {
		const st = this.state;
		const grans = d.grans || [];
		const gran = grans.some((g) => g.key === st.gran) ? st.gran : (grans[0] || {}).key;
		const pts = (d.series || {})[gran] || [];
		const isVal = st.metric === "value";
		const gName = { d: "day", w: "week", m: "month", q: "quarter" }[gran] || "period";
		this.ref("chart-title").text(`${isVal ? __("Commission") : __("ORCs created")} ${__("by")} ${__(gName)}`);
		this.ref("chart-sub").text(isVal ? __("sub total before TDS · by ORC creation date") : __("count · by ORC creation date"));
		this.ref("chart-segs").html(
			`<div class="orcd-seg">${grans.map((g) => `<button type="button" class="${g.key === gran ? "on" : ""}" data-gran="${g.key}">${orcdEsc(g.label)}</button>`).join("")}</div>`
			+ `<div class="orcd-seg"><button type="button" class="${isVal ? "on" : ""}" data-metric="value">${__("Value")}</button><button type="button" class="${isVal ? "" : "on"}" data-metric="count">${__("Count")}</button></div>`
		);
		const $b = this.ref("chart").find(".orcd-card-body");
		const empty = !d.kpis.count;
		if (!pts.length) { $b.html(`<div class="orcd-empty">${__("No data")}</div>`); return; }
		const val = (p) => (isVal ? flt(p.value) : flt(p.count));
		const fmt = (x) => (isVal ? this.inr(x) : String(Math.round(x || 0)));
		// y scale with round ticks (as COF Summary)
		// an empty period still gets a readable axis (₹0 / ₹500 / ₹1,000 or 0 / 1 / 2 / 3), never ₹0 / ₹1 / ₹0
		const raw = Math.max(...pts.map(val), isVal ? 1000 : 3);
		const pow = Math.pow(10, Math.floor(Math.log10(raw / 3)));
		let step = [1, 2, 2.5, 5, 10].map((k) => k * pow).find((s) => s * 3 >= raw) || pow * 10;
		if (!isVal) step = Math.max(1, Math.ceil(step)); // counts: whole numbers only
		const top = step * Math.ceil(raw / step), H = 200;
		const ticks = []; for (let t = 0; t <= top + 1e-9; t += step) ticks.push(t);
		const h = (x) => Math.round((Math.max(0, x) / top) * H);
		const every = pts.length > 24 ? 3 : pts.length > 16 ? 2 : 1;
		const grid = ticks.map((t) => `<div class="orcd-gl" style="bottom:${h(t)}px"><span>${fmt(t)}</span></div>`).join("");
		const cols = pts.map((p, i) => {
			const go = p.count ? { period: "Custom", from: p.from, to: p.to, group: "orc" } : null;
			return `<div class="orcd-mc ${go ? "click" : ""}" data-i="${i}" ${orcdGo(go)}>
				<span class="orcd-b1" style="height:${val(p) ? Math.max(2, h(val(p))) : 0}px"></span>
				<div class="orcd-ml">${i % every === 0 ? orcdEsc(p.label) : ""}</div></div>`;
		}).join("");
		const periodName = st.period === "Custom" ? __("this custom range") : __(st.period).toLowerCase();
		$b.html(`<div class="orcd-chart ${pts.length > 16 ? "dense" : ""}" style="height:${H}px">${grid}<div class="orcd-cols">${cols}</div><div class="orcd-tip" hidden></div>
			${empty ? `<div class="orcd-chart-empty"><b>${__("No ORC records in {0}", [orcdEsc(periodName)])}</b>${d.last_orc ? `<span>${__("Last ORC created")} ${orcdEsc(d.last_orc)}</span>` : ""}</div>` : ""}</div>
			<div class="orcd-note">${__("Hover a bar for figures. Click a bar to open its ORCs.")}</div>`);
		// hover tooltip
		const $tip = $b.find(".orcd-tip");
		$b.find(".orcd-mc").on("mouseenter", (e) => {
			const $c = $(e.currentTarget), p = pts[+$c.attr("data-i")];
			$tip.html(`<b>${orcdEsc(p.label)}</b>
				<div><i class="orcd-b1"></i>${__("Commission")}<span>${orcdEsc(p.value_fmt)}</span></div>
				<div><i class="orcd-b0"></i>${__("ORCs")}<span>${p.count}</span></div>`).prop("hidden", false);
			const left = $c.position().left + $c.outerWidth() / 2;
			$tip.css({ left: Math.max(70, Math.min(left, $b.find(".orcd-chart").width() - 70)) });
		}).on("mouseleave", () => $tip.prop("hidden", true));
	}

	renderStages(d) {
		const $b = this.ref("stages").find(".orcd-card-body");
		const list = d.stages || [];
		if (!list.some((s) => s.count)) { $b.html(`<div class="orcd-empty">${__("No ORC records in this period")}</div>`); return; }
		const goFor = (s) => (s.name === "Duplicate" ? { filter: "dup", tile: "f-dup", group: "orc" } : { filter: "s:" + s.name, tile: "f-" + s.name, group: "orc" });
		const open = list.filter((s) => !ORCD_STAGE_DONE.includes(s.name)), done = list.filter((s) => ORCD_STAGE_DONE.includes(s.name));
		const max = Math.max(1, ...open.map((s) => s.count));
		$b.html(open.map((s) => `
				<div class="orcd-st" role="button" tabindex="0" ${orcdGo(goFor(s))}>
					<span class="orcd-sn">${orcdEsc(__(s.name))}<small>${orcdEsc(ORCD_STAGE_NOTE[s.name] || "")}</small></span>
					<span class="orcd-sb"><span class="${ORCD_STAGE_ACT.includes(s.name) ? "act" : ""}" style="width:${s.count ? Math.max(2, (s.count / max) * 100) : 0}%"></span></span>
					<span class="orcd-sc"><b>${s.count}</b> ${orcdEsc(s.amount)}</span>
				</div>`).join("")
			+ (done.length ? `<div class="orcd-st-done">${done.map((s) => `
				<div class="orcd-st" role="button" tabindex="0" ${orcdGo(goFor(s))}>
					<span class="orcd-sn ${s.name === "Closed" ? "ok" : "rej"}">${s.name === "Closed" ? "✓" : "✕"} ${orcdEsc(__(s.name))}</span>
					<span class="orcd-sn orcd-faint">${__("not in the bars")}</span>
					<span class="orcd-sc"><b>${s.count}</b> ${orcdEsc(s.amount)}</span>
				</div>`).join("")}</div>` : "")
			+ `<div class="orcd-note">${__("Bars show ORCs still in progress. Amber = needs action. Click a status to open those ORCs.")}</div>`);
	}

	renderTable(d) {
		const st = this.state, G = ORCD_GROUPS[st.cmp];
		const $seg = this.ref("groups").empty();
		Object.entries(ORCD_GROUPS).forEach(([key, g]) => $(`<button type="button">${__(g.label)}</button>`)
			.toggleClass("on", st.cmp === key).on("click", () => { st.cmp = key; this.renderTable(this.data); }).appendTo($seg));
		const rows = d[G.key] || [];
		const goFor = (r) => (r.name === G.blank ? { group: G.group } : st.cmp === "pt" ? { partner: r.name, group: "orc" }
			: st.cmp === "sp" ? { sales_person: r.name, group: "orc" } : { q: r.name, group: G.group });
		const body = rows.length ? rows.map((r, i) => `
			<div class="orcd-tr" ${orcdGo(goFor(r))} title="${__("Open in ORC List Report")}">
				<div class="orcd-tn">${orcdEsc(r.name)}</div>
				<div class="orcd-tc"><b>${orcdEsc(r.value_fmt)}</b></div>
				<div class="orcd-tc"><b>${r.count}</b></div>
				<div class="orcd-tc orcd-tshare"><span class="orcd-tbar"><span style="width:${r.w}%"></span></span><b>${r.share}%</b></div>
				<div class="orcd-tc"><b>#${i + 1}</b></div>
			</div>`).join("") : `<div class="orcd-empty">${__("No ORC records for these filters")}</div>`;
		this.ref("table").find(".orcd-card-body").html(`
			<div class="orcd-th"><div>${orcdEsc(__(G.label).toUpperCase())}</div><div class="orcd-r">${__("COMMISSION")}</div><div class="orcd-r">${__(G.unit).toUpperCase()}</div><div class="orcd-r">${__("SHARE OF PERIOD")}</div><div class="orcd-r">${__("RANK")}</div></div>
			<div class="orcd-tbody">${body}</div>`);
		this.ref("table-hint").text(!rows.length ? "" : st.cmp === "pt" || st.cmp === "sp" ? __("Top {0} · commission before TDS", [rows.length]) : __("Top {0} · ORC item commission", [rows.length]));
	}

	renderEcon(d) {
		const e = d.econ;
		this.ref("econ").find(".orcd-card-body").html(`
			<div class="orcd-econ">
				<div><span>${__("Deal value")}</span><b>${orcdEsc(e.deal)}</b></div>
				<div><span>${__("Margin")}</span><b>${orcdEsc(e.margin)}</b></div>
				<div><span>${__("Commission")}</span><b>${orcdEsc(e.commission)}</b></div>
				<div><span>${__("Commission % of deal")}</span><b>${orcdEsc(e.pct_deal)}</b></div>
				<div><span>${__("Commission % of margin")}</span><b>${orcdEsc(e.pct_margin)}</b></div>
			</div>
			<div class="orcd-note">${__("Commission by brand, item group or commission type: use the Comparison table above.")}</div>`);
	}

	// ---------- events ----------

	bindEvents() {
		const me = this;
		const $r = this.$root;
		const st = this.state;
		const arrOf = (key) => me.selOf(key);

		$r.on("click", ".orcd-in", function (e) {
			const key = $(this).data("filter");
			if ($(e.target).closest("[data-clear]").length) {
				e.stopPropagation();
				if (key === "status") st.status = "All"; else arrOf(key).length = 0;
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
		$r.on("click", ".orcd-backdrop", () => me.closeMenu());
		$r.on("mousedown", ".orcd-opt", function (e) {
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
			} else if (key === "status") {
				st.status = val;
				st.open = null;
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
		$r.on("input", ".orcd-dd-q", frappe.utils.debounce(function () {
			st.q[$(this).data("filter")] = $(this).val();
			me.renderFilterBar();
		}, 200));
		$r.on("keydown", ".orcd-dd-q", (e) => { if (e.key === "Escape") me.closeMenu(); });
		$r.on("click", ".orcd-reset", () => {
			Object.assign(st, { period: ORCD_DEFAULT_PERIOD, from_date: null, to_date: null, partners: [], brands: [], sales_persons: [], status: "All", open: null, q: { partner: "", brand: "", sales_person: "" } });
			me.dirty = false;
			me.renderFilterBar();
			me.fetchData();
		});
		$r.on("click", '[data-act="refresh"]', () => me.fetchData(true));
		$r.on("click", '[data-act="report"]', () => me.openReport({ group: "orc" }));
		$r.on("click", "[data-gran]", function () { st.gran = $(this).data("gran"); me.renderChart(me.data); });
		$r.on("click", "[data-metric]", function () { st.metric = $(this).data("metric"); me.renderChart(me.data); });

		// Every tile, bar, row and button carrying data-go opens the ORC List Report with that preset
		const go = (el) => {
			let extra = null;
			try { extra = JSON.parse(el.getAttribute("data-go")); } catch (e) { return; }
			if (extra) me.openReport(extra);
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

	// selected values of a multi-select filter
	selOf(key) {
		const st = this.state;
		return key === "partner" ? st.partners : key === "sales_person" ? st.sales_persons : st.brands;
	}

	openMenu(key) {
		const st = this.state;
		st.open = key;
		this.pinned = ["partner", "brand", "sales_person"].includes(key) ? [...this.selOf(key)] : [];
		this.renderFilterBar();
	}

	// Multi-select filters apply once, when the dropdown closes (as on COF Summary)
	closeMenu(openNext) {
		const dirty = this.dirty;
		this.dirty = false;
		this.state.q = { partner: "", brand: "", sales_person: "" };
		if (openNext) this.openMenu(openNext);
		else { this.state.open = null; this.pinned = []; this.renderFilterBar(); }
		if (dirty) this.fetchData();
	}
}
