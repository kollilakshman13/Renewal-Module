<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1.0"/>
<title>Resolution Checklist — TKT-2841 — AssetIQ</title>
<link href="https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:wght@300;400;500;600&display=swap" rel="stylesheet"/>
<style>
:root{
  --bg:#f1f4fa;--surface:#fff;--s2:#f5f7fd;--s3:#eaedfa;
  --border:#e0e5f2;--b2:#cdd4ee;
  --accent:#2f4de0;--a2:#2240cc;--asoft:rgba(47,77,224,.08);--aglow:rgba(47,77,224,.16);
  --ok:#1a8f5c;--ok-bg:rgba(26,143,92,.09);--ok-br:rgba(26,143,92,.22);
  --warn:#b87800;--warn-bg:rgba(184,120,0,.09);--warn-br:rgba(184,120,0,.22);
  --danger:#c42b2b;--danger-bg:rgba(196,43,43,.08);
  --purple:#7c3aed;--purp-bg:rgba(124,58,237,.08);--purp-br:rgba(124,58,237,.22);
  --teal:#0b8c78;--teal-bg:rgba(11,140,120,.09);
  --muted:#97a2bf;--m2:#68748f;
  --text:#141928;--ts:#3c4464;
  --fh:'Syne',sans-serif;--fb:'DM Sans',sans-serif;
  --r:10px;--rs:6px;
  --sh:0 1px 3px rgba(20,25,46,.07),0 4px 16px rgba(20,25,46,.04);
  --shm:0 4px 20px rgba(20,25,46,.11);
}
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
body{font-family:var(--fb);background:var(--bg);color:var(--text);font-size:14px;line-height:1.6;min-height:100vh;padding:24px;}
::-webkit-scrollbar{width:5px;}::-webkit-scrollbar-thumb{background:var(--b2);border-radius:10px;}

@keyframes fadeUp{from{opacity:0;transform:translateY(8px);}to{opacity:1;transform:translateY(0);}}
@keyframes fadeIn{from{opacity:0;}to{opacity:1;}}
@keyframes pop{0%{transform:scale(.82);opacity:0;}70%{transform:scale(1.06);}100%{transform:scale(1);opacity:1;}}
@keyframes pulse{0%,100%{opacity:1;}50%{opacity:.4;}}
@keyframes checkPop{0%{transform:scale(0) rotate(-20deg);opacity:0;}60%{transform:scale(1.15);}100%{transform:scale(1);opacity:1;}}
@keyframes tabSlide{from{opacity:0;transform:translateY(6px);}to{opacity:1;transform:translateY(0);}}
@keyframes transferGlow{0%,100%{box-shadow:0 0 0 0 rgba(124,58,237,.4);}50%{box-shadow:0 0 0 8px rgba(124,58,237,0);}}

.wrap{max-width:920px;margin:0 auto;}

/* TICKET STRIP */
.tkt-strip{background:var(--surface);border:1px solid var(--border);border-radius:var(--r) var(--r) 0 0;padding:15px 22px;display:flex;align-items:center;gap:12px;box-shadow:var(--sh);}
.tkt-id{font-size:11.5px;font-weight:700;color:var(--accent);background:var(--asoft);padding:3px 10px;border-radius:4px;letter-spacing:.04em;}
.tkt-ttl{font-family:var(--fh);font-size:14px;font-weight:700;color:var(--text);flex:1;}
.bdg{display:inline-flex;align-items:center;gap:4px;padding:3px 10px;border-radius:20px;font-size:11.5px;font-weight:600;}
.b-ip{background:var(--warn-bg);color:var(--warn);}
.b-hi{background:var(--danger-bg);color:var(--danger);}

