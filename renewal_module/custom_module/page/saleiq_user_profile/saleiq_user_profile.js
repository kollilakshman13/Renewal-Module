// renewal_module/custom_module/page/saleiq_user_profile/saleiq_user_profile.js

// Layout: saleiq_user_profile.html · styles: saleiq_user_profile.css · server: saleiq_user_profile.py

// Open as /app/saleiq-user-profile/<user email>   (without a user it opens your own profile)

const UP_API = 'renewal_module.custom_module.page.saleiq_user_profile.saleiq_user_profile.';

// Shown inside the support layout (sidebar + navbar), at /app/user-profile and /app/user-profile/<user email>.
// The user-profile -> saleiq-user-profile alias lives in public/js/issue_themes/brandlogo.js.

const UP_PAGE = 'saleiq-user-profile', UP_URL = '/app/user-profile';

frappe.pages[UP_PAGE].on_page_load = function () { };

frappe.pages[UP_PAGE].on_page_show = function (wrapper) {

	$('body').attr('data-route', UP_PAGE);

	upSetUrl();

	const live = () => frappe.saleiq_profile && $.contains(wrapper, frappe.saleiq_profile.$root[0]);

	const mount = () => {

		const $c = $('#support-page-content');

		if (!$c.length) return setTimeout(mount, 50);

		if (live()) {
			frappe.saleiq_profile.fromRoute();          // same page, maybe another user
		} else {
			$(document).off('mousedown.saleiqprofile');
			$c.empty();
			frappe.saleiq_profile = new SaleIQUserProfile({ main: $c });
		}

		upActiveSidebar();

	};

	const withLayout = (cb) => {
		if (typeof loadSupportLayout === 'function') return cb();
		frappe.require(['/assets/renewal_module/css/issue_themes/support_theme2.css']);
		frappe.require(['/assets/renewal_module/js/issue_themes/support_layout2.js'], () => setTimeout(cb, 10));
	};

	withLayout(() => (live() ? mount() : loadSupportLayout(wrapper, mount)));

};

// Address bar shows /app/user-profile/<user> (or /app/user-profile for your own profile)
function upSetUrl(user) {
	const r = frappe.get_route() || [];
	const u = user !== undefined ? user : ((r[0] === UP_PAGE || r[0] === 'user-profile') && r[1] ? r[1] : '');
	const path = u ? UP_URL + '/' + encodeURIComponent(u) : UP_URL;
	try { if (window.location.pathname !== path) window.history.replaceState(null, document.title, path); } catch (e) { /* ignore */ }
}

function upActiveSidebar() {
	$('.side-nav-link').removeClass('active-menu');
	$('.side-nav-item').removeClass('active-menu-item');
	$('.menu-parent').removeClass('active');
	const $a = $(`.side-nav-link[data-page="${UP_PAGE}"]`).addClass('active-menu');
	$a.closest('.side-nav-item').addClass('active-menu-item');
	$a.closest('.menu-parent').addClass('active');
	if (window.syncSupportSidebarArrows) window.syncSupportSidebarArrows();
}

class SaleIQUserProfile {

	constructor(page) {

		this.page = page;

		this.user = null; this.d = null;

		this.tab = 'roles';

		this.form = null;          // user details being edited

		this.pop = null;           // 'role' | 'brand' | null

		this.popQ = ''; this.roleSel = {};

		this.modQ = '';

		this.brandMode = null;     // 'all' | 'only'

		this.$root = $(frappe.render_template('saleiq_user_profile', {})).appendTo(page.main);

		this.$hero = this.$root.find('.up-hero');

		this.$tabs = this.$root.find('.up-tabs');

		this.$body = this.$root.find('.up-body');

		this.$list = this.$root.find('.up-switch-list');

		this.bind();

		this.fromRoute();

	}

	fromRoute() {

		const r = frappe.get_route() || [];

		const u = ((r[0] === 'saleiq-user-profile' || r[0] === 'user-profile') && r[1]) ? decodeURIComponent(r[1]) : (frappe.route_options && frappe.route_options.user) || frappe.session.user;

		if (frappe.route_options) frappe.route_options = null;

		if (u && u !== this.user) this.open(u === 'Administrator' ? null : u);

		else if (!u || u === 'Administrator') this.renderEmpty();

	}

