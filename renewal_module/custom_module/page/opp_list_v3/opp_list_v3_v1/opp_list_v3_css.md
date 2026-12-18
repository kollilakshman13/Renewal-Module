[data-route^="opp-list-v3"] .sticky-top,
[data-route^="opp-list-v3"] .page-head,
[data-route^="opp-list-v3"] .body-sidebar-container {
    display: none !important;
}

[data-route^="opp-list-v3"] .layout-main,
[data-route^="opp-list-v3"] .layout-main-section-wrapper,
[data-route^="opp-list-v3"] .container,
[data-route^="opp-list-v3"] .container-fluid,
[data-route^="opp-list-v3"] .container-lg,
[data-route^="opp-list-v3"] .container-md,
[data-route^="opp-list-v3"] .container-sm,
[data-route^="opp-list-v3"] .container-xl,
[data-route^="opp-list-v3"] .container-xxl {
    max-width: 100% !important;
    padding: 0 !important;
}




[data-route^="opp-list-v3"] .olv3 {
    --ink: #161a33;
    --muted: #6b7190;
    --line: #e6e9f2;
    --bg: #f6f8fc;
    --brand: #2f4de0;
    font-family: "DM Sans", system-ui, sans-serif;
    font-size: 12px;
    color: var(--ink);
    background: var(--bg);
    min-height: 100vh;
    container-type: inline-size;
    container-name: olv3;
}

[data-route^="opp-list-v3"] .olv3-wrap {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 360px;
    gap: 12px;
    padding: 10px 16px 16px;
    align-items: start;
}

[data-route^="opp-list-v3"] .olv3-main,
[data-route^="opp-list-v3"] .olv3-side {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
}

[data-route^="opp-list-v3"] .olv3-card {
    background: #fff;
    border: 1px solid var(--line);
    border-radius: 12px;
    padding: 12px 14px;
    min-width: 0;
    box-sizing: border-box;
}

[data-route^="opp-list-v3"] .olv3-crumb {
    height: 32px;
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--muted);
}

[data-route^="opp-list-v3"] .olv3-crumb a {
    color: var(--muted);
    cursor: pointer;
    text-decoration: none;
    font-weight: 500;
}

[data-route^="opp-list-v3"] .olv3-crumb a:hover {
    color: var(--brand);
    text-decoration: underline;
}

[data-route^="opp-list-v3"] .olv3-crumb b {
    color: var(--ink);
}

[data-route^="opp-list-v3"] .olv3-hero {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    padding: 14px 16px;
}

[data-route^="opp-list-v3"] .olv3-hero-left {
    display: flex;
    align-items: center;
    gap: 14px;
    min-width: 0;
    flex: 1 1 auto;
}

[data-route^="opp-list-v3"] .olv3-hero-info {
    min-width: 0;
    flex: 1 1 auto;
}

[data-route^="opp-list-v3"] .olv3-av {
    width: 52px;
    height: 52px;
    border-radius: 12px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--brand);
    color: #fff;
    font-family: Syne, sans-serif;
    font-size: 20px;
    font-weight: 700;
}

[data-route^="opp-list-v3"] .olv3-hero h2 {
    margin: 0;
    font-family: Syne, sans-serif;
    font-size: 19px;
    font-weight: 700;
}

[data-route^="opp-list-v3"] .olv3-hero h2 a:hover,
[data-route^="opp-list-v3"] .olv3-meta a:hover {
    color: var(--brand) !important;
    text-decoration: underline !important;
}

[data-route^="opp-list-v3"] .olv3-hero-subj {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    margin-top: 3px;
    margin-bottom: 2px;
    font-size: 13.5px;
    font-weight: 600;
    line-height: 1.35;
    word-break: break-word;
    flex-wrap: wrap;
}

[data-route^="opp-list-v3"] .olv3-hero-subj-tag {
    display: inline-flex;
    align-items: center;
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.4px;
    padding: 2px 7px;
    border-radius: 5px;
    background: #eef2ff;
    color: #3b50df;
    border: 1px solid #dbe2fe;
    flex-shrink: 0;
}

[data-route^="opp-list-v3"] .olv3-hero-subj-val {
    color: #2a3050;
    font-weight: 600;
}

.olv3-hero-subj-val.editable,
[data-route^="opp-list-v3"] .olv3-hero-subj-val.editable {
    cursor: pointer;
    transition: color 0.15s ease;
}

.olv3-hero-subj-val.editable:hover,
[data-route^="opp-list-v3"] .olv3-hero-subj-val.editable:hover {
    color: #2563eb;
    text-decoration: underline;
}

.olv3-subj-edit-btn,
[data-route^="opp-list-v3"] .olv3-subj-edit-btn {
    width: 22px;
    height: 22px;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: #2563eb;
    border: 1px solid #bfdbfe;
    background: #eff6ff;
    border-radius: 6px;
    cursor: pointer;
    transition: background 0.15s, border-color 0.15s, color 0.15s, transform 0.1s;
}

.olv3-subj-edit-btn:hover,
[data-route^="opp-list-v3"] .olv3-subj-edit-btn:hover {
    background: #dbeafe;
    border-color: #93c5fd;
    color: #1d4ed8;
    transform: scale(1.05);
}

.olv3-btn-subj-save:hover,
[data-route^="opp-list-v3"] .olv3-btn-subj-save:hover {
    background: #1d4ed8 !important;
}

.olv3-btn-subj-cancel:hover,
[data-route^="opp-list-v3"] .olv3-btn-subj-cancel:hover {
    background: #e2e8f0 !important;
    color: #1e293b !important;
}

/* Team & Access Card */
.olv3-btn-reassign,
[data-route^="opp-list-v3"] .olv3-btn-reassign {
    transition: background-color 0.15s, border-color 0.15s, color 0.15s;
}

.olv3-btn-reassign:hover,
[data-route^="opp-list-v3"] .olv3-btn-reassign:hover {
    background: #dbeafe !important;
    border-color: #93c5fd !important;
    color: #1d4ed8 !important;
}

.olv3-ta-btn-add-person,
[data-route^="opp-list-v3"] .olv3-ta-btn-add-person {
    transition: background-color 0.15s, border-color 0.15s;
}

.olv3-ta-btn-add-person:hover,
[data-route^="opp-list-v3"] .olv3-ta-btn-add-person:hover {
    background: #eff6ff !important;
    border-color: #3b82f6 !important;
}

.olv3-ta-chip-close,
[data-route^="opp-list-v3"] .olv3-ta-chip-close {
    transition: transform 0.1s, opacity 0.15s;
}

.olv3-ta-chip-close:hover,
[data-route^="opp-list-v3"] .olv3-ta-chip-close:hover {
    transform: scale(1.15);
    opacity: 0.8;
}

.olv3-hero-reassign-btn:hover,
[data-route^="opp-list-v3"] .olv3-hero-reassign-btn:hover {
    background: #dbeafe !important;
    border-color: #93c5fd !important;
    color: #1d4ed8 !important;
    transform: scale(1.08);
}

.olv3-ta-view-list:hover,
[data-route^="opp-list-v3"] .olv3-ta-view-list:hover {
    text-decoration: underline !important;
    color: #1d4ed8 !important;
}

.olv3-ta-toggle-table:hover,
[data-route^="opp-list-v3"] .olv3-ta-toggle-table:hover {
    text-decoration: underline !important;
    color: #1d4ed8 !important;
}

.olv3-ta-segmented,
[data-route^="opp-list-v3"] .olv3-ta-segmented {
    display: inline-flex;
    align-items: center;
    background: #f1f5f9;
    border-radius: 8px;
    padding: 2px;
    gap: 2px;
}

.olv3-ta-seg-btn,
[data-route^="opp-list-v3"] .olv3-ta-seg-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    background: transparent;
    color: #64748b;
    border: 1px solid transparent;
    border-radius: 6px;
    padding: 3px 8px;
    font-size: 11px;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    transition: all 0.15s ease;
}

.olv3-ta-seg-btn:not(.active):hover,
[data-route^="opp-list-v3"] .olv3-ta-seg-btn:not(.active):hover {
    background: #e2e8f0 !important;
    color: #1e293b !important;
}

.olv3-ta-seg-btn.active,
[data-route^="opp-list-v3"] .olv3-ta-seg-btn.active {
    background: #ffffff !important;
    color: #1e40af !important;
    border: 1px solid #e2e8f0 !important;
    box-shadow: 0 1px 2px rgba(0,0,0,0.05) !important;
    font-weight: 600 !important;
}

/* Reassign Modal Styling */
.olv3-reassign-close:hover {
    background: #f1f5f9 !important;
    color: #0f172a !important;
    border-color: #cbd5e1 !important;
}

.olv3-reassign-cancel-btn:hover {
    background: #f8fafc !important;
    color: #0f172a !important;
}

.olv3-reassign-submit-btn:hover {
    background: #1d4ed8 !important;
}

@keyframes olv3FadeIn {
    from {
        opacity: 0;
        transform: translateY(-8px) scale(0.98);
    }
    to {
        opacity: 1;
        transform: translateY(0) scale(1);
    }
}

[data-route^="opp-list-v3"] .olv3-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 10px;
    margin-top: 5px;
    color: var(--muted);
}

[data-route^="opp-list-v3"] .olv3-meta .id {
    color: var(--brand);
    font-weight: 600;
}

[data-route^="opp-list-v3"] .olv3-hero-right {
    margin-left: auto;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 5px;
    text-align: right;
}

[data-route^="opp-list-v3"] .olv3-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    border-radius: 999px;
    padding: 2px 9px;
    font-size: 11px;
    font-weight: 700;
}

[data-route^="opp-list-v3"] .olv3-pill.stage {
    background: #fff1d6;
    color: #92400e;
}

[data-route^="opp-list-v3"] .olv3-pill.status {
    background: #e8edff;
    color: var(--brand);
}

[data-route^="opp-list-v3"] .olv3-close.late {
    color: #be123c;
    font-weight: 600;
}

[data-route^="opp-list-v3"] .olv3-kpis {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
}

@media (min-width: 1600px) {
    [data-route^="opp-list-v3"] .olv3-kpis {
        grid-template-columns: repeat(4, minmax(0, 1fr)) 150px 160px;
    }
}

[data-route^="opp-list-v3"] .olv3-kpi {
    border-radius: 10px;
    padding: 10px 14px;
    min-width: 0;
    overflow: hidden;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    justify-content: center;
}

[data-route^="opp-list-v3"] .olv3-kpi .v {
    font-family: "DM Sans", system-ui, sans-serif;
    font-size: clamp(14px, 1.3vw, 18px);
    font-weight: 700;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    line-height: 1.25;
}

[data-route^="opp-list-v3"] .olv3-kpi .l {
    color: var(--muted);
    margin-top: 3px;
    font-size: 11px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

[data-route^="opp-list-v3"] .olv3-tile {
    background: #fff;
    border: 1px solid var(--line);
    border-radius: 10px;
    padding: 8px 14px;
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    overflow: hidden;
    box-sizing: border-box;
}

[data-route^="opp-list-v3"] .olv3-tile .t {
    font-size: 11px;
    color: #4b5270;
    line-height: 1.3;
}

[data-route^="opp-list-v3"] .olv3-tile .t b {
    display: block;
    color: var(--ink);
}

[data-route^="opp-list-v3"] .olv3-shield {
    width: 34px;
    height: 38px;
    border-radius: 8px 8px 16px 16px;
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

[data-route^="opp-list-v3"] .olv3-hscore {
    font-size: 17px;
    font-weight: 700;
    color: var(--ink);
}

[data-route^="opp-list-v3"] .olv3-tag {
    display: inline-block;
    border-radius: 5px;
    padding: 0 6px;
    font-size: 10px;
    font-weight: 700;
}

[data-route^="opp-list-v3"] .olv3-empty,
[data-route^="opp-list-v3"] .olv3-loading {
    padding: 28px;
    text-align: center;
    color: var(--muted);
}




[data-route^="opp-list-v3"] .olv3-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 12px;
}

[data-route^="opp-list-v3"] .olv3-head b {
    font-size: 13px;
}

[data-route^="opp-list-v3"] .olv3-head .sub {
    color: var(--muted);
}

[data-route^="opp-list-v3"] .olv3-stage,
[data-route^="opp-list-v3"] #olv3-stage {
    position: relative;
    overflow: hidden;
}

[data-route^="opp-list-v3"] .olv3-stage-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    margin-bottom: 10px;
}

[data-route^="opp-list-v3"] .olv3-stage-title-wrap {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
}

[data-route^="opp-list-v3"] .olv3-stage-curr-pill {
    display: inline-flex;
    align-items: center;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;
    background: #fff1d6;
    color: #92400e;
}

[data-route^="opp-list-v3"] .olv3-stage-count {
    display: inline-flex;
    align-items: center;
    padding: 2px 7px;
    border-radius: 999px;
    font-size: 10.5px;
    font-weight: 600;
    background: #f1f3f9;
    color: #6b7190;
}

[data-route^="opp-list-v3"] .olv3-stage-head-right {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
}

[data-route^="opp-list-v3"] .olv3-stage-prob {
    font-size: 11px;
    color: var(--muted);
}

[data-route^="opp-list-v3"] .olv3-stage-nav-btns {
    display: inline-flex;
    align-items: center;
    gap: 4px;
}

[data-route^="opp-list-v3"] .olv3-snav-btn {
    width: 24px;
    height: 24px;
    border-radius: 6px;
    border: 1px solid #d5dbec;
    background: #fff;
    color: #4b5270;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    cursor: pointer;
    transition: all .15s ease;
}

[data-route^="opp-list-v3"] .olv3-snav-btn:hover:not(:disabled) {
    background: #f1f4fd;
    border-color: var(--brand);
    color: var(--brand);
}

[data-route^="opp-list-v3"] .olv3-snav-btn:disabled {
    opacity: 0.35;
    cursor: default;
    pointer-events: none;
}

/* Stepper scroll container with gradient fade shadows */
[data-route^="opp-list-v3"] .olv3-stage-scroll-container {
    position: relative;
    width: 100%;
    overflow: hidden;
}

[data-route^="opp-list-v3"] .olv3-stage-shadow-left,
[data-route^="opp-list-v3"] .olv3-stage-shadow-right {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 24px;
    pointer-events: none;
    z-index: 5;
    opacity: 0;
    transition: opacity .2s ease;
}

[data-route^="opp-list-v3"] .olv3-stage-shadow-left {
    left: 0;
    background: linear-gradient(to right, rgba(255,255,255,0.95), transparent);
}

[data-route^="opp-list-v3"] .olv3-stage-shadow-right {
    right: 0;
    background: linear-gradient(to left, rgba(255,255,255,0.95), transparent);
}

[data-route^="opp-list-v3"] .olv3-stage-scroll-container.can-scroll-left .olv3-stage-shadow-left {
    opacity: 1;
}

[data-route^="opp-list-v3"] .olv3-stage-scroll-container.can-scroll-right .olv3-stage-shadow-right {
    opacity: 1;
}

[data-route^="opp-list-v3"] .olv3-steps-wrap {
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    position: relative;
    padding: 6px 4px 10px;
    margin: 0;
    scroll-behavior: smooth;
}

[data-route^="opp-list-v3"] .olv3-steps-wrap::-webkit-scrollbar {
    height: 5px;
}
[data-route^="opp-list-v3"] .olv3-steps-wrap::-webkit-scrollbar-track {
    background: #f1f3f9;
    border-radius: 999px;
}
[data-route^="opp-list-v3"] .olv3-steps-wrap::-webkit-scrollbar-thumb {
    background: #cbd5e1;
    border-radius: 999px;
}

[data-route^="opp-list-v3"] .olv3-steps {
    display: flex;
    min-width: max-content;
    width: 100%;
    align-items: flex-start;
    margin: 0;
    padding: 0;
}

[data-route^="opp-list-v3"] .olv3-step {
    flex: 1 1 0;
    min-width: 78px;
    max-width: 140px;
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: 0 4px;
    box-sizing: border-box;
    cursor: pointer;
    transition: transform .15s ease;
}

[data-route^="opp-list-v3"] .olv3-step:hover {
    transform: translateY(-1px);
}

[data-route^="opp-list-v3"] .olv3-step::before {
    content: "";
    position: absolute;
    top: 10px;
    left: -50%;
    width: 100%;
    height: 2px;
    background: #e3e7f3;
    z-index: 1;
}

[data-route^="opp-list-v3"] .olv3-step:first-child::before {
    display: none;
}

[data-route^="opp-list-v3"] .olv3-step.done::before,
[data-route^="opp-list-v3"] .olv3-step.now::before {
    background: #10b981;
}

[data-route^="opp-list-v3"] .olv3-step.lost::before {
    background: #f87171;
}

[data-route^="opp-list-v3"] .olv3-dot {
    position: relative;
    z-index: 2;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 10px;
    font-weight: 700;
    background: #eef1f6;
    color: #8a90ad;
    transition: all .2s ease;
}

[data-route^="opp-list-v3"] .olv3-step.done .olv3-dot {
    background: #10b981;
    color: #fff;
}

[data-route^="opp-list-v3"] .olv3-step.now .olv3-dot {
    background: #fff;
    color: var(--brand);
    border: 2px solid var(--brand);
    box-shadow: 0 0 0 4px rgba(47, 77, 224, .15);
}

[data-route^="opp-list-v3"] .olv3-step.lost .olv3-dot {
    background: #be123c;
    color: #fff;
    border: none;
    box-shadow: none;
}

[data-route^="opp-list-v3"] .olv3-step .lbl {
    margin-top: 6px;
    font-weight: 600;
    color: #4b5270;
    padding: 0 4px;
    font-size: 11px;
    line-height: 1.3;
    word-break: normal;
    overflow-wrap: break-word;
    max-width: 100%;
}

[data-route^="opp-list-v3"] .olv3-step.now .lbl {
    color: var(--brand);
    font-weight: 700;
}

[data-route^="opp-list-v3"] .olv3-step .dt {
    font-size: 10px;
    color: #8a90ad;
    margin-top: 2px;
}



[data-route^="opp-list-v3"] .olv3-row2 {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 10px;
}

[data-route^="opp-list-v3"] .olv3-donut {
    display: grid;
    grid-template-columns: 104px minmax(0, 1fr);
    gap: 12px;
    align-items: center;
}

[data-route^="opp-list-v3"] .olv3-leg {
    display: grid;
    grid-template-columns: 9px minmax(0, 1fr) 40px 80px;
    gap: 6px;
    align-items: center;
    font-size: 11px;
    white-space: nowrap;
}

[data-route^="opp-list-v3"] .olv3-leg .sw {
    width: 9px;
    height: 9px;
    border-radius: 3px;
}

[data-route^="opp-list-v3"] .olv3-leg .nm {
    color: #4b5270;
    overflow: hidden;
    text-overflow: ellipsis;
}

[data-route^="opp-list-v3"] .olv3-leg .pc {
    text-align: right;
    color: var(--muted);
}

[data-route^="opp-list-v3"] .olv3-leg b {
    text-align: right;
}

[data-route^="opp-list-v3"] .olv3-recur {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-top: 4px;
    background: var(--bg);
    border-radius: 8px;
    padding: 7px 10px;
}

[data-route^="opp-list-v3"] .olv3-recur .bar {
    flex: 0 0 80px;
    height: 6px;
    border-radius: 999px;
    background: #e3e7f3;
    overflow: hidden;
}

[data-route^="opp-list-v3"] .olv3-recur .bar span {
    display: block;
    height: 100%;
    background: #10b981;
}

[data-route^="opp-list-v3"] .olv3-fin {
    display: grid;
    grid-template-columns: 1fr 1fr 1.1fr;
    gap: 8px;
}

[data-route^="opp-list-v3"] .olv3-fbox {
    border-radius: 8px;
    padding: 9px 10px;
}

[data-route^="opp-list-v3"] .olv3-fbox .k {
    font-size: 10px;
    font-weight: 700;
}

[data-route^="opp-list-v3"] .olv3-fbox .big {
    font-size: 17px;
    font-weight: 700;
    margin-top: 4px;
}

[data-route^="opp-list-v3"] .olv3-fbox .s {
    font-size: 10px;
    color: #4b5270;
}

[data-route^="opp-list-v3"] .olv3-gauge {
    border: 1px solid #eef1f6;
    border-radius: 8px;
    padding: 6px 8px;
    text-align: center;
}

[data-route^="opp-list-v3"] .olv3-link {
    font-size: 11px;
    color: var(--brand);
    font-weight: 600;
    cursor: pointer;
}


[data-route^="opp-list-v3"] .olv3-row3 {
    display: grid;
    grid-template-columns: 1.5fr 1.5fr 1fr;
    gap: 12px;
}

[data-route^="opp-list-v3"] .olv3-plan-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 12px;
    width: 100%;
    min-height: 28px;
}

[data-route^="opp-list-v3"] .olv3-plan-title {
    font-size: 14px;
    font-weight: 700;
    color: #1e293b;
    line-height: 1.2;
}

[data-route^="opp-list-v3"] .olv3-plan-sub {
    font-size: 11.5px;
    color: #c2410c;
    margin-top: 3px;
    font-weight: 500;
}

[data-route^="opp-list-v3"] .olv3-plan-sub-sol {
    font-size: 11px;
    color: #4f46e5;
    margin-top: 2px;
    font-weight: 500;
    max-width: 200px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

[data-route^="opp-list-v3"] .olv3-plan-link {
    background: none;
    border: none;
    padding: 0;
    cursor: pointer;
    font-size: 12.5px;
    color: #2563eb;
    font-weight: 600;
    line-height: 1.2;
}

[data-route^="opp-list-v3"] .olv3-plan-link:hover {
    color: #1d4ed8;
    text-decoration: underline;
}

[data-route^="opp-list-v3"] .olv3-rqcount {
    background: #ecfdf5;
    color: #047857;
    font-size: 11px;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 9999px;
    white-space: nowrap;
    line-height: 1.4;
}

[data-route^="opp-list-v3"] .olv3-plan-list {
    display: flex;
    flex-direction: column;
    min-width: 0;
    width: 100%;
}

/* Requirement Item */
[data-route^="opp-list-v3"] .olv3-req-item {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 10px 4px;
    border: none;
    border-bottom: 1px solid #f1f5f9;
    cursor: pointer;
    transition: all 0.15s ease;
    width: 100%;
    box-sizing: border-box;
    border-radius: 6px;
}

[data-route^="opp-list-v3"] .olv3-req-item:hover {
    background: #f8fafc;
}

[data-route^="opp-list-v3"] .olv3-req-item.active {
    background: #eff6ff;
    border-left: 3px solid #2563eb;
    padding-left: 8px;
    border-radius: 4px;
}

[data-route^="opp-list-v3"] .olv3-req-ck {
    width: 18px;
    height: 18px;
    border-radius: 50%;
    border: 1.5px solid #cbd5e1;
    background: #fff;
    cursor: pointer;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    margin-top: 1px;
    box-sizing: border-box;
    transition: all 0.15s ease;
}

[data-route^="opp-list-v3"] .olv3-req-ck.on {
    background: #059669;
    border-color: #059669;
    color: #fff;
}

[data-route^="opp-list-v3"] .olv3-req-body {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
}

[data-route^="opp-list-v3"] .olv3-req-title {
    font-size: 13px;
    font-weight: 600;
    color: #1e293b;
    line-height: 1.35;
    word-break: break-word;
}

[data-route^="opp-list-v3"] .olv3-req-meta {
    font-size: 11px;
    color: #64748b;
    line-height: 1.2;
}

[data-route^="opp-list-v3"] .olv3-req-meta .met {
    color: #059669;
    font-weight: 500;
}

[data-route^="opp-list-v3"] .olv3-req-aside {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
    margin-left: 8px;
}

[data-route^="opp-list-v3"] .olv3-req-badge {
    font-size: 11px;
    font-weight: 500;
    padding: 2px 8px;
    border-radius: 9999px;
    background: #f1f5f9;
    color: #334155;
    white-space: nowrap;
}

[data-route^="opp-list-v3"] .olv3-req-badge.none {
    background: #fef3c7;
    color: #b45309;
    font-weight: 500;
}

/* Proposed Solution Items */
[data-route^="opp-list-v3"] .olv3-sol-row {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 10px 4px;
    border-bottom: 1px solid #f1f5f9;
    transition: all 0.15s ease;
    width: 100%;
    box-sizing: border-box;
    border-radius: 6px;
    cursor: pointer;
}

[data-route^="opp-list-v3"] .olv3-sol-row:hover {
    background: #f8fafc;
}

[data-route^="opp-list-v3"] .olv3-sol-row.active {
    background: #eff6ff;
    border-left: 3px solid #2563eb;
    padding-left: 8px;
    border-radius: 4px;
}

[data-route^="opp-list-v3"] .olv3-sol-avatar {
    width: 32px;
    height: 32px;
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 13px;
    font-weight: 700;
    flex-shrink: 0;
    margin-top: 2px;
}

[data-route^="opp-list-v3"] .olv3-sol-info {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
}

[data-route^="opp-list-v3"] .olv3-sol-name {
    font-size: 13px;
    font-weight: 600;
    color: #1e293b;
    white-space: normal;
    word-break: break-word;
    line-height: 1.35;
}

[data-route^="opp-list-v3"] .olv3-sol-sub,
[data-route^="opp-list-v3"] .olv3-sol-bottom {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    line-height: 1.2;
}

[data-route^="opp-list-v3"] .olv3-sol-cat {
    color: #64748b;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 130px;
}

[data-route^="opp-list-v3"] .olv3-sol-task-pill {
    font-size: 10.5px;
    font-weight: 500;
    padding: 1px 7px;
    border-radius: 9999px;
    background: #f1f5f9;
    color: #475569;
    white-space: nowrap;
}

[data-route^="opp-list-v3"] .olv3-sol-task-pill.overdue {
    background: #fee2e2;
    color: #dc2626;
    font-weight: 500;
}

[data-route^="opp-list-v3"] .olv3-sol-no-task {
    font-size: 11px;
    color: #94a3b8;
    white-space: nowrap;
}

[data-route^="opp-list-v3"] .olv3-sol-amount,
[data-route^="opp-list-v3"] .olv3-sol-val {
    font-size: 13px;
    font-weight: 700;
    color: #1e293b;
    text-align: right;
    white-space: nowrap;
    flex-shrink: 0;
    margin-left: 8px;
    margin-top: 2px;
}

[data-route^="opp-list-v3"] .olv3-sol-actions {
    display: none !important;
}

[data-route^="opp-list-v3"] .olv3-sol-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 8px;
    padding-top: 4px;
    gap: 8px;
}

