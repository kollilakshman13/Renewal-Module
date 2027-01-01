/**
 * Leads Page Controller (standard Lead doctype)
 * Route: lead-list
 *   lead-list             -> list
 *   lead-list/new         -> new lead wizard; open with frappe.route_options = { br: "BR-26-0001" } to prefill from a Business Requirement
 *   lead-list/LD-26-0030  -> one lead
 */

frappe.pages["lead-list"].on_page_load = function (wrapper) {
	new leadlistpage(wrapper);
};

frappe.pages["lead-list"].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "lead-list");
	ensureleadlistAssets();
	bindleadlistRouterHandler();

	const ensureSupportLayoutLoaded = (cb) => {
		if (typeof loadSupportLayout === "function") return cb();
		frappe.require(["/assets/renewal_module/js/issue_themes/support_layout2.js"], () => {
			setTimeout(cb, 10);
		});
		frappe.require(["/assets/renewal_module/css/issue_themes/support_theme2.css"]);
	};

	ensureSupportLayoutLoaded(() => {
		loadSupportLayout(pageWrapper, () => {
			if (!frappe.lead_list_page || frappe.lead_list_page.wrapper !== pageWrapper) {
				frappe.lead_list_page = new leadlistpage(pageWrapper);
			}
			frappe.lead_list_page.render();
		});
	});
};

