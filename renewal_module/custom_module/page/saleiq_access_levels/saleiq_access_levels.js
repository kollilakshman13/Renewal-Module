// renewal_module/custom_module/page/saleiq_access_levels/saleiq_access_levels.js

// Layout: saleiq_access_levels.html · styles: saleiq_access_levels.css · server: saleiq_access_levels.py (+ custom_module/access.py)

const AL_API = 'renewal_module.custom_module.page.saleiq_access_levels.saleiq_access_levels.';

// Shown inside the support layout (sidebar + navbar), at /app/access-levels.
// The /app/access-levels -> saleiq-access-levels alias lives in public/js/issue_themes/brandlogo.js.

const AL_PAGE = 'saleiq-access-levels', AL_URL = '/app/access-levels';

frappe.pages[AL_PAGE].on_page_load = function () { };

frappe.pages[AL_PAGE].on_page_show = function (wrapper) {

    $('body').attr('data-route', AL_PAGE);

    alSetUrl();

    const mount = () => {

        const $c = $('#support-page-content');

        if (!$c.length) return setTimeout(mount, 50);

        // Already on screen (e.g. route change back to this page): just refresh the data
        if (frappe.saleiq_access_levels && $.contains(document, frappe.saleiq_access_levels.$root[0])) {
            frappe.saleiq_access_levels.load();
        } else {
            $(document).off('mousedown.saleiqaccess');
            $c.empty();
            frappe.saleiq_access_levels = new SaleIQAccessLevels({ main: $c });
        }

        alActiveSidebar();

    };

    const withLayout = (cb) => {
        if (typeof loadSupportLayout === 'function') return cb();
        frappe.require(['/assets/renewal_module/css/issue_themes/support_theme2.css']);
        frappe.require(['/assets/renewal_module/js/issue_themes/support_layout2.js'], () => setTimeout(cb, 10));
    };

    withLayout(() => {
        const onScreen = frappe.saleiq_access_levels && $.contains(document, frappe.saleiq_access_levels.$root[0])
            && $.contains(wrapper, frappe.saleiq_access_levels.$root[0]);
        if (onScreen) return mount();
        loadSupportLayout(wrapper, mount);
    });

};

function alSetUrl() {
    try { if (window.location.pathname !== AL_URL) window.history.replaceState(null, document.title, AL_URL); } catch (e) { /* ignore */ }
}

function alActiveSidebar() {
    $('.side-nav-link').removeClass('active-menu');
    $('.side-nav-item').removeClass('active-menu-item');
    $('.menu-parent').removeClass('active');
    const $a = $(`.side-nav-link[data-page="${AL_PAGE}"]`).addClass('active-menu');
    $a.closest('.side-nav-item').addClass('active-menu-item');
    $a.closest('.menu-parent').addClass('active');
    if (window.syncSupportSidebarArrows) window.syncSupportSidebarArrows();
}

class SaleIQAccessLevels {

    constructor(page) {

        this.page = page;

        this.rows = [];

        this.busy = {};

        this.chk = { user: null, userName: '', doctype: null, rec: null, recLabel: '' };

        this.pop = null; this.popQ = ''; this.popItems = [];

        this.add = { q: '', results: [] };

        this.$root = $(frappe.render_template('saleiq_access_levels', {})).appendTo(page.main);

        this.$table = this.$root.find('.al-table');

        this.$chk = this.$root.find('.al-check-row');

        this.$res = this.$root.find('.al-result');

        this.$modalBg = this.$root.find('.al-modal-bg');

        this.$modal = this.$root.find('.al-modal');

        this.bind();

        this.load();

        this.renderChecker();

    }

    load() {

        return frappe.call(AL_API + 'get_settings').then((r) => {

            this.rows = r.message || [];

            if (!this.chk.doctype && this.rows.length) this.chk.doctype = this.defaultDoc();

            this.renderTable(); this.renderChecker();

        }).catch(() => {

            this.$root.find('.al-check-row, .al-result, .al-open-add').remove();

            this.$table.html('<div class="al-empty">Only a System Manager can view or change Access Levels.</div>');

        });

    }

    esc(s) { return frappe.utils.escape_html(s == null ? '' : String(s)); }

    row(dt) { return this.rows.find((x) => x.doctype === dt); }

    // ================= per document table =================

