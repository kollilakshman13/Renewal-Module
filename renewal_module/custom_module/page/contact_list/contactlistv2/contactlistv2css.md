/* ============================================================
   PAGE-LEVEL LAYOUT: hide Frappe chrome on contact-list
   ============================================================ */
[data-route^="contact-list"] .sticky-top,
[data-route^="contact-list"] .page-head,
[data-route^="contact-list"] .body-sidebar-container {
  display: none !important;
}

[data-route^="contact-list"] .layout-main,
[data-route^="contact-list"] .layout-main-section-wrapper,
[data-route^="contact-list"] .container,
[data-route^="contact-list"] .container-fluid,
[data-route^="contact-list"] .container-lg,
[data-route^="contact-list"] .container-md,
[data-route^="contact-list"] .container-sm,
[data-route^="contact-list"] .container-xl,
[data-route^="contact-list"] .container-xxl {
  max-width: 100% !important;
  padding: 0 !important;
}

[data-route^="contact-list"] .layout-main {
  background: #F3F4F6;
  margin: 0 !important;
  width: 100%;
}

/* ============================================================
   DESIGN SYSTEM — scoped to .ct-root
   ============================================================ */
.ct-root {
  --ct-bg:          #f4f6fb;
  --ct-surface:     #fff;
  --ct-ink:         #15162b;
  --ct-ink-soft:    #5b607c;
  --ct-ink-faint:   #9297b4;
  --ct-line:        #e7e9f3;
  --ct-primary:     #3b7ef8;
  --ct-primary-soft:#eef4ff;
  --ct-good:        #17a673;
  --ct-good-soft:   #e6f6ef;
  --ct-warn:        #d8941f;
  --ct-danger:      #e0482f;
  --ct-shadow:      0 1px 2px rgba(21,22,43,.04), 0 8px 24px rgba(21,22,43,.06);
  --ct-r:           14px;
  --ct-r-sm:        10px;
  font-family: "DM Sans", system-ui, sans-serif;
  color: var(--ct-ink);
  -webkit-font-smoothing: antialiased;
  line-height: 1.45;
  /* background: var(--ct-bg); */
  min-height: 100vh;
  /* padding: 28px 32px; */
}

.ct-root * {
  box-sizing: border-box;
}

.ct-root button {
  font-family: inherit;
  cursor: pointer;
  border: none;
  /* background: none; */
}

.ct-root input,
.ct-root select,
.ct-root textarea {
  font-family: inherit;
  font-size: 13.5px;
}

/* ============================================================
   LIST VIEW
   ============================================================ */
#ct-list-view {
  padding: 0;
}

/* Page header */
.ct-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 24px;
}

.ct-head h1 {
  font-size: 26px;
  font-weight: 800;
  font-family: 'DM Sans', sans-serif;
  margin: 0 0 4px;
  color: var(--ct-ink);
}

.ct-sub {
  font-size: 13.5px;
  color: var(--ct-ink-soft);
}

/* Stats bar */
.ct-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px;
  margin-bottom: 24px;
}

.ct-stat {
  background: var(--ct-surface);
  border: 1px solid var(--ct-line);
  border-radius: var(--ct-r-sm);
  padding: 16px 20px;
  box-shadow: var(--ct-shadow);
}

.ct-stat-k {
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: .5px;
  color: var(--ct-ink-faint);
  margin-bottom: 6px;
}

.ct-stat-v {
  font-size: 26px;
  font-weight: 800;
  font-family: 'DM Sans', sans-serif;
  color: var(--ct-primary);
}

/* ============================================================
   CONTROLS WRAPPER (replaces ct-toolbar, ct-adv-filters, ct-chip)
   ============================================================ */
[data-route^="contact-list"] .controls-wrapper {
  padding: 4px 0;
  margin-bottom: 12px;
}

[data-route^="contact-list"] .controls {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  /* align-items: center; */
}

