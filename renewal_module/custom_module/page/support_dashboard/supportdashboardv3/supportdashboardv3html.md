<div class="db-te1-wrap">
    <div class="db-main">
        <div class="db-topbar">
            <span class="tb-title">Reports & Analytics</span>
            <div class="report-tabs" style="border:none;margin:0;">
                <div class="rtab active" onclick="switchTab(this)" data-tab-name="overview">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <rect x="3" y="3" width="7" height="7" rx="1" />
                        <rect x="14" y="3" width="7" height="7" rx="1" />
                        <rect x="3" y="14" width="7" height="7" rx="1" />
                        <rect x="14" y="14" width="7" height="7" rx="1" />
                    </svg>
                    Overview
                </div>
                <div class="rtab" onclick="switchTab(this)" data-tab-name="user">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                        <circle cx="12" cy="7" r="4" />
                    </svg>
                    User
                </div>
                <div class="rtab" onclick="switchTab(this)" data-tab-name="volume">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                    </svg>
                    Volume & Trends
                </div>
                <div class="rtab" onclick="switchTab(this)" data-tab-name="sla">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="12" cy="12" r="10" />
                        <polyline points="12 6 12 12 16 14" />
                    </svg>
                    SLA Compliance
                </div>
                <div class="rtab" onclick="switchTab(this)" data-tab-name="tech">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                    </svg>
                    Agent
                </div>
                <div class="rtab" onclick="switchTab(this)" data-tab-name="resolution">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M22 11.08V12a10 10 0 11-5.93-9.14" />
                        <polyline points="22 4 12 14.01 9 11.01" />
                    </svg>
                    Resolution Analytics
                </div>
            </div>
        </div>

        <div class="db-content">

            <!-- FILTER BAR -->
            <div class="filter-bar">
                <span class="fb-label">User:</span>
                <div id="user-filter-container" style="min-width: 180px;"></div>

                <span class="fb-label fb-label-period">Period:</span>
                <div class="quick-filters">
                    <div class="qf" onclick="setFilter(this)" data-filter-period="today">Today</div>
                    <div class="qf" onclick="setFilter(this)" data-filter-period="week">This Week</div>
                    <div class="qf active" onclick="setFilter(this)" data-filter-period="month">This Month</div>
                    <div class="qf" onclick="setFilter(this)" data-filter-period="quarter">Quarter</div>
                    <div class="qf" onclick="setFilter(this)" data-filter-period="year">This Year</div>
                </div>
                <div class="date-range">
                    <span class="date-sep">Custom:</span>
                    <input type="date" id="date-from" />
                    <span class="date-sep">→</span>
                    <input type="date" id="date-to" />
                    <button class="btn btn-ghost btn-sm" onclick="applyDateRange()">Apply</button>
                </div>
            </div>

            <!-- ══════════ OVERVIEW TAB ══════════ -->
            <div id="tab-overview">

                <!-- KPI Row -->
                <div class="kpi-grid">
                    <div class="kpi k-blue" style="animation-delay:.04s" onclick="switchTab(this)"
                        data-tab-name="volume" data-tab-target=".rtab:nth-child(2)">
                        <div class="kpi-ico ic-blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                stroke-width="2">
                                <path d="M22 11.08V12a10 10 0 11-5.93-9.14" />
                                <polyline points="22 4 12 14.01 9 11.01" />
                            </svg></div>
                        <div class="kpi-val" id="kv-total">0</div>
                        <div class="kpi-label">Total Tickets</div>
                    </div>
                    <div class="kpi k-green" style="animation-delay:.08s" onclick="switchTab(this)"
                        data-tab-name="resolution" data-tab-target=".rtab:nth-child(5)">
                        <div class="kpi-ico ic-green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                stroke-width="2">
                                <polyline points="9 11 12 14 22 4" />
                                <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
                            </svg></div>
                        <div class="kpi-val" id="kv-resolved">0</div>
                        <div class="kpi-label">Resolved</div>
                    </div>
                    <div class="kpi k-amber" style="animation-delay:.12s" onclick="switchTab(this)" data-tab-name="sla"
                        data-tab-target=".rtab:nth-child(3)">
                        <div class="kpi-ico ic-amber"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                stroke-width="2">
                                <path
                                    d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                                <line x1="12" y1="9" x2="12" y2="13" />
                            </svg></div>
                        <div class="kpi-val" id="kv-sla">0<span style="font-size:16px;">%</span></div>
                        <div class="kpi-label">SLA Compliance</div>
                    </div>
                    <div class="kpi k-red" style="animation-delay:.16s">
                        <div class="kpi-ico ic-red"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                stroke-width="2">
                                <circle cx="12" cy="12" r="10" />
                                <polyline points="12 6 12 12 16 14" />
                            </svg></div>
                        <div class="kpi-val" id="kv-avgres">0.0<span style="font-size:16px;">h</span></div>
                        <div class="kpi-label">Avg Resolution Time</div>
                    </div>
                    <div class="kpi k-purple" style="animation-delay:.20s" onclick="switchTab(this)"
                        data-tab-name="tech" data-tab-target=".rtab:nth-child(4)">
                        <div class="kpi-ico ic-purple"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                stroke-width="2">
                                <polygon
                                    points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                            </svg></div>
                        <div class="kpi-val" id="kv-csat">0<span style="font-size:16px;">%</span></div>
                        <div class="kpi-label">CSAT Score</div>
                    </div>
                </div>

                <!-- Row 1: Ticket trend + Status donut -->
                <div class="chart-row row-6-4" style="margin-top:14px;">
                    <div class="chart-card" style="animation-delay:.06s">
                        <div class="cc-head">
                            <div>
                                <div class="cc-title">Ticket Volume Trend</div>
                                <div class="cc-sub" id="trend-sub-label">Daily tickets</div>
                            </div>
                            <a class="drill-link" onclick="switchTab(this)" data-tab-name="volume"
                                data-tab-target=".rtab:nth-child(2)">View full report →</a>
                        </div>
                        <div class="cc-body">
                            <svg id="trend-svg" width="100%" height="160" viewBox="0 0 560 160"
                                preserveAspectRatio="none">
                                <!-- Grid lines -->
                                <line x1="0" y1="32" x2="560" y2="32" stroke="#e0e5f2" stroke-width="1" />
                                <line x1="0" y1="64" x2="560" y2="64" stroke="#e0e5f2" stroke-width="1" />
                                <line x1="0" y1="96" x2="560" y2="96" stroke="#e0e5f2" stroke-width="1" />
                                <line x1="0" y1="128" x2="560" y2="128" stroke="#e0e5f2" stroke-width="1" />
                                <!-- Labels -->
                                <text x="0" y="29" font-size="9" fill="#97a2bf" font-family="DM Sans">20</text>
                                <text x="0" y="61" font-size="9" fill="#97a2bf" font-family="DM Sans">15</text>
                                <text x="0" y="93" font-size="9" fill="#97a2bf" font-family="DM Sans">10</text>
                                <text x="0" y="125" font-size="9" fill="#97a2bf" font-family="DM Sans">5</text>
                                <!-- Area fill -->
                                <defs>
                                    <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stop-color="#2f4de0" stop-opacity="0.18" />
                                        <stop offset="100%" stop-color="#2f4de0" stop-opacity="0.01" />
                                    </linearGradient>
                                    <linearGradient id="areaGrad2" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stop-color="#1a8f5c" stop-opacity="0.14" />
                                        <stop offset="100%" stop-color="#1a8f5c" stop-opacity="0.01" />
                                    </linearGradient>
                                </defs>
                                <!-- Total tickets area -->
                                <path
                                    d="M20,118 L38,109 L56,102 L74,115 L92,96 L110,88 L128,102 L146,80 L164,72 L182,88 L200,64 L218,72 L236,80 L254,64 L272,56 L290,72 L308,48 L326,56 L344,64 L362,48 L380,40 L398,56 L416,44 L434,52 L452,40 L470,48 L488,36 L506,44 L524,40 L542,36 L542,155 L20,155 Z"
                                    fill="url(#areaGrad)" stroke="none" />
                                <!-- Resolved area -->
                                <path
                                    d="M20,128 L38,121 L56,118 L74,124 L92,112 L110,106 L128,118 L146,96 L164,90 L182,103 L200,80 L218,88 L236,96 L254,80 L272,72 L290,85 L308,64 L326,72 L344,78 L362,64 L380,56 L398,72 L416,62 L434,69 L452,58 L470,65 L488,52 L506,60 L524,56 L542,52 L542,155 L20,155 Z"
                                    fill="url(#areaGrad2)" stroke="none" />
                                <!-- Lines -->
                                <polyline
                                    points="20,118 38,109 56,102 74,115 92,96 110,88 128,102 146,80 164,72 182,88 200,64 218,72 236,80 254,64 272,56 290,72 308,48 326,56 344,64 362,48 380,40 398,56 416,44 434,52 452,40 470,48 488,36 506,44 524,40 542,36"
                                    fill="none" stroke="#2f4de0" stroke-width="2" stroke-linecap="round"
                                    stroke-linejoin="round" />
                                <polyline
                                    points="20,128 38,121 56,118 74,124 92,112 110,106 128,118 146,96 164,90 182,103 200,80 218,88 236,96 254,80 272,72 290,85 308,64 326,72 344,78 362,64 380,56 398,72 416,62 434,69 452,58 470,65 488,52 506,60 524,56 542,52"
                                    fill="none" stroke="#1a8f5c" stroke-width="2" stroke-linecap="round"
                                    stroke-linejoin="round" />
                                <!-- X labels -->
                                <text x="20" y="155" font-size="9" fill="#97a2bf" font-family="DM Sans"
                                    text-anchor="middle">1</text>
                                <text x="92" y="155" font-size="9" fill="#97a2bf" font-family="DM Sans"
                                    text-anchor="middle">7</text>
                                <text x="164" y="155" font-size="9" fill="#97a2bf" font-family="DM Sans"
                                    text-anchor="middle">13</text>
                                <text x="236" y="155" font-size="9" fill="#97a2bf" font-family="DM Sans"
                                    text-anchor="middle">19</text>
                                <text x="308" y="155" font-size="9" fill="#97a2bf" font-family="DM Sans"
                                    text-anchor="middle">25</text>
                                <text x="380" y="155" font-size="9" fill="#97a2bf" font-family="DM Sans"
                                    text-anchor="middle">31</text>
                            </svg>
                            <div style="display:flex;gap:14px;margin-top:6px;">
                                <div style="display:flex;align-items:center;gap:5px;font-size:12px;color:var(--m2);">
                                    <div style="width:12px;height:3px;border-radius:4px;background:var(--ac);"></div>
                                    Total tickets
                                </div>
                                <div style="display:flex;align-items:center;gap:5px;font-size:12px;color:var(--m2);">
                                    <div style="width:12px;height:3px;border-radius:4px;background:var(--ok);"></div>
                                    Resolved
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="chart-card" style="animation-delay:.08s">
                        <div class="cc-head">
                            <div>
                                <div class="cc-title">Ticket Status</div>
                                <div class="cc-sub">Current distribution</div>
                            </div>
                        </div>
                        <div class="cc-body">
                            <div class="donut-wrap">
                                <svg class="donut-svg" width="110" height="110" viewBox="0 0 110 110">
                                    <circle cx="55" cy="55" r="40" fill="none" stroke="#e0e5f2" stroke-width="14" />
                                    <circle cx="55" cy="55" r="40" fill="none" stroke="#1a8f5c" stroke-width="14"
                                        stroke-dasharray="192.4 251.3" stroke-dashoffset="62.8" stroke-linecap="round"
                                        transform="rotate(-90 55 55)" />
                                    <circle cx="55" cy="55" r="40" fill="none" stroke="#2f4de0" stroke-width="14"
                                        stroke-dasharray="47.8 251.3" stroke-dashoffset="-130.5" stroke-linecap="round"
                                        transform="rotate(-90 55 55)" />
                                    <circle cx="55" cy="55" r="40" fill="none" stroke="#e0a000" stroke-width="14"
                                        stroke-dasharray="11.2 251.3" stroke-dashoffset="-178.2" stroke-linecap="round"
                                        transform="rotate(-90 55 55)" />
                                    <text x="55" y="51" text-anchor="middle" font-size="14" font-weight="800"
                                        fill="#141928" font-family="Syne">0</text>
                                    <text x="55" y="64" text-anchor="middle" font-size="9" fill="#97a2bf"
                                        font-family="DM Sans">tickets</text>
                                </svg>
                                <div class="donut-legend">
                                    <div class="dl-item">
                                        <div class="dl-dot" style="background:var(--ok);"></div><span
                                            class="dl-nm">Resolved</span><span class="dl-val">0</span><span
                                            class="dl-pct">0%</span>
                                    </div>
                                    <div class="dl-item">
                                        <div class="dl-dot" style="background:var(--ac);"></div><span
                                            class="dl-nm">Open</span><span class="dl-val">0</span><span
                                            class="dl-pct">0%</span>
                                    </div>
                                    <div class="dl-item">
                                        <div class="dl-dot" style="background:#e0a000;"></div><span class="dl-nm">In
                                            Progress</span><span class="dl-val">0</span><span
                                            class="dl-pct">0%</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Row 2: Category bars + SLA by priority + Technician workload -->
                <div class="chart-row row-3" style="margin-top:14px;">
                    <div class="chart-card" style="animation-delay:.10s">
                        <div class="cc-head">
                            <div>
                                <div class="cc-title">Tickets by Category</div>
                                <div class="cc-sub" id="category-sub-label">This month</div>
                            </div>
                            <a class="drill-link" onclick="switchTab(this)" data-tab-name="volume"
                                data-tab-target=".rtab:nth-child(2)">Drill in →</a>
                        </div>
                        <div class="cc-body">
                            <div class="h-bar-list"></div>
                        </div>
                    </div>

                    <div class="chart-card" style="animation-delay:.12s">
                        <div class="cc-head">
                            <div>
                                <div class="cc-title">SLA by Priority</div>
                                <div class="cc-sub">Compliance rate</div>
                            </div>
                            <a class="drill-link" onclick="switchTab(this)" data-tab-name="sla"
                                data-tab-target=".rtab:nth-child(3)">Drill in →</a>
                        </div>
                        <div class="cc-body">
                            <div class="h-bar-list"></div>
                        </div>
                    </div>

                    <div class="chart-card" style="animation-delay:.14s">
                        <div class="cc-head">
                            <div>
                                <div class="cc-title">Technician Workload</div>
                                <div class="cc-sub" id="tech-sub-label">Tickets this month</div>
                            </div>
                            <a class="drill-link" onclick="switchTab(this)" data-tab-name="tech"
                                data-tab-target=".rtab:nth-child(4)">Drill in →</a>
                        </div>
                        <div class="cc-body">
                            <div class="h-bar-list"></div>
                        </div>
                    </div>
                </div>

                <!-- Heatmap -->
                <div class="chart-card" style="animation-delay:.16s;margin-top:14px;">
                    <div class="cc-head">
                        <div>
                            <div class="cc-title">Ticket Volume Heatmap</div>
                            <div class="cc-sub">Hour-of-day × Day-of-week — darker = more tickets</div>
                        </div>
                    </div>
                    <div class="cc-body">
                        <div class="hm-col-labels" id="hm-col-labels"></div>
                        <div class="heatmap" id="heatmap"></div>
                    </div>
                </div>

            </div><!-- /tab-overview -->

            <!-- ══════════ VOLUME TAB ══════════ -->
            <div id="tab-volume" style="display:none;">
                <div class="sec-hd" style="margin-bottom:14px;">
                    <div class="sec-ico" style="background:var(--as);color:var(--ac);"><svg viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                        </svg></div>
                    <div>
                        <div class="sec-title">Volume & Trends</div>
                        <div class="sec-sub">Ticket counts, categories and priorities over time</div>
                    </div>
                </div>
                <div class="chart-row row-2">
                    <div class="chart-card">
                        <div class="cc-head">
                            <div>
                                <div class="cc-title">Weekly Ticket Volume</div>
                                <div class="cc-sub">New vs Resolved per week</div>
                            </div>
                        </div>
                        <div class="cc-body">
                            <div class="bar-chart" id="weekly-bar"></div>
                        </div>
                    </div>
                    <div class="chart-card">
                        <div class="cc-head">
                            <div>
                                <div class="cc-title">Priority Distribution</div>
                                <div class="cc-sub">Tickets by priority level</div>
                            </div>
                        </div>
                        <div class="cc-body">
                            <div class="donut-wrap">
                                <svg width="110" height="110" viewBox="0 0 110 110">
                                    <circle cx="55" cy="55" r="40" fill="none" stroke="#e0e5f2" stroke-width="14" />
                                    <circle cx="55" cy="55" r="40" fill="none" stroke="#1a8f5c" stroke-width="14"
                                        stroke-dasharray="67.2 251.3" stroke-dashoffset="62.8"
                                        transform="rotate(-90 55 55)" />
                                    <circle cx="55" cy="55" r="40" fill="none" stroke="#2f4de0" stroke-width="14"
                                        stroke-dasharray="102.9 251.3" stroke-dashoffset="-4.4"
                                        transform="rotate(-90 55 55)" />
                                    <circle cx="55" cy="55" r="40" fill="none" stroke="#e0a000" stroke-width="14"
                                        stroke-dasharray="63.1 251.3" stroke-dashoffset="-107.3"
                                        transform="rotate(-90 55 55)" />
                                    <circle cx="55" cy="55" r="40" fill="none" stroke="#c42b2b" stroke-width="14"
                                        stroke-dasharray="18.3 251.3" stroke-dashoffset="-170.3"
                                        transform="rotate(-90 55 55)" />
                                    <text x="55" y="51" text-anchor="middle" font-size="14" font-weight="800"
                                        fill="#141928" font-family="Syne">247</text>
                                    <text x="55" y="64" text-anchor="middle" font-size="9" fill="#97a2bf"
                                        font-family="DM Sans">tickets</text>
                                </svg>
                                <div class="donut-legend">
                                    <div class="dl-item">
                                        <div class="dl-dot" style="background:var(--ok);"></div><span class="dl-nm">🟢
                                            Low</span><span class="dl-val">0</span><span class="dl-pct">0%</span>
                                    </div>
                                    <div class="dl-item">
                                        <div class="dl-dot" style="background:var(--ac);"></div><span class="dl-nm">🟡
                                            Medium</span><span class="dl-val">0</span><span
                                            class="dl-pct">0%</span>
                                    </div>
                                    <div class="dl-item">
                                        <div class="dl-dot" style="background:#e0a000;"></div><span class="dl-nm">🔴
                                            High</span><span class="dl-val">0</span><span class="dl-pct">0%</span>
                                    </div>
                                    <div class="dl-item">
                                        <div class="dl-dot" style="background:var(--dg);"></div><span class="dl-nm">🚨
                                            Critical</span><span class="dl-val">0</span><span
                                            class="dl-pct">0%</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="chart-card" style="margin-top:14px;">
                    <div class="cc-head">
                        <div>
                            <div class="cc-title">Tickets by Category over Time</div>
                            <div class="cc-sub">Stacked view — based on selected period</div>
                        </div>
                    </div>
                    <div class="cc-body">
                        <div class="bar-chart" id="monthly-stack"></div>
                    </div>
                </div>
            </div>

            <!-- ══════════ SLA TAB ══════════ -->
            <div id="tab-sla" style="display:none;">
                <div class="sec-hd" style="margin-bottom:14px;">
                    <div class="sec-ico" style="background:var(--wn-b);color:var(--wn);"><svg viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="12" cy="12" r="10" />
                            <polyline points="12 6 12 12 16 14" />
                        </svg></div>
                    <div>
                        <div class="sec-title">SLA Compliance & Breach Tracking</div>
                        <div class="sec-sub">Monitor SLA adherence across priority levels and categories</div>
                    </div>
                </div>
                <!-- SLA overview KPIs -->
                <div class="kpi-grid">
                    <div class="kpi k-green" style="animation-delay:.04s">
                        <div class="kpi-ico ic-green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                stroke-width="2">
                                <polyline points="9 11 12 14 22 4" />
                            </svg></div>
                        <div class="kpi-val" id="sla-val-rate">83%</div>
                        <div class="kpi-label">Overall SLA Compliance</div>
                        <div class="kpi-trend trend-dn">−4% vs last month</div>
                    </div>
                    <div class="kpi k-red" style="animation-delay:.08s">
                        <div class="kpi-ico ic-red"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                stroke-width="2">
                                <path
                                    d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                            </svg></div>
                        <div class="kpi-val" id="sla-val-breaches">42</div>
                        <div class="kpi-label">SLA Breaches</div>
                        <div class="kpi-trend trend-dn">+8 vs last month</div>
                    </div>
                    <div class="kpi k-amber" style="animation-delay:.12s">
                        <div class="kpi-ico ic-amber"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                stroke-width="2">
                                <circle cx="12" cy="12" r="10" />
                                <polyline points="12 6 12 12 16 14" />
                            </svg></div>
                        <div class="kpi-val" id="sla-val-duration">4.2h</div>
                        <div class="kpi-label">Avg Breach Duration</div>
                        <div class="kpi-trend trend-nt">No change</div>
                    </div>
                    <div class="kpi k-blue" style="animation-delay:.16s">
                        <div class="kpi-ico ic-blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                stroke-width="2">
                                <polygon
                                    points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                            </svg></div>
                        <div class="kpi-val" id="sla-val-risk">11</div>
                        <div class="kpi-label">At-Risk Tickets</div>
                        <div class="kpi-trend trend-dn">SLA &lt; 2h remaining</div>
                    </div>
                </div>
                <div class="chart-row row-2" style="margin-top:14px;">
                    <div class="chart-card">
                        <div class="cc-head">
                            <div>
                                <div class="cc-title">SLA Compliance by Category</div>
                                <div class="cc-sub">% of tickets resolved within SLA</div>
                            </div>
                        </div>
                        <div class="cc-body">
                            <div class="h-bar-list"></div>
                        </div>
                    </div>
                    <div class="chart-card">
                        <div class="cc-head">
                            <div>
                                <div class="cc-title">SLA Breach Trend</div>
                                <div class="cc-sub">Weekly breaches — May 2025</div>
                            </div>
                        </div>
                        <div class="cc-body">
                            <div class="bar-chart" id="sla-breach-bar"></div>
                        </div>
                    </div>
                </div>
                <!-- Breach table -->
                <div class="chart-card" style="margin-top:14px;">
                    <div class="cc-head">
                        <div>
                            <div class="cc-title">Recent SLA Breaches</div>
                            <div class="cc-sub">Tickets that exceeded SLA this month</div>
                        </div><button class="btn btn-ghost btn-sm"><svg viewBox="0 0 24 24" fill="none"
                                stroke="currentColor" stroke-width="2">
                                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                                <polyline points="7 10 12 15 17 10" />
                                <line x1="12" y1="15" x2="12" y2="3" />
                            </svg>Export</button>
                    </div>
                    <div style="overflow-x:auto;">
                        <table class="perf-table">
                            <thead>
                                <tr>
                                    <th>Ticket</th>
                                    <th>Customer</th>
                                    <th>Category</th>
                                    <th>Priority</th>
                                    <th>SLA Deadline</th>
                                    <th>Breach By</th>
                                    <th>Agent</th>
                                    <th>Status</th>
                                </tr>
                            </thead>
                            <tbody id="recent-sla-breaches-tbody">
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <!-- ══════════ TECH TAB ══════════ -->
            <div id="tab-tech" style="display:none;">
                <div class="sec-hd" style="margin-bottom:14px;">
                    <div class="sec-ico" style="background:var(--pu-b);color:var(--pu);"><svg viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
                            <circle cx="9" cy="7" r="4" />
                        </svg></div>
                    <div>
                        <div class="sec-title">Technician Performance</div>
                        <div class="sec-sub">Individual metrics, workload balance and quality scores</div>
                    </div>
                </div>
                <div class="chart-card">
                    <div class="cc-head">
                        <div>
                            <div class="cc-title">Technician Scorecard</div>
                            <div class="cc-sub">May 2025 — ranked by resolution rate</div>
                        </div><button class="btn btn-ghost btn-sm"><svg viewBox="0 0 24 24" fill="none"
                                stroke="currentColor" stroke-width="2">
                                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                                <polyline points="7 10 12 15 17 10" />
                            </svg>Export</button>
                    </div>
                    <div style="overflow-x:auto;">
                        <table class="perf-table">
                            <thead>
                                <tr>
                                    <th>Technician</th>
                                    <th>Assigned</th>
                                    <th>Resolved</th>
                                    <th>Res. Rate</th>
                                    <th>Avg Time</th>
                                    <th>SLA %</th>
                                    <th>CSAT</th>
                                    <th>Breach Count</th>
                                    <th>Score</th>
                                </tr>
                            </thead>
                            <tbody id="tech-scorecard-tbody"></tbody>
                        </table>
                    </div>
                </div>
                <div class="chart-row row-2" style="margin-top:14px;">
                    <div class="chart-card">
                        <div class="cc-head">
                            <div>
                                <div class="cc-title">Tickets Resolved — Daily</div>
                                <div class="cc-sub">Per technician — May 2025</div>
                            </div>
                        </div>
                        <div class="cc-body">
                            <div class="bar-chart" id="tech-daily-bar"></div>
                        </div>
                    </div>
                    <div class="chart-card">
                        <div class="cc-head">
                            <div>
                                <div class="cc-title">Avg Resolution Time</div>
                                <div class="cc-sub">Hours per technician</div>
                            </div>
                        </div>
                        <div class="cc-body">
                            <div class="h-bar-list"></div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- ══════════ RESOLUTION TAB ══════════ -->
            <div id="tab-resolution" style="display:none;">
                <div class="sec-hd" style="margin-bottom:14px;">
                    <div class="sec-ico" style="background:var(--ok-b);color:var(--ok);"><svg viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M22 11.08V12a10 10 0 11-5.93-9.14" />
                            <polyline points="22 4 12 14.01 9 11.01" />
                        </svg></div>
                    <div>
                        <div class="sec-title">Resolution Time Analytics</div>
                        <div class="sec-sub">How long tickets take to resolve across priority, category and channel
                        </div>
                    </div>
                </div>
                <div class="kpi-grid">
                    <div class="kpi k-green" style="animation-delay:.04s">
                        <div class="kpi-ico ic-green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                stroke-width="2">
                                <circle cx="12" cy="12" r="10" />
                                <polyline points="12 6 12 12 16 14" />
                            </svg></div>
                        <div class="kpi-val" id="res-val-avg">0.0<span style="font-size:16px;">h</span></div>
                        <div class="kpi-label">Avg Resolution Time</div>
                    </div>
                    <div class="kpi k-blue" style="animation-delay:.08s">
                        <div class="kpi-ico ic-blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                stroke-width="2">
                                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                            </svg></div>
                        <div class="kpi-val" id="res-val-median">0.0<span style="font-size:16px;">h</span></div>
                        <div class="kpi-label">Median Resolution</div>
                    </div>
                    <div class="kpi k-amber" style="animation-delay:.12s">
                        <div class="kpi-ico ic-amber"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                stroke-width="2">
                                <path d="M22 11.08V12a10 10 0 11-5.93-9.14" />
                            </svg></div>
                        <div class="kpi-val" id="res-val-longest">0.0<span style="font-size:16px;">h</span></div>
                        <div class="kpi-label">Longest Resolution</div>
                    </div>
                    <div class="kpi k-green" style="animation-delay:.16s">
                        <div class="kpi-ico ic-green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                stroke-width="2">
                                <polygon
                                    points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                            </svg></div>
                        <div class="kpi-val" id="res-val-fcr">0<span style="font-size:16px;">%</span></div>
                        <div class="kpi-label">1st Contact Resolution</div>
                    </div>
                </div>
                <div class="chart-row row-2" style="margin-top:14px;">
                    <div class="chart-card">
                        <div class="cc-head">
                            <div>
                                <div class="cc-title">Resolution Time by Category</div>
                                <div class="cc-sub">Average hours to resolve</div>
                            </div>
                        </div>
                        <div class="cc-body">
                            <div class="h-bar-list"></div>
                        </div>
                    </div>
                    <div class="chart-card">
                        <div class="cc-head">
                            <div>
                                <div class="cc-title">Resolution Time Distribution</div>
                                <div class="cc-sub">% tickets resolved within each window</div>
                            </div>
                        </div>
                        <div class="cc-body">
                            <div class="donut-wrap">
                                <svg width="110" height="110" viewBox="0 0 110 110">
                                    <circle cx="55" cy="55" r="40" fill="none" stroke="#e0e5f2" stroke-width="14" />
                                    <circle cx="55" cy="55" r="40" fill="none" stroke="#1a8f5c" stroke-width="14"
                                        stroke-dasharray="96.3 251.3" stroke-dashoffset="62.8"
                                        transform="rotate(-90 55 55)" />
                                    <circle cx="55" cy="55" r="40" fill="none" stroke="#2f4de0" stroke-width="14"
                                        stroke-dasharray="75.4 251.3" stroke-dashoffset="-33.5"
                                        transform="rotate(-90 55 55)" />
                                    <circle cx="55" cy="55" r="40" fill="none" stroke="#e0a000" stroke-width="14"
                                        stroke-dasharray="50.3 251.3" stroke-dashoffset="-108.9"
                                        transform="rotate(-90 55 55)" />
                                    <circle cx="55" cy="55" r="40" fill="none" stroke="#c42b2b" stroke-width="14"
                                        stroke-dasharray="29.5 251.3" stroke-dashoffset="-159.2"
                                        transform="rotate(-90 55 55)" />
                                    <text x="55" y="51" text-anchor="middle" font-size="13" font-weight="800"
                                        fill="#141928" font-family="Syne">0h</text>
                                    <text x="55" y="64" text-anchor="middle" font-size="9" fill="#97a2bf"
                                        font-family="DM Sans">average</text>
                                </svg>
                                <div class="donut-legend">
                                    <div class="dl-item">
                                        <div class="dl-dot" style="background:var(--ok);"></div><span class="dl-nm">&lt;
                                            2 hours</span><span class="dl-val">0</span><span class="dl-pct">0%</span>
                                    </div>
                                    <div class="dl-item">
                                        <div class="dl-dot" style="background:var(--ac);"></div><span class="dl-nm">2 –
                                            8 hours</span><span class="dl-val">0</span><span class="dl-pct">0%</span>
                                    </div>
                                    <div class="dl-item">
                                        <div class="dl-dot" style="background:#e0a000;"></div><span class="dl-nm">8 – 24
                                            hours</span><span class="dl-val">0</span><span class="dl-pct">0%</span>
                                    </div>
                                    <div class="dl-item">
                                        <div class="dl-dot" style="background:var(--dg);"></div><span class="dl-nm">&gt;
                                            24 hours</span><span class="dl-val">0</span><span class="dl-pct">0%</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <!-- Spark rows -->
                <div class="chart-card" style="margin-top:14px;">
                    <div class="cc-head">
                        <div>
                            <div class="cc-title">Resolution Time by Channel</div>
                            <div class="cc-sub">How tickets were raised affects resolution speed</div>
                        </div>
                    </div>
                    <div class="cc-body" id="channel-resolution-time-container">
                    </div>
                </div>
            </div>

            <!-- ══════════ USER TAB ══════════ -->
            <div id="tab-user" style="display:none;">
                <div class="sec-hd" style="margin-bottom:14px;">
                    <div class="sec-ico" style="background:var(--as);color:var(--ac);"><svg viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                            <circle cx="12" cy="7" r="4" />
                        </svg></div>
                    <div>
                        <div class="sec-title">User Workspace (Today)</div>
                        <div class="sec-sub">Today’s key performance indicators and ticket metrics</div>
                    </div>
                </div>

                <!-- KPI Grid for Today -->
                <div class="kpi-grid" id="user-kpi-container">
                    <!-- Loaded dynamically via JS -->
                </div>

                <!-- Data Table Section -->
                <div class="chart-card" style="margin-top:20px; padding:15px; border-radius: 12px; box-shadow: var(--shadow-sm); border: 1px solid var(--b2);">
                    <div class="cc-head" style="margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
                        <div>
                            <div class="cc-title" id="user-table-title" style="font-size: 16px; font-weight: 700; color: var(--m1);">Open Tickets</div>
                            <div class="cc-sub" id="user-table-subtitle" style="font-size: 13px; color: var(--m2);">Today’s active open tickets</div>
                        </div>
                    </div>
                    <div style="overflow-x:auto;">
                        <table class="table table-hover" id="user-kpi-table" style="width:100%; border-collapse: separate; border-spacing: 0; font-size: 14px; text-align: left;">
                            <thead id="user-table-head">
                                <!-- Loaded dynamically via JS -->
                            </thead>
                            <tbody id="user-table-body">
                                <tr>
                                    <td style="text-align:center; padding:20px; color:var(--m2);">Loading workspace data...</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <div id="user-table-footer" class="user-table-footer">
                        <div class="ticket-list-pager-row">
                            <div class="ticket-list-pager-left">
                                <div class="btn-group" role="group" aria-label="Page Length" id="user-table-page-size-btns">
                                    <button type="button" class="btn btn-sm btn-default btn-paging active-pagination btn-info" data-value="10" style="background-color: #0ea5e9; border-color: #0284c7; color: #ffffff; font-weight: 700;">10</button>
                                    <button type="button" class="btn btn-sm btn-default btn-paging" data-value="20">20</button>
                                    <button type="button" class="btn btn-sm btn-default btn-paging" data-value="50">50</button>
                                    <button type="button" class="btn btn-sm btn-default btn-paging" data-value="100">100</button>
                                </div>
                            </div>
                            <div class="ticket-list-pager-center">
                                <span id="user-table-pagination-info" class="text-muted ticket-list-pagination-info" style="font-size: 13px;">0 of 0</span>
                            </div>
                            <div class="ticket-list-pager-right">
                                <button type="button" class="btn btn-sm btn-default btn-more" id="user-table-load-more-btn" style="display: none; padding: 5px 15px;">Load More</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

        </div><!-- /db-content -->
    </div><!-- /db-main -->
</div><!-- /db-te1-wrap -->