	open(user) {

		if (!user) return this.renderEmpty();

		this.user = user; this.form = null; this.pop = null; this.brandMode = null;

		this.$hero.html('<div class="up-empty">Loading…</div>'); this.$body.empty();

		return frappe.call({ method: UP_API + 'get_profile', args: { user } }).then((r) => {

			this.d = r.message;

			if (frappe.get_route_str() !== 'saleiq-user-profile/' + user) {
				Promise.resolve(frappe.set_route('saleiq-user-profile', user)).then(() => upSetUrl(user));
			}

			upSetUrl(user);

			// Switching to another user needs System Manager / HR Manager; others only see their own profile
			this.$root.find('.up-switch').toggle(!!this.d.can_switch);

			this.render();

		}).catch(() => {

			const mine = user === frappe.session.user;

			this.$hero.html(`<div class="up-empty">${mine ? 'Your profile could not be loaded.' : 'You can only open your own profile. <a href="/app/user-profile">Open my profile</a>'}</div>`);

			this.$body.empty(); this.$tabs.empty();

		});

	}

	reload() { const u = this.user; this.user = null; return this.open(u); }

	// ================= helpers =================

	esc(s) { return frappe.utils.escape_html(s == null ? '' : String(s)); }

	ini(s) { const w = String(s || '?').replace(/[^A-Za-z0-9 ]/g, ' ').split(' ').filter(Boolean); return ((w[0] || '?')[0] + (w[1] ? w[1][0] : '')).toUpperCase(); }

	when(s) { if (!s) return '—'; try { return frappe.datetime.prettyDate ? frappe.datetime.prettyDate(s) : frappe.datetime.str_to_user(s); } catch (e) { return s; } }

	date(s) { if (!s) return '—'; try { return frappe.datetime.str_to_user(s); } catch (e) { return s; } }

	first() { return (this.d.user.first_name || this.d.user.full_name || '').split(' ')[0]; }

	canW() { return !!(this.d && this.d.can_write); }

	dis() { return this.canW() ? '' : 'disabled title="Only a System Manager can change this"'; }

	// Pages this viewer may open (from the server); a plain label when they cannot
	canOpen(k) { return !!((this.d && this.d.links) || {})[k]; }

	link(k, label) { const href = { people: '/app/people', teams: '/app/teams' }[k]; return this.canOpen(k) ? `<a href="${href}">${this.esc(label)}</a>` : this.esc(label); }

	linkBtn(k, label) { const href = { people: '/app/people', teams: '/app/teams' }[k]; return this.canOpen(k) ? `<div class="up-foot" style="justify-content:flex-start"><a class="up-b up-b-soft" href="${href}">${this.esc(label)}</a></div>` : ''; }

	canEdit(f) { return ((this.d && this.d.editable) || []).indexOf(f) >= 0; }

	// ================= render =================

	renderEmpty() {

		this.$hero.html('<div class="up-empty">Search for a user above to open their profile.</div>');

		this.$tabs.empty(); this.$body.empty();

	}

	render() {

		const d = this.d, u = d.user, e = d.employee || {};

		// Breadcrumb: link to People only for those who can open it
		this.$root.find('.up-crumb').html(`${this.link('people', 'People')} › <b class="up-crumb-name">${this.esc(u.full_name || u.name)}</b>`);

		const myTeam = (d.teams || [])[0];

		this.$hero.html(`
<span class="up-av">${u.user_image ? `<img src="${this.esc(u.user_image)}" alt="">` : this.esc(this.ini(u.full_name || u.name))}</span>
<div class="up-hero-main">
<h2 class="up-name">${this.esc(u.full_name || u.name)}</h2>
<div class="up-line">${this.esc(u.name)}${e.designation ? ' · ' + this.esc(e.designation) : ''} ${d.category ? `<span class="up-pill">${this.esc(d.category)}</span>` : ''}</div>
<div class="up-facts">

                    ${d.employee ? `<span>Reports to <b>${this.esc(e.reports_to_name || 'no one')}</b></span>` : '<span class="up-bad">No Employee record linked</span>'}

                    ${myTeam ? `<span>Team <b>${this.esc(myTeam.team_name)}</b>${myTeam.how === 'Lead' ? ' (lead)' : ''}${d.teams.length > 1 ? ' +' + (d.teams.length - 1) : ''}</span>` : ''}
<span>Last login <b>${this.esc(u.last_login ? this.when(u.last_login) : 'never')}</b></span>
<span>${u.enabled ? '<span class="up-ok">● Active</span>' : '<span class="up-bad">● Disabled</span>'}</span>
</div>
</div>
<div class="up-acts">
${this.canW() ? `<button type="button" class="up-b up-b-white up-act-reset">Reset password</button>

                ${u.enabled

					? '<button type="button" class="up-b up-b-red up-act-enable" data-on="0">Disable login</button>'

					: '<button type="button" class="up-b up-b-green up-act-enable" data-on="1">Enable login</button>'}` : ''}
</div>`);

		const nRoles = d.designation_roles.length + d.extra_roles.length + d.left_roles.length;

		const tabs = [['details', 'User details', ''], ['employee', 'Employee', ''], ['roles', 'Profiles & modules', (d.profiles || []).length + ' profile' + ((d.profiles || []).length === 1 ? '' : 's')],

		['brands', 'Brands', d.brands.length ? d.brands.length : 'All'], ['teams', 'Teams & access', d.teams.length || ''], ['activity', 'Activity', '']];

		this.$tabs.html(tabs.map(([k, l, c]) => `<button type="button" class="up-tab ${this.tab === k ? 'on' : ''}" data-tab="${k}" role="tab">${l}${c !== '' ? ` <i>${this.esc(c)}</i>` : ''}</button>`).join(''));

		this.renderBody();

	}

