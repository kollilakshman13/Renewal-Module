[data-route^="customer-list"] .sticky-top,
[data-route^="customer-list"] .page-head,
[data-route^="customer-list"] .body-sidebar-container {
  display: none !important;
}

[data-route^="customer-list"] .layout-main,
[data-route^="customer-list"] .layout-main-section-wrapper,
[data-route^="customer-list"] .container,
[data-route^="customer-list"] .container-fluid,
[data-route^="customer-list"] .container-lg,
[data-route^="customer-list"] .container-md,
[data-route^="customer-list"] .container-sm,
[data-route^="customer-list"] .container-xl,
[data-route^="customer-list"] .container-xxl {
  max-width: 100% !important;
  padding: 0 !important;
}

/* ============================================================
   CUSTOMER UI · scoped under .cust-root · prefix: cust-
   Portable into the Frappe page (#support-page-content).
   Only the MOCK data block gets swapped for frappe.call().
   ============================================================ */
.cust-root {
  --cust-bg: #f4f6fb;
  --cust-surface: #fff;
  --cust-surface-2: #fafbfe;
  --cust-ink: #15162b;
  --cust-ink-soft: #5b607c;
  --cust-ink-faint: #9297b4;
  --cust-line: #e7e9f3;
  --cust-line-soft: #f0f2f9;
  --cust-primary: #2f4de0;
  --cust-primary-ink: #2138b8;
  --cust-primary-soft: #eef1fe;
  --cust-good: #17a673;
  --cust-good-soft: #e6f6ef;
  --cust-warn: #d8941f;
  --cust-warn-soft: #fbf1dd;
  --cust-danger: #e0482f;
  --cust-danger-soft: #fce9e5;
  --cust-shadow: 0 1px 2px rgba(21, 22, 43, .04), 0 8px 24px rgba(21, 22, 43, .06);
  --cust-shadow-lg: 0 12px 48px rgba(21, 22, 43, .16);
  --cust-r: 14px;
  --cust-r-sm: 10px;
  font-family: "DM Sans", system-ui, sans-serif;
  color: var(--cust-ink);
  -webkit-font-smoothing: antialiased;
  line-height: 1.45;
}

.cust-root * {
  box-sizing: border-box;
}

.cust-root button {
  font-family: inherit;
  cursor: pointer;
}

.cust-num {
  font-variant-numeric: tabular-nums;
}

.cust-wrap {
  /* max-width: 1180px; */
  margin: 0 auto;
  /* padding: 22px 24px 80px; */
}

/* top bar */
.cust-bar {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 22px;
}

.cust-bar h1 {
  font-weight: 800;
  font-size: 24px;
  letter-spacing: -.02em;
  margin: 0;
  line-height: 1;
}

.cust-count {
  font-size: 13px;
  color: var(--cust-ink-faint);
  font-weight: 500;
  background: var(--cust-surface);
  border: 1px solid var(--cust-line);
  padding: 3px 9px;
  border-radius: 20px;
}

.cust-bar-spacer {
  flex: 1;
}

.cust-search {
  position: relative;
  width: 280px;
}

.cust-search i {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--cust-ink-faint);
  font-size: 17px;
}

.cust-search input {
  width: 100%;
  height: 40px;
  border: 1px solid var(--cust-line);
  border-radius: var(--cust-r-sm);
  background: var(--cust-surface);
  padding: 0 12px 0 36px;
  font-size: 14px;
  color: var(--cust-ink);
  outline: none;
  transition: border-color .15s, box-shadow .15s;
}

.cust-search input:focus {
  border-color: var(--cust-primary);
  box-shadow: 0 0 0 3px var(--cust-primary-soft);
}

.cust-btn {
  height: 40px;
  border: none;
  border-radius: var(--cust-r-sm);
  padding: 0 16px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 14px;
  font-weight: 600;
  background: var(--cust-primary);
  color: #fff;
  transition: background .15s, transform .05s;
}

.cust-btn:hover {
  background: var(--cust-primary-ink);
}

.cust-btn:active {
  transform: translateY(1px);
}

.cust-btn i {
  font-size: 18px;
}

.cust-btn-ghost {
  background: var(--cust-surface);
  color: var(--cust-ink);
  border: 1px solid var(--cust-line);
}

.cust-btn-ghost:hover {
  background: var(--cust-surface-2);
}

/* segments */
.cust-segs {
  display: flex;
  gap: 6px;
  margin-bottom: 20px;
  flex-wrap: wrap;
}

.cust-seg {
  border: 1px solid var(--cust-line);
  background: var(--cust-surface);
  border-radius: 20px;
  height: 32px;
  padding: 0 14px;
  font-size: 13px;
  font-weight: 600;
  color: var(--cust-ink-soft);
  display: inline-flex;
  align-items: center;
  gap: 7px;
  transition: all .15s;
}

.cust-seg .cust-seg-n {
  color: var(--cust-ink-faint);
  font-weight: 500;
}

.cust-seg:hover {
  border-color: var(--cust-primary);
  color: var(--cust-primary);
}

.cust-seg.is-on {
  background: var(--cust-ink);
  border-color: var(--cust-ink);
  color: #fff;
}

.cust-seg.is-on .cust-seg-n {
  color: rgba(255, 255, 255, .6);
}

/* list table */
.cust-mono {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 14px;
  color: #fff;
}

.cust-list-wrap {
  background: var(--cust-surface);
  border: 1px solid var(--cust-line);
  border-radius: var(--cust-r);
  overflow: hidden;
}

.cust-list {
  width: 100%;
  border-collapse: collapse;
  font-size: 13.5px;
}

.cust-list thead th {
  text-align: left;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: .05em;
  font-weight: 600;
  color: var(--cust-ink-faint);
  padding: 13px 16px;
  background: var(--cust-surface-2);
  border-bottom: 1px solid var(--cust-line);
}

.cust-list thead th.r {
  text-align: right;
}

.cust-list tbody tr {
  cursor: pointer;
  transition: background .12s;
}

.cust-list tbody tr:hover {
  background: var(--cust-surface-2);
}

.cust-list tbody td {
  padding: 12px 16px;
  border-bottom: 1px solid var(--cust-line-soft);
  vertical-align: middle;
}

.cust-list tbody tr:last-child td {
  border-bottom: none;
}

.cust-list .who {
  display: flex;
  align-items: center;
  gap: 11px;
}

.cust-list .who .nm {
  font-weight: 700;
  font-size: 14px;
  letter-spacing: -.01em;
}

.cust-list .who .id {
  font-size: 11.5px;
  color: var(--cust-ink-faint);
}

.cust-list .tcell {
  color: var(--cust-ink-soft);
}

.cust-list .r {
  text-align: right;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}

.cust-list .r.warn {
  color: var(--cust-warn);
}

.cust-list .r.due {
  color: var(--cust-danger);
}

.cust-list .r.good {
  color: var(--cust-good);
}

.cust-dot {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 600;
}

.cust-dot i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}

.cust-dot.good {
  color: #0c7a55;
}

.cust-dot.good i {
  background: var(--cust-good);
}

.cust-dot.warn {
  color: #9a6710;
}

.cust-dot.warn i {
  background: var(--cust-warn);
}

.cust-dot.due {
  color: #b3331f;
}

.cust-dot.due i {
  background: var(--cust-danger);
}

/* pagination — opp-list pattern: Show: 20 100 500 2500 + Load More */
.cust-pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 14px;
  flex-wrap: wrap;
  gap: 12px;
}

.cust-ps {
  display: flex;
  align-items: center;
  gap: 6px;
}

.cust-ps-lbl {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--cust-ink-soft);
  margin-right: 2px;
}

.cust-ps-btn {
  height: 30px;
  min-width: 34px;
  padding: 0 10px;
  border: 1px solid var(--cust-line);
  background: var(--cust-surface);
  border-radius: 8px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--cust-ink-soft);
  transition: all .12s;
}

.cust-ps-btn:hover {
  border-color: var(--cust-primary);
  color: var(--cust-primary);
}

.cust-ps-btn.active {
  background: var(--cust-ink);
  border-color: var(--cust-ink);
  color: #fff;
}

.cust-ps-count {
  font-size: 12.5px;
  color: var(--cust-ink-faint);
  margin-left: 10px;
}

.cust-load-more {
  height: 34px;
  padding: 0 18px;
  border: 1px solid var(--cust-line);
  background: var(--cust-surface);
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--cust-ink-soft);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: all .12s;
}

.cust-load-more:hover {
  background: var(--cust-primary-soft);
  border-color: var(--cust-primary);
  color: var(--cust-primary);
}

/* inline editable fields */
.cust-edit {
  height: 34px;
  padding: 0 13px;
  font-size: 13px;
}

.cust-ed {
  border-radius: 5px;
}

.cust-profile-id h2 .cust-ed[data-k="customer_name"]:hover,
.cust-profile-meta .cust-ed[data-k="account_manager"]:hover,
.cust-profile-meta .cust-ed[data-k="customer_type"]:hover,
.cust-profile-meta .cust-ed[data-k="territory"]:hover,
.cust-profile-meta .cust-ed[data-k="gstin"]:hover,
.cust-sum-row .cust-ed[data-k="gstin"]:hover,
.cust-sum-row .cust-ed[data-k="pan"]:hover,
.cust-sum-row .cust-ed[data-k="tax_category"]:hover,
.cust-sum-row .cust-ed[data-k="territory"]:hover {
  cursor: pointer;
  background: var(--cust-primary-soft);
  box-shadow: 0 0 0 3px var(--cust-primary-soft);
  border-radius: 4px;
  transition: background 0.12s, box-shadow 0.12s;
}

