<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Customer · 64 Network Security</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@2.47.0/tabler-icons.min.css" />
<link href="https://fonts.googleapis.com/css2?family=Syne:wght@500;600;700;800&family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
<style>
/* ============================================================
   CUSTOMER UI · scoped under .cust-root · prefix: cust-
   Portable into the Frappe page (#support-page-content).
   Only the MOCK data block gets swapped for frappe.call().
   ============================================================ */
.cust-root{
  --cust-bg:#f4f6fb;--cust-surface:#fff;--cust-surface-2:#fafbfe;
  --cust-ink:#15162b;--cust-ink-soft:#5b607c;--cust-ink-faint:#9297b4;
  --cust-line:#e7e9f3;--cust-line-soft:#f0f2f9;
  --cust-primary:#2f4de0;--cust-primary-ink:#2138b8;--cust-primary-soft:#eef1fe;
  --cust-good:#17a673;--cust-good-soft:#e6f6ef;
  --cust-warn:#d8941f;--cust-warn-soft:#fbf1dd;
  --cust-danger:#e0482f;--cust-danger-soft:#fce9e5;
  --cust-shadow:0 1px 2px rgba(21,22,43,.04),0 8px 24px rgba(21,22,43,.06);
  --cust-shadow-lg:0 12px 48px rgba(21,22,43,.16);
  --cust-r:14px;--cust-r-sm:10px;
  font-family:"DM Sans",system-ui,sans-serif;color:var(--cust-ink);
  background:var(--cust-bg);-webkit-font-smoothing:antialiased;line-height:1.45;
}
.cust-root *{box-sizing:border-box;}
.cust-root button{font-family:inherit;cursor:pointer;}
.cust-num{font-variant-numeric:tabular-nums;}
.cust-wrap{max-width:1180px;margin:0 auto;padding:22px 24px 80px;}