/* Left controls */
[data-route^="contact-list"] .left-controls {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

[data-route^="contact-list"] .left-controls .control-select {
  width: 150px;
  flex: 0 0 150px;
  padding: 6px 32px 6px 10px;
  font-size: 13.5px;
  border-radius: 8px;
  border: 1px solid var(--ct-line);
  background-color: var(--ct-surface);
  color: var(--ct-ink);
  outline: none;
  appearance: none;
  -webkit-appearance: none;
  -moz-appearance: none;
  font-family: inherit;
  cursor: pointer;
}

[data-route^="contact-list"] .left-controls select.control-select {
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24'%3E%3Cpath fill='%239ca3af' d='M7 10l5-5 5 5H7zm0 4h10l-5 5-5-5z'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 10px center;
  background-size: 12px;
}

[data-route^="contact-list"] .left-controls .control-select.placeholder {
  color: #9ca3af !important;
}

[data-route^="contact-list"] .left-controls .control-select:not(.placeholder) {
  color: var(--ct-ink) !important;
}

[data-route^="contact-list"] .left-controls .control-select option {
  color: #000 !important;
}

[data-route^="contact-list"] .left-controls .control-select:focus,
[data-route^="contact-list"] .left-controls .control-select:active,
[data-route^="contact-list"] .left-controls .control-select:focus-visible {
  outline: none;
  border-color: var(--ct-primary);
  box-shadow: 0 0 0 3px rgba(59,126,248,.12);
}

/* Right controls */
[data-route^="contact-list"] .right-controls {
  display: flex;
  align-items: center;
  gap: 10px;
  height: fit-content;
}

[data-route^="contact-list"] .filter-actions .btn {
  display: flex;
  align-items: center;
  gap: 6px;
  background: var(--ct-surface);
  border: 1px solid var(--ct-line);
  font-size: 13px;
  color: var(--ct-ink);
}

[data-route^="contact-list"] .filter-actions .btn:hover {
  background: #f0f2f9;
}

[data-route^="contact-list"] .filter-actions .button-label {
  font-size: 13px;
}

[data-route^="contact-list"] #actions-dropdown .btn {
  font-size: 13px;
  background: var(--ct-surface);
  border: 1px solid var(--ct-line);
}

/* Filter popover */
[data-route^="contact-list"] .filter-area .empty-filters {
  display: none !important;
}

/* Responsive controls */
@media (max-width: 991px) {
  [data-route^="contact-list"] .controls {
    gap: 10px;
  }
}

@media (max-width: 767px) {
  [data-route^="contact-list"] .controls {
    flex-direction: column;
    align-items: stretch;
  }

  [data-route^="contact-list"] .left-controls,
  [data-route^="contact-list"] .right-controls {
    width: 100%;
    justify-content: space-between;
  }

  [data-route^="contact-list"] .left-controls {
    gap: 8px;
  }

  [data-route^="contact-list"] .left-controls .control-select {
    width: 100%;
    max-width: 100%;
    flex: 1 1 100%;
  }
}

/* ============================================================
   BUTTONS (used by wizard and primary actions)
   ============================================================ */
.ct-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 500;
  background: var(--ct-surface);
  border: 1px solid var(--ct-line);
  color: var(--ct-ink);
  cursor: pointer;
  transition: background .15s, box-shadow .15s;
  white-space: nowrap;
}

.ct-btn:hover {
  background: #f0f2f9;
}

.ct-btn-pri {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 18px;
  border-radius: 8px;
  font-size: 13.5px;
  font-weight: 600;
  background: var(--ct-primary);
  border: none;
  color: #fff;
  cursor: pointer;
  transition: background .15s, box-shadow .15s;
  white-space: nowrap;
}

.ct-btn-pri:hover {
  background: #2563c4;
  box-shadow: 0 4px 12px rgba(59,126,248,.28);
}

.ct-btn-ghost {
  background: transparent;
  border-color: transparent;
  color: var(--ct-ink-soft);
}

.ct-btn-ghost:hover {
  color: var(--ct-danger);
  background: transparent;
}

/* Table */
.ct-table {
  background: var(--ct-surface);
  border: 1px solid var(--ct-line);
  border-radius: var(--ct-r);
  overflow: hidden;
  box-shadow: var(--ct-shadow);
}

.ct-trow {
  display: grid;
  grid-template-columns: 1.2fr 1.4fr 1fr 1.2fr 110px;
  gap: 16px;
  padding: 12px 18px;
  border-bottom: 1px solid var(--ct-line);
  align-items: center;
  cursor: pointer;
  transition: background .12s;
}

.ct-person-details {
  min-width: 0;
  overflow: hidden;
  flex: 1;
}

.ct-trow:last-child {
  border-bottom: none;
}

.ct-trow:hover:not(.ct-trow-hd) {
  background: #f8faff;
}

@keyframes ct-shimmer {
  0% { background-position: -200% 0; }
  100% { background-position: 200% 0; }
}

