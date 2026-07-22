[data-route="support-dashboard"] .sticky-top {
    display: none !important;
}

[data-route="support-dashboard"] .page-head {
    display: none !important;
}

[data-route="support-dashboard"] .layout-main {
    padding: 0 !important;
    background: #F3F4F6;
    margin: 0px !important;
    width: 100%;
}

[data-route="support-dashboard"] .layout-main-section-wrapper {
    padding: 0 !important;
}

[data-route="support-dashboard"] .container,
[data-route="support-dashboard"] .container-fluid,
[data-route="support-dashboard"] .container-lg,
[data-route="support-dashboard"] .container-md,
[data-route="support-dashboard"] .container-sm,
[data-route="support-dashboard"] .container-xl,
[data-route="support-dashboard"] .container-xxl {
    padding: 0px !important;
    max-width: 100% !important;
}

[data-route^="support-dashboard"] .body-sidebar-container {
    display: none !important;
    width: 0 !important;
}

/*[data-route="support-dashboard"] .page-container {
    background: #f3f4f6;
}*/

body[data-route^="support-dashboard"] {
    font-size: 14px !important;
}

/* Dashboard CSS Scoped under .db-te1-wrap */
[data-route="support-dashboard"] .db-te1-wrap {
    --bg: #f0f3fb;
    --sf: #fff;
    --s2: #f5f7fd;
    --s3: #eaedfa;
    --br: #e0e5f2;
    --b2: #cdd4ee;
    --ac: #2f4de0;
    --ac2: #2240cc;
    --as: rgba(47, 77, 224, .08);
    --ag: rgba(47, 77, 224, .16);
    --ok: #1a8f5c;
    --ok-b: rgba(26, 143, 92, .09);
    --ok-r: rgba(26, 143, 92, .22);
    --wn: #b87800;
    --wn-b: rgba(184, 120, 0, .09);
    --wn-r: rgba(184, 120, 0, .22);
    --dg: #c42b2b;
    --dg-b: rgba(196, 43, 43, .08);
    --dg-r: rgba(196, 43, 43, .22);
    --pu: #7c3aed;
    --pu-b: rgba(124, 58, 237, .08);
    --pu-r: rgba(124, 58, 237, .2);
    --tl: #0b8c78;
    --tl-b: rgba(11, 140, 120, .09);
    --tl-r: rgba(11, 140, 120, .22);
    --sk: #0e6fba;
    --sk-b: rgba(14, 111, 186, .09);
    --mu: #97a2bf;
    --m2: #68748f;
    --tx: #141928;
    --ts: #3c4464;
    --fh: 'Syne', sans-serif;
    --fb: 'DM Sans', sans-serif;
    --r: 10px;
    --rs: 6px;
    --sh: 0 1px 3px rgba(20, 25, 46, .07), 0 4px 16px rgba(20, 25, 46, .04);
    --shm: 0 4px 24px rgba(20, 25, 46, .11);
    background: var(--bg);
    color: var(--tx);
    font-family: var(--fb);
    font-size: 14px;
    line-height: 1.6;
}

[data-route="support-dashboard"] .db-te1-wrap *,
[data-route="support-dashboard"] .db-te1-wrap *::before,
[data-route="support-dashboard"] .db-te1-wrap *::after {
    box-sizing: border-box;
}

/* Keyframes (kept global) */
@keyframes fadeUp {
    from {
        opacity: 0;
        transform: translateY(8px);
    }

    to {
        opacity: 1;
        transform: translateY(0);
    }
}

@keyframes fadeIn {
    from {
        opacity: 0;
    }

    to {
        opacity: 1;
    }
}

@keyframes countUp {
    from {
        opacity: 0;
        transform: translateY(6px);
    }

    to {
        opacity: 1;
        transform: translateY(0);
    }
}

@keyframes barGrow {
    from {
        width: 0%;
    }

    to {
        width: var(--w);
    }
}

@keyframes pulse {

    0%,
    100% {
        opacity: 1;
    }

    50% {
        opacity: .45;
    }
}

/* MAIN / LAYOUT */
[data-route="support-dashboard"] .db-te1-wrap .db-main {
    display: flex;
    flex-direction: column;
    overflow: hidden;
}

