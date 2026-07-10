[data-route^="contact-list"] .sticky-top {
    display: none !important;
}

[data-route^="contact-list"] .page-head {
    display: none !important;
}

body[data-route^="contact-list"] {
    font-size: 12.25px !important;
}


[data-route^="contact-list"] .layout-main {
    padding: 0 !important;
    background: #F3F4F6;
    margin: 0px !important;
    width: 100%;
}


[data-route^="contact-list"] .layout-main-section-wrapper {
    padding: 0 !important;
}

[data-route^="contact-list"] .container,
[data-route^="contact-list"] .container-fluid,
[data-route^="contact-list"] .container-lg,
[data-route^="contact-list"] .container-md,
[data-route^="contact-list"] .container-sm,
[data-route^="contact-list"] .container-xl,
[data-route^="contact-list"] .container-xxl {
    padding: 0px !important;
    max-width: 100% !important;
}

[data-route^="contact-list"] .row {
    margin-left: 0;
    margin-right: 0;
}

[data-route^="contact-list"] [class^="col"],
[data-route^="contact-list"] [class*=" col"] {
    padding: 4px;
}

[data-route^="contact-list"] .gap-2 {
    gap: 10px;
}

[data-route^="contact-list"] .contact-list-shell {
    padding: 24px;
}

[data-route^="contact-list"] .contact-list-topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 16px;
    gap: 16px;
    flex-wrap: wrap;
}

[data-route^="contact-list"] .contact-list-count {
    margin: 0;
    color: #111827;
    font-size: 15px;
    font-weight: 600;
}

[data-route^="contact-list"] .contact-list-filters {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
}

[data-route^="contact-list"] .contact-filter-input {
    min-width: 150px;
    height: 38px;
    padding: 8px 12px;
    border: 1px solid #d1d5db;
    border-radius: 10px;
    background: #ffffff;
    color: #111827;
    font-size: 13px;
    outline: none;
}

[data-route^="contact-list"] .contact-filter-input:focus {
    border-color: #818cf8;
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.12);
}

[data-route^="contact-list"] .contact-filter-select {
    cursor: pointer;
}

[data-route^="contact-list"] .contact-list-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 20px;
}

[data-route^="contact-list"] .contact-list-layout {
    display: grid;
    grid-template-columns: 1fr;
    gap: 20px;
    align-items: start;
}

[data-route^="contact-list"] .contact-list-layout__left,
[data-route^="contact-list"] .contact-list-layout__right {
    min-width: 0;
}

[data-route^="contact-list"] .contact-list-layout__right {
    display: none;
}

[data-route^="contact-list"] .contact-list-layout.has-quick-view {
    grid-template-columns: minmax(0, 2.1fr) minmax(300px, 1fr);
}

[data-route^="contact-list"] .contact-list-layout.has-quick-view .contact-list-layout__right {
    display: block;
}

[data-route^="contact-list"] .filter-actions .btn {
    display: flex;
    align-items: center;
    gap: 6px;
    background: #fff;
}

[data-route^="contact-list"] .contact-quick-view-panel {
    background: #ffffff;
    border: 1px solid #d7dbe4;
    border-radius: 16px;
    box-shadow: 0 8px 18px rgba(15, 23, 42, 0.04);
    position: sticky;
    top: 18px;
    min-height: 260px;
    overflow: hidden;
}

[data-route^="contact-list"] .contact-quick-view-panel.is-empty {
    display: flex;
    align-items: center;
    justify-content: center;
}

[data-route^="contact-list"] .contact-quick-view-empty {
    text-align: center;
    padding: 26px 20px;
}

[data-route^="contact-list"] .contact-quick-view-empty__icon {
    width: 42px;
    height: 42px;
    border-radius: 999px;
    margin: 0 auto 10px;
    background: #e0e7ff;
    color: #4338ca;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 18px;
}

[data-route^="contact-list"] .contact-quick-view-empty__title {
    font-size: 15px;
    font-weight: 700;
    color: #111827;
}

[data-route^="contact-list"] .contact-quick-view-empty__text {
    margin-top: 6px;
    color: #6b7280;
    font-size: 12px;
    line-height: 1.4;
}

