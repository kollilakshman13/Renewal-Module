<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1.0"/>
<title>Technician Visit — AssetIQ</title>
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
  --mu:#97a2bf;--m2:#68748f;
  --tx:#141928;--ts:#3c4464;
  --fh:'Syne',sans-serif;--fb:'DM Sans',sans-serif;
  --r:10px;--rs:6px;--rl:14px;
  --sh:0 1px 3px rgba(20,25,46,.07),0 4px 16px rgba(20,25,46,.04);
  --shm:0 4px 24px rgba(20,25,46,.11);
}
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
body{font-family:var(--fb);background:var(--bg);color:var(--tx);font-size:14px;line-height:1.6;min-height:100vh;}
::-webkit-scrollbar{width:5px;height:5px;}
::-webkit-scrollbar-thumb{background:var(--b2);border-radius:10px;}

@keyframes fadeUp{from{opacity:0;transform:translateY(10px);}to{opacity:1;transform:translateY(0);}}
@keyframes fadeIn{from{opacity:0;}to{opacity:1;}}
@keyframes slideLeft{from{opacity:0;transform:translateX(22px);}to{opacity:1;transform:translateX(0);}}
@keyframes slideRight{from{opacity:0;transform:translateX(-22px);}to{opacity:1;transform:translateX(0);}}
@keyframes pop{0%{transform:scale(.84);opacity:0;}70%{transform:scale(1.04);}100%{transform:scale(1);opacity:1;}}
@keyframes pulse{0%,100%{opacity:1;}50%{opacity:.4;}}
@keyframes checkDraw{from{stroke-dashoffset:40;}to{stroke-dashoffset:0;}}
@keyframes ping{0%{transform:scale(1);opacity:.8;}100%{transform:scale(1.8);opacity:0;}}
@keyframes spin{to{transform:rotate(360deg);}}
@keyframes tickIn{from{stroke-dashoffset:40;}to{stroke-dashoffset:0;}}

/* ════════════════════════════════
   PAGE SYSTEM
════════════════════════════════ */
.page{display:none;min-height:100vh;}
.page.on{display:flex;flex-direction:column;}