/* OVERALL BAR */
.ovr-bar{background:linear-gradient(135deg,#1e2c8a 0%,#2f4de0 65%,#4060f0 100%);padding:18px 24px;display:flex;align-items:center;gap:20px;position:relative;overflow:hidden;}
.ovr-bar::before{content:'';position:absolute;inset:0;background:radial-gradient(ellipse at 85% 50%,rgba(255,255,255,.07),transparent 55%);}
.ovr-left{position:relative;z-index:1;}
.ovr-lbl{font-family:var(--fh);font-size:13px;font-weight:700;color:rgba(255,255,255,.8);}
.ovr-sub{font-size:11.5px;color:rgba(255,255,255,.5);margin-top:1px;}
.ovr-pct{font-family:var(--fh);font-size:30px;font-weight:800;color:#fff;letter-spacing:-.5px;position:relative;z-index:1;}
.ovr-mid{flex:1;position:relative;z-index:1;}
.ovr-track{height:7px;background:rgba(255,255,255,.15);border-radius:10px;overflow:hidden;margin-bottom:7px;}
.ovr-fill{height:100%;border-radius:10px;background:linear-gradient(90deg,#4ade80,#22d55e);transition:width .5s cubic-bezier(.4,0,.2,1);}
.ovr-counts{display:flex;gap:14px;}
.ovr-ci{display:flex;align-items:center;gap:5px;font-size:11.5px;color:rgba(255,255,255,.6);}
.ovr-dot{width:7px;height:7px;border-radius:50%;}

/* TAB BAR */
.tab-bar{background:var(--surface);border-left:1px solid var(--border);border-right:1px solid var(--border);border-bottom:1px solid var(--border);display:flex;align-items:stretch;gap:0;position:sticky;top:0;z-index:30;}
.tab{display:flex;align-items:center;gap:10px;padding:14px 22px;cursor:pointer;border-bottom:3px solid transparent;transition:all .16s;flex:1;user-select:none;position:relative;}
.tab:hover{background:var(--s2);}
.tab.active{border-bottom-color:var(--accent);}
.tab.active.t-l1{border-bottom-color:var(--teal);}
.tab.active.t-l2{border-bottom-color:var(--accent);}
.tab.active.t-l3{border-bottom-color:var(--purple);}
.tab-ico{width:28px;height:28px;border-radius:7px;display:grid;place-items:center;font-family:var(--fh);font-size:10.5px;font-weight:800;color:#fff;flex-shrink:0;}
.ico-l1{background:linear-gradient(135deg,#0b8c78,#0fd4b0);}
.ico-l2{background:linear-gradient(135deg,#2f4de0,#6d88f8);}
.ico-l3{background:linear-gradient(135deg,#7c3aed,#a78bfa);}
.ico-done{background:linear-gradient(135deg,#1a8f5c,#2ecc95);}
.tab-info{flex:1;}
.tab-nm{font-family:var(--fh);font-size:13px;font-weight:700;color:var(--text);}
.tab.locked-tab .tab-nm{color:var(--muted);}
.tab-sub{font-size:11px;color:var(--muted);margin-top:1px;}
.tab-pct{font-family:var(--fh);font-size:13px;font-weight:800;}
.tab-lock-ico{color:var(--muted);opacity:.5;}
.tab-lock-ico svg{width:14px;height:14px;}
.tab-mini-bar{position:absolute;bottom:0;left:0;right:0;height:3px;border-radius:0;transition:all .4s;}

/* TAB CONTENT */
.tab-content{background:var(--surface);border:1px solid var(--border);border-top:none;min-height:400px;}
.tab-pane{display:none;animation:tabSlide .22s ease both;}
.tab-pane.active{display:block;}

/* LEVEL HEADER inside pane */
.pane-head{padding:16px 22px;background:var(--s2);border-bottom:1px solid var(--border);display:flex;align-items:center;gap:14px;}
.ph-badge{width:34px;height:34px;border-radius:9px;display:grid;place-items:center;font-family:var(--fh);font-size:11px;font-weight:800;color:#fff;flex-shrink:0;}
.ph-title{font-family:var(--fh);font-size:15px;font-weight:800;color:var(--text);}
.ph-sub{font-size:12px;color:var(--m2);margin-top:2px;}
.ph-right{margin-left:auto;display:flex;align-items:center;gap:12px;}
.ph-stat{display:flex;align-items:center;gap:5px;}
.ph-stat-val{font-family:var(--fh);font-size:15px;font-weight:800;}
.ph-stat-lbl{font-size:11.5px;color:var(--muted);}
.ph-pct-bdg{font-family:var(--fh);font-size:13px;font-weight:800;padding:5px 14px;border-radius:20px;}
.ph-bar-wrap{width:100px;}
.ph-bar-track{height:5px;background:var(--s3);border-radius:10px;overflow:hidden;}
.ph-bar-fill{height:100%;border-radius:10px;transition:width .4s cubic-bezier(.4,0,.2,1);}
.ph-status{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:600;padding:4px 11px;border-radius:20px;}

/* TRANSFER BANNER */
.transfer-banner{display:none;align-items:center;gap:12px;padding:12px 22px;background:linear-gradient(90deg,rgba(124,58,237,.08),rgba(124,58,237,.02));border-bottom:1px solid var(--purp-br);}
.transfer-banner.show{display:flex;animation:fadeUp .25s ease both;}
.tb-ring{width:32px;height:32px;border-radius:50%;background:var(--purple);display:grid;place-items:center;flex-shrink:0;animation:transferGlow 1.2s ease 3;}
.tb-ring svg{width:14px;height:14px;stroke:#fff;}
.tb-text{font-size:13px;font-weight:600;color:var(--purple);}
.tb-sub{font-size:11.5px;color:var(--m2);margin-top:1px;}
.tb-btn{margin-left:auto;display:inline-flex;align-items:center;gap:6px;padding:7px 16px;border-radius:var(--rs);background:var(--purple);color:#fff;font-family:var(--fb);font-size:12.5px;font-weight:700;border:none;cursor:pointer;transition:all .15s;white-space:nowrap;}
.tb-btn:hover{background:#6930d4;transform:translateY(-1px);}
.tb-btn svg{width:13px;height:13px;}

/* LOCKED OVERLAY */
.locked-pane{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:60px 32px;gap:14px;text-align:center;}
.lock-ico{width:56px;height:56px;border-radius:50%;background:var(--s3);border:2px solid var(--border);display:grid;place-items:center;}
.lock-ico svg{width:22px;height:22px;color:var(--muted);}
.lock-title{font-family:var(--fh);font-size:17px;font-weight:700;color:var(--muted);}
.lock-sub{font-size:13px;color:var(--muted);max-width:320px;line-height:1.6;}
.lock-prereq{display:flex;align-items:center;gap:8px;padding:10px 16px;background:var(--s2);border:1px solid var(--border);border-radius:var(--r);font-size:13px;color:var(--m2);font-weight:500;}
.lock-prereq svg{width:14px;height:14px;color:var(--muted);flex-shrink:0;}

/* CHECKLIST ITEMS */
.cl-item{display:flex;align-items:flex-start;gap:0;padding:14px 22px;border-bottom:1px solid var(--border);transition:background .12s;position:relative;}
.cl-item:last-child{border-bottom:none;}
.cl-item:hover{background:var(--s2);}
.cl-item.st-done{background:rgba(26,143,92,.02);}
.cl-item.st-nr{opacity:.65;}

/* check column */
.cl-chk-col{width:40px;display:flex;justify-content:center;padding-top:2px;flex-shrink:0;}
.cl-circle{width:22px;height:22px;border-radius:50%;border:2px solid var(--border);display:grid;place-items:center;cursor:pointer;transition:all .18s;background:var(--surface);}
.cl-circle:hover{border-color:var(--accent);background:var(--asoft);}
.cl-circle.done{border-color:var(--ok);background:var(--ok);animation:checkPop .26s ease both;}
.cl-circle.done svg{display:block;stroke:#fff;}
.cl-circle.nr{border-color:var(--muted);background:var(--s3);cursor:default;}
.cl-circle svg{width:11px;height:11px;display:none;}
.cl-circle.done svg,.cl-circle.nr-x svg{display:block;}

/* main */
.cl-main{flex:1;padding-right:12px;}
.cl-ttl{font-size:13.5px;font-weight:600;color:var(--text);line-height:1.35;display:flex;align-items:flex-start;gap:7px;flex-wrap:wrap;}
.cl-ttl.done-t{color:var(--m2);}
.cl-ttl.nr-t{color:var(--muted);font-style:italic;}
.cl-strike{display:inline;position:relative;}
.cl-strike::after{content:'';position:absolute;top:50%;left:0;height:1.5px;background:currentColor;opacity:.4;width:0;transition:width .3s ease .1s;}
.st-done .cl-strike::after{width:100%;}
.cl-desc{font-size:12px;color:var(--m2);margin-top:3px;line-height:1.55;}
.cl-meta{display:flex;align-items:center;gap:10px;margin-top:7px;flex-wrap:wrap;}
.meta-chip{display:flex;align-items:center;gap:4px;font-size:11.5px;color:var(--m2);}
.meta-chip svg{width:11px;height:11px;flex-shrink:0;}
.meta-chip.mc-ok{color:var(--ok);font-weight:500;}
.meta-chip.mc-nr{color:var(--muted);font-style:italic;}
.meta-chip.mc-action{color:var(--accent);font-weight:500;}

/* status pill */
.st-pill{display:inline-flex;align-items:center;gap:3px;font-size:10.5px;font-weight:700;padding:2px 7px;border-radius:20px;white-space:nowrap;}
.sp-done{background:var(--ok-bg);color:var(--ok);}
.sp-pend{background:var(--warn-bg);color:var(--warn);}
.sp-nr{background:var(--s3);color:var(--m2);}

/* actions */
.cl-acts{display:flex;flex-direction:column;gap:5px;flex-shrink:0;align-items:flex-end;}
.abtn{display:inline-flex;align-items:center;gap:5px;padding:5px 11px;border-radius:var(--rs);font-family:var(--fb);font-size:11.5px;font-weight:600;cursor:pointer;border:none;transition:all .14s;white-space:nowrap;}
.abtn svg{width:12px;height:12px;}
.abtn-transform{background:var(--asoft);color:var(--accent);border:1px solid var(--aglow);}
.abtn-transform:hover{background:var(--aglow);}
.abtn-transform.done{background:var(--ok-bg);color:var(--ok);border-color:var(--ok-br);cursor:default;}
.abtn-nr{background:var(--s2);color:var(--m2);border:1px solid var(--border);}
.abtn-nr:hover{background:var(--s3);}
.abtn-nr.marked{background:var(--s3);color:var(--muted);cursor:default;}
.abtn-undo{background:transparent;color:var(--muted);border:1px solid var(--border);font-size:11px;padding:4px 9px;}
.abtn-undo:hover{color:var(--danger);border-color:var(--danger);}
.abtn-transfer{background:var(--purp-bg);color:var(--purple);border:1px solid var(--purp-br);font-weight:700;}
.abtn-transfer:hover{background:rgba(124,58,237,.14);}

/* FOOTER */
.cl-footer{padding:13px 22px;background:var(--s2);border-top:2px solid var(--border);display:flex;align-items:center;gap:14px;}
.ft-stat{display:flex;align-items:center;gap:5px;font-size:12.5px;}
.ft-dot{width:8px;height:8px;border-radius:50%;}
.ft-val{font-weight:700;color:var(--text);}
.ft-lbl{color:var(--m2);}
.ft-div{width:1px;height:16px;background:var(--border);}
.ft-overall{margin-left:auto;display:flex;align-items:center;gap:8px;}
.ft-ovr-lbl{font-size:12px;color:var(--m2);}
.ft-ovr-val{font-family:var(--fh);font-size:18px;font-weight:800;color:var(--accent);}

/* MODAL */
.mo{position:fixed;inset:0;background:rgba(20,25,46,.42);z-index:100;display:none;align-items:center;justify-content:center;animation:fadeIn .17s ease;}
.mo.show{display:flex;}
.mo-box{background:var(--surface);border-radius:14px;box-shadow:var(--shm);width:420px;max-width:calc(100vw - 32px);overflow:hidden;animation:pop .22s ease both;}
.mo-head{padding:18px 22px;border-bottom:1px solid var(--border);display:flex;align-items:flex-start;justify-content:space-between;gap:10px;}
.mo-title{font-family:var(--fh);font-size:15px;font-weight:800;color:var(--text);}
.mo-sub{font-size:12px;color:var(--m2);margin-top:3px;}
.mo-close{width:26px;height:26px;border-radius:5px;border:1px solid var(--border);background:transparent;cursor:pointer;display:grid;place-items:center;color:var(--muted);transition:all .12s;}
.mo-close:hover{background:var(--s2);color:var(--text);}
.mo-close svg{width:13px;height:13px;}
.mo-body{padding:18px 22px;display:flex;flex-direction:column;gap:14px;}
.mo-ref{background:var(--s2);border:1px solid var(--border);border-radius:var(--rs);padding:10px 13px;}
.mo-ref-l{font-size:10.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin-bottom:3px;}
.mo-ref-v{font-size:13.5px;font-weight:600;color:var(--text);}
.fg{display:flex;flex-direction:column;gap:5px;}
.fl{font-size:12.5px;font-weight:600;color:var(--m2);}
.fl .req{color:var(--danger);margin-left:2px;}
.fi{width:100%;border:1.5px solid var(--border);border-radius:var(--rs);padding:9px 12px;font-family:var(--fb);font-size:13.5px;color:var(--text);outline:none;transition:border-color .14s,box-shadow .14s;}
.fi:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--asoft);}
.fi::placeholder{color:var(--muted);}
.fi.err{border-color:var(--danger);}
.mo-foot{padding:13px 22px;border-top:1px solid var(--border);display:flex;justify-content:flex-end;gap:8px;}
.mbtn{display:inline-flex;align-items:center;gap:6px;padding:8px 18px;border-radius:var(--rs);font-family:var(--fb);font-size:13.5px;font-weight:600;cursor:pointer;border:none;transition:all .14s;}
.mbtn svg{width:13px;height:13px;}
.mbtn-ghost{background:transparent;color:var(--m2);border:1.5px solid var(--border);}
.mbtn-ghost:hover{background:var(--s2);}
.mbtn-ok{background:var(--accent);color:#fff;}
.mbtn-ok:hover{background:var(--a2);}
.mbtn-nr{background:var(--m2);color:#fff;}
.mbtn-nr:hover{background:#555e7a;}
.mbtn-transfer{background:var(--purple);color:#fff;}
.mbtn-transfer:hover{background:#6930d4;}

/* NR reasons */
.nr-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px;}
.nr-opt{padding:8px 11px;border-radius:var(--rs);border:1.5px solid var(--border);font-size:12px;font-weight:500;cursor:pointer;transition:all .13s;background:var(--surface);color:var(--ts);}
.nr-opt:hover{border-color:var(--m2);}
.nr-opt.sel{background:var(--s3);border-color:var(--m2);font-weight:600;color:var(--text);}

/* TRANSFER MODAL level options */
.trf-opts{display:flex;flex-direction:column;gap:8px;}
.trf-opt{display:flex;align-items:center;gap:12px;padding:13px 14px;border:1.5px solid var(--border);border-radius:var(--r);cursor:pointer;transition:all .15s;background:var(--surface);}
.trf-opt:hover{border-color:var(--accent);background:var(--asoft);}
.trf-opt.sel{border-color:var(--purple);background:var(--purp-bg);}
.trf-opt.disabled{opacity:.45;cursor:not-allowed;pointer-events:none;}
.trf-ico{width:36px;height:36px;border-radius:9px;display:grid;place-items:center;font-family:var(--fh);font-size:11px;font-weight:800;color:#fff;flex-shrink:0;}
.trf-nm{font-size:13px;font-weight:700;color:var(--text);}
.trf-sub{font-size:11.5px;color:var(--m2);}
.trf-chk{width:18px;height:18px;border-radius:50%;border:1.5px solid var(--border);margin-left:auto;flex-shrink:0;display:grid;place-items:center;transition:all .14s;}
.trf-opt.sel .trf-chk{border-color:var(--purple);background:var(--purple);}
.trf-chk-dot{width:7px;height:7px;border-radius:50%;background:#fff;display:none;}
.trf-opt.sel .trf-chk-dot{display:block;}

/* TOAST */
.toast{position:fixed;bottom:22px;right:22px;background:var(--text);color:#fff;padding:12px 18px;border-radius:var(--r);display:flex;align-items:center;gap:9px;font-size:13.5px;font-weight:500;box-shadow:var(--shm);z-index:200;animation:pop .28s ease both;}
.toast svg{width:15px;height:15px;}
.toast.h{display:none;}
</style>
</head>
<body>

<div class="wrap">

<!-- Ticket strip -->
<div class="tkt-strip">
  <span class="tkt-id">TKT-2841</span>
  <span class="tkt-ttl">Dell Latitude 5540 — Battery not charging beyond 42%, overheating during video calls</span>
  <div style="display:flex;gap:6px;">
    <span class="bdg b-ip">⏳ In Progress</span>
    <span class="bdg b-hi">🔴 High</span>
  </div>
</div>

<!-- Overall bar -->
<div class="ovr-bar">
  <div class="ovr-left">
    <div class="ovr-lbl">Resolution Checklist</div>
    <div class="ovr-sub">Track all support levels</div>
  </div>
  <div class="ovr-pct" id="ovr-pct">0%</div>
  <div class="ovr-mid">
    <div class="ovr-track"><div class="ovr-fill" id="ovr-fill" style="width:0%;"></div></div>
    <div class="ovr-counts">
      <div class="ovr-ci"><div class="ovr-dot" style="background:#4ade80;"></div><span id="cnt-done">0 Done</span></div>
      <div class="ovr-ci"><div class="ovr-dot" style="background:#fbbf24;"></div><span id="cnt-pend">0 Pending</span></div>
      <div class="ovr-ci"><div class="ovr-dot" style="background:rgba(255,255,255,.3);"></div><span id="cnt-nr">0 N/A</span></div>
    </div>
  </div>
</div>

<!-- Tab bar -->
<div class="tab-bar" id="tab-bar">
  <div class="tab t-l1 active" id="tab-l1" onclick="switchTab('l1')">
    <div class="tab-ico ico-l1" id="tico-l1">L1</div>
    <div class="tab-info">
      <div class="tab-nm">L1 — Technical Support</div>
      <div class="tab-sub">Initial diagnosis &amp; triage</div>
    </div>
    <span class="tab-pct" id="tpct-l1" style="color:var(--teal);">0%</span>
    <div class="tab-mini-bar" id="tmbar-l1" style="background:var(--teal);width:0%;"></div>
  </div>
  <div class="tab t-l2 locked-tab" id="tab-l2" onclick="switchTab('l2')">
    <div class="tab-ico ico-l2" id="tico-l2">L2</div>
    <div class="tab-info">
      <div class="tab-nm">L2 — Advanced Technical</div>
      <div class="tab-sub">Deep diagnostics &amp; vendor coordination</div>
    </div>
    <div class="tab-lock-ico" id="tlock-l2"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg></div>
    <span class="tab-pct" id="tpct-l2" style="color:var(--muted);display:none;">0%</span>
    <div class="tab-mini-bar" id="tmbar-l2" style="background:var(--accent);width:0%;"></div>
  </div>
  <div class="tab t-l3 locked-tab" id="tab-l3" onclick="switchTab('l3')">
    <div class="tab-ico ico-l3" id="tico-l3">L3</div>
    <div class="tab-info">
      <div class="tab-nm">L3 — Engineering Escalation</div>
      <div class="tab-sub">OEM escalation &amp; resolution sign-off</div>
    </div>
    <div class="tab-lock-ico" id="tlock-l3"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg></div>
    <span class="tab-pct" id="tpct-l3" style="color:var(--muted);display:none;">0%</span>
    <div class="tab-mini-bar" id="tmbar-l3" style="background:var(--purple);width:0%;"></div>
  </div>
</div>

<!-- Tab content -->
<div class="tab-content" id="tab-content">

  <!-- L1 PANE -->
  <div class="tab-pane active" id="pane-l1">
    <div class="pane-head">
      <div class="ph-badge ico-l1" id="phbadge-l1">L1</div>
      <div>
        <div class="ph-title">L1 — Technical Support</div>
        <div class="ph-sub">Initial diagnosis, remote triage and basic resolution</div>
      </div>
      <div class="ph-right">
        <div class="ph-bar-wrap">
          <div class="ph-bar-track"><div class="ph-bar-fill" id="phbar-l1" style="width:0%;background:var(--teal);"></div></div>
        </div>
        <span class="ph-pct-bdg" id="phpct-l1" style="background:var(--teal-bg);color:var(--teal);border:1px solid rgba(11,140,120,.22);">0%</span>
        <div class="ph-status" id="phst-l1" style="background:var(--teal-bg);color:var(--teal);border:1px solid rgba(11,140,120,.22);"><span style="width:6px;height:6px;border-radius:50%;background:var(--teal);animation:pulse 1.6s infinite;display:inline-block;"></span>Active</div>
      </div>
    </div>
    <div class="transfer-banner" id="tbanner-l1">
      <div class="tb-ring"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg></div>
      <div><div class="tb-text">L1 Complete!</div><div class="tb-sub">All checkpoints done — transfer to L2 Advanced Technical Support</div></div>
      <button class="tb-btn" onclick="openTransferModal('l1')">Transfer to L2 / L3 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg></button>
    </div>
    <div id="items-l1"></div>
    <div class="cl-footer" id="foot-l1">
      <div class="ft-stat"><div class="ft-dot" style="background:var(--ok);"></div><span class="ft-val" id="fdone-l1">0</span><span class="ft-lbl">&nbsp;Done</span></div>
      <div class="ft-div"></div>
      <div class="ft-stat"><div class="ft-dot" style="background:#fbbf24;"></div><span class="ft-val" id="fpend-l1">0</span><span class="ft-lbl">&nbsp;Pending</span></div>
      <div class="ft-div"></div>
      <div class="ft-stat"><div class="ft-dot" style="background:var(--muted);"></div><span class="ft-val" id="fnr-l1">0</span><span class="ft-lbl">&nbsp;N/A</span></div>
      <div class="ft-overall">
        <span class="ft-ovr-lbl">L1 Completion</span>
        <span class="ft-ovr-val" id="fovr-l1" style="color:var(--teal);">0%</span>
      </div>
    </div>
  </div>

  <!-- L2 PANE -->
  <div class="tab-pane" id="pane-l2">
    <div class="pane-head">
      <div class="ph-badge ico-l2" id="phbadge-l2">L2</div>
      <div>
        <div class="ph-title">L2 — Advanced Technical Support</div>
        <div class="ph-sub">Deep diagnostics, on-site fix and vendor coordination</div>
      </div>
      <div class="ph-right">
        <div class="ph-bar-wrap">
          <div class="ph-bar-track"><div class="ph-bar-fill" id="phbar-l2" style="width:0%;background:var(--accent);"></div></div>
        </div>
        <span class="ph-pct-bdg" id="phpct-l2" style="background:var(--asoft);color:var(--accent);border:1px solid var(--aglow);">0%</span>
        <div class="ph-status" id="phst-l2" style="background:var(--asoft);color:var(--accent);border:1px solid var(--aglow);"><span style="width:6px;height:6px;border-radius:50%;background:var(--accent);display:inline-block;"></span>Unlocked</div>
      </div>
    </div>
    <div class="transfer-banner" id="tbanner-l2">
      <div class="tb-ring"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg></div>
      <div><div class="tb-text">L2 Complete!</div><div class="tb-sub">All checkpoints done — transfer to L3 Engineering Escalation</div></div>
      <button class="tb-btn" onclick="openTransferModal('l2')">Transfer to L3 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg></button>
    </div>
    <div id="items-l2">
      <div class="locked-pane" id="lock-l2">
        <div class="lock-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg></div>
        <div class="lock-title">L2 is Locked</div>
        <div class="lock-sub">Complete all L1 Technical Support checkpoints and transfer to unlock L2.</div>
        <div class="lock-prereq"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>Prerequisite: L1 — Technical Support must be 100% complete</div>
      </div>
    </div>
    <div class="cl-footer" id="foot-l2" style="display:none;">
      <div class="ft-stat"><div class="ft-dot" style="background:var(--ok);"></div><span class="ft-val" id="fdone-l2">0</span><span class="ft-lbl">&nbsp;Done</span></div>
      <div class="ft-div"></div>
      <div class="ft-stat"><div class="ft-dot" style="background:#fbbf24;"></div><span class="ft-val" id="fpend-l2">0</span><span class="ft-lbl">&nbsp;Pending</span></div>
      <div class="ft-div"></div>
      <div class="ft-stat"><div class="ft-dot" style="background:var(--muted);"></div><span class="ft-val" id="fnr-l2">0</span><span class="ft-lbl">&nbsp;N/A</span></div>
      <div class="ft-overall">
        <span class="ft-ovr-lbl">L2 Completion</span>
        <span class="ft-ovr-val" id="fovr-l2" style="color:var(--accent);">0%</span>
      </div>
    </div>
  </div>

  <!-- L3 PANE -->
  <div class="tab-pane" id="pane-l3">
    <div class="pane-head">
      <div class="ph-badge ico-l3" id="phbadge-l3">L3</div>
      <div>
        <div class="ph-title">L3 — Engineering Escalation</div>
        <div class="ph-sub">OEM escalation, warranty claim and customer sign-off</div>
      </div>
      <div class="ph-right">
        <div class="ph-bar-wrap">
          <div class="ph-bar-track"><div class="ph-bar-fill" id="phbar-l3" style="width:0%;background:var(--purple);"></div></div>
        </div>
        <span class="ph-pct-bdg" id="phpct-l3" style="background:var(--purp-bg);color:var(--purple);border:1px solid var(--purp-br);">0%</span>
        <div class="ph-status" id="phst-l3" style="background:var(--purp-bg);color:var(--purple);border:1px solid var(--purp-br);"><span style="width:6px;height:6px;border-radius:50%;background:var(--purple);display:inline-block;"></span>Unlocked</div>
      </div>
    </div>
    <div class="transfer-banner" id="tbanner-l3" style="background:linear-gradient(90deg,rgba(26,143,92,.08),rgba(26,143,92,.02));border-color:var(--ok-br);">
      <div class="tb-ring" style="background:var(--ok);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg></div>
      <div><div class="tb-text" style="color:var(--ok);">All L3 Checkpoints Complete!</div><div class="tb-sub">100% resolution achieved — ready to close the ticket</div></div>
      <button class="tb-btn" style="background:var(--ok);" onclick="showToast('🎉 Ticket marked as Resolved!')">Close Ticket <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg></button>
    </div>
    <div id="items-l3">
      <div class="locked-pane" id="lock-l3">
        <div class="lock-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg></div>
        <div class="lock-title">L3 is Locked</div>
        <div class="lock-sub">Complete all L2 Advanced Technical checkpoints and transfer to unlock L3.</div>
        <div class="lock-prereq"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>Prerequisite: L2 — Advanced Technical Support must be 100% complete</div>
      </div>
    </div>
    <div class="cl-footer" id="foot-l3" style="display:none;">
      <div class="ft-stat"><div class="ft-dot" style="background:var(--ok);"></div><span class="ft-val" id="fdone-l3">0</span><span class="ft-lbl">&nbsp;Done</span></div>
      <div class="ft-div"></div>
      <div class="ft-stat"><div class="ft-dot" style="background:#fbbf24;"></div><span class="ft-val" id="fpend-l3">0</span><span class="ft-lbl">&nbsp;Pending</span></div>
      <div class="ft-div"></div>
      <div class="ft-stat"><div class="ft-dot" style="background:var(--muted);"></div><span class="ft-val" id="fnr-l3">0</span><span class="ft-lbl">&nbsp;N/A</span></div>
      <div class="ft-overall">
        <span class="ft-ovr-lbl">L3 Completion</span>
        <span class="ft-ovr-val" id="fovr-l3" style="color:var(--purple);">0%</span>
      </div>
    </div>
  </div>

</div><!-- /tab-content -->
</div><!-- /wrap -->

<!-- TRANSFORM MODAL (action only) -->
<div class="mo" id="mo-transform">
  <div class="mo-box">
    <div class="mo-head">
      <div>
        <div class="mo-title">Transform Checkpoint</div>
        <div class="mo-sub">Log the action performed to complete this checkpoint</div>
      </div>
      <button class="mo-close" onclick="closeMo('mo-transform')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
    </div>
    <div class="mo-body">
      <div class="mo-ref"><div class="mo-ref-l">Checkpoint</div><div class="mo-ref-v" id="tm-name">—</div></div>
      <div class="fg">
        <label class="fl">Action Performed <span class="req">*</span></label>
        <input class="fi" id="tm-action" type="text" placeholder="e.g. Ran Dell SupportAssist — battery cell 3 confirmed failed"/>
      </div>
    </div>
    <div class="mo-foot">
      <button class="mbtn mbtn-ghost" onclick="closeMo('mo-transform')">Cancel</button>
      <button class="mbtn mbtn-ok" onclick="confirmTransform()">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
        Mark Complete
      </button>
    </div>
  </div>
</div>

<!-- NOT REQUIRED MODAL -->
<div class="mo" id="mo-nr">
  <div class="mo-box">
    <div class="mo-head">
      <div>
        <div class="mo-title">Mark as Not Required</div>
        <div class="mo-sub">This checkpoint will be skipped and marked N/A</div>
      </div>
      <button class="mo-close" onclick="closeMo('mo-nr')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
    </div>
    <div class="mo-body">
      <div class="mo-ref"><div class="mo-ref-l">Checkpoint</div><div class="mo-ref-v" id="nr-name">—</div></div>
      <div class="fg">
        <label class="fl">Reason</label>
        <div class="nr-grid">
          <div class="nr-opt" onclick="selReason(this)">Not applicable to this ticket</div>
          <div class="nr-opt" onclick="selReason(this)">Already completed externally</div>
          <div class="nr-opt" onclick="selReason(this)">Covered by another checkpoint</div>
          <div class="nr-opt" onclick="selReason(this)">Customer waived requirement</div>
          <div class="nr-opt" onclick="selReason(this)">Out of scope for this issue</div>
          <div class="nr-opt" onclick="selReason(this)">Other</div>
        </div>
      </div>
    </div>
    <div class="mo-foot">
      <button class="mbtn mbtn-ghost" onclick="closeMo('mo-nr')">Cancel</button>
      <button class="mbtn mbtn-nr" onclick="confirmNR()">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        Mark Not Required
      </button>
    </div>
  </div>
</div>

<!-- TRANSFER MODAL -->
<div class="mo" id="mo-transfer">
  <div class="mo-box">
    <div class="mo-head">
      <div>
        <div class="mo-title" id="trf-title">Transfer to Next Level</div>
        <div class="mo-sub" id="trf-sub">Select the support level to transfer this ticket to</div>
      </div>
      <button class="mo-close" onclick="closeMo('mo-transfer')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
    </div>
    <div class="mo-body">
      <div class="trf-opts" id="trf-opts">
        <!-- filled by JS -->
      </div>
    </div>
    <div class="mo-foot">
      <button class="mbtn mbtn-ghost" onclick="closeMo('mo-transfer')">Cancel</button>
      <button class="mbtn mbtn-transfer" onclick="confirmTransfer()">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
        Confirm Transfer
      </button>
    </div>
  </div>
</div>

<!-- Toast -->
<div class="toast h" id="toast">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="color:#4ade80;"><polyline points="20 6 9 17 4 12"/></svg>
  <span id="toast-msg">Done</span>
</div>

<script>
/* ═══ DATA ═══ */
const LEVELS = {
  l1:{label:'L1 — Technical Support',items:[
    {id:'l1-1',title:'Verify ticket details and reproduce the issue',desc:'Confirm reported issue with customer — battery not charging, thermal readings'},
    {id:'l1-2',title:'Check device warranty status and support contract',desc:'Confirm AST-00412 is within warranty — Dell ProSupport, expires Jan 2027'},
    {id:'l1-3',title:'Run remote diagnostics and collect system logs',desc:'Execute Dell SupportAssist and collect battery health report and event logs'},
    {id:'l1-4',title:'Attempt remote fix — update firmware and drivers',desc:'Push BIOS update, battery firmware and thermal management driver'},
    {id:'l1-5',title:'Document findings and prepare escalation notes',desc:'Log all findings in ticket, assign SLA priority and prepare L2 handover notes'},
  ]},
  l2:{label:'L2 — Advanced Technical Support',items:[
    {id:'l2-1',title:'Review L1 diagnostics report and replicate findings',desc:'Validate SupportAssist output — battery cell 3 failure confirmed on-site'},
    {id:'l2-2',title:'Perform on-site hardware inspection',desc:'Physical inspection of battery, thermal paste, fan module condition'},
    {id:'l2-3',title:'Coordinate loaner device for business continuity',desc:'Provision AST-00489 HP EliteBook from IT helpdesk Floor 1'},
    {id:'l2-4',title:'Raise OEM vendor support case — Dell ProSupport',desc:'Open Dell ProSupport case for on-site battery replacement, contract DELLPS-9823-HYD'},
    {id:'l2-5',title:'Schedule and supervise vendor technician visit',desc:'Dell technician on-site visit coordination and battery replacement supervision'},
  ]},
  l3:{label:'L3 — Engineering Escalation',items:[
    {id:'l3-1',title:'Validate hardware replacement and run post-fix diagnostics',desc:'Confirm new battery charges to 100%, verify thermal performance under load'},
    {id:'l3-2',title:'Update asset record with new hardware details',desc:'Log new battery SN, replacement date and updated warranty terms in asset registry'},
    {id:'l3-3',title:'Customer acceptance testing and sign-off',desc:'Karthik Reddy to validate fix under normal workload including video calls'},
    {id:'l3-4',title:'Close OEM vendor case and update SLA records',desc:'Close Dell ProSupport DS-78234, update SLA compliance report'},
    {id:'l3-5',title:'Send resolution summary and close ticket',desc:'Email resolution summary to customer, update ticket status to Resolved'},
  ]}
};

const STATE = {};  // id -> 'done'|'nr'
const META = {};   // id -> {by,at,action}|{by,at,reason}
const UNLOCKED = {l1:true,l2:false,l3:false};
const ACTIVE_TAB = {v:'l1'};

let pendTfmId=null, pendNRId=null, pendTrfFrom=null, selRsn=null, selTrfTarget=null;

function now(){
  const d=new Date();
  return d.toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'})+', '+d.toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'});
}

// seed demo data
(function(){
  STATE['l1-1']='done'; META['l1-1']={by:'Suresh Babu',at:'11 May 2025, 11:15 AM',action:'Reproduced — battery stops at 42%. Confirmed with Karthik Reddy.'};
  STATE['l1-2']='done'; META['l1-2']={by:'Suresh Babu',at:'11 May 2025, 11:28 AM',action:'Warranty valid till Jan 2027. Dell ProSupport contract active.'};
})();

/* ═══ TABS ═══ */
function switchTab(lvl){
  document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));
  document.querySelectorAll('.tab-pane').forEach(p=>p.classList.remove('active'));
  document.getElementById('tab-'+lvl).classList.add('active');
  document.getElementById('pane-'+lvl).classList.add('active');
  ACTIVE_TAB.v = lvl;
}

/* ═══ RENDER ═══ */
function renderLevel(lvl){
  const locked = !UNLOCKED[lvl];
  const container = document.getElementById('items-'+lvl);
  if(locked){
    if(!container.querySelector('.locked-pane')){
      const src = document.getElementById('lock-'+lvl);
      if(src) container.innerHTML = src.outerHTML;
    }
    return;
  }
  // wipe any lock overlay before rendering items
  container.innerHTML = '';

  const items = LEVELS[lvl].items;
  container.innerHTML = items.map(item=>{
    const st = STATE[item.id]||'pending';
    const m = META[item.id]||{};
    const isDone = st==='done', isNR = st==='nr';
    let itemCls='cl-item'; if(isDone)itemCls+=' st-done'; if(isNR)itemCls+=' st-nr';
    let circleCls='cl-circle'; if(isDone)circleCls+=' done'; if(isNR)circleCls+=' nr';
    let ttlCls='cl-ttl'; if(isDone)ttlCls+=' done-t'; if(isNR)ttlCls+=' nr-t';
    const pill = isDone?'<span class="st-pill sp-done">✓ Done</span>':isNR?'<span class="st-pill sp-nr">— N/A</span>':'<span class="st-pill sp-pend">⏳ Pending</span>';
    let metaHtml='';
    if(isDone&&m.by) metaHtml=`<div class="cl-meta"><div class="meta-chip mc-ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>${m.by}</div><div class="meta-chip"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>${m.at}</div><div class="meta-chip mc-action"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg>${m.action.length>55?m.action.slice(0,55)+'…':m.action}</div></div>`;
    else if(isNR&&m.reason) metaHtml=`<div class="cl-meta"><div class="meta-chip"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>${m.by}</div><div class="meta-chip"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>${m.at}</div><div class="meta-chip mc-nr">${m.reason}</div></div>`;

    let acts='';
    if(isDone){
      acts=`<div class="cl-acts"><button class="abtn" style="background:var(--ok-bg);color:var(--ok);border:1px solid var(--ok-br);cursor:default;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>Completed</button><button class="abtn abtn-undo" onclick="undoItem('${item.id}','${lvl}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/></svg>Undo</button></div>`;
    } else if(isNR){
      acts=`<div class="cl-acts"><button class="abtn abtn-nr marked"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>Not Required</button><button class="abtn abtn-undo" onclick="undoItem('${item.id}','${lvl}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/></svg>Restore</button></div>`;
    } else {
      acts=`<div class="cl-acts"><button class="abtn abtn-nr" onclick="openNR('${item.id}','${item.title}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>Not Required</button><button class="abtn abtn-transfer" onclick="openTransferModal('${lvl}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>Transfer</button></div>`;
    }

    return `<div class="${itemCls}" id="item-${item.id}">
      <div class="cl-chk-col"><div class="${circleCls}" onclick="clickCircle('${item.id}','${item.title}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg></div></div>
      <div class="cl-main"><div class="${ttlCls}"><span class="cl-strike">${item.title}</span>${pill}</div><div class="cl-desc">${item.desc}</div>${metaHtml}</div>
      ${acts}
    </div>`;
  }).join('');

  updateLevelUI(lvl);
  document.getElementById('foot-'+lvl).style.display='flex';
}

/* ═══ LEVEL UI UPDATE ═══ */
function updateLevelUI(lvl){
  const items=LEVELS[lvl].items;
  const done=items.filter(i=>STATE[i.id]==='done').length;
  const nr=items.filter(i=>STATE[i.id]==='nr').length;
  const eff=items.length-nr;
  const pct=eff>0?Math.round(done/eff*100):0;
  const allDone=(done+nr===items.length&&done>0)||(nr===items.length&&items.length>0);

  // pane header
  document.getElementById('phbar-'+lvl).style.width=pct+'%';
  document.getElementById('phpct-'+lvl).textContent=pct+'%';

  // tab mini bar
  document.getElementById('tmbar-'+lvl).style.width=pct+'%';
  document.getElementById('tpct-'+lvl).textContent=pct+'%';

  // footer
  const pend=items.filter(i=>!STATE[i.id]).length;
  document.getElementById('fdone-'+lvl).textContent=done;
  document.getElementById('fpend-'+lvl).textContent=pend;
  document.getElementById('fnr-'+lvl).textContent=nr;
  document.getElementById('fovr-'+lvl).textContent=pct+'%';

  // transfer banner
  if(allDone) document.getElementById('tbanner-'+lvl).classList.add('show');
  else document.getElementById('tbanner-'+lvl).classList.remove('show');

  // tab icon done
  const tico=document.getElementById('tico-'+lvl);
  if(allDone){ tico.className='tab-ico ico-done'; tico.textContent='✓'; }
  else{ const cls={l1:'tab-ico ico-l1',l2:'tab-ico ico-l2',l3:'tab-ico ico-l3'}[lvl]; tico.className=cls; tico.textContent=lvl.toUpperCase(); }

  // pane status
  const pst=document.getElementById('phst-'+lvl);
  if(allDone){
    const c=lvl==='l1'?'var(--ok)':lvl==='l2'?'var(--accent)':'var(--purple)';
    const cbg=lvl==='l1'?'var(--ok-bg)':lvl==='l2'?'var(--asoft)':'var(--purp-bg)';
    const cbr=lvl==='l1'?'var(--ok-br)':lvl==='l2'?'var(--aglow)':'var(--purp-br)';
    pst.style.cssText=`background:${cbg};color:${c};border:1px solid ${cbr};display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:600;padding:4px 11px;border-radius:20px;`;
    pst.innerHTML='<span style="width:6px;height:6px;border-radius:50%;background:'+c+';display:inline-block;"></span>Complete';
  }
}

/* ═══ OVERALL UPDATE ═══ */
function updateOverall(){
  const all=[...LEVELS.l1.items,...LEVELS.l2.items,...LEVELS.l3.items];
  const unlocked=all.filter(i=>UNLOCKED[i.id.split('-')[0]]);
  const done=all.filter(i=>STATE[i.id]==='done').length;
  const nr=all.filter(i=>STATE[i.id]==='nr').length;
  const locked=all.filter(i=>!UNLOCKED[i.id.split('-')[0]]).length;
  const eff=all.length-nr-locked;
  const pct=eff>0?Math.round(done/eff*100):0;
  const pend=unlocked.filter(i=>!STATE[i.id]).length;
  document.getElementById('ovr-pct').textContent=pct+'%';
  document.getElementById('ovr-fill').style.width=pct+'%';
  document.getElementById('cnt-done').textContent=done+' Done';
  document.getElementById('cnt-pend').textContent=pend+' Pending';
  document.getElementById('cnt-nr').textContent=nr+' N/A';
}

/* ═══ ACTIONS ═══ */
function clickCircle(id,title){
  if(STATE[id]==='done'||STATE[id]==='nr')return;
  openTransform(id,title);
}

function openTransform(id,title){
  pendTfmId=id;
  document.getElementById('tm-name').textContent=title;
  document.getElementById('tm-action').value='';
  document.getElementById('tm-action').classList.remove('err');
  document.getElementById('mo-transform').classList.add('show');
  setTimeout(()=>document.getElementById('tm-action').focus(),120);
}

function confirmTransform(){
  const action=document.getElementById('tm-action').value.trim();
  if(!action){document.getElementById('tm-action').classList.add('err');setTimeout(()=>document.getElementById('tm-action').classList.remove('err'),1200);return;}
  STATE[pendTfmId]='done';
  META[pendTfmId]={by:'Suresh Babu',at:now(),action};
  closeMo('mo-transform');
  const lvl=pendTfmId.split('-')[0];
  renderLevel(lvl);
  updateLevelUI(lvl);
  updateOverall();
  showToast('Checkpoint marked complete ✓');
}

function openNR(id,title){
  pendNRId=id; selRsn=null;
  document.getElementById('nr-name').textContent=title;
  document.querySelectorAll('.nr-opt').forEach(b=>b.classList.remove('sel'));
  document.getElementById('mo-nr').classList.add('show');
}

function selReason(el){
  document.querySelectorAll('.nr-opt').forEach(b=>b.classList.remove('sel'));
  el.classList.add('sel'); selRsn=el.textContent;
}

function confirmNR(){
  const reason=selRsn||'Not applicable';
  STATE[pendNRId]='nr';
  META[pendNRId]={by:'Suresh Babu',at:now(),reason};
  closeMo('mo-nr');
  const lvl=pendNRId.split('-')[0];
  renderLevel(lvl);
  updateLevelUI(lvl);
  updateOverall();
  showToast('Checkpoint marked as Not Required');
}

function undoItem(id,lvl){
  delete STATE[id]; delete META[id];
  renderLevel(lvl);
  updateLevelUI(lvl);
  updateOverall();
}

/* ═══ TRANSFER ═══ */
function openTransferModal(fromLvl){
  pendTrfFrom=fromLvl; selTrfTarget=null;
  const targets=fromLvl==='l1'?[{id:'l2',nm:'L2 — Advanced Technical Support',sub:'Deep diagnostics, on-site fix & vendor coordination',bg:'linear-gradient(135deg,#2f4de0,#6d88f8)',locked:false},{id:'l3',nm:'L3 — Engineering Escalation',sub:'OEM escalation, warranty claim & customer sign-off',bg:'linear-gradient(135deg,#7c3aed,#a78bfa)',locked:!UNLOCKED.l2}]:[{id:'l3',nm:'L3 — Engineering Escalation',sub:'OEM escalation, warranty claim & customer sign-off',bg:'linear-gradient(135deg,#7c3aed,#a78bfa)',locked:false}];
  document.getElementById('trf-title').textContent='Transfer from '+fromLvl.toUpperCase();
  document.getElementById('trf-sub').textContent='Select the support level to escalate this ticket to';
  document.getElementById('trf-opts').innerHTML=targets.map(t=>`
    <div class="trf-opt${t.locked?' disabled':''}" id="trf-opt-${t.id}" onclick="${t.locked?'':'selTrfOpt(this,\''+t.id+'\')'}" >
      <div class="trf-ico" style="background:${t.bg};">${t.id.toUpperCase()}</div>
      <div><div class="trf-nm">${t.nm}</div><div class="trf-sub">${t.sub}${t.locked?' (Requires L2 completion)':''}</div></div>
      <div class="trf-chk"><div class="trf-chk-dot"></div></div>
    </div>`).join('');
  document.getElementById('mo-transfer').classList.add('show');
}

function selTrfOpt(el,id){
  document.querySelectorAll('.trf-opt').forEach(o=>o.classList.remove('sel'));
  el.classList.add('sel'); selTrfTarget=id;
}

function confirmTransfer(){
  if(!selTrfTarget){showToast('Please select a target level');return;}
  UNLOCKED[selTrfTarget]=true;
  closeMo('mo-transfer');
  // unlock tab
  const tabEl=document.getElementById('tab-'+selTrfTarget);
  tabEl.classList.remove('locked-tab');
  document.getElementById('tlock-'+selTrfTarget).style.display='none';
  document.getElementById('tpct-'+selTrfTarget).style.display='block';
  renderLevel(selTrfTarget);
  updateOverall();
  switchTab(selTrfTarget);
  showToast('Transferred to '+selTrfTarget.toUpperCase()+' — '+LEVELS[selTrfTarget].label);
}

function closeMo(id){document.getElementById(id).classList.remove('show');}
document.querySelectorAll('.mo').forEach(o=>o.addEventListener('click',e=>{if(e.target===o)o.classList.remove('show');}));

function showToast(msg){
  const t=document.getElementById('toast');
  document.getElementById('toast-msg').textContent=msg;
  t.classList.remove('h');
  clearTimeout(t._t);
  t._t=setTimeout(()=>t.classList.add('h'),3200);
}

/* ═══ INIT ═══ */
renderLevel('l1');
updateOverall();
</script>
</body>
</html>