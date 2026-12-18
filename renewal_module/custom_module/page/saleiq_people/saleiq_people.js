// renewal_module/custom_module/page/saleiq_people/saleiq_people.js

// Layout: saleiq_people.html · styles: saleiq_people.css · server: saleiq_people.py

// Works on existing Employee + Sales Person records. No new doctype.

const PPL_API = 'renewal_module.custom_module.page.saleiq_people.saleiq_people.';

frappe.provide("frappe.pages");

var current_people_page_wrapper = frappe.pages['people'] || frappe.pages['saleiq-people'];
if (current_people_page_wrapper) {
	frappe.pages['saleiq-people'] = frappe.pages['saleiq-people'] || current_people_page_wrapper;
	frappe.pages['people'] = frappe.pages['people'] || current_people_page_wrapper;
}

var on_page_load_people = function (wrapper) {
	frappe.saleiq_people_page = new SaleIQPeople(wrapper);
};

var on_page_show_people = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "saleiq-people");
	ensureSaleIQPeopleAssets();
	bindSaleIQPeopleModalCloseHandlers();
	bindSaleIQPeopleRouterHandler();

	// Map /app/people route to saleiq-people
	frappe.re_route = frappe.re_route || {};
	frappe.re_route["people"] = "saleiq-people";

	// Display /app/people in browser address bar
	if (window.history && window.history.replaceState) {
		if (window.location.pathname !== "/app/people") {
			window.history.replaceState(null, document.title, "/app/people");
		}
	}

	const ensureSupportLayoutLoaded = (cb) => {
		if (typeof loadSupportLayout === "function") return cb();
		frappe.require(["/assets/renewal_module/js/issue_themes/support_layout2.js"], () => {
			setTimeout(cb, 10);
		});
		frappe.require(["/assets/renewal_module/css/issue_themes/support_theme2.css"]);
	};

	ensureSupportLayoutLoaded(() => {
		loadSupportLayout(pageWrapper, () => {
			if (!frappe.saleiq_people_page || frappe.saleiq_people_page.wrapper !== pageWrapper) {
				frappe.saleiq_people_page = new SaleIQPeople(pageWrapper);
			}
			frappe.saleiq_people_page.render();
			frappe.saleiq_people_page.updateUrlRoute();
		});
	});
};

['saleiq-people', 'people'].forEach(function (pageName) {
	if (frappe.pages[pageName]) {
		frappe.pages[pageName].on_page_load = on_page_load_people;
		frappe.pages[pageName].on_page_show = on_page_show_people;
	}
});