[data-route="support-dashboard"] .db-te1-wrap .db-topbar {
    /* height: 54px; */
    background: var(--sf);
    border-bottom: 1px solid var(--br);
    display: flex;
    align-items: center;
    padding: 10px 10px;
    gap: 12px;
    overflow: auto;
    position: sticky;
    top: 0;
    z-index: 30;
    box-shadow: 0 1px 4px rgba(20, 25, 46, .04);
}

[data-route="support-dashboard"] .db-te1-wrap .tb-title {
    font-family: var(--fh);
    font-size: 16px;
    font-weight: 800;
    color: var(--tx);
    letter-spacing: -.2px;
}



[data-route="support-dashboard"] .db-te1-wrap .btn {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 8px 16px;
    border-radius: var(--rs);
    font-family: var(--fb);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    border: none;
    transition: all .14s;
}

[data-route="support-dashboard"] .db-te1-wrap .btn svg {
    width: 14px;
    height: 14px;
    flex-shrink: 0;
}

[data-route="support-dashboard"] .db-te1-wrap .btn-primary {
    background: var(--ac);
    color: #fff;
}

[data-route="support-dashboard"] .db-te1-wrap .btn-primary:hover {
    background: var(--ac2);
}

[data-route="support-dashboard"] .db-te1-wrap .btn-ghost {
    background: #2f4de0;
    color: white;
    border: 1px solid var(--br);
}

[data-route="support-dashboard"] .db-te1-wrap .btn-ghost:hover {
    background: #2339ac;
    color: white;
}

[data-route="support-dashboard"] .db-te1-wrap .btn-sm {
    padding: 6px 12px;
    font-size: 12.5px;
}

/* CONTENT */
[data-route="support-dashboard"] .db-te1-wrap .db-content {
    padding: 10px 10px;
    display: flex;
    flex-direction: column;
    gap: 20px;
}

/* FILTER BAR */
[data-route="support-dashboard"] .db-te1-wrap .filter-bar {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
}

[data-route="support-dashboard"] .db-te1-wrap .fb-label {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--m2);
}

[data-route="support-dashboard"] .db-te1-wrap .quick-filters {
    display: flex;
    gap: 4px;
}

[data-route="support-dashboard"] .db-te1-wrap .qf {
    padding: 5px 13px;
    border-radius: 20px;
    font-size: 12.5px;
    font-weight: 500;
    background: var(--sf);
    border: 1.5px solid var(--br);
    color: var(--m2);
    cursor: pointer;
    transition: all .13s;
}

[data-route="support-dashboard"] .db-te1-wrap .qf:hover {
    border-color: var(--ac);
    color: var(--ac);
}

[data-route="support-dashboard"] .db-te1-wrap .qf.active {
    background: var(--ac);
    border-color: var(--ac);
    color: #fff;
}

[data-route="support-dashboard"] .db-te1-wrap .date-range {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-left: auto;
}

[data-route="support-dashboard"] .db-te1-wrap .date-range input {
    border: 1.5px solid var(--br);
    border-radius: var(--rs);
    padding: 6px 10px;
    font-family: var(--fb);
    font-size: 12.5px;
    color: var(--tx);
    outline: none;
    background: var(--sf);
}

[data-route="support-dashboard"] .db-te1-wrap .date-range input:focus {
    border-color: var(--ac);
}

[data-route="support-dashboard"] .db-te1-wrap .date-sep {
    font-size: 12px;
    color: var(--mu);
}

/* KPI GRID */
[data-route="support-dashboard"] .db-te1-wrap .kpi-grid {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 13px;
}

[data-route="support-dashboard"] .db-te1-wrap .kpi {
    background: var(--sf);
    border: 1px solid var(--br);
    border-radius: var(--r);
    padding: 16px 18px;
    box-shadow: var(--sh);
    position: relative;
    overflow: hidden;
    animation: fadeUp .3s ease both;
    cursor: pointer;
    transition: all .16s;
}

[data-route="support-dashboard"] .db-te1-wrap .kpi:hover {
    box-shadow: var(--shm);
    transform: translateY(-2px);
}

[data-route="support-dashboard"] .db-te1-wrap .kpi::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 3px;
    border-radius: var(--r) var(--r) 0 0;
}

[data-route="support-dashboard"] .db-te1-wrap .k-blue::before {
    background: var(--ac);
}

[data-route="support-dashboard"] .db-te1-wrap .k-green::before {
    background: var(--ok);
}

