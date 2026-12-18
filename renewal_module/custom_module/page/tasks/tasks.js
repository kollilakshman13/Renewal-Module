// SaleIQ Tasks — list, detail and 3-step new-task wizard.
// Routes:  /app/tasks            list
//          /app/tasks/new        wizard (prefill: ?reference=&reference_to=&subject=&type=, or frappe.route_options)
//          /app/tasks/<name>     detail
//          /app/tasks/<name>/edit  detail (fields are edited inline there)
// Linked records open in their SaleIQ page where one exists (see TQ_RECORD_PAGES).
// The previous implementation is kept in ./tasksv1 for reference.

frappe.pages['tasks'].on_page_load = function (wrapper) {
	new taskspage(wrapper);
};

frappe.pages['tasks'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	// all page styles are scoped to [data-route^="tasks"], same as Opp list v3
	if (!String($("body").attr("data-route") || "").startsWith("tasks")) $("body").attr("data-route", "tasks");
	tqLoadFonts();
	const ensureSupportLayoutLoaded = (cb) => {
		if (typeof loadSupportLayout === "function") return cb();
		frappe.require(["/assets/renewal_module/js/issue_themes/support_layout2.js"], () => {
			setTimeout(cb, 10);
		});
		frappe.require(["/assets/renewal_module/css/issue_themes/support_theme2.css"]);
	};
	ensureSupportLayoutLoaded(() => {
		loadSupportLayout(pageWrapper, () => {
			if (!frappe.tasks_page || frappe.tasks_page.wrapper !== pageWrapper) {
				frappe.tasks_page = new taskspage(pageWrapper);
			}
			frappe.tasks_page.render();
		});
	});
};

/* ------------------------------------------------------------------ */
/* constants & helpers                                                  */
/* ------------------------------------------------------------------ */

const TQ_API = "renewal_module.custom_module.page.tasks.tasks.";
const TQ_FLOW = ["Open", "Working", "Pending Review", "Completed"];
const TQ_FLOW_LABEL = { "Open": "Open", "Working": "Working", "Pending Review": "Pending review", "Completed": "Completed" };
const TQ_OPEN = ["Open", "Working", "Pending Review", "Overdue"];
const TQ_TYPE_STYLE = {
	"Demo": ["#f3e8ff", "#6b21a8"], "Pricing": ["#fef3c7", "#92400e"], "Follow-up": ["#e0f2fe", "#075985"],
	"Site survey": ["#dcfce7", "#166534"], "Proposal": ["#eef2ff", "#3730a3"], "Meeting": ["#fce7f3", "#9d174d"],
	"Other": ["#f1f3f8", "#2a3050"],
};
// same colours whatever the spelling ("Follow Up", "Follow-up", "site survey")
const tqTypeStyle = (t) => { const k = String(t || "").toLowerCase().replace(/[^a-z0-9]/g, ""); const hit = Object.keys(TQ_TYPE_STYLE).find((x) => x.toLowerCase().replace(/[^a-z0-9]/g, "") === k); return hit ? TQ_TYPE_STYLE[hit] : null; };
const TQ_AV = [["#e0e7ff", "#3730a3"], ["#dcfce7", "#166534"], ["#fee2e2", "#991b1b"], ["#fce7f3", "#9d174d"],
	["#ffedd5", "#9a3412"], ["#e0f2fe", "#075985"], ["#f3e8ff", "#6b21a8"], ["#fef3c7", "#92400e"]];
// status pill colours [background, text, dot]
const TQ_STATUS_PILL = {
	"Open": ["#eef2ff", "#2f4de0", "#2f4de0"], "Working": ["#fffbeb", "#b45309", "#f59e0b"],
	"Pending Review": ["#fff7ed", "#c2410c", "#f97316"], "Overdue": ["#fff1f2", "#be123c", "#e11d48"],
	"Template": ["#f5f3ff", "#6d28d9", "#7c3aed"], "Completed": ["#ecfdf5", "#047857", "#10b981"],
	"Cancelled": ["#f1f5f9", "#475569", "#94a3b8"],
};
const tqStatusPill = (s) => TQ_STATUS_PILL[s] || ["#f1f3f8", "#2a3050", "#9ca3af"];
const TQ_STATUS_DOT = { "Open": "#2f4de0", "Working": "#f59e0b", "Pending Review": "#d97706", "Overdue": "#be123c", "Completed": "#10b981", "Cancelled": "#9ca3af", "Template": "#9ca3af" };
const TQ_STATUS_TEXT = { "Pending Review": "#b45309", "Overdue": "#be123c", "Completed": "#047857", "Cancelled": "#6b7190" };
const TQ_PRIO = { "Urgent": "#be123c", "High": "#be123c", "Medium": "#b45309", "Low": "#4b5270" };
const TQ_PRIO_PILL = { "Urgent": ["#fff1f2", "#be123c"], "High": ["#fff1f2", "#be123c"], "Medium": ["#fffbeb", "#b45309"], "Low": ["#f1f3f8", "#4b5270"] };
// activity panel: [background, colour, icon path] (same palette as Quote list v3)
const TQA_TYPES = {
	Note: ["#eef2ff", "#4338ca", "M14 3v4a1 1 0 0 0 1 1h4M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2zM9 13h6M9 17h4"],
	Call: ["#d9f7ea", "#047857", "M5 4h4l2 5l-2.5 1.5a11 11 0 0 0 5 5l1.5 -2.5l5 2v4a2 2 0 0 1 -2 2a16 16 0 0 1 -15 -15a2 2 0 0 1 2 -2"],
	Appointment: ["#fff0e2", "#c2410c", "M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2zM16 3v4M8 3v4M4 11h16"],
	Task: ["#ffe4e6", "#be123c", "M9 11l3 3l8 -8M20 12v6a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2h9"],
	Comment: ["#f1f3f9", "#4b5270", "M8 9h8M8 13h6M18 4a3 3 0 0 1 3 3v8a3 3 0 0 1 -3 3h-5l-5 3v-3h-2a3 3 0 0 1 -3 -3v-8a3 3 0 0 1 3 -3h12z"],
};
const TQ_PRIOS_FALLBACK = ["Low", "Medium", "High", "Urgent"];
const TQ_DUE = [["", "Any time"], ["today", "Today"], ["week", "This week"], ["next7", "Next 7 days"], ["none", "No due date"]];
const TQ_DURS = [["30 min", 30], ["1 hour", 60], ["2 hours", 120], ["Half day", 240], ["Full day", 540]];
// quick filter buttons: [kind, label, state key, search placeholder]
const TQ_QUICK = [
	["id", "ID", "ids", "Search task ID or subject"],
	["assigned", "Assigned to", "assigned", "Search person, designation"],
	["status", "Status", "statuses", "Search status"],
	["priority", "Priority", "priorities", "Search priority"],
];
// due is set only by the "Due today" summary tile (there is no Due filter button)
const tqEmptyQuick = () => ({ ids: [], assigned: [], statuses: [], priorities: [], due: "" });
const TQ_SPANS = [
	["today", "Today"], ["yesterday", "Yesterday"], ["tomorrow", "Tomorrow"],
	["this week", "This Week"], ["last week", "Last Week"], ["next week", "Next Week"],
	["this month", "This Month"], ["last month", "Last Month"], ["next month", "Next Month"],
	["last 7 days", "Last 7 Days"], ["last 30 days", "Last 30 Days"], ["last 60 days", "Last 60 Days"], ["last 90 days", "Last 90 Days"],
	["next 7 days", "Next 7 Days"], ["next 30 days", "Next 30 Days"],
	["this quarter", "This Fiscal Quarter"], ["last quarter", "Last Fiscal Quarter"], ["next quarter", "Next Fiscal Quarter"],
	["this fiscal year", "This Fiscal Year"], ["last fiscal year", "Last Fiscal Year"], ["next fiscal year", "Next Fiscal Year"],
	["this calendar year", "This Calendar Year"], ["last calendar year", "Last Calendar Year"],
];

const TQ_I = {
	back: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
	plus: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
	search: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#8a90ad" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
	chev: '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
	filter: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
	edit: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>',
	box: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2f4de0" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M21 8 12 3 3 8v8l9 5 9-5Z"/><path d="m3 8 9 5 9-5M12 13v8"/></svg>',
	user: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
	trash: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6"/></svg>',
	chev: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
	more: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
};

const tqEsc = (v) => frappe.utils.escape_html(v == null ? "" : String(v));

function tqLoadFonts() {
	// same font files as Opp list v3, so both pages render identically
	if (document.querySelector('link[data-opp-list-v3-fonts="1"]') || document.getElementById("tq-fonts")) return;
	const l = document.createElement("link");
	l.id = "tq-fonts";
	l.rel = "stylesheet";
	l.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700;1,9..40,400&display=swap";
	l.setAttribute("data-opp-list-v3-fonts", "1");
	document.head.appendChild(l);
}

function tqInitials(name) {
	const parts = String(name || "?").replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
	if (!parts.length) return "?";
	if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
	return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function tqColor(seed) {
	let h = 0;
	const s = String(seed || "");
	for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
	return TQ_AV[h % TQ_AV.length];
}

function tqAvatar(name, size = 24, seed = null, image = null) {
	const [bg, fg] = tqColor(seed || name);
	const fs = size >= 30 ? 11 : 10;
	const inner = image ? `<img src="${tqEsc(image)}" alt="">` : tqEsc(tqInitials(name));
	return `<span class="tq-av" style="width:${size}px;height:${size}px;background:${bg};color:${fg};font-size:${fs}px">${inner}</span>`;
}

function tqTypeChip(type) {
	if (!type) return '<span class="tq-type" style="background:#f1f3f9;color:#9aa1bd">No type</span>';
	const t = type;
	const [bg, fg] = tqTypeStyle(t) || tqColor(t);
	return `<span class="tq-type" style="background:${bg};color:${fg}">${tqEsc(t)}</span>`;
}

function tqDt(v) { return v ? moment(v) : null; }

function tqWindow(t) {
	// Task has a Date start + Datetime end; the wizard stores the duration in expected_time (hours).
	const end = tqDt(t.end_dt || t.exp_end_date);
	let start = t.start_dt ? tqDt(t.start_dt) : null;
	let startHasTime = !!t.start_dt;
	if (!start && end && Number(t.expected_time)) {
		const derived = end.clone().subtract(Number(t.expected_time) * 60, "minutes");
		// older tasks use expected_time as a work estimate; only trust it when it matches the start date
		if (!t.exp_start_date || derived.isSame(moment(t.exp_start_date), "day")) {
			start = derived;
			startHasTime = true;
		}
	}
	if (!start && t.exp_start_date) start = tqDt(t.exp_start_date);
	if (t.start_dt && start && end && !end.clone().subtract(Number(t.expected_time || 0) * 60, "minutes").isSame(start)) startHasTime = false;
	if (t.start_dt && !Number(t.expected_time)) startHasTime = false;
	return { start, end, startHasTime };
}

function tqIsOverdue(t) {
	if (t.status === "Overdue") return true;
	if (!["Open", "Working", "Pending Review"].includes(t.status)) return false;
	return !!(t.exp_end_date && moment(t.exp_end_date).isBefore(moment()));
}

function tqDisplayStatus(t) { return tqIsOverdue(t) ? "Overdue" : (t.status || "Open"); }

function tqStatusHTML(status) {
	const label = TQ_FLOW_LABEL[status] || status;
	const color = TQ_STATUS_TEXT[status] ? `color:${TQ_STATUS_TEXT[status]}` : "";
	return `<span class="tq-status" style="${color}"><span class="tq-dot" style="background:${TQ_STATUS_DOT[status] || "#9ca3af"}"></span>${tqEsc(label)}</span>`;
}

function tqWhen(m) {
	if (!m) return "";
	const now = moment();
	if (m.isSame(now, "day")) return "today " + m.format("HH:mm");
	if (m.isSame(now.clone().subtract(1, "day"), "day")) return "yesterday " + m.format("HH:mm");
	return m.format(m.isSame(now, "year") ? "DD MMM HH:mm" : "DD MMM YYYY HH:mm");
}

function tqDuration(mins) {
	if (!mins || mins <= 0) return "—";
	const d = Math.floor(mins / 1440), h = Math.floor((mins % 1440) / 60), m = Math.round(mins % 60);
	const out = [];
	if (d) out.push(d + (d === 1 ? " day" : " days"));
	if (h) out.push(h + (h === 1 ? " hour" : " hours"));
	if (m) out.push(m + " min");
	return out.join(" ");
}

// records that have their own SaleIQ page open there; everything else opens the standard form
const TQ_RECORD_PAGES = {
	"Opportunity": "opp-list-v3",
	"Quotation": "quote-list-v3",
	"Customer Order Form": "cof-list-v3",
	"Supplier Quotation": "supplier-quote-list-",
	"Renewal List": "renewals-v3",
	"ORC List": "orc-list-v3",
	"Task": "tasks",
};
function tqRecordUrl(dt, dn) {
	const page = TQ_RECORD_PAGES[dt];
	return page ? `/app/${page}/${encodeURIComponent(dn)}` : `/app/${frappe.router ? frappe.router.slug(dt) : String(dt).toLowerCase().replace(/ /g, "-")}/${encodeURIComponent(dn)}`;
}
function tqOpenRecord(dt, dn, e) {
	if (!dt || !dn) return;
	if (e && (e.ctrlKey || e.metaKey || e.button === 1)) { window.open(tqRecordUrl(dt, dn), "_blank"); return; }
	const page = TQ_RECORD_PAGES[dt];
	if (page) frappe.set_route(page, dn);
	else frappe.set_route("Form", dt, dn);
}

function tqPlural(n, word) { return `${n} ${word}${n === 1 ? "" : "s"}`; }

function tqSanitize(html) {
	const tpl = document.createElement("template");
	tpl.innerHTML = html || "";
	tpl.content.querySelectorAll("script,style,iframe,object,embed,link,meta,form").forEach((n) => n.remove());
	tpl.content.querySelectorAll("*").forEach((n) => {
		[...n.attributes].forEach((a) => {
			const name = a.name.toLowerCase();
			if (name.startsWith("on") || ((name === "href" || name === "src") && /^\s*javascript:/i.test(a.value))) n.removeAttribute(a.name);
		});
	});
	return tpl.innerHTML;
}

function tqHtmlToText(html) {
	if (!html) return "";
	const div = document.createElement("div");
	div.innerHTML = String(html).replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>\s*<p[^>]*>/gi, "\n").replace(/<\/(div|li)>/gi, "\n");
	return (div.textContent || "").replace(/\n{3,}/g, "\n\n").trim();
}

function tqTextToHtml(text) {
	if (!text) return "";
	return String(text).split(/\n{2,}/).map((p) => `<p>${tqEsc(p).replace(/\n/g, "<br>")}</p>`).join("");
}

function tqLocalInput(m) { return m ? m.format("YYYY-MM-DDTHH:mm") : ""; }

/* ------------------------------------------------------------------ */
/* page                                                                 */
/* ------------------------------------------------------------------ */

