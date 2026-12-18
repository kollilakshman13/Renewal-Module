// renewal_module/custom_module/page/saleiq_team/saleiq_team.js

// Layout: saleiq_team.html · styles: saleiq_team.css · server: saleiq_team.py

// Works on your existing Team doctype (tree via Parent Team) and its Team Members table.
 
const TM_API = 'renewal_module.custom_module.page.saleiq_team.saleiq_team.';
 
frappe.provide("frappe.pages");

var current_team_page_wrapper = frappe.pages['teams'] || frappe.pages['saleiq-team'];
if (current_team_page_wrapper) {
    frappe.pages['saleiq-team'] = frappe.pages['saleiq-team'] || current_team_page_wrapper;
    frappe.pages['teams'] = frappe.pages['teams'] || current_team_page_wrapper;
}

var on_page_load_team = function (wrapper) {
    frappe.saleiq_teams_page = new SaleIQTeams(wrapper);
};

var on_page_show_team = function (wrapper) {
    const pageWrapper = wrapper || $(".page")[0] || document.body;
    $("body").attr("data-route", "saleiq-team");
    ensureSaleIQTeamsAssets();
    bindSaleIQTeamsModalCloseHandlers();
    bindSaleIQTeamsRouterHandler();

    // Map /app/teams route to saleiq-team
    frappe.re_route = frappe.re_route || {};
    frappe.re_route["teams"] = "saleiq-team";

    // Display /app/teams in browser address bar
    if (window.history && window.history.replaceState) {
        if (window.location.pathname !== "/app/teams") {
            window.history.replaceState(null, document.title, "/app/teams");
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
            if (!frappe.saleiq_teams_page || frappe.saleiq_teams_page.wrapper !== pageWrapper) {
                frappe.saleiq_teams_page = new SaleIQTeams(pageWrapper);
            }
            frappe.saleiq_teams_page.render();
            frappe.saleiq_teams_page.updateUrlRoute();
        });
    });
};

['saleiq-team', 'teams'].forEach(function (pageName) {
    if (frappe.pages[pageName]) {
        frappe.pages[pageName].on_page_load = on_page_load_team;
        frappe.pages[pageName].on_page_show = on_page_show_team;
    }
});

function ensureSaleIQTeamsAssets() {
    if (!document.querySelector('link[data-saleiq-team-fonts="1"]')) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
        link.setAttribute("data-saleiq-team-fonts", "1");
        link.media = "print";
        link.onload = function () { this.media = "all"; };
        document.head.appendChild(link);
    }
}

let saleiqTeamsModalCloseHandlersBound = false;
function bindSaleIQTeamsModalCloseHandlers() {
    if (saleiqTeamsModalCloseHandlersBound) return;
    saleiqTeamsModalCloseHandlersBound = true;

    $(document).on("click", ".tm-modal-bg", function (e) {
        if ($(e.target).hasClass("tm-modal-bg") && frappe.saleiq_teams_page) {
            frappe.saleiq_teams_page.closeForm();
        }
    });

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && frappe.saleiq_teams_page && frappe.saleiq_teams_page.mode !== "view") {
            frappe.saleiq_teams_page.closeForm();
        }
    }, true);
}

let saleiqTeamsRouterBound = false;
function bindSaleIQTeamsRouterHandler() {
    if (saleiqTeamsRouterBound) return;
    saleiqTeamsRouterBound = true;
    if (frappe.router && frappe.router.on) {
        frappe.router.on("change", () => {
            const route = frappe.get_route();
            const isMatch = route && (
                route[0] === "saleiq-team" || (route[0] === "app" && route[1] === "saleiq-team") ||
                route[0] === "teams" || (route[0] === "app" && route[1] === "teams")
            );
            if (isMatch && frappe.saleiq_teams_page) {
                frappe.saleiq_teams_page.setActiveSidebar();
                frappe.saleiq_teams_page.updateUrlRoute();
                frappe.saleiq_teams_page.load();
            }
        });
    }
}

class SaleIQTeams {

    constructor(wrapper) {

        this.wrapper = wrapper;

        this.page = frappe.ui.make_app_page({ parent: wrapper, title: '', single_column: true });

        this.teams = []; this.byT = {};

        this.people = []; this.byE = {}; this.byUser = {};

        this.users = {}; this.cats = {}; this.typeOpts = []; this.roleOpts = []; this.has = {};

        this.sel = null; this.filter = 'All'; this.q = ''; this.showOff = false;

        this.mode = 'view'; this.form = null; this.pop = null; this.popQ = '';

        this.addSel = {}; this.addQ = '';

        // People view: pick a person to see which teams they are in, who leads them and who else is there.
        this.view = 'teams'; this.selP = null; this.pq = ''; this._mc = {}; this.pTeams = {};

        // What the current user may do on Team (from Role Permission Manager). Filled by get_data.
        this.can = { create: 0, write: 0, delete: 0 };

        this.TC = { Sales: ['#e8edff', '#2f4de0'], Support: ['#fff1d6', '#b45309'], Other: ['#eef0f5', '#3a4258'] };

        this.CC = {

            Management: ['#1a2033', '#ffffff'], Sales: ['#e8edff', '#2f4de0'], Technical: ['#f1e6fb', '#7a2fb8'],

            Support: ['#fff1d6', '#92400e'], Accounts: ['#e3f5ea', '#0f6b3a'], Purchase: ['#fde8e6', '#9b1c1c'],

            HR: ['#fce7f3', '#be185d'], IT: ['#e0e7ff', '#3730a3'], Admin: ['#eef0f5', '#3a4258']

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

            if ($content.find(".tm-wrap").length) {

                this.$content = $content;

                this.$root = $content.find(".tm-wrap");

                this.cacheDomElements();

                this.setActiveSidebar();

                this.updateUrlRoute();

                this.load();

                return;

            }

            $content.empty().append(frappe.render_template('saleiq_team', {}));

            this.$content = $content;

            this.$root = $content.find('.tm-wrap');

            this.cacheDomElements();

            this.setActiveSidebar();

            this.updateUrlRoute();

            this.bind();

            this.load();

        };

        waitForContent();

    }

    cacheDomElements() {

        if (!this.$root) return;

        this.$filters = this.$root.find('.tm-filters');

        this.$list = this.$root.find('.tm-list');

        this.$detail = this.$root.find('.tm-detail');

        this.$count = this.$root.find('.tm-count');

        this.$modalBg = this.$root.find('.tm-modal-bg');

        this.$modal = this.$root.find('.tm-modal');

    }