[data-route^="opp-list-v3"] .olv3-sol-unlinked {
    font-size: 11.5px;
    color: #c2410c;
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

/* Tasks Card */
[data-route^="opp-list-v3"] .olv3-task-count {
    font-size: 11px;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 9999px;
    background: #f1f5f9;
    color: #475569;
    white-space: nowrap;
    line-height: 1.4;
}

[data-route^="opp-list-v3"] .olv3-task-count.overdue {
    background: #fef2f2;
    color: #b91c1c;
}

[data-route^="opp-list-v3"] .olv3-task-item {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 9px 4px;
    border-bottom: 1px solid #f1f5f9;
    transition: background 0.15s ease;
    width: 100%;
    box-sizing: border-box;
    border-radius: 6px;
}

[data-route^="opp-list-v3"] .olv3-task-item:hover {
    background: #f8fafc;
}

[data-route^="opp-list-v3"] .olv3-task-ck {
    width: 17px;
    height: 17px;
    border-radius: 4px;
    border: 1.5px solid #cbd5e1;
    background: #fff;
    cursor: pointer;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    margin-top: 2px;
    box-sizing: border-box;
    transition: all 0.15s ease;
}

[data-route^="opp-list-v3"] .olv3-task-ck:hover {
    border-color: #94a3b8;
}

[data-route^="opp-list-v3"] .olv3-task-ck.checked {
    background: #10b981;
    border-color: #10b981;
    color: #fff;
}

[data-route^="opp-list-v3"] .olv3-task-main {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
}

[data-route^="opp-list-v3"] .olv3-task-title {
    font-size: 13px;
    font-weight: 500;
    color: #1e293b;
    line-height: 1.35;
    white-space: normal;
    word-break: break-word;
}

[data-route^="opp-list-v3"] .olv3-task-meta {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    color: #64748b;
    flex-wrap: wrap;
    line-height: 1.2;
}

[data-route^="opp-list-v3"] .olv3-task-prod-pill {
    font-size: 10.5px;
    font-weight: 500;
    padding: 2px 7px;
    border-radius: 6px;
    background: #eff6ff;
    color: #2563eb;
    white-space: normal;
    word-break: break-word;
    line-height: 1.3;
}

[data-route^="opp-list-v3"] .olv3-task-user {
    color: #64748b;
}

[data-route^="opp-list-v3"] .olv3-task-due {
    color: #64748b;
}

[data-route^="opp-list-v3"] .olv3-task-due.overdue {
    color: #dc2626;
    font-weight: 600;
}

[data-route^="opp-list-v3"] .olv3-task-due.done {
    color: #059669;
    font-weight: 500;
}

[data-route^="opp-list-v3"] .olv3-task-edit-btn {
    border: none;
    background: transparent;
    color: #94a3b8;
    cursor: pointer;
    padding: 2px 4px;
    border-radius: 4px;
    opacity: 0;
    transition: opacity 0.15s ease;
    margin-left: auto;
}

[data-route^="opp-list-v3"] .olv3-task-item:hover .olv3-task-edit-btn {
    opacity: 1;
}

[data-route^="opp-list-v3"] .olv3-task-edit-btn:hover {
    color: #2563eb;
    background: #eff6ff;
}

[data-route^="opp-list-v3"] .olv3-plan-add-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    border: none;
    background: transparent;
    color: #2563eb;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    padding: 6px 0;
    margin-top: 8px;
    transition: color 0.15s ease;
    line-height: 1;
}

[data-route^="opp-list-v3"] .olv3-plan-add-btn:hover {
    color: #1d4ed8;
    text-decoration: underline;
}



[data-route^="opp-list-v3"] .olv3-sol.is-accepted {
    background: #f0fdf4;
    border: 1px solid #bbf7d0;
    border-radius: 8px;
    padding: 6px 8px;
    margin: 2px 0;
}

[data-route^="opp-list-v3"] .olv3-sol-status-pill {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    font-size: 9.5px;
    font-weight: 700;
    border-radius: 999px;
    padding: 1px 7px;
    white-space: nowrap;
}

[data-route^="opp-list-v3"] .olv3-sol-status-pill.won {
    background: #ecfdf5;
    color: #047857;
    border: 1px solid #a7f3d0;
}

[data-route^="opp-list-v3"] .olv3-sol-status-pill.quoted {
    background: #f0fdf4;
    color: #15803d;
    border: 1px solid #86efac;
}

[data-route^="opp-list-v3"] .olv3-sol-status-pill.alt {
    background: #f1f3f9;
    color: #6b7190;
    border: 1px solid #e2e8f0;
    font-weight: 600;
}

[data-route^="opp-list-v3"] .olv3-sol-status-pill.proposed {
    background: #eff6ff;
    color: #2563eb;
    border: 1px solid #bfdbfe;
    font-weight: 600;
}

[data-route^="opp-list-v3"] .olv3-sol-unlink-btn {
    background: transparent;
    border: none;
    color: #9aa1bd;
    font-size: 16px;
    line-height: 1;
    cursor: pointer;
    padding: 2px 6px;
    border-radius: 4px;
    flex-shrink: 0;
    transition: all 0.15s ease;
}

[data-route^="opp-list-v3"] .olv3-sol-unlink-btn:hover {
    color: #e11d48;
    background: #ffe4e6;
}

[data-route^="opp-list-v3"] .olv3-sol-actions {
    display: none !important;
}

[data-route^="opp-list-v3"] .olv3-task-products-sec {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 8px 10px;
}

[data-route^="opp-list-v3"] .olv3-task-prod-pill {
    transition: background 0.15s ease;
}

[data-route^="opp-list-v3"] .olv3-task-prod-del:hover {
    color: #e11d48 !important;
}

/* Universal Floating Tooltip for Ellipsis & Truncated Text - Disabled */
#olv3-ellipsis-tooltip {
    display: none !important;
    visibility: hidden !important;
    opacity: 0 !important;
    pointer-events: none !important;
}

[data-route^="opp-list-v3"] .tx,
[data-route^="opp-list-v3"] .olv3-sol b,
[data-route^="opp-list-v3"] .olv3-sol .s,
[data-route^="opp-list-v3"] .olv3-prod b,
[data-route^="opp-list-v3"] .olv3-prod .ds,
[data-route^="opp-list-v3"] .olv3-sol-req-badge,
[data-route^="opp-list-v3"] .olv3-lsubj,
[data-route^="opp-list-v3"] .olv3-lcust b,
[data-route^="opp-list-v3"] .olv3-lcust .s,
[data-route^="opp-list-v3"] .olv3-hero-subj-val {
    cursor: default;
}

[data-route^="opp-list-v3"] .olv3-req .ck {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    flex-shrink: 0;
    box-sizing: border-box;
    margin-top: 1px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 10px;
    font-weight: 700;
    color: #fff;
    border: 1.5px solid #c3c9de;
    background: #fff;
}

[data-route^="opp-list-v3"] .olv3-req.on .ck {
    background: #10b981;
    border-color: #10b981;
}

[data-route^="opp-list-v3"] .olv3-req:not(.on) .tx {
    color: var(--muted);
}

[data-route^="opp-list-v3"] .olv3-req .rq {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
}

[data-route^="opp-list-v3"] .olv3-req .meta {
    font-size: 10.5px;
    color: #9aa1bd;
}

[data-route^="opp-list-v3"] .olv3-req .meta .met {
    color: #047857;
}

[data-route^="opp-list-v3"] .olv3-rqcount {
    font-size: 11px;
    font-weight: 600;
    color: #047857;
    background: #ecfdf5;
    border-radius: 999px;
    padding: 2px 8px;
}

[data-route^="opp-list-v3"] .olv3-add {
    border: none;
    background: transparent;
    padding: 0;
    margin-top: 8px;
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--brand);
    font-size: 12px;
    font-weight: 600;
}

[data-route^="opp-list-v3"] .olv3-addrow {
    display: flex;
    gap: 6px;
    margin-top: 6px;
}

[data-route^="opp-list-v3"] .olv3-addrow.olv3-req-form {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 10px;
    background: #f8fafd;
    border: 1px solid #d5dbec;
    border-radius: 8px;
    margin-top: 8px;
    box-sizing: border-box;
}

[data-route^="opp-list-v3"] .olv3-req-form-fields {
    display: flex;
    flex-direction: column;
    gap: 6px;
}

[data-route^="opp-list-v3"] .olv3-req-input {
    width: 100%;
    height: 30px;
    box-sizing: border-box;
    border: 1px solid #d5dbec;
    border-radius: 7px;
    padding: 0 8px;
    font-size: 12px;
    outline: none;
    background: #fff;
}

[data-route^="opp-list-v3"] .olv3-req-input:focus {
    border-color: var(--brand);
    box-shadow: 0 0 0 3px rgba(47, 77, 224, .12);
}

[data-route^="opp-list-v3"] .olv3-req-sol-selector {
    display: flex;
    align-items: center;
    gap: 6px;
}

[data-route^="opp-list-v3"] .olv3-sol-pick-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 10px;
    background: #fff;
    border: 1px solid #d5dbec;
    border-radius: 6px;
    font-size: 11px;
    color: #4b5270;
    cursor: pointer;
    transition: all 0.15s ease;
}

[data-route^="opp-list-v3"] .olv3-sol-pick-btn:hover {
    border-color: var(--brand);
    color: var(--brand);
    background: #f5f8ff;
}

[data-route^="opp-list-v3"] .olv3-selected-sol-tag {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    background: #eef2ff;
    color: #3730a3;
    border: 1px solid #c7d2fe;
    border-radius: 6px;
    padding: 3px 8px;
    font-size: 11px;
    font-weight: 600;
}

[data-route^="opp-list-v3"] .olv3-selected-sol-tag .del {
    background: transparent;
    border: none;
    color: #818cf8;
    cursor: pointer;
    font-size: 13px;
    line-height: 1;
    padding: 0;
}

[data-route^="opp-list-v3"] .olv3-selected-sol-tag .del:hover {
    color: #dc2626;
}

[data-route^="opp-list-v3"] .olv3-req-form-actions {
    display: flex;
    gap: 6px;
    justify-content: flex-end;
}

[data-route^="opp-list-v3"] .olv3-sol-req-badge {
    display: inline-block;
    font-size: 9.5px;
    color: #4f46e5;
    background: #eef2ff;
    border-radius: 4px;
    padding: 1px 5px;
    margin-top: 2px;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

[data-route^="opp-list-v3"] .olv3-addrow input {
    flex-grow: 1;
    min-width: 0;
    height: 28px;
    box-sizing: border-box;
    border: 1px solid #d5dbec;
    border-radius: 7px;
    padding: 0 8px;
    font-size: 12px;
    outline: none;
}

[data-route^="opp-list-v3"] .olv3-addrow input:focus {
    border-color: var(--brand);
    box-shadow: 0 0 0 3px rgba(47, 77, 224, .12);
}

[data-route^="opp-list-v3"] .olv3-btn {
    height: 28px;
    padding: 0 10px;
    border-radius: 7px;
    border: none;
    background: var(--brand);
    color: #fff;
    font-size: 11px;
    font-weight: 700;
    cursor: pointer;
}

[data-route^="opp-list-v3"] .olv3-btn.ghost {
    padding: 0 10px;
    border: 1px solid #d5dbec;
    background: #fff;
    color: var(--muted);
}

[data-route^="opp-list-v3"] .olv3-sol {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 5px 0;
    min-width: 0;
    width: 100%;
    box-sizing: border-box;
}

[data-route^="opp-list-v3"] .olv3-sol .ic {
    width: 28px;
    height: 28px;
    border-radius: 7px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-weight: 800;
}

[data-route^="opp-list-v3"] .olv3-sol .olv3-sol-info,
[data-route^="opp-list-v3"] .olv3-sol > span:last-child {
    min-width: 0;
    flex: 1 1 auto;
    overflow: hidden;
}

[data-route^="opp-list-v3"] .olv3-sol b {
    display: block;
    font-size: 12px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

[data-route^="opp-list-v3"] .olv3-sol .s {
    font-size: 11px;
    color: #8a90ad;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    display: block;
}


[data-route^="opp-list-v3"] .olv3-items {
    padding: 0;
    overflow: visible;
}

[data-route^="opp-list-v3"] .olv3-items .olv3-head {
    padding: 10px 16px;
    margin: 0;
}

[data-route^="opp-list-v3"] .olv3-igrid {
    display: grid;
    grid-template-columns: 34px minmax(0, 1fr) 48px 88px 68px 88px 80px 105px 96px 26px;
    gap: 8px;
    align-items: center;
    padding: 8px 16px;
    white-space: nowrap;
}

[data-route^="opp-list-v3"] .olv3-disc {
    color: #c2410c;
    font-weight: 700;
}

[data-route^="opp-list-v3"] .olv3-ihead {
    background: var(--bg);
    border-top: 1px solid #eef1f6;
    border-bottom: 1px solid #eef1f6;
    padding-top: 7px;
    padding-bottom: 7px;
    font-size: 10px;
    font-weight: 600;
    color: #4b5270;
}

.olv3-irow,
[data-route^="opp-list-v3"] .olv3-irow {
    border-bottom: 1px solid #f1f3f8;
    transition: background-color 0.15s ease, border-color 0.15s ease;
}

.olv3-irow.olv3-row-dragging,
[data-route^="opp-list-v3"] .olv3-irow.olv3-row-dragging {
    opacity: 0.45;
    background: #f1f5f9 !important;
    border: 1.5px dashed #3b82f6 !important;
}

.olv3-irow.olv3-drag-over-top,
[data-route^="opp-list-v3"] .olv3-irow.olv3-drag-over-top {
    border-top: 2.5px solid #2563eb !important;
}

.olv3-irow.olv3-drag-over-bottom,
[data-route^="opp-list-v3"] .olv3-irow.olv3-drag-over-bottom {
    border-bottom: 2.5px solid #2563eb !important;
}

.olv3-drag-handle,
[data-route^="opp-list-v3"] .olv3-drag-handle {
    cursor: grab;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: #94a3b8;
    padding: 2px;
    border-radius: 4px;
    transition: color 0.15s, background 0.15s;
    user-select: none;
    margin-right: 2px;
}

.olv3-drag-handle svg,
[data-route^="opp-list-v3"] .olv3-drag-handle svg {
    display: block;
    pointer-events: none;
}

.olv3-drag-handle:hover,
[data-route^="opp-list-v3"] .olv3-drag-handle:hover {
    color: #2563eb;
    background: #eff6ff;
}

.olv3-drag-handle:active,
[data-route^="opp-list-v3"] .olv3-drag-handle:active {
    cursor: grabbing;
}

[data-route^="opp-list-v3"] .olv3-irow.editing {
    background: #fafbff;
    box-shadow: inset 3px 0 0 var(--brand);
}

[data-route^="opp-list-v3"] .olv3-irow.editing .olv3-igrid {
    align-items: start;
}

[data-route^="opp-list-v3"] .olv3-igrid .r {
    text-align: right;
}

[data-route^="opp-list-v3"] .olv3-igrid .c {
    text-align: center;
}

[data-route^="opp-list-v3"] .olv3-igrid .n {
    color: var(--muted);
}

[data-route^="opp-list-v3"] .olv3-igrid .sm {
    display: block;
    font-size: 10px;
    color: #8a90ad;
    font-weight: 600;
}

[data-route^="opp-list-v3"] .olv3-icell-exp {
    text-align: center;
    font-size: 11px;
}

[data-route^="opp-list-v3"] .olv3-icell-exp .exp-d {
    font-weight: 600;
    color: #1e293b;
    font-size: 11px;
    display: block;
}

[data-route^="opp-list-v3"] .olv3-icell-exp .sm {
    display: block;
    font-size: 9.5px;
    margin-top: 1px;
}

[data-route^="opp-list-v3"] .olv3-prod {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    min-width: 0;
}

[data-route^="opp-list-v3"] .olv3-prod .ic {
    width: 32px;
    height: 26px;
    border-radius: 6px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 800;
}

[data-route^="opp-list-v3"] .olv3-prod .pm {
    min-width: 0;
    flex-grow: 1;
}

[data-route^="opp-list-v3"] .olv3-prod b {
    display: block;
    font-size: 12px;
    overflow: hidden;
    text-overflow: ellipsis;
}

[data-route^="opp-list-v3"] .olv3-prod .ds {
    display: block;
    font-size: 10px;
    color: #8a90ad;
    overflow: hidden;
    text-overflow: ellipsis;
}

[data-route^="opp-list-v3"] .olv3-chips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
    margin-top: 4px;
}

[data-route^="opp-list-v3"] .olv3-chip {
    display: inline-flex;
    align-items: center;
    height: 17px;
    padding: 0 6px;
    border-radius: 5px;
    font-size: 10px;
    font-weight: 700;
}

[data-route^="opp-list-v3"] .olv3-stg {
    border-radius: 5px;
    padding: 1px 7px;
    font-size: 10px;
    font-weight: 700;
}

[data-route^="opp-list-v3"] .olv3-acts {
    display: flex;
    flex-direction: column;
    gap: 4px;
    align-items: flex-end;
}

[data-route^="opp-list-v3"] .olv3-ib {
    width: 24px;
    height: 24px;
    padding: 0;
    border-radius: 6px;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
}

[data-route^="opp-list-v3"] .olv3-ib.edit {
    border: 1px solid #dfe5fb;
    background: #f3f5ff;
    color: var(--brand);
}

[data-route^="opp-list-v3"] .olv3-ib.upg {
    border: 1px solid #ddd6fe;
    background: #f5f3ff;
    color: #6d28d9;
}

[data-route^="opp-list-v3"] .olv3-ib.upg:hover {
    background: #ede9fe;
    color: #5b21b6;
    border-color: #c4b5fd;
}

[data-route^="opp-list-v3"] .olv3-ib.del {
    border: 1px solid #fde2e6;
    background: #fff5f6;
    color: #be123c;
}

[data-route^="opp-list-v3"] .olv3-ei {
    width: 100%;
    box-sizing: border-box;
    height: 28px;
    border: 1px solid #d5dbec;
    border-radius: 7px;
    padding: 0 8px;
    font-size: 12px;
    font-weight: 600;
    color: var(--ink);
    background: #fff;
    outline: none;
}

[data-route^="opp-list-v3"] .olv3-ei:hover {
    border-color: #b9c2e0;
}

[data-route^="opp-list-v3"] .olv3-ei:focus {
    border-color: var(--brand);
    box-shadow: 0 0 0 3px rgba(47, 77, 224, .12);
}

[data-route^="opp-list-v3"] .olv3-ei.num {
    text-align: right;
    appearance: textfield;
    -moz-appearance: textfield;
}

[data-route^="opp-list-v3"] .olv3-ei.num::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
}

[data-route^="opp-list-v3"] .olv3-irow.editing .olv3-igrid>.r .olv3-ei,
[data-route^="opp-list-v3"] .olv3-irow.editing .olv3-igrid>.c .olv3-ei {
    margin-top: 2px;
}

[data-route^="opp-list-v3"] .olv3-ectl {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    align-items: center;
    gap: 8px;
    padding: 0 50px 10px 64px;
}

[data-route^="opp-list-v3"] .olv3-orc {
    display: flex;
    align-items: center;
    gap: 6px;
    height: 32px;
    box-sizing: border-box;
    padding: 0 6px 0 8px;
    border: 1px solid #ccebe7;
    border-radius: 7px;
    background: #f3fbfa;
}

[data-route^="opp-list-v3"] .olv3-tgl {
    width: 30px;
    height: 18px;
    border-radius: 999px;
    border: none;
    padding: 2px;
    display: flex;
    align-items: center;
    background: #d7dbe8;
    justify-content: flex-start;
    cursor: pointer;
}

[data-route^="opp-list-v3"] .olv3-tgl span {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 1px 2px rgba(0, 0, 0, .2);
}

[data-route^="opp-list-v3"] .olv3-orc.on .olv3-tgl {
    background: #14b8a6;
    justify-content: flex-end;
}

[data-route^="opp-list-v3"] .olv3-orc .opt {
    display: none;
    align-items: center;
    gap: 6px;
}

[data-route^="opp-list-v3"] .olv3-orc.on .opt {
    display: flex;
    align-items: center;
    gap: 6px;
}

[data-route^="opp-list-v3"] .olv3-orc select,
[data-route^="opp-list-v3"] .olv3-orc input {
    height: 24px;
    font-size: 11px;
    border-radius: 5px;
    border: 1px solid #ccebe7;
    background: #fff;
    padding: 0 6px;
    box-sizing: border-box;
}

[data-route^="opp-list-v3"] .olv3-seg {
    display: flex;
    background: #e6f6f4;
    border-radius: 6px;
    padding: 1px;
}

[data-route^="opp-list-v3"] .olv3-seg button {
    height: 24px;
    min-width: 28px;
    padding: 0 6px;
    border: none;
    border-radius: 5px;
    font-size: 12px;
    font-weight: 700;
    background: transparent;
    color: #4b8a84;
}

[data-route^="opp-list-v3"] .olv3-seg button.on {
    background: #fff;
    color: #0f766e;
    box-shadow: 0 1px 2px rgba(0, 0, 0, .08);
}

[data-route^="opp-list-v3"] .olv3-efoot {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0 16px 10px 64px;
    padding-top: 8px;
    border-top: 1px dashed #e3e7f3;
    font-size: 11px;
    color: var(--muted);
}

[data-route^="opp-list-v3"] .olv3-efoot .btns {
    margin-left: auto;
    display: flex;
    gap: 6px;
}

[data-route^="opp-list-v3"] .olv3-efoot .cancel {
    height: 28px;
    padding: 0 12px;
    border-radius: 7px;
    border: 1px solid #d5dbec;
    background: #fff;
    color: #2a3050;
    font-size: 12px;
    font-weight: 600;
}

[data-route^="opp-list-v3"] .olv3-efoot .save {
    height: 28px;
    padding: 0 14px;
    border-radius: 7px;
    border: none;
    background: var(--brand);
    color: #fff;
    font-size: 12px;
    font-weight: 700;
}

[data-route^="opp-list-v3"] .olv3-itot {
    display: flex;
    justify-content: flex-end;
    gap: 24px;
    padding: 10px 16px;
    font-size: 12px;
    color: var(--muted);
}

[data-route^="opp-list-v3"] .olv3-itot b {
    color: var(--ink);
}




