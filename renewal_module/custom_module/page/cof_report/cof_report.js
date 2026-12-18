frappe.pages['cof-report'].on_page_load = function (wrapper) {
	new cofreportpage(wrapper);
};

frappe.pages['cof-report'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "cof-report");
	ensurecofreportAssets();
	bindcofreportModalCloseHandlers();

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
			if (!frappe.cof_report_page || frappe.cof_report_page.wrapper !== pageWrapper) {
				frappe.cof_report_page = new cofreportpage(pageWrapper);
			}
			frappe.cof_report_page.render();
		});
	});
};

function ensurecofreportAssets() {
	if (!document.querySelector('link[data-cof-report-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
		link.setAttribute("data-cof-report-fonts", "1");
		document.head.appendChild(link);
	}

	if (!document.querySelector('link[data-cof-report-tabler-icons="1"]')) {
		const tabler = document.createElement("link");
		tabler.rel = "stylesheet";
		tabler.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css";
		tabler.setAttribute("data-cof-report-tabler-icons", "1");
		document.head.appendChild(tabler);
	}
}

let cofreportModalCloseHandlersBound = false;

/**
 * Attaches global click and keyboard (Escape) handlers to close any open
 * Bootstrap modals or Frappe msgprint dialogs that appear on this page.
 * Guards against double-binding with the `cofreportModalCloseHandlersBound` flag.
 */
function bindcofreportModalCloseHandlers() {
	if (cofreportModalCloseHandlersBound) return;
	cofreportModalCloseHandlersBound = true;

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
		.off("click.cofreportModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']")
		.on("click.cofreportModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']", function (e) {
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

// ── COF Item-wise Profit: added ──
const CIP_METHOD = "renewal_module.custom_module.page.cof_report.cof_report.";
const CS_SEARCH = "renewal_module.custom_module.page.cof_summary.cof_summary.search_options";

class cofreportpage {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: "COF Report",
			single_column: true,
		});
		// ── COF Item-wise Profit: added ──
		this.state = this.defaults();
	}

	defaults() {
		return {
			period: "This year", from_date: null, to_date: null, status: [], sales_person: [], brand: [], customer: [],
			cof: [], snapshot: "", q: "", group_by: "None", sort: "date", dir: "desc", page: 1
		};
	}

	// ---------- filters <-> URL ----------
	// The URL is the only source of filters: /app/cof-report?period=This+year&customer=A&customer=B
	// Every visit starts from the defaults + what the URL says, so nothing leaks from an earlier visit.
	readUrl() {
		const p = new URLSearchParams(window.location.search);
		frappe.route_options = null; // never mix in options left over by other pages
		const s = Object.assign(this.defaults(), {});
		const LISTS = ["status", "sales_person", "brand", "customer", "cof"];
		LISTS.forEach((k) => { s[k] = p.getAll(k).filter(Boolean); });
		["period", "from_date", "to_date", "snapshot", "q", "group_by", "sort", "dir"].forEach((k) => {
			if (p.get(k)) s[k] = p.get(k);
		});
		const periods = [].concat(...this.periodGroups().map((g) => g[1]));
		if (!periods.includes(s.period)) s.period = "This year";
		if (s.period === "Custom" && !(s.from_date && s.to_date)) s.period = "This year";
		if (s.period !== "Custom") { s.from_date = null; s.to_date = null; }
		if (!["None", "Sales person", "Customer", "Brand", "Supplier", "Status", "Month"].includes(s.group_by)) s.group_by = "None";
		if (!["asc", "desc"].includes(s.dir)) s.dir = "desc";
		this.state = s;
	}

	writeUrl() {
		if ((frappe.get_route() || [])[0] !== "cof-report") return; // user already left the page
		const s = this.state, d = this.defaults(), qs = new URLSearchParams();
		const add = (k, v) => { if (v !== null && v !== undefined && v !== "") qs.append(k, v); };
		if (s.period !== d.period) add("period", s.period);
		if (s.period === "Custom") { add("from_date", s.from_date); add("to_date", s.to_date); }
		["status", "sales_person", "brand", "customer", "cof"].forEach((k) => s[k].forEach((v) => add(k, v)));
		["snapshot", "q"].forEach((k) => add(k, s[k]));
		if (s.group_by !== d.group_by) add("group_by", s.group_by);
		if (s.sort !== d.sort || s.dir !== d.dir) { add("sort", s.sort); add("dir", s.dir); }
		const url = window.location.pathname + (qs.toString() ? "?" + qs.toString() : "");
		if (url !== window.location.pathname + window.location.search) history.replaceState(history.state, "", url);
	}

	// chips show names, not IDs (customer / sales person IDs can be codes)
	loadLabels() {
		const s = this.state, want = {};
		["customer", "sales_person"].forEach((k) => { const ids = s[k].filter((v) => !this.labels[k + ":" + v]); if (ids.length) want[k] = ids; });
		if (!Object.keys(want).length) return;
		frappe.call({
			method: CIP_METHOD + "get_labels", args: { values: JSON.stringify(want) },
			callback: (r) => { Object.assign(this.labels, r.message || {}); this.renderFilterBar(); },
		});
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) {
				setTimeout(waitForContent, 50);
				return;
			}
			$content.empty().append(frappe.render_template("cof_report", {}));
			this.$content = $content;
			this.setActiveSidebar();
			this.initReport(); // ── COF Item-wise Profit: added ──
		};
		waitForContent();
	}

	// ── COF Item-wise Profit: added from here ──
	ref(name) {
		return this.$content.find(`[data-ref="${name}"]`);
	}

	initReport() {
		this.labels = {};
		this.statusList = null;
		this.$drop = this.$dropBtn = null; // a dropdown from the last visit is gone with the old content
		this.readUrl();
		this.makeDates();
		if (this.state.from_date) this.dates.from_date.set_value(this.state.from_date);
		if (this.state.to_date) this.dates.to_date.set_value(this.state.to_date);
		this.ref("q").val(this.state.q);
		this.bindFilterBar();
		this.bindTable();
		this.renderFilterBar();
		this.loadLabels();
		this.load();
		// team-wise access: which sales persons this user may see (None = all)
		frappe.call({
			method: "renewal_module.custom_module.page.cof_summary.cof_summary.get_access",
			callback: (r) => { this.access = r.message || { all: true }; this.renderFilterBar(); },
		});
	}

	fmt(v) {
		return format_currency(flt(v), "INR", 0);
	}

	// custom From / To (shown only for Custom)
	makeDates() {
		const mk = (ref, key) => {
			const ctrl = frappe.ui.form.make_control({
				parent: this.ref(ref).empty(),
				df: {
					fieldtype: "Date", fieldname: key,
					change: () => {
						const v = ctrl.get_value() || null;
						if (v === this.state[key]) return;
						this.state[key] = v;
						if (this.state.from_date && this.state.to_date) { this.state.page = 1; this.load(); }
					},
				},
				render_input: true,
			});
			return ctrl;
		};
		this.dates = { from_date: mk("f-from", "from_date"), to_date: mk("f-to", "to_date") };
	}

	// ---------- filter bar ----------
	periodGroups() {
		return [
			["THIS", ["This week", "This month", "This quarter", "This year"]],
			["LAST", ["Last week", "Last month", "Last quarter", "Last year"]],
			["NEXT", ["Next week", "Next month", "Next quarter", "Next year"]],
			["", ["All time", "Custom"]],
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
		box("ms-status", multi("status"), __("All statuses"), true);
		box("ms-sales_person", multi("sales_person"), this.access && !this.access.all ? __("All my team") : __("All sales persons"), true);
		box("ms-brand", multi("brand"), __("All brands"), true);
		box("ms-customer", multi("customer"), __("All customers"), true);
		box("group", s.group_by === "None" ? "" : __(s.group_by), __("None"), true);
		this.ref("group").toggleClass("grp-on", s.group_by !== "None");
		this.ref("custom-range").toggle(s.period === "Custom");
		this.ref("fbar").toggleClass("custom", s.period === "Custom");
		const changed = s.period !== "This year" || s.group_by !== "None" || !!s.q ||
			!!s.snapshot || !!(s.status.length + s.sales_person.length + s.brand.length + s.customer.length + s.cof.length);
		this.ref("reset").toggle(changed);
	}

	bindFilterBar() {
		const reload = () => { this.state.page = 1; this.renderFilterBar(); this.load(); };
		this.ref("period").on("click", (e) => this.openDrop($(e.currentTarget), {
			groups: this.periodGroups(), value: this.state.period,
			pick: (v) => {
				this.state.period = v;
				if (v !== "Custom" || (this.state.from_date && this.state.to_date)) reload(); else this.renderFilterBar();
			},
		}));
		this.ref("group").on("click", (e) => {
			if ($(e.target).closest("[data-clear]").length) { this.closeDrop(); this.state.group_by = "None"; reload(); return; }
			this.openDrop($(e.currentTarget), {
				groups: [["", ["None", "Sales person", "Customer", "Brand", "Supplier", "Status", "Month"]]], value: this.state.group_by,
				pick: (v) => { this.state.group_by = v; reload(); },
			});
		});
		["status", "sales_person", "brand", "customer"].forEach((k) => this.ref("ms-" + k).on("click", (e) => {
			if ($(e.target).closest("[data-clear]").length) { this.closeDrop(); this.state[k] = []; reload(); return; }
			this.openDrop($(e.currentTarget), { multi: k, min: k === "customer" ? 2 : 0 });
		}));
		let t = null;
		this.ref("q").on("input", (e) => {
			clearTimeout(t);
			t = setTimeout(() => { this.state.q = $(e.currentTarget).val().trim(); reload(); }, 400);
		});
		this.ref("reset").on("click", () => {
			this.state = Object.assign(this.defaults(), { sort: this.state.sort, dir: this.state.dir });
			this.ref("q").val("");
			reload();
		});
		this.ref("export").on("click", () => this.exportCsv());
		$(document).off("mousedown.cofreport").on("mousedown.cofreport", (e) => {
			if (!this.$drop || !document.contains(e.target)) return;
			if ($(e.target).closest(this.$drop).length || $(e.target).closest(this.$dropBtn).length) return;
			this.closeDrop();
		});
	}

	// options for a multi-select: status list is local, the rest come from the server
	fetchOptions(key, txt, cb) {
		if (key === "status") {
			const go = () => cb(this.statusList.filter((x) => !txt || x.toLowerCase().includes(txt.toLowerCase())).map((x) => ({ value: x, label: x })));
			if (this.statusList) return go();
			frappe.call({ method: CIP_METHOD + "get_statuses", callback: (r) => { this.statusList = r.message || []; go(); } });
			return;
		}
		frappe.call({ method: CS_SEARCH, args: { kind: key, txt }, callback: (r) => cb(r.message || []) });
	}

	openDrop($btn, cfg) {
		const same = this.$dropBtn && this.$dropBtn[0] === $btn[0];
		this.closeDrop();
		if (same) return;
		const esc = frappe.utils.escape_html;
		const $d = $(`<div class="cs-dd ${cfg.multi ? "wide" : ""} ${cfg.groups && cfg.groups.length > 1 ? "tall" : ""}">
			${cfg.multi ? `<div class="cs-chips"></div><input class="cs-dd-q" placeholder="${__("Search")}" autocomplete="off">` : ""}
			<div class="cs-dd-list"></div>
			${cfg.multi ? `<div class="cs-dd-foot"><span class="cnt"></span><span><button type="button" data-a="clear">${__("Clear")}</button><button type="button" data-a="done">${__("Done")}</button></span></div>` : ""}
		</div>`);
		$btn.addClass("open").parent().append($d);
		if ($btn[0].getBoundingClientRect().left + 300 > window.innerWidth - 16) $d.addClass("right");
		this.$drop = $d; this.$dropBtn = $btn; this.dropDirty = false;
		const $list = $d.find(".cs-dd-list");

		if (cfg.groups) { // single choice
			$list.html(cfg.groups.map(([g, ts]) => (g ? `<div class="cs-grp">${g}</div>` : cfg.groups.length > 1 ? `<div class="cs-sep"></div>` : "")
				+ ts.map((t) => `<div class="cs-opt ${t === cfg.value ? "on" : ""}" data-v="${t}">${__(t)}</div>`).join("")).join(""));
			$list.on("click", ".cs-opt", (e) => { const v = $(e.currentTarget).attr("data-v"); this.closeDrop(); cfg.pick(v); });
			return;
		}

		const key = cfg.multi, sel = this.state[key];
		let rows = [], timer = null;
		const drawChips = () => {
			$d.find(".cs-chips").html(sel.map((v) => `<span class="cs-chip">${esc(this.label(key, v))}<span data-rm="${esc(v)}">✕</span></span>`).join(""));
			$d.find(".cnt").text(sel.length ? __("{0} selected", [sel.length]) : __("None selected = all"));
		};
		const drawList = () => {
			$list.html(rows.length ? rows.map((r) => {
				const on = sel.includes(r.value);
				return `<div class="cs-opt ${on ? "sel" : ""}" data-v="${esc(r.value)}"><span class="cs-ck">${on ? "✓" : ""}</span><span class="lbl">${esc(r.label)}</span>${r.label !== r.value ? `<small>${esc(r.value)}</small>` : ""}</div>`;
			}).join("") : `<div class="cs-hint">${__("No match")}</div>`);
		};
		const $q = $d.find(".cs-dd-q");
		const search = () => {
			const txt = ($q.val() || "").trim();
			if (txt.length < cfg.min) { rows = []; $list.html(`<div class="cs-hint">${__("Type {0}+ letters to search", [cfg.min])}</div>`); return; }
			this.fetchOptions(key, txt, (list) => {
				if (this.$drop !== $d) return;
				rows = list;
				rows.forEach((x) => (this.labels[key + ":" + x.value] = x.label));
				drawList();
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
		if (dirty) { this.state.page = 1; this.load(); }
	}

	// ---------- data ----------
	args(extra) {
		const s = this.state;
		return Object.assign({
			period: s.period, from_date: s.from_date, to_date: s.to_date,
			status: JSON.stringify(s.status), sales_person: JSON.stringify(s.sales_person),
			brand: JSON.stringify(s.brand), customer: JSON.stringify(s.customer),
			q: s.q, group_by: s.group_by, sort: s.sort, sort_dir: s.dir, page: s.page,
			cof: JSON.stringify(s.cof || []), snapshot: s.snapshot || "",
		}, extra || {});
	}

	load() {
		this.writeUrl(); // keep the address bar in step with the filters
		this.openG = {}; // grouped view: opened groups and their loaded lines
		this.ref("count").text(__("Loading…"));
		const ticket = (this.ticket = (this.ticket || 0) + 1);
		frappe.call({
			method: CIP_METHOD + "get_rows", args: this.args(),
			callback: (r) => { if (ticket === this.ticket) this.renderReport(r.message || {}); },
		});
	}

	cols() {
		return [
			["idx", "#", "40px", "r"],
			["cust", __("Customer · COF · Quote · Opp"), "minmax(230px,1.7fr)", "l"],
			["item", __("Item"), "minmax(170px,1.3fr)", "l"],
			["val", __("Selling · rate"), "140px", "r", "sell"],
			["buy", __("Buying · rate"), "140px", "r", "buy"],
			["orc", __("ORC"), "96px", "r"],
			["gp", __("Gross profit"), "112px", "r"],
			["np", __("Net profit"), "112px", "r"],
			["mg", __("Margin %"), "80px", "r"],
			["vendor", __("Supplier · Supplier quote"), "minmax(180px,1.2fr)", "l"],
			["sp", __("Sales person"), "130px", "l"],
		];
	}

	// lines of one group (grouped view), 50 at a time
	loadGroup(key, page) {
		const g = (this.openG[key] = this.openG[key] || { rows: [], total: 0, page: 0, loading: true });
		g.loading = true;
		this.renderReport(this.last);
		frappe.call({
			method: CIP_METHOD + "get_rows", args: this.args({ grp: key === "" ? "__none__" : key, page }),
			callback: (r) => {
				const m = r.message || {};
				if (!this.openG[key]) return; // closed meanwhile
				g.rows = page > 1 ? g.rows.concat(m.rows || []) : m.rows || [];
				g.total = cint((m.totals || {}).n);
				g.page = page;
				g.loading = false;
				this.renderReport(this.last);
			},
		});
	}

	renderReport(d) {
		this.last = d;
		const s = this.state, esc = frappe.utils.escape_html, cols = this.cols();
		const f = (x) => (x ? frappe.datetime.str_to_user(x) : "");
		const tot = d.totals || {}, rows = d.rows || [], has = d.has || {}, grouped = s.group_by !== "None";
		if (s.period !== "Custom" && d.period && s.from_date !== d.period.from) { // keep Custom dates ready with the current range
			s.from_date = d.period.from; s.to_date = d.period.to;
			this.dates.from_date.set_value(d.period.from);
			this.dates.to_date.set_value(d.period.to);
		}
		this.ref("subtitle").text(`${s.period !== "Custom" ? __(s.period) + " · " : ""}${f((d.period || {}).from)} – ${f((d.period || {}).to)}`
			+ (s.snapshot ? " · " + ({ pending_so: __("Only COFs waiting for a Sales Order"), draft: __("Only draft COFs") }[s.snapshot] || s.snapshot) + " " + __("(Reset to clear)") : "")
			+ (s.cof.length ? " · " + __("{0} selected COFs (Reset to clear)", [s.cof.length]) : ""));
		this.ref("count").text(__("{0} COFs · {1} item lines", [cint(tot.cofs).toLocaleString("en-IN"), cint(tot.n).toLocaleString("en-IN")]));
		this.ref("group-text").text(grouped
			? __("{0} groups by {1} · click a group to see its lines", [cint(d.groups_total).toLocaleString("en-IN"), __(s.group_by).toLowerCase()])
			: __("no grouping"));

		const tmpl = cols.map((c) => c[2]).join(" ");
		const money = (v, kind) => `<span class="cip-n ${kind || ""} ${flt(v) < 0 ? "neg" : ""}">${this.fmt(v)}</span>`;
		const pct = (m) => (m === null || m === undefined ? "—" : `<span class="cip-n ${m < 0 ? "neg" : m < 10 ? "low" : ""}">${flt(m).toFixed(1)}%</span>`);
		const link = (dt, name) => (name ? `<a href="${frappe.utils.get_form_link(dt, name)}" title="${esc(dt)}">${esc(name)}</a>` : "");
		const head = cols.map((c) => c[0] === "idx" ? `<span class="cip-th r">#</span>` : `<button type="button" class="cip-th ${c[3]} ${c[4] || ""}" data-sort="${c[0]}">${c[1]}<span>${s.sort === c[0] ? (s.dir === "asc" ? " ▲" : " ▼") : ""}</span></button>`).join("");
		const sums = (g, label, first) => cols.map((c) => {
			const v = { val: g.sell, buy: g.buy, orc: g.orc, gp: g.gp, np: g.np }[c[0]];
			if (c[0] === "idx") return `<span class="r">${first || ""}</span>`;
			if (c[0] === "cust") return `<span class="cip-glabel">${label}</span>`;
			if (c[0] === "mg") return `<span class="r">${pct(g.margin)}</span>`;
			return `<span class="r">${v === undefined ? "" : money(v, c[4])}</span>`;
		}).join("");
		const line = (r, no) => {
			const cells = {
				idx: `<span class="r cip-idx">${no}</span>`,
				cust: `<span class="l"><b class="cip-c">${esc(r.cust_name || r.customer || "")}</b><span class="cip-ids">${link("Customer Order Form", r.cof)}${link("Quotation", r.quotation)}${link("Opportunity", r.opportunity)}</span></span>`,
				item: `<span class="cip-item"><span class="l"><span class="cip-c">${esc(r.item_name || r.item_code || "")}</span><small>${esc(r.item_code || "")}${r.brand ? " · " + esc(r.brand) : ""}</small></span><span class="cip-qty">${__("Qty")} ${flt(r.qty)}</span></span>`,
				val: `<span class="r cip-amt">${money(r.sell, "sell")}<small class="cip-rate sell">${__("Rate")} <b>${this.fmt(r.rate)}</b></small></span>`,
				buy: `<span class="r cip-amt">${flt(r.buy) ? money(r.buy, "buy") + `<small class="cip-rate buy">${__("Rate")} <b>${this.fmt(r.brate)}</b></small>` : `<span class="cip-none">${__("No buying price")}</span>`}</span>`,
				orc: `<span class="r">${money(r.orc)}</span>`,
				gp: `<span class="r">${money(r.gp)}</span>`,
				np: `<span class="r"><b>${money(r.np)}</b></span>`,
				mg: `<span class="r">${pct(r.margin)}</span>`,
				vendor: `<span class="l"><span class="cip-c">${esc(r.supplier || "—")}</span><span class="cip-ids">${link("Supplier Quotation", r.sq)}</span></span>`,
				sp: `<span class="l cip-c">${esc(r.sales_person || "—")}</span>`,
			};
			return `<div class="cip-tr ${grouped ? "cip-in" : ""}" style="grid-template-columns:${tmpl}">${cols.map((c) => cells[c[0]]).join("")}</div>`;
		};

		let body = "";
		if (grouped) {
			body = (d.groups || []).map((g) => {
				const key = g.grp || "", o = this.openG[key];
				const label = `<span class="cip-tg">${o ? "▾" : "▸"}</span><b>${esc(key || __("(not set)"))}</b><small>${cint(g.n)} ${__("lines")} · ${cint(g.cofs)} ${__("COFs")}</small>`;
				let out = `<div class="cip-tr cip-gr ${o ? "open" : ""}" data-grp="${esc(key)}" style="grid-template-columns:${tmpl}">${sums(g, label)}</div>`;
				if (o) {
					out += o.rows.map((r, n) => line(r, n + 1)).join("");
					if (o.loading) out += `<div class="cip-gmore">${__("Loading…")}</div>`;
					else if (o.rows.length < o.total) out += `<div class="cip-gmore"><button type="button" class="cs-btn" data-gmore="${esc(key)}">${__("Show 50 more")}</button> ${__("{0} of {1} lines", [o.rows.length, o.total])}</div>`;
				}
				return out;
			}).join("");
		} else {
			const start = ((d.page || 1) - 1) * (d.page_len || 50);
			body = rows.map((r, n) => line(r, start + n + 1)).join("");
		}
		const has_any = grouped ? (d.groups || []).length : rows.length;
		this.ref("table").html(`
			<div class="cip-th-row" style="grid-template-columns:${tmpl}">${head}</div>
			${body || `<div class="cs-empty">${__("No COF lines for these filters")}</div>`}
			${has_any ? `<div class="cip-tr cip-tot" style="grid-template-columns:${tmpl}">${sums(tot, __("Total · all {0} lines", [cint(tot.n).toLocaleString("en-IN")]))}</div>` : ""}`);
		this.renderPager(grouped ? cint(d.groups_total) : cint(tot.n), d.page || 1, d.page_len || 50, grouped ? __("groups") : __("lines"));
		this.renderKpis(tot);
		const miss = [];
		if (!has.supplier) miss.push(__("supplier"));
		if (!has.sq) miss.push(__("supplier quotation"));
		if (!has.quotation) miss.push(__("quotation"));
		if (!has.opportunity) miss.push(__("opportunity"));
		this.ref("miss").text(miss.length ? __("Not found on COF: {0} link field. Those columns stay empty.", [miss.join(", ")]) : "").toggle(!!miss.length);
	}

	// cards at the top: totals of all filtered lines (not only this page)
	renderKpis(t) {
		const short = (v) => {
			v = flt(v);
			if (Math.abs(v) >= 1e7) return "₹" + (v / 1e7).toFixed(2) + " Cr";
			if (Math.abs(v) >= 1e5) return "₹" + (v / 1e5).toFixed(2) + " L";
			return this.fmt(v);
		};
		const pc = (a, b) => (flt(b) ? ((flt(a) / flt(b)) * 100).toFixed(1) + "%" : "—");
		const m = t.margin;
		const cards = [
			{ cls: "sell", l: __("Selling amount"), v: short(t.sell), s: __("{0} COFs · {1} item lines · before tax", [cint(t.cofs), cint(t.n)]) },
			{ cls: "buy", l: __("Buying amount"), v: short(t.buy), s: cint(t.nobuy) ? `<span class="warn">${__("{0} lines without buying price", [cint(t.nobuy)])}</span>` : __("{0} of selling", [pc(t.buy, t.sell)]) },
			{ cls: "", l: __("ORC amount"), v: short(t.orc), s: __("{0} of selling · {1} lines", [pc(t.orc, t.sell), cint(t.orc_n)]) },
			{
				cls: m === null || m === undefined ? "" : m < 0 ? "neg" : m < 10 ? "low" : "good", l: __("Margin"),
				v: m === null || m === undefined ? "—" : flt(m).toFixed(1) + "%", s: __("Net profit {0} · Gross {1}", [short(t.np), short(t.gp)])
			},
		];
		this.ref("kpis").html(cards.map((c) => `<div class="cip-kpi ${c.cls}"><span>${c.l}</span><b>${c.v}</b><small>${c.s}</small></div>`).join(""));
	}

	renderPager(total, page, len, what) {
		const pages = Math.max(1, Math.ceil(total / len));
		const from = total ? (page - 1) * len + 1 : 0, to = Math.min(total, page * len);
		const nums = [];
		for (let p = Math.max(1, page - 2); p <= Math.min(pages, page + 2); p++) nums.push(p);
		this.ref("pager").html(`<span>${__("Showing {0}–{1} of {2} {3}", [from, to, total.toLocaleString("en-IN"), what || __("lines")])}</span>
			<span class="cip-pg">
				<button type="button" class="cs-btn" data-pg="${page - 1}" ${page <= 1 ? "disabled" : ""}>‹ ${__("Prev")}</button>
				${nums.map((p) => `<button type="button" class="cs-btn ${p === page ? "on" : ""}" data-pg="${p}">${p}</button>`).join("")}
				<button type="button" class="cs-btn" data-pg="${page + 1}" ${page >= pages ? "disabled" : ""}>${__("Next")} ›</button>
			</span>`);
	}

	bindTable() {
		this.ref("table").on("click", ".cip-th", (e) => {
			const k = $(e.currentTarget).attr("data-sort");
			if (this.state.sort === k) this.state.dir = this.state.dir === "asc" ? "desc" : "asc";
			else { this.state.sort = k; this.state.dir = ["cust", "item", "vendor", "sp"].includes(k) ? "asc" : "desc"; }
			this.state.page = 1;
			this.load();
		});
		this.ref("table").on("click", ".cip-gr[data-grp]", (e) => {
			if ($(e.target).closest("a").length) return;
			const key = $(e.currentTarget).attr("data-grp");
			if (this.openG[key]) { delete this.openG[key]; this.renderReport(this.last); }
			else this.loadGroup(key, 1);
		});
		this.ref("table").on("click", "[data-gmore]", (e) => {
			const key = $(e.currentTarget).attr("data-gmore"), g = this.openG[key];
			if (g && !g.loading) this.loadGroup(key, g.page + 1);
		});
		this.ref("pager").on("click", "[data-pg]", (e) => {
			const p = cint($(e.currentTarget).attr("data-pg"));
			if (p < 1 || p === this.state.page) return;
			this.state.page = p;
			this.load();
			this.ref("table").closest(".cip-card")[0].scrollIntoView({ behavior: "smooth", block: "start" });
		});
	}

	exportCsv() {
		frappe.show_alert({ message: __("Preparing export…"), indicator: "blue" });
		frappe.call({
			method: CIP_METHOD + "get_rows", args: this.args({ all_rows: 1, page: 1 }),
			callback: (r) => {
				const rows = (r.message || {}).rows || [];
				const H = ["Customer", "Customer name", "COF", "Quotation", "Opportunity", "Date", "Status", "Item code", "Item name", "Brand", "Qty",
					"Sell rate", "Sell amount", "Buy rate", "Buy amount", "ORC", "Gross profit", "Net profit", "Margin %", "Supplier", "Supplier quotation", "Sales person"];
				const q = (v) => { v = v === null || v === undefined ? "" : String(v); return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
				const n = (v) => (v === null || v === undefined ? "" : Math.round(flt(v) * 100) / 100);
				const lines = [H.join(",")].concat(rows.map((x) => [x.customer, x.cust_name, x.cof, x.quotation, x.opportunity, x.dt, x.status, x.item_code, x.item_name, x.brand,
				n(x.qty), n(x.rate), n(x.sell), n(x.brate), n(x.buy), n(x.orc), n(x.gp), n(x.np), n(x.margin), x.supplier, x.sq, x.sales_person].map(q).join(",")));
				const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
				const a = document.createElement("a");
				a.href = URL.createObjectURL(blob);
				a.download = `COF Item-wise Profit ${frappe.datetime.nowdate()}.csv`;
				a.click();
				setTimeout(() => URL.revokeObjectURL(a.href), 2000);
			},
		});
	}
	// ── COF Item-wise Profit: added till here ──

	setActiveSidebar() {
		const route = frappe.get_route();
		const baseRoute = route[0]; // "cof-report"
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