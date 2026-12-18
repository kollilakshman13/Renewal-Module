frappe.pages['opportunity-dashboard'].on_page_load = function (wrapper) {
	// Hook on page load
};

frappe.pages['opportunity-dashboard'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "opportunity-dashboard");
	ensureOpportunityDashboardAssets();

	const ensureSupportLayoutLoaded = (cb) => {
		if (typeof loadSupportLayout === "function") return cb();
		frappe.require(["/assets/renewal_module/js/issue_themes/support_layout2.js"], () => {
			setTimeout(cb, 10);
		});
		frappe.require(["/assets/renewal_module/css/issue_themes/support_theme2.css"]);
	};

	ensureSupportLayoutLoaded(() => {
		loadSupportLayout(pageWrapper, () => {
			if (!frappe.opportunity_dashboard_page || frappe.opportunity_dashboard_page.wrapper !== pageWrapper) {
				frappe.opportunity_dashboard_page = new OpportunityDashboardPage(pageWrapper);
			}
			frappe.opportunity_dashboard_page.render();
		});
	});
};

function ensureOpportunityDashboardAssets() {
	if (!document.querySelector('link[data-opportunity-dashboard-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@600;700;800&family=DM+Sans:wght@400;500;600;700&display=swap";
		link.setAttribute("data-opportunity-dashboard-fonts", "1");
		document.head.appendChild(link);
	}
}

// Click-through payload for opp-insights (read back with JSON.parse in openInsights)
const OPP_WON = ['Closed Won'];
const OPP_COM = ['Order Committed', 'Negotiation', 'Proposal'];
// Hover tooltip: { t: title, r: [[label, value, dotColor?], ...] }
const oppTip = tip => tip ? ` data-tip="${frappe.utils.escape_html(JSON.stringify(tip))}"` : '';
const oppOi = (obj, tip) => ` data-oi="${frappe.utils.escape_html(JSON.stringify(obj))}"` + oppTip(tip);

class OpportunityDashboardPage {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: "",
			single_column: true,
		});
		this.state = {
			scope: 'org',
			period: 'This Month',
			forecast: 'Include',
			brands: [],
			sps: [],
			open: null,
			q: '',
			fiscal_year: '2026-2027',
			peopleLimit: 5,
			from_date: null,
			to_date: null,
			perfMode: 'bottomline',
			pbGran: null,
			pbGrp: null
		};
		this.preFilterState = null;
		this.serverData = null;
		this.metaData = null;
		this.loading = false;
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) {
				setTimeout(waitForContent, 50);
				return;
			}
			$content.empty().append(frappe.render_template("opportunity_dashboard", {}));
			this.$content = $content;
			this.$root = $("#opportunity-dashboard-root");
			this.setActiveSidebar();
			this.showLoading("Loading dashboard...", "Initializing teams & settings");
			this.fetchMetaAndData();
		};
		waitForContent();
	}

	showLoading(text = "Loading dashboard...", sub = "Updating metrics, pipeline & activities") {
		this.loading = true;
		if (this.$root && this.$root.length) {
			this.$root.find(".opp-refresh-btn").addClass("spinning");
			let $overlay = this.$root.find("#opp-loading-overlay");
			if (!$overlay.length) {
				const overlayHtml = `
					<div class="opp-loading-overlay" id="opp-loading-overlay">
						<div class="opp-loading-card">
							<div class="opp-loading-spinner-wrap">
								<div class="opp-loading-spinner"></div>
								<div class="opp-loading-pulse"></div>
							</div>
							<div class="opp-loading-text">${text}</div>
							<div class="opp-loading-sub">${sub}</div>
						</div>
					</div>
				`;
				this.$root.prepend(overlayHtml);
				$overlay = this.$root.find("#opp-loading-overlay");
			} else {
				$overlay.find(".opp-loading-text").text(text);
				$overlay.find(".opp-loading-sub").text(sub);
			}
			$overlay.stop(true, true).fadeIn(150);
		}
	}

	hideLoading() {
		this.loading = false;
		if (this.$root && this.$root.length) {
			this.$root.find(".opp-refresh-btn").removeClass("spinning");
			const $overlay = this.$root.find("#opp-loading-overlay");
			if ($overlay.length) {
				$overlay.stop(true, true).fadeOut(200);
			}
		}
	}

	setActiveSidebar() {
		const route = frappe.get_route();
		const baseRoute = route[0];
		$(".side-nav-link").removeClass("active-menu");
		$(".side-nav-item").removeClass("active-menu-item");
		$(".menu-parent").removeClass("active");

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

	fetchMetaAndData() {
		const me = this;
		this.showLoading("Loading dashboard...", "Initializing teams & settings");
		frappe.call({
			method: "renewal_module.custom_module.page.opportunity_dashboard.opportunity_dashboard.get_dashboard_meta",
			callback: function (r) {
				if (r && r.message) {
					me.metaData = r.message;
					if (me.metaData.default_scope && (!me.state.scope || me.state.scope === 'org')) {
						if (!me.metaData.can_view_org) {
							me.state.scope = me.metaData.default_scope;
						}
					}
				}
				me.fetchData();
			},
			error: function () {
				me.fetchData();
			}
		});
	}

	fetchData(isRefresh = false) {
		const me = this;
		this.showLoading(
			isRefresh ? "Refreshing dashboard..." : "Loading dashboard...",
			isRefresh ? "Fetching latest opportunities & metrics" : "Updating metrics, pipeline & activities"
		);

		frappe.call({
			method: "renewal_module.custom_module.page.opportunity_dashboard.opportunity_dashboard.get_dashboard_data",
			args: {
				scope: this.state.scope,
				period: this.state.period,
				brands: JSON.stringify(this.state.brands),
				sps: JSON.stringify(this.state.sps),
				fiscal_year: this.state.fiscal_year,
				from_date: this.state.from_date,
				to_date: this.state.to_date,
				forecast: this.state.forecast || 'Include'
			},
			callback: function (r) {
				if (r && r.message && r.message.status === "success") {
					me.serverData = r.message;
					me.state.pbGran = null;
					me.state.pbGrp = null;
				}
				me.renderDashboard();
				me.hideLoading();
			},
			error: function () {
				me.renderDashboard();
				me.hideLoading();
			}
		});
	}

	getDynamicPeriodSubs() {
		if (this.serverData && this.serverData.period_labels && Object.keys(this.serverData.period_labels).length) {
			return this.serverData.period_labels;
		}
		if (this.metaData && this.metaData.period_labels && Object.keys(this.metaData.period_labels).length) {
			return this.metaData.period_labels;
		}
		const now = new Date();
		const day = now.getDay(); // 0 is Sun, 1 is Mon
		const diffToMon = (day === 0 ? -6 : 1) - day;
		const mon = new Date(now);
		mon.setDate(now.getDate() + diffToMon);
		const sun = new Date(mon);
		sun.setDate(mon.getDate() + 6);

		const prevMon = new Date(mon);
		prevMon.setDate(mon.getDate() - 7);
		const prevSun = new Date(prevMon);
		prevSun.setDate(prevMon.getDate() + 6);

		const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
		const fullMonths = ['January','February','March','April','May','June','July','August','September','October','November','December'];

		const twStr = `${String(mon.getDate()).padStart(2, '0')} – ${String(sun.getDate()).padStart(2, '0')} ${months[sun.getMonth()]} ${sun.getFullYear()}`;
		const lwStr = `${String(prevMon.getDate()).padStart(2, '0')} – ${String(prevSun.getDate()).padStart(2, '0')} ${months[prevSun.getMonth()]} ${prevSun.getFullYear()}`;
		const tmStr = `${fullMonths[now.getMonth()]} ${now.getFullYear()}`;

		const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
		const lmStr = `${fullMonths[prevMonthDate.getMonth()]} ${prevMonthDate.getFullYear()}`;

		const m = now.getMonth() + 1;
		let qStr = 'Q3 · Oct – Dec ' + now.getFullYear();
		if (m >= 4 && m <= 6) qStr = 'Q1 · Apr – Jun ' + now.getFullYear();
		else if (m >= 7 && m <= 9) qStr = 'Q2 · Jul – Sep ' + now.getFullYear();
		else if (m >= 10 && m <= 12) qStr = 'Q3 · Oct – Dec ' + now.getFullYear();
		else qStr = 'Q4 · Jan – Mar ' + now.getFullYear();

		const fyStr = 'FY 2026-27 · Apr – Mar';

		return {
			'This Week': twStr,
			'Last Week': lwStr,
			'This Month': tmStr,
			'Last Month': lmStr,
			'This Quarter': qStr,
			'This Year': fyStr
		};
	}

	computeVals() {
		const sd = this.serverData;
		const meta = this.metaData || {};
		const st = this.state || {};
		const scope = st.scope || 'org';
		const period = st.period || 'This Month';
		const selB = st.brands || [];
		const selP = st.sps || [];
		const open = st.open || null;
		const q = (st.q || '').toLowerCase();

		const PERIOD_SUBS = this.getDynamicPeriodSubs();
		const periodText = period === 'Custom' && st.from_date
			? `${frappe.datetime.str_to_user(st.from_date)} – ${frappe.datetime.str_to_user(st.to_date)}`
			: period;

		// 1. Scopes (filtered by permitted scopes)
		const allowedScopes = (meta && meta.allowed_scopes) ? meta.allowed_scopes : ((sd && sd.allowed_scopes) ? sd.allowed_scopes : ['my', 'team', 'org']);
		const allScopes = [
			{ key: 'my', label: 'My', active: scope === 'my', bg: scope === 'my' ? '#ffffff' : 'transparent', fg: scope === 'my' ? '#2f4de0' : '#4a5268', sh: scope === 'my' ? '0 1px 3px rgba(28,35,51,0.12)' : 'none' },
			{ key: 'team', label: 'My Team', active: scope === 'team', bg: scope === 'team' ? '#ffffff' : 'transparent', fg: scope === 'team' ? '#2f4de0' : '#4a5268', sh: scope === 'team' ? '0 1px 3px rgba(28,35,51,0.12)' : 'none' },
			{ key: 'org', label: 'Organization', active: scope === 'org', bg: scope === 'org' ? '#ffffff' : 'transparent', fg: scope === 'org' ? '#2f4de0' : '#4a5268', sh: scope === 'org' ? '0 1px 3px rgba(28,35,51,0.12)' : 'none' }
		];
		const scopes = allScopes.filter(s => allowedScopes.includes(s.key));

		const match = s => !q || (s || '').toLowerCase().indexOf(q) >= 0;

		// 2. Period options
		const periodOpts = Object.keys(PERIOD_SUBS).map(k => ({
			val: k,
			label: k,
			meta: '',
			sel: k === period,
			bg: k === period ? '#eef2ff' : '#ffffff',
			fw: k === period ? '700' : '500',
			box: k === period ? '#3b7ef8' : '#ffffff',
			bc: k === period ? '#3b7ef8' : '#b9c0d3',
			radius: '8px'
		}));

		// 3. Real Brand options from master list
		const allBrands = (sd && sd.all_brands && sd.all_brands.length) ? sd.all_brands : ((meta && meta.brands && meta.brands.length) ? meta.brands : ['Microsoft', 'Fortinet', 'Kaspersky', 'SonicWALL', 'Sophos', 'Google', 'Checkpoint', 'Others']);
		const brandOpts = allBrands.filter(b => match(b)).map(b => {
			const sel = selB.indexOf(b) >= 0;
			return {
				val: b,
				label: b,
				meta: '',
				sel: sel,
				bg: sel ? '#eef2ff' : '#ffffff',
				fw: sel ? '700' : '500',
				box: sel ? '#3b7ef8' : '#ffffff',
				bc: sel ? '#3b7ef8' : '#b9c0d3',
				radius: '4px'
			};
		});

		// 4. Real Sales Person & Team options from server
		let availablePeople = (sd && sd.all_people) ? sd.all_people : (meta.people || []);
		const userTeams = (meta && meta.user_teams && meta.user_teams.length) ? meta.user_teams : ((meta && meta.user_team) ? [meta.user_team] : []);
		const allTeams = (meta && meta.all_teams && meta.all_teams.length) ? meta.all_teams : userTeams;
		const canViewOrg = !!(meta && meta.can_view_org);

		// Determine teams in current scope
		let availableTeams = [];
		if (scope === 'org') {
			availableTeams = allTeams;
		} else if (scope === 'team') {
			availableTeams = canViewOrg ? allTeams : userTeams;
		} else {
			availableTeams = [];
		}

		// Determine people in current scope
		if (scope === 'team') {
			if (!canViewOrg && userTeams.length > 0) {
				const teamPeople = availablePeople.filter(p => userTeams.includes(p.team));
				if (teamPeople.length) availablePeople = teamPeople;
			}
		} else if (scope === 'my') {
			const userSpName = meta.user_sales_person || (availablePeople.length ? availablePeople[0].name : '');
			availablePeople = availablePeople.filter(p => p.name === userSpName);
		}

		const spFilterLabel = 'Sales person';
		const spFilterPlaceholder = 'All in ' + (scope === 'org' ? 'organization' : scope === 'team' ? 'team' : 'scope');
		const spOpts = [];

		// A. If teams are available in current scope (e.g. My Team or Organization), show them first
		if (scope !== 'my' && availableTeams && availableTeams.length > 0) {
			availableTeams.filter(t => match(t)).forEach(t => {
				const isSel = selP.includes(t);
				spOpts.push({
					val: t,
					isTeam: true,
					label: t,
					meta: 'Team',
					sel: isSel,
					bg: isSel ? '#eef2ff' : '#f8fafd',
					fw: isSel ? '700' : '600',
					box: isSel ? '#3b7ef8' : '#ffffff',
					bc: isSel ? '#3b7ef8' : '#b9c0d3',
					radius: '4px'
				});
			});
		}

		// B. ALWAYS list all individual sales persons in the scope!
		availablePeople.filter(p => match(p.name) || match(p.team)).forEach(p => {
			const sel = selP.includes(p.name);
			spOpts.push({
				val: p.name,
				isTeam: false,
				label: p.name,
				meta: p.team || '',
				sel: sel,
				bg: sel ? '#eef2ff' : '#ffffff',
				fw: sel ? '700' : '500',
				box: sel ? '#3b7ef8' : '#ffffff',
				bc: sel ? '#3b7ef8' : '#b9c0d3',
				radius: '4px'
			});
		});

		let spText = 'All';
		if (selP.length === 0) {
			spText = 'All';
		} else if (selP.length === 1) {
			const val = selP[0];
			const isTeam = availableTeams && availableTeams.includes(val);
			spText = isTeam ? `Team: ${val}` : val;
		} else {
			spText = `${selP.length} selected`;
		}

		const brandText = selB.length === 0 ? 'All' : selB.length === 1 ? selB[0] : selB.length + ' selected';

		// Forecast (Opportunity Item "Forecast" field): Include by default
		const forecast = st.forecast || 'Include';
		const forecastOpts = [['Include', 'Include'], ['Exclude', 'Exclude'], ['All', 'All (Include + Exclude)']].map(([k, lab]) => ({
			val: k,
			label: lab,
			meta: '',
			sel: k === forecast,
			bg: k === forecast ? '#eef2ff' : '#ffffff',
			fw: k === forecast ? '700' : '500',
			box: k === forecast ? '#3b7ef8' : '#ffffff',
			bc: k === forecast ? '#3b7ef8' : '#b9c0d3',
			radius: '8px'
		}));

		const mk = (key, label, value, options, multi, searchable, count) => ({
			key,
			label,
			value,
			options,
			multi,
			searchable,
			count,
			isOpen: open === key,
			empty: options.length === 0,
			border: open === key || (value !== 'All' && key !== 'period' && !(key === 'forecast' && value === 'Include')) ? '#3b7ef8' : '#dfe3ee',
			bg: open === key ? '#f5f8ff' : '#ffffff',
			vc: value !== 'All' && key !== 'period' && !(key === 'forecast' && value === 'Include') ? '#2f4de0' : '#1c2333'
		});

		const filters = [
			mk('period', 'Period', period, periodOpts, false, false, ''),
			mk('brand', 'Brand', brandText, brandOpts, true, true, selB.length ? selB.length + ' selected' : 'All brands'),
			mk('sp', spFilterLabel, spText, spOpts, true, true, selP.length ? selP.length + ' selected' : spFilterPlaceholder),
			mk('forecast', 'Forecast', forecast, forecastOpts, false, false, '')
		];

		const defaultScope = (meta && meta.default_scope) ? meta.default_scope : 'org';
		const anyFilter = selB.length > 0 || selP.length > 0 || period !== 'This Month' || scope !== defaultScope || forecast !== 'Include';

		// Subtitle
		const scopeLabel = sd && sd.scope_label ? sd.scope_label : (scope === 'my' ? 'My opportunities' : (scope === 'team' ? 'My Team' : 'Organization'));
		const isTeamSelected = selP.some(x => availableTeams && availableTeams.includes(x));
		const filterTerm = isTeamSelected ? 'Team' : 'Sales person';
		const subtitle = `<span class="opp-subtitle-period">${period === 'Custom' ? periodText : (PERIOD_SUBS[period] || period)}</span>  ·  ${scopeLabel}` + (selB.length ? `  ·  Brand: ${brandText}` : '') + (selP.length ? `  ·  ${filterTerm}: ${spText}` : '') + `  ·  Forecast: ${forecast}`;

		// Fallback empty data if server hasn't responded yet
		const funnel = (sd && sd.funnel) ? sd.funnel : [];
		const funnelSub = (sd && sd.funnelSub) ? sd.funnelSub : '';
		const outcomes = (sd && sd.outcomes) ? sd.outcomes : [];
		const brands = (sd && sd.brands) ? sd.brands : [];
		const brandSub = (sd && sd.brandSub) ? sd.brandSub : (PERIOD_SUBS[period] || period);
		const months = (sd && sd.months) ? sd.months : [];
		const monthlyTargetText = (sd && sd.monthlyTargetText) ? sd.monthlyTargetText : 'Monthly target';
		const aging = (sd && sd.aging) ? sd.aging : [];
		const agingNote = (sd && sd.agingNote) ? sd.agingNote : '';
		const peopleLimit = st.peopleLimit || 5;
		const allPeople = (sd && sd.people) ? sd.people : [];
		const totalPeopleCount = allPeople.length;
		const people = allPeople.slice(0, peopleLimit);
		const canLoadMore = totalPeopleCount > peopleLimit;
		const canShowLess = peopleLimit > 5;
		const shownPeopleCount = Math.min(peopleLimit, totalPeopleCount);
		const deals = (sd && sd.deals) ? sd.deals : [];
		const dealsSub = (sd && sd.dealsSub) ? sd.dealsSub : `Expected close ${PERIOD_SUBS[period] || period} · ${deals.length} deals`;
		const noDeals = (sd && typeof sd.noDeals !== 'undefined') ? sd.noDeals : !deals.length;
		const lost = (sd && sd.lost) ? sd.lost : [];
		const lostSub = (sd && sd.lostSub) ? sd.lostSub : '';
		const activity = (sd && sd.activity) ? sd.activity : [];
		const perf = (sd && sd.perf) ? sd.perf : null;
		const itemGroups = (sd && sd.item_groups) ? sd.item_groups : [];

		return {
			perf,
			itemGroups,
			dealCount: (sd && sd.deal_count) ? sd.deal_count : 0,
			daily: (sd && sd.daily) ? sd.daily : {},
			periodStart: sd ? sd.period_start : null,
			periodEnd: sd ? sd.period_end : null,
			today: sd ? sd.today : null,
			subtitle,
			scopes,
			filters,
			anyFilter,
			isOpen: !!open,
			search: st.q || '',
			periodName: period,
			funnel,
			funnelSub,
			outcomes,
			brands,
			brandSub,
			months,
			monthlyTargetText,
			aging,
			agingNote,
			people,
			totalPeopleCount,
			shownPeopleCount,
			canLoadMore,
			canShowLess,
			deals,
			dealsSub,
			noDeals,
			lost,
			lostSub,
			activity
		};
	}

	renderDashboard() {
		if (!this.$root || !this.$root.length) {
			this.$root = $("#opportunity-dashboard-root");
			if (!this.$root.length) return;
		}

		const v = this.computeVals();

		const checkSvg = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"></path></svg>`;
		const chevronSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#5b6378" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"></path></svg>`;
		const refreshSvg = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2f4de0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7"></path><path d="M20 4v7h-7"></path></svg>`;

		// Scopes HTML
		const scopesHtml = v.scopes.map(s => `
			<button class="opp-scope-btn ${s.active ? 'active' : ''}" data-scope="${s.key}">${s.label}</button>
		`).join('');

		// Filters HTML
		const filtersHtml = v.filters.map(f => `
			<div class="opp-filter-wrap">
				<button class="opp-filter-btn ${f.isOpen ? 'active' : ''}" data-filter="${f.key}">
					<span class="opp-filter-label">${f.label}</span>
					<span class="opp-filter-val ${f.value !== 'All' && f.key !== 'period' ? 'filtered' : ''}">${f.value}</span>
					${chevronSvg}
				</button>
				${f.isOpen ? `
					<div class="opp-dropdown-menu">
						${f.searchable ? `
							<label style="display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: #5b6378">
								<span>Search ${f.label}</span>
								<input class="opp-filter-search" data-filter="${f.key}" value="${frappe.utils.escape_html(v.search)}" placeholder="Type to search" style="border: 1px solid #dfe3ee; border-radius: 8px; padding: 8px 10px; font-family: inherit; font-size: 13px; color: #1c2333; outline-color: #3b7ef8">
							</label>
						` : ''}
						<div class="opp-dropdown-list">
							${f.options.map(o => `
								<button class="opp-filter-option ${o.isTeam ? 'opp-team-option' : ''}" data-filter="${f.key}" data-val="${frappe.utils.escape_html(o.val)}" data-is-team="${o.isTeam ? 1 : 0}" style="display: flex; align-items: center; gap: 10px; width: 100%; border: 0; background: ${o.bg}; border-radius: 8px; padding: 9px 10px; font-family: inherit; font-size: 13px; color: #1c2333; text-align: left; cursor: pointer; min-height: 38px">
									<span style="width: 16px; height: 16px; flex-shrink: 0; border: 1.5px solid ${o.bc}; background: ${o.box}; border-radius: ${o.radius}; display: flex; align-items: center; justify-content: center; box-sizing: border-box">
										${o.sel ? checkSvg : ''}
									</span>
									<span style="flex: 1 1 auto; font-weight: ${o.fw}">
										${o.isTeam ? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#3b7ef8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: -2px; margin-right: 5px"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>` : ''}
										${o.label}
									</span>
									${o.isTeam ? `
										<span style="background: #e0e7ff; color: #3730a3; font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 4px; text-transform: uppercase; letter-spacing: 0.5px">Team</span>
									` : `
										<span style="font-size: 12px; color: #5b6378">${o.meta}</span>
									`}
								</button>
							`).join('')}
							${f.empty ? `<div style="font-size: 12px; color: #5b6378; padding: 8px 10px">No match</div>` : ''}
						</div>
						${f.multi ? `
							<div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #eef0f6; padding-top: 8px">
								<span style="font-size: 12px; color: #5b6378">${f.count}</span>
								<div style="display: flex; gap: 6px">
									<button class="opp-clear-filter-btn" data-filter="${f.key}" style="border: 1px solid #dfe3ee; background: #ffffff; color: #3a4256; font-family: inherit; font-size: 12px; font-weight: 600; padding: 7px 12px; border-radius: 8px; cursor: pointer">Clear</button>
									<button class="opp-close-all-btn" style="border: 0; background: #3b7ef8; color: #ffffff; font-family: inherit; font-size: 12px; font-weight: 700; padding: 7px 14px; border-radius: 8px; cursor: pointer">OK</button>
								</div>
							</div>
						` : ''}
					</div>
				` : ''}
			</div>
			${f.key === 'period' && this.state.period === 'Custom' ? `<div class="opp-custom-range-wrap"></div>` : ''}
		`).join('');

		const performanceSectionHtml = this.renderTargetCard(v);
		const periodBreakdownHtml = this.renderPeriodBreakdown(v);

		// Funnel HTML
		const funnelHtml = v.funnel.map(s => `
			<div class="opp-funnel-item opp-oi-link"${oppOi({ stages: [s.stage], what: s.stage }, { t: s.stage, r: [['Value', s.value], ['Opportunities', String(s.qty).replace(' opps', '')]] })}>
				<div class="opp-funnel-label">${s.stage}</div>
				<div class="opp-funnel-track">
					<div class="opp-funnel-pill" style="width: ${s.w}; background: ${s.c}; clip-path: polygon(0 0, 100% 0, calc(100% - ${s.cut || '0%'}) 100%, ${s.cut || '0%'} 100%)">${s.value}</div>
				</div>
				<div class="opp-funnel-count">${s.qty}</div>
			</div>
		`).join('');

		// Outcomes HTML
		const outcomesHtml = v.outcomes.map(o => `
			<div class="opp-outcome-box opp-oi-link"${oppOi({ stages: [o.label], what: o.label }, { t: o.label, r: [['Value', o.value, o.color], ['Opportunities', String(o.qty).replace(' opps', '')]] })} style="background: ${o.bg}">
				<div class="opp-outcome-lbl" style="color: ${o.color}">${o.label}</div>
				<div class="opp-outcome-val">${o.value}</div>
				<div class="opp-outcome-sub">${o.qty}</div>
			</div>
		`).join('');

		// Brand / Item group split rows (Won + Committed stacked bar)
		const splitRows = (list, key) => list.map(b => {
			// Won / Committed parts are links of their own (inner click wins over the row click)
			const wonLink = (cls, style, inner) => `<${cls === 'seg' ? 'div' : 'span'} class="opp-oi-link ${cls === 'seg' ? 'opp-oi-seg' : 'opp-oi-part'}"${oppOi({ [key]: b.name, stages: OPP_WON, what: `${b.name} · won` }, { t: `${b.name} · Won`, r: [['Won', b.won, '#22b573']] })} style="${style}">${inner}</${cls === 'seg' ? 'div' : 'span'}>`;
			const comLink = (cls, style, inner) => `<${cls === 'seg' ? 'div' : 'span'} class="opp-oi-link ${cls === 'seg' ? 'opp-oi-seg' : 'opp-oi-part'}"${oppOi({ [key]: b.name, stages: OPP_COM, what: `${b.name} · committed` }, { t: `${b.name} · Committed`, r: [['Committed', b.com, '#f0b429']] })} style="${style}">${inner}</${cls === 'seg' ? 'div' : 'span'}>`;
			let valHtml = '';
			if (b.won !== '₹0' && b.com !== '₹0') {
				valHtml = wonLink('part', 'color: #0f7a4a; font-weight: 700', b.won) + ' ' + comLink('part', 'color: #9a6400; font-weight: 600', `+ ${b.com}`);
			} else if (b.won !== '₹0') {
				valHtml = wonLink('part', 'color: #0f7a4a; font-weight: 700', b.won);
			} else if (b.com !== '₹0') {
				valHtml = comLink('part', 'color: #9a6400; font-weight: 700', b.com);
			} else {
				valHtml = `<span style="color: #5b6378">₹0</span>`;
			}

			return `
				<div class="opp-brand-item opp-oi-link"${oppOi({ [key]: b.name, stages: OPP_WON.concat(OPP_COM), what: b.name }, { t: b.name, r: [['Won', b.won, '#22b573'], ['Committed', b.com, '#f0b429'], ['Total', b.total || '']] })}>
					<div class="opp-brand-info">
						<span class="opp-brand-name">${b.name}</span>
						<span>${valHtml}</span>
					</div>
					<div class="opp-brand-bar-track">
						${wonLink('seg', `width: ${b.ww}; background: #22b573`, '')}
						${comLink('seg', `width: ${b.cw}; background: #f0b429`, '')}
					</div>
				</div>
			`;
		}).join('');
		const brandsHtml = splitRows(v.brands, 'brand');
		const itemGroupsHtml = splitRows(v.itemGroups, 'item_group');

		// Months Chart HTML
		const monthsBarsHtml = v.months.map(m => `
			<div class="opp-chart-col${m.start ? ' opp-oi-link' : ''}"${m.start ? oppOi({ from: m.start, to: m.end, stages: OPP_WON.concat(OPP_COM), what: `${m.name} (won + committed)` }, { t: `${m.name} ${String(m.start).slice(0, 4)}`, r: [['Closed won', m.won, '#0f7a4a'], ['Committed', m.com, '#f0b429'], ['Total', m.total]] }) : ''}>
				<div class="opp-chart-col-val">${m.total}</div>
				<div class="opp-chart-bar-com${m.start ? ' opp-oi-link opp-oi-seg' : ''}" style="height: ${m.ch}"${m.start ? oppOi({ from: m.start, to: m.end, stages: OPP_COM, what: `${m.name} · committed` }, { t: `${m.name} ${String(m.start).slice(0, 4)} · Committed`, r: [['Committed', m.com, '#f0b429']] }) : ''}></div>
				<div class="opp-chart-bar-won${m.start ? ' opp-oi-link opp-oi-seg' : ''}" style="height: ${m.wh}"${m.start ? oppOi({ from: m.start, to: m.end, stages: OPP_WON, what: `${m.name} · closed won` }, { t: `${m.name} ${String(m.start).slice(0, 4)} · Closed won`, r: [['Closed won', m.won, '#0f7a4a']] }) : ''}></div>
			</div>
		`).join('');

		const monthsLabelsHtml = v.months.map(m => `
			<div class="opp-chart-label" style="color: ${m.lc}; font-weight: ${m.lw}">${m.name}</div>
		`).join('');

		// Aging HTML
		const AGE_RANGE = { '0 – 30 days': [null, 30], '31 – 60 days': [31, 60], '61 – 90 days': [61, 90], 'Over 90 days': [91, null] };
		const agingHtml = v.aging.map(a => `
			<div class="opp-aging-card opp-oi-link"${oppOi({ open_only: 1, no_dates: 1, age_min: (AGE_RANGE[a.label] || [])[0], age_max: (AGE_RANGE[a.label] || [])[1], what: `Open, ${a.label} old` }, { t: `Open · ${a.label} old`, r: [['Value', a.value, a.bar], ['Opportunities', String(a.qty).replace(' opps', '')]] })}>
				<div class="opp-aging-lbl" style="color: ${a.color}">${a.label}</div>
				<div class="opp-aging-val">${a.value}</div>
				<div class="opp-card-sub">${a.qty}</div>
				<div class="opp-aging-track"><div class="opp-aging-bar" style="width: ${a.w}; background: ${a.bar}"></div></div>
			</div>
		`).join('');

		// People Table Rows HTML (Real Representatives & Real Teams)
		const peopleHtml = v.people.map(u => `
			<tr class="opp-oi-link"${oppOi({ person: u.name, stages: OPP_WON, what: `${u.name} · won` }, { t: u.name, r: [['Target', u.target], ['Won', u.won, '#0f7a4a'], ['Committed', u.com || '₹0', '#f0b429'], ['% of target', u.pct]] })}>
				<td>
					<div class="opp-user-cell">
						<span class="opp-avatar-ini">${u.ini}</span>
						<span>
							<span style="font-weight: 600">${u.name}</span>
							<span class="opp-card-sub" style="display: block; font-size: 11px">${u.team}</span>
						</span>
					</div>
				</td>
				<td class="text-right" style="font-weight: 600">${u.target}</td>
				<td class="text-right" style="font-weight: 700; color: #0f7a4a">${u.won}</td>
				<td>
					<div class="opp-pct-cell">
						<div class="opp-pct-track"><div class="opp-pct-bar" style="width: ${u.pw}; background: ${u.pc}"></div></div>
						<span class="opp-pct-text">${u.pct}</span>
					</div>
				</td>
			</tr>
		`).join('');

		// Top committed deals (compact list)
		const dealsHtml = v.deals.map(d => `
			<div class="opp-deal-row">
				<div style="min-width: 0">
					<a href="/app/opp-list-v3/${d.id}" class="opp-deal-link" data-id="${d.id}">${d.id}</a>
					<div class="opp-card-sub opp-ellipsis">${d.cust} · <span style="color: #6a3fc1; font-weight: 600">${d.brand}</span></div>
				</div>
				<span class="opp-stage-tag">${d.stage}</span>
				<div style="text-align: right; white-space: nowrap">
					<div style="font-weight: 700">${d.amt}</div>
					<div class="opp-card-sub">${d.date}</div>
				</div>
			</div>
		`).join('');

		// Lost Reasons HTML (Real Lost Reasons)
		const lostHtml = v.lost.map(l => `
			<div class="opp-lost-item"${oppTip({ t: l.reason, r: [['Lost value', l.value, '#e6584f'], ['Opportunities', String(l.qty).replace(' opps', '')]] })}>
				<div class="opp-lost-info">
					<span>${l.reason}</span>
					<span><b>${l.value}</b> <span style="color: #5b6378">· ${l.qty}</span></span>
				</div>
				<div class="opp-lost-track"><div class="opp-lost-bar" style="width: ${l.w}"></div></div>
			</div>
		`).join('');

		// Activity HTML
		const activityHtml = v.activity.map(x => `
			<div class="opp-activity-card${x.link ? ' opp-act-link' : ''}"${x.link ? ` data-act="${frappe.utils.escape_html(JSON.stringify(x.link))}" ` : ''}${oppTip({ t: x.label, r: [['Value', `${x.value} ${x.of || ''}`.trim(), x.bar], ['Detail', x.note]] })}>
				<div class="opp-activity-lbl" style="color: ${x.color}">${x.label}</div>
				<div style="display: flex; align-items: baseline; gap: 6px">
					<span class="opp-activity-val">${x.value}</span>
					<span class="opp-card-sub">${x.of}</span>
				</div>
				<div class="opp-activity-track"><div class="opp-activity-bar" style="width: ${x.w}; background: ${x.bar}"></div></div>
				<div class="opp-card-sub">${x.note}</div>
			</div>
		`).join('');

		// Compose sections HTML
		const headerHtml = `
			<div class="opp-dash-title-group">
				<div class="opp-dash-breadcrumb">CRM  /  Opportunity Dashboard</div>
				<h1 class="opp-dash-title">Opportunity Dashboard</h1>
				<div class="opp-dash-subtitle">${v.subtitle}</div>
			</div>
			<div class="opp-dash-controls">
				<div class="opp-scope-group">
					${scopesHtml}
				</div>
				${v.isOpen ? `<div class="opp-backdrop"></div>` : ''}
				${filtersHtml}
				${v.anyFilter ? `
					<button class="opp-reset-all-btn">Clear filters</button>
				` : ''}
				<button class="opp-refresh-btn" aria-label="Refresh" title="Refresh Dashboard">
					${refreshSvg}
				</button>
			</div>
		`;

		const splitLegend = `
			<div class="opp-legend-row">
				<span class="opp-legend-item"><span class="opp-legend-box" style="background: #22b573"></span>Won</span>
				<span class="opp-legend-item"><span class="opp-legend-box" style="background: #f0b429"></span>Committed</span>
			</div>
		`;
		const emptyNote = txt => `<div style="padding: 24px 10px; font-size: 13px; color: #5b6378; text-align: center">${txt}</div>`;

		// Row 2: Sales funnel | Period breakdown
		const funnelPeriodHtml = `
			<div class="opp-card">
				<div class="opp-card-head">
					<h2 class="opp-card-title">Sales funnel by stage</h2>
					<span class="opp-card-sub">${v.funnelSub}</span>
				</div>
				<div class="opp-funnel">${funnelHtml}</div>
				<div class="opp-outcomes-grid">
					${outcomesHtml}
				</div>
			</div>
			${periodBreakdownHtml}
		`;

		// Row 3: Brand-wise split | Item group split
		const brandItemHtml = `
			<div class="opp-card">
				<div class="opp-card-head">
					<h2 class="opp-card-title">Brand-wise split</h2>
					<span class="opp-card-sub">${v.brandSub}</span>
				</div>
				${splitLegend}
				${brandsHtml || emptyNote('No brand activity for this period.')}
			</div>
			<div class="opp-card">
				<div class="opp-card-head">
					<h2 class="opp-card-title">Item group split</h2>
					<span class="opp-card-sub">${v.brandSub}</span>
				</div>
				${splitLegend}
				${itemGroupsHtml || emptyNote('No item group activity for this period.')}
			</div>
		`;

		const monthHtml = `
			<div class="opp-card" style="min-width: 0">
				<div class="opp-card-head">
					<h2 class="opp-card-title">Month-wise  ·  FY 2026-27</h2>
					<div class="opp-legend-row">
						<span class="opp-legend-item"><span class="opp-legend-box" style="background: #0f7a4a"></span>Closed won</span>
						<span class="opp-legend-item"><span class="opp-legend-box" style="background: #f0b429"></span>Committed</span>
						<span class="opp-legend-item"><span style="width: 14px; border-top: 2px dashed #d9682b"></span>${v.monthlyTargetText}</span>
					</div>
				</div>
				<div class="opp-chart-scroll">
					<div style="min-width: 520px">
						<div class="opp-chart-canvas">
							<div class="opp-chart-baseline"></div>
							${monthsBarsHtml}
						</div>
						<div class="opp-chart-labels">
							${monthsLabelsHtml}
						</div>
					</div>
				</div>
			</div>
		`;

		const agingHtmlCard = `
			<div class="opp-card">
				<div class="opp-card-head">
					<h2 class="opp-card-title">Opportunity aging</h2>
					<span class="opp-card-sub">Open, days since created</span>
				</div>
				<div class="opp-aging-grid">
					${agingHtml}
				</div>
				<div class="opp-aging-banner">${v.agingNote}</div>
			</div>
		`;

		const peopleTableHtml = `
			<div class="opp-card">
			<div class="opp-card-head">
				<div>
					<h2 class="opp-card-title">Sales person performance</h2>
					<div class="opp-card-sub" style="margin-top: 2px">${v.periodName}  ·  sorted by % of target</div>
				</div>
				<span class="opp-card-sub">${v.totalPeopleCount > 0 ? `Showing ${v.shownPeopleCount} of ${v.totalPeopleCount}` : ''}</span>
			</div>
			<div class="opp-table-scroll">
				<table class="opp-table" style="min-width: 460px">
					<thead>
						<tr>
							<th>Sales person</th>
							<th class="text-right">Target</th>
							<th class="text-right">Won</th>
							<th style="width: 160px">% of target</th>
						</tr>
					</thead>
					<tbody>
						${peopleHtml}
					</tbody>
				</table>
			</div>
			${v.totalPeopleCount > 5 ? `
				<div class="opp-people-footer">
					<div class="opp-people-footer-info">
						Showing <b style="color: #1c2333">${v.shownPeopleCount}</b> of <b style="color: #1c2333">${v.totalPeopleCount}</b> sales persons
					</div>
					<div style="display: flex; gap: 8px;">
						${v.canShowLess ? `
							<button class="opp-people-less-btn" title="Show 5 fewer sales persons">
								<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 15l-6-6-6 6"/></svg>
								Less (-5)
							</button>
						` : ''}
						${v.canLoadMore ? `
							<button class="opp-people-more-btn" title="Show 5 more sales persons">
								<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>
								Load More (+5)
							</button>
						` : ''}
					</div>
				</div>
			` : ''}
			</div>
		`;

		const dealsLostHtml = `
			<div class="opp-card">
				<div class="opp-card-head">
					<div>
						<h2 class="opp-card-title">Top committed deals</h2>
						<div class="opp-card-sub" style="margin-top: 2px">${v.dealsSub}</div>
					</div>
					${v.noDeals ? '' : `<a href="/app/opp-list-v3" class="opp-view-all-link">View all ${v.dealCount} in Opp List</a>`}
				</div>
				<div>
					${dealsHtml}
					${v.noDeals ? `
						<div style="padding: 18px 10px; font-size: 13px; color: #5b6378; text-align: center">No committed deals for this period.</div>
					` : ''}
				</div>
			</div>

			<div class="opp-card">
				<div class="opp-card-head">
					<h2 class="opp-card-title">Why deals were lost</h2>
					<span class="opp-card-sub">${v.lostSub}</span>
				</div>
				${lostHtml || '<div style="padding: 18px 10px; font-size: 13px; color: #5b6378; text-align: center">No lost opportunities for this period.</div>'}
			</div>
		`;

		const activityCardsHtml = `
			<div class="opp-card-head">
				<h2 class="opp-card-title">Activity  ·  ${v.periodName}</h2>
			</div>
			<div class="opp-activity-grid">
				${activityHtml}
			</div>
		`;

		// Ensure layout skeleton is in place from opportunity_dashboard.html
		if (!this.$root.find("#opp-header-slot").length) {
			this.$root.html(frappe.render_template("opportunity_dashboard", {}));
		}

		this.$root.find("#opp-header-slot").html(headerHtml);
		this.$root.find("#opp-row-month-perf").html(monthHtml + performanceSectionHtml);
		this.$root.find("#opp-row-funnel-period").html(funnelPeriodHtml);
		this.$root.find("#opp-row-brand-item").html(brandItemHtml);
		this.$root.find("#opp-row-people-aging").html(peopleTableHtml + agingHtmlCard);
		this.$root.find("#opp-row-deals-lost").html(dealsLostHtml);
		this.$root.find("#opp-activity-slot").html(activityCardsHtml);

		this.renderCustomRange();
		this.bindEvents();
	}

	openInsights(d) {
		const st = this.state;
		const periodText = st.period === 'Custom' && st.from_date ? `${st.from_date} to ${st.to_date}` : st.period;
		const scopeText = (this.serverData && this.serverData.scope_label) || st.scope;
		// Dashboard filters + the clicked item. Opp Insights resolves the rows on the server with
		// the dashboard's own rules, so the numbers match and only filters travel in the URL.
		const dash = {
			scope: st.scope,
			period: st.period,
			fiscal_year: st.fiscal_year,
			from_date: st.from_date,
			to_date: st.to_date,
			brands: st.brands || [],
			sps: st.sps || [],
			forecast: st.forecast || 'Include',
			from: d.from || null,
			to: d.to || null,
			stages: d.stages || [],
			brand: d.brand || null,
			item_group: d.item_group || null,
			opp_type: d.opp_type || null,
			person: d.person || null,
			created_from: d.created_from || null,
			range_from: (this.serverData && this.serverData.period_start) || null,
			range_to: (this.serverData && this.serverData.period_end) || null,
			scope_label: scopeText,
			created_to: d.created_to || null,
			open_only: d.open_only ? 1 : 0,
			no_dates: d.no_dates ? 1 : 0,
			age_min: d.age_min != null ? d.age_min : null,
			age_max: d.age_max != null ? d.age_max : null,
			label: `Dashboard · ${d.what || 'Selection'} · ${d.created_from ? `created ${d.created_from} to ${d.created_to}` : d.no_dates ? 'any date' : d.from ? `${d.from} to ${d.to}` : periodText} · ${scopeText}`
				+ ((st.brands || []).length ? ` · Brand: ${st.brands.join(', ')}` : '')
				+ ((st.sps || []).length ? ` · ${st.sps.join(', ')}` : '')
		};
		frappe.router.push_state(`/app/opp-insights?dash=${encodeURIComponent(JSON.stringify(dash))}`);
	}

	periodUnit() {
		const p = (this.state.period || '').toLowerCase();
		if (p.indexOf('week') >= 0) return 'week';
		if (p.indexOf('6 months') >= 0) return '6 months';
		if (p.indexOf('month') >= 0) return 'month';
		if (p.indexOf('quarter') >= 0) return 'quarter';
		if (p.indexOf('year') >= 0) return 'FY';
		return 'period';
	}

	// Target vs achieved card (Bottomline default, Topline toggle, New vs Renewal split)
	renderTargetCard(v) {
		const mode = this.state.perfMode === 'topline' ? 'topline' : 'bottomline';
		const periodLabel = this.state.period === 'Custom' ? 'Custom range' : this.state.period;
		const modeBtns = ['bottomline', 'topline'].map(m => `
			<button class="opp-tva-mode-btn ${m === mode ? 'active' : ''}" data-mode="${m}">${m === 'bottomline' ? 'Bottomline' : 'Topline'}</button>
		`).join('');

		const head = `
			<div class="opp-tva-head">
				<div>
					<h2 class="opp-card-title">Target vs achieved · ${periodLabel} · ${mode === 'bottomline' ? 'Bottomline' : 'Topline'}</h2>
					<div class="opp-card-sub" style="margin-top: 2px">${v.perf ? this.leftText(v.perf) : ''}</div>
				</div>
				<div class="opp-tva-mode">${modeBtns}</div>
			</div>
		`;
		if (!v.perf || !v.perf[mode]) {
			return `<div class="opp-card">${head}<div class="opp-card-sub">Loading...</div></div>`;
		}

		const d = v.perf[mode];
		const unit = this.periodUnit();
		const isThis = (this.state.period || '').indexOf('This') === 0;
		const scale = Math.max(d.target, d.won + d.com) || 1;
		const over = d.target > 0 && d.won + d.com > d.target;
		const comLabel = isThis && !v.perf.past ? `Committed (expected this ${unit})` : 'Committed (in period)';

		const mxr = Math.max(d.won_new + d.com_new, d.won_ren + d.com_ren) || 1;
		const typeRow = (label, cls, won, com, wonF, comF) => `
			<div class="opp-tva-type-row opp-oi-link"${oppOi({ opp_type: label, stages: OPP_WON.concat(OPP_COM), what: `${label} (won + committed)` }, { t: label === 'Renewal' ? 'Renewal (Renewal + Additional + Add-on + Upgrade)' : 'New', r: [['Won', wonF, '#0f7a4a'], ['Committed', comF, '#f0b429']] })}>
				<span class="opp-tva-type-pill ${cls}">${label}</span>
				<div class="opp-tva-mini-track">
					<div class="opp-oi-link opp-oi-seg"${oppOi({ opp_type: label, stages: OPP_WON, what: `${label} · won` }, { t: `${label} · Won`, r: [['Won', wonF, '#0f7a4a']] })} style="width: ${won / mxr * 100}%; background: #1d9e75"></div>
					<div class="opp-tva-stripe opp-oi-link opp-oi-seg"${oppOi({ opp_type: label, stages: OPP_COM, what: `${label} · committed` }, { t: `${label} · Committed`, r: [['Committed', comF, '#f0b429']] })} style="width: ${com / mxr * 100}%"></div>
				</div>
				<span class="opp-tva-type-val"><span class="opp-oi-link opp-oi-part"${oppOi({ opp_type: label, stages: OPP_WON, what: `${label} · won` }, { t: `${label} · Won`, r: [['Won', wonF, '#0f7a4a']] })}><b style="color: #0f7a4a">${wonF}</b> <span>won</span></span> · <span class="opp-oi-link opp-oi-part"${oppOi({ opp_type: label, stages: OPP_COM, what: `${label} · committed` }, { t: `${label} · Committed`, r: [['Committed', comF, '#f0b429']] })}><b style="color: #9a6400">${comF}</b> <span>committed</span></span></span>
			</div>
		`;

		return `
			<div class="opp-card">
				${head}
				<div class="opp-tva-stats">
					<div${oppTip({ t: 'Target', r: [['Target', d.target_f], ['Achieved', `${d.won_f} (${d.pct}%)`, '#1d9e75'], ['Gap', d.gap_f, '#c43d34']] })}><div class="opp-tva-lbl">Target</div><div class="opp-tva-val">${d.target_f}</div></div>
					<div class="opp-oi-link"${oppOi({ stages: OPP_WON, what: 'Achieved (closed won)' }, { t: 'Achieved (closed won)', r: [['Won', d.won_f, '#1d9e75'], ['New', d.won_new_f], ['Renewal', d.won_ren_f], ['% of target', `${d.pct}%`]] })}><div class="opp-tva-lbl">Achieved</div><div class="opp-tva-val" style="color: #0f7a4a">${d.won_f} <span style="font-size: 12px">(${d.pct}%)</span></div></div>
					<div${oppTip({ t: 'Gap to target', r: [['Target', d.target_f], ['Achieved', d.won_f, '#1d9e75'], ['Gap', d.gap_f, '#c43d34']] })}><div class="opp-tva-lbl">Gap</div><div class="opp-tva-val" style="color: #c43d34">${d.gap_f}</div></div>
					<div class="opp-oi-link"${oppOi({ stages: OPP_COM, what: 'Committed' }, { t: 'Committed', r: [['Committed', d.com_f, '#9a6400'], ['New', d.com_new_f], ['Renewal', d.com_ren_f]] })}><div class="opp-tva-lbl">Committed</div><div class="opp-tva-val" style="color: #9a6400">${d.com_f}</div></div>
				</div>
				<div style="position: relative">
					<div class="opp-tva-track"${oppTip({ t: 'Target vs achieved', r: [['Closed won', d.won_f, '#1d9e75'], ['Committed', d.com_f, '#f0b429'], ['Target', d.target_f], ['Gap', d.gap_f, '#c43d34']] })}>
						<div class="opp-oi-link opp-oi-seg"${oppOi({ stages: OPP_WON, what: 'Achieved (closed won)' }, { t: 'Closed won', r: [['Won', d.won_f, '#1d9e75']] })} style="width: ${d.won / scale * 100}%; background: #1d9e75"></div>
						<div class="opp-tva-stripe opp-oi-link opp-oi-seg"${oppOi({ stages: OPP_COM, what: 'Committed' }, { t: 'Committed', r: [['Committed', d.com_f, '#f0b429']] })} style="width: ${d.com / scale * 100}%"></div>
					</div>
					${over ? `<div class="opp-tva-marker" style="left: calc(${d.target / scale * 100}% - 1px)"></div>` : ''}
				</div>
				<div class="opp-legend-row">
					<span class="opp-legend-item"><span class="opp-legend-box" style="background: #1d9e75"></span>Closed won</span>
					<span class="opp-legend-item"><span class="opp-legend-box opp-tva-stripe"></span>${comLabel}</span>
					${over ? `<span class="opp-legend-item"><span style="height: 10px; border-left: 2px dashed #1c2333"></span>Target</span>` : ''}
				</div>
				<div class="opp-tva-types">
					<div class="opp-tva-types-head">
						<span>By type</span>
						<span>Share of achieved: <b style="color: #2557d6">New ${d.new_share}%</b> · <b style="color: #6a3fc1">Renewal ${d.won ? 100 - d.new_share : 0}%</b></span>
					</div>
					${typeRow('New', 'new', d.won_new, d.com_new, d.won_new_f, d.com_new_f)}
					${typeRow('Renewal', 'renewal', d.won_ren, d.com_ren, d.won_ren_f, d.com_ren_f)}
				</div>
				<div class="opp-tva-msg ${d.msg_ok ? 'ok' : 'warn'}">${d.msg}</div>
			</div>
		`;
	}

	leftText(perf) {
		const left = perf.left || '';
		return /days left$/.test(left) ? `${left} in the ${this.periodUnit()}` : left;
	}

	// Period breakdown: Day / Week / Month / Quarter buckets of the selected period, paged by group
	renderPeriodBreakdown(v) {
		const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
		const MF = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
		const DN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
		const fmtInr = (val) => {
			const a = Math.abs(val);
			if (a >= 1e7) return `₹${(val / 1e7).toFixed(2)} Cr`;
			if (a >= 1e5) return `₹${(val / 1e5).toFixed(2)} L`;
			if (a >= 1e3) return `₹${(val / 1e3).toFixed(1)} K`;
			if (a > 0) return `₹${Math.round(val).toLocaleString('en-IN')}`;
			return '₹0';
		};
		const shell = body => `
			<div class="opp-card">
				<div class="opp-card-head">
					<h2 class="opp-card-title">Period breakdown</h2>
				</div>
				${body}
			</div>
		`;
		if (!v.periodStart || !v.periodEnd) return shell('<div class="opp-card-sub">Loading...</div>');

		const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
		const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
		const add = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
		const fd = (d, y) => `${String(d.getDate()).padStart(2, '0')} ${MON[d.getMonth()]}${y ? ' ' + d.getFullYear() : ''}`;
		const qOf = m => m >= 3 ? Math.floor((m - 3) / 3) + 1 : 4;
		const start = pd(v.periodStart), end = pd(v.periodEnd), today = pd(v.today || iso(new Date()));
		const nDays = Math.round((end - start) / 864e5) + 1;
		const grans = nDays <= 10 ? ['day'] : nDays <= 45 ? ['week'] : nDays <= 100 ? ['week', 'month'] : ['week', 'month', 'quarter'];
		if (!grans.includes(this.state.pbGran)) { this.state.pbGran = grans[0]; this.state.pbGrp = null; }
		const g = this.state.pbGran;

		const sumRange = (s, e) => {
			let won = 0, com = 0;
			for (let d = new Date(s); d <= e; d = add(d, 1)) {
				const r = v.daily[iso(d)];
				if (r) { won += r[0]; com += r[1]; }
			}
			return { won, com };
		};
		const minD = (a, b) => (a < b ? a : b), maxD = (a, b) => (a > b ? a : b);

		const out = [];
		if (g === 'day') {
			for (let d = new Date(start); d <= end; d = add(d, 1)) {
				const chunk = Math.floor(Math.round((d - start) / 864e5) / 7);
				const cs = add(start, chunk * 7);
				out.push({ lab: DN[d.getDay()], rng: fd(d, 1), s: new Date(d), e: new Date(d), gk: chunk, gt: nDays <= 7 ? `${fd(start, 1)} – ${fd(end, 1)}` : `Week of ${fd(cs, 1)}` });
			}
		} else if (g === 'week') {
			let s = new Date(start), i = 1;
			while (s <= end) {
				const e = minD(add(s, 6), end);
				out.push({ lab: `Week ${i}`, rng: `${fd(s)} – ${fd(e)}`, s, e, gk: s.getFullYear() * 100 + s.getMonth(), gt: `${MF[s.getMonth()]} ${s.getFullYear()}` });
				s = add(e, 1); i++;
			}
		} else if (g === 'month') {
			let d = new Date(start.getFullYear(), start.getMonth(), 1);
			while (d <= end) {
				const ms = maxD(d, start), me = minD(new Date(d.getFullYear(), d.getMonth() + 1, 0), end);
				const q = qOf(d.getMonth()), fy = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
				out.push({ lab: MF[d.getMonth()], rng: `${MON[d.getMonth()]} ${d.getFullYear()}`, s: ms, e: me, gk: fy * 10 + q, gt: `Q${q} · FY ${fy}-${String(fy + 1).slice(2)}` });
				d = new Date(d.getFullYear(), d.getMonth() + 1, 1);
			}
		} else {
			let d = new Date(start.getFullYear(), start.getMonth() - ((start.getMonth() + 9) % 3), 1);
			while (d <= end) {
				const qe = new Date(d.getFullYear(), d.getMonth() + 3, 0);
				out.push({ lab: `Q${qOf(d.getMonth())}`, rng: `${MON[d.getMonth()]} – ${MON[qe.getMonth()]} ${qe.getFullYear()}`, s: maxD(d, start), e: minD(qe, end), gk: 0, gt: `${fd(start, 1)} – ${fd(end, 1)}` });
				d = new Date(d.getFullYear(), d.getMonth() + 3, 1);
			}
		}
		out.forEach(b => {
			Object.assign(b, sumRange(b.s, b.e));
			b.st = b.e < today ? 0 : b.s > today ? 2 : 1;
		});

		const groups = [];
		out.forEach(b => {
			let grp = groups.find(x => x.k === b.gk);
			if (!grp) { grp = { k: b.gk, t: b.gt, it: [] }; groups.push(grp); }
			grp.it.push(b);
		});
		groups.forEach(grp => {
			grp.won = grp.it.reduce((t, x) => t + x.won, 0);
			grp.com = grp.it.reduce((t, x) => t + x.com, 0);
			grp.st = grp.it.some(x => x.st === 1) ? 1 : grp.it.every(x => x.st === 0) ? 0 : 2;
		});
		if (this.state.pbGrp == null || this.state.pbGrp >= groups.length) {
			const c = groups.findIndex(x => x.st === 1);
			this.state.pbGrp = c < 0 ? 0 : c;
		}
		const gi = this.state.pbGrp, grp = groups[gi], many = groups.length > 1;
		const totWon = out.reduce((t, x) => t + x.won, 0), totCom = out.reduce((t, x) => t + x.com, 0);
		const GN = { day: 'Day', week: 'Week', month: 'Month', quarter: 'Quarter' };
		const GP = { day: 'days', week: 'weeks', month: 'months', quarter: 'quarters' };
		const ST = [['Closed', 'closed'], ['Current', 'current'], ['Upcoming', 'upcoming']];

		const card = b => `
			<div class="opp-pb-card opp-oi-link ${ST[b.st][1]}"${oppOi({ from: iso(b.s), to: iso(b.e), stages: OPP_WON.concat(OPP_COM), what: `${b.lab} · ${b.rng} (won + committed)` }, { t: `${b.lab} · ${b.rng}`, r: [['Won', fmtInr(b.won), '#0f7a4a'], ['Committed', fmtInr(b.com), '#f0b429'], ['Total', fmtInr(b.won + b.com)]] })}>
				<div class="opp-pb-card-top"></div>
				<div class="opp-pb-card-body">
					<div class="opp-pb-card-head">
						<b>${b.lab}</b>
						<span class="opp-pb-pill ${ST[b.st][1]}">${ST[b.st][0]}</span>
					</div>
					<div class="opp-pb-rng">${b.rng}</div>
					<div class="opp-pb-vals">
						<div class="opp-oi-link opp-oi-part"${oppOi({ from: iso(b.s), to: iso(b.e), stages: OPP_WON, what: `${b.lab} · ${b.rng} · won` }, { t: `${b.lab} · ${b.rng} · Won`, r: [['Won', fmtInr(b.won), '#0f7a4a']] })}><div class="opp-pb-lbl">Won</div><div class="opp-pb-val" style="color: #0f7a4a">${fmtInr(b.won)}</div></div>
						<div class="opp-oi-link opp-oi-part"${oppOi({ from: iso(b.s), to: iso(b.e), stages: OPP_COM, what: `${b.lab} · ${b.rng} · committed` }, { t: `${b.lab} · ${b.rng} · Committed`, r: [['Committed', fmtInr(b.com), '#f0b429']] })}><div class="opp-pb-lbl">Committed</div><div class="opp-pb-val" style="color: #9a6400">${fmtInr(b.com)}</div></div>
					</div>
				</div>
			</div>
		`;

		return `
			<div class="opp-card">
				<div class="opp-card-head" style="align-items: center">
					<h2 class="opp-card-title">Period breakdown</h2>
					<div class="opp-pb-grans">
						${grans.map(x => `<button class="opp-pb-gran-btn ${x === g ? 'active' : ''}" data-gran="${x}">${GN[x]}</button>`).join('')}
					</div>
				</div>
				<div class="opp-card-sub">${this.state.period === 'Custom' ? 'Custom range' : this.state.period} · ${out.length} ${GP[g]} · <b style="color: #0f7a4a">Won ${fmtInr(totWon)}</b> · <b style="color: #9a6400">Committed ${fmtInr(totCom)}</b></div>
				<div class="opp-pb-pager">
					${many ? `<button class="opp-pb-nav" data-dir="-1" ${gi === 0 ? 'disabled' : ''} aria-label="Previous">&#8249;</button>` : '<span></span>'}
					<div style="text-align: center">
						<div style="font-weight: 700">${grp.t} ${grp.st === 1 && many ? '<span class="opp-pb-pill current">Current</span>' : ''}</div>
						<div style="font-size: 12px"><span style="color: #0f7a4a">Won ${fmtInr(grp.won)}</span> · <span style="color: #9a6400">Committed ${fmtInr(grp.com)}</span></div>
					</div>
					${many ? `<button class="opp-pb-nav" data-dir="1" ${gi === groups.length - 1 ? 'disabled' : ''} aria-label="Next">&#8250;</button>` : '<span></span>'}
				</div>
				${many ? `<div class="opp-pb-dots">${groups.map((x, i) => `<span class="opp-pb-dot ${i === gi ? 'active' : ''} ${x.st === 1 ? 'cur' : ''}" data-idx="${i}" title="${x.t}"></span>`).join('')}</div>` : ''}
				<div class="opp-pb-grid">${grp.it.map(card).join('')}</div>
			</div>
		`;
	}

	// Standard Frappe DateRange control shown beside Period when "Custom" is selected
	renderCustomRange() {
		const me = this;
		const $wrap = this.$root.find(".opp-custom-range-wrap");
		if (!$wrap.length) return;

		const ctrl = frappe.ui.form.make_control({
			df: {
				fieldtype: "DateRange",
				fieldname: "opp_custom_range",
				placeholder: __("Start date to End date"),
				change: () => {
					const v = ctrl.get_value();
					if (!v || v.length !== 2 || !v[0] || !v[1]) return;
					if (v[0] === me.state.from_date && v[1] === me.state.to_date) return;
					me.state.from_date = v[0];
					me.state.to_date = v[1];
					me.renderDashboard();
					me.fetchData();
				}
			},
			parent: $wrap,
			only_input: true,
			render_input: true
		});

		if (this.state.from_date && this.state.to_date) {
			ctrl.set_input(this.state.from_date, this.state.to_date);
		} else {
			setTimeout(() => ctrl.$input && ctrl.$input.focus(), 50);
		}
	}

	bindEvents() {
		const me = this;
		const $root = this.$root;

		// Focus on search input if dropdown is open and searchable
		if (this.state.open) {
			const $input = $root.find(`.opp-filter-search[data-filter="${this.state.open}"]`);
			if ($input.length) {
				$input.focus();
				const len = $input.val().length;
				$input[0].setSelectionRange(len, len);
			}
		}

		// Scope switch
		$root.off("click", ".opp-scope-btn").on("click", ".opp-scope-btn", function (e) {
			e.preventDefault();
			const scope = $(this).data("scope");
			me.state.scope = scope;
			me.state.sps = [];
			me.state.peopleLimit = 5;
			me.state.open = null;
			me.state.q = '';
			me.renderDashboard();
			me.fetchData();
		});

		// Filter button toggle
		$root.off("click", ".opp-filter-btn").on("click", ".opp-filter-btn", function (e) {
			e.preventDefault();
			const filterKey = $(this).data("filter");
			if (me.state.open === filterKey) {
				// Close dropdown without applying unconfirmed changes
				if (me.preFilterState) {
					me.state.brands = [...me.preFilterState.brands];
					me.state.sps = [...me.preFilterState.sps];
					me.preFilterState = null;
				}
				me.state.open = null;
				me.state.q = '';
			} else {
				// Open dropdown: save snapshot of current filter state
				me.preFilterState = {
					brands: [...me.state.brands],
					sps: [...me.state.sps]
				};
				me.state.open = filterKey;
				me.state.q = '';
			}
			me.renderDashboard();
		});

		// Filter search input
		$root.off("input", ".opp-filter-search").on("input", ".opp-filter-search", function (e) {
			const q = $(this).val();
			me.state.q = q;
			me.renderDashboard();
		});

		// Filter option selection
		$root.off("click", ".opp-filter-option").on("click", ".opp-filter-option", function (e) {
			e.preventDefault();
			const filterKey = $(this).data("filter");
			const val = String($(this).data("val"));

			if (filterKey === 'period') {
				if (val === 'Custom') {
					// Show Start/End date picker beside Period; data loads once both dates are picked
					me.state.period = 'Custom';
					me.state.open = null;
					me.state.q = '';
					me.preFilterState = null;
					me.renderDashboard();
					return;
				}
				me.state.period = val;
				me.state.from_date = me.state.to_date = null;
				me.state.open = null;
				me.state.q = '';
				me.preFilterState = null;
				me.renderDashboard();
				me.fetchData();
			} else if (filterKey === 'forecast') {
				me.state.forecast = val;
				me.state.open = null;
				me.state.q = '';
				me.preFilterState = null;
				me.renderDashboard();
				me.fetchData();
			} else if (filterKey === 'brand') {
				const idx = me.state.brands.indexOf(val);
				if (idx >= 0) {
					me.state.brands.splice(idx, 1);
				} else {
					me.state.brands.push(val);
				}
				me.renderDashboard();
				// Do NOT refresh data until user clicks OK
			} else if (filterKey === 'sp') {
				const idx = me.state.sps.indexOf(val);
				if (idx >= 0) {
					me.state.sps.splice(idx, 1);
				} else {
					me.state.sps.push(val);
				}
				me.renderDashboard();
				// Do NOT refresh data until user clicks OK
			}
		});

		// Clear specific multi filter inside open dropdown
		$root.off("click", ".opp-clear-filter-btn").on("click", ".opp-clear-filter-btn", function (e) {
			e.preventDefault();
			const filterKey = $(this).data("filter");
			if (filterKey === 'brand') {
				me.state.brands = [];
				me.state.q = '';
				me.renderDashboard();
			} else if (filterKey === 'sp') {
				me.state.sps = [];
				me.state.q = '';
				me.renderDashboard();
			}
		});

		// OK button: commit selection and refresh dashboard data
		$root.off("click", ".opp-close-all-btn").on("click", ".opp-close-all-btn", function (e) {
			e.preventDefault();
			me.state.open = null;
			me.state.q = '';
			me.preFilterState = null;
			me.renderDashboard();
			me.fetchData();
		});

		// Clicking outside / backdrop / dropdown side: close dropdown WITHOUT refreshing page
		$root.off("click", ".opp-backdrop").on("click", ".opp-backdrop", function (e) {
			e.preventDefault();
			if (me.preFilterState) {
				me.state.brands = [...me.preFilterState.brands];
				me.state.sps = [...me.preFilterState.sps];
				me.preFilterState = null;
			}
			me.state.open = null;
			me.state.q = '';
			me.renderDashboard();
			// Absolutely NO me.fetchData()! Does not refresh page!
		});

		// Master Reset / Clear filters
		$root.off("click", ".opp-reset-all-btn").on("click", ".opp-reset-all-btn", function (e) {
			e.preventDefault();
			const defaultScope = (me.metaData && me.metaData.default_scope) 
				? me.metaData.default_scope 
				: ((me.metaData && me.metaData.can_view_org) ? 'org' : 'team');
			me.state.scope = defaultScope;
			me.state.period = 'This Month';
			me.state.forecast = 'Include';
			me.state.from_date = null;
			me.state.to_date = null;
			me.state.brands = [];
			me.state.sps = [];
			me.state.peopleLimit = 5;
			me.state.open = null;
			me.state.q = '';
			me.renderDashboard();
			me.fetchData();
		});

		// Load more sales persons (+5)
		$root.off("click", ".opp-people-more-btn").on("click", ".opp-people-more-btn", function (e) {
			e.preventDefault();
			me.state.peopleLimit = (me.state.peopleLimit || 5) + 5;
			me.renderDashboard();
		});

		// Show less sales persons (-5)
		$root.off("click", ".opp-people-less-btn").on("click", ".opp-people-less-btn", function (e) {
			e.preventDefault();
			me.state.peopleLimit = Math.max(5, (me.state.peopleLimit || 5) - 5);
			me.renderDashboard();
		});

		// Target vs achieved: Bottomline / Topline switch (no refetch)
		$root.off("click", ".opp-tva-mode-btn").on("click", ".opp-tva-mode-btn", function (e) {
			e.preventDefault();
			me.state.perfMode = $(this).data("mode");
			me.renderDashboard();
		});

		// Period breakdown: granularity, pager arrows and dots (no refetch)
		$root.off("click", ".opp-pb-gran-btn").on("click", ".opp-pb-gran-btn", function (e) {
			e.preventDefault();
			me.state.pbGran = $(this).data("gran");
			me.state.pbGrp = null;
			me.renderDashboard();
		});
		$root.off("click", ".opp-pb-nav").on("click", ".opp-pb-nav", function (e) {
			e.preventDefault();
			me.state.pbGrp = Math.max(0, (me.state.pbGrp || 0) + Number($(this).data("dir")));
			me.renderDashboard();
		});
		$root.off("click", ".opp-pb-dot").on("click", ".opp-pb-dot", function (e) {
			e.preventDefault();
			me.state.pbGrp = Number($(this).data("idx"));
			me.renderDashboard();
		});

		// Refresh button
		$root.off("click", ".opp-refresh-btn").on("click", ".opp-refresh-btn", function (e) {
			e.preventDefault();
			me.fetchData(true);
		});

		// Opportunity link click -> navigate to custom page opp-list-v3 with deal ID
		$root.off("click", ".opp-deal-link").on("click", ".opp-deal-link", function (e) {
			e.preventDefault();
			const id = $(this).data("id");
			frappe.set_route("opp-list-v3", id);
		});

		// View all in Opp List -> open opp-list-v3 with the dashboard filters (?dash={...});
		// opp-list-v3 rebuilds the same committed-deals list on the server, so any number of deals works
		// Chart / KPI / funnel click-through to opp-insights with the dashboard filters applied
		$root.off("click", ".opp-oi-link").on("click", ".opp-oi-link", function (e) {
			e.preventDefault();
			e.stopPropagation();
			let d = {};
			try { d = JSON.parse($(this).attr('data-oi') || '{}'); } catch (err) { d = {}; }
			me.openInsights(d);
		});

		// Activity cards → their own list page (calls, appointments, customers, tasks) or opp-insights
		$root.off("click", ".opp-act-link").on("click", ".opp-act-link", function (e) {
			e.preventDefault();
			let link = {};
			try { link = JSON.parse($(this).attr('data-act') || '{}'); } catch (err) { link = {}; }
			if (link.insights) {
				me.openInsights(link.insights);
			} else if (link.page) {
				const params = new URLSearchParams();
				if (link.status) params.set('status', link.status);
				if (link.filters && link.filters.length) params.set('filters', JSON.stringify(link.filters));
				frappe.router.push_state(`/app/${link.page}?${params.toString()}`);
			}
		});

		// Hover tooltip with the values behind each bar / card (one shared box on <body>)
		const esc = frappe.utils.escape_html;
		const tipBox = () => {
			let el = document.getElementById('opp-dash-tip');
			if (!el) {
				el = document.createElement('div');
				el.id = 'opp-dash-tip';
				el.className = 'opp-dash-tip';
				document.body.appendChild(el);
			}
			return el;
		};
		const placeTip = (el, e) => {
			const pad = 14, w = el.offsetWidth, h = el.offsetHeight;
			let x = e.clientX + pad, y = e.clientY + pad;
			if (x + w > window.innerWidth - 8) x = e.clientX - w - pad;
			if (y + h > window.innerHeight - 8) y = e.clientY - h - pad;
			el.style.left = `${Math.max(8, x)}px`;
			el.style.top = `${Math.max(8, y)}px`;
		};
		let tipEl = null;
		const showTip = (node, e) => {
			let tip = null;
			try { tip = JSON.parse(node.getAttribute('data-tip') || 'null'); } catch (err) { tip = null; }
			const el = tipBox();
			if (!tip) { el.style.display = 'none'; return; }
			const rows = (tip.r || []).filter(r => r && r[1] !== undefined && r[1] !== null && r[1] !== '').map(r => `
				<div class="opp-dash-tip-row">
					<span>${r[2] ? `<i style="background: ${esc(r[2])}"></i>` : ''}${esc(String(r[0]))}</span>
					<b>${esc(String(r[1]))}</b>
				</div>`).join('');
			el.innerHTML = (tip.t ? `<div class="opp-dash-tip-title">${esc(String(tip.t))}</div>` : '') + rows;
			el.style.display = 'block';
		};
		const hideTip = () => { tipEl = null; const el = document.getElementById('opp-dash-tip'); if (el) el.style.display = 'none'; };
		$root.off(".oppTip")
			.on("mousemove.oppTip", function (e) {
				const node = e.target && e.target.closest ? e.target.closest('[data-tip]') : null;
				if (!node || !$root[0].contains(node)) { if (tipEl) hideTip(); return; }
				if (node !== tipEl) { tipEl = node; showTip(node, e); }
				const el = document.getElementById('opp-dash-tip');
				if (el && el.style.display === 'block') placeTip(el, e);
			})
			.on("mouseleave.oppTip mousedown.oppTip", hideTip);

		$root.off("click", ".opp-view-all-link").on("click", ".opp-view-all-link", function (e) {
			e.preventDefault();
			const st = me.state;
			// Open Opp List with its own filter fields filled (Owner + advanced filters), same rule as the card
			const sd = me.serverData || {};
			const owners = (sd.active_people || []).map(p => p.user).filter(Boolean);
			const advRows = [
				["Opportunity", "sales_stage", "in", ["Order Committed", "Negotiation", "Proposal", "Initial Analysis", "Prospecting"]],
				["Opportunity", "expected_closing", "between", [sd.period_start, sd.period_end]]
			];
			const fc = st.forecast || 'Include';
			if (fc !== 'All') advRows.push(["Opportunity Item", "forecast", "=", fc]);
			if ((st.brands || []).length) advRows.push(["Opportunity Item", "brand", "in", st.brands]);
			const qs = new URLSearchParams();
			if (owners.length) qs.set("owner", owners.join(","));
			qs.set("filters", JSON.stringify(advRows));
			frappe.router.push_state(`/app/opp-list-v3?${qs.toString()}`);
		});
	}
}
