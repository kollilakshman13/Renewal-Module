// Approval Dashboard
// Route: approval-dashboard
// The requests behind these numbers are on the Approval Request page (approval-request-v3).

const APPRD_ROUTE = "approval-dashboard";
const APPRD_LIST_ROUTE = "approval-request-v3";
const APPRD_DEFAULT_PERIOD = "This Month";
const APPRD_ALL_TIME = "All time";
const APPRD_API = "renewal_module.custom_module.page.approval_dashboard.approval_dashboard";

frappe.pages["approval-dashboard"].on_page_load = function () {
	// Rendering happens in on_page_show, inside the shared support layout
};

frappe.pages["approval-dashboard"].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", APPRD_ROUTE);
	ensureApprovalDashboardFont();

	const ensureSupportLayoutLoaded = (cb) => {
		if (typeof loadSupportLayout === "function") return cb();
		frappe.require(["/assets/renewal_module/js/issue_themes/support_layout2.js"], () => setTimeout(cb, 10));
		frappe.require(["/assets/renewal_module/css/issue_themes/support_theme2.css"]);
	};

	ensureSupportLayoutLoaded(() => {
		loadSupportLayout(pageWrapper, () => {
			if (!frappe.approval_dashboard_page || frappe.approval_dashboard_page.wrapper !== pageWrapper) {
				frappe.approval_dashboard_page = new ApprovalDashboardPage(pageWrapper);
			}
			frappe.approval_dashboard_page.render();
		});
	});
};

const APPRD_TYPES = { PT: "Payment terms", ORC: "ORC", COF: "Customer Order Form" };
// Bar colour per status: blue = normal, amber = needs action
const APPRD_STATUS_CLS = { Pending: "act", Rejected: "exp" };
const APPRD_STATUS_NOTE = { Pending: "waiting for a decision", Approved: "decided", Rejected: "decided" };
// "Comparison by" table: data key and the list filter a row opens
const APPRD_GROUPS = {
	cust: { label: "Customer", key: "customers" },
	raiser: { label: "Raised by", key: "raisers" },
};
// Multi-select filters: state key, option list, texts
const APPRD_MULTI = {
	customer: { state: "customers", label: "Customer", all: "All customers" },
	raiser: { state: "raisers", label: "Raised by", all: "Anyone" },
};
const apprdEsc = (s) => frappe.utils.escape_html(s == null ? "" : String(s));
// data-go="{...}": the Approval Request list filters a click on this element opens (see openList)
const apprdGo = (go) => (go ? `data-go="${apprdEsc(JSON.stringify(go))}"` : "");
const apprdPl = (n, w) => `${n} ${n === 1 ? w : w + "s"}`;

// Same font link as the Approval Request page
function ensureApprovalDashboardFont() {
	if (document.querySelector('link[data-approval-request-v3-fonts="1"]')) return;
	const link = document.createElement("link");
	link.rel = "stylesheet";
	link.href = "https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&display=swap";
	link.setAttribute("data-approval-request-v3-fonts", "1");
	document.head.appendChild(link);
}