[data-route="support-dashboard"] .db-te1-wrap .k-amber::before {
    background: #e0a000;
}

[data-route="support-dashboard"] .db-te1-wrap .k-red::before {
    background: var(--dg);
}

[data-route="support-dashboard"] .db-te1-wrap .k-purple::before {
    background: var(--pu);
}

[data-route="support-dashboard"] .db-te1-wrap .kpi-ico {
    width: 34px;
    height: 34px;
    border-radius: 9px;
    display: grid;
    place-items: center;
    margin-bottom: 10px;
}

[data-route="support-dashboard"] .db-te1-wrap .kpi-ico svg {
    width: 16px;
    height: 16px;
}

[data-route="support-dashboard"] .db-te1-wrap .ic-blue {
    background: var(--as);
    color: var(--ac);
}

[data-route="support-dashboard"] .db-te1-wrap .ic-green {
    background: var(--ok-b);
    color: var(--ok);
}

[data-route="support-dashboard"] .db-te1-wrap .ic-amber {
    background: var(--wn-b);
    color: var(--wn);
}

[data-route="support-dashboard"] .db-te1-wrap .ic-red {
    background: var(--dg-b);
    color: var(--dg);
}

[data-route="support-dashboard"] .db-te1-wrap .ic-purple {
    background: var(--pu-b);
    color: var(--pu);
}

[data-route="support-dashboard"] .db-te1-wrap .kpi-val {
    font-family: var(--fh);
    font-size: 26px;
    font-weight: 800;
    color: var(--tx);
    letter-spacing: -.5px;
    animation: countUp .4s ease both;
}

[data-route="support-dashboard"] .db-te1-wrap .kpi-label {
    font-size: 12px;
    color: var(--mu);
    font-weight: 500;
    margin-top: 3px;
}

[data-route="support-dashboard"] .db-te1-wrap .kpi-trend {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 11.5px;
    font-weight: 600;
    margin-top: 6px;
}

[data-route="support-dashboard"] .db-te1-wrap .kpi-trend svg {
    width: 12px;
    height: 12px;
}

[data-route="support-dashboard"] .db-te1-wrap .trend-up {
    color: var(--ok);
}

[data-route="support-dashboard"] .db-te1-wrap .trend-dn {
    color: var(--dg);
}

[data-route="support-dashboard"] .db-te1-wrap .trend-nt {
    color: var(--mu);
}

/* CHART ROWS */
[data-route="support-dashboard"] .db-te1-wrap .chart-row {
    display: grid;
    gap: 14px;
}

[data-route="support-dashboard"] .db-te1-wrap .row-2 {
    grid-template-columns: 1fr 1fr;
}

[data-route="support-dashboard"] .db-te1-wrap .row-3 {
    grid-template-columns: 1fr 1fr 1fr;
}

[data-route="support-dashboard"] .db-te1-wrap .row-6-4 {
    grid-template-columns: 3fr 2fr;
}

[data-route="support-dashboard"] .db-te1-wrap .chart-card {
    background: var(--sf);
    border: 1px solid var(--br);
    border-radius: var(--r);
    box-shadow: var(--sh);
    overflow: hidden;
    animation: fadeUp .3s ease both;
}

[data-route="support-dashboard"] .db-te1-wrap .cc-head {
    padding: 13px 18px;
    border-bottom: 1px solid var(--br);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    background: var(--s2);
}

[data-route="support-dashboard"] .db-te1-wrap .cc-title {
    font-family: var(--fh);
    font-size: 13px;
    font-weight: 700;
    color: var(--tx);
}

[data-route="support-dashboard"] .db-te1-wrap .cc-sub {
    font-size: 11.5px;
    color: var(--mu);
}

[data-route="support-dashboard"] .db-te1-wrap .cc-actions {
    display: flex;
    gap: 6px;
    align-items: center;
}

[data-route="support-dashboard"] .db-te1-wrap .cc-body {
    padding: 18px;
}

[data-route="support-dashboard"] .db-te1-wrap .drill-link {
    font-size: 12px;
    color: var(--ac);
    font-weight: 600;
    cursor: pointer;
    text-decoration: none;
    transition: opacity .14s;
}

[data-route="support-dashboard"] .db-te1-wrap .drill-link:hover {
    opacity: .75;
}