/* top bar */
.cust-bar{display:flex;align-items:center;gap:16px;margin-bottom:22px;}
.cust-bar h1{font-family:"Syne";font-weight:800;font-size:24px;letter-spacing:-.02em;margin:0;line-height:1;}
.cust-count{font-size:13px;color:var(--cust-ink-faint);font-weight:500;background:var(--cust-surface);border:1px solid var(--cust-line);padding:3px 9px;border-radius:20px;}
.cust-bar-spacer{flex:1;}
.cust-search{position:relative;width:280px;}
.cust-search i{position:absolute;left:12px;top:50%;transform:translateY(-50%);color:var(--cust-ink-faint);font-size:17px;}
.cust-search input{width:100%;height:40px;border:1px solid var(--cust-line);border-radius:var(--cust-r-sm);background:var(--cust-surface);padding:0 12px 0 36px;font-size:14px;color:var(--cust-ink);outline:none;transition:border-color .15s,box-shadow .15s;}
.cust-search input:focus{border-color:var(--cust-primary);box-shadow:0 0 0 3px var(--cust-primary-soft);}
.cust-btn{height:40px;border:none;border-radius:var(--cust-r-sm);padding:0 16px;display:inline-flex;align-items:center;gap:7px;font-size:14px;font-weight:600;background:var(--cust-primary);color:#fff;transition:background .15s,transform .05s;}
.cust-btn:hover{background:var(--cust-primary-ink);}
.cust-btn:active{transform:translateY(1px);}
.cust-btn i{font-size:18px;}
.cust-btn-ghost{background:var(--cust-surface);color:var(--cust-ink);border:1px solid var(--cust-line);}
.cust-btn-ghost:hover{background:var(--cust-surface-2);}

/* segments */
.cust-segs{display:flex;gap:6px;margin-bottom:20px;flex-wrap:wrap;}
.cust-seg{border:1px solid var(--cust-line);background:var(--cust-surface);border-radius:20px;height:32px;padding:0 14px;font-size:13px;font-weight:600;color:var(--cust-ink-soft);display:inline-flex;align-items:center;gap:7px;transition:all .15s;}
.cust-seg .cust-seg-n{color:var(--cust-ink-faint);font-weight:500;}
.cust-seg:hover{border-color:var(--cust-primary);color:var(--cust-primary);}
.cust-seg.is-on{background:var(--cust-ink);border-color:var(--cust-ink);color:#fff;}
.cust-seg.is-on .cust-seg-n{color:rgba(255,255,255,.6);}

/* list table */
.cust-mono{width:38px;height:38px;border-radius:10px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-family:"Syne";font-weight:700;font-size:14px;color:#fff;}
.cust-list-wrap{background:var(--cust-surface);border:1px solid var(--cust-line);border-radius:var(--cust-r);overflow:hidden;}
.cust-list{width:100%;border-collapse:collapse;font-size:13.5px;}
.cust-list thead th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.05em;font-weight:600;color:var(--cust-ink-faint);padding:13px 16px;background:var(--cust-surface-2);border-bottom:1px solid var(--cust-line);}
.cust-list thead th.r{text-align:right;}
.cust-list tbody tr{cursor:pointer;transition:background .12s;}
.cust-list tbody tr:hover{background:var(--cust-surface-2);}
.cust-list tbody td{padding:12px 16px;border-bottom:1px solid var(--cust-line-soft);vertical-align:middle;}
.cust-list tbody tr:last-child td{border-bottom:none;}
.cust-list .who{display:flex;align-items:center;gap:11px;}
.cust-list .who .nm{font-family:"Syne";font-weight:700;font-size:14px;letter-spacing:-.01em;}
.cust-list .who .id{font-size:11.5px;color:var(--cust-ink-faint);}
.cust-list .tcell{color:var(--cust-ink-soft);}
.cust-list .r{text-align:right;font-variant-numeric:tabular-nums;font-weight:600;}
.cust-list .r.warn{color:var(--cust-warn);}.cust-list .r.due{color:var(--cust-danger);}.cust-list .r.good{color:var(--cust-good);}
.cust-dot{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;}
.cust-dot i{width:8px;height:8px;border-radius:50%;display:inline-block;}
.cust-dot.good{color:#0c7a55;}.cust-dot.good i{background:var(--cust-good);}
.cust-dot.warn{color:#9a6710;}.cust-dot.warn i{background:var(--cust-warn);}
.cust-dot.due{color:#b3331f;}.cust-dot.due i{background:var(--cust-danger);}
/* pagination — opp-list pattern: Show: 20 100 500 2500 + Load More */
.cust-pager{display:flex;align-items:center;justify-content:space-between;margin-top:14px;flex-wrap:wrap;gap:12px;}
.cust-ps{display:flex;align-items:center;gap:6px;}
.cust-ps-lbl{font-size:12.5px;font-weight:600;color:var(--cust-ink-soft);margin-right:2px;}
.cust-ps-btn{height:30px;min-width:34px;padding:0 10px;border:1px solid var(--cust-line);background:var(--cust-surface);border-radius:8px;font-size:12.5px;font-weight:600;color:var(--cust-ink-soft);transition:all .12s;}
.cust-ps-btn:hover{border-color:var(--cust-primary);color:var(--cust-primary);}
.cust-ps-btn.active{background:var(--cust-ink);border-color:var(--cust-ink);color:#fff;}
.cust-ps-count{font-size:12.5px;color:var(--cust-ink-faint);margin-left:10px;}
.cust-load-more{height:34px;padding:0 18px;border:1px solid var(--cust-line);background:var(--cust-surface);border-radius:8px;font-size:13px;font-weight:600;color:var(--cust-ink-soft);display:inline-flex;align-items:center;gap:6px;transition:all .12s;}
.cust-load-more:hover{background:var(--cust-primary-soft);border-color:var(--cust-primary);color:var(--cust-primary);}
/* inline editable fields */
.cust-edit{height:34px;padding:0 13px;font-size:13px;}
.cust-ed{border-radius:5px;}
.is-editing .cust-ed{cursor:text;padding:1px 6px;margin:-1px -6px;transition:background .12s,box-shadow .12s;}
.is-editing .cust-ed:hover{background:var(--cust-primary-soft);box-shadow:inset 0 0 0 1px #dbe2fd;}
.cust-ed-input{font:inherit;color:inherit;border:1px solid var(--cust-primary);border-radius:6px;padding:1px 6px;outline:none;background:#fff;box-shadow:0 0 0 3px var(--cust-primary-soft);max-width:100%;}

/* detail */
.cust-detail{display:none;}.cust-detail.is-on{display:block;}
.cust-back{display:inline-flex;align-items:center;gap:6px;background:none;border:none;color:var(--cust-ink-soft);font-size:14px;font-weight:600;padding:0;margin-bottom:16px;}
.cust-back:hover{color:var(--cust-primary);}.cust-back i{font-size:18px;}
.cust-profile{background:var(--cust-surface);border:1px solid var(--cust-line);border-radius:var(--cust-r);overflow:hidden;}
.cust-profile-head{display:flex;gap:18px;padding:22px 24px;align-items:center;}
.cust-mono-lg{width:64px;height:64px;border-radius:16px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-family:"Syne";font-weight:700;font-size:24px;color:#fff;}
.cust-profile-id{flex:1;min-width:0;}
.cust-profile-id h2{font-family:"Syne";font-weight:800;font-size:22px;letter-spacing:-.02em;margin:0;}
.cust-profile-meta{display:flex;flex-wrap:wrap;gap:8px 14px;margin-top:6px;}
.cust-profile-meta span{font-size:13px;color:var(--cust-ink-soft);display:inline-flex;align-items:center;gap:5px;}
.cust-profile-meta i{font-size:15px;color:var(--cust-ink-faint);}
.cust-pill{font-size:12px;font-weight:600;padding:4px 11px;border-radius:20px;display:inline-flex;align-items:center;gap:5px;}
.cust-pill.good{background:var(--cust-good-soft);color:#0c7a55;}
.cust-pill.warn{background:var(--cust-warn-soft);color:#9a6710;}
.cust-pill.due{background:var(--cust-danger-soft);color:#b3331f;}
.cust-band{display:grid;grid-template-columns:repeat(4,1fr);border-top:1px solid var(--cust-line);}
.cust-band-cell{padding:16px 24px;border-right:1px solid var(--cust-line-soft);}
.cust-band-cell:last-child{border-right:none;}
.cust-band-cell .k{font-size:11px;text-transform:uppercase;letter-spacing:.06em;font-weight:600;color:var(--cust-ink-faint);}
.cust-band-cell .v{font-family:"Syne";font-weight:700;font-size:20px;margin-top:3px;letter-spacing:-.01em;}
.cust-band-cell .v small{font-size:12px;font-weight:500;color:var(--cust-ink-faint);font-family:"DM Sans";}
.cust-band-cell .v.good{color:var(--cust-good);}.cust-band-cell .v.warn{color:var(--cust-warn);}.cust-band-cell .v.due{color:var(--cust-danger);}
.cust-meter{height:5px;border-radius:3px;background:var(--cust-line);margin-top:9px;overflow:hidden;}
.cust-meter i{display:block;height:100%;border-radius:3px;background:var(--cust-primary);}
.cust-meter i.warn{background:var(--cust-warn);}.cust-meter i.due{background:var(--cust-danger);}

/* tabs */
.cust-tabs{display:flex;gap:0;margin:20px 0 16px;border-bottom:1px solid var(--cust-line);overflow-x:auto;}
.cust-tab{background:none;border:none;padding:10px 4px;margin-right:22px;font-size:14px;font-weight:600;color:var(--cust-ink-faint);border-bottom:2px solid transparent;margin-bottom:-1px;transition:color .15s;white-space:nowrap;}
.cust-tab:hover{color:var(--cust-ink);}
.cust-tab.is-on{color:var(--cust-primary);border-bottom-color:var(--cust-primary);}
.cust-pane{display:none;}.cust-pane.is-on{display:block;}

.cust-cols{display:grid;grid-template-columns:1fr 1fr;gap:16px;}
.cust-block{background:var(--cust-surface);border:1px solid var(--cust-line);border-radius:var(--cust-r);padding:18px;}
.cust-block-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;}
.cust-block-head h3{font-family:"Syne";font-weight:700;font-size:14px;letter-spacing:.01em;margin:0;display:flex;align-items:center;gap:7px;}
.cust-block-head h3 i{font-size:18px;color:var(--cust-primary);}
.cust-add{background:var(--cust-primary-soft);color:var(--cust-primary);border:none;border-radius:8px;width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;font-size:17px;}
.cust-add:hover{background:#e0e6fd;}
.cust-line-item{display:flex;gap:11px;padding:11px 0;border-top:1px solid var(--cust-line-soft);align-items:flex-start;}
.cust-line-item:first-of-type{border-top:none;padding-top:0;}
.cust-li-ico{width:34px;height:34px;border-radius:9px;background:var(--cust-surface-2);border:1px solid var(--cust-line);display:flex;align-items:center;justify-content:center;flex-shrink:0;color:var(--cust-ink-soft);font-size:16px;}
.cust-li-body{flex:1;min-width:0;}
.cust-li-title{font-weight:600;font-size:13.5px;display:flex;align-items:center;gap:7px;}
.cust-tag{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--cust-primary);background:var(--cust-primary-soft);padding:1px 6px;border-radius:5px;}
.cust-li-sub{font-size:12.5px;color:var(--cust-ink-soft);margin-top:2px;line-height:1.4;}

/* connections */
.cust-conn-group{margin-bottom:20px;}
.cust-conn-group h4{font-family:"Syne";font-weight:700;font-size:11.5px;text-transform:uppercase;letter-spacing:.07em;color:var(--cust-ink-faint);margin:0 0 11px;}
.cust-conn-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(176px,1fr));gap:12px;}
.cust-conn{background:var(--cust-surface);border:1px solid var(--cust-line);border-radius:var(--cust-r);padding:15px 16px 16px;cursor:pointer;transition:border-color .15s,box-shadow .15s,transform .1s;}
.cust-conn:hover{border-color:#cfd5ef;box-shadow:var(--cust-shadow);transform:translateY(-1px);}
.cust-conn-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;}
.cust-conn-ico{width:34px;height:34px;border-radius:9px;background:var(--cust-primary-soft);color:var(--cust-primary);display:flex;align-items:center;justify-content:center;font-size:18px;}
.cust-conn-new{display:inline-flex;align-items:center;gap:3px;font-size:11.5px;font-weight:600;color:var(--cust-ink-faint);background:none;border:1px solid var(--cust-line);border-radius:7px;padding:4px 9px 4px 7px;transition:all .12s;}
.cust-conn-new i{font-size:14px;}
.cust-conn-new:hover{background:var(--cust-primary);border-color:var(--cust-primary);color:#fff;}
.cust-conn-n{font-family:"DM Sans",sans-serif;font-weight:700;font-size:23px;line-height:1;letter-spacing:-.01em;font-variant-numeric:tabular-nums;}
.cust-conn-l{font-size:13px;font-weight:600;color:var(--cust-ink);margin-top:7px;}
.cust-conn-sum{font-size:12px;color:var(--cust-ink-faint);font-weight:600;font-variant-numeric:tabular-nums;margin-top:3px;}
/* mini doc modal (separate Contact / Address document) */
.cust-mini{background:var(--cust-surface);border-radius:18px;box-shadow:var(--cust-shadow-lg);width:100%;max-width:480px;overflow:hidden;}
.cust-mini-head{padding:18px 22px;border-bottom:1px solid var(--cust-line);display:flex;align-items:center;justify-content:space-between;}
.cust-mini-head h2{font-family:"Syne";font-weight:800;font-size:17px;margin:0;}
.cust-mini-head .doc-tag{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--cust-primary);background:var(--cust-primary-soft);padding:2px 8px;border-radius:6px;margin-left:8px;}
.cust-mini-body{padding:18px 22px;}
.cust-mini-foot{padding:14px 22px;border-top:1px solid var(--cust-line);display:flex;justify-content:flex-end;gap:8px;}

/* charts */
.cust-chart-row{display:grid;grid-template-columns:120px 1fr 92px;align-items:center;gap:12px;margin-bottom:11px;}
.cust-chart-lbl{font-size:12.5px;font-weight:500;color:var(--cust-ink-soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.cust-chart-track{height:9px;background:var(--cust-line-soft);border-radius:5px;overflow:hidden;}
.cust-chart-track i{display:block;height:100%;border-radius:5px;transition:width .6s cubic-bezier(.4,0,.2,1);}
.cust-chart-val{font-size:12.5px;font-weight:600;text-align:right;}
.cust-chart-total{font-size:12px;color:var(--cust-ink-faint);margin-top:6px;padding-top:12px;border-top:1px solid var(--cust-line-soft);}

/* tables */
.cust-table{width:100%;border-collapse:collapse;font-size:13.5px;}
.cust-table thead th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.05em;font-weight:600;color:var(--cust-ink-faint);padding:0 14px 10px;border-bottom:1px solid var(--cust-line);}
.cust-table tbody td{padding:13px 14px;border-bottom:1px solid var(--cust-line-soft);}
.cust-table tbody tr:hover{background:var(--cust-surface-2);}
.cust-table .amt{text-align:right;font-weight:600;}

/* renewals */
.cust-ren-status{font-size:11.5px;font-weight:600;padding:2px 9px;border-radius:20px;display:inline-flex;align-items:center;gap:5px;}
.cust-ren-status.active{background:var(--cust-good-soft);color:#0c7a55;}
.cust-ren-status.soon{background:var(--cust-warn-soft);color:#9a6710;}
.cust-ren-status.expired{background:var(--cust-danger-soft);color:#b3331f;}
.cust-mini-btn{font-size:12px;font-weight:600;color:var(--cust-primary);background:var(--cust-primary-soft);border:none;border-radius:7px;padding:5px 11px;}
.cust-mini-btn:hover{background:#e0e6fd;}

/* logs */
.cust-log{display:flex;gap:13px;padding-bottom:18px;position:relative;}
.cust-log::before{content:"";position:absolute;left:15px;top:32px;bottom:0;width:2px;background:var(--cust-line);}
.cust-log:last-child{padding-bottom:0;}
.cust-log:last-child::before{display:none;}
.cust-log-ico{width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0;z-index:1;background:var(--cust-surface);border:1px solid var(--cust-line);color:var(--cust-ink-soft);}
.cust-log-ico.primary{background:var(--cust-primary-soft);border-color:var(--cust-primary-soft);color:var(--cust-primary);}
.cust-log-body{flex:1;padding-top:5px;}
.cust-log-title{font-size:13.5px;}.cust-log-title b{font-weight:600;}
.cust-log-meta{font-size:12px;color:var(--cust-ink-faint);margin-top:2px;}

/* more */
.cust-more{display:grid;grid-template-columns:1fr 1fr;gap:16px;}
.cust-sum-row{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--cust-line-soft);font-size:13.5px;}
.cust-sum-row:last-child{border-bottom:none;}
.cust-sum-row .k{color:var(--cust-ink-soft);}.cust-sum-row .v{font-weight:600;}
.cust-pu{display:flex;align-items:center;gap:11px;padding:10px 0;border-top:1px solid var(--cust-line-soft);}
.cust-pu:first-of-type{border-top:none;}
.cust-toggle{width:34px;height:20px;border-radius:20px;background:var(--cust-good);position:relative;flex-shrink:0;}
.cust-toggle::after{content:"";position:absolute;width:16px;height:16px;border-radius:50%;background:#fff;top:2px;right:2px;}
.cust-toggle.off{background:var(--cust-line);}
.cust-toggle.off::after{right:auto;left:2px;}

/* wizard */
.cust-overlay{position:fixed;inset:0;background:rgba(21,22,43,.4);backdrop-filter:blur(3px);display:none;align-items:flex-start;justify-content:center;padding:40px 20px;z-index:1000;overflow:auto;}
.cust-overlay.is-on{display:flex;}
.cust-wiz{background:var(--cust-surface);border-radius:18px;box-shadow:var(--cust-shadow-lg);width:100%;max-width:640px;overflow:hidden;}
.cust-wiz-head{padding:20px 24px;border-bottom:1px solid var(--cust-line);display:flex;align-items:center;justify-content:space-between;}
.cust-wiz-head h2{font-family:"Syne";font-weight:800;font-size:19px;margin:0;letter-spacing:-.01em;}
.cust-x{background:none;border:none;color:var(--cust-ink-faint);font-size:22px;display:flex;}
.cust-x:hover{color:var(--cust-ink);}
.cust-stepper{display:flex;padding:18px 24px 6px;}
.cust-step{flex:1;display:flex;flex-direction:column;align-items:center;position:relative;}
.cust-step::before{content:"";position:absolute;top:13px;left:-50%;width:100%;height:2px;background:var(--cust-line);z-index:0;}
.cust-step:first-child::before{display:none;}
.cust-step.done::before,.cust-step.active::before{background:var(--cust-primary);}
.cust-step-dot{width:28px;height:28px;border-radius:50%;background:var(--cust-surface);border:2px solid var(--cust-line);display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;color:var(--cust-ink-faint);z-index:1;transition:all .2s;}
.cust-step.active .cust-step-dot{border-color:var(--cust-primary);color:var(--cust-primary);background:var(--cust-primary-soft);}
.cust-step.done .cust-step-dot{background:var(--cust-primary);border-color:var(--cust-primary);color:#fff;}
.cust-step-lbl{font-size:11px;font-weight:600;color:var(--cust-ink-faint);margin-top:7px;}
.cust-step.active .cust-step-lbl{color:var(--cust-ink);}
.cust-wiz-body{padding:8px 24px 24px;min-height:230px;}
.cust-field{margin-bottom:14px;}
.cust-field label{display:block;font-size:12.5px;font-weight:600;color:var(--cust-ink-soft);margin-bottom:6px;}
.cust-field label .req{color:var(--cust-danger);}
.cust-field input,.cust-field select{width:100%;height:40px;border:1px solid var(--cust-line);border-radius:var(--cust-r-sm);padding:0 12px;font-size:14px;font-family:inherit;color:var(--cust-ink);outline:none;background:var(--cust-surface);transition:border-color .15s,box-shadow .15s;}
.cust-field input:focus,.cust-field select:focus{border-color:var(--cust-primary);box-shadow:0 0 0 3px var(--cust-primary-soft);}
.cust-field-row{display:grid;grid-template-columns:1fr 1fr;gap:12px;}
.cust-hint{font-size:12px;color:var(--cust-ink-faint);margin:-4px 0 14px;}
.cust-doctag{display:flex;align-items:flex-start;gap:8px;font-size:12.5px;color:var(--cust-primary-ink);background:var(--cust-primary-soft);border:1px solid #dbe2fd;border-radius:10px;padding:10px 12px;margin-bottom:16px;line-height:1.45;}
.cust-doctag i{font-size:17px;flex-shrink:0;margin-top:1px;}
.cust-wiz-foot{padding:16px 24px;border-top:1px solid var(--cust-line);display:flex;justify-content:space-between;align-items:center;}
.cust-wiz-foot .step-n{font-size:13px;color:var(--cust-ink-faint);font-weight:500;}

@media(max-width:760px){
  .cust-band{grid-template-columns:1fr 1fr;}
  .cust-band-cell:nth-child(2){border-right:none;}
  .cust-band-cell:nth-child(1),.cust-band-cell:nth-child(2){border-bottom:1px solid var(--cust-line-soft);}
  .cust-cols,.cust-more{grid-template-columns:1fr;}
  .cust-search{width:auto;flex:1;}
}
@media(prefers-reduced-motion:reduce){.cust-root *{transition:none!important;}}
</style>
</head>
<body style="margin:0;background:#f4f6fb;">
<div class="cust-root">
  <div class="cust-wrap">

    <!-- LIST -->
    <div id="cust-list-view">
      <div class="cust-bar">
        <h1>Customers</h1>
        <span class="cust-count" id="cust-count">0 accounts</span>
        <div class="cust-bar-spacer"></div>
        <div class="cust-search"><i class="ti ti-search"></i><input id="cust-search" type="text" placeholder="Search by name, group, GSTIN…"/></div>
        <button class="cust-btn" id="cust-new-btn"><i class="ti ti-plus"></i>New customer</button>
      </div>
      <div class="cust-segs" id="cust-segs"></div>
      <div class="cust-list-wrap">
        <table class="cust-list">
          <thead><tr>
            <th>Customer</th><th>Group</th><th>Territory</th>
            <th class="r">Outstanding</th><th class="r">Open opps</th><th>Standing</th>
          </tr></thead>
          <tbody id="cust-tbody"></tbody>
        </table>
      </div>
      <div class="cust-pager" id="cust-pager"></div>
    </div>

    <!-- DETAIL -->
    <div class="cust-detail" id="cust-detail-view">
      <button class="cust-back" id="cust-back"><i class="ti ti-arrow-left"></i>All customers</button>
      <div class="cust-profile">
        <div class="cust-profile-head">
          <div class="cust-mono-lg" id="cd-mono"></div>
          <div class="cust-profile-id"><h2 id="cd-name"></h2><div class="cust-profile-meta" id="cd-meta"></div></div>
          <div style="display:flex;flex-direction:column;align-items:flex-end;gap:10px">
            <span class="cust-pill" id="cd-pill"></span>
            <button class="cust-btn cust-btn-ghost cust-edit" id="cd-edit"><i class="ti ti-pencil"></i>Edit</button>
          </div>
        </div>
        <div class="cust-band" id="cd-band"></div>
      </div>

      <div class="cust-tabs" id="cust-tabs">
        <button class="cust-tab is-on" data-pane="overview">Overview</button>
        <button class="cust-tab" data-pane="connections">Connections</button>
        <button class="cust-tab" data-pane="insights">Insights</button>
        <button class="cust-tab" data-pane="renewals">Renewals</button>
        <button class="cust-tab" data-pane="logs">Logs</button>
        <button class="cust-tab" data-pane="more">More</button>
      </div>

      <div class="cust-pane is-on" data-pane="overview">
        <div class="cust-cols">
          <div class="cust-block">
            <div class="cust-block-head"><h3><i class="ti ti-users"></i>Contacts</h3><button class="cust-add" id="cd-add-contact" title="New Contact"><i class="ti ti-plus"></i></button></div>
            <div id="cd-contacts"></div>
          </div>
          <div class="cust-block">
            <div class="cust-block-head"><h3><i class="ti ti-map-pin"></i>Addresses</h3><button class="cust-add" id="cd-add-address" title="New Address"><i class="ti ti-plus"></i></button></div>
            <div id="cd-addresses"></div>
          </div>
        </div>
      </div>

      <div class="cust-pane" data-pane="connections"><div id="cd-connections"></div></div>
      <div class="cust-pane" data-pane="insights"><div id="cd-insights"></div></div>
      <div class="cust-pane" data-pane="renewals"><div id="cd-renewals"></div></div>
      <div class="cust-pane" data-pane="logs"><div id="cd-logs"></div></div>
      <div class="cust-pane" data-pane="more"><div id="cd-more"></div></div>
    </div>
  </div>

  <!-- WIZARD -->
  <div class="cust-overlay" id="cust-wiz-overlay">
    <div class="cust-wiz">
      <div class="cust-wiz-head"><h2>New customer</h2><button class="cust-x" id="cust-wiz-close"><i class="ti ti-x"></i></button></div>
      <div class="cust-stepper" id="cust-stepper"></div>
      <div class="cust-wiz-body" id="cust-wiz-body"></div>
      <div class="cust-wiz-foot">
        <button class="cust-btn cust-btn-ghost" id="cust-wiz-prev"><i class="ti ti-chevron-left"></i>Back</button>
        <span class="step-n" id="cust-wiz-stepn"></span>
        <button class="cust-btn" id="cust-wiz-next">Continue<i class="ti ti-chevron-right"></i></button>
      </div>
    </div>
  </div>

  <!-- MINI DOC MODAL (separate Contact / Address document) -->
  <div class="cust-overlay" id="cust-mini-overlay">
    <div class="cust-mini">
      <div class="cust-mini-head"><h2 id="cust-mini-title"></h2><button class="cust-x" id="cust-mini-close"><i class="ti ti-x"></i></button></div>
      <div class="cust-mini-body" id="cust-mini-body"></div>
      <div class="cust-mini-foot">
        <button class="cust-btn cust-btn-ghost" id="cust-mini-cancel">Cancel</button>
        <button class="cust-btn" id="cust-mini-save"><i class="ti ti-check"></i>Save</button>
      </div>
    </div>
  </div>
</div>

<script>
/* ============================================================
   MOCK DATA — replace with frappe.call / frappe.client.get_list
   ============================================================ */
const MOCK = [
  { name:"CUST-0007", customer_name:"Apex Fintech Solutions", group:"Enterprise", territory:"Telangana", gstin:"36AABCA1234F1Z5",
    standing:"due", outstanding:842000, credit_limit:1500000, open_opps:3, billed_ytd:4120000,
    contacts:[{n:"Rahul Menon",role:"Primary",e:"rahul@apexfin.in",p:"+91 98480 11223"},{n:"Sneha Rao",role:null,e:"sneha@apexfin.in",p:"+91 90000 44556"}],
    addresses:[{t:"Billing",l:"4th Floor, Cyber Towers, HITEC City, Hyderabad 500081"},{t:"Shipping",l:"Plot 22, Gachibowli, Hyderabad 500032"}],
    opps:[{a:980000},{a:2200000},{a:450000}], quotes:[{a:980000},{a:2200000}], orders:[{a:2200000}] },
  { name:"CUST-0006", customer_name:"Vyom Logistics Pvt Ltd", group:"Mid-Market", territory:"Maharashtra", gstin:"27AAFCV5678K1Z2",
    standing:"good", outstanding:0, credit_limit:800000, open_opps:1, billed_ytd:1340000,
    contacts:[{n:"Imran Shaikh",role:"Primary",e:"imran@vyom.co",p:"+91 99670 22110"}],
    addresses:[{t:"Billing",l:"Unit 5, Andheri MIDC, Mumbai 400093"}],
    opps:[{a:560000}], quotes:[{a:560000}], orders:[] },
  { name:"CUST-0005", customer_name:"Nilgiri Health Systems", group:"Enterprise", territory:"Karnataka", gstin:"29AAGCN9012L1Z8",
    standing:"warn", outstanding:315000, credit_limit:1200000, open_opps:2, billed_ytd:2680000,
    contacts:[{n:"Dr. Latha Krishnan",role:"Primary",e:"latha@nilgirihs.org",p:"+91 80470 33445"},{n:"Vikram Bose",role:null,e:"vikram@nilgirihs.org",p:"+91 99020 55667"}],
    addresses:[{t:"Billing",l:"Diagnostics Block, Whitefield, Bengaluru 560066"}],
    opps:[{a:720000},{a:1100000}], quotes:[{a:720000}], orders:[] },
  { name:"CUST-0004", customer_name:"Sahyadri Retail Group", group:"Mid-Market", territory:"Telangana", gstin:"36AALCS3456M1Z1",
    standing:"good", outstanding:0, credit_limit:600000, open_opps:0, billed_ytd:910000,
    contacts:[{n:"Priya Nair",role:"Primary",e:"priya@sahyadri.in",p:"+91 91000 77889"}],
    addresses:[{t:"Billing",l:"Banjara Hills Rd No 12, Hyderabad 500034"}],
    opps:[], quotes:[{a:240000}], orders:[{a:240000}] },
  { name:"CUST-0003", customer_name:"Kaveri Power & Grid", group:"Enterprise", territory:"Tamil Nadu", gstin:"33AADCK7890N1Z6",
    standing:"good", outstanding:120000, credit_limit:2000000, open_opps:1, billed_ytd:5600000,
    contacts:[{n:"S. Ramanathan",role:"Primary",e:"raman@kaverigrid.com",p:"+91 94440 99001"}],
    addresses:[{t:"Billing",l:"Guindy Industrial Estate, Chennai 600032"}],
    opps:[{a:3400000}], quotes:[{a:3400000}], orders:[] },
  { name:"CUST-0002", customer_name:"Indus EdTech Labs", group:"Startup", territory:"Telangana", gstin:"36AAECI2345P1Z3",
    standing:"warn", outstanding:185000, credit_limit:300000, open_opps:1, billed_ytd:420000,
    contacts:[{n:"Ananya Reddy",role:"Primary",e:"ananya@induslabs.io",p:"+91 73370 12345"}],
    addresses:[{t:"Billing",l:"T-Hub 2.0, Raidurg, Hyderabad 500081"}],
    opps:[{a:260000}], quotes:[{a:260000}], orders:[] },
  { name:"CUST-0001", customer_name:"Deccan Manufacturing Co", group:"Mid-Market", territory:"Telangana", gstin:"36AABCD6789Q1Z9",
    standing:"good", outstanding:0, credit_limit:1000000, open_opps:0, billed_ytd:1980000,
    contacts:[{n:"Mahesh Goud",role:"Primary",e:"mahesh@deccanmfg.in",p:"+91 99490 33221"}],
    addresses:[{t:"Billing",l:"IDA Bollaram, Sangareddy 502325"}],
    opps:[], quotes:[], orders:[{a:680000}] },
];

const MONO=["#2f4de0","#0f9d58","#d8941f","#c14b8f","#0e8aa8","#7b54d4","#d8533c","#3a7d44"];
const BRANDS=["Palo Alto","Fortinet","CrowdStrike","Cisco","Sophos"];
const GROUPS=["Network Security","Endpoint Security","Cloud Security","Managed SOC","Compliance & Audit"];
const INR=n=>"₹"+Number(n||0).toLocaleString("en-IN");
const initials=s=>s.split(/\s+/).slice(0,2).map(w=>w[0]).join("").toUpperCase();
const STANDING={good:"In good standing",warn:"Watch · outstanding",due:"Payment overdue"};
function hash(s){let h=2166136261;for(const c of s){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
const monoColor=s=>MONO[hash(s)%MONO.length];
const sumA=a=>a.reduce((s,x)=>s+(x.a||0),0);
const sumR=a=>a.reduce((s,x)=>s+(x.value||0),0);
function splitVal(total,labels,seed){
  const ws=labels.map(l=>(hash(seed+"|"+l)%60)+15), sum=ws.reduce((a,b)=>a+b,0);
  return labels.map((l,i)=>({label:l,value:Math.max(0,Math.round(total*ws[i]/sum))})).sort((a,b)=>b.value-a.value);
}
function enrich(c){
  if(c._enriched)return c;
  c.brands=splitVal(c.billed_ytd,BRANDS,c.name+"b");
  c.itemGroups=splitVal(c.billed_ytd,GROUPS,c.name+"g");
  const now=Date.now();
  c.renewals=c.brands.slice(0,3).map(b=>{const days=(hash(c.name+b.label)%210)-45;
    return {item:b.label+" — annual subscription",brand:b.label,expiry:new Date(now+days*864e5),days,value:Math.round(b.value*0.35)};});
  c.conn=[
    {grp:"Sales",items:[["Opportunity","target",c.opps.length,sumA(c.opps)],["Quotation","file-invoice",c.quotes.length,sumA(c.quotes)],["Sales Order","shopping-cart",c.orders.length,sumA(c.orders)],["Sales Invoice","receipt-2",c.orders.length,sumA(c.orders)],["Delivery Note","truck-delivery",c.orders.length,null]]},
    {grp:"Renewals",items:[["COF","file-certificate",c.orders.length,null],["Renewal","refresh",c.renewals.length,sumR(c.renewals)]]},
    {grp:"Payments & Support",items:[["Payment Entry","cash",c.orders.length,null],["Issue","lifebuoy",hash(c.name)%5,null]]},
  ];
  c.salesTeam=[{n:"Aditya Varma",pct:70},{n:"Kiran Rao",pct:30}];
  c.account_manager=["Aditya Varma","Kiran Rao","Sneha Patel"][hash(c.name)%3];
  c.portalUsers=c.contacts.map((ct,i)=>({n:ct.n,e:ct.e,on:i===0}));
  c._enriched=true; return c;
}
/* inline-edit helpers */
const ed=(v,k)=>`<span class="cust-ed" data-k="${k}">${v}</span>`;
let editing=false;

let active=null, seg="All", pageSize=20, shown=20;

/* LIST */
function renderSegs(){
  const groups=["All",...new Set(MOCK.map(c=>c.group))];
  document.getElementById("cust-segs").innerHTML=groups.map(g=>{
    const n=g==="All"?MOCK.length:MOCK.filter(c=>c.group===g).length;
    return `<button class="cust-seg ${g===seg?"is-on":""}" data-seg="${g}">${g} <span class="cust-seg-n">${n}</span></button>`;}).join("");
}
function filteredRows(){
  const q=document.getElementById("cust-search").value.toLowerCase();
  return MOCK.filter(c=>{const so=seg==="All"||c.group===seg;const qo=!q||(c.customer_name+c.group+c.gstin+c.territory).toLowerCase().includes(q);return so&&qo;});
}
function rowHTML(c){return `
    <tr data-id="${c.name}">
      <td><div class="who"><div class="cust-mono" style="background:${monoColor(c.customer_name)}">${initials(c.customer_name)}</div>
        <div><div class="nm">${c.customer_name}</div><div class="id">${c.name}</div></div></div></td>
      <td class="tcell">${c.group}</td>
      <td class="tcell">${c.territory}</td>
      <td class="r ${c.outstanding>0?(c.standing==='due'?'due':'warn'):'good'}">${c.outstanding>0?INR(c.outstanding):"Settled"}</td>
      <td class="r" style="font-weight:600">${c.open_opps}</td>
      <td><span class="cust-dot ${c.standing}"><i></i>${STANDING[c.standing]}</span></td>
    </tr>`;}
function renderList(){
  const rows=filteredRows(), total=rows.length;
  const slice=rows.slice(0,shown);
  document.getElementById("cust-count").textContent=`${total} account${total!==1?"s":""}`;
  document.getElementById("cust-tbody").innerHTML=slice.length?slice.map(rowHTML).join("")
    : `<tr><td colspan="6" style="padding:34px;text-align:center;color:var(--cust-ink-faint)">No customers match your search.</td></tr>`;
  renderPager(total,slice.length);
}
function renderPager(total,visible){
  const more=total-visible;
  document.getElementById("cust-pager").innerHTML=`
    <div class="cust-ps"><span class="cust-ps-lbl">Show:</span>
      ${[20,100,500,2500].map(n=>`<button class="cust-ps-btn ${n===pageSize?"active":""}" data-size="${n}">${n}</button>`).join("")}
      <span class="cust-ps-count">${total?`${visible} of ${total}`:"No results"}</span></div>
    ${more>0?`<button class="cust-load-more" id="cust-loadmore">Load More <i class="ti ti-chevron-down"></i></button>`:""}`;
}

/* DETAIL */
function openDetail(id){
  active=enrich(MOCK.find(c=>c.name===id));
  document.getElementById("cust-list-view").style.display="none";
  document.getElementById("cust-detail-view").classList.add("is-on");
  window.scrollTo(0,0);

  document.getElementById("cd-mono").textContent=initials(active.customer_name);
  document.getElementById("cd-mono").style.background=monoColor(active.customer_name);
  document.getElementById("cd-name").innerHTML=ed(active.customer_name,"customer_name");
  document.getElementById("cd-meta").innerHTML=
    `<span><i class="ti ti-user-star"></i>${ed(active.account_manager,"account_manager")}</span><span><i class="ti ti-building"></i>${ed(active.group,"group")}</span><span><i class="ti ti-map-pin"></i>${ed(active.territory,"territory")}</span><span><i class="ti ti-receipt-tax"></i>${ed(active.gstin,"gstin")}</span>`;
  const pill=document.getElementById("cd-pill");
  pill.className=`cust-pill ${active.standing}`;
  pill.innerHTML=`<i class="ti ti-circle-filled" style="font-size:9px"></i>${STANDING[active.standing]}`;
  const used=active.credit_limit?Math.min(100,Math.round(active.outstanding/active.credit_limit*100)):0;
  document.getElementById("cd-band").innerHTML=`
    <div class="cust-band-cell"><div class="k">Outstanding</div><div class="cust-num v ${active.standing}">${ed(INR(active.outstanding),"outstanding")}</div><div class="cust-meter"><i class="${active.standing}" style="width:${used}%"></i></div></div>
    <div class="cust-band-cell"><div class="k">Credit limit</div><div class="cust-num v">${ed(INR(active.credit_limit),"credit_limit")} <small>${used}% used</small></div></div>
    <div class="cust-band-cell"><div class="k">Open opportunities</div><div class="cust-num v">${ed(active.open_opps,"open_opps")}</div></div>
    <div class="cust-band-cell"><div class="k">Billed (YTD)</div><div class="cust-num v">${ed(INR(active.billed_ytd),"billed_ytd")}</div></div>`;

  document.getElementById("cd-contacts").innerHTML=active.contacts.map(c=>`
    <div class="cust-line-item"><div class="cust-li-ico"><i class="ti ti-user"></i></div>
      <div class="cust-li-body"><div class="cust-li-title">${ed(c.n,"c_name")} ${c.role?`<span class="cust-tag">${c.role}</span>`:""}</div>
      <div class="cust-li-sub"><i class="ti ti-mail" style="font-size:13px"></i> ${ed(c.e,"c_email")} · ${ed(c.p,"c_phone")}</div></div></div>`).join("");
  document.getElementById("cd-addresses").innerHTML=active.addresses.map(a=>`
    <div class="cust-line-item"><div class="cust-li-ico"><i class="ti ti-map-pin"></i></div>
      <div class="cust-li-body"><div class="cust-li-title">${ed(a.t,"a_type")}</div><div class="cust-li-sub">${ed(a.l,"a_line")}</div></div></div>`).join("");

  editing=false;
  document.getElementById("cust-detail-view").classList.remove("is-editing");
  document.getElementById("cd-edit").innerHTML='<i class="ti ti-pencil"></i>Edit';
  renderConnections(); renderInsights(); renderRenewals(); renderLogs(); renderMore();
  document.querySelectorAll(".cust-tab").forEach(t=>t.classList.toggle("is-on",t.dataset.pane==="overview"));
  document.querySelectorAll(".cust-pane").forEach(p=>p.classList.toggle("is-on",p.dataset.pane==="overview"));
}

function renderConnections(){
  document.getElementById("cd-connections").innerHTML=active.conn.map(g=>`
    <div class="cust-conn-group"><h4>${g.grp}</h4><div class="cust-conn-grid">${g.items.map(([l,ico,n,sum])=>`
      <div class="cust-conn" data-open="${l}">
        <div class="cust-conn-head"><div class="cust-conn-ico"><i class="ti ti-${ico}"></i></div>
          <button class="cust-conn-new" data-new="${l}" title="New ${l}"><i class="ti ti-plus"></i>New</button></div>
        <div class="cust-conn-n">${n}</div>
        <div class="cust-conn-l">${l}</div>
        <div class="cust-conn-sum">${sum?INR(sum):"—"}</div>
      </div>`).join("")}</div></div>`).join("");
}
function chart(data,accent){
  const max=Math.max(...data.map(d=>d.value),1);
  return data.map(d=>`<div class="cust-chart-row"><div class="cust-chart-lbl">${d.label}</div>
    <div class="cust-chart-track"><i style="width:${Math.round(d.value/max*100)}%;background:${accent}"></i></div>
    <div class="cust-chart-val cust-num">${INR(d.value)}</div></div>`).join("");
}
function renderInsights(){
  const total=INR(active.billed_ytd);
  document.getElementById("cd-insights").innerHTML=`<div class="cust-cols">
    <div class="cust-block"><div class="cust-block-head"><h3><i class="ti ti-tag"></i>By brand</h3></div>${chart(active.brands,"#2f4de0")}<div class="cust-chart-total">Total billed (YTD): ${total}</div></div>
    <div class="cust-block"><div class="cust-block-head"><h3><i class="ti ti-category"></i>By item group</h3></div>${chart(active.itemGroups,"#17a673")}<div class="cust-chart-total">Total billed (YTD): ${total}</div></div>
  </div>`;
}
function renSt(d){return d<0?["expired","Expired"]:d<=30?["soon","Expiring soon"]:["active","Active"];}
function renderRenewals(){
  const fmt=d=>d.toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"});
  document.getElementById("cd-renewals").innerHTML=`<div class="cust-block">
    <div class="cust-block-head"><h3><i class="ti ti-refresh"></i>Upcoming & active renewals</h3><button class="cust-add"><i class="ti ti-plus"></i></button></div>
    <table class="cust-table"><thead><tr><th>Item</th><th>Brand</th><th>Expiry</th><th>Days left</th><th style="text-align:right">Value</th><th></th></tr></thead>
    <tbody>${active.renewals.map(r=>{const[st,lbl]=renSt(r.days);return `<tr>
      <td style="font-weight:600">${r.item}</td><td>${r.brand}</td><td class="cust-num">${fmt(r.expiry)}</td>
      <td class="cust-num">${r.days<0?(-r.days)+"d ago":r.days+"d"}</td><td class="cust-num amt">${INR(r.value)}</td>
      <td style="text-align:right;white-space:nowrap"><span class="cust-ren-status ${st}"><i class="ti ti-circle-filled" style="font-size:8px"></i>${lbl}</span>${st!=="active"?` <button class="cust-mini-btn">Create COF</button>`:""}</td>
    </tr>`;}).join("")}</tbody></table></div>`;
}
function renderLogs(){
  const L=[["primary","plus","<b>Customer created</b>","6 months ago · Jhansi"],
    ["","edit","Credit limit set to "+INR(active.credit_limit),"3 months ago · system"],
    ["","mail","Renewal reminder emailed to <b>"+active.contacts[0].n+"</b>","3 weeks ago"],
    ["","phone","Call logged — discussed "+active.brands[0].label+" renewal","12 days ago · Aditya Varma"],
    ["","flag","Standing changed to <b>"+STANDING[active.standing]+"</b>","5 days ago · system"],
    ["","message","Comment added","2 days ago · Kiran Rao"]];
  document.getElementById("cd-logs").innerHTML=`<div class="cust-block"><div class="cust-block-head"><h3><i class="ti ti-history"></i>Activity log</h3></div>
    ${L.map(([c,i,t,m])=>`<div class="cust-log"><div class="cust-log-ico ${c}"><i class="ti ti-${i}"></i></div>
      <div class="cust-log-body"><div class="cust-log-title">${t}</div><div class="cust-log-meta">${m}</div></div></div>`).join("")}</div>`;
}
function row(k,v){return `<div class="cust-sum-row"><span class="k">${k}</span><span class="v">${ed(v,k)}</span></div>`;}
function renderMore(){
  const avail=Math.max(0,active.credit_limit-active.outstanding);
  document.getElementById("cd-more").innerHTML=`<div class="cust-more">
    <div class="cust-block"><div class="cust-block-head"><h3><i class="ti ti-users-group"></i>Sales team</h3><button class="cust-add"><i class="ti ti-plus"></i></button></div>
      ${active.salesTeam.map(s=>row(s.n,s.pct+"%")).join("")}</div>
    <div class="cust-block"><div class="cust-block-head"><h3><i class="ti ti-receipt-tax"></i>Taxes</h3></div>
      ${row("GSTIN",active.gstin)}${row("PAN",active.gstin.substr(2,10))}${row("Tax category","In State")}${row("Place of supply",active.territory)}</div>
    <div class="cust-block"><div class="cust-block-head"><h3><i class="ti ti-settings"></i>Settings</h3></div>
      ${row("Customer group",active.group)}${row("Default price list","Standard Selling")}${row("Loyalty program","—")}${row("Status","Enabled")}</div>
    <div class="cust-block"><div class="cust-block-head"><h3><i class="ti ti-building-bank"></i>Accounts</h3></div>
      ${row("Outstanding",INR(active.outstanding))}${row("Credit limit",INR(active.credit_limit))}${row("Available credit",INR(avail))}${row("Payment terms","Net 30")}${row("Default currency","INR · ₹")}</div>
    <div class="cust-block" style="grid-column:1/-1"><div class="cust-block-head"><h3><i class="ti ti-user-shield"></i>Portal users</h3><button class="cust-add"><i class="ti ti-plus"></i></button></div>
      ${active.portalUsers.map(u=>`<div class="cust-pu"><div class="cust-li-ico"><i class="ti ti-user"></i></div>
        <div style="flex:1"><div style="font-weight:600;font-size:13.5px">${ed(u.n,"pu_name")}</div><div style="font-size:12.5px;color:var(--cust-ink-soft)">${ed(u.e,"pu_email")}</div></div>
        <div class="cust-toggle ${u.on?"":"off"}" title="${u.on?"Enabled":"Disabled"}"></div></div>`).join("")}</div>
  </div>`;
}

/* WIZARD */
const STEPS=["Info","Contact","Address","Financials","Summary"];
let wizStep=0; const wizData={};
function paneHTML(i){
  switch(i){
    case 0:return `<div class="cust-field"><label>Customer name <span class="req">*</span></label><input id="w-name" placeholder="e.g. Apex Fintech Solutions"/></div>
      <div class="cust-field-row"><div class="cust-field"><label>Customer type</label><select><option>Company</option><option>Individual</option></select></div>
      <div class="cust-field"><label>Customer group</label><select id="w-group"><option>Enterprise</option><option>Mid-Market</option><option>Startup</option></select></div></div>
      <div class="cust-field-row"><div class="cust-field"><label>Territory</label><select id="w-terr"><option>Telangana</option><option>Maharashtra</option><option>Karnataka</option><option>Tamil Nadu</option></select></div>
      <div class="cust-field"><label>GSTIN</label><input id="w-gstin" placeholder="36AABCA1234F1Z5"/></div></div>`;
    case 1:return `<div class="cust-doctag"><i class="ti ti-user-plus"></i>Creates a <b>Contact</b> document, linked to the new customer via Dynamic Link.</div>
      <div class="cust-field-row"><div class="cust-field"><label>First name <span class="req">*</span></label><input id="w-cname" placeholder="Rahul"/></div><div class="cust-field"><label>Last name</label><input placeholder="Menon"/></div></div>
      <div class="cust-field-row"><div class="cust-field"><label>Email</label><input placeholder="rahul@apexfin.in"/></div><div class="cust-field"><label>Mobile</label><input placeholder="+91 98480 11223"/></div></div>`;
    case 2:return `<div class="cust-doctag"><i class="ti ti-map-pin-plus"></i>Creates an <b>Address</b> document, linked to the new customer via Dynamic Link.</div>
      <div class="cust-field-row"><div class="cust-field"><label>Address type</label><select><option>Billing</option><option>Shipping</option></select></div><div class="cust-field"><label>City</label><input placeholder="Hyderabad"/></div></div>
      <div class="cust-field"><label>Address line 1</label><input placeholder="4th Floor, Cyber Towers, HITEC City"/></div>
      <div class="cust-field-row"><div class="cust-field"><label>State</label><input placeholder="Telangana"/></div><div class="cust-field"><label>Pincode</label><input placeholder="500081"/></div></div>`;
    case 3:return `<div class="cust-field-row"><div class="cust-field"><label>Credit limit (₹)</label><input id="w-credit" type="number" placeholder="1500000"/></div>
      <div class="cust-field"><label>Payment terms</label><select><option>Net 30</option><option>Net 15</option><option>Net 45</option><option>Due on receipt</option></select></div></div>
      <div class="cust-field-row"><div class="cust-field"><label>Default currency</label><select><option>INR · ₹</option><option>USD · $</option></select></div>
      <div class="cust-field"><label>Price list</label><select><option>Standard Selling</option></select></div></div>`;
    case 4:return `<p class="cust-hint">Review before creating the account.</p>
      ${row("Customer",wizData.name||"—")}${row("Group · Territory",(wizData.group||"—")+" · "+(wizData.terr||"—"))}
      ${row("GSTIN",wizData.gstin||"—")}${row("Primary contact",wizData.cname||"—")}${row("Credit limit",wizData.credit?INR(wizData.credit):"—")}`;
  }
}
function renderWiz(){
  document.getElementById("cust-stepper").innerHTML=STEPS.map((s,i)=>`<div class="cust-step ${i<wizStep?"done":""} ${i===wizStep?"active":""}">
    <div class="cust-step-dot">${i<wizStep?'<i class="ti ti-check"></i>':i+1}</div><div class="cust-step-lbl">${s}</div></div>`).join("");
  document.getElementById("cust-wiz-body").innerHTML=paneHTML(wizStep);
  document.getElementById("cust-wiz-stepn").textContent=`Step ${wizStep+1} of ${STEPS.length}`;
  document.getElementById("cust-wiz-prev").style.visibility=wizStep===0?"hidden":"visible";
  document.getElementById("cust-wiz-next").innerHTML=wizStep===STEPS.length-1?'Create customer<i class="ti ti-check"></i>':'Continue<i class="ti ti-chevron-right"></i>';
}
function captureStep(){const v=id=>(document.getElementById(id)||{}).value;
  if(wizStep===0){wizData.name=v("w-name");wizData.group=v("w-group");wizData.terr=v("w-terr");wizData.gstin=v("w-gstin");}
  if(wizStep===1){wizData.cname=v("w-cname");} if(wizStep===3){wizData.credit=v("w-credit");}}
function openWiz(){wizStep=0;renderWiz();document.getElementById("cust-wiz-overlay").classList.add("is-on");}
function closeWiz(){document.getElementById("cust-wiz-overlay").classList.remove("is-on");}

/* EVENTS */
document.getElementById("cust-tbody").addEventListener("click",e=>{const r=e.target.closest("tr[data-id]");if(r)openDetail(r.dataset.id);});
document.getElementById("cust-segs").addEventListener("click",e=>{const b=e.target.closest(".cust-seg");if(b){seg=b.dataset.seg;shown=pageSize;renderSegs();renderList();}});
document.getElementById("cust-search").addEventListener("input",()=>{shown=pageSize;renderList();});
document.getElementById("cust-pager").addEventListener("click",e=>{
  const ps=e.target.closest(".cust-ps-btn");
  if(ps){pageSize=+ps.dataset.size;shown=pageSize;renderList();return;}
  if(e.target.closest("#cust-loadmore")){shown+=pageSize;renderList();}
});
document.getElementById("cust-back").addEventListener("click",()=>{document.getElementById("cust-detail-view").classList.remove("is-on");document.getElementById("cust-list-view").style.display="block";});
document.getElementById("cust-tabs").addEventListener("click",e=>{const t=e.target.closest(".cust-tab");if(!t)return;
  document.querySelectorAll(".cust-tab").forEach(x=>x.classList.toggle("is-on",x===t));
  document.querySelectorAll(".cust-pane").forEach(p=>p.classList.toggle("is-on",p.dataset.pane===t.dataset.pane));});

/* edit mode + inline click-to-edit (every field) */
document.getElementById("cd-edit").addEventListener("click",()=>{
  editing=!editing;
  document.getElementById("cust-detail-view").classList.toggle("is-editing",editing);
  document.getElementById("cd-edit").innerHTML=editing?'<i class="ti ti-check"></i>Done':'<i class="ti ti-pencil"></i>Edit';
});
document.getElementById("cust-detail-view").addEventListener("click",e=>{
  if(!editing)return;
  const span=e.target.closest(".cust-ed");
  if(!span||span.dataset.editing)return;
  const val=span.dataset.val??span.textContent.trim();
  const inp=document.createElement("input");
  inp.className="cust-ed-input";inp.value=val;inp.style.width=Math.max(60,span.offsetWidth+24)+"px";
  span.dataset.editing="1";span.textContent="";span.appendChild(inp);inp.focus();inp.select();
  const commit=()=>{span.textContent=inp.value;span.dataset.val=inp.value;delete span.dataset.editing;};
  inp.addEventListener("blur",commit);
  inp.addEventListener("keydown",ev=>{if(ev.key==="Enter")inp.blur();else if(ev.key==="Escape"){inp.value=val;inp.blur();}});
});

/* connections: open list vs create new (pre-linked to customer) */
document.getElementById("cd-connections").addEventListener("click",e=>{
  const nw=e.target.closest(".cust-conn-new"), op=e.target.closest(".cust-conn");
  if(nw){e.stopPropagation();alert(`New ${nw.dataset.new} for "${active.customer_name}".\n\nIn Frappe: frappe.new_doc("${nw.dataset.new}", { customer: "${active.name}" }) — the new doc opens pre-linked.`);return;}
  if(op){alert(`Open ${op.dataset.open} list for "${active.customer_name}".\n\nIn Frappe: route to the list filtered on customer = "${active.name}".`);}
});

/* separate Contact / Address documents */
document.getElementById("cd-add-contact").addEventListener("click",()=>openMini("Contact"));
document.getElementById("cd-add-address").addEventListener("click",()=>openMini("Address"));
document.getElementById("cust-new-btn").addEventListener("click",openWiz);
document.getElementById("cust-wiz-close").addEventListener("click",closeWiz);
document.getElementById("cust-wiz-overlay").addEventListener("click",e=>{if(e.target.id==="cust-wiz-overlay")closeWiz();});
document.getElementById("cust-wiz-prev").addEventListener("click",()=>{captureStep();if(wizStep>0){wizStep--;renderWiz();}});
document.getElementById("cust-wiz-next").addEventListener("click",()=>{captureStep();
  if(wizStep<STEPS.length-1){wizStep++;renderWiz();}
  else{closeWiz();alert("Creates 3 documents, in order:\n1. Customer\n2. Contact — inserted from the Contact doctype, linked via Dynamic Link\n3. Address — inserted from the Address doctype, linked via Dynamic Link");}});

/* mini modal */
function openMini(kind){
  document.getElementById("cust-mini-title").innerHTML=`New ${kind} <span class="doc-tag">${kind} doctype</span>`;
  document.getElementById("cust-mini-body").innerHTML=kind==="Contact"?`
    <p class="cust-hint">Creates a <b>Contact</b> document linked to ${active.customer_name} via Dynamic Link.</p>
    <div class="cust-field-row"><div class="cust-field"><label>First name</label><input id="m-fn"/></div><div class="cust-field"><label>Last name</label><input/></div></div>
    <div class="cust-field"><label>Email</label><input id="m-em"/></div>
    <div class="cust-field-row"><div class="cust-field"><label>Mobile</label><input/></div><div class="cust-field"><label>Designation</label><input/></div></div>`
  :`<p class="cust-hint">Creates an <b>Address</b> document linked to ${active.customer_name} via Dynamic Link.</p>
    <div class="cust-field-row"><div class="cust-field"><label>Address type</label><select id="m-at"><option>Billing</option><option>Shipping</option></select></div><div class="cust-field"><label>City</label><input id="m-ci"/></div></div>
    <div class="cust-field"><label>Address line 1</label><input id="m-l1"/></div>
    <div class="cust-field-row"><div class="cust-field"><label>State</label><input/></div><div class="cust-field"><label>Pincode</label><input/></div></div>`;
  document.getElementById("cust-mini-overlay").classList.add("is-on");
  document.getElementById("cust-mini-save").onclick=()=>{
    if(kind==="Contact"){const fn=(document.getElementById("m-fn")||{}).value||"New Contact";active.contacts.push({n:fn,role:null,e:(document.getElementById("m-em")||{}).value||"—",p:"—"});
      document.getElementById("cd-contacts").innerHTML=active.contacts.map(c=>`<div class="cust-line-item"><div class="cust-li-ico"><i class="ti ti-user"></i></div><div class="cust-li-body"><div class="cust-li-title">${c.n} ${c.role?`<span class="cust-tag">${c.role}</span>`:""}</div><div class="cust-li-sub"><i class="ti ti-mail" style="font-size:13px"></i> ${c.e} · ${c.p}</div></div></div>`).join("");}
    else{const at=(document.getElementById("m-at")||{}).value||"Billing";active.addresses.push({t:at,l:((document.getElementById("m-l1")||{}).value||"")+", "+((document.getElementById("m-ci")||{}).value||"")});
      document.getElementById("cd-addresses").innerHTML=active.addresses.map(a=>`<div class="cust-line-item"><div class="cust-li-ico"><i class="ti ti-map-pin"></i></div><div class="cust-li-body"><div class="cust-li-title">${a.t}</div><div class="cust-li-sub">${a.l}</div></div></div>`).join("");}
    closeMini();
  };
}
function closeMini(){document.getElementById("cust-mini-overlay").classList.remove("is-on");}
document.getElementById("cust-mini-close").addEventListener("click",closeMini);
document.getElementById("cust-mini-cancel").addEventListener("click",closeMini);
document.getElementById("cust-mini-overlay").addEventListener("click",e=>{if(e.target.id==="cust-mini-overlay")closeMini();});

renderSegs(); renderList();
</script>
</body>
</html>