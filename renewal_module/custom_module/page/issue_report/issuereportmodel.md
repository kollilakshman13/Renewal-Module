<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1.0"/>
<title>Reports — AssetIQ Agent Portal</title>
<link href="https://fonts.googleapis.com/css2?family=Syne:wght@600;700;800&family=DM+Sans:wght@300;400;500;600&display=swap" rel="stylesheet"/>
<style>
:root{
  --bg:#f0f3fb;--sf:#fff;--s2:#f5f7fd;--s3:#eaedfa;
  --br:#e0e5f2;--b2:#cdd4ee;
  --ac:#2f4de0;--ac2:#2240cc;--as:rgba(47,77,224,.08);--ag:rgba(47,77,224,.15);
  --ok:#1a8f5c;--ok-b:rgba(26,143,92,.09);--ok-r:rgba(26,143,92,.22);
  --wn:#b87800;--wn-b:rgba(184,120,0,.09);--wn-r:rgba(184,120,0,.22);
  --dg:#c42b2b;--dg-b:rgba(196,43,43,.08);--dg-r:rgba(196,43,43,.22);
  --pu:#7c3aed;--pu-b:rgba(124,58,237,.08);
  --tl:#0b8c78;--tl-b:rgba(11,140,120,.09);
  --mu:#97a2bf;--m2:#68748f;--tx:#141928;--ts:#3c4464;
  --fh:'Syne',sans-serif;--fb:'DM Sans',sans-serif;
  --r:10px;--rs:6px;
  --sh:0 1px 3px rgba(20,25,46,.07),0 4px 16px rgba(20,25,46,.04);
  --shm:0 4px 24px rgba(20,25,46,.11);
}
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
body{font-family:var(--fb);background:var(--bg);color:var(--tx);font-size:14px;line-height:1.6;min-height:100vh;display:flex;}
::-webkit-scrollbar{width:5px;}::-webkit-scrollbar-thumb{background:var(--b2);border-radius:10px;}
@keyframes fadeUp{from{opacity:0;transform:translateY(8px);}to{opacity:1;transform:translateY(0);}}