[data-route^="contact-list"] .contact-quick-view--panel {
    margin-top: 0;
    border-top: 0;
    background: transparent;
    border-radius: 0;
    padding: 14px;
}

[data-route^="contact-list"] .contact-list-loading,
[data-route^="contact-list"] .contact-list-empty-state {
    grid-column: 1 / -1;
    min-height: 220px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    border: 1px dashed #d1d5db;
    border-radius: 18px;
    background: #ffffff;
}

[data-route^="contact-list"] .contact-empty-title {
    color: #111827;
    font-size: 16px;
    font-weight: 600;
}

[data-route^="contact-list"] .contact-empty-subtitle {
    color: #6b7280;
    font-size: 13px;
}

[data-route^="contact-list"] .contact-card {
    background: #ffffff;
    border: 1px solid #d7dbe4;
    border-radius: 16px;
    padding: 18px 18px 16px;
    box-shadow: 0 8px 18px rgba(15, 23, 42, 0.04);
    transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
}

[data-route^="contact-list"] .contact-card:hover {
    transform: translateY(-1px);
    border-color: #c7d2fe;
    box-shadow: 0 14px 28px rgba(15, 23, 42, 0.08);
}

[data-route^="contact-list"] .contact-card__header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 16px;
}

[data-route^="contact-list"] .contact-card__person {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
}

[data-route^="contact-list"] .contact-card__avatar,
[data-route^="contact-list"] .contact-card__avatar-image {
    width: 40px;
    height: 40px;
    border-radius: 999px;
    flex: 0 0 40px;
}

[data-route^="contact-list"] .contact-card__avatar {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: #e0e7ff;
    color: #4f46e5;
    font-size: 14px;
    font-weight: 700;
    text-transform: uppercase;
}

[data-route^="contact-list"] .contact-card__avatar-image {
    object-fit: cover;
    border: 1px solid #e5e7eb;
}

[data-route^="contact-list"] .contact-card__identity {
    min-width: 0;
}

[data-route^="contact-list"] .contact-card__name {
    color: #111827;
    font-size: 18px;
    font-weight: 600;
    line-height: 1.3;
}

[data-route^="contact-list"] .contact-card__designation {
    color: #6b7280;
    font-size: 13px;
    margin-top: 2px;
}

[data-route^="contact-list"] .contact-card__status {
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
}

[data-route^="contact-list"] .contact-card__status.is-active {
    background: #dcfce7;
    color: #15803d;
}

[data-route^="contact-list"] .contact-card__status.is-open {
    background: #dcfce7;
    color: #15803d;
}

[data-route^="contact-list"] .contact-card__status.is-replied {
    background: #dbeafe;
    color: #1d4ed8;
}

[data-route^="contact-list"] .contact-card__status.is-passive {
    background: #fee2e2;
    color: #b91c1c;
}

[data-route^="contact-list"] .contact-card__body {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-bottom: 16px;
}

[data-route^="contact-list"] .contact-card__meta-row {
    display: flex;
    align-items: center;
    gap: 10px;
    color: #4b5563;
    min-width: 0;
}

[data-route^="contact-list"] .contact-card__icon {
    color: #6366f1;
    font-size: 14px;
    flex: 0 0 14px;
}

[data-route^="contact-list"] .contact-card__value {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 14px;
}

[data-route^="contact-list"] .contact-card__footer {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 12px;
    padding-top: 14px;
    border-top: 1px solid #e5e7eb;
}

[data-route^="contact-list"] .contact-card__footer-label {
    color: #6b7280;
    font-size: 12px;
    margin-bottom: 2px;
}

[data-route^="contact-list"] .contact-card__department {
    color: #111827;
    font-size: 15px;
    font-weight: 500;
}

[data-route^="contact-list"] .contact-card__footer-label--secondary {
    margin-top: 8px;
}

[data-route^="contact-list"] .contact-card__company {
    color: #4b5563;
    font-size: 13px;
    font-weight: 500;
}

[data-route^="contact-list"] .contact-card__view-btn {
    border: none;
    background: transparent;
    color: #4f46e5;
    font-size: 14px;
    font-weight: 500;
    padding: 0;
    display: inline-flex;
    align-items: center;
    gap: 6px;
}