    renderTable() {

        if (!this.rows.length) { this.$table.html('<div class="al-empty">No documents yet. Run access_setup, or click + Add document.</div>'); return; }

        const tick = (r, k, na) => na ? '<span class="al-tick na" title="Not possible for this document"></span>'

            : `<button type="button" class="al-tick ${r[k] ? 'on' : ''}" data-dt="${this.esc(r.doctype)}" data-k="${k}" ${this.busy[r.doctype] ? 'disabled' : ''}>${r[k] ? '✓' : ''}</button>`;

        const cnt = (r) => r.counts ? `${r.counts.Private} · ${r.counts.Team} · ${r.counts.Global}${r.counts[''] ? ` <span class="al-muted" title="Records with no visibility set">(+${r.counts['']} empty)</span>` : ''}` : '<span class="al-muted">—</span>';

        this.$table.html(`<table class="al-t"><thead><tr><th>Document</th><th>Access engine</th><th>Fields on the record</th><th>New records start as</th>
<th>Managers see<br>Private</th><th>Brand limit<br>applies</th><th>Customer team<br>applies</th><th>Records now<br>Private · Team · Global</th></tr></thead><tbody>

            ${this.rows.map((r) => `<tr class="${r.enabled ? '' : 'off'}">
<td class="al-dt"><b>${this.esc(r.label)}</b><span>${this.esc(r.doctype)}</span></td>
<td><button type="button" class="al-tg ${r.enabled ? '' : 'off'}" data-dt="${this.esc(r.doctype)}" data-k="enabled"

                    ${r.has_fields && !this.busy[r.doctype] ? '' : 'disabled'} title="${r.has_fields ? (r.enabled ? 'Turn the engine off' : 'Turn the engine on') : 'Add the fields first'}" aria-label="Access engine for ${this.esc(r.label)}"></button></td>
<td>${r.has_fields ? '<span class="al-okf">✓ Ready</span>' : `<span class="al-miss">Fields missing</span><button type="button" class="al-b al-b-soft al-b-sm al-addf" data-dt="${this.esc(r.doctype)}" ${this.busy[r.doctype] ? 'disabled' : ''}>${this.busy[r.doctype] === 'fields' ? 'Adding…' : 'Add fields'}</button>`}</td>
<td class="dim"><span class="al-vis">${['Private', 'Team', 'Global'].map((v) => `<button type="button" class="${r.default_visibility === v ? 'on' : ''}" data-dt="${this.esc(r.doctype)}" data-vis="${v}">${v}</button>`).join('')}</span></td>
<td class="dim">${tick(r, 'managers_see_private')}</td>
<td class="dim">${tick(r, 'brand_limit', !r.brand_possible)}</td>
<td class="dim">${tick(r, 'customer_team')}</td>
                <td class="al-cnt">${cnt(r)}${r.has_fields ? `<div style="margin-top:4px"><button type="button" class="al-b al-b-white al-b-sm al-chvis" data-dt="${this.esc(r.doctype)}" ${this.busy[r.doctype] ? 'disabled' : ''}>Change visibility…</button></div>` : ''}</td>
 
</tr>`).join('')}</tbody></table>`);

    }

    saveRule(dt, data, msg) {

        this.busy[dt] = 'save'; this.renderTable();

        return frappe.call({ method: AL_API + 'save_rule', args: { doctype: dt, data: JSON.stringify(data) } })

            .then((r) => { const i = this.rows.findIndex((x) => x.doctype === dt); this.rows[i] = r.message; if (msg) frappe.show_alert({ message: msg, indicator: 'green' }); })

            .catch(() => { }).then(() => { delete this.busy[dt]; this.renderTable(); });

    }

    addFields(dt) {

        const r = this.row(dt);

        frappe.confirm(`Add <b>Visibility</b> and <b>Teams</b> to <b>${this.esc(dt)}</b>? They go in an Access section at the end of its form, and existing records are set to <b>${this.esc(r.default_visibility)}</b>.`, () => {

            this.busy[dt] = 'fields'; this.renderTable();

            frappe.call({ method: AL_API + 'add_fields', args: { doctype: dt }, freeze: true, freeze_message: 'Adding fields to ' + dt + '…' })

                .then((x) => { const i = this.rows.findIndex((y) => y.doctype === dt); this.rows[i] = x.message; frappe.show_alert({ message: 'Fields added to ' + dt, indicator: 'green' }); })

                .catch(() => { }).then(() => { delete this.busy[dt]; this.renderTable(); });

        });

    }

    // ================= change visibility (pick records with filters) =================

