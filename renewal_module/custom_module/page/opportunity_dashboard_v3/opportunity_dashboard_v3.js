frappe.pages["opportunity-dashboard-v3"].on_page_load = function (wrapper) {
	frappe.ui.make_app_page({ parent: wrapper, title: "", single_column: true });
};

frappe.pages["opportunity-dashboard-v3"].on_page_show = function (wrapper) {
	$("body").attr("data-route", "opportunity-dashboard-v3");
	if (!document.querySelector('link[data-cof-summary-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700;1,9..40,400&display=swap";
		link.setAttribute("data-cof-summary-fonts", "1");
		document.head.appendChild(link);
	}
	const start = () => loadSupportLayout(wrapper, () => {
		if (!frappe.opp_dashboard_v3) frappe.opp_dashboard_v3 = new OppDashboardV3();
		frappe.opp_dashboard_v3.render();
	});
	if (typeof loadSupportLayout === "function") return start();
	frappe.require(["/assets/renewal_module/css/issue_themes/support_theme2.css"]);
	frappe.require(["/assets/renewal_module/js/issue_themes/support_layout2.js"], () => setTimeout(start, 10));
};

frappe.pages["opportunity-dashboard-v3"].on_page_hide = function () {
	const d = frappe.opp_dashboard_v3;
	if (!d) return;
	d.closePicker();
};

class OppDashboardV3 {
	constructor() {
		this.method = "renewal_module.custom_module.page.opportunity_dashboard_v3.opportunity_dashboard_v3.";
		this.route = "/app/opportunity-dashboard-v3";
		this.periodGroups = [
			["This", ["Today", "This week", "This month", "This quarter", "This year"]],
			["Last", ["Yesterday", "Last week", "Last month", "Last quarter", "Last 6 months", "Last year"]],
			["Next", ["Next week", "Next month", "Next quarter", "Next 6 months", "Next year"]],
			["Other", ["All time", "Custom"]],
		];
		this.periods = this.periodGroups.flatMap(([, list]) => list);
		this.multi = { sales_person: "All sales persons", brand: "All brands", customer: "All customers", opp_type: "All types" };
		this.forecasts = { All: "All (Include + Exclude)", Include: "Include", Exclude: "Exclude" }; // Forecast on the item line
		this.pageSizes = [20, 100, 500, 1000]; // rows of the Comparison table
		this.pageSize = 20;
		this.labels = {};
		this.subs = {}; // customer: "sales person · territory"; sales person: team
		this.teams = {}; // names in the Sales person list that are a team
		this.s = Object.assign(this.defaults(), { group_by: "Sales person", metric: "Value" });
	}

	defaults() {
		// scope null = this user's own default, which the server knows
		return { scope: null, period: "This month", from_date: null, to_date: null, sales_person: [], brand: [], customer: [], opp_type: [], forecast: "All" };
	}

	render() {
		const $box = $("#support-page-content");
		if (!$box.length) return setTimeout(() => this.render(), 50);
		$box.empty().append(frappe.render_template("opportunity_dashboard_v3", {}));
		this.$el = $box.find(".od3");
		this.data = null;
		this.markMenu();
		this.readUrl();
		this.bind();
		this.setActiveSidebar();
		this.drawFilters();
		this.load();
	}

	ref(name) { return this.$el.find(`[data-ref="${name}"]`); }
	esc(x) { return frappe.utils.escape_html(String(x === null || x === undefined ? "" : x)); }

	markMenu() {
		$(".side-nav-link").removeClass("active-menu");
		$(".side-nav-item").removeClass("active-menu-item");
		$('.side-nav-link[data-page="opportunity-dashboard-v3"]').addClass("active-menu").closest(".side-nav-item").addClass("active-menu-item");
	}

	setActiveSidebar() {
		const route = frappe.get_route();
		const baseRoute = route[0];
		$(".side-nav-link").removeClass("active-menu");
		$(".side-nav-item").removeClass("active-menu-item");
		$(".menu-parent").removeClass("active");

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

	// ---------- filters in the URL: a refreshed or shared link keeps them ----------
	readUrl() {
		const q = new URLSearchParams(window.location.search);
		if (!Array.from(q.keys()).length) return;
		const ok = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || "") && !isNaN(Date.parse(v));
		Object.assign(this.s, this.defaults());
		if (["my", "team", "org"].includes(q.get("scope"))) this.s.scope = q.get("scope");
		if (["Include", "Exclude"].includes(q.get("forecast"))) this.s.forecast = q.get("forecast");
		if (this.periods.includes(q.get("period"))) this.s.period = q.get("period");
		if (this.s.period === "Custom") {
			if (ok(q.get("from")) && ok(q.get("to")) && q.get("from") <= q.get("to")) Object.assign(this.s, { from_date: q.get("from"), to_date: q.get("to") });
			else this.s.period = "This month";
		}
		Object.keys(this.multi).forEach((k) => (this.s[k] = Array.from(new Set(q.getAll(k).filter(Boolean)))));
	}

	writeUrl() {
		if (window.location.pathname !== this.route) return;
		const q = new URLSearchParams(), s = this.s;
		if (s.scope) q.set("scope", s.scope);
		if (s.forecast !== "All") q.set("forecast", s.forecast);
		if (s.period !== "This month") q.set("period", s.period);
		if (s.period === "Custom") { q.set("from", s.from_date); q.set("to", s.to_date); }
		Object.keys(this.multi).forEach((k) => s[k].forEach((v) => q.append(k, v)));
		window.history.replaceState(window.history.state, "", this.route + (q.toString() ? "?" + q : ""));
	}

	args(extra) {
		const s = this.s, a = { period: s.period };
		if (s.scope) a.scope = s.scope;
		if (s.forecast !== "All") a.forecast = s.forecast;
		if (s.period === "Custom") Object.assign(a, { from_date: s.from_date, to_date: s.to_date });
		Object.keys(this.multi).forEach((k) => { if (s[k].length) a[k] = JSON.stringify(s[k]); });
		return Object.assign(a, extra || {});
	}

	isDefault() { return !this.s.scope && this.s.forecast === "All" && this.s.period === "This month" && !Object.keys(this.multi).some((k) => this.s[k].length); }

	// ---------- filter bar ----------
	drawFilters() {
		const s = this.s;
		this.$el.find("[data-pick]").each((i, el) => {
			const k = el.dataset.pick, v = s[k];
			const text = k === "period" || k === "forecast" ? __(v) : !v.length ? __(this.multi[k]) : (this.labels[v[0]] || v[0]) + (v.length > 1 ? ` +${v.length - 1}` : "");
			$(el).toggleClass("set", k === "forecast" ? v !== "All" : k !== "period" && !!v.length).html(`<span>${this.esc(text)}</span>▾`).attr({ title: text, "aria-haspopup": "true" });
		});
		this.ref("custom").prop("hidden", s.period !== "Custom");
		this.$el.find("#od3-from").val(s.from_date || "");
		this.$el.find("#od3-to").val(s.to_date || "");
		this.ref("reset").prop("disabled", this.isDefault());
	}

	// My / My Team / Organization: only the ones this user may use
	drawScope() {
		const names = { my: __("My"), team: __("My Team"), org: __("Organization") }, sc = this.data.scope;
		this.ref("scope").html(sc.allowed.map((k) => `<button type="button" data-scope="${k}" aria-pressed="${k === sc.value}" class="${k === sc.value ? "on" : ""}">${names[k]}</button>`).join(""));
	}

	bind() {
		this.$el.on("click", "[data-scope]", (e) => {
			const k = e.currentTarget.dataset.scope, sc = this.data.scope;
			if (k === (this.s.scope || sc.default)) return;
			this.closePicker();
			Object.assign(this.s, { scope: k === sc.default ? null : k, sales_person: [] });
			this.ref("scope").find("button").each((i, b) => $(b).toggleClass("on", b.dataset.scope === k));
			this.drawFilters();
			this.load();
		});
		this.$el.on("click", "[data-pick]", (e) => this.openPicker(e.currentTarget));
		this.$el.on("change", "#od3-from, #od3-to", () => {
			const f = this.$el.find("#od3-from").val(), t = this.$el.find("#od3-to").val();
			if (!f || !t) return;
			if (f > t) return frappe.show_alert({ message: __("From date must be before To date"), indicator: "orange" });
			Object.assign(this.s, { from_date: f, to_date: t });
			this.load();
		});
		this.ref("reset").on("click", () => { Object.assign(this.s, this.defaults()); this.drawFilters(); this.load(); });
		this.ref("export").on("click", () => window.open(`/api/method/${this.method}export_excel?${new URLSearchParams(this.args())}`));
		// every clickable number, bar and name carries what it opens
		this.$el.on("click", "[data-open]", (e) => this.openReport(JSON.parse(e.currentTarget.dataset.open)));
		$(document).off(".od3").on("mousedown.od3", (e) => {
			if (this.$dd && !$(e.target).closest(".od3-dd").length && !$(e.target).closest(this.ddBtn).length) this.closePicker();
		}).on("keydown.od3", (e) => {
			if (e.key === "Escape") this.closePicker();
		});
	}

	openPicker(btn) {
		const again = this.ddBtn === btn;
		this.closePicker();
		if (again) return;
		const k = btn.dataset.pick;
		this.ddBtn = btn;
		if (k === "period") {
			this.$dd = $(`<div class="od3-dd"><div class="od3-dd-l tall">${this.periodGroups.map(([g, list]) => `<div class="od3-dd-g">${__(g)}</div>` + list.map((p) => `<button type="button" data-v="${p}" class="${p === this.s.period ? "on" : ""}">${__(p)}</button>`).join("")).join("")}</div></div>`).insertAfter(btn);
			this.$dd.on("click", "button", (e) => {
				const p = e.currentTarget.dataset.v, now = this.data && this.data.period;
				this.closePicker();
				if (p === "Custom" && !this.s.from_date && now) Object.assign(this.s, this.s.period === "All time" ? { from_date: moment().startOf("month").format("YYYY-MM-DD"), to_date: moment().endOf("month").format("YYYY-MM-DD") } : { from_date: now.from, to_date: now.to });
				this.s.period = p;
				this.drawFilters();
				this.load();
			});
			return;
		}
		if (k === "forecast") {
			this.$dd = $(`<div class="od3-dd"><div class="od3-dd-l">${Object.keys(this.forecasts).map((f) => `<button type="button" data-v="${f}" class="${f === this.s.forecast ? "on" : ""}">${__(this.forecasts[f])}</button>`).join("")}</div></div>`).insertAfter(btn);
			if (btn.getBoundingClientRect().left + 240 > window.innerWidth) this.$dd.addClass("right");
			this.$dd.on("click", "button", (e) => {
				const f = e.currentTarget.dataset.v, same = f === this.s.forecast;
				this.closePicker();
				if (same) return;
				this.s.forecast = f;
				this.drawFilters();
				this.load();
			});
			return;
		}
		// multi-select: loads once, when it closes
		const picked = [...this.s[k]], before = JSON.stringify(picked);
		const hint = k === "customer" ? __("Search customer, sales person, territory") : k === "sales_person" ? __("Search person or team") : __("Search");
		const $d = $(`<div class="od3-dd${k === "customer" ? " wide" : ""}"><input type="text" placeholder="${hint}" aria-label="${hint}"><div class="od3-dd-l"></div><div class="od3-dd-f"><button type="button" class="od3-link" data-a="clear">${__("Clear")}</button><button type="button" class="od3-link" data-a="done">${__("Done")}</button></div></div>`).insertAfter(btn);
		if (btn.getBoundingClientRect().left + (k === "customer" ? 380 : 320) > window.innerWidth) $d.addClass("right");
		this.$dd = $d;
		let rows = [], timer = null, asked = 0;
		const $q = $d.find("input"), $l = $d.find(".od3-dd-l");
		const draw = () => {
			const first = $q.val() ? [] : JSON.parse(before).filter((v) => !rows.some((r) => r.value === v)).map((v) => ({ value: v, label: this.labels[v] || v, sub: this.subs[v], team: this.teams[v] }));
			const all = first.concat(rows);
			$l.html(all.length ? all.map((r) => `<button type="button" data-v="${this.esc(r.value)}" aria-pressed="${picked.includes(r.value)}" class="${picked.includes(r.value) ? "on" : ""}"><i>✓</i><span>${this.esc(r.label)}${r.sub ? `<small>${this.esc(r.sub)}</small>` : ""}</span>${r.team ? `<em>${__("Team")}</em>` : ""}</button>`).join("") : `<div class="od3-empty">${__("No match")}</div>`);
		};
		const search = () => {
			const n = ++asked;
			frappe.call({ method: this.method + "search_options", args: Object.assign({ kind: k, txt: $q.val() }, this.s.scope ? { scope: this.s.scope } : {}) }).then((r) => {
				if (this.$dd !== $d || n !== asked) return;
				rows = r.message || [];
				rows.forEach((x) => { this.labels[x.value] = x.label; this.subs[x.value] = x.sub; this.teams[x.value] = x.team; });
				draw();
			});
		};
		$q.on("input", () => { clearTimeout(timer); timer = setTimeout(search, 250); }).trigger("focus");
		$l.on("click", "button", (e) => {
			const v = e.currentTarget.dataset.v, i = picked.indexOf(v);
			if (i < 0) picked.push(v); else picked.splice(i, 1);
			$(e.currentTarget).toggleClass("on", i < 0).attr("aria-pressed", i < 0);
		});
		$d.on("click", '[data-a="clear"]', () => { picked.length = 0; this.closePicker(); });
		$d.on("click", '[data-a="done"]', () => this.closePicker());
		this.onDdClose = () => {
			if (JSON.stringify(picked) === before) return;
			this.s[k] = picked;
			this.drawFilters();
			this.load();
		};
		search();
	}

	closePicker() {
		if (!this.$dd) return;
		const done = this.onDdClose;
		this.$dd.remove();
		this.$dd = this.ddBtn = this.onDdClose = null;
		if (done) done();
	}

	// ---------- load ----------
	load() {
		this.writeUrl();
		const n = (this.asked = (this.asked || 0) + 1);
		const stale = () => n !== this.asked;
		this.ref("body").addClass("busy");
		frappe.call({ method: this.method + "get_summary", args: this.args({ group_by: this.s.group_by }) }).then((r) => {
			if (stale() || !r.message) return;
			this.data = r.message;
			const sc = r.message.scope;
			this.s.scope = sc.value === sc.default ? null : sc.value; // a scope this user may not use falls back
			this.writeUrl();
			this.drawFilters();
			this.shown = this.pageSize;
			this.ref("body").removeClass("busy");
			this.draw();
		}, () => {
			if (stale()) return;
			this.ref("body").removeClass("busy");
			this.ref("sub").text(__("Could not load the numbers. Change a filter or refresh the page to try again."));
		});
	}

	// ---------- text helpers ----------
	inr(v) {
		v = flt(v);
		const a = Math.abs(v);
		if (a >= 1e7) return "₹" + (v / 1e7).toFixed(2) + " Cr";
		if (a >= 1e5) return "₹" + (v / 1e5).toFixed(1) + "L";
		return "₹" + Math.round(v).toLocaleString("en-IN");
	}
	num(n) { return cint(n).toLocaleString("en-IN"); }
	n(k, one, many) { return `${this.num(k)} ${__(k === 1 ? one : many || one + "s")}`; }
	pc(x) { return x === null || x === undefined ? "–" : Math.round(x) + "%"; }
	date(d) { return moment(d).format("D MMM YYYY"); }
	// the period compared with, by name: "Dec 2025", "Oct – Dec 2025", "FY 2025-26", "20 – 26 Dec 2025"
	compared() {
		const c = this.data.compare;
		if (!c) return "";
		const f = moment(c.from), t = moment(c.to), year = f.year() === t.year(), month = year && f.month() === t.month();
		if (c.from === c.to) return this.date(f);
		if (f.date() === 1 && t.date() === t.daysInMonth()) {
			if (month) return f.format("MMM YYYY");
			if (f.month() === 3 && t.month() === 2 && t.year() === f.year() + 1) return `FY ${f.year()}-${t.format("YY")}`;
			return `${f.format(year ? "MMM" : "MMM YYYY")} – ${t.format("MMM YYYY")}`;
		}
		return `${f.format(month ? "D" : year ? "D MMM" : "D MMM YYYY")} – ${this.date(t)}`;
	}
	chip(t, k) { return t ? `<span class="od3-chip ${k || ""}">${t}</span>` : ""; }
	change(a, b, o = {}) {
		if (a === null || a === undefined || b === null || b === undefined) return "";
		if (!o.pts && !b) return ""; // nothing last year: no change to show
		const x = o.pts ? a - b : (100 * (a - b)) / b;
		if (Math.abs(x) < (o.pts ? 0.05 : 0.5)) return ""; // same as before: no label
		const size = !o.pts && x > -100 && x <= -99.5 ? ">99" : Math.abs(x).toFixed(o.pts ? 1 : 0); // not "100%" while something is left
		return this.chip((x > 0 ? "▲ " : "▼ ") + size + (o.pts ? " pts" : "%"), (x > 0) === !o.down ? "good" : "bad");
	}
	open(title, kind, value, extra) { return `data-open="${this.esc(JSON.stringify(Object.assign({ title, kind, value }, extra || {})))}"`; }
	empty(t) { return `<div class="od3-empty">${__(t)}</div>`; }

	draw() {
		const d = this.data, c = d.compare;
		this.ref("sub").text(`${__(this.s.period)} · ${this.date(d.period.from)} – ${this.date(d.period.to)}` + (c ? ` ${__("compared with")} ${this.date(c.from)} – ${this.date(c.to)}` : ""));
		if (this.s.period === "All time") this.ref("sub").text(__("All time"));
		this.ref("sub").append(document.createTextNode(` · ${d.scope.label}`));
		this.ref("export").prop("hidden", !d.can_export);
		this.drawScope();
		this.drawKpis();
		this.drawMonths();
		this.drawFunnel();
		this.drawTargets();
		this.drawBrands();
		this.drawDeals();
		this.drawTable();
		this.drawCustomers();
	}

	drawKpis() {
		const k = this.data.kpis, l = this.data.last, ly = (t) => (l ? `${this.compared()}: ${t}` : "&nbsp;");
		const lines = (n, w) => this.chip(this.n(n, "line") + " " + __(w));
		const tiles = [
			["Closed won", "#0f7a4a", "won", this.inr(k.won.v), l && this.change(k.won.v, l.won.v), ly(l && this.inr(l.won.v)), lines(k.won.n, "won")],
			["Open pipeline", "#5b3fb5", "open", this.inr(k.open.v), "", this.n(k.open.n, "open line") + " " + __("today"), this.chip(__("Forecast") + " " + this.inr(k.open.forecast), "violet")],
			["Closed lost", "#b5332a", "lost", this.inr(k.lost.v), l && this.change(k.lost.v, l.lost.v, { down: true }), ly(l && this.inr(l.lost.v)), lines(k.lost.n, "lost")],
			["Past expected date", "#8a4b08", "late", this.num(k.late.n), "", this.inr(k.late.v) + " " + __("still open"), k.late.n ? this.chip(this.num(k.late.over30) + " " + __("late over 30 days"), "amber") : this.chip(__("None late"))],
			["Won, no COF", "#a3246c", "nocof", this.num(k.nocof.opps), "", this.inr(k.nocof.v) + " " + __("won value"), k.nocof.opps ? this.chip(__("Order form to be raised"), "pink") : this.chip(__("Nothing pending"))],
		];
		this.ref("kpis").html(tiles.map(([t, col, kind, v, ch, s, x]) => `<button type="button" class="od3-kpi" ${this.open(__(t), kind)}>
			<b style="color:${col}">${__(t)}</b><span class="od3-kpi-v"><span>${v}</span>${ch || ""}</span><span class="od3-kpi-s">${s}</span><span class="od3-kpi-x">${x}</span></button>`).join(""));
	}

	segs(ref, list, on, color, pick) {
		this.ref(ref).empty().append(list.map((t) => $(`<button type="button" aria-pressed="${t === on}">${__(t)}</button>`).toggleClass("on", t === on).css("color", t === on ? color : "").on("click", () => t !== on && pick(t))));
	}

	drawMonths() {
		const M = this.s.metric, key = { Value: "v", Count: "n", "Win %": "wr" }[M], ms = this.data.months, H = 262;
		const f = (v) => (v === null ? "–" : M === "Value" ? this.inr(v) : M === "Count" ? String(Math.round(v * 10) / 10) : Math.round(v) + "%");
		this.ref("mtitle").text(__({ Value: "Won value by month", Count: "Won lines by month", "Win %": "Win rate by month" }[M]));
		this.segs("mseg", ["Value", "Count", "Win %"], M, "#0b6e6e", (t) => { this.s.metric = t; this.drawMonths(); });
		const top = Math.max(...ms.flatMap((m) => [flt(m.cur[key]), flt(m.prev[key])]), M === "Value" ? 1000 : 4);
		const pow = Math.pow(10, Math.floor(Math.log10(top / 4)));
		const step = [1, 2, 2.5, 5, 10].map((x) => x * pow).find((x) => x * 4 >= top) || top / 4, n = Math.ceil(top / step - 1e-9);
		const px = (v) => ((H * flt(v)) / (step * n)).toFixed(1) + "px";
		const y = ms[0].year, fy = (a) => `${a}-${String(a + 1).slice(2)}`;
		const ticks = Array.from({ length: n + 1 }, (_x, i) => `<div class="od3-tick ${i ? "" : "zero"}" style="bottom:${(H * i) / n}px"><span>${i ? f(step * i) : M === "Value" ? "₹0" : "0"}</span></div>`).join("");
		const cols = ms.map((m) => {
			const name = moment([m.year, m.month - 1, 1]).format("MMM");
			return `<button type="button" class="od3-col" aria-label="${name}: ${f(m.cur[key])}, ${__("last FY")} ${f(m.prev[key])}" ${this.open(`${name} ${m.year}, ${__("won")}`, "month", null, { year: m.year, month: m.month })}>
				<i style="height:${px(m.cur[key])};background:#128a8a"></i><i style="height:${px(m.prev[key])};background:#a9dad7"></i><span>${name}</span>
				<em><b>${name}</b><br>${fy(y)}: ${m.future ? "–" : f(m.cur[key])}<br>${fy(y - 1)}: ${f(m.prev[key])}</em></button>`;
		}).join("");
		this.ref("months").html(`<div class="od3-leg"><span><i style="background:#128a8a"></i>${fy(y)}</span><span><i style="background:#a9dad7"></i>${fy(y - 1)}</span></div><div class="od3-chart">${ticks}<div class="od3-cols">${cols}</div></div>`);
	}

	drawFunnel() {
		// same widths and colours as the Opportunity Dashboard: highest value on top, width follows position
		const W = [100, 89, 78, 67, 56, 45, 38], C = ["#3b66f0", "#5c58dd", "#6a4fd6", "#4f73c7", "#27808f", "#1b7f5e"], d = this.data;
		const opps = (n) => this.n(n, "opp");
		this.ref("funsub").text(`${__("Open line items")} · ${this.inr(d.open.v)} · ${this.n(d.open.opps, "opportunity", "opportunities")}`);
		this.ref("funnel").html(d.funnel.map((s, i) => {
			const cut = (((W[i] - W[i + 1]) / 2 / W[i]) * 100).toFixed(2);
			return `<button type="button" class="od3-r od3-fs" ${this.open(__(s.stage), "stage", s.stage)}><span>${__(s.stage)}</span><span><span style="width:${W[i]}%;background:${C[i]};clip-path:polygon(0 0,100% 0,${100 - cut}% 100%,${cut}% 100%)">${this.inr(s.v)}</span></span><span>${opps(s.opps)}</span></button>`;
		}).join(""));
		const O = { "Closed Won": ["#eef8f2", "#0f7a4a"], "Closed Lost": ["#fdf1f0", "#b5332a"], Dead: ["#f3f4f7", "#4a5268"] };
		this.ref("outs").html(d.outcomes.map((o) => `<button type="button" class="od3-out" style="background:${O[o.stage][0]}" ${this.open(__(o.stage), "stage", o.stage)}><span style="color:${O[o.stage][1]}">${__(o.stage)}</span><b>${this.inr(o.v)}</b><span>${opps(o.opps)}</span></button>`).join(""));
	}

	drawTargets() {
		const t = this.data.targets, $b = this.ref("targets");
		if (!t) return $b.html(this.empty("Targets are set per sales person for one financial year, so they are not shown for this period or filter."));
		if (!t.length) return $b.html(this.empty("No Sales Target found for this financial year and these filters."));
		$b.html(`<div class="od3-leg"><span><i style="background:#0f9d76"></i>${__("Reached")}</span><span><i style="background:#eda100"></i>${__("80% or more")}</span><span><i style="background:#e2564d"></i>${__("Below 80%")}</span></div><div class="od3-bars">` + t.map((r) => {
			const q = (100 * r.v) / r.target, [bg, c] = q >= 100 ? ["#0f9d76", "#047857"] : q >= 80 ? ["#eda100", "#8a4b08"] : ["#e2564d", "#b5332a"];
			return `<button type="button" class="od3-r od3-t" ${this.open(`${r.name}, ${__("won")}`, "sp_won", r.name)}><b>${this.esc(r.name)}</b><span class="od3-track"><i style="width:${Math.min(100, q / 1.25)}%;background:${bg}"></i><u></u></span><b style="color:${c}">${q && q < 1 ? "<1" : Math.floor(q)}%</b><span>${this.inr(r.v)} / ${this.inr(r.target)}</span></button>`;
		}).join("") + "</div>");
	}

	drawBrands() {
		const d = this.data, all = d.brands.filter((b) => b.v || b.pv), $b = this.ref("brands");
		if (!all.length) return $b.html(this.empty("No opportunities for these filters"));
		const C = [["#257de0", "#acd0f4"], ["#f47230", "#fbcbb2"], ["#00b894", "#9ee4d7"], ["#f2a600", "#fadd9e"], ["#ee7fac", "#f9cfe0"], ["#008a17", "#9ed3a6"], ["#6a4ce2", "#c7bbf4"]];
		const rows = all.slice(0, 7), max = Math.max(1, ...rows.flatMap((b) => [b.v, b.pv])), ly = !!d.compare;
		$b.html(`<div class="od3-leg">${ly ? __("Dark bar: this period. Light bar: {0}.", [this.compared()]) : __(this.s.period) + "."}${all.length > 7 ? " " + __("Top 7 of {0} brands.", [all.length]) : ""}</div><div class="od3-bars">` + rows.map((b) => {
			const [c1, c2] = C[d.brand_order.indexOf(b.name)] || ["#64708f", "#c8cddc"];
			return `<button type="button" class="od3-r od3-b" ${this.open(b.name, "brand", b.name)}><span title="${this.esc(b.name)}">${this.esc(b.name)}</span><span><i style="width:${(100 * b.v) / max}%;background:${c1}"></i>${ly ? `<i style="width:${(100 * b.pv) / max}%;background:${c2}"></i>` : ""}</span><b>${this.inr(b.v)}</b><span>${ly ? this.change(b.v, b.pv) : ""}</span></button>`;
		}).join("") + "</div>");
	}

	drawDeals() {
		const d = this.data, L = d.kpis.late;
		const rows = (ls, color, none) => (ls.length ? ls.map((l) => `<button type="button" class="od3-r od3-deal" ${this.open(`${l.opp} · ${l.cust}`, "opp", l.opp)}><span><b>${this.esc(l.cust)}</b><small><b class="od3-id">${this.esc(l.opp)}</b> · ${this.esc([l.brand, __(l.stage), l.sp].join(" · "))}</small></span><span><b>${this.inr(l.v)}</b><em style="color:${color}">${l.late ? this.n(l.late, "day late", "days late") : this.date(l.exp)}</em></span></button>`).join("") : this.empty(none));
		this.ref("chasesub").text(`${this.n(L.n, "late line")}, ${__("largest first")}`);
		this.ref("chase").html(rows(d.chase, "#a34a08", "No late lines for these filters"));
		this.ref("soonsub").text(`${this.inr(d.soon.v)} ${__("expected, largest first")}`);
		this.ref("soon").html(rows(d.soon.rows, "#047857", "Nothing due in the next 45 days"));
		[["chaseall", L.n, "Chase today", "late"], ["soonall", d.soon.n, "Closing in the next 45 days", "soon"]].forEach(([ref, n, title, kind]) =>
			this.ref(ref).prop("hidden", !n).text(`${__("View all")} ${this.num(n)}`).attr("data-open", JSON.stringify({ title: __(title), kind })));
	}

	drawTable() {
		const d = this.data, s = this.s, rows = d.table.slice(0, this.shown), t = d.total, ly = !!d.compare;
		const kind = { "Sales person": "sp", Customer: "cust", Brand: "brand", Type: "type" }[s.group_by];
		this.segs("gseg", ["Sales person", "Customer", "Brand", "Type"], s.group_by, "#5b3fb5", (g) => { s.group_by = g; this.load(); });
		this.ref("tablesub").text(ly && rows.some((r) => r.prev && r.prev.o) ? __("each cell: now, {0}, change", [this.compared()]) : "");
		// last year and the change only when last year has something (a 0% win rate is a real rate)
		const has = (b, o) => ly && (o ? b !== null && b !== undefined : !!b);
		const cell = (a, b, f, o) => `<td><b>${f(a)}</b>${has(b, o) ? ` <small>${f(b)}</small> ${this.change(a, b, o)}` : ""}</td>`;
		const money = (v) => this.inr(v), num = (v) => this.num(v), pc = (v) => this.pc(v);
		this.ref("table").html(rows.length ? `<div class="od3-scroll"><table class="od3-tb violet" style="min-width:940px"><thead><tr><th class="l">${__(s.group_by)}</th><th>${__("Opportunities")}</th><th>${__("Total value")}</th><th>${__("Won value")}</th><th>${__("Win rate")}</th></tr></thead><tbody>`
			+ rows.map((r) => { const p = r.prev || {}; return `<tr><td class="l"><button type="button" class="od3-link od3-violet" ${this.open(r.name, kind, r.key)}>${this.esc(r.name)}</button></td>${cell(r.cur.o, p.o, num)}${cell(r.cur.v, p.v, money)}${cell(r.cur.w, p.w, money)}${cell(r.cur.r, p.r, pc, { pts: true })}</tr>`; }).join("")
			+ `</tbody><tfoot><tr><td class="l">${__("Total")}</td><td>${num(t.o)}</td><td>${money(t.v)}</td><td>${money(t.w)}</td><td>${pc(t.r)}</td></tr></tfoot></table></div>`
			+ (d.table.length <= this.pageSizes[0] ? "" : `<div class="od3-more"><div class="od3-pages" role="group" aria-label="${__("Rows per page")}">${this.pageSizes.map((n) => `<button type="button" data-size="${n}" aria-pressed="${n === this.pageSize}" class="${n === this.pageSize ? "on" : ""}">${n}</button>`).join("")}</div>
				<span>${__("Showing {0} of {1}", [this.num(rows.length), this.num(d.table.length)])}</span>${d.table.length > rows.length ? `<button type="button" class="od3-btn" data-a="more">${__("Load More")}</button>` : ""}</div>`) : this.empty("No opportunities for these filters"));
		// same as a Frappe list: a page size starts again from the top, Load More adds one more page
		this.ref("table").find("[data-size]").on("click", (e) => { this.pageSize = this.shown = cint(e.currentTarget.dataset.size); this.drawTable(); });
		this.ref("table").find('[data-a="more"]').on("click", () => { this.shown += this.pageSize; this.drawTable(); });
	}

	drawCustomers() {
		const d = this.data, max = Math.max(1, ...d.customers.map((c) => c.v)), ly = !!d.compare;
		this.ref("customers").html(d.customers.length ? `<div class="od3-scroll"><table class="od3-tb blue" style="min-width:940px"><thead><tr><th class="l">#</th><th class="l" style="width:26%">${__("Customer")}</th><th class="l" style="width:34%">${__("Won value")}</th><th>${__("Lines won")}</th><th>${__("Opportunities")}</th><th>${__("Win rate")}</th>${ly ? `<th>${__("vs {0}", [this.compared()])}</th>` : ""}</tr></thead><tbody>`
			+ d.customers.map((c, i) => `<tr><td class="l">${i + 1}</td><td class="l"><button type="button" class="od3-link" ${this.open(`${c.name}, ${__("won")}`, "cust_won", c.key)}>${this.esc(c.name)}</button></td><td class="l"><div class="od3-wb"><span class="od3-track"><i style="width:${(100 * c.v) / max}%;background:#3a86d8"></i></span><b style="text-align:right">${this.inr(c.v)}</b></div></td><td>${this.num(c.n)}</td><td>${this.num(c.o)}</td><td>${this.pc(c.r)}</td>${ly ? `<td>${this.change(c.v, c.pv)}</td>` : ""}</tr>`).join("") + "</tbody></table></div>" : this.empty("No won orders for these filters"));
	}

	// ---------- details dialog ----------
	// A click opens the same report as the Opportunity Dashboard: Opp Insights with this page's filters
	openReport({ title, kind, value, year, month }) {
		if (kind === "opp") return frappe.set_route("opp-list-v3", value);
		const s = this.s, d = this.data, open = d.funnel.map((x) => x.stage), won = ["Closed Won"];
		const dash = {
			src: "v3", scope: d.scope.value, scope_label: d.scope.label, period: s.period, forecast: s.forecast,
			sps: s.sales_person, brands: s.brand, opp_types: s.opp_type, customer: s.customer, stages: [],
			range_from: d.period.from, range_to: d.period.to, no_dates: s.period === "All time" ? 1 : 0, label: `${s.period} · ${title}`,
		};
		const stages = { open, won, lost: ["Closed Lost"], stage: [value], nocof: won, month: won, sp_won: won, cust_won: won, late: open, soon: open };
		if (stages[kind]) dash.stages = stages[kind];
		if (["late", "soon", "nocof"].includes(kind)) dash.kind = kind;
		if (kind === "sp" || kind === "sp_won") dash.sps = [value];
		if (kind === "cust" || kind === "cust_won") dash.customer = [value];
		if (kind === "brand") dash.brands = [value];
		if (kind === "type") dash.opp_types = [value];
		if (kind === "month") {
			const m = moment([year, month - 1, 1]);
			Object.assign(dash, { from: m.format("YYYY-MM-DD"), to: m.endOf("month").format("YYYY-MM-DD"), no_dates: 0 });
		}
		// what the report's own filter boxes cannot show
		dash.fixed = [{ late: __("Past expected date"), soon: __("Closing in the next 45 days"), nocof: __("Won, no COF") }[kind]]
			.concat(dash.customer.length > 2 ? this.n(dash.customer.length, "customer") : dash.customer.map((c) => this.labels[c] || (kind.startsWith("cust") ? title.replace(`, ${__("won")}`, "") : c))).filter(Boolean);
		//frappe.router.push_state(`/app/opp-insights?dash=${encodeURIComponent(JSON.stringify(dash))}`);
		window.open(`/app/opp-insights?dash=${encodeURIComponent(JSON.stringify(dash))}`, "_blank");
	}

}
