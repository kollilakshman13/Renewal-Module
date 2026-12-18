// renewal_module/custom_module/page/saleiq_designations/saleiq_designations.js

// Layout is in saleiq_designations.html, styles in saleiq_designations.css,

// server methods in saleiq_designations.py. This file only loads data and fills the layout.
 
const DSG_API = 'renewal_module.custom_module.page.saleiq_designations.saleiq_designations.';
 
frappe.provide("frappe.pages");

var current_page_wrapper = frappe.pages['designations'] || frappe.pages['saleiq-designations'];
if (current_page_wrapper) {
    frappe.pages['saleiq-designations'] = frappe.pages['saleiq-designations'] || current_page_wrapper;
    frappe.pages['designations'] = frappe.pages['designations'] || current_page_wrapper;
}

var on_page_load_designations = function (wrapper) {
    frappe.saleiq_designations_page = new SaleIQDesignations(wrapper);
};

var on_page_show_designations = function (wrapper) {
    const pageWrapper = wrapper || $(".page")[0] || document.body;
    $("body").attr("data-route", "saleiq-designations");
    ensureSaleIQDesignationsAssets();
    bindSaleIQDesignationsModalCloseHandlers();
    bindSaleIQDesignationsRouterHandler();

    // Map /app/designations route to saleiq-designations
    frappe.re_route = frappe.re_route || {};
    frappe.re_route["designations"] = "saleiq-designations";

    // Display /app/designations in browser address bar
    if (window.history && window.history.replaceState) {
        if (window.location.pathname !== "/app/designations") {
            window.history.replaceState(null, document.title, "/app/designations");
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
            if (!frappe.saleiq_designations_page || frappe.saleiq_designations_page.wrapper !== pageWrapper) {
                frappe.saleiq_designations_page = new SaleIQDesignations(pageWrapper);
            }
            frappe.saleiq_designations_page.render();
            frappe.saleiq_designations_page.updateUrlRoute();
        });
    });
};

['saleiq-designations', 'designations'].forEach(function (pageName) {
    if (frappe.pages[pageName]) {
        frappe.pages[pageName].on_page_load = on_page_load_designations;
        frappe.pages[pageName].on_page_show = on_page_show_designations;
    }
});

function ensureSaleIQDesignationsAssets() {
    if (!document.querySelector('link[data-saleiq-designations-fonts="1"]')) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
        link.setAttribute("data-saleiq-designations-fonts", "1");
        link.media = "print";
        link.onload = function () { this.media = "all"; };
        document.head.appendChild(link);
    }
}

let saleiqDesignationsModalCloseHandlersBound = false;
function bindSaleIQDesignationsModalCloseHandlers() {
    if (saleiqDesignationsModalCloseHandlersBound) return;
    saleiqDesignationsModalCloseHandlersBound = true;

    $(document).on("click", ".dsg-modal-bg", function (e) {
        if ($(e.target).hasClass("dsg-modal-bg") && frappe.saleiq_designations_page) {
            frappe.saleiq_designations_page.closeFormModal();
        }
    });

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && frappe.saleiq_designations_page && frappe.saleiq_designations_page.mode === "form") {
            frappe.saleiq_designations_page.closeFormModal();
        }
    }, true);
}

let saleiqDesignationsRouterBound = false;
function bindSaleIQDesignationsRouterHandler() {
    if (saleiqDesignationsRouterBound) return;
    saleiqDesignationsRouterBound = true;
    if (frappe.router && frappe.router.on) {
        frappe.router.on("change", () => {
            const route = frappe.get_route();
            const isMatch = route && (
                route[0] === "saleiq-designations" || (route[0] === "app" && route[1] === "saleiq-designations") ||
                route[0] === "designations" || (route[0] === "app" && route[1] === "designations")
            );
            if (isMatch && frappe.saleiq_designations_page) {
                frappe.saleiq_designations_page.setActiveSidebar();
                frappe.saleiq_designations_page.updateUrlRoute();
                frappe.saleiq_designations_page.load();
            }
        });
    }
}

class SaleIQDesignations {