    changeVisibility(dt) {

        const r = this.row(dt), esc = (s) => this.esc(s);

        const fmt = (n) => Number(n || 0).toLocaleString('en-IN');

        const td = 'padding:7px 10px;text-align:left';

        let d = null, fg = null, last = null, seq = 0;

        const setBtn = () => {

            if (!d) return;

            const v = d.get_value('visibility') || 'Global';

            d.get_primary_btn().text(last ? `Set ${fmt(last.matched)} to ${v}` : `Set to ${v}`).prop('disabled', !last || !last.matched);

        };

        const preview = frappe.utils.debounce(() => {

            const my = ++seq, $p = d.get_field('preview').$wrapper;

            $p.html('<div style="padding:10px;color:#8a93a8">Counting…</div>');

            frappe.call({ method: AL_API + 'preview_visibility', args: { doctype: dt, filters: JSON.stringify(fg.get_filters()) } }).then((x) => {

                if (my !== seq) return;

                last = x.message; const c = last.counts;

                const rows = last.sample.map((s) => `<tr><td style="${td}"><b>${esc(s.title || s.name)}</b>${s.title && s.title !== s.name ? `<div style="font-size:11px;color:#8a93a8">${esc(s.name)}</div>` : ''}</td><td style="${td}">${esc(s.owner)}</td><td style="${td}">${esc(s.visibility || 'empty')}</td></tr>`).join('');

                $p.html(`<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:12px 14px;border-radius:12px;background:#eef2ff;color:#2f4de0">
<b style="font-size:18px">${fmt(last.matched)}</b> of ${fmt(last.total)} ${esc(r.label)} records match
<span style="margin-left:auto;color:#5b6478;font-size:12px">Now: ${fmt(c.Private)} Private · ${fmt(c.Team)} Team · ${fmt(c.Global)} Global${c['Not set'] ? ' · ' + fmt(c['Not set']) + ' empty' : ''}</span></div>

                    ${rows ? `<table style="width:100%;margin-top:8px;font-size:12.5px;border:1px solid #eef0f5"><thead><tr style="background:#f7f8fc;color:#5b6478;font-size:11px"><th style="${td}">Record</th><th style="${td}">Created by</th><th style="${td}">Visibility now</th></tr></thead><tbody>${rows}</tbody></table>` : ''}

                    ${last.matched > last.sample.length ? `<div style="text-align:center;color:#8a93a8;font-size:12px;margin-top:6px">first ${last.sample.length} shown · ${fmt(last.matched - last.sample.length)} more</div>` : ''}`);

                setBtn();

            });

        }, 400);

        const apply = (v) => {

            if (!last || !last.matched) { frappe.msgprint('No records match the filters.'); return; }

            const teams = (v.teams || []).map((t) => t.team).filter(Boolean);

            if (v.visibility === 'Team' && !teams.length) { frappe.msgprint('Pick at least one team.'); return; }

            const n = fmt(last.matched), rest = fmt(last.total - last.matched);

            frappe.confirm(`Set <b>${n} ${esc(r.label)}</b> records to <b>${v.visibility}</b>?<br><span style="color:#5b6478">Only records matching your filters change. The other ${rest} stay as they are.</span>`, () => {

                frappe.call({
                    method: AL_API + 'set_visibility', freeze: true, freeze_message: 'Updating ' + n + ' records…',

                    args: { doctype: dt, visibility: v.visibility, filters: JSON.stringify(fg.get_filters()), teams: JSON.stringify(teams) }
                })

                    .then((x) => {

                        const i = this.rows.findIndex((y) => y.doctype === dt); this.rows[i] = x.message.row; this.renderTable();

                        d.hide();

                        frappe.show_alert({ message: fmt(x.message.changed) + ' ' + r.label + ' records are now ' + v.visibility, indicator: 'green' });

                    });

            });

        };

        frappe.model.with_doctype(dt, () => {

            d = new frappe.ui.Dialog({

                title: 'Change visibility · ' + r.label, size: 'large',

                fields: [

                    { fieldtype: 'HTML', fieldname: 'h1', options: '<b>1 · Which records</b> <span style="color:#8a93a8;font-size:12px">all filters must match</span>' },

                    { fieldtype: 'HTML', fieldname: 'filters' },

                    { fieldtype: 'HTML', fieldname: 'h2', options: '<b>2 · Matching records</b>' },

                    { fieldtype: 'HTML', fieldname: 'preview' },

                    { fieldtype: 'Select', fieldname: 'visibility', label: '3 · Set them to', options: ['Private', 'Team', 'Global'], default: 'Global', reqd: 1, change: () => setBtn() },

                    { fieldtype: 'Table MultiSelect', fieldname: 'teams', label: 'Teams', options: 'SaleIQ Record Team', depends_on: "eval:doc.visibility=='Team'" },

                ],

                primary_action_label: 'Set to Global',

                primary_action: (v) => apply(v),

            });

            fg = new frappe.ui.FilterGroup({ parent: d.get_field('filters').$wrapper, doctype: dt, on_change: () => { last = null; setBtn(); preview(); } });

            d.show(); setBtn(); preview();

        });

    }


