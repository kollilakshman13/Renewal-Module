// renewal_module/custom_module/page/saleiq_role_permissi/saleiq_role_permissi.js

// Layout: saleiq_role_permissi.html · styles: saleiq_role_permissi.css · server: saleiq_role_permissi.py

// People get Role Profiles; a profile is a group of roles. permissi are set per role inside the profile

// and saved into Frappe's Custom DocPerm (permlevel 0), the same place as the standard Role permissi Manager.
 
const RP_API = 'renewal_module.custom_module.page.saleiq_role_permissi.saleiq_role_permissi.';

const RP_TICKS = [['read', 'View'], ['create', 'Create'], ['write', 'Edit'], ['delete', 'Delete'], ['submit', 'Submit'], ['cancel', 'Cancel'],

    ['print', 'Print'], ['email', 'Email'], ['export', 'Export'], ['import', 'Import'], ['report', 'Report'], ['share', 'Share']];

const RP_PRESET = {

    read: ['read', 'print', 'report'],

    normal: ['read', 'create', 'write', 'submit', 'print', 'email', 'report', 'share'],

    full: RP_TICKS.map(([k]) => k)

};

const RP_LVL = { None: 0, Own: 1, All: 2 };
 
frappe.provide("frappe.pages");

var current_rp_page_wrapper = frappe.pages['role-permission'] || frappe.pages['saleiq-role-permissi'];
if (current_rp_page_wrapper) {
    frappe.pages['saleiq-role-permissi'] = frappe.pages['saleiq-role-permissi'] || current_rp_page_wrapper;
    frappe.pages['role-permission'] = frappe.pages['role-permission'] || current_rp_page_wrapper;
}

var on_page_load_rp = function (wrapper) {
    frappe.saleiq_role_permissi_page = new SaleIQRolePerms(wrapper);
};

var on_page_show_rp = function (wrapper) {
    const pageWrapper = wrapper || $(".page")[0] || document.body;
    $("body").attr("data-route", "saleiq-role-permissi");
    ensureSaleIQRolePermsAssets();
    bindSaleIQRolePermsModalCloseHandlers();
    bindSaleIQRolePermsRouterHandler();

    // Map /app/role-permission route to saleiq-role-permissi
    frappe.re_route = frappe.re_route || {};
    frappe.re_route["role-permission"] = "saleiq-role-permissi";

    // Display /app/role-permission in browser address bar
    if (window.history && window.history.replaceState) {
        window.history.replaceState(null, document.title, "/app/role-permission");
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
            if (!frappe.saleiq_role_permissi_page || frappe.saleiq_role_permissi_page.wrapper !== pageWrapper) {
                frappe.saleiq_role_permissi_page = new SaleIQRolePerms(pageWrapper);
            }
            frappe.saleiq_role_permissi_page.mount();
            frappe.saleiq_role_permissi_page.updateUrlRoute();
        });
    });
};

['saleiq-role-permissi', 'role-permission'].forEach(function (pageName) {
    if (frappe.pages[pageName]) {
        frappe.pages[pageName].on_page_load = on_page_load_rp;
        frappe.pages[pageName].on_page_show = on_page_show_rp;
    }
});

function ensureSaleIQRolePermsAssets() {
    if (!document.querySelector('link[data-saleiq-rp-fonts="1"]')) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
        link.setAttribute("data-saleiq-rp-fonts", "1");
        link.media = "print";
        link.onload = function () { this.media = "all"; };
        document.head.appendChild(link);
    }
}

let saleiqRolePermsModalCloseHandlersBound = false;
function bindSaleIQRolePermsModalCloseHandlers() {
    if (saleiqRolePermsModalCloseHandlersBound) return;
    saleiqRolePermsModalCloseHandlersBound = true;

    $(document).on("click", ".rp-modal-bg", function (e) {
        if ($(e.target).hasClass("rp-modal-bg") && frappe.saleiq_role_permissi_page) {
            frappe.saleiq_role_permissi_page.closeModal();
        }
    });

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && frappe.saleiq_role_permissi_page && frappe.saleiq_role_permissi_page.modal) {
            frappe.saleiq_role_permissi_page.closeModal();
        }
    }, true);
}

let saleiqRolePermsRouterBound = false;
function bindSaleIQRolePermsRouterHandler() {
    if (saleiqRolePermsRouterBound) return;
    saleiqRolePermsRouterBound = true;
    if (frappe.router && frappe.router.on) {
        frappe.router.on("change", () => {
            const route = frappe.get_route();
            const isMatch = route && (
                route[0] === "saleiq-role-permissi" || (route[0] === "app" && route[1] === "saleiq-role-permissi") ||
                route[0] === "role-permission" || (route[0] === "app" && route[1] === "role-permission") 
            );
            if (isMatch && frappe.saleiq_role_permissi_page) {
                frappe.saleiq_role_permissi_page.setActiveSidebar();
                frappe.saleiq_role_permissi_page.updateUrlRoute();
                frappe.saleiq_role_permissi_page.loadAll();
            }
        });
    }
}

class SaleIQRolePerms {

    constructor(wrapper) {

        this.wrapper = wrapper;

        this.page = frappe.ui.make_app_page({ parent: wrapper, title: '', single_column: true });

        this.roles = []; this.profiles = []; this.multi = false;

        this.prof = null;          // selected role profile (null = a role that is in no profile)

        this.sel = null;           // selected role (tab)

        this.combined = false;     // Combined (read only) tab

        this.combo = null;         // combined data

        this.q = ''; this.showLoose = false;

        this.data = null; this.orig = {}; this.cur = {}; this.info = {};

        this.added = []; this.showOthers = false; this.selRow = null;

        this.modal = null; this.mform = {};

        this.$root = null;

    }

