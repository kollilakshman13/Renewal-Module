frappe.pages['cof-summary'].on_page_load = function (wrapper) {
	new cofsummarypage(wrapper);
};

frappe.pages['cof-summary'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "cof-summary");
	ensurecofsummaryAssets();
	bindcofsummaryModalCloseHandlers();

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
			if (!frappe.cof_summary_page || frappe.cof_summary_page.wrapper !== pageWrapper) {
				frappe.cof_summary_page = new cofsummarypage(pageWrapper);
			}
			frappe.cof_summary_page.render();
		});
	});
};

function ensurecofsummaryAssets() {
	if (!document.querySelector('link[data-cof-summary-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
		link.setAttribute("data-cof-summary-fonts", "1");
		document.head.appendChild(link);
	}

	if (!document.querySelector('link[data-cof-summary-tabler-icons="1"]')) {
		const tabler = document.createElement("link");
		tabler.rel = "stylesheet";
		tabler.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css";
		tabler.setAttribute("data-cof-summary-tabler-icons", "1");
		document.head.appendChild(tabler);
	}
}

let cofsummaryModalCloseHandlersBound = false;

/**
 * Attaches global click and keyboard (Escape) handlers to close any open
 * Bootstrap modals or Frappe msgprint dialogs that appear on this page.
 * Guards against double-binding with the `cofsummaryModalCloseHandlersBound` flag.
 */
function bindcofsummaryModalCloseHandlers() {
	if (cofsummaryModalCloseHandlersBound) return;
	cofsummaryModalCloseHandlersBound = true;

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
		.off("click.cofsummaryModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']")
		.on("click.cofsummaryModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']", function (e) {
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

// ── COF Summary: added ──
const CS_METHOD = "renewal_module.custom_module.page.cof_summary.cof_summary.";
const CS_ROUTE = "cof-summary";
const CS_DEFAULT_PERIOD = "This month";
const CS_MULTI = ["sales_person", "brand", "customer"];

class cofsummarypage {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: "",
			single_column: true,
		});
		// ── COF Summary: added ──
		this.state = { period: CS_DEFAULT_PERIOD, sales_person: [], brand: [], customer: [], group_by: "Sales person", table_limit: 25, mmetric: "Value" };
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) {
				setTimeout(waitForContent, 50);
				return;
			}
			$content.empty().append(frappe.render_template("cof_summary", {}));
			this.$content = $content;
			this.setActiveSidebar();
			this.readUrl(); // a refreshed or shared link brings its filters back
			this.initSummary(); // ── COF Summary: added ──
		};
		waitForContent();
	}

	// ── COF Summary: added from here ──
	ref(name) {
		return this.$content.find(`[data-ref="${name}"]`);
	}

	// ---------- filters in the URL ----------
	// /app/cof-summary?period=Last+month&sales_person=A&brand=X&customer=C1&customer=C2
	// Custom adds &from=YYYY-MM-DD&to=YYYY-MM-DD. Only what differs from the defaults is written.

	readUrl() {
		const q = new URLSearchParams(window.location.search);
		if (!Array.from(q.keys()).length) return; // no query: keep the filters this page already has
		const s = this.state;
		const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || "") && !isNaN(Date.parse(v));
		const uniq = (arr) => Array.from(new Set(arr.map((v) => String(v).trim()).filter(Boolean)));
		const periods = this.periodGroups().flatMap(([, ts]) => ts);
		const period = q.get("period") || CS_DEFAULT_PERIOD;
		s.period = periods.includes(period) ? period : CS_DEFAULT_PERIOD;
		s.from_date = s.to_date = null;
		if (s.period === "Custom") {
			const from = q.get("from"), to = q.get("to");
			if (isDate(from) && isDate(to) && from <= to) { s.from_date = from; s.to_date = to; }
			else s.period = CS_DEFAULT_PERIOD; // Custom without valid dates: fall back
		}
		CS_MULTI.forEach((k) => (s[k] = uniq(q.getAll(k))));
		s.table_limit = 25;
	}

	syncUrl() {
		const path = `/app/${CS_ROUTE}`;
		if (window.location.pathname !== path) return; // a late call after leaving the page
		const s = this.state;
		const q = new URLSearchParams();
		if (s.period !== CS_DEFAULT_PERIOD) q.set("period", s.period);
		if (s.period === "Custom" && s.from_date && s.to_date) { q.set("from", s.from_date); q.set("to", s.to_date); }
		CS_MULTI.forEach((k) => s[k].forEach((v) => q.append(k, v)));
		const url = path + (q.toString() ? "?" + q.toString() : "");
		// replaceState: changing a filter doesn't add a Back step
		if (url !== window.location.pathname + window.location.search) {
			window.history.replaceState(window.history.state, "", url);
		}
	}

	// second line of a customer option: account manager · territory (empty for sales person / brand)
	optSub(x) {
		return [x.account_manager, x.territory].filter(Boolean).join(" · ");
	}

	// After a refresh only the IDs are in the URL: look up their display names (sales person / customer name)
	loadLabels() {
		["sales_person", "customer"].forEach((k) => this.state[k].forEach((v) => {
			if (this.labels[k + ":" + v]) return;
			frappe.call({
				method: CS_METHOD + "search_options", args: { kind: k, txt: v },
				callback: (r) => {
					const hit = (r.message || []).find((x) => x.value === v);
					if (hit) { this.labels[k + ":" + v] = hit.label; this.optInfo[k + ":" + v] = this.optSub(hit); this.renderFilterBar(); }
				},
			});
		}));
	}

	isDefaultFilters() {
		const s = this.state;
		return s.period === CS_DEFAULT_PERIOD && !CS_MULTI.some((k) => s[k].length);
	}

	initSummary() {
		this.labels = this.labels || {};
		this.optInfo = this.optInfo || {};
		this.loadLabels();
		this.renderSegments();
		this.makeFilters();
		this.bindFilterBar();
		this.renderFilterBar();
		this.loadSummary();
		// team-wise access: which sales persons this user may see (None = all)
		frappe.call({
			method: "renewal_module.custom_module.page.cof_summary.cof_summary.get_access",
			callback: (r) => { this.access = r.message || { all: true }; this.renderFilterBar(); },
		});
	}

	// group switch (+ Custom dates show/hide)
	renderSegments() {
		const seg = (ref, list, key) => {
			const $box = this.ref(ref).empty();
			list.forEach((t) => {
				$(`<button>${t}</button>`)
					.toggleClass("on", this.state[key] === t)
					.on("click", () => { this.state[key] = t; if (key === "group_by") this.state.table_limit = 25; this.renderSegments(); if (t !== "Custom" || (this.state.from_date && this.state.to_date)) this.loadSummary(); })
					.appendTo($box);
			});
		};
		seg("groups", ["Sales person", "Customer", "Brand"], "group_by");
		this.ref("custom-range").toggle(this.state.period === "Custom");
	}

	// custom date fields (shown only for Custom)
	makeFilters() {
		const mk = (ref, fieldtype, options, key) => {
			const ctrl = frappe.ui.form.make_control({
				parent: this.ref(ref).empty(),
				df: {
					fieldtype, options, fieldname: key, placeholder: fieldtype === "Date" ? "" : "All",
					change: () => {
						const v = ctrl.get_value() || null;
						if (v === this.state[key]) return;
						this.state[key] = v;
						if (fieldtype !== "Date" || (this.state.from_date && this.state.to_date)) this.loadSummary();
					},
				},
				render_input: true,
			});
			if (this.state[key]) ctrl.set_value(this.state[key]);
			return ctrl;
		};
		this.filters = {
			from_date: mk("f-from", "Date", null, "from_date"),
			to_date: mk("f-to", "Date", null, "to_date"),
		};
	}

	// ---------- filter bar: period dropdown + multi-selects ----------
	periodGroups() {
		return [
			["THIS", ["This week", "This month", "This quarter", "This year"]],
			["LAST", ["Last week", "Last month", "Last quarter", "Last year"]],
			["NEXT", ["Next week", "Next month", "Next quarter", "Next year"]],
			["", ["Custom"]],
		];
	}

	label(key, v) {
		return this.labels[key + ":" + v] || v;
	}

	renderFilterBar() {
		const s = this.state, esc = frappe.utils.escape_html;
		const multi = (k) => (!s[k].length ? "" : this.label(k, s[k][0]) + (s[k].length > 1 ? ` +${s[k].length - 1}` : ""));
		const box = (ref, val, ph, clearable) => {
			this.ref(ref).toggleClass("set", !!(clearable && val))
				.html(`<span class="t ${val ? "" : "ph"}">${esc(val || ph)}</span>` + (clearable && val ? `<span class="x" data-clear title="${__("Clear")}">✕</span>` : `<i>▾</i>`));
		};
		box("period", __(s.period), "", false);
		box("ms-sales_person", multi("sales_person"), this.access && !this.access.all ? __("All my team") : __("All sales persons"), true);
		box("ms-brand", multi("brand"), __("All brands"), true);
		box("ms-customer", multi("customer"), __("All customers"), true);
		this.ref("custom-range").toggle(s.period === "Custom");
		this.ref("fbar").toggleClass("custom", s.period === "Custom");
		// always visible; greyed out while the filters are at their defaults
		this.ref("reset").prop("disabled", this.isDefaultFilters());
	}

	bindFilterBar() {
		this.ref("period").on("click", (e) => this.openDrop($(e.currentTarget), {
			groups: this.periodGroups(), value: this.state.period,
			pick: (v) => {
				this.state.period = v;
				this.renderFilterBar();
				if (v !== "Custom" || (this.state.from_date && this.state.to_date)) this.loadSummary();
			},
		}));
		["sales_person", "brand", "customer"].forEach((k) => this.ref("ms-" + k).on("click", (e) => {
			if ($(e.target).closest("[data-clear]").length) {
				this.closeDrop();
				this.state[k] = [];
				this.state.table_limit = 25;
				this.renderFilterBar();
				this.loadSummary();
				return;
			}
			this.openDrop($(e.currentTarget), { multi: k, min: k === "customer" ? 2 : 0 });
		}));
		this.ref("reset").on("click", () => {
			this.dropDirty = false; // Reset loads once, below
			this.closeDrop();
			Object.assign(this.state, { period: CS_DEFAULT_PERIOD, from_date: null, to_date: null, sales_person: [], brand: [], customer: [], table_limit: 25 });
			this.renderFilterBar();
			this.loadSummary();
		});
		$(document).off("mousedown.cofsum").on("mousedown.cofsum", (e) => {
			if (!this.$drop || !document.contains(e.target)) return;
			if ($(e.target).closest(this.$drop).length || $(e.target).closest(this.$dropBtn).length) return;
			this.closeDrop();
		});
	}

	openDrop($btn, cfg) {
		const same = this.$dropBtn && this.$dropBtn[0] === $btn[0];
		this.closeDrop();
		if (same) return;
		const esc = frappe.utils.escape_html;
		const $d = $(`<div class="cs-dd ${cfg.multi ? "wide" : ""} ${cfg.groups ? "tall" : ""}">
			${cfg.multi ? `<div class="cs-chips"></div><input class="cs-dd-q" placeholder="${__("Search")}" autocomplete="off">` : ""}
			<div class="cs-dd-list"></div>
			${cfg.multi ? `<div class="cs-dd-foot"><span class="cnt"></span><span><button type="button" data-a="clear">${__("Clear")}</button><button type="button" data-a="done">${__("Done")}</button></span></div>` : ""}
		</div>`);
		$btn.addClass("open").parent().append($d);
		if ($btn[0].getBoundingClientRect().left + 300 > window.innerWidth - 16) $d.addClass("right");
		this.$drop = $d; this.$dropBtn = $btn; this.dropDirty = false;
		const $list = $d.find(".cs-dd-list");

		if (cfg.groups) { // period
			$list.html(cfg.groups.map(([g, ts]) => (g ? `<div class="cs-grp">${g}</div>` : `<div class="cs-sep"></div>`)
				+ ts.map((t) => `<div class="cs-opt ${t === cfg.value ? "on" : ""}" data-v="${t}">${__(t)}</div>`).join("")).join(""));
			$list.on("click", ".cs-opt", (e) => { const v = $(e.currentTarget).attr("data-v"); this.closeDrop(); cfg.pick(v); });
			return;
		}

		const key = cfg.multi, sel = this.state[key];
		// what was selected when the dropdown opened is listed first (order fixed while it stays open)
		const pinned = [...sel];
		let rows = [], timer = null, short = false;
		const drawChips = () => {
			$d.find(".cs-chips").html(sel.map((v) => `<span class="cs-chip">${esc(this.label(key, v))}<span data-rm="${esc(v)}">✕</span></span>`).join(""));
			$d.find(".cnt").text(sel.length ? __("{0} selected", [sel.length]) : __("None selected = all"));
		};
		const drawList = () => {
			const txt = ($q.val() || "").trim().toLowerCase();
			const top = pinned
				.map((v) => ({ value: v, label: this.label(key, v) }))
				.filter((r) => !txt || r.value.toLowerCase().includes(txt) || String(r.label).toLowerCase().includes(txt));
			const all = top.concat(rows.filter((r) => !pinned.includes(r.value)));
			const hint = short ? `<div class="cs-hint">${__("Type {0}+ letters to search", [cfg.min])}</div>` : "";
			$list.html(all.length ? all.map((r) => {
				const on = sel.includes(r.value), info = this.optInfo[key + ":" + r.value];
				return `<div class="cs-opt ${on ? "sel" : ""}" data-v="${esc(r.value)}"><span class="cs-ck">${on ? "✓" : ""}</span><span class="lbl" title="${esc(r.label + (info ? "\n" + info : ""))}">${esc(r.label)}${info ? `<span class="sub">${esc(info)}</span>` : ""}</span>${r.label !== r.value ? `<small>${esc(r.value)}</small>` : ""}</div>`;
			}).join("") + hint : hint || `<div class="cs-hint">${__("No match")}</div>`);
		};
		const $q = $d.find(".cs-dd-q");
		const search = () => {
			const txt = ($q.val() || "").trim();
			short = txt.length < cfg.min;
			if (short) { rows = []; drawList(); return; }
			frappe.call({
				method: CS_METHOD + "search_options", args: { kind: key, txt },
				callback: (r) => {
					if (this.$drop !== $d) return;
					rows = r.message || [];
					rows.forEach((x) => {
						this.labels[key + ":" + x.value] = x.label;
						this.optInfo[key + ":" + x.value] = this.optSub(x);
					});
					drawList();
				},
			});
		};
		const changed = () => { this.dropDirty = true; drawChips(); drawList(); this.renderFilterBar(); };
		$q.on("input", () => { clearTimeout(timer); timer = setTimeout(search, 250); })
			.on("keydown", (e) => { if (e.key === "Escape") this.closeDrop(); });
		$list.on("mousedown", ".cs-opt", (e) => {
			e.preventDefault();
			const v = $(e.currentTarget).attr("data-v"), i = sel.indexOf(v);
			if (i >= 0) sel.splice(i, 1); else sel.push(v);
			changed();
		});
		$d.on("mousedown", "[data-rm]", (e) => { e.preventDefault(); sel.splice(sel.indexOf($(e.currentTarget).attr("data-rm")), 1); changed(); });
		$d.on("mousedown", "[data-a]", (e) => {
			e.preventDefault();
			if ($(e.currentTarget).attr("data-a") === "clear") { sel.length = 0; changed(); } else this.closeDrop();
		});
		drawChips();
		search();
		$q.trigger("focus");
	}

	closeDrop() { // multi-select changes load once, when the dropdown closes
		if (!this.$drop) return;
		this.$drop.remove();
		this.$dropBtn.removeClass("open");
		const dirty = this.dropDirty;
		this.$drop = this.$dropBtn = null;
		this.dropDirty = false;
		if (dirty) { this.state.table_limit = 25; this.loadSummary(); }
	}

	loadSummary() {
		const s = this.state;
		this.syncUrl(); // every filter change and Reset ends here
		this.ref("subtitle").text(__("Loading…"));
		frappe.call({
			method: CS_METHOD + "get_summary",
			args: {
				period: s.period, from_date: s.from_date, to_date: s.to_date,
				sales_person: JSON.stringify(s.sales_person), brand: JSON.stringify(s.brand), customer: JSON.stringify(s.customer),
				group_by: s.group_by, table_limit: s.table_limit,
			},
			callback: (r) => this.renderSummary(r.message || {}),
		});
	}

	renderSummary(d) {
		const f = (s) => (s ? frappe.datetime.str_to_user(s) : "");
		const p = d.period || {}, c = d.compare || {};
		const s = this.state, cmpWord = "last year";
		if (s.period !== "Custom" && p.from) { // keep Custom dates ready with the current range
			s.from_date = p.from; s.to_date = p.to;
			this.filters.from_date.set_value(p.from);
			this.filters.to_date.set_value(p.to);
		}
		this.ref("subtitle").text(`${s.period !== "Custom" ? __(s.period) + " · " : ""}${f(p.from)} – ${f(p.to)} ${__("compared with")} ${f(c.from)} – ${f(c.to)}`);
		this.lastSnap = d.snapshot || {};
		this.lastCompare = c;
		this.renderKpis(d.cur || {}, d.cmp, cmpWord, d.snapshot || {});
		this.months = d.months || [];
		this.renderMonths();
		this.renderStages(d.stages || []);
		this.renderTable(d.table || [], !!d.cmp, cmpWord, d.table_total || 0);
		this.renderTargets(d.targets || []);
		this.renderMix(d.brand_mix || {}, !!d.cmp, cmpWord);
		this.renderMovers(d.movers || [], cmpWord);
		console.log("COF Summary data", d);
	}

	// Open the COF Report page with this page's filters, plus `extra` (overrides).
	// extra keys: period, from_date, to_date, status[], sales_person[], brand[], customer[], cof[], group_by
	openReport(extra) {
		const s = this.state;
		const opts = Object.assign({
			period: s.period,
			from_date: s.from_date,
			to_date: s.to_date,
			sales_person: [...s.sales_person],
			brand: [...s.brand],
			customer: [...s.customer],
		}, extra || {});
		if (opts.period !== "Custom") { delete opts.from_date; delete opts.to_date; }
		// filters go in the URL (?period=..&customer=A&customer=B): visible, shareable, survive refresh
		const qs = new URLSearchParams();
		Object.entries(opts).forEach(([k, v]) => {
			(Array.isArray(v) ? v : [v]).forEach((x) => { if (x !== null && x !== undefined && x !== "") qs.append(k, x); });
		});
		frappe.route_options = null; // the report reads the URL only
		frappe.router.push_state("/app/cof-report" + (qs.toString() ? "?" + qs.toString() : ""));
	}

	// nothing in this period but business last year: show the comparison period instead of an empty report
	orCompare(extra, curValue) {
		const c = this.lastCompare || {};
		if (flt(curValue) || !c.from || !c.to) return extra;
		frappe.show_alert({ message: __("No COFs in this period, showing {0} – {1}", [frappe.datetime.str_to_user(c.from), frappe.datetime.str_to_user(c.to)]), indicator: "blue" });
		return Object.assign({ period: "Custom", from_date: c.from, to_date: c.to }, extra);
	}

	// "as of today" tiles (pending SO, drafts): every date, same rule as the tile
	allTime(snapshot) {
		return { period: "All time", snapshot };
	}

	// ₹ in lakhs / crores
	inr(v) {
		v = flt(v);
		if (Math.abs(v) >= 1e7) return "₹" + (v / 1e7).toFixed(2) + " Cr";
		if (Math.abs(v) >= 1e5) return "₹" + (v / 1e5).toFixed(1) + "L";
		return format_currency(v, "INR", 0);
	}

	renderKpis(cur, cmp, cmpWord, snap) {
		const esc = frappe.utils.escape_html, sf = snap.status_field;
		const pct = (a, b) => (b ? Math.round(((a - b) / b) * 100) : null);
		const chip = (diff, goodUp, text) => {
			if (diff === null || isNaN(diff) || text === null) return "";
			if (Math.round(diff * 10) === 0) return `<span class="cs-chip">${text}</span>`;
			return `<span class="cs-chip ${diff > 0 === goodUp ? "good" : "bad"}">${diff > 0 ? "▲" : "▼"} ${text}</span>`;
		};
		const vs = (v, o, mode) => {
			if (!cmp || o === null || o === undefined || v === null || v === undefined) return "";
			const p = pct(v, o);
			return chip(v - o, true, mode === "pts" ? Math.abs(v - o).toFixed(1) + " pts" : p === null ? "new" : Math.abs(p) + "%");
		};
		const mpc = (x) => (x === null || x === undefined ? "—" : flt(x).toFixed(1) + "%");
		const tag = (txt, cls) => (txt ? `<span class="cs-tag ${cls || ""}">${esc(txt)}</span>` : "");
		const ps = snap.pending_so, dr = snap.draft || { n: 0, v: 0, oldest: 0 };
		const tiles = [
			{
				l: __("COFs raised"), v: String(cur.cofs || 0), chip: vs(cur.cofs, cmp && cmp.cofs),
				s: cmp ? `${cmp.cofs || 0} ${cmpWord}` : "",
				// tile = all COFs raised; the amber tag alone opens only the waiting ones
				x: cur.waiting ? `<span class="cs-tag amber" data-go-waiting="1" style="cursor:pointer" title="${__("Open only these in COF Report")}">⏳ ${cur.waiting} ${__("waiting for approval")}</span>` : tag(__("None waiting for approval")),
				go: cur.cofs ? {} : null
			},
			{
				l: __("Order value"), v: this.inr(cur.value), chip: vs(cur.value, cmp && cmp.value),
				s: cmp ? `${this.inr(cmp.value)} ${cmpWord}` : "",
				x: cur.cofs ? tag(`${__("Avg")} ${this.inr(cur.value / cur.cofs)} ${__("per COF")}`) : "",
				go: cur.cofs ? { group_by: "Customer" } : null
			},
			{
				l: __("Margin"), v: mpc(cur.margin), chip: vs(cur.margin, cmp && cmp.margin, "pts"),
				s: cmp ? `${mpc(cmp.margin)} ${cmpWord}` : "",
				x: cur.gp !== null && cur.gp !== undefined ? tag(`${this.inr(cur.gp)} ${__("gross profit")}`) : "",
				go: cur.cofs ? { sort: "mg", dir: "asc" } : null
			},
			ps ? {
				l: __("Sales order pending"), v: String(ps.n), chip: `<span class="cs-chip cs-chip-info">${__("today")}</span>`, attn: ps.n > 0,
				s: ps.n ? `${this.inr(ps.v)} ${__("waiting for a Sales Order")}` : __("Nothing pending"),
				x: ps.old7 ? tag(`${ps.old7} ${__("older than 7 days")}`, "amber") : ps.n ? tag(__("All within 7 days")) : "",
				go: ps.n ? this.allTime("pending_so") : null
			} : null,
			{
				l: __("Draft COFs"), v: String(dr.n), chip: `<span class="cs-chip cs-chip-info">${__("not submitted")}</span>`,
				s: dr.n ? `${this.inr(dr.v)} ${__("in draft")}` : __("No drafts"),
				x: dr.n ? tag(`${__("Oldest")} ${dr.oldest} ${__("days")}`, "blue") : "",
				go: dr.n ? this.allTime("draft") : null
			},
		].filter(Boolean);
		this.kpiRoutes = tiles.map((t) => t.go || null);
		this.ref("kpis").html(tiles.map((t, i) => `<div class="cs-card cs-kpi ${t.attn ? "attn" : ""} ${t.go ? "click" : ""}" data-kpi="${i}">
			<div class="cs-kpi-top"><span>${t.l}</span>${t.chip || ""}</div>
			<div class="cs-kpi-v">${t.v}</div><div class="cs-kpi-s">${t.s}</div>
			${t.x ? `<div class="cs-kpi-x">${t.x}</div>` : ""}</div>`).join(""));
		this.ref("kpis").off("click.kpi").on("click.kpi", ".cs-kpi.click", (e) => {
			if ($(e.target).closest("[data-go-waiting]").length) {
				this.openReport({ status: ["Waiting For Approval"] });
				return;
			}
			const go = this.kpiRoutes[+$(e.currentTarget).attr("data-kpi")];
			if (go) this.openReport(go);
		});
	}

	renderMonths() {
		const months = this.months || [], s = this.state, esc = frappe.utils.escape_html;
		const M = {
			"Value": { cur: "cur", prev: "prev", fmt: (x) => this.inr(x), title: __("Order value by month") },
			"COFs": { cur: "cur_n", prev: "prev_n", fmt: (x) => String(Math.round(x || 0)), title: __("COFs by month") },
			"Margin %": { cur: "cur_m", prev: "prev_m", fmt: (x) => (x === null || x === undefined ? "—" : flt(x).toFixed(1) + "%"), title: __("Margin by month") },
		}[s.mmetric];
		// metric switch
		const $seg = this.ref("mseg").empty();
		["Value", "COFs", "Margin %"].forEach((t) => $(`<button type="button">${__(t)}</button>`).toggleClass("on", s.mmetric === t)
			.on("click", () => { s.mmetric = t; this.renderMonths(); }).appendTo($seg));
		this.ref("months-title").text(M.title);
		const $b = this.ref("months").find(".cs-card-body");
		if (!months.length) { $b.html(`<div class="cs-empty">${__("No data")}</div>`); return; }
		// y scale with round ticks
		const vals = months.flatMap((m) => [m[M.cur], m[M.prev]]).map((x) => Math.max(0, flt(x)));
		const raw = Math.max(...vals, s.mmetric === "Margin %" ? 5 : 1);
		const pow = Math.pow(10, Math.floor(Math.log10(raw / 3))), step = [1, 2, 2.5, 5, 10].map((k) => k * pow).find((st) => st * 3 >= raw) || pow * 10;
		const top = step * Math.ceil(raw / step), H = 200;
		const ticks = []; for (let t = 0; t <= top + 1e-9; t += step) ticks.push(t);
		const h = (x) => Math.round((Math.max(0, flt(x)) / top) * H);
		const fy = months[0].year;
		const grid = ticks.map((t) => `<div class="cs-gl" style="bottom:${h(t)}px"><span>${M.fmt(t)}</span></div>`).join("");
		const cols = months.map((m, i) => `<div class="cs-mc ${m.future ? "future" : ""}" data-i="${i}">
			<div class="cs-mbars"><span class="cs-b1" style="height:${m.future ? 0 : h(m[M.cur])}px"></span><span class="cs-b2" style="height:${h(m[M.prev])}px"></span></div>
			<div class="cs-ml">${esc(m.label)}</div></div>`).join("");
		$b.html(`<div class="cs-mleg"><span><i class="cs-b1"></i>${__("This FY")} ${fy}-${String(fy + 1).slice(2)}</span><span><i class="cs-b2"></i>${__("Last FY")} ${fy - 1}-${String(fy).slice(2)}</span></div>
			<div class="cs-chart" style="height:${H}px">${grid}<div class="cs-cols">${cols}</div><div class="cs-tip" hidden></div></div>`);
		// hover tooltip
		const $tip = $b.find(".cs-tip");
		$b.find(".cs-mc").on("mouseenter", (e) => {
			const $c = $(e.currentTarget), m = months[+$c.attr("data-i")];
			const c = m[M.cur], p = m[M.prev];
			let chg = "";
			if (!m.future && p !== null && p !== undefined && c !== null && c !== undefined) {
				const d = s.mmetric === "Margin %" ? (c - p).toFixed(1) + " pts" : p ? Math.round(((c - p) / p) * 100) + "%" : "";
				if (d) chg = `<div class="${c >= p ? "up" : "dn"}">${c >= p ? "▲" : "▼"} ${d.replace("-", "")} ${__("vs last year")}</div>`;
			}
			$tip.html(`<b>${esc(m.label)} ${m.year}</b>
				<div><i class="cs-b1"></i>${__("This FY")}<span>${m.future ? "—" : M.fmt(c)}</span></div>
				<div><i class="cs-b2"></i>${__("Last FY")}<span>${M.fmt(p)}</span></div>${chg}`).prop("hidden", false);
			const left = $c.position().left + $c.outerWidth() / 2;
			$tip.css({ left: Math.max(70, Math.min(left, $b.find(".cs-chart").width() - 70)) });
		}).on("mouseleave", () => $tip.prop("hidden", true));
		// click a month: report for that month of this FY (index 0 = April)
		$b.find(".cs-mc:not(.future)").css("cursor", "pointer").on("click", (e) => {
			const i = +$(e.currentTarget).attr("data-i"), m = months[i];
			const mon = (3 + i) % 12; // 0-based JS month
			const pad = (n) => String(n).padStart(2, "0");
			const last = new Date(m.year, mon + 1, 0).getDate();
			this.openReport({
				period: "Custom",
				from_date: `${m.year}-${pad(mon + 1)}-01`,
				to_date: `${m.year}-${pad(mon + 1)}-${pad(last)}`,
			});
		});
	}

	renderStages(list) {
		const $b = this.ref("stages").find(".cs-card-body"), esc = frappe.utils.escape_html;
		if (!list.length) { $b.html(`<div class="cs-empty">${__("No COFs in this period")}</div>`); return; }
		const DONE = ["Closed", "Rejected"], ACT = ["Waiting For Approval", "Pending Sales Order", "Draft"];
		const open = list.filter((r) => !DONE.includes(r.stage)), done = list.filter((r) => DONE.includes(r.stage));
		const max = Math.max(1, ...open.map((r) => r.n));
		const sf = (this.lastSnap || {}).status_field || "workflow_state";
		$b.html(open.map((r) => `<div class="cs-st" data-stage="${esc(r.stage)}"><span class="cs-sn">${esc(__(r.stage))}</span>
				<span class="cs-sb"><span class="${ACT.includes(r.stage) ? "act" : ""}" style="width:${Math.max(2, (r.n / max) * 100)}%"></span></span>
				<span class="cs-sc"><b>${r.n}</b> ${this.inr(r.v)}</span></div>`).join("")
			+ (done.length ? `<div class="cs-st-done">${done.map((r) => `<div class="cs-st" data-stage="${esc(r.stage)}"><span class="cs-sn ${r.stage === "Closed" ? "ok" : "rej"}">${r.stage === "Closed" ? "✓" : "✕"} ${esc(__(r.stage))}</span><span class="cs-sn cs-faint">${__("not in the bars")}</span><span class="cs-sc"><b>${r.n}</b> ${this.inr(r.v)}</span></div>`).join("")}</div>` : "")
			+ `<div class="cs-note">${__("Bars show open COFs only. Amber = needs action. Click a stage to open those COFs.")}</div>`);
		$b.find(".cs-st").css("cursor", "pointer").on("click", (e) => {
			this.openReport({ status: [$(e.currentTarget).attr("data-stage")] });
		});
	}
	// ---------- step 3 ----------
	delta(cur, prev, mode, goodUp) {
		if (prev === null || prev === undefined || cur === null || cur === undefined) return "";
		const d = cur - prev;
		let t;
		if (mode === "pct") t = prev ? Math.abs(Math.round((d / prev) * 100)) + "%" : "new";
		else if (mode === "pts") t = Math.abs(d).toFixed(1) + " pts";
		else t = String(Math.abs(d));
		if (Math.round(d * 10) === 0) return `<span class="cs-d">–</span>`;
		return `<span class="cs-d ${d > 0 === goodUp ? "good" : "bad"}">${d > 0 ? "▲" : "▼"}${t}</span>`;
	}

	// report filter key for the table's current grouping
	groupKey() {
		return { "Sales person": "sales_person", "Customer": "customer", "Brand": "brand" }[this.state.group_by];
	}

	renderTable(rows, hasCmp, cmpWord, total) {
		const s = this.state, esc = frappe.utils.escape_html;
		const pc = (m) => (m === null || m === undefined ? "—" : flt(m).toFixed(1) + "%");
		const cell = (cur, prev, d) => `<div class="cs-tc"><b>${cur}</b>${hasCmp ? `<small>${prev}</small> ${d}` : ""}</div>`;
		const body = rows.length ? rows.map((r) => {
			const rk = r.prank ? r.prank - r.rank : null;
			const rkTxt = rk === null ? "" : rk > 0 ? `<span class="cs-d good">▲${rk}</span>` : rk < 0 ? `<span class="cs-d bad">▼${-rk}</span>` : `<span class="cs-d">–</span>`;
			const clickable = r.name && r.name !== "Not set";
			return `<div class="cs-tr" ${clickable ? `data-name="${esc(r.name)}" data-v="${flt(r.v)}" style="cursor:pointer" title="${__("Open in COF Report")}"` : ""}><div class="cs-tn">${esc(r.name)}</div>
				${cell(this.inr(r.v), this.inr(r.pv || 0), this.delta(r.v, r.pv, "pct", true))}
				${cell(r.n, r.pn || 0, this.delta(r.n, r.pn, "abs", true))}
				${cell(pc(r.margin), pc(r.pmargin), this.delta(r.margin, r.pmargin, "pts", true))}
				<div class="cs-tc cs-r"><b>#${r.rank}</b> ${hasCmp ? rkTxt : ""}</div></div>`;
		}).join("") : `<div class="cs-empty">${__("No COFs for these filters")}</div>`;
		this.ref("table").find(".cs-card-body").html(`
			<div class="cs-th"><div>${esc(s.group_by.toUpperCase())}</div><div class="cs-r">ORDER VALUE</div><div class="cs-r">COFS</div><div class="cs-r">AVG MARGIN</div><div class="cs-r">RANK</div></div>
			<div class="cs-tbody">${body}</div>
			${total > rows.length ? `<div class="cs-tmore">${__("Showing top {0} of {1}", [rows.length, total.toLocaleString("en-IN")])}
				<button class="cs-btn" data-act="more">${__("Show 25 more")}</button></div>` : ""}`);
		this.ref("table").find('[data-act="more"]').on("click", () => { this.state.table_limit += 25; this.loadSummary(); });
		this.ref("table").find(".cs-tr[data-name]").on("click", (e) => {
			const $r = $(e.currentTarget);
			this.openReport(this.orCompare({ [this.groupKey()]: [$r.attr("data-name")] }, $r.attr("data-v")));
		});
		this.ref("table-hint").text(hasCmp ? `Each cell: now · ${cmpWord} · change` : "");
	}

	renderTargets(list) {
		const $b = this.ref("targets").find(".cs-card-body");
		if (!list.length) {
			$b.html(`<div class="cs-empty">${__("No targets found. Set them in Sales Person → Targets for this fiscal year.")}</div>`);
			return;
		}
		$b.html(list.sort((a, b) => b.v / b.target - a.v / a.target).map((t) => {
			const p = Math.round((t.v / t.target) * 100);
			return `<div class="cs-tr2" data-name="${frappe.utils.escape_html(t.name)}" style="cursor:pointer" title="${p >= 100 ? __("Target reached") : this.inr(t.target - t.v) + " " + __("to go")}">
				<span class="cs-tn2">${frappe.utils.escape_html(t.name)}</span>
				<span class="cs-tb2"><span class="${p >= 100 ? "done" : ""}" style="width:${Math.min(100, (p / 120) * 100)}%"></span><em></em></span>
				<span class="cs-tp2 ${p >= 100 ? "good" : p < 85 ? "warn" : ""}">${p}%</span>
				<span class="cs-tv2">${this.inr(t.v)} / ${this.inr(t.target)}</span></div>`;
		}).join(""));
		$b.find(".cs-tr2[data-name]").on("click", (e) => this.openReport({ sales_person: [$(e.currentTarget).attr("data-name")] }));
	}

	renderMix(mix, hasCmp, cmpWord) {
		const cur = mix.cur || {}, cmp = mix.cmp || {}, esc = frappe.utils.escape_html;
		const keys = Object.keys(cur).sort((a, b) => cur[b] - cur[a]);
		if (!keys.length) { this.ref("mix").find(".cs-card-body").html(`<div class="cs-empty">${__("No brand on COF items")}</div>`); return; }
		const top = keys.slice(0, 5), rows = top.map((k) => ({ k, c: cur[k] || 0, p: cmp[k] || 0 }));
		const sum = (o, ex) => Object.keys(o).filter((k) => !ex.includes(k)).reduce((a, k) => a + (o[k] || 0), 0);
		const oc = sum(cur, top), op = sum(cmp, top);
		if (oc || op) rows.push({ k: __("Others"), c: oc, p: op });
		const max = Math.max(1, ...rows.flatMap((r) => [r.c, r.p]));
		this.ref("mix").find(".cs-card-body").html(`<div class="cs-mleg"><span><i class="cs-b1"></i>${__("This period")}</span>${hasCmp ? `<span><i class="cs-b2"></i>${__("Last year")}</span>` : ""}</div>`
			+ rows.map((r) => {
				const d = r.p ? Math.round(((r.c - r.p) / r.p) * 100) : null;
				const isOther = r.k === __("Others") || r.k === "Not set";
				return `<div class="cs-br" ${isOther ? "" : `data-brand="${esc(r.k)}" style="cursor:pointer"`} title="${esc(r.k)}: ${this.inr(r.c)} · ${__("last year")} ${this.inr(r.p)}"><span class="cs-bn">${esc(r.k)}</span>
					<span class="cs-bb"><span class="cs-b1h" style="width:${(r.c / max) * 100}%"></span>${hasCmp ? `<span class="cs-b2h" style="width:${(r.p / max) * 100}%"></span>` : ""}</span>
					<span class="cs-bv"><b>${this.inr(r.c)}</b>${hasCmp ? (d === null ? ` <em class="cs-d good">new</em>` : ` <em class="cs-d ${d >= 0 ? "good" : "bad"}">${d >= 0 ? "▲" : "▼"}${Math.abs(d)}%</em>`) : ""}</span></div>`;
			}).join(""));
		this.ref("mix").find(".cs-br[data-brand]").on("click", (e) => this.openReport({ brand: [$(e.currentTarget).attr("data-brand")] }));
	}

	renderMovers(list, cmpWord) {
		const $b = this.ref("movers").find(".cs-card-body");
		if (!list.length) { $b.html(`<div class="cs-empty">${__("No customers to compare with last year")}</div>`); return; }
		$b.html(list.map((m) => {
			const d = m.v - m.pv, up = d >= 0;
			const p = m.pv ? Math.abs(Math.round((d / m.pv) * 100)) + "%" : "new";
			return `<div class="cs-mv" ${m.name !== "Not set" ? `data-name="${frappe.utils.escape_html(m.name)}" data-v="${flt(m.v)}" style="cursor:pointer"` : ""}><b>${frappe.utils.escape_html(m.name)}</b><span class="cs-mv-p">${this.inr(m.pv)}</span><span>${this.inr(m.v)}</span>
				<span class="cs-d ${up ? "good" : "bad"}">${up ? "▲" : "▼"} ${this.inr(Math.abs(d))} · ${p}</span></div>`;
		}).join(""));
		$b.find(".cs-mv[data-name]").on("click", (e) => {
			const $m = $(e.currentTarget);
			this.openReport(this.orCompare({ customer: [$m.attr("data-name")] }, $m.attr("data-v")));
		});
	}
	// ── COF Summary: added till here ──

	setActiveSidebar() {
		const route = frappe.get_route();
		const baseRoute = route[0]; // "cof-summary"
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
					//$parent.children(".sub-menu").slideDown(0);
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
}