frappe.pages['supplier-quotation-dashboard'].on_page_load = function (wrapper) {
	// Rendering happens in on_page_show, inside the shared support layout
};

frappe.pages['supplier-quotation-dashboard'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "supplier-quotation-dashboard");
	ensureSqDashboardFonts();

	const ensureSupportLayoutLoaded = (cb) => {
		if (typeof loadSupportLayout === "function") return cb();
		frappe.require(["/assets/renewal_module/js/issue_themes/support_layout2.js"], () => setTimeout(cb, 10));
		frappe.require(["/assets/renewal_module/css/issue_themes/support_theme2.css"]);
	};

	ensureSupportLayoutLoaded(() => {
		loadSupportLayout(pageWrapper, () => {
			if (!frappe.sq_dashboard_page || frappe.sq_dashboard_page.wrapper !== pageWrapper) {
				frappe.sq_dashboard_page = new SqDashboardPage(pageWrapper);
			}
			frappe.sq_dashboard_page.render();
		});
	});
};

function ensureSqDashboardFonts() {
	// same fonts as COF Summary
	if (document.querySelector('link[data-cof-summary-fonts="1"]')) return;
	const link = document.createElement("link");
	link.rel = "stylesheet";
	link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
	link.setAttribute("data-cof-summary-fonts", "1");
	document.head.appendChild(link);
}

const SQD_ROUTE = "supplier-quotation-dashboard";
const SQD_API = "renewal_module.custom_module.page.supplier_quotation_dashboard.supplier_quotation_dashboard";
const SQD_DEFAULT_PERIOD = "This Month";
// Bar colour per status (COF Summary: blue = normal, amber = needs action)
const SQD_STATUS_CLS = { Draft: "act", Submitted: "", Expired: "exp" };
const SQD_STATUS_NOTE = {
	Draft: "not submitted yet",
	Submitted: "submitted, still valid",
	Expired: "submitted, past Valid Till",
};
// "Comparison by" table: data key, report group, "blank" name, count unit
const SQD_GROUPS = {
	sup: { label: "Supplier", key: "suppliers", group: "sq", blank: null, unit: "Quotes" },
	br: { label: "Brand", key: "brands", group: "br", blank: "No Brand", unit: "Lines" },
	ig: { label: "Item group", key: "groups", group: "ig", blank: "No Item Group", unit: "Lines" },
	sp: { label: "Sales person", key: "sales_persons", group: "sp", blank: null, unit: "Quotes" },
};
const sqdEsc = (s) => frappe.utils.escape_html(s == null ? "" : String(s));
// data-go="{...}": the Supplier Quotation Report preset a click on this element opens (see openReport)
const sqdGo = (go) => (go ? `data-go="${sqdEsc(JSON.stringify(go))}"` : "");
const sqdPl = (n, w, many) => `${n} ${n === 1 ? w : many || w + "s"}`;

