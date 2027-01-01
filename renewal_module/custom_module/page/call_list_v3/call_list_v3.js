frappe.pages['call-list-v3'].on_page_load = function (wrapper) {
	new calllistv3page(wrapper);
};

frappe.pages['call-list-v3'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "call-list-v3");
	ensurecalllistv3Assets();
	bindcalllistv3ModalCloseHandlers();
	bindcalllistv3SidebarHandler();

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
		// Already on screen: only the URL changed (list / call / new form), so switch the view without rebuilding the page
		const page = frappe.call_list_v3_page;
		if (page && page.wrapper === pageWrapper && page.$root && document.body.contains(page.$root[0])) {
			page.setActiveSidebar();
			page.applyRoute();
			return;
		}
		loadSupportLayout(pageWrapper, () => {
			if (!frappe.call_list_v3_page || frappe.call_list_v3_page.wrapper !== pageWrapper) {
				frappe.call_list_v3_page = new calllistv3page(pageWrapper);
			}
			frappe.call_list_v3_page.render();
		});
	});
};

function ensurecalllistv3Assets() {
	if (!document.querySelector('link[data-call-list-v3-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
		link.setAttribute("data-call-list-v3-fonts", "1");
		document.head.appendChild(link);
	}

	if (!document.querySelector('link[data-call-list-v3-tabler-icons="1"]')) {
		const tabler = document.createElement("link");
		tabler.rel = "stylesheet";
		tabler.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css";
		tabler.setAttribute("data-call-list-v3-tabler-icons", "1");
		document.head.appendChild(tabler);
	}
}

// ---------------------------------------------------------------------
// PART 1 constants
// ---------------------------------------------------------------------
// Where the Call page sends "＋ Lead" / "＋ Opportunity" (they receive frappe.route_options with from_call, customer, contact…)
const CLV3_LEAD_ROUTE = ["lead-list"];
const CLV3_OPP_ROUTE = ["opp-list"];
const CLV3_CUSTOMER_ROUTE = ["customer-list"];
const CLV3_API = "renewal_module.custom_module.page.call_list_v3.call_list_v3.";
const CLV3_OUTCOME_GROUPS = {
	"Positive": ["Interested", "Requirement received", "Quote requested", "Demo requested", "Needs site visit"],
	"Later": ["Call back later", "Follow-up scheduled", "Sent details on email/WhatsApp"],
	"Negative": ["Not interested", "Already purchased", "Budget not approved", "Went with competitor"],
	"Not reached": ["No answer", "Busy", "Switched off", "Wrong number"],
};
const CLV3_OUTCOMES = [].concat(...Object.values(CLV3_OUTCOME_GROUPS));
function clv3OutcomeGroup(outcome) {
	if (outcome === "Requirement received") return "Req";
	for (const [g, list] of Object.entries(CLV3_OUTCOME_GROUPS)) {
		if (list.includes(outcome)) return g;
	}
	return "Other";
}
function clv3Slug(v) {
	return String(v || "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

let calllistv3ModalCloseHandlersBound = false;

/**
 * Attaches global click and keyboard (Escape) handlers to close any open
 * Bootstrap modals or Frappe msgprint dialogs that appear on this page.
 * Guards against double-binding with the `calllistv3ModalCloseHandlersBound` flag.
 */
function bindcalllistv3ModalCloseHandlers() {
	if (calllistv3ModalCloseHandlersBound) return;
	calllistv3ModalCloseHandlersBound = true;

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
		.off("click.calllistv3ModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']")
		.on("click.calllistv3ModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']", function (e) {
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

let calllistv3SidebarHandlerBound = false;

/**
 * Sidebar "Call Lists v3" clicked while the New call form has unsaved entries: ask before leaving.
 * Every other sidebar click is normal navigation (the URL changes, applyRoute shows the list).
 * Capture phase, because Frappe's own link handler stops the click before it reaches document.
 */
function bindcalllistv3SidebarHandler() {
	if (calllistv3SidebarHandlerBound) return;
	calllistv3SidebarHandlerBound = true;
	document.addEventListener("click", (e) => {
		if (e.ctrlKey || e.metaKey || e.shiftKey) return; // opening in a new tab / window
		if (!e.target.closest || !e.target.closest('.side-nav-link[data-page="call-list-v3"]')) return;
		const page = frappe.call_list_v3_page;
		if (!page || !page.$root || !page.ref("form-page").is(":visible") || !page.formDirty()) return;
		e.preventDefault();
		e.stopPropagation();
		frappe.confirm(__("Discard this call?"), () => page.goList());
	}, true);
}

class calllistv3page {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: "",
			single_column: true,
		});
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) {
				setTimeout(waitForContent, 50);
				return;
			}
			$content.empty().append(frappe.render_template("call_list_v3", {}));
			this.$content = $content;
			this.setActiveSidebar();
			this.init();
		};
		waitForContent();
	}

	setActiveSidebar() {
		const route = frappe.get_route();
		const baseRoute = route[0]; // "call-list-v3"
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

	// =====================================================================
	// PART 1 — Calls list (All calls + Scheduled agenda)
	// =====================================================================
	init() {
		this.st = {
			view: "list", tab: "All", scope: "My", direction: "", outcome: "", period: "",
			search: "", page: 1, page_size: 20, rows: [], total: 0, adv: [], activeSaved: null, sel: new Set(), customers: [],
			schScope: "My", schSearch: "", range: "week",
		};
		this.$root = this.$content.find(".clv3");
		this.bind();
		this.bindListTools();
		this.fBind();
		this.bindDetail();
		this.applyRoute();
	}

	// ================= URLs (same model as opp-list-v3) =================
	//   call-list-v3                list
	//   call-list-v3/CL-26-0420     call page
	//   call-list-v3/new            Log a call
	//   call-list-v3/new/schedule   Schedule a call
	// Buttons only change the URL (goList / goCall / goNew); applyRoute shows the matching view,
	// so browser Back / Forward, refresh and shared links all work.
	goList() {
		return frappe.set_route("call-list-v3");
	}

	goCall(name) {
		return frappe.set_route("call-list-v3", String(name));
	}

	goNew(status, opts) {
		this._newOpts = opts || null;
		return frappe.set_route(...["call-list-v3", "new"].concat(status === "Scheduled" ? ["schedule"] : []));
	}

	applyRoute() {
		const route = frappe.get_route() || [];
		if (route[0] !== "call-list-v3") return;
		const sub = route[1] || "";
		this.closeActivityForm();

		// Another page can open the form filled in:
		// frappe.route_options = { new_call: "log" | "schedule", party_doctype, party_name, contact, rel_dt, rel_name, subject }
		const ro = frappe.route_options;
		if (ro && ro.new_call) {
			frappe.route_options = null;
			this._newOpts = ro;
			if (sub !== "new") {
				frappe.route_flags.replace_route = true; // Back returns to the page the user came from
				this.goNew(ro.new_call === "schedule" ? "Scheduled" : "Held", ro);
				return;
			}
		}

		const prev = this._view;
		if (sub === "new") {
			if (prev === "form" && !this._newOpts) return; // keep what is typed
			const opts = this._newOpts;
			this._newOpts = null;
			this._view = "form";
			this.openNewCall(route[2] === "schedule" ? "Scheduled" : "Held", opts);
			return;
		}
		if (sub && sub !== "list") {
			this._view = "detail";
			this.openCall(sub);
			return;
		}
		this._view = "list";
		if (prev !== "list") this.showList();
	}

	// "Everyone" only for Administrator and System Manager. Other users see their own and their team's calls.
	scopeOpts() {
		const all = frappe.session.user === "Administrator" || (frappe.user_roles || []).includes("System Manager");
		return [["My", __("My calls")], ["Team", __("My team")]].concat(all ? [["All", __("Everyone")]] : []);
	}

	// ----- list filters <-> URL, e.g. call-list-v3?tab=Held&owner=Team&date=this_week -----
	// [st key, URL name, default (left out of the URL)]
	urlKeys() {
		return [["view", "view", "list"], ["tab", "tab", "All"], ["scope", "owner", "My"], ["direction", "direction", ""], ["outcome", "outcome", ""],
			["period", "date", ""], ["page_size", "size", 20], ["activeSaved", "saved", null],
			["schScope", "sch_owner", "My"], ["schSearch", "sch_search", ""], ["range", "range", "week"]];
	}

	syncUrl() {
		if (this._view !== "list" || !/^\/app\/call-list-v3(\/list)?\/?$/.test(window.location.pathname)) return;
		const s = this.st;
		const q = new URLSearchParams();
		this.urlKeys().forEach(([k, name, def]) => {
			if (s[k] && s[k] !== def) q.set(name, s[k]);
		});
		(s.customers || []).forEach((c) => q.append("customer", c));
		if ((s.adv || []).length) q.set("filters", JSON.stringify(s.adv.map((c) => c.slice(0, 4))));
		const qs = q.toString();
		window.history.replaceState(window.history.state, "", window.location.pathname + (qs ? "?" + qs : ""));
	}

	// Refresh, Back and shared links: take the filters from the URL. No filters in the URL = keep the current ones.
	readUrl() {
		const q = new URLSearchParams(window.location.search);
		const s = this.st;
		const quick = this.quickDefs();
		const allowed = {
			view: ["list", "sch"], tab: ["All", "Today", "Scheduled", "Held", "Not Responding", "Cancelled"],
			range: ["week", "next", "month"], schScope: this.scopeOpts().map((o) => o[0]), page_size: ["20", "100", "500", "1000"],
			...Object.fromEntries(Object.keys(quick).map((k) => [k, quick[k].opts.map((o) => o[0])])),
		};
		const names = this.urlKeys().map((x) => x[1]).concat("customer", "filters");
		if (names.some((n) => q.has(n))) {
			this.urlKeys().forEach(([k, name, def]) => {
				const v = q.get(name);
				s[k] = v === null || (allowed[k] && !allowed[k].includes(v)) ? def : k === "page_size" ? +v : v;
			});
			s.customers = q.getAll("customer");
			let adv = [];
			try {
				adv = JSON.parse(q.get("filters") || "[]");
			} catch (e) {
				// broken link: ignore the conditions
			}
			s.adv = (Array.isArray(adv) ? adv : []).filter((c) => Array.isArray(c) && c.length === 4)
				.map(([dt, fn, op, v]) => [dt, fn, op, v, dt === "Call List" ? fn : `${dt}:${fn}`]);
			if (s.adv.length) this.advFieldList().then(() => this.paintChips()).catch(() => {}); // field names for the chips
			// Frappe also copies the URL into route_options, which would filter the next standard list opened
			names.forEach((n) => frappe.route_options && delete frappe.route_options[n]);
		}
		this.ref("sch-search").val(s.schSearch);
		const esc = frappe.utils.escape_html;
		this.$root.find("select[data-filter='sch-scope']").html(this.scopeOpts().map((o) => `<option value="${o[0]}">${esc(o[1])}</option>`).join("")).val(s.schScope);
	}

	ref(name) {
		return this.$root.find(`[data-ref="${name}"]`);
	}

	api(method, args) {
		return new Promise((resolve, reject) => {
			frappe.call({
				method: CLV3_API + method,
				args: args || {},
				callback: (r) => resolve(r.message || {}),
				error: (e) => reject(e),
			});
		});
	}

	bind() {
		const me = this;
		const $r = this.$root;

		$r.on("click", ".clv3-seg-btn[data-view]", function () {
			me.st.view = $(this).data("view");
			me.paintView();
			if (me.st.view === "sch") me.loadScheduled();
		});

		$r.on("click", "[data-act='log']", () => me.goNew("Held"));
		$r.on("click", "[data-act='schedule']", () => me.goNew("Scheduled"));

		$r.on("click", ".clv3-kp", function () {
			const go = $(this).data("go");
			if (go === "sch") {
				me.st.view = "sch";
				me.paintView();
				me.loadScheduled();
				return;
			}
			if (go === "leads") {
				frappe.set_route("List", "Lead", { custom_source_call: ["is", "set"] });
				return;
			}
			me.st.view = "list";
			me.st.tab = go;
			if (go === "Today") me.st.period = "today";
			if (go === "Held" || go === "Not Responding") me.st.period = "this_week";
			me.paintView();
			me.reload();
		});

		$r.on("click", ".clv3-tab", function () {
			me.st.tab = $(this).data("tab");
			me.reload();
		});

		let t;
		this.ref("search").on("input", function () {
			clearTimeout(t);
			const v = $(this).val();
			t = setTimeout(() => {
				me.st.search = v;
				me.reload();
			}, 350);
		});

		$r.on("change", "select[data-filter]", function () {
			const f = $(this).data("filter");
			const v = $(this).val();
			if (f === "sch-scope") {
				me.st.schScope = v;
				me.loadScheduled();
				return;
			}
			me.st[f] = v;
			me.reload();
		});

		// row → call page (Part 3). Until then it opens the Call List form.
		$r.on("click", ".clv3-row", function (e) {
			if ($(e.target).closest("button, a, input, .clvf-ck").length) return;
			me.goCall($(this).data("name"));
		});

		$r.on("click", "[data-done]", function (e) {
			e.stopPropagation();
			me.markDone($(this).data("done"));
		});
		$r.on("click", "[data-rs]", function (e) {
			e.stopPropagation();
			me.reschedule($(this).data("rs"));
		});

		let ts;
		this.ref("sch-search").on("input", function () {
			clearTimeout(ts);
			const v = $(this).val();
			ts = setTimeout(() => {
				me.st.schSearch = v;
				me.loadScheduled();
			}, 350);
		});
		$r.on("click", ".clv3-seg-btn[data-range]", function () {
			me.st.range = $(this).data("range");
			me.loadScheduled();
		});
	}

	reload() {
		this.st.page = 1;
		this.st.sel.clear();
		this.load();
	}

	load(append) {
		const s = this.st;
		const tbody = this.ref("rows");
		this.syncUrl();
		if (!append) tbody.html(`<tr><td colspan="8" class="clv3-empty">Loading…</td></tr>`);
		this.api("get_list_data", {
			tab: s.tab, scope: s.scope, direction: s.direction, outcome: s.outcome,
			search: s.search, period: s.period, page: s.page, page_size: s.page_size,
			adv: JSON.stringify((s.adv || []).map((c) => c.slice(0, 4))),
			customers: JSON.stringify(s.customers || []),
		}).then((d) => {
			s.rows = append ? s.rows.concat(d.records || []) : (d.records || []);
			s.total = d.total_count || 0;
			this.counts = d.tab_counts || {};
			this.kpi = d.kpis || {};
			this.custTitles = Object.assign(this.custTitles || {}, d.customer_titles || {});
			this.paintKpis();
			this.paintTabs();
			this.paintBar();
			this.paintChips();
			this.paintRows();
		}).catch(() => {
			tbody.html(`<tr><td colspan="8" class="clv3-empty">Could not load calls.</td></tr>`);
		});
	}

	loadScheduled(silent) {
		const s = this.st;
		const box = this.ref("groups");
		this.syncUrl();
		if (!silent) box.html(`<div class="clv3-card clv3-empty">Loading…</div>`);
		this.$root.find(".clv3-seg-btn[data-range]").each(function () {
			$(this).toggleClass("on", $(this).data("range") === s.range);
		});
		this.api("get_scheduled_calls", { scope: s.schScope, search: s.schSearch, range: s.range }).then((d) => {
			this.sch = d.records || [];
			this.schToday = d.today || frappe.datetime.get_today();
			this.ref("sch-badge").text(this.sch.length).toggle(this.sch.length > 0);
			if (!silent || s.view === "sch") this.paintScheduled();
		});
	}

	paintView() {
		this.syncUrl();
		const v = this.st.view;
		this.$root.find(".clv3-seg-btn[data-view]").each(function () {
			$(this).toggleClass("on", $(this).data("view") === v);
		});
		this.ref("list-view").toggle(v === "list");
		this.ref("sch-view").toggle(v === "sch");
		this.paintKpis();
	}

	paintKpis() {
		const k = this.kpi || {};
		const s = this.st;
		const tile = (go, t, n, sub, color, on) => `
			<button class="clv3-kp${on ? " on" : ""}" data-go="${go}">
				<span class="clv3-kp-t">${t}</span>
				<b class="clv3-kp-n" style="color:${color}">${n}</b>
				<span class="clv3-kp-s">${sub}</span>
			</button>`;
		const list = s.view === "list";
		const overdue = k.overdue || 0;
		this.ref("kpis").html([
			tile("Today", __("Today"), k.today || 0, `${k.today_held || 0} held · ${k.today_todo || 0} to do`, "#161a33", list && s.tab === "Today"),
			tile("sch", __("Scheduled"), k.scheduled || 0, overdue ? `<span class="clv3-red">${overdue} overdue</span>` : __("none overdue"), "#2f4de0", s.view === "sch"),
			tile("Held", __("Held this week"), k.held_week || 0, k.avg_min ? `avg ${k.avg_min} min` : "—", "#16a34a", list && s.tab === "Held"),
			tile("Not Responding", __("Not responding"), k.not_responding_week || 0, __("try again"), "#be123c", list && s.tab === "Not Responding"),
			tile("leads", __("Leads from calls"), k.leads_week || 0, __("this week"), "#7c3aed", false),
		].join(""));
		this.paintViewButtons();
	}

	paintViewButtons() {
		const v = this.st.view;
		this.$root.find(".clv3-seg-btn[data-view]").each(function () {
			$(this).toggleClass("on", $(this).data("view") === v);
		});
	}

	paintTabs() {
		const c = this.counts || {};
		const tabs = [["All", "All"], ["Today", "Today"], ["Scheduled", "Scheduled"], ["Held", "Held"], ["Not Responding", "Not responding"], ["Cancelled", "Cancelled"]];
		this.ref("tabs").html(tabs.map(([k, l]) => `
			<button class="clv3-tab${this.st.tab === k ? " on" : ""}" data-tab="${k}">${__(l)}<span class="clv3-tab-n">${c[k] != null ? c[k] : ""}</span></button>`).join(""));
	}

	paintRows() {
		const s = this.st;
		const esc = frappe.utils.escape_html;
		const tbody = this.ref("rows");
		if (!s.rows.length) {
			tbody.html(`<tr><td colspan="8" class="clv3-empty">${__("No calls match these filters.")}</td></tr>`);
		} else {
			tbody.html(s.rows.map((r) => {
				const out = r.direction !== "Inbound";
				const w = this.when(r);
				const con = [r.contact_name, r.contact_role].filter(Boolean).join(" · ");
				const og = clv3OutcomeGroup(r.outcome);
				return `
				<tr class="clv3-row${s.sel.has(r.name) ? " selected" : ""}" data-name="${esc(r.name)}">
					<td class="clvf-ck"><input type="checkbox" class="clvf-chk clvf-row-chk" data-name="${esc(r.name)}" ${s.sel.has(r.name) ? "checked" : ""} aria-label="${__("Select")}"></td>
					<td><div class="clv3-call">
						<span class="clv3-dir ${out ? "out" : "in"}"><i class="ti ${out ? "ti-arrow-up-right" : "ti-arrow-down-left"}"></i></span>
						<div class="clv3-min0"><b class="clv3-b">${esc(r.subject || __("(no subject)"))}</b><span class="clv3-sub">${esc(r.name)}</span></div>
					</div></td>
					<td class="clvf-cust-cell"><b class="clv3-b clvf-1l" title="${esc(r.party_display || "")}">${esc(r.party_display || "—")}</b><span class="clv3-sub2 clvf-1l">${esc(con)}</span></td>
					<td><span class="clv3-blk">${w.when}</span><span class="clv3-sub${w.late ? " clv3-red" : ""}">${w.sub}</span></td>
					<td><span class="clv3-pill st-${clv3Slug(r.status)}">${esc(__(r.status || "—"))}</span></td>
					<td>${r.outcome ? `<span class="clv3-pill og-${clv3Slug(og)}">${esc(r.outcome)}</span>` : `<span class="clv3-dash">—</span>`}</td>
					<td class="clvf-nowrap">${esc(r.owner_name || "")}</td>
					<td class="clv3-act">${r.status === "Scheduled" ? `<button class="clv3-done" data-done="${esc(r.name)}"><i class="ti ti-check"></i> ${__("Done")}</button>` : ""}<span class="clv3-chev">›</span></td>
				</tr>`;
			}).join(""));
		}
		this.paintFoot();
		this.paintSelection();
	}

	// "Today, 3:00 PM" / "Wed 16 Dec, 10:30 AM" + "in 2 h" / "overdue 1 h" / "15 min"
	when(r) {
		const today = frappe.datetime.get_today();
		const d = r.start_date;
		if (!d) return { when: "—", sub: "", late: false };
		const time = r.start_time ? this.fmtTime(r.start_time) : "";
		const day = d === today ? __("Today") : d === frappe.datetime.add_days(today, -1) ? __("Yesterday") : d === frappe.datetime.add_days(today, 1) ? __("Tomorrow") : moment(d).format("ddd D MMM");
		let sub = "";
		let late = false;
		if (r.status === "Scheduled") {
			const at = moment(`${d} ${r.start_time || "00:00:00"}`);
			const mins = at.diff(moment(), "minutes");
			if (mins < 0) {
				late = true;
				sub = __("overdue {0}", [this.ago(-mins)]);
			} else {
				sub = __("in {0}", [this.ago(mins)]);
			}
		} else if (r.status === "Held") {
			sub = r.minutes ? `${r.minutes} min` : "";
		} else {
			sub = "—";
		}
		return { when: time ? `${day}, ${time}` : day, sub, late };
	}

	ago(mins) {
		if (mins < 60) return `${Math.max(1, mins)} min`;
		if (mins < 60 * 24) return `${Math.round(mins / 60)} h`;
		return `${Math.round(mins / 1440)} d`;
	}

	fmtTime(t) {
		return moment(t, "HH:mm:ss").format("h:mm A");
	}

	paintScheduled() {
		const esc = frappe.utils.escape_html;
		const today = this.schToday || frappe.datetime.get_today();
		const tomorrow = frappe.datetime.add_days(today, 1);
		const groups = [
			{ key: "over", t: __("Overdue"), sub: __("missed — call now or reschedule"), items: [], cls: "over" },
			{ key: "today", t: __("Today"), sub: moment(today).format("ddd D MMM"), items: [], cls: "today" },
			{ key: "tom", t: __("Tomorrow"), sub: moment(tomorrow).format("ddd D MMM"), items: [], cls: "tom" },
			{ key: "later", t: this.st.range === "week" ? __("Later this week") : __("Later"), sub: "", items: [], cls: "later" },
		];
		const now = moment();
		(this.sch || []).forEach((c) => {
			const at = moment(`${c.start_date} ${c.start_time || "23:59:00"}`);
			if (at.isBefore(now)) groups[0].items.push(c);
			else if (c.start_date === today) groups[1].items.push(c);
			else if (c.start_date === tomorrow) groups[2].items.push(c);
			else groups[3].items.push(c);
		});
		const later = groups[3].items;
		if (later.length) {
			const a = moment(later[0].start_date);
			const b = moment(later[later.length - 1].start_date);
			groups[3].sub = a.isSame(b, "day") ? a.format("ddd D MMM") : `${a.format("D")} – ${b.format("D MMM")}`;
		}

		this.ref("groups").html(groups.filter((g) => g.key !== "over" || g.items.length).map((g) => {
			const n = g.items.length;
			const items = g.items.map((c) => {
				const at = moment(`${c.start_date} ${c.start_time || "00:00:00"}`);
				const mins = at.diff(now, "minutes");
				const ago = g.key === "over" ? __("{0} late", [this.ago(-mins)]) : g.key === "today" ? __("in {0}", [this.ago(mins)]) : at.format("ddd D MMM");
				const tel = (c.contact_phone || "").replace(/[^\d+]/g, "");
				return `
				<div class="clv3-ag-row clv3-row" data-name="${esc(c.name)}">
					<div><b class="clv3-ag-time ${g.cls}">${c.start_time ? this.fmtTime(c.start_time) : "—"}</b><div class="clv3-ag-ago">${ago}</div></div>
					<div class="clv3-min0">
						<div class="clv3-ag-title"><b>${esc(c.subject || "")}</b><span class="clv3-sub">${esc(c.name)}</span></div>
						<div class="clv3-ag-who">${esc(c.party_display || "")}${c.contact_name ? ` · <b>${esc(c.contact_name)}</b>` : ""}${c.contact_phone ? ` · ${esc(c.contact_phone)}` : ""}</div>
						${c.agenda ? `<div class="clv3-ag-agenda">${__("Agenda")}: ${esc(c.agenda)}</div>` : ""}
					</div>
					<div class="clv3-ag-btns">
						${tel ? `<a class="clv3-dial" href="tel:${tel}" aria-label="${__("Call")} ${esc(c.contact_name || "")}"><i class="ti ti-phone"></i></a>` : ""}
						<button class="clv3-btn clv3-btn-sm" data-rs="${esc(c.name)}">${__("Reschedule")}</button>
						<button class="clv3-done clv3-done-lg" data-done="${esc(c.name)}"><i class="ti ti-check"></i> ${__("Done")}</button>
					</div>
				</div>`;
			}).join("");
			return `
			<section class="clv3-ag clv3-ag-${g.cls}">
				<div class="clv3-ag-head"><span class="clv3-ag-dot ${g.cls}"></span><h2>${g.t}</h2><span class="clv3-ag-hsub">${g.sub ? g.sub + " · " : ""}${n} ${n === 1 ? __("call") : __("calls")}</span></div>
				${items || `<div class="clv3-ag-empty">${__("Nothing scheduled.")}</div>`}
			</section>`;
		}).join(""));
	}

	markDone(name) {
		const c = (this.st.view === "sch" ? this.sch : this.st.rows || []).find((x) => x.name === name) || {};
		const d = new frappe.ui.Dialog({
			title: __("Mark {0} as done", [name]),
			fields: [{ fieldname: "box", fieldtype: "HTML" }],
			primary_action_label: __("Save as done"),
			primary_action: () => {
				const v = this.doneValues(d.$wrapper);
				if (!v) return;
				this.api("mark_done", Object.assign({ name }, v)).then((res) => {
					d.hide();
					frappe.show_alert({ message: __("{0} marked {1}", [name, __(res.status)]), indicator: "green" });
					this.reload();
					this.loadScheduled(this.st.view !== "sch");
				}).catch(() => {}); // the server message is already shown
			},
		});
		d.fields_dict.box.$wrapper.html(`<div class="clvd-box clvd-done-dlg">${this.doneFields(c)}</div>`);
		const $box = d.fields_dict.box.$wrapper;
		this.bindTime((sel, fn) => $box.on("click", sel, fn), $box);
		d.show();
	}

	// ----- Mark as done (call page, list and agenda): outcome, when the call really took place, notes -----
	// c = {start_date, start_time, minutes} as planned
	doneFields(c) {
		const esc = frappe.utils.escape_html;
		const today = frappe.datetime.get_today();
		const len = c.minutes || 15;
		const plan = c.start_date && c.start_time ? moment(`${c.start_date} ${c.start_time}`, "YYYY-MM-DD HH:mm:ss") : null;
		let st, en;
		if (plan && c.start_date === today && !plan.isAfter(moment())) {
			st = plan.format("HH:mm");
			en = this.fAdd(st, len);
		} else { // called on another day or earlier than planned: it has just ended
			const now = moment();
			en = now.minutes(Math.floor(now.minutes() / 5) * 5).format("HH:mm");
			st = this.fAdd("00:00", Math.max(0, this.fMins(en) - len));
		}
		const other = c.start_date && c.start_date !== today;
		return `<div class="clvd-g3 clvd-g4">
				<div class="clv3-field"><label class="clv3-lab">${__("Outcome")} *</label><select class="clv3-in clv3-sel" data-dbox="outcome"><option value="">${__("Select outcome")}</option>${Object.keys(CLV3_OUTCOME_GROUPS).map((g) => `<optgroup label="${esc(__(g))}">${CLV3_OUTCOME_GROUPS[g].map((o) => `<option value="${esc(o)}">${esc(__(o))}</option>`).join("")}</optgroup>`).join("")}</select></div>
				<div class="clv3-field"><label class="clv3-lab">${__("Call date")} *</label><input type="date" class="clv3-in" data-dbox="cdate" value="${today}" max="${today}">${other ? `<small class="clvd-plan">${__("Planned for {0}", [moment(c.start_date).format("ddd D MMM YYYY")])}</small>` : ""}</div>
				<div class="clv3-field"><label class="clv3-lab">${__("Start time")}</label>${this.timeField("start", st)}</div>
				<div class="clv3-field"><label class="clv3-lab">${__("End time")}</label>${this.timeField("end", en)}</div>
			</div>
			<div class="clv3-field"><label class="clv3-lab">${__("Notes")}</label><textarea class="clv3-ta" rows="2" data-dbox="notes" placeholder="${__("What did the customer say?")}"></textarea></div>`;
	}

	// null = something is missing or wrong (the user is told)
	doneValues($w) {
		const val = (k) => $w.find(`[data-dbox='${k}']`).val() || "";
		const warn = (message) => {
			frappe.show_alert({ message, indicator: "orange" });
			return null;
		};
		if (!val("outcome")) return warn(__("Pick the outcome first"));
		if (!val("cdate")) return warn(__("Pick the date of the call"));
		if (moment(`${val("cdate")} ${val("start")}`, "YYYY-MM-DD HH:mm").isAfter(moment())) return warn(__("The call date and start time can't be in the future"));
		if (val("end") < val("start")) return warn(__("End time is before the start time"));
		return { outcome: val("outcome"), notes: val("notes"), date: val("cdate"), start_time: val("start") + ":00", end_time: val("end") + ":00" };
	}

	reschedule(name) {
		const c = (this.sch || []).find((x) => x.name === name) || {};
		const d = new frappe.ui.Dialog({
			title: __("Reschedule {0}", [name]),
			fields: [
				{ fieldname: "date", label: __("New date"), fieldtype: "Date", reqd: 1, default: c.start_date > frappe.datetime.get_today() ? c.start_date : moment().add(1, "day").format("YYYY-MM-DD") },
				{ fieldname: "time", label: __("New time"), fieldtype: "Time", reqd: 1, default: c.start_time || "10:00:00" },
			],
			primary_action_label: __("Reschedule"),
			primary_action: (v) => {
				this.api("reschedule_call", { name, date: v.date, time: v.time }).then(() => {
					d.hide();
					frappe.show_alert({ message: __("{0} rescheduled", [name]), indicator: "green" });
					this.loadScheduled();
					this.reload();
				});
			},
		});
		d.show();
	}

	// ================= LIST FILTERS (same as opp-list): quick buttons, Filter, Saved filters, chips, footer, checkboxes =================
	fbChev() {
		return `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6l6 -6"></path></svg>`;
	}

	quickDefs() {
		return {
			direction: { label: __("Direction"), def: "", opts: [["", __("All directions")], ["Outbound", "↗ " + __("Outbound")], ["Inbound", "↙ " + __("Inbound")]] },
			outcome: { label: __("Outcome"), def: "", opts: [["", __("All outcomes")]].concat(Object.keys(CLV3_OUTCOME_GROUPS).map((g) => [g, __(g)])) },
			scope: { label: __("Owner"), def: "My", opts: this.scopeOpts() },
			// no button: set only by the cards on top ("this week") and old saved filters, shown as a chip
			period: { label: __("Date"), def: "", hidden: true, opts: [["", __("Any time")], ["today", __("Today")], ["this_week", __("This week")], ["last_week", __("Last week")], ["this_month", __("This month")], ["last_month", __("Last month")]] },
		};
	}

	paintBar() {
		const esc = frappe.utils.escape_html;
		const s = this.st;
		const defs = this.quickDefs();
		const chev = this.fbChev();
		const nC = (s.customers || []).length;
		const custBtn = `<span class="clvf-fb"><button class="clvf-fbtn ${nC ? "on" : ""}" data-l="custbtn"><span class="lbl">${__("Customer")}</span>${nC ? `<span class="bd">${nC}</span>` : ""}${chev}</button></span>`;
		this.paintFilterBtns(this.ref("fbtns"), custBtn + Object.keys(defs).filter((k) => !defs[k].hidden).map((k) => {
			const d = defs[k];
			const cur = d.opts.find((o) => o[0] === s[k]) || d.opts[0];
			const on = s[k] !== d.def;
			const lbl = k === "scope" ? cur[1] : (on ? cur[1] : d.label);
			return `<span class="clvf-fb"><button class="clvf-fbtn ${on ? "on" : ""}" data-pick="${k}"><span class="lbl">${esc(lbl)}</span>${chev}</button></span>`;
		}).join(""));

		const nAdv = (s.adv || []).length;
		this.paintFilterBtns(this.ref("fmore"), `
			<span class="clvf-fb" data-l="advwrap"><button class="clvf-fbtn ${nAdv ? "on" : ""}" data-l="advbtn">
				<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 6h16M7 12h10M10 18h4"></path></svg>
				<span class="lbl">${__("Filter")}</span>${nAdv ? `<span class="bd">${nAdv}</span>` : ""}${chev}
			</button></span>
			<span class="clvf-fb" data-l="svwrap"><button class="clvf-fbtn ${s.activeSaved ? "on" : ""}" data-l="svbtn">
				<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 7v14l-6 -4l-6 4v-14a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4z"></path></svg>
				<span class="lbl">${esc(s.activeSaved || __("Saved filters"))}</span>${chev}
			</button></span>`);
		this.ref("rc").html(`<strong>${s.total || 0}</strong> ${__("calls")}`);
	}

	// The bar is repainted whenever a list load finishes: with a popup open, change only the buttons so it stays open
	paintFilterBtns($box, html) {
		if (!$box.find(".clvf-pop").length) {
			$box.html(html);
			return;
		}
		const $new = $("<div>").html(html).children(".clvf-fb");
		$box.children(".clvf-fb").each((i, el) => {
			$(el).children(".clvf-fbtn").replaceWith($new.eq(i).children(".clvf-fbtn"));
		});
	}

	// Closing a picker by clicking outside keeps what was ticked (same as opp-list)
	closePops() {
		const fn = this._pendingPick;
		this._pendingPick = null;
		if (fn) fn();
		this.$root.find("[data-ref='list-view'] .clvf-pop").remove();
	}

	// Keep the whole popover (search, list and Clear / Done) inside the screen
	fitPop($p) {
		const el = $p[0];
		if (!el) return;
		const top = el.getBoundingClientRect().top;
		const room = Math.max(220, window.innerHeight - top - 16);
		const fixed = $p.find(".q").outerHeight() + $p.find(".ft").outerHeight() + 4;
		$p.css("max-height", room + "px");
		$p.find(".ls").css("max-height", Math.max(120, Math.min(340, room - fixed)) + "px");
	}

	openQuick(kind, $host) {
		const esc = frappe.utils.escape_html;
		const d = this.quickDefs()[kind];
		const $p = $(`<span class="clvf-pop clvf-pop-status">${d.opts.map(([v, l]) => `
			<button type="button" class="op ${this.st[kind] === v ? "on" : ""}" data-v="${esc(v)}"><b>${esc(l)}</b></button>`).join("")}</span>`).appendTo($host);
		$p.on("click", (e) => e.stopPropagation());
		$p.on("click", "[data-v]", (e) => {
			this.st[kind] = String($(e.currentTarget).data("v"));
			this.st.activeSaved = null;
			$p.remove();
			this.reload();
		});
	}

	custColor(name) {
		const P = [["#fde8ec", "#be123c"], ["#e0efff", "#1d4ed8"], ["#ede9fe", "#6d28d9"], ["#fff1e6", "#c2410c"], ["#e6f7ef", "#047857"], ["#eef2ff", "#3730a3"]];
		let h = 0;
		for (const ch of String(name || "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
		return P[h % P.length];
	}

	// Customer filter: search customers (name, account manager, territory) — tick several, then Done
	openCustomers($host) {
		const esc = frappe.utils.escape_html;
		const picked = (this.st.customers || []).slice();
		this.custTitles = this.custTitles || {};
		let dirty = false;
		const $p = $(`<span class="clvf-pop clvf-cust">
			<span class="q"><input placeholder="${__("Search customer, manager, territory")}" autocomplete="off"></span>
			<span class="ls"><span class="clvf-ls-msg">${__("Loading…")}</span></span>
			<span class="ft"><button type="button" class="clr">${__("Clear")}</button><button type="button" class="ok">${__("Done")}</button></span>
		</span>`).appendTo($host);
		$p.on("click", (e) => e.stopPropagation());
		this.fitPop($p);

		let seq = 0;
		const search = (q) => {
			const my = ++seq;
			this.api("search_call_customers", { txt: q || "", picked: JSON.stringify(picked) }).then((rows) => {
				if (my !== seq) return;
				rows = rows || [];
				rows.forEach((r) => (this.custTitles[r.name] = r.title));
				rows.sort((a, b) => (picked.includes(b.name) ? 1 : 0) - (picked.includes(a.name) ? 1 : 0));
				$p.find(".ls").html(rows.length ? rows.map((r) => {
					const on = picked.includes(r.name);
					const [bg, fg] = this.custColor(r.title);
					const sub = [r.am_name, r.territory].filter(Boolean).join(" · ");
					return `<button type="button" class="it ${on ? "on" : ""}" data-val="${esc(r.name)}">
						<input type="checkbox" class="clvf-chk" ${on ? "checked" : ""} tabindex="-1" style="pointer-events:none">
						<span class="clvf-cav" style="background:${bg};color:${fg}">${esc(this.fIni(r.title))}</span>
						<span class="clvf-min0"><b>${esc(r.title)}</b><span class="s">${esc(sub)}${r.doctype === "Prospect" ? ` · <i>${__("Prospect")}</i>` : ""}</span></span>
					</button>`;
				}).join("") : `<span class="clvf-ls-msg">${__("No matching customers")}</span>`);
				this.fitPop($p);
			});
		};
		search("");
		let t;
		$p.find(".q input").on("input", (e) => {
			clearTimeout(t);
			const v = $(e.target).val();
			t = setTimeout(() => search(v), 300);
		}).trigger("focus");
		$p.on("click", ".it", (e) => {
			const v = String($(e.currentTarget).data("val"));
			const i = picked.indexOf(v);
			if (i >= 0) picked.splice(i, 1);
			else picked.push(v);
			dirty = true;
			$(e.currentTarget).toggleClass("on", i < 0).find(".clvf-chk").prop("checked", i < 0);
		});
		const apply = () => {
			this._pendingPick = null;
			this.st.customers = picked.slice();
			this.st.activeSaved = null;
			$p.remove();
			this.reload();
		};
		this._pendingPick = () => {
			if (dirty) apply();
		};
		$p.find(".ok").on("click", apply);
		$p.find(".clr").on("click", () => {
			picked.length = 0;
			apply();
		});
	}

	async advFieldList() {
		if (this.advFields) return this.advFields;
		await new Promise((res) => frappe.model.with_doctype("Call List", res));
		const OK = ["Data", "Link", "Select", "Date", "Datetime", "Time", "Currency", "Int", "Float", "Percent", "Check", "Small Text", "Text", "Long Text", "Dynamic Link", "Autocomplete", "Duration"];
		const meta = frappe.get_meta("Call List");
		const std = [
			{ fieldname: "name", label: __("ID"), fieldtype: "Link", options: "Call List" },
			{ fieldname: "owner", label: __("Created By"), fieldtype: "Link", options: "User" },
			{ fieldname: "creation", label: __("Created On"), fieldtype: "Datetime" },
			{ fieldname: "modified", label: __("Last Updated On"), fieldtype: "Datetime" },
		];
		const seen = new Set(std.map((f) => f.fieldname));
		const parent = std.concat((meta.fields || []).filter((f) => OK.includes(f.fieldtype) && f.label && !seen.has(f.fieldname)))
			.map((f) => ({ doctype: "Call List", fieldname: f.fieldname, key: f.fieldname, label: f.label, fieldtype: f.fieldtype, options: f.options }));
		const child = [];
		for (const cf of (meta.fields || []).filter((f) => f.fieldtype === "Table" && f.options)) {
			await new Promise((res) => frappe.model.with_doctype(cf.options, res));
			const cm = frappe.get_meta(cf.options);
			((cm && cm.fields) || []).filter((f) => OK.includes(f.fieldtype) && f.label).forEach((f) => {
				child.push({ doctype: cf.options, fieldname: f.fieldname, key: `${cf.options}:${f.fieldname}`, label: `${cf.label || cf.options}: ${f.label}`, fieldtype: f.fieldtype, options: f.options });
			});
		}
		this.advFields = parent.concat(child);
		return this.advFields;
	}

	advOps(ft) {
		if (ft === "Check") return [["=", __("Equals")], ["!=", __("Not Equals")], ["is", __("Is")]];
		if (["Date", "Datetime"].includes(ft)) {
			return [["=", __("On")], ["!=", __("Not On")], [">", __("After")], ["<", __("Before")], [">=", __("On or After")], ["<=", __("On or Before")],
				["Between", __("Between")], ["Timespan", __("Timespan")], ["is", __("Is")]];
		}
		if (["Currency", "Int", "Float", "Percent", "Duration"].includes(ft)) {
			return [["=", __("Equals")], ["!=", __("Not Equals")], [">", __("Greater Than")], ["<", __("Less Than")], [">=", __("Greater Than Or Equal To")],
				["<=", __("Less Than Or Equal To")], ["Between", __("Between")], ["in", __("In")], ["not in", __("Not In")], ["is", __("Is")]];
		}
		if (ft === "Select") return [["=", __("Equals")], ["!=", __("Not Equals")], ["in", __("In")], ["not in", __("Not In")], ["is", __("Is")]];
		return [["=", __("Equals")], ["!=", __("Not Equals")], ["like", __("Like")], ["not like", __("Not Like")], ["in", __("In")], ["not in", __("Not In")], ["is", __("Is")]];
	}

	async openAdv($host) {
		const esc = frappe.utils.escape_html;
		const fields = await this.advFieldList();
		// first open waits for the field list; the bar may have been repainted or clicked again meanwhile
		if (!$host[0].isConnected) $host = this.ref("fmore").find("[data-l='advwrap']");
		if ($host.find(".clvf-pop").length) return;
		const fmeta = (k) => fields.find((f) => f.key === k) || fields[0];
		const rows = (this.st.adv || []).map((c) => [c[4] || (c[0] === "Call List" ? c[1] : `${c[0]}:${c[1]}`), c[2], typeof c[3] === "string" ? c[3].replace(/^%|%$/g, "") : c[3]]);
		if (!rows.length) rows.push(["subject", "like", ""]);
		const SPANS = [["today", "Today"], ["yesterday", "Yesterday"], ["tomorrow", "Tomorrow"], ["this week", "This Week"], ["last week", "Last Week"], ["next week", "Next Week"],
			["this month", "This Month"], ["last month", "Last Month"], ["next month", "Next Month"], ["this quarter", "This Quarter"], ["last quarter", "Last Quarter"],
			["this year", "This Year"], ["last year", "Last Year"]];

		const $p = $(`<span class="clvf-pop clvf-adv">
			<span class="hd"><b>${__("Advanced filter")}</b><span>${__("All conditions must match")}</span></span>
			<span class="rows"></span>
			<span class="af">
				<button class="clr" type="button">${__("Clear all")}</button>
				<span class="clvf-adv-acts">
					<button class="cc" type="button">${__("Cancel")}</button>
					<button class="sv" type="button">${__("Save as Filter")}</button>
					<button class="ap" type="button">${__("Apply")}</button>
				</span>
			</span>
		</span>`).appendTo($host);
		$p.on("click", (e) => e.stopPropagation());

		const valInput = (f, op, v) => {
			const o = String(op || "").toLowerCase();
			if (o === "is") return `<select data-k="v"><option value="set" ${v === "set" ? "selected" : ""}>set</option><option value="not set" ${v === "not set" ? "selected" : ""}>not set</option></select>`;
			if (o === "timespan") return `<select data-k="v">${SPANS.map(([a, b]) => `<option value="${a}" ${a === v ? "selected" : ""}>${__(b)}</option>`).join("")}</select>`;
			if (o === "between") {
				const a = Array.isArray(v) ? v : ["", ""];
				const typ = ["Date", "Datetime"].includes(f.fieldtype) ? "date" : "number";
				return `<span class="clvf-btw"><input type="${typ}" data-k="v0" value="${esc(a[0] || "")}"><span>to</span><input type="${typ}" data-k="v1" value="${esc(a[1] || "")}"></span>`;
			}
			if (f.fieldtype === "Check") return `<select data-k="v"><option value="1" ${v == 1 ? "selected" : ""}>Yes</option><option value="0" ${v === "0" || v === 0 ? "selected" : ""}>No</option></select>`;
			if (f.fieldtype === "Select" && !["in", "not in"].includes(o)) {
				const opts = (f.options || "").split("\n").map((x) => x.trim()).filter(Boolean);
				return `<select data-k="v">${opts.map((x) => `<option value="${esc(x)}" ${x === v ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>`;
			}
			if (["Date", "Datetime"].includes(f.fieldtype)) return `<input type="date" data-k="v" value="${esc(v || "")}">`;
			if (f.fieldtype === "Link" && f.options) {
				return `<div class="clvf-v-link-wrap"><input type="text" data-k="v" class="clvf-v-link-input" data-doctype="${esc(f.options)}" value="${esc(Array.isArray(v) ? v.join(", ") : v || "")}" placeholder="${["in", "not in"].includes(o) ? __("Select or enter comma-separated") : __("Select {0}", [esc(f.label)])}" autocomplete="off"><div class="clvf-v-link-menu"><div class="clvf-v-link-list"></div></div></div>`;
			}
			const num = ["Currency", "Int", "Float", "Percent", "Duration"].includes(f.fieldtype);
			return `<input data-k="v" ${num ? 'type="number"' : ""} value="${esc(Array.isArray(v) ? v.join(", ") : v == null ? "" : v)}" placeholder="${["in", "not in"].includes(o) ? __("Values separated by commas") : num ? __("Number") : __("Text")}">`;
		};

		const draw = () => {
			$p.find(".rows").html(rows.map((r, i) => {
				const f = fmeta(r[0]);
				const ops = this.advOps(f.fieldtype);
				if (!ops.some((o) => o[0].toLowerCase() === String(r[1] || "").toLowerCase())) r[1] = ops[0][0];
				return `<span class="cr" data-i="${i}">
					<span class="lead">${i ? __("and") : __("where")}</span>
					<div class="clvf-f-drop">
						<button type="button" class="clvf-f-btn" data-act="toggle-f"><span class="f-txt">${esc(f.label)}</span>${this.fbChev()}</button>
						<div class="clvf-f-menu">
							<div class="clvf-f-search-wrap"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2.5"><circle cx="11" cy="11" r="8"></circle><path d="M21 21l-4.35-4.35"></path></svg><input type="text" class="clvf-f-q" placeholder="${__("Search field...")}" autocomplete="off"><button class="clvf-f-q-clear" type="button" style="display:none" aria-label="${__("Clear search")}">×</button></div>
							<div class="clvf-f-list">${fields.map((x) => {
								const parts = x.label.includes(": ") ? x.label.split(": ") : [null, x.label];
								return `<div class="clvf-f-opt ${x.key === f.key ? "on" : ""}" data-val="${esc(x.key)}"><span class="f-name">${esc(parts.slice(1).join(": "))}</span>${parts[0] ? `<span class="f-tag">${esc(parts[0])}</span>` : ""}${x.key === f.key ? `<span class="f-chk">✓</span>` : ""}</div>`;
							}).join("")}<div class="clvf-f-empty">${__("No fields match")}</div></div>
						</div>
					</div>
					<select data-k="op">${ops.map((o) => `<option value="${esc(o[0])}" ${o[0].toLowerCase() === String(r[1]).toLowerCase() ? "selected" : ""}>${esc(o[1])}</option>`).join("")}</select>
					${valInput(f, r[1], r[2])}
					<button class="rm" data-rm="${i}" aria-label="${__("Remove condition")}">×</button>
				</span>`;
			}).join("") + `<button class="add" type="button">+ ${__("Add condition")}</button>`);
		};
		draw();

		$p.on("click", "[data-act='toggle-f']", (e) => {
			e.stopPropagation();
			const $m = $(e.currentTarget).closest(".clvf-f-drop").find(".clvf-f-menu");
			const was = $m.hasClass("open");
			$p.find(".clvf-f-menu, .clvf-v-link-menu").removeClass("open");
			$p.find(".cr").css("z-index", "");
			if (!was) {
				$(e.currentTarget).closest(".cr").css("z-index", "100");
				$m.addClass("open").find(".clvf-f-q").val("").trigger("focus");
				$m.find(".clvf-f-opt").show();
				$m.find(".clvf-f-q-clear, .clvf-f-empty").hide();
			}
		});
		$p.on("click", ".clvf-f-menu", (e) => e.stopPropagation());
		$p.on("input", ".clvf-f-q", (e) => {
			const q = String(e.target.value || "").toLowerCase().trim();
			const $list = $(e.currentTarget).closest(".clvf-f-menu").find(".clvf-f-list");
			$(e.currentTarget).siblings(".clvf-f-q-clear").toggle(!!e.target.value);
			let n = 0;
			$list.find(".clvf-f-opt").each(function () {
				const ok = !q || $(this).text().toLowerCase().includes(q) || String($(this).data("val")).toLowerCase().includes(q);
				$(this).toggle(ok);
				if (ok) n++;
			});
			$list.find(".clvf-f-empty").toggle(n === 0);
		});
		$p.on("click", ".clvf-f-q-clear", (e) => {
			$(e.currentTarget).siblings(".clvf-f-q").val("").trigger("input").trigger("focus");
		});
		$p.on("click", ".clvf-f-opt", (e) => {
			e.stopPropagation();
			const i = +$(e.currentTarget).closest(".cr").data("i");
			const f = fmeta($(e.currentTarget).data("val"));
			const op = this.advOps(f.fieldtype)[0][0];
			let v = "";
			if (f.fieldtype === "Check") v = "1";
			else if (f.fieldtype === "Select") v = ((f.options || "").split("\n").map((x) => x.trim()).filter(Boolean)[0]) || "";
			rows[i] = [f.key, op, v];
			draw();
		});

		// link value search
		let lt;
		const fetchLink = ($w, q) => {
			const dt = $w.find(".clvf-v-link-input").data("doctype");
			const $list = $w.find(".clvf-v-link-list");
			$list.html(`<div class="clvf-v-link-loading">${__("Loading…")}</div>`);
			$w.find(".clvf-v-link-menu").addClass("open");
			$w.closest(".cr").css("z-index", "100");
			frappe.call({
				type: "GET", method: "frappe.desk.search.search_link", args: { doctype: dt, txt: q || "", page_length: 25 },
				callback: (r) => {
					const items = (r && r.message) || [];
					$list.html(items.length ? items.map((it) => `<div class="clvf-v-link-opt" data-val="${esc(it.value)}"><div class="opt-val">${esc(it.value)}</div>${it.description && it.description !== it.value ? `<div class="opt-desc">${esc(it.description)}</div>` : ""}</div>`).join("")
						: `<div class="clvf-v-link-empty">${__("No results found")}</div>`);
				},
			});
		};
		$p.on("focus click", ".clvf-v-link-input", function (e) {
			e.stopPropagation();
			const $w = $(this).closest(".clvf-v-link-wrap");
			$p.find(".clvf-f-menu").removeClass("open");
			$p.find(".clvf-v-link-menu").not($w.find(".clvf-v-link-menu")).removeClass("open");
			fetchLink($w, "");
		});
		$p.on("click", ".clvf-v-link-menu", (e) => e.stopPropagation());
		$p.on("input", ".clvf-v-link-input", function () {
			const $w = $(this).closest(".clvf-v-link-wrap");
			const val = $(this).val();
			clearTimeout(lt);
			lt = setTimeout(() => fetchLink($w, val.includes(",") ? val.split(",").pop().trim() : val.trim()), 250);
		});
		$p.on("click", ".clvf-v-link-opt", function (e) {
			e.stopPropagation();
			const $w = $(this).closest(".clvf-v-link-wrap");
			const $in = $w.find(".clvf-v-link-input");
			const i = +$w.closest(".cr").data("i");
			const v = String($(this).data("val"));
			if (["in", "not in"].includes(String(rows[i][1]).toLowerCase())) {
				const cur = ($in.val() || "").split(",").map((x) => x.trim()).filter(Boolean);
				if (!cur.includes(v)) cur.push(v);
				$in.val(cur.join(", "));
			} else {
				$in.val(v);
				$w.find(".clvf-v-link-menu").removeClass("open");
				$w.closest(".cr").css("z-index", "");
			}
			rows[i][2] = $in.val();
		});
		$p.on("click", (e) => {
			if (!$(e.target).closest(".clvf-f-drop").length) $p.find(".clvf-f-menu.open").removeClass("open");
			if (!$(e.target).closest(".clvf-v-link-wrap").length) $p.find(".clvf-v-link-menu.open").removeClass("open");
		});
		$p.on("change", "[data-k='op']", (e) => {
			const i = +$(e.currentTarget).closest(".cr").data("i");
			const o = String($(e.currentTarget).val()).toLowerCase();
			const was = String(rows[i][1]).toLowerCase();
			rows[i][1] = $(e.currentTarget).val();
			if (o === "is") rows[i][2] = "set";
			else if (o === "timespan") rows[i][2] = "this week";
			else if (o === "between") rows[i][2] = ["", ""];
			else if (Array.isArray(rows[i][2]) || ["is", "timespan"].includes(was)) rows[i][2] = "";
			draw();
		});
		// remember every value as it is typed, so adding or removing a condition does not lose it
		$p.on("input change", "[data-k='v'], [data-k='v0'], [data-k='v1']", (e) => {
			const r = rows[+$(e.currentTarget).closest(".cr").data("i")];
			const k = $(e.currentTarget).data("k");
			const v = $(e.currentTarget).val();
			if (k === "v") r[2] = v;
			else {
				if (!Array.isArray(r[2])) r[2] = ["", ""];
				r[2][k === "v0" ? 0 : 1] = v;
			}
		});
		$p.on("click", "[data-rm]", (e) => {
			rows.splice(+$(e.currentTarget).data("rm"), 1);
			draw();
		});
		$p.on("click", ".add", () => {
			rows.push(["status", "=", "Scheduled"]);
			draw();
		});
		$p.find(".cc").on("click", () => $p.remove());
		$p.find(".clr").on("click", () => {
			this.st.adv = [];
			this.st.activeSaved = null;
			$p.remove();
			this.reload();
		});

		const collect = () => {
			$p.find(".rows .cr").each(function () {
				const i = +$(this).data("i");
				const o = String(rows[i][1]).toLowerCase();
				if (o === "between") rows[i][2] = [$(this).find("[data-k='v0']").val(), $(this).find("[data-k='v1']").val()];
				else {
					const v = $(this).find("[data-k='v']").val();
					if (v !== undefined) rows[i][2] = v;
				}
			});
			const ok = rows.filter((r) => {
				const o = String(r[1]).toLowerCase();
				if (o === "between") return Array.isArray(r[2]) && (r[2][0] || r[2][1]);
				return r[2] !== "" && r[2] != null;
			});
			this.st.adv = ok.map((r) => {
				const f = fmeta(r[0]);
				const o = String(r[1]).toLowerCase();
				let v = r[2];
				if (["like", "not like"].includes(o)) v = `%${v}%`;
				if (["in", "not in"].includes(o) && typeof v === "string") v = v.split(",").map((x) => x.trim()).filter(Boolean);
				return [f.doctype, f.fieldname, r[1], v, f.key];
			});
		};
		$p.find(".ap").on("click", () => {
			collect();
			this.st.activeSaved = null;
			$p.remove();
			this.reload();
		});
		$p.find(".sv").on("click", () => {
			collect();
			$p.remove();
			this.reload();
			this.promptSaveFilter();
		});
	}

	advLabel(c) {
		const f = (this.advFields || []).find((x) => x.key === (c[4] || c[1])) || { label: c[1] };
		const v = Array.isArray(c[3]) ? c[3].join(String(c[2]).toLowerCase() === "between" ? " to " : ", ") : String(c[3]).replace(/^%|%$/g, "");
		return [`${f.label} ${c[2]}`, v];
	}

	// Everything on screen as standard conditions — this is what Saved filters keep (List Filter, Call List).
	listFilters() {
		const s = this.st;
		const DT = "Call List";
		const f = [];
		if ((s.customers || []).length) f.push([DT, "name1", "in", s.customers]);
		if (s.direction) f.push([DT, "direction", "=", s.direction]);
		if (s.outcome && CLV3_OUTCOME_GROUPS[s.outcome]) f.push([DT, "outcome", "in", CLV3_OUTCOME_GROUPS[s.outcome]]);
		if (s.scope === "My") f.push([DT, "owner", "=", "__me__"]);
		if (s.scope === "Team") f.push([DT, "owner", "in", "__team__"]);
		if (s.period) f.push([DT, "start_date", "Timespan", "__" + s.period + "__"]);
		(s.adv || []).forEach((c) => f.push([c[0], c[1], c[2], c[3]]));
		return f;
	}

	applySaved(arr, name) {
		const s = this.st;
		s.direction = "";
		s.outcome = "";
		s.scope = this.scopeOpts().slice(-1)[0][0]; // no owner in the saved filter: the widest the user has
		s.period = "";
		s.adv = [];
		s.customers = [];
		const groupOf = (v) => Object.keys(CLV3_OUTCOME_GROUPS).find((g) => JSON.stringify(CLV3_OUTCOME_GROUPS[g]) === JSON.stringify(v));
		(arr || []).forEach((c) => {
			const [dt, fn, op, v] = c.length >= 4 ? c : ["Call List", c[0], c[1], c[2]];
			if (dt === "Call List" && fn === "name1" && op === "in") s.customers = [].concat(v);
			else if (dt === "Call List" && fn === "direction" && op === "=") s.direction = v;
			else if (dt === "Call List" && fn === "outcome" && op === "in" && groupOf(v)) s.outcome = groupOf(v);
			else if (dt === "Call List" && fn === "owner" && v === "__me__") s.scope = "My";
			else if (dt === "Call List" && fn === "owner" && v === "__team__") s.scope = "Team";
			else if (dt === "Call List" && fn === "start_date" && /^__\w+__$/.test(String(v))) s.period = String(v).slice(2, -2);
			else s.adv.push([dt, fn, op, v, dt === "Call List" ? fn : `${dt}:${fn}`]);
		});
		s.activeSaved = name;
		this.reload();
	}

	async loadSavedFilters(force) {
		if (this.savedFilters && !force) return this.savedFilters;
		this.savedFilters = await frappe.db.get_list("List Filter", {
			fields: ["name", "filter_name", "filters", "for_user"],
			filters: { reference_doctype: "Call List" },
			or_filters: [["for_user", "=", frappe.session.user], ["for_user", "is", "not set"]],
			order_by: "filter_name asc", limit: 100,
		}).catch(() => []);
		return this.savedFilters;
	}

	async saveFilter(filter_name) {
		await frappe.db.insert({
			doctype: "List Filter", reference_doctype: "Call List", filter_name,
			for_user: frappe.session.user, filters: JSON.stringify(this.listFilters()),
		});
		this.st.activeSaved = filter_name;
		this.syncUrl();
		await this.loadSavedFilters(true);
		frappe.show_alert({ message: __("Filter “{0}” saved", [filter_name]), indicator: "green" });
		this.paintBar();
	}

	promptSaveFilter() {
		frappe.prompt({ fieldname: "filter_name", label: __("Filter Name"), fieldtype: "Data", reqd: 1 },
			({ filter_name }) => this.saveFilter(filter_name), __("Save as Filter"), __("Save & Apply"));
	}

	async openSaved($host) {
		const esc = frappe.utils.escape_html;
		const me = frappe.session.user;
		const has = this.listFilters().length > 0;
		const $p = $(`<span class="clvf-pop clvf-sv">
			<span class="cap">${__("SAVED FILTERS")}</span>
			<span class="lst"><span class="none">${__("Loading…")}</span></span>
			<span class="save">
				<span class="lb">${__("Save current filters")}</span>
				<span class="clvf-sv-save-row">
					<input placeholder="${has ? __("Filter name (e.g. My follow-ups)") : __("Apply some filters first")}" data-l="svname">
					<button type="button" data-l="svsave" ${has ? "" : "disabled"}>${__("Save")}</button>
				</span>
			</span>
		</span>`).appendTo($host);
		$p.on("click", (e) => e.stopPropagation());
		await this.advFieldList().catch(() => []);
		const describe = (arr) => (arr || []).map((c) => {
			const [, fn, op, v] = c.length >= 4 ? c : [null, c[0], c[1], c[2]];
			if (fn === "name1" && op === "in") return __("Customer") + ": " + [].concat(v).map((x) => (this.custTitles && this.custTitles[x]) || x).join(", ");
			if (v === "__me__") return __("My calls");
			if (v === "__team__") return __("My team");
			if (/^__\w+__$/.test(String(v))) return (this.quickDefs().period.opts.find((o) => o[0] === String(v).slice(2, -2)) || ["", v])[1];
			return this.advLabel([null, fn, op, v]).join(" ");
		}).join(" · ") || __("No conditions");

		const draw = async (force) => {
			const list = await this.loadSavedFilters(force);
			$p.find(".lst").html(list.length ? list.map((f) => {
				let arr = [];
				try { arr = JSON.parse(f.filters || "[]"); } catch (e) { arr = []; }
				const mine = !f.for_user || f.for_user === me;
				return `<div class="it ${this.st.activeSaved === f.filter_name ? "on" : ""}">
					<button class="go" data-apply="${esc(f.name)}"><span class="dot"></span><span class="clvf-min0"><b>${esc(f.filter_name)}</b><span class="s">${esc(describe(arr))}</span></span></button>
					${f.for_user === me ? `<button class="del" data-del="${esc(f.name)}" title="${__("Delete")}">×</button>` : ""}
				</div>`;
			}).join("") : `<span class="none">${__("No saved filters yet.")}</span>`);
		};
		draw();

		$p.on("click", "[data-apply]", async (e) => {
			const dn = String($(e.currentTarget).data("apply"));
			const f = (await this.loadSavedFilters()).find((x) => x.name === dn);
			if (!f) return;
			let arr = [];
			try { arr = JSON.parse(f.filters || "[]"); } catch (er) { arr = []; }
			$p.remove();
			this.applySaved(arr, f.filter_name);
		});
		$p.on("click", "[data-del]", (e) => {
			const dn = $(e.currentTarget).data("del");
			frappe.confirm(__("Delete this saved filter?"), async () => {
				await frappe.db.delete_doc("List Filter", dn);
				await this.loadSavedFilters(true);
				draw(true);
			});
		});
		$p.find("[data-l='svsave']").on("click", async () => {
			const n = ($p.find("[data-l='svname']").val() || "").trim();
			if (!n) return;
			$p.remove();
			await this.saveFilter(n);
		});
	}

	paintChips() {
		const esc = frappe.utils.escape_html;
		const s = this.st;
		const defs = this.quickDefs();
		const chips = [];
		(s.customers || []).forEach((c) => {
			chips.push([__("Customer"), (this.custTitles && this.custTitles[c]) || c, () => { s.customers = s.customers.filter((x) => x !== c); }]);
		});
		["direction", "outcome", "period"].forEach((k) => {
			if (s[k] !== defs[k].def) chips.push([defs[k].label, (defs[k].opts.find((o) => o[0] === s[k]) || ["", s[k]])[1], () => { s[k] = defs[k].def; }]);
		});
		(s.adv || []).forEach((c, i) => {
			const [a, b] = this.advLabel(c);
			chips.push([a, b, () => s.adv.splice(i, 1)]);
		});
		const $c = this.ref("chips");
		if (!chips.length) {
			$c.empty().hide();
			return;
		}
		$c.show().html(chips.map((c, i) => `<span class="clvf-lchip"><em>${esc(c[0])}:</em> ${esc(c[1])}<button data-chip="${i}" aria-label="${__("Remove filter")}">×</button></span>`).join("")
			+ `<button class="clrall" data-l="clrall">${__("Clear all")}</button>`);
		$c.off("click").on("click", "[data-chip]", (e) => {
			chips[+$(e.currentTarget).data("chip")][2]();
			s.activeSaved = null;
			this.reload();
		}).on("click", "[data-l='clrall']", () => {
			s.direction = "";
			s.outcome = "";
			s.period = "";
			s.adv = [];
			s.customers = [];
			s.activeSaved = null;
			this.reload();
		});
	}

	paintFoot() {
		const s = this.st;
		this.ref("foot").html(`
			${[20, 100, 500, 1000].map((n) => `<button class="clvf-ps ${s.page_size === n ? "on" : ""}" data-ps="${n}">${n}</button>`).join("")}
			<span class="clvf-mut">${__("Showing {0}–{1} of {2}", [s.rows.length ? 1 : 0, s.rows.length, s.total])}</span>
			<span class="clvf-sp"></span>
			${s.rows.length < s.total ? `<button class="clv3-btn clv3-btn-sm" data-act="more">${__("Load more")}</button>` : ""}`);
	}

	paintSelection() {
		const n = this.st.sel.size;
		this.ref("selcount").text(n);
		this.ref("selbar").toggle(n > 0);
		const total = this.st.rows.length;
		this.ref("chk-all").prop("checked", total > 0 && n >= total && this.st.rows.every((r) => this.st.sel.has(r.name)))
			.prop("indeterminate", n > 0 && !this.st.rows.every((r) => this.st.sel.has(r.name)));
	}

	bindListTools() {
		const me = this;
		const $r = this.$root;
		$r.on("click", "[data-ref='fbtns'] [data-pick]", function (e) {
			e.stopPropagation();
			const $host = $(this).parent();
			const was = $host.find(".clvf-pop").length;
			me.closePops();
			if (!was) me.openQuick($(this).data("pick"), $host);
		});
		$r.on("click", "[data-l='custbtn']", function (e) {
			e.stopPropagation();
			const $w = $(this).parent();
			const was = $w.find(".clvf-pop").length;
			me.closePops();
			if (!was) me.openCustomers($w);
		});
		$r.on("click", "[data-l='advbtn']", function (e) {
			e.stopPropagation();
			const $w = $(this).parent();
			const was = $w.find(".clvf-pop").length;
			me.closePops();
			if (!was) me.openAdv($w);
		});
		$r.on("click", "[data-l='svbtn']", function (e) {
			e.stopPropagation();
			const $w = $(this).parent();
			const was = $w.find(".clvf-pop").length;
			me.closePops();
			if (!was) me.openSaved($w);
		});
		// Close on a click outside. A click that started inside (selecting text, then releasing outside) or in a dialog is not outside.
		let fromInside = false;
		$(document).off(".clv3pops").on("mousedown.clv3pops", (e) => {
			fromInside = $(e.target).closest(".clvf-fb").length > 0;
		}).on("click.clv3pops", (e) => {
			const keep = fromInside || $(e.target).closest(".clvf-fb, .modal").length;
			fromInside = false;
			if (!keep && me.$root) me.closePops();
		});

		$r.on("click", "[data-ps]", function () {
			me.st.page_size = +$(this).data("ps");
			me.reload();
		});
		$r.on("click", "[data-ref='foot'] [data-act='more']", () => {
			me.st.page += 1;
			me.load(true);
		});

		// checkboxes
		$r.on("click", ".clvf-ck", (e) => e.stopPropagation());
		$r.on("change", "[data-ref='chk-all']", function () {
			const on = $(this).prop("checked");
			me.st.rows.forEach((r) => (on ? me.st.sel.add(r.name) : me.st.sel.delete(r.name)));
			me.$root.find(".clvf-row-chk").prop("checked", on).closest("tr").toggleClass("selected", on);
			me.paintSelection();
		});
		$r.on("change", ".clvf-row-chk", function () {
			const n = $(this).data("name");
			const on = $(this).prop("checked");
			on ? me.st.sel.add(n) : me.st.sel.delete(n);
			$(this).closest("tr").toggleClass("selected", on);
			me.paintSelection();
		});
		$r.on("click", "[data-act='bulk-clear']", () => {
			me.st.sel.clear();
			me.paintRows();
		});
		$r.on("click", "[data-act='bulk-cancel'], [data-act='bulk-delete']", function () {
			const action = $(this).data("act") === "bulk-delete" ? "delete" : "cancel";
			const names = Array.from(me.st.sel);
			const q = action === "delete" ? __("Delete {0} calls? This cannot be undone.", [names.length]) : __("Mark {0} scheduled calls as Cancelled?", [names.length]);
			frappe.confirm(q, () => {
				me.api("bulk_action", { names: JSON.stringify(names), action }).then((r) => {
					frappe.show_alert({ message: __("{0} done, {1} skipped", [r.done || 0, (r.skipped || []).length]), indicator: (r.skipped || []).length ? "orange" : "green" }, 6);
					me.st.sel.clear();
					me.reload();
					me.loadScheduled(true);
				});
			});
		});
	}

	// ================= PART 2 · New call form (Log a call / Schedule a call) =================
	// opts (optional): { party_doctype, party_name, contact, rel_dt, rel_name, subject }
	openNewCall(status, opts) {
		opts = opts || {};
		const isLog = status !== "Scheduled";
		let fu = moment().add(2, "days");
		if (fu.day() === 0) fu.add(1, "day");
		this.f = {
			mode: isLog ? "log" : "sch", dir: "Outbound",
			party: null, contact: "", np: false, nc: false,
			rel_dt: opts.rel_dt || "", rel_name: opts.rel_name || "",
			calOpen: false, our: [], mem: [], nm: false, outcome: "",
			fu: false, apt: false, fuDate: fu.format("YYYY-MM-DD"), fuTime: "11:00",
			saving: false,
		};
		const $f = this.ref("form-page");
		$f.find("input, textarea").val("");
		this.ref("subject").val(opts.subject || "");
		this.ref("fu-date").val(this.f.fuDate);
		this.fDefaultTimes();
		this.ref("cust-pop").hide();
		this._formFromCall = this.dv && this.ref("detail-page").is(":visible") ? this.dv.name : "";
		this.ref("list-page").hide();
		this.ref("detail-page").hide();
		$f.show();
		window.scrollTo(0, 0);

		this.fDefaults().then(() => {
			const esc = frappe.utils.escape_html;
			[["reminder", "reminders", "15 Minutes Prior", __("No reminder")], ["email-rem", "email_reminders", "1 Hour Prior", __("No email")]].forEach(([el, k, def, none]) => {
				const opts = this.fDef[k] || [];
				this.ref(el).html(opts.map((o) => `<option value="${esc(o)}">${esc(__(o))}</option>`).join("") + `<option value="">${none}</option>`)
					.val(opts.includes(def) ? def : "");
			});
			this.fPaint();
		});
		this.loadUsers().then(() => {
			if (this.ref("our-pop").is(":visible")) this.fTeamPop("our");
		});
		if (opts.party_doctype && opts.party_name) this.fPickParty(opts.party_doctype, opts.party_name, opts.contact);
		this.fPaint();
		this.ref("cust-q").trigger("focus");
	}

	// logged call: the last 10 minutes. Scheduled call: in about an hour, 15 minutes long
	fDefaultTimes() {
		const f = this.f;
		const now = moment();
		let st, en;
		if (f.mode === "log") {
			en = now.clone().minutes(Math.floor(now.minutes() / 5) * 5);
			st = en.clone().subtract(10, "minutes");
		} else {
			st = now.clone().add(1, "hour").minutes(now.minutes() < 30 ? 0 : 30);
			en = st.clone().add(15, "minutes");
		}
		f.date = st.format("YYYY-MM-DD"); // around midnight this can be another day than today
		f.calMonth = st.clone().startOf("month");
		f.start = st.format("HH:mm");
		f.end = en.format("HH:mm");
		f.endDateOn = !en.isSame(st, "day");
		this.ref("end-date").val(f.endDateOn ? en.format("YYYY-MM-DD") : "");
	}

	// the start time does not fit: a logged call in the future, a scheduled call in the past
	fWrongTime() {
		const st = moment(`${this.f.date} ${this.f.start}`, "YYYY-MM-DD HH:mm");
		return this.f.mode === "log" ? st.isAfter(moment()) : st.isBefore(moment(), "minute");
	}

	// Back to the call the form was opened from, else to the list
	closeNewCall() {
		return this._formFromCall ? this.goCall(this._formFromCall) : this.goList();
	}

	formDirty() {
		return !!(this.f && (this.f.party || this.f.np || this.f.our.length || this.f.mem.length || this.ref("subject").val() || this.ref("notes").val()));
	}

	fDefaults() {
		if (this.fDef) return Promise.resolve(this.fDef);
		return this.api("get_call_form_defaults").then((r) => {
			this.fDef = r || {};
			return this.fDef;
		});
	}

	fBind() {
		const me = this;
		const $r = this.$root;
		const $f = () => me.ref("form-page");

		$r.on("click", "[data-ref='form-page'] [data-act='back']", function (e) {
			e.preventDefault();
			if (me.formDirty()) frappe.confirm(__("Discard this call?"), () => me.closeNewCall());
			else me.closeNewCall();
		});
		$r.on("click", "[data-ref='form-page'] [data-act='save']", () => me.fSave());
		$r.on("click", "[data-ref='form-page'] [data-mode]", function () {
			me.f.mode = $(this).data("mode");
			if (me.fWrongTime()) me.fDefaultTimes();
			// keep the URL on the same tab, without a new Back step
			window.history.replaceState(null, "", "/app/call-list-v3/new" + (me.f.mode === "sch" ? "/schedule" : ""));
			me.fPaint();
		});
		$r.on("click", "[data-ref='form-page'] [data-dir]", function () {
			me.f.dir = $(this).data("dir");
			me.fPaint();
		});

		// ---- customer search
		let t;
		$r.on("input", "[data-ref='cust-q']", function () {
			clearTimeout(t);
			const q = $(this).val().trim();
			if (q.length < 2) {
				me.ref("cust-pop").hide();
				return;
			}
			t = setTimeout(() => {
				me.api("search_parties", { txt: q }).then((rows) => me.fPaintMatches(q, rows || []));
			}, 300);
		});
		$r.on("click", "[data-ref='cust-pop'] [data-party]", function () {
			me.ref("cust-pop").hide();
			me.fPickParty($(this).data("dt"), $(this).data("party"));
		});
		$r.on("click", "[data-ref='cust-pop'] [data-act='np-open']", function () {
			me.ref("cust-pop").hide();
			me.f.np = true;
			me.f.mem = [];
			me.f.party = null;
			me.f.contact = "";
			$f().find("[data-np]").val("");
			$f().find("[data-np='company']").val(me.ref("cust-q").val().trim());
			me.fPaint();
		});
		$r.on("click", "[data-act='np-cancel']", () => {
			me.f.np = false;
			me.fPaint();
		});
		$r.on("click", "[data-act='cust-change']", () => {
			me.f.party = null;
			me.f.mem = [];
			me.f.nm = false;
			me.f.contact = "";
			me.f.nc = false;
			me.ref("cust-q").val("");
			me.fPaint();
			me.ref("cust-q").trigger("focus");
		});

		// ---- contact
		$r.on("click", "[data-act='con-toggle']", function (e) {
			e.stopPropagation();
			if (!me.f.party) {
				frappe.show_alert({ message: __("Pick the customer first"), indicator: "orange" });
				return;
			}
			me.ref("con-pop").toggle();
		});
		$r.on("click", "[data-ref='con-pop'] [data-con]", function () {
			me.f.contact = $(this).data("con");
			me.f.nc = false;
			me.ref("con-pop").hide();
			me.fPaint();
		});
		$r.on("click", "[data-act='con-change']", () => {
			me.f.contact = "";
			me.fPaint();
			me.ref("con-pop").show();
		});
		$r.on("click", "[data-act='nc-open']", function (e) {
			e.stopPropagation();
			if (!me.f.party) {
				frappe.show_alert({ message: __("Pick the customer first"), indicator: "orange" });
				return;
			}
			me.f.nc = true;
			me.f.contact = "";
			me.ref("con-pop").hide();
			$f().find("[data-nc]").val("");
			me.fPaint();
		});
		$r.on("click", "[data-act='nc-cancel']", () => {
			me.f.nc = false;
			me.fPaint();
		});
		$r.on("input", "[data-np], [data-nc], [data-ref='subject']", () => me.fPaintSlip());

		// ---- date / time
		$r.on("click", "[data-act='cal-toggle']", function (e) {
			e.stopPropagation();
			me.f.calOpen = !me.f.calOpen;
			me.f.calMonth = moment(me.f.date).startOf("month");
			me.fPaintCal();
		});
		$r.on("click", "[data-ref='cal']", (e) => e.stopPropagation());
		$r.on("click", "[data-ref='cal'] [data-cal-nav]", function () {
			me.f.calMonth.add(+$(this).data("cal-nav"), "month");
			me.fPaintCal();
		});
		$r.on("click", "[data-ref='cal'] [data-day]", function () {
			me.f.date = $(this).data("day");
			me.f.calOpen = false;
			me.fPaint();
		});
		$r.on("click", "[data-ref='cal'] [data-quick]", function () {
			me.f.date = moment().add(+$(this).data("quick"), "day").format("YYYY-MM-DD");
			me.f.calOpen = false;
			me.fPaint();
		});
		$r.on("change", "[data-ref='start']", function () {
			const d = me.fDur();
			me.f.start = $(this).val();
			me.f.end = me.fAdd(me.f.start, d > 0 ? d : 10);
			me.fPaint();
		});
		$r.on("change", "[data-ref='end']", function () {
			me.f.end = $(this).val();
			me.fPaint();
		});
		$r.on("click", "[data-dur]", function () {
			me.f.end = me.fAdd(me.f.start, +$(this).data("dur"));
			me.fPaint();
		});
		$r.on("click", "[data-act='enddate-toggle']", () => {
			me.f.endDateOn = !me.f.endDateOn;
			if (me.f.endDateOn) me.ref("end-date").val(moment(me.f.date).add(1, "day").format("YYYY-MM-DD"));
			me.fPaint();
		});
		$r.on("change", "[data-ref='end-date']", () => me.fPaint());

		// ---- people
		// our team (company users) and others on the call (customer contacts): search, tick several, chips below
		const teamOf = (el) => $(el).closest("[data-team]").attr("data-team");
		const closeTeam = (k) => {
			me.ref(k + "-pop").hide();
			me.ref(k + "-q").val("");
		};
		$r.on("click", "[data-act='team-open']", function () {
			const k = teamOf(this);
			const isOpen = me.ref(k + "-pop").is(":visible");
			["our", "mem"].forEach(closeTeam);
			if (isOpen) return;
			me.fTeamPop(k);
			me.ref(k + "-list").scrollTop(0);
			me.ref(k + "-q").trigger("focus");
		});
		$r.on("input", "[data-ref='our-q'], [data-ref='mem-q']", function () {
			me.fTeamPop(teamOf(this));
		});
		$r.on("keydown", "[data-ref='our-q'], [data-ref='mem-q']", function (e) {
			if (e.key !== "Escape") return;
			const k = teamOf(this);
			closeTeam(k);
			$f().find(`[data-team='${k}'] [data-act='team-open']`).trigger("focus");
		});
		$r.on("click", "[data-team] [data-pick-id]", function (e) {
			e.stopPropagation(); // stay open, to tick more people
			const k = teamOf(this);
			const id = $(this).attr("data-pick-id");
			const had = me.f[k].some((m) => m.name === id);
			if (had) me.f[k] = me.f[k].filter((m) => m.name !== id);
			else me.f[k].push(me.fTeamList(k).find((m) => m.name === id));
			me.ref(k + "-q").val("").trigger("focus");
			me.fTeamPop(k);
			if (!had) me.ref(k + "-list").scrollTop(0); // show the person who just moved to the top
			me.fPaintTeams();
			me.fPaintSlip();
		});
		$r.on("click", "[data-team] [data-chip-i]", function () {
			me.f[teamOf(this)].splice(+$(this).attr("data-chip-i"), 1);
			me.fPaintTeams();
			me.fPaintSlip();
		});
		$r.on("click", "[data-act='nm-open']", () => {
			closeTeam("mem");
			if (!me.f.party && !me.f.np) {
				frappe.show_alert({ message: __("Pick the customer first"), indicator: "orange" });
				return;
			}
			me.f.nm = true;
			$f().find("[data-nm]").val("");
			me.fPaintTeams();
			me.fPaintSlip();
			$f().find("[data-nm='first']").trigger("focus");
		});
		$r.on("click", "[data-act='nm-cancel']", () => {
			me.f.nm = false;
			me.fPaintTeams();
			me.fPaintSlip();
		});
		$r.on("click", "[data-act='nm-add']", () => {
			const v = me.fVals("nm");
			if (!v.first || !v.phone) {
				frappe.show_alert({ message: __("New contact needs a first name and phone no"), indicator: "orange" });
				return;
			}
			me.f.mem.push(Object.assign(v, { full_name: [v.first, v.last].filter(Boolean).join(" ") }));
			me.f.nm = false;
			me.fPaintTeams();
			me.fPaintSlip();
		});

		// ---- how it went
		$r.on("change", "[data-ref='outcome']", function () {
			me.f.outcome = $(this).val();
			me.fPaint();
		});
		$r.on("change", "[data-ref='reminder'], [data-ref='email-rem']", () => me.fPaintSlip());
		$r.on("click", "[data-next]", function () {
			const k = $(this).data("next");
			me.f[k] = !me.f[k];
			if (k === "fu" && me.f.fu && !me.ref("fu-subject").val()) {
				const s = me.ref("subject").val().trim();
				me.ref("fu-subject").val(s ? __("Follow up: {0}", [s]) : "");
			}
			me.fPaint();
		});
		$r.on("change", "[data-ref='fu-date'], [data-ref='fu-time']", function () {
			me.f.fuDate = me.ref("fu-date").val();
			me.f.fuTime = me.ref("fu-time").val();
			me.fPaint();
		});

		// close dropdowns on outside click
		$(document).off("click.clv3form").on("click.clv3form", function (e) {
			if (!me.f || !me.ref("form-page").is(":visible")) return;
			if (!$(e.target).closest("[data-ref='cust-search']").length) me.ref("cust-pop").hide();
			if (!$(e.target).closest("[data-ref='con-empty']").length) me.ref("con-pop").hide();
			["our", "mem"].forEach((k) => {
				if ($(e.target).closest(`[data-team='${k}'] .clv3-rel`).length) return;
				closeTeam(k);
			});
			if (me.f.calOpen && !$(e.target).closest("[data-ref='cal'], [data-act='cal-toggle']").length) {
				me.f.calOpen = false;
				me.fPaintCal();
			}
		});
	}

	// ---------- helpers
	fMins(t) {
		const [h, m] = String(t || "0:0").split(":").map(Number);
		return h * 60 + m;
	}
	fAdd(t, mins) {
		const x = Math.min(this.fMins(t) + mins, 23 * 60 + 55);
		return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
	}
	fDur() {
		if (this.f.endDateOn) {
			const days = moment(this.ref("end-date").val() || this.f.date).diff(moment(this.f.date), "days");
			return days * 1440 + this.fMins(this.f.end) - this.fMins(this.f.start);
		}
		return this.fMins(this.f.end) - this.fMins(this.f.start);
	}
	fTimes(extra) {
		const out = [];
		for (let x = 8 * 60; x <= 20 * 60; x += 5) out.push(`${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`);
		(extra || []).forEach((v) => v && !out.includes(v) && out.push(v));
		return out.sort();
	}
	fIni(n) {
		return String(n || "").replace(/^(Dr|Mr|Mrs|Ms)\.?\s+/i, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
	}
	fCon() {
		return ((this.f.party && this.f.party.contacts) || []).find((c) => c.name === this.f.contact);
	}
	fVals(attr) {
		const o = {};
		this.ref("form-page").find(`[data-${attr}]`).each(function () {
			o[$(this).data(attr)] = ($(this).val() || "").trim();
		});
		return o;
	}

	loadUsers() {
		if (this.fUsers) return Promise.resolve(this.fUsers);
		return this.api("get_company_users").then((r) => (this.fUsers = Array.isArray(r) ? r : []));
	}

	// people to choose from: our = company users, mem = contacts of the picked customer (without the person spoken to)
	fTeamList(kind) {
		if (kind === "our") return this.fUsers || [];
		return ((this.f.party && this.f.party.contacts) || []).filter((c) => c.name !== this.f.contact);
	}

	fTeamPop(kind) {
		const esc = frappe.utils.escape_html;
		const f = this.f;
		const q = String(this.ref(kind + "-q").val() || "").toLowerCase().trim();
		const all = this.pickedFirst(this.fTeamList(kind), f[kind].map((m) => m.name).filter(Boolean));
		const list = all.filter((m) => !q || [m.full_name, m.designation, m.phone, m.email, m.name].join(" ").toLowerCase().includes(q));
		let h = "";
		if (kind === "mem" && !f.party) h = `<div class="clv3-pop-empty">${f.np ? __("New prospect: use ＋ New contact") : __("Pick the customer first")}</div>`;
		else if (!list.length) h = `<div class="clv3-pop-empty">${q ? __("No one matches") : kind === "mem" ? __("No other contacts yet") : __("Loading…")}</div>`;
		h += list.map((m) => `<button class="clv3-pop-row ${f[kind].some((x) => x.name === m.name) ? "on" : ""}" data-pick-id="${esc(m.name)}">
			<span class="clv3-av clv3-av-round">${esc(this.fIni(m.full_name))}</span>
			<span class="clv3-min0" style="flex:1"><b>${esc(m.full_name)}</b><span class="m">${esc([m.designation, m.phone, m.email].filter(Boolean).join(" · ") || (kind === "our" ? m.name : ""))}</span></span>
			<i class="ti ti-check clv3-pick-ck"></i></button>`).join("");
		if (kind === "mem" && (f.party || f.np)) h += `<button class="clv3-pop-new" data-act="nm-open"><b>＋ ${__("New contact")}</b> <span>— ${__("not in the list")}</span></button>`;
		const $l = this.ref(kind + "-list");
		const top = $l.scrollTop();
		$l.html(h);
		this.ref(kind + "-pop").show();
		$l.scrollTop(top);
	}

	fPaintTeams() {
		const esc = frappe.utils.escape_html;
		const f = this.f;
		f.mem = f.mem.filter((m) => !m.name || m.name !== f.contact);
		["our", "mem"].forEach((k) => {
			this.ref(k + "-chips").html(f[k].map((m, i) => `<span class="clv3-chip">${esc(m.full_name)}${m.name ? "" : ` <em>${__("new")}</em>`}<button aria-label="${__("Remove")}" data-chip-i="${i}">✕</button></span>`).join("")).toggle(f[k].length > 0);
		});
		this.ref("nm-box").toggle(!!f.nm);
	}

	fPickParty(dt, name, contact) {
		this.f.np = false;
		this.f.nm = false;
		this.f.mem = [];
		this.f.nc = false;
		this.f.contact = "";
		return this.api("get_party_info", { doctype: dt, name }).then((p) => {
			this.f.party = p;
			const cons = p.contacts || [];
			if (contact && cons.some((c) => c.name === contact)) this.f.contact = contact;
			else if (cons.length === 1) this.f.contact = cons[0].name;
			this.fPaint();
		});
	}

	fPaintMatches(q, rows) {
		const esc = frappe.utils.escape_html;
		const allowNp = !this.fDef || this.fDef.prospect_allowed !== false;
		let h = `<div class="clv3-pop-h">${__("Found in CRM")}</div>`;
		if (!rows.length) h += `<div class="clv3-pop-empty">${__("No customer or prospect matches “{0}”", [esc(q)])}</div>`;
		rows.forEach((r) => {
			const meta = [r.am_name && `AM: ${r.am_name}`, r.territory && `Territory: ${r.territory}`].filter(Boolean).join(" · ");
			h += `<button class="clv3-pop-row" data-dt="${esc(r.doctype)}" data-party="${esc(r.name)}">
				<span class="clv3-av">${esc(this.fIni(r.title))}</span>
				<span class="clv3-min0" style="flex:1"><b>${esc(r.title)}</b><span class="m">${esc(meta || r.name)}</span>${r.via ? `<span class="v">${__("via contact")} ${esc(r.via)}</span>` : ""}</span>
				<span class="clv3-badge ${r.doctype === "Prospect" ? "pr" : ""}">${esc(__(r.doctype))}</span>
			</button>`;
		});
		if (allowNp) {
			h += `<button class="clv3-pop-new" data-act="np-open"><b style="display:block">＋ ${__("Create “{0}” as a new prospect", [esc(q)])}</b>
				<span>${__("Adds the company, contact and address — becomes a customer when the deal is confirmed")}</span></button>`;
		}
		this.ref("cust-pop").html(h).show();
	}

	fPaint() {
		if (!this.f) return;
		const f = this.f;
		const esc = frappe.utils.escape_html;
		const isLog = f.mode === "log";
		const $f = this.ref("form-page");

		$f.find("[data-mode]").each(function () {
			$(this).toggleClass("on", $(this).data("mode") === f.mode);
		});
		$f.find("[data-dir]").each(function () {
			$(this).toggleClass("on", $(this).data("dir") === f.dir);
		});
		this.ref("f-title").text(isLog ? __("Log a call") : __("Schedule a call"));
		this.ref("f-titlesub").text(isLog ? __("A call that already happened — one page, fill top to bottom") : __("A call you will make later"));
		$f.find("[data-act='save']").text(isLog ? __("Save call") : __("Schedule call"));

		// customer
		const p = f.party;
		if (p) {
			const meta = [
				p.am_name && `AM <b>${esc(p.am_name)}</b>`,
				p.territory && `${__("Territory")} <b>${esc(p.territory)}</b>`,
				p.city && `${esc(p.city)}${p.sites > 1 ? `, ${p.sites} ${__("sites")}` : ""}`,
			].filter(Boolean).join(" · ");
			this.ref("cust-picked").html(`<div class="clv3-picked">
				<span class="clv3-av">${esc(this.fIni(p.title))}</span>
				<div class="clv3-picked-main"><div class="clv3-row-flex" style="gap:8px"><b style="font-size:14px">${esc(p.title)}</b><span class="clv3-badge ${p.doctype === "Prospect" ? "pr" : ""}">${esc(__(p.doctype))}</span></div>
				<div class="clv3-picked-meta">${meta || esc(p.name)}</div></div>
				<button class="clv3-link" style="font-size:12.5px" data-act="cust-change">${__("Change")}</button>
			</div>`).show();
		} else this.ref("cust-picked").hide().empty();
		this.ref("cust-search").toggle(!p && !f.np);
		this.ref("np-box").toggle(!!f.np);

		// contact
		this.ref("con-field").toggle(!f.np);
		this.ref("con-label").text(isLog ? __("Who did you speak to? *") : __("Who will you call? *"));
		const con = this.fCon();
		if (con) {
			const meta = [con.designation, con.phone, con.email].filter(Boolean).join(" · ");
			this.ref("con-picked").html(`<div class="clv3-picked clv3-picked-con">
				<span class="clv3-av">${esc(this.fIni(con.full_name))}</span>
				<div class="clv3-picked-main"><b style="font-size:13px">${esc(con.full_name)}</b> ${con.primary ? `<span class="clv3-badge main">${__("Main")}</span>` : ""}<div class="clv3-picked-meta">${esc(meta)}</div></div>
				<button class="clv3-link" style="font-size:12.5px" data-act="con-change">${__("Change")}</button>
			</div>`).show();
		} else this.ref("con-picked").hide().empty();
		this.ref("con-empty").toggle(!con && !f.nc);
		this.ref("nc-box").toggle(!!f.nc);
		let ch = "";
		if (p) {
			ch = `<div class="clv3-pop-h">${esc(p.title)} · ${__("Contacts")}</div>`;
			if (!(p.contacts || []).length) ch += `<div class="clv3-pop-empty">${__("No contacts yet")}</div>`;
			(p.contacts || []).forEach((c) => {
				ch += `<button class="clv3-pop-row" data-con="${esc(c.name)}"><span class="clv3-av clv3-av-round">${esc(this.fIni(c.full_name))}</span>
					<span class="clv3-min0" style="flex:1"><b>${esc(c.full_name)}</b><span class="m">${esc([c.designation, c.phone, c.email].filter(Boolean).join(" · "))}</span></span></button>`;
			});
			ch += `<button class="clv3-pop-new" data-act="nc-open"><b>＋ ${__("New contact")}</b> <span>— ${__("not in the list")}</span></button>`;
		}
		this.ref("con-pop").html(ch);

		// related
		if (f.rel_dt && f.rel_name) {
			this.ref("related").html(`<i class="ti ti-link" style="color:#6b7190"></i><span>${__("Related to")}</span><b>${esc(__(f.rel_dt))} ${esc(f.rel_name)}</b><small>${__("filled from the page you came from")}</small>`).show();
		} else this.ref("related").hide();

		// date / time
		this.ref("date-label").text(moment(f.date).format("ddd, D MMM YYYY"));
		const times = this.fTimes([f.start, f.end]);
		const tl = (t) => this.fmtTime(t);
		this.ref("start").html(times.map((t) => `<option value="${t}" ${t === f.start ? "selected" : ""}>${tl(t)}</option>`).join(""));
		this.ref("end").html(times.map((t) => `<option value="${t}" ${t === f.end ? "selected" : ""}>${tl(t)}</option>`).join(""));
		const dur = this.fDur();
		this.ref("durs").html([5, 10, 15, 30, 60].map((d) => `<button class="clv3-dur ${dur === d ? "on" : ""}" data-dur="${d}">${d === 60 ? "1 h" : d + " min"}</button>`).join(""));
		this.ref("dur-text").toggleClass("bad", dur < 0)
			.text(dur < 0 ? __("⚠ End is before start") : `= ${dur >= 60 ? Math.floor(dur / 60) + " h " : ""}${dur % 60} min`);
		this.ref("enddate-box").toggle(f.endDateOn);
		this.ref("enddate-link").text(f.endDateOn ? __("Ends the same day") : __("Ends on another day?"));
		this.fPaintCal();

		// people
		this.fPaintTeams();

		// section 3
		this.ref("s3-title").text(isLog ? __("How it went") : __("Reminder & agenda"));
		this.ref("s3-sub").text(isLog ? __("Outcome, notes and what happens next") : __("So you don't miss it"));
		this.ref("log-only-outcome").toggle(isLog);
		this.ref("log-only-next").toggle(isLog);
		this.ref("sch-only-rem").toggle(!isLog);
		this.ref("notes-label").text(isLog ? __("Notes") : __("Agenda"));
		this.ref("notes").attr("placeholder", isLog ? __("What did the customer say?") : __("What will you discuss?"));
		this.ref("outcome").html(`<option value="">${__("Select outcome")}</option>` +
			Object.keys(CLV3_OUTCOME_GROUPS).map((g) => `<optgroup label="${esc(__(g))}">` +
				CLV3_OUTCOME_GROUPS[g].map((o) => `<option value="${esc(o)}" ${o === f.outcome ? "selected" : ""}>${esc(__(o))}</option>`).join("") + `</optgroup>`).join(""));
		const og = clv3OutcomeGroup(f.outcome);
		this.ref("out-pill").html(f.outcome ? `<span class="clv3-opill ${f.outcome === "Requirement received" ? "req" : "g-" + clv3Slug(og)}">${esc(__(f.outcome))}</span>` : "");
		this.ref("out-nr").toggle(og === "Not reached");
		$f.find("[data-next]").each(function () {
			const on = !!f[$(this).data("next")];
			$(this).toggleClass("on", on).find(".clv3-tick").text(on ? "✓" : "");
		});
		this.ref("fu-box").css("display", isLog && f.fu ? "grid" : "none");
		this.ref("fu-time").html(this.fTimes([f.fuTime]).map((t) => `<option value="${t}" ${t === f.fuTime ? "selected" : ""}>${tl(t)}</option>`).join(""));

		this.fPaintSlip();
	}

	fPaintCal() {
		const f = this.f;
		const $c = this.ref("cal");
		if (!f.calOpen) {
			$c.hide();
			return;
		}
		const m = f.calMonth.clone();
		const today = frappe.datetime.get_today();
		const lead = (m.day() + 6) % 7; // Monday first
		let days = "";
		for (let i = 0; i < lead; i++) days += `<span></span>`;
		for (let d = 1; d <= m.daysInMonth(); d++) {
			const v = m.clone().date(d).format("YYYY-MM-DD");
			days += `<button class="clv3-cal-d ${v === f.date ? "on" : v === today ? "today" : ""}" data-day="${v}">${d}</button>`;
		}
		$c.html(`<div class="clv3-cal-head"><button class="clv3-cal-nav" aria-label="${__("Previous month")}" data-cal-nav="-1">‹</button><b>${m.format("MMMM YYYY")}</b><button class="clv3-cal-nav" aria-label="${__("Next month")}" data-cal-nav="1">›</button></div>
			<div class="clv3-cal-dow"><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span><span>Su</span></div>
			<div class="clv3-cal-days">${days}</div>
			<div class="clv3-cal-quick"><button data-quick="0">${__("Today")}</button><button data-quick="1">${__("Tomorrow")}</button></div>`).show();
	}

	fMissing() {
		const f = this.f;
		const isLog = f.mode === "log";
		const out = [];
		if (f.np) {
			const np = this.fVals("np");
			if (!np.company) out.push(__("company name"));
			if (!np.first || !np.phone) out.push(__("contact name & phone"));
			if (!np.addr || !np.city) out.push(__("address & city"));
		} else {
			if (!f.party) out.push(__("customer"));
			if (f.nc) {
				const nc = this.fVals("nc");
				if (!nc.first || !nc.phone) out.push(__("contact name & phone"));
			} else if (!f.contact) out.push(__("contact"));
		}
		if (!this.ref("subject").val().trim()) out.push(__("subject"));
		if (this.fWrongTime()) out.push(isLog ? __("a start time that is not in the future") : __("a start time that is not in the past"));
		if (this.fDur() < 0) out.push(__("end time"));
		if (f.nm) out.push(__("Add to call (new contact)"));
		if (isLog && !f.outcome) out.push(__("outcome"));
		if (isLog && f.fu && (!f.fuDate || !f.fuTime)) out.push(__("follow-up date"));
		else if (isLog && f.fu && moment(`${f.fuDate} ${f.fuTime}`, "YYYY-MM-DD HH:mm").isBefore(moment())) out.push(__("a follow-up time that is not in the past"));
		return out;
	}

	fPaintSlip() {
		const f = this.f;
		const esc = frappe.utils.escape_html;
		const isLog = f.mode === "log";
		const dur = this.fDur();
		const NS = "__ns__";
		this.ref("slip-head").html(`<div class="clv3-slip-k">${isLog ? __("LOGGED CALL") : __("SCHEDULED CALL")} · ${f.dir === "Outbound" ? "↗ " + __("Outbound") : "↙ " + __("Inbound")}</div>
			<div class="clv3-slip-t">${moment(f.date).format("ddd D MMM")}, ${this.fmtTime(f.start)} – ${this.fmtTime(f.end)}</div>
			<div class="clv3-slip-s">${dur >= 0 ? __("{0} min call", [dur]) : __("End is before start")}</div>`);

		const np = f.np ? this.fVals("np") : {};
		const nc = f.nc ? this.fVals("nc") : {};
		const con = this.fCon();
		const fuTxt = f.fu ? __("Follow-up {0}", [moment(f.fuDate).format("D MMM")]) : "";
		const rows = [
			[__("Customer"), f.np ? (np.company ? np.company + " " + __("(new)") : NS) : f.party ? f.party.title : NS],
			[__("Spoke to"), f.np ? [np.first, np.last].filter(Boolean).join(" ") || NS : f.nc ? [nc.first, nc.last].filter(Boolean).join(" ") || NS : con ? con.full_name : NS],
			[__("Call logged by"), (this.fDef && this.fDef.me && this.fDef.me.full_name) || frappe.session.user_fullname || frappe.session.user],
			[__("Sales team"), ((f.party && f.party.sales_team) || []).join(", ") || "—"],
			[__("In call member"), f.our.map((m) => m.full_name).join(", ") || "—"],
			[__("Customer member"), f.mem.map((m) => m.full_name).join(", ") || "—"],
		];
		if (isLog) {
			rows.push([__("Outcome"), f.outcome ? __(f.outcome) : NS]);
			rows.push([__("Next step"), [fuTxt, f.apt && __("Visit")].filter(Boolean).join(" · ") || __("None")]);
		} else {
			rows.push([__("Popup reminder"), this.ref("reminder").val() || __("None")]);
			rows.push([__("Email reminder"), this.ref("email-rem").val() || __("None")]);
		}
		if (f.rel_name) rows.push([__("Related"), f.rel_name]);
		this.ref("slip-rows").html(rows.map(([k, v]) => {
			const miss = v === NS;
			const label = miss ? (k === __("Spoke to") ? __("Not selected") : __("Not set")) : v;
			return `<div class="clv3-slip-row"><span>${esc(k)}</span><b class="${miss ? "miss" : ""}">${esc(label)}</b></div>`;
		}).join(""));

		const will = [__("Call")];
		if (f.np) will.push(__("New prospect"));
		if (f.nc) will.push(__("New contact"));
		if (isLog && f.fu) will.push(__("Follow-up call"));
		if (isLog && f.apt) will.push(__("Visit"));
		this.ref("slip-will").html(will.map((w) => `<span>✓ ${esc(w)}</span>`).join(""));

		const miss = this.fMissing();
		this.ref("missing").html(`${__("Still needed")}: <b>${esc(miss.join(", "))}</b>`).toggle(miss.length > 0);
	}

	fSave() {
		const f = this.f;
		if (!f || f.saving) return;
		const miss = this.fMissing();
		if (miss.length) {
			frappe.show_alert({ message: __("Fill {0} first", [miss.join(", ")]), indicator: "orange" });
			this.fPaintSlip();
			return;
		}
		const isLog = f.mode === "log";
		const data = {
			mode: f.mode,
			direction: f.dir,
			party_doctype: f.party ? f.party.doctype : "",
			party_name: f.party ? f.party.name : "",
			contact: f.nc ? "" : f.contact,
			new_contact: f.nc ? this.fVals("nc") : null,
			new_prospect: f.np ? this.fVals("np") : null,
			subject: this.ref("subject").val().trim(),
			start_date: f.date,
			start_time: f.start + ":00",
			end_date: f.endDateOn ? this.ref("end-date").val() || f.date : f.date,
			end_time: f.end + ":00",
			our_team: f.our.map((m) => m.name),
			customer_team: f.mem.map((m) => (m.name ? { name: m.name } : m)),
			outcome: isLog ? f.outcome : "",
			notes: this.ref("notes").val().trim(),
			reminder: isLog ? "" : this.ref("reminder").val() || "",
			email_reminder: isLog ? "" : this.ref("email-rem").val() || "",
			rel_dt: f.rel_dt,
			rel_name: f.rel_name,
			follow_up: isLog && f.fu ? { date: f.fuDate, time: f.fuTime + ":00", subject: this.ref("fu-subject").val().trim() } : null,
		};
		f.saving = true;
		const $btn = this.ref("form-page").find("[data-act='save']").prop("disabled", true);
		this.api("save_call", { data: JSON.stringify(data) }).then((r) => {
			f.saving = false;
			$btn.prop("disabled", false);
			let msg = isLog ? __("Call {0} saved", [r.call]) : __("Call {0} scheduled", [r.call]);
			if (r.follow_up) msg += " · " + __("follow-up scheduled");
			frappe.show_alert({ message: msg, indicator: "green" }, 6);
			// the list / call page reloads itself when it is shown
			this.closeNewCall().then(() => {
				if (isLog && f.apt) this.openAppointmentFromCall(Object.assign({ call: r.call }, r), data);
			});
		}).catch(() => {
			f.saving = false;
			$btn.prop("disabled", false);
		});
	}

	// "Book a visit" — opens the full Appointment form, filled from this call; the user picks the time and saves.
	openAppointmentFromCall(r, data) {
		const call = r.call || "";
		const info = call ? this.api("get_call_detail", { name: call }).catch(() => ({})) : Promise.resolve({});
		info.then((d) => {
			const c = d.contact || {};
			frappe.model.with_doctype("Appointment", () => {
				const doc = frappe.model.get_new_doc("Appointment");
				Object.assign(doc, {
					appointment_with: r.party_doctype,
					party: r.party_name,
					subject: data.subject || "",
					customer_name: (d.party || {}).title || r.party_name,
					customer_email: c.email || "",
					customer_phone_number: c.phone || "",
					customer_details: d.notes || "",
				});
				// shows the visit in the call's Activity tab
				if (call) Object.assign(doc, { reference: "Call List", reference_to: call, call_list: call });
				frappe.set_route("Form", "Appointment", doc.name);
			});
		});
	}

	// ================= PART 3 · Call page (detail view) =================
	openCall(name) {
		if (!name) return;
		if (this.dv && this.dv.d && this.dv.name === name) {
			// back from the New call form: keep the open tab, refresh the data
			this.ref("list-page").hide();
			this.ref("form-page").hide();
			this.ref("detail-page").show();
			this.loadCall();
			return;
		}
		this.dv = { name, tab: "over", box: "", mk: "", actTab: "", actFF: "Scheduled", cons: null, d: null, editNotes: false };
		this.ref("list-page").hide();
		this.ref("form-page").hide();
		this.ref("detail-page").show().html(`<div class="clv3-main"><div class="clv3-card clv3-empty">${__("Loading…")}</div></div>`);
		window.scrollTo(0, 0);
		this.loadCall();
	}

	loadCall() {
		const dv = this.dv;
		return this.api("get_call_detail", { name: dv.name }).then((d) => {
			if (this.dv !== dv) return;
			dv.d = d;
			if (!dv.cons) {
				const main = d.contact && d.contact.name;
				dv.cons = main ? [main] : [];
			}
			this.repaintCall();
		}).catch(() => {
			this.ref("detail-page").html(`<div class="clv3-main"><div class="clv3-card clv3-empty">${__("Could not open this call.")} <a href="#" data-d="back">${__("Back to calls")}</a></div></div>`);
		});
	}

	showList() {
		this.dv = null;
		this.ref("form-page").hide();
		this.ref("detail-page").hide().empty();
		this.ref("list-page").show();
		window.scrollTo(0, 0);
		this.readUrl();
		this.paintView();
		this.reload();
		this.loadScheduled(true);
	}

	callLook(status) {
		return {
			Held: { pill: "st-held", head: "#16a34a", type: __("HELD CALL") },
			Scheduled: { pill: "st-scheduled", head: "#2f4de0", type: __("SCHEDULED CALL") },
			"Not Responding": { pill: "st-not-responding", head: "#be123c", type: __("NOT RESPONDING") },
			Cancelled: { pill: "st-cancelled", head: "#6b7190", type: __("CANCELLED CALL") },
		}[status] || { pill: "", head: "#2f4de0", type: String(status || "").toUpperCase() };
	}

	paintCall() {
		const dv = this.dv;
		const d = dv.d;
		const esc = frappe.utils.escape_html;
		const isSch = d.status === "Scheduled";
		const look = this.callLook(d.status);
		const p = d.party || {};
		const c = d.contact || {};
		const dirTxt = d.direction === "Inbound" ? "↙ " + __("Inbound") : "↗ " + __("Outbound");
		const day = d.start_date ? moment(d.start_date).format("ddd D MMM") : "";
		const tStart = d.start_time ? this.fmtTime(d.start_time) : "";
		const tEnd = d.end_time ? this.fmtTime(d.end_time) : "";
		const range = isSch || !tEnd ? tStart : `${tStart} – ${tEnd}`;
		const rel = d.reference_to ? `${d.reference_to}` : "—";
		const relChip = d.reference_to ? `<a href="#" class="clvd-relchip" data-open-dt="${esc(d.reference)}" data-open="${esc(d.reference_to)}"><i class="ti ti-link"></i>${esc(__(d.reference || ""))} · ${esc(d.reference_to)}</a>` : "";
		const og = clv3OutcomeGroup(d.outcome);
		const outCls = d.outcome === "Requirement received" ? "req" : "g-" + clv3Slug(og);
		let startsIn = "";
		if (isSch && d.start_date) {
			const mins = moment(`${d.start_date} ${d.start_time || "00:00:00"}`, "YYYY-MM-DD HH:mm:ss").diff(moment(), "minutes");
			startsIn = mins >= 0 ? __("Starts in {0}", [this.clvDur(mins)]) : __("Overdue by {0}", [this.clvDur(-mins)]);
		}
		const whenLine = [moment(d.start_date).format("ddd D MMM"), range, !isSch && d.minutes ? `${d.minutes} min` : startsIn].filter(Boolean).join(" · ");
		const spoke = isSch ? __("Calling") : __("Spoke to");
		const nextFu = (d.linked || []).find((x) => x.kind === "call");
		const btn = (act, label, cls) => `<button class="clv3-btn ${cls || ""}" data-d="${act}">${label}</button>`;
		const actions = isSch
			? btn("cancel", __("Cancel call")) + btn("rs", __("Reschedule")) + btn("done", "✓ " + __("Mark as done"), "clvd-btn-green")
			: btn("fu", "＋ " + __("Follow-up call"), "clv3-btn-primary");
		const phone = (c.phone || "").replace(/[^\d+]/g, "");
		const wa = phone.replace(/^\+/, "").replace(/^0+/, "");
		const quick = [
			["call", __("Call"), "ti-phone", "#ecfdf5", "#047857", phone ? `tel:${phone}` : ""],
			["wa", __("WhatsApp"), "ti-brand-whatsapp", "#f0fdf4", "#15803d", wa ? `https://wa.me/${wa.length === 10 ? "91" + wa : wa}` : ""],
			["mail", __("Email"), "ti-mail", "#eff6ff", "#1d4ed8", c.email ? `mailto:${c.email}` : ""],
			["c360", __("Customer 360°"), "ti-user", "#f5f3ff", "#6d28d9", ""],
		];
		const [abg, afg] = p.doctype === "Prospect" ? ["#fff4e6", "#c2410c"] : ["#dcfce7", "#166534"];


		const slipRows = [[__("Customer"), p.title || "—"], [spoke, c.full_name || "—"], [__("Call logged by"), d.call_owner || "—"], [__("Sales team"), (d.sales_team || []).join(", ") || "—"], [__("With"), (d.others || []).concat((d.customer_members || []).map((m) => m.full_name)).join(", ") || "—"]];
		if (isSch) slipRows.push([__("Popup reminder"), d.reminder || "—"], [__("Email reminder"), d.email_reminder || "—"]);
		else {
			slipRows.push([__("Outcome"), d.outcome || "—"]);
			slipRows.push([__("Next step"), nextFu ? __("Follow-up {0}", [moment(nextFu.date).format("D MMM")]) : __("None")]);
		}
		slipRows.push([__("Related"), rel]);

		const KIND = {
			call: ["☎", "#eef2ff", "#2f4de0", __("Follow-up call")], lead: ["◆", "#f5f3ff", "#6d28d9", __("Lead")],
			opp: ["◎", "#ecfdf5", "#047857", __("Opportunity")], apt: ["▣", "#fff7ed", "#c2410c", __("Appointment")], source: ["↩", "#f1f3f9", "#4b5270", ""],
		};
		const linkedRows = (d.linked || []).map((x) => {
			const k = KIND[x.kind] || KIND.source;
			const head = x.kind === "source" ? `${esc(__(x.doctype))} · ${esc(x.name)}` : `${k[3]} · ${esc(x.name)}`;
			const sub = x.kind === "call" ? [x.date && moment(x.date).format("ddd D MMM"), x.time && this.fmtTime(x.time), x.who].filter(Boolean).join(" · ") : x.title;
			return `<a href="#" class="clvd-lrow" data-open-dt="${esc(x.doctype)}" data-open="${esc(x.name)}">
				<span class="clvd-ic" style="background:${k[1]};color:${k[2]}">${k[0]}</span>
				<span class="clvf-min0" style="flex:1"><b>${head}</b><span>${esc(sub || "")}</span></span>
				${x.status ? `<span class="clv3-pill st-${clv3Slug(x.status)}">${esc(__(x.status))}</span>` : ""}<span class="clvd-chev">›</span></a>`;
		}).join("");

		const MK = {
			lead: [__("Lead"), __("Customer still deciding"), "◆", "#f5f3ff", "#6d28d9", "#c4b5fd"],
			opp: [__("Opportunity"), __("Customer confirmed"), "◎", "#ecfdf5", "#047857", "#86efac"],
			apt: [__("Appointment"), __("Book a visit"), "▣", "#fff7ed", "#c2410c", "#fdba74"],
			fu: [__("Follow-up call"), __("Schedule the next call"), "☎", "#eef2ff", "#2f4de0", "#a5b4fc"],
		};
		const makers = Object.keys(MK).map((k) => {
			const m = MK[k];
			const on = dv.mk === k;
			return `<button class="clvd-maker ${on ? "on" : ""}" data-mk="${k}" style="${on ? `border-color:${m[4]};background:${m[3]}` : ""}">
				<span class="clvd-ic" style="background:${m[3]};color:${m[4]}">${m[2]}</span>
				<span class="clvf-min0"><b>＋ ${m[0]}</b><span>${m[1]}</span></span></button>`;
		}).join("");
		let mkPanel = "";
		if (dv.mk && dv.mk !== "fu") {
			const m = MK[dv.mk];
			const conNames = (d.contacts || []).filter((x) => dv.cons.includes(x.name)).map((x) => x.full_name);
			const rows = {
				lead: [[__("Customer"), p.title], [__("Contacts"), conNames.join(", ") || "—"], [__("Source"), `${__("Call")} · ${d.name}`], [__("Lead owner"), d.call_owner || d.owner_name],
					[__("Territory"), p.territory || "—"], [__("Notes"), (d.notes || "").slice(0, 90) + ((d.notes || "").length > 90 ? "…" : "") || "—"], [__("Requirements"), __("Added on the lead page after it is created")]],
				opp: [[__("Customer"), p.title], [__("Contact"), c.full_name || "—"], [__("Source"), `${__("Call")} · ${d.name}`], [__("Owner"), d.call_owner || d.owner_name], [__("Related to"), rel]],
				apt: [[__("Customer"), p.title], [__("Contact"), [c.full_name, c.phone].filter(Boolean).join(" · ") || "—"], [__("Purpose"), d.subject], [__("Assigned to"), d.call_owner || d.owner_name], [__("From call"), d.name]],
			}[dv.mk];
			const conChips = dv.mk === "lead" ? `<div class="clv3-field"><span class="clv3-lab">${__("Contacts on the lead")}</span><div class="clv3-chips" style="margin-top:0">${(d.contacts || []).map((x) => {
				const on = dv.cons.includes(x.name);
				return `<button class="clvd-con ${on ? "on" : ""}" data-con-t="${esc(x.name)}">${on ? "✓" : "＋"} ${esc(x.full_name)} <span>· ${esc(x.designation || "—")}</span>${on && dv.cons[0] === x.name ? " · " + __("main") : ""}</button>`;
			}).join("") || `<span class="clv3-mini">${__("No contacts on this customer")}</span>`}</div></div>` : "";
			mkPanel = `<div class="clvd-mk" style="border-color:${m[5]};background:${m[3]}">
				<div class="clvd-mk-head"><span class="clvd-ic clvd-ic-lg" style="color:${m[4]};border-color:${m[5]}">${m[2]}</span>
					<div><b>${__("New {0}", [m[0]])}</b><span>${__("Your New {0} form opens already filled from this call", [m[0]])}</span></div>
					<button class="clvd-x" data-d="mk-close" aria-label="${__("Close")}">✕</button></div>
				<div class="clvd-mk-rows">${rows.map(([k, v]) => `<div><span class="ok">✓</span><span class="k">${esc(k)}</span><b>${esc(v || "—")}</b></div>`).join("")}</div>
				${conChips}
				<div class="clvd-mk-acts"><button class="clv3-btn" data-d="mk-close">${__("Cancel")}</button><button class="clv3-btn clv3-btn-primary" style="background:${m[4]}" data-d="mk-go">${__("Open New {0} form", [m[0]])} ↗</button></div>
			</div>`;
		}

		const hm = (t) => (t ? moment(t, "HH:mm:ss").format("HH:mm") : ""); // the server sends 9:30:00 without the first 0
		let box = "";
		if (isSch && dv.box === "done") {
			box = `<section class="clvd-box clvd-box-done">
				<div class="clvd-box-head"><span class="clvd-tickc">✓</span><div><h2>${__("Mark as done")}</h2><span>${__("How did the call go?")}</span></div></div>
				${this.doneFields(d)}
				<div class="clvd-box-acts"><button class="clv3-btn" data-d="box-close">${__("Cancel")}</button><button class="clv3-btn clvd-btn-green" data-d="done-save">${__("Save as done")}</button></div>
			</section>`;
		} else if (isSch && dv.box === "rs") {
			box = `<section class="clvd-box clvd-box-rs">
				<div><h2>${__("Reschedule")}</h2><span>${__("Move this call to another time")}</span></div>
				<div class="clvd-g3 clvd-g3-rs">
					<div class="clv3-field"><label class="clv3-lab">${__("New date")} *</label><input type="date" class="clv3-in" data-dbox="date" min="${frappe.datetime.get_today()}" value="${esc(moment().add(1, "day").format("YYYY-MM-DD"))}"></div>
					<div class="clv3-field"><label class="clv3-lab">${__("Time")} *</label>${this.timeField("time", hm(d.start_time) || "11:00")}</div>
					<div class="clv3-field"><label class="clv3-lab">${__("Reason")}</label><input class="clv3-in" data-dbox="reason" placeholder="${__("e.g. Customer busy, asked to call Friday")}"></div>
				</div>
				<div class="clvd-box-acts"><button class="clv3-btn" data-d="box-close">${__("Cancel")}</button><button class="clv3-btn clv3-btn-primary" data-d="rs-save">${__("Reschedule")}</button></div>
			</section>`;
		}

		const hist = (d.history || []).map((h) => `<a href="#" class="clvd-hist" data-open-dt="Call List" data-open="${esc(h.name)}"><span>${h.date ? moment(h.date).format("D MMM") : ""}</span><span><b>${esc(h.subject)}</b><span>${esc([h.outcome || __(h.status), h.this ? __("this call") : ""].filter(Boolean).join(" · "))}</span></span></a>`).join("");

		this.ref("detail-page").html(`
		<header class="clv3-top"><div class="clv3-top-in">
			<div class="clv3-crumb"><a href="#" data-d="back">‹ ${__("Calls")}</a><span>/</span><b>${esc(d.name)}</b></div>
			<div class="clv3-top-actions">${d.can_write ? actions : ""}</div>
		</div></header>
		<main class="clv3-main clv3-form-grid">
			<div class="clv3-form-col">
				<div class="clv3-ftitle"><span class="clv3-ftitle-ic"><i class="ti ti-phone"></i></span>
					<div class="clvf-min0"><h1 class="clv3-h1">${esc(d.subject || __("(no subject)"))}</h1><div class="clv3-ftitle-sub">${esc(d.name)} · ${__("logged by {0}", [esc(d.owner_name)])} · ${moment(d.created, "YYYY-MM-DD HH:mm:ss").format("D MMM, h:mm A")}</div></div></div>

				<section class="clv3-sec clvd-hero">
					<div class="clv3-row-flex" style="gap:8px">
						<span class="clv3-pill ${look.pill} clvd-dotpill"><i></i>${esc(__(d.status))}</span>
						${d.outcome ? `<span class="clv3-opill ${outCls}" style="margin:0">${esc(__(d.outcome))}</span>` : ""}
						<span class="clvd-dirpill">${dirTxt}</span>
						<span class="clvd-whenline">${esc(whenLine)}</span>
					</div>
					<div class="clv3-row-flex" style="gap:14px;flex-wrap:nowrap">
						<span class="clvd-av" style="background:${abg};color:${afg}">${esc(this.fIni(p.title))}</span>
						<div class="clvf-min0" style="flex:1"><div class="clv3-row-flex" style="gap:8px"><b class="clvd-cname">${esc(p.title || "—")}</b>${p.doctype ? `<span class="clv3-badge ${p.doctype === "Prospect" ? "pr" : ""}">${esc(__(p.doctype))}</span>` : ""}</div>
						<div class="clv3-picked-meta clvd-spoke"><span>${c.full_name ? `${spoke} <b>${esc(c.full_name)}</b>` : __("No contact on this call")}</span>${relChip}</div></div>
					</div>
					<div class="clvd-quick">${quick.map(([k, t, icn, bg, fg, href]) => `<a class="clvd-qp ${href || k === "c360" ? "" : "off"}" ${href ? `href="${esc(href)}" target="_blank" rel="noopener"` : `href="#" data-q="${k}"`}><span style="background:${bg};color:${fg}"><i class="ti ${icn}"></i></span>${t}</a>`).join("")}</div>
				</section>

				${box}

				<div class="clvd-tabs" role="tablist">
					<button class="clvd-tab ${dv.tab === "over" ? "on" : ""}" data-dtab="over">${__("Overview")}</button>
					<button class="clvd-tab ${dv.tab === "act" ? "on" : ""}" data-dtab="act">${__("Activity")}<span>${((d.activities || {}).items || []).length}</span></button>
				</div>

				${dv.tab === "over" ? `
				<section class="clv3-sec">
					<div class="clv3-row-flex clvd-sh"><h2>${__("Call details")}</h2></div>
					${this.detailsBlock()}
				</section>
				<section class="clv3-sec">
					<div class="clv3-row-flex clvd-sh" style="gap:8px"><h2>${__("Linked to this call")}</h2><span class="clv3-mini">${__("leads, opportunities, visits and calls made from it")}</span></div>
					<div class="clvd-makers">${makers}</div>
					${mkPanel}
					${linkedRows || `<div class="clvd-none">${__("Nothing yet — add a follow-up call, a visit or a lead.")}</div>`}
				</section>` : this.activityBlock()}
			</div>

			<aside class="clv3-slip-wrap">
				<div class="clv3-slip">
					<div class="clv3-slip-head" style="background:${look.head}">
						<div class="clv3-slip-k" style="color:rgba(255,255,255,.8)">${look.type} · ${dirTxt}</div>
						<div class="clv3-slip-t">${esc(day)}${range ? ", " + esc(range) : ""}</div>
						<div class="clv3-slip-s">${isSch ? esc(startsIn) : d.minutes ? __("{0} min call", [d.minutes]) : "&nbsp;"}</div>
					</div>
					<div class="clv3-slip-body">${slipRows.map(([k, v]) => `<div class="clv3-slip-row"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join("")}</div>
				</div>
				${p.doctype === "Customer" || p.doctype === "Prospect" ? `<div class="clvd-card"><h3>${esc(__(p.doctype))}</h3>
					<div class="clvd-kv"><span>${__("Account manager")}</span><b>${esc(p.am_name || "—")}</b></div>
					<div class="clvd-kv"><span>${__("Territory")}</span><b>${esc(p.territory || "—")}</b></div>
					<div class="clvd-kv"><span>${__("Open opportunities")}</span><b>${p.open_opps || 0}</b></div></div>` : ""}
				${hist ? `<div class="clvd-card"><h3>${__("Last calls with {0}", [esc((p.title || "").split(" ")[0])])}</h3>${hist}</div>` : ""}
			</aside>
		</main>`);
	}

	// Call details (approved option B): summary tiles, people row, notes card editable on the page
	detailsBlock() {
		const dv = this.dv;
		const d = dv.d;
		const esc = frappe.utils.escape_html;
		const isSch = d.status === "Scheduled";
		const c = d.contact || {};
		const notSet = (t) => `<p class="clvd-tv clvd-mut">${esc(t)}</p>`;
		const tStart = d.start_time ? this.fmtTime(d.start_time) : "";
		const tEnd = d.end_time ? this.fmtTime(d.end_time) : "";
		const sameHalf = tStart.slice(-2) === tEnd.slice(-2);
		const time = !isSch && tEnd ? `${sameHalf ? tStart.slice(0, -3) : tStart} – ${tEnd}` : tStart;
		const dur = isSch ? "" : d.minutes ? (d.minutes >= 60 ? `${Math.floor(d.minutes / 60)} h ${d.minutes % 60} min` : `${d.minutes} min`) : "";
		const og = clv3OutcomeGroup(d.outcome);
		const tile = (icon, label, val, empty) => `<div class="clvd-tile"><p class="clvd-tl"><i class="ti ${icon}"></i> ${esc(label)}</p>${val ? `<p class="clvd-tv">${val}</p>` : notSet(empty)}</div>`;
		const tiles = [
			// date, time and length in one card
			`<div class="clvd-tile"><p class="clvd-tl"><i class="ti ti-calendar"></i> ${__("Date & time")}</p>
				<p class="clvd-tv clvd-when">${[
					d.start_date ? esc(moment(d.start_date).format("ddd, D MMM YYYY")) : `<em>${__("No date")}</em>`,
					time ? esc(time) : `<em>${__("Time not set")}</em>`,
					dur ? esc(dur) : isSch ? "" : `<em>${__("Duration not logged")}</em>`,
				].filter(Boolean).map((x) => `<span>${x}</span>`).join("")}</p></div>`,
			tile(d.direction === "Inbound" ? "ti-arrow-down-left" : "ti-arrow-up-right", __("Direction"), esc(__(d.direction || "Outbound")), ""),
			tile("ti-flag", __("Outcome"), d.outcome ? `<span class="clv3-pill og-${d.outcome === "Requirement received" ? "req" : clv3Slug(og)}">${esc(__(d.outcome))}</span>` : "", isSch ? __("After the call") : __("Not set")),
		].join("");
		// lines: extra details, each on its own line under the name
		const person = (ini, cls, label, name, sub, lines, act) => `<div class="clvd-person"><span class="clvd-pav ${cls}">${esc(ini)}</span><div class="clvf-min0"><p class="clvd-tl">${esc(label)}</p>${name ? `<p class="clvd-pn">${esc(name)}${sub ? ` <span>· ${esc(sub)}</span>` : ""}</p>` : `<p class="clvd-pn clvd-mut">${esc(sub)}</p>`}${(lines || []).filter(Boolean).map((x) => `<p class="clvd-pl">${esc(x)}</p>`).join("")}</div>${act || ""}</div>`;
		const owner = d.call_owner || d.owner_name || "";
		const ownerCell = person(this.fIni(owner), "a", __("Call logged by"), owner, "", [(d.owner_card || {}).designation, (d.owner_card || {}).phone]);
		// Contact / Our team / Customer team: pencil opens a dropdown over the page (dv.edit)
		const ed = dv.edit || {};
		const canCon = d.can_write && ["Customer", "Prospect"].includes((d.party || {}).doctype) && !!d.party.name;
		const pen = (kind, label) => `<button class="clvd-pen" data-pe="${kind}" title="${esc(label)}" aria-label="${esc(label)}"><i class="ti ti-pencil"></i></button>`;
		const contactCell = person(c.full_name ? this.fIni(c.full_name) : "?", "g", __("Contact"), c.full_name || "", c.full_name ? "" : __("No contact"), c.full_name ? [c.designation, c.phone] : [], canCon ? pen("con", __("Edit contact")) + (ed.kind === "con" ? this.peopleEditor() : "") : "");
		// who else was on the call: our people (Users) | the customer's people (Contacts)
		const members = (icon, title, list, kind, can) => `<div class="clvd-mbox">
			<div class="clvd-mhead"><span class="clvd-mtitle"><i class="ti ${icon}"></i> ${esc(title)}</span><span class="clvd-mcount">${list.length}</span>${can ? pen(kind, __("Edit {0}", [title])) : ""}</div>
			<div data-mbody="${kind}">${this.memberLines(list, kind)}</div>${ed.kind === kind ? this.peopleEditor() : ""}
		</div>`;
		const teams = `
			${members("ti-building", __("In call member"), d.our_members || [], "our", d.can_write)}
			${members("ti-users", __("Customer member"), d.customer_members || [], "mem", canCon)}`;
		const notes = dv.editNotes
			? `<textarea class="clv3-ta" rows="4" data-ref="d-notes-in" placeholder="${__("What did the customer say?")}">${esc(d.notes || "")}</textarea>
				<div class="clvd-box-acts" style="margin-top:8px"><button class="clv3-btn clv3-btn-sm" data-d="notes-cancel">${__("Cancel")}</button><button class="clv3-btn clv3-btn-sm clv3-btn-primary" data-d="notes-save">${__("Save notes")}</button></div>`
			: `<div class="clvd-nbox ${d.can_write ? "edit" : ""}" ${d.can_write ? `data-d="notes-edit" role="button" tabindex="0" title="${__("Click to edit")}"` : ""}>${d.notes ? esc(d.notes) : `<span class="clvd-mut">${__("No notes yet — click to add")}</span>`}</div>`;
		return `<div class="clvd-tiles">${tiles}</div>
			<div class="clvd-who">
				${ownerCell}
				${contactCell}
				${teams}
			</div>
			<div class="clv3-row-flex" style="margin-bottom:6px"><span class="clvd-nlab">${__("Description")}</span>${d.can_write && !dv.editNotes ? `<button class="clv3-btn clv3-btn-sm clv3-ml-auto" data-d="notes-edit"><i class="ti ti-pencil"></i> ${__("Edit")}</button>` : ""}</div>
			${notes}`;
	}

	// ----- time picker (Mark as done, Reschedule). The value stays in a hidden input as HH:mm -----
	timeField(key, value) {
		const cell = (k, v, label) => `<button type="button" data-tp-${k}="${v}">${label}</button>`;
		const two = (n) => String(n).padStart(2, "0");
		const hours = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((h) => cell("h", h, h)).join("");
		const mins = Array.from({ length: 12 }, (x, i) => cell("m", i * 5, two(i * 5))).join("");
		return `<div class="clvt" data-tp>
			<button type="button" class="clv3-in clvt-btn" data-tp-open aria-haspopup="dialog"><i class="ti ti-clock"></i><b data-tp-label>${this.fmtTime(value)}</b><i class="ti ti-chevron-down"></i></button>
			<input type="hidden" data-dbox="${key}" value="${value}">
			<div class="clvt-pop" role="dialog" aria-label="${__("Pick the time")}" style="display:none">
				<div class="clvt-head"><input data-tp-in="h" inputmode="numeric" maxlength="2" aria-label="${__("Hour")}"><em>:</em><input data-tp-in="m" inputmode="numeric" maxlength="2" aria-label="${__("Minute")}">
					<div class="clvt-ap">${cell("ap", "AM", "AM")}${cell("ap", "PM", "PM")}</div></div>
				<p>${__("Hour")}</p><div class="clvt-grid">${hours}</div>
				<p>${__("Minute")}</p><div class="clvt-grid">${mins}</div>
				<div class="clvt-foot"><button type="button" class="clv3-link" data-tp-now>${__("Now")}</button><button type="button" class="clv3-btn clv3-btn-sm clv3-btn-primary" data-tp-ok>${__("Done")}</button></div>
			</div></div>`;
	}

	timePaint($t, keep) {
		const m = moment($t.find("[data-dbox]").val(), "HH:mm");
		$t.find("[data-tp-label]").text(m.format("h:mm A"));
		$t.find("[data-tp-in='h']").not(keep || null).val(m.format("hh"));
		$t.find("[data-tp-in='m']").not(keep || null).val(m.format("mm"));
		const now = { h: +m.format("h"), m: m.minute(), ap: m.format("A") };
		Object.keys(now).forEach((k) => $t.find(`[data-tp-${k}]`).each(function () {
			$(this).toggleClass("on", $(this).attr("data-tp-" + k) === String(now[k]));
		}));
	}

	// change = {h: 1-12, m: 0-59, ap: AM/PM} (any of them) or a full "HH:mm"
	timeSet($t, change, keep) {
		const $v = $t.find("[data-dbox]");
		const old = $v.val();
		let val = change;
		if (typeof change !== "string") {
			const m = moment(old, "HH:mm");
			const c = Object.assign({ h: +m.format("h"), m: m.minute(), ap: m.format("A") }, change);
			val = moment(`${c.h}:${String(c.m).padStart(2, "0")} ${c.ap}`, "h:mm A").format("HH:mm");
		}
		$v.val(val);
		this.timePaint($t, keep);
		// a new start time moves the end time too, so the call keeps its length
		if ($v.attr("data-dbox") === "start") {
			const $end = $t.closest(".clvd-box").find("[data-dbox='end']").closest("[data-tp]");
			const len = moment($end.find("[data-dbox]").val(), "HH:mm").diff(moment(old, "HH:mm"), "minutes");
			const end = moment(val, "HH:mm").add(len, "minutes");
			if (len > 0 && end.isSame(moment(val, "HH:mm"), "day")) {
				$end.find("[data-dbox]").val(end.format("HH:mm"));
				this.timePaint($end);
			}
		}
	}

	// on = click binder, $in = where the fields are (the call page or a dialog)
	bindTime(on, $in) {
		const me = this;
		const box = (el) => $(el).closest("[data-tp]");
		const close = () => {
			const $p = $(".clvt-pop:visible");
			if (!$p.length) return;
			me.timePaint(box($p)); // a half typed number goes back to the saved one
			$p.hide();
		};
		on("[data-tp-open]", function () {
			const $t = box(this);
			const isOpen = $t.find(".clvt-pop").is(":visible");
			close();
			if (isOpen) return;
			me.timePaint($t);
			const pop = $t.find(".clvt-pop").show()[0];
			$t.find("[data-tp-in='h']").trigger("focus").trigger("select");
			pop.scrollIntoView({ block: "nearest" }); // small screens: show the whole picker
		});
		on("[data-tp-h]", function () { me.timeSet(box(this), { h: +$(this).attr("data-tp-h") }); });
		on("[data-tp-m]", function () { me.timeSet(box(this), { m: +$(this).attr("data-tp-m") }); });
		on("[data-tp-ap]", function () { me.timeSet(box(this), { ap: $(this).attr("data-tp-ap") }); });
		on("[data-tp-now]", function () { me.timeSet(box(this), moment().format("HH:mm")); });
		on("[data-tp-ok]", close);
		$in.on("input", "[data-tp-in]", function () {
			const k = $(this).attr("data-tp-in");
			const txt = $(this).val().replace(/\D/g, "");
			$(this).val(txt);
			const n = +txt;
			if (txt === "" || (k === "h" ? n < 1 || n > 23 : n > 59)) return;
			// 14 typed as hour = 2 PM
			if (k === "h") me.timeSet(box(this), n > 12 ? { h: n - 12, ap: "PM" } : { h: n }, this);
			else me.timeSet(box(this), { m: n }, this);
		});
		// Enter / Esc close only the picker. On window, in the capture phase: a dialog around it would close on Esc first
		if (!this._timeKeys) {
			this._timeKeys = true;
			window.addEventListener("keydown", (e) => {
				const $t = $(e.target).closest("[data-tp]");
				if (!$t.find(".clvt-pop:visible").length) return;
				if (e.key !== "Escape" && !(e.key === "Enter" && $(e.target).is("input"))) return;
				e.preventDefault();
				e.stopImmediatePropagation();
				me.timePaint($t);
				$t.find(".clvt-pop").hide();
				$t.find("[data-tp-open]").trigger("focus");
			}, true);
		}
		$(document).off("click.clv3time").on("click.clv3time", (e) => {
			if (!$(e.target).closest("[data-tp]").length) close();
		});
	}

	// one short line per person (name + designation); click opens designation and number.
	// After 3 people: "+N more", but everyone while the list is edited
	memberLines(list, kind, all) {
		const esc = frappe.utils.escape_html;
		const MAX = 3;
		if (!list.length) return `<p class="clvd-mempty">${__("No one added")}</p>`;
		const line = (m) => {
			const more = [m.designation || m.role, m.phone].filter(Boolean);
			const head = `<span class="clvd-pav ${kind === "our" ? "a" : "g"}">${esc(this.fIni(m.full_name))}</span><span class="clvd-mname">${esc(m.full_name)}</span>`;
			if (!more.length) return `<div class="clvd-mrow"><div class="clvd-mline">${head}</div></div>`;
			return `<details class="clvd-mrow"><summary class="clvd-mline">${head}<span class="clvd-mrole">${esc(more[0])}</span><i class="ti ti-chevron-down clvd-mchev"></i></summary>
				<div class="clvd-mmore">${more.map((x) => `<p class="clvd-pl">${esc(x)}</p>`).join("")}</div></details>`;
		};
		return `<div class="clvd-mlist${all ? " all" : ""}">${list.map(line).join("")}</div>${!all && list.length > MAX ? `<button class="clv3-link clvd-mtoggle" data-mmore="${list.length - MAX}">${__("+{0} more", [list.length - MAX])}</button>` : ""}`;
	}

	// picked people on top, in the order they were picked; then new contacts not picked; then everyone else
	pickedFirst(all, ids) {
		const id = (m) => this.peopleId(m);
		const on = ids.map((x) => all.find((m) => id(m) === x)).filter(Boolean);
		const rest = all.filter((m) => !ids.includes(id(m)));
		return on.concat(rest.filter((m) => m.key), rest.filter((m) => !m.key));
	}

	// ----- edit Contact / Our team / Customer team in a dropdown under the pencil. dv.edit = {kind, picked, added, first, was, nc} -----
	// a person is known by name (User / Contact), a new contact that is not saved yet by key
	peopleId(m) {
		return m.name || m.key;
	}

	// null while the users are loading
	peopleAll() {
		const d = this.dv.d;
		const e = this.dv.edit;
		let all = e.kind === "our" ? this.fUsers : d.contacts || [];
		if (!all) return null;
		if (e.kind === "mem") all = all.filter((c) => c.name !== (d.contact || {}).name);
		// new contacts, and people on the call who are no longer in the list
		const known = all.map((m) => m.name);
		return e.added.concat(e.start.filter((m) => !known.includes(m.name)), all);
	}

	peopleChanged() {
		const e = this.dv.edit;
		return e.nc || e.was !== e.picked.map((m) => this.peopleId(m)).sort().join("|");
	}

	peopleEditor() {
		const esc = frappe.utils.escape_html;
		const kind = this.dv.edit.kind;
		const ph = __("Search name, designation or phone");
		const inp = (k, label) => `<input class="clv3-in" data-pnc="${k}" autocomplete="off" placeholder="${esc(label)}" aria-label="${esc(label)}">`;
		return `<div class="clv3-pop clv3-team-pop clvd-ppop" data-ref="d-ppop">
			<div data-ref="d-ppick">
				<div class="clv3-pop-search"><i class="ti ti-search"></i><input data-ref="d-pq" autocomplete="off" placeholder="${ph}" aria-label="${ph}"></div>
				<div class="clv3-pop-list" data-ref="d-plist"></div>
				<div class="clvd-pfoot">${kind === "our" ? "" : `<button class="clv3-link" data-pact="nc">＋ ${__("New contact")}</button>`}<span class="clvd-pcount" data-ref="d-pcount"></span>
					<button class="clv3-btn clv3-btn-sm" data-pact="cancel">${__("Cancel")}</button><button class="clv3-btn clv3-btn-sm clv3-btn-primary" data-pact="save">${__("Save")}</button></div>
			</div>
			<div data-ref="d-pnew" style="display:none">
				<div class="clvd-pnew"><b>${__("New contact")}</b>${inp("first", __("First name *"))}${inp("last", __("Last name"))}${inp("phone", __("Phone no *"))}${inp("email", __("Email id"))}${inp("role", __("Designation"))}</div>
				<div class="clvd-pfoot"><span class="clvd-pcount"></span><button class="clv3-btn clv3-btn-sm" data-pact="nc-cancel">${__("Back")}</button><button class="clv3-btn clv3-btn-sm clv3-btn-primary" data-pact="nc-add">${__("Add")}</button></div>
			</div>
		</div>`;
	}

	// only the list and the count, so the typed search stays
	paintPeople() {
		const e = this.dv && this.dv.edit;
		if (!e || !this.ref("d-ppop").length) return;
		const esc = frappe.utils.escape_html;
		const q = String(this.ref("d-pq").val() || "").toLowerCase().trim();
		const all = this.peopleAll();
		const on = e.picked.map((m) => this.peopleId(m));
		const list = this.pickedFirst(all || [], on).filter((m) => !q || [m.full_name, m.designation, m.role, m.phone, m.email, m.name].join(" ").toLowerCase().includes(q));
		const $l = this.ref("d-plist");
		const top = $l.scrollTop();
		$l.toggleClass("one", e.kind === "con"); // contact: only one can be picked
		$l.html(list.map((m) => `<button class="clv3-pop-row ${on.includes(this.peopleId(m)) ? "on" : ""}" data-ppick="${esc(this.peopleId(m))}">
			<span class="clv3-av clv3-av-round">${esc(this.fIni(m.full_name))}</span>
			<span class="clv3-min0" style="flex:1"><b>${esc(m.full_name)}${m.name ? "" : ` <em>${__("new")}</em>`}</b><span class="m">${esc([m.designation || m.role, m.phone].filter(Boolean).join(" · ") || m.email || (e.kind === "our" ? m.name : ""))}</span></span>
			<i class="ti ti-check clv3-pick-ck"></i></button>`).join("") || `<div class="clv3-pop-empty">${!all ? __("Loading…") : q ? __("No one matches") : __("No other contacts yet")}</div>`).scrollTop(top);
		// the names above the dropdown follow the ticks
		this.$root.find(`[data-ref='detail-page'] [data-mbody='${e.kind}']`).html(this.memberLines(e.picked, e.kind, true))
			.closest(".clvd-mbox").find(".clvd-mcount").text(e.picked.length);
		this.ref("d-pcount").text(e.kind === "con" ? "" : __("{0} selected", [on.length]));
		this.ref("d-ppick").toggle(!e.nc);
		this.ref("d-pnew").toggle(!!e.nc);
	}

	// keep Cancel and Save of the dropdown on the screen
	showPeople() {
		const el = this.ref("d-ppop")[0];
		if (el) el.scrollIntoView({ block: "nearest" });
	}

	// repaint the page without losing a description that is being typed
	repaintCall() {
		const draft = this.ref("d-notes-in").val();
		this.paintCall();
		if (draft !== undefined) this.ref("d-notes-in").val(draft);
		this.paintPeople();
	}

	bindPeople(on) {
		const me = this;
		const newVals = () => {
			const v = {};
			me.ref("d-pnew").find("[data-pnc]").each(function () {
				v[$(this).data("pnc")] = String($(this).val() || "").trim();
			});
			return v;
		};
		const warn = (message) => frappe.show_alert({ message, indicator: "orange" });
		const close = () => {
			me.dv.edit = null;
			me.repaintCall();
		};
		on("[data-pe]", function (ev) {
			ev.stopPropagation(); // the page is repainted: not a click outside
			const d = me.dv.d;
			const kind = $(this).attr("data-pe");
			if (me.dv.edit && me.peopleChanged()) {
				warn(__("Save or cancel your changes first"));
				return;
			}
			if (me.dv.edit && me.dv.edit.kind === kind) {
				close();
				return;
			}
			const now = { con: d.contact && d.contact.name ? [d.contact] : [], our: d.our_members || [], mem: d.customer_members || [] }[kind];
			const ids = now.map((m) => m.name);
			me.dv.edit = { kind, picked: now.slice(), start: now.slice(), added: [], was: ids.slice().sort().join("|"), nc: false };
			me.repaintCall();
			me.ref("d-pq").trigger("focus");
			me.showPeople();
			if (kind === "our") me.loadUsers().then(() => {
				me.paintPeople();
				me.showPeople();
			});
		});
		on("[data-ppick]", function (ev) {
			ev.stopPropagation();
			const e = me.dv.edit;
			const id = $(this).attr("data-ppick");
			const m = (me.peopleAll() || []).find((x) => me.peopleId(x) === id);
			if (e.kind === "con") e.picked = [m];
			else if (e.picked.some((x) => me.peopleId(x) === id)) e.picked = e.picked.filter((x) => me.peopleId(x) !== id);
			else {
				e.picked.push(m);
				me.ref("d-pq").val("").trigger("focus");
				me.ref("d-plist").scrollTop(0); // show the person who just moved to the top
			}
			me.paintPeople();
			me.showPeople();
		});
		on("[data-pact]", function (ev) {
			ev.stopPropagation();
			const e = me.dv.edit;
			const act = $(this).attr("data-pact");
			if (act === "cancel") close();
			else if (act === "nc" || act === "nc-cancel") {
				e.nc = act === "nc";
				me.ref("d-pnew").find("[data-pnc]").val("");
				me.paintPeople();
				(e.nc ? me.ref("d-pnew").find("[data-pnc='first']") : me.ref("d-pq")).trigger("focus");
			} else if (act === "nc-add") {
				const v = newVals();
				if (!v.first || !v.phone) {
					warn(__("New contact needs a first name and phone no"));
					return;
				}
				v.full_name = [v.first, v.last].filter(Boolean).join(" ");
				v.key = "new-" + (e.added.length + 1);
				e.added.unshift(v);
				e.picked = e.kind === "con" ? [v] : e.picked.concat(v);
				e.nc = false;
				me.ref("d-pq").val("");
				me.paintPeople();
				me.ref("d-plist").scrollTop(0);
			} else if (act === "save") {
				if (e.kind === "con" && !e.picked.length) {
					warn(__("Pick the contact"));
					return;
				}
				if (!me.peopleChanged()) {
					close();
					return;
				}
				const dv = me.dv;
				const out = e.picked.map((m) => (m.name ? { name: m.name } : m));
				const data = e.kind === "our" ? { our_team: e.picked.map((m) => m.name) } : e.kind === "con" ? { contact: out[0] } : { customer_team: out };
				const $b = $(this).prop("disabled", true);
				me.api("update_call", { name: dv.name, data: JSON.stringify(data) }).then(() => me.api("get_call_detail", { name: dv.name })).then((d) => {
					frappe.show_alert({ message: __("Saved"), indicator: "green" });
					if (me.dv !== dv) return;
					dv.d = d;
					dv.edit = null;
					if (e.kind === "con") dv.cons = d.contact && d.contact.name ? [d.contact.name] : [];
					me.repaintCall();
				}).catch(() => $b.prop("disabled", false));
			}
		});
		this.$root.on("input", "[data-ref='detail-page'] [data-ref='d-pq']", () => me.paintPeople());
		this.$root.on("keydown", "[data-ref='detail-page'] [data-ref='d-ppop']", (e) => {
			if (e.key === "Escape") close();
		});
		// a click outside closes it, but never throws away people who were just ticked: then Save or Cancel
		$(document).off("click.clv3people").on("click.clv3people", (e) => {
			if (!me.dv || !me.dv.edit || $(e.target).closest("[data-ref='d-ppop']").length) return;
			if (!me.peopleChanged()) close();
		});
	}

	clvDur(mins) {
		if (mins < 60) return `${mins} min`;
		if (mins < 1440) return `${Math.round(mins / 60)} h`;
		return `${Math.round(mins / 1440)} d`;
	}

	bindDetail() {
		const me = this;
		const $r = this.$root;
		const on = (sel, fn) => $r.on("click", `[data-ref='detail-page'] ${sel}`, function (e) {
			e.preventDefault();
			fn.call(this, e);
		});
		const dvd = () => me.dv && me.dv.d;

		on("[data-d='back']", () => me.goList());
		on("[data-dtab]", function () {
			me.dv.tab = $(this).data("dtab");
			me.repaintCall();
		});
		on("[data-d='done']", () => { me.dv.box = me.dv.box === "done" ? "" : "done"; me.repaintCall(); });
		on("[data-d='rs']", () => { me.dv.box = me.dv.box === "rs" ? "" : "rs"; me.repaintCall(); });
		on("[data-d='box-close']", () => { me.dv.box = ""; me.repaintCall(); });
		on("[data-d='done-save']", () => {
			const v = me.doneValues(me.ref("detail-page"));
			if (!v) return;
			me.api("mark_done", Object.assign({ name: me.dv.name }, v)).then(() => {
				frappe.show_alert({ message: __("Call marked as done · {0}", [__(v.outcome)]), indicator: "green" });
				me.dv.box = "";
				me.loadCall();
			});
		});
		on("[data-d='rs-save']", () => {
			const $b = me.ref("detail-page");
			const date = $b.find("[data-dbox='date']").val();
			const time = $b.find("[data-dbox='time']").val();
			if (!date || !time) {
				frappe.show_alert({ message: __("Pick the new date and time"), indicator: "orange" });
				return;
			}
			me.api("reschedule_call", { name: me.dv.name, date, time: time + ":00", reason: $b.find("[data-dbox='reason']").val() || "" }).then(() => {
				frappe.show_alert({ message: __("Call moved to {0}, {1}", [moment(date).format("ddd D MMM"), me.fmtTime(time)]), indicator: "green" });
				me.dv.box = "";
				me.loadCall();
			});
		});
		on("[data-d='cancel']", () => {
			frappe.confirm(__("Cancel this call?"), () => me.api("cancel_call", { name: me.dv.name }).then(() => {
				frappe.show_alert({ message: __("Call cancelled"), indicator: "orange" });
				me.loadCall();
			}));
		});
		on("[data-mmore]", function () {
			const all = $(this).prev(".clvd-mlist").toggleClass("all").hasClass("all");
			$(this).text(all ? __("Show less") : __("+{0} more", [$(this).data("mmore")]));
		});
		this.bindPeople(on);
		this.bindTime(on, this.ref("detail-page"));
		on("[data-d='notes-edit']", () => {
			me.dv.editNotes = true;
			me.repaintCall();
			me.ref("d-notes-in").val(me.dv.d.notes || "");
			const $t = me.ref("d-notes-in").trigger("focus");
			const el = $t[0];
			if (el) el.setSelectionRange(el.value.length, el.value.length);
		});
		on("[data-d='notes-cancel']", () => { me.dv.editNotes = false; me.repaintCall(); });
		on("[data-d='notes-save']", () => {
			const notes = me.ref("d-notes-in").val() || "";
			me.api("update_call", { name: me.dv.name, data: JSON.stringify({ notes }) }).then(() => {
				me.dv.editNotes = false;
				me.dv.d.notes = notes.trim();
				frappe.show_alert({ message: __("Notes saved"), indicator: "green" });
				me.repaintCall();
			});
		});
		on("[data-d='fu']", () => me.followUpDialog());
		on("[data-mk]", function () {
			const k = $(this).data("mk");
			if (k === "fu") {
				me.dv.mk = "";
				me.followUpDialog();
				return;
			}
			me.dv.mk = me.dv.mk === k ? "" : k;
			me.repaintCall();
		});
		on("[data-d='mk-close']", () => { me.dv.mk = ""; me.repaintCall(); });
		on("[data-con-t]", function () {
			const id = String($(this).data("con-t"));
			const cons = me.dv.cons;
			me.dv.cons = cons.includes(id) ? cons.filter((x) => x !== id) : cons.concat([id]);
			me.repaintCall();
		});
		on("[data-d='mk-go']", () => me.openMaker(me.dv.mk));
		on("[data-acttab]", function () {
			me.dv.actTab = $(this).attr("data-acttab");
			me.dv.actFF = "Scheduled";
			me.paintCall();
		});
		on("[data-actff]", function () {
			me.dv.actFF = $(this).attr("data-actff");
			me.paintCall();
		});
		on("[data-actadd]", function () {
			me.activityForm($(this).attr("data-actadd"));
		});
		on("[data-actedit]", function () {
			me.activityForm($(this).attr("data-type"), $(this).attr("data-actedit"));
		});
		on("[data-acttask]", function () {
			const $b = $(this).prop("disabled", true);
			me.api("toggle_call_task", { name: me.dv.name, doctype: $b.attr("data-dt"), doc_id: $b.attr("data-acttask") })
				.then(() => me.loadCall()).catch(() => $b.prop("disabled", false));
		});
		$r.on("keydown", "[data-ref='detail-page'] .clvd-nbox.edit", function (e) {
			if (e.key === "Enter" || e.key === " ") {
				e.preventDefault();
				$(this).trigger("click");
			}
		});
		on("[data-open]", function () {
			const dt = $(this).data("open-dt");
			const n = String($(this).data("open"));
			if (dt === "Call List") me.goCall(n);
			else if (dt === "Opportunity") frappe.set_route(...CLV3_OPP_ROUTE, n);
			else if (dt === "Lead") frappe.set_route(...CLV3_LEAD_ROUTE, n);
			else frappe.set_route("Form", dt, n);
		});
		on("[data-q='c360']", () => {
			const p = (dvd() || {}).party || {};
			if (!p.name) return;
			if (p.doctype === "Customer") frappe.set_route(...CLV3_CUSTOMER_ROUTE, p.name);
			else frappe.set_route("Form", p.doctype, p.name); // prospects have no page of their own
		});
		on(".clvd-qp.off", () => frappe.show_alert({ message: __("This contact has no phone or email saved"), indicator: "orange" }));
	}

	openMaker(k) {
		const d = this.dv.d;
		const p = d.party || {};
		const c = d.contact || {};
		const base = { from_call: d.name, source: "Call", source_ref: d.name, party_type: p.doctype, customer: p.doctype === "Customer" ? p.name : "",
			prospect: p.doctype === "Prospect" ? p.name : "", contact: c.name || "", notes: d.notes || "", subject: d.subject || "" };
		if (k === "lead") {
			frappe.route_options = Object.assign(base, { contacts: this.dv.cons.slice() });
			frappe.set_route(...CLV3_LEAD_ROUTE, "new");
		} else if (k === "opp") {
			frappe.route_options = Object.assign(base, { ref_dt: "Call List", ref: d.name });
			frappe.set_route(...CLV3_OPP_ROUTE, "new");
		} else if (k === "apt") {
			this.openAppointmentFromCall({ party_doctype: p.doctype, party_name: p.name, call: d.name }, { subject: d.subject });
		}
	}

	followUpDialog() {
		const d = this.dv.d;
		let day = moment().add(2, "days");
		if (day.day() === 0) day.add(1, "day");
		const dlg = new frappe.ui.Dialog({
			title: __("Follow-up call"),
			fields: [
				{ fieldname: "date", label: __("Date"), fieldtype: "Date", reqd: 1, default: day.format("YYYY-MM-DD") },
				{ fieldname: "time", label: __("Time"), fieldtype: "Time", reqd: 1, default: "11:00:00" },
				{ fieldname: "subject", label: __("Subject"), fieldtype: "Data", default: __("Follow up: {0}", [d.subject || ""]) },
			],
			primary_action_label: __("Schedule"),
			primary_action: (v) => this.api("add_follow_up", { name: d.name, date: v.date, time: v.time, subject: v.subject || "" }).then((r) => {
				dlg.hide();
				frappe.show_alert({ message: __("Follow-up call {0} scheduled for {1}", [r.name, moment(v.date).format("ddd D MMM")]), indicator: "green" });
				this.loadCall();
			}),
		});
		dlg.show();
	}

	// ================= Activity tab (same model as quote-list-v3) =================
	actTypes() {
		return {
			Note: ["#eef2ff", "#4338ca", "ti-file-text", __("Add note"), __("Save note")],
			Appointment: ["#fff0e2", "#c2410c", "ti-calendar", __("Schedule appointment"), __("Schedule")],
			Task: ["#ffe4e6", "#be123c", "ti-checkbox", __("Add task"), __("Add task")],
			Comment: ["#f1f3f9", "#4b5270", "ti-message", __("Add comment"), __("Post comment")],
			Audit: ["#ecfeff", "#0891b2", "ti-history", "", ""],
		};
	}

	activityBlock() {
		const dv = this.dv;
		const esc = frappe.utils.escape_html;
		const AT = this.actTypes();
		const { items, audit } = dv.d.activities || { items: [], audit: [] };
		const today = frappe.datetime.get_today();
		const day = (s) => String(s || "").slice(0, 10);
		const time = (s) => (String(s || "").length > 10 ? this.fmtTime(String(s).slice(11, 19)) : "");
		const date = (s) => moment(day(s)).format("D MMM YYYY");
		const dayLabel = (s) => (day(s) === today ? __("Today") : day(s) === frappe.datetime.add_days(today, -1) ? __("Yesterday") : moment(day(s)).format("ddd, D MMM YYYY"));
		const type = dv.actTab; // "" = everything still to do
		const showFF = ["Appointment", "Task"].includes(type);
		const pending = items.filter((a) => a.pending);

		const TABS = [["", __("Activity")], ["Note", __("Notes")], ["Appointment", __("Appointments")], ["Task", __("Tasks")], ["Comment", __("Comments")], ["Audit", __("Audit Log")]];
		const tabs = TABS.map(([t, label]) => {
			const [bg, c] = t ? AT[t] : ["#f5f3ff", "#7c3aed"];
			const n = t === "Audit" ? audit.length : t ? items.filter((a) => a.type === t).length : pending.length;
			const on = type === t;
			return `<button class="clva-tab ${on ? "on" : ""}" data-acttab="${t}" style="${on ? `border-color:${c};background:${bg};color:${c}` : ""}"><i style="background:${c}"></i>${label}<em>${n}</em></button>`;
		}).join("");

		let feed;
		if (type === "Audit") {
			const days = [];
			audit.forEach((a) => {
				const label = dayLabel(a.at);
				const g = days.find((x) => x[0] === label);
				if (g) g[1].push(a);
				else days.push([label, [a]]);
			});
			feed = days.map(([label, arr]) => `<div class="clva-grp"><b style="color:#4b5270">${esc(label)}</b><hr><span>${arr.length} ${arr.length === 1 ? __("change") : __("changes")}</span></div>
				${arr.map((a, i) => this.auditItem(a, i === arr.length - 1, time(a.at))).join("")}`).join("");
		} else {
			const list = items.filter((a) => (!type ? a.pending : a.type === type && (!showFF || dv.actFF === "All" || a.pending === (dv.actFF === "Scheduled"))));
			const up = list.filter((a) => a.pending).sort((x, y) => (x.when < y.when ? -1 : 1));
			const done = list.filter((a) => !a.pending).sort((x, y) => (x.when < y.when ? 1 : -1));
			const groups = up.length ? [[__("Upcoming"), up, "#92400e"]] : [];
			done.forEach((a) => {
				const label = dayLabel(a.when);
				const g = groups.find((x) => x[0] === label);
				if (g) g[1].push(a);
				else groups.push([label, [a], "#4b5270"]);
			});
			feed = groups.map(([label, arr, c]) => `<div class="clva-grp"><b style="color:${c}">${esc(label)}</b><hr><span>${arr.length} ${arr.length === 1 ? __("item") : __("items")}</span></div>
				${arr.map((a, i) => this.activityItem(a, i === arr.length - 1, { today, day, time, date })).join("")}`).join("");
		}
		if (!feed) feed = `<div class="clva-empty">${type ? __("Nothing here for this filter.") : __("No pending activities. You are all caught up.")}</div>`;

		const canAdd = type && type !== "Audit" && (dv.d.can_write || type === "Comment");
		const FF = [["Scheduled", __("Scheduled")], ["Completed", __("Completed")], ["All", __("All")]];
		return `<section class="clv3-sec clva">
			<div class="clva-head"><b>${__("Activity")}</b><span>${__("{0} upcoming · {1} done", [pending.length, items.length - pending.length])}</span></div>
			<div class="clva-tabs">${tabs}</div>
			${showFF || canAdd ? `<div class="clva-sub">
				${showFF ? `<span class="clva-show">${__("Show")}</span><span class="clva-ff">${FF.map(([k, l]) => `<button data-actff="${k}" class="${dv.actFF === k ? "on" : ""}">${l}</button>`).join("")}</span>` : ""}
				${canAdd ? `<button class="clva-add" data-actadd="${type}" style="background:${AT[type][1]}"><i class="ti ti-plus"></i> ${AT[type][3]}</button>` : ""}
			</div>` : ""}
			<div class="clva-feed">${feed}</div>
		</section>`;
	}

	// one audit entry: who did what, then old → new values
	auditItem(a, last, at) {
		const esc = frappe.utils.escape_html;
		const [bg, fg] = this.custColor(a.by_name);
		const [icon, color] = { Created: ["ti-plus", "#059669"], Shared: ["ti-share", "#7c3aed"], Assigned: ["ti-user-plus", "#7c3aed"], Attachment: ["ti-paperclip", "#c2410c"] }[a.kind] || ["ti-pencil", "#0891b2"];
		const diffs = a.lines.filter((l) => !l.text);
		const labels = [...new Set(diffs.map((l) => l.label))];
		let what = esc(a.subject);
		if (labels.length) {
			const verb = diffs.every((l) => !l.old) ? __("added") : diffs.every((l) => !l.new) ? __("removed") : __("changed");
			what = `${verb} <b>${labels.length > 3 ? __("{0} fields", [labels.length]) : labels.map(esc).join(", ")}</b>`;
		}
		const rows = a.lines.map((l) => l.text ? `<div class="clva-chg">${esc(l.text)}</div>` : `<div class="clva-chg">
			${labels.length > 1 ? `<label>${esc(l.label)}</label>` : ""}
			<span>${l.old ? `<del>${esc(l.old)}</del>` : ""}${l.old && l.new ? `<i class="ti ti-arrow-right"></i>` : ""}${l.new ? `<ins>${esc(l.new)}</ins>` : ""}</span></div>`).join("");
		return `<div class="clva-it">
			<span class="clva-rail"><span class="clva-who" style="background:${bg};color:${fg}">${esc(this.fIni(a.by_name))}<i class="ti ${icon}" style="background:${color}"></i></span>${last ? "" : `<span class="clva-ln"></span>`}</span>
			<div class="clva-aud"><div class="clva-aud-h"><span><b>${esc(a.by_name)}</b> ${what}</span><time>${esc(at)}</time></div>${rows ? `<div class="clva-chgs">${rows}</div>` : ""}</div>
		</div>`;
	}

	activityItem(a, last, { today, day, time, date }) {
		const esc = frappe.utils.escape_html;
		const [bg, fg, icon] = this.actTypes()[a.type];
		const late = a.pending && day(a.when) < today;
		const state = late ? ["#ffe4e6", "#be123c", __("Overdue")] : a.pending ? ["#fff1d6", "#92400e", __("Scheduled")] : ["#e3f7ee", "#065f46", __("Completed")];
		const card = late ? "border-color:#fecdd3;background:#fff7f8" : a.pending ? `border-color:${fg}33;background:${bg}66` : "";
		const when = [a.type === "Task" && a.pending ? __("Due {0}", [date(a.when)]) : date(a.when), time(a.when)].filter(Boolean).join(" · ");
		const [abg, afg] = this.custColor(a.by_name);
		const canEdit = this.dv.d.can_write && a.type !== "Comment" && a.doctype !== "ToDo";
		let body = esc(a.body || "");
		(a.mentions || []).forEach((m) => { body = body.split("@" + esc(m)).join(`<span class="clva-mention">@${esc(m)}</span>`); });
		return `<div class="clva-it">
			<span class="clva-rail"><span class="clva-ic" style="background:${bg};color:${fg}"><i class="ti ${icon}"></i></span>${last ? "" : `<span class="clva-ln"></span>`}</span>
			<div class="clva-crd" style="${card}">
				${a.type === "Task" ? `<button class="clva-tk ${a.pending ? "" : "done"}" data-acttask="${esc(a.id)}" data-dt="${esc(a.doctype)}" ${this.dv.d.can_write ? "" : "disabled"} title="${a.pending ? __("Mark done") : __("Open again")}">${a.pending ? "" : "✓"}</button>` : ""}
				<div class="clva-main">
					<div class="clva-t"><b class="${a.type === "Task" && !a.pending ? "strike" : ""}">${esc(a.title)}</b>
						<span class="clva-tg" style="background:${bg};color:${fg}">${esc(__(a.type))}</span>
						<span class="clva-tg" style="background:${state[0]};color:${state[1]};border-radius:999px">${state[2]}</span>
						${canEdit ? `<button class="clva-pen" data-actedit="${esc(a.id)}" data-type="${a.type}" title="${__("Edit")}"><i class="ti ti-pencil"></i></button>` : ""}</div>
					${body ? `<div class="clva-body">${body}</div>` : ""}
					${(a.chips || []).length ? `<div class="clva-chips">${a.chips.map((c) => `<span>${esc(c)}</span>`).join("")}</div>` : ""}
				</div>
				<div class="clva-side"><span>${esc(when)}</span><span class="clva-av" style="background:${abg};color:${afg}" title="${esc(a.by_name)}">${esc(this.fIni(a.by_name))}</span></div>
			</div>
		</div>`;
	}

	// Add or edit a note, appointment, task or comment
	async activityForm(type, id) {
		const d = this.dv.d;
		const p = d.party || {};
		const c = d.contact || {};
		const esc = frappe.utils.escape_html;
		const [bg, fg, icon, title, saveLabel] = this.actTypes()[type];
		const a = (id && d.activities.items.find((x) => x.type === type && x.id === id)) || null;
		const tomorrow = frappe.datetime.add_days(frappe.datetime.get_today(), 1);
		const fld = (label, html, req) => `<div class="clva-fld"><label>${label}${req ? ` <em>*</em>` : ""}</label>${html}</div>`;
		const input = (k, v, attrs) => `<input data-k="${k}" value="${esc(v || "")}" ${attrs || ""}>`;
		const area = (k, v, ph) => `<textarea data-k="${k}" placeholder="${esc(ph)}">${esc(v || "")}</textarea>`;
		const when = a ? (type === "Task" ? a.due : a.when) : "";
		const dateTime = (time) => `<div class="clva-g2">
			${fld(type === "Task" ? __("Expected end date") : __("Date"), input("date", a ? when.slice(0, 10) : tomorrow, `type="date"`), type !== "Task")}
			${fld(__("Time"), input("time", when ? when.slice(11, 16) : time, `type="time"`), type !== "Task")}</div>`;
		const body = {
			Note: () => fld(__("Note"), area("text", a && a.body, __("Write a note about this call…")), true),
			Comment: () => fld(__("Comment"), `${area("text", "", __("Write a comment… type @ to mention someone"))}<div class="clva-men" style="display:none"></div>`, true),
			Task: () => fld(__("Subject"), input("text", a && a.title, `placeholder="${__("e.g. Send the revised quotation")}"`), true)
				+ fld(__("Priority"), `<select data-k="priority">${["Low", "Medium", "High", "Urgent"].map((x) => `<option value="${x}" ${x === (a ? a.priority : "Medium") ? "selected" : ""}>${__(x)}</option>`).join("")}</select>`)
				+ dateTime("18:00") + fld(__("Assign to"), `<div class="clva-users"></div>`, true)
				+ fld(__("Description"), area("body", a && a.body, __("Instructions for the assignee…"))),
			Appointment: () => fld(__("Subject"), input("text", a && a.title, `placeholder="${__("e.g. Solution demo, proposal review")}"`), true)
				+ dateTime("11:00")
				+ `<div class="clva-g2">${fld(__("Customer phone"), input("phone", a ? a.phone : c.phone))}${fld(__("Customer email"), input("email", a ? a.email : c.email, `type="email"`), true)}</div>`
				+ fld(__("Participants"), `<div class="clva-users"></div>`)
				+ fld(__("Details / agenda"), area("body", a && a.body, __("Agenda, location, meeting link…"))),
		}[type]();

		this.closeActivityForm();
		const $o = $(`<div class="clva-ov"><div class="clva-dlg" role="dialog" aria-label="${title}">
			<div class="clva-dh" style="background:${bg};color:${fg}"><span><i class="ti ${icon}"></i></span><div><b>${a ? __("Edit {0}", [__(type).toLowerCase()]) : title}</b><small>${esc(d.name)} · ${esc(p.title || "")}</small></div><button data-x aria-label="${__("Close")}">×</button></div>
			<div class="clva-db">${body}</div>
			<div class="clva-df"><button class="clv3-btn" data-x>${__("Cancel")}</button><button class="clv3-btn clv3-btn-primary" data-save style="background:${fg};border-color:${fg}">${a ? __("Save changes") : saveLabel}</button></div>
		</div></div>`).appendTo("body");
		$o.on("click", "[data-x]", () => this.closeActivityForm());
		// braces matter: returning false from a jQuery handler blocks the key
		$(document).on("keydown.clva", (e) => {
			if (e.key === "Escape") this.closeActivityForm();
		});

		let users = null; // null = not changed / not used
		const mentions = new Map(); // full name → user
		if (type !== "Note") {
			this.actUsers = this.actUsers || (await this.api("get_activity_users"));
			if (type === "Comment") this.mentionPicker($o, mentions);
			else {
				users = a ? await this.api("get_activity_people", { name: d.name, kind: type, doc_id: id }) : [frappe.session.user];
				this.activityUserPicker($o.find(".clva-users"), users);
			}
		}
		$o.find("[data-k='text']").trigger("focus");

		$o.on("click", "[data-save]", () => {
			const v = {};
			$o.find("[data-k]").each(function () {
				v[$(this).data("k")] = String($(this).val() || "").trim();
			});
			const miss = !v.text ? $o.find(".clva-fld label").first().text().replace("*", "").trim()
				: type === "Appointment" && (!v.date || !v.time) ? __("Date and time") : type === "Appointment" && !v.email ? __("Customer email")
				: type === "Task" && !users.length ? __("Assign to") : "";
			if (miss) {
				frappe.show_alert({ message: __("Fill {0} first", [miss]), indicator: "orange" });
				return;
			}
			if (users) v.users = users;
			if (type === "Comment") v.mentions = Array.from(mentions).filter(([n]) => v.text.includes("@" + n)).map(([, u]) => u);
			const $b = $o.find("[data-save]").prop("disabled", true);
			this.api("save_call_activity", { name: d.name, kind: type, data: JSON.stringify(v), doc_id: id || "" }).then(() => {
				this.closeActivityForm();
				frappe.show_alert({ message: __("{0} saved", [__(type)]), indicator: "green" });
				if (this.dv && this.dv.name === d.name) this.loadCall();
			}).catch(() => $b.prop("disabled", false));
		});
	}

	closeActivityForm() {
		$(".clva-ov").remove();
		$(document).off("keydown.clva");
	}

	activityUserList(q, skip) {
		const s = q.toLowerCase();
		return (this.actUsers || []).filter((u) => !skip.includes(u.name) && `${u.full_name} ${u.name}`.toLowerCase().includes(s)).slice(0, 8);
	}

	activityUserRows(list) {
		const esc = frappe.utils.escape_html;
		return list.map((u) => `<button type="button" data-u="${esc(u.name)}"><b>${esc(u.full_name || u.name)}</b><span>${esc(u.name)}</span></button>`).join("");
	}

	// chips + search; changes the picked array in place
	activityUserPicker($h, picked) {
		const esc = frappe.utils.escape_html;
		$h.html(`<div class="clva-uchips"></div><input placeholder="${__("Search and add people")}" autocomplete="off"><div class="clva-ulist" style="display:none"></div>`);
		const $in = $h.find("input");
		const $l = $h.find(".clva-ulist");
		const chips = () => $h.find(".clva-uchips").html(picked.map((u) => {
			const x = this.actUsers.find((y) => y.name === u) || { full_name: u };
			return `<span>${esc(x.full_name || u)}<button type="button" data-rm="${esc(u)}" aria-label="${__("Remove")}">×</button></span>`;
		}).join(""));
		const list = () => $l.html(this.activityUserRows(this.activityUserList($in.val(), picked)) || `<p>${__("No users found")}</p>`).show();
		chips();
		$in.on("focus input", list).on("blur", () => $l.hide());
		$l.on("mousedown", "[data-u]", (e) => {
			e.preventDefault(); // keep the search box focused
			picked.push(String($(e.currentTarget).attr("data-u")));
			$in.val("");
			chips();
			list();
		});
		$h.on("click", "[data-rm]", (e) => {
			picked.splice(picked.indexOf($(e.currentTarget).attr("data-rm")), 1);
			chips();
		});
	}

	// type @ in the comment box to pick a user
	mentionPicker($o, mentions) {
		const $t = $o.find("[data-k='text']");
		const $m = $o.find(".clva-men");
		$t.on("input click", () => {
			const m = $t.val().slice(0, $t[0].selectionStart).match(/@([^\s@]*)$/);
			const rows = m ? this.activityUserRows(this.activityUserList(m[1], [])) : "";
			$m.html(rows).toggle(!!rows);
		}).on("blur", () => $m.hide());
		$m.on("mousedown", "[data-u]", (e) => {
			e.preventDefault();
			const u = this.actUsers.find((x) => x.name === $(e.currentTarget).attr("data-u"));
			const name = u.full_name || u.name;
			const at = $t[0].selectionStart;
			const before = $t.val().slice(0, at).replace(/@([^\s@]*)$/, () => `@${name} `);
			$t.val(before + $t.val().slice(at));
			$t[0].setSelectionRange(before.length, before.length);
			mentions.set(name, u.name);
			$m.hide();
		});
	}
}
