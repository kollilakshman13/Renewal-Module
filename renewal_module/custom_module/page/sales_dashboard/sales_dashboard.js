frappe.pages['sales-dashboard'].on_page_load = function (wrapper) {
	new SalesDashboardPage(wrapper);
};

frappe.pages['sales-dashboard'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "sales-dashboard");
	ensureSalesDashboardAssets();

	const ensureSupportLayoutLoaded = (cb) => {
		if (typeof loadSupportLayout === "function") return cb();
		frappe.require(["/assets/renewal_module/js/issue_themes/support_layout2.js"], () => {
			setTimeout(cb, 10);
		});
		frappe.require(["/assets/renewal_module/css/issue_themes/support_theme2.css"]);
	};

	ensureSupportLayoutLoaded(() => {
		loadSupportLayout(pageWrapper, () => {
			if (!frappe.sales_dashboard_page || frappe.sales_dashboard_page.wrapper !== pageWrapper) {
				frappe.sales_dashboard_page = new SalesDashboardPage(pageWrapper);
			}
			frappe.sales_dashboard_page.render();
		});
	});
};

function ensureSalesDashboardAssets() {
	if (!document.querySelector('link[data-sales-dashboard-tabler-icons="1"]')) {
		const tabler = document.createElement("link");
		tabler.rel = "stylesheet";
		tabler.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css";
		tabler.setAttribute("data-sales-dashboard-tabler-icons", "1");
		document.head.appendChild(tabler);
	}

	// if (!document.querySelector('link[data-sales-dashboard-css="1"]')) {
	// 	const dashboardCss = document.createElement("link");
	// 	dashboardCss.rel = "stylesheet";
	// 	dashboardCss.href = "/assets/renewal_module/css/sales_dashboard.css";
	// 	dashboardCss.setAttribute("data-sales-dashboard-css", "1");
	// 	document.head.appendChild(dashboardCss);
	// }
}

class SalesDashboardPage {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: "",
			single_column: true,
		});
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) {
				setTimeout(waitForContent, 50);
				return;
			}




			$content.empty().append(frappe.render_template("sales_dashboard", {}));
			this.$content = $content;
			initSalesDashboard($content[0]);
			this.setActiveSidebar();
		};
		waitForContent();
	}

	setActiveSidebar() {
		const route = frappe.get_route();
		const baseRoute = route[0]; // "cof-list"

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
}