class SqDashboardPage {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.page = frappe.ui.make_app_page({ parent: wrapper, title: "", single_column: true });
		this.state = {
			period: SQD_DEFAULT_PERIOD,
			from_date: null,
			to_date: null,
			suppliers: [],
			brands: [],
			sales_persons: [],
			status: "All",
			open: null,
			q: { supplier: "", brand: "", sales_person: "" },
			gran: null,
			metric: "value",
			cmp: "sup"
		};
		this.meta = null;
		this.data = null;
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) return setTimeout(waitForContent, 50);
			$content.empty().append(frappe.render_template("supplier_quotation_dashboard", {}));
			this.$root = $("#sq-dashboard-root");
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

	// Highlight "Supplier Quotation Dashboard" in the sidebar and open the menus above it
	setActiveSidebar() {
		const $links = $(`.side-nav-link[data-page="${SQD_ROUTE}"]`);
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
	// /app/supplier-quotation-dashboard?period=Last+Month&supplier=A&supplier=B&brand=X&status=Draft
	// Only what differs from the defaults is written, so the plain page keeps a plain URL.

	readUrl() {
		const q = new URLSearchParams(window.location.search);
		if (!Array.from(q.keys()).length) return; // no query: keep the filters this page already has
		const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || "") && !isNaN(Date.parse(v));
		const uniq = (arr) => Array.from(new Set(arr.map((v) => String(v).trim()).filter(Boolean)));
		const st = this.state;
		st.period = q.get("period") || SQD_DEFAULT_PERIOD;
		st.from_date = st.to_date = null;
		if (st.period === "Custom") {
			const from = q.get("from"), to = q.get("to");
			if (isDate(from) && isDate(to) && from <= to) {
				st.from_date = from;
				st.to_date = to;
			}
		}
		st.suppliers = uniq(q.getAll("supplier"));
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
			Object.assign(st, { period: SQD_DEFAULT_PERIOD, from_date: null, to_date: null });
		}
		if (m.suppliers) st.suppliers = st.suppliers.filter((s) => m.suppliers.includes(s));
		if (m.brands) st.brands = st.brands.filter((b) => m.brands.includes(b));
		if (m.sales_persons) st.sales_persons = st.sales_persons.filter((p) => m.sales_persons.includes(p));
		if (st.status !== "All" && !(m.statuses || []).includes(st.status)) st.status = "All";
	}

	syncUrl() {
		const path = `/app/${SQD_ROUTE}`;
		if (window.location.pathname !== path) return; // a late call after leaving the page
		const st = this.state;
		const q = new URLSearchParams();
		if (st.period !== SQD_DEFAULT_PERIOD) q.set("period", st.period);
		if (st.period === "Custom" && st.from_date && st.to_date) {
			q.set("from", st.from_date);
			q.set("to", st.to_date);
		}
		st.suppliers.forEach((s) => q.append("supplier", s));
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

	// ---------- hand-off to the Supplier Quotation Report ----------

	// What the report should show for a click: the dashboard's own period (as exact dates),
	// supplier and status, plus whatever the clicked element adds (a status, filter, grouping, search).
	reportPreset(extra) {
		const st = this.state;
		const d = this.data;
		const base = { period: "Custom", from: d && d.period_start, to: d && d.period_end };
		if (st.suppliers.length === 1) base.supplier = st.suppliers[0];
		if (st.status !== "All") base.status = st.status;
		if (st.brands.length === 1) Object.assign(base, { q: st.brands[0] });
		if (st.sales_persons.length === 1) base.sales_person = st.sales_persons[0];
		return Object.assign(base, extra || {});
	}

	openReport(extra) {
		frappe.sq_report_preset = this.reportPreset(extra);
		frappe.set_route("supplier-quotation-report");
	}

	// ---------- data ----------

	fetchMeta() {
		this.showLoading("Loading supplier quotations…");
		frappe.call({
			method: `${SQD_API}.get_dashboard_meta`,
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
		this.showLoading(isRefresh ? "Refreshing…" : "Loading supplier quotations…");
		frappe.call({
			method: `${SQD_API}.get_dashboard_data`,
			args: {
				period: st.period,
				from_date: st.from_date,
				to_date: st.to_date,
				suppliers: JSON.stringify(st.suppliers),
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
		this.$root.find(".sqd-refresh").addClass("spinning");
		this.$root.addClass("is-loading");
	}

	hideLoading() {
		if (!this.$root) return;
		this.$root.find(".sqd-refresh").removeClass("spinning");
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
		if (!d) { this.ref("subtitle").text(__("Could not load supplier quotation data.")); return; }
		const bits = [
			`${st.period !== "Custom" ? __(st.period) + " · " : ""}${f(d.period_start)} – ${f(d.period_end)}`,
			st.brands.length ? `${__("Brand")}: ${st.brands.length === 1 ? st.brands[0] : st.brands.length + " " + __("selected")}` : "",
			st.suppliers.length ? `${__("Supplier")}: ${st.suppliers.length === 1 ? st.suppliers[0] : st.suppliers.length + " " + __("selected")}` : "",
			st.sales_persons.length ? `${__("Sales person")}: ${st.sales_persons.length === 1 ? st.sales_persons[0] : st.sales_persons.length + " " + __("selected")}` : "",
			st.status !== "All" ? `${__("Status")}: ${__(st.status)}` : "",
		].filter(Boolean);
		this.ref("subtitle").text(bits.join("  ·  "));
	}

	// ---------- filter bar: labelled fields, like COF Summary ----------

	// period options grouped THIS / LAST / NEXT / other, with their date range on the right
	periodGroups() {
		const labels = this.periodLabels();
		const groups = { THIS: [], LAST: [], NEXT: [], "": [] };
		Object.keys(labels).forEach((k) => {
			const w = k.split(" ")[0].toUpperCase();
			(groups[w] || groups[""]).push(k);
		});
		return Object.entries(groups).filter(([, ks]) => ks.length);
	}

	renderFilterBar() {
		if (!this.$root) return;
		const st = this.state, m = this.meta || {};
		const multiText = (arr) => (!arr.length ? "" : arr[0] + (arr.length > 1 ? ` +${arr.length - 1}` : ""));
		const box = (key, val, ph, clearable) => `
			<button type="button" class="sqd-in ${clearable && val ? "set" : ""} ${st.open === key ? "open" : ""}" data-filter="${key}">
				<span class="t ${val ? "" : "ph"}">${sqdEsc(val || ph)}</span>
				${clearable && val ? `<span class="x" data-clear="${key}" title="${__("Clear")}">✕</span>` : `<i>▾</i>`}
			</button>`;
		const field = (key, label, inner) => `<div class="sqd-f ${st.open === key ? "is-open" : ""}"><label>${__(label)}</label>${inner}${st.open === key ? this.dropHtml(key) : ""}</div>`;

		const custom = st.period === "Custom";
		const anyFilter = st.suppliers.length || st.brands.length || st.sales_persons.length || st.status !== "All" || st.period !== SQD_DEFAULT_PERIOD;
		this.ref("fbar").toggleClass("custom", custom).html(`
			${st.open ? `<div class="sqd-backdrop"></div>` : ""}
			${field("period", "Period", box("period", __(st.period), "", false))}
			${custom ? `<div class="sqd-f"><label>${__("From")}</label><div class="sqd-date" data-date="from_date"></div></div>
			<div class="sqd-f"><label>${__("To")}</label><div class="sqd-date" data-date="to_date"></div></div>` : ""}
			${field("brand", "Brand", box("brand", multiText(st.brands), __("All brands"), true))}
			${field("supplier", "Supplier", box("supplier", multiText(st.suppliers), __("All suppliers"), true))}
			${field("sales_person", "Sales person", box("sales_person", multiText(st.sales_persons), __("All sales persons"), true))}
			${field("status", "Status", box("status", st.status === "All" ? "" : __(st.status), __("All statuses"), true))}
			<button type="button" class="sqd-reset" ${anyFilter ? "" : "disabled"} title="${__("Reset period, brand, supplier, sales person and status")}"><span>⟲</span> ${__("Reset filters")}</button>
		`);
		if (custom) this.renderCustomRange();
		const $q = this.$root.find(".sqd-dd-q");
		if ($q.length) {
			$q.trigger("focus");
			const len = $q.val().length;
			$q[0].setSelectionRange(len, len);
		}
		if (m && st.open) {
			const $btn = this.$root.find(`.sqd-in[data-filter="${st.open}"]`);
			if ($btn.length && $btn[0].getBoundingClientRect().left + 300 > window.innerWidth - 16) this.$root.find(".sqd-dd").addClass("right");
		}
	}

	dropHtml(key) {
		const st = this.state, m = this.meta || {};
		if (key === "period") {
			return `<div class="sqd-dd tall"><div class="sqd-dd-list">${this.periodGroups().map(([g, ks]) =>
				(g ? `<div class="sqd-grp">${g}</div>` : `<div class="sqd-sep"></div>`)
				+ ks.map((k) => `<div class="sqd-opt ${k === st.period ? "on" : ""}" data-filter="period" data-val="${sqdEsc(k)}"><span class="lbl">${sqdEsc(__(k))}</span></div>`).join("")
			).join("")}</div></div>`;
		}
		if (key === "status") {
			return `<div class="sqd-dd"><div class="sqd-dd-list">${["All"].concat(m.statuses || []).map((s) =>
				`<div class="sqd-opt ${s === st.status ? "on" : ""}" data-filter="status" data-val="${sqdEsc(s)}"><span class="lbl">${sqdEsc(s === "All" ? __("All statuses") : __(s))}</span>${SQD_STATUS_NOTE[s] ? `<small>${SQD_STATUS_NOTE[s]}</small>` : ""}</div>`).join("")}</div></div>`;
		}
		// multi-select: chips, search, list, Clear / Done
		const sel = this.selOf(key);
		const all = (key === "supplier" ? m.suppliers : key === "sales_person" ? m.sales_persons : m.brands) || [];
		const txt = (st.q[key] || "").toLowerCase();
		const hit = (v) => !txt || v.toLowerCase().includes(txt);
		// what was selected when the dropdown opened is listed first (order fixed while it stays open)
		const pinned = (this.pinned || []).filter(hit);
		const rows = pinned.concat(all.filter((v) => hit(v) && !pinned.includes(v)).slice(0, 200));
		return `<div class="sqd-dd wide">
			<div class="sqd-chips">${sel.map((v) => `<span class="sqd-chip">${sqdEsc(v)}<span data-rm="${sqdEsc(v)}" data-filter="${key}">✕</span></span>`).join("")}</div>
			<input class="sqd-dd-q" data-filter="${key}" value="${sqdEsc(st.q[key])}" placeholder="${__("Search")}" autocomplete="off">
			<div class="sqd-dd-list">${rows.length ? rows.map((v) => {
			const on = sel.includes(v);
			return `<div class="sqd-opt ${on ? "sel" : ""}" data-filter="${key}" data-val="${sqdEsc(v)}"><span class="sqd-ck">${on ? "✓" : ""}</span><span class="lbl">${sqdEsc(v)}</span></div>`;
		}).join("") : `<div class="sqd-hint">${__("No match")}</div>`}</div>
			<div class="sqd-dd-foot"><span>${sel.length ? __("{0} selected", [sel.length]) : __("None selected = all")}</span>
				<span><button type="button" data-a="clear" data-filter="${key}">${__("Clear")}</button><button type="button" data-a="done">${__("Done")}</button></span></div>
		</div>`;
	}

	// selected values of a multi-select filter
	selOf(key) {
		const st = this.state;
		return key === "supplier" ? st.suppliers : key === "sales_person" ? st.sales_persons : st.brands;
	}

	// Custom period: separate From and To date fields (as on COF Summary).
	// Loads once both are set and From is not after To.
	renderCustomRange() {
		const st = this.state;
		const ctrls = {};
		this.$root.find(".sqd-date").each((_, el) => {
			const key = el.getAttribute("data-date");
			const ctrl = frappe.ui.form.make_control({
				df: {
					fieldtype: "Date",
					fieldname: "sqd_" + key,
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
		const cards = ["actions", "mix", "chart", "status", "table", "links"];
		if (!d) {
			const msg = this.state.period === "Custom" && !(this.state.from_date && this.state.to_date)
				? __("Pick a From and To date to load the dashboard.") : __("Could not load supplier quotation data.");
			this.ref("kpis").html(`<div class="sqd-card sqd-kpi-empty"><div class="sqd-empty">${msg}</div></div>`);
			cards.forEach((c) => this.ref(c).find(".sqd-card-body").html(`<div class="sqd-empty">—</div>`));
			return;
		}
		this.renderKpis(d);
		this.renderActions(d);
		this.renderMix(d);
		this.renderChart(d);
		this.renderStatus(d);
		this.renderTable(d);
		this.renderLinks(d);
	}

	renderKpis(d) {
		const k = d.kpis, a = d.actions || {};
		const tag = (txt, cls, go) => (txt ? `<span class="sqd-tag ${cls || ""}" ${sqdGo(go)}>${sqdEsc(txt)}</span>` : "");
		const chip = (txt, cls) => `<span class="sqd-chip ${cls || ""}">${sqdEsc(txt)}</span>`;
		const all = (extra) => Object.assign({ period: "All time", from: null, to: null }, extra);
		const stale = (a.stale || {}).count || 0;
		const tiles = [
			{
				l: __("Total quotations"), v: String(k.count),
				s: `${sqdPl(k.suppliers, "supplier")} quoted`,
				x: k.count ? tag(`${__("Avg")} ${k.avg} ${__("per quote")}`, "", { group: "sq", sort: "gross", dir: "desc" }) : "",
				go: { tile: "k-quotes", group: "sq" }
			},
			{
				l: __("Quoted value"), v: k.value,
				s: __("grand total, company currency"),
				x: k.submitted ? tag(`${k.submitted} ${__("submitted")} · ${k.submitted_amt}`, "blue", { status: "Submitted", group: "sq" }) : "",
				go: { tile: "k-value", group: "sup" }
			},
			{
				l: __("Open (Draft)"), v: String(k.draft), chip: chip(__("not submitted"), "info"), attn: stale > 0,
				s: k.draft ? `${k.draft_amt} ${__("awaiting decision")}` : __("No drafts"),
				x: stale ? tag(`⏳ ${stale} ${__("past Valid Till")}`, "amber", all({ status: "Draft", group: "sq", sort: "valid", dir: "asc" })) : tag(__("None past Valid Till")),
				go: { status: "Draft", group: "sq" }
			},
			{
				l: __("Expired"), v: String(k.expired), chip: k.expired ? chip(k.expired_pct, "bad") : "",
				s: `${k.expired_pct} ${__("of quotes in period")}`,
				x: "",
				go: { status: "Expired", group: "sq" }
			},
			{
				l: __("Supplier competition"), v: k.competition,
				s: `${k.multi} ${__("of")} ${sqdPl(k.opps, "opp")} ${__("had 2+ suppliers")}`,
				x: tag(`${__("Avg validity")} ${d.avg_validity}`),
				go: { filter: "cmp", tile: "k-sav", group: "opp" }
			},
		];
		this.ref("kpis").html(tiles.map((t) => `
			<div class="sqd-card sqd-kpi ${t.attn ? "attn" : ""}" role="button" tabindex="0" ${sqdGo(t.go)} title="${__("Show in Supplier Quotation Report")}">
				<div class="sqd-kpi-top"><span>${t.l}</span>${t.chip || ""}</div>
				<div class="sqd-kpi-v">${sqdEsc(t.v)}</div><div class="sqd-kpi-s">${sqdEsc(t.s)}</div>
				${t.x ? `<div class="sqd-kpi-x">${t.x}</div>` : ""}
			</div>`).join(""));
	}

	renderActions(d) {
		const a = d.actions;
		const scope = this.state.suppliers.length || this.state.brands.length || this.state.sales_persons.length ? __("selected filters") : __("all quotations");
		this.ref("actions-sub").text(`${__("as of today")} · ${scope}`);
		// These are all-time numbers, so the report opens on "All time"
		const all = (extra) => Object.assign({ period: "All time", from: null, to: null }, extra);
		const row = (cls, icon, title, sub, label, go, n) => `
			<div class="sqd-act ${n ? cls : "muted"}">
				<span class="sqd-act-i">${icon}</span>
				<div class="sqd-act-t"><b>${title}</b><small>${sub}</small></div>
				<button type="button" class="sqd-btn" ${n ? sqdGo(all(go)) : "disabled"}>${label}</button>
			</div>`;
		const draftsSub = a.drafts.next || `${a.drafts.amount} · ${__("no Valid Till coming up")}`;
		this.ref("actions").find(".sqd-card-body").html(
			row("warn", "⏳", `${sqdPl(a.stale.count, "draft")} ${__("past their Valid Till")}`,
				`${sqdEsc(a.stale.amount)} ${__("still open: submit, mark expired or ask for a fresh quote")}`,
				`${__("Review")} ${a.stale.count}`, { status: "Draft", group: "sq", sort: "valid", dir: "asc" }, a.stale.count)
			+ row("info", "✎", `${sqdPl(a.drafts.count, "draft")} ${__("still valid")}`, sqdEsc(draftsSub),
				__("Open"), { status: "Draft", group: "sq", sort: "valid", dir: "desc" }, a.drafts.count)
			+ row("info", "⌛", `${sqdPl(a.expiring.count, "submitted quote")} ${__("expiring in {0} days", [a.expiring_days])}`,
				`${sqdEsc(a.expiring.amount)} ${__("valid only until the next {0} days", [a.expiring_days])}`,
				__("View"), { filter: "exp", tile: "a-exp", group: "sq" }, a.expiring.count)
			+ `<div class="sqd-note">${__("Counts are as of today, not limited to the period. Click a button to open those quotations.")}</div>`
		);
	}

	renderMix(d) {
		const $b = this.ref("mix").find(".sqd-card-body");
		const list = d.brands || [];
		if (!list.length) { $b.html(`<div class="sqd-empty">${__("No brand on quotation lines in this period")}</div>`); return; }
		$b.html(list.map((r) => {
			const go = r.name === "No Brand" ? { group: "br" } : { q: r.name, group: "br" };
			return `<div class="sqd-br" ${sqdGo(go)} title="${sqdEsc(`${r.name}: ${r.value_fmt} · ${sqdPl(r.count, "line")}`)}">
				<span class="sqd-bn">${sqdEsc(r.name)}</span>
				<span class="sqd-bb"><span style="width:${r.w}%"></span></span>
				<span class="sqd-bv"><b>${sqdEsc(r.value_fmt)}</b><em>${r.share}%</em></span></div>`;
		}).join(""));
	}

	renderChart(d) {
		const st = this.state;
		const grans = d.grans || [];
		const gran = grans.some((g) => g.key === st.gran) ? st.gran : (grans[0] || {}).key;
		const pts = (d.series || {})[gran] || [];
		const isVal = st.metric === "value";
		const gName = { d: "day", w: "week", m: "month", q: "quarter" }[gran] || "period";
		this.ref("chart-title").text(`${isVal ? __("Quoted value") : __("Quotations")} ${__("by")} ${__(gName)}`);
		this.ref("chart-sub").text(isVal ? __("grand total · by quotation date") : __("count · by quotation date"));
		this.ref("chart-segs").html(
			`<div class="sqd-seg">${grans.map((g) => `<button type="button" class="${g.key === gran ? "on" : ""}" data-gran="${g.key}">${sqdEsc(g.label)}</button>`).join("")}</div>`
			+ `<div class="sqd-seg"><button type="button" class="${isVal ? "on" : ""}" data-metric="value">${__("Value")}</button><button type="button" class="${isVal ? "" : "on"}" data-metric="count">${__("Count")}</button></div>`
		);
		const $b = this.ref("chart").find(".sqd-card-body");
		const empty = !d.kpis.count;
		if (!pts.length) { $b.html(`<div class="sqd-empty">${__("No data")}</div>`); return; }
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
		const grid = ticks.map((t) => `<div class="sqd-gl" style="bottom:${h(t)}px"><span>${fmt(t)}</span></div>`).join("");
		const cols = pts.map((p, i) => {
			const go = p.count ? { period: "Custom", from: p.from, to: p.to, group: "sq" } : null;
			return `<div class="sqd-mc ${go ? "click" : ""}" data-i="${i}" ${sqdGo(go)}>
				<span class="sqd-b1" style="height:${val(p) ? Math.max(2, h(val(p))) : 0}px"></span>
				<div class="sqd-ml">${i % every === 0 ? sqdEsc(p.label) : ""}</div></div>`;
		}).join("");
		const periodName = st.period === "Custom" ? __("this custom range") : __(st.period).toLowerCase();
		$b.html(`<div class="sqd-chart ${pts.length > 16 ? "dense" : ""}" style="height:${H}px">${grid}<div class="sqd-cols">${cols}</div><div class="sqd-tip" hidden></div>
			${empty ? `<div class="sqd-chart-empty"><b>${__("No supplier quotations in {0}", [sqdEsc(periodName)])}</b>${d.last_sq ? `<span>${__("Last quotation received")} ${sqdEsc(d.last_sq)}</span>` : ""}</div>` : ""}</div>
			<div class="sqd-note">${__("Hover a bar for figures. Click a bar to open its quotations.")}</div>`);
		// hover tooltip
		const $tip = $b.find(".sqd-tip");
		$b.find(".sqd-mc").on("mouseenter", (e) => {
			const $c = $(e.currentTarget), p = pts[+$c.attr("data-i")];
			$tip.html(`<b>${sqdEsc(p.label)}</b>
				<div><i class="sqd-b1"></i>${__("Quoted value")}<span>${sqdEsc(p.value_fmt)}</span></div>
				<div><i class="sqd-b0"></i>${__("Quotations")}<span>${p.count}</span></div>`).prop("hidden", false);
			const left = $c.position().left + $c.outerWidth() / 2;
			$tip.css({ left: Math.max(70, Math.min(left, $b.find(".sqd-chart").width() - 70)) });
		}).on("mouseleave", () => $tip.prop("hidden", true));
	}

	renderStatus(d) {
		const $b = this.ref("status").find(".sqd-card-body"), k = d.kpis;
		const list = d.stat || [];
		if (!k.count) { $b.html(`<div class="sqd-empty">${__("No supplier quotations in this period")}</div>`); return; }
		const max = Math.max(1, ...list.map((s) => s.count));
		$b.html(list.map((s) => `
				<div class="sqd-st" role="button" tabindex="0" ${sqdGo({ status: s.name, group: "sq" })} title="${sqdEsc(SQD_STATUS_NOTE[s.name] || "")}">
					<span class="sqd-sn">${sqdEsc(__(s.name))}<small>${sqdEsc(SQD_STATUS_NOTE[s.name] || "")}</small></span>
					<span class="sqd-sb"><span class="${SQD_STATUS_CLS[s.name] || ""}" style="width:${s.count ? Math.max(2, (s.count / max) * 100) : 0}%"></span></span>
					<span class="sqd-sc"><b>${s.count}</b> ${sqdEsc(s.amount)}</span>
				</div>`).join("")
			+ `<div class="sqd-st-done">
				<div class="sqd-kv"><span>${__("Avg. validity")}</span><b>${sqdEsc(d.avg_validity)}</b></div>
				<div class="sqd-kv" role="button" tabindex="0" ${sqdGo({ filter: "cmp", tile: "k-sav", group: "opp" })}><span>${__("Opps with 2+ suppliers")}</span><b>${k.multi} ${__("of")} ${k.opps}</b></div>
				<div class="sqd-kv" role="button" tabindex="0" ${sqdGo({ group: "sup" })}><span>${__("Active suppliers")}</span><b>${k.suppliers}</b></div>
			</div>
			<div class="sqd-note">${__("Amber = needs action. Cancelled quotations are left out. Click a status to open those quotations.")}</div>`);
	}

	renderTable(d) {
		const st = this.state, G = SQD_GROUPS[st.cmp];
		const $seg = this.ref("groups").empty();
		Object.entries(SQD_GROUPS).forEach(([key, g]) => $(`<button type="button">${__(g.label)}</button>`)
			.toggleClass("on", st.cmp === key).on("click", () => { st.cmp = key; this.renderTable(this.data); }).appendTo($seg));
		const rows = d[G.key] || [];
		const goFor = (r) => (st.cmp === "sup" ? { supplier: r.name, group: "sq" }
			: st.cmp === "sp" ? { sales_person: r.name, group: "sq" } : r.name === G.blank ? { group: G.group } : { q: r.name, group: G.group });
		const body = rows.length ? rows.map((r, i) => `
			<div class="sqd-tr" ${sqdGo(goFor(r))} title="${__("Open in Supplier Quotation Report")}">
				<div class="sqd-tn">${sqdEsc(r.name)}</div>
				<div class="sqd-tc"><b>${sqdEsc(r.value_fmt)}</b></div>
				<div class="sqd-tc"><b>${r.count}</b></div>
				<div class="sqd-tc sqd-tshare"><span class="sqd-tbar"><span style="width:${r.w}%"></span></span><b>${r.share}%</b></div>
				<div class="sqd-tc"><b>#${i + 1}</b></div>
			</div>`).join("") : `<div class="sqd-empty">${__("No supplier quotations for these filters")}</div>`;
		this.ref("table").find(".sqd-card-body").html(`
			<div class="sqd-th"><div>${sqdEsc(__(G.label).toUpperCase())}</div><div class="sqd-r">${__("QUOTED VALUE")}</div><div class="sqd-r">${__(G.unit).toUpperCase()}</div><div class="sqd-r">${__("SHARE OF PERIOD")}</div><div class="sqd-r">${__("RANK")}</div></div>
			<div class="sqd-tbody">${body}</div>`);
		this.ref("table-hint").text(!rows.length ? "" : st.cmp === "sup" || st.cmp === "sp" ? __("Top {0} · grand total", [rows.length]) : __("Top {0} · line amount before tax", [rows.length]));
	}

	renderLinks(d) {
		const l = d.links;
		this.ref("links-sub").text(`${__("all time")} · ${__("share of {0} quotations", [l.total.toLocaleString("en-IN")])}`);
		this.ref("links").find(".sqd-card-body").html(l.rows.map((r) => `
			<div class="sqd-mv">
				<b>${sqdEsc(r.name)}</b>
				<span class="sqd-bb"><span class="${r.warn ? "warn" : "ok"}" style="width:${r.w}%"></span></span>
				<span>${r.count.toLocaleString("en-IN")}</span>
				<span class="sqd-d ${r.warn ? "bad" : ""}">${sqdEsc(r.share)}</span>
			</div>`).join(""));
	}

	// ---------- events ----------

	bindEvents() {
		const me = this;
		const $r = this.$root;
		const st = this.state;
		const arrOf = (key) => me.selOf(key);

		$r.on("click", ".sqd-in", function (e) {
			const key = $(this).data("filter");
			const $clear = $(e.target).closest("[data-clear]");
			if ($clear.length) {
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
		$r.on("click", ".sqd-backdrop", () => me.closeMenu());
		$r.on("mousedown", ".sqd-opt", function (e) {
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
		$r.on("input", ".sqd-dd-q", frappe.utils.debounce(function () {
			st.q[$(this).data("filter")] = $(this).val();
			me.renderFilterBar();
		}, 200));
		$r.on("keydown", ".sqd-dd-q", (e) => { if (e.key === "Escape") me.closeMenu(); });
		$r.on("click", ".sqd-reset", () => {
			Object.assign(st, { period: SQD_DEFAULT_PERIOD, from_date: null, to_date: null, suppliers: [], brands: [], sales_persons: [], status: "All", open: null, q: { supplier: "", brand: "", sales_person: "" } });
			me.dirty = false;
			me.renderFilterBar();
			me.fetchData();
		});
		$r.on("click", '[data-act="refresh"]', () => me.fetchData(true));
		$r.on("click", '[data-act="report"]', () => me.openReport({ group: "sq" }));
		$r.on("click", "[data-gran]", function () { st.gran = $(this).data("gran"); me.renderChart(me.data); });
		$r.on("click", "[data-metric]", function () { st.metric = $(this).data("metric"); me.renderChart(me.data); });

		// Every tile, bar, row and button carrying data-go opens the Supplier Quotation Report with that preset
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

	// Multi-select filters apply once, when the dropdown closes (as on COF Summary)
	openMenu(key) {
		const st = this.state;
		st.open = key;
		this.pinned = ["supplier", "brand", "sales_person"].includes(key) ? [...this.selOf(key)] : [];
		this.renderFilterBar();
	}

	closeMenu(openNext) {
		const dirty = this.dirty;
		this.dirty = false;
		this.state.q = { supplier: "", brand: "", sales_person: "" };
		if (openNext) this.openMenu(openNext);
		else { this.state.open = null; this.pinned = []; this.renderFilterBar(); }
		if (dirty) this.fetchData();
	}
}