    setActiveSidebar() {

        const route = frappe.get_route() || [];

        const baseRoute = route[0] === "app" ? (route[1] || "saleiq-team") : (route[0] || "saleiq-team");

        $(".side-nav-link").removeClass("active-menu");

        $(".side-nav-item").removeClass("active-menu-item");

        $(".menu-parent").removeClass("active");

        $(".side-nav-link[data-page]").each(function () {

            const linkPage = $(this).data("page");

            if (
                linkPage === baseRoute ||
                ((baseRoute === "saleiq-team" || baseRoute === "teams") &&
                 (linkPage === "saleiq-team" || linkPage === "teams"))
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

                const targetPath = "/app/teams";

                if (window.location.pathname !== targetPath) {

                    window.history.replaceState(null, document.title, targetPath);

                }

            }

        } catch (e) {

            console.warn("[SaleIQTeams] Could not update URL route:", e);

        }

    }
 
    // ================= data =================

    load(selectName) {

        return frappe.call(TM_API + 'get_data').then((r) => {

            const m = r.message || {};

            this.teams = m.teams || []; this.people = m.people || []; this.users = m.users || {};

            this.cats = m.categories || {}; this.typeOpts = m.type_options || []; this.roleOpts = m.role_options || []; this.has = m.has || {};

            this.byT = {}; this.teams.forEach((t) => { this.byT[t.name] = t; });

            this.byE = {}; this.byUser = {};

            this.people.forEach((e) => { this.byE[e.name] = e; if (e.user_id) this.byUser[e.user_id] = e; });

            this.can = m.can || { create: 0, write: 0, delete: 0 };

            this.scoped = !!m.scoped;     // true: the server sent only this user's own teams

            this.tNames = {}; this.teams.forEach((t) => { this.tNames[t.name] = t.team_name; if (t.parent_team) this.tNames[t.parent_team] = this.tNames[t.parent_team] || t.parent_team_name; });

            this.buildIndex();

            if (selectName) this.sel = selectName;

            if (!this.sel || !this.byT[this.sel]) this.sel = (this.visibleTeams()[0] || {}).name || null;

            if (!this.selP || !this.pByKey(this.selP)) {
                const me = this.byUser[frappe.session.user];
                this.selP = me ? me.name : ((this.peopleAll()[0] || {}).key || null);
            }

            this.renderView();

        });

    }
 
    // ================= helpers =================

    esc(s) { return frappe.utils.escape_html(s == null ? '' : String(s)); }

    eName(id) { const e = this.byE[id]; return e ? (e.employee_name || e.name) : (id || ''); }

    uName(u) { const e = this.byUser[u]; return e ? (e.employee_name || e.name) : (this.users[u] || u || ''); }

    ini(s) { const w = String(s || '?').replace(/[^A-Za-z0-9 ]/g, ' ').split(' ').filter(Boolean); return ((w[0] || '?')[0] + (w[1] ? w[1][0] : '')).toUpperCase(); }

    eCol(id) { const e = this.byE[id] || {}; return this.CC[this.cats[e.designation]] || ['#eef0f5', '#3a4258']; }

    tCol(t) { return this.TC[t.type] || this.TC.Other; }

    av(label, col, cls) { return `<span class="tm-av ${cls || ''}" style="background:${col[0]};color:${col[1]}">${this.esc(this.ini(label))}</span>`; }

    eAv(id) { return id ? this.av(this.eName(id), this.eCol(id)) : '<span class="tm-av" style="background:#eef0f5;color:#8a93a8">?</span>'; }

    kidsE(id) { return this.people.filter((e) => e.reports_to === id).map((e) => e.name); }

    belowE(id) { const out = []; const walk = (x, n) => { if (n > 60) return; this.kidsE(x).forEach((k) => { out.push(k); walk(k, n + 1); }); }; if (id) walk(id, 0); return out; }

    bossChainE(id) { const out = []; let p = (this.byE[id] || {}).reports_to, n = 0; while (p && this.byE[p] && n < 60) { out.push(p); p = this.byE[p].reports_to; n++; } return out; }

    kidsT(name) { return this.teams.filter((t) => t.parent_team === name); }

    ancT(name) { const out = []; let p = (this.byT[name] || {}).parent_team, n = 0; while (p && this.byT[p] && n < 60) { out.push(p); p = this.byT[p].parent_team; n++; } return out; }

    belowT(name) { const out = []; const walk = (x, n) => { if (n > 60) return; this.kidsT(x).forEach((k) => { out.push(k.name); walk(k.name, n + 1); }); }; walk(name, 0); return out; }

    tName(name) { return (this.byT[name] || {}).team_name || (this.tNames || {})[name] || name || ''; }

    list(names, max) { max = max || 4; const a = names.slice(0, max).join(', '); return names.length > max ? a + ' and ' + (names.length - max) + ' more' : a; }
 
    // Everyone in a team: the lead, people below the lead (if it follows the reporting line), people added by hand.

    membersOf(t) {

        if (t && t.name && this._mc[t.name]) return this._mc[t.name];

        const out = [], seen = {};
        if (t && t.name) this._mc[t.name] = out;

        const key = (empId, user) => user || (empId ? 'E:' + empId : '');

        const hand = {};

        (t.members || []).forEach((m) => { if (m.user) hand[m.user] = m; });

        if (t.lead) {

            const e = this.byE[t.lead] || {};

            out.push({ kind: 'lead', emp: t.lead, user: e.user_id, row: hand[e.user_id] || null });

            seen[key(t.lead, e.user_id)] = 1;

        }

        if (t.follow && t.lead) {

            this.belowE(t.lead).forEach((id) => {

                const e = this.byE[id], k = key(id, e.user_id);

                if (seen[k] || (e.user_id && hand[e.user_id])) return;

                seen[k] = 1; out.push({ kind: 'auto', emp: id, user: e.user_id });

            });

        }

        (t.members || []).forEach((m) => {

            if (!m.user || seen[m.user]) return;

            seen[m.user] = 1;

            out.push({ kind: 'hand', emp: (this.byUser[m.user] || {}).name || null, user: m.user, row: m });

        });

        return out;

    }

    mName(m) { return m.emp ? this.eName(m.emp) : this.uName(m.user); }

    mKey(m) { return m.emp || ('U:' + m.user); }

    // person key -> [{team, kind}] — worked out once per load (membersOf is cached per team)
    buildIndex() {

        this._mc = {}; this.pTeams = {};

        this.teams.forEach((t) => this.membersOf(t).forEach((m) => {
            const k = this.mKey(m);
            (this.pTeams[k] = this.pTeams[k] || []).push({ team: t, kind: m.kind });
        }));

    }

    // Everyone: active employees, plus users added by hand who have no employee record.
    peopleAll() {

        const out = this.people.map((e) => ({ key: e.name, emp: e.name, user: e.user_id || null }));

        const seenU = {}; this.people.forEach((e) => { if (e.user_id) seenU[e.user_id] = 1; });

        this.teams.forEach((t) => (t.members || []).forEach((m) => {
            if (m.user && !seenU[m.user]) { seenU[m.user] = 1; out.push({ key: 'U:' + m.user, emp: null, user: m.user }); }
        }));

        return out;

    }

    pByKey(k) {
        if (!k) return null;
        if (k.indexOf('U:') === 0) return { key: k, emp: null, user: k.slice(2) };
        const e = this.byE[k]; return e ? { key: k, emp: k, user: e.user_id || null } : null;
    }

    pName(p) { return p.emp ? this.eName(p.emp) : this.uName(p.user); }

    pAv(p) { return p.emp ? this.eAv(p.emp) : this.av(this.uName(p.user), ['#eef0f5', '#3a4258']); }

    teamsOfP(key) {
        const order = { lead: 0, hand: 1, auto: 2 };
        return (this.pTeams[key] || []).filter((x) => this.showOff || x.team.is_active)
            .slice().sort((a, b) => order[a.kind] - order[b.kind]);
    }
 
    visibleTeams() {

        const q = this.q.trim().toLowerCase();

        return this.teams.filter((t) => {

            if (!this.showOff && !t.is_active) return false;

            if (this.filter !== 'All' && (t.type || 'No type') !== this.filter) return false;

            if (!q) return true;

            const hay = [t.team_name, t.description, this.eName(t.lead)].concat(this.membersOf(t).map((m) => this.mName(m))).join(' ').toLowerCase();

            return hay.includes(q);

        });

    }
 
    // ================= render view =================

    renderView() {

        if (!this.$count || !this.$count.length) return;

        this.$count.text(this.teams.length);

        this.$root.find('.tm-btn-new').toggle(!!this.can.create);

        this.$root.toggleClass('tm-pv', this.view === 'people');

        this.$root.find('.tm-view').each((i, b) => $(b).toggleClass('on', $(b).attr('data-view') === this.view));

        this.$root.find('.tm-search').attr('placeholder', this.view === 'people' ? 'Search person, designation or team' : 'Search team or person')
            .val(this.view === 'people' ? this.pq : this.q);

        this.renderFilters();

        this.renderList();

        this.renderPanel();

    }
 
    renderFilters() {

        // Only the types that have a team to show
        const has = {}; this.teams.forEach((t) => { if (this.showOff || t.is_active) has[t.type || 'No type'] = 1; });

        const types = ['All'].concat(this.typeOpts.filter((o) => has[o]));

        if (has['No type']) types.push('No type');

        if (types.indexOf(this.filter) < 0) this.filter = 'All';

        // one type only: the "All / Sales" chips add nothing, so hide them
        this.$root.toggleClass('tm-nofilt', types.length <= 2);

        if (types.length <= 2) { this.$filters.html(''); return; }

        this.$filters.html(types.map((c) => `<button type="button" class="tm-f ${this.filter === c ? 'on' : ''}" data-type="${this.esc(c)}">${this.esc(c)}</button>`).join(''));

    }
 
    renderList() {

        if (this.view === 'people') return this.renderPeople();

        const vis = this.visibleTeams();

        if (!vis.length) {
            const none = this.scoped ? 'You are not in any team yet. Ask your manager or a System Manager to add you.'
                : this.can.create ? 'No teams yet. Click <b>+ New team</b> to add the first one.' : 'No teams yet.';
            this.$list.html(`<div class="tm-empty">${this.teams.length ? 'No team matches.' : none}</div>`); return;
        }

        const groups = this.typeOpts.concat(['No type']);

        const html = groups.map((g) => {

            const ts = vis.filter((t) => (t.type || 'No type') === g);

            if (!ts.length) return '';

            const inGroup = {}; ts.forEach((t) => { inGroup[t.name] = 1; });

            return `<div class="tm-grp">${this.esc(g === 'No type' ? 'No type set' : g + ' teams')} <i>· ${ts.length}</i></div>`

                + ts.map((t) => this.teamCard(t, this.ancT(t.name).filter((a) => inGroup[a]).length)).join('');

        }).join('');

        this.$list.html(html + `<div class="tm-foot-hint" style="padding:8px 4px 0">${this.scoped
            ? 'Showing only your teams: the ones you lead or are a member of, and the teams under them.'
            : 'A person can be in more than one team, for example a pre-sales engineer who helps two sales teams.'}</div>`);

    }
 
    teamCard(t, depth) {

        const c = this.tCol(t), ms = this.membersOf(t), subs = this.kidsT(t.name).length;

        const sub = t.lead

            ? 'Lead ' + this.esc(this.eName(t.lead)) + (t.parent_team ? ' · part of ' + this.esc(this.tName(t.parent_team)) : '')

            : (t.description ? this.esc(t.description) + ' · ' : '') + '<span class="tm-warn">no lead yet</span>';

        const stack = ms.filter((m) => m.kind !== 'lead').slice(0, 3).map((m) => (m.emp ? this.eAv(m.emp) : this.av(this.uName(m.user), ['#eef0f5', '#3a4258']))).join('');

        return `<button type="button" class="tm-team ${this.sel === t.name ? 'sel' : ''} ${t.is_active ? '' : 'off'}" data-team="${this.esc(t.name)}"

                style="border-left-color:${t.type === 'Other' || !t.type ? '#c8cfdd' : c[1]};${depth ? 'margin-left:' + Math.min(depth, 4) * 28 + 'px;width:calc(100% - ' + Math.min(depth, 4) * 28 + 'px)' : ''}">

            ${this.eAv(t.lead)}
<span class="tm-tn"><b>${this.esc(t.team_name)}</b><span>${sub}</span></span>

            ${t.is_active ? '' : '<span class="tm-off-tag">Inactive</span>'}

            ${stack ? `<span class="tm-stack">${stack}</span>` : ''}
<span class="tm-cnt">${subs ? subs + ' sub-team' + (subs > 1 ? 's' : '') : t.summary ? 'Name and lead only' : ms.length + (ms.length === 1 ? ' person' : ' people')}</span>
</button>`;

    }
 
    renderPanel() {

        this.$detail.html(this.detailHtml());

        if (this.mode === 'edit') { this.$modal.html(this.editHtml()); this.$modalBg.addClass('open'); }

        else if (this.mode === 'add') { this.$modal.html(this.addHtml()); this.$modalBg.addClass('open'); }

        else { this.$modal.empty(); this.$modalBg.removeClass('open'); }

    }
 
    // ================= people view =================

    renderPeople() {

        const q = this.pq.trim().toLowerCase();

        const me = (this.byUser[frappe.session.user] || {}).name || ('U:' + frappe.session.user);

        const all = this.peopleAll().map((p) => ({ p, ts: this.teamsOfP(p.key) })).filter(({ p, ts }) => {
            // own-teams view: only people in those teams (managers above a lead are sent only for "who sees")
            if (this.scoped && !ts.length && p.key !== me) return false;
            if (!q) return true;
            const e = this.byE[p.emp] || {};
            return [this.pName(p), e.designation, p.user].concat(ts.map((x) => x.team.team_name)).join(' ').toLowerCase().includes(q);
        });

        if (!all.length) { this.$list.html('<div class="tm-empty">No person matches.</div>'); return; }

        const card = ({ p, ts }) => {
            const e = this.byE[p.emp] || {};
            const leads = ts.filter((x) => x.kind === 'lead').map((x) => x.team.team_name);
            const others = ts.filter((x) => x.kind !== 'lead').map((x) => x.team.team_name);
            const where = leads.length ? 'Lead of ' + this.esc(this.list(leads, 2)) + (others.length ? ' · in ' + this.esc(this.list(others, 2)) : '')
                : others.length ? 'In ' + this.esc(this.list(others, 2)) : '<span class="tm-warn">no team</span>';
            const sub = [this.esc(e.designation || (p.emp ? 'No designation' : p.user)), p.user ? '' : 'no login', where].filter(Boolean).join(' · ');
            return `<button type="button" class="tm-team ${this.selP === p.key ? 'sel' : ''}" data-person="${this.esc(p.key)}" style="border-left-color:${leads.length ? '#1a2033' : ts.length ? '#2f4de0' : '#c8cfdd'}">
                ${this.pAv(p)}<span class="tm-tn"><b>${this.esc(this.pName(p))}</b><span>${sub}</span></span>
                <span class="tm-cnt">${ts.length} team${ts.length === 1 ? '' : 's'}</span></button>`;
        };

        const groups = [
            ['Team leads', all.filter((x) => x.ts.some((y) => y.kind === 'lead'))],
            ['Members', all.filter((x) => x.ts.length && !x.ts.some((y) => y.kind === 'lead'))],
            ['Not in any team', all.filter((x) => !x.ts.length)],
        ];

        this.$list.html(groups.filter(([, xs]) => xs.length)
            .map(([g, xs]) => `<div class="tm-grp">${g} <i>· ${xs.length}</i></div>` + xs.map(card).join('')).join(''));

    }

    personHtml() {

        const p = this.pByKey(this.selP);

        if (!p) return '<div class="tm-empty">Select a person to see their teams.</div>';

        const e = this.byE[p.emp] || {}, ts = this.teamsOfP(p.key);

        const nLead = ts.filter((x) => x.kind === 'lead').length, nIn = ts.length - nLead;

        const summary = ts.length ? [nLead ? 'Lead of ' + nLead : '', nIn ? 'member of ' + nIn : ''].filter(Boolean).join(' · ') : '<span class="tm-warn">Not in any team</span>';

        const boss = e.reports_to && this.byE[e.reports_to]
            ? `<button type="button" class="tm-golink sm" data-goperson="${this.esc(e.reports_to)}">${this.esc(this.eName(e.reports_to))}</button>` : '<span class="tm-muted">—</span>';

        const tag = { lead: '<span class="tm-src lead">Team lead</span>', auto: '<span class="tm-src auto">Reports to lead</span>', hand: '<span class="tm-src hand">Added by hand</span>' };

        const rows = ts.map(({ team: t, kind }) => {
            const c = this.tCol(t), ms = this.membersOf(t);
            const others = ms.filter((m) => m.kind !== 'lead' && this.mKey(m) !== p.key).map((m) => this.mName(m));
            const leadTxt = kind === 'lead' ? this.pName(p) + ' is the lead' : (t.lead ? 'Lead: ' + this.eName(t.lead) : 'No lead yet');
            const head = [leadTxt, t.type ? t.type : '', ms.length + (ms.length === 1 ? ' person' : ' people'), t.is_active ? '' : 'inactive'].filter(Boolean).join(' · ');
            const mates = others.length ? (kind === 'lead' ? 'Members: ' : 'With: ') + this.list(others, 6) : 'No other members';
            return `<div class="tm-mem"><span class="tm-av" style="background:${c[0]};color:${c[1]}">${this.esc(this.ini(t.team_name))}</span>
                <span class="tm-tn"><button type="button" class="tm-golink" data-goteam="${this.esc(t.name)}" title="Open team">${this.esc(t.team_name)}</button>
                <span>${this.esc(head)}</span>
                <span class="tm-mline" title="${this.esc(others.join(', '))}">${this.esc(mates)}</span></span>${tag[kind]}</div>`;
        }).join('') || `<div class="tm-muted" style="font-size:13px;padding:6px 2px">Not in any team yet.${p.user ? '' : ' No login, so they can only join a team through the reporting line.'}</div>`;

        const below = p.emp ? this.kidsE(p.emp) : [];

        return `
<div class="tm-d-top">${this.pAv(p)}
<div style="flex:1 1 auto;min-width:0"><h3 class="tm-d-name">${this.esc(this.pName(p))}</h3>
<div class="tm-d-sub">${this.esc(e.designation || (p.emp ? 'No designation' : 'No employee record'))}</div></div></div>
<div class="tm-kv">
<span>Teams</span><span>${summary}</span>
<span>Reports to</span><span>${boss}</span>
<span>Reports to them</span><span>${below.length ? below.map((id) => `<button type="button" class="tm-golink sm" data-goperson="${this.esc(id)}">${this.esc(this.eName(id))}</button>`).join(', ') : '<span class="tm-muted">No one</span>'}</span>
<span>Login</span><span>${p.user ? this.esc(p.user) : '<span class="tm-warn">No login</span>'}</span>
</div>
<div class="tm-h">Teams <span class="tm-hint">${ts.length}</span></div>
<div>${rows}</div>`;

    }

    detailHtml() {

        if (this.view === 'people') return this.personHtml();

        const t = this.byT[this.sel];

        if (!t) return '<div class="tm-empty">Select a team, or click <b>+ New team</b>.</div>';

        if (t.summary) return this.summaryHtml(t);

        if (!this.oversees(t)) return this.memberViewHtml(t);

        const c = this.tCol(t), ms = this.membersOf(t);

        const parentLead = t.parent_team && (this.byT[t.parent_team] || {}).lead;

        const rows = ms.map((m) => this.memberHtml(t, m)).join('') || '<div class="tm-muted" style="font-size:13px;padding:6px 2px">No one yet. Set a lead or add members.</div>';

        return `
<div class="tm-d-top">
<span class="tm-av" style="background:${c[1]};color:#fff">${this.esc(this.ini(t.team_name))}</span>
<div style="flex:1 1 auto;min-width:0"><h3 class="tm-d-name">${this.esc(t.team_name)}</h3>
<div class="tm-d-sub">${this.esc(t.type ? t.type + ' team' : 'No type set')}${t.parent_team ? ' · part of ' + this.esc(this.tName(t.parent_team)) : ' · top team'}</div></div>

                ${t.type ? `<span class="tm-pill" style="background:${c[0]};color:${c[1]}">${this.esc(t.type)}</span>` : ''}
</div>
<div class="tm-kv">
<span>Lead</span><span>${t.lead ? '<b>' + this.esc(this.eName(t.lead)) + '</b> <span class="tm-muted">· ' + this.esc((this.byE[t.lead] || {}).designation || '') + '</span>' : '<span class="tm-warn">No lead yet</span>'}</span>
<span>Part of</span><span>${t.parent_team ? this.esc(this.tName(t.parent_team)) + (parentLead ? ' <span class="tm-muted">· ' + this.esc(this.eName(parentLead)) + ' sees this team&#39;s records</span>' : '') : '<span class="tm-muted">— Top team —</span>'}</span>
<span>Members</span><span>${t.follow ? 'Follow the reporting line' + (t.lead ? ' <span class="tm-muted">· people below ' + this.esc(this.eName(t.lead)) + ' join automatically</span>' : '') : 'Only people added by hand'}</span>

                ${(t.additional || []).length ? `<span>Additional teams</span><span>${this.esc(t.additional.map((a) => this.tName(a)).join(', '))}</span>` : ''}

                ${t.description ? `<span>Description</span><span>${this.esc(t.description)}</span>` : ''}
<span>Status</span><span>${t.is_active ? '<span class="tm-ok">Active</span>' : '<span class="tm-bad">Inactive</span>'}</span>
</div>
<div class="tm-h">People <span class="tm-hint">${ms.length}</span>${this.can.write ? '<button type="button" class="tm-b tm-b-soft tm-b-sm tm-btn-addm">+ Add member</button>' : ''}</div>
<div>${rows}</div>
<div class="tm-h">Who sees records set to “${this.esc(t.team_name)}”</div>
<div class="tm-sees">${this.seesHtml(t, ms)}</div>
${this.can.write || this.can.delete ? `<div class="tm-btns">
${this.can.write ? '<button type="button" class="tm-b tm-b-blue tm-btn-edit">Edit team</button>' : ''}
${this.can.delete ? '<button type="button" class="tm-b tm-b-red tm-btn-del">Delete team</button>' : ''}
</div>` : '<div class="tm-ro">You can view teams. Ask a System Manager to change them.</div>'}`;

    }
 
    // Full team panel (setup, sources, who sees records) for: editors, the lead, leads of parent teams,
    // and managers above the lead. Plain members get memberViewHtml.
    oversees(t) {

        if (!this.scoped) return true;

        const me = (this.byUser[frappe.session.user] || {}).name;

        if (!me) return false;

        return t.lead === me
            || this.ancT(t.name).some((a) => (this.byT[a] || {}).lead === me)
            || (!!t.lead && this.bossChainE(t.lead).indexOf(me) >= 0);

    }

    // A member's view of their own team: their lead, their teammates, the parent team. No setup details.
    memberViewHtml(t) {

        const c = this.tCol(t), e = this.byE[t.lead] || {};

        const me = (this.byUser[frappe.session.user] || {}).name || ('U:' + frappe.session.user);

        const mates = this.membersOf(t).filter((m) => m.kind !== 'lead');

        const rows = mates.map((m) => {
            const d = m.emp ? (this.byE[m.emp] || {}).designation : '';
            const you = this.mKey(m) === me;
            return `<div class="tm-mem">${m.emp ? this.eAv(m.emp) : this.av(this.uName(m.user), ['#eef0f5', '#3a4258'])}
<span class="tm-tn"><button type="button" class="tm-golink" data-goperson="${this.esc(this.mKey(m))}">${this.esc(this.mName(m))}</button><span>${this.esc(d || '')}</span></span>
${you ? '<span class="tm-src auto">You</span>' : ''}</div>`;
        }).join('') || '<div class="tm-muted" style="font-size:13px;padding:6px 2px">No other members.</div>';

        return `
<div class="tm-d-top">
<span class="tm-av" style="background:${c[1]};color:#fff">${this.esc(this.ini(t.team_name))}</span>
<div style="flex:1 1 auto;min-width:0"><h3 class="tm-d-name">${this.esc(t.team_name)}</h3>
<div class="tm-d-sub">${this.esc(t.type ? t.type + ' team' : 'No type set')}${t.parent_team ? ' · part of ' + this.esc(this.tName(t.parent_team)) : ''}</div></div>
                ${t.type ? `<span class="tm-pill" style="background:${c[0]};color:${c[1]}">${this.esc(t.type)}</span>` : ''}
</div>
<div class="tm-kv">
<span>Your lead</span><span>${t.lead ? `<button type="button" class="tm-golink sm" data-goperson="${this.esc(t.lead)}">${this.esc(this.eName(t.lead))}</button> <span class="tm-muted">· ${this.esc(e.designation || '')}</span>` : '<span class="tm-warn">No lead yet</span>'}</span>
${t.parent_team ? `<span>Part of</span><span>${this.esc(this.tName(t.parent_team))}</span>` : ''}
${t.description ? `<span>Description</span><span>${this.esc(t.description)}</span>` : ''}
${t.is_active ? '' : '<span>Status</span><span class="tm-bad">Inactive</span>'}
</div>
<div class="tm-h">Your teammates <span class="tm-hint">${mates.length}</span></div>
<div>${rows}</div>`;

    }

    // A parent team the user is in only through one of its sub-teams: name and lead, no people list.
    summaryHtml(t) {

        const c = this.tCol(t), e = this.byE[t.lead] || {};

        const subs = this.kidsT(t.name).map((k) => `<button type="button" class="tm-golink sm" data-goteam="${this.esc(k.name)}">${this.esc(k.team_name)}</button>`).join(', ');

        return `
<div class="tm-d-top">
<span class="tm-av" style="background:${c[1]};color:#fff">${this.esc(this.ini(t.team_name))}</span>
<div style="flex:1 1 auto;min-width:0"><h3 class="tm-d-name">${this.esc(t.team_name)}</h3>
<div class="tm-d-sub">${this.esc(t.type ? t.type + ' team' : 'No type set')}${t.parent_team ? ' · part of ' + this.esc(this.tName(t.parent_team)) : ' · top team'}</div></div>
                ${t.type ? `<span class="tm-pill" style="background:${c[0]};color:${c[1]}">${this.esc(t.type)}</span>` : ''}
</div>
<div class="tm-kv">
<span>Lead</span><span>${t.lead ? `<button type="button" class="tm-golink sm" data-goperson="${this.esc(t.lead)}">${this.esc(this.eName(t.lead))}</button> <span class="tm-muted">· ${this.esc(e.designation || '')}</span>` : '<span class="tm-warn">No lead yet</span>'}</span>
${subs ? `<span>Your team${this.kidsT(t.name).length > 1 ? 's' : ''} in it</span><span>${subs}</span>` : ''}
${t.description ? `<span>Description</span><span>${this.esc(t.description)}</span>` : ''}
<span>Status</span><span>${t.is_active ? '<span class="tm-ok">Active</span>' : '<span class="tm-bad">Inactive</span>'}</span>
</div>
<div class="tm-ro">This is a parent team of your team, so only its name and lead are shown. You see the people of the teams you lead or belong to directly.</div>`;

    }

    memberHtml(t, m) {

        const e = m.emp ? this.byE[m.emp] || {} : {};

        const avatar = m.emp ? this.eAv(m.emp) : this.av(this.uName(m.user), ['#eef0f5', '#3a4258']);

        const bits = [e.designation || (m.user ? m.user : '')];

        if (!m.user) bits.push('no login');

        if (m.row && m.row.role) bits.push(m.row.role);

        const tag = m.kind === 'lead' ? '<span class="tm-src lead">Lead</span>'

            : m.kind === 'auto' ? `<span class="tm-src auto" title="Reports to ${this.esc(this.eName(e.reports_to))}">Reports to lead</span>`

                : '<span class="tm-src hand">Added by hand</span>';

        const P = [['is_primary', 'Primary'], ['can_read', 'Read'], ['can_write', 'Write'], ['can_share', 'Share']].filter(([k]) => this.has[k]);

        const perms = m.row && P.length

            ? `<span class="tm-perms">${P.map(([k, lb]) => `<button type="button" class="tm-perm ${m.row[k] ? 'on' : ''}" data-row="${this.esc(m.row.row)}" data-key="${k}" ${this.can.write ? `title="Click to turn ${m.row[k] ? 'off' : 'on'}"` : 'disabled'}>${lb}</button>`).join('')}</span>`

            : '';

        const rm = m.kind === 'hand' && this.can.write ?`<button type="button" class="tm-rm" data-row="${this.esc(m.row.row)}" title="Remove from team" aria-label="Remove from team">×</button>` : '<span style="width:26px;flex:0 0 auto"></span>';

        return `<div class="tm-mem">${avatar}<span class="tm-tn"><button type="button" class="tm-golink" data-goperson="${this.esc(this.mKey(m))}" title="See all teams of this person">${this.esc(this.mName(m))}</button><span>${this.esc(bits.filter(Boolean).join(' · '))}</span>${perms}</span>${tag}${rm}</div>`;

    }
 
    seesHtml(t, ms) {

        const out = [];

        out.push(['✓', '#0f6b3a', ms.length ? `The ${ms.length === 1 ? 'person' : ms.length + ' people'} above` : 'No one yet']);

        const ups = [];

        if (t.lead) this.bossChainE(t.lead).forEach((id) => ups.push(this.eName(id)));

        this.ancT(t.name).forEach((a) => { const l = (this.byT[a] || {}).lead; if (l && ups.indexOf(this.eName(l)) < 0) ups.push(this.eName(l)); });

        if (ups.length) out.push(['✓', '#0f6b3a', this.esc(this.list(ups)) + ' (managers above the lead and leads of the parent teams)']);

        const sibs = this.teams.filter((x) => x.name !== t.name && (x.parent_team || '') === (t.parent_team || '') && x.type === t.type && x.is_active).map((x) => x.team_name);

        if (sibs.length) out.push(['✕', '#9b1c1c', this.esc(this.list(sibs, 3)) + ' (other teams), unless the record is Global or shared with them']);

        out.push(['i', '#8a93a8', 'A member&#39;s <b>Private</b> records stay hidden from other members; only their managers see them.']);

        return out.map(([s, col, txt]) => `<span style="color:${col}">${s}</span><span>${txt}</span>`).join('');

    }
 
    // ---------- popup: new / edit team ----------

    editHtml() {

        const f = this.form;

        const below = f.follow && f.lead ? this.belowE(f.lead).map((id) => this.eName(id)) : [];

        return `
<div class="tm-m-head"><div><h3 class="tm-m-title">${f.name ? 'Edit ' + this.esc(this.tName(f.name)) : 'New team'}</h3>
<div class="tm-m-sub">Name it by purpose, so it stays the same when the lead changes.</div></div>
<button type="button" class="tm-m-x tm-cancel" aria-label="Close">×</button></div>
<div class="tm-m-body">

                ${f.err ? `<div class="tm-err">${this.esc(f.err)}</div>` : ''}
<section class="tm-sec"><div class="tm-sec-h">Basics</div>
<label class="tm-lb">Team name<input class="tm-in" data-f="team_name" value="${this.esc(f.team_name)}" placeholder="Team Vijay"></label>
<div class="tm-lb" style="margin-top:10px">Type<span class="tm-types">${this.typeOpts.map((o) => `<button type="button" class="tm-f ${f.type === o ? 'on' : ''}" data-settype="${this.esc(o)}">${this.esc(o)}</button>`).join('')}</span></div>
<label class="tm-lb" style="margin-top:10px"><span>Description <span style="font-weight:400;color:#a3abbd">(optional)</span></span><input class="tm-in" data-f="description" value="${this.esc(f.description)}"></label>
</section>
<section class="tm-sec"><div class="tm-sec-h">Lead and place</div>
<div class="tm-lb">Lead${this.leadFieldHtml(f)}</div>
<div class="tm-lb" style="margin-top:10px"><span>Part of <span style="font-weight:400;color:#a3abbd">(parent team)</span></span>${this.parentFieldHtml(f)}</div>
<div class="tm-hint" style="margin-top:8px">The parent team&#39;s lead sees this team&#39;s records. Leave empty for a top team.</div>
</section>
<section class="tm-sec"><div class="tm-sec-h">Members</div>
<label class="tm-check"><input type="checkbox" data-f="follow" ${f.follow ? 'checked' : ''}>
<span><b>Follow the reporting line</b><span class="tm-hint">Everyone below the lead is a member, now and later. When someone is dragged to a new manager on the People page, they move with it.</span></span></label>

                    ${f.follow ? `<div class="tm-note" style="margin-top:10px">${f.lead ? (below.length ? 'Members now: <b>' + this.esc(this.list(below, 8)) + '</b>.' : 'No one reports to the lead yet.') : 'Pick a lead to see who joins.'} You can add more people by hand after saving.</div>` : ''}

                    ${f.name ? `<label class="tm-check" style="margin-top:12px"><input type="checkbox" data-f="is_active" ${f.is_active ? 'checked' : ''}><span><b>Active</b><span class="tm-hint">Untick to hide the team without deleting it.</span></span></label>` : ''}
</section>
</div>
<div class="tm-m-foot"><button type="button" class="tm-b tm-b-white tm-cancel">Cancel</button>
<button type="button" class="tm-b tm-b-blue tm-save" ${f.saving ? 'disabled' : ''}>${f.saving ? 'Saving…' : (f.name ? 'Save changes' : 'Create team')}</button></div>`;

    }
 
    leadFieldHtml(f) {

        const open = this.pop === 'lead', e = this.byE[f.lead];

        const main = e ? `<b>${this.esc(this.eName(f.lead))}</b><span class="tm-pick-path">${this.esc(e.designation || '')}</span>` : '<b>— No lead —</b>';

        return `<button type="button" class="tm-pick tm-pick-lead ${open ? 'open' : ''}">${e ? this.eAv(f.lead) : ''}<span class="tm-pick-main">${main}</span><span class="tm-chev">${open ? '▴' : '▾'}</span></button>`

            + (open ? `<div class="tm-pop"><div class="tm-pop-search"><span>⌕</span><input class="tm-pop-q" placeholder="Search people…" value="${this.esc(this.popQ)}"></div>
<div class="tm-pop-list">${this.leadListHtml(f)}</div>
<div class="tm-pop-foot"><span>Managers first</span><button type="button" class="tm-linkbtn tm-lead-none">No lead</button></div></div>` : '');

    }
 
    leadListHtml(f) {

        const q = this.popQ.trim().toLowerCase();

        const ppl = this.people.filter((e) => !q || (this.eName(e.name) + ' ' + (e.designation || '')).toLowerCase().includes(q));

        const mgr = ppl.filter((e) => this.kidsE(e.name).length), rest = ppl.filter((e) => !this.kidsE(e.name).length);

        const row = (e) => `<button type="button" class="tm-popt ${f.lead === e.name ? 'sel' : ''}" data-lead="${this.esc(e.name)}">${this.eAv(e.name)}
<span class="tm-popt-t"><b>${this.esc(this.eName(e.name))}${f.lead === e.name ? ' ✓' : ''}</b><span>${this.esc(e.designation || 'No designation')}${this.kidsE(e.name).length ? ' · ' + this.belowE(e.name).length + ' below' : ''}</span></span></button>`;

        if (!ppl.length) return '<div class="tm-empty">No one matches.</div>';

        return (mgr.length ? '<div class="tm-pop-group">Managers (have people below)</div>' + mgr.map(row).join('') : '')

            + (rest.length ? '<div class="tm-pop-group">Everyone else</div>' + rest.map(row).join('') : '');

    }
 
    parentFieldHtml(f) {

        const open = this.pop === 'parent', p = this.byT[f.parent_team];

        const main = p ? `<b>${this.esc(p.team_name)}</b><span class="tm-pick-path">${p.lead ? 'Lead ' + this.esc(this.eName(p.lead)) : 'No lead'}${p.type ? ' · ' + this.esc(p.type) : ''}</span>` : '<b>— None (top team) —</b>';

        return `<button type="button" class="tm-pick tm-pick-parent ${open ? 'open' : ''}"><span class="tm-pick-main">${main}</span><span class="tm-chev">${open ? '▴' : '▾'}</span></button>`

            + (open ? `<div class="tm-pop"><div class="tm-pop-search"><span>⌕</span><input class="tm-pop-q" placeholder="Search teams…" value="${this.esc(this.popQ)}"></div>
<div class="tm-pop-list">${this.parentListHtml(f)}</div>
<div class="tm-pop-foot"><span>A team cannot be part of its own sub-team</span><button type="button" class="tm-linkbtn tm-parent-none">None</button></div></div>` : '');

    }
 
    parentListHtml(f) {

        const q = this.popQ.trim().toLowerCase();

        const banned = {}; if (f.name) { banned[f.name] = 1; this.belowT(f.name).forEach((n) => { banned[n] = 1; }); }

        const ts = this.teams.filter((t) => !banned[t.name] && (!q || t.team_name.toLowerCase().includes(q)));

        if (!ts.length) return '<div class="tm-empty">No team to pick.</div>';

        return ts.map((t) => `<button type="button" class="tm-popt ${f.parent_team === t.name ? 'sel' : ''}" data-parent="${this.esc(t.name)}">${this.eAv(t.lead)}
<span class="tm-popt-t"><b>${'— '.repeat(Math.min(this.ancT(t.name).length, 4))}${this.esc(t.team_name)}${f.parent_team === t.name ? ' ✓' : ''}</b><span>${t.lead ? 'Lead ' + this.esc(this.eName(t.lead)) : 'No lead'}${t.type ? ' · ' + this.esc(t.type) : ''}${t.is_active ? '' : ' · inactive'}</span></span></button>`).join('');

    }
 
    // ---------- popup: add member ----------

    addHtml() {

        const t = this.byT[this.sel] || {}, n = Object.keys(this.addSel).length;

        return `
<div class="tm-m-head"><div><h3 class="tm-m-title">Add to ${this.esc(t.team_name)}</h3>
<div class="tm-m-sub">Tick the people to add. They keep their own manager. Only people with a login can be added.</div></div>
<button type="button" class="tm-m-x tm-cancel" aria-label="Close">×</button></div>
<div class="tm-m-body">
<div class="tm-msearch"><span>⌕</span><input class="tm-add-q" placeholder="Search people…" value="${this.esc(this.addQ)}"></div>
<div class="tm-mlist">${this.addListHtml(t)}</div>
<div class="tm-note" style="margin-top:10px">Adding someone here gives them <b>Team</b> access to ${this.esc(t.team_name)}&#39;s records. It does not change whom they report to.</div>
</div>
<div class="tm-m-foot"><span class="tm-foot-n">${n} selected</span><button type="button" class="tm-b tm-b-white tm-cancel">Cancel</button>
<button type="button" class="tm-b tm-b-blue tm-add-save" ${n && !this.form.saving ? '' : 'disabled'}>${this.form.saving ? 'Adding…' : 'Add ' + (n || '') + (n === 1 ? ' person' : ' people')}</button></div>`;

    }
 
    addListHtml(t) {

        const q = this.addQ.trim().toLowerCase();

        const handUsers = {}; (t.members || []).forEach((m) => { if (m.user) handUsers[m.user] = 1; });

        const autoIds = {}; if (t.follow && t.lead) this.belowE(t.lead).forEach((id) => { autoIds[id] = 1; });

        const leadCat = this.cats[(this.byE[t.lead] || {}).designation] || '';

        const ppl = this.people.filter((e) => e.name !== t.lead && !(e.user_id && handUsers[e.user_id])
&& (!q || (this.eName(e.name) + ' ' + (e.designation || '')).toLowerCase().includes(q)));

        if (!ppl.length) return '<div class="tm-empty">No one else to add.</div>';

        const teamsOf = (e) => this.teams.filter((x) => x.name !== t.name && this.membersOf(x).some((m) => m.emp === e.name)).map((x) => x.team_name);

        const row = (e) => {

            const dis = !e.user_id, on = !!this.addSel[e.user_id];

            const other = teamsOf(e);

            const sub = [e.designation || 'No designation', dis ? 'no login' : '', autoIds[e.name] ? 'already in (reports to lead)' : (other.length ? 'in ' + other.slice(0, 2).join(', ') : 'no team')].filter(Boolean).join(' · ');

            return `<label class="tm-opt ${dis ? 'dis' : ''}"><input type="checkbox" class="tm-add-tick" value="${this.esc(e.user_id || '')}" ${on ? 'checked' : ''} ${dis ? 'disabled' : ''}>

                ${this.eAv(e.name)}<span class="tm-tn"><b>${this.esc(this.eName(e.name))}</b><span>${this.esc(sub)}</span></span></label>`;

        };

        const sug = leadCat ? ppl.filter((e) => this.cats[e.designation] === leadCat) : [];

        const rest = ppl.filter((e) => sug.indexOf(e) < 0);

        return (sug.length ? `<div class="tm-pop-group">Suggested · ${this.esc(leadCat)}</div>` + sug.map(row).join('') : '')

            + (rest.length ? `<div class="tm-pop-group">${sug.length ? 'Everyone else' : 'People'}</div>` + rest.map(row).join('') : '');

    }
 
    scrollToSel() {
        const el = this.$list && this.$list.find('.tm-team.sel')[0];
        if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
    }

    // ================= actions =================

    openEdit(isNew) {

        const t = isNew ? null : this.byT[this.sel];

        this.mode = 'edit'; this.pop = null; this.popQ = '';

        this.form = t

            ? { name: t.name, team_name: t.team_name, type: t.type || this.typeOpts[0] || '', description: t.description || '', lead: t.lead || '', parent_team: t.parent_team || '', follow: t.follow ? 1 : 0, is_active: t.is_active ? 1 : 0, err: '', saving: false }

            : { name: null, team_name: '', type: (this.filter !== 'All' && this.typeOpts.indexOf(this.filter) >= 0) ? this.filter : (this.typeOpts[0] || ''), description: '', lead: '', parent_team: '', follow: 1, is_active: 1, err: '', saving: false };

        this.renderPanel();

        this.$modal.find('[data-f="team_name"]').trigger('focus');

    }
 
    openAdd() { this.mode = 'add'; this.addSel = {}; this.addQ = ''; this.form = { saving: false }; this.renderPanel(); this.$modal.find('.tm-add-q').trigger('focus'); }

    closeForm() { this.mode = 'view'; this.form = null; this.pop = null; this.renderPanel(); }
 
    saveTeam() {

        const f = this.form;

        if (!String(f.team_name || '').trim()) { f.err = 'Enter a team name'; return this.renderPanel(); }

        const clash = this.teams.find((t) => t.name !== f.name && t.team_name.trim().toLowerCase() === f.team_name.trim().toLowerCase());

        if (clash) { f.err = 'A team with this name already exists'; return this.renderPanel(); }

        f.err = ''; f.saving = true; this.renderPanel();

        const data = { name: f.name, team_name: f.team_name.trim(), type: f.type, description: f.description, lead: f.lead, parent_team: f.parent_team, follow: f.follow, is_active: f.is_active };

        frappe.call({ method: TM_API + 'save_team', args: { data: JSON.stringify(data) }, freeze: true })

            .then((r) => { frappe.show_alert({ message: (f.name ? 'Saved ' : 'Created ') + data.team_name, indicator: 'green' }); this.closeForm(); this.load(r.message); })

            .catch(() => { if (this.form) { this.form.saving = false; this.renderPanel(); } });

    }
 
    deleteTeam() {

        const t = this.byT[this.sel]; if (!t) return;

        const kids = this.kidsT(t.name);

        if (kids.length) {

            return frappe.msgprint({ title: 'Cannot delete', indicator: 'orange', message: this.esc(t.team_name) + ' has sub-teams: ' + this.esc(kids.map((k) => k.team_name).join(', ')) + '. Move or delete them first.' });

        }

        frappe.confirm(`Delete <b>${this.esc(t.team_name)}</b>? Records set to this team will no longer be shared with its people. You can untick <b>Active</b> instead to keep it.`, () => {

            frappe.call({ method: TM_API + 'delete_team', args: { name: t.name }, freeze: true }).then(() => {

                frappe.show_alert({ message: 'Deleted ' + t.team_name, indicator: 'green' });

                this.sel = t.parent_team || null; this.load();

            });

        });

    }
 
    addMembers() {

        const users = Object.keys(this.addSel); if (!users.length) return;

        const team = this.sel; this.form.saving = true; this.renderPanel();

        frappe.call({ method: TM_API + 'add_members', args: { team, users: JSON.stringify(users) }, freeze: true })

            .then((r) => { frappe.show_alert({ message: 'Added ' + ((r.message || {}).added || 0) + ' to ' + this.tName(team), indicator: 'green' }); this.closeForm(); this.load(team); })

            .catch(() => { if (this.form) { this.form.saving = false; this.renderPanel(); } });

    }
 
    removeMember(row) {

        const team = this.sel, t = this.byT[team];

        const m = (t.members || []).find((x) => x.row === row);

        frappe.call({ method: TM_API + 'remove_member', args: { team, row }, freeze: true }).then(() => {

            frappe.show_alert({ message: 'Removed ' + this.uName(m && m.user) + ' from ' + this.tName(team), indicator: 'green' });

            this.load(team);

        });

    }
 
    setMember(row, key) {

        const team = this.sel, m = (this.byT[team].members || []).find((x) => x.row === row);

        if (!m) return;

        const value = m[key] ? 0 : 1;

        m[key] = value; this.renderPanel();             // show the change at once

        frappe.call({ method: TM_API + 'set_member', args: { team, row, key, value } })

            .catch(() => { m[key] = value ? 0 : 1; this.renderPanel(); });

    }
 
    // ================= events =================

    bind() {

        if (!this.$root || !this.$root.length) return;

        const $r = this.$root, F = () => this.form;

        $r.off();

        const refreshPop = () => this.$modal.find('.tm-pop-list').html(this.pop === 'lead' ? this.leadListHtml(F()) : this.parentListHtml(F()));
 
        // list

        $r.on('click', '.tm-team[data-team]', (e) => { this.sel = $(e.currentTarget).attr('data-team'); this.renderList(); this.renderPanel(); });

        $r.on('click', '.tm-team[data-person]', (e) => { this.selP = $(e.currentTarget).attr('data-person'); this.renderList(); this.renderPanel(); });

        $r.on('click', '.tm-filters .tm-f', (e) => { this.filter = $(e.currentTarget).attr('data-type'); this.renderFilters(); this.renderList(); });

        $r.on('change', '.tm-show-off', (e) => { this.showOff = e.target.checked; this.renderFilters(); this.renderList(); if (this.view === 'people') this.renderPanel(); });

        $r.on('input', '.tm-search', frappe.utils.debounce((e) => { if (this.view === 'people') this.pq = e.target.value; else this.q = e.target.value; this.renderList(); }, 250));

        // Teams | People switch, and jumping between a team and a person
        $r.on('click', '.tm-view', (e) => { this.view = $(e.currentTarget).attr('data-view'); this.renderView(); });

        $r.on('click', '[data-goperson]', (e) => {
            e.stopPropagation();
            this.view = 'people'; this.selP = $(e.currentTarget).attr('data-goperson'); this.pq = '';
            this.renderView(); this.scrollToSel();
        });

        $r.on('click', '[data-goteam]', (e) => {
            e.stopPropagation();
            this.view = 'teams'; this.sel = $(e.currentTarget).attr('data-goteam'); this.filter = 'All'; this.q = '';
            this.renderView(); this.scrollToSel();
        });
 
        // details

        $r.on('click', '.tm-btn-new', () => this.openEdit(true));

        $r.on('click', '.tm-btn-edit', () => this.openEdit(false));

        $r.on('click', '.tm-btn-del', () => this.deleteTeam());

        $r.on('click', '.tm-btn-addm', () => this.openAdd());

        $r.on('click', '.tm-rm', (e) => this.removeMember($(e.currentTarget).attr('data-row')));

        $r.on('click', '.tm-perm', (e) => this.setMember($(e.currentTarget).attr('data-row'), $(e.currentTarget).attr('data-key')));
 
        // popups

        $r.on('click', '.tm-cancel', () => this.closeForm());

        $r.on('click', '.tm-save', () => this.saveTeam());

        $r.on('click', '.tm-add-save', () => this.addMembers());

        $r.on('input change', '.tm-modal [data-f]', (e) => {

            const k = $(e.currentTarget).attr('data-f'), t = e.currentTarget;

            if (t.type === 'checkbox') { F()[k] = t.checked ? 1 : 0; this.renderPanel(); } else { F()[k] = t.value; }

        });

        $r.on('click', '[data-settype]', (e) => { F().type = $(e.currentTarget).attr('data-settype'); this.renderPanel(); });
 
        // pickers

        $r.on('click', '.tm-pick-lead', () => { this.pop = this.pop === 'lead' ? null : 'lead'; this.popQ = ''; this.renderPanel(); this.$modal.find('.tm-pop-q').trigger('focus'); });

        $r.on('click', '.tm-pick-parent', () => { this.pop = this.pop === 'parent' ? null : 'parent'; this.popQ = ''; this.renderPanel(); this.$modal.find('.tm-pop-q').trigger('focus'); });

        $r.on('input', '.tm-pop-q', (e) => { this.popQ = e.target.value; refreshPop(); });

        $r.on('click', '.tm-popt[data-lead]', (e) => { F().lead = $(e.currentTarget).attr('data-lead'); this.pop = null; this.renderPanel(); });

        $r.on('click', '.tm-lead-none', () => { F().lead = ''; this.pop = null; this.renderPanel(); });

        $r.on('click', '.tm-popt[data-parent]', (e) => { F().parent_team = $(e.currentTarget).attr('data-parent'); this.pop = null; this.renderPanel(); });

        $r.on('click', '.tm-parent-none', () => { F().parent_team = ''; this.pop = null; this.renderPanel(); });

        $r.on('mousedown', '.tm-modal', (e) => {

            if (this.pop && !$(e.target).closest('.tm-pop, .tm-pick').length) { this.pop = null; this.renderPanel(); }

        });
 
        // add member list

        $r.on('input', '.tm-add-q', (e) => { this.addQ = e.target.value; this.$modal.find('.tm-mlist').html(this.addListHtml(this.byT[this.sel] || {})); });

        $r.on('change', '.tm-add-tick', (e) => {

            const u = e.target.value; if (!u) return;

            if (e.target.checked) this.addSel[u] = 1; else delete this.addSel[u];

            const n = Object.keys(this.addSel).length;

            this.$modal.find('.tm-foot-n').text(n + ' selected');

            this.$modal.find('.tm-add-save').prop('disabled', !n).text('Add ' + (n || '') + (n === 1 ? ' person' : ' people'));

        });

    }

}
 