/* SIDEBAR */
.sidebar{width:220px;flex-shrink:0;background:var(--sf);border-right:1px solid var(--br);display:flex;flex-direction:column;position:sticky;top:0;height:100vh;overflow-y:auto;}
.sb-logo{padding:18px 16px 14px;border-bottom:1px solid var(--br);display:flex;align-items:center;gap:9px;}
.sb-mark{width:30px;height:30px;border-radius:8px;background:var(--ac);display:grid;place-items:center;font-family:var(--fh);font-weight:800;font-size:13px;color:#fff;}
.sb-name{font-family:var(--fh);font-weight:700;font-size:15px;color:var(--tx);}
.sb-nav{padding:12px 8px;flex:1;}
.sb-sec{font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--mu);padding:9px 8px 4px;}
.sb-item{display:flex;align-items:center;gap:9px;padding:8px 10px;border-radius:var(--rs);color:var(--m2);cursor:pointer;font-size:13px;transition:all .13s;margin-bottom:1px;border:none;background:transparent;width:100%;text-align:left;}
.sb-item svg{width:15px;height:15px;flex-shrink:0;}
.sb-item:hover{background:var(--s2);color:var(--tx);}
.sb-item.active{background:var(--as);color:var(--ac);font-weight:500;}
.sb-bdg{margin-left:auto;font-size:10px;font-weight:700;padding:1px 7px;border-radius:20px;background:var(--dg);color:#fff;}
.sb-foot{padding:10px 8px;border-top:1px solid var(--br);}
.sb-agent{display:flex;align-items:center;gap:9px;padding:8px 10px;border-radius:var(--rs);}
.sb-av{width:30px;height:30px;border-radius:50%;background:linear-gradient(135deg,#2f4de0,#6d88f8);display:grid;place-items:center;font-size:11px;font-weight:700;color:#fff;}
.sb-anm{font-size:13px;font-weight:600;color:var(--tx);}
.sb-arl{font-size:11px;color:var(--mu);}

/* MAIN */
.main{flex:1;display:flex;flex-direction:column;overflow:hidden;}
.topbar{height:54px;background:var(--sf);border-bottom:1px solid var(--br);display:flex;align-items:center;padding:0 24px;gap:10px;position:sticky;top:0;z-index:30;box-shadow:0 1px 4px rgba(20,25,46,.04);}
.tb-title{font-family:var(--fh);font-size:16px;font-weight:800;color:var(--tx);}
.tb-sep{width:1px;height:16px;background:var(--br);}
.tb-cur{font-size:13px;color:var(--m2);}
.tb-right{margin-left:auto;display:flex;gap:7px;}
.report-nav{background:var(--sf);border-bottom:1px solid var(--br);display:flex;padding:0 24px;gap:0;overflow-x:auto;position:sticky;top:54px;z-index:29;}
.rnav-item{display:flex;align-items:center;gap:7px;padding:12px 14px;font-size:13px;font-weight:500;color:var(--m2);cursor:pointer;border-bottom:2.5px solid transparent;white-space:nowrap;transition:all .14s;flex-shrink:0;}
.rnav-item svg{width:14px;height:14px;}
.rnav-item:hover{color:var(--tx);}
.rnav-item.active{color:var(--ac);border-bottom-color:var(--ac);}
.content{flex:1;padding:22px 24px 60px;overflow-y:auto;display:flex;flex-direction:column;gap:16px;}

/* BUTTONS */
.btn{display:inline-flex;align-items:center;gap:6px;padding:8px 15px;border-radius:var(--rs);font-family:var(--fb);font-size:13px;font-weight:600;cursor:pointer;border:none;transition:all .14s;white-space:nowrap;}
.btn svg{width:13px;height:13px;flex-shrink:0;}
.btn-primary{background:var(--ac);color:#fff;}
.btn-primary:hover{background:var(--ac2);}
.btn-ghost{background:var(--sf);color:var(--m2);border:1.5px solid var(--br);}
.btn-ghost:hover{background:var(--s2);color:var(--tx);}
.btn-sm{padding:6px 12px;font-size:12.5px;}

/* REPORT PANEL */
.report-panel{display:none;flex-direction:column;gap:16px;animation:fadeUp .25s ease both;}
.report-panel.on{display:flex;}

/* REPORT HEADER */
.rpt-header{border-radius:var(--r);padding:20px 24px;display:flex;align-items:center;gap:16px;position:relative;overflow:hidden;box-shadow:var(--shm);}
.rpt-header::after{content:'';position:absolute;top:-40px;right:-40px;width:180px;height:180px;border-radius:50%;background:rgba(255,255,255,.06);}
.rh-ico{width:46px;height:46px;border-radius:12px;background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.22);display:grid;place-items:center;flex-shrink:0;position:relative;z-index:1;}
.rh-ico svg{width:22px;height:22px;stroke:#fff;}
.rh-text{position:relative;z-index:1;}
.rh-title{font-family:var(--fh);font-size:19px;font-weight:800;color:#fff;letter-spacing:-.3px;margin-bottom:3px;}
.rh-sub{font-size:13px;color:rgba(255,255,255,.65);}
.rh-badge{margin-left:auto;position:relative;z-index:1;font-size:12px;color:rgba(255,255,255,.75);background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.2);padding:5px 13px;border-radius:20px;}

/* FILTER CARD */
.filter-card{background:var(--sf);border:1px solid var(--br);border-radius:var(--r);padding:16px 20px;box-shadow:var(--sh);}
.fc-row{display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap;}
.fg{display:flex;flex-direction:column;gap:5px;}
.fl{font-size:11.5px;font-weight:600;color:var(--m2);text-transform:uppercase;letter-spacing:.04em;}
.fi{border:1.5px solid var(--br);border-radius:var(--rs);padding:8px 11px;font-family:var(--fb);font-size:13px;color:var(--tx);outline:none;background:var(--sf);transition:border-color .13s;}
.fi:focus{border-color:var(--ac);}
.sw{position:relative;}
.sw::after{content:'▾';position:absolute;right:10px;top:50%;transform:translateY(-50%);color:var(--mu);font-size:11px;pointer-events:none;}
.si{border:1.5px solid var(--br);border-radius:var(--rs);padding:8px 28px 8px 11px;font-family:var(--fb);font-size:13px;color:var(--tx);appearance:none;cursor:pointer;outline:none;background:var(--sf);transition:border-color .13s;width:100%;}
.si:focus{border-color:var(--ac);}
.fc-right{margin-left:auto;display:flex;flex-direction:column;gap:6px;align-items:flex-end;}
.qchips{display:flex;gap:4px;}
.qc{padding:5px 11px;border-radius:20px;font-size:12px;font-weight:500;background:var(--sf);border:1.5px solid var(--br);color:var(--m2);cursor:pointer;transition:all .13s;}
.qc:hover{border-color:var(--ac);color:var(--ac);}
.qc.sel{background:var(--ac);border-color:var(--ac);color:#fff;}

/* SUMMARY STRIP */
.ss-grid{display:grid;gap:12px;}
.ss-4{grid-template-columns:repeat(4,1fr);}
.ss-5{grid-template-columns:repeat(5,1fr);}
.ss-card{background:var(--sf);border:1px solid var(--br);border-radius:var(--r);padding:14px 16px;box-shadow:var(--sh);position:relative;overflow:hidden;}
.ss-card::before{content:'';position:absolute;top:0;left:0;right:0;height:3px;border-radius:var(--r) var(--r) 0 0;}
.c-blue::before{background:var(--ac);}
.c-green::before{background:var(--ok);}
.c-amber::before{background:#d4a000;}
.c-red::before{background:var(--dg);}
.c-purple::before{background:var(--pu);}
.c-teal::before{background:var(--tl);}
.ss-val{font-family:var(--fh);font-size:24px;font-weight:800;color:var(--tx);letter-spacing:-.4px;}
.ss-label{font-size:12px;color:var(--mu);margin-top:2px;}
.ss-trend{font-size:11.5px;font-weight:600;margin-top:5px;}
.t-ok{color:var(--ok);}
.t-wn{color:var(--wn);}
.t-dg{color:var(--dg);}
.t-mu{color:var(--mu);}

/* TABLE CARD */
.table-card{background:var(--sf);border:1px solid var(--br);border-radius:var(--r);box-shadow:var(--sh);overflow:hidden;}
.tc-head{padding:11px 18px;border-bottom:1px solid var(--br);display:flex;align-items:center;justify-content:space-between;gap:10px;background:var(--s2);}
.tc-title{font-family:var(--fh);font-size:13px;font-weight:700;color:var(--tx);}
.tc-meta{font-size:12px;color:var(--mu);}
.tc-right{display:flex;gap:7px;align-items:center;}

.tbl{width:100%;border-collapse:collapse;}
.tbl thead th{padding:9px 13px;text-align:left;font-size:10.5px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--mu);border-bottom:1px solid var(--br);background:var(--s2);white-space:nowrap;cursor:pointer;user-select:none;transition:color .13s;position:relative;}
.tbl thead th:hover{color:var(--ac);}
.tbl thead th.sorted{color:var(--ac);}
.sort-ico{margin-left:4px;opacity:.45;font-size:10px;display:inline-block;}
.tbl thead th.sorted .sort-ico{opacity:1;}
.tbl tbody tr{border-bottom:1px solid var(--br);transition:background .12s;cursor:default;}
.tbl tbody tr:last-child{border-bottom:none;}
.tbl tbody tr:hover{background:var(--s2);}
.tbl tbody td{padding:10px 13px;font-size:13px;color:var(--ts);vertical-align:middle;}
.tbl tfoot tr{border-top:2px solid var(--b2);background:var(--s3);}
.tbl tfoot td{padding:11px 13px;font-size:12.5px;font-weight:700;color:var(--tx);}
.tbl tfoot td.tot{font-family:var(--fh);font-size:13px;font-weight:800;color:var(--tx);}

/* PAGINATION */
.pg{display:flex;align-items:center;justify-content:space-between;padding:10px 18px;border-top:1px solid var(--br);background:var(--s2);}
.pg-info{font-size:12.5px;color:var(--m2);}
.pg-btns{display:flex;gap:3px;}
.pgb{width:30px;height:30px;border-radius:var(--rs);border:1.5px solid var(--br);background:var(--sf);cursor:pointer;display:grid;place-items:center;font-size:12.5px;font-weight:600;color:var(--m2);transition:all .13s;}
.pgb:hover{border-color:var(--ac);color:var(--ac);}
.pgb.act{background:var(--ac);border-color:var(--ac);color:#fff;}
.pgb svg{width:11px;height:11px;}

/* BADGES */
.bdg{display:inline-flex;align-items:center;padding:2px 9px;border-radius:20px;font-size:11.5px;font-weight:600;white-space:nowrap;}
.b-ok{background:var(--ok-b);color:var(--ok);}
.b-wn{background:var(--wn-b);color:var(--wn);}
.b-dg{background:var(--dg-b);color:var(--dg);}
.b-ac{background:var(--as);color:var(--ac);}
.b-pu{background:var(--pu-b);color:var(--pu);}
.b-mu{background:var(--s3);color:var(--m2);}
.tkt-id{font-size:12px;font-weight:700;color:var(--ac);}

/* INLINE BARS */
.bar-wrap{display:flex;align-items:center;gap:6px;}
.bar-track{height:5px;background:var(--s3);border-radius:10px;overflow:hidden;flex-shrink:0;}
.bar-fill{height:100%;border-radius:10px;}
.bar-val{font-size:12px;font-weight:700;white-space:nowrap;}

/* AVATAR */
.av-cell{display:flex;align-items:center;gap:8px;}
.av{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-size:10px;font-weight:700;color:#fff;flex-shrink:0;}
.av-name{font-size:13px;font-weight:600;color:var(--tx);}
.av-sub{font-size:11px;color:var(--mu);}

/* SEARCH */
.search-fi{border:1.5px solid var(--br);border-radius:var(--rs);padding:6px 10px;font-family:var(--fb);font-size:12.5px;color:var(--tx);outline:none;background:var(--sf);width:190px;transition:border-color .13s;}
.search-fi:focus{border-color:var(--ac);}

/* PRINT */
@media print{
  body{display:block;background:#fff;}
  .sidebar,.topbar,.report-nav,.rh-badge,.fc-right,.tc-right,.pg,.btn{display:none!important;}
  .content{padding:0;}
  .report-panel{display:flex!important;}
  .rpt-header{-webkit-print-color-adjust:exact;print-color-adjust:exact;}
  .tbl tbody tr:hover{background:transparent;}
}

/* TOAST */
.toast-box{position:fixed;bottom:22px;right:22px;background:var(--tx);color:#fff;padding:11px 16px;border-radius:var(--r);display:flex;align-items:center;gap:8px;font-size:13px;font-weight:500;box-shadow:var(--shm);z-index:200;animation:fadeUp .25s ease both;}
.toast-box.h{display:none;}
.toast-box svg{width:14px;height:14px;color:#4ade80;}
</style>
</head>
<body>

<!-- SIDEBAR -->
<aside class="sidebar">
  <div class="sb-logo"><div class="sb-mark">A</div><div class="sb-name">AssetIQ</div></div>
  <nav class="sb-nav">
    <div class="sb-sec">Workspace</div>
    <button class="sb-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>Dashboard</button>
    <button class="sb-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>All Tickets <span class="sb-bdg">47</span></button>
    <div class="sb-sec">Assets</div>
    <button class="sb-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2"/></svg>Asset Registry</button>
    <button class="sb-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>Warranty Tracker</button>
    <div class="sb-sec">Analytics</div>
    <button class="sb-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>Dashboard &amp; Charts</button>
    <button class="sb-item active"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>Reports</button>
  </nav>
  <div class="sb-foot"><div class="sb-agent"><div class="sb-av">SB</div><div><div class="sb-anm">Suresh Babu</div><div class="sb-arl">Senior Technician</div></div></div></div>
</aside>

<!-- MAIN -->
<div class="main">
  <div class="topbar">
    <span class="tb-title">Reports</span>
    <div class="tb-sep"></div>
    <span class="tb-cur" id="tb-cur">Ticket Summary</span>
    <div class="tb-right">
      <button class="btn btn-ghost btn-sm" onclick="window.print()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>Print / PDF</button>
      <button class="btn btn-primary btn-sm" onclick="exportCSV()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>Export CSV</button>
    </div>
  </div>

  <div class="report-nav">
    <div class="rnav-item active" onclick="switchReport('summary',this)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>Ticket Summary</div>
    <div class="rnav-item" onclick="switchReport('sla',this)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>SLA Compliance</div>
    <div class="rnav-item" onclick="switchReport('tech',this)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>Technician Performance</div>
    <div class="rnav-item" onclick="switchReport('resolution',this)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>Resolution Time</div>
    <div class="rnav-item" onclick="switchReport('customer',this)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>Customer-wise</div>
  </div>

  <div class="content">

<!-- ═══════════ R1: TICKET SUMMARY ═══════════ -->
<div class="report-panel on" id="rpt-summary">
  <div class="rpt-header" style="background:linear-gradient(135deg,#1a2470,#2f4de0 60%,#4868f8);">
    <div class="rh-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg></div>
    <div class="rh-text"><div class="rh-title">Ticket Summary Report</div><div class="rh-sub">All tickets with status, priority, category, assignment and resolution details</div></div>
    <div class="rh-badge">Generated: 14 May 2025, 3:40 PM</div>
  </div>

  <div class="filter-card">
    <div class="fc-row">
      <div class="fg"><label class="fl">From Date</label><input class="fi" type="date" value="2025-05-01"/></div>
      <div class="fg"><label class="fl">To Date</label><input class="fi" type="date" value="2025-05-31"/></div>
      <div class="fg"><label class="fl">Status</label><div class="sw"><select class="si"><option>All Statuses</option><option>Open</option><option>In Progress</option><option>Resolved</option><option>Closed</option></select></div></div>
      <div class="fg"><label class="fl">Priority</label><div class="sw"><select class="si"><option>All Priorities</option><option>Critical</option><option>High</option><option>Medium</option><option>Low</option></select></div></div>
      <div class="fg"><label class="fl">Category</label><div class="sw"><select class="si"><option>All Categories</option><option>Hardware Fault</option><option>Software / License</option><option>Network</option><option>SaaS</option></select></div></div>
      <div class="fg"><label class="fl">Assigned To</label><div class="sw"><select class="si"><option>All Agents</option><option>Suresh Babu</option><option>Ananya Sharma</option><option>Ravi Menon</option><option>Deepak Nair</option><option>Kavitha Iyer</option></select></div></div>
      <div class="fc-right">
        <div class="qchips"><div class="qc" onclick="selQC(this)">Today</div><div class="qc" onclick="selQC(this)">This Week</div><div class="qc sel" onclick="selQC(this)">This Month</div><div class="qc" onclick="selQC(this)">Quarter</div></div>
        <button class="btn btn-primary btn-sm" onclick="toast('Report refreshed')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/></svg>Run Report</button>
      </div>
    </div>
  </div>

  <div class="ss-grid ss-5">
    <div class="ss-card c-blue"><div class="ss-val">247</div><div class="ss-label">Total Tickets</div><div class="ss-trend t-ok">↑ +12% vs last month</div></div>
    <div class="ss-card c-green"><div class="ss-val">189</div><div class="ss-label">Resolved</div><div class="ss-trend t-ok">76.5% resolution rate</div></div>
    <div class="ss-card c-amber"><div class="ss-val">47</div><div class="ss-label">Open / Active</div><div class="ss-trend t-wn">19% still open</div></div>
    <div class="ss-card c-red"><div class="ss-val">42</div><div class="ss-label">SLA Breached</div><div class="ss-trend t-dg">↑ +8 vs last month</div></div>
    <div class="ss-card c-purple"><div class="ss-val">11</div><div class="ss-label">In Progress</div><div class="ss-trend t-ok">On track</div></div>
  </div>

  <div class="table-card">
    <div class="tc-head">
      <div><div class="tc-title">All Tickets — May 2025</div><div class="tc-meta">247 records · sorted by date (newest first)</div></div>
      <div class="tc-right"><input class="search-fi" type="text" placeholder="Search ticket, customer…" oninput="filterTbl(this,'tbl-summary')"/></div>
    </div>
    <div style="overflow-x:auto;">
      <table class="tbl" id="tbl-summary">
        <thead><tr>
          <th onclick="srt('tbl-summary',0)">Ticket ID<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-summary',1)">Customer<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-summary',2)">Category<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-summary',3)">Priority<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-summary',4)">Status<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-summary',5)">Assigned To<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-summary',6)">Created<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-summary',7)">Resolved On<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-summary',8)">Res. Time<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-summary',9)">SLA<span class="sort-ico">⇅</span></th>
        </tr></thead>
        <tbody id="body-summary"></tbody>
        <tfoot><tr>
          <td class="tot">TOTALS</td><td colspan="3" style="font-weight:600;">247 tickets · 5 categories · 5 agents</td>
          <td style="font-weight:600;">Open:47 · InProg:11 · Resolved:189</td>
          <td></td><td></td><td></td>
          <td style="font-weight:700;">Avg: 6.4h</td>
          <td><span class="bdg b-ok">83% Met</span> <span class="bdg b-dg">17% Breached</span></td>
        </tr></tfoot>
      </table>
    </div>
    <div class="pg"><span class="pg-info">Showing 1–20 of 247 records</span><div class="pg-btns"><button class="pgb"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg></button><button class="pgb act">1</button><button class="pgb">2</button><button class="pgb">3</button><span style="padding:0 4px;color:var(--mu);">…</span><button class="pgb">13</button><button class="pgb"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></button></div></div>
  </div>
</div>

<!-- ═══════════ R2: SLA COMPLIANCE ═══════════ -->
<div class="report-panel" id="rpt-sla">
  <div class="rpt-header" style="background:linear-gradient(135deg,#7a3800,#b87800,#e0a000);">
    <div class="rh-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></div>
    <div class="rh-text"><div class="rh-title">SLA Compliance Report</div><div class="rh-sub">Track SLA adherence, breach duration and at-risk tickets across priority levels</div></div>
    <div class="rh-badge">May 2025</div>
  </div>

  <div class="filter-card">
    <div class="fc-row">
      <div class="fg"><label class="fl">From Date</label><input class="fi" type="date" value="2025-05-01"/></div>
      <div class="fg"><label class="fl">To Date</label><input class="fi" type="date" value="2025-05-31"/></div>
      <div class="fg"><label class="fl">SLA Status</label><div class="sw"><select class="si"><option>All</option><option>Met</option><option>Breached</option><option>At Risk (&lt;2h)</option></select></div></div>
      <div class="fg"><label class="fl">Priority</label><div class="sw"><select class="si"><option>All Priorities</option><option>Critical</option><option>High</option><option>Medium</option><option>Low</option></select></div></div>
      <div class="fg"><label class="fl">Category</label><div class="sw"><select class="si"><option>All Categories</option><option>Hardware Fault</option><option>Software</option><option>Network</option></select></div></div>
      <div class="fg"><label class="fl">Assigned To</label><div class="sw"><select class="si"><option>All Agents</option><option>Suresh Babu</option><option>Ananya Sharma</option><option>Ravi Menon</option><option>Deepak Nair</option></select></div></div>
      <div class="fc-right">
        <div class="qchips"><div class="qc" onclick="selQC(this)">Today</div><div class="qc" onclick="selQC(this)">This Week</div><div class="qc sel" onclick="selQC(this)">This Month</div><div class="qc" onclick="selQC(this)">Quarter</div></div>
        <button class="btn btn-primary btn-sm" onclick="toast('SLA report refreshed')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/></svg>Run Report</button>
      </div>
    </div>
  </div>

  <div class="ss-grid ss-4">
    <div class="ss-card c-green"><div class="ss-val">83%</div><div class="ss-label">Overall SLA Compliance</div><div class="ss-trend t-dg">↓ −4% vs last month</div></div>
    <div class="ss-card c-red"><div class="ss-val">42</div><div class="ss-label">SLA Breaches</div><div class="ss-trend t-dg">↑ +8 breaches</div></div>
    <div class="ss-card c-amber"><div class="ss-val">4.2h</div><div class="ss-label">Avg Breach Duration</div><div class="ss-trend t-mu">No change</div></div>
    <div class="ss-card c-teal"><div class="ss-val">11</div><div class="ss-label">At-Risk (SLA &lt; 2h)</div><div class="ss-trend t-dg">Needs immediate action</div></div>
  </div>

  <div class="table-card">
    <div class="tc-head">
      <div><div class="tc-title">SLA Compliance Detail — May 2025</div><div class="tc-meta">247 tickets · breached rows highlighted</div></div>
      <div class="tc-right"><input class="search-fi" type="text" placeholder="Search…" oninput="filterTbl(this,'tbl-sla')"/></div>
    </div>
    <div style="overflow-x:auto;">
      <table class="tbl" id="tbl-sla">
        <thead><tr>
          <th onclick="srt('tbl-sla',0)">Ticket ID<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-sla',1)">Customer<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-sla',2)">Company<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-sla',3)">Priority<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-sla',4)">Category<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-sla',5)">SLA Target<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-sla',6)">SLA Deadline<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-sla',7)">Resolved At<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-sla',8)">Breach By<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-sla',9)">Assigned To<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-sla',10)">SLA Status<span class="sort-ico">⇅</span></th>
        </tr></thead>
        <tbody id="body-sla"></tbody>
        <tfoot><tr>
          <td class="tot">TOTALS</td><td colspan="4" style="font-weight:600;">247 tickets across all priorities</td>
          <td></td><td></td><td></td>
          <td style="color:var(--dg);font-weight:700;">42 breached</td>
          <td style="font-weight:600;">5 agents</td>
          <td><span class="bdg b-ok">83% Met</span> <span class="bdg b-dg">17% Breached</span></td>
        </tr></tfoot>
      </table>
    </div>
    <div class="pg"><span class="pg-info">Showing 1–20 of 247 records</span><div class="pg-btns"><button class="pgb"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg></button><button class="pgb act">1</button><button class="pgb">2</button><button class="pgb">3</button><span style="padding:0 4px;color:var(--mu);">…</span><button class="pgb"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></button></div></div>
  </div>
</div>

<!-- ═══════════ R3: TECHNICIAN PERFORMANCE ═══════════ -->
<div class="report-panel" id="rpt-tech">
  <div class="rpt-header" style="background:linear-gradient(135deg,#4a1a8a,#7c3aed,#9d5cf8);">
    <div class="rh-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/></svg></div>
    <div class="rh-text"><div class="rh-title">Technician Performance Report</div><div class="rh-sub">Per-agent resolution rates, SLA compliance, CSAT scores and workload summary</div></div>
    <div class="rh-badge">May 2025</div>
  </div>

  <div class="filter-card">
    <div class="fc-row">
      <div class="fg"><label class="fl">From Date</label><input class="fi" type="date" value="2025-05-01"/></div>
      <div class="fg"><label class="fl">To Date</label><input class="fi" type="date" value="2025-05-31"/></div>
      <div class="fg"><label class="fl">Technician</label><div class="sw"><select class="si"><option>All Technicians</option><option>Suresh Babu</option><option>Ananya Sharma</option><option>Ravi Menon</option><option>Deepak Nair</option><option>Kavitha Iyer</option></select></div></div>
      <div class="fg"><label class="fl">Category</label><div class="sw"><select class="si"><option>All Categories</option><option>Hardware Fault</option><option>Software</option><option>Network</option><option>SaaS</option></select></div></div>
      <div class="fg"><label class="fl">View Mode</label><div class="sw"><select class="si"><option>Summary (per technician)</option><option>Detail (per ticket)</option></select></div></div>
      <div class="fc-right">
        <div class="qchips"><div class="qc" onclick="selQC(this)">This Week</div><div class="qc sel" onclick="selQC(this)">This Month</div><div class="qc" onclick="selQC(this)">Quarter</div></div>
        <button class="btn btn-primary btn-sm" onclick="toast('Performance report refreshed')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/></svg>Run Report</button>
      </div>
    </div>
  </div>

  <div class="ss-grid ss-4">
    <div class="ss-card c-purple"><div class="ss-val">5</div><div class="ss-label">Active Technicians</div><div class="ss-trend t-ok">All operational</div></div>
    <div class="ss-card c-blue"><div class="ss-val">215</div><div class="ss-label">Total Assigned</div><div class="ss-trend t-ok">This month</div></div>
    <div class="ss-card c-green"><div class="ss-val">88.8%</div><div class="ss-label">Team Avg Resolution</div><div class="ss-trend t-ok">↑ +2.1% improved</div></div>
    <div class="ss-card c-amber"><div class="ss-val">4.6 ★</div><div class="ss-label">Team Avg CSAT</div><div class="ss-trend t-ok">Out of 5.0</div></div>
  </div>

  <div class="table-card">
    <div class="tc-head">
      <div><div class="tc-title">Technician Scorecard — May 2025</div><div class="tc-meta">5 technicians · ranked by resolution rate</div></div>
      <div class="tc-right"><input class="search-fi" type="text" placeholder="Search technician…" oninput="filterTbl(this,'tbl-tech')"/></div>
    </div>
    <div style="overflow-x:auto;">
      <table class="tbl" id="tbl-tech">
        <thead><tr>
          <th onclick="srt('tbl-tech',0)">Technician<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-tech',1)">Role<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-tech',2)">Assigned<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-tech',3)">Resolved<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-tech',4)">Res. Rate<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-tech',5)">Avg Time<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-tech',6)">SLA Met %<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-tech',7)">Breaches<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-tech',8)">CSAT<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-tech',9)">Score<span class="sort-ico">⇅</span></th>
        </tr></thead>
        <tbody id="body-tech"></tbody>
        <tfoot><tr>
          <td class="tot" colspan="2">TEAM TOTAL</td>
          <td style="font-weight:700;">215</td><td style="font-weight:700;color:var(--ok);">191</td>
          <td><span class="bdg b-ok">88.8%</span></td>
          <td style="font-weight:700;">6.1h avg</td>
          <td><div class="bar-wrap"><div class="bar-track" style="width:55px;"><div class="bar-fill" style="width:85.6%;background:var(--ok);"></div></div><span class="bar-val" style="color:var(--ok);">85.6%</span></div></td>
          <td style="color:var(--wn);font-weight:700;">34 total</td>
          <td style="font-weight:700;">4.6 ★ avg</td>
          <td><span class="bdg b-ac">89 avg</span></td>
        </tr></tfoot>
      </table>
    </div>
  </div>
</div>

<!-- ═══════════ R4: RESOLUTION TIME ═══════════ -->
<div class="report-panel" id="rpt-resolution">
  <div class="rpt-header" style="background:linear-gradient(135deg,#064e3b,#0b8c78,#10b68a);">
    <div class="rh-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg></div>
    <div class="rh-text"><div class="rh-title">Resolution Time Report</div><div class="rh-sub">How long tickets take to resolve — by category, priority, channel and agent</div></div>
    <div class="rh-badge">May 2025</div>
  </div>

  <div class="filter-card">
    <div class="fc-row">
      <div class="fg"><label class="fl">From Date</label><input class="fi" type="date" value="2025-05-01"/></div>
      <div class="fg"><label class="fl">To Date</label><input class="fi" type="date" value="2025-05-31"/></div>
      <div class="fg"><label class="fl">Priority</label><div class="sw"><select class="si"><option>All Priorities</option><option>Critical</option><option>High</option><option>Medium</option><option>Low</option></select></div></div>
      <div class="fg"><label class="fl">Category</label><div class="sw"><select class="si"><option>All Categories</option><option>Hardware Fault</option><option>Software</option><option>Network</option><option>SaaS</option></select></div></div>
      <div class="fg"><label class="fl">Channel</label><div class="sw"><select class="si"><option>All Channels</option><option>Customer Portal</option><option>Email</option><option>Phone</option><option>Agent Created</option></select></div></div>
      <div class="fg"><label class="fl">Show</label><div class="sw"><select class="si"><option>Resolved only</option><option>All tickets</option></select></div></div>
      <div class="fc-right">
        <div class="qchips"><div class="qc" onclick="selQC(this)">This Week</div><div class="qc sel" onclick="selQC(this)">This Month</div><div class="qc" onclick="selQC(this)">Quarter</div></div>
        <button class="btn btn-primary btn-sm" onclick="toast('Resolution report refreshed')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/></svg>Run Report</button>
      </div>
    </div>
  </div>

  <div class="ss-grid ss-4">
    <div class="ss-card c-teal"><div class="ss-val">6.4h</div><div class="ss-label">Avg Resolution Time</div><div class="ss-trend t-ok">↓ −1.2h improved</div></div>
    <div class="ss-card c-green"><div class="ss-val">2.1h</div><div class="ss-label">Median Resolution</div><div class="ss-trend t-ok">↓ −0.4h improved</div></div>
    <div class="ss-card c-amber"><div class="ss-val">31.2h</div><div class="ss-label">Longest Resolution</div><div class="ss-trend t-wn">TKT-2733 (Hardware)</div></div>
    <div class="ss-card c-blue"><div class="ss-val">76.5%</div><div class="ss-label">1st Contact Resolution</div><div class="ss-trend t-ok">↑ +2.1% improved</div></div>
  </div>

  <div class="table-card">
    <div class="tc-head">
      <div><div class="tc-title">Resolution Time Detail — May 2025</div><div class="tc-meta">189 resolved tickets · sorted by resolution time (longest first)</div></div>
      <div class="tc-right"><input class="search-fi" type="text" placeholder="Search…" oninput="filterTbl(this,'tbl-res')"/></div>
    </div>
    <div style="overflow-x:auto;">
      <table class="tbl" id="tbl-res">
        <thead><tr>
          <th onclick="srt('tbl-res',0)">Ticket ID<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-res',1)">Customer<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-res',2)">Category<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-res',3)">Priority<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-res',4)">Channel<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-res',5)">Created<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-res',6)">Resolved At<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-res',7)">Res. Time<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-res',8)">Assigned To<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-res',9)">SLA<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-res',10)">1st Contact<span class="sort-ico">⇅</span></th>
        </tr></thead>
        <tbody id="body-res"></tbody>
        <tfoot><tr>
          <td class="tot">TOTALS</td><td colspan="5" style="font-weight:600;">189 resolved tickets</td>
          <td></td>
          <td style="font-weight:700;">Avg:6.4h · Med:2.1h</td>
          <td style="font-weight:600;">5 agents</td>
          <td><span class="bdg b-ok">83% Met</span></td>
          <td><span class="bdg b-ac">76.5% FCR</span></td>
        </tr></tfoot>
      </table>
    </div>
    <div class="pg"><span class="pg-info">Showing 1–20 of 189 records</span><div class="pg-btns"><button class="pgb"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg></button><button class="pgb act">1</button><button class="pgb">2</button><button class="pgb">3</button><span style="padding:0 4px;color:var(--mu);">…</span><button class="pgb"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></button></div></div>
  </div>
