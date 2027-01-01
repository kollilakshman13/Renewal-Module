frappe.pages['opp-insights'].on_page_load = function (wrapper) {
	new customerlistpage(wrapper);
};

frappe.pages['opp-insights'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "opp-insights");
	ensureCustomerListAssets();
	bindCustomerListModalCloseHandlers();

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
			if (!frappe.opp_insights_page || frappe.opp_insights_page.wrapper !== pageWrapper) {
				frappe.opp_insights_page = new customerlistpage(pageWrapper);
			}
			frappe.opp_insights_page.render();
		});
	});
};

function ensureCustomerListAssets() {
	if (!document.querySelector('link[data-opp-insights-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
		link.setAttribute("data-opp-insights-fonts", "1");
		document.head.appendChild(link);
	}

	if (!document.querySelector('link[data-opp-insights-tabler-icons="1"]')) {
		const tabler = document.createElement("link");
		tabler.rel = "stylesheet";
		tabler.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css";
		tabler.setAttribute("data-opp-insights-tabler-icons", "1");
		document.head.appendChild(tabler);
	}
}

let customerListModalCloseHandlersBound = false;

/**
 * Attaches global click and keyboard (Escape) handlers to close any open
 * Bootstrap modals or Frappe msgprint dialogs that appear on this page.
 * Guards against double-binding with the `customerListModalCloseHandlersBound` flag.
 */
function bindCustomerListModalCloseHandlers() {
	if (customerListModalCloseHandlersBound) return;
	customerListModalCloseHandlersBound = true;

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
		.off("click.customerListModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']")
		.on("click.customerListModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']", function (e) {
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

class customerlistpage {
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
			$content.empty().append(frappe.render_template("opp_insights", {}));
			this.$content = $content;
			this.setActiveSidebar();
			initOppInsights($content[0]);
		};
		waitForContent();
	}

	

	setActiveSidebar() {
		const route = frappe.get_route();
		const baseRoute = route[0]; // "opp-insights"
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

const OI_API = "renewal_module.custom_module.page.opp_insights.opp_insights";
const OI_BRAND_COLORS = ['#3b7ef8', '#1fb17a', '#f5a623', '#e6584f', '#8b5cf6', '#0891b2', '#84cc16'];

function initOppInsights(root) {
	// The page container is shared and re-filled on every visit. Earlier visits' timers and
	// pending calls must not fetch, render or rewrite the URL with their old filters.
	const gen = (window.__oiGen = (window.__oiGen || 0) + 1);
	const isLive = () => gen === window.__oiGen && frappe.get_route()[0] === 'opp-insights';
	function fmtINR(v) {
		v = Math.round(v || 0);
		return '₹' + v.toLocaleString('en-IN');
	}
	function fmtDate(iso) {
		const d = new Date(iso);
		const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
		return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
	}

	// Opportunity detail in Opp List V3
	function oppUrl(id) {
		const base = window.location.pathname.split('/opp-insights')[0]; // e.g. "/app"
		return `${base}/opp-list-v3/${encodeURIComponent(id)}`;
	}

	function getUrlFilterParams() {
		const params = new URLSearchParams(window.location.search);
		return {
			based_on: params.get('based_on'),
			timespan: params.get('timespan'),
			custom_from: params.get('custom_from'),
			custom_to: params.get('custom_to'),
			group_by: params.get('group_by'),
			sales_stage: params.get('sales_stage'),
			sales_person: params.get('sales_person'),
			brand: params.get('brand'),
			item_group: params.get('item_group'),
			opp_type: params.get('opp_type'),
			forecast: params.get('forecast'),
		};
	}

	function updateUrlFilterParams(values) {
		const params = new URLSearchParams(window.location.search);
		Object.entries(values).forEach(([key, val]) => {
			if (val) params.set(key, val); else params.delete(key);
		});
		const qs = params.toString();
		const newUrl = window.location.pathname + (qs ? '?' + qs : '') + window.location.hash;
		window.history.replaceState(null, '', newUrl);
	}

	let args = frappe.route_options || {};
	frappe.route_options = null; // consume once, avoid stale reuse on next visit
	const urlFilters = getUrlFilterParams(); // URL takes priority over route_options below

	// Filters sent by the Opportunity Dashboard click-through (?dash=...)
	let dashFilter = null;
	try {
		const raw = new URLSearchParams(window.location.search).get('dash');
		dashFilter = raw ? JSON.parse(raw) : null;
	} catch (e) { dashFilter = null; }
	// the dash link is complete: route_options may still hold filters from the previous page's URL
	if (dashFilter) args = {};
	// First visit from the dashboard: copy its filters into this page's own filter controls.
	// After that the controls are the source of truth (changing one updates the result);
	// `dp=1` in the URL marks that the copy was done, so a refresh keeps the user's changes.
	const hasDp = new URLSearchParams(window.location.search).get('dp') === '1';
	if (dashFilter && !hasDp) {
		const d = dashFilter;
		const pocStage = 'POC/Demos/Webinar/Session';
		const stages = (d.stages || []).map(x => (/POC|Demo/.test(x) ? pocStage : x));
		const brands = d.brand ? [d.brand] : (d.brands || []);
		const sps = d.person ? [d.person] : (d.sps || []);
		urlFilters.sales_stage = stages.join(',') || null;
		urlFilters.brand = brands.join(',') || null;
		urlFilters.item_group = d.item_group || null;
		// Dashboard split: "New" = New only, "Renewal" = Renewal + Additional + Add-on + Upgrade
		urlFilters.opp_type = d.opp_type === 'Renewal' ? '__renewal__' : (d.opp_type === 'New' ? '__new__' : ((d.opp_types || []).join(',') || null));
		urlFilters.sales_person = sps.join(',') || null;
		// the dashboards count won and lost items by Closure Date; the Review Dashboard has its own date rules
		const closedOnly = d.src !== 'review' && stages.length && stages.every(x => ['Closed Won', 'Closed Lost'].includes(x));
		urlFilters.based_on = d.created_from ? 'creation' : (closedOnly ? 'closure' : 'expected');
		urlFilters.forecast = (d.forecast === 'Include' || d.forecast === 'Exclude') ? d.forecast : null;
		const rf = d.created_from || d.from || (d.no_dates ? null : d.range_from);
		const rt = d.created_to || d.to || (d.no_dates ? null : d.range_to);
		if (rf && rt) {
			urlFilters.timespan = 'custom';
			urlFilters.custom_from = rf;
			urlFilters.custom_to = rt;
		} else {
			urlFilters.timespan = '';
		}
	}
	if (dashFilter) root.querySelector('#oi-timespan').value = urlFilters.timespan || '';
	function renderDashBanner() {
		const el = root.querySelector('#oi-subtitle');
		if (!dashFilter) { el.textContent = args.title || 'Full report'; return; }
		const d = dashFilter;
		// Only what the filter controls can't show goes in the chip
		const fixed = [d.scope_label || d.scope]
			.concat(d.age_min != null || d.age_max != null ? [`Open, ${d.age_min != null ? d.age_min : 0}${d.age_max != null ? '–' + d.age_max : '+'} days old`] : (d.open_only ? ['Open only'] : []))
			.concat(d.fixed || [])
			.filter(Boolean);
		el.innerHTML = `<span class="oi-dash-chip" title="${frappe.utils.escape_html(d.label || '')}">From ${d.src === 'review' ? 'Review Dashboard' : 'Opportunity Dashboard'} · ${frappe.utils.escape_html(fixed.join(' · '))}
			<a href="#" class="oi-dash-clear" title="Remove dashboard filter">&times;</a></span>`;
		el.querySelector('.oi-dash-clear').addEventListener('click', (e) => {
			e.preventDefault();
			dashFilter = null;
			const params = new URLSearchParams(window.location.search);
			params.delete('dash');
			params.delete('dp');
			const qs = params.toString();
			window.history.replaceState(null, '', window.location.pathname + (qs ? '?' + qs : ''));
			if (!root.querySelector('#oi-timespan').value) root.querySelector('#oi-timespan').value = 'this month';
			renderDashBanner();
			fetchReport(false);
		});
	}

	renderDashBanner();

		const OI_GROUP_KEY_FIELD = { customer: 'customer', brand: 'brand', sales_stage: 'sales_stage' };
		function groupRows(rows, groupBy) {
		const customers = {};
		const keyField = OI_GROUP_KEY_FIELD[groupBy] || 'customer';
		rows.forEach(r => {
			const custKey = r[keyField] || 'Unknown';
			if (!customers[custKey]) customers[custKey] = { opps: {}, total: 0, qtyTotal: 0, buyingTotal: 0, orcTotal: 0, marginTotal: 0, salesPersons: new Set() };
			const oppKey = r.opportunity || 'Unknown';
			if (!customers[custKey].opps[oppKey]) customers[custKey].opps[oppKey] = { items: [], total: 0, qtyTotal: 0, buyingTotal: 0, orcTotal: 0, marginTotal: 0, salesPerson: r.sales_person || '', subject: r.subject || '' };
			customers[custKey].opps[oppKey].items.push(r);
			customers[custKey].opps[oppKey].total += (r.amount || 0);
			customers[custKey].opps[oppKey].qtyTotal += (r.qty || 0);
			customers[custKey].opps[oppKey].buyingTotal += (r.buying_amount || 0);
			customers[custKey].opps[oppKey].orcTotal += (r.orc_amount || 0);
			customers[custKey].opps[oppKey].marginTotal += (r.margin || 0);
			customers[custKey].total += (r.amount || 0);
			customers[custKey].qtyTotal += (r.qty || 0);
			customers[custKey].buyingTotal += (r.buying_amount || 0);
			customers[custKey].orcTotal += (r.orc_amount || 0);
			customers[custKey].marginTotal += (r.margin || 0);
			(r.sales_person || '').split(',').map(s => s.trim()).filter(Boolean).forEach(sp => customers[custKey].salesPersons.add(sp));
		});
		return Object.entries(customers)
			.map(([name, d]) => ({
				name, total: d.total, qtyTotal: d.qtyTotal, buyingTotal: d.buyingTotal, orcTotal: d.orcTotal, marginTotal: d.marginTotal,
				salesPersons: Array.from(d.salesPersons).join(', '),
				opps: Object.entries(d.opps).map(([oppName, od]) => ({ name: oppName, total: od.total, qtyTotal: od.qtyTotal, buyingTotal: od.buyingTotal, orcTotal: od.orcTotal, marginTotal: od.marginTotal, items: od.items, salesPerson: od.salesPerson, subject: od.subject }))
			}))
			.sort((a, b) => b.total - a.total);
	}

	function render(resp) {
		const rows = (resp && resp.rows) || [];
		const total = (resp && resp.total) || 0;
		const grandTotal = rows.reduce((s, r) => s + (r.amount || 0), 0);

		root.querySelector('#oi-summary').textContent = `${total} item${total === 1 ? '' : 's'} · ${fmtINR(grandTotal)}`;

		const groupsEl = root.querySelector('#oi-groups');
		if (!rows.length) {
			groupsEl.innerHTML = `<div class="oi-empty">No data for this filter.</div>`;
			return;
		}

		const groups = groupRows(rows);
		const maxTotal = Math.max(...groups.map(g => g.total), 1);

		groupsEl.innerHTML = groups.map((g, i) => {
			const pct = (g.total / maxTotal * 100).toFixed(0);
			const initial = (g.name || '?').charAt(0).toUpperCase();
			const color = OI_BRAND_COLORS[i % OI_BRAND_COLORS.length];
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
							${o.subject ? `<span class="omd-dg-opp-subject">${o.subject}</span>` : ''}
							${o.salesPerson ? `<span class="omd-dg-opp-sp"><i class="ti ti-user"></i> ${o.salesPerson}</span>` : ''}
							<span class="omd-dg-opp-total">${fmtINR(o.total)}</span>
								</div>
								<div class="omd-dg-items" style="display:none;">
									<table class="omd-drill-table">
										<thead>
											<tr>
												<th>Item</th><th>Qty</th><th>Rate</th><th>Selling Amt</th>
												<th>Buying Amt</th><th>ORC Amt</th><th>Margin</th><th>Net Profit</th>
											</tr>
										</thead>
										<tbody>
											${o.items.map(it => `
												<tr>
													<td title="${it.item_name || ''}"><div>${it.item_name || ''}</div><div class="omd-drill-sub" title="${it.item_code || ''}${it.brand ? ' · ' + it.brand : ''}">${it.item_code || ''}${it.brand ? ' · ' + it.brand : ''}</div></td>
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
		}).join('');

		groupsEl.querySelectorAll('[data-cust-toggle]').forEach(el => {
			el.querySelector('.omd-dg-cust-row').addEventListener('click', () => {
				const oppsEl = el.querySelector('.omd-dg-opps');
				const chevron = el.querySelector('.omd-dg-chevron');
				const isOpen = oppsEl.style.display !== 'none';
				oppsEl.style.display = isOpen ? 'none' : '';
				chevron.textContent = isOpen ? '▸' : '▾';
			});
		});
			const linkEl = el.querySelector('.omd-dg-opp-link');
			if (linkEl) {
				linkEl.addEventListener('click', (e) => {
					e.stopPropagation();
					console.log('[opp-insights link] navigating with id:', el.dataset.oppId);
					frappe.set_route('opp-list-v3', el.dataset.oppId);
					setTimeout(() => console.log('[opp-insights link] route after navigate:', frappe.get_route()), 300);
				});
			}

		
	}

	// ---------- generic multiselect (same pattern as the dashboard) ----------
	function joinMulti(arr) {
		return arr && arr.length ? arr.join('|||') : null;
	}

	function setupSearchMultiselect({ btn, panel, allLabel, fetchFn, onChange }) {
		let selected = [];
		let selectedLabels = {}; // value -> label, so we can keep showing checked items even if they scroll out of the current search results
		let debounceTimer = null;

		panel.innerHTML = `
			<div class="omd-ms-search-wrap"><input type="text" class="omd-ms-search" placeholder="Type to search..."></div>
			<div class="omd-ms-list"><div style="padding:8px;color:var(--oi-sub);font-size:11.5px;">Type to search customers…</div></div>
			<div class="omd-ms-foot">
				<span class="omd-ms-count"></span>
				<div class="omd-ms-actions">
					<button type="button" class="omd-ms-clear">Clear</button>
					<button type="button" class="omd-ms-done">Done</button>
				</div>
			</div>
		`;
		const labelEl = btn.querySelector('.omd-multiselect-label');
		const searchInput = panel.querySelector('.omd-ms-search');
		const listEl = panel.querySelector('.omd-ms-list');

		function updateLabel() {
			panel.querySelector('.omd-ms-count').textContent = selected.length ? `${selected.length} selected` : '';
			if (!selected.length) { labelEl.textContent = allLabel; return; }
			if (selected.length === 1) { labelEl.textContent = selectedLabels[selected[0]] || selected[0]; return; }
			labelEl.textContent = `${selected.length} selected`;
		}

		function renderList(items) {
			listEl.innerHTML = items.length
				? items.map(it => `
					<label class="omd-ms-item">
						<input type="checkbox" value="${it.value}" ${selected.includes(it.value) ? 'checked' : ''}>
						<span>
							<div class="omd-ms-cust-name">${it.label}</div>
							<div class="omd-ms-cust-meta">
								${it.sales_person ? `<span><i class="ti ti-user"></i> ${it.sales_person}</span>` : ''}
								${it.territory ? `<span><i class="ti ti-map-pin"></i> ${it.territory}</span>` : ''}
								${it.industry ? `<span><i class="ti ti-building"></i> ${it.industry}</span>` : ''}
							</div>
						</span>
					</label>
				`).join('')
				: `<div style="padding:8px;color:var(--oi-sub);font-size:11.5px;">No matches</div>`;

			listEl.querySelectorAll('input[type=checkbox]').forEach(cb => {
				cb.addEventListener('change', () => {
					if (cb.checked) {
						selected.push(cb.value);
						const nameEl = cb.nextElementSibling.querySelector('.omd-ms-cust-name');
						selectedLabels[cb.value] = nameEl ? nameEl.textContent : cb.nextElementSibling.textContent;
					} else {
						selected = selected.filter(v => v !== cb.value);
					}
					updateLabel();
					if (onChange) onChange();
				});
			});
		}

		searchInput.addEventListener('click', e => e.stopPropagation());
		searchInput.addEventListener('input', () => {
			clearTimeout(debounceTimer);
			const q = searchInput.value.trim();
			debounceTimer = setTimeout(() => {
				if (!q) { listEl.innerHTML = `<div style="padding:8px;color:var(--oi-sub);font-size:11.5px;">Type to search customers…</div>`; return; }
				fetchFn(q).then(renderList);
			}, 300);
		});

		panel.addEventListener('click', e => e.stopPropagation());
		panel.querySelector('.omd-ms-clear').addEventListener('click', () => {
			if (!selected.length) return;
			selected = [];
			panel.querySelectorAll('.omd-ms-list input[type=checkbox]').forEach(c => { c.checked = false; });
			updateLabel();
			if (onChange) onChange();
		});
		panel.querySelector('.omd-ms-done').addEventListener('click', () => panel.classList.remove('omd-ms-open'));

		btn.addEventListener('click', (e) => {
			e.stopPropagation();
			document.querySelectorAll('.omd-multiselect-panel.omd-ms-open').forEach(p => { if (p !== panel) p.classList.remove('omd-ms-open'); });
			panel.classList.toggle('omd-ms-open');
		});

		return () => selected;
	}

	function setupMultiselect({ btn, panel, items, allLabel, initialSelected, onChange }) {
		let selected = initialSelected ? [...initialSelected] : [];
		items = (items || []).concat(selected.filter(v => !(items || []).some(i => i.value === v)).map(v => ({ value: v, label: v })));
		panel.innerHTML = `
			<div class="omd-ms-search-wrap"><input type="text" class="omd-ms-search" placeholder="Search..."></div>
			<div class="omd-ms-list">
				${items.map(it => `
					<label class="omd-ms-item">
						<input type="checkbox" value="${it.value}" ${selected.includes(it.value) ? 'checked' : ''}>
						<span>${it.label}</span>
					</label>
				`).join('')}
			</div>
			<div class="omd-ms-foot">
				<span class="omd-ms-count"></span>
				<div class="omd-ms-actions">
					<button type="button" class="omd-ms-clear">Clear</button>
					<button type="button" class="omd-ms-done">Done</button>
				</div>
			</div>
		`;
		const labelEl = btn.querySelector('.omd-multiselect-label');
		const searchInput = panel.querySelector('.omd-ms-search');
		const listEl = panel.querySelector('.omd-ms-list');

		function updateLabel() {
			panel.querySelector('.omd-ms-count').textContent = selected.length ? `${selected.length} selected` : '';
			if (!selected.length) { labelEl.textContent = allLabel; return; }
			if (selected.length === 1) {
				const match = items.find(i => i.value === selected[0]);
				labelEl.textContent = match ? match.label : selected[0];
				return;
			}
			labelEl.textContent = `${selected.length} selected`;
		}
		updateLabel();

		panel.querySelectorAll('input[type=checkbox]').forEach(cb => {
			cb.addEventListener('change', () => {
				selected = Array.from(panel.querySelectorAll('input[type=checkbox]')).filter(c => c.checked).map(c => c.value);
				updateLabel();
				if (onChange) onChange();
			});
		});

		searchInput.addEventListener('click', e => e.stopPropagation());
		searchInput.addEventListener('input', () => {
			const q = searchInput.value.trim().toLowerCase();
			listEl.querySelectorAll('.omd-ms-item').forEach(label => {
				label.style.display = label.textContent.trim().toLowerCase().includes(q) ? '' : 'none';
			});
		});

		panel.addEventListener('click', e => e.stopPropagation());
		panel.querySelector('.omd-ms-clear').addEventListener('click', () => {
			if (!selected.length) return;
			selected = [];
			panel.querySelectorAll('.omd-ms-list input[type=checkbox]').forEach(c => { c.checked = false; });
			updateLabel();
			if (onChange) onChange();
		});
		panel.querySelector('.omd-ms-done').addEventListener('click', () => panel.classList.remove('omd-ms-open'));

		btn.addEventListener('click', (e) => {
			e.stopPropagation();
			document.querySelectorAll('.omd-multiselect-panel.omd-ms-open').forEach(p => { if (p !== panel) p.classList.remove('omd-ms-open'); });
			panel.classList.toggle('omd-ms-open');
		});

		return () => selected;
	}

	if (!window.__oiMsOutsideBound) {
		window.__oiMsOutsideBound = true;
		document.addEventListener('click', () => {
			document.querySelectorAll('.omd-multiselect-panel.omd-ms-open').forEach(p => p.classList.remove('omd-ms-open'));
		});
	}

	let getParty = () => [];
	let getSalesPerson = () => [];
	let getBrand = () => [];
	let getItemGroup = () => [];
	let getOppType = () => [];
	let getSalesStage = () => [];

	// The initial report fetch must wait until Sales Person/Brand/Item Group/
	// Sales Stage have all loaded — otherwise it fires with their placeholder
	// empty-array getters and both mis-fetches and wipes those filters from
	// the URL. A timeout is a fail-safe in case any one call errors out.
	let pendingOptionLoads = 5;
	let initialFetchDone = false;
	function maybeRunInitialFetch() {
		pendingOptionLoads--;
		if (pendingOptionLoads <= 0 && !initialFetchDone) {
			initialFetchDone = true;
			fetchReport(false);
		}
	}
	setTimeout(() => { if (!initialFetchDone) { initialFetchDone = true; fetchReport(false); } }, 4000);


	getParty = setupSearchMultiselect({
		btn: root.querySelector('#oi-party-ms-btn'),
		panel: root.querySelector('#oi-party-ms-panel'),
		allLabel: 'All Parties',
		fetchFn: (txt) => new Promise(resolve => {
			frappe.call({ method: OI_API + '.get_parties', args: { txt, limit: 20 }, callback: r => resolve(r.message || []) });
		}),
		onChange: () => autoApplyFetch(),
	});
		frappe.call({ method: OI_API + '.get_sales_person_options', callback: r => {
		const spInitial = urlFilters.sales_person ? urlFilters.sales_person.split(',').filter(Boolean) : [];
		getSalesPerson = setupMultiselect({ btn: root.querySelector('#oi-sp-ms-btn'), panel: root.querySelector('#oi-sp-ms-panel'), items: r.message || [], allLabel: 'All Sales Persons', initialSelected: spInitial, onChange: () => autoApplyFetch() });
		maybeRunInitialFetch();
	}});
	frappe.call({ method: OI_API + '.get_brands', callback: r => {
		const brandInitial = urlFilters.brand ? urlFilters.brand.split(',').filter(Boolean) : (args.brand ? [args.brand] : []);
		getBrand = setupMultiselect({ btn: root.querySelector('#oi-brand-ms-btn'), panel: root.querySelector('#oi-brand-ms-panel'), items: r.message || [], allLabel: 'All Brands', initialSelected: brandInitial, onChange: () => autoApplyFetch() });
		maybeRunInitialFetch();
	}});
	frappe.call({ method: OI_API + '.get_opportunity_types', callback: r => {
		const items = r.message || [];
		let otInitial = urlFilters.opp_type ? urlFilters.opp_type.split(',').filter(Boolean) : [];
		const RENEWAL_TYPES = ['Renewal', 'Additional', 'Add-on', 'Upgrade'];
		if (otInitial.includes('__renewal__')) otInitial = items.map(i => i.value).filter(v => RENEWAL_TYPES.includes(v));
		else if (otInitial.includes('__new__')) otInitial = items.map(i => i.value).filter(v => !RENEWAL_TYPES.includes(v));
		getOppType = setupMultiselect({ btn: root.querySelector('#oi-ot-ms-btn'), panel: root.querySelector('#oi-ot-ms-panel'), items, allLabel: 'All Types', initialSelected: otInitial, onChange: () => autoApplyFetch() });
		maybeRunInitialFetch();
	}});
	frappe.call({ method: OI_API + '.get_item_groups', callback: r => {
		const igInitial = urlFilters.item_group ? urlFilters.item_group.split(',').filter(Boolean) : [];
		getItemGroup = setupMultiselect({ btn: root.querySelector('#oi-ig-ms-btn'), panel: root.querySelector('#oi-ig-ms-panel'), items: r.message || [], allLabel: 'All Item Groups', initialSelected: igInitial, onChange: () => autoApplyFetch() });
		maybeRunInitialFetch();
	}});
	frappe.call({ method: OI_API + '.get_sales_stages', callback: r => {
		const stageInitial = urlFilters.sales_stage ? urlFilters.sales_stage.split(',').filter(Boolean) : (args.stage ? [args.stage] : []);
		getSalesStage = setupMultiselect({ btn: root.querySelector('#oi-stage-ms-btn'), panel: root.querySelector('#oi-stage-ms-panel'), items: r.message || [], allLabel: 'All Stages', initialSelected: stageInitial, onChange: () => autoApplyFetch() });
		maybeRunInitialFetch();
	}});

	// ---------- based on / timespan / custom range ----------
	if (urlFilters.based_on || args.based_on) root.querySelector('#oi-based-on').value = urlFilters.based_on || args.based_on;

	if (urlFilters.timespan) root.querySelector('#oi-timespan').value = urlFilters.timespan;
	if (urlFilters.timespan === 'custom') {
		root.querySelector('#oi-custom-range-wrap').style.display = 'flex';
		if (urlFilters.custom_from) root.querySelector('#oi-custom-from').value = urlFilters.custom_from;
		if (urlFilters.custom_to) root.querySelector('#oi-custom-to').value = urlFilters.custom_to;
	}

	root.querySelector('#oi-based-on').addEventListener('change', () => autoApplyFetch());

	if (urlFilters.forecast) root.querySelector('#oi-forecast').value = urlFilters.forecast;
	root.querySelector('#oi-forecast').addEventListener('change', () => autoApplyFetch());

	root.querySelector('#oi-timespan').addEventListener('change', function () {
		root.querySelector('#oi-custom-range-wrap').style.display = this.value === 'custom' ? 'flex' : 'none';
		if (this.value !== 'custom') autoApplyFetch();
	});

	['#oi-custom-from', '#oi-custom-to'].forEach(sel => {
		root.querySelector(sel).addEventListener('change', () => {
			const from = root.querySelector('#oi-custom-from').value;
			const to = root.querySelector('#oi-custom-to').value;
			if (root.querySelector('#oi-timespan').value === 'custom' && from && to) autoApplyFetch();
		});
	});

	// Clear filters: drop every URL filter and rebuild the page with its defaults
	root.querySelector('#oi-clear-filters').addEventListener('click', () => {
		window.history.replaceState(null, '', window.location.pathname);
		if (frappe.opp_insights_page) frappe.opp_insights_page.render();
	});

	// ---------- fetch + apply ----------
		let currentOffset = 0;
	let currentPageSize = 20;
	let accumulatedRows = [];
	let grandTotalItems = 0;
	let grandTotalCustomers = 0;
	let activeGroupBy = (urlFilters.group_by && ['customer', 'brand', 'sales_stage'].includes(urlFilters.group_by)) ? urlFilters.group_by : 'customer';
	let autoApplyTimer = null;
	function autoApplyFetch() {
		clearTimeout(autoApplyTimer);
		autoApplyTimer = setTimeout(() => fetchReport(false), 350);
	}


		function renderPagination() {
		const el = root.querySelector('#oi-pagination');
		const shownCustomers = groupRows(accumulatedRows, activeGroupBy).length;
		const groupLabel = { customer: 'customers', brand: 'brands', sales_stage: 'sales stages' }[activeGroupBy];
		el.innerHTML = `
			<div>
				<label style="margin-right:6px;">Show</label>
				<select class="oi-page-size-select" id="oi-page-size">
					${[20, 50, 100, 500, 1000].map(n => `<option value="${n}" ${n === currentPageSize ? 'selected' : ''}>${n}</option>`).join('')}
				</select>
				<span style="margin-left:10px;">Showing ${shownCustomers} of ${grandTotalCustomers} ${groupLabel}</span>
			</div>
			<button class="oi-load-more-btn" id="oi-load-more" ${shownCustomers >= grandTotalCustomers ? 'disabled' : ''}>Load More</button>
		`;
		root.querySelector('#oi-page-size').addEventListener('change', function () {
			currentPageSize = parseInt(this.value, 10);
			currentOffset = 0;
			accumulatedRows = [];
			fetchReport(false);
		});
		root.querySelector('#oi-load-more').addEventListener('click', () => {
			currentOffset += currentPageSize;
			fetchReport(true);
		});
	}

	// Sales person cell: first name and a "+N" count; hover, focus or tap lists everyone
	function salesPersonHtml(value) {
		const esc = v => frappe.utils.escape_html(v);
		const names = Array.from(new Set((value || '').split(',').map(n => n.trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b));
		if (!names.length) return '';
		const many = names.length > 1;
		return `
			<span class="omd-sp" ${many ? `data-sp-many tabindex="0" aria-label="${esc(names.length + ' sales persons: ' + names.join(', '))}"` : `title="${esc(names[0])}"`}>
				<span class="omd-sp-name">${esc(names[0])}</span>
				${many ? `<span class="omd-sp-more">+${names.length - 1}</span>
				<span class="omd-sp-pop">
					<span class="omd-sp-pop-title">${names.length} sales persons</span>
					${names.map(n => `<span class="omd-sp-pop-row">${esc(n)}</span>`).join('')}
				</span>` : ''}
			</span>`;
	}

	// Labelled Qty / Amount / Buying / ORC / Margin, used on every row of all three tabs
	function groupTotalsHtml(g) {
		const cell = (label, value, cls) => `<span class="omd-dg-amt omd-dg-stat ${cls}"><span class="omd-dg-stat-label">${label}</span>${value}</span>`;
		return [
			cell('Qty', g.qtyTotal.toLocaleString('en-IN'), 'omd-dg-amt-qty'),
			cell('Amount', fmtINR(g.total), 'omd-dg-amt-selling'),
			cell('Buying', fmtINR(g.buyingTotal), 'omd-dg-amt-buying'),
			cell('ORC', fmtINR(g.orcTotal), 'omd-dg-amt-orc'),
			cell('Margin', fmtINR(g.marginTotal), 'omd-dg-amt-profit'),
		].join('');
	}

	// Brand tab: Brand -> Item -> Opportunities
	function groupItems(g) {
		const items = new Map();
		g.opps.forEach(o => o.items.forEach(r => {
			const key = r.item_code || r.item_name || 'Unknown';
			if (!items.has(key)) items.set(key, { code: r.item_code || '', name: r.item_name || key, lines: [], opps: new Set(), total: 0, qtyTotal: 0, buyingTotal: 0, orcTotal: 0, marginTotal: 0 });
			const d = items.get(key);
			d.lines.push(r);
			d.opps.add(r.opportunity);
			d.total += (r.amount || 0);
			d.qtyTotal += (r.qty || 0);
			d.buyingTotal += (r.buying_amount || 0);
			d.orcTotal += (r.orc_amount || 0);
			d.marginTotal += (r.margin || 0);
		}));
		return Array.from(items.values()).sort((a, b) => b.total - a.total);
	}

	function brandItemsHtml(items) {
		const esc = v => frappe.utils.escape_html(String(v == null ? '' : v));
		const badge = (v, cls) => v ? `<span class="omd-badge ${cls}">${esc(v)}</span>` : '';
		return items.map(it => `
			<div class="omd-dg-opp" data-opp-toggle>
				<div class="omd-dg-opp-row omd-dg-opp-row-stats">
					<span class="omd-dg-chevron-sm">▸</span>
					<span class="omd-dg-opp-text">
						<span class="omd-dg-item-name" title="${esc(it.name)}">${esc(it.name)} <span class="omd-dg-cust-count">(${it.opps.size} opp${it.opps.size === 1 ? '' : 's'})</span></span>
						${it.code && it.code !== it.name ? `<span class="omd-dg-opp-id-sub">${esc(it.code)}</span>` : ''}
					</span>
					${groupTotalsHtml(it)}
				</div>
				<div class="omd-dg-items" style="display:none;">
					<table class="omd-drill-table">
						<thead>
							<tr>
								<th>Opportunity</th><th>Customer</th><th>Sales Person</th><th>Qty</th><th>Rate</th><th>Selling Amt</th>
								<th>Buying Amt</th><th>ORC Amt</th><th>Margin</th><th>Net Profit</th><th>Expected Date</th>
							</tr>
						</thead>
						<tbody>
							${it.lines.slice().sort((a, b) => (b.amount || 0) - (a.amount || 0)).map(r => `
								<tr>
									<td>
										<div>${esc(r.subject || r.opportunity)}</div>
										<a class="omd-dg-opp-id-sub" href="${oppUrl(r.opportunity)}" target="_blank" title="Open ${esc(r.opportunity)}">${esc(r.opportunity)}</a>
										<div class="omd-item-badges">
											${badge(r.opportunity_type, 'omd-badge-opptype')}
											${badge(r.sales_stage, 'omd-badge-stage')}
											${badge(r.forecast, 'omd-badge-forecast')}
										</div>
									</td>
									<td>${esc(r.customer)}</td>
									<td>${esc(r.sales_person)}</td>
									<td>${r.qty != null ? r.qty : ''}</td>
									<td>${fmtINR(r.rate)}</td>
									<td>${fmtINR(r.amount)}</td>
									<td>${fmtINR(r.buying_amount)}</td>
									<td>${fmtINR(r.orc_amount)}</td>
									<td>${fmtINR(r.margin)}</td>
									<td>${fmtINR(r.net_profit)}</td>
									<td>${r.expected_date ? fmtDate(String(r.expected_date)) : ''}</td>
								</tr>
							`).join('')}
						</tbody>
					</table>
				</div>
			</div>
		`).join('');
	}

		function render(resp, append) {
		const rows = (resp && resp.rows) || [];
		const total = (resp && resp.total) || 0;
		grandTotalItems = total;
		grandTotalCustomers = (resp && resp.total_customers) || 0;

		const totals = (resp && resp.totals) || {};
		root.querySelector('#oi-card-selling').textContent = fmtINR(totals.selling_amount);
		root.querySelector('#oi-card-buying').textContent = fmtINR(totals.buying_amount);
		root.querySelector('#oi-card-orc').textContent = fmtINR(totals.orc_amount);
		root.querySelector('#oi-card-margin').textContent = fmtINR(totals.margin);
		root.querySelector('#oi-card-net-profit').textContent = fmtINR(totals.net_profit);

		accumulatedRows = append ? accumulatedRows.concat(rows) : rows;

		const grandTotal = accumulatedRows.reduce((s, r) => s + (r.amount || 0), 0);
		root.querySelector('#oi-summary').textContent = `${accumulatedRows.length} of ${total} item${total === 1 ? '' : 's'} · ${fmtINR(grandTotal)}`;

		const groupsEl = root.querySelector('#oi-groups');
		if (!accumulatedRows.length) {
			groupsEl.innerHTML = `<div class="oi-empty">No data for this filter.</div>`;
			root.querySelector('#oi-pagination').innerHTML = '';
			return;
		}

		const groups = groupRows(accumulatedRows, activeGroupBy);
		const maxTotal = Math.max(...groups.map(g => g.total), 1);

		groupsEl.innerHTML = groups.map((g, i) => {
			const pct = (g.total / maxTotal * 100).toFixed(0);
			const initial = (g.name || '?').charAt(0).toUpperCase();
			const color = OI_BRAND_COLORS[i % OI_BRAND_COLORS.length];
			const oppCount = g.opps.length;
			const brandItems = activeGroupBy === 'brand' ? groupItems(g) : null;
			const itemCount = brandItems ? `${brandItems.length} item${brandItems.length === 1 ? '' : 's'} · ` : '';
			return `
				<div class="omd-dg-cust" data-cust-toggle>
					<div class="omd-dg-cust-row">
						<span class="omd-dg-rank">${i + 1}.</span>
						<span class="omd-dg-avatar" style="background:${color}">${initial}</span>
						<span class="omd-dg-cust-name">${g.name} <span class="omd-dg-cust-count">(${itemCount}${oppCount} opp${oppCount === 1 ? '' : 's'})</span></span>
						${salesPersonHtml(g.salesPersons)}
						${groupTotalsHtml(g)}
						<span class="omd-dg-chevron">▸</span>
					</div>
					<div class="omd-dg-bar-track"><div class="omd-dg-bar-fill" style="width:${pct}%;background:${color}"></div></div>
					<div class="omd-dg-opps" style="display:none;">
						${brandItems ? brandItemsHtml(brandItems) : g.opps.map(o => `
														<div class="omd-dg-opp" data-opp-toggle data-opp-id="${o.name}">
								<div class="omd-dg-opp-row omd-dg-opp-row-stats">
									<span class="omd-dg-chevron-sm">▸</span>
									<span class="omd-dg-opp-text omd-dg-opp-link">
										<span class="omd-dg-opp-subject-main">${o.subject || o.name}</span>
										<a class="omd-dg-opp-id-sub" href="${oppUrl(o.name)}" target="_blank" title="Open ${o.name}">${o.name}</a>
										${activeGroupBy === 'sales_stage' && o.items[0].customer ? `<span class="omd-dg-opp-customer"><i class="ti ti-building"></i> ${frappe.utils.escape_html(o.items[0].customer)}</span>` : ''}
									</span>
									${salesPersonHtml(o.salesPerson)}
									${groupTotalsHtml(o)}
								</div>
								<div class="omd-dg-items" style="display:none;">
																	<table class="omd-drill-table">
										<thead>
											<tr>
												<th>Item</th><th>Qty</th><th>Rate</th><th>Selling Amt</th>
												<th>Buying Amt</th><th>ORC Amt</th><th>Margin</th><th>Net Profit</th>
												<th>Expected Date</th>
											</tr>
										</thead>
										<tbody>
											${o.items.map(it => `
												<tr>
													<td>
														${it.item_name || ''}
														<div class="omd-drill-sub">${it.item_code || ''}${it.brand ? ' · ' + it.brand : ''}</div>
														<div class="omd-item-badges">
															${it.brand ? `<span class="omd-badge omd-badge-brand">${it.brand}</span>` : ''}
															${it.opportunity_type ? `<span class="omd-badge omd-badge-opptype">${it.opportunity_type}</span>` : ''}
															${it.sales_stage ? `<span class="omd-badge omd-badge-stage">${it.sales_stage}</span>` : ''}
															${it.forecast ? `<span class="omd-badge omd-badge-forecast">${it.forecast}</span>` : ''}
														</div>
													</td>
													<td>${it.qty != null ? it.qty : ''}</td>
													<td>${fmtINR(it.rate)}</td>
													<td>${fmtINR(it.amount)}</td>
													<td>${fmtINR(it.buying_amount)}</td>
													<td>${fmtINR(it.orc_amount)}</td>
													<td>${fmtINR(it.margin)}</td>
													<td>${fmtINR(it.net_profit)}</td>
													<td>${it.expected_date ? fmtDate(String(it.expected_date)) : ''}</td>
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
		}).join('');

		// Tapping a multi-person cell shows its list; it must not open or close the row
		groupsEl.querySelectorAll('[data-sp-many]').forEach(el => el.addEventListener('click', e => e.stopPropagation()));
		groupsEl.querySelectorAll('[data-cust-toggle]').forEach(el => {
			el.querySelector('.omd-dg-cust-row').addEventListener('click', () => {
				const oppsEl = el.querySelector('.omd-dg-opps');
				const chevron = el.querySelector('.omd-dg-chevron');
				const isOpen = oppsEl.style.display !== 'none';
				oppsEl.style.display = isOpen ? 'none' : '';
				chevron.textContent = isOpen ? '▸' : '▾';
			});
		});
		groupsEl.querySelectorAll('[data-opp-toggle]').forEach(el => {
			el.querySelector('.omd-dg-opp-row').addEventListener('click', (e) => {
				e.stopPropagation();
				const itemsEl = el.querySelector('.omd-dg-items');
				const chevron = el.querySelector('.omd-dg-chevron-sm');
				const isOpen = itemsEl.style.display !== 'none';
				itemsEl.style.display = isOpen ? 'none' : '';
				chevron.textContent = isOpen ? '▸' : '▾';
			});
			const linkEl = el.querySelector('.omd-dg-opp-link');
			if (linkEl) {
				linkEl.addEventListener('click', (e) => {
					e.stopPropagation();
					if (e.target.closest('a')) return; // the ID is a real link, the browser opens it
					window.open(oppUrl(el.dataset.oppId), '_blank');
				});
			}
		});

		// root.querySelector('#oi-search').addEventListener('input', function () {
		// 	const q = this.value.trim().toLowerCase();
		// 	groupsEl.querySelectorAll('.omd-dg-cust').forEach(block => {
		// 		const name = block.querySelector('.omd-dg-cust-name').textContent.toLowerCase();
		// 		block.style.display = name.includes(q) ? '' : 'none';
		// 	});
		// });

		renderPagination();
	}

	root.querySelectorAll('.oi-tab').forEach(tabEl => {
		tabEl.addEventListener('click', () => {
			if (tabEl.classList.contains('active')) return;
			root.querySelectorAll('.oi-tab').forEach(t => t.classList.remove('active'));
			tabEl.classList.add('active');
			activeGroupBy = tabEl.dataset.groupBy;
			currentOffset = 0;
			accumulatedRows = [];
			fetchReport(false);
		});
	});
	root.querySelectorAll('.oi-tab').forEach(t => t.classList.toggle('active', t.dataset.groupBy === activeGroupBy));

	let fetchSeq = 0;
	function fetchReport(append) {
		if (!isLive()) return;
		const seq = ++fetchSeq;
		const timespan = root.querySelector('#oi-timespan').value;
		const isCustom = timespan === 'custom';
		if (!append) { currentOffset = 0; }

		updateUrlFilterParams({
			based_on: root.querySelector('#oi-based-on').value,
			timespan: timespan || null,
			custom_from: isCustom ? root.querySelector('#oi-custom-from').value : null,
			custom_to: isCustom ? root.querySelector('#oi-custom-to').value : null,
			group_by: activeGroupBy,
			sales_stage: getSalesStage().length ? getSalesStage().join(',') : null,
			sales_person: getSalesPerson().length ? getSalesPerson().join(',') : null,
			brand: getBrand().length ? getBrand().join(',') : null,
			item_group: getItemGroup().length ? getItemGroup().join(',') : null,
			opp_type: getOppType().length ? getOppType().join(',') : null,
			forecast: root.querySelector('#oi-forecast').value || null,
			dp: dashFilter ? '1' : null,
		});

		frappe.call({
			method: OI_API + '.get_full_report',
			args: {
				scope: args.scope || 'team',
				brand: joinMulti(getBrand()) || args.brand || null,
				period: (timespan || isCustom) ? null : (args.period || null),
				segment: args.segment || null,
				opp_type: args.opp_type || null,
				wk: args.wk || null,
				stage: (timespan || isCustom) ? null : (args.stage || null),
				sales_person: joinMulti(getSalesPerson()) || args.sales_person || null,
				based_on: root.querySelector('#oi-based-on').value,
				timespan: isCustom ? null : (timespan || null),
				custom_from: isCustom ? root.querySelector('#oi-custom-from').value : null,
				custom_to: isCustom ? root.querySelector('#oi-custom-to').value : null,
				party: joinMulti(getParty()),
				item_group: joinMulti(getItemGroup()),
				opportunity_type: joinMulti(getOppType()),
				sales_stage: joinMulti(getSalesStage()),
				group_by: activeGroupBy,
				forecast: root.querySelector('#oi-forecast').value || null,
				limit: currentPageSize,
				offset: currentOffset,
				dash: dashFilter ? JSON.stringify(dashFilter) : null,
			},
			callback: r => { if (seq === fetchSeq && isLive()) render(r.message, append); },
			error: () => { if (seq === fetchSeq && isLive()) render({ rows: [], total: 0 }, append); },
		});
	}
	// First load is triggered by maybeRunInitialFetch() (or the 4s fail-safe) once the filter options are ready.
}
