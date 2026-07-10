<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<title>New Ticket — AssetIQ Agent Portal</title>
<link href="https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap" rel="stylesheet"/>
<style>
/* ═══════════════════════ TOKENS ═══════════════════════ */
:root{
  --bg:#f1f4fa;--surface:#fff;--surface-2:#f6f8fd;--surface-3:#edf0f9;
  --border:#e2e7f3;--border-2:#d4daf0;
  --accent:#2f4de0;--accent-2:#2240cc;--accent-soft:rgba(47,77,224,.07);--accent-glow:rgba(47,77,224,.15);
  --warn:#b87800;--warn-bg:rgba(224,160,0,.09);
  --danger:#c42b2b;--danger-bg:rgba(196,43,43,.08);
  --success:#1a8f5c;--success-bg:rgba(26,143,92,.09);
  --purple:#7c3aed;--purple-bg:rgba(124,58,237,.08);
  --teal:#0b8c78;--teal-bg:rgba(11,140,120,.08);
  --orange:#c25e00;--orange-bg:rgba(194,94,0,.09);
  --muted:#97a2bf;--muted-2:#68748f;
  --text:#141928;--text-soft:#3c4464;
  --font-h:'Syne',sans-serif;--font-b:'DM Sans',sans-serif;
  --r:10px;--r-sm:6px;--r-lg:14px;
  --shadow:0 1px 3px rgba(20,25,40,.07),0 4px 14px rgba(20,25,40,.04);
  --shadow-md:0 4px 20px rgba(20,25,40,.10);
}
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
body{font-family:var(--font-b);background:var(--bg);color:var(--text);font-size:14px;line-height:1.6;min-height:100vh;}
::-webkit-scrollbar{width:5px;height:5px;}
::-webkit-scrollbar-track{background:transparent;}
::-webkit-scrollbar-thumb{background:var(--border-2);border-radius:10px;}
@keyframes fadeUp{from{opacity:0;transform:translateY(8px);}to{opacity:1;transform:translateY(0);}}
@keyframes fadeIn{from{opacity:0;}to{opacity:1;}}
@keyframes shake{0%,100%{transform:translateX(0);}20%,60%{transform:translateX(-4px);}40%,80%{transform:translateX(4px);}}
.au{animation:fadeUp .3s ease both;}

/* ─── SHELL ─── */
.shell{display:flex;min-height:100vh;}

/* Sidebar */
.sidebar{width:220px;flex-shrink:0;background:var(--surface);border-right:1px solid var(--border);display:flex;flex-direction:column;position:sticky;top:0;height:100vh;overflow-y:auto;}
.sb-logo{padding:18px 16px 14px;border-bottom:1px solid var(--border);display:flex;align-items:center;gap:10px;}
.sb-logo-mark{width:30px;height:30px;border-radius:8px;background:var(--accent);display:grid;place-items:center;font-family:var(--font-h);font-weight:800;font-size:13px;color:#fff;}
.sb-logo-name{font-family:var(--font-h);font-weight:700;font-size:15px;color:var(--text);letter-spacing:-.2px;}
.sb-logo-tag{font-size:9px;color:var(--muted);font-weight:500;letter-spacing:.04em;}
.sb-nav{padding:12px 8px;flex:1;}
.sb-section{font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);padding:9px 8px 4px;}
.sb-item{display:flex;align-items:center;gap:9px;padding:8px 10px;border-radius:var(--r-sm);color:var(--muted-2);cursor:pointer;font-size:13px;font-weight:400;transition:all .13s;margin-bottom:1px;border:none;background:transparent;width:100%;text-align:left;}
.sb-item svg{width:15px;height:15px;flex-shrink:0;}
.sb-item:hover{background:var(--surface-2);color:var(--text);}
.sb-item.active{background:var(--accent-soft);color:var(--accent);font-weight:500;}
.sb-badge{margin-left:auto;background:var(--accent);color:#fff;font-size:10px;font-weight:700;padding:1px 7px;border-radius:20px;}
.sb-badge.red{background:var(--danger);}
.sb-footer{padding:10px 8px;border-top:1px solid var(--border);}
.sb-agent-row{display:flex;align-items:center;gap:9px;padding:8px 10px;border-radius:var(--r-sm);cursor:pointer;}
.sb-agent-row:hover{background:var(--surface-2);}
.sb-av{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-size:11px;font-weight:700;color:#fff;flex-shrink:0;background:linear-gradient(135deg,#2f4de0,#6d88f8);}
.sb-agent-name{font-size:13px;font-weight:600;color:var(--text);}
.sb-agent-role{font-size:11px;color:var(--muted);}
.online-dot{width:8px;height:8px;border-radius:50%;background:#22c55e;border:2px solid var(--surface);margin-left:auto;}

/* Main */
.main{flex:1;display:flex;flex-direction:column;min-height:100vh;}

/* Topbar */
.topbar{height:54px;background:var(--surface);border-bottom:1px solid var(--border);display:flex;align-items:center;padding:0 24px;gap:12px;position:sticky;top:0;z-index:20;box-shadow:0 1px 4px rgba(20,25,40,.04);}
.breadcrumb{display:flex;align-items:center;gap:6px;font-size:13px;color:var(--muted-2);}
.breadcrumb a{color:var(--muted-2);text-decoration:none;cursor:pointer;}
.breadcrumb a:hover{color:var(--accent);}
.breadcrumb .sep{opacity:.4;}
.breadcrumb .cur{color:var(--text);font-weight:600;}
.topbar-right{margin-left:auto;display:flex;align-items:center;gap:8px;}
.user-chip{display:flex;align-items:center;gap:7px;padding:4px 10px 4px 5px;background:var(--surface-2);border:1px solid var(--border);border-radius:20px;}
.user-chip-av{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-size:10px;font-weight:700;color:#fff;background:linear-gradient(135deg,#2f4de0,#6d88f8);}
.user-chip-name{font-size:13px;font-weight:500;color:var(--text);}

/* Content */
.content{flex:1;padding:24px;display:grid;grid-template-columns:1fr 308px;gap:20px;align-items:start;max-width:1180px;margin:0 auto;width:100%;}

/* ─── BUTTONS ─── */
.btn{display:inline-flex;align-items:center;gap:7px;padding:8px 18px;border-radius:var(--r-sm);font-family:var(--font-b);font-size:13.5px;font-weight:500;cursor:pointer;border:none;transition:all .15s;}
.btn svg{width:14px;height:14px;flex-shrink:0;}
.btn-primary{background:var(--accent);color:#fff;}
.btn-primary:hover{background:var(--accent-2);}
.btn-ghost{background:transparent;color:var(--text-soft);border:1px solid var(--border);}
.btn-ghost:hover{background:var(--surface-2);color:var(--text);}
.btn-sm{padding:5px 13px;font-size:12.5px;}
.btn-full{width:100%;justify-content:center;}
.btn-lg{padding:11px 28px;font-size:15px;font-weight:600;}

/* ─── FORM ELEMENTS ─── */
.form-group{display:flex;flex-direction:column;gap:5px;}
.form-label{font-size:12.5px;font-weight:600;color:var(--muted-2);letter-spacing:.01em;}
.form-label .req{color:var(--danger);margin-left:2px;}
.form-label .opt{font-size:11px;font-weight:400;color:var(--muted);margin-left:4px;}

.form-input{width:100%;background:var(--surface);border:1.5px solid var(--border);border-radius:var(--r-sm);padding:10px 13px;font-family:var(--font-b);font-size:13.5px;color:var(--text);outline:none;transition:border-color .15s,box-shadow .15s;}
.form-input:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft);}
.form-input::placeholder{color:var(--muted);}
.form-input.error{border-color:var(--danger);animation:shake .35s ease;}

.select-wrap{position:relative;}
.select-wrap::after{content:'';position:absolute;right:12px;top:50%;transform:translateY(-50%);width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:5px solid var(--muted);pointer-events:none;}
.select-input{width:100%;background:var(--surface);border:1.5px solid var(--border);border-radius:var(--r-sm);padding:10px 34px 10px 13px;font-family:var(--font-b);font-size:13.5px;color:var(--text);appearance:none;cursor:pointer;outline:none;transition:border-color .15s,box-shadow .15s;}
.select-input:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft);}
.select-input.error{border-color:var(--danger);}
.select-input option{color:var(--text);}
.select-input option[value=""]{color:var(--muted);}

.textarea-input{width:100%;background:var(--surface);border:1.5px solid var(--border);border-radius:var(--r-sm);padding:10px 13px;font-family:var(--font-b);font-size:13.5px;color:var(--text);resize:vertical;outline:none;min-height:90px;transition:border-color .15s,box-shadow .15s;line-height:1.6;}
.textarea-input:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft);}
.textarea-input::placeholder{color:var(--muted);}