	renderBody() {

		const fn = { details: 'detailsHtml', employee: 'employeeHtml', roles: 'rolesHtml', brands: 'brandsHtml', teams: 'teamsHtml', activity: 'activityHtml' }[this.tab];

		const html = this[fn]();

		this.$body.toggleClass('one', !/up-two/.test(html)).html(html.replace('<!--up-two-->', ''));

	}

	// ---------- Roles & modules ----------

	rolesHtml() {

		const d = this.d, e = d.employee || {}, f = this.esc(this.first());

		const roleList = (p) => ((d.all_profiles || []).find((x) => x.name === p) || {}).roles || [];

		const extraProfiles = (d.profiles || []).filter((p) => p !== d.desig_profile);

		const desigBox = d.desig_profile

			? `<span class="up-chip prim"><span class="up-lock">🔒</span>${this.esc(d.desig_profile)}</span>${d.profiles.indexOf(d.desig_profile) < 0 ? '<span class="up-hint" style="margin-left:6px">not on the login yet · it is set when the Employee is saved on the People page</span>' : ''}`

			: `<span class="up-muted" style="font-size:13px">${e.designation ? this.esc(e.designation) + (this.canW() ? ' has no role profile yet. Set it on the Designations page.' : ' has no role profile.') : 'No designation.'}</span>`;

		const extra = extraProfiles.length

			? extraProfiles.map((p) => `<span class="up-chip extra" title="${this.esc(roleList(p).join(', '))}">${this.esc(p)}${this.canW() ? `<button type="button" class="up-x up-rm-prof" data-profile="${this.esc(p)}" title="Remove" aria-label="Remove ${this.esc(p)}">×</button>` : ''}</span>`).join('')

			: '<span class="up-muted" style="font-size:13px">None</span>';

		const has = Object.keys(d.role_from || {}).sort();

		const rows = has.map((r) => `<span class="up-chip" title="from ${this.esc(d.role_from[r].join(', '))}">${this.esc(r)}</span>`).join('');

		const loose = (d.loose_roles || []).map((r) => `<div class="up-warn"><span class="up-chip left">${this.esc(r)}</span>
<span class="up-t">Not in any of ${f}&#39;s profiles. Frappe removes it the next time the login is saved. To keep it, add a profile that has it.</span>
${this.canW() ? `<button type="button" class="up-b up-b-red up-b-sm up-rm-role" data-role="${this.esc(r)}">Remove now</button>` : ''}</div>`).join('');

		const canAdd = d.multi || !(d.profiles || []).length;

		const blocked = {}; d.blocked.forEach((m) => { blocked[m] = 1; });

		const mq = this.modQ.trim().toLowerCase();

		const mods = d.modules.filter((m) => !mq || m.toLowerCase().includes(mq));

		return `<!--up-two-->
<section class="up-card up-sec">
<div class="up-h">Role profiles <span class="up-hint">what this login can do</span></div>
<div class="up-sub-h">From designation${e.designation ? ' · ' + this.esc(e.designation) : ''}</div>
<div class="up-chips">${desigBox}</div>
${this.canW() ? `<div class="up-hint" style="margin-top:6px">Locked here. Change it on the Designations page, or change ${f}&#39;s designation on the People page.</div>` : ''}
<div class="up-sub-h">Extra profiles for ${f} only<span class="up-sp"></span>

                    ${canAdd && this.canW() ? '<button type="button" class="up-b up-b-soft up-b-sm up-open-prof">+ Add profile</button>' : ''}</div>

                ${this.pop === 'profile' ? this.profilePickerHtml() : ''}
<div class="up-chips">${extra}</div>

                ${!d.multi ? '<div class="up-hint" style="margin-top:6px">This site allows one role profile per login.</div>' : ''}
<div class="up-sub-h">Roles ${f} has <span class="up-hint" style="font-weight:400">from the profiles · point at a role to see which profile gives it</span></div>
<div class="up-chips">${rows || '<span class="up-muted" style="font-size:13px">None</span>'}</div>

                ${loose ? `<div class="up-sub-h">Roles not from a profile</div>${loose}` : ''}
</section>
<section class="up-card up-sec">
<div class="up-h">Modules <span class="up-hint">what ${f} sees in the sidebar · ${d.modules.length - d.blocked.length} of ${d.modules.length} on</span></div>

                ${d.modules.length > 12 ? `<input class="up-mod-q" placeholder="Search modules" value="${this.esc(this.modQ)}">` : ''}
<div class="up-mods">${mods.map((m) => `<button type="button" class="up-mod ${blocked[m] ? 'off' : ''}" data-mod="${this.esc(m)}" ${this.dis()}><span>${this.esc(m)}</span><span class="up-tg"></span></button>`).join('') || '<div class="up-muted">No module matches.</div>'}</div>
<div class="up-note">Turning a module off only hides it from the sidebar. What ${f} can open is still decided by the <b>roles</b>.</div>
</section>`;

	}

	profilePickerHtml() {

		const d = this.d, q = this.popQ.trim().toLowerCase();

		const items = (d.all_profiles || []).filter((p) => d.profiles.indexOf(p.name) < 0 && p.name !== d.desig_profile
			&& (!q || (p.name + ' ' + p.roles.join(' ')).toLowerCase().includes(q)));

		const n = Object.keys(this.roleSel).length;

		return `<div class="up-pick-wrap"><div class="up-pop">
<div class="up-pop-search"><span>⌕</span><input class="up-pop-q" placeholder="Search role profiles…" value="${this.esc(this.popQ)}"></div>
<div class="up-pop-list">${items.map((p) => `<label class="up-pop-check"><input type="checkbox" class="up-prof-tick" value="${this.esc(p.name)}" ${this.roleSel[p.name] ? 'checked' : ''} ${d.multi ? '' : 'data-one="1"'}>
<span><b>${this.esc(p.name)}</b><span class="up-muted" style="display:block;font-size:11.5px">${this.esc(p.roles.join(' · ') || 'No roles')}</span></span></label>`).join('')

			|| '<div class="up-empty">No role profile to add.</div>'}</div>
<div class="up-pop-foot"><span class="up-role-n">${n} selected</span><span>
<button type="button" class="up-linkbtn up-pop-close">Cancel</button>
<button type="button" class="up-b up-b-blue up-b-sm up-prof-done" ${n ? '' : 'disabled'}>Add</button></span></div>
</div></div>`;

	}

	rolePickerHtml() {

		const d = this.d, q = this.popQ.trim().toLowerCase();

		const have = {}; d.designation_roles.concat(d.extra_roles, d.left_roles).forEach((r) => { have[r] = 1; });

		const avail = d.all_roles.filter((r) => !have[r] && (!q || r.toLowerCase().includes(q)));

		const sug = avail.filter((r) => d.suggested_roles.indexOf(r) >= 0), rest = avail.filter((r) => d.suggested_roles.indexOf(r) < 0);

		const row = (r) => `<label class="up-pop-check"><input type="checkbox" class="up-role-tick" value="${this.esc(r)}" ${this.roleSel[r] ? 'checked' : ''}> ${this.esc(r)}</label>`;

		const n = Object.keys(this.roleSel).length;

		return `<div class="up-pick-wrap"><div class="up-pop">
<div class="up-pop-search"><span>⌕</span><input class="up-pop-q" placeholder="Search roles…" value="${this.esc(this.popQ)}"></div>
<div class="up-pop-list">${(sug.length ? `<div class="up-pop-group">Suggested for ${this.esc(d.category)}</div>` + sug.map(row).join('') : '')

			+ (rest.length ? `<div class="up-pop-group">${sug.length ? 'All roles' : 'Roles'}</div>` + rest.map(row).join('') : '')

			|| '<div class="up-empty">No role matches.</div>'}</div>
<div class="up-pop-foot"><span class="up-role-n">${n} selected</span><span>
<button type="button" class="up-linkbtn up-pop-close">Cancel</button>
<button type="button" class="up-b up-b-blue up-b-sm up-role-done" ${n ? '' : 'disabled'}>Add</button></span></div>
</div></div>`;

	}

	// ---------- User details ----------

	detailsHtml() {

		const d = this.d, u = d.user, f = this.form || u;

		const lock = (k) => (this.canEdit(k) ? '' : 'disabled title="Only a System Manager can change this"');

		const inp = (k, lb) => `<label class="up-lb">${lb}<input class="up-in" data-f="${k}" value="${this.esc(f[k] || '')}" ${lock(k)}></label>`;

		// Choices come from the system: enabled Languages, and Frappe's time zone list
		const sel = (k, lb, opts) => {
			const cur = f[k] || '';
			const list = opts.some((o) => o.v === cur) || !cur ? opts : [{ v: cur, l: cur }].concat(opts);
			return `<label class="up-lb">${lb}<select class="up-in" data-f="${k}" ${this.canEdit(k) ? '' : 'disabled title="Only a System Manager can change this"'}>
<option value="">—</option>${list.map((o) => `<option value="${this.esc(o.v)}" ${o.v === cur ? 'selected' : ''}>${this.esc(o.l)}</option>`).join('')}</select></label>`;
		};

		const langs = (d.languages || []).map((x) => ({ v: x.name, l: x.language_name ? `${x.language_name} (${x.name})` : x.name }));

		const zones = (d.time_zones || []).map((z) => ({ v: z, l: z }));

		const any = (d.editable || []).length > 0;

		const own = u.name === frappe.session.user;

		return `<section class="up-card up-sec">
<div class="up-h">User details <span class="up-hint">saved on the User record</span></div>
<div class="up-grid2">

                ${inp('first_name', 'First name')}${inp('last_name', 'Last name')}
<label class="up-lb">Email (login)<input class="up-in" value="${this.esc(u.name)}" disabled title="The login email cannot be changed here"></label>

                ${inp('mobile_no', 'Mobile')}${sel('language', 'Language', langs)}${sel('time_zone', 'Time zone', zones)}
</div>

            ${!this.canW() && own ? '<div class="up-hint" style="margin-top:10px">You can change your language and time zone. Your name, mobile, roles, modules and brands are changed by a System Manager.</div>' : ''}

            ${any ? `<div class="up-foot up-det-foot" ${this.form ? '' : 'hidden'}><span class="up-det-dirty">Unsaved changes</span><button type="button" class="up-b up-b-white up-det-discard">Discard</button>
<button type="button" class="up-b up-b-blue up-det-save">Save</button></div>` : ''}
</section>`;

	}

	// ---------- Employee ----------

	employeeHtml() {

		const d = this.d, e = d.employee, f = this.esc(this.first());

		if (!e) return `<section class="up-card up-sec"><div class="up-h">Employee</div><div class="up-muted" style="font-size:13px">No Employee is linked to this login. Link one in Employee → User ID, or add the person on the People page.</div>
${this.linkBtn('people', 'Open People →')}</section>`;

		const sp = d.sales_person;

		return `<section class="up-card up-sec">
<div class="up-h">Employee <span class="up-hint">${this.canW() ? 'read here · change on the People page' : 'read only'}</span></div>
<div class="up-kv">
<span>Employee</span><b>${this.esc(e.name)}</b>
<span>Designation</span><span>${this.esc(e.designation || '—')}${d.category ? ' · ' + this.esc(d.category) : ''}</span>
<span>Reports to</span><span>${this.esc(e.reports_to_name || '— No one —')}</span>
<span>People below ${f}</span><span>${d.below.length ? this.esc(d.below.join(', ')) : '<span class="up-muted">No one</span>'}</span>
<span>Sales Person</span><span>${sp ? this.esc(sp.name) + (sp.parent_sales_person ? ` <span class="up-muted">· under ${this.esc(sp.parent_sales_person)}</span>` : '') : '<span class="up-muted">None</span>'}</span>
<span>Company</span><span>${this.esc(e.company || '—')}</span>
<span>Date of joining</span><span>${this.esc(this.date(e.date_of_joining))}</span>
</div>
${this.linkBtn('people', 'Change designation / manager on People →')}
</section>`;

	}

	// ---------- Brands ----------

	brandsHtml() {

		const d = this.d, f = this.esc(this.first());

		if (!d.brand_field) return `<section class="up-card up-sec"><div class="up-h">Brands</div><div class="up-muted" style="font-size:13px">Add the <b>Brands</b> field (Table MultiSelect of User Brand) to Employee to use this tab.</div></section>`;

		if (!d.employee) return `<section class="up-card up-sec"><div class="up-h">Brands</div><div class="up-muted" style="font-size:13px">Brands are saved on the Employee, and this login has no Employee linked.</div></section>`;

		const mode = this.brandMode || (d.brands.length ? 'only' : 'all');

		const chips = d.brands.map((b) => `<span class="up-chip extra">${this.esc(b)}${this.canW() ? `<button type="button" class="up-x up-rm-brand" data-brand="${this.esc(b)}" aria-label="Remove ${this.esc(b)}">×</button>` : ''}</span>`).join('');

		return `<section class="up-card up-sec">
<div class="up-h">Brands <span class="up-hint">which brands&#39; records ${f} works on · saved on the Employee</span></div>
<span class="up-seg"><button type="button" class="${mode === 'all' ? 'on' : ''} up-brand-mode" data-mode="all" ${this.dis()}>All brands</button><button type="button" class="${mode === 'only' ? 'on' : ''} up-brand-mode" data-mode="only" ${this.dis()}>Only these brands</button></span>

            ${mode === 'only' ? `<div class="up-chips" style="margin-top:12px">${chips}${this.canW() ? '<button type="button" class="up-b up-b-soft up-b-sm up-open-brand">+ Add brand</button>' : ''}</div>

                ${this.pop === 'brand' ? this.brandPickerHtml() : ''}

                ${d.brands.length ? '' : '<div class="up-hint" style="margin-top:8px">Add at least one brand. Until then ' + f + ' still has all brands.</div>'}` : ''}
<div class="up-note">${mode === 'only' && d.brands.length

				? `${f} sees an opportunity or quotation when <b>any of its items</b> is ${this.esc(d.brands.join(', '))}.`

				: `${f} sees records of <b>all brands</b>.`} The limit is applied by the access engine on Opportunity Item and Quotation Item → Brand.</div>
</section>`;

	}

	brandPickerHtml() {

		const d = this.d, q = this.popQ.trim().toLowerCase();

		const items = d.all_brands.filter((b) => d.brands.indexOf(b) < 0 && (!q || b.toLowerCase().includes(q)));

		return `<div class="up-pick-wrap"><div class="up-pop">
<div class="up-pop-search"><span>⌕</span><input class="up-pop-q" placeholder="Search brands…" value="${this.esc(this.popQ)}"></div>
<div class="up-pop-list">${items.map((b) => `<button type="button" class="up-popt up-add-brand" data-brand="${this.esc(b)}"><span class="up-popt-t"><b>${this.esc(b)}</b></span></button>`).join('') || '<div class="up-empty">No brand matches.</div>'}</div>
<div class="up-pop-foot"><span>Click a brand to add it</span><button type="button" class="up-linkbtn up-pop-close">Close</button></div>
</div></div>`;

	}

	// ---------- Teams & access ----------

	teamsHtml() {

		const d = this.d, f = this.esc(this.first());

		const cls = { 'Lead': 'lead', 'Reports to lead': 'auto', 'Added by hand': 'hand' };

		const teams = d.teams.map((t) => `<div class="up-row"><span class="up-av" style="width:28px;height:28px;font-size:9.5px;background:#2f4de0;color:#fff">${this.esc(this.ini(t.team_name))}</span>
<span class="up-tn"><b>${this.esc(t.team_name)}</b><span>${this.esc([t.type, t.parent_team ? 'part of ' + t.parent_team : '', t.how !== 'Lead' && t.lead_name ? 'lead ' + t.lead_name : ''].filter(Boolean).join(' · '))}</span></span>
<span class="up-src ${cls[t.how] || 'hand'}">${this.esc(t.how)}</span></div>`).join('') || `<div class="up-muted" style="font-size:13px;padding:6px 0">${f} is not in any team yet.</div>`;

		const acc = [

			['Own', 'Records ' + f + ' owns, Private or not'],

			['Their people', d.below.length ? 'Records of ' + this.esc(d.below.slice(0, 4).join(', ')) + (d.below.length > 4 ? ' and ' + (d.below.length - 4) + ' more' : '') + ' and everyone below them' : 'No one reports to ' + f],

			['Team', d.teams.length ? 'Records set to ' + this.esc(d.teams.map((t) => t.team_name).join(', ')) : 'Not in a team'],

			['Global', 'Records set to Global'],

			['Shared with ' + f, d.shared ? d.shared + ' record' + (d.shared > 1 ? 's' : '') + ' shared directly' : 'Nothing shared directly']

		];

		return `<section class="up-card up-sec">
<div class="up-h">Teams &amp; access <span class="up-hint">${this.canW() ? 'read here · change on the Teams and People pages' : 'read only'}</span></div>

            ${teams}
<div class="up-sub-h" style="margin-top:14px">What ${f} can see</div>
<div class="up-acc">${acc.map(([a, b]) => `<span>✓</span><b>${a}</b><span>${b}</span>`).join('')}</div>
${this.linkBtn('teams', 'Open Teams →')}
</section>`;

	}

	// ---------- Activity ----------

	activityHtml() {

		const a = this.d.activity || [];

		return `<section class="up-card up-sec">
<div class="up-h">Activity <span class="up-hint">recent logins and changes</span></div>

            ${a.map((x) => `<div class="up-row"><span class="up-tn"><b>${this.esc(x.title)}</b><span>${this.esc(x.sub)}</span></span><span class="up-date">${this.esc(this.when(x.on))}</span></div>`).join('')

			|| '<div class="up-muted" style="font-size:13px">No activity yet.</div>'}
</section>`;

	}

	// ================= actions =================

	run(method, args, msg) {

		return frappe.call({ method: UP_API + method, args: Object.assign({ user: this.user }, args || {}), freeze: true })

			.then((r) => { if (msg) frappe.show_alert({ message: msg, indicator: 'green' }); return r; });

	}

	// ================= events =================

	bind() {

		const $r = this.$root;

		// Only writers may change roles, profiles, modules, brands or the login (the server checks again)
		$r.on('click', '.up-act-reset, .up-act-enable, .up-open-role, .up-role-done, .up-rm-role, .up-open-prof, .up-prof-done, .up-rm-prof, .up-mod, .up-brand-mode, .up-open-brand, .up-add-brand, .up-rm-brand', (e) => {
			if (!this.canW()) { e.preventDefault(); e.stopImmediatePropagation(); }
		});

		// switch user

		const search = frappe.utils.debounce((q) => {

			frappe.call({ method: UP_API + 'search_users', args: { q } }).then((r) => {

				const us = r.message || [];

				this.$list.html(us.map((u) => `<button type="button" class="up-popt" data-user="${this.esc(u.name)}"><span class="up-av" style="width:26px;height:26px;font-size:9px">${this.esc(this.ini(u.full_name || u.name))}</span>
<span class="up-popt-t"><b>${this.esc(u.full_name || u.name)}</b><span>${this.esc([u.name, u.designation, u.enabled ? '' : 'disabled'].filter(Boolean).join(' · '))}</span></span></button>`).join('')

					|| '<div class="up-empty">No user matches.</div>').addClass('open');

			});

		}, 250);

		$r.on('input focus', '.up-switch-q', (e) => search(e.target.value));

		$r.on('click', '.up-switch-list .up-popt', (e) => { this.$list.removeClass('open'); $r.find('.up-switch-q').val(''); this.open($(e.currentTarget).attr('data-user')); });

		$(document).on('mousedown.saleiqprofile', (e) => { if (!$(e.target).closest('.up-switch').length) this.$list.removeClass('open'); });

		// tabs

		$r.on('click', '.up-tab', (e) => { this.tab = $(e.currentTarget).attr('data-tab'); this.pop = null; this.render(); });

		// hero actions

		$r.on('click', '.up-act-reset', () => frappe.confirm(`Send a password reset email to <b>${this.esc(this.user)}</b>?`,

			() => this.run('reset_password', {}, 'Password reset email sent')));

		$r.on('click', '.up-act-enable', (e) => {

			const on = $(e.currentTarget).attr('data-on');

			const go = () => this.run('set_enabled', { enabled: on }, on === '1' ? 'Login enabled' : 'Login disabled').then(() => this.reload());

			if (on === '1') go(); else frappe.confirm(`Disable the login for <b>${this.esc(this.user)}</b>? They will not be able to sign in.`, go);

		});

		// roles

		$r.on('click', '.up-open-role', () => { this.pop = this.pop === 'role' ? null : 'role'; this.popQ = ''; this.roleSel = {}; this.renderBody(); this.$body.find('.up-pop-q').trigger('focus'); });

		$r.on('change', '.up-role-tick', (e) => {

			if (e.target.checked) this.roleSel[e.target.value] = 1; else delete this.roleSel[e.target.value];

			const n = Object.keys(this.roleSel).length;

			this.$body.find('.up-role-n').text(n + ' selected'); this.$body.find('.up-role-done').prop('disabled', !n);

		});

		$r.on('click', '.up-role-done', () => {

			const roles = Object.keys(this.roleSel); if (!roles.length) return;

			this.run('add_roles', { roles: JSON.stringify(roles) }, 'Added ' + roles.join(', ')).then(() => { this.pop = null; this.reload(); });

		});

		$r.on('click', '.up-rm-role', (e) => {

			const role = $(e.currentTarget).attr('data-role');

			frappe.confirm(`Remove the role <b>${this.esc(role)}</b> from ${this.esc(this.d.user.full_name || this.user)}?`,

				() => this.run('remove_role', { role }, 'Removed ' + role).then(() => this.reload()));

		});

		// role profiles

		$r.on('click', '.up-open-prof', () => { this.pop = this.pop === 'profile' ? null : 'profile'; this.popQ = ''; this.roleSel = {}; this.renderBody(); this.$body.find('.up-pop-q').trigger('focus'); });

		$r.on('change', '.up-prof-tick', (e) => {

			if ($(e.target).attr('data-one')) { this.roleSel = {}; this.$body.find('.up-prof-tick').not(e.target).prop('checked', false); }

			if (e.target.checked) this.roleSel[e.target.value] = 1; else delete this.roleSel[e.target.value];

			const n = Object.keys(this.roleSel).length;

			this.$body.find('.up-role-n').text(n + ' selected'); this.$body.find('.up-prof-done').prop('disabled', !n);

		});

		$r.on('click', '.up-prof-done', () => {

			const ps = Object.keys(this.roleSel); if (!ps.length) return;

			frappe.confirm(`Give ${this.esc(this.d.user.full_name || this.user)} <b>${this.esc(ps.join(', '))}</b>? Their roles become the roles of all their profiles.`,

				() => this.run('add_profiles', { profiles: JSON.stringify(ps) }, 'Added ' + ps.join(', ')).then(() => { this.pop = null; this.reload(); }));

		});

		$r.on('click', '.up-rm-prof', (e) => {

			const p = $(e.currentTarget).attr('data-profile');

			frappe.confirm(`Remove the profile <b>${this.esc(p)}</b> from ${this.esc(this.d.user.full_name || this.user)}? Roles that only this profile gives are taken off.`,

				() => this.run('remove_profile', { profile: p }, 'Removed ' + p).then(() => this.reload()));

		});

		// modules

		$r.on('input', '.up-mod-q', (e) => { this.modQ = e.target.value; const pos = e.target.selectionStart; this.renderBody(); const $q = this.$body.find('.up-mod-q'); $q.trigger('focus'); try { $q[0].setSelectionRange(pos, pos); } catch (er) { /* ignore */ } });

		$r.on('click', '.up-mod', (e) => {

			const m = $(e.currentTarget).attr('data-mod'), d = this.d, i = d.blocked.indexOf(m), on = i >= 0;

			if (on) d.blocked.splice(i, 1); else d.blocked.push(m);

			this.renderBody();

			frappe.call({ method: UP_API + 'set_module', args: { user: this.user, module: m, on: on ? 1 : 0 } })

				.then(() => frappe.show_alert({ message: m + (on ? ' shown' : ' hidden'), indicator: 'green' }))

				.catch(() => { if (on) d.blocked.push(m); else d.blocked.splice(d.blocked.indexOf(m), 1); this.renderBody(); });

		});

		// user details

		$r.on('input change', '.up-body [data-f]', (e) => {

			const k = $(e.currentTarget).attr('data-f');

			if (!this.canEdit(k)) return;

			if (!this.form) { this.form = Object.assign({}, this.d.user); this.$body.find('.up-det-foot').prop('hidden', false); }

			this.form[k] = e.target.value;

		});

		$r.on('click', '.up-det-discard', () => { this.form = null; this.renderBody(); });

		$r.on('click', '.up-det-save', () => {

			const f = this.form; if (!f) return;

			if (this.canEdit('first_name') && !String(f.first_name || '').trim()) return frappe.msgprint('First name is required');

			// send only the fields this viewer may change
			const data = {}; (this.d.editable || []).forEach((k) => { data[k] = f[k] || ''; });

			this.run('save_details', { data: JSON.stringify(data) }, 'Saved').then(() => { this.form = null; this.reload(); });

		});

		// brands

		const saveBrands = (list, msg) => this.run('set_brands', { brands: JSON.stringify(list) }, msg).then(() => { this.d.brands = list; this.render(); });

		$r.on('click', '.up-brand-mode', (e) => {

			const mode = $(e.currentTarget).attr('data-mode');

			if (mode === 'all' && this.d.brands.length) {

				frappe.confirm('Remove the brand limit? ' + this.esc(this.first()) + ' will see records of all brands.', () => { this.brandMode = null; this.pop = null; saveBrands([], 'All brands'); });

			} else { this.brandMode = mode; this.pop = null; this.renderBody(); }

		});

		$r.on('click', '.up-open-brand', () => { this.pop = this.pop === 'brand' ? null : 'brand'; this.popQ = ''; this.renderBody(); this.$body.find('.up-pop-q').trigger('focus'); });

		$r.on('click', '.up-add-brand', (e) => { const b = $(e.currentTarget).attr('data-brand'); this.brandMode = 'only'; saveBrands(this.d.brands.concat([b]), 'Added ' + b).then(() => { this.pop = 'brand'; this.renderBody(); }); });

		$r.on('click', '.up-rm-brand', (e) => {

			const b = $(e.currentTarget).attr('data-brand'), list = this.d.brands.filter((x) => x !== b);

			this.brandMode = 'only'; saveBrands(list, 'Removed ' + b);

		});

		// pickers (role / brand)

		$r.on('input', '.up-pop-q', (e) => {

			this.popQ = e.target.value;

			const html = this.pop === 'role' ? this.rolePickerHtml() : this.pop === 'profile' ? this.profilePickerHtml() : this.brandPickerHtml();

			this.$body.find('.up-pop-list').html($(html).find('.up-pop-list').html());

		});

		$r.on('click', '.up-pop-close', () => { this.pop = null; this.renderBody(); });

	}

}