/* CHARTS — SVG / CSS */
[data-route="support-dashboard"] .db-te1-wrap .bar-chart {
    display: flex;
    align-items: flex-end;
    gap: 6px;
    height: 140px;
    padding-top: 10px;
}

[data-route="support-dashboard"] .db-te1-wrap .bar-group {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    flex: 1;
}

[data-route="support-dashboard"] .db-te1-wrap .bar-stack {
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    width: 100%;
    height: 120px;
    gap: 1px;
}

[data-route="support-dashboard"] .db-te1-wrap .bar-seg {
    width: 100%;
    border-radius: 3px 3px 0 0;
    transition: height .5s cubic-bezier(.4, 0, .2, 1);
    min-height: 2px;
}

[data-route="support-dashboard"] .db-te1-wrap .bar-seg:not(:last-child) {
    border-radius: 0;
}

[data-route="support-dashboard"] .db-te1-wrap .bar-lbl {
    font-size: 10px;
    color: var(--mu);
    white-space: nowrap;
    margin-top: 3px;
}

[data-route="support-dashboard"] .db-te1-wrap .bar-val {
    font-size: 10.5px;
    font-weight: 700;
    color: var(--m2);
}

/* Horizontal bar */
[data-route="support-dashboard"] .db-te1-wrap .h-bar-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
}

[data-route="support-dashboard"] .db-te1-wrap .h-bar-item {
    display: flex;
    flex-direction: column;
    gap: 4px;
}

[data-route="support-dashboard"] .db-te1-wrap .h-bar-meta {
    display: flex;
    justify-content: space-between;
    align-items: center;
}

[data-route="support-dashboard"] .db-te1-wrap .h-bar-nm {
    font-size: 12.5px;
    font-weight: 500;
    color: var(--tx);
}

[data-route="support-dashboard"] .db-te1-wrap .h-bar-val {
    font-size: 12px;
    font-weight: 700;
}

[data-route="support-dashboard"] .db-te1-wrap .h-bar-track {
    height: 7px;
    background: var(--s3);
    border-radius: 10px;
    overflow: hidden;
}

[data-route="support-dashboard"] .db-te1-wrap .h-bar-fill {
    height: 100%;
    border-radius: 10px;
    transition: width .6s cubic-bezier(.4, 0, .2, 1);
}

/* Donut */
[data-route="support-dashboard"] .db-te1-wrap .donut-wrap {
    display: flex;
    align-items: center;
    gap: 16px;
}

[data-route="support-dashboard"] .db-te1-wrap .donut-svg {
    flex-shrink: 0;
}

[data-route="support-dashboard"] .db-te1-wrap .donut-legend {
    display: flex;
    flex-direction: column;
    gap: 7px;
    flex: 1;
}

[data-route="support-dashboard"] .db-te1-wrap .dl-item {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 12.5px;
}

[data-route="support-dashboard"] .db-te1-wrap .dl-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
}

[data-route="support-dashboard"] .db-te1-wrap .dl-nm {
    color: var(--ts);
    flex: 1;
}

[data-route="support-dashboard"] .db-te1-wrap .dl-val {
    font-weight: 700;
    color: var(--tx);
}

[data-route="support-dashboard"] .db-te1-wrap .dl-pct {
    font-size: 11px;
    color: var(--mu);
}

/* Sparkline row */
[data-route="support-dashboard"] .db-te1-wrap .spark-row {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 0;
    border-bottom: 1px solid var(--br);
}

[data-route="support-dashboard"] .db-te1-wrap .spark-row:last-child {
    border-bottom: none;
}

[data-route="support-dashboard"] .db-te1-wrap .spark-info {
    flex: 1;
}

[data-route="support-dashboard"] .db-te1-wrap .spark-nm {
    font-size: 13px;
    font-weight: 600;
    color: var(--tx);
}

[data-route="support-dashboard"] .db-te1-wrap .spark-meta {
    font-size: 11.5px;
    color: var(--mu);
}

[data-route="support-dashboard"] .db-te1-wrap .spark-val {
    font-family: var(--fh);
    font-size: 16px;
    font-weight: 800;
    color: var(--tx);
}

[data-route="support-dashboard"] .db-te1-wrap .spark-trend {
    font-size: 11px;
    font-weight: 600;
}

