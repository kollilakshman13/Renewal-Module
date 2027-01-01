// =====================================================================
// Opportunity Dashboard: weekly / monthly / quarterly / yearly review board
// Part 1: page shell, period selector, team strip (styles: review_dashboard.css)
// =====================================================================

{% include "renewal_module/custom_module/page/review_dashboard/review_board.js" %}

frappe.pages["review-dashboard"].on_page_load = function (wrapper) {
	frappe.review_dashboard_page = new reviewDashboardPage(wrapper);
};

frappe.pages["review-dashboard"].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "review-dashboard");
	ensureOpdAssets();

	const ensureSupportLayoutLoaded = (cb) => {
		if (typeof loadSupportLayout === "function") return cb();
		frappe.require(["/assets/renewal_module/js/issue_themes/support_layout2.js"], () => {
			setTimeout(cb, 10);
		});
		frappe.require(["/assets/renewal_module/css/issue_themes/support_theme2.css"]);
	};

	ensureSupportLayoutLoaded(() => {
		loadSupportLayout(pageWrapper, () => {
			if (!frappe.review_dashboard_page || frappe.review_dashboard_page.wrapper !== pageWrapper) {
				frappe.review_dashboard_page = new reviewDashboardPage(pageWrapper);
			}
			frappe.review_dashboard_page.render();
		});
	});
};

