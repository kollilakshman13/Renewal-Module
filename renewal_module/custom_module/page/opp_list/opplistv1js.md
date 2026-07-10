// opp_list.js — Custom Opportunity Page (logic only)
// HTML template → opp_list.html   CSS → opp_list.css
// Routes: /opp-list (list) | /opp-list/<id> (detail) | /opp-list/new (wizard)

'use strict';

// ── Constants ─────────────────────────────────────────────────────────────

const OPP_STATUS_CFG = {
	Open:      { color: '#2490ef', bg: '#dbeafe' },
	Quotation: { color: '#d97706', bg: '#fef3c7' },
	Converted: { color: '#059669', bg: '#d1fae5' },
	Lost:      { color: '#dc2626', bg: '#fee2e2' },
	Replied:   { color: '#7c3aed', bg: '#ede9fe' },
	Closed:    { color: '#6b7280', bg: '#f3f4f6' },
};

const OPP_STAGES = [
	'Prospecting', 'Qualification', 'Needs Analysis',
	'Value Proposition', 'Proposal/Price Quote',
	'Negotiation/Review', 'Closed Won',
];

const OPP_LIST_FIELDS = [
	'name', 'customer_name', 'party_name', 'opportunity_from',
	'status', 'opportunity_amount', 'currency', 'sales_stage',
	'expected_closing', 'opportunity_owner', 'company',
	'probability', 'contact_email', 'contact_mobile', 'transaction_date',
];

const OPP_PAGE_SIZE = 20;

// ── Helpers ───────────────────────────────────────────────────────────────

function opp_esc(s) { return frappe.utils.escape_html(String(s || '')); }

function opp_fmt(amount, currency) {
	if (!amount) return '';
	try { return format_currency(flt(amount), currency); }
	catch (e) { return `${currency || ''} ${flt(amount).toFixed(2)}`; }
}

function opp_stage_pct(stage) {
	const idx = OPP_STAGES.indexOf(stage);
	return idx < 0 ? 4 : Math.round((idx + 1) / OPP_STAGES.length * 100);
}

function opp_closing_html(date_str) {
	if (!date_str) return '';
	const diff = frappe.datetime.get_day_diff(date_str, frappe.datetime.get_today());
	const label = frappe.datetime.str_to_user(date_str);
	return `<span class="opp-closing${diff < 0 ? ' overdue' : ''}">${diff < 0 ? '⚠ ' : '📅 '}${label}</span>`;
}

function opp_initials(user) {
	return (user || '?').split('@')[0].substring(0, 2).toUpperCase();
}

// Live-search link field (no frm context needed)
function opp_make_link($parent, doctype, on_select, init_val) {
	$parent.addClass('opp-link-wrap').empty();
	const $inp = $('<input type="text" class="opp-input">');
	$inp.attr('placeholder', __('Type to search') + ' ' + __(doctype) + '...');
	$parent.append($inp);
	if (init_val) $inp.val(init_val);

	let timer;
	$inp.on('input', function () {
		clearTimeout(timer);
		const q = $(this).val().trim();
		let $dd = $parent.find('.opp-link-dd');
		if (!q) { $dd.remove(); on_select(''); return; }
		timer = setTimeout(async () => {
			const rows = await frappe.db.get_list(doctype, {
				filters: [['name', 'like', `%${q}%`]], fields: ['name'], limit: 8,
			});
			if (!$dd.length) $dd = $('<div class="opp-link-dd"></div>').appendTo($parent);
			$dd.html(rows.length
				? rows.map(r => `<div class="opp-dd-item" data-val="${opp_esc(r.name)}">${opp_esc(r.name)}</div>`).join('')
				: `<div class="opp-dd-item muted">${__('No results')}</div>`
			);
			$dd.off('click').on('click', '.opp-dd-item[data-val]', function () {
				$inp.val($(this).data('val'));
				$dd.remove();
				on_select($(this).data('val'));
			});
		}, 240);
	});
	$inp.on('blur', () => setTimeout(() => $parent.find('.opp-link-dd').remove(), 200));
	return {
		get: () => $inp.val(),
		set: (v) => { $inp.val(v); on_select(v); },
	};
}

// ── Page entry ────────────────────────────────────────────────────────────

function ensureOppListAssets() {
	const stylesheets = [
		"https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700&family=DM+Sans:wght@300;400;500&display=swap",
		"https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css",
	];
	stylesheets.forEach((href) => {
		if (document.querySelector(`link[href="${href}"]`)) return;
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = href;
		document.head.appendChild(link);
	});
}

frappe.pages['opp-list'].on_page_load = function (wrapper) {
	new opplistpage(wrapper);
};

frappe.pages['opp-list'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "opp-list");
	ensureOppListAssets();

	const ensureSupportLayoutLoaded = (cb) => {
		if (typeof loadSupportLayout === "function") return cb();
		frappe.require(["/assets/renewal_module/js/issue_themes/support_layout2.js"], () => {
			setTimeout(cb, 10);
		});
		frappe.require(["/assets/renewal_module/css/issue_themes/support_theme2.css"]);
	};

	ensureSupportLayoutLoaded(() => {
		loadSupportLayout(pageWrapper, () => {
			if (!frappe.opp_list_page || frappe.opp_list_page.wrapper !== pageWrapper) {
				frappe.opp_list_page = new opplistpage(pageWrapper);
			}
			frappe.opp_list_page.render();
		});
	});
};