[data-route^="contact-list"] .contact-card__view-btn:hover {
    color: #3730a3;
}

[data-route^="contact-list"] .contact-card.is-quick-open {
    border-color: #a5b4fc;
    box-shadow: 0 16px 32px rgba(79, 70, 229, 0.12);
}

[data-route^="contact-list"] .contact-card__view-btn.is-open {
    color: #1d4ed8;
    font-weight: 600;
}

[data-route^="contact-list"] .contact-quick-view {
    margin-top: 14px;
    border-top: 1px solid #e5e7eb;
    padding-top: 12px;
    background: linear-gradient(180deg, #f8faff 0%, #f4f7ff 100%);
    border-radius: 10px;
    padding: 12px;
}

[data-route^="contact-list"] .contact-quick-view__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
}

[data-route^="contact-list"] .contact-quick-view__title {
    margin: 0;
    font-size: 13px;
    color: #312e81;
    font-weight: 700;
}

[data-route^="contact-list"] .contact-quick-view__close {
    border: none;
    background: #eef2ff;
    color: #3730a3;
    width: 24px;
    height: 24px;
    border-radius: 999px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
}

[data-route^="contact-list"] .contact-quick-view__grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 10px;
}

[data-route^="contact-list"] .contact-quick-view__item {
    background: #ffffff;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    padding: 8px 10px;
    display: flex;
    flex-direction: column;
    gap: 2px;
}

[data-route^="contact-list"] .contact-quick-view__item .label {
    font-size: 11px;
    color: #6b7280;
    text-transform: uppercase;
    letter-spacing: 0.03em;
}

[data-route^="contact-list"] .contact-quick-view__item .value {
    font-size: 13px;
    color: #111827;
    font-weight: 500;
    word-break: break-word;
}

@media (max-width: 1200px) {
    [data-route^="contact-list"] .contact-list-layout.has-quick-view {
        grid-template-columns: 1.5fr 1fr;
    }

    [data-route^="contact-list"] .contact-list-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

@media (max-width: 768px) {
    [data-route^="contact-list"] .contact-list-shell {
        padding: 16px;
    }

    [data-route^="contact-list"] .contact-list-layout {
        grid-template-columns: 1fr;
        gap: 16px;
    }

    [data-route^="contact-list"] .contact-list-layout.has-quick-view {
        grid-template-columns: 1fr;
    }

    [data-route^="contact-list"] .contact-list-layout.has-quick-view .contact-list-layout__right {
        display: block;
    }

    [data-route^="contact-list"] .contact-quick-view-panel {
        position: static;
    }

    [data-route^="contact-list"] .contact-list-grid {
        grid-template-columns: 1fr;
        gap: 16px;
    }

    [data-route^="contact-list"] .contact-list-filters {
        width: 100%;
    }

    [data-route^="contact-list"] .contact-filter-input {
        width: 100%;
    }

    [data-route^="contact-list"] .contact-card__footer {
        flex-direction: column;
        align-items: flex-start;
    }
}



[data-route^="contact-list"] .sticky-top {
    display: none !important;
}

[data-route^="contact-list"] .page-head {
    display: none !important;
}

body[data-route^="contact-list"] {
    font-size: 12.25px !important;
}


[data-route^="contact-list"] .layout-main {
    padding: 0 !important;
    background: #F3F4F6;
    margin: 0px !important;
    width: 100%;
}


[data-route^="contact-list"] .layout-main-section-wrapper {
    padding: 0 !important;
}

[data-route^="contact-list"] .container,
[data-route^="contact-list"] .container-fluid,
[data-route^="contact-list"] .container-lg,
[data-route^="contact-list"] .container-md,
[data-route^="contact-list"] .container-sm,
[data-route^="contact-list"] .container-xl,
[data-route^="contact-list"] .container-xxl {
    padding: 0px !important;
    max-width: 100% !important;
}

[data-route^="contact-list"] .body-sidebar-container {
    display: none !important;
    width: 0 !important;
}

[data-route^="contact-list"] .row {
    margin-left: 0;
    margin-right: 0;
}


[data-route^="contact-list"] [class^="col"],
[data-route^="contact-list"] [class*=" col"] {
    padding: 4px;
}