[data-route^="opp-list-v3"] .olv3-ib.desc {
    border: 1px dashed #c3c9de;
    background: #fff;
    color: #9aa1bd;
}

[data-route^="opp-list-v3"] .olv3-ib.desc.has {
    border: 1px solid #bbf7d0;
    background: #f0fdf4;
    color: #16a34a;
}

.olv3-ov {
    position: fixed;
    inset: 0;
    z-index: 1050;
    background: rgba(22, 26, 51, .38);
    display: flex;
    justify-content: center;
    align-items: flex-start;
    padding-top: 90px;
    font-family: "DM Sans", system-ui, sans-serif;
    color: #161a33;
}

.olv3-dlg {
    width: 660px;
    max-width: calc(100vw - 32px);
    background: #fff;
    border-radius: 16px;
    box-shadow: 0 24px 60px rgba(22, 26, 51, .25);
    overflow: hidden;
}

.olv3-dlg .hd {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 18px 22px;
    background: #f0fdf4;
    border-bottom: 1px solid #dcfce7;
}

.olv3-dlg .hd .ico {
    width: 38px;
    height: 38px;
    border-radius: 10px;
    background: #fff;
    color: #16a34a;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.olv3-dlg .hd .ttl {
    font-size: 17px;
    font-weight: 700;
    color: #15803d;
}

.olv3-dlg .hd .nm {
    font-size: 13px;
    margin-top: 2px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.olv3-dlg .hd .x {
    margin-left: auto;
    width: 32px;
    height: 32px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: #8a90ad;
    font-size: 20px;
    padding: 0;
}

.olv3-dlg .bd {
    padding: 18px 22px;
}

.olv3-dlg .lbl {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: .6px;
    color: #8a90ad;
    margin-bottom: 8px;
}

.olv3-dlg .lbl span {
    font-weight: 500;
    letter-spacing: 0;
}

.olv3-dlg .ed {
    border: 1px solid #bbf7d0;
    border-radius: 10px;
    overflow: hidden;
    box-shadow: 0 0 0 3px rgba(22, 163, 74, .08);
}

.olv3-dlg .tb {
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 4px 6px;
    border-bottom: 1px solid #eef1fb;
    background: #fbfcff;
}

.olv3-dlg .tb button {
    width: 30px;
    height: 28px;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: #4b5270;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    font-size: 14px;
}

.olv3-dlg .tb button:hover {
    background: #eef1f6;
}

.olv3-dlg .tb .sep {
    width: 1px;
    height: 18px;
    background: #dde2f3;
    margin: 0 4px;
}

.olv3-dlg .tb .cnt {
    margin-left: auto;
    font-size: 11px;
    color: #9aa1bd;
}

.olv3-dlg .area {
    min-height: 160px;
    max-height: 320px;
    overflow-y: auto;
    padding: 12px 14px;
    font-size: 14px;
    line-height: 1.6;
    outline: none;
}

.olv3-dlg .reset {
    margin-top: 10px;
    border: none;
    background: transparent;
    padding: 0;
    color: #2f4de0;
    font-size: 12px;
    font-weight: 700;
}

.olv3-dlg .ft {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    padding: 14px 22px;
    border-top: 1px solid #eef1fb;
    background: #fbfcff;
}

.olv3-dlg .ft .c {
    height: 40px;
    padding: 0 16px;
    border-radius: 10px;
    border: 1px solid #cfd5ec;
    background: #fff;
    color: #2a3050;
    font-size: 14px;
    font-weight: 600;
}

.olv3-dlg .ft .s {
    height: 40px;
    padding: 0 18px;
    border-radius: 10px;
    border: none;
    background: #16a34a;
    color: #fff;
    font-size: 14px;
    font-weight: 600;
}


[data-route^="opp-list-v3"] .olv3-addwrap {
    position: relative;
}

[data-route^="opp-list-v3"] .olv3-addbtn {
    height: 28px;
    padding: 0 10px;
    border-radius: 7px;
    border: 1px solid var(--brand);
    background: #fff;
    color: var(--brand);
    font-size: 11px;
    font-weight: 700;
    display: flex;
    align-items: center;
    gap: 5px;
}

[data-route^="opp-list-v3"] .olv3-menu {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    width: 270px;
    background: #fff;
    border: 1px solid var(--line);
    border-radius: 12px;
    box-shadow: 0 14px 36px rgba(29, 43, 134, .16);
    z-index: 30;
    overflow: hidden;
    display: none;
    flex-direction: column;
}

[data-route^="opp-list-v3"] .olv3-menu.open {
    display: flex;
}

[data-route^="opp-list-v3"] .olv3-menu button {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 12px;
    border: none;
    border-bottom: 1px solid #f1f3fa;
    background: #fff;
    text-align: left;
}

[data-route^="opp-list-v3"] .olv3-menu button:hover {
    background: #fafbff;
}

[data-route^="opp-list-v3"] .olv3-menu .mi {
    width: 32px;
    height: 32px;
    border-radius: 9px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 14px;
    font-weight: 800;
}

[data-route^="opp-list-v3"] .olv3-menu b {
    display: block;
    font-size: 12px;
}

[data-route^="opp-list-v3"] .olv3-menu .ms {
    display: block;
    font-size: 11px;
    color: #8a90ad;
    margin-top: 1px;
}

.olv3-pk {
    width: 880px;
    max-width: calc(100vw - 24px);
    box-sizing: border-box;
}

.olv3-pk .hd {
    align-items: center;
    border-bottom: 1px solid #eef1fb;
}

.olv3-pk .bd {
    min-height: 340px;
}

.olv3-pk .flt {
    display: grid;
    grid-template-columns: minmax(0, 2fr) 1fr 1fr 1fr;
    gap: 10px;
    align-items: end;
    margin-bottom: 12px;
}

.olv3-pk .flt label {
    display: flex;
    flex-direction: column;
    gap: 5px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: .4px;
    color: #6b7190;
    margin: 0;
}

.olv3-pk .flt input,
.olv3-pk .flt select {
    height: 38px;
    box-sizing: border-box;
    border: 1px solid #dde2f3;
    border-radius: 9px;
    padding: 0 10px;
    font-size: 13px;
    font-weight: 600;
    color: #161a33;
    background: #fff;
    outline: none;
}

.olv3-pk .flt select.act {
    border: 1.5px solid var(--pk);
    background: var(--pkbg);
    color: var(--pk);
}

.olv3-pk .res {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
    font-size: 12px;
    color: #5b6180;
}

.olv3-pk .res button {
    border: none;
    background: transparent;
    padding: 0;
    color: #2f4de0;
    font-size: 12px;
    font-weight: 700;
}

.olv3-pk .tbl {
    border: 1px solid #dde2f3;
    border-radius: 10px;
    overflow: hidden;
    max-height: 330px;
    overflow-y: auto;
}

.olv3-pk .th,
.olv3-pk .tr {
    display: grid;
    grid-template-columns: 22px minmax(0, 2.4fr) 1.1fr 1.1fr .8fr 1fr;
    gap: 12px;
    align-items: center;
    padding: 9px 14px;
}

.olv3-pk .th {
    position: sticky;
    top: 0;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: .5px;
    background: var(--pkbg);
    color: var(--pk);
}

.olv3-pk .tr {
    width: 100%;
    border: none;
    border-top: 1px solid #f1f3fa;
    background: #fff;
    text-align: left;
    cursor: pointer;
}

.olv3-pk .tr.on {
    background: var(--pkbg);
}

.olv3-pk .tr b {
    display: block;
    font-size: 13px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.olv3-pk .tr .code {
    display: block;
    font-family: ui-monospace, monospace;
    font-size: 11px;
    color: #6b7190;
}

.olv3-pk .ck {
    width: 18px;
    height: 18px;
    border-radius: 5px;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-weight: 700;
    color: #fff;
    border: 1.5px solid #c3c9de;
    background: #fff;
}

.olv3-pk .tr.on .ck {
    border-color: var(--pk);
    background: var(--pk);
}

.olv3-pk .ck.radio {
    border-radius: 50%;
}

.olv3-pk .tr.on .ck.radio {
    box-shadow: inset 0 0 0 2.5px #fff;
}

.olv3-pk .step-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 2px 10px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: .3px;
    background: var(--pkbg);
    color: var(--pk);
    border: 1px solid rgba(109, 40, 217, 0.25);
}

.olv3-pk .bchip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    border-radius: 6px;
    padding: 2px 8px;
    font-size: 12px;
    font-weight: 700;
}

.olv3-pk .bchip i {
    width: 7px;
    height: 7px;
    border-radius: 50%;
}

.olv3-pk .ten {
    font-size: 12px;
    font-weight: 600;
    border-radius: 999px;
    padding: 2px 8px;
}

.olv3-pk .ft {
    justify-content: space-between;
    align-items: center;
}

.olv3-pk .ft .cnt {
    font-size: 13px;
    color: #5b6180;
}

.olv3-pk .ft .s {
    background: var(--pk);
}

.olv3-pk .ft .s:disabled {
    background: #e3e7f3;
    color: #9aa1bd;
    cursor: not-allowed;
}

.olv3-pk .empty {
    padding: 20px;
    text-align: center;
    font-size: 13px;
    color: #8a90ad;
}


.olv3-pk.ren .th,
.olv3-pk.ren .tr {
    grid-template-columns: 22px minmax(0, 2.2fr) 1fr 1.3fr 1fr 1fr;
}

.olv3-pk .rchips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px;
    margin-top: 4px;
    font-size: 11px;
}

.olv3-pk .rid {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    background: #f5f3ff;
    color: #6d28d9;
    border: 1px solid #ddd6fe;
    border-radius: 6px;
    padding: 1px 7px;
    font-weight: 700;
}

.olv3-pk .rq {
    background: #f1f3f9;
    color: #4b5270;
    border-radius: 6px;
    padding: 1px 7px;
    font-weight: 600;
}

.olv3-pk .serial {
    font-family: ui-monospace, monospace;
    font-size: 12px;
    color: #2a3050;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.olv3-pk .endp {
    display: inline-block;
    border-radius: 6px;
    padding: 2px 8px;
    font-size: 12px;
    font-weight: 700;
    white-space: nowrap;
}

.olv3-pk .dl {
    display: block;
    font-size: 11px;
    font-weight: 700;
    margin-top: 4px;
}

.olv3-pk .foot-note {
    font-size: 12px;
    color: #8a90ad;
    margin-top: 8px;
}


[data-route^="opp-list-v3"] .olv3-rowhp {
    display: grid;
    grid-template-columns: minmax(0, 1.75fr) minmax(0, 1fr);
    gap: 10px;
}

[data-route^="opp-list-v3"] .olv3-hbar,
[data-route^="opp-list-v3"] .olv3-hcap {
    display: flex;
    gap: 3px;
}

[data-route^="opp-list-v3"] .olv3-hbar span {
    min-width: 0;
    height: 26px;
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    font-size: 11px;
    font-weight: 700;
}

[data-route^="opp-list-v3"] .olv3-hcap {
    margin-top: 6px;
}

[data-route^="opp-list-v3"] .olv3-hcap span {
    min-width: 0;
    font-size: 10px;
    color: var(--muted);
    line-height: 1.35;
}

[data-route^="opp-list-v3"] .olv3-hcap b {
    display: block;
    color: var(--ink);
    font-size: 11px;
}

[data-route^="opp-list-v3"] .olv3-risk {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-top: 10px;
    border-radius: 8px;
    padding: 6px 10px;
    font-weight: 700;
}

[data-route^="opp-list-v3"] .olv3-risk i {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    color: #fff;
    font-size: 10px;
    font-style: normal;
    display: flex;
    align-items: center;
    justify-content: center;
}

[data-route^="opp-list-v3"] .olv3-pr {
    font-size: 11px;
    color: var(--muted);
    margin-top: 4px;
}


[data-route^="opp-list-v3"] .olv3-act {
    padding: 0;
    overflow: hidden;
}

[data-route^="opp-list-v3"] .olv3-act .olv3-head {
    padding: 12px 14px 0;
    margin: 0;
    justify-content: flex-start;
    gap: 10px;
    align-items: baseline;
}

[data-route^="opp-list-v3"] .olv3-tabs {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 10px 14px 0;
    flex-wrap: wrap;
}

[data-route^="opp-list-v3"] .olv3-tab {
    display: flex;
    align-items: center;
    gap: 6px;
    height: 30px;
    padding: 0 12px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 600;
    border: 1px solid #dde2f3;
    background: #fff;
    color: #4b5270;
}

[data-route^="opp-list-v3"] .olv3-tab i {
    width: 7px;
    height: 7px;
    border-radius: 50%;
}

[data-route^="opp-list-v3"] .olv3-tab em {
    font-style: normal;
    font-size: 11px;
    font-weight: 700;
    border-radius: 999px;
    padding: 0 6px;
    background: #f1f3f9;
    color: var(--muted);
}

[data-route^="opp-list-v3"] .olv3-tab.on em {
    background: #fff;
}

[data-route^="opp-list-v3"] .olv3-sub {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 14px 0;
}

[data-route^="opp-list-v3"] .olv3-ff {
    display: flex;
    background: #f1f3f9;
    border-radius: 8px;
    padding: 2px;
}

[data-route^="opp-list-v3"] .olv3-ff button {
    height: 26px;
    padding: 0 10px;
    border: none;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
    background: transparent;
    color: var(--muted);
}

[data-route^="opp-list-v3"] .olv3-ff button.on {
    background: #fff;
    color: var(--ink);
    box-shadow: 0 1px 2px rgba(0, 0, 0, .08);
}

[data-route^="opp-list-v3"] .olv3-feed {
    padding: 2px 14px 12px;
}

[data-route^="opp-list-v3"] .olv3-grp {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 10px 0 6px;
}

[data-route^="opp-list-v3"] .olv3-grp b {
    font-size: 12px;
    letter-spacing: .3px;
}

[data-route^="opp-list-v3"] .olv3-grp hr {
    flex-grow: 1;
    margin: 0;
    border: none;
    border-top: 1px solid #eef1fb;
}

[data-route^="opp-list-v3"] .olv3-grp span {
    font-size: 11px;
    color: #9aa1bd;
}

[data-route^="opp-list-v3"] .olv3-fi {
    display: flex;
    gap: 12px;
}

[data-route^="opp-list-v3"] .olv3-fi .rail {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 34px;
    flex-shrink: 0;
}

[data-route^="opp-list-v3"] .olv3-fi .ico {
    width: 34px;
    height: 34px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
}

[data-route^="opp-list-v3"] .olv3-fi .ln {
    flex-grow: 1;
    width: 2px;
    background: #eef1fb;
    margin: 4px 0;
}

[data-route^="opp-list-v3"] .olv3-fi .crd {
    flex-grow: 1;
    min-width: 0;
    margin-bottom: 10px;
    padding: 12px 14px;
    border-radius: 12px;
    display: flex;
    align-items: flex-start;
    gap: 10px;
}

[data-route^="opp-list-v3"] .olv3-fi .tk {
    width: 20px;
    height: 20px;
    margin-top: 1px;
    flex-shrink: 0;
    border-radius: 6px;
    padding: 0;
    font-size: 12px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    border: 1.5px solid #c3c9de;
    background: #fff;
}

[data-route^="opp-list-v3"] .olv3-fi .tk.done {
    border-color: #10b981;
    background: #10b981;
}

[data-route^="opp-list-v3"] .olv3-fi .ttl {
    font-size: 14px;
}

[data-route^="opp-list-v3"] .olv3-fi .ttl.strike {
    text-decoration: line-through;
    color: #8a90ad;
}

[data-route^="opp-list-v3"] .olv3-fi .tg {
    font-size: 11px;
    font-weight: 700;
    border-radius: 6px;
    padding: 1px 7px;
}

[data-route^="opp-list-v3"] .olv3-fi .sts {
    font-size: 11px;
    font-weight: 700;
    border-radius: 999px;
    padding: 1px 8px;
}

[data-route^="opp-list-v3"] .olv3-fi .body {
    font-size: 13px;
    color: #4b5270;
    margin-top: 4px;
    line-height: 1.5;
}

[data-route^="opp-list-v3"] .olv3-fi .fch {
    display: inline-flex;
    align-items: center;
    font-size: 12px;
    color: #4b5270;
    background: #f8f9fe;
    border-radius: 6px;
    padding: 2px 8px;
}

[data-route^="opp-list-v3"] .olv3-fi .when {
    font-size: 12px;
    color: #8a90ad;
    white-space: nowrap;
}

[data-route^="opp-list-v3"] .olv3-av2 {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    border: 2px solid #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 9px;
    font-weight: 700;
}


[data-route^="opp-list-v3"] .olv3-addact {
    margin-left: auto;
    height: 30px;
    padding: 0 12px;
    border-radius: 8px;
    border: none;
    font-size: 12px;
    font-weight: 700;
    display: flex;
    align-items: center;
    gap: 6px;
    color: #fff;
}

.olv3-af {
    width: 620px;
}

.olv3-af .bd {
    display: flex;
    flex-direction: column;
    gap: 14px;
    max-height: calc(100vh - 260px);
    overflow-y: auto;
}

.olv3-af .sec {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: .6px;
    color: #8a90ad;
    margin-bottom: 6px;
}

.olv3-af .g2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
}

.olv3-af .g3 {
    display: grid;
    grid-template-columns: 1.2fr 1fr 1fr;
    gap: 12px;
    align-items: end;
}

.olv3-af input,
.olv3-af select,
.olv3-af textarea {
    width: 100%;
    box-sizing: border-box;
    border: 1px solid #dde2f3;
    border-radius: 9px;
    padding: 0 10px;
    height: 38px;
    font-size: 13px;
    font-family: inherit;
    color: #161a33;
    background: #fff;
    outline: none;
}

.olv3-af textarea {
    height: 90px;
    padding: 10px;
    resize: vertical;
    line-height: 1.5;
}

.olv3-af input:focus,
.olv3-af select:focus,
.olv3-af textarea:focus {
    border-color: var(--ac);
    box-shadow: 0 0 0 3px rgba(47, 77, 224, .08);
}

.olv3-af .seg {
    display: flex;
    background: #f1f3f9;
    border-radius: 10px;
    padding: 3px;
    gap: 3px;
}

.olv3-af .seg button {
    flex: 1;
    height: 34px;
    border: none;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 600;
    background: transparent;
    color: #5b6180;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
}

.olv3-af .seg button.on {
    background: #fff;
    color: var(--ac);
    box-shadow: 0 1px 3px rgba(29, 43, 134, .12);
}

.olv3-af .seg button i {
    width: 8px;
    height: 8px;
    border-radius: 50%;
}

.olv3-af .qk {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 8px;
}

.olv3-af .qk button {
    height: 26px;
    padding: 0 10px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 600;
    border: 1px solid #dde2f3;
    background: #fff;
    color: #5b6180;
}

.olv3-af .qk button.on {
    border-color: var(--ac);
    background: var(--acbg);
    color: var(--ac);
}

.olv3-af .when {
    font-size: 12px;
    color: var(--ac);
    font-weight: 600;
    margin-top: 6px;
}

.olv3-af .cust {
    display: flex;
    align-items: center;
    gap: 10px;
    border-radius: 10px;
    background: #f8f9fe;
    padding: 10px 12px;
}

.olv3-af .cust .av {
    width: 34px;
    height: 34px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-weight: 700;
    background: #e8edff;
    color: #2f4de0;
    flex-shrink: 0;
}

.olv3-af .cust .s {
    font-size: 12px;
    color: #6b7190;
}

.olv3-ms {
    position: relative;
}

.olv3-ms .box {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    min-height: 42px;
    box-sizing: border-box;
    border: 1px solid #dde2f3;
    border-radius: 10px;
    padding: 5px 8px;
    background: #fff;
    cursor: text;
}

.olv3-ms.open .box {
    border-color: var(--ac);
}

.olv3-ms .chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    border-radius: 999px;
    padding: 2px 6px 2px 2px;
    font-size: 12px;
    font-weight: 600;
}

.olv3-ms .chip .a {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 10px;
    font-weight: 700;
    background: #fff;
}

.olv3-ms .chip button {
    border: none;
    background: transparent;
    padding: 0;
    font-size: 14px;
    line-height: 1;
    color: inherit;
    opacity: .7;
}

.olv3-ms .box input {
    flex: 1;
    min-width: 120px;
    border: none !important;
    box-shadow: none !important;
    height: 28px;
    padding: 0 4px;
}

.olv3-ms .list {
    display: none;
    position: absolute;
    left: 0;
    right: 0;
    top: calc(100% + 6px);
    max-height: 220px;
    overflow-y: auto;
    background: #fff;
    border: 1px solid #dde2f3;
    border-radius: 10px;
    box-shadow: 0 12px 30px rgba(29, 43, 134, .14);
    z-index: 5;
}

.olv3-ms.open .list {
    display: block;
}

.olv3-ms .opt {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 12px;
    border: none;
    border-bottom: 1px solid #f1f3fa;
    background: #fff;
    text-align: left;
}

.olv3-ms .opt.on {
    background: var(--acbg);
}

.olv3-ms .opt .a {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    font-weight: 700;
    flex-shrink: 0;
}

.olv3-ms .opt b {
    display: block;
    font-size: 13px;
}

.olv3-ms .opt span.s {
    font-size: 11px;
    color: #8a90ad;
}

.olv3-ms .opt .ck {
    margin-left: auto;
    width: 18px;
    height: 18px;
    border-radius: 5px;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-weight: 700;
    color: #fff;
    border: 1.5px solid #c3c9de;
}

.olv3-ms .opt.on .ck {
    border-color: var(--ac);
    background: var(--ac);
}



[data-route^="opp-list-v3"] .olv3-doc {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 5px 0;
}

[data-route^="opp-list-v3"] .olv3-doc .t {
    width: 26px;
    height: 26px;
    border-radius: 6px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 8px;
    font-weight: 800;
}

