<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Addresses — Model B (Split View)</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@2.47.0/tabler-icons.min.css" />
<link href="https://fonts.googleapis.com/css2?family=Syne:wght@500;600;700;800&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&display=swap" rel="stylesheet" />
<style>
/* ============================================================
   ADDRESS — MODEL B (master-detail split)
   prefix: adr-   |  Syne + DM Sans  |  indigo #3b7ef8/#2f4de0
   mirrors contact-management Model B (cx-) structure
   ============================================================ */
.adr-wrap *{box-sizing:border-box;margin:0;padding:0}
.adr-wrap{
  --ind:#3b7ef8; --ind-d:#2f4de0; --ind-w:#eef3ff;
  --ink:#171a23; --mut:#6b7180; --mut2:#9aa0ad;
  --line:#e7e9ee; --line2:#f0f1f4; --bg:#eef0f4; --rail:#f7f8fb; --card:#fff;
  --ok:#16a34a; --rose:#e5484d; --amber:#d97706;
  --sh:0 1px 2px rgba(16,24,40,.04),0 1px 3px rgba(16,24,40,.05);
  --sh-md:0 8px 30px rgba(16,24,40,.14);
  font-family:'DM Sans',system-ui,sans-serif;color:var(--ink);background:var(--bg);
  height:100vh;overflow:hidden;-webkit-font-smoothing:antialiased
}
.adr-num,.adr-h{font-family:'Syne',sans-serif}