.is-editing .cust-ed {
  cursor: text;
  padding: 1px 6px;
  margin: -1px -6px;
  transition: background .12s, box-shadow .12s;
}

.is-editing .cust-ed:hover {
  background: var(--cust-primary-soft);
  box-shadow: inset 0 0 0 1px #dbe2fd;
}

.cust-ed-input {
  font: inherit;
  color: inherit;
  border: 1px solid var(--cust-primary);
  border-radius: 6px;
  padding: 1px 6px;
  outline: none;
  background: #fff;
  box-shadow: 0 0 0 3px var(--cust-primary-soft);
  max-width: 100%;
}

/* detail */
.cust-detail {
  display: none;
}

.cust-detail.is-on {
  display: block;
}

.cust-back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: none;
  border: none;
  color: var(--cust-ink-soft);
  font-size: 14px;
  font-weight: 600;
  padding: 0;
  margin-bottom: 16px;
}

.cust-back:hover {
  color: var(--cust-primary);
}

.cust-back i {
  font-size: 18px;
}

.cust-profile {
  background: var(--cust-surface);
  border: 1px solid var(--cust-line);
  border-radius: var(--cust-r);
  overflow: hidden;
}

.cust-profile-head {
  display: flex;
  gap: 18px;
  padding: 22px 24px;
  align-items: center;
}

.cust-profile-actions {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 10px;
  flex-shrink: 0;
}

.cust-mono-lg {
  width: 64px;
  height: 64px;
  border-radius: 16px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 24px;
  color: #fff;
  margin: auto;
}

.cust-profile-id {
  flex: 1;
  min-width: 0;
}

.cust-profile-id h2 {
  font-weight: 800;
  font-size: 22px;
  letter-spacing: -.02em;
  margin: 0;
}

.cust-profile-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  margin-top: 6px;
}

.cust-profile-meta span {
  font-size: 13px;
  color: var(--cust-ink);
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.cust-profile-meta i {
  font-size: 15px;
}

.cust-profile-meta i.ti-user-star {
  color: #f59e0b;
  /* Amber */
}

.cust-profile-meta i.ti-building {
  color: #4f46e5;
  /* Indigo/Blue */
}

.cust-profile-meta i.ti-map-pin {
  color: #f43f5e;
  /* Rose */
}

.cust-profile-meta i.ti-receipt-tax {
  color: #10b981;
  /* Emerald/Green */
}


.cust-pill {
  font-size: 12px;
  font-weight: 600;
  padding: 4px 11px;
  border-radius: 20px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.cust-pill.good {
  background: var(--cust-good-soft);
  color: #0c7a55;
}

.cust-pill.warn {
  background: var(--cust-warn-soft);
  color: #9a6710;
}

.cust-pill.due {
  background: var(--cust-danger-soft);
  color: #b3331f;
}

.cust-band {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  border-top: 1px solid var(--cust-line);
}

.cust-band-cell {
  padding: 16px 24px;
  border-right: 1px solid var(--cust-line-soft);
}

.cust-band-cell:last-child {
  border-right: none;
}

.cust-band-cell .k {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: .06em;
  font-weight: 600;
  color: var(--cust-ink-faint);
}

.cust-band-cell .v {
  font-weight: 700;
  font-size: 20px;
  margin-top: 3px;
  letter-spacing: -.01em;
}

.cust-band-cell .v small {
  font-size: 12px;
  font-weight: 500;
  color: var(--cust-ink-faint);
  font-family: "DM Sans";
}

.cust-band-cell .v.good {
  color: var(--cust-good);
}

.cust-band-cell .v.warn {
  color: var(--cust-warn);
}

.cust-band-cell .v.due {
  color: var(--cust-danger);
}

.cust-meter {
  height: 5px;
  border-radius: 3px;
  background: var(--cust-line);
  margin-top: 9px;
  overflow: hidden;
}

.cust-meter i {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: var(--cust-primary);
}

.cust-meter i.warn {
  background: var(--cust-warn);
}

.cust-meter i.due {
  background: var(--cust-danger);
}

/* tabs */
.cust-tabs {
  display: flex;
  gap: 0;
  margin: 20px 0 16px;
  border-bottom: 1px solid var(--cust-line);
  overflow-x: auto;
}

.cust-tab {
  background: none;
  border: none;
  padding: 10px 4px;
  margin-right: 22px;
  font-size: 14px;
  font-weight: 600;
  color: var(--cust-ink-faint);
  border-bottom: 2px solid transparent;
  margin-bottom: -1px;
  transition: color .15s;
  white-space: nowrap;
}

.cust-tab:hover {
  color: var(--cust-ink);
}

.cust-tab.is-on {
  color: var(--cust-primary);
  border-bottom-color: var(--cust-primary);
}

.cust-pane {
  display: none;
}

.cust-pane.is-on {
  display: block;
}

.cust-cols {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.cust-block {
  background: var(--cust-surface);
  border: 1px solid var(--cust-line);
  border-radius: var(--cust-r);
  padding: 18px;
}

.cust-block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.cust-block-head h3 {
  font-weight: 700;
  font-size: 14px;
  letter-spacing: .01em;
  margin: 0;
  display: flex;
  align-items: center;
  gap: 7px;
}

.cust-block-head h3 i {
  font-size: 18px;
  color: var(--cust-primary);
}

.cust-add {
  background: var(--cust-primary-soft);
  color: var(--cust-primary);
  border: none;
  border-radius: 8px;
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 17px;
}

.cust-add:hover {
  background: #e0e6fd;
}

.cust-line-item {
  display: flex;
  gap: 11px;
  padding: 11px 0;
  border-top: 1px solid var(--cust-line-soft);
  align-items: flex-start;
}

.cust-line-item:first-of-type {
  border-top: none;
  padding-top: 0;
}

.cust-li-ico {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  background: var(--cust-surface-2);
  border: 1px solid var(--cust-line);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: var(--cust-ink-soft);
  font-size: 16px;
}

.cust-li-body {
  flex: 1;
  min-width: 0;
}

.cust-li-title {
  font-weight: 600;
  font-size: 13.5px;
  display: flex;
  align-items: center;
  gap: 7px;
}

.cust-tag {
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: .04em;
  color: var(--cust-primary);
  background: var(--cust-primary-soft);
  padding: 1px 6px;
  border-radius: 5px;
}

.cust-tag-portal {
  color: #0a7c59;
  background: #d1fae5;
  border: 1px solid #6ee7b7;
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.cust-li-sub {
  font-size: 12.5px;
  color: var(--cust-ink-soft);
  margin-top: 2px;
  line-height: 1.4;
}

/* connections */
.cust-conn-group {
  margin-bottom: 20px;
}

.cust-conn-group h4 {
  font-weight: 700;
  font-size: 11.5px;
  text-transform: uppercase;
  letter-spacing: .07em;
  color: var(--cust-ink-faint);
  margin: 0 0 11px;
}

.cust-conn-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 200px));
  gap: 12px;
}

.cust-conn-empty {
  color: var(--cust-ink-faint);
  font-size: 13px;
  padding: 16px 0;
}

@keyframes cust-count-pulse {

  0%,
  100% {
    opacity: 1;
  }

  50% {
    opacity: 0.3;
  }
}

.cust-conn-count {
  animation: cust-count-pulse .9s ease-in-out infinite;
}

.cust-conn-count:not(:empty):not([data-loaded="…"]) {
  animation: none;
}

.cust-conn {
  background: var(--cust-surface);
  border: 1px solid var(--cust-line);
  border-radius: var(--cust-r);
  padding: 15px 16px 16px;
  cursor: pointer;
  transition: border-color .15s, box-shadow .15s, transform .1s;
}

.cust-conn:hover {
  border-color: #cfd5ef;
  box-shadow: var(--cust-shadow);
  transform: translateY(-1px);
}

.cust-conn-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.cust-conn-ico {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  background: var(--cust-primary-soft);
  color: var(--cust-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
}

.cust-conn-new {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--cust-ink-faint);
  background: none;
  border: 1px solid var(--cust-line);
  border-radius: 7px;
  padding: 4px 9px 4px 7px;
  transition: all .12s;
}

.cust-conn-new i {
  font-size: 14px;
}

.cust-conn-new:hover {
  background: var(--cust-primary);
  border-color: var(--cust-primary);
  color: #fff;
}

.cust-conn-n {
  font-family: "DM Sans", sans-serif;
  font-weight: 700;
  font-size: 23px;
  line-height: 1;
  letter-spacing: -.01em;
  font-variant-numeric: tabular-nums;
}

.cust-conn-l {
  font-size: 13px;
  font-weight: 600;
  color: var(--cust-ink);
  margin-top: 7px;
}

.cust-conn-sum {
  font-size: 12px;
  color: var(--cust-ink-faint);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  margin-top: 3px;
}

/* mini doc modal (separate Contact / Address document) */
.cust-mini {
  background: var(--cust-surface);
  border-radius: 18px;
  box-shadow: var(--cust-shadow-lg);
  width: 100%;
  max-width: 75% !important;
  max-height: 80% !important;
  height: auto !important;
  margin: auto;
  overflow: hidden;
  overscroll-behavior: contain;
  display: flex;
  flex-direction: column;
}

.cust-mini-head {
  padding: 18px 22px;
  border-bottom: 1px solid var(--cust-line);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.cust-mini-head h2 {
  font-weight: 800;
  font-size: 17px;
  margin: 0;
}

.cust-mini-head .doc-tag {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: .04em;
  color: var(--cust-primary);
  background: var(--cust-primary-soft);
  padding: 2px 8px;
  border-radius: 6px;
  margin-left: 8px;
}

.cust-mini-body {
  padding: 18px 22px;
  flex: 1;
  overflow-y: auto;
}

.cust-mini-foot {
  padding: 14px 22px;
  border-top: 1px solid var(--cust-line);
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

/* charts */
.cust-chart-row {
  display: grid;
  grid-template-columns: 120px 1fr 92px;
  align-items: center;
  gap: 12px;
  margin-bottom: 11px;
}

.cust-chart-lbl {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--cust-ink-soft);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cust-chart-track {
  height: 9px;
  background: var(--cust-line-soft);
  border-radius: 5px;
  overflow: hidden;
}

.cust-chart-track i {
  display: block;
  height: 100%;
  border-radius: 5px;
  transition: width .6s cubic-bezier(.4, 0, .2, 1);
}

.cust-chart-val {
  font-size: 12.5px;
  font-weight: 600;
  text-align: right;
}

.cust-chart-total {
  font-size: 12px;
  color: var(--cust-ink-faint);
  margin-top: 6px;
  padding-top: 12px;
  border-top: 1px solid var(--cust-line-soft);
}

/* ── Donut Charts ─────────────────────────────────────────────────────────── */
.cust-donut-wrap {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 8px 0;
}

.cust-donut-svg {
  flex-shrink: 0;
  filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.08));
}

.cust-donut-legend {
  display: flex;
  flex-direction: column;
  gap: 7px;
  flex: 1;
  min-width: 0;
}

.cust-donut-legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.cust-donut-legend-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}