/* ===================== Layout & Interactions ===================== */
function initSalesDashboard(root) {
	if (!root) return;

	let currentPeriod = 'weekly';
	let refreshPending = 0;
	const filters = { brand: [], salesperson: [], from_date: null, to_date: null, timespan: 'this month' };

	function buildOppInsightsUrl(extraParams) {
		const params = new URLSearchParams();
		params.set('based_on', 'expected');

		if (filters.timespan) {
			params.set('timespan', filters.timespan);
		} else if (filters.from_date && filters.to_date) {
			params.set('custom_from', filters.from_date);
			params.set('custom_to', filters.to_date);
		}

		if (filters.brand && filters.brand.length) {
			params.set('brand', filters.brand.join(','));
		}
		if (filters.salesperson && filters.salesperson.length) {
			params.set('sales_person', filters.salesperson.join(','));
		}
		if (filters.item_group && filters.item_group.length) {
			params.set('item_group', filters.item_group.join(','));
		}

		Object.entries(extraParams || {}).forEach(([key, value]) => {
			if (value) params.set(key, value);
		});

		return `/app/opp-insights?${params.toString()}`;
	}

	function openOppInsights(extraParams) {
		window.open(buildOppInsightsUrl(extraParams), '_blank');
	}

	const FUNNEL_COLORS = [
		'#3563ed', '#5b52e0', '#7147cf', '#4585c5',
		'#309cb6', '#23a88c', '#1bb375'
	];

	function formatINR(n) {
		if (n === null || n === undefined) return '—';
		return '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 });
	}
	function formatINRShort(n) {
		if (n === null || n === undefined) return '—';
		const num = Number(n);
		const abs = Math.abs(num);
		if (abs >= 1_00_00_000) return '₹' + (num / 1_00_00_000).toFixed(2) + 'Cr';
		if (abs >= 1_00_000) return '₹' + (num / 1_00_000).toFixed(2) + 'L';
		if (abs >= 1_000) return '₹' + (num / 1_000).toFixed(1) + 'K';
		return '₹' + num.toLocaleString('en-IN', { maximumFractionDigits: 0 });
	}

	function renderChangeBadge(selector, changeValue, suffix) {
		const el = root.querySelector(selector);
		if (!el) return;

		if (changeValue === null || changeValue === undefined) {
			el.className = 'sd-kpi-badge';
			el.innerHTML = '<span style="color: var(--sd-sub); font-weight: 700;">— vs Last Period</span>';
			return;
		}

		const isUp = changeValue >= 0;
		el.className = `sd-kpi-badge ${isUp ? 'sd-badge-up' : 'sd-badge-down'}`;
		const icon = isUp ? 'ti-caret-up-filled' : 'ti-caret-down-filled';
		const displayValue = Math.abs(changeValue);
		el.innerHTML = `<i class="ti ${icon}"></i> ${displayValue}${suffix} vs Last Period`;
	}

	function setKpi(key, valueText, metaText) {
		const card = root.querySelector(`[data-kpi="${key}"]`);
		if (!card) return;
		const value = card.querySelector('.sd-kpi-value');
		if (value) value.textContent = valueText;
		if (metaText !== undefined) {
			const quantity = card.querySelector('.sd-kpi-qty');
			if (quantity) quantity.textContent = metaText;
		}
	}

	function requestFinished(success) {
		if (!success) {
			setText('#sd-refresh-status', 'Refresh failed');
			root.querySelector('#sd-refresh-status')?.classList.remove('is-loading');
			return;
		}
		refreshPending -= 1;
		if (refreshPending <= 0) {
			setText('#sd-refresh-status', `Updated ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
			root.querySelector('#sd-refresh-status')?.classList.remove('is-loading');
		}
	}


	const BRAND_COLORS = [
		'var(--sd-green)', 'var(--sd-indigo)', 'var(--sd-amber)',
		'#8b5cf6', '#20c997', '#e6584f', '#5b52e0', '#3563ed'
	];

	function fetchWonByBrand(done) {
		frappe.call({
			method: "renewal_module.custom_module.page.sales_dashboard.sales_dashboard.get_won_by_brand",
			args: { scope: "organization", filters: JSON.stringify(filters) },
			callback: function (r) {
				const data = r.message;
				if (!data) return done(false);
				setText('.sd-bws-won-val', formatINR(data.total));
				renderBrandBars('sd-won-brand-bars', data.brands || [], 'var(--sd-green)', 'Closed Won');
				done(true);
			},
			error: () => done(false)
		});
	}

	function fetchCommittedByBrand(done) {
		frappe.call({
			method: "renewal_module.custom_module.page.sales_dashboard.sales_dashboard.get_committed_by_brand",
			args: { scope: "organization", filters: JSON.stringify(filters) },
			callback: function (r) {
				const data = r.message;
				if (!data) return done(false);
				setText('.sd-bws-committed-val', formatINR(data.total));
				renderBrandBars('sd-committed-brand-bars', data.brands || [], 'var(--sd-amber)', 'Order Committed');
				done(true);
			},
			error: () => done(false)
		});
	}

	function fetchNextPeriodCommittedByBrand(done) {
		frappe.call({
			method: "renewal_module.custom_module.page.sales_dashboard.sales_dashboard.get_next_period_committed_by_brand",
			args: { scope: "organization", filters: JSON.stringify(filters) },
			callback: function (r) {
				const data = r.message;
				if (!data) return done(false);
				renderBrandBars('sd-nextmonth-brand-bars', data.brands || [], 'var(--sd-indigo)', NEXT_PERIOD_SALES_STAGES);
				done(true);
			},
			error: () => done(false)
		});
	}

	function renderBrandBars(containerId, brands, barColor, stageFilter) {
		const container = root.querySelector(`#${containerId}`);
		if (!container) return;

		container.innerHTML = '';

		if (!brands.length) {
			container.innerHTML = '<div class="sd-panel-note" style="margin:0;">No data</div>';
			return;
		}

		const MAX_BAR_HEIGHT_PX = 60;
		const maxAmount = Math.max(...brands.map(b => b.amount), 1);

		brands.forEach(b => {
			const heightPx = Math.max(Math.round((b.amount / maxAmount) * MAX_BAR_HEIGHT_PX), 3);

			const col = document.createElement('div');
			col.className = 'sd-brand-bar-col sd-panel-clickable';
			col.title = `${b.brand}: ${formatINR(b.amount)}`;
			col.dataset.brand = b.brand;
			col.innerHTML = `
            <span class="sd-brand-bar-val">${formatINR(b.amount)}</span>
            <div class="sd-brand-bar-fill" style="height: ${heightPx}px; background: ${barColor};"></div>
            <span class="sd-brand-bar-name">${b.brand}</span>
        `;
			container.appendChild(col);
		});

		container.dataset.stageFilter = stageFilter;
	}



	function renderTopCustomers(customers) {
		const body = root.querySelector('#sd-top-customers-body');
		if (!body) return;

		if (!customers.length) {
			body.innerHTML = '<tr><td colspan="6" class="sd-panel-note">No revenue data for this period</td></tr>';
			return;
		}

		body.innerHTML = customers.map((c, i) => {
			const growthBadge = c.growth_pct === null
				? '<span class="sd-kpi-badge">—</span>'
				: c.growth_pct >= 0
					? `<span class="sd-kpi-badge sd-badge-up"><i class="ti ti-caret-up-filled"></i> ${c.growth_pct}%</span>`
					: `<span class="sd-kpi-badge sd-badge-down"><i class="ti ti-caret-down-filled"></i> ${Math.abs(c.growth_pct)}%</span>`;

			return `
            <tr>
                <td><span class="sd-rank-badge">${i + 1}</span></td>
                <td class="sd-td-bold">${frappe.utils.escape_html(c.customer)}</td>
                <td>${formatINR(c.revenue)}</td>
                <td>${c.orders}</td>
                <td>${c.last_order}</td>
                <td>${growthBadge}</td>
            </tr>`;
		}).join('');
	}

	function fetchTopCustomers(done) {
		frappe.call({
			method: "renewal_module.custom_module.page.sales_dashboard.sales_dashboard.get_top_revenue_customers",
			args: { scope: "organization", period: currentPeriod, filters: JSON.stringify(filters) },
			callback: function (r) {
				const data = r.message;
				if (!data) return done(false);
				renderTopCustomers(data.customers || []);
				done(true);
			},
			error: () => done(false)
		});
	}


	function renderSalespersonPerformance(salespersons) {
		const body = root.querySelector('#sd-salesperson-body');
		if (!body) return;

		if (!salespersons.length) {
			body.innerHTML = '<tr><td colspan="5" class="sd-panel-note">No sales person data</td></tr>';
			return;
		}

		const initials = (name) => name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

		body.innerHTML = salespersons.map(sp => `
        <tr class="sd-panel-clickable" data-sales-person="${frappe.utils.escape_html(sp.sales_person)}">
            <td class="sd-sp-user">
                <span class="sd-sp-avatar">${initials(sp.sales_person)}</span>
                <span>${frappe.utils.escape_html(sp.sales_person)}</span>
            </td>
            <td>${sp.open_opps}</td>
            <td>${formatINR(sp.won_amount)}</td>
            <td>${formatINR(sp.commit_amount)}</td>
            <td class="sd-td-bold">${sp.win_rate !== null ? sp.win_rate + '%' : '—'}</td>
        </tr>
    `).join('');
	}

	function fetchSalespersonPerformance(done) {
		frappe.call({
			method: "renewal_module.custom_module.page.sales_dashboard.sales_dashboard.get_salesperson_performance",
			args: { scope: "organization", period: currentPeriod, filters: JSON.stringify(filters) },
			callback: function (r) {
				const data = r.message;
				if (!data) return done(false);
				renderSalespersonPerformance(data.salespersons || []);
				done(true);
			},
			error: () => done(false)
		});
	}

	root.querySelector('#sd-salesperson-body')?.addEventListener('click', (event) => {
		const row = event.target.closest('[data-sales-person]');
		if (!row) return;
		openOppInsights({ sales_person: row.dataset.salesPerson });
	});




	const RENEWAL_STATUS_COLORS = {
		got_order: 'var(--sd-green)',
		active: 'var(--sd-indigo)',
		draft: 'var(--sd-amber)',
		lost: 'var(--sd-red)',
	};
	const RENEWAL_STATUS_LABELS = {
		got_order: 'Got Order (Renewed/Cofed)',
		active: 'Active',
		draft: 'Draft',
		lost: 'Lost',
	};

	function renderRenewalStatusDonut(breakdown, total) {
		const svg = root.querySelector('#sd-renewal-status-donut');
		const legend = root.querySelector('#sd-renewal-status-legend');
		if (!svg || !legend) return;

		svg.querySelectorAll('circle.sd-renewal-segment').forEach(el => el.remove());
		legend.innerHTML = '';

		if (!total) {
			legend.innerHTML = '<div class="sd-status-count-item">No renewals due this period</div>';
			return;
		}

		const r = 60;
		const circumference = 2 * Math.PI * r;
		let cumulative = 0;

		['got_order', 'active', 'draft', 'lost'].forEach(key => {
			const item = breakdown[key] || { count: 0, pct: 0 };
			const color = RENEWAL_STATUS_COLORS[key];
			const fraction = item.count / total;
			const arcLength = fraction * circumference;

			const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
			circle.setAttribute('cx', '80');
			circle.setAttribute('cy', '80');
			circle.setAttribute('r', String(r));
			circle.setAttribute('fill', 'none');
			circle.setAttribute('stroke-width', '20');
			circle.setAttribute('class', 'sd-renewal-segment');
			circle.style.stroke = color;
			circle.setAttribute('stroke-dasharray', `${arcLength} ${circumference - arcLength}`);
			circle.setAttribute('stroke-dashoffset', String(-cumulative));
			circle.setAttribute('transform', 'rotate(-90 80 80)');
			svg.appendChild(circle);

			cumulative += arcLength;

			const row = document.createElement('div');
			row.className = 'sd-status-count-item';
			row.innerHTML = `<span class="sd-sc-dot" style="background:${color}"></span> ${RENEWAL_STATUS_LABELS[key]} <b>${item.count}</b> (${item.pct}%)`;
			legend.appendChild(row);
		});
	}

	function fetchRenewalHealth(done) {
		frappe.call({
			method: "renewal_module.custom_module.page.sales_dashboard.sales_dashboard.get_renewal_health",
			args: { scope: "organization", period: currentPeriod, filters: JSON.stringify(filters) },
			callback: function (r) {
				const data = r.message;
				if (!data) return done(false);

				setText('.sd-rh-due-val', data.due_this_period.count);
				setText('.sd-rh-due-qty', formatINR(data.due_this_period.amount));

				const newOpp = data.new_opp || { count: 0, amount: 0 };
				setText('.sd-rh-newopp-count', newOpp.count);

				const breakdown = data.status_breakdown || {};
				const gotOrder = breakdown.got_order || { count: 0, pct: 0 };
				const active = breakdown.active || { count: 0, pct: 0 };
				const draft = breakdown.draft || { count: 0, pct: 0 };
				const lost = breakdown.lost || { count: 0, pct: 0 };

				setText('.sd-rh-got-order-count', gotOrder.count);
				setText('.sd-rh-active-count', active.count);
				setText('.sd-rh-draft-count', draft.count);
				setText('.sd-rh-lost-count', lost.count);

				const gotOrderSegment = root.querySelector('.sd-renewal-due-got-order');
				const activeSegment = root.querySelector('.sd-renewal-due-active');
				const draftSegment = root.querySelector('.sd-renewal-due-draft');
				const lostSegment = root.querySelector('.sd-renewal-due-lost');
				if (gotOrderSegment) gotOrderSegment.style.width = `${gotOrder.pct}%`;
				if (activeSegment) activeSegment.style.width = `${active.pct}%`;
				if (draftSegment) draftSegment.style.width = `${draft.pct}%`;
				if (lostSegment) lostSegment.style.width = `${lost.pct}%`;


				setText('.sd-rh-created-val', data.new_created.count);
				setText('.sd-rh-created-qty', formatINR(data.new_created.amount));
				renderChangeBadge('.sd-rh-created-badge', data.new_created.change_pct, '%');

				setText('.sd-rh-overdue-val', data.overdue.count);
				setText('.sd-rh-overdue-qty', formatINR(data.overdue.amount));

				setText('.sd-renewal-status-total', data.due_this_period.count);
				renderRenewalStatusDonut(data.status_breakdown || {}, data.due_this_period.count);

				done(true);
			},
			error: () => done(false)
		});
	}


	let currentUpcomingBucket = '30';

	function urgencyClass(daysLeft) {
		if (daysLeft <= 15) return 'sd-urgency-red';
		if (daysLeft <= 45) return 'sd-urgency-amber';
		return 'sd-urgency-green';
	}

	function renderUpcomingRenewals(data) {
		setText('.sd-bucket-30-count', data.counts['30'] ?? 0);
		setText('.sd-bucket-60-count', data.counts['60'] ?? 0);
		setText('.sd-bucket-90-count', data.counts['90'] ?? 0);

		const body = root.querySelector('#sd-upcoming-renewals-body');
		if (!body) return;

		const renewals = data.renewals || [];
		if (!renewals.length) {
			body.innerHTML = '<tr><td colspan="6" class="sd-panel-note">No upcoming renewals in this window</td></tr>';
			return;
		}

		body.innerHTML = renewals.map(r => `
        <tr>
            <td>${frappe.utils.escape_html(r.name)}</td>
            <td class="sd-td-bold">${frappe.utils.escape_html(r.customer || '—')}</td>
            <td>${r.end_date}</td>
            <td>${r.qty}</td>
            <td>${formatINR(r.amount)}</td>
            <td><span class="sd-urgency-badge ${urgencyClass(r.days_left)}">${r.days_left} days</span></td>
        </tr>
    `).join('');
	}

	function fetchUpcomingRenewals(done) {
		frappe.call({
			method: "renewal_module.custom_module.page.sales_dashboard.sales_dashboard.get_upcoming_renewals",
			args: { scope: "organization", bucket: currentUpcomingBucket, filters: JSON.stringify(filters) },
			callback: function (r) {
				const data = r.message;
				if (!data) return done(false);
				renderUpcomingRenewals(data);
				done(true);
			},
			error: () => done(false)
		});
	}

	root.querySelectorAll('.sd-upcoming-bucket-card').forEach(card => {
		card.addEventListener('click', () => {
			currentUpcomingBucket = card.dataset.bucket;
			root.querySelectorAll('.sd-upcoming-bucket-card').forEach(c => c.classList.remove('sd-upcoming-bucket-active'));
			card.classList.add('sd-upcoming-bucket-active');
			fetchUpcomingRenewals(() => { });
		});
	});



	function renderRenewalsByBrand(brands) {
		const container = root.querySelector('#sd-renewals-brand-bars');
		if (!container) return;

		container.innerHTML = '';

		if (!brands.length) {
			container.innerHTML = '<div class="sd-panel-note">No renewals due this period</div>';
			return;
		}

		const maxAmount = Math.max(...brands.map(b => b.amount), 1);

		brands.forEach((b, i) => {
			const widthPct = Math.max((b.amount / maxAmount) * 100, 2);
			const color = BRAND_COLORS[i % BRAND_COLORS.length];

			const row = document.createElement('div');
			row.className = 'sd-renewal-brand-row';
			row.title = `${b.brand}: ${formatINR(b.amount)}`;
			row.innerHTML = `
            <span class="sd-renewal-brand-name">${frappe.utils.escape_html(b.brand)}</span>
            <div class="sd-renewal-brand-track">
                <div class="sd-renewal-brand-fill" style="width: ${widthPct}%; background: ${color};"></div>
            </div>
            <span class="sd-renewal-brand-val">${formatINR(b.amount)}</span>
        `;
			container.appendChild(row);
		});
	}

	function fetchRenewalsByBrand(done) {
		frappe.call({
			method: "renewal_module.custom_module.page.sales_dashboard.sales_dashboard.get_renewals_by_brand",
			args: { scope: "organization", period: currentPeriod, filters: JSON.stringify(filters) },
			callback: function (r) {
				const data = r.message;
				if (!data) return done(false);
				renderRenewalsByBrand(data.brands || []);
				done(true);
			},
			error: () => done(false)
		});
	}


	function renderRenewalTrend(months, isCurrentFy) {
		const container = root.querySelector('#sd-renewal-trend-bars');
		if (!container) return;

		if (!months.length) {
			container.innerHTML = '<div class="sd-panel-note">No fiscal year found for this date range</div>';
			return;
		}

		const currentMonthLabel = new Date().toLocaleString('en-US', { month: 'short' });

		container.innerHTML = months.map(m => `
    <div class="sd-trend-col">
        <div class="sd-trend-val" title="${formatINR(m.amount)}">${formatINRShort(m.amount)}</div>
        <div class="sd-trend-track"><div class="sd-trend-fill ${isCurrentFy && m.label === currentMonthLabel ? 'sd-trend-fill-current' : ''}" style="height: ${m.height_pct}%;"></div></div>
        <div class="sd-trend-label">${m.label}</div>
    </div>
`).join('');
	}

	function fetchRenewalTrend(done) {
		frappe.call({
			method: "renewal_module.custom_module.page.sales_dashboard.sales_dashboard.get_renewal_trend",
			args: { scope: "organization", period: currentPeriod, filters: JSON.stringify(filters) },
			callback: function (r) {
				const data = r.message;
				if (!data) return done(false);
				setText('.sd-renewal-trend-fy-label', `(${data.fy_label || ''})`);
				renderRenewalTrend(data.months || [], data.is_current_fy);
				done(true);
			},
			error: () => done(false)
		});
	}



	function refreshDashboard() {
		refreshPending = 14;   // was 13
		setText('#sd-refresh-status', 'Refreshing...');
		root.querySelector('#sd-refresh-status')?.classList.add('is-loading');
		fetchKpis(requestFinished);
		fetchFunnel(requestFinished);
		fetchPeriodCards(requestFinished);
		fetchNextPeriodCommitted(requestFinished);
		fetchOpportunityAging(requestFinished);
		fetchWonByBrand(requestFinished);
		fetchCommittedByBrand(requestFinished);
		fetchNextPeriodCommittedByBrand(requestFinished);
		fetchTopCustomers(requestFinished);
		fetchSalespersonPerformance(requestFinished);
		fetchRenewalHealth(requestFinished);
		fetchUpcomingRenewals(requestFinished);
		fetchRenewalsByBrand(requestFinished);
		fetchRenewalTrend(requestFinished);   // new line
	}

	function fetchKpis(done) {
		frappe.call({
			method: "renewal_module.custom_module.page.sales_dashboard.sales_dashboard.get_kpi_data",
			args: { scope: "organization", period: currentPeriod, filters: JSON.stringify(filters) },
			callback: function (r) {
				const data = r.message;
				if (!data) return done(false);

				setKpi('open-opportunities', formatINR(data.funnel_amount), `${data.funnel_count} Opportunities`);
				setKpi('won-this-month', formatINR(data.achieved_amount), `${data.achieved_count} Opportunities`);
				setKpi('win-rate', data.win_rate !== null ? data.win_rate + '%' : '—', undefined);
				setKpi('pipeline-value', formatINR(data.target_amount), `${data.target_user_count || 0} Sales Persons`);
				setKpi('commit-next-month', formatINR(data.committed_amount), `${data.committed_count || 0} Opportunities`);

				setText('.sd-target-achievement-pct', data.target_achievement_pct !== null ? data.target_achievement_pct + '%' : '—');

				const comparisons = data.comparisons || {};
				renderChangeBadge('.sd-kpi-badge-achieved', comparisons.achieved_amount_change, '%');
				renderChangeBadge('.sd-kpi-badge-funnel', comparisons.funnel_amount_change, '%');
				renderChangeBadge('.sd-kpi-badge-committed', comparisons.committed_amount_change, '%');
				renderChangeBadge('.sd-kpi-badge-winrate', comparisons.win_rate_change, 'pp');

				const achievedSplit = data.achieved_split || {};
				const committedSplit = data.committed_split || {};
				const funnelSplit = data.funnel_split || {};

				// Achieved KPI card's own small New/Renewal text (if that panel still exists in your HTML)
				setText('.sd-kpi-achieved-new', formatINR(achievedSplit.new_amount));
				setText('.sd-kpi-achieved-renewal', formatINR(achievedSplit.renewal_amount));

				// Achieved weekly card (split bars)
				setText('.sd-achieved-new-val', formatINR(achievedSplit.new_amount));
				setText('.sd-achieved-renewal-val', formatINR(achievedSplit.renewal_amount));
				setText('.sd-achieved-note', `Total Achieved: ${formatINR(data.achieved_amount)} • ${data.achieved_count} Opportunities`);

				const achievedTotal = (achievedSplit.new_amount || 0) + (achievedSplit.renewal_amount || 0);
				const achievedNewPct = achievedTotal ? Math.round((achievedSplit.new_amount / achievedTotal) * 100) : 50;
				const achievedRenewalPct = 100 - achievedNewPct;
				const achievedNewBar = root.querySelector('.sd-achieved-new-bar');
				const achievedRenewalBar = root.querySelector('.sd-achieved-renewal-bar');
				if (achievedNewBar) achievedNewBar.style.width = `${achievedNewPct}%`;
				if (achievedRenewalBar) achievedRenewalBar.style.width = `${achievedRenewalPct}%`;

				// Committed weekly card (split bars)
				setText('.sd-committed-new-val', formatINR(committedSplit.new_amount));
				setText('.sd-committed-renewal-val', formatINR(committedSplit.renewal_amount));
				setText('.sd-committed-note', `Total Committed: ${formatINR(data.committed_amount)} • ${data.committed_count} Opportunities`);

				const committedTotal = (committedSplit.new_amount || 0) + (committedSplit.renewal_amount || 0);
				const committedNewPct = committedTotal ? Math.round((committedSplit.new_amount / committedTotal) * 100) : 50;
				const committedRenewalPct = 100 - committedNewPct;
				const committedNewBar = root.querySelector('.sd-committed-new-bar');
				const committedRenewalBar = root.querySelector('.sd-committed-renewal-bar');
				if (committedNewBar) committedNewBar.style.width = `${committedNewPct}%`;
				if (committedRenewalBar) committedRenewalBar.style.width = `${committedRenewalPct}%`;

				// Funnel Amount KPI card's own small New/Renewal text (if that panel still exists)
				setText('.sd-kpi-funnel-new', formatINR(funnelSplit.new_amount));
				setText('.sd-kpi-funnel-renewal', formatINR(funnelSplit.renewal_amount));

				// Funnel weekly card (split bars)
				setText('.sd-funnel-new-val', formatINR(funnelSplit.new_amount));
				setText('.sd-funnel-renewal-val', formatINR(funnelSplit.renewal_amount));
				setText('.sd-funnel-split-note', `Total Funnel: ${formatINR(data.funnel_amount)} • ${data.funnel_count} Opportunities`);

				const funnelTotal = (funnelSplit.new_amount || 0) + (funnelSplit.renewal_amount || 0);
				const funnelNewPct = funnelTotal ? Math.round((funnelSplit.new_amount / funnelTotal) * 100) : 50;
				const funnelRenewalPct = 100 - funnelNewPct;
				const funnelNewBar = root.querySelector('.sd-funnel-new-bar');
				const funnelRenewalBar = root.querySelector('.sd-funnel-renewal-bar');
				if (funnelNewBar) funnelNewBar.style.width = `${funnelNewPct}%`;
				if (funnelRenewalBar) funnelRenewalBar.style.width = `${funnelRenewalPct}%`;

				done(true);
			},
			error: () => done(false)
		});
	}



	function fetchNextPeriodCommitted(done) {
		frappe.call({
			method: "renewal_module.custom_module.page.sales_dashboard.sales_dashboard.get_next_period_committed",
			args: { scope: "organization", filters: JSON.stringify(filters) },
			callback: function (r) {
				const data = r.message;
				if (!data) return done(false);

				setText('.sd-bws-nextmonth-val', formatINR(data.amount));
				setText('[data-panel="next-week-committed"] .sd-next-period-title', (data.label || '').toUpperCase());
				setText('[data-panel="next-week-committed"] .sd-donut-val', formatINR(data.amount));

				setText('.sd-nextperiod-new-val', formatINR(data.new_amount));
				setText('.sd-nextperiod-renewal-val', formatINR(data.renewal_amount));

				const nextTotal = (data.new_amount || 0) + (data.renewal_amount || 0);
				const nextNewPct = nextTotal ? Math.round((data.new_amount / nextTotal) * 100) : 50;
				const nextRenewalPct = 100 - nextNewPct;

				const nextNewBar = root.querySelector('.sd-nextperiod-new-bar');
				const nextRenewalBar = root.querySelector('.sd-nextperiod-renewal-bar');
				if (nextNewBar) nextNewBar.style.width = `${nextNewPct}%`;
				if (nextRenewalBar) nextRenewalBar.style.width = `${nextRenewalPct}%`;

				const totalCount = (data.new_count || 0) + (data.renewal_count || 0);
				setText('.sd-nextperiod-note', totalCount
					? `${totalCount} Opportunities`
					: 'No committed opportunities for next period yet');

				done(true);
			},
			error: () => done(false)
		});
	}


	function renderFunnel(data) {
		const body = root.querySelector('.sd-funnel-body');
		const footVal = root.querySelector('.sd-funnel-foot b');
		if (!body) return;

		const stages = data.stages || [];

		if (!stages.length) {
			body.innerHTML = '<div class="sd-panel-note">No opportunities in this period</div>';
			if (footVal) footVal.textContent = '—';
			return;
		}

		body.innerHTML = stages.map((s, i) => {
			const widthPct = Math.max(100 - (i * 4), 72);
			const color = FUNNEL_COLORS[i % FUNNEL_COLORS.length];

			return `
        <div class="sd-funnel-row sd-panel-clickable" data-stage="${frappe.utils.escape_html(s.stage)}">
            <div class="sd-funnel-bar-wrap">
                <div class="sd-funnel-bar" style="width:${widthPct}%; background:${color}; clip-path: polygon(0 0, 100% 0, 92% 100%, 0 100%);">
                    <span>${s.stage}</span>
                </div>
            </div>
            <div class="sd-funnel-metrics">
                <span class="sd-fm-val">₹${Number(s.amount).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                <span class="sd-fm-opp">${s.cnt}</span>
            </div>
        </div>`;
		}).join('');

		if (footVal) {
			footVal.textContent = (data.overall_conversion === null || data.overall_conversion === undefined)
				? '—'
				: data.overall_conversion + '%';
		}
	}

	function fetchFunnel(done) {
		frappe.call({
			method: "renewal_module.custom_module.page.sales_dashboard.sales_dashboard.get_funnel_data",
			args: { scope: "organization", period: currentPeriod, filters: JSON.stringify(filters) },
			callback: function (r) {
				const d = r.message;
				if (!d) return done(false);
				renderFunnel(d);
				done(true);
			}
			, error: () => done(false)
		});
	}

	function fetchOpportunityAging(done) {
		frappe.call({
			method: "renewal_module.custom_module.page.sales_dashboard.sales_dashboard.get_opportunity_aging",
			args: { scope: "organization", period: currentPeriod, filters: JSON.stringify(filters) },
			callback: function (r) {
				const data = r.message;
				if (!data) return done(false);
				const buckets = data.buckets || {};
				const pcts = data.percentages || {};

				setText('.sd-aging-0-30-count', buckets['0_30'] ?? 0);
				setText('.sd-aging-0-30-pct', `${pcts['0_30'] ?? 0}%`);

				setText('.sd-aging-31-60-count', buckets['31_60'] ?? 0);
				setText('.sd-aging-31-60-pct', `${pcts['31_60'] ?? 0}%`);

				setText('.sd-aging-61-90-count', buckets['61_90'] ?? 0);
				setText('.sd-aging-61-90-pct', `${pcts['61_90'] ?? 0}%`);

				setText('.sd-aging-90-plus-count', buckets['90_plus'] ?? 0);
				setText('.sd-aging-90-plus-pct', `${pcts['90_plus'] ?? 0}%`);

				done(true);
			},
			error: () => done(false)
		});
	}

	function setText(selector, value) {
		const element = root.querySelector(selector);
		if (element) element.textContent = value;
	}

	function renderPeriodCards(data) {
		const periods = ['previous', 'current', 'next'];
		const metrics = ['won', 'committed', 'created'];
		const values = periods.map(key => data[key] || {});
		const maxValue = Math.max(...values.flatMap(item => metrics.map(metric => Number(item[`${metric}_amount`] || 0))), 1);



		const current = data.current || {};
		const previous = data.previous || {};
		setText('[data-panel="new-customers"] .sd-newcust-legend span:first-child b', current.new_customers || 0);
		setText('[data-panel="new-customers"] .sd-newcust-legend span:nth-child(2) b', current.first_time_buyers || 0);
		setText('[data-panel="new-customers"] .sd-newcust-prev-value', previous.new_customers || 0);
		setText('[data-panel="new-customers"] .sd-newcust-current-value', current.new_customers || 0);
		setText('[data-panel="new-customers"] .sd-panel-note', `This period: New Records ${current.new_customers || 0} • First-Time Buyers ${current.first_time_buyers || 0}`);
	}

	function fetchPeriodCards(done) {
		frappe.call({
			method: "renewal_module.custom_module.page.sales_dashboard.sales_dashboard.get_period_cards",
			args: { scope: "organization", period: currentPeriod, filters: JSON.stringify(filters) },
			callback: r => {
				if (!r.message) return done(false);
				renderPeriodCards(r.message);
				done(true);
			},
			error: () => done(false),
		});
	}

	function applyPeriodView(period) {
		currentPeriod = period;

		refreshDashboard();
	}

	// ===================== Filter bar (Renewal Dashboard model) =====================
	// Period (THIS / LAST / NEXT, 6 months, Custom with separate From / To), Item group, Brand,
	// Territory, Sales person, Reset. Every change is written to the URL, so a refresh or a shared
	// link keeps it: /app/sales-dashboard?period=Last+Month&brand=Sophos&territory=Telangana
	const SD_PERIODS = [
		['THIS', ['This Week', 'This Month', 'This Quarter', 'This Year']],
		['LAST', ['Last Year', 'Last 6 Months', 'Last Quarter', 'Last Month', 'Last Week']],
		['NEXT', ['Next Week', 'Next Month', 'Next Quarter', 'Next 6 Months']],
	];
	const SD_DEFAULT_PERIOD = 'This Month';
	const SD_MULTI = { item_group: 'item_groups', brand: 'brands', territory: 'territories', salesperson: 'salespersons' };
	const SD_ALL = { item_group: 'All item groups', brand: 'All brands', territory: 'All territories', salesperson: 'All sales persons' };
	let filterOptions = { brands: [], salespersons: [], item_groups: [], territories: [] };
	const bar = { open: null, q: '', pinned: [], dates: null, syncing: false };
	Object.assign(filters, { item_group: [], territory: [], period: SD_DEFAULT_PERIOD });
	const esc = (v) => frappe.utils.escape_html(String(v ?? ''));

	// "6 Months" = the two quarters before / after this one (as on the Renewal Dashboard)
	function sixMonths(name) {
		const q = moment(frappe.datetime.get_today()).startOf('quarter');
		return name === 'Last 6 Months'
			? { from_date: q.clone().subtract(6, 'month').format('YYYY-MM-DD'), to_date: q.clone().subtract(1, 'day').format('YYYY-MM-DD') }
			: { from_date: q.clone().add(3, 'month').format('YYYY-MM-DD'), to_date: q.clone().add(9, 'month').subtract(1, 'day').format('YYYY-MM-DD') };
	}

	// Period name -> the server's filters: presets go as timespan, the rest as from / to dates
	function setPeriod(name, from, to) {
		filters.period = name;
		if (name === 'Custom') Object.assign(filters, { timespan: null, from_date: from || filters.from_date, to_date: to || filters.to_date });
		else if (name.endsWith('6 Months')) Object.assign(filters, { timespan: null }, sixMonths(name));
		else Object.assign(filters, { timespan: name.toLowerCase(), from_date: null, to_date: null });
	}

	function isDefaultFilters() {
		return filters.period === SD_DEFAULT_PERIOD && Object.keys(SD_MULTI).every((k) => !filters[k].length);
	}

	function readUrl() {
		const q = new URLSearchParams(window.location.search);
		if (!Array.from(q.keys()).length) return;
		const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '') && !isNaN(Date.parse(v));
		const p = q.get('period') || '', all = SD_PERIODS.flatMap(([, list]) => list);
		if (p === 'Custom' && isDate(q.get('from')) && isDate(q.get('to')) && q.get('from') <= q.get('to')) setPeriod('Custom', q.get('from'), q.get('to'));
		else setPeriod(all.includes(p) ? p : SD_DEFAULT_PERIOD);
		Object.keys(SD_MULTI).forEach((k) => { filters[k] = q.getAll(k).filter(Boolean); });
	}

	function syncUrl() {
		const path = '/app/sales-dashboard';
		if (window.location.pathname !== path) return;
		const q = new URLSearchParams();
		if (filters.period !== SD_DEFAULT_PERIOD) q.set('period', filters.period);
		if (filters.period === 'Custom' && filters.from_date && filters.to_date) { q.set('from', filters.from_date); q.set('to', filters.to_date); }
		Object.keys(SD_MULTI).forEach((k) => filters[k].forEach((v) => q.append(k, v)));
		const url = path + (q.toString() ? '?' + q.toString() : '');
		if (url !== window.location.pathname + window.location.search) window.history.replaceState(window.history.state, '', url);
	}

	function renderBar() {
		const $bar = $(root).find('#sd-fbar');
		const multiText = (arr) => (!arr.length ? '' : arr[0] + (arr.length > 1 ? ` +${arr.length - 1}` : ''));
		const box = (key, val, ph, clearable) => $bar.find(`[data-sdf="${key}"]`)
			.toggleClass('set', !!(clearable && val)).toggleClass('open', bar.open === key)
			.html(`<span class="t ${val ? '' : 'ph'}">${esc(val || ph)}</span>${clearable && val ? `<span class="x" data-sdx="${key}" title="${__('Clear')}">✕</span>` : '<i>▾</i>'}`);
		box('period', __(filters.period), '', false);
		Object.keys(SD_MULTI).forEach((k) => box(k, multiText(filters[k]), __(SD_ALL[k]), true));
		const custom = filters.period === 'Custom';
		$bar.find('.sdf-cdate').toggle(custom);
		if (custom && bar.dates) {
			bar.syncing = true;
			Promise.all([bar.dates.from.set_value(filters.from_date || ''), bar.dates.to.set_value(filters.to_date || '')])
				.finally(() => setTimeout(() => { bar.syncing = false; }, 0));
		}
		$bar.find('#sd-filters-btn').prop('disabled', isDefaultFilters());
		syncUrl();
	}

	function updateFilterLabels() { renderBar(); }

	function refreshData() {
		renderBar();
		refreshDashboard();
	}

	function makeDates() {
		bar.dates = {};
		$(root).find('.sdf-date').each((_, el) => {
			const key = el.getAttribute('data-date');
			const ctrl = frappe.ui.form.make_control({
				df: {
					fieldtype: 'Date', fieldname: 'sd_' + key, placeholder: key === 'from' ? __('From date') : __('To date'),
					change: () => {
						if (bar.syncing) return;
						const f = bar.dates.from.get_value(), t = bar.dates.to.get_value();
						if (!f || !t) return;
						if (f > t) { frappe.show_alert({ message: __('From date must be on or before To date'), indicator: 'orange' }); return; }
						if (f === filters.from_date && t === filters.to_date) return;
						setPeriod('Custom', f, t);
						refreshData();
					},
				},
				parent: $(el), only_input: true, render_input: true,
			});
			bar.dates[key] = ctrl;
		});
	}

	function openDrop(key) {
		const $f = $(root).find(`[data-sdf="${key}"]`).closest('.sdf-f');
		bar.open = key;
		bar.q = '';
		bar.pinned = key === 'period' ? [] : [...filters[key]]; // picked when opened: listed first
		$f.addClass('is-open').append(`<div class="sdf-dd ${key === 'period' ? 'tall' : 'wide'}"></div>`);
		drawDrop();
		if ($f[0].getBoundingClientRect().left + 300 > window.innerWidth - 16) $f.find('.sdf-dd').addClass('right');
		$(root).find(`[data-sdf="${key}"]`).addClass('open');
		$f.find('.sdf-q').trigger('focus');
	}

	function closeDrop() {
		$(root).find('.sdf-dd').remove();
		$(root).find('.sdf-f').removeClass('is-open');
		$(root).find('.sdf-in').removeClass('open');
		const wasMulti = bar.open && bar.open !== 'period' && bar.dirty;
		bar.open = null; bar.q = ''; bar.dirty = false;
		if (wasMulti) refreshData(); // multi-selects load once, when the dropdown closes
	}

	// (Re)draw the open dropdown; listOnly keeps the search input (and its cursor) as it is
	function drawDrop(listOnly) {
		const key = bar.open, $d = $(root).find('.sdf-dd');
		if (!key || !$d.length) return;
		if (key === 'period') {
			$d.html(`<div class="sdf-list">${SD_PERIODS.map(([g, list]) => `<div class="sdf-grp">${g}</div>`
				+ list.map((n) => `<div class="sdf-opt ${n === filters.period ? 'on' : ''}" data-pn="${esc(n)}"><span class="lbl">${esc(__(n))}</span></div>`).join('')).join('')}
				<div class="sdf-sep"></div><div class="sdf-opt ${filters.period === 'Custom' ? 'on' : ''}" data-pn="Custom"><span class="lbl">${__('Custom')}</span></div></div>`);
			return;
		}
		const sel = filters[key], all = filterOptions[SD_MULTI[key]] || [];
		const txt = bar.q.toLowerCase(), hit = (v) => !txt || String(v).toLowerCase().includes(txt);
		const pinned = bar.pinned.filter(hit);
		const rows = pinned.concat(all.filter((v) => hit(v) && !pinned.includes(v)).slice(0, 200));
		const list = rows.length ? rows.map((v) => {
			const on = sel.includes(v);
			return `<div class="sdf-opt ${on ? 'sel' : ''}" data-ov="${esc(v)}"><span class="sdf-ck">${on ? '✓' : ''}</span><span class="lbl">${esc(v)}</span></div>`;
		}).join('') : `<div class="sdf-hint">${__('No match')}</div>`;
		const chips = sel.map((v) => `<span class="sdf-chip">${esc(v)}<span data-rm="${esc(v)}" title="${__('Remove')}">✕</span></span>`).join('');
		const foot = `<span>${sel.length ? __('{0} selected', [sel.length]) : __('None selected = all')}</span><span><button type="button" data-a="clear">${__('Clear')}</button><button type="button" data-a="done">${__('Done')}</button></span>`;
		if (listOnly && $d.find('.sdf-q').length) {
			$d.find('.sdf-chips').html(chips); $d.find('.sdf-list').html(list); $d.find('.sdf-foot').html(foot);
			return;
		}
		$d.html(`<div class="sdf-chips">${chips}</div>
			<input class="sdf-q" value="${esc(bar.q)}" placeholder="${__('Search')}" autocomplete="off">
			<div class="sdf-list">${list}</div><div class="sdf-foot">${foot}</div>`);
	}

	function bindBar() {
		const $bar = $(root).find('#sd-fbar');
		$bar.on('click', '.sdf-in', (e) => {
			e.stopPropagation();
			const key = $(e.currentTarget).data('sdf');
			if ($(e.target).closest('[data-sdx]').length) { // ✕ on a set filter: clear it
				if (bar.open) closeDrop();
				filters[key] = [];
				return refreshData();
			}
			const same = bar.open === key;
			if (bar.open) closeDrop();
			if (!same) openDrop(key);
		});
		$bar.on('click', '.sdf-dd', (e) => e.stopPropagation());
		$bar.on('click', '[data-pn]', (e) => {
			const name = String($(e.currentTarget).data('pn'));
			closeDrop();
			if (name === 'Custom') {
				filters.period = 'Custom';
				renderBar(); // shows From / To; loads once both dates are picked
				if (filters.from_date && filters.to_date) { setPeriod('Custom'); refreshDashboard(); }
				else setTimeout(() => bar.dates && bar.dates.from.$input && bar.dates.from.$input.trigger('focus'), 80);
				return;
			}
			setPeriod(name);
			refreshData();
		});
		$bar.on('click', '[data-ov]', (e) => {
			const v = String($(e.currentTarget).attr('data-ov')), arr = filters[bar.open], i = arr.indexOf(v);
			i < 0 ? arr.push(v) : arr.splice(i, 1);
			bar.dirty = true;
			drawDrop(); renderBar();
		});
		$bar.on('click', '[data-rm]', (e) => {
			filters[bar.open] = filters[bar.open].filter((x) => x !== String($(e.currentTarget).attr('data-rm')));
			bar.dirty = true;
			drawDrop(); renderBar();
		});
		$bar.on('input', '.sdf-q', (e) => { bar.q = String(e.currentTarget.value || ''); drawDrop(true); });
		$bar.on('keydown', '.sdf-q', (e) => { if (e.key === 'Escape') closeDrop(); });
		$bar.on('click', '[data-a="clear"]', () => { filters[bar.open] = []; bar.dirty = true; drawDrop(); renderBar(); });
		$bar.on('click', '[data-a="done"]', () => closeDrop());
		$bar.on('click', '#sd-filters-btn', () => {
			bar.dirty = false;
			if (bar.open) closeDrop();
			Object.keys(SD_MULTI).forEach((k) => { filters[k] = []; });
			setPeriod(SD_DEFAULT_PERIOD);
			refreshData();
		});
		$(document).off('click.sdFbar').on('click.sdFbar', () => { if (bar.open) closeDrop(); });
		$(document).off('keydown.sdFbar').on('keydown.sdFbar', (e) => { if (e.key === 'Escape' && bar.open) closeDrop(); });
	}

	setPeriod(SD_DEFAULT_PERIOD);
	readUrl(); // a refreshed or shared link brings its period and filters back
	makeDates();
	bindBar();
	renderBar();

	// Period Toggle Button Handlers
	root.querySelectorAll('#sd-period-toggle button').forEach(btn => {
		btn.addEventListener('click', () => {
			root.querySelectorAll('#sd-period-toggle button').forEach(b => b.classList.remove('active'));
			btn.classList.add('active');
			applyPeriodView(btn.dataset.period);
		});
	});

	applyPeriodView('weekly');

	// Tab Bar Handlers
	root.querySelectorAll('.sd-tab-btn').forEach(btn => {
		btn.addEventListener('click', () => {
			const tab = btn.dataset.tab;

			root.querySelectorAll('.sd-tab-btn').forEach(b => b.classList.remove('active'));
			btn.classList.add('active');

			root.querySelectorAll('.sd-tab-panel').forEach(panel => {
				panel.classList.toggle('active', panel.dataset.tabPanel === tab);
			});
		});
	});






	root.querySelector('[data-kpi="won-this-month"]')?.addEventListener('click', () => {
		openOppInsights({ sales_stage: 'Closed Won' });
	});

	root.querySelector('[data-kpi="commit-next-month"]')?.addEventListener('click', () => {
		openOppInsights({ sales_stage: 'Order Committed' });
	});

	root.querySelector('[data-panel="achieved"]')?.addEventListener('click', () => {
		openOppInsights({ sales_stage: 'Closed Won' });
	});

	root.querySelector('[data-panel="committed-split"]')?.addEventListener('click', () => {
		openOppInsights({ sales_stage: 'Order Committed' });
	});


	let FUNNEL_SALES_STAGES = '';
	let NEXT_PERIOD_SALES_STAGES = '';

	frappe.call({
		method: "renewal_module.custom_module.page.sales_dashboard.sales_dashboard.get_dashboard_stage_groups",
		callback: (r) => {
			const data = r.message || {};
			FUNNEL_SALES_STAGES = (data.funnel_stages || []).join(',');
			NEXT_PERIOD_SALES_STAGES = (data.next_period_stages || []).join(',');
		},
	});

	root.querySelector('[data-kpi="open-opportunities"]')?.addEventListener('click', () => {
		openOppInsights({ sales_stage: FUNNEL_SALES_STAGES });
	});

	root.querySelector('[data-panel="funnel-split"]')?.addEventListener('click', () => {
		openOppInsights({ sales_stage: FUNNEL_SALES_STAGES });
	});

	root.querySelector('.sd-funnel-body')?.addEventListener('click', (event) => {
		const row = event.target.closest('.sd-funnel-row');
		if (!row) return;
		const stage = row.dataset.stage;
		if (stage) openOppInsights({ sales_stage: stage });
	});


	['sd-won-brand-bars', 'sd-committed-brand-bars', 'sd-nextmonth-brand-bars'].forEach(containerId => {
		root.querySelector(`#${containerId}`)?.addEventListener('click', (event) => {
			const col = event.target.closest('.sd-brand-bar-col');
			if (!col) return;
			const container = event.currentTarget;
			openOppInsights({ sales_stage: container.dataset.stageFilter, brand: col.dataset.brand });
		});
	});


	frappe.call({
		method: "renewal_module.custom_module.page.sales_dashboard.sales_dashboard.get_filter_options",
		callback: (r) => {
			filterOptions = Object.assign(filterOptions, r.message || {});
			if (bar.open) drawDrop();
		},
	});
}