function ensureleadlistAssets() {
	if (!document.querySelector('link[data-lead-list-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700;1,9..40,400&display=swap";
		link.setAttribute("data-lead-list-fonts", "1");
		document.head.appendChild(link);
	}
}

let leadlistRouterBound = false;
function bindleadlistRouterHandler() {
	if (leadlistRouterBound) return;
	leadlistRouterBound = true;
	if (frappe.router && frappe.router.on) {
		frappe.router.on("change", () => {
			const route = frappe.get_route();
			if (route && route[0] === "lead-list" && frappe.lead_list_page) {
				frappe.lead_list_page.setActiveSidebar();
				frappe.lead_list_page.load();
			}
		});
	}
}

const LDL_API = "renewal_module.custom_module.page.lead_list.lead_list.";
// Where "Convert to Opportunity" goes: your opp-list new form. It receives frappe.route_options (see get_convert_context).
const LDL_OPP_NEW_ROUTE = ["opp-list", "new"];
const LDL_TABS = ["All", "New", "Contacted", "Interested", "Qualified", "Converted", "Lost"];
const LDL_TAB_CLS = { New: "s-new", Contacted: "s-con", Interested: "s-int", Qualified: "s-q", Converted: "s-cv", Lost: "s-l" };
const LDL_FU = [["", "Any"], ["overdue", "Overdue"], ["today", "Due today"], ["week", "Next 7 days"], ["none", "Not planned"]];
const LDL_SAVED_KEY = "ldl_saved_filters";
const LDL_SHELL = `<div class="ldl-page" id="ldl-page">
	<div class="ldl-view" id="ldl-list-view"></div>
	<div class="ldl-view" id="ldl-new-view" style="display:none;"></div>
	<div class="ldl-view" id="ldl-detail-view" style="display:none;"></div>
</div>`;

class leadlistpage {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.page = frappe.ui.make_app_page({ parent: wrapper, title: "", single_column: true });
		this.ls = { tab: "All", filters: {}, start: 0, page_len: 20, rows: [], total: 0 };
		this.restoreLast();
		this.nf = null;
		this.dv = null;
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) { setTimeout(waitForContent, 50); return; }
			// page shell: use lead_list.html when Frappe has loaded it, else the same markup inline
			const shell = (frappe.templates && frappe.templates["lead_list"]) ? frappe.render_template("lead_list", {}) : LDL_SHELL;
			$content.empty().append(shell);
			this.$content = $content;
			this.setActiveSidebar();
			this.bindEvents();
			this.load();
		};
		waitForContent();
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
			if ($parent.length) $parent.addClass("active");
		});
		if (window.syncSupportSidebarArrows) window.syncSupportSidebarArrows();
	}

	routeParam() {
		const r = frappe.get_route();
		return (r && r[0] === "lead-list" && r[1]) ? r[1] : "list";
	}

	load() {
		if (!this.$content || !this.$content.length) return;
		const p = this.routeParam();
		this.$content.find(".ldl-view").hide();
		if (p === "new") { this.$content.find("#ldl-new-view").show(); this.initNew(); return; }
		if (p === "list") { this.$content.find("#ldl-list-view").show(); this.loadList(); return; }
		this.$content.find("#ldl-detail-view").show();
		this.loadDetail(p);
	}

	/* ---------- helpers ---------- */
	esc(v) { return frappe.utils.escape_html(v == null ? "" : String(v)); }
	inr(v) { return "₹" + Math.round(flt(v)).toLocaleString("en-IN"); }
	lakh(v) {
		v = flt(v);
		if (v >= 1e7) return "₹" + (v / 1e7).toFixed(2).replace(/\.?0+$/, "") + "Cr";
		if (v >= 1e5) return "₹" + (v / 1e5).toFixed(1).replace(/\.0$/, "") + "L";
		return this.inr(v);
	}
	dm(d) {
		if (!d) return "";
		const x = frappe.datetime.str_to_obj(String(d).slice(0, 10));
		if (!x || isNaN(x)) return String(d);
		return x.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
	}
	initials(n) {
		const p = String(n || "?").replace(/[^A-Za-z0-9 ]/g, " ").split(/\s+/).filter(Boolean);
		return ((p[0] || "?")[0] + (p[1] ? p[1][0] : "")).toUpperCase();
	}
	avCls(n) { let h = 0; for (const c of String(n || "")) h = (h * 31 + c.charCodeAt(0)) % 997; return "c" + ((h % 4) + 1); }
	dueInfo(d, closed) {
		if (!d) return { txt: "not planned", cls: "mut" };
		const diff = frappe.datetime.get_day_diff(String(d).slice(0, 10), frappe.datetime.get_today());
		if (closed) return { txt: "", cls: "mut" };
		if (diff < 0) return { txt: `${-diff} day${diff === -1 ? "" : "s"} overdue`, cls: "od" };
		if (diff === 0) return { txt: "today", cls: "td" };
		return { txt: `in ${diff} day${diff === 1 ? "" : "s"}`, cls: "ok" };
	}
	tempHtml(t) {
		// bars follow the option order on your temperature field: first option = 1 bar (cold), last = 3 bars (hot)
		const list = (this.ls && this.ls.temperatures) || [];
		const i = list.indexOf(t);
		if (!t || i < 0) return `<span class="ldl-tmp" title="${this.esc(t || "")}"><i></i><i></i><i></i></span>`;
		const frac = list.length > 1 ? i / (list.length - 1) : 1;
		const cls = frac >= 0.99 ? "hot" : frac > 0.01 ? "warm" : "cold";
		return `<span class="ldl-tmp ${cls}" title="${this.esc(t)}"><i></i><i></i><i></i></span>`;
	}
	call(method, args, cb, freeze) {
		frappe.call({ method: LDL_API + method, args: args || {}, freeze: freeze !== false, callback: (r) => cb && cb(r.message) });
	}

	/* ===================================================================
	   LIST
	   =================================================================== */
	loadList(append) {
		const ls = this.ls;
		if (!append) ls.start = 0;
		this.saveLast();
		this.call("get_lead_list", {
			tab: ls.tab, filters: JSON.stringify(ls.filters), start: ls.start, page_len: ls.page_len,
		}, (m) => {
			if (!m) return;
			ls.rows = append ? ls.rows.concat(m.rows) : m.rows;
			ls.total = m.total; ls.counts = m.counts; ls.kpis = m.kpis;
			ls.owners = m.owners; ls.sources = m.sources; ls.has = m.has || {}; ls.temperatures = m.temperatures || [];
			this.renderList();
		}, false);
	}

	/* ===================================================================
	   ADVANCED FILTER (same look as opp-list "Advanced filter")
	   ls.filters.adv = [[fieldname, operator, value], ...]  (applied)
	   ls.advDraft    = [{ f, op, v, v2 }, ...]              (being edited)
	   =================================================================== */
	advFields() {
		if (this._advFields) return this._advFields;
		const meta = frappe.get_meta("Lead");
		if (!meta) return [];
		const ok = ["Data", "Link", "Select", "Date", "Datetime", "Currency", "Float", "Int", "Percent", "Check", "Small Text", "Text", "Phone", "Dynamic Link"];
		const std = [
			{ fieldname: "name", label: "ID", fieldtype: "Data" },
			{ fieldname: "lead_owner", label: "Lead Owner", fieldtype: "Link", options: "User" },
			{ fieldname: "owner", label: "Created By", fieldtype: "Link", options: "User" },
			{ fieldname: "creation", label: "Created On", fieldtype: "Date" },
			{ fieldname: "modified", label: "Last Updated On", fieldtype: "Date" },
		];
		const seen = {};
		const out = [];
		std.concat(meta.fields.filter((d) => ok.includes(d.fieldtype) && d.label && !d.hidden)).forEach((d) => {
			if (seen[d.fieldname]) return;
			seen[d.fieldname] = 1;
			out.push({ fieldname: d.fieldname, label: d.label, fieldtype: d.fieldtype === "Datetime" ? "Date" : d.fieldtype, options: d.options || "" });
		});
		out.sort((a, b) => a.label.localeCompare(b.label));
		this._advFields = out;
		return out;
	}

	advField(fn) { return this.advFields().find((x) => x.fieldname === fn); }

	advKind(df) {
		if (!df) return "text";
		if (["Currency", "Float", "Int", "Percent"].includes(df.fieldtype)) return "num";
		if (df.fieldtype === "Date") return "date";
		if (df.fieldtype === "Check") return "check";
		if (df.fieldtype === "Select") return "select";
		if (df.fieldtype === "Link" || df.fieldtype === "Dynamic Link") return "link";
		return "text";
	}

	advOps(kind) {
		const base = { text: [["=", "Equals"], ["!=", "Not Equals"], ["like", "Like"], ["not like", "Not Like"], ["is", "Is"]],
			link: [["=", "Equals"], ["!=", "Not Equals"], ["like", "Like"], ["is", "Is"]],
			select: [["=", "Equals"], ["!=", "Not Equals"], ["is", "Is"]],
			num: [["=", "Equals"], ["!=", "Not Equals"], [">", "Greater Than"], ["<", "Less Than"], [">=", "Greater Than Or Equal To"], ["<=", "Less Than Or Equal To"], ["is", "Is"]],
			date: [["=", "Equals"], [">", "After"], ["<", "Before"], [">=", "On Or After"], ["<=", "On Or Before"], ["between", "Between"], ["is", "Is"]],
			check: [["=", "Equals"]] };
		return base[kind] || base.text;
	}

	advValueHtml(r, i) {
		const e = (v) => this.esc(v);
		const df = this.advField(r.f);
		const kind = this.advKind(df);
		if (!df) return `<input class="ldl-adv-in" disabled placeholder="Value">`;
		if (r.op === "is") return `<select class="ldl-adv-in" data-ldl-advv="${i}"><option value="set" ${r.v !== "not set" ? "selected" : ""}>Set</option><option value="not set" ${r.v === "not set" ? "selected" : ""}>Not Set</option></select>`;
		if (kind === "check") return `<select class="ldl-adv-in" data-ldl-advv="${i}"><option value="1" ${String(r.v) !== "0" ? "selected" : ""}>Yes</option><option value="0" ${String(r.v) === "0" ? "selected" : ""}>No</option></select>`;
		if (kind === "select" && (r.op === "=" || r.op === "!=")) {
			const opts = (df.options || "").split("\n").filter((x) => x !== "");
			return `<select class="ldl-adv-in" data-ldl-advv="${i}"><option value=""></option>${opts.map((o) => `<option value="${e(o)}" ${r.v === o ? "selected" : ""}>${e(o)}</option>`).join("")}</select>`;
		}
		if (kind === "date") {
			if (r.op === "between") return `<span class="ldl-adv-two"><input type="date" class="ldl-adv-in" data-ldl-advv="${i}" value="${e(r.v || "")}"><input type="date" class="ldl-adv-in" data-ldl-advv2="${i}" value="${e(r.v2 || "")}"></span>`;
			return `<input type="date" class="ldl-adv-in" data-ldl-advv="${i}" value="${e(r.v || "")}">`;
		}
		if (kind === "num") return `<input type="number" step="any" class="ldl-adv-in" data-ldl-advv="${i}" value="${e(r.v || "")}" placeholder="Number">`;
		if (kind === "link" && (r.op === "=" || r.op === "!=") && df.fieldtype === "Link") return `<div class="ldl-adv-lnk" data-ldl-advlnk="${i}"></div>`;
		return `<input type="text" class="ldl-adv-in" data-ldl-advv="${i}" value="${e(r.v || "")}" placeholder="${r.op && r.op.includes("like") ? "Contains…" : "Value"}">`;
	}

	advPanelHtml() {
		const e = (v) => this.esc(v);
		const fields = this.advFields();
		const rows = this.ls.advDraft || [];
		const body = rows.map((r, i) => {
			const kind = this.advKind(this.advField(r.f));
			return `
			<div class="ldl-adv-row">
				<span class="w">${i === 0 ? "where" : "and"}</span>
				<select class="ldl-adv-in" data-ldl-advf="${i}">
					<option value="">Select field…</option>
					${fields.map((d) => `<option value="${e(d.fieldname)}" ${r.f === d.fieldname ? "selected" : ""}>${e(d.label)}</option>`).join("")}
				</select>
				<select class="ldl-adv-in" data-ldl-advop="${i}">${this.advOps(kind).map((o) => `<option value="${e(o[0])}" ${r.op === o[0] ? "selected" : ""}>${e(o[1])}</option>`).join("")}</select>
				${this.advValueHtml(r, i)}
				<button class="ldl-adv-x" data-ldl-advx="${i}" title="Remove">✕</button>
			</div>`;
		}).join("");
		return `
			<div class="ldl-adv-pop">
				<div class="ldl-adv-hd"><b>Advanced filter</b><span>All conditions must match</span></div>
				<div class="ldl-adv-body">
					${body || `<div class="ldl-adv-empty">No conditions yet</div>`}
					<a href="#" class="ldl-adv-add" data-ldl-advadd>+ Add condition</a>
				</div>
				<div class="ldl-adv-ft">
					<a href="#" class="ldl-adv-clr" data-ldl-advclear>Clear all</a>
					<span class="sp"></span>
					<button class="ldl-adv-b" data-ldl-advcancel>Cancel</button>
					<button class="ldl-adv-b sv" data-ldl-advsave><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18l-6-4-6 4z"></path></svg>Save as Filter</button>
					<button class="ldl-adv-b ap" data-ldl-advapply>Apply</button>
				</div>
			</div>`;
	}

	advDraftFromApplied() {
		return (this.ls.filters.adv || []).map((x) => {
			const r = { f: x[0], op: x[1], v: x[2], v2: "" };
			if (x[1] === "between" && Array.isArray(x[2])) { r.v = x[2][0] || ""; r.v2 = x[2][1] || ""; }
			return r;
		});
	}

	advCollect() {
		const out = [];
		(this.ls.advDraft || []).forEach((r) => {
			if (!r.f || !r.op) return;
			if (r.op === "between") { if (r.v && r.v2) out.push([r.f, "between", [r.v, r.v2]]); return; }
			if (r.op === "is") { out.push([r.f, "is", r.v === "not set" ? "not set" : "set"]); return; }
			const kind = this.advKind(this.advField(r.f));
			if (kind === "check") { out.push([r.f, "=", String(r.v) === "0" ? 0 : 1]); return; }
			if (r.v === "" || r.v == null) return;
			out.push([r.f, r.op, r.v]);
		});
		return out;
	}

	mountAdvControls() {
		if (!this.ls.advOpen) return;
		const self = this;
		this.$content.find("[data-ldl-advlnk]").each(function () {
			const i = parseInt($(this).attr("data-ldl-advlnk"), 10);
			const r = self.ls.advDraft[i];
			const df = self.advField(r.f);
			if (!df) return;
			const ctl = frappe.ui.form.make_control({
				df: { fieldtype: "Link", options: df.options, fieldname: "ldl_adv_" + i, onchange() { r.v = ctl.get_value() || ""; } },
				parent: $(this), render_input: true,
			});
			ctl.refresh();
			if (r.v) ctl.set_input(r.v);
			ctl.$input.attr("placeholder", df.label);
		});
	}

	openAdv() {
		frappe.model.with_doctype("Lead", () => {
			this.ls.advOpen = true;
			this.ls.savedOpen = false;
			this.ls.advDraft = this.advDraftFromApplied();
			if (!this.ls.advDraft.length) this.ls.advDraft = [{ f: "", op: "=", v: "", v2: "" }];
			this.renderList();
		});
	}

	/* remember filters + tab between refreshes (per user, this browser) */
	lastKey() { return "ldl_last_filters_" + ((frappe.session && frappe.session.user) || ""); }

	restoreLast() {
		try {
			const s = JSON.parse(localStorage.getItem(this.lastKey()) || "null");
			if (s && typeof s === "object") {
				if (s.filters && typeof s.filters === "object") this.ls.filters = s.filters;
				if (s.tab) this.ls.tab = s.tab;
			}
		} catch (e) { /* ignore */ }
	}

	saveLast() {
		try { localStorage.setItem(this.lastKey(), JSON.stringify({ tab: this.ls.tab, filters: this.ls.filters })); } catch (e) { /* ignore */ }
	}


	savedFilters() {
		try { return JSON.parse(localStorage.getItem(LDL_SAVED_KEY) || "[]"); } catch (e) { return []; }
	}

	renderList() {
		const ls = this.ls, k = ls.kpis || {}, c = ls.counts || {}, f = ls.filters, e = (v) => this.esc(v);
		const pill = (key, label, opts) => {
			const cur = (opts.find((o) => o[0] === (f[key] || "")) || ["", "Any"])[1];
			return `<label class="ldl-fpill ${f[key] ? "on" : ""}"><span>${label}</span>${f[key] ? `<b>${e(cur)}</b>` : ""}<em>▾</em>
				<select data-ldl-f="${key}">${opts.map((o) => `<option value="${e(o[0])}" ${(f[key] || "") === o[0] ? "selected" : ""}>${e(o[1])}</option>`).join("")}</select></label>`;
		};
		const rows = ls.rows.map((r) => {
			const closed = r.tab === "Converted" || r.tab === "Lost";
			const di = this.dueInfo(r.next_follow_up, closed);
			let fu;
			if (r.tab === "Converted") fu = `<b>${r.opportunity ? "→ " + e(r.opportunity) : "Converted"}</b><span class="ok">converted</span>`;
			else if (r.tab === "Lost") fu = `<b>—</b><span class="mut">lost</span>`;
			else fu = r.next_follow_up ? `<b>${this.dm(r.next_follow_up)}${r.next_follow_up_text ? " · " + e(r.next_follow_up_text) : ""}</b><span class="${di.cls}">${di.txt}</span>` : `<b>—</b><span class="mut">not planned</span>`;
			return `<tr data-ldl-open="${e(r.name)}">
				<td class="ck"><span class="ldl-ck" data-ldl-ck="${e(r.name)}"></span></td>
				<td><a class="id">${e(r.name)}</a></td>
				<td><span class="nm"><span class="av ${this.avCls(r.company_name)}">${this.initials(r.company_name)}</span><span><b>${e(r.company_name)}</b><span>${e([r.customer ? "Existing customer" : r.lead_name, r.city].filter(Boolean).join(" · "))}</span></span></span></td>
				<td class="int">${e(r.interested_in || "—")}${r.business_requirement ? `<span class="sub">from ${e(r.business_requirement)}</span>` : ""}</td>
				<td class="src"><b>${e(r.source || "—")}</b><span>${e(r.source_ref || "")}</span></td>
				<td><span class="ldl-st ${LDL_TAB_CLS[r.tab] || "s-new"}">${e(r.tab === "Qualified" ? "Qualified" : r.status === "Lead" || r.status === "Open" ? "New" : r.tab)}</span></td>
				${ls.has.temperature ? `<td>${this.tempHtml(r.temperature)}</td>` : ""}
				${ls.has.expected_value ? `<td class="r val">${r.expected_value ? this.inr(r.expected_value) : "—"}</td>` : ""}
				<td class="fu">${fu}</td>
				<td><span class="ow"><i>${this.initials(r.owner_name)}</i>${e(r.owner_name || "—")}</span></td>
			</tr>`;
		}).join("");
		const saved = this.savedFilters();
		const fcount = Object.keys(f).filter((x) => f[x]).length;
		const html = `
			<div class="ldl-head">
				<span class="ldl-h1">Leads</span><span class="ldl-mut">${c.All || 0} lead${c.All === 1 ? "" : "s"}</span>
				<span class="sp"></span>
				<button class="ldl-btn" data-ldl-desk>Open in Desk</button>
				<button class="ldl-btn primary" data-ldl-new>＋ New Lead</button>
			</div>
			<div class="ldl-kpis">
				<div class="k1"><b>${k.open || 0}</b><span>Open leads</span><i>${k.added_month || 0} added this month</i></div>
				${ls.has.expected_value ? `<div class="k2"><b>${this.lakh(k.expected || 0)}</b><span>Expected value</span><i>from open leads</i></div>` : ""}
				<div class="k3" data-ldl-kpi="overdue"><b>${k.due || 0}</b><span>Follow-ups due</span><i>${k.overdue || 0} overdue</i></div>
				<div class="k4"><b>${k.converted_month || 0}</b><span>Converted this month</span><i>to opportunities</i></div>
				<div class="k5"><b>${k.conv_rate || 0}%</b><span>Conversion rate</span><i>last 90 days</i></div>
			</div>
			<div class="ldl-card">
				<div class="ldl-tabs">${LDL_TABS.map((t) => `<button class="${ls.tab === t ? "on" : ""}" data-ldl-tab="${t}">${t} <i>${c[t] || 0}</i></button>`).join("")}</div>
				<div class="ldl-tb">
					<span class="ldl-srch"><span>⌕</span><input type="text" data-ldl-q placeholder="Search company, person, phone, ID…" value="${e(f.q || "")}"></span>
					${pill("source", "Source", [["", "Any"]].concat((ls.sources || []).map((x) => [x, x])))}
					${pill("owner", "Owner", [["", "Anyone"]].concat((ls.owners || []).map((o) => [o.user, o.name])))}
					${pill("follow_up", "Follow-up", LDL_FU)}
					${ls.has.temperature ? pill("temperature", "Temp.", [["", "Any"]].concat((ls.temperatures || []).map((t) => [t, t]))) : ""}
					<span class="vr"></span>
					<span class="ldl-adv-wrap">
						<button class="ldl-btn sm ldl-advbtn ${(f.adv || []).length ? "on" : ""}" data-ldl-advbtn><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M7 12h10M10 18h4"></path></svg>filter${(f.adv || []).length ? ` <i>${f.adv.length}</i>` : ""}<em>▾</em></button>
						${ls.advOpen ? this.advPanelHtml() : ""}
					</span>
					<span class="ldl-saved">
						<button class="ldl-btn sm" data-ldl-savedbtn>🔖 Saved filters${saved.length ? ` (${saved.length})` : ""} ▾</button>
						${this.ls.savedOpen ? `<span class="menu">
							${saved.map((s, i) => `<span class="it"><a href="#" data-ldl-saved="${i}">${e(s.name)}</a><a href="#" class="x" data-ldl-savedx="${i}">×</a></span>`).join("") || `<span class="none">No saved filters yet</span>`}
							<a href="#" class="save" data-ldl-savecur>＋ Save current filters</a>
						</span>` : ""}
					</span>
					${fcount ? `<button class="ldl-btn sm ghost" data-ldl-clear>✕ Clear</button>` : ""}
					<span class="sp"></span><span class="ldl-mut">${ls.total} result${ls.total === 1 ? "" : "s"}</span>
				</div>
				<div class="ldl-tw"><table class="ldl-table">
					<thead><tr><th class="ck"></th><th>ID</th><th>Lead / company</th><th>Interested in</th><th>Source</th><th>Status</th>${ls.has.temperature ? "<th>Temp.</th>" : ""}${ls.has.expected_value ? `<th class="r">Exp. value</th>` : ""}<th>Next follow-up</th><th>Owner</th></tr></thead>
					<tbody>${rows || `<tr><td colspan="10" class="empty">No leads here. ${ls.tab === "All" && !fcount ? `<a href="#" data-ldl-new>Create the first lead</a>` : "Try another tab or clear the filters."}</td></tr>`}</tbody>
				</table></div>
				<div class="ldl-ft">
					${[20, 100, 500, 1000].map((n) => `<button class="ldl-ps ${ls.page_len === n ? "on" : ""}" data-ldl-ps="${n}">${n}</button>`).join("")}
					<span class="ldl-mut">Showing ${ls.rows.length ? 1 : 0}–${ls.rows.length} of ${ls.total}</span>
					<span class="sp"></span>
					${ls.rows.length < ls.total ? `<button class="ldl-btn" data-ldl-more>Load more</button>` : ""}
				</div>
			</div>`;
		this.$content.find("#ldl-list-view").html(html);
		this.mountAdvControls();
	}

	/* ===================================================================
	   NEW LEAD (3-step wizard)
	   =================================================================== */
	initNew() {
		// the page can be loaded twice for one visit (page show + router change): keep the BR / lines from the first call
		let ro = frappe.route_options;
		frappe.route_options = null;
		if (ro && (ro.br || ro.business_requirement)) this._newRo = { ro, at: Date.now() };
		else if (this._newRo && Date.now() - this._newRo.at < 3000) ro = this._newRo.ro;
		else this._newRo = null;
		ro = ro || {};
		const br = ro.br || ro.business_requirement || "";
		const brLines = ro.br_lines || null;
		const token = (this._newToken = (this._newToken || 0) + 1);
		this.call("get_new_context", { br, lines: brLines ? JSON.stringify(brLines) : "" }, (ctx) => {
			if (token !== this._newToken) return; // a newer load of this form is on its way
			const b = (ctx && ctx.br) || {};
			const tomorrow = frappe.datetime.add_days(frappe.datetime.get_today(), 1);
			this.nf = {
				ctx, step: 1,
				party: b.name ? b.party_type : "Existing customer",
				customer: b.customer || "", company_name: b.company_name || "",
				contacts: [], contact: b.contact || "",
				lead_name: b.contact_name || "", mobile: b.mobile || "", email: b.email || "",
				designation: b.designation || "", city: b.city || "", state: b.state || "",
				interested_in: b.interested_in || "", expected_value: b.expected_value || "",
				source: (ctx.sources || []).includes(b.source) ? b.source : "", source_ref: b.source_ref || "",
				industry: "", temperature: ctx.default_temperature || "",
				owner: b.owner || "", owner_touched: false, transfer: false, transfer_opps: false,
				csel: b.contact ? [b.contact] : [],
				next_follow_up: tomorrow, follow_up_type: (ctx.follow_types || [])[0] || "", note: "",
				business_requirement: b.name || "",
				br_lines: b.line_ids || [],
			};
			if (this.nf.customer) this.loadCustomer(this.nf.customer, true);
			this.renderNew();
		});
	}

	loadCustomer(customer, keepContact) {
		if (!customer) return;
		this.call("get_customer_info", { customer }, (m) => {
			const n = this.nf; if (!n || !m) return;
			n.company_name = m.customer_name || n.company_name;
			n.contacts = m.contacts || [];
			n.cust = m;
			n.cq = ""; n.cdept = ""; n.newc = null; n.cpick = false;
			n.transfer = false; n.transfer_opps = false;
			if (!n.owner_touched) n.owner = m.account_manager_active ? m.account_manager : "";
			if (!n.city) n.city = m.city || "";
			if (!n.state) n.state = m.state || "";
			if (!n.industry && m.industry) n.industry = m.industry;
			["territory", "country", "website", "customer_group"].forEach((k) => { if (!n[k] && m[k]) n[k] = m[k]; });
			// contact from the Business Requirement: fill its phone/email/designation from the customer's contacts
			const fromBr = n.contact && n.contacts.find((x) => x.contact === n.contact);
			if (fromBr) {
				n.mobile = n.mobile || fromBr.mobile; n.email = n.email || fromBr.email;
				n.designation = n.designation || fromBr.designation;
				n.lead_name = n.lead_name || fromBr.name;
			} else if (!keepContact || !n.lead_name) {
				const c = n.contacts.find((x) => x.primary) || n.contacts[0];
				if (c) this.pickContact(c, true);
			}
			this.renderNew();
		}, false);
	}

	pickContact(c, silent) {
		const n = this.nf;
		n.contact = c.contact; n.lead_name = c.name; n.mobile = c.mobile || n.mobile; n.email = c.email || n.email;
		n.csel = n.csel || [];
		if (!n.csel.includes(c.contact)) n.csel.unshift(c.contact);
		n.designation = c.designation || n.designation;
		if (!silent) this.renderNew();
	}

	newStepOk(step) {
		const n = this.nf;
		if (step === 1) {
			if (n.party === "Existing customer" && !n.customer) return "Pick the customer";
			if (!(n.company_name || "").trim()) return "Enter the company name";
			if (n.party === "Existing customer" && n.cust && !n.contact) return "Pick the contact person, or add one";
			if (!(n.lead_name || "").trim()) return "Enter the contact person";
			if (!(n.mobile || "").trim()) return "Enter the mobile number";
		}
		if (step === 2 && !(n.interested_in || "").trim()) return "Tell us what they are interested in";
		if (step === 3 && !n.next_follow_up) return "Pick the next follow-up date";
		return "";
	}

	renderNew() {
		const n = this.nf; if (!n) return;
		const e = (v) => this.esc(v), ctx = n.ctx || {}, b = ctx.br, has = ctx.has || {};
		const steps = [["Who", "Company & contact"], ["Interest", "Need, value, source"], ["Follow-up", "Owner & next step"]];
		const inp = (k, label, ph, req, type) => `<label class="ldl-l"><span>${label}${req ? " <i>*</i>" : ""}</span><input type="${type || "text"}" data-ldl-nf="${k}" value="${e(n[k])}" placeholder="${e(ph || "")}"></label>`;
		let body = "";
		if (n.step === 1) {
			body = `
				<b class="ldl-h2">Company &amp; contact</b>
				<div class="ldl-choice">
					${["Existing customer", "New company"].map((p) => `<button class="${n.party === p ? "on" : ""}" data-ldl-party="${p}"><b>${p}</b><span>${p === "Existing customer" ? "Pick from your customers" : "Not a customer yet — creates the customer, contact and lead"}</span></button>`).join("")}
				</div>
				${n.party === "Existing customer"
					? `<label class="ldl-l"><span>Customer <i>*</i></span><div class="ldl-ctl" id="ldl-cust-ctl"></div></label>
						${n.cust ? this.custCardHtml(n.cust) : n.customer ? `<div class="ldl-mut">Loading customer details…</div>` : ""}
						${n.cust ? this.contactBlockHtml() : ""}
						${n.cust && n.contact ? this.contactMissingHtml(inp) : ""}`
					: `${inp("company_name", "Company name", "e.g. Orbit Textiles Pvt Ltd", true)}
						<div class="ldl-f3">${inp("lead_name", "Contact person", "Full name", true)}${inp("mobile", "Mobile", "10-digit mobile", true, "tel")}${inp("email", "Email", "name@company.com", false, "email")}</div>
						<div class="ldl-f3">${inp("designation", "Designation", "e.g. IT Head")}${inp("city", "City", "")}${inp("state", "State", "")}</div>`}`;
		} else if (n.step === 2) {
			body = `
				<b class="ldl-h2">Interest</b>
				<label class="ldl-l"><span>What are they interested in? <i>*</i></span><textarea rows="2" data-ldl-nf="interested_in" placeholder="e.g. Firewall for 200 users, 3-year support">${e(n.interested_in)}</textarea></label>
				<div class="ldl-f3">
					${has.expected_value ? inp("expected_value", "Expected value ₹", "e.g. 250000", false, "number") : ""}
					<label class="ldl-l"><span>Source</span><select data-ldl-nf="source"><option value="">—</option>${(ctx.sources || []).map((s) => `<option ${n.source === s ? "selected" : ""}>${e(s)}</option>`).join("")}</select></label>
					<label class="ldl-l"><span>Industry</span><select data-ldl-nf="industry"><option value="">—</option>${(ctx.industries || []).map((s) => `<option ${n.industry === s ? "selected" : ""}>${e(s)}</option>`).join("")}</select></label>
				</div>
				${has.temperature ? `<div class="ldl-l"><span>How warm is it?</span><div class="ldl-seg">${(ctx.temperatures || []).map((t) => `<button class="${n.temperature === t ? "on" : ""} t-${e(t.toLowerCase().replace(/[^a-z0-9]+/g, "-"))}" data-ldl-temp="${e(t)}">${e(t)}</button>`).join("")}</div></div>` : ""}`;
		} else {
			body = `
				<b class="ldl-h2">Follow-up</b>
				${this.assignHtml()}
				<div class="ldl-f3">
					${inp("next_follow_up", "Next follow-up", "", true, "date")}
					<label class="ldl-l"><span>Follow-up type</span><select data-ldl-nf="follow_up_type">${(ctx.follow_types || []).map((t) => `<option ${n.follow_up_type === t ? "selected" : ""}>${e(t)}</option>`).join("")}</select></label>
				</div>
				<label class="ldl-l"><span>Note</span><textarea rows="2" data-ldl-nf="note" placeholder="e.g. Share pricing for 2 options, call after Friday">${e(n.note)}</textarea></label>`;
		}
		const sum = [["Company", n.company_name], ["Contact", n.lead_name], ["Interest", n.interested_in], has.expected_value ? ["Value", n.expected_value ? this.inr(n.expected_value) : ""] : null, ["From", n.business_requirement], n.party === "Existing customer" && (n.csel || []).length > 1 ? ["Contacts", (n.csel || []).length + " selected"] : null, ["Created by", ctx.me_name || ctx.me], ["Assigned to", n.owner ? (((ctx.owners || []).find((o) => o.user === n.owner) || {}).name || (n.cust && n.cust.account_manager === n.owner ? n.cust.account_manager_name : n.owner)) : "Me (" + (ctx.me_name || ctx.me) + ")"], n.transfer ? ["Transfer", "Account moves to the assignee"] : null, ["Follow-up", n.next_follow_up ? this.dm(n.next_follow_up) + " · " + n.follow_up_type : ""]].filter(Boolean);
		const html = `
			<div class="ldl-crumb"><a href="#" data-ldl-back>‹ Leads</a> › <b>New Lead</b></div>
			<div class="ldl-grid">
				<div class="ldl-col">
					<div class="ldl-card ldl-pad ldl-row"><span class="ldl-big">＋</span><span><b class="ldl-h1 s">New lead</b><span class="ldl-mut">Customer is interested but not sure yet — track follow-ups until they confirm</span></span><span class="sp"></span><span class="ldl-mut">Step <b>${n.step}</b> of 3</span></div>
					<div class="ldl-card ldl-wz">${steps.map((s, i) => `<button class="${n.step === i + 1 ? "on" : ""} ${n.step > i + 1 ? "done" : ""}" data-ldl-step="${i + 1}"><i>${n.step > i + 1 ? "✓" : i + 1}</i><span><b>${s[0]}</b><span>${s[1]}</span></span></button>`).join("")}</div>
					${b ? `<div class="ldl-from">🔗 <span>Creating from <b>${e(b.name)}</b> · ${e(b.company_name)} · ${b.lines} requirement${b.lines === 1 ? "" : "s"} will be linked${(b.line_ids || []).length ? " (" + e(b.line_ids.join(", ")) + ")" : ""}</span></div>` : ""}
					<div class="ldl-card ldl-pad ldl-form">${body}</div>
					<div class="ldl-card ldl-pad ldl-row">
						<span class="ldl-mut">${n.step === 1 ? "Required: company and contact with mobile" : n.step === 2 ? "Required: what they are interested in" : "Required: next follow-up date"}</span>
						<span class="sp"></span>
						${n.step > 1 ? `<button class="ldl-btn" data-ldl-prev>‹ Back</button>` : `<button class="ldl-btn" data-ldl-back>Cancel</button>`}
						${n.step < 3 ? `<button class="ldl-btn primary" data-ldl-next>Next ›</button>` : `<button class="ldl-btn green" data-ldl-create ${n.saving ? "disabled" : ""}>${n.saving ? "Creating…" : "Create lead"}</button>`}
					</div>
				</div>
				<div class="ldl-col">
					<div class="ldl-card ldl-pad"><b class="ldl-h3">Summary</b>${sum.map((s) => `<div class="ldl-kv"><span>${s[0]}</span><b>${e(s[1] || "—")}</b></div>`).join("")}</div>
					<div class="ldl-card ldl-pad ldl-info"><b>What happens next</b><p>The lead shows on the Leads list with its follow-up date and a to-do for the owner. When the customer confirms, use <b>Convert to Opportunity</b>${b ? " — the requirement moves to \"Opportunity created\"" : ""}.</p></div>
				</div>
			</div>`;
		this.$content.find("#ldl-new-view").html(html);
		this.mountCustomerControl();
	}

	/* Created by (always you) + Assign to (optional; existing customer → account owner) + transfer when the owner is inactive */
	assignHtml() {
		const n = this.nf, ctx = n.ctx || {}, e = (v) => this.esc(v);
		const c = n.party === "Existing customer" ? n.cust : null;
		const opts = (ctx.owners || []).slice();
		if (c && c.account_manager && c.account_manager_active && !opts.some((o) => o.user === c.account_manager)) opts.unshift({ user: c.account_manager, name: c.account_manager_name });
		if (n.owner && !opts.some((o) => o.user === n.owner)) opts.unshift({ user: n.owner, name: n.owner });
		const inactive = c && c.account_manager && !c.account_manager_active;
		const hint = n.party !== "Existing customer"
			? "New company: the customer, its contact and this lead are all created and assigned to this person. Empty = you."
			: c && c.account_manager_active ? `Default is the account owner, <b>${e(c.account_manager_name)}</b>. Empty = keep it with you.`
			: c && !c.account_manager ? "This customer has no account owner. Empty = keep it with you." : "";
		return `
			<div class="ldl-f2">
				<label class="ldl-l"><span>Created by</span><div class="ldl-ro"><i>${this.initials(ctx.me_name || ctx.me)}</i>${e(ctx.me_name || ctx.me)} <small>(you)</small></div></label>
				<label class="ldl-l"><span>Assign to <small class="ldl-mut">optional</small></span><select data-ldl-nf="owner"><option value="">— Keep with me —</option>${opts.map((o) => `<option value="${e(o.user)}" ${n.owner === o.user ? "selected" : ""}>${e(o.name)}${c && o.user === c.account_manager ? " · account owner" : ""}</option>`).join("")}</select></label>
			</div>
			${hint ? `<div class="ldl-mut sm" style="margin:-4px 0 10px">${hint}</div>` : ""}
			${inactive ? `<div class="ldl-xfer">
				<b>⚠ ${e(c.account_manager_name)} — the account owner — is inactive</b>
				<span class="ldl-mut sm">${n.owner ? "" : "Pick the new sales person in Assign to. "}You can move the whole account to them.</span>
				${n.owner ? `<label><input type="checkbox" data-ldl-nfc="transfer" ${n.transfer ? "checked" : ""}> Transfer the account to <b>${e((opts.find((o) => o.user === n.owner) || {}).name || n.owner)}</b> <span class="ldl-mut sm">— customer${c.open_leads ? ` and its ${c.open_leads} open lead${c.open_leads === 1 ? "" : "s"}` : ""} move to them</span></label>
				${n.transfer && c.open_opportunities ? `<label class="sub"><input type="checkbox" data-ldl-nfc="transfer_opps" ${n.transfer_opps ? "checked" : ""}> Also move ${c.open_opportunities} open opportunit${c.open_opportunities === 1 ? "y" : "ies"}</label>` : ""}` : ""}
			</div>` : ""}`;
	}

	custCardHtml(c) {
		const e = (v) => this.esc(v);
		const addr1 = c.address || "—";
		const addr2 = [c.city, c.state, c.pincode].filter(Boolean).join(", ");
		const cell = (cap, main, sub, extra) => `<div><span class="k">${cap}</span><b title="${e(main)}">${e(main || "—")}</b>${sub ? `<small title="${e(sub)}">${e(sub)}</small>` : ""}${extra || ""}</div>`;
		return `<div class="ldl-cstrip">
			${cell("Address", addr1, addr2)}
			${cell("GSTIN", c.gstin, c.industry)}
			${cell("Territory · group", c.territory, c.customer_group)}
			${cell("Activity", c.website || (c.open_opportunities ? "" : "No website"), "", c.open_opportunities ? `<em class="opp">${c.open_opportunities} open opportunit${c.open_opportunities === 1 ? "y" : "ies"}</em>` : "")}
		</div>`;
	}

	// the contact card already shows mobile / email / designation; ask only for what the contact is missing
	contactMissingHtml(inp) {
		const n = this.nf;
		const c = (n.contacts || []).find((x) => x.contact === n.contact) || {};
		const miss = [];
		if (!c.mobile) miss.push(inp("mobile", "Mobile", "This contact has no mobile — enter it", true, "tel"));
		if (!c.email) miss.push(inp("email", "Email", "This contact has no email", false, "email"));
		return miss.length ? `<div class="ldl-f3">${miss.join("")}</div>` : "";
	}

	contactBlockHtml() {
		const n = this.nf, e = (v) => this.esc(v);
		const cs = n.contacts || [];
		const head = `<span>Contacts <i>*</i> <small class="ldl-mut">· pick one or more · ${cs.length} on this customer</small></span>`;
		const sel = cs.find((c) => c.contact === n.contact);
		const addForm = n.newc ? `
			<div class="ldl-newc">
				<b class="t">New contact for ${e(n.company_name)}</b>
				<div class="ldl-f4">
					<label class="ldl-l"><span>Full name <i>*</i></span><input type="text" data-ldl-nc="name" value="${e(n.newc.name)}" placeholder="e.g. Ravi Kumar"></label>
					<label class="ldl-l"><span>Mobile <i>*</i></span><input type="tel" data-ldl-nc="mobile" value="${e(n.newc.mobile)}" placeholder="10-digit mobile"></label>
					<label class="ldl-l"><span>Email</span><input type="email" data-ldl-nc="email" value="${e(n.newc.email)}" placeholder="name@company.com"></label>
					<label class="ldl-l"><span>Designation</span><input type="text" data-ldl-nc="designation" value="${e(n.newc.designation)}" placeholder="e.g. IT Head"></label>
				</div>
				<div class="acts"><span class="ldl-mut">Saved as a Contact on this customer, so it shows next time too.</span><span class="sp"></span>
					<button class="ldl-btn sm" data-ldl-ncx>Cancel</button><button class="ldl-btn sm primary" data-ldl-ncsave ${n.newc.saving ? "disabled" : ""}>${n.newc.saving ? "Saving…" : "Save &amp; select"}</button></div>
			</div>` : "";

		// folded: the selected contacts as chips (★ = main contact) + Add / change + New contact
		const picked = (n.csel || []).map((id) => cs.find((c) => c.contact === id)).filter(Boolean);
		if (sel && picked.length && !n.cpick) {
			return `<div class="ldl-l">${head}
				<div class="ldl-cchips">
					${picked.map((c) => `<span class="ldl-cchip ${c.contact === n.contact ? "main" : ""}">
						<button class="st" data-ldl-cmain="${e(c.contact)}" title="${c.contact === n.contact ? "Main contact" : "Make main contact"}">${c.contact === n.contact ? "★" : "☆"}</button>
						<b>${e(c.name)}</b><small>${e(c.designation || c.department || c.mobile || "")}</small>
						<button class="x" data-ldl-cx="${e(c.contact)}" title="Remove">✕</button>
					</span>`).join("")}
					${cs.length > picked.length ? `<button class="ldl-btn sm ghost" data-ldl-cpick>＋ Add / change ▾</button>` : ""}
					${n.newc ? "" : `<button class="ldl-btn sm" data-ldl-newc>＋ New contact</button>`}
				</div>
				<div class="ldl-mut sm">★ main contact — the lead's name, mobile and email come from them. ${e([sel.mobile, sel.email].filter(Boolean).join(" · "))}</div>
				${addForm}
			</div>`;
		}

		// list: search + department filters + rows
		const q = (n.cq || "").toLowerCase();
		const dept = (c) => (c.department || c.designation || "").trim();
		const deptKey = (c) => dept(c).toLowerCase().includes("purch") ? "Purchase" : dept(c).toLowerCase().match(/\bit\b|it |system|admin|network/) ? "IT" : (dept(c) || "Other");
		const groups = {};
		cs.forEach((c) => { const k = deptKey(c); groups[k] = (groups[k] || 0) + 1; });
		const gkeys = Object.keys(groups).sort((a, b) => groups[b] - groups[a]).slice(0, 4);
		const rows = cs.filter((c) => (!n.cdept || deptKey(c) === n.cdept) &&
			(!q || [c.name, c.mobile, c.email, c.designation, c.department].some((x) => (x || "").toLowerCase().includes(q))));
		return `<div class="ldl-l">${head}
			${cs.length ? `<div class="ldl-clist">
				<div class="sr"><span>⌕</span><input type="text" data-ldl-cq placeholder="Search name, phone, email, department…" value="${e(n.cq || "")}">
					<span class="f"><button class="${!n.cdept ? "on" : ""}" data-ldl-cdept="">All ${cs.length}</button>${gkeys.length > 1 ? gkeys.map((k) => `<button class="${n.cdept === k ? "on" : ""}" data-ldl-cdept="${e(k)}">${e(k)} ${groups[k]}</button>`).join("") : ""}</span></div>
				<div class="rw h"><span></span><span>NAME</span><span>DESIGNATION</span><span>MOBILE</span><span>EMAIL</span></div>
				<div class="bd">${rows.map((c) => `<div class="rw ${(n.csel || []).includes(c.contact) ? "on" : ""}" data-ldl-contact="${e(c.contact)}"><span class="rd ck">${(n.csel || []).includes(c.contact) ? "✓" : ""}</span><span class="nm"><b>${e(c.name)}</b>${n.contact === c.contact ? `<em class="pri">★ Main</em>` : c.primary ? `<em class="pri">Primary</em>` : ""}</span><span class="m">${e(c.designation || c.department || "—")}</span><span class="m">${e(c.mobile || "—")}</span><span class="m">${e(c.email || "—")}</span></div>`).join("") || `<div class="none">No contact matches “${e(n.cq || n.cdept)}”.</div>`}</div>
				<div class="ft"><span class="ldl-mut">${(n.csel || []).length} selected · ${rows.length} of ${cs.length} · tick one or more</span><span class="sp"></span>${sel ? `<a href="#" data-ldl-cpickx>Done</a>` : ""}${n.newc ? "" : `<a href="#" data-ldl-newc>＋ Add contact</a>`}</div>
			</div>` : `<div class="ldl-cnone"><span class="ldl-mut">No contacts on this customer yet.</span>${n.newc ? "" : `<button class="ldl-btn sm" data-ldl-newc>＋ Add contact</button>`}</div>`}
			${addForm}
		</div>`;
	}

	mountCustomerControl() {
		const n = this.nf;
		const $w = this.$content.find("#ldl-cust-ctl");
		if (!$w.length) return;
		const ctl = frappe.ui.form.make_control({
			parent: $w,
			df: {
				fieldtype: "Link", options: "Customer", fieldname: "ldl_customer", placeholder: "Search customer…",
				onchange: () => {
					const v = ctl.get_value();
					if (v === n.customer) return;
					n.customer = v || ""; n.contacts = []; n.contact = ""; n.cust = null;
					Object.assign(n, { territory: "", country: "", website: "", customer_group: "", city: "", state: "", industry: "", lead_name: "", mobile: "", email: "", designation: "" });
					if (v) this.loadCustomer(v, false); else this.renderNew();
				},
			},
			render_input: true,
		});
		ctl.set_input(n.customer || "");
		$w.find("input").attr("autocomplete", "off");
	}

	/* ===================================================================
	   DETAIL
	   =================================================================== */
	loadDetail(name) {
		this.call("get_lead_detail", { name }, (d) => {
			if (!d) return;
			this.dv = { name, d };
			this.renderDetail();
		}, false);
	}

	setDetail(d) { if (this.dv && d) { this.dv.d = d; this.renderDetail(); } }

	renderDetail() {
		const d = this.dv.d, e = (v) => this.esc(v);
		const closed = d.tab === "Converted" || d.tab === "Lost";
		const nf = d.next_follow_up;
		const di = nf ? this.dueInfo(nf.date, false) : null;
		const tag = (t, cls) => `<span class="ldl-tag ${cls}">${e(t)}</span>`;
		const tl = d.timeline.map((x) => {
			const cls = x.kind === "followup" ? (x.done ? "d" : x.cancelled ? "x" : x.overdue ? "o" : "p") : "d";
			const when = x.date ? this.dm(x.date) : "";
			return `<div class="ldl-ti ${cls}">
				${x.kind === "followup" && !x.done && !x.cancelled && !closed ? `<button class="dot" data-ldl-done="${e(x.todo)}" title="Mark done"></button>` : `<span class="dot"></span>`}
				<b>${e(x.title)}${x.kind === "followup" && x.overdue ? tag("Overdue", "s-l") : ""}${x.kind === "followup" && !x.done && !x.overdue && !x.cancelled ? tag("Planned", "s-new") : ""}${x.cancelled ? tag("Cancelled", "grey") : ""}</b>
				<span>${e([x.kind === "followup" && !x.done ? (when ? "Due " + when : "") : when, x.by].filter(Boolean).join(" · "))}</span>
			</div>`;
		}).join("");
		const reqs = d.requirements.map((r) => `<div class="ldl-req"><b>${e(r.line_id)} · ${e(r.need)}</b><span>${e(r.details || "")}${r.advised ? `${r.details ? " · " : ""}advised: <em>${e(r.advised.item)}</em> · ${this.inr(r.advised.rate)}${r.advised.supplier ? " (" + e(r.advised.supplier) + ")" : ""}` : ""}</span></div>`).join("");
		const chk = (ok, t) => `<div class="ldl-chk"><i class="${ok ? "y" : ""}">${ok ? "✓" : ""}</i>${t}</div>`;
		const quals = ["Unqualified", "In Process", "Qualified"];
		const html = `
			<div class="ldl-head">
				<span class="ldl-crumb"><a href="#" data-ldl-back>‹ Leads</a> › <b>${e(d.name)}</b></span>
				<span class="sp"></span>
				${!closed ? `<button class="ldl-btn" data-ldl-lost>Mark lost</button>
				<button class="ldl-btn green" data-ldl-convert>Convert to Opportunity ›</button>` : `<button class="ldl-btn" data-ldl-desk-doc>Open in Desk</button>`}
			</div>
			<div class="ldl-card ldl-hd">
				<span class="ldl-big ${this.avCls(d.company_name)}">${this.initials(d.company_name)}</span>
				<span class="mid">
					${tag(d.tab === "New" ? "New" : d.tab, LDL_TAB_CLS[d.tab] || "s-new")}${tag(d.existing ? "Existing customer" : "New company", "grey")}${d.temperature ? tag(d.temperature, "t-" + d.temperature.toLowerCase()) : ""}
					<div class="ldl-h1 s">${e(d.company_name)}</div>
					<span class="ldl-mut">${e(d.name)}${d.interested_in ? " · " + e(d.interested_in) : ""}${d.source ? " · Source: " + e(d.source) + (d.source_ref ? " " + e(d.source_ref) : "") : ""}${d.business_requirement ? ` · from <a href="/app/business-requirements/${encodeURIComponent(d.business_requirement)}" data-ldl-br="${e(d.business_requirement)}">${e(d.business_requirement)}</a>` : ""}</span>
				</span>
				<span class="rt">
					${d.tab === "Converted" ? `<span class="ldl-mut">Converted to</span><div class="ok">${d.opportunity ? e(d.opportunity) : "Opportunity"}</div>`
						: d.tab === "Lost" ? `<span class="ldl-mut">Status</span><div class="od">Lost</div>`
						: nf ? `<span class="ldl-mut">Next follow-up</span><div class="${di.cls}">${this.dm(nf.date)} · ${di.txt}</div><span class="ldl-mut">${e(nf.title)}</span>`
						: `<span class="ldl-mut">Next follow-up</span><div class="od">Not planned</div><a href="#" data-ldl-fu>＋ Plan one</a>`}
				</span>
			</div>
			${this.ownHtml(d, closed)}
			<div class="ldl-mini">
				<div><b>${d.expected_value ? this.inr(d.expected_value) : "—"}</b><span>Expected value</span></div>
				<div><b>${d.age_days} day${d.age_days === 1 ? "" : "s"}</b><span>Lead age · created ${this.dm(d.creation)}</span></div>
				<div><b>${d.activities + (d.acts || []).length}</b><span>Activities &amp; follow-ups</span></div>
				<div><b>${(d.brs || []).length}</b><span>Business requirement${(d.brs || []).length === 1 ? "" : "s"}</span></div>
			</div>
			<div class="ldl-grid">
				<div class="ldl-col">
					${d.requirements.length || d.interested_in ? `<div class="ldl-card ldl-pad"><div class="ldl-sh"><b class="ldl-h3">Requirements</b>${d.business_requirement ? `<span class="ldl-mut">from ${e(d.business_requirement)}</span><span class="sp"></span><a href="#" data-ldl-br="${e(d.business_requirement)}">Open BR ↗</a>` : ""}</div>
						${reqs || `<div class="ldl-req"><b>${e(d.interested_in)}</b></div>`}</div>` : ""}
					${this.dtabsHtml(d, closed, tl)}
				</div>
				<div class="ldl-col">
					${!closed ? `<div class="ldl-card ldl-pad ldl-conv"><b class="ldl-h3">Ready to convert?</b>
						${chk(d.checks.company, "Customer / company known")}${chk(d.checks.contact, "Contact person with phone or email")}${chk(d.checks.requirement, "Requirement clear")}${chk(d.checks.prices, "Prices available")}${chk(d.checks.confirmed, "Customer confirmed interest")}
						<button class="ldl-btn green wide" data-ldl-convert>Convert to Opportunity ›</button>
						<span class="ldl-mut">Opens the New Opportunity form with customer, contact, requirements and accepted prices filled in.</span>
					</div>` : ""}
					${d.has.qualification_status ? `<div class="ldl-card ldl-pad"><b class="ldl-h3">Qualification</b><div class="ldl-qual">${quals.map((q) => `<button class="${d.qualification_status === q ? "on" : ""}" ${closed ? "disabled" : `data-ldl-qual="${q}"`}>${q === "In Process" ? "In process" : q}</button>`).join("")}</div>${d.tab !== "Converted" && d.tab !== "Lost" ? `<span class="ldl-mut">Qualified also marks the lead as Interested.</span>` : ""}</div>` : ""}
					<div class="ldl-card ldl-pad"><div class="ldl-sh"><b class="ldl-h3">Lead details</b><span class="sp"></span>${d.can_edit && !closed ? `<a href="#" data-ldl-edit>Edit</a>` : ""}</div>
						${[["Contact", [d.lead_name, d.designation].filter(Boolean).join(" · ")], ["Mobile", d.mobile], ["Email", d.email], ["City / State", [d.city, d.state].filter(Boolean).join(" · ")], ["Industry", d.industry], ["Territory", d.territory], ["Assigned to", d.owner_name], ["Created by", d.creator_name]].map((x) => `<div class="ldl-kv"><span>${x[0]}</span><b>${e(x[1] || "—")}</b></div>`).join("")}
					</div>
				</div>
			</div>`;
		this.$content.find("#ldl-detail-view").html(html);
	}

	/* ---------- detail: created by / assigned to + inline reassign ---------- */
	ownHtml(d, closed) {
		const e = (v) => this.esc(v), dv = this.dv, a = d.account || {};
		const ra = dv.ra;
		const opts = (d.owners || []).filter((o) => o.user !== d.owner);
		return `<div class="ldl-card ldl-own">
			<span class="who"><span class="k">Created by</span><i>${this.initials(d.creator_name)}</i><b>${e(d.creator_name || "—")}</b></span>
			<span class="who"><span class="k">Assigned to</span><i class="as">${this.initials(d.owner_name || "?")}</i><b>${e(d.owner_name || "Nobody")}</b></span>
			${a.customer ? `<span class="who"><span class="k">Account owner</span><b class="${a.account_manager && !a.account_manager_active ? "off" : ""}">${e(a.account_manager_name || "—")}${a.account_manager && !a.account_manager_active ? " · inactive" : ""}</b></span>` : ""}
			<span class="sp"></span>
			${d.can_edit && !closed && !ra ? `<button class="ldl-btn sm" data-ldl-ra>⇄ Reassign</button>` : ""}
			${ra ? `<div class="ldl-ra">
				<label class="ldl-l"><span>Assign to</span><select data-ldl-raf="to"><option value="">— Pick a sales person —</option>${opts.map((o) => `<option value="${e(o.user)}" ${ra.to === o.user ? "selected" : ""}>${e(o.name)}</option>`).join("")}</select></label>
				${a.customer && ra.to ? `<label class="ck"><input type="checkbox" data-ldl-rac="account" ${ra.account ? "checked" : ""}> Also make them the account owner of <b>${e(a.customer)}</b> <span class="ldl-mut sm">— customer${a.open_leads ? ` and ${a.open_leads} open lead${a.open_leads === 1 ? "" : "s"}` : ""} move to them${a.account_manager && !a.account_manager_active ? ` (${e(a.account_manager_name)} is inactive)` : ""}</span></label>
				${ra.account && a.open_opportunities ? `<label class="ck sub"><input type="checkbox" data-ldl-rac="opps" ${ra.opps ? "checked" : ""}> Also move ${a.open_opportunities} open opportunit${a.open_opportunities === 1 ? "y" : "ies"}</label>` : ""}` : ""}
				<div class="acts"><span class="ldl-mut sm">Open follow-ups move to the new person too.</span><span class="sp"></span><button class="ldl-btn sm" data-ldl-rax>Cancel</button><button class="ldl-btn sm primary" data-ldl-rago ${ra.saving ? "disabled" : ""}>${ra.saving ? "Saving…" : "Reassign"}</button></div>
			</div>` : ""}
		</div>`;
	}

	/* ---------- detail tabs: Activities / Business requirements / Contacts ---------- */
	dtabsHtml(d, closed, tlHtml) {
		const e = (v) => this.esc(v), dv = this.dv;
		const tab = dv.tab || "act";
		const acts = d.acts || [];
		const tabs = [["act", "Activities", acts.length + (d.timeline || []).filter((x) => ["note", "comment", "followup", "created"].includes(x.kind)).length], ["br", "Business requirements", (d.brs || []).length], ["con", "Contacts", (d.lead_contacts || []).length]];
		let body = "";
		if (tab === "act") body = this.actTabHtml(d, closed, tlHtml);
		else if (tab === "br") body = this.brTabHtml(d, closed);
		else body = this.conTabHtml(d, closed);
		return `<div class="ldl-card ldl-dt">
			<div class="ldl-dtabs">${tabs.map((t) => `<button class="${tab === t[0] ? "on" : ""}" data-ldl-dtab="${t[0]}">${t[1]} <i>${t[2]}</i></button>`).join("")}</div>
			<div class="ldl-pad">${body}</div>
		</div>`;
	}

	actTabHtml(d, closed) {
		const e = (v) => this.esc(v), dv = this.dv;
		const today = frappe.datetime.get_today();
		const K = {
			activity: ["Activity", "#7c3aed"], note: ["Notes", "#4f46e5"], call: ["Calls", "#059669"],
			meeting: ["Appointments", "#c2410c"], task: ["Tasks", "#be123c"], comment: ["Comments", "#475569"],
		};
		const ONE = { note: "Note", call: "Call", meeting: "Appointment", task: "Task", comment: "Comment", system: "Lead" };
		const ICON = { note: "☰", call: "☎", meeting: "▣", task: "☑", comment: "✎", system: "★" };
		// one list from Call List / Appointment / Task + notes, comments and follow-ups
		const items = [];
		(d.acts || []).forEach((a) => items.push({
			k: a.kind, title: a.title, text: a.text, when: a.date, by: a.by,
			status: a.done ? (a.status || "Completed") : a.overdue ? "Overdue" : (a.status || "Open"), done: a.done, overdue: a.overdue,
			doneBtn: !a.done && !closed && d.can_edit ? `data-ldl-actdone="${e(a.kind)}|${e(a.name)}"` : "",
			open: `/app/${frappe.router.slug(a.doctype)}/${encodeURIComponent(a.name)}`,
		}));
		(d.timeline || []).forEach((x) => {
			if (x.kind === "note") items.push({ k: "note", title: "Note", text: x.title, when: x.date, by: x.by, status: "Completed", done: true });
			else if (x.kind === "comment") items.push({ k: "comment", title: "Comment", text: x.title, when: x.date, by: x.by, status: "", done: true });
			else if (x.kind === "followup") items.push({
				k: "task", tag: "Follow-up", title: x.title, text: "", when: x.date, by: x.by,
				status: x.done ? "Completed" : x.cancelled ? "Cancelled" : x.overdue ? "Overdue" : "Open", done: x.done || x.cancelled, overdue: x.overdue,
				doneBtn: !x.done && !x.cancelled && !closed ? `data-ldl-done="${e(x.todo)}"` : "",
			});
			else if (x.kind === "created") items.push({ k: "system", title: x.title, text: "", when: x.date, by: x.by, status: "", done: true });
		});
		const cnt = (k) => k === "activity" ? items.length : items.filter((i) => i.k === k).length;
		const tab = dv.afl || "activity";
		const shown = items.filter((i) => tab === "activity" || i.k === tab).sort((a, b) => String(b.when || "").localeCompare(String(a.when || "")));
		const upcoming = items.filter((i) => !i.done && String(i.when || "").substr(0, 10) >= today).length;
		const doneN = items.filter((i) => i.done && i.k !== "system").length;

		// group by day
		const dayKey = (w) => String(w || "").substr(0, 10);
		const dayLbl = (k) => !k ? "No date" : k === today ? "Today" : k === frappe.datetime.add_days(today, -1) ? "Yesterday" : k === frappe.datetime.add_days(today, 1) ? "Tomorrow" : this.dm(k);
		const groups = [];
		shown.forEach((i) => { const k = dayKey(i.when); let g = groups.find((x) => x.k === k); if (!g) { g = { k, rows: [] }; groups.push(g); } g.rows.push(i); });
		const stCls = (s) => /complete|closed|done/i.test(s) ? "ok" : /overdue/i.test(s) ? "od" : /cancel/i.test(s) ? "cx" : "op";
		const card = (i) => {
			const c = K[i.k] ? K[i.k][1] : "#6b7280";
			const time = String(i.when || "").length > 10 ? String(i.when).substr(11, 5) : "";
			return `<div class="ldl-av2-row">
				<span class="ic" style="color:${c};background:${c}14">${ICON[i.k] || "•"}</span>
				<div class="ldl-av2-card">
					<div class="top">
						<b>${e(i.title)}</b>
						<span class="ty" style="color:${c};background:${c}14">${e(i.tag || ONE[i.k] || "")}</span>
						${i.status ? `<span class="st ${stCls(i.status)}">${e(i.status)}</span>` : ""}
						${i.open ? `<a href="${i.open}" target="_blank" class="ed" title="Open / edit">✎</a>` : ""}
						${i.doneBtn ? `<button class="dn" ${i.doneBtn} title="Mark done">✓ Done</button>` : ""}
						<span class="sp"></span>
						<span class="meta">${e([time || (i.when ? this.dm(i.when) : ""), i.by].filter(Boolean).join(" · "))}</span>
					</div>
					<div class="bt"><div class="tx">${e(i.text || "")}</div>${i.by ? `<span class="who" title="${e(i.by)}">${this.initials(i.by)}</span>` : ""}</div>
				</div>
			</div>`;
		};
		const addMap = { activity: "note", note: "note", call: "call", meeting: "meeting", task: "task", comment: "comment" };
		const addLbl = { note: "Add note", call: "Log call", meeting: "Add appointment", task: "Add task", comment: "Add comment" };
		const addK = addMap[tab];
		const kinds = d.act_kinds || [];
		const canAdd = !closed && d.can_edit && (["note", "comment"].includes(addK) || kinds.includes(addK));
		const f = dv.af;
		return `
			<div class="ldl-av2-hd"><b>Activity</b><span class="ldl-mut">${upcoming} upcoming · ${doneN} done</span></div>
			<div class="ldl-av2-pills">${Object.keys(K).filter((k) => !["call", "meeting", "task"].includes(k) || kinds.includes(k) || cnt(k)).map((k) => `<button class="${tab === k ? "on" : ""}" data-ldl-afl="${k}"><i style="background:${K[k][1]}"></i>${K[k][0]}<em>${cnt(k)}</em></button>`).join("")}</div>
			<div class="ldl-av2-add">${tab === "task" && !closed ? `<button class="ldl-av2-btn ghost" data-ldl-fu>＋ Follow-up</button>` : ""}${canAdd && !f ? `<button class="ldl-av2-btn" data-ldl-afnew="${addK}">＋ ${addLbl[addK]}</button>` : ""}</div>
			${f ? this.actFormHtml(d, f) : ""}
			${groups.map((g) => `<div class="ldl-av2-day"><b>${e(dayLbl(g.k))}</b><span class="ln"></span><span class="ldl-mut sm">${g.rows.length} item${g.rows.length === 1 ? "" : "s"}</span></div>${g.rows.map(card).join("")}`).join("")
				|| `<div class="ldl-mut" style="padding:14px 0">Nothing here yet.</div>`}`;
	}

	actFormHtml(d, f) {
		const e = (v) => this.esc(v);
		if (f.kind === "note" || f.kind === "comment") {
			return `<div class="ldl-af">
				<b class="t">${f.kind === "note" ? "Add a note" : "Add a comment"}</b>
				<textarea rows="3" data-ldl-af="text" placeholder="${f.kind === "note" ? "What happened? e.g. Spoke to Rakesh, wants 2 options" : "Write a comment for your team"}">${e(f.text || "")}</textarea>
				<div class="acts"><span class="sp"></span><button class="ldl-btn sm" data-ldl-afx>Cancel</button><button class="ldl-btn sm primary" data-ldl-afgo ${f.saving ? "disabled" : ""}>${f.saving ? "Saving…" : "Save"}</button></div>
			</div>`;
		}
		return `<div class="ldl-af">
			<b class="t">${f.kind === "call" ? "Log a call" : f.kind === "meeting" ? "Add an appointment" : "Add a task"}</b>
			<div class="ldl-af-g">
				<label class="ldl-l w2"><span>Subject <i>*</i></span><input type="text" data-ldl-af="title" value="${e(f.title)}" placeholder="${f.kind === "call" ? "e.g. Called Rakesh about pricing" : f.kind === "meeting" ? "e.g. Demo at customer site" : "e.g. Send proposal"}"></label>
				<label class="ldl-l"><span>${f.kind === "task" ? "Due" : "Date"}</span><input type="date" data-ldl-af="date" value="${e(f.date)}"></label>
				${f.kind === "meeting" ? `<label class="ldl-l"><span>Time</span><input type="time" data-ldl-af="time" value="${e(f.time || "")}"></label>` : ""}
				${f.kind !== "call" ? `<label class="ldl-l"><span>${f.kind === "meeting" ? "With" : "Assign to"}</span><select data-ldl-af="user">${(d.owners || []).concat((d.owners || []).some((o) => o.user === f.user) ? [] : [{ user: f.user, name: d.owner_name || f.user }]).map((o) => `<option value="${e(o.user)}" ${f.user === o.user ? "selected" : ""}>${e(o.name)}</option>`).join("")}</select></label>` : ""}
			</div>
			<label class="ldl-l"><span>${f.kind === "call" ? "What was discussed" : "Details"}</span><textarea rows="2" data-ldl-af="text">${e(f.text || "")}</textarea></label>
			<div class="acts">${f.kind === "call" ? `<label class="ck"><input type="checkbox" data-ldl-afd ${f.done ? "checked" : ""}> Call already done</label>` : ""}<span class="sp"></span>
				<button class="ldl-btn sm" data-ldl-afx>Cancel</button><button class="ldl-btn sm primary" data-ldl-afgo ${f.saving ? "disabled" : ""}>${f.saving ? "Saving…" : "Save"}</button></div>
		</div>`;
	}


	brTabHtml(d, closed) {
		const e = (v) => this.esc(v);
		const rows = (d.brs || []).map((b) => `<div class="ldl-brr">
			<span class="tx"><a href="#" data-ldl-br="${e(b.name)}">${e(b.name)}</a> <span class="ldl-tag grey">${e(b.status || "New")}</span>
				<span class="ldl-mut sm">${b.lines.length} of ${b.total} requirement${b.total === 1 ? "" : "s"} on this lead · ${this.dm(b.creation)}</span></span>
			<span class="ln">${b.lines.map((l) => `<span><b>${e(String(l.id).replace(/^L/, ""))}</b> ${e(l.need)}</span>`).join("") || `<span class="ldl-mut sm">No requirement lines linked</span>`}</span>
		</div>`).join("");
		return `<div class="ldl-sh"><span class="ldl-mut">Requirements captured for this lead</span><span class="sp"></span>${!closed ? `<button class="ldl-btn sm primary" data-ldl-newbr>＋ New business requirement</button>` : ""}</div>
			${rows || `<div class="ldl-mut" style="padding:8px 0">No business requirement yet.</div>`}`;
	}

	conTabHtml(d, closed) {
		const e = (v) => this.esc(v), dv = this.dv;
		const cs = d.lead_contacts || [];
		const linked = new Set(cs.map((c) => c.contact));
		const pick = dv.cadd;
		const rows = cs.map((c) => `<div class="ldl-conr">
			<span class="av">${this.initials(c.name)}</span>
			<span class="tx"><b>${e(c.name)}${c.main ? ` <em class="pri">★ Main</em>` : ""}</b><span>${e([c.designation, c.mobile, c.email].filter(Boolean).join(" · ") || "no phone or email")}</span></span>
			${!closed && d.can_edit ? (dv.cdel === c.contact
				? `<span class="ldl-delask">Remove from this lead? <button class="ldl-btn sm red" data-ldl-cunlink="${e(c.contact)}">Yes</button><button class="ldl-btn sm" data-ldl-cdelno>No</button></span>`
				: `<button class="ldl-btn sm ghost" data-ldl-cdel="${e(c.contact)}" title="Remove from lead">✕</button>`) : ""}
		</div>`).join("");
		const picker = pick ? `<div class="ldl-cpk">
			${pick.loading ? `<span class="ldl-mut">Loading ${e(d.customer)} contacts…</span>` : (pick.rows || []).filter((c) => !linked.has(c.contact)).map((c) => `<div class="r"><span class="tx"><b>${e(c.name)}</b><span>${e([c.designation, c.mobile, c.email].filter(Boolean).join(" · "))}</span></span><button class="ldl-btn sm" data-ldl-clink="${e(c.contact)}">＋ Add</button></div>`).join("") || `<span class="ldl-mut">All of ${e(d.customer)}'s contacts are already on this lead.</span>`}
			<div class="ft"><span class="sp"></span><a href="#" data-ldl-cpkx>Done</a></div>
		</div>` : "";
		return `<div class="ldl-sh"><span class="ldl-mut">People at ${e(d.company_name)} on this lead</span><span class="sp"></span>${!closed && d.can_edit && d.customer && !pick ? `<button class="ldl-btn sm" data-ldl-cadd>＋ Add contact</button>` : ""}</div>
			${rows || `<div class="ldl-mut" style="padding:8px 0">No contacts linked yet.</div>`}${picker}`;
	}


	followupDialog() {
		const d = this.dv.d;
		const dlg = new frappe.ui.Dialog({
			title: __("Add follow-up"),
			fields: [
				{ fieldname: "date", label: __("Date"), fieldtype: "Date", reqd: 1, default: frappe.datetime.add_days(frappe.datetime.get_today(), 1) },
				{ fieldname: "ftype", label: __("Type"), fieldtype: "Select", options: (d.follow_types || []).join("\n"), default: (d.follow_types || [])[0] },
				{ fieldname: "note", label: __("What to do"), fieldtype: "Small Text" },
				{ fieldname: "owner", label: __("Owner"), fieldtype: "Link", options: "User", default: d.owner || frappe.session.user },
			],
			primary_action_label: __("Add"),
			primary_action: (v) => { dlg.hide(); this.call("add_followup", Object.assign({ name: d.name }, v), (m) => { this.setDetail(m); frappe.show_alert({ message: __("Follow-up added"), indicator: "green" }); }); },
		});
		dlg.show();
	}

	editDialog() {
		const d = this.dv.d;
		const fields = [
			{ fieldname: "company_name", label: __("Company"), fieldtype: "Data", default: d.company_name },
			{ fieldname: "lead_name", label: __("Contact person"), fieldtype: "Data", default: d.lead_name },
			{ fieldname: "designation", label: __("Designation"), fieldtype: "Data", default: d.designation },
			{ fieldname: "mobile", label: __("Mobile"), fieldtype: "Data", default: d.mobile },
			{ fieldname: "email", label: __("Email"), fieldtype: "Data", options: "Email", default: d.email },
			{ fieldtype: "Column Break" },
			{ fieldname: "city", label: __("City"), fieldtype: "Data", default: d.city },
			{ fieldname: "state", label: __("State"), fieldtype: "Data", default: d.state },
			{ fieldname: "industry", label: __("Industry"), fieldtype: "Link", options: "Industry Type", default: d.industry },
			{ fieldname: "owner", label: __("Owner"), fieldtype: "Link", options: "User", default: d.owner },
			{ fieldtype: "Section Break" },
			{ fieldname: "interested_in", label: __("Interested in"), fieldtype: "Small Text", default: d.interested_in },
		];
		if (d.has.expected_value) fields.push({ fieldname: "expected_value", label: __("Expected value"), fieldtype: "Currency", default: d.expected_value });
		if (d.has.temperature) fields.push({ fieldname: "temperature", label: __("How warm"), fieldtype: "Select", options: (d.temperatures || []).join("\n"), default: d.temperature || d.default_temperature });
		const dlg = new frappe.ui.Dialog({
			title: __("Edit lead"), size: "large", fields,
			primary_action_label: __("Save"),
			primary_action: (v) => { dlg.hide(); this.call("update_lead", { name: d.name, data: JSON.stringify(v) }, (m) => { this.setDetail(m); frappe.show_alert({ message: __("Saved"), indicator: "green" }); }); },
		});
		dlg.show();
	}

	convert() {
		const d = this.dv.d;
		const go = () => this.call("get_convert_context", { name: d.name }, (ctx) => {
			if (!ctx) return;
			frappe.route_options = Object.assign({ from_lead: d.name }, ctx);
			frappe.set_route(...LDL_OPP_NEW_ROUTE);
		});
		if (!d.checks.confirmed) {
			frappe.confirm(__("The customer hasn't confirmed interest yet (qualification is not Qualified). Convert anyway?"), go);
		} else go();
	}

	/* ===================================================================
	   EVENTS
	   =================================================================== */
	bindEvents() {
		const self = this;
		const $c = this.$content;
		$c.off(".ldl");

		// ---- list
		$c.on("click.ldl", "[data-ldl-new]", (e) => { e.preventDefault(); frappe.set_route("lead-list", "new"); });
		$c.on("click.ldl", "[data-ldl-desk]", (e) => { e.preventDefault(); frappe.set_route("List", "Lead"); });
		$c.on("click.ldl", "[data-ldl-tab]", function (e) { e.preventDefault(); self.ls.tab = $(this).attr("data-ldl-tab"); self.loadList(); });
		$c.on("click.ldl", "[data-ldl-kpi=overdue]", () => { self.ls.filters.follow_up = "overdue"; self.ls.tab = "All"; self.loadList(); });
		$c.on("change.ldl", "[data-ldl-f]", function () { self.ls.filters[$(this).attr("data-ldl-f")] = $(this).val(); self.loadList(); });
		$c.on("input.ldl", "[data-ldl-q]", function () {
			self.ls.filters.q = $(this).val();
			clearTimeout(self.qTimer);
			self.qTimer = setTimeout(() => {
				self.loadList();
				setTimeout(() => { const $i = $c.find("[data-ldl-q]"); const n = ($i.val() || "").length; $i.trigger("focus"); if ($i[0]) $i[0].setSelectionRange(n, n); }, 60);
			}, 350);
		});
		$c.on("click.ldl", "[data-ldl-clear]", (e) => { e.preventDefault(); self.ls.filters = {}; self.ls.advOpen = false; self.loadList(); });
		// ---- advanced filter
		$c.on("click.ldl", "[data-ldl-advbtn]", (e) => {
			e.preventDefault(); e.stopPropagation();
			if (self.ls.advOpen) { self.ls.advOpen = false; self.renderList(); } else self.openAdv();
		});
		$c.on("change.ldl", "[data-ldl-advf]", function () {
			const r = self.ls.advDraft[parseInt($(this).attr("data-ldl-advf"), 10)];
			r.f = $(this).val(); r.v = ""; r.v2 = "";
			r.op = self.advOps(self.advKind(self.advField(r.f)))[0][0];
			self.renderList();
		});
		$c.on("change.ldl", "[data-ldl-advop]", function () {
			const r = self.ls.advDraft[parseInt($(this).attr("data-ldl-advop"), 10)];
			const was = r.op;
			r.op = $(this).val();
			if (r.op === "is" || was === "is" || r.op === "between" || was === "between") { r.v = r.op === "is" ? "set" : ""; r.v2 = ""; }
			self.renderList();
		});
		$c.on("input.ldl change.ldl", "[data-ldl-advv]", function () { self.ls.advDraft[parseInt($(this).attr("data-ldl-advv"), 10)].v = $(this).val(); });
		$c.on("input.ldl change.ldl", "[data-ldl-advv2]", function () { self.ls.advDraft[parseInt($(this).attr("data-ldl-advv2"), 10)].v2 = $(this).val(); });
		$c.on("keydown.ldl", ".ldl-adv-pop input", (e) => { if (e.key === "Enter") { e.preventDefault(); $c.find("[data-ldl-advapply]").trigger("click"); } });
		$c.on("click.ldl", "[data-ldl-advx]", function (e) {
			e.preventDefault();
			self.ls.advDraft.splice(parseInt($(this).attr("data-ldl-advx"), 10), 1);
			self.renderList();
		});
		$c.on("click.ldl", "[data-ldl-advadd]", (e) => {
			e.preventDefault();
			self.ls.advDraft.push({ f: "", op: "=", v: "", v2: "" });
			self.renderList();
		});
		$c.on("click.ldl", "[data-ldl-advclear]", (e) => {
			e.preventDefault();
			self.ls.advDraft = [{ f: "", op: "=", v: "", v2: "" }];
			delete self.ls.filters.adv;
			self.ls.advOpen = false;
			self.loadList();
		});
		$c.on("click.ldl", "[data-ldl-advcancel]", (e) => { e.preventDefault(); self.ls.advOpen = false; self.renderList(); });
		$c.on("click.ldl", "[data-ldl-advapply]", (e) => {
			e.preventDefault();
			const adv = self.advCollect();
			if (adv.length) self.ls.filters.adv = adv; else delete self.ls.filters.adv;
			self.ls.advOpen = false;
			self.loadList();
		});
		$c.on("click.ldl", "[data-ldl-advsave]", (e) => {
			e.preventDefault();
			const adv = self.advCollect();
			if (!adv.length) { frappe.show_alert({ message: __("Add at least one condition first"), indicator: "orange" }); return; }
			frappe.prompt({ fieldname: "name", fieldtype: "Data", label: "Filter name", reqd: 1 }, (v) => {
				const filters = Object.assign({}, self.ls.filters, { adv });
				const all = self.savedFilters();
				all.push({ name: v.name, tab: self.ls.tab, filters });
				try { localStorage.setItem(LDL_SAVED_KEY, JSON.stringify(all)); } catch (x) { /* ignore */ }
				self.ls.filters = filters;
				self.ls.advOpen = false;
				self.loadList();
				frappe.show_alert({ message: __("Filter saved"), indicator: "green" });
			}, __("Save as Filter"));
		});
		// click outside closes the panel
		$(document).off("mousedown.ldladv").on("mousedown.ldladv", (e) => {
			if (!self.ls.advOpen) return;
			const $t = $(e.target);
			if ($t.closest(".ldl-adv-wrap, .awesomplete, .modal, .datepicker, .frappe-control ul").length) return;
			self.ls.advOpen = false;
			self.renderList();
		});
		$c.on("click.ldl", "[data-ldl-ps]", function (e) { e.preventDefault(); self.ls.page_len = parseInt($(this).attr("data-ldl-ps"), 10); self.loadList(); });
		$c.on("click.ldl", "[data-ldl-more]", (e) => { e.preventDefault(); self.ls.start += self.ls.page_len; self.loadList(true); });
		$c.on("click.ldl", "[data-ldl-open]", function (e) {
			if ($(e.target).closest("[data-ldl-ck]").length) return;
			frappe.set_route("lead-list", $(this).attr("data-ldl-open"));
		});
		$c.on("click.ldl", "[data-ldl-ck]", function (e) { e.stopPropagation(); $(this).toggleClass("on"); });
		$c.on("click.ldl", "[data-ldl-savedbtn]", (e) => { e.preventDefault(); self.ls.savedOpen = !self.ls.savedOpen; self.renderList(); });
		$c.on("click.ldl", "[data-ldl-saved]", function (e) {
			e.preventDefault();
			const s = self.savedFilters()[parseInt($(this).attr("data-ldl-saved"), 10)];
			if (!s) return;
			self.ls.filters = Object.assign({}, s.filters); self.ls.tab = s.tab || "All"; self.ls.savedOpen = false; self.loadList();
		});
		$c.on("click.ldl", "[data-ldl-savedx]", function (e) {
			e.preventDefault();
			const all = self.savedFilters(); all.splice(parseInt($(this).attr("data-ldl-savedx"), 10), 1);
			try { localStorage.setItem(LDL_SAVED_KEY, JSON.stringify(all)); } catch (x) { /* ignore */ }
			self.renderList();
		});
		$c.on("click.ldl", "[data-ldl-savecur]", (e) => {
			e.preventDefault();
			frappe.prompt({ fieldname: "name", label: __("Name"), fieldtype: "Data", reqd: 1 }, (v) => {
				const all = self.savedFilters();
				all.push({ name: v.name, tab: self.ls.tab, filters: Object.assign({}, self.ls.filters) });
				try { localStorage.setItem(LDL_SAVED_KEY, JSON.stringify(all)); } catch (x) { /* ignore */ }
				self.ls.savedOpen = false; self.renderList();
			}, __("Save current filters"));
		});

		// ---- new
		$c.on("click.ldl", "[data-ldl-back]", (e) => { e.preventDefault(); frappe.set_route("lead-list"); });
		$c.on("click.ldl", "[data-ldl-party]", function (e) {
			e.preventDefault();
			const n = self.nf; if (!n) return;
			n.party = $(this).attr("data-ldl-party");
			if (n.party === "New company") { n.customer = ""; n.contacts = []; n.contact = ""; }
			self.renderNew();
		});
		$c.on("click.ldl", "[data-ldl-contact]", function (e) {
			e.preventDefault();
			const n = self.nf; if (!n) return;
			const id = $(this).attr("data-ldl-contact");
			const c = n.contacts.find((x) => x.contact === id); if (!c) return;
			n.csel = n.csel || [];
			if (n.csel.includes(id)) {
				n.csel = n.csel.filter((x) => x !== id);
				if (n.contact === id) {
					const nx = n.contacts.find((x) => x.contact === n.csel[0]);
					n.mobile = ""; n.email = ""; n.designation = "";
					if (nx) self.pickContact(nx, true); else { n.contact = ""; n.lead_name = ""; }
				}
			} else {
				n.csel.push(id);
				if (!n.contact) { n.mobile = ""; n.email = ""; n.designation = ""; self.pickContact(c, true); }
			}
			self.renderNew();
		});
		$c.on("click.ldl", "[data-ldl-cmain]", function (e) {
			e.preventDefault(); e.stopPropagation();
			const n = self.nf; if (!n) return;
			const c = n.contacts.find((x) => x.contact === $(this).attr("data-ldl-cmain")); if (!c || n.contact === c.contact) return;
			n.mobile = ""; n.email = ""; n.designation = "";
			self.pickContact(c);
		});
		$c.on("click.ldl", "[data-ldl-cx]", function (e) {
			e.preventDefault(); e.stopPropagation();
			const n = self.nf; if (!n) return;
			const id = $(this).attr("data-ldl-cx");
			n.csel = (n.csel || []).filter((x) => x !== id);
			if (n.contact === id) {
				const nx = n.contacts.find((x) => x.contact === n.csel[0]);
				n.mobile = ""; n.email = ""; n.designation = "";
				if (nx) self.pickContact(nx, true); else { n.contact = ""; n.lead_name = ""; n.cpick = true; }
			}
			self.renderNew();
		});
		$c.on("change.ldl", "[data-ldl-nfc]", function () {
			const n = self.nf; if (!n) return;
			n[$(this).attr("data-ldl-nfc")] = $(this).is(":checked");
			if (!n.transfer) n.transfer_opps = false;
			self.renderNew();
		});
		$c.on("click.ldl", "[data-ldl-cpick]", (e) => { e.preventDefault(); if (!self.nf) return; self.nf.cpick = true; self.renderNew(); setTimeout(() => self.$content.find("[data-ldl-cq]").trigger("focus"), 30); });
		$c.on("click.ldl", "[data-ldl-cpickx]", (e) => { e.preventDefault(); if (!self.nf) return; self.nf.cpick = false; self.renderNew(); });
		$c.on("click.ldl", "[data-ldl-cdept]", function (e) { e.preventDefault(); if (!self.nf) return; self.nf.cdept = $(this).attr("data-ldl-cdept"); self.renderNew(); });
		$c.on("input.ldl", "[data-ldl-cq]", function () {
			const n = self.nf; if (!n) return;
			n.cq = $(this).val();
			clearTimeout(self.cqTimer);
			self.cqTimer = setTimeout(() => {
				self.renderNew();
				const $i = self.$content.find("[data-ldl-cq]"); const len = ($i.val() || "").length;
				$i.trigger("focus"); if ($i[0]) $i[0].setSelectionRange(len, len);
			}, 200);
		});
		$c.on("click.ldl", "[data-ldl-newc]", (e) => {
			e.preventDefault();
			const n = self.nf; if (!n) return;
			n.newc = { name: "", mobile: "", email: "", designation: "" };
			self.renderNew();
			setTimeout(() => self.$content.find('[data-ldl-nc="name"]').trigger("focus"), 30);
		});
		$c.on("input.ldl", "[data-ldl-nc]", function () { const n = self.nf; if (n && n.newc) n.newc[$(this).attr("data-ldl-nc")] = $(this).val(); });
		$c.on("click.ldl", "[data-ldl-ncx]", (e) => { e.preventDefault(); if (!self.nf) return; self.nf.newc = null; self.renderNew(); });
		$c.on("click.ldl", "[data-ldl-ncsave]", (e) => {
			e.preventDefault();
			const n = self.nf; if (!n || !n.newc) return;
			const v = n.newc;
			if (!(v.name || "").trim()) { frappe.show_alert({ message: __("Enter the contact's name"), indicator: "orange" }); return; }
			if (!(v.mobile || "").trim()) { frappe.show_alert({ message: __("Enter the mobile number"), indicator: "orange" }); return; }
			v.saving = true; self.renderNew();
			frappe.call({
				method: LDL_API + "add_customer_contact",
				args: { customer: n.customer, full_name: v.name, mobile: v.mobile, email: v.email || "", designation: v.designation || "" },
				callback: (r) => {
					const m = r.message; if (!m) return;
					n.contacts = m.contacts || n.contacts;
					n.newc = null; n.cpick = false; n.cq = ""; n.cdept = "";
					const c = n.contacts.find((x) => x.contact === m.contact);
					if (c && n.contact) { n.csel = (n.csel || []).concat(c.contact); self.renderNew(); }
					else if (c) { n.mobile = ""; n.email = ""; n.designation = ""; self.pickContact(c); }
					else self.renderNew();
					frappe.show_alert({ message: __("Contact added"), indicator: "green" });
				},
				error: () => { v.saving = false; self.renderNew(); },
			});
		});
		$c.on("input.ldl change.ldl", "[data-ldl-nf]", function () {
			const n = self.nf; if (!n) return;
			n[$(this).attr("data-ldl-nf")] = $(this).val();
			if ($(this).attr("data-ldl-nf") === "owner") { n.owner_touched = true; if (!n.owner) { n.transfer = false; n.transfer_opps = false; } }
			if ($(this).is("select") || $(this).attr("type") === "date") self.renderNew();
		});
		$c.on("click.ldl", "[data-ldl-temp]", function (e) { e.preventDefault(); if (!self.nf) return; self.nf.temperature = $(this).attr("data-ldl-temp"); self.renderNew(); });
		$c.on("click.ldl", "[data-ldl-step]", function (e) {
			e.preventDefault();
			const n = self.nf; if (!n) return;
			const to = parseInt($(this).attr("data-ldl-step"), 10);
			if (to > n.step) { for (let s = n.step; s < to; s++) { const err = self.newStepOk(s); if (err) { frappe.show_alert({ message: err, indicator: "orange" }); return; } } }
			n.step = to; self.renderNew();
		});
		$c.on("click.ldl", "[data-ldl-next]", (e) => {
			e.preventDefault();
			const n = self.nf; const err = self.newStepOk(n.step);
			if (err) { frappe.show_alert({ message: err, indicator: "orange" }); return; }
			n.step += 1; self.renderNew();
		});
		$c.on("click.ldl", "[data-ldl-prev]", (e) => { e.preventDefault(); self.nf.step -= 1; self.renderNew(); });
		$c.on("click.ldl", "[data-ldl-create]", (e) => {
			e.preventDefault();
			const n = self.nf;
			for (const s of [1, 2, 3]) { const err = self.newStepOk(s); if (err) { n.step = s; self.renderNew(); frappe.show_alert({ message: err, indicator: "orange" }); return; } }
			n.saving = true; self.renderNew();
			const data = {};
			["customer", "company_name", "lead_name", "mobile", "email", "designation", "city", "state", "interested_in", "expected_value",
				"source", "industry", "temperature", "owner", "next_follow_up", "follow_up_type", "note", "business_requirement", "br_lines",
				"territory", "country", "website", "customer_group"].forEach((k) => { data[k] = n[k]; });
			if (n.party !== "Existing customer") data.customer = "";
			else { data.contact = n.contact; data.contacts = n.csel || []; data.transfer = n.transfer ? 1 : 0; data.transfer_opps = n.transfer_opps ? 1 : 0; }
			frappe.call({
				method: LDL_API + "create_lead", args: { data: JSON.stringify(data) }, freeze: true,
				callback: (r) => { n.saving = false; if (r.message) { frappe.show_alert({ message: __("Lead {0} created", [r.message.name]), indicator: "green" }); self.nf = null; frappe.set_route("lead-list", r.message.name); } },
				error: () => { n.saving = false; self.renderNew(); },
			});
		});

		// ---- detail
		const dname = () => (self.dv && self.dv.d ? self.dv.d.name : null);
		$c.on("click.ldl", "[data-ldl-fu]", (e) => { e.preventDefault(); self.followupDialog(); });
		// ---- detail: tabs, activities, reassign, contacts, BR
		const ddo = (method, args, msg) => {
			self.call(method, Object.assign({ name: dname() }, args), (m) => {
				if (msg) frappe.show_alert({ message: msg, indicator: "green" });
				self.setDetail(m);
			});
		};
		$c.on("click.ldl", "[data-ldl-dtab]", function (e) { e.preventDefault(); if (!self.dv) return; self.dv.tab = $(this).attr("data-ldl-dtab"); self.renderDetail(); });
		$c.on("click.ldl", "[data-ldl-afl]", function (e) { e.preventDefault(); if (!self.dv) return; self.dv.afl = $(this).attr("data-ldl-afl"); self.renderDetail(); });
		$c.on("click.ldl", "[data-ldl-afnew]", function (e) {
			e.preventDefault(); if (!self.dv) return;
			const kind = $(this).attr("data-ldl-afnew"), d = self.dv.d;
			const today = frappe.datetime.get_today();
			self.dv.af = { kind, title: "", text: "", date: kind === "call" ? today : frappe.datetime.add_days(today, 1), time: "11:00", user: d.owner || frappe.session.user, done: kind === "call" };
			self.renderDetail();
			setTimeout(() => $c.find(kind === "note" || kind === "comment" ? '[data-ldl-af="text"]' : '[data-ldl-af="title"]').trigger("focus"), 30);
		});
		$c.on("input.ldl change.ldl", "[data-ldl-af]", function () { if (self.dv && self.dv.af) self.dv.af[$(this).attr("data-ldl-af")] = $(this).val(); });
		$c.on("change.ldl", "[data-ldl-afd]", function () { if (self.dv && self.dv.af) self.dv.af.done = $(this).is(":checked"); });
		$c.on("keydown.ldl", '[data-ldl-af="title"]', (e) => { if (e.key === "Enter") { e.preventDefault(); $c.find("[data-ldl-afgo]").trigger("click"); } });
		$c.on("click.ldl", "[data-ldl-afx]", (e) => { e.preventDefault(); if (!self.dv) return; self.dv.af = null; self.renderDetail(); });
		$c.on("click.ldl", "[data-ldl-afgo]", (e) => {
			e.preventDefault();
			const f = self.dv && self.dv.af; if (!f || f.saving) return;
			if (f.kind === "note" || f.kind === "comment") {
				if (!(f.text || "").trim()) { frappe.show_alert({ message: __("Write something first"), indicator: "orange" }); return; }
				f.saving = true; self.renderDetail();
				frappe.call({
					method: LDL_API + (f.kind === "note" ? "log_activity" : "add_lead_comment"),
					args: f.kind === "note" ? { name: dname(), note: f.text } : { name: dname(), text: f.text },
					callback: (r) => { if (!r.message) return; self.dv.af = null; self.setDetail(r.message); frappe.show_alert({ message: __("Saved"), indicator: "green" }); },
					error: () => { f.saving = false; self.renderDetail(); },
				});
				return;
			}
			if (!(f.title || "").trim()) { frappe.show_alert({ message: __("Write a subject"), indicator: "orange" }); return; }
			f.saving = true; self.renderDetail();
			frappe.call({
				method: LDL_API + "add_lead_activity",
				args: { name: dname(), kind: f.kind, data: JSON.stringify({ title: f.title, text: f.text, date: f.date, time: f.time, user: f.user, done: f.done ? 1 : 0 }) },
				callback: (r) => { if (!r.message) return; self.dv.af = null; self.setDetail(r.message); frappe.show_alert({ message: __("Saved"), indicator: "green" }); },
				error: () => { f.saving = false; self.renderDetail(); },
			});
		});
		$c.on("click.ldl", "[data-ldl-actdone]", function (e) {
			e.preventDefault();
			const [kind, docname] = $(this).attr("data-ldl-actdone").split("|");
			ddo("close_lead_activity", { kind, docname }, __("Marked done"));
		});
		// reassign
		$c.on("click.ldl", "[data-ldl-ra]", (e) => { e.preventDefault(); if (!self.dv) return; const a = self.dv.d.account || {}; self.dv.ra = { to: "", account: !!(a.account_manager && !a.account_manager_active), opps: false }; self.renderDetail(); });
		$c.on("change.ldl", "[data-ldl-raf]", function () { if (!self.dv || !self.dv.ra) return; self.dv.ra.to = $(this).val(); self.renderDetail(); });
		$c.on("change.ldl", "[data-ldl-rac]", function () { if (!self.dv || !self.dv.ra) return; self.dv.ra[$(this).attr("data-ldl-rac")] = $(this).is(":checked"); if (!self.dv.ra.account) self.dv.ra.opps = false; self.renderDetail(); });
		$c.on("click.ldl", "[data-ldl-rax]", (e) => { e.preventDefault(); if (!self.dv) return; self.dv.ra = null; self.renderDetail(); });
		$c.on("click.ldl", "[data-ldl-rago]", (e) => {
			e.preventDefault();
			const ra = self.dv && self.dv.ra; if (!ra || ra.saving) return;
			if (!ra.to) { frappe.show_alert({ message: __("Pick a sales person"), indicator: "orange" }); return; }
			ra.saving = true; self.renderDetail();
			frappe.call({
				method: LDL_API + "reassign_lead",
				args: { name: dname(), to_user: ra.to, account: ra.account ? 1 : 0, opps: ra.opps ? 1 : 0 },
				callback: (r) => { if (!r.message) return; self.dv.ra = null; self.setDetail(r.message); frappe.show_alert({ message: __("Reassigned"), indicator: "green" }); },
				error: () => { ra.saving = false; self.renderDetail(); },
			});
		});
		// contacts tab
		$c.on("click.ldl", "[data-ldl-cadd]", (e) => {
			e.preventDefault(); if (!self.dv) return;
			self.dv.cadd = { loading: true }; self.renderDetail();
			self.call("get_customer_contacts", { name: dname() }, (rows) => { if (!self.dv || !self.dv.cadd) return; self.dv.cadd = { rows: rows || [] }; self.renderDetail(); }, false);
		});
		$c.on("click.ldl", "[data-ldl-cpkx]", (e) => { e.preventDefault(); if (!self.dv) return; self.dv.cadd = null; self.renderDetail(); });
		$c.on("click.ldl", "[data-ldl-clink]", function (e) { e.preventDefault(); ddo("link_lead_contact", { contact: $(this).attr("data-ldl-clink") }, __("Contact added")); });
		$c.on("click.ldl", "[data-ldl-cdel]", function (e) { e.preventDefault(); if (!self.dv) return; self.dv.cdel = $(this).attr("data-ldl-cdel"); self.renderDetail(); });
		$c.on("click.ldl", "[data-ldl-cdelno]", (e) => { e.preventDefault(); if (!self.dv) return; self.dv.cdel = null; self.renderDetail(); });
		$c.on("click.ldl", "[data-ldl-cunlink]", function (e) { e.preventDefault(); self.dv.cdel = null; ddo("unlink_lead_contact", { contact: $(this).attr("data-ldl-cunlink") }, __("Contact removed")); });
		// new BR from this lead
		$c.on("click.ldl", "[data-ldl-newbr]", (e) => {
			e.preventDefault();
			const d = self.dv && self.dv.d; if (!d) return;
			frappe.route_options = { lead: d.name, customer: d.customer || "", company_name: d.company_name || "", party_type: d.customer ? "Existing customer" : "New customer", contact: ((d.lead_contacts || []).find((c) => c.main) || (d.lead_contacts || [])[0] || {}).contact || "" };
			frappe.set_route("business-requirements", "new");
		});

		$c.on("click.ldl", "[data-ldl-edit]", (e) => { e.preventDefault(); self.editDialog(); });
		$c.on("click.ldl", "[data-ldl-convert]", (e) => { e.preventDefault(); self.convert(); });
		$c.on("click.ldl", "[data-ldl-desk-doc]", (e) => { e.preventDefault(); frappe.set_route("Form", "Lead", dname()); });
		$c.on("click.ldl", "[data-ldl-br]", function (e) { e.preventDefault(); frappe.set_route("business-requirements", $(this).attr("data-ldl-br")); });
		$c.on("click.ldl", "[data-ldl-propen]", function (e) { e.preventDefault(); frappe.set_route("price-requests", $(this).attr("data-ldl-propen")); });
		$c.on("click.ldl", "[data-ldl-pr]", (e) => {
			e.preventDefault();
			const d = self.dv.d;
			frappe.route_options = d.business_requirement ? { ref_dt: "Business Requirement", ref: d.business_requirement } : { ref_dt: "Lead", ref: d.name };
			frappe.set_route("price-requests", "new");
		});
		$c.on("click.ldl", "[data-ldl-qual]", function (e) {
			e.preventDefault();
			self.call("update_lead", { name: dname(), data: JSON.stringify({ qualification_status: $(this).attr("data-ldl-qual") }) }, (m) => self.setDetail(m));
		});
		const logIt = () => {
			const $i = $c.find("[data-ldl-quick]"); const v = ($i.val() || "").trim();
			if (!v) return;
			self.call("log_activity", { name: dname(), note: v }, (m) => { self.setDetail(m); frappe.show_alert({ message: __("Logged"), indicator: "green" }); });
		};
		$c.on("keydown.ldl", "[data-ldl-quick]", (e) => { if (e.key === "Enter") { e.preventDefault(); logIt(); } });
		$c.on("click.ldl", "[data-ldl-quickgo]", (e) => { e.preventDefault(); logIt(); });
		$c.on("click.ldl", "[data-ldl-log]", (e) => {
			e.preventDefault();
			const dlg = new frappe.ui.Dialog({
				title: __("Log activity"),
				fields: [
					{ fieldname: "note", label: __("What happened"), fieldtype: "Small Text", reqd: 1 },
					{ fieldname: "status", label: __("Lead status"), fieldtype: "Select", options: "\nReplied\nInterested", description: __("Optional — Replied = contacted, Interested = customer showed interest") },
				],
				primary_action_label: __("Log"),
				primary_action: (v) => { dlg.hide(); self.call("log_activity", { name: dname(), note: v.note, status: v.status || "" }, (m) => self.setDetail(m)); },
			});
			dlg.show();
		});
		$c.on("click.ldl", "[data-ldl-done]", function (e) {
			e.preventDefault();
			const todo = $(this).attr("data-ldl-done");
			const dlg = new frappe.ui.Dialog({
				title: __("Follow-up done"),
				fields: [
					{ fieldname: "outcome", label: __("Outcome"), fieldtype: "Small Text", description: __("e.g. Spoke to Rakesh, needs pricing for 2 options") },
					{ fieldname: "next", label: __("Plan the next follow-up"), fieldtype: "Check", default: 1 },
				],
				primary_action_label: __("Mark done"),
				primary_action: (v) => {
					dlg.hide();
					self.call("close_followup", { name: dname(), todo, outcome: v.outcome || "" }, (m) => { self.setDetail(m); if (v.next) self.followupDialog(); });
				},
			});
			dlg.show();
		});
		$c.on("click.ldl", "[data-ldl-lost]", (e) => {
			e.preventDefault();
			frappe.prompt({ fieldname: "reason", label: __("Why was it lost?"), fieldtype: "Small Text", reqd: 1 }, (v) => {
				self.call("mark_lost", { name: dname(), reason: v.reason }, (m) => self.setDetail(m));
			}, __("Mark lead lost"), __("Mark lost"));
		});
	}
}