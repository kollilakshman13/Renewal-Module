<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1.0"/>
<title>Escalate to Vendor — AssetIQ</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet"/>
<style>
:root{
  --ink:#0f1117;--ink2:#1e2230;--ink3:#2d3348;
  --mid:#4a5268;--muted:#6e7a94;--ghost:#98a2b8;
  --line:#e4e7ef;--line2:#edf0f7;--bg:#f7f8fc;
  --sf:#ffffff;--sf2:#f4f5fa;--sf3:#eceef5;
  --blue:#2563eb;--blue2:#1d4ed8;--bt:rgba(37,99,235,.09);--bt2:rgba(37,99,235,.18);
  --green:#0f7a56;--gt:rgba(15,122,86,.09);--gr:rgba(15,122,86,.22);
  --amber:#b45309;--at:rgba(180,83,9,.09);--ar:rgba(180,83,9,.2);
  --red:#c0392b;--rt:rgba(192,57,43,.08);--rr:rgba(192,57,43,.2);
  --pur:#5b21b6;--pt:rgba(91,33,182,.09);
  --teal:#0f6e8a;--tt:rgba(15,110,138,.09);
  --fh:'Inter',sans-serif;--fm:'JetBrains Mono',monospace;
  --r:8px;--rs:5px;--rl:12px;
  --sh0:0 1px 2px rgba(15,17,23,.06);
  --sh1:0 1px 4px rgba(15,17,23,.07),0 4px 16px rgba(15,17,23,.06);
  --sh2:0 4px 12px rgba(15,17,23,.08),0 16px 48px rgba(15,17,23,.12);
  --sh3:0 8px 24px rgba(15,17,23,.1),0 32px 80px rgba(15,17,23,.18);
}
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
body{font-family:var(--fh);background:var(--bg);color:var(--ink);font-size:13px;line-height:1.55;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px;}
@keyframes bd{from{opacity:0}to{opacity:1}}
@keyframes mu{from{opacity:0;transform:translateY(12px) scale(.98)}to{opacity:1;transform:translateY(0) scale(1)}}
@keyframes si{from{opacity:0;transform:translateX(16px)}to{opacity:1;transform:translateX(0)}}
@keyframes sb{from{opacity:0;transform:translateX(-16px)}to{opacity:1;transform:translateX(0)}}
@keyframes ck{0%{stroke-dashoffset:40}100%{stroke-dashoffset:0}}
@keyframes pp{0%,100%{opacity:1}50%{opacity:.4}}

/* BACKDROP */
.bd{position:fixed;inset:0;background:rgba(10,12,20,.62);display:grid;place-items:center;z-index:100;animation:bd .18s ease;padding:20px;backdrop-filter:blur(3px);}

/* MODAL */
.modal{width:860px;max-width:100%;max-height:92vh;background:var(--sf);border-radius:var(--rl);box-shadow:var(--sh3);display:flex;flex-direction:column;overflow:hidden;animation:mu .28s cubic-bezier(.2,1,.4,1) both;border:1px solid var(--line);}

