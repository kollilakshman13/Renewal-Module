frappe.pages['appointment-list'].on_page_load = function (wrapper) {
	new appointmentlistpage(wrapper);
};

frappe.pages['appointment-list'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "appointment-list");
	ensureappointmentlistAssets();
	bindappointmentlistModalCloseHandlers();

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
			if (!frappe.appointment_list_page || frappe.appointment_list_page.wrapper !== pageWrapper) {
				frappe.appointment_list_page = new appointmentlistpage(pageWrapper);
			}
			frappe.appointment_list_page.render();
		});
	});
};

function ensureappointmentlistAssets() {
	if (!document.querySelector('link[data-appointment-list-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
		link.setAttribute("data-appointment-list-fonts", "1");
		document.head.appendChild(link);
	}

	if (!document.querySelector('link[data-appointment-list-tabler-icons="1"]')) {
		const tabler = document.createElement("link");
		tabler.rel = "stylesheet";
		tabler.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css";
		tabler.setAttribute("data-appointment-list-tabler-icons", "1");
		document.head.appendChild(tabler);
	}
}

let appointmentlistModalCloseHandlersBound = false;

/**
 * Attaches global click and keyboard (Escape) handlers to close any open
 * Bootstrap modals or Frappe msgprint dialogs that appear on this page.
 * Guards against double-binding with the `appointmentlistModalCloseHandlersBound` flag.
 */
function bindappointmentlistModalCloseHandlers() {
	if (appointmentlistModalCloseHandlersBound) return;
	appointmentlistModalCloseHandlersBound = true;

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
		.off("click.appointmentlistModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']")
		.on("click.appointmentlistModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']", function (e) {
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

// server methods (appointment_list.py)
const APL_METHOD = "renewal_module.custom_module.page.appointment_list.appointment_list.";

// filled from the server: customers (get_masters / get_customer_info) and participants (users)
let APL_CUSTOMERS = {};
let APL_REPS = [];
// everyone who can join (get_people: user, name, team, designation), OEM / vendors already looked up, meeting platforms
let APL_PEOPLE = [];
let APL_SUPPLIERS = {};
const APL_PLATFORMS = ["Microsoft Teams", "Google Meet", "Zoom", "Other"];
// sales persons are users on your site: user id -> full name (filled from the server)
let APL_REP_NAMES = {};
function aplRep(u) { return APL_REP_NAMES[u] || u || ""; }
// contacts can be plain strings (sample) or {value, label} (server)
function aplContacts(C) {
	return ((C && C.contacts) || []).map((c) => (typeof c === "string" ? { value: c, label: c } : c));
}
// working hours, holidays, slot length and appointment types — replaced by get_settings()
//   hours: { "<weekday 0=Sun … 6=Sat>": [["09:00","13:00"], …] }
let APL_SET = { hours: {}, step: 30, durations: [30, 60, 90, 120], holidays: [], types: ["Sales Visit", "Product Demo", "Support Visit"] };
const APL_TYPE_CLS = { "Sales Visit": "sales", "Product Demo": "demo", "Support Visit": "support" };
const APL_ST_CLS = { "Scheduled": "sched", "In Meeting": "meet", "Completed": "done", "Cancelled": "cancel" };
const APL_OUT_CLS = { "Opp pending": "amber", "Lead created": "amber", "Opportunity created": "green", "No requirement": "grey" };
// list & calendar colours (approved screen 1)
const APL_TY = { "Sales Visit": ["#e8edff", "#2f4de0"], "Product Demo": ["#f3e8ff", "#6d28d9"], "Follow-up Meeting": ["#fff1d6", "#92400e"], "Support Visit": ["#e6f6f4", "#0f766e"], "Other": ["#f1f3f9", "#4b5270"] };
const APL_STC = { "Scheduled": "#2f4de0", "In meeting": "#0ea5e9", "Completed": "#10b981", "Cancelled": "#9aa1bd" };
const APL_PAL = [["#e8edff", "#2f4de0"], ["#d9f7ea", "#047857"], ["#fff0e2", "#c2410c"], ["#fce7f3", "#be185d"], ["#f3e8ff", "#6d28d9"], ["#e0f2fe", "#0369a1"]];
// "From Call" opens the call on this page
const APL_CALL_ROUTE = "call-list-v3";
// address filled in when "Our office" is picked on the new form — change to your office address
const APL_OFFICE_ADDRESS = "64 Network Security office, Hyderabad";
// page that shows a Business Requirement (opened from the appointment page)
const APL_BR_ROUTE = "business-requirements";
// opportunity page: "Create Opportunity" opens APL_OPP_ROUTE/new with frappe.route_options filled from the visit
const APL_OPP_ROUTE = "opp-list";
// leads page that shows one lead by id (same as the Calls page uses); empty = the standard Lead form
const APL_LEAD_ROUTE = "lead-list";

class appointmentlistpage {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: "Appointment List",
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
			$content.empty().append(frappe.render_template("appointment_list", {}));
			this.$content = $content;
			this.ensureViews();
			this.setActiveSidebar();
			this.bindEvents();
			if (!this._requested) { this._requested = true; this.loadAppointments(); } else this.renderAll();
			this.route();
			this.bindRouter();
		};
		waitForContent();
	}

	setActiveSidebar() {
		const route = frappe.get_route();
		const baseRoute = route[0]; // "appointment-list"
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
	// Views & routing
	// =====================================================================

	// Make sure the 3 view containers exist even if an old cached template is served
	ensureViews() {
		const $c = this.$content;
		let $main = $c.find("#apl-main");
		if (!$main.length) {
			$main = $c.find(".apl-page").first();
			if ($main.length) $main.attr("id", "apl-main");
			else $c.prepend(`<div class="apl-page" id="apl-main"><div class="apl-card apl-empty">Page template did not load. Run bench clear-cache and reload.</div></div>`);
		}
		if (!$c.find("#apl-new-view").length) $c.append(`<div class="apl-page" id="apl-new-view" style="display:none"></div>`);
		if (!$c.find("#apl-detail-view").length) $c.append(`<div class="apl-page" id="apl-detail-view" style="display:none"></div>`);
	}

	showEl($el, on) {
		$el.prop("hidden", !on).css("display", on ? "" : "none");
	}

	bindRouter() {
		if (this._routeBound) return;
		this._routeBound = true;
		if (frappe.router && typeof frappe.router.on === "function") {
			frappe.router.on("change", () => {
				if (frappe.get_route()[0] === "appointment-list" && this.$content) this.route();
			});
		}
	}

	// sub: "" = list, "new" = new form, anything else = appointment id
	route(sub) {
		const $c = this.$content;
		if (!$c) return;
		if (sub === undefined) sub = frappe.get_route()[1] || "";
		this.showEl($c.find("#apl-main"), !sub);
		this.showEl($c.find("#apl-new-view"), sub === "new");
		this.showEl($c.find("#apl-detail-view"), !!sub && sub !== "new");
		try {
			if (sub === "new") this.renderNew();
			else if (sub) this.renderDetail(decodeURIComponent(sub));
			else this.renderAll();
		} catch (err) {
			console.error("[appointment-list]", err);
			const $t = sub === "new" ? $c.find("#apl-new-view") : sub ? $c.find("#apl-detail-view") : $c.find("#apl-main");
			$t.html(`<div class="apl-card apl-empty">Something went wrong: ${frappe.utils.escape_html(err.message || String(err))}<br><br>
				<button class="apl-ghost" data-go="list"><i class="ti ti-arrow-left"></i> Back to appointments</button></div>`);
		}
		window.scrollTo(0, 0);
	}

	goTo(sub) {
		this.route(sub);
		if (sub) frappe.set_route("appointment-list", sub);
		else frappe.set_route("appointment-list");
	}

	// =====================================================================
	// Events
	// =====================================================================
	bindEvents() {
		const $c = this.$content;
		this.state = { tab: "today", q: "", type: "", rep: "", view: "list", calMode: "week", calDate: frappe.datetime.get_today(), ps: 20, pages: 1, adv: {}, calsOn: {}, pop: "", savedName: "" };
		$c.off(".apl");

		// ---- list: tabs + filters
		$c.on("click.apl", ".apl-tab", (e) => {
			this.state.tab = $(e.currentTarget).data("tab");
			$c.find(".apl-tab").removeClass("active");
			$(e.currentTarget).addClass("active");
			this.renderRows();
		});
		$c.on("input.apl", "#apl-search", (e) => { this.state.q = (e.target.value || "").toLowerCase(); this.renderRows(); });
		$c.on("change.apl", "#apl-type", (e) => { this.state.type = e.target.value; this.renderRows(); });
		$c.on("change.apl", "#apl-rep", (e) => { this.state.rep = e.target.value; this.renderRows(); });

		// ---- list / calendar toggle
		$c.on("click.apl", ".apl-seg-btn[data-view]", (e) => {
			const v = $(e.currentTarget).data("view");
			this.state.view = v;
			$c.find(".apl-seg-btn[data-view]").removeClass("active");
			$(e.currentTarget).addClass("active");
			this.showEl($c.find("#apl-list"), v === "list");
			this.showEl($c.find("#apl-calendar"), v === "calendar");
			if (v === "calendar") this.renderCalendar();
		});

		// ---- calendar navigation
		$c.on("click.apl", "[data-cal]", (e) => {
			const a = $(e.currentTarget).data("cal");
			if (a === "today") {
				this.state.calDate = frappe.datetime.get_today();
			} else {
				const d = new Date(this.state.calDate + "T00:00:00"), step = a === "next" ? 1 : -1;
				if (this.state.calMode === "month") d.setMonth(d.getMonth() + step, 1);
				else d.setDate(d.getDate() + step * (this.state.calMode === "week" || this.state.calMode === "agenda" ? 7 : 1));
				this.state.calDate = this.ymd(d);
			}
			this.renderCalendar();
		});
		$c.on("click.apl", "[data-calmode]", (e) => this.setCalMode($(e.currentTarget).data("calmode")));
		$c.on("click.apl", "[data-day]", (e) => {
			this.state.calDate = String($(e.currentTarget).data("day"));
			this.setCalMode("day");
		});

		// ---- navigation between views
		$c.on("click.apl", "#apl-new", () => { this.nw = null; this.ctOpen = false; this.pp = null; this.sp = null; this.goTo("new"); });
		$c.on("click.apl", ".apl-row, .apl-chip, .apl-tg-ev", (e) => {
			const name = $(e.currentTarget).data("name");
			if (name) this.goTo(String(name));
		});
		$c.on("click.apl", "[data-go='list']", () => { this.nw = null; this.goTo(""); });

		// ---- new appointment form
		$c.on("click.apl", "[data-nwtype]", (e) => { this.nw.type = $(e.currentTarget).data("nwtype"); this.renderNew(); });
		$c.on("change.apl", "select[data-nwf]", (e) => {
			const f = $(e.currentTarget).data("nwf"), val = e.target.value;
			this.nw[f] = val;
			if (f === "customer") {
				const C = APL_CUSTOMERS[val];
				const cs = aplContacts(C);
				this.nw.contact = cs.length === 1 ? cs[0].value : "";
				this.nw.location = C ? C.addr : "";
			}
			this.renderNew();
		});
		$c.on("input.apl", "input[data-nwf], textarea[data-nwf]", (e) => {
			this.nw[$(e.currentTarget).attr("data-nwf")] = e.target.value;
			// keep the Next button and its hint in step while typing
			const warn = this.nwWarn(this.nw.step);
			$c.find(".apl-nw-warn").text(warn);
			$c.find('[data-nw="next"]').toggleClass("is-blocked", !!warn);
		});
		$c.on("change.apl", "[data-nwslot]", (e) => {
			const $el = $(e.currentTarget), key = $el.attr("data-k"), val = e.target.value;
			const s = this.slotObj($el.attr("data-nwslot"));
			if (!s || !val) return;
			s[key] = key === "dur" ? Math.max(5, Number(val) || 0) : val;
			this.slotRedraw();
		});
		$c.on("click.apl", "[data-nw]", (e) => this.nwAction($(e.currentTarget).data("nw")));

		// ---- new form wizard: type, pickers, vendor, calendar, timeline
		$c.on("click.apl", "[data-nwmode]", (e) => { this.nw.mode = $(e.currentTarget).attr("data-nwmode"); this.renderNew(); });
		const spKeep = () => { const $q = $c.find("#apl-sp-q"); $q.trigger("focus"); if ($q[0]) $q[0].setSelectionRange($q.val().length, $q.val().length); };
		$c.on("click.apl", "[data-sp-open]", (e) => {
			const key = $(e.currentTarget).attr("data-sp-open");
			this.sp = this.sp && this.sp.key === key ? null : { key, q: "" };
			this.renderNew();
			if (this.sp) spKeep();
		});
		$c.on("input.apl", "#apl-sp-q", (e) => { this.sp = { key: $(e.currentTarget).attr("data-sp"), q: e.target.value }; this.renderNew(); spKeep(); });
		$c.on("click.apl", "[data-sp-toggle]", (e) => {
			const key = $(e.currentTarget).attr("data-sp"), id = $(e.currentTarget).attr("data-sp-toggle"), f = this.spList(key);
			const cur = this.nw[f] || [];
			this.nw[f] = cur.indexOf(id) >= 0 ? cur.filter((x) => x !== id) : cur.concat([id]);
			this.renderNew();
			spKeep();
		});
		$c.on("click.apl", "[data-sp-rm]", (e) => {
			e.stopPropagation();
			const f = this.spList($(e.currentTarget).attr("data-sp")), id = $(e.currentTarget).attr("data-sp-rm");
			this.nw[f] = (this.nw[f] || []).filter((x) => x !== id);
			this.renderNew();
		});
		$c.on("click.apl", "[data-sp-team]", (e) => {
			const team = $(e.currentTarget).attr("data-sp-team"), f = this.spList($(e.currentTarget).attr("data-sp"));
			const members = APL_PEOPLE.filter((p) => p.team === team).map((p) => p.user);
			const cur = this.nw[f] || [], all = members.every((u) => cur.indexOf(u) >= 0);
			this.nw[f] = all ? cur.filter((u) => members.indexOf(u) < 0) : cur.concat(members.filter((u) => cur.indexOf(u) < 0));
			this.renderNew();
			spKeep();
		});
		$c.on("focus.apl", "#apl-vs-in", (e) => this.vsSearch(this.nw.vendor ? "" : e.target.value));
		$c.on("input.apl", "#apl-vs-in", (e) => { clearTimeout(this.vsTimer); const v = e.target.value; this.vsTimer = setTimeout(() => this.vsSearch(v), 250); });
		$c.on("mousedown.apl", "[data-vs-pick]", (e) => { e.preventDefault(); this.pickVendor($(e.currentTarget).attr("data-vs-pick")); });
		$c.on("click.apl", "[data-vs-clear]", () => this.pickVendor(""));
		$c.on("click.apl", "[data-cal-day]", (e) => {
			const d = $(e.currentTarget).attr("data-cal-day"), s = this.nwSlot();
			s.date = d;
			this.nw.calMonth = d.slice(0, 7);
			this.nw.calView = "month";
			if (this.dayTimes(d).length && this.dayTimes(d).indexOf(s.from) < 0) s.from = this.dayTimes(d)[0];
			this.renderNew();
		});
		$c.on("click.apl", "[data-cal-month]", (e) => { this.nw.calMonth = $(e.currentTarget).attr("data-cal-month"); this.nw.calView = "month"; this.renderNew(); });
		$c.on("click.apl", "[data-cal-view]", (e) => { this.nw.calView = $(e.currentTarget).attr("data-cal-view"); this.renderNew(); });
		$c.on("click.apl", "[data-cal-nav]", (e) => {
			const a = $(e.currentTarget).attr("data-cal-nav"), n = this.nw;
			const [y, m] = (n.calMonth || this.nwSlot().date.slice(0, 7)).split("-").map(Number);
			const mk = (yy, mm) => `${yy + Math.floor((mm - 1) / 12)}-${String(((mm - 1) % 12 + 12) % 12 + 1).padStart(2, "0")}`;
			if (a === "today") { n.calMonth = frappe.datetime.get_today().slice(0, 7); n.calView = "month"; }
			else if (a === "prev") n.calMonth = mk(y, m - 1);
			else if (a === "next") n.calMonth = mk(y, m + 1);
			else if (a === "prevy") n.calMonth = mk(y - 1, m);
			else if (a === "nexty") n.calMonth = mk(y + 1, m);
			this.renderNew();
		});
		$c.on("click.apl", "[data-tl-range]", (e) => { this.nw.tlRange = $(e.currentTarget).attr("data-tl-range"); this.renderNew(); });
		$c.on("click.apl", "[data-tl-view]", (e) => { this.nw.tlView = $(e.currentTarget).attr("data-tl-view"); this.renderNew(); });
		$c.on("click.apl", "[data-tl-lane]", (e) => {
			const el = e.currentTarget, box = el.getBoundingClientRect(), x = Math.max(0, Math.min(1, (e.clientX - box.left) / box.width));
			const m = Math.floor((Number(el.getAttribute("data-h0")) * 60 + x * Number(el.getAttribute("data-span"))) / 15) * 15;
			const s = this.nwSlot();
			s.date = el.getAttribute("data-tl-lane");
			s.from = this.addMin("00:00", Math.min(m, 24 * 60 - 15));
			this.nw.calMonth = s.date.slice(0, 7);
			this.renderNew();
		});
		$c.on("change.apl", "[data-nwend]", (e) => {
			const s = this.nwSlot(), toM = (t) => { const p = String(t).split(":").map(Number); return p[0] * 60 + (p[1] || 0); };
			const d = toM(e.target.value) - toM(s.from);
			if (d > 0) s.dur = d; else frappe.show_alert({ message: "End must be after start", indicator: "orange" }, 3);
			this.renderNew();
		});

		// ---- new form: day / time / duration buttons
		$c.on("click.apl", "[data-nwday], [data-nwtime], [data-nwdur]", (e) => {
			const el = e.currentTarget, kind = el.hasAttribute("data-nwday") ? "date" : el.hasAttribute("data-nwtime") ? "from" : "dur";
			const [k, val] = el.getAttribute(kind === "date" ? "data-nwday" : kind === "from" ? "data-nwtime" : "data-nwdur").split("|");
			const s = this.slotObj(k);
			if (!s) return;
			s[kind] = kind === "dur" ? Number(val) : val;
			this.slotRedraw();
		});

		// ---- contact picker
		$c.on("click.apl", "[data-ct-toggle]", () => { this.ctOpen = !this.ctOpen; this.renderNew(); });
		$c.on("click.apl", "[data-ct-pick]", (e) => { this.nw.contact = $(e.currentTarget).attr("data-ct-pick"); this.ctOpen = false; this.renderNew(); });

		// ---- participants picker (new form "nw" and detail page "dt")
		const ppRender = (id) => (id === "nw" ? this.renderNew() : this.rerender());
		$c.on("click.apl", "[data-pp-open]", (e) => {
			const id = $(e.currentTarget).attr("data-pp-open");
			this.pp = this.pp && this.pp.id === id ? null : { id, q: "" };
			ppRender(id);
			if (this.pp) setTimeout(() => $c.find("#apl-pp-q").trigger("focus"), 30);
		});
		$c.on("input.apl", "#apl-pp-q", (e) => {
			const id = $(e.currentTarget).attr("data-pp"), v = e.target.value;
			this.pp = { id, q: v };
			ppRender(id);
			const $q = $c.find("#apl-pp-q");
			$q.trigger("focus");
			if ($q[0]) $q[0].setSelectionRange(v.length, v.length);
		});
		$c.on("click.apl", "[data-pp-toggle]", (e) => this.ppToggle($(e.currentTarget).attr("data-pp"), $(e.currentTarget).attr("data-pp-toggle")));
		$c.on("click.apl", "[data-pp-rm]", (e) => this.ppToggle($(e.currentTarget).attr("data-pp"), $(e.currentTarget).attr("data-pp-rm")));

		// ---- "Add product": requirement dropdown
		$c.on("click.apl", "[data-rp-open]", (e) => {
			if ($(e.target).closest("[data-rp-rm]").length) return;
			const key = $(e.currentTarget).attr("data-rp-open");
			this.plOpen = this.plOpen === key ? null : key;
			this.rpRedraw(key);
		});
		$c.on("click.apl", "[data-rp-toggle]", (e) => {
			const key = $(e.currentTarget).attr("data-rp"), id = $(e.currentTarget).attr("data-rp-toggle");
			this.pl = this.pl || {};
			const cur = this.pl[key] || [];
			this.pl[key] = cur.indexOf(id) >= 0 ? cur.filter((x) => x !== id) : cur.concat([id]);
			this.rpRedraw(key);
		});
		$c.on("click.apl", "[data-rp-rm]", (e) => {
			e.stopPropagation();
			const key = $(e.currentTarget).attr("data-rp"), id = $(e.currentTarget).attr("data-rp-rm");
			this.pl[key] = (this.pl[key] || []).filter((x) => x !== id);
			this.rpRedraw(key);
		});

		// ---- "Add product": item search box
		$c.on("focus.apl", "#apl-it-in", (e) => this.itSearch(this.addItem ? "" : e.target.value));
		$c.on("input.apl", "#apl-it-in", (e) => { this.addItem = null; clearTimeout(this.itTimer); const v = e.target.value; this.itTimer = setTimeout(() => this.itSearch(v), 250); });
		$c.on("keydown.apl", "#apl-it-in", (e) => {
			const $items = $c.find("#apl-it-list .apl-cs-item");
			if (e.key === "ArrowDown" || e.key === "ArrowUp") {
				e.preventDefault();
				this.itIdx = Math.max(0, Math.min($items.length - 1, (this.itIdx || 0) + (e.key === "ArrowDown" ? 1 : -1)));
				$items.removeClass("is-on").eq(this.itIdx).addClass("is-on");
			} else if (e.key === "Enter") { e.preventDefault(); if ($items.length) this.itPick(this.itIdx || 0); }
			else if (e.key === "Escape") $c.find("#apl-it-list").prop("hidden", true);
		});
		$c.on("mousedown.apl", "[data-it-pick]", (e) => { e.preventDefault(); this.itPick($(e.currentTarget).attr("data-it-pick")); });
		$c.on("click.apl", "[data-it-clear]", () => { this.addItem = null; this.rerender(); this.$content.find("#apl-it-in").trigger("focus"); });

		// ---- new form: customer search box
		$c.on("focus.apl", "#apl-cs-in", (e) => this.csSearch(e.target.value === ((APL_CUSTOMERS[this.nw && this.nw.customer] || {}).label || "") ? "" : e.target.value));
		$c.on("input.apl", "#apl-cs-in", (e) => { clearTimeout(this.csTimer); const v = e.target.value; this.csTimer = setTimeout(() => this.csSearch(v), 250); });
		$c.on("keydown.apl", "#apl-cs-in", (e) => {
			if (e.key === "ArrowDown") { e.preventDefault(); this.csMove(1); }
			else if (e.key === "ArrowUp") { e.preventDefault(); this.csMove(-1); }
			else if (e.key === "Enter") { e.preventDefault(); const $on = $c.find(".apl-cs-item.is-on"); if ($on.length) this.pickCustomer($on.attr("data-cs-pick")); }
			else if (e.key === "Escape") $c.find("#apl-cs-list").prop("hidden", true);
		});
		$c.on("mousedown.apl", "[data-cs-pick]", (e) => { e.preventDefault(); this.pickCustomer($(e.currentTarget).attr("data-cs-pick")); });
		$c.on("click.apl", "[data-cs-clear]", () => this.pickCustomer(""));
		$(document).off("mousedown.aplcs").on("mousedown.aplcs", (e) => {
			const $t = $(e.target);
			if (!$t.closest(".apl-cs").length) $c.find("#apl-cs-list, #apl-it-list, #apl-vs-list").prop("hidden", true);
			if (this.sp && !$t.closest(".apl-sp").length) { this.sp = null; $c.find(".apl-sp-list").remove(); }
			if (this.ctOpen && !$t.closest(".apl-pk-wrap").length) { this.ctOpen = false; $c.find(".apl-pk-wrap .apl-cs-list").prop("hidden", true); $c.find(".apl-pk").removeClass("is-open"); }
			if (this.pp && !$t.closest(".apl-pp").length) { this.pp = null; $c.find(".apl-pp-list").remove(); }
			if (this.plOpen && !$t.closest(".apl-rp").length) { const k = this.plOpen; this.plOpen = null; this.rpRedraw(k); }
		});

		// ---- detail page actions
		$c.on("change.apl", "[data-dtf]", (e) => { this.dt = this.dt || {}; this.dt[$(e.currentTarget).data("dtf")] = e.target.value; });
		$c.on("click.apl", "[data-dt]", (e) => this.dtAction($(e.currentTarget).data("dt")));

		// ---- Business Requirement cards (requirements, proposed solution, tasks)
		$c.on("click.apl", "[data-req]", (e) => this.reqAction($(e.currentTarget).attr("data-req"), $(e.currentTarget).attr("data-rid")));
		$c.on("click.apl", "[data-prod]", (e) => this.prodAction($(e.currentTarget).attr("data-prod"), $(e.currentTarget).attr("data-pid")));
		$c.on("click.apl", "[data-task]", (e) => this.taskAction($(e.currentTarget).attr("data-task"), $(e.currentTarget).attr("data-tid")));
		$c.on("keydown.apl", "#apl-req-new", (e) => { if (e.key === "Enter") { e.preventDefault(); this.reqAction("add"); } });
		$c.on("keydown.apl", "#apl-task-new", (e) => { if (e.key === "Enter") { e.preventDefault(); this.taskAction("add"); } });
		$c.on("change.apl", "#apl-br-prio", (e) => this.brCall("br_set_priority", { priority: e.target.value }));
		$c.on("click.apl", "[data-brtab]", (e) => { this.brTab = $(e.currentTarget).attr("data-brtab"); this.adding = null; this.edit = null; this.rerender(); });
		$c.on("click.apl", "[data-brsel]", (e) => {
			if ($(e.target).closest("button, input, textarea, select").length) return;
			this.brSel = $(e.currentTarget).attr("data-brsel");
			this.rerender();
		});
		$c.on("click.apl", "[data-open-add]", (e) => this.openAdd($(e.currentTarget).attr("data-open-add"), $(e.currentTarget).attr("data-for")));
		$c.on("click.apl", "[data-br-open]", (e) => { e.preventDefault(); frappe.set_route("business-requirements", $(e.currentTarget).attr("data-br-open")); });

		// ---- approved screen 1: list & calendar
		this.bindListCalendar();
		this.bindNew2();
		this.bindDetail2();
		this.bindWizard();
	}

	// =====================================================================
	// Data  (TEMP sample rows — next step replaces with frappe.call)
	// =====================================================================
	loadAppointments() {
		this.rows = this.rows || [];
		this.loadMasters();
		this.loadSettings();
		frappe.call({
			method: APL_METHOD + "get_appointments",
			callback: (r) => {
				const m = r.message || {};
				if (m.ok) {
					this.live = true;
					this.loadError = "";
					this.rows = m.rows || [];
					this.rows.forEach((x) => { (x.reps || []).forEach((u, i) => { if ((x.rep_names || [])[i]) APL_REP_NAMES[u] = x.rep_names[i]; }); });
					if (m.missing && m.missing.length) console.warn("[appointment-list] fields not in doctype:", m.missing.join(", "));
					this.renderAll();
					this.route();
				} else {
					this.showLoadError(m.message || "Unknown error");
				}
			},
			error: () => this.showLoadError("The server returned an error — see the browser console (F12)."),
		});
	}

	loadPeople() {
		frappe.call({
			method: APL_METHOD + "get_people",
			callback: (r) => {
				APL_PEOPLE = r.message || [];
				APL_PEOPLE.forEach((p) => { APL_REP_NAMES[p.user] = p.name; });
				if (this.nw && frappe.get_route()[1] === "new") this.renderNew();
			},
		});
	}

	loadMasters() {
		this.loadPeople();
		frappe.call({
			method: APL_METHOD + "get_masters",
			callback: (r) => {
				const m = r.message || {};
				if (m.customers && Object.keys(m.customers).length) APL_CUSTOMERS = m.customers;
				if (m.reps && m.reps.length) {
					APL_REPS = m.reps.map((x) => x.value || x);
					m.reps.forEach((x) => { if (x.value) APL_REP_NAMES[x.value] = x.label; });
				}
				if (this.nw && frappe.get_route()[1] === "new") this.renderNew();
			},
		});
	}

	loadSettings() {
		frappe.call({
			method: APL_METHOD + "get_settings",
			callback: (r) => {
				if (r.message) APL_SET = Object.assign(APL_SET, r.message);
				if (this.nw && frappe.get_route()[1] === "new") { this.nw.s1 = this.firstSlot(); this.renderNew(); }
			},
		});
	}

	// no sample data: the list shows why appointments could not be loaded
	showLoadError(msg) {
		this.live = false;
		this.loadError = msg;
		this.rows = [];
		this.renderAll();
		this.route();
	}

	// =====================================================================
	// Appointments · list & calendar (approved screen 1)
	//   Everything is drawn from this.rows (get_appointments) into #apl-main.
	// =====================================================================
	ymd(d) {
		const m = d.getMonth() + 1, dd = d.getDate();
		return `${d.getFullYear()}-${m < 10 ? "0" : ""}${m}-${dd < 10 ? "0" : ""}${dd}`;
	}

	// helpers used by the list and the calendar
	avAdd(iso, n) { return frappe.datetime.add_days(iso, n); }
	avMonday(iso) { const w = (new Date(iso + "T00:00:00").getDay() + 6) % 7; return this.avAdd(iso, -w); }
	avFmt(iso, o) { return new Date(iso + "T00:00:00").toLocaleDateString("en-GB", o); }
	avMin(t) { const p = String(t || "0:0").split(":"); return Number(p[0]) * 60 + Number(p[1] || 0); }
	avCol(s) { let h = 0; s = String(s || ""); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997; return APL_PAL[h % APL_PAL.length]; }
	avTy(t) { return APL_TY[t] || APL_TY.Other; }
	avStatus(r) { return String(r.status || "Scheduled").toLowerCase() === "in meeting" ? "In meeting" : r.status || "Scheduled"; }
	avLoc(r) {
		if (r.location_type) return r.location_type;
		if (r.mode === "Virtual" || r.platform || r.link) return "Online";
		return r.location ? "Customer site" : "—";
	}
	avCall(r) { return r.call || r.call_list || r.source_call || r.from_call || ""; }
	avNotUpd(r) { const today = frappe.datetime.get_today(); return this.avStatus(r) === "Scheduled" && r.date < today; }
	avOppPending(r) { return r.outcome === "Opp pending"; }

	avTabs() {
		const today = frappe.datetime.get_today();
		return [
			["today", "Today", "#2f4de0", "#e8edff", (r) => r.date === today],
			["upcoming", "Upcoming", "#0369a1", "#e0f2fe", (r) => r.date > today && this.avStatus(r) === "Scheduled"],
			["notupdated", "Not updated", "#be123c", "#ffe4e6", (r) => this.avNotUpd(r)],
			["opp", "Opp pending", "#b45309", "#fff1d6", (r) => this.avOppPending(r)],
			["completed", "Completed", "#047857", "#d9f7ea", (r) => this.avStatus(r) === "Completed"],
			["all", "All", "#6d28d9", "#f5f3ff", () => true],
		];
	}

	// rows after search, sales person, type and advanced filter (not the tab)
	avBase() {
		const s = this.state, q = (s.q || "").trim().toLowerCase(), a = s.adv || {};
		return (this.rows || []).filter((r) => {
			const reps = this.repsOf(r);
			if (s.rep && (s.rep === "__none" ? reps.length : reps.indexOf(s.rep) < 0)) return false;
			if (s.type && r.type !== s.type) return false;
			if (q && !`${r.id} ${r.customer} ${r.contact || ""} ${this.avCall(r)}`.toLowerCase().includes(q)) return false;
			if (a.status && this.avStatus(r) !== a.status) return false;
			if (a.from && r.date < a.from) return false;
			if (a.to && r.date > a.to) return false;
			if (a.loc && this.avLoc(r) !== a.loc) return false;
			if (a.outcome && (a.outcome === "__none" ? !!r.outcome : r.outcome !== a.outcome)) return false;
			if (a.call === "yes" && !this.avCall(r)) return false;
			if (a.call === "no" && this.avCall(r)) return false;
			return true;
		});
	}

	renderAll() {
		const $c = this.$content;
		if (!$c || !this.rows || !this.state) return;
		const $m = $c.find("#apl-main");
		this.avEnsureStyle();
		const s = this.state, esc = frappe.utils.escape_html, today = frappe.datetime.get_today();
		const all = this.rows;
		const seg = (on) => `height:28px;padding:0 14px;border-radius:7px;border:none;font-size:12px;font-weight:600;${on ? "background:#fff;color:#2f4de0;box-shadow:0 1px 3px rgba(22,26,51,.12)" : "background:transparent;color:#4b5270"}`;
		const wkStart = this.avMonday(today), wkEnd = this.avAdd(wkStart, 6);
		const kpis = [
			[all.filter((r) => r.date === today).length, "Today's Visits", "sales + support", "#eef2ff", "#1d2b86", "today"],
			[all.filter((r) => this.avStatus(r) === "In meeting").length, "In Meeting Now", "checked in at customer", "#f0f9ff", "#0369a1", ""],
			[all.filter((r) => r.date >= wkStart && r.date <= wkEnd && this.avStatus(r) !== "Cancelled").length, "This Week", `${this.avFmt(wkStart, { day: "2-digit", month: "short" })} – ${this.avFmt(wkEnd, { day: "2-digit", month: "short" })}`, "#f5f0ff", "#6d28d9", ""],
			[all.filter((r) => this.avOppPending(r)).length, "Opportunity Pending", "visit done, opp not created yet", "#fff4e6", "#c2410c", "opp"],
			[all.filter((r) => this.avNotUpd(r)).length, "Not Updated", "past visit, still scheduled", "#fff1f2", "#be123c", "notupdated"],
		];
		$m.html(`
		<div class="apv">
			<div class="apv-head" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px">
				<div style="display:flex;align-items:baseline;gap:10px"><span style="font-size:20px;font-weight:700;color:#161a33">Appointments</span><span style="font-size:12px;color:#6b7190">${all.length} appointments · sales &amp; support visits</span></div>
				<div style="display:flex;flex-wrap:wrap;gap:8px">
					<span style="display:flex;padding:3px;border-radius:10px;background:#e9ecf6">
						<button type="button" data-av-mode="list" style="${seg(s.view === "list")}">List</button>
						<button type="button" data-av-mode="calendar" style="${seg(s.view === "calendar")}">Calendar</button>
					</span>
					${s.view === "calendar" ? `<span style="display:flex;border:1px solid #dfe3ec;border-radius:10px;padding:3px;gap:2px;background:#fff">${[["month", "Month"], ["week", "Week"], ["day", "Day"], ["agenda", "Agenda"]].map(([v, l]) => `<button type="button" data-calmode="${v}" style="height:28px;padding:0 14px;border:0;border-radius:8px;font-size:13px;cursor:pointer;${(s.calMode || "week") === v ? "background:#3b7ef8;color:#fff;font-weight:600" : "background:transparent;color:#4a5368;font-weight:500"}">${l}</button>`).join("")}</span>` : ""}
					<button type="button" id="apl-new" style="height:34px;padding:0 14px;border-radius:8px;border:none;background:#2f4de0;color:#fff;font-size:12px;font-weight:700;display:flex;align-items:center;gap:6px;cursor:pointer${s.view === "calendar" ? ";display:none" : ""}">
						<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg>New Appointment</button>
				</div>
			</div>
			<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:12px">
				${kpis.map((k) => `<div ${k[5] ? `data-av-kpi="${k[5]}" role="button" tabindex="0"` : ""} style="border-radius:10px;padding:10px 12px;min-width:0;background:${k[3]};${k[5] ? "cursor:pointer" : ""}">
					<div style="font-size:18px;font-weight:700;color:${k[4]}">${k[0]}</div><div style="font-size:11px;color:#4b5270;margin-top:2px">${esc(k[1])}</div><div style="font-size:10px;color:#6b7190;margin-top:2px">${esc(k[2])}</div></div>`).join("")}
			</div>
			<div id="apv-body">${s.view === "calendar" ? this.avCalendarHtml() : this.avListHtml()}</div>
		</div>`);
	}

	// small shared styles for the list & calendar (inputs, filter buttons, row hover)
	avEnsureStyle() {
		if (document.getElementById("apv-style")) return;
		const st = document.createElement("style");
		st.id = "apv-style";
		st.textContent = [
			".apv{font-family:'DM Sans',system-ui,sans-serif;color:#161a33;font-size:12px}",
			".apv button{font-family:inherit}",
			".apv-ei{box-sizing:border-box;border:1px solid #dde2f3;border-radius:8px;padding:0 10px;font-size:12px;color:#161a33;background:#fff;outline:none;font-family:inherit}",
			".apv-ei:focus{border-color:#2f4de0;box-shadow:0 0 0 3px rgba(47,77,224,.12)}",
			".apv-fb{height:32px;padding:0 10px;border-radius:8px;font-size:12px;font-weight:600;display:flex;align-items:center;gap:6px;border:1px solid #dde2f3;background:#fff;color:#2a3050;cursor:pointer}",
			"select.apv-fb{display:block}",
			".apv-rw:hover{background:#fafbff}",
			".apv-ev:hover{filter:brightness(.97)}",
		].join("\n");
		document.head.appendChild(st);
	}

	// kept for older callers: the list and calendar are one drawing now
	renderRows() { this.renderAll(); }
	renderCalendar() { this.renderAll(); }
	setCalMode(mode) { this.state.calMode = mode; this.renderAll(); }

	avListHtml() {
		const s = this.state, esc = frappe.utils.escape_html, today = frappe.datetime.get_today();
		if (this.loadError) {
			return `<div style="background:#fff;border:1px solid #e6e9f2;border-radius:12px;padding:40px;text-align:center;color:#be123c;font-size:13px">Could not load appointments: ${esc(this.loadError)}</div>`;
		}
		const base = this.avBase(), tabs = this.avTabs();
		const tab = tabs.find((t) => t[0] === s.tab) || tabs[0];
		const desc = ["completed", "notupdated", "opp"].indexOf(tab[0]) >= 0;
		const list = base.filter(tab[4]).sort((a, b) => {
			const x = a.date + a.from, y = b.date + b.from;
			return desc ? (x < y ? 1 : -1) : (x < y ? -1 : 1);
		});
		const shown = list.slice(0, s.ps * s.pages);
		const dayText = (iso) => iso === today ? "Today" : iso === this.avAdd(today, 1) ? "Tomorrow" : iso === this.avAdd(today, -1) ? "Yesterday" : this.avFmt(iso, { weekday: "short", day: "2-digit", month: "short" });
		const GRID = "grid-template-columns:112px minmax(0,1.5fr) 120px 150px 130px 130px 110px 110px 130px";
		const reps = [...new Set([].concat(...(this.rows || []).map((r) => this.repsOf(r))))].sort((a, b) => aplRep(a).localeCompare(aplRep(b)));
		const types = [...new Set((APL_SET.types || []).concat((this.rows || []).map((r) => r.type)).filter(Boolean))];
		const advOn = Object.keys(s.adv || {}).filter((k) => s.adv[k]).length;

		const rows = shown.map((r) => {
			const st = this.avStatus(r), ty = this.avTy(r.type), pc = this.avCol(r.customer), nu = this.avNotUpd(r);
			const rs = this.repsOf(r), rep = rs[0] ? aplRep(rs[0]) : "";
			const oc = rep ? this.avCol(rep) : ["#fff1d6", "#b45309"];
			const out = r.outcome || "";
			const oc2 = /^(OPP|Opportunity created)/i.test(out) ? ["#d9f7ea", "#065f46"] : out === "Opp pending" || out === "Lead created" ? ["#fff1d6", "#b45309"] : out ? ["#f1f3f9", "#4b5270"] : null;
			const loc = this.avLoc(r), call = this.avCall(r);
			const time = `${r.from || ""} – ${r.to || ""}${r.slot2 ? ` · or ${r.slot2.from} ${this.avFmt(r.slot2.date, { day: "2-digit", month: "short" })}` : ""}${nu ? " · not updated" : ""}`;
			return `
			<div class="apv-rw" data-name="${esc(r.id)}" role="button" tabindex="0" style="display:grid;${GRID};gap:12px;align-items:center;padding:10px 14px;border-bottom:1px solid #f1f3f8;color:#161a33;font-size:12px;cursor:pointer">
				<b style="color:#2f4de0">${esc(r.id)}</b>
				<span style="display:flex;align-items:center;gap:8px;min-width:0"><span style="width:30px;height:30px;border-radius:8px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;background:${pc[0]};color:${pc[1]}">${esc(this.ini(r.customer))}</span>
					<span style="min-width:0"><b style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.customer || "")}</b><span style="display:block;font-size:11px;color:#6b7190;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.contact || "")}</span></span></span>
				<span><span style="display:inline-block;border-radius:6px;padding:2px 8px;font-size:11px;font-weight:700;white-space:nowrap;background:${ty[0]};color:${ty[1]}">${esc(r.type || "")}</span></span>
				<span><span style="display:block;font-weight:600">${esc(dayText(r.date))}</span><span style="display:block;font-size:11px;${nu ? "color:#be123c;font-weight:600" : "color:#6b7190"}">${esc(time)}</span></span>
				<span style="display:flex;align-items:center;gap:6px;min-width:0;color:#2a3050" title="${esc(r.location || "")}"><span style="width:6px;height:6px;border-radius:50%;flex-shrink:0;background:${loc === "Online" ? "#8b5cf6" : loc === "Our office" ? "#f59e0b" : "#14b8a6"}"></span><span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(loc)}</span></span>
				<span style="display:flex;align-items:center;gap:6px;min-width:0"><span style="width:24px;height:24px;border-radius:50%;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:700;background:${oc[0]};color:${oc[1]}">${esc(rep ? this.ini(rep) : "?")}</span>
					<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;${rep ? "" : "color:#b45309;font-weight:600"}">${esc(rep || "Not assigned")}${rs.length > 1 ? ` <span style="color:#6b7190;font-weight:400">+${rs.length - 1}</span>` : ""}</span></span>
				<span><span style="display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:600;color:${st === "Cancelled" ? "#8a90ad" : "#2a3050"}"><span style="width:7px;height:7px;border-radius:50%;background:${APL_STC[st] || "#2f4de0"}"></span>${esc(st)}</span></span>
				${call ? `<a href="#" data-av-call="${esc(call)}" style="color:#2f4de0;font-weight:600;text-decoration:none">${esc(call)}</a>` : `<span style="color:#2f4de0;font-weight:600">—</span>`}
				<span>${oc2 ? `<span style="display:inline-block;border-radius:6px;padding:2px 8px;font-size:11px;font-weight:700;background:${oc2[0]};color:${oc2[1]}">${esc(out)}</span>` : `<span style="color:#8a90ad">—</span>`}</span>
			</div>`;
		}).join("");

		const psBtn = (n) => `<button type="button" data-av-ps="${n}" style="min-width:36px;height:28px;padding:0 8px;border-radius:7px;font-size:12px;font-weight:600;cursor:pointer;${s.ps === n ? "border:none;background:#2f4de0;color:#fff" : "border:1px solid #e6e9f2;background:#fff;color:#2a3050"}">${n}</button>`;
		return `
		<div style="background:#fff;border:1px solid #e6e9f2;border-radius:12px">
			<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:12px 14px 0">
				${tabs.map((t) => {
			const on = s.tab === t[0];
			return `<button type="button" data-av-tab="${t[0]}" style="display:flex;align-items:center;gap:6px;height:28px;padding:0 10px;border-radius:999px;font-size:12px;font-weight:600;cursor:pointer;${on ? `border:1.5px solid ${t[2]};background:${t[3]};color:${t[2]}` : "border:1px solid #dde2f3;background:#fff;color:#4b5270"}">
						<span style="width:7px;height:7px;border-radius:50%;background:${t[2]}"></span>${t[1]}<span style="font-size:10px;font-weight:700;border-radius:999px;padding:0 6px;background:${on ? "#fff" : "#f1f3f9"};color:${on ? t[2] : "#6b7190"}">${base.filter(t[4]).length}</span></button>`;
		}).join("")}
			</div>
			<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid #eef1f6">
				<label style="position:relative;display:flex;align-items:center;margin:0"><span style="position:absolute;left:-9999px">Search appointments</span>
					<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#8a90ad" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" style="position:absolute;left:9px"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg>
					<input class="apv-ei" id="apv-q" type="search" placeholder="Search customer, ID, call" value="${esc(s.q || "")}" style="width:230px;height:32px;padding-left:28px"></label>
				<select class="apv-ei apv-fb" data-av-f="rep" aria-label="Sales person" style="height:32px">
					<option value="">All sales persons</option><option value="__none" ${s.rep === "__none" ? "selected" : ""}>Not assigned</option>
					${reps.map((u) => `<option value="${esc(u)}" ${s.rep === u ? "selected" : ""}>${esc(aplRep(u))}</option>`).join("")}</select>
				<select class="apv-ei apv-fb" data-av-f="type" aria-label="Type" style="height:32px">
					<option value="">All types</option>${types.map((t) => `<option value="${esc(t)}" ${s.type === t ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>
				<span style="width:1px;height:22px;background:#e6e9f2;margin:0 2px"></span>
				<span style="position:relative">
					<button type="button" class="apv-fb" data-av-pop="adv" style="${advOn ? "border-color:#2f4de0;color:#2f4de0;background:#f5f7ff" : ""}"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"></path></svg>Advanced filter${advOn ? ` <span style="font-size:10px;font-weight:700;border-radius:999px;padding:0 6px;background:#2f4de0;color:#fff">${advOn}</span>` : ""}</button>
					${s.pop === "adv" ? this.avAdvPop() : ""}
				</span>
				<span style="position:relative">
					<button type="button" class="apv-fb" data-av-pop="saved" style="${s.savedName ? "border-color:#2f4de0;color:#2f4de0;background:#f5f7ff" : ""}"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 7v14l-6 -4l-6 4v-14a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4z"></path></svg>${esc(s.savedName || "Saved filters")}</button>
					${s.pop === "saved" ? this.avSavedPop() : ""}
				</span>
				<span style="margin-left:auto;font-size:11px;color:#6b7190">${list.length} result${list.length === 1 ? "" : "s"}</span>
			</div>
			<div style="overflow-x:auto"><div style="min-width:1200px">
				<div style="display:grid;${GRID};gap:12px;align-items:center;padding:9px 14px;background:#f6f8fc;border-bottom:1px solid #eef1f6;font-size:11px;font-weight:600;color:#4b5270">
					<span>Appointment</span><span>Customer</span><span>Type</span><span>When</span><span>Location</span><span>Sales Person</span><span>Status</span><span>From Call</span><span>Outcome</span>
				</div>
				${rows || `<div style="padding:40px;text-align:center;color:#6b7190;font-size:13px">No appointments match this view.</div>`}
			</div></div>
			<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px">
				<span style="display:flex;align-items:center;gap:4px">${[20, 100, 500, 1000].map(psBtn).join("")}
					${shown.length < list.length ? `<button type="button" data-av-more style="height:28px;padding:0 12px;margin-left:6px;border-radius:7px;border:1px solid #d5dbec;background:#fff;color:#2a3050;font-size:12px;font-weight:600;cursor:pointer">Load more</button>` : ""}</span>
				<span style="font-size:11px;color:#6b7190">Showing ${shown.length} of ${list.length}</span>
			</div>
		</div>`;
	}

	// ---- Advanced filter: status, date range, location, outcome, linked call
	avAdvPop() {
		const a = this.state.adv || {}, esc = frappe.utils.escape_html;
		const sel = (k, opts) => `<select class="apv-ei" data-av-adv="${k}" style="height:32px;width:100%">${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(a[k] || "") === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
		const outs = [...new Set((this.rows || []).map((r) => r.outcome).filter(Boolean))];
		const lab = (t) => `<span style="display:block;font-size:11px;font-weight:600;color:#4b5270;margin-bottom:4px">${t}</span>`;
		return `
		<div class="apv-pop" style="position:absolute;top:38px;left:0;z-index:30;width:360px;background:#fff;border:1px solid #dde2f3;border-radius:12px;box-shadow:0 12px 32px rgba(22,26,51,.14);padding:14px">
			<b style="display:block;font-size:13px;margin-bottom:10px;color:#161a33">Advanced filter</b>
			<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
				<div>${lab("Status")}${sel("status", [["", "Any status"], ["Scheduled", "Scheduled"], ["In meeting", "In meeting"], ["Completed", "Completed"], ["Cancelled", "Cancelled"]])}</div>
				<div>${lab("Location")}${sel("loc", [["", "Any location"], ["Customer site", "Customer site"], ["Our office", "Our office"], ["Online", "Online"]])}</div>
				<div>${lab("From date")}<input type="date" class="apv-ei" data-av-adv="from" value="${esc(a.from || "")}" style="height:32px;width:100%"></div>
				<div>${lab("To date")}<input type="date" class="apv-ei" data-av-adv="to" value="${esc(a.to || "")}" style="height:32px;width:100%"></div>
				<div>${lab("Outcome")}${sel("outcome", [["", "Any outcome"], ["__none", "No outcome yet"]].concat(outs.map((o) => [o, o])))}</div>
				<div>${lab("From a call")}${sel("call", [["", "Any"], ["yes", "Has a call"], ["no", "No call"]])}</div>
			</div>
			<div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px">
				<button type="button" data-av-advact="clear" style="border:none;background:none;color:#be123c;font-size:12px;font-weight:600;cursor:pointer;padding:0">Clear all</button>
				<span style="display:flex;gap:6px"><button type="button" class="apv-fb" data-av-advact="cancel">Cancel</button>
				<button type="button" data-av-advact="apply" style="height:32px;padding:0 14px;border-radius:8px;border:none;background:#2f4de0;color:#fff;font-size:12px;font-weight:700;cursor:pointer">Apply</button></span>
			</div>
		</div>`;
	}

	// ---- Saved filters (kept in your user settings for Appointment)
	avSavedPop() {
		const esc = frappe.utils.escape_html, list = this.avSaved || [];
		return `
		<div class="apv-pop" style="position:absolute;top:38px;left:0;z-index:30;width:300px;background:#fff;border:1px solid #dde2f3;border-radius:12px;box-shadow:0 12px 32px rgba(22,26,51,.14);padding:12px">
			<span style="display:block;font-size:10px;font-weight:700;letter-spacing:.06em;color:#8a90ad;margin-bottom:6px">SAVED FILTERS</span>
			${list.length ? list.map((f, i) => `<div style="display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:8px;${this.state.savedName === f.name ? "background:#eef2ff" : ""}">
				<button type="button" data-av-saved="${i}" style="flex:1;text-align:left;border:none;background:none;font-size:12px;font-weight:600;color:#161a33;cursor:pointer;padding:0">${esc(f.name)}</button>
				<button type="button" data-av-saveddel="${i}" title="Delete" style="border:none;background:none;color:#be123c;font-size:14px;cursor:pointer;padding:0 2px">×</button></div>`).join("")
				: `<span style="display:block;padding:8px;font-size:12px;color:#8a90ad">No saved filters yet.</span>`}
			<div style="border-top:1px solid #eef1f6;margin-top:8px;padding-top:10px">
				<span style="display:block;font-size:11px;font-weight:600;color:#4b5270;margin-bottom:4px">Save current filters</span>
				<span style="display:flex;gap:6px"><input class="apv-ei" id="apv-saved-name" placeholder="Filter name" style="height:32px;flex:1">
				<button type="button" data-av-savedadd style="height:32px;padding:0 12px;border-radius:8px;border:none;background:#2f4de0;color:#fff;font-size:12px;font-weight:700;cursor:pointer">Save</button></span>
			</div>
		</div>`;
	}

	avLoadSaved() {
		frappe.call({
			method: "frappe.model.utils.user_settings.get",
			args: { doctype: "Appointment" },
			callback: (r) => {
				let us = {};
				try { us = JSON.parse(r.message || "{}") || {}; } catch (e) { us = {}; }
				this.avSaved = us.apl_saved_filters || [];
				if (this.state && this.state.pop === "saved") this.renderAll();
			},
		});
	}

	avStoreSaved() {
		frappe.call({
			method: "frappe.model.utils.user_settings.save",
			args: { doctype: "Appointment", user_settings: JSON.stringify({ apl_saved_filters: this.avSaved || [] }) },
		});
	}

	// ---- calendar (sidebar + day / week / month)
	// =====================================================================
	// Calendar — final Activity Calendar design (Option A): sidebar with
	// mini calendar, appointment types, holidays and team; Month / Week /
	// Day / Agenda.
	// =====================================================================
	avCalendarHtml() {
		const s = this.state, esc = frappe.utils.escape_html, today = frappe.datetime.get_today();
		const BLUE = "#3b7ef8", HSTART = 9, HEND = 19, HPX = 56;
		const TYPES = ["Sales Visit", "Product Demo", "Follow-up Meeting", "Support Visit", "Other"];
		const tyKey = (r) => (TYPES.indexOf(r.type) >= 0 ? r.type : "Other");
		const holNames = APL_SET.holiday_names || {};
		const isHol = (iso) => (APL_SET.holidays || []).indexOf(iso) >= 0;
		const isOff = (iso) => !(APL_SET.hours[String(new Date(iso + "T00:00:00").getDay())] || []).length;
		const holOn = s.calHol !== false;
		const reps = s.calReps || [];
		const base = this.avBase().filter((r) => this.avStatus(r) !== "Cancelled");
		const shown = base.filter((r) => s.calsOn[tyKey(r)] !== false && (!reps.length || this.repsOf(r).some((u) => reps.indexOf(u) >= 0)));
		const evOf = (iso) => shown.filter((r) => r.date === iso).sort((a, b) => (a.from < b.from ? -1 : 1));
		const h12 = (t) => { const m = this.avMin(t), H = Math.floor(m / 60), M = m % 60; return `${H % 12 || 12}:${M < 10 ? "0" : ""}${M} ${H >= 12 ? "PM" : "AM"}`; };
		const h12s = (t) => h12(t).replace(/ (AM|PM)$/, "");
		const who = (r) => this.repsOf(r).map(aplRep).join(", ") || "Not assigned";
		const tip = (r) => `${r.id} · ${r.type} · ${r.customer} · ${r.from}–${r.to} · ${who(r)} · ${this.avStatus(r)}`;
		const col = (r) => { const t = this.avTy(r.type); return { bg: t[0], fg: t[1] }; };
		const dim = (r) => (this.avStatus(r) === "Completed" ? ";opacity:.6" : "") + (this.avStatus(r) === "In meeting" ? ";box-shadow:0 0 0 2px #0ea5e9" : "");
		const lockSvg = "";
		const anchor = s.calDate || today, view = s.calMode || "week";
		const ws = this.avMonday(anchor);
		const ym = (iso) => iso.slice(0, 7);
		const monthCells = (first) => {
			const g = this.avMonday(first), out = [];
			for (let i = 0; i < 42; i++) out.push(this.avAdd(g, i));
			return out[35].slice(0, 7) !== ym(first) ? out.slice(0, 35) : out;
		};
		const nowD = new Date(), nowMin = nowD.getHours() * 60 + nowD.getMinutes();
		const btnB = "height:36px;padding:0 14px;border:1px solid #dfe3ec;border-radius:8px;background:#fff;font-size:13px;font-weight:600;color:#1c2333;cursor:pointer";
		const btnI = "width:36px;height:36px;border:1px solid #dfe3ec;border-radius:8px;background:#fff;color:#4a5368;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer";
		const chev = (d) => `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="${d === "l" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"}"/></svg>`;
		const nowBar = (top, left) => `<div style="position:absolute;left:${left || 0}px;right:0;top:${top}px;height:2px;background:#e03131;z-index:3"><span style="position:absolute;left:-5px;top:-4px;width:10px;height:10px;border-radius:999px;background:#e03131"></span></div>`;
		const holChip = (iso, full) => (holOn && isHol(iso) ? `<div style="display:flex;align-items:center;gap:5px;min-width:0;border-radius:6px;padding:4px 6px;background:#fff9db;color:#7a5300;font-size:11px;font-weight:600;white-space:nowrap;overflow:hidden"><span style="overflow:hidden;text-overflow:ellipsis">${full ? "Holiday · " : ""}${esc(holNames[iso] || "Holiday")}</span></div>` : "");

		let title = "", grid = "";
		if (view === "month") {
			const first = `${ym(anchor)}-01`, cells = monthCells(first);
			title = this.avFmt(first, { month: "long", year: "numeric" });
			const weeks = [];
			for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
			grid = `<div style="border:1px solid #e6e9f0;border-radius:12px;overflow:hidden">
				<div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));background:#f7f8fb;border-bottom:1px solid #e6e9f0">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((w) => `<div style="padding:10px 10px;font-size:12px;font-weight:600;color:#5b6478">${w}</div>`).join("")}</div>
				${weeks.map((wk) => `<div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border-bottom:1px solid #e6e9f0">
					${wk.map((iso) => {
				const muted = ym(iso) !== ym(first), isT = iso === today, hol = holOn && isHol(iso), off = isOff(iso), ev = evOf(iso);
				return `<div style="min-width:0;overflow:hidden;min-height:124px;padding:6px 6px 8px;border-right:1px solid #eef0f5;background:${hol ? "#fffbeb" : off ? "#f8f9fb" : muted ? "#fafbfd" : "#fff"};display:flex;flex-direction:column;gap:3px">
							${isT ? `<span data-av-day="${iso}" style="cursor:pointer;align-self:flex-start;width:26px;height:26px;border-radius:999px;background:${BLUE};color:#fff;font-size:13px;font-weight:700;display:flex;align-items:center;justify-content:center">${this.avFmt(iso, { day: "numeric" })}</span>`
						: `<span data-av-day="${iso}" style="cursor:pointer;height:26px;padding-left:6px;display:flex;align-items:center;font-size:13px;font-weight:600;color:${muted ? "#6b7385" : "#1c2333"}">${this.avFmt(iso, { day: "numeric" })}</span>`}
							${hol || off ? `<span style="display:flex;align-items:center;gap:5px;padding:0 6px;font-size:11px;font-weight:700;color:${hol ? "#7a5300" : "#5b6478"}"><span style="width:6px;height:6px;border-radius:999px;background:${hol ? "#f59f00" : "#adb5bd"}"></span>${esc(hol ? "Holiday · " + (holNames[iso] || "Holiday") : "Weekly off")}</span>` : ""}
							${ev.slice(0, 3).map((r) => {
							const c = col(r); return `<div class="apv-ev" data-name="${esc(r.id)}" title="${esc(tip(r))}" style="display:flex;align-items:center;gap:5px;min-width:0;padding:3px 6px;border-radius:6px;background:${c.bg};color:${c.fg};font-size:12px;white-space:nowrap;overflow:hidden;cursor:pointer${dim(r)}">
								<span style="flex:none;width:6px;height:6px;border-radius:999px;background:${c.fg}"></span><span style="flex:none;font-weight:600">${esc(h12s(r.from))}</span><span style="overflow:hidden;text-overflow:ellipsis">${esc(r.customer)}</span></div>`;
						}).join("")}
							${ev.length > 3 ? `<button type="button" data-av-day="${iso}" style="align-self:flex-start;border:0;background:transparent;padding:2px 6px;font-size:12px;font-weight:600;color:#2f4de0;cursor:pointer">+${ev.length - 3} more</button>` : ""}
						</div>`;
			}).join("")}</div>`).join("")}
			</div>`;
		} else if (view === "week") {
			const days = [0, 1, 2, 3, 4, 5, 6].map((i) => this.avAdd(ws, i));
			title = `${this.avFmt(days[0], ym(days[0]) === ym(days[6]) ? { day: "numeric" } : { day: "numeric", month: "short" })} – ${this.avFmt(days[6], { day: "numeric", month: "short", year: "numeric" })}`;
			const hours = [];
			for (let h = HSTART; h < HEND; h++) hours.push(`${h % 12 || 12} ${h >= 12 ? "PM" : "AM"}`);
			const H = (HEND - HSTART) * HPX;
			const ev = (r) => {
				const c = col(r), a = this.avMin(r.from), b = Math.max(a + 15, this.avMin(r.to || r.from));
				const top = (a - HSTART * 60) / 60 * HPX + 2, h = (b - a) / 60 * HPX - 4;
				if (top + h < 0 || top > H) return "";
				const tall = b - a > 30;
				return `<div class="apv-ev" data-name="${esc(r.id)}" title="${esc(tip(r))}" style="position:absolute;left:4px;right:4px;top:${Math.max(0, top)}px;height:${h}px;box-sizing:border-box;border-radius:8px;padding:5px 7px;background:${c.bg};color:${c.fg};overflow:hidden;display:flex;flex-direction:column;gap:1px;cursor:pointer${dim(r)}">
					${tall ? `<span style="font-size:11px;font-weight:600">${esc(h12(r.from))} – ${esc(h12(r.to || r.from))}</span><span style="font-size:12px;font-weight:700;line-height:1.25">${esc(r.customer)}</span>`
						: `<span style="font-size:11px;font-weight:700;line-height:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(h12s(r.from))} · ${esc(r.customer)}</span>`}</div>`;
			};
			grid = `<div style="overflow-x:auto"><div style="min-width:760px;border:1px solid #e6e9f0;border-radius:12px;overflow:hidden">
				<div style="display:grid;grid-template-columns:64px repeat(7,minmax(0,1fr));border-bottom:1px solid #e6e9f0;background:#f7f8fb"><div></div>
					${days.map((iso) => { const isT = iso === today; return `<div data-av-day="${iso}" style="cursor:pointer;padding:10px 8px;display:flex;align-items:center;gap:6px;border-left:1px solid #eef0f5"><span style="font-size:12px;font-weight:600;color:#5b6478">${this.avFmt(iso, { weekday: "short" })}</span><span style="min-width:26px;height:26px;border-radius:999px;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;background:${isT ? BLUE : "transparent"};color:${isT ? "#fff" : "#1c2333"}">${this.avFmt(iso, { day: "numeric" })}</span></div>`; }).join("")}</div>
				<div style="display:grid;grid-template-columns:64px repeat(7,minmax(0,1fr));border-bottom:1px solid #e6e9f0"><div style="font-size:11px;color:#5b6478;padding:8px 6px;text-align:right">All day</div>
					${days.map((iso) => `<div style="min-width:0;padding:4px;border-left:1px solid #eef0f5;display:flex;flex-direction:column;gap:3px;min-height:30px">${holChip(iso)}${isOff(iso) && !(holOn && isHol(iso)) ? `<div style="border-radius:6px;padding:4px 6px;background:#fff9db;color:#7a5300;font-size:11px;font-weight:600">Weekly off</div>` : ""}</div>`).join("")}</div>
				<div style="display:grid;grid-template-columns:64px repeat(7,minmax(0,1fr))">
					<div>${hours.map((h) => `<div style="height:${HPX}px;box-sizing:border-box;font-size:11px;color:#5b6478;text-align:right;padding:2px 8px 0 0">${h}</div>`).join("")}</div>
					${days.map((iso) => {
				const isT = iso === today, off = isOff(iso);
				return `<div style="position:relative;min-width:0;height:${H}px;border-left:1px solid #eef0f5;background:${isT ? "#fbfcff" : off ? "#f8f9fb" : "#fff"};background-image:repeating-linear-gradient(to bottom,#eef0f5 0,#eef0f5 1px,transparent 1px,transparent ${HPX}px)">
							${isT && nowMin >= HSTART * 60 && nowMin <= HEND * 60 ? nowBar((nowMin - HSTART * 60) / 60 * HPX) : ""}${evOf(iso).map(ev).join("")}</div>`;
			}).join("")}
				</div>
			</div></div>`;
		} else if (view === "day") {
			title = this.avFmt(anchor, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
			const DPX = 64, H = (HEND - HSTART) * DPX, list = evOf(anchor);
			const hours = [];
			for (let h = HSTART; h < HEND; h++) hours.push(`${h % 12 || 12} ${h >= 12 ? "PM" : "AM"}`);
			const ad = [];
			if (holOn && isHol(anchor)) ad.push(`<div style="padding:5px 10px;border-radius:6px;background:#fff9db;color:#7a5300;font-size:12px;font-weight:600">Holiday · ${esc(holNames[anchor] || "Holiday")}</div>`);
			else if (isOff(anchor)) ad.push(`<div style="padding:5px 10px;border-radius:6px;background:#fff9db;color:#7a5300;font-size:12px;font-weight:600">Holiday · Weekly off</div>`);
			const ev = (r) => {
				const c = col(r), a = this.avMin(r.from), b = Math.max(a + 15, this.avMin(r.to || r.from));
				const top = (a - HSTART * 60) / 60 * DPX + 2, h = (b - a) / 60 * DPX - 4;
				if (top + h < 0 || top > H) return "";
				const sub = `${this.avLoc(r)} · ${who(r)}`, link = this.avStatus(r);
				return `<div class="apv-ev" data-name="${esc(r.id)}" title="${esc(tip(r))}" style="position:absolute;left:72px;right:16px;top:${Math.max(0, top)}px;height:${h}px;box-sizing:border-box;border-radius:8px;padding:5px 12px;background:${c.bg};color:${c.fg};overflow:hidden;display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:4px 16px;cursor:pointer${dim(r)}">
					${b - a > 30 ? `<div style="min-width:0"><div style="font-size:12px;font-weight:600">${esc(h12(r.from))} – ${esc(h12(r.to || r.from))} · ${esc(r.type)}</div><div style="font-size:14px;font-weight:700">${esc(r.customer)}</div><div style="font-size:12px">${esc(sub)}</div></div><div style="font-size:12px;font-weight:600">${esc(link)}</div>`
						: `<div style="font-size:12px;line-height:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"><b>${esc(h12s(r.from))} · ${esc(r.type)} · ${esc(r.customer)}</b> · ${esc(sub)} · ${esc(link)}</div>`}</div>`;
			};
			grid = `<div style="border:1px solid #e6e9f0;border-radius:12px;overflow:hidden">
				<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:10px 12px;border-bottom:1px solid #e6e9f0;background:#f7f8fb">
					<span style="width:52px;font-size:11px;color:#5b6478;text-align:right;padding-right:8px">All day</span>${ad.join("")}
					<span style="margin-left:auto;font-size:12px;font-weight:600;color:#5b6478">${list.length} appointment${list.length === 1 ? "" : "s"}</span></div>
				<div style="position:relative;padding-right:16px;height:${H}px">
					${hours.map((h) => `<div style="height:${DPX}px;box-sizing:border-box;display:flex;border-top:1px solid #eef0f5"><span style="width:64px;flex:none;font-size:11px;color:#5b6478;text-align:right;padding:3px 10px 0 0">${h}</span></div>`).join("")}
					${anchor === today && nowMin >= HSTART * 60 && nowMin <= HEND * 60 ? nowBar((nowMin - HSTART * 60) / 60 * DPX, 60) : ""}
					${list.map(ev).join("")}
					${list.length ? "" : `<div style="position:absolute;left:72px;right:16px;top:${DPX * 3}px;text-align:center;font-size:13px;color:#8a90ad">No appointments on this day</div>`}
				</div></div>`;
		} else {
			// agenda: overdue (past, still scheduled) + the 7 days from the anchor
			const end = this.avAdd(anchor, 6);
			title = `${this.avFmt(anchor, ym(anchor) === ym(end) ? { day: "numeric" } : { day: "numeric", month: "short" })} – ${this.avFmt(end, { day: "numeric", month: "short", year: "numeric" })}`;
			const item = (r, overdueTxt) => {
				const c = col(r), st = this.avStatus(r);
				const stColor = overdueTxt ? "#c92a2a" : st === "In meeting" ? "#0369a1" : st === "Completed" ? "#047857" : "#4a5368";
				const action = st === "Scheduled" && !overdueTxt && r.date === today ? "Check in" : r.outcome === "Opp pending" ? "Create Lead" : "View";
				return `<div class="apv-ev" data-name="${esc(r.id)}" style="display:flex;flex-wrap:wrap;align-items:center;gap:14px;padding:12px 16px;border-top:1px solid #eef0f5;background:#fff;cursor:pointer">
					<div style="width:72px;flex:none;font-size:13px;font-weight:600">${esc(overdueTxt ? this.avFmt(r.date, { weekday: "short", day: "numeric" }) : h12(r.from))}</div>
					<span style="flex:none;width:130px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:600;padding:3px 8px;border-radius:999px;background:${c.bg};color:${c.fg};white-space:nowrap;overflow:hidden">${esc(r.type)}</span>
					<div style="flex:1 1 220px;min-width:0"><div style="font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.customer)}${r.subject || r.purpose ? ` – ${esc(r.subject || r.purpose)}` : ""}</div><div style="font-size:12px;color:#5b6478">${esc(this.avLoc(r))} · ${esc(who(r))}</div></div>
					<span style="flex:none;font-size:12px;font-weight:600;color:${stColor}">${esc(overdueTxt || st)}</span>
					<button type="button" style="flex:none;height:34px;padding:0 12px;border:1px solid #dfe3ec;border-radius:8px;background:#fff;color:#1c2333;font-size:12px;font-weight:600;cursor:pointer">${action}</button>
				</div>`;
			};
			const group = (t, color, chip, border, rows) => `<div><div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><span style="font-size:14px;font-weight:700;color:${color}">${esc(t)}</span><span style="font-size:12px;font-weight:600;color:${color};background:${chip};border-radius:999px;padding:1px 8px">${rows.length}</span></div>
				<div style="border:1px solid ${border};border-radius:12px;overflow:hidden">${rows.join("")}</div></div>`;
			const groups = [];
			const over = shown.filter((r) => this.avNotUpd(r) && r.date >= this.avAdd(today, -30)).sort((a, b) => (a.date < b.date ? 1 : -1));
			if (anchor <= today && over.length) groups.push(group("Overdue", "#c92a2a", "#fdecec", "#f5c2c2", over.map((r) => { const n = Math.round((new Date(today) - new Date(r.date)) / 864e5); return item(r, `${n} day${n === 1 ? "" : "s"} overdue`); })));
			for (let i = 0; i < 7; i++) {
				const iso = this.avAdd(anchor, i), list = evOf(iso), isT = iso === today;
				const rows = list.map((r) => item(r, ""));
				if (holOn && isHol(iso)) rows.unshift(`<div style="display:flex;flex-wrap:wrap;align-items:center;gap:14px;padding:12px 16px;border-top:1px solid #eef0f5;background:#fff"><div style="width:72px;flex:none;font-size:13px;font-weight:600">All day</div><span style="flex:none;width:130px;box-sizing:border-box;text-align:center;font-size:12px;font-weight:600;padding:3px 8px;border-radius:999px;background:#fff9db;color:#7a5300">Holiday</span><div style="flex:1 1 220px;min-width:0"><div style="font-size:14px;font-weight:600">${esc(holNames[iso] || "Holiday")}</div><div style="font-size:12px;color:#5b6478">Company holiday · no visits scheduled</div></div></div>`);
				if (!rows.length) continue;
				const label = isT ? `Today · ${this.avFmt(iso, { weekday: "short", day: "numeric", month: "short" })}` : this.avFmt(iso, { weekday: "short", day: "numeric", month: "short" });
				groups.push(isT ? group(label, "#2f4de0", "#eef2ff", "#e6e9f0", rows) : group(label, "#1c2333", "#f2f4f8", "#e6e9f0", rows));
			}
			const nextHol = (APL_SET.holidays || []).filter((d) => d >= today).sort();
			grid = `${holOn && nextHol.length ? `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:12px 16px;margin-bottom:16px;border-radius:12px;background:#fff9db;color:#7a5300">
					<span style="width:10px;height:10px;border-radius:3px;background:#f59f00"></span><span style="font-size:14px;font-weight:700">Next holiday: ${esc(holNames[nextHol[0]] || "Holiday")} · ${esc(this.avFmt(nextHol[0], { weekday: "short", day: "numeric", month: "short" }))}</span>
					${nextHol[1] ? `<span style="font-size:13px">Then ${esc(holNames[nextHol[1]] || "Holiday")} · ${esc(this.avFmt(nextHol[1], { weekday: "short", day: "numeric", month: "short" }))}</span>` : ""}
					<span style="margin-left:auto;font-size:12px;font-weight:600">From ${esc(APL_SET.holiday_list || "Holiday List")}</span></div>` : ""}
				<div style="display:flex;flex-direction:column;gap:18px">${groups.join("") || `<div style="padding:40px;text-align:center;color:#8a90ad;font-size:13px;border:1px solid #e6e9f0;border-radius:12px">No appointments in these 7 days</div>`}</div>`;
		}

		// ---- sidebar
		const mm0 = s.calMini || ym(anchor), mFirst = `${mm0}-01`, mCells = monthCells(mFirst);
		const inRange = (iso) => (view === "week" ? iso >= ws && iso <= this.avAdd(ws, 6) : view === "agenda" ? iso >= anchor && iso <= this.avAdd(anchor, 6) : view === "day" ? iso === anchor : false);
		const mini = mCells.map((iso) => {
			const muted = ym(iso) !== mm0, isT = iso === today;
			return `<button type="button" data-av-pick="${iso}" style="padding:5px 0;border:0;border-radius:999px;font-size:12px;font-weight:400;cursor:pointer;color:${isT ? "#fff" : muted ? "#8a91a3" : "#1c2333"};background:${isT ? BLUE : inRange(iso) ? "#eef2ff" : "transparent"}">${this.avFmt(iso, { day: "numeric" })}</button>`;
		}).join("");
		const cb = (on) => `<span style="width:16px;height:16px;flex:none;box-sizing:border-box;border-radius:4px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:#fff;border:1.5px solid ${on ? BLUE : "#c3c9de"};background:${on ? BLUE : "#fff"}">${on ? "✓" : ""}</span>`;
		const secH = (t) => `<div style="font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#5b6478;margin-bottom:8px">${t}</div>`;
		const rowS = "width:100%;display:flex;align-items:center;gap:10px;padding:7px 4px;border:0;background:transparent;font-size:14px;color:#1c2333;text-align:left;cursor:pointer";
		const typeRows = TYPES.filter((t) => t !== "Other" || base.some((r) => tyKey(r) === "Other")).map((t) => {
			const on = s.calsOn[t] !== false;
			return `<button type="button" data-av-cal="${esc(t)}" style="${rowS}">${cb(on)}<span style="width:10px;height:10px;border-radius:3px;background:${this.avTy(t)[1]}"></span><span style="flex:1">${esc(t === "Follow-up Meeting" ? "Follow-ups" : t + "s")}</span><span style="font-size:12px;color:#5b6478;background:#f2f4f8;border-radius:999px;padding:1px 8px">${base.filter((r) => tyKey(r) === t).length}</span></button>`;
		}).join("");
		const repUsers = [...new Set([].concat(...(this.rows || []).map((r) => this.repsOf(r))))].sort((a, b) => aplRep(a).localeCompare(aplRep(b)));
		const me = frappe.session.user;
		const teamRows = repUsers.map((u) => `<button type="button" data-av-team="${esc(u)}" style="${rowS}">${cb(reps.indexOf(u) >= 0)}<span style="flex:1">${esc(aplRep(u))}${u === me ? " (me)" : ""}</span><span style="font-size:12px;color:#5b6478">${base.filter((r) => this.repsOf(r).indexOf(u) >= 0).length}</span></button>`).join("");

		return `
		<div style="display:flex;flex-wrap:wrap;gap:24px;align-items:flex-start;background:#fff;border:1px solid #e6e9f2;border-radius:12px;padding:20px 22px;font-family:'DM Sans',sans-serif;color:#1c2333">
			<aside style="flex:1 1 240px;max-width:280px;display:flex;flex-direction:column;gap:20px">
				<button type="button" data-av-new style="height:44px;border:0;border-radius:10px;background:${BLUE};color:#fff;font-size:14px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer">
					<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>New appointment</button>
				<div style="border:1px solid #e6e9f0;border-radius:12px;padding:14px">
					<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px"><div style="font-size:14px;font-weight:600">${this.avFmt(mFirst, { month: "long", year: "numeric" })}</div>
						<div style="display:flex;gap:4px"><button type="button" data-av-mini="-1" aria-label="Previous month" style="width:28px;height:28px;border:0;background:transparent;border-radius:6px;color:#4a5368;cursor:pointer;padding:0">${chev("l")}</button><button type="button" data-av-mini="1" aria-label="Next month" style="width:28px;height:28px;border:0;background:transparent;border-radius:6px;color:#4a5368;cursor:pointer;padding:0">${chev("r")}</button></div></div>
					<div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:2px;text-align:center;font-size:12px">${["M", "T", "W", "T", "F", "S", "S"].map((w) => `<div style="color:#6b7385;font-weight:600;padding:4px 0">${w}</div>`).join("")}${mini}</div>
				</div>
				<div>${secH("Appointment types")}${typeRows}</div>
				<div>${secH("Calendars")}
					<button type="button" data-av-hol style="${rowS}">${cb(holOn)}<span style="width:10px;height:10px;border-radius:3px;background:#f59f00"></span><span style="flex:1">Holidays</span><span style="font-size:11px;color:#5b6478">${esc(APL_SET.holiday_list || "Holiday List")}</span></button></div>
				<div>${secH("Team calendars")}
					<button type="button" data-av-team="" style="${rowS}">${cb(!reps.length)}<span style="flex:1">Everyone</span></button>${teamRows}
					<div style="font-size:12px;color:#5b6478;padding:4px 4px 0;line-height:1.4">Tick people to see only their visits.</div></div>
			</aside>
			<main style="flex:999 1 560px;min-width:0">
				<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px">
					<div style="display:flex;align-items:center;gap:8px">
						<button type="button" data-cal="today" style="${btnB}">Today</button>
						<button type="button" data-cal="prev" aria-label="Previous" style="${btnI}">${chev("l")}</button>
						<button type="button" data-cal="next" aria-label="Next" style="${btnI}">${chev("r")}</button>
						<h2 style="margin:0 0 0 8px;font-family:Syne,sans-serif;font-size:20px;font-weight:700;color:#141a2b">${esc(title)}</h2>
					</div>
					<div style="display:flex;align-items:center;gap:8px">
						<label style="display:flex;align-items:center;gap:8px;height:36px;padding:0 12px;border:1px solid #dfe3ec;border-radius:8px;width:240px;color:#6b7385;margin:0;box-sizing:border-box">
							<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
							<input id="apv-q" type="search" value="${esc(s.q || "")}" placeholder="Search customer or appointment" aria-label="Search" style="border:0;outline:0;font-size:13px;flex:1;min-width:0;color:#1c2333;background:transparent"></label>
						<span style="position:relative">
							<button type="button" data-av-pop="adv" style="height:36px;padding:0 12px;border:1px solid ${Object.keys(s.adv || {}).some((k) => s.adv[k]) ? "#2f4de0" : "#dfe3ec"};border-radius:8px;background:#fff;font-size:13px;font-weight:500;color:#1c2333;display:flex;align-items:center;gap:6px;cursor:pointer"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>Filter</button>
							${s.pop === "adv" ? this.avAdvPop().replace("top:38px;left:0;", "top:42px;right:0;") : ""}
						</span>
					</div>
				</div>
				${grid}
			</main>
		</div>`;
	}

	// list & calendar clicks (bound once from bindEvents)
	bindListCalendar() {
		const $c = this.$content;
		const redraw = () => this.renderAll();
		$c.on("click.apl", "[data-av-mode]", (e) => { this.state.view = $(e.currentTarget).attr("data-av-mode"); this.state.pop = ""; redraw(); });
		$c.on("click.apl", "[data-av-tab]", (e) => { this.state.tab = $(e.currentTarget).attr("data-av-tab"); this.state.pages = 1; this.state.savedName = ""; redraw(); });
		$c.on("click.apl keydown.apl", "[data-av-kpi]", (e) => {
			if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
			this.state.tab = $(e.currentTarget).attr("data-av-kpi"); this.state.view = "list"; this.state.pages = 1; redraw();
		});
		$c.on("input.apl", "#apv-q", (e) => {
			this.state.q = e.target.value || "";
			this.state.pages = 1;
			clearTimeout(this.avQT);
			this.avQT = setTimeout(() => {
				const pos = e.target.selectionStart;
				redraw();
				const $q = this.$content.find("#apv-q").trigger("focus");
				if ($q[0]) $q[0].setSelectionRange(pos, pos);
			}, 250);
		});
		$c.on("change.apl", "[data-av-f]", (e) => { this.state[$(e.currentTarget).attr("data-av-f")] = e.target.value; this.state.pages = 1; this.state.savedName = ""; redraw(); });
		$c.on("click.apl", "[data-av-ps]", (e) => { this.state.ps = Number($(e.currentTarget).attr("data-av-ps")); this.state.pages = 1; redraw(); });
		$c.on("click.apl", "[data-av-more]", () => { this.state.pages++; redraw(); });
		$c.on("click.apl keydown.apl", ".apv-rw, .apv-ev", (e) => {
			if (e.type === "keydown" && e.key !== "Enter") return;
			if ($(e.target).closest("[data-av-call]").length) return;
			const name = $(e.currentTarget).attr("data-name");
			if (name) this.goTo(String(name));
		});
		$c.on("click.apl", "[data-av-call]", (e) => {
			e.preventDefault();
			e.stopPropagation();
			frappe.set_route(APL_CALL_ROUTE, $(e.currentTarget).attr("data-av-call"));
		});

		// popovers
		$c.on("click.apl", "[data-av-pop]", (e) => {
			e.stopPropagation();
			const p = $(e.currentTarget).attr("data-av-pop");
			this.state.pop = this.state.pop === p ? "" : p;
			if (this.state.pop === "adv") this.avAdvDraft = Object.assign({}, this.state.adv || {});
			if (this.state.pop === "saved" && !this.avSaved) this.avLoadSaved();
			redraw();
		});
		$c.on("click.apl", ".apv-pop", (e) => e.stopPropagation());
		$c.on("change.apl", "[data-av-adv]", (e) => { this.avAdvDraft = this.avAdvDraft || {}; this.avAdvDraft[$(e.currentTarget).attr("data-av-adv")] = e.target.value; });
		$c.on("click.apl", "[data-av-advact]", (e) => {
			const a = $(e.currentTarget).attr("data-av-advact");
			if (a === "apply") this.state.adv = Object.assign({}, this.avAdvDraft || {});
			if (a === "clear") this.state.adv = {};
			this.state.pop = "";
			this.state.pages = 1;
			this.state.savedName = "";
			redraw();
		});
		$c.on("click.apl", "[data-av-saved]", (e) => {
			const f = (this.avSaved || [])[Number($(e.currentTarget).attr("data-av-saved"))];
			if (!f) return;
			Object.assign(this.state, { tab: f.tab || "all", q: f.q || "", rep: f.rep || "", type: f.type || "", adv: Object.assign({}, f.adv || {}), savedName: f.name, pop: "", pages: 1 });
			redraw();
		});
		$c.on("click.apl", "[data-av-saveddel]", (e) => {
			const i = Number($(e.currentTarget).attr("data-av-saveddel")), f = (this.avSaved || [])[i];
			if (!f) return;
			frappe.confirm(`Delete saved filter "${frappe.utils.escape_html(f.name)}"?`, () => {
				this.avSaved.splice(i, 1);
				if (this.state.savedName === f.name) this.state.savedName = "";
				this.avStoreSaved();
				redraw();
			});
		});
		$c.on("click.apl", "[data-av-savedadd]", () => {
			const name = (this.$content.find("#apv-saved-name").val() || "").trim();
			if (!name) return frappe.show_alert({ message: "Type a name for the filter", indicator: "orange" }, 3);
			const s = this.state;
			this.avSaved = (this.avSaved || []).filter((f) => f.name !== name);
			this.avSaved.push({ name, tab: s.tab, q: s.q, rep: s.rep, type: s.type, adv: Object.assign({}, s.adv || {}) });
			this.avStoreSaved();
			s.savedName = name;
			s.pop = "";
			frappe.show_alert({ message: `Filter "${frappe.utils.escape_html(name)}" saved`, indicator: "green" }, 3);
			redraw();
		});
		$(document).off("click.aplpop").on("click.aplpop", () => {
			if (this.state && this.state.pop) { this.state.pop = ""; redraw(); }
		});

		// calendar
		$c.on("click.apl", "[data-av-pick]", (e) => { this.state.calDate = $(e.currentTarget).attr("data-av-pick"); this.state.calMini = null; redraw(); });
		$c.on("click.apl", "[data-av-day]", (e) => { this.state.calDate = $(e.currentTarget).attr("data-av-day"); this.state.calMode = "day"; redraw(); });
		$c.on("click.apl", "[data-av-cal]", (e) => { const k = $(e.currentTarget).attr("data-av-cal"); this.state.calsOn[k] = this.state.calsOn[k] === false; redraw(); });
		$c.on("click.apl", "[data-av-team]", (e) => {
			const u = $(e.currentTarget).attr("data-av-team") || "", l = this.state.calReps || [];
			this.state.calReps = !u ? [] : l.indexOf(u) >= 0 ? l.filter((x) => x !== u) : l.concat([u]);
			redraw();
		});
		$c.on("click.apl", "[data-av-hol]", () => { this.state.calHol = this.state.calHol === false; redraw(); });
		$c.on("click.apl", "[data-av-new]", () => { this.nw = null; this.goTo("new"); });
		$c.on("click.apl", "[data-av-mini]", (e) => {
			const d = new Date((this.state.calMini || (this.state.calDate || frappe.datetime.get_today()).slice(0, 7)) + "-01T00:00:00");
			d.setMonth(d.getMonth() + Number($(e.currentTarget).attr("data-av-mini")));
			this.state.calMini = this.ymd(d).slice(0, 7);
			redraw();
		});
	}

	// =====================================================================
	// New appointment (3-step form)
	// =====================================================================
	addMin(t, m) {
		const p = String(t).split(":").map(Number), x = p[0] * 60 + (p[1] || 0) + Number(m);
		const h = Math.floor(x / 60), mm = x % 60;
		return `${h < 10 ? "0" : ""}${h}:${mm < 10 ? "0" : ""}${mm}`;
	}

	nowStr() {
		const d = new Date(), p = (n) => (n < 10 ? "0" : "") + n;
		return `${this.ymd(d)} ${p(d.getHours())}:${p(d.getMinutes())}:00`;
	}

	// which slot object the day / time buttons change: new form, or the detail "change time" editor
	slotObj(k) {
		const st = frappe.get_route()[1] === "new" ? this.nw : this.te;
		return st ? (String(k) === "2" ? st.s2 : st.s1) : null;
	}

	slotRedraw() {
		if (frappe.get_route()[1] === "new") this.renderNew();
		else this.rerender();
	}

	nwCheck(n) {
		n = n || this.nw;
		const now = this.nowStr();
		const slots = [n.s1].concat(n.s2 ? [n.s2] : []).map((s, i) => {
			const past = !s.date || !s.from || `${s.date} ${s.from}:00` < now;
			const offday = !past && !this.isWorkDay(s.date);
			const busy = (n.reps || []).map((u) => ({ u, row: this.busyRow(u, s.date, s.from, this.addMin(s.from, s.dur), n.except) })).filter((x) => x.row);
			return { i: i + 1, s, past, offday, busy, clash: busy.length ? busy[0].row : null, ok: !past && !busy.length };
		});
		return {
			slots,
			ok1: !!(n.customer && n.contact),
			ok2: !!(n.location || "").trim() && slots.some((x) => x.ok) && !slots.some((x) => x.past),
		};
	}

	nwAction(a) {
		const n = this.nw;
		if (!n) return;
		if (a === "back") n.step = Math.max(1, n.step - 1);
		else if (/^go[1-5]$/.test(a)) n.step = Number(a.slice(2));
		else if (a === "add2") {
			const next = this.workDays(30).find((d) => d > n.s1.date) || n.s1.date;
			n.s2 = { date: next, from: n.s1.from, dur: n.s1.dur };
			n.editSlot = 2;
		}
		else if (a === "rm2") { n.s2 = null; n.editSlot = 1; }
		else if (a === "slot1" || a === "slot2") n.editSlot = Number(a.slice(4));
		else if (a === "vendor") { n.vendorOn = !n.vendorOn; if (!n.vendorOn) { n.vendor = ""; n.vcontacts = []; } }
		else if (a === "nextfree") return this.nextFree();
		else if (a === "next") {
			const warn = this.nwWarn(n.step);
			if (warn) return frappe.show_alert({ message: frappe.utils.escape_html(warn), indicator: "orange" }, 4);
			if (n.step < 5) n.step++;
			else return this.saveNew();
		}
		this.sp = null;
		this.renderNew();
	}

	// what is still missing on a step ("" = ok)
	nwWarn(step) {
		const n = this.nw;
		if (step === 1) return !n.mode ? "Choose Physical or Virtual" : !(n.subject || "").trim() ? "Enter the subject" : "";
		if (step === 2) return !n.customer ? "Choose the customer" : !(n.contacts || []).length ? "Choose at least one contact" : n.vendorOn && !n.vendor ? "Choose the OEM / vendor, or switch it off" : "";
		if (step === 4) {
			const v = this.nwCheck();
			if (v.slots.some((x) => x.past)) return "A time is in the past";
			if (n.mode === "Physical" && !(n.location || "").trim()) return "Enter the location";
			if (n.mode === "Virtual" && !(n.link || "").trim()) return "Enter the meeting link";
		}
		return "";
	}

	saveNew() {
		const n = this.nw;
		if (this._saving) return;
		const data = {
			mode: n.mode, type: n.type, subject: n.subject, purpose: n.purpose,
			customer: n.customer, contacts: n.contacts || [], vendor: n.vendorOn ? n.vendor : "", vcontacts: n.vendorOn ? n.vcontacts || [] : [],
			reps: n.reps || [], location: n.mode === "Physical" ? n.location : "", platform: n.mode === "Virtual" ? n.platform : "", link: n.mode === "Virtual" ? n.link : "",
			date: n.s1.date, from: n.s1.from, to: this.addMin(n.s1.from, n.s1.dur),
			slot2: n.s2 ? { date: n.s2.date, from: n.s2.from, to: this.addMin(n.s2.from, n.s2.dur) } : null,
		};
		if (!this.live) return frappe.show_alert({ message: "Appointments can't be created while the list failed to load", indicator: "red" }, 5);
		this._saving = true;
		frappe.call({
			method: APL_METHOD + "create_appointment",
			args: { data: JSON.stringify(data) },
			freeze: true,
			callback: (r) => {
				this._saving = false;
				const m = r.message || {};
				if (m.row) this.rows.unshift(m.row);
				this.busyCache = {};
				this.rangeCache = {};
				frappe.show_alert({ message: `${frappe.utils.escape_html(m.name || "")} created`, indicator: "green" }, 5);
				this.nw = null;
				this.renderAll();
				this.goTo(m.name || "");
			},
			error: () => { this._saving = false; },
		});
	}

	// =====================================================================
	// New appointment wizard: 1 Type & subject · 2 Customer & contacts ·
	// 3 64 Network team · 4 Date & time · 5 Review
	// =====================================================================
	nwSlot() { const n = this.nw; return n.editSlot === 2 && n.s2 ? n.s2 : n.s1; }

	// =====================================================================
	// New Appointment — approved screen 1b (3 steps)
	//   1 Type & Customer · 2 Date, Time & Location · 3 Review
	//   Drawn into #apl-new-view. Clicks use data-n2 (bound in bindNew2).
	// =====================================================================
	n2Init() {
		const s1 = this.firstSlot();
		const ro = frappe.route_options || {};
		let draft = null;
		try { draft = JSON.parse(localStorage.getItem("apl_nw_draft") || "null"); } catch (e) { draft = null; }
		const n = {
			v2: true, step: 1, mode: "Physical", type: "Sales Visit", otherType: "", subject: "",
			ptype: "Customer", customer: "", plabel: "", contacts: [], call: "", reps: [],
			s1: { date: s1.date, from: s1.from, dur: Number(s1.dur) || 60 }, s2: null, editSlot: 1,
			loc: "Customer site", addr: "", notes: "", ctOpen: false, pkOpen: false, pkQ: "",
		};
		// opened from a call / another page with frappe.route_options
		if (ro.from_call || ro.customer || ro.prospect || ro.lead) {
			frappe.route_options = null;
			n.call = ro.from_call || "";
			n.subject = ro.subject || "";
			n.notes = ro.notes || "";
			const pt = ro.customer ? "Customer" : ro.prospect ? "Prospect" : ro.lead ? "Lead" : "";
			if (pt) {
				this.nw = n;
				this.n2PickParty(pt, ro.customer || ro.prospect || ro.lead, ro.contacts || (ro.contact ? [ro.contact] : []));
			}
			return n;
		}
		if (draft && draft.v2) {
			frappe.show_alert({ message: "Your draft was opened — Cancel clears it", indicator: "blue" }, 4);
			return Object.assign(n, draft, { ctOpen: false, pkOpen: false });
		}
		return n;
	}

	renderNew() {
		// opened from a call (or another page) with frappe.route_options: start a fresh form filled from it
		const ro = frappe.route_options || {};
		if (ro.from_call || ro.customer || ro.prospect || ro.lead) this.nw = null;
		if (!this.nw || !this.nw.v2) this.nw = this.n2Init();
		const n = this.nw, esc = frappe.utils.escape_html, today = frappe.datetime.get_today();
		const P = this.n2Party();
		const typeName = n.type === "Other" ? ((n.otherType || "").trim() || "Other") : n.type;
		const ctNames = (P.contacts || []).filter((c) => (n.contacts || []).indexOf(c.value) >= 0).map((c) => c.label);
		const reps = n.reps || [];
		const repName = reps.length ? aplRep(reps[0]) : "";
		const support = n.type === "Support Visit";
		const s = this.nwSlot();
		const v = this.n2Check();
		const warn = this.n2Warn();
		const pc = this.avCol(P.label || n.customer || "New");
		const dd = new Date(n.s1.date + "T00:00:00");
		const to = this.addMin(n.s1.from, n.s1.dur);
		const fmtSlot = (x) => `${this.avFmt(x.date, { weekday: "short", day: "2-digit", month: "short" })}, ${x.from}–${this.addMin(x.from, x.dur)}`;
		const IN = "height:44px;box-sizing:border-box;border:1px solid #dde2f3;border-radius:10px;padding:0 12px;font-size:14px;color:#161a33;outline:none;width:100%;background:#fff;font-family:inherit";
		const LAB = "font-size:12px;font-weight:600;color:#4b5270";
		const REQ = `<span style="color:#dc2626"> *</span>`;
		const big = (on) => `text-align:left;padding:12px 14px;border-radius:12px;color:#161a33;cursor:pointer;font-family:inherit;${on ? "border:1.5px solid #2f4de0;background:#f5f7ff;box-shadow:0 0 0 3px rgba(47,77,224,.10)" : "border:1px solid #dde2f3;background:#fff"}`;
		const secHead = (no, t, sub, mb) => `<div style="display:flex;align-items:center;gap:10px;margin-bottom:${mb || 12}px"><span style="width:24px;height:24px;border-radius:7px;background:#eef2ff;color:#2f4de0;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;flex-shrink:0">${no}</span><span style="font-size:14px;font-weight:700;color:#161a33">${t}</span><span style="font-size:12px;color:#8a90ad">${sub}</span></div>`;
		const avc = (name, size) => { const c = this.avCol(name); return `width:${size}px;height:${size}px;border-radius:50%;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:${size > 26 ? 10 : 9}px;font-weight:700;background:${c[0]};color:${c[1]}`; };
		const STEPS = [["Type & Customer", "Who and why"], ["Date, Time & Location", "Who, when and where"], ["Review", "Confirm and save"]];

		// ---------- step bodies
		let body = "";
		if (n.step === 1) {
			const NT = [["Sales Visit", "Meet to understand needs"], ["Product Demo", "Show the solution"], ["Follow-up Meeting", "Continue a discussion"], ["Support Visit", "Service or issue at site"], ["Other", "Type your own purpose"]];
			const MODES = [["Physical", "Meet at the customer’s office or ours. Needs a location."], ["Virtual", "Online call. Needs a platform and meeting link."]];
			const ctList = (P.contacts || []).map((c) => {
				const on = (n.contacts || []).indexOf(c.value) >= 0;
				return `<div data-n2="ct" data-v="${esc(c.value)}" style="display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:8px;cursor:pointer;background:${on ? "#f1f4ff" : "transparent"}">
					<span style="width:18px;height:18px;flex-shrink:0;border-radius:5px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:#fff;border:1.5px solid ${on ? "#2f4de0" : "#c3c9de"};background:${on ? "#2f4de0" : "#fff"}">${on ? "✓" : ""}</span>
					<div style="flex:1;min-width:0"><b style="display:block;font-size:13px">${esc(c.label)}</b><span style="font-size:11.5px;color:#6b7190">${esc([c.designation, c.phone || c.email].filter(Boolean).join(" · "))}</span></div>
					${on && n.contacts[0] === c.value ? `<span style="font-size:10.5px;font-weight:700;color:#047857;background:#ecfdf5;border-radius:999px;padding:2px 8px">Main</span>` : ""}</div>`;
			}).join("");
			const calls = P.calls || [];
			body = `
			<div style="display:flex;flex-direction:column;gap:24px">
				<label style="display:flex;flex-direction:column;gap:6px;margin:0"><span style="${LAB}">Subject${REQ}</span><input data-n2f="subject" value="${esc(n.subject)}" placeholder="What the meeting is about" maxlength="140" style="${IN}"></label>
				<div>${secHead(1, "Appointment type", "How you will meet")}
					<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px">${MODES.map(([m, d]) => `<button type="button" data-n2="mode" data-v="${m}" style="${big(n.mode === m)}"><b style="display:block;font-size:14px">${m}</b><span style="display:block;font-size:12px;color:#5b6180;margin-top:2px">${d}</span></button>`).join("")}</div></div>
				<div>${secHead(2, "Purpose", "Sales or support visit")}
					<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px">${NT.map(([t, d]) => `<button type="button" data-n2="type" data-v="${esc(t)}" style="${big(n.type === t)}"><span style="display:block;width:28px;height:6px;border-radius:3px;background:${this.avTy(t)[1]}"></span><b style="display:block;font-size:14px;margin-top:8px">${esc(t)}</b><span style="display:block;font-size:12px;color:#5b6180;margin-top:2px">${d}</span></button>`).join("")}</div>
					${n.type === "Other" ? `<label style="display:flex;flex-direction:column;gap:6px;margin:12px 0 0;max-width:420px"><span style="${LAB}">Other purpose${REQ}</span><input data-n2f="otherType" value="${esc(n.otherType)}" placeholder="e.g. Site survey, Contract renewal talk" style="${IN}"></label>` : ""}
				</div>
				<div>${secHead(3, "Customer &amp; contact", "Who you are meeting")}
					<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px">
						<label style="display:flex;flex-direction:column;gap:6px;margin:0"><span style="${LAB}">Related to${REQ}</span><select data-n2f="ptype" style="${IN}">${["Customer", "Prospect", "Lead"].map((x) => `<option ${n.ptype === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>
						<div style="display:flex;flex-direction:column;gap:6px;position:relative;min-width:0"><span style="${LAB}">${esc(n.ptype)}${REQ}</span>
							<div style="position:relative"><input id="apl-n2-ps" value="${esc(n.customer ? P.label || n.customer : "")}" placeholder="Search ${esc(n.ptype.toLowerCase())}…" autocomplete="off" style="${IN};padding-right:34px">
								${n.customer ? `<button type="button" data-n2="clearparty" aria-label="Clear" style="position:absolute;right:8px;top:10px;width:24px;height:24px;border:none;border-radius:6px;background:#f1f3f9;color:#5b6180;cursor:pointer">×</button>` : ""}
								<div id="apl-n2-pl" hidden style="position:absolute;left:0;right:0;top:calc(100% + 6px);z-index:30;background:#fff;border:1px solid #dde2f3;border-radius:12px;box-shadow:0 14px 32px rgba(15,23,42,.14);padding:6px;max-height:300px;overflow-y:auto"></div></div></div>
						<div style="display:flex;flex-direction:column;gap:6px;position:relative;min-width:0" class="apl-n2-ctw"><span style="${LAB}">Contact persons${(P.contacts || []).length ? REQ : ""}<span style="font-weight:500;color:#8a90ad"> (one or more)</span></span>
							<button type="button" data-n2="ctopen" style="${IN};display:flex;align-items:center;gap:8px;text-align:left;cursor:pointer;border-color:${n.ctOpen ? "#2f4de0" : "#dde2f3"}"><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:${ctNames.length ? "#161a33" : "#8a90ad"}">${esc(ctNames.length ? ctNames.join(", ") : "Select contacts…")}</span><span style="color:#8a90ad;font-size:12px">▾</span></button>
							${n.ctOpen ? `<div style="position:absolute;left:0;right:0;top:100%;margin-top:6px;background:#fff;border:1px solid #dde2f3;border-radius:12px;box-shadow:0 12px 30px rgba(22,26,51,.14);padding:6px;z-index:20">
								${ctList || `<div style="padding:10px;font-size:12.5px;color:#92400e">${n.customer ? "No contacts for this " + esc(n.ptype.toLowerCase()) : "Choose the " + esc(n.ptype) + " first"}</div>`}
								<div style="display:flex;justify-content:flex-end;padding:6px 4px 2px;border-top:1px solid #f1f3f9;margin-top:4px"><button type="button" data-n2="ctopen" style="height:30px;padding:0 14px;border-radius:8px;border:none;background:#2f4de0;color:#fff;font-size:12px;font-weight:700;cursor:pointer">Done</button></div></div>` : ""}
						</div>
					</div>
					${calls.length ? `<div style="margin-top:14px;display:flex;flex-wrap:wrap;align-items:center;gap:8px"><span style="${LAB}">Link a call (optional)</span>
						${[{ name: "", subject: "None" }].concat(calls).map((c) => { const on = (n.call || "") === c.name; return `<button type="button" data-n2="call" data-v="${esc(c.name)}" title="${esc(c.subject || "")}" style="height:30px;padding:0 12px;border-radius:999px;font-size:12px;font-weight:600;cursor:pointer;${on ? "border:1.5px solid #2f4de0;background:#eef2ff;color:#2f4de0" : "border:1px solid #dde2f3;background:#fff;color:#4b5270"}">${esc(c.name || "None")}</button>`; }).join("")}</div>` : ""}
				</div>
			</div>`;
		} else if (n.step === 2) {
			body = this.n2Step2(n, s, v, { IN, LAB, REQ, big, secHead, avc });
		} else {
			const tyc = this.avTy(n.type);
			const avail = n.s2 ? (v.anyFree ? ["2 slots · confirm later", "#d9f7ea", "#065f46"] : ["No free slot", "#ffe4e6", "#be123c"])
				: !v.slots[0].ok ? ["Time not available", "#ffe4e6", "#be123c"] : reps.length ? ["Slot is free", "#d9f7ea", "#065f46"] : ["Assign person later", "#fff1d6", "#b45309"];
			const durText = n.s1.dur >= 60 ? `${n.s1.dur / 60} ${n.s1.dur === 60 ? "hour" : "hours"}` : `${n.s1.dur} min`;
			const row = (k, val, go, last) => `<div style="display:grid;grid-template-columns:130px minmax(0,1fr) auto;gap:14px;align-items:start;padding:12px 0;${last ? "" : "border-bottom:1px solid #f1f3f8"}"><span style="font-size:12px;color:#6b7190;padding-top:1px">${k}</span><div style="min-width:0;font-size:13.5px;color:#161a33;line-height:1.5">${val}</div><button type="button" data-n2="go" data-v="${go}" style="border:none;background:transparent;padding:0;color:#2f4de0;font-size:12px;font-weight:700;cursor:pointer">Edit</button></div>`;
			const main = (P.contacts || []).find((c) => c.value === (n.contacts || [])[0]) || {};
			body = `
			<div style="display:flex;flex-direction:column;gap:14px">
				<div style="display:flex;align-items:stretch;border:1px solid #dde2f3;border-radius:14px;overflow:hidden;background:#fff">
					<div style="width:104px;flex-shrink:0;background:#2f4de0;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:14px 0"><span style="font-size:11px;font-weight:700;letter-spacing:1px;color:#c9d3ff">${dd.toLocaleDateString("en-GB", { month: "short" }).toUpperCase()} ${n.s1.date.slice(0, 4)}</span><span style="font-family:Syne,sans-serif;font-size:36px;font-weight:800;line-height:1.05">${dd.getDate()}</span><span style="font-size:12px;font-weight:600;color:#dfe5ff">${dd.toLocaleDateString("en-GB", { weekday: "long" })}</span></div>
					<div style="flex-grow:1;min-width:0;padding:16px 20px;display:flex;flex-direction:column;gap:6px">
						<span style="display:flex;flex-wrap:wrap;gap:8px"><span style="border-radius:5px;padding:1px 8px;font-size:11px;font-weight:700;background:${tyc[0]};color:${tyc[1]}">${esc(n.mode)} · ${esc(typeName)}</span><span style="border-radius:5px;padding:1px 8px;font-size:11px;font-weight:700;background:${avail[1]};color:${avail[2]}">${avail[0]}</span></span>
						<span style="font-size:18px;font-weight:700;color:#161a33;line-height:1.35">${esc(n.subject || "—")}</span>
						<span style="font-size:13px;color:#4b5270"><b style="color:#161a33">${esc(n.s1.from)} – ${esc(to)}</b> · ${durText} · ${esc(P.label || n.customer)}</span>
						${n.s2 ? `<span style="font-size:12px;color:#92400e;background:#fffaf0;border:1px solid #f6d9a8;border-radius:8px;padding:6px 10px">2 slots offered — Option 1: ${esc(fmtSlot(n.s1))} · Option 2: ${esc(fmtSlot(n.s2))}. Confirm one on the appointment page.</span>` : ""}
					</div>
					<div style="display:flex;flex-direction:column;gap:10px;padding:16px 18px 0 0;align-items:flex-end"><button type="button" data-n2="go" data-v="1" style="border:none;background:transparent;padding:0;color:#2f4de0;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap">Edit subject</button><button type="button" data-n2="go" data-v="2" style="border:none;background:transparent;padding:0;color:#2f4de0;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap">Change time</button></div>
				</div>
				<div style="background:#fff;border:1px solid #dde2f3;border-radius:12px;padding:4px 18px">
					${row(esc(n.ptype), `<b>${esc(P.label || n.customer)}</b> <span style="color:#8a90ad">· ${esc(n.ptype)}</span>`, 1)}
					${row("Contacts", `<b>${esc(ctNames.join(", ") || "—")}</b>${main.phone ? `<span style="display:block;font-size:12px;color:#6b7190">Main contact · ${esc(main.phone)}</span>` : ""}`, 1)}
					${row("From our side", `<b style="display:block;font-size:14px;color:${reps.length ? "#161a33" : "#b45309"}">${esc(repName || "Not assigned")}</b>${reps.length > 1 ? `<span style="display:block;font-size:12px;color:#6b7190">Also joining: ${esc(reps.slice(1).map(aplRep).join(", "))}</span>` : ""}`, 2)}
					${row("Location", `<b>${esc(n.loc)}</b><span style="display:block;font-size:12px;color:#6b7190">${esc(n.addr)}</span>`, 2)}
					${row("Linked call", n.call ? `<span style="background:#e8edff;color:#2f4de0;border-radius:6px;padding:2px 7px;font-size:11px;font-weight:700">${esc(n.call)}</span>` : `<span style="color:#8a90ad">None</span>`, 1, true)}
				</div>
				<label style="display:flex;flex-direction:column;gap:8px;background:#fff;border:1px solid #dde2f3;border-radius:12px;padding:14px 18px;margin:0"><span style="font-size:13px;font-weight:700;color:#161a33">Description<span style="font-weight:500;font-size:12px;color:#8a90ad"> (optional)</span></span>
					<textarea data-n2f="notes" placeholder="Agenda, what the customer asked for, anything the team should know…" style="height:84px;box-sizing:border-box;border:1px solid #dde2f3;border-radius:10px;padding:10px 12px;font-size:14px;color:#161a33;outline:none;width:100%;background:#fff;font-family:inherit;resize:vertical">${esc(n.notes)}</textarea></label>
				<div style="display:flex;align-items:center;gap:12px;padding:12px 16px;border-radius:12px;background:#f5f7ff;border:1px solid #dfe5fb"><span style="width:30px;height:30px;border-radius:8px;background:#2f4de0;color:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5l10 -10"></path></svg></span>
					<span style="font-size:12.5px;color:#2a3050;line-height:1.5">The appointment is created for ${esc(P.label || n.customer || "the customer")}${reps.length ? ` and added to ${esc(repName)}'s calendar` : " as Scheduled with no person yet — assign one on the appointment page"}${n.call ? ` · linked to call ${esc(n.call)}` : ""}.</span></div>
			</div>`;
		}

		const side = this.n2Side();

		this.avEnsureStyle();
		this.$content.find("#apl-new-view").html(`
		<div class="apv" style="margin:-18px -22px -28px;min-height:100vh;display:flex;flex-direction:column;background:#f8f9fe">
			<div style="background:#fff;padding:18px clamp(16px,3vw,36px);border-bottom:1px solid #dde2f3;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between">
				<div style="display:flex;align-items:center;gap:14px">
					<div style="width:44px;height:44px;border-radius:12px;background:#2f4de0;display:flex;align-items:center;justify-content:center"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="16" rx="2"></rect><path d="M16 3v4M8 3v4M4 11h16M12 14v4M10 16h4"></path></svg></div>
					<div><div style="font-family:Syne,sans-serif;font-size:22px;font-weight:700">New Appointment</div>
						<div style="font-size:13px;color:#5b6180">CRM <span style="color:#b3b9d1">/</span> <a href="#" data-n2="cancel" style="color:#5b6180;text-decoration:none">Appointments</a> <span style="color:#b3b9d1">/</span> <b style="color:#161a33">New</b></div></div>
				</div>
				<div style="display:flex;align-items:center;gap:10px">
					<button type="button" data-n2="cancel" style="height:40px;padding:0 14px;border-radius:10px;border:none;background:transparent;color:#5b6180;font-size:14px;font-weight:600;display:flex;align-items:center;gap:6px;cursor:pointer"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M15 6l-6 6l6 6"></path></svg>Cancel</button>
					<button type="button" data-n2="draft" style="height:40px;padding:0 16px;border-radius:10px;border:1px solid #cfd5ec;background:#fff;color:#2a3050;font-size:14px;font-weight:600;cursor:pointer">Save as draft</button>
				</div>
			</div>
			<div style="padding:18px clamp(16px,3vw,36px) 28px;display:flex;flex-direction:column;gap:16px">
				<div style="background:#fff;border:1px solid #dde2f3;border-radius:16px;padding:18px 22px;display:flex;flex-wrap:wrap;align-items:center;gap:16px">
					<div style="width:52px;height:52px;border-radius:14px;background:${n.customer ? pc[1] : "#c3c9de"};color:#fff;display:flex;align-items:center;justify-content:center;font-family:Syne,sans-serif;font-size:19px;font-weight:700;flex-shrink:0">${n.customer ? esc(this.ini(P.label || n.customer)) : "+"}</div>
					<div style="flex:1 1 400px;min-width:0">
						<div style="font-size:11px;font-weight:700;letter-spacing:.6px;color:#8a90ad">${n.call ? "NEW APPOINTMENT FROM CALL" : "NEW APPOINTMENT"}</div>
						<div style="font-family:Syne,sans-serif;font-size:20px;font-weight:700;color:#161a33;margin-top:3px">${esc(n.customer ? P.label || n.customer : "Choose a customer")}</div>
						<div style="display:flex;flex-wrap:wrap;gap:16px;margin-top:3px;font-size:13px;color:#5b6180"><span>${esc(typeName)}</span><span>${esc(ctNames.length ? (ctNames.length > 1 ? "Contacts: " : "Contact: ") + ctNames.join(", ") : "No contact yet")}</span><span>Sales person: ${esc(repName || "Not assigned")}</span><span style="color:#2f4de0;font-weight:600">${esc(n.call ? "From call " + n.call : "No linked call")}</span></div>
					</div>
					<span style="background:#eef2ff;color:#2f4de0;border-radius:999px;padding:4px 12px;font-size:12px;font-weight:700">New</span>
				</div>
				<div style="background:#fff;border:1px solid #dde2f3;border-radius:14px;padding:16px 20px"><div style="display:flex;align-items:flex-start">
					${STEPS.map(([l, sub], i) => {
			const k = i + 1, done = n.step > k, cur = n.step === k;
			return `<button type="button" ${k < n.step ? `data-n2="go" data-v="${k}"` : ""} style="flex:1;display:flex;flex-direction:column;align-items:center;position:relative;min-width:0;border:none;background:transparent;padding:0;cursor:${k < n.step ? "pointer" : "default"}">
							${i ? `<span style="position:absolute;top:14px;right:50%;width:100%;height:2px;background:${k <= n.step ? "#10b981" : "#e3e7f3"}"></span>` : ""}
							<span style="position:relative;z-index:1;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;box-sizing:border-box;${done ? "background:#10b981;color:#fff;border:2px solid #10b981" : cur ? "background:#fff;color:#2f4de0;border:2px solid #2f4de0;box-shadow:0 0 0 4px rgba(47,77,224,.12)" : "background:#fff;color:#9aa1bd;border:2px solid #e3e7f3"}">${done ? "✓" : k}</span>
							<span style="font-size:13px;margin-top:7px;font-weight:${cur ? 700 : 600};color:${cur ? "#161a33" : done ? "#2a3050" : "#8a90ad"}">${l}</span><span style="font-size:11px;color:#8a90ad;margin-top:2px">${sub}</span></button>`;
		}).join("")}
				</div></div>
				<div style="display:flex;flex-wrap:wrap;gap:16px;align-items:stretch">
					<div style="flex:999 1 640px;min-width:0;background:#fff;border:1px solid #dde2f3;border-radius:14px;display:flex;flex-direction:column">
						<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:18px 22px;border-bottom:1px solid #eef1fb">
							<div><div style="font-family:Syne,sans-serif;font-size:17px;font-weight:700">${["Type & Customer", "Date, Time & Location", "Review & Confirm"][n.step - 1]}</div>
								<div style="font-size:13px;color:#5b6180;margin-top:2px">${["Pick the subject, visit type and who you are meeting.", "Who from our side joins, a free time and where you will meet.", "Add a description and check everything before saving."][n.step - 1]}</div></div>
							<span style="background:#eef2ff;color:#2f4de0;border-radius:999px;padding:4px 12px;font-size:12px;font-weight:700;white-space:nowrap">Step ${n.step} of 3</span>
						</div>
						<div style="padding:20px 22px;min-height:500px;flex-grow:1">${body}</div>
						<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:14px 22px;border-top:1px solid #eef1fb;background:#fbfcff;border-radius:0 0 14px 14px">
							<button type="button" data-n2="back" style="height:40px;padding:0 16px;border-radius:10px;border:1px solid #cfd5ec;background:#fff;color:#2a3050;font-size:14px;font-weight:600;cursor:pointer;${n.step > 1 ? "" : "visibility:hidden"}">Back</button>
							<span style="display:flex;align-items:center;gap:12px"><span class="apl-n2-warn" style="font-size:12px;color:#be123c;font-weight:600">${esc(warn)}</span>
								<button type="button" data-n2="next" style="height:40px;padding:0 18px;border-radius:10px;border:none;background:#2f4de0;color:#fff;font-size:14px;font-weight:600;display:flex;align-items:center;gap:6px;cursor:pointer">${n.step === 3 ? "Confirm Appointment" : "Next"}<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 6l6 6l-6 6"></path></svg></button></span>
						</div>
					</div>
					${side}
				</div>
			</div>
		</div>`);
	}

	// right side: summary tiles, checklist, the visiting person's day
	n2Side() {
		const n = this.nw, esc = frappe.utils.escape_html, P = this.n2Party();
		const reps = n.reps || [], repName = reps.length ? aplRep(reps[0]) : "";
		const typeName = n.type === "Other" ? ((n.otherType || "").trim() || "Other") : n.type;
		const support = n.type === "Support Visit", v = this.n2Check();
		const dd = new Date(n.s1.date + "T00:00:00");
		const repDay = reps.length ? (this.dayBusy(n.s1.date) || []).filter((b) => b.user === reps[0]).sort((a, b) => (a.from < b.from ? -1 : 1)) : [];
		const dot = (ok) => `width:20px;height:20px;border-radius:50%;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;${ok ? "background:#10b981;color:#fff" : "background:#f1f3f9;color:#9aa1bd"}`;
		const checks = [
			["Type chosen", true],
			["Customer & contacts", !!n.customer && (!(P.contacts || []).length || !!(n.contacts || []).length)],
			["Subject added", !!(n.subject || "").trim()],
			[reps.length ? "Attendee assigned" : "Attendee — assign later", !!reps.length],
			[n.s2 ? "At least one slot free" : "Free slot picked", n.step > 1 && v.anyFree && !v.anyPast],
			["Location added", n.step > 1 && !!(n.addr || "").trim()],
		];
		const whenShort = n.s2 ? "2 slots offered" : `${dd.toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}, ${n.s1.from}`;
		const repLabel = support ? "Engineer visiting" : "Sales person visiting";
		return `
			<div id="apl-n2-side" style="flex:1 1 360px;max-width:100%;min-width:0;display:flex;flex-direction:column;gap:16px">
				<div style="background:#fff;border:1px solid #dde2f3;border-radius:14px;padding:18px 20px">
					<div style="font-family:Syne,sans-serif;font-size:15px;font-weight:700;margin-bottom:12px">Appointment summary</div>
					<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
						<div style="background:#eef2ff;border-radius:10px;padding:10px 12px"><div style="font-size:11px;color:#4338ca">Type</div><div style="font-size:14px;font-weight:700;color:#1d2b86;margin-top:3px">${esc(n.mode)} · ${esc(typeName)}</div></div>
						<div style="background:#fff0e2;border-radius:10px;padding:10px 12px"><div style="font-size:11px;color:#c2410c">When</div><div style="font-size:14px;font-weight:700;color:#7c2d12;margin-top:3px">${esc(whenShort)}</div></div>
						<div style="background:#e6f6f4;border-radius:10px;padding:10px 12px"><div style="font-size:11px;color:#0f766e">Where</div><div style="font-size:14px;font-weight:700;color:#115e59;margin-top:3px">${esc(n.loc)}</div></div>
						<div style="border-radius:10px;padding:10px 12px;background:${reps.length ? "#e3f7ee" : "#fff1d6"}"><div style="font-size:11px;color:${reps.length ? "#047857" : "#b45309"}">${repLabel}</div><div style="font-size:14px;font-weight:700;margin-top:3px;color:${reps.length ? "#065f46" : "#92400e"}">${esc(repName || "Not assigned")}${reps.length > 1 ? ` +${reps.length - 1}` : ""}</div></div>
					</div>
				</div>
				<div style="background:#fff;border:1px solid #dde2f3;border-radius:14px;padding:18px 20px">
					<div style="font-family:Syne,sans-serif;font-size:15px;font-weight:700;margin-bottom:10px">Checklist</div>
					${checks.map(([l, ok]) => `<div style="display:flex;align-items:center;gap:10px;padding:6px 0;font-size:13px"><span style="${dot(ok)}">${ok ? "✓" : ""}</span><span style="color:${ok ? "#161a33" : "#8a90ad"}">${esc(l)}</span></div>`).join("")}
				</div>
				${reps.length ? `<div style="background:#fff;border:1px solid #dde2f3;border-radius:14px;padding:18px 20px">
					<div style="font-family:Syne,sans-serif;font-size:15px;font-weight:700;margin-bottom:10px">${esc(repName)}'s day</div>
					${repDay.map((x) => `<div style="display:flex;align-items:center;gap:10px;padding:6px 0;font-size:13px"><span style="background:#f1f3f9;color:#4b5270;border-radius:6px;padding:2px 7px;font-size:11px;font-weight:700;white-space:nowrap">${esc(x.from)}–${esc(x.to)}</span><b style="flex-grow:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(x.customer)}</b></div>`).join("") || `<div style="font-size:12px;color:#8a90ad">No other appointments that day</div>`}
				</div>` : ""}
			</div>`;

	}

	// ---- step 2: who joins, date & time with who-is-free timeline, location
	n2Step2(n, s, v, ui) {
		const esc = frappe.utils.escape_html, { IN, LAB, REQ, big, secHead, avc } = ui;
		const reps = n.reps || [];
		const today = frappe.datetime.get_today();
		// people picker grouped by team
		const wk = this.weekOf(s.date), wkList = this.rangeBusy(wk[0], wk[6]) || [];
		const people = APL_PEOPLE.length ? APL_PEOPLE : APL_REPS.map((u) => ({ user: u, name: aplRep(u), team: "Team", designation: "" }));
		const q = (n.pkQ || "").trim().toLowerCase();
		const groups = {};
		people.filter((p) => !q || `${p.name} ${p.designation} ${p.team}`.toLowerCase().includes(q)).forEach((p) => { (groups[p.team || "Other"] = groups[p.team || "Other"] || []).push(p); });
		const pk = n.pkOpen ? `
			<div style="position:absolute;left:0;right:0;top:100%;margin-top:6px;background:#fff;border:1px solid #dde2f3;border-radius:12px;box-shadow:0 14px 34px rgba(22,26,51,.16);padding:8px;z-index:25;max-height:360px;overflow-y:auto">
				<input id="apl-n2-pkq" value="${esc(n.pkQ || "")}" placeholder="Search people or teams…" autocomplete="off" style="height:38px;width:100%;box-sizing:border-box;border:1px solid #dde2f3;border-radius:8px;padding:0 12px;font-size:13px;outline:none;margin-bottom:6px;font-family:inherit">
				${Object.keys(groups).map((g) => {
			const ppl = groups[g], allOn = ppl.every((p) => reps.indexOf(p.user) >= 0);
			return `<div style="display:flex;align-items:center;justify-content:space-between;padding:8px 8px 4px"><span style="font-size:10.5px;font-weight:700;letter-spacing:.6px;color:#8a90ad">${esc(g.toUpperCase())}</span><button type="button" data-n2="team" data-v="${esc(g)}" style="border:none;background:transparent;color:#2f4de0;font-size:11.5px;font-weight:700;cursor:pointer;padding:0">${allOn ? "Clear team" : "Select team"}</button></div>
						${ppl.map((p) => {
				const on = reps.indexOf(p.user) >= 0, nb = wkList.filter((b) => b.user === p.user).length;
				return `<div data-n2="pp" data-v="${esc(p.user)}" style="display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:8px;cursor:pointer;background:${on ? "#f1f4ff" : "transparent"}">
								<span style="width:18px;height:18px;flex-shrink:0;border-radius:5px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:#fff;border:1.5px solid ${on ? "#2f4de0" : "#c3c9de"};background:${on ? "#2f4de0" : "#fff"}">${on ? "✓" : ""}</span>
								<span style="${avc(p.name, 28)}">${esc(this.ini(p.name))}</span>
								<div style="flex:1;min-width:0"><b style="display:block;font-size:13px">${esc(p.name)}</b><span style="font-size:11.5px;color:#6b7190">${esc(p.designation || "")}</span></div>
								<span style="font-size:11.5px;font-weight:600;white-space:nowrap;color:${nb ? "#b45309" : "#047857"}">${nb ? `${nb} booking${nb === 1 ? "" : "s"} this week` : "Free this week"}</span></div>`;
			}).join("")}`;
		}).join("") || `<div style="padding:10px;font-size:12.5px;color:#8a90ad">Nobody matches</div>`}
				<div style="display:flex;justify-content:flex-end;padding:8px 4px 2px;border-top:1px solid #f1f3f9;margin-top:6px"><button type="button" data-n2="pkopen" style="height:30px;padding:0 14px;border-radius:8px;border:none;background:#2f4de0;color:#fff;font-size:12px;font-weight:700;cursor:pointer">Done</button></div>
			</div>` : "";

		// timeline 08:00–19:00
		const R0 = 480, R1 = 1140, SPAN = R1 - R0, pc = (m) => `${(((Math.max(R0, Math.min(R1, m)) - R0) / SPAN) * 100).toFixed(3)}%`;
		const mins = (t) => this.avMin(t);
		const wd = String(new Date(s.date + "T00:00:00").getDay());
		const work = (APL_SET.hours[wd] || []).map(([a, b]) => [mins(a), mins(b)]).sort((a, b) => a[0] - b[0]);
		const offs = [];
		let cur = R0;
		work.forEach(([a, b]) => { if (a > cur) offs.push([cur, a]); cur = Math.max(cur, b); });
		if (cur < R1) offs.push([cur, R1]);
		const dayList = this.dayBusy(s.date) || [];
		const from = mins(s.from), dur = Number(s.dur);
		const hours = [];
		for (let h = 8; h <= 18; h++) hours.push(h);
		const hourHead = hours.map((h) => `<span style="position:absolute;left:${pc(h * 60)};top:6px;font-size:10px;color:#8a90ad;transform:translateX(-50%)">${String(h).padStart(2, "0")}</span>`).join("");
		const lane = (user) => {
			const busy = dayList.filter((b) => b.user === user);
			const cells = [];
			for (let m = R0; m < R1; m += 30) cells.push(`<button type="button" data-n2="cell" data-v="${this.addMin("00:00", m)}" title="Start at ${this.addMin("00:00", m)}" style="position:absolute;top:0;bottom:0;left:${pc(m)};width:${(30 / SPAN * 100).toFixed(3)}%;border:none;background:transparent;padding:0;cursor:pointer"></button>`);
			return `<div style="position:relative;height:40px;background:#fff">
				${offs.map(([a, b]) => `<span style="position:absolute;top:0;bottom:0;left:${pc(a)};width:calc(${pc(b)} - ${pc(a)});background:repeating-linear-gradient(135deg,#f8f9fc,#f8f9fc 4px,#eef0f6 4px,#eef0f6 8px)"></span>`).join("")}
				${cells.join("")}
				<span style="position:absolute;top:3px;bottom:3px;left:${pc(from)};width:calc(${pc(from + dur)} - ${pc(from)});background:rgba(47,77,224,.14);border:2px solid #2f4de0;border-radius:6px;box-sizing:border-box;pointer-events:none"></span>
				${busy.map((b) => `<span title="${esc(b.customer + " · " + b.from + "–" + b.to)}" style="position:absolute;top:8px;bottom:8px;left:${pc(mins(b.from))};width:calc(${pc(mins(b.to) || mins(b.from) + 30)} - ${pc(mins(b.from))});padding:2px 6px;border-radius:6px;background:#ffedd5;border:1px solid #fdba74;color:#9a3412;font-size:10.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-sizing:border-box;pointer-events:none">${esc(b.customer)}</span>`).join("")}
			</div>`;
		};
		const st = v.slots[(n.editSlot === 2 && n.s2) ? 1 : 0];
		const dLong = this.avFmt(s.date, { weekday: "short", day: "2-digit", month: "short" });
		const stText = st.past ? `${dLong} · ${s.from} – ${this.addMin(s.from, dur)} · this time has passed`
			: st.busy.length ? `${dLong} · ${s.from} – ${this.addMin(s.from, dur)} · ${st.busy.map((b) => aplRep(b.u)).join(", ")} busy`
				: !reps.length ? `${dLong} · ${s.from} – ${this.addMin(s.from, dur)} · add people in step 1 to check who is free`
					: `${dLong} · ${s.from} – ${this.addMin(s.from, dur)} · ${reps.length > 1 ? "everyone is free" : aplRep(reps[0]) + " is free"}`;
		const stCol = st.past || st.busy.length ? ["#fff1f2", "#be123c"] : !reps.length ? ["#fffbeb", "#92400e"] : ["#ecfdf5", "#047857"];
		const durOpts = [[30, "30 min"], [60, "1 hour"], [90, "1½ hours"], [120, "2 hours"], [180, "3 hours"]];
		if (!durOpts.some((d) => d[0] === dur)) durOpts.push([dur, `${dur} min`]);
		const slotTabs = n.s2 ? `<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px">${[n.s1, n.s2].map((x, i) => {
			const on = (n.editSlot || 1) === i + 1, info = v.slots[i];
			const t = info.past ? "Time has passed" : info.busy.length ? `${info.busy.map((b) => aplRep(b.u)).join(", ")} busy` : reps.length ? (reps.length > 1 ? "Everyone is free" : `${aplRep(reps[0])} is free`) : "No one from our side yet";
			return `<div style="flex:1 1 220px;display:flex;align-items:center;gap:8px;padding:10px 12px;border-radius:12px;${on ? "border:1.5px solid #2f4de0;background:#f5f7ff;box-shadow:0 0 0 3px rgba(47,77,224,.10)" : "border:1px solid #dde2f3;background:#fff"}">
				<button type="button" data-n2="slot" data-v="${i + 1}" style="flex-grow:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:2px;border:none;background:transparent;padding:0;text-align:left;cursor:pointer"><span style="font-size:10px;font-weight:700;letter-spacing:.6px;color:#8a90ad">OPTION ${i + 1}</span><b style="font-size:13px;color:#161a33">${esc(this.avFmt(x.date, { weekday: "short", day: "2-digit", month: "short" }))}, ${esc(x.from)}–${esc(this.addMin(x.from, x.dur))}</b><span style="font-size:11px;font-weight:600;color:${!info.ok ? "#be123c" : reps.length ? "#047857" : "#b45309"}">${esc(t)}</span></button>
				${i === 1 ? `<button type="button" data-n2="rm2" aria-label="Remove second time" style="width:26px;height:26px;border-radius:7px;border:none;background:transparent;color:#9aa1bd;padding:0;font-size:15px;cursor:pointer">×</button>` : ""}</div>`;
		}).join("")}</div>` : "";
		const LOCS = (n.mode === "Virtual" ? [["Online", "Teams / Meet link"]] : [["Customer site", "Visit at their address"], ["Our office", "Customer comes to us"], ["Other", "Another place · type the address"]]);
		return `
		<div style="display:flex;flex-direction:column;gap:22px">
			<div>${secHead(1, "Who will attend", "From our side")}
				<div style="display:flex;flex-direction:column;gap:6px;position:relative" class="apl-n2-pkw">
					<span style="${LAB}">Who from our side joins<span style="font-weight:500;color:#8a90ad"> (optional — anyone in the company)</span></span>
					<div style="min-height:48px;box-sizing:border-box;border:1px solid ${n.pkOpen ? "#2f4de0" : "#dde2f3"};border-radius:10px;padding:7px 10px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:#fff">
						${reps.map((u) => `<span style="display:inline-flex;align-items:center;gap:8px;background:#f5f7ff;border:1px solid #dfe5fb;border-radius:999px;padding:4px 12px 4px 5px;font-size:13px;font-weight:600"><span style="${avc(aplRep(u), 24)}">${esc(this.ini(aplRep(u)))}</span>${esc(aplRep(u))}<span data-n2="pprm" data-v="${esc(u)}" role="button" aria-label="Remove" style="color:#8a90ad;cursor:pointer;font-size:14px;margin-left:2px">×</span></span>`).join("")}
						<button type="button" data-n2="pkopen" style="border:none;background:transparent;color:#2f4de0;font-size:13px;font-weight:700;padding:4px 6px;cursor:pointer">${n.pkOpen ? "Done" : "+ Add"}</button>
					</div>
					${pk}
				</div>
			</div>
			<div>${secHead(2, "Date &amp; time", "Pick when everyone can meet", 14)}
				${slotTabs}
				<div style="display:grid;grid-template-columns:1.3fr 1fr 1fr;gap:14px;margin-bottom:16px">
					<label style="display:flex;flex-direction:column;gap:6px;margin:0"><span style="${LAB}">Date${REQ}</span><input type="date" data-n2s="date" min="${today}" value="${esc(s.date)}" style="${IN}"></label>
					<label style="display:flex;flex-direction:column;gap:6px;margin:0"><span style="${LAB}">Start time${REQ}</span><input type="time" data-n2s="from" step="300" value="${esc(s.from)}" style="${IN}"></label>
					<label style="display:flex;flex-direction:column;gap:6px;margin:0"><span style="${LAB}">Duration</span><select data-n2s="dur" style="${IN}">${durOpts.map(([m, l]) => `<option value="${m}" ${m === dur ? "selected" : ""}>${l}</option>`).join("")}</select></label>
				</div>
				<div style="display:flex;align-items:baseline;gap:8px;margin-bottom:8px"><b style="font-size:13px">${esc(dLong)} · who is free</b><span style="font-size:12px;color:#8a90ad">Click an empty spot to change the time</span></div>
				<div style="border:1px solid #e3e7f1;border-radius:12px;overflow:hidden">
					<div style="display:grid;grid-template-columns:140px minmax(0,1fr);background:#fafbfe;border-bottom:1px solid #eef1f6"><span></span><div style="position:relative;height:26px">${hourHead}</div></div>
					${reps.length ? reps.map((u) => `<div style="display:grid;grid-template-columns:140px minmax(0,1fr);border-bottom:1px solid #f1f3f8">
						<div style="display:flex;align-items:center;gap:8px;padding:0 10px;min-width:0"><span style="${avc(aplRep(u), 24)}">${esc(this.ini(aplRep(u)))}</span><b style="font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(aplRep(u))}</b></div>${lane(u)}</div>`).join("")
				: `<div style="padding:16px;font-size:12.5px;color:#92400e;background:#fffbeb">Add people in step 1 (Who from our side joins) to see if they are free.</div>`}
				</div>
				<div style="margin-top:10px;padding:9px 12px;border-radius:9px;font-size:12px;font-weight:600;background:${stCol[0]};color:${stCol[1]}">${esc(stText)}</div>
				<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
					<button type="button" data-n2="nextfree" style="height:36px;padding:0 14px;border-radius:9px;border:1px solid #dde2f3;background:#fff;font-size:12.5px;font-weight:700;color:#2a3050;cursor:pointer">Find next time everyone is free</button>
					${n.s2 ? "" : `<button type="button" data-n2="add2" style="height:36px;padding:0 14px;border-radius:9px;border:1px dashed #c7d2fe;background:#fff;font-size:12.5px;font-weight:700;color:#2f4de0;cursor:pointer">＋ Offer a second time (optional)</button>`}
				</div>
			</div>
			<div>${secHead(3, "Location", "Where you will meet")}
				<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:14px">${LOCS.map(([l, d]) => `<button type="button" data-n2="loc" data-v="${esc(l)}" style="${big(n.loc === l)}"><b style="display:block;font-size:14px">${esc(l)}</b><span style="display:block;font-size:12px;color:#5b6180;margin-top:2px">${d}</span></button>`).join("")}</div>
				<label style="display:flex;flex-direction:column;gap:6px;margin:0"><span style="${LAB}">${n.loc === "Online" ? "Meeting link" : "Address"}${REQ}</span>
					<textarea data-n2f="addr" placeholder="${n.loc === "Online" ? "Paste the Teams / Meet / Zoom link" : "Type the address where you will meet"}" style="font-family:inherit;height:64px;box-sizing:border-box;border:1px solid #dde2f3;border-radius:10px;padding:10px 12px;font-size:14px;color:#161a33;outline:none;resize:none">${esc(n.addr)}</textarea></label>
			</div>
		</div>`;
	}

	// selected party (customer / prospect / lead) with contacts, address and calls
	n2Party() {
		const n = this.nw || {};
		if (!n.customer) return { label: "", contacts: [], addr: "", calls: [] };
		this.n2Parties = this.n2Parties || {};
		return this.n2Parties[`${n.ptype}|${n.customer}`] || { label: n.plabel || n.customer, contacts: [], addr: "", calls: [] };
	}

	n2PickParty(ptype, name, contacts) {
		const n = this.nw;
		n.ptype = ptype;
		n.customer = name || "";
		n.contacts = [];
		n.ctOpen = false;
		if (!name) { n.call = ""; return this.renderNew(); }
		frappe.call({
			method: APL_METHOD + "get_party_info",
			args: { ptype, name },
			callback: (r) => {
				const P = r.message || { label: name, contacts: [], addr: "", calls: [] };
				this.n2Parties = this.n2Parties || {};
				this.n2Parties[`${ptype}|${name}`] = P;
				n.plabel = P.label || name;
				const ids = (P.contacts || []).map((c) => c.value);
				const want = (contacts || []).filter((c) => ids.indexOf(c) >= 0);
				n.contacts = want.length ? want : ids.length === 1 ? [ids[0]] : (ids.length ? [ids[0]] : []);
				if (n.loc === "Customer site" && !n.addr) n.addr = P.addr || "";
				(P.reps || []).forEach((u, i) => { if ((P.rep_names || [])[i]) APL_REP_NAMES[u] = P.rep_names[i]; });
				if (!(n.reps || []).length && (P.reps || []).length) n.reps = P.reps.slice();
				if (n.call && !(P.calls || []).some((c) => c.name === n.call)) P.calls = [{ name: n.call, subject: "" }].concat(P.calls || []);
				if (frappe.get_route()[1] === "new") this.renderNew();
			},
		});
		this.renderNew();
	}

	n2Search(txt) {
		const esc = frappe.utils.escape_html, n = this.nw, $l = this.$content.find("#apl-n2-pl");
		const seq = (this.n2Seq = (this.n2Seq || 0) + 1);
		frappe.call({
			method: APL_METHOD + "search_parties",
			args: { ptype: n.ptype, txt: txt || "" },
			callback: (r) => {
				if (seq !== this.n2Seq) return;
				const items = r.message || [];
				$l.html(items.length ? items.map((c) => {
					const col = this.avCol(c.label);
					return `<div data-n2pick="${esc(c.value)}" style="display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:8px;cursor:pointer" onmouseover="this.style.background='#f5f7ff'" onmouseout="this.style.background=''">
						<span style="flex:none;width:30px;height:30px;border-radius:8px;background:${col[0]};color:${col[1]};display:grid;place-items:center;font-size:11px;font-weight:700">${esc(this.ini(c.label))}</span>
						<span style="min-width:0;display:flex;flex-direction:column"><b style="font-size:13px;font-weight:600;color:#161a33;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.label)}</b>${c.sub ? `<small style="font-size:11.5px;color:#8a90ad;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.sub)}</small>` : ""}</span>
						${c.sales ? `<span style="margin-left:auto;padding-left:10px;font-size:11.5px;font-weight:600;color:#047857;white-space:nowrap">${esc(c.sales)}</span>` : ""}</div>`;
				}).join("") : `<div style="padding:12px;font-size:12.5px;color:#8a90ad;text-align:center">No ${esc(n.ptype.toLowerCase())} found</div>`).prop("hidden", false);
			},
		});
	}

	// free / busy of every slot of the form
	n2Check() {
		const n = this.nw, now = this.nowStr();
		const slots = [n.s1].concat(n.s2 ? [n.s2] : []).map((s) => {
			const past = !s.date || !s.from || `${s.date} ${s.from}:00` < now;
			const busy = (n.reps || []).map((u) => ({ u, row: this.busyRow(u, s.date, s.from, this.addMin(s.from, s.dur), null) })).filter((x) => x.row);
			return { s, past, busy, ok: !past && !busy.length };
		});
		return { slots, anyFree: slots.some((x) => x.ok) || (!(n.reps || []).length && !slots.some((x) => x.past)), anyPast: slots.some((x) => x.past) };
	}

	n2Warn() {
		const n = this.nw, P = this.n2Party();
		if (n.step === 1) {
			if (n.type === "Other" && !(n.otherType || "").trim()) return "Type the purpose";
			if (!n.customer) return `Choose the ${n.ptype.toLowerCase()}`;
			if ((P.contacts || []).length && !(n.contacts || []).length) return "Choose at least one contact";
			if (!(n.subject || "").trim()) return "Enter a subject";
		}
		if (n.step === 2) {
			const v = this.n2Check();
			if (!(n.addr || "").trim()) return n.loc === "Online" ? "Add the meeting link" : "Add the location";
			if (v.anyPast) return "A slot is in the past";
			if (!v.anyFree) return "At least one slot must be free";
		}
		return "";
	}

	n2Save() {
		const n = this.nw, P = this.n2Party();
		if (this._saving) return;
		if (!this.live) return frappe.show_alert({ message: "Appointments can't be created while the list failed to load", indicator: "red" }, 5);
		const data = {
			ptype: n.ptype, customer: n.customer, contacts: n.contacts || [],
			mode: n.mode, type: n.type, other_type: n.type === "Other" ? (n.otherType || "").trim() : "",
			subject: (n.subject || "").trim(), description: (n.notes || "").trim(),
			reps: n.reps || [], call: n.call || "",
			location_type: n.loc, location: n.mode === "Physical" ? n.addr : "", link: n.mode === "Virtual" ? n.addr : "",
			date: n.s1.date, from: n.s1.from, to: this.addMin(n.s1.from, n.s1.dur),
			slot2: n.s2 ? { date: n.s2.date, from: n.s2.from, to: this.addMin(n.s2.from, n.s2.dur) } : null,
		};
		this._saving = true;
		frappe.call({
			method: APL_METHOD + "create_appointment",
			args: { data: JSON.stringify(data) },
			freeze: true,
			callback: (r) => {
				this._saving = false;
				const m = r.message || {};
				if (m.row) this.rows.unshift(m.row);
				this.busyCache = {};
				this.rangeCache = {};
				try { localStorage.removeItem("apl_nw_draft"); } catch (e) { /* ignore */ }
				const when = n.s2 ? "2 slots offered" : `${this.avFmt(n.s1.date, { weekday: "short", day: "2-digit", month: "short" })}, ${n.s1.from}`;
				frappe.show_alert({ message: `${frappe.utils.escape_html(m.name || "")} created · ${frappe.utils.escape_html(P.label || n.customer)} · ${when}`, indicator: "green" }, 6);
				this.nw = null;
				this.state.tab = "all";
				this.state.view = "list";
				this.goTo("");
			},
			error: () => { this._saving = false; },
		});
	}

	bindNew2() {
		const $c = this.$content;
		const n = () => this.nw;
		const redraw = () => this.renderNew();
		const keepFocus = (sel) => { const $i = this.$content.find(sel); $i.trigger("focus"); if ($i[0]) $i[0].setSelectionRange($i.val().length, $i.val().length); };
		$c.on("click.apl", "#apl-new-view [data-n2]", (e) => {
			const el = e.currentTarget, a = el.getAttribute("data-n2"), val = el.getAttribute("data-v") || "", nw = n();
			if (!nw) return;
			e.preventDefault();
			if (a === "cancel") {
				try { localStorage.removeItem("apl_nw_draft"); } catch (x) { /* ignore */ }
				this.nw = null;
				return this.goTo("");
			}
			if (a === "draft") {
				try { localStorage.setItem("apl_nw_draft", JSON.stringify(Object.assign({}, nw, { ctOpen: false, pkOpen: false }))); } catch (x) { /* ignore */ }
				return frappe.show_alert({ message: "Draft saved on this computer — it opens again next time you click New Appointment", indicator: "green" }, 5);
			}
			if (a === "mode") {
				nw.mode = val;
				if (val === "Virtual") { if (nw.loc !== "Online") { nw.loc = "Online"; nw.addr = ""; } }
				else if (nw.loc === "Online") { nw.loc = "Customer site"; nw.addr = this.n2Party().addr || ""; }
			}
			if (a === "type") nw.type = val;
			if (a === "ctopen") nw.ctOpen = !nw.ctOpen;
			if (a === "ct") {
				const l = nw.contacts || [];
				nw.contacts = l.indexOf(val) >= 0 ? l.filter((x) => x !== val) : l.concat([val]);
			}
			if (a === "clearparty") return this.n2PickParty(nw.ptype, "");
			if (a === "call") {
				nw.call = val;
				const c = (this.n2Party().calls || []).find((x) => x.name === val);
				if (c && !(nw.subject || "").trim()) nw.subject = c.subject || "";
			}
			if (a === "pkopen") { nw.pkOpen = !nw.pkOpen; nw.pkQ = ""; }
			if (a === "pp" || a === "pprm") {
				const l = nw.reps || [];
				nw.reps = l.indexOf(val) >= 0 ? l.filter((x) => x !== val) : l.concat([val]);
			}
			if (a === "team") {
				const members = APL_PEOPLE.filter((p) => (p.team || "Other") === val).map((p) => p.user);
				const l = nw.reps || [], all = members.every((u) => l.indexOf(u) >= 0);
				nw.reps = all ? l.filter((u) => members.indexOf(u) < 0) : l.concat(members.filter((u) => l.indexOf(u) < 0));
			}
			if (a === "cell") this.nwSlot().from = val;
			if (a === "slot") nw.editSlot = Number(val);
			if (a === "add2") {
				const next = this.workDays(30).find((d) => d > nw.s1.date) || frappe.datetime.add_days(nw.s1.date, 1);
				nw.s2 = { date: next, from: nw.s1.from, dur: nw.s1.dur };
				nw.editSlot = 2;
			}
			if (a === "rm2") { nw.s2 = null; nw.editSlot = 1; }
			if (a === "nextfree") return this.nextFree();
			if (a === "loc") {
				nw.loc = val;
				nw.addr = val === "Customer site" ? this.n2Party().addr || "" : val === "Our office" ? APL_OFFICE_ADDRESS : val === "Other" ? "" : nw.addr;
			}
			if (a === "go") nw.step = Math.min(nw.step, Number(val)) || nw.step;
			if (a === "back") nw.step = Math.max(1, nw.step - 1);
			if (a === "next") {
				const w = this.n2Warn();
				if (w) return frappe.show_alert({ message: frappe.utils.escape_html(w), indicator: "orange" }, 4);
				if (nw.step < 3) { nw.step++; nw.ctOpen = false; nw.pkOpen = false; window.scrollTo(0, 0); }
				else return this.n2Save();
			}
			redraw();
			if (a === "pkopen" && nw.pkOpen) setTimeout(() => keepFocus("#apl-n2-pkq"), 20);
		});
		// text fields: keep typing smooth, only refresh the warning
		$c.on("input.apl", "#apl-new-view [data-n2f]", (e) => {
			const nw = n();
			if (!nw) return;
			const f = e.currentTarget.getAttribute("data-n2f");
			nw[f] = e.target.value;
			if (f === "ptype") return;
			this.$content.find(".apl-n2-warn").text(this.n2Warn());
			this.$content.find("#apl-n2-side").replaceWith(this.n2Side());
		});
		$c.on("change.apl", "#apl-new-view select[data-n2f='ptype']", (e) => { this.n2PickParty(e.target.value, ""); });
		$c.on("change.apl", "#apl-new-view [data-n2s]", (e) => {
			const s = this.nwSlot(), k = e.currentTarget.getAttribute("data-n2s"), val = e.target.value;
			if (!val) return;
			s[k] = k === "dur" ? Math.max(15, Number(val) || 60) : val;
			redraw();
		});
		$c.on("input.apl", "#apl-n2-pkq", (e) => { const nw = n(); nw.pkQ = e.target.value; redraw(); keepFocus("#apl-n2-pkq"); });
		// party search
		$c.on("focus.apl", "#apl-n2-ps", (e) => this.n2Search(n() && n().customer ? "" : e.target.value));
		$c.on("input.apl", "#apl-n2-ps", (e) => { clearTimeout(this.n2T); const v = e.target.value; this.n2T = setTimeout(() => this.n2Search(v), 250); });
		$c.on("mousedown.apl", "[data-n2pick]", (e) => { e.preventDefault(); this.n2PickParty(n().ptype, e.currentTarget.getAttribute("data-n2pick")); });
		$(document).off("mousedown.apln2").on("mousedown.apln2", (e) => {
			const nw = this.nw, $t = $(e.target);
			if (!nw || !nw.v2 || frappe.get_route()[1] !== "new") return;
			if (!$t.closest("#apl-n2-ps, #apl-n2-pl").length) this.$content.find("#apl-n2-pl").prop("hidden", true);
			if (nw.ctOpen && !$t.closest(".apl-n2-ctw").length) { nw.ctOpen = false; redraw(); }
			if (nw.pkOpen && !$t.closest(".apl-n2-pkw").length) { nw.pkOpen = false; redraw(); }
		});
	}

	// ---- searchable multi-select with chips (contacts, vendor contacts, team)
	//   opts: [{id, label, sub, group, note, noteCls}] · key decides which list in this.nw it changes
	spBox(key, opts, sel, ph, searchPh, grouped) {
		const esc = frappe.utils.escape_html, open = this.sp && this.sp.key === key, q = open ? (this.sp.q || "").toLowerCase() : "";
		const byId = {};
		opts.forEach((o) => { byId[o.id] = o; });
		const chips = sel.map((id) => {
			const o = byId[id] || { label: id };
			return `<span class="apl-pp-chip"><span class="apl-cs-av apl-av-${this.avCls(o.label)}">${esc(this.ini(o.label))}</span>${esc(o.label)}
				<button type="button" class="apl-pp-x" data-sp-rm="${esc(id)}" data-sp="${key}" title="Remove"><i class="ti ti-x"></i></button></span>`;
		}).join("");
		const shown = opts.filter((o) => !q || (o.label + " " + (o.sub || "") + " " + (o.group || "")).toLowerCase().indexOf(q) >= 0);
		let lastGroup = null;
		const items = shown.map((o) => {
			const on = sel.indexOf(o.id) >= 0;
			const head = grouped && o.group !== lastGroup ? `<div class="apl-sp-grp">${esc(o.group)}<button type="button" class="apl-linkbtn" data-sp-team="${esc(o.group)}" data-sp="${key}">Select team</button></div>` : "";
			lastGroup = o.group;
			return `${head}<div class="apl-cs-item ${on ? "is-on" : ""}" data-sp-toggle="${esc(o.id)}" data-sp="${key}">
				<span class="apl-pp-cb ${on ? "is-on" : ""}">${on ? '<i class="ti ti-check"></i>' : ""}</span>
				<span class="apl-cs-av apl-av-${this.avCls(o.label)}">${esc(this.ini(o.label))}</span>
				<span class="apl-cs-t"><b>${esc(o.label)}</b>${o.sub ? `<small>${esc(o.sub)}</small>` : ""}</span>
				${o.note ? `<span class="apl-sp-note is-${o.noteCls || "free"}">${esc(o.note)}</span>` : ""}
			</div>`;
		}).join("") || `<div class="apl-cs-none">${opts.length ? "Nobody matches" : "No contacts found"}</div>`;
		return `
			<div class="apl-pp apl-sp" data-sp-key="${key}">
				<div class="apl-pp-field">${chips || `<span class="apl-pk-ph">${esc(ph)}</span>`}<button type="button" class="apl-linkbtn apl-pp-add" data-sp-open="${key}">+ Add</button></div>
				${open ? `<div class="apl-cs-list apl-sp-list">
					<div class="apl-pp-srch"><i class="ti ti-search"></i><input id="apl-sp-q" data-sp="${key}" placeholder="${esc(searchPh)}" value="${esc(this.sp.q || "")}" autocomplete="off"></div>
					${items}</div>` : ""}
			</div>`;
	}

	spList(key) {
		const map = { ct: "contacts", vct: "vcontacts", team: "reps" };
		return map[key];
	}

	// ---- OEM / vendor search box (Supplier)
	vsBox(n) {
		const esc = frappe.utils.escape_html, label = n.vendor ? (APL_SUPPLIERS[n.vendor] || {}).label || n.vendor : "";
		return `
			<div class="apl-cs apl-vs">
				<i class="ti ti-search apl-cs-ic"></i>
				<input class="apl-nw-in apl-cs-in" id="apl-vs-in" placeholder="Search OEM / vendor…" autocomplete="off" value="${esc(label)}">
				${n.vendor ? `<button type="button" class="apl-cs-x" data-vs-clear title="Clear"><i class="ti ti-x"></i></button>` : ""}
				<div class="apl-cs-list" id="apl-vs-list" hidden></div>
			</div>`;
	}

	vsSearch(txt) {
		const esc = frappe.utils.escape_html, $l = this.$content.find("#apl-vs-list");
		const seq = (this.vsSeq = (this.vsSeq || 0) + 1);
		frappe.call({
			method: APL_METHOD + "search_suppliers",
			args: { txt: txt || "" },
			callback: (r) => {
				if (seq !== this.vsSeq) return;
				const items = r.message || [];
				$l.html(items.length ? items.map((c) => `
					<div class="apl-cs-item" data-vs-pick="${esc(c.value)}">
						<span class="apl-cs-av apl-av-o">${esc(this.ini(c.label))}</span>
						<span class="apl-cs-t"><b>${esc(c.label)}</b>${c.sub ? `<small>${esc(c.sub)}</small>` : ""}</span>
					</div>`).join("") : `<div class="apl-cs-none">No vendor found</div>`).prop("hidden", false);
			},
		});
	}

	pickVendor(v) {
		const n = this.nw;
		n.vendor = v;
		n.vcontacts = [];
		if (!v) return this.renderNew();
		frappe.call({
			method: APL_METHOD + "get_supplier_info",
			args: { supplier: v },
			callback: (r) => {
				APL_SUPPLIERS[v] = r.message || { label: v, contacts: [] };
				const cs = APL_SUPPLIERS[v].contacts || [];
				if (cs.length === 1) n.vcontacts = [cs[0].value];
				this.renderNew();
			},
		});
	}

	// ---- step 4: month / year calendar + team timeline (day or week, 24 hours or working hours)
	weekOf(d) {
		const dt = new Date(d + "T00:00:00"), mon = frappe.datetime.add_days(d, -((dt.getDay() + 6) % 7));
		return [0, 1, 2, 3, 4, 5, 6].map((i) => frappe.datetime.add_days(mon, i));
	}

	// bookings of everyone between two dates, asked from the server once per range
	rangeBusy(start, end) {
		this.rangeCache = this.rangeCache || {};
		const key = start + "|" + end;
		if (this.rangeCache[key]) return this.rangeCache[key];
		if (!this.live) return [];
		this.rangeLoading = this.rangeLoading || {};
		if (!this.rangeLoading[key]) {
			this.rangeLoading[key] = true;
			frappe.call({
				method: APL_METHOD + "get_busy_range",
				args: { start, end },
				callback: (r) => {
					this.rangeCache[key] = r.message || [];
					delete this.rangeLoading[key];
					if (frappe.get_route()[1] === "new" && this.nw) {
						if (this.pendingFree) { this.pendingFree = false; return this.nextFree(); }
						this.renderNew();
					}
				},
			});
		}
		return null;
	}

	monthGrid(ym, s, compact) {
		const esc = frappe.utils.escape_html, today = frappe.datetime.get_today();
		const first = ym + "-01", fd = new Date(first + "T00:00:00");
		const start = frappe.datetime.add_days(first, -((fd.getDay() + 6) % 7));
		const days = [...Array(42).keys()].map((i) => frappe.datetime.add_days(start, i));
		const reps = this.nw.reps || [];
		const busy = reps.length ? this.rangeBusy(days[0], days[41]) || [] : [];
		const booked = new Set(busy.filter((b) => reps.indexOf(b.user) >= 0).map((b) => b.date));
		const cells = days.map((d) => {
			const cls = [d.slice(0, 7) !== ym ? "is-out" : "", d === s.date ? "is-sel" : "", d === today ? "is-today" : "",
			(APL_SET.holidays || []).indexOf(d) >= 0 ? "is-hol" : !this.isWorkDay(d) ? "is-off" : "", booked.has(d) ? "is-dot" : "", d < today ? "is-past" : ""].join(" ");
			return `<button type="button" class="apl-cal-d ${cls}" data-cal-day="${d}">${Number(d.slice(8))}</button>`;
		}).join("");
		return `<div class="apl-cal ${compact ? "is-mini" : ""}">
			${["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((x) => `<span class="apl-cal-h">${compact ? x[0] : x}</span>`).join("")}${cells}</div>`;
	}

	scheduleStep(n, v) {
		const esc = frappe.utils.escape_html, s = this.nwSlot(), ym = n.calMonth || s.date.slice(0, 7);
		const mName = (m) => new Date(m + "-01T00:00:00").toLocaleDateString("en-GB", { month: "long", year: "numeric" });
		const year = Number(ym.slice(0, 4));
		const left = n.calView === "year"
			? `<div class="apl-cal-nav"><button type="button" class="apl-cal-nb" data-cal-nav="prevy"><i class="ti ti-chevron-left"></i></button><b>${year}</b><button type="button" class="apl-cal-nb" data-cal-nav="nexty"><i class="ti ti-chevron-right"></i></button></div>`
			: `<div class="apl-cal-nav"><button type="button" class="apl-cal-nb" data-cal-nav="prev"><i class="ti ti-chevron-left"></i></button><b>${mName(ym)}</b><button type="button" class="apl-cal-nb" data-cal-nav="next"><i class="ti ti-chevron-right"></i></button></div>`;
		const cal = n.calView === "year"
			? `<div class="apl-year">${[...Array(12).keys()].map((i) => { const m = `${year}-${String(i + 1).padStart(2, "0")}`; return `<div class="apl-year-m ${m === s.date.slice(0, 7) ? "is-cur" : ""}"><button type="button" class="apl-linkbtn" data-cal-month="${m}">${new Date(m + "-01T00:00:00").toLocaleDateString("en-GB", { month: "short" })}</button>${this.monthGrid(m, s, true)}</div>`; }).join("")}</div>`
			: this.monthGrid(ym, s, false);
		const durs = (APL_SET.durations || []).map((m) => [Number(m), this.durLabel(m)]);
		const customDur = durs.every((d) => d[0] !== Number(s.dur));
		const st = v.slots[(n.editSlot === 2 && n.s2) ? 1 : 0];
		const status = st.past ? ["rose", "This time has passed — pick another"]
			: st.busy.length ? ["amber", st.busy.map((b) => `${aplRep(b.u)} is busy ${b.row.from}–${b.row.to} (${b.row.customer})`).join(" · ")]
				: st.offday ? ["amber", "Not a working day"] : ["green", (n.reps || []).length ? `${(n.reps || []).map(aplRep).join(", ")} ${(n.reps || []).length > 1 ? "are" : "is"} free` : "Time is free"];
		const day = (d) => new Date(d + "T00:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short" });
		return `
		${n.s2 ? `<div class="apl-optsw">${[1, 2].map((k) => { const x = k === 1 ? n.s1 : n.s2; return `<button type="button" class="${(n.editSlot || 1) === k ? "is-on" : ""}" data-nw="slot${k}"><b>Option ${k}</b><span>${esc(day(x.date))} · ${esc(x.from)}–${esc(this.addMin(x.from, x.dur))}</span></button>`; }).join("")}<button type="button" class="apl-linkbtn" data-nw="rm2"><i class="ti ti-x"></i> Remove option 2</button></div>` : ""}
		<div class="apl-sched ${n.calView === "year" ? "is-year" : ""}">
			<div class="apl-sched-l">
				${left}
				<div class="apl-cal-tools"><div class="apl-seg2"><button type="button" class="${n.calView !== "year" ? "is-on" : ""}" data-cal-view="month">Month</button><button type="button" class="${n.calView === "year" ? "is-on" : ""}" data-cal-view="year">Year</button></div>
					<button type="button" class="apl-ghost" data-cal-nav="today">Today</button></div>
				${cal}
				<div class="apl-cal-leg"><span><i class="is-dot"></i>someone in the team is booked</span><span><i class="is-hol"></i>holiday</span></div>
				<div class="apl-nw-f"><span>Duration</span><div class="apl-seg2">${durs.map((d) => `<button type="button" class="${Number(s.dur) === d[0] ? "is-on" : ""}" data-nwdur="${n.editSlot || 1}|${d[0]}">${d[1]}</button>`).join("")}</div>
					<span class="apl-dur-custom ${customDur ? "is-on" : ""}"><input type="number" class="apl-nw-in" min="5" step="5" data-nwslot="${n.editSlot || 1}" data-k="dur" value="${customDur ? Number(s.dur) : ""}" placeholder="Custom"> min</span></div>
				<div class="apl-nw-f"><span>Start / end</span><div class="apl-nw-row2">
					<input type="time" class="apl-nw-in" data-nwslot="${n.editSlot || 1}" data-k="from" value="${esc(s.from)}" step="300">
					<input type="time" class="apl-nw-in" data-nwend="${n.editSlot || 1}" value="${esc(this.addMin(s.from, s.dur))}" step="300"></div></div>
			</div>
			<div class="apl-sched-r">${this.timeline(n, s)}
				<div class="apl-sum apl-sum--${status[0]}"><i class="ti ${status[0] === "green" ? "ti-circle-check" : "ti-alert-triangle"}"></i><span><b>${esc(day(s.date))} · ${esc(s.from)} – ${esc(this.addMin(s.from, s.dur))}</b> · ${esc(status[1])}</span></div>
				<div class="apl-sched-btns">
					${(n.reps || []).length ? `<button type="button" class="apl-ghost" data-nw="nextfree"><i class="ti ti-bolt"></i> Next time everyone is free</button>` : ""}
					${n.s2 ? "" : `<button type="button" class="apl-ghost" data-nw="add2"><i class="ti ti-plus"></i> Add a second option</button>`}
				</div>
			</div>
		</div>
		${n.mode === "Physical"
				? `<label class="apl-nw-f"><span>Location <em>*</em></span><span class="apl-loc"><i class="ti ti-map-pin"></i><input class="apl-nw-in" data-nwf="location" value="${esc(n.location)}" placeholder="Customer address or meeting place"></span></label>`
				: `<div class="apl-nw-row2"><label class="apl-nw-f"><span>Platform</span><select class="apl-nw-in" data-nwf="platform">${APL_PLATFORMS.map((p) => `<option ${n.platform === p ? "selected" : ""}>${esc(p)}</option>`).join("")}</select></label>
				<label class="apl-nw-f"><span>Meeting link <em>*</em></span><input class="apl-nw-in" data-nwf="link" value="${esc(n.link)}" placeholder="https://…"></label></div>`}`;
	}

	// hours shown on the timeline: 0–24, or the working hours of those days (with an hour around them)
	tlHours(dates) {
		if (this.nw.tlRange !== "work") return [0, 24];
		let a = 24, b = 0;
		dates.forEach((d) => (APL_SET.hours[String(new Date(d + "T00:00:00").getDay())] || []).forEach(([x, y]) => {
			a = Math.min(a, Number(x.slice(0, 2)));
			b = Math.max(b, Math.ceil(Number(y.slice(0, 2)) + Number(y.slice(3, 5)) / 60));
		}));
		if (a >= b) return [8, 20];
		return [Math.max(0, a - 1), Math.min(24, b + 1)];
	}

	timeline(n, s) {
		const esc = frappe.utils.escape_html, today = frappe.datetime.get_today(), reps = n.reps || [];
		const week = n.tlView === "week" ? this.weekOf(s.date) : [s.date];
		const [h0, h1] = this.tlHours(week), span = (h1 - h0) * 60;
		const mins = (t) => { const p = String(t || "0:0").split(":").map(Number); return p[0] * 60 + (p[1] || 0); };
		const pct = (m) => Math.max(0, Math.min(100, ((m - h0 * 60) / span) * 100));
		const list = n.tlView === "week" ? this.rangeBusy(week[0], week[6]) || [] : (this.dayBusy(s.date) || []).map((b) => Object.assign({ date: s.date }, b));
		const offs = (d) => {
			const r = (APL_SET.hours[String(new Date(d + "T00:00:00").getDay())] || []).map(([x, y]) => [mins(x), mins(y)]).sort((a, b) => a[0] - b[0]);
			const out = [];
			let cur = h0 * 60;
			r.forEach(([x, y]) => { if (x > cur) out.push([cur, x]); cur = Math.max(cur, y); });
			if (cur < h1 * 60) out.push([cur, h1 * 60]);
			return out.map(([x, y]) => `<span class="apl-tl-off" style="left:${pct(x)}%;width:${pct(y) - pct(x)}%"></span>`).join("");
		};
		const block = (b, label) => { const a = mins(b.from), e = mins(b.to) || a + 30; return `<span class="apl-tl-blk" style="left:${pct(a)}%;width:${Math.max(1.5, pct(e) - pct(a))}%" title="${esc(label)}">${esc(label)}</span>`; };
		const sel = (d) => d === s.date ? `<span class="apl-tl-sel" style="left:${pct(mins(s.from))}%;width:${Math.max(1, pct(mins(s.from) + Number(s.dur)) - pct(mins(s.from)))}%"><b>${esc(s.from)}</b></span>` : "";
		const nowL = (d) => { if (d !== today) return ""; const m = mins(this.nowStr().slice(11, 16)); return m > h0 * 60 && m < h1 * 60 ? `<span class="apl-tl-now" style="left:${pct(m)}%"></span>` : ""; };
		const lane = (d, inner) => `<div class="apl-tl-lane" data-tl-lane="${d}" data-h0="${h0}" data-span="${span}">${offs(d)}${inner}${sel(d)}${nowL(d)}</div>`;
		let rows;
		if (n.tlView === "week") {
			rows = week.map((d) => `<div class="apl-tl-row ${d === s.date ? "is-sel" : ""}"><div class="apl-tl-nm"><b>${new Date(d + "T00:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "2-digit" })}</b></div>
				${lane(d, list.filter((b) => b.date === d && reps.indexOf(b.user) >= 0).map((b) => block(b, `${this.ini(aplRep(b.user))} · ${b.customer}`)).join(""))}</div>`).join("");
		} else if (reps.length) {
			rows = reps.map((u) => `<div class="apl-tl-row"><div class="apl-tl-nm"><span class="apl-cs-av apl-av-${this.avCls(aplRep(u))}">${esc(this.ini(aplRep(u)))}</span><b>${esc(aplRep(u))}</b></div>
				${lane(s.date, list.filter((b) => b.user === u).map((b) => block(b, b.customer)).join(""))}</div>`).join("");
		} else {
			rows = `<div class="apl-tl-row"><div class="apl-tl-nm"><b>Selected time</b><small>add people in step 3 to see their calendars</small></div>${lane(s.date, "")}</div>`;
		}
		const hours = [...Array(h1 - h0).keys()].map((i) => `<span>${String(h0 + i).padStart(2, "0")}</span>`).join("");
		const title = n.tlView === "week" ? `Week of ${new Date(week[0] + "T00:00:00").toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}` : new Date(s.date + "T00:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short" });
		return `
			<div class="apl-tl-bar"><b>${esc(title)} · team schedule</b>
				<div class="apl-seg2"><button type="button" class="${n.tlRange === "24" ? "is-on" : ""}" data-tl-range="24">24 hours</button><button type="button" class="${n.tlRange !== "24" ? "is-on" : ""}" data-tl-range="work">Working hours</button></div>
				<div class="apl-seg2"><button type="button" class="${n.tlView !== "week" ? "is-on" : ""}" data-tl-view="day">Day</button><button type="button" class="${n.tlView === "week" ? "is-on" : ""}" data-tl-view="week">Week</button></div></div>
			<div class="apl-tl"><div class="apl-tl-head"><span></span><div class="apl-tl-hours" style="grid-template-columns:repeat(${h1 - h0},1fr)">${hours}</div></div>${rows}</div>
			<div class="apl-tm-leg"><span><i class="is-on"></i>Selected</span><span><i class="is-busy"></i>Busy</span><span><i class="is-off"></i>Outside working hours</span><span>Click a free spot to set the start time</span></div>`;
	}

	// first time from now when everyone in the team is free (next 3 weeks, working hours)
	nextFree() {
		const n = this.nw, s = this.nwSlot(), today = frappe.datetime.get_today(), end = frappe.datetime.add_days(today, 21);
		const list = this.rangeBusy(today, end);
		if (!list) { this.pendingFree = true; return; }
		const reps = n.reps || [], nowT = this.nowStr().slice(11, 16);
		const mins = (t) => { const p = String(t || "0:0").split(":").map(Number); return p[0] * 60 + (p[1] || 0); };
		for (const d of this.workDays(25)) {
			if (d > end) break;
			for (const t of this.dayTimes(d)) {
				if (d === today && t <= nowT) continue;
				const a = mins(t), b = a + Number(s.dur);
				const clash = list.some((x) => x.date === d && reps.indexOf(x.user) >= 0 && mins(x.from) < b && mins(x.to) > a);
				if (!clash) {
					s.date = d; s.from = t; n.calMonth = d.slice(0, 7);
					frappe.show_alert({ message: `Everyone is free on ${frappe.utils.escape_html(d)} at ${t}`, indicator: "green" }, 4);
					return this.renderNew();
				}
			}
		}
		frappe.show_alert({ message: "No common free time in the next 3 weeks", indicator: "orange" }, 4);
	}

	// =====================================================================
	// Pickers used by the new form and the detail page
	// =====================================================================
	repsOf(r) { return (r && (r.reps && r.reps.length ? r.reps : r.rep ? [r.rep] : [])) || []; }

	ini(s) { return String(s || "?").replace("Dr. ", "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase(); }

	avCls(s) {
		const pal = ["", "g", "o", "p"];
		let h = 0;
		for (const ch of String(s || "")) h = (h * 31 + ch.charCodeAt(0)) % 997;
		return pal[h % pal.length];
	}

	// the appointment a user already has in this time (or null)
	busyRow(user, date, from, to, exceptId) {
		const mins = (t) => { const p = (t || "0:0").split(":").map(Number); return p[0] * 60 + (p[1] || 0); };
		const list = this.dayBusy(date);
		if (!list) return null;
		return list.find((x) => x.id !== exceptId && x.user === user && mins(x.from) < mins(to) && mins(x.to) > mins(from)) || null;
	}

	// all participants' bookings of one date, asked from the server once per date
	dayBusy(date) {
		this.busyCache = this.busyCache || {};
		if (this.busyCache[date]) return this.busyCache[date];
		if (!this.live) {
			return (this.rows || []).filter((x) => x.date === date && x.status !== "Cancelled")
				.reduce((a, x) => a.concat(this.repsOf(x).map((u) => ({ id: x.id, user: u, from: x.from, to: x.to, customer: x.customer }))), []);
		}
		this.busyLoading = this.busyLoading || {};
		if (!this.busyLoading[date]) {
			this.busyLoading[date] = true;
			frappe.call({
				method: APL_METHOD + "get_day_busy",
				args: { date },
				callback: (r) => {
					this.busyCache[date] = r.message || [];
					delete this.busyLoading[date];
					const sub = frappe.get_route()[1];
					if (sub === "new" && this.nw) this.renderNew();
					else if (sub) this.rerender();
				},
			});
		}
		return null;
	}

	// ---- contact person picker (new form)
	ctBox(n, C) {
		const esc = frappe.utils.escape_html, cs = aplContacts(C);
		if (!n.customer) return `<div class="apl-pk is-off"><span class="apl-pk-ph">Pick customer first</span></div>`;
		if (!cs.length) return `<div class="apl-pk is-off"><span class="apl-pk-ph">No contacts for this customer</span></div>`;
		const sub = (c) => [c.email, c.phone].filter(Boolean).join(" · ");
		const cur = cs.find((c) => c.value === n.contact);
		return `
			<div class="apl-pk-wrap">
				<button type="button" class="apl-pk ${this.ctOpen ? "is-open" : ""}" data-ct-toggle>
					${cur ? `<span class="apl-cs-av apl-av-${this.avCls(cur.label)}">${esc(this.ini(cur.label))}</span>
						<span class="apl-pk-t"><b>${esc(cur.label)}</b>${sub(cur) ? `<small>${esc(sub(cur))}</small>` : ""}</span>`
				: `<span class="apl-pk-ph">Select contact…</span>`}
					<i class="ti ti-chevron-down apl-pk-car"></i>
				</button>
				<div class="apl-cs-list" ${this.ctOpen ? "" : "hidden"}>
					${cs.map((c) => `
					<div class="apl-cs-item ${c.value === n.contact ? "is-on" : ""}" data-ct-pick="${esc(c.value)}">
						<span class="apl-cs-av apl-av-${this.avCls(c.label)}">${esc(this.ini(c.label))}</span>
						<span class="apl-cs-t"><b>${esc(c.label)}</b>${sub(c) ? `<small>${esc(sub(c))}</small>` : ""}</span>
						${c.value === n.contact ? `<i class="ti ti-check apl-pk-ok"></i>` : ""}
					</div>`).join("")}
				</div>
			</div>`;
	}

	// ---- participants multi-select (new form: id "nw", detail page: id "dt")
	//   ctx = { date, from, to, except } to show who is free / busy
	peopleBox(id, selected, ctx) {
		const esc = frappe.utils.escape_html, open = this.pp && this.pp.id === id;
		const q = open ? (this.pp.q || "").toLowerCase() : "";
		const chips = selected.map((u) => `
			<span class="apl-pp-chip"><span class="apl-cs-av apl-av-${this.avCls(aplRep(u))}">${esc(this.ini(aplRep(u)))}</span>${esc(aplRep(u))}
				<button type="button" class="apl-pp-x" data-pp-rm="${esc(u)}" data-pp="${id}" title="Remove"><i class="ti ti-x"></i></button></span>`).join("");
		const people = APL_REPS.concat(selected.filter((u) => APL_REPS.indexOf(u) < 0))
			.filter((u) => !q || aplRep(u).toLowerCase().indexOf(q) >= 0);
		const list = open ? `
			<div class="apl-cs-list apl-pp-list">
				<div class="apl-pp-srch"><i class="ti ti-search"></i><input id="apl-pp-q" data-pp="${id}" placeholder="Search people…" value="${esc(this.pp.q || "")}" autocomplete="off"></div>
				${people.map((u) => {
			const on = selected.indexOf(u) >= 0;
			const busy = ctx && ctx.date ? this.busyRow(u, ctx.date, ctx.from, ctx.to, ctx.except) : null;
			const note = busy ? `<span class="apl-pp-busy">Busy ${esc(busy.from)}–${esc(busy.to)}</span>` : ctx && ctx.date ? `<small>Free at ${esc(ctx.from)}</small>` : "";
			return `
					<div class="apl-cs-item ${on ? "is-on" : ""}" data-pp-toggle="${esc(u)}" data-pp="${id}">
						<span class="apl-pp-cb ${on ? "is-on" : ""}">${on ? '<i class="ti ti-check"></i>' : ""}</span>
						<span class="apl-cs-av apl-av-${this.avCls(aplRep(u))}">${esc(this.ini(aplRep(u)))}</span>
						<span class="apl-cs-t"><b>${esc(aplRep(u))}</b>${busy ? "" : note}</span>${busy ? note : ""}
					</div>`;
		}).join("") || `<div class="apl-cs-none">Nobody found</div>`}
			</div>` : "";
		return `
			<div class="apl-pp" data-pp-box="${id}">
				<div class="apl-pp-field">${chips}<button type="button" class="apl-linkbtn apl-pp-add" data-pp-open="${id}">+ Add${id === "dt" ? " participant" : ""}</button></div>
				${list}
			</div>`;
	}

	// participants changed in a picker
	ppChange(id, users) {
		if (id === "nw") {
			this.nw.reps = users;
			return this.renderNew();
		}
		const r = this.curRow();
		if (!r) return;
		this.dtSave(r, { reps: users }, users.length ? "Participants updated" : "Participants removed");
	}

	ppToggle(id, u) {
		const cur = id === "nw" ? (this.nw.reps || []) : this.repsOf(this.curRow());
		const next = cur.indexOf(u) >= 0 ? cur.filter((x) => x !== u) : cur.concat([u]);
		this.ppChange(id, next);
	}

	// ---- working hours (from Appointment Booking Settings)
	isWorkDay(d) {
		const wd = String(new Date(d + "T00:00:00").getDay());
		return !!(APL_SET.hours[wd] || []).length && (APL_SET.holidays || []).indexOf(d) < 0;
	}

	// start times of one date: every <step> minutes inside each working range
	dayTimes(d) {
		const wd = String(new Date(d + "T00:00:00").getDay()), step = Number(APL_SET.step) || 30, out = [];
		const mins = (t) => { const p = String(t).split(":").map(Number); return p[0] * 60 + (p[1] || 0); };
		(APL_SET.hours[wd] || []).forEach(([a, b]) => {
			for (let m = mins(a); m + step <= mins(b); m += step) {
				const t = this.addMin("00:00", m);
				if (out.indexOf(t) < 0) out.push(t);
			}
		});
		return out.sort();
	}

	workDays(count) {
		const today = frappe.datetime.get_today(), out = [];
		for (let i = 0; out.length < count && i < 60; i++) {
			const d = frappe.datetime.add_days(today, i);
			if (this.isWorkDay(d)) out.push(d);
		}
		return out;
	}

	// first free start time from now (used for a new appointment)
	firstSlot() {
		const today = frappe.datetime.get_today(), nowT = this.nowStr().slice(11, 16);
		const ds = APL_SET.durations || [60];
		const dur = ds.find((m) => Number(m) >= 60) || ds[0] || 60;
		for (const d of this.workDays(14)) {
			const t = this.dayTimes(d).find((x) => d !== today || x > nowT);
			if (t) return { date: d, from: t, dur: Number(dur) };
		}
		return { date: today, from: "11:00", dur: 60 };
	}

	durLabel(m) {
		m = Number(m);
		if (m < 60) return m + " min";
		const h = m / 60;
		if (h === 1) return "1 hour";
		if (Number.isInteger(h)) return h + " hours";
		if (m % 30 === 0) return String(h).replace(".5", "½") + " hours";
		return Math.floor(h) + " h " + (m % 60) + " min";
	}

	// ---- day + time picker for one option of the new form (k = 1 or 2)
	slotPicker(k, s, n) {
		const esc = frappe.utils.escape_html, today = frappe.datetime.get_today(), now = this.nowStr().slice(11, 16);
		const reps = n.reps || [];
		// day cards: today + next working days (Sunday skipped)
		const days = this.workDays(9);
		if (s.date && days.indexOf(s.date) < 0) days.push(s.date);
		const dayCard = (d) => {
			const dt = new Date(d + "T00:00:00");
			return `<button type="button" class="apl-day ${d === s.date ? "is-on" : ""}" data-nwday="${k}|${d}">
				<small>${d === today ? "Today" : dt.toLocaleDateString("en-GB", { weekday: "short" })}</small>
				<b>${String(dt.getDate()).padStart(2, "0")}</b><span>${dt.toLocaleDateString("en-GB", { month: "short" })}</span></button>`;
		};
		const mins = (t) => { const p = t.split(":").map(Number); return p[0] * 60 + p[1]; };
		const a = mins(s.from), b = a + Number(s.dur);
		const dayTimes = this.dayTimes(s.date);
		const times = dayTimes.map((t) => {
			const past = s.date === today && t < now;
			const busy = !past && reps.some((u) => this.busyRow(u, s.date, t, this.addMin(t, s.dur), n.except));
			const cls = t === s.from ? "is-on" : past ? "is-past" : busy ? "is-busy" : mins(t) > a && mins(t) < b ? "is-in" : "";
			return `<button type="button" class="apl-tm ${cls}" data-nwtime="${k}|${t}" ${past ? "disabled" : ""}>${t}</button>`;
		}).join("");
		const durs = (APL_SET.durations || []).map((m) => [Number(m), this.durLabel(m)]);
		const customTime = !!s.from && dayTimes.indexOf(s.from) < 0;
		const customDur = durs.every((d) => d[0] !== Number(s.dur));
		return `
			<div class="apl-nw-f"><span>Day</span>
				<div class="apl-days">${days.map(dayCard).join("")}
					<label class="apl-day apl-day--other" title="Pick another date"><i class="ti ti-calendar"></i><span>Other</span>
						<input type="date" class="apl-day-in" data-nwslot="${k}" data-k="date" min="${today}" value="${esc(s.date)}"></label>
				</div></div>
			<div class="apl-nw-f"><span>Start time</span>${dayTimes.length ? `<div class="apl-tms">${times}</div>` : `<div class="apl-sum apl-sum--grey"><i class="ti ti-calendar-off"></i><span>${this.isWorkDay(s.date) ? "No start times on this day" : "Not a working day (Appointment Booking Settings / holiday list)"} — use a custom time below</span></div>`}
				<div class="apl-tm-custom ${customTime ? "is-on" : ""}"><i class="ti ti-clock-edit"></i><span>Custom time</span>
					<input type="time" class="apl-nw-in" data-nwslot="${k}" data-k="from" value="${esc(s.from || "")}" step="300"></div>
				<div class="apl-tm-leg"><span><i class="is-on"></i>Selected</span><span><i class="is-busy"></i>A participant is busy</span><span><i class="is-past"></i>Passed</span></div></div>
			<div class="apl-dur"><span>Duration</span><div class="apl-seg2">${durs.map((d) => `<button type="button" class="${Number(s.dur) === d[0] ? "is-on" : ""}" data-nwdur="${k}|${d[0]}">${d[1]}</button>`).join("")}</div>
				<span class="apl-dur-custom ${customDur ? "is-on" : ""}"><input type="number" class="apl-nw-in" min="5" step="5" data-nwslot="${k}" data-k="dur" value="${customDur ? Number(s.dur) : ""}" placeholder="Custom"> min</span>
				<span class="apl-dur-end">ends ${esc(this.addMin(s.from || "00:00", s.dur))}</span></div>`;
	}

	// Customer search box (own dropdown: name + territory, no long address text)
	csBox(n) {
		const esc = frappe.utils.escape_html;
		const label = n.customer ? (APL_CUSTOMERS[n.customer] || {}).label || n.customer : "";
		return `
			<div class="apl-cs">
				<i class="ti ti-search apl-cs-ic"></i>
				<input class="apl-nw-in apl-cs-in" id="apl-cs-in" placeholder="Search customer…" autocomplete="off" value="${esc(label)}">
				${n.customer ? `<button type="button" class="apl-cs-x" data-cs-clear title="Clear"><i class="ti ti-x"></i></button>` : ""}
				<div class="apl-cs-list" id="apl-cs-list" hidden></div>
			</div>`;
	}

	csSearch(txt) {
		const esc = frappe.utils.escape_html;
		const $l = this.$content.find("#apl-cs-list");
		const ini = (s) => String(s || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
		const show = (items) => {
			this.csItems = items;
			this.csIdx = 0;
			$l.html(items.length ? items.map((c, i) => `
				<div class="apl-cs-item ${i === 0 ? "is-on" : ""}" data-cs-pick="${esc(c.value)}">
					<span class="apl-cs-av">${esc(ini(c.label))}</span>
					<span class="apl-cs-t"><b>${esc(c.label)}</b>${c.sub ? `<small>${esc(c.sub)}</small>` : ""}</span>
					${c.sales ? `<span class="apl-cs-sp" title="Sales person"><i class="ti ti-user-check"></i>${esc(c.sales)}</span>` : ""}
				</div>`).join("") : `<div class="apl-cs-none">No customer found</div>`).prop("hidden", false);
		};
		if (!this.live) {
			const q = String(txt || "").toLowerCase();
			return show(Object.keys(APL_CUSTOMERS)
				.filter((k) => !q || (APL_CUSTOMERS[k].label || k).toLowerCase().indexOf(q) >= 0)
				.slice(0, 15).map((k) => ({ value: k, label: APL_CUSTOMERS[k].label || k, sub: APL_CUSTOMERS[k].addr || "" })));
		}
		const seq = (this.csSeq = (this.csSeq || 0) + 1);
		frappe.call({
			method: APL_METHOD + "search_customers",
			args: { txt: txt || "" },
			callback: (r) => { if (seq === this.csSeq) show(r.message || []); },
		});
	}

	csMove(step) {
		const $items = this.$content.find(".apl-cs-item");
		if (!$items.length) return;
		this.csIdx = Math.max(0, Math.min($items.length - 1, (this.csIdx || 0) + step));
		$items.removeClass("is-on").eq(this.csIdx).addClass("is-on")[0].scrollIntoView({ block: "nearest" });
	}

	// customer picked: load its contacts + address, then redraw the form
	pickCustomer(v) {
		this.nw.customer = v;
		this.nw.contacts = [];
		this.sp = null;
		const apply = (C) => {
			C.full = true;
			APL_CUSTOMERS[v] = C;
			const cs = aplContacts(C);
			this.nw.contacts = cs.length === 1 ? [cs[0].value] : [];
			this.nw.location = C.addr || "";
			// the customer's sales person(s) become participants when none are chosen yet
			(C.reps || []).forEach((u, i) => { if ((C.rep_names || [])[i]) APL_REP_NAMES[u] = C.rep_names[i]; });
			if (!(this.nw.reps || []).length && (C.reps || []).length) this.nw.reps = C.reps.slice();
			this.renderNew();
		};
		if (!v) return this.renderNew();
		if (APL_CUSTOMERS[v] && APL_CUSTOMERS[v].full) return apply(APL_CUSTOMERS[v]);
		if (!this.live) return apply(APL_CUSTOMERS[v] || { label: v, contacts: [], addr: "" });
		frappe.call({
			method: APL_METHOD + "get_customer_info",
			args: { customer: v },
			callback: (r) => apply(r.message || { label: v, contacts: [], addr: "" }),
		});
	}

	// =====================================================================
	// Appointment page — approved screen 2
	//   header · Assign & confirm time (while scheduled) · Visit Progress ·
	//   KPI tiles · Description points · People · right column (Business
	//   Requirement, Lead / Opportunity, Customer, From the Call, Activity).
	//   Clicks use data-d2 (bound in bindDetail2).
	// =====================================================================
	renderDetail(name) {
		const esc = frappe.utils.escape_html, r = (this.rows || []).find((x) => x.id === name);
		const $v = this.$content.find("#apl-detail-view");
		const crumb = (id) => `<div style="height:32px;display:flex;align-items:center;font-size:12px;color:#6b7190"><a href="#" data-go="list" style="color:#6b7190;text-decoration:none">‹ Appointments</a>${id ? `<span style="margin:0 8px">›</span><b style="color:#161a33">${esc(id)}</b>` : ""}</div>`;
		this.avEnsureStyle();
		if (!r) { $v.html(`<div class="apv" style="padding:0 2px">${crumb(name)}<div style="background:#fff;border:1px solid #e6e9f2;border-radius:12px;padding:40px;text-align:center;color:#6b7190;font-size:13px">Appointment ${esc(name)} not found.</div></div>`); return; }
		if (!this.d2 || this.d2.id !== r.id) this.d2 = { id: r.id, ddOpen: false, ddQ: "", ddF: "all", editSlot: null, slotDraft: null, noteDraft: "", noteTag: "General" };
		const vd = this.vdOf(r);
		if (!vd) { $v.html(`<div class="apv">${crumb(r.id)}<div style="background:#fff;border:1px solid #e6e9f2;border-radius:12px;padding:40px;text-align:center;color:#6b7190;font-size:13px">Loading appointment…</div></div>`); return; }

		if (this.d2.wiz && this.avStatus(r) === "In meeting") return this.renderWizard(r, vd);
		if (this.d2.wiz) this.d2.wiz = null;
		const d = this.d2, today = frappe.datetime.get_today();
		const st = this.avStatus(r), sched = st === "Scheduled", meeting = st === "In meeting", done = st === "Completed", cancelled = st === "Cancelled";
		const reps = this.repsOf(r);
		const ty = this.avTy(r.type), pc = this.avCol(r.customer);
		const TT = (m) => this.addMin("00:00", m);
		const len = (a, b) => Math.max(15, this.avMin(b) - this.avMin(a)) || 60;
		const slots = [{ date: r.date, from: r.from, to: r.to }].concat(r.slot2 && r.slot2.date ? [r.slot2] : []);
		const hasConfirmField = r.slot_confirmed !== null && r.slot_confirmed !== undefined;
		const conf = slots.length === 1 || r.slot_confirmed ? 0 : null;
		const sFmt = (s) => `${this.avFmt(s.date, { weekday: "short", day: "2-digit", month: "short" })}, ${s.from} – ${s.to}`;
		const pill = (bg, fg) => `display:inline-flex;align-items:center;border-radius:999px;padding:2px 9px;font-size:11px;font-weight:700;white-space:nowrap;flex-shrink:0;background:${bg};color:${fg}`;
		const tg = (bg, fg) => `display:inline-block;border-radius:5px;padding:1px 7px;font-size:10px;font-weight:700;white-space:nowrap;background:${bg};color:${fg}`;
		const avS = (nm, size, round) => { const c = this.avCol(nm); return `width:${size}px;height:${size}px;border-radius:${round === false ? "8px" : "50%"};flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:${size > 26 ? 10 : 9}px;font-weight:700;background:${c[0]};color:${c[1]}`; };
		const person = (u) => APL_PEOPLE.find((p) => p.user === u) || { user: u, name: aplRep(u), designation: "" };
		const contacts = vd.contacts || [], attended = vd.attended || [];
		const attNames = contacts.filter((c) => attended.indexOf(c.value) >= 0).map((c) => c.label);
		const nTeam = reps.length, nCust = attNames.length;
		const call = this.avCall(r), callInfo = vd.call;
		const busyOf = (u, s) => this.busyRow(u, s.date, s.from, s.to, r.id);
		const card = "background:#fff;border:1px solid #e6e9f2;border-radius:12px;padding:12px 16px;min-width:0;box-sizing:border-box";
		const btnP = "height:32px;padding:0 14px;border-radius:8px;border:none;background:#2f4de0;color:#fff;font-size:12px;font-weight:700;display:flex;align-items:center;gap:6px;cursor:pointer";
		const btnS = "height:32px;padding:0 14px;border-radius:8px;border:1px solid #c7d0f5;background:#fff;color:#2f4de0;font-size:12px;font-weight:700;display:flex;align-items:center;gap:6px;cursor:pointer";
		const plus = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg>`;
		const oppPending = done && r.outcome === "Opp pending";
		const oppId = r.opportunity || vd.opportunity || "", leadId = r.lead || vd.lead || (vd.br && vd.br.lead) || "";
		const oppMade = !!(oppId || leadId);

		// ---- header actions
		const canCheck = nTeam && conf !== null && r.date <= today;
		const checkHint = !nTeam ? "Assign a sales person first" : conf === null ? "Confirm a time slot first" : r.date > today ? `Check-in opens on ${this.avFmt(r.date, { weekday: "short", day: "2-digit", month: "short" })}` : "";
		let actions = "";
		if (sched) actions = `<button type="button" data-d2="checkin" title="${esc(checkHint || "Records time and location")}" style="${btnP}${canCheck ? "" : ";background:#c7cfee;cursor:not-allowed"}"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"></path><circle cx="12" cy="9.5" r="2.5"></circle></svg>Check in at location</button>${checkHint ? `<span style="font-size:11px;color:#b45309;font-weight:600">${esc(checkHint)}</span>` : ""}`;
		else if (meeting) actions = `<button type="button" data-d2="complete" style="${btnP}"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5l10 -10"></path></svg>Complete Visit</button>`;
		else if (oppPending) actions = `<span style="display:flex;gap:8px"><button type="button" data-d2="lead" style="${btnS}">${plus}Create Lead</button><button type="button" data-d2="opp" style="${btnP}">${plus}Create Opportunity</button></span>`;
		else if (oppMade) actions = `<button type="button" data-d2="openopp" data-v="${esc(oppId || leadId)}" data-k="${oppId ? "Opportunity" : "Lead"}" style="${btnP};background:#047857">Open ${esc(oppId || leadId)} ↗</button>`;
		const stPill = sched ? ["#e8edff", "#2f4de0"] : meeting ? ["#e0f2fe", "#0369a1"] : done ? ["#d9f7ea", "#065f46"] : ["#f1f3f9", "#4b5270"];

		const header = `
		<div style="${card};padding:14px 16px;display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start">
			<span style="width:58px;height:58px;border-radius:12px;background:${pc[1]};color:#fff;display:flex;align-items:center;justify-content:center;font-family:Syne,sans-serif;font-size:21px;font-weight:700;flex-shrink:0">${esc(this.ini(r.customer))}</span>
			<div style="flex:1 1 320px;min-width:0">
				<span style="${tg(ty[0], ty[1])}">${esc(r.type === "Other" && r.other_type ? r.other_type : r.type)}</span>
				<div style="font-family:Syne,sans-serif;font-size:19px;font-weight:700;margin-top:3px">${esc(r.customer)}</div>
				<div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:3px;font-size:11px;color:#4b5270"><b style="color:#2f4de0">${esc(r.id)}</b>${call ? `<span>From call <a href="#" data-av-call="${esc(call)}" style="color:#2f4de0;font-weight:700;text-decoration:none">${esc(call)}</a></span>` : ""}<span style="color:#c3c9de">|</span><span style="${conf === null ? "color:#b45309;font-weight:600" : ""}">${esc(conf === null ? `${slots.length} time slots proposed · not confirmed` : sFmt(slots[0]))}</span><span style="color:#c3c9de">|</span><span>${esc(this.avLoc(r))}</span></div>
				<div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:5px;font-size:11px;color:#4b5270"><span>Contact: <b style="color:${nCust ? "#161a33" : "#b45309"}">${esc(nCust ? attNames.join(", ") : "Not confirmed")}</b></span><span style="color:#c3c9de">|</span><span>Our team: <b style="color:${nTeam ? "#161a33" : "#b45309"}">${esc(nTeam ? reps.map(aplRep).join(", ") : "Not assigned")}</b></span></div>
				${r.subject ? `<div style="margin-top:5px;font-size:12px;color:#2a3050">${esc(r.subject)}</div>` : ""}
			</div>
			<div style="display:flex;flex-direction:column;align-items:flex-end;gap:10px;flex-shrink:0">
				<span style="display:inline-flex;align-items:center;gap:5px;border-radius:999px;padding:3px 10px;font-size:11px;font-weight:700;background:${stPill[0]};color:${stPill[1]}">● ${esc(st)}</span>
				${actions}
			</div>
		</div>`;

		// ---- Assign & confirm time
		let assign = "";
		if (sched) {
			const noTeam = !nTeam;
			const cands = (APL_PEOPLE.length ? APL_PEOPLE : APL_REPS.map((u) => ({ user: u, name: aplRep(u), team: "", designation: "" })))
				.filter((p) => reps.indexOf(p.user) < 0)
				.map((p) => { const bs = slots.map((s) => busyOf(p.user, s)); return { p, bs, free: bs.filter((b) => !b).length }; })
				.filter((c) => { const q = (d.ddQ || "").trim().toLowerCase(); return (!q || `${c.p.name} ${c.p.team} ${c.p.designation}`.toLowerCase().includes(q)) && (d.ddF === "all" || (d.ddF === "any" ? c.free > 0 : c.free === slots.length)); })
				.sort((a, b) => b.free - a.free || a.p.name.localeCompare(b.p.name));
			const total = (APL_PEOPLE.length || APL_REPS.length) - nTeam;
			const dd = d.ddOpen ? `
				<div role="listbox" style="position:absolute;top:calc(100% + 6px);left:0;width:max(100%,340px);max-width:92vw;z-index:40;background:#fff;border:1px solid #e6e9f2;border-radius:12px;box-shadow:0 14px 36px rgba(29,43,134,.16);display:flex;flex-direction:column">
					<div style="padding:8px 8px 6px;display:flex;flex-direction:column;gap:6px;border-bottom:1px solid #f1f3f8">
						<input id="apl-d2-q" class="apv-ei" aria-label="Search people" value="${esc(d.ddQ || "")}" placeholder="Search name or team" style="height:34px;width:100%">
						<span style="display:flex;gap:4px">${[["all", "All"], ["any", "Free for a slot"], ["both", slots.length > 1 ? "Free for both" : "Free"]].map(([k, l]) => `<button type="button" data-d2="ddf" data-v="${k}" style="height:24px;padding:0 9px;border-radius:999px;font-size:11px;font-weight:600;cursor:pointer;${d.ddF === k ? "border:1.5px solid #2f4de0;background:#eef2ff;color:#2f4de0" : "border:1px solid #e3e7f1;background:#fff;color:#4b5270"}">${l}</button>`).join("")}</span>
					</div>
					<div style="max-height:280px;overflow-y:auto;padding:4px 0">
						${cands.map((c) => `<button type="button" role="option" data-d2="assign" data-v="${esc(c.p.user)}" class="apv-rw" style="width:100%;display:flex;align-items:center;gap:8px;padding:7px 10px;border:none;background:transparent;text-align:left;color:#161a33;cursor:pointer">
							<span style="${avS(c.p.name, 24)}">${esc(this.ini(c.p.name))}</span>
							<span style="flex-grow:1;min-width:0"><b style="display:block;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.p.name)}</b><span style="display:block;font-size:10.5px;color:#6b7190">${esc(c.p.designation || c.p.team || "")}</span></span>
							<span style="display:flex;gap:4px;flex-shrink:0">${c.bs.map((b, i) => `<span title="${esc(b ? `${b.customer} · ${b.from}–${b.to}` : `No appointment at ${slots[i].from}`)}" style="display:inline-flex;align-items:center;gap:5px;border-radius:999px;padding:2px 8px;font-size:10px;font-weight:700;background:${b ? "#fff1f2" : "#ecfdf5"};color:${b ? "#be123c" : "#047857"}"><span style="width:6px;height:6px;border-radius:50%;background:${b ? "#e11d48" : "#10b981"}"></span>${slots.length > 1 ? `Opt ${i + 1} · ` : ""}${b ? "Busy" : "Free"}</span>`).join("")}</span></button>`).join("") || `<div style="padding:16px;text-align:center;font-size:12px;color:#8a90ad">No one matches</div>`}
					</div>
					<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 10px;border-top:1px solid #f1f3f8;font-size:10.5px;color:#6b7190"><span>${cands.length} of ${total} people</span><span style="display:flex;gap:8px;align-items:center"><span style="display:inline-flex;align-items:center;gap:4px"><span style="width:6px;height:6px;border-radius:50%;background:#10b981"></span>Free</span><span style="display:inline-flex;align-items:center;gap:4px"><span style="width:6px;height:6px;border-radius:50%;background:#e11d48"></span>Busy</span></span></div>
				</div>` : "";
			const slotCards = slots.map((s, i) => {
				const isC = conf === i, other = conf !== null && !isC, editing = d.editSlot === i;
				const av = reps.map((u) => { const b = busyOf(u, s); return { u, b }; });
				const anyBusy = av.some((x) => x.b), cant = noTeam || anyBusy || isC;
				const tag = isC ? ["Confirmed", "#d9f7ea", "#065f46"] : noTeam ? ["Waiting", "#f1f3f9", "#4b5270"] : anyBusy ? ["Clash", "#ffe4e6", "#be123c"] : ["All free", "#e3f7ee", "#047857"];
				let body;
				if (editing) {
					const sd = d.slotDraft || { date: s.date, from: s.from, dur: len(s.from, s.to) };
					const days = [...new Set([sd.date].concat(this.workDays(10)))].sort();
					const times = [...new Set([sd.from].concat(this.dayTimes(sd.date)))].sort();
					const durs = [...new Set([30, 60, 90, 120, Number(sd.dur)])].sort((a, b) => a - b);
					body = `<div style="display:flex;flex-direction:column;gap:6px;margin-top:8px">
						<select class="apv-ei" data-d2s="date" aria-label="Day" style="height:34px">${days.map((x) => `<option value="${x}" ${x === sd.date ? "selected" : ""}>${esc(this.avFmt(x, { weekday: "short", day: "2-digit", month: "short" }))}</option>`).join("")}</select>
						<span style="display:flex;gap:6px"><select class="apv-ei" data-d2s="from" aria-label="Start time" style="height:34px;flex:1">${times.map((x) => `<option ${x === sd.from ? "selected" : ""}>${x}</option>`).join("")}</select>
							<select class="apv-ei" data-d2s="dur" aria-label="Duration" style="height:34px;flex:1">${durs.map((m) => `<option value="${m}" ${m === Number(sd.dur) ? "selected" : ""}>${m < 60 ? m + " min" : m / 60 + " hr"}</option>`).join("")}</select></span>
						<span style="display:flex;justify-content:flex-end;gap:6px"><button type="button" data-d2="slotcancel" style="height:30px;padding:0 12px;border-radius:7px;border:1px solid #d5dbec;background:#fff;color:#2a3050;font-size:12px;font-weight:600;cursor:pointer">Cancel</button><button type="button" data-d2="slotdone" data-v="${i}" style="height:30px;padding:0 12px;border-radius:7px;border:none;background:#2f4de0;color:#fff;font-size:12px;font-weight:700;cursor:pointer">Done</button></span>
					</div>`;
				} else {
					body = `<div style="font-family:Syne,sans-serif;font-size:18px;font-weight:700;margin-top:6px">${esc(this.avFmt(s.date, { weekday: "long", day: "2-digit", month: "short" }))}</div>
						<div style="font-size:13px;font-weight:600;color:#2a3050">${esc(s.from)} – ${esc(s.to)}</div>
						<div style="display:flex;flex-direction:column;gap:4px;margin:10px 0">
							${av.map((x) => `<div style="display:flex;align-items:center;gap:6px;font-size:11px"><span style="width:7px;height:7px;border-radius:50%;flex-shrink:0;background:${x.b ? "#e11d48" : "#10b981"}"></span><b>${esc(aplRep(x.u).split(" ")[0])}</b><span style="color:${x.b ? "#be123c" : "#047857"}">${esc(x.b ? `busy · ${x.b.customer}` : "free")}</span></div>`).join("")}
							${noTeam ? `<span style="font-size:11px;color:#8a90ad">Assign someone to check availability</span>` : ""}
						</div>
						<div style="display:flex;align-items:center;gap:8px">
							<button type="button" data-d2="confirm" data-v="${i}" ${cant ? "disabled" : ""} style="height:32px;padding:0 12px;border-radius:8px;border:none;font-size:12px;font-weight:700;${isC ? "background:#10b981;color:#fff" : cant ? "background:#e3e7f3;color:#9aa1bd;cursor:not-allowed" : "background:#2f4de0;color:#fff;cursor:pointer"}">${isC ? "✓ Confirmed" : "Confirm this slot"}</button>
							${isC ? "" : `<button type="button" data-d2="slotedit" data-v="${i}" style="border:none;background:transparent;padding:0;color:#2f4de0;font-size:11px;font-weight:700;cursor:pointer">Edit</button>`}
						</div>`;
				}
				return `<div style="padding:12px 14px;border-radius:12px;${isC ? "border:1.5px solid #10b981;background:#f0fdf7" : other ? "border:1px solid #e6e9f2;background:#fbfbfd;opacity:.6" : "border:1px solid #dde2f3;background:#fff"}">
					<div style="display:flex;justify-content:space-between;align-items:center;gap:6px"><span style="font-size:10px;font-weight:700;letter-spacing:.6px;color:#8a90ad">${slots.length > 1 ? `OPTION ${i + 1}` : "TIME"}</span><span style="${pill(tag[1], tag[2])}">${tag[0]}</span></div>${body}</div>`;
			}).join("");
			assign = `
			<div style="${card};padding:16px 18px;border-color:#c7d2fe;box-shadow:0 0 0 3px rgba(47,77,224,.06)">
				<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:14px">
					<span><span style="display:block;font-size:15px;font-weight:700">Assign &amp; confirm time</span><span style="display:block;font-size:11px;color:#6b7190;margin-top:2px">${slots.length > 1 ? "Customer gave two time slots. Assign who will visit, then confirm the slot that suits them." : "Assign who will visit and check they are free at this time."}</span></span>
					<span style="${conf !== null && !noTeam ? pill("#d9f7ea", "#065f46") : pill("#fff1d6", "#b45309")}">${noTeam ? "Assign a person" : conf === null ? "Confirm a slot" : "Confirmed"}</span>
				</div>
				<div style="display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start">
					<div style="flex:1 1 240px;min-width:0">
						<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><span style="width:24px;height:24px;border-radius:7px;background:#eef2ff;color:#2f4de0;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700">1</span><b style="font-size:13px">Assigned to</b></div>
						${reps.map((u) => { const p = person(u); return `<div style="display:flex;align-items:center;gap:8px;padding:6px 8px;margin-bottom:6px;border-radius:9px;background:#f6f8fc;font-size:12px"><span style="${avS(p.name, 24)}">${esc(this.ini(p.name))}</span><span style="flex-grow:1;min-width:0"><b style="display:block">${esc(p.name)}</b><span style="display:block;font-size:11px;color:#6b7190">${esc(p.designation || p.team || "")}</span></span><button type="button" data-d2="unassign" data-v="${esc(u)}" aria-label="Remove" title="Remove" style="width:24px;height:24px;border-radius:6px;border:none;background:transparent;color:#9aa1bd;padding:0;font-size:14px;cursor:pointer">×</button></div>`; }).join("")}
						${noTeam ? `<div style="padding:8px 10px;margin-bottom:6px;border-radius:9px;border:1px dashed #f6d9a8;background:#fffaf0;font-size:12px;color:#92400e">No one assigned yet</div>` : ""}
						<div class="apl-d2-dd" style="position:relative;margin-top:6px">
							<button type="button" data-d2="dd" aria-haspopup="listbox" style="width:100%;height:36px;box-sizing:border-box;display:flex;align-items:center;gap:8px;padding:0 10px;border-radius:8px;border:1px solid ${d.ddOpen ? "#2f4de0" : "#dde2f3"};background:#fff;color:#6b7190;font-size:12px;text-align:left;cursor:pointer">
								<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="8" r="4"></circle><path d="M3 21v-1a6 6 0 0 1 12 0v1M19 8v6M16 11h6"></path></svg>
								<span style="flex-grow:1">${nTeam ? "Add another person…" : "Choose who will visit…"}</span>
								<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6l6 -6"></path></svg></button>
							${dd}
						</div>
					</div>
					<div style="flex:999 1 420px;min-width:0">
						<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px"><span style="display:flex;align-items:center;gap:8px"><span style="width:24px;height:24px;border-radius:7px;background:#eef2ff;color:#2f4de0;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700">2</span><b style="font-size:13px">Customer's time slots</b></span>${conf !== null && slots.length > 1 && hasConfirmField ? `<button type="button" data-d2="unconfirm" style="border:none;background:transparent;padding:0;color:#2f4de0;font-size:12px;font-weight:700;cursor:pointer">Change slot</button>` : conf !== null ? `<button type="button" data-d2="slotedit" data-v="0" style="border:none;background:transparent;padding:0;color:#2f4de0;font-size:12px;font-weight:700;cursor:pointer">Change time</button>` : ""}</div>
						<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px">${slotCards}</div>
						${conf !== null && slots.length === 1 && d.editSlot === null ? `<button type="button" data-d2="add2" style="margin-top:8px;border:none;background:transparent;padding:0;color:#2f4de0;font-size:12px;font-weight:700;cursor:pointer">＋ Offer a second time</button>` : ""}
					</div>
				</div>
			</div>`;
		}

		// ---- Visit Progress + KPIs
		const nowHM = this.nowStr().slice(11, 16);
		const PS = [["Scheduled", conf === null ? "Time not confirmed" : sFmt(slots[0])], ["Checked in", sched ? "—" : `${r.checkin || "—"} · at location`], ["In meeting", sched ? "—" : done ? `${r.checkin || ""} – ${r.checkout || ""}` : `since ${r.checkin || "—"}`], ["Completed", done ? r.checkout || "✓" : "—"]];
		const reached = sched || cancelled ? 1 : meeting ? 3 : 4;
		const prog = PS.map((p, i) => {
			const n = i + 1, ok = n < reached || (done && n === 4), cur = n === reached && !done;
			return `<div style="flex:1;display:flex;flex-direction:column;align-items:center;position:relative;min-width:0">
				${i ? `<span style="position:absolute;top:14px;right:50%;width:100%;height:2px;background:${n <= reached ? "#10b981" : "#e3e7f3"}"></span>` : ""}
				<span style="position:relative;z-index:1;width:28px;height:28px;border-radius:50%;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;${ok ? "background:#10b981;color:#fff;border:2px solid #10b981" : cur ? "background:#fff;color:#2f4de0;border:2px solid #2f4de0;box-shadow:0 0 0 4px rgba(47,77,224,.12)" : "background:#fff;color:#9aa1bd;border:2px solid #e3e7f3"}">${ok ? "✓" : n}</span>
				<span style="font-size:13px;margin-top:7px;font-weight:${cur ? 700 : 600};color:${cur ? "#161a33" : ok ? "#2a3050" : "#8a90ad"}">${p[0]}</span>
				<span style="font-size:11px;color:#6b7190;margin-top:2px;text-align:center">${esc(p[1])}</span></div>`;
		}).join("");
		const mins = !sched && r.checkin ? Math.max(0, this.avMin(done && r.checkout ? r.checkout : nowHM) - this.avMin(r.checkin)) : null;
		const spent = mins === null || (!done && r.date !== today) ? "—" : mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`;
		const people = sched ? 0 : nCust + nTeam;

		// ---- Description points
		const TAGC = { "General": ["#f1f3f9", "#4b5270"], "Current setup": ["#e0f2fe", "#0369a1"], "Decision": ["#f3e8ff", "#6d28d9"], "Budget": ["#e3f7ee", "#047857"], "Concern": ["#ffe4e6", "#be123c"] };
		const notes = vd.notes || [], canNote = !sched && !done && !cancelled;
		const whenTxt = (at) => (at.slice(0, 10) === today ? "Today, " + at.slice(11, 16) : `${this.avFmt(at.slice(0, 10), { day: "2-digit", month: "short" })}, ${at.slice(11, 16)}`);
		const descCard = `
			<div style="${card}">
				<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px"><span style="font-size:14px;font-weight:700">Description</span><span style="${pill("#eef2ff", "#2f4de0")}">${notes.length} point${notes.length === 1 ? "" : "s"}</span></div>
				${canNote ? `<div style="border:1px solid #dde2f3;border-radius:10px;background:#fff;overflow:hidden;margin-bottom:4px">
					<textarea id="apl-d2-note" aria-label="Add to description" placeholder="Describe what was discussed in the meeting…" style="display:block;width:100%;box-sizing:border-box;height:64px;border:none;padding:10px 12px;font-size:13px;line-height:1.5;color:#161a33;resize:none;outline:none;font-family:inherit">${esc(d.noteDraft || "")}</textarea>
					<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px 6px 12px;border-top:1px solid #eef1fb;background:#fbfcff">
						<span style="display:flex;flex-wrap:wrap;gap:4px">${Object.keys(TAGC).map((t) => { const on = d.noteTag === t; return `<button type="button" data-d2="tag" data-v="${esc(t)}" style="height:24px;padding:0 8px;border-radius:999px;font-size:11px;font-weight:600;cursor:pointer;${on ? `border:1.5px solid ${TAGC[t][1]};background:${TAGC[t][0]};color:${TAGC[t][1]}` : "border:1px solid #e3e7f1;background:#fff;color:#6b7190"}">${t}</button>`; }).join("")}</span>
						<button type="button" data-d2="addnote" class="apl-d2-add" style="height:30px;padding:0 12px;border-radius:7px;border:none;color:#fff;font-size:12px;font-weight:700;cursor:pointer;background:${(d.noteDraft || "").trim() ? "#2f4de0" : "#c7cfee"}">Add</button>
					</div></div>` : ""}
				${sched ? `<div style="padding:14px;border:1px dashed #dde2f3;border-radius:10px;text-align:center;color:#8a90ad;font-size:12px">Check in to add the description</div>` : ""}
				${notes.map((n) => `<div style="display:flex;gap:10px;padding:10px 0;border-bottom:1px solid #f1f3f8">
					<span style="${avS(n.by_name, 28)}">${esc(this.ini(n.by_name))}</span>
					<div style="flex-grow:1;min-width:0"><div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px"><b style="font-size:12px">${esc(n.by_name)}</b><span style="font-size:11px;color:#8a90ad">${esc(whenTxt(n.at))}</span>${n.tag !== "General" ? `<span style="${tg((TAGC[n.tag] || TAGC.General)[0], (TAGC[n.tag] || TAGC.General)[1])}">${esc(n.tag)}</span>` : ""}</div>
						<div style="font-size:13px;line-height:1.55;color:#2a3050;margin-top:3px;white-space:pre-line">${esc(n.text)}</div></div>
					${canNote && n.mine ? `<button type="button" data-d2="delnote" data-v="${esc(n.id)}" aria-label="Delete" title="Delete" style="width:26px;height:26px;flex-shrink:0;border-radius:7px;border:none;background:transparent;color:#9aa1bd;padding:0;font-size:15px;cursor:pointer">×</button>` : ""}
				</div>`).join("")}
				${r.description ? `<div style="padding:10px 0 2px;font-size:12px;color:#6b7190;line-height:1.5;white-space:pre-line"><b style="color:#4b5270">Agenda from booking:</b> ${esc(r.description)}</div>` : ""}
			</div>`;

		// ---- People
		const ppOk = nTeam > 0 && nCust > 0;
		const peopleCard = `
			<div style="${card}">
				<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px"><span style="font-size:14px;font-weight:700">People</span><span style="${ppOk ? pill("#d9f7ea", "#065f46") : pill("#fff1d6", "#b45309")}">${ppOk ? "Confirmed" : "Not confirmed"}</span></div>
				${sched && !ppOk ? `<div style="padding:8px 10px;margin-bottom:8px;border-radius:8px;background:#fffaf0;border:1px solid #f6d9a8;font-size:11px;color:#92400e;line-height:1.5">${!nCust ? "Tick the customer contacts who will attend." : "Assign who from our team will visit (above)."}</div>` : ""}
				<div style="display:flex;justify-content:space-between;align-items:center;margin:4px 0"><span style="font-size:11px;color:#6b7190;font-weight:700;letter-spacing:.5px">OUR TEAM</span><span style="font-size:11px;color:#6b7190">${nTeam ? nTeam + " assigned" : "Not assigned"}</span></div>
				${reps.map((u) => { const p = person(u); return `<div style="display:flex;align-items:center;gap:8px;padding:5px 0;font-size:12px"><span style="${avS(p.name, 24)}">${esc(this.ini(p.name))}</span><b style="flex-grow:1;min-width:0">${esc(p.name)}</b><span style="font-size:11px;color:#6b7190">${esc(p.designation || p.team || "")}</span></div>`; }).join("")}
				${!nTeam ? `<div style="font-size:11px;color:#8a90ad;padding:2px 0 4px">${sched ? "Assign in “Assign &amp; confirm time” above" : "Nobody was assigned"}</div>` : ""}
				<div style="display:flex;justify-content:space-between;align-items:center;margin:10px 0 4px"><span style="font-size:11px;color:#6b7190;font-weight:700;letter-spacing:.5px">CUSTOMER</span><span style="font-size:11px;color:#6b7190">${nCust ? nCust + " attending" : "None confirmed"}</span></div>
				${contacts.map((c) => {
			const on = attended.indexOf(c.value) >= 0; return `<button type="button" data-d2="att" data-v="${esc(c.value)}" ${done || cancelled ? "disabled" : ""} style="width:100%;display:flex;align-items:center;gap:8px;padding:6px 0;border:none;background:transparent;text-align:left;font-size:12px;color:#161a33;cursor:${done || cancelled ? "default" : "pointer"}">
					<span style="width:16px;height:16px;flex-shrink:0;border-radius:4px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;color:#fff;border:1.5px solid ${on ? "#2f4de0" : "#c3c9de"};background:${on ? "#2f4de0" : "#fff"}">${on ? "✓" : ""}</span>
					<span style="width:24px;height:24px;border-radius:50%;background:#e0f2fe;color:#0369a1;display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:700;flex-shrink:0">${esc(this.ini(c.label))}</span>
					<span style="flex-grow:1;min-width:0"><b style="display:block">${esc(c.label)}</b><span style="display:block;font-size:11px;color:#6b7190">${esc(c.designation || c.phone || c.email || "")}</span></span>
					${c.dm ? `<span style="${tg("#f3e8ff", "#6d28d9")}">Decision maker</span>` : ""}</button>`;
		}).join("") || `<div style="font-size:11px;color:#8a90ad;padding:2px 0">No contacts on this ${esc((vd.party && vd.party.type || "customer").toLowerCase())}</div>`}
			</div>`;

		// ---- right column
		const br = vd.br;
		const brCard = !sched && !cancelled ? `
			<div style="${card}">
				<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><span style="font-size:13px;font-weight:700">Business Requirement</span><span style="${tg(br ? "#d9f7ea" : "#f1f3f9", br ? "#065f46" : "#4b5270")}">${br ? "Created" : "Not created"}</span></div>
				${br ? `<button type="button" data-d2="openbr" data-v="${esc(br.name)}" style="width:100%;display:flex;align-items:center;gap:10px;padding:2px 0 0;border:none;background:transparent;text-align:left;cursor:pointer"><span style="width:34px;height:34px;border-radius:9px;background:#eef2ff;color:#2f4de0;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex-shrink:0">BR</span><span style="flex-grow:1;min-width:0"><b style="display:block;color:#2f4de0">${esc(br.name)}</b><span style="display:block;font-size:11px;color:#4b5270">${br.reqs} requirement${br.reqs === 1 ? "" : "s"} · from this visit · Source: Meeting</span></span><span style="font-size:12px;font-weight:700;color:#2f4de0">Open ↗</span></button>`
				: `<div style="font-size:12px;color:#4b5270;line-height:1.5;margin-bottom:10px">Capture what the customer needs from this visit — requirements, products and tasks. The description is copied in.</div><button type="button" data-d2="newbr" style="${btnS};width:100%;justify-content:center;height:36px">${plus}Create Business Requirement</button>`}
			</div>` : "";
		const pendCard = oppPending && !oppMade ? `
			<div style="${card};border-color:#f6d9a8">
				<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><span style="font-size:13px;font-weight:700">Lead / Opportunity</span><span style="${tg("#fff1d6", "#92400e")}">Pending</span></div>
				<div style="font-size:12px;color:#4b5270;line-height:1.5">Visit is complete and the customer has a requirement. Create a <b>Lead</b> if the customer still has to confirm, or an <b>Opportunity</b> if they already confirmed.</div>
				<div style="margin:8px 0 10px;font-size:11px;color:#6b7190">${notes.length} description point${notes.length === 1 ? "" : "s"} · ${nCust + nTeam} people met</div>
				<div style="display:flex;gap:8px"><button type="button" data-d2="lead" style="${btnS};flex:1;justify-content:center;height:36px">Create Lead</button><button type="button" data-d2="opp" style="${btnP};flex:1;justify-content:center;height:36px">Create Opportunity</button></div>
			</div>` : "";
		const madeList = [].concat(leadId ? [["LEAD", leadId, "Lead", "#eef2ff", "#2f4de0"]] : [], oppId ? [["OPP", oppId, "Opportunity", "#ecfdf5", "#047857"]] : []);
		const madeCard = madeList.length ? `
			<div style="${card};border-color:#a7e8cb">
				<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><span style="font-size:13px;font-weight:700">Leads &amp; opportunities</span><span style="${tg("#d9f7ea", "#065f46")}">${[leadId ? "1 lead" : "", oppId ? "1 opportunity" : ""].filter(Boolean).join(" · ")}</span></div>
				${madeList.map((m) => `<div style="padding:8px 0;border-top:1px solid #f1f3f8;display:flex;align-items:center;gap:10px"><span style="width:34px;height:34px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:700;flex-shrink:0;background:${m[3]};color:${m[4]}">${m[0]}</span><span style="flex-grow:1;min-width:0"><b style="display:block;color:#2f4de0">${esc(m[1])}</b><span style="display:block;font-size:11px;color:#4b5270">${m[2]} · from this visit</span></span><a href="#" data-d2="openopp" data-v="${esc(m[1])}" data-k="${m[2]}" style="font-size:11px;font-weight:600;color:#2f4de0;text-decoration:none">Open</a></div>`).join("")}
			</div>` : "";
		const outCard = done && !oppPending && !oppMade && r.outcome ? `
			<div style="${card}"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><span style="font-size:13px;font-weight:700">Outcome</span><span style="${tg("#fff1d6", "#92400e")}">${esc(r.outcome)}</span></div><div style="font-size:12px;color:#4b5270">${esc(r.outcome === "No requirement" ? "Closed with no requirement" : r.outcome)}</div></div>` : "";
		const kv = (k, v, last) => `<div style="display:flex;justify-content:space-between;gap:10px;padding:7px 0;${last ? "" : "border-bottom:1px solid #f1f3f8"}"><span style="color:#6b7190">${k}</span><b style="text-align:right">${esc(v || "—")}</b></div>`;
		const party = vd.party || {};
		const mainContact = (contacts.find((c) => (r.contacts || [])[0] === c.value) || {}).label || (r.contact_names || [])[0] || r.contact || "";
		const custCard = `<div style="${card}"><span style="display:block;font-size:13px;font-weight:700;margin-bottom:6px">Customer</span>${kv("Party", r.customer)}${kv("Type", party.type || r.party_type || "Customer")}${kv("Contact", mainContact)}${kv("Address", party.addr || r.location, true)}</div>`;
		const callCard = call ? `<div style="${card}"><span style="display:block;font-size:13px;font-weight:700;margin-bottom:6px">From the Call</span>
			<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><span style="background:#e8edff;color:#2f4de0;border-radius:6px;padding:2px 7px;font-size:10px;font-weight:700">CALL</span><a href="#" data-av-call="${esc(call)}" style="color:#2f4de0;font-weight:700;text-decoration:none">${esc(call)}</a>${callInfo && (callInfo.outcome || callInfo.status) ? `<span style="font-size:11px;color:#6b7190">· ${esc(callInfo.outcome || callInfo.status)}</span>` : ""}</div>
			<div style="font-size:12px;color:#4b5270;line-height:1.5">${esc(callInfo ? callInfo.notes || callInfo.subject || "" : "")}</div></div>` : "";
		const dotC = { created: "#2f4de0", info: "#0ea5e9" };
		const acts = (vd.acts || []).map((a) => `<div style="display:flex;gap:10px;padding:6px 0"><span style="width:8px;height:8px;border-radius:50%;flex-shrink:0;margin-top:5px;background:${/completed/i.test(a.t) ? "#10b981" : dotC[a.kind] || "#2f4de0"}"></span><span style="flex-grow:1;min-width:0"><span style="display:block;font-size:12px;font-weight:600">${esc(a.t)}</span><span style="display:block;font-size:11px;color:#6b7190">${esc(whenTxt(a.at))}${a.by ? " · " + esc(a.by) : ""}</span></span></div>`).join("");
		const actCard = `<div style="${card}"><span style="display:block;font-size:13px;font-weight:700;margin-bottom:8px">Activity</span>${acts || `<div style="font-size:12px;color:#8a90ad">No activity yet</div>`}</div>`;

		$v.html(`
		<div class="apv" style="font-size:12px">
			<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start">
				<div style="flex:999 1 640px;min-width:0;display:flex;flex-direction:column;gap:10px">
					${crumb(r.id)}
					${header}
					${cancelled ? `<div style="${card};text-align:center;color:#6b7190;padding:18px">This appointment was cancelled.</div>` : ""}
					${assign}
					<div style="${card}">
						<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><span style="display:flex;align-items:baseline;gap:10px"><span style="font-size:13px;font-weight:700">Visit Progress</span><span style="font-size:11px;color:#6b7190">Check-in records time and location</span></span><span style="font-size:11px;color:#6b7190">${sched ? "Not started" : meeting ? "Meeting in progress" : done ? `Completed${r.checkout ? " " + esc(r.checkout) : ""}` : "Cancelled"}</span></div>
						<div style="display:flex;align-items:flex-start">${prog}</div>
					</div>
					<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px">
						<div style="border-radius:10px;padding:10px 12px;background:#eef2ff"><div style="font-size:17px;font-weight:700;color:#1d2b86">${esc(conf === null ? "Not confirmed" : `${this.avFmt(slots[0].date, { weekday: "short", day: "2-digit", month: "short" })}, ${slots[0].from}`)}</div><div style="font-size:11px;color:#4b5270;margin-top:2px">${conf === null ? `${slots.length} slots proposed` : "Confirmed slot"}</div></div>
						<div style="border-radius:10px;padding:10px 12px;background:#f0f9ff"><div style="font-size:17px;font-weight:700;color:#0369a1">${esc(spent)}</div><div style="font-size:11px;color:#4b5270;margin-top:2px">Time at customer</div></div>
						<div style="border-radius:10px;padding:10px 12px;background:#fff4e6"><div style="font-size:17px;font-weight:700;color:#c2410c">${people}</div><div style="font-size:11px;color:#4b5270;margin-top:2px">People met</div></div>
					</div>
					<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px">${descCard}${peopleCard}</div>
				</div>
				<div style="flex:1 1 360px;max-width:100%;min-width:0;display:flex;flex-direction:column;gap:10px;padding-top:42px">
					${brCard}${pendCard}${madeCard}${outCard}${custCard}${callCard}${actCard}
				</div>
			</div>
		</div>`);
	}

	// visit data (notes, contacts, call, BR, activity) — loaded once per appointment and status
	vdOf(r) {
		this.vdCache = this.vdCache || {};
		const c = this.vdCache[r.id];
		if (c && c.status === r.status && c.reps === this.repsOf(r).join(",")) return c.data;
		if (!this.live) {
			const data = {
				notes: [], acts: [{ t: "Appointment created", at: `${r.date} 00:00`, by: "", kind: "created" }],
				party: { type: r.party_type || "Customer", name: r.party, label: r.customer, addr: r.location },
				contacts: (r.contacts || []).map((v, i) => ({ value: v, label: (r.contact_names || [])[i] || v })),
				attended: r.contacts || [], call: null, br: null,
			};
			this.vdCache[r.id] = { status: r.status, reps: this.repsOf(r).join(","), data };
			return data;
		}
		if (this.vdLoading === r.id) return c ? c.data : null;
		this.vdLoading = r.id;
		frappe.call({
			method: APL_METHOD + "get_visit",
			args: { name: r.id },
			callback: (res) => { this.vdLoading = null; this.setVd(r, res.message); },
			error: () => { this.vdLoading = null; },
		});
		const c2 = this.vdCache[r.id];
		return c2 ? c2.data : c ? c.data : null;
	}

	setVd(r, m) {
		if (!m) return;
		if (m.row) {
			Object.assign(r, m.row);
			(m.row.reps || []).forEach((u, i) => { if ((m.row.rep_names || [])[i]) APL_REP_NAMES[u] = m.row.rep_names[i]; });
		}
		this.vdCache = this.vdCache || {};
		this.vdCache[r.id] = { status: r.status, reps: this.repsOf(r).join(","), data: m };
		const id = decodeURIComponent(frappe.get_route()[1] || "");
		if (id === r.id) this.renderDetail(r.id);
	}

	d2Call(method, args, msg) {
		const r = this.curRow();
		if (!r) return;
		frappe.call({
			method: APL_METHOD + method,
			args: Object.assign({ name: r.id }, args || {}),
			freeze: true,
			callback: (res) => { this.setVd(r, res.message); if (msg) frappe.show_alert({ message: frappe.utils.escape_html(msg), indicator: "green" }, 3); },
		});
	}

	// =====================================================================
	// Complete Visit — approved screen (3 steps: Qualification · Outcome ·
	// Review) with Visit summary, Checklist and Source documents.
	// Opened from the appointment page; state in this.d2.wiz.
	// =====================================================================
	wizOpen(r) {
		let w = null;
		try { w = JSON.parse(localStorage.getItem("apl_cv_" + r.id) || "null"); } catch (e) { w = null; }
		this.d2.wiz = Object.assign({ step: 1, budget: "", decideBy: "", currentSetup: "", out: "opp", opp: "", followDate: "", followPurpose: "", reason: "" }, w || {});
		if (w) frappe.show_alert({ message: "Your draft was opened", indicator: "blue" }, 3);
		this.wizOpps = null;
		this.rerender();
		window.scrollTo(0, 0);
	}

	wizWarn(w) {
		if (w.step === 2 && w.out === "link" && !w.opp) return "Select the opportunity";
		if (w.step === 2 && w.out === "follow" && !w.followDate) return "Pick the next visit date";
		if (w.step === 2 && w.out === "follow" && w.followDate < frappe.datetime.get_today()) return "The next visit date is in the past";
		return "";
	}

	renderWizard(r, vd) {
		const esc = frappe.utils.escape_html, w = this.d2.wiz, today = frappe.datetime.get_today();
		const pc = this.avCol(r.customer), ty = this.avTy(r.type);
		const contacts = vd.contacts || [], attended = vd.attended || [];
		const att = contacts.filter((c) => attended.indexOf(c.value) >= 0);
		const reps = this.repsOf(r);
		const call = this.avCall(r), br = vd.br;
		const nowHM = this.nowStr().slice(11, 16);
		const mins = r.checkin ? Math.max(0, this.avMin(nowHM) - this.avMin(r.checkin)) : 0;
		const spent = mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`;
		const LAB = "font-size:12px;font-weight:600;color:#4b5270";
		const IN = "height:44px;box-sizing:border-box;border:1px solid #dde2f3;border-radius:10px;padding:0 12px;font-size:14px;color:#161a33;outline:none;width:100%;background:#fff;font-family:inherit";
		const sh = (n, t, sub) => `<div style="display:flex;align-items:center;gap:10px;margin-bottom:12px"><span style="width:24px;height:24px;border-radius:7px;background:#eef2ff;color:#2f4de0;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;flex-shrink:0">${n}</span><span style="font-size:14px;font-weight:700;color:#161a33">${t}</span><span style="font-size:12px;color:#8a90ad">${sub}</span></div>`;
		const OUTS = [["opp", "Opportunity identified", "Create it later from office"], ["link", "Add to existing opportunity", "Same deal is already open"], ["follow", "Follow-up visit needed", "Demo or second meeting first"], ["none", "No requirement", "Close the visit without a deal"]];
		const dfmt = (iso) => (iso ? this.avFmt(iso, { day: "numeric", month: "short", year: "numeric" }) : "—");
		const oppLabel = ((this.wizOpps || []).find((o) => o.value === w.opp) || {}).label || w.opp;
		const OUTV = {
			opp: ["Opportunity identified", "Saved as “Opportunity pending”. Create the lead or opportunity later from this appointment.", ["#fffaf0", "#f6d9a8", "#92400e"], ["#fff1d6", "#92400e"]],
			link: ["Add to existing opportunity", `This visit is linked to ${oppLabel || "the selected opportunity"}.`, ["#f5f7ff", "#dfe5fb", "#1d2b86"], ["#e8edff", "#2f4de0"]],
			follow: ["Follow-up visit needed", `A new appointment is created for ${dfmt(w.followDate)} with the same customer.`, ["#f0f9ff", "#bae6fd", "#0369a1"], ["#e0f2fe", "#0369a1"]],
			none: ["No requirement", "The visit is closed without an opportunity.", ["#f6f8fc", "#e3e7f1", "#4b5270"], ["#f1f3f9", "#4b5270"]],
		}[w.out];
		const warn = this.wizWarn(w);
		let body = "";
		if (w.step === 1) {
			body = `<div style="display:flex;flex-direction:column;gap:20px">
				<div>${sh(1, "Budget &amp; timeline", "Helps qualify the opportunity")}
					<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px">
						<label style="display:flex;flex-direction:column;gap:6px;margin:0"><span style="${LAB}">Budget (approx.)</span><input data-wf="budget" value="${esc(w.budget)}" placeholder="₹" style="${IN}"></label>
						<label style="display:flex;flex-direction:column;gap:6px;margin:0"><span style="${LAB}">Decision expected by</span><input type="date" data-wf="decideBy" value="${esc(w.decideBy)}" style="${IN}"></label>
						<label style="display:flex;flex-direction:column;gap:6px;margin:0"><span style="${LAB}">Current setup</span><input data-wf="currentSetup" value="${esc(w.currentSetup)}" style="${IN}"></label>
					</div></div>
				<div style="display:flex;align-items:flex-start;gap:12px;padding:12px 14px;border-radius:10px;background:#f6f8fc;border:1px solid #e6e9f2;font-size:12px;color:#4b5270;line-height:1.6">
					<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2f4de0" stroke-width="2" stroke-linecap="round" aria-hidden="true" style="flex-shrink:0;margin-top:2px"><circle cx="12" cy="12" r="9"></circle><path d="M12 8v4M12 16h.01"></path></svg>
					<span>Description and people were captured on the visit page. You will see them in Review; to change them, use <a href="#" data-w="close" style="font-weight:700;color:#2f4de0;text-decoration:none">Edit on visit page</a>.</span></div>
			</div>`;
		} else if (w.step === 2) {
			let extra = "";
			if (w.out === "opp") extra = `<div>${sh(2, "What happens next", "No opportunity is created now")}
				<div style="display:flex;align-items:flex-start;gap:12px;padding:14px 16px;border-radius:12px;background:#fffaf0;border:1px solid #f6d9a8">
					<span style="width:34px;height:34px;border-radius:9px;background:#fff1d6;color:#b45309;display:flex;align-items:center;justify-content:center;flex-shrink:0"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg></span>
					<span style="font-size:13px;color:#2a3050;line-height:1.6"><b style="display:block;color:#161a33">Saved as “Opportunity pending”</b>When you are back at office, open this appointment and click <b>Create Lead</b> (customer still to confirm) or <b>Create Opportunity</b> (customer confirmed). ${br ? `The ${br.reqs} requirement${br.reqs === 1 ? "" : "s"} of ${esc(br.name)} are copied into it then.` : "The description points are copied into it then."}</span></div></div>`;
			if (w.out === "link") {
				if (this.wizOpps === null) {
					this.wizOpps = [];
					frappe.call({ method: APL_METHOD + "get_party_opps", args: { name: r.id }, callback: (res) => { this.wizOpps = res.message || []; this.rerender(); } });
				}
				extra = `<div>${sh(2, "Existing opportunity", "This visit is linked to it")}
					<label style="display:flex;flex-direction:column;gap:6px;max-width:480px;margin:0"><span style="${LAB}">Opportunity<span style="color:#dc2626"> *</span></span>
						<select data-wf="opp" style="${IN}"><option value="">${this.wizOpps.length ? "Select opportunity…" : "No open opportunity for this customer"}</option>${this.wizOpps.map((o) => `<option value="${esc(o.value)}" ${o.value === w.opp ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select></label></div>`;
			}
			if (w.out === "follow") extra = `<div>${sh(2, "Follow-up visit", "A new appointment is created for the same customer")}
				<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,260px));gap:16px">
					<label style="display:flex;flex-direction:column;gap:6px;margin:0"><span style="${LAB}">Next visit date<span style="color:#dc2626"> *</span></span><input type="date" data-wf="followDate" min="${today}" value="${esc(w.followDate)}" style="${IN}"></label>
					<label style="display:flex;flex-direction:column;gap:6px;margin:0"><span style="${LAB}">Purpose</span><input data-wf="followPurpose" value="${esc(w.followPurpose)}" placeholder="e.g. Product demo to CFO" style="${IN}"></label>
				</div></div>`;
			if (w.out === "none") extra = `<div>${sh(2, "Reason", "Why there is no requirement now")}
				<textarea data-wf="reason" placeholder="e.g. Already renewed with another vendor until 2028" style="box-sizing:border-box;border:1px solid #dde2f3;border-radius:10px;padding:10px 12px;font-size:14px;color:#161a33;outline:none;resize:none;width:100%;background:#fff;height:80px;font-family:inherit">${esc(w.reason)}</textarea></div>`;
			body = `<div style="display:flex;flex-direction:column;gap:24px">
				<div>${sh(1, "Visit outcome", "What happens next with this customer")}
					<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px">
						${OUTS.map(([k, l, sub]) => {
				const on = w.out === k; return `<button type="button" data-w="out" data-v="${k}" style="display:flex;align-items:flex-start;gap:12px;padding:14px;border-radius:12px;color:#161a33;cursor:pointer;font-family:inherit;${on ? "border:1.5px solid #2f4de0;background:#f5f7ff;box-shadow:0 0 0 3px rgba(47,77,224,.10)" : "border:1px solid #dde2f3;background:#fff"}">
							<span style="width:18px;height:18px;border-radius:50%;flex-shrink:0;margin-top:1px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;border:2px solid ${on ? "#2f4de0" : "#c3c9de"}">${on ? `<span style="width:8px;height:8px;border-radius:50%;background:#2f4de0"></span>` : ""}</span>
							<span style="text-align:left"><b style="display:block;font-size:14px">${l}</b><span style="display:block;font-size:12px;color:#5b6180;margin-top:2px">${sub}</span></span></button>`;
			}).join("")}
					</div></div>
				${extra}
			</div>`;
		} else {
			const dd = new Date(r.date + "T00:00:00");
			const met = att.map((c) => [c.label, ["#e0f2fe", "#0369a1"]]).concat(reps.map((u) => [aplRep(u), ["#fce7f3", "#be185d"]]));
			const facts = [["₹", "Budget (approx.)", w.budget || "—", "#e3f7ee", "#047857"], ["D", "Decision expected by", w.decideBy ? dfmt(w.decideBy) : "—", "#f3e8ff", "#6d28d9"], ["S", "Current setup", w.currentSetup || "—", "#e0f2fe", "#0369a1"]];
			const note = w.out === "opp" ? "The visit is marked completed with outcome “Opportunity pending”. Create the opportunity later from this appointment."
				: w.out === "link" ? "The visit is linked to the selected opportunity and marked completed."
					: w.out === "follow" ? `A follow-up appointment is created for ${dfmt(w.followDate)} and this visit is marked completed.`
						: "The visit is marked completed with no opportunity.";
			body = `<div style="display:flex;flex-direction:column;gap:16px">
				<div style="display:flex;align-items:stretch;border:1px solid #dde2f3;border-radius:14px;overflow:hidden;background:#fff">
					<div style="width:112px;flex-shrink:0;background:#047857;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:14px 0">
						<span style="width:36px;height:36px;border-radius:50%;background:rgba(255,255,255,.18);display:flex;align-items:center;justify-content:center"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5l10 -10"></path></svg></span>
						<span style="font-size:11px;font-weight:700;letter-spacing:1px;color:#d1fae5">${dd.getDate()} ${dd.toLocaleDateString("en-GB", { month: "short" }).toUpperCase()}</span>
						<span style="font-size:12px;font-weight:600;color:#ecfdf5">${dd.toLocaleDateString("en-GB", { weekday: "long" })}</span></div>
					<div style="flex-grow:1;min-width:0;padding:16px 20px;display:flex;flex-direction:column;justify-content:center;gap:6px">
						<span style="display:flex;flex-wrap:wrap;gap:8px"><span style="border-radius:5px;padding:1px 8px;font-size:11px;font-weight:700;background:${ty[0]};color:${ty[1]}">${esc(r.type)}</span><span style="border-radius:5px;padding:1px 8px;font-size:11px;font-weight:700;background:${OUTV[3][0]};color:${OUTV[3][1]}">${OUTV[0]}</span></span>
						<span style="font-family:Syne,sans-serif;font-size:22px;font-weight:700;color:#161a33">${esc(r.checkin || r.from)} – ${esc(nowHM)}<span style="font-family:'DM Sans',sans-serif;font-size:13px;font-weight:600;color:#5b6180;margin-left:10px">${esc(spent)} at ${esc(this.avLoc(r).toLowerCase())}</span></span>
						<span style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:13px;color:#4b5270">Met${met.map(([n, c]) => `<span style="display:inline-flex;align-items:center;gap:5px;padding:2px 8px 2px 3px;border-radius:999px;background:#f6f8fc;border:1px solid #e6e9f2;font-size:12px;font-weight:600;color:#161a33"><span style="width:20px;height:20px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:8px;font-weight:700;background:${c[0]};color:${c[1]}">${esc(this.ini(n))}</span>${esc(n)}</span>`).join("") || `<span style="color:#b45309"> nobody ticked</span>`}</span>
					</div>
					<button type="button" data-w="close" style="align-self:flex-start;margin:16px 18px 0 0;border:none;background:transparent;padding:0;color:#2f4de0;font-size:12px;font-weight:700;cursor:pointer">Edit on visit page</button>
				</div>
				<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px">
					<div style="background:#fff;border:1px solid #dde2f3;border-radius:12px;padding:14px 16px;min-width:0">
						<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><span style="font-size:11px;font-weight:700;letter-spacing:.6px;color:#8a90ad">MEETING</span><button type="button" data-w="go" data-v="1" style="border:none;background:transparent;padding:0;color:#2f4de0;font-size:12px;font-weight:700;cursor:pointer">Edit</button></div>
						${facts.map((f) => `<div style="display:flex;align-items:center;gap:12px;padding:7px 0"><span style="width:34px;height:34px;border-radius:9px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;background:${f[3]};color:${f[4]}">${f[0]}</span><span style="min-width:0"><span style="display:block;font-size:11px;color:#5b6180">${f[1]}</span><b style="display:block;font-size:14px;color:#161a33;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(f[2])}</b></span></div>`).join("")}
					</div>
					<div style="background:#fff;border:1px solid #dde2f3;border-radius:12px;padding:14px 16px;min-width:0">
						<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><span style="font-size:11px;font-weight:700;letter-spacing:.6px;color:#8a90ad">OUTCOME</span><button type="button" data-w="go" data-v="2" style="border:none;background:transparent;padding:0;color:#2f4de0;font-size:12px;font-weight:700;cursor:pointer">Edit</button></div>
						<div style="padding:12px 14px;border-radius:10px;background:${OUTV[2][0]};border:1px solid ${OUTV[2][1]};color:${OUTV[2][2]}"><b style="display:block;font-size:14px">${OUTV[0]}</b><span style="display:block;font-size:12px;margin-top:4px;line-height:1.5">${esc(OUTV[1])}</span></div>
					</div>
				</div>
				<div style="display:flex;align-items:flex-start;gap:12px;padding:14px 16px;border-radius:12px;background:#f5f7ff;border:1px solid #dfe5fb">
					<span style="width:34px;height:34px;border-radius:9px;background:#2f4de0;color:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5l10 -10"></path></svg></span>
					<span style="font-size:13px;color:#2a3050;line-height:1.6"><b style="display:block;color:#161a33">When you complete</b>${esc(note)}</span></div>
			</div>`;
		}
		const STEPS = [["Qualification", "Budget and timeline"], ["Outcome", "What happens next"], ["Review", "Confirm and save"]];
		const CUR = [["Qualification", "Budget, decision date and current setup."], ["Visit outcome", "Decide what happens next with this customer."], ["Review & complete", "Check everything captured during the visit, then complete it."]][w.step - 1];
		const dot = (ok) => `width:20px;height:20px;border-radius:50%;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;${ok ? "background:#10b981;color:#fff" : "background:#f1f3f9;color:#9aa1bd"}`;
		const dm = contacts.some((c) => c.dm);
		const checks = [["Checked in at location", true], ["Description written", (vd.notes || []).length > 0], [dm ? "Decision maker met" : "Customer contact met", dm ? att.some((c) => c.dm) : att.length > 0], ["Outcome chosen", w.step >= 2]];
		const outShort = w.step >= 2 ? { opp: "Opp pending", link: "Linked", follow: "Follow-up", none: "No deal" }[w.out] : "—";
		const srcRow = (tag, bg, fg, id, st, stc, route) => `<div style="display:flex;align-items:center;gap:10px;padding:6px 0;font-size:13px"><span style="background:${bg};color:${fg};border-radius:6px;padding:2px 7px;font-size:11px;font-weight:700">${tag}</span><b style="flex-grow:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${route ? `<a href="#" ${route} style="color:#161a33;text-decoration:none">${esc(id)}</a>` : esc(id)}</b><span style="color:${stc};font-weight:600">${esc(st)}</span></div>`;

		this.$content.find("#apl-detail-view").html(`
		<div class="apv" style="margin:-18px -22px -28px;min-height:100vh;display:flex;flex-direction:column;background:#f8f9fe">
			<div style="background:#fff;padding:18px clamp(16px,3vw,36px);border-bottom:1px solid #dde2f3;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between">
				<div style="display:flex;align-items:center;gap:14px">
					<div style="width:44px;height:44px;border-radius:12px;background:#2f4de0;display:flex;align-items:center;justify-content:center"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5h-2a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-12a2 2 0 0 0 -2 -2h-2"></path><rect x="9" y="3" width="6" height="4" rx="1"></rect><path d="M9 14l2 2l4 -4"></path></svg></div>
					<div><div style="font-family:Syne,sans-serif;font-size:22px;font-weight:700">Complete Visit</div>
						<div style="font-size:13px;color:#5b6180">CRM <span style="color:#b3b9d1">/</span> <a href="#" data-go="list" style="color:#5b6180;text-decoration:none">Appointments</a> <span style="color:#b3b9d1">/</span> <a href="#" data-w="close" style="color:#5b6180;text-decoration:none">${esc(r.id)}</a> <span style="color:#b3b9d1">/</span> <b style="color:#161a33">Complete</b></div></div>
				</div>
				<div style="display:flex;align-items:center;gap:10px">
					<button type="button" data-w="close" style="height:40px;padding:0 14px;border-radius:10px;border:none;background:transparent;color:#5b6180;font-size:14px;font-weight:600;display:flex;align-items:center;gap:6px;cursor:pointer"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M15 6l-6 6l6 6"></path></svg>Back to visit</button>
					<button type="button" data-w="draft" style="height:40px;padding:0 16px;border-radius:10px;border:1px solid #cfd5ec;background:#fff;color:#2a3050;font-size:14px;font-weight:600;cursor:pointer">Save as draft</button>
				</div>
			</div>
			<div style="padding:18px clamp(16px,3vw,36px) 28px;display:flex;flex-direction:column;gap:16px">
				<div style="background:#fff;border:1px solid #dde2f3;border-radius:16px;padding:18px 22px;display:flex;flex-wrap:wrap;align-items:center;gap:16px">
					<div style="width:52px;height:52px;border-radius:14px;background:${pc[1]};color:#fff;display:flex;align-items:center;justify-content:center;font-family:Syne,sans-serif;font-size:19px;font-weight:700;flex-shrink:0">${esc(this.ini(r.customer))}</div>
					<div style="flex:1 1 400px;min-width:0">
						<div style="font-size:11px;font-weight:700;letter-spacing:.6px;color:#8a90ad">COMPLETING ${esc(String(r.type || "visit").toUpperCase())}</div>
						<div style="font-family:Syne,sans-serif;font-size:20px;font-weight:700;margin-top:3px">${esc(r.customer)}</div>
						<div style="display:flex;flex-wrap:wrap;gap:16px;margin-top:3px;font-size:13px;color:#5b6180"><a href="#" data-w="close" style="color:#2f4de0;font-weight:600;text-decoration:none">${esc(r.id)} ↗</a><span>Checked in ${esc(r.checkin || "—")} · ${esc(this.avLoc(r))}</span><span>Contact: ${esc(att.map((c) => c.label).join(", ") || "Not confirmed")}</span><span>Our team: ${esc(reps.map(aplRep).join(", ") || "Not assigned")}</span></div>
					</div>
				</div>
				<div style="background:#fff;border:1px solid #dde2f3;border-radius:14px;padding:16px 20px"><div style="display:flex;align-items:flex-start">
					${STEPS.map(([l, sub], i) => {
			const n = i + 1, ok = w.step > n, cur = w.step === n;
			return `<button type="button" ${n < w.step ? `data-w="go" data-v="${n}"` : ""} style="flex:1;display:flex;flex-direction:column;align-items:center;position:relative;min-width:0;border:none;background:transparent;padding:0;cursor:${n < w.step ? "pointer" : "default"}">
							${i ? `<span style="position:absolute;top:14px;right:50%;width:100%;height:2px;background:${n <= w.step ? "#10b981" : "#e3e7f3"}"></span>` : ""}
							<span style="position:relative;z-index:1;width:28px;height:28px;border-radius:50%;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;${ok ? "background:#10b981;color:#fff;border:2px solid #10b981" : cur ? "background:#fff;color:#2f4de0;border:2px solid #2f4de0;box-shadow:0 0 0 4px rgba(47,77,224,.12)" : "background:#fff;color:#9aa1bd;border:2px solid #e3e7f3"}">${ok ? "✓" : n}</span>
							<span style="font-size:13px;margin-top:7px;font-weight:${cur ? 700 : 600};color:${cur ? "#161a33" : ok ? "#2a3050" : "#8a90ad"}">${l}</span><span style="font-size:11px;color:#8a90ad;margin-top:2px">${sub}</span></button>`;
		}).join("")}
				</div></div>
				<div style="display:flex;flex-wrap:wrap;gap:16px;align-items:stretch">
					<div style="flex:999 1 640px;min-width:0;background:#fff;border:1px solid #dde2f3;border-radius:14px;display:flex;flex-direction:column">
						<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:18px 22px;border-bottom:1px solid #eef1fb">
							<div><div style="font-family:Syne,sans-serif;font-size:17px;font-weight:700">${CUR[0]}</div><div style="font-size:13px;color:#5b6180;margin-top:2px">${CUR[1]}</div></div>
							<span style="background:#eef2ff;color:#2f4de0;border-radius:999px;padding:4px 12px;font-size:12px;font-weight:700;white-space:nowrap">Step ${w.step} of 3</span></div>
						<div style="padding:20px 22px;min-height:520px;flex-grow:1">${body}</div>
						<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:14px 22px;border-top:1px solid #eef1fb;background:#fbfcff;border-radius:0 0 14px 14px">
							<button type="button" data-w="back" style="height:40px;padding:0 16px;border-radius:10px;border:1px solid #cfd5ec;background:#fff;color:#2a3050;font-size:14px;font-weight:600;display:flex;align-items:center;gap:6px;cursor:pointer;${w.step > 1 ? "" : "visibility:hidden"}"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M15 6l-6 6l6 6"></path></svg>Back</button>
							<span style="display:flex;align-items:center;gap:12px"><span class="apl-w-warn" style="font-size:12px;color:#be123c;font-weight:600">${esc(warn)}</span>
								<button type="button" data-w="next" style="height:40px;padding:0 18px;border-radius:10px;border:none;background:#2f4de0;color:#fff;font-size:14px;font-weight:600;display:flex;align-items:center;gap:6px;cursor:pointer">${w.step === 3 ? "Complete Visit" : "Next"}<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 6l6 6l-6 6"></path></svg></button></span>
						</div>
					</div>
					<div style="flex:1 1 360px;max-width:100%;min-width:0;display:flex;flex-direction:column;gap:16px">
						<div style="background:#fff;border:1px solid #dde2f3;border-radius:14px;padding:18px 20px">
							<div style="font-family:Syne,sans-serif;font-size:15px;font-weight:700;margin-bottom:12px">Visit summary</div>
							<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
								<div style="background:#e6f6f4;border-radius:10px;padding:10px 12px"><div style="font-size:11px;color:#0f766e">People met</div><div style="font-size:15px;font-weight:700;color:#115e59;margin-top:3px">${att.length + reps.length}</div></div>
								<div style="background:#e3f7ee;border-radius:10px;padding:10px 12px"><div style="font-size:11px;color:#047857">Outcome</div><div style="font-size:15px;font-weight:700;color:#065f46;margin-top:3px">${outShort}</div></div>
							</div></div>
						<div style="background:#fff;border:1px solid #dde2f3;border-radius:14px;padding:18px 20px">
							<div style="font-family:Syne,sans-serif;font-size:15px;font-weight:700;margin-bottom:10px">Checklist</div>
							${checks.map(([l, ok]) => `<div style="display:flex;align-items:center;gap:10px;padding:6px 0;font-size:13px"><span style="${dot(ok)}">${ok ? "✓" : ""}</span><span style="color:${ok ? "#161a33" : "#8a90ad"}">${l}</span></div>`).join("")}
						</div>
						<div style="background:#fff;border:1px solid #dde2f3;border-radius:14px;padding:18px 20px">
							<div style="font-family:Syne,sans-serif;font-size:15px;font-weight:700;margin-bottom:10px">Source documents</div>
							${srcRow("APT", "#e8edff", "#2f4de0", r.id, "In meeting", "#0369a1", 'data-w="close"')}
							${call ? srcRow("CALL", "#e8edff", "#2f4de0", call, (vd.call && (vd.call.outcome || vd.call.status)) || "", "#2f4de0", `data-av-call="${esc(call)}"`) : ""}
							${br ? srcRow("BR", "#eef2ff", "#2f4de0", br.name, br.status || "", "#2f4de0", `data-d2="openbr" data-v="${esc(br.name)}"`) : ""}
							${srcRow("CUST", "#f1f3f9", "#4b5270", r.customer, (vd.party && vd.party.type) || "Customer", "#6b7280", "")}
						</div>
					</div>
				</div>
			</div>
		</div>`);
	}

	bindWizard() {
		const $c = this.$content;
		$c.on("click.apl", "#apl-detail-view [data-w]", (e) => {
			const el = e.currentTarget, a = el.getAttribute("data-w"), v = el.getAttribute("data-v") || "";
			const r = this.curRow(), w = this.d2 && this.d2.wiz;
			if (!r || !w) return;
			e.preventDefault();
			if (a === "close") { this.d2.wiz = null; return this.rerender(); }
			if (a === "draft") {
				try { localStorage.setItem("apl_cv_" + r.id, JSON.stringify(w)); } catch (x) { /* ignore */ }
				return frappe.show_alert({ message: "Draft saved on this computer", indicator: "green" }, 3);
			}
			if (a === "out") { w.out = v; return this.rerender(); }
			if (a === "go") { w.step = Math.min(w.step, Number(v)) || w.step; return this.rerender(); }
			if (a === "back") { w.step = Math.max(1, w.step - 1); return this.rerender(); }
			if (a === "next") {
				const warn = this.wizWarn(w);
				if (warn) return frappe.show_alert({ message: frappe.utils.escape_html(warn), indicator: "orange" }, 4);
				if (w.step < 3) { w.step++; window.scrollTo(0, 0); return this.rerender(); }
				return this.wizSave(r, w);
			}
		});
		$c.on("input.apl change.apl", "#apl-detail-view [data-wf]", (e) => {
			const w = this.d2 && this.d2.wiz;
			if (!w) return;
			w[e.currentTarget.getAttribute("data-wf")] = e.target.value;
			this.$content.find(".apl-w-warn").text(this.wizWarn(w));
		});
	}

	wizSave(r, w) {
		if (this._saving) return;
		const data = { outcome: w.out, budget: w.budget, decide_by: w.decideBy, current_setup: w.currentSetup, opportunity: w.out === "link" ? w.opp : "", follow_date: w.out === "follow" ? w.followDate : "", follow_purpose: w.followPurpose, reason: w.out === "none" ? w.reason : "" };
		this._saving = true;
		frappe.call({
			method: APL_METHOD + "complete_visit",
			args: { name: r.id, data: JSON.stringify(data) },
			freeze: true,
			callback: (res) => {
				this._saving = false;
				const m = res.message || {};
				if (m.row) Object.assign(r, m.row);
				if (m.follow_row) this.rows.unshift(m.follow_row);
				try { localStorage.removeItem("apl_cv_" + r.id); } catch (x) { /* ignore */ }
				this.d2.wiz = null;
				this.busyCache = {};
				if (this.vdCache) delete this.vdCache[r.id];
				this.renderAll();
				this.renderDetail(r.id);
				const esc = frappe.utils.escape_html;
				frappe.show_alert({
					message: w.out === "opp" ? "Visit completed · opportunity pending — create it from this appointment when you are back at office"
						: m.follow_up ? `Visit completed · follow-up ${esc(m.follow_up)} created` : "Visit completed", indicator: "green"
				}, 6);
				window.scrollTo(0, 0);
			},
			error: () => { this._saving = false; },
		});
	}

	bindDetail2() {
		const $c = this.$content;
		const redraw = () => this.rerender();
		$c.on("click.apl", "#apl-detail-view [data-d2]", (e) => {
			const el = e.currentTarget, a = el.getAttribute("data-d2"), v = el.getAttribute("data-v") || "";
			const r = this.curRow(), d = this.d2;
			if (!r || !d) return;
			e.preventDefault();
			const reps = this.repsOf(r);
			const slots = [{ date: r.date, from: r.from, to: r.to }].concat(r.slot2 && r.slot2.date ? [r.slot2] : []);
			const hasConfirmField = r.slot_confirmed !== null && r.slot_confirmed !== undefined;
			if (a === "dd") { d.ddOpen = !d.ddOpen; d.ddQ = ""; redraw(); if (d.ddOpen) setTimeout(() => this.$content.find("#apl-d2-q").trigger("focus"), 20); return; }
			if (a === "ddf") { d.ddF = v; return redraw(); }
			if (a === "assign") { d.ddOpen = false; return this.dtSave(r, { reps: reps.concat([v]) }, `${aplRep(v)} assigned`); }
			if (a === "unassign") return this.dtSave(r, { reps: reps.filter((u) => u !== v) }, `${aplRep(v)} removed`);
			if (a === "confirm") {
				const k = Number(v), s = slots[k];
				let vals;
				if (hasConfirmField) vals = k === 0 ? { slot_confirmed: 1 } : { date: s.date, from: s.from, to: s.to, date2: r.date, from2: r.from, to2: r.to, slot_confirmed: 1 };
				else vals = { date: s.date, from: s.from, to: s.to, date2: "", from2: "", to2: "" };
				return this.dtSave(r, vals, "Slot confirmed");
			}
			if (a === "unconfirm") return this.dtSave(r, { slot_confirmed: 0 }, "Pick the slot again");
			if (a === "slotedit") {
				const s = slots[Number(v)];
				d.editSlot = Number(v);
				d.slotDraft = { date: s.date, from: s.from, dur: Math.max(15, this.avMin(s.to) - this.avMin(s.from)) || 60 };
				return redraw();
			}
			if (a === "slotcancel") { d.editSlot = null; d.slotDraft = null; return redraw(); }
			if (a === "slotdone") {
				const k = Number(v), sd = d.slotDraft, to = this.addMin(sd.from, sd.dur);
				d.editSlot = null; d.slotDraft = null;
				const vals = k === 0 ? { date: sd.date, from: sd.from, to } : { date2: sd.date, from2: sd.from, to2: to };
				if (k === 0 && slots.length === 1 && hasConfirmField) vals.slot_confirmed = 0;
				return this.dtSave(r, vals, "Time updated");
			}
			if (a === "add2") {
				const next = this.workDays(30).find((x) => x > r.date) || frappe.datetime.add_days(r.date, 1);
				const vals = { date2: next, from2: r.from, to2: r.to };
				if (hasConfirmField) vals.slot_confirmed = 0;
				return this.dtSave(r, vals, "Second time added");
			}
			if (a === "checkin") {
				const today = frappe.datetime.get_today();
				const conf = slots.length === 1 || r.slot_confirmed;
				const warn = !reps.length ? "Assign a sales person first" : !conf ? "Confirm a time slot first" : r.date > today ? "You can check in on the day of the visit" : "";
				if (warn) return frappe.show_alert({ message: warn, indicator: "orange" }, 4);
				return this.dtSave(r, { status: "In Meeting", checkin: this.nowStr().slice(11, 16) }, "Checked in · start writing the description");
			}
			if (a === "tag") { d.noteTag = v; return redraw(); }
			if (a === "addnote") {
				const t = (d.noteDraft || "").trim();
				if (!t) return;
				d.noteDraft = "";
				const tag = d.noteTag;
				d.noteTag = "General";
				return this.d2Call("add_visit_note", { text: t, tag });
			}
			if (a === "delnote") return frappe.confirm("Delete this point?", () => this.d2Call("delete_visit_note", { note: v }));
			if (a === "att") {
				const cur = (this.vdOf(r) || {}).attended || [];
				const next = cur.indexOf(v) >= 0 ? cur.filter((x) => x !== v) : cur.concat([v]);
				return this.d2Call("set_attended", { contacts: JSON.stringify(next) });
			}
			if (a === "newbr") {
				// screen 6: open the new requirement form, filled from this visit
				const vd = this.vdOf(r) || {};
				const pty = vd.party || {};
				const notes = (vd.notes || []).slice().reverse().map((x) => (x.tag && x.tag !== "General" ? x.tag + ": " : "") + x.text);
				const details = [r.description || (vd.row || {}).description || ""].concat(notes).filter((x) => (x || "").trim()).join("\n");
				(this.vdCache || {})[r.id] = null;   // re-read on return, so the requirement card shows
				frappe.route_options = {
					from_appointment: r.id,
					party_type: pty.type || "", party: pty.name || "", party_title: pty.label || "",
					contacts: (vd.attended && vd.attended.length ? vd.attended : (r.contacts || [])),
					need: "", details,
				};
				return frappe.set_route(APL_BR_ROUTE, "new");
			}
			if (a === "openbr") return frappe.set_route(APL_BR_ROUTE, v);
			if (a === "openopp") {
				if (el.getAttribute("data-k") === "Lead") return APL_LEAD_ROUTE ? frappe.set_route(APL_LEAD_ROUTE, v) : frappe.set_route("Form", "Lead", v);
				return frappe.set_route(APL_OPP_ROUTE, v);
			}
			if (a === "complete") return this.wizOpen(r);
			if (a === "lead") {
				return frappe.confirm(`Create a lead for <b>${frappe.utils.escape_html(r.customer)}</b> from this visit?`, () => frappe.call({
					method: APL_METHOD + "create_visit_lead", args: { name: r.id }, freeze: true,
					callback: (res) => {
						const m = res.message || {};
						if (m.row) Object.assign(r, m.row);
						if (this.vdCache) delete this.vdCache[r.id];
						this.renderAll();
						this.renderDetail(r.id);
						frappe.show_alert({ message: `${frappe.utils.escape_html(m.lead || "Lead")} ${m.existing ? "linked (it already existed for this contact)" : "created"} · add its requirements on the lead · convert to an opportunity when the customer confirms`, indicator: "green" }, 7);
					},
				}));
			}
			if (a === "opp") {
				return frappe.call({
					method: APL_METHOD + "get_opp_prefill", args: { name: r.id }, freeze: true,
					callback: (res) => {
						frappe.route_options = res.message || {};
						if (this.vdCache) delete this.vdCache[r.id];
						frappe.set_route(APL_OPP_ROUTE, "new");
					},
				});
			}
		});
		$c.on("input.apl", "#apl-d2-note", (e) => {
			if (!this.d2) return;
			this.d2.noteDraft = e.target.value;
			this.$content.find(".apl-d2-add").css("background", e.target.value.trim() ? "#2f4de0" : "#c7cfee");
		});
		$c.on("input.apl", "#apl-d2-q", (e) => {
			if (!this.d2) return;
			const pos = e.target.selectionStart;
			this.d2.ddQ = e.target.value;
			this.rerender();
			const $q = this.$content.find("#apl-d2-q").trigger("focus");
			if ($q[0]) $q[0].setSelectionRange(pos, pos);
		});
		$c.on("change.apl", "#apl-detail-view [data-d2s]", (e) => {
			const d = this.d2;
			if (!d || !d.slotDraft) return;
			const k = e.currentTarget.getAttribute("data-d2s");
			d.slotDraft[k] = k === "dur" ? Number(e.target.value) : e.target.value;
			this.rerender();
		});
		$(document).off("mousedown.apld2").on("mousedown.apld2", (e) => {
			if (this.d2 && this.d2.ddOpen && !$(e.target).closest(".apl-d2-dd").length) { this.d2.ddOpen = false; this.rerender(); }
		});
	}

	// ---- detail: change time (one or two options), same day / time picker as the new form
	timeEditor(r) {
		const t = this.te, v = this.nwCheck(t);
		const day = (d) => new Date(d + "T00:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short" });
		return `
		<div class="apl-te">
			${v.slots.map((x) => {
			const s = x.s, k = x.i;
			const st = x.past ? ["rose", "This time has passed — pick another"]
				: x.busy.length ? ["amber", x.busy.map((b) => `${aplRep(b.u)} is busy ${b.row.from}–${b.row.to}`).join(" · ")]
					: x.offday ? ["amber", "Not a working day"] : ["green", t.reps.length ? "Participants are free" : "Time is free"];
			return `<div class="apl-slot">
					${t.s2 ? `<div class="apl-nw-slothead"><b>Option ${k}</b>${k === 2 ? `<button class="apl-linkbtn" data-dt="te-rm2"><i class="ti ti-x"></i> Remove</button>` : ""}</div>` : ""}
					${this.slotPicker(k, s, t)}
					<div class="apl-sum apl-sum--${st[0]}"><span><b>${frappe.utils.escape_html(day(s.date) + " · " + s.from + " – " + this.addMin(s.from, s.dur))}</b> · ${frappe.utils.escape_html(st[1])}</span></div>
				</div>`;
		}).join("")}
			${t.s2 ? "" : `<button class="apl-nw-add2" data-dt="te-add2"><i class="ti ti-plus"></i> Add a second option</button>`}
			<div class="apl-bt-fbtns"><button class="apl-ghost" data-dt="te-cancel">Cancel</button><button class="apl-btn-primary" data-dt="te-save">Save time</button></div>
		</div>`;
	}

	// ---- action panel under the header (changes with status)
	renderDetailActions(r) {
		const esc = frappe.utils.escape_html, today = frappe.datetime.get_today();
		const day = (dt) => new Date(dt + "T00:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short" });
		const slotTxt = (s) => `${day(s.date)} · ${s.from} – ${s.to}`;
		const opt = (v, l, sel) => `<option value="${esc(v)}" ${sel ? "selected" : ""}>${esc(l)}</option>`;

		if (r.status === "Scheduled") {
			if (!this.dt || this.dt.id !== r.id) this.dt = { id: r.id, slot: "1" };
			const needRep = !this.repsOf(r).length, needSlot = !!r.slot2, future = r.date > today;
			const canCheck = !needRep && !needSlot && !future;
			const hint = needRep ? "Add a participant first" : needSlot ? "Confirm the time first" : future ? `Check-in opens on ${day(r.date)}` : "";
			return `
			<div class="apl-card apl-dt-act">
				<div class="apl-dt-acth"><b>Before the visit</b><span>Add who goes, confirm the time, then check in at the customer.</span></div>
				<div class="apl-dt-step apl-dt-step--pp ${needRep ? "" : "is-ok"}">
					<span class="apl-dt-sn">${needRep ? "1" : "✓"}</span>
					<div class="apl-dt-sb"><b>Participants</b><small>${needRep ? "Nobody added yet" : "Who goes to the customer"}</small></div>
					<div class="apl-dt-sc">${this.peopleBox("dt", this.repsOf(r), { date: r.date, from: r.from, to: r.to, except: r.id })}</div>
				</div>
				<div class="apl-dt-step apl-dt-step--time ${needSlot ? "" : "is-ok"}">
					<span class="apl-dt-sn">${needSlot ? "2" : "✓"}</span>
					<div class="apl-dt-sb"><b>Time</b><small>${needSlot ? "Customer gave two options — confirm one" : "Confirmed"}</small>
						${this.te && this.te.id === r.id ? this.timeEditor(r) : `
						<div class="apl-opts">
							${[[1, r], ...(r.slot2 ? [[2, r.slot2]] : [])].map(([k, s]) => `
							<div class="apl-opt ${needSlot ? "" : "is-ok"}">
								${needSlot ? `<span class="apl-opt-k">Option ${k}</span>` : `<i class="ti ti-calendar-check"></i>`}
								<b>${esc(slotTxt(s))}</b>
								${needSlot ? `<button class="apl-ghost" data-dt="confirm${k}">Confirm</button>` : ""}
							</div>`).join("")}
						</div>`}
					</div>
					<div class="apl-dt-sc">${this.te && this.te.id === r.id ? "" : `<button class="apl-ghost" data-dt="edittime"><i class="ti ti-pencil"></i> Change time</button>`}</div>
				</div>
				<div class="apl-dt-step">
					<span class="apl-dt-sn">3</span>
					<div class="apl-dt-sb"><b>Check in</b><small>Tap when you reach the customer — status becomes In Meeting</small></div>
					<div class="apl-dt-sc"><span class="apl-nw-warn">${esc(hint)}</span>
						<button class="apl-btn-primary ${canCheck ? "" : "is-blocked"}" data-dt="checkin"><i class="ti ti-map-pin-check"></i> Check in</button></div>
				</div>
				<div class="apl-dt-actf"><button class="apl-linkbtn apl-linkbtn--danger" data-dt="cancel"><i class="ti ti-x"></i> Cancel appointment</button></div>
			</div>`;
		}
		if (r.status === "In Meeting") {
			return `
			<div class="apl-card apl-dt-act apl-dt-act--live">
				<div class="apl-dt-acth"><b><span class="apl-sdot apl-sdot--meet"></span> In meeting${r.checkin ? " since " + esc(r.checkin) : ""}</b>
					<span>Note requirements, products and tasks, then complete the visit.</span></div>
				<div class="apl-dt-pprow"><span class="apl-br-k">PARTICIPANTS</span>${this.peopleBox("dt", this.repsOf(r), null)}</div>
				<div class="apl-dt-actf"><button class="apl-btn-primary" data-dt="complete"><i class="ti ti-circle-check"></i> Complete visit</button></div>
			</div>`;
		}
		if (r.status === "Cancelled") return `<div class="apl-card apl-empty">This appointment was cancelled.</div>`;
		return `<div class="apl-card apl-empty">Visit completed${r.outcome ? " · " + esc(r.outcome) : ""}.</div>`;
	}

	// =====================================================================
	// Business Requirement on the visit
	//   Requirements, Proposed Solution and Tasks are saved in ONE
	//   Business Requirement (created on the first save) — the same record
	//   the business-requirements page shows.
	// =====================================================================
	curRow() {
		const id = decodeURIComponent(frappe.get_route()[1] || "");
		return (this.rows || []).find((x) => x.id === id);
	}

	loadDetail(r) {
		r._detailLoaded = true;
		frappe.call({
			method: APL_METHOD + "get_visit_br",
			args: { name: r.id },
			callback: (res) => this.setBr(r, res.message || {}),
		});
	}

	setBr(r, m) {
		r.brError = m.ok === false ? m.error || "Could not load the Business Requirement" : "";
		r.br = m.br || null;
		r.reqs = m.reqs || [];
		r.prods = m.prods || [];
		r.tasks = m.tasks || [];
		this.edit = null;
		this.adding = null;
		this.addFor = null;
		if (this.curRow() === r) this.renderDetail(r.id);
	}

	// one server call for every add / edit / remove — the reply is the whole BR again
	brCall(method, args, after) {
		const r = this.curRow();
		if (!r) return;
		if (!this.live) {
			this.setBr(r, this.localBr(r, method, args));
			if (after) after();
			return;
		}
		frappe.call({
			method: APL_METHOD + method,
			args: Object.assign({ name: r.id }, args),
			freeze: true,
			callback: (res) => {
				this.setBr(r, res.message || {});
				if (after) after();
			},
		});
	}

	brEditable(r) { return r.status === "In Meeting"; }

	// sample data only: same replies as the server, kept in memory on this page
	localBr(r, method, a) {
		const br = r.br || { name: "BR (sample)", status: "New", priority: "Medium" };
		let reqs = (r.reqs || []).slice(), prods = (r.prods || []).slice(), tasks = (r.tasks || []).slice();
		const uid = (p) => p + Date.now();
		const parse = (v) => { try { return JSON.parse(v || "[]"); } catch (e) { return []; } };
		if (method === "br_save_requirement") {
			const row = { t: a.need, d: a.description || "", qty: a.qty || 1, unit: a.unit || "" };
			if (a.line_id) reqs = reqs.map((q) => (q.id === a.line_id ? Object.assign({}, q, row) : q));
			else {
				const n = reqs.reduce((m, q) => Math.max(m, parseInt(String(q.id).slice(1), 10) || 0), 0);
				reqs.push(Object.assign({ id: "L" + (n + 1) }, row));
			}
		}
		if (method === "br_remove_requirement") {
			reqs = reqs.filter((q) => q.id !== a.line_id);
			prods = prods.map((p) => Object.assign({}, p, { links: (p.links || []).filter((x) => x !== a.line_id) }));
		}
		if (method === "br_set_priority") br.priority = a.priority;
		if (method === "br_save_product") {
			const qty = Number(a.qty) || 1, links = parse(a.links);
			if (a.row) {
				prods = prods.map((p) => {
					if (p.id !== a.row) return p;
					const rate = a.rate === "" || a.rate == null ? p.rate : Number(a.rate) || 0;
					return Object.assign({}, p, { qty, rate, amt: qty * rate, links });
				});
			} else {
				const rate = Number(a.rate) || 0;
				prods.push({ id: uid("P"), item: a.item, iname: a.item, cat: "", qty, rate, amt: qty * rate, links });
			}
		}
		if (method === "br_remove_product") prods = prods.filter((p) => p.id !== a.row);
		if (method === "br_save_task") {
			if (a.task) tasks = tasks.map((t) => (t.id === a.task ? Object.assign({}, t, { t: a.subject, due: a.due || "" }) : t));
			else {
				const users = parse(a.users);
				tasks.push({ id: uid("T"), t: a.subject, due: a.due || "", done: false, users, who: users, prods: parse(a.prods) });
			}
		}
		if (method === "br_toggle_task") tasks = tasks.map((t) => (t.id === a.task ? Object.assign({}, t, { done: !t.done }) : t));
		if (method === "br_remove_task") tasks = tasks.filter((t) => t.id !== a.task);
		br.total = prods.reduce((m, p) => m + (Number(p.amt) || 0), 0);
		return { ok: true, br, reqs, prods, tasks };
	}
	isEdit(k, id) { return !!this.edit && this.edit.k === k && String(this.edit.id) === String(id); }

	// ---- strip above the cards: which BR, its status and priority
	renderBrBar(r) {
		if (r.status !== "In Meeting" && r.status !== "Completed") return "";
		const esc = frappe.utils.escape_html;
		if (!this.live) {
			return `<div class="apl-card apl-dt-lock"><i class="ti ti-database-off"></i>
				<span>Sample data — what you add here stays on this page only. It is saved to a Business Requirement once the appointment doctype is connected.</span></div>`;
		}
		if (r.brError) return `<div class="apl-card apl-dt-lock apl-br-err"><i class="ti ti-alert-triangle"></i><span>${esc(r.brError)}</span></div>`;
		if (!r.br) {
			return `<div class="apl-card apl-br-bar"><span class="apl-br-k">BUSINESS REQUIREMENT</span>
				<span class="apl-br-none">Created when you add the first requirement, product or task</span></div>`;
		}
		const b = r.br, ST = { New: "sched", Lead: "meet", Opportunity: "done", Dropped: "cancel" };
		const edit = this.brEditable(r);
		const next = b.opportunity ? ` · <b>${esc(b.opportunity)}</b>` : b.lead ? ` · <b>${esc(b.lead)}</b>` : "";
		return `
		<div class="apl-card apl-br-bar">
			<span class="apl-br-k">BUSINESS REQUIREMENT</span>
			<a class="apl-br-id" data-br-open="${esc(b.name)}">${esc(b.name)}</a>
			<span class="apl-status"><span class="apl-sdot apl-sdot--${ST[b.status] || "sched"}"></span>${esc(b.status || "New")}${next}</span>
			<span class="apl-br-sp"></span>
			<label class="apl-br-prio">Priority
				<select class="apl-nw-in" id="apl-br-prio" ${edit ? "" : "disabled"}>${["High", "Medium", "Low"].map((p) => `<option ${b.priority === p ? "selected" : ""}>${p}</option>`).join("")}</select>
			</label>
			<button class="apl-ghost" data-br-open="${esc(b.name)}"><i class="ti ti-external-link"></i> Open</button>
		</div>`;
	}

	// =====================================================================
	// Option B: one card with tabs (Requirements · Proposed Solution · Tasks)
	//   + side panel. Add forms stay closed behind "+ Add …" links.
	// =====================================================================
	renderBrPanel(r) {
		const esc = frappe.utils.escape_html;
		if (r.status === "Cancelled") return "";
		if (r.status === "Scheduled") {
			return `<div class="apl-card apl-dt-lock"><i class="ti ti-lock"></i>
				<span>Business Requirements, Proposed Solution and Tasks open after you check in at the customer location.</span></div>`;
		}
		if (r.status !== "In Meeting" && r.status !== "Completed") return "";
		const reqs = r.reqs || [], prods = r.prods || [], tasks = r.tasks || [];
		const tab = this.brTab || "req";
		if (!reqs.some((q) => q.id === this.brSel)) this.brSel = reqs.length ? reqs[0].id : null;
		const total = prods.reduce((a, p) => a + (Number(p.amt) || 0), 0);
		const open = tasks.filter((t) => !t.done).length;
		const tabs = [
			["req", "Requirements", reqs.length],
			["prod", "Proposed Solution", prods.length ? `${prods.length} · ${this.shortMoney(total)}` : 0],
			["task", "Tasks", tasks.length ? `${open} open` : 0],
		];
		const body = tab === "task"
			? `<div class="apl-bt-main apl-bt-main--full">${this.taskList(r)}</div>`
			: `<div class="apl-bt-grid">
				<div class="apl-bt-main">${tab === "req" ? this.reqList(r) : this.prodList(r)}</div>
				<div class="apl-bt-side">${tab === "req" ? this.reqSide(r) : this.prodSide(r)}</div>
			</div>`;
		return `
		<div class="apl-card apl-bt">
			<div class="apl-bt-tabs">${tabs.map((t) => `<button class="apl-bt-tab ${tab === t[0] ? "is-on" : ""}" data-brtab="${t[0]}">${t[1]} <span class="apl-bt-n">${esc(String(t[2]))}</span></button>`).join("")}</div>
			${body}
		</div>`;
	}

	// requirement number shown to users: stored line id "L1" -> "1"
	ln(id) { return String(id || "").replace(/^L/, ""); }

	shortMoney(v) {
		v = Number(v) || 0;
		if (v >= 1e7) return "₹" + (v / 1e7).toFixed(2).replace(/\.?0+$/, "") + " Cr";
		if (v >= 1e5) return "₹" + (v / 1e5).toFixed(1).replace(/\.0$/, "") + " L";
		return "₹" + v.toLocaleString("en-IN");
	}

	fmtMoney(v) {
		return typeof format_currency === "function" ? format_currency(v || 0) : "₹" + (Number(v) || 0).toLocaleString("en-IN");
	}

	rerender() {
		const r = this.curRow();
		if (r) this.renderDetail(r.id);
	}

	// open / close an add form; forId = requirement it is for (from the side panel)
	openAdd(kind, forId) {
		this.adding = kind || null;
		this.addFor = forId || null;
		this.edit = null;
		if (kind) this.brTab = kind;
		this.rerender();
		this.addItem = null;
		const cur = this.curRow() || {};
		const forProds = forId ? (cur.prods || []).filter((p) => (p.links || []).indexOf(forId) >= 0).map((p) => p.item) : [];
		this.pl = Object.assign(this.pl || {}, {
			add: kind === "prod" && forId ? [forId] : [],
			treq: kind === "task" && forId ? [forId] : [],
			tprod: kind === "task" ? forProds : [],
		});
		this.plOpen = null;
		const first = { req: "#apl-req-new", prod: "#apl-it-in", task: "#apl-task-new" }[kind];
		if (first) setTimeout(() => this.$content.find(first).trigger("focus"), 50);
	}

	// ---- Requirements tab
	reqList(r) {
		const esc = frappe.utils.escape_html, reqs = r.reqs || [], edit = this.brEditable(r);
		const rows = reqs.map((q) => {
			if (this.isEdit("req", q.id)) {
				return `
				<div class="apl-rq-row apl-ed-row">
					<span class="apl-rq-n">${esc(this.ln(q.id))}</span>
					<div class="apl-ed-grid apl-ed-grid--req">
						<input class="apl-nw-in" id="apl-req-e-need" value="${esc(q.t)}" placeholder="Heading">
						<textarea class="apl-nw-in apl-rq-desc" id="apl-req-e-desc" rows="3" placeholder="Description (optional)">${esc(q.d)}</textarea>
					</div>
					<span class="apl-ed-btns"><button class="apl-btn-primary" data-req="save" data-rid="${esc(q.id)}">Save</button><button class="apl-ghost" data-req="cancel">Cancel</button></span>
				</div>`;
			}
			const hint = q.item || q.brand || "";
			return `
			<div class="apl-rq-row apl-bt-row ${this.brSel === q.id ? "is-sel" : ""}" data-brsel="${esc(q.id)}">
				<span class="apl-rq-n">${esc(this.ln(q.id))}</span>
				<div class="apl-rq-b"><b>${esc(q.t)}</b>${q.d ? `<p class="apl-rq-d">${esc(q.d)}</p>` : ""}${hint ? `<small>${esc(hint)}</small>` : ""}</div>
				<span></span>
				${edit ? `<span class="apl-ed-btns">
					<button class="apl-icon-btn" data-req="edit" data-rid="${esc(q.id)}" title="Edit"><i class="ti ti-pencil"></i></button>
					<button class="apl-icon-btn" data-req="remove" data-rid="${esc(q.id)}" title="Remove"><i class="ti ti-trash"></i></button></span>` : "<span></span>"}
			</div>`;
		}).join("") || `<div class="apl-empty apl-rq-empty">No requirements yet</div>`;

		const form = edit && this.adding === "req" ? `
			<div class="apl-bt-form">
				<label class="apl-bt-fl">Heading</label>
				<input class="apl-nw-in" id="apl-req-new" placeholder="e.g. Secure remote access for site engineers" autocomplete="off">
				<label class="apl-bt-fl">Description (optional)</label>
				<textarea class="apl-nw-in apl-rq-desc" id="apl-req-desc" rows="3" placeholder="Current setup, users, sites, timeline…"></textarea>
				<div class="apl-bt-fbtns"><button class="apl-ghost" data-open-add="">Cancel</button><button class="apl-btn-primary" data-req="add">Add requirement</button></div>
			</div>` : "";
		const link = edit && this.adding !== "req" ? `<button class="apl-linkbtn apl-bt-add" data-open-add="req">+ Add requirement</button>` : "";
		return rows + form + link;
	}

	// side panel: the selected requirement's products and tasks
	reqSide(r) {
		const esc = frappe.utils.escape_html, edit = this.brEditable(r);
		const q = (r.reqs || []).find((x) => x.id === this.brSel);
		if (!q) return `<div class="apl-bt-hint">Add a requirement, then click it to see the products and tasks for it.</div>`;
		const prods = (r.prods || []).filter((p) => (p.links || []).indexOf(q.id) >= 0);
		const codes = prods.map((p) => p.item);
		const tasks = (r.tasks || []).filter((t) => (t.reqs || []).indexOf(q.id) >= 0 || (t.prods || []).some((c) => codes.indexOf(c) >= 0));
		const day = (dt) => new Date(dt + "T00:00:00").toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
		return `
			<div class="apl-bt-title" title="${esc(q.t)}">${esc(this.ln(q.id))} · ${esc(q.t)}</div>
			<div class="apl-bt-lab">PRODUCTS · ${prods.length}</div>
			${prods.map((p) => `<div class="apl-bt-mini"><span class="apl-pd-ic">${esc((p.iname || p.item || "?").charAt(0).toUpperCase())}</span><span class="apl-bt-mt">${esc(p.iname || p.item)}</span><b>${this.fmtMoney(p.amt)}</b></div>`).join("")
			|| `<div class="apl-bt-none is-warn">No product meets this yet</div>`}
			<div class="apl-bt-lab">TASKS · ${tasks.length}</div>
			${tasks.map((t) => `<div class="apl-bt-mini ${t.done ? "is-done" : ""}"><input type="checkbox" class="apl-tk-chk" data-task="toggle" data-tid="${esc(t.id)}" ${t.done ? "checked" : ""}><span class="apl-bt-mt">${esc(t.t)}${t.due ? `<small>Due ${day(t.due)}</small>` : ""}</span></div>`).join("")
			|| `<div class="apl-bt-none">No tasks yet</div>`}
			${edit ? `<div class="apl-bt-sadd">
				<button class="apl-linkbtn" data-open-add="prod" data-for="${esc(q.id)}">+ Add product for #${esc(this.ln(q.id))}</button>
				<button class="apl-linkbtn" data-open-add="task" data-for="${esc(q.id)}">+ Add task for #${esc(this.ln(q.id))}</button></div>` : ""}`;
	}

	reqAction(a, id) {
		const r = this.curRow();
		if (!r) return;
		const $c = this.$content;
		if (a === "edit") { this.edit = { k: "req", id }; this.adding = null; return this.rerender(); }
		if (a === "cancel") { this.edit = null; return this.rerender(); }
		if (a === "add" || a === "save") {
			const need = ($c.find(a === "add" ? "#apl-req-new" : "#apl-req-e-need").val() || "").trim();
			if (!need) return frappe.show_alert({ message: "Type the heading first", indicator: "orange" }, 3);
			return this.brCall("br_save_requirement", {
				need,
				description: ($c.find(a === "add" ? "#apl-req-desc" : "#apl-req-e-desc").val() || "").trim(),
				line_id: a === "save" ? id : null,
			});
		}
		if (a === "remove") {
			const used = (r.prods || []).some((p) => (p.links || []).indexOf(id) >= 0);
			return frappe.confirm(`Remove requirement ${frappe.utils.escape_html(this.ln(id))}?${used ? " Products that meet it will be unlinked." : ""}`,
				() => this.brCall("br_remove_requirement", { line_id: id }));
		}
	}

	// ---- multi-select dropdown: selected ones show as chips, the list opens below with ticks
	//   keys: "add" / "edit" = product's requirements, "treq" / "tprod" = new task, "etreq" / "etprod" = task being edited
	multiPick(key, opts, ph) {
		const esc = frappe.utils.escape_html, sel = (this.pl && this.pl[key]) || [], open = this.plOpen === key;
		this.plMeta = this.plMeta || {};
		this.plMeta[key] = { opts, ph };
		const short = (t) => (t.length > 40 ? t.slice(0, 40) + "…" : t);
		const chips = sel.map((id) => {
			const o = opts.find((x) => x.id === id);
			return o ? `<span class="apl-pp-chip apl-rp-chip" title="${esc(o.t)}"><span class="apl-rq-n">${esc(o.n)}</span>${esc(short(o.t))}
				<button type="button" class="apl-pp-x" data-rp-rm="${esc(id)}" data-rp="${key}" title="Remove"><i class="ti ti-x"></i></button></span>` : "";
		}).join("");
		const list = open ? `
			<div class="apl-cs-list apl-rp-list">
				${opts.map((o) => {
			const on = sel.indexOf(o.id) >= 0;
			return `<div class="apl-cs-item ${on ? "is-on" : ""}" data-rp-toggle="${esc(o.id)}" data-rp="${key}">
						<span class="apl-pp-cb ${on ? "is-on" : ""}">${on ? '<i class="ti ti-check"></i>' : ""}</span>
						<span class="apl-rq-n">${esc(o.n)}</span>
						<span class="apl-cs-t"><b>${esc(o.t)}</b>${o.d ? `<small>${esc(o.d)}</small>` : ""}</span>
					</div>`;
		}).join("") || `<div class="apl-cs-none">Nothing to pick yet</div>`}
			</div>` : "";
		return `
			<div class="apl-pp apl-rp" data-rp-key="${key}">
				<div class="apl-pp-field apl-rp-field ${open ? "is-open" : ""}" data-rp-open="${key}">
					${chips || `<span class="apl-pk-ph">${esc(ph)}</span>`}
					<i class="ti ti-chevron-down apl-pk-car apl-rp-car"></i>
				</div>
				${list}
			</div>`;
	}

	reqPick(key, reqs) {
		return this.multiPick(key, reqs.map((q) => ({ id: q.id, n: this.ln(q.id), t: q.t, d: q.d })), "Select requirement…");
	}

	prodPick(key, prods) {
		return this.multiPick(key, prods.map((p) => ({ id: p.item, n: this.ini(p.iname || p.item), t: p.iname || p.item, d: [p.item !== p.iname ? p.item : "", p.cat].filter(Boolean).join(" · ") })), "Select product…");
	}

	// redraw only that dropdown, so the rest of the form keeps what was typed
	rpRedraw(key) {
		const m = this.plMeta && this.plMeta[key];
		if (m) this.$content.find(`.apl-rp[data-rp-key="${key}"]`).replaceWith(this.multiPick(key, m.opts, m.ph));
	}

	// ---- Proposed Solution tab
	prodList(r) {
		const esc = frappe.utils.escape_html, edit = this.brEditable(r);
		const reqs = r.reqs || [], prods = r.prods || [];
		const reqT = {};
		reqs.forEach((q) => { reqT[q.id] = q.t; });
		const checks = (sel, attr) => reqs.map((q) => `
			<label class="apl-pd-chk" title="${esc(q.t)}"><input type="checkbox" ${attr}="${esc(q.id)}" ${sel.indexOf(q.id) >= 0 ? "checked" : ""}> ${esc(this.ln(q.id))} · ${esc(q.t.length > 32 ? q.t.slice(0, 32) + "…" : q.t)}</label>`).join("");

		const rows = prods.map((p) => {
			const ls = (p.links || []).filter((id) => reqT[id]);
			if (this.isEdit("prod", p.id)) {
				return `
				<div class="apl-pd-edit">
					<div class="apl-pd-row apl-ed-row">
						<span class="apl-pd-ic">${esc((p.iname || "?").charAt(0).toUpperCase())}</span>
						<div class="apl-rq-b"><b>${esc(p.iname)}</b><small>${esc(p.cat || p.item)}</small></div>
						<div class="apl-ed-grid apl-ed-grid--prod">
							<input class="apl-nw-in" id="apl-prod-e-qty" type="number" min="1" value="${p.qty}" title="Qty">
							<input class="apl-nw-in" id="apl-prod-e-rate" type="number" min="0" value="${p.rate}" title="Rate">
						</div>
						<span class="apl-ed-btns"><button class="apl-btn-primary" data-prod="save" data-pid="${esc(p.id)}">Save</button><button class="apl-ghost" data-prod="cancel">Cancel</button></span>
					</div>
					${reqs.length ? `<div class="apl-pd-meets"><span>Meets</span>${this.reqPick("edit", reqs)}</div>` : ""}
				</div>`;
			}
			return `
			<div class="apl-pd-row">
				<span class="apl-pd-ic">${esc((p.iname || p.item || "?").charAt(0).toUpperCase())}</span>
				<div class="apl-rq-b"><b>${esc(p.iname || p.item)}</b><small>${esc([p.cat, `Qty ${p.qty} × ${this.fmtMoney(p.rate)}`].filter(Boolean).join(" · "))}</small></div>
				<span class="apl-pd-links">${ls.length ? ls.map((id) => `<span class="apl-pd-req" title="${esc(reqT[id])}">${esc(this.ln(id))}</span>`).join("") : `<span class="apl-pill apl-pill--grey">No requirement</span>`}</span>
				<b class="apl-pd-amt">${this.fmtMoney(p.amt)}</b>
				${edit ? `<span class="apl-ed-btns">
					<button class="apl-icon-btn" data-prod="edit" data-pid="${esc(p.id)}" title="Edit"><i class="ti ti-pencil"></i></button>
					<button class="apl-icon-btn" data-prod="remove" data-pid="${esc(p.id)}" title="Remove"><i class="ti ti-trash"></i></button></span>` : "<span></span>"}
			</div>`;
		}).join("") || `<div class="apl-empty apl-rq-empty">No products proposed yet</div>`;

		const form = edit && this.adding === "prod" ? `
			<div class="apl-bt-form">
				<div class="apl-bt-frow">
					<div><label class="apl-bt-fl">Item</label>${this.itemBox()}</div>
					<div><label class="apl-bt-fl">Qty</label><input class="apl-nw-in" id="apl-prod-qty" type="number" min="1" value="1"></div>
					<div><label class="apl-bt-fl">Rate</label><input class="apl-nw-in" id="apl-prod-rate" type="number" min="0" placeholder="blank = price list"></div>
				</div>
				<label class="apl-bt-fl">Which requirement does it meet? <small>(one or more)</small></label>
				${reqs.length ? this.reqPick("add", reqs)
				: `<div class="apl-sum apl-sum--amber"><i class="ti ti-alert-triangle"></i><span>No requirements yet — <a class="apl-linkbtn" data-brtab="req">add a requirement</a> first, then link the product to it.</span></div>`}
				<div class="apl-bt-fbtns"><button class="apl-ghost" data-open-add="">Cancel</button><button class="apl-btn-primary" data-prod="add">Add product</button></div>
			</div>` : "";
		const link = edit && this.adding !== "prod" ? `<button class="apl-linkbtn apl-bt-add" data-open-add="prod">+ Add product</button>` : "";
		return rows + form + link;
	}

	// side panel: total + which requirements have a product
	prodSide(r) {
		const esc = frappe.utils.escape_html, reqs = r.reqs || [], prods = r.prods || [];
		const total = prods.reduce((a, p) => a + (Number(p.amt) || 0), 0);
		return `
			<div class="apl-bt-lab">SOLUTION TOTAL</div>
			<div class="apl-bt-total">${this.fmtMoney(total)}</div>
			<div class="apl-bt-lab">REQUIREMENT COVERAGE</div>
			${reqs.map((q) => {
			const ps = prods.filter((p) => (p.links || []).indexOf(q.id) >= 0).map((p) => p.iname || p.item);
			return `<div class="apl-bt-mini"><span class="apl-rq-n">${esc(this.ln(q.id))}</span><span class="apl-bt-mt">${esc(q.t)}<small class="${ps.length ? "" : "is-warn"}">${ps.length ? esc(ps.join(", ")) : "No product yet"}</small></span></div>`;
		}).join("") || `<div class="apl-bt-none">No requirements yet</div>`}`;
	}

	prodAction(a, id) {
		const r = this.curRow();
		if (!r) return;
		const $c = this.$content;
		const picked = (attr) => $c.find(`[${attr}]:checked`).map((i, el) => String($(el).attr(attr))).get();
		if (a === "edit") {
			const p = (r.prods || []).find((x) => x.id === id) || {};
			this.pl = Object.assign(this.pl || {}, { edit: (p.links || []).slice() });
			this.plOpen = null;
			this.edit = { k: "prod", id };
			this.adding = null;
			return this.rerender();
		}
		if (a === "cancel") { this.edit = null; return this.rerender(); }
		if (a === "add") {
			const item = this.addItem ? this.addItem.value : "";
			if (!item) return frappe.show_alert({ message: "Select an item first", indicator: "orange" }, 3);
			const links = (this.pl && this.pl.add) || [];
			const go = () => this.brCall("br_save_product", {
				item, qty: Number($c.find("#apl-prod-qty").val()) || 1, rate: $c.find("#apl-prod-rate").val() || "",
				links: JSON.stringify(links),
			});
			if (!links.length && (r.reqs || []).length) return frappe.confirm("This product is not linked to any requirement. Add it anyway?", go);
			return go();
		}
		if (a === "save") {
			return this.brCall("br_save_product", {
				row: id, qty: Number($c.find("#apl-prod-e-qty").val()) || 1, rate: $c.find("#apl-prod-e-rate").val(),
				links: JSON.stringify((this.pl && this.pl.edit) || []),
			});
		}
		if (a === "remove") return frappe.confirm("Remove this product?", () => this.brCall("br_remove_product", { row: id }));
	}

	// ---- Tasks tab (ERPNext Tasks with reference = Business Requirement)
	taskList(r) {
		const esc = frappe.utils.escape_html, today = frappe.datetime.get_today();
		const edit = this.brEditable(r), tasks = r.tasks || [], prods = r.prods || [];
		const pName = (c) => { const p = prods.find((x) => x.item === c); return p ? p.iname || p.item : c; };
		const day = (dt) => (dt ? new Date(dt + "T00:00:00").toLocaleDateString("en-GB", { day: "2-digit", month: "short" }) : "");

		const rows = tasks.map((t) => {
			if (this.isEdit("task", t.id)) {
				return `
				<div class="apl-bt-form apl-tk-edit">
					<div class="apl-ed-grid apl-ed-grid--task">
						<input class="apl-nw-in" id="apl-task-e-t" value="${esc(t.t)}">
						<input class="apl-nw-in" id="apl-task-e-due" type="date" value="${esc(t.due)}">
					</div>
					<div class="apl-bt-frow2">
						<div><label class="apl-bt-fl">Requirements</label>${this.reqPick("etreq", r.reqs || [])}</div>
						<div><label class="apl-bt-fl">Products</label>${this.prodPick("etprod", prods)}</div>
					</div>
					<div class="apl-bt-fbtns"><button class="apl-ghost" data-task="cancel">Cancel</button><button class="apl-btn-primary" data-task="save" data-tid="${esc(t.id)}">Save</button></div>
				</div>`;
			}
			const late = !t.done && t.due && t.due < today;
			return `
			<div class="apl-tk-row ${t.done ? "is-done" : ""}">
				<input type="checkbox" class="apl-tk-chk" data-task="toggle" data-tid="${esc(t.id)}" ${t.done ? "checked" : ""} title="Mark done">
				<div class="apl-rq-b"><b>${esc(t.t)}</b><small>${esc([(t.who || []).join(", "), (t.prods || []).map(pName).join(", "), (t.reqs || []).length ? "Req " + t.reqs.map((x) => "#" + this.ln(x)).join(", ") : ""].filter(Boolean).join(" · "))}</small></div>
				<span class="apl-tk-due ${late ? "is-late" : ""}">${t.due ? (late ? "Overdue · " : "Due ") + day(t.due) : ""}</span>
				${edit ? `<span class="apl-ed-btns">
					<button class="apl-icon-btn" data-task="edit" data-tid="${esc(t.id)}" title="Edit"><i class="ti ti-pencil"></i></button>
					<button class="apl-icon-btn" data-task="remove" data-tid="${esc(t.id)}" title="Remove"><i class="ti ti-trash"></i></button></span>` : "<span></span>"}
			</div>`;
		}).join("") || `<div class="apl-empty apl-rq-empty">No tasks yet</div>`;

		const form = edit && this.adding === "task" ? `
			<div class="apl-bt-form">
				<label class="apl-bt-fl">Task</label>
				<input class="apl-nw-in" id="apl-task-new" placeholder="e.g. Get special pricing from vendor" autocomplete="off">
				<div class="apl-bt-frow">
					<div><label class="apl-bt-fl">Assigned to</label><select class="apl-nw-in" id="apl-task-user">${this.taskPeople(r).map((u) => `<option value="${esc(u)}" ${u === frappe.session.user ? "selected" : ""}>${esc(aplRep(u))}</option>`).join("")}</select></div>
					<div><label class="apl-bt-fl">Due date</label><input class="apl-nw-in" id="apl-task-due" type="date" value="${frappe.datetime.add_days(today, 2)}" min="${today}"></div>
				</div>
				<div class="apl-bt-frow2">
					<div><label class="apl-bt-fl">Requirements <small>(optional)</small></label>${this.reqPick("treq", r.reqs || [])}</div>
					<div><label class="apl-bt-fl">Products <small>(optional)</small></label>${this.prodPick("tprod", prods)}</div>
				</div>
				<div class="apl-bt-fbtns"><button class="apl-ghost" data-open-add="">Cancel</button><button class="apl-btn-primary" data-task="add">Add task</button></div>
			</div>` : "";
		const link = edit && this.adding !== "task" ? `<button class="apl-linkbtn apl-bt-add" data-open-add="task">+ Add task</button>` : "";
		return rows + form + link;
	}

	taskAction(a, id) {
		const r = this.curRow();
		if (!r) return;
		const $c = this.$content;
		if (a === "edit") {
			const t = (r.tasks || []).find((x) => x.id === id) || {};
			this.pl = Object.assign(this.pl || {}, { etreq: (t.reqs || []).slice(), etprod: (t.prods || []).slice() });
			this.plOpen = null;
			this.edit = { k: "task", id };
			this.adding = null;
			return this.rerender();
		}
		if (a === "cancel") { this.edit = null; return this.rerender(); }
		if (a === "add") {
			const subject = ($c.find("#apl-task-new").val() || "").trim();
			if (!subject) return frappe.show_alert({ message: "Type the task first", indicator: "orange" }, 3);
			const user = $c.find("#apl-task-user").val() || "";
			return this.brCall("br_save_task", {
				subject, due: $c.find("#apl-task-due").val() || "",
				users: JSON.stringify(user ? [user] : []),
				prods: JSON.stringify(this.pl.tprod || []), reqs: JSON.stringify(this.pl.treq || []),
			});
		}
		if (a === "save") {
			const subject = ($c.find("#apl-task-e-t").val() || "").trim();
			if (!subject) return frappe.show_alert({ message: "Task is empty", indicator: "orange" }, 3);
			return this.brCall("br_save_task", {
				task: id, subject, due: $c.find("#apl-task-e-due").val() || "",
				prods: JSON.stringify(this.pl.etprod || []), reqs: JSON.stringify(this.pl.etreq || []),
			});
		}
		if (a === "toggle") return this.brCall("br_toggle_task", { task: id });
		if (a === "remove") return frappe.confirm("Delete this task?", () => this.brCall("br_remove_task", { task: id }));
	}

	// nothing to mount any more: item search and task person are plain page controls
	mountControls() { }

	// people for "Assigned to": this visit's participants first, then everyone else, you included
	taskPeople(r) {
		const first = this.repsOf(r), me = frappe.session.user;
		const all = first.concat(APL_REPS.filter((u) => first.indexOf(u) < 0));
		if (me && all.indexOf(me) < 0) all.unshift(me);
		return all;
	}

	// ---- item search box for "Add product" (name, group · brand · price; no long text)
	itemBox() {
		const esc = frappe.utils.escape_html, it = this.addItem;
		return `
			<div class="apl-cs apl-it">
				<i class="ti ti-search apl-cs-ic"></i>
				<input class="apl-nw-in apl-cs-in" id="apl-it-in" placeholder="Search item…" autocomplete="off" value="${esc(it ? it.label : "")}">
				${it ? `<button type="button" class="apl-cs-x" data-it-clear title="Clear"><i class="ti ti-x"></i></button>` : ""}
				<div class="apl-cs-list" id="apl-it-list" hidden></div>
			</div>`;
	}

	itSearch(txt) {
		const esc = frappe.utils.escape_html, $l = this.$content.find("#apl-it-list");
		const seq = (this.itSeq = (this.itSeq || 0) + 1);
		frappe.call({
			method: APL_METHOD + "search_items",
			args: { txt: txt || "" },
			callback: (r) => {
				if (seq !== this.itSeq) return;
				const items = (this.itItems = r.message || []);
				this.itIdx = 0;
				$l.html(items.length ? items.map((c, i) => `
					<div class="apl-cs-item ${i === 0 ? "is-on" : ""}" data-it-pick="${i}">
						<span class="apl-cs-av apl-av-${this.avCls(c.label)}">${esc(this.ini(c.label))}</span>
						<span class="apl-cs-t"><b>${esc(c.label)}</b><small>${esc([c.value !== c.label ? c.value : "", c.sub].filter(Boolean).join(" · "))}</small></span>
						${c.rate ? `<span class="apl-it-rate">${this.fmtMoney(c.rate)}</span>` : ""}
					</div>`).join("") : `<div class="apl-cs-none">No item found</div>`).prop("hidden", false);
			},
		});
	}

	itPick(i) {
		const it = (this.itItems || [])[Number(i)];
		if (!it) return;
		this.addItem = it;
		const $c = this.$content;
		const qty = $c.find("#apl-prod-qty").val();
		this.rerender();
		// keep what was typed in the rest of the form
		$c.find("#apl-prod-qty").val(qty);
		if (it.rate) $c.find("#apl-prod-rate").val(it.rate);
		$c.find("#apl-prod-qty").trigger("focus");
	}

	dtAction(a) {
		const name = decodeURIComponent(frappe.get_route()[1] || "");
		const r = (this.rows || []).find((x) => x.id === name);
		if (!r) return;
		const dt = this.dt || {}, today = frappe.datetime.get_today();
		const warn = (m) => frappe.show_alert({ message: m, indicator: "orange" }, 4);

		if (a === "assign") {
			if (!dt.rep) return warn("Select a sales person");
			if (dt.rep === r.rep) return warn(`${aplRep(dt.rep)} is already assigned`);
			const mins = (t) => { const p = (t || "0:0").split(":").map(Number); return p[0] * 60 + (p[1] || 0); };
			const clash = this.rows.find((x) => x.id !== r.id && x.rep === dt.rep && x.date === r.date && x.status !== "Cancelled" && mins(x.from) < mins(r.to) && mins(x.to) > mins(r.from));
			const go = () => this.dtSave(r, { rep: dt.rep }, `Assigned to ${aplRep(dt.rep)}`);
			if (clash) return frappe.confirm(`${frappe.utils.escape_html(aplRep(dt.rep))} is busy at that time (${frappe.utils.escape_html(clash.customer)} ${clash.from}–${clash.to}). Assign anyway?`, go);
			return go();
		}
		if (a === "confirm1" || a === "confirm2") {
			const s = a === "confirm2" ? r.slot2 : { date: r.date, from: r.from, to: r.to };
			return this.dtSave(r, { date: s.date, from: s.from, to: s.to, date2: "", from2: "", to2: "" }, "Time confirmed");
		}
		if (a === "edittime") {
			const len = (x) => { const m = (t) => { const p = (t || "0:0").split(":").map(Number); return p[0] * 60 + (p[1] || 0); }; return Math.max(15, m(x.to) - m(x.from)) || 60; };
			this.te = {
				id: r.id, reps: this.repsOf(r), except: r.id,
				s1: { date: r.date, from: r.from, dur: len(r) },
				s2: r.slot2 ? { date: r.slot2.date, from: r.slot2.from, dur: len(r.slot2) } : null,
			};
			return this.rerender();
		}
		if (a === "te-cancel") { this.te = null; return this.rerender(); }
		if (a === "te-add2") {
			const t = this.te, next = this.workDays(30).find((d) => d > t.s1.date) || t.s1.date;
			t.s2 = { date: next, from: t.s1.from, dur: t.s1.dur };
			return this.rerender();
		}
		if (a === "te-rm2") { this.te.s2 = null; return this.rerender(); }
		if (a === "te-save") {
			const t = this.te, v = this.nwCheck(t);
			if (v.slots.some((x) => x.past)) return warn("A time is in the past");
			const vals = {
				date: t.s1.date, from: t.s1.from, to: this.addMin(t.s1.from, t.s1.dur),
				date2: t.s2 ? t.s2.date : "", from2: t.s2 ? t.s2.from : "", to2: t.s2 ? this.addMin(t.s2.from, t.s2.dur) : "",
			};
			const busy = [].concat(...v.slots.map((x) => x.busy));
			const go = () => { this.te = null; this.dtSave(r, vals, "Time updated"); };
			if (busy.length) return frappe.confirm(frappe.utils.escape_html(busy.map((b) => `${aplRep(b.u)} is busy ${b.row.from}–${b.row.to}`).join(", ")) + ". Save anyway?", go);
			return go();
		}
		if (a === "checkin") {
			if (!this.repsOf(r).length) return warn("Add a participant first");
			if (r.slot2) return warn("Confirm the time first");
			if (r.date > today) return warn("You can check in on the day of the visit");
			return this.dtSave(r, { status: "In Meeting", checkin: this.nowStr().slice(11, 16) }, "Checked in");
		}
		if (a === "cancel") return frappe.confirm("Cancel this appointment?", () => this.dtSave(r, { status: "Cancelled" }, "Appointment cancelled"));
		if (a === "complete") return frappe.show_alert({ message: "Complete Visit form comes in the next step", indicator: "blue" }, 4);
	}

	// save to server (live) or just in memory (sample data)
	dtSave(r, vals, msg) {
		const done = (row) => {
			if (row) {
				Object.assign(r, row);
				(row.reps || []).forEach((u, i) => { if ((row.rep_names || [])[i]) APL_REP_NAMES[u] = row.rep_names[i]; });
			}
			else {
				Object.keys(vals).forEach((k) => { if (["date2", "from2", "to2"].indexOf(k) < 0) r[k] = vals[k]; });
				if (vals.reps) r.rep = vals.reps[0] || "";
				if ("date2" in vals) r.slot2 = vals.date2 ? { date: vals.date2, from: vals.from2, to: vals.to2 } : null;
				if ("date2" in vals) r.slot2 = null;
			}
			this.dt = null;
			this.busyCache = {};
			this.renderAll();
			this.renderDetail(r.id);
			frappe.show_alert({ message: frappe.utils.escape_html(msg), indicator: "green" }, 4);
		};
		if (!this.live) return done(null);
		frappe.call({
			method: APL_METHOD + "update_appointment",
			args: { name: r.id, values: JSON.stringify(vals) },
			freeze: true,
			callback: (res) => done((res.message || {}).row),
		});
	}
}