
frappe.pages['support-dashboard'].on_page_load = function (wrapper) {
    new SupportDashboard(wrapper);
};
frappe.pages['support-dashboard'].on_page_show = function (wrapper) {
    const pageWrapper = wrapper || $(".page")[0] || document.body;
    const ensureSupportLayoutLoaded = (cb) => {
        if (typeof loadSupportLayout === "function") return cb();
        frappe.require(["/assets/renewal_module/js/issue_themes/support_layout2.js"], () => {
            setTimeout(cb, 10);
        });
        frappe.require([
            "/assets/renewal_module/css/issue_themes/support_theme2.css",
        ]);
    };
    ensureSupportLayoutLoaded(() => {
        loadSupportLayout(pageWrapper, () => {
            if (!frappe.support_dashboard_page || frappe.support_dashboard_page.wrapper !== pageWrapper) {
                frappe.support_dashboard_page = new SupportDashboard(pageWrapper);
            }
            frappe.support_dashboard_page.render();
        });
    });
};

class SupportDashboard {
    constructor(wrapper) {
        this.wrapper = wrapper;
        this.page = frappe.ui.make_app_page({
            parent: wrapper,
            title: 'Support Dashboard',
            single_column: true
        });
        const is_manager = frappe.user_roles.includes("System Manager") || frappe.session.user === "Administrator";
        this.selected_user = is_manager ? "" : frappe.session.user;
    }
    render() {
        const $content = $("#support-page-content");
        if (!$content.length) {
            console.error("❌ support-page-content not found");
            return;
        }
        $content.empty().append(frappe.render_template("support_dashboard", {}));

        // Re-register this page's switchTab — other pages (e.g. ticket_list.js) may
        // overwrite window.switchTab; restoring it here ensures tab clicks work correctly.
        window.switchTab = _sdSwitchTab;

        this.setActiveSidebar();

        // Check dashboard permissions from backend asynchronously
        frappe.call({
            method: "renewal_module.custom_module.page.support_dashboard.support_dashboard.get_dashboard_user_permissions",
            callback: (r) => {
                const permissions = r.message || { is_manager: false, is_team_lead: false, teammates: [] };
                this.is_manager = permissions.is_manager;
                this.is_team_lead = permissions.is_team_lead;
                this.teammates = permissions.teammates || [];

                const can_manage = this.is_manager || this.is_team_lead;

                if (!can_manage) {
                    this.selected_user = frappe.session.user;
                } else if (can_manage && (this.selected_user === undefined || this.selected_user === frappe.session.user)) {
                    // For leads and managers, default to empty to show combined team view on load
                    this.selected_user = "";
                }

                if (can_manage) {
                    // Render User filter dropdown in custom filter bar
                    $("#user-filter-container").prev(".fb-label").show();
                    $("#user-filter-container").show();
                    this.render_user_filter();
                    
                    // Show "Technician Performance" tab header & drill-in link
                    $('.report-tabs .rtab[data-tab-name="tech"]').show();
                    $('#tech-workload-drill').show();
                } else {
                    // Hide User filter label and container
                    $("#user-filter-container").prev(".fb-label").hide();
                    $("#user-filter-container").hide();
                    this.selected_user = frappe.session.user;

                    // Hide "Technician Performance" tab header & drill-in link
                    $('.report-tabs .rtab[data-tab-name="tech"]').hide();
                    $('#tech-workload-drill').hide();
                }

                // Initialize visual dashboard elements and charts
                if (window.buildHeatmap) window.buildHeatmap();
                if (window.buildWeeklyBar) window.buildWeeklyBar();
                if (window.buildMonthlyStack) window.buildMonthlyStack();
                if (window.buildSLABreachBar) window.buildSLABreachBar();
                if (window.buildTechDailyBar) window.buildTechDailyBar();

                // Set default values for custom date inputs to current month
                const todayDate = new Date();
                const firstDay = new Date(todayDate.getFullYear(), todayDate.getMonth(), 1);
                const lastDay = new Date(todayDate.getFullYear(), todayDate.getMonth() + 1, 0);
                
                const formatDate = (d) => {
                    const year = d.getFullYear();
                    const month = String(d.getMonth() + 1).padStart(2, '0');
                    const day = String(d.getDate()).padStart(2, '0');
                    return `${year}-${month}-${day}`;
                };
                
                const dateFromEl = document.getElementById('date-from');
                const dateToEl = document.getElementById('date-to');
                if (dateFromEl) dateFromEl.value = formatDate(firstDay);
                if (dateToEl) dateToEl.value = formatDate(lastDay);

                // Initialize tab display inline (avoid calling window.switchTab which may be
                // overwritten by ticket_list.js when navigating back from that page).
                const lastTab = window.lastActiveTab || "overview";
                ['overview','user', 'volume', 'sla', 'tech', 'resolution'].forEach(t => {
                    const panel = document.getElementById('tab-' + t);
                    if (panel) panel.style.display = t === lastTab ? '' : 'none';
                });
                document.querySelectorAll('.report-tabs .rtab').forEach(t => t.classList.remove('active'));
                const activeTabEl = document.querySelector(`.report-tabs .rtab[data-tab-name="${lastTab}"]`);
                if (activeTabEl) activeTabEl.classList.add('active');
                // Show/hide date/period filters based on restored tab
                if (lastTab === 'tech' || lastTab === 'user') {
                    $(".quick-filters, .date-range, .fb-label-period").hide();
                } else {
                    $(".quick-filters, .date-range, .fb-label-period").show();
                }
                // If restoring user tab, refresh its KPIs
                if (lastTab === 'user' && typeof window.updateUserTabKPIs === 'function') {
                    window.updateUserTabKPIs();
                }

                // Load the active filter period dynamically from backend
                const activeFilter = document.querySelector(".quick-filters .qf.active")?.getAttribute("data-filter-period") || "month";
                window.setFilter(activeFilter);
            }
        });
    }

    render_user_filter() {
        const container = $("#user-filter-container");
        if (!container.length) return;
        container.empty();

        this.user_field = frappe.ui.form.make_control({
            parent: container,
            df: {
                fieldtype: 'Link',
                options: 'User',
                fieldname: 'user_filter',
                placeholder: __('All Users'),
                only_select: 1,
                get_query: () => {
                    return {
                        query: "renewal_module.custom_module.page.support_dashboard.support_dashboard.get_dashboard_user_filter_list"
                    };
                },
                change: () => {
                    this.selected_user = this.user_field.get_value() || "";
                    const activeTab = $(".report-tabs .rtab.active").attr("data-tab-name");
                    if (activeTab === 'user') {
                        window.updateUserTabKPIs();
                    }
                    const activeFilter = $(".quick-filters .qf.active").attr("data-filter-period");
                    if (activeFilter) {
                        window.setFilter(activeFilter);
                    } else {
                        window.applyDateRange();
                    }
                }
            },
            render_input: true
        });

        this.user_field.set_value(this.selected_user || "");
    }