function ensureOpdAssets() {
	if (!document.querySelector('link[data-opd-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@600;700;800&family=DM+Sans:wght@400;500;600;700&display=swap";
		link.setAttribute("data-opd-fonts", "1");
		document.head.appendChild(link);
	}
}

// ---------------------------------------------------------------------
// Page (uses the class names from review_dashboard.css)
// ---------------------------------------------------------------------
class reviewDashboardPage extends ReviewBoard {
	constructor(wrapper) {
		super(wrapper, { template: "review_dashboard", path: "/app/review-dashboard" });
	}

	bind($root) {
		this.bindBoard($root);
		this.bindClosures();
		this.bindFunnel();
		this.bindDims();
		this.bindPerf();
		this.bindSlipMap();
		this.bindLastVerdict();
		// back from a tab opened here: answers and dates may have changed there, so read them again
		$(document).off("visibilitychange.opdBack").on("visibilitychange.opdBack", () => {
			if (document.visibilityState !== "visible" || !this._opened || window.location.pathname !== this.opts.path) return;
			this._dataKey = null;
			this.clearAnswers();
			this.loadData();
		});
	}

	// every click-through opens in a new tab; the dashboard stays as it is
	go(url) {
		this._opened = true;
		window.open(url, "_blank");
	}

	showLoading() { this.$("#tiles").html(`<div class="empty">${__("Loading…")}</div>`); }

	renderSections() {
		const P = this.state.P, PV = opdP.shift(P, -1);
		this.cur = opdE.evalPeriod(P, this.viewLines());
		this.prev = opdE.evalPeriod(PV, this.viewLines());
		this.renderTeam();
		this.renderTiles();
		this.renderClosures();
		this.renderFunnel();
		this.renderDims();
		this.renderPerf();
		this.renderLastVerdict();
		this.renderReasons();
		this.renderSlipMap();
	}

	ring(p) {
		const r = 24, c = 2 * Math.PI * r, v = p == null ? 0 : p;
		const col = p == null ? "var(--line)" : p >= 70 ? "var(--good)" : p >= 50 ? "var(--warn)" : "var(--bad)";
		return `<svg width="62" height="62" viewBox="0 0 62 62" aria-hidden="true">
			<circle cx="31" cy="31" r="${r}" fill="none" stroke="var(--grey-soft)" stroke-width="6"/>
			<circle cx="31" cy="31" r="${r}" fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${c * v / 100} ${c}" transform="rotate(-90 31 31)"/>
			<text x="31" y="35" text-anchor="middle" font-size="13" font-weight="700" fill="var(--fg)">${p == null ? "—" : p + "%"}</text></svg>`;
	}

	renderTiles() {
		const P = this.state.P, PV = opdP.shift(P, -1), gw = this.cur.g, L = (n) => opdFmt.inrL(n);
		const cc = this.cur.rows.filter((r) => r.committed);
		const trusted = cc.filter((r) => r.slips < 2), lowT = cc.filter((r) => r.slips >= 2);
		const added = this.cur.rows.filter((r) => r.added);
		const won = this.cur.rows.filter((r) => r.out === "won");
		const lost = this.cur.rows.filter((r) => r.out === "lost" || r.out === "dead"), dead = lost.filter((r) => r.out === "dead").length;
		const pc = this.prev.rows.filter((r) => r.committed), pSlip = pc.filter((r) => r.out === "slip");
		const acc = opdE.accuracyOf(this.prev);
		const isNow = P.s <= opdE.today() && opdE.today() <= P.e;
		this.$("#tiles").html(`
			<div class="tile t-green"${this.oi("won", __("Won"), { stages: ["Closed Won"] })}><b class="num">${L(opdE.sum(won))}</b><span>${__("Won")} · ${P.short}</span><small>${opdE.deals(won)} ${__("deals")} · ${won.length} ${__("lines")}${isNow ? " " + __("so far") : ""}</small></div>
			<div class="tile t-blue"${this.oi("committed", __("Committed"))}><b class="num">${L(opdE.sum(trusted))}</b><span>${__("Committed")} · ${P.short}</span><small>${opdE.deals(trusted)} ${__("deals")} · ${trusted.length} ${__("lines")} · ${added.length} ${__("added later")}</small></div>
			<div class="tile t-red"${this.oi("lost", __("Lost or dead"), { stages: ["Closed Lost", "Dead"] })}><b class="num">${L(opdE.sum(lost))}</b><span>${__("Lost")} · ${P.short}</span><small>${opdE.deals(lost)} ${__("deals")} · ${lost.length} ${__("lines")}${dead ? ` · ${__("{0} dead", [dead])}` : ""}</small></div>
			<div class="tile t-orange"${this.oi("slipped", __("Slipped out"), { prev: 1 })}><b class="num">${L(opdE.sum(pSlip))}</b><span>${__("Slipped out of")} ${PV.short}</span><small>${opdE.deals(pSlip)} ${__("deals")} · ${pSlip.length} ${__("of")} ${pc.length} ${__("lines")}</small></div>
			<div class="tile t-violet"${this.oi("low_trust", __("Low trust"))}><b class="num">${L(opdE.sum(lowT))}</b><span>${__("Low trust, excluded")}</span><small>${opdE.deals(lowT)} ${__("deals pushed 2+")} ${gw}s</small></div>
			<div class="tile t-ring"${this.oi("commits", __("All commits"), { prev: 1 })}>${this.ring(acc)}<div><strong>${__("Commit accuracy")}</strong><small>${PV.short} · ${__("lines won within the committed")} ${gw}</small></div></div>`);
	}

	// ----- Part 3: Closures due card (summary) -----
	renderClosures() {
		const P = this.state.P, gw = this.cur.g, L = (n) => opdFmt.inrL(n), esc = frappe.utils.escape_html;
		const { due, movedOut, G } = this.dueGroups();

		const amt = (rows) => opdE.sum(rows);
		const pft = (rows) => rows.reduce((s, r) => s + (r.it.profit || 0), 0);
		const deals = (rows) => opdE.deals(rows);
		const dl = (rows) => { const n = deals(rows); return `${n} ${n === 1 ? __("deal") : __("deals")} · ${rows.length} ${rows.length === 1 ? __("line") : __("lines")}`; };
		const tot = amt(due);

		const status = (rows) => {
			const w = rows.filter((r) => r.out === "won"), o = rows.filter((r) => r.out === "open"), l = rows.filter((r) => r.out === "lost" || r.out === "dead");
			return `<span class="st"><i style="background:var(--good)"></i>${__("Won")} ${L(amt(w))}</span>`
				+ `<span class="st"><i style="background:var(--muted)"></i>${__("Open")} ${L(amt(o))}</span>`
				+ (l.length ? `<span class="st"><i style="background:var(--bad)"></i>${__("Lost")} ${L(amt(l))}</span>` : "");
		};
		const META = {
			fresh: { lbl: __("First committed for {0}", [P.short]), sub: __("New promises for this period"), col: "var(--accent)", set: "fresh", t: __("First committed") },
			slip: { lbl: __("Slipped in from earlier"), sub: __("Promised for an earlier period, pushed into this one"), col: "var(--warn)", set: "slip_in", t: __("Slipped in") },
			pull: { lbl: __("Pulled in from later"), sub: __("Planned for a later period, brought forward"), col: "var(--violet)", set: "pull_in", t: __("Pulled in") },
		};
		const keys = ["fresh", "slip", "pull"].filter((k) => k !== "pull" || G.pull.length);
		const slipPct = tot ? Math.round(amt(G.slip) / tot * 100) : 0;

		// slipped-in lines grouped by the period they were first promised for
		const fromMap = new Map();
		G.slip.forEach((r) => {
			const q = opdP.periodFor(gw, r.first);
			if (!fromMap.has(q.s)) fromMap.set(q.s, { q, rows: [] });
			fromMap.get(q.s).rows.push(r);
		});
		const from = [...fromMap.values()].sort((a, b) => (a.q.s < b.q.s ? -1 : 1));
		const qLabel = (q) => q.type === "week" ? `${q.short} · ${opdP.fmt(q.s)}` : q.short;

		if (!due.length && !movedOut.length) {
			this.$("#clo").html(`<div class="ch"><div><h3>${__("Closures due")} · ${esc(P.short)}</h3><p>${esc(P.label)}</p></div></div>
				<div class="empty">${__("No lines are expected to close in this period.")}</div>`);
			return;
		}

		this.$("#clo").html(`
			<div class="ch"><div><h3>${__("Closures due")} · ${esc(P.short)}</h3>
				<p>${__("Every line expected to close in {0}, and where it came from", [esc(P.label)])}</p></div>
				<button type="button" class="more" data-tab="all">${__("View deals")} ›</button></div>
			<div class="clo-body">
				<div class="clo-total" data-tab="all">
					<small>${__("Total due")}</small>
					<b class="num"${this.oi("due", __("Total due"))}>${L(tot)}</b>
					<span class="num">${dl(due)} · ${__("profit")} ${L(pft(due))}</span>
					<div class="clo-status">${status(due)}</div>
					${slipPct ? `<p class="clo-call ${slipPct >= 50 ? "c-bad" : slipPct >= 25 ? "c-warn" : "c-mute"}"><b class="num">${slipPct}%</b> ${__("of this {0}'s value was carried over from earlier {0}s", [gw])}</p>` : ""}
				</div>
				<div class="clo-split">
					<div class="clo-bar">${keys.map((k) => amt(G[k]) ? `<i style="width:${(amt(G[k]) / (tot || 1) * 100).toFixed(2)}%;background:${META[k].col}" title="${esc(META[k].lbl)}: ${L(amt(G[k]))}"></i>` : "").join("")}</div>
					${keys.map((k) => `<div class="clo-row" data-tab="${k}">
						<span class="sw" style="background:${META[k].col}"></span>
						<div class="clo-lbl"><b>${esc(META[k].lbl)}</b><span>${esc(META[k].sub)}</span></div>
						<div class="clo-amt num"><b${G[k].length ? this.oi(META[k].set, META[k].t) : ""}>${L(amt(G[k]))}</b><span>${dl(G[k])}</span></div>
						<div class="clo-st">${G[k].length ? status(G[k]) : '<span class="c-mute">—</span>'}</div>
					</div>`).join("")}
				</div>
			</div>
			${from.length ? `<div class="clo-from"><small>${__("Slipped in · originally promised for")}</small>
				<div class="clo-chips">${from.map((f) => `<span class="fchip"${this.oi("slip_in", __("Slipped in, first promised for {0}", [f.q.short]), { first: [f.q.s, f.q.e] })}><b>${esc(qLabel(f.q))}</b><span class="num">${dl(f.rows)} · ${L(amt(f.rows))}</span></span>`).join("")}</div></div>` : ""}
			${movedOut.length ? `<div class="clo-out">${__("Already moved out of {0} during the period:", [esc(P.short)])} <b class="num"${this.oi("moved_out", __("Moved out"))}>${dl(movedOut)} · ${L(amt(movedOut))}</b> (${__("not counted above")})</div>` : ""}`);
	}

	// The deal list is on the Opp Review Report page: open it for the same period, filters and person
	bindClosures() {
		this.$("#clo").on("click", "[data-tab]", (e) => this.openReport({ show: $(e.currentTarget).data("tab") }));
	}

	// A clicked number opens the report with exactly the lines behind it: they arrive as its filters.
	// o: set, title, prev (the period before), stages, first [from, to], brand / group (one value)
	openInsights(o) {
		const SHOW = { due: "all", slip_in: "slip", pull_in: "pull", moved_out: "out" }; // other sets have the same name there
		const k = o.brand != null ? "brand" : o.group != null ? "group" : "";
		this.openReport({
			prev: o.prev, show: SHOW[o.set] || o.set, first: o.first,
			stage: o.set === "open" ? o.stages : null, // the other sets already say it
			dim: k ? { k, v: o[k] } : null,
		});
	}

	oiHint() { return __("Open in Opp Review Report"); }

	// o: show (a key of the report's Show filter), stage [..], dim { k: "brand" | "group", v }, prev, first [from, to]
	openReport(o) {
		const q = this.urlQuery(o.prev ? opdP.shift(this.state.P, -1) : null);
		// say the defaults too, so the report does not keep what it showed last time
		if (!q.has("period") && !q.has("ptype")) q.set("period", "This Week");
		if (!q.has("who")) q.set("who", this.state.who);
		if (o.show && o.show !== "all") q.set("show", o.show);
		(o.stage || []).forEach((s) => q.append("stage", s));
		if (o.dim) q.set(o.dim.k, o.dim.v === __("Not set") ? "" : o.dim.v);
		if (o.first) { q.set("ffrom", o.first[0]); q.set("fto", o.first[1]); }
		if (o.stage || o.dim) q.set("open", 1); // few deals: show their items at once
		this.go(`/app/opp-review-report?${q.toString()}`);
	}

	// ----- Part 7: Stage check funnel -----
	renderFunnel() {
		const P = this.state.P, st = this.state, L = (n) => opdFmt.inrL(n), esc = frappe.utils.escape_html;
		const due = this.cur.rows.filter((r) => r.out !== "slip");
		const won = due.filter((r) => r.out === "won"), open = due.filter((r) => r.out === "open");
		const lost = due.filter((r) => r.out === "lost" || r.out === "dead");
		const amt = (rows) => opdE.sum(rows), deals = (rows) => opdE.deals(rows);
		const ORDER = [...OPD_STAGES, "Closed Won"];
		const ZONE = {
			"Initial Analysis": "early", "POC/Demos/Webinar/Session": "early", "Prospecting": "early",
			"Proposal": "mid", "Negotiation": "late", "Order Committed": "late", "Closed Won": "won",
		};
		const ZTXT = { early: [__("Unlikely"), "t-low"], mid: [__("Needs a reason"), "t-med"], late: [__("Likely"), "t-high"], won: [__("Closed"), "t-high"] };
		const FILL = { early: "var(--bad)", mid: "var(--warn)", late: "var(--accent)", won: "var(--good)" };
		const n = ORDER.length, W = (i) => 100 - i * (64 / n);
		const early = open.filter((r) => ZONE[r.it.stage] === "early"), mid = open.filter((r) => r.it.stage === "Proposal");
		const noStage = open.filter((r) => !ZONE[r.it.stage]);
		const openAmt = amt(open), ePct = openAmt ? Math.round(amt(early) / openAmt * 100) : 0;

		const bands = ORDER.map((stg, i) => {
			const rows = stg === "Closed Won" ? won : open.filter((r) => r.it.stage === stg), a = amt(rows), z = ZONE[stg], [zl, zc] = ZTXT[z];
			const slipA = amt(rows.filter((r) => r.first < P.s)), sp = a ? Math.round(slipA / a * 100) : 0;
			const wt = W(i), wb = W(i + 1), pts = `${(100 - wt) / 2},0 ${(100 + wt) / 2},0 ${(100 + wb) / 2},10 ${(100 - wb) / 2},10`;
			return `<div class="fz-row ${a ? "" : "empty"}" data-stage="${esc(stg)}" role="button" tabindex="${a ? 0 : -1}">
				<div class="fz-lbl"><b>${esc(stg === "POC/Demos/Webinar/Session" ? "POC / Demos" : stg)}</b><span class="tag ${zc}">${zl}</span></div>
				<div class="fz-band"><svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><polygon points="${pts}" fill="${a ? FILL[z] : "var(--grey-soft)"}"/></svg>
					<span class="fz-val num ${a ? "" : "mute"}">${a ? L(a) : "—"}</span></div>
				<div class="fz-meta num">${a ? `<b${this.oi(z === "won" ? "won" : "open", z === "won" ? __("Won") : __("Open"), { stages: [stg] })}>${deals(rows)} ${__("deals")} · ${rows.length} ${__("lines")}</b><span>${z === "won" ? __("closed in {0}", [esc(P.short)]) : sp ? __("{0}% slipped in", [sp]) : __("all first committed")}</span>` : "<span>—</span>"}</div>
			</div>`;
		});

		const perSp = {};
		early.forEach((r) => { (perSp[r.it.sp] = perSp[r.it.sp] || { name: r.it.sp_name, rows: [] }).rows.push(r); });
		const spList = Object.entries(perSp).sort((a, b) => amt(b[1].rows) - amt(a[1].rows));

		this.$("#fun").html(`
			<div class="ch"><div><h3>${__("Stage check")} · ${esc(P.short)}</h3><p>${__("Where the lines due in {0} really stand today. Click a stage to list its deals.", [esc(P.short)])}</p></div>
				<div class="legend"><span><i style="background:var(--bad)"></i>${__("Early stage")}</span><span><i style="background:var(--warn)"></i>${__("Proposal")}</span><span><i style="background:var(--accent)"></i>${__("Late stage")}</span><span><i style="background:var(--good)"></i>${__("Won")}</span></div></div>
			<div class="fz-body">
				<div class="fz">${bands.join("")}
					${noStage.length ? `<p class="fz-lost">${__("Open lines with no stage set:")} <b${this.oi("no_stage", __("Open, no stage set"))}>${deals(noStage)} ${__("deals")} · ${L(amt(noStage))}</b></p>` : ""}
					${lost.length ? `<p class="fz-lost">${__("Also closed lost or dead in {0}:", [esc(P.short)])} <b${this.oi("lost", __("Lost or dead"), { stages: ["Closed Lost", "Dead"] })}>${deals(lost)} ${__("deals")} · ${L(amt(lost))}</b></p>` : ""}</div>
				<div class="fn-side">
					<div class="fn-big"><small>${__("Due in {0} but still at an early stage", [esc(P.short)])}</small><b class="num ${ePct >= 30 ? "c-bad" : ePct >= 15 ? "c-warn" : ""}"${early.length ? this.oi("open", __("Open, early stage"), { stages: OPD_STAGES.slice(0, 3) }) : ""}>${L(amt(early))}</b>
						<span>${__("{0}% of the open value. These lines are very likely to slip.", [ePct])}</span></div>
					${amt(mid) ? `<div class="fn-mid"><b class="num"${this.oi("open", __("Open"), { stages: ["Proposal"] })}>${L(amt(mid))}</b> ${__("at Proposal. Ask what is left before the order.")}</div>` : ""}
					${spList.length && st.who === "all" ? `<div class="fn-sp"><small>${__("Early-stage lines by sales person")}</small>${spList.map(([u, x]) => `<button type="button" class="fn-p" data-fwho="${esc(u)}"><span>${esc(x.name)}</span><b class="num">${L(amt(x.rows))}</b><em class="num">${deals(x.rows)} ${deals(x.rows) === 1 ? __("deal") : __("deals")}</em></button>`).join("")}</div>`
				: !early.length ? `<p class="fz-ok">${__("No early-stage lines due in {0}.", [esc(P.short)])}</p>` : ""}
				</div>
			</div>`);
	}

	bindFunnel() {
		const $f = this.$("#fun");
		$f.on("click", (e) => {
			const p = $(e.target).closest("[data-fwho]");
			if (p.length) { this.state.who = p.data("fwho"); this.refresh(); return; }
			const r = $(e.target).closest("[data-stage]");
			if (!r.length || r.hasClass("empty")) return;
			this.openReport({ stage: [r.data("stage")] });
		});
		$f.on("keydown", "[data-stage]", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $(e.currentTarget).trigger("click"); } });
	}


	// ----- Part 8: Brand-wise and Item group-wise charts -----
	renderDims() {
		if (!this.state.dimSort) Object.assign(this.state, { dimSort: { brand: "amt", group: "amt" }, dimOpen: { brand: false, group: false }, dimQ: { brand: "", group: "" } });
		this.renderDimChart(this.$("#dimBrand"), "brand", __("Brand-wise"));
		this.renderDimChart(this.$("#dimGroup"), "group", __("Item group-wise"));
	}

	renderDimChart($el, key, title) {
		const P = this.state.P, st = this.state, L = (n) => opdFmt.inrL(n), esc = frappe.utils.escape_html;
		const due = this.cur.rows.filter((r) => r.out !== "slip"), outD = this.cur.rows.filter((r) => r.out === "slip");
		const amt = (rows) => opdE.sum(rows), pft = (rows) => rows.reduce((s, r) => s + (r.it.profit || 0), 0);
		const nameOf = (r) => r.it[key] || __("Not set");

		const m = new Map();
		due.forEach((r) => { const k = nameOf(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); });
		const sortBy = st.dimSort[key];
		const all = [...m.entries()].map(([k, rs]) => {
			const won = rs.filter((r) => r.out === "won"), fr = rs.filter((r) => r.out === "open" && r.first >= P.s), sl = rs.filter((r) => r.out === "open" && r.first < P.s);
			const tot = amt(won) + amt(fr) + amt(sl);
			return { k, won, fr, sl, out: outD.filter((r) => nameOf(r) === k), tot, p: pft(won) + pft(fr) + pft(sl), sp: tot ? Math.round(amt(sl) / tot * 100) : 0 };
		}).filter((x) => x.tot);
		all.sort(sortBy === "slip" ? (a, b) => b.sp - a.sp || b.tot - a.tot : (a, b) => b.tot - a.tot);

		const cap = 8, top = all.length > cap ? all.slice(0, cap - 1) : all, rest = all.length > cap ? all.slice(cap - 1) : [];
		const mx = Math.max(...all.map((x) => x.tot), 1), grand = all.reduce((s, x) => s + x.tot, 0) || 1;

		const seg = (rows, color, label) => amt(rows) ? `<i style="flex:${amt(rows)};background:${color}" title="${label} ${L(amt(rows))}"></i>` : "";
		const rowHtml = (x) => {
			const mg = x.tot ? Math.round(x.p / x.tot * 100) : 0;
			const attrs = x.other
				? `data-oth="${key}" role="button" tabindex="0" aria-expanded="${st.dimOpen[key]}"`
				: `data-dk="${key}" data-dv="${esc(x.k)}" role="button" tabindex="0"`;
			return `<div class="dm-row ${x.other ? "other" : ""}" data-name="${x.other ? "" : esc(x.k.toLowerCase())}" ${attrs}>
				<div class="dm-lbl"><b>${x.other ? `${st.dimOpen[key] ? "▾" : "▸"} ${esc(x.k)}` : esc(x.k)}</b><span class="num">${Math.round(x.tot / grand * 100)}% ${__("of total")}</span></div>
				<div class="dm-bar"><div style="width:${(x.tot / mx * 100).toFixed(2)}%">${seg(x.won, "var(--cw)", __("Won"))}${seg(x.fr, "var(--co)", __("Open, first committed"))}${seg(x.sl, "var(--cs)", __("Open, slipped in"))}</div></div>
				<div class="dm-num num"><b${x.other ? "" : this.oi("active", __("Won and open"), { [key]: x.k === __("Not set") ? "" : x.k })}>${L(x.tot)}</b><span><span class="c-good">${L(x.p)}</span> · ${mg}%</span></div>
				<div class="dm-flag num">${x.sp ? `<span class="${x.sp >= 50 ? "c-bad" : "c-warn"}">${x.sp}% ${__("slipped in")}</span>` : ""}${x.out.length ? `<span class="c-mute">${x.out.length} ${__("moved out")}</span>` : ""}</div>
			</div>`;
		};

		let othHtml = "";
		if (rest.length) {
			const cat = (f) => rest.flatMap((x) => x[f]);
			const o = { k: __("Others ({0})", [rest.length]), other: true, won: cat("won"), fr: cat("fr"), sl: cat("sl"), out: cat("out") };
			o.tot = amt(o.won) + amt(o.fr) + amt(o.sl); o.p = pft(o.won) + pft(o.fr) + pft(o.sl); o.sp = o.tot ? Math.round(amt(o.sl) / o.tot * 100) : 0;
			othHtml = rowHtml(o) + (st.dimOpen[key] ? `<div class="dm-more">
				<input type="search" class="dm-q" data-q="${key}" placeholder="${__("Search {0}", [rest.length])}" value="${esc(st.dimQ[key])}" aria-label="${__("Search")}">
				<div class="dm-scroll">${rest.map(rowHtml).join("")}<p class="dm-none c-mute" style="display:none">${__("No match.")}</p></div></div>` : "");
		}

		$el.html(`<div class="ch"><div><h3>${esc(title)} · ${esc(P.short)}</h3><p>${__("Lines due in {0}: won, still open, and how much slipped in. Click a row to list its deals.", [esc(P.short)])}</p></div>
				<div class="seg dm-sort" data-sk="${key}"><button type="button" data-sv="amt" class="${sortBy === "amt" ? "on" : ""}">${__("By amount")}</button><button type="button" data-sv="slip" class="${sortBy === "slip" ? "on" : ""}">${__("By slipped %")}</button></div></div>
			<div class="dm">${all.length ? top.map(rowHtml).join("") + othHtml : `<p class="c-mute" style="margin:0;padding:8px">${__("No lines due in {0}.", [esc(P.short)])}</p>`}</div>
			<div class="dm-legend legend"><span><i style="background:var(--cw)"></i>${__("Won")}</span><span><i style="background:var(--co)"></i>${__("Open, first committed")}</span><span><i style="background:var(--cs)"></i>${__("Open, slipped in")}</span><span>${__("Right: amount · profit · margin")}</span></div>`);
		if (st.dimOpen[key]) this.applyDimQ(key);
	}

	applyDimQ(key) {
		const q = (this.state.dimQ[key] || "").trim().toLowerCase();
		const $box = this.$(`#${key === "brand" ? "dimBrand" : "dimGroup"} .dm-scroll`);
		let n = 0;
		$box.find(".dm-row").each((i, r) => { const hit = !q || String($(r).data("name")).includes(q); $(r).toggle(hit); if (hit) n++; });
		$box.find(".dm-none").toggle(n === 0);
	}

	bindDims() {
		const $d = this.$(".dims");
		$d.on("input", "[data-q]", (e) => { const k = $(e.currentTarget).data("q"); this.state.dimQ[k] = e.currentTarget.value; this.applyDimQ(k); });
		$d.on("click", (e) => {
			const $t = $(e.target);
			if ($t.is("input")) return;
			const sb = $t.closest(".dm-sort button");
			if (sb.length) { const k = sb.parent().data("sk"); this.state.dimSort[k] = sb.data("sv"); this.state.dimOpen[k] = false; this.renderDims(); return; }
			const ot = $t.closest("[data-oth]");
			if (ot.length) { const k = ot.data("oth"); this.state.dimOpen[k] = !this.state.dimOpen[k]; this.renderDims(); if (this.state.dimOpen[k]) this.$(`[data-q="${k}"]`).trigger("focus"); return; }
			const r = $t.closest("[data-dk]");
			if (!r.length) return;
			this.openReport({ dim: { k: r.data("dk"), v: String(r.data("dv")) } });
		});
		$d.on("keydown", "[data-dk],[data-oth]", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $(e.currentTarget).trigger("click"); } });
	}

	// ----- Part 9: Performance & improvement (last 6 completed periods) -----
	// "Target achieved" is added later, once the Target Assignment page is coded.
	perfMetrics() {
		return [
			{ k: "acc", label: __("Commit accuracy"), unit: "%", good: 1, help: __("Committed lines won within the period") },
			{ k: "slip", label: __("Commits slipped"), unit: "%", good: -1, help: __("Committed lines pushed out of the period") },
			{ k: "win", label: __("Win rate"), unit: "%", good: 1, help: __("Won ÷ all lines closed in the period") },
			{ k: "days", label: __("Days pushed"), unit: "d", good: -1, help: __("Average days between the first committed date and the actual win") },
		];
	}

	metricsFor(who, q) {
		const res = opdE.evalPeriod(q, this.viewLines(who)), c = res.rows.filter((r) => r.committed);
		const closed = res.rows.filter((r) => r.closed), won = closed.filter((r) => r.out === "won");
		const pc = (a, b) => (b ? Math.round(a / b * 100) : null);
		return {
			acc: pc(c.filter((r) => r.out === "won").length, c.length),
			slip: pc(c.filter((r) => r.out === "slip").length, c.length),
			win: pc(won.length, closed.length),
			days: won.length ? Math.round(won.reduce((s, r) => s + Math.max(0, opdP.diffDays(r.first, r.closed.on)), 0) / won.length) : null,
		};
	}

	perfHistory(who, n) {
		const out = [];
		let q = this.state.P;
		for (let i = 0; i < n; i++) { q = opdP.shift(q, -1); out.unshift({ q, m: this.metricsFor(who, q) }); }
		return out;
	}

	spark(vals, color) {
		const pts = vals.map((v, i) => [i, v]).filter((p) => p[1] != null);
		if (pts.length < 2) return `<span class="c-mute" style="font-size:11px">${__("not enough data")}</span>`;
		const w = 96, h = 28, mx = Math.max(...pts.map((p) => p[1]), 1), mn = Math.min(...pts.map((p) => p[1]), 0), stp = w / (vals.length - 1);
		const y = (v) => h - 3 - (v - mn) / ((mx - mn) || 1) * (h - 6);
		const d = pts.map((p, i) => (i ? "L" : "M") + (p[0] * stp).toFixed(1) + " " + y(p[1]).toFixed(1)).join(" "), l = pts[pts.length - 1];
		return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/><circle cx="${l[0] * stp}" cy="${y(l[1])}" r="3" fill="${color}"/></svg>`;
	}

	renderPerf() {
		const st = this.state, esc = frappe.utils.escape_html, N = 6, PV = opdP.shift(st.P, -1);
		const gw = st.P.type === "custom" ? __("range") : this.cur.g, M = this.perfMetrics();
		const avg = (a) => { const v = a.filter((x) => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
		const judge = (m, h) => {
			const vals = h.map((x) => x.m[m.k]), last = vals[N - 1], base = avg(vals.slice(N - 4, N - 1));
			if (last == null || base == null) return { last, delta: null, cls: "c-mute", arrow: "", score: 0 };
			const d = last - base, good = d * m.good > 0, flat = Math.abs(d) < (m.unit === "d" ? 2 : 3);
			return { last, delta: Math.round(d), cls: flat ? "c-mute" : good ? "c-good" : "c-bad", arrow: flat ? "→" : d > 0 ? "▲" : "▼", score: flat ? 0 : good ? 1 : -1 };
		};
		const fmtV = (v, m) => (v == null ? "—" : v + (m.unit === "%" ? "%" : " " + __("d")));
		const dTxt = (x, m) => (x.delta != null ? `<span class="${x.cls}">${x.arrow} ${Math.abs(x.delta)}${m.unit === "%" ? "pt" : "d"}</span>` : "");
		const sub = __("Last {0} {1}s, up to {2} · arrows compare {2} with the average of the 3 {1}s before it", [N, gw, esc(PV.short)]);

		if (st.who === "all") {
			const rows = this.team.people.map((p) => {
				const h = this.perfHistory(p.user, N), j = M.map((m) => judge(m, h));
				return { p, h, j, sc: j.reduce((s, x) => s + x.score, 0) };
			}).filter((r) => r.h.some((x) => Object.values(x.m).some((v) => v != null)));
			const trend = (sc) => sc >= 2 ? `<span class="tag t-high">${__("Improving")}</span>` : sc <= -2 ? `<span class="tag t-low">${__("Declining")}</span>` : `<span class="tag t-mid">${__("Steady")}</span>`;
			this.$("#perf").html(`<div class="ch"><div><h3>${__("Performance & improvement")}</h3><p>${sub}</p></div></div>
				${rows.length ? `<div class="pf-wrap"><table class="pf"><thead><tr><th>${__("Sales person")}</th>${M.map((m) => `<th title="${esc(m.help)}">${m.label}</th>`).join("")}<th>${__("Accuracy trend")}</th><th>${__("Overall")}</th></tr></thead><tbody>
				${rows.map((r) => `<tr data-pwho="${esc(r.p.user)}"><td><b>${esc(r.p.full_name)}</b></td>${r.j.map((x, i) => `<td class="num"><b>${fmtV(x.last, M[i])}</b> ${dTxt(x, M[i])}</td>`).join("")}
					<td>${this.spark(r.h.map((x) => x.m.acc), "var(--accent)")}</td><td>${trend(r.sc)}</td></tr>`).join("")}
				</tbody></table></div><p class="pf-note">${__("Click a row to open that person.")}</p>` : `<div class="empty">${__("Not enough history yet. This fills in as reps keep updating dates.")}</div>`}`);
			return;
		}

		const h = this.perfHistory(st.who, N), team = this.perfHistory("all", N), j = M.map((m) => judge(m, h));
		const vsTeam = M.map((m, i) => { const t = team[N - 1].m[m.k], v = j[i].last; return v == null || t == null ? null : (v - t) * m.good; });
		const ranked = M.map((m, i) => ({ m, d: vsTeam[i] })).filter((x) => x.d != null).sort((a, b) => b.d - a.d);
		const strong = ranked[0], weak = ranked[ranked.length - 1];
		this.$("#perf").html(`<div class="ch"><div><h3>${__("Performance & improvement")} · ${esc(this.personName(st.who))}</h3><p>${sub}</p></div></div>
			<div class="pf-cards">${M.map((m, i) => {
			const x = j[i], t = team[N - 1].m[m.k];
			const col = x.cls === "c-bad" ? "var(--bad)" : x.cls === "c-good" ? "var(--good)" : "var(--accent)";
			return `<div class="pf-c" title="${esc(m.help)}"><small>${m.label}</small>
					<div class="pf-v"><b class="num">${fmtV(x.last, m)}</b>${dTxt(x, m)}</div>
					${this.spark(h.map((z) => z.m[m.k]), col)}
					<span class="pf-t num">${__("Team")}: ${fmtV(t, m)}</span></div>`;
		}).join("")}</div>
			${ranked.length > 1 ? `<div class="pf-focus"><div><small>${__("Strongest vs team")}</small><b>${strong.m.label}</b></div><div><small>${__("Focus area")}</small><b>${weak.m.label}</b><span>${esc(weak.m.help)}</span></div></div>` : ""}`);
	}

	bindPerf() {
		this.$("#perf").on("click", "tr[data-pwho]", (e) => { this.state.who = $(e.currentTarget).data("pwho"); this.refresh(); });
	}



	// ----- Part 10: Slip map (one row per deal, expandable to its lines) -----
	mapColumns(P) {
		const PV = opdP.shift(P, -1);
		let g, from, to;
		if (P.type === "week") { g = "week"; from = opdP.addDays(P.s, -28); to = opdP.addDays(P.e, 7); }
		else if (P.type === "month") { g = "week"; from = PV.s; to = P.e; }
		else if (P.type === "quarter") { g = "month"; from = PV.s; to = P.e; }
		else if (P.type === "year") { g = "month"; from = P.s; to = P.e; }
		else { g = opdE.granOf(P); from = P.s; to = P.e; }
		const cols = [];
		let c = opdP.periodFor(g, from);
		while (c.s <= to && cols.length < 60) { cols.push(c); c = opdP.periodFor(g, opdP.addDays(c.e, 1)); }
		return { g, cols };
	}

	renderSlipMap() {
		const st = this.state, P = st.P, L = (n) => opdFmt.inrL(n), esc = frappe.utils.escape_html;
		if (!st.mapOpen) st.mapOpen = new Set();
		const gw = this.cur.g, endRef = this.cur.endRef;
		const pc = this.prev.rows.filter((r) => r.committed);
		const cand = new Map();
		[...this.cur.rows, ...pc].forEach((r) => { if (!cand.has(r.it.key)) cand.set(r.it.key, r); });
		const allRows = [...cand.values()];

		const groupRows = (rows) => {
			const m = new Map();
			rows.forEach((r) => {
				if (!m.has(r.it.opp)) m.set(r.it.opp, { opp: r.it.opp, cust: r.it.cust, sp: r.it.sp_name, rows: [] });
				m.get(r.it.opp).rows.push(r);
			});
			return [...m.values()].map((g) => ({
				...g,
				amt: g.rows.reduce((s, r) => s + (r.it.amt || 0), 0),
				profit: g.rows.some((r) => r.it.profit != null) ? g.rows.reduce((s, r) => s + (r.it.profit || 0), 0) : null,
				slips: Math.max(0, ...g.rows.map((r) => r.slips)),
			}));
		};
		const groups = groupRows(allRows).sort((a, b) => b.slips - a.slips || b.amt - a.amt);
		const capM = 12, mg = groups.slice(0, capM);
		const { g, cols } = this.mapColumns(P), n = cols.length;

		this.$("#mapSub").text(__("One row per deal, by {0}. The number on a dot is how many lines sit there now. Click ▸ to see the lines.", [g]));
		this.$("#mapNote").text(groups.length > capM ? __("Showing the {0} deals with the most slips out of {1}.", [capM, groups.length]) : "");
		if (!n) { this.$("#map").html(""); return; }

		const cw = g === "week" ? 60 : 54;
		const $map = this.$("#map");
		$map.css({ gridTemplateColumns: `230px repeat(${n},minmax(${cw}px,1fr)) 86px 84px`, minWidth: (230 + 86 + 84 + n * cw) + "px" });
		const inP = (c) => c.e >= P.s && c.s <= P.e;
		const idx = (d) => { if (d < cols[0].s) return 0; for (let i = 0; i < n; i++) if (d <= cols[i].e) return i; return n - 1; };
		const x = (i) => ((i + 0.5) / n * 100);
		const trailOf = (r) => {
			const pts = r.it.log.filter((l) => l[4] <= endRef);
			return { dates: pts.filter((l) => l[0] === "Created" || l[0] === "Date Change").map((l) => l[2]), closed: pts.find((l) => !["Created", "Date Change"].includes(l[0])) };
		};
		const track = (sub) => `<div class="track ${sub ? "sub" : ""}" style="grid-column:2 / span ${n};grid-template-columns:repeat(${n},1fr)">${cols.map((c) => `<div class="col ${inP(c) ? "now" : ""}"></div>`).join("")}`;
		const line = (a, b) => `<line x1="${x(a)}%" y1="50%" x2="${x(b)}%" y2="50%" stroke="var(--warn)" stroke-width="2" stroke-dasharray="4 3"/>`;

		const itemSvg = (r) => {
			const { dates, closed } = trailOf(r);
			let svg = `<svg aria-hidden="true">`;
			for (let i = 1; i < dates.length; i++) { const a = idx(dates[i - 1]), b = idx(dates[i]); if (a !== b) svg += line(a, b); }
			const placed = [];
			dates.forEach((d, i) => { const c = idx(d), p = placed.find((z) => z.c === c); if (p) p.k = i; else placed.push({ c, k: i, first: i === 0 }); });
			placed.forEach((p, j) => {
				const last = j === placed.length - 1;
				let fill = p.first ? "var(--accent)" : "var(--warn)";
				if (last && closed) fill = closed[0] === "Closed Won" ? "var(--good)" : "var(--bad)";
				svg += `<circle cx="${x(p.c)}%" cy="50%" r="${last ? 6 : 4}" fill="${fill}" stroke="var(--surface)" stroke-width="2"><title>${opdP.fmt(dates[p.k])}</title></circle>`;
			});
			return svg + `</svg>`;
		};
		const groupSvg = (gr) => {
			const segs = new Set(), trail = new Set(), firstCols = new Set(), finals = new Map();
			gr.rows.forEach((r) => {
				const { dates, closed } = trailOf(r), cs = dates.map(idx);
				if (!cs.length) return;
				firstCols.add(cs[0]); cs.forEach((c) => trail.add(c));
				for (let i = 1; i < cs.length; i++) if (cs[i - 1] !== cs[i]) segs.add(cs[i - 1] + "-" + cs[i]);
				const fc = closed ? idx(closed[4]) : cs[cs.length - 1];
				const kind = closed ? (closed[0] === "Closed Won" ? "won" : "lost") : (cs.length > 1 ? "pushed" : "first");
				if (!finals.has(fc)) finals.set(fc, { won: 0, lost: 0, pushed: 0, first: 0, n: 0 });
				const f = finals.get(fc); f[kind]++; f.n++;
			});
			let svg = `<svg aria-hidden="true">`;
			segs.forEach((s) => { const [a, b] = s.split("-").map(Number); svg += line(a, b); });
			trail.forEach((c) => { if (!finals.has(c)) svg += `<circle cx="${x(c)}%" cy="50%" r="4" fill="${firstCols.has(c) ? "var(--accent)" : "var(--warn)"}" stroke="var(--surface)" stroke-width="2"/>`; });
			const multi = gr.rows.length > 1;
			finals.forEach((f, c) => {
				const fill = f.won === f.n ? "var(--good)" : f.lost === f.n ? "var(--bad)" : f.won + f.lost === f.n ? (f.won >= f.lost ? "var(--good)" : "var(--bad)") : (f.pushed ? "var(--warn)" : "var(--accent)");
				const tip = [f.won && f.won + " " + __("won"), f.lost && f.lost + " " + __("lost / dead"), f.pushed && f.pushed + " " + __("open (pushed)"), f.first && f.first + " " + __("open (first commit)")].filter(Boolean).join(", ");
				svg += `<g><title>${esc(cols[c].short)}: ${esc(tip)}</title><circle cx="${x(c)}%" cy="50%" r="${multi ? 10 : 6}" fill="${fill}" stroke="var(--surface)" stroke-width="2"/>${multi ? `<text x="${x(c)}%" y="50%" dy="4" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">${f.n}</text>` : ""}</g>`;
			});
			return svg + `</svg>`;
		};
		const slipTxt = (s) => s ? `<div style="font-size:11px" class="${s >= 2 ? "c-bad" : "c-warn"}">${s} ${gw} ${s > 1 ? __("slips") : __("slip")}</div>` : "";
		const colHead = (c) => g === "week" ? `${esc(c.short)}<small>${opdP.fmt(c.s)}</small>` : `${OPD_MON[opdP.toD(c.s).getMonth()]}<small>${opdP.toD(c.s).getFullYear()}</small>`;

		let h = `<div class="hd" style="text-align:left;padding-left:14px">${__("Deal")}</div>`;
		cols.forEach((c) => { h += `<div class="hd ${inP(c) ? "now" : ""}">${colHead(c)}</div>`; });
		h += `<div class="hd" style="text-align:right;padding-right:12px">${__("Amount")}</div><div class="hd" style="text-align:right;padding-right:14px">${__("Profit")}</div>`;

		mg.forEach((gr) => {
			const multi = gr.rows.length > 1, isOpen = st.mapOpen.has(gr.opp);
			h += `<div class="lab grp">${multi ? `<button type="button" class="tog" data-mopp="${esc(gr.opp)}" aria-expanded="${isOpen}">${isOpen ? "▾" : "▸"}</button>` : `<span class="tog-sp"></span>`}<div style="min-width:0"><b>${esc(gr.cust)}</b><span>${this.oppLink(gr.opp)} · ${multi ? gr.rows.length + " " + __("lines") : esc(gr.rows[0].it.item)} · ${esc(gr.sp)}</span></div></div>`;
			h += track(false) + groupSvg(gr) + `</div>`;
			h += `<div class="amt num"><b>${L(gr.amt)}</b>${slipTxt(gr.slips)}</div><div class="pft num">${gr.profit == null ? "—" : L(gr.profit)}${gr.profit != null && gr.amt ? `<small>${Math.round(gr.profit / gr.amt * 100)}% ${__("margin")}</small>` : ""}</div>`;
			if (multi && isOpen) {
				[...gr.rows].sort((a, b) => a.it.row - b.it.row).forEach((r) => {
					const stat = r.closed ? `${r.closed.ev} ${opdP.fmt(r.closed.on)}` : `${__("expected")} ${opdP.fmt(r.exp)}`;
					h += `<div class="lab sub"><b>${r.it.row}. ${esc(r.it.item)}</b><span>${esc(stat)}</span></div>`;
					h += track(true) + itemSvg(r) + `</div>`;
					h += `<div class="amt num sub">${L(r.it.amt)}${slipTxt(r.slips)}</div><div class="pft num sub">${r.it.profit == null ? "—" : L(r.it.profit)}</div>`;
				});
			}
		});

		if (!mg.length) {
			h += `<div class="empty" style="grid-column:1/-1">${__("No deals in this view.")}</div>`;
		} else {
			const tA = Array(n).fill(0), tP = Array(n).fill(0);
			let gA = 0, gP = 0;
			allRows.forEach((r) => {
				const d = r.closed ? r.closed.on : r.exp;
				if (!d || d < cols[0].s || d > cols[n - 1].e) return;
				const i = idx(d);
				tA[i] += r.it.amt || 0; tP[i] += r.it.profit || 0; gA += r.it.amt || 0; gP += r.it.profit || 0;
			});
			h += `<div class="tot lbl">${__("Total by {0}", [g])}<small>${__("Amount")} · <span style="color:var(--good)">${__("profit")}</span>, ${__("all {0} deals", [groups.length])}</small></div>`;
			cols.forEach((c, i) => { h += `<div class="tot num ${inP(c) ? "now" : ""}">${tA[i] ? `<b>${L(tA[i])}</b><span>${L(tP[i])}</span>` : `<span class="c-mute" style="font-weight:400">—</span>`}</div>`; });
			h += `<div class="tot r num"><b>${L(gA)}</b></div><div class="tot r num"><span>${L(gP)}</span><small class="c-mute" style="display:block">${gA ? Math.round(gP / gA * 100) : 0}% ${__("margin")}</small></div>`;
		}
		$map.html(h);
	}

	bindSlipMap() {
		this.$("#map").on("click", "[data-mopp]", (e) => {
			const o = $(e.currentTarget).data("mopp");
			this.state.mapOpen.has(o) ? this.state.mapOpen.delete(o) : this.state.mapOpen.add(o);
			this.renderSlipMap();
		});
	}


	// ----- Part 11: Previous period's verdict + Why dates moved -----
	renderLastVerdict() {
		const st = this.state, P = st.P, PV = opdP.shift(P, -1), L = (n) => opdFmt.inrL(n), esc = frappe.utils.escape_html;
		const pc = this.prev.rows.filter((r) => r.committed);
		this.$("#lwTitle").text(__("{0}: verdict on the commits", [PV.short]));
		this.$("#lwSub").text(__("{0} · one chip per deal, line counts in brackets", [PV.label]));

		const by = (outs) => pc.filter((r) => outs.includes(r.out));
		this.$("#lwSum").html(pc.length ? `
			<span${this.oi("commits_won", __("Commits won"), { prev: 1, stages: ["Closed Won"] })}><b class="c-good num">${by(["won"]).length}</b> ${__("lines won")} · ${L(opdE.sum(by(["won"])))}</span>
			<span${this.oi("slipped", __("Slipped out"), { prev: 1 })}><b class="c-warn num">${by(["slip"]).length}</b> ${__("slipped")} · ${L(opdE.sum(by(["slip"])))}</span>
			<span${this.oi("commits_lost", __("Commits lost or dead"), { prev: 1, stages: ["Closed Lost", "Dead"] })}><b class="c-bad num">${by(["lost", "dead"]).length}</b> ${__("lost or dead")} · ${L(opdE.sum(by(["lost", "dead"])))}</span>` : "");

		const m = new Map();
		pc.forEach((r) => { if (!m.has(r.it.opp)) m.set(r.it.opp, { cust: r.it.cust, rows: [] }); m.get(r.it.opp).rows.push(r); });
		const groups = [...m.values()].map((g) => ({ ...g, amt: opdE.sum(g.rows) }));
		const worst = (g) => g.rows.some((r) => r.out === "slip") ? "slip" : g.rows.some((r) => r.out === "lost" || r.out === "dead") ? "lost" : g.rows.some((r) => r.out === "open") ? "open" : "won";
		const col = { won: "var(--good)", slip: "var(--warn)", lost: "var(--bad)", open: "var(--muted)" };
		const order = { slip: 0, lost: 1, open: 2, won: 3 };
		const lab = { won: __("won"), slip: __("slipped"), lost: __("lost"), dead: __("lost"), open: __("open") };
		const summary = (g) => {
			if (g.rows.length === 1) {
				const r = g.rows[0];
				return r.out === "slip" ? __("Moved to {0}", [opdP.fmt(r.exp)]) : r.out === "won" ? __("Won") : r.out === "open" ? __("Still open") : r.closed.ev;
			}
			const c = {};
			g.rows.forEach((r) => { const k = r.out === "dead" ? "lost" : r.out; c[k] = (c[k] || 0) + 1; });
			return Object.entries(c).map(([k, v]) => `${v} ${lab[k]}`).join(" · ");
		};
		const sorted = groups.sort((a, b) => order[worst(a)] - order[worst(b)] || b.amt - a.amt);
		const cap = 12, shown = st.lwAll ? sorted : sorted.slice(0, cap);
		this.$("#lw").html(pc.length
			? shown.map((g) => `<div class="chip"><i style="background:${col[worst(g)]}"></i><b>${esc(g.cust)}</b><span>${g.rows.length > 1 ? `(${g.rows.length}) ` : ""}${esc(summary(g))} · ${L(g.amt)}</span></div>`).join("")
			+ (sorted.length > cap ? `<button type="button" class="more" id="lwMore">${st.lwAll ? __("Show fewer") : __("Show all {0} deals", [sorted.length])}</button>` : "")
			: `<div class="c-mute">${__("Nothing was committed for {0}.", [esc(PV.short)])}</div>`);
	}

	renderReasons() {
		const P = this.state.P, PV = opdP.shift(P, -1), to = this.cur.endRef, esc = frappe.utils.escape_html;
		// a push of many lines in one save counts once per deal
		const seen = new Set(), rc = {};
		this.viewLines().forEach((ln) => ln.log.forEach((l) => {
			if (l[0] !== "Date Change" || l[4] < PV.s || l[4] > to) return;
			const cat = l[3] || __("Not recorded");
			const k = `${ln.opp}|${l[4]}|${cat}`;
			if (seen.has(k)) return;
			seen.add(k);
			rc[cat] = (rc[cat] || 0) + 1;
		}));
		const ent = Object.entries(rc).sort((a, b) => b[1] - a[1]).slice(0, 8), mx = ent.length ? ent[0][1] : 1;
		this.$("#rsSub").text(__("Date changes per deal, logged {0} – {1}", [opdP.fmt(PV.s), opdP.fmt(to)]));
		this.$("#reasons").html(ent.length
			? ent.map(([k, v]) => `<div class="rs"><div><span>${esc(k)}</span><b class="num">${v}</b></div><div class="bar"><span style="width:${v / mx * 100}%"></span></div></div>`).join("")
			: `<p class="c-mute" style="margin:0">${__("No date changes logged in this window.")}</p>`);
	}

	bindLastVerdict() {
		this.$("#lw").on("click", "#lwMore", () => { this.state.lwAll = !this.state.lwAll; this.renderLastVerdict(); });
	}


}