    constructor(wrapper) {

        this.wrapper = wrapper;

        this.page = frappe.ui.make_app_page({ parent: wrapper, title: 'Designation', single_column: true });

        this.list = [];

        this.byName = {};

        this.sel = null;

        this.collapsed = {};

        this.filter = 'All';

        this.q = '';

        this.mode = 'view';          // 'view' = details panel, 'form' = add / edit panel

        this.form = null;

        this.drag = null;            // name of the designation being dragged

        this.pop = null;             // open picker in the form: 'parent' | 'role' | null

        this.popQ = '';              // search text inside the open picker

        this.opts = { roles: [], brands: [], categories: [] };

        this.CC = {

            Management: ['#1a2033', '#ffffff'], Sales: ['#e8edff', '#2f4de0'], Technical: ['#f1e6fb', '#7a2fb8'],

            Support: ['#fff1d6', '#92400e'], Accounts: ['#e3f5ea', '#0f6b3a'], Purchase: ['#fde8e6', '#9b1c1c'],

            HR: ['#fce7f3', '#be185d'], Projects: ['#e0f2fe', '#0369a1'], Renewals: ['#ecfccb', '#3f6212'],

            Marketing: ['#fef3c7', '#92400e'], Operations: ['#f5f0e6', '#7c5a1c'], Admin: ['#eef0f5', '#3a4258'], IT: ['#e0e7ff', '#3730a3']

        };

        this.$root = null;

    }

    render() {

        const waitForContent = () => {

            const $content = $("#support-page-content");

            if (!$content.length) {

                setTimeout(waitForContent, 50);

                return;

            }

            if ($content.find(".dsg-wrap").length) {

                this.$content = $content;

                this.$root = $content.find(".dsg-wrap");

                this.cacheDomElements();

                this.setActiveSidebar();

                this.updateUrlRoute();

                this.load();

                return;

            }

            $content.empty().append(frappe.render_template('saleiq_designations', {}));

            this.$content = $content;

            this.$root = $content.find('.dsg-wrap');

            this.cacheDomElements();

            this.setActiveSidebar();

            this.updateUrlRoute();

            this.bind();

            this.loadOptions();

            this.load();

        };

        waitForContent();

    }

    cacheDomElements() {

        if (!this.$root) return;

        this.$filters = this.$root.find('.dsg-filters');

        this.$rows = this.$root.find('.dsg-rows');

        this.$detail = this.$root.find('.dsg-detail');

        this.$count = this.$root.find('.dsg-count');

        this.$modalBg = this.$root.find('.dsg-modal-bg');

        this.$modal = this.$root.find('.dsg-modal');

    }

