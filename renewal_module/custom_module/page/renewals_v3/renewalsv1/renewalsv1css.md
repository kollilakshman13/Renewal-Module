/* ================= Renewal List page (renewal-list) ================= */
/* Everything is scoped under .rl-wrap so nothing leaks into other desk pages. */
.rl-wrap{
    --rn-accent:#3b7ef8; --rn-accent-dark:#2f4de0; --rn-accent-light:#eaf1ff;
    --rn-ink:#151a2c; --rn-ink-soft:#5b6478; --rn-border:#e3e7f0; --rn-bg:#f6f8fc; --rn-card:#fff;
    --rn-green:#1aa15e; --rn-green-bg:#e7f8ef;
    --rn-amber:#b8790a; --rn-amber-bg:#fdf1de;
    --rn-orange:#c2410c; --rn-orange-bg:#ffedd5;
    --rn-yellow:#854d0e; --rn-yellow-bg:#fef08a;
    --rn-purple:#6d28d9; --rn-purple-bg:#ede9fe;
    --rn-gray:#68708a; --rn-gray-bg:#eef0f5;
    --rn-red:#d0403a; --rn-red-bg:#fbeaea;
    --rn-blue:#2f6fe0; --rn-blue-bg:#eaf1ff;
  }
.rl-wrap *{box-sizing:border-box;}
.rl-wrap{margin:0;background:#fff;color:var(--rn-ink);font-family:'DM Sans',sans-serif;font-size:14px;-webkit-font-smoothing:antialiased;}
.rl-wrap h1,.rl-wrap h2,.rl-wrap h3,.rl-wrap h4{font-family:'Syne',sans-serif;margin:0;}
.rl-wrap .rn-app{max-width:1240px;margin:0 auto;padding:24px 24px 60px;}
.rl-wrap .rn-ic{width:15px;height:15px;flex-shrink:0;}
.rl-wrap .rn-topbar{display:flex;align-items:center;justify-content:space-between;margin-bottom:18px;gap:12px;flex-wrap:wrap;}
.rl-wrap .rn-title{display:flex;align-items:center;gap:10px;}
.rl-wrap .rn-title h1{font-size:22px;font-weight:800;letter-spacing:-.01em;}
.rl-wrap .rn-tag{font-size:11px;font-weight:700;color:var(--rn-accent-dark);background:var(--rn-accent-light);padding:3px 9px;border-radius:20px;}
.rl-wrap .rn-btn{display:inline-flex;align-items:center;gap:6px;font-family:'DM Sans',sans-serif;font-weight:600;font-size:13px;border-radius:9px;padding:8px 15px;cursor:pointer;border:1px solid transparent;transition:all .15s;white-space:nowrap;background:none;color:inherit;}
.rl-wrap .rn-btn-primary{background:var(--rn-accent);color:#fff;}
.rl-wrap .rn-btn-primary:hover{background:var(--rn-accent-dark);}
.rl-wrap .rn-btn-ghost{background:#fff;border-color:var(--rn-border);color:var(--rn-ink);}
.rl-wrap .rn-btn-ghost:hover{border-color:var(--rn-accent);color:var(--rn-accent-dark);}
.rl-wrap .rn-btn-icon{padding:8px 10px;}
.rl-wrap .rn-btn:disabled{opacity:.45;cursor:not-allowed;}
.rl-wrap .rn-card{background:var(--rn-card);border:1px solid var(--rn-border);border-radius:14px;}
.rl-wrap .rn-view{display:none;}
.rl-wrap .rn-view.rn-active{display:block;}
.rl-wrap .rn-sub{color:var(--rn-ink-soft);font-size:12px;margin-top:2px;}
.rl-wrap .rn-link{color:var(--rn-accent-dark);cursor:pointer;font-weight:600;}
.rl-wrap .rn-link:hover{text-decoration:underline;}
.rl-wrap .rn-mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px;}
.rl-wrap .rn-num{text-align:right;font-variant-numeric:tabular-nums;}
/* badges */
.rl-wrap .rn-badge{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:700;padding:4px 10px;border-radius:20px;white-space:nowrap;}
.rl-wrap .rn-badge::before{content:'';width:6px;height:6px;border-radius:50%;background:currentColor;}
.rl-wrap .rn-b-active{background:var(--rn-green-bg);color:var(--rn-green);}
.rl-wrap .rn-b-newopp{background:var(--rn-purple-bg);color:var(--rn-purple);}
.rl-wrap .rn-b-cofed{background:var(--rn-yellow-bg);color:var(--rn-yellow);}
.rl-wrap .rn-b-renewed{background:var(--rn-orange-bg);color:var(--rn-orange);}
.rl-wrap .rn-b-lost{background:var(--rn-red-bg);color:var(--rn-red);}
.rl-wrap .rn-b-other{background:var(--rn-blue-bg);color:var(--rn-blue);}
.rl-wrap .rn-brand{display:inline-block;font-size:11px;font-weight:700;padding:2px 8px;border-radius:6px;background:#fff1e6;color:#c2410c;}
.rl-wrap .rn-dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:7px;vertical-align:middle;}
.rl-wrap .rn-dot.red{background:var(--rn-red);box-shadow:0 0 0 3px var(--rn-red-bg);}
.rl-wrap .rn-dot.orange{background:#f59e0b;box-shadow:0 0 0 3px var(--rn-amber-bg);}
.rl-wrap .rn-dot.green{background:var(--rn-green);box-shadow:0 0 0 3px var(--rn-green-bg);}
.rl-wrap .rn-dot.none{background:var(--rn-border);}
.rl-wrap .rn-due{font-size:11.5px;font-weight:700;}
.rl-wrap .rn-due.red{color:var(--rn-red);}
.rl-wrap .rn-due.orange{color:var(--rn-amber);}
.rl-wrap .rn-due.green{color:var(--rn-green);}
.rl-wrap .rn-due.none{color:var(--rn-ink-soft);}
/* ===== LIST ===== */
.rl-wrap .rn-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:16px;}
.rl-wrap .rn-stat{background:#fff;border:1px solid var(--rn-border);border-radius:14px;padding:14px 16px;cursor:pointer;transition:all .15s;position:relative;}
.rl-wrap .rn-stat:hover{border-color:var(--rn-accent);}
.rl-wrap .rn-stat.rn-on{border-color:var(--rn-accent);box-shadow:0 0 0 3px var(--rn-accent-light);}
.rl-wrap .rn-stat-top{display:flex;align-items:center;justify-content:space-between;}
.rl-wrap .rn-stat-label{font-size:12px;font-weight:700;color:var(--rn-ink-soft);}
.rl-wrap .rn-stat-ic{width:30px;height:30px;border-radius:9px;display:flex;align-items:center;justify-content:center;}
.rl-wrap .rn-stat-val{font-family:'Syne',sans-serif;font-size:26px;font-weight:800;margin-top:6px;}
.rl-wrap .rn-stat-sub{font-size:12px;color:var(--rn-ink-soft);margin-top:2px;}
.rl-wrap .rn-toolbar{display:flex;gap:8px;align-items:center;padding:14px 16px;border-bottom:1px solid var(--rn-border);flex-wrap:wrap;}
.rl-wrap .rn-spacer{flex:1;}
.rl-wrap .rn-multi{position:relative;width:180px;}
.rl-wrap .rn-multi-trigger{width:100%;display:flex;align-items:center;justify-content:space-between;gap:6px;background:#fff;border:1px solid var(--rn-border);border-radius:9px;padding:8px 10px;font-family:'DM Sans',sans-serif;font-size:13px;color:var(--rn-ink-soft);cursor:pointer;font-weight:600;}
.rl-wrap .rn-multi-trigger.rn-has{border-color:var(--rn-accent);color:var(--rn-accent-dark);background:var(--rn-accent-light);}
.rl-wrap .rn-pop{position:absolute;top:calc(100% + 6px);left:0;z-index:30;background:#fff;border:1px solid var(--rn-border);border-radius:12px;box-shadow:0 12px 32px rgba(21,26,44,.14);display:none;min-width:100%;}
.rl-wrap .rn-pop.rn-open{display:block;}
.rl-wrap .rn-pop-r{left:auto;right:0;}
.rl-wrap .rn-multi .rn-pop{width:260px;}
.rl-wrap .rn-ms-search{padding:8px;border-bottom:1px solid var(--rn-border);}
.rl-wrap .rn-ms-search input{width:100%;padding:7px 9px;border:1px solid var(--rn-border);border-radius:8px;font-family:'DM Sans',sans-serif;font-size:13px;outline:none;}
.rl-wrap .rn-ms-list{max-height:240px;overflow:auto;padding:4px;}
.rl-wrap .rn-ms-opt{display:flex;align-items:center;gap:8px;padding:7px 8px;border-radius:7px;font-size:13px;cursor:pointer;}
.rl-wrap .rn-ms-opt:hover{background:var(--rn-accent-light);}
.rl-wrap .rn-ms-opt input{accent-color:var(--rn-accent);}
.rl-wrap .rn-ms-foot{display:flex;justify-content:space-between;padding:8px;border-top:1px solid var(--rn-border);}
.rl-wrap .rn-ms-foot span{font-size:12px;font-weight:700;color:var(--rn-accent-dark);cursor:pointer;}
.rl-wrap .rn-select{border:1px solid var(--rn-border);border-radius:9px;padding:8px 10px;font-size:13px;font-family:'DM Sans',sans-serif;color:var(--rn-ink);background:#fff;cursor:pointer;font-weight:600;}
.rl-wrap .rn-tb{position:relative;}
.rl-wrap .rn-tb .rn-pop{padding:14px;min-width:290px;}
.rl-wrap .rn-tb .rn-cnt{min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:var(--rn-accent);color:#fff;font-size:10.5px;font-weight:700;display:none;align-items:center;justify-content:center;}
.rl-wrap .rn-tb.rn-has .rn-btn{border-color:var(--rn-accent);color:var(--rn-accent-dark);background:var(--rn-accent-light);}
.rl-wrap .rn-tb.rn-has .rn-cnt{display:inline-flex;}
.rl-wrap .rn-pop h4{font-size:13px;margin-bottom:10px;}
.rl-wrap .rn-pf{margin-bottom:10px;}
.rl-wrap .rn-pf label{display:block;font-size:11.5px;font-weight:700;color:var(--rn-ink-soft);margin-bottom:4px;}
.rl-wrap .rn-pf select,.rl-wrap .rn-pf input{width:100%;padding:7px 9px;border:1px solid var(--rn-border);border-radius:8px;font-family:'DM Sans',sans-serif;font-size:13px;}
.rl-wrap .rn-pf-row{display:grid;grid-template-columns:1fr 1fr;gap:8px;}
.rl-wrap .rn-pop-actions{display:flex;justify-content:space-between;margin-top:6px;}
.rl-wrap .rn-saved-i{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;}
.rl-wrap .rn-saved-i:hover{background:var(--rn-accent-light);color:var(--rn-accent-dark);}
.rl-wrap .rn-saved-i small{color:var(--rn-ink-soft);font-weight:500;margin-left:auto;}
.rl-wrap .rn-saved-new{border-top:1px solid var(--rn-border);margin-top:8px;padding-top:10px;display:flex;gap:6px;}
.rl-wrap .rn-saved-new input{flex:1;padding:7px 9px;border:1px solid var(--rn-border);border-radius:8px;font-size:13px;font-family:'DM Sans',sans-serif;}
.rl-wrap .rn-chips{display:flex;gap:6px;flex-wrap:wrap;padding:10px 16px 0;}
.rl-wrap .rn-chips:empty{display:none;}
.rl-wrap .rn-chip{display:inline-flex;align-items:center;gap:6px;background:var(--rn-accent-light);color:var(--rn-accent-dark);font-size:12px;font-weight:700;padding:4px 6px 4px 10px;border-radius:20px;}
.rl-wrap .rn-chip button{border:none;background:transparent;color:inherit;cursor:pointer;font-size:14px;line-height:1;}
.rl-wrap table.rn-table{width:100%;border-collapse:collapse;}
.rl-wrap .rn-table thead th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--rn-ink-soft);font-weight:700;padding:11px 14px;border-bottom:1px solid var(--rn-border);background:#fbfcfe;white-space:nowrap;}
.rl-wrap .rn-table tbody td{padding:12px 14px;border-bottom:1px solid var(--rn-border);font-size:13.5px;vertical-align:middle;}
.rl-wrap .rn-table tbody tr{cursor:pointer;transition:background .12s;}
.rl-wrap .rn-table tbody tr:hover{background:var(--rn-accent-light);}
.rl-wrap .rn-table .rn-c-cb{width:38px;padding-right:0;}
.rl-wrap .rn-cb{width:15px;height:15px;accent-color:var(--rn-accent);cursor:pointer;}
.rl-wrap .rn-id{font-weight:700;color:var(--rn-accent-dark);}
.rl-wrap .rn-prod{font-weight:600;color:#15803d;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.rl-wrap .rn-empty{padding:50px 20px;text-align:center;color:var(--rn-ink-soft);}
.rl-wrap .rn-empty h3{color:var(--rn-ink);font-size:16px;margin-bottom:6px;}
.rl-wrap .rn-footer{display:flex;align-items:center;gap:6px;padding:12px 16px;border-top:1px solid var(--rn-border);background:#fbfcfe;border-radius:0 0 14px 14px;flex-wrap:wrap;}
.rl-wrap .rn-pg{border:1px solid var(--rn-border);background:#fff;border-radius:8px;padding:6px 12px;font-size:12.5px;font-weight:700;color:var(--rn-ink-soft);cursor:pointer;font-family:'DM Sans',sans-serif;}
.rl-wrap .rn-pg.rn-on{background:var(--rn-accent);border-color:var(--rn-accent);color:#fff;}
.rl-wrap .rn-footer .rn-count{flex:1;text-align:center;font-size:12.5px;color:var(--rn-ink-soft);font-weight:600;}
/* ===== DETAIL ===== */
.rl-wrap .rn-crumb{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:600;color:var(--rn-ink-soft);margin-bottom:12px;}
.rl-wrap .rn-crumb .rn-ic{width:13px;height:13px;}
.rl-wrap .rd-head{background:#fff;border:1px solid var(--rn-border);border-radius:14px;padding:18px 22px;display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;margin-bottom:16px;}
.rl-wrap .rd-idrow{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
.rl-wrap .rd-idrow h2{font-size:21px;font-weight:800;letter-spacing:-.01em;}
.rl-wrap .rd-idchip{font-family:ui-monospace,monospace;font-size:12px;font-weight:600;background:var(--rn-gray-bg);color:var(--rn-ink-soft);padding:3px 8px;border-radius:6px;}
.rl-wrap .rd-copy{width:26px;height:26px;border-radius:7px;border:1px solid var(--rn-border);background:#fff;color:var(--rn-ink-soft);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;}
.rl-wrap .rd-copy:hover{border-color:var(--rn-accent);color:var(--rn-accent-dark);}
.rl-wrap .rd-urg{font-size:11.5px;font-weight:700;padding:4px 10px;border-radius:20px;}
.rl-wrap .rd-urg.red{background:var(--rn-red-bg);color:var(--rn-red);}
.rl-wrap .rd-urg.orange{background:var(--rn-amber-bg);color:var(--rn-amber);}
.rl-wrap .rd-urg.green{background:var(--rn-green-bg);color:var(--rn-green);}
.rl-wrap .rd-urg.none{background:var(--rn-gray-bg);color:var(--rn-ink-soft);}
.rl-wrap .rd-subline{margin-top:8px;display:flex;gap:18px;flex-wrap:wrap;font-size:13px;color:var(--rn-ink-soft);}
.rl-wrap .rd-subline b{color:var(--rn-ink);font-weight:600;}
.rl-wrap .rd-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap;}
.rl-wrap .rd-actions .rn-pop{padding:8px;min-width:250px;}
.rl-wrap .rd-menu-h{font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;font-weight:700;color:var(--rn-ink-soft);padding:6px 10px 4px;}
.rl-wrap .rd-menu-i{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 10px;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;}
.rl-wrap .rd-menu-i:hover{background:var(--rn-accent-light);color:var(--rn-accent-dark);}
.rl-wrap .rd-menu-i small{color:var(--rn-ink-soft);background:var(--rn-gray-bg);border-radius:10px;padding:1px 8px;font-weight:600;}
.rl-wrap .rd-menu-i.rd-off{opacity:.5;cursor:default;}
.rl-wrap .rd-menu-i.rd-danger{color:var(--rn-red);}
.rl-wrap .rd-layout{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:16px;align-items:start;}
.rl-wrap .rd-main{display:flex;flex-direction:column;gap:16px;min-width:0;}
.rl-wrap .rd-pair{display:grid;grid-template-columns:1fr 1fr;gap:16px;}
.rl-wrap .rd-box{background:#fff;border:1px solid var(--rn-border);border-radius:14px;overflow:hidden;}
.rl-wrap .rd-box-h{display:flex;align-items:center;justify-content:space-between;padding:12px 18px;border-bottom:1px solid var(--rn-border);}
.rl-wrap .rd-box-h h3{font-size:13.5px;font-weight:700;display:flex;align-items:center;gap:8px;}
.rl-wrap .rd-bi{width:26px;height:26px;border-radius:8px;background:var(--rn-accent-light);color:var(--rn-accent-dark);display:inline-flex;align-items:center;justify-content:center;}
.rl-wrap .rd-meta{font-size:12px;color:var(--rn-ink-soft);font-weight:600;}
.rl-wrap .rd-kv{padding:6px 18px 12px;}
.rl-wrap .rd-kv-row{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px dashed var(--rn-border);font-size:13px;}
.rl-wrap .rd-kv-row:last-child{border-bottom:none;}
.rl-wrap .rd-kv-row>span:first-child{color:var(--rn-ink-soft);font-weight:600;}
.rl-wrap .rd-kv-row>span:last-child{font-weight:600;text-align:right;}
.rl-wrap .rd-items{width:100%;border-collapse:collapse;}
.rl-wrap .rd-items th{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--rn-ink-soft);font-weight:700;padding:10px 18px;text-align:left;background:#fbfcfe;border-bottom:1px solid var(--rn-border);}
.rl-wrap .rd-items td{padding:12px 18px;font-size:13px;}
.rl-wrap .rd-chip{display:inline-block;font-family:ui-monospace,monospace;font-size:11.5px;font-weight:600;background:var(--rn-accent-light);color:var(--rn-accent-dark);padding:2px 8px;border-radius:6px;margin-bottom:3px;}
.rl-wrap .rd-contacts{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:14px 18px;}
.rl-wrap .rd-contact{border:1px solid var(--rn-border);border-radius:12px;padding:12px;display:flex;gap:10px;}
.rl-wrap .rd-contact.rd-poc{border-color:#bbf7d0;background:#f6fef9;}
.rl-wrap .rd-av{width:36px;height:36px;border-radius:50%;background:var(--rn-accent-light);color:var(--rn-accent-dark);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;flex-shrink:0;}
.rl-wrap .rd-poc .rd-av{background:var(--rn-green-bg);color:var(--rn-green);}
.rl-wrap .rd-contact b{font-size:13px;display:flex;align-items:center;gap:6px;}
.rl-wrap .rd-poc-tag{font-size:10px;font-weight:800;background:var(--rn-green);color:#fff;padding:1px 6px;border-radius:6px;}
.rl-wrap .rd-contact .rn-sub{font-size:12px;}
.rl-wrap .rd-cline{font-size:12.5px;margin-top:4px;display:flex;align-items:center;gap:6px;color:var(--rn-ink);}
.rl-wrap .rd-cline .rn-ic{width:13px;height:13px;color:var(--rn-ink-soft);}
.rl-wrap .rd-side{position:sticky;top:16px;display:flex;flex-direction:column;gap:16px;}
.rl-wrap .rd-ttr{padding:18px;}
.rl-wrap .rd-ttr-big{font-family:'Syne',sans-serif;font-size:34px;font-weight:800;line-height:1.1;margin-top:4px;}
.rl-wrap .rd-ttr-big.red{color:var(--rn-red);}
.rl-wrap .rd-ttr-big.orange{color:var(--rn-amber);}
.rl-wrap .rd-ttr-big.green{color:var(--rn-green);}
.rl-wrap .rd-ttr-big.none{color:var(--rn-ink-soft);}
.rl-wrap .rd-lbl{font-size:11px;text-transform:uppercase;letter-spacing:.06em;font-weight:700;color:var(--rn-ink-soft);}
.rl-wrap .rd-bar{height:8px;border-radius:6px;background:var(--rn-gray-bg);overflow:hidden;margin:14px 0 6px;}
.rl-wrap .rd-bar span{display:block;height:100%;border-radius:6px;}
.rl-wrap .rd-bar-l{display:flex;justify-content:space-between;font-size:11.5px;color:var(--rn-ink-soft);font-weight:600;}
.rl-wrap .rd-amt{padding:18px;}
.rl-wrap .rd-amt-big{font-family:'Syne',sans-serif;font-size:26px;font-weight:800;color:var(--rn-accent-dark);margin:4px 0;}
.rl-wrap .rd-amt-row{display:flex;justify-content:space-between;font-size:13px;padding:6px 0;color:var(--rn-ink-soft);}
.rl-wrap .rd-amt-row b{color:var(--rn-ink);}
.rl-wrap .rd-rem{padding:6px 18px 14px;}
.rl-wrap .rd-rem-i{display:flex;gap:10px;align-items:center;padding:9px 0;border-bottom:1px dashed var(--rn-border);font-size:13px;}
.rl-wrap .rd-rem-i:last-child{border-bottom:none;}
.rl-wrap .rd-rem-i .rn-ic{color:var(--rn-amber);}
/* detail: band + header cards */
.rl-wrap .rd-band{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding:16px 22px;margin-bottom:16px;border-radius:14px;background:#fff;border:1px solid var(--rn-border);}
.rl-wrap .rd-band-l{display:flex;align-items:center;gap:14px;min-width:0;}
.rl-wrap .rd-band-ic{width:44px;height:44px;border-radius:11px;background:var(--rn-accent-light);display:flex;align-items:center;justify-content:center;color:var(--rn-accent-dark);flex-shrink:0;}
.rl-wrap .rd-band-title{font-family:'Syne',sans-serif;font-size:18px;font-weight:700;color:var(--rn-ink);}
.rl-wrap .rd-band-crumb{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--rn-ink-soft);margin-top:2px;flex-wrap:wrap;}
.rl-wrap .rd-band-crumb .sep{opacity:.6;}
.rl-wrap .rd-band-crumb .cur{color:var(--rn-ink);font-weight:600;max-width:320px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.rl-wrap .rd-band-link{cursor:pointer;color:var(--rn-accent-dark);font-weight:600;}
.rl-wrap .rd-band-link:hover{text-decoration:underline;}
.rl-wrap .rd-band-actions{display:flex;gap:8px;flex-wrap:wrap;}
.rl-wrap .rd-band-actions .rn-pop{padding:8px;min-width:250px;}
.rl-wrap .rd-bbtn{display:inline-flex;align-items:center;gap:6px;font-family:'DM Sans',sans-serif;font-weight:600;font-size:13px;border-radius:9px;padding:8px 13px;cursor:pointer;border:1px solid var(--rn-border);background:#fff;color:var(--rn-ink);white-space:nowrap;}
.rl-wrap .rd-bbtn:hover{border-color:var(--rn-accent);color:var(--rn-accent-dark);}
.rl-wrap .rd-bbtn-solid{background:var(--rn-accent);color:#fff;border-color:var(--rn-accent);}
.rl-wrap .rd-bbtn-solid:hover{background:var(--rn-accent-dark);color:#fff;}
.rl-wrap .rd-hcards{display:grid;grid-template-columns:1.25fr 1fr;gap:16px;margin-bottom:16px;}
.rl-wrap .rd-hcard{background:#fff;border:1px solid var(--rn-border);border-radius:14px;padding:18px 20px;min-width:0;}
.rl-wrap .rd-hc-lbl{display:flex;align-items:center;gap:6px;font-size:11px;text-transform:uppercase;letter-spacing:.06em;font-weight:700;color:var(--rn-ink-soft);margin-bottom:8px;}
.rl-wrap .rd-hc-lbl .rn-ic{width:13px;height:13px;}
.rl-wrap .rd-hc-title{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
.rl-wrap .rd-hc-title h2{font-size:20px;font-weight:800;letter-spacing:-.01em;}
.rl-wrap .rd-hc-title h3{font-size:17px;font-weight:700;}
.rl-wrap .rd-hc-tags{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px;}
.rl-wrap .rd-meta-row{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:14px;padding-top:14px;border-top:1px solid var(--rn-border);}
.rl-wrap .rd-mi-l{font-size:11px;font-weight:700;color:var(--rn-ink-soft);text-transform:uppercase;letter-spacing:.04em;}
.rl-wrap .rd-mi-v{font-size:14px;font-weight:700;margin-top:3px;font-variant-numeric:tabular-nums;}
.rl-wrap .rd-cust-rows{margin-top:10px;}
.rl-wrap .rd-cust-row{display:flex;align-items:center;gap:8px;font-size:13px;padding:6px 0;}
.rl-wrap .rd-cust-row .rn-ic{width:14px;height:14px;color:var(--rn-ink-soft);}
.rl-wrap .rd-cust-row span.l{color:var(--rn-ink-soft);font-weight:600;min-width:72px;}
.rl-wrap .rd-cust-row b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.rl-wrap .rd-grid{display:grid;grid-template-columns:2fr 1fr;gap:16px;align-items:start;}
.rl-wrap .rd-clist{padding:6px 14px 12px;}
.rl-wrap .rd-crow{display:flex;gap:10px;padding:10px 4px;border-bottom:1px dashed var(--rn-border);}
.rl-wrap .rd-crow:last-child{border-bottom:none;}
.rl-wrap .rd-crow b{font-size:13px;display:flex;align-items:center;gap:6px;}
.rl-wrap .rd-crow .rd-av{width:34px;height:34px;font-size:12px;}
.rl-wrap .rd-crow.rd-poc .rd-av{background:var(--rn-green-bg);color:var(--rn-green);}
/* activity */
.rl-wrap .rd-tabs{display:flex;gap:2px;padding:0 10px;border-bottom:1px solid var(--rn-border);overflow-x:auto;}
.rl-wrap .rd-tab{border:none;background:transparent;font-family:'DM Sans',sans-serif;font-size:13px;font-weight:700;color:var(--rn-ink-soft);padding:13px 12px 11px;cursor:pointer;border-bottom:2px solid transparent;white-space:nowrap;}
.rl-wrap .rd-tab span{font-size:11px;background:var(--rn-gray-bg);border-radius:10px;padding:1px 7px;margin-left:3px;}
.rl-wrap .rd-tab.rd-on{color:var(--rn-accent-dark);border-bottom-color:var(--rn-accent);}
.rl-wrap .rd-tab.rd-on span{background:var(--rn-accent-light);color:var(--rn-accent-dark);}
.rl-wrap .rd-pane{display:none;padding:14px 18px 18px;}
.rl-wrap .rd-pane.rd-on{display:block;}
.rl-wrap .rd-act-bar{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;}
.rl-wrap .rd-seg{display:inline-flex;background:var(--rn-bg);border:1px solid var(--rn-border);border-radius:9px;padding:2px;}
.rl-wrap .rd-seg button{border:none;background:transparent;font-family:'DM Sans',sans-serif;font-size:12px;font-weight:700;color:var(--rn-ink-soft);padding:5px 11px;border-radius:7px;cursor:pointer;}
.rl-wrap .rd-seg button.rd-on{background:#fff;color:var(--rn-accent-dark);box-shadow:0 1px 3px rgba(21,26,44,.08);}
.rl-wrap .rd-add{display:flex;gap:6px;flex-wrap:wrap;}
.rl-wrap .rd-add button{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--rn-border);background:#fff;border-radius:8px;padding:6px 10px;font-family:'DM Sans',sans-serif;font-size:12px;font-weight:700;cursor:pointer;}
.rl-wrap .rd-add button:hover{border-color:var(--rn-accent);color:var(--rn-accent-dark);}
.rl-wrap .rd-add .rn-ic{width:13px;height:13px;}
.rl-wrap .rd-ev{display:flex;gap:12px;padding:10px 0;position:relative;}
.rl-wrap .rd-ev + .rd-ev::before{content:'';position:absolute;left:15px;top:-10px;height:20px;border-left:2px solid var(--rn-border);}
.rl-wrap .rd-ev-ic{width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:12px;font-weight:800;}
.rl-wrap .rd-ev-body{flex:1;min-width:0;border:1px solid var(--rn-border);border-radius:10px;padding:10px 12px;}
.rl-wrap .rd-ev-top{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;}
.rl-wrap .rd-ev-title{font-size:13px;font-weight:700;}
.rl-wrap .rd-ev-time{font-size:11.5px;color:var(--rn-ink-soft);font-weight:600;}
.rl-wrap .rd-ev-text{font-size:13px;color:var(--rn-ink-soft);margin-top:4px;line-height:1.45;}
.rl-wrap .rd-ev-text .rd-mention{color:var(--rn-accent-dark);font-weight:700;}
.rl-wrap .rd-ev-foot{display:flex;gap:8px;align-items:center;margin-top:8px;font-size:11.5px;color:var(--rn-ink-soft);font-weight:600;}
.rl-wrap .rd-pill{font-size:11px;font-weight:700;padding:2px 8px;border-radius:10px;}
.rl-wrap .rd-pill.sch{background:var(--rn-amber-bg);color:var(--rn-amber);}
.rl-wrap .rd-pill.cmp{background:var(--rn-green-bg);color:var(--rn-green);}
.rl-wrap .rd-ev-act{margin-left:auto;color:var(--rn-accent-dark);cursor:pointer;}
.rl-wrap .rd-empty{padding:26px 10px;text-align:center;color:var(--rn-ink-soft);font-size:13px;}
.rl-wrap .rd-cbox{border:1px solid var(--rn-border);border-radius:10px;padding:10px;margin-bottom:8px;}
.rl-wrap .rd-cbox textarea{width:100%;border:none;outline:none;resize:vertical;font-family:'DM Sans',sans-serif;font-size:13px;}
.rl-wrap .rd-cbox-foot{display:flex;justify-content:space-between;align-items:center;margin-top:6px;}
.rl-wrap .rd-drop{border:1.5px dashed var(--rn-border);border-radius:10px;padding:18px;text-align:center;font-size:13px;font-weight:600;color:var(--rn-ink-soft);cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:10px;}
.rl-wrap .rd-drop:hover{border-color:var(--rn-accent);color:var(--rn-accent-dark);background:var(--rn-accent-light);}
.rl-wrap .rd-file{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--rn-border);border-radius:10px;margin-bottom:8px;}
.rl-wrap .rd-file-ic{width:34px;height:34px;border-radius:8px;background:var(--rn-red-bg);color:var(--rn-red);font-size:10px;font-weight:800;display:flex;align-items:center;justify-content:center;}
/* modal */
.rl-wrap .rn-modal-bg{position:fixed;inset:0;background:rgba(21,26,44,.38);display:none;align-items:center;justify-content:center;z-index:60;padding:16px;}
.rl-wrap .rn-modal-bg.rn-open{display:flex;}
.rl-wrap .rn-modal{background:#fff;border-radius:14px;width:420px;max-width:100%;box-shadow:0 20px 50px rgba(21,26,44,.25);}
.rl-wrap .rn-modal-h{padding:16px 20px;border-bottom:1px solid var(--rn-border);display:flex;justify-content:space-between;align-items:center;}
.rl-wrap .rn-modal-h h3{font-size:15px;}
.rl-wrap .rn-modal-b{padding:16px 20px;}
.rl-wrap .rn-modal-f{padding:12px 20px;border-top:1px solid var(--rn-border);display:flex;justify-content:flex-end;gap:8px;}
.rl-wrap .rn-quick{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;}
.rl-wrap .rn-quick button{border:1px solid var(--rn-border);background:#fff;border-radius:20px;padding:5px 11px;font-size:12px;font-weight:700;cursor:pointer;font-family:'DM Sans',sans-serif;color:var(--rn-ink-soft);}
.rl-wrap .rn-quick button.rn-on,.rl-wrap .rn-quick button:hover{border-color:var(--rn-accent);color:var(--rn-accent-dark);background:var(--rn-accent-light);}
/* ===== WIZARD ===== */
.rl-wrap .rw-steps{display:flex;gap:0;padding:18px 22px;border-bottom:1px solid var(--rn-border);overflow-x:auto;}
.rl-wrap .rw-step{display:flex;align-items:center;gap:10px;flex:1;min-width:150px;cursor:pointer;}
.rl-wrap .rw-step:not(:last-child)::after{content:'';flex:1;height:2px;background:var(--rn-border);margin:0 10px;}
.rl-wrap .rw-step.rw-done:not(:last-child)::after{background:var(--rn-green);}
.rl-wrap .rw-n{width:28px;height:28px;border-radius:50%;border:2px solid var(--rn-border);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;color:var(--rn-ink-soft);flex-shrink:0;background:#fff;}
.rl-wrap .rw-step.rw-now .rw-n{border-color:var(--rn-accent);color:var(--rn-accent-dark);background:var(--rn-accent-light);}
.rl-wrap .rw-step.rw-done .rw-n{border-color:var(--rn-green);background:var(--rn-green);color:#fff;}
.rl-wrap .rw-step b{font-size:13px;white-space:nowrap;}
.rl-wrap .rw-step small{display:block;font-size:11.5px;color:var(--rn-ink-soft);font-weight:500;white-space:nowrap;}
.rl-wrap .rw-panel{display:none;padding:20px 22px 8px;}
.rl-wrap .rw-panel.rw-on{display:block;}
.rl-wrap .rw-grid{display:grid;grid-template-columns:1fr 1fr;gap:0 24px;}
.rl-wrap .rw-f{margin-bottom:14px;}
.rl-wrap .rw-f-full{grid-column:1/-1;}
.rl-wrap .rw-f label{display:block;font-size:12px;font-weight:700;color:var(--rn-ink-soft);margin-bottom:6px;}
.rl-wrap .rw-f label .req{color:var(--rn-red);}
.rl-wrap .rw-f input,.rl-wrap .rw-f select,.rl-wrap .rw-f textarea{width:100%;padding:9px 11px;border:1px solid var(--rn-border);border-radius:8px;font-family:'DM Sans',sans-serif;font-size:13.5px;color:var(--rn-ink);background:#fff;outline:none;}
.rl-wrap .rw-f input:focus,.rl-wrap .rw-f select:focus,.rl-wrap .rw-f textarea:focus{border-color:var(--rn-accent);box-shadow:0 0 0 3px var(--rn-accent-light);}
.rl-wrap .rw-f input[readonly]{background:var(--rn-bg);color:var(--rn-ink-soft);}
.rl-wrap .rw-f.rw-bad input,.rl-wrap .rw-f.rw-bad select{border-color:var(--rn-red);background:var(--rn-red-bg);}
.rl-wrap .rw-err{font-size:11.5px;color:var(--rn-red);margin-top:4px;display:none;}
.rl-wrap .rw-f.rw-bad .rw-err{display:block;}
.rl-wrap .rw-src{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:16px;}
.rl-wrap .rw-src label{border:1.5px solid var(--rn-border);border-radius:12px;padding:12px;cursor:pointer;display:flex;gap:10px;align-items:flex-start;}
.rl-wrap .rw-src label:hover{border-color:var(--rn-accent);}
.rl-wrap .rw-src input{accent-color:var(--rn-accent);margin-top:2px;}
.rl-wrap .rw-src label.rw-on{border-color:var(--rn-accent);background:var(--rn-accent-light);}
.rl-wrap .rw-src b{font-size:13px;display:block;}
.rl-wrap .rw-src small{font-size:12px;color:var(--rn-ink-soft);}
.rl-wrap .rw-hint{font-size:12px;color:var(--rn-ink-soft);background:var(--rn-bg);border:1px solid var(--rn-border);border-radius:10px;padding:10px 12px;margin-bottom:14px;}
.rl-wrap .rw-amt{display:flex;justify-content:space-between;align-items:center;background:var(--rn-accent-light);border-radius:10px;padding:12px 14px;margin-bottom:14px;}
.rl-wrap .rw-amt span{font-size:12.5px;font-weight:700;color:var(--rn-ink-soft);}
.rl-wrap .rw-amt b{font-family:'Syne',sans-serif;font-size:20px;color:var(--rn-accent-dark);}
.rl-wrap .rw-ct{border:1px solid var(--rn-border);border-radius:12px;padding:12px 12px 0;margin-bottom:10px;position:relative;}
.rl-wrap .rw-ct-h{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;}
.rl-wrap .rw-ct-h b{font-size:13px;}
.rl-wrap .rw-ct-h label{font-size:12px;font-weight:700;color:var(--rn-green);display:flex;align-items:center;gap:5px;cursor:pointer;}
.rl-wrap .rw-ct-del{border:none;background:var(--rn-red-bg);color:var(--rn-red);border-radius:7px;width:26px;height:26px;cursor:pointer;display:flex;align-items:center;justify-content:center;margin-left:10px;}
.rl-wrap .rw-addrow{display:inline-flex;align-items:center;gap:6px;color:var(--rn-accent-dark);font-weight:700;font-size:13px;cursor:pointer;margin-bottom:12px;}
.rl-wrap .rw-review{display:grid;grid-template-columns:1fr 1fr;gap:14px;}
.rl-wrap .rw-rcard{border:1px solid var(--rn-border);border-radius:12px;padding:12px 14px;}
.rl-wrap .rw-rcard h4{font-size:12.5px;display:flex;justify-content:space-between;margin-bottom:6px;}
.rl-wrap .rw-rcard h4 span{font-family:'DM Sans',sans-serif;font-size:12px;color:var(--rn-accent-dark);cursor:pointer;font-weight:700;}
.rl-wrap .rw-foot{display:flex;justify-content:space-between;align-items:center;padding:14px 22px;border-top:1px solid var(--rn-border);background:#fbfcfe;border-radius:0 0 14px 14px;margin-top:8px;}
.rl-wrap .rn-toast{position:fixed;bottom:24px;left:50%;transform:translateX(-50%) translateY(10px);background:var(--rn-ink);color:#fff;padding:11px 20px;border-radius:9px;font-size:13px;font-weight:600;opacity:0;pointer-events:none;transition:all .25s;z-index:70;}
.rl-wrap .rn-toast.rn-show{opacity:1;transform:translateX(-50%) translateY(0);}
@media(max-width:980px){
.rl-wrap .rn-stats{grid-template-columns:repeat(2,1fr);}
.rl-wrap .rd-layout,.rl-wrap .rd-grid,.rl-wrap .rd-hcards{grid-template-columns:1fr;}
.rl-wrap .rd-side{position:static;}
}
@media(max-width:560px){
.rl-wrap .rd-meta-row{grid-template-columns:repeat(2,1fr);}
}
@media(max-width:700px){
.rl-wrap .rd-pair,.rl-wrap .rd-contacts,.rl-wrap .rw-grid,.rl-wrap .rw-review,.rl-wrap .rw-src{grid-template-columns:1fr;}
.rl-wrap .rn-table thead{display:none;}
.rl-wrap .rn-table tbody td{display:block;border:none;padding:3px 14px;}
.rl-wrap .rn-table tbody tr{display:block;border-bottom:1px solid var(--rn-border);padding:8px 0;}
.rl-wrap .rn-multi{width:100%;}
}
 
/* ---------- Frappe page integration ---------- */
.rl-wrap{background:#fff;padding:20px 24px 50px;min-height:100%;}
.rl-wrap .rn-pop{color:var(--rn-ink);font-weight:500;cursor:default;text-align:left;}
.rl-wrap .rn-table tbody tr td.rn-c-cb{cursor:default;}
.rl-wrap .rn-btn[disabled]{opacity:.45;cursor:not-allowed;}
.rl-wrap .rd-link-off{opacity:.5;cursor:default;}
.rl-wrap .rd-rem-i .rd-rem-done{margin-left:auto;font-size:12px;font-weight:700;color:var(--rn-accent-dark);cursor:pointer;}
.rl-wrap .rd-rem-i .rd-rem-done:hover{text-decoration:underline;}
.rl-wrap a.rd-file{text-decoration:none;color:var(--rn-ink);}
.rl-wrap a.rd-file:hover{border-color:var(--rn-accent);}
.rl-wrap .rd-ev-text p{margin:0;}
.rl-wrap .rd-ev-text .mention{color:var(--rn-accent-dark);font-weight:700;}
.rl-wrap .rd-cbox{position:relative;}
.rl-wrap .rd-mention-list{display:none;position:absolute;left:10px;top:58px;z-index:20;background:#fff;border:1px solid var(--rn-border);border-radius:10px;box-shadow:0 10px 26px rgba(21,26,44,.14);min-width:240px;padding:4px;}
.rl-wrap .rd-mention-list.rn-open{display:block;}
.rl-wrap .rd-mention-i{padding:7px 10px;border-radius:7px;font-size:13px;cursor:pointer;}
.rl-wrap .rd-mention-i small{display:block;color:var(--rn-ink-soft);font-size:11.5px;}
.rl-wrap .rd-mention-i:hover,.rl-wrap .rd-mention-i.rd-on{background:var(--rn-accent-light);color:var(--rn-accent-dark);}
.rl-wrap .rn-loading{padding:40px 20px;text-align:center;color:var(--rn-ink-soft);}
 
/* Frappe controls inside the wizard */
.rl-wrap .rw-f .frappe-control{margin-bottom:0;}
.rl-wrap .rw-f .control-label{font-size:12px;font-weight:700;color:var(--rn-ink-soft);padding-right:0;margin-bottom:6px;}
.rl-wrap .rw-f .form-control{border:1px solid var(--rn-border);border-radius:8px;background:#fff;font-family:'DM Sans',sans-serif;font-size:13.5px;color:var(--rn-ink);height:38px;box-shadow:none;}
.rl-wrap .rw-f .form-control:focus{border-color:var(--rn-accent);box-shadow:0 0 0 3px var(--rn-accent-light);}
.rl-wrap .rw-f.rw-bad .form-control{border-color:var(--rn-red);background:var(--rn-red-bg);}
.rl-wrap .rw-f .help-box{display:none;}
.rl-wrap .rw-ct .rw-f{margin-bottom:12px;}
.rl-wrap [data-src-only]{display:none;}
.rl-wrap [data-src-only].rw-show{display:block;}
 
/* reminder dialog quick picks (dialog renders outside .rl-wrap) */
.rl-quick{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px;}
.rl-quick button{border:1px solid #e3e7f0;background:#fff;border-radius:20px;padding:5px 11px;font-size:12px;font-weight:700;cursor:pointer;color:#5b6478;}
.rl-quick button.rl-on,.rl-quick button:hover{border-color:#3b7ef8;color:#2f4de0;background:#eaf1ff;}