[data-route="support-dashboard"] .db-te1-wrap .spark-svg {
    flex-shrink: 0;
}

/* Heatmap */
[data-route="support-dashboard"] .db-te1-wrap .heatmap {
    display: flex;
    flex-direction: column;
    gap: 4px;
}

[data-route="support-dashboard"] .db-te1-wrap .hm-row {
    display: flex;
    align-items: center;
    gap: 4px;
}

[data-route="support-dashboard"] .db-te1-wrap .hm-label {
    width: 48px;
    font-size: 10.5px;
    color: var(--mu);
    text-align: right;
    flex-shrink: 0;
}

[data-route="support-dashboard"] .db-te1-wrap .hm-cells {
    display: flex;
    gap: 3px;
}

[data-route="support-dashboard"] .db-te1-wrap .hm-cell {
    width: 22px;
    height: 22px;
    border-radius: 4px;
    cursor: pointer;
    transition: all .14s;
    position: relative;
}

[data-route="support-dashboard"] .db-te1-wrap .hm-cell:hover {
    transform: scale(1.15);
    z-index: 1;
}

[data-route="support-dashboard"] .db-te1-wrap .hm-col-labels {
    display: flex;
    gap: 3px;
    margin-left: 52px;
}

[data-route="support-dashboard"] .db-te1-wrap .hm-col-lbl {
    width: 22px;
    font-size: 9.5px;
    color: var(--mu);
    text-align: center;
}

[data-route="support-dashboard"] .db-te1-wrap .h0 {
    background: var(--s3);
}

[data-route="support-dashboard"] .db-te1-wrap .h1 {
    background: rgba(47, 77, 224, .15);
}

[data-route="support-dashboard"] .db-te1-wrap .h2 {
    background: rgba(47, 77, 224, .3);
}

[data-route="support-dashboard"] .db-te1-wrap .h3 {
    background: rgba(47, 77, 224, .5);
}

[data-route="support-dashboard"] .db-te1-wrap .h4 {
    background: rgba(47, 77, 224, .7);
}

[data-route="support-dashboard"] .db-te1-wrap .h5 {
    background: rgba(47, 77, 224, .9);
}

/* Tables */
[data-route="support-dashboard"] .db-te1-wrap .perf-table {
    width: 100%;
    border-collapse: collapse;
}

[data-route="support-dashboard"] .db-te1-wrap .perf-table thead th {
    padding: 8px 12px;
    text-align: left;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: .06em;
    text-transform: uppercase;
    color: var(--mu);
    border-bottom: 1px solid var(--br);
    background: var(--s2);
    white-space: nowrap;
}

[data-route="support-dashboard"] .db-te1-wrap .perf-table tbody tr {
    border-bottom: 1px solid var(--br);
    transition: background .12s;
    cursor: pointer;
}

[data-route="support-dashboard"] .db-te1-wrap .perf-table tbody tr:last-child {
    border-bottom: none;
}

[data-route="support-dashboard"] .db-te1-wrap .perf-table tbody tr:hover {
    background: var(--s2);
}

[data-route="support-dashboard"] .db-te1-wrap .perf-table tbody td {
    padding: 11px 12px;
    font-size: 13px;
    color: var(--ts);
    vertical-align: middle;
}

[data-route="support-dashboard"] .db-te1-wrap .tech-cell {
    display: flex;
    align-items: center;
    gap: 8px;
}

[data-route="support-dashboard"] .db-te1-wrap .t-av {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    font-size: 10px;
    font-weight: 700;
    color: #fff;
    flex-shrink: 0;
}

[data-route="support-dashboard"] .db-te1-wrap .t-nm {
    font-size: 13px;
    font-weight: 600;
    color: var(--tx);
}

[data-route="support-dashboard"] .db-te1-wrap .t-role {
    font-size: 11px;
    color: var(--mu);
}

[data-route="support-dashboard"] .db-te1-wrap .score-bar {
    width: 60px;
    height: 5px;
    background: var(--s3);
    border-radius: 10px;
    overflow: hidden;
    display: inline-block;
    vertical-align: middle;
    margin-right: 6px;
}

[data-route="support-dashboard"] .db-te1-wrap .score-fill {
    height: 100%;
    border-radius: 10px;
}

[data-route="support-dashboard"] .db-te1-wrap .bdg {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 9px;
    border-radius: 20px;
    font-size: 11.5px;
    font-weight: 600;
}

