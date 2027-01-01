// =====================================================================
// Opp Review Report: deal list for the closures due in a period
// Laid out like Opp Insights: totals, filter bar, group-by tabs, groups > opportunities > items.
// (moved here from Review Dashboard; styles: opp_review_report.css)
// =====================================================================

{% include "renewal_module/custom_module/page/review_dashboard/review_board.js" %}

frappe.pages['opp-review-report'].on_page_load = function (wrapper) {
	new oppreviewreportpage(wrapper);
};

frappe.pages['opp-review-report'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "opp-review-report");
	ensureoppreviewreportAssets();
	bindoppreviewreportModalCloseHandlers();

	const ensureSupportLayoutLoaded = (cb) => {
		if (typeof DOMPurify === "undefined") {
			frappe.require("https://cdn.jsdelivr.net/npm/dompurify@2.4.0/dist/purify.min.js");
		}
		if (typeof loadSupportLayout === "function") return cb();
		frappe.require(["/assets/renewal_module/js/issue_themes/support_layout2.js"], () => {
			setTimeout(cb, 10);
		});
		frappe.require(["/assets/renewal_module/css/issue_themes/support_theme2.css"]);
	};

	ensureSupportLayoutLoaded(() => {
		loadSupportLayout(pageWrapper, () => {
			if (!frappe.opp_review_report_page || frappe.opp_review_report_page.wrapper !== pageWrapper) {
				frappe.opp_review_report_page = new oppreviewreportpage(pageWrapper);
			}
			frappe.opp_review_report_page.render();
		});
	});
};

