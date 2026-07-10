<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1.0"/>
<title>Reports & Analytics — AssetIQ Agent Portal</title>
<link href="https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:wght@300;400;500;600&display=swap" rel="stylesheet"/>
<style>
:root{
  --bg:#f0f3fb;--sf:#fff;--s2:#f5f7fd;--s3:#eaedfa;
  --br:#e0e5f2;--b2:#cdd4ee;
  --ac:#2f4de0;--ac2:#2240cc;--as:rgba(47,77,224,.08);--ag:rgba(47,77,224,.16);
  --ok:#1a8f5c;--ok-b:rgba(26,143,92,.09);--ok-r:rgba(26,143,92,.22);
  --wn:#b87800;--wn-b:rgba(184,120,0,.09);--wn-r:rgba(184,120,0,.22);
  --dg:#c42b2b;--dg-b:rgba(196,43,43,.08);--dg-r:rgba(196,43,43,.22);
  --pu:#7c3aed;--pu-b:rgba(124,58,237,.08);--pu-r:rgba(124,58,237,.2);
  --tl:#0b8c78;--tl-b:rgba(11,140,120,.09);--tl-r:rgba(11,140,120,.22);
  --sk:#0e6fba;--sk-b:rgba(14,111,186,.09);
  --mu:#97a2bf;--m2:#68748f;
  --tx:#141928;--ts:#3c4464;
  --fh:'Syne',sans-serif;--fb:'DM Sans',sans-serif;
  --r:10px;--rs:6px;
  --sh:0 1px 3px rgba(20,25,46,.07),0 4px 16px rgba(20,25,46,.04);
  --shm:0 4px 24px rgba(20,25,46,.11);
}
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
body{font-family:var(--fb);background:var(--bg);color:var(--tx);font-size:14px;line-height:1.6;min-height:100vh;display:flex;}
::-webkit-scrollbar{width:5px;}::-webkit-scrollbar-thumb{background:var(--b2);border-radius:10px;}
@keyframes fadeUp{from{opacity:0;transform:translateY(8px);}to{opacity:1;transform:translateY(0);}}
@keyframes fadeIn{from{opacity:0;}to{opacity:1;}}
@keyframes countUp{from{opacity:0;transform:translateY(6px);}to{opacity:1;transform:translateY(0);}}
@keyframes barGrow{from{width:0%;}to{width:var(--w);}}
@keyframes pulse{0%,100%{opacity:1;}50%{opacity:.45;}}