    setActiveSidebar() {

        const route = frappe.get_route() || [];

        const baseRoute = route[0] === "app" ? (route[1] || "saleiq-designations") : (route[0] || "saleiq-designations");

        $(".side-nav-link").removeClass("active-menu");

        $(".side-nav-item").removeClass("active-menu-item");

        $(".menu-parent").removeClass("active");

        $(".side-nav-link[data-page]").each(function () {

            const linkPage = $(this).data("page");

            if (linkPage === baseRoute || linkPage === "saleiq-designations" || linkPage === "designations") {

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

                const targetPath = "/app/designations";

                if (window.location.pathname !== targetPath) {

                    window.history.replaceState(null, document.title, targetPath);

                }

            }

        } catch (e) {

            // Ignore URL history errors

        }

    }

    closeFormModal() {

        this.mode = 'view';

        this.form = null;

        this.renderPanel();

    }

    // ================= data =================

    load() {

        frappe.call(DSG_API + 'get_designations').then((r) => {

            this.list = r.message || [];

            this.byName = {};

            this.list.forEach((d) => { this.byName[d.name] = d; });

            if (!this.sel || !this.byName[this.sel]) this.sel = this.list.length ? this.list[0].name : null;

            this.renderView();

        });

    }
 
    loadOptions() {

        frappe.call(DSG_API + 'get_form_options').then((r) => {

            this.opts = r.message || { roles: [], brands: [], categories: [] };

            if (this.mode === 'form') this.renderPanel();

        });

    }
 
    // ================= helpers =================

    esc(s) { return frappe.utils.escape_html(s == null ? '' : String(s)); }

    kids(name) { return this.list.filter((d) => (d.siq_parent_designation || '') === name).map((d) => d.name); }

    roots() { return this.list.filter((d) => !d.siq_parent_designation || !this.byName[d.siq_parent_designation]).map((d) => d.name); }

    chain(name) {

        const out = []; let p = (this.byName[name] || {}).siq_parent_designation, n = 0;

        while (p && this.byName[p] && n < 30) { out.push(p); p = this.byName[p].siq_parent_designation; n++; }

        return out;

    }

    countBelow(name) { return this.kids(name).reduce((t, k) => t + 1 + this.countBelow(k), 0); }

    pill(cat) {

        if (!cat) return '';

        const c = this.CC[cat] || ['#eef0f5', '#3a4258'];

        return `<span class="dsg-pill" style="background:${c[0]};color:${c[1]}">${this.esc(cat || 'No category')}</span>`;

    }

    matches(d) {

        const q = this.q.trim().toLowerCase();

        return (this.filter === 'All' || d.siq_category === this.filter) && (!q || d.name.toLowerCase().includes(q));

    }

    // shown if it matches, or anything below it matches (so the path stays visible)

    visible(name) { return this.matches(this.byName[name]) || this.kids(name).some((k) => this.visible(k)); }
 
    // designations a designation may report to: not itself, not anything below it

    parentOptions(self) {

        const banned = {};

        const mark = (n) => { banned[n] = 1; this.kids(n).forEach(mark); };

        if (self) mark(self);

        const out = [];

        const walk = (n, depth) => { if (!banned[n]) out.push([n, depth]); this.kids(n).forEach((k) => walk(k, depth + 1)); };

        this.roots().forEach((r) => walk(r, 0));

        return out;

    }
 
    // ================= render view =================

    renderView() {

        if (!this.$count || !this.$count.length) return;

        this.$count.text(this.list.length);

        this.renderFilters();

        this.renderTree();

        this.renderPanel();

    }
 
    renderFilters() {

        const cats = ['All'].concat([...new Set(this.list.map((d) => d.siq_category).filter(Boolean))].sort());

        const show = cats.length > 1;

        this.$root.find('.dsg-tools-lb').toggle(show);

        this.$filters.html(show ? cats.map((c) =>

            `<button type="button" class="dsg-f ${this.filter === c ? 'on' : ''}" data-cat="${this.esc(c)}">${this.esc(c)}</button>`).join('') : '');

    }
 
    renderTree() {

        const searching = this.q.trim() !== '' || this.filter !== 'All';

        const rows = [];

        const walk = (name, depth) => {

            if (!this.visible(name)) return;

            rows.push(this.rowHtml(name, depth, searching));

            if (searching || !this.collapsed[name]) this.kids(name).forEach((k) => walk(k, depth + 1));

        };

        this.roots().forEach((r) => walk(r, 0));

        const noTree = this.list.length > 1 && !this.list.some((d) => d.siq_parent_designation);

        const hint = noTree ? '<div class="dsg-flat-hint">No reporting lines yet. Drag a designation onto the one it reports to, or use <b>Edit → Reports to</b>.</div>' : '';

        this.$rows.html(hint + (rows.join('') || '<div class="dsg-empty">No designation matches.</div>'));

    }
 
    renderPanel() {

        this.$detail.html(this.detailHtml());

        if (this.mode === 'form') { this.$modal.html(this.formHtml()); this.$modalBg.addClass('open'); }

        else { this.$modal.empty(); this.$modalBg.removeClass('open'); }

    }
 
    rowHtml(name, depth, searching) {

        const d = this.byName[name], ks = this.kids(name), open = searching || !this.collapsed[name];

        const guides = depth ? `<span class="dsg-guides" style="width:${depth * 26}px"></span>` : '';

        const tog = ks.length

            ? `<button type="button" class="dsg-tog" data-tog="${this.esc(name)}" aria-label="${open ? 'Collapse' : 'Expand'}">${open ? '▾' : '▸'}</button>`

            : '<span class="dsg-dot">•</span>';

        return `<div class="dsg-row ${this.sel === name ? 'sel' : ''}" role="treeitem" aria-selected="${this.sel === name}" draggable="true" data-name="${this.esc(name)}" title="Drag onto another designation to change who it reports to">

            ${guides}${tog}
<button type="button" class="dsg-name" data-pick="${this.esc(name)}">
<b>${this.esc(name)}</b>${this.pill(d.siq_category)}

                ${d.siq_is_head ? '<span class="dsg-head-tag">★ Head</span>' : ''}

                ${!open && ks.length ? `<span class="dsg-more">+${this.countBelow(name)} below</span>` : ''}
</button>
<button type="button" class="dsg-plus dsg-btn-below" data-of="${this.esc(name)}" title="Add a designation below ${this.esc(name)}" aria-label="Add below ${this.esc(name)}">+</button>
</div>`;

    }
 
    detailHtml() {

        const d = this.byName[this.sel];

        if (!d) return '<div class="dsg-empty">Select a designation.</div>';

        const ch = this.chain(d.name);

        const acc = [['Own', d.siq_acc_own], ['Reports to', d.siq_acc_reports_to], ['Team', d.siq_acc_team], ['Global', d.siq_acc_global]];

        const lim = Number(d.siq_approval_limit || 0);

        const kids = this.kids(d.name);

        return `
<div class="dsg-d-top">${this.pill(d.siq_category)}</div>
<h3 class="dsg-d-name">${this.esc(d.name)}</h3>
<div class="dsg-kv">
<span>Reports to</span><b>${this.esc(d.siq_parent_designation || '— Top level —')}</b>
<span>Level</span><span>Level ${ch.length + 1}${d.siq_is_head ? ' · ★ Head of ' + this.esc(d.siq_category || 'category') : ''}</span>
<span>Roles</span><span class="dsg-chips">${(d.roles || []).length

                    ? d.roles.map((r, i) => `<span class="dsg-chip ${i === 0 ? 'prim' : ''}">${i === 0 ? '★ ' : ''}${this.esc(r)}</span>`).join('')

                    : '<span class="dsg-warn">No roles yet — employees get no roles from this designation</span>'}</span>
<span>Approval limit</span><span>${lim >= 100 ? 'No limit' : lim > 0 ? 'Up to ' + lim + '% discount / terms change' : 'Cannot approve'}</span>
<span>Reporting line</span><span class="dsg-muted">${ch.length ? ch.map((c) => this.esc(c)).join(' → ') : 'Top of the tree'}</span>
<span>Below it</span><span class="dsg-muted">${kids.length ? kids.map((k) => this.esc(k)).join(', ') : 'Nothing'}</span>
<span>Employees</span><span>${d.employees || 0} active</span>
</div>
<div class="dsg-btns">
<button type="button" class="dsg-b dsg-b-blue dsg-btn-below" data-of="${this.esc(d.name)}">+ Add below</button>
<button type="button" class="dsg-b dsg-b-soft dsg-btn-above" data-of="${this.esc(d.name)}">+ Add above</button>
<button type="button" class="dsg-b dsg-b-white dsg-btn-edit" data-of="${this.esc(d.name)}">Edit</button>
<button type="button" class="dsg-b dsg-b-danger dsg-btn-del" data-of="${this.esc(d.name)}">Delete</button>
</div>`;

    }
 
    formHtml() {

        const f = this.form, o = this.opts;

        const lim = Number(f.limit || 0);

        const title = f.insert_above ? 'Add above ' + this.esc(f.insert_above) : f.is_new ? 'Add designation' : 'Edit designation';

        const sub = f.insert_above ? '<b>' + this.esc(f.insert_above) + '</b> will report to the new designation.'

            : f.is_new ? (f.parent ? 'It will report to <b>' + this.esc(f.parent) + '</b>.' : 'A new level at the top of the tree.')

            : this.esc(f.name);

        return `
<div class="dsg-m-head">
<div><h3 class="dsg-m-title">${title}</h3><div class="dsg-m-sub">${sub}</div></div>
<button type="button" class="dsg-m-x dsg-cancel" aria-label="Close">×</button>
</div>
<div class="dsg-m-body">

                ${f.err ? `<div class="dsg-err">${this.esc(f.err)}</div>` : ''}
 
                <section class="dsg-sec">
<div class="dsg-sec-h">Basics</div>
<label class="dsg-lb">Designation name
<input class="dsg-in dsg-in-name" ${f.is_new ? '' : 'disabled'} value="${this.esc(f.designation_name)}" placeholder="e.g. Senior Account Manager">

                        ${f.is_new ? '' : '<span class="dsg-hint">To rename, use Desk so employee records update.</span>'}
</label>
<div class="dsg-grid-21">
<div class="dsg-lb">Reports to
<div class="dsg-field">

                                ${this.parentFieldHtml(f)}

                                ${this.pop === 'parent' ? this.parentPopHtml(f) : ''}
</div>
</div>
<label class="dsg-lb">Category (optional)
<select class="dsg-in dsg-sel dsg-in-cat"><option value=""></option>${o.categories.map((c) => `<option ${f.category === c ? 'selected' : ''}>${this.esc(c)}</option>`).join('')}</select>
</label>
</div>

                    ${f.insert_above ? `<div class="dsg-route">${this.esc(f.parent || 'Top level')} <b>→</b> <b>new designation</b> <b>→</b> ${this.esc(f.insert_above)}</div>` : ''}
</section>
 
                <section class="dsg-sec">
<div class="dsg-sec-h">Roles <span class="dsg-hint">everyone with this designation gets these · ★ primary · click a role to make it primary</span></div>
<div class="dsg-chips dsg-rolechips">${this.roleChipsHtml(f)}</div>

                    ${this.pop === 'role' ? `<div class="dsg-field dsg-role-field">${this.rolePopHtml(f)}</div>` : ''}
</section>
 
                <section class="dsg-sec">
<div class="dsg-sec-h">Approvals</div>
<div class="dsg-grid-11">
<label class="dsg-lb">Discount / terms approval limit
<span class="dsg-pct"><input class="dsg-in dsg-in-limit" type="number" min="0" max="100" value="${lim}"><span>%</span></span>
<span class="dsg-hint">0 = cannot approve · 100 = no limit</span>
</label>
<label class="dsg-headbox"><input type="checkbox" class="dsg-in-head" ${f.is_head ? 'checked' : ''}>
<span><b>Head of department</b><span class="dsg-hint">Top person for ${this.esc(f.category || 'this category')}</span></span></label>
</div>
</section>
 
                <div class="dsg-m-note">Which records people see is not set here. It comes from their <b>role</b> (Role permissions), the <b>reporting line</b> (managers see their people's records) and each record's <b>Private / Team / Global</b> setting.</div>
</div>
<div class="dsg-m-foot">
<button type="button" class="dsg-b dsg-b-white dsg-cancel">Cancel</button>
<button type="button" class="dsg-b dsg-b-blue dsg-save" ${f.saving ? 'disabled' : ''}>${f.saving ? 'Saving…' : f.is_new ? 'Add designation' : 'Save changes'}</button>
</div>`;

    }
 
    // ---------- Reports to picker: grouped by category, each row shows whom it reports to ----------

    pathOf(name) { return this.chain(name).reverse().join(' › '); }
 
    parentFieldHtml(f) {

        const open = this.pop === 'parent';

        const main = f.parent

            ? `<b>${this.esc(f.parent)}</b><span class="dsg-pick-path">${this.esc(this.pathOf(f.parent) || 'Top level')}</span>`

            : '<b>— Top level —</b><span class="dsg-pick-path">Reports to no one</span>';

        return `<button type="button" class="dsg-pick dsg-pick-parent ${open ? 'open' : ''}" aria-expanded="${open}">
<span class="dsg-pick-main">${main}</span><span class="dsg-chev">${open ? '▴' : '▾'}</span></button>`;

    }
 
    parentPopHtml(f) {

        return `<div class="dsg-pop">
<div class="dsg-pop-search"><span>⌕</span><input class="dsg-pop-q" placeholder="Search designation…" value="${this.esc(this.popQ)}" aria-label="Search designation"></div>
<div class="dsg-pop-list">${this.parentListHtml(f)}</div>
<div class="dsg-pop-foot"><span>Grouped by category · type to search</span>
<button type="button" class="dsg-linkbtn dsg-popt-top">Top level (no one)</button></div>
</div>`;

    }
 
    parentListHtml(f) {

        const allowed = this.parentOptions(f.is_new ? (f.insert_above || null) : f.name).map(([n]) => n);

        const q = this.popQ.trim().toLowerCase();

        const names = allowed.filter((n) => !q || n.toLowerCase().includes(q));

        if (!names.length) return '<div class="dsg-empty">No designation matches.</div>';

        const order = this.opts.categories || [];

        const rank = (c) => (order.indexOf(c) < 0 ? 999 : order.indexOf(c));

        const groups = {};

        names.forEach((n) => { const c = (this.byName[n] || {}).siq_category || ''; (groups[c] = groups[c] || []).push(n); });

        return Object.keys(groups).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b)).map((c) =>

            `<div class="dsg-pop-group">${this.esc(c || 'Other')}</div>` + groups[c].sort().map((n) => {

                const p = (this.byName[n] || {}).siq_parent_designation;

                return `<button type="button" class="dsg-popt ${f.parent === n ? 'sel' : ''}" data-parent="${this.esc(n)}">
<b>${this.esc(n)}${f.parent === n ? ' ✓' : ''}</b><span>${p ? 'Reports to ' + this.esc(p) : 'Top level'}</span></button>`;

            }).join('')).join('');

    }
 
    // ---------- Roles picker: chips + "+ Add role" with search, suggested and all roles ----------

    roleChipsHtml(f) {

        const chips = f.roles.map((r, i) => `<span class="dsg-rsel ${i === 0 ? 'prim' : ''}">

            ${i === 0 ? '<span>★ ' + this.esc(r) + '</span>' : `<button type="button" class="dsg-star" data-prim="${this.esc(r)}" title="Make ${this.esc(r)} the primary role">${this.esc(r)}</button>`}
<button type="button" class="dsg-rx" data-rx="${this.esc(r)}" aria-label="Remove ${this.esc(r)}">×</button></span>`).join('');

        return (f.roles.length ? chips : '<span class="dsg-warn">No roles yet.</span>')

            + `<button type="button" class="dsg-addrole ${this.pop === 'role' ? 'open' : ''}">+ Add role</button>`;

    }
 
    rolePopHtml(f) {

        return `<div class="dsg-pop dsg-pop-role">
<div class="dsg-pop-search"><span>⌕</span><input class="dsg-pop-q" placeholder="Search roles…" value="${this.esc(this.popQ)}" aria-label="Search roles"></div>
<div class="dsg-pop-list">${this.roleListHtml(f)}</div>
<div class="dsg-pop-foot"><span class="dsg-pop-count">${f.roles.length} ticked · the first becomes ★ primary</span>
<button type="button" class="dsg-linkbtn dsg-pop-done">Done</button></div>
</div>`;

    }
 
    roleListHtml(f) {

        const q = this.popQ.trim().toLowerCase();

        const cat = f.category || (this.byName[f.parent] || {}).siq_category || '';

        const sugg = [];   // roles already used by designations in the same category

        if (cat) this.list.forEach((d) => { if (d.siq_category === cat) (d.roles || []).forEach((r) => { if (sugg.indexOf(r) < 0) sugg.push(r); }); });

        const all = [...new Set(f.roles.concat(this.opts.roles || []))];

        const match = (r) => !q || r.toLowerCase().includes(q);

        const row = (r) => {

            const on = f.roles.indexOf(r) >= 0;

            return `<button type="button" class="dsg-ropt" data-role="${this.esc(r)}" aria-pressed="${on}"><span class="dsg-cb ${on ? 'on' : ''}">${on ? '✓' : ''}</span><span>${this.esc(r)}</span></button>`;

        };

        const s1 = sugg.filter(match), s2 = all.filter((r) => sugg.indexOf(r) < 0 && match(r)).sort();

        if (!s1.length && !s2.length) return '<div class="dsg-empty">No role matches.</div>';

        return (s1.length ? `<div class="dsg-pop-group">Suggested for ${this.esc(cat)}</div>` + s1.map(row).join('') : '')

            + (s2.length ? `<div class="dsg-pop-group">${s1.length ? 'All roles' : 'Roles'}</div>` + s2.map(row).join('') : '');

    }
 
    // update chips, list and count without redrawing the popup (keeps the search box focused)

    refreshRolePicker() {

        const f = this.form;

        this.$modal.find('.dsg-rolechips').html(this.roleChipsHtml(f));

        this.$modal.find('.dsg-pop-list').html(this.roleListHtml(f));

        this.$modal.find('.dsg-pop-count').text(f.roles.length + ' ticked · the first becomes ★ primary');

    }
 
    // ================= form actions =================

    openForm(f) {

        this.mode = 'form';

        this.pop = null; this.popQ = '';

        this.form = Object.assign({

            is_new: true, name: null, designation_name: '', category: '', parent: '', is_head: 0, limit: 0,

            acc: { own: 1, reports_to: 0, team: 0, global: 0 }, roles: ['Employee'], brands: [], insert_above: '', err: '', saving: false

        }, f);

        this.renderPanel();

        if (this.form.is_new) this.$modal.find('.dsg-in-name').trigger('focus');

    }
 
    editForm(name) {

        const d = this.byName[name];

        this.openForm({

            is_new: false, name: d.name, designation_name: d.name, category: d.siq_category || '',

            parent: d.siq_parent_designation || '', is_head: d.siq_is_head ? 1 : 0, limit: Number(d.siq_approval_limit || 0),

            acc: { own: d.siq_acc_own ? 1 : 0, reports_to: d.siq_acc_reports_to ? 1 : 0, team: d.siq_acc_team ? 1 : 0, global: d.siq_acc_global ? 1 : 0 },

            roles: (d.roles || []).slice(), brands: (d.brands || []).slice()

        });

    }
 
    saveForm() {

        const f = this.form;

        const lim = Number(f.limit);

        if (f.is_new && !String(f.designation_name || '').trim()) { f.err = 'Enter a designation name'; return this.renderPanel(); }

        if (!f.roles.length) { f.err = 'Pick at least one role'; return this.renderPanel(); }

        if (isNaN(lim) || lim < 0 || lim > 100) { f.err = 'Approval limit must be between 0 and 100'; return this.renderPanel(); }

        f.err = ''; f.saving = true; this.renderPanel();

        frappe.call({

            method: DSG_API + 'save_designation',

            args: { data: JSON.stringify({

                is_new: f.is_new ? 1 : 0, name: f.name, designation_name: String(f.designation_name || '').trim(),

                category: f.category, parent: f.parent, is_head: f.is_head, limit: lim, acc: f.acc, roles: f.roles,

                insert_above: f.insert_above || ''

            }) },

            freeze: true

        }).then((r) => {

            frappe.show_alert({ message: (f.is_new ? 'Added ' : 'Saved ') + r.message, indicator: 'green' });

            this.sel = r.message; this.mode = 'view'; this.form = null;

            if (f.parent) this.collapsed[f.parent] = false;

            this.load();

        }).catch(() => { if (this.form) { this.form.saving = false; this.renderPanel(); } });

    }
 
    // ================= events (bound once, delegated) =================

    bind() {

        if (!this.$root || !this.$root.length) return;

        const $r = this.$root, F = () => this.form;

        $r.off();
 
        // tree

        $r.on('click', '.dsg-name', (e) => { this.sel = $(e.currentTarget).attr('data-pick'); this.mode = 'view'; this.form = null; this.renderTree(); this.renderPanel(); });

        $r.on('click', '.dsg-tog', (e) => { const n = $(e.currentTarget).attr('data-tog'); this.collapsed[n] = !this.collapsed[n]; this.renderTree(); });

        $r.on('click', '.dsg-f', (e) => { this.filter = $(e.currentTarget).attr('data-cat'); this.renderFilters(); this.renderTree(); });

        $r.on('input', '.dsg-search', frappe.utils.debounce((e) => { this.q = e.target.value; this.renderTree(); }, 250));
 
        // open the panel

        $r.on('click', '.dsg-btn-add', () => this.openForm({ parent: '' }));

        $r.on('click', '.dsg-btn-below', (e) => { const p = $(e.currentTarget).attr('data-of'); this.openForm({ parent: p, category: (this.byName[p] || {}).siq_category || '' }); });

        $r.on('click', '.dsg-btn-edit', (e) => this.editForm($(e.currentTarget).attr('data-of')));

        $r.on('click', '.dsg-btn-above', (e) => {

            const n = $(e.currentTarget).attr('data-of'), d = this.byName[n] || {};

            this.openForm({ parent: d.siq_parent_designation || '', category: d.siq_category || '', insert_above: n });

        });

        $r.on('click', '.dsg-expand', () => { this.collapsed = {}; this.renderTree(); });

        $r.on('click', '.dsg-cancel', () => { this.mode = 'view'; this.form = null; this.renderPanel(); });
 
        // form fields (text inputs keep state without re-rendering, so the cursor stays)

        $r.on('input', '.dsg-in-name', (e) => { F().designation_name = e.target.value; });

        $r.on('input', '.dsg-in-limit', (e) => { F().limit = e.target.value; });

        $r.on('change', '.dsg-in-cat', (e) => { F().category = e.target.value; this.renderPanel(); });

        $r.on('change', '.dsg-in-parent', (e) => { F().parent = e.target.value; });

        $r.on('change', '.dsg-in-head', (e) => { F().is_head = e.target.checked ? 1 : 0; });

        $r.on('click', '.dsg-rx', (e) => { const r = $(e.currentTarget).attr('data-rx'); F().roles = F().roles.filter((x) => x !== r); this.pop === 'role' ? this.refreshRolePicker() : this.renderPanel(); });
 
        // pickers inside the form

        $r.on('click', '.dsg-pick-parent', () => { this.pop = this.pop === 'parent' ? null : 'parent'; this.popQ = ''; this.renderPanel(); this.$modal.find('.dsg-pop-q').trigger('focus'); });

        $r.on('click', '.dsg-addrole', () => { this.pop = this.pop === 'role' ? null : 'role'; this.popQ = ''; this.renderPanel(); this.$modal.find('.dsg-pop-q').trigger('focus'); });

        $r.on('input', '.dsg-pop-q', (e) => {

            this.popQ = e.target.value;

            this.$modal.find('.dsg-pop-list').html(this.pop === 'parent' ? this.parentListHtml(F()) : this.roleListHtml(F()));

        });

        $r.on('click', '.dsg-popt', (e) => {

            const p = $(e.currentTarget).attr('data-parent'), f = F();

            f.parent = p;

            if (!f.category) f.category = (this.byName[p] || {}).siq_category || '';

            this.pop = null; this.renderPanel();

        });

        $r.on('click', '.dsg-popt-top', () => { F().parent = ''; this.pop = null; this.renderPanel(); });

        $r.on('click', '.dsg-ropt', (e) => {

            const r = $(e.currentTarget).attr('data-role'), f = F();

            f.roles = f.roles.indexOf(r) >= 0 ? f.roles.filter((x) => x !== r) : f.roles.concat([r]);

            this.refreshRolePicker();

            this.$modal.find('.dsg-pop-q').trigger('focus');

        });

        $r.on('click', '.dsg-pop-done', () => { this.pop = null; this.renderPanel(); });

        // a click anywhere else in the popup closes an open picker

        $r.on('mousedown', '.dsg-modal', (e) => {

            if (this.pop && !$(e.target).closest('.dsg-pop, .dsg-pick-parent, .dsg-addrole').length) { this.pop = null; this.renderPanel(); }

        });

        $r.on('click', '.dsg-star', (e) => { const r = $(e.currentTarget).attr('data-prim'), f = F(); f.roles = [r].concat(f.roles.filter((x) => x !== r)); this.renderPanel(); });

        $r.on('click', '.dsg-ac2', (e) => { const k = $(e.currentTarget).attr('data-acc'); F().acc[k] = F().acc[k] ? 0 : 1; this.renderPanel(); });

        $r.on('click', '.dsg-save', () => this.saveForm());
 
        // delete

        $r.on('click', '.dsg-btn-del', (e) => this.deleteDesignation($(e.currentTarget).attr('data-of')));
 
        // drag & drop: drop on a row = report to it; drop on the top box = top level

        $r.on('dragstart', '.dsg-row', (e) => {

            this.drag = $(e.currentTarget).attr('data-name');

            try { e.originalEvent.dataTransfer.setData('text/plain', this.drag); e.originalEvent.dataTransfer.effectAllowed = 'move'; } catch (er) { /* ignore */ }

            $(e.currentTarget).addClass('dragging'); this.$root.addClass('dsg-dragging');

        });

        $r.on('dragend', '.dsg-row', () => this.endDrag());

        $r.on('dragover', '.dsg-row', (e) => {

            const t = $(e.currentTarget).attr('data-name');

            if (this.canDrop(this.drag, t)) { e.preventDefault(); this.$rows.find('.dsg-row.over').not(e.currentTarget).removeClass('over'); $(e.currentTarget).addClass('over'); }

        });

        $r.on('dragleave', '.dsg-row', (e) => $(e.currentTarget).removeClass('over'));

        $r.on('drop', '.dsg-row', (e) => { e.preventDefault(); const t = $(e.currentTarget).attr('data-name'); const d = this.drag; this.endDrag(); if (this.canDrop(d, t)) this.move(d, t); });

        $r.on('dragover', '.dsg-drop-top', (e) => { if (this.drag && (this.byName[this.drag] || {}).siq_parent_designation) { e.preventDefault(); $(e.currentTarget).addClass('over'); } });

        $r.on('dragleave', '.dsg-drop-top', (e) => $(e.currentTarget).removeClass('over'));

        $r.on('drop', '.dsg-drop-top', (e) => { e.preventDefault(); const d = this.drag; this.endDrag(); if (d) this.move(d, ''); });

    }
 
    // ================= part 3: move & delete =================

    canDrop(dragged, target) {

        if (!dragged || !target || dragged === target) return false;

        if ((this.byName[dragged] || {}).siq_parent_designation === target) return false;   // already reports there

        let p = target, n = 0;                                                              // target must not be below dragged

        while (p && n < 50) { if (p === dragged) return false; p = (this.byName[p] || {}).siq_parent_designation; n++; }

        return true;

    }
 
    endDrag() {

        this.drag = null;

        this.$root.removeClass('dsg-dragging');

        this.$root.find('.dsg-row.dragging, .dsg-row.over, .dsg-drop-top.over').removeClass('dragging over');

    }
 
    move(name, parent) {

        frappe.call({ method: DSG_API + 'move_designation', args: { name, parent }, freeze: true }).then(() => {

            frappe.show_alert({ message: parent ? name + ' now reports to ' + parent : name + ' is now top level', indicator: 'green' });

            this.sel = name; this.mode = 'view'; this.form = null;

            if (parent) this.collapsed[parent] = false;

            this.load();

        });

    }
 
    deleteDesignation(name) {

        const d = this.byName[name]; if (!d) return;

        if (d.employees) {

            frappe.msgprint({ title: 'Cannot delete', indicator: 'orange',

                message: `<b>${this.esc(name)}</b> still has ${d.employees} active employee(s). Change their designation first.` });

            return;

        }

        const below = this.kids(name);

        const msg = `Delete <b>${this.esc(name)}</b>?` + (below.length

            ? `<br><br>${below.map((k) => this.esc(k)).join(', ')} will move up to report to <b>${this.esc(d.siq_parent_designation || 'top level')}</b>.` : '');

        frappe.confirm(msg, () => {

            frappe.call({ method: DSG_API + 'delete_designation', args: { name }, freeze: true }).then(() => {

                frappe.show_alert({ message: 'Deleted ' + name, indicator: 'green' });

                this.sel = d.siq_parent_designation || null; this.mode = 'view'; this.form = null;

                this.load();

            });

        });

    }

}
 