    setActiveSidebar() {
        const route = frappe.get_route();
        const baseRoute = route[0]; // "support-dashboard"

        // Reset states - use new class names
        $(".side-nav-link").removeClass("active-menu");
        $(".side-nav-item").removeClass("active-menu-item");
        $(".menu-parent").removeClass("active");

        // Use data-page for reliable matching
        $(".side-nav-link[data-page]").each((index, element) => {
            const $link = $(element);
            const linkPage = $link.data("page");
            if (!linkPage) return;

            if (linkPage === baseRoute) {
                // Highlight the current link
                $link.addClass("active-menu");

                // Mark the item as active
                const $item = $link.closest(".side-nav-item");
                $item.addClass("active-menu-item");

                // Open all parent menus
                const $parent = $link.closest(".menu-parent");
                if ($parent.length) {
                    $parent.addClass("active");

                    // Also open any ancestor menus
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



/* ══ TAB SWITCHING ══ */
// Store a permanent module-level reference so render() can restore window.switchTab
// even after ticket_list.js (or other pages) overwrite it.
const _sdSwitchTab = function (name, el) {
    if (name && typeof name !== 'string') {
        const targetEl = name;
        name = targetEl.getAttribute('data-tab-name');
    }
    if (name && (!el || !el.classList || !el.classList.contains('rtab') || el.getAttribute('data-tab-name') !== name)) {
        el = document.querySelector(`.rtab[data-tab-name="${name}"]`);
    }
    const is_sys_manager = frappe.user_roles.includes("System Manager") || frappe.session.user === "Administrator";
    const can_manage = is_sys_manager || (frappe.support_dashboard_page && (frappe.support_dashboard_page.is_manager || frappe.support_dashboard_page.is_team_lead));
    if (name === 'tech' && !can_manage) {
        return;
    }
    ['overview','user', 'volume', 'sla', 'tech', 'resolution'].forEach(t => {
        const el2 = document.getElementById('tab-' + t);
        if (el2) el2.style.display = t === name ? '' : 'none';
    });
    document.querySelectorAll('.rtab').forEach(t => t.classList.remove('active'));
    if (el) el.classList.add('active');

    // Remember the last active tab so page-return can restore it
    window.lastActiveTab = name;

    // Show/hide date/period filters depending on tab (Hide on Agent tab 'tech' and User tab 'user')
    if (name === 'tech' || name === 'user') {
        $(".quick-filters").hide();
        $(".date-range").hide();
        $(".fb-label-period").hide();
    } else {
        $(".quick-filters").show();
        $(".date-range").show();
        $(".fb-label-period").show();
    }

    if (name === 'user') {
        window.updateUserTabKPIs();
    }

    // Re-build/re-draw SVGs upon tab switches to ensure proper layout with latest data
    const d = window.lastDashboardData;
    if (name === 'volume') {
        if (window.buildWeeklyBar) window.buildWeeklyBar(d?.volume?.weekly_bar);
        if (window.updatePriorityDonut) window.updatePriorityDonut(d?.volume?.priority_donut);
        if (window.buildMonthlyStack) window.buildMonthlyStack(d?.volume?.monthly_stack);
    } else if (name === 'sla') {
        if (window.buildSLABreachBar) window.buildSLABreachBar(d?.sla?.weekly_breach);
        if (window.updateRecentSLABreaches) window.updateRecentSLABreaches(d?.sla?.breached_tickets);
    } else if (name === 'tech') {
        if (window.buildTechDailyBar) window.buildTechDailyBar(d?.tech);
        if (window.updateTechScorecard) window.updateTechScorecard(d?.tech?.table);
        if (window.updateTechAvgTimeList) window.updateTechAvgTimeList(d?.tech?.table);
    } else if (name === 'resolution') {
        if (window.updateResolutionCategoryList) window.updateResolutionCategoryList(d?.resolution?.category_time);
        if (window.updateResolutionDistributionDonut) window.updateResolutionDistributionDonut(d?.resolution?.time_dist, d?.resolution?.kpis?.avg + 'h');
        if (window.updateChannelResolutionTime) window.updateChannelResolutionTime(d?.resolution?.channel_time);
    }
};
window.switchTab = _sdSwitchTab;

/* ══ FILTER ══ */
window.setFilter = function (period, el) {
    if (period && typeof period !== 'string') {
        const targetEl = period;
        period = targetEl.getAttribute('data-filter-period');
        el = targetEl;
    }
    document.querySelectorAll('.qf').forEach(q => q.classList.remove('active'));
    if (el) {
        el.classList.add('active');
    } else {
        const targetEl = document.querySelector(`.quick-filters .qf[data-filter-period="${period}"]`);
        if (targetEl) targetEl.classList.add('active');
    }

    const user_filter = frappe.support_dashboard_page ? frappe.support_dashboard_page.selected_user : null;

    frappe.call({
        method: "renewal_module.custom_module.page.support_dashboard.support_dashboard.get_overview_data",
        args: { 
            period: period,
            user_filter: user_filter
        },
        callback: function (r) {
            if (r.message) {
                window.updateOverviewDashboard(r.message);
            }
        }
    });
};

window.applyDateRange = function () {
    const f = document.getElementById('date-from').value;
    const t = document.getElementById('date-to').value;
    document.querySelectorAll('.qf').forEach(q => q.classList.remove('active'));

    const user_filter = frappe.support_dashboard_page ? frappe.support_dashboard_page.selected_user : null;

    frappe.call({
        method: "renewal_module.custom_module.page.support_dashboard.support_dashboard.get_overview_data",
        args: {
            from_date: f,
            to_date: t,
            user_filter: user_filter
        },
        callback: function (r) {
            if (r.message) {
                window.updateOverviewDashboard(r.message);
                if (window.showToast) window.showToast('Filtered: ' + f + ' → ' + t);
            }
        }
    });
};

window.animateCount = function (id, target, suffix) {
    const el = document.getElementById(id);
    if (!el) return;
    let start = 0;
    const dur = 600;
    const step = target / dur * 16;
    const t = setInterval(() => {
        start = Math.min(start + step, target);
        el.innerHTML = Math.round(start) + (suffix === '%' ? '<span style="font-size:16px;">%</span>' : suffix);
        if (start >= target) clearInterval(t);
    }, 16);
};

/* ══ HEATMAP ══ */
const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const hours = ['9', '10', '11', '12', '13', '14', '15', '16', '17', '18'];
const hmData = [
    [2, 3, 4, 5, 4, 3, 2, 1, 1, 0],
    [3, 5, 7, 8, 7, 5, 3, 2, 1, 0],
    [4, 6, 9, 10, 9, 7, 5, 3, 2, 1],
    [3, 5, 8, 9, 8, 6, 4, 3, 1, 0],
    [5, 7, 8, 7, 6, 5, 4, 3, 2, 1],
    [1, 2, 3, 2, 1, 1, 0, 0, 0, 0],
    [0, 1, 1, 1, 0, 0, 0, 0, 0, 0]
];

window.buildHeatmap = function (data) {
    const hm = document.getElementById('heatmap');
    const cl = document.getElementById('hm-col-labels');
    if (!hm || !cl) return;
    const activeData = data || hmData;
    cl.innerHTML = hours.map(h => `<div class="hm-col-lbl">${h}</div>`).join('');
    hm.innerHTML = days.map((d, di) => `
    <div class="hm-row">
      <div class="hm-label">${d}</div>
      <div class="hm-cells">${activeData[di].map((v, hi) => {
        const cls = v === 0 ? 'h0' : v <= 2 ? 'h1' : v <= 4 ? 'h2' : v <= 6 ? 'h3' : v <= 8 ? 'h4' : 'h5';
        return `<div class="hm-cell ${cls}" title="${d} ${hours[hi]}:00 — ${v} tickets"></div>`;
    }).join('')}</div>
    </div>`).join('');
};

/* ══ BAR CHARTS ══ */
window.buildWeeklyBar = function (data) {
    const el = document.getElementById('weekly-bar');
    if (!el) return;
    const activeData = data || window.lastDashboardData?.volume?.weekly_bar;
    if (!activeData || activeData.length === 0 || activeData.every(d => d.new === 0 && d.res === 0)) {
        el.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:120px;width:100%;color:var(--mu);font-size:13.5px;font-weight:500;">No volume data for this period</div>';
        return;
    }
    const max = Math.max(...activeData.map(d => d.new), 1);
    el.innerHTML = activeData.map(d => `
    <div class="bar-group">
      <div class="bar-val">${d.new}</div>
      <div class="bar-stack" style="position:relative;display:flex;flex-direction:column;justify-content:flex-end;gap:2px;width:100%;height:120px;">
        ${d.res > 0 ? `<div style="width:100%;height:${Math.round(d.res / max * 100)}%;background:var(--ok);border-radius:4px 4px 0 0;min-height:3px;" title="Resolved: ${d.res}"></div>` : ''}
        ${(d.new - d.res) > 0 ? `<div style="width:100%;height:${Math.round((d.new - d.res) / max * 100)}%;background:var(--ac);opacity:.5;min-height:2px;" title="Unresolved: ${d.new - d.res}"></div>` : ''}
      </div>
      <div class="bar-lbl">${d.lbl}</div>
    </div>`).join('');
};

window.buildMonthlyStack = function (data) {
    const el = document.getElementById('monthly-stack');
    if (!el) return;
    const default_data = [
        {"lbl": "Jan", "vals": [22, 18, 14, 12, 89]},
        {"lbl": "Feb", "vals": [30, 24, 16, 8, 54]},
        {"lbl": "Mar", "vals": [18, 12, 10, 8, 42]},
        {"lbl": "Apr", "vals": [10, 8, 6, 4, 31]},
        {"lbl": "May", "vals": [8, 6, 4, 4, 20]}
    ];
    
    let activeData = default_data;
    let categories = ["Category 1", "Category 2", "Category 3", "Category 4", "Other"];
    
    const inputData = data || window.lastDashboardData?.volume?.monthly_stack;
    if (inputData) {
        if (inputData.data && inputData.categories) {
            activeData = inputData.data;
            categories = inputData.categories;
        } else if (Array.isArray(inputData)) {
            activeData = inputData;
        }
    }
    
    let maxTotal = 0;
    activeData.forEach(d => {
        const t = d.vals.reduce((a, b) => a + b, 0);
        if (t > maxTotal) maxTotal = t;
    });
    if (maxTotal === 0) maxTotal = 10;
    
    const colors = ['var(--ac)', 'var(--pu)', 'var(--tl)', 'var(--ok)', 'var(--mu)'];
    el.innerHTML = activeData.map((d, i) => {
        const segs = d.vals;
        const total = segs.reduce((a, b) => a + b, 0);
        return `<div class="bar-group">
      <div class="bar-val">${total}</div>
      <div class="bar-stack" style="justify-content:flex-end;height:120px;width:100%;gap:1px;">
        ${segs.map((v, ci) => {
            if (v <= 0) return '';
            const catName = categories[ci] || 'Other';
            return `<div style="width:100%;height:${Math.round(v / maxTotal * 100)}%;background:${colors[ci % colors.length]};border-radius:${ci === 0 ? '4px 4px 0 0' : '0'};min-height:2px;" title="${catName}: ${v} tickets"></div>`;
        }).join('')}
      </div>
      <div class="bar-lbl">${d.lbl}</div>
    </div>`;
    }).join('');

    let legend = document.getElementById('monthly-stack-legend');
    if (legend) legend.remove();

    legend = document.createElement('div');
    legend.id = 'monthly-stack-legend';
    legend.style.display = 'flex';
    legend.style.flexWrap = 'wrap';
    legend.style.gap = '15px';
    legend.style.marginTop = '15px';
    legend.style.justifyContent = 'center';
    
    categories.forEach((cat, idx) => {
        const color = colors[idx % colors.length];
        legend.innerHTML += `
            <div style="display:flex;align-items:center;gap:6px;font-size:12px;color:var(--m2);">
                <div style="width:10px;height:10px;border-radius:2px;background:${color};"></div>
                ${cat}
            </div>
        `;
    });
    
    el.parentNode.appendChild(legend);
};

window.buildSLABreachBar = function (data) {
    const el = document.getElementById('sla-breach-bar');
    if (!el) return;
    const activeData = data || window.lastDashboardData?.sla?.weekly_breach;
    if (!activeData || activeData.length === 0 || activeData.every(d => d.v === 0)) {
        el.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:120px;width:100%;color:var(--mu);font-size:13.5px;font-weight:500;">No breach data for this period</div>';
        return;
    }
    const max = Math.max(...activeData.map(d => d.v), 1);
    el.innerHTML = activeData.map(d => `
    <div class="bar-group">
      <div class="bar-val" style="color:var(--dg);">${d.v}</div>
      <div class="bar-stack" style="height:120px;width:100%;justify-content:flex-end;">
        <div title="${d.lbl}: ${d.v} breaches" style="width:100%;height:${Math.round(d.v / max * 100)}%;background:var(--dg);border-radius:4px 4px 0 0;opacity:.8;min-height:3px;"></div>
      </div>
      <div class="bar-lbl">${d.lbl}</div>
    </div>`).join('');
};

window.buildTechDailyBar = function (data) {
    const el = document.getElementById('tech-daily-bar');
    if (!el) return;
    
    // Dynamically update the sub-label if date range is available
    const subLabel = document.getElementById('tech-daily-sub-label');
    if (subLabel && window.lastDashboardData && window.lastDashboardData.trend && window.lastDashboardData.trend.length > 0) {
        const trend = window.lastDashboardData.trend;
        const startD = new Date(trend[0].date);
        const endD = new Date(trend[trend.length - 1].date);
        const options = { month: 'short', day: 'numeric', year: 'numeric' };
        subLabel.textContent = `Per technician — ${startD.toLocaleDateString('en-US', options)} to ${endD.toLocaleDateString('en-US', options)}`;
    }

    let labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    if (data && data.labels) {
        labels = data.labels;
    }
    const numIntervals = labels.length;

    let agents = [];
    if (data && data.daily_bar && data.tech_workload && data.tech_workload.length > 0) {
        const colors = ['#2f4de0', '#7c3aed', '#0b8c78', '#b87800'];
        agents = data.tech_workload.slice(0, 4).map((tech, idx) => {
            const vals = [];
            for (let d = 0; d < numIntervals; d++) {
                const dayVals = data.daily_bar[d] || [];
                vals.push(dayVals[idx] || 0);
            }
            return {
                nm: tech.initials,
                col: colors[idx % colors.length],
                vals: vals
            };
        });
    }

    let max = 0;
    if (agents.length > 0) {
        for (let d = 0; d < numIntervals; d++) {
            const total = agents.reduce((s, a) => s + (a.vals[d] || 0), 0);
            if (total > max) max = total;
        }
    }
    
    if (max === 0) {
        el.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:120px;width:100%;color:var(--mu);font-size:13.5px;font-weight:500;">No resolution data for this period</div>';
        return;
    }
    
    el.innerHTML = labels.map((d, di) => {
        const total = agents.reduce((s, a) => s + (a.vals[di] || 0), 0);
        
        // Label throttling
        let showLabel = true;
        if (numIntervals > 10 && numIntervals <= 15) {
            showLabel = (di % 2 === 0);
        } else if (numIntervals > 15) {
            showLabel = (di % 5 === 0 || di === numIntervals - 1);
        }
        
        return `<div class="bar-group">
      <div class="bar-val">${total}</div>
      <div class="bar-stack" style="height:120px;width:100%;justify-content:flex-end;gap:1px;">
        ${agents.map(a => `<div style="width:100%;height:${Math.round((a.vals[di] || 0) / max * 100)}%;background:${a.col};min-height:2px;border-radius:${a === agents[0] ? '4px 4px 0 0' : '0'};" title="${a.nm}: ${a.vals[di]} tickets"></div>`).join('')}
      </div>
      <div class="bar-lbl" style="font-size: 10px; visibility: ${showLabel ? 'visible' : 'hidden'};">${d}</div>
    </div>`;
    }).join('');
};

/* ══ TOAST ══ */
window.showToast = function (msg) {
    let t = document.getElementById('_toast');
    if (!t) {
        t = document.createElement('div');
        t.id = '_toast';
        t.style.cssText = 'position:fixed;bottom:22px;right:22px;background:#141928;color:#fff;padding:11px 16px;border-radius:10px;font-size:13.5px;font-weight:500;box-shadow:0 4px 24px rgba(20,25,46,.15);z-index:999;display:flex;align-items:center;gap:8px;animation:fadeUp .25s ease both;';
        document.body.appendChild(t);
    }
    t.textContent = msg;
    t.style.display = 'flex';
    clearTimeout(t._t);
    t._t = setTimeout(() => t.style.display = 'none', 2800);
};

/* ══ DYNAMIC CHART & LIST HELPERS ══ */
window.updateTrendChart = function (trendData) {
    const svg = document.getElementById('trend-svg');
    if (!svg) return;
    
    if (trendData && trendData.length > 0) {
        const startD = new Date(trendData[0].date);
        const endD = new Date(trendData[trendData.length - 1].date);
        const options = { month: 'short', day: 'numeric', year: 'numeric' };
        const labelEl = document.getElementById('trend-sub-label');
        if (labelEl) {
            labelEl.textContent = `Daily tickets — ${startD.toLocaleDateString('en-US', options)} to ${endD.toLocaleDateString('en-US', options)}`;
        }
    }
    
    const width = 560;
    const height = 160;
    const paddingLeft = 20;
    const paddingRight = 20;
    const paddingTop = 32;
    const paddingBottom = 32;
    
    const count = trendData.length;
    if (count === 0) return;
    
    let maxVal = Math.max(...trendData.map(d => d.total), ...trendData.map(d => d.resolved), 10);
    maxVal = Math.ceil(maxVal / 5) * 5;
    
    const textLabels = svg.querySelectorAll('text[x="0"]');
    if (textLabels.length === 4) {
        textLabels[0].textContent = maxVal;
        textLabels[1].textContent = Math.round(maxVal * 0.75);
        textLabels[2].textContent = Math.round(maxVal * 0.5);
        textLabels[3].textContent = Math.round(maxVal * 0.25);
    }
    
    const pointsTotal = [];
    const pointsResolved = [];
    const chartWidth = width - paddingLeft - paddingRight;
    const chartHeight = height - paddingTop - paddingBottom;
    
    trendData.forEach((d, idx) => {
        const x = paddingLeft + (idx / (count - 1)) * chartWidth;
        const yTotal = height - paddingBottom - (d.total / maxVal) * chartHeight;
        const yResolved = height - paddingBottom - (d.resolved / maxVal) * chartHeight;
        
        pointsTotal.push({x, y: yTotal});
        pointsResolved.push({x, y: yResolved});
    });
    
    const polylineTotalStr = pointsTotal.map(p => `${p.x},${p.y}`).join(' ');
    const polylineResolvedStr = pointsResolved.map(p => `${p.x},${p.y}`).join(' ');
    
    const areaTotalStr = `M${paddingLeft},${height - paddingBottom} ` + 
        pointsTotal.map(p => `L${p.x},${p.y}`).join(' ') + 
        ` L${pointsTotal[pointsTotal.length - 1].x},${height - paddingBottom} Z`;
        
    const areaResolvedStr = `M${paddingLeft},${height - paddingBottom} ` + 
        pointsResolved.map(p => `L${p.x},${p.y}`).join(' ') + 
        ` L${pointsResolved[pointsResolved.length - 1].x},${height - paddingBottom} Z`;
        
    const polylines = svg.querySelectorAll('polyline');
    if (polylines.length >= 2) {
        polylines[0].setAttribute('points', polylineTotalStr);
        polylines[1].setAttribute('points', polylineResolvedStr);
    }
    
    const paths = svg.querySelectorAll('path');
    if (paths.length >= 2) {
        paths[0].setAttribute('d', areaTotalStr);
        paths[1].setAttribute('d', areaResolvedStr);
    }
    
    // Remove existing tooltip circles
    const existingCircles = svg.querySelectorAll('.tooltip-circle');
    existingCircles.forEach(el => el.remove());

    // Add new tooltip circles
    trendData.forEach((d, idx) => {
        const pTotal = pointsTotal[idx];
        const pResolved = pointsResolved[idx];
        
        // Total tickets circle
        const circleTotal = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circleTotal.setAttribute('cx', pTotal.x);
        circleTotal.setAttribute('cy', pTotal.y);
        circleTotal.setAttribute('r', '6');
        circleTotal.setAttribute('fill', 'transparent');
        circleTotal.setAttribute('class', 'tooltip-circle');
        circleTotal.style.cursor = 'pointer';
        const titleTotal = document.createElementNS('http://www.w3.org/2000/svg', 'title');
        titleTotal.textContent = `Date: ${d.date}\nTotal: ${d.total}`;
        circleTotal.appendChild(titleTotal);
        svg.appendChild(circleTotal);

        // Resolved tickets circle
        const circleResolved = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circleResolved.setAttribute('cx', pResolved.x);
        circleResolved.setAttribute('cy', pResolved.y);
        circleResolved.setAttribute('r', '6');
        circleResolved.setAttribute('fill', 'transparent');
        circleResolved.setAttribute('class', 'tooltip-circle');
        circleResolved.style.cursor = 'pointer';
        const titleResolved = document.createElementNS('http://www.w3.org/2000/svg', 'title');
        titleResolved.textContent = `Date: ${d.date}\nResolved: ${d.resolved}`;
        circleResolved.appendChild(titleResolved);
        svg.appendChild(circleResolved);
    });
    
    const xLabelsGroup = svg.querySelectorAll('text[y="155"]');
    xLabelsGroup.forEach(el => el.remove());
    
    const labelStep = Math.max(1, Math.ceil(count / 6));
    trendData.forEach((d, idx) => {
        if (idx % labelStep === 0 || idx === count - 1) {
            const x = paddingLeft + (idx / (count - 1)) * chartWidth;
            const textEl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            textEl.setAttribute('x', x);
            textEl.setAttribute('y', '155');
            textEl.setAttribute('font-size', '9');
            textEl.setAttribute('fill', '#97a2bf');
            textEl.setAttribute('text-anchor', 'middle');
            textEl.textContent = d.day;
            svg.appendChild(textEl);
        }
    });
};

window.updateStatusDonut = function (statusData) {
    const statuses = [
        { key: 'Resolved', label: 'Resolved/Closed', match: ['Resolved', 'Closed'], color: 'var(--ok)' },
        { key: 'Open', label: 'Open', match: ['Open', 'Created', 'Assigned'], color: 'var(--ac)' },
        { key: 'OEM Escalated', label: 'OEM Escalated', match: ['OEM Escalated'], color: '#e0a000' },
        { key: 'Pending', label: 'Pending/On Hold', match: ['Pending', 'Client Input Pending', 'On Hold'], color: 'var(--tl)' }
    ];

    let segments = [];
    let total = 0;
    
    statuses.forEach(s => {
        let count = 0;
        s.match.forEach(m => { count += (statusData[m] || 0); });
        segments.push({ ...s, count: count });
        total += count;
    });
    
    // Add any 'Other' statuses
    let otherCount = 0;
    Object.keys(statusData).forEach(k => {
        if (!statuses.find(s => s.match.includes(k))) {
            otherCount += (statusData[k] || 0);
        }
    });
    
    if (otherCount > 0) {
        segments.push({ key: 'Other', label: 'Other', count: otherCount, color: 'var(--pu)' });
        total += otherCount;
    }
    
    const svg = document.querySelector('.donut-svg');
    if (!svg) return;
    
    const totalText = svg.querySelector('text[font-size="14"]');
    if (totalText) totalText.textContent = total;
    
    const circles = svg.querySelectorAll('circle');
    for(let i = 1; i < circles.length; i++) {
        circles[i].remove();
    }
    
    const legendContainer = document.querySelector('.donut-legend');
    if (legendContainer) {
        legendContainer.innerHTML = '';
    }
    
    const circum = 251.32;
    let currentRotation = -90;
    
    segments.forEach(seg => {
        if (seg.count > 0) {
            const pct = seg.count / total;
            const dash = (pct * circum).toFixed(1);
            
            const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            circle.setAttribute('cx', '55');
            circle.setAttribute('cy', '55');
            circle.setAttribute('r', '40');
            circle.setAttribute('fill', 'none');
            circle.setAttribute('stroke', seg.color);
            circle.setAttribute('stroke-width', '14');
            circle.setAttribute('stroke-dasharray', `${dash} 251.3`);
            circle.setAttribute('stroke-dashoffset', '0');
            circle.setAttribute('stroke-linecap', 'round');
            circle.setAttribute('transform', `rotate(${currentRotation} 55 55)`);
            circle.style.transition = 'stroke-dasharray 1s ease-out, transform 1s ease-out';
            
            svg.insertBefore(circle, svg.querySelector('text'));
            
            currentRotation += (pct * 360);
        }
        
        if (legendContainer) {
            const pctDisp = total > 0 ? Math.round((seg.count / total) * 100) : 0;
            const itemHtml = `
                <div class="dl-item">
                    <div class="dl-dot" style="background:${seg.color};"></div>
                    <span class="dl-nm">${seg.label}</span>
                    <span class="dl-val">${seg.count}</span>
                    <span class="dl-pct">${pctDisp}%</span>
                </div>
            `;
            $(legendContainer).append(itemHtml);
        }
    });
};

window.updateCategoryList = function (categories) {
    const cardTitle = Array.from(document.querySelectorAll('.cc-title')).find(el => el.textContent.trim() === 'Tickets by Category');
    if (!cardTitle) return;
    const barList = cardTitle.closest('.chart-card').querySelector('.h-bar-list');
    if (!barList) return;
    
    barList.innerHTML = '';
    const colors = ['var(--ac)', 'var(--pu)', 'var(--tl)', 'var(--ok)', 'var(--mu)'];
    
    const maxVal = Math.max(...categories.map(c => c.count), 1);
    
    categories.forEach((c, idx) => {
        const color = colors[idx % colors.length];
        const pct = Math.round((c.count / maxVal) * 100);
        const itemHtml = `
            <div class="h-bar-item">
                <div class="h-bar-meta">
                    <span class="h-bar-nm">${c.category}</span>
                    <span class="h-bar-val" style="color:${color};">${c.count}</span>
                </div>
                <div class="h-bar-track">
                    <div class="h-bar-fill" style="width:${pct}%;background:${color};"></div>
                </div>
            </div>
        `;
        $(barList).append(itemHtml);
    });
};

window.updateSLAPriorityList = function (slaByPriority) {
    const cardTitle = Array.from(document.querySelectorAll('.cc-title')).find(el => el.textContent.trim() === 'SLA by Priority');
    if (!cardTitle) return;
    const barList = cardTitle.closest('.chart-card').querySelector('.h-bar-list');
    if (!barList) return;
    
    barList.innerHTML = '';
    const priorityColors = {
        'Critical': 'var(--dg)',
        'High': 'var(--wn)',
        'Medium': 'var(--ok)',
        'Low': 'var(--ok)'
    };
    const priorityEmojis = {
        'Critical': '🚨',
        'High': '🔴',
        'Medium': '🟡',
        'Low': '🟢'
    };
    
    slaByPriority.forEach(item => {
        const prio = item.priority;
        const color = priorityColors[prio] || 'var(--ok)';
        const emoji = priorityEmojis[prio] || '🟢';
        const rate = item.rate;
        
        const itemHtml = `
            <div class="h-bar-item">
                <div class="h-bar-meta">
                    <span class="h-bar-nm">${emoji} ${prio} Priority</span>
                    <span class="h-bar-val" style="color:${color};">${rate}%</span>
                </div>
                <div class="h-bar-track">
                    <div class="h-bar-fill" style="width:${rate}%;background:${color};"></div>
                </div>
            </div>
        `;
        $(barList).append(itemHtml);
    });
};

window.updateTechWorkloadList = function (techWorkload) {
    const cardTitle = Array.from(document.querySelectorAll('.cc-title')).find(el => el.textContent.trim() === 'Technician Workload');
    if (!cardTitle) return;
    const barList = cardTitle.closest('.chart-card').querySelector('.h-bar-list');
    if (!barList) return;
    
    barList.innerHTML = '';
    const colors = ['var(--ac)', 'var(--pu)', 'var(--tl)', 'var(--wn)'];
    const avatarGradients = [
        'linear-gradient(135deg,#2f4de0,#6d88f8)',
        'linear-gradient(135deg,#7c3aed,#a78bfa)',
        'linear-gradient(135deg,#0b8c78,#2ecc95)',
        'linear-gradient(135deg,#b87800,#f5a623)'
    ];
    
    const maxVal = Math.max(...techWorkload.map(t => t.count), 1);
    
    techWorkload.forEach((t, idx) => {
        const color = colors[idx % colors.length];
        const gradient = avatarGradients[idx % avatarGradients.length];
        const pct = Math.round((t.count / maxVal) * 100);
        
        const itemEl = document.createElement('div');
        itemEl.className = 'h-bar-item';
        itemEl.style.cursor = 'pointer';
        itemEl.innerHTML = `
            <div class="h-bar-meta">
                <span class="h-bar-nm" style="display:flex;align-items:center;gap:7px;">
                    <div style="width:20px;height:20px;border-radius:50%;background:${gradient};display:grid;place-items:center;font-size:9px;font-weight:700;color:#fff;">
                        ${t.initials}
                    </div>
                    ${t.name}
                </span>
                <span class="h-bar-val" style="color:${color};">${t.count}</span>
            </div>
            <div class="h-bar-track">
                <div class="h-bar-fill" style="width:${pct}%;background:${color};"></div>
            </div>
        `;
        
        itemEl.onclick = function() {
            if (frappe.support_dashboard_page && frappe.support_dashboard_page.user_field) {
                frappe.support_dashboard_page.user_field.set_value(t.email);
            }
        };
        
        barList.appendChild(itemEl);
    });
};

window.updatePriorityDonut = function(priorityData) {
    if (!priorityData) return;
    const low = priorityData.low || 0;
    const medium = priorityData.medium || 0;
    const high = priorityData.high || 0;
    const critical = priorityData.critical || 0;
    const total = low + medium + high + critical;

    const parent = document.querySelector('#tab-volume .donut-wrap');
    if (!parent) return;

    const svg = parent.querySelector('svg');
    if (svg) {
        const totalText = svg.querySelector('text[font-size="14"]');
        if (totalText) totalText.textContent = total;

        const circles = svg.querySelectorAll('circle');
        if (circles.length >= 5) {
            const circum = 251.32;
            const pctLow = total > 0 ? (low / total) : 0;
            const pctMedium = total > 0 ? (medium / total) : 0;
            const pctHigh = total > 0 ? (high / total) : 0;
            const pctCritical = total > 0 ? (critical / total) : 0;

            const dashLow = (pctLow * circum).toFixed(1);
            const dashMedium = (pctMedium * circum).toFixed(1);
            const dashHigh = (pctHigh * circum).toFixed(1);
            const dashCritical = (pctCritical * circum).toFixed(1);

            circles[1].setAttribute('stroke-dasharray', `${dashLow} 251.3`);
            circles[2].setAttribute('stroke-dasharray', `${dashMedium} 251.3`);
            circles[3].setAttribute('stroke-dasharray', `${dashHigh} 251.3`);
            circles[4].setAttribute('stroke-dasharray', `${dashCritical} 251.3`);

            const rotLow = -90;
            const rotMedium = -90 + (pctLow * 360);
            const rotHigh = -90 + (pctLow * 360) + (pctMedium * 360);
            const rotCritical = -90 + (pctLow * 360) + (pctMedium * 360) + (pctHigh * 360);

            circles[1].setAttribute('transform', `rotate(${rotLow} 55 55)`);
            circles[1].setAttribute('stroke-dashoffset', '0');
            circles[2].setAttribute('transform', `rotate(${rotMedium} 55 55)`);
            circles[2].setAttribute('stroke-dashoffset', '0');
            circles[3].setAttribute('transform', `rotate(${rotHigh} 55 55)`);
            circles[3].setAttribute('stroke-dashoffset', '0');
            circles[4].setAttribute('transform', `rotate(${rotCritical} 55 55)`);
            circles[4].setAttribute('stroke-dashoffset', '0');
        }
    }

    const legendItems = parent.querySelectorAll('.donut-legend .dl-item');
    if (legendItems.length >= 4) {
        const pctL = total > 0 ? Math.round((low / total) * 100) : 0;
        legendItems[0].querySelector('.dl-val').textContent = low;
        legendItems[0].querySelector('.dl-pct').textContent = `${pctL}%`;

        const pctM = total > 0 ? Math.round((medium / total) * 100) : 0;
        legendItems[1].querySelector('.dl-val').textContent = medium;
        legendItems[1].querySelector('.dl-pct').textContent = `${pctM}%`;

        const pctH = total > 0 ? Math.round((high / total) * 100) : 0;
        legendItems[2].querySelector('.dl-val').textContent = high;
        legendItems[2].querySelector('.dl-pct').textContent = `${pctH}%`;

        const pctC = total > 0 ? Math.round((critical / total) * 100) : 0;
        legendItems[3].querySelector('.dl-val').textContent = critical;
        legendItems[3].querySelector('.dl-pct').textContent = `${pctC}%`;
    }
};

window.updateSLACategoryList = function(categorySla) {
    const list = document.querySelector('#tab-sla .h-bar-list');
    if (!list) return;
    list.innerHTML = '';
    if (!categorySla) return;
    categorySla.forEach((item, idx) => {
        const rate = item.rate;
        const color = rate >= 90 ? 'var(--ok)' : rate >= 75 ? 'var(--ac)' : rate >= 60 ? 'var(--wn)' : 'var(--dg)';
        list.innerHTML += `
            <div class="h-bar-item">
                <div class="h-bar-meta">
                    <span class="h-bar-nm">${item.category}</span>
                    <span class="h-bar-val" style="color:${color};">${rate}%</span>
                </div>
                <div class="h-bar-track">
                    <div class="h-bar-fill" style="width:${rate}%;background:${color};"></div>
                </div>
            </div>
        `;
    });
};

window.updateRecentSLABreaches = function(breachedTickets) {
    const tbody = document.getElementById('recent-sla-breaches-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';
    if (!breachedTickets || breachedTickets.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted">No SLA breaches in this period</td></tr>';
        return;
    }
    
    breachedTickets.forEach(issue => {
        let pColorClass = 'b-ok';
        if (issue.priority === 'Critical') pColorClass = 'b-dg';
        else if (issue.priority === 'High') pColorClass = 'b-dg';
        else if (issue.priority === 'Medium') pColorClass = 'b-wn';
        
        let sColorClass = 'b-wn';
        if (issue.status === 'Closed') sColorClass = 'b-ok';
        else if (issue.status === 'Resolved') sColorClass = 'b-ok';
        
        tbody.innerHTML += `
            <tr>
                <td><span style="color:var(--ac);font-weight:700;">${issue.name}</span></td>
                <td>${issue.customer || ''}</td>
                <td>${issue.category}</td>
                <td><span class="bdg ${pColorClass}">${issue.priority}</span></td>
                <td style="color:var(--dg);">${issue.deadline}</td>
                <td style="color:var(--dg);font-weight:600;">${issue.breach_by}</td>
                <td>${issue.assigned_to}</td>
                <td><span class="bdg ${sColorClass}">${issue.status}</span></td>
            </tr>
        `;
    });
};

window.updateTechScorecard = function(tableData) {
    const tbody = document.getElementById('tech-scorecard-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';
    if (!tableData || tableData.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" class="text-center text-muted">No technician data for this period</td></tr>';
        return;
    }
    
    const avatarGradients = [
        'linear-gradient(135deg,#0b8c78,#2ecc95)',
        'linear-gradient(135deg,#2f4de0,#6d88f8)',
        'linear-gradient(135deg,#7c3aed,#a78bfa)',
        'linear-gradient(135deg,#b87800,#f5a623)',
        'linear-gradient(135deg,#c42b2b,#e87070)'
    ];
    
    tableData.forEach((row, idx) => {
        const gradient = avatarGradients[idx % avatarGradients.length];
        const slaRateNum = parseInt(row.sla_rate) || 0;
        const slaColor = slaRateNum >= 90 ? 'var(--ok)' : slaRateNum >= 75 ? 'var(--ac)' : 'var(--wn)';
        const resRateNum = parseFloat(row.rate) || 0;
        const resColorClass = resRateNum >= 90 ? 'b-ok' : resRateNum >= 75 ? 'b-ac' : 'b-wn';
        const csatNum = parseFloat(row.csat) || 0;
        const stars = (csatNum / 20).toFixed(1);
        
        tbody.innerHTML += `
            <tr>
                <td>
                    <div class="tech-cell">
                        <div class="t-av" style="background:${gradient};">${row.initials}</div>
                        <div>
                            <div class="t-nm">${row.name}</div>
                            <div class="t-role">Technician</div>
                        </div>
                    </div>
                </td>
                <td style="font-weight:700;">${row.assigned}</td>
                <td style="font-weight:700;color:var(--ok);">${row.resolved}</td>
                <td><span class="bdg ${resColorClass}">${row.rate}</span></td>
                <td style="color:var(--ok);font-weight:600;">${row.avg_time}</td>
                <td>
                    <div style="display:flex;align-items:center;gap:4px;">
                        <div class="score-bar">
                            <div class="score-fill" style="width:${slaRateNum}%;background:${slaColor};"></div>
                        </div><span style="font-size:12px;font-weight:700;color:${slaColor};">${row.sla_rate}</span>
                    </div>
                </td>
                <td><span style="color:var(--ok);font-weight:700;">${stars}★</span></td>
                <td style="color:var(--ok);font-weight:600;">${row.breaches}</td>
                <td><span class="bdg b-ok">${row.score} / 100</span></td>
            </tr>
        `;
    });
};

window.updateTechAvgTimeList = function(tableData) {
    const list = document.querySelector('#tab-tech .h-bar-list');
    if (!list) return;
    list.innerHTML = '';
    if (!tableData || tableData.length === 0) return;
    
    const avatarGradients = [
        'linear-gradient(135deg,#0b8c78,#2ecc95)',
        'linear-gradient(135deg,#2f4de0,#6d88f8)',
        'linear-gradient(135deg,#7c3aed,#a78bfa)',
        'linear-gradient(135deg,#b87800,#f5a623)',
        'linear-gradient(135deg,#c42b2b,#e87070)'
    ];
    
    const sorted = [...tableData].sort((a, b) => {
        const tA = parseFloat(a.avg_time) || 0;
        const tB = parseFloat(b.avg_time) || 0;
        return tB - tA;
    });
    
    const maxVal = Math.max(...sorted.map(t => parseFloat(t.avg_time) || 0), 1);
    
    sorted.forEach((row, idx) => {
        const gradient = avatarGradients[idx % avatarGradients.length];
        const avgHours = parseFloat(row.avg_time) || 0;
        const pct = Math.round((avgHours / maxVal) * 100);
        const color = avgHours >= 8 ? 'var(--dg)' : avgHours >= 5 ? 'var(--ac)' : 'var(--ok)';
        
        list.innerHTML += `
            <div class="h-bar-item">
                <div class="h-bar-meta">
                    <span class="h-bar-nm" style="display:flex;align-items:center;gap:6px;">
                        <div style="width:18px;height:18px;border-radius:50%;background:${gradient};display:grid;place-items:center;font-size:8px;font-weight:700;color:#fff;">
                            ${row.initials}
                        </div>
                        ${row.name}
                    </span>
                    <span class="h-bar-val" style="color:${color};">${row.avg_time}</span>
                </div>
                <div class="h-bar-track">
                    <div class="h-bar-fill" style="width:${pct}%;background:${color};"></div>
                </div>
            </div>
        `;
    });
};

window.updateResolutionCategoryList = function(categoryTime) {
    const list = document.querySelector('#tab-resolution .h-bar-list');
    if (!list) return;
    list.innerHTML = '';
    if (!categoryTime || categoryTime.length === 0) return;
    
    const maxVal = Math.max(...categoryTime.map(c => c.avg_hours), 1);
    categoryTime.forEach((c) => {
        const pct = Math.round((c.avg_hours / maxVal) * 100);
        const color = c.avg_hours >= 10 ? 'var(--dg)' : c.avg_hours >= 6 ? 'var(--wn)' : c.avg_hours >= 3 ? 'var(--ac)' : 'var(--ok)';
        list.innerHTML += `
            <div class="h-bar-item">
                <div class="h-bar-meta">
                    <span class="h-bar-nm">${c.category}</span>
                    <span class="h-bar-val" style="color:${color};">${c.avg_hours}h</span>
                </div>
                <div class="h-bar-track">
                    <div class="h-bar-fill" style="width:${pct}%;background:${color};"></div>
                </div>
            </div>
        `;
    });
};

window.updateResolutionDistributionDonut = function(timeDist, avgResTime) {
    if (!timeDist) return;
    const less2 = timeDist.less_2h || 0;
    const bet2_8 = timeDist.between_2_8h || 0;
    const bet8_24 = timeDist.between_8_24h || 0;
    const more24 = timeDist.more_24h || 0;
    const total = less2 + bet2_8 + bet8_24 + more24;

    const parent = document.querySelector('#tab-resolution .donut-wrap');
    if (!parent) return;

    const svg = parent.querySelector('svg');
    if (svg) {
        const centerText = svg.querySelector('text[font-size="13"]');
        if (centerText) centerText.textContent = avgResTime || "0h";

        const circles = svg.querySelectorAll('circle');
        if (circles.length >= 5) {
            const circum = 251.32;
            const pctLess2 = total > 0 ? (less2 / total) : 0;
            const pctBet2_8 = total > 0 ? (bet2_8 / total) : 0;
            const pctBet8_24 = total > 0 ? (bet8_24 / total) : 0;
            const pctMore24 = total > 0 ? (more24 / total) : 0;

            const dashLess2 = (pctLess2 * circum).toFixed(1);
            const dashBet2_8 = (pctBet2_8 * circum).toFixed(1);
            const dashBet8_24 = (pctBet8_24 * circum).toFixed(1);
            const dashMore24 = (pctMore24 * circum).toFixed(1);

            circles[1].setAttribute('stroke-dasharray', `${dashLess2} 251.3`);
            circles[2].setAttribute('stroke-dasharray', `${dashBet2_8} 251.3`);
            circles[3].setAttribute('stroke-dasharray', `${dashBet8_24} 251.3`);
            circles[4].setAttribute('stroke-dasharray', `${dashMore24} 251.3`);

            const rotLess2 = -90;
            const rotBet2_8 = -90 + (pctLess2 * 360);
            const rotBet8_24 = -90 + (pctLess2 * 360) + (pctBet2_8 * 360);
            const rotMore24 = -90 + (pctLess2 * 360) + (pctBet2_8 * 360) + (pctBet8_24 * 360);

            circles[1].setAttribute('transform', `rotate(${rotLess2} 55 55)`);
            circles[1].setAttribute('stroke-dashoffset', '0');
            circles[2].setAttribute('transform', `rotate(${rotBet2_8} 55 55)`);
            circles[2].setAttribute('stroke-dashoffset', '0');
            circles[3].setAttribute('transform', `rotate(${rotBet8_24} 55 55)`);
            circles[3].setAttribute('stroke-dashoffset', '0');
            circles[4].setAttribute('transform', `rotate(${rotMore24} 55 55)`);
            circles[4].setAttribute('stroke-dashoffset', '0');
        }
    }

    const legendItems = parent.querySelectorAll('.donut-legend .dl-item');
    if (legendItems.length >= 4) {
        const pctL2 = total > 0 ? Math.round((less2 / total) * 100) : 0;
        legendItems[0].querySelector('.dl-val').textContent = less2;
        legendItems[0].querySelector('.dl-pct').textContent = `${pctL2}%`;

        const pctB2 = total > 0 ? Math.round((bet2_8 / total) * 100) : 0;
        legendItems[1].querySelector('.dl-val').textContent = bet2_8;
        legendItems[1].querySelector('.dl-pct').textContent = `${pctB2}%`;

        const pctB8 = total > 0 ? Math.round((bet8_24 / total) * 100) : 0;
        legendItems[2].querySelector('.dl-val').textContent = bet8_24;
        legendItems[2].querySelector('.dl-pct').textContent = `${pctB8}%`;

        const pctM24 = total > 0 ? Math.round((more24 / total) * 100) : 0;
        legendItems[3].querySelector('.dl-val').textContent = more24;
        legendItems[3].querySelector('.dl-pct').textContent = `${pctM24}%`;
    }
};

window.updateChannelResolutionTime = function(channelTime) {
    const parent = document.getElementById('channel-resolution-time-container');
    if (!parent) return;
    
    parent.innerHTML = '';
    if (!channelTime || channelTime.length === 0) {
        parent.innerHTML = '<div class="text-center text-muted">No channel data</div>';
        return;
    }
    
    const channelColors = {
        'Portal': '#2f4de0',
        'Customer Portal': '#2f4de0',
        'Email': '#1a8f5c',
        'Phone': '#e0a000',
        'Phone Call': '#e0a000',
        'Agent': '#c42b2b',
        'Agent Created': '#c42b2b'
    };
    
    const channelTrends = {
        'Portal': '↓ fastest',
        'Customer Portal': '↓ fastest',
        'Email': '↓ good',
        'Phone': '→ moderate',
        'Phone Call': '→ moderate',
        'Agent': '↑ complex',
        'Agent Created': '↑ complex'
    };
    
    const channelTrendColors = {
        'Portal': 'var(--ok)',
        'Customer Portal': 'var(--ok)',
        'Email': 'var(--ac)',
        'Phone': 'var(--wn)',
        'Phone Call': 'var(--wn)',
        'Agent': 'var(--dg)',
        'Agent Created': 'var(--dg)'
    };

    channelTime.forEach(c => {
        const name = c.channel;
        const color = channelColors[name] || '#7c3aed';
        const trend = channelTrends[name] || '→ moderate';
        const trendColor = channelTrendColors[name] || 'var(--ac)';
        
        const h = c.avg_hours;
        const pts = `0,${Math.round(25 - Math.min(20, h * 1.5))} 13,${Math.round(20 - Math.min(15, h))} 26,${Math.round(22 - Math.min(18, h))} 39,${Math.round(15 - Math.min(12, h))} 52,${Math.round(18 - Math.min(14, h))} 65,${Math.round(12 - Math.min(9, h))} 80,${Math.round(10 - Math.min(8, h))}`;
        
        const rowHtml = `
            <div class="spark-row">
                <div class="spark-info">
                    <div class="spark-nm">${name}</div>
                    <div class="spark-meta">${c.count} tickets resolved</div>
                </div>
                <svg class="spark-svg" width="80" height="30" viewBox="0 0 80 30">
                    <polyline points="${pts}" fill="none" stroke="${color}"
                        stroke-width="1.5" stroke-linecap="round" />
                </svg>
                <div>
                    <div class="spark-val">${c.avg_hours}h</div>
                    <div class="spark-trend" style="color:${trendColor};">${trend}</div>
                </div>
            </div>
        `;
        $(parent).append(rowHtml);
    });
};

window.updateOverviewDashboard = function (data) {
    if (!data) return;
    
    // Save last received data globally to allow re-drawing on tab switches
    window.lastDashboardData = data;
    
    const period = $(".quick-filters .qf.active").attr("data-filter-period") || "month";
    const catSub = document.getElementById('category-sub-label');
    if (catSub) {
        if (period === 'month') catSub.textContent = 'This month';
        else if (period === 'week') catSub.textContent = 'This week';
        else if (period === 'quarter') catSub.textContent = 'This quarter';
        else if (period === 'year') catSub.textContent = 'This year';
        else catSub.textContent = 'Selected period';
    }
    const techSub = document.getElementById('tech-sub-label');
    if (techSub) {
        if (period === 'month') techSub.textContent = 'Tickets this month';
        else if (period === 'week') techSub.textContent = 'Tickets this week';
        else if (period === 'quarter') techSub.textContent = 'Tickets this quarter';
        else if (period === 'year') techSub.textContent = 'Tickets this year';
        else techSub.textContent = 'Tickets selected period';
    }
    
    const kpis = data.kpis;
    if (kpis) {
        if (window.animateCount) {
            window.animateCount('kv-total', kpis.total, '');
            window.animateCount('kv-resolved', kpis.resolved, '');
            window.animateCount('kv-sla', kpis.sla, '%');
            window.animateCount('kv-csat', kpis.csat, '%');
        }
        const avgEl = document.getElementById('kv-avgres');
        if (avgEl) {
            const val = parseFloat(kpis.avgres) || 0.0;
            avgEl.innerHTML = val.toFixed(1) + '<span style="font-size:16px;">h</span>';
        }
    }
    
    if (data.trend) {
        window.updateTrendChart(data.trend);
    }
    
    if (data.status) {
        window.updateStatusDonut(data.status);
    }
    
    if (data.categories) {
        window.updateCategoryList(data.categories);
    }
    
    if (data.sla_by_priority) {
        window.updateSLAPriorityList(data.sla_by_priority);
    }
    
    if (data.tech_workload) {
        window.updateTechWorkloadList(data.tech_workload);
    }
    
    if (data.heatmap) {
        window.buildHeatmap(data.heatmap);
    }

    // Call Volume tab updates
    if (data.volume) {
        if (window.buildWeeklyBar) window.buildWeeklyBar(data.volume.weekly_bar);
        if (window.updatePriorityDonut) window.updatePriorityDonut(data.volume.priority_donut);
        if (window.buildMonthlyStack) window.buildMonthlyStack(data.volume.monthly_stack);
    }
    
    // Call SLA tab updates
    if (data.sla) {
        const sk = data.sla.kpis;
        if (sk) {
            if (window.animateCount) {
                window.animateCount('sla-val-rate', sk.rate, '%');
                window.animateCount('sla-val-breaches', sk.breaches, '');
                window.animateCount('sla-val-risk', sk.at_risk, '');
            }
            const sDurEl = document.getElementById('sla-val-duration');
            if (sDurEl) {
                sDurEl.textContent = sk.avg_duration + 'h';
            }
        }
        if (window.updateSLACategoryList) window.updateSLACategoryList(data.sla.category_sla);
        if (window.buildSLABreachBar) window.buildSLABreachBar(data.sla.weekly_breach);
        if (window.updateRecentSLABreaches) window.updateRecentSLABreaches(data.sla.breached_tickets);
    }
    
    // Call Technician Performance tab updates
    if (data.tech) {
        if (window.updateTechScorecard) window.updateTechScorecard(data.tech.table);
        if (window.buildTechDailyBar) window.buildTechDailyBar(data.tech);
        if (window.updateTechAvgTimeList) window.updateTechAvgTimeList(data.tech.table);
    }
    
    // Call Resolution tab updates
    if (data.resolution) {
        const rk = data.resolution.kpis;
        if (rk) {
            if (window.animateCount) {
                window.animateCount('res-val-fcr', rk.first_contact, '%');
            }
            const rAvgEl = document.getElementById('res-val-avg');
            if (rAvgEl) rAvgEl.innerHTML = rk.avg + '<span style="font-size:16px;">h</span>';
            const rMedEl = document.getElementById('res-val-median');
            if (rMedEl) rMedEl.innerHTML = rk.median + '<span style="font-size:16px;">h</span>';
            const rLngEl = document.getElementById('res-val-longest');
            if (rLngEl) rLngEl.innerHTML = rk.longest + '<span style="font-size:16px;">h</span>';
        }
        if (window.updateResolutionCategoryList) window.updateResolutionCategoryList(data.resolution.category_time);
        if (window.updateResolutionDistributionDonut) window.updateResolutionDistributionDonut(data.resolution.time_dist, data.resolution.kpis.avg + 'h');
        if (window.updateChannelResolutionTime) window.updateChannelResolutionTime(data.resolution.channel_time);
    }
};

window.updateUserTabKPIs = function () {
    const user_filter = frappe.support_dashboard_page ? frappe.support_dashboard_page.selected_user : null;
    
    // Bind page length buttons
    const btnContainer = document.getElementById("user-table-page-size-btns");
    if (btnContainer && !btnContainer.dataset.listenerAttached) {
        btnContainer.dataset.listenerAttached = "true";
        btnContainer.querySelectorAll(".btn-paging").forEach(btn => {
            btn.addEventListener("click", () => {
                const limit = parseInt(btn.dataset.value, 10);
                window.userTableLimit = limit;
                
                // Update styling
                btnContainer.querySelectorAll(".btn-paging").forEach(b => {
                    const isActive = parseInt(b.dataset.value, 10) === limit;
                    b.classList.toggle("active-pagination", isActive);
                    b.classList.toggle("btn-info", isActive);
                    if (isActive) {
                        b.style.backgroundColor = "#0ea5e9";
                        b.style.borderColor = "#0284c7";
                        b.style.color = "#ffffff";
                        b.style.fontWeight = "700";
                    } else {
                        b.style.backgroundColor = "";
                        b.style.borderColor = "";
                        b.style.color = "";
                        b.style.fontWeight = "";
                    }
                });

                window.loadUserTabKPITable(window.activeUserKPIType, true);
            });
        });
    }

    // Bind click listener to the load more button once
    const loadMoreBtn = document.getElementById("user-table-load-more-btn");
    if (loadMoreBtn && !loadMoreBtn.dataset.listenerAttached) {
        loadMoreBtn.dataset.listenerAttached = "true";
        loadMoreBtn.addEventListener("click", () => {
            window.loadUserTabKPITable(window.activeUserKPIType, false);
        });
    }

    frappe.call({
        method: "renewal_module.custom_module.page.support_dashboard.support_dashboard.get_user_today_kpis",
        args: {
            user_filter: user_filter
        },
        callback: function (r) {
            if (r.message) {
                window.renderUserTodayKPIs(r.message);
                // Load default "open" tickets in the table
                window.loadUserTabKPITable("open", true);
            }
        }
    });
};

window.renderUserTodayKPIs = function (data) {
    window.globalSupportData = data;
    const kpiContainer = document.getElementById("user-kpi-container");
    if (!kpiContainer) return;
    
    kpiContainer.replaceChildren();

    const USER_KPI_CONFIG = {
        "open": { icon: "🎫", label: "Open Tickets", colorClass: "k-blue", status: "Open" },
        "critical_open": { icon: "🔥", label: "Critical Open", colorClass: "k-red", status: "Critical Open" },
        "sla_due_today": { icon: "⏰", label: "SLA Due Today", colorClass: "k-amber", status: "SLA Due Today" },
        "sla_breached": { icon: "⚠️", label: "SLA Breached", colorClass: "k-red", status: "Failed" },
        "overdue": { icon: "🚨", label: "Overdue Tickets", colorClass: "k-red", status: "Overdue" },
        "client_pending": { icon: "⏳", label: "Client Pending", colorClass: "k-amber", status: "Client Pending" },
        "oem_escalated": { icon: "⏸️", label: "OEM Escalated", colorClass: "k-amber", status: "OEM Escalated" },
        "created": { icon: "✏️", label: "Created Today", colorClass: "k-purple", status: "Created" },
        "resolved": { icon: "✅", label: "Resolved Today", colorClass: "k-green", status: "Resolved" },
        "closed": { icon: "🔒", label: "Closed Tickets", colorClass: "k-green", status: "Closed" },
        "tasks": { icon: "📋", label: "Tasks Today", colorClass: "k-purple", status: "tasks" },
        "calls": { icon: "📞", label: "Calls Today", colorClass: "k-blue", status: "calls" },
        "appointments": { icon: "📅", label: "Appointments Today", colorClass: "k-amber", status: "appointments" }
    };

    Object.keys(USER_KPI_CONFIG).forEach(key => {
        const count = data[key] || 0;
        const config = USER_KPI_CONFIG[key];

        const kpi = document.createElement("div");
        kpi.className = `kpi ticket-status-card ${config.colorClass}`;
        kpi.setAttribute("data-status", config.status);
        kpi.style.animationDelay = ".04s";
        kpi.style.cursor = "pointer";

        const kpiIco = document.createElement("div");
        kpiIco.className = "kpi-ico";
        kpiIco.style.padding = "10px";
        kpiIco.style.borderRadius = "50%";
        kpiIco.style.width = "40px";
        kpiIco.style.height = "40px";
        kpiIco.style.display = "grid";
        kpiIco.style.placeItems = "center";

        const iconSpan = document.createElement("span");
        iconSpan.style.fontSize = "20px";
        iconSpan.textContent = config.icon;
        kpiIco.appendChild(iconSpan);

        const kpiVal = document.createElement("div");
        kpiVal.className = "kpi-val";
        kpiVal.style.marginTop = "10px";
        kpiVal.style.fontSize = "24px";
        kpiVal.style.fontWeight = "800";
        kpiVal.style.fontFamily = "'Syne'";
        kpiVal.textContent = count;

        const kpiLabel = document.createElement("div");
        kpiLabel.className = "kpi-label";
        kpiLabel.style.fontSize = "13px";
        kpiLabel.style.color = "var(--m2)";
        kpiLabel.style.marginTop = "4px";
        kpiLabel.textContent = config.label;

        kpi.appendChild(kpiIco);
        kpi.appendChild(kpiVal);
        kpi.appendChild(kpiLabel);

        kpiContainer.appendChild(kpi);
    });

    const pageWrapper = frappe.support_dashboard_page ? frappe.support_dashboard_page.page.wrapper : null;
    if (pageWrapper) {
        const wrapper = pageWrapper[0] || pageWrapper;
        
        // Map of KPI labels to key type identifiers
        const kpiTypes = {
            "Open Tickets": "open",
            "Closed Tickets": "closed",
            "SLA Breached": "sla_breached",
            "OEM Escalated": "oem_escalated",
            "Created Today": "created",
            "Resolved Today": "resolved",
            "Overdue Tickets": "overdue",
            "Client Pending": "client_pending",
            "Critical Open": "critical_open",
            "SLA Due Today": "sla_due_today",
            "Tasks Today": "tasks",
            "Calls Today": "calls",
            "Appointments Today": "appointments"
        };

        const cards = wrapper.querySelectorAll('#user-kpi-container .ticket-status-card');
        cards.forEach(card => {
            const labelText = card.querySelector('.kpi-label').textContent.trim();
            const kpiType = kpiTypes[labelText];

            card.addEventListener('click', () => {
                // Remove active highlight from all cards
                cards.forEach(c => {
                    c.style.border = "1px solid var(--b2)";
                    c.style.boxShadow = "none";
                });
                
                // Add active highlight to clicked card
                card.style.border = "1px solid var(--ac)";
                card.style.boxShadow = "0 2px 8px rgba(0, 0, 0, 0.08)";

                if (kpiType) {
                    window.loadUserTabKPITable(kpiType, true);
                }
            });

            // Set default active styling on "Open Tickets" card during load
            if (kpiType === "open") {
                card.style.border = "1px solid var(--ac)";
                card.style.boxShadow = "0 2px 8px rgba(0, 0, 0, 0.08)";
            } else {
                card.style.border = "1px solid var(--b2)";
                card.style.boxShadow = "none";
            }
        });
    }
};

window.loadUserTabKPITable = function (kpi_type, reset = true) {
    window.activeUserKPIType = kpi_type;
    
    if (reset) {
        window.userTabTableOffset = 0;
    }

    window.userTableLimit = window.userTableLimit || 10;
    const limit = window.userTableLimit;
    const offset = window.userTabTableOffset;

    const user_filter = frappe.support_dashboard_page ? frappe.support_dashboard_page.selected_user : null;
    
    // Update headers based on kpi_type
    const titles = {
        "open": { title: "Open Tickets", sub: "Active unresolved support tickets" },
        "closed": { title: "Closed Tickets", sub: "Tickets closed today" },
        "sla_breached": { title: "SLA Breached Tickets", sub: "Currently unresolved tickets with SLA breach" },
        "oem_escalated": { title: "OEM Escalated Tickets", sub: "Tickets currently escalated to OEM" },
        "created": { title: "Created Today", sub: "Tickets registered today" },
        "resolved": { title: "Resolved Today", sub: "Tickets resolved today" },
        "overdue": { title: "Overdue Tickets", sub: "Open tickets with SLA deadline in the past" },
        "client_pending": { title: "Client Pending Tickets", sub: "Tickets waiting for customer response" },
        "critical_open": { title: "Critical Open Tickets", sub: "Open tickets with Critical or High priority" },
        "sla_due_today": { title: "SLA Due Today", sub: "Tickets whose resolution SLA expires today" },
        "tasks": { title: "Tasks Today", sub: "Tasks due today" },
        "calls": { title: "Calls Today", sub: "Call list events scheduled today" },
        "appointments": { title: "Appointments Today", sub: "Appointments scheduled today" }
    };
    
    const config = titles[kpi_type] || { title: "Workspace Items", sub: "Today's items" };
    const titleEl = document.getElementById("user-table-title");
    const subEl = document.getElementById("user-table-subtitle");
    if (titleEl) titleEl.textContent = config.title;
    if (subEl) subEl.textContent = config.sub;

    const thead = document.getElementById("user-table-head");
    const tbody = document.getElementById("user-table-body");
    if (!thead || !tbody) return;

    const isTicketKpi = ["open", "closed", "sla_breached", "oem_escalated", "created", "resolved", "overdue", "client_pending", "critical_open", "sla_due_today"].includes(kpi_type);
    
    if (reset) {
        thead.replaceChildren();
        const trHead = document.createElement("tr");
        trHead.style.background = "var(--bg2)";
        trHead.style.borderBottom = "2px solid var(--b2)";

        let columns = [];
        if (isTicketKpi) {
            columns = [
                { label: "TICKET", width: "12%" },
                { label: "SUBJECT", width: "28%" },
                { label: "QUERY TYPE", width: "14%" },
                { label: "PRIORITY", width: "10%" },
                { label: "STATUS", width: "12%" },
                { label: "SLA", width: "14%" },
                { label: "WORKING AGENT", width: "10%" }
            ];
        } else if (kpi_type === "tasks") {
            columns = [
                { label: "TASK", width: "15%" },
                { label: "SUBJECT", width: "30%" },
                { label: "STATUS", width: "12%" },
                { label: "PRIORITY", width: "12%" },
                { label: "DUE DATE", width: "14%" },
                { label: "ASSIGNED TO", width: "17%" }
            ];
        } else if (kpi_type === "calls") {
            columns = [
                { label: "CALL LIST", width: "15%" },
                { label: "SUBJECT", width: "22%" },
                { label: "CUSTOMER", width: "20%" },
                { label: "STATUS", width: "12%" },
                { label: "START DATE & TIME", width: "18%" },
                { label: "CREATED BY", width: "13%" }
            ];
        } else if (kpi_type === "appointments") {
            columns = [
                { label: "APPOINTMENT", width: "13%" },
                { label: "CUSTOMER", width: "25%" },
                { label: "STATUS", width: "12%" },
                { label: "SCHEDULED TIME", width: "18%" },
                { label: "PARTICIPANTS", width: "17%" },
                { label: "ORGANISER", width: "15%" }
            ];
        }

        columns.forEach(col => {
            const th = document.createElement("th");
            th.style.padding = "12px 10px";
            th.style.fontWeight = "600";
            th.style.color = "var(--m2)";
            th.style.borderBottom = "2px solid var(--b2)";
            if (col.width) th.style.width = col.width;
            th.textContent = col.label;
            trHead.appendChild(th);
        });
        thead.appendChild(trHead);

        const totalColSpan = columns.length;
        tbody.innerHTML = `<tr><td colspan="${totalColSpan}" style="text-align:center; padding:20px; color:var(--m2);">Loading ${config.title}...</td></tr>`;
    }

    const loadMoreBtn = document.getElementById("user-table-load-more-btn");
    if (loadMoreBtn) loadMoreBtn.style.display = "none";

    frappe.call({
        method: "renewal_module.custom_module.page.support_dashboard.support_dashboard.get_user_today_kpi_list",
        args: {
            user_filter: user_filter,
            kpi_type: kpi_type,
            offset: offset,
            limit: limit
        },
        callback: function (r) {
            if (reset) {
                tbody.replaceChildren();
            }

            const data = r.message || [];
            const totalColSpan = thead.querySelectorAll("th").length || 8;

            if (reset && data.length === 0) {
                const tr = document.createElement("tr");
                tr.innerHTML = `<td colspan="${totalColSpan}" style="text-align:center; padding:20px; color:var(--m2);">No ${config.title.toLowerCase()} found.</td>`;
                tbody.appendChild(tr);
                return;
            }

            data.forEach(item => {
                const tr = document.createElement("tr");
                tr.style.borderBottom = "1px solid var(--b2)";
                tr.style.cursor = "pointer";
                tr.style.transition = "background-color 0.15s ease";

                tr.addEventListener("mouseenter", () => {
                    tr.style.backgroundColor = "var(--bg2)";
                });
                tr.addEventListener("mouseleave", () => {
                    tr.style.backgroundColor = "transparent";
                });

                // Determine custom page route path based on doctype
                let routeName = "";
                if (item.doctype === "Issue") routeName = "ticket-list";
                else if (item.doctype === "Appointment") routeName = "appointments";
                else if (item.doctype === "Call List") routeName = "call-lists";
                else if (item.doctype === "Task") routeName = "tasks";
                else routeName = item.doctype.toLowerCase().replace(" ", "-");

                const detailUrl = `/app/${routeName}/${item.name}`;
                const standardEditUrl = `/app/${item.doctype.toLowerCase().replace(" ", "-")}/${item.name}`;

                if (isTicketKpi) {
                    // ID Column
                    const tdId = document.createElement("td");
                    tdId.style.padding = "12px 10px";
                    tdId.style.verticalAlign = "middle";
                    const aId = document.createElement("a");
                    aId.href = detailUrl;
                    aId.textContent = item.name;
                    aId.style.color = "var(--ac)";
                    aId.style.textDecoration = "none";
                    aId.style.fontWeight = "700";
                    tdId.appendChild(aId);

                    // Subject / Title Column (Displays Subject + Customer name underneath)
                    const tdSubject = document.createElement("td");
                    tdSubject.style.padding = "12px 10px";
                    tdSubject.style.verticalAlign = "middle";
                    const titleDiv = document.createElement("div");
                    titleDiv.style.fontWeight = "600";
                    titleDiv.style.color = "var(--m1)";
                    titleDiv.style.fontSize = "13.5px";
                    titleDiv.style.marginBottom = "2px";
                    titleDiv.style.overflow = "hidden";
                    titleDiv.style.textOverflow = "ellipsis";
                    titleDiv.style.whiteSpace = "nowrap";
                    titleDiv.title = item.title || "";
                    titleDiv.textContent = item.title;
                    const custDiv = document.createElement("div");
                    custDiv.style.fontSize = "12px";
                    custDiv.style.color = "var(--m2)";
                    custDiv.style.overflow = "hidden";
                    custDiv.style.textOverflow = "ellipsis";
                    custDiv.style.whiteSpace = "nowrap";
                    custDiv.title = item.customer || "";
                    custDiv.textContent = item.customer || "—";
                    tdSubject.appendChild(titleDiv);
                    tdSubject.appendChild(custDiv);

                    // Query Type Column
                    const tdQueryType = document.createElement("td");
                    tdQueryType.style.padding = "12px 10px";
                    tdQueryType.style.verticalAlign = "middle";
                    if (item.query_type) {
                        const spanQ = document.createElement("span");
                        spanQ.style.background = "var(--bg2)";
                        spanQ.style.border = "1px solid var(--b2)";
                        spanQ.style.padding = "4px 8px";
                        spanQ.style.borderRadius = "6px";
                        spanQ.style.fontSize = "12px";
                        spanQ.style.color = "var(--m1)";
                        spanQ.style.display = "inline-flex";
                        spanQ.style.alignItems = "center";
                        spanQ.style.gap = "4px";
                        spanQ.innerHTML = `<i class="fa fa-folder-open" style="color:var(--ac);"></i> ${item.query_type}`;
                        tdQueryType.appendChild(spanQ);
                    } else {
                        tdQueryType.textContent = "—";
                    }

                    // Priority Column
                    const tdPriority = document.createElement("td");
                    tdPriority.style.padding = "12px 10px";
                    tdPriority.style.verticalAlign = "middle";
                    if (item.priority) {
                        const prio = item.priority.toLowerCase();
                        const prioColor = prio === 'high' || prio === 'urgent' ? 'red' : prio === 'medium' ? 'orange' : 'blue';
                        const spanP = document.createElement("span");
                        spanP.className = `indicator ${prioColor}`;
                        spanP.textContent = item.priority;
                        tdPriority.appendChild(spanP);
                    } else {
                        tdPriority.textContent = "—";
                    }

                    // Status Column
                    const tdStatus = document.createElement("td");
                    tdStatus.style.padding = "12px 10px";
                    tdStatus.style.verticalAlign = "middle";
                    const spanSt = document.createElement("span");
                    const st = (item.status || "").toLowerCase();
                    let stColor = "gray";
                    if (st === "open" || st === "assigned") stColor = "blue";
                    else if (st === "closed" || st === "resolved") stColor = "green";
                    else if (st === "oem escalated") stColor = "purple";
                    else if (st === "on hold" || st === "client input pending") stColor = "orange";
                    spanSt.className = `indicator ${stColor}`;
                    spanSt.textContent = item.status;
                    tdStatus.appendChild(spanSt);

                    // SLA Column
                    const tdSla = document.createElement("td");
                    tdSla.style.padding = "12px 10px";
                    tdSla.style.verticalAlign = "middle";
                    if (item.sla_resolution_by) {
                        const deadline = new Date(item.sla_resolution_by);
                        const now = new Date();
                        const diffMs = deadline - now;
                        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
                        const diffHours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
                        const isBreached = item.sla === 'Failed' || diffMs < 0;

                        let statusLabel = "";
                        if (isBreached) {
                            const absDays = Math.abs(diffDays);
                            statusLabel = `Breached (-${absDays}d)`;
                        } else {
                            statusLabel = `Remaining (${diffDays}d ${diffHours}h)`;
                        }

                        tdSla.innerHTML = `
                            <div style="font-size:12px; color:${isBreached ? '#b91c1c' : '#059669'}; font-weight:600; display:flex; align-items:center; gap:4px;">
                                ${frappe.datetime.global_date_format(item.sla_resolution_by)} ${isBreached ? '<span style="font-size:13px;">⚠️</span>' : ''}
                            </div>
                            <div style="height: 4px; width: 100px; background: ${isBreached ? '#ef4444' : '#10b981'}; border-radius: 2px; margin: 4px 0;"></div>
                            <div style="font-size:11px; color:var(--m2); font-weight:500;">${statusLabel}</div>
                        `;
                    } else {
                        tdSla.textContent = "—";
                    }

                    // Assign Agent (Working Agent Only) Column
                    const tdAgent = document.createElement("td");
                    tdAgent.style.padding = "12px 10px";
                    tdAgent.style.verticalAlign = "middle";
                    const agentVal = item.working_agent || "";
                    if (agentVal) {
                        const initials = agentVal.split("@")[0].substring(0, 2).toUpperCase();
                        const wrapDiv = document.createElement("div");
                        wrapDiv.style.display = "flex";
                        wrapDiv.style.alignItems = "center";
                        wrapDiv.style.gap = "8px";
                        wrapDiv.title = agentVal;
                        wrapDiv.innerHTML = `
                            <div style="width: 28px; height: 28px; border-radius: 50%; background: #4b5563; color: #fff; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; flex-shrink:0;" title="${agentVal}">${initials}</div>
                            <span style="font-size: 12.5px; color: var(--m1); max-width: 110px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${agentVal}">${agentVal}</span>
                        `;
                        tdAgent.appendChild(wrapDiv);
                    } else {
                        tdAgent.textContent = "—";
                    }

                    tr.appendChild(tdId);
                    tr.appendChild(tdSubject);
                    tr.appendChild(tdQueryType);
                    tr.appendChild(tdPriority);
                    tr.appendChild(tdStatus);
                    tr.appendChild(tdSla);
                    tr.appendChild(tdAgent);

                } else if (kpi_type === "tasks") {
                    // Columns: TASK, SUBJECT, STATUS, PRIORITY, DUE DATE, ASSIGNED TO (avatar stack)
                    const tdId = document.createElement("td");
                    tdId.style.padding = "12px 10px";
                    const aId = document.createElement("a");
                    aId.href = detailUrl;
                    aId.textContent = item.name;
                    aId.style.color = "var(--ac)";
                    aId.style.textDecoration = "none";
                    aId.style.fontWeight = "700";
                    tdId.appendChild(aId);

                    const tdSubject = document.createElement("td");
                    tdSubject.style.padding = "12px 10px";
                    tdSubject.style.overflow = "hidden";
                    tdSubject.style.textOverflow = "ellipsis";
                    tdSubject.style.whiteSpace = "nowrap";
                    tdSubject.style.maxWidth = "200px";
                    tdSubject.title = item.title || "";
                    tdSubject.textContent = item.title;

                    const tdStatus = document.createElement("td");
                    tdStatus.style.padding = "12px 10px";
                    const spanSt = document.createElement("span");
                    spanSt.className = `indicator blue`;
                    spanSt.textContent = item.status;
                    tdStatus.appendChild(spanSt);

                    const tdPriority = document.createElement("td");
                    tdPriority.style.padding = "12px 10px";
                    const spanP = document.createElement("span");
                    const prio = (item.priority || "").toLowerCase();
                    const prioColor = prio === 'high' || prio === 'urgent' ? 'red' : prio === 'medium' ? 'orange' : 'blue';
                    spanP.className = `indicator ${prioColor}`;
                    spanP.textContent = item.priority || "—";
                    tdPriority.appendChild(spanP);

                    const tdDate = document.createElement("td");
                    tdDate.style.padding = "12px 10px";
                    tdDate.textContent = item.date ? frappe.datetime.global_date_format(item.date) : "—";

                    // ASSIGNED TO — stacked avatars from assigned_users list
                    const tdAssigned = document.createElement("td");
                    tdAssigned.style.padding = "12px 10px";
                    const taskAssignees = Array.isArray(item.assigned_users) ? item.assigned_users.filter(Boolean) : [];
                    if (taskAssignees.length > 0) {
                        const stackDiv = document.createElement("div");
                        stackDiv.style.display = "flex";
                        stackDiv.style.alignItems = "center";
                        taskAssignees.slice(0, 4).forEach((email, idx) => {
                            const initials = email.split("@")[0].substring(0, 2).toUpperCase() || "?";
                            const circle = document.createElement("div");
                            circle.title = email;
                            circle.style.cssText = `width:26px;height:26px;border-radius:50%;background:#4f46e5;color:#fff;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;border:2px solid #fff;margin-left:${idx > 0 ? '-7px' : '0'};z-index:${10 - idx};flex-shrink:0;`;
                            circle.textContent = initials;
                            stackDiv.appendChild(circle);
                        });
                        if (taskAssignees.length > 4) {
                            const more = document.createElement("div");
                            more.style.cssText = `width:26px;height:26px;border-radius:50%;background:#e5e7eb;color:#374151;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;border:2px solid #fff;margin-left:-7px;z-index:0;flex-shrink:0;`;
                            more.textContent = `+${taskAssignees.length - 4}`;
                            stackDiv.appendChild(more);
                        }
                        tdAssigned.appendChild(stackDiv);
                    } else {
                        tdAssigned.textContent = "—";
                    }

                    tr.appendChild(tdId);
                    tr.appendChild(tdSubject);
                    tr.appendChild(tdStatus);
                    tr.appendChild(tdPriority);
                    tr.appendChild(tdDate);
                    tr.appendChild(tdAssigned);

                } else if (kpi_type === "calls") {
                    // Columns: CALL LIST, SUBJECT, CUSTOMER, STATUS, START DATE & TIME, CREATED BY
                    const tdId = document.createElement("td");
                    tdId.style.padding = "12px 10px";
                    const aId = document.createElement("a");
                    aId.href = detailUrl;
                    aId.textContent = item.name;
                    aId.style.color = "var(--ac)";
                    aId.style.textDecoration = "none";
                    aId.style.fontWeight = "700";
                    tdId.appendChild(aId);

                    const tdSubject = document.createElement("td");
                    tdSubject.style.padding = "12px 10px";
                    tdSubject.style.overflow = "hidden";
                    tdSubject.style.textOverflow = "ellipsis";
                    tdSubject.style.whiteSpace = "nowrap";
                    tdSubject.style.maxWidth = "160px";
                    tdSubject.title = item.title || "";
                    tdSubject.textContent = item.title;

                    const tdCustomer = document.createElement("td");
                    tdCustomer.style.padding = "12px 10px";
                    tdCustomer.style.overflow = "hidden";
                    tdCustomer.style.textOverflow = "ellipsis";
                    tdCustomer.style.whiteSpace = "nowrap";
                    tdCustomer.style.maxWidth = "140px";
                    tdCustomer.title = item.customer || "";
                    tdCustomer.textContent = item.customer || "—";

                    const tdStatus = document.createElement("td");
                    tdStatus.style.padding = "12px 10px";
                    const spanSt = document.createElement("span");
                    spanSt.className = `indicator blue`;
                    spanSt.textContent = item.status;
                    tdStatus.appendChild(spanSt);

                    const tdDate = document.createElement("td");
                    tdDate.style.padding = "12px 10px";
                    tdDate.textContent = item.date || "—";

                    // CREATED BY (owner)
                    const tdOwner = document.createElement("td");
                    tdOwner.style.padding = "12px 10px";
                    const ownerVal = item.owner || "";
                    if (ownerVal) {
                        const initials = ownerVal.split("@")[0].substring(0, 2).toUpperCase();
                        const wrapDiv = document.createElement("div");
                        wrapDiv.style.display = "flex";
                        wrapDiv.style.alignItems = "center";
                        wrapDiv.style.gap = "8px";
                        wrapDiv.title = ownerVal;
                        wrapDiv.innerHTML = `
                            <div style="width:26px;height:26px;border-radius:50%;background:#0369a1;color:#fff;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;flex-shrink:0;" title="${ownerVal}">${initials}</div>
                            <span style="font-size:12px;color:var(--m1);max-width:100px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${ownerVal}">${ownerVal}</span>
                        `;
                        tdOwner.appendChild(wrapDiv);
                    } else {
                        tdOwner.textContent = "—";
                    }

                    tr.appendChild(tdId);
                    tr.appendChild(tdSubject);
                    tr.appendChild(tdCustomer);
                    tr.appendChild(tdStatus);
                    tr.appendChild(tdDate);
                    tr.appendChild(tdOwner);

                } else if (kpi_type === "appointments") {
                    // Columns: APPOINTMENT, CUSTOMER, STATUS, SCHEDULED TIME, PARTICIPANTS, ORGANISER
                    const tdId = document.createElement("td");
                    tdId.style.padding = "12px 10px";
                    const aId = document.createElement("a");
                    aId.href = detailUrl;
                    aId.textContent = item.name;
                    aId.style.color = "var(--ac)";
                    aId.style.textDecoration = "none";
                    aId.style.fontWeight = "700";
                    tdId.appendChild(aId);

                    const tdCustomer = document.createElement("td");
                    tdCustomer.style.padding = "12px 10px";
                    tdCustomer.style.overflow = "hidden";
                    tdCustomer.style.textOverflow = "ellipsis";
                    tdCustomer.style.whiteSpace = "nowrap";
                    tdCustomer.style.maxWidth = "160px";
                    tdCustomer.title = item.customer || "";
                    tdCustomer.textContent = item.customer || "—";

                    const tdStatus = document.createElement("td");
                    tdStatus.style.padding = "12px 10px";
                    const spanSt = document.createElement("span");
                    const apptSt = (item.status || "").toLowerCase();
                    spanSt.className = `indicator ${apptSt === 'closed' || apptSt === 'completed' ? 'green' : 'blue'}`;
                    spanSt.textContent = item.status;
                    tdStatus.appendChild(spanSt);

                    // Scheduled Time
                    const tdDate = document.createElement("td");
                    tdDate.style.padding = "12px 10px";
                    if (item.date) {
                        try {
                            const dt = new Date(item.date);
                            tdDate.textContent = dt.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true });
                        } catch(e) {
                            tdDate.textContent = item.date;
                        }
                    } else {
                        tdDate.textContent = "—";
                    }

                    // PARTICIPANTS — stacked avatars from participants list
                    const tdParticipants = document.createElement("td");
                    tdParticipants.style.padding = "12px 10px";
                    const participants = Array.isArray(item.participants) ? item.participants.filter(Boolean) : [];
                    if (participants.length > 0) {
                        const stackDiv = document.createElement("div");
                        stackDiv.style.display = "flex";
                        stackDiv.style.alignItems = "center";
                        participants.slice(0, 4).forEach((email, idx) => {
                            const initials = email.split("@")[0].substring(0, 2).toUpperCase() || "?";
                            const circle = document.createElement("div");
                            circle.title = email;
                            circle.style.cssText = `width:26px;height:26px;border-radius:50%;background:#7c3aed;color:#fff;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;border:2px solid #fff;margin-left:${idx > 0 ? '-7px' : '0'};z-index:${10-idx};flex-shrink:0;`;
                            circle.textContent = initials;
                            stackDiv.appendChild(circle);
                        });
                        if (participants.length > 4) {
                            const more = document.createElement("div");
                            more.style.cssText = `width:26px;height:26px;border-radius:50%;background:#e5e7eb;color:#374151;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;border:2px solid #fff;margin-left:-7px;z-index:0;flex-shrink:0;`;
                            more.textContent = `+${participants.length - 4}`;
                            stackDiv.appendChild(more);
                        }
                        tdParticipants.appendChild(stackDiv);
                    } else {
                        tdParticipants.textContent = "—";
                    }

                    // ORGANISER (owner)
                    const tdOwner = document.createElement("td");
                    tdOwner.style.padding = "12px 10px";
                    const orgVal = item.owner || "";
                    if (orgVal) {
                        const initials = orgVal.split("@")[0].substring(0, 2).toUpperCase();
                        const wrapDiv = document.createElement("div");
                        wrapDiv.style.display = "flex";
                        wrapDiv.style.alignItems = "center";
                        wrapDiv.style.gap = "6px";
                        wrapDiv.title = orgVal;
                        wrapDiv.innerHTML = `
                            <div style="width:26px;height:26px;border-radius:50%;background:#059669;color:#fff;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;flex-shrink:0;" title="${orgVal}">${initials}</div>
                            <span style="font-size:12px;color:var(--m1);max-width:100px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${orgVal}">${orgVal}</span>
                        `;
                        tdOwner.appendChild(wrapDiv);
                    } else {
                        tdOwner.textContent = "—";
                    }

                    tr.appendChild(tdId);
                    tr.appendChild(tdCustomer);
                    tr.appendChild(tdStatus);
                    tr.appendChild(tdDate);
                    tr.appendChild(tdParticipants);
                    tr.appendChild(tdOwner);
                }

                // Generic row click navigates to custom page detail view
                tr.addEventListener("click", (e) => {
                    if (e.target.tagName !== "A" && e.target.tagName !== "BUTTON" && !e.target.closest("button")) {
                        window.location.href = detailUrl;
                    }
                });

                tbody.appendChild(tr);
            });

            window.userTabTableOffset = offset + data.length;
            
            // Determine total records for this KPI
            let totalCount = window.userTabTableOffset;
            if (window.globalSupportData && window.globalSupportData[kpi_type] !== undefined) {
                totalCount = window.globalSupportData[kpi_type];
            }

            const info = document.getElementById("user-table-pagination-info");
            if (info) {
                info.textContent = `${window.userTabTableOffset} of ${totalCount}`;
            }

            if (data.length === limit && window.userTabTableOffset < totalCount) {
                if (loadMoreBtn) loadMoreBtn.style.display = "block";
            } else {
                if (loadMoreBtn) loadMoreBtn.style.display = "none";
            }
        }
    });
};			