.ct-skeleton-bar {
  border-radius: 4px;
  background: linear-gradient(90deg, #f0f2f5 25%, #e2e8f0 50%, #f0f2f5 75%);
  background-size: 200% 100%;
  animation: ct-shimmer 1.4s ease-in-out infinite;
}

.ct-skeleton-pulse {
  background: linear-gradient(90deg, #f0f2f5 25%, #e2e8f0 50%, #f0f2f5 75%) !important;
  background-size: 200% 100%;
  animation: ct-shimmer 1.4s ease-in-out infinite;
}

.ct-trow-hd {
  background: #fafbfe;
  cursor: default;
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: .5px;
  color: var(--ct-ink-faint);
  border-bottom: 1px solid var(--ct-line);
}

/* Person cell */
.ct-person {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.ct-av {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 13px;
  font-weight: 700;
  flex-shrink: 0;
  background: var(--ct-primary);
  overflow: hidden;
}

.ct-av img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 50%;
}

.ct-av-lg {
  width: 52px;
  height: 52px;
  font-size: 18px;
}

.ct-nm {
  font-weight: 600;
  font-size: 14px;
  color: var(--ct-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ct-ds {
  font-size: 12px;
  color: var(--ct-ink-soft);
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ct-cell {
  font-size: 13.5px;
  color: var(--ct-ink-soft);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ct-link-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 500;
  background: var(--ct-primary-soft);
  color: var(--ct-primary);
}

.ct-badge-unlinked {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 500;
  background: #f3f4f6;
  color: var(--ct-ink-faint);
}

.ct-badge-supplier {
  background: var(--ct-good-soft);
  color: var(--ct-good);
}

.c-status {
  display: inline-flex;
  align-items: center;
}

.badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: .25px;
}

.badge.bg-success {
  background: var(--ct-good-soft) !important;
  color: var(--ct-good) !important;
}

.badge.bg-info {
  background: var(--ct-primary-soft) !important;
  color: var(--ct-primary) !important;
}

.badge.bg-secondary {
  background: #f3f4f6 !important;
  color: var(--ct-ink-soft) !important;
}

.badge.bg-warning {
  background: #fef3c7 !important;
  color: #d97706 !important;
}

/* Load more */
.ct-loadmore-wrap {
  display: flex;
  justify-content: center;
  margin-top: 20px;
}

/* ============================================================
   DETAIL VIEW
   ============================================================ */
#ct-detail-view {
  width: 100%;
}

.ct-back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13.5px;
  color: var(--ct-primary);
  cursor: pointer;
  margin-bottom: 20px;
  font-weight: 500;
}

.ct-back:hover {
  text-decoration: underline;
}

.ct-dgrid {
  display: grid;
  grid-template-columns: 1fr 320px;
  gap: 20px;
  align-items: start;
}

.ct-hero {
  background: var(--ct-surface);
  border: 1px solid var(--ct-line);
  border-radius: var(--ct-r);
  padding: 28px;
  box-shadow: var(--ct-shadow);
}

.ct-hero-top {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 24px;
}

.ct-hero-info {
  flex: 1;
  min-width: 0;
}

.ct-hero-info h2 {
  font-size: 22px;
  font-weight: 800;
  font-family: 'DM Sans', sans-serif;
  margin: 0 0 6px;
}

.ct-role {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13.5px;
  color: var(--ct-ink-soft);
  flex-wrap: wrap;
}

.ct-badge-primary {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  background: #fff8e1;
  color: #d48b00;
}

.ct-hero-acts {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}

.ct-sec {
  border-top: 1px solid var(--ct-line);
  padding-top: 20px;
  margin-top: 20px;
}

.ct-sec h3 {
  font-size: 13px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: .5px;
  color: var(--ct-ink-faint);
  margin: 0 0 14px;
  display: flex;
  align-items: center;
  gap: 6px;
}

/* Contact methods */
.ct-method {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border: 1px solid var(--ct-line);
  border-radius: var(--ct-r-sm);
  margin-bottom: 8px;
  background: #fafbfe;
}

.ct-method-icon {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: var(--ct-primary-soft);
  color: var(--ct-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  flex-shrink: 0;
}

.ct-method-val {
  font-size: 14px;
  font-weight: 500;
  color: var(--ct-ink);
}

.ct-method-lbl {
  font-size: 12px;
  color: var(--ct-ink-faint);
  margin-top: 1px;
}

.ct-badge-pr {
  margin-left: auto;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  background: var(--ct-primary-soft);
  color: var(--ct-primary);
}

/* Linked docs */
.ct-linkrow {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border: 1px solid var(--ct-line);
  border-radius: var(--ct-r-sm);
  margin-bottom: 8px;
  background: #fafbfe;
}

.ct-link-icon {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: var(--ct-primary-soft);
  color: var(--ct-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  flex-shrink: 0;
}

.ct-link-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--ct-ink);
}

.ct-link-doctype {
  font-size: 12px;
  color: var(--ct-ink-faint);
  margin-top: 1px;
}

/* KV details */
.ct-kv {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px 16px;
}

.ct-kv .k {
  font-size: 12px;
  color: var(--ct-ink-faint);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: .4px;
  margin-bottom: 2px;
}

.ct-kv .v {
  font-size: 14px;
  color: var(--ct-ink);
  font-weight: 500;
}

/* Address */
.ct-addr {
  font-size: 13.5px;
  color: var(--ct-ink-soft);
  line-height: 1.7;
}

/* Sidebar */
.ct-side {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.ct-card {
  background: var(--ct-surface);
  border: 1px solid var(--ct-line);
  border-radius: var(--ct-r);
  padding: 20px;
  box-shadow: var(--ct-shadow);
}

.ct-card h3 {
  font-size: 13px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: .5px;
  color: var(--ct-ink-faint);
  margin: 0 0 12px;
}

.ct-mini {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 0;
  border-bottom: 1px solid var(--ct-line);
}

.ct-mini:last-child {
  border-bottom: none;
}

.ct-mini-l {
  font-size: 13px;
  color: var(--ct-ink-soft);
}

.ct-mini-r {
  font-size: 15px;
  font-weight: 700;
  color: var(--ct-ink);
}

.ct-mini-date {
  font-size: 13px;
  font-weight: 500;
  color: var(--ct-ink-soft);
}

/* ============================================================
   WIZARD OVERLAY
   ============================================================ */
.ct-ov {
  display: none;
  margin: 0 auto;
}

.ct-ov.show {
  display: block;
}

.ct-wiz {
  background: var(--ct-surface);
  border: 1px solid var(--ct-line);
  border-radius: var(--ct-r);
  width: 100%;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  box-shadow: var(--ct-shadow);
  overflow: visible;
}

.ct-wiz-h {
  padding: 24px 28px 0;
  border-bottom: 1px solid var(--ct-line);
}

.ct-wiz-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.ct-wiz-title-row h2 {
  font-size: 20px;
  font-weight: 800;
  font-family: 'DM Sans', sans-serif;
  margin: 0;
}

.ct-wiz-close {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  color: var(--ct-ink-soft);
  cursor: pointer;
  transition: background .15s;
}

.ct-wiz-close:hover {
  background: var(--ct-line);
}

/* Steps */
.ct-steps {
  display: flex;
  gap: 0;
  margin-bottom: -1px;
}

.ct-step {
  flex: 1;
  padding: 12px 8px 14px;
  text-align: center;
  cursor: pointer;
  border-bottom: 3px solid transparent;
  transition: all .15s;
}

.ct-step-bar {
  display: none;
}

.ct-step-lb {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--ct-ink-faint);
}

.ct-step-active .ct-step-lb {
  color: var(--ct-primary);
  font-weight: 700;
}

.ct-step-active {
  border-bottom-color: var(--ct-primary);
}

.ct-step-done .ct-step-lb {
  color: var(--ct-good);
}

.ct-step-done {
  border-bottom-color: var(--ct-good);
}

/* Wizard body */
.ct-wiz-b {
  flex: 1;
  overflow: visible;
  padding: 24px 28px;
}

.ct-pane {
  display: none;
}

.ct-pane-show {
  display: block;
}

/* Form grid */
.ct-fgrid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px 18px;
}

.ct-f {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.ct-f-full {
  grid-column: span 2;
}

.ct-f label {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ct-ink-soft);
  text-transform: uppercase;
  letter-spacing: .4px;
}

.ct-f input,
.ct-f select {
  padding: 9px 12px;
  border-radius: 8px;
  border: 1px solid var(--ct-line);
  font-size: 13.5px;
  color: var(--ct-ink);
  outline: none;
  background: var(--ct-surface);
}

.ct-f input:focus,
.ct-f select:focus {
  border-color: var(--ct-primary);
  box-shadow: 0 0 0 3px rgba(59,126,248,.12);
}

.ct-req {
  color: var(--ct-danger);
  margin-left: 2px;
}

.ct-hint {
  font-size: 12.5px;
  color: var(--ct-ink-faint);
  margin: -4px 0 12px;
}

/* Group labels */
.ct-grouplab {
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: .5px;
  color: var(--ct-ink-faint);
  margin-bottom: 10px;
}

.ct-grouplab-mt {
  margin-top: 20px;
}

/* Repeatable rows */
.ct-rep {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 8px;
}

.ct-repItem {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #fafbfe;
  border: 1px solid var(--ct-line);
  border-radius: 8px;
  padding: 8px 12px;
}

.ct-repItem input {
  flex: 1;
  border: none;
  background: transparent;
  outline: none;
  font-size: 13.5px;
  color: var(--ct-ink);
}

.ct-repItem .rep-link-doctype-wrapper,
.ct-repItem .rep-link-name-wrapper {
  margin-bottom: 0 !important;
}

.ct-repItem .frappe-control {
  margin-bottom: 0 !important;
}

.ct-repItem .form-group {
  margin-bottom: 0 !important;
}

.ct-repItem .control-input-wrapper {
  margin-bottom: 0 !important;
}

.ct-repItem .form-control {
  height: 38px !important;
  border: 1px solid var(--ct-line) !important;
  border-radius: 8px !important;
  font-size: 13.5px !important;
  background-color: #fff !important;
}

.ct-rep-email {
  flex: 1;
}

.ct-rep-pre {
  width: 100px;
  padding: 5px 8px;
  border-radius: 6px;
  border: 1px solid var(--ct-line);
  font-size: 12.5px;
  background: var(--ct-surface);
  color: var(--ct-ink);
  outline: none;
  flex-shrink: 0;
}

.ct-rep-pre-lg {
  width: 128px;
}

.ct-pcheck {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  color: var(--ct-ink-soft);
  white-space: nowrap;
  cursor: pointer;
}

.ct-repItem .ti-x {
  cursor: pointer;
  color: var(--ct-ink-faint);
  font-size: 14px;
}

.ct-repItem .ti-x:hover {
  color: var(--ct-danger);
}

.ct-add {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 13px;
  color: var(--ct-primary);
  background: none;
  border: none;
  padding: 4px 0;
  cursor: pointer;
  font-weight: 500;
}

.ct-add:hover {
  text-decoration: underline;
}

/* Flags (checkboxes) */
.ct-flags {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ct-flag {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--ct-line);
  border-radius: var(--ct-r-sm);
  cursor: pointer;
  background: #fafbfe;
  transition: background .12s, border-color .12s;
}

.ct-flag:hover {
  border-color: var(--ct-primary);
  background: var(--ct-primary-soft);
}

.ct-flag input[type="checkbox"] {
  margin-top: 3px;
  width: 16px;
  height: 16px;
  cursor: pointer;
  accent-color: var(--ct-primary);
  flex-shrink: 0;
}

.ct-flag-t {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--ct-ink);
}