</div>

<!-- ═══════════ R5: CUSTOMER-WISE ═══════════ -->
<div class="report-panel" id="rpt-customer">
  <div class="rpt-header" style="background:linear-gradient(135deg,#1e3a5f,#0e6fba,#3b9fe8);">
    <div class="rh-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>
    <div class="rh-text"><div class="rh-title">Customer-wise Ticket Report</div><div class="rh-sub">Ticket volume, resolution rate and SLA compliance broken down by customer account</div></div>
    <div class="rh-badge">May 2025</div>
  </div>

  <div class="filter-card">
    <div class="fc-row">
      <div class="fg"><label class="fl">From Date</label><input class="fi" type="date" value="2025-05-01"/></div>
      <div class="fg"><label class="fl">To Date</label><input class="fi" type="date" value="2025-05-31"/></div>
      <div class="fg"><label class="fl">Customer</label><div class="sw"><select class="si"><option>All Customers</option><option>Infosys Ltd</option><option>TechMahindra</option><option>HCL Technologies</option><option>Wipro</option><option>Cognizant</option></select></div></div>
      <div class="fg"><label class="fl">Account Type</label><div class="sw"><select class="si"><option>All Types</option><option>Enterprise</option><option>SMB</option><option>Startup</option></select></div></div>
      <div class="fg"><label class="fl">Status</label><div class="sw"><select class="si"><option>All Statuses</option><option>Open</option><option>In Progress</option><option>Resolved</option></select></div></div>
      <div class="fc-right">
        <div class="qchips"><div class="qc" onclick="selQC(this)">This Week</div><div class="qc sel" onclick="selQC(this)">This Month</div><div class="qc" onclick="selQC(this)">Quarter</div></div>
        <button class="btn btn-primary btn-sm" onclick="toast('Customer report refreshed')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/></svg>Run Report</button>
      </div>
    </div>
  </div>

  <div class="ss-grid ss-4">
    <div class="ss-card c-blue"><div class="ss-val">24</div><div class="ss-label">Active Customers</div><div class="ss-trend t-ok">This month</div></div>
    <div class="ss-card c-amber"><div class="ss-val">Infosys</div><div class="ss-label">Top Ticket Source</div><div class="ss-trend t-wn">38 tickets this month</div></div>
    <div class="ss-card c-green"><div class="ss-val">Cognizant</div><div class="ss-label">Best SLA Compliance</div><div class="ss-trend t-ok">97% SLA met</div></div>
    <div class="ss-card c-red"><div class="ss-val">TechMahindra</div><div class="ss-label">Most SLA Breaches</div><div class="ss-trend t-dg">9 breaches this month</div></div>
  </div>

  <div class="table-card">
    <div class="tc-head">
      <div><div class="tc-title">Customer-wise Summary — May 2025</div><div class="tc-meta">24 customers · sorted by total tickets</div></div>
      <div class="tc-right"><input class="search-fi" type="text" placeholder="Search customer…" oninput="filterTbl(this,'tbl-cust')"/></div>
    </div>
    <div style="overflow-x:auto;">
      <table class="tbl" id="tbl-cust">
        <thead><tr>
          <th onclick="srt('tbl-cust',0)">Customer<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-cust',1)">Company<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-cust',2)">Account Type<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-cust',3)">Total Tickets<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-cust',4)">Open<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-cust',5)">Resolved<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-cust',6)">Res. Rate<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-cust',7)">SLA Met %<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-cust',8)">SLA Breaches<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-cust',9)">Avg Res. Time<span class="sort-ico">⇅</span></th>
          <th onclick="srt('tbl-cust',10)">CSAT<span class="sort-ico">⇅</span></th>
        </tr></thead>
        <tbody id="body-cust"></tbody>
        <tfoot><tr>
          <td class="tot" colspan="2">TOTALS</td>
          <td style="font-weight:600;">24 customers</td>
          <td style="font-weight:700;">247</td>
          <td style="font-weight:700;color:var(--wn);">58</td>
          <td style="font-weight:700;color:var(--ok);">189</td>
          <td><span class="bdg b-ok">76.5%</span></td>
          <td><span class="bdg b-wn">83% avg</span></td>
          <td style="color:var(--dg);font-weight:700;">42</td>
          <td style="font-weight:700;">6.4h avg</td>
          <td style="font-weight:700;">4.5 ★ avg</td>
        </tr></tfoot>
      </table>
    </div>
    <div class="pg"><span class="pg-info">Showing 1–24 of 24 customers</span><div class="pg-btns"><button class="pgb"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg></button><button class="pgb act">1</button><button class="pgb"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></button></div></div>
  </div>