class taskspage {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.page = frappe.ui.make_app_page({ parent: wrapper, title: "", single_column: true });
		this.meta = null;
		this.list = {
			scope: localStorage.getItem("tq_scope") || "my",
 q: tqEmptyQuick(), qLabel: {},
			adv: [], advLabels: [], activeSaved: null, activeSig: null, page: 1, page_length: 20,
			rows: [], total: 0, counts: {}, kpis: {},
		};
		this._req = 0;
		$(document).on("mousedown.tqmenu", (e) => {
			if (!$(e.target).closest(".tq-menu, [data-tq-menu]").length) this.closeMenu();
		});
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) {
				setTimeout(waitForContent, 50);
				return;
			}
			tqLoadFonts();
			$content.empty().append('<div class="tq-root"></div>');
			this.$root = $content.find(".tq-root");
			this.handleRoute();
		};
		waitForContent();
	}

	handleRoute() {
		const route = frappe.get_route();
		this.closeMenu();
		this.setActiveSidebar();
		if (route[1] === "new") return this.show_wizard(null);
		if (route[1] && route[2] === "edit") return this.show_detail(route[1], { edit: true });
		if (route[1]) return this.show_detail(route[1]);
		return this.show_list();
	}

	setPageTitle(title) {
		document.title = title;
		this.page.set_title(title);
	}

	setActiveSidebar() {
		const baseRoute = frappe.get_route()[0];
		$(".side-nav-link").removeClass("active-menu");
		$(".side-nav-item").removeClass("active-menu-item");
		$(".menu-parent").removeClass("active");
		$(".side-nav-link[data-page]").each(function () {
			if ($(this).data("page") !== baseRoute) return;
			$(this).addClass("active-menu");
			$(this).closest(".side-nav-item").addClass("active-menu-item");
			const $parent = $(this).closest(".menu-parent");
			if ($parent.length) {
				$parent.addClass("active");
				$parent.closest(".sub-menu").each((idx, el) => $(el).closest(".menu-parent").addClass("active"));
			}
		});
		if (window.syncSupportSidebarArrows) window.syncSupportSidebarArrows();
	}

	async getMeta() {
		if (this.meta) return this.meta;
		const r = await frappe.call({ method: TQ_API + "get_board_meta" });
		this.meta = r.message || { types: [], departments: [], link_doctypes: [], people: [], teams: [] };
		this.meta.peopleMap = {};
		(this.meta.people || []).forEach((p) => { this.meta.peopleMap[p.user] = p; });
		return this.meta;
	}

	/* ---------------- dropdown menu ---------------- */

	openMenu(anchor, items, { searchable = false, onPick } = {}) {
		this.closeMenu();
		const $m = $('<div class="tq-menu" role="menu"></div>').appendTo(document.body);
		const draw = (q = "") => {
			const ql = q.toLowerCase();
			const html = items.filter((it) => it.sep || !ql || (it.label || "").toLowerCase().includes(ql)).map((it, i) => {
				if (it.sep) return '<div class="tq-menu-sep"></div>';
				const cls = ["tq-menu-item", it.on ? "on" : "", it.danger ? "danger" : ""].join(" ");
				const x = it.removable ? `<span class="tq-menu-x" data-remove="${i}" title="Remove">×</span>` : "";
				return `<button type="button" class="${cls}" data-idx="${items.indexOf(it)}"><span>${tqEsc(it.label)}</span>${it.hint ? `<span class="tq-muted">${tqEsc(it.hint)}</span>` : ""}${x}</button>`;
			}).join("");
			$m.find(".tq-menu-list").html(html || '<div class="tq-muted" style="padding:8px 10px">No matches</div>');
		};
		$m.html((searchable ? '<input type="text" placeholder="Search…">' : "") + '<div class="tq-menu-list"></div>');
		draw();
		const r = anchor.getBoundingClientRect();
		const left = Math.min(r.left + window.scrollX, window.scrollX + document.documentElement.clientWidth - 310);
		$m.css({ top: r.bottom + window.scrollY + 4, left: Math.max(8, left) });
		if (searchable) $m.find("input").on("input", (e) => draw(e.target.value)).trigger("focus");
		$m.on("click", ".tq-menu-x", (e) => {
			e.stopPropagation();
			const it = items[$(e.currentTarget).closest(".tq-menu-item").data("idx")];
			if (it && it.onRemove) it.onRemove();
			this.closeMenu();
		});
		$m.on("click", ".tq-menu-item", (e) => {
			const it = items[$(e.currentTarget).data("idx")];
			this.closeMenu();
			if (it && it.action) it.action();
			else if (it && onPick) onPick(it.value, it);
		});
		this.$menu = $m;
	}

	closeMenu() {
		if (this.$menu) { this.$menu.remove(); this.$menu = null; }
	}

	/* ================================================================ */
	/* LIST                                                              */
	/* ================================================================ */

	readUrlState() {
		const L = this.list;
		const params = new URLSearchParams(window.location.search);
		const raw = params.get("filters");
		if (raw) {
			try {
				let parsed = raw;
				for (let i = 0; i < 2 && typeof parsed === "string"; i++) {
					try { parsed = JSON.parse(parsed); } catch (e) { parsed = JSON.parse(decodeURIComponent(parsed)); }
				}
				// deep links from other pages (e.g. Opportunity → tasks of this record) become filters here
				this.applyFilterArray(parsed || []);
			} catch (e) {
				console.warn("tasks: could not read ?filters=", e);
			}
		}
		const status = params.get("status");
		if (status) L.q.statuses = status.split(",").map((x) => x.trim()).filter(Boolean);
		if (params.get("id")) L.q.ids = [params.get("id")];
	}

	writeUrlState() {
		const f = this.listFilters();
		const qs = f.length ? "?" + new URLSearchParams({ filters: JSON.stringify(f) }).toString() : "";
		window.history.replaceState({}, "", window.location.pathname + qs);
	}

	show_list() {
		this.setPageTitle("Tasks");
		this.readUrlState();
		const L = this.list;
		// layout lives in tasks.html (view "list"); the JS fills its data-el placeholders
		this.$root.html(frappe.render_template("tasks", {
			view: "list", scope: L.scope, icons: TQ_I,
			scopes: [["my", "My tasks"], ["team", "My team"], ["all", "All"]],
		}));

		this.bindList();
		this.drawFilterBar();
		this.loadList(true);
		// labels for filters that came in through the URL
		this.advFieldList().then(() => { this.relabelAdv(); this.drawChips(); }).catch(() => { });
	}

	bindList() {
		const L = this.list;
		const $r = this.$root;
		$r.on("click", "[data-scope]", (e) => {
			L.scope = $(e.currentTarget).data("scope");
			localStorage.setItem("tq_scope", L.scope);
			$r.find("[data-scope]").removeClass("on");
			$(e.currentTarget).addClass("on");
			this.loadList(true);
		});
		$r.on("click", "[data-act='new']", () => frappe.set_route("tasks", "new"));
		$r.on("click", "[data-kpi-status]", (e) => {
			const st = String($(e.currentTarget).data("kpi-status"));
			// a tile filters by its status; clicking the active tile again clears it
			L.q.statuses = $(e.currentTarget).hasClass("is-active") ? [] : [st];
			L.q.due = "";
			this.filtersChanged();
		});
		$r.on("click", "[data-kpi-due]", (e) => {
			const due = $(e.currentTarget).data("kpi-due");
			L.q.due = L.q.due === due ? "" : due;
			this.filtersChanged();
		});
		$r.on("click", "[data-pg]", (e) => {
			const p = Number($(e.currentTarget).data("pg"));
			const pages = Math.max(1, Math.ceil(L.total / L.page_length));
			if (p >= 1 && p <= pages && p !== L.page) {
				L.page = p;
				this.loadList(false);
				const wrap = this.$root.find(".tq-table-wrap")[0];
				if (wrap) wrap.scrollTop = 0;
			}
		});
		$r.on("click", "[data-act='refresh']", async (e) => {
			const $b = $(e.currentTarget).addClass("is-refreshing");
			try { await this.loadList(false); } finally { $b.removeClass("is-refreshing"); }
		});
		$r.on("click", "[data-link-dt]", (e) => {
			e.stopPropagation();
			e.preventDefault();
			tqOpenRecord(String($(e.currentTarget).data("link-dt")), String($(e.currentTarget).data("link-dn")), e);
		});
		$r.on("click", "tr[data-task]", (e) => {
			if ($(e.target).closest("a[data-link-dt]").length) return;
			const name = $(e.currentTarget).data("task");
			if (e.ctrlKey || e.metaKey) window.open(`/app/tasks/${encodeURIComponent(name)}`, "_blank");
			else frappe.set_route("tasks", name);
		});
		// filter popups: a click anywhere else closes them (and applies a pending pick, like Opp list v3)
		$(document).off("click.tqpop").on("click.tqpop", (e) => {
			if (!$(e.target).closest(".tq-fbw").length) this.closePopups(true);
		});
	}

	// any filter changed: back to page 1, refresh bar + chips + URL + data
	filtersChanged() {
		const L = this.list;
		const sig = JSON.stringify(this.listFilters());
		if (L.activeSaved && L.activeSig !== sig) L.activeSaved = null;
		this.drawFilterBar();
		this.writeUrlState();
		this.loadList(true);
	}

	/* ---------------- quick filter buttons ---------------- */

	drawFilterBar() {
		const L = this.list;
		const bd = (n) => (n ? `<span class="bd">${n}</span>` : "");
		const btn = (kind, label, n, on) => `<span class="tq-fbw"><button type="button" class="tq-fbtn ${on ? "on" : ""}" data-pick="${kind}" title="${tqEsc(label)}"><span class="lbl">${tqEsc(label)}</span>${bd(n)}${TQ_I.chev}</button></span>`;
		this.$root.find("[data-el='fbtns']").html(
			TQ_QUICK.map(([kind, label, key]) => btn(kind, label, L.q[key].length, L.q[key].length)).join(""),
		);
		const n = L.adv.length;
		this.$root.find("[data-el='more']").html(`
			<span class="tq-fbw" data-el="advwrap"><button type="button" class="tq-fbtn ${n ? "on" : ""}" data-pick="adv">${TQ_I.filter}<span class="lbl">Filter</span>${bd(n)}${TQ_I.chev}</button></span>
			<span class="tq-fbw" data-el="svwrap"><button type="button" class="tq-fbtn ${L.activeSaved ? "on" : ""}" data-pick="saved">
				<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 7v14l-6 -4l-6 4v-14a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4z"/></svg>
				<span class="lbl">${tqEsc(L.activeSaved || "Saved filters")}</span>${TQ_I.chev}</button></span>`);
		this.$root.find("[data-pick]").off("click").on("click", (e) => {
			e.stopPropagation();
			const kind = $(e.currentTarget).data("pick");
			const $host = $(e.currentTarget).parent();
			const wasOpen = $host.find(".tq-pop").length;
			this.closePopups(true);
			if (wasOpen) return;
			if (kind === "adv") this.openAdv($host);
			else if (kind === "saved") this.openSaved($host);
			else this.openPick(kind, $host);
		});
		this.drawChips();
	}

	closePopups(applyPending = true) {
		if (this._popClose) {
			const fn = this._popClose;
			this._popClose = null;
			fn(applyPending);
		}
		this.$root && this.$root.find(".tq-pop").remove();
	}

	fitPopup($p) {
		// keep a popup inside the window
		$p.css({ left: "", right: "" });
		const r = $p[0].getBoundingClientRect();
		const w = window.innerWidth;
		if (r.right > w - 12) $p.css({ left: "auto", right: 0 });
		if ($p[0].getBoundingClientRect().left < 10) $p.css({ left: 0, right: "auto" });
	}

	async openPick(kind, $host) {
		const L = this.list;

		// ---- Due: one choice

		// ---- multi-select with live options + counts from the server
		const conf = TQ_QUICK.find((q) => q[0] === kind);
		const key = conf[2];
		const picked = L.q[key].map(String);
		let dirty = false;
		const $p = $(`<span class="tq-pop">
			<span class="q"><input placeholder="${tqEsc(conf[3])}" autocomplete="off"><button class="tq-q-clear" type="button" style="display:none" aria-label="Clear search">×</button></span>
			<span class="ls"><span class="none">Loading…</span></span>
			<span class="ft"><button type="button" class="clr">Clear</button><button type="button" class="ok">Done</button></span></span>`).appendTo($host);
		this.fitPopup($p);
		$p.on("click", (e) => e.stopPropagation());

		const people = kind === "assigned" || kind === "owner";
		const draw = (res) => {
			const sel = res.filter((r) => picked.includes(String(r.v)));
			const rest = res.filter((r) => !picked.includes(String(r.v)));
			const list = sel.concat(rest);
			$p.find(".ls").html(list.length ? list.map((r) => {
				const on = picked.includes(String(r.v));
				const c = tqColor(r.v);
				const lead = people ? `<span class="av" style="background:${c[0]};color:${c[1]}">${tqEsc(tqInitials(r.t))}</span>`
					: kind === "type" ? `<span class="dot" style="background:${(tqTypeStyle(r.v) || c)[1]}"></span>`
						: kind === "priority" ? `<span class="dot" style="background:${TQ_PRIO[r.v] || "#c3c9de"}"></span>`
							: kind === "status" ? `<span class="dot" style="background:${tqStatusPill(r.v)[2]}"></span>` : "";
				return `<button type="button" class="op ${on ? "on" : ""}" data-v="${tqEsc(r.v)}" title="${tqEsc([r.t, r.s].filter(Boolean).join(" · "))}">
					<span class="tq-lck ${on ? "on" : ""}">${on ? "✓" : ""}</span>${lead}
					<span style="min-width:0;flex-grow:1"><b style="${kind === "id" ? "color:#2f4de0" : ""}">${tqEsc(r.t)}</b>${r.s ? `<span class="s">${tqEsc(r.s)}</span>` : ""}</span>
					${r.n !== undefined ? `<span class="n">${r.n}</span>` : ""}
				</button>`;
			}).join("") : '<span class="none">No matches</span>');
		};
		let lastReq = 0;
		const search = async (txt) => {
			const req = ++lastReq;
			const r = await frappe.call({
				method: TQ_API + "get_task_filter_options",
				args: { kind, txt: txt || "", scope: L.scope, names: JSON.stringify(picked) },
			}).catch(() => null);
			if (req !== lastReq || !$p.closest("body").length) return;
			const res = (r && r.message) || [];
			res.forEach((x) => { L.qLabel[`${kind}:${x.v}`] = x.t; });
			draw(res);
		};

		$p.on("click", "[data-v]", (e) => {
			const v = String($(e.currentTarget).attr("data-v"));
			const i = picked.indexOf(v);
			if (i >= 0) picked.splice(i, 1); else picked.push(v);
			dirty = true;
			const on = i < 0;
			$(e.currentTarget).toggleClass("on", on).find(".tq-lck").toggleClass("on", on).text(on ? "✓" : "");
		});
		const apply = () => {
			this._popClose = null;
			L.q[key] = picked.slice();
			$p.remove();
			this.filtersChanged();
		};
		this._popClose = (should) => { if (should && dirty) apply(); else $p.remove(); };
		$p.find(".ok").on("click", (e) => { e.stopPropagation(); apply(); });
		$p.find(".clr").on("click", (e) => { e.stopPropagation(); picked.length = 0; dirty = true; apply(); });

		let t;
		const $q = $p.find(".q input"), $qc = $p.find(".tq-q-clear");
		$q.on("input", (e) => {
			clearTimeout(t);
			$qc.toggle(!!e.target.value);
			t = setTimeout(() => search(e.target.value.trim()), 250);
		}).on("keydown", (e) => {
			if (e.key === "Enter") apply();
			else if (e.key === "Escape") { if ($q.val()) { e.stopPropagation(); $q.val(""); $qc.hide(); search(""); } else this.closePopups(false); }
		}).trigger("focus");
		$qc.on("click", (e) => { e.stopPropagation(); $q.val("").trigger("focus"); $qc.hide(); search(""); });
		search("");
	}

	/* ---------------- chips ---------------- */

	drawChips() {
		const L = this.list;
		const label = (kind, v) => L.qLabel[`${kind}:${v}`] || (v === "__none__" ? (kind === "type" ? "No type" : "Not linked") : v);
		const chips = [];
		TQ_QUICK.forEach(([kind, title, key]) => {
			L.q[key].forEach((v) => chips.push([title, label(kind, v), () => { L.q[key] = L.q[key].filter((x) => x !== v); }]));
		});
		if (L.q.due) chips.push(["Due", (TQ_DUE.find((d) => d[0] === L.q.due) || ["", L.q.due])[1], () => { L.q.due = ""; }]);
		L.advLabels.forEach((lab, i) => chips.push([lab[0], lab[1], () => { L.adv.splice(i, 1); L.advLabels.splice(i, 1); }]));
		const $c = this.$root.find("[data-el='chips']");
		if (!chips.length) { $c.empty().removeClass("tq-lchips"); return; }
		$c.addClass("tq-lchips").html(chips.map((c, i) => `<span class="tq-lchip" title="${tqEsc(c[0] + " " + c[1])}"><em>${tqEsc(c[0])}</em>${tqEsc(c[1])}<button type="button" data-chip="${i}" aria-label="Remove filter">×</button></span>`).join("")
			+ '<button type="button" class="clrall" data-el="clrall">Clear all</button>');
		$c.off("click").on("click", "[data-chip]", (e) => {
			chips[+$(e.currentTarget).data("chip")][2]();
			this.filtersChanged();
		}).on("click", "[data-el='clrall']", () => {
			this.resetFilters();
			this.filtersChanged();
		});
	}

	resetFilters() {
		const L = this.list;
		L.q = tqEmptyQuick();
		L.adv = [];
		L.advLabels = [];
		L.activeSaved = null;
	}

	/* ---------------- advanced filter (Opp list v3 model) ---------------- */

	async advFieldList() {
		if (this.advFields) return this.advFields;
		const r = await frappe.call({ method: TQ_API + "get_task_filter_fields" });
		const m = r.message || {};
		this.advFields = m.fields || [];
		this.fiscalYears = m.fiscal_years || [];
		return this.advFields;
	}

	advField(key) {
		const f = this.advFields || [];
		return f.find((x) => x.key === key) || f.find((x) => x.fieldname === key && x.doctype === "Task") || f[0];
	}

	advOps(ft) {
		if (ft === "Check") return [["=", __("Equals")], ["!=", __("Not Equals")], ["is", __("Is")]];
		if (["Date", "Datetime"].includes(ft)) {
			return [["=", __("On")], ["!=", __("Not On")], [">", __("After")], ["<", __("Before")], [">=", __("On or After")],
				["<=", __("On or Before")], ["Between", __("Between")], ["Timespan", __("Timespan")], ["fiscal year", __("Fiscal Year")], ["is", __("Is")]];
		}
		if (["Currency", "Int", "Float", "Percent", "Duration", "Rating"].includes(ft)) {
			return [["=", __("Equals")], ["!=", __("Not Equals")], [">", __("Greater Than")], ["<", __("Less Than")],
				[">=", __("Greater Than Or Equal To")], ["<=", __("Less Than Or Equal To")], ["Between", __("Between")],
				["in", __("In")], ["not in", __("Not In")], ["is", __("Is")]];
		}
		if (ft === "Select") return [["=", __("Equals")], ["!=", __("Not Equals")], ["in", __("In")], ["not in", __("Not In")], ["is", __("Is")]];
		return [["=", __("Equals")], ["!=", __("Not Equals")], ["like", __("Like")], ["not like", __("Not Like")], ["in", __("In")],
			["not in", __("Not In")], [">", __("Greater Than")], ["<", __("Less Than")], [">=", __("Greater Than Or Equal To")],
			["<=", __("Less Than Or Equal To")], ["Between", __("Between")], ["is", __("Is")]];
	}

	advLabel(f, op, v) {
		const opTxt = (this.advOps(f.fieldtype).find((o) => o[0].toLowerCase() === String(op || "").toLowerCase()) || [op, op])[1];
		const opL = String(op || "").toLowerCase();
		const isDate = ["Date", "Datetime"].includes(f.fieldtype);
		const d = (x) => (x && isDate ? frappe.datetime.str_to_user(String(x).slice(0, 10)) : x);
		let txt;
		if (opL === "between") {
			const a = Array.isArray(v) ? v : String(v || "").split(",");
			txt = `${d((a[0] || "").trim()) || "…"} to ${d((a[1] || "").trim()) || "…"}`;
		} else if (opL === "timespan") {
			txt = (TQ_SPANS.find((s) => s[0] === String(v).toLowerCase()) || [v, v])[1];
		} else if (opL === "is" || opL === "fiscal year") {
			txt = String(v || "");
		} else if (f.fieldtype === "Check") {
			txt = String(v) === "1" ? "Yes" : "No";
		} else if (Array.isArray(v)) {
			txt = v.join(", ");
		} else {
			txt = String(isDate ? d(v) : v).replace(/^%|%$/g, "");
		}
		return [`${f.label} ${opTxt}`, txt];
	}

	relabelAdv() {
		const L = this.list;
		L.advLabels = L.adv.map((c) => this.advLabel(this.advField(c[4]) || { label: c[1], fieldtype: "Data" }, c[2], c[3]));
	}

	advValueInput(f, op, v) {
		const opL = String(op || "").toLowerCase();
		const isDate = ["Date", "Datetime"].includes(f.fieldtype);
		const isNum = ["Currency", "Int", "Float", "Percent", "Duration", "Rating"].includes(f.fieldtype);
		if (opL === "is") {
			return `<select data-k="v"><option value="set" ${v === "set" ? "selected" : ""}>set</option><option value="not set" ${v === "not set" ? "selected" : ""}>not set</option></select>`;
		}
		if (opL === "fiscal year") {
			const fys = (this.fiscalYears || []).map((x) => x.name);
			return `<select data-k="v">${fys.map((fy) => `<option value="${tqEsc(fy)}" ${fy === (v || fys[0]) ? "selected" : ""}>${tqEsc(fy)}</option>`).join("")}</select>`;
		}
		if (opL === "timespan") {
			const cur = String(v || "this week").toLowerCase();
			return `<select data-k="v">${TQ_SPANS.map(([sp, l]) => `<option value="${sp}" ${sp === cur ? "selected" : ""}>${l}</option>`).join("")}</select>`;
		}
		if (opL === "between") {
			const a = Array.isArray(v) ? v : String(v || "").split(",");
			const type = isDate ? "date" : isNum ? "number" : "text";
			return `<span class="tq-between"><input type="${type}" data-k="v_start" value="${tqEsc((a[0] || "").trim())}" placeholder="${isNum ? "Min" : "From"}">
				<span>to</span><input type="${type}" data-k="v_end" value="${tqEsc((a[1] || "").trim())}" placeholder="${isNum ? "Max" : "To"}"></span>`;
		}
		const linkDt = f.fieldtype === "Link" && f.options ? f.options : null;
		if (linkDt) {
			const val = Array.isArray(v) ? v.join(", ") : (v == null ? "" : v);
			return `<div class="tq-v-link-wrap"><input type="text" data-k="v" class="tq-v-link-input" data-doctype="${tqEsc(linkDt)}" value="${tqEsc(val)}"
				placeholder="${["in", "not in"].includes(opL) ? "Select or type, comma-separated" : "Select " + tqEsc(f.label)}" autocomplete="off">
				<div class="tq-v-link-menu"><div class="tq-v-link-list"></div></div></div>`;
		}
		if (["in", "not in"].includes(opL)) {
			const val = Array.isArray(v) ? v.join(", ") : (v == null ? "" : v);
			return `<input data-k="v" value="${tqEsc(val)}" placeholder="Values separated by commas">`;
		}
		if (f.fieldtype === "Check") return `<select data-k="v"><option value="1" ${String(v) === "1" ? "selected" : ""}>Yes</option><option value="0" ${String(v) === "0" ? "selected" : ""}>No</option></select>`;
		if (f.fieldtype === "Select") {
			const opts = String(f.options || "").split("\n").map((o) => o.trim()).filter(Boolean);
			return `<select data-k="v">${opts.map((o) => `<option value="${tqEsc(o)}" ${o === v ? "selected" : ""}>${tqEsc(o)}</option>`).join("")}</select>`;
		}
		if (isDate) return `<input type="date" data-k="v" value="${tqEsc(String(v || "").slice(0, 10))}">`;
		return `<input data-k="v" ${isNum ? 'type="number"' : ""} value="${tqEsc(v == null ? "" : String(v).replace(/^%|%$/g, ""))}" placeholder="${isNum ? "Number" : "Text"}">`;
	}

	advDefaultValue(f, op) {
		const opL = String(op || "").toLowerCase();
		if (opL === "is") return "set";
		if (opL === "timespan") return "this week";
		if (opL === "fiscal year") return ((this.fiscalYears || [])[0] || {}).name || "";
		if (opL === "between") return ["", ""];
		if (f.fieldtype === "Check") return "1";
		if (f.fieldtype === "Select") return String(f.options || "").split("\n").map((s) => s.trim()).filter(Boolean)[0] || "";
		return "";
	}

	async openAdv($host) {
		const L = this.list;
		const $p = $(`<span class="tq-pop tq-adv"><span class="hd"><b>Advanced filter</b><span>Loading fields…</span></span></span>`).appendTo($host);
		$p.on("click", (e) => e.stopPropagation());
		const fields = await this.advFieldList();
		if (!$p.closest("body").length) return;

		// working copy: [key, op, value]
		const rows = L.adv.map((c) => [c[4] || (c[0] && c[0] !== "Task" ? `${c[0]}:${c[1]}` : c[1]), c[2], Array.isArray(c[3]) ? c[3].slice() : String(c[3] ?? "").replace(/^%|%$/g, "")]);
		if (!rows.length) rows.push(["status", "=", "Open"]);

		$p.html(`<span class="hd"><b>Advanced filter</b><span>All conditions must match</span></span>
			<span class="rows"></span>
			<span class="af"><button type="button" class="clr">Clear all</button><span class="acts">
				<button type="button" class="cc">Cancel</button>
				<button type="button" class="sv"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>Save as Filter</button>
				<button type="button" class="ap">Apply</button></span></span>`);
		this.fitPopup($p);

		const fieldMenu = (f) => fields.map((x) => {
			let name = x.label, tag = "";
			if (x.is_child && x.label.includes(": ")) {
				const parts = x.label.split(": ");
				tag = parts[0];
				name = parts.slice(1).join(": ");
			}
			const on = x.key === f.key;
			return `<div class="tq-f-opt ${on ? "on" : ""}" data-val="${tqEsc(x.key)}" title="${tqEsc(x.label)}"><span class="f-name">${tqEsc(name)}</span>${tag ? `<span class="f-tag">${tqEsc(tag)}</span>` : ""}${on ? '<span class="f-chk">✓</span>' : ""}</div>`;
		}).join("");

		const draw = () => {
			$p.find(".rows").html(rows.map((r, i) => {
				const f = this.advField(r[0]);
				const ops = this.advOps(f.fieldtype);
				if (!ops.some((o) => o[0].toLowerCase() === String(r[1] || "").toLowerCase())) { r[1] = ops[0][0]; r[2] = this.advDefaultValue(f, r[1]); }
				return `<span class="cr" data-i="${i}">
					<span class="lead">${i ? "and" : "where"}</span>
					<div class="tq-f-drop">
						<button type="button" class="tq-f-btn" data-act="toggle-f"><span class="f-txt">${tqEsc(f.label)}</span>${TQ_I.chev}</button>
						<div class="tq-f-menu">
							<div class="tq-f-search-wrap">${TQ_I.search}<input type="text" class="tq-f-q" placeholder="Search field..." autocomplete="off"></div>
							<div class="tq-f-list">${fieldMenu(f)}<div class="tq-f-empty">No fields match</div></div>
						</div>
					</div>
					<select data-k="op">${ops.map((o) => `<option value="${tqEsc(o[0])}" ${o[0].toLowerCase() === String(r[1] || "").toLowerCase() ? "selected" : ""}>${tqEsc(o[1])}</option>`).join("")}</select>
					${this.advValueInput(f, r[1], r[2])}
					<button type="button" class="rm" data-rm="${i}" aria-label="Remove condition">×</button>
				</span>`;
			}).join("") + '<button type="button" class="add">+ Add condition</button>');
		};
		draw();

		// field picker
		$p.on("click", "[data-act='toggle-f']", (e) => {
			e.stopPropagation();
			const $menu = $(e.currentTarget).closest(".tq-f-drop").find(".tq-f-menu");
			const wasOpen = $menu.hasClass("open");
			$p.find(".tq-f-menu, .tq-v-link-menu").removeClass("open");
			$p.find(".cr").css("z-index", "");
			if (!wasOpen) {
				$(e.currentTarget).closest(".cr").css("z-index", 100);
				$menu.addClass("open").find(".tq-f-q").val("").trigger("focus");
				$menu.find(".tq-f-opt").show();
				$menu.find(".tq-f-empty").hide();
				const $on = $menu.find(".tq-f-opt.on")[0];
				if ($on) $on.scrollIntoView({ block: "nearest" });
			}
		});
		$p.on("click", ".tq-f-menu", (e) => e.stopPropagation());
		$p.on("input", ".tq-f-q", (e) => {
			const q = String(e.target.value || "").toLowerCase().trim();
			const $menu = $(e.currentTarget).closest(".tq-f-menu");
			let n = 0;
			$menu.find(".tq-f-opt").each(function () {
				const hit = !q || $(this).text().toLowerCase().includes(q) || String($(this).data("val")).toLowerCase().includes(q);
				$(this).toggle(hit);
				if (hit) n++;
			});
			$menu.find(".tq-f-empty").toggle(n === 0);
		});
		$p.on("click", ".tq-f-opt", (e) => {
			e.stopPropagation();
			const i = +$(e.currentTarget).closest(".cr").data("i");
			const f = this.advField($(e.currentTarget).data("val"));
			const op = this.advOps(f.fieldtype)[0][0];
			rows[i] = [f.key, op, this.advDefaultValue(f, op)];
			draw();
		});

		// link values: search the linked doctype
		let lt;
		const fetchLink = ($wrap, q) => {
			const $inp = $wrap.find(".tq-v-link-input");
			const $menu = $wrap.find(".tq-v-link-menu");
			const $list = $wrap.find(".tq-v-link-list").html('<div class="tq-v-link-empty">Loading…</div>');
			$menu.addClass("open");
			$wrap.closest(".cr").css("z-index", 100);
			frappe.call({
				type: "GET", method: "frappe.desk.search.search_link",
				args: { doctype: $inp.data("doctype"), txt: q || "", page_length: 25 },
				callback: (r) => {
					const items = (r && r.message) || [];
					$list.html(items.length ? items.map((it) => `<div class="tq-v-link-opt" data-val="${tqEsc(it.value)}">
						<div class="opt-val">${tqEsc(it.label || it.value)}</div>${it.description && it.description !== it.value ? `<div class="opt-desc">${tqEsc(it.description)}</div>` : ""}</div>`).join("")
						: '<div class="tq-v-link-empty">No results found</div>');
				},
			});
		};
		$p.on("focus click", ".tq-v-link-input", function (e) {
			e.stopPropagation();
			const $wrap = $(this).closest(".tq-v-link-wrap");
			$p.find(".tq-f-menu").removeClass("open");
			$p.find(".tq-v-link-menu").not($wrap.find(".tq-v-link-menu")).removeClass("open");
			const v = String($(this).val() || "");
			fetchLink($wrap, v.includes(",") ? v.split(",").pop().trim() : v);
		});
		$p.on("click", ".tq-v-link-menu", (e) => e.stopPropagation());
		$p.on("input", ".tq-v-link-input", function () {
			const $wrap = $(this).closest(".tq-v-link-wrap");
			const v = String($(this).val() || "");
			rows[+$(this).closest(".cr").data("i")][2] = v;
			clearTimeout(lt);
			lt = setTimeout(() => fetchLink($wrap, v.includes(",") ? v.split(",").pop().trim() : v.trim()), 250);
		});
		$p.on("click", ".tq-v-link-opt", function (e) {
			e.stopPropagation();
			const $wrap = $(this).closest(".tq-v-link-wrap");
			const $inp = $wrap.find(".tq-v-link-input");
			const i = +$wrap.closest(".cr").data("i");
			const val = String($(this).data("val") || "");
			if (["in", "not in"].includes(String(rows[i][1]).toLowerCase())) {
				const cur = String($inp.val() || "").split(",").map((s) => s.trim()).filter(Boolean);
				// the last piece is what was being typed: replace it with the pick
				if (cur.length && !$wrap.find(`.tq-v-link-opt[data-val="${CSS.escape(cur[cur.length - 1])}"]`).length) cur.pop();
				if (!cur.includes(val)) cur.push(val);
				$inp.val(cur.join(", "));
				rows[i][2] = cur.join(", ");
			} else {
				$inp.val(val);
				rows[i][2] = val;
				$wrap.find(".tq-v-link-menu").removeClass("open");
				$wrap.closest(".cr").css("z-index", "");
			}
		});
		$p.on("click", (e) => {
			if (!$(e.target).closest(".tq-f-drop").length) $p.find(".tq-f-menu.open").removeClass("open");
			if (!$(e.target).closest(".tq-v-link-wrap").length) $p.find(".tq-v-link-menu.open").removeClass("open");
			if (!$(e.target).closest(".tq-f-drop, .tq-v-link-wrap").length) $p.find(".cr").css("z-index", "");
		});

		$p.on("change input", "[data-k]", (e) => {
			const i = +$(e.currentTarget).closest(".cr").data("i");
			const k = $(e.currentTarget).data("k");
			const v = $(e.currentTarget).val();
			if (k === "op") {
				if (e.type !== "change") return;
				rows[i][1] = v;
				rows[i][2] = this.advDefaultValue(this.advField(rows[i][0]), v);
				draw();
			} else if (k === "v_start" || k === "v_end") {
				if (!Array.isArray(rows[i][2])) rows[i][2] = ["", ""];
				rows[i][2][k === "v_start" ? 0 : 1] = v;
			} else {
				rows[i][2] = v;
			}
		});
		$p.on("click", "[data-rm]", (e) => { e.stopPropagation(); rows.splice(+$(e.currentTarget).data("rm"), 1); draw(); });
		$p.on("click", ".add", (e) => { e.stopPropagation(); rows.push(["priority", "=", "High"]); draw(); });

		const commit = () => {
			const ok = rows.filter((r) => {
				const opL = String(r[1] || "").toLowerCase();
				if (opL === "is") return true;
				if (opL === "between") return Array.isArray(r[2]) && (r[2][0] || r[2][1]);
				return r[2] !== "" && r[2] != null;
			});
			L.adv = ok.map((r) => {
				const f = this.advField(r[0]);
				let v = r[2];
				const opL = String(r[1]).toLowerCase();
				if (["like", "not like"].includes(opL) && typeof v === "string" && !v.includes("%")) v = `%${v}%`;
				if (["in", "not in"].includes(opL) && typeof v === "string") v = v.split(",").map((s) => s.trim()).filter(Boolean);
				return [f.doctype || "Task", f.fieldname, r[1], v, f.key];
			});
			L.advLabels = L.adv.map((c) => this.advLabel(this.advField(c[4]), c[2], c[3]));
		};

		$p.find(".cc").on("click", (e) => { e.stopPropagation(); $p.remove(); });
		$p.find(".clr").on("click", (e) => { e.stopPropagation(); L.adv = []; L.advLabels = []; $p.remove(); this.filtersChanged(); });
		$p.find(".ap").on("click", (e) => { e.stopPropagation(); commit(); $p.remove(); this.filtersChanged(); });
		$p.find(".sv").on("click", (e) => {
			e.stopPropagation();
			commit();
			if (!this.listFilters().length) {
				frappe.msgprint(__("Add at least one condition before saving."));
				return;
			}
			$p.remove();
			this.filtersChanged();
			this.promptSaveFilter();
		});
	}

	/* ---------------- saved filters (Frappe List Filter, like Opp list v3) ---------------- */

	// current filters in Frappe format (used for saved filters + the URL)
	listFilters() {
		const L = this.list, f = [];
		if (L.q.ids.length) f.push(["Task", "name", "in", L.q.ids]);
		if (L.q.assigned.length) f.push(["Task Users", "user", "in", L.q.assigned]);
		if (L.q.statuses.length) f.push(["Task", "status", "in", L.q.statuses]);
		if (L.q.priorities.length) f.push(["Task", "priority", "in", L.q.priorities]);
		const due = { today: ["Timespan", "today"], week: ["Timespan", "this week"], next7: ["Timespan", "next 7 days"], none: ["is", "not set"] }[L.q.due];
		if (due) f.push(["Task", "exp_end_date", due[0], due[1]]);
		L.adv.forEach((c) => f.push([c[0], c[1], c[2], c[3]]));
		return f;
	}

	// split a Frappe filter array back into quick filters / advanced conditions
	applyFilterArray(arr) {
		const L = this.list;
		L.q = tqEmptyQuick();
		L.adv = [];
		const list = (v) => (Array.isArray(v) ? v : String(v).split(",").map((s) => s.trim()).filter(Boolean));
		const dueBack = { "today": "today", "this week": "week", "next 7 days": "next7" };
		(arr || []).forEach((c) => {
			if (!Array.isArray(c)) return;
			const [dt, fn, rawOp, v] = c.length >= 4 ? c : ["Task"].concat(c);
			const op = rawOp === "Equals" ? "=" : rawOp === "Not Equal" ? "!=" : String(rawOp || "=");
			const opL = op.toLowerCase();
			const task = !dt || dt === "Task";
			if (task && fn === "name" && opL === "in") L.q.ids = list(v);
			else if (dt === "Task Users" && fn === "user" && opL === "in") L.q.assigned = list(v);
			else if (task && fn === "priority" && opL === "in") L.q.priorities = list(v);
			else if (task && fn === "exp_end_date" && opL === "timespan" && dueBack[String(v).toLowerCase()]) L.q.due = dueBack[String(v).toLowerCase()];
			else if (task && fn === "exp_end_date" && opL === "is" && v === "not set") L.q.due = "none";
			else if (task && fn === "status" && opL === "in") L.q.statuses = L.q.statuses.concat(list(v));
			else if (task && fn === "status" && opL === "=" && v) L.q.statuses.push(String(v));
			else L.adv.push([dt || "Task", fn, op, v, task ? fn : `${dt}:${fn}`]);
		});
		L.advLabels = L.adv.map((c) => [`${c[1]} ${c[2]}`, Array.isArray(c[3]) ? c[3].join(", ") : String(c[3] ?? "").replace(/^%|%$/g, "")]);
		if (this.advFields) this.relabelAdv();
	}

	async loadSavedFilters(force) {
		if (this.savedFilters && !force) return this.savedFilters;
		this.savedFilters = await frappe.db.get_list("List Filter", {
			fields: ["name", "filter_name", "filters", "for_user"],
			filters: { reference_doctype: "Task" },
			or_filters: [["for_user", "=", frappe.session.user], ["for_user", "is", "not set"]],
			order_by: "filter_name asc", limit: 100,
		}).catch(() => []);
		return this.savedFilters;
	}

	async saveFilterAs(name) {
		const L = this.list;
		const filters = JSON.stringify(this.listFilters());
		await this.loadSavedFilters(true);
		const me = frappe.session.user;
		const existing = (this.savedFilters || []).find((x) => x.filter_name === name && x.for_user === me);
		if (existing) await frappe.db.set_value("List Filter", existing.name, "filters", filters);
		else await frappe.db.insert({ doctype: "List Filter", reference_doctype: "Task", filter_name: name, for_user: me, filters });
		L.activeSaved = name;
		L.activeSig = JSON.stringify(this.listFilters());
		await this.loadSavedFilters(true);
		this.drawFilterBar();
		frappe.show_alert({ message: __("Filter saved"), indicator: "green" });
	}

	promptSaveFilter() {
		frappe.prompt([{ fieldname: "filter_name", label: __("Filter Name"), fieldtype: "Data", reqd: 1, default: this.list.activeSaved || "" }],
			(v) => { const n = (v.filter_name || "").trim(); if (n) this.saveFilterAs(n); },
			__("Save as Filter"), __("Save"));
	}

	async openSaved($host) {
		const L = this.list;
		const me = frappe.session.user;
		const has = this.listFilters().length > 0;
		const $p = $(`<span class="tq-pop tq-sv"><span class="cap">SAVED FILTERS</span>
			<span class="q"><input class="tq-sv-q" placeholder="Search saved filters..." autocomplete="off"><button class="tq-q-clear" type="button" style="display:none" aria-label="Clear search">×</button></span>
			<span class="lst"><span class="none">Loading…</span></span>
			<span class="save"><span class="lb">Save current filters</span>
				<span class="tq-sv-row"><input class="tq-sv-name" placeholder="${has ? "e.g. My demos this week" : "Apply some filters first"}" ${has ? "" : "disabled"}><button type="button" class="tq-sv-btn" disabled>Save</button></span></span></span>`).appendTo($host);
		this.fitPopup($p);
		$p.on("click", (e) => e.stopPropagation());
		const fields = await this.advFieldList().catch(() => []);
		const lbl = (dt, fn) => (fields.find((f) => f.fieldname === fn && (f.doctype === (dt || "Task"))) || { label: fn }).label;
		const describe = (arr) => arr.map((c) => {
			const [dt, fn, op, v] = c.length >= 4 ? c : ["Task"].concat(c);
			const vals = Array.isArray(v) ? v.filter((x) => x !== "" && x != null) : null;
			const val = vals ? (vals.length > 2 ? `${vals.length} selected` : vals.join(", ")) : String(v ?? "").replace(/^%|%$/g, "");
			return `${lbl(dt, fn)} ${op} ${val}`;
		}).join(" · ") || "No conditions";

		const $q = $p.find(".tq-sv-q"), $qc = $p.find(".tq-q-clear");
		const drawList = () => {
			const q = String($q.val() || "").trim().toLowerCase();
			const list = this.savedFilters || [];
			const html = list.map((f) => {
				let arr = [];
				try { arr = JSON.parse(f.filters || "[]"); } catch (e) { arr = []; }
				const desc = describe(arr);
				if (q && !String(f.filter_name).toLowerCase().includes(q) && !desc.toLowerCase().includes(q)) return "";
				const mine = f.for_user === me;
				return `<span class="it ${L.activeSaved === f.filter_name ? "on" : ""}">
					<button type="button" class="go" data-apply="${tqEsc(f.name)}"><span class="dot"></span><span style="min-width:0">
						<b>${tqEsc(f.filter_name)} ${mine ? "" : '<span class="sh">SHARED</span>'}</b><span class="s">${tqEsc(desc)}</span></span></button>
					${mine ? `<button type="button" class="del" data-del="${tqEsc(f.name)}" title="Delete">×</button>` : ""}</span>`;
			}).join("");
			$p.find(".lst").html(html || `<span class="none">${list.length ? "No saved filters match." : "No saved filters yet."}</span>`);
		};
		await this.loadSavedFilters();
		drawList();
		setTimeout(() => $q.trigger("focus"), 0);
		$q.on("input", () => { $qc.toggle(!!$q.val()); drawList(); });
		$qc.on("click", (e) => { e.stopPropagation(); $q.val("").trigger("focus"); $qc.hide(); drawList(); });

		$p.on("click", "[data-apply]", (e) => {
			const f = (this.savedFilters || []).find((x) => x.name === $(e.currentTarget).data("apply"));
			if (!f) return;
			let arr = [];
			try { arr = JSON.parse(f.filters || "[]"); } catch (er) { arr = []; }
			this.applyFilterArray(arr);
			L.activeSaved = f.filter_name;
			L.activeSig = JSON.stringify(this.listFilters());
			$p.remove();
			this.filtersChanged();
			// fetch labels (names of people etc.) for the chips
			this.labelQuickValues();
		});
		$p.on("click", "[data-del]", (e) => {
			e.stopPropagation();
			const name = $(e.currentTarget).data("del");
			const f = (this.savedFilters || []).find((x) => x.name === name);
			frappe.confirm(__("Delete saved filter {0}?", [tqEsc(f ? f.filter_name : name)]), async () => {
				await frappe.db.delete_doc("List Filter", name);
				if (f && L.activeSaved === f.filter_name) L.activeSaved = null;
				await this.loadSavedFilters(true);
				drawList();
				this.drawFilterBar();
			});
		});
		const $name = $p.find(".tq-sv-name"), $btn = $p.find(".tq-sv-btn");
		$name.on("input", () => $btn.prop("disabled", !String($name.val()).trim()));
		const save = async () => {
			const n = String($name.val() || "").trim();
			if (!n) return;
			$btn.prop("disabled", true);
			await this.saveFilterAs(n);
			$p.remove();
		};
		$btn.on("click", (e) => { e.stopPropagation(); save(); });
		$name.on("keydown", (e) => { if (e.key === "Enter") save(); });
	}

	// friendly names for user/ID chips after a saved filter or deep link
	async labelQuickValues() {
		const L = this.list;
		const users = L.q.assigned.filter((u) => !L.qLabel[`assigned:${u}`]);
		if (!users.length) return;
		const r = await frappe.call({ method: TQ_API + "get_users_basic_info", args: { users: JSON.stringify(users) } }).catch(() => null);
		((r && r.message) || []).forEach((u) => {
			L.qLabel[`assigned:${u.name}`] = u.full_name || u.name;
		});
		this.drawChips();
	}

	// reset = filters changed -> back to page 1; otherwise reload the current page
	async loadList(reset) {
		const L = this.list;
		if (reset) L.page = 1;
		const req = ++this._req;
		this.$root.find(".tq-ltbl").addClass("is-refreshing");
		try {
			const args = {
				start: (L.page - 1) * L.page_length, page_length: L.page_length, scope: L.scope, tab: "all",
				quick: JSON.stringify(L.q),
				adv_filters: L.adv.length ? JSON.stringify(L.adv.map((c) => [c[0], c[1], c[2], c[3]])) : null,
			};
			const call = () => frappe.call({ method: TQ_API + "get_tasks_board", args });
			let r;
			try {
				r = await call();
			} catch (err) {
				// a one-off server hiccup (HTML 500 page instead of JSON): try once more before giving up
				if (req !== this._req) return;
				await new Promise((ok) => setTimeout(ok, 800));
				if (req !== this._req) return;
				r = await call();
			}
			if (req !== this._req) return;
			const m = r.message || {};
			L.rows = m.data || [];
			L.total = m.total || 0;
			L.counts = m.counts || {};
			L.kpis = m.kpis || {};
		} catch (e) {
			console.error(e);
		}
		if (req !== this._req) return;
		this.$root.find(".tq-ltbl").removeClass("is-refreshing");
		// page fell off the end (e.g. after a filter or delete) -> go to the last page
		const pages = Math.max(1, Math.ceil(L.total / L.page_length));
		if (L.page > pages) { L.page = pages; return this.loadList(false); }
		this.drawKpis();
		this.drawRows();
		this.drawFooter();
	}

	drawKpis() {
		const k = this.list.kpis || {};
		const dueTypes = (k.due_today_types || []).map((t) => `${t.n} ${String(t.type).toLowerCase()}${t.n === 1 ? "" : "s"}`).join(", ");
		const L = this.list;
		const tile = (n, label, sub, bg, color, st, due) => {
			const on = due ? L.q.due === due : (st && L.q.statuses.length === 1 && L.q.statuses[0] === st && !L.q.due);
			return `<div class="tq-kpi ${on ? "is-active" : ""}" style="background:${bg}" ${due ? `data-kpi-due="${due}"` : st ? `data-kpi-status="${tqEsc(st)}"` : ""} title="Click to filter by ${tqEsc(label)}">
				<div class="v" style="color:${color}">${n ?? 0}</div>
				<div class="l">${label}</div><div class="s">${tqEsc(sub || "")}</div>
			</div>`;
		};
		this.$root.find("[data-el='kpis']").html(
			tile(k.open, "Open", `${k.working || 0} working now`, "#eef2ff", "#1d2b86", "Open")
			+ tile(k.due_today, "Due today", dueTypes || "nothing due today", "#f0f9ff", "#0369a1", "", "today")
			+ tile(k.overdue, "Overdue", k.overdue ? `oldest ${tqPlural(k.oldest_overdue_days || 0, "day")} late` : "all on time", "#fff1f2", "#be123c", "Overdue")
			+ tile(k.review, "Pending review", k.review ? "waiting for review" : "nothing to review", "#fff4e6", "#c2410c", "Pending Review")
			+ tile(k.done_week, "Completed this week", k.avg_days != null ? `avg ${k.avg_days} days` : "—", "#ecfdf5", "#065f46", "Completed"),
		);
	}

	drawRows() {
		const L = this.list;
		const $rows = this.$root.find("[data-el='rows']");
		this.$root.find("[data-el='total']").html(`<b>${L.total}</b> ${L.total === 1 ? "task" : "tasks"}`);
		if (!L.rows.length) {
			$rows.html(`<tr><td colspan="7" class="tq-empty">No tasks match these filters.<br><a data-act="new" style="font-weight:600">Create a task</a></td></tr>`);
			return;
		}
		$rows.html(L.rows.map((t) => this.rowHTML(t)).join(""));
	}

	drawFooter() {
		const L = this.list;
		const per = L.page_length, total = L.total;
		const pages = Math.max(1, Math.ceil(total / per));
		const from = total ? (L.page - 1) * per + 1 : 0, to = Math.min(L.page * per, total);
		const nums = [];
		for (let p = Math.max(1, L.page - 2); p <= Math.min(pages, L.page + 2); p++) nums.push(p);
		this.$root.find("[data-el='footer']").html(`
			<span>Showing ${from}–${to} of ${total}</span>
			<span class="tq-pg">
				<button type="button" data-pg="${L.page - 1}" ${L.page <= 1 ? "disabled" : ""} aria-label="Previous page">‹</button>
				${nums[0] > 1 ? `<button type="button" data-pg="1">1</button>${nums[0] > 2 ? '<span class="gap">…</span>' : ""}` : ""}
				${nums.map((p) => `<button type="button" data-pg="${p}" class="${p === L.page ? "on" : ""}">${p}</button>`).join("")}
				${nums[nums.length - 1] < pages ? `${nums[nums.length - 1] < pages - 1 ? '<span class="gap">…</span>' : ""}<button type="button" data-pg="${pages}">${pages}</button>` : ""}
				<button type="button" data-pg="${L.page + 1}" ${L.page >= pages ? "disabled" : ""} aria-label="Next page">›</button>
			</span>`);
	}

	rowHTML(t) {
		const meta = [t.name];
		if (t.product_count) meta.push(tqPlural(t.product_count, "product"));
		if (t.comment_count) meta.push(tqPlural(t.comment_count, "comment"));
		if (!t.reference) meta.push("not linked");

		const linked = t.reference && t.reference_to
			? `<a href="${tqEsc(tqRecordUrl(t.reference, t.reference_to))}" data-link-dt="${tqEsc(t.reference)}" data-link-dn="${tqEsc(t.reference_to)}" style="font-weight:600">${tqEsc(t.reference_to)}</a><div style="color:#4b5270;margin-top:2px">${tqEsc(t.linked_title || t.reference)}</div>`
			: '<span class="tq-muted">—</span>';

		const status = tqDisplayStatus(t);
		const { start, end, startHasTime } = tqWindow(t);
		let due = "";
		if (end) {
			const open = TQ_OPEN.includes(t.status);
			let note = "", red = false;
			if (open && status === "Overdue") {
				const late = moment().startOf("day").diff(end.clone().startOf("day"), "days");
				note = late > 0 ? ` · ${late}d late` : " · late";
				red = true;
			} else if (open && end.isSame(moment(), "day")) {
				note = " · today";
				red = true;
			}
			due = `<div class="tq-sub2" style="${red ? "color:#be123c;font-weight:600" : ""}">→ ${end.format("DD MMM HH:mm")}${note}</div>`;
		}
		const startTxt = start ? start.format(startHasTime ? "DD MMM HH:mm" : "DD MMM") : (end ? "" : '<span class="tq-muted">—</span>');

		return `<tr class="tq-lrow" data-task="${tqEsc(t.name)}">
			<td title="${tqEsc((t.subject || "") + " (" + t.name + ")")}"><span class="tq-subj">${tqEsc(t.subject || t.name)}</span><span class="tq-id">${tqEsc(meta.join(" · "))}</span></td>
			<td>${tqTypeChip(t.type)}</td>
			<td>${tqStatusHTML(status)}</td>
			<td style="white-space:nowrap">${startTxt}${due}</td>
			<td><span style="color:${TQ_PRIO[t.priority] || "#4b5270"};font-weight:700">${tqEsc(t.priority || "—")}</span></td>
			<td>${linked}</td>
			<td>${this.assignedCell(t.assignees || [])}</td>
		</tr>`;
	}

	assignedCell(list) {
		if (!list.length) return '<span class="tq-muted">Unassigned</span>';
		const first = list[0];
		const firstName = (p) => String(p.full_name || p.user).split(" ")[0];
		const dept = list[0].department;
		if (list.length > 1 && dept && list.every((p) => p.department === dept)) {
			return `<div class="tq-who">${tqAvatar(dept, 24, dept)}<span style="white-space:nowrap">${tqEsc(dept)} team</span></div>
				<div class="tq-sub2">${tqEsc(firstName(first))} + ${list.length - 1}</div>`;
		}
		const sub = list.length === 2 ? `+ ${firstName(list[1])}` : list.length > 2 ? `+ ${list.length - 1} more` : "";
		return `<div class="tq-who">${tqAvatar(first.full_name, 24, first.user, first.image)}<span style="white-space:nowrap">${tqEsc(first.full_name)}</span></div>${sub ? `<div class="tq-sub2">${tqEsc(sub)}</div>` : ""}`;
	}

	/* ================================================================ */
	/* DETAIL                                                            */
	/* ================================================================ */

	async show_detail(name, opts = {}) {
		this.setPageTitle(name);
		this.$root.html(frappe.render_template("tasks", { view: "loading", icons: TQ_I, message: "Loading task…" }));
		this.$root.off("click.tqd").on("click.tqd", "[data-act='back']", () => frappe.set_route("tasks"));
		let t;
		try {
			const [r] = await Promise.all([frappe.call({ method: TQ_API + "get_task_view", args: { task_name: name } }), this.getMeta()]);
			t = r.message;
		} catch (e) {
			t = null;
		}
		const route = frappe.get_route();
		if (route[1] !== name || (route[2] && route[2] !== "edit")) return;
		if (!t) {
			this.$root.find(".tq-loading").text("This task could not be loaded. It may have been deleted, or you may not have access.");
			return;
		}
		// old ".../edit" links open the detail page in edit mode
		if (route[2] === "edit") window.history.replaceState({}, "", `/app/tasks/${encodeURIComponent(name)}`);
		this.task = t;
		this.actTab = this.actTab || "Activity";
		if (this.actTab === "Tasks") this.actTab = "Activity";
		this.actFF = this.actFF || "Scheduled";
		this.setPageTitle(t.subject || t.name);
		this.drawDetail();
	}

	/* ---------------- inline edit (Quote list v3 model: one field at a time) ---------------- */

	pen(field, title) {
		return this.task && this.task.can_write
			? `<button type="button" class="tq-pen" data-edit="${field}" title="${tqEsc(title || "Edit")}" aria-label="${tqEsc(title || "Edit")}"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4l10.5-10.5a2.8 2.8 0 0 0-4-4L4 16v4M13.5 6.5l4 4"/></svg></button>`
			: "";
	}

	// save one or more fields, then redraw the page
	async saveField(data, what) {
		try {
			const r = await frappe.call({ method: TQ_API + "update_task_inline", args: { task_name: this.task.name, data: JSON.stringify(data) } });
			this.task = r.message;
			this.setPageTitle(this.task.subject || this.task.name);
			this.closeEditPop();
			this.drawDetail();
			frappe.show_alert({ message: __("{0} updated", [what]), indicator: "green" });
			return true;
		} catch (e) {
			return false;
		}
	}

	closeEditPop() {
		if (this.$epop) { this.$epop.remove(); this.$epop = null; }
		$(document).off("mousedown.tqepop keydown.tqepop");
	}

	// small popover under a field (Quote list v3 style) with Cancel / Save
	openEditPop(anchor, { title, body, width = 260, onMount, onSave, saveLabel = "Save" }) {
		this.closeEditPop();
		this.closeMenu();
		const $p = $(`<div class="tq-epop" role="dialog" aria-label="${tqEsc(title)}" style="width:${width}px">
			<div class="tq-epop-t">${tqEsc(title)}</div>
			<div class="tq-epop-b">${body}</div>
			<div class="tq-epop-f"><button type="button" class="c">Cancel</button><button type="button" class="s">${tqEsc(saveLabel)}</button></div>
		</div>`).appendTo(document.body);
		const r = anchor.getBoundingClientRect();
		const left = Math.min(r.left + window.scrollX, window.scrollX + document.documentElement.clientWidth - width - 12);
		$p.css({ top: r.bottom + window.scrollY + 6, left: Math.max(8, left) });
		this.$epop = $p;
		$p.find(".c").on("click", () => this.closeEditPop());
		const save = async () => {
			const $s = $p.find(".s").prop("disabled", true).text("Saving…");
			const ok = await onSave($p);
			if (ok === false && this.$epop === $p) $s.prop("disabled", false).text(saveLabel);
		};
		$p.find(".s").on("click", save);
		$p.on("keydown", "input:not([type=search]), select", (e) => { if (e.key === "Enter") { e.preventDefault(); save(); } });
		setTimeout(() => {
			$(document).on("mousedown.tqepop", (e) => {
				if (!$(e.target).closest(".tq-epop, .awesomplete, .tq-imenu, .tq-menu").length) this.closeEditPop();
			});
			$(document).on("keydown.tqepop", (e) => { if (e.key === "Escape") this.closeEditPop(); });
		}, 0);
		if (onMount) onMount($p);
		setTimeout(() => $p.find("input, select, textarea").filter(":visible").first().trigger("focus"), 30);
		return $p;
	}

	editField(field, anchor) {
		const t = this.task, m = this.meta;
		if (!t.can_write) return;
		const opt = (list, cur, blank) => (blank ? '<option value="">—</option>' : "") + list.map((o) => `<option value="${tqEsc(o)}" ${o === cur ? "selected" : ""}>${tqEsc(__(o))}</option>`).join("");

		if (field === "subject") {
			const $wrap = this.$root.find("[data-el='title-wrap']");
			$wrap.html(`<div class="tq-inl">
				<input type="text" class="tq-inl-in" value="${tqEsc(t.subject || "")}" maxlength="140" placeholder="${tqEsc(this.flabel("subject", "Subject"))}">
				<button type="button" class="tq-inl-save">✓ Save</button><button type="button" class="tq-inl-x" title="Cancel">×</button></div>`);
			const $in = $wrap.find("input").trigger("focus").select();
			const cancel = () => this.drawDetail();
			const save = () => {
				const v = String($in.val() || "").trim();
				if (!v) { frappe.show_alert({ message: __("{0} is required", [this.flabel("subject", "Subject")]), indicator: "red" }); return; }
				if (v === t.subject) return cancel();
				$wrap.find(".tq-inl-save").prop("disabled", true).text("Saving…");
				this.saveField({ subject: v }, this.flabel("subject", "Subject"));
			};
			$wrap.find(".tq-inl-save").on("click", save);
			$wrap.find(".tq-inl-x").on("click", cancel);
			$in.on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); save(); } else if (e.key === "Escape") cancel(); });
			return;
		}

		if (field === "description") {
			const $b = this.$root.find("[data-el='desc']");
			$b.html(`<div style="padding:12px 16px"><textarea class="tq-ed-area">${tqEsc(tqHtmlToText(t.description))}</textarea>
				<div class="tq-inl-actions"><button type="button" class="tq-inl-x2">Cancel</button><button type="button" class="tq-inl-save">✓ Save</button></div></div>`);
			const $ta = $b.find("textarea").trigger("focus");
			$b.find(".tq-inl-x2").on("click", () => this.drawDetail());
			$b.find(".tq-inl-save").on("click", (e) => {
				$(e.currentTarget).prop("disabled", true).text("Saving…");
				this.saveField({ description: tqTextToHtml($ta.val() || "") }, this.flabel("description", "Description"));
			});
			$ta.on("keydown", (e) => { if (e.key === "Escape") this.drawDetail(); if ((e.ctrlKey || e.metaKey) && e.key === "Enter") $b.find(".tq-inl-save").trigger("click"); });
			return;
		}

		if (field === "type" || field === "priority" || field === "department") {
			const fn = field === "department" ? "custom_department" : field;
			const list = field === "type" ? (t.type && !m.types.includes(t.type) ? m.types.concat([t.type]) : m.types)
				: field === "priority" ? this.fopts("priority", TQ_PRIOS_FALLBACK) : this.fopts("custom_department", m.departments);
			const cur = field === "department" ? t.custom_department : t[field];
			return this.openEditPop(anchor, {
				title: `Change ${this.flabel(fn, field)}`,
				body: `<select>${opt(list, cur || "", !this.freq(fn))}</select>`,
				onSave: ($p) => {
					const v = $p.find("select").val() || "";
					if (!v && this.freq(fn)) { frappe.show_alert({ message: __("{0} is required", [this.flabel(fn)]), indicator: "red" }); return false; }
					if (v === (cur || "")) { this.closeEditPop(); return true; }
					return this.saveField({ [field]: v }, this.flabel(fn, field));
				},
			});
		}

		if (field === "when") {
			const win = tqWindow(t);
			const s0 = win.start ? tqLocalInput(win.startHasTime ? win.start : win.start.clone().hours(10)) : "";
			const e0 = win.end ? tqLocalInput(win.end) : "";
			return this.openEditPop(anchor, {
				title: "Change dates", width: 300,
				body: `<label class="tq-epop-l">${tqEsc(this.flabel("exp_start_date", "Start"))}</label><input type="datetime-local" data-k="start" value="${tqEsc(s0)}">
					<label class="tq-epop-l">${tqEsc(this.flabel("exp_end_date", "End"))}</label><input type="datetime-local" data-k="end" value="${tqEsc(e0)}">
					<div class="tq-epop-q">${TQ_DURS.map(([l]) => `<button type="button" data-dur="${l}">${l}</button>`).join("")}</div>`,
				onMount: ($p) => {
					let dur = s0 && e0 ? moment(e0).diff(moment(s0), "minutes") : 60;
					$p.on("change", "[data-k='start']", (e) => {
						if (e.target.value && dur > 0) $p.find("[data-k='end']").val(tqLocalInput(moment(e.target.value).add(dur, "minutes")));
					});
					$p.on("change", "[data-k='end']", () => {
						const s = $p.find("[data-k='start']").val(), en = $p.find("[data-k='end']").val();
						if (s && en) dur = moment(en).diff(moment(s), "minutes");
					});
					$p.on("click", "[data-dur]", (e) => {
						const label = $(e.currentTarget).data("dur");
						const mins = (TQ_DURS.find((d) => d[0] === label) || [])[1];
						let s = $p.find("[data-k='start']").val() ? moment($p.find("[data-k='start']").val()) : this.defaultStart();
						if (label === "Full day") s = s.clone().hours(9).minutes(0);
						dur = mins;
						$p.find("[data-k='start']").val(tqLocalInput(s));
						$p.find("[data-k='end']").val(tqLocalInput(s.clone().add(mins, "minutes")));
						$p.find("[data-dur]").removeClass("on");
						$(e.currentTarget).addClass("on");
					});
				},
				onSave: ($p) => {
					const s = $p.find("[data-k='start']").val(), en = $p.find("[data-k='end']").val();
					if (!s || !en) { frappe.show_alert({ message: __("Start and end are required"), indicator: "red" }); return false; }
					if (!moment(en).isAfter(moment(s))) { frappe.show_alert({ message: __("End must be after start"), indicator: "red" }); return false; }
					const f = (v) => moment(v).format("YYYY-MM-DD HH:mm:ss");
					return this.saveField({ start: f(s), end: f(en) }, "Dates");
				},
			});
		}

		if (field === "assign") {
			const picked = (t.assignees || []).map((a) => a.user);
			return this.openEditPop(anchor, {
				title: `Change ${this.flabel("custom_users", "Assigned to")}`, width: 320, saveLabel: "Save",
				body: `<input type="search" class="tq-epop-search" placeholder="Search name, team or designation" autocomplete="off">
					<div class="tq-epop-n"></div><div class="tq-epop-list"></div>`,
				onMount: ($p) => {
					const draw = () => {
						const q = String($p.find(".tq-epop-search").val() || "").toLowerCase();
						$p.find(".tq-epop-n").text(`${picked.length} selected`);
						const list = m.people.filter((p) => !q || `${p.full_name} ${p.designation} ${p.department} ${p.user}`.toLowerCase().includes(q))
							.sort((a, b) => picked.includes(b.user) - picked.includes(a.user)).slice(0, 60);
						const teams = q ? m.teams.filter((tm) => tm.name.toLowerCase().includes(q)) : [];
						$p.find(".tq-epop-list").html(
							teams.map((tm) => `<button type="button" class="tq-epop-opt" data-team="${tqEsc(tm.name)}"><span class="tq-tick"></span><span class="nm">${tqEsc(tm.name)} team<span class="ds">Add all ${tm.users.length}</span></span></button>`).join("")
							+ list.map((p) => {
								const on = picked.includes(p.user);
								return `<button type="button" class="tq-epop-opt ${on ? "on" : ""}" data-u="${tqEsc(p.user)}"><span class="tq-tick ${on ? "on" : ""}">${on ? "✓" : ""}</span>${tqAvatar(p.full_name, 24, p.user, p.image)}
									<span class="nm">${tqEsc(p.full_name)}<span class="ds">${tqEsc(p.designation || p.department || p.user)}</span></span></button>`;
							}).join("") || '<div class="tq-muted" style="padding:10px">No one matches.</div>');
					};
					draw();
					$p.on("input", ".tq-epop-search", draw);
					$p.on("click", "[data-u]", (e) => {
						const u = String($(e.currentTarget).data("u"));
						const i = picked.indexOf(u);
						if (i >= 0) picked.splice(i, 1); else picked.push(u);
						draw();
					});
					$p.on("click", "[data-team]", (e) => {
						const tm = m.teams.find((x) => x.name === String($(e.currentTarget).data("team")));
						(tm ? tm.users : []).forEach((u) => { if (!picked.includes(u)) picked.push(u); });
						$p.find(".tq-epop-search").val("");
						draw();
					});
				},
				onSave: () => {
					if (!picked.length) { frappe.show_alert({ message: __("Assign the task to at least one person"), indicator: "red" }); return false; }
					const old = (t.assignees || []).map((a) => a.user);
					if (old.length === picked.length && old.every((u) => picked.includes(u))) { this.closeEditPop(); return true; }
					return this.saveField({ users: picked }, this.flabel("custom_users", "Assigned to"));
				},
			});
		}

		if (field === "link") {
			const refs = !t.reference || m.link_doctypes.includes(t.reference) ? m.link_doctypes : m.link_doctypes.concat([t.reference]);
			let ctl = null;
			const mount = ($p, dt, val) => {
				const $h = $p.find("[data-el='rec']").empty();
				ctl = null;
				if (!dt) { $h.html('<input disabled placeholder="Not linked">'); return; }
				ctl = frappe.ui.form.make_control({ parent: $h, df: { fieldtype: "Link", fieldname: "tq_ref_to", options: dt, placeholder: `Search ${dt}…` }, render_input: true });
				ctl.set_value(val || "");
			};
			return this.openEditPop(anchor, {
				title: `Change ${this.flabel("reference", "Linked to")}`, width: 300,
				body: `<label class="tq-epop-l">${tqEsc(this.flabel("reference", "Link to"))}</label>
					<select data-k="ref">${refs.map((d) => `<option value="${tqEsc(d)}" ${t.reference === d ? "selected" : ""}>${tqEsc(d)}</option>`).join("")}<option value="" ${!t.reference ? "selected" : ""}>Not linked</option></select>
					<label class="tq-epop-l">${tqEsc(this.flabel("reference_to", "Record"))}</label><div class="tq-link" data-el="rec"></div>`,
				onMount: ($p) => {
					mount($p, t.reference, t.reference_to);
					$p.on("change", "[data-k='ref']", (e) => mount($p, e.target.value, ""));
				},
				onSave: ($p) => {
					const ref = $p.find("[data-k='ref']").val() || "";
					const to = ctl ? ctl.get_value() || "" : "";
					if (ref && !to) { frappe.show_alert({ message: __("Choose the {0} to link to, or pick Not linked", [ref]), indicator: "red" }); return false; }
					if (ref === (t.reference || "") && to === (t.reference_to || "")) { this.closeEditPop(); return true; }
					return this.saveField({ reference: ref || null, reference_to: ref ? to : null }, this.flabel("reference", "Link"));
				},
			});
		}

		if (field === "products") {
			const state = { products: (t.product_list || []).map((p) => p.item_code), productNames: {}, productInfo: {} };
			const before = state.products.slice();
			return this.openEditPop(anchor, {
				title: `Add to ${this.flabel("products", "Products")}`, width: 380, saveLabel: "Save",
				body: `<div class="tq-link" data-el="isearch"></div><div class="tq-epop-n" data-el="added"></div>`,
				onMount: ($p) => {
					const note = () => {
						const added = state.products.filter((c) => !before.includes(c));
						$p.find("[data-el='added']").html(added.length ? `Adding: ${added.map((c) => `<b>${tqEsc(state.productNames[c] || c)}</b>`).join(", ")}` : "Search and pick one or more items.");
					};
					this.mountItemSearch($p.find("[data-el='isearch']"), state, note);
					note();
				},
				onSave: () => {
					if (state.products.length === before.length) { this.closeEditPop(); return true; }
					return this.saveField({ products: state.products }, this.flabel("products", "Products"));
				},
			});
		}
	}

	async removeProduct(code) {
		const t = this.task;
		const p = (t.product_list || []).find((x) => x.item_code === code) || { item_name: code };
		frappe.confirm(__("Remove {0} from this task?", [tqEsc(p.item_name || code)]), () => {
			this.saveField({ products: (t.product_list || []).map((x) => x.item_code).filter((c) => c !== code) }, this.flabel("products", "Products"));
		});
	}

	drawDetail() {
		this.closeEditPop();
		const t = this.task;
		const status = tqDisplayStatus(t);
		const cur0 = t.status || "Open";
		const opts = this.statusFlow();
		const statusOpts = opts.includes(cur0) ? opts : opts.concat([cur0]);
		const prio = TQ_PRIO_PILL[t.priority] || TQ_PRIO_PILL.Low;
		const { start, end } = tqWindow(t);
		const createdOn = moment(t.creation);
		const linkedTitle = (t.linked && (t.linked.title || t.linked.customer)) || "";
		const W = t.can_write;

		const pills = [
			`<span style="font-size:11px;color:#6b7190;font-weight:600">${tqEsc(t.name)}</span>`,
			W ? tqTypeChip(t.type).replace('class="tq-type"', 'class="tq-pill tq-click" data-edit="type" title="Change type"') : tqTypeChip(t.type).replace("tq-type", "tq-pill"),
			t.priority ? `<span class="tq-pill ${W ? "tq-click" : ""}" ${W ? 'data-edit="priority" title="Change priority"' : ""} style="background:${prio[0]};color:${prio[1]};font-weight:700">${tqEsc(t.priority)} priority</span>` : "",
			t.custom_department ? `<span class="tq-pill ${W ? "tq-click" : ""}" ${W ? 'data-edit="department" title="Change department"' : ""} style="background:#f1f3f8;color:#2a3050">${tqEsc(t.custom_department)}</span>` : "",
			["Overdue", "Cancelled"].includes(status) ? `<span class="tq-pill" style="background:#fff1f2;color:${TQ_STATUS_TEXT[status]}">${status}</span>` : "",
		].join("");

		const forLine = t.reference && t.reference_to
			? `For <a href="${tqEsc(tqRecordUrl(t.reference, t.reference_to))}" data-link-dt="${tqEsc(t.reference)}" data-link-dn="${tqEsc(t.reference_to)}" style="font-weight:600">${tqEsc(t.reference_to)}</a>${linkedTitle ? " · " + tqEsc(linkedTitle) : ""} · `
			: "";

		// Status: a coloured status button that opens the Task Status field's options; picking one saves it
		const [sbg, sfg, sdot] = tqStatusPill(cur0);
		const statusCtl = `<button type="button" class="tq-stbtn" ${W ? 'data-act="status" data-tq-menu="status" aria-haspopup="listbox"' : "disabled"} title="${tqEsc(this.flabel("status", "Status"))}" style="--bg:${sbg};--fg:${sfg};--dot:${sdot}">
			<span class="dt"></span><span>${tqEsc(__(cur0))}</span>${W ? `<span class="cv">${TQ_I.chev}</span>` : ""}</button>`;

		// layout lives in tasks.html (view "detail"); the pieces below are built here from the task
		this.$root.html(frappe.render_template("tasks", {
			view: "detail", icons: TQ_I, can_write: !!W, can_delete: !!t.can_delete,
			pills, status_ctl: statusCtl, for_line: forLine,
			title: tqEsc(t.subject || t.name),
			title_class: W ? " tq-click" : "",
			title_attrs: W ? ' data-edit="subject" title="Click to edit"' : "",
			title_pen: this.pen("subject", "Edit subject"),
			owner: tqEsc(t.owner_full_name), created_on: createdOn.format("DD MMM"),
			description_label: tqEsc(this.flabel("description", "Description")),
			description_pen: this.pen("description", "Edit description"),
			description: t.description && tqHtmlToText(t.description) ? tqSanitize(t.description)
				: `<span class="tq-muted">No description.</span>${W ? ' <a data-edit="description">Add one</a>' : ""}`,
			products_card: this.reqCardHTML(t),
			when_card: this.whenCardHTML(t, start, end, status),
			assignee_card: this.assigneeCardHTML(t, start, end),
			linked_card: this.linkedCardHTML(t),
			details_card: this.detailsCardHTML(t, status, createdOn),
		}));

		this.drawActivity();
		this.bindDetail();
	}

	reqCardHTML(t) {
		const reqs = (t.linked && t.linked.requirements) || [];
		const map = (t.linked && t.linked.products) || [];
		const reqIndex = {};
		reqs.forEach((r, i) => { reqIndex[(r.requirement || "").trim()] = i + 1; });
		const body = [];
		reqs.forEach((r, i) => {
			const lines = String(r.requirement || "").split("\n");
			body.push(`<div class="tq-req"><span class="tq-req-n">${i + 1}</span><div>
				<div style="font-weight:600;font-size:13px">${tqEsc(lines[0])}${r.met ? ' <span style="color:#047857;font-size:11px">· met</span>' : ""}</div>
				${lines.length > 1 ? `<div class="tq-muted" style="margin-top:2px">${tqEsc(lines.slice(1).join(" "))}</div>` : ""}</div></div>`);
		});
		const W = t.can_write && this.fshow("products");
		(t.product_list || []).forEach((p) => {
			const meets = map.filter((m) => m.item_code === p.item_code).map((m) => reqIndex[(m.requirement || "").trim()]).filter(Boolean);
			body.push(`<div class="tq-prod">${TQ_I.box}<div style="flex:1;min-width:0"><div style="font-weight:600">${tqEsc(p.item_name || p.item_code)}</div>
				<div class="tq-muted" style="margin-top:1px">Product${meets.length ? " · meets " + meets.join(", ") : p.item_name !== p.item_code ? " · " + tqEsc(p.item_code) : ""}</div></div>
				${W ? `<button type="button" class="tq-ed-x" data-rmprod="${tqEsc(p.item_code)}" title="Remove product" aria-label="Remove ${tqEsc(p.item_name || p.item_code)}">×</button>` : ""}</div>`);
		});
		return `<div class="tq-card">
			<div class="tq-card-h"><span class="tq-card-t">Requirements &amp; ${tqEsc(this.flabel("products", "products").toLowerCase())}</span>
				<span style="display:flex;align-items:center;gap:8px">${t.reference_to ? `<span class="tq-muted" style="font-size:11px">from ${tqEsc(t.reference_to)}</span>` : ""}
				${W ? `<button type="button" class="tq-pen-btn" data-edit="products">+ Add product</button>` : ""}</span></div>
			<div style="padding:12px 16px;display:flex;flex-direction:column;gap:8px">
				${body.length ? body.join("") : '<span class="tq-muted">No requirements or products on this task.</span>'}
			</div></div>`;
	}

	whenCardHTML(t, start, end, status) {
		let rel = "", relLabel = "";
		const now = moment();
		if (t.status === "Completed") { relLabel = "Completed"; rel = t.completed_on ? moment(t.completed_on).format("DD MMM") : "Yes"; }
		else if (status === "Overdue" && end) { relLabel = "Overdue by"; rel = end.fromNow(true); }
		else if (start && start.isAfter(now)) { relLabel = "Starts in"; rel = start.fromNow(true); }
		else if (end && end.isAfter(now)) { relLabel = "Due in"; rel = end.fromNow(true); }
		const mins = start && end ? end.diff(start, "minutes") : 0;
		const fmt = (m, hasTime = true) => m ? m.format(hasTime ? "ddd DD MMM, HH:mm" : "ddd DD MMM") : "—";
		const W = t.can_write;
		const v = (txt) => `<b class="${W ? "tq-click tq-ev" : ""}" ${W ? 'data-edit="when" title="Click to change"' : ""}>${txt}</b>`;
		return `<div class="tq-card tq-side-card">
			<div class="tq-side-h"><span class="tq-card-t">When</span>${this.pen("when", "Change dates")}</div>
			<div class="tq-kv"><span>${tqEsc(this.flabel("exp_start_date", "Start"))}</span>${v(fmt(start, tqWindow(t).startHasTime))}</div>
			<div class="tq-kv"><span>${tqEsc(this.flabel("exp_end_date", "End"))}</span>${v(fmt(end))}</div>
			<div class="tq-kv"><span>Duration</span><b>${mins > 0 && tqWindow(t).startHasTime ? tqDuration(mins) : "—"}</b></div>
			${relLabel ? `<div class="tq-kv"><span>${relLabel}</span><b style="color:${relLabel === "Overdue by" ? "#be123c" : relLabel === "Completed" ? "#047857" : "#2f4de0"}">${tqEsc(rel)}</b></div>` : ""}
		</div>`;
	}

	assigneeCardHTML(t, start, end) {
		const list = t.assignees || [];
		const dept = list[0] && list[0].department;
		const sameTeam = list.length > 1 && dept && list.every((p) => p.department === dept);
		const tag = sameTeam ? `Team · ${dept}` : tqPlural(list.length, "person").replace("persons", "people");
		const rows = list.map((p) => {
			return `<div class="tq-assignee">${tqAvatar(p.full_name, 28, p.user, p.image)}
				<div style="flex:1;min-width:0"><div style="font-weight:600">${tqEsc(p.full_name)}</div><div class="tq-muted" style="font-size:11px">${tqEsc(p.designation || p.department || p.user)}</div></div></div>`;
		}).join("");
		return `<div class="tq-card tq-side-card">
			<div class="tq-side-h"><span class="tq-card-t">${tqEsc(this.flabel("custom_users", "Assigned to"))}</span>
				<span style="display:flex;align-items:center;gap:6px">${list.length ? `<span class="tq-pill" style="background:#eef2ff;color:#2f4de0">${tqEsc(tag)}</span>` : ""}${this.pen("assign", "Change assignees")}</span></div>
			${rows || '<span class="tq-muted">No one assigned.</span>'}
		</div>`;
	}

	linkedCardHTML(t) {
		if (!this.fshow("reference")) return "";
		const L = t.linked || {};
		const head = `<div class="tq-side-h"><span class="tq-card-t">Linked to</span>${this.pen("link", "Change linked record")}</div>`;
		if (!t.reference || !t.reference_to) {
			return `<div class="tq-card tq-side-card">${head}<span class="tq-muted">Not linked to any record.</span>${t.can_write ? ' <a data-edit="link">Link one</a>' : ""}</div>`;
		}
		const f = (label, html) => (html ? `<div class="tq-lf"><span class="l">${tqEsc(label)}</span><div class="v">${html}</div></div>` : "");
		const C = L.contact_info;
		const ico = {
			mail: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
			phone: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
		};
		const contact = C ? `<div class="tq-lc">
			<div class="tq-lc-top">${tqAvatar(C.name || C.email || "?", 32, C.email || C.name)}
				<div style="min-width:0"><div class="nm">${C.contact ? `<a data-link-dt="Contact" data-link-dn="${tqEsc(C.contact)}">${tqEsc(C.name || C.contact)}</a>` : tqEsc(C.name || "—")}</div>
				${C.designation ? `<div class="ds">${tqEsc(C.designation)}</div>` : ""}</div></div>
			${C.email ? `<a class="tq-lc-row" href="mailto:${tqEsc(C.email)}" title="Send email">${ico.mail}<span>${tqEsc(C.email)}</span></a>` : ""}
			${C.phone ? `<a class="tq-lc-row" href="tel:${tqEsc(String(C.phone).replace(/\s+/g, ""))}" title="Call">${ico.phone}<span>${tqEsc(C.phone)}</span></a>` : ""}
		</div>` : "";
		return `<div class="tq-card tq-side-card">${head}
			${f(t.reference, `<a href="${tqEsc(tqRecordUrl(t.reference, t.reference_to))}" data-link-dt="${tqEsc(t.reference)}" data-link-dn="${tqEsc(t.reference_to)}" style="font-weight:600">${tqEsc(t.reference_to)}</a>`)}
			${f("Customer", tqEsc(L.customer || L.title || ""))}
			${contact ? f("Contact", contact) : f("Contact", tqEsc(L.contact || ""))}
			${f("Account owner", tqEsc(L.account_owner || ""))}
		</div>`;
	}

	detailsCardHTML(t, status, createdOn) {
		const W = t.can_write;
		const row = (fn, field, val) => this.fshow(fn) ? `<div class="tq-kv"><span>${tqEsc(this.flabel(fn, field))}</span>
			<span class="tq-kv-v"><b class="${W ? "tq-click tq-ev" : ""}" ${W ? `data-edit="${field}" title="Click to change"` : ""}>${tqEsc(val || "—")}</b>${this.pen(field, `Change ${this.flabel(fn, field)}`)}</span></div>` : "";
		return `<div class="tq-card tq-side-card">
			<div class="tq-card-t" style="margin-bottom:4px">Details</div>
			${row("type", "type", t.type)}
			${row("priority", "priority", t.priority)}
			${row("custom_department", "department", t.custom_department)}
			<div class="tq-kv"><span>${tqEsc(this.flabel("status", "Status"))}</span>
				<span class="tq-kv-v"><b>${tqEsc(__(t.status || "Open"))}</b>${status === "Overdue" && t.status !== "Overdue" ? '<span style="color:#be123c;font-weight:600">· Overdue</span>' : ""}</span></div>
			<div class="tq-kv"><span>Created by</span><b>${tqEsc(t.owner_full_name)}</b></div>
			<div class="tq-kv"><span>Created on</span><b>${createdOn.format("DD MMM YYYY, HH:mm")}</b></div>
			${t.completed_on ? `<div class="tq-kv"><span>Completed on</span><b>${moment(t.completed_on).format("DD MMM YYYY")}</b></div>` : ""}
		</div>`;
	}

	bindDetail() {
		const t = this.task;
		const $r = this.$root;
		$r.off("click.tqd input.tqd change.tqd keydown.tqd mousedown.tqd focusin.tqd focusout.tqd");
		$r.on("click.tqd", "[data-act='back']", () => frappe.set_route("tasks"));
		$r.on("click.tqd", "[data-edit]", (e) => {
			e.preventDefault();
			e.stopPropagation();
			this.editField(String($(e.currentTarget).data("edit")), e.currentTarget);
		});
		$r.on("click.tqd", "[data-rmprod]", (e) => this.removeProduct(String($(e.currentTarget).data("rmprod"))));
		$r.on("click.tqd", "[data-act='status']", (e) => this.openStatusMenu(e.currentTarget));
		$r.on("click.tqd", "[data-act='delete']", () => this.deleteTask());
		$r.on("click.tqd", "[data-link-dt]", (e) => {
			e.preventDefault();
			tqOpenRecord(String($(e.currentTarget).data("link-dt")), String($(e.currentTarget).data("link-dn")), e);
		});
	}

	openStatusMenu(anchor) {
		if (this.$menu && this.$menu.hasClass("tq-stmenu")) { this.closeMenu(); return; }
		const t = this.task, cur = t.status || "Open";
		const opts = this.statusFlow();
		const list = opts.includes(cur) ? opts : opts.concat([cur]);
		this.closeEditPop();
		this.closeMenu();
		const $m = $(`<div class="tq-menu tq-stmenu" role="listbox" aria-label="${tqEsc(this.flabel("status", "Status"))}">
			<div class="hd">${tqEsc(this.flabel("status", "Status"))}</div>
			${list.map((o) => {
				const [bg, fg, dot] = tqStatusPill(o);
				return `<button type="button" class="it ${o === cur ? "on" : ""}" data-v="${tqEsc(o)}" role="option" aria-selected="${o === cur}" style="--bg:${bg};--fg:${fg};--dot:${dot}">
					<span class="dt"></span><span class="lb">${tqEsc(__(o))}</span>${o === cur ? '<span class="ck">✓</span>' : ""}</button>`;
			}).join("")}</div>`).appendTo(document.body);
		const r = anchor.getBoundingClientRect();
		const w = 220;
		$m.css({ top: r.bottom + window.scrollY + 6, left: Math.max(8, Math.min(r.right + window.scrollX - w, window.scrollX + document.documentElement.clientWidth - w - 8)), width: w });
		this.$menu = $m;
		$m.on("click", ".it", (e) => {
			const v = String($(e.currentTarget).data("v"));
			this.closeMenu();
			if (v !== cur) this.setStatus(v);
		});
		$m.on("keydown", (e) => {
			const $it = $m.find(".it"), i = $it.index(document.activeElement);
			if (e.key === "ArrowDown") { e.preventDefault(); $it.eq((i + 1) % $it.length).trigger("focus"); }
			if (e.key === "ArrowUp") { e.preventDefault(); $it.eq((i - 1 + $it.length) % $it.length).trigger("focus"); }
			if (e.key === "Escape") { this.closeMenu(); anchor.focus(); }
		});
		setTimeout(() => $m.find(".it.on").trigger("focus"), 0);
	}

	async setStatus(status) {
		if (!status) return;
		try {
			await frappe.call({ method: TQ_API + "set_task_status", args: { task_name: this.task.name, status }, freeze: true });
			frappe.show_alert({ message: __("Status set to {0}", [__(status)]), indicator: "green" });
			this.show_detail(this.task.name);
		} catch (e) { /* frappe shows the error */ }
	}

	deleteTask() {
		const name = this.task.name;
		frappe.confirm(__("Delete task {0}? This cannot be undone.", [name]), async () => {
			await frappe.call({ method: "frappe.client.delete", args: { doctype: "Task", name }, freeze: true });
			frappe.show_alert({ message: __("Task deleted"), indicator: "green" });
			frappe.set_route("tasks");
		});
	}

	/* ---------------- activity panel (Quote list v3 model) ---------------- */

	async reloadActivities() {
		try {
			const r = await frappe.call({ method: TQ_API + "get_task_activities", args: { task_name: this.task.name } });
			this.task.activities = r.message || {};
		} catch (e) { /* shown by frappe */ }
		this.drawActivity();
	}

	/* ---------- Audit log: day-grouped timeline ---------- */
	auditHTML(audit) {
		const K = {
			created: ["Created", "#059669", "#ecfdf5", '<path d="M12 5v14M5 12h14"/>'],
			status: ["Status", "#2563eb", "#eff6ff", '<path d="M20 6 9 17l-5-5"/>'],
			edit: ["Edits", "#d97706", "#fffbeb", '<path d="M4 20h4l10.5-10.5a2.8 2.8 0 0 0-4-4L4 16v4"/>'],
			people: ["People", "#7c3aed", "#f5f3ff", '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>'],
			products: ["Products", "#0d9488", "#f0fdfa", '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>'],
			other: ["Other", "#64748b", "#f1f5f9", '<circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/>'],
		};
		const usersL = this.flabel("custom_users", "Assigned to"), prodL = this.flabel("products", "Products");
		const kindOf = (al) => {
			const sub = al.subject || "", c = String(al.content || "");
			if (sub === "Task created") return "created";
			if (sub === "Status changed" || /^Status changed/m.test(c)) return "status";
			if (/^(Task shared|Task assigned|Attachment)/.test(sub)) return "other";
			if (c.startsWith(usersL + ":")) return "people";
			if (c.startsWith(prodL + ":")) return "products";
			return "edit";
		};
		const items = audit.map((al) => ({ ...al, kind: kindOf(al) }));
		const f = this.auditKind && K[this.auditKind] ? this.auditKind : "all";
		const list = f === "all" ? items : items.filter((x) => x.kind === f);
		if (!audit.length) return '<div class="tqa-empty">No audit history for this task yet.</div>';

		const people = new Set(items.map((x) => x.owner).filter(Boolean));
		const chips = [["all", "All", items.length]].concat(Object.keys(K).map((k) => [k, K[k][0], items.filter((x) => x.kind === k).length]).filter((c) => c[2]))
			.map(([k, l, n]) => `<button type="button" data-auk="${k}" class="${f === k ? "on" : ""}" style="${f === k && K[k] ? `border-color:${K[k][1]};color:${K[k][1]};background:${K[k][2]}` : ""}">${l}<em>${n}</em></button>`).join("");
		const head = `<div class="tqau-head"><div class="tqau-sum"><b>${tqPlural(items.length, "change")}</b> by ${tqPlural(people.size, "person").replace("persons", "people")}
			${items[0] ? ` · last ${moment(items[0].creation).fromNow()}` : ""}</div><div class="tqau-chips">${chips}</div></div>`;

		const val = (v, cls) => (v && v !== "—" && v !== "None" ? `<span class="${cls}">${tqEsc(v)}</span>` : `<span class="tqau-none">empty</span>`);
		const row = (line) => {
			let m = line.match(/^(.*?)\s+changed from\s+'(.*)'\s+to\s+'(.*)'$/i);
			if (m) return `<div class="tqau-ch"><span class="fl">${tqEsc(m[1])}</span><span class="vv">${val(m[2], "old")}<span class="arr">→</span>${val(m[3], "new")}</span></div>`;
			m = line.match(/^(.*?):\s+(added|removed)\s+(.*)$/i);
			if (m) {
				const add = m[2].toLowerCase() === "added";
				return `<div class="tqau-ch"><span class="fl">${tqEsc(m[1])}</span><span class="vv">${m[3].split(/,\s*/).map((x) => `<span class="${add ? "add" : "rm"}">${add ? "+" : "−"} ${tqEsc(x)}</span>`).join("")}</span></div>`;
			}
			m = line.match(/^(.*?)\s+updated$/i);
			if (m) return `<div class="tqau-ch"><span class="fl">${tqEsc(m[1])}</span><span class="vv"><span class="tqau-note">Text was edited</span></span></div>`;
			m = line.match(/^From\s+(\S.*?)\s+(\S+)$/);
			if (m && this.task.reference === m[1]) return `<div class="tqau-ch"><span class="fl">Source</span><span class="vv">${tqEsc(m[1])} <a href="${tqEsc(tqRecordUrl(m[1], m[2]))}" data-link-dt="${tqEsc(m[1])}" data-link-dn="${tqEsc(m[2])}">${tqEsc(m[2])}</a></span></div>`;
			return `<div class="tqau-ch"><span class="vv full">${tqEsc(line)}</span></div>`;
		};
		const verb = { created: "created this task", status: "changed the status", people: "changed the assignees", products: "updated the products", other: "", edit: "edited the task" };

		let lastDay = "", html = "";
		const today = frappe.datetime.get_today();
		list.forEach((al) => {
			const d = String(al.creation || "").slice(0, 10);
			if (d !== lastDay) {
				lastDay = d;
				const lbl = d === today ? "Today" : d === frappe.datetime.add_days(today, -1) ? "Yesterday" : moment(d).format("ddd, DD MMM YYYY");
				html += `<div class="tqau-day"><span>${lbl}</span></div>`;
			}
			const k = K[al.kind];
			const lines = String(al.content || "").split("\n").map((l) => l.trim()).filter(Boolean);
			const what = verb[al.kind] || tqEsc((al.subject || "Update").toLowerCase());
			const when = moment(al.creation);
			html += `<div class="tqau-it">
				<span class="tqau-node" style="background:${k[2]};color:${k[1]};border-color:${k[1]}33"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${k[3]}</svg></span>
				<div class="tqau-card">
					<div class="tqau-top">${tqAvatar(al.by || al.owner || "System", 22, al.owner, al.image)}
						<span class="who"><b>${tqEsc(al.by || al.owner || "System")}</b> ${what}</span>
						<span class="tqau-tag" style="color:${k[1]};background:${k[2]}">${k[0]}</span>
						<span class="tqau-time" title="${tqEsc(when.format("DD MMM YYYY, HH:mm:ss"))}">${when.format("HH:mm")} · ${tqEsc(when.fromNow())}</span></div>
					${lines.length ? `<div class="tqau-body">${lines.map(row).join("")}</div>` : ""}
				</div></div>`;
		});
		return `${head}<div class="tqau-tl">${html || '<div class="tqa-empty">Nothing of this kind yet.</div>'}</div>`;
	}

	drawActivity() {
		const $box = this.$root.find("[data-el='activity']");
		if (!$box.length) return;
		const t = this.task;
		const acts = t.activities || {};
		const AT = TQA_TYPES;
		const today = frappe.datetime.get_today();
		const plain = (h) => $("<div>").html(h || "").text().trim();
		const A = [];
		(acts.notes || []).forEach((n) => A.push({ type: "Note", id: n.id, title: "Note", body: plain(n.note), when: n.creation, by: n.owner, byName: n.by, status: "Completed", chips: [] }));
		(acts.calls || []).forEach((c) => {
			const sched = c.status === "Scheduled";
			A.push({
				type: "Call", id: c.id, title: c.subject || "Call", body: plain(c.description), by: c.owner, byName: c.by,
				when: c.start_date ? c.start_date + (c.start_timing ? " " + c.start_timing : "") : c.creation,
				status: sched ? "Scheduled" : "Completed", chips: [c.customer, c.direction, c.status].filter(Boolean),
			});
		});
		(acts.appointments || []).forEach((a) => {
			const done = ["Closed", "Completed"].includes(a.status);
			A.push({
				type: "Appointment", id: a.id, title: a.subject || "Appointment", body: plain(a.details), when: a.scheduled_time || a.creation,
				by: a.owner, byName: a.by, status: done ? "Completed" : "Scheduled", chips: [a.customer_name, a.phone, a.email].filter(Boolean),
			});
		});
		(acts.comments || []).forEach((c) => A.push({ type: "Comment", id: c.id, title: `${c.by} commented`, bodyHtml: tqSanitize(c.content), body: plain(c.content), when: c.creation, by: c.owner, byName: c.by, status: "Completed", chips: [] }));
		this.acts = A;
		const audit = acts.audit_logs || [];

		const TABS = [["Activity", null], ["Notes", "Note"], ["Calls", "Call"], ["Appointments", "Appointment"], ["Comments", "Comment"], ["Audit Log", "Audit"]];
		const tabType = (TABS.find((x) => x[0] === this.actTab) || [])[1];
		const showFF = ["Call", "Appointment"].includes(tabType);
		const fd = (s) => (s ? moment(String(s).slice(0, 10)).format("DD MMM YYYY") : "");
		const tm = (s) => ((s || "").length > 10 ? String(s).slice(11, 16) : "");
		const dayLabel = (s) => {
			const d = String(s || "").slice(0, 10);
			if (d === today) return "Today";
			if (d === frappe.datetime.add_days(today, -1)) return "Yesterday";
			return moment(d).format("ddd, DD MMM");
		};
		const nUp = A.filter((a) => a.status === "Scheduled").length;
		const tabs = TABS.map(([k, ty]) => {
			const on = this.actTab === k;
			const c = ty && AT[ty] ? AT[ty][1] : "#7c3aed";
			const bg = ty && AT[ty] ? AT[ty][0] : "#f5f3ff";
			const n = ty === "Audit" ? audit.length : ty ? A.filter((a) => a.type === ty).length : nUp;
			return `<button type="button" class="tqa-tab ${on ? "on" : ""}" data-atab="${k}" style="${on ? `border:1.5px solid ${c};background:${bg};color:${c}` : ""}">
				<i style="background:${c}"></i>${k}<em style="${on ? `color:${c}` : ""}">${n}</em></button>`;
		}).join("");

		let feed;
		if (tabType === "Audit") {
			feed = this.auditHTML(audit);
		} else {
			const vis = A.filter((a) => {
				if (!tabType) return a.status === "Scheduled";
				if (a.type !== tabType) return false;
				if (!showFF || this.actFF === "All") return true;
				return a.status === this.actFF;
			});
			const item = (a, last) => {
				const ty = AT[a.type];
				const sched = a.status === "Scheduled";
				const overdue = sched && String(a.when || "").slice(0, 10) < today;
				const card = overdue ? "border:1px solid #fecdd3;background:#fff7f8" : sched ? `border:1px solid ${ty[1]}33;background:${ty[0]}66` : "border:1px solid #eef1fb;background:#fff";
				const sts = overdue ? "background:#ffe4e6;color:#be123c" : sched ? "background:#fff1d6;color:#92400e" : "background:#e3f7ee;color:#065f46";
				const when = sched ? (a.type === "Task" ? (overdue ? "Overdue" : "Due " + fd(a.when)) : fd(a.when) + (tm(a.when) ? " · " + tm(a.when) : ""))
					: (tm(a.when) || fd(a.when)) + " · " + (a.byName || a.by || "");
				const [bg, fg] = tqColor(a.by || "");
				const canEdit = t.can_write && a.type !== "Comment";
				return `<div class="tqa-fi">
					<span class="rail"><span class="ico" style="background:${ty[0]};color:${ty[1]}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${ty[2]}"></path></svg></span>${last ? "" : '<span class="ln"></span>'}</span>
					<div class="crd" style="${card}">
						${a.type === "Task" ? `<button type="button" class="tk ${sched ? "" : "done"}" data-atask="${tqEsc(a.id)}" title="${sched ? "Mark done" : "Reopen"}">${sched ? "" : "✓"}</button>` : ""}
						<div style="flex-grow:1;min-width:0">
							<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
								${a.type === "Task" ? `<a class="ttl ${sched ? "" : "strike"}" data-aopen="${tqEsc(a.id)}">${tqEsc(a.title)}</a>` : `<b class="ttl">${tqEsc(a.title)}</b>`}
								<span class="tg" style="background:${ty[0]};color:${ty[1]}">${a.type}</span>
								<span class="sts" style="${sts}">${overdue ? "Overdue" : a.status}</span>
								${canEdit ? `<button type="button" class="tqa-edit" data-aedit="${a.type}" data-aid="${tqEsc(a.id)}" title="Edit ${a.type.toLowerCase()}">${TQ_I.edit}</button>` : ""}
							</div>
							${a.bodyHtml ? `<div class="body">${a.bodyHtml}</div>` : a.body ? `<div class="body">${tqEsc(a.body)}</div>` : ""}
							${a.chips.length ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">${a.chips.map((c) => `<span class="fch">${tqEsc(c)}</span>`).join("")}</div>` : ""}
						</div>
						<span style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;flex-shrink:0">
							<span class="when">${tqEsc(when)}</span>
							<span class="tqa-av" style="background:${bg};color:${fg}" title="${tqEsc(a.byName || a.by || "")}">${tqEsc(tqInitials(a.byName || a.by || "?"))}</span>
						</span>
					</div>
				</div>`;
			};
			const up = vis.filter((a) => a.status === "Scheduled").sort((x, y) => (x.when < y.when ? -1 : 1));
			const done = vis.filter((a) => a.status !== "Scheduled").sort((x, y) => (x.when < y.when ? 1 : -1));
			const groups = [];
			if (up.length) groups.push(["Upcoming", up, "#92400e"]);
			done.forEach((a) => {
				const L = dayLabel(a.when);
				const g = groups.find((x) => x[0] === L);
				if (g) g[1].push(a); else groups.push([L, [a], "#4b5270"]);
			});
			feed = groups.map(([L, arr, c]) => `<div class="tqa-grp"><b style="color:${c}">${tqEsc(L)}</b><hr><span>${tqPlural(arr.length, "item")}</span></div>
				${arr.map((a, k) => item(a, k === arr.length - 1)).join("")}`).join("")
				|| `<div class="tqa-empty">${!tabType ? "No pending activities. You are all caught up." : "Nothing here for this filter."}</div>`;
		}
		const ADD = { Note: "Add note", Call: "Log call", Appointment: "Schedule appointment", Task: "Add task", Comment: "Add comment" };
		const canAdd = tabType && tabType !== "Audit" && (t.can_write || tabType === "Comment");
		$box.html(`
			<div class="tqa-head"><b>Activity</b><span class="sub">${nUp} upcoming · ${A.length - nUp} done</span></div>
			<div class="tqa-tabs">${tabs}</div>
			${showFF || canAdd ? `<div class="tqa-sub">
				${showFF ? `<span style="font-size:12px;color:#8a90ad;font-weight:600">Show</span><span class="tqa-ff">${["Scheduled", "Completed", "All"].map((k) => `<button type="button" data-aff="${k}" class="${this.actFF === k ? "on" : ""}">${k}</button>`).join("")}</span>` : ""}
				${canAdd ? `<button type="button" class="tqa-add" data-aadd="${tabType}" style="background:${AT[tabType][1]}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"></path></svg>${ADD[tabType]}</button>` : ""}
			</div>` : ""}
			<div class="tqa-feed">${feed}</div>`);

		$box.find("[data-atab]").on("click", (e) => { this.actTab = $(e.currentTarget).data("atab"); this.actFF = "Scheduled"; this.auditKind = "all"; this.drawActivity(); });
		$box.find("[data-aff]").on("click", (e) => { this.actFF = $(e.currentTarget).data("aff"); this.drawActivity(); });
		$box.find("[data-auk]").on("click", (e) => { this.auditKind = String($(e.currentTarget).data("auk")); this.drawActivity(); });
		$box.find("[data-aadd]").on("click", (e) => this.openActForm($(e.currentTarget).data("aadd")));
		$box.find("[data-aedit]").on("click", (e) => { e.stopPropagation(); this.openActForm($(e.currentTarget).data("aedit"), String($(e.currentTarget).data("aid"))); });
		$box.find("[data-aopen]").on("click", (e) => frappe.set_route("tasks", String($(e.currentTarget).data("aopen"))));
		$box.find("[data-atask]").on("click", async (e) => {
			const id = String($(e.currentTarget).data("atask"));
			const a = A.find((x) => x.type === "Task" && x.id === id);
			if (!a) return;
			try {
				await frappe.call({ method: TQ_API + "set_task_status", args: { task_name: id, status: a.status === "Scheduled" ? "Completed" : "Open" } });
				this.reloadActivities();
			} catch (err) { /* frappe shows it */ }
		});
	}

	// people multi-select used in the activity forms
	actUserPicker($host, selected, ph) {
		const people = (this.meta && this.meta.people) || [];
		let q = "";
		$host.addClass("tqa-ms").html('<div class="box"></div><div class="list"></div>');
		const draw = () => {
			const chips = selected.map((u) => {
				const p = (this.meta.peopleMap[u]) || { full_name: u };
				const [bg, fg] = tqColor(u);
				return `<span class="chip" style="background:${bg};color:${fg}"><span class="a">${tqEsc(tqInitials(p.full_name))}</span>${tqEsc(p.full_name)}<button type="button" data-rm="${tqEsc(u)}">×</button></span>`;
			}).join("");
			$host.find(".box").html(chips + `<input placeholder="${selected.length ? "Add more" : tqEsc(ph)}" value="${tqEsc(q)}">`);
			const list = people.filter((p) => !q || `${p.full_name} ${p.user} ${p.designation}`.toLowerCase().includes(q.toLowerCase())).slice(0, 50);
			$host.find(".list").html(list.map((p) => {
				const on = selected.includes(p.user);
				const [bg, fg] = tqColor(p.user);
				return `<button type="button" class="opt ${on ? "on" : ""}" data-u="${tqEsc(p.user)}"><span class="a" style="background:${bg};color:${fg}">${tqEsc(tqInitials(p.full_name))}</span>
					<span style="min-width:0"><b>${tqEsc(p.full_name)}</b><span class="s">${tqEsc(p.designation || p.user)}</span></span><span class="ck">${on ? "✓" : ""}</span></button>`;
			}).join("") || '<div style="padding:12px;color:#8a90ad;font-size:12px">No one found</div>');
		};
		draw();
		$host.on("mousedown", ".opt", (e) => { e.preventDefault(); const u = String($(e.currentTarget).data("u")); const i = selected.indexOf(u); if (i >= 0) selected.splice(i, 1); else selected.push(u); draw(); $host.find("input").trigger("focus"); });
		$host.on("click", "[data-rm]", (e) => { e.stopPropagation(); selected.splice(selected.indexOf(String($(e.currentTarget).data("rm"))), 1); draw(); });
		$host.on("click", ".box", () => { $host.addClass("open"); $host.find("input").trigger("focus"); });
		$host.on("input", "input", (e) => { q = e.target.value; const pos = e.target.selectionStart; draw(); $host.find("input").trigger("focus")[0].setSelectionRange(pos, pos); });
		$host.on("focusout", () => setTimeout(() => { if (!$host[0].contains(document.activeElement)) $host.removeClass("open"); }, 120));
		return selected;
	}

	async openActForm(type, docId = null) {
		const t = this.task;
		const acts = t.activities || {};
		const isEdit = !!docId;
		const ty = TQA_TYPES[type];
		const today = frappe.datetime.get_today();
		const L = t.linked || {};
		const TITLE = isEdit ? `Edit ${type.toLowerCase()}` : { Note: "Add note", Call: "Log call", Appointment: "Schedule appointment", Task: "Add follow-up task", Comment: "Add comment" }[type];
		const BTN = isEdit ? "Save changes" : { Note: "Save note", Call: "Log call", Appointment: "Schedule", Task: "Add task", Comment: "Post comment" }[type];
		const seg = (name, list, on) => `<div class="seg" data-seg="${name}">${list.map(([v, dot]) => `<button type="button" data-v="${tqEsc(v)}" class="${v === on ? "on" : ""}">${dot ? `<i style="background:${dot}"></i>` : ""}${tqEsc(v)}</button>`).join("")}</div>`;
		const quick = (arr) => `<div class="qk">${arr.map(([l, d, tmv]) => `<button type="button" data-qd="${frappe.datetime.add_days(today, d)}" data-qt="${tmv}">${l}</button>`).join("")}</div>`;
		const nextMon = ((8 - moment(today).isoWeekday()) % 7) || 7;
		const req = '<span style="color:#be123c">*</span>';
		const prios = this.fopts("priority", TQ_PRIOS_FALLBACK);
		const prioDot = { Low: "#64748b", Medium: "#b45309", High: "#be123c", Urgent: "#9f1239" };
		const BODY = {
			Note: `<div><div class="sec">NOTE ${req}</div><textarea data-k="text" style="height:140px" placeholder="Write a note about this task…"></textarea></div>`,
			Call: `
				<div><div class="sec">CALL STATUS</div>${seg("st", [["Held", "#047857"], ["Scheduled", "#2f4de0"], ["Not Responding", "#b45309"], ["Cancelled", "#be123c"]], "Held")}</div>
				<div><div class="sec">DIRECTION</div>${seg("dir", [["Outbound"], ["Inbound"]], "Outbound")}</div>
				<div><div class="sec">SUBJECT ${req}</div><input data-k="text" placeholder="e.g. Follow-up call about the demo"></div>
				<div class="g2"><div><div class="sec">START DATE</div><input type="date" data-k="date" value="${today}"></div><div><div class="sec">START TIME</div><input type="time" data-k="time" value="${moment().format("HH:mm")}"></div></div>
				<div class="g2"><div><div class="sec">END DATE</div><input type="date" data-k="end_date" value="${today}"></div><div><div class="sec">END TIME</div><input type="time" data-k="end_time" value="${moment().add(15, "minutes").format("HH:mm")}"></div></div>
				<div><div class="sec">CUSTOMER ${req}</div><div class="tq-link tqa-ctl" data-ctl="customer"></div></div>
				<div><div class="sec">DESCRIPTION / SUMMARY</div><textarea data-k="body" placeholder="Call notes, discussion summary, next steps…"></textarea></div>`,
			Appointment: `
				${isEdit ? `<div><div class="sec">STATUS</div>${seg("st", [["Open", "#2f4de0"], ["Closed", "#047857"], ["Unverified", "#b45309"]], "Open")}</div>` : ""}
				<div><div class="sec">SUBJECT ${req}</div><input data-k="text" placeholder="e.g. Solution demo, proposal review"></div>
				<div class="g2"><div><div class="sec">DATE ${req}</div><input type="date" data-k="date" value="${frappe.datetime.add_days(today, 1)}"></div><div><div class="sec">TIME ${req}</div><input type="time" data-k="time" value="11:00"></div></div>
				${quick([["Tomorrow 11:00", 1, "11:00"], ["In 2 days", 2, "11:00"], ["Next Monday", nextMon, "10:00"]])}
				<div class="when"></div>
				<div class="g2"><div><div class="sec">CUSTOMER NAME ${req}</div><input data-k="cname" value="${tqEsc(L.customer || L.title || "")}" placeholder="Customer name"></div>
					<div><div class="sec">CUSTOMER PHONE</div><input data-k="phone" placeholder="Phone number"></div></div>
				<div><div class="sec">CUSTOMER EMAIL ${req}</div><input type="email" data-k="email" placeholder="customer@email.com"></div>
				<div><div class="sec">PARTICIPANTS</div><div data-ms="pp"></div></div>
				<div><div class="sec">DETAILS / AGENDA</div><textarea data-k="body" placeholder="Agenda, location, meeting link…"></textarea></div>`,
			Task: `
				<div><div class="sec">SUBJECT ${req}</div><input data-k="text" placeholder="e.g. Send revised BOM and commercial terms"></div>
				<div><div class="sec">${tqEsc(this.flabel("priority", "Priority").toUpperCase())}</div>${seg("prio", prios.map((p) => [p, prioDot[p] || "#64748b"]), prios.includes("Medium") ? "Medium" : prios[0])}</div>
				<div class="g2"><div><div class="sec">DUE DATE</div><input type="date" data-k="date" value="${frappe.datetime.add_days(today, 1)}"></div><div><div class="sec">TIME</div><input type="time" data-k="time" value="18:00"></div></div>
				${quick([["Today 18:00", 0, "18:00"], ["Tomorrow", 1, "18:00"], ["In 3 days", 3, "18:00"], ["Next Monday", nextMon, "10:00"]])}
				<div class="when"></div>
				<div><div class="sec">${tqEsc(this.flabel("custom_users", "Assign to").toUpperCase())} ${req}</div><div data-ms="as"></div></div>
				<div><div class="sec">DESCRIPTION</div><textarea data-k="body" placeholder="What needs to be done…"></textarea></div>`,
			Comment: `<div class="tqa-mwrap"><div class="sec">COMMENT ${req}</div><textarea data-k="text" style="height:140px" placeholder="Write a comment… type @ to mention someone"></textarea>
				<div class="tqa-mdd hidden" role="listbox" aria-label="Mention someone"></div>
				<div class="tq-muted" style="font-size:11px;margin-top:6px">Type @ to mention · Ctrl + Enter to post</div></div>`,
		};

		$(".tqa-ov").remove();
		const $ov = $(`<div class="tqa-ov"><div class="tqa-dlg" style="--ac:${ty[1]};--acbg:${ty[0]}" role="dialog" aria-label="${tqEsc(TITLE)}">
			<div class="hd" style="background:${ty[0]}">
				<span class="ico" style="color:${ty[1]}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${ty[2]}"></path></svg></span>
				<div style="flex-grow:1;min-width:0"><div class="ttl" style="color:${ty[1]}">${tqEsc(TITLE)}</div>
					<div class="s">${tqEsc(t.name)} · ${tqEsc(t.subject || "")}</div></div>
				<button type="button" class="x" data-act="close" aria-label="Close">×</button>
			</div>
			<div class="bd">${BODY[type]}</div>
			<div class="ft"><button type="button" class="c" data-act="close">Cancel</button><button type="button" class="s" data-act="save" style="background:${ty[1]}">${BTN}</button></div>
		</div></div>`).appendTo(document.body);

		const close = () => { $ov.remove(); $(document).off("keydown.tqaf"); this.closeMenu(); };
		$(document).on("keydown.tqaf", (e) => { if (e.key === "Escape" && !this.$menu) close(); });
		$ov.on("mousedown", (e) => { if (e.target === $ov[0]) close(); });
		$ov.on("click", "[data-act='close']", close);
		const val = (k) => String($ov.find(`[data-k="${k}"]`).val() || "").trim();
		const setv = (k, v) => $ov.find(`[data-k="${k}"]`).val(v || "");
		const segv = (n) => $ov.find(`[data-seg="${n}"] button.on`).data("v");
		const setSeg = (n, v) => { if (!v) return; const $b = $ov.find(`[data-seg="${n}"] button[data-v="${v}"]`); if ($b.length) $b.addClass("on").siblings().removeClass("on"); };
		$ov.on("click", ".seg button", (e) => { $(e.currentTarget).addClass("on").siblings().removeClass("on"); if (type === "Call" && !isEdit) $ov.find("[data-act='save']").text(segv("st") === "Scheduled" ? "Schedule call" : "Log call"); });
		const syncWhen = () => {
			const d = val("date"), tmv = val("time");
			$ov.find(".when").text(d ? (type === "Task" ? "Due " : "") + moment(`${d} ${tmv || "00:00"}`).format("ddd, DD MMM · h:mm A") : "");
			$ov.find(".qk button").each((_, b) => $(b).toggleClass("on", $(b).data("qd") === d && $(b).data("qt") === tmv));
		};
		$ov.on("click", ".qk button", (e) => { setv("date", $(e.currentTarget).data("qd")); setv("time", $(e.currentTarget).data("qt")); syncWhen(); });
		$ov.on("input change", "[data-k='date'],[data-k='time']", syncWhen);

		let custCtl = null;
		if (type === "Call") {
			custCtl = frappe.ui.form.make_control({ parent: $ov.find("[data-ctl='customer']"), df: { fieldtype: "Link", fieldname: "tqa_customer", options: "Customer", placeholder: "Search customer…" }, render_input: true });
			custCtl.set_value(acts.customer || "");
		}
		let pp = [frappe.session.user], as = [frappe.session.user];
		if (type === "Appointment") pp = this.actUserPicker($ov.find("[data-ms='pp']"), pp, "Search & select participants");
		if (type === "Task") as = this.actUserPicker($ov.find("[data-ms='as']"), as, "Search & select people");

		// edit: fill in
		if (isEdit) {
			const find = (list) => (list || []).find((x) => String(x.id) === docId);
			if (type === "Note") { const n = find(acts.notes); if (n) setv("text", tqHtmlToText(n.note)); }
			if (type === "Call") {
				const c = find(acts.calls);
				if (c) {
					setv("text", c.subject); setv("body", c.description); setv("date", c.start_date); setv("time", c.start_timing);
					setv("end_date", c.end_date); setv("end_time", c.end_timing); setSeg("st", c.status); setSeg("dir", c.direction);
					if (c.customer) custCtl.set_value(c.customer);
				}
			}
			if (type === "Appointment") {
				const a = find(acts.appointments);
				if (a) {
					setv("text", a.subject); setv("body", a.details); setv("phone", a.phone); setv("email", a.email); setv("cname", a.customer_name);
					setSeg("st", a.status);
					if (a.scheduled_time) { setv("date", a.scheduled_time.slice(0, 10)); setv("time", a.scheduled_time.slice(11, 16)); }
					if ((a.participants || []).length) { pp.splice(0, pp.length, ...a.participants); $ov.find("[data-ms='pp'] input").trigger("input"); }
				}
			}
			if (type === "Task") {
				const k = find(acts.tasks);
				if (k) {
					setv("text", k.subject); setv("body", tqHtmlToText(k.description)); setSeg("prio", k.priority);
					if (k.exp_end_date) { setv("date", k.exp_end_date.slice(0, 10)); setv("time", k.exp_end_date.slice(11, 16) || "18:00"); }
					if ((k.users || []).length) { as.splice(0, as.length, ...k.users); $ov.find("[data-ms='as'] input").trigger("input"); }
				}
			}
		}
		syncWhen();
		setTimeout(() => $ov.find("[data-k='text']").trigger("focus"), 50);

		// @mentions in comments
		const mentions = {};
		if (type === "Comment") this.bindMentions($ov.find("[data-k='text']"), mentions, () => $ov.find("[data-act='save']").trigger("click"));

		$ov.on("click", "[data-act='save']", async () => {
			const text = val("text");
			if (!text) { frappe.show_alert({ message: __(type === "Note" ? "Write a note first" : type === "Comment" ? "Write a comment first" : "Subject is required"), indicator: "orange" }); return; }
			const dt = `${val("date") || today} ${val("time") || "00:00"}:00`;
			const call = (method, args) => frappe.call({ method: TQ_API + method, args: Object.assign({ task_name: t.name, doc_id: docId }, args) });
			const $b = $ov.find("[data-act='save']").prop("disabled", true);
			try {
				if (type === "Note") await call("save_task_activity_note", { note: tqTextToHtml(text) });
				if (type === "Call") {
					const cust = custCtl ? custCtl.get_value() : "";
					if (!cust) { frappe.show_alert({ message: __("Choose the customer for this call"), indicator: "orange" }); $b.prop("disabled", false); return; }
					await call("save_task_call", {
						subject: text, status: segv("st") || "Held", direction: segv("dir") || "Outbound", start_date: val("date") || today,
						start_timing: val("time"), end_date: val("end_date") || val("date") || today, end_timing: val("end_time"), customer: cust, description: val("body"),
					});
				}
				if (type === "Appointment") {
					if (!val("cname") || !val("email")) { frappe.show_alert({ message: __("Customer name and email are required"), indicator: "orange" }); $b.prop("disabled", false); return; }
					await call("save_task_appointment", {
						subject: text, scheduled_time: dt, customer_name: val("cname"), email: val("email"), phone: val("phone"), details: val("body"),
						participants: JSON.stringify(pp.length ? pp : [frappe.session.user]), status: isEdit ? segv("st") : null,
					});
				}
				if (type === "Task") {
					if (!as.length) { frappe.show_alert({ message: __("Assign the task to at least one person"), indicator: "orange" }); $b.prop("disabled", false); return; }
					await call("save_task_subtask", { subject: text, priority: segv("prio"), exp_end_date: dt, description: tqTextToHtml(val("body")), users: JSON.stringify(as) });
				}
				if (type === "Comment") {
					let html = tqEsc(text).replace(/\n/g, "<br>");
					Object.keys(mentions).sort((a, b) => b.length - a.length).forEach((label) => {
						const token = "@" + tqEsc(label);
						html = html.split(token).join(`<span class="mention" data-id="${tqEsc(mentions[label])}" data-value="${tqEsc(label)}" data-denotation-char="@">@${tqEsc(label)}</span>`);
					});
					await frappe.call({ method: TQ_API + "add_task_comment", args: { task_name: t.name, content: `<div>${html}</div>` } });
				}
				close();
				frappe.show_alert({ message: __(isEdit ? "{0} updated" : "{0} saved", [type]), indicator: "green" });
				this.reloadActivities();
			} catch (e) {
				$b.prop("disabled", false);
			}
		});
	}

	caretXY(ta, pos) {
		// where the caret sits inside a textarea (mirror-div trick, as in Quote list v3)
		try {
			const div = document.createElement("div");
			const cs = window.getComputedStyle(ta);
			["boxSizing", "width", "borderTopWidth", "borderLeftWidth", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
				"fontStyle", "fontWeight", "fontSize", "lineHeight", "fontFamily", "letterSpacing", "wordSpacing"].forEach((k) => { div.style[k] = cs[k]; });
			Object.assign(div.style, { position: "absolute", visibility: "hidden", top: "0", left: "-9999px", whiteSpace: "pre-wrap", wordWrap: "break-word", width: ta.clientWidth + "px" });
			div.textContent = ta.value.slice(0, pos);
			const span = document.createElement("span");
			span.textContent = ta.value.slice(pos, pos + 1) || "@";
			div.appendChild(span);
			document.body.appendChild(div);
			const r = { top: span.offsetTop - ta.scrollTop, left: span.offsetLeft - ta.scrollLeft, height: span.offsetHeight || 18 };
			document.body.removeChild(div);
			return r;
		} catch (e) {
			return { top: 8, left: 10, height: 18 };
		}
	}

	// @mention picker (Quote list v3 design): opens at the caret, avatar + name + designation/email, ↑ ↓ Enter Tab Esc
	bindMentions($ta, mentions, onSubmit) {
		const $dd = $ta.siblings(".tqa-mdd");
		let list = [], active = 0;
		const hide = () => { $dd.addClass("hidden"); list = []; };
		const pick = (p) => {
			if (!p) return;
			const ta = $ta[0];
			const caret = ta.selectionStart;
			const before = ta.value.slice(0, caret).replace(/@([^\s@]*)$/, "@" + p.full_name + " ");
			ta.value = before + ta.value.slice(caret);
			mentions[p.full_name] = p.user;
			hide();
			ta.focus();
			ta.setSelectionRange(before.length, before.length);
		};
		const mark = () => {
			const $it = $dd.find(".tqa-mi").removeClass("on");
			const el = $it.eq(active).addClass("on")[0];
			if (el) el.scrollIntoView({ block: "nearest" });
		};
		$ta.on("keydown", (e) => {
			if (list.length && !$dd.hasClass("hidden")) {
				if (e.key === "ArrowDown") { e.preventDefault(); active = (active + 1) % list.length; mark(); return; }
				if (e.key === "ArrowUp") { e.preventDefault(); active = (active - 1 + list.length) % list.length; mark(); return; }
				if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); pick(list[active]); return; }
				if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); hide(); return; }
			}
			if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); if (onSubmit) onSubmit(); }
		});
		$ta.on("input click", (e) => {
			const ta = $ta[0];
			const caret = ta.selectionStart;
			const m = ta.value.slice(0, caret).match(/(^|\s)@([^\s@]{0,30})$/);
			if (!m) { hide(); return; }
			const q = m[2].toLowerCase();
			const people = (this.meta && this.meta.people) || [];
			list = people.filter((p) => !q || `${p.full_name} ${p.user} ${p.designation || ""}`.toLowerCase().includes(q)).slice(0, 8);
			if (!list.length) { $dd.html('<div class="tqa-mempty">No one matches “' + tqEsc(m[2]) + '”</div>').removeClass("hidden"); list = []; }
			else {
				active = 0;
				$dd.html(list.map((p, i) => {
					const [bg, fg] = tqColor(p.user);
					return `<div class="tqa-mi ${i === 0 ? "on" : ""}" data-i="${i}" role="option">
						<span class="av" style="background:${bg};color:${fg}">${p.image ? `<img src="${tqEsc(p.image)}" alt="">` : tqEsc(tqInitials(p.full_name))}</span>
						<span class="tx"><span class="nm">${tqEsc(p.full_name)}</span><span class="rl">${tqEsc([p.designation, p.user].filter(Boolean).join(" · "))}</span></span>
					</div>`;
				}).join("")).removeClass("hidden");
			}
			// place it under the caret, flipping above when there is no room
			const c = this.caretXY(ta, caret);
			const ddH = Math.min(260, $dd.outerHeight() || 200);
			let top = ta.offsetTop + c.top + c.height + 6;
			if (top + ddH > ta.offsetTop + ta.offsetHeight + 170) top = Math.max(0, ta.offsetTop + c.top - ddH - 4);
			const left = Math.min(Math.max(0, ta.offsetLeft + c.left - 12), Math.max(0, ta.offsetLeft + ta.offsetWidth - 310));
			$dd.css({ top, left });
		});
		$dd.on("mousedown", ".tqa-mi", (e) => { e.preventDefault(); pick(list[+$(e.currentTarget).data("i")]); });
		$ta.on("blur", () => setTimeout(hide, 150));
	}


	/* ================================================================ */
	/* WIZARD (new + edit)                                               */
	/* ================================================================ */

	defaultStart() {
		const m = moment().add(1, "hour").startOf("hour");
		if (m.hours() >= 18) return m.add(1, "day").hours(10);
		if (m.hours() < 9) return m.hours(10);
		return m;
	}

	/* ---- Task field meta (labels / required / hidden / options come from the Task doctype) ---- */
	fdef(fn) { return ((this.meta && this.meta.fields) || {})[fn] || null; }
	flabel(fn, fallback) { const f = this.fdef(fn); return (f && f.label) || fallback || fn; }
	freq(fn) { const f = this.fdef(fn); return !!(f && f.reqd); }
	fshow(fn) { const f = this.fdef(fn); return !f || !f.hidden; }
	// step bar = every option of the Task Status field, in its order (Customize Form changes included)
	statusFlow() {
		const flow = this.fopts("status", ["Open", "Working", "Pending Review", "Overdue", "Template", "Completed", "Cancelled"]).filter(Boolean);
		return flow.length ? flow : TQ_FLOW;
	}
	fopts(fn, fallback) { const f = this.fdef(fn); return f && Array.isArray(f.options) && f.options.length ? f.options : (fallback || []); }
	// "<label> *" for a wizard field
	wl(fn, fallback, force) {
		const f = this.fdef(fn);
		const star = force || this.freq(fn) ? ' <span class="tq-req-star">*</span>' : "";
		const tip = f && f.description ? ` title="${tqEsc(f.description)}"` : "";
		return `<span class="wl"${tip}>${tqEsc(this.flabel(fn, fallback))}${star}</span>`;
	}

	async show_wizard(editName) {
		this.setPageTitle(editName ? `Edit ${editName}` : "New task");
		this.$root.html(frappe.render_template("tasks", { view: "loading", icons: TQ_I, message: "Loading…" }));
		this.$root.off("click.tqd").on("click.tqd", "[data-act='back']", () => frappe.set_route("tasks"));
		const meta = await this.getMeta();
		const start = this.defaultStart();
		const w = {
			edit: editName || null, step: this._wizardStep || 1,
			type: meta.types.find((t) => t.toLowerCase().replace(/[^a-z0-9]/g, "") === "followup") || meta.types[0] || "", subject: "", description: "", priority: "Medium", department: "",
			mode: "person", team: "", picked: [frappe.session.user],
			start: tqLocalInput(start), end: tqLocalInput(start.clone().add(1, "hour")), dur: "1 hour",
			reference: "", reference_to: "", products: [], productNames: {}, productInfo: {}, linked: null, search: "", origin: "",
		};
		this._wizardStep = null;
		const prioDefault = (this.fdef("priority") || {}).default;
		if (prioDefault) w.priority = prioDefault;
		if (!this.fopts("priority", TQ_PRIOS_FALLBACK).includes(w.priority)) w.priority = this.fopts("priority", TQ_PRIOS_FALLBACK)[0] || "";
		const deptDefault = (this.fdef("custom_department") || {}).default;
		if (deptDefault) w.department = deptDefault;

		if (editName) {
			const r = await frappe.call({ method: TQ_API + "get_task_view", args: { task_name: editName } }).catch(() => null);
			const t = r && r.message;
			if (!t) { this.$root.find(".tq-loading").text("This task could not be loaded."); return; }
			const win = tqWindow(t);
			Object.assign(w, {
				type: t.type || "", subject: t.subject || "", description: tqHtmlToText(t.description), priority: t.priority || w.priority,
				department: t.custom_department || "", picked: (t.assignees || []).map((a) => a.user),
				start: win.start ? tqLocalInput(win.startHasTime ? win.start : win.start.clone().hours(10)) : "",
				end: win.end ? tqLocalInput(win.end) : "", dur: "",
				reference: t.reference || "", reference_to: t.reference_to || "",
				products: (t.product_list || []).map((p) => p.item_code), origin: `Editing ${t.name}`,
			});
			(t.product_list || []).forEach((p) => { w.productNames[p.item_code] = p.item_name; });
			if (t.linked) w.linked = t.linked;
		} else {
			const ro = Object.assign({}, Object.fromEntries(new URLSearchParams(window.location.search)), frappe.route_options || {});
			frappe.route_options = null;
			if (ro.reference && ro.reference_to) { w.reference = ro.reference; w.reference_to = ro.reference_to; }
			if (ro.subject) w.subject = ro.subject;
			if (ro.type) w.type = ro.type;
			if (ro.priority) w.priority = ro.priority;
			if (ro.description) w.description = ro.description;
		}
		const dept = (meta.peopleMap[w.picked[0]] || {}).department;
		if (w.picked.length > 1 && dept && w.picked.every((u) => (meta.peopleMap[u] || {}).department === dept)) {
			w.mode = "team"; w.team = dept;
		}
		this.w = w;
		this.drawWizard();
		if (w.reference && w.reference_to) this.loadLinked(!editName);
	}

	drawWizard() {
		const w = this.w;
		const fromChip = w.origin || (w.reference_to ? `Opened from ${w.reference_to}` : "");
		// layout lives in tasks.html (view "wizard")
		this.$root.html(frappe.render_template("tasks", {
			view: "wizard", icons: TQ_I, heading: w.edit ? "Edit task" : "New task", from_chip: fromChip ? tqEsc(fromChip) : "",
		}));
		this.bindWizard();
		this.drawWizardStep();
	}

	drawWizardStep() {
		const w = this.w;
		const sub = (fns) => fns.filter((f) => this.fshow(f)).map((f) => this.flabel(f)).join(", ");
		const SUBS = [["What", sub(["type", "subject", "priority"])], ["Who", this.flabel("custom_users", "Person or team")],
			["When & link", sub(["exp_end_date", "reference", "products"])]];
		this.$root.find("[data-el='wsteps']").html(SUBS.map(([label, sub], i) => {
			const n = i + 1, cur = n === w.step, done = n < w.step;
			return `<button type="button" class="tq-wstep ${cur ? "cur" : done ? "done" : ""}" data-wstep="${n}">
				<span class="d">${done ? "✓" : n}</span><span><span class="t">${label}</span><span class="s">${sub}</span></span></button>`;
		}).join(""));
		this.$root.find("[data-act='wback']").text(w.step === 1 ? "Cancel" : "Back");
		this.$root.find("[data-act='wnext']").text(w.step === 3 ? (w.edit ? "Save changes" : "Create task") : "Next");
		const $b = this.$root.find("[data-el='wbody']");
		if (w.step === 1) $b.html(this.step1HTML());
		if (w.step === 2) { $b.html(this.step2HTML()); this.drawPeople(); }
		if (w.step === 3) { $b.html(this.step3HTML()); this.mountLinkControls(); this.drawLinkedLists(); }
		this.drawSummary();
	}

	step1HTML() {
		const w = this.w, m = this.meta;
		const types = !w.type || m.types.includes(w.type) ? m.types : m.types.concat([w.type]);
		const prios = this.fopts("priority", TQ_PRIOS_FALLBACK);
		const depts = this.fopts("custom_department", m.departments);
		return `<div class="tq-wbody">
			${this.fshow("type") ? `<div>${this.wl("type", "Task type")}
				<div class="tq-chips">${types.map((t) => `<button type="button" class="tq-chip ${w.type === t ? "on" : ""}" data-wtype="${tqEsc(t)}">${tqEsc(t)}</button>`).join("")}</div></div>` : ""}
			<label>${this.wl("subject", "Subject", true)}<input class="wi" data-wf="subject" value="${tqEsc(w.subject)}" maxlength="140" placeholder="What needs to be done?"></label>
			${this.fshow("description") ? `<label>${this.wl("description", "Description")}<textarea class="wi" data-wf="description" placeholder="Details, context, what to bring…">${tqEsc(w.description)}</textarea></label>` : ""}
			<div class="tq-w2">
				${this.fshow("priority") ? `<div>${this.wl("priority", "Priority")}<div class="tq-seg lg tq-seg-fill">${prios.map((p) => `<button type="button" data-wprio="${tqEsc(p)}" class="${w.priority === p ? "on" : ""}">${tqEsc(__(p))}</button>`).join("")}</div></div>` : ""}
				${this.fshow("custom_department") ? `<label>${this.wl("custom_department", "Department")}
					<select class="wi" data-wf="department"><option value="">—</option>${depts.map((d) => `<option value="${tqEsc(d)}" ${w.department === d ? "selected" : ""}>${tqEsc(__(d))}</option>`).join("")}</select></label>` : ""}
			</div>
		</div>`;
	}

	step2HTML() {
		const w = this.w, m = this.meta;
		const teams = w.mode === "team" ? `<div class="tq-teams">${m.teams.map((t) => {
			const on = w.team === t.name;
			const faces = t.users.slice(0, 4).map((u) => { const p = m.peopleMap[u] || { full_name: u }; return tqAvatar(p.full_name, 22, u, p.image); }).join("");
			return `<button type="button" class="tq-team ${on ? "on" : ""}" data-wteam="${tqEsc(t.name)}">
				<span class="tq-team-top"><span class="tq-team-n">${tqEsc(t.name)}</span><span class="tq-tick ${on ? "on" : ""}">${on ? "✓" : ""}</span></span>
				<span class="tq-team-ft"><span class="tq-faces">${faces}</span><span class="tq-muted">${t.users.length ? tqPlural(t.users.length, "person").replace("persons", "people") : "No one yet"}</span></span>
			</button>`;
		}).join("") || '<span class="tq-muted">No teams found. Set departments on Employee records to group people into teams.</span>'}</div>` : "";
		return `<div class="tq-wbody tq-who">
			<div class="tq-who-head">
				<div class="tq-who-t">${this.wl("custom_users", "Assign to", true)}<span class="tq-muted" data-el="who-count"></span></div>
				<div class="tq-seg lg">${[["person", "Person"], ["team", "Team"]].map(([id, l]) => `<button type="button" data-wmode="${id}" class="${w.mode === id ? "on" : ""}">${l}</button>`).join("")}</div>
			</div>
			<div class="tq-who-picked" data-el="picked"></div>
			${teams}
			<div class="tq-psearch">${TQ_I.search}<input type="text" data-wf="search" placeholder="Search by name, team or designation" value="${tqEsc(w.search)}" autocomplete="off">
				<button type="button" class="tq-psearch-x" data-act="psearch-clear" style="${w.search ? "" : "display:none"}" aria-label="Clear search">×</button></div>
			<div class="tq-people" data-el="people"></div>
		</div>`;
	}

	drawPeople() {
		const w = this.w, m = this.meta;
		const q = (w.search || "").toLowerCase();
		// header count + picked chips
		this.$root.find("[data-el='who-count']").text(`${w.picked.length} selected · ${tqPlural(m.people.length, "person").replace("persons", "people")} in ${tqPlural(m.teams.length, "team")}`);
		this.$root.find("[data-el='picked']").html(w.picked.length
			? w.picked.map((u) => {
				const p = m.peopleMap[u] || { full_name: u };
				return `<span class="tq-pchip">${tqAvatar(p.full_name, 20, u, p.image)}<span>${tqEsc(p.full_name)}${u === frappe.session.user ? " (you)" : ""}</span><button type="button" data-wunpick="${tqEsc(u)}" aria-label="Remove ${tqEsc(p.full_name)}">×</button></span>`;
			}).join("") + (w.picked.length > 1 ? '<button type="button" class="tq-pchip-clr" data-act="unpick-all">Clear</button>' : "")
			: '<span class="tq-muted">No one selected yet. Pick people below.</span>');
		const groups = {};
		m.people.forEach((p) => {
			if (q && !`${p.full_name} ${p.designation} ${p.department} ${p.user}`.toLowerCase().includes(q)) return;
			const g = p.department || "Other";
			(groups[g] = groups[g] || []).push(p);
		});
		const html = Object.keys(groups).sort((a, b) => (a === "Other") - (b === "Other") || a.localeCompare(b)).map((g) => {
			const list = groups[g];
			const allOn = list.every((p) => w.picked.includes(p.user));
			const nOn = list.filter((p) => w.picked.includes(p.user)).length;
			const rows = list.map((p) => {
				const on = w.picked.includes(p.user);
				return `<button type="button" class="tq-person ${on ? "on" : ""}" data-wperson="${tqEsc(p.user)}">
					<span class="tq-tick ${on ? "on" : ""}">${on ? "✓" : ""}</span>${tqAvatar(p.full_name, 32, p.user, p.image)}
					<span class="tq-person-b"><span class="nm">${tqEsc(p.full_name)}${p.user === frappe.session.user ? ' <span class="you">you</span>' : ""}</span>
					<span class="ds">${tqEsc(p.designation || p.user)}</span></span>
					</button>`;
			}).join("");
			return `<div class="tq-group-h"><span>${tqEsc(g)} <span class="c">${nOn ? `${nOn}/` : ""}${list.length}</span></span>
				<button type="button" data-wgroup="${tqEsc(g)}">${allOn ? "Clear" : "Select all"}</button></div>${rows}`;
		}).join("");
		this._peopleGroups = groups;
		this.$root.find("[data-el='people']").html(html || '<div class="tq-muted" style="padding:18px;text-align:center">No one matches your search.</div>');
	}

	step3HTML() {
		const w = this.w, m = this.meta;
		const refs = m.link_doctypes.includes(w.reference) || !w.reference ? m.link_doctypes : m.link_doctypes.concat([w.reference]);
		return `<div class="tq-wbody">
			<div class="tq-grid2">
				<label>${this.wl("exp_start_date", "Start date & time", true)}<input type="datetime-local" class="wi" data-wf="start" value="${tqEsc(w.start)}"></label>
				<label>${this.wl("exp_end_date", "End date & time", true)}<input type="datetime-local" class="wi" data-wf="end" value="${tqEsc(w.end)}"></label>
			</div>
			<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center"><span class="tq-muted" style="margin-right:4px">Quick:</span>
				${TQ_DURS.map(([l]) => `<button type="button" class="tq-chip sm ${w.dur === l ? "on" : ""}" data-wdur="${l}">${l}</button>`).join("")}</div>
			${this.fshow("reference") ? `<div class="tq-grid2">
				<label>${this.wl("reference", "Link to")}<select class="wi" data-wf="reference">
					${refs.map((d) => `<option value="${tqEsc(d)}" ${w.reference === d ? "selected" : ""}>${tqEsc(d)}</option>`).join("")}
					<option value="" ${!w.reference ? "selected" : ""}>Not linked</option></select></label>
				<div>${this.wl("reference_to", "Record", !!w.reference)}<div class="tq-link" data-el="ref-ctl">${w.reference ? "" : `<input class="wi" disabled placeholder="Choose ${tqEsc(this.flabel("reference", "what to link to"))} first">`}</div></div>
			</div>` : ""}
			<div class="tq-grid2">
				<div><span class="wl">Requirements on this record</span><div class="tq-boxlist" data-el="reqs"></div></div>
				${this.fshow("products") ? `<div>${this.wl("products", "Products")}<div class="tq-boxlist" data-el="prods"></div>
					<div class="tq-link" data-el="item-ctl" style="margin-top:8px"></div></div>` : ""}
			</div>
		</div>`;
	}

	mountLinkControls() {
		const w = this.w;
		const $ref = this.$root.find("[data-el='ref-ctl']");
		if (w.reference) {
			$ref.empty();
			this.refCtl = frappe.ui.form.make_control({
				parent: $ref,
				df: {
					fieldtype: "Link", fieldname: "reference_to", options: w.reference, placeholder: `Search ${w.reference}…`,
					onchange: () => {
						const v = this.refCtl.get_value() || "";
						if (v === w.reference_to) return;
						w.reference_to = v;
						w.linked = null;
						this.drawSummary();
						if (v) this.loadLinked(true); else this.drawLinkedLists();
					},
				},
				render_input: true,
			});
			this.refCtl.set_value(w.reference_to || "");
		}
		this.mountItemSearch(this.$root.find("[data-el='item-ctl']"), w, () => { this.drawLinkedLists(); this.drawSummary(); });
	}

	// product picker: item name, item code, tenure, HSN (no item description)
	mountItemSearch($host, w, onChange) {
		$host = $host.empty();
		if (!$host.length) return;
		const $box = $(`<div class="tq-isearch">${TQ_I.search}
			<input type="text" autocomplete="off" placeholder="+ Add to ${tqEsc(this.flabel("products", "Products"))}: search item name, code or HSN">
			<div class="tq-imenu" role="listbox"></div></div>`).appendTo($host);
		const $in = $box.find("input"), $menu = $box.find(".tq-imenu");
		let items = [], hi = 0, req = 0, t;
		const draw = () => {
			$menu.html(items.length ? items.map((it, i) => {
				const added = w.products.includes(it.item_code);
				return `<div class="tq-iopt ${i === hi ? "hi" : ""} ${added ? "added" : ""}" data-i="${i}" role="option">
					<div class="nm">${tqEsc(it.item_name)}${added ? ' <span class="ok">✓ added</span>' : ""}</div>
					${this.itemMetaHTML(it)}</div>`;
			}).join("") : '<div class="tq-iempty">No items found</div>');
		};
		const search = async (q) => {
			const my = ++req;
			$menu.addClass("open").html('<div class="tq-iempty">Searching…</div>');
			const r = await frappe.call({ method: TQ_API + "search_task_items", args: { txt: q || "", limit: 20 } }).catch(() => null);
			if (my !== req) return;
			items = (r && r.message) || [];
			items.forEach((it) => { w.productInfo[it.item_code] = it; w.productNames[it.item_code] = it.item_name; });
			hi = 0;
			draw();
		};
		const pick = (it) => {
			if (!it) return;
			if (!w.products.includes(it.item_code)) w.products.push(it.item_code);
			w.productInfo[it.item_code] = it;
			w.productNames[it.item_code] = it.item_name;
			$in.val("");
			$menu.removeClass("open");
			if (onChange) onChange();
		};
		$in.on("focus", () => search($in.val().trim()));
		$in.on("input", () => { clearTimeout(t); t = setTimeout(() => search($in.val().trim()), 250); });
		$in.on("keydown", (e) => {
			if (!$menu.hasClass("open")) return;
			if (e.key === "ArrowDown" || e.key === "ArrowUp") {
				e.preventDefault();
				hi = Math.max(0, Math.min(items.length - 1, hi + (e.key === "ArrowDown" ? 1 : -1)));
				draw();
				const el = $menu.find(".hi")[0];
				if (el) el.scrollIntoView({ block: "nearest" });
			} else if (e.key === "Enter") { e.preventDefault(); pick(items[hi]); }
			else if (e.key === "Escape") $menu.removeClass("open");
		});
		$menu.on("mousedown", ".tq-iopt", (e) => { e.preventDefault(); pick(items[+$(e.currentTarget).data("i")]); });
		$in.on("blur", () => setTimeout(() => $menu.removeClass("open"), 120));
	}

	itemMetaHTML(it) {
		const bits = [`<span class="code">${tqEsc(it.item_code)}</span>`];
		bits.push(`<span>Tenure: <b>${tqEsc(it.tenure || "—")}</b></span>`);
		bits.push(`<span>HSN: <b>${tqEsc(it.hsn || "—")}</b></span>`);
		return `<div class="mt">${bits.join('<span class="sep">·</span>')}</div>`;
	}

	// fetch code / tenure / HSN for products shown in step 3 that we have no details for yet
	async loadProductInfo() {
		const w = this.w;
		const all = [...new Set([...((w.linked && w.linked.products) || []).map((p) => p.item_code), ...w.products])];
		const need = all.filter((c) => c && !w.productInfo[c]);
		if (!need.length) return;
		const r = await frappe.call({ method: TQ_API + "search_task_items", args: { names: JSON.stringify(need) } }).catch(() => null);
		if (this.w !== w) return;
		((r && r.message) || []).forEach((it) => { w.productInfo[it.item_code] = it; w.productNames[it.item_code] = it.item_name; });
		need.forEach((c) => { if (!w.productInfo[c]) w.productInfo[c] = { item_code: c, item_name: w.productNames[c] || c, tenure: "", hsn: "" }; });
		if (w.step === 3) this.drawLinkedLists();
	}

	async loadLinked(autoPickProducts) {
		const w = this.w;
		if (!w.reference || !w.reference_to) return;
		const r = await frappe.call({ method: TQ_API + "get_linked_record_info", args: { reference: w.reference, reference_to: w.reference_to } }).catch(() => null);
		if (!r || this.w !== w) return;
		w.linked = r.message || null;
		((w.linked && w.linked.products) || []).forEach((p) => {
			w.productNames[p.item_code] = p.item_name || p.item_code;
			if (autoPickProducts && !w.products.includes(p.item_code)) w.products.push(p.item_code);
		});
		const title = w.linked && (w.linked.title || w.linked.customer);
		if (!w.edit && title) this.$root.find("[data-el='from']").text(`Opened from ${w.reference_to} · ${title}`);
		if (w.step === 3) this.drawLinkedLists();
		this.drawSummary();
	}

	drawLinkedLists() {
		const w = this.w;
		this.loadProductInfo();
		const reqs = (w.linked && w.linked.requirements) || [];
		this.$root.find("[data-el='reqs']").html(reqs.length
			? reqs.map((r, i) => `<div class="tq-check-row" style="cursor:default"><span class="tq-req-n" style="width:20px;height:20px;border-radius:6px;font-size:11px">${i + 1}</span>${tqEsc(String(r.requirement || "").split("\n")[0])}${r.met ? ' <span style="color:#047857;font-size:11px">· met</span>' : ""}</div>`).join("")
			: `<div class="tq-muted" style="padding:9px 0">${w.reference_to ? "This record has no requirements." : "Link a record to see its requirements."}</div>`);
		const all = [...new Set([...((w.linked && w.linked.products) || []).map((p) => p.item_code), ...w.products])];
		this.$root.find("[data-el='prods']").html(all.length
			? all.map((code) => {
				const on = w.products.includes(code);
				const info = w.productInfo[code];
				return `<button type="button" class="tq-check-row tq-prow" data-wprod="${tqEsc(code)}"><span class="tq-tick ${on ? "on" : ""}">${on ? "✓" : ""}</span>
					<span class="tq-prow-b"><span class="nm">${tqEsc(w.productNames[code] || code)}</span>${info ? this.itemMetaHTML(info) : `<div class="mt"><span class="code">${tqEsc(code)}</span></div>`}</span></button>`;
			}).join("")
			: '<div class="tq-muted" style="padding:9px 0">No products yet.</div>');
	}

	drawSummary() {
		const w = this.w, m = this.meta;
		const names = w.picked.map((u) => (m.peopleMap[u] || {}).full_name || u);
		const who = names.length ? (w.mode === "team" && w.team ? `${w.team} team · ` : "") + names.join(", ") : "No one yet";
		const s = w.start ? moment(w.start) : null, e = w.end ? moment(w.end) : null;
		let when = "—";
		if (s && e) when = e.isSame(s, "day") ? `${s.format("DD MMM")} · ${s.format("HH:mm")} – ${e.format("HH:mm")}` : `${s.format("DD MMM HH:mm")} – ${e.format("DD MMM HH:mm")}`;
		else if (s) when = s.format("DD MMM HH:mm");
		const reqN = ((w.linked && w.linked.requirements) || []).length;
		const kv = (k, v) => `<div class="tq-kv"><span>${tqEsc(k)}</span><b style="text-align:right">${tqEsc(v)}</b></div>`;
		this.$root.find("[data-el='summary']").html(
			(this.fshow("type") ? kv(this.flabel("type", "Type"), w.type || "—") : "")
			+ kv(this.flabel("subject", "Subject"), w.subject || "—")
			+ (this.fshow("priority") ? kv(this.flabel("priority", "Priority"), w.priority ? __(w.priority) : "—") : "")
			+ (this.fshow("custom_department") && w.department ? kv(this.flabel("custom_department", "Department"), __(w.department)) : "")
			+ kv(this.flabel("custom_users", "Assigned"), who)
			+ kv("When", when)
			+ (this.fshow("reference") ? kv(this.flabel("reference", "Linked to"), w.reference_to ? `${w.reference} · ${w.reference_to}` : "Not linked") : "")
			+ kv("Covers", `${tqPlural(reqN, "requirement")}, ${tqPlural(w.products.length, "product")}`),
		);
	}

	bindWizard() {
		const $r = this.$root;
		const w = this.w;
		$r.off("click.tqd input.tqd change.tqd");
		const leave = () => (w.edit ? frappe.set_route("tasks", w.edit) : frappe.set_route("tasks"));
		$r.on("click.tqd", "[data-act='cancel']", leave);
		$r.on("click.tqd", "[data-act='wback']", () => { if (w.step === 1) leave(); else { w.step -= 1; this.drawWizardStep(); } });
		$r.on("click.tqd", "[data-act='wnext']", () => {
			if (!this.validateStep(w.step)) return;
			if (w.step < 3) { w.step += 1; this.drawWizardStep(); } else this.saveWizard();
		});
		$r.on("click.tqd", "[data-wstep]", (e) => {
			const target = Number($(e.currentTarget).data("wstep"));
			for (let s = w.step; s < target; s++) if (!this.validateStep(s)) return;
			w.step = target;
			this.drawWizardStep();
		});
		$r.on("click.tqd", "[data-wtype]", (e) => { w.type = $(e.currentTarget).data("wtype"); $r.find("[data-wtype]").removeClass("on"); $(e.currentTarget).addClass("on"); this.drawSummary(); });
		$r.on("click.tqd", "[data-wprio]", (e) => { w.priority = $(e.currentTarget).data("wprio"); $r.find("[data-wprio]").removeClass("on"); $(e.currentTarget).addClass("on"); this.drawSummary(); });
		$r.on("click.tqd", "[data-wmode]", (e) => { w.mode = $(e.currentTarget).data("wmode"); if (w.mode === "person") w.team = ""; this.drawWizardStep(); });
		$r.on("click.tqd", "[data-wteam]", (e) => {
			const name = String($(e.currentTarget).data("wteam"));
			const team = this.meta.teams.find((t) => t.name === name);
			w.team = name;
			w.picked = team ? team.users.slice() : [];
			$r.find("[data-wteam]").removeClass("on").find(".tq-tick").removeClass("on").text("");
			$(e.currentTarget).addClass("on").find(".tq-tick").addClass("on").text("✓");
			this.drawPeople();
			this.drawSummary();
		});
		$r.on("click.tqd", "[data-wperson]", (e) => {
			const u = String($(e.currentTarget).data("wperson"));
			w.picked = w.picked.includes(u) ? w.picked.filter((x) => x !== u) : w.picked.concat(u);
			this.drawPeople();
			this.drawSummary();
		});
		$r.on("click.tqd", "[data-wunpick]", (e) => {
			const u = String($(e.currentTarget).data("wunpick"));
			w.picked = w.picked.filter((x) => x !== u);
			this.drawPeople();
			this.drawSummary();
		});
		$r.on("click.tqd", "[data-act='unpick-all']", () => { w.picked = []; w.team = ""; $r.find("[data-wteam]").removeClass("on").find(".tq-tick").removeClass("on").text(""); this.drawPeople(); this.drawSummary(); });
		$r.on("click.tqd", "[data-wgroup]", (e) => {
			const list = ((this._peopleGroups || {})[String($(e.currentTarget).data("wgroup"))] || []).map((p) => p.user);
			const allOn = list.every((u) => w.picked.includes(u));
			w.picked = allOn ? w.picked.filter((u) => !list.includes(u)) : [...new Set(w.picked.concat(list))];
			this.drawPeople();
			this.drawSummary();
		});
		$r.on("click.tqd", "[data-act='psearch-clear']", () => {
			w.search = "";
			$r.find("[data-wf='search']").val("").trigger("focus");
			$r.find("[data-act='psearch-clear']").hide();
			this.drawPeople();
		});
		$r.on("click.tqd", "[data-wprod]", (e) => {
			const c = String($(e.currentTarget).data("wprod"));
			w.products = w.products.includes(c) ? w.products.filter((x) => x !== c) : w.products.concat(c);
			this.drawLinkedLists();
			this.drawSummary();
		});
		$r.on("click.tqd", "[data-wdur]", (e) => {
			const label = $(e.currentTarget).data("wdur");
			const mins = (TQ_DURS.find((d) => d[0] === label) || [])[1];
			let s = w.start ? moment(w.start) : this.defaultStart();
			if (label === "Full day") s = s.clone().hours(9).minutes(0);
			w.start = tqLocalInput(s);
			w.end = tqLocalInput(s.clone().add(mins, "minutes"));
			w.dur = label;
			$r.find("[data-wf='start']").val(w.start);
			$r.find("[data-wf='end']").val(w.end);
			$r.find("[data-wdur]").removeClass("on");
			$(e.currentTarget).addClass("on");
			this.drawSummary();
		});
		$r.on("input.tqd change.tqd", "[data-wf]", (e) => {
			const f = $(e.currentTarget).data("wf");
			const v = e.target.value;
			if (f === "reference") {
				if (e.type !== "change" || v === w.reference) return;
				w.reference = v; w.reference_to = ""; w.linked = null;
				this.$root.find("[data-el='ref-ctl']").html(v ? "" : `<input class="wi" disabled placeholder="Choose ${tqEsc(this.flabel("reference", "what to link to"))} first">`);
				this.mountLinkControls();
				this.drawLinkedLists();
				this.drawSummary();
				return;
			}
			if (f === "start") {
				// keep the same duration when start moves
				if (e.type !== "change" || v === w.start) return;
				const dur = w.start && w.end ? moment(w.end).diff(moment(w.start), "minutes") : 60;
				w.start = v;
				if (v && dur > 0) { w.end = tqLocalInput(moment(v).add(dur, "minutes")); $r.find("[data-wf='end']").val(w.end); }
				this.drawSummary();
				return;
			}
			w[f] = v;
			if (f === "end") { w.dur = ""; $r.find("[data-wdur]").removeClass("on"); }
			if (f === "search") { $r.find("[data-act='psearch-clear']").toggle(!!v); this.drawPeople(); }
			else this.drawSummary();
		});
	}

	validateStep(step) {
		const w = this.w;
		const need = (fn) => { frappe.show_alert({ message: __("{0} is required", [this.flabel(fn)]), indicator: "red" }); return false; };
		// mandatory fields as set on the Task doctype
		const filled = {
			type: () => !!w.type, subject: () => !!(w.subject || "").trim(), description: () => !!(w.description || "").trim(),
			priority: () => !!w.priority, custom_department: () => !!w.department, custom_users: () => w.picked.length > 0,
			reference: () => !!w.reference, reference_to: () => !w.reference || !!w.reference_to, products: () => w.products.length > 0,
		};
		const STEP_FIELDS = { 1: ["type", "subject", "description", "priority", "custom_department"], 2: ["custom_users"], 3: ["reference", "reference_to", "products"] };
		for (const fn of STEP_FIELDS[step] || []) {
			const must = fn === "subject" || fn === "custom_users" || (this.freq(fn) && this.fshow(fn));
			if (must && !filled[fn]()) {
				if (fn === "subject" && w.step === 1) this.$root.find("[data-wf='subject']").trigger("focus");
				return need(fn);
			}
		}
		if (step === 3) {
			if (!w.start) return need("exp_start_date");
			if (!w.end) return need("exp_end_date");
			if (!moment(w.end).isAfter(moment(w.start))) { frappe.show_alert({ message: __("End must be after start"), indicator: "red" }); return false; }
			if (w.reference && !w.reference_to) { frappe.show_alert({ message: __("Choose the {0} for {1}, or pick Not linked", [this.flabel("reference_to"), w.reference]), indicator: "red" }); return false; }
		}
		return true;
	}

	async saveWizard() {
		const w = this.w;
		const fmt = (v) => moment(v).format("YYYY-MM-DD HH:mm:ss");
		const data = {
			subject: w.subject.trim(), description: tqTextToHtml(w.description), type: w.type, priority: w.priority,
			department: w.department, users: w.picked, start: fmt(w.start), end: fmt(w.end),
			reference: w.reference || null, reference_to: w.reference ? w.reference_to : null, products: w.products,
		};
		const $btn = this.$root.find("[data-act='wnext']").prop("disabled", true);
		try {
			const r = await frappe.call({
				method: TQ_API + "save_task", args: { data: JSON.stringify(data), task_name: w.edit || null },
				freeze: true, freeze_message: w.edit ? __("Saving task…") : __("Creating task…"),
			});
			const name = r.message && r.message.name;
			if (name) {
				if (!w.edit && data.type && !this.meta.types.includes(data.type)) this.meta.types.push(data.type);
				frappe.show_alert({ message: w.edit ? __("Task saved") : __("Task {0} created", [name]), indicator: "green" });
				frappe.set_route("tasks", name);
			}
		} catch (e) {
			$btn.prop("disabled", false);
		}
	}
}