.ct-flag-d {
  font-size: 12.5px;
  color: var(--ct-ink-soft);
  margin-top: 2px;
}

/* Review step */
.ct-rev-header {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 18px;
}

.ct-rev-name {
  font-size: 18px;
  font-weight: 800;
  font-family: 'DM Sans', sans-serif;
  color: var(--ct-ink);
}

.ct-rev-role {
  font-size: 13px;
  color: var(--ct-ink-soft);
  margin-top: 3px;
}

.ct-rev .rrow {
  display: flex;
  justify-content: space-between;
  padding: 9px 0;
  border-bottom: 1px solid var(--ct-line);
  font-size: 13.5px;
}

.ct-rev .rrow:last-child {
  border-bottom: none;
}

.ct-rev .rrow .k {
  color: var(--ct-ink-soft);
  font-weight: 500;
}

.ct-rev .rrow .v {
  color: var(--ct-ink);
  font-weight: 600;
  text-align: right;
  max-width: 60%;
}

/* Wizard footer */
.ct-wiz-f {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 28px;
  border-top: 1px solid var(--ct-line);
  background: #fafbfe;
}

.ct-wiz-stat {
  font-size: 13px;
  color: var(--ct-ink-faint);
  font-weight: 500;
}

.ct-wiz-btns {
  display: flex;
  gap: 8px;
}