/* ---- frame ---- */
.adr-app{display:flex;flex-direction:column;height:100vh}
.adr-top{
  display:flex;align-items:center;gap:14px;height:56px;padding:0 18px;
  background:#fff;border-bottom:1px solid var(--line);flex:none
}
.adr-brand{display:flex;align-items:center;gap:9px;font:800 16px 'Syne';letter-spacing:-.3px}
.adr-brand i{display:grid;place-items:center;width:28px;height:28px;border-radius:8px;background:linear-gradient(135deg,var(--ind),var(--ind-d));color:#fff;font-size:16px}
.adr-top .grow{flex:1}
.adr-btn{
  font:600 13px 'DM Sans';display:inline-flex;align-items:center;gap:7px;cursor:pointer;
  padding:9px 15px;border-radius:9px;border:1px solid var(--line);background:#fff;color:var(--ink);transition:.15s
}
.adr-btn:hover{border-color:#d3d6df;background:#fafbfc}
.adr-btn.pri{background:var(--ind);border-color:var(--ind);color:#fff}
.adr-btn.pri:hover{background:var(--ind-d);border-color:var(--ind-d)}
.adr-btn.ghost{border-color:transparent;background:transparent;color:var(--mut)}
.adr-btn.ghost:hover{background:var(--line2);color:var(--ink)}
.adr-btn i{font-size:16px}

.adr-body{flex:1;display:flex;min-height:0}

/* ---- left rail: grouped list ---- */
.adr-rail{width:340px;flex:none;background:var(--rail);border-right:1px solid var(--line);display:flex;flex-direction:column;min-height:0}
.adr-rail-head{padding:14px 16px 10px;flex:none}
.adr-search{position:relative}
.adr-search input{
  width:100%;padding:9px 12px 9px 34px;border:1px solid var(--line);border-radius:9px;
  font:500 13px 'DM Sans';background:#fff;color:var(--ink)
}
.adr-search input:focus{outline:none;border-color:var(--ind);box-shadow:0 0 0 3px var(--ind-w)}
.adr-search i{position:absolute;left:11px;top:50%;transform:translateY(-50%);color:var(--mut2);font-size:15px}
.adr-filters{display:flex;gap:6px;margin-top:9px;flex-wrap:wrap}
.adr-chip{
  font:600 11.5px 'DM Sans';padding:5px 10px;border-radius:100px;border:1px solid var(--line);
  background:#fff;color:var(--mut);cursor:pointer;transition:.15s
}
.adr-chip.active{background:var(--ind);border-color:var(--ind);color:#fff}
.adr-chip:hover:not(.active){border-color:#d3d6df}

.adr-groups{flex:1;overflow-y:auto;padding:4px 8px 16px}
.adr-group-label{
  font:700 10.5px 'DM Sans';text-transform:uppercase;letter-spacing:.06em;color:var(--mut2);
  padding:14px 8px 6px
}
.adr-row{
  display:flex;align-items:flex-start;gap:10px;padding:10px 8px;border-radius:10px;cursor:pointer;transition:.12s
}
.adr-row:hover{background:#fff}
.adr-row.active{background:#fff;box-shadow:var(--sh);border:1px solid var(--line)}
.adr-avatar{
  width:34px;height:34px;border-radius:9px;flex:none;display:grid;place-items:center;
  font:700 13px 'Syne';color:#fff;background:linear-gradient(135deg,var(--ind),var(--ind-d))
}
.adr-row-main{min-width:0;flex:1}
.adr-row-title{font:600 13px 'DM Sans';color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:6px}
.adr-row-sub{font:500 11.5px 'DM Sans';color:var(--mut);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.adr-badge{font:700 9.5px 'DM Sans';padding:2px 6px;border-radius:5px;text-transform:uppercase;letter-spacing:.03em;flex:none}
.adr-badge.primary{background:var(--ind-w);color:var(--ind-d)}
.adr-badge.disabled{background:#fbeaea;color:var(--rose)}

/* ---- right detail panel ---- */
.adr-detail{flex:1;overflow-y:auto;min-width:0}
.adr-cover{
  height:112px;background:
    radial-gradient(600px 200px at 10% -20%, rgba(59,126,248,.25), transparent),
    linear-gradient(120deg,#1c2333,#232b40 55%,#2b3350);
  position:relative;flex:none
}
.adr-cover-actions{position:absolute;top:14px;right:16px;display:flex;gap:8px}
.adr-cover-actions .adr-btn{background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.2);color:#fff;backdrop-filter:blur(4px)}
.adr-cover-actions .adr-btn:hover{background:rgba(255,255,255,.22)}

.adr-identity{padding:0 28px;margin-top:-40px;position:relative;display:flex;gap:16px;align-items:flex-end}
.adr-identity-avatar{
  width:76px;height:76px;border-radius:16px;border:4px solid #fff;flex:none;display:grid;place-items:center;
  font:700 26px 'Syne';color:#fff;background:linear-gradient(135deg,var(--ind),var(--ind-d));box-shadow:var(--sh-md)
}
.adr-identity-info{padding-bottom:6px;min-width:0}
.adr-identity-title{font:700 20px 'Syne';display:flex;align-items:center;gap:8px}
.adr-identity-sub{font:500 13px 'DM Sans';color:var(--mut);margin-top:3px;display:flex;align-items:center;gap:6px}

.adr-quick{display:flex;gap:10px;padding:18px 28px 4px}
.adr-qtile{
  flex:1;background:#fff;border:1px solid var(--line);border-radius:12px;padding:12px 14px;
  display:flex;align-items:center;gap:10px;cursor:pointer;transition:.15s
}
.adr-qtile:hover{border-color:var(--ind);box-shadow:var(--sh)}
.adr-qtile i{font-size:18px;color:var(--ind)}
.adr-qtile-label{font:600 11.5px 'DM Sans';color:var(--mut)}
.adr-qtile-val{font:700 13px 'DM Sans';margin-top:1px}

.adr-tabs{display:flex;gap:4px;padding:18px 28px 0;border-bottom:1px solid var(--line)}
.adr-tab{
  font:600 13px 'DM Sans';padding:10px 14px;color:var(--mut);cursor:pointer;
  border-bottom:2px solid transparent;margin-bottom:-1px;transition:.12s
}
.adr-tab.active{color:var(--ind-d);border-color:var(--ind)}
.adr-tab:hover:not(.active){color:var(--ink)}

.adr-panel{padding:22px 28px 40px;display:none}
.adr-panel.active{display:block}

.adr-card{background:#fff;border:1px solid var(--line);border-radius:14px;padding:18px 20px;margin-bottom:16px}
.adr-card-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}
.adr-card-title{font:700 13px 'DM Sans'}
.adr-edit-link{font:600 12px 'DM Sans';color:var(--ind);cursor:pointer;display:flex;align-items:center;gap:5px}

.adr-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px 24px}
.adr-field-label{font:600 10.5px 'DM Sans';text-transform:uppercase;letter-spacing:.05em;color:var(--mut2);margin-bottom:5px}
.adr-field-val{font:500 14px 'DM Sans';color:var(--ink)}
.adr-field-val.muted{color:var(--mut2);font-style:italic}
.adr-field.full{grid-column:1/-1}

.adr-flag-row{display:flex;gap:18px;margin-top:2px}
.adr-flag{display:flex;align-items:center;gap:7px;font:600 12.5px 'DM Sans'}
.adr-dot{width:8px;height:8px;border-radius:50%;background:var(--line)}
.adr-flag.on .adr-dot{background:var(--ok)}
.adr-flag.on{color:var(--ink)}
.adr-flag:not(.on){color:var(--mut2)}

.adr-linked-item{
  display:flex;align-items:center;gap:12px;padding:12px 4px;border-bottom:1px solid var(--line2)
}
.adr-linked-item:last-child{border-bottom:none}
.adr-linked-icon{width:32px;height:32px;border-radius:8px;background:var(--ind-w);color:var(--ind-d);display:grid;place-items:center;font-size:15px;flex:none}
.adr-linked-main{flex:1;min-width:0}
.adr-linked-title{font:600 13px 'DM Sans'}
.adr-linked-sub{font:500 11.5px 'DM Sans';color:var(--mut)}
.adr-linked-type{font:700 10px 'DM Sans';color:var(--mut2);text-transform:uppercase;letter-spacing:.04em}

.adr-empty{padding:40px 0;text-align:center;color:var(--mut2)}
.adr-empty i{font-size:30px;display:block;margin-bottom:10px}
.adr-empty p{font:600 13px 'DM Sans'}

/* ---- slide-over drawer: new address ---- */
.adr-scrim{position:fixed;inset:0;background:rgba(15,18,28,.45);opacity:0;pointer-events:none;transition:.2s;z-index:40}
.adr-scrim.show{opacity:1;pointer-events:auto}
.adr-drawer{
  position:fixed;top:0;right:0;bottom:0;width:460px;background:#fff;box-shadow:var(--sh-md);
  transform:translateX(100%);transition:.25s cubic-bezier(.2,.8,.2,1);z-index:41;
  display:flex;flex-direction:column
}
.adr-drawer.show{transform:translateX(0)}
.adr-drawer-head{
  display:flex;align-items:center;justify-content:space-between;padding:18px 22px;border-bottom:1px solid var(--line);flex:none
}
.adr-drawer-head h3{font:700 16px 'Syne'}
.adr-drawer-close{cursor:pointer;color:var(--mut);font-size:18px;width:30px;height:30px;border-radius:8px;display:grid;place-items:center}
.adr-drawer-close:hover{background:var(--line2);color:var(--ink)}
.adr-drawer-body{flex:1;overflow-y:auto;padding:20px 22px}
.adr-drawer-foot{padding:16px 22px;border-top:1px solid var(--line);display:flex;gap:10px;justify-content:flex-end;flex:none}

.adr-section-label{font:700 11px 'DM Sans';text-transform:uppercase;letter-spacing:.05em;color:var(--mut2);margin:20px 0 10px}
.adr-section-label:first-child{margin-top:0}
.adr-form-row{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px}
.adr-form-row.single{grid-template-columns:1fr}
.adr-form-field label{font:600 12px 'DM Sans';color:var(--mut);display:block;margin-bottom:5px}
.adr-form-field input,.adr-form-field select,.adr-form-field textarea{
  width:100%;padding:9px 11px;border:1px solid var(--line);border-radius:8px;font:500 13px 'DM Sans';color:var(--ink);background:#fff
}
.adr-form-field textarea{resize:vertical;min-height:56px}
.adr-form-field input:focus,.adr-form-field select:focus,.adr-form-field textarea:focus{outline:none;border-color:var(--ind);box-shadow:0 0 0 3px var(--ind-w)}

.adr-toggle-row{display:flex;align-items:center;justify-content:space-between;padding:11px 0;border-bottom:1px solid var(--line2)}
.adr-toggle-row:last-child{border-bottom:none}
.adr-toggle-label{font:600 13px 'DM Sans'}
.adr-toggle-desc{font:500 11.5px 'DM Sans';color:var(--mut);margin-top:1px}
.adr-switch{width:38px;height:22px;border-radius:100px;background:var(--line);position:relative;cursor:pointer;flex:none;transition:.15s}
.adr-switch::after{content:'';position:absolute;width:18px;height:18px;border-radius:50%;background:#fff;top:2px;left:2px;box-shadow:var(--sh);transition:.15s}
.adr-switch.on{background:var(--ind)}
.adr-switch.on::after{left:18px}

.adr-link-repeat{border:1px solid var(--line);border-radius:10px;padding:12px;margin-bottom:10px;position:relative}
.adr-link-repeat .adr-remove{position:absolute;top:10px;right:10px;color:var(--mut2);cursor:pointer;font-size:15px}
.adr-link-repeat .adr-remove:hover{color:var(--rose)}
.adr-add-link{
  font:600 12.5px 'DM Sans';color:var(--ind);cursor:pointer;display:flex;align-items:center;gap:6px;
  padding:9px 0
}
</style>
</head>
<body>
<div class="adr-wrap">
<div class="adr-app">

  <!-- top bar -->
  <div class="adr-top">
    <div class="adr-brand"><i class="ti ti-map-pin"></i>Addresses</div>
    <div class="grow"></div>
    <button class="adr-btn ghost"><i class="ti ti-filter"></i>Filters</button>
    <button class="adr-btn pri" onclick="openDrawer()"><i class="ti ti-plus"></i>New Address</button>
  </div>

  <div class="adr-body">

    <!-- left rail -->
    <div class="adr-rail">
      <div class="adr-rail-head">
        <div class="adr-search">
          <i class="ti ti-search"></i>
          <input type="text" placeholder="Search addresses..." />
        </div>
        <div class="adr-filters">
          <div class="adr-chip active">All</div>
          <div class="adr-chip">Billing</div>
          <div class="adr-chip">Shipping</div>
          <div class="adr-chip">Office</div>
          <div class="adr-chip">Primary</div>
        </div>
      </div>

      <div class="adr-groups" id="adr-groups">
        <div class="adr-group-label">Cyient Ltd</div>
        <div class="adr-row active" onclick="selectAddress(this,'cyient-hq')">
          <div class="adr-avatar">CY</div>
          <div class="adr-row-main">
            <div class="adr-row-title">Registered Office <span class="adr-badge primary">Primary</span></div>
            <div class="adr-row-sub">Nanakramguda, Hyderabad, TG</div>
          </div>
        </div>
        <div class="adr-row" onclick="selectAddress(this,'cyient-wh')">
          <div class="adr-avatar">CY</div>
          <div class="adr-row-main">
            <div class="adr-row-title">Warehouse — Shipping</div>
            <div class="adr-row-sub">Gachibowli, Hyderabad, TG</div>
          </div>
        </div>

        <div class="adr-group-label">HDFC Bank</div>
        <div class="adr-row" onclick="selectAddress(this,'hdfc-branch')">
          <div class="adr-avatar">HD</div>
          <div class="adr-row-main">
            <div class="adr-row-title">Branch Office <span class="adr-badge primary">Primary</span></div>
            <div class="adr-row-sub">Banjara Hills, Hyderabad, TG</div>
          </div>
        </div>

        <div class="adr-group-label">Dr. Reddy's Labs</div>
        <div class="adr-row" onclick="selectAddress(this,'drl-plant')">
          <div class="adr-avatar">DR</div>
          <div class="adr-row-main">
            <div class="adr-row-title">Plant — Bachupally</div>
            <div class="adr-row-sub">Bachupally, Hyderabad, TG</div>
          </div>
        </div>
        <div class="adr-row" onclick="selectAddress(this,'drl-old')">
          <div class="adr-avatar">DR</div>
          <div class="adr-row-main">
            <div class="adr-row-title">Old Corporate Office <span class="adr-badge disabled">Disabled</span></div>
            <div class="adr-row-sub">Ameerpet, Hyderabad, TG</div>
          </div>
        </div>
      </div>
    </div>

    <!-- right detail -->
    <div class="adr-detail">
      <div class="adr-cover">
        <div class="adr-cover-actions">
          <button class="adr-btn"><i class="ti ti-pencil"></i>Edit</button>
          <button class="adr-btn"><i class="ti ti-dots"></i></button>
        </div>
      </div>

      <div class="adr-identity">
        <div class="adr-identity-avatar">CY</div>
        <div class="adr-identity-info">
          <div class="adr-identity-title">Registered Office <span class="adr-badge primary">Primary</span></div>
          <div class="adr-identity-sub"><i class="ti ti-building" style="font-size:13px"></i>Cyient Ltd &nbsp;·&nbsp; Billing Address</div>
        </div>
      </div>

      <div class="adr-quick">
        <div class="adr-qtile">
          <i class="ti ti-map-pin"></i>
          <div><div class="adr-qtile-label">City</div><div class="adr-qtile-val">Hyderabad</div></div>
        </div>
        <div class="adr-qtile">
          <i class="ti ti-flag"></i>
          <div><div class="adr-qtile-label">State</div><div class="adr-qtile-val">Telangana</div></div>
        </div>
        <div class="adr-qtile">
          <i class="ti ti-phone"></i>
          <div><div class="adr-qtile-label">Phone</div><div class="adr-qtile-val">040 4855 2000</div></div>
        </div>
        <div class="adr-qtile">
          <i class="ti ti-link"></i>
          <div><div class="adr-qtile-label">Linked to</div><div class="adr-qtile-val">2 records</div></div>
        </div>
      </div>

      <div class="adr-tabs">
        <div class="adr-tab active" onclick="showTab(this,'overview')">Overview</div>
        <div class="adr-tab" onclick="showTab(this,'linked')">Linked Documents</div>
        <div class="adr-tab" onclick="showTab(this,'activity')">Activity</div>
      </div>

      <div class="adr-panel active" id="panel-overview">
        <div class="adr-card">
          <div class="adr-card-head">
            <div class="adr-card-title">Address Details</div>
            <div class="adr-edit-link"><i class="ti ti-pencil"></i>Edit</div>
          </div>
          <div class="adr-grid">
            <div class="adr-field full">
              <div class="adr-field-label">Address Line 1</div>
              <div class="adr-field-val">Plot 11, Software Units Layout</div>
            </div>
            <div class="adr-field full">
              <div class="adr-field-label">Address Line 2</div>
              <div class="adr-field-val">Nanakramguda</div>
            </div>
            <div class="adr-field">
              <div class="adr-field-label">City</div>
              <div class="adr-field-val">Hyderabad</div>
            </div>
            <div class="adr-field">
              <div class="adr-field-label">State</div>
              <div class="adr-field-val">Telangana</div>
            </div>
            <div class="adr-field">
              <div class="adr-field-label">Country</div>
              <div class="adr-field-val">India</div>
            </div>
            <div class="adr-field">
              <div class="adr-field-label">Pincode</div>
              <div class="adr-field-val">500032</div>
            </div>
            <div class="adr-field">
              <div class="adr-field-label">Phone</div>
              <div class="adr-field-val">040 4855 2000</div>
            </div>
            <div class="adr-field">
              <div class="adr-field-label">Email</div>
              <div class="adr-field-val">info@cyient.com</div>
            </div>
          </div>
        </div>

        <div class="adr-card">
          <div class="adr-card-head"><div class="adr-card-title">Flags</div></div>
          <div class="adr-flag-row">
            <div class="adr-flag on"><span class="adr-dot"></span>Primary Address</div>
            <div class="adr-flag"><span class="adr-dot"></span>Shipping Address</div>
            <div class="adr-flag"><span class="adr-dot"></span>Disabled</div>
          </div>
        </div>
      </div>

      <div class="adr-panel" id="panel-linked">
        <div class="adr-card">
          <div class="adr-card-head"><div class="adr-card-title">Linked via Dynamic Link</div></div>
          <div class="adr-linked-item">
            <div class="adr-linked-icon"><i class="ti ti-building"></i></div>
            <div class="adr-linked-main">
              <div class="adr-linked-title">Cyient Ltd</div>
              <div class="adr-linked-sub">Customer</div>
            </div>
            <div class="adr-linked-type">Customer</div>
          </div>
          <div class="adr-linked-item">
            <div class="adr-linked-icon"><i class="ti ti-user"></i></div>
            <div class="adr-linked-main">
              <div class="adr-linked-title">Rajesh Menon</div>
              <div class="adr-linked-sub">Primary Contact</div>
            </div>
            <div class="adr-linked-type">Contact</div>
          </div>
        </div>
      </div>

      <div class="adr-panel" id="panel-activity">
        <div class="adr-empty">
          <i class="ti ti-history"></i>
          <p>No activity recorded yet</p>
        </div>
      </div>

    </div>
  </div>
</div>

<!-- slide-over: new address -->
<div class="adr-scrim" id="adr-scrim" onclick="closeDrawer()"></div>
<div class="adr-drawer" id="adr-drawer">
  <div class="adr-drawer-head">
    <h3>New Address</h3>
    <div class="adr-drawer-close" onclick="closeDrawer()"><i class="ti ti-x"></i></div>
  </div>
  <div class="adr-drawer-body">

    <div class="adr-section-label">Identity</div>
    <div class="adr-form-row single">
      <div class="adr-form-field">
        <label>Address Title</label>
        <input type="text" placeholder="e.g. Registered Office" />
      </div>
    </div>
    <div class="adr-form-row">
      <div class="adr-form-field">
        <label>Address Type</label>
        <select>
          <option>Billing</option>
          <option>Shipping</option>
          <option>Office</option>
          <option>Personal</option>
          <option>Plant</option>
          <option>Postal</option>
          <option>Warehouse</option>
          <option>Current</option>
          <option>Permanent</option>
          <option>Other</option>
        </select>
      </div>
      <div class="adr-form-field">
        <label>Country</label>
        <select>
          <option>India</option>
          <option>United States</option>
          <option>United Kingdom</option>
        </select>
      </div>
    </div>

    <div class="adr-section-label">Address</div>
    <div class="adr-form-row single">
      <div class="adr-form-field">
        <label>Address Line 1</label>
        <input type="text" placeholder="Building, street" />
      </div>
    </div>
    <div class="adr-form-row single">
      <div class="adr-form-field">
        <label>Address Line 2</label>
        <input type="text" placeholder="Area, landmark" />
      </div>
    </div>
    <div class="adr-form-row">
      <div class="adr-form-field">
        <label>City</label>
        <input type="text" placeholder="City" />
      </div>
      <div class="adr-form-field">
        <label>State</label>
        <input type="text" placeholder="State" />
      </div>
    </div>
    <div class="adr-form-row">
      <div class="adr-form-field">
        <label>Pincode</label>
        <input type="text" placeholder="500032" />
      </div>
      <div class="adr-form-field">
        <label>County / District</label>
        <input type="text" placeholder="Optional" />
      </div>
    </div>

    <div class="adr-section-label">Contact Info</div>
    <div class="adr-form-row">
      <div class="adr-form-field">
        <label>Phone</label>
        <input type="text" placeholder="040 4855 2000" />
      </div>
      <div class="adr-form-field">
        <label>Fax</label>
        <input type="text" placeholder="Optional" />
      </div>
    </div>
    <div class="adr-form-row single">
      <div class="adr-form-field">
        <label>Email</label>
        <input type="email" placeholder="name@company.com" />
      </div>
    </div>

    <div class="adr-section-label">Flags</div>
    <div class="adr-toggle-row">
      <div>
        <div class="adr-toggle-label">Primary Address</div>
        <div class="adr-toggle-desc">Use as the default address for linked records</div>
      </div>
      <div class="adr-switch" onclick="this.classList.toggle('on')"></div>
    </div>
    <div class="adr-toggle-row">
      <div>
        <div class="adr-toggle-label">Shipping Address</div>
        <div class="adr-toggle-desc">Use for shipment and delivery</div>
      </div>
      <div class="adr-switch" onclick="this.classList.toggle('on')"></div>
    </div>
    <div class="adr-toggle-row">
      <div>
        <div class="adr-toggle-label">Disabled</div>
        <div class="adr-toggle-desc">Hide from selection lists</div>
      </div>
      <div class="adr-switch" onclick="this.classList.toggle('on')"></div>
    </div>

    <div class="adr-section-label">Linked To (Dynamic Link)</div>
    <div id="adr-link-rows">
      <div class="adr-link-repeat">
        <div class="adr-remove" onclick="this.closest('.adr-link-repeat').remove()"><i class="ti ti-x"></i></div>
        <div class="adr-form-row">
          <div class="adr-form-field">
            <label>Link Doctype</label>
            <select>
              <option>Customer</option>
              <option>Supplier</option>
              <option>Contact</option>
              <option>Lead</option>
            </select>
          </div>
          <div class="adr-form-field">
            <label>Link Name</label>
            <input type="text" placeholder="Search..." />
          </div>
        </div>
      </div>
    </div>
    <div class="adr-add-link" onclick="addLinkRow()"><i class="ti ti-plus"></i>Add another link</div>

  </div>
  <div class="adr-drawer-foot">
    <button class="adr-btn" onclick="closeDrawer()">Cancel</button>
    <button class="adr-btn pri" onclick="closeDrawer()">Save Address</button>
  </div>
</div>

</div>

<script>
function selectAddress(el, id){
  document.querySelectorAll('.adr-row').forEach(r=>r.classList.remove('active'));
  el.classList.add('active');
  // in the real port: fetch Address doc by id and repaint the detail panel
}

function showTab(el, name){
  document.querySelectorAll('.adr-tab').forEach(t=>t.classList.remove('active'));
  document.querySelectorAll('.adr-panel').forEach(p=>p.classList.remove('active'));
  el.classList.add('active');
  document.getElementById('panel-'+name).classList.add('active');
}

function openDrawer(){
  document.getElementById('adr-scrim').classList.add('show');
  document.getElementById('adr-drawer').classList.add('show');
}
function closeDrawer(){
  document.getElementById('adr-scrim').classList.remove('show');
  document.getElementById('adr-drawer').classList.remove('show');
}

function addLinkRow(){
  const wrap = document.getElementById('adr-link-rows');
  const row = document.createElement('div');
  row.className = 'adr-link-repeat';
  row.innerHTML = `
    <div class="adr-remove" onclick="this.closest('.adr-link-repeat').remove()"><i class="ti ti-x"></i></div>
    <div class="adr-form-row">
      <div class="adr-form-field">
        <label>Link Doctype</label>
        <select>
          <option>Customer</option>
          <option>Supplier</option>
          <option>Contact</option>
          <option>Lead</option>
        </select>
      </div>
      <div class="adr-form-field">
        <label>Link Name</label>
        <input type="text" placeholder="Search..." />
      </div>
    </div>`;
  wrap.appendChild(row);
}
</script>
</body>
</html>