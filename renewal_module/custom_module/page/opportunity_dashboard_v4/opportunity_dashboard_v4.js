frappe.pages["opportunity-dashboard-v4"].on_page_load = function (wrapper) {
	frappe.ui.make_app_page({ parent: wrapper, title: "", single_column: true });
};

frappe.pages["opportunity-dashboard-v4"].on_page_show = function (wrapper) {
	$("body").attr("data-route", "opportunity-dashboard-v4");
	if (!document.querySelector('link[data-cof-summary-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700;1,9..40,400&display=swap";
		link.setAttribute("data-cof-summary-fonts", "1");
		document.head.appendChild(link);
	}
	const start = () => loadSupportLayout(wrapper, () => {
		if (!frappe.opp_dashboard_v4) frappe.opp_dashboard_v4 = new OppDashboardV4();
		frappe.opp_dashboard_v4.render();
	});
	if (typeof loadSupportLayout === "function") return start();
	frappe.require(["/assets/renewal_module/css/issue_themes/support_theme2.css"]);
	frappe.require(["/assets/renewal_module/js/issue_themes/support_layout2.js"], () => setTimeout(start, 10));
};

frappe.pages["opportunity-dashboard-v4"].on_page_hide = function () {
	const d = frappe.opp_dashboard_v4;
	if (!d) return;
	d.closePicker();
};

class OppDashboardV4 {
	constructor() {
		this.method = "renewal_module.custom_module.page.opportunity_dashboard_v4.opportunity_dashboard_v4.";
		this.route = "/app/opportunity-dashboard-v4";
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
		this.s = Object.assign(this.defaults(), { group_by: "Sales person", metric: "Value", line: "Bottomline", sort: "v", asc: false });
	}

	defaults() {
		// scope null = this user's own default, which the server knows
		return { scope: null, period: "This month", from_date: null, to_date: null, sales_person: [], brand: [], customer: [], opp_type: [], forecast: "All" };
	}

	render() {
		const $box = $("#support-page-content");
		if (!$box.length) return setTimeout(() => this.render(), 50);
		$box.empty().append(frappe.render_template("opportunity_dashboard_v4", {}));
		this.$el = $box.find(".od4");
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
		$('.side-nav-link[data-page="opportunity-dashboard-v4"]').addClass("active-menu").closest(".side-nav-item").addClass("active-menu-item");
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
		this.$el.find("#od4-from").val(s.from_date || "");
		this.$el.find("#od4-to").val(s.to_date || "");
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
		this.$el.on("change", "#od4-from, #od4-to", () => {
			const f = this.$el.find("#od4-from").val(), t = this.$el.find("#od4-to").val();
			if (!f || !t) return;
			if (f > t) return frappe.show_alert({ message: __("From date must be before To date"), indicator: "orange" });
			Object.assign(this.s, { from_date: f, to_date: t });
			this.load();
		});
		this.ref("reset").on("click", () => { Object.assign(this.s, this.defaults()); this.drawFilters(); this.load(); });
		this.ref("export").on("click", () => window.open(`/api/method/${this.method}export_excel?${new URLSearchParams(this.args())}`));
		// every clickable number, bar and name carries what it opens
		this.$el.on("click", "[data-open]", (e) => {
			e.stopPropagation(); // a label inside a card opens its own list, not the card's as well
			this.openReport(JSON.parse(e.currentTarget.dataset.open));
		});
		this.$el.on("click", "[data-perf]", () => this.openPerformance());
		$(document).off(".od4").on("mousedown.od4", (e) => {
			if (this.$dd && !$(e.target).closest(".od4-dd").length && !$(e.target).closest(this.ddBtn).length) this.closePicker();
		}).on("keydown.od4", (e) => {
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
			this.$dd = $(`<div class="od4-dd"><div class="od4-dd-l tall">${this.periodGroups.map(([g, list]) => `<div class="od4-dd-g">${__(g)}</div>` + list.map((p) => `<button type="button" data-v="${p}" class="${p === this.s.period ? "on" : ""}">${__(p)}</button>`).join("")).join("")}</div></div>`).insertAfter(btn);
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
			this.$dd = $(`<div class="od4-dd"><div class="od4-dd-l">${Object.keys(this.forecasts).map((f) => `<button type="button" data-v="${f}" class="${f === this.s.forecast ? "on" : ""}">${__(this.forecasts[f])}</button>`).join("")}</div></div>`).insertAfter(btn);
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
		const $d = $(`<div class="od4-dd${k === "customer" ? " wide" : ""}"><input type="text" placeholder="${hint}" aria-label="${hint}"><div class="od4-dd-l"></div><div class="od4-dd-f"><button type="button" class="od4-link" data-a="clear">${__("Clear")}</button><button type="button" class="od4-link" data-a="done">${__("Done")}</button></div></div>`).insertAfter(btn);
		if (btn.getBoundingClientRect().left + (k === "customer" ? 380 : 320) > window.innerWidth) $d.addClass("right");
		this.$dd = $d;
		let rows = [], timer = null, asked = 0;
		const $q = $d.find("input"), $l = $d.find(".od4-dd-l");
		const draw = () => {
			const first = $q.val() ? [] : JSON.parse(before).filter((v) => !rows.some((r) => r.value === v)).map((v) => ({ value: v, label: this.labels[v] || v, sub: this.subs[v], team: this.teams[v] }));
			const all = first.concat(rows);
			$l.html(all.length ? all.map((r) => `<button type="button" data-v="${this.esc(r.value)}" aria-pressed="${picked.includes(r.value)}" class="${picked.includes(r.value) ? "on" : ""}"><i>✓</i><span>${this.esc(r.label)}${r.sub ? `<small>${this.esc(r.sub)}</small>` : ""}</span>${r.team ? `<em>${__("Team")}</em>` : ""}</button>`).join("") : `<div class="od4-empty">${__("No match")}</div>`);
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
			this.page = null; // Period breakdown opens on the current page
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
	chip(t, k) { return t ? `<span class="od4-chip ${k || ""}">${t}</span>` : ""; }
	change(a, b, o = {}) {
		if (a === null || a === undefined || b === null || b === undefined) return "";
		if (!o.pts && !b) return ""; // nothing last year: no change to show
		const x = o.pts ? a - b : (100 * (a - b)) / b;
		if (Math.abs(x) < (o.pts ? 0.05 : 0.5)) return ""; // same as before: no label
		const size = !o.pts && x > -100 && x <= -99.5 ? ">99" : Math.abs(x).toFixed(o.pts ? 1 : 0); // not "100%" while something is left
		return this.chip((x > 0 ? "▲ " : "▼ ") + size + (o.pts ? " pts" : "%"), (x > 0) === !o.down ? "good" : "bad");
	}
	open(title, kind, value, extra) { return `data-open="${this.esc(JSON.stringify(Object.assign({ title, kind, value }, extra || {})))}"`; }
	empty(t) { return `<div class="od4-empty">${__(t)}</div>`; }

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
		this.drawAchieved();
		this.drawBreakdown();
		this.drawMix("groups", this.data.item_groups, this.data.group_order, "group");
		this.drawMix("brands", this.data.brands, this.data.brand_order, "brand");
		this.drawDeals();
		this.drawAging();
		this.drawLost();
		this.drawActivity();
		this.drawTable();
	}

	drawKpis() {
		const k = this.data.kpis, l = this.data.last, ly = (t) => (l ? `${this.compared()}: ${t}` : "&nbsp;");
		const lines = (n, w) => this.chip(this.n(n, "line") + " " + __(w));
		// late lines of every period, with its own click; no label when the card already counts them all
		const A = this.data.late_all, all = A.n > k.late.n ? ` <span class="od4-chip od4-all" title="${__("Late lines of any period")}: ${this.inr(A.v)}" ${this.open(__("Past expected date"), "late", null, { pick: { from: A.from, to: A.to, no_dates: 0, label: __("Past expected date, any period") } })}>${this.num(A.n)} ${__("in all")}</span>` : "";
		const tiles = [
			["Closed won", "#0f7a4a", "won", this.inr(k.won.v), l && this.change(k.won.v, l.won.v), ly(l && this.inr(l.won.v)), lines(k.won.n, "won")],
			["Open pipeline", "#5b3fb5", "open", this.inr(k.open.v), "", this.n(k.open.n, "open line") + " " + __("today"), this.chip(__("Forecast") + " " + this.inr(k.open.forecast), "violet")],
			["Closed lost", "#b5332a", "lost", this.inr(k.lost.v), l && this.change(k.lost.v, l.lost.v, { down: true }), ly(l && this.inr(l.lost.v)), lines(k.lost.n, "lost")],
			["Past expected date", "#8a4b08", "late", this.num(k.late.n), "", this.inr(k.late.v) + " " + __("still open"), k.late.n ? this.chip(this.num(k.late.over30) + " " + __("late over 30 days"), "amber") + all : this.chip(__("None late")) + all],
			["Won, no COF", "#a3246c", "nocof", this.num(k.nocof.opps), "", this.inr(k.nocof.v) + " " + __("won value"), k.nocof.opps ? this.chip(__("Order form to be raised"), "pink") : this.chip(__("Nothing pending"))],
		];
		this.ref("kpis").html(tiles.map(([t, col, kind, v, ch, s, x]) => `<button type="button" class="od4-kpi" ${this.open(__(t), kind)}>
			<b style="color:${col}">${__(t)}</b><span class="od4-kpi-v"><span>${v}</span>${ch || ""}</span><span class="od4-kpi-s">${s}</span><span class="od4-kpi-x">${x}</span></button>`).join("") + this.perfCard());
	}

	// ---------- performance rating: won against the target expected by today; the limits are RATINGS in the .py ----------
	get RATE() { return { Excellent: ["good", "#0f9d76", "#0f7a4a"], Good: ["blue", "#3b7ef8", "#1d4fc4"], Average: ["amber", "#eda100", "#8a4b08"], Poor: ["bad", "#e2564d", "#9f1239"], "Not rated": ["", "#b6bdd6", "#4b5270"] }; }
	rated(x) { return x.rating || "Not rated"; }
	ratePct(p) { return p > 0 && p < 1 ? "<1%" : this.num(Math.floor(p)) + "%"; } // rounded down: 99.6% is not yet 100%
	rateChip(r, t) { return this.chip(this.esc(t || __(r)), this.RATE[r][0]); }
	ratingWhy(x) {
		const why = this.data.performance.why;
		return why === "scope" ? __("Targets do not apply to this period or filter") : why === "future" ? __("The period has not started") : x.target ? "" : __("No sales target entered");
	}
	perfTitle(p) { return !p ? __("Team performance") : p.me ? __("My performance") : `${__("Performance")} · ${p.name}`; }

	// half-circle gauge: zones as wide as their limits on a 0 – 120% scale, the rating and % are inside it, so the needle is a
	// short one at the rim; it stops at the ends. Grey without a rating
	gauge(x) {
		const L = this.data.performance.limits, max = 120, at = (v, r) => { const a = Math.PI * (1 - v / max); return `${(100 + r * Math.cos(a)).toFixed(1)} ${(96 - r * Math.sin(a)).toFixed(1)}`; };
		const arc = (a, b, c) => `<path d="M${at(a, 80)}A80 80 0 0 1 ${at(b, 80)}" fill="none" stroke="${c}" stroke-width="20"/>`;
		const r = this.rated(x), text = (y, cls, t) => `<text x="100" y="${y}" text-anchor="middle" class="${cls}"${cls === "r" ? ` style="fill:${this.RATE[r][2]}"` : ""}>${t}</text>`;
		if (!x.rating) return `<svg viewBox="0 0 200 104" aria-hidden="true">${arc(0, max, "#e3e7f0")}${text(88, "r", __(r))}</svg>`;
		const v = Math.max(0, Math.min(max, x.pct)), gap = 0.7;
		const zones = [["Poor", 0, L.Average], ["Average", L.Average, L.Good], ["Good", L.Good, L.Excellent], ["Excellent", L.Excellent, max]];
		return `<svg viewBox="0 0 200 104" aria-hidden="true">${zones.map(([n, a, b]) => arc(a ? a + gap : a, b < max ? b - gap : b, this.RATE[n][1])).join("")}
			<g transform="rotate(${((180 * v) / max).toFixed(1)} 100 96)"><path d="M27 96L46 89.5V102.5Z" fill="#161a33" stroke="#fff" stroke-width="1.5"/></g>${text(74, "r", __(r))}${text(97, "p", this.esc(this.ratePct(x.pct)))}</svg>`;
	}

	perfCard() {
		const P = this.data.performance, one = P.people.length === 1 && "me" in P.people[0] ? P.people[0] : null, x = one || P.team, r = this.rated(x);
		const next = (x.levels || []).find((l) => l.need > x.won);
		const foot = next ? `<b>${this.inr(next.need - x.won)} ${__("more")}</b> ${__("to reach {0}", [__(next.name)])}` : x.rating ? __("Highest level reached") : this.ratingWhy(x);
		// the title and amounts are in the tooltip and in the details window
		const tip = this.esc(`${this.perfTitle(one)}: ${__(r)}. ${x.rating ? `${this.ratePct(x.pct)} ${__("of expected")}. ${__("{0} won, {1} expected", [this.inr(x.won), this.inr(x.expected)])}` : this.ratingWhy(x)}`);
		return `<button type="button" class="od4-kpi od4-gauge" data-perf="1" title="${tip}" aria-label="${tip}">${this.gauge(x)}<span class="od4-kpi-x">${foot}</span></button>`;
	}

	openPerformance() {
		const d = this.data, P = d.performance, one = P.people.length === 1 && "me" in P.people[0] ? P.people[0] : null, L = P.limits;
		const row = (a, b) => `<div class="od4-pf-r"><span>${a}</span><b>${b}</b></div>`;
		const rule = `<div class="od4-mut">${__("Closed won against the target expected by today. Excellent {0}% or more, Good {1}%, Average {2}%, Poor below {2}%.", [L.Excellent, L.Good, L.Average])}</div>`;
		let html;
		if (one) {
			const t = d.table[0], r = this.rated(one);
			html = `<div class="od4-pf-top"><span style="color:${this.RATE[r][2]}">${__(r)}</span>${one.rating ? this.rateChip(r, `${this.ratePct(one.pct)} ${__("of expected")}`) : ""}</div>`
				+ (one.rating ? `<div class="od4-mut">${__("{0} won, {1} expected", [this.inr(one.won), this.inr(one.expected)])} · ${__("Target")} ${this.inr(one.target)}</div>
					<h3>${__("Won value needed today for each level")}</h3>${one.levels.map((l) => row(this.rateChip(l.name), `${this.inr(l.need)} <small>${l.need > one.won ? `${this.inr(l.need - one.won)} ${__("more")}` : __("reached")}</small>`)).join("")}
					${one.com > 0 ? `<div class="od4-note${one.rating_com === "Poor" ? " warn" : ""}">${__("If all committed deals of this period ({0}) closed today: {1}, {2} of expected.", [this.inr(one.com), __(one.rating_com), this.esc(this.ratePct(one.pct_com))])}</div>` : ""}`
					: `<div class="od4-note plain">${this.ratingWhy(one)}</div>`)
				+ `<h3>${__("Other facts, not part of the rating")}</h3>`
				+ row(__("Win rate"), t && t.cur.r !== null ? Math.round(t.cur.r) + "%" : "–") + row(__("Late lines"), this.num(d.kpis.late.n)) + row(__("Calls held"), this.esc(one.calls))
				+ (d.last ? row(`${__("Won")}, ${this.compared()}`, this.inr(d.last.won.v)) : "");
		} else {
			html = (P.why ? `<div class="od4-note plain">${this.ratingWhy(P.team)}</div>` : "") + (P.people.map((p) => {
				const r = this.rated(p);
				return `<button type="button" class="od4-r od4-pf-p" ${this.open(p.name, "sp", p.name)}><span><b>${this.esc(p.name)}</b><span>${p.rating ? `<b>${this.esc(this.ratePct(p.pct))}</b> ` : ""}${this.rateChip(r)}</span></span>
					${p.rating ? `<span class="od4-track"><i style="width:${Math.max(0, Math.min(100, p.pct))}%;background:${this.RATE[r][1]}"></i></span>` : ""}
					<small>${p.rating ? __("{0} won, {1} expected", [this.inr(p.won), this.inr(p.expected)]) : `${this.inr(p.won)} ${__("won")}${P.why ? "" : " · " + this.ratingWhy(p)}`}</small></button>`;
			}).join("") || this.empty("No sales person for these filters"));
		}
		const dlg = new frappe.ui.Dialog({ title: this.esc(this.perfTitle(one)), fields: [{ fieldtype: "HTML", fieldname: "body" }] });
		dlg.fields_dict.body.$wrapper.html(`<div class="od4-pf">${html}${rule}</div>`).on("click", "[data-open]", (e) => this.openReport(JSON.parse(e.currentTarget.dataset.open)));
		dlg.onhide = () => dlg.$wrapper.remove();
		dlg.show();
	}

	segs(ref, list, on, color, pick) {
		this.ref(ref).empty().append(list.map((t) => $(`<button type="button" aria-pressed="${t === on}">${__(t)}</button>`).toggleClass("on", t === on).css("color", t === on ? color : "").on("click", () => t !== on && pick(t))));
	}

	drawMonths() {
		const M = this.s.metric, key = { Value: "v", Count: "n", "Win %": "wr" }[M], ms = this.data.months, H = 262;
		const lost = { Value: "lost_v", Count: "lost_n" }[M]; // the win rate already counts the lost lines, so no lost bar there
		const f = (v) => (v === null ? "–" : M === "Value" ? this.inr(v) : M === "Count" ? String(Math.round(v * 10) / 10) : Math.round(v) + "%");
		this.ref("mtitle").text(__({ Value: "Won and lost value by month", Count: "Won and lost lines by month", "Win %": "Win rate by month" }[M]));
		this.segs("mseg", ["Value", "Count", "Win %"], M, "#0f7a4a", (t) => { this.s.metric = t; this.drawMonths(); });
		const top = Math.max(...ms.flatMap((m) => [flt(m.cur[key]), flt(m.prev[key]), lost ? flt(m.cur[lost]) : 0]), M === "Value" ? 1000 : 4);
		const pow = Math.pow(10, Math.floor(Math.log10(top / 4)));
		const step = [1, 2, 2.5, 5, 10].map((x) => x * pow).find((x) => x * 4 >= top) || top / 4, n = Math.ceil(top / step - 1e-9);
		const px = (v) => ((H * flt(v)) / (step * n)).toFixed(1) + "px";
		const y = ms[0].year, fy = (a) => `${a}-${String(a + 1).slice(2)}`;
		const ticks = Array.from({ length: n + 1 }, (_x, i) => `<div class="od4-tick ${i ? "" : "zero"}" style="bottom:${(H * i) / n}px"><span>${i ? f(step * i) : M === "Value" ? "₹0" : "0"}</span></div>`).join("");
		const cols = ms.map((m) => {
			const day = moment([m.year, m.month - 1, 1]), name = day.format("MMM"), won = lost ? __("Won") + " " : "";
			const pick = { from: day.format("YYYY-MM-DD"), to: day.clone().endOf("month").format("YYYY-MM-DD"), no_dates: 0 };
			const bar = lost ? `<i class="lost" style="height:${px(m.cur[lost])}" ${this.part(`${name} ${m.year}, ${__("lost")}`, ["Closed Lost"], pick)}></i>` : "";
			const tip = lost ? `<br>${__("Lost")} ${fy(y)}: ${m.future && !m.cur.lost_n ? "–" : f(m.cur[lost])}<br>${__("Lost")} ${fy(y - 1)}: ${f(m.prev[lost])}` : "";
			return `<button type="button" class="od4-col${lost ? " three" : ""}" aria-label="${name}: ${won}${f(m.cur[key])}, ${__("last FY")} ${f(m.prev[key])}${lost ? `, ${__("Lost")} ${f(m.cur[lost])}` : ""}" ${this.open(`${name} ${m.year}, ${__("won")}`, "month", null, { year: m.year, month: m.month })}>
				<i style="height:${px(m.cur[key])};background:#0f9d76"></i><i style="height:${px(m.prev[key])};background:#a3e0c8"></i>${bar}<span>${name}</span>
				<em><b>${name}</b><br>${won}${fy(y)}: ${m.future ? "–" : f(m.cur[key])}<br>${won}${fy(y - 1)}: ${f(m.prev[key])}${tip}</em></button>`;
		}).join("");
		this.ref("months").html(`<div class="od4-leg"><span><i style="background:#0f9d76"></i>${lost ? __("Closed won") + " " : ""}${fy(y)}</span><span><i style="background:#a3e0c8"></i>${lost ? __("Closed won") + " " : ""}${fy(y - 1)}</span>${lost ? `<span><i style="background:#e2564d"></i>${__("Closed lost")} ${fy(y)}</span>` : ""}</div><div class="od4-chart">${ticks}<div class="od4-cols">${cols}</div></div>`);
	}

	drawFunnel() {
		// same widths and colours as the Opportunity Dashboard: highest value on top, width follows position
		const W = [100, 89, 78, 67, 56, 45, 38], C = ["#3b66f0", "#5c58dd", "#6a4fd6", "#4f73c7", "#27808f", "#1b7f5e"], d = this.data;
		const opps = (n) => this.n(n, "opp");
		this.ref("funsub").text(`${__("Open line items")} · ${this.inr(d.open.v)} · ${this.n(d.open.opps, "opportunity", "opportunities")}`);
		this.ref("funnel").html(d.funnel.map((s, i) => {
			const cut = (((W[i] - W[i + 1]) / 2 / W[i]) * 100).toFixed(2);
			return `<button type="button" class="od4-r od4-fs" ${this.open(__(s.stage), "stage", s.stage)}><span>${__(s.stage)}</span><span><span style="width:${W[i]}%;background:${C[i]};clip-path:polygon(0 0,100% 0,${100 - cut}% 100%,${cut}% 100%)">${this.inr(s.v)}</span></span><span>${opps(s.opps)}</span></button>`;
		}).join(""));
		const O = { "Closed Won": ["#eef8f2", "#0f7a4a"], "Closed Lost": ["#fdf1f0", "#b5332a"], Dead: ["#f3f4f7", "#4a5268"] };
		this.ref("outs").html(d.outcomes.map((o) => `<button type="button" class="od4-out" style="background:${O[o.stage][0]}" ${this.open(__(o.stage), "stage", o.stage)}><span style="color:${O[o.stage][1]}">${__(o.stage)}</span><b>${this.inr(o.v)}</b><span>${opps(o.opps)}</span></button>`).join(""));
	}

	// Item group mix and Brand mix; order: the names that keep a fixed colour whatever is filtered
	drawMix(ref, list, order, kind) {
		const d = this.data, all = list.filter((b) => b.v || b.pv), $b = this.ref(ref);
		// top 7; the header button opens the full list in the card and closes it again
		const more = all.length > 7, full = more && !!(this.mixAll || {})[ref];
		this.ref(ref + "all").prop("hidden", !more).attr("aria-expanded", String(full)).text(full ? __("Show top 7") : `${__("View all")} ${this.num(all.length)}`)
			.off("click").on("click", () => { this.mixAll = Object.assign({}, this.mixAll, { [ref]: !full }); this.drawMix(ref, list, order, kind); });
		if (!all.length) return $b.html(this.empty("No opportunities for these filters"));
		const C = [["#257de0", "#acd0f4"], ["#f47230", "#fbcbb2"], ["#00b894", "#9ee4d7"], ["#f2a600", "#fadd9e"], ["#ee7fac", "#f9cfe0"], ["#008a17", "#9ed3a6"], ["#6a4ce2", "#c7bbf4"]];
		const rows = full ? all : all.slice(0, 7), max = Math.max(1, ...rows.flatMap((b) => [b.v, b.pv])), ly = !!d.compare;
		$b.html(`<div class="od4-leg">${ly ? __("Dark bar: this period. Light bar: {0}.", [this.compared()]) : __(this.s.period) + "."}${more && !full ? " " + __(kind === "group" ? "Top 7 of {0} item groups." : "Top 7 of {0} brands.", [all.length]) : ""}</div><div class="od4-bars${full ? " full" : ""}">` + rows.map((b) => {
			const [c1, c2] = C[order.indexOf(b.name)] || ["#64708f", "#c8cddc"];
			return `<button type="button" class="od4-r od4-b" ${this.open(b.name, kind, b.name)}><span title="${this.esc(b.name)}">${this.esc(b.name)}</span><span><i style="width:${(100 * b.v) / max}%;background:${c1}"></i>${ly ? `<i style="width:${(100 * b.pv) / max}%;background:${c2}"></i>` : ""}</span><b>${this.inr(b.v)}</b><span>${ly ? this.change(b.v, b.pv) : ""}</span></button>`;
		}).join("") + "</div>");
	}

	drawDeals() {
		const d = this.data, L = d.kpis.late;
		const rows = (ls, color, none) => (ls.length ? ls.map((l) => `<button type="button" class="od4-r od4-deal" ${this.open(`${l.opp} · ${l.cust}`, "opp", l.opp)}><span><b>${this.esc(l.cust)}</b><small><b class="od4-id">${this.esc(l.opp)}</b> · ${this.esc([l.brand, __(l.stage), l.sp].join(" · "))}</small></span><span><b>${this.inr(l.v)}</b><em style="color:${color}">${l.late ? this.n(l.late, "day late", "days late") : this.date(l.exp)}</em></span></button>`).join("") : this.empty(none));
		this.ref("chasesub").text(`${this.n(L.n, "late line")}, ${__("largest first")}`);
		this.ref("chase").html(rows(d.chase, "#a34a08", "No late lines for these filters"));
		this.ref("soonsub").text(`${moment(d.soon.from).format("D MMM")} – ${this.date(d.soon.to)}, ${__("any period")} · ${this.inr(d.soon.v)}, ${__("largest first")}`);
		this.ref("soon").html(rows(d.soon.rows, "#047857", "Nothing due in the next 45 days"));
		[["chaseall", L.n, "Chase today", "late"], ["soonall", d.soon.n, "Closing in the next 45 days", "soon"]].forEach(([ref, n, title, kind]) =>
			this.ref(ref).prop("hidden", !n).text(`${__("View all")} ${this.num(n)}`).attr("data-open", JSON.stringify({ title: __(title), kind })));
	}

	// Comparison rows by the clicked column; a missing win rate always goes last, equal rows by name
	sorted(rows) {
		const { sort: k, asc } = this.s, up = asc ? 1 : -1, name = (a, b) => String(a.name).localeCompare(String(b.name));
		if (k === "name") return [...rows].sort((a, b) => up * name(a, b));
		const none = (x) => x === null || x === undefined;
		return [...rows].sort((a, b) => {
			const x = a.cur[k], y = b.cur[k];
			if (none(x) || none(y)) return none(x) - none(y) || name(a, b);
			return up * (x - y) || name(a, b);
		});
	}

	drawTable() {
		const d = this.data, s = this.s, rows = this.sorted(d.table).slice(0, this.shown), t = d.total, ly = !!d.compare;
		const kind = { "Sales person": "sp", Customer: "cust", Brand: "brand", Type: "type" }[s.group_by];
		this.segs("gseg", ["Sales person", "Customer", "Brand", "Type"], s.group_by, "#5b3fb5", (g) => { s.group_by = g; this.load(); });
		this.ref("tablesub").text(ly && rows.some((r) => r.prev && r.prev.o) ? __("each cell: now, {0}, change", [this.compared()]) : "");
		// last year and the change only when last year has something (a 0% win rate is a real rate)
		const has = (b, o) => ly && (o ? b !== null && b !== undefined : !!b);
		const cell = (a, b, f, o) => `<td><b>${f(a)}</b>${has(b, o) ? ` <small>${f(b)}</small> ${this.change(a, b, o)}` : ""}</td>`;
		const heads = [["name", s.group_by], ["o", "Opportunities"], ["v", "Total value"], ["w", "Won value"], ["r", "Win rate"]].map(([k, t]) => {
			const on = s.sort === k;
			return `<th${k === "name" ? ' class="l"' : ""} aria-sort="${on ? (s.asc ? "ascending" : "descending") : "none"}"><button type="button" class="od4-sort${on ? " on" : ""}" data-sort="${k}" title="${__("Sort by {0}", [__(t)])}">${__(t)} <i>${on ? (s.asc ? "▲" : "▼") : "↕"}</i></button></th>`;
		}).join("");
		const money = (v) => this.inr(v), num = (v) => this.num(v), pc = (v) => this.pc(v);
		this.ref("table").html(rows.length ? `<div class="od4-scroll"><table class="od4-tb violet" style="min-width:940px"><thead><tr>${heads}</tr></thead><tbody>`
			+ rows.map((r) => { const p = r.prev || {}; return `<tr><td class="l"><button type="button" class="od4-link od4-violet" ${this.open(r.name, kind, r.key)}>${this.esc(r.name)}</button></td>${cell(r.cur.o, p.o, num)}${cell(r.cur.v, p.v, money)}${cell(r.cur.w, p.w, money)}${cell(r.cur.r, p.r, pc, { pts: true })}</tr>`; }).join("")
			+ `</tbody><tfoot><tr><td class="l">${__("Total")}</td><td>${num(t.o)}</td><td>${money(t.v)}</td><td>${money(t.w)}</td><td>${pc(t.r)}</td></tr></tfoot></table></div>`
			+ (d.table.length <= this.pageSizes[0] ? "" : `<div class="od4-more"><div class="od4-pages" role="group" aria-label="${__("Rows per page")}">${this.pageSizes.map((n) => `<button type="button" data-size="${n}" aria-pressed="${n === this.pageSize}" class="${n === this.pageSize ? "on" : ""}">${n}</button>`).join("")}</div>
				<span>${__("Showing {0} of {1}", [this.num(rows.length), this.num(d.table.length)])}</span>${d.table.length > rows.length ? `<button type="button" class="od4-btn" data-a="more">${__("Load More")}</button>` : ""}</div>`) : this.empty("No opportunities for these filters"));
		// first click: numbers highest first, names A to Z; the same column again turns the order round
		this.ref("table").find("[data-sort]").on("click", (e) => {
			const k = e.currentTarget.dataset.sort;
			Object.assign(s, { asc: s.sort === k ? !s.asc : k === "name", sort: k });
			this.shown = this.pageSize;
			this.drawTable();
			this.ref("table").find(`[data-sort="${k}"]`).trigger("focus");
		});
		// same as a Frappe list: a page size starts again from the top, Load More adds one more page
		this.ref("table").find("[data-size]").on("click", (e) => { this.pageSize = this.shown = cint(e.currentTarget.dataset.size); this.drawTable(); });
		this.ref("table").find('[data-a="more"]').on("click", () => { this.shown += this.pageSize; this.drawTable(); });
	}

	// ---------- sections of the first Opportunity Dashboard ----------
	// what a click on won / committed / both opens; no types left = nothing to open
	part(title, stages, extra = {}) {
		if (extra.opp_types && !extra.opp_types.length) return "disabled";
		return this.open(title, "part", null, { pick: Object.assign({ stages }, extra) });
	}
	get WON() { return ["Closed Won"]; }
	get COM() { return ["Order Committed", "Negotiation", "Proposal"]; }

	drawAchieved() {
		const a = this.data.achieved, L = this.s.line, d = a[L.toLowerCase()], $b = this.ref("achieved");
		this.segs("achseg", ["Bottomline", "Topline"], L, "#0f7a4a", (t) => { this.s.line = t; this.drawAchieved(); });
		this.ref("achsub").text(this.s.period === "All time" ? __("All time") : a.past ? __("closed period") : a.future ? __("upcoming period") : a.days_left ? this.n(a.days_left, "day") + " " + __("left") : __("last day"));
		const none = d.target === null, has = !none && d.target > 0, gap = has ? Math.max(0, d.target - d.won) : 0, q = has ? (100 * d.won) / d.target : 0;
		const pos = (v) => Math.max(0, v), scale = Math.max(has ? d.target : 0, pos(d.won) + pos(d.com)) || 1, w = (v, m) => `width:${(100 * pos(v)) / m}%`;
		const pct = has ? ` <small>${q > 0 && q < 1 ? "<1" : Math.floor(q)}%</small>` : "";
		let ok = true, msg;
		if (none) msg = __("Targets are set per sales person for one financial year, so they are not shown for this period or filter.");
		else if (!has) msg = __("No sales target set for this selection.");
		else if (!gap) msg = __("Target achieved. Closed won is {0} above target.", [this.inr(d.won - d.target)]);
		else if (d.com >= gap) msg = __("Committed deals cover the gap {0} times. If {1}% of the committed value closes, the target is met.", [(d.com / gap).toFixed(2), Math.ceil((100 * gap) / d.com)]);
		else { ok = false; msg = __("Committed deals cover {0}% of the gap. {1} more is needed to meet the target.", [Math.floor((100 * pos(d.com)) / gap), this.inr(gap - pos(d.com))]); }
		const stat = (t, v, c, attr) => (attr ? `<button type="button" class="od4-r" ${attr}>` : "<div>") + `<span>${__(t)}</span><b style="color:${c}">${v}</b>` + (attr ? "</button>" : "</div>");
		// a type picked in the filter bar stays applied when New or Renewal is clicked
		const only = (list) => (this.s.opp_type.length ? list.filter((t) => this.s.opp_type.includes(t)) : list);
		const max = Math.max(pos(d.won_new) + pos(d.com_new), pos(d.won_ren) + pos(d.com_ren)) || 1;
		const type = (t, k, cls, list) => {
			const x = { opp_types: only(list) };
			return `<div class="od4-ty"><span class="od4-chip ${cls}">${__(t)}</span><span class="od4-stack"><i style="${w(d["won_" + k], max)}"></i><i class="com" style="${w(d["com_" + k], max)}"></i></span>
				<span><button type="button" class="od4-link od4-green" ${this.part(`${__(t)}, ${__("won")}`, this.WON, x)}>${this.inr(d["won_" + k])} ${__("won")}</button><button type="button" class="od4-link od4-amber" ${this.part(`${__(t)}, ${__("committed")}`, this.COM, x)}>${this.inr(d["com_" + k])} ${__("committed")}</button></span></div>`;
		};
		$b.html(`<div class="od4-stats">${stat("Target", has ? this.inr(d.target) : "–", "#161a33")}${stat("Achieved", this.inr(d.won) + pct, "#0f7a4a", this.part(__("Achieved"), this.WON))}${stat("Gap", has ? this.inr(gap) : "–", "#b5332a")}${stat("Committed", this.inr(d.com), "#8a4b08", this.part(__("Committed"), this.COM))}</div>
			<div class="od4-stack big"><i style="${w(d.won, scale)}"></i><i class="com" style="${w(d.com, scale)}"></i>${has && scale > d.target ? `<u style="left:${(100 * d.target) / scale}%"></u>` : ""}</div>
			<div class="od4-leg"><span><i style="background:#0f9d76"></i>${__("Closed won")}</span><span><i class="od4-stripe"></i>${__("Committed: Proposal, Negotiation, Order Committed")}</span>${has && scale > d.target ? `<span><i style="background:#161a33;width:2px"></i>${__("Target")}</span>` : ""}</div>
			<div class="od4-tys">${type("New", "new", "", ["New"])}${type("Renewal", "ren", "violet", a.renewal_types)}</div>
			<div class="od4-note ${ok ? "" : "warn"}${none || !has ? " plain" : ""}">${msg}</div>
			${L === "Bottomline" ? `<div class="od4-mut">${__("Bottomline = 80% of value less supplier cost and ORC; 12% of value where the cost is not known.")}</div>` : ""}`);
	}

	// the period cut into days, weeks, months or quarters; a page is a week, a month, a quarter or a financial year.
	// Weeks are calendar weeks (they start on the system's first day of the week, same as the "This week" filter), cut at the
	// month's end and numbered inside their month: Dec 2026 = 1 – 5, 6 – 12, 13 – 19, 20 – 26, 27 – 31
	buckets(g) {
		const { from, to } = this.data.period, daily = Object.entries(this.data.daily), today = this.data.today, end = moment(to), out = [];
		const fyOf = (m) => (m.month() >= 3 ? m.year() : m.year() - 1), fy = (m) => `FY ${fyOf(m)}-${String(fyOf(m) + 1).slice(2)}`, q = (m) => `Q${Math.floor(((m.month() + 9) % 12) / 3) + 1}`;
		const dow = frappe.datetime.get_first_day_of_the_week_index(), into = (m) => (m.day() - dow + 7) % 7; // days since the week began
		const weekNo = (m) => Math.floor((m.date() - 1 + into(m.clone().startOf("month"))) / 7) + 1;
		for (let s = moment(from), i = 0; s <= end; i++) {
			let e = g === "Day" ? s.clone() : g === "Week" ? moment.min(s.clone().add(6 - into(s), "days"), s.clone().endOf("month").startOf("day")) : s.clone().endOf(g === "Month" ? "month" : "quarter").startOf("day");
			if (e > end) e = end.clone();
			const S = s.format("YYYY-MM-DD"), E = e.format("YYYY-MM-DD"), b = { from: S, to: E, won: 0, com: 0 };
			b.name = g === "Day" ? s.format("ddd") : g === "Week" ? `${__("Week")} ${weekNo(s)}` : g === "Month" ? s.format("MMMM") : q(s);
			b.range = g === "Day" ? s.format("D MMM YYYY") : S === E ? s.format("D MMM") : `${s.format("D MMM")} – ${e.format("D MMM")}`;
			b.page = g === "Day" ? `${__("Days")} ${Math.floor(i / 7) * 7 + 1} – ${Math.floor(i / 7) * 7 + 7}` : g === "Week" ? s.format("MMMM YYYY") : g === "Month" ? `${q(s)} · ${fy(s)}` : fy(s);
			b.state = E < today ? "Closed" : S > today ? "Upcoming" : "Current";
			daily.forEach(([d, v]) => { if (d >= S && d <= E) { b.won += v[0]; b.com += v[1]; } });
			out.push(b);
			s = e.clone().add(1, "day");
		}
		return out;
	}

	drawBreakdown() {
		const p = this.data.period, days = moment(p.to).diff(p.from, "days") + 1;
		const list = days <= 10 ? ["Day"] : days <= 45 ? ["Week"] : days <= 100 ? ["Week", "Month"] : days <= 400 ? ["Week", "Month", "Quarter"] : ["Month", "Quarter"];
		if (!list.includes(this.cut)) this.cut = list[0];
		const all = this.buckets(this.cut), names = [...new Set(all.map((b) => b.page))], pages = names.map((n) => all.filter((b) => b.page === n));
		const sum = (ls, k) => ls.reduce((t, b) => t + b[k], 0);
		const line = (ls) => `<span style="color:#0f7a4a">${__("Won")} ${this.inr(sum(ls, "won"))}</span> · <span style="color:#8a4b08">${__("Committed")} ${this.inr(sum(ls, "com"))}</span>`;
		this.segs("pbseg", list, this.cut, "#5b3fb5", (t) => { this.cut = t; this.page = null; this.drawBreakdown(); });
		this.ref("pbsub").html(line(all));
		if (this.page === null || this.page === undefined) {
			const now = pages.findIndex((ls) => ls.some((b) => b.state === "Current"));
			this.page = now >= 0 ? now : all[all.length - 1].state === "Closed" ? pages.length - 1 : 0;
		}
		const at = this.page, ls = pages[at], many = pages.length > 1;
		const nav = (dir, t, sign) => (many ? `<button type="button" class="od4-btn" data-to="${at + dir}" aria-label="${__(t)}" ${pages[at + dir] ? "" : "disabled"}>${sign}</button>` : "<span></span>");
		this.ref("breakdown").html(`${many ? `<div class="od4-pg">${nav(-1, "Previous", "‹")}<div><b>${names[at]}</b> <small>${at + 1} / ${pages.length}</small><div>${line(ls)}</div></div>${nav(1, "Next", "›")}</div>` : ""}
			<div class="od4-pbs">${ls.map((b) => {
				const x = { from: b.from, to: b.to, no_dates: 0 }, t = `${b.name} · ${b.range}`;
				return `<div class="od4-pb ${b.state.toLowerCase()}"><button type="button" class="od4-r" ${this.part(`${t}, ${__("won and committed")}`, this.WON.concat(this.COM), x)}><span><b>${b.name}</b><span class="od4-chip ${b.state === "Current" ? "good" : b.state === "Upcoming" ? "violet" : ""}">${__(b.state)}</span></span><small>${b.range}</small></button>
					<div><button type="button" class="od4-r" ${this.part(`${t}, ${__("won")}`, this.WON, x)}><small>${__("Won")}</small><b style="color:#0f7a4a">${this.inr(b.won)}</b></button><button type="button" class="od4-r" ${this.part(`${t}, ${__("committed")}`, this.COM, x)}><small>${__("Committed")}</small><b style="color:#8a4b08">${this.inr(b.com)}</b></button></div></div>`;
			}).join("")}</div>`);
		this.ref("breakdown").find("[data-to]").on("click", (e) => { this.page = cint(e.currentTarget.dataset.to); this.drawBreakdown(); });
	}

	drawAging() {
		const a = this.data.aging, max = Math.max(1, ...a.buckets.map((b) => b.v)), open = this.data.funnel.map((x) => x.stage);
		const C = [["#0f7a4a", "#0f9d76"], ["#8a4b08", "#eda100"], ["#a34a08", "#f47230"], ["#b5332a", "#e2564d"]];
		this.ref("aging").html(`<div class="od4-ages">${a.buckets.map((b, i) => `<button type="button" class="od4-tile" ${this.part(`${__("Open")}, ${b.label}`, open, { created_from: b.from, created_to: b.to, no_dates: 1 })}><b style="color:${C[i][0]}">${__(b.label)}</b><span>${this.inr(b.v)}</span><small>${this.n(b.opps, "opportunity", "opportunities")}</small><span class="od4-track"><i style="width:${(100 * b.v) / max}%;background:${C[i][1]}"></i></span></button>`).join("")}</div>
			<div class="od4-note warn">${this.n(a.past30.opps, "open opportunity", "open opportunities")} (${this.inr(a.past30.v)}) ${__("created more than 30 days ago")}</div>`);
	}

	drawLost() {
		const L = this.data.lost_reasons, k = this.data.kpis.lost, max = Math.max(1, ...L.rows.map((r) => r.v));
		this.ref("lostsub").text(`${this.inr(k.v)} · ${this.n(k.opps, "opportunity", "opportunities")}${L.count > L.rows.length ? ` · ${__("top {0} of {1} reasons", [L.rows.length, L.count])}` : ""}`);
		this.ref("lostall").prop("hidden", !k.n).text(`${__("View all")} ${this.num(k.n)}`).attr("data-open", JSON.stringify({ title: __("Closed lost"), kind: "lost" }));
		this.ref("lost").html(L.rows.length ? `<div class="od4-losts">${L.rows.map((r) => {
			const t = this.esc(r.reason || __("Reason not filled in"));
			return `<div><div><span title="${t}"${r.reason ? "" : ' class="none"'}>${t}</span><span><b>${this.inr(r.v)}</b> · ${this.n(r.opps, "opp")}</span></div><span class="od4-track"><i style="width:${(100 * r.v) / max}%;background:${r.reason ? "#e2564d" : "#b6bdd6"}"></i></span></div>`;
		}).join("")}</div>` : this.empty("No lost deals for these filters"));
	}

	drawActivity() {
		const s = this.s, more = s.brand.length || s.customer.length || s.opp_type.length || s.forecast !== "All";
		this.ref("actsub").text(__(s.period) + (more ? ` · ${__("calls, appointments, customers and tasks follow only the period, scope and sales person")}` : ""));
		this.ref("activity").html(this.data.activity.map((a, i) => `<button type="button" class="od4-tile" data-act="${i}"><b style="color:${a.color}">${__(a.label)}</b><span>${this.esc(a.value)} <small>${this.esc(a.of)}</small></span><span class="od4-track"><i style="width:${a.w};background:${a.bar}"></i></span><small>${this.esc(a.note)}</small></button>`).join(""));
		this.ref("activity").find("[data-act]").on("click", (e) => {
			const a = this.data.activity[cint(e.currentTarget.dataset.act)], l = a.link;
			// demos and opportunities created open the report, the others their own list with the same filters
			if (l.insights) return this.openReport({ title: __(a.label), kind: "part", pick: Object.assign({}, l.insights) });
			const q = new URLSearchParams();
			if (l.status) q.set("status", l.status);
			if (l.filters.length) q.set("filters", JSON.stringify(l.filters));
			frappe.router.push_state(`/app/${l.page}?${q}`);
		});
	}

	// ---------- details dialog ----------
	// A click opens the same report as the Opportunity Dashboard: Opp Insights with this page's filters
	openReport({ title, kind, value, year, month, pick }) {
		if (kind === "opp") return window.open(`/app/opp-list-v3/${encodeURIComponent(value)}`, "_blank"); // new tab: the dashboard stays open
		const s = this.s, d = this.data, open = d.funnel.map((x) => x.stage), won = ["Closed Won"];
		const dash = {
			src: "v3", /* same rows and rules as V3 */ scope: d.scope.value, scope_label: d.scope.label, period: s.period, forecast: s.forecast,
			sps: s.sales_person, brands: s.brand, opp_types: s.opp_type, customer: s.customer, stages: [],
			range_from: d.period.from, range_to: d.period.to, no_dates: s.period === "All time" ? 1 : 0, label: `${s.period} · ${title}`,
		};
		const stages = { open, won, lost: ["Closed Lost"], stage: [value], nocof: won, month: won, late: open, soon: open };
		if (stages[kind]) dash.stages = stages[kind];
		if (["late", "soon", "nocof"].includes(kind)) dash.kind = kind;
		if (kind === "sp") dash.sps = [value];
		if (kind === "cust") dash.customer = [value];
		if (kind === "brand") dash.brands = [value];
		if (kind === "group") dash.item_group = value;
		if (kind === "type") dash.opp_types = [value];
		// the next 45 days from today, whatever the period: the report's date boxes show the same dates
		if (kind === "soon") Object.assign(dash, { from: d.soon.from, to: d.soon.to, no_dates: 0, label: title });
		// late = expected before today: the report's dates stop at yesterday, not at the period's end
		if (kind === "late") {
			const last = moment(d.today).subtract(1, "day").format("YYYY-MM-DD");
			if (d.period.from <= last) Object.assign(dash, { from: d.period.from, to: d.period.to < last ? d.period.to : last, no_dates: 0 });
		}
		if (kind === "month") {
			const m = moment([year, month - 1, 1]);
			Object.assign(dash, { from: m.format("YYYY-MM-DD"), to: m.endOf("month").format("YYYY-MM-DD"), no_dates: 0 });
		}
		if (pick) Object.assign(dash, pick); // stages, types or dates of the clicked part
		// what the report's own filter boxes cannot show
		dash.fixed = [{ late: __("Past expected date"), soon: __("Closing in the next 45 days"), nocof: __("Won, no COF") }[kind]]
			.concat(dash.customer.length > 2 ? this.n(dash.customer.length, "customer") : dash.customer.map((c) => this.labels[c] || (kind.startsWith("cust") ? title.replace(`, ${__("won")}`, "") : c))).filter(Boolean);
		window.open(`/app/opp-insights?dash=${encodeURIComponent(JSON.stringify(dash))}`, "_blank"); // new tab: the dashboard stays open
	}

}