[data-route="support-dashboard"] .db-te1-wrap .b-ok {
    background: var(--ok-b);
    color: var(--ok);
}

[data-route="support-dashboard"] .db-te1-wrap .b-wn {
    background: var(--wn-b);
    color: var(--wn);
}

[data-route="support-dashboard"] .db-te1-wrap .b-dg {
    background: var(--dg-b);
    color: var(--dg);
}

[data-route="support-dashboard"] .db-te1-wrap .b-ac {
    background: var(--as);
    color: var(--ac);
}

[data-route="support-dashboard"] .db-te1-wrap .report-tabs {
    display: flex;
    gap: 0;
    border-bottom: 1px solid var(--br);
    background: var(--sf);
}

[data-route="support-dashboard"] .db-te1-wrap .rtab {
    padding: 10px 18px;
    font-size: 13px;
    font-weight: 600;
    color: var(--m2);
    cursor: pointer;
    border-bottom: 2.5px solid transparent;
    transition: all .15s;
    display: flex;
    align-items: center;
    gap: 7px;
}

[data-route="support-dashboard"] .db-te1-wrap .rtab svg {
    width: 14px;
    height: 14px;
}

[data-route="support-dashboard"] .db-te1-wrap .rtab:hover {
    color: var(--tx);
}

[data-route="support-dashboard"] .db-te1-wrap .rtab.active {
    color: var(--ac);
    border-bottom-color: var(--ac);
}

[data-route="support-dashboard"] .db-te1-wrap .sec-hd {
    display: flex;
    align-items: center;
    gap: 10px;
}

[data-route="support-dashboard"] .db-te1-wrap .sec-ico {
    width: 30px;
    height: 30px;
    border-radius: 8px;
    display: grid;
    place-items: center;
}

[data-route="support-dashboard"] .db-te1-wrap .sec-ico svg {
    width: 15px;
    height: 15px;
}

[data-route="support-dashboard"] .db-te1-wrap .sec-title {
    font-family: var(--fh);
    font-size: 15px;
    font-weight: 700;
    color: var(--tx);
    letter-spacing: -.2px;
}

[data-route="support-dashboard"] .db-te1-wrap .sec-sub {
    font-size: 12.5px;
    color: var(--mu);
}

[data-route="support-dashboard"] .db-te1-wrap .tooltip {
    position: absolute;
    background: var(--tx);
    color: #fff;
    padding: 6px 10px;
    border-radius: var(--rs);
    font-size: 11.5px;
    font-weight: 500;
    pointer-events: none;
    z-index: 50;
    white-space: nowrap;
    box-shadow: var(--shm);
}

/* User filter field style overrides to fit the theme */
[data-route="support-dashboard"] .db-te1-wrap #user-filter-container {
    display: inline-block;
    vertical-align: middle;
}

[data-route="support-dashboard"] .db-te1-wrap #user-filter-container .frappe-control {
    margin-bottom: 0px !important;
}

[data-route="support-dashboard"] .db-te1-wrap #user-filter-container .form-control {
    border: 1.5px solid var(--br);
    border-radius: var(--rs);
    padding: 6px 10px;
    font-family: var(--fb);
    font-size: 12.5px;
    color: var(--tx);
    outline: none;
    background: var(--sf);
    height: 32px !important;
    line-height: normal;
}

[data-route="support-dashboard"] .db-te1-wrap #user-filter-container .form-control:focus {
    border-color: var(--ac);
    box-shadow: none;
}

[data-route="support-dashboard"] .db-te1-wrap #user-filter-container .link-field {
    position: relative;
}

[data-route="support-dashboard"] .db-te1-wrap #user-filter-container .link-btn {
    display: none !important;
}/* Responsive Styles */
[data-route="support-dashboard"] .user-table-footer {
    margin-top: 15px;
    border-top: 1px solid var(--b2);
    padding-top: 15px;
}

[data-route="support-dashboard"] .ticket-list-pager-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 15px;
}

/* Extra large devices (large desktops, less than 1200px) */
@media (max-width: 1199.98px) {
    [data-route="support-dashboard"] .db-te1-wrap .kpi-grid {
        grid-template-columns: repeat(4, 1fr) !important;
    }
    
    [data-route="support-dashboard"] .db-te1-wrap .row-6-4 {
        grid-template-columns: 1fr 1fr;
    }
}