/* ════════════════════════════════
   PAGE 1 — TICKET DETAIL
════════════════════════════════ */
.topbar{height:54px;background:var(--sf);border-bottom:1px solid var(--br);display:flex;align-items:center;padding:0 28px;gap:14px;position:sticky;top:0;z-index:40;box-shadow:0 1px 4px rgba(20,25,46,.04);}
.tb-logo{display:flex;align-items:center;gap:9px;}
.tb-mark{width:30px;height:30px;border-radius:8px;background:var(--ac);display:grid;place-items:center;font-family:var(--fh);font-weight:800;font-size:13px;color:#fff;}
.tb-name{font-family:var(--fh);font-weight:700;font-size:15px;color:var(--tx);letter-spacing:-.2px;}
.tb-sep{width:1px;height:20px;background:var(--br);}
.tb-bc{display:flex;align-items:center;gap:6px;font-size:13px;color:var(--m2);}
.tb-bc a{color:var(--m2);text-decoration:none;cursor:pointer;}
.tb-bc a:hover{color:var(--ac);}
.tb-bc .sep{opacity:.4;}
.tb-bc .cur{color:var(--tx);font-weight:500;}
.tb-right{margin-left:auto;display:flex;align-items:center;gap:8px;}
.chip{display:flex;align-items:center;gap:7px;padding:4px 10px 4px 5px;background:var(--s2);border:1px solid var(--br);border-radius:20px;}
.chip-av{width:26px;height:26px;border-radius:50%;background:linear-gradient(135deg,#2f4de0,#6d88f8);display:grid;place-items:center;font-size:10px;font-weight:700;color:#fff;}
.chip-nm{font-size:13px;font-weight:500;color:var(--tx);}

.tkt-layout{max-width:1160px;margin:0 auto;padding:24px 28px 60px;display:grid;grid-template-columns:1fr 300px;gap:20px;align-items:start;}

.tkt-main{display:flex;flex-direction:column;gap:16px;}

/* Ticket header */
.tkt-header{background:var(--sf);border:1px solid var(--br);border-radius:var(--r);padding:22px 24px;box-shadow:var(--sh);animation:fadeUp .3s ease both;}
.th-meta{display:flex;align-items:center;gap:8px;margin-bottom:12px;flex-wrap:wrap;}
.th-id{font-size:11.5px;font-weight:700;color:var(--ac);background:var(--as);padding:3px 10px;border-radius:4px;letter-spacing:.04em;}
.bdg{display:inline-flex;align-items:center;gap:4px;padding:3px 10px;border-radius:20px;font-size:11.5px;font-weight:600;}
.bdg-dot{width:6px;height:6px;border-radius:50%;}
.b-ip{background:var(--wn-b);color:var(--wn);}
.b-ip .bdg-dot{background:var(--wn);animation:pulse 1.8s infinite;}
.b-hi{background:var(--dg-b);color:var(--dg);}
.b-hw{background:var(--pu-b);color:var(--pu);}
.th-title{font-family:var(--fh);font-size:20px;font-weight:700;color:var(--tx);line-height:1.3;letter-spacing:-.3px;margin-bottom:12px;}
.th-meta2{display:flex;align-items:center;gap:16px;flex-wrap:wrap;padding-top:12px;border-top:1px solid var(--br);}
.meta-item{display:flex;align-items:center;gap:5px;font-size:12.5px;color:var(--m2);}
.meta-item svg{width:13px;height:13px;}
.meta-item strong{color:var(--ts);font-weight:500;}

/* Visit CTA */
.visit-cta{background:var(--sf);border:1px solid var(--br);border-radius:var(--r);overflow:hidden;box-shadow:var(--sh);animation:fadeUp .3s .05s ease both;}
.vcta-head{padding:14px 22px;border-bottom:1px solid var(--br);display:flex;align-items:center;gap:10px;background:var(--s2);}
.vcta-ico{width:28px;height:28px;border-radius:7px;background:var(--dg-b);display:grid;place-items:center;flex-shrink:0;}
.vcta-ico svg{width:14px;height:14px;stroke:var(--dg);}
.vcta-title{font-family:var(--fh);font-size:13.5px;font-weight:700;color:var(--tx);}
.vcta-body{padding:18px 22px;display:flex;align-items:flex-start;gap:16px;}
.vcta-content{flex:1;}
.vcta-desc{font-size:13.5px;color:var(--ts);line-height:1.65;margin-bottom:14px;}
.vcta-steps{display:flex;flex-direction:column;gap:8px;margin-bottom:16px;}
.vcta-step{display:flex;align-items:flex-start;gap:10px;padding:10px 13px;background:var(--s2);border:1px solid var(--br);border-radius:var(--rs);}
.vcta-step-num{width:20px;height:20px;border-radius:50%;background:var(--as);display:grid;place-items:center;font-family:var(--fh);font-size:10px;font-weight:800;color:var(--ac);flex-shrink:0;margin-top:1px;}
.vcta-step-nm{font-size:13px;font-weight:600;color:var(--tx);}
.vcta-step-sub{font-size:11.5px;color:var(--m2);margin-top:1px;}
.vcta-side{display:flex;flex-direction:column;align-items:center;gap:8px;width:160px;flex-shrink:0;}
.vcta-illus{width:120px;height:120px;border-radius:14px;background:var(--s3);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;border:1px solid var(--br);}
.vcta-illus svg{width:40px;height:40px;stroke:var(--m2);stroke-width:1.5;}
.vcta-illus span{font-size:11px;color:var(--m2);font-weight:500;}
.btn{display:inline-flex;align-items:center;gap:7px;padding:10px 22px;border-radius:var(--rs);font-family:var(--fb);font-size:14px;font-weight:600;cursor:pointer;border:none;transition:all .15s;}
.btn svg{width:15px;height:15px;}
.btn-primary{background:var(--ac);color:#fff;}
.btn-primary:hover{background:var(--ac2);transform:translateY(-1px);}
.btn-ghost{background:transparent;color:var(--m2);border:1.5px solid var(--br);}
.btn-ghost:hover{background:var(--s2);color:var(--tx);}
.btn-sm{padding:7px 15px;font-size:13px;}
.btn-warn{background:var(--wn-b);color:var(--wn);border:1.5px solid var(--wn-r);}

/* Remote attempts log */
.remote-log{background:var(--sf);border:1px solid var(--br);border-radius:var(--r);overflow:hidden;box-shadow:var(--sh);animation:fadeUp .3s .08s ease both;}
.rl-head{padding:13px 20px;border-bottom:1px solid var(--br);display:flex;align-items:center;justify-content:space-between;background:var(--s2);}
.card-title{font-family:var(--fh);font-size:13.5px;font-weight:700;color:var(--tx);}
.rl-item{display:flex;align-items:flex-start;gap:12px;padding:13px 20px;border-bottom:1px solid var(--br);}
.rl-item:last-child{border-bottom:none;}
.rl-ico{width:30px;height:30px;border-radius:8px;display:grid;place-items:center;flex-shrink:0;}
.rl-ico svg{width:14px;height:14px;}
.rl-nm{font-size:13px;font-weight:600;color:var(--tx);}
.rl-meta{font-size:11.5px;color:var(--m2);margin-top:2px;}
.rl-result{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:600;padding:2px 8px;border-radius:20px;margin-top:5px;}
.r-fail{background:var(--dg-b);color:var(--dg);}
.r-part{background:var(--wn-b);color:var(--wn);}

/* Right sidebar */
.tkt-sidebar{display:flex;flex-direction:column;gap:14px;position:sticky;top:78px;}
.sc{background:var(--sf);border:1px solid var(--br);border-radius:var(--r);box-shadow:var(--sh);overflow:hidden;animation:fadeUp .3s ease both;}
.sc-head{padding:11px 16px;border-bottom:1px solid var(--br);font-family:var(--fh);font-size:11px;font-weight:700;color:var(--m2);letter-spacing:.07em;text-transform:uppercase;background:var(--s2);}
.sc-body{padding:14px 16px;}
.sf{margin-bottom:11px;}
.sf:last-child{margin-bottom:0;}
.sfl{font-size:10.5px;color:var(--mu);font-weight:600;letter-spacing:.03em;margin-bottom:3px;}
.sfv{font-size:12.5px;color:var(--tx);font-weight:500;}
.sfv.ac{color:var(--ac);}
.sfv.ok{color:var(--ok);}
.sfv.wn{color:var(--wn);}
.sfv.mu{color:var(--m2);}
.sdiv{height:1px;background:var(--br);margin:10px 0;}

/* ════════════════════════════════
   PAGE 2 — 3-STEP WIZARD
════════════════════════════════ */
.wiz-topbar{height:54px;background:var(--sf);border-bottom:1px solid var(--br);display:flex;align-items:center;padding:0 28px;gap:14px;position:sticky;top:0;z-index:40;box-shadow:0 1px 4px rgba(20,25,46,.04);}
.wiz-step-bar{background:var(--sf);border-bottom:1px solid var(--br);position:sticky;top:54px;z-index:35;}
.wiz-step-row{display:flex;align-items:stretch;max-width:1160px;margin:0 auto;padding:0 28px;}
.ws{display:flex;flex-direction:column;align-items:center;padding:14px 0 12px;flex:1;position:relative;cursor:default;}
.ws::after{content:'';position:absolute;top:24px;left:calc(50% + 18px);right:calc(-50% + 18px);height:2px;background:var(--br);transition:background .3s;z-index:0;}
.ws:last-child::after{display:none;}
.ws-circle{width:30px;height:30px;border-radius:50%;border:2px solid var(--br);display:grid;place-items:center;font-family:var(--fh);font-size:12px;font-weight:700;color:var(--mu);background:var(--sf);transition:all .25s;position:relative;z-index:1;}
.ws-circle .chk{display:none;width:13px;height:13px;}
.ws-circle .chk polyline{stroke-dasharray:40;stroke-dashoffset:40;}
.ws.done .ws-circle{border-color:var(--ok);background:var(--ok);color:#fff;}
.ws.done .ws-circle .num{display:none;}
.ws.done .ws-circle .chk{display:block;}
.ws.done .ws-circle .chk polyline{animation:tickIn .3s ease forwards;}
.ws.done::after{background:var(--ok);}
.ws.active .ws-circle{border-color:var(--ac);background:var(--ac);color:#fff;box-shadow:0 0 0 4px var(--as);}
.ws-label{font-size:12px;font-weight:600;color:var(--mu);margin-top:6px;text-align:center;}
.ws.done .ws-label{color:var(--ok);}
.ws.active .ws-label{color:var(--ac);font-weight:700;}
.ws-sub{font-size:10.5px;color:var(--mu);text-align:center;white-space:nowrap;}
.progress-line{height:3px;background:var(--s3);}
.progress-fill{height:100%;background:linear-gradient(90deg,var(--ac),#7b8ff8);transition:width .4s cubic-bezier(.4,0,.2,1);}

.wiz-body{max-width:1160px;margin:0 auto;padding:28px 28px 60px;display:grid;grid-template-columns:1fr 284px;gap:20px;align-items:start;}
.wiz-main{display:flex;flex-direction:column;gap:0;}
.step-panel{display:none;}
.step-panel.on{display:flex;flex-direction:column;gap:16px;animation:slideLeft .25s ease both;}
.step-panel.back-on{animation:slideRight .25s ease both;}

/* form sections */
.fsec{background:var(--sf);border:1px solid var(--br);border-radius:var(--r);overflow:hidden;box-shadow:var(--sh);}
.fsh{padding:13px 20px;border-bottom:1px solid var(--br);display:flex;align-items:center;gap:10px;background:var(--s2);}
.fsh-num{width:24px;height:24px;border-radius:50%;background:var(--ac);display:grid;place-items:center;font-family:var(--fh);font-size:11px;font-weight:800;color:#fff;flex-shrink:0;}
.fsh-title{font-family:var(--fh);font-size:13px;font-weight:700;color:var(--tx);}
.fsh-sub{font-size:12px;color:var(--m2);margin-left:auto;}
.fsb{padding:20px;display:flex;flex-direction:column;gap:14px;}

/* form elements */
.fg{display:flex;flex-direction:column;gap:5px;}
.fl{font-size:12.5px;font-weight:600;color:var(--m2);}
.fl .req{color:var(--dg);margin-left:2px;}
.fl .opt{font-size:11px;font-weight:400;color:var(--mu);margin-left:4px;}
.fhint{font-size:11.5px;color:var(--mu);margin-top:2px;}
.ferr{font-size:11.5px;color:var(--dg);margin-top:2px;display:none;}
.ferr.show{display:block;}
.fi{width:100%;border:1.5px solid var(--br);border-radius:var(--rs);padding:10px 13px;font-family:var(--fb);font-size:13.5px;color:var(--tx);outline:none;background:var(--sf);transition:border-color .14s,box-shadow .14s;}
.fi:focus{border-color:var(--ac);box-shadow:0 0 0 3px var(--as);}
.fi::placeholder{color:var(--mu);}
.fi.err{border-color:var(--dg)!important;}
.sw{position:relative;}
.sw::after{content:'';position:absolute;right:12px;top:50%;transform:translateY(-50%);width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:5px solid var(--mu);pointer-events:none;}
.si{width:100%;border:1.5px solid var(--br);border-radius:var(--rs);padding:10px 34px 10px 13px;font-family:var(--fb);font-size:13.5px;color:var(--tx);appearance:none;cursor:pointer;outline:none;background:var(--sf);transition:border-color .14s,box-shadow .14s;}
.si:focus{border-color:var(--ac);box-shadow:0 0 0 3px var(--as);}
.ta{width:100%;border:1.5px solid var(--br);border-radius:var(--rs);padding:10px 13px;font-family:var(--fb);font-size:13.5px;color:var(--tx);resize:vertical;outline:none;background:var(--sf);min-height:80px;transition:border-color .14s,box-shadow .14s;line-height:1.6;}
.ta:focus{border-color:var(--ac);box-shadow:0 0 0 3px var(--as);}
.ta::placeholder{color:var(--mu);}
.two{display:grid;grid-template-columns:1fr 1fr;gap:14px;}
.three{display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;}

/* visit type */
.vtype-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;}
.vtype{padding:13px 10px;border:1.5px solid var(--br);border-radius:var(--rs);cursor:pointer;text-align:center;transition:all .14s;background:var(--sf);}
.vtype:hover{border-color:var(--ac);background:var(--as);}
.vtype.sel{border-color:var(--ac);background:var(--as);}
.vtype-ico{font-size:20px;color:var(--m2);margin-bottom:5px;}
.vtype.sel .vtype-ico{color:var(--ac);}
.vtype-nm{font-size:12px;font-weight:600;color:var(--tx);}
.vtype.sel .vtype-nm{color:var(--ac);}
.vtype-sub{font-size:10.5px;color:var(--mu);margin-top:1px;}

/* slots */
.slot-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;}
.slot{padding:9px 5px;border:1.5px solid var(--br);border-radius:var(--rs);cursor:pointer;text-align:center;transition:all .13s;background:var(--sf);}
.slot:hover:not(.taken){border-color:var(--ac);background:var(--as);}
.slot.sel{border-color:var(--ac);background:var(--as);}
.slot.taken{opacity:.45;cursor:not-allowed;}
.slot-t{font-size:12.5px;font-weight:700;color:var(--tx);}
.slot.sel .slot-t{color:var(--ac);}
.slot-l{font-size:10px;color:var(--mu);margin-top:1px;}
.slot-tag{display:inline-block;font-size:10px;font-weight:600;padding:1px 6px;border-radius:20px;margin-top:3px;}
.tag-ok{background:var(--ok-b);color:var(--ok);}
.tag-tk{background:var(--dg-b);color:var(--dg);}
.tag-pf{background:var(--as);color:var(--ac);}

/* priority */
.prio-row{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;}
.prio{padding:10px 6px;border:1.5px solid var(--br);border-radius:var(--rs);text-align:center;cursor:pointer;transition:all .13s;background:var(--sf);}
.prio:hover{border-color:var(--ac);}
.prio-em{font-size:16px;}
.prio-nm{font-size:11.5px;font-weight:600;color:var(--tx);margin-top:3px;}
.prio-sl{font-size:10px;color:var(--mu);margin-top:1px;}
.plo.sel{border-color:var(--ok);background:var(--ok-b);}
.plo.sel .prio-nm{color:var(--ok);}
.pnm.sel{border-color:var(--wn);background:var(--wn-b);}
.pnm.sel .prio-nm{color:var(--wn);}
.phi.sel{border-color:var(--dg);background:var(--dg-b);}
.phi.sel .prio-nm,.pcr.sel .prio-nm{color:var(--dg);}
.pcr.sel{border-color:#8b0000;background:rgba(139,0,0,.07);}
.pcr.sel .prio-nm{color:#8b0000;}

/* technicians */
.tech-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;}
.tech{display:flex;align-items:center;gap:10px;padding:12px 13px;border:1.5px solid var(--br);border-radius:var(--rs);cursor:pointer;transition:all .14s;background:var(--sf);}
.tech:hover:not(.unavail){border-color:var(--ac);background:var(--as);}
.tech.sel{border-color:var(--ac);background:var(--as);}
.tech.unavail{opacity:.42;cursor:not-allowed;}
.t-av{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-size:11px;font-weight:700;color:#fff;flex-shrink:0;}
.t-nm{font-size:13px;font-weight:600;color:var(--tx);}
.tech.sel .t-nm{color:var(--ac);}
.t-role{font-size:11px;color:var(--mu);}
.t-avail{display:flex;align-items:center;gap:4px;font-size:10.5px;margin-top:2px;}
.av-dot{width:6px;height:6px;border-radius:50%;flex-shrink:0;}
.d-ok{background:var(--ok);}
.d-bz{background:var(--wn);animation:pulse 1.5s infinite;}
.d-off{background:var(--mu);}
.t-radio{width:16px;height:16px;border-radius:50%;border:1.5px solid var(--br);margin-left:auto;flex-shrink:0;display:grid;place-items:center;transition:all .13s;}
.tech.sel .t-radio{border-color:var(--ac);background:var(--ac);}
.t-rdot{width:6px;height:6px;border-radius:50%;background:#fff;display:none;}
.tech.sel .t-rdot{display:block;}

/* contact */
.contact-card{display:flex;align-items:center;gap:12px;padding:12px 14px;background:var(--s2);border:1px solid var(--br);border-radius:var(--rs);}
.cc-av{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:700;color:#fff;flex-shrink:0;background:linear-gradient(135deg,#2f4de0,#6d88f8);}
.cc-nm{font-size:13.5px;font-weight:600;color:var(--tx);}
.cc-meta{font-size:12px;color:var(--m2);}
.cc-bdg{display:inline-flex;align-items:center;gap:4px;font-size:10.5px;font-weight:600;padding:1px 8px;border-radius:20px;background:var(--as);color:var(--ac);margin-top:3px;}

/* info boxes */
.ib{display:flex;align-items:flex-start;gap:10px;padding:11px 13px;border-radius:var(--rs);}
.ib-blue{background:var(--as);border:1px solid var(--ag);}
.ib-ok{background:var(--ok-b);border:1px solid var(--ok-r);}
.ib-warn{background:var(--wn-b);border:1px solid var(--wn-r);}
.ib-dg{background:var(--dg-b);border:1px solid var(--dg-r);}
.ib svg{width:16px;height:16px;flex-shrink:0;margin-top:1px;}
.ib-blue svg{stroke:var(--ac);}
.ib-ok svg{stroke:var(--ok);}
.ib-warn svg{stroke:var(--wn);}
.ib-dg svg{stroke:var(--dg);}
.ib p{font-size:12.5px;line-height:1.55;}
.ib-blue p{color:var(--ts);}
.ib-ok p{color:var(--ok);}
.ib-warn p{color:var(--wn);}
.ib-dg p{color:var(--dg);}

/* pre-checks */
.pchk{display:flex;align-items:flex-start;gap:10px;padding:10px 12px;background:var(--s2);border:1px solid var(--br);border-radius:var(--rs);cursor:pointer;transition:all .13s;margin-bottom:7px;}
.pchk:last-child{margin-bottom:0;}
.pchk.ck{background:var(--ok-b);border-color:var(--ok-r);}
.chk-box{width:17px;height:17px;border-radius:4px;border:1.5px solid var(--br);background:var(--sf);display:grid;place-items:center;flex-shrink:0;margin-top:1px;transition:all .13s;}
.pchk.ck .chk-box{background:var(--ok);border-color:var(--ok);}
.chk-box svg{width:10px;height:10px;display:none;stroke:#fff;}
.pchk.ck .chk-box svg{display:block;}
.pchk-lbl{font-size:13px;font-weight:500;color:var(--tx);}
.pchk.ck .pchk-lbl{color:var(--ok);}
.pchk-sub{font-size:11.5px;color:var(--m2);margin-top:1px;}
.pchk.ck .pchk-sub{color:var(--ok);opacity:.75;}

/* review card */
.rv-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;}
.rv-card{background:var(--s2);border:1px solid var(--br);border-radius:var(--rs);padding:12px 14px;}
.rv-lbl{font-size:10px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--mu);margin-bottom:5px;}
.rv-val{font-size:13.5px;font-weight:600;color:var(--tx);}
.rv-sub{font-size:11.5px;color:var(--m2);margin-top:2px;}
.rv-full{background:var(--s2);border:1px solid var(--br);border-radius:var(--rs);padding:12px 14px;margin-bottom:12px;}
.rv-fl{font-size:10px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--mu);margin-bottom:6px;}
.rv-fv{font-size:13.5px;color:var(--ts);line-height:1.65;}

/* nav */
.step-nav{display:flex;align-items:center;justify-content:space-between;margin-top:4px;}

/* wizard sidebar */
.wiz-sidebar{display:flex;flex-direction:column;gap:14px;position:sticky;top:134px;}

/* summary */
.sum-box{background:var(--s2);border:1px solid var(--br);border-radius:var(--rs);padding:13px 14px;}
.sb-row{display:flex;justify-content:space-between;align-items:baseline;padding:5px 0;border-bottom:0.5px solid var(--br);}
.sb-row:last-child{border-bottom:none;padding-bottom:0;}
.sb-l{font-size:12px;color:var(--m2);}
.sb-v{font-size:12.5px;font-weight:500;color:var(--tx);}
.sb-v.ac{color:var(--ac);}
.sb-v.ok{color:var(--ok);}
.sb-v.wn{color:var(--wn);}

/* ════════════════════════════════
   PAGE 3 — LIVE STATUS TRACKER
════════════════════════════════ */
.tracker-wrap{max-width:900px;margin:0 auto;padding:28px 28px 60px;}

.vis-header{background:var(--sf);border:1px solid var(--br);border-radius:var(--r) var(--r) 0 0;padding:20px 24px;box-shadow:var(--sh);}
.vh-top{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:16px;}
.vh-ref{font-family:var(--fh);font-size:11.5px;font-weight:700;color:var(--ac);background:var(--as);padding:3px 11px;border-radius:4px;letter-spacing:.04em;margin-bottom:6px;}
.vh-title{font-family:var(--fh);font-size:19px;font-weight:800;color:var(--tx);letter-spacing:-.3px;margin-bottom:4px;}
.vh-sub{font-size:13px;color:var(--m2);}
.vh-right{display:flex;flex-direction:column;align-items:flex-end;gap:6px;}
.live-badge{display:flex;align-items:center;gap:6px;padding:5px 12px;border-radius:20px;font-size:12px;font-weight:700;letter-spacing:.03em;border:1px solid var(--ok-r);background:var(--ok-b);color:var(--ok);}
.live-dot{width:8px;height:8px;border-radius:50%;background:var(--ok);position:relative;}
.live-dot::after{content:'';position:absolute;inset:-3px;border-radius:50%;background:var(--ok);opacity:.4;animation:ping 1.4s ease-out infinite;}
.vh-meta{display:flex;align-items:center;gap:14px;padding-top:14px;border-top:1px solid var(--br);flex-wrap:wrap;}
.vm-item{display:flex;align-items:center;gap:5px;font-size:12.5px;color:var(--m2);}
.vm-item svg{width:13px;height:13px;}
.vm-item strong{color:var(--ts);font-weight:500;}

/* overall progress */
.overall-prog{background:linear-gradient(135deg,#1a2470,#2f4de0 60%,#4868f8 100%);border-radius:0;padding:18px 24px;display:flex;align-items:center;gap:20px;position:relative;overflow:hidden;}
.overall-prog::before{content:'';position:absolute;inset:0;background:radial-gradient(ellipse at 85% 50%,rgba(255,255,255,.07),transparent 55%);}
.op-pct{font-family:var(--fh);font-size:30px;font-weight:800;color:#fff;letter-spacing:-.5px;position:relative;z-index:1;flex-shrink:0;}
.op-mid{flex:1;position:relative;z-index:1;}
.op-label{font-size:13px;font-weight:700;color:rgba(255,255,255,.85);margin-bottom:6px;}
.op-track{height:7px;background:rgba(255,255,255,.15);border-radius:10px;overflow:hidden;}
.op-fill{height:100%;border-radius:10px;background:linear-gradient(90deg,#4ade80,#22d55e);transition:width .6s cubic-bezier(.4,0,.2,1);}
.op-counts{display:flex;gap:14px;margin-top:6px;}
.op-ci{display:flex;align-items:center;gap:5px;font-size:11.5px;color:rgba(255,255,255,.6);}
.op-dot{width:7px;height:7px;border-radius:50%;}

/* status stages */
.stages{background:var(--sf);border:1px solid var(--br);border-top:none;}
.stage{border-bottom:1px solid var(--br);overflow:hidden;}
.stage:last-child{border-bottom:none;border-radius:0 0 var(--r) var(--r);}
.stage-head{display:flex;align-items:center;gap:14px;padding:16px 22px;cursor:pointer;user-select:none;transition:background .12s;}
.stage-head:hover{background:var(--s2);}
.stage-head.sh-done{background:rgba(26,143,92,.02);}
.stage-head.sh-active{background:rgba(47,77,224,.02);}
.stage-head.sh-locked{cursor:default;}
.stage-num{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;font-family:var(--fh);font-size:12px;font-weight:800;color:#fff;flex-shrink:0;transition:all .25s;}
.sn-done{background:var(--ok);}
.sn-active{background:var(--ac);box-shadow:0 0 0 4px var(--as);}
.sn-locked{background:var(--mu);}
.stage-info{flex:1;}
.stage-title{font-family:var(--fh);font-size:14px;font-weight:700;color:var(--tx);}
.sh-locked .stage-title{color:var(--mu);}
.stage-sub{font-size:12px;color:var(--m2);margin-top:1px;}
.stage-right{display:flex;align-items:center;gap:10px;}
.stage-pct-badge{font-family:var(--fh);font-size:13px;font-weight:800;padding:4px 13px;border-radius:20px;}
.spb-done{background:var(--ok-b);color:var(--ok);border:1px solid var(--ok-r);}
.spb-active{background:var(--as);color:var(--ac);border:1px solid var(--ag);}
.spb-part{background:var(--wn-b);color:var(--wn);border:1px solid var(--wn-r);}
.spb-lock{background:var(--s3);color:var(--mu);border:1px solid var(--br);}
.stage-bar-wrap{width:80px;}
.stage-bar-track{height:4px;background:var(--s3);border-radius:10px;overflow:hidden;}
.stage-bar-fill{height:100%;border-radius:10px;transition:width .4s cubic-bezier(.4,0,.2,1);}
.stage-status-pill{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:600;padding:4px 11px;border-radius:20px;}
.ssp-done{background:var(--ok-b);color:var(--ok);}
.ssp-active{background:var(--as);color:var(--ac);}
.ssp-lock{background:var(--s3);color:var(--mu);}
.ssp-dot{width:6px;height:6px;border-radius:50%;}
.ssp-active .ssp-dot{background:var(--ac);animation:pulse 1.6s infinite;}
.stage-chev{color:var(--mu);transition:transform .22s;}
.stage-chev.open{transform:rotate(90deg);}
.stage-chev svg{width:16px;height:16px;}

/* stage body items */
.stage-body{display:none;}
.stage-body.open{display:block;}

/* timeline items */
.tl-item{display:flex;align-items:flex-start;gap:0;padding:13px 22px;border-top:1px solid var(--br);transition:background .12s;}
.tl-item:hover{background:var(--s2);}
.tl-item.ti-done{background:rgba(26,143,92,.015);}
.tl-item.ti-active{background:rgba(47,77,224,.015);}
.tl-left{width:38px;display:flex;justify-content:center;padding-top:1px;flex-shrink:0;}
.tl-circle{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;transition:all .2s;}
.tlc-done{background:var(--ok);border:2px solid var(--ok);}
.tlc-done svg{stroke:#fff;}
.tlc-active{background:var(--ac);border:2px solid var(--ac);}
.tlc-active svg{stroke:#fff;}
.tlc-pending{background:var(--sf);border:2px solid var(--br);}
.tlc-pending svg{stroke:var(--mu);}
.tl-circle svg{width:10px;height:10px;}
.tl-main{flex:1;padding-right:10px;}
.tl-title{font-size:13.5px;font-weight:600;color:var(--tx);}
.ti-done .tl-title{color:var(--m2);}
.tl-strike{position:relative;display:inline;}
.tl-strike::after{content:'';position:absolute;top:50%;left:0;height:1.5px;background:currentColor;opacity:.35;width:0;transition:width .3s ease .1s;}
.ti-done .tl-strike::after{width:100%;}
.tl-desc{font-size:12px;color:var(--m2);margin-top:2px;line-height:1.5;}
.tl-meta{display:flex;align-items:center;gap:10px;margin-top:6px;flex-wrap:wrap;}
.tm-chip{display:flex;align-items:center;gap:4px;font-size:11.5px;color:var(--m2);}
.tm-chip svg{width:11px;height:11px;flex-shrink:0;}
.tm-chip.tm-ok{color:var(--ok);font-weight:500;}
.tm-chip.tm-ac{color:var(--ac);font-weight:500;}
.tl-status-pill{display:inline-flex;align-items:center;gap:3px;font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:20px;white-space:nowrap;}
.tp-done{background:var(--ok-b);color:var(--ok);}
.tp-active{background:var(--as);color:var(--ac);}
.tp-pend{background:var(--wn-b);color:var(--wn);}
.tl-actions{display:flex;flex-direction:column;gap:5px;flex-shrink:0;align-items:flex-end;}
.act-btn{display:inline-flex;align-items:center;gap:5px;padding:5px 11px;border-radius:var(--rs);font-family:var(--fb);font-size:11.5px;font-weight:600;cursor:pointer;border:none;transition:all .13s;white-space:nowrap;}
.act-btn svg{width:12px;height:12px;}
.abtn-mark{background:var(--as);color:var(--ac);border:1px solid var(--ag);}
.abtn-mark:hover{background:var(--ag);}
.abtn-done{background:var(--ok-b);color:var(--ok);border:1px solid var(--ok-r);cursor:default;}
.abtn-undo{background:transparent;color:var(--mu);border:1px solid var(--br);font-size:11px;padding:4px 9px;}
.abtn-undo:hover{color:var(--dg);border-color:var(--dg);}

/* advance banner */
.adv-banner{display:none;align-items:center;gap:12px;padding:12px 22px;background:rgba(26,143,92,.06);border-top:1px solid var(--ok-r);}
.adv-banner.show{display:flex;animation:fadeUp .25s ease both;}
.adv-ring{width:30px;height:30px;border-radius:50%;background:var(--ok);display:grid;place-items:center;flex-shrink:0;}
.adv-ring svg{width:13px;height:13px;stroke:#fff;}
.adv-text{font-size:13px;font-weight:600;color:var(--ok);}
.adv-sub{font-size:11.5px;color:var(--m2);}
.adv-btn{margin-left:auto;display:inline-flex;align-items:center;gap:6px;padding:7px 16px;border-radius:var(--rs);background:var(--ok);color:#fff;font-family:var(--fb);font-size:12.5px;font-weight:700;border:none;cursor:pointer;transition:all .14s;white-space:nowrap;}
.adv-btn:hover{background:#14774c;transform:translateY(-1px);}
.adv-btn svg{width:12px;height:12px;}

/* tracker footer */
.tracker-foot{display:flex;align-items:center;gap:14px;padding:13px 22px;background:var(--s2);border-top:2px solid var(--br);border-radius:0 0 var(--r) var(--r);}
.ft-s{display:flex;align-items:center;gap:5px;font-size:12.5px;}
.ft-dot{width:8px;height:8px;border-radius:50%;}
.ft-v{font-weight:700;color:var(--tx);}
.ft-l{color:var(--m2);}
.ft-div{width:1px;height:16px;background:var(--br);}
.ft-overall{margin-left:auto;display:flex;align-items:center;gap:8px;}
.ft-ol{font-size:12px;color:var(--m2);}
.ft-ov{font-family:var(--fh);font-size:18px;font-weight:800;color:var(--ac);}

/* success overlay */
.suc-ov{position:fixed;inset:0;background:rgba(240,243,251,.96);display:none;flex-direction:column;align-items:center;justify-content:center;z-index:100;animation:fadeIn .25s ease;}
.suc-ov.show{display:flex;}
.suc-card{background:var(--sf);border:1px solid var(--br);border-radius:var(--rl);box-shadow:var(--shm);padding:36px 40px;text-align:center;max-width:460px;width:100%;animation:pop .33s ease both;}
.suc-ring{width:68px;height:68px;border-radius:50%;background:var(--ok-b);border:2px solid var(--ok-r);display:grid;place-items:center;margin:0 auto 16px;}
.suc-ring svg{width:28px;height:28px;stroke:var(--ok);stroke-dasharray:40;stroke-dashoffset:40;animation:checkDraw .5s .3s ease forwards;fill:none;stroke-width:2.5;stroke-linecap:round;}
.suc-title{font-family:var(--fh);font-size:20px;font-weight:800;color:var(--tx);letter-spacing:-.3px;margin-bottom:5px;}
.suc-ref{font-family:var(--fh);font-size:24px;font-weight:800;color:var(--ac);margin-bottom:7px;letter-spacing:-.3px;}
.suc-sub{font-size:13px;color:var(--m2);line-height:1.6;margin-bottom:20px;}
.suc-det{background:var(--s2);border:1px solid var(--br);border-radius:var(--rs);padding:12px 14px;margin-bottom:20px;display:flex;flex-direction:column;gap:7px;text-align:left;}
.suc-det-row{display:flex;justify-content:space-between;align-items:center;font-size:13px;}
.sdr-l{color:var(--m2);}
.sdr-v{font-weight:600;color:var(--tx);}
.suc-acts{display:flex;gap:9px;justify-content:center;}

/* toast */
.toast{position:fixed;bottom:22px;right:22px;background:var(--tx);color:#fff;padding:12px 18px;border-radius:var(--r);display:flex;align-items:center;gap:9px;font-size:13.5px;font-weight:500;box-shadow:var(--shm);z-index:200;animation:pop .28s ease both;}
.toast svg{width:15px;height:15px;}
.toast.h{display:none;}
</style>
</head>
<body>

<!-- ════════════════════════════════
     PAGE 1 — TICKET DETAIL
════════════════════════════════ -->
<div class="page on" id="pg-ticket">

  <div class="topbar">
    <div class="tb-logo"><div class="tb-mark">A</div><div class="tb-name">AssetIQ</div></div>
    <div class="tb-sep"></div>
    <div class="tb-bc">
      <a href="#">Dashboard</a><span class="sep">›</span>
      <a href="#">Tickets</a><span class="sep">›</span>
      <span class="cur">TKT-2841</span>
    </div>
    <div class="tb-right">
      <button class="btn btn-ghost btn-sm">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18.36 6.64a9 9 0 11-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>
        Escalate
      </button>
      <div class="chip"><div class="chip-av">SB</div><span class="chip-nm">Suresh Babu</span></div>
    </div>
  </div>

  <div class="tkt-layout">
    <div class="tkt-main">

      <!-- Ticket Header -->
      <div class="tkt-header">
        <div class="th-meta">
          <span class="th-id">TKT-2841</span>
          <span class="bdg b-ip"><span class="bdg-dot"></span>In Progress</span>
          <span class="bdg b-hi">🔴 High Priority</span>
          <span class="bdg b-hw">🔧 Hardware</span>
        </div>
        <div class="th-title">Dell Latitude 5540 — Battery not charging beyond 42%, laptop overheating during video calls</div>
        <div class="th-meta2">
          <span class="meta-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>Opened <strong>11 May 2025, 10:34 AM</strong></span>
          <span class="meta-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>Customer: <strong>Karthik Reddy, Infosys Ltd</strong></span>
          <span class="meta-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></svg><strong>Hyderabad HQ — Floor 3</strong></span>
          <span class="meta-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/></svg>SLA: <strong style="color:var(--wn);">14 May 2025, 5 PM ⚠️</strong></span>
        </div>
      </div>

      <!-- Schedule Visit CTA -->
      <div class="visit-cta">
        <div class="vcta-head">
          <div class="vcta-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg></div>
          <span class="vcta-title">Remote resolution failed — on-site visit required</span>
          <span style="margin-left:auto;font-size:12px;color:var(--m2);">2 remote attempts made</span>
        </div>
        <div class="vcta-body">
          <div class="vcta-content">
            <p class="vcta-desc">Both remote support attempts were unable to resolve the hardware fault. Battery cell 3 failure requires physical replacement by a technician on-site. Schedule a technician visit to proceed with resolution.</p>
            <div class="vcta-steps">
              <div class="vcta-step">
                <div class="vcta-step-num">1</div>
                <div><div class="vcta-step-nm">Log remote attempt & reason for escalation</div><div class="vcta-step-sub">Document what was tried and why it failed</div></div>
              </div>
              <div class="vcta-step">
                <div class="vcta-step-num">2</div>
                <div><div class="vcta-step-nm">Schedule visit, assign technician & set time</div><div class="vcta-step-sub">Choose date, slot, technician and customer contact</div></div>
              </div>
              <div class="vcta-step">
                <div class="vcta-step-num">3</div>
                <div><div class="vcta-step-nm">Confirm and track live visit progress</div><div class="vcta-step-sub">Track technician status from en-route to completed</div></div>
              </div>
            </div>
            <div style="display:flex;gap:9px;">
              <button class="btn btn-primary" onclick="goTo('pg-wizard')">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                Schedule Technician Visit
              </button>
              <button class="btn btn-ghost btn-sm" onclick="goTo('pg-tracker')">View Existing Visit</button>
            </div>
          </div>
          <div class="vcta-side">
            <div class="vcta-illus">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z"/></svg>
              <span>On-site fix</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Remote attempts log -->
      <div class="remote-log">
        <div class="rl-head">
          <span class="card-title">Remote Resolution Attempts</span>
          <span style="font-size:12px;color:var(--dg);font-weight:600;">2 attempts — both failed</span>
        </div>
        <div class="rl-item">
          <div class="rl-ico" style="background:var(--as);"><svg viewBox="0 0 24 24" fill="none" stroke="var(--ac)" stroke-width="2"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z"/></svg></div>
          <div>
            <div class="rl-nm">Phone Support — 45 mins</div>
            <div class="rl-meta">Suresh Babu · 11 May 2025, 11:00 AM · Guided firmware update and BIOS battery calibration</div>
            <span class="rl-result r-fail">✕ Unresolved — hardware fault confirmed</span>
          </div>
        </div>
        <div class="rl-item">
          <div class="rl-ico" style="background:var(--pu-b);"><svg viewBox="0 0 24 24" fill="none" stroke="var(--pu)" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg></div>
          <div>
            <div class="rl-nm">Remote Desktop (Dell SupportAssist) — 35 mins</div>
            <div class="rl-meta">Suresh Babu · 11 May 2025, 2:30 PM · Full diagnostics run, battery health report exported</div>
            <span class="rl-result r-fail">✕ Unresolved — cell 3 failure requires physical replacement</span>
          </div>
        </div>
      </div>

    </div><!-- /tkt-main -->

    <!-- Right sidebar -->
    <div class="tkt-sidebar">
      <div class="sc" style="animation-delay:.04s">
        <div class="sc-head">Ticket Details</div>
        <div class="sc-body">
          <div class="sf"><div class="sfl">Status</div><div style="display:inline-flex;align-items:center;gap:5px;background:var(--wn-b);color:var(--wn);border:1px solid var(--wn-r);padding:3px 10px;border-radius:20px;font-size:11.5px;font-weight:600;"><span style="width:6px;height:6px;border-radius:50%;background:var(--wn);animation:pulse 1.8s infinite;display:inline-block;"></span>In Progress</div></div>
          <div class="sf"><div class="sfl">Priority</div><div class="sfv"><span class="bdg b-hi" style="padding:2px 9px;">🔴 High</span></div></div>
          <div class="sf"><div class="sfl">Assigned To</div><div class="sfv">Suresh Babu</div></div>
          <div class="sf"><div class="sfl">Customer</div><div class="sfv">Karthik Reddy</div><div style="font-size:11.5px;color:var(--mu);">Infosys Ltd · Enterprise</div></div>
          <div class="sdiv"></div>
          <div class="sf"><div class="sfl">SLA Due</div><div class="sfv wn">14 May 2025, 5:00 PM ⚠️</div></div>
          <div class="sf"><div class="sfl">Vendor Case</div><div class="sfv ac">Dell #DS-78234</div></div>
        </div>
      </div>
      <div class="sc" style="animation-delay:.08s">
        <div class="sc-head">Asset & Warranty</div>
        <div class="sc-body">
          <div class="sf"><div class="sfl">Device</div><div class="sfv">Dell Latitude 5540 Core i7</div></div>
          <div class="sf"><div class="sfl">Asset ID</div><div class="sfv ac">AST-00412</div></div>
          <div class="sf"><div class="sfl">Warranty</div><div class="sfv ok">Valid till Jan 2027 ✓</div></div>
          <div class="sf"><div class="sfl">Value</div><div class="sfv mu">₹92,500 · PO-2024-0118</div></div>
        </div>
      </div>
    </div>
  </div>
</div><!-- /pg-ticket -->


<!-- ════════════════════════════════
     PAGE 2 — 3-STEP WIZARD
════════════════════════════════ -->
<div class="page" id="pg-wizard">

  <div class="wiz-topbar">
    <div class="tb-logo"><div class="tb-mark">A</div><div class="tb-name">AssetIQ</div></div>
    <div class="tb-sep"></div>
    <div class="tb-bc">
      <a onclick="goTo('pg-ticket')">TKT-2841</a>
      <span class="sep">›</span>
      <span class="cur">Schedule Technician Visit</span>
    </div>
    <div class="tb-right">
      <button class="btn btn-ghost btn-sm" onclick="goTo('pg-ticket')">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>
        Back to Ticket
      </button>
      <div class="chip"><div class="chip-av">SB</div><span class="chip-nm">Suresh Babu</span></div>
    </div>
  </div>

  <div class="wiz-step-bar">
    <div class="wiz-step-row">
      <div class="ws active" id="ws1" data-step="1">
        <div class="ws-circle"><span class="num">1</span><svg class="chk" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg></div>
        <div class="ws-label">Remote Attempt</div>
        <div class="ws-sub">Log & document</div>
      </div>
      <div class="ws" id="ws2" data-step="2">
        <div class="ws-circle"><span class="num">2</span><svg class="chk" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg></div>
        <div class="ws-label">Schedule & Assign</div>
        <div class="ws-sub">Date, slot & technician</div>
      </div>
      <div class="ws" id="ws3" data-step="3">
        <div class="ws-circle"><span class="num">3</span><svg class="chk" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg></div>
        <div class="ws-label">Review & Confirm</div>
        <div class="ws-sub">Submit & track</div>
      </div>
    </div>
    <div class="progress-line"><div class="progress-fill" id="wiz-prog" style="width:17%;"></div></div>
  </div>

  <div class="wiz-body">
    <div class="wiz-main">

      <!-- STEP 1 -->
      <div class="step-panel on" id="sp1">
        <div class="fsec">
          <div class="fsh"><div class="fsh-num">1</div><span class="fsh-title">Remote resolution attempt record</span><span class="fsh-sub">Required before scheduling</span></div>
          <div class="fsb">
            <div class="ib ib-dg"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg><p><strong>Remote resolution failed.</strong> On-site technician visit is required. Document the attempts below — this is mandatory for SLA compliance.</p></div>
            <div class="two">
              <div class="fg"><label class="fl">Method used <span class="req">*</span></label><div class="sw"><select class="si" id="s1-method"><option selected>Phone support</option><option>Remote desktop (AnyDesk / TeamViewer)</option><option>Chat / messaging</option><option>Dell SupportAssist remote</option><option>Email guided troubleshooting</option></select></div></div>
              <div class="fg"><label class="fl">Attempt duration</label><div class="sw"><select class="si"><option>Less than 30 mins</option><option selected>30 – 60 mins</option><option>1 – 2 hours</option><option>More than 2 hours</option></select></div></div>
            </div>
            <div class="fg"><label class="fl">Why remote resolution failed <span class="req">*</span></label><textarea class="ta" id="s1-reason">Battery cell 3 confirmed failed via Dell SupportAssist. BIOS health report shows hardware fault — cell 3 non-functional. Remote firmware update did not restore charging. Physical battery replacement required on-site.</textarea><span class="ferr" id="e-s1-reason">Please describe why remote resolution failed.</span></div>
            <div class="two">
              <div class="fg"><label class="fl">Number of attempts</label><div class="sw"><select class="si"><option>1 attempt</option><option selected>2 attempts</option><option>3 attempts</option><option>More than 3</option></select></div></div>
              <div class="fg"><label class="fl">Last attempt date</label><input class="fi" type="date" id="s1-date" value="2025-05-11"/></div>
            </div>
            <div class="fg"><label class="fl">Diagnostic findings <span class="opt">(optional)</span></label><textarea class="ta" style="min-height:66px;">Dell SupportAssist battery report: Cell 3 — FAILED (0% capacity). Cells 1, 2, 4 — OK. Battery charges to max 42% then stops. BIOS confirms hardware fault not addressable remotely.</textarea></div>
          </div>
        </div>
        <div class="step-nav">
          <button class="btn btn-ghost" onclick="goTo('pg-ticket')">Cancel</button>
          <button class="btn btn-primary" onclick="goNext(1)">Continue — Schedule Visit <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg></button>
        </div>
      </div>

      <!-- STEP 2 -->
      <div class="step-panel" id="sp2">

        <div class="fsec">
          <div class="fsh"><div class="fsh-num">1</div><span class="fsh-title">Visit type & date</span></div>
          <div class="fsb">
            <div class="fg">
              <label class="fl">Visit type <span class="req">*</span></label>
              <div class="vtype-grid" id="vtype-grid">
                <div class="vtype sel" onclick="selVtype(this,'Diagnosis & Repair')"><div class="vtype-ico">🔧</div><div class="vtype-nm">Diagnosis & Repair</div><div class="vtype-sub">Full on-site fix</div></div>
                <div class="vtype" onclick="selVtype(this,'Hardware Replacement')"><div class="vtype-ico">🖥️</div><div class="vtype-nm">Hardware Replacement</div><div class="vtype-sub">Swap component</div></div>
                <div class="vtype" onclick="selVtype(this,'Inspection Only')"><div class="vtype-ico">🔍</div><div class="vtype-nm">Inspection Only</div><div class="vtype-sub">Assess & report</div></div>
                <div class="vtype" onclick="selVtype(this,'Data Backup')"><div class="vtype-ico">💾</div><div class="vtype-nm">Data Backup</div><div class="vtype-sub">Before hardware work</div></div>
                <div class="vtype" onclick="selVtype(this,'OEM Vendor Visit')"><div class="vtype-ico">🏭</div><div class="vtype-nm">OEM Vendor Visit</div><div class="vtype-sub">Dell / HP technician</div></div>
                <div class="vtype" onclick="selVtype(this,'Post-Repair Verify')"><div class="vtype-ico">✅</div><div class="vtype-nm">Post-Repair Verify</div><div class="vtype-sub">Confirm fix</div></div>
              </div>
            </div>
            <div class="two">
              <div class="fg"><label class="fl">Visit date <span class="req">*</span></label><input class="fi" type="date" id="s2-date"/><span class="fhint">Min 24h from now. Customer notified on submit.</span></div>
              <div class="fg"><label class="fl">Visit priority <span class="req">*</span></label>
                <div class="prio-row">
                  <div class="prio plo" onclick="selPrio(this,'lo')"><div class="prio-em">🟢</div><div class="prio-nm">Low</div><div class="prio-sl">3–5 days</div></div>
                  <div class="prio pnm sel" onclick="selPrio(this,'nm')"><div class="prio-em">🟡</div><div class="prio-nm">Normal</div><div class="prio-sl">1–2 days</div></div>
                  <div class="prio phi" onclick="selPrio(this,'hi')"><div class="prio-em">🔴</div><div class="prio-nm">Urgent</div><div class="prio-sl">Same day</div></div>
                  <div class="prio pcr" onclick="selPrio(this,'cr')"><div class="prio-em">🚨</div><div class="prio-nm">Critical</div><div class="prio-sl">ASAP</div></div>
                </div>
              </div>
            </div>
            <div class="fg">
              <label class="fl">Time slot <span class="req">*</span></label>
              <div class="slot-grid">
                <div class="slot taken"><div class="slot-t">9:00 AM</div><div class="slot-l">Morning</div><span class="slot-tag tag-tk">Taken</span></div>
                <div class="slot taken"><div class="slot-t">10:00 AM</div><div class="slot-l">Morning</div><span class="slot-tag tag-tk">Taken</span></div>
                <div class="slot" onclick="selSlot(this,'11:00 AM')"><div class="slot-t">11:00 AM</div><div class="slot-l">Late morning</div><span class="slot-tag tag-ok">Available</span></div>
                <div class="slot" onclick="selSlot(this,'12:00 PM')"><div class="slot-t">12:00 PM</div><div class="slot-l">Noon</div><span class="slot-tag tag-ok">Available</span></div>
                <div class="slot taken"><div class="slot-t">1:00 PM</div><div class="slot-l">Afternoon</div><span class="slot-tag tag-tk">Taken</span></div>
                <div class="slot sel" onclick="selSlot(this,'2:00 PM')"><div class="slot-t">2:00 PM</div><div class="slot-l">Afternoon</div><span class="slot-tag tag-pf">Preferred</span></div>
                <div class="slot" onclick="selSlot(this,'3:00 PM')"><div class="slot-t">3:00 PM</div><div class="slot-l">Afternoon</div><span class="slot-tag tag-ok">Available</span></div>
                <div class="slot" onclick="selSlot(this,'4:00 PM')"><div class="slot-t">4:00 PM</div><div class="slot-l">Late afternoon</div><span class="slot-tag tag-ok">Available</span></div>
              </div>
            </div>
            <div class="two">
              <div class="fg"><label class="fl">Location <span class="req">*</span></label><div class="sw"><select class="si"><option selected>Hyderabad HQ — Floor 3</option><option>Hyderabad HQ — Floor 1 (IT helpdesk)</option><option>Hyderabad HQ — Server room B2</option><option>Bangalore office — Floor 2</option></select></div></div>
              <div class="fg"><label class="fl">Estimated duration</label><div class="sw"><select class="si"><option>30 minutes</option><option>1 hour</option><option selected>1.5 – 2 hours</option><option>Half day</option><option>Full day</option></select></div></div>
            </div>
          </div>
        </div>

        <div class="fsec">
          <div class="fsh"><div class="fsh-num">2</div><span class="fsh-title">Assign technician</span><span class="fsh-sub">Select available agent</span></div>
          <div class="fsb">
            <div class="tech-grid" id="tech-grid">
              <div class="tech sel" onclick="selTech(this,'Suresh Babu','SB')">
                <div class="t-av" style="background:linear-gradient(135deg,#2f4de0,#6d88f8);">SB</div>
                <div style="flex:1;"><div class="t-nm">Suresh Babu</div><div class="t-role">Senior tech · Hardware &amp; Networking</div><div class="t-avail"><div class="av-dot d-ok"></div><span style="font-size:10.5px;color:var(--ok);">Available today</span></div></div>
                <div class="t-radio"><div class="t-rdot"></div></div>
              </div>
              <div class="tech" onclick="selTech(this,'Rajesh Kumar','RK')">
                <div class="t-av" style="background:linear-gradient(135deg,#0b8c78,#2ecc95);">RK</div>
                <div style="flex:1;"><div class="t-nm">Rajesh Kumar</div><div class="t-role">Hardware specialist · Dell certified</div><div class="t-avail"><div class="av-dot d-ok"></div><span style="font-size:10.5px;color:var(--ok);">Available 2–5 PM</span></div></div>
                <div class="t-radio"><div class="t-rdot"></div></div>
              </div>
              <div class="tech unavail">
                <div class="t-av" style="background:linear-gradient(135deg,#7c3aed,#a78bfa);">AS</div>
                <div style="flex:1;"><div class="t-nm">Ananya Sharma</div><div class="t-role">Software support · License &amp; SaaS</div><div class="t-avail"><div class="av-dot d-bz"></div><span style="font-size:10.5px;color:var(--wn);">Busy until 3 PM</span></div></div>
                <div class="t-radio"><div class="t-rdot"></div></div>
              </div>
              <div class="tech" onclick="selTech(this,'Deepak Nair','DN')">
                <div class="t-av" style="background:linear-gradient(135deg,#b87800,#f5a623);">DN</div>
                <div style="flex:1;"><div class="t-nm">Deepak Nair</div><div class="t-role">Field technician · Hardware</div><div class="t-avail"><div class="av-dot d-ok"></div><span style="font-size:10.5px;color:var(--ok);">Available all day</span></div></div>
                <div class="t-radio"><div class="t-rdot"></div></div>
              </div>
            </div>
            <div class="two">
              <div class="fg"><label class="fl">Backup technician</label><div class="sw"><select class="si"><option selected>Rajesh Kumar</option><option>Deepak Nair</option><option>None</option></select></div></div>
              <div class="fg"><label class="fl">Vendor RMA / Case ref.</label><input class="fi" type="text" value="Dell ProSupport #DS-78234 / RMA-DELL-20250514"/></div>
            </div>
            <div class="fg"><label class="fl">Instructions for technician <span class="opt">(optional)</span></label><textarea class="ta" style="min-height:60px;">Bring battery replacement tools. Dell battery pack supplied by vendor. Coordinate with Karthik Reddy 30 mins before arrival. Update ticket immediately after fix verified.</textarea></div>
          </div>
        </div>

        <div class="fsec">
          <div class="fsh"><div class="fsh-num">3</div><span class="fsh-title">Customer contact</span></div>
          <div class="fsb">
            <div class="contact-card">
              <div class="cc-av">KR</div>
              <div style="flex:1;"><div class="cc-nm">Karthik Reddy</div><div class="cc-meta">Infosys Ltd · karthik@infosys.com · +91 98765 43210</div><span class="cc-bdg">↗ Primary contact on ticket</span></div>
              <button class="btn btn-ghost btn-sm">Change</button>
            </div>
            <div class="two">
              <div class="fg"><label class="fl">On-site contact <span class="opt">(if different)</span></label><input class="fi" type="text" placeholder="Name of person receiving technician"/></div>
              <div class="fg"><label class="fl">Availability notes</label><input class="fi" type="text" value="Available after 1:30 PM. Not available 9:30–10:30 AM."/></div>
            </div>
            <div class="ib ib-ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg><p>Customer will receive email &amp; SMS confirmation on submit. Reminder sent 2 hours before visit.</p></div>
          </div>
        </div>

        <div class="step-nav">
          <button class="btn btn-ghost" onclick="goBack(2)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="19 12 5 12"/><polyline points="12 19 5 12 12 5"/></svg> Back</button>
          <button class="btn btn-primary" onclick="goNext(2)">Review & Confirm <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg></button>
        </div>
      </div>

      <!-- STEP 3 -->
      <div class="step-panel" id="sp3">
        <div class="fsec">
          <div class="fsh"><div class="fsh-num" style="background:var(--ok);">✓</div><span class="fsh-title">Review visit details</span><span class="fsh-sub">Confirm everything before submitting</span></div>
          <div class="fsb">
            <div class="rv-grid" id="rv-grid">
              <div class="rv-card"><div class="rv-lbl">Visit type</div><div class="rv-val" id="rv-type">Diagnosis & Repair</div></div>
              <div class="rv-card"><div class="rv-lbl">Date & time</div><div class="rv-val" id="rv-dt">14 May 2025 · 2:00 PM</div></div>
              <div class="rv-card"><div class="rv-lbl">Location</div><div class="rv-val">Hyderabad HQ — Floor 3</div></div>
              <div class="rv-card"><div class="rv-lbl">Duration</div><div class="rv-val">1.5 – 2 hours</div></div>
              <div class="rv-card"><div class="rv-lbl">Technician</div><div class="rv-val" id="rv-tech">Suresh Babu</div></div>
              <div class="rv-card"><div class="rv-lbl">Priority</div><div class="rv-val" id="rv-prio">🟡 Normal · 1–2 days</div></div>
              <div class="rv-card"><div class="rv-lbl">Customer contact</div><div class="rv-val">Karthik Reddy</div><div class="rv-sub">Infosys Ltd · Floor 3</div></div>
              <div class="rv-card"><div class="rv-lbl">Vendor case</div><div class="rv-val" style="color:var(--ac);">Dell #DS-78234</div></div>
            </div>
            <div class="rv-full"><div class="rv-fl">Why remote failed</div><div class="rv-fv" id="rv-reason">Battery cell 3 confirmed failed via Dell SupportAssist diagnostics. Physical replacement required on-site.</div></div>
            <div class="ib ib-warn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg><p><strong>SLA breach risk:</strong> TKT-2841 SLA deadline is 14 May 2025, 5:00 PM. Schedule for 14 May afternoon to remain compliant.</p></div>
          </div>
        </div>
        <div class="step-nav">
          <button class="btn btn-ghost" onclick="goBack(3)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="19 12 5 12"/><polyline points="12 19 5 12 12 5"/></svg> Back</button>
          <button class="btn btn-primary" style="background:var(--ok);" onclick="confirmVisit()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            Confirm & Schedule Visit
          </button>
        </div>
      </div>

    </div><!-- /wiz-main -->

    <!-- Wizard sidebar -->
    <div class="wiz-sidebar">
      <div class="sc" style="animation-delay:.04s;">
        <div class="sc-head">Visit Summary</div>
        <div class="sc-body">
          <div class="sum-box">
            <div class="sb-row"><span class="sb-l">Type</span><span class="sb-v ac" id="s-type">Diagnosis & Repair</span></div>
            <div class="sb-row"><span class="sb-l">Date & time</span><span class="sb-v" id="s-dt">14 May 2025 · 2:00 PM</span></div>
            <div class="sb-row"><span class="sb-l">Technician</span><span class="sb-v" id="s-tech">Suresh Babu</span></div>
            <div class="sb-row"><span class="sb-l">Priority</span><span class="sb-v wn" id="s-prio">🟡 Normal</span></div>
            <div class="sb-row"><span class="sb-l">Location</span><span class="sb-v" style="font-size:12px;">HQ Floor 3</span></div>
            <div class="sb-row"><span class="sb-l">Status</span><span class="sb-v ac">Scheduling…</span></div>
          </div>
        </div>
      </div>
      <div class="sc" style="animation-delay:.08s;">
        <div class="sc-head">SLA Reference</div>
        <div class="sc-body">
          <div class="sum-box" style="gap:0;">
            <div class="sb-row"><span class="sb-l">🚨 Critical</span><span class="sb-v" style="color:var(--dg);">2 hours</span></div>
            <div class="sb-row"><span class="sb-l">🔴 Urgent</span><span class="sb-v" style="color:var(--dg);">4 hours</span></div>
            <div class="sb-row"><span class="sb-l">🟡 Normal</span><span class="sb-v" style="color:var(--wn);">1–2 days</span></div>
            <div class="sb-row"><span class="sb-l">🟢 Low</span><span class="sb-v" style="color:var(--ok);">3–5 days</span></div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Success overlay -->
  <div class="suc-ov" id="suc-ov">
    <div class="suc-card">
      <div class="suc-ring"><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg></div>
      <div class="suc-title">Visit Scheduled!</div>
      <div class="suc-ref" id="suc-ref">VIS-2025-0089</div>
      <div class="suc-sub">Technician and customer have been notified. Track live visit progress from the status dashboard.</div>
      <div class="suc-det">
        <div class="suc-det-row"><span class="sdr-l">Date & Time</span><span class="sdr-v" id="suc-dt">14 May 2025 · 2:00 PM</span></div>
        <div class="suc-det-row"><span class="sdr-l">Technician</span><span class="sdr-v" id="suc-tech">Suresh Babu</span></div>
        <div class="suc-det-row"><span class="sdr-l">Location</span><span class="sdr-v">Hyderabad HQ — Floor 3</span></div>
        <div class="suc-det-row"><span class="sdr-l">Ticket</span><span class="sdr-v" style="color:var(--ac);">TKT-2841</span></div>
        <div class="suc-det-row"><span class="sdr-l">Status</span><span class="sdr-v" style="color:var(--ok);">Scheduled ✓</span></div>
      </div>
      <div class="suc-acts">
        <button class="btn btn-primary" onclick="goToTracker()">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
          Track Live Visit
        </button>
        <button class="btn btn-ghost" onclick="goTo('pg-ticket')">Back to Ticket</button>
      </div>
    </div>
  </div>
</div><!-- /pg-wizard -->


<!-- ════════════════════════════════
     PAGE 3 — LIVE STATUS TRACKER
════════════════════════════════ -->
<div class="page" id="pg-tracker">

  <div class="topbar">
    <div class="tb-logo"><div class="tb-mark">A</div><div class="tb-name">AssetIQ</div></div>
    <div class="tb-sep"></div>
    <div class="tb-bc">
      <a onclick="goTo('pg-ticket')">TKT-2841</a><span class="sep">›</span>
      <span class="cur">Visit Status — VIS-2025-0089</span>
    </div>
    <div class="tb-right">
      <button class="btn btn-ghost btn-sm" onclick="goTo('pg-ticket')">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>
        Back to Ticket
      </button>
      <div class="chip"><div class="chip-av">SB</div><span class="chip-nm">Suresh Babu</span></div>
    </div>
  </div>

  <div class="tracker-wrap">

    <!-- Visit header -->
    <div class="vis-header">
      <div class="vh-top">
        <div>
          <div class="vh-ref" id="tr-ref">VIS-2025-0089</div>
          <div class="vh-title">On-site Technician Visit</div>
          <div class="vh-sub">Dell Latitude 5540 — Battery replacement · Hyderabad HQ Floor 3</div>
        </div>
        <div class="vh-right">
          <div class="live-badge"><div class="live-dot"></div>LIVE</div>
          <div style="font-size:12px;color:var(--m2);text-align:right;">Last updated: <strong id="tr-lastupd" style="color:var(--ts);">just now</strong></div>
        </div>
      </div>
      <div class="vh-meta">
        <span class="vm-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>Scheduled: <strong id="tr-dt">14 May 2025, 2:00 PM</strong></span>
        <span class="vm-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>Technician: <strong id="tr-tech">Suresh Babu</strong></span>
        <span class="vm-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></svg><strong>Hyderabad HQ — Floor 3</strong></span>
        <span class="vm-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>Ticket: <strong style="color:var(--ac);">TKT-2841</strong></span>
      </div>
    </div>

    <!-- Overall progress bar -->
    <div class="overall-prog" id="ovr-prog">
      <div class="op-pct" id="ovr-pct">0%</div>
      <div class="op-mid">
        <div class="op-label">Visit in progress — <span id="ovr-stage-label">Scheduled</span></div>
        <div class="op-track"><div class="op-fill" id="ovr-fill" style="width:0%;"></div></div>
        <div class="op-counts">
          <div class="op-ci"><div class="op-dot" style="background:#4ade80;"></div><span id="cnt-done">0 completed</span></div>
          <div class="op-ci"><div class="op-dot" style="background:#fbbf24;"></div><span id="cnt-pend">All pending</span></div>
        </div>
      </div>
    </div>

    <!-- Stages -->
    <div class="stages">

      <!-- Stage 1: Pre-Visit -->
      <div class="stage" id="stg-pre">
        <div class="stage-head sh-done" onclick="toggleStage('pre')">
          <div class="stage-num sn-done">✓</div>
          <div class="stage-info"><div class="stage-title">Pre-Visit Preparation</div><div class="stage-sub">Technician briefed, parts confirmed, customer notified</div></div>
          <div class="stage-right">
            <div class="stage-bar-wrap"><div class="stage-bar-track"><div class="stage-bar-fill" id="bar-pre" style="width:100%;background:var(--ok);"></div></div></div>
            <span class="stage-pct-badge spb-done" id="pct-pre">100%</span>
            <div class="stage-status-pill ssp-done"><div class="ssp-dot" style="background:var(--ok);"></div>Complete</div>
            <div class="stage-chev open" id="chev-pre"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></div>
          </div>
        </div>
        <div class="stage-body open" id="body-pre">
          <div class="tl-item ti-done">
            <div class="tl-left"><div class="tl-circle tlc-done"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg></div></div>
            <div class="tl-main"><div class="tl-title"><span class="tl-strike">Visit scheduled and confirmed in system</span><span class="tl-status-pill tp-done">✓ Done</span></div><div class="tl-desc">Visit reference VIS-2025-0089 created. Linked to TKT-2841.</div><div class="tl-meta"><div class="tm-chip tm-ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>Suresh Babu</div><div class="tm-chip"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>14 May 2025, 12:45 PM</div></div></div>
            <div class="tl-actions"><button class="act-btn abtn-done"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>Completed</button></div>
          </div>
          <div class="tl-item ti-done">
            <div class="tl-left"><div class="tl-circle tlc-done"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg></div></div>
            <div class="tl-main"><div class="tl-title"><span class="tl-strike">Customer notified via email & SMS</span><span class="tl-status-pill tp-done">✓ Done</span></div><div class="tl-desc">Karthik Reddy notified — confirmed visit time 2:00 PM, Floor 3.</div><div class="tl-meta"><div class="tm-chip tm-ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>Auto-system</div><div class="tm-chip"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>14 May 2025, 12:46 PM</div></div></div>
            <div class="tl-actions"><button class="act-btn abtn-done"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>Completed</button></div>
          </div>
          <div class="tl-item ti-done">
            <div class="tl-left"><div class="tl-circle tlc-done"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg></div></div>
            <div class="tl-main"><div class="tl-title"><span class="tl-strike">Battery replacement part confirmed from Dell</span><span class="tl-status-pill tp-done">✓ Done</span></div><div class="tl-desc">Dell 68Wh 4-cell battery (DELL-68WHR-5540) confirmed from ProSupport #DS-78234.</div><div class="tl-meta"><div class="tm-chip tm-ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>Suresh Babu</div><div class="tm-chip"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>14 May 2025, 1:10 PM</div></div></div>
            <div class="tl-actions"><button class="act-btn abtn-done"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>Completed</button></div>
          </div>
        </div>
      </div>

      <!-- Stage 2: En-route -->
      <div class="stage" id="stg-enroute">
        <div class="stage-head sh-active" onclick="toggleStage('enroute')">
          <div class="stage-num sn-active">2</div>
          <div class="stage-info"><div class="stage-title">Technician En-route</div><div class="stage-sub">Travelling to customer location</div></div>
          <div class="stage-right">
            <div class="stage-bar-wrap"><div class="stage-bar-track"><div class="stage-bar-fill" id="bar-enroute" style="width:50%;background:var(--ac);"></div></div></div>
            <span class="stage-pct-badge spb-part" id="pct-enroute">50%</span>
            <div class="stage-status-pill ssp-active" id="ssp-enroute"><div class="ssp-dot"></div>In Progress</div>
            <div class="stage-chev open" id="chev-enroute"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></div>
          </div>
        </div>
        <div class="adv-banner" id="adv-enroute">
          <div class="adv-ring"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg></div>
          <div><div class="adv-text">Technician has arrived!</div><div class="adv-sub">Advance to on-site work phase</div></div>
          <button class="adv-btn" onclick="advanceStage('enroute','onsite')">Advance to On-site <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg></button>
        </div>
        <div class="stage-body open" id="body-enroute">
          <div class="tl-item ti-done" id="tl-departed">
            <div class="tl-left"><div class="tl-circle tlc-done"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg></div></div>
            <div class="tl-main"><div class="tl-title"><span class="tl-strike">Technician departed from office</span><span class="tl-status-pill tp-done">✓ Done</span></div><div class="tl-desc">Suresh Babu left office at 1:40 PM with full toolkit and Dell battery replacement part.</div><div class="tl-meta"><div class="tm-chip tm-ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>Suresh Babu</div><div class="tm-chip"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>14 May 2025, 1:40 PM</div></div></div>
            <div class="tl-actions"><button class="act-btn abtn-done"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>Completed</button></div>
          </div>
          <div class="tl-item ti-active" id="tl-arrived">
            <div class="tl-left"><div class="tl-circle tlc-active"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="4"/></svg></div></div>
            <div class="tl-main"><div class="tl-title">Technician arrived at customer location<span class="tl-status-pill tp-active" style="margin-left:8px;">⏳ Pending</span></div><div class="tl-desc">Confirm arrival at Hyderabad HQ Floor 3 and check in with Karthik Reddy.</div></div>
            <div class="tl-actions">
              <button class="act-btn abtn-mark" onclick="markDone('tl-arrived','enroute',true)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 11 12 14 22 4"/></svg>Mark Arrived</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Stage 3: On-site work (locked) -->
      <div class="stage" id="stg-onsite">
        <div class="stage-head sh-locked" id="sh-onsite" onclick="toggleStage('onsite')">
          <div class="stage-num sn-locked" id="sn-onsite">3</div>
          <div class="stage-info"><div class="stage-title" id="stitle-onsite" style="color:var(--mu);">On-site Work</div><div class="stage-sub">Diagnosis, repair and replacement</div></div>
          <div class="stage-right">
            <div class="stage-bar-wrap"><div class="stage-bar-track"><div class="stage-bar-fill" id="bar-onsite" style="width:0%;background:var(--ac);"></div></div></div>
            <span class="stage-pct-badge spb-lock" id="pct-onsite">Locked</span>
            <div class="stage-status-pill ssp-lock" id="ssp-onsite"><div class="ssp-dot" style="background:var(--mu);"></div>Locked</div>
            <div class="stage-chev" id="chev-onsite"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></div>
          </div>
        </div>
        <div class="adv-banner" id="adv-onsite">
          <div class="adv-ring"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg></div>
          <div><div class="adv-text">On-site work complete!</div><div class="adv-sub">Advance to verification & sign-off</div></div>
          <button class="adv-btn" onclick="advanceStage('onsite','verify')">Advance to Verification <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg></button>
        </div>
        <div class="stage-body" id="body-onsite">
          <div class="tl-item" id="tl-diagnosis">
            <div class="tl-left"><div class="tl-circle tlc-pending"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg></div></div>
            <div class="tl-main"><div class="tl-title">On-site physical diagnosis performed<span class="tl-status-pill tp-pend" style="margin-left:8px;">Pending</span></div><div class="tl-desc">Physically inspect battery, thermal module, and confirm Dell SupportAssist findings on-site.</div></div>
            <div class="tl-actions"><button class="act-btn abtn-mark" onclick="markDone('tl-diagnosis','onsite',false)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 11 12 14 22 4"/></svg>Mark Done</button></div>
          </div>
          <div class="tl-item" id="tl-backup">
            <div class="tl-left"><div class="tl-circle tlc-pending"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg></div></div>
            <div class="tl-main"><div class="tl-title">Customer data backup completed<span class="tl-status-pill tp-pend" style="margin-left:8px;">Pending</span></div><div class="tl-desc">Back up critical data before hardware replacement as precaution.</div></div>
            <div class="tl-actions"><button class="act-btn abtn-mark" onclick="markDone('tl-backup','onsite',false)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 11 12 14 22 4"/></svg>Mark Done</button></div>
          </div>
          <div class="tl-item" id="tl-replace">
            <div class="tl-left"><div class="tl-circle tlc-pending"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z"/></svg></div></div>
            <div class="tl-main"><div class="tl-title">Battery replacement performed<span class="tl-status-pill tp-pend" style="margin-left:8px;">Pending</span></div><div class="tl-desc">Replace Dell 68Wh 4-cell battery. New part: DELL-68WHR-5540 from ProSupport #DS-78234.</div></div>
            <div class="tl-actions"><button class="act-btn abtn-mark" onclick="markDone('tl-replace','onsite',false)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 11 12 14 22 4"/></svg>Mark Done</button></div>
          </div>
        </div>
      </div>

      <!-- Stage 4: Verification (locked) -->
      <div class="stage" id="stg-verify">
        <div class="stage-head sh-locked" id="sh-verify" onclick="toggleStage('verify')">
          <div class="stage-num sn-locked" id="sn-verify">4</div>
          <div class="stage-info"><div class="stage-title" id="stitle-verify" style="color:var(--mu);">Verification & Sign-off</div><div class="stage-sub">Test fix, customer confirmation, ticket close</div></div>
          <div class="stage-right">
            <div class="stage-bar-wrap"><div class="stage-bar-track"><div class="stage-bar-fill" id="bar-verify" style="width:0%;background:var(--ok);"></div></div></div>
            <span class="stage-pct-badge spb-lock" id="pct-verify">Locked</span>
            <div class="stage-status-pill ssp-lock" id="ssp-verify"><div class="ssp-dot" style="background:var(--mu);"></div>Locked</div>
            <div class="stage-chev" id="chev-verify"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></div>
          </div>
        </div>
        <div class="adv-banner" id="adv-verify" style="background:rgba(26,143,92,.06);border-top-color:var(--ok-r);">
          <div class="adv-ring" style="background:var(--pu);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg></div>
          <div><div class="adv-text" style="color:var(--pu);">All done! Visit 100% complete.</div><div class="adv-sub">Close the ticket and send resolution summary</div></div>
          <button class="adv-btn" style="background:var(--pu);" onclick="completeVisit()">Close Ticket <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg></button>
        </div>
        <div class="stage-body" id="body-verify">
          <div class="tl-item" id="tl-test">
            <div class="tl-left"><div class="tl-circle tlc-pending"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg></div></div>
            <div class="tl-main"><div class="tl-title">Post-fix diagnostics run<span class="tl-status-pill tp-pend" style="margin-left:8px;">Pending</span></div><div class="tl-desc">Run Dell SupportAssist post-replacement — confirm battery charges to 100%, thermal levels normal.</div></div>
            <div class="tl-actions"><button class="act-btn abtn-mark" onclick="markDone('tl-test','verify',false)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 11 12 14 22 4"/></svg>Mark Done</button></div>
          </div>
          <div class="tl-item" id="tl-signoff">
            <div class="tl-left"><div class="tl-circle tlc-pending"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div></div>
            <div class="tl-main"><div class="tl-title">Customer acceptance & sign-off<span class="tl-status-pill tp-pend" style="margin-left:8px;">Pending</span></div><div class="tl-desc">Karthik Reddy to confirm device is working normally — video call test, charging verification.</div></div>
            <div class="tl-actions"><button class="act-btn abtn-mark" onclick="markDone('tl-signoff','verify',false)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 11 12 14 22 4"/></svg>Mark Done</button></div>
          </div>
          <div class="tl-item" id="tl-close">
            <div class="tl-left"><div class="tl-circle tlc-pending"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg></div></div>
            <div class="tl-main"><div class="tl-title">Asset record updated & ticket resolved<span class="tl-status-pill tp-pend" style="margin-left:8px;">Pending</span></div><div class="tl-desc">Update AST-00412 with new battery details, close vendor case #DS-78234, mark TKT-2841 resolved.</div></div>
            <div class="tl-actions"><button class="act-btn abtn-mark" onclick="markDone('tl-close','verify',false)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 11 12 14 22 4"/></svg>Mark Done</button></div>
          </div>
        </div>
      </div>

      <!-- Footer -->
      <div class="tracker-foot">
        <div class="ft-s"><div class="ft-dot" style="background:var(--ok);"></div><span class="ft-v" id="ft-done">5</span><span class="ft-l">&nbsp;Done</span></div>
        <div class="ft-div"></div>
        <div class="ft-s"><div class="ft-dot" style="background:#fbbf24;"></div><span class="ft-v" id="ft-pend">7</span><span class="ft-l">&nbsp;Pending</span></div>
        <div class="ft-div"></div>
        <div class="ft-s"><div class="ft-dot" style="background:var(--mu);"></div><span class="ft-v" id="ft-lock">6</span><span class="ft-l">&nbsp;Locked</span></div>
        <div class="ft-overall">
          <span class="ft-ol">Overall visit progress</span>
          <span class="ft-ov" id="ft-ov">42%</span>
        </div>
      </div>

    </div><!-- /stages -->
  </div><!-- /tracker-wrap -->
</div><!-- /pg-tracker -->


<!-- Toast -->
<div class="toast h" id="toast">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="color:#4ade80;"><polyline points="20 6 9 17 4 12"/></svg>
  <span id="toast-msg">Done</span>
</div>

<script>
/* ════ PAGE NAV ════ */
function goTo(id){
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('on'));
  document.getElementById(id).classList.add('on');
  window.scrollTo(0,0);
}

/* ════ WIZARD ════ */
let wizStep=1;
const totalSteps=3;
let selType='Diagnosis & Repair', selSlotVal='2:00 PM', selTechName='Suresh Babu', selPrioVal='🟡 Normal';
let visitCounter=89;

// Set dates
document.addEventListener('DOMContentLoaded',()=>{
  const d=new Date(); d.setDate(d.getDate()+1);
  const el=document.getElementById('s2-date');
  if(el) el.valueAsDate=d;
});
const d2=new Date(); d2.setDate(d2.getDate()+1);
const s2el=document.getElementById('s2-date');
if(s2el) s2el.valueAsDate=d2;

function setWizStep(s){
  document.querySelectorAll('.step-panel').forEach(p=>p.classList.remove('on','back-on'));
  document.getElementById('sp'+s).classList.add('on');
  document.querySelectorAll('.ws').forEach(ws=>{
    const n=parseInt(ws.dataset.step);
    ws.classList.remove('active','done');
    if(n<s) ws.classList.add('done');
    else if(n===s) ws.classList.add('active');
  });
  const pct=Math.round(((s-1)/totalSteps)*100)+Math.round((1/totalSteps)*100);
  document.getElementById('wiz-prog').style.width=Math.min(pct,100)+'%';
  wizStep=s;
  document.querySelector('.wiz-body').scrollTop=0;
  if(s===3) populateReview();
}

function goNext(s){
  if(s===3){return;}
  setWizStep(s+1);
}
function goBack(s){setWizStep(s-1);}

function selVtype(el,nm){
  document.querySelectorAll('.vtype').forEach(v=>v.classList.remove('sel'));
  el.classList.add('sel');selType=nm;
  document.getElementById('s-type').textContent=nm;
  document.getElementById('rv-type').textContent=nm;
}
function selSlot(el,val){
  document.querySelectorAll('.slot:not(.taken)').forEach(s=>s.classList.remove('sel'));
  el.classList.add('sel');selSlotVal=val;
  updateDTSummary();
}
function selPrio(el,k){
  document.querySelectorAll('.prio').forEach(p=>p.className='prio '+p.className.split(' ').filter(c=>['plo','pnm','phi','pcr'].includes(c)).join(' '));
  el.classList.add('sel');
  const nm=el.querySelector('.prio-nm').textContent;
  const em=el.querySelector('.prio-em').textContent;
  const sl=el.querySelector('.prio-sl').textContent;
  selPrioVal=em+' '+nm;
  document.getElementById('s-prio').textContent=em+' '+nm;
  document.getElementById('rv-prio').textContent=em+' '+nm+' · '+sl;
  const sEl=document.getElementById('s-prio');
  sEl.className='sb-v'+(k==='lo'?' ok':k==='nm'?' wn':' wn');
}
function selTech(el,nm,init){
  document.querySelectorAll('.tech:not(.unavail)').forEach(t=>t.classList.remove('sel'));
  el.classList.add('sel');selTechName=nm;
  document.getElementById('s-tech').textContent=nm;
  document.getElementById('rv-tech').textContent=nm;
}
function updateDTSummary(){
  const d=document.getElementById('s2-date');
  const ds=d&&d.value?new Date(d.value).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}):'14 May 2025';
  const dtStr=ds+' · '+selSlotVal;
  document.getElementById('s-dt').textContent=dtStr;
  document.getElementById('rv-dt').textContent=dtStr;
}
document.getElementById('s2-date')&&document.getElementById('s2-date').addEventListener('change',updateDTSummary);

function populateReview(){
  const reason=document.getElementById('s1-reason');
  if(reason) document.getElementById('rv-reason').textContent=reason.value.length>120?reason.value.slice(0,120)+'…':reason.value;
  updateDTSummary();
}

function confirmVisit(){
  const ref='VIS-2025-00'+String(visitCounter++).padStart(2,'0');
  document.getElementById('suc-ref').textContent=ref;
  document.getElementById('suc-dt').textContent=document.getElementById('s-dt').textContent;
  document.getElementById('suc-tech').textContent=selTechName;
  document.getElementById('tr-ref').textContent=ref;
  document.getElementById('tr-tech').textContent=selTechName;
  const dtEl=document.getElementById('tr-dt');
  if(dtEl) dtEl.textContent=document.getElementById('s-dt').textContent;
  document.getElementById('suc-ov').classList.add('show');
}

function goToTracker(){
  document.getElementById('suc-ov').classList.remove('show');
  goTo('pg-tracker');
  updateOverall();
}

/* ════ TRACKER ════ */
const STAGE_ITEMS={
  pre:['tl-departed','tl-arrived','tl-partsok'],// pre is already all done in HTML
  enroute:['tl-departed','tl-arrived'],
  onsite:['tl-diagnosis','tl-backup','tl-replace'],
  verify:['tl-test','tl-signoff','tl-close']
};

const UNLOCKED={pre:true,enroute:true,onsite:false,verify:false};
const EXPANDED={pre:true,enroute:true,onsite:false,verify:false};
const ITEM_STATE={
  'tl-departed':'done','tl-arrived':'pending',
  'tl-diagnosis':'pending','tl-backup':'pending','tl-replace':'pending',
  'tl-test':'pending','tl-signoff':'pending','tl-close':'pending'
};

function now(){
  const d=new Date();
  return d.toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'})+', '+d.toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'});
}

function markDone(id,stage,isAdvance){
  if(!UNLOCKED[stage])return;
  ITEM_STATE[id]='done';
  const el=document.getElementById(id);
  if(!el)return;
  const circ=el.querySelector('.tl-circle');
  circ.className='tl-circle tlc-done';
  circ.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>';
  el.classList.remove('ti-active');el.classList.add('ti-done');
  const pill=el.querySelector('.tl-status-pill');
  if(pill){pill.className='tl-status-pill tp-done';pill.textContent='✓ Done';}
  const ttl=el.querySelector('.tl-title');
  if(ttl&&!ttl.querySelector('.tl-strike')){const sp=document.createElement('span');sp.className='tl-strike';sp.textContent=ttl.childNodes[0].textContent;ttl.childNodes[0].replaceWith(sp);}
  const acts=el.querySelector('.tl-actions');
  if(acts){
    const ts=now();
    acts.innerHTML=`<button class="act-btn abtn-done"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>Completed</button><button class="act-btn abtn-undo" onclick="undoItem('${id}','${stage}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/></svg>Undo</button>`;
    const meta=el.querySelector('.tl-meta');
    if(meta){
      const chip=document.createElement('div');
      chip.className='tm-chip tm-ok';
      chip.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>${ts}`;
      meta.appendChild(chip);
    } else {
      const m=document.createElement('div');m.className='tl-meta';
      m.innerHTML=`<div class="tm-chip tm-ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>Suresh Babu</div><div class="tm-chip"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>${ts}</div>`;
      el.querySelector('.tl-main').appendChild(m);
    }
  }
  document.getElementById('tr-lastupd').textContent=now();
  updateStageUI(stage);
  updateOverall();
  // activate next pending item in stage
  if(stage==='enroute'){
    const nextPend=document.querySelector('#body-'+stage+' .tl-item:not(.ti-done)');
    if(nextPend) nextPend.classList.add('ti-active');
  }
  // auto-unlock next stage if all items done
  const items=STAGE_ITEMS[stage];
  const allDone=items?items.every(i=>ITEM_STATE[i]==='done'||!document.getElementById(i)):false;
  if(allDone) document.getElementById('adv-'+stage).classList.add('show');
}

function undoItem(id,stage){
  ITEM_STATE[id]='pending';
  const el=document.getElementById(id);
  if(!el)return;
  const circ=el.querySelector('.tl-circle');
  const isActive=(id===getFirstPending(stage));
  circ.className='tl-circle '+(isActive?'tlc-active':'tlc-pending');
  circ.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/></svg>`;
  el.classList.remove('ti-done');if(isActive)el.classList.add('ti-active');
  const pill=el.querySelector('.tl-status-pill');
  if(pill){pill.className='tl-status-pill tp-pend';pill.textContent='⏳ Pending';}
  document.getElementById('adv-'+stage).classList.remove('show');
  updateStageUI(stage);updateOverall();
}

function getFirstPending(stage){
  const items=STAGE_ITEMS[stage]||[];
  return items.find(i=>ITEM_STATE[i]==='pending')||null;
}

function advanceStage(from,to){
  UNLOCKED[to]=true;EXPANDED[to]=true;
  document.getElementById('adv-'+from).classList.remove('show');
  // unlock header
  const sh=document.getElementById('sh-'+to)||document.querySelector('#stg-'+to+' .stage-head');
  if(sh){sh.className='stage-head sh-active';}
  const sn=document.getElementById('sn-'+to);
  if(sn){sn.className='stage-num sn-active';}
  const stitle=document.getElementById('stitle-'+to);
  if(stitle){stitle.style.color='';}
  const body=document.getElementById('body-'+to);
  if(body){body.classList.add('open');}
  const chev=document.getElementById('chev-'+to);
  if(chev){chev.classList.add('open');}
  EXPANDED[to]=true;
  updateStageUI(to);updateOverall();
  setTimeout(()=>{
    const el=document.getElementById('stg-'+to);
    if(el)el.scrollIntoView({behavior:'smooth',block:'start'});
  },100);
  showToast('Advanced to '+to.charAt(0).toUpperCase()+to.slice(1)+' stage');
}

function toggleStage(id){
  if(!UNLOCKED[id])return;
  EXPANDED[id]=!EXPANDED[id];
  const body=document.getElementById('body-'+id);
  const chev=document.getElementById('chev-'+id);
  if(body)body.classList.toggle('open',EXPANDED[id]);
  if(chev)chev.classList.toggle('open',EXPANDED[id]);
}

function updateStageUI(stage){
  const items=STAGE_ITEMS[stage];
  if(!items)return;
  const done=items.filter(i=>ITEM_STATE[i]==='done').length;
  const total=items.length;
  const pct=total>0?Math.round(done/total*100):0;
  const allDone=done===total;
  const barEl=document.getElementById('bar-'+stage);
  if(barEl)barEl.style.width=pct+'%';
  const pctEl=document.getElementById('pct-'+stage);
  if(pctEl){
    pctEl.textContent=pct+'%';
    pctEl.className='stage-pct-badge '+(allDone?'spb-done':pct>0?'spb-part':'spb-active');
  }
  const sspEl=document.getElementById('ssp-'+stage);
  if(sspEl){
    if(allDone){
      sspEl.className='stage-status-pill ssp-done';
      sspEl.innerHTML='<div class="ssp-dot" style="background:var(--ok);"></div>Complete';
      const sh=document.querySelector('#stg-'+stage+' .stage-head');
      if(sh)sh.className='stage-head sh-done';
      const sn=document.querySelector('#stg-'+stage+' .stage-num');
      if(sn){sn.className='stage-num sn-done';sn.textContent='✓';}
    }
  }
}

function updateOverall(){
  const allItems=['tl-departed','tl-arrived','tl-diagnosis','tl-backup','tl-replace','tl-test','tl-signoff','tl-close'];
  const unlockedItems=allItems.filter(i=>{
    const stg=getStageForItem(i);
    return UNLOCKED[stg]&&document.getElementById(i);
  });
  const doneCount=allItems.filter(i=>ITEM_STATE[i]==='done').length;
  const lockedCount=allItems.filter(i=>{const stg=getStageForItem(i);return !UNLOCKED[stg];}).length;
  const pendCount=unlockedItems.filter(i=>ITEM_STATE[i]==='pending').length;
  const preItems=['tl-departed','tl-arrived','tl-partsok'];
  const preDone=3;// pre stage all done from HTML
  const totalDone=doneCount+preDone;
  const totalAll=allItems.length+3;
  const pct=Math.round(totalDone/totalAll*100);
  const fill=document.getElementById('ovr-fill');
  if(fill)fill.style.width=pct+'%';
  const pctEl=document.getElementById('ovr-pct');
  if(pctEl)pctEl.textContent=pct+'%';
  document.getElementById('cnt-done').textContent=(totalDone)+' completed';
  document.getElementById('cnt-pend').textContent=pendCount+' pending';
  document.getElementById('ft-done').textContent=totalDone;
  document.getElementById('ft-pend').textContent=pendCount;
  document.getElementById('ft-lock').textContent=lockedCount;
  document.getElementById('ft-ov').textContent=pct+'%';
  // stage label
  const lbl=document.getElementById('ovr-stage-label');
  if(lbl){
    if(!UNLOCKED.onsite)lbl.textContent='Technician en-route';
    else if(!UNLOCKED.verify)lbl.textContent='On-site work in progress';
    else if(doneCount<6)lbl.textContent='Verification in progress';
    else lbl.textContent='Visit complete!';
  }
}

function getStageForItem(id){
  if(['tl-departed','tl-arrived'].includes(id))return'enroute';
  if(['tl-diagnosis','tl-backup','tl-replace'].includes(id))return'onsite';
  if(['tl-test','tl-signoff','tl-close'].includes(id))return'verify';
  return'pre';
}

function completeVisit(){
  showToast('🎉 Visit complete! TKT-2841 marked as Resolved.');
  document.getElementById('adv-verify').classList.remove('show');
}

/* ════ TOAST ════ */
function showToast(msg){
  const t=document.getElementById('toast');
  document.getElementById('toast-msg').textContent=msg;
  t.classList.remove('h');
  clearTimeout(t._t);
  t._t=setTimeout(()=>t.classList.add('h'),3500);
}

// init overall
updateOverall();
</script>
</body>
</html>