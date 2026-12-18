<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>New COF</title>
<script src="./vendor/react.js"></script>
<script src="./vendor/react-dom.js"></script>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Syne:wght@600;700;800&amp;family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&amp;display=swap">
<style>
body{margin:0;font-family:"DM Sans",system-ui,sans-serif;background:#ffffff;color:#161a33}
button{font-family:inherit;cursor:pointer}
input,select,textarea{font-family:inherit}
.ei{transition:border-color .12s, box-shadow .12s}.ei:hover{border-color:#b9c2e0}.ei:focus{border-color:#2f4de0;box-shadow:0 0 0 3px rgba(47,77,224,.12);outline:none}
</style>
</helmet>
<div style="position: relative; width: 1440px; min-height: 1240px; box-sizing: border-box; background: #f6f8fc; font-family: 'DM Sans', system-ui, sans-serif; color: #161a33; font-size: 12px">
<div style="display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 12px; padding: 10px 16px 16px; align-items: start">

<div style="display: flex; flex-direction: column; gap: 10px; min-width: 0">
<div style="height: 32px; display: flex; align-items: center; font-size: 12px; color: #6b7190">‹ Customer Order Forms <span style="margin: 0 8px">›</span><b style="color: #161a33">New COF</b></div>

<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 14px 16px; display: flex; gap: 14px; align-items: flex-start">
<span style="width: 58px; height: 58px; border-radius: 12px; background: #ea7a1a; color: #ffffff; display: flex; align-items: center; justify-content: center; flex-shrink: 0"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3v4a1 1 0 0 0 1 1h4"></path><path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z"></path><path d="M12 11v6M9 14h6"></path></svg></span>
<div style="flex-grow: 1; min-width: 0">
<span style="display: flex; gap: 6px; align-items: center"><span style="background: #eef0f5; color: #4b5270; border-radius: 5px; padding: 1px 8px; font-size: 10px; font-weight: 700">New · not saved</span><span style="font-size: 11px; color: #6b7190">Fetched from the confirmed quotation</span></span>
<div style="font-family: Syne, sans-serif; font-size: 19px; font-weight: 700; margin-top: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">Greenpark Hotels and Resorts Limited (Hyderabad)</div>
<div style="display: flex; gap: 10px; margin-top: 3px; font-size: 11px; color: #4b5270; white-space: nowrap"><span>From <b style="color: #2f4de0">QTN-00083 ↗</b></span><b style="color: #2f4de0">OPP-00212 ↗</b><span style="color: #c3c9de">|</span><span>Sales person <b style="color: #161a33">Sneha Reddy</b></span><span style="color: #c3c9de">|</span><span>Company: 64 Network Security Pvt Ltd - TG</span></div>
</div>
<div style="display: flex; flex-direction: column; align-items: flex-end; gap: 6px; flex-shrink: 0; font-size: 11px; white-space: nowrap">
<span style="{{readyPill}}">{{readyText}}</span>
<span style="color: #4b5270">Order value <b style="color: #161a33">₹14.85L</b> incl. GST</span>
</div>
</div>

<div style="display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 10px">
<sc-for list="{{kpis}}" as="k" hint-placeholder-count="6"><div style="{{k.box}}"><div style="{{k.valStyle}}">{{k.v}}</div><div style="font-size: 11px; color: #4b5270; margin-top: 2px; white-space: nowrap">{{k.l}}</div></div></sc-for>
</div>

<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px">
<div style="display: flex; justify-content: space-between; align-items: center"><b style="font-size: 13px">New COF · Step {{stepNo}} of 6</b><span style="font-size: 11px; color: #6b7190">Click a step to jump to it</span></div>
<div style="display: flex; align-items: flex-start; margin-top: 12px">
<sc-for list="{{steps}}" as="st" hint-placeholder-count="6">
<button onClick="{{st.go}}" style="flex: 1; display: flex; flex-direction: column; align-items: center; position: relative; min-width: 0; text-align: center; border: none; background: transparent; padding: 0">
<span style="{{st.line}}"></span><span style="{{st.dot}}">{{st.mark}}</span>
<span style="{{st.labelStyle}}">{{st.label}}</span>
<span style="{{st.subStyle}}">{{st.sub}}</span>
</button>
</sc-for>
</div>
</div>
<sc-if value="{{is1}}" hint-placeholder-val="{{ true }}">
<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px">
<div style="display: flex; justify-content: space-between; align-items: center"><b style="font-size: 13px">Order Details</b><span style="font-size: 11px; color: #8a90ad"><span style="color: #be123c">*</span> required</span></div>
<div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px 12px; margin-top: 10px">
<label style="display: flex; flex-direction: column; gap: 4px; font-size: 11px; font-weight: 600; color: #6b7190"><span>Customer PO number <span style="color: #be123c">*</span></span><input class="ei" value="{{poNo}}" onChange="{{setPoNo}}" placeholder="PO/GPH/0000" style="{{inPoNo}}"></label>
<label style="display: flex; flex-direction: column; gap: 4px; font-size: 11px; font-weight: 600; color: #6b7190"><span>PO date <span style="color: #be123c">*</span></span><input class="ei" type="date" value="{{poDate}}" onChange="{{setPoDate}}" style="{{inPoDate}}"></label>
<label style="display: flex; flex-direction: column; gap: 4px; font-size: 11px; font-weight: 600; color: #6b7190">Expected delivery<input class="ei" type="date" value="{{delDate}}" onChange="{{setDelDate}}" style="height: 32px; box-sizing: border-box; border: 1px solid #dde2f3; border-radius: 8px; padding: 0 9px; font-size: 12px; color: #161a33; background: #ffffff"></label>
<label style="display: flex; flex-direction: column; gap: 4px; font-size: 11px; font-weight: 600; color: #6b7190">Priority<select class="ei" value="{{priority}}" onChange="{{setPriority}}" style="height: 32px; box-sizing: border-box; border: 1px solid #dde2f3; border-radius: 8px; padding: 0 8px; font-size: 12px; color: #161a33; background: #ffffff"><option>Low</option><option>Medium</option><option>High</option></select></label>
</div>
<div style="display: flex; align-items: center; gap: 10px; margin-top: 10px; padding: 8px 10px; border: 1px dashed #d5dbec; border-radius: 9px; background: #fbfcff">
<span style="width: 28px; height: 28px; border-radius: 7px; background: #ffe4e6; color: #be123c; display: flex; align-items: center; justify-content: center; font-size: 9px; font-weight: 700; flex-shrink: 0">PDF</span>
<span style="flex-grow: 1; min-width: 0"><b style="display: block; font-size: 12px">Greenpark_PO_4412.pdf</b><span style="font-size: 10.5px; color: #8a90ad">Customer PO · 182 KB · required before sending</span></span>
<button style="height: 28px; padding: 0 10px; border-radius: 7px; border: 1px solid #e6e9f2; background: #ffffff; color: #2a3050; font-size: 11px; font-weight: 600">Replace</button>
</div>
</div>
</sc-if>
<sc-if value="{{is2}}" hint-placeholder-val="{{ false }}">
<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px">
<div style="display: flex; justify-content: space-between"><b style="font-size: 13px">Contacts <span style="color: #8a90ad; font-weight: 500">{{contactCount}}</span></b><span style="font-size: 11px; color: #2f4de0; font-weight: 600">+ Add</span></div>
<sc-for list="{{contacts}}" as="c" hint-placeholder-count="3"><div style="{{c.row}}"><button aria-label="Include contact" onClick="{{c.toggle}}" style="{{c.box}}">{{c.mark}}</button><span style="{{c.av}}">{{c.ini}}</span><span style="flex-grow: 1; min-width: 0"><b style="font-size: 12px">{{c.name}}</b><span style="display: block; font-size: 11px; color: #6b7190; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{{c.role}} · {{c.email}}</span></span><sc-if value="{{c.prim}}" hint-placeholder-val="{{ false }}"><span style="background: #2f4de0; color: #ffffff; font-size: 9px; font-weight: 700; padding: 1px 7px; border-radius: 999px">PRIMARY</span></sc-if><sc-if value="{{c.notPrim}}" hint-placeholder-val="{{ true }}"><button onClick="{{c.makePrimary}}" style="border: none; background: transparent; padding: 0; font-size: 11px; font-weight: 600; color: #8a90ad; white-space: nowrap">Make primary</button></sc-if></div></sc-for>
</div>
</sc-if>
<sc-if value="{{is3}}" hint-placeholder-val="{{ false }}">
<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px">
<b style="font-size: 13px">Addresses</b>
<sc-for list="{{addrs}}" as="a" hint-placeholder-count="2"><div style="display: flex; gap: 10px; padding: 8px 0; border-bottom: 1px solid #f1f3f9"><span style="{{a.ico}}">{{a.short}}</span><label style="flex-grow: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; font-size: 11px; font-weight: 600; color: #6b7190">{{a.label}}<select class="ei" onChange="{{a.set}}" style="height: 30px; box-sizing: border-box; border: 1px solid #dde2f3; border-radius: 8px; padding: 0 8px; font-size: 12px; font-weight: 600; color: #161a33; background: #ffffff"><sc-for list="{{a.opts}}" as="o" hint-placeholder-count="3"><option value="{{o.v}}" selected="{{o.sel}}">{{o.l}}</option></sc-for></select><span style="font-size: 11px; font-weight: 400; color: #6b7190">{{a.line}}</span></label></div></sc-for>
<div style="display: flex; gap: 10px; padding: 8px 0 0"><span style="width: 34px; height: 34px; border-radius: 8px; background: #fff0e2; color: #c2410c; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700; flex-shrink: 0">CO</span><span><span style="display: block; font-size: 10.5px; color: #8a90ad">Company address</span><b style="display: block; font-size: 12px">64 Network Security - TG</b><span style="font-size: 11px; color: #6b7190">Madhapur, Hyderabad, Telangana 500081</span></span></div>
</div>
</sc-if>
<sc-if value="{{is4}}" hint-placeholder-val="{{ false }}">
<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; overflow: hidden">
<div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 16px"><b style="font-size: 13px">Order Items <span style="color: #8a90ad; font-weight: 500">(3)</span> <span style="font-size: 11px; font-weight: 500; color: #6b7190">· fetched from QTN-00083</span></b>
<label style="display: flex; align-items: center; gap: 8px; font-size: 11px; font-weight: 600; color: #6b7190">Tax template<select class="ei" onChange="{{setTax}}" style="height: 28px; border: 1px solid #dde2f3; border-radius: 7px; padding: 0 8px; font-size: 11px; font-weight: 600; color: #161a33; background: #ffffff"><sc-for list="{{taxOpts}}" as="o" hint-placeholder-count="2"><option value="{{o.v}}" selected="{{o.sel}}">{{o.v}}</option></sc-for></select></label></div>
<div style="display: grid; grid-template-columns: 16px minmax(0, 1fr) 40px 96px 104px 104px 84px 108px; gap: 8px; padding: 7px 16px; background: #f6f8fc; border-top: 1px solid #eef1f6; border-bottom: 1px solid #eef1f6; font-size: 10px; font-weight: 600; color: #6b7190; letter-spacing: 0.3px"><span>#</span><span>ITEM</span><span style="text-align: right">QTY</span><span style="text-align: right">RATE</span><span style="text-align: right">SELL AMT</span><span style="text-align: right">BUY AMT</span><span style="text-align: right">ORC</span><span style="text-align: right">MARGIN</span></div>
<sc-for list="{{items}}" as="it" hint-placeholder-count="3">
<div style="display: grid; grid-template-columns: 16px minmax(0, 1fr) 40px 96px 104px 104px 84px 108px; gap: 8px; align-items: center; padding: 9px 16px; border-bottom: 1px solid #f1f3f9; font-variant-numeric: tabular-nums">
<span style="color: #6b7190">{{it.idx}}</span>
<span style="min-width: 0"><b style="display: block; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{{it.name}}</b><span style="display: block; font-size: 11px; color: #6b7190; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{{it.desc}}</span><span style="display: flex; flex-wrap: wrap; gap: 4px; align-items: center; margin-top: 4px"><span style="font-size: 10.5px; color: #8a90ad">{{it.brand}}</span><span style="{{it.typeStyle}}">{{it.type}}</span><span style="{{it.delStyle}}">{{it.deliv}}</span><span style="font-size: 10px; font-weight: 600; border-radius: 5px; padding: 1px 6px; background: #eef2ff; color: #2f4de0">SQ {{it.sq}}</span></span></span>
<span style="text-align: right">{{it.qty}}</span><span style="text-align: right">{{it.rateText}}</span><b style="text-align: right; color: #2f4de0">{{it.sellText}}</b><span style="text-align: right; color: #4b5270">{{it.buyText}}</span><span style="text-align: right; color: #4b5270">{{it.orcText}}</span>
<span style="text-align: right"><b style="{{it.mStyle}}">{{it.marginText}}</b><span style="{{it.mpStyle}}">{{it.mpText}}</span></span>
</div>
</sc-for>
<div style="display: flex; justify-content: flex-end; padding: 10px 16px 12px"><div style="width: 280px; font-size: 12px; font-variant-numeric: tabular-nums">
<div style="display: flex; justify-content: space-between; padding: 3px 0"><span style="color: #6b7190">Net total</span><b>₹12,58,570</b></div>
<sc-for list="{{taxLines}}" as="t" hint-placeholder-count="2"><div style="display: flex; justify-content: space-between; padding: 3px 0"><span style="color: #6b7190">{{t.l}}</span><b>{{t.v}}</b></div></sc-for>
<div style="display: flex; justify-content: space-between; align-items: baseline; padding: 7px 0 0; margin-top: 4px; border-top: 1px solid #e6e9f2"><span style="color: #6b7190">Grand total</span><b style="font-size: 16px; color: #1d2b86">₹14,85,113</b></div>
</div></div>
</div>
</sc-if>
<sc-if value="{{is5}}" hint-placeholder-val="{{ false }}">
<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px">
<div style="display: flex; justify-content: space-between; align-items: center"><b style="font-size: 13px">Payment Terms</b><span style="font-size: 11px; color: #6b7190">Quotation had: 50% advance, 50% on delivery</span></div>
<div style="display: flex; gap: 6px; margin-top: 10px">
<sc-for list="{{payOpts}}" as="p" hint-placeholder-count="4"><button onClick="{{p.pick}}" style="{{p.style}}">{{p.label}}</button></sc-for>
</div>
<div style="display: flex; height: 26px; border-radius: 7px; overflow: hidden; gap: 3px; margin-top: 10px">
<sc-for list="{{schedule}}" as="s" hint-placeholder-count="2"><div style="{{s.bar}}">{{s.pctText}}</div></sc-for>
</div>
<div style="display: flex; flex-direction: column; gap: 6px; margin-top: 10px">
<sc-for list="{{schedule}}" as="s" hint-placeholder-count="2"><div style="display: grid; grid-template-columns: 9px minmax(0, 1fr) auto; gap: 8px; align-items: center; font-size: 11.5px"><span style="{{s.sw}}"></span><span style="color: #4b5270"><b style="color: #161a33">{{s.label}}</b> · {{s.pct}}% · {{s.due}}</span><b style="font-variant-numeric: tabular-nums">{{s.amt}}</b></div></sc-for>
</div>
<sc-if value="{{payDiffers}}" hint-placeholder-val="{{ false }}"><div style="margin-top: 10px; background: #fffaf0; border: 1px solid #fde7cf; color: #8a4b08; border-radius: 9px; padding: 8px 12px; font-size: 11.5px">Different from the quotation, so this COF will also need <b>payment terms approval</b>.</div></sc-if>
</div>
</sc-if>
<sc-if value="{{is6}}" hint-placeholder-val="{{ false }}">
<div style="display: flex; flex-direction: column; gap: 10px">
<div style="{{rvBanner}}"><span style="{{rvBannerIco}}">{{rvBannerMark}}</span><span style="flex-grow: 1"><b style="display: block; font-size: 13px">{{rvBannerTitle}}</b><span style="display: block; font-size: 11.5px; margin-top: 1px">{{rvBannerSub}}</span></span></div>
<div style="display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px">
<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px">
<div style="display: flex; align-items: center; gap: 8px"><span style="width: 26px; height: 26px; border-radius: 7px; background: #eef2ff; color: #2f4de0; display: flex; align-items: center; justify-content: center; font-size: 9.5px; font-weight: 700; flex-shrink: 0">PO</span><b style="font-size: 13px">Order details</b><span style="{{rvOrd.badgeStyle}}">{{rvOrd.badge}}</span><button onClick="{{rvOrd.edit}}" style="margin-left: auto; border: none; background: transparent; padding: 0; color: #2f4de0; font-size: 11px; font-weight: 700">✎ Edit</button></div>
<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px 14px; margin-top: 10px"><sc-for list="{{rvOrder}}" as="f" hint-placeholder-count="4"><span style="min-width: 0"><span style="display: block; font-size: 10.5px; font-weight: 600; color: #8a90ad">{{f.k}}</span><b style="{{f.vs}}">{{f.v}}</b></span></sc-for></div>
<div style="display: flex; align-items: center; gap: 8px; margin-top: 10px; padding: 6px 8px; border-radius: 8px; background: #f8f9fe"><span style="width: 22px; height: 22px; border-radius: 6px; background: #ffe4e6; color: #be123c; display: flex; align-items: center; justify-content: center; font-size: 8px; font-weight: 700">PDF</span><span style="font-size: 11.5px; font-weight: 600">Greenpark_PO_4412.pdf</span><span style="font-size: 10.5px; color: #8a90ad">182 KB</span></div>
</div>
<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px">
<div style="display: flex; align-items: center; gap: 8px"><span style="width: 26px; height: 26px; border-radius: 7px; background: #d9f7ea; color: #047857; display: flex; align-items: center; justify-content: center; font-size: 9.5px; font-weight: 700; flex-shrink: 0">PAY</span><b style="font-size: 13px">Payment terms</b><span style="{{rvPay.badgeStyle}}">{{rvPay.badge}}</span><button onClick="{{rvPay.edit}}" style="margin-left: auto; border: none; background: transparent; padding: 0; color: #2f4de0; font-size: 11px; font-weight: 700">✎ Edit</button></div>
<div style="display: flex; height: 22px; border-radius: 6px; overflow: hidden; gap: 3px; margin-top: 10px"><sc-for list="{{schedule}}" as="s" hint-placeholder-count="2"><div style="{{s.bar}}">{{s.pctText}}</div></sc-for></div>
<div style="display: flex; flex-direction: column; gap: 6px; margin-top: 10px"><sc-for list="{{schedule}}" as="s" hint-placeholder-count="2"><div style="display: grid; grid-template-columns: 9px minmax(0, 1fr) auto; gap: 8px; align-items: center; font-size: 11.5px"><span style="{{s.sw}}"></span><span style="color: #4b5270"><b style="color: #161a33">{{s.label}}</b> · {{s.due}}</span><b style="font-variant-numeric: tabular-nums">{{s.amt}}</b></div></sc-for></div>
<sc-if value="{{payDiffers}}" hint-placeholder-val="{{ false }}"><div style="margin-top: 8px; font-size: 11px; color: #b45309; font-weight: 600">Differs from the quotation · needs payment terms approval</div></sc-if>
</div>
<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px">
<div style="display: flex; align-items: center; gap: 8px"><span style="width: 26px; height: 26px; border-radius: 7px; background: #fff0e2; color: #c2410c; display: flex; align-items: center; justify-content: center; font-size: 9.5px; font-weight: 700; flex-shrink: 0">CT</span><b style="font-size: 13px">Contacts</b><span style="{{rvCon.badgeStyle}}">{{rvCon.badge}}</span><button onClick="{{rvCon.edit}}" style="margin-left: auto; border: none; background: transparent; padding: 0; color: #2f4de0; font-size: 11px; font-weight: 700">✎ Edit</button></div>
<div style="display: flex; flex-direction: column; margin-top: 6px"><sc-for list="{{rvContacts}}" as="c" hint-placeholder-count="2"><div style="display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid #f1f3f9"><span style="{{c.av}}">{{c.ini}}</span><span style="flex-grow: 1; min-width: 0"><b style="font-size: 12px">{{c.name}}</b><span style="display: block; font-size: 11px; color: #6b7190; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{{c.role}} · {{c.email}}</span></span><sc-if value="{{c.prim}}" hint-placeholder-val="{{ false }}"><span style="background: #2f4de0; color: #ffffff; font-size: 9px; font-weight: 700; padding: 1px 7px; border-radius: 999px">PRIMARY</span></sc-if></div></sc-for></div>
</div>
<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px">
<div style="display: flex; align-items: center; gap: 8px"><span style="width: 26px; height: 26px; border-radius: 7px; background: #e0f2fe; color: #0369a1; display: flex; align-items: center; justify-content: center; font-size: 9.5px; font-weight: 700; flex-shrink: 0">AD</span><b style="font-size: 13px">Addresses</b><span style="{{rvAdr.badgeStyle}}">{{rvAdr.badge}}</span><button onClick="{{rvAdr.edit}}" style="margin-left: auto; border: none; background: transparent; padding: 0; color: #2f4de0; font-size: 11px; font-weight: 700">✎ Edit</button></div>
<div style="display: flex; flex-direction: column; margin-top: 6px"><sc-for list="{{rvAddrs}}" as="a" hint-placeholder-count="2"><div style="display: flex; gap: 8px; padding: 6px 0; border-bottom: 1px solid #f1f3f9"><span style="{{a.ico}}">{{a.short}}</span><span style="min-width: 0"><span style="display: block; font-size: 10.5px; color: #8a90ad">{{a.label}}</span><b style="display: block; font-size: 12px">{{a.name}}</b><span style="font-size: 11px; color: #6b7190">{{a.line}}</span></span></div></sc-for></div>
</div>
</div>
<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px">
<div style="display: flex; align-items: center; gap: 8px"><span style="width: 26px; height: 26px; border-radius: 7px; background: #f3e8ff; color: #7c3aed; display: flex; align-items: center; justify-content: center; font-size: 9.5px; font-weight: 700; flex-shrink: 0">IT</span><b style="font-size: 13px">Items &amp; taxes</b><span style="{{rvItm.badgeStyle}}">{{rvItm.badge}}</span><button onClick="{{rvItm.edit}}" style="margin-left: auto; border: none; background: transparent; padding: 0; color: #2f4de0; font-size: 11px; font-weight: 700">✎ Edit</button></div>
<div style="display: grid; grid-template-columns: minmax(0, 1fr) 50px 120px 80px; gap: 10px; padding: 8px 0 6px; margin-top: 6px; border-bottom: 1px solid #eef1f6; font-size: 10px; font-weight: 600; color: #6b7190; letter-spacing: 0.3px"><span>ITEM</span><span style="text-align: right">QTY</span><span style="text-align: right">AMOUNT</span><span style="text-align: right">MARGIN</span></div>
<sc-for list="{{items}}" as="it" hint-placeholder-count="3"><div style="display: grid; grid-template-columns: minmax(0, 1fr) 50px 120px 80px; gap: 10px; align-items: center; padding: 7px 0; border-bottom: 1px solid #f6f7fb; font-size: 12px; font-variant-numeric: tabular-nums"><span style="min-width: 0"><span style="display: flex; align-items: center; gap: 6px; min-width: 0"><b style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{{it.name}}</b><span style="{{it.typeStyle}}">{{it.type}}</span></span><span style="display: block; font-size: 10.5px; color: #8a90ad; margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{{it.desc}}</span></span><span style="text-align: right">{{it.qty}}</span><b style="text-align: right">{{it.sellText}}</b><span style="text-align: right"><span style="{{it.mpStyle}}">{{it.mpText}}</span></span></div></sc-for>
<div style="display: flex; justify-content: flex-end; gap: 18px; padding-top: 8px; font-size: 12px; font-variant-numeric: tabular-nums"><span style="color: #6b7190">Net <b style="color: #161a33">₹12,58,570</b></span><sc-for list="{{taxLines}}" as="t" hint-placeholder-count="2"><span style="color: #6b7190">{{t.l}} <b style="color: #161a33">{{t.v}}</b></span></sc-for><span style="color: #6b7190">Grand total <b style="color: #1d2b86; font-size: 14px">₹14,85,113</b></span></div>
</div>
</div>
</sc-if>
<div style="display: flex; justify-content: space-between; align-items: center; background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 10px 14px">
<button onClick="{{back}}" style="{{backStyle}}">← Back</button>
<span style="font-size: 11px; color: #6b7190">{{navText}}</span>
<sc-if value="{{notLast}}" hint-placeholder-val="{{ true }}"><button onClick="{{next}}" style="height: 32px; padding: 0 16px; border-radius: 8px; border: none; background: #2f4de0; color: #ffffff; font-size: 12px; font-weight: 700">Next: {{nextLabel}} →</button></sc-if>
<sc-if value="{{isLast}}" hint-placeholder-val="{{ false }}"><button style="{{sendBtnBig}}">Send for approval</button></sc-if>
</div>
</div>

<div style="display: flex; flex-direction: column; gap: 10px">
<div style="height: 32px; display: flex; justify-content: flex-end; gap: 6px">
<button style="height: 32px; padding: 0 12px; border-radius: 8px; border: 1px solid #e6e9f2; background: #ffffff; font-size: 11px; font-weight: 600; color: #6b7190">Cancel</button>
<button style="height: 32px; padding: 0 12px; border-radius: 8px; border: 1px solid #e6e9f2; background: #ffffff; font-size: 11px; font-weight: 600; color: #2a3050">Save as draft</button>
<button style="{{sendBtn}}">Send for approval</button>
</div>

<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px">
<div style="display: flex; justify-content: space-between; align-items: center"><b style="font-size: 13px">Before Sending</b><span style="{{readyPill}}">{{readyShort}}</span></div>
<div style="display: flex; flex-direction: column; margin-top: 8px">
<sc-for list="{{checks}}" as="c" hint-placeholder-count="6"><div style="display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid #f1f3f9"><span style="{{c.ico}}">{{c.mark}}</span><span style="flex-grow: 1; font-size: 12px; color: #2a3050">{{c.label}}</span><span style="{{c.noteStyle}}">{{c.note}}</span></div></sc-for>
</div>
</div>

<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px">
<b style="font-size: 13px">Summary</b>
<div style="display: flex; flex-direction: column; margin-top: 6px; font-size: 12px; font-variant-numeric: tabular-nums">
<sc-for list="{{summary}}" as="s" hint-placeholder-count="5"><div style="display: flex; justify-content: space-between; padding: 5px 0"><span style="color: #6b7190">{{s.l}}</span><b style="{{s.vs}}">{{s.v}}</b></div></sc-for>
<div style="display: flex; justify-content: space-between; align-items: baseline; padding: 8px 0 0; margin-top: 4px; border-top: 1px solid #e6e9f2"><span style="color: #6b7190">Grand total</span><b style="font-size: 18px; color: #1d2b86">₹14,85,113</b></div>
</div>
</div>

<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px">
<b style="font-size: 13px">Note to Approver</b>
<textarea class="ei" aria-label="Note to approver" value="{{note}}" onChange="{{setNote}}" placeholder="e.g. Customer confirmed PO, ORC for Artha Data as agreed" style="display: block; width: 100%; height: 72px; margin-top: 8px; box-sizing: border-box; border: 1px solid #dde2f3; border-radius: 9px; padding: 8px 10px; font-size: 12px; color: #161a33; resize: none"></textarea>
<span style="display: block; font-size: 10.5px; color: #8a90ad; margin-top: 4px">Approver: <b style="color: #4b5270">Suresh M.</b> · shown with the approval request</span>
</div>

<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px">
<div style="display: flex; justify-content: space-between"><b style="font-size: 13px">Attachments</b><span style="font-size: 11px; color: #2f4de0; font-weight: 600">Upload</span></div>
<div style="display: flex; align-items: center; gap: 10px; padding: 7px 9px; background: #f8f9fe; border-radius: 8px; margin-top: 6px"><span style="width: 28px; height: 28px; border-radius: 7px; background: #ffe4e6; color: #be123c; display: flex; align-items: center; justify-content: center; font-size: 9px; font-weight: 700; flex-shrink: 0">PDF</span><span style="min-width: 0"><b style="display: block; font-size: 12px">Greenpark_PO_4412.pdf</b><span style="font-size: 10.5px; color: #8a90ad">182 KB · Customer PO</span></span></div>
<div style="display: flex; align-items: center; gap: 10px; padding: 7px 9px; background: #f8f9fe; border-radius: 8px; margin-top: 6px"><span style="width: 28px; height: 28px; border-radius: 7px; background: #ffe4e6; color: #be123c; display: flex; align-items: center; justify-content: center; font-size: 9px; font-weight: 700; flex-shrink: 0">PDF</span><span style="min-width: 0"><b style="display: block; font-size: 12px">Fortinet_SQ_00118.pdf</b><span style="font-size: 10.5px; color: #8a90ad">96 KB · from the quotation</span></span></div>
</div>
</div>

</div>
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":1440,"height":1240}}'>
class Component extends DCLogic {
  constructor(props) {
    super(props);
    this.state = { poNo: 'PO/GPH/4412', poDate: '2026-10-03', delDate: '2026-10-20', priority: 'Medium', pay: 'split', note: '',
      contacts: { RK: true, PS: true, AV: false }, primary: 'RK', bill: '0', ship: '1', tax: 'Output GST In-state - 64NS TG', step: 1 };
  }
  renderVals() {
    const S = this.state;
    const inr = (n) => '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
    const r0 = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
    const lakh = (n) => '₹' + (n / 100000).toFixed(2) + 'L';
    const raw = [
      { name: '10 GE SFP+ passive direct attach cable, 3m', desc: 'SFP-10GE-DAC-3M · passive copper, 3 m', brand: 'Others', type: 'New', deliv: 'Hardware', sq: 'SQTN-00031', qty: 1, rate: 6570, buy: 4758.39, orc: 500 },
      { name: 'Fortinet FortiGate 200F', desc: 'FG-200F · NGFW appliance, 18 x GE RJ45, 8 x GE SFP, 4 x 10GE SFP+', brand: 'Fortinet', type: 'New', deliv: 'Hardware', sq: 'SQTN-00028', qty: 2, rate: 470000, buy: 376000, orc: 24000 },
      { name: 'FortiCare 24x7 support, 3 yr', desc: 'FC-10-F200F-247-02-36 · 24x7 FortiCare for FG-200F, 36 months', brand: 'Fortinet', type: 'Renewal', deliv: 'Subscription', sq: 'SQTN-00028', qty: 2, rate: 156000, buy: 124000, orc: 0 }];
    const TY = { New: ['#e8edff', '#2f4de0'], Renewal: ['#d9f7ea', '#065f46'] }, DV = { Hardware: ['#fff0e2', '#c2410c'], Subscription: ['#f3e8ff', '#7c3aed'] };
    const chip = (c) => 'font-size: 10px; font-weight: 600; border-radius: 5px; padding: 1px 6px; background: ' + c[0] + '; color: ' + c[1];
    let net = 0, tB = 0, tO = 0;
    const items = raw.map((it, i) => { const sell = it.qty * it.rate, buy = it.qty * it.buy, m = sell - buy - it.orc, mp = m / sell * 100; net += sell; tB += buy; tO += it.orc;
      const tone = mp >= 20 ? ['#047857', '#d9f7ea'] : mp >= 10 ? ['#b45309', '#fff1d6'] : ['#be123c', '#ffe0e3'];
      return { idx: i + 1, name: it.name, desc: it.desc, brand: it.brand, type: it.type, deliv: it.deliv, sq: it.sq, qty: it.qty, rateText: inr(it.rate), sellText: inr(sell), buyText: inr(buy), orcText: it.orc ? inr(it.orc) : '—',
        marginText: r0(m), mpText: mp.toFixed(1) + '%', typeStyle: chip(TY[it.type]), delStyle: chip(DV[it.deliv]),
        mStyle: 'display: block; color: ' + tone[0], mpStyle: 'display: inline-block; margin-top: 2px; font-size: 10px; font-weight: 700; border-radius: 999px; padding: 0 6px; background: ' + tone[1] + '; color: ' + tone[0] }; });
    const tM = net - tB - tO, gst = net * 0.18, grand = net + gst;
    const NUM = "font-family: 'DM Sans', system-ui, sans-serif; font-variant-numeric: tabular-nums; letter-spacing: -0.01em; font-size: 18px; font-weight: 700; white-space: nowrap; color: ";
    const kpis = [[lakh(net), 'Net total', '#eef2ff', '#1d2b86'], [lakh(gst), 'GST 18%', '#f1f3f9', '#2a3050'], [lakh(grand), 'Grand total', '#f3e8ff', '#5b21b6'], [lakh(tB), 'Total buying', '#fff0e2', '#7c2d12'],
      [lakh(tM), 'Margin · ' + (tM / net * 100).toFixed(1) + '%', '#d9f7ea', '#065f46'], [r0(tO), 'ORC payable', '#e6f6f4', '#134e4a']]
      .map((k) => ({ v: k[0], l: k[1], box: 'min-width: 0; background: ' + k[2] + '; border-radius: 10px; padding: 10px 12px', valStyle: NUM + k[3] }));

    const IN = 'height: 32px; box-sizing: border-box; border-radius: 8px; padding: 0 9px; font-size: 12px; color: #161a33; background: #ffffff; border: 1px solid ';
    const set = (k) => (e) => this.setState({ [k]: e.target.value });
    const cData = [['RK', 'Rakesh Kumar', 'rakesh@greenparkhotels.com', 'IT Manager', '#e8edff', '#2f4de0'], ['PS', 'Priya Sharma', 'priya@greenparkhotels.com', 'Procurement', '#d9f7ea', '#047857'], ['AV', 'Anil Varma', 'anil.v@greenparkhotels.com', 'Accounts', '#fff0e2', '#c2410c']];
    const contacts = cData.map((c) => { const on = !!S.contacts[c[0]], prim = S.primary === c[0];
      return { ini: c[0], name: c[1], email: c[2], role: c[3], mark: on ? '✓' : '', prim, notPrim: !prim,
        toggle: () => this.setState({ contacts: Object.assign({}, this.state.contacts, { [c[0]]: !on }) }),
        makePrimary: () => this.setState({ primary: c[0], contacts: Object.assign({}, this.state.contacts, { [c[0]]: true }) }),
        av: 'width: 30px; height: 30px; border-radius: 50%; background: ' + c[4] + '; color: ' + c[5] + '; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700; flex-shrink: 0' + (on ? '' : '; opacity: 0.5'),
        row: 'display: flex; align-items: center; gap: 10px; margin-top: 8px; padding: 8px 10px; border-radius: 10px; ' + (prim ? 'border: 1px solid #c7d2fe; background: #f5f7ff' : 'border: 1px solid #eef1f6'),
        box: 'width: 16px; height: 16px; padding: 0; flex-shrink: 0; border-radius: 4px; box-sizing: border-box; font-size: 10px; font-weight: 700; display: flex; align-items: center; justify-content: center; color: #ffffff; border: 1.5px solid ' + (on ? '#2f4de0' : '#c3c9de') + '; background: ' + (on ? '#2f4de0' : '#ffffff') }; });
    const A = [['Greenpark Hotels-Billing', 'Ameerpet, Hyderabad, Telangana 500016'], ['Greenpark Gachibowli', 'Gachibowli, Hyderabad, Telangana 500032'], ['Greenpark Begumpet', 'Begumpet, Hyderabad, Telangana 500016']];
    const addrs = [['bill', 'BILL', 'Billing address', '#e8edff', '#2f4de0'], ['ship', 'SHIP', 'Shipping address', '#d9f7ea', '#047857']].map(([k, short, label, bg, fg]) => ({ short, label, line: A[Number(S[k])][1], set: set(k),
      opts: A.map((a, i) => ({ v: String(i), l: a[0], sel: String(i) === S[k] })), ico: 'width: 34px; height: 34px; border-radius: 8px; background: ' + bg + '; color: ' + fg + '; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700; flex-shrink: 0' }));
    const TAX = ['Output GST In-state - 64NS TG', 'Output GST Out-state - 64NS TG'];
    const taxLines = S.tax === TAX[0] ? [{ l: 'CGST 9%', v: r0(net * 0.09) }, { l: 'SGST 9%', v: r0(net * 0.09) }] : [{ l: 'IGST 18%', v: r0(net * 0.18) }];
    const PAY = { adv: ['100% advance', [['Advance', 100, 'on approval', '#2f4de0']]], del: ['100% on delivery', [['On delivery', 100, '7 days after delivery', '#14b8a6']]],
      split: ['50% advance · 50% on delivery', [['Advance', 50, 'on approval', '#2f4de0'], ['On delivery', 50, '7 days after delivery', '#14b8a6']]],
      custom: ['Custom', [['Advance', 30, 'on approval', '#2f4de0'], ['On delivery', 50, 'on delivery', '#14b8a6'], ['After install', 20, '30 days after install', '#f59e0b']]] };
    const payOpts = Object.keys(PAY).map((k) => ({ label: PAY[k][0], pick: () => this.setState({ pay: k }),
      style: 'height: 30px; padding: 0 12px; border-radius: 8px; font-size: 11.5px; font-weight: 600; ' + (S.pay === k ? 'border: 1.5px solid #2f4de0; background: #eef2ff; color: #1d2b86' : 'border: 1px solid #e6e9f2; background: #ffffff; color: #4b5270') }));
    const schedule = PAY[S.pay][1].map((r) => ({ label: r[0], pct: r[1], pctText: r[1] + '%', due: r[2], amt: r0(grand * r[1] / 100), sw: 'width: 9px; height: 9px; border-radius: 3px; background: ' + r[3],
      bar: 'width: ' + r[1] + '%; background: ' + r[3] + '; color: #ffffff; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700' }));
    const payDiffers = S.pay !== 'split';
    const incl = cData.filter((c) => S.contacts[c[0]]).length;
    const CK = [['Customer PO number', !!(S.poNo || '').trim(), ''], ['PO date', !!S.poDate, ''], ['PO attachment', true, 'Greenpark_PO_4412.pdf'], ['Primary contact', !!S.contacts[S.primary], cData.filter((c) => c[0] === S.primary)[0][1]],
      ['Billing & shipping address', true, ''], ['Payment terms', true, payDiffers ? 'needs extra approval' : 'same as quotation', payDiffers]];
    const okN = CK.filter((c) => c[1]).length, ready = okN === CK.length;
    const checks = CK.map((c) => ({ label: c[0], note: c[1] ? c[2] : 'missing', mark: c[1] ? (c[3] ? '!' : '✓') : '✕',
      noteStyle: 'font-size: 10.5px; font-weight: 600; white-space: nowrap; color: ' + (!c[1] ? '#be123c' : c[3] ? '#b45309' : '#8a90ad'),
      ico: 'width: 18px; height: 18px; border-radius: 50%; flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700; color: #ffffff; background: ' + (!c[1] ? '#e11d48' : c[3] ? '#f59e0b' : '#10b981') }));
    const pill = (ok) => 'font-size: 11px; font-weight: 700; border-radius: 999px; padding: 2px 9px; background: ' + (ok ? '#d9f7ea' : '#fff1d6') + '; color: ' + (ok ? '#065f46' : '#92400e');
    return { kpis, items, taxLines, taxOpts: TAX.map((v) => ({ v, sel: v === S.tax })), setTax: set('tax'),
      poNo: S.poNo, poDate: S.poDate, delDate: S.delDate, priority: S.priority, setPoNo: set('poNo'), setPoDate: set('poDate'), setDelDate: set('delDate'), setPriority: set('priority'),
      inPoNo: IN + ((S.poNo || '').trim() ? '#dde2f3' : '#fda4af; background: #fff5f6'), inPoDate: IN + (S.poDate ? '#dde2f3' : '#fda4af; background: #fff5f6'),
      contacts, contactCount: incl + ' of ' + cData.length, addrs, payOpts, schedule, payDiffers, checks,
      readyPill: pill(ready), readyText: ready ? '● Ready to send' : '● ' + (CK.length - okN) + ' required field' + (CK.length - okN > 1 ? 's' : '') + ' missing', readyShort: okN + ' of ' + CK.length,
      sendBtn: 'height: 32px; padding: 0 12px; border-radius: 8px; border: none; font-size: 11px; font-weight: 700; ' + (ready ? 'background: #2f4de0; color: #ffffff' : 'background: #e3e7f3; color: #9aa1bd; cursor: not-allowed'),
      summary: [{ l: 'Customer', v: 'Greenpark Hotels', vs: '' }, { l: 'Items', v: raw.length + ' items · ' + raw.reduce((t, x) => t + x.qty, 0) + ' qty', vs: '' }, { l: 'Net total', v: r0(net), vs: '' }, { l: 'GST', v: r0(gst), vs: '' },
        { l: 'Margin', v: (tM / net * 100).toFixed(1) + '%', vs: 'color: #047857' }, { l: 'Payment', v: PAY[S.pay][0], vs: 'font-size: 11px' }],
      note: S.note, setNote: set('note'),
      ...(() => { const M = [['Order', 'Order details', [0, 1, 2]], ['Contacts', 'Contacts', [3]], ['Address', 'Addresses', [4]], ['Items', 'Items & taxes', []], ['Payment', 'Payment terms', [5]], ['Review', 'Review', []]];
        const go = (n) => this.setState({ step: Math.max(1, Math.min(6, n)) }), cur = S.step || 1;
        const steps = M.map((m, i) => { const n = i + 1, miss = m[2].some((k) => !CK[k][1]), warn = m[2].some((k) => CK[k][3]), done = n < cur, now = n === cur;
          return { label: m[0], go: () => go(n), mark: miss && n !== cur ? '!' : done ? '✓' : now ? '●' : String(n),
            sub: miss ? 'Missing' : warn ? 'Needs approval' : done ? 'Done' : now ? 'In progress' : '',
            subStyle: 'font-size: 10px; font-weight: 700; margin-top: 2px; color: ' + (miss ? '#be123c' : warn ? '#b45309' : done ? '#047857' : '#2f4de0'),
            line: i ? 'position: absolute; top: 10px; right: 50%; width: 100%; height: 2px; background: ' + (n <= cur ? '#10b981' : '#e3e7f3') : 'display: none',
            dot: 'position: relative; z-index: 1; width: 20px; height: 20px; border-radius: 50%; box-sizing: border-box; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700; ' + (miss && !now ? 'background: #e11d48; color: #ffffff' : done ? 'background: #10b981; color: #ffffff' : now ? 'background: #ffffff; color: #2f4de0; border: 2px solid #2f4de0; box-shadow: 0 0 0 4px rgba(47,77,224,0.12)' : 'background: #f1f3f9; color: #9aa1bd'),
            labelStyle: 'font-size: 11px; margin-top: 5px; font-weight: 600; white-space: nowrap; color: ' + (now ? '#2f4de0' : done ? '#161a33' : '#6b7190') }; });
        const prim = cData.filter((c) => c[0] === S.primary)[0][1];
        const review = [['Order', 'PO ' + ((S.poNo || '').trim() || '— missing') + ' · ' + (S.poDate || '— missing') + ' · delivery ' + (S.delDate || '—') + ' · ' + S.priority + ' priority', 1],
          ['Contacts', prim + ' (primary) · ' + incl + ' of ' + cData.length + ' included', 2], ['Address', 'Bill to ' + A[Number(S.bill)][0] + ' · ship to ' + A[Number(S.ship)][0], 3],
          ['Items & taxes', raw.length + ' items · net ' + r0(net) + ' · ' + (S.tax === TAX[0] ? 'CGST + SGST' : 'IGST') + ' ' + r0(gst), 4], ['Payment', PAY[S.pay][0], 5]].map((r) => ({ title: r[0], text: r[1], edit: () => go(r[2]) }));
        const badge = (keys) => { const miss = keys.some((k) => !CK[k][1]), warn = keys.some((k) => CK[k][3]);
          return { badge: miss ? 'Missing' : warn ? 'Needs approval' : '✓ Complete', badgeStyle: 'font-size: 10px; font-weight: 700; border-radius: 999px; padding: 1px 8px; ' + (miss ? 'background: #ffe0e3; color: #9f1239' : warn ? 'background: #fff1d6; color: #92400e' : 'background: #d9f7ea; color: #065f46') }; };
        const sec = (keys, n) => Object.assign(badge(keys), { edit: () => go(n) });
        const missing = CK.filter((c) => !c[1]).map((c) => c[0]);
        const fd = (d) => d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
        const vsOk = 'display: block; font-size: 12px; margin-top: 1px; color: #161a33', vsBad = 'display: block; font-size: 12px; margin-top: 1px; color: #be123c';
        const rv = { rvOrd: sec([0, 1, 2], 1), rvCon: sec([3], 2), rvAdr: sec([4], 3), rvItm: sec([], 4), rvPay: sec([5], 5),
          rvOrder: [['Customer PO number', (S.poNo || '').trim()], ['PO date', fd(S.poDate)], ['Expected delivery', fd(S.delDate) || '—'], ['Priority', S.priority]].map((f) => ({ k: f[0], v: f[1] || 'Missing', vs: f[1] ? vsOk : vsBad })),
          rvContacts: contacts.filter((c, i) => S.contacts[cData[i][0]]),
          rvAddrs: addrs.map((a) => ({ short: a.short, label: a.label, line: a.line, ico: a.ico, name: (a.opts.filter((o) => o.sel)[0] || {}).l })),
          rvBanner: 'display: flex; align-items: center; gap: 12px; border-radius: 12px; padding: 12px 14px; ' + (ready ? 'background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46' : 'background: #fff1f2; border: 1px solid #fecdd3; color: #9f1239'),
          rvBannerIco: 'width: 30px; height: 30px; border-radius: 50%; flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 700; color: #ffffff; background: ' + (ready ? '#10b981' : '#e11d48'),
          rvBannerMark: ready ? '✓' : '!', rvBannerTitle: ready ? 'Ready to send for approval' : missing.length + ' required field' + (missing.length > 1 ? 's' : '') + ' missing',
          rvBannerSub: ready ? 'Goes to Suresh M. for COF approval' + (payDiffers ? ', plus payment terms approval' : '') + '.' : 'Fill in: ' + missing.join(', ') + '. Use Edit on the card below.' };
        const v = Object.assign(rv, { steps, stepNo: cur, review, back: () => go(cur - 1), next: () => go(cur + 1), notLast: cur < 6, isLast: cur === 6, nextLabel: cur < 6 ? M[cur][1] : '',
          navText: 'Step ' + cur + ' of 6 · ' + M[cur - 1][1], backStyle: 'height: 32px; padding: 0 12px; border-radius: 8px; border: 1px solid #e6e9f2; background: #ffffff; color: #2a3050; font-size: 12px; font-weight: 600; ' + (cur === 1 ? 'visibility: hidden' : ''),
          sendBtnBig: 'height: 32px; padding: 0 16px; border-radius: 8px; border: none; font-size: 12px; font-weight: 700; ' + (ready ? 'background: #2f4de0; color: #ffffff' : 'background: #e3e7f3; color: #9aa1bd; cursor: not-allowed')  });
        for (let i = 1; i <= 6; i++) v['is' + i] = cur === i;
        return v; })() };
  }
}
</script>
</body>
</html>