// ── Main class ────────────────────────────────────────────────────────────

class opplistpage {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.page = frappe.ui.make_app_page({
			parent: wrapper, title: '', single_column: true,
		});

		// List state
		this._status                    = 'All';
		this._search                    = '';
		this._sort                      = 'creation desc';
		this._pageSize                  = OPP_PAGE_SIZE;
		this._pageStep                  = OPP_PAGE_SIZE;
		this._loading                   = false;
		this._records                   = [];
		this._hasFetched                = false;
		this._saved_filters             = [];
		this._activeFilterPopoverButton = null;

		// Wizard state
		this._wiz          = {};
		this._wiz_controls = {};
		this._wiz_step     = 0;
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) {
				setTimeout(waitForContent, 50);
				return;
			}
			this.$content = $content;
			if (!$content.find('.opp-list-view').length) {
				$content.html(frappe.render_template('opp_list', {}));
			}
			this.handleRoute();
		};
		waitForContent();
	}

	handleRoute() {
		const route = frappe.get_route();
		if (route.length === 1)                        return this.show_list();
		if (route.length === 2 && route[1] === 'new')  return this.show_new();
		if (route.length === 2)                        return this.show_details(route[1]);
	}

	setPageTitle(t) { document.title = t; this.page.set_title(t); }

	// ── LIST VIEW ─────────────────────────────────────────────────────────

	show_list() {
		$('.opp-list-view').removeClass('d-none');
		$('.opp-details-view').addClass('d-none');
		$('.new-opps').addClass('d-none');
		this.setPageTitle('Opportunities');
		this._bind_list();
		this._load_list();
	}

	_bind_list() {
		const $v = $('.opp-list-view');

		$v.off('click.opp', '.opp-pill').on('click.opp', '.opp-pill', (e) => {
			$v.find('.opp-pill').removeClass('active');
			$(e.currentTarget).addClass('active');
			this._status   = $(e.currentTarget).data('status');
			this._pageSize = this._pageStep;
			this._render_list();
		});

		let st;
		$v.off('input.opp', '.opp-search').on('input.opp', '.opp-search', (e) => {
			clearTimeout(st);
			st = setTimeout(() => {
				this._search   = $(e.target).val().trim();
				this._pageSize = this._pageStep;
				this._render_list();
			}, 340);
		});

		$v.off('change.opp', '.opp-sort').on('change.opp', '.opp-sort', (e) => {
			this._sort     = $(e.target).val();
			this._pageSize = this._pageStep;
			this._render_list();
		});

		$v.off('click.opp', '.ps-btn').on('click.opp', '.ps-btn', (e) => {
			const size = parseInt($(e.currentTarget).data('size'), 10);
			if (!size) return;
			this._pageSize = size;
			this._render_list();
		});

		$v.off('click.opp', '#oppLoadMore').on('click.opp', '#oppLoadMore', () => {
			this._pageSize += this._pageStep;
			this._render_list();
		});

		$v.off('click.opp', '.opp-card').on('click.opp', '.opp-card', (e) => {
			if (!$(e.target).closest('.opp-dot-menu').length) {
				frappe.set_route('opp-list', $(e.currentTarget).data('name'));
			}
		});

		$v.off('click.opp', '.opp-dot-item').on('click.opp', '.opp-dot-item', (e) => {
			e.stopPropagation();
			const action = $(e.currentTarget).data('action');
			const name   = $(e.currentTarget).closest('.opp-card').data('name');
			this._card_action(action, name);
		});

		$v.off('click.opp', '.opp-topbar-new').on('click.opp', '.opp-topbar-new', () => {
			frappe.set_route('opp-list', 'new');
		});
	}

	async _load_list() {
		if (this._loading) return;
		if (this._hasFetched) { this._render_list(); return; }
		this._loading = true;
		$('.opp-grid').css('opacity', 0.5);

		const callGetList = (limitStart, limitPageLength) => new Promise((resolve, reject) => {
			frappe.call({
				method: 'frappe.client.get_list',
				args: {
					doctype: 'Opportunity',
					fields: OPP_LIST_FIELDS,
					limit_start: limitStart,
					limit_page_length: limitPageLength,
					order_by: 'creation desc',
				},
				callback: (response) => resolve((response && response.message) || []),
				error: reject,
			});
		});

		try {
			const pageLength = 500;
			let start = 0;
			let all = [];
			// eslint-disable-next-line no-constant-condition
			while (true) {
				const rows = await callGetList(start, pageLength);
				all = all.concat(rows);
				if (rows.length < pageLength) break;
				start += pageLength;
			}
			console.log('[opp-list] fetched records:', all.length);
			this._records    = all;
			this._hasFetched = true;
			this._render_list();
		} catch (err) {
			console.error('[opp-list] fetch error:', err);
			frappe.show_alert({ message: __('Failed to load opportunities'), indicator: 'red' });
		} finally {
			$('.opp-grid').css('opacity', 1);
			this._loading = false;
		}
	}

	_filter_sort_records() {
		const q = (this._search || '').toLowerCase();
		const rows = this._records.filter(r => {
			if (this._status !== 'All' && r.status !== this._status) return false;
			if (q && !String(r.customer_name || r.party_name || '').toLowerCase().includes(q)) return false;
			return true;
		});
		const [field, dir] = (this._sort || 'creation desc').split(' ');
		const mult = dir === 'asc' ? 1 : -1;
		rows.sort((a, b) => {
			const av = a[field], bv = b[field];
			if (av == null && bv == null) return 0;
			if (av == null) return 1;
			if (bv == null) return -1;
			if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * mult;
			return String(av).localeCompare(String(bv)) * mult;
		});
		return rows;
	}

	_render_list() {
		const $grid = $('.opp-grid');
		const rows  = this._filter_sort_records();
		const total = rows.length;
		const visible = rows.slice(0, this._pageSize);

		$('.ps-btn').removeClass('active');
		$(`.ps-btn[data-size="${this._pageSize}"]`).addClass('active');

		$('.opp-count').text(total ? `${visible.length} ${__('of')} ${total}` : '');

		if (!visible.length) {
			$grid.html(`<div class="opp-empty">
				<div class="opp-empty-icon">📋</div>
				<h5>${__('No Opportunities Found')}</h5>
				<p>${__('Try different filters or create a new opportunity.')}</p>
			</div>`);
		} else {
			$grid.html(visible.map(d => this._card_html(d)).join(''));
		}

		$('#oppLoadMore').prop('disabled', visible.length >= total);
	}

	_card_html(d) {
		const s   = OPP_STATUS_CFG[d.status] || OPP_STATUS_CFG.Open;
		const pct = opp_stage_pct(d.sales_stage);
		const amt = d.opportunity_amount
			? `<div class="opp-card-amount">${opp_fmt(d.opportunity_amount, d.currency)}</div>`
			: `<div class="opp-card-amount empty">${__('No amount set')}</div>`;

		return `
		<div class="opp-card" data-name="${opp_esc(d.name)}" style="border-left-color:${s.color}">
			<div class="opp-card-head">
				<span class="opp-badge" style="background:${s.bg};color:${s.color}">${__(d.status)}</span>
				<div class="opp-dot-menu">
					<button class="opp-dot-btn">⋮</button>
					<div class="opp-dot-dd">
						<div class="opp-dot-item" data-action="detail">${__('View Details')}</div>
						<div class="opp-dot-item" data-action="edit">${__('Edit in ERPNext')}</div>
						<div class="opp-dot-item" data-action="quotation">${__('Create Quotation')}</div>
						<div class="opp-dot-item red" data-action="lost">${__('Mark as Lost')}</div>
					</div>
				</div>
			</div>
			<div class="opp-card-name">${opp_esc(d.customer_name || d.party_name || d.name)}</div>
			<div class="opp-card-id">${opp_esc(d.name)}</div>
			${amt}
			${d.sales_stage ? `
			<div class="opp-stage-row">
				<div class="opp-stage-label">${__(d.sales_stage)}</div>
				<div class="opp-stage-track"><div class="opp-stage-fill" style="width:${pct}%"></div></div>
			</div>` : ''}
			<div class="opp-card-foot">
				<div class="opp-avatar-row">
					<span class="opp-avatar">${opp_initials(d.opportunity_owner)}</span>
					<span>${opp_esc((d.opportunity_owner || '').split('@')[0])}</span>
				</div>
				${opp_closing_html(d.expected_closing)}
			</div>
		</div>`;
	}

	_card_action(action, name) {
		if (action === 'detail')    frappe.set_route('opp-list', name);
		else if (action === 'edit') frappe.set_route('Form', 'Opportunity', name);
		else if (action === 'quotation') {
			frappe.model.open_mapped_doc({
				method: 'erpnext.crm.doctype.opportunity.opportunity.make_quotation',
				source_name: name,
			});
		} else if (action === 'lost') {
			this._lost_dialog(name);
		}
	}

	_lost_dialog(name) {
		frappe.call({
			method: 'frappe.client.get_list',
			args: { doctype: 'Opportunity Lost Reason', fields: ['name'], limit: 50 },
			callback: (r) => {
				const reasons = (r.message || []).map(x => x.name);
				const d = new frappe.ui.Dialog({
					title: __('Mark as Lost'),
					fields: [
						{ fieldname: 'lost_reasons', label: __('Lost Reasons'), fieldtype: 'MultiSelectList', reqd: 1,
						  get_data: () => reasons.map(r => ({ label: r, value: r, description: '' })) },
						{ fieldname: 'detailed_reason', label: __('Detailed Reason'), fieldtype: 'Small Text' },
					],
					primary_action_label: __('Mark Lost'),
					primary_action: (vals) => {
						frappe.call({
							method: 'frappe.client.set_value',
							args: { doctype: 'Opportunity', name, fieldname: { status: 'Lost', order_lost_reason: vals.detailed_reason || '' } },
							callback: () => {
								d.hide();
								frappe.show_alert({ message: __('Marked as Lost'), indicator: 'red' });
								this._hasFetched = false;
								this._load_list();
							},
						});
					},
				});
				d.show();
			},
		});
	}

	// ── DETAIL VIEW ───────────────────────────────────────────────────────

	async show_details(opp_id) {
		$('.opp-list-view').addClass('d-none');
		$('.opp-details-view').removeClass('d-none').html(
			`<div style="padding:40px;text-align:center;color:#9ca3af">${__('Loading...')}</div>`
		);
		$('.new-opps').addClass('d-none');
		this.setPageTitle(opp_id);

		try {
			const doc = await frappe.db.get_doc('Opportunity', opp_id);
			this._render_detail(doc);
		} catch (e) {
			$('.opp-details-view').html(
				`<div style="padding:40px;text-align:center;color:#dc2626">${__('Could not load opportunity.')}</div>`
			);
		}
	}

	_render_detail(d) {
		const s       = OPP_STATUS_CFG[d.status] || OPP_STATUS_CFG.Open;
		const pct     = opp_stage_pct(d.sales_stage);
		const diff    = d.expected_closing
			? frappe.datetime.get_day_diff(d.expected_closing, frappe.datetime.get_today())
			: null;
		const is_closed = ['Closed', 'Lost', 'Converted'].includes(d.status);

		$('.opp-details-view').html(`
		<div class="opp-detail-topbar">
			<button class="opp-back">${__('← Opportunities')}</button>
			<div class="opp-breadcrumb">${__('Opportunity')} / <strong>${opp_esc(d.name)}</strong></div>
			<div class="opp-detail-acts">
				<button class="opp-btn opp-btn-default opp-d-edit">${__('Edit in ERPNext')}</button>
				${!is_closed ? `<button class="opp-btn opp-btn-danger opp-d-lost">${__('Mark Lost')}</button>` : ''}
			</div>
		</div>

		<div class="opp-hero">
			<div class="opp-hero-top">
				<div>
					<div class="opp-hero-name">${opp_esc(d.customer_name || d.party_name)}</div>
					<div class="opp-hero-sub">${opp_esc(d.name)} &nbsp;·&nbsp; ${opp_esc(d.opportunity_from || '')}</div>
				</div>
				<span class="opp-badge" style="background:${s.bg};color:${s.color};font-size:11px;padding:4px 12px">
					${__(d.status)}
				</span>
			</div>
			<div class="opp-hero-metrics">
				<div class="opp-metric">
					<span class="opp-metric-lbl">${__('Amount')}</span>
					<span class="opp-metric-val amount">${d.opportunity_amount ? opp_fmt(d.opportunity_amount, d.currency) : '—'}</span>
				</div>
				<div class="opp-metric">
					<span class="opp-metric-lbl">${__('Probability')}</span>
					<span class="opp-metric-val">${d.probability || 0}%</span>
				</div>
				<div class="opp-metric">
					<span class="opp-metric-lbl">${__('Expected Closing')}</span>
					<span class="opp-metric-val${diff !== null && diff < 0 ? ' overdue' : ''}">
						${d.expected_closing ? frappe.datetime.str_to_user(d.expected_closing) : '—'}
					</span>
				</div>
				<div class="opp-metric">
					<span class="opp-metric-lbl">${__('Owner')}</span>
					<span class="opp-metric-val">${opp_esc((d.opportunity_owner || '').split('@')[0] || '—')}</span>
				</div>
			</div>
			${d.sales_stage ? `
			<div class="opp-hero-stage">
				<div class="opp-hero-stage-lbl">${__(d.sales_stage)} &nbsp; ${pct}%</div>
				<div class="opp-stage-track"><div class="opp-stage-fill" style="width:${pct}%"></div></div>
			</div>` : ''}
		</div>

		<div class="opp-tabs">
			<button class="opp-tab active" data-tab="overview">${__('Overview')}</button>
			<button class="opp-tab" data-tab="contact">${__('Contacts')}</button>
			<button class="opp-tab" data-tab="items">${__('Items')}</button>
			<button class="opp-tab" data-tab="activity">${__('Activity')}</button>
		</div>

		<div class="opp-pane active" data-pane="overview">
			<div class="opp-info-card">
				<div class="opp-info-title">${__('Deal Details')}</div>
				<div class="opp-info-grid">
					${this._drow(__('Type'), d.opportunity_type)}
					${this._drow(__('Source'), d.utm_source)}
					${this._drow(__('Company'), d.company)}
					${this._drow(__('Date'), d.transaction_date ? frappe.datetime.str_to_user(d.transaction_date) : null)}
					${this._drow(__('Team'), d.team)}
					${this._drow(__('Territory'), d.territory)}
					${this._drow(__('Customer Group'), d.customer_group)}
					${d.description ? this._drow(__('Description'), d.description, true) : ''}
				</div>
			</div>
			<div class="opp-info-card">
				<div class="opp-info-title">${__('Organization')}</div>
				<div class="opp-info-grid">
					${this._drow(__('Industry'), d.industry)}
					${this._drow(__('Market Segment'), d.market_segment)}
					${this._drow(__('No. of Employees'), d.no_of_employees)}
					${this._drow(__('Annual Revenue'), d.annual_revenue ? opp_fmt(d.annual_revenue) : null)}
					${this._drow(__('City'), d.city)}
					${this._drow(__('Country'), d.country)}
					${d.website ? `<div class="opp-info-row"><span class="opp-info-lbl">${__('Website')}</span>
						<span class="opp-info-val"><a href="${opp_esc(d.website)}" target="_blank">${opp_esc(d.website)}</a></span></div>` : ''}
				</div>
			</div>
			${d.utm_source || d.utm_campaign ? `
			<div class="opp-info-card">
				<div class="opp-info-title">${__('UTM Analytics')}</div>
				<div class="opp-info-grid">
					${this._drow(__('Source'), d.utm_source)}
					${this._drow(__('Medium'), d.utm_medium)}
					${this._drow(__('Campaign'), d.utm_campaign)}
					${this._drow(__('Content'), d.utm_content)}
				</div>
			</div>` : ''}
			${d.status === 'Lost' ? `
			<div class="opp-info-card" style="border-color:#fca5a5">
				<div class="opp-info-title" style="color:#dc2626">${__('Lost Details')}</div>
				<div class="opp-info-grid">
					${this._drow(__('Reason'), d.order_lost_reason)}
					${d.competitors && d.competitors.length ? this._drow(__('Competitors'), d.competitors.map(c => c.competitor).join(', ')) : ''}
				</div>
			</div>` : ''}
		</div>

		<div class="opp-pane" data-pane="contact">
			${d.contact_person ? `
			<div class="opp-contact-card">
				<div class="opp-contact-ava">${opp_esc((d.contact_person[0] || '?').toUpperCase())}</div>
				<div>
					<div class="opp-contact-name">${opp_esc(d.contact_person)}</div>
					${d.contact_email  ? `<div class="opp-contact-line">📧 <a href="mailto:${opp_esc(d.contact_email)}">${opp_esc(d.contact_email)}</a></div>` : ''}
					${d.contact_mobile ? `<div class="opp-contact-line">📱 ${opp_esc(d.contact_mobile)}</div>` : ''}
					${d.whatsapp       ? `<div class="opp-contact-line">💬 ${opp_esc(d.whatsapp)}</div>` : ''}
					${d.phone          ? `<div class="opp-contact-line">📞 ${opp_esc(d.phone)}${d.phone_ext ? ' x' + opp_esc(d.phone_ext) : ''}</div>` : ''}
				</div>
			</div>` : `<div class="opp-empty-sm">${__('No primary contact added')}</div>`}
			${d.contact_list && d.contact_list.length ? `
			<div class="opp-info-card">
				<div class="opp-info-title">${__('Contact List')}</div>
				<table class="opp-table">
					<thead><tr>
						<th>${__('Contact')}</th>
						<th>${__('Email')}</th>
						<th>${__('Mobile')}</th>
					</tr></thead>
					<tbody>${d.contact_list.map(c => `<tr>
						<td>${opp_esc(c.contact || '')}</td>
						<td>${opp_esc(c.email_id || '')}</td>
						<td>${opp_esc(c.mobile_no || '')}</td>
					</tr>`).join('')}</tbody>
				</table>
			</div>` : ''}
		</div>

		<div class="opp-pane" data-pane="items">
			${d.items && d.items.length ? `
			<div class="opp-info-card">
				<table class="opp-table">
					<thead><tr>
						<th>${__('Item')}</th>
						<th>${__('Qty')}</th>
						<th>${__('UOM')}</th>
						<th class="opp-tr">${__('Rate')}</th>
						<th class="opp-tr">${__('Amount')}</th>
					</tr></thead>
					<tbody>${d.items.map(item => `<tr>
						<td>
							<div style="font-weight:600">${opp_esc(item.item_name || item.item_code)}</div>
							${item.description ? `<div style="font-size:10px;color:#9ca3af">${opp_esc(item.description)}</div>` : ''}
						</td>
						<td>${item.qty}</td>
						<td>${opp_esc(item.uom || '')}</td>
						<td class="opp-tr">${opp_fmt(item.rate, d.currency)}</td>
						<td class="opp-tr">${opp_fmt(item.amount, d.currency)}</td>
					</tr>`).join('')}</tbody>
					<tfoot><tr>
						<td colspan="4" class="opp-tr"><strong>${__('Total')}</strong></td>
						<td class="opp-tr"><strong>${opp_fmt(d.total, d.currency)}</strong></td>
					</tr></tfoot>
				</table>
			</div>` : `<div class="opp-empty-sm">${__('No items on this opportunity')}</div>`}
		</div>

		<div class="opp-pane" data-pane="activity">
			<div class="opp-info-card">
				<div class="opp-info-title">${__('Communications')}</div>
				<div class="opp-activity-list"><div class="opp-empty-sm">${__('Loading...')}</div></div>
			</div>
		</div>

		<div class="opp-detail-footer">
			<button class="opp-btn opp-btn-success opp-d-quotation">${__('Create Quotation')}</button>
			${!is_closed
				? `<button class="opp-btn opp-btn-default opp-d-close">${__('Close Opportunity')}</button>`
				: `<button class="opp-btn opp-btn-default opp-d-reopen">${__('Reopen')}</button>`}
		</div>
		`);

		// Tab toggle
		$('.opp-details-view').on('click', '.opp-tab', (e) => {
			const tab = $(e.currentTarget).data('tab');
			$('.opp-tab').removeClass('active');
			$(e.currentTarget).addClass('active');
			$('.opp-pane').removeClass('active');
			$(`.opp-pane[data-pane="${tab}"]`).addClass('active');
		});

		// Action buttons
		$('.opp-back').on('click',        () => frappe.set_route('opp-list'));
		$('.opp-d-edit').on('click',      () => frappe.set_route('Form', 'Opportunity', d.name));
		$('.opp-d-lost').on('click',      () => this._lost_dialog(d.name));
		$('.opp-d-quotation').on('click', () => {
			frappe.model.open_mapped_doc({
				method: 'erpnext.crm.doctype.opportunity.opportunity.make_quotation',
				source_name: d.name,
			});
		});
		$('.opp-d-close').on('click',   () => this._set_opp_status(d.name, 'Closed'));
		$('.opp-d-reopen').on('click',  () => this._set_opp_status(d.name, 'Open'));

		this._load_activity(d.name);
	}

	_drow(label, value, full = false) {
		const val_html = value
			? `<span class="opp-info-val">${opp_esc(value)}</span>`
			: `<span class="opp-info-val muted">—</span>`;
		return `<div class="opp-info-row${full ? ' full' : ''}">
			<span class="opp-info-lbl">${label}</span>${val_html}
		</div>`;
	}

	async _load_activity(name) {
		try {
			const comms = await frappe.db.get_list('Communication', {
				filters: { reference_doctype: 'Opportunity', reference_name: name },
				fields: ['sender', 'subject', 'creation', 'communication_type'],
				limit: 15, order_by: 'creation desc',
			});
			const $feed = $('.opp-activity-list');
			$feed.html(comms.length
				? comms.map(c => `
					<div class="opp-activity-item">
						<div class="opp-activity-ava">${opp_esc((c.sender || 'S')[0]).toUpperCase()}</div>
						<div>
							<div class="opp-activity-txt">${opp_esc(c.subject || c.sender || __('Communication'))}</div>
							<div class="opp-activity-time">${frappe.datetime.prettyDate(c.creation)}</div>
						</div>
					</div>`).join('')
				: `<div class="opp-empty-sm">${__('No activity yet')}</div>`
			);
		} catch (e) { /* silent */ }
	}

	_set_opp_status(name, status) {
		frappe.call({
			method: 'frappe.client.set_value',
			args: { doctype: 'Opportunity', name, fieldname: 'status', value: status },
			callback: () => {
				frappe.show_alert({ message: __('Status set to {0}', [status]), indicator: status === 'Open' ? 'green' : 'grey' });
				frappe.set_route('opp-list');
			},
		});
	}

	// ── WIZARD (NEW) ──────────────────────────────────────────────────────

	show_new() {
		$('.opp-list-view').addClass('d-none');
		$('.opp-details-view').addClass('d-none');
		$('.new-opps').removeClass('d-none');
		this.setPageTitle(__('New Opportunity'));

		this._wiz = {
			opportunity_from: '', party_name: '',
			company:          frappe.defaults.get_user_default('Company') || '',
			currency:         frappe.defaults.get_user_default('Currency') || '',
			opportunity_type: 'Sales', sales_stage: 'Prospecting',
			opportunity_amount: '', expected_closing: '',
			opportunity_owner: frappe.session.user,
			probability: 100, description: '',
			contact_person: '', contact_email: '', contact_mobile: '', whatsapp: '',
		};
		this._wiz_controls = {};
		this._wiz_step = 0;
		this._build_wizard();
	}

	_build_wizard() {
		$('.new-opps').html(`
		<div class="opp-wiz-wrap">
			<div class="opp-wiz-header">
				<div class="opp-wiz-title">${__('New Opportunity')}</div>
				<div class="opp-wiz-steps">
					${[__('Party'), __('Deal'), __('Contact'), __('Review')].map((lbl, i) => `
					<div class="opp-wiz-step${i === 0 ? ' active' : ''}" data-step="${i}">
						<div class="opp-step-circle">${i + 1}</div>
						<div class="opp-step-lbl">${lbl}</div>
					</div>`).join('')}
				</div>
			</div>

			<div class="opp-wiz-body">
				<!-- Step 0: Party -->
				<div class="opp-wiz-step-content active" data-step="0">
					<h6>${__('Who is this opportunity for?')}</h6>
					<div class="opp-pt-grid">
						<div class="opp-pt-card" data-type="Lead">
							<div class="opp-pt-icon">👤</div>
							<div class="opp-pt-name">${__('Lead')}</div>
							<div class="opp-pt-desc">${__('Prospect not yet a customer')}</div>
						</div>
						<div class="opp-pt-card" data-type="Customer">
							<div class="opp-pt-icon">🏢</div>
							<div class="opp-pt-name">${__('Customer')}</div>
							<div class="opp-pt-desc">${__('Existing customer in your database')}</div>
						</div>
						<div class="opp-pt-card" data-type="Prospect">
							<div class="opp-pt-icon">🎯</div>
							<div class="opp-pt-name">${__('Prospect')}</div>
							<div class="opp-pt-desc">${__('Qualified prospect in pipeline')}</div>
						</div>
					</div>
					<div class="opp-party-search" style="display:none">
						<label class="opp-lbl req" id="opp-wiz-party-lbl">${__('Select Party')}</label>
						<div id="opp-wiz-party-wrap"></div>
					</div>
				</div>

				<!-- Step 1: Deal -->
				<div class="opp-wiz-step-content" data-step="1">
					<h6>${__('Deal Details')}</h6>
					<div class="opp-form-grid">
						<div class="opp-form-field">
							<label class="opp-lbl req">${__('Company')}</label>
							<div id="opp-wiz-company"></div>
						</div>
						<div class="opp-form-field">
							<label class="opp-lbl">${__('Currency')}</label>
							<div id="opp-wiz-currency"></div>
						</div>
						<div class="opp-form-field">
							<label class="opp-lbl">${__('Opportunity Type')}</label>
							<div id="opp-wiz-type"></div>
						</div>
						<div class="opp-form-field">
							<label class="opp-lbl">${__('Sales Stage')}</label>
							<div id="opp-wiz-stage"></div>
						</div>
						<div class="opp-form-field">
							<label class="opp-lbl">${__('Opportunity Amount')}</label>
							<input type="number" class="opp-input" id="opp-wiz-amount" placeholder="0.00" min="0">
						</div>
						<div class="opp-form-field">
							<label class="opp-lbl">${__('Expected Closing Date')}</label>
							<input type="date" class="opp-input" id="opp-wiz-closing">
						</div>
						<div class="opp-form-field">
							<label class="opp-lbl">${__('Opportunity Owner')}</label>
							<div id="opp-wiz-owner"></div>
						</div>
						<div class="opp-form-field">
							<label class="opp-lbl">${__('Probability')} — <span id="opp-wiz-prob-val">100</span>%</label>
							<input type="range" class="opp-range" id="opp-wiz-prob" min="0" max="100" value="100">
						</div>
						<div class="opp-form-field full">
							<label class="opp-lbl">${__('Description')}</label>
							<textarea class="opp-textarea" id="opp-wiz-desc" rows="3"></textarea>
						</div>
					</div>
				</div>

				<!-- Step 2: Contact -->
				<div class="opp-wiz-step-content" data-step="2">
					<h6>${__('Contact Information')}</h6>
					<div class="opp-form-grid">
						<div class="opp-form-field">
							<label class="opp-lbl req">${__('Contact Person')}</label>
							<div id="opp-wiz-contact"></div>
						</div>
						<div class="opp-form-field">
							<label class="opp-lbl req">${__('Contact Email')}</label>
							<input type="email" class="opp-input" id="opp-wiz-email" placeholder="email@example.com">
						</div>
						<div class="opp-form-field">
							<label class="opp-lbl req">${__('Contact Mobile')}</label>
							<input type="tel" class="opp-input" id="opp-wiz-mobile" placeholder="+91 ...">
						</div>
						<div class="opp-form-field">
							<label class="opp-lbl">${__('WhatsApp')}</label>
							<input type="tel" class="opp-input" id="opp-wiz-whatsapp" placeholder="+91 ...">
						</div>
					</div>
				</div>

				<!-- Step 3: Review -->
				<div class="opp-wiz-step-content" data-step="3">
					<h6>${__('Review & Create')}</h6>
					<div id="opp-wiz-review"></div>
				</div>

				<!-- Nav -->
				<div class="opp-wiz-nav">
					<button class="opp-btn opp-btn-default" id="opp-wiz-prev" style="visibility:hidden">${__('← Back')}</button>
					<span class="opp-step-ind">1 / 4</span>
					<button class="opp-btn opp-btn-primary" id="opp-wiz-next">${__('Next →')}</button>
				</div>
			</div>
		</div>
		`);

		this._init_wiz_controls();
		this._bind_wizard_events();
	}

	_init_wiz_controls() {
		const w = this._wiz;
		const c = this._wiz_controls;
		c.company  = opp_make_link($('#opp-wiz-company'),  'Company',          v => { w.company = v; }, w.company);
		c.currency = opp_make_link($('#opp-wiz-currency'), 'Currency',         v => { w.currency = v; }, w.currency);
		c.opp_type = opp_make_link($('#opp-wiz-type'),     'Opportunity Type', v => { w.opportunity_type = v; }, w.opportunity_type);
		c.stage    = opp_make_link($('#opp-wiz-stage'),    'Sales Stage',      v => { w.sales_stage = v; }, w.sales_stage);
		c.owner    = opp_make_link($('#opp-wiz-owner'),    'User',             v => { w.opportunity_owner = v; }, w.opportunity_owner);
		c.contact  = opp_make_link($('#opp-wiz-contact'),  'Contact',          v => { w.contact_person = v; });
	}

	_bind_wizard_events() {
		const $new = $('.new-opps');

		$new.on('click', '.opp-pt-card', (e) => {
			$new.find('.opp-pt-card').removeClass('selected');
			const $c = $(e.currentTarget).addClass('selected');
			this._wiz.opportunity_from = $c.data('type');
			$new.find('.opp-party-search').show();
			$new.find('#opp-wiz-party-lbl').text(__(this._wiz.opportunity_from));
			this._wiz_controls.party = opp_make_link(
				$('#opp-wiz-party-wrap'),
				this._wiz.opportunity_from,
				v => { this._wiz.party_name = v; }
			);
		});

		$new.on('input', '#opp-wiz-prob', (e) => {
			this._wiz.probability = parseInt($(e.target).val());
			$new.find('#opp-wiz-prob-val').text(this._wiz.probability);
		});

		$new.on('click', '#opp-wiz-prev', () => this._wiz_goto(this._wiz_step - 1));

		$new.on('click', '#opp-wiz-next', () => {
			if (this._wiz_step === 3) this._wiz_submit();
			else if (this._wiz_validate()) this._wiz_goto(this._wiz_step + 1);
		});
	}

	_wiz_goto(n) {
		this._wiz_collect_step(this._wiz_step);

		$('.opp-wiz-step').removeClass('active done');
		for (let i = 0; i < n; i++) $(`.opp-wiz-step[data-step="${i}"]`).addClass('done');
		$(`.opp-wiz-step[data-step="${n}"]`).addClass('active');

		$('.opp-wiz-step-content').removeClass('active');
		$(`.opp-wiz-step-content[data-step="${n}"]`).addClass('active');

		$('#opp-wiz-prev').css('visibility', n > 0 ? 'visible' : 'hidden');
		const $next = $('#opp-wiz-next');
		if (n === 3) {
			$next.text(__('✓ Create Opportunity')).css({ background: '#059669', borderColor: '#059669' });
			this._wiz_render_review();
		} else {
			$next.text(__('Next →')).css({ background: '', borderColor: '' });
		}
		$('.opp-step-ind').text(`${n + 1} / 4`);
		this._wiz_step = n;
	}

	_wiz_collect_step(step) {
		const w = this._wiz, c = this._wiz_controls;
		if (step === 1) {
			w.company            = c.company.get();
			w.currency           = c.currency.get();
			w.opportunity_type   = c.opp_type.get();
			w.sales_stage        = c.stage.get();
			w.opportunity_owner  = c.owner.get();
			w.opportunity_amount = $('#opp-wiz-amount').val();
			w.expected_closing   = $('#opp-wiz-closing').val();
			w.description        = $('#opp-wiz-desc').val();
		}
		if (step === 2) {
			w.contact_person = c.contact.get();
			w.contact_email  = $('#opp-wiz-email').val().trim();
			w.contact_mobile = $('#opp-wiz-mobile').val().trim();
			w.whatsapp       = $('#opp-wiz-whatsapp').val().trim();
		}
	}

	_wiz_validate() {
		const w = this._wiz, step = this._wiz_step;
		const alert = (msg) => { frappe.show_alert({ message: msg, indicator: 'orange' }); return false; };

		if (step === 0) {
			if (!w.opportunity_from) return alert(__('Please select who this opportunity is for'));
			if (!w.party_name)       return alert(__('Please select a {0}', [w.opportunity_from]));
		}
		if (step === 1) {
			this._wiz_collect_step(1);
			if (!w.company) return alert(__('Company is required'));
		}
		if (step === 2) {
			this._wiz_collect_step(2);
			if (!w.contact_person) return alert(__('Contact Person is required'));
			if (!w.contact_email)  return alert(__('Contact Email is required'));
			if (!w.contact_mobile) return alert(__('Contact Mobile is required'));
		}
		return true;
	}

	_wiz_render_review() {
		const w = this._wiz;
		$('#opp-wiz-review').html(`
		<div class="opp-review-card">
			<div class="opp-review-section">
				<div class="opp-review-section-title">👤 ${__('Party')}</div>
				<div class="opp-review-row"><span>${__('Type')}</span><span>${opp_esc(w.opportunity_from || '—')}</span></div>
				<div class="opp-review-row"><span>${__('Name')}</span><span>${opp_esc(w.party_name || '—')}</span></div>
			</div>
			<div class="opp-review-section">
				<div class="opp-review-section-title">💼 ${__('Deal')}</div>
				<div class="opp-review-row"><span>${__('Company')}</span><span>${opp_esc(w.company || '—')}</span></div>
				<div class="opp-review-row"><span>${__('Amount')}</span><span>${w.opportunity_amount ? opp_fmt(w.opportunity_amount, w.currency) : '—'}</span></div>
				<div class="opp-review-row"><span>${__('Stage')}</span><span>${opp_esc(w.sales_stage || 'Prospecting')}</span></div>
				<div class="opp-review-row"><span>${__('Closing Date')}</span><span>${w.expected_closing ? frappe.datetime.str_to_user(w.expected_closing) : '—'}</span></div>
				<div class="opp-review-row"><span>${__('Probability')}</span><span>${w.probability}%</span></div>
				<div class="opp-review-row"><span>${__('Owner')}</span><span>${opp_esc((w.opportunity_owner || '').split('@')[0])}</span></div>
			</div>
			<div class="opp-review-section">
				<div class="opp-review-section-title">📞 ${__('Contact')}</div>
				<div class="opp-review-row"><span>${__('Person')}</span><span>${opp_esc(w.contact_person || '—')}</span></div>
				<div class="opp-review-row"><span>${__('Email')}</span><span>${opp_esc(w.contact_email || '—')}</span></div>
				<div class="opp-review-row"><span>${__('Mobile')}</span><span>${opp_esc(w.contact_mobile || '—')}</span></div>
			</div>
		</div>`);
	}

	async _wiz_submit() {
		if (!this._wiz_validate()) return;
		const w = this._wiz;
		const $btn = $('#opp-wiz-next').prop('disabled', true).text(__('Creating...'));

		try {
			const resp = await frappe.call({
				method: 'frappe.client.insert',
				args: {
					doc: {
						doctype:            'Opportunity',
						opportunity_from:   w.opportunity_from,
						party_name:         w.party_name,
						status:             'Open',
						company:            w.company,
						currency:           w.currency || frappe.defaults.get_user_default('Currency'),
						opportunity_type:   w.opportunity_type || 'Sales',
						sales_stage:        w.sales_stage || 'Prospecting',
						opportunity_amount: flt(w.opportunity_amount || 0),
						expected_closing:   w.expected_closing || null,
						opportunity_owner:  w.opportunity_owner || frappe.session.user,
						probability:        cint(w.probability || 100),
						contact_person:     w.contact_person,
						contact_email:      w.contact_email,
						contact_mobile:     w.contact_mobile,
						whatsapp:           w.whatsapp,
						description:        w.description,
						transaction_date:   frappe.datetime.get_today(),
					},
				},
			});

			const new_name = resp.message && resp.message.name;
			this._hasFetched = false;
			frappe.show_alert({ message: __('Opportunity {0} created', [new_name || '']), indicator: 'green' });
			frappe.set_route('opp-list', new_name || '');
		} catch (e) {
			$btn.prop('disabled', false).text(__('✓ Create Opportunity'));
			frappe.msgprint({ title: __('Error'), message: e.message || __('Could not create opportunity'), indicator: 'red' });
		}
	}
}