function ensureoppreviewreportAssets() {
	if (!document.querySelector('link[data-opp-review-report-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
		link.setAttribute("data-opp-review-report-fonts", "1");
		document.head.appendChild(link);
	}

	if (!document.querySelector('link[data-opp-review-report-tabler-icons="1"]')) {
		const tabler = document.createElement("link");
		tabler.rel = "stylesheet";
		tabler.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css";
		tabler.setAttribute("data-opp-review-report-tabler-icons", "1");
		document.head.appendChild(tabler);
	}
}

let oppreviewreportModalCloseHandlersBound = false;

/**
 * Attaches global click and keyboard (Escape) handlers to close any open
 * Bootstrap modals or Frappe msgprint dialogs that appear on this page.
 * Guards against double-binding with the `oppreviewreportModalCloseHandlersBound` flag.
 */
function bindoppreviewreportModalCloseHandlers() {
	if (oppreviewreportModalCloseHandlersBound) return;
	oppreviewreportModalCloseHandlersBound = true;

	$(document)
		.off("click.msgprintclose")
		.on("click.msgprintclose", ".msgprint-dialog .btn-modal-close, .msgprint-dialog .modal-header .close, .msgprint-dialog .btn-close, .msgprint-dialog [data-dismiss='modal']", function (e) {
			e.preventDefault();
			e.stopPropagation();

			if (frappe.msg_dialog && typeof frappe.msg_dialog.hide === "function") {
				frappe.msg_dialog.hide();
				return;
			}

			const $dialog = $(this).closest(".msgprint-dialog");
			$dialog.remove();
			$(".modal-backdrop").remove();
		});

	$(document)
		.off("click.oppreviewreportModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']")
		.on("click.oppreviewreportModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']", function (e) {
			e.preventDefault();
			e.stopPropagation();
			const $modal = $(this).closest(".modal");
			if ($modal.length && $modal.modal) {
				$modal.modal("hide");
			} else if ($modal.length) {
				$modal.removeClass("show").hide();
			}
			$(".modal-backdrop").remove();
		});

	document.addEventListener("keydown", function (event) {
		if (event.key !== "Escape") return;
		const visibleModal = $(".modal.show:visible, .modal:visible").last();
		if (!visibleModal.length) return;
		if (visibleModal.modal) {
			visibleModal.modal("hide");
		} else {
			visibleModal.removeClass("show").hide();
		}
		$(".modal-backdrop").remove();
	}, true);
}

const ORR_COLORS = ["#3b7ef8", "#1fb17a", "#f5a623", "#e6584f", "#8b5cf6", "#0891b2", "#84cc16"];
const ORR_PAGE_SIZE = 20;
// The tabs above the list: { key: [label, what it lists] }
const ORR_TABS = {
	all: ["All due", "Every opportunity due in this period, discussed or not"],
	todo: ["To discuss", "Open opportunities not fully discussed yet"],
	moved: ["Slipped / moved", "Opportunities whose expected date moved into or out of this period"],
	overdue: ["Date passed", "Still open, the expected date is over and nobody changed it"],
	won: ["Closed Won", "Opportunities won in this period"],
	lost: ["Closed Lost", "Opportunities lost or dead in this period"],
	talks: ["Discussions", "What was answered and agreed in the reviews"],
};
// The Show filter: [heading, { key: label }]: the tabs, then the finer choices Review Dashboard links to. The lines of
// each are set in renderClosures; ORR_SETS has the same rules as the numbers on Review Dashboard.
const ORR_SHOW = [
	["Tabs", Object.fromEntries(Object.entries(ORR_TABS).map(([k, [label]]) => [k, label]))],
	["Expected date", { fresh: "First committed", slip: "Slipped in", pull: "Pulled in", out: "Moved out" }],
	["Open deals", { open: "Open", active: "Won and open", no_stage: "Open, no stage set" }],
	["Commitments", { committed: "Committed", low_trust: "Low trust", commits: "All commits", commits_won: "Commits won", commits_lost: "Commits lost or dead", slipped: "Slipped out" }],
];
const ORR_SETS = {
	won: (r) => r.out === "won",
	open: (r) => r.out === "open",
	lost: (r) => r.out === "lost" || r.out === "dead",
	active: (r) => r.out === "won" || r.out === "open",
	no_stage: (r) => r.out === "open" && !OPD_STAGES.includes(r.it.stage),
	committed: (r) => r.committed && r.slips < 2,
	low_trust: (r) => r.committed && r.slips >= 2,
	commits: (r) => r.committed,
	commits_won: (r) => r.committed && r.out === "won",
	commits_lost: (r) => r.committed && (r.out === "lost" || r.out === "dead"),
	slipped: (r) => r.committed && r.out === "slip",
};

class oppreviewreportpage extends ReviewBoard {
	constructor(wrapper) {
		super(wrapper, { template: "opp_review_report", path: "/app/opp-review-report" });
	}

	bind($root) {
		this.bindBoard($root);
		this.bindClosures();
		this.$("#rvShow").on("change", (e) => this.setShow(e.currentTarget.value));
		this.$("#rvPrev").on("click", () => this.teamStep(-1));
		this.$("#rvNext").on("click", () => this.teamStep(1));
	}

	// Group-by tabs: how each one names a line's group
	groupings() {
		const ns = __("Not set");
		return {
			customer: [__("Customer"), (r) => r.it.cust],
			brand: [__("Brand"), (r) => r.it.brand || ns],
			group: [__("Item Group"), (r) => r.it.group || ns],
			stage: [__("Sales Stage"), (r) => r.it.stage || ns],
			sp: [__("Sales Person"), (r) => r.it.sp_name || ns],
		};
	}

	renderHeader() { this.renderFilters(); }

	renderFilters() {
		super.renderFilters();
		const sp = this.pickedSp(), who = sp.length ? sp.map((u) => this.personName(u)).join(", ") : this.state.who === "all" ? __("Whole team") : this.personName(this.state.who);
		this.$("#hSub").text(`${who} · ${this.state.P.label}`);
	}

	// ----- Sales Person: a multi-select for managers (state.f.sp, "who" in the URL); state.who stays "all" for them -----
	pickedSp() { return this.team && this.team.is_manager ? this.state.f.sp : []; }

	viewLines(who, src) {
		const sp = this.pickedSp();
		if (who || !sp.length) return super.viewLines(who, src);
		return this.fLines(src).filter((l) => sp.includes(l.sp));
	}

	curWho() { const sp = this.pickedSp(); return sp.length === 1 ? sp[0] : "all"; }
	setWho(user) { this.state.f.sp = [user]; }

	optLabel(key, v) { return key === "sp" ? this.personName(v) : super.optLabel(key, v); }

	urlQuery(P) {
		const q = super.urlQuery(P);
		q.delete("sp");
		this.pickedSp().forEach((u) => q.append("who", u));
		return q;
	}

	// Sales Person filter and meeting progress (the full team strip is on Review Dashboard)
	renderTeam() {
		const mgr = !!this.team.is_manager, who = this.curWho();
		this.$("#rvWhoBox").toggle(mgr);
		const q = this.teamQueue(), pos = q.findIndex((p) => p.user === who);
		// shown only when there is a person to go to, and not over a choice of several people
		const step = mgr && this.pickedSp().length < 2;
		this.$("#rvPrev").toggle(step && pos > 0);
		this.$("#rvNext").toggle(step && pos < q.length - 1);
		this.renderProgress();
		if (!mgr) this.$("#nextUp").text("");
	}

	// Totals of the lines due in the period; a value shows the same lines in the list below
	renderCards(due, G) {
		const sum = (rows) => opdFmt.inr(opdE.sum(rows)), out = (...o) => due.filter((r) => o.includes(r.out));
		const won = out("won"), open = out("open"), lost = out("lost", "dead");
		const card = (label, cls, rows, set, val, stages) => `<div class="oi-card"><div class="oi-card-label">${label}</div>
			<div class="oi-card-value num ${cls}"${set && rows.length ? this.oi(set, label, stages ? { stages } : null) : ""}>${val || sum(rows)}</div>
			<div class="oi-card-note">${rows.length} ${rows.length === 1 ? __("line") : __("lines")}</div></div>`;
		this.$("#rvCards").html(
			card(__("Total Due"), "oi-card-selling", due, "due")
			+ card(__("Won"), "oi-card-margin", won, "won", "", ["Closed Won"])
			+ card(__("Open"), "", open, "open")
			+ card(__("Lost / Dead"), "oi-card-orc", lost, "lost", "", ["Closed Lost", "Dead"])
			+ card(__("Slipped In"), "oi-card-buying", G.slip, "slip_in")
			+ card(__("Profit"), "oi-card-net-profit", due, "", opdFmt.inr(due.reduce((s, r) => s + (r.it.profit || 0), 0))));
	}

	showLoading() { this.$("#clo").html(`<div class="empty">${__("Loading…")}</div>`); }

	renderSections() {
		this.cur = opdE.evalPeriod(this.state.P, this.viewLines());
		this.renderTeam();
		this.renderClosures();
	}

	// ----- Filters of this page, next to the shared ones (review_board.js) -----
	filterDefs() {
		return { sp: __("All sales persons"), cust: __("All customers"), stage: __("All stages"), ...super.filterDefs(), type: __("All types") };
	}

	// Every choice of a filter, also those without a line in the period. Those with the most
	// lines due in it (All due) for the chosen people come first, stages in pipeline order.
	filterOptions(key) {
		if (key === "sp") return [...new Set([...this.team.people.map((p) => p.user), ...this.state.f.sp])].map((u) => [u, 0]); // by name
		const sp = this.pickedSp(), n = new Map(), all = (this._options || {})[key] || [];
		const lines = (this.lines || []).filter((l) => !sp.length || sp.includes(l.sp));
		opdE.evalPeriod(this.state.P, lines).rows.filter((r) => r.out !== "slip").forEach((r) => { const v = r.it[key] || ""; n.set(v, (n.get(v) || 0) + 1); });
		[...all, ...lines.map((l) => l[key] || ""), ...this.state.f[key]].forEach((v) => { if (!n.has(v)) n.set(v, 0); });
		const at = (v) => { const i = all.indexOf(v); return i < 0 ? all.length : i; };
		return [...n.entries()].sort((a, b) => (key === "stage" ? at(a[0]) - at(b[0]) : b[1] - a[1]) || String(a[0]).localeCompare(String(b[0])));
	}

	openRf(key) {
		super.openRf(key);
		if (key !== "period" && key !== "sp") this.loadOptions();
	}

	// the full lists, read once when a filter is first opened
	async loadOptions() {
		if (this._options || this._optLoading) return;
		this._optLoading = true;
		try {
			const r = await frappe.call({ method: OPD_API + "get_filter_options" });
			this._options = r.message || {};
			if (this._rfKey && this._rfKey !== "period") this.drawRf(true); // keeps what is typed in the search
		} catch (e) { /* the values of the loaded lines stay listed; tried again on the next open */ }
		this._optLoading = false;
	}

	isDefaultFilters() { return super.isDefaultFilters() && this.state.cloTab === "all" && !this.state.cloFirst; }

	resetExtra() { Object.assign(this.state, { cloTab: "all", cloFirst: null, cloAll: false, cloExpandAll: false, cloOlder: false, cloTalkAll: false }); }

	setShow(key) {
		Object.assign(this.state, { cloTab: key, cloFirst: null, cloAll: false, cloOlder: false, cloTalkAll: false });
		this.renderClosures();
		if (key === "talks" && this._talksOld) this.refreshTalks();
	}

	// a value of the cards shows its lines in the list below
	openInsights(o) { this.setShow({ due: "all", slip_in: "slip" }[o.set] || o.set); }

	oiHint() { return __("Show these lines below"); }

	// Show: which of the period's lines are listed
	renderShow() {
		const st = this.state, esc = frappe.utils.escape_html;
		this.$("#rvShow").toggleClass("set", st.cloTab !== "all").html(ORR_SHOW.map(([g, o]) => `<optgroup label="${esc(__(g))}">${Object.entries(o).map(([k, l]) =>
			`<option value="${k}" ${st.cloTab === k ? "selected" : ""}>${esc(__(l))}</option>`).join("")}</optgroup>`).join(""));
		this.$("#rfReset").prop("disabled", this.isDefaultFilters());
	}

	// ----- URL: Show, "first promised for", group by, as sent by Review Dashboard -----
	readExtra(q) {
		const show = q.get("show"), from = q.get("ffrom"), to = q.get("fto");
		Object.assign(this.state, {
			cloTab: ORR_SHOW.some(([, o]) => Object.keys(o).includes(show)) ? show : "all",
			cloFirst: from && to ? [from, to] : null, cloAll: false, cloExpandAll: q.has("open"), cloOlder: q.has("older"), cloTalkAll: q.has("periods"),
		});
		this.state.who = "all";
		this.state.f.sp = [...new Set(q.getAll("who"))].filter((u) => u && u !== "all");
		this.state.cloBy = this.groupings()[q.get("by")] ? q.get("by") : "customer";
		this.state.cloOpen.clear();
		this.state.grpOpen.clear();
	}

	writeExtra(q) {
		const st = this.state;
		if (st.cloTab !== "all") q.set("show", st.cloTab);
		if (st.cloFirst) { q.set("ffrom", st.cloFirst[0]); q.set("fto", st.cloFirst[1]); }
		if (st.cloBy !== "customer") q.set("by", st.cloBy);
		if (st.cloExpandAll) q.set("open", 1);
		if (this.isOlder()) q.set("older", 1);
		if (st.cloTab === "talks" && st.cloTalkAll) q.set("periods", "all");
	}

	// still open today with an expected date before today (in a past period the line may have moved or closed since)
	datePassed(r) {
		const today = opdE.today(), now = opdE.stateAt(r.it, today, false);
		return !now.closed && now.exp === r.exp && now.exp < today;
	}

	// ----- Date passed: open deals from before the period, listed on their own side of a switch -----
	olderCut() { const s = this.state.P.s, t = opdE.today(); return s < t ? s : t; }

	// read when the tab is first shown, and again for another period or person
	async loadOlder() {
		const before = this.olderCut(), who = this.team.is_manager ? "all" : this.state.who, key = `${before}|${who}`;
		if (this._older && this._older.key === key) return;
		const o = (this._older = { key, lines: null, err: false });
		try {
			const r = await frappe.call({ method: OPD_API + "get_older_open_lines", args: { before, who } });
			o.lines = (r.message && r.message.lines) || [];
		} catch (e) { o.err = true; }
		if (this._older === o && this.state.cloTab === "overdue") this.keepCursor(() => this.renderClosures());
	}

	// the older lines as review rows, for the chosen person and filters; reviewed for the selected period like the rest
	olderRows() {
		const today = opdE.today(), g = opdE.granOf(this.state.P), cut = this.olderCut(), listed = new Set(this.cur.rows.map((r) => r.it.key));
		return this.viewLines(null, (this._older && this._older.lines) || []).map((l) => {
			const now = opdE.stateAt(l, today, false);
			if (!now || now.closed || now.exp >= cut || listed.has(l.key)) return null;
			return { it: l, committed: false, added: false, out: "open", exp: now.exp, closed: null, slips: opdE.slipsOf(l, today, g), first: l.log[0][2], commitDate: null };
		}).filter(Boolean);
	}

	// ----- Saved discussions: the Discussions tab, and the earlier ones inside a deal -----
	async loadReviews() { await Promise.all([super.loadReviews(), this.loadTalks()]); }

	async loadTalks() {
		try {
			const r = await frappe.call({ method: OPD_API + "get_discussions", args: { who: this.team.is_manager ? "all" : this.state.who } });
			this._talks = r.message || [];
			this._talksErr = this._talksOld = false;
		} catch (e) { this._talksErr = true; }
	}

	// an answer or note was saved here: read the list again, now or when its tab is opened
	async refreshTalks() {
		this._talksOld = true;
		if (this.state.cloTab !== "talks") return;
		await this.loadTalks();
		if (this.state.cloTab === "talks") this.renderClosures();
	}

	// for the chosen people and filters; of reviews that touch the selected period, or of all periods
	talkRows(every) {
		const P = this.state.P, f = this.state.f, sp = this.pickedSp(), keys = Object.keys(f).filter((k) => k !== "sp" && f[k].length);
		return (this._talks || []).filter((t) => (!sp.length || sp.includes(t.sp)) && (every || (t.start <= P.e && (t.end || t.start) >= P.s))
			&& keys.every((k) => [].concat(t[k]).some((v) => f[k].includes(v))));
	}

	talkPeriod(t) {
		if (!["week", "month", "quarter", "year"].includes(t.ptype)) return `${opdP.fmt(t.start)} – ${opdP.fmtY(t.end || t.start)}`;
		const p = opdP.periodFor(t.ptype, t.start);
		return t.ptype === "week" ? `${p.short} · ${opdP.fmt(p.s)} – ${opdP.fmtY(p.e)}` : t.ptype === "month" ? p.label : p.short;
	}

	talkAnswer(t) {
		const a = { go: ["t-high", __("Yes")], risk: ["t-med", __("Not sure")], drop: ["t-low", __("No")] }[t.answer];
		return a ? `<span class="tag ${a[0]}">${a[1]}</span>` : `<span class="c-mute">—</span>`;
	}

	talkOn(t) { return opdP.fmtY(t.on.slice(0, 10)); }

	renderTalks(SETS) {
		const st = this.state, esc = frappe.utils.escape_html, now = this.talkRows(), all = this.talkRows(true), rows = st.cloTalkAll ? all : now;
		const shown = st.cloAll ? rows : rows.slice(0, ORR_PAGE_SIZE), dash = `<span class="c-mute">—</span>`;
		const btn = (k, label, n, on) => `<button type="button" data-talks="${k}" aria-pressed="${on}" class="${on ? "on" : ""}">${label} <b class="num">${n}</b></button>`;
		this.$("#rvSum").text(`${rows.length} ${rows.length === 1 ? __("discussion") : __("discussions")}`);
		this.$("#clo").html(`${this.tabsHtml(SETS, rows.length ? `<button type="button" class="oi-load-more-btn rv-exp" data-talks="xlsx"><i class="ti ti-download"></i> ${__("Download Excel")}</button>` : "")}
			<div class="rv-older-bar"><div class="rv-older">${btn("now", esc(st.P.short), now.length, !st.cloTalkAll)}${btn("all", __("All periods"), all.length, !!st.cloTalkAll)}</div></div>
			<p class="rv-set-note">${__(ORR_TABS.talks[1])} · ${__("latest first")}</p>
			${this._talksErr ? `<div class="oi-groups"><div class="oi-empty">${__("Could not load the discussions.")} <button type="button" class="rv-older-a" data-talks="retry">${__("Try again")}</button></div></div>`
			: !rows.length ? `<div class="oi-groups"><div class="oi-empty">${st.cloTalkAll ? __("No discussions saved yet.") : __("No discussions saved for {0}.", [esc(st.P.short)])}</div></div>`
				: `<div class="tk-box"><table class="omd-drill-table tk-tbl"><thead><tr><th>${__("Reviewed")}</th><th>${__("Customer / Item")}</th><th>${__("Sales Person")}</th><th>${__("Answer")}</th><th>${__("Blocker / Reason")}</th><th>${__("Next follow-up")}</th></tr></thead><tbody>
				${shown.map((t) => `<tr>
					<td><b class="num">${this.talkOn(t)}</b><small>${__("by {0}", [esc(t.by)])}</small><small>${__("for {0}", [esc(this.talkPeriod(t))])}</small></td>
					<td><b>${esc(t.cust)}</b><small>${esc(t.item || __("Whole deal"))}${t.amt ? ` · <span class="num">${opdFmt.inr(t.amt)}</span>` : ""}</small><small>${this.oppLink(t.opp)}</small></td>
					<td>${esc(t.sp_name || "")}</td>
					<td>${this.talkAnswer(t)}</td>
					<td class="tk-txt ${t.note ? "" : "tk-none"}" data-l="${__("Blocker / Reason")}">${t.note ? esc(t.note) : dash}</td>
					<td class="tk-txt ${t.next ? "" : "tk-none"}" data-l="${__("Next follow-up")}">${t.next ? esc(t.next) : dash}</td></tr>`).join("")}</tbody></table></div>`}
			${rows.length ? `<div class="oi-pagination"><span>${__("Showing {0} of {1}", [shown.length, rows.length])}</span>
				${rows.length > ORR_PAGE_SIZE ? `<button type="button" class="oi-load-more-btn" id="cloMore">${st.cloAll ? __("Show fewer") : __("Show all")}</button>` : ""}</div>` : ""}`);
	}

	// inside an open deal: what was said in its other reviews (this period's own answers are in the table when it is still open)
	historyHtml(opp, isOpen) {
		const P = this.state.P, esc = frappe.utils.escape_html, m = new Map();
		(this._talks || []).filter((t) => t.opp === opp && !(isOpen && t.ptype === P.type && t.start === P.s)).forEach((t) => {
			const k = `${t.ptype}|${t.start}`;
			if (!m.has(k)) m.set(k, []);
			m.get(k).push(t);
		});
		if (!m.size) return "";
		const talks = [...m.values()], every = this.state.histAll.has(opp), list = every ? talks : talks.slice(0, 3);
		return `<div class="tk-hist"><div class="dsc-h"><b>${__("Earlier discussions")}</b>${talks.length > 3 ? `<button type="button" class="rv-older-a" data-hist="${esc(opp)}">${every ? __("Show fewer") : __("Show all {0}", [talks.length])}</button>` : ""}</div>
			${list.map((ts) => `<div class="tk-h"><div class="tk-h-p"><b>${esc(this.talkPeriod(ts[0]))}</b><small>${this.talkOn(ts[0])} · ${esc(ts[0].by)}</small></div>
				<div class="tk-h-b">${ts.filter((t) => t.answer || t.note).map((t) => `<p>${this.talkAnswer(t)} <span>${esc(t.item)}</span>${t.note ? ` <em>${esc(t.note)}</em>` : ""}</p>`).join("")}
				${ts[0].next ? `<p><b>${__("Next follow-up")}:</b> ${esc(ts[0].next)}</p>` : ""}</div></div>`).join("")}</div>`;
	}

	// the tabs above the list, each with its number of deals; right: the button at the end of the row
	tabsHtml(SETS, right) {
		const st = this.state;
		return `<div class="rv-sets">${Object.entries(ORR_TABS).map(([k, [l, tip]]) => `<button type="button" data-tab="${k}" title="${__(tip)}" aria-pressed="${st.cloTab === k}" class="rv-set rv-set-${k} ${st.cloTab === k ? "on" : ""}">${__(l)} <b class="num">${k === "talks" ? new Set(this.talkRows().map((t) => t.opp)).size : opdE.deals(SETS[k])}</b></button>`).join("")}${right}</div>`;
	}

	// Date passed shows either the period's own lines or the older ones
	isOlder() { return this.state.cloTab === "overdue" && this.state.cloOlder; }

	// the rows being reviewed, and the open ones of a deal among them
	listRows() { return this.isOlder() ? this._olderRows : this.cur.rows; }
	openRows(opp) { return this.listRows().filter((r) => r.it.opp === opp && r.out === "open"); }
	listDone(opp) { return this.isOlder() ? this.rowsDone(this.openRows(opp)) : this.dealDone(opp); }

	// the switch inside Date passed
	olderSwitch(SETS) {
		const o = this._older, on = this.isOlder(), n = opdE.deals(this._olderRows);
		const btn = (k, label, count) => `<button type="button" data-older="${k}" aria-pressed="${on === (k === "old")}" class="${on === (k === "old") ? "on" : ""}">${label} <b class="num">${count}</b></button>`;
		return `<div class="rv-older">${btn("now", __("Due in {0}", [frappe.utils.escape_html(this.state.P.short)]), opdE.deals(SETS.overdue))}${btn("old", __("Older"), o && o.lines ? n : "…")}</div>
			${o && o.err ? `<button type="button" class="rv-older-a" data-older="retry">${__("Could not load older deals. Try again")}</button>` : ""}`;
	}

	renderClosures() {
		const P = this.state.P, { due, movedOut, G } = this.dueGroups();
		this.renderCards(due, G);
		// every choice of the Show filter
		const openDue = due.filter((r) => r.out === "open");
		const SETS = { all: due, todo: openDue.filter((r) => !this.dealDone(r.it.opp)), fresh: G.fresh, slip: G.slip, pull: G.pull, out: movedOut,
			moved: [...G.slip, ...G.pull, ...movedOut], overdue: openDue.filter((r) => this.datePassed(r)) };
		Object.entries(ORR_SETS).forEach(([k, test]) => (SETS[k] = this.cur.rows.filter(test)));
		this.renderShow();
		this.$("#rvTitle").text(`${this.state.cloTab === "talks" ? __("Discussions") : __("Closures due")} · ${P.short}`);
		if (this.state.cloTab === "talks") {
			this.renderTalks(SETS);
			this.syncUrl();
			return;
		}
		this._olderRows = this.state.cloTab === "overdue" ? this.olderRows() : [];
		const first = this.state.cloFirst, sel = this.isOlder() ? this._olderRows : SETS[this.state.cloTab].filter((r) => !first || (r.first >= first[0] && r.first <= first[1]));
		this.$("#rvSum").text(`${sel.length} ${sel.length === 1 ? __("line") : __("lines")} · ${opdFmt.inr(opdE.sum(sel))}`); // the lines listed
		this.renderClosureList(sel, SETS); // also without lines: the tabs lead to the older deals
		if (this.state.cloTab === "overdue") this.loadOlder();
		this.syncUrl();
	}

	// ----- Part 4 + 14: Closures due deal list (tabs, expandable lines, per-line answers, move dates) -----
	bindClosures() {
		Object.assign(this.state, {
			cloTab: "all", cloAll: false, cloOpen: new Set(), cloExpandAll: false, cloOlder: false,
			cloFirst: null, mv: {}, cloBy: "customer", grpOpen: new Set(), cloTalkAll: false, histAll: new Set(),
		});
		const $c = this.$("#clo");
		const deny = () => frappe.show_alert({ message: __("Only sales managers can record answers."), indicator: "orange" });

		// deal note: next follow-up
		$c.on("input", "[data-nopp]", (e) => {
			const opp = $(e.currentTarget).data("nopp"), val = e.currentTarget.value;
			this.state.note[this.vKey(opp)] = val;
			if (!this.canReview()) return;
			const $s = $(e.currentTarget).closest(".dsc-step").find(".dsc-save").removeClass("bad").text(__("Saving…"));
			this.later("n|" + opp, async () => {
				const ok = await this.saveReview(opp, "", undefined, val);
				if (this.state.note[this.vKey(opp)] === val) $s.toggleClass("bad", !ok).text(ok ? __("Saved ✓") : __("Not saved"));
			});
		});
		// "Not sure" line: what is blocking it (required)
		$c.on("input", "[data-inote]", (e) => {
			const lk = String($(e.currentTarget).data("inote")), val = e.currentTarget.value, [opp, row] = lk.split("|");
			this.state.itemNote[this.vKey(lk)] = val;
			$(e.currentTarget).toggleClass("need", !val.trim());
			if (!this.canReview()) return;
			this.later("i|" + lk, () => { this.saveReview(opp, row, undefined, val); this.renderTeam(); this.keepCursor(() => this.renderClosures()); });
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

		$c.on("keydown", "[data-copp], [data-grp]", (e) => {
			if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); $(e.currentTarget).trigger("click"); }
		});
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
				// only the lines listed under this group: a deal can sit in two brands or stages
				const shown = this._dealLines.get(`${sa.parent().data("agrp")}|${opp}`) || new Set();
				this.openRows(opp).filter((r) => shown.has(r.it.key)).forEach((r) => {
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
			// cancel "Not sure": the line goes back to not answered, and its blocker text is removed
			const nc = $t.closest("[data-incancel]");
			if (nc.length) {
				const lk = String(nc.data("incancel")), k = this.vKey(lk), [opp, row] = lk.split("|");
				clearTimeout((this._timers || {})["i|" + lk]); // typing that is not saved yet
				delete st.itemV[k];
				delete st.itemNote[k];
				this.renderClosures();
				this.renderTeam();
				this.saveReview(opp, row, "", "");
				return;
			}
			const mc = $t.closest("[data-mvcancel]");
			if (mc.length) {
				const opp = mc.data("mvcancel");
				this.openRows(opp).filter((r) => st.itemV[this.vKey(this.lineKey(r))] === "drop").forEach((r) => {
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
			if ($t.closest("#cloFirstX").length) { st.cloFirst = null; this.renderClosures(); return; }
			if ($t.closest("#cloExp").length) { st.cloExpandAll = !st.cloExpandAll; st.cloOpen.clear(); st.grpOpen.clear(); this.renderClosures(); return; }
			const by = $t.closest("[data-by]");
			if (by.length) {
				Object.assign(st, { cloBy: by.data("by"), cloAll: false });
				st.grpOpen.clear(); st.cloOpen.clear();
				this.renderClosures(); return;
			}
			// a whole row opens and closes, except its links and buttons
			const row = $t.closest("[data-copp], [data-grp]");
			if (row.length && !$t.closest("a, .setall").length) {
				if (st.cloExpandAll) { // from "all open" to one closed
					st.cloExpandAll = false;
					this.$("#clo [data-grp]").each((_, el) => st.grpOpen.add(el.getAttribute("data-grp")));
					this.listRows().forEach((r) => st.cloOpen.add(r.it.opp));
				}
				const isGrp = row.is("[data-grp]"), set = isGrp ? st.grpOpen : st.cloOpen, k = row.attr(isGrp ? "data-grp" : "data-copp");
				set.has(k) ? set.delete(k) : set.add(k);
				this.renderClosures(); return;
			}
			const older = $t.closest("[data-older]").data("older");
			if (older) {
				if (older === "retry") this._older = null;
				else Object.assign(st, { cloOlder: older === "old", cloAll: false });
				this.renderClosures();
				return;
			}
			const hist = $t.closest("[data-hist]").attr("data-hist");
			if (hist) {
				st.histAll.has(hist) ? st.histAll.delete(hist) : st.histAll.add(hist);
				this.renderClosures(); return;
			}
			const tk = $t.closest("[data-talks]").data("talks");
			if (tk === "xlsx") {
				open_url_post("/api/method/" + OPD_API + "download_discussions", { ids: this.talkRows(st.cloTalkAll).map((t) => t.id) });
				return;
			}
			if (tk === "retry") { this.refreshTalks(); return; }
			if (tk) { Object.assign(st, { cloTalkAll: tk === "all", cloAll: false }); this.renderClosures(); return; }
			const tab = $t.closest("[data-tab]");
			if (tab.length) this.setShow(tab.data("tab"));
		});
	}

	// run once typing stops; every deal or line has its own timer, so a quick second note does not drop the first
	later(key, fn) {
		const t = this._timers || (this._timers = {});
		clearTimeout(t[key]);
		t[key] = setTimeout(fn, 800);
	}

	// redraw without throwing the user out of the note they are typing in
	keepCursor(draw) {
		const el = document.activeElement, attr = el && ["data-inote", "data-nopp"].find((a) => el.hasAttribute(a));
		const val = attr && el.getAttribute(attr), pos = attr && el.selectionStart;
		draw();
		const $n = attr ? this.$(`#clo [${attr}]`).filter((_, x) => x.getAttribute(attr) === val) : $();
		if ($n.length) { $n[0].focus({ preventScroll: true }); $n[0].setSelectionRange(pos, pos); }
	}

	// move-date panel state for one deal in this period
	mvOf(opp) {
		const k = this.vKey(opp);
		return this.state.mv[k] || (this.state.mv[k] = { dates: {}, cat: "", det: "", err: "", busy: false });
	}

	async moveDates(opp) {
		const st = this.state, P = st.P, m = this.mvOf(opp);
		const rows = this.openRows(opp).filter((r) => st.itemV[this.vKey(this.lineKey(r))] === "drop");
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
			this._dataKey = this._older = null;
			await this.loadData();
		} catch (e) {
			m.busy = false;
			m.err = __("Could not move the dates. Check the message and try again.");
			this.renderClosures();
		}
	}

	// sel: the lines to list; SETS: the lines of every Show choice (counts on the quick buttons)
	renderClosureList(sel, SETS) {
		const P = this.state.P, gw = this.cur.g, st = this.state, L = (n) => opdFmt.inr(n), esc = frappe.utils.escape_html;
		const STAGES = OPD_STAGES, canRev = this.canReview();
		const IV = { go: __("Yes"), risk: __("Not sure"), drop: __("No") };
		const ivOf = (r) => st.itemV[this.vKey(this.lineKey(r))] || "";
		const showLabel = Object.assign({}, ...ORR_SHOW.map(([, o]) => o))[st.cloTab];
		const older = this.isOlder(), late = (r) => opdP.diffDays(r.exp, opdE.today());
		const day = older ? (d) => opdP.fmtY(d) : (d) => opdP.fmt(d); // older dates can be years back: say which year
		const pName = (p) => older && ["week", "month"].includes(p.type) ? `${p.short} ${p.s.slice(0, 4)}` : p.short;
		const tabNote = older ? __("Still open, due before {0}. Your answers are saved for the {1} review", [opdP.fmtY(this.olderCut()), esc(P.short)]) : ORR_TABS[st.cloTab] ? __(ORR_TABS[st.cloTab][1]) : __("Showing: {0}", [__(showLabel)]); // a finer choice of Show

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
		const dealsOf = (rows) => groupRows(rows).map((gr) => {
			const first = gr.rows.map((r) => r.first).sort()[0], fq = opdP.periodFor(gw, first);
			const ends = gr.rows.map((r) => (r.closed ? r.closed.on : r.exp)).sort();
			const c = { won: 0, open: 0, lost: 0, slip: 0 };
			gr.rows.forEach((r) => { c[r.out === "dead" ? "lost" : r.out]++; });
			return { ...gr, first, fq, ends, c, src: first < P.s ? "slip" : first > P.e ? "pull" : "fresh" };
		}).sort((a, b) => (a.first < b.first ? -1 : a.first > b.first ? 1 : 0) || b.amt - a.amt);

		const stTxt = (d) => {
			const n = d.rows.length, parts = [];
			if (d.c.won) parts.push(`<span class="st"><i style="background:var(--good)"></i>${n > 1 ? d.c.won + " " + __("won") : __("Won")}</span>`);
			if (d.c.open) parts.push(`<span class="st"><i style="background:var(--muted)"></i>${n > 1 ? d.c.open + " " + __("open") : __("Open")}</span>`);
			if (d.c.lost) parts.push(`<span class="st"><i style="background:var(--bad)"></i>${n > 1 ? d.c.lost + " " + __("lost") : __("Lost")}</span>`);
			if (d.c.slip) parts.push(`<span class="st"><i style="background:var(--warn)"></i>${n > 1 ? d.c.slip + " " + __("moved out") : __("Moved out")}</span>`);
			return parts.join("");
		};
		const srcTag = (d) => `<span class="tag ${d.src === "slip" ? "t-in" : d.src === "pull" ? "t-add" : "t-high"}">${esc(pName(d.fq))}</span>`;
		const slipTxt = (n) => n ? ` <span class="${n >= 2 ? "c-bad" : "c-warn"}" style="font-size:12px">${n} ${n > 1 ? __("slips") : __("slip")}</span>` : "";
		const stageName = (s) => s === "POC/Demos/Webinar/Session" ? "POC / Demos" : s;
		const stageTag = (d) => {
			const ix = d.rows.filter((r) => r.out === "open").map((r) => STAGES.indexOf(r.it.stage)).filter((i) => i >= 0);
			if (!ix.length) return "";
			const m = Math.min(...ix);
			return m <= 2 ? `<span class="tag t-low">${__("At")} ${esc(stageName(STAGES[m]))}</span>` : m === 3 ? `<span class="tag t-med">${__("At Proposal")}</span>` : "";
		};
		const ord = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th"));

		// deal row: how far the discussion is
		const openOf = (d) => this.openRows(d.opp); // also lines listed under another group
		const dsum = (d, isOp) => {
			const op = openOf(d);
			if (!d.c.open) return '<span class="c-mute">—</span>';
			const n = op.length, c = { go: 0, risk: 0, drop: 0 };
			op.forEach((r) => { if (ivOf(r)) c[ivOf(r)]++; });
			const got = c.go + c.risk + c.drop, done = this.listDone(d.opp);
			const state = done ? `<span class="ds ds-go">✓ ${__("Discussed")}</span>`
				: !got ? `<span class="ds ds-left">${__("Not discussed")}</span>`
					: got < n ? `<span class="ds ds-risk">${__("{0} of {1} lines answered", [got, n])}</span>`
						: `<span class="ds ds-risk">${c.drop ? __("Move the date to finish") : __("Say what is blocking it")}</span>`;
			const parts = [c.go ? `${c.go} ${__("yes")}` : "", c.risk ? `${c.risk} ${__("not sure")}` : "", c.drop ? `${c.drop} ${__("no")}` : ""].filter(Boolean).join(" · ");
			return `<div class="dsum">${state}${parts ? `<small>${parts}</small>` : ""}</div>${isOp ? "" : `<button type="button" class="dsc-open ${canRev && !done ? "main" : ""}">${canRev && !done ? __("Discuss") : __("View discussion")} ›</button>`}`;
		};
		// one line: Yes / Not sure / No
		const lvb = (r) => {
			if (r.out !== "open") return "";
			const v = ivOf(r);
			if (!canRev) return v ? `<span class="tag ${v === "go" ? "t-high" : v === "risk" ? "t-med" : "t-low"}">${IV[v]}</span>` : `<span class="c-mute">${__("Not answered yet")}</span>`;
			return `<div class="lb lb3" data-ilk="${esc(this.lineKey(r))}">${["go", "risk", "drop"].map((k) => `<button type="button" data-iv="${k}" class="${v === k ? "on" : ""}" aria-pressed="${v === k}">${v === k ? "✓ " : ""}${IV[k]}</button>`).join("")}</div>`;
		};
		// lines answered No: new date per line + one reason
		const mvPanel = (d) => {
			if (!canRev) return "";
			// every No line of the deal, also one listed under another group: they are saved together
			const drops = openOf(d).filter((r) => ivOf(r) === "drop").sort((a, b) => a.it.row - b.it.row);
			if (!drops.length) return "";
			const m = this.mvOf(d.opp), n = drops.length, minD = opdP.addDays(P.e, 1);
			const rowsH = drops.map((r) => {
				const val = m.dates[r.it.key] || "", push = r.slips + 1;
				let hint;
				if (!val) hint = `<em class="bad">${__("Pick a date")}</em>`;
				else if (val <= P.e) hint = `<em class="bad">${__("Still in {0}. Pick a date after {1}", [esc(P.short), opdP.fmt(P.e)])}</em>`;
				else { const q = opdP.periodFor(gw, val); hint = `<em>${esc(q.short)} · ${opdP.fmt(q.s)} – ${opdP.fmt(q.e)}</em>`; }
				return `<tr><td><b>${esc(r.it.item)}</b><span class="${push >= 3 ? "bad" : ""}">${__("{0} push", [ord(push)])}${push >= 3 ? " · " + __("will show as low trust") : ""}</span></td>
					<td class="num">${day(r.exp)}</td>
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

		const itemsBlock = (d, gk) => {
			const rows = [...d.rows].sort((a, b) => a.it.row - b.it.row);
			const trail = (r) => {
				const ps = [];
				r.it.log.filter((l) => (l[0] === "Created" || l[0] === "Date Change") && l[4] <= (older ? opdE.today() : this.cur.endRef))
					.forEach((l) => { const q = pName(opdP.periodFor(gw, l[2])); if (ps[ps.length - 1] !== q) ps.push(q); });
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
				const noteRow = iv === "risk" && !canRev ? (note ? `<tr class="ir ir-note lv-risk"><td colspan="8"><div class="inote"><small>${__("What is blocking it")}</small><span>${esc(note)}</span></div></td></tr>` : "") : iv === "risk" ? `<tr class="ir ir-note lv-risk"><td colspan="8"><div class="inote">
					<small>${__("Not sure · what is blocking it?")} <i>*</i></small>
					<input type="text" data-inote="${esc(lk)}" class="${note.trim() ? "" : "need"}" value="${esc(note)}" placeholder="${__("What is pending, and who follows up")}">
					<button type="button" class="mv-cancel" data-incancel="${esc(lk)}">${__("Cancel")}</button></div></td></tr>` : "";
				return `<tr class="ir ${iv ? "lv-" + iv : ""}">
					<td><div>${esc(r.it.item)}</div><div class="omd-item-badges">
						${r.it.brand ? `<span class="omd-badge omd-badge-brand">${esc(r.it.brand)}</span>` : ""}
						${r.it.group ? `<span class="omd-badge omd-badge-forecast">${esc(r.it.group)}</span>` : ""}
						${r.it.type ? `<span class="omd-badge omd-badge-opptype">${esc(r.it.type)}</span>` : ""}</div></td>
					<td>${r.it.stage ? `<span class="tag ${stCls(r.it.stage)}">${esc(stageName(r.it.stage))}</span>` : ""}</td>
					<td><div class="trw">${trailHtml(r)}</div></td>
					<td class="num">${day(r.closed ? r.closed.on : r.exp)}</td>
					<td><span class="st"><i style="background:${stC[r.out]}"></i>${outLabel[r.out]}</span></td>
					<td class="r num">${L(r.it.amt)}</td><td class="r num c-good">${r.it.profit == null ? "—" : L(r.it.profit)}</td>
					${d.c.open ? `<td>${lvb(r)}</td>` : ""}</tr>${noteRow}`;
			}).join("");
			const mv = mvPanel(d), foot = mv ? `<tr class="ir-foot"><td colspan="8">${mv}</td></tr>` : "";
			const table = `<table class="omd-drill-table clo-tbl"><thead><tr><th>${__("Item")}</th><th>${__("Stage")}</th><th>${__("Promised for")}</th><th>${__("Expected")}</th><th>${__("Status")}</th><th class="r">${__("Amount")}</th><th class="r">${__("Profit")}</th>${d.c.open ? `<th>${canRev ? __("Your answer") : __("Manager's answer")}</th>` : ""}</tr></thead>
				<tbody>${lineRows}${foot}</tbody></table>`;
			if (!d.c.open) return table + this.historyHtml(d.opp, false); // nothing left to discuss
			// the discussion: what the answers mean, an answer per line, the next follow-up
			const note = st.note[this.vKey(d.opp)] || "";
			const all = canRev && d.c.open > 1 ? `<div class="setall" data-aopp="${esc(d.opp)}" data-agrp="${esc(gk)}"><span>${__("Same answer for all {0} lines:", [d.c.open])}</span>${["go", "risk", "drop"].map((k) => `<button type="button" data-all="${k}">${IV[k]}</button>`).join("")}</div>` : "";
			const mean = { go: __("closes in {0}", [esc(P.short)]), risk: canRev ? __("write what is blocking it") : __("something is blocking it"), drop: canRev ? __("pick a new date and reason") : __("will not close in {0}", [esc(P.short)]) };
			const key = `<p class="dsc-key">${[["go", "good"], ["risk", "warn"], ["drop", "bad"]].map(([k, c]) => `<span><b class="c-${c}">${IV[k]}</b> ${mean[k]}</span>`).join("")}</p>`;
			return `<div class="dsc">
				<section class="dsc-step"><div class="dsc-h">${key}${all}</div><div class="dsc-tbl">${table}</div></section>
				<section class="dsc-step"><div class="dsc-h"><b>${__("Next follow-up")}</b><small>${__("What to do, who will do it, and by when")}</small>${canRev ? `<span class="dsc-save" aria-live="polite"></span>` : ""}</div>${canRev
				? `<textarea data-nopp="${esc(d.opp)}" rows="2" aria-label="${__("Next follow-up")}" placeholder="${__("Example: Geetha to give the demo by 6 Jan")}">${esc(note)}</textarea>`
				: `<p class="dsc-note ${note ? "" : "c-mute"}">${note ? esc(note) : __("Nothing written yet")}</p>`}</section></div>${this.historyHtml(d.opp, true)}`;
		};

		const stat = (label, val, cls) => `<span class="omd-dg-amt omd-dg-stat ${cls}"><span class="omd-dg-stat-label">${label}</span><span class="num">${val}</span></span>`;
		const stats = (g) => stat(__("Lines"), g.rows.length, "omd-dg-amt-qty") + stat(__("Amount"), L(g.amt), "omd-dg-amt-selling") + stat(__("Profit"), g.profit == null ? "—" : L(g.profit), "omd-dg-amt-profit");
		const spHtml = (rows) => {
			const n = [...new Set(rows.map((r) => r.it.sp_name))];
			return `<span class="omd-sp" title="${esc(n.join(", "))}"><i class="ti ti-user"></i><span class="omd-sp-name">${esc(n[0] || "")}</span>${n.length > 1 ? `<span class="omd-sp-more">+${n.length - 1}</span>` : ""}</span>`;
		};

		// groups for the chosen tab, biggest amount first
		const BY = this.groupings(), nameOf = BY[st.cloBy][1], gm = new Map();
		sel.forEach((r) => { const k = nameOf(r); if (!gm.has(k)) gm.set(k, []); gm.get(k).push(r); });
		const groups = [...gm.entries()].map(([name, rows]) => ({
			name, rows, amt: opdE.sum(rows), deals: opdE.deals(rows),
			profit: rows.some((r) => r.it.profit != null) ? rows.reduce((s, r) => s + (r.it.profit || 0), 0) : null,
		})).sort((a, b) => b.amt - a.amt);
		const maxAmt = Math.max(...groups.map((g) => g.amt), 1);
		const shown = st.cloAll ? groups : groups.slice(0, ORR_PAGE_SIZE);
		this._dealLines = new Map();

		const dealHtml = (d, gk, manySp) => {
			this._dealLines.set(`${gk}|${d.opp}`, new Set(d.rows.map((r) => r.it.key)));
			const op = st.cloExpandAll || st.cloOpen.has(d.opp), openRows = d.rows.filter((r) => r.out === "open"), isOpen = openRows.length > 0;
			const dropA = opdE.sum(openRows.filter((r) => ivOf(r) === "drop"));
			const ends = day(d.ends[0]) + (d.ends[0] === d.ends[d.ends.length - 1] ? "" : " – " + day(d.ends[d.ends.length - 1]));
			const items = d.rows[0].it.item + (d.rows.length > 1 ? ` +${d.rows.length - 1}` : "");
			return `<div class="omd-dg-opp ${isOpen && d.slips >= 2 ? "low" : ""}">
				<div class="omd-dg-opp-row omd-dg-opp-row-stats" data-copp="${esc(d.opp)}" role="button" tabindex="0" aria-expanded="${op}">
					<span class="omd-dg-chevron-sm">${op ? "▾" : "▸"}</span>
					<span class="omd-dg-opp-text">
						<span class="omd-dg-opp-subject-main">${esc(st.cloBy === "customer" ? items : d.cust)}</span>
						<span class="omd-dg-opp-id-sub">${this.oppLink(d.opp)}</span>
						<span class="rv-tags">${st.cloTab === "overdue" ? `<span class="tag t-low">${__("{0} days late", [late({ exp: d.ends[0] })])}</span>` : ""}${isOpen ? stageTag(d) : ""}${openRows.some((r) => r.added) ? `<span class="tag t-add"title="${__("Moved into this period after it started")}">${__("Added later")}</span>` : ""}</span>
					</span>
					<span class="rv-cell rv-from"><span class="omd-dg-stat-label">${__("Promised for")}</span><span>${srcTag(d)}${slipTxt(d.slips)}</span></span>
					<span class="rv-cell rv-date"><span class="omd-dg-stat-label">${__("Expected")}</span><span class="num">${ends}</span></span>
					<span class="rv-cell rv-stat"><span class="omd-dg-stat-label">${__("Status")}</span><span class="clo-st">${stTxt(d)}</span></span>
					<span class="rv-cell rv-ans">${dsum(d, op)}</span>
					${manySp ? spHtml(d.rows) : ""}
					${stats(d)}
				</div>
				${dropA ? `<div class="rv-drop">${L(dropA)} ${__("not closing")}</div>` : ""}
				${op ? `<div class="omd-dg-items">${itemsBlock(d, gk)}</div>` : ""}
			</div>`;
		};
		const groupHtml = (g, i) => {
			const op = st.cloExpandAll || st.grpOpen.has(g.name), color = ORR_COLORS[i % ORR_COLORS.length];
			const manySp = new Set(g.rows.map((r) => r.it.sp)).size > 1; // one person: the group row already says who
			const openOpps = [...new Set(g.rows.filter((r) => r.out === "open").map((r) => r.it.opp))], ask = openOpps.filter((o) => !this.listDone(o)).length;
			return `<div class="omd-dg-cust">
				<div class="omd-dg-cust-row" data-grp="${esc(g.name)}" role="button" tabindex="0" aria-expanded="${op}">
					<span class="omd-dg-rank">${i + 1}.</span>
					<span class="omd-dg-avatar" style="background:${color}">${esc((g.name || "?").charAt(0).toUpperCase())}</span>
					<span class="omd-dg-cust-name">${esc(g.name)} <span class="omd-dg-cust-count">(${g.deals} ${g.deals === 1 ? __("opp") : __("opps")})</span>${ask ? ` <span class="ds ds-left">${ask} ${__("to discuss")}</span>` : openOpps.length ? ` <span class="ds ds-go">✓ ${__("Discussed")}</span>` : ""}</span>
					${spHtml(g.rows)}
					${stats(g)}
					<span class="omd-dg-chevron">${op ? "▾" : "▸"}</span>
				</div>
				<div class="omd-dg-bar-track"><div class="omd-dg-bar-fill" style="width:${(g.amt / maxAmt * 100).toFixed(0)}%;background:${color}"></div></div>
				${op ? `<div class="omd-dg-opps">${dealsOf(g.rows).map((d) => dealHtml(d, g.name, manySp)).join("")}</div>` : ""}
			</div>`;
		};

		this.$("#clo").html(`
			<div class="oi-tab-bar" role="tablist">${Object.entries(BY).map(([k, [l]]) => `<button type="button" role="tab" aria-selected="${st.cloBy === k}" class="oi-tab ${st.cloBy === k ? "active" : ""}" data-by="${k}">${l}</button>`).join("")}</div>
			${this.tabsHtml(SETS, `${st.cloFirst ? `<button type="button" class="oi-dash-chip" id="cloFirstX">${__("First promised for {0}", [esc(opdP.periodFor(gw, st.cloFirst[0]).short)])} ✕</button>` : ""}
				<button type="button" class="oi-load-more-btn rv-exp" id="cloExp">${st.cloExpandAll ? __("Collapse all") : __("Expand all")}</button>`)}
			${st.cloTab === "overdue" ? `<div class="rv-older-bar">${this.olderSwitch(SETS)}</div>` : ""}
			<p class="rv-set-note">${tabNote}${older && sel.length ? ` · <b>${__("{0} of {1} discussed", [new Set(sel.map((r) => r.it.opp).filter((o) => this.listDone(o))).size, opdE.deals(sel)])}</b>` : ""}</p>
			<div class="oi-groups">${shown.length ? shown.map(groupHtml).join("") : `<div class="oi-empty">${older ? (this._older && this._older.lines ? __("No older deals.") : __("Loading older deals…")) : SETS.all.length || SETS.out.length ? __("No deals in this group.") : __("No lines are expected to close in this period.")}</div>`}</div>
			<div class="oi-pagination"><span>${__("Showing {0} of {1}", [shown.length, groups.length])} · ${sel.length} ${sel.length === 1 ? __("line") : __("lines")} · ${L(opdE.sum(sel))}</span>
				${groups.length > ORR_PAGE_SIZE ? `<button type="button" class="oi-load-more-btn" id="cloMore">${st.cloAll ? __("Show fewer") : __("Show all")}</button>` : ""}</div>`);
	}

	canReview() { return !!this.team.is_manager; }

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
			this.refreshTalks();
			return true;
		} catch (e) {
			frappe.show_alert({ message: __("Could not save the review. Please try again."), indicator: "red" });
			return false;
		}
	}
}