/* SIDEBAR */
.sidebar{width:220px;flex-shrink:0;background:var(--sf);border-right:1px solid var(--br);display:flex;flex-direction:column;position:sticky;top:0;height:100vh;overflow-y:auto;}
.sb-logo{padding:18px 16px 14px;border-bottom:1px solid var(--br);display:flex;align-items:center;gap:10px;}
.sb-mark{width:30px;height:30px;border-radius:8px;background:var(--ac);display:grid;place-items:center;font-family:var(--fh);font-weight:800;font-size:13px;color:#fff;}
.sb-name{font-family:var(--fh);font-weight:700;font-size:15px;color:var(--tx);letter-spacing:-.2px;}
.sb-nav{padding:12px 8px;flex:1;}
.sb-section{font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--mu);padding:9px 8px 4px;}
.sb-item{display:flex;align-items:center;gap:9px;padding:8px 10px;border-radius:var(--rs);color:var(--m2);cursor:pointer;font-size:13px;font-weight:400;transition:all .13s;margin-bottom:1px;border:none;background:transparent;width:100%;text-align:left;}
.sb-item svg{width:15px;height:15px;flex-shrink:0;}
.sb-item:hover{background:var(--s2);color:var(--tx);}
.sb-item.active{background:var(--as);color:var(--ac);font-weight:500;}
.sb-badge{margin-left:auto;font-size:10px;font-weight:700;padding:1px 7px;border-radius:20px;}
.sb-badge.blue{background:var(--ac);color:#fff;}
.sb-badge.red{background:var(--dg);color:#fff;}
.sb-footer{padding:10px 8px;border-top:1px solid var(--br);}
.sb-agent{display:flex;align-items:center;gap:9px;padding:8px 10px;border-radius:var(--rs);cursor:pointer;}
.sb-agent:hover{background:var(--s2);}
.sb-av{width:30px;height:30px;border-radius:50%;background:linear-gradient(135deg,#2f4de0,#6d88f8);display:grid;place-items:center;font-size:11px;font-weight:700;color:#fff;flex-shrink:0;}
.sb-anm{font-size:13px;font-weight:600;color:var(--tx);}
.sb-arole{font-size:11px;color:var(--mu);}
.sb-online{width:8px;height:8px;border-radius:50%;background:#22c55e;border:2px solid var(--sf);margin-left:auto;}

/* MAIN */
.main{flex:1;display:flex;flex-direction:column;min-height:100vh;overflow:hidden;}
.topbar{height:54px;background:var(--sf);border-bottom:1px solid var(--br);display:flex;align-items:center;padding:0 24px;gap:12px;position:sticky;top:0;z-index:30;box-shadow:0 1px 4px rgba(20,25,46,.04);}
.tb-title{font-family:var(--fh);font-size:16px;font-weight:800;color:var(--tx);letter-spacing:-.2px;}
.tb-right{margin-left:auto;display:flex;align-items:center;gap:8px;}
.btn{display:inline-flex;align-items:center;gap:7px;padding:8px 16px;border-radius:var(--rs);font-family:var(--fb);font-size:13px;font-weight:600;cursor:pointer;border:none;transition:all .14s;}
.btn svg{width:14px;height:14px;flex-shrink:0;}
.btn-primary{background:var(--ac);color:#fff;}
.btn-primary:hover{background:var(--ac2);}
.btn-ghost{background:transparent;color:var(--m2);border:1px solid var(--br);}
.btn-ghost:hover{background:var(--s2);color:var(--tx);}
.btn-sm{padding:6px 12px;font-size:12.5px;}

/* CONTENT */
.content{flex:1;padding:22px 24px 60px;overflow-y:auto;display:flex;flex-direction:column;gap:20px;}

/* FILTER BAR */
.filter-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;}
.fb-label{font-size:12.5px;font-weight:600;color:var(--m2);}
.quick-filters{display:flex;gap:4px;}
.qf{padding:5px 13px;border-radius:20px;font-size:12.5px;font-weight:500;background:var(--sf);border:1.5px solid var(--br);color:var(--m2);cursor:pointer;transition:all .13s;}
.qf:hover{border-color:var(--ac);color:var(--ac);}
.qf.active{background:var(--ac);border-color:var(--ac);color:#fff;}
.date-range{display:flex;align-items:center;gap:6px;margin-left:auto;}
.date-range input{border:1.5px solid var(--br);border-radius:var(--rs);padding:6px 10px;font-family:var(--fb);font-size:12.5px;color:var(--tx);outline:none;background:var(--sf);}
.date-range input:focus{border-color:var(--ac);}
.date-sep{font-size:12px;color:var(--mu);}

/* KPI GRID */
.kpi-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:13px;}
.kpi{background:var(--sf);border:1px solid var(--br);border-radius:var(--r);padding:16px 18px;box-shadow:var(--sh);position:relative;overflow:hidden;animation:fadeUp .3s ease both;cursor:pointer;transition:all .16s;}
.kpi:hover{box-shadow:var(--shm);transform:translateY(-2px);}
.kpi::before{content:'';position:absolute;top:0;left:0;right:0;height:3px;border-radius:var(--r) var(--r) 0 0;}
.k-blue::before{background:var(--ac);}
.k-green::before{background:var(--ok);}
.k-amber::before{background:#e0a000;}
.k-red::before{background:var(--dg);}
.k-purple::before{background:var(--pu);}
.kpi-ico{width:34px;height:34px;border-radius:9px;display:grid;place-items:center;margin-bottom:10px;}
.kpi-ico svg{width:16px;height:16px;}
.ic-blue{background:var(--as);color:var(--ac);}
.ic-green{background:var(--ok-b);color:var(--ok);}
.ic-amber{background:var(--wn-b);color:var(--wn);}
.ic-red{background:var(--dg-b);color:var(--dg);}
.ic-purple{background:var(--pu-b);color:var(--pu);}
.kpi-val{font-family:var(--fh);font-size:26px;font-weight:800;color:var(--tx);letter-spacing:-.5px;animation:countUp .4s ease both;}
.kpi-label{font-size:12px;color:var(--mu);font-weight:500;margin-top:3px;}
.kpi-trend{display:flex;align-items:center;gap:4px;font-size:11.5px;font-weight:600;margin-top:6px;}
.kpi-trend svg{width:12px;height:12px;}
.trend-up{color:var(--ok);}
.trend-dn{color:var(--dg);}
.trend-nt{color:var(--mu);}
.kpi-spark{height:28px;margin-top:8px;}

/* CHART ROWS */
.chart-row{display:grid;gap:14px;}
.row-2{grid-template-columns:1fr 1fr;}
.row-3{grid-template-columns:1fr 1fr 1fr;}
.row-6-4{grid-template-columns:3fr 2fr;}
.chart-card{background:var(--sf);border:1px solid var(--br);border-radius:var(--r);box-shadow:var(--sh);overflow:hidden;animation:fadeUp .3s ease both;}
.cc-head{padding:13px 18px;border-bottom:1px solid var(--br);display:flex;align-items:center;justify-content:space-between;gap:10px;background:var(--s2);}
.cc-title{font-family:var(--fh);font-size:13px;font-weight:700;color:var(--tx);}
.cc-sub{font-size:11.5px;color:var(--mu);}
.cc-actions{display:flex;gap:6px;align-items:center;}
.cc-body{padding:18px;}
.drill-link{font-size:12px;color:var(--ac);font-weight:600;cursor:pointer;text-decoration:none;transition:opacity .14s;}
.drill-link:hover{opacity:.75;}

/* CHARTS — SVG */
canvas-container{width:100%;position:relative;}

/* Bar chart custom */
.bar-chart{display:flex;align-items:flex-end;gap:6px;height:140px;padding-top:10px;}
.bar-group{display:flex;flex-direction:column;align-items:center;gap:3px;flex:1;}
.bar-stack{display:flex;flex-direction:column;justify-content:flex-end;width:100%;height:120px;gap:1px;}
.bar-seg{width:100%;border-radius:3px 3px 0 0;transition:height .5s cubic-bezier(.4,0,.2,1);min-height:2px;}
.bar-seg:not(:last-child){border-radius:0;}
.bar-lbl{font-size:10px;color:var(--mu);white-space:nowrap;margin-top:3px;}
.bar-val{font-size:10.5px;font-weight:700;color:var(--m2);}

/* Horizontal bar */
.h-bar-list{display:flex;flex-direction:column;gap:10px;}
.h-bar-item{display:flex;flex-direction:column;gap:4px;}
.h-bar-meta{display:flex;justify-content:space-between;align-items:center;}
.h-bar-nm{font-size:12.5px;font-weight:500;color:var(--tx);}
.h-bar-val{font-size:12px;font-weight:700;}
.h-bar-track{height:7px;background:var(--s3);border-radius:10px;overflow:hidden;}
.h-bar-fill{height:100%;border-radius:10px;transition:width .6s cubic-bezier(.4,0,.2,1);}

/* Donut */
.donut-wrap{display:flex;align-items:center;gap:16px;}
.donut-svg{flex-shrink:0;}
.donut-legend{display:flex;flex-direction:column;gap:7px;flex:1;}
.dl-item{display:flex;align-items:center;gap:7px;font-size:12.5px;}
.dl-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0;}
.dl-nm{color:var(--ts);flex:1;}
.dl-val{font-weight:700;color:var(--tx);}
.dl-pct{font-size:11px;color:var(--mu);}

/* Sparkline row */
.spark-row{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--br);}
.spark-row:last-child{border-bottom:none;}
.spark-info{flex:1;}
.spark-nm{font-size:13px;font-weight:600;color:var(--tx);}
.spark-meta{font-size:11.5px;color:var(--mu);}
.spark-val{font-family:var(--fh);font-size:16px;font-weight:800;color:var(--tx);}
.spark-trend{font-size:11px;font-weight:600;}
.spark-svg{flex-shrink:0;}

/* Heat map */
.heatmap{display:flex;flex-direction:column;gap:4px;}
.hm-row{display:flex;align-items:center;gap:4px;}
.hm-label{width:48px;font-size:10.5px;color:var(--mu);text-align:right;flex-shrink:0;}
.hm-cells{display:flex;gap:3px;}
.hm-cell{width:22px;height:22px;border-radius:4px;cursor:pointer;transition:all .14s;position:relative;}
.hm-cell:hover{transform:scale(1.15);z-index:1;}
.hm-col-labels{display:flex;gap:3px;margin-left:52px;}
.hm-col-lbl{width:22px;font-size:9.5px;color:var(--mu);text-align:center;}
.h0{background:var(--s3);}
.h1{background:rgba(47,77,224,.15);}
.h2{background:rgba(47,77,224,.3);}
.h3{background:rgba(47,77,224,.5);}
.h4{background:rgba(47,77,224,.7);}
.h5{background:rgba(47,77,224,.9);}

/* Tech performance table */
.perf-table{width:100%;border-collapse:collapse;}
.perf-table thead th{padding:8px 12px;text-align:left;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--mu);border-bottom:1px solid var(--br);background:var(--s2);white-space:nowrap;}
.perf-table tbody tr{border-bottom:1px solid var(--br);transition:background .12s;cursor:pointer;}
.perf-table tbody tr:last-child{border-bottom:none;}
.perf-table tbody tr:hover{background:var(--s2);}
.perf-table tbody td{padding:11px 12px;font-size:13px;color:var(--ts);vertical-align:middle;}
.tech-cell{display:flex;align-items:center;gap:8px;}
.t-av{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-size:10px;font-weight:700;color:#fff;flex-shrink:0;}
.t-nm{font-size:13px;font-weight:600;color:var(--tx);}
.t-role{font-size:11px;color:var(--mu);}
.score-bar{width:60px;height:5px;background:var(--s3);border-radius:10px;overflow:hidden;display:inline-block;vertical-align:middle;margin-right:6px;}
.score-fill{height:100%;border-radius:10px;}
.bdg{display:inline-flex;align-items:center;gap:4px;padding:2px 9px;border-radius:20px;font-size:11.5px;font-weight:600;}
.b-ok{background:var(--ok-b);color:var(--ok);}
.b-wn{background:var(--wn-b);color:var(--wn);}
.b-dg{background:var(--dg-b);color:var(--dg);}
.b-ac{background:var(--as);color:var(--ac);}

/* SLA table */
.sla-row-item{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--br);}
.sla-row-item:last-child{border-bottom:none;}
.sla-cat-ico{width:28px;height:28px;border-radius:7px;display:grid;place-items:center;flex-shrink:0;}
.sla-cat-ico svg{width:13px;height:13px;}
.sla-cat-nm{font-size:13px;font-weight:600;color:var(--tx);flex:1;}
.sla-cat-bar{flex:1;}
.sla-pct-txt{font-size:12.5px;font-weight:700;white-space:nowrap;}

/* Tab nav */
.report-tabs{display:flex;gap:0;border-bottom:1px solid var(--br);background:var(--sf);}
.rtab{padding:10px 18px;font-size:13px;font-weight:600;color:var(--m2);cursor:pointer;border-bottom:2.5px solid transparent;transition:all .15s;display:flex;align-items:center;gap:7px;}
.rtab svg{width:14px;height:14px;}
.rtab:hover{color:var(--tx);}
.rtab.active{color:var(--ac);border-bottom-color:var(--ac);}

/* Section header */
.sec-hd{display:flex;align-items:center;gap:10px;}
.sec-ico{width:30px;height:30px;border-radius:8px;display:grid;place-items:center;}
.sec-ico svg{width:15px;height:15px;}
.sec-title{font-family:var(--fh);font-size:15px;font-weight:700;color:var(--tx);letter-spacing:-.2px;}
.sec-sub{font-size:12.5px;color:var(--mu);}

/* Tooltip */
.tooltip{position:absolute;background:var(--tx);color:#fff;padding:6px 10px;border-radius:var(--rs);font-size:11.5px;font-weight:500;pointer-events:none;z-index:50;white-space:nowrap;box-shadow:var(--shm);}
</style>
</head>
<body>

<!-- SIDEBAR -->
<aside class="sidebar">
  <div class="sb-logo">
    <div class="sb-mark">A</div>
    <div class="sb-name">AssetIQ</div>
  </div>
  <nav class="sb-nav">
    <div class="sb-section">Workspace</div>
    <button class="sb-item">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
      Dashboard
    </button>
    <button class="sb-item">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
      Tickets
      <span class="sb-badge red">47</span>
    </button>
    <button class="sb-item">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>
      All Tickets
    </button>
    <div class="sb-section">Assets</div>
    <button class="sb-item">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2"/></svg>
      Asset Registry
    </button>
    <button class="sb-item">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
      Warranty Tracker
    </button>
    <div class="sb-section">Escalations</div>
    <button class="sb-item">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18.36 6.64a9 9 0 11-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>
      Vendor Cases
      <span class="sb-badge blue">3</span>
    </button>
    <button class="sb-item active">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
      Reports & Analytics
    </button>
  </nav>
  <div class="sb-footer">
    <div class="sb-agent">
      <div class="sb-av">SB</div>
      <div><div class="sb-anm">Suresh Babu</div><div class="sb-arole">Senior Technician</div></div>
      <div class="sb-online"></div>
    </div>
  </div>
</aside>

<!-- MAIN -->
<div class="main">
  <div class="topbar">
    <span class="tb-title">Reports & Analytics</span>
    <div class="report-tabs" style="border:none;margin:0;">
      <div class="rtab active" onclick="switchTab('overview',this)">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
        Overview
      </div>
      <div class="rtab" onclick="switchTab('volume',this)">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
        Volume & Trends
      </div>
      <div class="rtab" onclick="switchTab('sla',this)">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
        SLA Compliance
      </div>
      <div class="rtab" onclick="switchTab('tech',this)">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
        Technician Performance
      </div>
      <div class="rtab" onclick="switchTab('resolution',this)">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
        Resolution Analytics
      </div>
    </div>
    <div class="tb-right">
      <button class="btn btn-ghost btn-sm">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        Export PDF
      </button>
      <button class="btn btn-primary btn-sm">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/><line x1="15" y1="3" x2="15" y2="21"/></svg>
        Export CSV
      </button>
    </div>
  </div>

  <div class="content">

    <!-- FILTER BAR -->
    <div class="filter-bar">
      <span class="fb-label">Period:</span>
      <div class="quick-filters">
        <div class="qf" onclick="setFilter('today',this)">Today</div>
        <div class="qf" onclick="setFilter('week',this)">This Week</div>
        <div class="qf active" onclick="setFilter('month',this)">This Month</div>
        <div class="qf" onclick="setFilter('quarter',this)">Quarter</div>
        <div class="qf" onclick="setFilter('year',this)">This Year</div>
      </div>
      <div class="date-range">
        <span class="date-sep">Custom:</span>
        <input type="date" id="date-from" value="2025-05-01"/>
        <span class="date-sep">→</span>
        <input type="date" id="date-to" value="2025-05-31"/>
        <button class="btn btn-ghost btn-sm" onclick="applyDateRange()">Apply</button>
      </div>
    </div>

    <!-- ══════════ OVERVIEW TAB ══════════ -->
    <div id="tab-overview">

      <!-- KPI Row -->
      <div class="kpi-grid">
        <div class="kpi k-blue" style="animation-delay:.04s" onclick="switchTab('volume',document.querySelector('.rtab:nth-child(2)'))">
          <div class="kpi-ico ic-blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg></div>
          <div class="kpi-val" id="kv-total">247</div>
          <div class="kpi-label">Total Tickets</div>
          <div class="kpi-trend trend-up"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="18 15 12 9 6 15"/></svg>+12% vs last month</div>
        </div>
        <div class="kpi k-green" style="animation-delay:.08s" onclick="switchTab('resolution',document.querySelector('.rtab:nth-child(5)'))">
          <div class="kpi-ico ic-green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg></div>
          <div class="kpi-val" id="kv-resolved">189</div>
          <div class="kpi-label">Resolved</div>
          <div class="kpi-trend trend-up"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="18 15 12 9 6 15"/></svg>76.5% resolution rate</div>
        </div>
        <div class="kpi k-amber" style="animation-delay:.12s" onclick="switchTab('sla',document.querySelector('.rtab:nth-child(3)'))">
          <div class="kpi-ico ic-amber"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/></svg></div>
          <div class="kpi-val" id="kv-sla">83<span style="font-size:16px;">%</span></div>
          <div class="kpi-label">SLA Compliance</div>
          <div class="kpi-trend trend-dn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>−4% vs last month</div>
        </div>
        <div class="kpi k-red" style="animation-delay:.16s">
          <div class="kpi-ico ic-red"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></div>
          <div class="kpi-val" id="kv-avgres">6.4<span style="font-size:16px;">h</span></div>
          <div class="kpi-label">Avg Resolution Time</div>
          <div class="kpi-trend trend-up"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="18 15 12 9 6 15"/></svg>−1.2h improved</div>
        </div>
        <div class="kpi k-purple" style="animation-delay:.20s" onclick="switchTab('tech',document.querySelector('.rtab:nth-child(4)'))">
          <div class="kpi-ico ic-purple"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></div>
          <div class="kpi-val" id="kv-csat">94<span style="font-size:16px;">%</span></div>
          <div class="kpi-label">CSAT Score</div>
          <div class="kpi-trend trend-up"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="18 15 12 9 6 15"/></svg>+3pts this month</div>
        </div>
      </div>

      <!-- Row 1: Ticket trend + Status donut -->
      <div class="chart-row row-6-4">
        <div class="chart-card" style="animation-delay:.06s">
          <div class="cc-head">
            <div><div class="cc-title">Ticket Volume Trend</div><div class="cc-sub">Daily tickets — May 2025</div></div>
            <a class="drill-link" onclick="switchTab('volume',document.querySelector('.rtab:nth-child(2)'))">View full report →</a>
          </div>
          <div class="cc-body">
            <svg id="trend-svg" width="100%" height="160" viewBox="0 0 560 160" preserveAspectRatio="none">
              <!-- Grid lines -->
              <line x1="0" y1="32" x2="560" y2="32" stroke="#e0e5f2" stroke-width="1"/>
              <line x1="0" y1="64" x2="560" y2="64" stroke="#e0e5f2" stroke-width="1"/>
              <line x1="0" y1="96" x2="560" y2="96" stroke="#e0e5f2" stroke-width="1"/>
              <line x1="0" y1="128" x2="560" y2="128" stroke="#e0e5f2" stroke-width="1"/>
              <!-- Labels -->
              <text x="0" y="29" font-size="9" fill="#97a2bf" font-family="DM Sans">20</text>
              <text x="0" y="61" font-size="9" fill="#97a2bf" font-family="DM Sans">15</text>
              <text x="0" y="93" font-size="9" fill="#97a2bf" font-family="DM Sans">10</text>
              <text x="0" y="125" font-size="9" fill="#97a2bf" font-family="DM Sans">5</text>
              <!-- Area fill -->
              <defs>
                <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#2f4de0" stop-opacity="0.18"/>
                  <stop offset="100%" stop-color="#2f4de0" stop-opacity="0.01"/>
                </linearGradient>
                <linearGradient id="areaGrad2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#1a8f5c" stop-opacity="0.14"/>
                  <stop offset="100%" stop-color="#1a8f5c" stop-opacity="0.01"/>
                </linearGradient>
              </defs>
              <!-- Total tickets area -->
              <path d="M20,118 L38,109 L56,102 L74,115 L92,96 L110,88 L128,102 L146,80 L164,72 L182,88 L200,64 L218,72 L236,80 L254,64 L272,56 L290,72 L308,48 L326,56 L344,64 L362,48 L380,40 L398,56 L416,44 L434,52 L452,40 L470,48 L488,36 L506,44 L524,40 L542,36 L542,155 L20,155 Z" fill="url(#areaGrad)" stroke="none"/>
              <!-- Resolved area -->
              <path d="M20,128 L38,121 L56,118 L74,124 L92,112 L110,106 L128,118 L146,96 L164,90 L182,103 L200,80 L218,88 L236,96 L254,80 L272,72 L290,85 L308,64 L326,72 L344,78 L362,64 L380,56 L398,72 L416,62 L434,69 L452,58 L470,65 L488,52 L506,60 L524,56 L542,52 L542,155 L20,155 Z" fill="url(#areaGrad2)" stroke="none"/>
              <!-- Lines -->
              <polyline points="20,118 38,109 56,102 74,115 92,96 110,88 128,102 146,80 164,72 182,88 200,64 218,72 236,80 254,64 272,56 290,72 308,48 326,56 344,64 362,48 380,40 398,56 416,44 434,52 452,40 470,48 488,36 506,44 524,40 542,36" fill="none" stroke="#2f4de0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              <polyline points="20,128 38,121 56,118 74,124 92,112 110,106 128,118 146,96 164,90 182,103 200,80 218,88 236,96 254,80 272,72 290,85 308,64 326,72 344,78 362,64 380,56 398,72 416,62 434,69 452,58 470,65 488,52 506,60 524,56 542,52" fill="none" stroke="#1a8f5c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              <!-- X labels -->
              <text x="20" y="155" font-size="9" fill="#97a2bf" font-family="DM Sans" text-anchor="middle">1</text>
              <text x="92" y="155" font-size="9" fill="#97a2bf" font-family="DM Sans" text-anchor="middle">7</text>
              <text x="164" y="155" font-size="9" fill="#97a2bf" font-family="DM Sans" text-anchor="middle">13</text>
              <text x="236" y="155" font-size="9" fill="#97a2bf" font-family="DM Sans" text-anchor="middle">19</text>
              <text x="308" y="155" font-size="9" fill="#97a2bf" font-family="DM Sans" text-anchor="middle">25</text>
              <text x="380" y="155" font-size="9" fill="#97a2bf" font-family="DM Sans" text-anchor="middle">31</text>
            </svg>
            <div style="display:flex;gap:14px;margin-top:6px;">
              <div style="display:flex;align-items:center;gap:5px;font-size:12px;color:var(--m2);"><div style="width:12px;height:3px;border-radius:4px;background:var(--ac);"></div>Total tickets</div>
              <div style="display:flex;align-items:center;gap:5px;font-size:12px;color:var(--m2);"><div style="width:12px;height:3px;border-radius:4px;background:var(--ok);"></div>Resolved</div>
            </div>
          </div>
        </div>

        <div class="chart-card" style="animation-delay:.08s">
          <div class="cc-head">
            <div><div class="cc-title">Ticket Status</div><div class="cc-sub">Current distribution</div></div>
          </div>
          <div class="cc-body">
            <div class="donut-wrap">
              <svg class="donut-svg" width="110" height="110" viewBox="0 0 110 110">
                <!-- Donut: total 247. Open=47, In Progress=11, Pending=0, Resolved=189 -->
                <!-- Calculated stroke dasharray on r=40, circumference=251.3 -->
                <!-- Resolved: 189/247*251.3=192.4, Open: 47/247*251.3=47.8, InProg: 11/247*251.3=11.2 -->
                <circle cx="55" cy="55" r="40" fill="none" stroke="#e0e5f2" stroke-width="14"/>
                <!-- Resolved (green) 192.4 of 251.3 -->
                <circle cx="55" cy="55" r="40" fill="none" stroke="#1a8f5c" stroke-width="14" stroke-dasharray="192.4 251.3" stroke-dashoffset="62.8" stroke-linecap="round" transform="rotate(-90 55 55)"/>
                <!-- Open (blue) 47.8 -->
                <circle cx="55" cy="55" r="40" fill="none" stroke="#2f4de0" stroke-width="14" stroke-dasharray="47.8 251.3" stroke-dashoffset="-130.5" stroke-linecap="round" transform="rotate(-90 55 55)"/>
                <!-- In Progress (amber) 11.2 -->
                <circle cx="55" cy="55" r="40" fill="none" stroke="#e0a000" stroke-width="14" stroke-dasharray="11.2 251.3" stroke-dashoffset="-178.2" stroke-linecap="round" transform="rotate(-90 55 55)"/>
                <text x="55" y="51" text-anchor="middle" font-size="14" font-weight="800" fill="#141928" font-family="Syne">247</text>
                <text x="55" y="64" text-anchor="middle" font-size="9" fill="#97a2bf" font-family="DM Sans">tickets</text>
              </svg>
              <div class="donut-legend">
                <div class="dl-item"><div class="dl-dot" style="background:var(--ok);"></div><span class="dl-nm">Resolved</span><span class="dl-val">189</span><span class="dl-pct">76.5%</span></div>
                <div class="dl-item"><div class="dl-dot" style="background:var(--ac);"></div><span class="dl-nm">Open</span><span class="dl-val">47</span><span class="dl-pct">19%</span></div>
                <div class="dl-item"><div class="dl-dot" style="background:#e0a000;"></div><span class="dl-nm">In Progress</span><span class="dl-val">11</span><span class="dl-pct">4.5%</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Row 2: Category bars + SLA by priority + Resolution donut -->
      <div class="chart-row row-3">
        <div class="chart-card" style="animation-delay:.10s">
          <div class="cc-head">
            <div><div class="cc-title">Tickets by Category</div><div class="cc-sub">This month</div></div>
            <a class="drill-link" onclick="switchTab('volume',document.querySelector('.rtab:nth-child(2)'))">Drill in →</a>
          </div>
          <div class="cc-body">
            <div class="h-bar-list">
              <div class="h-bar-item">
                <div class="h-bar-meta"><span class="h-bar-nm">Hardware Fault</span><span class="h-bar-val" style="color:var(--ac);">89</span></div>
                <div class="h-bar-track"><div class="h-bar-fill" style="width:89%;background:var(--ac);"></div></div>
              </div>
              <div class="h-bar-item">
                <div class="h-bar-meta"><span class="h-bar-nm">Software / License</span><span class="h-bar-val" style="color:var(--pu);">54</span></div>
                <div class="h-bar-track"><div class="h-bar-fill" style="width:54%;background:var(--pu);"></div></div>
              </div>
              <div class="h-bar-item">
                <div class="h-bar-meta"><span class="h-bar-nm">Network / Connectivity</span><span class="h-bar-val" style="color:var(--tl);">42</span></div>
                <div class="h-bar-track"><div class="h-bar-fill" style="width:42%;background:var(--tl);"></div></div>
              </div>
              <div class="h-bar-item">
                <div class="h-bar-meta"><span class="h-bar-nm">SaaS / Subscription</span><span class="h-bar-val" style="color:var(--ok);">31</span></div>
                <div class="h-bar-track"><div class="h-bar-fill" style="width:31%;background:var(--ok);"></div></div>
              </div>
              <div class="h-bar-item">
                <div class="h-bar-meta"><span class="h-bar-nm">Other</span><span class="h-bar-val" style="color:var(--mu);">31</span></div>
                <div class="h-bar-track"><div class="h-bar-fill" style="width:31%;background:var(--mu);"></div></div>
              </div>
            </div>
          </div>
        </div>

        <div class="chart-card" style="animation-delay:.12s">
          <div class="cc-head">
            <div><div class="cc-title">SLA by Priority</div><div class="cc-sub">Compliance rate</div></div>
            <a class="drill-link" onclick="switchTab('sla',document.querySelector('.rtab:nth-child(3)'))">Drill in →</a>
          </div>
          <div class="cc-body">
            <div class="h-bar-list">
              <div class="h-bar-item">
                <div class="h-bar-meta"><span class="h-bar-nm">🟢 Low Priority</span><span class="h-bar-val" style="color:var(--ok);">96%</span></div>
                <div class="h-bar-track"><div class="h-bar-fill" style="width:96%;background:var(--ok);"></div></div>
              </div>
              <div class="h-bar-item">
                <div class="h-bar-meta"><span class="h-bar-nm">🟡 Medium Priority</span><span class="h-bar-val" style="color:var(--ok);">91%</span></div>
                <div class="h-bar-track"><div class="h-bar-fill" style="width:91%;background:var(--ok);"></div></div>
              </div>
              <div class="h-bar-item">
                <div class="h-bar-meta"><span class="h-bar-nm">🔴 High Priority</span><span class="h-bar-val" style="color:var(--wn);">74%</span></div>
                <div class="h-bar-track"><div class="h-bar-fill" style="width:74%;background:var(--wn);"></div></div>
              </div>
              <div class="h-bar-item">
                <div class="h-bar-meta"><span class="h-bar-nm">🚨 Critical</span><span class="h-bar-val" style="color:var(--dg);">58%</span></div>
                <div class="h-bar-track"><div class="h-bar-fill" style="width:58%;background:var(--dg);"></div></div>
              </div>
            </div>
          </div>
        </div>

        <div class="chart-card" style="animation-delay:.14s">
          <div class="cc-head">
            <div><div class="cc-title">Technician Workload</div><div class="cc-sub">Tickets this month</div></div>
            <a class="drill-link" onclick="switchTab('tech',document.querySelector('.rtab:nth-child(4)'))">Drill in →</a>
          </div>
          <div class="cc-body">
            <div class="h-bar-list">
              <div class="h-bar-item">
                <div class="h-bar-meta"><span class="h-bar-nm" style="display:flex;align-items:center;gap:7px;"><div style="width:20px;height:20px;border-radius:50%;background:linear-gradient(135deg,#2f4de0,#6d88f8);display:grid;place-items:center;font-size:9px;font-weight:700;color:#fff;">SB</div>Suresh Babu</span><span class="h-bar-val" style="color:var(--ac);">62</span></div>
                <div class="h-bar-track"><div class="h-bar-fill" style="width:100%;background:var(--ac);"></div></div>
              </div>
              <div class="h-bar-item">
                <div class="h-bar-meta"><span class="h-bar-nm" style="display:flex;align-items:center;gap:7px;"><div style="width:20px;height:20px;border-radius:50%;background:linear-gradient(135deg,#7c3aed,#a78bfa);display:grid;place-items:center;font-size:9px;font-weight:700;color:#fff;">AS</div>Ananya Sharma</span><span class="h-bar-val" style="color:var(--pu);">48</span></div>
                <div class="h-bar-track"><div class="h-bar-fill" style="width:77%;background:var(--pu);"></div></div>
              </div>
              <div class="h-bar-item">
                <div class="h-bar-meta"><span class="h-bar-nm" style="display:flex;align-items:center;gap:7px;"><div style="width:20px;height:20px;border-radius:50%;background:linear-gradient(135deg,#0b8c78,#2ecc95);display:grid;place-items:center;font-size:9px;font-weight:700;color:#fff;">RM</div>Ravi Menon</span><span class="h-bar-val" style="color:var(--tl);">41</span></div>
                <div class="h-bar-track"><div class="h-bar-fill" style="width:66%;background:var(--tl);"></div></div>
              </div>
              <div class="h-bar-item">
                <div class="h-bar-meta"><span class="h-bar-nm" style="display:flex;align-items:center;gap:7px;"><div style="width:20px;height:20px;border-radius:50%;background:linear-gradient(135deg,#b87800,#f5a623);display:grid;place-items:center;font-size:9px;font-weight:700;color:#fff;">DN</div>Deepak Nair</span><span class="h-bar-val" style="color:var(--wn);">36</span></div>
                <div class="h-bar-track"><div class="h-bar-fill" style="width:58%;background:var(--wn);"></div></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Heatmap -->
      <div class="chart-card" style="animation-delay:.16s">
        <div class="cc-head">
          <div><div class="cc-title">Ticket Volume Heatmap</div><div class="cc-sub">Hour-of-day × Day-of-week — darker = more tickets</div></div>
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
        <div class="sec-ico" style="background:var(--as);color:var(--ac);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg></div>
        <div><div class="sec-title">Volume & Trends</div><div class="sec-sub">Ticket counts, categories and priorities over time</div></div>
      </div>
      <div class="chart-row row-2">
        <div class="chart-card">
          <div class="cc-head"><div><div class="cc-title">Weekly Ticket Volume</div><div class="cc-sub">New vs Resolved per week</div></div></div>
          <div class="cc-body">
            <div class="bar-chart" id="weekly-bar"></div>
          </div>
        </div>
        <div class="chart-card">
          <div class="cc-head"><div><div class="cc-title">Priority Distribution</div><div class="cc-sub">Tickets by priority level</div></div></div>
          <div class="cc-body">
            <div class="donut-wrap">
              <svg width="110" height="110" viewBox="0 0 110 110">
                <!-- Critical:18, High:62, Medium:101, Low:66 -->
                <!-- circumference=251.3: Crit=18.3, High=63.1, Med=102.9, Low=67.2 -->
                <circle cx="55" cy="55" r="40" fill="none" stroke="#e0e5f2" stroke-width="14"/>
                <circle cx="55" cy="55" r="40" fill="none" stroke="#1a8f5c" stroke-width="14" stroke-dasharray="67.2 251.3" stroke-dashoffset="62.8" transform="rotate(-90 55 55)"/>
                <circle cx="55" cy="55" r="40" fill="none" stroke="#2f4de0" stroke-width="14" stroke-dasharray="102.9 251.3" stroke-dashoffset="-4.4" transform="rotate(-90 55 55)"/>
                <circle cx="55" cy="55" r="40" fill="none" stroke="#e0a000" stroke-width="14" stroke-dasharray="63.1 251.3" stroke-dashoffset="-107.3" transform="rotate(-90 55 55)"/>
                <circle cx="55" cy="55" r="40" fill="none" stroke="#c42b2b" stroke-width="14" stroke-dasharray="18.3 251.3" stroke-dashoffset="-170.3" transform="rotate(-90 55 55)"/>
                <text x="55" y="51" text-anchor="middle" font-size="14" font-weight="800" fill="#141928" font-family="Syne">247</text>
                <text x="55" y="64" text-anchor="middle" font-size="9" fill="#97a2bf" font-family="DM Sans">tickets</text>
              </svg>
              <div class="donut-legend">
                <div class="dl-item"><div class="dl-dot" style="background:var(--ok);"></div><span class="dl-nm">🟢 Low</span><span class="dl-val">66</span><span class="dl-pct">26.7%</span></div>
                <div class="dl-item"><div class="dl-dot" style="background:var(--ac);"></div><span class="dl-nm">🟡 Medium</span><span class="dl-val">101</span><span class="dl-pct">40.9%</span></div>
                <div class="dl-item"><div class="dl-dot" style="background:#e0a000;"></div><span class="dl-nm">🔴 High</span><span class="dl-val">62</span><span class="dl-pct">25.1%</span></div>
                <div class="dl-item"><div class="dl-dot" style="background:var(--dg);"></div><span class="dl-nm">🚨 Critical</span><span class="dl-val">18</span><span class="dl-pct">7.3%</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="chart-card" style="margin-top:14px;">
        <div class="cc-head"><div><div class="cc-title">Tickets by Category & Month</div><div class="cc-sub">Stacked view — Jan to May 2025</div></div></div>
        <div class="cc-body">
          <div class="bar-chart" id="monthly-stack"></div>
        </div>
      </div>
    </div>

    <!-- ══════════ SLA TAB ══════════ -->
    <div id="tab-sla" style="display:none;">
      <div class="sec-hd" style="margin-bottom:14px;">
        <div class="sec-ico" style="background:var(--wn-b);color:var(--wn);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></div>
        <div><div class="sec-title">SLA Compliance & Breach Tracking</div><div class="sec-sub">Monitor SLA adherence across priority levels and categories</div></div>
      </div>
      <!-- SLA overview KPIs -->
      <div class="kpi-grid" style="grid-template-columns:repeat(4,1fr);">
        <div class="kpi k-green" style="animation-delay:.04s"><div class="kpi-ico ic-green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 11 12 14 22 4"/></svg></div><div class="kpi-val">83%</div><div class="kpi-label">Overall SLA Compliance</div><div class="kpi-trend trend-dn">−4% vs last month</div></div>
        <div class="kpi k-red" style="animation-delay:.08s"><div class="kpi-ico ic-red"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/></svg></div><div class="kpi-val">42</div><div class="kpi-label">SLA Breaches</div><div class="kpi-trend trend-dn">+8 vs last month</div></div>
        <div class="kpi k-amber" style="animation-delay:.12s"><div class="kpi-ico ic-amber"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></div><div class="kpi-val">4.2h</div><div class="kpi-label">Avg Breach Duration</div><div class="kpi-trend trend-nt">No change</div></div>
        <div class="kpi k-blue" style="animation-delay:.16s"><div class="kpi-ico ic-blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></div><div class="kpi-val">11</div><div class="kpi-label">At-Risk Tickets</div><div class="kpi-trend trend-dn">SLA < 2h remaining</div></div>
      </div>
      <div class="chart-row row-2" style="margin-top:14px;">
        <div class="chart-card">
          <div class="cc-head"><div><div class="cc-title">SLA Compliance by Category</div><div class="cc-sub">% of tickets resolved within SLA</div></div></div>
          <div class="cc-body">
            <div class="h-bar-list">
              <div class="h-bar-item"><div class="h-bar-meta"><span class="h-bar-nm">🟢 Low Priority (24h SLA)</span><span class="h-bar-val" style="color:var(--ok);">96%</span></div><div class="h-bar-track"><div class="h-bar-fill" style="width:96%;background:var(--ok);"></div></div></div>
              <div class="h-bar-item"><div class="h-bar-meta"><span class="h-bar-nm">🟡 Medium Priority (8h SLA)</span><span class="h-bar-val" style="color:var(--ok);">91%</span></div><div class="h-bar-track"><div class="h-bar-fill" style="width:91%;background:var(--ok);"></div></div></div>
              <div class="h-bar-item"><div class="h-bar-meta"><span class="h-bar-nm">🔴 High Priority (4h SLA)</span><span class="h-bar-val" style="color:var(--wn);">74%</span></div><div class="h-bar-track"><div class="h-bar-fill" style="width:74%;background:var(--wn);"></div></div></div>
              <div class="h-bar-item"><div class="h-bar-meta"><span class="h-bar-nm">🚨 Critical (2h SLA)</span><span class="h-bar-val" style="color:var(--dg);">58%</span></div><div class="h-bar-track"><div class="h-bar-fill" style="width:58%;background:var(--dg);"></div></div></div>
              <div class="h-bar-item"><div class="h-bar-meta"><span class="h-bar-nm">Hardware Fault</span><span class="h-bar-val" style="color:var(--wn);">79%</span></div><div class="h-bar-track"><div class="h-bar-fill" style="width:79%;background:var(--wn);"></div></div></div>
              <div class="h-bar-item"><div class="h-bar-meta"><span class="h-bar-nm">Software / License</span><span class="h-bar-val" style="color:var(--ok);">88%</span></div><div class="h-bar-track"><div class="h-bar-fill" style="width:88%;background:var(--ok);"></div></div></div>
              <div class="h-bar-item"><div class="h-bar-meta"><span class="h-bar-nm">Network / Connectivity</span><span class="h-bar-val" style="color:var(--ok);">85%</span></div><div class="h-bar-track"><div class="h-bar-fill" style="width:85%;background:var(--ok);"></div></div></div>
            </div>
          </div>
        </div>
        <div class="chart-card">
          <div class="cc-head"><div><div class="cc-title">SLA Breach Trend</div><div class="cc-sub">Weekly breaches — May 2025</div></div></div>
          <div class="cc-body">
            <div class="bar-chart" id="sla-breach-bar"></div>
          </div>
        </div>
      </div>
      <!-- Breach table -->
      <div class="chart-card" style="margin-top:14px;">
        <div class="cc-head"><div><div class="cc-title">Recent SLA Breaches</div><div class="cc-sub">Tickets that exceeded SLA this month</div></div><button class="btn btn-ghost btn-sm"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>Export</button></div>
        <div style="overflow-x:auto;">
          <table class="perf-table">
            <thead><tr><th>Ticket</th><th>Customer</th><th>Category</th><th>Priority</th><th>SLA Deadline</th><th>Breach By</th><th>Assigned To</th><th>Status</th></tr></thead>
            <tbody>
              <tr><td><span style="color:var(--ac);font-weight:700;">TKT-2841</span></td><td>Karthik Reddy · Infosys</td><td>Hardware Fault</td><td><span class="bdg b-dg">🔴 High</span></td><td style="color:var(--dg);">14 May, 5 PM</td><td style="color:var(--dg);font-weight:600;">+2.5h</td><td>Suresh Babu</td><td><span class="bdg b-wn">In Progress</span></td></tr>
              <tr><td><span style="color:var(--ac);font-weight:700;">TKT-2830</span></td><td>Meera Joshi · TechMahindra</td><td>SaaS Access</td><td><span class="bdg b-dg">🔴 High</span></td><td style="color:var(--dg);">13 May, 5 PM</td><td style="color:var(--dg);font-weight:600;">+4.1h</td><td>Ananya Sharma</td><td><span class="bdg b-wn">In Progress</span></td></tr>
              <tr><td><span style="color:var(--ac);font-weight:700;">TKT-2801</span></td><td>Vijay Kumar · Cognizant</td><td>Network</td><td><span class="bdg" style="background:rgba(139,0,0,.08);color:#8b0000;">🚨 Critical</span></td><td style="color:var(--dg);">10 May, 2 PM</td><td style="color:var(--dg);font-weight:600;">+6.3h</td><td>Suresh Babu</td><td><span class="bdg b-ok">Resolved</span></td></tr>
              <tr><td><span style="color:var(--ac);font-weight:700;">TKT-2788</span></td><td>Preethi Nair · Wipro</td><td>Hardware Fault</td><td><span class="bdg b-dg">🔴 High</span></td><td style="color:var(--dg);">08 May, 5 PM</td><td style="color:var(--dg);font-weight:600;">+1.8h</td><td>Rajesh Kumar</td><td><span class="bdg b-ok">Resolved</span></td></tr>
              <tr><td><span style="color:var(--ac);font-weight:700;">TKT-2775</span></td><td>Sandeep Rao · HCL</td><td>License Issue</td><td><span class="bdg b-wn">🟡 Medium</span></td><td style="color:var(--wn);">06 May, 6 PM</td><td style="color:var(--wn);font-weight:600;">+0.9h</td><td>Ananya Sharma</td><td><span class="bdg b-ok">Resolved</span></td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- ══════════ TECH TAB ══════════ -->
    <div id="tab-tech" style="display:none;">
      <div class="sec-hd" style="margin-bottom:14px;">
        <div class="sec-ico" style="background:var(--pu-b);color:var(--pu);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/></svg></div>
        <div><div class="sec-title">Technician Performance</div><div class="sec-sub">Individual metrics, workload balance and quality scores</div></div>
      </div>
      <div class="chart-card">
        <div class="cc-head"><div><div class="cc-title">Technician Scorecard</div><div class="cc-sub">May 2025 — ranked by resolution rate</div></div><button class="btn btn-ghost btn-sm"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/></svg>Export</button></div>
        <div style="overflow-x:auto;">
          <table class="perf-table">
            <thead><tr><th>Technician</th><th>Assigned</th><th>Resolved</th><th>Res. Rate</th><th>Avg Time</th><th>SLA %</th><th>CSAT</th><th>Breach Count</th><th>Score</th></tr></thead>
            <tbody>
              <tr>
                <td><div class="tech-cell"><div class="t-av" style="background:linear-gradient(135deg,#0b8c78,#2ecc95);">RM</div><div><div class="t-nm">Ravi Menon</div><div class="t-role">Team Lead</div></div></div></td>
                <td style="font-weight:700;">41</td><td style="font-weight:700;color:var(--ok);">39</td>
                <td><span class="bdg b-ok">95.1%</span></td>
                <td style="color:var(--ok);font-weight:600;">4.8h</td>
                <td><div style="display:flex;align-items:center;gap:4px;"><div class="score-bar"><div class="score-fill" style="width:94%;background:var(--ok);"></div></div><span style="font-size:12px;font-weight:700;color:var(--ok);">94%</span></div></td>
                <td><span style="color:var(--ok);font-weight:700;">4.8★</span></td>
                <td style="color:var(--ok);font-weight:600;">2</td>
                <td><span class="bdg b-ok">98 / 100</span></td>
              </tr>
              <tr>
                <td><div class="tech-cell"><div class="t-av" style="background:linear-gradient(135deg,#2f4de0,#6d88f8);">SB</div><div><div class="t-nm">Suresh Babu</div><div class="t-role">Senior Tech</div></div></div></td>
                <td style="font-weight:700;">62</td><td style="font-weight:700;color:var(--ok);">56</td>
                <td><span class="bdg b-ok">90.3%</span></td>
                <td style="color:var(--ac);font-weight:600;">6.2h</td>
                <td><div style="display:flex;align-items:center;gap:4px;"><div class="score-bar"><div class="score-fill" style="width:87%;background:var(--ac);"></div></div><span style="font-size:12px;font-weight:700;color:var(--ac);">87%</span></div></td>
                <td><span style="color:var(--ac);font-weight:700;">4.6★</span></td>
                <td style="color:var(--wn);font-weight:600;">8</td>
                <td><span class="bdg b-ac">91 / 100</span></td>
              </tr>
              <tr>
                <td><div class="tech-cell"><div class="t-av" style="background:linear-gradient(135deg,#7c3aed,#a78bfa);">AS</div><div><div class="t-nm">Ananya Sharma</div><div class="t-role">SW Support</div></div></div></td>
                <td style="font-weight:700;">48</td><td style="font-weight:700;color:var(--ok);">42</td>
                <td><span class="bdg b-ok">87.5%</span></td>
                <td style="color:var(--ac);font-weight:600;">5.9h</td>
                <td><div style="display:flex;align-items:center;gap:4px;"><div class="score-bar"><div class="score-fill" style="width:85%;background:var(--pu);"></div></div><span style="font-size:12px;font-weight:700;color:var(--pu);">85%</span></div></td>
                <td><span style="color:var(--pu);font-weight:700;">4.5★</span></td>
                <td style="color:var(--wn);font-weight:600;">7</td>
                <td><span class="bdg b-ac">89 / 100</span></td>
              </tr>
              <tr>
                <td><div class="tech-cell"><div class="t-av" style="background:linear-gradient(135deg,#b87800,#f5a623);">DN</div><div><div class="t-nm">Deepak Nair</div><div class="t-role">Field Tech</div></div></div></td>
                <td style="font-weight:700;">36</td><td style="font-weight:700;color:var(--wn);">28</td>
                <td><span class="bdg b-wn">77.8%</span></td>
                <td style="color:var(--wn);font-weight:600;">8.4h</td>
                <td><div style="display:flex;align-items:center;gap:4px;"><div class="score-bar"><div class="score-fill" style="width:72%;background:var(--wn);"></div></div><span style="font-size:12px;font-weight:700;color:var(--wn);">72%</span></div></td>
                <td><span style="color:var(--wn);font-weight:700;">4.1★</span></td>
                <td style="color:var(--dg);font-weight:600;">14</td>
                <td><span class="bdg b-wn">74 / 100</span></td>
              </tr>
              <tr>
                <td><div class="tech-cell"><div class="t-av" style="background:linear-gradient(135deg,#c42b2b,#e87070);">KI</div><div><div class="t-nm">Kavitha Iyer</div><div class="t-role">Network Eng.</div></div></div></td>
                <td style="font-weight:700;">28</td><td style="font-weight:700;color:var(--ok);">26</td>
                <td><span class="bdg b-ok">92.9%</span></td>
                <td style="color:var(--ok);font-weight:600;">5.1h</td>
                <td><div style="display:flex;align-items:center;gap:4px;"><div class="score-bar"><div class="score-fill" style="width:90%;background:var(--ok);"></div></div><span style="font-size:12px;font-weight:700;color:var(--ok);">90%</span></div></td>
                <td><span style="color:var(--ok);font-weight:700;">4.7★</span></td>
                <td style="color:var(--ok);font-weight:600;">3</td>
                <td><span class="bdg b-ok">93 / 100</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <div class="chart-row row-2" style="margin-top:14px;">
        <div class="chart-card">
          <div class="cc-head"><div><div class="cc-title">Tickets Resolved — Daily</div><div class="cc-sub">Per technician — May 2025</div></div></div>
          <div class="cc-body">
            <div class="bar-chart" id="tech-daily-bar"></div>
          </div>
        </div>
        <div class="chart-card">
          <div class="cc-head"><div><div class="cc-title">Avg Resolution Time</div><div class="cc-sub">Hours per technician</div></div></div>
          <div class="cc-body">
            <div class="h-bar-list">
              <div class="h-bar-item"><div class="h-bar-meta"><span class="h-bar-nm" style="display:flex;align-items:center;gap:6px;"><div style="width:18px;height:18px;border-radius:50%;background:linear-gradient(135deg,#0b8c78,#2ecc95);display:grid;place-items:center;font-size:8px;font-weight:700;color:#fff;">RM</div>Ravi Menon</span><span class="h-bar-val" style="color:var(--ok);">4.8h</span></div><div class="h-bar-track"><div class="h-bar-fill" style="width:48%;background:var(--ok);"></div></div></div>
              <div class="h-bar-item"><div class="h-bar-meta"><span class="h-bar-nm" style="display:flex;align-items:center;gap:6px;"><div style="width:18px;height:18px;border-radius:50%;background:linear-gradient(135deg,#c42b2b,#e87070);display:grid;place-items:center;font-size:8px;font-weight:700;color:#fff;">KI</div>Kavitha Iyer</span><span class="h-bar-val" style="color:var(--ok);">5.1h</span></div><div class="h-bar-track"><div class="h-bar-fill" style="width:51%;background:var(--ok);"></div></div></div>
              <div class="h-bar-item"><div class="h-bar-meta"><span class="h-bar-nm" style="display:flex;align-items:center;gap:6px;"><div style="width:18px;height:18px;border-radius:50%;background:linear-gradient(135deg,#7c3aed,#a78bfa);display:grid;place-items:center;font-size:8px;font-weight:700;color:#fff;">AS</div>Ananya Sharma</span><span class="h-bar-val" style="color:var(--ac);">5.9h</span></div><div class="h-bar-track"><div class="h-bar-fill" style="width:59%;background:var(--ac);"></div></div></div>
              <div class="h-bar-item"><div class="h-bar-meta"><span class="h-bar-nm" style="display:flex;align-items:center;gap:6px;"><div style="width:18px;height:18px;border-radius:50%;background:linear-gradient(135deg,#2f4de0,#6d88f8);display:grid;place-items:center;font-size:8px;font-weight:700;color:#fff;">SB</div>Suresh Babu</span><span class="h-bar-val" style="color:var(--ac);">6.2h</span></div><div class="h-bar-track"><div class="h-bar-fill" style="width:62%;background:var(--ac);"></div></div></div>
              <div class="h-bar-item"><div class="h-bar-meta"><span class="h-bar-nm" style="display:flex;align-items:center;gap:6px;"><div style="width:18px;height:18px;border-radius:50%;background:linear-gradient(135deg,#b87800,#f5a623);display:grid;place-items:center;font-size:8px;font-weight:700;color:#fff;">DN</div>Deepak Nair</span><span class="h-bar-val" style="color:var(--dg);">8.4h</span></div><div class="h-bar-track"><div class="h-bar-fill" style="width:84%;background:var(--dg);"></div></div></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ══════════ RESOLUTION TAB ══════════ -->
    <div id="tab-resolution" style="display:none;">
      <div class="sec-hd" style="margin-bottom:14px;">
        <div class="sec-ico" style="background:var(--ok-b);color:var(--ok);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg></div>
        <div><div class="sec-title">Resolution Time Analytics</div><div class="sec-sub">How long tickets take to resolve across priority, category and channel</div></div>
      </div>
      <div class="kpi-grid" style="grid-template-columns:repeat(4,1fr);">
        <div class="kpi k-green" style="animation-delay:.04s"><div class="kpi-ico ic-green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></div><div class="kpi-val">6.4<span style="font-size:16px;">h</span></div><div class="kpi-label">Avg Resolution Time</div><div class="kpi-trend trend-up">−1.2h vs last month</div></div>
        <div class="kpi k-blue" style="animation-delay:.08s"><div class="kpi-ico ic-blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg></div><div class="kpi-val">2.1<span style="font-size:16px;">h</span></div><div class="kpi-label">Median Resolution</div><div class="kpi-trend trend-up">−0.4h improved</div></div>
        <div class="kpi k-amber" style="animation-delay:.12s"><div class="kpi-ico ic-amber"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/></svg></div><div class="kpi-val">31.2<span style="font-size:16px;">h</span></div><div class="kpi-label">Longest Resolution</div><div class="kpi-trend trend-nt">TKT-2733 (Hardware)</div></div>
        <div class="kpi k-green" style="animation-delay:.16s"><div class="kpi-ico ic-green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></div><div class="kpi-val">76.5<span style="font-size:16px;">%</span></div><div class="kpi-label">1st Contact Resolution</div><div class="kpi-trend trend-up">+2.1% improved</div></div>
      </div>
      <div class="chart-row row-2" style="margin-top:14px;">
        <div class="chart-card">
          <div class="cc-head"><div><div class="cc-title">Resolution Time by Category</div><div class="cc-sub">Average hours to resolve</div></div></div>
          <div class="cc-body">
            <div class="h-bar-list">
              <div class="h-bar-item"><div class="h-bar-meta"><span class="h-bar-nm">Hardware Fault</span><span class="h-bar-val" style="color:var(--dg);">14.2h</span></div><div class="h-bar-track"><div class="h-bar-fill" style="width:100%;background:var(--dg);"></div></div></div>
              <div class="h-bar-item"><div class="h-bar-meta"><span class="h-bar-nm">Network / Connectivity</span><span class="h-bar-val" style="color:var(--wn);">8.7h</span></div><div class="h-bar-track"><div class="h-bar-fill" style="width:61%;background:var(--wn);"></div></div></div>
              <div class="h-bar-item"><div class="h-bar-meta"><span class="h-bar-nm">Software / License</span><span class="h-bar-val" style="color:var(--ac);">5.2h</span></div><div class="h-bar-track"><div class="h-bar-fill" style="width:37%;background:var(--ac);"></div></div></div>
              <div class="h-bar-item"><div class="h-bar-meta"><span class="h-bar-nm">SaaS / Subscription</span><span class="h-bar-val" style="color:var(--ac);">3.8h</span></div><div class="h-bar-track"><div class="h-bar-fill" style="width:27%;background:var(--ac);"></div></div></div>
              <div class="h-bar-item"><div class="h-bar-meta"><span class="h-bar-nm">Configuration</span><span class="h-bar-val" style="color:var(--ok);">2.4h</span></div><div class="h-bar-track"><div class="h-bar-fill" style="width:17%;background:var(--ok);"></div></div></div>
              <div class="h-bar-item"><div class="h-bar-meta"><span class="h-bar-nm">Billing / Invoice</span><span class="h-bar-val" style="color:var(--ok);">1.1h</span></div><div class="h-bar-track"><div class="h-bar-fill" style="width:8%;background:var(--ok);"></div></div></div>
            </div>
          </div>
        </div>
        <div class="chart-card">
          <div class="cc-head"><div><div class="cc-title">Resolution Time Distribution</div><div class="cc-sub">% tickets resolved within each window</div></div></div>
          <div class="cc-body">
            <div class="donut-wrap">
              <svg width="110" height="110" viewBox="0 0 110 110">
                <circle cx="55" cy="55" r="40" fill="none" stroke="#e0e5f2" stroke-width="14"/>
                <circle cx="55" cy="55" r="40" fill="none" stroke="#1a8f5c" stroke-width="14" stroke-dasharray="96.3 251.3" stroke-dashoffset="62.8" transform="rotate(-90 55 55)"/>
                <circle cx="55" cy="55" r="40" fill="none" stroke="#2f4de0" stroke-width="14" stroke-dasharray="75.4 251.3" stroke-dashoffset="-33.5" transform="rotate(-90 55 55)"/>
                <circle cx="55" cy="55" r="40" fill="none" stroke="#e0a000" stroke-width="14" stroke-dasharray="50.3 251.3" stroke-dashoffset="-108.9" transform="rotate(-90 55 55)"/>
                <circle cx="55" cy="55" r="40" fill="none" stroke="#c42b2b" stroke-width="14" stroke-dasharray="29.5 251.3" stroke-dashoffset="-159.2" transform="rotate(-90 55 55)"/>
                <text x="55" y="51" text-anchor="middle" font-size="13" font-weight="800" fill="#141928" font-family="Syne">6.4h</text>
                <text x="55" y="64" text-anchor="middle" font-size="9" fill="#97a2bf" font-family="DM Sans">average</text>
              </svg>
              <div class="donut-legend">
                <div class="dl-item"><div class="dl-dot" style="background:var(--ok);"></div><span class="dl-nm">&lt; 2 hours</span><span class="dl-val">96</span><span class="dl-pct">38%</span></div>
                <div class="dl-item"><div class="dl-dot" style="background:var(--ac);"></div><span class="dl-nm">2 – 8 hours</span><span class="dl-val">75</span><span class="dl-pct">30%</span></div>
                <div class="dl-item"><div class="dl-dot" style="background:#e0a000;"></div><span class="dl-nm">8 – 24 hours</span><span class="dl-val">50</span><span class="dl-pct">20%</span></div>
                <div class="dl-item"><div class="dl-dot" style="background:var(--dg);"></div><span class="dl-nm">&gt; 24 hours</span><span class="dl-val">26</span><span class="dl-pct">12%</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <!-- Spark rows -->
      <div class="chart-card" style="margin-top:14px;">
        <div class="cc-head"><div><div class="cc-title">Resolution Time by Channel</div><div class="cc-sub">How tickets were raised affects resolution speed</div></div></div>
        <div class="cc-body">
          <div class="spark-row">
            <div class="spark-info"><div class="spark-nm">Customer Portal</div><div class="spark-meta">112 tickets · self-service intake</div></div>
            <svg class="spark-svg" width="80" height="30" viewBox="0 0 80 30"><polyline points="0,22 13,18 26,20 39,14 52,10 65,8 80,5" fill="none" stroke="#2f4de0" stroke-width="1.5" stroke-linecap="round"/></svg>
            <div><div class="spark-val">4.1h</div><div class="spark-trend" style="color:var(--ok);">↓ fastest</div></div>
          </div>
          <div class="spark-row">
            <div class="spark-info"><div class="spark-nm">Email</div><div class="spark-meta">68 tickets · email intake</div></div>
            <svg class="spark-svg" width="80" height="30" viewBox="0 0 80 30"><polyline points="0,20 13,16 26,18 39,12 52,14 65,10 80,8" fill="none" stroke="#1a8f5c" stroke-width="1.5" stroke-linecap="round"/></svg>
            <div><div class="spark-val">5.8h</div><div class="spark-trend" style="color:var(--ac);">↓ good</div></div>
          </div>
          <div class="spark-row">
            <div class="spark-info"><div class="spark-nm">Phone Call</div><div class="spark-meta">41 tickets · phone intake</div></div>
            <svg class="spark-svg" width="80" height="30" viewBox="0 0 80 30"><polyline points="0,10 13,14 26,12 39,16 52,14 65,18 80,16" fill="none" stroke="#e0a000" stroke-width="1.5" stroke-linecap="round"/></svg>
            <div><div class="spark-val">7.2h</div><div class="spark-trend" style="color:var(--wn);">→ moderate</div></div>
          </div>
          <div class="spark-row">
            <div class="spark-info"><div class="spark-nm">Agent Created</div><div class="spark-meta">26 tickets · agent-initiated</div></div>
            <svg class="spark-svg" width="80" height="30" viewBox="0 0 80 30"><polyline points="0,6 13,10 26,8 39,14 52,18 65,16 80,20" fill="none" stroke="#c42b2b" stroke-width="1.5" stroke-linecap="round"/></svg>
            <div><div class="spark-val">11.4h</div><div class="spark-trend" style="color:var(--dg);">↑ complex</div></div>
          </div>
        </div>
      </div>
    </div>

  </div><!-- /content -->
</div><!-- /main -->

<script>
/* ══ TAB SWITCHING ══ */
function switchTab(name,el){
  ['overview','volume','sla','tech','resolution'].forEach(t=>{
    const el2=document.getElementById('tab-'+t);
    if(el2) el2.style.display=t===name?'':'none';
  });
  document.querySelectorAll('.rtab').forEach(t=>t.classList.remove('active'));
  if(el) el.classList.add('active');
}

/* ══ FILTER ══ */
function setFilter(period,el){
  document.querySelectorAll('.qf').forEach(q=>q.classList.remove('active'));
  el.classList.add('active');
  const DATA={
    today:{total:12,resolved:9,sla:91,avgres:'3.2h',csat:96},
    week:{total:58,resolved:44,sla:86,avgres:'5.1h',csat:94},
    month:{total:247,resolved:189,sla:83,avgres:'6.4h',csat:94},
    quarter:{total:698,resolved:541,sla:81,avgres:'6.9h',csat:93},
    year:{total:2841,resolved:2204,sla:85,avgres:'6.6h',csat:95},
  };
  const d=DATA[period]||DATA.month;
  animateCount('kv-total',d.total,'');
  animateCount('kv-resolved',d.resolved,'');
  animateCount('kv-sla',d.sla,'%');
  document.getElementById('kv-avgres').textContent=d.avgres;
  animateCount('kv-csat',d.csat,'%');
}

function applyDateRange(){
  const f=document.getElementById('date-from').value;
  const t=document.getElementById('date-to').value;
  document.querySelectorAll('.qf').forEach(q=>q.classList.remove('active'));
  showToast('Filtered: '+f+' → '+t);
}

function animateCount(id,target,suffix){
  const el=document.getElementById(id);
  if(!el)return;
  let start=0;const dur=600;const step=target/dur*16;
  const t=setInterval(()=>{
    start=Math.min(start+step,target);
    el.textContent=Math.round(start)+suffix;
    if(start>=target)clearInterval(t);
  },16);
}

/* ══ HEATMAP ══ */
const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const hours=['9','10','11','12','13','14','15','16','17','18'];
const hmData=[
  [2,3,4,5,4,3,2,1,1,0],[3,5,7,8,7,5,3,2,1,0],
  [4,6,9,10,9,7,5,3,2,1],[3,5,8,9,8,6,4,3,1,0],
  [5,7,8,7,6,5,4,3,2,1],[1,2,3,2,1,1,0,0,0,0],
  [0,1,1,1,0,0,0,0,0,0]
];
function buildHeatmap(){
  const hm=document.getElementById('heatmap');
  const cl=document.getElementById('hm-col-labels');
  if(!hm||!cl)return;
  cl.innerHTML=hours.map(h=>`<div class="hm-col-lbl">${h}</div>`).join('');
  hm.innerHTML=days.map((d,di)=>`
    <div class="hm-row">
      <div class="hm-label">${d}</div>
      <div class="hm-cells">${hmData[di].map((v,hi)=>{
        const cls=v===0?'h0':v<=2?'h1':v<=4?'h2':v<=6?'h3':v<=8?'h4':'h5';
        return `<div class="hm-cell ${cls}" title="${d} ${hours[hi]}:00 — ${v} tickets"></div>`;
      }).join('')}</div>
    </div>`).join('');
}
buildHeatmap();

/* ══ BAR CHARTS ══ */
function buildWeeklyBar(){
  const el=document.getElementById('weekly-bar');
  if(!el)return;
  const data=[
    {lbl:'W1',new:62,res:48},{lbl:'W2',new:58,res:51},
    {lbl:'W3',new:71,res:60},{lbl:'W4',new:56,res:30}
  ];
  const max=Math.max(...data.map(d=>d.new));
  el.innerHTML=data.map(d=>`
    <div class="bar-group">
      <div class="bar-val">${d.new}</div>
      <div class="bar-stack" style="position:relative;display:flex;flex-direction:column;justify-content:flex-end;gap:2px;width:100%;height:120px;">
        <div style="width:100%;height:${Math.round(d.res/max*100)}%;background:var(--ok);border-radius:4px 4px 0 0;min-height:3px;"></div>
        <div style="width:100%;height:${Math.round((d.new-d.res)/max*100)}%;background:var(--ac);opacity:.5;min-height:2px;"></div>
      </div>
      <div class="bar-lbl">${d.lbl}</div>
    </div>`).join('');
}
buildWeeklyBar();

function buildMonthlyStack(){
  const el=document.getElementById('monthly-stack');
  if(!el)return;
  const months=['Jan','Feb','Mar','Apr','May'];
  const vals=[
    [22,18,14,12,89],[30,24,16,8,54],[18,12,10,8,42],[10,8,6,4,31],[8,6,4,4,20]
  ];
  const max=120;
  const colors=['var(--ac)','var(--pu)','var(--tl)','var(--ok)','var(--mu)'];
  el.innerHTML=months.map((m,i)=>{
    const segs=vals[i];
    const total=segs.reduce((a,b)=>a+b,0);
    return `<div class="bar-group">
      <div class="bar-val">${total}</div>
      <div class="bar-stack" style="justify-content:flex-end;height:120px;width:100%;gap:1px;">
        ${segs.map((v,ci)=>`<div style="width:100%;height:${Math.round(v/max*100)}%;background:${colors[ci]};border-radius:${ci===0?'4px 4px 0 0':'0'};min-height:2px;"></div>`).join('')}
      </div>
      <div class="bar-lbl">${m}</div>
    </div>`;
  }).join('');
}
buildMonthlyStack();

function buildSLABreachBar(){
  const el=document.getElementById('sla-breach-bar');
  if(!el)return;
  const data=[{lbl:'W1',v:6},{lbl:'W2',v:9},{lbl:'W3',v:14},{lbl:'W4',v:13}];
  const max=14;
  el.innerHTML=data.map(d=>`
    <div class="bar-group">
      <div class="bar-val" style="color:var(--dg);">${d.v}</div>
      <div class="bar-stack" style="height:120px;width:100%;justify-content:flex-end;">
        <div style="width:100%;height:${Math.round(d.v/max*100)}%;background:var(--dg);border-radius:4px 4px 0 0;opacity:.8;min-height:3px;"></div>
      </div>
      <div class="bar-lbl">${d.lbl}</div>
    </div>`).join('');
}
buildSLABreachBar();

function buildTechDailyBar(){
  const el=document.getElementById('tech-daily-bar');
  if(!el)return;
  const agents=[
    {nm:'SB',col:'#2f4de0',vals:[3,4,2,5,3,4,2]},
    {nm:'AS',col:'#7c3aed',vals:[2,3,1,4,2,3,2]},
    {nm:'RM',col:'#0b8c78',vals:[2,2,2,3,2,2,2]},
    {nm:'DN',col:'#b87800',vals:[1,2,1,2,1,2,1]},
  ];
  const days2=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const max=12;
  el.innerHTML=days2.map((d,di)=>{
    const total=agents.reduce((s,a)=>s+a.vals[di],0);
    return `<div class="bar-group">
      <div class="bar-val">${total}</div>
      <div class="bar-stack" style="height:120px;width:100%;justify-content:flex-end;gap:1px;">
        ${agents.map(a=>`<div style="width:100%;height:${Math.round(a.vals[di]/max*100)}%;background:${a.col};min-height:2px;border-radius:${a===agents[0]?'4px 4px 0 0':'0'};"></div>`).join('')}
      </div>
      <div class="bar-lbl">${d}</div>
    </div>`;
  }).join('');
}
buildTechDailyBar();

/* ══ TOAST ══ */
function showToast(msg){
  let t=document.getElementById('_toast');
  if(!t){t=document.createElement('div');t.id='_toast';t.style.cssText='position:fixed;bottom:22px;right:22px;background:#141928;color:#fff;padding:11px 16px;border-radius:10px;font-size:13.5px;font-weight:500;box-shadow:0 4px 24px rgba(20,25,46,.15);z-index:999;display:flex;align-items:center;gap:8px;animation:fadeUp .25s ease both;';document.body.appendChild(t);}
  t.textContent=msg;t.style.display='flex';
  clearTimeout(t._t);t._t=setTimeout(()=>t.style.display='none',2800);
}
</script>
</body>
</html>