</div>

  </div><!-- /content -->
</div><!-- /main -->

<div class="toast-box h" id="toast-el"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg><span id="toast-msg">Done</span></div>

<script>
/* DATA */
const CATS=['Hardware Fault','Software / License','Network / Connectivity','SaaS / Subscription','Configuration','Billing / Invoice'];
const PRIOS=[{l:'🚨 Critical',cls:'b-dg',h:2},{l:'🔴 High',cls:'b-dg',h:4},{l:'🟡 Medium',cls:'b-wn',h:8},{l:'🟢 Low',cls:'b-ok',h:24}];
const AGENTS=['Suresh Babu','Ananya Sharma','Ravi Menon','Deepak Nair','Kavitha Iyer'];
const CUSTS=[
  {nm:'Karthik Reddy',co:'Infosys Ltd',av:'KR',col:'#2f4de0',type:'Enterprise'},
  {nm:'Meera Joshi',co:'TechMahindra',av:'MJ',col:'#7c3aed',type:'Enterprise'},
  {nm:'Sandeep Rao',co:'HCL Technologies',av:'SR',col:'#0b8c78',type:'Enterprise'},
  {nm:'Preethi Nair',co:'Wipro',av:'PN',col:'#b87800',type:'Enterprise'},
  {nm:'Arjun Pillai',co:'Mphasis',av:'AP',col:'#c42b2b',type:'SMB'},
  {nm:'Vijay Kumar',co:'Cognizant',av:'VK',col:'#0e6fba',type:'Enterprise'},
];
const CHANNELS=['Customer Portal','Email','Phone','Agent Created'];
const STATUSES=['Open','In Progress','Resolved','Resolved','Resolved','Closed'];