.cust-donut-legend-label {
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--cust-ink-soft);
  font-weight: 500;
}

.cust-donut-legend-val {
  font-weight: 700;
  color: var(--cust-ink);
  font-size: 11.5px;
}

.cust-donut-center-text {
  font-size: 13px;
  font-weight: 700;
  fill: var(--cust-ink, #1e293b);
}

.cust-donut-center-sub {
  font-size: 9px;
  fill: var(--cust-ink-soft, #64748b);
}

/* ── Monthly Billing Bar Chart ────────────────────────────────────────────── */
.cust-monthly-chart-wrap {
  width: 100%;
  overflow-x: auto;
  padding-bottom: 4px;
}

.cust-monthly-chart {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  min-width: max-content;
  padding: 36px 8px 16px;
  border-bottom: 2px solid var(--cust-line-soft, #f1f5f9);
}

.cust-monthly-bar-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  cursor: default;
  min-width: 48px;
}

.cust-monthly-bar-val {
  font-size: 9px;
  font-weight: 700;
  color: var(--cust-ink, #0f172a);
  white-space: nowrap;
  background: #f8fafc;
  padding: 2px 4px;
  border-radius: 4px;
  border: 1px solid var(--cust-line-soft, #f1f5f9);
  opacity: 0.9;
  transition: opacity 0.2s, transform 0.2s;
}

.cust-monthly-bar-col:hover .cust-monthly-bar-val {
  opacity: 1;
  transform: scale(1.05);
  background: #ffffff;
  border-color: var(--cust-primary, #6366f1);
  box-shadow: 0 4px 6px -1px rgba(99, 102, 241, 0.1);
}

.cust-monthly-bar {
  width: 28px;
  border-radius: 4px 4px 0 0;
  background: linear-gradient(180deg, var(--cust-primary, #6C5CE7) 0%, #8375e8 100%);
  transition: height 0.8s cubic-bezier(0.34, 1.56, 0.64, 1);
  opacity: 0.9;
  min-height: 4px;
  box-shadow: 0 4px 6px -1px rgba(108, 92, 231, 0.15);
}

.cust-monthly-bar-col:hover .cust-monthly-bar {
  opacity: 1;
  filter: brightness(1.05);
  box-shadow: 0 8px 12px -3px rgba(108, 92, 231, 0.3);
}

.cust-monthly-bar-lbl {
  font-size: 10px;
  font-weight: 600;
  color: var(--cust-ink-soft, #64748b);
  white-space: nowrap;
  transform: rotate(-30deg);
  transform-origin: center left;
  margin-top: 4px;
}

.cust-monthly-baseline {
  border-top: 1px solid var(--cust-line-soft);
  margin-top: 2px;
}


/* ── Insights tab fiscal-year filter bar ──────────────────────────────────── */
.cust-insights-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 14px 18px;
  background: var(--cust-surface);
  border: 1px solid var(--cust-line);
  border-radius: 10px;
  margin-bottom: 18px;
}

.cust-insights-filter {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.cust-fy-label {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--cust-ink-soft);
  display: flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}

.cust-fy-select {
  height: 32px;
  padding: 0 28px 0 10px;
  font-size: 13px;
  font-weight: 600;
  color: var(--cust-ink);
  background: var(--cust-bg);
  border: 1px solid var(--cust-line);
  border-radius: 7px;
  cursor: pointer;
  appearance: none;
  -webkit-appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 8px center;
  transition: border-color .2s, box-shadow .2s;
}

.cust-fy-select:focus {
  outline: none;
  border-color: var(--cust-accent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--cust-accent) 15%, transparent);
}

.cust-fy-custom {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  animation: fadeIn .2s ease;
}

.cust-fy-date-group {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: var(--cust-ink-soft);
  font-weight: 500;
}

.cust-fy-date {
  height: 30px;
  padding: 0 8px;
  font-size: 12.5px;
  color: var(--cust-ink);
  background: var(--cust-bg);
  border: 1px solid var(--cust-line);
  border-radius: 6px;
  cursor: pointer;
}

.cust-fy-date:focus {
  outline: none;
  border-color: var(--cust-accent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--cust-accent) 15%, transparent);
}

.cust-fy-apply {
  height: 30px;
  padding: 0 14px;
  font-size: 12.5px;
  font-weight: 600;
  color: #fff;
  background: var(--cust-accent, #2f4de0);
  border: none;
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 5px;
  transition: opacity .2s, transform .1s;
}

.cust-fy-apply:hover {
  opacity: .88;
}

.cust-fy-apply:active {
  transform: scale(.97);
}

.cust-insights-period {
  font-size: 12px;
  color: var(--cust-ink-soft);
}

.cust-insights-period strong {
  color: var(--cust-ink);
  font-weight: 600;
}

/* Loading spinner inside chart area */
.cust-insights-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 28px 0;
  font-size: 13px;
  color: var(--cust-ink-faint);
}

.cust-insights-loading i {
  font-size: 18px;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.spin {
  animation: spin .8s linear infinite;
}

/* Empty / error state inside chart area */
.cust-insights-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 28px 0;
  font-size: 13px;
  color: var(--cust-ink-faint);
}

.cust-insights-empty i {
  font-size: 22px;
}

/* tables */
.cust-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13.5px;
}

.cust-table thead th {
  text-align: left;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: .05em;
  font-weight: 600;
  color: var(--cust-ink-faint);
  padding: 0 14px 10px;
  border-bottom: 1px solid var(--cust-line);
}

.cust-table tbody td {
  padding: 13px 14px;
  border-bottom: 1px solid var(--cust-line-soft);
}

.cust-table tbody tr:hover {
  background: var(--cust-surface-2);
}

.cust-table .amt {
  text-align: right;
  font-weight: 600;
}

/* renewals */
.cust-ren-status {
  font-size: 11.5px;
  font-weight: 600;
  padding: 2px 9px;
  border-radius: 20px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.cust-ren-status.active {
  background: var(--cust-good-soft);
  color: #0c7a55;
}

.cust-ren-status.soon {
  background: var(--cust-warn-soft);
  color: #9a6710;
}

.cust-ren-status.expired {
  background: var(--cust-danger-soft);
  color: #b3331f;
}

.cust-mini-btn {
  font-size: 12px;
  font-weight: 600;
  color: var(--cust-primary);
  background: var(--cust-primary-soft);
  border: none;
  border-radius: 7px;
  padding: 5px 11px;
}

.cust-mini-btn:hover {
  background: #e0e6fd;
}

/* ── Renewal sub-tabs ────────────────────────────────────────────────────── */
.cust-ren-tabs {
  display: flex;
  gap: 4px;
  padding: 4px;
  background: var(--cust-bg);
  border: 1px solid var(--cust-line);
  border-radius: 10px;
  margin-bottom: 16px;
  width: fit-content;
}

.cust-ren-tab {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 16px;
  font-size: 13px;
  font-weight: 600;
  color: var(--cust-ink-soft);
  background: transparent;
  border: none;
  border-radius: 7px;
  cursor: pointer;
  transition: background .15s, color .15s;
}

.cust-ren-tab:hover {
  background: var(--cust-line-soft);
}

.cust-ren-tab.is-on {
  background: var(--cust-surface);
  color: var(--cust-ink);
  box-shadow: 0 1px 4px rgba(0, 0, 0, .08);
}

.cust-ren-tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  font-size: 11px;
  font-weight: 700;
  border-radius: 10px;
  background: var(--cust-line);
  color: var(--cust-ink-soft);
}

.cust-ren-tab.is-on .cust-ren-tab-count {
  background: var(--cust-accent, #2f4de0);
  color: #fff;
}

.cust-ren-pane {
  display: none;
}

.cust-ren-pane.is-on {
  display: block;
}

/* ── Renewal card ────────────────────────────────────────────────────────── */
.cust-ren-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 13px 14px;
  border-radius: 10px;
  border: 1px solid var(--cust-line-soft);
  background: var(--cust-surface);
  margin-bottom: 8px;
  transition: box-shadow .2s, border-color .2s;
}

.cust-ren-card:hover {
  box-shadow: 0 2px 10px rgba(0, 0, 0, .07);
  border-color: var(--cust-line);
}

.cust-ren-card.expired {
  border-left: 3px solid #e05a47;
}

.cust-ren-card.soon {
  border-left: 3px solid #e8a336;
}

.cust-ren-card.active {
  border-left: 3px solid #17a673;
}

.cust-ren-card-icon {
  width: 36px;
  height: 36px;
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 17px;
  flex-shrink: 0;
  background: var(--cust-line-soft);
  color: var(--cust-ink-soft);
}

.cust-ren-card.active .cust-ren-card-icon {
  background: #e6f7f2;
  color: #17a673;
}

.cust-ren-card.soon .cust-ren-card-icon {
  background: #fef6e6;
  color: #e8a336;
}

.cust-ren-card.expired .cust-ren-card-icon {
  background: #fdecea;
  color: #e05a47;
}

.cust-ren-card-body {
  flex: 1;
  min-width: 0;
}

.cust-ren-card-title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--cust-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cust-ren-card-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 3px;
  font-size: 12px;
  color: var(--cust-ink-soft);
}

.cust-ren-card-meta span {
  display: flex;
  align-items: center;
  gap: 4px;
}

.cust-ren-card-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.cust-ren-badge {
  font-size: 11.5px;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: 20px;
  white-space: nowrap;
}

.cust-ren-badge.active {
  background: var(--cust-good-soft, #d4f5eb);
  color: #0c7a55;
}

.cust-ren-badge.soon {
  background: var(--cust-warn-soft, #fdf1d8);
  color: #9a6710;
}

.cust-ren-badge.expired {
  background: var(--cust-danger-soft, #fdecea);
  color: #b3331f;
}

.cust-ren-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 7px;
  color: var(--cust-ink-soft);
  background: var(--cust-bg);
  border: 1px solid var(--cust-line);
  text-decoration: none;
  font-size: 14px;
  transition: background .15s, color .15s;
}

.cust-ren-link:hover {
  background: var(--cust-line-soft);
  color: var(--cust-ink);
}

/* Empty state */
.cust-ren-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 36px 0;
  color: var(--cust-ink-faint);
  font-size: 13px;
}

.cust-ren-empty i {
  font-size: 26px;
}

/* logs */
.cust-log {
  display: flex;
  gap: 13px;
  padding-bottom: 18px;
  position: relative;
}

.cust-log::before {
  content: "";
  position: absolute;
  left: 15px;
  top: 32px;
  bottom: 0;
  width: 2px;
  background: var(--cust-line);
}

.cust-log:last-child {
  padding-bottom: 0;
}

.cust-log:last-child::before {
  display: none;
}

.cust-log-ico {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  flex-shrink: 0;
  z-index: 1;
  background: var(--cust-surface);
  border: 1px solid var(--cust-line);
  color: var(--cust-ink-soft);
}

.cust-log-ico.primary {
  background: var(--cust-primary-soft);
  border-color: var(--cust-primary-soft);
  color: var(--cust-primary);
}

.cust-log-body {
  flex: 1;
  padding-top: 5px;
}

.cust-log-title {
  font-size: 13.5px;
}

.cust-log-title b {
  font-weight: 600;
}

.cust-log-meta {
  font-size: 12px;
  color: var(--cust-ink-faint);
  margin-top: 2px;
}

/* more */
.cust-more {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.cust-sum-row {
  display: flex;
  justify-content: space-between;
  padding: 10px 0;
  border-bottom: 1px solid var(--cust-line-soft);
  font-size: 13.5px;
}

.cust-sum-row:last-child {
  border-bottom: none;
}

.cust-sum-row .k {
  color: var(--cust-ink-soft);
}

.cust-sum-row .v {
  font-weight: 600;
}

.cust-pu {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 10px 0;
  border-top: 1px solid var(--cust-line-soft);
}

.cust-pu:first-of-type {
  border-top: none;
}

.cust-toggle {
  width: 34px;
  height: 20px;
  border-radius: 20px;
  background: var(--cust-good);
  position: relative;
  flex-shrink: 0;
}

.cust-toggle::after {
  content: "";
  position: absolute;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #fff;
  top: 2px;
  right: 2px;
}

.cust-toggle.off {
  background: var(--cust-line);
}

.cust-toggle.off::after {
  right: auto;
  left: 2px;
}

/* wizard */
.cust-overlay {
  position: fixed;
  inset: 0;
  background: rgba(21, 22, 43, .4);
  backdrop-filter: blur(3px);
  display: none;
  align-items: flex-start;
  justify-content: center;
  padding: 40px 20px;
  z-index: 1000;
  overflow: auto;
}

.cust-overlay.is-on {
  display: flex;
}

.cust-wiz-view {
  display: none;
  margin: 0 auto;
}

.cust-wiz-view.is-on {
  display: block;
}

.cust-wiz {
  background: var(--cust-surface);
  border: 1px solid var(--cust-line);
  border-radius: 18px;
  box-shadow: var(--cust-shadow-lg);
  width: 100%;
  overflow: visible;
}

.cust-wiz-head {
  padding: 20px 24px;
  border-bottom: 1px solid var(--cust-line);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.cust-wiz-head h2 {
  font-weight: 800;
  font-size: 19px;
  margin: 0;
  letter-spacing: -.01em;
}

.cust-x {
  background: none;
  border: none;
  color: var(--cust-ink-faint);
  font-size: 22px;
  display: flex;
}

.cust-x:hover {
  color: var(--cust-ink);
}

.cust-stepper {
  display: flex;
  padding: 18px 24px 6px;
}

.cust-step {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  position: relative;
}

.cust-step::before {
  content: "";
  position: absolute;
  top: 13px;
  left: -50%;
  width: 100%;
  height: 2px;
  background: var(--cust-line);
  z-index: 0;
}

.cust-step:first-child::before {
  display: none;
}

.cust-step.done::before,
.cust-step.active::before {
  background: var(--cust-primary);
}

.cust-step-dot {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--cust-surface);
  border: 2px solid var(--cust-line);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 700;
  color: var(--cust-ink-faint);
  z-index: 1;
  transition: all .2s;
}

.cust-step.active .cust-step-dot {
  border-color: var(--cust-primary);
  color: var(--cust-primary);
  background: var(--cust-primary-soft);
}

.cust-step.done .cust-step-dot {
  background: var(--cust-primary);
  border-color: var(--cust-primary);
  color: #fff;
}

.cust-step-lbl {
  font-size: 11px;
  font-weight: 600;
  color: var(--cust-ink-faint);
  margin-top: 7px;
}

.cust-step.active .cust-step-lbl {
  color: var(--cust-ink);
}

.cust-wiz-body {
  padding: 8px 24px 24px;
  min-height: 230px;
}

.cust-field {
  margin-bottom: 14px;
}

.cust-field label {
  display: block;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--cust-ink-soft);
  margin-bottom: 6px;
}

.cust-field label .req {
  color: var(--cust-danger);
}

.cust-field input,
.cust-field select {
  width: 100%;
  height: 40px;
  border: 1px solid var(--cust-line);
  border-radius: var(--cust-r-sm);
  padding: 0 12px;
  font-size: 14px;
  font-family: inherit;
  color: var(--cust-ink);
  outline: none;
  background: var(--cust-surface);
  transition: border-color .15s, box-shadow .15s;
}

.cust-field input:focus,
.cust-field select:focus {
  border-color: var(--cust-primary);
  box-shadow: 0 0 0 3px var(--cust-primary-soft);
}

.cust-field-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.cust-hint {
  font-size: 12px;
  color: var(--cust-ink-faint);
  margin: -4px 0 14px;
}

.cust-doctag {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 12.5px;
  color: var(--cust-primary-ink);
  background: var(--cust-primary-soft);
  border: 1px solid #dbe2fd;
  border-radius: 10px;
  padding: 10px 12px;
  margin-bottom: 16px;
  line-height: 1.45;
}

.cust-doctag i {
  font-size: 17px;
  flex-shrink: 0;
  margin-top: 1px;
}

.cust-wiz-foot {
  padding: 16px 24px;
  border-top: 1px solid var(--cust-line);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.cust-wiz-foot .step-n {
  font-size: 13px;
  color: var(--cust-ink-faint);
  font-weight: 500;
}

@media (max-width: 991px) {
  .cust-band {
    grid-template-columns: 1fr 1fr;
  }

  .cust-band-cell:nth-child(2) {
    border-right: none;
  }

  .cust-band-cell:nth-child(1),
  .cust-band-cell:nth-child(2) {
    border-bottom: 1px solid var(--cust-line-soft);
  }

  .cust-cols,
  .cust-more {
    grid-template-columns: 1fr;
  }

  .cust-search {
    width: auto;
    flex: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cust-root * {
    transition: none !important;
  }
}

/* CUSTOM CONTROLS & FILTERS */
.cust-controls-section {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 22px;
}

.cust-left-controls {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.cust-search-filter {
  position: relative;
  width: 250px;
}

.cust-search-filter i {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--cust-ink-faint);
  font-size: 15px;
}

.cust-search-filter input {
  width: 100%;
  height: 36px;
  border: 1px solid var(--cust-line);
  border-radius: var(--cust-r-sm);
  background: var(--cust-surface);
  padding: 0 12px 0 32px;
  font-size: 13.5px;
  color: var(--cust-ink);
  outline: none;
  transition: border-color .15s, box-shadow .15s;
}

.cust-search-filter input:focus {
  border-color: var(--cust-primary);
  box-shadow: 0 0 0 3px var(--cust-primary-soft);
}

.cust-filter-select {
  height: 36px;
  width: 160px;
  padding: 0 30px 0 12px;
  font-size: 13.5px;
  border: 1px solid var(--cust-line);
  border-radius: var(--cust-r-sm);
  background: var(--cust-surface);
  color: var(--cust-ink);
  outline: none;
  appearance: none;
  -webkit-appearance: none;
  -moz-appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='10' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 10px center;
  background-size: 10px;
  cursor: pointer;
  transition: border-color .15s, box-shadow .15s;
}

.cust-filter-select:focus {
  border-color: var(--cust-primary);
  box-shadow: 0 0 0 3px var(--cust-primary-soft);
}

.cust-filter-select.placeholder {
  color: var(--cust-ink-faint);
}

.cust-right-controls {
  display: flex;
  align-items: center;
}

/* CUSTOMERS CSS MERGED */

/* ========================================
   CORPORATE DESIGN TOKENS
   Uniform sizing, spacing & typography
   ======================================== */
[data-route^="customer-list"] {
  --font-xs: 12px;
  --font-sm: 13px;
  --font-base: 14px;
  --font-md: 15px;
  --font-lg: 18px;
  --font-xl: 20px;
  --font-2xl: 24px;
  --font-3xl: 28px;

  --spacing-xs: 4px;
  --spacing-sm: 8px;
  --spacing-md: 12px;
  --spacing-lg: 16px;
  --spacing-xl: 20px;
  --spacing-2xl: 24px;

  --radius-sm: 6px;
  --radius-md: 8px;
  --radius-lg: 12px;

  --color-text: #1f2937;
  --color-text-secondary: #6b7280;
  --color-text-muted: #9ca3af;
  --color-primary: #6366f1;
  --color-primary-hover: #4f46e5;
  --color-border: #e5e7eb;
  --color-bg: #f9fafb;
  --color-bg-page: #F3F4F6;
  --color-surface: #ffffff;

  --shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.04);
  --shadow-md: 0 2px 8px rgba(0, 0, 0, 0.05);
  --shadow-lg: 0 4px 16px rgba(0, 0, 0, 0.08);
}

[data-route^="customer-list"] .sticky-top {
  display: none !important;
}

[data-route^="customer-list"] .page-head {
  display: none !important;
}

body[data-route^="customer-list"] {
  font-size: 14px;
}

/* Responsive Font Sizing */
/* Desktop - 14px */
@media (min-width: 993px) {
  body[data-route^="customer-list"] {
    font-size: 14px;
  }
}

/* Tablet - 12px */
@media (max-width: 992px) and (min-width: 769px) {
  body[data-route^="customer-list"] {
    font-size: 12px;
  }
}

/* Mobile - 12px */
@media (max-width: 768px) {
  body[data-route^="customer-list"] {
    font-size: 12px;
  }
}

[data-route^="customer-list"] .layout-main {
  padding: 0 !important;
  background: #F3F4F6;
  margin: 0px !important;
  width: 100%;
}

[data-route^="customer-list"] .layout-main-section-wrapper {
  padding: 0 !important;
}

[data-route^="customer-list"] .container,
[data-route^="customer-list"] .container-fluid,
[data-route^="customer-list"] .container-lg,
[data-route^="customer-list"] .container-md,
[data-route^="customer-list"] .container-sm,
[data-route^="customer-list"] .container-xl,
[data-route^="customer-list"] .container-xxl {
  padding: 0px !important;
  max-width: 100% !important;
}

[data-route^="customer-list"] .row {
  margin-left: 0;
  margin-right: 0;
}

[data-route^="customer-list"] .body-sidebar-container {
  display: none !important;
  width: 0 !important;
}

[data-route^="customer-list"] [class^="col"],
[data-route^="customer-list"] [class*=" col"] {
  padding: 4px;
}


[data-route^="customer-list"] .ellipsis {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

[data-route^="customer-list"] .gap-1 {
  gap: 4px !important;
}

[data-route^="customer-list"] .gap-2 {
  gap: 12px !important;
}

[data-route^="customer-list"] .btn-primary {
  background: #6366f1;
}

/*List View*/

[data-route^="customer-list"] .page-title-head {
  padding: 4px;
}

/* controls */
[data-route^="customer-list"] .controls-wrapper {
  padding: 4px 0px;
}

[data-route^="customer-list"] .breadcrumb {
  margin: 0;
  padding: 0;
  background: transparent;
  font-size: 14px;
}

[data-route^="customer-list"] .breadcrumb-item {
  color: #6b7280;
}

[data-route^="customer-list"] .breadcrumb-item.active {
  color: #1f2937;
  font-weight: 500;
}

/* Page title styling */

[data-route^="customer-list"] .page-title-head h3,
[data-route^="customer-list"] .page-title-head h4 {
  font-size: 22px;
  font-weight: 700;
  color: #1f2937;
  margin: 0;
}

@media (max-width: 768px) {

  [data-route^="customer-list"] .page-title-head h3,
  [data-route^="customer-list"] .page-title-head h4 {
    font-size: 20px;
  }
}

@media (max-width: 576px) {

  [data-route^="customer-list"] .page-title-head h3,
  [data-route^="customer-list"] .page-title-head h4 {
    font-size: 18px;
  }
}

/* Main layout */
[data-route^="customer-list"] .controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

/* Left controls */
[data-route^="customer-list"] .left-controls {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

/* Select styling */
/* Equal width for left controls (Desktop / Tablet) */
/* Common input/select styling */
[data-route^="customer-list"] .left-controls .control-select {
  width: 150px;
  flex: 0 0 150px;
  padding: 4px 32px 4px 10px;
  font-size: 14px;
  line-height: 1.5;
  border-radius: 6px;
  border: 1px solid #d1d5db;
  background-color: #fff;
  transition: all 0.3s ease;
}

[data-route^="customer-list"] .left-controls .control-select:hover {
  border-color: #9ca3af;
  background-color: #f9fafb;
}

/* Dropdown arrow ONLY for select */
[data-route^="customer-list"] .left-controls select.control-select {
  appearance: none;
  -webkit-appearance: none;
  -moz-appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24'%3E%3Cpath fill='%239ca3af' d='M7 10l5-5 5 5H7zm0 4h10l-5 5-5-5z'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 10px center;
  background-size: 12px;
  padding-right: 32px;
}

/* Ensure input never shows arrow */
[data-route^="customer-list"] .left-controls input.control-select {
  background-image: none !important;
  padding-right: 10px;
}

[data-route^="customer-list"] .left-controls .control-select.placeholder {
  color: #9ca3af !important;
}

/* black when a real value is selected */
[data-route^="customer-list"] .left-controls .control-select:not(.placeholder) {
  color: #1f2937 !important;
}

/* dropdown items stay black */
[data-route^="customer-list"] .left-controls .control-select option {
  color: #1f2937 !important;
  font-size: 14px;
}

/* Remove default black focus border */
[data-route^="customer-list"] .left-controls .control-select:focus,
[data-route^="customer-list"] .left-controls .control-select:active,
[data-route^="customer-list"] .left-controls .control-select:focus-visible {
  outline: none;
  border-color: #6366f1;
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
}

/* Right controls */
[data-route^="customer-list"] .right-controls {
  display: flex;
  align-items: center;
  height: fit-content;
  gap: 10px;
}

/* Filter buttons */
[data-route^="customer-list"] .filter-actions .btn {
  display: flex;
  align-items: center;
  gap: 6px;
  background: #fff;
}


[data-route^="customer-list"] .filter-actions .button-label {
  font-size: 14px;
}

[data-route^="customer-list"] #new-customers-btn {
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
}

[data-route^="customer-list"] #actions-dropdown .btn {
  font-size: 14px;
}

[data-route^="customer-list"] #actions-dropdown .user-action {
  font-size: 14px;
}

[data-route^="customer-list"] #actions-dropdown .dropdown-menu {
  font-size: 14px;
}

[data-route^="customer-list"] #actions-dropdown .dropdown-item {
  padding: 8px 16px;
  transition: all 0.2s ease;
}

[data-route^="customer-list"] #actions-dropdown .dropdown-item:hover {
  background-color: #f3f4f6;
  color: #6366f1;
}

/* --------------------- */
/* Tablet view */
@media (max-width: 991px) {
  [data-route^="customer-list"] .controls {
    flex-wrap: wrap;
    gap: 12px;
  }

  [data-route^="customer-list"] .left-controls {
    width: 100%;
    flex: 1 1 100%;
  }

  [data-route^="customer-list"] .right-controls {
    width: 100%;
    flex: 1 1 100%;
    justify-content: flex-end;
  }
}

/* --------------------- */
/* Mobile view */
@media (max-width: 767px) {
  [data-route^="customer-list"] .controls {
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
  }

  [data-route^="customer-list"] .left-controls,
  [data-route^="customer-list"] .right-controls {
    width: 100%;
  }

  [data-route^="customer-list"] .left-controls {
    flex-wrap: wrap;
    gap: 8px;
  }

  [data-route^="customer-list"] .left-controls .control-select {
    width: 100%;
    max-width: 100%;
    flex: 1 1 100%;
  }

  [data-route^="customer-list"] .right-controls {
    justify-content: space-between;
  }

  /* Compact buttons */
  [data-route^="customer-list"] .label-desktop {
    display: none;
  }

  [data-route^="customer-list"] .label-mobile {
    display: inline;
    font-size: 20px;
  }
}

[data-route^="customer-list"] .filter-area .empty-filters {
  display: none !important;
}

/* @media (max-width: 767.98px) {
  [data-route^="customer-list"] .filter-popover {
    min-width: 95%;
  }
}

@media (min-width:768px) {
  [data-route^="customer-list"] .filter-popover {
    min-width: 300px !important;
}

  [data-route^="customer-list"] .datepicker {
    width: 180px !important;
  }
} */

/* [data-route^="customer-list"] .popover.filter-popover .popover-body {
  padding: 12px !important;
} */

/*table*/
[data-route^="customer-list"] .table-container {
  position: relative;
  max-height: 70vh;
  min-height: 70vh;
  overflow: auto;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  background: #fff;
}

[data-route^="customer-list"] .customers-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  min-width: 1100px;
  /* enables horizontal scroll */
}