    // ================= checker =================

    renderChecker() {

        const c = this.chk;

        const field = (kind, label, main, sub) => `<div class="al-lb">${label}<div class="al-field">
<button type="button" class="al-pick al-pick-${kind} ${this.pop === kind ? 'open' : ''}"><span class="al-pick-main"><b>${main}</b>${sub ? `<span class="al-pick-path">${sub}</span>` : ''}</span><span class="al-chev">${this.pop === kind ? '▴' : '▾'}</span></button>

            ${this.pop === kind ? `<div class="al-pop"><div class="al-pop-search"><span>⌕</span><input class="al-pop-q" placeholder="Search…" value="${this.esc(this.popQ)}"></div><div class="al-pop-list">${this.popListHtml()}</div></div>` : ''}
</div></div>`;

        const r = this.row(c.doctype) || {};

        this.$chk.html(

            field('user', 'Person', c.user ? this.esc(c.userName) : '— Pick a person —', c.user ? this.esc(c.user) : '')

            + field('doc', 'Document', c.doctype ? this.esc(r.label || c.doctype) : '— Pick a document —', c.doctype ? (r.enabled ? 'engine on' : 'engine off') : '')

            + field('rec', 'Record', c.rec ? this.esc(c.rec) : '— Pick a record —', c.rec ? this.esc(c.recLabel) : '')

            + `<div class="al-acts"><button type="button" class="al-b al-b-blue al-run" ${c.user && c.doctype && c.rec ? '' : 'disabled'}>Check</button>`
            + `<button type="button" class="al-clear" title="Clear person, record and result" aria-label="Clear" ${this.chkDirty() ? '' : 'disabled'}>`
            + '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M3 4v5h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
            + '</button></div>');

        if (this.pop) this.placePop();

    }

    // The checker is the last card, so a list opening downwards gets cut off by the page's scroll area.
    // Open it upwards when there is more room above, and fit its height to the room it has.
    placePop() {

        const pop = this.$chk.find('.al-pop')[0], pick = pop && $(pop).siblings('.al-pick')[0];

        if (!pop || !pick) return;

        const r = pick.getBoundingClientRect();

        let top = 0, bottom = window.innerHeight;

        for (let el = pick.parentElement; el && el !== document.body; el = el.parentElement) {
            const s = getComputedStyle(el);
            if (/(auto|scroll|hidden)/.test(s.overflowY)) { const b = el.getBoundingClientRect(); top = Math.max(top, b.top); bottom = Math.min(bottom, b.bottom); }
        }

        const below = bottom - r.bottom - 12, above = r.top - top - 12;

        const up = below < 320 && above > below;

        pop.classList.toggle('up', up);

        // search box + padding take ~70px; the rest is for the list
        $(pop).find('.al-pop-list').css('max-height', Math.max(140, Math.min(260, (up ? above : below) - 70)) + 'px');

    }

    popListHtml() {

        if (this.pop === 'doc') {

            const q = this.popQ.trim().toLowerCase();

            const ds = this.rows.filter((r) => !q || (r.label + ' ' + r.doctype).toLowerCase().includes(q));

            return ds.map((r) => `<button type="button" class="al-popt" data-pick="${this.esc(r.doctype)}"><span class="al-popt-t"><b>${this.esc(r.label)}</b><span>${this.esc(r.doctype)} · engine ${r.enabled ? 'on' : 'off'}</span></span></button>`).join('') || '<div class="al-empty">No document matches.</div>';

        }

        if (!this.popItems.length) return `<div class="al-empty">${this.popQ ? 'Nothing matches.' : 'Type to search.'}</div>`;

        if (this.pop === 'user') return this.popItems.map((u) => `<button type="button" class="al-popt" data-pick="${this.esc(u.name)}" data-label="${this.esc(u.full_name || u.name)}"><span class="al-popt-t"><b>${this.esc(u.full_name || u.name)}</b><span>${this.esc(u.name)}</span></span></button>`).join('');

        return this.popItems.map((x) => `<button type="button" class="al-popt" data-pick="${this.esc(x.name)}" data-label="${this.esc([x.title, 'owner ' + x.owner_name].filter(Boolean).join(' · '))}"><span class="al-popt-t"><b>${this.esc(x.name)}</b><span>${this.esc([x.title, 'owner ' + x.owner_name].filter(Boolean).join(' · '))}</span></span></button>`).join('');

    }