function ri(a,b){return Math.floor(Math.random()*(b-a+1))+a;}
function rp(arr){return arr[Math.floor(Math.random()*arr.length)];}
function fd(d){return d.toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'});}
function bdg(t,c){return`<span class="bdg ${c}">${t}</span>`;}
function stBdg(s){const m={Open:'b-ac','In Progress':'b-wn',Resolved:'b-ok',Closed:'b-mu'};return bdg(s,m[s]||'b-mu');}

const TICKETS=Array.from({length:247},(_, i)=>{
  const id='TKT-'+(2850-i);
  const c=rp(CUSTS),p=rp(PRIOS),a=rp(AGENTS),cat=rp(CATS),ch=rp(CHANNELS);
  const st=i<11?'In Progress':i<58?'Open':rp(['Resolved','Resolved','Resolved','Closed']);
  const created=new Date(2025,4,ri(1,31));
  const rh=ri(1,32);
  const resolved=(st==='Resolved'||st==='Closed')?new Date(created.getTime()+rh*3600000):null;
  const slaMet=resolved?rh<=p.h:null;
  return{id,c,p,a,cat,ch,st,created,resolved,rh,slaMet,slaTarget:p.h};
});

/* RENDER */
function renderSummary(){
  document.getElementById('body-summary').innerHTML=TICKETS.slice(0,20).map(t=>`<tr>
    <td><span class="tkt-id">${t.id}</span></td>
    <td><div class="av-cell"><div class="av" style="background:${t.c.col};">${t.c.av}</div><div><div class="av-name">${t.c.nm}</div><div class="av-sub">${t.c.co}</div></div></div></td>
    <td style="font-size:12.5px;color:var(--ts);">${t.cat}</td>
    <td>${bdg(t.p.l,t.p.cls)}</td>
    <td>${stBdg(t.st)}</td>
    <td style="font-size:12.5px;">${t.a}</td>
    <td style="font-size:12px;color:var(--m2);">${fd(t.created)}</td>
    <td style="font-size:12px;color:var(--m2);">${t.resolved?fd(t.resolved):'—'}</td>
    <td style="font-weight:600;${t.resolved?(t.rh>8?'color:var(--dg)':'color:var(--ok)'):'color:var(--mu);'}">${t.resolved?t.rh+'h':'—'}</td>
    <td>${t.slaMet===null?bdg('Active','b-ac'):bdg(t.slaMet?'Met':'Breached',t.slaMet?'b-ok':'b-dg')}</td>
  </tr>`).join('');
}

function renderSLA(){
  document.getElementById('body-sla').innerHTML=TICKETS.slice(0,20).map(t=>`<tr style="${t.resolved&&!t.slaMet?'background:rgba(196,43,43,.03);':''}">
    <td><span class="tkt-id">${t.id}</span></td>
    <td style="font-weight:500;">${t.c.nm}</td>
    <td style="font-size:12px;color:var(--m2);">${t.c.co}</td>
    <td>${bdg(t.p.l,t.p.cls)}</td>
    <td style="font-size:12.5px;">${t.cat}</td>
    <td style="font-size:12px;color:var(--m2);">${t.slaTarget}h</td>
    <td style="font-size:12px;color:var(--m2);">${fd(new Date(t.created.getTime()+t.slaTarget*3600000))}</td>
    <td style="font-size:12px;color:var(--m2);">${t.resolved?fd(t.resolved):'—'}</td>
    <td style="font-weight:700;${t.resolved&&!t.slaMet?'color:var(--dg);':''}">${t.resolved&&!t.slaMet?'+'+(t.rh-t.slaTarget)+'h':'—'}</td>
    <td style="font-size:12.5px;">${t.a}</td>
    <td>${t.slaMet===null?bdg('Active','b-ac'):bdg(t.slaMet?'Met':'Breached',t.slaMet?'b-ok':'b-dg')}</td>
  </tr>`).join('');
}

function renderTech(){
  const techs=[
    {av:'RM',col:'#0b8c78',nm:'Ravi Menon',role:'Team Lead',assigned:41,res:39,rate:95.1,avg:'4.8h',sla:94,breach:2,csat:'4.8 ★',score:98},
    {av:'KI',col:'#c42b2b',nm:'Kavitha Iyer',role:'Network Eng.',assigned:28,res:26,rate:92.9,avg:'5.1h',sla:90,breach:3,csat:'4.7 ★',score:93},
    {av:'SB',col:'#2f4de0',nm:'Suresh Babu',role:'Senior Tech',assigned:62,res:56,rate:90.3,avg:'6.2h',sla:87,breach:8,csat:'4.6 ★',score:91},
    {av:'AS',col:'#7c3aed',nm:'Ananya Sharma',role:'SW Support',assigned:48,res:42,rate:87.5,avg:'5.9h',sla:85,breach:7,csat:'4.5 ★',score:89},
    {av:'DN',col:'#b87800',nm:'Deepak Nair',role:'Field Tech',assigned:36,res:28,rate:77.8,avg:'8.4h',sla:72,breach:14,csat:'4.1 ★',score:74},
  ];
  const slaCl=s=>s>=90?'var(--ok)':s>=80?'var(--ac)':s>=70?'var(--wn)':'var(--dg)';
  const rateCl=r=>r>=90?'b-ok':r>=80?'b-wn':'b-dg';
  document.getElementById('body-tech').innerHTML=techs.map(t=>`<tr>
    <td><div class="av-cell"><div class="av" style="background:${t.col};">${t.av}</div><div class="av-name">${t.nm}</div></div></td>
    <td style="font-size:12px;color:var(--m2);">${t.role}</td>
    <td style="font-weight:700;">${t.assigned}</td>
    <td style="font-weight:700;color:var(--ok);">${t.res}</td>
    <td>${bdg(t.rate+'%',rateCl(t.rate))}</td>
    <td style="font-weight:600;${parseFloat(t.avg)>7?'color:var(--dg);':parseFloat(t.avg)>5?'color:var(--ac);':'color:var(--ok);'}">${t.avg}</td>
    <td><div class="bar-wrap"><div class="bar-track" style="width:55px;"><div class="bar-fill" style="width:${t.sla}%;background:${slaCl(t.sla)};"></div></div><span class="bar-val" style="color:${slaCl(t.sla)};">${t.sla}%</span></div></td>
    <td style="font-weight:700;${t.breach>10?'color:var(--dg);':t.breach>5?'color:var(--wn);':'color:var(--ok);'}">${t.breach}</td>
    <td style="font-weight:600;">${t.csat}</td>
    <td><div class="bar-wrap"><div class="bar-track" style="width:55px;"><div class="bar-fill" style="width:${t.score}%;background:${slaCl(t.score)};"></div></div><span class="bar-val" style="color:${slaCl(t.score)};">${t.score}</span></div></td>
  </tr>`).join('');
}

function renderRes(){
  const resolved=TICKETS.filter(t=>t.resolved).slice(0,20);
  const rcl=h=>h>10?'var(--dg)':h>5?'var(--wn)':'var(--ok)';
  document.getElementById('body-res').innerHTML=resolved.map(t=>`<tr>
    <td><span class="tkt-id">${t.id}</span></td>
    <td><div class="av-cell"><div class="av" style="background:${t.c.col};">${t.c.av}</div><div class="av-name">${t.c.nm}</div></div></td>
    <td style="font-size:12.5px;">${t.cat}</td>
    <td>${bdg(t.p.l,t.p.cls)}</td>
    <td style="font-size:12.5px;color:var(--m2);">${t.ch}</td>
    <td style="font-size:12px;color:var(--m2);">${fd(t.created)}</td>
    <td style="font-size:12px;color:var(--m2);">${fd(t.resolved)}</td>
    <td style="font-weight:700;color:${rcl(t.rh)};">${t.rh}h</td>
    <td style="font-size:12.5px;">${t.a}</td>
    <td>${bdg(t.slaMet?'Met':'Breached',t.slaMet?'b-ok':'b-dg')}</td>
    <td>${bdg(Math.random()>.35?'Yes':'No',Math.random()>.35?'b-ok':'b-dg')}</td>
  </tr>`).join('');
}

function renderCust(){
  const custs=[
    {nm:'Karthik Reddy',co:'Infosys Ltd',av:'KR',col:'#2f4de0',type:'Enterprise',total:38,open:8,res:30,sla:79,breach:8,avg:'8.2h',csat:'4.4 ★'},
    {nm:'Vijay Kumar',co:'Cognizant',av:'VK',col:'#0e6fba',type:'Enterprise',total:34,open:4,res:30,sla:97,breach:1,avg:'4.1h',csat:'4.9 ★'},
    {nm:'Meera Joshi',co:'TechMahindra',av:'MJ',col:'#7c3aed',type:'Enterprise',total:31,open:9,res:22,sla:71,breach:9,avg:'9.4h',csat:'4.1 ★'},
    {nm:'Sandeep Rao',co:'HCL Technologies',av:'SR',col:'#0b8c78',type:'Enterprise',total:28,open:6,res:22,sla:86,breach:4,avg:'6.1h',csat:'4.6 ★'},
    {nm:'Preethi Nair',co:'Wipro',av:'PN',col:'#b87800',type:'Enterprise',total:24,open:5,res:19,sla:88,breach:3,avg:'5.8h',csat:'4.5 ★'},
    {nm:'Arjun Pillai',co:'Mphasis',av:'AP',col:'#c42b2b',type:'SMB',total:18,open:4,res:14,sla:83,breach:3,avg:'7.2h',csat:'4.3 ★'},
    {nm:'Divya Shetty',co:'Oracle India',av:'DS',col:'#5b21b6',type:'Enterprise',total:16,open:3,res:13,sla:91,breach:1,avg:'5.1h',csat:'4.7 ★'},
    {nm:'Rahul Verma',co:'Hexaware',av:'RV',col:'#065f46',type:'SMB',total:14,open:3,res:11,sla:86,breach:2,avg:'6.8h',csat:'4.4 ★'},
    {nm:'Anita Sharma',co:'L&T Infotech',av:'AS',col:'#92400e',type:'Enterprise',total:12,open:2,res:10,sla:92,breach:1,avg:'4.9h',csat:'4.8 ★'},
    {nm:'Mohit Jain',co:'Mindtree',av:'MJ',col:'#1e3a5f',type:'SMB',total:10,open:2,res:8,sla:80,breach:2,avg:'7.9h',csat:'4.2 ★'},
    {nm:'Swati Rao',co:'Tech Mahindra',av:'SW',col:'#6d28d9',type:'SMB',total:8,open:2,res:6,sla:75,breach:2,avg:'8.8h',csat:'4.0 ★'},
    {nm:'Dev Kulkarni',co:'Persistent Sys',av:'DK',col:'#0369a1',type:'SMB',total:6,open:1,res:5,sla:90,breach:1,avg:'5.5h',csat:'4.6 ★'},
  ];
  const slaCl=s=>s>=90?'var(--ok)':s>=80?'var(--wn)':'var(--dg)';
  document.getElementById('body-cust').innerHTML=custs.map(c=>`<tr>
    <td><div class="av-cell"><div class="av" style="background:${c.col};">${c.av}</div><div><div class="av-name">${c.nm}</div></div></div></td>
    <td style="font-size:12.5px;font-weight:500;">${c.co}</td>
    <td>${bdg(c.type,c.type==='Enterprise'?'b-ac':'b-mu')}</td>
    <td style="font-weight:700;">${c.total}</td>
    <td style="font-weight:600;color:var(--wn);">${c.open}</td>
    <td style="font-weight:600;color:var(--ok);">${c.res}</td>
    <td>${bdg(Math.round(c.res/c.total*100)+'%',c.res/c.total>.8?'b-ok':'b-wn')}</td>
    <td><div class="bar-wrap"><div class="bar-track" style="width:55px;"><div class="bar-fill" style="width:${c.sla}%;background:${slaCl(c.sla)};"></div></div><span class="bar-val" style="color:${slaCl(c.sla)};">${c.sla}%</span></div></td>
    <td style="font-weight:700;color:${c.breach>5?'var(--dg)':c.breach>2?'var(--wn)':'var(--ok)'};">${c.breach}</td>
    <td style="font-weight:600;color:${parseFloat(c.avg)>8?'var(--dg)':parseFloat(c.avg)>6?'var(--wn)':'var(--ok)'};">${c.avg}</td>
    <td style="font-weight:600;">${c.csat}</td>
  </tr>`).join('');
}

/* SWITCH */
const RNAMES={summary:'Ticket Summary',sla:'SLA Compliance',tech:'Technician Performance',resolution:'Resolution Time',customer:'Customer-wise'};
function switchReport(id,el){
  document.querySelectorAll('.report-panel').forEach(p=>p.classList.remove('on'));
  document.querySelectorAll('.rnav-item').forEach(n=>n.classList.remove('active'));
  document.getElementById('rpt-'+id).classList.add('on');
  if(el)el.classList.add('active');
  document.getElementById('tb-cur').textContent=RNAMES[id]||id;
}

/* SEARCH */
function filterTbl(inp,id){
  const q=inp.value.toLowerCase();
  document.querySelectorAll('#'+id+' tbody tr').forEach(r=>{r.style.display=r.textContent.toLowerCase().includes(q)?'':'none';});
}

/* SORT */
function srt(id,col){
  const tbl=document.getElementById(id),tb=tbl.querySelector('tbody');
  const rows=[...tb.querySelectorAll('tr')];
  const asc=tbl.dataset.sc==col&&tbl.dataset.sd==='asc';
  rows.sort((a,b)=>{
    const av=(a.cells[col]||{}).textContent.trim()||'';
    const bv=(b.cells[col]||{}).textContent.trim()||'';
    const an=parseFloat(av),bn=parseFloat(bv);
    if(!isNaN(an)&&!isNaN(bn))return asc?bn-an:an-bn;
    return asc?bv.localeCompare(av):av.localeCompare(bv);
  });
  rows.forEach(r=>tb.appendChild(r));
  tbl.dataset.sc=col;tbl.dataset.sd=asc?'desc':'asc';
  tbl.querySelectorAll('thead th').forEach((th,i)=>{
    th.classList.toggle('sorted',i===col);
    const ico=th.querySelector('.sort-ico');
    if(ico)ico.textContent=i===col?(asc?'↑':'↓'):'⇅';
  });
}

/* QUICK CHIPS */
function selQC(el){
  el.closest('.qchips').querySelectorAll('.qc').forEach(q=>q.classList.remove('sel'));
  el.classList.add('sel');
  toast('Period set to: '+el.textContent);
}

/* CSV */
function exportCSV(){
  const active=document.querySelector('.report-panel.on');
  const id=active?active.id.replace('rpt-',''):'summary';
  const tb=active?active.querySelector('table'):null;
  if(!tb){toast('No table to export');return;}
  let csv='';
  const heads=[...tb.querySelectorAll('thead th')].map(th=>'"'+th.textContent.trim().replace(/⇅/g,'').trim()+'"').join(',');
  csv+=heads+'\n';
  tb.querySelectorAll('tbody tr').forEach(r=>{
    if(r.style.display!=='none'){
      const row=[...r.cells].map(c=>'"'+c.textContent.trim().replace(/"/g,'""')+'"').join(',');
      csv+=row+'\n';
    }
  });
  const a=document.createElement('a');
  a.href='data:text/csv;charset=utf-8,'+encodeURIComponent(csv);
  a.download='AssetIQ_'+id+'_May2025.csv';
  a.click();
  toast('Exported: AssetIQ_'+id+'_May2025.csv');
}

/* TOAST */
function toast(msg){
  const el=document.getElementById('toast-el');
  document.getElementById('toast-msg').textContent=msg;
  el.classList.remove('h');
  clearTimeout(el._t);el._t=setTimeout(()=>el.classList.add('h'),3000);
}

/* INIT */
renderSummary();renderSLA();renderTech();renderRes();renderCust();
</script>
</body>
</html>