/* Large devices (desktops, less than 992px) */
@media (max-width: 991.98px) {
    [data-route="support-dashboard"] .db-te1-wrap .kpi-grid {
        grid-template-columns: repeat(3, 1fr) !important;
    }
    
    [data-route="support-dashboard"] .db-te1-wrap .row-3 {
        grid-template-columns: repeat(2, 1fr);
    }
    
    [data-route="support-dashboard"] .db-te1-wrap .row-6-4 {
        grid-template-columns: 1fr;
    }
}

/* Medium devices (tablets, less than 768px) */
@media (max-width: 767.98px) {
    /* Pagination */
    [data-route="support-dashboard"] .ticket-list-pager-row {
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 8px;
    }

    [data-route="support-dashboard"] .ticket-list-pager-left {
        width: 100%;
        overflow-x: auto;
        padding-bottom: 2px;
        -webkit-overflow-scrolling: touch;
    }

    [data-route="support-dashboard"] .ticket-list-pager-left .btn-group {
        display: inline-flex;
        flex-wrap: nowrap;
    }

    [data-route="support-dashboard"] .ticket-list-pager-center {
        order: 3;
        width: 100%;
        text-align: center;
        font-size: 12px;
        padding-top: 8px;
    }

    [data-route="support-dashboard"] .ticket-list-pager-right {
        order: 2;
    }

    /* Overall Dashboard layout */
    [data-route="support-dashboard"] .db-te1-wrap .db-topbar {
        flex-direction: column;
        height: auto;
        padding: 15px;
        gap: 10px;
        align-items: flex-start;
    }
    


    [data-route="support-dashboard"] .db-te1-wrap .report-tabs {
        overflow-x: auto;
        white-space: nowrap;
        padding-bottom: 5px;
        -webkit-overflow-scrolling: touch;
        border-bottom: none;
        display: flex;
        width: 100%;
    }

    [data-route="support-dashboard"] .db-te1-wrap .kpi-grid {
        display: grid !important;
        grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)) !important;
        gap: 12px;
        overflow-x: visible;
        padding-bottom: 0;
    }

    [data-route="support-dashboard"] .db-te1-wrap .kpi {
        flex: none;
        scroll-snap-align: none;
    }

    [data-route="support-dashboard"] .db-te1-wrap #user-filter-container {
        width: 100%;
    }

    [data-route="support-dashboard"] .db-te1-wrap .chart-row,
    [data-route="support-dashboard"] .db-te1-wrap .row-2,
    [data-route="support-dashboard"] .db-te1-wrap .row-3,
    [data-route="support-dashboard"] .db-te1-wrap .row-6-4 {
        display: flex !important;
        flex-direction: column !important;
    }

    [data-route="support-dashboard"] .db-te1-wrap .filter-bar {
        flex-direction: column;
        align-items: flex-start;
        gap: 10px;
    }

    [data-route="support-dashboard"] .db-te1-wrap .quick-filters {
        overflow-x: auto;
        white-space: nowrap;
        width: 100%;
        padding-bottom: 5px;
        -webkit-overflow-scrolling: touch;
        display: flex;
    }

    [data-route="support-dashboard"] .db-te1-wrap .date-range {
        flex-wrap: wrap;
        width: 100%;
        gap: 8px;
        margin-left: 0;
    }
    
    [data-route="support-dashboard"] .db-te1-wrap .date-range input {
        flex: 1;
        min-width: 120px;
    }

    /* Table scrolling for smaller screens */
    [data-route="support-dashboard"] .db-te1-wrap .cc-body {
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
    }
    
    [data-route="support-dashboard"] .db-te1-wrap .perf-table {
        min-width: 600px;
    }
}

/* Small devices (landscape phones, less than 576px) */
@media (max-width: 575.98px) {
    [data-route="support-dashboard"] .db-te1-wrap .db-content {
        padding: 15px 15px 60px;
    }
    
    [data-route="support-dashboard"] .db-te1-wrap .donut-wrap {
        flex-direction: column;
    }
    
    [data-route="support-dashboard"] .db-te1-wrap .hm-col-labels {
        margin-left: 45px;
    }
    
    [data-route="support-dashboard"] .db-te1-wrap .hm-label {
        width: 40px;
    }
}