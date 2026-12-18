// =====================================================================
// Opportunity Dashboard: weekly / monthly / quarterly / yearly review board
// Part 1: page shell, period selector, team strip (styles: review_dashboard.css)
// =====================================================================

const OPD_API = "renewal_module.custom_module.page.review_dashboard.review_dashboard.";
const OPD_STAGES = ["Initial Analysis", "POC/Demos/Webinar/Session", "Prospecting", "Proposal", "Negotiation", "Order Committed"];
const OPD_REASON_CATEGORIES = ["Customer budget pending", "Approval pending at customer", "Technical evaluation", "Decision maker unavailable", "Legal / agreement review", "Competitor comparison", "Site survey pending", "PO process delay", "Other"];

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
// Period engine (financial year 1 Apr – 31 Mar)
// Weeks run Monday–Sunday; W1 is 1 Apr up to the first Sunday.
// ---------------------------------------------------------------------
const OPD_MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const OPD_MONL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const opdP = {
	toD: (s) => { const [y, m, d] = String(s).slice(0, 10).split("-").map(Number); return new Date(y, m - 1, d); },
	toS: (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`,
	addDays(s, n) { const d = this.toD(s); d.setDate(d.getDate() + n); return this.toS(d); },
	diffDays(a, b) { return Math.round((this.toD(b) - this.toD(a)) / 864e5); },
	fmt(s) { const d = this.toD(s); return `${d.getDate()} ${OPD_MON[d.getMonth()]}`; },
	fmtY(s) { return `${this.fmt(s)} ${this.toD(s).getFullYear()}`; },
	fyOf(s) { const d = this.toD(s); return d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; },
	fyTag: (y) => `FY ${String(y).slice(2)}-${String(y + 1).slice(2)}`,
	fyW1(y) { const fs = `${y}-04-01`, dow = (this.toD(fs).getDay() + 6) % 7; return { s: fs, e: this.addDays(fs, 6 - dow) }; },

	periodFor(type, s) {
		if (type === "week") {
			const y = this.fyOf(s), w1 = this.fyW1(y);
			let n, ps, pe;
			if (s <= w1.e) { n = 1; ps = w1.s; pe = w1.e; }
			else { n = 2 + Math.floor(this.diffDays(this.addDays(w1.e, 1), s) / 7); ps = this.addDays(w1.e, 1 + (n - 2) * 7); pe = this.addDays(ps, 6); }
			const fe = `${y + 1}-03-31`; if (pe > fe) pe = fe;
			return { type, s: ps, e: pe, short: `W${n}`, label: `${this.fyTag(y)} · W${n} · ${this.fmt(ps)} – ${this.fmt(pe)}` };
		}
		if (type === "month") {
			const d = this.toD(s), y = d.getFullYear(), m = d.getMonth();
			return { type, s: this.toS(new Date(y, m, 1)), e: this.toS(new Date(y, m + 1, 0)), short: OPD_MONL[m], label: `${OPD_MONL[m]} ${y}` };
		}
		if (type === "quarter") {
			const y = this.fyOf(s), m = this.toD(s).getMonth(), q = Math.floor(((m + 9) % 12) / 3) + 1;
			const cm = (3 + (q - 1) * 3) % 12, cy = cm < 3 ? y + 1 : y;
			return { type, s: this.toS(new Date(cy, cm, 1)), e: this.toS(new Date(cy, cm + 3, 0)), short: `Q${q} ${this.fyTag(y)}`, label: `Q${q} ${this.fyTag(y)} · ${OPD_MON[cm]}–${OPD_MON[(cm + 2) % 12]} ${cy}` };
		}
		const y = this.fyOf(s);
		return { type: "year", s: `${y}-04-01`, e: `${y + 1}-03-31`, short: this.fyTag(y), label: `${this.fyTag(y)} · Apr ${y} – Mar ${y + 1}` };
	},
	custom(s, e, short) { return { type: "custom", s, e, short: short || __("Selected range"), label: `${this.fmtY(s)} – ${this.fmtY(e)}` }; },
	shift(p, k) {
		if (p.type === "custom") {
			const len = this.diffDays(p.s, p.e) + 1, ns = this.addDays(p.s, k * len);
			return this.custom(ns, this.addDays(ns, len - 1), k < 0 ? __("Previous {0} days", [len]) : __("Next {0} days", [len]));
		}
		let q = p;
		for (let i = 0; i < Math.abs(k); i++) q = this.periodFor(p.type, k < 0 ? this.addDays(q.s, -1) : this.addDays(q.e, 1));
		return q;
	},
};


// ---------------------------------------------------------------------
// Review engine (Part 2). Works on lines from get_review_lines.
// line.log = [[event, old_date, new_date, reason_category, logged_on], ...]
// ---------------------------------------------------------------------
const opdE = {
	today: () => frappe.datetime.get_today(),
	granOf: (P) => P.type === "custom" ? (opdP.diffDays(P.s, P.e) <= 55 ? "week" : "month") : P.type,

	// where the line stood on date d (strict = before d)
	stateAt(ln, d, strict) {
		let st = null;
		for (const l of ln.log) {
			if (strict ? l[4] >= d : l[4] > d) break;
			if (!st) st = { exp: null, closed: null };
			if (l[0] === "Created" || l[0] === "Date Change") st.exp = l[2];
			else st.closed = { ev: l[0], on: l[4] };
		}
		return st;
	},

	// number of pushes that crossed into a later week / month / quarter / year
	slipsOf(ln, upto, g) {
		return ln.log.filter((l) => l[0] === "Date Change" && l[4] <= upto && opdP.periodFor(g, l[2]).s > opdP.periodFor(g, l[1]).s).length;
	},

	evalPeriod(P, lines) {
		const today = this.today(), endRef = P.e < today ? P.e : today, g = this.granOf(P), rows = [];
		if (P.s > today) return { P, rows, endRef, g };
		for (const ln of lines) {
			const st0 = this.stateAt(ln, P.s, true);
			const committed = !!(st0 && !st0.closed && st0.exp >= P.s && st0.exp <= P.e);
			const st1 = this.stateAt(ln, endRef, false);
			if (!st1) continue;
			if (st1.closed && st1.closed.on < P.s) continue;
			const inNow = st1.closed ? st1.closed.on <= P.e : (st1.exp >= P.s && st1.exp <= P.e);
			if (!committed && !inNow) continue;
			let out;
			if (st1.closed) out = st1.closed.ev === "Closed Won" ? "won" : st1.closed.ev === "Closed Lost" ? "lost" : "dead";
			else out = st1.exp > P.e ? "slip" : "open";
			rows.push({
				it: ln, committed, added: !committed, out, exp: st1.exp, closed: st1.closed,
				slips: this.slipsOf(ln, endRef, g), first: ln.log[0][2], commitDate: committed ? st0.exp : null,
			});
		}
		return { P, rows, endRef, g };
	},

	accuracyOf(res) {
		const c = res.rows.filter((r) => r.committed);
		return c.length ? Math.round(c.filter((r) => r.out === "won").length / c.length * 100) : null;
	},
	sum: (rows) => rows.reduce((s, r) => s + (r.it.amt || 0), 0),
	deals: (rows) => new Set(rows.map((r) => r.it.opp)).size,
};

const opdFmt = {
	inr: (n) => "₹" + Math.round(n || 0).toLocaleString("en-IN"),
	inrL(n) {
		n = n || 0;
		if (Math.abs(n) >= 1e7) return "₹" + (n / 1e7).toFixed(2) + " Cr";
		if (Math.abs(n) >= 1e5) return "₹" + (n / 1e5).toFixed(1) + " L";
		return this.inr(n);
	},
};



// ---------------------------------------------------------------------
// Page (uses the class names from review_dashboard.css)
// ---------------------------------------------------------------------
class reviewDashboardPage {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.page = frappe.ui.make_app_page({ parent: wrapper, title: "", single_column: true });
		this.today = frappe.datetime.get_today();
		this.state = { P: opdP.periodFor("week", this.today), who: "all", f: { group: [], brand: [], terr: [] } };
		this.team = { is_manager: false, people: [] };
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) { setTimeout(waitForContent, 50); return; }
			if (!$content.find(".pg #people").length) {
				$content.empty().append(frappe.render_template("review_dashboard", {}));
				this.bind($content.find(".pg"));
			}
			this.$content = $content;
			this.readUrl(); // a refreshed or shared link brings its period and filters back
			this.setActiveSidebar();
			this.load();
		};
		waitForContent();
	}

	$(sel) { return this.$root.find(sel); }

	bind($root) {
		this.$root = $root;
		this.bindFilters();
		this.makeDates();
		this.$("#pPrev").on("click", () => this.move(-1));
		this.$("#pNext").on("click", () => this.move(1));
		this.bindTeam();
		this.bindClosures();
		this.bindFunnel();
		this.bindDims();
		this.bindPerf();
		this.bindSlipMap();
		this.bindLastVerdict();
	}

	setActiveSidebar() {
		const route = frappe.get_route();
		const baseRoute = route[0]; // "review-dashboard"
		// Reset states
		$(".side-nav-link").removeClass("active-menu");
		$(".side-nav-item").removeClass("active-menu-item");
		$(".menu-parent").removeClass("active");

		// Use data-page for reliable matching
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


	move(k) {
		this.state.P = opdP.shift(this.state.P, k);
		this.refresh();
	}

	async load() {
		try {
			const r = await frappe.call({ method: OPD_API + "get_team" });
			this.team = r.message || { is_manager: false, people: [] };
			if (!this.team.is_manager && this.team.people.length) this.state.who = this.team.people[0].user;
		} catch (e) {
			this.team = { is_manager: false, people: [] };
		}
		this.refresh();
	}

	// ----- Part 2: data + tiles -----
	refresh() {
		this.renderHeader();
		this.renderTeam();
		this.loadData();
	}

	async loadData() {
		const P = this.state.P, from = opdP.shift(P, -6).s;
		const scope = this.team.is_manager ? "all" : this.state.who;
		const key = `${from}|${P.e}|${scope}`;
		this.$("#tiles").html(`<div class="empty">${__("Loading…")}</div>`);
		try {
			if (this._dataKey !== key) {
				const r = await frappe.call({
					method: OPD_API + "get_review_lines",
					args: { from_date: from, to_date: P.e, who: scope },
				});
				this.lines = (r.message && r.message.lines) || [];
				this._dataKey = key;
			}
		} catch (e) {
			this.lines = [];
			this._dataKey = null;
		}
		await this.loadReviews();
		this.renderSections();
	}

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
		const pc = this.prev.rows.filter((r) => r.committed), pSlip = pc.filter((r) => r.out === "slip");
		const acc = opdE.accuracyOf(this.prev);
		const isNow = P.s <= opdE.today() && opdE.today() <= P.e;
		this.$("#tiles").html(`
			<div class="tile t-blue"><b class="num">${L(opdE.sum(trusted))}</b><span>${__("Committed")} · ${P.short}</span><small>${opdE.deals(trusted)} ${__("deals")} · ${trusted.length} ${__("lines")} · ${added.length} ${__("added later")}</small></div>
			<div class="tile t-green"><b class="num">${L(opdE.sum(won))}</b><span>${__("Won")} · ${P.short}</span><small>${opdE.deals(won)} ${__("deals")} · ${won.length} ${__("lines")}${isNow ? " " + __("so far") : ""}</small></div>
			<div class="tile t-orange"><b class="num">${L(opdE.sum(pSlip))}</b><span>${__("Slipped out of")} ${PV.short}</span><small>${opdE.deals(pSlip)} ${__("deals")} · ${pSlip.length} ${__("of")} ${pc.length} ${__("lines")}</small></div>
			<div class="tile t-violet"><b class="num">${L(opdE.sum(lowT))}</b><span>${__("Low trust, excluded")}</span><small>${opdE.deals(lowT)} ${__("deals pushed 2+")} ${gw}s</small></div>
			<div class="tile t-ring">${this.ring(acc)}<div><strong>${__("Commit accuracy")}</strong><small>${PV.short} · ${__("lines won within the committed")} ${gw}</small></div></div>`);
	}

	// ----- Part 3: Closures due card (summary) -----
	renderClosures() {
		const P = this.state.P, gw = this.cur.g, L = (n) => opdFmt.inrL(n), esc = frappe.utils.escape_html;
		const due = this.cur.rows.filter((r) => r.out !== "slip");
		const movedOut = this.cur.rows.filter((r) => r.out === "slip");
		const src = (r) => r.first < P.s ? "slip" : r.first > P.e ? "pull" : "fresh";
		const G = { fresh: [], slip: [], pull: [] };
		due.forEach((r) => G[src(r)].push(r));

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
			fresh: { lbl: __("First committed for {0}", [P.short]), sub: __("New promises for this period"), col: "var(--accent)" },
			slip: { lbl: __("Slipped in from earlier"), sub: __("Promised for an earlier period, pushed into this one"), col: "var(--warn)" },
			pull: { lbl: __("Pulled in from later"), sub: __("Planned for a later period, brought forward"), col: "var(--violet)" },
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
				<p>${__("Every line expected to close in {0}, and where it came from", [esc(P.label)])}</p></div></div>
			<div class="clo-body">
				<div class="clo-total" data-tab="all">
					<small>${__("Total due")}</small>
					<b class="num">${L(tot)}</b>
					<span class="num">${dl(due)} · ${__("profit")} ${L(pft(due))}</span>
					<div class="clo-status">${status(due)}</div>
					${slipPct ? `<p class="clo-call ${slipPct >= 50 ? "c-bad" : slipPct >= 25 ? "c-warn" : "c-mute"}"><b class="num">${slipPct}%</b> ${__("of this {0}'s value was carried over from earlier {0}s", [gw])}</p>` : ""}
				</div>
				<div class="clo-split">
					<div class="clo-bar">${keys.map((k) => amt(G[k]) ? `<i style="width:${(amt(G[k]) / (tot || 1) * 100).toFixed(2)}%;background:${META[k].col}" title="${esc(META[k].lbl)}: ${L(amt(G[k]))}"></i>` : "").join("")}</div>
					${keys.map((k) => `<div class="clo-row" data-tab="${k}">
						<span class="sw" style="background:${META[k].col}"></span>
						<div class="clo-lbl"><b>${esc(META[k].lbl)}</b><span>${esc(META[k].sub)}</span></div>
						<div class="clo-amt num"><b>${L(amt(G[k]))}</b><span>${dl(G[k])}</span></div>
						<div class="clo-st">${G[k].length ? status(G[k]) : '<span class="c-mute">—</span>'}</div>
					</div>`).join("")}
				</div>
			</div>
			${from.length ? `<div class="clo-from"><small>${__("Slipped in · originally promised for")}</small>
				<div class="clo-chips">${from.map((f) => `<span class="fchip"><b>${esc(qLabel(f.q))}</b><span class="num">${dl(f.rows)} · ${L(amt(f.rows))}</span></span>`).join("")}</div></div>` : ""}
			${movedOut.length ? `<div class="clo-out">${__("Already moved out of {0} during the period:", [esc(P.short)])} <b class="num">${dl(movedOut)} · ${L(amt(movedOut))}</b> (${__("not counted above")})</div>` : ""}`);
		this.renderClosureList(due, movedOut, G);
	}


	// ----- Part 4 + 14: Closures due deal list (tabs, expandable lines, per-line answers, move dates) -----
	bindClosures() {
		Object.assign(this.state, {
			cloTab: "all", cloAll: false, cloOpen: new Set(), cloExpandAll: false,
			cloStage: "", cloDim: null, sel: new Set(), verdict: {}, itemV: {}, note: {},
			itemNote: {}, mv: {},
		});
		const $c = this.$("#clo");
		const deny = () => frappe.show_alert({ message: __("Only sales managers can record answers."), indicator: "orange" });

		// deal note: next action and owner
		$c.on("input", "[data-nopp]", (e) => {
			const opp = $(e.currentTarget).data("nopp"), val = e.currentTarget.value;
			this.state.note[this.vKey(opp)] = val;
			if (!this.canReview()) return;
			clearTimeout(this._noteTimer);
			this._noteTimer = setTimeout(() => this.saveReview(opp, "", undefined, val), 800);
		});
		// "Not sure" line: what is blocking it (required)
		$c.on("input", "[data-inote]", (e) => {
			const lk = String($(e.currentTarget).data("inote")), val = e.currentTarget.value, [opp, row] = lk.split("|");
			this.state.itemNote[this.vKey(lk)] = val;
			$(e.currentTarget).toggleClass("need", !val.trim());
			if (!this.canReview()) return;
			clearTimeout(this._inoteTimer);
			this._inoteTimer = setTimeout(() => { this.saveReview(opp, row, undefined, val); this.renderTeam(); this.renderClosures(); }, 800);
		});
		// move-date panel fields
		$c.on("change", "[data-mvrow]", (e) => {
			const m = this.mvOf($(e.currentTarget).data("mvopp"));
			m.dates[$(e.currentTarget).data("mvrow")] = e.currentTarget.value;
			m.err = "";
			this.renderClosures();
		});
		$c.on("change", "[data-mvcat]", (e) => {
			const m = this.mvOf($(e.currentTarget).data("mvcat"));
			m.cat = e.currentTarget.value;
			m.err = "";
			this.renderClosures();
		});
		$c.on("input", "[data-mvdet]", (e) => { this.mvOf($(e.currentTarget).data("mvdet")).det = e.currentTarget.value; });

		$c.on("click", (e) => {
			const $t = $(e.target), st = this.state;
			// one line: Yes / Not sure / No
			const lb = $t.closest(".lb3 button");
			if (lb.length) {
				if (!this.canReview()) { deny(); return; }
				const lk = String(lb.parent().data("ilk")), k = this.vKey(lk), [opp, row] = lk.split("|");
				const v = st.itemV[k] === lb.data("iv") ? "" : lb.data("iv");
				if (v) st.itemV[k] = v; else delete st.itemV[k];
				this.renderClosures();
				this.renderTeam();
				this.saveReview(opp, row, v, undefined);
				return;
			}
			// whole deal: All lines Yes / Not sure / No
			const sa = $t.closest(".setall button");
			if (sa.length) {
				if (!this.canReview()) { deny(); return; }
				const opp = sa.parent().data("aopp"), v = sa.data("all");
				this.cur.rows.filter((r) => r.it.opp === opp && r.out === "open").forEach((r) => {
					st.itemV[this.vKey(this.lineKey(r))] = v;
					this.saveReview(opp, r.it.key, v, undefined);
				});
				if (!st.cloExpandAll) st.cloOpen.add(opp);
				this.renderClosures();
				this.renderTeam();
				return;
			}
			const ms = $t.closest("[data-mvsave]");
			if (ms.length) { this.moveDates(ms.data("mvsave")); return; }
			const mc = $t.closest("[data-mvcancel]");
			if (mc.length) {
				const opp = mc.data("mvcancel");
				this.cur.rows.filter((r) => r.it.opp === opp && r.out === "open" && st.itemV[this.vKey(this.lineKey(r))] === "drop").forEach((r) => {
					delete st.itemV[this.vKey(this.lineKey(r))];
					this.saveReview(opp, r.it.key, "", undefined);
				});
				delete st.mv[this.vKey(opp)];
				this.renderClosures();
				this.renderTeam();
				return;
			}
			if ($t.is("textarea, input, select")) return;
			if ($t.closest("#cloMore").length) { st.cloAll = !st.cloAll; this.renderClosures(); return; }
			if ($t.closest("#cloStageX").length) { st.cloStage = ""; this.renderClosures(); return; }
			if ($t.closest("#cloDimX").length) { st.cloDim = null; this.renderClosures(); return; }
			if ($t.closest("#cloExp").length) { st.cloExpandAll = !st.cloExpandAll; st.cloOpen.clear(); this.renderClosures(); return; }
			const tg = $t.closest("[data-copp]");
			if (tg.length) {
				const o = tg.data("copp");
				if (st.cloExpandAll) { st.cloExpandAll = false; this.cur.rows.forEach((r) => st.cloOpen.add(r.it.opp)); }
				st.cloOpen.has(o) ? st.cloOpen.delete(o) : st.cloOpen.add(o);
				this.renderClosures(); return;
			}
			const tab = $t.closest("[data-tab]");
			if (tab.length) { st.cloTab = tab.data("tab"); st.cloAll = false; this.renderClosures(); }
		});
	}

	// move-date panel state for one deal in this period
	mvOf(opp) {
		const k = this.vKey(opp);
		return this.state.mv[k] || (this.state.mv[k] = { dates: {}, cat: "", det: "", err: "", busy: false });
	}

	// all lines of one opportunity (cached per data load)
	linesOf(opp) {
		const src = this.fLines(), sig = this.filterSig();
		if (this._byOppSrc !== this.lines || this._byOppSig !== sig) {
			this._byOppSrc = this.lines;
			this._byOppSig = sig;
			this._byOpp = {};
			src.forEach((l) => { (this._byOpp[l.opp] = this._byOpp[l.opp] || []).push(l); });
		}
		return this._byOpp[opp] || [];
	}

	// a deal is discussed when every open line is Yes, or Not sure with a note (No lines leave once their date is moved)
	dealDone(opp) {
		const st = this.state;
		return opdE.evalPeriod(st.P, this.linesOf(opp)).rows.filter((r) => r.out === "open").every((r) => {
			const k = this.vKey(this.lineKey(r)), v = st.itemV[k];
			return v === "go" || (v === "risk" && !!(st.itemNote[k] || "").trim());
		});
	}

	async moveDates(opp) {
		const st = this.state, P = st.P, m = this.mvOf(opp);
		const rows = this.cur.rows.filter((r) => r.it.opp === opp && r.out === "open" && st.itemV[this.vKey(this.lineKey(r))] === "drop");
		const lines = rows.map((r) => ({ row: r.it.key, date: m.dates[r.it.key] || "" }));
		if (!lines.length || m.busy) return;
		if (lines.some((l) => !l.date)) m.err = __("Pick a new date for every line answered No.");
		else if (lines.some((l) => l.date <= P.e)) m.err = __("A new date is still inside {0}. Pick a later date, or answer Yes / Not sure.", [P.short]);
		else if (!m.cat) m.err = __("Select a reason before moving the dates.");
		if (m.err) { this.renderClosures(); return; }

		m.busy = true;
		this.renderClosures();
		try {
			await frappe.call({
				method: OPD_API + "move_line_dates",
				args: {
					opportunity: opp, lines: JSON.stringify(lines), category: m.cat, reason: m.det,
					period_type: P.type, period_start: P.s, period_end: P.e,
				},
			});
			delete st.mv[this.vKey(opp)];
			frappe.show_alert({ message: __("{0} date(s) moved · reason saved to the opportunity history", [lines.length]), indicator: "green" });
			this._dataKey = null;
			await this.loadData();
		} catch (e) {
			m.busy = false;
			m.err = __("Could not move the dates. Check the message and try again.");
			this.renderClosures();
		}
	}


	// verdict keys are per period, so a weekly verdict and a monthly verdict stay separate
	vKey(k) { return `${this.state.P.type}|${this.state.P.s}|${k}`; }
	lineKey(r) { return `${r.it.opp}|${r.it.key}`; }

	renderClosureList(due, movedOut, G) {
		const P = this.state.P, gw = this.cur.g, st = this.state, L = (n) => opdFmt.inrL(n), esc = frappe.utils.escape_html;
		const STAGES = OPD_STAGES, canRev = this.canReview();
		const IV = { go: __("Yes"), risk: __("Not sure"), drop: __("No") };
		const ivOf = (r) => st.itemV[this.vKey(this.lineKey(r))] || "";
		const openDue = due.filter((r) => r.out === "open");
		const SETS = { all: due, todo: openDue.filter((r) => !this.dealDone(r.it.opp)), fresh: G.fresh, slip: G.slip, pull: G.pull, out: movedOut };
		if (!SETS[st.cloTab]) st.cloTab = "all";
		const TABS = [["all", __("All due")], ["todo", __("To discuss")], ["fresh", __("First committed")], ["slip", __("Slipped in")],
		...(G.pull.length ? [["pull", __("Pulled in")]] : []), ...(movedOut.length ? [["out", __("Moved out")]] : [])];
		const sel = SETS[st.cloTab].filter((r) => (!st.cloStage || r.it.stage === st.cloStage) && (!st.cloDim || (r.it[st.cloDim.k] || __("Not set")) === st.cloDim.v));

		const groupRows = (rows) => {
			const m = new Map();
			rows.forEach((r) => {
				const o = r.it.opp;
				if (!m.has(o)) m.set(o, { opp: o, cust: r.it.cust, sp: r.it.sp_name, rows: [] });
				m.get(o).rows.push(r);
			});
			return [...m.values()].map((g) => ({
				...g,
				amt: g.rows.reduce((s, r) => s + (r.it.amt || 0), 0),
				profit: g.rows.some((r) => r.it.profit != null) ? g.rows.reduce((s, r) => s + (r.it.profit || 0), 0) : null,
				slips: Math.max(0, ...g.rows.map((r) => r.slips)),
			}));
		};
		const dl = groupRows(sel).map((gr) => {
			const first = gr.rows.map((r) => r.first).sort()[0], fq = opdP.periodFor(gw, first);
			const ends = gr.rows.map((r) => (r.closed ? r.closed.on : r.exp)).sort();
			const c = { won: 0, open: 0, lost: 0, slip: 0 };
			gr.rows.forEach((r) => { c[r.out === "dead" ? "lost" : r.out]++; });
			return { ...gr, first, fq, ends, c, src: first < P.s ? "slip" : first > P.e ? "pull" : "fresh" };
		}).sort((a, b) => (a.first < b.first ? -1 : a.first > b.first ? 1 : 0) || b.amt - a.amt);
		const cap = 12, shown = st.cloAll ? dl : dl.slice(0, cap);

		const stTxt = (d) => {
			const n = d.rows.length, parts = [];
			if (d.c.won) parts.push(`<span class="st"><i style="background:var(--good)"></i>${n > 1 ? d.c.won + " " + __("won") : __("Won")}</span>`);
			if (d.c.open) parts.push(`<span class="st"><i style="background:var(--muted)"></i>${n > 1 ? d.c.open + " " + __("open") : __("Open")}</span>`);
			if (d.c.lost) parts.push(`<span class="st"><i style="background:var(--bad)"></i>${n > 1 ? d.c.lost + " " + __("lost") : __("Lost")}</span>`);
			if (d.c.slip) parts.push(`<span class="st"><i style="background:var(--warn)"></i>${n > 1 ? d.c.slip + " " + __("moved out") : __("Moved out")}</span>`);
			return parts.join("");
		};
		const srcTag = (d) => `<span class="tag ${d.src === "slip" ? "t-in" : d.src === "pull" ? "t-add" : "t-high"}">${esc(d.fq.short)}</span>`;
		const slipTxt = (n) => n ? ` <span class="${n >= 2 ? "c-bad" : "c-warn"}" style="font-size:12px">${n} ${n > 1 ? __("slips") : __("slip")}</span>` : "";
		const stageName = (s) => s === "POC/Demos/Webinar/Session" ? "POC / Demos" : s;
		const stageTag = (d) => {
			const ix = d.rows.filter((r) => r.out === "open").map((r) => STAGES.indexOf(r.it.stage)).filter((i) => i >= 0);
			if (!ix.length) return "";
			const m = Math.min(...ix);
			return m <= 2 ? `<span class="tag t-low">${__("At")} ${esc(stageName(STAGES[m]))}</span>` : m === 3 ? `<span class="tag t-med">${__("At Proposal")}</span>` : "";
		};
		const askOf = (d) => {
			const op = d.rows.filter((r) => r.out === "open"), sl = Math.max(0, ...op.map((r) => r.slips)), added = op.length && op.every((r) => r.added);
			const lastCh = op.map((r) => [...r.it.log].reverse().find((l) => l[0] === "Date Change")).filter(Boolean).sort((a, b) => (a[4] < b[4] ? 1 : -1))[0];
			if (added) return __("Added to {0} after it started. What brought it forward?", [P.short]);
			if (sl >= 2) return __("Pushed {0} {1}s. What is different now? Is there a PO or approval mail?", [sl, gw]);
			if (sl === 1 && lastCh) return __("Moved once ({0}). Is that resolved?", [(lastCh[3] || __("no reason given")).toLowerCase()]);
			return __("First commit. Who signs, and when is the PO expected?");
		};
		const ord = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th"));

		// deal row: answer summary + "All lines" buttons
		const dsum = (d) => {
			const op = d.rows.filter((r) => r.out === "open");
			if (!op.length) return '<span class="c-mute">—</span>';
			const c = { go: 0, risk: 0, drop: 0, left: 0 };
			op.forEach((r) => { c[ivOf(r) || "left"]++; });
			const chips = [
				c.go ? `<span class="ds ds-go">${c.go} ${__("yes")}</span>` : "",
				c.risk ? `<span class="ds ds-risk">${c.risk} ${__("not sure")}</span>` : "",
				c.drop ? `<span class="ds ds-no">${c.drop} ${__("no")}</span>` : "",
				c.left ? `<span class="ds ds-left">${c.left} ${__("to ask")}</span>` : "",
			].join("");
			const all = canRev ? `<div class="setall" data-aopp="${esc(d.opp)}"><span>${__("All lines")}:</span>${["go", "risk", "drop"].map((k) => `<button type="button" data-all="${k}">${IV[k]}</button>`).join("")}</div>` : "";
			return `<div class="dsum">${chips}</div>${all}`;
		};
		// one line: Yes / Not sure / No
		const lvb = (r) => {
			if (r.out !== "open") return "";
			const v = ivOf(r);
			if (!canRev) return v ? `<span class="tag ${v === "go" ? "t-high" : v === "risk" ? "t-med" : "t-low"}">${IV[v]}</span>` : "";
			return `<div class="lb lb3" data-ilk="${esc(this.lineKey(r))}">${["go", "risk", "drop"].map((k) => `<button type="button" data-iv="${k}" class="${v === k ? "on" : ""}">${IV[k]}</button>`).join("")}</div>`;
		};
		// lines answered No: new date per line + one reason
		const mvPanel = (d) => {
			if (!canRev) return "";
			const drops = d.rows.filter((r) => r.out === "open" && ivOf(r) === "drop").sort((a, b) => a.it.row - b.it.row);
			if (!drops.length) return "";
			const m = this.mvOf(d.opp), n = drops.length, minD = opdP.addDays(P.e, 1);
			const rowsH = drops.map((r) => {
				const val = m.dates[r.it.key] || "", push = r.slips + 1;
				let hint;
				if (!val) hint = `<em class="bad">${__("Pick a date")}</em>`;
				else if (val <= P.e) hint = `<em class="bad">${__("Still in {0}. Pick a date after {1}", [esc(P.short), opdP.fmt(P.e)])}</em>`;
				else { const q = opdP.periodFor(gw, val); hint = `<em>${esc(q.short)} · ${opdP.fmt(q.s)} – ${opdP.fmt(q.e)}</em>`; }
				return `<tr><td><b>${esc(r.it.item)}</b><span class="${push >= 3 ? "bad" : ""}">${__("{0} push", [ord(push)])}${push >= 3 ? " · " + __("will show as low trust") : ""}</span></td>
					<td class="num">${opdP.fmt(r.exp)}</td>
					<td><input type="date" data-mvopp="${esc(d.opp)}" data-mvrow="${esc(r.it.key)}" min="${minD}" value="${esc(val)}"></td><td>${hint}</td></tr>`;
			}).join("");
			const opts = `<option value="">${__("Select reason")}</option>` + OPD_REASON_CATEGORIES.map((c) => `<option value="${esc(c)}" ${m.cat === c ? "selected" : ""}>${esc(__(c))}</option>`).join("");
			return `<div class="mv">
				<div class="mv-h"><b>${n > 1 ? __("{0} lines are not closing in {1}. Move their dates", [n, esc(P.short)]) : __("1 line is not closing in {0}. Move its date", [esc(P.short)])}</b>
					<span>${__("Each new date is saved on its line, and the reason goes into the opportunity history. Reason is required.")}</span></div>
				<table class="mv-lines"><tr><th>${__("Line")}</th><th>${__("Now")}</th><th>${__("New expected date")}</th><th></th></tr>${rowsH}</table>
				<div class="mv-grid2">
					<label class="mv-f"><small>${__("Reason")} <i>*</i></small><select data-mvcat="${esc(d.opp)}">${opts}</select></label>
					<label class="mv-f"><small>${__("Details")}</small><textarea rows="1" data-mvdet="${esc(d.opp)}" placeholder="${__("What is pending, and who will follow up")}">${esc(m.det)}</textarea></label>
				</div>
				<div class="mv-b">${m.err ? `<span class="mv-err">${esc(m.err)}</span>` : `<span class="mv-note">${n > 1 ? __("The same reason is saved for all {0} lines.", [n]) : __("The reason is saved to this line's history.")}</span>`}
					<button type="button" class="mv-cancel" data-mvcancel="${esc(d.opp)}" ${m.busy ? "disabled" : ""}>${__("Cancel")}</button>
					<button type="button" class="mv-save" data-mvsave="${esc(d.opp)}" ${m.busy ? "disabled" : ""}>${m.busy ? __("Saving…") : n > 1 ? __("Move {0} dates & save reason", [n]) : __("Move 1 date & save reason")}</button></div>
			</div>`;
		};

		const itemsBlock = (d) => {
			const rows = [...d.rows].sort((a, b) => a.it.row - b.it.row);
			const trail = (r) => {
				const ps = [];
				r.it.log.filter((l) => (l[0] === "Created" || l[0] === "Date Change") && l[4] <= this.cur.endRef)
					.forEach((l) => { const q = opdP.periodFor(gw, l[2]).short; if (ps[ps.length - 1] !== q) ps.push(q); });
				return ps;
			};
			const trailHtml = (r) => {
				const ps = trail(r);
				if (ps.length < 2) return `<span class="tr-ok">${esc(ps[0] || "")} · ${__("no slip")}</span>`;
				return `<span class="tr" title="${esc(ps.join(" → "))}">${ps.map((q, i) => (i < ps.length - 1 ? `<s>${esc(q)}</s><em>›</em>` : `<b>${esc(q)}</b>`)).join("")}</span><span class="tr-n ${r.slips >= 2 ? "hot" : ""}">${r.slips}</span>`;
			};
			const stCls = (s) => { const i = STAGES.indexOf(s); return i < 0 ? (s === "Closed Won" ? "t-high" : "t-low") : i <= 2 ? "t-low" : i === 3 ? "t-med" : "t-add"; };
			const stC = { won: "var(--good)", open: "var(--muted)", lost: "var(--bad)", dead: "var(--bad)", slip: "var(--warn)" };
			const outLabel = { won: __("Won"), open: __("Open"), lost: __("Closed Lost"), dead: __("Dead"), slip: __("Moved out") };
			const lineRows = rows.map((r) => {
				const lk = this.lineKey(r), iv = r.out === "open" ? ivOf(r) : "", note = st.itemNote[this.vKey(lk)] || "";
				const noteRow = iv === "risk" ? `<tr class="ir ir-note lv-risk"><td colspan="9"><div class="inote">
					<small>${__("Not sure · what is blocking it?")} <i>*</i></small>
					<input type="text" data-inote="${esc(lk)}" class="${note.trim() ? "" : "need"}" value="${esc(note)}" placeholder="${__("What is pending, and who follows up")}" ${canRev ? "" : "disabled"}></div></td></tr>` : "";
				return `<tr class="ir ${iv ? "lv-" + iv : ""}">
					<td><div class="ir-name"><span class="xi-sp"></span><div><b>${esc(r.it.item)}</b><span>${esc([r.it.brand, r.it.group].filter(Boolean).join(" · "))}</span></div></div></td>
					<td>${r.it.stage ? `<span class="tag ${stCls(r.it.stage)}">${esc(stageName(r.it.stage))}</span>` : ""}</td>
					<td></td>
					<td><div class="trw">${trailHtml(r)}</div></td>
					<td class="num">${opdP.fmt(r.closed ? r.closed.on : r.exp)}</td>
					<td><span class="st"><i style="background:${stC[r.out]}"></i>${outLabel[r.out]}</span></td>
					<td class="r num">${L(r.it.amt)}</td><td class="r num c-good">${r.it.profit == null ? "—" : L(r.it.profit)}</td>
					<td>${lvb(r)}</td></tr>${noteRow}`;
			}).join("");
			const foot = d.c.open ? `<tr class="ir-foot"><td colspan="9">${mvPanel(d)}<div class="irf">
				<div class="irf-ask"><small>${__("Ask")}</small>${esc(askOf(d))}</div>
				<textarea data-nopp="${esc(d.opp)}" rows="1" placeholder="${__("Next action and owner")}">${esc(st.note[this.vKey(d.opp)] || "")}</textarea></div></td></tr>` : "";
			return lineRows + foot;
		};

		const tAmt = sel.reduce((s, r) => s + (r.it.amt || 0), 0), tPft = sel.reduce((s, r) => s + (r.it.profit || 0), 0);
		const dimName = st.cloDim ? (st.cloDim.k === "brand" ? __("Brand") : __("Item group")) : "";
		const body = shown.length ? shown.map((d) => {
			const op = st.cloExpandAll || st.cloOpen.has(d.opp), isOpen = d.c.open > 0;
			const openRows = d.rows.filter((r) => r.out === "open");
			const allGo = isOpen && openRows.every((r) => ivOf(r) === "go");
			const dropA = openRows.filter((r) => ivOf(r) === "drop").reduce((s, r) => s + (r.it.amt || 0), 0);
			return `<tr class="deal ${isOpen && d.slips >= 2 ? "low" : ""} ${allGo ? "v-go" : ""}">
				<td><div class="dcell"><button type="button" class="tog" data-copp="${esc(d.opp)}" aria-expanded="${op}">${op ? "▾" : "▸"}</button><div><b>${esc(d.cust)}</b><span>${esc(d.opp)}</span>${isOpen ? `<div class="dtags">${stageTag(d)}${d.rows.some((r) => r.out === "open" && r.added) ? `<span class="tag t-add">${__("Added")}</span>` : ""}</div>` : ""}</div></div></td>
				<td>${esc(d.sp)}</td><td class="r num">${d.rows.length}</td>
				<td>${srcTag(d)}${slipTxt(d.slips)}</td>
				<td class="num">${d.ends[0] === d.ends[d.ends.length - 1] ? opdP.fmt(d.ends[0]) : opdP.fmt(d.ends[0]) + " – " + opdP.fmt(d.ends[d.ends.length - 1])}</td>
				<td><div class="clo-st">${stTxt(d)}</div></td>
				<td class="r num"><b>${L(d.amt)}</b>${dropA ? `<span class="c-bad" style="font-size:11px;display:block">${L(dropA)} ${__("not closing")}</span>` : ""}</td>
				<td class="r num c-good">${d.profit == null ? "—" : L(d.profit)}</td><td>${dsum(d)}</td></tr>` + (op ? itemsBlock(d) : "");
		}).join("") : `<tr><td colspan="9" class="c-mute">${__("No deals in this group.")}</td></tr>`;

		this.$("#clo").append(`
			<div class="clo-list">
				<div class="clo-lh"><div class="clo-tabs" role="tablist">${TABS.map(([k, l]) => `<button type="button" data-tab="${k}" class="${st.cloTab === k ? "on" : ""}">${l}<b class="num">${groupRows(SETS[k]).length}</b></button>`).join("")}</div>
					${st.cloStage ? `<button type="button" class="stg-chip" id="cloStageX">${__("Stage")}: ${esc(st.cloStage)} ✕</button>` : ""}${st.cloDim ? `<button type="button" class="stg-chip" id="cloDimX">${dimName}: ${esc(st.cloDim.v)} ✕</button>` : ""}
					<button type="button" class="more" id="cloExp">${st.cloExpandAll ? __("Collapse all items") : __("Show all items")}</button></div>
				<div class="clo-tbl-wrap"><table class="clo-tbl">
					<thead><tr><th>${__("Deal")}</th><th>${__("Sales person")}</th><th class="r">${__("Lines")}</th><th>${__("Promised for")}</th><th>${__("Expected / closed")}</th><th>${__("Status")}</th><th class="r">${__("Amount")}</th><th class="r">${__("Profit")}</th><th>${__("Closing in {0}?", [esc(P.short)])}</th></tr></thead>
					<tbody>${body}</tbody>
					${shown.length ? `<tfoot><tr><td colspan="2">${__("Total")} · ${dl.length} ${__("deals")}</td><td class="r num">${sel.length}</td><td colspan="3"></td><td class="r num">${L(tAmt)}</td><td class="r num c-good">${L(tPft)}</td><td></td></tr></tfoot>` : ""}
				</table></div>
				${dl.length > cap ? `<button type="button" class="more" id="cloMore">${st.cloAll ? __("Show fewer") : __("Show all {0} deals", [dl.length])}</button>` : ""}
			</div>`);
	}



	// ----- Part 5: load and save verdicts / notes -----
	canReview() { return !!this.team.is_manager; }

	async loadReviews() {
		const P = this.state.P, st = this.state;
		try {
			const r = await frappe.call({
				method: OPD_API + "get_reviews",
				args: { period_type: P.type, period_start: P.s, who: this.team.is_manager ? "all" : st.who },
			});
			(r.message || []).forEach((v) => {
				if (v.item_row_id) {
					const k = this.vKey(`${v.opportunity}|${v.item_row_id}`);
					if (v.verdict) st.itemV[k] = v.verdict;
					if (v.note) st.itemNote[k] = v.note;
				} else {
					const k = this.vKey(v.opportunity);
					if (v.verdict) st.verdict[k] = v.verdict;
					if (v.note) st.note[k] = v.note;
				}
			});
		} catch (e) { /* no reviews yet, or the doctype is missing */ }
	}

	// rowId empty = whole deal. Pass undefined to leave verdict or note unchanged.
	async saveReview(opp, rowId, verdict, note) {
		const P = this.state.P;
		try {
			await frappe.call({
				method: OPD_API + "save_review",
				args: {
					opportunity: opp, item_row_id: rowId || "",
					period_type: P.type, period_start: P.s, period_end: P.e,
					verdict: verdict === undefined ? null : verdict,
					note: note === undefined ? null : note,
				},
			});
		} catch (e) {
			frappe.show_alert({ message: __("Could not save the review. Please try again."), indicator: "red" });
		}
	}







	personName(user) {
		const p = this.team.people.find((x) => x.user === user);
		return p ? p.full_name : user;
	}

	initials(name) {
		return String(name || "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?";
	}

	renderHeader() {
		const all = this.state.who === "all";
		const name = all ? __("Whole team") : this.personName(this.state.who);
		this.$("#mono").text(all ? __("All") : this.initials(name));
		this.$("#hName").text(name);
		this.$("#hSub").html(`<b>${__("Sales Review")}</b> · ${frappe.utils.escape_html(this.state.P.label)}`);
		this.renderFilters();
	}

	// ----- Filters: Period, Item group, Brand, Territory (in the header, where Week / Month were) -----
	// Same model as the Renewal Dashboard: grouped period list (THIS / LAST / NEXT), separate From and
	// To fields for Custom, multi-selects with chips, search, selected-first list and Clear / Done.
	// Item group, Brand and Territory narrow the loaded lines in the browser (fLines()); the period reloads.
	// Weeks are this page's FY weeks (Mon–Sun), so saved verdicts keep matching their period.

	fLines() {
		const f = this.state.f, all = this.lines || [];
		if (!f.group.length && !f.brand.length && !f.terr.length) return all;
		const ok = (vals, v) => !vals.length || vals.includes(v || "");
		return all.filter((l) => ok(f.group, l.group) && ok(f.brand, l.brand) && ok(f.terr, l.terr));
	}

	filterSig() {
		const f = this.state.f;
		return [f.group, f.brand, f.terr].map((x) => x.join("\u0001")).join("|");
	}

	// Named periods, as on the Renewal Dashboard. "6 Months" = the two quarters before / after this one.
	periodOptions() {
		if (this._popts && this._popts.day === this.today) return this._popts.list;
		const t = this.today, P = (type, k) => opdP.shift(opdP.periodFor(type, t), k);
		const q = opdP.periodFor("quarter", t);
		const l6s = opdP.shift(q, -2).s, l6e = opdP.addDays(q.s, -1);
		const n6s = opdP.addDays(q.e, 1), n6e = opdP.shift(q, 2).e;
		const list = [
			["THIS", [["This Week", P("week", 0)], ["This Month", P("month", 0)], ["This Quarter", P("quarter", 0)], ["This Year", P("year", 0)]]],
			["LAST", [["Last Year", P("year", -1)], ["Last 6 Months", Object.assign(opdP.custom(l6s, l6e, __("Last 6 months")), { name: "Last 6 Months" })], ["Last Quarter", P("quarter", -1)], ["Last Month", P("month", -1)], ["Last Week", P("week", -1)]]],
			["NEXT", [["Next Week", P("week", 1)], ["Next Month", P("month", 1)], ["Next Quarter", P("quarter", 1)], ["Next 6 Months", Object.assign(opdP.custom(n6s, n6e, __("Next 6 months")), { name: "Next 6 Months" })]]],
		];
		this._popts = { day: this.today, list };
		return list;
	}

	periodByName(name) {
		for (const [, items] of this.periodOptions()) for (const [n, p] of items) if (n === name) return p;
		return null;
	}

	// The name of the period on screen: a named one when it matches, else its type ("Week", …, "Custom")
	periodName(P) {
		P = P || this.state.P;
		for (const [, items] of this.periodOptions()) {
			// a 6-month range only by name, so picking Custom on it shows From / To
			for (const [n, p] of items) if (p.s === P.s && p.e === P.e && p.type === P.type && (p.type !== "custom" || P.name === n)) return n;
		}
		return { week: "Week", month: "Month", quarter: "Quarter", year: "Year" }[P.type] || "Custom";
	}

	isDefaultFilters() {
		const st = this.state, f = st.f;
		return this.periodName() === "This Week" && !f.group.length && !f.brand.length && !f.terr.length;
	}

	// ---------- URL: /app/review-dashboard?period=Last+Month&brand=Microsoft&terr=Telangana&who=… ----------
	// Only what differs from the defaults is written. A period moved with ‹ › is kept as its type + start
	// (ptype=month&from=2026-08-01); Custom as from + to.
	readUrl() {
		const q = new URLSearchParams(window.location.search);
		if (!Array.from(q.keys()).length) return; // no query: keep what this page already shows
		const st = this.state, isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || "") && !isNaN(Date.parse(v));
		const period = q.get("period") || "", ptype = q.get("ptype") || "", from = q.get("from"), to = q.get("to");
		let P = null;
		if (period === "Custom" || ptype === "custom") P = isDate(from) && isDate(to) && from <= to ? opdP.custom(from, to) : null;
		else if (period) P = this.periodByName(period);
		else if (["week", "month", "quarter", "year"].includes(ptype) && isDate(from)) P = opdP.periodFor(ptype, from);
		st.P = P || opdP.periodFor("week", this.today);
		st.f = { group: q.getAll("group"), brand: q.getAll("brand"), terr: q.getAll("terr") };
		const who = q.get("who");
		if (who) st.who = who;
	}

	syncUrl() {
		const path = "/app/review-dashboard";
		if (window.location.pathname !== path) return; // left the page
		const st = this.state, q = new URLSearchParams(), name = this.periodName();
		if (name === "Custom") { q.set("period", "Custom"); q.set("from", st.P.s); q.set("to", st.P.e); }
		else if (["Week", "Month", "Quarter", "Year"].includes(name)) { q.set("ptype", st.P.type); q.set("from", st.P.s); }
		else if (name !== "This Week") q.set("period", name);
		["group", "brand", "terr"].forEach((k) => st.f[k].forEach((v) => q.append(k, v)));
		if (this.team && this.team.is_manager && st.who && st.who !== "all") q.set("who", st.who);
		const url = path + (q.toString() ? "?" + q.toString() : "");
		if (url !== window.location.pathname + window.location.search) window.history.replaceState(window.history.state, "", url);
	}

	// Values in the loaded lines (this period and the six before it), most lines first; "" = not set
	filterOptions(key) {
		const n = new Map();
		(this.lines || []).forEach((l) => { const v = l[key] || ""; n.set(v, (n.get(v) || 0) + 1); });
		this.state.f[key].forEach((v) => { if (!n.has(v)) n.set(v, 0); });
		return [...n.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));
	}

	renderFilters() {
		const st = this.state, esc = frappe.utils.escape_html;
		const multiText = (arr) => (!arr.length ? "" : (arr[0] || __("Not set")) + (arr.length > 1 ? ` +${arr.length - 1}` : ""));
		const box = (key, val, ph, clearable) => this.$(`[data-rf="${key}"]`)
			.toggleClass("set", !!(clearable && val)).toggleClass("open", this._rfKey === key)
			.html(`<span class="t ${val ? "" : "ph"}">${esc(val || ph)}</span>${clearable && val ? `<span class="x" data-rfx="${key}" title="${__("Clear")}">✕</span>` : "<i>▾</i>"}`);
		// named period ("This Week") or, after ‹ ›, its short name ("W36", "August"); full dates are in the subtitle
		const pn = this.periodName();
		box("period", ["Week", "Month", "Quarter", "Year"].includes(pn) ? st.P.short : __(pn), "", false);
		this.$("[data-rf=period]").attr("title", st.P.label);
		box("group", multiText(st.f.group), __("All item groups"), true);
		box("brand", multiText(st.f.brand), __("All brands"), true);
		box("terr", multiText(st.f.terr), __("All territories"), true);
		const custom = st.P.type === "custom" && this.periodName() === "Custom";
		this.$(".rf-cdate").toggle(custom);
		if (custom) this.setDates(st.P.s, st.P.e);
		this.$("#rfReset").prop("disabled", this.isDefaultFilters());
		this.syncUrl();
	}

	// Custom: separate From and To date fields (Frappe date controls, as on the Renewal Dashboard)
	makeDates() {
		this.dates = {};
		this.$(".rf-date").each((_, el) => {
			const key = el.getAttribute("data-date");
			const ctrl = frappe.ui.form.make_control({
				df: {
					fieldtype: "Date",
					fieldname: "opd_" + key,
					placeholder: key === "s" ? __("From date") : __("To date"),
					change: () => {
						if (this._syncingDates) return;
						const s = this.dates.s.get_value(), e = this.dates.e.get_value();
						if (!s || !e) return;
						if (s > e) { frappe.show_alert({ message: __("From date must be on or before To date"), indicator: "orange" }); return; }
						if (s === this.state.P.s && e === this.state.P.e) return;
						this.state.P = opdP.custom(s, e);
						this.refresh();
					},
				},
				parent: $(el),
				only_input: true,
				render_input: true,
			});
			this.dates[key] = ctrl;
		});
	}

	setDates(s, e) {
		if (!this.dates || !this.dates.s) return;
		if (this.dates.s.get_value() === s && this.dates.e.get_value() === e) return;
		this._syncingDates = true;
		Promise.all([this.dates.s.set_value(s), this.dates.e.set_value(e)])
			.finally(() => setTimeout(() => (this._syncingDates = false), 0));
	}

	bindFilters() {
		const $bar = this.$("#rfBar");
		$bar.on("click", ".rf-in", (e) => {
			e.stopPropagation();
			const key = $(e.currentTarget).data("rf");
			if ($(e.target).closest("[data-rfx]").length) { // ✕ on a set filter: clear it, don't open
				this.closeRf();
				this.state.f[key] = [];
				return this.applyFilters();
			}
			if (this._rfKey === key) return this.closeRf();
			this.closeRf();
			this.openRf(key);
		});
		$bar.on("click", ".rf-dd", (e) => e.stopPropagation());
		$bar.on("click", ".rf-dd [data-pn]", (e) => {
			const name = String($(e.currentTarget).data("pn"));
			this.closeRf();
			if (name === "Custom") {
				// keep the range on screen, as a Custom one the From / To fields can change
				this.state.P = opdP.custom(this.state.P.s, this.state.P.e);
				setTimeout(() => this.dates && this.dates.s && this.dates.s.$input && this.dates.s.$input.trigger("focus"), 80);
			} else this.state.P = this.periodByName(name);
			this.refresh();
		});
		$bar.on("click", ".rf-dd [data-ov]", (e) => {
			const key = this._rfKey, v = String($(e.currentTarget).attr("data-ov")), arr = this.state.f[key];
			const i = arr.indexOf(v);
			i < 0 ? arr.push(v) : arr.splice(i, 1);
			this.drawRf();
			this.applyFilters();
		});
		$bar.on("click", ".rf-dd [data-rm]", (e) => {
			const key = this._rfKey, v = String($(e.currentTarget).attr("data-rm"));
			this.state.f[key] = this.state.f[key].filter((x) => x !== v);
			this.drawRf();
			this.applyFilters();
		});
		$bar.on("input", ".rf-q", (e) => { this._rfQ = String(e.currentTarget.value || ""); this.drawRf(true); });
		$bar.on("keydown", ".rf-q", (e) => { if (e.key === "Escape") this.closeRf(); });
		$bar.on("click", "[data-rfclear]", () => { this.state.f[this._rfKey] = []; this.drawRf(); this.applyFilters(); });
		$bar.on("click", "[data-rfdone]", () => this.closeRf());
		this.$("#rfReset").on("click", () => {
			this.closeRf();
			this.state.f = { group: [], brand: [], terr: [] };
			this.state.P = opdP.periodFor("week", this.today);
			this.refresh();
		});
		$(document).off("click.opdRf").on("click.opdRf", () => this.closeRf());
		$(document).off("keydown.opdRf").on("keydown.opdRf", (e) => { if (e.key === "Escape") this.closeRf(); });
	}

	openRf(key) {
		const $f = this.$(`[data-rf="${key}"]`).closest(".rf-f");
		this._rfKey = key;
		this._rfQ = "";
		this._rfPinned = key === "period" ? [] : [...this.state.f[key]]; // picked when opened: listed first
		$f.addClass("is-open").append(`<div class="rf-dd ${key === "period" ? "tall" : "wide"}"></div>`);
		this.drawRf();
		if ($f[0].getBoundingClientRect().left + 300 > window.innerWidth - 16) $f.find(".rf-dd").addClass("right");
		this.$(`[data-rf="${key}"]`).addClass("open");
		$f.find(".rf-q").trigger("focus");
	}

	// (Re)draw the open dropdown. listOnly: typing in search, keep the input (and its cursor) as it is.
	drawRf(listOnly) {
		const key = this._rfKey, $d = this.$(".rf-dd");
		if (!key || !$d.length) return;
		const st = this.state, esc = frappe.utils.escape_html;
		if (key === "period") {
			const cur = this.periodName();
			$d.html(`<div class="rf-list">${this.periodOptions().map(([g, items]) => `<div class="rf-grp">${g}</div>`
				+ items.map(([n]) => `<div class="rf-opt ${n === cur ? "on" : ""}" data-pn="${esc(n)}"><span class="lbl">${esc(__(n))}</span></div>`).join("")).join("")}
				<div class="rf-sep"></div><div class="rf-opt ${cur === "Custom" ? "on" : ""}" data-pn="Custom"><span class="lbl">${__("Custom")}</span></div></div>`);
			return;
		}
		const sel = st.f[key], counts = new Map(this.filterOptions(key));
		const txt = (this._rfQ || "").toLowerCase();
		const label = (v) => v || __("Not set");
		const hit = (v) => !txt || label(v).toLowerCase().includes(txt);
		const pinned = this._rfPinned.filter(hit);
		const rows = pinned.concat([...counts.keys()].filter((v) => hit(v) && !pinned.includes(v)));
		const list = rows.length ? rows.map((v) => {
			const on = sel.includes(v);
			return `<div class="rf-opt ${on ? "sel" : ""}" data-ov="${esc(v)}"><span class="rf-ck">${on ? "✓" : ""}</span><span class="lbl">${esc(label(v))}</span><small>${counts.get(v) || 0}</small></div>`;
		}).join("") : `<div class="rf-hint">${counts.size ? __("No match") : __("No lines in this period")}</div>`;
		const chips = sel.map((v) => `<span class="rf-chip">${esc(label(v))}<span data-rm="${esc(v)}" title="${__("Remove")}">✕</span></span>`).join("");
		const foot = `<span>${sel.length ? __("{0} selected", [sel.length]) : __("None selected = all")}</span><span><button type="button" data-rfclear>${__("Clear")}</button><button type="button" data-rfdone>${__("Done")}</button></span>`;
		if (listOnly && $d.find(".rf-q").length) {
			$d.find(".rf-chips").html(chips);
			$d.find(".rf-list").html(list);
			$d.find(".rf-foot").html(foot);
			return;
		}
		const q = $d.find(".rf-q");
		const hadFocus = q.length && document.activeElement === q[0];
		$d.html(`<div class="rf-chips">${chips}</div>
			<input class="rf-q" value="${esc(this._rfQ || "")}" placeholder="${__("Search")}" autocomplete="off">
			<div class="rf-list">${list}</div>
			<div class="rf-foot">${foot}</div>`);
		if (hadFocus) { const $q = $d.find(".rf-q"), n = $q.val().length; $q.trigger("focus"); $q[0].setSelectionRange(n, n); }
	}

	closeRf() {
		if (!this.$root) return;
		this.$root.find(".rf-dd").remove();
		this.$root.find(".rf-f").removeClass("is-open");
		this.$root.find(".rf-in").removeClass("open");
		this._rfKey = null;
		this._rfQ = "";
	}

	// Item group / Brand / Territory changed: same data, redraw (no reload)
	applyFilters() {
		this.renderFilters();
		if (Array.isArray(this.lines)) this.renderSections();
	}

	// ----- Part 6: lines for the current view, team strip with accuracy, deals left and meeting progress -----
	viewLines(who) {
		who = who || this.state.who;
		const all = this.fLines();
		return who === "all" ? all : all.filter((l) => l.sp === who);
	}

	openDeals(lines) {
		const res = opdE.evalPeriod(this.state.P, lines);
		return [...new Set(res.rows.filter((r) => r.out === "open").map((r) => r.it.opp))];
	}

	// One row of numbers per person: open deals, deals left to discuss, last-period accuracy
	teamStats() {
		const st = this.state, PV = opdP.shift(st.P, -1), ready = Array.isArray(this.lines);
		const done = (opp) => this.dealDone(opp);
		const one = (user) => {
			if (!ready) return { open: 0, left: 0, acc: null };
			const lines = this.viewLines(user), open = this.openDeals(lines);
			return { open: open.length, left: open.filter((o) => !done(o)).length, acc: opdE.accuracyOf(opdE.evalPeriod(PV, lines)) };
		};
		const map = { all: one("all") };
		this.team.people.forEach((p) => { map[p.user] = one(p.user); });
		return map;
	}

	// People who still have deals to discuss: most deals left first, then lowest accuracy
	teamQueue(S) {
		S = S || this.teamStats();
		return this.team.people.filter((p) => S[p.user].left > 0)
			.sort((a, b) => S[b.user].left - S[a.user].left || (S[a.user].acc ?? 101) - (S[b.user].acc ?? 101));
	}

	teamAccCls(a) { return a == null ? "c-mute" : a >= 70 ? "c-good" : a >= 50 ? "c-warn" : "c-bad"; }

	teamLeftTxt(s) {
		return s.left ? `${s.left} ${s.left === 1 ? __("deal left") : __("deals left")}` : s.open ? __("All discussed ✓") : __("Nothing open");
	}

	teamCard(p, s, on) {
		const esc = frappe.utils.escape_html, all = p.user === "all";
		const acc = s.acc == null ? "—" : s.acc + "%";
		return `<button type="button" class="person ${on ? "on" : ""}" data-who="${esc(p.user)}">
			<span class="av">${all ? __("All") : esc(this.initials(p.full_name))}</span>
			<span><span class="nm">${esc(p.full_name)}</span><span class="sb">${this.teamLeftTxt(s)}</span></span>
			<span class="acc num ${this.teamAccCls(s.acc)}" title="${__("Commit accuracy")}">${acc}</span>
		</button>`;
	}

	renderTeam() {
		const esc = frappe.utils.escape_html, st = this.state;
		if (!this.team.people.length) {
			this.$("#people").html(`<div class="empty">${__("No sales people found")}</div>`);
			return;
		}
		const S = this.teamStats();

		// Sales users see only their own card
		if (!this.team.is_manager) {
			this.$("#people").removeClass("tm").html(this.team.people.map((p) => this.teamCard(p, S[p.user], true)).join(""));
			this.renderProgress();
			return;
		}

		const q = this.teamQueue(S), pos = q.findIndex((p) => p.user === st.who);
		const cur = st.who === "all" ? null : this.team.people.find((p) => p.user === st.who);
		const allCard = this.teamCard({ user: "all", full_name: __("Whole team") }, S.all, st.who === "all");

		let now;
		if (cur) {
			const s = S[cur.user];
			const lbl = pos >= 0 ? __("Now reviewing · {0} of {1}", [pos + 1, q.length]) : __("Now reviewing · discussed ✓");
			now = `<div class="tm-now">
				<button type="button" class="tm-nav" data-step="-1" ${pos <= 0 ? "disabled" : ""} aria-label="Previous person">‹</button>
				<div class="tm-now-c"><span class="av">${esc(this.initials(cur.full_name))}</span>
					<div><small>${lbl}</small><strong>${esc(cur.full_name)}</strong><span>${this.teamLeftTxt(s)}</span></div>
					<b class="acc num ${this.teamAccCls(s.acc)}">${s.acc == null ? "—" : s.acc + "%"}</b></div>
				<button type="button" class="tm-nav next" data-step="1" ${q.length && pos < q.length - 1 ? "" : "disabled"}>${__("Next")} ›</button>
			</div>`;
		} else {
			now = `<div class="tm-now">
				<div class="tm-now-c"><div><small>${__("Review meeting")}</small>
					<strong>${q.length ? __("{0} people have deals to discuss", [q.length]) : __("Everyone discussed ✓")}</strong>
					<span>${__("Start with the person with most deals left")}</span></div></div>
				<button type="button" class="tm-nav next" data-step="1" ${q.length ? "" : "disabled"}>${__("Start")} ›</button>
			</div>`;
		}

		const nxt = q.slice(pos + 1, pos + 7), rest = q.length - (pos + 1) - nxt.length;
		const doneN = this.team.people.filter((p) => S[p.user].open && !S[p.user].left).length;
		const up = `<div class="tm-up"><small>${__("Up next")}</small>
			<div class="tm-stk">${nxt.length ? nxt.map((p) => `<button type="button" class="tm-a" data-who="${esc(p.user)}"
				title="${esc(p.full_name)} · ${this.teamLeftTxt(S[p.user])}"
				style="box-shadow:0 0 0 2px var(--${{ "c-good": "good", "c-warn": "warn", "c-bad": "bad" }[this.teamAccCls(S[p.user].acc)] || "line"})">${esc(this.initials(p.full_name))}</button>`).join("")
				: `<span class="ok">${__("No one left ✓")}</span>`}
				${rest > 0 ? `<button type="button" class="tm-more" data-tmall>+${rest}</button>` : ""}</div>
			<div class="tm-uf"><span class="dn">${__("{0} done", [doneN])}</span><a data-tmall>${__("See all {0}", [this.team.people.length])}</a></div>
		</div>`;

		this.$("#people").addClass("tm").html(allCard + now + up);
		this._teamStats = S;
		if (this.$("#tmOv").hasClass("on")) this.renderTeamPanel();
		this.renderProgress();
	}

	teamStep(d) {
		const q = this.teamQueue(), st = this.state;
		if (!q.length) return;
		const pos = q.findIndex((p) => p.user === st.who);
		const k = st.who === "all" || pos < 0 ? 0 : Math.max(0, Math.min(q.length - 1, pos + d));
		if (q[k].user === st.who) return;
		st.who = q[k].user;
		this.refresh();
	}

	renderTeamPanel() {
		const S = this._teamStats || this.teamStats(), st = this.state;
		const F = this._tmF || "left", Q = (this._tmQ || "").toLowerCase();
		const fl = [
			["all", __("All"), () => true],
			["left", __("Deals left"), (s) => s.left > 0],
			["low", __("Low accuracy"), (s) => s.acc != null && s.acc < 50],
			["done", __("Done"), (s) => s.open > 0 && !s.left],
		];
		this.$("#tmF").html(fl.map(([k, l, f]) => `<button type="button" data-tmf="${k}" class="${F === k ? "on" : ""}">${l} <b>${this.team.people.filter((p) => f(S[p.user])).length}</b></button>`).join(""));
		const f = fl.find((x) => x[0] === F)[2];
		const list = [...this.team.people]
			.filter((p) => f(S[p.user]) && (!Q || (p.full_name || "").toLowerCase().includes(Q)))
			.sort((a, b) => S[b.user].left - S[a.user].left || (a.full_name || "").localeCompare(b.full_name || ""));
		this.$("#tmPg").html(list.length ? list.map((p) => this.teamCard(p, S[p.user], st.who === p.user)).join("") : `<div class="empty">${__("No one matches")}</div>`);
	}

	bindTeam() {
		const close = () => this.$("#tmOv").removeClass("on");
		this.$("#people").on("click", "[data-step]", (e) => this.teamStep(+$(e.currentTarget).data("step")));
		this.$("#people").on("click", "[data-who]", (e) => {
			this.state.who = $(e.currentTarget).data("who");
			this.refresh();
		});
		this.$("#people").on("click", "[data-tmall]", (e) => {
			e.preventDefault();
			this._tmQ = "";
			this.$("#tmQ").val("");
			this.$("#tmOv").addClass("on");
			this.renderTeamPanel();
			setTimeout(() => this.$("#tmQ").trigger("focus"), 50);
		});
		this.$("#tmOv").on("click", (e) => { if (e.target === e.currentTarget) close(); });
		this.$("#tmX").on("click", close);
		this.$("#tmF").on("click", "[data-tmf]", (e) => { this._tmF = $(e.currentTarget).data("tmf"); this.renderTeamPanel(); });
		this.$("#tmQ").on("input", (e) => { this._tmQ = e.currentTarget.value; this.renderTeamPanel(); });
		this.$("#tmPg").on("click", "[data-who]", (e) => {
			this.state.who = $(e.currentTarget).data("who");
			close();
			this.refresh();
		});
		// ← / → move between people, Esc closes the panel (only on this page, not while typing)
		$(document).off("keydown.opdTeam").on("keydown.opdTeam", (e) => {
			if (!this.$root || !this.$root.is(":visible") || e.ctrlKey || e.metaKey || e.altKey) return;
			if (e.key === "Escape") { close(); return; }
			if ($(e.target).is("input, textarea, select, [contenteditable]") || this.$("#tmOv").hasClass("on")) return;
			if (!this.team.is_manager) return;
			if (e.key === "ArrowRight") { e.preventDefault(); this.teamStep(1); }
			if (e.key === "ArrowLeft") { e.preventDefault(); this.teamStep(-1); }
		});
	}

	renderProgress() {
		if (!Array.isArray(this.lines)) return;
		const st = this.state, done = (opp) => this.dealDone(opp);
		const open = this.openDeals(this.fLines()), finished = open.filter(done).length;
		this.$("#progBar").css("width", (open.length ? finished / open.length * 100 : 0) + "%");
		this.$("#progLbl").text(open.length ? __("{0} of {1} open deals discussed", [finished, open.length]) : __("No open deals in this period"));
		const next = this.team.people.find((p) => this.openDeals(this.viewLines(p.user)).some((o) => !done(o)));
		this.$("#nextUp").text(next ? __("Next up: {0}", [next.full_name]) : open.length ? __("Everyone discussed ✓") : "");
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
			return `<div class="fz-row ${a ? "" : "empty"} ${st.cloStage === stg ? "sel" : ""}" data-stage="${esc(stg)}" role="button" tabindex="${a ? 0 : -1}">
				<div class="fz-lbl"><b>${esc(stg === "POC/Demos/Webinar/Session" ? "POC / Demos" : stg)}</b><span class="tag ${zc}">${zl}</span></div>
				<div class="fz-band"><svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><polygon points="${pts}" fill="${a ? FILL[z] : "var(--grey-soft)"}"/></svg>
					<span class="fz-val num ${a ? "" : "mute"}">${a ? L(a) : "—"}</span></div>
				<div class="fz-meta num">${a ? `<b>${deals(rows)} ${__("deals")} · ${rows.length} ${__("lines")}</b><span>${z === "won" ? __("closed in {0}", [esc(P.short)]) : sp ? __("{0}% slipped in", [sp]) : __("all first committed")}</span>` : "<span>—</span>"}</div>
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
					${noStage.length ? `<p class="fz-lost">${__("Open lines with no stage set:")} ${deals(noStage)} ${__("deals")} · ${L(amt(noStage))}</p>` : ""}
					${lost.length ? `<p class="fz-lost">${__("Also closed lost or dead in {0}:", [esc(P.short)])} ${deals(lost)} ${__("deals")} · ${L(amt(lost))}</p>` : ""}</div>
				<div class="fn-side">
					<div class="fn-big"><small>${__("Due in {0} but still at an early stage", [esc(P.short)])}</small><b class="num ${ePct >= 30 ? "c-bad" : ePct >= 15 ? "c-warn" : ""}">${L(amt(early))}</b>
						<span>${__("{0}% of the open value. These lines are very likely to slip.", [ePct])}</span></div>
					${amt(mid) ? `<div class="fn-mid"><b class="num">${L(amt(mid))}</b> ${__("at Proposal. Ask what is left before the order.")}</div>` : ""}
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
			const stg = r.data("stage");
			this.state.cloStage = this.state.cloStage === stg ? "" : stg;
			Object.assign(this.state, { cloTab: "all", cloAll: false, cloExpandAll: !!this.state.cloStage });
			this.renderClosures();
			this.renderFunnel();
			if (this.state.cloStage) { const l = this.$("#clo .clo-list")[0]; if (l) l.scrollIntoView({ behavior: "smooth", block: "start" }); }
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
		const sel = st.cloDim && st.cloDim.k === key ? st.cloDim.v : "";

		const seg = (rows, color, label) => amt(rows) ? `<i style="flex:${amt(rows)};background:${color}" title="${label} ${L(amt(rows))}"></i>` : "";
		const rowHtml = (x) => {
			const mg = x.tot ? Math.round(x.p / x.tot * 100) : 0;
			const attrs = x.other
				? `data-oth="${key}" role="button" tabindex="0" aria-expanded="${st.dimOpen[key]}"`
				: `data-dk="${key}" data-dv="${esc(x.k)}" role="button" tabindex="0"`;
			return `<div class="dm-row ${sel === x.k ? "sel" : ""} ${x.other ? "other" : ""}" data-name="${x.other ? "" : esc(x.k.toLowerCase())}" ${attrs}>
				<div class="dm-lbl"><b>${x.other ? `${st.dimOpen[key] ? "▾" : "▸"} ${esc(x.k)}` : esc(x.k)}</b><span class="num">${Math.round(x.tot / grand * 100)}% ${__("of total")}</span></div>
				<div class="dm-bar"><div style="width:${(x.tot / mx * 100).toFixed(2)}%">${seg(x.won, "var(--cw)", __("Won"))}${seg(x.fr, "var(--co)", __("Open, first committed"))}${seg(x.sl, "var(--cs)", __("Open, slipped in"))}</div></div>
				<div class="dm-num num"><b>${L(x.tot)}</b><span><span class="c-good">${L(x.p)}</span> · ${mg}%</span></div>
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
			const k = r.data("dk"), v = String(r.data("dv"));
			const same = this.state.cloDim && this.state.cloDim.k === k && this.state.cloDim.v === v;
			this.state.cloDim = same ? null : { k, v };
			Object.assign(this.state, { cloTab: "all", cloAll: false, cloExpandAll: !same });
			this.renderClosures();
			this.renderDims();
			if (!same) { const l = this.$("#clo .clo-list")[0]; if (l) l.scrollIntoView({ behavior: "smooth", block: "start" }); }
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
			h += `<div class="lab grp">${multi ? `<button type="button" class="tog" data-mopp="${esc(gr.opp)}" aria-expanded="${isOpen}">${isOpen ? "▾" : "▸"}</button>` : `<span class="tog-sp"></span>`}<div style="min-width:0"><b>${esc(gr.cust)}</b><span>${esc(gr.opp)} · ${multi ? gr.rows.length + " " + __("lines") : esc(gr.rows[0].it.item)} · ${esc(gr.sp)}</span></div></div>`;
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
			<span><b class="c-good num">${by(["won"]).length}</b> ${__("lines won")} · ${L(opdE.sum(by(["won"])))}</span>
			<span><b class="c-warn num">${by(["slip"]).length}</b> ${__("slipped")} · ${L(opdE.sum(by(["slip"])))}</span>
			<span><b class="c-bad num">${by(["lost", "dead"]).length}</b> ${__("lost or dead")} · ${L(opdE.sum(by(["lost", "dead"])))}</span>` : "");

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