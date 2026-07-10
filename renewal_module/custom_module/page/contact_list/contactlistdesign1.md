<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Contacts — Prototype</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@2.47.0/tabler-icons.min.css" />
<link href="https://fonts.googleapis.com/css2?family=Syne:wght@500;600;700;800&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&display=swap" rel="stylesheet" />
<style>
/* ============================================================
   CONTACT PROTOTYPE  —  scoped under .ct-wrap
   prefix: ct-   |   fonts: Syne (head/num) + DM Sans (body)
   primary: #3b7ef8 / #2f4de0
   ============================================================ */
.ct-wrap *{box-sizing:border-box;margin:0;padding:0}
.ct-wrap{
  --ind:#3b7ef8; --ind-d:#2f4de0; --ind-w:#eef3ff;
  --ink:#1a1d29; --mut:#6b7180; --mut2:#9aa0ad;
  --line:#e8eaed; --line2:#f0f1f4; --bg:#f5f6f8; --card:#fff;
  --ok:#16a34a; --warn:#f59e0b; --rose:#e5484d;
  --r:14px; --r-sm:10px;
  --sh:0 1px 2px rgba(16,24,40,.04),0 1px 3px rgba(16,24,40,.06);
  --sh-md:0 4px 16px rgba(16,24,40,.10);
  font-family:'DM Sans',system-ui,sans-serif;
  color:var(--ink); background:var(--bg);
  min-height:100vh; -webkit-font-smoothing:antialiased;
}
.ct-num,.ct-h{font-family:'Syne',sans-serif}