[data-route^="customer-list"] .customers-table thead th {
  position: sticky;
  top: 0;
  z-index: 5;
  background: #fff;
  padding: 12px 16px;
  text-align: left;
  font-weight: 600;
  border-bottom: 1px solid rgba(15, 23, 42, 0.08);
  min-width: 0px;
  max-width: 180px;
  font-size: 14px;
  color: #6b7280;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* First column (checkbox) - Consolidated */
[data-route^="customer-list"] .customers-table th:first-child,
[data-route^="customer-list"] .customers-table td:first-child {
  width: 50px;
  min-width: 35px;
  max-width: 35px;
  padding: 0;
  text-align: center;
  vertical-align: middle;
  position: sticky;
  left: 0;
  background: #fff;
  z-index: 4;
  box-shadow: 2px 0 6px rgba(0, 0, 0, 0.03);
}

/* Header needs higher priority */
[data-route^="customer-list"] .customers-table thead th:first-child {
  z-index: 6;
}

/* Center checkbox perfectly */
[data-route^="customer-list"] .customers-table td:first-child input[type="checkbox"],
[data-route^="customer-list"] .customers-table th:first-child input[type="checkbox"] {
  display: block;
  margin: 0 auto;
}

/* Last column (Actions) */
[data-route^="customer-list"] .customers-table th:last-child,
[data-route^="customer-list"] .customers-table td:last-child {
  position: sticky;
  right: 0;
  z-index: 4;
  background: #fff;
  box-shadow: -2px 0 6px rgba(0, 0, 0, 0.03);
}

/* Header priority */
[data-route^="customer-list"] .customers-table thead th:last-child {
  z-index: 6;
}

[data-route^="customer-list"] .customers-table tbody td {
  padding: 10px 12px;
  border-bottom: 1px solid rgba(15, 23, 42, 0.05);
  vertical-align: middle;
  min-width: 0px;
  max-width: 180px;
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
  font-size: 14px;
  color: #1f2937;
}

/* Hover entire row */
[data-route^="customer-list"] .customers-table tbody tr:hover td {
  background: #f8fafc;
}

/* Ensure sticky columns also change on hover */
[data-route^="customer-list"] .customers-table tbody tr:hover td:first-child,
[data-route^="customer-list"] .customers-table tbody tr:hover td:last-child {
  background: #f8fafc;
}

/* Customer cell layout */
[data-route^="customer-list"] .customer-cell {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
}

/* Avatar container (image + initials SAME SIZE) */
[data-route^="customer-list"] .customer-avatar {
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  overflow: hidden;
}

/* Avatar image */
[data-route^="customer-list"] .customer-avatar img {
  width: 32px;
  height: 32px;
  object-fit: fill;
  border-radius: 50%;
  border: 1px solid #ddd;
  display: block;
}

/* Initials avatar */
[data-route^="customer-list"] .avatar-title {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background-color: #6366f1;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-size: 12px;
  line-height: 1;
}

/* Text block */
[data-route^="customer-list"] .customer-info {
  display: flex;
  flex-direction: column;
  justify-content: center;
  line-height: 1.2;
}

/* Name */
[data-route^="customer-list"] .customer-name {
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  max-width: 150px;
  text-overflow: ellipsis;
  overflow: hidden;
  white-space: nowrap;
}

/* Email */
[data-route^="customer-list"] .customer-email {
  font-size: 12px;
  color: #6b7280;
  max-width: 150px;
  text-overflow: ellipsis;
  overflow: hidden;
  white-space: nowrap;
}

[data-route^="customer-list"] .mt-n4 {
  margin-top: -24px !important;
}

[data-route^="customer-list"] .btn-default1 {
  background: #fff;
  color: #1f2937;
  font-size: 14px;
  padding: 8px 16px;
  transition: all 0.2s ease;
}

[data-route^="customer-list"] .btn-default1:hover {
  background: #f3f4f6;
  border-color: #6366f1;
}

[data-route^="customer-list"] .btn-default2 {
  font-size: 14px;
  padding: 8px 16px;
  transition: all 0.2s ease;
}

[data-route^="customer-list"] .btn-default2:hover {
  background: #f3f4f6;
}

@media (max-width: 767px) {
  [data-route^="customer-list"] .table-container {
    max-height: 60vh;
    min-height: 60vh;
  }

  [data-route^="customer-list"] .customers-table {
    min-width: 1000px;
  }
}


@media (max-width:1000px) {
  [data-route^="customer-list"] .table-container {
    max-height: 70vh;
    min-height: 70vh;
  }

  [data-route^="customer-list"] .customers-table {
    min-width: 700px
  }
}

/* Contact details flex row styling */
.cust-contact-flex-sub {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  font-size: 13px;
  color: var(--cust-ink-soft);
}

.cust-contact-sub-item {
  display: inline-flex;
  align-items: center;
  font-weight: 600;
  gap: 4px;
  transition: color 0.15s ease;
}

.cust-contact-separator {
  color: var(--cust-line);
  font-size: 12px;
  user-select: none;
}

.click-to-copy {
  cursor: pointer;
}

.click-to-copy:hover {
  color: var(--cust-primary);
  text-decoration: none;
}

.click-to-copy i {
  font-size: 13px;
}

/* Email / phone rows — highlight on hover to show they are clickable */
.cust-contact-copy-row {
  cursor: pointer;
  border-radius: 4px;
  padding: 1px 5px 1px 0;
  transition: background 0.15s ease, color 0.15s ease;
}

.cust-contact-copy-row:hover {
  background: rgba(59, 126, 248, 0.07);
  color: var(--cust-primary, #3b7ef8);
}

/* Contact right-aligned portal status panel */
.cust-contact-right-panel {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
  flex-shrink: 0;
  margin-left: 16px;
}

.cust-contact-right-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.cust-contact-right-label {
  font-size: 12px;
  color: var(--cust-ink-soft);
  font-weight: 500;
}

.cust-contact-right-value {
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
}

.cust-contact-right-value.enabled {
  color: var(--cust-good);
}

.cust-contact-right-value.disabled {
  color: var(--cust-ink-faint);
}

.cust-contact-right-panel.single-row {
  align-self: center;
}

.cust-tag-portal.status-disabled {
  color: var(--cust-ink-soft);
  background: var(--cust-line-soft);
  border: 1px solid var(--cust-line);
}

/* Contact status badges */
.cust-tag.status-passive {
  color: #64748b;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.cust-tag.status-open {
  color: #2563eb;
  background: #eff6ff;
  border: 1px solid #dbeafe;
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.cust-tag.status-replied {
  color: #16a34a;
  background: #f0fdf4;
  border: 1px solid #dcfce7;
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.cust-tag.status-generic {
  color: var(--cust-ink-soft);
  background: var(--cust-line-soft);
  border: 1px solid var(--cust-line);
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

/* Overview cards grid layout */
.cust-overview-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  background: var(--cust-surface);
  border: 1px solid var(--cust-line-soft);
  border-radius: 12px;
  padding: 16px;
  gap: 16px;
  margin-bottom: 24px;
}

@media (max-width: 1199px) {
  .cust-overview-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (max-width: 991px) {
  .cust-overview-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 575px) {
  .cust-overview-grid {
    grid-template-columns: 1fr;
  }
}

.cust-stat-card {
  background: #f8fafc;
  border: 1px solid #f1f5f9;
  border-radius: 8px;
  padding: 16px;
  display: flex;
  align-items: center;
  gap: 16px;
  transition: all 0.2s ease-in-out;
}

.cust-stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
}

.cust-stat-icon {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  flex-shrink: 0;
}

.cust-stat-info {
  flex: 1;
  min-width: 0;
}

.cust-stat-info .lbl {
  font-size: 11px;
  color: var(--cust-ink-soft);
  margin-bottom: 4px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.cust-stat-info .val {
  font-size: 18px;
  font-weight: 700;
  color: var(--cust-ink);
  line-height: 1.2;
}

.cust-stat-info .sub {
  font-size: 11px;
  color: var(--cust-ink-faint);
  margin-top: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Card Themes */
.theme-outstanding .cust-stat-icon {
  color: #ef4444;
  background: #fee2e2;
}

.theme-outstanding:hover {
  border-color: #fca5a5;
}

.theme-credit .cust-stat-icon {
  color: #8b5cf6;
  background: #ede9fe;
}

.theme-credit:hover {
  border-color: #ddd6fe;
}

.theme-opps .cust-stat-icon {
  color: #3b82f6;
  background: #eff6ff;
}

.theme-opps:hover {
  border-color: #bfdbfe;
}

.theme-billed .cust-stat-icon {
  color: #10b981;
  background: #ecfdf5;
}

.theme-billed:hover {
  border-color: #a7f3d0;
}

.theme-cycle .cust-stat-icon {
  color: #d97706;
  background: #fef3c7;
}

.theme-cycle:hover {
  border-color: #fde68a;
}

.theme-appointments .cust-stat-icon {
  color: #4f46e5;
  background: #e0e7ff;
}

.theme-appointments:hover {
  border-color: #c7d2fe;
}

.theme-demos .cust-stat-icon {
  color: #db2777;
  background: #fce7f3;
}

.theme-demos:hover {
  border-color: #fbcfe8;
}

.theme-tickets .cust-stat-icon {
  color: #0891b2;
  background: #ecfeff;
}

.theme-tickets:hover {
  border-color: #a5f3fc;
}

.theme-balance .cust-stat-icon {
  color: #eab308;
  background: #fef9c3;
}

.theme-balance:hover {
  border-color: #fef08a;
}

.theme-credit-days .cust-stat-icon {
  color: #0ea5e9;
  background: #e0f2fe;
}

.theme-credit-days:hover {
  border-color: #bae6fd;
}

.theme-cycle-days .cust-stat-icon {
  color: #0ea5e9;
  background: #e0f2fe;
}

.theme-cycle-days:hover {
  border-color: #bae6fd;
}

.theme-last-payment .cust-stat-icon {
  color: #22c55e;
  background: #dcfce7;
}

.theme-last-payment:hover {
  border-color: #bbf7d0;
}

.theme-pay-cycle .cust-stat-icon {
  color: #f97316;
  background: #fff7ed;
}

.theme-pay-cycle:hover {
  border-color: #fed7aa;
}

.theme-overdue .cust-stat-icon {
  color: #ef4444;
  background: #fee2e2;
}

.theme-overdue:hover {
  border-color: #fca5a5;
}

/* Payment metric value — shows "N/A" softly when no data */
.cust-stat-na {
  color: var(--cust-ink-faint);
  font-size: 14px;
  font-weight: 500;
}

.cust-section-header {
  font-weight: 700;
  font-size: 14.5px;
  color: var(--cust-ink);
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 20px 0 12px;
}

.cust-section-header i {
  font-size: 18px;
  color: var(--cust-primary);
}


/* --- Additional Responsive Polishing & Fixes --- */

/* 1. Stepper Labels on Mobile */
@media (max-width: 480px) {
  .cust-step-lbl {
    display: none;
  }
}

/* 2. Horizontal Scroll Tabs scrollbar hiding */
.cust-tabs {
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
  /* Firefox */
}

.cust-tabs::-webkit-scrollbar {
  display: none;
  /* Chrome, Safari, Opera */
}

/* 3. Wizard Modal Scaling on Desktop / Laptop */
.cust-wiz-view {
  width: 100%;
}

/* 4. Profile Header Responsiveness */
@media (max-width: 767px) {
  .cust-profile-head {
    flex-direction: column;
    align-items: flex-start;
    gap: 16px;
    padding: 16px;
  }

  .cust-profile-actions {
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
    width: 100%;
  }
}

/* Activity Section Styles */
[data-route^="customer-list"] .act-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid rgba(0, 0, 0, 0.08);
}

[data-route^="customer-list"] .act-item:last-child {
  border-bottom: none;
}

[data-route^="customer-list"] .act-icon {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
}

[data-route^="customer-list"] .act-icon.note {
  background: rgba(59, 126, 248, 0.15);
  color: #2563eb;
}

[data-route^="customer-list"] .act-icon.call {
  background: rgba(22, 163, 74, 0.1);
  color: #16a34a;
}

[data-route^="customer-list"] .act-icon.appt {
  background: rgba(217, 119, 6, 0.1);
  color: #d97706;
}

[data-route^="customer-list"] .act-body {
  flex: 1;
}

[data-route^="customer-list"] .act-title {
  font-size: 12px;
  font-weight: 500;
  color: #111827;
  margin-bottom: 3px;
}

[data-route^="customer-list"] .act-meta,
[data-route^="customer-list"] .act-type {
  font-size: 11px;
  color: #9ca3af;
}

[data-route^="customer-list"] .act-bottom {
  margin-top: 12px;
}

[data-route^="customer-list"] .add-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border-radius: 6px;
  border: 1px dashed rgba(0, 0, 0, 0.16);
  background: transparent;
  color: #6b7280;
  font-size: 12px;
}

[data-route^="customer-list"] .act-input-area {
  margin-top: 8px;
  background: #f7f8fa;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 10px;
  padding: 12px;
}

[data-route^="customer-list"] .act-textarea,
[data-route^="customer-list"] .act-input {
  width: 100%;
  background: #fff;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 6px;
  padding: 8px 10px;
  font-size: 12px;
  color: #111827;
  font-family: 'DM Sans', sans-serif;
}

[data-route^="customer-list"] .act-textarea {
  min-height: 80px;
  resize: vertical;
}

[data-route^="customer-list"] .act-input-actions {
  display: flex;
  gap: 6px;
  margin-top: 8px;
}

[data-route^="customer-list"] .act-form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

[data-route^="customer-list"] .act-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

[data-route^="customer-list"] .act-field-label {
  font-size: 10px;
  font-weight: 600;
  text-transform: uppercase;
  color: #9ca3af;
}

[data-route^="customer-list"] .act-tab {
  color: #9ca3af;
  border-bottom: 2px solid transparent;
}

[data-route^="customer-list"] .act-tab.active {
  color: #3b7ef8;
  border-bottom: 2px solid #3b7ef8;
}

[data-route^="customer-list"] .act-tab[data-tab="activity"] {
  font-weight: 700;
  font-size: 14px;
}

[data-route^="customer-list"] .act-filter {
  padding: 3px 12px;
  font-size: 11px;
  font-weight: 600;
  border-radius: 20px;
  background: #f1f5f9;
  color: #6b7280;
  cursor: pointer;
  border: 1px solid rgba(0, 0, 0, 0.08);
}

[data-route^="customer-list"] .act-filter.active {
  border-color: rgba(59, 126, 248, 0.2);
}

[data-route^="customer-list"] .attachments-panel {
  margin-top: 8px;
}

[data-route^="customer-list"] .att-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

[data-route^="customer-list"] .att-card {
  background: #f7f8fa;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 10px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

[data-route^="customer-list"] .att-card-icon {
  width: 40px;
  height: 40px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
}

[data-route^="customer-list"] .att-pdf {
  background: rgba(220, 38, 38, 0.12);
  color: #dc2626;
}

[data-route^="customer-list"] .att-card-title {
  font-size: 13px;
  font-weight: 600;
}

[data-route^="customer-list"] .att-card-file {
  font-size: 11px;
  color: #6b7280;
}

/* Mention dropdown */
[data-route^="customer-list"] .rel-wrap {
  position: relative;
}

[data-route^="customer-list"] .mention-dropdown {
  position: absolute;
  bottom: calc(100% + 4px);
  left: 0;
  width: 220px;
  background: #fff;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 10px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
  z-index: 300;
}

[data-route^="customer-list"] .mention-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  cursor: pointer;
}

[data-route^="customer-list"] .mention-item:hover {
  background: #f7f8fa;
}

[data-route^="customer-list"] .mention-avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: rgba(59, 126, 248, 0.15);
  color: #2563eb;
  font-size: 10px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

[data-route^="customer-list"] .mention-name {
  font-size: 12px;
  font-weight: 500;
}

[data-route^="customer-list"] .mention-role {
  font-size: 10px;
  color: #9ca3af;
}

[data-route^="customer-list"] .hidden {
  display: none !important;
}

[data-route^="customer-list"] .cust-contact-name:hover,
[data-route^="customer-list"] .cust-address-type:hover {
  color: var(--cust-accent, #2f4de0) !important;
  text-decoration: none;
}

[data-route^="customer-list"] .edit-contact-btn,
[data-route^="customer-list"] .edit-address-btn {
  transition: color 0.15s ease-in-out, transform 0.15s ease-in-out;
}

[data-route^="customer-list"] .edit-contact-btn:hover,
[data-route^="customer-list"] .edit-address-btn:hover {
  color: var(--cust-accent, #2f4de0) !important;
  transform: scale(1.1);
}

/* ==========================================================================
   CUSTOM EMAIL TAG INPUT & SUGGESTIONS STYLING
   ========================================================================== */

[data-route^="customer-list"] .custom-email-tag-container {
  display: flex;
  flex-direction: column;
  width: 100%;
}

[data-route^="customer-list"] .custom-email-tag-wrapper {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  cursor: text;
  width: 100%;
  border: 1px solid rgba(0, 0, 0, 0.12);
  border-radius: 8px;
  background: #fff;
  min-height: 38px;
}

[data-route^="customer-list"] .custom-email-tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

[data-route^="customer-list"] .custom-email-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(59, 126, 248, 0.08);
  color: var(--accent, #3b7ef8);
  font-weight: 600;
  font-size: 12.5px;
  padding: 3px 10px;
  border-radius: 20px;
  border: 1px solid rgba(59, 126, 248, 0.15);
  user-select: none;
  animation: tagAppear 0.18s ease-out;
}

[data-route^="customer-list"] .custom-email-tag.invalid {
  background: rgba(239, 68, 68, 0.08);
  color: var(--danger, #ef4444);
  border-color: rgba(239, 68, 68, 0.15);
}

[data-route^="customer-list"] .custom-email-tag .remove-tag {
  cursor: pointer;
  font-weight: 700;
  font-size: 14px;
  line-height: 1;
  opacity: 0.6;
  transition: opacity 0.15s ease;
}

[data-route^="customer-list"] .custom-email-tag .remove-tag:hover {
  opacity: 1;
}

[data-route^="customer-list"] .custom-email-input {
  border: none !important;
  background: transparent !important;
  outline: none !important;
  box-shadow: none !important;
  padding: 4px 0 !important;
  margin: 0 !important;
  font-size: 13.5px !important;
  color: var(--text, #111827) !important;
  flex-grow: 1;
  min-width: 120px;
}

/* Suggestions Dropdown */
[data-route^="customer-list"] .custom-email-suggestions-container {
  position: relative;
  width: 100%;
}

[data-route^="customer-list"] .custom-email-suggestions-dropdown {
  position: absolute;
  top: 4px;
  left: 0;
  width: 100%;
  max-height: 200px;
  overflow-y: auto;
  background: var(--surface, #ffffff);
  border: 1px solid var(--border-color, rgba(0, 0, 0, 0.1));
  border-radius: 8px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.08);
  z-index: 1050;
  display: none;
  animation: dropdownSlide 0.2s ease-out;
}

[data-route^="customer-list"] .custom-email-suggestion-item {
  padding: 8px 12px;
  font-size: 13px;
  color: var(--text, #111827);
  cursor: pointer;
  transition: background 0.15s ease;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

[data-route^="customer-list"] .custom-email-suggestion-item:hover,
[data-route^="customer-list"] .custom-email-suggestion-item.active {
  background: var(--surface-2, #f3f4f6);
  color: var(--accent, #3b7ef8);
}

[data-route^="customer-list"] .custom-email-suggestion-email {
  font-weight: 500;
}

[data-route^="customer-list"] .custom-email-suggestion-desc {
  font-size: 11px;
  color: var(--muted, #9ca3af);
}

@keyframes tagAppear {
  from {
    transform: scale(0.85);
    opacity: 0;
  }

  to {
    transform: scale(1);
    opacity: 1;
  }
}

@keyframes dropdownSlide {
  from {
    transform: translateY(-8px);
    opacity: 0;
  }

  to {
    transform: translateY(0);
    opacity: 1;
  }
}

/* Force email body alignment to left */
[data-route^="customer-list"] .email-message-body {
  font-size: 13px;
  color: #334155;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  padding: 10px 12px;
  margin-top: 4px;
  word-break: break-word;
  white-space: nowrap;
  line-height: 1.5;
  width: 100%;
}

[data-route^="customer-list"] .email-message-body * {
  text-align: left !important;
}

/* Prevent double checkmark/tick on checkboxes in customer list page */
[data-route^="customer-list"] input[type="checkbox"] {
  appearance: checkbox !important;
  -webkit-appearance: checkbox !important;
  background-image: none !important;
}

[data-route^="customer-list"] input[type="checkbox"]::after,
[data-route^="customer-list"] input[type="checkbox"]::before {
  content: none !important;
  display: none !important;
}

/* Responsive Grid for Wizard Reviews */
.cust-review-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
}

@media (min-width: 576px) {
  .cust-review-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

/* Responsive Grid for Addresses */
.cust-address-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 20px;
}

@media (min-width: 768px) {
  .cust-address-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

/* Average Revenue Cycle Split Layout */
.cust-stat-info .val-split {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 4px;
}

.cust-stat-info .split-box {
  display: flex;
  flex-direction: column;
  flex: 1;
}

.cust-stat-info .split-lbl {
  font-size: 9px;
  text-transform: uppercase;
  color: var(--cust-ink-soft);
  margin-bottom: 2px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.cust-stat-info .split-val {
  font-size: 13px;
  font-weight: 700;
  color: var(--cust-ink);
  white-space: nowrap;
}

.cust-stat-info .split-divider {
  width: 1px;
  align-self: stretch;
  background-color: var(--cust-line-soft);
}

/* ── 5-Year Billing Trend Visualizations ──────────────────────────────────── */
.cust-five-year-card {
  background: var(--cust-surface, #ffffff);
  border: 1px solid var(--cust-line, #e2e8f0);
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03);
}

.cust-five-year-layout {
  display: flex;
  flex-direction: row;
  /* gap: 32px;
  align-items: center; */
  gap: 10px;
  justify-content: space-between;
}

@media (max-width: 768px) {
  .cust-five-year-layout {
    flex-direction: column;
    align-items: stretch;
    gap: 24px;
  }
}

.cust-five-year-stats {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 16px;
  /* min-width: 240px; */
}

.cust-five-year-stat-item {
  background: #f8fafc;
  border: 1px solid #f1f5f9;
  border-radius: 8px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  transition: transform 0.2s, box-shadow 0.2s;
}

.cust-five-year-stat-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
}

.cust-five-year-stat-label {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--cust-ink-soft, #64748b);
}

.cust-five-year-stat-value {
  font-size: 20px;
  font-weight: 700;
  color: var(--cust-ink, #0f172a);
}

.cust-five-year-stat-subtext {
  font-size: 11px;
  color: var(--cust-ink-soft, #64748b);
}

.cust-five-year-chart-container {
  flex: 2;
  display: flex;
  justify-content: center;
  align-items: flex-end;
  min-width: 0;
  width: 100%;
}

.cust-five-year-chart-wrapper {
  width: 100%;
  padding-top: 20px;
  overflow-x: auto;
}

.cust-five-year-chart {
  display: flex;
  justify-content: space-around;
  align-items: flex-end;
  gap: 16px;
  height: 240px;
  padding: 40px 12px 12px;
  border-bottom: 2px solid var(--cust-line-soft, #f1f5f9);
  min-width: 320px;
}

.cust-five-year-bar-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  flex: 1;
  max-width: 80px;
  position: relative;
}

.cust-five-year-bar-val {
  font-size: 10px;
  font-weight: 700;
  color: var(--cust-ink, #0f172a);
  white-space: nowrap;
  margin-bottom: 2px;
  background: #f1f5f9;
  padding: 2px 6px;
  border-radius: 4px;
  border: 1px solid #e2e8f0;
  opacity: 0.9;
  transition: opacity 0.2s, transform 0.2s;
}

.cust-five-year-bar-col:hover .cust-five-year-bar-val {
  opacity: 1;
  transform: scale(1.05);
  background: #ffffff;
  border-color: var(--cust-primary, #6366f1);
  box-shadow: 0 4px 6px -1px rgba(99, 102, 241, 0.1);
}

.cust-five-year-bar {
  width: 100%;
  border-radius: 6px 6px 0 0;
  background: linear-gradient(180deg, var(--cust-primary, #6366f1) 0%, #4f46e5 100%);
  transition: height 0.8s cubic-bezier(0.34, 1.56, 0.64, 1);
  opacity: 0.9;
  min-height: 4px;
  box-shadow: 0 4px 6px -1px rgba(99, 102, 241, 0.15);
}

.cust-five-year-bar-col:hover .cust-five-year-bar {
  opacity: 1;
  filter: brightness(1.05);
  box-shadow: 0 10px 15px -3px rgba(99, 102, 241, 0.3);
}

.cust-five-year-bar-lbl {
  font-size: 11px;
  font-weight: 600;
  color: var(--cust-ink, #0f172a);
  white-space: nowrap;
  margin-top: 4px;
}

/* Saved Filters Styling */
.saved-filter-item {
  border-radius: 4px;
  transition: background-color 0.2s ease;
}

.saved-filter-item:hover {
  background-color: var(--cust-line-soft, #f0f2f9);
}

.saved-filter-item .filter-name-link {
  color: var(--cust-ink, #1f2937);
  font-weight: 500;
  text-decoration: none;
}

.saved-filter-item .filter-name-link:hover {
  color: var(--cust-primary, #6366f1);
  text-decoration: none;
}

.saved-filter-item .delete-saved-filter {
  opacity: 0.6;
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.saved-filter-item:hover .delete-saved-filter {
  opacity: 1;
}

.saved-filter-item .delete-saved-filter:hover {
  color: var(--cust-danger, #ef4444) !important;
  transform: scale(1.15);
}