    searchPop() {

        const q = this.popQ, kind = this.pop;

        if (kind === 'doc') { this.$chk.find('.al-pop-list').html(this.popListHtml()); return; }

        const call = kind === 'user' ? { method: AL_API + 'search_users', args: { q } } : { method: AL_API + 'search_records', args: { doctype: this.chk.doctype, q } };

        frappe.call(call).then((r) => { if (this.pop !== kind) return; this.popItems = r.message || []; this.$chk.find('.al-pop-list').html(this.popListHtml()); });

    }

    // Document the checker starts with: Opportunity, else the first one
    defaultDoc() { return this.rows.length ? (this.rows.find((x) => x.doctype === 'Opportunity') || this.rows[0]).doctype : null; }

    // Anything to clear: a person, a record, another document than the default, or a result on screen
    chkDirty() { const c = this.chk; return !!(c.user || c.rec || (c.doctype && c.doctype !== this.defaultDoc()) || (this.$res && this.$res.children().length)); }

    clearCheck() {
        this.chk = { user: null, userName: '', doctype: this.defaultDoc(), rec: null, recLabel: '' };
        this.pop = null; this.popQ = ''; this.popItems = [];
        this.$res.empty();
        this.renderChecker();
    }

    runCheck() {

        const c = this.chk;

        this.$res.html('<div class="al-empty">Checking…</div>');

        frappe.call({ method: AL_API + 'check', args: { user: c.user, doctype: c.doctype, name: c.rec } }).then((r) => {

            const x = r.message, sym = { y: ['✓', 'al-y'], n: ['✕', 'al-n'], '-': ['–', 'al-s'] };

            this.$res.html(`<div class="al-res-grid">
<div class="al-res">${x.steps.map((s) => `<span class="${sym[s.state][1]}">${sym[s.state][0]}</span><b>${this.esc(s.title)}</b><span>${this.esc(s.text)}</span>`).join('')}</div>
<div><div class="al-verdict ${x.ok ? 'yes' : 'no'}">${x.ok ? '✓' : '✕'} ${this.esc(x.person)} ${x.ok ? 'can' : 'cannot'} open this record</div>
<div class="al-note" style="margin-top:10px">${x.ok ? 'Can: <b>' + this.esc(x.actions.join(', ')) + '</b>' + (x.roles.length ? ' (from ' + this.esc(x.roles.join(', ')) + ')' : '') + '. ' : ''}

                    ${x.visibility ? 'Visibility: <b>' + this.esc(x.visibility) + '</b>. ' : ''}Owner: <b>${this.esc(x.record.owner)}</b>. Engine for this document: <b>${x.engine ? 'on' : 'off'}</b>.</div></div>
</div>`);

        }).catch(() => this.$res.empty()).then(() => this.$chk.find('.al-clear').prop('disabled', !this.chkDirty()));

    }

    // ================= add document popup =================

    renderAdd() {

        this.$modal.html(`<div class="al-m-head"><div><h3 class="al-m-title">Add a document</h3><div class="al-m-sub">Adds it to the table with the engine off.</div></div><button type="button" class="al-m-x al-close" aria-label="Close">×</button></div>
<div class="al-m-body"><section class="al-sec"><div class="al-pop-search" style="margin:0 0 8px"><span>⌕</span><input class="al-add-q" placeholder="Search documents…" value="${this.esc(this.add.q)}"></div>
<div class="al-pop-list al-add-list" style="padding:0">${this.addListHtml()}</div></section></div>
<div class="al-m-foot"><button type="button" class="al-b al-b-white al-close">Close</button></div>`);

        this.$modalBg.addClass('open');

    }