/* ---- top bar / prototype switcher ---- */
.ct-top{
  position:sticky;top:0;z-index:20;display:flex;align-items:center;gap:14px;
  padding:0 24px;height:58px;background:rgba(255,255,255,.85);
  backdrop-filter:blur(10px);border-bottom:1px solid var(--line);
}
.ct-brand{display:flex;align-items:center;gap:9px;font-family:'Syne';font-weight:800;font-size:16px;letter-spacing:-.3px}
.ct-brand i{display:grid;place-items:center;width:28px;height:28px;border-radius:8px;background:linear-gradient(135deg,var(--ind),var(--ind-d));color:#fff;font-size:16px}
.ct-switch{margin-left:auto;display:flex;gap:4px;background:var(--line2);padding:4px;border-radius:10px}
.ct-switch button{
  font:600 12.5px/1 'DM Sans';color:var(--mut);background:none;border:0;
  padding:8px 14px;border-radius:7px;cursor:pointer;transition:.15s
}
.ct-switch button.on{background:#fff;color:var(--ink);box-shadow:var(--sh)}

/* ---- shell ---- */
.ct-page{max-width:1180px;margin:0 auto;padding:26px 24px 60px}
.view{display:none}.view.show{display:block;animation:fade .25s ease}
@keyframes fade{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}

/* ---- shared bits ---- */
.ct-av{
  flex:none;display:grid;place-items:center;border-radius:50%;color:#fff;
  font-family:'Syne';font-weight:700;background:linear-gradient(135deg,var(--ind),var(--ind-d));
}
.ct-badge{
  display:inline-flex;align-items:center;gap:4px;font:600 11px/1 'DM Sans';
  padding:4px 8px;border-radius:6px;background:var(--ind-w);color:var(--ind-d)
}
.ct-badge.g{background:#eafaf0;color:#15803d}
.ct-badge.gr{background:#f1f2f4;color:var(--mut)}
.ct-dot{width:7px;height:7px;border-radius:50%;flex:none}
.ct-dot.on{background:var(--ok)}.ct-dot.off{background:var(--mut2)}
.ct-chiprow{display:flex;gap:8px;flex-wrap:wrap}
.ct-chip{
  font:600 12.5px/1 'DM Sans';padding:8px 13px;border-radius:8px;border:1px solid var(--line);
  background:#fff;color:var(--mut);cursor:pointer;transition:.15s;display:flex;align-items:center;gap:6px
}
.ct-chip:hover{border-color:#d6d9e0;color:var(--ink)}
.ct-chip.on{background:var(--ink);border-color:var(--ink);color:#fff}
.ct-btn{
  font:600 13px/1 'DM Sans';display:inline-flex;align-items:center;gap:7px;cursor:pointer;
  padding:10px 16px;border-radius:9px;border:1px solid var(--line);background:#fff;color:var(--ink);transition:.15s
}
.ct-btn:hover{border-color:#d6d9e0;background:#fafbfc}
.ct-btn.pri{background:var(--ind);border-color:var(--ind);color:#fff}
.ct-btn.pri:hover{background:var(--ind-d);border-color:var(--ind-d)}
.ct-btn.ghost{border-color:transparent;background:transparent;color:var(--mut)}
.ct-btn.ghost:hover{background:var(--line2);color:var(--ink)}
.ct-btn i{font-size:16px}

/* ============ LIST VIEW ============ */
.ct-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:20px;flex-wrap:wrap}
.ct-head h1{font:800 27px/1.1 'Syne';letter-spacing:-.6px}
.ct-head .sub{color:var(--mut);font-size:13.5px;margin-top:5px}
.ct-toolbar{display:flex;align-items:center;gap:12px;margin-bottom:16px;flex-wrap:wrap}
.ct-search{
  flex:1;min-width:220px;display:flex;align-items:center;gap:9px;background:#fff;
  border:1px solid var(--line);border-radius:9px;padding:0 12px;height:40px
}
.ct-search i{color:var(--mut2);font-size:17px}
.ct-search input{border:0;outline:0;font:400 13.5px 'DM Sans';flex:1;background:none;color:var(--ink)}
.ct-stats{display:flex;gap:12px;margin-bottom:18px;flex-wrap:wrap}
.ct-stat{flex:1;min-width:150px;background:#fff;border:1px solid var(--line);border-radius:var(--r);padding:15px 17px;box-shadow:var(--sh)}
.ct-stat .k{font:600 11.5px/1 'DM Sans';color:var(--mut);text-transform:uppercase;letter-spacing:.4px}
.ct-stat .v{font:700 24px/1 'Syne';margin-top:9px;letter-spacing:-.5px}
.ct-stat .v small{font-size:13px;color:var(--mut);font-weight:600;margin-left:4px}

.ct-table{background:#fff;border:1px solid var(--line);border-radius:var(--r);overflow:hidden;box-shadow:var(--sh)}
.ct-trow{
  display:grid;grid-template-columns:2.4fr 1.8fr 1.6fr 1.3fr 30px;gap:14px;align-items:center;
  padding:14px 18px;border-bottom:1px solid var(--line2);cursor:pointer;transition:.12s
}
.ct-trow:last-child{border-bottom:0}
.ct-trow:hover{background:#fafbfd}
.ct-trow.hd{
  cursor:default;background:#fafbfc;padding:11px 18px;
  font:600 11px/1 'DM Sans';color:var(--mut);text-transform:uppercase;letter-spacing:.5px
}
.ct-trow.hd:hover{background:#fafbfc}
.ct-person{display:flex;align-items:center;gap:12px;min-width:0}
.ct-person .ct-av{width:38px;height:38px;font-size:13px}
.ct-person .nm{font:600 14px/1.25 'DM Sans';color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ct-person .ds{font-size:12px;color:var(--mut);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ct-cell{font-size:13px;color:var(--ink);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ct-cell.m{color:var(--mut)}
.ct-link{display:inline-flex;align-items:center;gap:6px;font:600 12.5px/1 'DM Sans';color:var(--ind-d);background:var(--ind-w);padding:5px 10px;border-radius:7px;max-width:100%}
.ct-link i{font-size:14px;flex:none}
.ct-link span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ct-trow .go{color:var(--mut2);font-size:18px;text-align:right}

/* ============ DETAIL VIEW ============ */
.ct-back{display:inline-flex;align-items:center;gap:7px;color:var(--mut);font:600 13px 'DM Sans';cursor:pointer;margin-bottom:18px}
.ct-back:hover{color:var(--ink)}
.ct-dgrid{display:grid;grid-template-columns:1.6fr 1fr;gap:20px;align-items:start}
.ct-hero{background:#fff;border:1px solid var(--line);border-radius:var(--r);box-shadow:var(--sh);overflow:hidden}
.ct-hero .top{display:flex;align-items:center;gap:18px;padding:24px;border-bottom:1px solid var(--line2)}
.ct-hero .ct-av{width:64px;height:64px;font-size:22px}
.ct-hero h2{font:800 22px/1.15 'Syne';letter-spacing:-.5px}
.ct-hero .role{color:var(--mut);font-size:13.5px;margin-top:5px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.ct-hero .acts{margin-left:auto;display:flex;gap:8px}
.ct-sec{padding:20px 24px;border-bottom:1px solid var(--line2)}
.ct-sec:last-child{border-bottom:0}
.ct-sec h3{font:700 12px/1 'DM Sans';text-transform:uppercase;letter-spacing:.6px;color:var(--mut);margin-bottom:14px;display:flex;align-items:center;gap:7px}
.ct-sec h3 i{font-size:15px;color:var(--ind)}
.ct-methods{display:flex;flex-direction:column;gap:10px}
.ct-method{display:flex;align-items:center;gap:12px;padding:11px 14px;border:1px solid var(--line);border-radius:var(--r-sm);background:#fcfcfd}
.ct-method .mi{display:grid;place-items:center;width:34px;height:34px;border-radius:8px;background:var(--ind-w);color:var(--ind-d);font-size:17px;flex:none}
.ct-method .mv{font:500 13.5px/1.3 'DM Sans'}
.ct-method .ml{font-size:11.5px;color:var(--mut);margin-top:2px}
.ct-method .pr{margin-left:auto}
.ct-links{display:flex;flex-direction:column;gap:10px}
.ct-linkrow{display:flex;align-items:center;gap:12px;padding:12px 14px;border:1px solid var(--line);border-radius:var(--r-sm)}
.ct-linkrow .li{display:grid;place-items:center;width:34px;height:34px;border-radius:8px;background:#eef9f1;color:#15803d;font-size:17px;flex:none}
.ct-linkrow .lt{font:600 13.5px/1.2 'DM Sans'}
.ct-linkrow .ld{font-size:11.5px;color:var(--mut);margin-top:2px}
.ct-kv{display:grid;grid-template-columns:1fr 1fr;gap:14px 22px}
.ct-kv .k{font-size:11.5px;color:var(--mut);text-transform:uppercase;letter-spacing:.4px;font-weight:600}
.ct-kv .v{font-size:14px;margin-top:4px}
/* side card */
.ct-side{display:flex;flex-direction:column;gap:18px}
.ct-card{background:#fff;border:1px solid var(--line);border-radius:var(--r);box-shadow:var(--sh);padding:20px}
.ct-card h3{font:700 12px/1 'DM Sans';text-transform:uppercase;letter-spacing:.6px;color:var(--mut);margin-bottom:16px}
.ct-mini{display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--line2)}
.ct-mini:last-child{border-bottom:0}
.ct-mini .l{font-size:13px;color:var(--mut)}
.ct-mini .r{font:700 14px 'Syne'}
.ct-addr{font-size:13.5px;line-height:1.6;color:var(--ink)}
.ct-addr .lbl{font-size:11.5px;color:var(--mut);text-transform:uppercase;letter-spacing:.4px;font-weight:600;margin-bottom:6px}

/* ============ WIZARD ============ */
.ct-ov{position:fixed;inset:0;z-index:50;background:rgba(20,24,35,.45);backdrop-filter:blur(3px);display:none;align-items:center;justify-content:center;padding:24px}
.ct-ov.show{display:flex;animation:fade .2s}
.ct-wiz{width:100%;max-width:640px;max-height:92vh;background:#fff;border-radius:18px;box-shadow:var(--sh-md);display:flex;flex-direction:column;overflow:hidden}
.ct-wiz-h{padding:20px 24px 0;border-bottom:1px solid var(--line2)}
.ct-wiz-h .row{display:flex;align-items:center;justify-content:space-between}
.ct-wiz-h h2{font:800 19px 'Syne';letter-spacing:-.4px}
.ct-wiz-h .x{cursor:pointer;color:var(--mut);font-size:22px;line-height:1;padding:4px}
.ct-wiz-h .x:hover{color:var(--ink)}
.ct-steps{display:flex;gap:6px;margin-top:18px;padding-bottom:16px}
.ct-step{flex:1;display:flex;flex-direction:column;gap:7px}
.ct-step .bar{height:4px;border-radius:2px;background:var(--line)}
.ct-step.done .bar,.ct-step.active .bar{background:var(--ind)}
.ct-step .lb{font:600 11px/1 'DM Sans';color:var(--mut)}
.ct-step.active .lb{color:var(--ind-d)}.ct-step.done .lb{color:var(--ink)}
.ct-wiz-b{padding:24px;overflow-y:auto;flex:1}
.ct-pane{display:none}.ct-pane.show{display:block}
.ct-fgrid{display:grid;grid-template-columns:1fr 1fr;gap:15px}
.ct-f{display:flex;flex-direction:column;gap:6px}
.ct-f.full{grid-column:1/-1}
.ct-f label{font:600 12px/1 'DM Sans';color:var(--mut)}
.ct-f label .req{color:var(--rose)}
.ct-f input,.ct-f select{
  font:400 13.5px 'DM Sans';padding:10px 12px;border:1px solid var(--line);border-radius:9px;
  outline:0;color:var(--ink);background:#fff;transition:.15s
}
.ct-f input:focus,.ct-f select:focus{border-color:var(--ind);box-shadow:0 0 0 3px rgba(59,126,248,.12)}
.ct-f input::placeholder{color:var(--mut2)}
.ct-rep{display:flex;flex-direction:column;gap:10px}
.ct-repItem{display:flex;align-items:center;gap:10px;padding:10px;border:1px solid var(--line);border-radius:10px;background:#fcfcfd}
.ct-repItem select.pre{flex:none;width:108px}
.ct-repItem input{flex:1;border:1px solid var(--line);border-radius:8px;padding:9px 11px;font:400 13.5px 'DM Sans';outline:0}
.ct-repItem input:focus{border-color:var(--ind)}
.ct-repItem .pcheck{display:flex;align-items:center;gap:5px;font:600 11.5px 'DM Sans';color:var(--mut);white-space:nowrap;cursor:pointer}
.ct-repItem .pcheck input{width:auto}
.ct-repItem .rm{cursor:pointer;color:var(--mut2);font-size:18px;padding:2px}
.ct-repItem .rm:hover{color:var(--rose)}
.ct-add{margin-top:10px;font:600 12.5px 'DM Sans';color:var(--ind-d);background:var(--ind-w);border:0;padding:9px 13px;border-radius:8px;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.ct-add:hover{background:#e2ecff}
.ct-flags{display:flex;flex-direction:column;gap:10px;margin-top:6px}
.ct-flag{display:flex;align-items:center;gap:11px;padding:13px 15px;border:1px solid var(--line);border-radius:11px;cursor:pointer}
.ct-flag:hover{border-color:#d6d9e0}
.ct-flag input{width:18px;height:18px;accent-color:var(--ind)}
.ct-flag .t{font:600 13.5px 'DM Sans'}
.ct-flag .d{font-size:12px;color:var(--mut);margin-top:2px}
.ct-grouplab{font:700 12px/1 'DM Sans';text-transform:uppercase;letter-spacing:.5px;color:var(--mut);margin:4px 0 12px}
.ct-grouplab.mt{margin-top:24px}
/* review */
.ct-rev{display:flex;flex-direction:column;gap:8px}
.ct-rev .rrow{display:flex;justify-content:space-between;gap:16px;padding:11px 0;border-bottom:1px solid var(--line2)}
.ct-rev .rrow .k{font-size:12.5px;color:var(--mut)}
.ct-rev .rrow .v{font:500 13.5px 'DM Sans';text-align:right}
.ct-wiz-f{padding:16px 24px;border-top:1px solid var(--line2);display:flex;align-items:center;justify-content:space-between;background:#fafbfc}
.ct-wiz-f .st{font:600 12px 'DM Sans';color:var(--mut)}

@media(max-width:880px){
  .ct-dgrid{grid-template-columns:1fr}
  .ct-trow{grid-template-columns:2fr 1.4fr 28px}
  .ct-trow .h-mail,.ct-trow .c-mail,.ct-trow .h-phone,.ct-trow .c-phone{display:none}
}
@media(max-width:560px){
  .ct-fgrid{grid-template-columns:1fr}
  .ct-kv{grid-template-columns:1fr}
}
</style>
</head>
<body>
<div class="ct-wrap">

  <!-- ============ TOP BAR ============ -->
  <div class="ct-top">
    <div class="ct-brand"><i class="ti ti-address-book"></i> Contacts</div>
    <div class="ct-switch">
      <button class="on" data-go="list">List</button>
      <button data-go="detail">Detail</button>
      <button data-go="wiz-open">+ New Contact</button>
    </div>
  </div>

  <div class="ct-page">

    <!-- ====================================================== -->
    <!-- ====================  LIST VIEW  ====================== -->
    <!-- ====================================================== -->
    <section class="view show" id="v-list">
      <div class="ct-head">
        <div>
          <h1>Contacts</h1>
          <div class="sub">People across your customer & partner accounts</div>
        </div>
        <button class="ct-btn pri" data-go="wiz-open"><i class="ti ti-plus"></i> New Contact</button>
      </div>

      <div class="ct-stats">
        <div class="ct-stat"><div class="k">Total Contacts</div><div class="v ct-num">128</div></div>
        <div class="ct-stat"><div class="k">Primary Contacts</div><div class="v ct-num">46</div></div>
        <div class="ct-stat"><div class="k">Linked Accounts</div><div class="v ct-num">71</div></div>
        <div class="ct-stat"><div class="k">Added This Month</div><div class="v ct-num">12 <small>contacts</small></div></div>
      </div>

      <div class="ct-toolbar">
        <div class="ct-search"><i class="ti ti-search"></i><input placeholder="Search by name, email, company…" /></div>
        <button class="ct-btn"><i class="ti ti-arrows-sort"></i> Name</button>
      </div>

      <div class="ct-chiprow" style="margin-bottom:16px">
        <div class="ct-chip on">All</div>
        <div class="ct-chip">Primary contacts</div>
        <div class="ct-chip">Linked to Customer</div>
        <div class="ct-chip">Linked to Supplier</div>
        <div class="ct-chip">Unlinked</div>
      </div>

      <div class="ct-table">
        <div class="ct-trow hd">
          <div>Name</div>
          <div class="h-mail">Email</div>
          <div class="h-phone">Phone</div>
          <div>Linked to</div>
          <div></div>
        </div>

        <!-- rows -->
        <div class="ct-trow" data-go="detail">
          <div class="ct-person">
            <div class="ct-av" style="background:linear-gradient(135deg,#3b7ef8,#2f4de0)">RI</div>
            <div><div class="nm">Ramesh Iyer</div><div class="ds">IT Manager · Cyient Ltd</div></div>
          </div>
          <div class="ct-cell c-mail m">ramesh.iyer@cyient.com</div>
          <div class="ct-cell c-phone m">+91 98480 12345</div>
          <div><span class="ct-link"><i class="ti ti-building"></i><span>Cyient Ltd</span></span></div>
          <div class="go"><i class="ti ti-chevron-right"></i></div>
        </div>

        <div class="ct-trow" data-go="detail">
          <div class="ct-person">
            <div class="ct-av" style="background:linear-gradient(135deg,#8b5cf6,#6d28d9)">PS</div>
            <div><div class="nm">Priya Sharma</div><div class="ds">CISO · HDFC Bank</div></div>
          </div>
          <div class="ct-cell c-mail m">priya.sharma@hdfcbank.com</div>
          <div class="ct-cell c-phone m">+91 99000 45678</div>
          <div><span class="ct-link"><i class="ti ti-building"></i><span>HDFC Bank</span></span></div>
          <div class="go"><i class="ti ti-chevron-right"></i></div>
        </div>

        <div class="ct-trow" data-go="detail">
          <div class="ct-person">
            <div class="ct-av" style="background:linear-gradient(135deg,#0ea5e9,#0369a1)">AR</div>
            <div><div class="nm">Arjun Reddy</div><div class="ds">Procurement Head · Dr. Reddy's</div></div>
          </div>
          <div class="ct-cell c-mail m">arjun.r@drreddys.com</div>
          <div class="ct-cell c-phone m">+91 91210 88990</div>
          <div><span class="ct-link"><i class="ti ti-building"></i><span>Dr. Reddy's Labs</span></span></div>
          <div class="go"><i class="ti ti-chevron-right"></i></div>
        </div>

        <div class="ct-trow" data-go="detail">
          <div class="ct-person">
            <div class="ct-av" style="background:linear-gradient(135deg,#f59e0b,#d97706)">SN</div>
            <div><div class="nm">Sneha Nair</div><div class="ds">Network Admin · Tech Mahindra</div></div>
          </div>
          <div class="ct-cell c-mail m">sneha.nair@techmahindra.com</div>
          <div class="ct-cell c-phone m">+91 90030 22110</div>
          <div><span class="ct-link"><i class="ti ti-building"></i><span>Tech Mahindra</span></span></div>
          <div class="go"><i class="ti ti-chevron-right"></i></div>
        </div>

        <div class="ct-trow" data-go="detail">
          <div class="ct-person">
            <div class="ct-av" style="background:linear-gradient(135deg,#10b981,#047857)">VS</div>
            <div><div class="nm">Vikram Singh</div><div class="ds">CTO · Karvy Solutions</div></div>
          </div>
          <div class="ct-cell c-mail m">vikram@karvy.com</div>
          <div class="ct-cell c-phone m">+91 99850 33445</div>
          <div><span class="ct-link" style="background:#eef9f1;color:#15803d"><i class="ti ti-truck-delivery"></i><span>Karvy (Supplier)</span></span></div>
          <div class="go"><i class="ti ti-chevron-right"></i></div>
        </div>

        <div class="ct-trow" data-go="detail">
          <div class="ct-person">
            <div class="ct-av" style="background:linear-gradient(135deg,#ec4899,#be185d)">MK</div>
            <div><div class="nm">Meera Krishnan</div><div class="ds">Finance Lead · GVK Power</div></div>
          </div>
          <div class="ct-cell c-mail m">meera.k@gvk.com</div>
          <div class="ct-cell c-phone m">+91 98661 77001</div>
          <div><span class="ct-badge gr">Unlinked</span></div>
          <div class="go"><i class="ti ti-chevron-right"></i></div>
        </div>
      </div>
    </section>

    <!-- ====================================================== -->
    <!-- ===================  DETAIL VIEW  ===================== -->
    <!-- ====================================================== -->
    <section class="view" id="v-detail">
      <span class="ct-back" data-go="list"><i class="ti ti-arrow-left"></i> Back to contacts</span>

      <div class="ct-dgrid">
        <!-- left -->
        <div class="ct-hero">
          <div class="top">
            <div class="ct-av">RI</div>
            <div style="min-width:0">
              <h2>Ramesh Iyer</h2>
              <div class="role">
                IT Manager, Cyient Ltd
                <span class="ct-badge"><i class="ti ti-star-filled" style="font-size:11px"></i> Primary</span>
              </div>
            </div>
            <div class="acts">
              <button class="ct-btn"><i class="ti ti-pencil"></i> Edit</button>
              <button class="ct-btn ghost"><i class="ti ti-dots"></i></button>
            </div>
          </div>

          <!-- contact methods -->
          <div class="ct-sec">
            <h3><i class="ti ti-mail"></i> Contact Methods</h3>
            <div class="ct-methods">
              <div class="ct-method">
                <div class="mi"><i class="ti ti-mail"></i></div>
                <div><div class="mv">ramesh.iyer@cyient.com</div><div class="ml">Work email</div></div>
                <span class="ct-badge pr">Primary</span>
              </div>
              <div class="ct-method">
                <div class="mi"><i class="ti ti-mail"></i></div>
                <div><div class="mv">r.iyer@gmail.com</div><div class="ml">Personal email</div></div>
              </div>
              <div class="ct-method">
                <div class="mi"><i class="ti ti-phone"></i></div>
                <div><div class="mv">+91 98480 12345</div><div class="ml">Mobile</div></div>
                <span class="ct-badge pr">Primary mobile</span>
              </div>
              <div class="ct-method">
                <div class="mi"><i class="ti ti-phone"></i></div>
                <div><div class="mv">+91 40 2345 6789</div><div class="ml">Office landline</div></div>
              </div>
            </div>
          </div>

          <!-- linked documents (Dynamic Link) -->
          <div class="ct-sec">
            <h3><i class="ti ti-link"></i> Linked Documents</h3>
            <div class="ct-links">
              <div class="ct-linkrow">
                <div class="li"><i class="ti ti-building"></i></div>
                <div style="flex:1"><div class="lt">Cyient Ltd</div><div class="ld">Customer</div></div>
                <button class="ct-btn ghost"><i class="ti ti-external-link"></i></button>
              </div>
              <div class="ct-linkrow">
                <div class="li" style="background:#eef3ff;color:#2f4de0"><i class="ti ti-target-arrow"></i></div>
                <div style="flex:1"><div class="lt">OPP-2026-0184</div><div class="ld">Opportunity · Fortinet Firewall Renewal</div></div>
                <button class="ct-btn ghost"><i class="ti ti-external-link"></i></button>
              </div>
            </div>
          </div>

          <!-- other info -->
          <div class="ct-sec">
            <h3><i class="ti ti-info-circle"></i> Details</h3>
            <div class="ct-kv">
              <div><div class="k">Department</div><div class="v">Information Technology</div></div>
              <div><div class="k">Gender</div><div class="v">Male</div></div>
              <div><div class="k">Salutation</div><div class="v">Mr</div></div>
              <div><div class="k">ERPNext User</div><div class="v">—</div></div>
            </div>
          </div>
        </div>

        <!-- right side -->
        <div class="ct-side">
          <div class="ct-card">
            <h3>Address</h3>
            <div class="ct-addr">
              <div class="lbl">Cyient — HQ (Billing)</div>
              Plot No. 11, Software Units Layout,<br/>
              Infocity, Madhapur,<br/>
              Hyderabad, Telangana 500081<br/>
              India
            </div>
          </div>

          <div class="ct-card">
            <h3>Snapshot</h3>
            <div class="ct-mini"><span class="l">Open opportunities</span><span class="r ct-num">2</span></div>
            <div class="ct-mini"><span class="l">Linked renewals</span><span class="r ct-num">3</span></div>
            <div class="ct-mini"><span class="l">Last activity</span><span class="r" style="font:600 13px 'DM Sans'">4 days ago</span></div>
            <div class="ct-mini"><span class="l">Created</span><span class="r" style="font:600 13px 'DM Sans'">12 Jan 2026</span></div>
          </div>

          <div class="ct-card">
            <h3>Flags</h3>
            <div style="display:flex;flex-direction:column;gap:10px">
              <div class="ct-method" style="padding:10px 12px">
                <div class="ct-dot on"></div>
                <div class="mv">Primary contact</div>
              </div>
              <div class="ct-method" style="padding:10px 12px">
                <div class="ct-dot off"></div>
                <div class="mv" style="color:var(--mut)">Not a billing contact</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

  </div><!-- /page -->

  <!-- ====================================================== -->
  <!-- ===================  NEW WIZARD  ====================== -->
  <!-- ====================================================== -->
  <div class="ct-ov" id="wiz">
    <div class="ct-wiz">
      <div class="ct-wiz-h">
        <div class="row">
          <h2>New Contact</h2>
          <div class="x" data-go="wiz-close">&times;</div>
        </div>
        <div class="ct-steps" id="steps">
          <div class="ct-step active" data-i="0"><div class="bar"></div><div class="lb">Identity</div></div>
          <div class="ct-step" data-i="1"><div class="bar"></div><div class="lb">Contact methods</div></div>
          <div class="ct-step" data-i="2"><div class="bar"></div><div class="lb">Associations</div></div>
          <div class="ct-step" data-i="3"><div class="bar"></div><div class="lb">Review</div></div>
        </div>
      </div>

      <div class="ct-wiz-b">
        <!-- STEP 0 — identity -->
        <div class="ct-pane show" data-pane="0">
          <div class="ct-fgrid">
            <div class="ct-f">
              <label>Salutation</label>
              <select><option>Mr</option><option>Ms</option><option>Mrs</option><option>Dr</option><option>—</option></select>
            </div>
            <div class="ct-f">
              <label>Gender</label>
              <select><option>—</option><option>Male</option><option>Female</option><option>Other</option></select>
            </div>
            <div class="ct-f">
              <label>First name <span class="req">*</span></label>
              <input placeholder="Ramesh" />
            </div>
            <div class="ct-f">
              <label>Last name</label>
              <input placeholder="Iyer" />
            </div>
            <div class="ct-f">
              <label>Designation</label>
              <input placeholder="IT Manager" />
            </div>
            <div class="ct-f">
              <label>Department</label>
              <input placeholder="Information Technology" />
            </div>
            <div class="ct-f full">
              <label>Company name</label>
              <input placeholder="Cyient Ltd" />
            </div>
          </div>
        </div>

        <!-- STEP 1 — contact methods -->
        <div class="ct-pane" data-pane="1">
          <div class="ct-grouplab">Email addresses</div>
          <div class="ct-rep" id="emailRep">
            <div class="ct-repItem">
              <input placeholder="email@company.com" style="flex:1" />
              <label class="pcheck"><input type="radio" name="pmail" checked /> Primary</label>
              <i class="ti ti-x rm"></i>
            </div>
          </div>
          <button class="ct-add" data-add="email"><i class="ti ti-plus"></i> Add email</button>

          <div class="ct-grouplab mt">Phone numbers</div>
          <div class="ct-rep" id="phoneRep">
            <div class="ct-repItem">
              <select class="pre"><option>Mobile</option><option>Landline</option><option>WhatsApp</option></select>
              <input placeholder="+91 98480 12345" />
              <label class="pcheck"><input type="checkbox" /> Primary mobile</label>
              <i class="ti ti-x rm"></i>
            </div>
          </div>
          <button class="ct-add" data-add="phone"><i class="ti ti-plus"></i> Add phone</button>
        </div>

        <!-- STEP 2 — associations -->
        <div class="ct-pane" data-pane="2">
          <div class="ct-grouplab">Link to documents</div>
          <p style="font-size:12.5px;color:var(--mut);margin:-6px 0 12px">
            Contacts attach to records like Customer or Supplier through dynamic links — add as many as apply.
          </p>
          <div class="ct-rep" id="linkRep">
            <div class="ct-repItem">
              <select class="pre" style="width:128px"><option>Customer</option><option>Supplier</option><option>Lead</option><option>Sales Partner</option></select>
              <input placeholder="Search record name…" />
              <i class="ti ti-x rm"></i>
            </div>
          </div>
          <button class="ct-add" data-add="link"><i class="ti ti-plus"></i> Add link</button>

          <div class="ct-grouplab mt">Address</div>
          <div class="ct-f full">
            <label>Linked address</label>
            <select><option>— No address —</option><option>Cyient — HQ (Billing)</option><option>Cyient — Bengaluru DC (Shipping)</option><option>+ Create new address…</option></select>
          </div>

          <div class="ct-grouplab mt">Roles</div>
          <div class="ct-flags">
            <label class="ct-flag">
              <input type="checkbox" />
              <div><div class="t">Primary contact</div><div class="d">The main person for the linked account</div></div>
            </label>
            <label class="ct-flag">
              <input type="checkbox" />
              <div><div class="t">Billing contact</div><div class="d">Receives invoices and billing communication</div></div>
            </label>
          </div>
        </div>

        <!-- STEP 3 — review -->
        <div class="ct-pane" data-pane="3">
          <div style="display:flex;align-items:center;gap:14px;margin-bottom:18px">
            <div class="ct-av" style="width:52px;height:52px;font-size:18px">RI</div>
            <div>
              <div style="font:800 18px 'Syne'">Ramesh Iyer</div>
              <div style="font-size:13px;color:var(--mut);margin-top:3px">IT Manager · Cyient Ltd</div>
            </div>
          </div>
          <div class="ct-rev">
            <div class="rrow"><span class="k">Primary email</span><span class="v">ramesh.iyer@cyient.com</span></div>
            <div class="rrow"><span class="k">Primary mobile</span><span class="v">+91 98480 12345</span></div>
            <div class="rrow"><span class="k">Linked to</span><span class="v">Customer · Cyient Ltd</span></div>
            <div class="rrow"><span class="k">Address</span><span class="v">Cyient — HQ (Billing)</span></div>
            <div class="rrow"><span class="k">Roles</span><span class="v">Primary contact</span></div>
          </div>
        </div>
      </div>

      <div class="ct-wiz-f">
        <span class="st" id="wizStat">Step 1 of 4</span>
        <div style="display:flex;gap:8px">
          <button class="ct-btn" id="wizBack" style="display:none"><i class="ti ti-arrow-left"></i> Back</button>
          <button class="ct-btn pri" id="wizNext">Continue <i class="ti ti-arrow-right"></i></button>
        </div>
      </div>
    </div>
  </div>

</div>

<script>
(function(){
  var root = document.querySelector('.ct-wrap');

  /* ---------- view routing ---------- */
  function showView(id){
    root.querySelectorAll('.view').forEach(function(v){ v.classList.toggle('show', v.id==='v-'+id); });
    root.querySelectorAll('.ct-switch button').forEach(function(b){
      b.classList.toggle('on', b.getAttribute('data-go')===id);
    });
    window.scrollTo({top:0,behavior:'smooth'});
  }
  function openWiz(){ document.getElementById('wiz').classList.add('show'); goStep(0); }
  function closeWiz(){ document.getElementById('wiz').classList.remove('show'); }

  root.addEventListener('click', function(e){
    var t = e.target.closest('[data-go]');
    if(!t) return;
    var g = t.getAttribute('data-go');
    if(g==='wiz-open') return openWiz();
    if(g==='wiz-close') return closeWiz();
    showView(g);
  });
  document.getElementById('wiz').addEventListener('click', function(e){
    if(e.target.id==='wiz') closeWiz();          // click backdrop
  });

  /* ---------- wizard stepper ---------- */
  var step = 0, MAX = 3;
  var steps = document.querySelectorAll('#steps .ct-step');
  var panes = document.querySelectorAll('.ct-pane');
  var nextB = document.getElementById('wizNext');
  var backB = document.getElementById('wizBack');
  var stat  = document.getElementById('wizStat');

  function goStep(n){
    step = Math.max(0, Math.min(MAX, n));
    steps.forEach(function(s,i){
      s.classList.toggle('active', i===step);
      s.classList.toggle('done', i<step);
    });
    panes.forEach(function(p,i){ p.classList.toggle('show', i===step); });
    backB.style.display = step===0 ? 'none' : '';
    nextB.innerHTML = step===MAX ? '<i class="ti ti-check"></i> Create contact'
                                 : 'Continue <i class="ti ti-arrow-right"></i>';
    stat.textContent = 'Step '+(step+1)+' of '+(MAX+1);
  }
  nextB.addEventListener('click', function(){
    if(step===MAX){ closeWiz(); showView('detail'); return; }   // "save"
    goStep(step+1);
  });
  backB.addEventListener('click', function(){ goStep(step-1); });
  steps.forEach(function(s){ s.addEventListener('click', function(){ goStep(+s.getAttribute('data-i')); }); });

  /* ---------- repeatable rows ---------- */
  var templates = {
    email: '<div class="ct-repItem"><input placeholder="email@company.com" style="flex:1" /><label class="pcheck"><input type="radio" name="pmail" /> Primary</label><i class="ti ti-x rm"></i></div>',
    phone: '<div class="ct-repItem"><select class="pre"><option>Mobile</option><option>Landline</option><option>WhatsApp</option></select><input placeholder="+91 ..." /><label class="pcheck"><input type="checkbox" /> Primary mobile</label><i class="ti ti-x rm"></i></div>',
    link:  '<div class="ct-repItem"><select class="pre" style="width:128px"><option>Customer</option><option>Supplier</option><option>Lead</option><option>Sales Partner</option></select><input placeholder="Search record name…" /><i class="ti ti-x rm"></i></div>'
  };
  var containers = { email:'emailRep', phone:'phoneRep', link:'linkRep' };

  document.querySelectorAll('.ct-add').forEach(function(btn){
    btn.addEventListener('click', function(){
      var key = btn.getAttribute('data-add');
      var box = document.getElementById(containers[key]);
      box.insertAdjacentHTML('beforeend', templates[key]);
    });
  });
  // delegated remove
  document.getElementById('wiz').addEventListener('click', function(e){
    var rm = e.target.closest('.rm');
    if(!rm) return;
    var box = rm.closest('.ct-rep');
    if(box && box.querySelectorAll('.ct-repItem').length>1) rm.closest('.ct-repItem').remove();
  });

  /* ---------- chips ---------- */
  root.querySelectorAll('.ct-chiprow .ct-chip').forEach(function(c){
    c.addEventListener('click', function(){
      c.parentNode.querySelectorAll('.ct-chip').forEach(function(x){x.classList.remove('on')});
      c.classList.add('on');
    });
  });
})();
</script>
</body>
</html>