function ensureSaleIQPeopleAssets() {
	if (!document.querySelector('link[data-saleiq-people-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
		link.setAttribute("data-saleiq-people-fonts", "1");
		link.media = "print";
		link.onload = function () { this.media = "all"; };
		document.head.appendChild(link);
	}
}

let saleiqPeopleModalCloseHandlersBound = false;
function bindSaleIQPeopleModalCloseHandlers() {
	if (saleiqPeopleModalCloseHandlersBound) return;
	saleiqPeopleModalCloseHandlersBound = true;

	$(document).on("click", ".ppl-modal-bg", function (e) {
		if ($(e.target).hasClass("ppl-modal-bg") && frappe.saleiq_people_page) {
			frappe.saleiq_people_page.closeForm();
		}
	});

	document.addEventListener("keydown", function (event) {
		if (event.key === "Escape" && frappe.saleiq_people_page && frappe.saleiq_people_page.mode !== "view") {
			frappe.saleiq_people_page.closeForm();
		}
	}, true);
}

let saleiqPeopleRouterBound = false;
function bindSaleIQPeopleRouterHandler() {
	if (saleiqPeopleRouterBound) return;
	saleiqPeopleRouterBound = true;
	if (frappe.router && frappe.router.on) {
		frappe.router.on("change", () => {
			const route = frappe.get_route();
			const isMatch = route && (
				route[0] === "saleiq-people" || (route[0] === "app" && route[1] === "saleiq-people") ||
				route[0] === "people" || (route[0] === "app" && route[1] === "people")
			);
			if (isMatch && frappe.saleiq_people_page) {
				frappe.saleiq_people_page.setActiveSidebar();
				frappe.saleiq_people_page.updateUrlRoute();
				frappe.saleiq_people_page.load();
			}
		});
	}
}

class SaleIQPeople {

	constructor(wrapper) {

		this.wrapper = wrapper;

		this.page = frappe.ui.make_app_page({ parent: wrapper, title: '', single_column: true });

		this.list = [];              // employees

		this.byId = {};

		this.desig = {};             // designation name -> {siq_category, siq_parent_designation, roles}

		this.opts = { designations: [], categories: [], companies: [], genders: [], default_company: null };

		this.sel = null;

		this.collapsed = {};

		this.filter = 'All';

		this.q = '';

		this.view = 'tree';

		this.mode = 'view';          // 'view' | 'change' | 'add'

		this.form = null;

		this.pop = null;             // 'desig' | 'boss' | null

		this.popQ = '';

		this.drag = null;

		this.CC = {

			Management: ['#1a2033', '#ffffff'], Sales: ['#e8edff', '#2f4de0'], Technical: ['#f1e6fb', '#7a2fb8'],

			Support: ['#fff1d6', '#92400e'], Accounts: ['#e3f5ea', '#0f6b3a'], Purchase: ['#fde8e6', '#9b1c1c'],

			HR: ['#fce7f3', '#be185d'], Projects: ['#e0f2fe', '#0369a1'], Renewals: ['#ecfccb', '#3f6212'],

			Marketing: ['#fef3c7', '#92400e'], Operations: ['#f5f0e6', '#7c5a1c'], Admin: ['#eef0f5', '#3a4258'], IT: ['#e0e7ff', '#3730a3']

		};

		// branch colours, used when a designation has no category

		this.PAL = [['#e8edff', '#2f4de0'], ['#e3f5ea', '#0f6b3a'], ['#f1e6fb', '#7a2fb8'], ['#fff1d6', '#b45309'], ['#e0f2fe', '#0369a1'],

		['#fde8e6', '#9b1c1c'], ['#ecfccb', '#3f6212'], ['#e0e7ff', '#3730a3'], ['#f5f0e6', '#7c5a1c'], ['#fce7f3', '#be185d']];

		this.$root = null;

	}

	render() {

		const waitForContent = () => {

			const $content = $("#support-page-content");

			if (!$content.length) {

				setTimeout(waitForContent, 50);

				return;

			}

			if ($content.find(".ppl-wrap").length) {

				this.$content = $content;

				this.$root = $content.find(".ppl-wrap");

				this.cacheDomElements();

				this.setActiveSidebar();

				this.updateUrlRoute();

				this.loadOptions().then(() => this.load());

				return;

			}

			$content.empty().append(frappe.render_template('saleiq_people', {}));

			this.$content = $content;

			this.$root = $content.find('.ppl-wrap');

			this.cacheDomElements();

			this.setActiveSidebar();

			this.updateUrlRoute();

			this.bind();

			this.loadOptions().then(() => this.load());

		};

		waitForContent();

	}

	cacheDomElements() {

		if (!this.$root) return;

		this.$filters = this.$root.find('.ppl-filters');

		this.$rows = this.$root.find('.ppl-rows');

		this.$detail = this.$root.find('.ppl-detail');

		this.$count = this.$root.find('.ppl-count');

		this.$modalBg = this.$root.find('.ppl-modal-bg');

		this.$modal = this.$root.find('.ppl-modal');

	}

	setActiveSidebar() {

		const route = frappe.get_route() || [];

		const baseRoute = route[0] === "app" ? (route[1] || "saleiq-people") : (route[0] || "saleiq-people");

		$(".side-nav-link").removeClass("active-menu");

		$(".side-nav-item").removeClass("active-menu-item");

		$(".menu-parent").removeClass("active");

		$(".side-nav-link[data-page]").each(function () {

			const linkPage = $(this).data("page");

			if (
				linkPage === baseRoute ||
				((baseRoute === "saleiq-people" || baseRoute === "people") &&
				 (linkPage === "saleiq-people" || linkPage === "people"))
			) {

				$(this).addClass("active-menu");

				$(this).closest(".side-nav-item").addClass("active-menu-item");

				const $parent = $(this).closest(".menu-parent");

				if ($parent.length) $parent.addClass("active");

			}

		});

		if (window.syncSupportSidebarArrows) {

			window.syncSupportSidebarArrows();

		}

	}

	updateUrlRoute() {

		try {

			if (window.history && window.history.replaceState) {

				const targetPath = "/app/people";

				if (window.location.pathname !== targetPath) {

					window.history.replaceState(null, document.title, targetPath);

				}

			}

		} catch (e) {

			console.warn("[SaleIQPeople] Could not update URL route:", e);

		}

	}

	// ================= data =================

	loadOptions() {

		return frappe.call(PPL_API + 'get_form_options').then((r) => {

			this.opts = r.message || this.opts;

			this.desig = {};

			(this.opts.designations || []).forEach((d) => { this.desig[d.name] = d; });

		});

	}

	load() {

		return frappe.call(PPL_API + 'get_people').then((r) => {

			this.list = r.message || [];

			this.byId = {};

			this.list.forEach((e) => { this.byId[e.name] = e; });

			this._heads = null;

			if (!this.sel || !this.byId[this.sel]) this.sel = this.list.length ? this.roots()[0] : null;

			this.renderView();

		});

	}

	// ================= helpers =================

	esc(s) { return frappe.utils.escape_html(s == null ? '' : String(s)); }

	nm(id) { const e = this.byId[id]; return e ? (e.employee_name || e.name) : (id || ''); }

	cat(e) { return (this.desig[e.designation] || {}).siq_category || ''; }

	kids(id) { return this.list.filter((e) => (e.reports_to || '') === id).map((e) => e.name); }

	roots() { return this.list.filter((e) => !e.reports_to || !this.byId[e.reports_to]).map((e) => e.name); }

	countBelow(id) { return this.kids(id).reduce((t, k) => t + 1 + this.countBelow(k), 0); }

	bossChain(id) { const out = []; let p = (this.byId[id] || {}).reports_to, n = 0; while (p && this.byId[p] && n < 60) { out.push(p); p = this.byId[p].reports_to; n++; } return out; }

	desigChain(d) { const out = []; let p = (this.desig[d] || {}).siq_parent_designation, n = 0; while (p && n < 60) { out.push(p); p = (this.desig[p] || {}).siq_parent_designation; n++; } return out; }

	ini(id) { const w = this.nm(id).replace(/[^A-Za-z ]/g, ' ').split(' ').filter(Boolean); return ((w[0] || '?')[0] + (w[1] ? w[1][0] : '')).toUpperCase(); }

	col(cat) { return this.CC[cat] || ['#eef0f5', '#3a4258']; }

	pill(cat) { if (!cat) return ''; const c = this.col(cat); return `<span class="ppl-pill" style="background:${c[0]};color:${c[1]}">${this.esc(cat)}</span>`; }

	// Colour of a person: from the designation category if set, otherwise from their branch

	// (everyone under the same top-level manager shares a colour).

	colorOf(id) {

		const e = this.byId[id] || {}, cat = this.cat(e);

		if (cat && this.CC[cat]) return this.CC[cat];

		if (!this._heads) {

			// Go down from each top person while there is only one person below; those are "top" (navy).

			// The people at the first level that splits into several are the group heads, one colour each.

			this._heads = {}; this._top = {};

			let n = 0;

			this.roots().forEach((r) => {

				let node = r, guard = 0;

				while (this.kids(node).length === 1 && guard++ < 60) { this._top[node] = 1; node = this.kids(node)[0]; }

				const ks = this.kids(node);

				if (ks.length) { this._top[node] = 1; ks.forEach((h) => { this._heads[h] = n++; }); }

				else { this._heads[node] = n++; }

			});

		}

		if (this._top[id]) return this.CC.Management;

		const chain = [id].concat(this.bossChain(id));

		const head = chain.find((x) => x in this._heads);

		const P = this.PAL, i = head ? this._heads[head] : 0;

		return P[i % P.length];

	}

	av(id, extra) { const c = this.colorOf(id); return `<span class="ppl-av" style="background:${c[0]};color:${c[1]};${extra || ''}">${this.esc(this.ini(id))}</span>`; }

	matches(e) {

		const q = this.q.trim().toLowerCase();

		return (this.filter === 'All' || this.cat(e) === this.filter)
			&& (!q || (this.nm(e.name) + ' ' + (e.designation || '') + ' ' + e.name).toLowerCase().includes(q));

	}

	visible(id) { return this.matches(this.byId[id]) || this.kids(id).some((k) => this.visible(k)); }

	// ================= render view =================

	renderView() {

		if (!this.$count || !this.$count.length) return;

		this.$count.text(this.list.length);

		this.renderFilters();

		this.renderList();

		this.renderPanel();

	}

	renderFilters() {

		const cats = ['All'].concat([...new Set(this.list.map((e) => this.cat(e)).filter(Boolean))].sort());

		const show = cats.length > 1;

		this.$root.find('.ppl-tools-lb').toggle(show);

		this.$filters.html(show ? cats.map((c) => `<button type="button" class="ppl-f ${this.filter === c ? 'on' : ''}" data-cat="${this.esc(c)}">${this.esc(c)}</button>`).join('') : '');

		this.$root.find('.ppl-view').each((i, b) => $(b).toggleClass('on', $(b).attr('data-view') === this.view));

	}

	renderList() {

		if (this.view === 'table') return this.renderTable();

		this.renderChart();

	}

	// ---------- org chart (Tree view) ----------

	renderChart() {

		const searching = this.q.trim() !== '' || this.filter !== 'All';

		const $old = this.$rows.find('.ppl-oc');

		const keep = { top: this.$rows.scrollTop(), left: $old.length ? $old.scrollLeft() : null };

		const branch = (id) => {

			if (!this.visible(id)) return '';

			const ks = this.kids(id).filter((k) => this.visible(k));

			const open = searching || !this.collapsed[id];

			const sub = open && ks.length ? `<ul>${ks.map(branch).join('')}</ul>` : '';

			return `<li>${this.cardHtml(id, ks.length, open, searching)}${sub}</li>`;

		};

		const roots = this.roots().map(branch).join('');

		this.$rows.html(roots ? `<div class="ppl-oc"><ul class="ppl-oc-root">${roots}</ul></div>` : '<div class="ppl-empty">No one matches.</div>');

		this.$rows.scrollTop(keep.top);

		const $oc = this.$rows.find('.ppl-oc');

		if (keep.left !== null) $oc.scrollLeft(keep.left);

		else if (this.sel) this.scrollToCard(this.sel);

	}

	cardHtml(id, nKids, open, searching) {

		const e = this.byId[id], c = this.colorOf(id);

		const line = c === this.CC.Management ? c[0] : c[1];

		const dim = searching && !this.matches(e) ? ' dim' : '';

		const tog = nKids && !searching

			? `<button type="button" class="ppl-oc-tog" data-tog="${this.esc(id)}" title="${open ? 'Hide' : 'Show'} people below">${open ? '−' : '+' + this.countBelow(id)}</button>`

			: '';

		return `<div class="ppl-oc-node">
<button type="button" class="ppl-oc-card ${this.sel === id ? 'sel' : ''}${dim}" draggable="true" data-id="${this.esc(id)}" data-pick="${this.esc(id)}"

                style="border-top-color:${line}" title="${this.esc(this.nm(id) + ' · ' + (e.designation || 'No designation'))}">

                ${this.av(id)}
<span class="ppl-oc-t"><b>${this.esc(this.nm(id))}</b><span>${this.esc(e.designation || 'No designation')}</span></span>

                ${!e.user_id ? '<span class="ppl-oc-warn" title="No SaleIQ login"></span>' : ''}
</button>${tog}</div>`;

	}

	scrollToCard(id) {

		const $oc = this.$rows.find('.ppl-oc'), $c = $oc.find(`.ppl-oc-card[data-id="${CSS.escape(id)}"]`);

		if (!$c.length) return;

		const r = $c[0].getBoundingClientRect(), o = $oc[0].getBoundingClientRect();

		const left = r.left - o.left + $oc[0].scrollLeft - ($oc[0].clientWidth - r.width) / 2;

		$oc.scrollLeft(Math.max(0, left));

	}

	rowHtml(id, depth, searching) {

		const e = this.byId[id], ks = this.kids(id), open = searching || !this.collapsed[id];

		const guides = depth ? `<span class="ppl-guides" style="width:${depth * 26}px"></span>` : '';

		const tog = ks.length

			? `<button type="button" class="ppl-tog" data-tog="${this.esc(id)}" aria-label="${open ? 'Collapse' : 'Expand'}">${open ? '▾' : '▸'}</button>`

			: '<span class="ppl-dot">•</span>';

		const sub = (e.designation || 'No designation') + (!open && ks.length ? ' · ' + this.countBelow(id) + ' below' : '');

		return `<div class="ppl-row ${this.sel === id ? 'sel' : ''}" draggable="true" data-id="${this.esc(id)}">

            ${guides}${tog}
<button type="button" class="ppl-pick-row" data-pick="${this.esc(id)}">

                ${this.av(id)}
<span class="ppl-nm"><b>${this.esc(this.nm(id))}</b><span>${this.esc(sub)}</span></span>

                ${!e.user_id ? '<span class="ppl-tag warn" title="No SaleIQ login">No login</span>' : ''}

                ${this.pill(this.cat(e))}
</button>
</div>`;

	}

	renderTable() {

		const rows = this.list.filter((e) => this.matches(e)).sort((a, b) => this.nm(a.name).localeCompare(this.nm(b.name)));

		this.$rows.html(`<table class="ppl-table"><thead><tr><th>Person</th><th>Designation</th><th>Category</th><th>Reports to</th><th>Sales Person</th><th>Login</th></tr></thead><tbody>

            ${rows.map((e) => `<tr class="${this.sel === e.name ? 'sel' : ''}" data-pick="${this.esc(e.name)}">
<td><b>${this.esc(this.nm(e.name))}</b><div class="ppl-muted" style="font-size:11px">${this.esc(e.name)}</div></td>
<td>${this.esc(e.designation || '—')}</td><td>${this.pill(this.cat(e)) || '—'}</td>
<td>${this.esc(e.reports_to ? this.nm(e.reports_to) : '—')}</td>
<td>${e.sales_person ? this.esc(e.sales_person) : '<span class="ppl-muted">—</span>'}</td>
<td>${e.user_id ? (e.user_enabled ? '<span class="ppl-ok">Active</span>' : '<span class="ppl-bad">Disabled</span>') : '<span class="ppl-muted">None</span>'}</td>
</tr>`).join('') || '<tr><td colspan="6" class="ppl-empty">No one matches.</td></tr>'}
</tbody></table>`);

	}

	renderPanel() {

		this.$detail.html(this.detailHtml());

		if (this.mode === 'change') { this.$modal.html(this.changeHtml()); this.$modalBg.addClass('open'); }

		else if (this.mode === 'add') { this.$modal.html(this.addHtml()); this.$modalBg.addClass('open'); }

		else { this.$modal.empty(); this.$modalBg.removeClass('open'); }

	}

	detailHtml() {

		const e = this.byId[this.sel];

		if (!e) return '<div class="ppl-empty">Select a person.</div>';

		const d = this.desig[e.designation] || {};

		const roles = d.roles || [];

		const below = this.kids(e.name);

		const spText = e.sales_person

			? this.esc(e.sales_person) + (e.sales_parent ? ` <span class="ppl-muted">· under ${this.esc(e.sales_parent)}</span>` : '')

			: '<span class="ppl-muted">None (not in the Sales Person tree)</span>';

		const login = e.user_id

			? this.esc(e.user_id) + ' · ' + (e.user_enabled ? '<span class="ppl-ok">Active</span>' : '<span class="ppl-bad">Disabled</span>')

			: '<span class="ppl-muted">No login</span>';

		return `
<div class="ppl-d-top">
<span class="ppl-av">${this.esc(this.ini(e.name))}</span>
<div><h3 class="ppl-d-name">${this.esc(this.nm(e.name))}</h3>
<div class="ppl-d-sub">${this.esc(e.designation || 'No designation')}${d.siq_category ? ' · ' + this.esc(d.siq_category) : ''} · ${this.esc(e.name)}</div></div>
</div>
<div class="ppl-kv">
<span>Reports to</span><b>${this.esc(e.reports_to ? this.nm(e.reports_to) : '— No one —')}</b>
<span>Sales Person</span><span>${spText}</span>
<span>Role profile</span><span>${d.role_profile ? '<b>' + this.esc(d.role_profile) + '</b>' : '<span class="ppl-muted">None set on the designation</span>'}</span>

                ${roles.length ? `<span></span><span class="ppl-chips" style="margin-top:-6px">${roles.map((r) => `<span class="ppl-chip">${this.esc(r)}</span>`).join('')}</span>` : ''}
<span>Login</span><span>${login}</span>
<span>Company</span><span>${this.esc(e.company || '—')}</span>
<span>Below them</span><span>${below.length ? below.map((k) => this.esc(this.nm(k))).join(', ') : '<span class="ppl-muted">No one</span>'}</span>
</div>
<div class="ppl-btns">
<button type="button" class="ppl-b ppl-b-blue ppl-btn-change">Change designation / manager</button>

                ${e.user_id ? `<a class="ppl-b ppl-b-soft" href="/app/user-profile/${encodeURIComponent(e.user_id)}">Open profile →</a>` : `<a class="ppl-b ppl-b-soft" href="/app/employee/${encodeURIComponent(e.name)}">Open employee →</a>`}
</div>`;

	}

	// ---------- pickers ----------

	desigFieldHtml(f) {

		const open = this.pop === 'desig', d = this.desig[f.designation];

		const main = f.designation

			? `<b>${this.esc(f.designation)}</b><span class="ppl-pick-path">${d && d.siq_parent_designation ? 'Reports to ' + this.esc(d.siq_parent_designation) : 'Top level'}${d && d.siq_category ? ' · ' + this.esc(d.siq_category) : ''}</span>`

			: '<b>— Pick a designation —</b>';

		return `<button type="button" class="ppl-pick ppl-pick-desig ${open ? 'open' : ''}"><span class="ppl-pick-main">${main}</span><span class="ppl-chev">${open ? '▴' : '▾'}</span></button>`

			+ (open ? `<div class="ppl-pop"><div class="ppl-pop-search"><span>⌕</span><input class="ppl-pop-q" placeholder="Search designation…" value="${this.esc(this.popQ)}"></div>
<div class="ppl-pop-list">${this.desigListHtml(f)}</div></div>` : '');

	}

	desigListHtml(f) {

		const q = this.popQ.trim().toLowerCase();

		const items = (this.opts.designations || []).filter((d) => !q || d.name.toLowerCase().includes(q));

		if (!items.length) return '<div class="ppl-empty">No designation matches.</div>';

		const order = this.opts.categories || [];

		const rank = (c) => (order.indexOf(c) < 0 ? 999 : order.indexOf(c));

		const groups = {};

		items.forEach((d) => { const c = d.siq_category || ''; (groups[c] = groups[c] || []).push(d); });

		return Object.keys(groups).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b)).map((c) =>

			`<div class="ppl-pop-group">${this.esc(c || 'Other')}</div>` + groups[c].map((d) =>

				`<button type="button" class="ppl-popt ${f.designation === d.name ? 'sel' : ''}" data-desig="${this.esc(d.name)}">
<span class="ppl-popt-t"><b>${this.esc(d.name)}${f.designation === d.name ? ' ✓' : ''}</b><span>${d.siq_parent_designation ? 'Reports to ' + this.esc(d.siq_parent_designation) : 'Top level'}</span></span></button>`).join('')).join('');

	}

	bossFieldHtml(f) {

		const open = this.pop === 'boss';

		const main = f.reports_to

			? `<b>${this.esc(this.nm(f.reports_to))}</b><span class="ppl-pick-path">${this.esc((this.byId[f.reports_to] || {}).designation || '')}</span>`

			: '<b>— No one —</b><span class="ppl-pick-path">Top of the tree</span>';

		return `<button type="button" class="ppl-pick ppl-pick-boss ${open ? 'open' : ''}"><span class="ppl-pick-main">${main}</span><span class="ppl-chev">${open ? '▴' : '▾'}</span></button>`

			+ (open ? `<div class="ppl-pop"><div class="ppl-pop-search"><span>⌕</span><input class="ppl-pop-q" placeholder="Search people…" value="${this.esc(this.popQ)}"></div>
<div class="ppl-pop-list">${this.bossListHtml(f)}</div>
<div class="ppl-pop-foot"><span>People above the designation first</span><button type="button" class="ppl-linkbtn ppl-boss-none">No one</button></div></div>` : '');

	}

	bossListHtml(f) {

		const banned = {};

		if (f.name) { const mark = (id) => { banned[id] = 1; this.kids(id).forEach(mark); }; mark(f.name); }

		const q = this.popQ.trim().toLowerCase();

		const above = this.desigChain(f.designation);

		const ppl = this.list.filter((e) => !banned[e.name] && (!q || (this.nm(e.name) + ' ' + (e.designation || '')).toLowerCase().includes(q)));

		const first = ppl.filter((e) => above.indexOf(e.designation) >= 0).sort((a, b) => above.indexOf(a.designation) - above.indexOf(b.designation));

		const rest = ppl.filter((e) => above.indexOf(e.designation) < 0).sort((a, b) => this.nm(a.name).localeCompare(this.nm(b.name)));

		const row = (e) => `<button type="button" class="ppl-popt ${f.reports_to === e.name ? 'sel' : ''}" data-boss="${this.esc(e.name)}">

            ${this.av(e.name)}<span class="ppl-popt-t"><b>${this.esc(this.nm(e.name))}${f.reports_to === e.name ? ' ✓' : ''}</b><span>${this.esc(e.designation || 'No designation')}</span></span></button>`;

		if (!first.length && !rest.length) return '<div class="ppl-empty">No one matches.</div>';

		return (first.length ? '<div class="ppl-pop-group">Above this designation</div>' + first.map(row).join('') : '')

			+ (rest.length ? `<div class="ppl-pop-group">${first.length ? 'Everyone else' : 'People'}</div>` + rest.map(row).join('') : '');

	}

	rolesPreview(f) {

		const d = this.desig[f.designation] || {}, roles = d.roles || [];

		if (!f.designation) return '<span class="ppl-muted">Pick a designation first.</span>';

		if (!d.role_profile && !roles.length) return '<span class="ppl-muted">This designation has no role profile yet. Set it on the Designations page.</span>';

		return (d.role_profile ? `<b style="font-size:13px;margin-right:4px">${this.esc(d.role_profile)}</b><span class="ppl-muted" style="font-size:12px;margin-right:2px">roles:</span>` : '')

			+ roles.map((r) => `<span class="ppl-chip">${this.esc(r)}</span>`).join('');

	}

	// ---------- popup: change designation / manager ----------

	changeHtml() {

		const f = this.form, e = this.byId[f.name] || {};

		const below = this.kids(f.name);

		return `
<div class="ppl-m-head"><div><h3 class="ppl-m-title">${this.esc(this.nm(f.name))}</h3>
<div class="ppl-m-sub">${this.esc(f.name)}${e.user_id ? ' · ' + this.esc(e.user_id) : ' · no login'}</div></div>
<button type="button" class="ppl-m-x ppl-cancel" aria-label="Close">×</button></div>
<div class="ppl-m-body">

                ${f.err ? `<div class="ppl-err">${this.esc(f.err)}</div>` : ''}
<section class="ppl-sec"><div class="ppl-sec-h">Designation</div>${this.desigFieldHtml(f)}</section>
<section class="ppl-sec"><div class="ppl-sec-h">Reports to <span class="ppl-hint">people above the designation are shown first</span></div>${this.bossFieldHtml(f)}</section>
<section class="ppl-sec"><div class="ppl-sec-h">Role profile they will get <span class="ppl-hint">from the designation · set on the login when you save</span></div>
<div class="ppl-chips">${this.rolesPreview(f)}</div></section>
<div class="ppl-note">Saving updates the <b>Employee</b>${e.sales_person ? ' and moves the <b>Sales Person</b> under the new manager&#39;s Sales Person' : ''}.

                    ${below.length ? this.esc(below.map((k) => this.nm(k)).join(', ')) + (below.length === 1 ? ' reports' : ' report') + ' to them and stays with them.'.replace('stays', below.length === 1 ? 'stays' : 'stay') : ''}</div>
</div>
<div class="ppl-m-foot"><button type="button" class="ppl-b ppl-b-white ppl-cancel">Cancel</button>
<button type="button" class="ppl-b ppl-b-blue ppl-save-change" ${f.saving ? 'disabled' : ''}>${f.saving ? 'Saving…' : 'Save changes'}</button></div>`;

	}

	// ---------- popup: add person ----------

	addHtml() {

		const f = this.form, o = this.opts;

		const sales = ((this.desig[f.designation] || {}).siq_category || '') === 'Sales';

		return `
<div class="ppl-m-head"><div><h3 class="ppl-m-title">Add person</h3><div class="ppl-m-sub">Creates an Employee record in ERPNext.</div></div>
<button type="button" class="ppl-m-x ppl-cancel" aria-label="Close">×</button></div>
<div class="ppl-m-body">

                ${f.err ? `<div class="ppl-err">${this.esc(f.err)}</div>` : ''}
<section class="ppl-sec"><div class="ppl-sec-h">Person</div>
<div class="ppl-grid2">
<label class="ppl-lb">First name<input class="ppl-in" data-f="first_name" value="${this.esc(f.first_name)}"></label>
<label class="ppl-lb">Last name<input class="ppl-in" data-f="last_name" value="${this.esc(f.last_name)}"></label>
<label class="ppl-lb">Gender<select class="ppl-in ppl-sel" data-f="gender"><option value=""></option>${(o.genders || []).map((g) => `<option ${f.gender === g ? 'selected' : ''}>${this.esc(g)}</option>`).join('')}</select></label>
<label class="ppl-lb">Date of birth<input class="ppl-in" type="date" data-f="date_of_birth" value="${this.esc(f.date_of_birth)}"></label>
<label class="ppl-lb">Date of joining<input class="ppl-in" type="date" data-f="date_of_joining" value="${this.esc(f.date_of_joining)}"></label>
<label class="ppl-lb">Company<select class="ppl-in ppl-sel" data-f="company">${(o.companies || []).map((c) => `<option ${f.company === c ? 'selected' : ''}>${this.esc(c)}</option>`).join('')}</select></label>
</div></section>
<section class="ppl-sec"><div class="ppl-sec-h">Place in the organisation</div>
<div class="ppl-lb">Designation${this.desigFieldHtml(f)}</div>
<div class="ppl-lb" style="margin-top:10px">Reports to${this.bossFieldHtml(f)}</div></section>
<section class="ppl-sec"><div class="ppl-sec-h">Login</div>
<label class="ppl-check"><input type="checkbox" data-f="create_login" ${f.create_login ? 'checked' : ''}>
<span><b>Create a SaleIQ login</b><span class="ppl-hint">Sends an invite email. The role profile comes from the designation.</span></span></label>

                    ${f.create_login ? `<label class="ppl-lb" style="margin-top:10px">Work email<input class="ppl-in" type="email" data-f="email" value="${this.esc(f.email)}" placeholder="name@64network.in"></label>` : ''}
<div class="ppl-chips" style="margin-top:10px">${this.rolesPreview(f)}</div></section>
<section class="ppl-sec"><div class="ppl-sec-h">Sales</div>
<label class="ppl-check"><input type="checkbox" data-f="create_sales_person" ${f.create_sales_person ? 'checked' : ''}>
<span><b>Also create a Sales Person</b><span class="ppl-hint">${sales ? 'Suggested for Sales designations. ' : ''}Placed under the manager&#39;s Sales Person, so quotations and targets can use it.</span></span></label></section>
</div>
<div class="ppl-m-foot"><button type="button" class="ppl-b ppl-b-white ppl-cancel">Cancel</button>
<button type="button" class="ppl-b ppl-b-blue ppl-save-add" ${f.saving ? 'disabled' : ''}>${f.saving ? 'Saving…' : 'Add person'}</button></div>`;

	}

	// ================= actions =================

	openChange() {

		const e = this.byId[this.sel]; if (!e) return;

		this.mode = 'change'; this.pop = null; this.popQ = '';

		this.form = { name: e.name, designation: e.designation || '', reports_to: e.reports_to || '', err: '', saving: false };

		this.renderPanel();

	}

	openAdd() {

		const e = this.byId[this.sel];

		this.mode = 'add'; this.pop = null; this.popQ = '';

		this.form = {
			name: null, first_name: '', last_name: '', gender: '', date_of_birth: '', date_of_joining: frappe.datetime.get_today(),

			company: this.opts.default_company || '', designation: '', reports_to: e ? e.name : '', create_login: 1, email: '', create_sales_person: 0, err: '', saving: false
		};

		this.renderPanel();

		this.$modal.find('[data-f="first_name"]').trigger('focus');

	}

	closeForm() { this.mode = 'view'; this.form = null; this.pop = null; this.renderPanel(); }

	showResult(r, fallback) {

		const msgs = (r && r.message && r.message.messages) || [];

		frappe.show_alert({ message: fallback, indicator: 'green' });

		if (msgs.length) frappe.msgprint({ title: 'Done', indicator: 'green', message: msgs.map((m) => '• ' + this.esc(m)).join('<br>') });

	}

	saveChange() {

		const f = this.form;

		if (!f.designation) { f.err = 'Pick a designation'; return this.renderPanel(); }

		f.err = ''; f.saving = true; this.renderPanel();

		frappe.call({ method: PPL_API + 'save_person', args: { name: f.name, designation: f.designation, reports_to: f.reports_to || '' }, freeze: true })

			.then((r) => { this.showResult(r, 'Saved ' + this.nm(f.name)); this.sel = f.name; this.closeForm(); this.load(); })

			.catch(() => { if (this.form) { this.form.saving = false; this.renderPanel(); } });

	}

	saveAdd() {

		const f = this.form;

		const need = [['first_name', 'First name'], ['gender', 'Gender'], ['date_of_birth', 'Date of birth'], ['date_of_joining', 'Date of joining'], ['company', 'Company'], ['designation', 'Designation']];

		const miss = need.filter(([k]) => !String(f[k] || '').trim()).map(([, t]) => t);

		if (miss.length) { f.err = 'Fill in: ' + miss.join(', '); return this.renderPanel(); }

		if (f.create_login && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(f.email || '').trim())) { f.err = 'Enter a valid work email for the login'; return this.renderPanel(); }

		f.err = ''; f.saving = true; this.renderPanel();

		const data = Object.assign({}, f); delete data.err; delete data.saving;

		frappe.call({ method: PPL_API + 'add_person', args: { data: JSON.stringify(data) }, freeze: true })

			.then((r) => { this.showResult(r, 'Added ' + f.first_name); this.sel = r.message.name; this.closeForm(); this.load(); })

			.catch(() => { if (this.form) { this.form.saving = false; this.renderPanel(); } });

	}

	canDrop(dragged, target) {

		if (!dragged || !target || dragged === target) return false;

		if ((this.byId[dragged] || {}).reports_to === target) return false;

		return this.bossChain(target).indexOf(dragged) < 0;

	}

	endDrag() {

		this.drag = null;

		this.$root.removeClass('ppl-dragging');

		this.$root.find('.dragging, .over').removeClass('dragging over');

	}

	move(id, boss) {

		frappe.call({ method: PPL_API + 'move_person', args: { name: id, reports_to: boss || '' }, freeze: true }).then((r) => {

			this.showResult(r, boss ? this.nm(id) + ' now reports to ' + this.nm(boss) : this.nm(id) + ' now reports to no one');

			this.sel = id; if (boss) this.collapsed[boss] = false;

			this.load();

		});

	}

	// ================= events =================

	bind() {

		if (!this.$root || !this.$root.length) return;

		const $r = this.$root, F = () => this.form;

		$r.off();

		const refreshList = () => this.$modal.find('.ppl-pop-list').html(this.pop === 'desig' ? this.desigListHtml(F()) : this.bossListHtml(F()));

		// list

		$r.on('click', '.ppl-pick-row, .ppl-oc-card, .ppl-table tr[data-pick]', (e) => { this.sel = $(e.currentTarget).attr('data-pick'); this.renderList(); this.renderPanel(); });

		$r.on('click', '.ppl-tog, .ppl-oc-tog', (e) => { const id = $(e.currentTarget).attr('data-tog'); this.collapsed[id] = !this.collapsed[id]; this.renderList(); });

		$r.on('click', '.ppl-f', (e) => { this.filter = $(e.currentTarget).attr('data-cat'); this.renderFilters(); this.renderList(); });

		$r.on('click', '.ppl-view', (e) => { this.view = $(e.currentTarget).attr('data-view'); this.renderFilters(); this.renderList(); });

		$r.on('input', '.ppl-search', frappe.utils.debounce((e) => { this.q = e.target.value; this.renderList(); }, 250));

		// open / close

		$r.on('click', '.ppl-btn-add', () => this.openAdd());

		$r.on('click', '.ppl-btn-change', () => this.openChange());

		$r.on('click', '.ppl-cancel', () => this.closeForm());

		$r.on('click', '.ppl-save-change', () => this.saveChange());

		$r.on('click', '.ppl-save-add', () => this.saveAdd());

		// add-person fields (text keeps state without redraw; ticks redraw)

		$r.on('input change', '.ppl-modal [data-f]', (e) => {

			const k = $(e.currentTarget).attr('data-f'), t = e.currentTarget;

			if (t.type === 'checkbox') { F()[k] = t.checked ? 1 : 0; this.renderPanel(); } else { F()[k] = t.value; }

		});

		// pickers

		$r.on('click', '.ppl-pick-desig', () => { this.pop = this.pop === 'desig' ? null : 'desig'; this.popQ = ''; this.renderPanel(); this.$modal.find('.ppl-pop-q').trigger('focus'); });

		$r.on('click', '.ppl-pick-boss', () => { this.pop = this.pop === 'boss' ? null : 'boss'; this.popQ = ''; this.renderPanel(); this.$modal.find('.ppl-pop-q').trigger('focus'); });

		$r.on('input', '.ppl-pop-q', (e) => { this.popQ = e.target.value; refreshList(); });

		$r.on('click', '.ppl-popt[data-desig]', (e) => {

			const f = F(); f.designation = $(e.currentTarget).attr('data-desig');

			if (this.mode === 'add' && ((this.desig[f.designation] || {}).siq_category === 'Sales')) f.create_sales_person = 1;

			this.pop = null; this.renderPanel();

		});

		$r.on('click', '.ppl-popt[data-boss]', (e) => { F().reports_to = $(e.currentTarget).attr('data-boss'); this.pop = null; this.renderPanel(); });

		$r.on('click', '.ppl-boss-none', () => { F().reports_to = ''; this.pop = null; this.renderPanel(); });

		$r.on('mousedown', '.ppl-modal', (e) => {

			if (this.pop && !$(e.target).closest('.ppl-pop, .ppl-pick').length) { this.pop = null; this.renderPanel(); }

		});

		// drag & drop (tree view)

		$r.on('dragstart', '.ppl-row, .ppl-oc-card', (e) => {

			this.drag = $(e.currentTarget).attr('data-id');

			try { e.originalEvent.dataTransfer.setData('text/plain', this.drag); e.originalEvent.dataTransfer.effectAllowed = 'move'; } catch (er) { /* ignore */ }

			$(e.currentTarget).addClass('dragging'); this.$root.addClass('ppl-dragging');

		});

		$r.on('dragend', '.ppl-row, .ppl-oc-card', () => this.endDrag());

		$r.on('dragover', '.ppl-row, .ppl-oc-card', (e) => {

			const t = $(e.currentTarget).attr('data-id');

			if (this.canDrop(this.drag, t)) { e.preventDefault(); this.$rows.find('.over').not(e.currentTarget).removeClass('over'); $(e.currentTarget).addClass('over'); }

		});

		$r.on('dragleave', '.ppl-row, .ppl-oc-card', (e) => $(e.currentTarget).removeClass('over'));

		$r.on('drop', '.ppl-row, .ppl-oc-card', (e) => { e.preventDefault(); const t = $(e.currentTarget).attr('data-id'), d = this.drag; this.endDrag(); if (this.canDrop(d, t)) this.move(d, t); });

		$r.on('dragover', '.ppl-drop-top', (e) => { if (this.drag && (this.byId[this.drag] || {}).reports_to) { e.preventDefault(); $(e.currentTarget).addClass('over'); } });

		$r.on('dragleave', '.ppl-drop-top', (e) => $(e.currentTarget).removeClass('over'));

		$r.on('drop', '.ppl-drop-top', (e) => { e.preventDefault(); const d = this.drag; this.endDrag(); if (d) this.move(d, ''); });

	}

}
