

frappe.pages['review-dashboard-1'].on_page_load = function (wrapper) {
	new salesopportunitydapage(wrapper);
};

frappe.pages['review-dashboard-1'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "review-dashboard-1");
	ensuresalesopportunitydaAssets();
	bindsalesopportunitydaModalCloseHandlers();

	const ensureSupportLayoutLoaded = (cb) => {
		if (typeof DOMPurify === "undefined") {
			frappe.require("https://cdn.jsdelivr.net/npm/dompurify@2.4.0/dist/purify.min.js");
		}
		if (typeof loadSupportLayout === "function") return cb();
		frappe.require(["/assets/renewal_module/js/issue_themes/support_layout2.js"], () => {
			setTimeout(cb, 10);
		});
		frappe.require(["/assets/renewal_module/css/issue_themes/support_theme2.css"]);
	};

	ensureSupportLayoutLoaded(() => {
		loadSupportLayout(pageWrapper, () => {
			if (!frappe.sales_opportunity_da_page || frappe.sales_opportunity_da_page.wrapper !== pageWrapper) {
				frappe.sales_opportunity_da_page = new salesopportunitydapage(pageWrapper);
			}
			frappe.sales_opportunity_da_page.render();
		});
	});
};

function ensuresalesopportunitydaAssets() {
	if (!document.querySelector('link[data-review-dashboard-1-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
		link.setAttribute("data-review-dashboard-1-fonts", "1");
		document.head.appendChild(link);
	}

	if (!document.querySelector('link[data-review-dashboard-1-tabler-icons="1"]')) {
		const tabler = document.createElement("link");
		tabler.rel = "stylesheet";
		tabler.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css";
		tabler.setAttribute("data-review-dashboard-1-tabler-icons", "1");
		document.head.appendChild(tabler);
	}
}

let salesopportunitydaModalCloseHandlersBound = false;

/**
 * Attaches global click and keyboard (Escape) handlers to close any open
 * Bootstrap modals or Frappe msgprint dialogs that appear on this page.
 * Guards against double-binding with the `salesopportunitydaModalCloseHandlersBound` flag.
 */
function bindsalesopportunitydaModalCloseHandlers() {
	if (salesopportunitydaModalCloseHandlersBound) return;
	salesopportunitydaModalCloseHandlersBound = true;

	$(document)
		.off("click.msgprintclose")
		.on("click.msgprintclose", ".msgprint-dialog .btn-modal-close, .msgprint-dialog .modal-header .close, .msgprint-dialog .btn-close, .msgprint-dialog [data-dismiss='modal']", function (e) {
			e.preventDefault();
			e.stopPropagation();

			if (frappe.msg_dialog && typeof frappe.msg_dialog.hide === "function") {
				frappe.msg_dialog.hide();
				return;
			}

			const $dialog = $(this).closest(".msgprint-dialog");
			$dialog.remove();
			$(".modal-backdrop").remove();
		});

	$(document)
		.off("click.salesopportunitydaModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']")
		.on("click.salesopportunitydaModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']", function (e) {
			e.preventDefault();
			e.stopPropagation();
			const $modal = $(this).closest(".modal");
			if ($modal.length && $modal.modal) {
				$modal.modal("hide");
			} else if ($modal.length) {
				$modal.removeClass("show").hide();
			}
			$(".modal-backdrop").remove();
		});

	document.addEventListener("keydown", function (event) {
		if (event.key !== "Escape") return;
		const visibleModal = $(".modal.show:visible, .modal:visible").last();
		if (!visibleModal.length) return;
		if (visibleModal.modal) {
			visibleModal.modal("hide");
		} else {
			visibleModal.removeClass("show").hide();
		}
		$(".modal-backdrop").remove();
	}, true);
}

class salesopportunitydapage {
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
			$content.empty().append(frappe.render_template("review_dashboard_1", {}));
			this.$content = $content;
			this.setActiveSidebar();
			initOmdDashboard($content[0]);
		};
		waitForContent();
	}

	setActiveSidebar() {
		const route = frappe.get_route();
		const baseRoute = route[0]; // "review-dashboard-1"
		// Reset states
		$(".side-nav-link").removeClass("active-menu");
		$(".side-nav-item").removeClass("active-menu-item");
		$(".menu-parent").removeClass("active");

		// Use data-page for reliable matching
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
					//$parent.children(".sub-menu").slideDown(0);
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

/* ===================== Opportunity Dashboard rendering ===================== */
// Called fresh every time the page's HTML is (re)rendered into #support-page-content.
// Pulls real data from the Python whitelisted methods in review_dashboard_1.py.
const OMD_API = "renewal_module.custom_module.page.review_dashboard_1.review_dashboard_1";

function initOmdDashboard(root) {
	const BRAND_COLORS = ['#3b7ef8', '#1fb17a', '#f5a623', '#e6584f', '#8b5cf6', '#e6584f', '#0891b2', '#84cc16'];
	const DAY_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

	let currentScope = 'team'; // self | team | manager
	let currentBrand = []; // array of selected brand names, empty = All Brands
	let currentSalesPerson = []; // array of selected user ids, empty = All Sales Persons
	let wkOffset = 0;
	let latestData = null;

	function fmtDate(iso) {
		const d = new Date(iso);
		return `${d.getDate()} ${DAY_NAMES[d.getMonth()]}`;
	}
	function fmtINR(v) {
    v = Math.round(v || 0);
    return '₹' + v.toLocaleString('en-IN');
}

	// ---------- role / scope toggle wiring ----------
	root.querySelectorAll('.omd-role-toggle button').forEach(btn => {
		btn.addEventListener('click', () => {
			root.querySelectorAll('.omd-role-toggle button').forEach(b => b.classList.remove('active'));
			btn.classList.add('active');
			const scopeGroup = root.querySelector('#omd-scope-toggle');
			if (btn.dataset.role === 'user') {
				scopeGroup.innerHTML = `<button class="active" data-scope="self">My Opportunities</button><button data-scope="team">My Team</button>`;
				currentScope = 'self';
			} else {
				scopeGroup.innerHTML = `<button class="active" data-scope="team">My Team</button><button data-scope="manager">My Org (Downline)</button>`;
				currentScope = 'team';
			}
			bindScopeChips();
			loadDashboard();
			loadNewCustomers();
		});
	});

	// ---------- admin-only Sales Person filter ----------
function joinMulti(arr) {
		return arr && arr.length ? arr.join('|||') : null;
	}

	// ---------- generic checkbox multiselect dropdown ----------
	function setupMultiselect({ btn, panel, items, allLabel, onChange }) {
		let selected = [];
		panel.innerHTML = `
			<div class="omd-ms-search-wrap">
				<input type="text" class="omd-ms-search" placeholder="Search...">
			</div>
			<div class="omd-ms-list">
				${items.map(it => `
					<label class="omd-ms-item">
						<input type="checkbox" value="${it.value}">
						<span>${it.label}</span>
					</label>
				`).join('')}
			</div>
		`;
		const labelEl = btn.querySelector('.omd-multiselect-label');
		const searchInput = panel.querySelector('.omd-ms-search');
		const listEl = panel.querySelector('.omd-ms-list');

		function updateLabel() {
			if (!selected.length) { labelEl.textContent = allLabel; return; }
			if (selected.length === 1) {
				const match = items.find(i => i.value === selected[0]);
				labelEl.textContent = match ? match.label : selected[0];
				return;
			}
			labelEl.textContent = `${selected.length} selected`;
		}

		function bindCheckboxes() {
			panel.querySelectorAll('input[type=checkbox]').forEach(cb => {
				cb.addEventListener('change', () => {
					selected = Array.from(panel.querySelectorAll('input[type=checkbox]')).filter(c => c.checked).map(c => c.value);
					updateLabel();
					onChange(selected);
				});
			});
		}
		bindCheckboxes();

		searchInput.addEventListener('click', (e) => e.stopPropagation());
		searchInput.addEventListener('input', () => {
			const q = searchInput.value.trim().toLowerCase();
			listEl.querySelectorAll('.omd-ms-item').forEach(label => {
				const text = label.textContent.trim().toLowerCase();
				label.style.display = text.includes(q) ? '' : 'none';
			});
		});

		btn.addEventListener('click', (e) => {
			e.stopPropagation();
			document.querySelectorAll('.omd-multiselect-panel.omd-ms-open').forEach(p => {
				if (p !== panel) p.classList.remove('omd-ms-open');
			});
			panel.classList.toggle('omd-ms-open');
			if (panel.classList.contains('omd-ms-open')) {
				searchInput.value = '';
				listEl.querySelectorAll('.omd-ms-item').forEach(label => label.style.display = '');
				setTimeout(() => searchInput.focus(), 0);
			}
		});

		updateLabel();
	}

	if (!window.__omdMsOutsideBound) {
		window.__omdMsOutsideBound = true;
		document.addEventListener('click', (e) => {
			if (!e.target.closest('.omd-multiselect')) {
				document.querySelectorAll('.omd-multiselect-panel.omd-ms-open').forEach(p => p.classList.remove('omd-ms-open'));
			}
		});
	}

	// ---------- Brand multiselect ----------
	frappe.call({
		method: OMD_API + '.get_brands',
		callback: r => {
			const list = r.message || [];
			setupMultiselect({
				btn: root.querySelector('#omd-brand-multiselect-btn'),
				panel: root.querySelector('#omd-brand-multiselect-panel'),
				items: list.map(b => ({ value: b.value, label: b.label })),
				allLabel: 'All Brands',
				onChange: (selected) => {
					currentBrand = selected;
					loadDashboard();
				},
			});
		},
	});

	// ---------- admin-only Sales Person multiselect ----------
	const spMsContainer = root.querySelector('#omd-salesperson-multiselect');
	frappe.call({
		method: OMD_API + '.get_sales_persons',
		callback: r => {
			const list = r.message || [];
			if (!list.length) return;
			setupMultiselect({
				btn: root.querySelector('#omd-salesperson-multiselect-btn'),
				panel: root.querySelector('#omd-salesperson-multiselect-panel'),
				items: list.map(p => ({ value: p.value, label: p.label })),
				allLabel: 'All Sales Persons',
				onChange: (selected) => {
					currentSalesPerson = selected;
					loadDashboard();
					loadNewCustomers();
				},
			});
			spMsContainer.style.display = '';
		},
	});

	function bindScopeChips() {
		root.querySelectorAll('#omd-scope-toggle button').forEach(btn => {
			btn.addEventListener('click', () => {
				root.querySelectorAll('#omd-scope-toggle button').forEach(b => b.classList.remove('active'));
				btn.classList.add('active');
				currentScope = btn.dataset.scope;
				loadDashboard();
				loadNewCustomers();
			});
		});
	}
	bindScopeChips();

	// ---------- KPI cards ----------
	function kpiCardHtml(opts) {
		const mainAttrs = opts.mainDrill
			? `omd-clickable" data-drill="${opts.mainDrill.title}" ${drillAttrs(opts.mainDrill)}`
			: `"`;
		const splitRows = (opts.splitGroups || []).map(group => `
			<div class="omd-kpi-split${group.tight ? ' omd-kpi-split-tight' : ''}">
				${group.items.map(it => `
					<div class="omd-kpi-split-item omd-clickable" data-drill="${it.drill.title}" ${drillAttrs(it.drill)}>
						<span class="omd-kpi-split-tag ${it.tagCls}">${it.tag}</span>
						<span class="${group.big ? 'omd-kpi-split-val' : 'omd-kpi-split-val-sm'}">${fmtINR(it.value)}</span>
						<span class="omd-kpi-split-qty">${it.qty} opp</span>
					</div>
				`).join('')}
			</div>
		`).join('');
		const badgeHtml = opts.badge
			? ` <span class="omd-kpi-badge omd-clickable" data-drill="${opts.badgeDrill ? opts.badgeDrill.title : ''}" ${opts.badgeDrill ? drillAttrs(opts.badgeDrill) : ''}>${opts.badge}</span>`
			: '';
		return `
			<div class="omd-kpi ${opts.cls || ''} ${mainAttrs}>
				<div class="omd-kpi-icon"><i class="ti ${opts.icon}"></i></div>
				<div class="omd-kpi-label">${opts.label}${badgeHtml}</div>
				${opts.valueQty ? `
					<div class="omd-kpi-value">${fmtINR(opts.valueQty.value)}</div>
					<div class="omd-kpi-qty">${opts.valueQty.qty} opportunities</div>
				` : ''}
				${splitRows}
			</div>
		`;
	}
	function drillAttrs(drill) {
		if (!drill) return '';
		const attrs = [];
		for (const k of ['period', 'segment', 'opp_type', 'wk', 'stage', 'brand']) {
			if (drill[k] !== undefined && drill[k] !== null) attrs.push(`data-${k.replace('_', '-')}="${drill[k]}"`);
		}
		return attrs.join(' ');
	}

	function groupDrillRows(rows) {
		const customers = {};
		rows.forEach(r => {
			const custKey = r.customer || 'Unknown';
			if (!customers[custKey]) customers[custKey] = { opps: {}, total: 0 };
			const oppKey = r.opportunity || 'Unknown';
			if (!customers[custKey].opps[oppKey]) customers[custKey].opps[oppKey] = { items: [], total: 0 };
			customers[custKey].opps[oppKey].items.push(r);
			customers[custKey].opps[oppKey].total += (r.amount || 0);
			customers[custKey].total += (r.amount || 0);
		});
		return Object.entries(customers)
			.map(([name, d]) => ({ name, total: d.total, opps: Object.entries(d.opps).map(([oppName, od]) => ({ name: oppName, total: od.total, items: od.items })) }))
			.sort((a, b) => b.total - a.total);
	}

	function fillPanelGrouped(panel, title, resp) {
		const rows = (resp && resp.rows) || [];
		const total = (resp && resp.total) || 0;
		panel.querySelector('.omd-drill-head .omd-sub').textContent = `${total} item${total === 1 ? '' : 's'}`;

		if (!rows.length) {
			panel.querySelector('.omd-drill-body').innerHTML = `<div style="padding:16px;color:var(--omd-sub);font-size:12.5px;">No items.</div>`;
			return;
		}

		const groups = groupDrillRows(rows);
		const maxTotal = Math.max(...groups.map(g => g.total), 1);

		panel.querySelector('.omd-drill-body').innerHTML = `
			<div class="omd-dg-search-wrap">
				<input type="text" class="omd-dg-search" placeholder="Search by customer...">
			</div>
			<div class="omd-drill-groups" id="omd-dg-groups-list">
				${groups.map((g, i) => {
					const pct = (g.total / maxTotal * 100).toFixed(0);
					const initial = (g.name || '?').charAt(0).toUpperCase();
					const color = BRAND_COLORS[i % BRAND_COLORS.length];
					const oppCount = g.opps.length;
					return `
						<div class="omd-dg-cust" data-cust-toggle>
							<div class="omd-dg-cust-row">
								<span class="omd-dg-rank">${i + 1}.</span>
								<span class="omd-dg-avatar" style="background:${color}">${initial}</span>
								<span class="omd-dg-cust-name">${g.name} <span class="omd-dg-cust-count">(${oppCount} opp${oppCount === 1 ? '' : 's'})</span></span>
								<span class="omd-dg-cust-total">${fmtINR(g.total)}</span>
								<span class="omd-dg-chevron">▸</span>
							</div>
							<div class="omd-dg-bar-track"><div class="omd-dg-bar-fill" style="width:${pct}%;background:${color}"></div></div>
							<div class="omd-dg-opps" style="display:none;">
								${g.opps.map(o => `
									<div class="omd-dg-opp" data-opp-toggle>
										<div class="omd-dg-opp-row">
											<span class="omd-dg-chevron-sm">▸</span>
											<span class="omd-dg-opp-name">${o.name}</span>
											<span class="omd-dg-opp-total">${fmtINR(o.total)}</span>
										</div>
										<div class="omd-dg-items" style="display:none;">
											<table class="omd-drill-table" style="font-size:10.5px;">
												<thead>
													<tr>
														<th>Item</th><th>Qty</th><th>Rate</th><th>Selling Amt</th>
														<th>Buying Amt</th><th>ORC Amt</th><th>Margin</th><th>Net Profit</th>
													</tr>
												</thead>
												<tbody>
													${o.items.map(it => `
														<tr>
															<td>${it.item_name || ''}<div class="omd-drill-sub">${it.item_code || ''}${it.brand ? ' · ' + it.brand : ''}</div></td>
															<td>${it.qty != null ? it.qty : ''}</td>
															<td>${fmtINR(it.rate)}</td>
															<td>${fmtINR(it.amount)}</td>
															<td>${fmtINR(it.buying_amount)}</td>
															<td>${fmtINR(it.orc_amount)}</td>
															<td>${fmtINR(it.margin)}</td>
															<td>${fmtINR(it.net_profit)}</td>
														</tr>
													`).join('')}
												</tbody>
											</table>
										</div>
									</div>
								`).join('')}
							</div>
						</div>
					`;
				}).join('')}
			</div>
		`;

		panel.querySelectorAll('[data-cust-toggle]').forEach(el => {
			el.querySelector('.omd-dg-cust-row').addEventListener('click', () => {
				const oppsEl = el.querySelector('.omd-dg-opps');
				const chevron = el.querySelector('.omd-dg-chevron');
				const isOpen = oppsEl.style.display !== 'none';
				oppsEl.style.display = isOpen ? 'none' : '';
				chevron.textContent = isOpen ? '▸' : '▾';
			});
		});
		panel.querySelectorAll('[data-opp-toggle]').forEach(el => {
			el.querySelector('.omd-dg-opp-row').addEventListener('click', (e) => {
				e.stopPropagation();
				const itemsEl = el.querySelector('.omd-dg-items');
				const chevron = el.querySelector('.omd-dg-chevron-sm');
				const isOpen = itemsEl.style.display !== 'none';
				itemsEl.style.display = isOpen ? 'none' : '';
				chevron.textContent = isOpen ? '▸' : '▾';
			});
		});

		const foot = document.createElement('div');
		foot.className = 'omd-drill-foot';
		foot.textContent = total > rows.length ? `Showing ${rows.length} of ${total} — refine filters to see more` : `Showing all ${total}`;
		panel.appendChild(foot);

		const searchInput = panel.querySelector('.omd-dg-search');
		const custBlocks = panel.querySelectorAll('#omd-dg-groups-list > .omd-dg-cust');
		searchInput.addEventListener('input', () => {
			const q = searchInput.value.trim().toLowerCase();
			custBlocks.forEach(block => {
				const name = block.querySelector('.omd-dg-cust-name').textContent.toLowerCase();
				block.style.display = name.includes(q) ? '' : 'none';
			});
		});
	}

	function renderKPIs(data) {
		console.log('RENDER KPIS VERSION CHECK 123');
		const weekly = root.querySelector('#omd-kpis-weekly');
		const monthly = root.querySelector('#omd-kpis-monthly');

		weekly.innerHTML =
		kpiCardHtml({
			cls: 'omd-won', icon: 'ti-trophy', label: 'Last Week',
			splitGroups: [
				{ big: true, items: [
					{ tag: 'Won', tagCls: 'omd-won-tag', value: data.last_week.won.value, qty: data.last_week.won.qty, drill: { title: 'Last Week — Won', period: 'last_week', segment: 'won' } },
					{ tag: 'Won — New', tagCls: 'omd-new-tag', value: data.last_week.won_new.value, qty: data.last_week.won_new.qty, drill: { title: 'Last Week — Won — New', period: 'last_week', segment: 'won', opp_type: 'new' } },
					{ tag: 'Won — Renewal', tagCls: 'omd-renewal-tag', value: data.last_week.won_renewal.value, qty: data.last_week.won_renewal.qty, drill: { title: 'Last Week — Won — Renewal', period: 'last_week', segment: 'won', opp_type: 'renewal' } },
				]},
				{ tight: true, items: [
					{ tag: 'Created', tagCls: 'omd-commit-tag', value: data.last_week.created.value, qty: data.last_week.created.qty, drill: { title: 'Last Week — Created', period: 'last_week', segment: 'created' } },
					{ tag: 'Created — New', tagCls: 'omd-new-tag', value: data.last_week.created_new.value, qty: data.last_week.created_new.qty, drill: { title: 'Last Week — Created — New', period: 'last_week', segment: 'created', opp_type: 'new' } },
					{ tag: 'Created — Renewal', tagCls: 'omd-renewal-tag', value: data.last_week.created_renewal.value, qty: data.last_week.created_renewal.qty, drill: { title: 'Last Week — Created — Renewal', period: 'last_week', segment: 'created', opp_type: 'renewal' } },
				]},
			]
		}) +
		kpiCardHtml({
		cls: 'omd-thisweek', icon: 'ti-calendar-week', label: 'This Week',
		splitGroups: [
			{ big: true, items: [
				{ tag: 'Won', tagCls: 'omd-won-tag', value: data.this_week.won.value, qty: data.this_week.won.qty, drill: { title: 'This Week — Won', period: 'this_week', segment: 'won' } },
				{ tag: 'Won — New', tagCls: 'omd-new-tag', value: data.this_week.won_new.value, qty: data.this_week.won_new.qty, drill: { title: 'This Week — Won — New', period: 'this_week', segment: 'won', opp_type: 'new' } },
				{ tag: 'Won — Renewal', tagCls: 'omd-renewal-tag', value: data.this_week.won_renewal.value, qty: data.this_week.won_renewal.qty, drill: { title: 'This Week — Won — Renewal', period: 'this_week', segment: 'won', opp_type: 'renewal' } },
			]},
			{ tight: true, items: [
				{ tag: 'Committed', tagCls: 'omd-commit-tag', value: data.this_week.committed.value, qty: data.this_week.committed.qty, drill: { title: 'This Week — Committed', period: 'this_week', segment: 'committed' } },
				{ tag: 'Committed — New', tagCls: 'omd-new-tag', value: data.this_week.committed_new.value, qty: data.this_week.committed_new.qty, drill: { title: 'This Week — Committed — New', period: 'this_week', segment: 'committed', opp_type: 'new' } },
				{ tag: 'Committed — Renewal', tagCls: 'omd-renewal-tag', value: data.this_week.committed_renewal.value, qty: data.this_week.committed_renewal.qty, drill: { title: 'This Week — Committed — Renewal', period: 'this_week', segment: 'committed', opp_type: 'renewal' } },
			]},
			{ tight: true, items: [
				{ tag: 'Created', tagCls: 'omd-commit-tag', value: data.this_week.created.value, qty: data.this_week.created.qty, drill: { title: 'This Week — Created', period: 'this_week', segment: 'created' } },
				{ tag: 'Created — New', tagCls: 'omd-new-tag', value: data.this_week.created_new.value, qty: data.this_week.created_new.qty, drill: { title: 'This Week — Created — New', period: 'this_week', segment: 'created', opp_type: 'new' } },
				{ tag: 'Created — Renewal', tagCls: 'omd-renewal-tag', value: data.this_week.created_renewal.value, qty: data.this_week.created_renewal.qty, drill: { title: 'This Week — Created — Renewal', period: 'this_week', segment: 'created', opp_type: 'renewal' } },
			]},
			]
		}) +
			kpiCardHtml({
				cls: 'omd-committed', icon: 'ti-calendar-event', label: 'Next Week Committed',
				valueQty: data.next_week.total,
				mainDrill: { title: 'Next Week — Committed', period: 'next_week', segment: 'committed' },
				splitGroups: [{
					tight: true, items: [
						{ tag: 'New', tagCls: 'omd-new-tag', value: data.next_week.new.value, qty: data.next_week.new.qty, drill: { title: 'Next Week — Committed — New', period: 'next_week', segment: 'committed', opp_type: 'new' } },
						{ tag: 'Renewal/Addl.', tagCls: 'omd-renewal-tag', value: data.next_week.renewal.value, qty: data.next_week.renewal.qty, drill: { title: 'Next Week — Committed — Renewal/Addl.', period: 'next_week', segment: 'committed', opp_type: 'renewal' } },
					]
				}]
			});

		monthly.innerHTML =
		kpiCardHtml({
			icon: 'ti-chart-bar', label: 'This Month',
			splitGroups: [
				{ big: true, items: [
					{ tag: 'Won', tagCls: 'omd-won-tag', value: data.this_month.won.value, qty: data.this_month.won.qty, drill: { title: 'This Month — Won', period: 'this_month', segment: 'won' } },
					{ tag: 'Won — New', tagCls: 'omd-new-tag', value: data.this_month.won_new.value, qty: data.this_month.won_new.qty, drill: { title: 'This Month — Won — New', period: 'this_month', segment: 'won', opp_type: 'new' } },
					{ tag: 'Won — Renewal', tagCls: 'omd-renewal-tag', value: data.this_month.won_renewal.value, qty: data.this_month.won_renewal.qty, drill: { title: 'This Month — Won — Renewal', period: 'this_month', segment: 'won', opp_type: 'renewal' } },
				]},
				{ tight: true, items: [
					{ tag: 'Committed', tagCls: 'omd-commit-tag', value: data.this_month.committed.value, qty: data.this_month.committed.qty, drill: { title: 'This Month — Committed', period: 'this_month', segment: 'committed' } },
					{ tag: 'Committed — New', tagCls: 'omd-new-tag', value: data.this_month.committed_new.value, qty: data.this_month.committed_new.qty, drill: { title: 'This Month — Committed — New', period: 'this_month', segment: 'committed', opp_type: 'new' } },
					{ tag: 'Committed — Renewal', tagCls: 'omd-renewal-tag', value: data.this_month.committed_renewal.value, qty: data.this_month.committed_renewal.qty, drill: { title: 'This Month — Committed — Renewal', period: 'this_month', segment: 'committed', opp_type: 'renewal' } },
				]},
				{ tight: true, items: [
					{ tag: 'Created', tagCls: 'omd-commit-tag', value: data.this_month.created.value, qty: data.this_month.created.qty, drill: { title: 'This Month — Created', period: 'this_month', segment: 'created' } },
					{ tag: 'Created — New', tagCls: 'omd-new-tag', value: data.this_month.created_new.value, qty: data.this_month.created_new.qty, drill: { title: 'This Month — Created — New', period: 'this_month', segment: 'created', opp_type: 'new' } },
					{ tag: 'Created — Renewal', tagCls: 'omd-renewal-tag', value: data.this_month.created_renewal.value, qty: data.this_month.created_renewal.qty, drill: { title: 'This Month — Created — Renewal', period: 'this_month', segment: 'created', opp_type: 'renewal' } },
				]},
			]
		}) +
		kpiCardHtml({
			icon: 'ti-calendar-due', label: 'Next Month',
			valueQty: data.next_month.total,
			mainDrill: { title: 'Next Month', period: 'next_month', segment: 'committed' },
			splitGroups: [{
				tight: true, items: [
					{ tag: 'New', tagCls: 'omd-new-tag', value: data.next_month.new.value, qty: data.next_month.new.qty, drill: { title: 'Next Month — New', period: 'next_month', segment: 'committed', opp_type: 'new' } },
					{ tag: 'Renewal/Addl.', tagCls: 'omd-renewal-tag', value: data.next_month.renewal.value, qty: data.next_month.renewal.qty, drill: { title: 'Next Month — Renewal/Addl.', period: 'next_month', segment: 'committed', opp_type: 'renewal' } },
				]
			}]
		});
		}

		// ---------- period view (weekly / monthly / quarterly / yearly) ----------
		let currentGranularity = 'weekly';
		let periodOffset = 0;
		let latestPeriods = null;

		const GRANULARITY_PAGE_SIZE = {
			weekly: 4,
			monthly: 4,
			quarterly: 4,
			yearly: 3,
		};

		const GRANULARITY_HEADINGS = {
		weekly: n => `Week-wise View — FY26 (W1–W${n})`,
		monthly: n => `Month-wise View — FY26 (M1–M${n})`,
		quarterly: n => `Quarter-wise View — FY26 (Q1–Q${n})`,
		yearly: n => `Year-wise View (${n} FY${n > 1 ? 's' : ''})`,
	};

	function updateSectionHeading() {
		const headingEl = root.querySelector('.omd-section-head h2');
		if (!headingEl || !latestPeriods) return;
		const fn = GRANULARITY_HEADINGS[currentGranularity];
		if (fn) headingEl.textContent = fn(latestPeriods.length);
	}

		function loadPeriodView() {
			frappe.call({
				method: OMD_API + '.get_period_view',
				args: {
					scope: currentScope,
					brand: joinMulti(currentBrand),
					sales_person: joinMulti(currentSalesPerson),
					granularity: currentGranularity,
				},
				callback: r => {
					latestPeriods = r.message || [];
					periodOffset = 0;
					const today = new Date();
					const idx = latestPeriods.findIndex(p => today >= new Date(p.start) && today <= new Date(p.end));
					if (idx >= 0) {
						const pageSize = GRANULARITY_PAGE_SIZE[currentGranularity];
						periodOffset = Math.min(idx, Math.max(0, latestPeriods.length - pageSize));
					}
					updateSectionHeading();
					drawPeriods();
				},
			});
		}

		function drawPeriods() {
			const grid = root.querySelector('#omd-weeks-grid');
			const pageSize = GRANULARITY_PAGE_SIZE[currentGranularity];
			const periods = latestPeriods || [];
			const today = new Date();
			const currentPeriod = periods.find(p => new Date(p.start) <= today && today <= new Date(p.end));

			grid.innerHTML = '';
			const slice = periods.slice(periodOffset, periodOffset + pageSize);
			const maxVal = Math.max(...periods.map(p => Math.max(p.won.value, p.committed.value)), 1);

			slice.forEach(p => {
				const wonPct = (p.won.value / maxVal * 100).toFixed(0);
				const commitPct = (p.committed.value / maxVal * 100).toFixed(0);
				const isCurrent = currentPeriod && p.label === currentPeriod.label;
				grid.insertAdjacentHTML('beforeend', `
					<div class="omd-week-card${isCurrent ? ' omd-week-current' : ''}">
						<div class="omd-wk-label">${p.label}${isCurrent ? ' <span class="omd-wk-now">· NOW</span>' : ''}</div>
						<div class="omd-wk-dates">${fmtDate(p.start)} – ${fmtDate(p.end)}</div>
						<div class="omd-bar-row omd-clickable" data-drill="${p.label} (${fmtDate(p.start)}–${fmtDate(p.end)}) — Won" data-period-start="${p.start}" data-period-end="${p.end}" data-segment="won">
							<div class="omd-bar-tag">Won</div>
							<div class="omd-bar-track"><div class="omd-bar-fill omd-won" style="width:${wonPct}%"></div></div>
							<div class="omd-bar-val">${fmtINR(p.won.value)}</div>
						</div>
						<div class="omd-bar-row omd-clickable" data-drill="${p.label} (${fmtDate(p.start)}–${fmtDate(p.end)}) — Committed" data-period-start="${p.start}" data-period-end="${p.end}" data-segment="committed">
							<div class="omd-bar-tag">Committed</div>
							<div class="omd-bar-track"><div class="omd-bar-fill omd-commit" style="width:${commitPct}%"></div></div>
							<div class="omd-bar-val">${fmtINR(p.committed.value)}</div>
						</div>
					</div>
				`);
			});

			if (slice.length) {
				root.querySelector('#omd-wk-range').textContent = pageSize >= periods.length
					? `${slice[0].label} – ${slice[slice.length - 1].label}`
					: `${fmtDate(slice[0].start)} – ${fmtDate(slice[slice.length - 1].end)}`;
			}

			const navNeeded = periods.length > pageSize;
			root.querySelector('#omd-wk-prev').style.display = navNeeded ? '' : 'none';
			root.querySelector('#omd-wk-next').style.display = navNeeded ? '' : 'none';
			root.querySelector('#omd-wk-prev').disabled = periodOffset === 0;
			root.querySelector('#omd-wk-next').disabled = periodOffset + pageSize >= periods.length;
		}

		root.querySelector('#omd-wk-prev').onclick = () => {
			const pageSize = GRANULARITY_PAGE_SIZE[currentGranularity];
			periodOffset = Math.max(0, periodOffset - pageSize);
			drawPeriods();
		};
		root.querySelector('#omd-wk-next').onclick = () => {
			const pageSize = GRANULARITY_PAGE_SIZE[currentGranularity];
			periodOffset = Math.min((latestPeriods || []).length - pageSize, periodOffset + pageSize);
			drawPeriods();
		};

		root.querySelectorAll('#omd-granularity-toggle button').forEach(btn => {
			btn.addEventListener('click', () => {
				root.querySelectorAll('#omd-granularity-toggle button').forEach(b => b.classList.remove('active'));
				btn.classList.add('active');
				currentGranularity = btn.dataset.granularity;
				loadPeriodView();
			});
		});

		// ---------- brand donuts ----------
		// ---------- brand bars ----------
		function renderDonuts(data) {
		const grid = root.querySelector('#omd-donut-grid');
		grid.innerHTML = '';
		const metrics = [
			{ key: 'last_week_won', label: 'Last Week Won', period: 'last_week', segment: 'won' },
			{ key: 'next_week_committed', label: 'Next Week Committed', period: 'next_week', segment: 'committed' },
			{ key: 'this_month', label: 'This Month', period: 'this_month', segment: 'committed' },
			{ key: 'next_month', label: 'Next Month', period: 'next_month', segment: 'committed' },
		];
		metrics.forEach(metric => {
			const split = data.brand_split[metric.key] || {};
			const brands = Object.keys(split).filter(b => (split[b].value || 0) > 0);
			if (!brands.length) {
				grid.insertAdjacentHTML('beforeend', `
					<div class="omd-donut-card">
						<h3>${metric.label}</h3>
						<div class="omd-sub" style="padding:20px 0;">No data</div>
					</div>
				`);
				return;
			}
			brands.sort((a, b) => (split[b].value || 0) - (split[a].value || 0));
			const maxVal = Math.max(...brands.map(b => split[b].value || 0), 1);

			grid.insertAdjacentHTML('beforeend', `
				<div class="omd-donut-card">
					<h3>${metric.label}</h3>
					<div class="omd-brand-bars">
						${brands.map((b, i) => {
							const pct = Math.max(18, (split[b].value / maxVal * 100));
							return `
								<div class="omd-clickable" data-drill="${metric.label} — ${b}" data-period="${metric.period}" data-segment="${metric.segment}" data-brand="${b}" style="display:flex;align-items:center;gap:8px;">
									<div style="position:relative;flex:1;height:22px;background:var(--omd-bg);border-radius:5px;overflow:hidden;">
										<div style="position:absolute;left:0;top:0;bottom:0;width:${pct}%;background:${BRAND_COLORS[i % BRAND_COLORS.length]};"></div>
										<div style="position:relative;height:100%;display:flex;align-items:center;padding-left:8px;font-size:10.5px;color:#fff;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${b}">${b}</div>
									</div>
									<div style="width:76px;flex-shrink:0;text-align:right;font-size:11px;font-weight:700;">${fmtINR(split[b].value)}</div>
								</div>
							`;
						}).join('')}
					</div>
				</div>
			`);
		});
	}

	function renderNewCustomers(data) {
		const grid = root.querySelector('#omd-kpis-newcust');
		if (!grid || !data) return;

		function changeHtml(pct) {
			if (pct == null) return '';
			return pct >= 0
				? `<span class="omd-kpi-badge" style="color:#178a5f;background:rgba(31,177,122,.12);border-color:transparent;"><i class="ti ti-caret-up-filled"></i> ${pct}%</span>`
				: `<span class="omd-kpi-badge" style="color:#c0392b;background:rgba(230,88,79,.12);border-color:transparent;"><i class="ti ti-caret-down-filled"></i> ${Math.abs(pct)}%</span>`;
		}

		function sectionHtml(heading, d, period, tight) {
			return `
				<div style="${tight ? 'margin-top:10px;padding-top:10px;border-top:1px dashed var(--omd-line);' : 'margin-top:12px;'}">
					<div style="font-size:11px;font-weight:700;color:var(--omd-sub);text-transform:uppercase;letter-spacing:.03em;margin-bottom:6px;">${heading}</div>
					<div class="omd-kpi-split">
						<div class="omd-kpi-split-item omd-clickable" data-drill="${heading} — New Customer Records" data-period="${period}" data-newcust="records">
							<span class="omd-kpi-split-tag omd-commit-tag">New Records</span>
							<span class="omd-kpi-split-val-sm">${d.new_records}</span>
							<span class="omd-kpi-split-qty">was ${d.new_records_prev} ${changeHtml(d.new_records_change)}</span>
						</div>
						<div class="omd-kpi-split-item omd-clickable" data-drill="${heading} — First-Time Buyers" data-period="${period}" data-newcust="buyers">
							<span class="omd-kpi-split-tag omd-won-tag">First-Time Buyers</span>
							<span class="omd-kpi-split-val-sm">${d.first_time_buyers}</span>
							<span class="omd-kpi-split-qty">was ${d.first_time_buyers_prev} ${changeHtml(d.first_time_buyers_change)}</span>
						</div>
					</div>
				</div>
			`;
		}

		grid.innerHTML = `
			<div class="omd-kpi">
				<div class="omd-kpi-icon"><i class="ti ti-user-plus"></i></div>
				<div class="omd-kpi-label">New Customers</div>
				${sectionHtml('This Month', data.this_month, 'this_month', false)}
				${sectionHtml('This Week', data.this_week, 'this_week', true)}
			</div>
		`;
	}

	function renderRenewals(data) {
		const grid = root.querySelector('#omd-kpis-renewals');
		if (!grid || !data) return;

		function cardHtml(label, icon, cls, segment, d) {
			return `
				<div class="omd-kpi ${cls} omd-clickable" data-drill="${label}" data-renewal-segment="${segment}">
					<div class="omd-kpi-icon"><i class="ti ${icon}"></i></div>
					<div class="omd-kpi-label">${label}</div>
					<div class="omd-kpi-value">${fmtINR(d.value)}</div>
					<div class="omd-kpi-qty">${d.qty} renewal${d.qty === 1 ? '' : 's'}</div>
				</div>
			`;
		}

		grid.innerHTML =
			cardHtml('This Month Renewals', 'ti-refresh', 'omd-committed', 'this_month', data.this_month) +
			cardHtml('New Created', 'ti-plus', '', 'new_created', data.new_created) +
			cardHtml('Overdue', 'ti-alert-triangle', '', 'overdue', data.overdue);
	}

	function loadRenewals() {
		frappe.call({
			method: OMD_API + '.get_renewals_data',
			callback: r => renderRenewals(r.message),
		});
	}

	function loadNewCustomers() {
		frappe.call({
			method: OMD_API + '.get_new_customers_data',
			args: { scope: currentScope, sales_person: joinMulti(currentSalesPerson) },
			callback: r => renderNewCustomers(r.message),
		});
	}

	// ---------- funnel ----------
	// ---------- funnel (fixed-taper SVG shape, external labels) ----------
	function renderFunnel(data) {
		const wrap = root.querySelector('#omd-funnel');
		wrap.innerHTML = '';
		const stages = data.funnel;
		const n = stages.length;
		const labelColW = 170;
		const shapeW = 460;
		const svgW = labelColW + shapeW;
		const rowH = 24;
		const svgH = n * rowH;
		const maxTaperPerSide = 160;

		let svgParts = '';
		stages.forEach((s, i) => {
			const y0 = i * rowH;
			const y1 = y0 + rowH;
			const topInset = (maxTaperPerSide / n) * i;
			const botInset = (maxTaperPerSide / n) * (i + 1);
			const x0t = labelColW + topInset, x1t = labelColW + shapeW - topInset;
			const x0b = labelColW + botInset, x1b = labelColW + shapeW - botInset;
			const midY = (y0 + y1) / 2;

			svgParts += `
				<text x="${labelColW - 12}" y="${midY + 4}" text-anchor="end" class="omd-nf-svg-extlabel omd-clickable"
					data-drill="${s.name} — Stage" data-stage="${s.name}">${s.name}</text>
				<polygon points="${x0t},${y0} ${x1t},${y0} ${x1b},${y1} ${x0b},${y1}"
					fill="${s.color}" class="omd-nf-svg-band omd-clickable"
					data-drill="${s.name} — Stage" data-stage="${s.name}"></polygon>
				<text x="${labelColW + shapeW / 2}" y="${midY + 4}" text-anchor="middle" class="omd-nf-svg-meta">${fmtINR(s.value)} · ${s.qty} opp ${s.change_pct != null ? (s.is_drop ? '▼' : '▲') + ' ' + s.change_pct + '%' : ''}</text>
			`;
		});

		wrap.innerHTML = `<svg viewBox="0 0 ${svgW} ${svgH}" style="width:75%;height:auto;display:block;margin:0 auto;">${svgParts}</svg>`;
	}

	// ---------- Activity: Calls / Appointments created per period ----------
	// function renderActivity(data) {
	// 	const grid = root.querySelector('#omd-activity-grid');
	// 	if (!grid) return;
	// 	const periods = [
	// 		{ key: 'last_week', label: 'Last Week' },
	// 		{ key: 'this_week', label: 'This Week' },
	// 		{ key: 'next_week', label: 'Next Week' },
	// 		{ key: 'this_month', label: 'This Month' },
	// 		{ key: 'next_month', label: 'Next Month' },
	// 	];
	// 	const activity = data.activity || {};
	// 	grid.innerHTML = periods.map(p => {
	// 		const a = activity[p.key] || { calls: 0, appointments: 0 };
	// 		return `
	// 			<div class="omd-activity-card">
	// 				<div class="omd-activity-period">${p.label}</div>
	// 				<div class="omd-activity-stats">
	// 					<div class="omd-activity-stat">
	// 						<i class="ti ti-phone-call"></i>
	// 						<span class="omd-activity-val">${a.calls}</span>
	// 						<span class="omd-activity-lbl">Calls</span>
	// 					</div>
	// 					<div class="omd-activity-stat">
	// 						<i class="ti ti-calendar-time"></i>
	// 						<span class="omd-activity-val">${a.appointments}</span>
	// 						<span class="omd-activity-lbl">Appointments</span>
	// 					</div>
	// 				</div>
	// 			</div>
	// 		`;
	// 	}).join('');
	// }

	// ---------- drill-down (real data via get_drill_down) ----------
	function getInsertionPoint(el) {
    const topRow = el.closest('.omd-kpis-row-top');
    if (topRow) return topRow;
    const gridParent = el.closest('.omd-kpis-weekly, .omd-weeks-grid, .omd-donut-grid, .omd-activity-grid, #omd-kpis-renewals');
    if (gridParent) return gridParent;
    if (el.closest('#omd-funnel')) return el.closest('#omd-funnel');
    return el.closest('.omd-nf-row');
}

	function buildLoadingPanel(title) {
		const panel = document.createElement('div');
		panel.className = 'omd-drill-panel';
		panel.innerHTML = `
			<div class="omd-drill-head">
				<div><h4>${title}</h4><div class="omd-sub">Loading…</div></div>
				<button class="omd-drill-close"><i class="ti ti-x"></i></button>
			</div>
			<div class="omd-drill-body"><div style="padding:16px;color:var(--omd-sub);font-size:12.5px;">Fetching opportunities…</div></div>
		`;
		panel.querySelector('.omd-drill-close').addEventListener('click', () => panel.remove());
		return panel;
	}

	function fillPanel(panel, title, resp) {
		const rows = (resp && resp.rows) || [];
		const total = (resp && resp.total) || 0;
		panel.querySelector('.omd-drill-head .omd-sub').textContent = `${total} item${total === 1 ? '' : 's'}`;
		panel.querySelector('.omd-drill-body').innerHTML = `
			<table class="omd-drill-table">
				<thead>
					<tr>
						<th>Opportunity / Customer</th><th>Item</th>
						<th>Qty</th><th>Rate</th><th>Selling Amt</th><th>Buying Amt</th>
						<th>ORC Amt</th><th>Margin</th><th>Net Profit</th>
					</tr>
				</thead>
				<tbody>
					${rows.map(r => `
						<tr>
							<td>
								<div class="omd-drill-opp" onclick="frappe.set_route('opp-list', '${r.opportunity}')">${r.opportunity || ''}</div>
								<div class="omd-drill-sub">${r.customer || ''}</div>
							</td>
							<td>
								<div class="omd-drill-itemcode">${r.item_name || ''}</div>
								<div class="omd-drill-sub">
									${r.item_code || ''}
									${r.brand ? '<span class="omd-drill-brand"> · ' + r.brand + '</span>' : ''}
								</div>
							</td>
							<td>${r.qty != null ? r.qty : ''}</td>
							<td>${fmtINR(r.rate)}</td>
							<td>${fmtINR(r.amount)}</td>
							<td>${fmtINR(r.buying_amount)}</td>
							<td>${fmtINR(r.orc_amount)}</td>
							<td>${fmtINR(r.margin)}</td>
							<td>${fmtINR(r.net_profit)}</td>
						</tr>
					`).join('')}
				</tbody>
			</table>
		`;
		const foot = document.createElement('div');
		foot.className = 'omd-drill-foot';
		foot.textContent = total > rows.length ? `Showing ${rows.length} of ${total} — refine filters to see more` : `Showing all ${total}`;
		panel.appendChild(foot);
	}

	if (!window.__omdDrillBound) {
		window.__omdDrillBound = true;
		document.addEventListener('click', e => {
			const trigger = e.target.closest('[data-drill]');
			if (!trigger || !trigger.closest('.omd-page')) return;

			const insertionPoint = getInsertionPoint(trigger);
			if (!insertionPoint) return;

			const existing = insertionPoint.nextElementSibling;
			const alreadyOpenForThis = existing && existing.classList.contains('omd-drill-panel') && existing.dataset.forTitle === trigger.dataset.drill;

			document.querySelectorAll('.omd-drill-panel').forEach(p => p.remove());
			document.querySelectorAll('.omd-drill-active').forEach(el => el.classList.remove('omd-drill-active'));
			if (alreadyOpenForThis) return;

			trigger.classList.add('omd-drill-active');
			const title = trigger.dataset.drill;
			const panel = buildLoadingPanel(title);
			panel.dataset.forTitle = title;
			insertionPoint.insertAdjacentElement('afterend', panel);

			if (trigger.dataset.actKind) {
	frappe.call({
		method: OMD_API + '.get_activity_drill_down',
		args: {
			scope: window.__omdCurrentScope ? window.__omdCurrentScope() : 'team',
			sales_person: window.__omdCurrentSalesPerson ? window.__omdCurrentSalesPerson() : null,
			period: trigger.dataset.actPeriod || null,
			kind: trigger.dataset.actKind,
		},
		callback: r => fillActivityPanel(panel, title, r.message),
		error: () => fillActivityPanel(panel, title, { rows: [], total: 0, kind: trigger.dataset.actKind }),
	});
	return;
}

if (trigger.dataset.newcust) {
	frappe.call({
		method: OMD_API + '.get_new_customers_drill_down',
		args: {
			scope: window.__omdCurrentScope ? window.__omdCurrentScope() : 'team',
			sales_person: window.__omdCurrentSalesPerson ? window.__omdCurrentSalesPerson() : null,
			period: trigger.dataset.period || null,
			kind: trigger.dataset.newcust,
		},
		callback: r => fillNewCustomerPanel(panel, title, r.message),
		error: () => fillNewCustomerPanel(panel, title, { rows: [], total: 0, kind: trigger.dataset.newcust }),
	});
	return;
}
if (trigger.dataset.renewalSegment) {
	frappe.call({
		method: OMD_API + '.get_renewals_drill_down',
		args: { segment: trigger.dataset.renewalSegment },
		callback: r => fillRenewalPanel(panel, title, r.message),
		error: () => fillRenewalPanel(panel, title, { rows: [], total: 0 }),
	});
	return;
}

			const useGrouped = trigger.dataset.period === 'this_month';
			frappe.call({
				method: OMD_API + '.get_drill_down',
				args: {
					scope: window.__omdCurrentScope ? window.__omdCurrentScope() : 'team',
					brand: trigger.dataset.brand || (window.__omdCurrentBrand ? window.__omdCurrentBrand() : null),
					sales_person: window.__omdCurrentSalesPerson ? window.__omdCurrentSalesPerson() : null,
					period: trigger.dataset.period || null,
					segment: trigger.dataset.segment || null,
					opp_type: trigger.dataset.oppType || null,
					wk: trigger.dataset.wk || null,
					stage: trigger.dataset.stage || null,
				},
				callback: r => useGrouped ? fillPanelGrouped(panel, title, r.message) : fillPanel(panel, title, r.message),
				error: () => useGrouped ? fillPanelGrouped(panel, title, { rows: [], total: 0 }) : fillPanel(panel, title, { rows: [], total: 0 }),
			});
		});
	}
	window.__omdCurrentScope = () => currentScope;
	window.__omdCurrentBrand = () => joinMulti(currentBrand);
	window.__omdCurrentSalesPerson = () => joinMulti(currentSalesPerson);

	
	const ACTIVITY_PERIODS = [
	{ key: 'last_week', label: 'Last Week' },
	{ key: 'this_week', label: 'This Week' },
	{ key: 'next_week', label: 'Next Week' },
	{ key: 'this_month', label: 'This Month' },
	{ key: 'next_month', label: 'Next Month' },
];
const ACTIVITY_GRADIENTS = [
	'linear-gradient(135deg,#3b7ef8,#2f4de0)',
	'linear-gradient(135deg,#1fb17a,#0e8a5c)',
	'linear-gradient(135deg,#f5a623,#d9820a)',
	'linear-gradient(135deg,#e6584f,#c73e35)',
	'linear-gradient(135deg,#8b5cf6,#6d3fd1)',
];

function renderActivity(activity) {
	const grid = root.querySelector('#omd-activity-grid');
	if (!grid) return;
	grid.innerHTML = ACTIVITY_PERIODS.map((p, i) => {
		const a = (activity && activity[p.key]) || { calls: 0, appointments: 0 };
		return `
			<div class="omd-activity-card">
				<div class="omd-act-label">${p.label}</div>
				<div class="omd-act-row omd-clickable" data-drill="${p.label} — Calls" data-act-period="${p.key}" data-act-kind="calls">
					<div class="omd-act-icon"><i class="ti ti-phone"></i></div>
					<div><div class="omd-act-val">${a.calls}</div><div class="omd-act-name">Calls</div></div>
				</div>
				<div class="omd-act-row omd-clickable" data-drill="${p.label} — Appointments" data-act-period="${p.key}" data-act-kind="appointments">
					<div class="omd-act-icon"><i class="ti ti-calendar-event"></i></div>
					<div><div class="omd-act-val">${a.appointments}</div><div class="omd-act-name">Appointments</div></div>
				</div>
			</div>
		`;
	}).join('');
}


function fillNewCustomerPanel(panel, title, resp) {
	const rows = (resp && resp.rows) || [];
	const total = (resp && resp.total) || 0;
	panel.querySelector('.omd-drill-head .omd-sub').textContent = `${total} customer${total === 1 ? '' : 's'}`;
	panel.querySelector('.omd-drill-body').innerHTML = `
		<table class="omd-drill-table">
			<thead><tr><th>Customer</th><th>ID</th><th>Created</th></tr></thead>
			<tbody>
				${rows.map(r => `
					<tr>
						<td><span class="omd-drill-opp" onclick="frappe.set_route('customer-ui', '${r.name}')">${r.customer_name || r.name || ''}</span></td>
						<td class="omd-drill-sub">${r.name || ''}</td>
						<td>${r.creation ? fmtDate(String(r.creation).replace(' ', 'T')) : ''}</td>
					</tr>
				`).join('')}
			</tbody>
		</table>
	`;
	const foot = document.createElement('div');
	foot.className = 'omd-drill-foot';
	foot.textContent = total > rows.length ? `Showing ${rows.length} of ${total} — refine filters to see more` : `Showing all ${total}`;
	panel.appendChild(foot);
}

function fmtDateFull(iso) {
		const d = new Date(iso);
		return `${d.getDate()} ${DAY_NAMES[d.getMonth()]} ${d.getFullYear()}`;
	}

function fillRenewalPanel(panel, title, resp) {
	const rows = (resp && resp.rows) || [];
	const total = (resp && resp.total) || 0;
	panel.querySelector('.omd-drill-head .omd-sub').textContent = `${total} renewal${total === 1 ? '' : 's'}`;
	panel.querySelector('.omd-drill-body').innerHTML = `
		<table class="omd-drill-table">
			<thead><tr><th>Renewal</th><th>Customer</th><th>Owner</th><th>Start</th><th>End</th><th>Amount</th><th>Status</th></tr></thead>
			<tbody>
				${rows.map(r => `
					<tr>
						<td><span class="omd-drill-opp" onclick="frappe.set_route('renewals', '${r.name}')">${r.name || ''}</span></td>
						<td>${r.customer_name || ''}</td>
						<td class="omd-drill-sub">${r.renewal_owner || ''}</td>
						<td>${r.start_date ? fmtDateFull(r.start_date) : ''}</td>
						<td>${r.end_date ? fmtDateFull(r.end_date) : ''}</td>
						<td>${fmtINR(r.total_amount)}</td>
						<td>${r.status || ''}</td>
					</tr>
				`).join('')}
			</tbody>
		</table>
	`;
	const foot = document.createElement('div');
	foot.className = 'omd-drill-foot';
	foot.textContent = total > rows.length ? `Showing ${rows.length} of ${total} — refine filters to see more` : `Showing all ${total}`;
	panel.appendChild(foot);
}

function fillActivityPanel(panel, title, resp) {
	const rows = (resp && resp.rows) || [];
	const total = (resp && resp.total) || 0;
	const kind = (resp && resp.kind) || 'calls';
	panel.querySelector('.omd-drill-head .omd-sub').textContent = `${total} ${kind}`;
	const extraCols = kind === 'calls' ? '<th>Duration</th>' : '<th>Customer</th><th>Scheduled</th>';
	panel.querySelector('.omd-drill-body').innerHTML = `
		<table class="omd-drill-table">
			<thead><tr><th>ID</th><th>Status</th><th>Owner</th>${extraCols}<th>Created</th></tr></thead>
			<tbody>
				${rows.map(r => `
	<tr>
		<td>${kind === 'calls'
			? `<span class="omd-drill-opp" onclick="frappe.set_route('call-list', '${r.name}')">${r.name || ''}</span>`
			: `<span class="omd-drill-opp" onclick="frappe.set_route('Appointment', '${r.name}')">${r.name || ''}</span>`}</td>
		<td>${r.status || ''}</td>
		<td>${r.owner || ''}</td>
		${kind === 'calls'
			? ''
			: `<td>${r.customer_name || ''}</td><td>${r.scheduled_time ? fmtDate(String(r.scheduled_time).replace(' ', 'T')) : ''}</td>`}
		<td>${r.creation ? fmtDate(r.creation.replace(' ', 'T')) : ''}</td>
	</tr>
`).join('')}
			</tbody>
		</table>
	`;
	const foot = document.createElement('div');
	foot.className = 'omd-drill-foot';
	foot.textContent = total > rows.length ? `Showing ${rows.length} of ${total} — refine filters to see more` : `Showing all ${total}`;
	panel.appendChild(foot);
}

function loadActivity() {
	frappe.call({
		method: OMD_API + '.get_activity_data',
		args: { scope: currentScope, sales_person: currentSalesPerson },
		callback: r => renderActivity(r.message),
	});
}


	
	// ---------- load + render everything ----------
	function loadDashboard() {
		frappe.call({
			method: OMD_API + '.get_dashboard_data',
			args: { scope: currentScope, brand: joinMulti(currentBrand), sales_person: joinMulti(currentSalesPerson) },
			callback: r => {
				latestData = r.message;
				renderKPIs(latestData);
				renderDonuts(latestData);
				renderFunnel(latestData);
				renderActivity(latestData.activity);
			},
		});
		loadPeriodView();
	}
	loadDashboard();
	loadActivity();
	loadNewCustomers();
	loadRenewals();
}