/* HEAD */
.mh{display:flex;align-items:stretch;border-bottom:1px solid var(--line);flex-shrink:0;background:var(--sf);}
.mh-left{padding:14px 18px;display:flex;align-items:center;gap:12px;flex:1;}
.mh-ico{width:34px;height:34px;border-radius:8px;background:var(--ink);display:flex;align-items:center;justify-content:center;flex-shrink:0;}
.mh-ico svg{width:17px;height:17px;stroke:#fff;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;}
.mh-title{font-size:14.5px;font-weight:700;color:var(--ink);letter-spacing:-.2px;}
.mh-sub{font-size:11.5px;color:var(--ghost);margin-top:1px;}
.mh-ctx{display:flex;align-items:center;gap:8px;padding:8px 16px;border-left:1px solid var(--line);background:var(--sf2);}
.ctx-id{font-family:var(--fm);font-size:11px;font-weight:500;color:var(--blue);background:var(--bt);padding:3px 8px;border-radius:4px;white-space:nowrap;}
.ctx-sep{color:var(--line);font-size:14px;}
.ctx-title{font-size:12px;color:var(--muted);max-width:200px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ctx-badge{font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:3px;background:var(--rt);color:var(--red);white-space:nowrap;}
.mh-close{width:42px;border:none;border-left:1px solid var(--line);background:transparent;cursor:pointer;color:var(--ghost);transition:all .12s;display:flex;align-items:center;justify-content:center;flex-shrink:0;}
.mh-close:hover{background:var(--sf2);color:var(--ink);}
.mh-close svg{width:15px;height:15px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;}

/* STEP RAIL */
.step-rail{display:flex;align-items:stretch;background:var(--sf2);border-bottom:1px solid var(--line);flex-shrink:0;}
.sr{display:flex;align-items:center;gap:9px;padding:10px 16px;flex:1;position:relative;transition:background .12s;border-right:1px solid var(--line);}
.sr:last-child{border-right:none;}
.sr.done{background:var(--sf);}
.sr.active{background:var(--sf);}
.sr-num{width:20px;height:20px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;flex-shrink:0;transition:all .2s;}
.sr.pending .sr-num{background:var(--sf3);color:var(--ghost);border:1.5px solid var(--line);}
.sr.active .sr-num{background:var(--blue);color:#fff;}
.sr.done .sr-num{background:var(--green);color:#fff;}
.sr-lbl{font-size:11.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.sr.pending .sr-lbl{color:var(--ghost);}
.sr.active .sr-lbl{color:var(--blue);}
.sr.done .sr-lbl{color:var(--green);}
.sr-sub{font-size:10px;color:var(--ghost);margin-top:1px;white-space:nowrap;}
.sr-bar{position:absolute;bottom:0;left:0;right:0;height:2px;}
.sr.active .sr-bar{background:var(--blue);}
.sr.done .sr-bar{background:var(--green);}

/* BODY */
.mbody{flex:1;overflow-y:auto;display:flex;min-height:0;}
.mbody::-webkit-scrollbar{width:4px;}
.mbody::-webkit-scrollbar-thumb{background:var(--line2);border-radius:10px;}

/* MAIN COL */
.mc{flex:1;padding:18px 20px;display:flex;flex-direction:column;gap:14px;min-width:0;overflow-y:auto;}
.mc::-webkit-scrollbar{width:4px;}
.mc::-webkit-scrollbar-thumb{background:var(--line2);border-radius:10px;}
.mc.on{animation:si .2s cubic-bezier(.2,1,.4,1) both;}
.mc.back{animation:sb .2s cubic-bezier(.2,1,.4,1) both;}

/* SIDEBAR */
.spanel{width:220px;flex-shrink:0;border-left:1px solid var(--line);background:var(--sf2);display:flex;flex-direction:column;overflow-y:auto;}
.spanel::-webkit-scrollbar{width:4px;}
.spanel::-webkit-scrollbar-thumb{background:var(--line2);border-radius:10px;}
.sp-sec{padding:12px 14px;border-bottom:1px solid var(--line);}
.sp-lbl{font-size:9.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--ghost);margin-bottom:8px;}
.sp-row{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:6px;}
.sp-row:last-child{margin-bottom:0;}
.sp-k{font-size:11.5px;color:var(--ghost);flex-shrink:0;}
.sp-v{font-size:11.5px;font-weight:600;color:var(--ink);text-align:right;}
.sp-v.mono{font-family:var(--fm);font-size:10.5px;color:var(--blue);}
.sp-v.ok{color:var(--green);}
.sp-v.wn{color:var(--amber);}
.sp-v.dg{color:var(--red);}
.sp-v.ac{color:var(--blue);}
.sp-vcard{display:flex;align-items:center;gap:8px;padding:8px 10px;background:var(--sf);border:1px solid var(--line);border-radius:var(--r);margin-bottom:8px;}
.sp-vlogo{width:24px;height:24px;border-radius:6px;display:flex;align-items:center;justify-content:center;font-family:var(--fm);font-size:8.5px;font-weight:700;color:#fff;flex-shrink:0;}
.sp-vnm{font-size:12px;font-weight:600;color:var(--ink);}
.sp-vtp{font-size:10.5px;color:var(--ghost);}
.sp-empty{font-size:11.5px;color:var(--ghost);font-style:italic;}
.sla-t{width:100%;border-collapse:collapse;}
.sla-t td{padding:3px 0;font-size:11px;}
.sla-t td:last-child{text-align:right;font-weight:600;}

/* SECTION */
.sec-h{display:flex;align-items:center;justify-content:space-between;}
.sec-lbl{font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--ghost);}
.req{color:var(--red);}
.div{height:1px;background:var(--line);margin:2px 0;}

/* FORM */
.row2{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
.row3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:9px;}
.span2{grid-column:1/-1;}
.fg{display:flex;flex-direction:column;gap:4px;}
.fl{font-size:11.5px;font-weight:600;color:var(--mid);}
.fhint{font-size:11px;color:var(--ghost);margin-top:2px;}
.fi,.si,.ta{font-family:var(--fh);font-size:12.5px;color:var(--ink);background:var(--sf);border:1px solid var(--line);border-radius:var(--rs);outline:none;transition:border-color .12s,box-shadow .12s;width:100%;}
.fi{padding:7px 10px;}
.fi:focus{border-color:var(--blue);box-shadow:0 0 0 3px var(--bt);}
.fi::placeholder{color:var(--ghost);}
.si{padding:7px 26px 7px 10px;appearance:none;cursor:pointer;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='11' height='11' viewBox='0 0 24 24' fill='none' stroke='%2398a2b8' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 8px center;}
.si:focus{border-color:var(--blue);box-shadow:0 0 0 3px var(--bt);}
.ta{padding:8px 10px;resize:vertical;line-height:1.6;min-height:80px;}
.ta:focus{border-color:var(--blue);box-shadow:0 0 0 3px var(--bt);}
.ta::placeholder{color:var(--ghost);}
.pw-w{position:relative;}
.pw-w .fi{padding-right:32px;}
.pw-btn{position:absolute;right:8px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;color:var(--ghost);display:flex;transition:color .12s;}
.pw-btn:hover{color:var(--mid);}
.pw-btn svg{width:14px;height:14px;stroke:currentColor;fill:none;stroke-width:2;}
.char-ct{font-size:11px;color:var(--ghost);text-align:right;margin-top:3px;}

/* VENDOR */
.vgrid{display:grid;grid-template-columns:1fr 1fr;gap:7px;}
.vcard{display:flex;align-items:center;gap:11px;padding:10px 12px;border:1px solid var(--line);border-radius:var(--r);cursor:pointer;transition:all .13s;background:var(--sf);}
.vcard:hover{border-color:var(--blue);background:var(--bt);}
.vcard.sel{border-color:var(--blue);background:var(--bt);box-shadow:0 0 0 2px var(--bt2);}
.vcard.sel .vnm{color:var(--blue);}
.vlogo{width:32px;height:32px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-family:var(--fm);font-size:10px;font-weight:700;color:#fff;flex-shrink:0;}
.vnm{font-size:12.5px;font-weight:600;color:var(--ink);}
.vtp{font-size:11px;color:var(--ghost);margin-top:1px;}
.vtags{display:flex;gap:4px;margin-top:4px;flex-wrap:wrap;}
.vtag{font-size:9px;font-weight:700;padding:1px 6px;border-radius:3px;letter-spacing:.03em;}
.vchk{margin-left:auto;width:16px;height:16px;border-radius:50%;border:1.5px solid var(--line);display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:all .13s;background:var(--sf);}
.vcard.sel .vchk{border-color:var(--blue);background:var(--blue);}
.vdot{width:5px;height:5px;border-radius:50%;background:#fff;display:none;}
.vcard.sel .vdot{display:block;}

/* TYPES */
.tgrid{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;}
.tc{display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 8px 10px;border:1px solid var(--line);border-radius:var(--r);cursor:pointer;transition:all .13s;background:var(--sf);text-align:center;}
.tc:hover{border-color:var(--blue);transform:translateY(-1px);box-shadow:var(--sh1);}
.tc.sel{border-color:var(--blue);background:var(--bt);transform:translateY(-1px);box-shadow:var(--sh1);}
.tc-ico{width:34px;height:34px;border-radius:8px;display:flex;align-items:center;justify-content:center;}
.tc-ico svg{width:17px;height:17px;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;}
.tc-nm{font-size:11.5px;font-weight:600;color:var(--ink);}
.tc.sel .tc-nm{color:var(--blue);}
.tc-sub{font-size:10px;color:var(--ghost);}

/* PRIORITY */
.prow{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;}
.pb{padding:8px 5px;border:1px solid var(--line);border-radius:var(--rs);text-align:center;cursor:pointer;transition:all .12s;background:var(--sf);}
.pb:hover{border-color:var(--mid);}
.pb-em{font-size:13px;}
.pb-nm{font-size:11px;font-weight:600;color:var(--ink);margin-top:2px;}
.pb-sl{font-size:9.5px;color:var(--ghost);}
.plo.sel{border-color:var(--green);background:var(--gt);}
.plo.sel .pb-nm{color:var(--green);}
.pmd.sel{border-color:var(--amber);background:var(--at);}
.pmd.sel .pb-nm{color:var(--amber);}
.phi.sel{border-color:var(--red);background:var(--rt);}
.phi.sel .pb-nm,.pcr.sel .pb-nm{color:var(--red);}
.pcr.sel{border-color:var(--red);background:rgba(139,0,0,.06);}

/* STATUS */
.stlist{display:flex;flex-direction:column;gap:5px;}
.so{display:flex;align-items:center;gap:11px;padding:9px 12px;border:1px solid var(--line);border-radius:var(--r);cursor:pointer;transition:all .13s;background:var(--sf);}
.so:hover{border-color:var(--blue);background:var(--bt);}
.so.sel{border-color:var(--blue);background:var(--bt);}
.so.sel .so-nm{color:var(--blue);}
.so-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0;}
.so-nm{font-size:12.5px;font-weight:600;color:var(--ink);}
.so-desc{font-size:11px;color:var(--ghost);margin-top:1px;}
.so-radio{width:15px;height:15px;border-radius:50%;border:1.5px solid var(--line);margin-left:auto;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:var(--sf);transition:all .13s;}
.so.sel .so-radio{border-color:var(--blue);background:var(--blue);}
.so-rdot{width:5px;height:5px;border-radius:50%;background:#fff;display:none;}
.so.sel .so-rdot{display:block;}

/* CONTACTS */
.cbox{border:1px solid var(--line);border-radius:var(--r);overflow:hidden;}
.cb-head{display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:var(--sf2);border-bottom:1px solid var(--line);}
.cb-title{font-size:11.5px;font-weight:600;color:var(--ink);}
.crow{display:flex;align-items:center;gap:9px;padding:9px 12px;border-bottom:1px solid var(--line);}
.crow:last-child{border-bottom:none;}
.cav{width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;color:#fff;flex-shrink:0;}
.cnm{font-size:12.5px;font-weight:600;color:var(--ink);}
.cmeta{font-size:11px;color:var(--ghost);display:flex;align-items:center;gap:6px;margin-top:2px;flex-wrap:wrap;}
.cmeta svg{width:10px;height:10px;stroke:currentColor;fill:none;stroke-width:2;flex-shrink:0;}
.cacts{margin-left:auto;display:flex;align-items:center;gap:4px;}
.ib{width:25px;height:25px;border-radius:var(--rs);border:1px solid var(--line);background:transparent;cursor:pointer;display:flex;align-items:center;justify-content:center;color:var(--ghost);transition:all .12s;}
.ib:hover{background:var(--sf2);color:var(--ink);}
.ib.del:hover{background:var(--rt);color:var(--red);border-color:var(--rr);}
.ib svg{width:11px;height:11px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;}
.poc{display:flex;align-items:center;gap:4px;font-size:11px;font-weight:600;color:var(--mid);cursor:pointer;}
.poc input{width:13px;height:13px;cursor:pointer;accent-color:var(--blue);}

/* NOTES */
.note-empty{text-align:center;padding:20px;background:var(--sf2);border-radius:var(--r);border:1px dashed var(--line2);}
.note-empty svg{width:26px;height:26px;stroke:var(--ghost);fill:none;stroke-width:1.5;margin-bottom:6px;}
.note-empty p{font-size:11.5px;color:var(--ghost);}
.ncard{display:flex;align-items:flex-start;gap:9px;padding:10px 12px;background:var(--sf2);border:1px solid var(--line);border-radius:var(--r);margin-bottom:6px;animation:si .18s ease both;}
.nav{width:26px;height:26px;border-radius:50%;background:var(--bt);display:flex;align-items:center;justify-content:center;font-size:9.5px;font-weight:700;color:var(--blue);flex-shrink:0;}
.nbody{flex:1;min-width:0;}
.nmeta{font-size:10.5px;color:var(--ghost);margin-bottom:3px;display:flex;align-items:center;gap:5px;}
.ntxt{font-size:12.5px;color:var(--mid);line-height:1.55;}
.ndel{background:none;border:none;cursor:pointer;color:var(--ghost);padding:2px;border-radius:4px;transition:all .12s;display:flex;align-items:center;}
.ndel:hover{color:var(--red);background:var(--rt);}
.ndel svg{width:11px;height:11px;stroke:currentColor;fill:none;stroke-width:2;}
.note-row{display:flex;gap:7px;align-items:flex-end;margin-top:8px;}
.note-row .ta{min-height:58px;flex:1;}

/* REVIEW */
.rv-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;}
.rvc{background:var(--sf2);border:1px solid var(--line);border-radius:var(--r);padding:10px 12px;}
.rvc-lbl{font-size:9.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--ghost);margin-bottom:4px;}
.rvc-val{font-size:13px;font-weight:600;color:var(--ink);}
.rvc-sub{font-size:11px;color:var(--ghost);margin-top:1px;}
.rv-desc{background:var(--sf2);border:1px solid var(--line);border-radius:var(--r);padding:10px 12px;margin-bottom:10px;}
.rv-desc-lbl{font-size:9.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--ghost);margin-bottom:5px;}
.rv-desc-txt{font-size:12px;color:var(--mid);line-height:1.6;}
.warn-strip{display:flex;align-items:flex-start;gap:8px;padding:9px 11px;background:var(--at);border:1px solid var(--ar);border-radius:var(--r);}
.warn-strip svg{width:13px;height:13px;stroke:var(--amber);fill:none;stroke-width:2;flex-shrink:0;margin-top:1px;}
.warn-strip p{font-size:11.5px;color:var(--amber);line-height:1.5;}

/* BADGES */
.bdg{display:inline-flex;align-items:center;padding:1.5px 7px;border-radius:3px;font-size:11px;font-weight:600;}
.b-ok{background:var(--gt);color:var(--green);}
.b-wn{background:var(--at);color:var(--amber);}
.b-dg{background:var(--rt);color:var(--red);}
.b-ac{background:var(--bt);color:var(--blue);}
.b-pu{background:var(--pt);color:var(--pur);}
.b-mu{background:var(--sf3);color:var(--mid);}

/* FOOTER */
.mfoot{display:flex;align-items:center;justify-content:space-between;padding:11px 18px;border-top:1px solid var(--line);background:var(--sf2);flex-shrink:0;}
.mf-prog{display:flex;align-items:center;gap:10px;}
.mf-step{font-size:11px;color:var(--ghost);}
.pm{width:100px;height:4px;background:var(--sf3);border-radius:10px;overflow:hidden;}
.pm-fill{height:100%;background:linear-gradient(90deg,var(--blue),#60a5fa);border-radius:10px;transition:width .4s cubic-bezier(.4,0,.2,1);}
.mf-right{display:flex;gap:6px;}
.btn{display:inline-flex;align-items:center;gap:5px;padding:7px 14px;border-radius:var(--rs);font-family:var(--fh);font-size:12.5px;font-weight:600;cursor:pointer;border:1px solid var(--line);background:var(--sf);color:var(--mid);transition:all .12s;}
.btn svg{width:12px;height:12px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;}
.btn:hover{background:var(--sf2);border-color:var(--line2);color:var(--ink);}
.btn-blue{background:var(--blue);color:#fff;border-color:var(--blue);}
.btn-blue:hover{background:var(--blue2);border-color:var(--blue2);color:#fff;}
.btn-green{background:var(--green);color:#fff;border-color:var(--green);}
.btn-green:hover{background:#0b6347;border-color:#0b6347;color:#fff;}
.btn-sm{padding:6px 10px;font-size:11.5px;}

/* SUCCESS */
.suc-pane{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:32px 28px;text-align:center;flex:1;}
.suc-ring{width:60px;height:60px;border-radius:50%;background:var(--gt);border:2px solid var(--gr);display:flex;align-items:center;justify-content:center;margin-bottom:13px;}
.suc-ring svg{width:26px;height:26px;stroke:var(--green);fill:none;stroke-width:2.5;stroke-linecap:round;stroke-dasharray:40;stroke-dashoffset:40;animation:ck .42s .22s ease both;}
.suc-ref{font-family:var(--fm);font-size:17px;font-weight:700;color:var(--blue);margin-bottom:5px;}
.suc-title{font-size:16px;font-weight:700;color:var(--ink);margin-bottom:5px;letter-spacing:-.2px;}
.suc-sub{font-size:12.5px;color:var(--muted);max-width:360px;line-height:1.65;margin-bottom:18px;}
.suc-table{width:100%;max-width:380px;border:1px solid var(--line);border-radius:var(--r);overflow:hidden;margin-bottom:18px;}
.str{display:flex;justify-content:space-between;align-items:center;padding:8px 13px;border-bottom:1px solid var(--line);font-size:12px;}
.str:last-child{border-bottom:none;}
.str .sk{color:var(--ghost);}
.str .sv{font-weight:600;color:var(--ink);}
.suc-acts{display:flex;gap:7px;justify-content:center;}

/* TOAST */
.toast-el{position:fixed;bottom:18px;right:18px;background:var(--ink);color:#fff;padding:9px 14px;border-radius:var(--r);display:flex;align-items:center;gap:7px;font-size:12.5px;font-weight:500;box-shadow:var(--sh2);z-index:300;animation:mu .2s ease both;}
.toast-el.h{display:none;}
.toast-el svg{width:12px;height:12px;stroke:#4ade80;fill:none;stroke-width:2.5;flex-shrink:0;}

/* VENDOR CONTEXT BAR */
.vctx{display:flex;align-items:center;gap:9px;padding:8px 11px;background:var(--bt);border:1px solid var(--bt2);border-radius:var(--r);}
.vctx-logo{width:26px;height:26px;border-radius:6px;display:flex;align-items:center;justify-content:center;font-family:var(--fm);font-size:8.5px;font-weight:700;color:#fff;flex-shrink:0;}
.vctx-nm{font-size:12.5px;font-weight:600;color:var(--blue);}
.vctx-tp{font-size:11px;color:var(--mid);}
</style>
</head>
<body>

<div class="bd" id="bd">
<div class="modal" id="modal">

  <!-- HEAD -->
  <div class="mh">
    <div class="mh-left">
      <div class="mh-ico">
        <svg viewBox="0 0 24 24"><path d="M18.36 6.64a9 9 0 11-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>
      </div>
      <div>
        <div class="mh-title">Escalate to Vendor</div>
        <div class="mh-sub">Raise an OEM support case — structured 5-step workflow</div>
      </div>
    </div>
    <div class="mh-ctx">
      <span class="ctx-id">TKT-2841</span>
      <span class="ctx-sep">|</span>
      <span class="ctx-title">Dell Latitude 5540 — battery not charging, overheating</span>
      <span class="ctx-badge">High Priority</span>
    </div>
    <button class="mh-close" onclick="closeModal()" aria-label="Close">
      <svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
    </button>
  </div>

  <!-- STEP RAIL -->
  <div class="step-rail" id="step-rail"></div>

  <!-- BODY -->
  <div class="mbody">
    <div class="mc" id="mc"></div>
    <div class="spanel" id="spanel"></div>
  </div>

  <!-- FOOT -->
  <div class="mfoot">
    <div class="mf-prog">
      <span class="mf-step" id="step-lbl">Step 1 of 5</span>
      <div class="pm"><div class="pm-fill" id="pm-fill" style="width:0%;"></div></div>
    </div>
    <div class="mf-right">
      <button class="btn" id="btn-back" onclick="goBack()" style="display:none;">
        <svg viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6"/></svg>Back
      </button>
      <button class="btn" onclick="closeModal()">Cancel</button>
      <button class="btn btn-blue" id="btn-next" onclick="goNext()">
        Next<svg viewBox="0 0 24 24"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
      </button>
    </div>
  </div>

</div>
</div>

<div class="toast-el h" id="toast-el">
  <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
  <span id="toast-msg"></span>
</div>

<script>
let cur=1,anim='';
let sV=null,sT='hw',sP='hi',sSt='open',notes=[],descTxt='';
let cRef='VEN-2025-'+String(Math.floor(1000+Math.random()*8999));

const STEPS=[
  {n:1,lbl:'Vendor selection',sub:'OEM / partner'},
  {n:2,lbl:'Portal & contacts',sub:'Credentials & POC'},
  {n:3,lbl:'Escalation details',sub:'Type, priority & case'},
  {n:4,lbl:'Status & notes',sub:'State & comm. log'},
  {n:5,lbl:'Review & submit',sub:'Confirm & raise'},
];

const VENDORS={
  oem:[
    {id:'dell',nm:'Dell Technologies',tp:'OEM Hardware',col:'#0076CE',ini:'D',tags:['ProSupport','HW'],url:'https://support.dell.com'},
    {id:'cisco',nm:'Cisco Systems',tp:'Network OEM',col:'#049FD9',ini:'C',tags:['TAC','Network'],url:'https://tools.cisco.com/ServiceRequestTool'},
    {id:'hp',nm:'HP Inc.',tp:'OEM Hardware',col:'#0096D6',ini:'HP',tags:['HPCare','HW'],url:'https://support.hp.com'},
    {id:'microsoft',nm:'Microsoft',tp:'Software / Cloud',col:'#00A4EF',ini:'MS',tags:['Azure','SW'],url:'https://support.microsoft.com'},
    {id:'fortinet',nm:'Fortinet',tp:'Security OEM',col:'#EE3124',ini:'FT',tags:['FortiCare','Sec'],url:'https://support.fortinet.com'},
  ],
  partner:[
    {id:'bytemail',nm:'Bytemail',tp:'Partner / OEM support',col:'#5b21b6',ini:'BY',tags:['Partner'],url:''},
    {id:'acer',nm:'Acer India Pvt Ltd',tp:'Supplier partner',col:'#0f7a56',ini:'A',tags:['Partner','Supplier'],url:'https://support.acer.com'},
  ]
};
const AV=[...VENDORS.oem,...VENDORS.partner];

const TYPES=[
  {id:'hw',nm:'Hardware replacement',sub:'Physical swap',bg:'#eff6ff',sc:'#2563eb',
   ico:'<path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z"/>'},
  {id:'visit',nm:'On-site visit',sub:'Schedule engineer',bg:'#f0fdf4',sc:'#0f7a56',
   ico:'<path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/>'},
  {id:'part',nm:'Part dispatch',sub:'Direct shipment',bg:'#fffbeb',sc:'#b45309',
   ico:'<path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/>'},
  {id:'license',nm:'License / key',sub:'Auth & renewals',bg:'#f5f3ff',sc:'#5b21b6',
   ico:'<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 11-7.778 7.778 5.5 5.5 0 017.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>'},
  {id:'saas',nm:'Cloud / SaaS',sub:'Hosting issues',bg:'#ecfeff',sc:'#0f6e8a',
   ico:'<path d="M18 10h-1.26A8 8 0 109 20h9a5 5 0 000-10z"/>'},
  {id:'config',nm:'Configuration',sub:'Setup & deploy',bg:'#f8fafc',sc:'#4a5268',
   ico:'<circle cx="12" cy="12" r="3"/><path d="M19.07 4.93l-1.41 1.41M4.93 4.93l1.41 1.41M4.93 19.07l1.41-1.41M19.07 19.07l-1.41-1.41M1 12h3M20 12h3M12 1v3M12 20v3"/>'},
  {id:'firmware',nm:'Firmware / agent',sub:'Firmware & SW',bg:'#fff1f2',sc:'#c0392b',
   ico:'<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M12 12h.01M8 12h.01M16 12h.01"/>'},
  {id:'rma',nm:'RMA request',sub:'Return auth.',bg:'#fdf4ff',sc:'#7c2d9e',
   ico:'<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/>'},
];

const ST=[
  {id:'created',col:'#0f7a56',nm:'Created',desc:'Case created internally, not yet submitted',bc:'b-ok'},
  {id:'open',col:'#2563eb',nm:'Open',desc:'Submitted to vendor — awaiting first response',bc:'b-ac'},
  {id:'inprogress',col:'#b45309',nm:'In progress',desc:'Vendor actively investigating the issue',bc:'b-wn'},
  {id:'waiting',col:'#6e7a94',nm:'Waiting on vendor',desc:'Pending vendor reply, part, or further info',bc:'b-mu'},
  {id:'escalated',col:'#c0392b',nm:'Escalated',desc:'Raised to senior vendor contact or management',bc:'b-dg'},
  {id:'resolved',col:'#0f7a56',nm:'Resolved',desc:'Vendor confirmed fix — pending ticket closure',bc:'b-ok'},
];

function gV(){return AV.find(x=>x.id===sV);}
function gT(){return TYPES.find(x=>x.id===sT);}

/* ── STEPPER ── */
function rRail(){
  document.getElementById('step-rail').innerHTML=STEPS.map(s=>{
    const cls=s.n<cur?'done':s.n===cur?'active':'pending';
    const ic=s.n<cur?`<svg viewBox="0 0 24 24" style="width:10px;height:10px;stroke:#fff;fill:none;stroke-width:3;stroke-linecap:round;"><polyline points="20 6 9 17 4 12"/></svg>`:s.n;
    return`<div class="sr ${cls}"><div class="sr-num">${ic}</div><div><div class="sr-lbl">${s.lbl}</div><div class="sr-sub">${s.sub}</div></div><div class="sr-bar"></div></div>`;
  }).join('');
  document.getElementById('step-lbl').textContent=`Step ${cur} of 5`;
  document.getElementById('pm-fill').style.width=Math.round((cur-1)/4*100)+'%';
  document.getElementById('btn-back').style.display=cur>1?'':'none';
  const nb=document.getElementById('btn-next');
  if(cur===5){nb.innerHTML='Raise escalation<svg viewBox="0 0 24 24"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg>';nb.className='btn btn-green';}
  else{nb.innerHTML='Next<svg viewBox="0 0 24 24"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>';nb.className='btn btn-blue';}
}

/* ── SIDEBAR ── */
function rSide(){
  const v=gV(),t=gT();
  const pnm=sP==='lo'?'Low':sP==='md'?'Medium':sP==='hi'?'High':'Critical';
  const pcl=sP==='lo'?'ok':sP==='md'?'wn':'dg';
  document.getElementById('spanel').innerHTML=`
    <div class="sp-sec">
      <div class="sp-lbl">Ticket context</div>
      <div class="sp-row"><span class="sp-k">Ticket ID</span><span class="sp-v mono">TKT-2841</span></div>
      <div class="sp-row"><span class="sp-k">Priority</span><span class="sp-v dg">High</span></div>
      <div class="sp-row"><span class="sp-k">Category</span><span class="sp-v">Hardware fault</span></div>
      <div class="sp-row"><span class="sp-k">SLA due</span><span class="sp-v wn">14 May, 5 PM</span></div>
    </div>
    <div class="sp-sec">
      <div class="sp-lbl">Device / asset</div>
      <div class="sp-row"><span class="sp-k">Model</span><span class="sp-v">Dell Latitude 5540</span></div>
      <div class="sp-row"><span class="sp-k">Asset ID</span><span class="sp-v mono">AST-00412</span></div>
      <div class="sp-row"><span class="sp-k">Warranty</span><span class="sp-v ok">Valid — Jan 2027</span></div>
      <div class="sp-row"><span class="sp-k">Issue</span><span class="sp-v" style="font-size:10.5px;">Battery stuck at 42%, overheating</span></div>
    </div>
    <div class="sp-sec">
      <div class="sp-lbl">This escalation</div>
      ${v?`<div class="sp-vcard"><div class="sp-vlogo" style="background:${v.col};">${v.ini}</div><div><div class="sp-vnm">${v.nm}</div><div class="sp-vtp">${v.tp}</div></div></div>`:`<span class="sp-empty">No vendor selected yet</span>`}
      ${t?`<div class="sp-row" style="margin-top:6px;"><span class="sp-k">Type</span><span class="sp-v">${t.nm}</span></div>`:''}
      <div class="sp-row"><span class="sp-k">Priority</span><span class="sp-v ${pcl}">${pnm}</span></div>
      <div class="sp-row"><span class="sp-k">Status</span><span class="sp-v">${ST.find(s=>s.id===sSt)?.nm||'—'}</span></div>
      <div class="sp-row"><span class="sp-k">Notes</span><span class="sp-v">${notes.length}</span></div>
    </div>
    <div class="sp-sec">
      <div class="sp-lbl">SLA targets</div>
      <table class="sla-t">
        <tr><td style="color:var(--ghost);">🟢 Low</td><td style="text-align:right;font-weight:600;color:var(--green);">3–5 days</td></tr>
        <tr><td style="color:var(--ghost);">🟡 Medium</td><td style="text-align:right;font-weight:600;color:var(--amber);">1–2 days</td></tr>
        <tr><td style="color:var(--ghost);">🔴 High</td><td style="text-align:right;font-weight:600;color:var(--red);">Same day</td></tr>
        <tr><td style="color:var(--ghost);">🚨 Critical</td><td style="text-align:right;font-weight:600;color:var(--red);">ASAP</td></tr>
      </table>
    </div>`;
}

/* ── STEP CONTENT ── */
function s1(){
  const vr=v=>`<div class="vcard${sV===v.id?' sel':''}" onclick="setV('${v.id}')">
    <div class="vlogo" style="background:${v.col};">${v.ini}</div>
    <div style="flex:1;min-width:0;">
      <div class="vnm">${v.nm}</div>
      <div class="vtp">${v.tp}</div>
      <div class="vtags">${v.tags.map(t=>`<span class="bdg b-mu vtag">${t}</span>`).join('')}</div>
    </div>
    <div class="vchk"><div class="vdot"></div></div>
  </div>`;
  return`<div class="sec-h"><span class="sec-lbl">Select vendor / OEM <span class="req">*</span></span></div>
    <div>
      <div class="sec-lbl" style="font-size:9.5px;margin-bottom:6px;color:var(--ghost);">OEM manufacturers</div>
      <div class="vgrid">${VENDORS.oem.map(vr).join('')}</div>
    </div>
    <div>
      <div class="sec-lbl" style="font-size:9.5px;margin-bottom:6px;color:var(--ghost);">Vendor partners</div>
      <div class="vgrid">${VENDORS.partner.map(vr).join('')}</div>
    </div>`;
}

function s2(){
  const v=gV();
  return`${v?`<div class="vctx"><div class="vctx-logo" style="background:${v.col};">${v.ini}</div><div><div class="vctx-nm">${v.nm}</div><div class="vctx-tp">${v.tp}</div></div><span class="bdg b-ac" style="margin-left:auto;">Selected</span></div>`:''}
  <div class="sec-h"><span class="sec-lbl">Portal credentials</span></div>
  <div class="fg">
    <label class="fl">Vendor portal URL</label>
    <input class="fi" type="url" placeholder="https://support.vendor.com" value="${v?.url||''}"/>
    <span class="fhint">The portal where this case will be logged with the vendor</span>
  </div>
  <div class="row2">
    <div class="fg">
      <label class="fl">Username / email</label>
      <input class="fi" type="text" placeholder="account@company.com"/>
    </div>
    <div class="fg">
      <label class="fl">Password</label>
      <div class="pw-w">
        <input class="fi" type="password" id="pwf" placeholder="Portal password"/>
        <button class="pw-btn" onclick="tPw()" aria-label="Toggle">
          <svg viewBox="0 0 24 24" id="pw-ico"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
        </button>
      </div>
    </div>
  </div>
  <div class="div"></div>
  <div class="sec-h">
    <span class="sec-lbl">Vendor contacts</span>
    <button class="btn btn-sm" onclick="addC()">
      <svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>Add contact
    </button>
  </div>
  <div class="cbox">
    <div id="clist">
      <div class="crow">
        <div class="cav" style="background:#5b21b6;">SP</div>
        <div style="flex:1;min-width:0;">
          <div class="cnm">Surya Prakash</div>
          <div class="cmeta"><svg viewBox="0 0 24 24"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>surya.prakash@acer.com<svg viewBox="0 0 24 24" style="margin-left:4px;"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z"/></svg>+91 78939 92249</div>
        </div>
        <div class="cacts">
          <button class="ib" aria-label="Edit"><svg viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button>
          <button class="ib del" aria-label="Delete"><svg viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg></button>
          <label class="poc"><input type="checkbox" checked/> POC</label>
        </div>
      </div>
    </div>
  </div>`;
}

function s3(){
  return`<div class="sec-h" style="margin-bottom:8px;"><span class="sec-lbl">Escalation type <span class="req">*</span></span></div>
  <div class="tgrid" style="margin-bottom:13px;">
    ${TYPES.map(t=>`<div class="tc${sT===t.id?' sel':''}" onclick="setT('${t.id}')">
      <div class="tc-ico" style="background:${t.bg};"><svg viewBox="0 0 24 24" style="stroke:${t.sc};">${t.ico}</svg></div>
      <div class="tc-nm">${t.nm}</div>
      <div class="tc-sub">${t.sub}</div>
    </div>`).join('')}
  </div>
  <div class="div"></div>
  <div class="fg" style="margin-bottom:11px;">
    <label class="fl">Priority <span class="req">*</span></label>
    <div class="prow">
      <div class="pb plo${sP==='lo'?' sel':''}" onclick="setP('lo')"><div class="pb-em">🟢</div><div class="pb-nm">Low</div><div class="pb-sl">3–5 days</div></div>
      <div class="pb pmd${sP==='md'?' sel':''}" onclick="setP('md')"><div class="pb-em">🟡</div><div class="pb-nm">Medium</div><div class="pb-sl">1–2 days</div></div>
      <div class="pb phi${sP==='hi'?' sel':''}" onclick="setP('hi')"><div class="pb-em">🔴</div><div class="pb-nm">High</div><div class="pb-sl">Same day</div></div>
      <div class="pb pcr${sP==='cr'?' sel':''}" onclick="setP('cr')"><div class="pb-em">🚨</div><div class="pb-nm">Critical</div><div class="pb-sl">ASAP</div></div>
    </div>
  </div>
  <div class="fg" style="margin-bottom:10px;">
    <label class="fl">Case description <span class="req">*</span></label>
    <textarea class="ta" id="desc-ta" rows="4" placeholder="Describe the issue for the vendor — device model, error codes, diagnostics run, steps already taken…" oninput="descTxt=this.value;document.getElementById('cct').textContent=this.value.length+' / 600'">${descTxt}</textarea>
    <span class="char-ct" id="cct">${descTxt.length} / 600</span>
  </div>
  <div class="row2">
    <div class="fg">
      <label class="fl">Vendor case / RMA ref. <span style="font-weight:400;color:var(--ghost);">(if already raised)</span></label>
      <input class="fi" type="text" placeholder="e.g. DS-78234 / RMA-20250514"/>
    </div>
    <div class="fg">
      <label class="fl">Expected resolution date</label>
      <input class="fi" type="date"/>
    </div>
  </div>`;
}

function s4(){
  const nl=notes.length
    ?notes.map((n,i)=>`<div class="ncard"><div class="nav">SB</div><div class="nbody"><div class="nmeta"><strong style="color:var(--mid);">Suresh Babu</strong>&nbsp;·&nbsp;${n.ts}</div><div class="ntxt">${n.txt}</div></div><button class="ndel" onclick="delN(${i})"><svg viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg></button></div>`).join('')
    :`<div class="note-empty"><svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/></svg><p>No communication notes yet — add the first entry below</p></div>`;
  return`<div class="sec-h" style="margin-bottom:8px;"><span class="sec-lbl">Escalation status <span class="req">*</span></span></div>
  <div class="stlist" style="margin-bottom:13px;">
    ${ST.map(s=>`<div class="so${sSt===s.id?' sel':''}" onclick="setSt('${s.id}')">
      <div class="so-dot" style="background:${s.col};${s.id==='open'||s.id==='inprogress'?'animation:pp 1.8s infinite;':''}"></div>
      <div style="flex:1;"><div style="display:flex;align-items:center;gap:7px;"><span class="so-nm">${s.nm}</span><span class="bdg ${s.bc}" style="font-size:9.5px;">${s.id==='open'?'Active':s.id==='inprogress'?'Working':s.id==='waiting'?'Pending':s.id==='escalated'?'Urgent':s.id==='resolved'?'Done':'New'}</span></div><div class="so-desc">${s.desc}</div></div>
      <div class="so-radio"><div class="so-rdot"></div></div>
    </div>`).join('')}
  </div>
  <div class="div"></div>
  <div class="sec-h" style="margin-bottom:8px;"><span class="sec-lbl">OEM communication log</span></div>
  <div id="nl">${nl}</div>
  <div class="note-row"><textarea class="ta" id="nta" placeholder="Add a comm note — vendor call summary, email thread, action items, next steps…"></textarea><button class="btn btn-sm" onclick="addN()"><svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>Add</button></div>`;
}

function s5(){
  const v=gV(),t=gT(),st=ST.find(s=>s.id===sSt);
  const pstr=sP==='lo'?'🟢 Low':sP==='md'?'🟡 Medium':sP==='hi'?'🔴 High':'🚨 Critical';
  return`<div class="sec-h" style="margin-bottom:8px;"><span class="sec-lbl">Review before submitting</span></div>
  <div class="rv-grid">
    <div class="rvc"><div class="rvc-lbl">Vendor</div><div class="rvc-val">${v?v.nm:'Not selected'}</div><div class="rvc-sub">${v?v.tp:''}</div></div>
    <div class="rvc"><div class="rvc-lbl">Escalation type</div><div class="rvc-val">${t?t.nm:'Not selected'}</div><div class="rvc-sub">${t?t.sub:''}</div></div>
    <div class="rvc"><div class="rvc-lbl">Priority</div><div class="rvc-val">${pstr}</div><div class="rvc-sub">${sP==='lo'?'3–5 business days':sP==='md'?'1–2 business days':sP==='hi'?'Same business day':'Immediate response'}</div></div>
    <div class="rvc"><div class="rvc-lbl">Status</div><div class="rvc-val">${st?st.nm:'—'}</div><div class="rvc-sub">${st?st.desc:''}</div></div>
    <div class="rvc"><div class="rvc-lbl">Notes logged</div><div class="rvc-val">${notes.length} note${notes.length!==1?'s':''}</div><div class="rvc-sub">${notes.length?'Communication log ready':'No notes added'}</div></div>
    <div class="rvc"><div class="rvc-lbl">Linked ticket</div><div class="rvc-val" style="color:var(--blue);font-family:var(--fm);">TKT-2841</div><div class="rvc-sub">Dell Latitude 5540 — battery</div></div>
  </div>
  ${descTxt?`<div class="rv-desc"><div class="rv-desc-lbl">Case description</div><div class="rv-desc-txt">${descTxt}</div></div>`:''}
  <div class="warn-strip"><svg viewBox="0 0 24 24"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg><p><strong>SLA reminder:</strong> TKT-2841 SLA deadline is <strong>14 May 2025, 5:00 PM</strong>. ${v?v.nm+' will be notified upon submission.':''} A case reference will be auto-generated and linked to the ticket.</p></div>`;
}

/* ── RENDER ── */
function render(){
  rRail();rSide();
  const mc=document.getElementById('mc');
  let h='';
  if(cur===1)h=s1();else if(cur===2)h=s2();else if(cur===3)h=s3();else if(cur===4)h=s4();else h=s5();
  mc.innerHTML=h;
  mc.className='mc '+(anim==='fwd'?'on':anim==='bk'?'back':'');
  mc.scrollTop=0;
}

/* ── SETTERS ── */
function setV(id){sV=id;render();}
function setT(id){sT=id;render();}
function setP(id){sP=id;render();}
function setSt(id){sSt=id;render();}

function tPw(){
  const f=document.getElementById('pwf'),i=document.getElementById('pw-ico');
  if(!f)return;const h=f.type==='password';f.type=h?'text':'password';
  i.innerHTML=h?'<path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/>':'<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>';
}

function addC(){
  const list=document.getElementById('clist');if(!list)return;
  const cols=['#2563eb','#0f7a56','#b45309','#c0392b','#0f6e8a'];
  const c=cols[list.children.length%cols.length];
  const d=document.createElement('div');d.className='crow';
  d.innerHTML=`<div class="cav" style="background:${c};">NC</div><div style="flex:1;"><div class="cnm">New contact</div><div class="cmeta">Click edit to fill in details</div></div><div class="cacts"><button class="ib"><svg viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button><button class="ib del" onclick="this.closest('.crow').remove()"><svg viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg></button><label class="poc"><input type="checkbox"/> POC</label></div>`;
  list.appendChild(d);toast('Contact added');
}

function addN(){
  const ta=document.getElementById('nta');if(!ta||!ta.value.trim())return;
  const d=new Date();const ts=d.toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'})+', '+d.toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'});
  notes.push({txt:ta.value.trim(),ts});ta.value='';render();toast('Note added to log');
}
function delN(i){notes.splice(i,1);render();}

function goNext(){if(cur===5){submit();return;}anim='fwd';cur++;render();}
function goBack(){if(cur===1)return;anim='bk';cur--;render();}

function submit(){
  const v=gV(),t=gT();
  document.getElementById('step-rail').style.display='none';
  document.querySelector('.mfoot').style.display='none';
  document.getElementById('spanel').style.display='none';
  document.getElementById('mc').className='mc';
  document.getElementById('mc').innerHTML=`
    <div class="suc-pane">
      <div class="suc-ring"><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg></div>
      <div class="suc-ref">${cRef}</div>
      <div class="suc-title">Escalation raised successfully</div>
      <div class="suc-sub">${v?v.nm+' has been notified.':''} The vendor case has been created and linked to TKT-2841. You'll receive updates as the vendor responds.</div>
      <div class="suc-table">
        <div class="str"><span class="sk">Vendor</span><span class="sv">${v?v.nm:'—'}</span></div>
        <div class="str"><span class="sk">Escalation type</span><span class="sv">${t?t.nm:'—'}</span></div>
        <div class="str"><span class="sk">Priority</span><span class="sv">${sP==='lo'?'🟢 Low':sP==='md'?'🟡 Medium':sP==='hi'?'🔴 High':'🚨 Critical'}</span></div>
        <div class="str"><span class="sk">Status</span><span class="sv">${ST.find(s=>s.id===sSt)?.nm||'—'}</span></div>
        <div class="str"><span class="sk">Notes logged</span><span class="sv">${notes.length}</span></div>
        <div class="str"><span class="sk">Case reference</span><span class="sv" style="color:var(--blue);font-family:var(--fm);">${cRef}</span></div>
        <div class="str"><span class="sk">Linked ticket</span><span class="sv" style="color:var(--blue);font-family:var(--fm);">TKT-2841</span></div>
      </div>
      <div class="suc-acts">
        <button class="btn btn-blue" onclick="reset()"><svg viewBox="0 0 24 24"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/></svg>New escalation</button>
        <button class="btn" onclick="closeModal()">Back to ticket</button>
      </div>
    </div>`;
}

function reset(){
  cur=1;anim='';sV=null;sT='hw';sP='hi';sSt='open';notes=[];descTxt='';
  cRef='VEN-2025-'+String(Math.floor(1000+Math.random()*8999));
  document.getElementById('step-rail').style.display='';
  document.querySelector('.mfoot').style.display='';
  document.getElementById('spanel').style.display='';
  render();
}

function closeModal(){
  document.getElementById('bd').style.opacity='0';
  document.getElementById('bd').style.transition='opacity .18s';
  setTimeout(()=>document.getElementById('bd').style.display='none',200);
}

function toast(msg){
  const el=document.getElementById('toast-el');
  document.getElementById('toast-msg').textContent=msg;
  el.classList.remove('h');clearTimeout(el._t);
  el._t=setTimeout(()=>el.classList.add('h'),2500);
}

render();
</script>
</body>
</html>