    mount() {

        const waitForContent = () => {

            const $content = $("#support-page-content");

            if (!$content.length) {

                setTimeout(waitForContent, 50);

                return;

            }

            if ($content.find(".rp-wrap").length) {

                this.$content = $content;

                this.$root = $content.find(".rp-wrap");

                this.cacheDomElements();

                this.setActiveSidebar();

                this.updateUrlRoute();

                this.loadAll();

                return;

            }

            $content.empty().append(frappe.render_template('saleiq_role_permissi', {}));

            this.$content = $content;

            this.$root = $content.find('.rp-wrap');

            this.cacheDomElements();

            this.setActiveSidebar();

            this.updateUrlRoute();

            this.bind();

            this.loadAll();

        };

        waitForContent();

    }

    cacheDomElements() {

        if (!this.$root) return;

        this.$list = this.$root.find('.rp-role-list');

        this.$grid = this.$root.find('.rp-grid-card');

        this.$bar = this.$root.find('.rp-bar');

        this.$modalBg = this.$root.find('.rp-modal-bg');

        this.$modal = this.$root.find('.rp-modal');

    }

    setActiveSidebar() {

        const route = frappe.get_route() || [];

        const baseRoute = route[0] === "app" ? (route[1] || "saleiq-role-permissi") : (route[0] || "saleiq-role-permissi");

        $(".side-nav-link").removeClass("active-menu");

        $(".side-nav-item").removeClass("active-menu-item");

        $(".menu-parent").removeClass("active");

        $(".side-nav-link[data-page]").each(function () {

            const linkPage = $(this).data("page");

            if (linkPage === baseRoute || linkPage === "saleiq-role-permissi" || ((baseRoute === "role-permission") && linkPage === "saleiq-role-permissi")) {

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

                const targetPath = "/app/role-permission";

                if (window.location.pathname !== targetPath) {

                    window.history.replaceState(null, document.title, targetPath);

                }

            }

        } catch (e) {

            console.warn("[SaleIQRolePerms] Could not update URL route:", e);

        }

    }
 
    // ================= data =================

    loadAll(selectProfile, selectRole) {

        return Promise.all([frappe.call(RP_API + 'get_roles'), frappe.call(RP_API + 'get_profiles')]).then(([r1, r2]) => {

            this.roles = r1.message || [];

            this.profiles = (r2.message || {}).profiles || [];

            this.multi = !!(r2.message || {}).multi;

            const p = this.profiles.find((x) => x.name === (selectProfile || this.prof)) || this.profiles[0];

            if (p) this.openProfile(p.name, selectRole, true);

            else { const r = this.looseRoles()[0]; if (r) this.openRole(r.name, true, null); else this.renderList(); }

        });

    }
 
    openProfile(name, role, force) {

        const p = this.profiles.find((x) => x.name === name); if (!p) return;

        const first = role && p.roles.indexOf(role) >= 0 ? role : (p.roles.find((r) => !this.isLocked(r)) || p.roles[0]);

        if (!first) { this.prof = name; this.sel = null; this.combined = false; this.data = null; this.renderList(); return this.render(); }

        this.openRole(first, force, name);

    }
 
    openRole(role, force, prof) {

        if (!role) return;

        const go = () => {

            this.prof = prof === undefined ? this.prof : prof;

            this.sel = role; this.combined = false; this.added = []; this.showOthers = false; this.selRow = null;

            this.renderList();

            this.$grid.html('<div class="rp-empty">Loading…</div>');

            frappe.call({ method: RP_API + 'get_role_perms', args: { role } }).then((r) => {

                this.data = r.message; this.orig = {}; this.cur = {}; this.info = {};

                [].concat(...this.data.groups.map((g) => g.docs), this.data.others).forEach((d) => this.keep(d));

                this.render();

            });

        };

        if (!force && this.changes().length) frappe.confirm('Discard the unsaved changes to <b>' + this.esc(this.sel) + '</b>?', go);

        else go();

    }
 
    openCombined() {

        const go = () => {

            const p = this.profile(); if (!p) return;

            this.combined = true; this.selRow = null;

            this.$grid.html('<div class="rp-empty">Loading…</div>'); this.renderBar();

            Promise.all(p.roles.map((r) => frappe.call({ method: RP_API + 'get_role_perms', args: { role: r } }))).then((rs) => {

                this.combo = this.combine(p.roles, rs.map((x) => x.message));

                this.render();

            });

        };

        if (this.changes().length) frappe.confirm('Discard the unsaved changes to <b>' + this.esc(this.sel) + '</b>?', () => { this.discard(); go(); });

        else go();

    }
 
    // Best level and every tick that any role in the profile gives, with where it comes from.

    combine(roles, datas) {

        const groups = [], seen = {}, out = {};

        datas.forEach((d, i) => {

            const all = [].concat(...d.groups.map((g) => g.docs.map((x) => Object.assign({ group: g.group }, x))), d.others.map((x) => Object.assign({ group: 'Other documents' }, x)));

            all.forEach((x) => {

                if (!out[x.doctype]) { out[x.doctype] = { info: x, level: 'None', ticks: {}, from: {} }; if (!seen[x.group]) { seen[x.group] = []; groups.push(x.group); } seen[x.group].push(x.doctype); }

                const o = out[x.doctype];

                if (x.level === 'None') return;

                if (RP_LVL[x.level] > RP_LVL[o.level]) o.level = x.level;

                RP_TICKS.forEach(([k]) => { if (x.ticks[k]) { o.ticks[k] = 1; (o.from[k] = o.from[k] || []).push(roles[i]); } });

            });

        });

        return { groups: groups.map((g) => ({ group: g, docs: seen[g] })), docs: out };

    }
 
    keep(d) {

        this.info[d.doctype] = d;

        this.orig[d.doctype] = { level: d.level, ticks: Object.assign({}, d.ticks) };

        this.cur[d.doctype] = { level: d.level, ticks: Object.assign({}, d.ticks) };

    }
 
    // ================= helpers =================

    esc(s) { return frappe.utils.escape_html(s == null ? '' : String(s)); }

    role(name) { return this.roles.find((r) => r.name === (name || this.sel)) || {}; }

    profile() { return this.profiles.find((p) => p.name === this.prof) || null; }

    isLocked(r) { return !!this.role(r).locked; }

    locked() { return !!(this.data && this.data.locked); }

    na(dt, k, info) { const i = info || this.info[dt] || {}; return ((k === 'submit' || k === 'cancel') && !i.submittable) || (k === 'import' && !i.importable); }

    profilesOf(role) { return this.profiles.filter((p) => p.roles.indexOf(role) >= 0); }

    looseRoles() { const inP = {}; this.profiles.forEach((p) => p.roles.forEach((r) => { inP[r] = 1; })); return this.roles.filter((r) => !inP[r.name]); }

    label(dt) { return { 'Issue': 'Tickets', 'Renewal List': 'Renewals', 'ORC List': 'ORC', 'Customer Order Form': 'COF' }[dt] || dt; }
 
    changes() {

        if (this.combined) return [];

        const out = [];

        Object.keys(this.cur).forEach((dt) => {

            const a = this.orig[dt], b = this.cur[dt], ch = [];

            if (a.level !== b.level) ch.push(['Records', a.level, b.level]);

            if (b.level !== 'None') RP_TICKS.forEach(([k, lb]) => { if (!!a.ticks[k] !== !!b.ticks[k] && !this.na(dt, k)) ch.push([lb, !!a.ticks[k], !!b.ticks[k]]); });

            if (ch.length) out.push({ doctype: dt, ch });

        });

        return out;

    }

    discard() { Object.keys(this.orig).forEach((dt) => { this.cur[dt] = JSON.parse(JSON.stringify(this.orig[dt])); }); }
 
    // ================= render: left list =================

    renderList() {

        const q = this.q.trim().toLowerCase();

        const ps = this.profiles.filter((p) => !q || (p.name + ' ' + p.roles.join(' ')).toLowerCase().includes(q));

        const prow = (p) => `<button type="button" class="rp-role ${this.prof === p.name ? 'sel' : ''}" data-profile="${this.esc(p.name)}">
<span><b>${this.esc(p.name)}</b><small>${this.esc(p.roles.slice(0, 3).join(' · ') + (p.roles.length > 3 ? ' · +' + (p.roles.length - 3) : '') || 'No roles yet')}</small></span>

            ${this.prof === p.name && this.changes().length ? '<span class="rp-dot" title="Unsaved changes"></span>' : ''}
<span class="rp-cnt" title="Active logins with this profile">${p.users}</span></button>`;

        const loose = this.looseRoles().filter((r) => !q || r.name.toLowerCase().includes(q));

        const rrow = (r) => `<button type="button" class="rp-role ${!this.prof && this.sel === r.name ? 'sel' : ''}" data-role="${this.esc(r.name)}">
<span><b>${this.esc(r.name)}${r.locked ? ' 🔒' : ''}</b><small>${this.esc(r.is_custom ? 'Custom role' : 'Standard role')}</small></span>
<span class="rp-cnt" title="Active logins with this role">${r.users}</span></button>`;

        const showLoose = this.showLoose || (q && loose.length) || (!this.prof && this.sel);

        this.$list.html(

            (ps.length ? '<div class="rp-grp">Role profiles</div>' + ps.map(prow).join('') : `<div class="rp-empty">${this.profiles.length ? 'No profile matches.' : 'No role profiles yet. Click <b>+ New role profile</b>.'}</div>`)

            + (loose.length ? `<div class="rp-grp">Roles not in any profile · ${loose.length} <button type="button" class="rp-linkbtn rp-toggle-loose" style="min-height:0;font-size:11px;margin-left:4px;text-transform:none;letter-spacing:0">${showLoose ? 'Hide' : 'Show'}</button></div>`

                + (showLoose ? loose.map(rrow).join('') : '') : '')

            + '<div class="rp-muted" style="font-size:11.5px;padding:8px 12px 4px">The number is how many active logins have the profile.</div>');

    }
 
    // ================= render: grid =================

    render() {

        const p = this.profile();

        const head = this.headHtml(p);

        if (p && !this.sel && !this.combined) {

            this.$grid.html(head + '<div class="rp-empty">This profile has no roles yet. Click <b>Edit roles in profile</b> to add them.</div>');

            this.renderBar(); this.renderList(); return;

        }

        if (this.combined) { this.$grid.html(head + this.comboHtml()); this.renderBar(); this.renderList(); return; }
 
        const d = this.data, lock = this.locked();

        const rowsFor = (docs) => docs.map((x) => this.rowHtml(x.doctype, lock)).join('');

        const span = RP_TICKS.length + 3;

        let body = d.groups.map((g) => `<tr class="grp"><td colspan="${span}">${this.esc(g.group)}</td></tr>` + rowsFor(g.docs)).join('');

        if (this.added.length) body += `<tr class="grp"><td colspan="${span}">Added now</td></tr>` + rowsFor(this.added.map((dt) => ({ doctype: dt })));

        if (d.others.length) {

            body += `<tr class="grp"><td colspan="${span}">Other documents this role can open · ${d.others.length}
<button type="button" class="rp-b rp-b-white rp-b-sm rp-toggle-others">${this.showOthers ? 'Hide' : 'Show'}</button></td></tr>`;

            if (this.showOthers) body += rowsFor(d.others);

        }

        const R = this.role(), inP = this.profilesOf(this.sel);

        const warn = lock ? `<div class="rp-lock">${this.esc(this.sel)} is a system role and cannot be changed here.</div>`

            : `<div class="rp-warnbar"><span>You are editing the role <b>${this.esc(this.sel)}</b>.${inP.length > 1

                ? ' It is also in <b>' + this.esc(inP.filter((x) => x.name !== this.prof).map((x) => x.name).join(', ')) + '</b>, so changes reach <b>' + (R.users || 0) + ' logins</b>.'

                : ' Changes reach <b>' + (R.users || 0) + ' login' + (R.users === 1 ? '' : 's') + '</b>.'}</span><span class="rp-sp"></span>
<span class="rp-g-lb">Quick set${this.selRow ? ' ' + this.esc(this.label(this.selRow)) : ' row'}:</span>

                ${['read', 'normal', 'full'].map((k) => `<button type="button" class="rp-b rp-b-white rp-b-sm rp-preset" data-p="${k}" ${this.selRow ? '' : 'disabled title="Click a document name first"'}>${{ read: 'Read only', normal: 'Normal', full: 'Full' }[k]}</button>`).join('')}
<button type="button" class="rp-b rp-b-soft rp-b-sm rp-open-copy">Copy from role…</button></div>`;

        this.$grid.html(head + warn + `
<div class="rp-scroll"><table class="rp-t"><thead><tr><th>Document</th><th>Records</th>${RP_TICKS.map(([, lb]) => `<th>${lb}</th>`).join('')}<th></th></tr></thead>
<tbody>${body}</tbody></table></div>
<div class="rp-g-foot"><span>Click a document name to pick it for Quick set. Dashed box = not possible for this document. <span class="rp-wf">Workflow</span> = this role can move the status in its workflow.</span></div>`);

        this.renderBar(); this.renderList();

    }
 
    headHtml(p) {

        const lockAll = this.combined || this.locked();

        const tabs = p ? `<div class="rp-tabs"><span class="rp-g-lb">Roles in this profile</span>

                ${p.roles.map((r) => `<button type="button" class="rp-tab ${!this.combined && this.sel === r ? 'on' : ''}" data-tab="${this.esc(r)}">${this.esc(r)}${this.isLocked(r) ? ' 🔒' : ''}</button>`).join('')}

                ${p.roles.length > 1 ? `<button type="button" class="rp-tab combo ${this.combined ? 'on' : ''}" data-combined="1">Combined (read only)</button>` : ''}</div>` : '';

        const sub = p

            ? 'Role profile' + (p.designations && p.designations.length ? ' · given by ' + p.designations.length + ' designation' + (p.designations.length > 1 ? 's' : '') + ': ' + this.esc(p.designations.join(', ')) : '') + ' · ' + p.users + ' login' + (p.users === 1 ? '' : 's')

            : 'Role · not in any profile · ' + (this.role().users || 0) + ' logins';

        return `<div class="rp-g-head">
<div style="flex:1 1 320px;min-width:0"><h3 class="rp-g-name">${this.esc(p ? p.name : this.sel)}</h3><div class="rp-g-sub">${sub}</div></div>

                ${!lockAll && this.sel ? '<button type="button" class="rp-b rp-b-soft rp-b-sm rp-open-add">+ Add document</button>' : ''}

                ${p ? '<button type="button" class="rp-b rp-b-blue rp-b-sm rp-open-edit">Edit roles in profile</button>' : ''}
</div>${tabs}`;

    }
 
    rowHtml(dt, lock) {

        const c = this.cur[dt], o = this.orig[dt], i = this.info[dt] || {};

        const changed = JSON.stringify(c) !== JSON.stringify(o);

        const dis = lock ? 'disabled' : '';

        const lv = ['All', 'Own', 'None'].map((l) => `<button type="button" class="${c.level === l ? 'on' : ''} ${l === 'None' ? 'none' : ''}" data-lvl="${l}" data-dt="${this.esc(dt)}" ${dis}>${l}</button>`).join('');

        const ticks = RP_TICKS.map(([k, lb]) => {

            if (this.na(dt, k)) return '<td><span class="rp-tick na" title="Not possible for this document"></span></td>';

            const on = c.level !== 'None' && c.ticks[k], ch = c.level !== 'None' && !!o.ticks[k] !== !!c.ticks[k];

            return `<td><button type="button" class="rp-tick ${on ? 'on' : ''} ${ch ? 'chg' : ''}" data-tick="${k}" data-dt="${this.esc(dt)}" aria-label="${lb} ${this.esc(dt)}" ${dis}>${on ? '✓' : ''}</button></td>`;

        }).join('');

        const wf = i.workflow && i.workflow.role_can_move ? '<span class="rp-wf" title="Allowed in the ' + this.esc(i.workflow.name) + ' workflow">Workflow</span>' : '';

        const sub = [dt, i.submittable ? 'submittable' : ''].filter(Boolean).join(' · ');

        return `<tr class="${c.level === 'None' ? 'off' : ''} ${changed ? 'chg' : ''} ${this.selRow === dt ? 'sel-row' : ''}">
<td class="rp-dt"><a href="#" class="rp-pickrow" data-dt="${this.esc(dt)}" style="color:inherit;text-decoration:none"><b>${this.esc(this.label(dt))}${wf}</b><span>${this.esc(sub)}</span></a></td>
<td><span class="rp-lvl">${lv}</span></td>${ticks}
<td>${!lock ? `<button type="button" class="rp-b rp-b-white rp-b-sm rp-reset" data-dt="${this.esc(dt)}" title="Back to the standard permissions for ${this.esc(dt)} (all roles)">↺</button>` : ''}</td>
</tr>`;

    }
 
    comboHtml() {

        const C = this.combo, span = RP_TICKS.length + 2;

        const body = C.groups.map((g) => `<tr class="grp"><td colspan="${span}">${this.esc(g.group)}</td></tr>` + g.docs.map((dt) => {

            const x = C.docs[dt];

            const ticks = RP_TICKS.map(([k, lb]) => {

                if (this.na(dt, k, x.info)) return '<td><span class="rp-tick na"></span></td>';

                const on = x.level !== 'None' && x.ticks[k];

                return `<td><span class="rp-tick ${on ? 'on' : ''}" title="${on ? lb + ' from ' + this.esc(x.from[k].join(', ')) : 'No role in this profile gives ' + lb}">${on ? '✓' : ''}</span></td>`;

            }).join('');

            return `<tr class="${x.level === 'None' ? 'off' : ''}"><td class="rp-dt"><b>${this.esc(this.label(dt))}</b><span>${this.esc(dt)}</span></td>
<td><span class="rp-lvl">${['All', 'Own', 'None'].map((l) => `<button type="button" class="${x.level === l ? 'on' : ''} ${l === 'None' ? 'none' : ''}" disabled>${l}</button>`).join('')}</span></td>${ticks}</tr>`;

        }).join('')).join('');

        return `<div class="rp-warnbar combo"><span>What someone with <b>${this.esc(this.prof)}</b> can do in total: the best of all its roles. Point at a tick to see which role gives it. To change something, open that role&#39;s tab.</span></div>
<div class="rp-scroll"><table class="rp-t"><thead><tr><th>Document</th><th>Records</th>${RP_TICKS.map(([, lb]) => `<th>${lb}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`;

    }
 
    renderBar() {

        const ch = this.changes();

        if (!ch.length || this.locked()) { this.$bar.removeClass('open').empty(); return; }

        const what = ch.slice(0, 3).map((c) => this.label(c.doctype) + ': ' + c.ch.map(([lb, a, b]) => lb === 'Records' ? 'Records ' + b : lb + (b ? ' on' : ' off')).join(', ')).join(' · ');

        this.$bar.addClass('open').html(`<b>${ch.length} change${ch.length > 1 ? 's' : ''} to ${this.esc(this.sel)}</b><span class="rp-what">${this.esc(what)}${ch.length > 3 ? ' …' : ''}</span><span class="rp-sp"></span>
<button type="button" class="rp-b rp-b-sm rp-ghost rp-discard">Discard</button><button type="button" class="rp-b rp-b-blue rp-b-sm rp-open-save">Save role</button>`);

    }
 
    // ================= popups =================

    openModal(kind) { this.modal = kind; this.renderModal(); }

    closeModal() { this.modal = null; this.mform = {}; this.$modal.empty(); this.$modalBg.removeClass('open'); }
 
    rolePicker(f) {

        const q = (f.q || '').trim();

        return `<div class="rp-chips">${f.roles.map((r) => `<span class="rp-chip">${this.esc(r)}${this.roles.some((x) => x.name === r) ? '' : ' <i>(new)</i>'}<button type="button" class="rp-x rp-m-rm" data-role="${this.esc(r)}" aria-label="Remove ${this.esc(r)}">×</button></span>`).join('') || '<span class="rp-muted" style="font-size:12.5px">No roles yet</span>'}</div>
<div class="rp-pop-search" style="margin:10px 0 6px"><span>⌕</span><input class="rp-m-q" placeholder="Add a role…" value="${this.esc(q)}"></div>
<div class="rp-pop-list rp-m-list" style="padding:0;max-height:220px">${this.rolePickList(f)}</div>`;

    }
 
    rolePickList(f) {

        const q = (f.q || '').trim(), ql = q.toLowerCase();

        const avail = this.roles.filter((r) => !r.locked && f.roles.indexOf(r.name) < 0 && (!ql || r.name.toLowerCase().includes(ql)));

        const exact = this.roles.some((r) => r.name.toLowerCase() === ql) || f.roles.some((r) => r.toLowerCase() === ql);

        return avail.slice(0, 40).map((r) => `<button type="button" class="rp-popt rp-m-add" data-role="${this.esc(r.name)}"><span class="rp-popt-t"><b>${this.esc(r.name)}</b><span>${r.users} login${r.users === 1 ? '' : 's'}${this.profilesOf(r.name).length ? ' · in ' + this.esc(this.profilesOf(r.name).map((p) => p.name).join(', ')) : ''}</span></span></button>`).join('')

            + (q && !exact ? `<button type="button" class="rp-popt rp-m-create" data-role="${this.esc(q)}"><span class="rp-popt-t"><b style="color:#2f4de0">+ Create role “${this.esc(q)}”</b><span>Its permissions are then set on this page</span></span></button>` : '')

            || '<div class="rp-empty">No role matches.</div>';

    }
 
    renderModal() {

        const f = this.mform, head = (t, s) => `<div class="rp-m-head"><div><h3 class="rp-m-title">${t}</h3><div class="rp-m-sub">${s}</div></div><button type="button" class="rp-m-x rp-close" aria-label="Close">×</button></div>`;

        const roleOpts = (sel, skip) => this.roles.filter((r) => r.name !== skip && !r.locked).map((r) => `<option ${sel === r.name ? 'selected' : ''}>${this.esc(r.name)}</option>`).join('');

        let html = '';

        if (this.modal === 'save') {

            const ch = this.changes(), R = this.role(), inP = this.profilesOf(this.sel);

            html = head('Save ' + this.esc(this.sel) + '?', (inP.length ? this.esc(this.sel) + ' is in ' + inP.length + ' profile' + (inP.length > 1 ? 's' : '') + ' (' + this.esc(inP.map((p) => p.name).join(', ')) + '): ' : '') + 'affects ' + (R.users || 0) + ' login' + (R.users === 1 ? '' : 's') + ' right away.')

                + `<div class="rp-m-body"><div class="rp-chg-list" style="padding-top:12px">${ch.map((c) => `<div>• <b>${this.esc(this.label(c.doctype))}</b>: ${c.ch.map(([lb, a, b]) => lb === 'Records'

                    ? 'Records ' + this.esc(a) + ' → <b>' + this.esc(b) + '</b>' : lb + ' ' + (b ? '<span class="rp-on">on</span>' : '<span class="rp-offc">off</span>')).join(', ')}</div>`).join('')}</div>
<div class="rp-note" style="margin-top:12px">Saved as Frappe <b>Custom DocPerm</b>. To undo a document completely, use ↺ (back to standard) on its row.</div></div>
<div class="rp-m-foot"><button type="button" class="rp-b rp-b-white rp-close">Back</button><button type="button" class="rp-b rp-b-blue rp-do-save" ${f.saving ? 'disabled' : ''}>${f.saving ? 'Saving…' : 'Save'}</button></div>`;

        } else if (this.modal === 'edit') {

            const p = this.profile();

            const removed = p.roles.filter((r) => f.roles.indexOf(r) < 0), added = f.roles.filter((r) => p.roles.indexOf(r) < 0);

            html = head('Roles in ' + this.esc(p.name), p.users + ' login' + (p.users === 1 ? '' : 's') + ' get these roles. Saving updates them all.')

                + `<div class="rp-m-body"><section class="rp-sec">${this.rolePicker(f)}

                    ${added.length || removed.length ? `<div class="rp-note" style="margin-top:10px">${added.length ? 'Adding <b>' + this.esc(added.join(', ')) + '</b>: the ' + p.users + ' logins get it on save. ' : ''}${removed.length ? 'Removing <b>' + this.esc(removed.join(', ')) + '</b>: taken off them, unless another of their profiles has it.' : ''}</div>` : ''}
</section></div>
<div class="rp-m-foot"><button type="button" class="rp-b rp-b-white rp-close">Cancel</button><button type="button" class="rp-b rp-b-blue rp-do-edit" ${f.saving || (!added.length && !removed.length) ? 'disabled' : ''}>${f.saving ? 'Saving…' : 'Save profile'}</button></div>`;

        } else if (this.modal === 'new') {

            html = head('New role profile', 'A group of roles people get together.')

                + `<div class="rp-m-body"><section class="rp-sec">${f.err ? `<div class="rp-err" style="margin:0 0 12px">${this.esc(f.err)}</div>` : ''}
<label class="rp-lb">Profile name<input class="rp-in" data-m="name" value="${this.esc(f.name || '')}" placeholder="Renewal Manager"></label>
<div class="rp-lb" style="margin-top:12px">Start from<span class="rp-seg"><button type="button" class="${f.copy ? '' : 'on'}" data-mcopy="0">Empty</button><button type="button" class="${f.copy ? 'on' : ''}" data-mcopy="1">Copy a profile</button></span>

                    ${f.copy ? `<select class="rp-in rp-sel rp-m-from" style="margin-top:6px">${this.profiles.map((p) => `<option ${f.from === p.name ? 'selected' : ''}>${this.esc(p.name)}</option>`).join('')}</select>` : ''}</div>
<div class="rp-lb" style="margin-top:12px">Roles in it</div>${this.rolePicker(f)}
</section></div>
<div class="rp-m-foot"><button type="button" class="rp-b rp-b-white rp-close">Cancel</button><button type="button" class="rp-b rp-b-blue rp-do-new" ${f.saving ? 'disabled' : ''}>${f.saving ? 'Creating…' : 'Create profile'}</button></div>`;

        } else if (this.modal === 'copy') {

            html = head('Copy from another role', 'Fills ' + this.esc(this.sel) + '&#39;s grid with the other role&#39;s settings. Nothing is saved until you click Save role.')

                + `<div class="rp-m-body"><section class="rp-sec"><label class="rp-lb">Copy from<select class="rp-in rp-sel" data-m="from">${roleOpts(f.from, this.sel)}</select></label></section></div>
<div class="rp-m-foot"><button type="button" class="rp-b rp-b-white rp-close">Cancel</button><button type="button" class="rp-b rp-b-blue rp-do-copy">Copy</button></div>`;

        } else if (this.modal === 'add') {

            html = head('Add a document', 'Adds a row to the grid for ' + this.esc(this.sel) + '. Set its ticks, then Save role.')

                + `<div class="rp-m-body"><section class="rp-sec"><div class="rp-pop-search" style="margin:0 0 8px"><span>⌕</span><input class="rp-add-q" placeholder="Search documents…" value="${this.esc(f.q || '')}"></div>
<div class="rp-pop-list rp-add-list" style="padding:0">${this.addListHtml()}</div></section></div>
<div class="rp-m-foot"><button type="button" class="rp-b rp-b-white rp-close">Close</button></div>`;

        }

        this.$modal.html(html); this.$modalBg.addClass('open');

    }
 
    addListHtml() {

        const rs = this.mform.results || [];

        return rs.map((dt) => `<button type="button" class="rp-popt rp-add-dt" data-dt="${this.esc(dt)}" ${this.cur[dt] ? 'disabled' : ''}><span class="rp-popt-t"><b>${this.esc(dt)}</b><span>${this.cur[dt] ? 'already in the grid' : ''}</span></span></button>`).join('')

            || `<div class="rp-empty">${this.mform.q ? 'No document matches.' : 'Type to search.'}</div>`;

    }
 
    // ================= actions =================

    setLevel(dt, l) {

        const c = this.cur[dt];

        c.level = l;

        if (l !== 'None' && !RP_TICKS.some(([k]) => c.ticks[k])) c.ticks.read = 1;

        this.render();

    }
 
    toggle(dt, k) {

        const c = this.cur[dt];

        if (c.level === 'None') { c.level = 'All'; RP_TICKS.forEach(([t]) => { c.ticks[t] = 0; }); c.ticks.read = 1; if (k !== 'read') c.ticks[k] = 1; return this.render(); }

        c.ticks[k] = c.ticks[k] ? 0 : 1;

        if (k === 'read' && !c.ticks.read) c.level = 'None';                          // no View = no access

        if (c.ticks[k] && (k === 'write' || k === 'create')) c.ticks.read = 1;

        this.render();

    }
 
    preset(p) {

        const dt = this.selRow; if (!dt) return;

        const c = this.cur[dt];

        if (c.level === 'None') c.level = 'All';

        RP_TICKS.forEach(([k]) => { c.ticks[k] = RP_PRESET[p].indexOf(k) >= 0 && !this.na(dt, k) ? 1 : 0; });

        this.render();

    }
 
    save() {

        const ch = this.changes(); if (!ch.length) return;

        this.mform.saving = true; this.renderModal();

        const changes = ch.map((c) => ({ doctype: c.doctype, level: this.cur[c.doctype].level, ticks: this.cur[c.doctype].ticks }));

        frappe.call({ method: RP_API + 'save_role_perms', args: { role: this.sel, changes: JSON.stringify(changes) }, freeze: true })

            .then(() => { frappe.show_alert({ message: 'Saved ' + this.sel, indicator: 'green' }); this.closeModal(); this.openRole(this.sel, true); })

            .catch(() => { this.mform.saving = false; if (this.modal) this.renderModal(); });

    }
 
    saveProfileRoles() {

        const f = this.mform, p = this.profile();

        f.saving = true; this.renderModal();

        frappe.call({ method: RP_API + 'save_profile_roles', args: { profile: p.name, roles: JSON.stringify(f.roles) }, freeze: true })

            .then(() => { frappe.show_alert({ message: 'Saved ' + p.name, indicator: 'green' }); this.closeModal(); this.loadAll(p.name, this.sel); })

            .catch(() => { f.saving = false; if (this.modal) this.renderModal(); });

    }
 
    createProfile() {

        const f = this.mform, name = String(f.name || '').trim();

        if (!name) { f.err = 'Enter a profile name'; return this.renderModal(); }

        if (this.profiles.some((p) => p.name.toLowerCase() === name.toLowerCase())) { f.err = 'A role profile with this name already exists'; return this.renderModal(); }

        if (!f.roles.length) { f.err = 'Add at least one role'; return this.renderModal(); }

        f.saving = true; f.err = ''; this.renderModal();

        frappe.call({ method: RP_API + 'create_profile', args: { name, roles: JSON.stringify(f.roles) }, freeze: true })

            .then((r) => { frappe.show_alert({ message: 'Created ' + r.message, indicator: 'green' }); this.closeModal(); this.loadAll(r.message); })

            .catch(() => { f.saving = false; if (this.modal) this.renderModal(); });

    }
 
    copyFrom() {

        const from = this.mform.from || (this.roles.find((r) => r.name !== this.sel && !r.locked) || {}).name;

        if (!from) return;

        frappe.call({ method: RP_API + 'get_role_perms', args: { role: from }, freeze: true }).then((r) => {

            const src = {}; [].concat(...r.message.groups.map((g) => g.docs), r.message.others).forEach((d) => { src[d.doctype] = d; });

            Object.keys(this.cur).forEach((dt) => {

                const s = src[dt];

                this.cur[dt] = s ? { level: s.level, ticks: Object.assign({}, s.ticks) } : { level: 'None', ticks: Object.assign({}, this.cur[dt].ticks) };

            });

            frappe.show_alert({ message: 'Copied from ' + from + '. Check and click Save role.', indicator: 'blue' });

            this.closeModal(); this.render();

        });

    }
 
    resetDoc(dt) {

        frappe.confirm(`Put <b>${this.esc(dt)}</b> back to its standard permissions? This resets it for <b>all roles</b>, not only ${this.esc(this.sel)}.`, () => {

            frappe.call({ method: RP_API + 'reset_doctype', args: { doctype: dt }, freeze: true }).then(() => {

                frappe.show_alert({ message: dt + ' is back to standard', indicator: 'green' }); this.openRole(this.sel, true);

            });

        });

    }
 
    // ================= events =================

    bind() {

        if (!this.$root || this.eventsBound) return;
        this.eventsBound = true;

        const $r = this.$root;

        // left list

        $r.on('input', '.rp-role-q', (e) => { this.q = e.target.value; this.renderList(); });

        $r.on('click', '.rp-role[data-profile]', (e) => { const p = $(e.currentTarget).attr('data-profile'); if (p !== this.prof) this.openProfile(p); });

        $r.on('click', '.rp-role[data-role]', (e) => { const r = $(e.currentTarget).attr('data-role'); if (this.prof || r !== this.sel) this.openRole(r, false, null); });

        $r.on('click', '.rp-toggle-loose', () => { this.showLoose = !this.showLoose; this.renderList(); });

        // tabs

        $r.on('click', '.rp-tab[data-tab]', (e) => { const r = $(e.currentTarget).attr('data-tab'); if (this.combined || r !== this.sel) this.openRole(r, false, this.prof); });

        $r.on('click', '.rp-tab[data-combined]', () => { if (!this.combined) this.openCombined(); });

        // grid

        $r.on('click', '[data-lvl]', (e) => { if (!$(e.currentTarget).prop('disabled')) this.setLevel($(e.currentTarget).attr('data-dt'), $(e.currentTarget).attr('data-lvl')); });

        $r.on('click', '.rp-tick[data-tick]', (e) => this.toggle($(e.currentTarget).attr('data-dt'), $(e.currentTarget).attr('data-tick')));

        $r.on('click', '.rp-pickrow', (e) => { e.preventDefault(); const dt = $(e.currentTarget).attr('data-dt'); this.selRow = this.selRow === dt ? null : dt; this.render(); });

        $r.on('click', '.rp-preset', (e) => this.preset($(e.currentTarget).attr('data-p')));

        $r.on('click', '.rp-toggle-others', () => { this.showOthers = !this.showOthers; this.render(); });

        $r.on('click', '.rp-reset', (e) => this.resetDoc($(e.currentTarget).attr('data-dt')));

        // save bar

        $r.on('click', '.rp-discard', () => { this.discard(); this.render(); });

        $r.on('click', '.rp-open-save', () => { this.mform = {}; this.openModal('save'); });

        $r.on('click', '.rp-do-save', () => this.save());

        // profile popups

        $r.on('click', '.rp-btn-new', () => { this.mform = { copy: 0, roles: [], q: '' }; this.openModal('new'); this.$modal.find('[data-m="name"]').trigger('focus'); });

        $r.on('click', '.rp-open-edit', () => { const p = this.profile(); if (!p) return; this.mform = { roles: p.roles.slice(), q: '' }; this.openModal('edit'); this.$modal.find('.rp-m-q').trigger('focus'); });

        $r.on('click', '.rp-do-new', () => this.createProfile());

        $r.on('click', '.rp-do-edit', () => this.saveProfileRoles());

        $r.on('click', '[data-mcopy]', (e) => {

            const f = this.mform; f.copy = $(e.currentTarget).attr('data-mcopy') === '1' ? 1 : 0;

            if (f.copy) { f.from = f.from || (this.prof || (this.profiles[0] || {}).name); const p = this.profiles.find((x) => x.name === f.from); if (p) f.roles = p.roles.slice(); }

            this.renderModal();

        });

        $r.on('change', '.rp-m-from', (e) => { const p = this.profiles.find((x) => x.name === e.target.value); this.mform.from = e.target.value; if (p) this.mform.roles = p.roles.slice(); this.renderModal(); });

        $r.on('input', '.rp-m-q', (e) => { this.mform.q = e.target.value; this.$modal.find('.rp-m-list').html(this.rolePickList(this.mform)); });

        $r.on('click', '.rp-m-add, .rp-m-create', (e) => { const r = $(e.currentTarget).attr('data-role').trim(); if (r && this.mform.roles.indexOf(r) < 0) this.mform.roles.push(r); this.mform.q = ''; this.renderModal(); this.$modal.find('.rp-m-q').trigger('focus'); });

        $r.on('click', '.rp-m-rm', (e) => { const r = $(e.currentTarget).attr('data-role'); this.mform.roles = this.mform.roles.filter((x) => x !== r); this.renderModal(); });

        $r.on('input change', '[data-m]', (e) => { this.mform[$(e.currentTarget).attr('data-m')] = e.target.value; });

        // copy from role

        $r.on('click', '.rp-open-copy', () => { this.mform = {}; this.openModal('copy'); });

        $r.on('click', '.rp-do-copy', () => this.copyFrom());

        // add document

        $r.on('click', '.rp-open-add', () => { this.mform = { q: '', results: [] }; this.openModal('add'); this.$modal.find('.rp-add-q').trigger('focus'); });

        $r.on('input', '.rp-add-q', frappe.utils.debounce((e) => {

            const q = e.target.value; this.mform.q = q;

            frappe.call({ method: RP_API + 'search_doctypes', args: { q } }).then((r) => { this.mform.results = r.message || []; this.$modal.find('.rp-add-list').html(this.addListHtml()); });

        }, 250));

        $r.on('click', '.rp-add-dt', (e) => {

            const dt = $(e.currentTarget).attr('data-dt'); if (this.cur[dt]) return;

            frappe.call({ method: RP_API + 'get_doc_state', args: { doctype: dt, role: this.sel } }).then((r) => {

                this.keep(r.message); this.added.push(dt); this.selRow = dt; this.closeModal(); this.render();

            });

        });

        // close

        $r.on('click', '.rp-close', () => this.closeModal());

        $r.on('mousedown', '.rp-modal-bg', (e) => { if (e.target === e.currentTarget) this.closeModal(); });

    }

}
 