/* ============================================================
   RESPONSIVE
   ============================================================ */
@media (max-width: 1024px) {
  /* .ct-root {
    padding: 20px 18px;
  } */

  .ct-stats {
    grid-template-columns: repeat(2, 1fr);
  }

  .ct-dgrid {
    grid-template-columns: 1fr;
  }

  .ct-side {
    flex-direction: row;
    flex-wrap: wrap;
  }

  .ct-card {
    flex: 1;
    min-width: 240px;
  }
}

@media (max-width: 640px) {
  /* .ct-root {
    padding: 14px 12px;
  } */

  .ct-stats {
    grid-template-columns: 1fr 1fr;
  }

  .ct-fgrid {
    grid-template-columns: 1fr;
  }

  .ct-f-full {
    grid-column: span 1;
  }

  .ct-trow {
    grid-template-columns: 1fr 1fr 90px;
    gap: 12px;
  }

  .h-mail,
  .h-phone {
    display: none;
  }
}

/* Prevent multiple checkmarks/ticks on checkboxes */
[data-route^="contact-list"] input[type="checkbox"] {
  appearance: checkbox !important;
  -webkit-appearance: checkbox !important;
  background-image: none !important;
}
[data-route^="contact-list"] input[type="checkbox"]::after,
[data-route^="contact-list"] input[type="checkbox"]::before {
  content: none !important;
  display: none !important;
}