[data-route^="opp-list-v3"] .olv3-doc a {
    display: block;
    font-size: 11px;
    font-weight: 600;
    color: var(--ink);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

[data-route^="opp-list-v3"] .olv3-doc .s {
    font-size: 10px;
    color: #8a90ad;
}

[data-route^="opp-list-v3"] .olv3-flow {
    display: flex;
    gap: 8px;
}

[data-route^="opp-list-v3"] .olv3-flow .rail {
    display: flex;
    flex-direction: column;
    align-items: center;
}

[data-route^="opp-list-v3"] .olv3-flow .dt {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 9px;
    font-weight: 700;
}

[data-route^="opp-list-v3"] .olv3-flow .ln {
    flex-grow: 1;
    width: 2px;
    min-height: 8px;
    margin: 2px 0;
}

[data-route^="opp-list-v3"] .olv3-flow .bd {
    flex-grow: 1;
    min-width: 0;
    display: flex;
    justify-content: space-between;
    gap: 6px;
    padding-bottom: 8px;
}

[data-route^="opp-list-v3"] .olv3-flow .bd b {
    display: block;
    font-size: 11px;
}

[data-route^="opp-list-v3"] .olv3-flow .bd a,
[data-route^="opp-list-v3"] .olv3-flow .bd .s {
    font-size: 10px;
    color: #8a90ad;
}

[data-route^="opp-list-v3"] .olv3-flow .bd a:hover {
    color: var(--brand);
}

[data-route^="opp-list-v3"] .olv3-flow .st {
    display: inline-block;
    font-size: 10px;
    font-weight: 700;
}

[data-route^="opp-list-v3"] .olv3-flow .st.pend {
    background: #fff1d6;
    color: #92400e;
    border-radius: 5px;
    padding: 0 6px;
}


[data-route^="opp-list-v3"] .olv3-bar {
    height: 32px;
    display: flex;
    justify-content: flex-end;
    gap: 6px;
    position: relative;
}

[data-route^="opp-list-v3"] .olv3-bar .b {
    height: 32px;
    padding: 0 12px;
    border-radius: 8px;
    border: 1px solid var(--line);
    background: #fff;
    font-size: 11px;
    font-weight: 600;
    color: #2a3050;
}

[data-route^="opp-list-v3"] .olv3-bar .b.more {
    width: 32px;
    padding: 0;
}

[data-route^="opp-list-v3"] .olv3-bar .create {
    height: 32px;
    padding: 0 12px;
    border-radius: 8px;
    border: none;
    background: var(--brand);
    color: #fff;
    font-size: 11px;
    font-weight: 700;
    display: flex;
    align-items: center;
    gap: 6px;
}

[data-route^="opp-list-v3"] .olv3-cm {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    width: 280px;
    background: #fff;
    border: 1px solid var(--line);
    border-radius: 12px;
    box-shadow: 0 14px 36px rgba(29, 43, 134, .16);
    z-index: 30;
    overflow: hidden;
    display: none;
    flex-direction: column;
}

[data-route^="opp-list-v3"] .olv3-cm.open {
    display: flex;
}

[data-route^="opp-list-v3"] .olv3-cm .cap {
    padding: 8px 12px;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: .5px;
    color: #8a90ad;
    border-bottom: 1px solid #f1f3f8;
}

[data-route^="opp-list-v3"] .olv3-cm button {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 12px;
    border: none;
    border-bottom: 1px solid #f1f3f8;
    background: #fff;
    text-align: left;
}

[data-route^="opp-list-v3"] .olv3-cm button:hover {
    background: #fafbff;
}

[data-route^="opp-list-v3"] .olv3-cm .ic {
    width: 30px;
    height: 30px;
    border-radius: 8px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 10px;
    font-weight: 800;
}

[data-route^="opp-list-v3"] .olv3-cm b {
    display: block;
    font-size: 12px;
}

[data-route^="opp-list-v3"] .olv3-cm .s {
    display: block;
    font-size: 10px;
    color: #8a90ad;
    margin-top: 1px;
}

[data-route^="opp-list-v3"] .olv3-cm .n {
    margin-left: auto;
    font-size: 10px;
    font-weight: 600;
    white-space: nowrap;
    color: #4b5270;
}

[data-route^="opp-list-v3"] .olv3-coach {
    background: #f3f0ff;
    border: 1px solid #ddd6fe;
    border-radius: 12px;
    padding: 12px 14px;
}

[data-route^="opp-list-v3"] .olv3-coach .beta {
    background: #ede9fe;
    color: #6d28d9;
    border-radius: 5px;
    padding: 1px 6px;
    font-size: 9px;
    font-weight: 800;
}

[data-route^="opp-list-v3"] .olv3-coach .f {
    margin-top: 8px;
    height: 28px;
    padding: 0 10px;
    border-radius: 7px;
    border: 1px solid #c4b5fd;
    background: #fff;
    color: #6d28d9;
    font-size: 11px;
    font-weight: 700;
}

[data-route^="opp-list-v3"] .olv3-ins {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px 6px;
}

[data-route^="opp-list-v3"] .olv3-ins>div {
    display: flex;
    gap: 6px;
    align-items: flex-start;
    min-width: 0;
}

[data-route^="opp-list-v3"] .olv3-ins .ic {
    width: 24px;
    height: 24px;
    border-radius: 7px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-weight: 700;
    background: #f3f5fa;
}

[data-route^="opp-list-v3"] .olv3-ins b {
    display: block;
    font-size: 13px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

[data-route^="opp-list-v3"] .olv3-ins .l {
    font-size: 10px;
    color: var(--muted);
}

.olv3-sel .tr {
    grid-template-columns: 22px minmax(0, 1fr) 60px 110px !important;
}

.olv3-sel .th {
    grid-template-columns: 22px minmax(0, 1fr) 60px 110px !important;
}


[data-route^="opp-list-v3"] .olv3-sk {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
}

[data-route^="opp-list-v3"] .olv3-sk span {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    border-radius: 7px;
    padding: 3px 8px;
    font-size: 11px;
    font-weight: 600;
}

[data-route^="opp-list-v3"] .olv3-sk i {
    width: 6px;
    height: 6px;
    border-radius: 50%;
}

[data-route^="opp-list-v3"] .olv3-sec {
    font-size: 11px;
    font-weight: 600;
    margin: 10px 0 4px;
}

[data-route^="opp-list-v3"] .olv3-xs {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 5px 0;
    font-size: 11px;
    transition: background 0.15s;
}

[data-route^="opp-list-v3"] .olv3-xs .g {
    min-width: 26px;
    height: 18px;
    padding: 0 4px;
    border-radius: 4px;
    background: #e8edff;
    color: var(--brand);
    font-size: 9px;
    font-weight: 800;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    letter-spacing: 0.2px;
}

[data-route^="opp-list-v3"] .olv3-xs b {
    flex-grow: 1;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
}

[data-route^="opp-list-v3"] .olv3-xs button {
    height: 22px;
    padding: 0 8px;
    border-radius: 6px;
    border: 1px solid #c7d2fe;
    background: #fff;
    color: var(--brand);
    font-size: 10px;
    font-weight: 700;
    cursor: pointer;
    flex-shrink: 0;
    transition: all 0.15s;
}

[data-route^="opp-list-v3"] .olv3-xs button:hover {
    background: var(--brand);
    color: #fff;
    border-color: var(--brand);
}

[data-route^="opp-list-v3"] .olv3-xs-hidden {
    display: none !important;
}

[data-route^="opp-list-v3"] .olv3-xs-more-btn {
    text-align: center;
    padding: 6px 0 2px;
    font-size: 11px;
    font-weight: 600;
    color: var(--brand, #2f4de0);
    cursor: pointer;
    border-top: 1px dashed #e2e8f0;
    margin-top: 6px;
    transition: color 0.15s;
    user-select: none;
}

[data-route^="opp-list-v3"] .olv3-xs-more-btn:hover {
    color: #1e3a8a;
    text-decoration: underline;
}

[data-route^="opp-list-v3"] .olv3-xs-search-input {
    width: 100%;
    font-size: 11px;
    padding: 4px 8px;
    border: 1px solid #d1d5db;
    border-radius: 5px;
    background: #f8fafc;
    outline: none;
    margin: 6px 0 4px;
    box-sizing: border-box;
}

[data-route^="opp-list-v3"] .olv3-xs-search-input:focus {
    background: #fff;
    border-color: var(--brand, #2f4de0);
    box-shadow: 0 0 0 2px rgba(47, 77, 224, 0.12);
}


[data-route^="opp-list-v3"] .olv3-comp {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 4px;
}

[data-route^="opp-list-v3"] .olv3-comp .lg {
    width: 30px;
    height: 30px;
    border-radius: 8px;
    font-weight: 800;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

[data-route^="opp-list-v3"] .olv3-win {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    color: #2a3050;
    margin-top: 3px;
}

[data-route^="opp-list-v3"] .olv3-win i {
    width: 13px;
    height: 13px;
    border-radius: 50%;
    background: #10b981;
    color: #fff;
    font-size: 8px;
    font-style: normal;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

[data-route^="opp-list-v3"] .olv3-gr {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
}

[data-route^="opp-list-v3"] .olv3-gr>div {
    border: 1px solid #eef1f6;
    border-radius: 8px;
    padding: 7px 8px;
    min-width: 0;
}

[data-route^="opp-list-v3"] .olv3-gr b {
    font-size: 15px;
    white-space: nowrap;
}

[data-route^="opp-list-v3"] .olv3-gr .l {
    font-size: 10px;
    color: var(--muted);
}


[data-route^="opp-list-v3"] .olv3-list {
    padding: 16px 20px 24px;
}

[data-route^="opp-list-v3"] .olv3-lhead {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 14px;
}

[data-route^="opp-list-v3"] .olv3-lhead .t {
    font-size: 20px;
    font-weight: 700;
}

[data-route^="opp-list-v3"] .olv3-lhead .c {
    font-size: 12px;
    color: var(--muted);
    margin-left: 10px;
}

[data-route^="opp-list-v3"] .olv3-newbtn {
    height: 34px;
    padding: 0 14px;
    border-radius: 8px;
    border: none;
    background: var(--brand);
    color: #fff;
    font-size: 12px;
    font-weight: 700;
    display: flex;
    align-items: center;
    gap: 6px;
}

[data-route^="opp-list-v3"] .olv3-lkpis {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 12px;
}

[data-route^="opp-list-v3"] .olv3-lkpis .s {
    font-size: 10px;
    color: #8a90ad;
    margin-top: 2px;
}

[data-route^="opp-list-v3"] .olv3-list {
    display: none;
}

[data-route^="opp-list-v3"] .olv3-ltbl {
    background: #fff;
    border: 1px solid var(--line);
    border-radius: 12px;
    overflow: visible;
}

[data-route^="opp-list-v3"] .olv3-ltbl [data-l="table"] {
    overflow-x: auto;
    width: 100%;
    -webkit-overflow-scrolling: touch;
}

[data-route^="opp-list-v3"] .olv3-lbar {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 14px;
    border-bottom: 1px solid #eef1f6;
    position: relative;
    flex-wrap: wrap;
}

[data-route^="opp-list-v3"] .olv3-lgrp {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
}

[data-route^="opp-list-v3"] .olv3-lgrp-adv {
    margin-left: auto;
}

[data-route^="opp-list-v3"] .olv3-fbtns,
[data-route^="opp-list-v3"] .olv3-fbtns-more {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
}

[data-route^="opp-list-v3"] .olv3-lbar .rc {
    margin-left: 4px;
    font-size: 11.5px;
    font-weight: 600;
    color: var(--brand);
    display: inline-flex;
    align-items: center;
    gap: 5px;
    white-space: nowrap;
    background: #eef2ff;
    padding: 3px 10px;
    border-radius: 999px;
}

[data-route^="opp-list-v3"] .olv3-lbar .rc b {
    color: #1e2540;
    font-weight: 700;
}

[data-route^="opp-list-v3"] .olv3-lgrid {
    display: grid;
    grid-template-columns: 22px 160px minmax(200px, 1.2fr) 120px 100px 110px 100px 110px 130px 130px;
    gap: 12px;
    align-items: center;
    padding: 10px 14px;
    min-width: 1320px;
    width: 100%;
    box-sizing: border-box;
}

[data-route^="opp-list-v3"] .olv3-lmod {
    min-width: 0;
    font-size: 11px;
    font-weight: 500;
    color: #4b5270;
    white-space: nowrap;
}

[data-route^="opp-list-v3"] .olv3-lth {
    background: var(--bg);
    border-bottom: 1px solid #eef1f6;
    padding-top: 9px;
    padding-bottom: 9px;
}

[data-route^="opp-list-v3"] .olv3-lth button,
[data-route^="opp-list-v3"] .olv3-lth .th-col {
    border: none;
    background: transparent;
    padding: 0;
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 11px;
    font-weight: 600;
    color: #4b5270;
    width: 100%;
    box-sizing: border-box;
}

[data-route^="opp-list-v3"] .olv3-lth .th-col {
    cursor: default;
    user-select: none;
}

[data-route^="opp-list-v3"] .olv3-lth button.on {
    color: var(--brand);
}

[data-route^="opp-list-v3"] .olv3-lth button.r,
[data-route^="opp-list-v3"] .olv3-lth .th-col.r {
    justify-content: flex-end;
}

[data-route^="opp-list-v3"] .olv3-lth button i {
    font-style: normal;
    font-size: 10px;
    opacity: .35;
}

[data-route^="opp-list-v3"] .olv3-lth button.on i {
    opacity: 1;
}

[data-route^="opp-list-v3"] .olv3-lrow {
    border-bottom: 1px solid #f1f3f8;
    cursor: pointer;
}

[data-route^="opp-list-v3"] .olv3-lrow:hover {
    background: #fafbff;
}

[data-route^="opp-list-v3"] .olv3-lrow.sel {
    background: #f5f7ff;
}

[data-route^="opp-list-v3"] .olv3-lck {
    width: 16px;
    height: 16px;
    border-radius: 4px;
    box-sizing: border-box;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 10px;
    font-weight: 700;
    color: #fff;
    border: 1.5px solid #c3c9de;
    background: #fff;
}

[data-route^="opp-list-v3"] .olv3-lck.on {
    border-color: var(--brand);
    background: var(--brand);
}

[data-route^="opp-list-v3"] .olv3-lid-cell {
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-width: 0;
    line-height: 1.3;
}

[data-route^="opp-list-v3"] .olv3-lid-cell .olv3-lsubj {
    font-size: 12px;
    font-weight: 600;
    color: #1e2540;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

[data-route^="opp-list-v3"] .olv3-lrow .id {
    color: var(--brand);
    font-weight: 600;
    font-size: 11px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

[data-route^="opp-list-v3"] .olv3-lcust {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
}

[data-route^="opp-list-v3"] .olv3-lcust .av {
    width: 30px;
    height: 30px;
    border-radius: 8px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    font-weight: 700;
}

[data-route^="opp-list-v3"] .olv3-lcust b,
[data-route^="opp-list-v3"] .olv3-lcust .s {
    display: block;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

[data-route^="opp-list-v3"] .olv3-lcust .s {
    font-size: 11px;
    color: #8a90ad;
}

[data-route^="opp-list-v3"] .olv3-lcust a:hover {
    color: var(--brand) !important;
    text-decoration: underline !important;
}

[data-route^="opp-list-v3"] .olv3-lst {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-weight: 600;
    color: #2a3050;
}

[data-route^="opp-list-v3"] .olv3-lst i {
    width: 7px;
    height: 7px;
    border-radius: 50%;
}

[data-route^="opp-list-v3"] .olv3-lprob {
    display: flex;
    align-items: center;
    gap: 8px;
}

[data-route^="opp-list-v3"] .olv3-lprob .tr {
    flex-grow: 1;
    height: 6px;
    border-radius: 999px;
    background: #eef1f6;
    overflow: hidden;
}

[data-route^="opp-list-v3"] .olv3-lprob .tr span {
    display: block;
    height: 100%;
    border-radius: 999px;
}

[data-route^="opp-list-v3"] .olv3-lprob b {
    width: 32px;
    text-align: right;
    font-weight: 600;
}

[data-route^="opp-list-v3"] .olv3-lown {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
}

[data-route^="opp-list-v3"] .olv3-lown .av {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 9px;
    font-weight: 700;
}

[data-route^="opp-list-v3"] .olv3-lown span:last-child {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

[data-route^="opp-list-v3"] .olv3-lfoot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 14px;
    font-size: 11px;
    color: var(--muted);
}

[data-route^="opp-list-v3"] .olv3-pg {
    display: flex;
    align-items: center;
    gap: 4px;
}

[data-route^="opp-list-v3"] .olv3-pg button {
    min-width: 28px;
    height: 28px;
    padding: 0 8px;
    border-radius: 7px;
    font-size: 12px;
    font-weight: 600;
    border: 1px solid var(--line);
    background: #fff;
    color: #2a3050;
}

[data-route^="opp-list-v3"] .olv3-pg button.on {
    border: none;
    background: var(--brand);
    color: #fff;
}

[data-route^="opp-list-v3"] .olv3-pg button:disabled {
    color: #c3c9de;
    cursor: default;
}


[data-route^="opp-list-v3"] .olv3-fb {
    position: relative;
    width: 148px;
    min-width: 148px;
    max-width: 148px;
    flex: 0 0 148px;
}

[data-route^="opp-list-v3"] .olv3-fbtn {
    width: 100%;
    height: 32px;
    padding: 0 10px;
    border-radius: 8px;
    font-size: 12px;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 6px;
    border: 1px solid #dde2f3;
    background: #fff;
    color: #2a3050;
    box-sizing: border-box;
    cursor: pointer;
    white-space: nowrap;
    overflow: hidden;
}

[data-route^="opp-list-v3"] .olv3-fbtn .lbl {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
    flex: 1 1 auto;
    text-align: left;
}

[data-route^="opp-list-v3"] .olv3-fbtn svg:last-child {
    flex-shrink: 0;
    margin-left: auto;
}

[data-route^="opp-list-v3"] .olv3-fbtn svg:first-child:not(:last-child) {
    flex-shrink: 0;
}

[data-route^="opp-list-v3"] .olv3-fbtn.on {
    border: 1.5px solid var(--brand);
    background: #eef2ff;
    color: var(--brand);
}

[data-route^="opp-list-v3"] .olv3-fbtn .bd {
    min-width: 16px;
    height: 16px;
    border-radius: 999px;
    background: var(--brand);
    color: #fff;
    font-size: 10px;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0 4px;
    box-sizing: border-box;
}

[data-route^="opp-list-v3"] .olv3-pop {
    position: absolute;
    top: calc(100% + 6px);
    left: 0;
    width: 300px;
    max-width: min(320px, calc(100vw - 20px));
    background: #fff;
    border: 1px solid var(--line);
    border-radius: 12px;
    box-shadow: 0 14px 36px rgba(29, 43, 134, .16);
    z-index: 1050;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
}

[data-route^="opp-list-v3"] .olv3-fb:nth-child(n+3) .olv3-pop,
[data-route^="opp-list-v3"] .olv3-sv {
    left: auto;
    right: 0;
}

[data-route^="opp-list-v3"] .olv3-pop.olv3-pop-status {
    width: 220px;
    max-width: calc(100vw - 20px);
    padding: 4px 0;
}

[data-route^="opp-list-v3"] .olv3-pop .q {
    position: relative;
    padding: 8px;
    display: flex;
    align-items: center;
}

[data-route^="opp-list-v3"] .olv3-pop .q input {
    width: 100%;
    box-sizing: border-box;
    height: 32px;
    border: 1px solid #dde2f3;
    border-radius: 8px;
    padding: 0 28px 0 10px;
    font-size: 12px;
    outline: none;
    background: #fff;
    transition: border-color 0.15s;
}

[data-route^="opp-list-v3"] .olv3-pop .q input:focus {
    border-color: var(--brand);
}

[data-route^="opp-list-v3"] .olv3-q-clear {
    position: absolute;
    right: 14px;
    top: 50%;
    transform: translateY(-50%);
    width: 18px;
    height: 18px;
    border: none;
    background: #e2e8f0;
    color: #64748b;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    font-size: 14px;
    line-height: 1;
    padding: 0;
    transition: background 0.15s, color 0.15s;
    user-select: none;
}

[data-route^="opp-list-v3"] .olv3-q-clear:hover {
    background: #cbd5e1;
    color: #0f172a;
}

[data-route^="opp-list-v3"] .olv3-pop .ls {
    max-height: 260px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
}

[data-route^="opp-list-v3"] .olv3-pop .op {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 7px 12px;
    border: none;
    background: #fff;
    text-align: left;
}

[data-route^="opp-list-v3"] .olv3-pop .op.on {
    background: #f5f7ff;
}

[data-route^="opp-list-v3"] .olv3-pop .op b {
    display: block;
    font-size: 12px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

[data-route^="opp-list-v3"] .olv3-pop .op .s {
    display: block;
    font-size: 11px;
    color: #6b7190;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

[data-route^="opp-list-v3"] .olv3-pop .op .av {
    width: 26px;
    height: 26px;
    border-radius: 7px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 10px;
    font-weight: 700;
}

[data-route^="opp-list-v3"] .olv3-pop .op .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
}

[data-route^="opp-list-v3"] .olv3-pop .op .n {
    margin-left: auto;
    color: #8a90ad;
    font-size: 11px;
}

[data-route^="opp-list-v3"] .olv3-pop .ft {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 8px 10px;
    border-top: 1px solid #f1f3f8;
    position: sticky;
    bottom: 0;
    background: #fff;
    z-index: 5;
    flex-shrink: 0;
}

[data-route^="opp-list-v3"] .olv3-pop .ft .clr {
    border: none;
    background: transparent;
    padding: 0;
    color: var(--muted);
    font-size: 11px;
    font-weight: 600;
}

[data-route^="opp-list-v3"] .olv3-pop .ft .ok {
    height: 26px;
    padding: 0 10px;
    border-radius: 6px;
    border: none;
    background: var(--brand);
    color: #fff;
    font-size: 11px;
    font-weight: 700;
}

[data-route^="opp-list-v3"] .olv3-pop .none {
    padding: 14px 12px;
    font-size: 12px;
    color: #8a90ad;
}

[data-route^="opp-list-v3"] .olv3-lchips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    padding: 10px 14px;
    border-bottom: 1px solid #eef1f6;
    background: #fbfcff;
}

[data-route^="opp-list-v3"] .olv3-lchip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 24px;
    padding: 0 4px 0 9px;
    border-radius: 999px;
    background: #eef2ff;
    color: var(--brand);
    font-size: 11px;
    font-weight: 600;
}

[data-route^="opp-list-v3"] .olv3-lchip em {
    font-style: normal;
    color: var(--muted);
    font-weight: 500;
}

[data-route^="opp-list-v3"] .olv3-lchip button {
    width: 18px;
    height: 18px;
    border-radius: 50%;
    border: none;
    background: #fff;
    color: var(--brand);
    padding: 0;
    font-size: 12px;
    line-height: 1;
}

[data-route^="opp-list-v3"] .olv3-lchips .clrall {
    border: none;
    background: transparent;
    padding: 0 4px;
    color: #be123c;
    font-size: 11px;
    font-weight: 600;
}



[data-route^="opp-list-v3"] .olv3-pop.olv3-adv,
[data-route^="opp-list-v3"] .olv3-adv {
    width: 480px;
    max-width: calc(100vw - 30px);
    left: 0;
    right: auto;
    overflow: visible !important;
    box-shadow: 0 8px 24px rgba(29, 43, 134, .12);
}

[data-route^="opp-list-v3"] .olv3-adv .hd {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 6px 10px;
    border-bottom: 1px solid #f1f3f8;
}

[data-route^="opp-list-v3"] .olv3-adv .hd b {
    font-size: 11.5px;
    color: #1e293b;
    font-weight: 600;
}

[data-route^="opp-list-v3"] .olv3-adv .hd span {
    font-size: 10.5px;
    color: #8a90ad;
}

[data-route^="opp-list-v3"] .olv3-adv .rows {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 6px 10px;
    overflow: visible !important;
    position: relative;
    z-index: 20;
}

[data-route^="opp-list-v3"] .olv3-adv .cr {
    display: grid;
    grid-template-columns: 38px 125px 105px 1fr 24px;
    gap: 6px;
    align-items: center;
    position: relative;
}

[data-route^="opp-list-v3"] .olv3-adv .cr .lead {
    font-size: 11px;
    color: #8a90ad;
    text-align: right;
    font-weight: 500;
    white-space: nowrap;
    padding-right: 2px;
}

[data-route^="opp-list-v3"] .olv3-adv select,
[data-route^="opp-list-v3"] .olv3-adv input {
    height: 26px;
    box-sizing: border-box;
    border: 1px solid #dde2f3;
    border-radius: 5px;
    padding: 0 5px;
    font-size: 11px;
    background: #fff;
    outline: none;
    width: 100%;
    min-width: 0;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-f-drop {
    position: relative;
    width: 100%;
    min-width: 0;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-f-btn {
    height: 26px;
    width: 100%;
    box-sizing: border-box;
    border: 1px solid #dde2f3;
    border-radius: 5px;
    padding: 0 6px;
    font-size: 11px;
    background: #fff;
    outline: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
    cursor: pointer;
    color: #1e293b;
    text-align: left;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-f-btn:hover,
[data-route^="opp-list-v3"] .olv3-adv .olv3-f-btn:focus {
    border-color: var(--brand);
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-f-btn .f-txt {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
    flex-grow: 1;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-f-btn svg {
    flex-shrink: 0;
    color: #8a90ad;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-f-menu {
    display: none;
    position: absolute;
    top: calc(100% + 4px);
    left: 0;
    width: 235px;
    background: #ffffff;
    border: 1px solid #cbd5e1;
    border-radius: 7px;
    box-shadow: 0 12px 30px rgba(15, 23, 42, 0.18);
    z-index: 9999;
    flex-direction: column;
    padding: 6px;
    box-sizing: border-box;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-f-menu.open {
    display: flex;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-f-search-wrap {
    position: relative;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 7px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 5px;
    margin-bottom: 5px;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-f-q {
    width: 100%;
    height: 20px;
    box-sizing: border-box;
    border: none;
    background: transparent;
    padding: 0 18px 0 0;
    font-size: 11px;
    outline: none;
    color: #0f172a;
}

[data-route^="opp-list-v3"] .olv3-f-q-clear {
    position: absolute;
    right: 6px;
    top: 50%;
    transform: translateY(-50%);
    width: 15px;
    height: 15px;
    border: none;
    background: #e2e8f0;
    color: #64748b;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    font-size: 12px;
    line-height: 1;
    padding: 0;
    transition: background 0.15s, color 0.15s;
    user-select: none;
}

[data-route^="opp-list-v3"] .olv3-f-q-clear:hover {
    background: #cbd5e1;
    color: #0f172a;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-f-list {
    max-height: 175px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 1px;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-f-list::-webkit-scrollbar {
    width: 4px;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-f-list::-webkit-scrollbar-thumb {
    background: #cbd5e1;
    border-radius: 4px;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-f-opt {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 4px 6px;
    font-size: 11px;
    color: #334155;
    border-radius: 4px;
    cursor: pointer;
    transition: background-color .1s, color .1s;
    gap: 6px;
    min-height: 24px;
    box-sizing: border-box;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-f-opt:hover {
    background: #f1f5f9;
    color: var(--brand);
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-f-opt.on {
    background: #eff6ff;
    color: var(--brand);
    font-weight: 600;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-f-opt .f-name {
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    flex-grow: 1;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-f-opt .f-tag {
    font-size: 9.5px;
    font-weight: 600;
    padding: 1px 5px;
    border-radius: 4px;
    background: #f1f5f9;
    color: #64748b;
    flex-shrink: 0;
    letter-spacing: 0.2px;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-f-opt .f-chk {
    font-size: 11px;
    font-weight: bold;
    color: var(--brand);
    margin-left: 2px;
    flex-shrink: 0;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-f-empty {
    padding: 12px;
    text-align: center;
    font-size: 11px;
    color: #94a3b8;
    display: none;
}

/* Custom Link Value Dropdown in Advanced Filter */
[data-route^="opp-list-v3"] .olv3-adv .olv3-v-link-wrap {
    position: relative;
    width: 100%;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-v-link-input {
    width: 100%;
    height: 26px;
    box-sizing: border-box;
    border: 1px solid #dde2f3;
    border-radius: 5px;
    padding: 0 6px;
    font-size: 11px;
    background: #fff;
    outline: none;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-v-link-input:focus {
    border-color: var(--brand);
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-v-link-menu {
    display: none;
    position: absolute;
    top: calc(100% + 4px);
    left: 0;
    width: 235px;
    background: #ffffff;
    border: 1px solid #cbd5e1;
    border-radius: 7px;
    box-shadow: 0 12px 30px rgba(15, 23, 42, 0.18);
    z-index: 9999;
    flex-direction: column;
    padding: 4px;
    box-sizing: border-box;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-v-link-menu.open {
    display: flex;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-v-link-list {
    max-height: 160px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 1px;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-v-link-list::-webkit-scrollbar {
    width: 4px;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-v-link-list::-webkit-scrollbar-thumb {
    background: #cbd5e1;
    border-radius: 4px;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-v-link-opt {
    padding: 5px 8px;
    border-radius: 4px;
    cursor: pointer;
    font-size: 11px;
    color: #1e293b;
    transition: background-color .1s;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-v-link-opt:hover {
    background: #eff6ff;
    color: var(--brand);
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-v-link-opt .opt-val {
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-v-link-opt .opt-desc {
    font-size: 9.5px;
    color: #64748b;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    margin-top: 1px;
}

[data-route^="opp-list-v3"] .olv3-adv .olv3-v-link-loading,
[data-route^="opp-list-v3"] .olv3-adv .olv3-v-link-empty {
    padding: 10px;
    text-align: center;
    font-size: 11px;
    color: #94a3b8;
}

[data-route^="opp-list-v3"] .olv3-adv select[data-k="op"] {
    width: 100%;
    min-width: 0;
}

[data-route^="opp-list-v3"] .olv3-adv select:focus,
[data-route^="opp-list-v3"] .olv3-adv input:focus {
    border-color: var(--brand);
}

[data-route^="opp-list-v3"] .olv3-adv .rm {
    width: 20px;
    height: 20px;
    border-radius: 4px;
    border: 1px solid #fde2e6;
    background: #fff5f6;
    color: #be123c;
    padding: 0;
    font-size: 13px;
    line-height: 18px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
}

[data-route^="opp-list-v3"] .olv3-adv .add {
    align-self: flex-start;
    border: none;
    background: transparent;
    padding: 3px 0 0 48px;
    color: var(--brand);
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
}

[data-route^="opp-list-v3"] .olv3-adv .af {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 6px 10px;
    border-top: 1px solid #f1f3f8;
    background: #fbfcff;
    border-radius: 0 0 10px 10px;
    position: relative;
    z-index: 5;
}

[data-route^="opp-list-v3"] .olv3-adv .af .clr {
    border: none;
    background: transparent;
    padding: 0;
    color: var(--muted);
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
}

[data-route^="opp-list-v3"] .olv3-adv .af .cc {
    height: 24px;
    padding: 0 9px;
    border-radius: 5px;
    border: 1px solid #d5dbec;
    background: #fff;
    color: #2a3050;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
}

[data-route^="opp-list-v3"] .olv3-adv .af .ap {
    height: 24px;
    padding: 0 11px;
    border-radius: 5px;
    border: none;
    background: var(--brand);
    color: #fff;
    font-size: 11px;
    font-weight: 700;
    cursor: pointer;
}

[data-route^="opp-list-v3"] .olv3-adv .af .sv {
    height: 24px;
    padding: 0 9px;
    border-radius: 5px;
    border: 1px solid #c7d2fe;
    background: #eef2ff;
    color: #3730a3;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    white-space: nowrap;
}

[data-route^="opp-list-v3"] .olv3-adv .af .sv:hover {
    background: #e0e7ff;
    border-color: #a5b4fc;
}

[data-route^="opp-list-v3"] .olv3-adv-acts {
    display: flex;
    gap: 5px;
}

[data-route^="opp-list-v3"] .olv3-sv-save-row {
    display: flex;
    gap: 6px;
}

[data-route^="opp-list-v3"] .olv3-sv {
    width: 280px;
    max-width: calc(100vw - 30px);
    left: auto;
    right: 0;
    box-shadow: 0 8px 24px rgba(29, 43, 134, .12);
}

[data-route^="opp-list-v3"] .olv3-sv .lst {
    max-height: 180px;
    overflow-y: auto;
}

[data-route^="opp-list-v3"] .olv3-sv .cap {
    padding: 6px 10px;
    font-size: 9.5px;
    font-weight: 700;
    letter-spacing: .5px;
    color: #8a90ad;
    border-bottom: 1px solid #f1f3f8;
}

[data-route^="opp-list-v3"] .olv3-sv .it {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 5px 8px 5px 10px;
    border-bottom: 1px solid #f1f3f8;
}

[data-route^="opp-list-v3"] .olv3-sv .it.on {
    background: #f5f7ff;
}

[data-route^="opp-list-v3"] .olv3-sv .it .go {
    flex-grow: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 6px;
    border: none;
    background: transparent;
    padding: 0;
    text-align: left;
}

[data-route^="opp-list-v3"] .olv3-sv .it .dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    flex-shrink: 0;
    background: #c3c9de;
}

[data-route^="opp-list-v3"] .olv3-sv .it.on .dot {
    background: var(--brand);
}

[data-route^="opp-list-v3"] .olv3-sv .it b {
    display: block;
    font-size: 11px;
    color: var(--ink);
}

[data-route^="opp-list-v3"] .olv3-sv .it .s {
    display: block;
    font-size: 9.5px;
    color: #8a90ad;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

[data-route^="opp-list-v3"] .olv3-sv .it .del {
    width: 20px;
    height: 20px;
    border-radius: 5px;
    border: none;
    background: transparent;
    color: #9aa1bd;
    padding: 0;
    font-size: 13px;
}

[data-route^="opp-list-v3"] .olv3-sv .it .del:hover {
    background: #fff5f6;
    color: #be123c;
}

[data-route^="opp-list-v3"] .olv3-sv .sh {
    font-size: 8.5px;
    font-weight: 700;
    color: #6b7190;
    background: #f1f3f9;
    border-radius: 3px;
    padding: 1px 4px;
}

[data-route^="opp-list-v3"] .olv3-sv .save {
    border-top: 1px solid #f1f3f8;
    padding: 6px 10px;
    background: #fbfcff;
    display: flex;
    flex-direction: column;
    gap: 5px;
}

[data-route^="opp-list-v3"] .olv3-sv .save .lb {
    font-size: 10.5px;
    font-weight: 600;
    color: #4b5270;
}

[data-route^="opp-list-v3"] .olv3-sv .save input {
    flex-grow: 1;
    min-width: 0;
    height: 26px;
    box-sizing: border-box;
    border: 1px solid #dde2f3;
    border-radius: 5px;
    padding: 0 6px;
    font-size: 11px;
    outline: none;
}

[data-route^="opp-list-v3"] .olv3-sv .save button {
    height: 26px;
    padding: 0 10px;
    border-radius: 5px;
    border: none;
    font-size: 11px;
    font-weight: 700;
    background: var(--brand);
    color: #fff;
}

[data-route^="opp-list-v3"] .olv3-sv .save button:disabled {
    background: #e3e7f3;
    color: #9aa1bd;
    cursor: not-allowed;
}

/* ==========================================================================
   RESPONSIVE DESIGN (OPTION 1: ADAPTIVE TABLE + MOBILE CARDS)
   ========================================================================== */

/* ---------- Desktop & Tablet Table Scrolling (≥ 768px) ---------- */
@media (min-width: 768px) {
    [data-route^="opp-list-v3"] .olv3-ltbl [data-l="table"] {
        overflow-x: auto;
        position: relative;
        -webkit-overflow-scrolling: touch;
    }

    /* Subtle custom scrollbar */
    [data-route^="opp-list-v3"] .olv3-ltbl [data-l="table"]::-webkit-scrollbar {
        height: 6px;
    }
    [data-route^="opp-list-v3"] .olv3-ltbl [data-l="table"]::-webkit-scrollbar-track {
        background: #f8fafc;
    }
    [data-route^="opp-list-v3"] .olv3-ltbl [data-l="table"]::-webkit-scrollbar-thumb {
        background: #cbd5e1;
        border-radius: 4px;
    }
}

/* ---------- Laptop & Medium Screen (≤ 1199px) ---------- */
@media (max-width: 1199px) {
    [data-route^="opp-list-v3"] .olv3-lkpis {
        grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    [data-route^="opp-list-v3"] .olv3-wrap {
        grid-template-columns: minmax(0, 1fr) 280px;
        gap: 10px;
    }

    [data-route^="opp-list-v3"] .olv3-kpis {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
    }

    [data-route^="opp-list-v3"] .olv3-hero {
        gap: 10px;
    }

    [data-route^="opp-list-v3"] .olv3-row3 {
        grid-template-columns: 1fr 1fr;
    }

    [data-route^="opp-list-v3"] .olv3-row3 > :last-child {
        grid-column: span 2;
    }

    [data-route^="opp-list-v3"] .olv3-items .olv3-itbl-wrap {
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
    }

    [data-route^="opp-list-v3"] .olv3-items .olv3-igrid {
        min-width: 860px;
    }
}

/* ---------- Tablet & Small Laptop (≤ 991px) ---------- */
@media (max-width: 991px) {
    [data-route^="opp-list-v3"] .olv3-wrap {
        grid-template-columns: 1fr;
        gap: 12px;
    }

    [data-route^="opp-list-v3"] .olv3-hero {
        flex-direction: column;
        align-items: stretch;
        gap: 10px;
    }

    [data-route^="opp-list-v3"] .olv3-hero-right {
        margin-left: 0;
        width: 100%;
        border-top: 1px dashed #eef1f6;
        padding-top: 8px;
        align-items: flex-start;
        text-align: left;
        flex-direction: row;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 8px;
    }

    [data-route^="opp-list-v3"] .olv3-side {
        width: 100%;
    }

    [data-route^="opp-list-v3"] .olv3-kpis {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
    }

    [data-route^="opp-list-v3"] .olv3-row2,
    [data-route^="opp-list-v3"] .olv3-row3,
    [data-route^="opp-list-v3"] .olv3-rowhp {
        grid-template-columns: 1fr;
        gap: 10px;
    }

    [data-route^="opp-list-v3"] .olv3-row3 > * {
        grid-column: 1 / -1;
        min-width: 0;
    }

    [data-route^="opp-list-v3"] .olv3-stage-scroll-container {
        position: relative;
        width: 100%;
        overflow: hidden;
    }

    [data-route^="opp-list-v3"] .olv3-steps-wrap {
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
        padding: 6px 2px 10px;
        margin: 0;
    }

    [data-route^="opp-list-v3"] .olv3-steps {
        display: flex;
        min-width: max-content;
        width: 100%;
        flex-wrap: nowrap;
    }

    [data-route^="opp-list-v3"] .olv3-step {
        min-width: 100px;
        flex: 0 0 100px;
        padding: 0 4px;
    }

    [data-route^="opp-list-v3"] .olv3-items .olv3-itbl-wrap {
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
    }

    [data-route^="opp-list-v3"] .olv3-items .olv3-igrid {
        min-width: 860px;
    }

    .olv3-pk {
        width: calc(100vw - 32px) !important;
        max-width: 880px !important;
    }

    .olv3-pk .flt {
        grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
        gap: 10px !important;
    }

    .olv3-pk .tbl {
        overflow-x: auto !important;
        -webkit-overflow-scrolling: touch !important;
        width: 100% !important;
    }

    .olv3-pk .th,
    .olv3-pk .tr {
        min-width: 640px !important;
    }

    .olv3-pk.ren .th,
    .olv3-pk.ren .tr {
        min-width: 680px !important;
    }

    [data-route^="opp-list-v3"] .olv3-tabs {
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
        flex-wrap: nowrap;
        gap: 6px;
        padding-bottom: 6px;
    }

    [data-route^="opp-list-v3"] .olv3-lbar {
        gap: 10px;
    }

    [data-route^="opp-list-v3"] .olv3-lgrp-quick {
        flex: 1 1 100%;
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
    }

    [data-route^="opp-list-v3"] .olv3-fb {
        flex: 1 1 calc(25% - 8px);
        width: auto;
        min-width: 120px;
        max-width: none;
    }

    [data-route^="opp-list-v3"] .olv3-lgrp-adv {
        margin-left: 0;
        width: 100%;
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding-top: 6px;
        border-top: 1px dashed #eef1f6;
    }
}

/* ---------- Mobile Phones & Small Tablets (≤ 767px) ---------- */
@media (max-width: 767px) {
    /* Page Layout & Container */
    [data-route^="opp-list-v3"] .olv3-list {
        padding: 12px 10px 24px;
    }

    /* List Header */
    [data-route^="opp-list-v3"] .olv3-lhead {
        margin-bottom: 12px;
        gap: 8px;
        flex-wrap: wrap;
    }

    [data-route^="opp-list-v3"] .olv3-lhead .t {
        font-size: 18px;
    }

    [data-route^="opp-list-v3"] .olv3-newbtn {
        height: 32px;
        padding: 0 10px;
        font-size: 11px;
    }

    /* KPI Summary Tiles: 2-column Grid */
    [data-route^="opp-list-v3"] .olv3-lkpis {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
        margin-bottom: 10px;
    }

    [data-route^="opp-list-v3"] .olv3-lkpis > :last-child:nth-child(odd) {
        grid-column: span 2;
    }

    [data-route^="opp-list-v3"] .olv3-lkpis .olv3-kpi {
        padding: 8px 10px;
    }

    [data-route^="opp-list-v3"] .olv3-lkpis .olv3-kpi .v {
        font-size: 15px;
    }

    [data-route^="opp-list-v3"] .olv3-lkpis .olv3-kpi .l {
        font-size: 10.5px;
    }

    /* Filter Toolbar */
    [data-route^="opp-list-v3"] .olv3-lbar {
        padding: 10px;
        gap: 8px;
    }

    [data-route^="opp-list-v3"] .olv3-fb {
        flex: 1 1 calc(50% - 6px);
        min-width: 110px;
    }

    [data-route^="opp-list-v3"] .olv3-fbtn {
        height: 30px;
        font-size: 11px;
        padding: 0 8px;
    }

    [data-route^="opp-list-v3"] .olv3-lgrp-adv {
        flex-wrap: wrap;
        gap: 6px;
    }

    /* Responsive Filter Dropdown in Mobile Mode - Centered & Clamped */
    [data-route^="opp-list-v3"] .olv3-lbar {
        position: relative !important;
    }

    [data-route^="opp-list-v3"] .olv3-fb {
        position: static !important;
    }

    [data-route^="opp-list-v3"] .olv3-pop {
        position: absolute !important;
        top: calc(100% + 4px) !important;
        bottom: auto !important;
        left: 8px !important;
        right: 8px !important;
        width: auto !important;
        max-width: none !important;
        border-radius: 12px !important;
        box-shadow: 0 14px 36px rgba(22, 26, 51, 0.2) !important;
        z-index: 1050 !important;
        border: 1px solid #dde2f3 !important;
        box-sizing: border-box !important;
        background: #ffffff !important;
    }

    [data-route^="opp-list-v3"] .olv3-pop .ls {
        max-height: min(280px, 45vh) !important;
        overflow-y: auto !important;
    }

    [data-route^="opp-list-v3"] .olv3-pop .ft {
        position: sticky !important;
        bottom: 0 !important;
        background: #ffffff !important;
        z-index: 5 !important;
        border-top: 1px solid #f1f3f8 !important;
        padding: 8px 10px !important;
        display: flex !important;
        justify-content: space-between !important;
        align-items: center !important;
    }

    [data-route^="opp-list-v3"] .olv3-pop.olv3-pop-status {
        width: auto !important;
        max-width: none !important;
        left: 8px !important;
        right: 8px !important;
    }

    [data-route^="opp-list-v3"] .olv3-pop.olv3-adv,
    [data-route^="opp-list-v3"] .olv3-adv {
        width: auto !important;
        max-width: none !important;
        left: 8px !important;
        right: 8px !important;
    }

    [data-route^="opp-list-v3"] .olv3-sv {
        width: auto !important;
        max-width: none !important;
        left: 8px !important;
        right: 8px !important;
    }

    [data-route^="opp-list-v3"] .olv3-adv .cr {
        grid-template-columns: 32px 110px 90px 1fr 22px !important;
        gap: 4px !important;
    }

    /* Hide Table Header on Mobile */
    [data-route^="opp-list-v3"] .olv3-lth {
        display: none !important;
    }

    [data-route^="opp-list-v3"] .olv3-ltbl [data-l="table"] {
        overflow-x: visible;
    }

    /* Table Row transformed into Touch-Friendly Opportunity Card */
    [data-route^="opp-list-v3"] .olv3-lgrid.olv3-lrow {
        display: grid !important;
        grid-template-columns: 22px 1fr auto !important;
        grid-template-areas:
            "chk id status"
            ". cust amt"
            ". stage prob"
            ". own close" !important;
        gap: 7px 10px !important;
        padding: 12px 12px !important;
        min-width: 0 !important;
        border-bottom: 1px solid #eef1f6 !important;
        align-items: center !important;
        background: #fff;
    }

    [data-route^="opp-list-v3"] .olv3-lgrid.olv3-lrow:active {
        background: #f8faff;
    }

    [data-route^="opp-list-v3"] .olv3-lrow .olv3-lck {
        grid-area: chk;
        align-self: start;
        margin-top: 2px;
    }

    [data-route^="opp-list-v3"] .olv3-lrow .olv3-lid-cell {
        grid-area: id;
        min-width: 0;
    }

    [data-route^="opp-list-v3"] .olv3-lrow .olv3-lst {
        grid-area: status;
        justify-self: end;
        align-self: start;
        font-size: 11px;
    }

    [data-route^="opp-list-v3"] .olv3-lrow .olv3-lcust {
        grid-area: cust;
        min-width: 0;
    }

    [data-route^="opp-list-v3"] .olv3-lrow .olv3-lamt {
        grid-area: amt;
        justify-self: end;
        font-size: 13px;
        font-weight: 700;
        color: var(--brand);
    }

    [data-route^="opp-list-v3"] .olv3-lrow .olv3-lstg-cell {
        grid-area: stage;
        min-width: 0;
    }

    [data-route^="opp-list-v3"] .olv3-lrow .olv3-lprob {
        grid-area: prob;
        justify-self: end;
        width: 85px;
    }

    [data-route^="opp-list-v3"] .olv3-lrow .olv3-lown {
        grid-area: own;
        min-width: 0;
    }

    [data-route^="opp-list-v3"] .olv3-lrow .olv3-lclose-cell {
        grid-area: close;
        justify-self: end;
        font-size: 10.5px;
        color: var(--muted);
        white-space: nowrap;
    }

    [data-route^="opp-list-v3"] .olv3-lrow .olv3-lmod {
        display: none !important;
    }

    /* Pagination Footer on Mobile */
    [data-route^="opp-list-v3"] .olv3-lfoot {
        flex-direction: column;
        gap: 10px;
        text-align: center;
        padding: 12px 10px;
    }

    [data-route^="opp-list-v3"] .olv3-pg {
        flex-wrap: wrap;
        justify-content: center;
        gap: 5px;
    }

    [data-route^="opp-list-v3"] .olv3-pg button {
        min-width: 32px;
        height: 32px;
        font-size: 12px;
    }

    /* ==========================================================================
       DETAIL VIEW MOBILE RESPONSIVE STACK (≤ 767px)
       ========================================================================== */

    /* Container */
    [data-route^="opp-list-v3"] .olv3-wrap {
        padding: 8px 10px 24px;
        gap: 10px;
        grid-template-columns: 1fr;
    }

    [data-route^="opp-list-v3"] .olv3-main {
        min-width: 0;
        width: 100%;
        gap: 10px;
    }

    /* Breadcrumbs */
    [data-route^="opp-list-v3"] .olv3-crumb {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
        margin-bottom: 6px;
        font-size: 11.5px;
    }

    [data-route^="opp-list-v3"] .olv3-crumb .olv3-crumb-back {
        display: inline-flex;
        align-items: center;
        height: 28px;
        padding: 0 8px;
        background: #f1f3f9;
        border-radius: 6px;
        font-weight: 700;
        font-size: 11px;
    }

    [data-route^="opp-list-v3"] .olv3-crumb b {
        max-width: calc(100vw - 160px);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        display: inline-block;
        vertical-align: middle;
    }

    /* Hero Card */
    [data-route^="opp-list-v3"] .olv3-hero {
        flex-direction: column;
        align-items: stretch;
        gap: 12px;
        padding: 12px 14px;
        border-radius: 12px;
    }

    [data-route^="opp-list-v3"] .olv3-hero-left {
        display: flex;
        align-items: center;
        gap: 12px;
        width: 100%;
    }

    [data-route^="opp-list-v3"] .olv3-hero-info {
        min-width: 0;
        flex: 1 1 auto;
    }

    [data-route^="opp-list-v3"] .olv3-av {
        width: 44px;
        height: 44px;
        font-size: 16px;
        border-radius: 10px;
    }

    [data-route^="opp-list-v3"] .olv3-hero h2 {
        font-size: 16px;
        line-height: 1.3;
    }

    [data-route^="opp-list-v3"] .olv3-meta {
        gap: 6px 8px;
        font-size: 11px;
        margin-top: 4px;
    }

    [data-route^="opp-list-v3"] .olv3-hero-subj {
        font-size: 12px;
        margin-top: 3px;
        gap: 6px;
    }

    [data-route^="opp-list-v3"] .olv3-hero-subj-tag {
        font-size: 9px;
        padding: 1px 5px;
    }

    [data-route^="opp-list-v3"] .olv3-hero-right {
        margin-left: 0;
        width: 100%;
        border-top: 1px dashed #eef1f6;
        padding-top: 10px;
        align-items: flex-start;
        text-align: left;
        flex-direction: row;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 8px;
    }

    [data-route^="opp-list-v3"] .olv3-hero-badges {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
    }

    /* KPI Summary Cards */
    [data-route^="opp-list-v3"] .olv3-kpis {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
    }

    [data-route^="opp-list-v3"] .olv3-kpi {
        padding: 8px 10px;
        border-radius: 8px;
    }

    [data-route^="opp-list-v3"] .olv3-kpi .v {
        font-size: 15px;
    }

    [data-route^="opp-list-v3"] .olv3-kpi .l {
        font-size: 10px;
    }

    [data-route^="opp-list-v3"] .olv3-tile {
        padding: 6px 8px;
        gap: 6px;
        border-radius: 8px;
    }

    [data-route^="opp-list-v3"] .olv3-shield {
        width: 28px;
        height: 32px;
    }

    [data-route^="opp-list-v3"] .olv3-hscore {
        font-size: 14px;
    }

    /* Sales Stage Stepper */
    [data-route^="opp-list-v3"] .olv3-stage-head {
        margin-bottom: 8px;
        gap: 6px;
    }

    [data-route^="opp-list-v3"] .olv3-stage-scroll-container {
        position: relative;
        width: 100%;
        overflow: hidden;
    }

    [data-route^="opp-list-v3"] .olv3-steps-wrap {
        overflow-x: auto;
        padding: 6px 2px 10px;
        -webkit-overflow-scrolling: touch;
        margin: 0;
    }

    [data-route^="opp-list-v3"] .olv3-steps {
        display: flex;
        min-width: max-content;
        width: 100%;
        flex-wrap: nowrap;
    }

    [data-route^="opp-list-v3"] .olv3-step {
        min-width: 90px;
        max-width: 110px;
        flex: 0 0 90px;
        padding: 0 3px;
    }

    [data-route^="opp-list-v3"] .olv3-step .lbl {
        font-size: 10px;
        line-height: 1.25;
        max-width: 86px;
        word-break: normal;
        overflow-wrap: break-word;
    }

    [data-route^="opp-list-v3"] .olv3-step .dt {
        font-size: 9px;
    }

    /* Revenue & Financials */
    [data-route^="opp-list-v3"] .olv3-row2 {
        grid-template-columns: 1fr;
        gap: 10px;
    }

    [data-route^="opp-list-v3"] .olv3-donut {
        grid-template-columns: 1fr;
        justify-items: center;
        text-align: center;
        gap: 12px;
    }

    [data-route^="opp-list-v3"] .olv3-donut-svg {
        margin: 0 auto;
    }

    [data-route^="opp-list-v3"] .olv3-donut-info {
        width: 100%;
    }

    [data-route^="opp-list-v3"] .olv3-est-rev-box {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
        text-align: center;
    }

    [data-route^="opp-list-v3"] .olv3-est-rev-legend {
        width: 100%;
    }

    [data-route^="opp-list-v3"] .olv3-leg {
        grid-template-columns: 9px 1fr 38px auto;
        gap: 6px;
        font-size: 10.5px;
    }

    [data-route^="opp-list-v3"] .olv3-recur {
        flex-wrap: wrap;
        gap: 6px;
    }

    [data-route^="opp-list-v3"] .olv3-fin {
        grid-template-columns: 1fr 1fr;
        gap: 8px;
    }

    [data-route^="opp-list-v3"] .olv3-gauge {
        grid-column: span 2;
        margin-top: 4px;
    }

    /* Account Plan & Solution */
    [data-route^="opp-list-v3"] .olv3-row3 {
        display: grid !important;
        grid-template-columns: 1fr !important;
        gap: 10px !important;
        width: 100% !important;
        max-width: 100% !important;
        box-sizing: border-box !important;
    }

    [data-route^="opp-list-v3"] .olv3-row3 > *,
    [data-route^="opp-list-v3"] .olv3-row3 > :last-child {
        grid-column: 1 / -1 !important;
        width: 100% !important;
        max-width: 100% !important;
        min-width: 0 !important;
        box-sizing: border-box !important;
    }

    [data-route^="opp-list-v3"] .olv3-row3 .olv3-card {
        padding: 12px 14px !important;
        border-radius: 12px !important;
        box-sizing: border-box !important;
        overflow: hidden !important;
        min-width: 0 !important;
        width: 100% !important;
        max-width: 100% !important;
    }

    [data-route^="opp-list-v3"] .olv3-row3 .olv3-sol {
        padding: 8px 10px !important;
        gap: 10px !important;
        margin-bottom: 6px !important;
        background: #f8faff !important;
        border: 1px solid #eef1f6 !important;
        border-radius: 8px !important;
        box-sizing: border-box !important;
        width: 100% !important;
        min-width: 0 !important;
    }

    [data-route^="opp-list-v3"] .olv3-row3 .olv3-sol > span:last-child {
        min-width: 0 !important;
        flex: 1 1 auto !important;
        overflow: hidden !important;
    }

    [data-route^="opp-list-v3"] .olv3-row3 .olv3-sol b {
        font-size: 12.5px !important;
        font-weight: 700 !important;
        white-space: nowrap !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
        display: block !important;
    }

    [data-route^="opp-list-v3"] .olv3-row3 .olv3-sol .s {
        font-size: 11px !important;
        color: #8a90ad !important;
        white-space: nowrap !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
        display: block !important;
    }

    [data-route^="opp-list-v3"] .olv3-row3 .olv3-req {
        padding: 8px 10px !important;
        margin-bottom: 6px !important;
        border: 1px solid #eef1f6 !important;
        background: #fcfdfe !important;
        border-radius: 8px !important;
        box-sizing: border-box !important;
        width: 100% !important;
        min-width: 0 !important;
    }

    [data-route^="opp-list-v3"] .olv3-row3 .olv3-req.on {
        background: #f0fdf4 !important;
        border-color: #dcfce7 !important;
    }

    [data-route^="opp-list-v3"] .olv3-row3 .olv3-req .tx {
        word-break: break-word !important;
        line-height: 1.4 !important;
        font-size: 12px !important;
    }

    [data-route^="opp-list-v3"] .olv3-row3 .olv3-card:last-child > div:last-child {
        flex-direction: column;
        align-items: center;
        gap: 10px;
    }

    [data-route^="opp-list-v3"] .olv3-addrow {
        flex-wrap: wrap;
        gap: 6px;
        width: 100%;
        box-sizing: border-box;
    }

    [data-route^="opp-list-v3"] .olv3-addrow input {
        flex: 1 1 auto;
        min-width: 0;
        height: 32px;
    }

    /* Opportunity Items Touch Cards */
    [data-route^="opp-list-v3"] .olv3-items .olv3-addwrap .olv3-menu {
        position: absolute;
        right: 0;
        left: auto;
        max-width: calc(100vw - 32px);
        min-width: 230px;
        z-index: 100;
    }

    [data-route^="opp-list-v3"] .olv3-ihead {
        display: none !important;
    }

    [data-route^="opp-list-v3"] .olv3-itbl-wrap,
    [data-route^="opp-list-v3"] .olv3-items .olv3-itbl-wrap {
        overflow-x: hidden !important;
        width: 100% !important;
        max-width: 100% !important;
    }

    [data-route^="opp-list-v3"] .olv3-irow {
        position: relative !important;
        background: #fff !important;
        border: 1px solid #eef1f6 !important;
        border-radius: 12px !important;
        margin: 8px 10px 10px !important;
        padding: 12px 12px !important;
        box-shadow: 0 1px 3px rgba(22, 26, 51, 0.04) !important;
        box-sizing: border-box !important;
        width: calc(100% - 20px) !important;
        max-width: calc(100% - 20px) !important;
        overflow: hidden !important;
    }

    [data-route^="opp-list-v3"] .olv3-items .olv3-irow .olv3-igrid,
    [data-route^="opp-list-v3"] .olv3-irow .olv3-igrid {
        display: grid !important;
        grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
        gap: 8px !important;
        padding: 0 !important;
        white-space: normal !important;
        align-items: stretch !important;
        min-width: 0 !important;
        width: 100% !important;
        max-width: 100% !important;
        box-sizing: border-box !important;
    }

    [data-route^="opp-list-v3"] .olv3-irow .olv3-icell-num {
        display: none !important;
    }

    [data-route^="opp-list-v3"] .olv3-irow .olv3-prod {
        grid-column: 1 / -1 !important;
        padding-right: 98px !important;
        margin-bottom: 6px !important;
        min-width: 0 !important;
        box-sizing: border-box !important;
    }

    [data-route^="opp-list-v3"] .olv3-irow .olv3-acts {
        position: absolute !important;
        top: 10px !important;
        right: 10px !important;
        z-index: 5 !important;
        display: flex !important;
        flex-direction: row !important;
        align-items: center !important;
        gap: 5px !important;
    }

    [data-route^="opp-list-v3"] .olv3-irow .olv3-ib {
        width: 28px !important;
        height: 28px !important;
        border-radius: 7px !important;
        flex-shrink: 0 !important;
    }

    [data-route^="opp-list-v3"] .olv3-irow .olv3-icell-qty,
    [data-route^="opp-list-v3"] .olv3-irow .olv3-icell-rate,
    [data-route^="opp-list-v3"] .olv3-irow .olv3-icell-disc,
    [data-route^="opp-list-v3"] .olv3-irow .olv3-icell-buy,
    [data-route^="opp-list-v3"] .olv3-irow .olv3-icell-exp {
        background: #f8faff !important;
        border-radius: 8px !important;
        padding: 7px 10px !important;
        text-align: left !important;
        font-size: 12px !important;
        min-width: 0 !important;
        box-sizing: border-box !important;
        overflow: hidden !important;
    }

    [data-route^="opp-list-v3"] .olv3-irow .olv3-icell-rate b,
    [data-route^="opp-list-v3"] .olv3-irow .olv3-icell-buy b,
    [data-route^="opp-list-v3"] .olv3-irow .olv3-icell-margin b {
        display: block !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
        white-space: nowrap !important;
        font-size: 12.5px !important;
    }

    [data-route^="opp-list-v3"] .olv3-irow .olv3-icell-qty::before,
    [data-route^="opp-list-v3"] .olv3-irow .olv3-icell-rate::before,
    [data-route^="opp-list-v3"] .olv3-irow .olv3-icell-disc::before,
    [data-route^="opp-list-v3"] .olv3-irow .olv3-icell-buy::before,
    [data-route^="opp-list-v3"] .olv3-irow .olv3-icell-exp::before {
        content: attr(data-label);
        display: block;
        font-size: 9.5px;
        font-weight: 600;
        color: #8a90ad;
        text-transform: uppercase;
        letter-spacing: 0.3px;
        margin-bottom: 2px;
    }

    [data-route^="opp-list-v3"] .olv3-irow .olv3-icell-margin {
        grid-column: span 1 !important;
        background: #f0fdf4 !important;
        border-radius: 8px !important;
        padding: 7px 10px !important;
        text-align: left !important;
        font-size: 12px !important;
        min-width: 0 !important;
        box-sizing: border-box !important;
        overflow: hidden !important;
    }

    [data-route^="opp-list-v3"] .olv3-irow .olv3-icell-margin::before {
        content: "Margin";
        display: block;
        font-size: 9.5px;
        font-weight: 600;
        color: #047857;
        text-transform: uppercase;
        letter-spacing: 0.3px;
        margin-bottom: 2px;
    }

    [data-route^="opp-list-v3"] .olv3-irow .olv3-icell-stage {
        grid-column: span 1 !important;
        display: flex !important;
        align-items: center !important;
        justify-content: flex-end !important;
        text-align: right !important;
        min-width: 0 !important;
        box-sizing: border-box !important;
    }

    [data-route^="opp-list-v3"] .olv3-irow .olv3-stg {
        padding: 4px 9px !important;
        font-size: 11px !important;
        border-radius: 6px !important;
        max-width: 100% !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
        white-space: nowrap !important;
    }

    /* Edit Mode Item Card */
    [data-route^="opp-list-v3"] .olv3-irow.editing {
        background: #f8faff !important;
        border: 1.5px solid var(--brand) !important;
        box-shadow: 0 4px 14px rgba(47, 77, 224, 0.12) !important;
    }

    [data-route^="opp-list-v3"] .olv3-items .olv3-irow.editing .olv3-igrid,
    [data-route^="opp-list-v3"] .olv3-irow.editing .olv3-igrid {
        display: grid !important;
        grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
        gap: 8px !important;
        min-width: 0 !important;
        width: 100% !important;
        max-width: 100% !important;
        box-sizing: border-box !important;
    }

    [data-route^="opp-list-v3"] .olv3-irow.editing .olv3-icell-qty,
    [data-route^="opp-list-v3"] .olv3-irow.editing .olv3-icell-rate,
    [data-route^="opp-list-v3"] .olv3-irow.editing .olv3-icell-disc,
    [data-route^="opp-list-v3"] .olv3-irow.editing .olv3-icell-buy,
    [data-route^="opp-list-v3"] .olv3-irow.editing .olv3-icell-exp {
        background: transparent !important;
        padding: 0 !important;
    }

    [data-route^="opp-list-v3"] .olv3-irow.editing .olv3-ei.num {
        width: 100% !important;
        box-sizing: border-box !important;
        height: 34px !important;
        padding: 0 8px !important;
        font-size: 13px !important;
    }

    [data-route^="opp-list-v3"] .olv3-irow.editing .olv3-icell-stage {
        grid-column: 1 / -1 !important;
        justify-content: stretch !important;
    }

    [data-route^="opp-list-v3"] .olv3-irow.editing .olv3-icell-stage select {
        width: 100% !important;
        height: 34px !important;
        font-size: 12.5px !important;
    }

    [data-route^="opp-list-v3"] .olv3-ectl {
        display: grid !important;
        grid-template-columns: 1fr 1fr !important;
        gap: 8px !important;
        margin-top: 10px !important;
        padding-top: 10px !important;
        border-top: 1px dashed #dbe1f1 !important;
    }

    [data-route^="opp-list-v3"] .olv3-ectl select[name="forecast"],
    [data-route^="opp-list-v3"] .olv3-ectl input[name="exp"] {
        width: 100% !important;
        height: 34px !important;
        font-size: 12px !important;
    }

    [data-route^="opp-list-v3"] .olv3-ectl .olv3-orc {
        grid-column: 1 / -1 !important;
        width: 100% !important;
        flex-wrap: wrap !important;
        gap: 8px !important;
        padding: 6px 10px !important;
        border-radius: 8px !important;
    }

    [data-route^="opp-list-v3"] .olv3-efoot {
        flex-direction: column !important;
        align-items: stretch !important;
        gap: 10px !important;
        margin-top: 10px !important;
        padding-top: 10px !important;
        border-top: 1px solid #dbe1f1 !important;
    }

    [data-route^="opp-list-v3"] .olv3-efoot .btns {
        display: flex !important;
        gap: 8px !important;
    }

    [data-route^="opp-list-v3"] .olv3-efoot .btns button {
        flex: 1 1 auto !important;
        height: 36px !important;
        font-size: 13px !important;
        font-weight: 700 !important;
    }

    /* Deal Health & Risk */
    [data-route^="opp-list-v3"] .olv3-rowhp {
        grid-template-columns: 1fr;
        gap: 10px;
    }

    [data-route^="opp-list-v3"] .olv3-hcap {
        display: grid !important;
        grid-template-columns: 1fr 1fr !important;
        gap: 8px !important;
        margin-top: 10px !important;
    }

    [data-route^="opp-list-v3"] .olv3-hcap > span {
        flex: none !important;
        background: #f8fafd;
        border-radius: 6px;
        padding: 6px 8px;
        font-size: 11px;
    }

    [data-route^="opp-list-v3"] .olv3-hcap > span:last-child:nth-child(odd) {
        grid-column: span 2;
    }

    /* Activity Feed */
    [data-route^="opp-list-v3"] .olv3-tabs {
        overflow-x: auto !important;
        -webkit-overflow-scrolling: touch !important;
        flex-wrap: nowrap !important;
        gap: 6px !important;
        padding-bottom: 6px !important;
    }

    [data-route^="opp-list-v3"] .olv3-sub {
        flex-wrap: wrap !important;
        gap: 8px !important;
        justify-content: space-between !important;
    }

    [data-route^="opp-list-v3"] .olv3-fi .crd {
        flex-direction: column !important;
        align-items: stretch !important;
        gap: 8px !important;
        padding: 10px 12px !important;
    }

    [data-route^="opp-list-v3"] .olv3-fi .crd > span:last-child {
        flex-direction: row !important;
        justify-content: space-between !important;
        align-items: center !important;
        width: 100% !important;
        border-top: 1px dashed #eef1fb !important;
        padding-top: 6px !important;
        margin-top: 4px !important;
    }

    /* DocFlow */
    [data-route^="opp-list-v3"] #olv3-docflow {
        grid-template-columns: 1fr;
        gap: 10px;
    }

    /* Sidebar Actions */
    [data-route^="opp-list-v3"] .olv3-side {
        width: 100%;
    }

    [data-route^="opp-list-v3"] .olv3-bar {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
        width: 100%;
    }

    [data-route^="opp-list-v3"] .olv3-bar .b,
    [data-route^="opp-list-v3"] .olv3-bar .create {
        flex: 1 1 calc(33% - 6px);
        height: 34px;
        font-size: 11.5px;
        justify-content: center;
    }

    [data-route^="opp-list-v3"] .olv3-cm {
        position: fixed !important;
        top: auto !important;
        bottom: 0 !important;
        left: 0 !important;
        right: 0 !important;
        width: 100% !important;
        max-width: 100% !important;
        border-radius: 16px 16px 0 0 !important;
        z-index: 1050 !important;
        box-shadow: 0 -8px 30px rgba(22, 26, 51, 0.22) !important;
        animation: olv3SlideUp .2s ease;
        max-height: 80vh !important;
        overflow-y: auto !important;
    }

    [data-route^="opp-list-v3"] .olv3-gr {
        display: grid !important;
        grid-template-columns: repeat(3, 1fr) !important;
        gap: 6px !important;
        text-align: center !important;
    }

    /* Modals & Dialogs on Mobile */
    .olv3-ov {
        padding: 10px !important;
        align-items: center !important;
        justify-content: center !important;
    }

    .olv3-dlg {
        width: 100% !important;
        max-width: 100% !important;
        max-height: 90vh !important;
        border-radius: 14px !important;
        display: flex !important;
        flex-direction: column !important;
    }

    .olv3-dlg .hd {
        padding: 12px 14px !important;
        gap: 10px !important;
    }

    .olv3-dlg .bd {
        padding: 12px 14px !important;
        overflow-y: auto !important;
        -webkit-overflow-scrolling: touch !important;
        max-height: calc(90vh - 125px) !important;
    }

    .olv3-dlg .ft {
        padding: 10px 14px !important;
        gap: 8px !important;
    }

    .olv3-af .g2,
    .olv3-af .g3 {
        grid-template-columns: 1fr !important;
        gap: 8px !important;
    }

    .olv3-af .seg {
        flex-wrap: wrap !important;
    }

    .olv3-af .qk {
        flex-wrap: wrap !important;
        gap: 6px !important;
    }

    .olv3-pk {
        width: calc(100vw - 16px) !important;
        max-width: 100% !important;
        max-height: 94vh !important;
        border-radius: 12px !important;
        display: flex !important;
        flex-direction: column !important;
    }

    .olv3-pk .hd {
        padding: 12px 14px !important;
        gap: 8px !important;
    }

    .olv3-pk .hd .ico {
        width: 32px !important;
        height: 32px !important;
        font-size: 14px !important;
    }

    .olv3-pk .hd .ttl {
        font-size: 14px !important;
    }

    .olv3-pk .hd > div > div:last-child {
        font-size: 11.5px !important;
        line-height: 1.3 !important;
    }

    .olv3-pk .bd {
        padding: 10px 12px !important;
        min-height: auto !important;
        max-height: calc(94vh - 120px) !important;
        overflow-y: auto !important;
    }

    .olv3-pk .flt {
        grid-template-columns: 1fr !important;
        gap: 8px !important;
        margin-bottom: 10px !important;
    }

    .olv3-pk .flt input,
    .olv3-pk .flt select {
        height: 36px !important;
        font-size: 12px !important;
    }

    .olv3-pk .res {
        font-size: 11px !important;
        margin-bottom: 6px !important;
    }

    .olv3-pk .tbl {
        overflow-x: auto !important;
        -webkit-overflow-scrolling: touch !important;
        width: 100% !important;
        max-height: 250px !important;
        border-radius: 8px !important;
    }

    .olv3-pk .th,
    .olv3-pk .tr {
        min-width: 620px !important;
        grid-template-columns: 22px minmax(180px, 2fr) minmax(90px, 1fr) minmax(90px, 1fr) minmax(75px, 0.8fr) minmax(80px, 1fr) !important;
        font-size: 11px !important;
        padding: 8px 10px !important;
    }

    .olv3-pk.ren .th,
    .olv3-pk.ren .tr {
        min-width: 660px !important;
        grid-template-columns: 22px minmax(180px, 2fr) minmax(85px, 1fr) minmax(100px, 1.1fr) minmax(100px, 1.1fr) minmax(85px, 1fr) !important;
        font-size: 11px !important;
        padding: 8px 10px !important;
    }

    .olv3-pk .ft {
        padding: 10px 12px !important;
        flex-direction: column-reverse !important;
        align-items: stretch !important;
        gap: 8px !important;
    }

    .olv3-pk .ft > span:last-child {
        display: flex !important;
        gap: 8px !important;
        width: 100% !important;
    }

    .olv3-pk .ft button {
        flex: 1 1 0 !important;
        height: 36px !important;
        font-size: 12px !important;
        padding: 0 10px !important;
        justify-content: center !important;
        text-align: center !important;
    }

    .olv3-pk .ft .cnt {
        text-align: center !important;
        font-size: 11px !important;
    }
}

/* ==========================================================================
   WINDOW & CONTAINER-BASED DYNAMIC RESPONSIVENESS
   ========================================================================== */

/* Tablet window mode (< 1100px) */
[data-route^="opp-list-v3"] .olv3[data-win-mode="tablet"] .olv3-lkpis {
    grid-template-columns: repeat(3, minmax(0, 1fr));
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="tablet"] .olv3-fb {
    flex: 1 1 calc(25% - 8px);
    min-width: 120px;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="tablet"] .olv3-lgrp-adv {
    margin-left: 0;
    width: 100%;
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-top: 6px;
    border-top: 1px dashed #eef1f6;
}

/* Tablet Detail View */
[data-route^="opp-list-v3"] .olv3[data-win-mode="tablet"] .olv3-wrap {
    grid-template-columns: 1fr;
    gap: 12px;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="tablet"] .olv3-hero {
    flex-direction: column !important;
    align-items: stretch !important;
    gap: 10px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="tablet"] .olv3-hero-right {
    margin-left: 0 !important;
    width: 100% !important;
    border-top: 1px dashed #eef1f6 !important;
    padding-top: 8px !important;
    align-items: flex-start !important;
    text-align: left !important;
    flex-direction: row !important;
    flex-wrap: wrap !important;
    justify-content: space-between !important;
    gap: 8px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="tablet"] .olv3-side {
    width: 100%;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="tablet"] .olv3-kpis {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="tablet"] .olv3-row2,
[data-route^="opp-list-v3"] .olv3[data-win-mode="tablet"] .olv3-row3,
[data-route^="opp-list-v3"] .olv3[data-win-mode="tablet"] .olv3-rowhp {
    grid-template-columns: 1fr;
    gap: 10px;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="tablet"] .olv3-row3 > * {
    grid-column: 1 / -1 !important;
    min-width: 0 !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="tablet"] .olv3-stage-scroll-container {
    position: relative;
    width: 100%;
    overflow: hidden;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="tablet"] .olv3-steps-wrap {
    overflow-x: auto !important;
    padding: 6px 2px 10px !important;
    -webkit-overflow-scrolling: touch !important;
    margin: 0 !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="tablet"] .olv3-steps {
    display: flex !important;
    min-width: max-content !important;
    width: 100% !important;
    flex-wrap: nowrap !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="tablet"] .olv3-step {
    min-width: 100px !important;
    flex: 0 0 100px !important;
    padding: 0 4px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="tablet"] .olv3-items .olv3-itbl-wrap {
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="tablet"] .olv3-items .olv3-igrid {
    min-width: 760px;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="tablet"] .olv3-tabs {
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    flex-wrap: nowrap;
    gap: 6px;
    padding-bottom: 6px;
}

/* Mobile window mode (< 768px) */
[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-list {
    padding: 12px 10px 24px;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-lth {
    display: none !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-ltbl [data-l="table"] {
    overflow-x: visible;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-lgrid.olv3-lrow {
    display: grid !important;
    grid-template-columns: 22px 1fr auto !important;
    grid-template-areas:
        "chk id status"
        ". cust amt"
        ". stage prob"
        ". own close" !important;
    gap: 7px 10px !important;
    padding: 12px 12px !important;
    min-width: 0 !important;
    width: 100% !important;
    border-bottom: 1px solid #eef1f6 !important;
    align-items: center !important;
    background: #fff;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-lkpis {
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    gap: 8px !important;
}

    [data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-lbar {
        position: relative !important;
    }

    [data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-fb {
        position: static !important;
        flex: 1 1 calc(50% - 6px) !important;
        min-width: 110px !important;
    }

    [data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-pop {
        position: absolute !important;
        top: calc(100% + 4px) !important;
        bottom: auto !important;
        left: 8px !important;
        right: 8px !important;
        width: auto !important;
        max-width: none !important;
        border-radius: 12px !important;
        box-shadow: 0 14px 36px rgba(22, 26, 51, 0.2) !important;
        z-index: 1050 !important;
        border: 1px solid #dde2f3 !important;
        box-sizing: border-box !important;
        background: #ffffff !important;
    }

    [data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-pop .ls {
        max-height: min(280px, 45vh) !important;
        overflow-y: auto !important;
    }

    [data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-pop .ft {
        position: sticky !important;
        bottom: 0 !important;
        background: #ffffff !important;
        z-index: 5 !important;
        border-top: 1px solid #f1f3f8 !important;
        padding: 8px 10px !important;
        display: flex !important;
        justify-content: space-between !important;
        align-items: center !important;
    }

    [data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-pop.olv3-pop-status {
        width: auto !important;
        max-width: none !important;
        left: 8px !important;
        right: 8px !important;
    }

    [data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-pop.olv3-adv,
    [data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-adv {
        width: auto !important;
        max-width: none !important;
        left: 8px !important;
        right: 8px !important;
    }

    [data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-sv {
        width: auto !important;
        max-width: none !important;
        left: 8px !important;
        right: 8px !important;
    }

    [data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-adv .cr {
        grid-template-columns: 32px 110px 90px 1fr 22px !important;
        gap: 4px !important;
    }

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-lfoot {
    flex-direction: column !important;
    gap: 10px !important;
    text-align: center !important;
}

/* Mobile Detail View under data-win-mode="mobile" */
[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-wrap {
    padding: 8px 10px 24px !important;
    gap: 10px !important;
    grid-template-columns: 1fr !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-main {
    min-width: 0 !important;
    width: 100% !important;
    gap: 10px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-hero {
    flex-direction: column !important;
    align-items: stretch !important;
    gap: 10px !important;
    padding: 12px !important;
    border-radius: 12px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-av {
    width: 44px !important;
    height: 44px !important;
    font-size: 16px !important;
    border-radius: 10px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-hero h2 {
    font-size: 16px !important;
    line-height: 1.3 !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-meta {
    gap: 6px 8px !important;
    font-size: 11px !important;
    margin-top: 4px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-hero-subj {
    font-size: 12px !important;
    margin-top: 3px !important;
    gap: 6px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-hero-subj-tag {
    font-size: 9px !important;
    padding: 1px 5px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-hero-right {
    margin-left: 0 !important;
    width: 100% !important;
    border-top: 1px dashed #eef1f6 !important;
    padding-top: 8px !important;
    align-items: flex-start !important;
    text-align: left !important;
    gap: 5px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    gap: 8px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-kpi {
    padding: 8px 10px !important;
    border-radius: 8px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-kpi .v {
    font-size: 15px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-kpi .l {
    font-size: 10px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-tile {
    padding: 6px 8px !important;
    gap: 6px !important;
    border-radius: 8px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-hero-left {
    display: flex !important;
    align-items: center !important;
    gap: 12px !important;
    width: 100% !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-hero-info {
    min-width: 0 !important;
    flex: 1 1 auto !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-hero-badges {
    display: flex !important;
    align-items: center !important;
    gap: 6px !important;
    flex-wrap: wrap !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-stage-head {
    margin-bottom: 8px !important;
    gap: 6px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-stage-scroll-container {
    position: relative !important;
    width: 100% !important;
    overflow: hidden !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-steps-wrap {
    overflow-x: auto !important;
    padding: 6px 2px 10px !important;
    -webkit-overflow-scrolling: touch !important;
    margin: 0 !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-steps {
    display: flex !important;
    min-width: max-content !important;
    width: 100% !important;
    flex-wrap: nowrap !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-step {
    min-width: 90px !important;
    max-width: 110px !important;
    flex: 0 0 90px !important;
    padding: 0 3px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-step .lbl {
    font-size: 10px !important;
    line-height: 1.25 !important;
    max-width: 86px !important;
    word-break: normal !important;
    overflow-wrap: break-word !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-step .dt {
    font-size: 9px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-row2,
[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-row3,
[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-rowhp {
    grid-template-columns: 1fr !important;
    gap: 10px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-row3 {
    display: grid !important;
    grid-template-columns: 1fr !important;
    gap: 10px !important;
    width: 100% !important;
    max-width: 100% !important;
    box-sizing: border-box !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-row3 > *,
[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-row3 > :last-child {
    grid-column: 1 / -1 !important;
    width: 100% !important;
    max-width: 100% !important;
    min-width: 0 !important;
    box-sizing: border-box !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-row3 .olv3-card {
    padding: 12px 14px !important;
    border-radius: 12px !important;
    box-sizing: border-box !important;
    overflow: hidden !important;
    min-width: 0 !important;
    width: 100% !important;
    max-width: 100% !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-row3 .olv3-sol {
    padding: 8px 10px !important;
    gap: 10px !important;
    margin-bottom: 6px !important;
    background: #f8faff !important;
    border: 1px solid #eef1f6 !important;
    border-radius: 8px !important;
    box-sizing: border-box !important;
    width: 100% !important;
    min-width: 0 !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-row3 .olv3-sol > span:last-child {
    min-width: 0 !important;
    flex: 1 1 auto !important;
    overflow: hidden !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-row3 .olv3-sol b {
    font-size: 12.5px !important;
    font-weight: 700 !important;
    white-space: nowrap !important;
    overflow: hidden !important;
    text-overflow: ellipsis !important;
    display: block !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-row3 .olv3-sol .s {
    font-size: 11px !important;
    color: #8a90ad !important;
    white-space: nowrap !important;
    overflow: hidden !important;
    text-overflow: ellipsis !important;
    display: block !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-row3 .olv3-req {
    padding: 8px 10px !important;
    margin-bottom: 6px !important;
    border: 1px solid #eef1f6 !important;
    background: #fcfdfe !important;
    border-radius: 8px !important;
    box-sizing: border-box !important;
    width: 100% !important;
    min-width: 0 !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-row3 .olv3-req.on {
    background: #f0fdf4 !important;
    border-color: #dcfce7 !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-row3 .olv3-req .tx {
    word-break: break-word !important;
    line-height: 1.4 !important;
    font-size: 12px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-row3 .olv3-card:last-child > div:last-child {
    flex-direction: column !important;
    align-items: center !important;
    gap: 10px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-row3 .olv3-addrow {
    width: 100% !important;
    box-sizing: border-box !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-row3 .olv3-addrow input {
    flex: 1 1 auto !important;
    min-width: 0 !important;
    height: 32px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-donut {
    grid-template-columns: 1fr !important;
    justify-items: center !important;
    text-align: center !important;
    gap: 10px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-fin {
    grid-template-columns: 1fr 1fr !important;
    gap: 8px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-gauge {
    grid-column: span 2 !important;
    margin-top: 4px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-ihead {
    display: none !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-itbl-wrap,
[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-items .olv3-itbl-wrap {
    overflow-x: hidden !important;
    width: 100% !important;
    max-width: 100% !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow {
    position: relative !important;
    background: #fff !important;
    border: 1px solid #eef1f6 !important;
    border-radius: 12px !important;
    margin: 8px 10px 10px !important;
    padding: 12px 12px !important;
    box-shadow: 0 1px 3px rgba(22, 26, 51, 0.04) !important;
    box-sizing: border-box !important;
    width: calc(100% - 20px) !important;
    max-width: calc(100% - 20px) !important;
    overflow: hidden !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-items .olv3-irow .olv3-igrid,
[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow .olv3-igrid {
    display: grid !important;
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    gap: 8px !important;
    padding: 0 !important;
    white-space: normal !important;
    align-items: stretch !important;
    min-width: 0 !important;
    width: 100% !important;
    max-width: 100% !important;
    box-sizing: border-box !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow .olv3-icell-num {
    display: none !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow .olv3-prod {
    grid-column: 1 / -1 !important;
    padding-right: 98px !important;
    margin-bottom: 6px !important;
    min-width: 0 !important;
    box-sizing: border-box !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow .olv3-acts {
    position: absolute !important;
    top: 10px !important;
    right: 10px !important;
    z-index: 5 !important;
    display: flex !important;
    flex-direction: row !important;
    align-items: center !important;
    gap: 5px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow .olv3-ib {
    width: 28px !important;
    height: 28px !important;
    border-radius: 7px !important;
    flex-shrink: 0 !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow .olv3-icell-qty,
[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow .olv3-icell-rate,
[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow .olv3-icell-disc,
[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow .olv3-icell-buy {
    background: #f8faff !important;
    border-radius: 8px !important;
    padding: 7px 10px !important;
    text-align: left !important;
    font-size: 12px !important;
    min-width: 0 !important;
    box-sizing: border-box !important;
    overflow: hidden !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow .olv3-icell-rate b,
[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow .olv3-icell-buy b,
[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow .olv3-icell-margin b {
    display: block !important;
    overflow: hidden !important;
    text-overflow: ellipsis !important;
    white-space: nowrap !important;
    font-size: 12.5px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow .olv3-icell-qty::before,
[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow .olv3-icell-rate::before,
[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow .olv3-icell-disc::before,
[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow .olv3-icell-buy::before {
    content: attr(data-label);
    display: block;
    font-size: 9.5px;
    font-weight: 600;
    color: #8a90ad;
    text-transform: uppercase;
    letter-spacing: 0.3px;
    margin-bottom: 2px;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow .olv3-icell-margin {
    grid-column: span 1 !important;
    background: #f0fdf4 !important;
    border-radius: 8px !important;
    padding: 7px 10px !important;
    text-align: left !important;
    font-size: 12px !important;
    min-width: 0 !important;
    box-sizing: border-box !important;
    overflow: hidden !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow .olv3-icell-margin::before {
    content: "Margin";
    display: block;
    font-size: 9.5px;
    font-weight: 600;
    color: #047857;
    text-transform: uppercase;
    letter-spacing: 0.3px;
    margin-bottom: 2px;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow .olv3-icell-stage {
    grid-column: span 1 !important;
    display: flex !important;
    align-items: center !important;
    justify-content: flex-end !important;
    text-align: right !important;
    min-width: 0 !important;
    box-sizing: border-box !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow .olv3-stg {
    padding: 4px 9px !important;
    font-size: 11px !important;
    border-radius: 6px !important;
    max-width: 100% !important;
    overflow: hidden !important;
    text-overflow: ellipsis !important;
    white-space: nowrap !important;
}

/* Edit Mode under mobile container */
[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow.editing {
    background: #f8faff !important;
    border: 1.5px solid var(--brand) !important;
    box-shadow: 0 4px 14px rgba(47, 77, 224, 0.12) !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-items .olv3-irow.editing .olv3-igrid,
[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow.editing .olv3-igrid {
    display: grid !important;
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    gap: 8px !important;
    min-width: 0 !important;
    width: 100% !important;
    max-width: 100% !important;
    box-sizing: border-box !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow.editing .olv3-icell-qty,
[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow.editing .olv3-icell-rate,
[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow.editing .olv3-icell-disc,
[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow.editing .olv3-icell-buy {
    background: transparent !important;
    padding: 0 !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow.editing .olv3-ei.num {
    width: 100% !important;
    box-sizing: border-box !important;
    height: 34px !important;
    padding: 0 8px !important;
    font-size: 13px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow.editing .olv3-icell-stage {
    grid-column: 1 / -1 !important;
    justify-content: stretch !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-irow.editing .olv3-icell-stage select {
    width: 100% !important;
    height: 34px !important;
    font-size: 12.5px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-ectl {
    display: grid !important;
    grid-template-columns: 1fr 1fr !important;
    gap: 8px !important;
    margin-top: 10px !important;
    padding-top: 10px !important;
    border-top: 1px dashed #dbe1f1 !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-ectl select[name="forecast"],
[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-ectl input[name="exp"] {
    width: 100% !important;
    height: 34px !important;
    font-size: 12px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-ectl .olv3-orc {
    grid-column: 1 / -1 !important;
    width: 100% !important;
    flex-wrap: wrap !important;
    gap: 8px !important;
    padding: 6px 10px !important;
    border-radius: 8px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-efoot {
    flex-direction: column !important;
    align-items: stretch !important;
    gap: 10px !important;
    margin-top: 10px !important;
    padding-top: 10px !important;
    border-top: 1px solid #dbe1f1 !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-efoot .btns {
    display: flex !important;
    gap: 8px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-efoot .btns button {
    flex: 1 1 auto !important;
    height: 36px !important;
    font-size: 13px !important;
    font-weight: 700 !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-hcap {
    display: grid !important;
    grid-template-columns: 1fr 1fr !important;
    gap: 8px !important;
    margin-top: 10px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-hcap > span {
    flex: none !important;
    background: #f8fafd;
    border-radius: 6px;
    padding: 6px 8px;
    font-size: 11px;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-hcap > span:last-child:nth-child(odd) {
    grid-column: span 2;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-tabs {
    overflow-x: auto !important;
    -webkit-overflow-scrolling: touch !important;
    flex-wrap: nowrap !important;
    gap: 6px !important;
    padding-bottom: 6px !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-sub {
    flex-wrap: wrap !important;
    gap: 8px !important;
    justify-content: space-between !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-side {
    width: 100% !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-bar {
    display: flex !important;
    gap: 8px !important;
    flex-wrap: wrap !important;
    width: 100% !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-bar .b,
[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-bar .create {
    flex: 1 1 calc(33% - 6px) !important;
    height: 34px !important;
    font-size: 11.5px !important;
    justify-content: center !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-cm {
    position: fixed !important;
    top: auto !important;
    bottom: 0 !important;
    left: 0 !important;
    right: 0 !important;
    width: 100% !important;
    max-width: 100% !important;
    border-radius: 16px 16px 0 0 !important;
    z-index: 1050 !important;
    box-shadow: 0 -8px 30px rgba(22, 26, 51, 0.22) !important;
    animation: olv3SlideUp .2s ease;
    max-height: 80vh !important;
    overflow-y: auto !important;
}

[data-route^="opp-list-v3"] .olv3[data-win-mode="mobile"] .olv3-gr {
    display: grid !important;
    grid-template-columns: repeat(3, 1fr) !important;
    gap: 6px !important;
    text-align: center !important;
}

/* Mention dropdown in Activity comment modal */
.olv3-ov .olv3-af.olv3-af-comment {
    width: 620px;
    min-height: 380px;
    overflow: visible !important;
}

.olv3-ov .olv3-af.olv3-af-comment .hd {
    border-radius: 16px 16px 0 0;
}

.olv3-ov .olv3-af.olv3-af-comment .ft {
    border-radius: 0 0 16px 16px;
}

.olv3-ov .olv3-af.olv3-af-comment .bd {
    overflow: visible !important;
    min-height: 230px;
}

.olv3-ov .rel-wrap,
[data-route^="opp-list-v3"] .rel-wrap {
    position: relative;
}

.olv3-ov .mention-dropdown,
[data-route^="opp-list-v3"] .mention-dropdown {
    position: absolute;
    top: 56px;
    left: 14px;
    width: 310px;
    max-height: 195px;
    overflow-y: auto;
    background: #fff;
    border: 1px solid #dbeafe;
    border-radius: 12px;
    box-shadow: 0 16px 38px -4px rgba(15, 23, 42, 0.22), 0 0 0 1px rgba(0, 0, 0, 0.05);
    z-index: 10050;
    padding: 6px;
}

.olv3-ov .mention-dropdown.hidden,
[data-route^="opp-list-v3"] .mention-dropdown.hidden {
    display: none !important;
}

.olv3-ov .mention-item,
[data-route^="opp-list-v3"] .mention-item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 7px 10px;
    cursor: pointer;
    border-radius: 8px;
    transition: background 0.12s ease;
}

.olv3-ov .mention-item:hover,
.olv3-ov .mention-item.active,
[data-route^="opp-list-v3"] .mention-item:hover,
[data-route^="opp-list-v3"] .mention-item.active {
    background: #eef2ff !important;
}

.olv3-ov .mention-avatar,
[data-route^="opp-list-v3"] .mention-avatar {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: rgba(47, 77, 224, 0.12);
    color: #2f4de0;
    font-size: 11px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.olv3-ov .mention-name,
[data-route^="opp-list-v3"] .mention-name {
    font-size: 12px;
    font-weight: 600;
    color: #111827;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.olv3-ov .mention-role,
[data-route^="opp-list-v3"] .mention-role {
    font-size: 11px;
    color: #64748b;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.olv3-ov .olv3-act-edit,
[data-route^="opp-list-v3"] .olv3-act-edit {
    border: none;
    background: transparent;
    color: #8a90ad;
    cursor: pointer;
    padding: 2px 5px;
    border-radius: 4px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: all .15s ease;
    margin-left: 4px;
}

.olv3-ov .olv3-act-edit:hover,
[data-route^="opp-list-v3"] .olv3-act-edit:hover {
    color: #2f4de0;
    background: #eef2ff;
}

/* ==========================================================================
   Price Requests & Supplier Quotation Comparison Section
   ========================================================================== */

[data-route^="opp-list-v3"] .olv3-btn-req-price {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 6px 13px;
    font-size: 12px;
    font-weight: 600;
    color: #2563eb;
    background: #eff6ff;
    border: 1px solid #dbeafe;
    border-radius: 6px;
    cursor: pointer;
    transition: all 0.15s ease;
}

[data-route^="opp-list-v3"] .olv3-btn-req-price:hover {
    background: #dbeafe;
    color: #1d4ed8;
}

[data-route^="opp-list-v3"] .olv3-item-best-price {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    color: #1e40af;
    background: #f0f7ff;
    border: 1px solid #dbeafe;
    padding: 2px 8px;
    border-radius: 4px;
    margin-top: 5px;
    width: fit-content;
    white-space: nowrap;
}

[data-route^="opp-list-v3"] .olv3-best-badge {
    font-weight: 700;
    color: #1d4ed8;
}

[data-route^="opp-list-v3"] .olv3-best-sep {
    color: #93c5fd;
}

[data-route^="opp-list-v3"] .olv3-best-sup {
    font-weight: 600;
    color: #1e40af;
}

[data-route^="opp-list-v3"] .olv3-best-cnt {
    color: #3b82f6;
    font-size: 10.5px;
}

/* Price Requests Box */
[data-route^="opp-list-v3"] .olv3-price-requests {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 20px 22px;
    margin-bottom: 20px;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
}

[data-route^="opp-list-v3"] .olv3-pr-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 16px;
}

[data-route^="opp-list-v3"] .olv3-pr-title-wrap {
    display: flex;
    align-items: baseline;
    gap: 10px;
}

[data-route^="opp-list-v3"] .olv3-pr-title {
    font-size: 16px;
    font-weight: 700;
    color: #1e293b;
}

[data-route^="opp-list-v3"] .olv3-pr-sub {
    font-size: 13px;
    font-weight: 500;
    color: #64748b;
}

[data-route^="opp-list-v3"] .olv3-pr-btn-add {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 6px 14px;
    font-size: 12px;
    font-weight: 600;
    color: #2563eb;
    background: #eff6ff;
    border: 1px solid #dbeafe;
    border-radius: 6px;
    cursor: pointer;
    transition: all 0.15s ease;
}

[data-route^="opp-list-v3"] .olv3-pr-btn-add:hover {
    background: #dbeafe;
    color: #1d4ed8;
}

[data-route^="opp-list-v3"] .olv3-pr-empty {
    padding: 24px;
    text-align: center;
    background: #f8fafc;
    border: 1px dashed #cbd5e1;
    border-radius: 8px;
}

[data-route^="opp-list-v3"] .olv3-pr-empty-title {
    font-size: 14px;
    font-weight: 600;
    color: #334155;
    margin-bottom: 4px;
}

[data-route^="opp-list-v3"] .olv3-pr-empty-desc {
    font-size: 12px;
    color: #64748b;
    margin-bottom: 8px;
}

[data-route^="opp-list-v3"] .olv3-pr-card {
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    background: #ffffff;
    padding: 16px 18px;
    margin-bottom: 14px;
}

[data-route^="opp-list-v3"] .olv3-pr-card:last-child {
    margin-bottom: 0;
}

[data-route^="opp-list-v3"] .olv3-pr-card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 12px;
}

[data-route^="opp-list-v3"] .olv3-pr-card-info {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
}

[data-route^="opp-list-v3"] .olv3-pr-card-id {
    font-size: 14px;
    font-weight: 700;
    color: #1e293b;
}

[data-route^="opp-list-v3"] .olv3-pr-card-meta {
    font-size: 12px;
    color: #64748b;
}

[data-route^="opp-list-v3"] .olv3-pr-card-badge {
    background: #fef3c7;
    color: #92400e;
    font-size: 11px;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 12px;
}

[data-route^="opp-list-v3"] .olv3-pr-btn-compare {
    padding: 5px 14px;
    font-size: 12px;
    font-weight: 600;
    color: #2563eb;
    background: #ffffff;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    cursor: pointer;
    transition: all 0.15s ease;
}

[data-route^="opp-list-v3"] .olv3-pr-btn-compare:hover {
    background: #f8fafc;
    border-color: #94a3b8;
}

[data-route^="opp-list-v3"] .olv3-pr-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 12px;
}

[data-route^="opp-list-v3"] .olv3-pr-pill {
    background: #f1f5f9;
    color: #475569;
    font-size: 11px;
    font-weight: 500;
    padding: 3px 10px;
    border-radius: 12px;
}

[data-route^="opp-list-v3"] .olv3-pr-rows {
    display: flex;
    flex-direction: column;
}

[data-route^="opp-list-v3"] .olv3-pr-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 8px;
    border-top: 1px solid #f1f5f9;
    border-radius: 6px;
    cursor: pointer;
    transition: background 0.15s ease;
}

[data-route^="opp-list-v3"] .olv3-pr-row:hover {
    background: #f8fafc;
}

[data-route^="opp-list-v3"] .olv3-pr-col-sup {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 240px;
}

[data-route^="opp-list-v3"] .olv3-pr-sup-name {
    font-size: 13px;
    font-weight: 600;
    color: #1e293b;
}

[data-route^="opp-list-v3"] .olv3-pr-group-badge {
    font-size: 10px;
    font-weight: 600;
    padding: 2px 6px;
    border-radius: 4px;
    letter-spacing: 0.3px;
}

[data-route^="opp-list-v3"] .olv3-pr-badge-oem {
    background: #f3e8ff;
    color: #6d28d9;
}

[data-route^="opp-list-v3"] .olv3-pr-badge-dist {
    background: #e6f6f4;
    color: #0f766e;
}

[data-route^="opp-list-v3"] .olv3-pr-col-meta {
    flex-grow: 1;
    padding: 0 16px;
    font-size: 12px;
}

[data-route^="opp-list-v3"] .olv3-pr-stat-replied {
    color: #047857;
    font-weight: 500;
}

[data-route^="opp-list-v3"] .olv3-pr-stat-waiting {
    color: #d97706;
    font-weight: 500;
}

[data-route^="opp-list-v3"] .olv3-pr-stat-overdue {
    color: #dc2626;
    font-weight: 500;
}

[data-route^="opp-list-v3"] .olv3-pr-col-amt {
    font-size: 13px;
    font-weight: 700;
    color: #1e293b;
    min-width: 110px;
    text-align: right;
}

/* ==========================================================================
   Opportunity History Section
   ========================================================================== */

[data-route^="opp-list-v3"] .olv3-history {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 22px 24px;
    margin-bottom: 22px;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
}

[data-route^="opp-list-v3"] .olv3-hist-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 18px;
}

[data-route^="opp-list-v3"] .olv3-hist-title-wrap {
    display: flex;
    align-items: baseline;
    gap: 10px;
    flex-wrap: wrap;
}

[data-route^="opp-list-v3"] .olv3-hist-title {
    font-size: 16px;
    font-weight: 700;
    color: #1e293b;
}

[data-route^="opp-list-v3"] .olv3-hist-sub {
    font-size: 13px;
    font-weight: 500;
    color: #64748b;
}

[data-route^="opp-list-v3"] .olv3-hist-header-acts {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
}

[data-route^="opp-list-v3"] .olv3-hist-filters {
    display: flex;
    align-items: center;
    gap: 4px;
    background: #f8fafc;
    padding: 3px;
    border-radius: 8px;
    border: 1px solid #e2e8f0;
}

[data-route^="opp-list-v3"] .olv3-hist-pill {
    border: none;
    background: transparent;
    color: #64748b;
    font-size: 12px;
    font-weight: 500;
    padding: 4px 10px;
    border-radius: 6px;
    cursor: pointer;
    transition: all 0.15s ease;
}

[data-route^="opp-list-v3"] .olv3-hist-pill:hover {
    color: #1e293b;
}

[data-route^="opp-list-v3"] .olv3-hist-pill.active {
    background: #1e293b;
    color: #ffffff;
    font-weight: 600;
}

[data-route^="opp-list-v3"] .olv3-hist-btn-date {
    border: 1px solid #fed7aa;
    background: #fff7ed;
    color: #c2410c;
    font-size: 12px;
    font-weight: 600;
    padding: 6px 14px;
    border-radius: 6px;
    cursor: pointer;
    transition: all 0.15s ease;
}

[data-route^="opp-list-v3"] .olv3-hist-btn-date:hover {
    background: #ffedd5;
    border-color: #fdba74;
}

/* 4 KPI Cards */
[data-route^="opp-list-v3"] .olv3-hist-kpis {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 14px;
    margin-bottom: 22px;
}

@media (max-width: 768px) {
    [data-route^="opp-list-v3"] .olv3-hist-kpis {
        grid-template-columns: repeat(2, 1fr);
    }
}

[data-route^="opp-list-v3"] .olv3-hist-kpi-card {
    border-radius: 8px;
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    gap: 4px;
}

[data-route^="opp-list-v3"] .olv3-hist-kpi-card.kpi-pushed {
    background: #fff7ed;
}
[data-route^="opp-list-v3"] .olv3-hist-kpi-card.kpi-pushed .olv3-hist-kpi-val {
    color: #c2410c;
}
[data-route^="opp-list-v3"] .olv3-hist-kpi-card.kpi-pushed .olv3-hist-kpi-lbl {
    color: #9a3412;
}

[data-route^="opp-list-v3"] .olv3-hist-kpi-card.kpi-drift {
    background: #fef2f2;
}
[data-route^="opp-list-v3"] .olv3-hist-kpi-card.kpi-drift .olv3-hist-kpi-val {
    color: #dc2626;
}
[data-route^="opp-list-v3"] .olv3-hist-kpi-card.kpi-drift .olv3-hist-kpi-lbl {
    color: #991b1b;
}

[data-route^="opp-list-v3"] .olv3-hist-kpi-card.kpi-changes {
    background: #f0f9ff;
}
[data-route^="opp-list-v3"] .olv3-hist-kpi-card.kpi-changes .olv3-hist-kpi-val {
    color: #0284c7;
}
[data-route^="opp-list-v3"] .olv3-hist-kpi-card.kpi-changes .olv3-hist-kpi-lbl {
    color: #075985;
}

[data-route^="opp-list-v3"] .olv3-hist-kpi-card.kpi-last {
    background: #f5f3ff;
}
[data-route^="opp-list-v3"] .olv3-hist-kpi-card.kpi-last .olv3-hist-kpi-val {
    color: #7c3aed;
}
[data-route^="opp-list-v3"] .olv3-hist-kpi-card.kpi-last .olv3-hist-kpi-lbl {
    color: #5b21b6;
}

[data-route^="opp-list-v3"] .olv3-hist-kpi-val {
    font-size: 20px;
    font-weight: 700;
    line-height: 1.2;
}

[data-route^="opp-list-v3"] .olv3-hist-kpi-lbl {
    font-size: 11.5px;
    font-weight: 500;
}

/* Timeline */
[data-route^="opp-list-v3"] .olv3-hist-timeline {
    display: flex;
    flex-direction: column;
    gap: 12px;
}

[data-route^="opp-list-v3"] .olv3-hist-item {
    display: flex;
    align-items: flex-start;
    gap: 14px;
    padding: 14px 16px;
    background: #ffffff;
    border: 1px solid #f1f5f9;
    border-radius: 8px;
    transition: all 0.15s ease;
}

[data-route^="opp-list-v3"] .olv3-hist-item:hover {
    border-color: #e2e8f0;
    background: #fafafa;
}

[data-route^="opp-list-v3"] .olv3-hist-col-icon {
    flex-shrink: 0;
    margin-top: 2px;
}

[data-route^="opp-list-v3"] .olv3-hist-icon {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
}

[data-route^="opp-list-v3"] .olv3-hist-icon.icon-date {
    background: #fff7ed;
    color: #ea580c;
}
[data-route^="opp-list-v3"] .olv3-hist-icon.icon-add {
    background: #fffbeb;
    color: #d97706;
}
[data-route^="opp-list-v3"] .olv3-hist-icon.icon-swap {
    background: #f5f3ff;
    color: #7c3aed;
}
[data-route^="opp-list-v3"] .olv3-hist-icon.icon-val {
    background: #f0fdf4;
    color: #16a34a;
}
[data-route^="opp-list-v3"] .olv3-hist-icon.icon-rem {
    background: #fef2f2;
    color: #dc2626;
}
[data-route^="opp-list-v3"] .olv3-hist-icon.icon-prob {
    background: #eff6ff;
    color: #2563eb;
}
[data-route^="opp-list-v3"] .olv3-hist-icon.icon-stg {
    background: #e0e7ff;
    color: #4338ca;
}

[data-route^="opp-list-v3"] .olv3-hist-col-main {
    flex-grow: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
}

[data-route^="opp-list-v3"] .olv3-hist-main-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
}

[data-route^="opp-list-v3"] .olv3-hist-title-line {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
}

[data-route^="opp-list-v3"] .olv3-hist-ev-title {
    font-size: 13.5px;
    font-weight: 700;
    color: #1e293b;
}

[data-route^="opp-list-v3"] .olv3-hist-cat-badge {
    font-size: 10.5px;
    font-weight: 600;
    color: #c2410c;
    background: #ffedd5;
    padding: 2px 7px;
    border-radius: 4px;
}

[data-route^="opp-list-v3"] .olv3-hist-scope-badge {
    font-size: 10.5px;
    font-weight: 500;
    color: #475569;
    background: #f1f5f9;
    padding: 2px 7px;
    border-radius: 4px;
}

[data-route^="opp-list-v3"] .olv3-hist-time {
    font-size: 11.5px;
    color: #94a3b8;
    font-weight: 500;
}

[data-route^="opp-list-v3"] .olv3-hist-diff {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12.5px;
    color: #334155;
    margin-top: 2px;
}

[data-route^="opp-list-v3"] .olv3-hist-diff .old-val {
    color: #94a3b8;
    text-decoration: line-through;
}

[data-route^="opp-list-v3"] .olv3-hist-diff .arr {
    color: #94a3b8;
}

[data-route^="opp-list-v3"] .olv3-hist-diff .new-val {
    font-weight: 600;
    color: #1e293b;
}

[data-route^="opp-list-v3"] .olv3-hist-shift-badge {
    font-size: 11px;
    font-weight: 700;
    padding: 1px 6px;
    border-radius: 4px;
    margin-left: 4px;
}

[data-route^="opp-list-v3"] .olv3-hist-shift-badge.shift-plus {
    background: #fee2e2;
    color: #dc2626;
}

[data-route^="opp-list-v3"] .olv3-hist-shift-badge.shift-minus {
    background: #fee2e2;
    color: #dc2626;
}

[data-route^="opp-list-v3"] .olv3-hist-reason {
    font-size: 12px;
    color: #475569;
    line-height: 1.4;
    margin-top: 3px;
}

[data-route^="opp-list-v3"] .olv3-hist-user-line {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 4px;
}

[data-route^="opp-list-v3"] .olv3-hist-u-avatar {
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: #e0e7ff;
    color: #4338ca;
    font-size: 10px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
}

[data-route^="opp-list-v3"] .olv3-hist-u-name {
    font-size: 11.5px;
    font-weight: 500;
    color: #64748b;
}

[data-route^="opp-list-v3"] .olv3-hist-empty {
    padding: 32px 20px;
    text-align: center;
    background: #f8fafc;
    border: 1px dashed #cbd5e1;
    border-radius: 8px;
}

[data-route^="opp-list-v3"] .olv3-hist-empty-title {
    font-size: 14px;
    font-weight: 600;
    color: #334155;
    margin-bottom: 4px;
}

[data-route^="opp-list-v3"] .olv3-hist-empty-desc {
    font-size: 12px;
    color: #64748b;
    margin-bottom: 8px;
}

/* ==========================================================================
   New Opportunity Wizard (from opplistv3newform)
   ========================================================================== */
.olv3-new-wrap {
    background: #f6f8fc;
    color: #161a33;
    font-family: "DM Sans", system-ui, -apple-system, sans-serif;
    font-size: 12px;
    min-height: 100vh;
    padding: 10px 16px 40px;
    box-sizing: border-box;
    position: relative;
}

.olv3-new-wrap * {
    box-sizing: border-box;
}

.olv3-new-wrap button {
    font-family: inherit;
    cursor: pointer;
}

.olv3-new-wrap input,
.olv3-new-wrap select,
.olv3-new-wrap textarea {
    font-family: inherit;
}

.olv3-new-wrap .ei {
    height: 34px;
    border: 1px solid #dfe3f0;
    border-radius: 8px;
    padding: 0 10px;
    font-size: 12px;
    color: #161a33;
    background: #ffffff;
    box-sizing: border-box;
    width: 100%;
    transition: border-color .12s, box-shadow .12s;
}

.olv3-new-wrap .ei:hover {
    border-color: #b9c2e0;
}

.olv3-new-wrap .ei:focus {
    outline: none;
    border-color: #2f4de0;
    box-shadow: 0 0 0 3px rgba(47, 77, 224, .12);
}

.olv3-new-wrap .ei::-webkit-inner-spin-button,
.olv3-new-wrap .ei::-webkit-outer-spin-button {
    -webkit-appearance: none;
    margin: 0;
}

.olv3-new-wrap .ow-card {
    background: #ffffff;
    border: 1px solid #e6e9f2;
    border-radius: 12px;
    padding: 14px 16px;
}

.olv3-new-wrap .ow-h {
    font-family: Syne, sans-serif;
    font-size: 15px;
    font-weight: 700;
    color: #161a33;
    margin: 0;
}

.olv3-new-wrap .ow-sub {
    font-size: 11px;
    color: #6b7190;
    margin-top: 2px;
}

.olv3-new-wrap .ow-err {
    font-size: 11px;
    font-weight: 600;
    color: #be123c;
}

.olv3-new-wrap .ow-row:hover {
    border-color: #c7d2fe;
}

.olv3-new-wrap .ow-topbar {
    height: 36px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
}

.olv3-new-wrap .ow-crumb {
    font-size: 12px;
    color: #6b7190;
    display: flex;
    align-items: center;
    gap: 8px;
}

.olv3-new-wrap .ow-crumb a {
    color: #6b7190;
    text-decoration: none;
    cursor: pointer;
    font-weight: 500;
}

.olv3-new-wrap .ow-crumb a:hover {
    color: #2f4de0;
}

.olv3-new-wrap .ow-user-pill {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 11px;
    color: #6b7190;
}

.olv3-new-wrap .ow-user-badge {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: #e8edff;
    color: #2f4de0;
    font-size: 9px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
}

.olv3-new-wrap .ow-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 360px;
    gap: 14px;
    align-items: start;
}

@media (max-width: 1080px) {
    .olv3-new-wrap .ow-layout {
        grid-template-columns: 1fr;
    }
}

.olv3-new-wrap .ow-col-main {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
}

.olv3-new-wrap .ow-head-card {
    display: flex;
    align-items: center;
    gap: 14px;
}

.olv3-new-wrap .ow-head-avatar {
    width: 46px;
    height: 46px;
    border-radius: 12px;
    background: #2f4de0;
    color: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: Syne, sans-serif;
    font-size: 17px;
    font-weight: 700;
    flex-shrink: 0;
}

.olv3-new-wrap .ow-steps-nav {
    padding: 10px 12px;
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 6px;
}

.olv3-new-wrap .ow-step-btn {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 8px;
    border-radius: 9px;
    border: none;
    min-width: 0;
    background: transparent;
    transition: background 0.15s;
    text-align: left;
}

.olv3-new-wrap .ow-step-btn.current {
    background: #eef2ff;
}

.olv3-new-wrap .ow-step-btn.locked {
    opacity: 0.5;
    cursor: not-allowed;
}

.olv3-new-wrap .ow-step-dot {
    width: 24px;
    height: 24px;
    flex: 0 0 auto;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    font-weight: 700;
    background: #eef0f6;
    color: #6b7190;
}

.olv3-new-wrap .ow-step-btn.current .ow-step-dot {
    background: #2f4de0;
    color: #ffffff;
}

.olv3-new-wrap .ow-step-dot.done {
    background: #10b981;
    color: #ffffff;
}

.olv3-new-wrap .ow-sticky-foot {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 14px;
    position: sticky;
    bottom: 12px;
    background: #ffffff;
    border: 1px solid #e6e9f2;
    border-radius: 12px;
    box-shadow: 0 6px 20px rgba(0,0,0,0.06);
    z-index: 20;
}

.olv3-new-wrap .ow-modal-overlay {
    position: fixed;
    inset: 0;
    background: rgba(22, 26, 51, 0.52);
    backdrop-filter: blur(2px);
    z-index: 1060;
    display: flex;
    justify-content: center;
    align-items: center;
    padding: 16px;
    box-sizing: border-box;
    overflow-y: auto;
}

/* Modal Content Base Flex Column Layout */
.olv3-new-wrap .ow-modal-content {
    display: flex !important;
    flex-direction: column !important;
    max-height: min(90vh, 800px) !important;
    max-height: min(90dvh, 800px) !important;
    width: 100%;
    margin: auto !important;
    background: #ffffff;
    border-radius: 16px;
    box-shadow: 0 24px 60px rgba(22, 26, 51, 0.28);
    position: relative;
    box-sizing: border-box;
    overflow: hidden !important;
}

.olv3-new-wrap .ow-modal-content.ow-modal-contact {
    width: 600px;
    max-width: min(600px, calc(100vw - 24px));
}

.olv3-new-wrap .ow-modal-content.ow-modal-item {
    width: 860px;
    max-width: min(860px, calc(100vw - 24px));
}

.olv3-new-wrap .ow-modal-content.ow-modal-desc {
    width: 660px;
    max-width: min(660px, calc(100vw - 24px));
}

/* Modal Header: Always pinned at the top */
.olv3-new-wrap .ow-modal-header {
    flex: 0 0 auto !important;
    position: relative;
    z-index: 10;
}

/* Modal Body: Flex 1 and internal smooth scroll */
.olv3-new-wrap .ow-modal-body {
    flex: 1 1 auto !important;
    min-height: 0 !important;
    overflow-y: auto !important;
    -webkit-overflow-scrolling: touch;
    box-sizing: border-box;
}

/* Modal Footers: Sticky/pinned at the bottom, ALWAYS 100% visible */
.olv3-new-wrap .ow-modal-contact-footer,
.olv3-new-wrap .ow-item-modal-footer,
.olv3-new-wrap .ow-modal-desc-footer {
    flex: 0 0 auto !important;
    margin-top: auto !important;
    position: sticky !important;
    bottom: 0 !important;
    z-index: 30 !important;
    background: #fbfcff !important;
    border-top: 1px solid #eef1fb !important;
    box-shadow: 0 -4px 16px rgba(16, 24, 40, 0.06);
    box-sizing: border-box;
}

.olv3-new-wrap .ow-item-modal-footer .ow-item-modal-btns,
.olv3-new-wrap .ow-modal-desc-footer .ow-item-modal-btns {
    display: flex;
    align-items: center;
    gap: 10px;
}

/* ==========================================================================
   Fully Responsive Layout & Components for New Opportunity Form Wizard
   ========================================================================== */

.olv3-new-wrap {
    width: 100%;
    /* max-width: 1280px; */
    margin: 0 auto;
    box-sizing: border-box;
}

.olv3-new-wrap .ow-table-scroll-wrap {
    width: 100%;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
}

@media (max-width: 1080px) {
    .olv3-new-wrap .ow-layout {
        grid-template-columns: 1fr;
        gap: 16px;
    }
}

@media (max-width: 860px) {
    .olv3-new-wrap {
        padding: 12px 12px 64px;
    }

    .olv3-new-wrap .ow-step-sub {
        display: none !important;
    }

    .olv3-new-wrap .ow-step-title {
        font-size: 11.5px !important;
    }

    .olv3-new-wrap .ow-step-btn {
        padding: 6px 4px;
        justify-content: center;
        gap: 6px;
    }

    .olv3-new-wrap .ow-head-card {
        padding: 12px 14px !important;
        gap: 10px !important;
    }

    .olv3-new-wrap .ow-modal-filter-grid {
        grid-template-columns: 1fr 1fr !important;
        gap: 10px !important;
    }
}

@media (max-width: 640px) {
    .olv3-new-wrap {
        padding: 8px 8px 72px;
    }

    .olv3-new-wrap .ow-topbar {
        flex-direction: column;
        align-items: flex-start !important;
        gap: 8px !important;
    }

    .olv3-new-wrap .ow-topbar .ow-user-pill {
        align-self: flex-start;
    }

    .olv3-new-wrap .ow-head-avatar {
        width: 38px !important;
        height: 38px !important;
        font-size: 14px !important;
        border-radius: 9px !important;
    }

    .olv3-new-wrap .ow-head-title {
        font-size: 15px !important;
    }

    .olv3-new-wrap .ow-head-sub {
        font-size: 11.5px !important;
    }

    .olv3-new-wrap .ow-head-step {
        display: none !important;
    }

    /* Stepper navigation mobile mode */
    .olv3-new-wrap .ow-steps-nav {
        display: flex !important;
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
        padding: 6px 8px !important;
        gap: 4px !important;
    }

    .olv3-new-wrap .ow-step-btn {
        flex: 0 0 auto !important;
        padding: 6px 8px !important;
    }

    .olv3-new-wrap .ow-step-btn .ow-step-text {
        display: none !important;
    }

    .olv3-new-wrap .ow-step-btn.current {
        flex: 1 0 auto !important;
        background: #eef2ff !important;
    }

    .olv3-new-wrap .ow-step-btn.current .ow-step-text {
        display: flex !important;
        flex-direction: column !important;
    }

    .olv3-new-wrap .ow-step-dot {
        width: 22px !important;
        height: 22px !important;
        font-size: 10px !important;
    }

    /* Step 1 Customer & Contact */
    .olv3-new-wrap .ow-ct-search-row {
        flex-direction: column !important;
        align-items: stretch !important;
    }

    .olv3-new-wrap .ow-ct-search-row button[data-act="open-add-contact"] {
        width: 100% !important;
        justify-content: center !important;
    }

    /* Step 3 Items table momentum scroll */
    .olv3-new-wrap .ow-table-scroll-wrap {
        width: 100%;
        overflow-x: auto !important;
        -webkit-overflow-scrolling: touch;
    }

    .olv3-new-wrap .ow-items-head-grid,
    .olv3-new-wrap .ow-item-row-grid,
    .olv3-new-wrap .ow-items-totals-bar,
    .olv3-new-wrap .ow-review-items-head-grid,
    .olv3-new-wrap .ow-review-item-row {
        min-width: 660px !important;
    }

    /* Item edit drawer */
    .olv3-new-wrap .ow-item-edit-drawer {
        grid-template-columns: 1fr !important;
        gap: 8px !important;
    }

    /* Step 4 Team & Access */
    .olv3-new-wrap .ow-team-grid {
        grid-template-columns: 1fr !important;
        gap: 6px 0 !important;
    }

    .olv3-new-wrap .ow-team-grid > span:nth-child(odd) {
        font-size: 11px !important;
        font-weight: 700 !important;
        margin-top: 8px !important;
    }

    .olv3-new-wrap .ow-team-grid select.ow-owner-select {
        max-width: 100% !important;
    }

    /* Step 5 Review */
    .olv3-new-wrap .ow-review-hero {
        flex-direction: column !important;
        align-items: flex-start !important;
        gap: 12px !important;
    }

    .olv3-new-wrap .ow-review-grid {
        grid-template-columns: 1fr !important;
        gap: 12px !important;
    }

    /* Sticky Footer */
    .olv3-new-wrap .ow-sticky-foot {
        padding: 8px 10px !important;
        gap: 6px !important;
    }

    .olv3-new-wrap .ow-sticky-foot .ow-foot-hint {
        display: none !important;
    }

    .olv3-new-wrap .ow-sticky-foot .ow-foot-back,
    .olv3-new-wrap .ow-sticky-foot .ow-foot-cancel {
        padding: 0 10px !important;
        font-size: 12px !important;
        height: 36px !important;
    }

    .olv3-new-wrap .ow-sticky-foot .ow-foot-next {
        padding: 0 14px !important;
        font-size: 12.5px !important;
        height: 36px !important;
    }

    /* Modals Responsive Layout & Visible Sticky Action Buttons */
    .olv3-new-wrap .ow-modal-overlay {
        padding: 8px !important;
        align-items: center !important;
    }

    .olv3-new-wrap .ow-modal-content {
        max-height: calc(100vh - 16px) !important;
        max-height: calc(100dvh - 16px) !important;
        max-width: calc(100vw - 12px) !important;
        width: 100% !important;
        border-radius: 14px !important;
        margin: 0 auto !important;
    }

    .olv3-new-wrap .ow-modal-header {
        padding: 12px 14px !important;
        gap: 10px !important;
    }

    .olv3-new-wrap .ow-modal-body {
        padding: 12px 14px !important;
    }

    .olv3-new-wrap .ow-modal-grid-2 {
        grid-template-columns: 1fr !important;
        gap: 10px !important;
    }

    .olv3-new-wrap .ow-modal-filter-grid {
        grid-template-columns: 1fr !important;
        gap: 8px !important;
    }

    .olv3-new-wrap .ow-modal-table-scroll .ow-item-modal-list-box {
        max-height: 200px !important;
    }

    /* Pinned item modal footer in mobile - ALWAYS visible */
    .olv3-new-wrap .ow-item-modal-footer {
        padding: 10px 12px !important;
        display: flex !important;
        flex-direction: column !important;
        align-items: stretch !important;
        gap: 8px !important;
    }

    .olv3-new-wrap .ow-item-modal-footer .ow-item-picked-summary {
        font-size: 12px !important;
        font-weight: 600 !important;
        color: #161a33 !important;
        text-align: left !important;
        width: 100% !important;
        margin: 0 !important;
    }

    .olv3-new-wrap .ow-item-modal-footer .ow-item-modal-btns {
        display: flex !important;
        align-items: center !important;
        gap: 8px !important;
        width: 100% !important;
    }

    .olv3-new-wrap .ow-item-modal-footer .ow-item-modal-btns button {
        flex: 1 1 0 !important;
        min-width: 0 !important;
        height: 40px !important;
        padding: 0 10px !important;
        font-size: 13px !important;
        font-weight: 600 !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        white-space: nowrap !important;
    }

    .olv3-new-wrap .ow-item-modal-footer .ow-item-modal-btns button.ow-add-picked-btn {
        flex: 1.4 1 0 !important;
    }

    /* Contact modal footer in mobile - ALWAYS visible */
    .olv3-new-wrap .ow-modal-contact-footer {
        padding: 10px 12px !important;
        display: flex !important;
        flex-wrap: wrap !important;
        gap: 8px !important;
    }

    .olv3-new-wrap .ow-modal-contact-footer .ow-modal-foot-spacer {
        display: none !important;
    }

    .olv3-new-wrap .ow-modal-contact-footer button {
        height: 38px !important;
        font-size: 12.5px !important;
        padding: 0 10px !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        white-space: nowrap !important;
    }

    .olv3-new-wrap .ow-modal-contact-footer button[data-act="close-add-contact"] {
        flex: 1 1 calc(38% - 4px) !important;
    }

    .olv3-new-wrap .ow-modal-contact-footer button[data-act="save-contact-more"] {
        flex: 1 1 calc(62% - 4px) !important;
    }

    .olv3-new-wrap .ow-modal-contact-footer button[data-act="save-contact"] {
        flex: 1 1 100% !important;
        height: 40px !important;
        order: 3 !important;
    }

    /* Desc modal footer in mobile - ALWAYS visible */
    .olv3-new-wrap .ow-modal-desc-footer {
        padding: 10px 12px !important;
        display: flex !important;
        gap: 8px !important;
    }

    .olv3-new-wrap .ow-modal-desc-footer .ow-item-modal-btns {
        width: 100% !important;
        display: flex !important;
        gap: 8px !important;
    }

    .olv3-new-wrap .ow-modal-desc-footer .ow-item-modal-btns button {
        flex: 1 1 0 !important;
        height: 40px !important;
        font-size: 13px !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
    }
}

@media (max-width: 420px) {
    .olv3-new-wrap .ow-sticky-foot .ow-foot-cancel {
        display: none !important;
    }
}