.form-hint{font-size:11.5px;color:var(--muted);margin-top:3px;}
.form-error{font-size:11.5px;color:var(--danger);margin-top:3px;display:none;}
.form-error.show{display:block;}

/* ─── CUSTOMER LINK FIELD ─── */
.customer-field{position:relative;}
.customer-search-input{padding-right:80px;}
.customer-clear{position:absolute;right:10px;top:50%;transform:translateY(-50%);display:none;align-items:center;gap:5px;}
.customer-clear.show{display:flex;}
.customer-dropdown{position:absolute;top:calc(100% + 4px);left:0;right:0;background:var(--surface);border:1.5px solid var(--border);border-radius:var(--r);box-shadow:var(--shadow-md);z-index:100;overflow:hidden;display:none;}
.customer-dropdown.open{display:block;animation:fadeIn .15s ease;}
.cd-item{display:flex;align-items:center;gap:10px;padding:10px 13px;cursor:pointer;transition:background .12s;border-bottom:1px solid var(--border);}
.cd-item:last-child{border-bottom:none;}
.cd-item:hover{background:var(--surface-2);}
.cd-av{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-size:11px;font-weight:700;color:#fff;flex-shrink:0;}
.cd-name{font-size:13px;font-weight:600;color:var(--text);}
.cd-company{font-size:11.5px;color:var(--muted);}
.cd-badge{margin-left:auto;font-size:11px;font-weight:600;padding:2px 8px;border-radius:20px;}

.customer-selected-card{display:none;background:var(--accent-soft);border:1.5px solid var(--accent-glow);border-radius:var(--r-sm);padding:11px 13px;}
.customer-selected-card.show{display:flex;align-items:center;gap:10px;}
.csc-info{flex:1;}
.csc-name{font-size:13.5px;font-weight:600;color:var(--text);}
.csc-meta{font-size:12px;color:var(--muted-2);margin-top:1px;}
.csc-link{font-size:12px;color:var(--accent);text-decoration:none;font-weight:500;}
.csc-link:hover{text-decoration:underline;}
.csc-change{font-size:12px;color:var(--muted-2);cursor:pointer;padding:4px 8px;border-radius:4px;border:1px solid var(--border);background:var(--surface);}
.csc-change:hover{color:var(--accent);}

/* ─── ACTIVE SUBSCRIPTION FIELD ─── */
.sub-placeholder{display:flex;align-items:center;gap:8px;padding:11px 13px;background:var(--surface-3);border:1.5px dashed var(--border-2);border-radius:var(--r-sm);font-size:13px;color:var(--muted);cursor:default;}
.sub-placeholder svg{width:15px;height:15px;flex-shrink:0;}

.sub-item{display:flex;align-items:center;gap:10px;padding:9px 12px;}
.sub-item-icon{width:30px;height:30px;border-radius:7px;display:grid;place-items:center;flex-shrink:0;}
.sub-item-icon svg{width:14px;height:14px;}
.sub-item-name{font-size:13px;font-weight:600;color:var(--text);}
.sub-item-meta{font-size:11.5px;color:var(--muted);margin-top:1px;}
.sub-item-exp{margin-left:auto;font-size:11.5px;font-weight:600;white-space:nowrap;}
.exp-ok{color:var(--success);}
.exp-warn{color:var(--warn);}
.exp-dead{color:var(--danger);}

/* ─── SECTION CARDS ─── */
.form-section{background:var(--surface);border:1px solid var(--border);border-radius:var(--r);box-shadow:var(--shadow);overflow:hidden;animation:fadeUp .3s ease both;}
.section-head{padding:13px 20px;border-bottom:1px solid var(--border);display:flex;align-items:center;gap:10px;background:var(--surface-2);}
.section-icon{width:30px;height:30px;border-radius:7px;display:grid;place-items:center;flex-shrink:0;}
.section-icon svg{width:14px;height:14px;}
.section-title{font-family:var(--font-h);font-size:13px;font-weight:700;color:var(--text);}
.section-desc{font-size:12px;color:var(--muted-2);margin-left:auto;}
.section-body{padding:20px;display:flex;flex-direction:column;gap:16px;}

/* ─── PRIORITY SELECTOR ─── */
.priority-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;}
.priority-opt{padding:9px 8px;border-radius:var(--r-sm);border:1.5px solid var(--border);text-align:center;font-size:12.5px;font-weight:600;cursor:pointer;transition:all .15s;display:flex;flex-direction:column;align-items:center;gap:4px;}
.priority-opt .p-emoji{font-size:16px;}
.priority-opt:hover{border-color:var(--accent);}
.priority-opt.po-low{color:var(--success);}
.priority-opt.po-medium{color:var(--warn);}
.priority-opt.po-high{color:var(--danger);}
.priority-opt.po-critical{color:#8b0000;}
.priority-opt.sel.po-low{background:var(--success-bg);border-color:var(--success);}
.priority-opt.sel.po-medium{background:var(--warn-bg);border-color:#e0a000;}
.priority-opt.sel.po-high{background:var(--danger-bg);border-color:var(--danger);}
.priority-opt.sel.po-critical{background:rgba(139,0,0,.08);border-color:#8b0000;}

/* ─── OEM SECTION ─── */
.oem-toggle{display:flex;align-items:center;gap:10px;padding:12px 14px;background:var(--orange-bg);border:1.5px solid rgba(194,94,0,.2);border-radius:var(--r-sm);cursor:pointer;transition:all .15s;user-select:none;}
.oem-toggle:hover{background:rgba(194,94,0,.13);}
.oem-toggle-icon{width:32px;height:32px;border-radius:8px;background:rgba(194,94,0,.15);display:grid;place-items:center;color:var(--orange);flex-shrink:0;}
.oem-toggle-icon svg{width:15px;height:15px;}
.oem-toggle-label{font-size:13.5px;font-weight:600;color:var(--orange);}
.oem-toggle-sub{font-size:12px;color:var(--muted-2);margin-top:1px;}
.oem-toggle-arrow{margin-left:auto;color:var(--orange);transition:transform .2s;}
.oem-toggle-arrow.open{transform:rotate(90deg);}
.oem-toggle-arrow svg{width:16px;height:16px;}

.oem-body{display:none;margin-top:0;border:1.5px solid rgba(194,94,0,.18);border-top:none;border-radius:0 0 var(--r-sm) var(--r-sm);padding:18px;background:rgba(255,248,240,.6);flex-direction:column;gap:14px;}
.oem-body.open{display:flex;}

.oem-vendor-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;}
.oem-vendor-opt{display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 8px;border:1.5px solid var(--border);border-radius:var(--r-sm);cursor:pointer;transition:all .15s;background:var(--surface);}
.oem-vendor-opt:hover{border-color:var(--accent);}
.oem-vendor-opt.sel{border-color:var(--accent);background:var(--accent-soft);}
.oem-vendor-logo{width:36px;height:36px;border-radius:8px;display:grid;place-items:center;font-size:11px;font-weight:800;color:#fff;letter-spacing:-.5px;}
.oem-vendor-name{font-size:12px;font-weight:600;color:var(--text);text-align:center;}
.oem-vendor-type{font-size:10.5px;color:var(--muted);}

.oem-status-grid{display:grid;grid-template-columns:1fr 1fr;gap:7px;}
.oem-status-opt{padding:9px 12px;border-radius:var(--r-sm);border:1.5px solid var(--border);font-size:12.5px;font-weight:500;cursor:pointer;transition:all .15s;background:var(--surface);}
.oem-status-opt:hover{border-color:var(--accent);}
.oem-status-opt.sel{background:var(--accent-soft);border-color:var(--accent);color:var(--accent);font-weight:600;}

/* ─── ATTACH ZONE ─── */
.attach-zone{border:2px dashed var(--border-2);border-radius:var(--r-sm);padding:20px;text-align:center;cursor:pointer;transition:all .15s;background:var(--surface-2);}
.attach-zone:hover{border-color:var(--accent);background:var(--accent-soft);}
.attach-zone svg{width:24px;height:24px;color:var(--muted);margin-bottom:6px;}
.attach-zone-label{font-size:13px;font-weight:500;color:var(--muted-2);}
.attach-zone-sub{font-size:11.5px;color:var(--muted);margin-top:2px;}

.attached-files{display:flex;flex-direction:column;gap:6px;margin-top:10px;}
.attached-file{display:flex;align-items:center;gap:9px;padding:8px 12px;background:var(--surface);border:1px solid var(--border);border-radius:var(--r-sm);}
.af-icon{width:28px;height:28px;border-radius:6px;display:grid;place-items:center;font-size:9.5px;font-weight:700;flex-shrink:0;}
.af-pdf{background:var(--danger-bg);color:var(--danger);}
.af-img{background:var(--accent-soft);color:var(--accent);}
.af-name{font-size:12.5px;font-weight:500;color:var(--text);flex:1;}
.af-size{font-size:11px;color:var(--muted);}
.af-remove{background:none;border:none;cursor:pointer;color:var(--muted);padding:2px;}
.af-remove:hover{color:var(--danger);}
.af-remove svg{width:13px;height:13px;}

/* ─── RIGHT SIDEBAR ─── */
.right-sidebar{display:flex;flex-direction:column;gap:14px;position:sticky;top:80px;}

.side-card{background:var(--surface);border:1px solid var(--border);border-radius:var(--r);box-shadow:var(--shadow);overflow:hidden;animation:fadeUp .3s ease both;}
.side-head{padding:11px 16px;border-bottom:1px solid var(--border);font-family:var(--font-h);font-size:11.5px;font-weight:700;color:var(--muted-2);letter-spacing:.06em;text-transform:uppercase;background:var(--surface-2);}
.side-body{padding:14px 16px;}

.side-field{margin-bottom:13px;}
.side-field:last-child{margin-bottom:0;}
.side-label{font-size:11px;font-weight:600;color:var(--muted);letter-spacing:.04em;text-transform:uppercase;margin-bottom:5px;}

/* Dept color pills */
.dept-pills{display:flex;flex-direction:column;gap:5px;}
.dept-pill{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:var(--r-sm);border:1.5px solid var(--border);cursor:pointer;transition:all .13s;font-size:12.5px;font-weight:500;color:var(--text-soft);}
.dept-pill:hover{border-color:var(--accent);background:var(--accent-soft);}
.dept-pill.sel{border-color:var(--accent);background:var(--accent-soft);color:var(--accent);font-weight:600;}
.dept-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0;}

/* SLA preview */
.sla-row{display:flex;align-items:center;justify-content:space-between;padding:8px 10px;background:var(--surface-2);border-radius:var(--r-sm);margin-bottom:7px;font-size:12.5px;}
.sla-row:last-child{margin-bottom:0;}
.sla-level{font-weight:600;color:var(--text-soft);}
.sla-time{font-weight:700;color:var(--accent);}

/* Submission card */
.submit-card{background:var(--surface);border:1px solid var(--border);border-radius:var(--r);padding:20px;box-shadow:var(--shadow-md);animation:fadeUp .32s .1s ease both;}
.submit-info{display:flex;flex-direction:column;gap:6px;margin-bottom:16px;}
.submit-info-row{display:flex;align-items:center;justify-content:space-between;font-size:12.5px;}
.submit-info-label{color:var(--muted-2);}
.submit-info-val{font-weight:600;color:var(--text);}

/* ─── BADGE ─── */
.badge{display:inline-flex;align-items:center;gap:4px;padding:2px 9px;border-radius:20px;font-size:11.5px;font-weight:600;}
.b-active{background:var(--success-bg);color:var(--success);}
.b-warn{background:var(--warn-bg);color:var(--warn);}
.b-danger{background:var(--danger-bg);color:var(--danger);}

/* ─── TOAST ─── */
.toast{position:fixed;bottom:24px;right:24px;background:var(--text);color:#fff;padding:13px 20px;border-radius:var(--r);font-size:13.5px;font-weight:500;display:flex;align-items:center;gap:10px;box-shadow:var(--shadow-md);z-index:999;animation:fadeUp .3s ease both;}
.toast svg{width:16px;height:16px;color:#22c55e;}
.toast.hidden{display:none;}

/* ─── SUCCESS SCREEN ─── */
.success-screen{display:none;flex-direction:column;align-items:center;justify-content:center;padding:60px 32px;text-align:center;gap:16px;}
.success-screen.show{display:flex;}
.success-icon{width:64px;height:64px;border-radius:50%;background:var(--success-bg);border:2px solid rgba(26,143,92,.2);display:grid;place-items:center;}
.success-icon svg{width:28px;height:28px;color:var(--success);}
.success-title{font-family:var(--font-h);font-size:22px;font-weight:700;color:var(--text);}
.success-sub{font-size:14px;color:var(--muted-2);}
.success-id{font-family:var(--font-h);font-size:28px;font-weight:800;color:var(--accent);letter-spacing:-.5px;}

/* ─── TWO COL GRID ─── */
.two-col{display:grid;grid-template-columns:1fr 1fr;gap:14px;}
.three-col{display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;}
</style>
</head>
<body>
<div class="shell">

<!-- ─── SIDEBAR ─── -->
<aside class="sidebar">
  <div class="sb-logo">
    <div class="sb-logo-mark">A</div>
    <div><div class="sb-logo-name">AssetIQ</div><div class="sb-logo-tag">AGENT PORTAL</div></div>
  </div>
  <nav class="sb-nav">
    <div class="sb-section">Workspace</div>
    <button class="sb-item">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
      Dashboard
    </button>
    <button class="sb-item active">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
      Tickets <span class="sb-badge">47</span>
    </button>
    <button class="sb-item">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>
      Customers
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
      Vendor / OEM Cases <span class="sb-badge red">3</span>
    </button>
    <button class="sb-item">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
      Reports
    </button>
  </nav>
  <div class="sb-footer">
    <div class="sb-agent-row">
      <div class="sb-av">SB</div>
      <div><div class="sb-agent-name">Suresh Babu</div><div class="sb-agent-role">Senior Technician</div></div>
      <div class="online-dot"></div>
    </div>
  </div>
</aside>

<!-- ─── MAIN ─── -->
<div class="main">

  <!-- Topbar -->
  <div class="topbar">
    <div class="breadcrumb">
      <a href="#">Dashboard</a><span class="sep">›</span>
      <a href="#">Tickets</a><span class="sep">›</span>
      <span class="cur">New Ticket</span>
    </div>
    <div class="topbar-right">
      <button class="btn btn-ghost btn-sm" onclick="history.back()">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>
        Back to Queue
      </button>
      <div class="user-chip">
        <div class="user-chip-av">SB</div>
        <span class="user-chip-name">Suresh Babu</span>
      </div>
    </div>
  </div>

  <!-- Content -->
  <div class="content">

    <!-- ══ FORM COLUMN ══ -->
    <div id="form-wrap" style="display:flex;flex-direction:column;gap:16px;">

      <!-- 1. Basic Info -->
      <div class="form-section au" style="animation-delay:.04s">
        <div class="section-head">
          <div class="section-icon" style="background:var(--accent-soft);color:var(--accent);">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
          </div>
          <span class="section-title">Ticket Information</span>
          <span class="section-desc">Step 1 of 4</span>
        </div>
        <div class="section-body">

          <!-- Subject -->
          <div class="form-group">
            <label class="form-label">Subject <span class="req">*</span></label>
            <input class="form-input" id="f-subject" type="text" placeholder="Brief summary of the issue — be specific (e.g. Dell Latitude battery not charging)"/>
            <span class="form-error" id="e-subject">Subject is required.</span>
          </div>

          <!-- Description -->
          <div class="form-group">
            <label class="form-label">Description <span class="req">*</span></label>
            <textarea class="textarea-input" id="f-desc" placeholder="Describe the issue in detail — what happened, when it started, what was tried, error messages seen…" style="min-height:110px;"></textarea>
            <span class="form-error" id="e-desc">Description is required.</span>
          </div>

          <!-- Date -->
          <div class="two-col">
            <div class="form-group">
              <label class="form-label">Date Reported <span class="req">*</span></label>
              <input class="form-input" id="f-date" type="date"/>
            </div>
            <div class="form-group">
              <label class="form-label">Time Reported <span class="opt">(optional)</span></label>
              <input class="form-input" id="f-time" type="time"/>
            </div>
          </div>

        </div>
      </div>

      <!-- 2. Customer -->
      <div class="form-section au" style="animation-delay:.08s">
        <div class="section-head">
          <div class="section-icon" style="background:var(--teal-bg);color:var(--teal);">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>
          </div>
          <span class="section-title">Customer</span>
          <span class="section-desc">Step 2 of 4</span>
        </div>
        <div class="section-body">

          <!-- Customer search -->
          <div class="form-group">
            <label class="form-label">Customer <span class="req">*</span></label>
            <div class="customer-field" style="position:relative;">
              <input class="form-input customer-search-input" id="f-customer-search" type="text" placeholder="Search by name, company, or email…" oninput="searchCustomer(this.value)" onfocus="showDropdown()" autocomplete="off"/>
              <div class="customer-clear" id="customer-clear-btn">
                <span id="customer-selected-name" style="font-size:12px;color:var(--accent);font-weight:600;"></span>
                <button style="background:none;border:none;cursor:pointer;color:var(--muted);font-size:11px;padding:2px 6px;border-radius:4px;border:1px solid var(--border);" onclick="clearCustomer()">✕ Clear</button>
              </div>
              <div class="customer-dropdown" id="customer-dropdown">
                <!-- populated by JS -->
              </div>
            </div>
            <span class="form-error" id="e-customer">Please select a customer.</span>

            <!-- Selected card -->
            <div class="customer-selected-card" id="customer-selected-card">
              <div class="cd-av" id="csc-av" style="background:linear-gradient(135deg,#2f4de0,#6d88f8);width:36px;height:36px;border-radius:50%;flex-shrink:0;display:grid;place-items:center;font-size:12px;font-weight:700;color:#fff;">KR</div>
              <div class="csc-info">
                <div class="csc-name" id="csc-name">Karthik Reddy</div>
                <div class="csc-meta" id="csc-meta">Infosys Ltd · karthik@infosys.com</div>
                <a class="csc-link" id="csc-link" href="#" onclick="return false;">↗ View Customer Profile</a>
              </div>
              <button class="csc-change" onclick="clearCustomer()">Change</button>
            </div>
          </div>

          <!-- Contact person -->
          <div class="form-group" id="contact-group" style="display:none;">
            <label class="form-label">Contact Person <span class="opt">(if different from account holder)</span></label>
            <input class="form-input" id="f-contact" type="text" placeholder="Name of person reporting the issue"/>
          </div>

          <!-- Active subscription -->
          <div class="form-group" id="subscription-group" style="display:none;">
            <label class="form-label">Active Subscription / Asset <span class="req">*</span></label>
            <div id="sub-placeholder-wrap">
              <div class="sub-placeholder">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2"/></svg>
                Select a customer first to see their active subscriptions and assets
              </div>
            </div>
            <div class="select-wrap" id="sub-select-wrap" style="display:none;">
              <select class="select-input" id="f-subscription">
                <option value="">— Select a product or subscription —</option>
              </select>
            </div>
            <div id="sub-preview" style="margin-top:8px;display:none;"></div>
            <span class="form-error" id="e-subscription">Please select a subscription or asset.</span>
          </div>

        </div>
      </div>

      <!-- 3. Classification -->
      <div class="form-section au" style="animation-delay:.12s">
        <div class="section-head">
          <div class="section-icon" style="background:var(--purple-bg);color:var(--purple);">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          </div>
          <span class="section-title">Classification & Priority</span>
          <span class="section-desc">Step 3 of 4</span>
        </div>
        <div class="section-body">

          <!-- Department -->
          <div class="form-group">
            <label class="form-label">Department <span class="req">*</span></label>
            <div class="dept-pills" id="dept-pills">
              <div class="dept-pill" data-dept="Technical" onclick="selectDept(this)"><div class="dept-dot" style="background:#2f4de0;"></div>Technical Support</div>
              <div class="dept-pill" data-dept="Accounts" onclick="selectDept(this)"><div class="dept-dot" style="background:#0b8c78;"></div>Accounts Team &amp; Billing</div>
              <div class="dept-pill" data-dept="Sales" onclick="selectDept(this)"><div class="dept-dot" style="background:#7c3aed;"></div>Sales</div>
              <div class="dept-pill" data-dept="Demo" onclick="selectDept(this)"><div class="dept-dot" style="background:#b87800;"></div>Demo</div>
              <div class="dept-pill" data-dept="Licence" onclick="selectDept(this)"><div class="dept-dot" style="background:#c25e00;"></div>Licence Activation</div>
              <div class="dept-pill" data-dept="Other" onclick="selectDept(this)"><div class="dept-dot" style="background:#97a2bf;"></div>Other</div>
            </div>
            <span class="form-error" id="e-dept">Please select a department.</span>
          </div>

          <!-- Category -->
          <div class="two-col">
            <div class="form-group">
              <label class="form-label">Issue Category <span class="req">*</span></label>
              <div class="select-wrap">
                <select class="select-input" id="f-category" onchange="updateCategory()">
                  <option value="">— Select category —</option>
                  <option>Hardware Fault</option>
                  <option>Software / License Issue</option>
                  <option>SaaS / Subscription Access</option>
                  <option>Network / Connectivity</option>
                  <option>Performance / Slowness</option>
                  <option>Configuration Support</option>
                  <option>Billing / Invoice Query</option>
                  <option>Renewal Request</option>
                  <option>Warranty Claim</option>
                  <option>OEM / Vendor Escalation</option>
                  <option>Other</option>
                </select>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Channel <span class="req">*</span></label>
              <div class="select-wrap">
                <select class="select-input" id="f-channel">
                  <option value="">— How was it raised? —</option>
                  <option>Customer Portal</option>
                  <option>Phone Call</option>
                  <option>Email</option>
                  <option>WhatsApp</option>
                  <option>Walk-in</option>
                  <option>Agent Created</option>
                </select>
              </div>
            </div>
          </div>

          <!-- Priority -->
          <div class="form-group">
            <label class="form-label">Priority <span class="req">*</span></label>
            <div class="priority-grid">
              <div class="priority-opt po-low" onclick="selectPriority(this)"><span class="p-emoji">🟢</span><span>Low</span></div>
              <div class="priority-opt po-medium sel" onclick="selectPriority(this)"><span class="p-emoji">🟡</span><span>Medium</span></div>
              <div class="priority-opt po-high" onclick="selectPriority(this)"><span class="p-emoji">🔴</span><span>High</span></div>
              <div class="priority-opt po-critical" onclick="selectPriority(this)"><span class="p-emoji">🚨</span><span>Critical</span></div>
            </div>
          </div>

          <!-- Assign to -->
          <div class="two-col">
            <div class="form-group">
              <label class="form-label">Assign To</label>
              <div class="select-wrap">
                <select class="select-input" id="f-assignee">
                  <option value="">— Assign to agent —</option>
                  <option selected>Suresh Babu (me)</option>
                  <option>Ananya Sharma</option>
                  <option>Ravi Menon</option>
                  <option>Deepak Nair</option>
                  <option>Kavitha Iyer</option>
                </select>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Due Date <span class="opt">(override SLA)</span></label>
              <input class="form-input" id="f-due" type="date"/>
            </div>
          </div>

        </div>
      </div>

      <!-- 4. OEM Escalation -->
      <div class="form-section au" style="animation-delay:.16s">
        <div class="section-head">
          <div class="section-icon" style="background:var(--orange-bg);color:var(--orange);">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18.36 6.64a9 9 0 11-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>
          </div>
          <span class="section-title">OEM / Vendor Escalation</span>
          <span class="section-desc">Step 4 of 4</span>
        </div>
        <div class="section-body" style="gap:12px;">

          <!-- Toggle -->
          <div class="oem-toggle" id="oem-toggle" onclick="toggleOEM()">
            <div class="oem-toggle-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18.36 6.64a9 9 0 11-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>
            </div>
            <div>
              <div class="oem-toggle-label">This ticket requires OEM / Vendor escalation</div>
              <div class="oem-toggle-sub">Raise a case with Dell, Cisco, Microsoft, Fortinet, HP, or other vendors</div>
            </div>
            <div class="oem-toggle-arrow" id="oem-arrow">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
            </div>
          </div>

          <!-- OEM Form body -->
          <div class="oem-body" id="oem-body">

            <!-- Vendor selection -->
            <div class="form-group">
              <label class="form-label">OEM / Vendor <span class="req">*</span></label>
              <div class="oem-vendor-grid" id="oem-vendor-grid">
                <div class="oem-vendor-opt sel" onclick="selectVendor(this)">
                  <div class="oem-vendor-logo" style="background:#0076CE;">DELL</div>
                  <div class="oem-vendor-name">Dell Technologies</div>
                  <div class="oem-vendor-type">ProSupport</div>
                </div>
                <div class="oem-vendor-opt" onclick="selectVendor(this)">
                  <div class="oem-vendor-logo" style="background:#049FD9;">CSCO</div>
                  <div class="oem-vendor-name">Cisco Systems</div>
                  <div class="oem-vendor-type">SmartNet</div>
                </div>
                <div class="oem-vendor-opt" onclick="selectVendor(this)">
                  <div class="oem-vendor-logo" style="background:#00A4EF;">MSFT</div>
                  <div class="oem-vendor-name">Microsoft</div>
                  <div class="oem-vendor-type">Partner Support</div>
                </div>
                <div class="oem-vendor-opt" onclick="selectVendor(this)">
                  <div class="oem-vendor-logo" style="background:#003087;">HP</div>
                  <div class="oem-vendor-name">HP / HPE</div>
                  <div class="oem-vendor-type">Care Pack</div>
                </div>
                <div class="oem-vendor-opt" onclick="selectVendor(this)">
                  <div class="oem-vendor-logo" style="background:#EE3124;">FNET</div>
                  <div class="oem-vendor-name">Fortinet</div>
                  <div class="oem-vendor-type">FortiCare</div>
                </div>
                <div class="oem-vendor-opt" onclick="selectVendor(this,'other')">
                  <div class="oem-vendor-logo" style="background:#6b7a99;">OEM</div>
                  <div class="oem-vendor-name">Other Vendor</div>
                  <div class="oem-vendor-type">Specify below</div>
                </div>
              </div>
            </div>

            <!-- Other vendor name -->
            <div class="form-group" id="other-vendor-wrap" style="display:none;">
              <label class="form-label">Vendor Name <span class="req">*</span></label>
              <input class="form-input" id="f-other-vendor" type="text" placeholder="Enter vendor / OEM name"/>
            </div>

            <!-- Vendor contract & case -->
            <div class="two-col">
              <div class="form-group">
                <label class="form-label">Vendor Contract / Support ID</label>
                <input class="form-input" id="f-contract" type="text" placeholder="e.g. DELLPS-9823-HYD"/>
                <span class="form-hint">ProSupport, SmartNet, Care Pack, FortiCare contract number</span>
              </div>
              <div class="form-group">
                <label class="form-label">Existing Vendor Case No. <span class="opt">(if any)</span></label>
                <input class="form-input" id="f-vendor-case" type="text" placeholder="e.g. DS-78234"/>
              </div>
            </div>

            <!-- Escalation type -->
            <div class="form-group">
              <label class="form-label">Escalation Type <span class="req">*</span></label>
              <div class="oem-status-grid">
                <div class="oem-status-opt sel" onclick="selectOEMType(this)">🔧 Hardware Replacement</div>
                <div class="oem-status-opt" onclick="selectOEMType(this)">🧑‍💻 On-site Technician Visit</div>
                <div class="oem-status-opt" onclick="selectOEMType(this)">📦 Part / Component Dispatch</div>
                <div class="oem-status-opt" onclick="selectOEMType(this)">🔑 License / Key Issue</div>
                <div class="oem-status-opt" onclick="selectOEMType(this)">☁️ Cloud / SaaS Platform Issue</div>
                <div class="oem-status-opt" onclick="selectOEMType(this)">📋 Configuration / Firmware</div>
              </div>
            </div>

            <!-- Escalation status -->
            <div class="form-group">
              <label class="form-label">Current Escalation Status</label>
              <div class="select-wrap">
                <select class="select-input" id="f-oem-status">
                  <option value="">— Select current status —</option>
                  <option>Not Yet Raised</option>
                  <option selected>Case Raised — Awaiting Vendor Response</option>
                  <option>Vendor Acknowledged — SLA Running</option>
                  <option>On-site Visit Scheduled</option>
                  <option>Parts Ordered / In Transit</option>
                  <option>Part Replaced — Pending Verification</option>
                  <option>Vendor Resolved — Verifying with Customer</option>
                  <option>Escalated to Vendor Management</option>
                  <option>Closed by Vendor</option>
                </select>
              </div>
            </div>

            <!-- Vendor visit scheduling -->
            <div class="two-col">
              <div class="form-group">
                <label class="form-label">Technician Visit Date <span class="opt">(if scheduled)</span></label>
                <input class="form-input" id="f-visit-date" type="date"/>
              </div>
              <div class="form-group">
                <label class="form-label">Visit Time Slot</label>
                <div class="select-wrap">
                  <select class="select-input" id="f-visit-slot">
                    <option value="">— Select slot —</option>
                    <option>Morning (9:00 AM – 12:00 PM)</option>
                    <option>Post Lunch (12:00 PM – 2:00 PM)</option>
                    <option selected>Afternoon (2:00 PM – 5:00 PM)</option>
                    <option>Evening (5:00 PM – 7:00 PM)</option>
                    <option>Full Day</option>
                  </select>
                </div>
              </div>
            </div>

            <!-- RMA -->
            <div class="two-col">
              <div class="form-group">
                <label class="form-label">RMA Number <span class="opt">(Return Merchandise Auth.)</span></label>
                <input class="form-input" id="f-rma" type="text" placeholder="e.g. RMA-DELL-20250512"/>
              </div>
              <div class="form-group">
                <label class="form-label">Replacement Part / Item</label>
                <input class="form-input" id="f-part" type="text" placeholder="e.g. Dell 68Wh 4-Cell Battery Pack"/>
              </div>
            </div>

            <!-- Internal OEM notes -->
            <div class="form-group">
              <label class="form-label">Internal OEM Notes <span class="opt">(not visible to customer)</span></label>
              <textarea class="textarea-input" id="f-oem-notes" placeholder="Add any vendor communication, case notes, SLA commitments, or internal tracking notes here…" style="min-height:80px;background:#fffbeb;border-color:#fde68a;"></textarea>
            </div>

          </div><!-- /oem-body -->

        </div>
      </div>

      <!-- 5. Attachments -->
      <div class="form-section au" style="animation-delay:.20s">
        <div class="section-head">
          <div class="section-icon" style="background:var(--success-bg);color:var(--success);">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48"/></svg>
          </div>
          <span class="section-title">Attachments</span>
          <span class="section-desc">Optional</span>
        </div>
        <div class="section-body">
          <div class="attach-zone" onclick="document.getElementById('file-input').click()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48"/></svg>
            <div class="attach-zone-label">Click to attach files or drag and drop</div>
            <div class="attach-zone-sub">Screenshots, diagnostics reports, invoices, logs — PDF, PNG, XLSX, DOCX up to 10 MB</div>
          </div>
          <input type="file" id="file-input" multiple style="display:none;" onchange="handleFiles(this.files)"/>
          <div class="attached-files" id="attached-files">
            <div class="attached-file"><div class="af-icon af-img">IMG</div><div class="af-name">battery_screenshot.png</div><div class="af-size">842 KB</div><button class="af-remove" onclick="removeFile(this)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button></div>
            <div class="attached-file"><div class="af-icon af-pdf">PDF</div><div class="af-name">dell_diagnostics.pdf</div><div class="af-size">1.2 MB</div><button class="af-remove" onclick="removeFile(this)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button></div>
          </div>
        </div>
      </div>

    </div><!-- /form-wrap -->

    <!-- Success screen (hidden initially) -->
    <div class="success-screen" id="success-screen">
      <div class="success-icon">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
      </div>
      <div class="success-title">Ticket Created Successfully</div>
      <div class="success-id" id="success-id">TKT-2845</div>
      <div class="success-sub">The customer will be notified. Your ticket is now in the queue.</div>
      <div style="display:flex;gap:10px;margin-top:8px;">
        <button class="btn btn-primary" onclick="resetForm()">Create Another</button>
        <button class="btn btn-ghost">View Ticket</button>
      </div>
    </div>

    <!-- ══ RIGHT SIDEBAR ══ -->
    <div class="right-sidebar">

      <!-- Submit card -->
      <div class="submit-card">
        <div style="font-family:var(--font-h);font-size:14px;font-weight:700;color:var(--text);margin-bottom:14px;">Review & Submit</div>
        <div class="submit-info">
          <div class="submit-info-row"><span class="submit-info-label">Customer</span><span class="submit-info-val" id="s-customer">—</span></div>
          <div class="submit-info-row"><span class="submit-info-label">Department</span><span class="submit-info-val" id="s-dept">—</span></div>
          <div class="submit-info-row"><span class="submit-info-label">Priority</span><span class="submit-info-val" id="s-priority">Medium</span></div>
          <div class="submit-info-row"><span class="submit-info-label">OEM Escalation</span><span class="submit-info-val" id="s-oem">No</span></div>
          <div class="submit-info-row"><span class="submit-info-label">Assigned To</span><span class="submit-info-val">Suresh Babu</span></div>
        </div>
        <div style="border-top:1px solid var(--border);padding-top:14px;display:flex;flex-direction:column;gap:7px;">
          <button class="btn btn-primary btn-full btn-lg" onclick="submitForm()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
            Create Ticket
          </button>
          <button class="btn btn-ghost btn-full btn-sm">Save as Draft</button>
        </div>
      </div>

      <!-- Dept SLA reference -->
      <div class="side-card" style="animation-delay:.08s">
        <div class="side-head">SLA by Priority</div>
        <div class="side-body">
          <div class="sla-row"><span class="sla-level">🚨 Critical</span><span class="sla-time">2 hours</span></div>
          <div class="sla-row"><span class="sla-level">🔴 High</span><span class="sla-time">4 hours</span></div>
          <div class="sla-row"><span class="sla-level">🟡 Medium</span><span class="sla-time">8 hours</span></div>
          <div class="sla-row"><span class="sla-level">🟢 Low</span><span class="sla-time">24 hours</span></div>
        </div>
      </div>

      <!-- Tips -->
      <div class="side-card" style="animation-delay:.12s">
        <div class="side-head">Tips for Good Tickets</div>
        <div class="side-body" style="font-size:12.5px;color:var(--muted-2);display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;gap:7px;"><span>📝</span><span>Mention exact error messages seen by the customer.</span></div>
          <div style="display:flex;gap:7px;"><span>📅</span><span>Note when the issue started and how frequently it occurs.</span></div>
          <div style="display:flex;gap:7px;"><span>📎</span><span>Attach screenshots or diagnostic logs when available.</span></div>
          <div style="display:flex;gap:7px;"><span>🔧</span><span>For hardware faults, always check warranty before OEM escalation.</span></div>
          <div style="display:flex;gap:7px;"><span>🏷️</span><span>Set OEM escalation if vendor support is needed — it auto-links to the vendor case.</span></div>
        </div>
      </div>

    </div><!-- /right-sidebar -->

  </div><!-- /content -->
</div><!-- /main -->
</div><!-- /shell -->

<!-- Toast -->
<div class="toast hidden" id="toast">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
  <span id="toast-msg">Done!</span>
</div>

<script>
/* ═══════════════════════ DATA ═══════════════════════ */
const CUSTOMERS = [
  {
    id:'C001', name:'Karthik Reddy', company:'Infosys Ltd', email:'karthik@infosys.com',
    initials:'KR', color:'linear-gradient(135deg,#2f4de0,#6d88f8)', tier:'Enterprise',
    subscriptions:[
      { id:'S1', name:'Dell Latitude 5540 Core i7', type:'Hardware', serial:'AST-00412', expiry:'12 Jan 2027', daysLeft:606, status:'active' },
      { id:'S2', name:'Microsoft 365 Business Premium (25 users)', type:'SaaS', serial:'LIC-M365-0041', expiry:'14 Jun 2025', daysLeft:31, status:'warn' },
      { id:'S3', name:'Kaspersky Endpoint Security (50 nodes)', type:'Software', serial:'KES-50-0031', expiry:'20 Dec 2025', daysLeft:220, status:'active' },
      { id:'S4', name:'Dell PowerEdge R740 Server', type:'Hardware', serial:'AST-00344', expiry:'05 Jun 2025', daysLeft:22, status:'warn' },
    ]
  },
  {
    id:'C002', name:'Meera Joshi', company:'TechMahindra', email:'meera@techmahindra.com',
    initials:'MJ', color:'linear-gradient(135deg,#1a9464,#2ecc95)', tier:'SMB',
    subscriptions:[
      { id:'S5', name:'HP ProLiant DL380 Gen10 Server', type:'Hardware', serial:'AST-00388', expiry:'18 Mar 2026', daysLeft:308, status:'active' },
      { id:'S6', name:'Zoom Workplace Pro (10 hosts)', type:'SaaS', serial:'LIC-ZM-0022', expiry:'01 Mar 2026', daysLeft:291, status:'active' },
      { id:'S7', name:'Adobe Creative Cloud Teams (5 seats)', type:'Software', serial:'LIC-ACC-0019', expiry:'01 Nov 2025', daysLeft:171, status:'active' },
    ]
  },
  {
    id:'C003', name:'Sandeep Rao', company:'HCL Technologies', email:'sandeep@hcl.com',
    initials:'SR', color:'linear-gradient(135deg,#7c3aed,#a78bfa)', tier:'Enterprise',
    subscriptions:[
      { id:'S8', name:'Cisco Catalyst 9200 Switch', type:'Networking', serial:'AST-00401', expiry:'22 Aug 2026', daysLeft:465, status:'active' },
      { id:'S9', name:'Fortinet FortiGate 60F', type:'Networking', serial:'AST-00419', expiry:'03 Feb 2027', daysLeft:635, status:'active' },
    ]
  },
  {
    id:'C004', name:'Preethi Nair', company:'Wipro Ltd', email:'preethi@wipro.com',
    initials:'PN', color:'linear-gradient(135deg,#b87800,#f5a623)', tier:'Enterprise',
    subscriptions:[
      { id:'S10', name:'HP ProLiant DL380 Gen10', type:'Hardware', serial:'AST-00388', expiry:'18 Mar 2026', daysLeft:308, status:'active' },
      { id:'S11', name:'Microsoft Azure Pay-As-You-Go', type:'SaaS', serial:'AZ-PAYG-0038', expiry:'31 Dec 2025', daysLeft:231, status:'active' },
    ]
  },
  {
    id:'C005', name:'Arjun Pillai', company:'Mphasis', email:'arjun@mphasis.com',
    initials:'AP', color:'linear-gradient(135deg,#0b8c78,#34d399)', tier:'SMB',
    subscriptions:[
      { id:'S12', name:'Adobe Creative Cloud Teams (5 seats)', type:'Software', serial:'LIC-ACC-0019', expiry:'01 Nov 2025', daysLeft:171, status:'active' },
      { id:'S13', name:'Tally Prime Multi-User', type:'Software', serial:'TALLYP-0008', expiry:'Perpetual', daysLeft:9999, status:'active' },
    ]
  },
];

const SUB_ICONS = {
  Hardware:   { bg:'rgba(47,77,224,.1)', color:'#2f4de0', svg:'<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2"/>' },
  Software:   { bg:'rgba(18,119,196,.1)', color:'#1277c4', svg:'<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>' },
  SaaS:       { bg:'rgba(26,143,92,.1)', color:'#1a8f5c', svg:'<path d="M18 10h-1.26A8 8 0 109 20h9a5 5 0 000-10z"/>' },
  Networking: { bg:'rgba(184,120,0,.1)', color:'#b87800', svg:'<rect x="2" y="2" width="6" height="6" rx="1"/><rect x="16" y="2" width="6" height="6" rx="1"/><rect x="9" y="16" width="6" height="6" rx="1"/><line x1="5" y1="8" x2="5" y2="14"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="5" y1="14" x2="12" y2="19"/><line x1="19" y1="14" x2="12" y2="19"/>' },
};

/* ═══════════════════════ STATE ═══════════════════════ */
let selectedCustomer = null;
let selectedDept = null;
let selectedPriority = 'Medium';
let oemOpen = false;
let ticketCounter = 2845;

/* Set today's date */
document.getElementById('f-date').valueAsDate = new Date();

/* ═══════════════════════ CUSTOMER SEARCH ═══════════════════════ */
function searchCustomer(val) {
  const q = val.toLowerCase().trim();
  const dd = document.getElementById('customer-dropdown');
  if(!q){ dd.classList.remove('open'); return; }
  const results = CUSTOMERS.filter(c =>
    c.name.toLowerCase().includes(q) ||
    c.company.toLowerCase().includes(q) ||
    c.email.toLowerCase().includes(q)
  );
  if(!results.length){ dd.innerHTML='<div style="padding:12px 14px;font-size:13px;color:var(--muted);">No customers found</div>'; dd.classList.add('open'); return; }
  dd.innerHTML = results.map(c => `
    <div class="cd-item" onclick="selectCustomer('${c.id}')">
      <div class="cd-av" style="background:${c.color};">${c.initials}</div>
      <div><div class="cd-name">${c.name}</div><div class="cd-company">${c.company} · ${c.email}</div></div>
      <span class="cd-badge" style="background:${c.tier==='Enterprise'?'var(--accent-soft)':'var(--success-bg)'};color:${c.tier==='Enterprise'?'var(--accent)':'var(--success)'};">${c.tier}</span>
    </div>`).join('');
  dd.classList.add('open');
}

function showDropdown() {
  if(!selectedCustomer && document.getElementById('f-customer-search').value.trim().length > 0) {
    searchCustomer(document.getElementById('f-customer-search').value);
  }
}

function selectCustomer(id) {
  const c = CUSTOMERS.find(x => x.id === id);
  if(!c) return;
  selectedCustomer = c;

  // hide search, show selected card
  document.getElementById('f-customer-search').style.display = 'none';
  const card = document.getElementById('customer-selected-card');
  card.classList.add('show');
  document.getElementById('csc-av').textContent = c.initials;
  document.getElementById('csc-av').style.background = c.color;
  document.getElementById('csc-name').textContent = c.name;
  document.getElementById('csc-meta').textContent = `${c.company} · ${c.email}`;
  document.getElementById('csc-link').textContent = `↗ View ${c.name}'s Profile`;
  document.getElementById('customer-dropdown').classList.remove('open');
  document.getElementById('contact-group').style.display = 'flex';
  document.getElementById('e-customer').classList.remove('show');

  // show subscriptions
  document.getElementById('subscription-group').style.display = 'flex';
  document.getElementById('sub-placeholder-wrap').style.display = 'none';
  document.getElementById('sub-select-wrap').style.display = 'block';

  const sel = document.getElementById('f-subscription');
  sel.innerHTML = '<option value="">— Select a product or subscription —</option>' +
    c.subscriptions.map(s => {
      const exp = s.daysLeft >= 9999 ? 'Perpetual' :
                  s.daysLeft < 0    ? 'EXPIRED' :
                  s.daysLeft <= 60  ? `⚠ ${s.daysLeft}d left` :
                  `Valid till ${s.expiry}`;
      return `<option value="${s.id}">${s.name} — ${s.serial} (${exp})</option>`;
    }).join('');

  // Update summary
  document.getElementById('s-customer').textContent = `${c.name}, ${c.company}`;
}

function clearCustomer() {
  selectedCustomer = null;
  document.getElementById('f-customer-search').style.display = 'block';
  document.getElementById('f-customer-search').value = '';
  document.getElementById('customer-selected-card').classList.remove('show');
  document.getElementById('contact-group').style.display = 'none';
  document.getElementById('subscription-group').style.display = 'none';
  document.getElementById('sub-preview').style.display = 'none';
  document.getElementById('s-customer').textContent = '—';
}

// subscription preview
document.addEventListener('change', e => {
  if(e.target.id !== 'f-subscription') return;
  const val = e.target.value;
  if(!val || !selectedCustomer){ document.getElementById('sub-preview').style.display='none'; return; }
  const sub = selectedCustomer.subscriptions.find(s => s.id === val);
  if(!sub) return;
  const icon = SUB_ICONS[sub.type];
  const expClass = sub.daysLeft >= 9999 ? 'exp-ok' : sub.daysLeft <= 60 ? 'exp-warn' : 'exp-ok';
  const expLabel = sub.daysLeft >= 9999 ? 'Perpetual License' :
                   sub.daysLeft < 0 ? 'EXPIRED' :
                   sub.daysLeft <= 30 ? `⚠ Expires in ${sub.daysLeft} days` :
                   `Valid till ${sub.expiry}`;
  const preview = document.getElementById('sub-preview');
  preview.style.display = 'block';
  preview.innerHTML = `
    <div style="display:flex;align-items:center;gap:10px;padding:11px 13px;background:var(--surface-2);border:1.5px solid var(--border);border-radius:var(--r-sm);">
      <div class="sub-item-icon" style="background:${icon.bg};color:${icon.color};">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${icon.svg}</svg>
      </div>
      <div style="flex:1;">
        <div class="sub-item-name">${sub.name}</div>
        <div class="sub-item-meta">${sub.serial} · ${sub.type}</div>
      </div>
      <div class="sub-item-exp ${expClass}">${expLabel}</div>
    </div>`;
});

// close dropdown on outside click
document.addEventListener('click', e => {
  if(!e.target.closest('.customer-field')) {
    document.getElementById('customer-dropdown').classList.remove('open');
  }
});

/* ═══════════════════════ DEPARTMENT ═══════════════════════ */
function selectDept(el) {
  document.querySelectorAll('.dept-pill').forEach(p => p.classList.remove('sel'));
  el.classList.add('sel');
  selectedDept = el.dataset.dept;
  document.getElementById('s-dept').textContent = el.textContent.trim();
  document.getElementById('e-dept').classList.remove('show');
}

/* ═══════════════════════ PRIORITY ═══════════════════════ */
function selectPriority(el) {
  document.querySelectorAll('.priority-opt').forEach(o => o.classList.remove('sel'));
  el.classList.add('sel');
  selectedPriority = el.querySelector('span:last-child').textContent;
  document.getElementById('s-priority').textContent = selectedPriority;
}

/* ═══════════════════════ OEM ═══════════════════════ */
function toggleOEM() {
  oemOpen = !oemOpen;
  const body = document.getElementById('oem-body');
  const arrow = document.getElementById('oem-arrow');
  body.classList.toggle('open', oemOpen);
  arrow.classList.toggle('open', oemOpen);
  document.getElementById('s-oem').textContent = oemOpen ? 'Yes' : 'No';
}

function selectVendor(el, type) {
  document.querySelectorAll('.oem-vendor-opt').forEach(o => o.classList.remove('sel'));
  el.classList.add('sel');
  const otherWrap = document.getElementById('other-vendor-wrap');
  otherWrap.style.display = type === 'other' ? 'flex' : 'none';
}

function selectOEMType(el) {
  document.querySelectorAll('.oem-status-opt').forEach(o => o.classList.remove('sel'));
  el.classList.add('sel');
}

/* ═══════════════════════ CATEGORY ═══════════════════════ */
function updateCategory() {
  const cat = document.getElementById('f-category').value;
  if(cat === 'OEM / Vendor Escalation' && !oemOpen) toggleOEM();
}

/* ═══════════════════════ ATTACHMENTS ═══════════════════════ */
function handleFiles(files) {
  const container = document.getElementById('attached-files');
  Array.from(files).forEach(f => {
    const ext = f.name.split('.').pop().toLowerCase();
    const isImg = ['png','jpg','jpeg','gif','webp'].includes(ext);
    const div = document.createElement('div');
    div.className = 'attached-file';
    div.innerHTML = `<div class="af-icon ${isImg?'af-img':'af-pdf'}">${ext.toUpperCase().slice(0,3)}</div><div class="af-name">${f.name}</div><div class="af-size">${(f.size/1024).toFixed(0)} KB</div><button class="af-remove" onclick="removeFile(this)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>`;
    container.appendChild(div);
  });
}

function removeFile(btn) { btn.closest('.attached-file').remove(); }

/* ═══════════════════════ SUBMIT ═══════════════════════ */
function submitForm() {
  let valid = true;

  const subject = document.getElementById('f-subject').value.trim();
  if(!subject){ document.getElementById('f-subject').classList.add('error'); document.getElementById('e-subject').classList.add('show'); valid=false; }
  else{ document.getElementById('f-subject').classList.remove('error'); document.getElementById('e-subject').classList.remove('show'); }

  const desc = document.getElementById('f-desc').value.trim();
  if(!desc){ document.getElementById('f-desc').classList.add('error'); document.getElementById('e-desc').classList.add('show'); valid=false; }
  else{ document.getElementById('f-desc').classList.remove('error'); document.getElementById('e-desc').classList.remove('show'); }

  if(!selectedCustomer){ document.getElementById('f-customer-search').classList.add('error'); document.getElementById('e-customer').classList.add('show'); valid=false; }
  else{ document.getElementById('f-customer-search').classList.remove('error'); document.getElementById('e-customer').classList.remove('show'); }

  if(!selectedDept){ document.getElementById('e-dept').classList.add('show'); valid=false; }
  else{ document.getElementById('e-dept').classList.remove('show'); }

  if(!valid){ showToast('Please fill all required fields.'); return; }

  const id = `TKT-${ticketCounter++}`;
  document.getElementById('success-id').textContent = id;
  document.getElementById('form-wrap').style.display = 'none';
  document.getElementById('success-screen').classList.add('show');
  showToast(`Ticket ${id} created!`);
}

function resetForm() {
  document.getElementById('form-wrap').style.display = 'flex';
  document.getElementById('success-screen').classList.remove('show');
  document.getElementById('f-subject').value = '';
  document.getElementById('f-desc').value = '';
  clearCustomer();
  selectedDept = null;
  document.querySelectorAll('.dept-pill').forEach(p => p.classList.remove('sel'));
  document.getElementById('s-dept').textContent = '—';
  document.getElementById('s-customer').textContent = '—';
  if(oemOpen) toggleOEM();
  document.getElementById('f-date').valueAsDate = new Date();
}

/* ═══════════════════════ TOAST ═══════════════════════ */
function showToast(msg) {
  const t = document.getElementById('toast');
  document.getElementById('toast-msg').textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.add('hidden'), 3000);
}
</script>
</body>
</html>