/* inline editable fields */
.ct-ed {
  border-radius: 5px;
  cursor: pointer;
  transition: background 0.12s, box-shadow 0.12s;
  display: inline-block;
  padding: 1px 4px;
}

.ct-ed:hover {
  background: var(--ct-primary-soft, #eef2ff);
  box-shadow: 0 0 0 3px var(--ct-primary-soft, #eef2ff);
}

/* ============================================================
   MODERN PREMIUM DIALOG STYLE OVERRIDES
   ============================================================ */
.modal-content {
  border-radius: 16px !important;
  border: 1px solid var(--ct-line, #e7e9f3) !important;
  box-shadow: 0 10px 30px rgba(0,0,0,0.08) !important;
  font-family: "DM Sans", system-ui, sans-serif !important;
}

.modal-header {
  border-bottom: 1px solid var(--ct-line, #e7e9f3) !important;
  padding: 16px 24px !important;
  background: #fcfdfe !important;
  border-top-left-radius: 16px !important;
  border-top-right-radius: 16px !important;
}

.modal-title {
  font-size: 16px !important;
  font-weight: 700 !important;
  color: var(--ct-ink, #15162b) !important;
}

.modal-body {
  padding: 24px !important;
}

.modal-footer {
  border-top: 1px solid var(--ct-line, #e7e9f3) !important;
  padding: 14px 24px !important;
  background: #fcfdfe !important;
  border-bottom-left-radius: 16px !important;
  border-bottom-right-radius: 16px !important;
}

/* Form fields styling inside modal */
.modal-body .form-group {
  margin-bottom: 18px !important;
}

.modal-body label {
  font-size: 12px !important;
  font-weight: 600 !important;
  text-transform: uppercase !important;
  letter-spacing: 0.5px !important;
  color: var(--ct-ink-soft, #5b607c) !important;
  margin-bottom: 6px !important;
}

.modal-body input[type="text"],
.modal-body input[type="email"],
.modal-body input[type="tel"],
.modal-body input[type="date"],
.modal-body select,
.modal-body textarea {
  height: 38px !important;
  border-radius: 8px !important;
  border: 1px solid var(--ct-line, #e7e9f3) !important;
  font-size: 13.5px !important;
  color: var(--ct-ink, #15162b) !important;
  padding: 8px 12px !important;
  box-shadow: none !important;
  transition: border-color 0.15s, box-shadow 0.15s !important;
}

.modal-body input:focus,
.modal-body select:focus,
.modal-body textarea:focus {
  border-color: var(--ct-primary, #3b7ef8) !important;
  box-shadow: 0 0 0 3px var(--ct-primary-soft, #eef4ff) !important;
}

/* Modal Buttons */
.modal-footer .btn {
  height: 36px !important;
  border-radius: 8px !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 0 16px !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
}

.modal-footer .btn-primary {
  background-color: var(--ct-primary, #3b7ef8) !important;
  border-color: var(--ct-primary, #3b7ef8) !important;
  color: white !important;
  background-image: none !important;
}

.modal-footer .btn-primary:hover {
  background-color: #2566df !important;
  border-color: #2566df !important;
}

.modal-footer .btn-default {
  background-color: white !important;
  border: 1px solid var(--ct-line, #e7e9f3) !important;
  color: var(--ct-ink-soft, #5b607c) !important;
  background-image: none !important;
}

.modal-footer .btn-default:hover {
  background-color: #f8f9fa !important;
}