    addListHtml() {

        return this.add.results.map((dt) => `<button type="button" class="al-popt al-add-dt" data-dt="${this.esc(dt)}" ${this.row(dt) ? 'disabled' : ''}><span class="al-popt-t"><b>${this.esc(dt)}</b><span>${this.row(dt) ? 'already in the table' : ''}</span></span></button>`).join('')

            || `<div class="al-empty">${this.add.q ? 'No document matches.' : 'Type to search.'}</div>`;

    }

    closeModal() { this.$modal.empty(); this.$modalBg.removeClass('open'); }

    // ================= events =================

    bind() {

        const $r = this.$root;

        // table

        $r.on('click', '.al-tg[data-k="enabled"]', (e) => {

            const dt = $(e.currentTarget).attr('data-dt'), r = this.row(dt), on = !r.enabled;

            const go = () => this.saveRule(dt, { enabled: on ? 1 : 0 }, 'Access engine ' + (on ? 'on' : 'off') + ' for ' + r.label);

            if (on) frappe.confirm(`Turn the access engine <b>on</b> for <b>${this.esc(r.label)}</b>? Test people with the checker first. Lists and forms follow it once the hooks are switched on.`, go);

            else go();

        });

        $r.on('click', '.al-tick[data-k]', (e) => { const dt = $(e.currentTarget).attr('data-dt'), k = $(e.currentTarget).attr('data-k'); this.saveRule(dt, { [k]: this.row(dt)[k] ? 0 : 1 }, 'Saved ' + this.row(dt).label); });

        $r.on('click', '.al-vis button', (e) => { const dt = $(e.currentTarget).attr('data-dt'), v = $(e.currentTarget).attr('data-vis'); if (this.row(dt).default_visibility !== v) this.saveRule(dt, { default_visibility: v }, this.row(dt).label + ': new records start as ' + v); });

        $r.on('click', '.al-chvis', (e) => this.changeVisibility($(e.currentTarget).attr('data-dt')));

        // add document

        $r.on('click', '.al-open-add', () => { this.add = { q: '', results: [] }; this.renderAdd(); this.$modal.find('.al-add-q').trigger('focus'); });

        $r.on('input', '.al-add-q', frappe.utils.debounce((e) => {

            this.add.q = e.target.value;

            frappe.call({ method: AL_API + 'search_doctypes', args: { q: this.add.q } }).then((x) => { this.add.results = x.message || []; this.$modal.find('.al-add-list').html(this.addListHtml()); });

        }, 250));

        $r.on('click', '.al-add-dt', (e) => {

            const dt = $(e.currentTarget).attr('data-dt');

            frappe.call({ method: AL_API + 'add_rule', args: { doctype: dt }, freeze: true }).then((x) => { this.rows.push(x.message); this.closeModal(); this.renderTable(); frappe.show_alert({ message: 'Added ' + dt, indicator: 'green' }); });

        });

        $r.on('click', '.al-close', () => this.closeModal());

        $r.on('mousedown', '.al-modal-bg', (e) => { if (e.target === e.currentTarget) this.closeModal(); });

        // checker pickers

        ['user', 'doc', 'rec'].forEach((k) => $r.on('click', '.al-pick-' + k, () => {

            if (k === 'rec' && !this.chk.doctype) return;

            this.pop = this.pop === k ? null : k; this.popQ = ''; this.popItems = [];

            this.renderChecker(); if (this.pop) { this.$chk.find('.al-pop-q').trigger('focus'); this.searchPop(); }

        }));

        $r.on('input', '.al-pop-q', frappe.utils.debounce((e) => { this.popQ = e.target.value; this.searchPop(); }, 200));

        $r.on('click', '.al-check-row .al-popt', (e) => {

            const v = $(e.currentTarget).attr('data-pick'), lb = $(e.currentTarget).attr('data-label') || '', c = this.chk;

            if (this.pop === 'user') { c.user = v; c.userName = lb; }

            else if (this.pop === 'doc') { if (c.doctype !== v) { c.rec = null; c.recLabel = ''; } c.doctype = v; }

            else { c.rec = v; c.recLabel = lb; }

            this.pop = null; this.$res.empty(); this.renderChecker();

        });

        $(document).on('mousedown.saleiqaccess', (e) => { if (this.pop && !$(e.target).closest('.al-check-row .al-field').length) { this.pop = null; this.renderChecker(); } });

        $r.on('click', '.al-run', () => this.runCheck());

        $r.on('click', '.al-clear', () => this.clearCheck());

    }

}