class ApprovalDashboardPage {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.page = frappe.ui.make_app_page({ parent: wrapper, title: "", single_column: true });
		this.state = Object.assign(this.defaultFilters(), { gran: null, metric: "value", cmp: "cust" });
		this.data = null;
		this.options = {};
	}

	defaultFilters() {
		return {
			scope: "all", period: APPRD_DEFAULT_PERIOD, from_date: null, to_date: null, category: "All", customers: [], raisers: [], status: "All",
			open: null, q: { customer: "", raiser: "" },
		};
	}

	render() {
		const $content = $("#support-page-content");
		if (!$content.length) {
			setTimeout(() => this.render(), 50);
			return;
		}
		if (frappe.get_route()[0] !== APPRD_ROUTE) return; // left the page while the layout was loading
		$content.empty().append(frappe.render_template("approval_dashboard", {}));
		this.$root = $content.find("#approval-dashboard-root");
		this.readUrl(); // a refreshed or shared link brings its filters back
		this.activateSidebarWhenReady();
		this.bindEvents();
		this.renderFilterBar();
		this.fetchData();
	}

	ref(name) {
		return this.$root.find(`[data-ref="${name}"]`);
	}

	body(name) {
		return this.ref(name).find(".apprd-card-body");
	}

	// The sidebar is loaded asynchronously: retry until our link is there
	activateSidebarWhenReady(tries = 0) {
		if (frappe.get_route()[0] !== APPRD_ROUTE) return;
		const $link = $(`.side-nav-link[data-page="${APPRD_ROUTE}"]`);
		if ($link.length) {
			$(".side-nav-link").removeClass("active-menu");
			$(".side-nav-item").removeClass("active-menu-item");
			$(".menu-parent").removeClass("active");
			$link.addClass("active-menu");
			$link.closest(".side-nav-item").addClass("active-menu-item");
			$link.parents(".menu-parent").addClass("active");
			if (window.syncSupportSidebarArrows) window.syncSupportSidebarArrows();
			if (tries > 0) return;
		}
		if (tries < 20) setTimeout(() => this.activateSidebarWhenReady(tries + 1), 150);
	}

	// ---------- filters in the URL ----------
	// /app/approval-dashboard?show=my&period=Last+Month&type=PT&customer=A&customer=B&raised_by=X&status=Pending
	// Only what differs from the defaults is written, so the plain page keeps a plain URL.

	readUrl() {
		const q = new URLSearchParams(window.location.search);
		if (!Array.from(q.keys()).length) return; // no query: keep the filters this page already has
		frappe.route_options = null; // Frappe copies the query here; don't let it filter the next list
		const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || "") && !isNaN(Date.parse(v));
		const uniq = (arr) => Array.from(new Set(arr.map((v) => v.trim()).filter(Boolean)));
		const st = Object.assign(this.state, this.defaultFilters());
		st.scope = q.get("show") || "all";
		st.period = q.get("period") || APPRD_DEFAULT_PERIOD;
		const from = q.get("from"), to = q.get("to");
		if (st.period === "Custom" && isDate(from) && isDate(to) && from <= to) Object.assign(st, { from_date: from, to_date: to });
		if (APPRD_TYPES[q.get("type")]) st.category = q.get("type");
		st.customers = uniq(q.getAll("customer"));
		st.raisers = uniq(q.getAll("raised_by"));
		st.status = q.get("status") || "All";
	}

	// Drop filters that are not real options (an old link, a typo). True when something was dropped.
	dropUnknownFilters() {
		const st = this.state, o = this.options, before = JSON.stringify([st.scope, st.period, st.category, st.customers, st.raisers, st.status]);
		st.scope = this.data.scope; // the server falls back to "all" for a scope this user does not have
		if (!(st.period in this.data.period_labels)) Object.assign(st, { period: APPRD_DEFAULT_PERIOD, from_date: null, to_date: null });
		if (!o.types.some((t) => t.value === st.category)) st.category = "All";
		st.customers = st.customers.filter((v) => o.customers.includes(v));
		st.raisers = st.raisers.filter((v) => o.raisers.includes(v));
		if (!o.statuses.includes(st.status)) st.status = "All";
		return before !== JSON.stringify([st.scope, st.period, st.category, st.customers, st.raisers, st.status]);
	}

	syncUrl() {
		const path = `/app/${APPRD_ROUTE}`;
		if (window.location.pathname !== path) return; // a late call after leaving the page
		const st = this.state, q = new URLSearchParams();
		if (st.scope !== "all") q.set("show", st.scope);
		if (st.period !== APPRD_DEFAULT_PERIOD) q.set("period", st.period);
		if (st.period === "Custom" && st.from_date && st.to_date) {
			q.set("from", st.from_date);
			q.set("to", st.to_date);
		}
		if (st.category !== "All") q.set("type", st.category);
		st.customers.forEach((v) => q.append("customer", v));
		st.raisers.forEach((v) => q.append("raised_by", v));
		if (st.status !== "All") q.set("status", st.status);
		const qs = q.toString();
		const url = path + (qs ? "?" + qs : "");
		// replaceState: changing a filter doesn't add a Back step
		if (url !== window.location.pathname + window.location.search) window.history.replaceState(window.history.state, "", url);
	}

	// ---------- opening the requests behind a number ----------

	// The dashboard's own filters and dates, plus whatever the clicked element adds
	openList(extra) {
		const st = this.state, d = this.data;
		const dated = d && st.period !== APPRD_ALL_TIME;
		frappe.approval_list_preset = Object.assign(
			{
				category: st.category, status: st.status, cust: [...st.customers], raiser: st.raisers.length ? [...st.raisers] : (d && d.scope_raisers) || [],
				from: dated ? d.period_start : null, to: dated ? d.period_end : null,
			},
			extra
		);
		frappe.set_route(APPRD_LIST_ROUTE);
	}

	// ---------- data ----------

	needsDates() {
		return this.state.period === "Custom" && !(this.state.from_date && this.state.to_date);
	}

	fetchData(isRefresh = false) {
		const st = this.state;
		this.syncUrl(); // every filter change and Reset ends here
		const call = (this.lastCall = (this.lastCall || 0) + 1); // only the newest answer is shown
		if (this.needsDates()) {
			this.renderAll();
			this.setLoading(false);
			return;
		}
		this.ref("subtitle").text(isRefresh ? __("Refreshing…") : __("Loading approval requests…"));
		this.setLoading(true);
		const done = (data) => {
			if (call !== this.lastCall) return;
			this.data = data;
			if (data) {
				this.options = data.options;
				st.gran = null;
				if (this.dropUnknownFilters()) return this.fetchData();
			}
			this.renderAll();
			this.setLoading(false);
		};
		frappe.call({
			method: `${APPRD_API}.get_dashboard_data`,
			args: {
				scope: st.scope, period: st.period, from_date: st.from_date, to_date: st.to_date, category: st.category, status: st.status,
				customers: JSON.stringify(st.customers), raisers: JSON.stringify(st.raisers),
			},
			callback: (r) => {
				const status = r && r.message && r.message.status;
				if (call === this.lastCall) this.noAccess = status === "no_access";
				done(status === "success" ? r.message : null);
			},
			error: () => done(null),
		});
	}

	setLoading(on) {
		this.$root.toggleClass("is-loading", on).find(".apprd-refresh").toggleClass("spinning", on);
	}

	// ₹ in lakhs / crores
	inr(v) {
		v = flt(v);
		if (Math.abs(v) >= 1e7) return "₹" + (v / 1e7).toFixed(2) + " Cr";
		if (Math.abs(v) >= 1e5) return "₹" + (v / 1e5).toFixed(1) + "L";
		return format_currency(v, "INR", 0);
	}

	// ---------- header and filter bar ----------

	// My requests / My team / everything the user has permission to see
	renderScopes() {
		const scopes = (this.data && this.data.scopes) || [];
		this.ref("scopes").toggle(scopes.length > 0).html(scopes.map((s) =>
			`<button type="button" class="${s.key === this.state.scope ? "on" : ""}" data-scope="${s.key}">${apprdEsc(__(s.label))}</button>`).join(""));
	}

	loadErrorText() {
		return this.noAccess ? __("You do not have permission to view approval requests.") : __("Could not load approval requests.");
	}

	renderAll() {
		if (this.data) this.renderScopes();
		else if (this.noAccess) this.ref("scopes").hide();
		this.renderFilterBar();
		this.renderSubtitle();
		this.renderBody();
	}

	renderSubtitle() {
		const st = this.state, d = this.data;
		if (this.needsDates()) return this.ref("subtitle").text(__("Custom · pick a From and To date"));
		if (!d) return this.ref("subtitle").text(this.loadErrorText());
		const f = (s) => frappe.datetime.str_to_user(s);
		const several = (label, arr) => (arr.length ? `${__(label)}: ${arr.length === 1 ? arr[0] : arr.length + " " + __("selected")}` : "");
		this.ref("subtitle").text([
			st.scope !== "all" ? __(d.scopes.find((s) => s.key === st.scope).label) : "",
			`${st.period !== "Custom" ? __(st.period) + " · " : ""}${f(d.period_start)} – ${f(d.period_end)}`,
			st.category !== "All" ? `${__("Type")}: ${__(APPRD_TYPES[st.category])}` : "",
			several("Customer", st.customers),
			several("Raised by", st.raisers),
			st.status !== "All" ? `${__("Status")}: ${__(st.status)}` : "",
		].filter(Boolean).join("  ·  "));
	}

	// All time first, then THIS / LAST / NEXT, then Custom
	periodGroups() {
		const groups = { first: [], THIS: [], LAST: [], NEXT: [], other: [] };
		Object.keys((this.data && this.data.period_labels) || { [this.state.period]: "" }).forEach((k) => {
			const w = k === APPRD_ALL_TIME ? "first" : k.split(" ")[0].toUpperCase();
			(groups[w] || groups.other).push(k);
		});
		return Object.entries(groups).filter(([, ks]) => ks.length);
	}

	renderFilterBar() {
		const st = this.state;
		const box = (key, val, ph, clearable) => `
			<button type="button" class="apprd-in ${clearable && val ? "set" : ""} ${st.open === key ? "open" : ""}" data-filter="${key}">
				<span class="t ${val ? "" : "ph"}">${apprdEsc(val || ph)}</span>
				${clearable && val ? `<span class="x" data-clear="${key}" title="${__("Clear")}">✕</span>` : `<i>▾</i>`}
			</button>`;
		const field = (key, label, inner) => `<div class="apprd-f ${st.open === key ? "is-open" : ""}"><label>${__(label)}</label>${inner}${st.open === key ? this.dropHtml(key) : ""}</div>`;
		const multi = (key) => {
			const m = APPRD_MULTI[key], arr = st[m.state];
			return field(key, m.label, box(key, arr.length ? arr[0] + (arr.length > 1 ? ` +${arr.length - 1}` : "") : "", __(m.all), true));
		};
		const custom = st.period === "Custom";
		const anyFilter = st.scope !== "all" || st.category !== "All" || st.customers.length || st.raisers.length || st.status !== "All" || st.period !== APPRD_DEFAULT_PERIOD;
		this.ref("fbar").toggleClass("custom", custom).html(`
			${st.open ? `<div class="apprd-backdrop"></div>` : ""}
			${field("period", "Period", box("period", __(st.period), "", false))}
			${custom ? `<div class="apprd-f"><label>${__("From")}</label><div class="apprd-date" data-date="from_date"></div></div>
			<div class="apprd-f"><label>${__("To")}</label><div class="apprd-date" data-date="to_date"></div></div>` : ""}
			${field("category", "Request type", box("category", st.category === "All" ? "" : __(APPRD_TYPES[st.category]), __("All types"), true))}
			${multi("customer")}
			${multi("raiser")}
			${field("status", "Status", box("status", st.status === "All" ? "" : __(st.status), __("All statuses"), true))}
			<button type="button" class="apprd-reset" ${anyFilter ? "" : "disabled"} title="${__("Reset all filters")}"><span>⟲</span> ${__("Reset filters")}</button>
		`);
		if (custom) this.renderCustomRange();
		const $q = this.$root.find(".apprd-dd-q");
		if ($q.length) {
			$q.trigger("focus");
			$q[0].setSelectionRange($q.val().length, $q.val().length);
		}
		if (st.open) {
			const $btn = this.$root.find(`.apprd-in[data-filter="${st.open}"]`);
			if ($btn[0].getBoundingClientRect().left + 300 > window.innerWidth - 16) this.$root.find(".apprd-dd").addClass("right");
		}
	}

	dropHtml(key) {
		const st = this.state, o = this.options;
		const opt = (val, label, on, note) => `<div class="apprd-opt ${on ? "on" : ""}" data-filter="${key}" data-val="${apprdEsc(val)}"><span class="lbl">${apprdEsc(__(label))}</span>${note ? `<small>${apprdEsc(__(note))}</small>` : ""}</div>`;
		if (key === "period") {
			return `<div class="apprd-dd tall"><div class="apprd-dd-list">${this.periodGroups().map(([g, ks]) =>
				(g === "first" ? "" : g === "other" ? `<div class="apprd-sep"></div>` : `<div class="apprd-grp">${g}</div>`)
				+ ks.map((k) => opt(k, k, k === st.period)).join("")).join("")}</div></div>`;
		}
		if (key === "category") {
			return `<div class="apprd-dd"><div class="apprd-dd-list">${opt("All", "All types", st.category === "All")}${(o.types || []).map((t) => opt(t.value, t.label, t.value === st.category)).join("")}</div></div>`;
		}
		if (key === "status") {
			return `<div class="apprd-dd"><div class="apprd-dd-list">${opt("All", "All statuses", st.status === "All")}${(o.statuses || []).map((s) => opt(s, s, s === st.status, APPRD_STATUS_NOTE[s])).join("")}</div></div>`;
		}
		// multi-select: chips, search, list, Clear / Done
		const sel = this.selOf(key);
		const txt = st.q[key].toLowerCase();
		// "Sales person · Territory" under a customer; the search looks there too
		const note = (v) => {
			const info = key === "customer" && (o.customer_info || {})[v];
			return info ? [info.sales_person, info.territory].filter(Boolean).join(" · ") : "";
		};
		const hit = (v) => !txt || `${v} ${note(v)}`.toLowerCase().includes(txt);
		// what was selected when the dropdown opened is listed first (order fixed while it stays open)
		const pinned = (this.pinned || []).filter(hit);
		const rows = pinned.concat((o[APPRD_MULTI[key].state] || []).filter((v) => hit(v) && !pinned.includes(v)).slice(0, 200));
		return `<div class="apprd-dd wide">
			<div class="apprd-chips">${sel.map((v) => `<span class="apprd-chip">${apprdEsc(v)}<span data-rm="${apprdEsc(v)}" data-filter="${key}">✕</span></span>`).join("")}</div>
			<input class="apprd-dd-q" data-filter="${key}" value="${apprdEsc(st.q[key])}" placeholder="${key === "customer" ? __("Search customer, sales person or territory") : __("Search")}" autocomplete="off">
			<div class="apprd-dd-list">${rows.length ? rows.map((v) => {
				const on = sel.includes(v);
				return `<div class="apprd-opt ${on ? "sel" : ""}" data-filter="${key}" data-val="${apprdEsc(v)}"><span class="apprd-ck">${on ? "✓" : ""}</span><span class="lbl" title="${apprdEsc([v, note(v)].filter(Boolean).join("\n"))}">${apprdEsc(v)}${note(v) ? `<small>${apprdEsc(note(v))}</small>` : ""}</span></div>`;
			}).join("") : `<div class="apprd-hint">${__("No match")}</div>`}</div>
			<div class="apprd-dd-foot"><span>${sel.length ? __("{0} selected", [sel.length]) : __("None selected = all")}</span>
				<span><button type="button" data-a="clear" data-filter="${key}">${__("Clear")}</button><button type="button" data-a="done">${__("Done")}</button></span></div>
		</div>`;
	}

	// selected values of a multi-select filter
	selOf(key) {
		return this.state[APPRD_MULTI[key].state];
	}

	// Custom period: separate From and To date fields.
	// Loads once both are set and From is not after To.
	renderCustomRange() {
		const st = this.state;
		const ctrls = {};
		this.$root.find(".apprd-date").each((_, el) => {
			const key = el.getAttribute("data-date");
			const ctrl = frappe.ui.form.make_control({
				df: {
					fieldtype: "Date",
					fieldname: "apprd_" + key,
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
		if (!d || this.needsDates()) {
			const msg = this.needsDates() ? __("Pick a From and To date to load the dashboard.") : this.loadErrorText();
			this.ref("kpis").html(`<div class="apprd-card apprd-kpi-empty"><div class="apprd-empty">${msg}</div></div>`);
			["actions", "types", "chart", "status", "table", "oldest"].forEach((c) => this.body(c).html(`<div class="apprd-empty">—</div>`));
			return;
		}
		this.renderKpis(d);
		this.renderActions(d);
		this.renderTypes(d);
		this.renderChart(d);
		this.renderStatus(d);
		this.renderTable(d);
		this.renderOldest(d);
	}

	renderKpis(d) {
		const k = d.kpis;
		const tag = (txt, cls, go) => `<span class="apprd-tag ${cls || ""}" ${apprdGo(go)}>${apprdEsc(txt)}</span>`;
		const chip = (txt, cls) => `<span class="apprd-chip ${cls || ""}">${apprdEsc(txt)}</span>`;
		const tiles = [
			{
				l: __("Total requests"), v: k.total.count, s: `${k.total.amount} ${__("from")} ${apprdPl(k.customers, "customer")}`,
				x: k.total.count ? tag(`${__("Avg")} ${k.avg} ${__("per request")}`, "", { sort: "amount", dir: "desc" }) : "", go: {},
			},
			{
				l: __("Pending"), v: k.pending.count, chip: chip(__("to decide"), "info"), attn: k.urgent.count > 0,
				s: k.pending.count ? `${k.pending.amount} ${__("awaiting decision")}` : __("Nothing waiting"),
				x: k.urgent.count ? tag(`⏳ ${k.urgent.count} ${__("waiting over 1 day")}`, "amber", { status: "Pending", urgent: 1, sort: "waiting", dir: "desc" }) : tag(__("None waiting over 1 day")),
				go: { status: "Pending" },
			},
			{ l: __("Approved"), v: k.approved.count, s: `${k.approved.amount} ${__("approved value")}`, go: { status: "Approved" } },
			{ l: __("Rejected"), v: k.rejected.count, s: `${k.rejected.amount} ${__("rejected value")}`, go: { status: "Rejected" } },
			{
				l: __("Approval rate"), v: k.approval_rate, s: __("{0} of {1} decided were approved", [k.approved.count, k.decided]),
				x: k.with_margin ? tag(`${__("Avg margin")} ${k.avg_margin} · ${apprdPl(k.with_margin, "request")}`, "", { sort: "margin", dir: "desc" }) : "", go: {},
			},
		];
		this.ref("kpis").html(tiles.map((t) => `
			<div class="apprd-card apprd-kpi ${t.attn ? "attn" : ""}" role="button" tabindex="0" ${apprdGo(t.go)} title="${__("Show these requests")}">
				<div class="apprd-kpi-top"><span>${t.l}</span>${t.chip || ""}</div>
				<div class="apprd-kpi-v">${apprdEsc(t.v)}</div><div class="apprd-kpi-s">${apprdEsc(t.s)}</div>
				${t.x ? `<div class="apprd-kpi-x">${t.x}</div>` : ""}
			</div>`).join(""));
	}

	// "As of today" lists open without the dashboard's dates
	now(extra) {
		return Object.assign({ status: "Pending", from: null, to: null }, extra);
	}

	renderActions(d) {
		const a = d.actions, st = this.state;
		const scoped = st.category !== "All" || st.customers.length || st.raisers.length;
		this.ref("actions-sub").text(`${__("as of today")} · ${scoped ? __("selected filters") : __("all requests")}`);
		const row = (cls, icon, title, sub, label, go, n) => `
			<div class="apprd-act ${n ? cls : "muted"}">
				<span class="apprd-act-i">${icon}</span>
				<div class="apprd-act-t"><b>${title}</b><small>${apprdEsc(sub)}</small></div>
				<button type="button" class="apprd-btn" ${n ? apprdGo(this.now(go)) : "disabled"}>${label}</button>
			</div>`;
		this.body("actions").html(
			row("warn", "⏳", `${apprdPl(a.waiting_long.count, "request")} ${__("waiting over 1 day")}`, `${a.waiting_long.amount} ${__("to approve or reject")}`,
				`${__("Review")} ${a.waiting_long.count}`, { urgent: 1, sort: "waiting", dir: "desc" }, a.waiting_long.count)
			+ row("info", "₹", `${apprdPl(a.high_value.count, "pending request")} ${__("above ₹10 L")}`, `${a.high_value.amount} ${__("in total")}`,
				__("Open"), { amount: a.high_value_range, sort: "amount", dir: "desc" }, a.high_value.count)
			+ row("info", "✎", `${apprdPl(a.new.count, "request")} ${__("raised in the last day")}`, `${a.new.amount} ${__("still pending")}`,
				__("View"), { sort: "waiting", dir: "asc" }, a.new.count)
			+ `<div class="apprd-note">${__("Counts are as of today, not limited to the period. Click a button to open those requests.")}</div>`
		);
	}

	renderTypes(d) {
		this.body("types").html(d.types.length ? d.types.map((r) => `
			<div class="apprd-br" role="button" tabindex="0" ${apprdGo({ category: r.name })} title="${apprdEsc(`${r.label}: ${r.value_fmt} · ${apprdPl(r.count, "request")}`)}">
				<span class="apprd-bn">${apprdEsc(__(r.label))}</span>
				<span class="apprd-bb"><span style="width:${r.w}%"></span></span>
				<span class="apprd-bv"><b>${apprdEsc(r.value_fmt)}</b><em>${r.share}%</em></span></div>`).join("")
			+ `<div class="apprd-note">${__("Click a type to open its requests.")}</div>`
			: `<div class="apprd-empty">${__("No approval requests in this period")}</div>`);
	}

	renderChart(d) {
		const st = this.state;
		const grans = d.grans || [];
		const gran = grans.some((g) => g.key === st.gran) ? st.gran : (grans[0] || {}).key;
		const pts = (d.series || {})[gran] || [];
		const isVal = st.metric === "value";
		const gName = { d: "day", w: "week", m: "month", q: "quarter" }[gran] || "period";
		this.ref("chart-title").text(`${isVal ? __("Requested value") : __("Requests")} ${__("by")} ${__(gName)}`);
		this.ref("chart-sub").text(isVal ? __("amount · by request date") : __("count · by request date"));
		this.ref("chart-segs").html(
			`<div class="apprd-seg">${grans.map((g) => `<button type="button" class="${g.key === gran ? "on" : ""}" data-gran="${g.key}">${apprdEsc(g.label)}</button>`).join("")}</div>`
			+ `<div class="apprd-seg"><button type="button" class="${isVal ? "on" : ""}" data-metric="value">${__("Value")}</button><button type="button" class="${isVal ? "" : "on"}" data-metric="count">${__("Count")}</button></div>`
		);
		const $b = this.ref("chart").find(".apprd-card-body");
		const empty = !d.kpis.total.count;
		if (!pts.length) { $b.html(`<div class="apprd-empty">${__("No data")}</div>`); return; }
		const val = (p) => (isVal ? flt(p.value) : flt(p.count));
		const fmt = (x) => (isVal ? this.inr(x) : String(Math.round(x || 0)));
		// y scale with round ticks
		// an empty period still gets a readable axis (₹0 / ₹500 / ₹1,000 or 0 / 1 / 2 / 3), never ₹0 / ₹1 / ₹0
		const raw = Math.max(...pts.map(val), isVal ? 1000 : 3);
		const pow = Math.pow(10, Math.floor(Math.log10(raw / 3)));
		let step = [1, 2, 2.5, 5, 10].map((k) => k * pow).find((s) => s * 3 >= raw) || pow * 10;
		if (!isVal) step = Math.max(1, Math.ceil(step)); // counts: whole numbers only
		const top = step * Math.ceil(raw / step), H = 200;
		const ticks = []; for (let t = 0; t <= top + 1e-9; t += step) ticks.push(t);
		const h = (x) => Math.round((Math.max(0, x) / top) * H);
		// show as many labels as fit (about 44px each)
		const every = Math.max(1, Math.ceil((pts.length * 44) / Math.max(200, $b.width() - 60)));
		const grid = ticks.map((t) => `<div class="apprd-gl" style="bottom:${h(t)}px"><span>${fmt(t)}</span></div>`).join("");
		const cols = pts.map((p, i) => {
			const go = p.count ? { from: p.from, to: p.to } : null;
			return `<div class="apprd-mc ${go ? "click" : ""}" data-i="${i}" ${apprdGo(go)}>
				<span class="apprd-b1" style="height:${val(p) ? Math.max(2, h(val(p))) : 0}px"></span>
				<div class="apprd-ml">${i % every === 0 ? apprdEsc(p.label) : ""}</div></div>`;
		}).join("");
		const periodName = st.period === "Custom" ? __("this custom range") : __(st.period).toLowerCase();
		$b.html(`<div class="apprd-chart ${pts.length > 16 ? "dense" : ""}" style="height:${H}px">${grid}<div class="apprd-cols">${cols}</div><div class="apprd-tip" hidden></div>
			${empty ? `<div class="apprd-chart-empty"><b>${__("No approval requests in {0}", [apprdEsc(periodName)])}</b></div>` : ""}</div>
			<div class="apprd-note">${__("Hover a bar for figures. Click a bar to open its requests.")}</div>`);
		// hover tooltip
		const $tip = $b.find(".apprd-tip");
		$b.find(".apprd-mc").on("mouseenter", (e) => {
			const $c = $(e.currentTarget), p = pts[+$c.attr("data-i")];
			$tip.html(`<b>${apprdEsc(p.label)}</b>
				<div><i class="apprd-b1"></i>${__("Requested value")}<span>${apprdEsc(p.value_fmt)}</span></div>
				<div><i class="apprd-b0"></i>${__("Requests")}<span>${p.count}</span></div>`).prop("hidden", false);
			const left = $c.position().left + $c.outerWidth() / 2;
			$tip.css({ left: Math.max(70, Math.min(left, $b.find(".apprd-chart").width() - 70)) });
		}).on("mouseleave", () => $tip.prop("hidden", true));
	}

	renderStatus(d) {
		const k = d.kpis;
		if (!k.total.count) {
			this.body("status").html(`<div class="apprd-empty">${__("No approval requests in this period")}</div>`);
			return;
		}
		const max = Math.max(1, ...d.stat.map((s) => s.count));
		this.body("status").html(d.stat.map((s) => `
				<div class="apprd-st" role="button" tabindex="0" ${apprdGo({ status: s.name })}>
					<span class="apprd-sn">${apprdEsc(__(s.name))}<small>${apprdEsc(__(APPRD_STATUS_NOTE[s.name] || "closed"))}</small></span>
					<span class="apprd-sb"><span class="${APPRD_STATUS_CLS[s.name] || ""}" style="width:${s.count ? Math.max(2, (s.count / max) * 100) : 0}%"></span></span>
					<span class="apprd-sc"><b>${s.count}</b> ${apprdEsc(s.amount)}</span>
				</div>`).join("")
			+ `<div class="apprd-st-done">
				<div class="apprd-kv"><span>${__("Approval rate")}</span><b>${apprdEsc(k.approval_rate)}</b></div>
				<div class="apprd-kv"><span>${__("Average margin")}</span><b>${apprdEsc(k.avg_margin)}</b></div>
				<div class="apprd-kv"><span>${__("Customers")}</span><b>${k.customers}</b></div>
			</div>
			<div class="apprd-note">${__("Amber = needs action. Click a status to open those requests.")}</div>`);
	}

	renderTable(d) {
		const st = this.state, G = APPRD_GROUPS[st.cmp];
		this.ref("groups").html(Object.entries(APPRD_GROUPS).map(([key, g]) => `<button type="button" class="${st.cmp === key ? "on" : ""}" data-cmp="${key}">${__(g.label)}</button>`).join(""));
		const rows = d[G.key];
		this.body("table").html(`
			<div class="apprd-th"><div>${__(G.label).toUpperCase()}</div><div class="apprd-r">${__("AMOUNT")}</div><div class="apprd-r">${__("REQUESTS")}</div><div class="apprd-r">${__("SHARE OF PERIOD")}</div><div class="apprd-r">${__("RANK")}</div></div>
			<div class="apprd-tbody">${rows.length ? rows.map((r, i) => `
				<div class="apprd-tr" ${apprdGo({ [st.cmp]: [r.name] })} title="${__("Show these requests")}">
					<div class="apprd-tn">${apprdEsc(r.name)}</div>
					<div class="apprd-tc"><b>${apprdEsc(r.value_fmt)}</b></div>
					<div class="apprd-tc"><b>${r.count}</b></div>
					<div class="apprd-tc apprd-tshare"><span class="apprd-tbar"><span style="width:${r.w}%"></span></span><b>${r.share}%</b></div>
					<div class="apprd-tc"><b>#${i + 1}</b></div>
				</div>`).join("") : `<div class="apprd-empty">${__("No approval requests for these filters")}</div>`}</div>`);
		this.ref("table-hint").text(rows.length ? __("Top {0} · by amount", [rows.length]) : "");
	}

	renderOldest(d) {
		this.ref("oldest-sub").text(`${__("as of today")} · ${__("{0} of {1} pending", [d.oldest.length, d.pending_total])}`);
		this.body("oldest").html(d.oldest.length ? d.oldest.map((r) => `
			<div class="apprd-wt" role="button" tabindex="0" data-open="${apprdEsc(r.id)}" title="${__("Open this request")}" style="cursor:pointer">
				<b>${apprdEsc(r.id)}</b><span>${apprdEsc(r.customer)}</span><span>${apprdEsc(r.raised_by)}</span>
				<b class="amt">${apprdEsc(r.amount)}</b><span class="age ${r.is_urgent ? "late" : ""}">${apprdEsc(r.waiting)}</span>
			</div>`).join("") : `<div class="apprd-empty">${__("Nothing is waiting for approval")}</div>`);
	}

	// ---------- events ----------

	bindEvents() {
		const me = this, $r = this.$root, st = this.state;
		const apply = (changes) => {
			Object.assign(st, changes, { open: null });
			me.renderFilterBar();
			me.fetchData();
		};

		$r.on("click", ".apprd-in", function (e) {
			const key = $(this).data("filter");
			if ($(e.target).closest("[data-clear]").length) {
				me.dirty = false;
				return apply({ [APPRD_MULTI[key] ? APPRD_MULTI[key].state : key]: APPRD_MULTI[key] ? [] : "All" });
			}
			if (st.open) return me.closeMenu(st.open === key ? null : key);
			me.openMenu(key);
		});
		$r.on("click", ".apprd-backdrop", () => me.closeMenu());
		$r.on("mousedown", ".apprd-opt", function (e) {
			e.preventDefault();
			const key = $(this).data("filter"), val = String($(this).attr("data-val"));
			if (APPRD_MULTI[key]) {
				const arr = me.selOf(key), i = arr.indexOf(val);
				i >= 0 ? arr.splice(i, 1) : arr.push(val);
				me.dirty = true;
				return me.renderFilterBar();
			}
			if (key !== "period") return apply({ [key]: val });
			// Custom starts from the range already on screen
			const keep = val === "Custom" && me.data;
			apply({ period: val, from_date: keep ? me.data.period_start : null, to_date: keep ? me.data.period_end : null });
		});
		$r.on("mousedown", "[data-rm]", function (e) {
			e.preventDefault();
			const arr = me.selOf($(this).data("filter"));
			arr.splice(arr.indexOf(String($(this).attr("data-rm"))), 1);
			me.dirty = true;
			me.renderFilterBar();
		});
		$r.on("click", "[data-a]", function () {
			if ($(this).data("a") === "done") return me.closeMenu();
			me.selOf($(this).data("filter")).length = 0;
			me.dirty = true;
			me.renderFilterBar();
		});
		$r.on("input", ".apprd-dd-q", frappe.utils.debounce(function () {
			st.q[$(this).data("filter")] = $(this).val();
			if (st.open) me.renderFilterBar();
		}, 200));
		$r.on("keydown", ".apprd-dd-q", (e) => {
			if (e.key === "Escape") me.closeMenu();
		});
		$r.on("click", ".apprd-reset", () => {
			me.dirty = false;
			apply(me.defaultFilters());
		});
		$r.on("click", '[data-act="refresh"]', () => me.fetchData(true));
		$r.on("click", "[data-scope]", function () {
			// people and customers picked in one scope may not exist in another
			if ($(this).data("scope") !== st.scope) apply({ scope: $(this).data("scope"), customers: [], raisers: [] });
		});
		$r.on("click", "[data-gran]", function () { st.gran = $(this).data("gran"); me.renderChart(me.data); });
		$r.on("click", "[data-metric]", function () { st.metric = $(this).data("metric"); me.renderChart(me.data); });
		$r.on("click", "[data-cmp]", function () { st.cmp = $(this).data("cmp"); me.renderTable(me.data); });

		// Every tile, bar, row and button with data-go opens the list; data-open opens one request
		$r.on("click keydown", "[data-go], [data-open]", function (e) {
			if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
			e.preventDefault();
			e.stopPropagation();
			const id = $(this).attr("data-open");
			if (id) frappe.set_route(APPRD_LIST_ROUTE, "detail", id);
			else me.openList(JSON.parse($(this).attr("data-go")));
		});
	}

	// Multi-select filters apply once, when the dropdown closes
	openMenu(key) {
		this.state.open = key;
		this.pinned = APPRD_MULTI[key] ? [...this.selOf(key)] : [];
		this.renderFilterBar();
	}

	closeMenu(openNext) {
		const dirty = this.dirty;
		this.dirty = false;
		this.state.q = { customer: "", raiser: "" };
		this.state.open = null;
		openNext ? this.openMenu(openNext) : this.renderFilterBar();
		if (dirty) this.fetchData();
	}
}
