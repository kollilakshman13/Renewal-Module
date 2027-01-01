// =====================================================================
// Review board: shared by Review Dashboard and Opp Review Report.
// Period engine, review engine, header filters, team strip, data loading.
// Each page pulls this file in with an include line at the top of its script.
// Wrapped in a function so loading both pages does not declare names twice.
// =====================================================================
(() => {
const OPD_API = "renewal_module.custom_module.page.review_dashboard.review_dashboard.";
const OPD_STAGES = ["Initial Analysis", "POC/Demos/Webinar/Session", "Prospecting", "Proposal", "Negotiation", "Order Committed"];
const OPD_REASON_CATEGORIES = ["Customer budget pending", "Approval pending at customer", "Technical evaluation", "Decision maker unavailable", "Legal / agreement review", "Competitor comparison", "Site survey pending", "PO process delay", "Other"];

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
// Base page
// ---------------------------------------------------------------------
class ReviewBoard {
	// opts: template (html file name), path ("/app/…")
	constructor(wrapper, opts) {
		this.wrapper = wrapper;
		this.opts = opts;
		this.page = frappe.ui.make_app_page({ parent: wrapper, title: "", single_column: true });
		this.today = frappe.datetime.get_today();
		this.state = { P: opdP.periodFor("week", this.today), who: "all", f: this.noFilters() };
		this.clearAnswers();
		this.team = { is_manager: false, people: [] };
	}

	clearAnswers() { Object.assign(this.state, { verdict: {}, itemV: {}, note: {}, itemNote: {} }); }

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) { setTimeout(waitForContent, 50); return; }
			// both pages draw in the same content area, so look for this page's own markup
			if (!$content.find(`.pg[data-board="${this.opts.template}"]`).length) {
				$content.empty().append(frappe.render_template(this.opts.template, {}));
				this.bind($content.find(".pg"));
			}
			this.$content = $content;
			// answers and dates may have changed on the other page: read them again
			this._dataKey = this._older = null;
			this.clearAnswers();
			this.readUrl(); // a refreshed or shared link brings its period and filters back
			this.setActiveSidebar();
			this.load();
		};
		waitForContent();
	}

	$(sel) { return this.$root.find(sel); }

	// header filters, team strip and number links: the same on both pages
	bindBoard($root) {
		this.$root = $root;
		this.bindFilters();
		this.makeDates();
		this.bindTeam();
		this.bindInsights();
	}

	// where a click-through opens: this tab, unless the page says otherwise
	go(url) { frappe.router.push_state(url); }

	// each page adds its own
	showLoading() {}
	readExtra() {}
	resetExtra() {}
	writeExtra() {}

	// ----- Opp Insights click-through -----
	// Any element with oi(...) opens the report with exactly the lines behind its number.
	// Sets are worked out again on the server: get_insight_item_names in review_dashboard.py.
	oi(set, title, o) {
		return ` data-oi="${frappe.utils.escape_html(JSON.stringify({ set, title, ...(o || {}) }))}" role="button" tabindex="0" title="${this.oiHint()}"`;
	}

	// Opportunity ID as a link to its detail in Opp List V3 (new tab, so the review stays as it is)
	oppLink(opp) {
		const esc = frappe.utils.escape_html;
		return `<a class="opp-a" href="/app/opp-list-v3/${encodeURIComponent(opp)}" target="_blank" title="${__("Open in Opp List V3")}">${esc(opp)}</a>`;
	}

	bindInsights() {
		const root = this.$root[0];
		// capture: runs before the row's own click (tab, stage or brand filter on this page)
		const go = (e) => {
			const el = e.target.closest("[data-oi]");
			if (!el || !root.contains(el) || (e.type === "keydown" && e.key !== "Enter")) return;
			e.preventDefault();
			e.stopPropagation();
			this.openInsights(JSON.parse(el.getAttribute("data-oi")));
		};
		root.addEventListener("click", go, true);
		root.addEventListener("keydown", go, true);
	}

	setActiveSidebar() {
		const route = frappe.get_route();
		const baseRoute = route[0]; // this page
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
		const seq = (this._loadSeq = (this._loadSeq || 0) + 1); // a slower, older reply must not replace a newer one
		this.showLoading();
		try {
			if (this._dataKey !== key) {
				const r = await frappe.call({
					method: OPD_API + "get_review_lines",
					args: { from_date: from, to_date: P.e, who: scope },
				});
				if (seq !== this._loadSeq) return;
				this.lines = (r.message && r.message.lines) || [];
				this._dataKey = key;
			}
		} catch (e) {
			if (seq !== this._loadSeq) return;
			this.lines = [];
			this._dataKey = null;
		}
		await this.loadReviews();
		if (seq !== this._loadSeq) return;
		this.renderSections();
	}

	// Lines due in the period, the ones moved out of it, and where the due ones came from
	dueGroups() {
		const P = this.state.P, G = { fresh: [], slip: [], pull: [] };
		const due = this.cur.rows.filter((r) => r.out !== "slip");
		const movedOut = this.cur.rows.filter((r) => r.out === "slip");
		due.forEach((r) => G[r.first < P.s ? "slip" : r.first > P.e ? "pull" : "fresh"].push(r));
		return { due, movedOut, G };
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
		return this.rowsDone(opdE.evalPeriod(this.state.P, this.linesOf(opp)).rows.filter((r) => r.out === "open"));
	}

	// every line answered Yes, or Not sure with what is blocking it
	rowsDone(rows) {
		const st = this.state;
		return rows.every((r) => {
			const k = this.vKey(this.lineKey(r)), v = st.itemV[k];
			return v === "go" || (v === "risk" && !!(st.itemNote[k] || "").trim());
		});
	}

	// verdict keys are per period, so a weekly verdict and a monthly verdict stay separate
	vKey(k) { return `${this.state.P.type}|${this.state.P.s}|${k}`; }
	lineKey(r) { return `${r.it.opp}|${r.it.key}`; }

	// ----- Part 5: load and save verdicts / notes -----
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

	// Multi-select filters: { field of a line: text when nothing is picked }. A page can add its own.
	filterDefs() {
		return { group: __("All item groups"), brand: __("All brands"), terr: __("All territories") };
	}

	noFilters() { return Object.fromEntries(Object.keys(this.filterDefs()).map((k) => [k, []])); }

	// "sp" (Opp Review Report) is left to viewLines(): the team's progress needs everybody's lines
	fLines(all = this.lines || []) {
		const f = this.state.f, keys = Object.keys(f).filter((k) => k !== "sp" && f[k].length);
		return keys.length ? all.filter((l) => keys.every((k) => f[k].includes(l[k] || ""))) : all;
	}

	filterSig() {
		const f = this.state.f;
		return Object.values(f).map((x) => x.join("\u0001")).join("|");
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
		return this.periodName() === "This Week" && !Object.values(f).some((x) => x.length);
	}

	// ---------- URL: /app/<page>?period=Last+Month&brand=Microsoft&terr=Telangana&who=… ----------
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
		st.f = this.noFilters();
		Object.keys(st.f).forEach((k) => (st.f[k] = q.getAll(k)));
		const who = q.get("who");
		if (who) st.who = who;
		this.readExtra(q);
	}

	urlQuery(P) {
		P = P || this.state.P;
		const st = this.state, q = new URLSearchParams(), name = this.periodName(P);
		if (name === "Custom") { q.set("period", "Custom"); q.set("from", P.s); q.set("to", P.e); }
		else if (["Week", "Month", "Quarter", "Year"].includes(name)) { q.set("ptype", P.type); q.set("from", P.s); }
		else if (name !== "This Week") q.set("period", name);
		Object.keys(st.f).forEach((k) => st.f[k].forEach((v) => q.append(k, v)));
		if (this.team && this.team.is_manager && st.who && st.who !== "all") q.set("who", st.who);
		return q;
	}

	syncUrl() {
		const path = this.opts.path;
		if (window.location.pathname !== path) return; // left the page
		const q = this.urlQuery();
		this.writeExtra(q);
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

	// how a filter value is written
	optLabel(key, v) { return v || __("Not set"); }

	renderFilters() {
		const st = this.state, esc = frappe.utils.escape_html;
		const multiText = (k, arr) => (!arr.length ? "" : this.optLabel(k, arr[0]) + (arr.length > 1 ? ` +${arr.length - 1}` : ""));
		const box = (key, val, ph, clearable) => this.$(`[data-rf="${key}"]`)
			.toggleClass("set", !!(clearable && val)).toggleClass("open", this._rfKey === key)
			.html(`<span class="t ${val ? "" : "ph"}">${esc(val || ph)}</span>${clearable && val ? `<span class="x" data-rfx="${key}" title="${__("Clear")}">✕</span>` : "<i>▾</i>"}`);
		// named period ("This Week") or, after ‹ ›, its short name ("W36", "August"); full dates are in the subtitle
		const pn = this.periodName();
		box("period", ["Week", "Month", "Quarter", "Year"].includes(pn) ? st.P.short : __(pn), "", false);
		this.$("[data-rf=period]").attr("title", st.P.label);
		Object.entries(this.filterDefs()).forEach(([k, all]) => box(k, multiText(k, st.f[k]), all, true));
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
			this.state.f = this.noFilters();
			this.resetExtra();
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
		const sel = st.f[key], opts = this.filterOptions(key).map(([v]) => v);
		const txt = (this._rfQ || "").toLowerCase();
		const label = (v) => this.optLabel(key, v);
		const hit = (v) => !txt || label(v).toLowerCase().includes(txt);
		const pinned = this._rfPinned.filter(hit);
		const rows = pinned.concat(opts.filter((v) => hit(v) && !pinned.includes(v)));
		const list = rows.length ? rows.map((v) => {
			const on = sel.includes(v);
			return `<div class="rf-opt ${on ? "sel" : ""}" data-ov="${esc(v)}"><span class="rf-ck">${on ? "✓" : ""}</span><span class="lbl">${esc(label(v))}</span></div>`;
		}).join("") : `<div class="rf-hint">${opts.length ? __("No match") : __("No lines in this period")}</div>`;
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
	viewLines(who, src) {
		who = who || this.state.who;
		const all = this.fLines(src);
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

	// the person being reviewed ("all" = whole team)
	curWho() { return this.state.who; }
	setWho(user) { this.state.who = user; }

	teamStep(d) {
		const q = this.teamQueue(), who = this.curWho();
		if (!q.length) return;
		const pos = q.findIndex((p) => p.user === who);
		const k = who === "all" || pos < 0 ? 0 : Math.max(0, Math.min(q.length - 1, pos + d));
		if (q[k].user === who) return;
		this.setWho(q[k].user);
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
}

Object.assign(window, { OPD_API, OPD_STAGES, OPD_REASON_CATEGORIES, OPD_MON, OPD_MONL, opdP, opdE, opdFmt, ReviewBoard });
})();
