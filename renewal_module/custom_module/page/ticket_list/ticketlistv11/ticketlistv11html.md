<div id="page-dashboard" class="tl-page agent-shell">
  <div class="agent-main">
    <div class="agent-topbar">
      <div class="topbar-title">Ticket</div>
      <div class="topbar-right">
      </div>
    </div>

    <div class="agent-content">

      <!-- KPI Row -->
      <div class="kpi-row">
        <div class="kpi k-blue" style="animation-delay:.04s">
          <div class="kpi-ic ic-blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M22 11.08V12a10 10 0 11-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg></div>
          <div class="kpi-val" id="kpi-total-open">0</div>
          <div class="kpi-label">Total Tickets</div>
          <div class="kpi-trend nt" id="trend-total-tickets"></div>
        </div>

        <div class="kpi k-amber" style="animation-delay:.12s">
          <div class="kpi-ic ic-amber"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg></div>
          <div class="kpi-val" id="kpi-my-open">0</div>
          <div class="kpi-label">My Open Tickets</div>
          <div class="kpi-trend nt" id="trend-my-open"></div>
        </div>
        <div class="kpi k-amber" style="animation-delay:.12s">
          <div class="kpi-ic ic-amber"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg></div>
          <div class="kpi-val" id="kpi-my-closed">0</div>
          <div class="kpi-label">My Closed Tickets</div>
          <div class="kpi-trend nt" id="trend-my-closed"></div>
        </div>
        <div class="kpi k-red" style="animation-delay:.08s">
          <div class="kpi-ic ic-red"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg></div>
          <div class="kpi-val" id="kpi-sla-breach">0</div>
          <div class="kpi-label">SLA Breaches</div>
          <div class="kpi-trend dn" id="trend-sla-breach"> </div>
        </div>
        <div class="kpi k-green" style="animation-delay:.16s">
          <div class="kpi-ic ic-green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg></div>
          <div class="kpi-val" id="kpi-avg-resolution">0h</div>
          <div class="kpi-label">Avg Resolution Time</div>
          <div class="kpi-trend up" id="trend-avg-resolution"></div>
        </div>
        <div class="kpi k-purple" style="animation-delay:.2s">
          <div class="kpi-ic ic-purple"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M18.36 6.64a9 9 0 11-12.73 0" />
              <line x1="12" y1="2" x2="12" y2="12" />
            </svg></div>
          <div class="kpi-val" id="kpi-vendor-escalations">0</div>
          <div class="kpi-label">Vendor Escalations</div>
          <div class="kpi-trend nt" id="trend-vendor-escalations"></div>
        </div>
        <div class="kpi k-purple" style="animation-delay:.2s">
          <div class="kpi-ic ic-purple"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M18.36 6.64a9 9 0 11-12.73 0" />
              <line x1="12" y1="2" x2="12" y2="12" />
            </svg></div>
          <div class="kpi-val" id="kpi-pending-call">0</div>
          <div class="kpi-label">Pending Calls</div>
          <div class="kpi-trend nt" id="trend-pending-call"></div>
        </div>
      </div>

      <!-- My tickets strip -->
      <div class="my-tickets-strip au" style="animation-delay:.22s">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          style="width:20px;height:20px;color:rgba(255,255,255,.7);flex-shrink:0;">
          <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
        <div>
          <span class="mts-label">Assigned to you — </span>
          <span class="mts-count" id="my-tkt-count">0</span>
          <span class="mts-label"> open tickets</span>
        </div>
        <div style="flex:1;"></div>
        <div class="mts-actions">
          <button class="mts-btn" data-my-queue="1">View My
            Queue</button>
          <button class="mts-btn" data-all-tickets="1">All
            Tickets</button>
        </div>
      </div>

      <!-- Ticket queue -->
      <div class="card au" style="animation-delay:.26s;overflow:hidden;">
        <div class="card-head"
          style="display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; padding: 12px 20px;">
          <div class="controls-wrapper" style="width: 100%;">
            <div class="controls"
              style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; width: 100%;">
              <div class="left-controls" style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                <div class="working-agent-dropdown-wrapper">
                  <div class="control-select placeholder" id="filterstatus" data-table-filter="status"
                    data-placeholder="status">
                    <span id="status-display">status</span>
                  </div>
                  <div id="status-dropdown" class="working-agent-dropdown">
                    <div class="working-agent-search-box">
                      <input type="text" id="status-search-dropdown" placeholder="Search status..." />
                    </div>
                    <div id="status-options-dropdown">
                      <!-- Status options will be populated here -->
                    </div>
                  </div>
                </div>

                <select id="filterPriority" class="control-select placeholder" data-table-range-filter="priority">
                  <option value="">priority</option>
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>

                <div class="working-agent-dropdown-wrapper">
                  <div class="control-select placeholder" id="filterworkingagent"
                    data-table-range-filter="working_agents" data-placeholder="working agents">
                    <span id="working-agent-display">working agents</span>
                  </div>
                  <div id="working-agent-dropdown" class="working-agent-dropdown">
                    <div class="working-agent-search-box">
                      <input type="text" id="agent-search-dropdown" placeholder="Search agents..." />
                    </div>
                    <div id="agent-options-dropdown">
                      <!-- Agent options will be populated here -->
                    </div>
                  </div>
                </div>

                <select id="filterTicketType" class="control-select placeholder" data-table-range-filter="ticket_type">
                  <option value="">ticket type</option>
                  <option value="Internal">Internal</option>
                  <option value="External">External</option>
                </select>
              </div>
              <div class="right-controls" style="display: flex; align-items: center; gap: 10px;">
                <div class="dropdown" id="ticket-saved-filters-dropdown" style="display: inline-block;">
                  <button class="btn btn-default btn-sm dropdown-toggle" type="button" data-bs-toggle="dropdown"
                    data-toggle="dropdown" aria-haspopup="true" aria-expanded="false"
                    style="padding: 4px 10px; display: inline-flex; align-items: center; gap: 4px; font-size: 13px; background: white; border: 1px solid #d1d5db; border-radius: 6px;">
                    <i class="ti ti-bookmark" style="font-size: 14px;"></i>
                    <span class="saved-filter-label">Saved Filters</span>
                  </button>
                  <div class="dropdown-menu dropdown-menu-right"
                    style="min-width: 240px; padding: 12px; border-radius: 8px; box-shadow: var(--cust-shadow-lg); border: 1px solid var(--cust-line);">
                    <div style="margin-bottom: 10px;">
                      <input type="text" class="form-control form-control-sm" id="new-ticket-saved-filter-name"
                        placeholder="Filter Name"
                        style="font-size: 12px; margin-bottom: 6px; height: 30px; border-radius: 4px;" />
                      <button class="btn btn-primary btn-xs btn-block" id="btn-ticket-save-current-filter"
                        style="width: 100%; font-size: 11px; padding: 4px; border-radius: 4px;">Save Current
                        Filter</button>
                    </div>
                    <div style="border-top: 1px solid var(--cust-line-soft); padding-top: 8px;">
                      <div
                        style="font-size: 11px; font-weight: 700; color: var(--cust-ink-faint); margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.5px;">
                        Saved Filter List</div>
                      <div id="ticket-saved-filters-list"
                        style="max-height: 180px; overflow-y: auto; display: flex; flex-direction: column; gap: 4px;">
                        <div class="text-muted text-center py-2" style="font-size: 12px;">No saved filters</div>
                      </div>
                    </div>
                  </div>
                </div>

                <div class="btn-group filter-actions" style="display: inline-flex;">
                  <button class="btn btn-default btn-sm filter-button" title="Filters"
                    style="padding: 4px 10px; display: inline-flex; align-items: center; gap: 4px; font-size: 13px;">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                      style="width: 14px; height: 14px;">
                      <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
                    </svg>
                    <span class="button-label">Filter</span>
                  </button>
                  <button class="btn btn-default btn-sm filter-x-button" title="Clear filters"
                    style="padding: 4px 8px;">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                      style="width: 14px; height: 14px;">
                      <line x1="18" y1="6" x2="6" y2="18"></line>
                      <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                  </button>
                </div>

                <button class="btn btn-primary btn-sm" data-go-new="1"
                  style="display: inline-flex; align-items: center; gap: 4px; padding: 4px 12px; font-size: 13px;">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                    style="width:14px;height:14px;">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                  New Ticket
                </button>

              </div>
            </div>
          </div>
        </div>
        <div class="queue-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Ticket</th>
                <th>Subject</th>
                <th>Query Type</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Type</th>
                <th>SLA</th>
                <th>Assign Agent</th>
                <th>Assigned To</th>
              </tr>
            </thead>
            <tbody id="queue-tbody"></tbody>
          </table>
        </div>
      </div>

    </div><!-- /agent-content -->
  </div><!-- /agent-main -->
</div>

<!-- ═══════════════════════════════════════════
 PAGE 3 — TICKET DETAIL (AGENT VIEW)
═══════════════════════════════════════════ -->
<div id="page-detail" class="tl-page agent-shell">
  <div class="agent-main">
    <div class="agent-topbar">
      <div class="topbar-breadcrumb">
        <a data-go-dashboard="1">Ticket</a>
        <span class="sep">›</span>
        <span class="cur" id="breadcrumb-id"></span>
      </div>
      <div class="topbar-right">
        <button class="btn btn-ghost btn-sm hidden">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M18.36 6.64a9 9 0 11-12.73 0" />
            <line x1="12" y1="2" x2="12" y2="12" />
          </svg>
          Escalate
        </button>
        <button class="btn btn-ghost btn-sm hidden">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="18" cy="5" r="3" />
            <circle cx="6" cy="12" r="3" />
            <circle cx="18" cy="19" r="3" />
            <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
            <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
          </svg>
          Share
        </button>
        <!-- Live Work Timer -->
        <div class="custom-work-timer d-none"
          style="background:#001f4d; color:white; padding:6px 12px; border-radius:5px; font-weight:bold; font-size:14px; margin-right:10px; display: inline-flex; align-items: center; gap: 8px;">
          <span id="live-work-label">Work:</span> <span id="live-work-timer">00:00:00</span>
        </div>
        <button type="button" class="btn btn-primary btn-sm custom-start-btn d-none" id="custom-start-work-btn"
          style="background-color: var(--accent); color: white; margin-right: 5px;">Start</button>
        <button type="button" class="btn btn-danger btn-sm custom-stop-btn d-none" id="custom-stop-work-btn"
          style="background-color: var(--danger); color: white; margin-right: 5px;">Pause</button>
        <button type="button" class="btn btn-warn btn-sm overtime-request-btn d-none"
          style="background-color: var(--warn); color: white; margin-right: 5px;">OT Request</button>
        <button type="button" class="btn btn-success btn-sm overtime-approve-btn d-none"
          style="background-color: var(--success); color: white; margin-right: 5px;">Approve OT</button>
        <button type="button" class="btn btn-danger btn-sm overtime-reject-btn d-none"
          style="background-color: var(--danger); color: white; margin-right: 5px;">Reject OT</button>

        <div id="d-topbar-status" style="display: inline-flex; align-items: center;"></div>
        <button class="btn btn-ghost btn-sm" id="email-send">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
            <polyline points="22,6 12,13 2,6" />
          </svg>
          Send Email
        </button>
        <button class="btn btn-success btn-sm hidden" data-mark-resolved="1">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          Mark Resolved
        </button>
      </div>
    </div>

    <div class="agent-content">
      <div class="detail-layout">

        <!-- ── MAIN LEFT ── -->
        <div class="detail-main">

          <!-- Header -->
          <div class="detail-header">
            <div class="dh-top">
              <div>

                <div class="dh-title" id="d-title"> </div>
                <div class="dh-badges" id="d-badges">
                  <span class="badge p-high"></span>
                  <span class="badge" style="background:var(--purple-bg);color:var(--purple);">🔧</span>
                  <span class="badge tkt-type-badge" id="d-ticket-type-badge" style="display:none;"></span>
                </div>
              </div>
              <div class="dh-actions hidden">
                <button class="btn-icon" title="Previous ticket">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="15 18 9 12 15 6" />
                  </svg>
                </button>
                <button class="btn-icon" title="Next ticket">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>
              </div>
            </div>
            <div class="dh-meta">
              <span class="dh-meta-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg><b>Created: </b><strong id="d-opened-at"></strong></span>
              <span class="dh-meta-item" id="d-customer-meta-wrapper"><svg viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" stroke-width="2">
                  <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg><b id="d-customer-label">Customer: </b><strong id="d-customer-meta"></strong></span>
              <span class="dh-meta-item" id="d-location-meta-wrapper"><svg viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" stroke-width="2">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg><strong id="d-location-meta">-</strong></span>
            </div>
          </div>

          <!-- Description -->
          <div class="card au" style="animation-delay:.05s">
            <div class="card-head">
              <span class="card-title">Issue Description</span>
              <button id="d-description-toggle" type="button" class="desc-toggle">Show more</button>
            </div>
            <div class="desc-body collapsed" id="d-description"></div>
          </div>

          <!-- Scope of Work -->
          <div class="card au" id="d-scope-of-work-card" style="animation-delay:.06s;">
            <div class="card-head" style="display: flex; justify-content: space-between; align-items: center;">
              <span class="card-title">Scope of Work</span>
              <div style="display: flex; align-items: center; gap: 10px;">
                <button id="d-scope-create-btn" type="button" class="scope-create-btn-class" style="display:none;">+
                  Create</button>
                <button id="d-scope-toggle" type="button" class="desc-toggle" style="display:none;">Show more</button>
              </div>

            </div>
            <div class="desc-body collapsed" id="d-scope-body-wrap">
              <div id="d-scope-editor-container" class="resolution-editor-container">
                <div id="d-scope-editor-field"></div>
                <div id="d-scope-buttons" class="mt-2 gap-2 d-none">
                  <button id="d-save-scope-btn" class="btn btn-sm btn-primary" type="button">
                    <i class="fa fa-save"></i> Save
                  </button>
                  <button id="d-cancel-scope-btn" class="btn btn-sm btn-secondary" type="button">
                    <i class="fa fa-times"></i> Undo
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Resolution Checklist -->
          <div class="card au" id="resolution-checklist-card" style="animation-delay:.08s; overflow: hidden;">

            <!-- Checklist Selection Area -->
            <div class="checklist-selection-area"
              style="padding: 12px 20px; background: var(--s2); border-bottom: 1px solid var(--border); display: flex; align-items: center; justify-content: space-between; gap: 12px;">
              <div style="display: flex; align-items: center; gap: 6px;">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                  style="width: 14px; height: 14px; color: var(--accent);">
                  <path d="M9 11l3 3L22 4"></path>
                  <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path>
                </svg>
                <span style="font-size: 12px; font-weight: 700; color: var(--text);">Required Checklist Points</span>
              </div>
              <button class="btn btn-xs btn-default" id="btn-select-checklist" type="button"
                style="display: inline-flex; align-items: center; gap: 4px; font-size: 11px; padding: 4px; border-radius: 4px; font-weight: 600; cursor: pointer; border: 1px solid var(--border); background: var(--accent); color: white;">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
                  style="width: 11px; height: 11px; color: white;">
                  <line x1="12" y1="5" x2="12" y2="19"></line>
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                </svg>
                Select Checklist
              </button>
            </div>

            <!-- Overall bar -->
            <div class="ovr-bar">
              <div class="ovr-left">
                <div class="ovr-lbl">Resolution Checklist</div>
                <div class="ovr-sub">Track all support levels</div>
              </div>
              <div class="ovr-pct" id="ovr-pct">0%</div>
              <div class="ovr-mid">
                <div class="ovr-track">
                  <div class="ovr-fill" id="ovr-fill" style="width:0%;"></div>
                </div>
                <div class="ovr-counts">
                  <div class="ovr-ci">
                    <div class="ovr-dot" style="background:#4ade80;"></div><span id="cnt-done">0 Done</span>
                  </div>
                  <div class="ovr-ci">
                    <div class="ovr-dot" style="background:var(--purple);"></div><span id="cnt-esc">0 Escalated</span>
                  </div>
                  <div class="ovr-ci">
                    <div class="ovr-dot" style="background:#fbbf24;"></div><span id="cnt-pend">0 Pending</span>
                  </div>
                  <div class="ovr-ci">
                    <div class="ovr-dot" style="background:#9ca3af;"></div><span id="cnt-nr">0 N/A</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Tab content -->
            <div class="tab-content" id="tab-content" style="padding: 0;">
              <!-- FLAT CHECKLIST PANE -->
              <div class="tab-pane active" id="pane-l1">
                <div id="items-l1" class="checklist-items-container"></div>
                <div class="cl-footer" id="foot-l1">
                  <div class="cl-user-boxes" id="cl-user-boxes-l1">
                    <!-- Dynamic user boxes will be rendered here -->
                  </div>
                  <div class="ft-overall">
                    <span class="ft-ovr-lbl">Checklist Completion</span>
                    <span class="ft-ovr-val" id="fovr-l1" style="color:var(--accent);">0/0</span>
                  </div>
                </div>
              </div>
            </div><!-- /tab-content -->
          </div><!-- /card -->

          <!-- Resolution Details Card -->
          <div class="card au d-none" id="d-resolution-card" style="animation-delay:.09s">
            <div class="card-head">
              <span class="card-title">Resolution Details</span>
            </div>
            <div style="padding:16px 20px;">
              <div id="d-resolution-editor-container" class="resolution-editor-container">
                <div id="d-resolution-editor-field"></div>
                <div id="d-resolution-buttons" class="mt-2 gap-2 d-none">
                  <button id="d-save-resolution-btn" class="btn btn-sm btn-primary" type="button">
                    <i class="fa fa-save"></i> Save
                  </button>
                  <button id="d-cancel-resolution-btn" class="btn btn-sm btn-secondary" type="button">
                    <i class="fa fa-times"></i> Undo
                  </button>
                </div>
              </div>
            </div>
          </div>




          <!-- Compose -->
          <div class="card au" style="animation-delay:.14s;overflow:visible;">
            <div class="card-head"><span class="card-title">Add Reply</span></div>
            <div style="padding:16px 20px 20px;">
              <div class="compose-tabs">
                <div class="compose-tab active" data-compose-mode="reply" id="compose-tab-reply">Reply to Customer</div>
                <div class="compose-tab" data-compose-mode="note" id="compose-tab-note">Internal Reply 🔒</div>
                <div class="compose-tab" data-compose-mode="email" id="compose-tab-email">Send Email 📨
                </div>
                <div class="compose-tab" data-compose-mode="oem_update" id="compose-tab-oem-update"
                  style="display: none;">OEM Update 📢</div>
              </div>

              <!-- Email inline fields (only visible in email mode) -->
              <div id="email-compose-fields"
                style="display: none; flex-direction: column; gap: 10px; margin-bottom: 12px; padding: 12px; background: var(--surface-2); border: 1px solid var(--border); border-radius: var(--r-sm);">
                <!-- To Control -->
                <div id="email-compose-to-container"></div>

                <!-- Add CC / Add BCC links -->
                <div id="email-compose-expand-links"
                  style="display: flex; gap: 12px; font-size: 12px; margin-top: 4px; margin-bottom: 8px;">
                  <a href="#" id="email-compose-add-cc"
                    style="color: var(--accent); text-decoration: none; font-weight: 500;">+ Add
                    CC</a>
                  <a href="#" id="email-compose-add-bcc"
                    style="color: var(--accent); text-decoration: none; font-weight: 500;">+ Add
                    BCC</a>
                </div>

                <!-- CC Control -->
                <div id="email-compose-cc-container" style="display: none; margin-bottom: 10px;"></div>

                <!-- BCC Control -->
                <div id="email-compose-bcc-container" style="display: none; margin-bottom: 10px;"></div>

                <!-- Subject Control -->
                <div id="email-compose-subject-container" style="margin-bottom: 10px;"></div>

                <!-- Message Control -->
                <div id="email-compose-message-container" style="margin-bottom: 10px;"></div>

                <!-- Inline Attachments section -->
                <div class="attachments-section">
                  <div class="attachments-header">
                    <span class="attachments-title">Attachments</span>
                    <button type="button" id="email-compose-upload-btn">+ Attach File</button>
                  </div>
                  <div id="email-compose-attachments-list">
                    <div class="text-muted small">No attachments</div>
                  </div>
                </div>
              </div>

              <div class="textarea-input ql-editor ql-blank" id="compose-area" contenteditable="true"
                data-placeholder="Type your reply to the customer..."
                style="min-height:90px; max-height:220px; overflow-y:auto; background:var(--surface);">
              </div>
              <div class="compose-footer">
                <div style="display:flex;gap:12px;align-items:center;margin-left:auto;">
                  <label id="email-compose-send-copy-label"
                    style="display:none; align-items:center; gap:6px; font-size:12.5px; color:var(--muted-2); margin-bottom:0; cursor:pointer; user-select:none;">
                    <input type="checkbox" id="email-compose-send-copy" checked
                      style="cursor:pointer; accent-color:var(--accent);">
                    Send me a copy
                  </label>
                  <button class="btn btn-primary btn-sm" data-post-reply="1">
                    Comment
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Activity Timeline -->
          <div class="card au" style="animation-delay:.11s;overflow:hidden;display:flex;flex-direction:column;">
            <div class="card-head">
              <span class="card-title">Activity Timeline</span>
              <div style="display:flex;gap:6px;align-items:center;">
                <span class="tag" id="d-activity-count"></span>
              </div>
            </div>
            <div class="tl-scroll-container">
              <div style="padding:20px 20px 20px;">
                <div class="timeline" id="d-activity-timeline">
                </div>
              </div>
            </div>
          </div>

          <div class="card au" style="animation-delay:.14s;overflow:hidden;padding:16px;">
            <!-- Activity Tabs & Header -->
            <div id="actHeader" style="display:flex;align-items:center;gap:0;
              border-bottom:2px solid rgba(0,0,0,0.07);
              padding:0 16px;margin:0 -16px 0;">

              <!-- Title acts as the Activity tab -->
              <div class="act-tab active" data-tab="activity" style="font-size:14px;font-weight:700;
                padding:12px 16px 12px 0;white-space:nowrap;flex-shrink:0;cursor:pointer;
                border-right:1px solid rgba(0,0,0,0.08);margin-right:4px;
                margin-bottom:-2px;transition:all .15s;">
                Activity
              </div>

              <!-- Tabs -->
              <div id="actTabs"
                style="display:flex;gap:0;overflow-x:auto;scrollbar-width:none;flex:1;margin-bottom:-2px;">
                <div class="act-tab" data-tab="notes">Notes</div>
                <div class="act-tab" data-tab="calls">Calls</div>
                <div class="act-tab" data-tab="appointments">Appointments</div>
                <div class="act-tab" data-tab="tasks">Tasks</div>
                <div class="act-tab" data-tab="attachments">Attachments</div>
              </div>
            </div>

            <!-- Row 2: Filter pills -->
            <div id="actFilter" style="display:flex;gap:6px;padding:8px 16px;margin:0 -16px;
                border-bottom:1px solid rgba(0,0,0,0.05);">
              <div class="act-filter active" data-filter="scheduled" style="padding:3px 12px;font-size:11px;font-weight:600;border-radius:20px;
                  background:rgba(59,126,248,0.1);color:#3b7ef8;cursor:pointer;
                  border:1px solid rgba(59,126,248,0.2);">Scheduled</div>
              <div class="act-filter" data-filter="completed" style="padding:3px 12px;font-size:11px;font-weight:600;border-radius:20px;
                  background:#f1f5f9;color:#6b7280;cursor:pointer;
                  border:1px solid rgba(0,0,0,0.08);">Completed</div>
              <div class="act-filter" data-filter="all" style="padding:3px 12px;font-size:11px;font-weight:600;border-radius:20px;
                  background:#f1f5f9;color:#6b7280;cursor:pointer;
                  border:1px solid rgba(0,0,0,0.08);">All</div>
            </div>

            <!-- Activity list -->
            <div id="activityList" style="flex:1;overflow-y:auto;max-height:400px;margin:0 -16px;padding:0 16px;">
              <div style="padding:20px;text-align:center;color:#9ca3af;font-size:12px;">
                No activities yet
              </div>
            </div>

            <!-- Attachments panel -->
            <div id="attachmentsPanel" class="attachments-panel hidden"
              style="display:none;margin:0 -16px;padding:0 16px;">
              <!-- Description + Upload -->
              <div style="padding:12px 16px;border-bottom:1px solid rgba(0,0,0,0.06);">
                <div class="act-field" style="margin-bottom:10px;">
                  <label class="act-field-label">Description (what is this attachment?)</label>
                  <input id="ticketAttDescription" type="text" class="act-input"
                    placeholder="e.g. Purchase Order, Product Brochure, Contract">
                </div>
                <div id="ticketAttUploadZone" style="border:2px dashed rgba(0,0,0,0.12);border-radius:10px;
                    padding:20px;text-align:center;cursor:pointer;
                    transition:all .15s;background:#fafafa;">
                  <i class="fa fa-cloud-upload"
                    style="font-size:26px;color:#9ca3af;display:block;margin-bottom:5px;"></i>
                  <div style="font-size:13px;font-weight:600;color:#374151;">Click to upload</div>
                  <div style="font-size:11px;color:#9ca3af;margin-top:2px;">PDF, DOCX, XLSX, PNG, JPG
                  </div>
                </div>
              </div>

              <!-- File list -->
              <div id="ticketAttFileList" style="padding:8px 16px 12px;display:flex;flex-direction:column;gap:6px;">
              </div>
            </div>

            <div id="actBottom" class="act-bottom" style="margin-top:12px;"></div>

            <!-- Notes input -->
            <div id="inputNotes" class="act-input-area hidden" style="display:none;margin-top:8px;">
              <textarea id="noteText" class="act-textarea" placeholder="Write a note..."></textarea>
              <div class="act-input-actions">
                <button class="btn btn-primary btn-sm" type="button" data-action="save-note">
                  <i class="fa fa-check"></i> Save Note
                </button>
                <button class="btn btn-sm btn-secondary" type="button" data-close-tab="notes">Cancel</button>
              </div>
            </div>

            <!-- Calls input -->
            <div id="inputCalls" class="act-input-area hidden" style="display:none;margin-top:8px;">
              <div style="padding:14px 16px;border-bottom:1px solid rgba(0,0,0,0.06);">

                <!-- Subject: full width -->
                <div class="act-field" style="margin-bottom:12px;">
                  <label class="act-field-label">Subject</label>
                  <input id="callSubject" type="text" class="act-input"
                    placeholder="e.g. Follow-up call regarding ticket">
                </div>

                <!-- Date/Time row -->
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">
                  <div class="act-field">
                    <label class="act-field-label">Start Date</label>
                    <input id="callStartDate" type="date" class="act-input">
                  </div>
                  <div class="act-field">
                    <label class="act-field-label">Start Time</label>
                    <input id="callStartTime" type="time" class="act-input">
                  </div>
                  <div class="act-field">
                    <label class="act-field-label">End Date</label>
                    <input id="callEndDate" type="date" class="act-input">
                  </div>
                  <div class="act-field">
                    <label class="act-field-label">End Time</label>
                    <input id="callEndTime" type="time" class="act-input">
                  </div>
                </div>

                <div class="ol-field" style="margin-top:10px;">
                  <label class="ol-field-label">Status</label>
                  <select class="ol-field-input" id="callStatus">
                    <option value="Scheduled">Scheduled</option>
                    <option value="Held">Held</option>
                    <option value="Not Responding">Not Responding</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>

                <div class="ol-field" style="margin-top:10px;">
                  <label class="ol-field-label">Description</label>
                  <textarea class="ol-field-input" id="callDescription" rows="3" placeholder="Call notes / summary…"
                    style="resize:vertical;"></textarea>
                </div>

                <!-- Auto-filled info (read-only display) -->
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px;margin-bottom:4px;">
                  <div class="act-field">
                    <label class="act-field-label">Related To (Customer)</label>
                    <input id="callRelatedTo" type="text" class="act-input" readonly
                      style="background:#f8fafc;color:#6b7280;cursor:default;">
                  </div>
                  <div class="act-field">
                    <label class="act-field-label">Sales Team</label>
                    <input id="callSalesTeam" type="text" class="act-input" readonly
                      style="background:#f8fafc;color:#6b7280;cursor:default;">
                  </div>
                </div>

              </div>
              <div class="act-input-actions">
                <button class="btn btn-primary" type="button" data-action="save-call">
                  <i class="ti ti-check"></i> Log Call
                </button>
                <button class="btn" type="button" data-close-tab="calls">Cancel</button>
              </div>
            </div>

            <!-- Appointments input -->
            <div id="inputAppointments" class="act-input-area hidden" style="display:none;margin-top:8px;">
              <div style="padding:14px 16px;border-bottom:1px solid rgba(0,0,0,0.06);">

                <!-- Subject: full width -->
                <div class="act-field" style="margin-bottom:12px;">
                  <label class="act-field-label">Subject <span style="color:#dc2626;">*</span></label>
                  <input id="apptSubject" type="text" class="act-input"
                    placeholder="e.g. Product demo, Renewal discussion">
                </div>

                <!-- Scheduled Time: full width -->
                <div class="act-field" style="margin-bottom:12px;">
                  <label class="act-field-label">Scheduled Time <span style="color:#dc2626;">*</span></label>
                  <input id="apptScheduledTime" type="datetime-local" class="act-input">
                </div>

                <!-- Auto-filled customer info (readonly) -->
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                  <div class="act-field">
                    <label class="act-field-label">Customer</label>
                    <input id="apptCustomerName" type="text" class="act-input" readonly
                      style="background:#f8fafc;color:#6b7280;cursor:default;">
                  </div>
                  <div class="act-field">
                    <label class="act-field-label">Phone</label>
                    <input id="apptCustomerPhone" type="text" class="act-input" placeholder="Phone number">
                  </div>
                  <div class="act-field" style="grid-column:1/-1;margin-bottom:12px;">
                    <label class="act-field-label">Email <span style="color:#dc2626;">*</span></label>
                    <input id="apptCustomerEmail" type="email" class="act-input" placeholder="customer@email.com">
                  </div>
                </div>

                <!-- Participants (Table MultiSelect → Multiselect Users) -->
                <div class="ol-field" style="margin-top:10px;">
                  <label class="ol-field-label">Participants</label>
                  <div id="apptPartWrap" style="position:relative;">
                    <div id="apptPartChips" style="margin-top:8px;display:flex;flex-wrap:wrap;"></div>
                    <div id="apptPartTrigger"
                      style="border:1px solid rgba(0,0,0,0.12);border-radius:8px;padding:8px 12px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;background:#fff;">
                      <span id="apptPartLabel" style="font-size:12px;color:#9ca3af;">Select participants…</span>
                      <i class="ti ti-chevron-down" style="font-size:13px;color:#9ca3af;"></i>
                    </div>
                    <div id="apptPartMenu"
                      style="display:none;position:absolute;top:calc(100% + 4px);left:0;right:0;max-height:220px;overflow-y:auto;background:#fff;border:1px solid rgba(0,0,0,0.1);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,0.12);z-index:600;padding:6px;width:100%;">
                    </div>
                  </div>
                </div>

                <!-- Details / Description (customer_details, Long Text) -->
                <div class="ol-field" style="margin-top:10px;">
                  <label class="ol-field-label">Details</label>
                  <textarea class="ol-field-input" id="apptDetails" rows="3" placeholder="Appointment details / agenda…"
                    style="resize:vertical;"></textarea>
                </div>

              </div>
              <div class="act-input-actions">
                <button class="btn btn-primary" type="button" data-action="save-appointment">
                  <i class="ti ti-check"></i> Schedule
                </button>
                <button class="btn" type="button" data-close-tab="appointments">Cancel</button>
              </div>
            </div>

            <!-- Tasks input -->
            <div id="inputTasks" class="act-input-area hidden" style="display:none;margin-top:8px;">
              <div style="padding:14px 16px;border-bottom:1px solid rgba(0,0,0,0.06);">

                <!-- Subject: full width -->
                <div class="act-field" style="margin-bottom:12px;">
                  <label class="act-field-label">Subject <span style="color:#dc2626;">*</span></label>
                  <input id="taskSubject" type="text" class="act-input" placeholder="e.g. Review network configuration">
                </div>

                <!-- Priority / Expected End Date grid -->
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">
                  <div class="act-field">
                    <label class="act-field-label">Priority</label>
                    <select id="taskPriority" class="act-input">
                      <option value="Low">Low</option>
                      <option value="Medium" selected>Medium</option>
                      <option value="High">High</option>
                    </select>
                  </div>
                  <div class="act-field">
                    <label class="act-field-label">Expected End Date</label>
                    <input id="taskEndDate" type="datetime-local" class="act-input">
                  </div>
                </div>

                <!-- Assign To -->
                <div class="act-field" style="margin-bottom:12px;">
                  <label class="act-field-label">Assign To <span style="color:#dc2626;">*</span></label>
                  <div id="taskAssignWrap" style="position:relative;">
                    <button type="button" id="taskAssignTrigger" class="act-input"
                      style="text-align:left;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:6px;width:100%;">
                      <span id="taskAssignLabel" style="color:#9ca3af;">Select users…</span><i
                        class="ti ti-chevron-down" style="font-size:13px;color:#9ca3af;"></i>
                    </button>
                    <div id="taskAssignMenu"
                      style="display:none;position:absolute;top:calc(100% + 4px);left:0;width:100%;max-height:220px;overflow-y:auto;background:#fff;border:1px solid rgba(0,0,0,0.1);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,0.12);z-index:300;padding:4px;">
                    </div>
                    <div id="taskAssignChips" style="margin-top:8px;display:flex;flex-wrap:wrap;"></div>
                  </div>
                </div>

                <!-- Description -->
                <div class="act-field">
                  <label class="act-field-label">Description</label>
                  <div id="taskDescHost"></div>
                </div>

              </div>
              <div class="act-input-actions">
                <button class="btn btn-primary" type="button" data-action="save-task">
                  <i class="ti ti-check"></i> Save Task
                </button>
                <button class="btn" type="button" data-close-tab="tasks">Cancel</button>
              </div>
            </div>
          </div>


        </div><!-- /detail-main -->

        <!-- ── DETAIL RIGHT SIDEBAR ── -->
        <div class="detail-sidebar">

          <!-- Quick Actions -->
          <div class="ds-card" style="animation-delay:.04s">
            <div class="ds-head">Quick Actions</div>
            <div class="ds-body">
              <div class="action-btns">
                <button class="btn btn-ghost btn-full btn-sm" id="d-reassign-ticket-btn">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M17 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 00-3-3.87" />
                    <path d="M16 3.13a4 4 0 010 7.75" />
                  </svg>
                  Reassign Ticket
                </button>
                <button class="btn btn-quick-action btn-full btn-sm hidden" data-client-pending="1">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="12" x2="12" y2="16" />
                    <line x1="12" y1="8" x2="12.01" y2="8" />
                  </svg>
                  Client Input Pending
                </button>
                <button class="btn btn-success btn-full btn-sm hidden" data-set-open="1">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 16 16 12 12 8" />
                    <line x1="8" y1="12" x2="16" y2="12" />
                  </svg>
                  Open
                </button>
                <button class="btn btn-quick-action btn-full btn-sm" data-escalate-vendor="1">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M18.36 6.64a9 9 0 11-12.73 0" />
                    <line x1="12" y1="2" x2="12" y2="12" />
                  </svg>
                  Escalate to Vendor
                </button>

                <button class="btn btn-quick-action btn-full btn-sm" data-schedule-technician-visit="1">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <rect x="2" y="3" width="20" height="14" rx="2" />
                    <line x1="8" y1="21" x2="16" y2="21" />
                    <line x1="12" y1="17" x2="12" y2="21" />
                  </svg>
                  Schedule Technician Visit
                </button>
                <button class="btn btn-quick-action btn-full btn-sm" data-mark-resolved="1">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  Mark as Resolved
                </button>
              </div>
            </div>
          </div>

          <!-- SLA & Dates -->
          <div class="ds-card" style="animation-delay:.12s">
            <div class="ds-head">SLA & Timeline</div>
            <div class="ds-body" id="d-sla-timeline">
              <p class="text-muted">Loading timeline details...</p>
            </div>
          </div>

          <!-- Asset / Warranty -->
          <div class="ds-card" style="animation-delay:.16s">
            <div class="ds-head">Asset</div>
            <div class="ds-body" id="d-asset-warranty">
              <div class="warranty-row">
                <div class="warranty-ic ic-blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    stroke-width="2">
                    <rect x="2" y="3" width="20" height="14" rx="2" />
                    <line x1="8" y1="21" x2="16" y2="21" />
                    <line x1="12" y1="17" x2="12" y2="21" />
                  </svg></div>
                <div>
                  <div class="warranty-name">Loading asset information...</div>
                  <div class="warranty-exp">Please wait while active renewals load.</div>
                </div>
              </div>
            </div>
          </div>

          <!-- Assignments -->
          <div class="ds-card" style="animation-delay:.02s">
            <div class="ds-head" style="display: flex; justify-content: space-between; align-items: center;">
              <span>Assignments</span>
              <button class="btn btn-sm btn-link p-0" id="d-assign-todo-btn" title="Add Assignment"
                style="color:var(--brand);">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                  style="width:16px;height:16px;">
                  <line x1="12" y1="5" x2="12" y2="19"></line>
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                </svg>
              </button>
            </div>
            <div class="ds-body">
              <div id="d-assigned-users-list" style="display:flex; flex-wrap:wrap; gap:8px;">
                <span class="text-muted" style="font-size:12px;">No assignments</span>
              </div>
            </div>
          </div>

          <!-- Ticket Info -->
          <div class="ds-card" style="animation-delay:.08s">
            <div class="ds-head">User Details</div>
            <div class="ds-body">


              <div class="ds-field" id="d-present-agent-row">
                <div class="ds-label">Assigned To</div>
                <div class="assignee-row-sm">
                  <div class="mini-av" id="d-working-agent-avatar"></div>
                  <div style="display: flex; flex-direction: column;">
                    <span class="ds-val" id="d-working-agent-meta">-</span>
                    <span id="d-working-agent-extra"
                      style="font-size: 11px; color: var(--muted); margin-top: 2px; line-height: 1.2;"></span>
                  </div>
                </div>
              </div>
              <!-- Agent History (all previous agents, newest first) -->
              <div id="d-agent-history-section" style="display:none; margin-top: 4px;">
                <div class="ds-label"
                  style="display:flex; align-items:center; justify-content:space-between; cursor:pointer;"
                  id="d-agent-history-toggle">
                  <span>Agent History</span>
                  <svg id="d-agent-history-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    stroke-width="2" style="width:13px;height:13px;transition:transform .2s;flex-shrink:0;">
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </div>
                <div id="d-agent-history-list" class="agent-history-timeline" style="display:none;">
                  <!-- Populated by JS -->
                </div>
              </div>

              <div class="ds-field">
                <div class="ds-label">Raised By</div>
                <div class="assignee-row-sm">
                  <div class="mini-av" id="d-raised-by-avatar"></div>
                  <div style="display: flex; flex-direction: column;">
                    <span class="ds-val" id="d-raised-by-meta"></span>
                    <span id="d-raised-by-extra"
                      style="font-size: 11px; color: var(--muted); margin-top: 2px; line-height: 1.2;"></span>
                  </div>
                </div>
              </div>
              <div class="ds-field" id="d-salesperson-wrapper">
                <div class="ds-label">Sales Person</div>
                <div class="assignee-row-sm">
                  <div class="mini-av" id="d-salesperson-avatar"></div>
                  <div style="display: flex; flex-direction: column;">
                    <span class="ds-val" id="d-salesperson-meta"></span>
                    <span id="d-salesperson-extra"
                      style="font-size: 11px; color: var(--muted); margin-top: 2px; line-height: 1.2;"></span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Classification & Impact Card -->
          <div class="ds-card" style="animation-delay:.07s" id="d-classification-card">
            <div class="ds-head" id="d-classification-card-title">Classification & Impact</div>
            <div class="ds-body">
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; font-size: 12.5px;">
                <div>
                  <span
                    style="color: var(--muted, #64748b); display:block; margin-bottom:2px; font-size:11px; font-weight:600; text-transform:uppercase;">Category</span>
                  <strong id="d-classification-cat" style="color:var(--text);">-</strong>
                </div>
                <div>
                  <span
                    style="color: var(--muted, #64748b); display:block; margin-bottom:2px; font-size:11px; font-weight:600; text-transform:uppercase;">Subcategory</span>
                  <strong id="d-classification-subcat" style="color:var(--text);">-</strong>
                </div>
                <div>
                  <span
                    style="color: var(--muted, #64748b); display:block; margin-bottom:2px; font-size:11px; font-weight:600; text-transform:uppercase;">Impact</span>
                  <strong id="d-classification-impact" style="color:var(--text);">-</strong>
                </div>
                <div>
                  <span
                    style="color: var(--muted, #64748b); display:block; margin-bottom:2px; font-size:11px; font-weight:600; text-transform:uppercase;">Priority</span>
                  <strong id="d-classification-priority" style="color:var(--text);">-</strong>
                </div>
              </div>
            </div>
          </div>

          <div class="ds-card" style="animation-delay:.08s" id="d-contact-card">
            <div class="ds-head" id="d-contact-card-title">Contact Details</div>
            <div class="ds-body">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <div class="ds-label" style="margin-bottom:0;" id="d-contact-label">Contact Persons</div>
                <button type="button" class="btn btn-sm btn-default" id="d-add-contact-btn">Add
                  Contact</button>
              </div>
              <div id="d-contact-list" class="d-contact-list text-muted">No contacts added.</div>
            </div>
          </div>

        </div>
      </div>

    </div><!-- /detail-sidebar -->
  </div><!-- /detail-layout -->
</div><!-- /agent-content -->
</div><!-- /agent-main -->

<!-- Reassign Agent Picker Modal -->
<div id="reassign-agent-modal" class="custom-modal-overlay" style="display:none;">
  <div class="custom-modal-dialog">
    <div class="custom-modal-header">
      <div style="display:flex; align-items:center; gap:8px;">
        <div
          style="width:32px; height:32px; border-radius:50%; background:var(--accent-soft); color:var(--accent); display:flex; align-items:center; justify-content:center;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px;height:16px;">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        </div>
        <div>
          <div class="custom-modal-title"
            style="font-family:var(--font-h); font-size:16px; font-weight:700; color:var(--text); line-height:1.2; text-align: left;">
            Set Working Agent</div>
          <div style="font-size:12px; color:var(--muted); text-align: left;">Choose the agent to assign this
            ticket to</div>
        </div>
      </div>
      <button type="button" class="custom-modal-close-btn" id="btn-close-reassign-agent-modal">✕</button>
    </div>
    <div class="custom-modal-body">
      <!-- Search Filter Input -->
      <div style="margin-bottom: 16px;">
        <input type="text" id="reassign-agent-search" class="fi" placeholder="Search agent by name or email..."
          style="width: 100%; box-sizing: border-box;" autocomplete="off" />
      </div>
      <div class="agent-picker-layout" id="reassign-agent-picker-container">
        <!-- Populated dynamically via JS -->
      </div>
    </div>
    <div class="custom-modal-footer"
      style="padding-top:12px; border-top:1px solid var(--border); display:flex; gap:10px; justify-content:flex-end;">
      <button type="button" class="btn btn-ghost" id="btn-cancel-reassign-agent-modal"
        style=" justify-content:center;">Cancel</button>
      <button type="button" class="btn btn-primary" id="btn-save-reassign-agent"
        style="justify-content:center;">Save</button>
    </div>
  </div>
</div>

<!-- Assign ToDo Modal -->
<div id="assign-todo-modal" class="custom-modal-overlay" style="display:none;">
  <div class="custom-modal-dialog">
    <div class="custom-modal-header">
      <div style="display:flex; align-items:center; gap:8px;">
        <div
          style="width:32px; height:32px; border-radius:50%; background:var(--accent-soft); color:var(--accent); display:flex; align-items:center; justify-content:center;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px;height:16px;">
            <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
            <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
          </svg>
        </div>
        <div>
          <div class="custom-modal-title"
            style="font-family:var(--font-h); font-size:16px; font-weight:700; color:var(--text); line-height:1.2; text-align: left;">
            Assign ToDo</div>
          <div style="font-size:12px; color:var(--muted); text-align: left;">Delegate this ticket to agents or
            user groups</div>
        </div>
      </div>
      <button type="button" class="custom-modal-close-btn" id="btn-close-assign-todo-modal">✕</button>
    </div>
    <div class="custom-modal-body" style="padding: 20px; overflow-y: auto; max-height: 65vh; text-align: left;">

      <!-- Quick Options: Assign to Me & User Group -->
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px;">
        <div class="fg" style="display: flex; align-items: center; gap: 8px; margin-bottom: 0;">
          <input type="checkbox" id="assign-todo-me"
            style="width: 18px; height: 18px; accent-color: var(--accent); cursor: pointer;" />
          <label for="assign-todo-me"
            style="font-weight: 600; font-size: 13px; color: var(--text); cursor: pointer; user-select: none; margin-bottom: 0;">Assign
            to Me</label>
        </div>
        <div class="fg" style="margin-bottom: 0;">
          <label class="flabel" style="margin-bottom: 4px;">Assign to User Group</label>
          <select id="assign-todo-group" class="fi"
            style="height: 38px; padding: 6px 12px; border-radius: 8px; border: 1px solid var(--border); width: 100%;">
            <option value="">Select Group...</option>
          </select>
        </div>
      </div>

      <!-- Search & User Picker -->
      <div class="fg" style="margin-bottom: 16px;">
        <label class="flabel" style="margin-bottom: 4px;">Select Assignees</label>
        <div id="assign-todo-selected-container"
          style="display:none; margin-bottom: 12px; border: 1px dashed var(--border); border-radius: 8px; padding: 8px; background: var(--surface-2);">
          <div style="font-size: 11px; font-weight: 600; color: var(--muted); margin-bottom: 6px;">Currently
            Selected:</div>
          <div id="assign-todo-selected-pills" style="display: flex; flex-wrap: wrap; gap: 6px;"></div>
        </div>
        <div style="position:relative; margin-bottom: 8px;">
          <input type="text" id="assign-todo-search" class="fi" placeholder="Search agents by name or email..."
            style="width:100%; box-sizing:border-box; padding-left:36px; height:38px;" autocomplete="off" />
          <svg style="position:absolute; left:12px; top:11px; width:16px; height:16px; color:var(--muted);"
            viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
        </div>
        <div class="agent-picker-layout" id="assign-todo-user-list"
          style="max-height: 180px; overflow-y: auto; border: 1px solid var(--border); border-radius: 8px; padding: 4px;">
          <!-- Populated dynamically via JS -->
        </div>
      </div>

      <!-- Complete By & Priority -->
      <div style="display: none;">
        <div class="fg" style="margin-bottom: 0;">
          <label class="flabel" style="margin-bottom: 4px;">Complete By</label>
          <input type="date" id="assign-todo-date" class="fi" style="height: 38px; width: 100%;" />
        </div>
        <div class="fg" style="margin-bottom: 0;">
          <label class="flabel" style="margin-bottom: 4px;">Priority</label>
          <select id="assign-todo-priority" class="fi" style="height: 38px; width: 100%;">
            <option value="Low">Low</option>
            <option value="Medium" selected>Medium</option>
            <option value="High">High</option>
          </select>
        </div>
      </div>

      <!-- Description -->
      <div class="fg" style="display: none;">
        <label class="flabel" style="margin-bottom: 4px;">Description / Instructions</label>
        <textarea id="assign-todo-description" class="fi" rows="3"
          placeholder="Add specific instructions for this ToDo assignment..."
          style="width: 100%; font-family: var(--font-b); font-size: 13px;"></textarea>
      </div>

    </div>
    <div class="custom-modal-footer"
      style="padding-top:12px; border-top:1px solid var(--border); display:flex; gap:10px; justify-content:flex-end;">
      <button type="button" class="btn btn-ghost" id="btn-cancel-assign-todo-modal"
        style="justify-content:center;">Cancel</button>
      <button type="button" class="btn btn-primary" id="btn-save-assign-todo"
        style="justify-content:center;">Assign</button>
    </div>
  </div>
</div>



<!-- Escalate to Vendor Modal (Wizard Stepper Format) -->
<div class="bd custom-modal-overlay evm-backdrop" id="escalate-vendor-modal" style="display:none; z-index: 9999;">
  <div class="evm-modal-dialog" style="width:860px; max-width:100%; max-height:92vh;">

    <!-- HEAD -->
    <div class="mh">
      <div class="mh-left">
        <div class="mh-ico" style="background:var(--ink);">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
            stroke-linejoin="round">
            <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
            <line x1="12" y1="2" x2="12" y2="12" />
          </svg>
        </div>
        <div>
          <div class="mh-title" style="text-align: left;">Escalate to Vendor</div>
          <div class="mh-sub" style="text-align: left;">Raise an OEM support case — structured 5-step workflow</div>
        </div>
      </div>
      <div class="mh-ctx">
        <span class="ctx-id" id="escalate-modal-ticket-id">-</span>
        <span class="ctx-sep">|</span>
        <span class="ctx-title" id="escalate-modal-ticket-subject">-</span>
        <span class="ctx-badge" id="escalate-modal-ticket-priority">-</span>
      </div>
      <button type="button" class="mh-close custom-modal-close-btn" id="btn-close-escalate-vendor-modal"
        aria-label="Close">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
          stroke-linejoin="round">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>

    <!-- STEP RAIL -->
    <div class="step-rail" id="esc-stepper-header">
      <div class="sr esc-step-indicator active" data-step="1">
        <div class="sr-num esc-step-num">1</div>
        <div>
          <div class="sr-lbl">Vendor selection</div>
          <div class="sr-sub">OEM / partner</div>
        </div>
        <div class="sr-bar"></div>
      </div>
      <div class="esc-step-line" data-after="1" style="display:none;"></div>
      <div class="sr esc-step-indicator" data-step="2">
        <div class="sr-num esc-step-num">2</div>
        <div>
          <div class="sr-lbl">Portal & contacts</div>
          <div class="sr-sub">Credentials & POC</div>
        </div>
        <div class="sr-bar"></div>
      </div>
      <div class="esc-step-line" data-after="2" style="display:none;"></div>
      <div class="sr esc-step-indicator" data-step="3">
        <div class="sr-num esc-step-num">3</div>
        <div>
          <div class="sr-lbl">Escalation details</div>
          <div class="sr-sub">Type, priority & case</div>
        </div>
        <div class="sr-bar"></div>
      </div>
      <div class="esc-step-line" data-after="3" style="display:none;"></div>
      <div class="sr esc-step-indicator" data-step="4">
        <div class="sr-num esc-step-num">4</div>
        <div>
          <div class="sr-lbl">Status & Description</div>
          <div class="sr-sub">State & comm. log</div>
        </div>
        <div class="sr-bar"></div>
      </div>
      <div class="esc-step-line" data-after="4" style="display:none;"></div>
      <div class="sr esc-step-indicator" data-step="5">
        <div class="sr-num esc-step-num">5</div>
        <div>
          <div class="sr-lbl">Notes & submit</div>
          <div class="sr-sub">Confirm & raise</div>
        </div>
        <div class="sr-bar"></div>
      </div>
    </div>

    <!-- BODY -->
    <div class="mbody" style="flex:1; display:flex; min-height:0;">
      <div class="mc"
        style="flex:1; padding:18px 20px; display:flex; flex-direction:column; gap:14px; min-width:0; overflow-y:auto;">

        <!-- Existing Escalations List Panel -->
        <div id="esc-existing-list-panel" style="display:none; text-align: left;">
          <div class="sec-h" style="margin-bottom:12px;">
            <span class="sec-lbl">Existing OEM / Vendor Escalations:</span>
          </div>
          <div id="esc-existing-list-container"
            style="display:flex; flex-direction:column; gap:10px; margin-bottom:16px;">
            <!-- Populated by JS -->
          </div>
        </div>

        <!-- STEP 1 PANEL -->
        <div class="esc-step-panel" id="esc-step-panel-1">
          <div class="sec-h" style="margin-bottom:12px;">
            <span class="sec-lbl">Select Vendor / OEM <span class="req">*</span></span>
          </div>
          <div class="fg" style="margin-bottom:12px; text-align: left;">
            <div id="escalate-selected-vendor-card" class="selected-model-card"
              style="margin-bottom: 16px; cursor:pointer;" onclick="window.openEscalateVendorBrandModal()">
              <!-- Filled dynamically -->
            </div>
            <div class="sec-h" style="margin-top:16px; margin-bottom:12px;">
              <span class="sec-lbl">Vendor Partner</span>
            </div>
            <div id="escalate-selected-vendor-partner-card" class="selected-model-card" style="cursor:pointer;"
              onclick="window.openEscalateVendorPartnerModal()">
              <!-- Filled dynamically -->
            </div>
          </div>
        </div>

        <!-- STEP 2 PANEL (Login & Contact) -->
        <div class="esc-step-panel" id="esc-step-panel-2" style="display:none; text-align: left;">
          <form style="display:flex; flex-direction:column; gap:16px;" onsubmit="return false;">
            <div class="fg">
              <label class="fl">Vendor Portal URL</label>
              <input class="fi" id="escalate-f-vendor-url" type="text" placeholder="e.g. https://support.dell.com" />
            </div>
            <div class="row2">
              <div class="fg">
                <label class="fl">Username / Email ID</label>
                <input class="fi" id="escalate-f-vendor-username" type="text" placeholder="Username" />
              </div>
              <div class="fg">
                <label class="fl">Password</label>
                <div class="pw-w">
                  <input class="fi" id="escalate-f-vendor-password" type="password" placeholder="Password"
                    autocomplete="current-password" />
                  <button type="button" class="pw-btn" id="btn-escalate-toggle-password" aria-label="Toggle">
                    <svg class="eye-show" viewBox="0 0 24 24" stroke="currentColor" fill="none"
                      style="width:14px; height:14px;">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                    <svg class="eye-hide" viewBox="0 0 24 24" stroke="currentColor" fill="none"
                      style="display:none; width:14px; height:14px;">
                      <path
                        d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
            <!-- Multiple Contacts Section -->
            <div class="cbox" style="margin-top:16px;">
              <div class="cb-head">
                <div class="cb-title">Vendor Contacts</div>
                <button type="button" class="btn btn-sm" id="btn-escalate-add-contact">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
                    stroke-linejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>Add Contact
                </button>
              </div>
              <div id="escalate-contacts-list-container" style="display: flex; flex-direction: column;">
                <!-- Dynamic Contact Cards Rendered here by JS -->
              </div>
            </div>
          </form>
        </div>

        <!-- STEP 3 PANEL -->
        <div class="esc-step-panel" id="esc-step-panel-3" style="display:none; text-align: left;">
          <div style="display:flex; flex-direction:column; gap:16px;">
            <div class="fg">
              <div class="sec-h" style="margin-bottom:8px;">
                <span class="sec-lbl">Escalation Type <span class="req">*</span></span>
              </div>
              <div class="tgrid" id="esc-vtype-grid">
                <div class="vtype tc" data-val="Hardware Replacement">
                  <div class="tc-ico" style="background:#eff6ff;"><svg viewBox="0 0 24 24" fill="none" stroke="#2563eb"
                      stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <path
                        d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z" />
                    </svg></div>
                  <div class="tc-nm">Hardware Replacement</div>
                  <div class="tc-sub">Replacement of physical parts</div>
                </div>
                <div class="vtype tc" data-val="On-site Technician Visit">
                  <div class="tc-ico" style="background:#f0fdf4;"><svg viewBox="0 0 24 24" fill="none" stroke="#0f7a56"
                      stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
                      <circle cx="9" cy="7" r="4" />
                      <path d="M23 21v-2a4 4 0 00-3-3.87" />
                      <path d="M16 3.13a4 4 0 010 7.75" />
                    </svg></div>
                  <div class="tc-nm">On-site Technician Visit</div>
                  <div class="tc-sub">Schedule support engineer</div>
                </div>
                <div class="vtype tc" data-val="Part or Component Dispatch">
                  <div class="tc-ico" style="background:#fffbeb;"><svg viewBox="0 0 24 24" fill="none" stroke="#b45309"
                      stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <path
                        d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z" />
                    </svg></div>
                  <div class="tc-nm">Part / Component Dispatch</div>
                  <div class="tc-sub">Direct shipment of parts</div>
                </div>
                <div class="vtype tc" data-val="License or Key Issue">
                  <div class="tc-ico" style="background:#f5f3ff;"><svg viewBox="0 0 24 24" fill="none" stroke="#5b21b6"
                      stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <path
                        d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 11-7.778 7.778 5.5 5.5 0 017.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
                    </svg></div>
                  <div class="tc-nm">License / Key Issue</div>
                  <div class="tc-sub">Software auth/renewals</div>
                </div>
                <div class="vtype tc" data-val="Cloud or SaaS Issue">
                  <div class="tc-ico" style="background:#ecfeff;"><svg viewBox="0 0 24 24" fill="none" stroke="#0f6e8a"
                      stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M18 10h-1.26A8 8 0 109 20h9a5 5 0 000-10z" />
                    </svg></div>
                  <div class="tc-nm">Cloud / SaaS Issue</div>
                  <div class="tc-sub">Hosting/subscription issues</div>
                </div>
                <div class="vtype tc" data-val="Configuration">
                  <div class="tc-ico" style="background:#f8fafc;"><svg viewBox="0 0 24 24" fill="none" stroke="#4a5268"
                      stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <circle cx="12" cy="12" r="3" />
                      <path
                        d="M19.07 4.93l-1.41 1.41M4.93 4.93l1.41 1.41M4.93 19.07l1.41-1.41M19.07 19.07l-1.41-1.41M1 12h3M20 12h3M12 1v3M12 20v3" />
                    </svg></div>
                  <div class="tc-nm">Configuration</div>
                  <div class="tc-sub">Setup</div>
                </div>
                <div class="vtype tc" data-val="Firmware or Agent Issue or Software Issue">
                  <div class="tc-ico" style="background:#fff1f2;"><svg viewBox="0 0 24 24" fill="none" stroke="#c0392b"
                      stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <rect x="2" y="6" width="20" height="12" rx="2" />
                      <path d="M12 12h.01M8 12h.01M16 12h.01" />
                    </svg></div>
                  <div class="tc-nm">Firmware / Agent Issue</div>
                  <div class="tc-sub">Firmware or Software Issue</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- STEP 4 PANEL -->
        <div class="esc-step-panel" id="esc-step-panel-4" style="display:none; text-align: left;">
          <div style="display:flex; flex-direction:column; gap:16px;">
            <div class="fg">
              <div class="sec-h" style="margin-bottom:8px;">
                <span class="sec-lbl">Escalation Status <span class="req">*</span></span>
              </div>
              <select id="escalate-f-oemstatus" style="display:none;">
                <option value="">Select Status</option>
                <option>Not Yet Raised</option>
                <option>Created</option>
                <option>Initiated</option>
                <option>Case Raised — Awaiting Vendor Response</option>
                <option>Vendor Acknowledged — SLA Running</option>
                <option>On-site Visit Scheduled</option>
                <option>Parts Ordered / In Transit</option>
                <option>Part Replaced — Pending Verification</option>
                <option>Vendor Resolved — Verifying with Customer</option>
                <option>Closed by Vendor</option>
              </select>
              <div id="selected-escalate-status-card" class="selected-model-card" style="cursor:pointer;"
                onclick="window.openEscStatusModal()">
                <!-- Filled dynamically -->
              </div>
            </div>
            <div class="fg">
              <label class="fl">Description</label>
              <div id="escalate-f-desc-editor" class="ta" style="min-height:120px;"></div>
            </div>
          </div>
        </div>

        <!-- STEP 5 PANEL -->
        <div class="esc-step-panel" id="esc-step-panel-5" style="display:none; text-align: left;">
          <div style="display:flex; flex-direction:column; gap:16px;">
            <!-- Add OEM Note Action -->
            <div class="fg" style="margin-bottom:8px;">
              <div id="escalate-add-note-trigger-wrap" style="display:block;">
                <button type="button" class="btn btn-sm btn-ghost border" id="btn-escalate-add-note-trigger"
                  style="font-weight:600; font-size:12px; display:inline-flex; align-items:center; gap:6px;">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                    style="width:14px; height:14px;">
                    <line x1="12" y1="5" x2="12" y2="19"></line>
                    <line x1="5" y1="12" x2="19" y2="12"></line>
                  </svg> Add OEM Note
                </button>
              </div>
              <div id="escalate-add-note-input-wrap" style="display:none; width: 100%;">
                <label class="flabel" id="escalate-notes-label">Add OEM Note</label>
                <textarea id="escalate-f-notes" class="ta"
                  style="min-height:100px; width: 100%; box-sizing: border-box;"
                  placeholder="Internal tracking, SLA commitments, case history..."></textarea>
                <div style="display:flex; gap:8px; margin-top:8px;">
                  <button type="button" class="btn btn-sm btn-blue" id="btn-escalate-add-note-save"
                    style="display:none;">Save Note</button>
                  <button type="button" class="btn btn-sm btn-secondary"
                    id="btn-escalate-add-note-cancel">Cancel</button>
                </div>
                <span style="font-size:11px; color:var(--ghost); margin-top:4px; display:block;">Not visible to customer
                  — vendor SLA commitments, case history, internal tracking</span>
              </div>
            </div>
            <!-- Existing Escalation Notes Container -->
            <div id="escalate-existing-notes-section" style="display:none; width: 100%;">
              <div class="sec-h" style="margin-bottom:8px;">
                <span class="sec-lbl">Existing OEM Notes</span>
              </div>
              <div id="escalate-existing-notes-list"
                style="max-height: 250px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; padding: 6px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); box-sizing: border-box;">
              </div>
            </div>
          </div>
        </div>

      </div>

      <!-- SIDEBAR -->
      <div class="spanel" id="spanel">
        <!-- Populated dynamically via JS -->
      </div>
    </div>

    <!-- FOOTER -->
    <div class="mfoot" style="display:flex; justify-content:space-between; align-items:center;">
      <div class="mf-prog">
        <span class="mf-step" id="step-lbl">Step 1 of 5</span>
        <div class="pm">
          <div class="pm-fill" id="pm-fill" style="width:0%;"></div>
        </div>
      </div>
      <div style="display:flex; gap:10px; margin-left:auto;">
        <button type="button" class="btn btn-ghost" id="btn-escalate-back" style="display:none;">Back</button>
        <button type="button" class="btn btn-ghost" id="btn-cancel-escalate-vendor-modal">Cancel</button>
        <button type="button" class="btn btn-blue" id="btn-escalate-new-trigger" style="display:none;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="width:14px;height:14px;">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg> New Escalation
        </button>
        <button type="button" class="btn btn-blue" id="btn-escalate-next">Next</button>
        <button type="button" class="btn btn-green" id="btn-save-escalate-vendor" style="display:none;">Save &
          Escalate</button>
      </div>
    </div>

  </div>
</div>

<!-- Schedule Technician Visit Modal -->
<div id="schedule-technician-visit-modal" class="custom-modal-overlay" style="display:none;">
  <div class="custom-modal-dialog">
    <div class="custom-modal-header">
      <div style="display:flex; align-items:center; gap:8px;">
        <div
          style="width:32px; height:32px; border-radius:50%; background:var(--purple-bg); color:var(--purple); display:flex; align-items:center; justify-content:center;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px;height:16px;">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
        </div>
        <div>
          <div class="custom-modal-title"
            style="font-family:var(--font-h); font-size:16px; font-weight:700; color:var(--text); line-height:1.2; text-align: left;">
            Schedule Technician Visit</div>
          <div style="font-size:12px; color:var(--muted); text-align: left;">Arrange an on-site visit for hardware fault
            resolution</div>
        </div>
      </div>
      <button type="button" class="custom-modal-close-btn" id="btn-close-tech-visit-modal">✕</button>
    </div>

    <!-- Success overlay inside modal dialog -->
    <div class="suc-ov" id="tech-suc-ov"
      style="position: absolute; inset: 0; background: var(--surface); display: none; flex-direction: column; align-items: center; justify-content: center; z-index: 100; padding: 24px;">
      <div style="background: var(--surface); text-align: center; max-width: 440px; width: 100%;">
        <div
          style="width: 56px; height: 56px; border-radius: 50%; background: var(--success-bg); border: 2px solid rgba(26,143,92,.22); display: grid; place-items: center; margin: 0 auto 16px;">
          <svg viewBox="0 0 24 24" fill="none" stroke="var(--success)" stroke-width="3"
            style="width: 24px; height: 24px;">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>
        <div class="custom-modal-title"
          style="font-size: 18px; font-weight: 800; color: var(--text); margin-bottom: 4px;">Visit Scheduled!</div>
        <div id="tech-suc-ref"
          style="font-family: var(--font-h); font-size: 22px; font-weight: 800; color: var(--accent); margin-bottom: 8px;">
          VIS-2026-0001</div>
        <div style="font-size: 13px; color: var(--muted-2); line-height: 1.5; margin-bottom: 20px;">Technician and
          customer have been notified. Live status updates will be logged on the ticket.</div>
        <div
          style="background: var(--surface-2); border: 1px solid var(--border); border-radius: 8px; padding: 12px 14px; margin-bottom: 20px; display: flex; flex-direction: column; gap: 7px; text-align: left;">
          <div style="display: flex; justify-content: space-between; font-size: 13px;"><span
              style="color: var(--muted-2);">Date &amp; Time</span><span style="font-weight: 600; color: var(--text);"
              id="tech-suc-val-dt">-</span></div>
          <div style="display: flex; justify-content: space-between; font-size: 13px;"><span
              style="color: var(--muted-2);">Technician</span><span style="font-weight: 600; color: var(--text);"
              id="tech-suc-val-tech">-</span></div>
          <div style="display: flex; justify-content: space-between; font-size: 13px;"><span
              style="color: var(--muted-2);">Location</span><span style="font-weight: 600; color: var(--text);"
              id="tech-suc-val-loc">-</span></div>
          <div style="display: flex; justify-content: space-between; font-size: 13px;"><span
              style="color: var(--muted-2);">Status</span><span style="font-weight: 600; color: var(--success);"
              id="tech-suc-val-status">Scheduled ✓</span></div>
        </div>
        <div style="display: flex; gap: 10px; justify-content: center;">
          <button class="btn btn-primary" id="btn-tech-suc-track" style="justify-content: center;">Track Visit</button>
          <button class="btn btn-ghost" id="btn-tech-suc-close" style="justify-content: center;">Back to Ticket</button>
        </div>
      </div>
    </div>

    <div class="custom-modal-body" style="padding: 20px; overflow-y: auto; max-height: 60vh;">
      <!-- Existing Technician Visits List Panel -->
      <div id="tech-existing-list-panel" style="display:none; text-align: left;">
        <div style="font-size:13px; font-weight:600; color:var(--text); margin-bottom:12px;">Existing Scheduled
          Technician Visits:</div>
        <div id="tech-existing-list-container"
          style="display:flex; flex-direction:column; gap:10px; margin-bottom:16px;">
          <!-- Populated by JS -->
        </div>
      </div>

      <!-- Stepper indicators -->
      <div id="tech-stepper-header"
        style="display:flex; align-items:center; justify-content:space-between; margin-bottom:24px; padding-bottom:12px; border-bottom:1px solid var(--border);">
        <div class="tech-step-indicator active" data-step="1"
          style="display:flex; align-items:center; gap:6px; font-size:12px; font-weight:700; color:var(--accent);">
          <span class="tech-step-num"
            style="display:inline-flex; align-items:center; justify-content:center; width:20px; height:20px; border-radius:50%; background:var(--accent); color:#fff; font-size:10px;">1</span>
          <span>Remote Attempt</span>
        </div>
        <div style="flex:1; height:1px; background:var(--border); margin:0 8px;"></div>
        <div class="tech-step-indicator" data-step="2"
          style="display:flex; align-items:center; gap:6px; font-size:12px; font-weight:500; color:var(--muted);">
          <span class="tech-step-num"
            style="display:inline-flex; align-items:center; justify-content:center; width:20px; height:20px; border-radius:50%; background:var(--surface-3); color:var(--muted); font-size:10px;">2</span>
          <span>Assign &amp; Location</span>
        </div>
        <div style="flex:1; height:1px; background:var(--border); margin:0 8px;"></div>
        <div class="tech-step-indicator" data-step="3"
          style="display:flex; align-items:center; gap:6px; font-size:12px; font-weight:500; color:var(--muted);">
          <span class="tech-step-num"
            style="display:inline-flex; align-items:center; justify-content:center; width:20px; height:20px; border-radius:50%; background:var(--surface-3); color:var(--muted); font-size:10px;">3</span>
          <span>Schedule Details</span>
        </div>
        <div style="flex:1; height:1px; background:var(--border); margin:0 8px;"></div>
        <div class="tech-step-indicator" data-step="4"
          style="display:flex; align-items:center; gap:6px; font-size:12px; font-weight:500; color:var(--muted);">
          <span class="tech-step-num"
            style="display:inline-flex; align-items:center; justify-content:center; width:20px; height:20px; border-radius:50%; background:var(--surface-3); color:var(--muted); font-size:10px;">4</span>
          <span>Review &amp; Confirm</span>
        </div>
      </div>

      <!-- STEP 1 PANEL -->
      <div class="tech-step-panel" id="tech-step-panel-1">
        <div style="display:flex; flex-direction:column; gap:16px; text-align: left;">


          <div class="fg">
            <label class="flabel">Why remote resolution failed <span style="color:var(--danger);">*</span></label>
            <div id="selected-tech-visit-reason-card" class="selected-model-card"
              onclick="window.openTechVisitReasonModal()">
              <!-- Filled dynamically via JS -->
            </div>
            <span class="ferr" id="tech-err-reason">Please select why remote resolution failed.</span>
          </div>

          <div class="fg">
            <label class="flabel">Diagnostic findings <span class="opt">(optional)</span></label>
            <textarea class="ta" id="tech-f-findings" style="min-height:60px;"
              placeholder="Diagnostic error codes, details about components, etc..."></textarea>
          </div>
        </div>
      </div>

      <!-- STEP 2 PANEL -->
      <div class="tech-step-panel" id="tech-step-panel-2" style="display:none;">
        <div style="display:flex; flex-direction:column; gap:16px; text-align: left;">
          <div class="fg">
            <label class="flabel">Customer contact <span style="color:var(--danger);">*</span></label>
            <div id="selected-tech-visit-contact-card" class="selected-model-card"
              onclick="window.openTechVisitContactModal()">
              <!-- Filled dynamically via JS -->
            </div>
          </div>
          <div class="fg">
            <label class="flabel">Location <span style="color:var(--danger);">*</span></label>
            <div id="selected-tech-visit-location-card" class="selected-model-card"
              onclick="window.openTechVisitLocationModal()">
              <!-- Filled dynamically via JS -->
            </div>
          </div>
          <div class="fg">
            <label class="flabel">Assign Technician <span style="color:var(--danger);">*</span></label>
            <div id="selected-tech-visit-assignee-card" class="selected-model-card"
              onclick="window.openTechVisitAssigneeModal()">
              <!-- Filled dynamically via JS -->
            </div>
          </div>
        </div>
      </div>

      <!-- STEP 3 PANEL -->
      <div class="tech-step-panel" id="tech-step-panel-3" style="display:none;">
        <div style="display:flex; flex-direction:column; gap:16px; text-align: left;">
          <div class="fg">
            <label class="flabel">Visit type <span style="color:var(--danger);">*</span></label>
            <div id="selected-tech-visit-type-card" class="selected-model-card"
              onclick="window.openTechVisitTypeModal()">
              <!-- Filled dynamically via JS -->
            </div>
          </div>
          <div class="fg">
            <label class="flabel">Status <span style="color:var(--danger);">*</span></label>
            <div id="selected-tech-visit-status-card" class="selected-model-card"
              onclick="window.openTechVisitStatusModal()">
              <!-- Filled dynamically via JS -->
            </div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px;">
            <div class="fg">
              <label class="flabel">Visit date <span style="color:var(--danger);">*</span></label>
              <input class="fi" type="date" id="tech-f-visitdate" />
            </div>
            <div class="fg">
              <label class="flabel">Visit priority <span style="color:var(--danger);">*</span></label>
              <div id="selected-tech-visit-priority-card" class="selected-model-card"
                onclick="window.openTechVisitPriorityModal()">
                <!-- Filled dynamically via JS -->
              </div>
            </div>
          </div>
          <div class="fg">
            <label class="flabel">Time slot <span style="color:var(--danger);">*</span></label>
            <div id="selected-tech-visit-slot-card" class="selected-model-card"
              onclick="window.openTechVisitSlotModal()">
              <!-- Filled dynamically via JS -->
            </div>
          </div>
          <div class="fg">
            <label class="flabel">Estimated duration</label>
            <div id="selected-tech-visit-estduration-card" class="selected-model-card"
              onclick="window.openTechVisitEstDurationModal()">
              <!-- Filled dynamically via JS -->
            </div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-top:8px;">
            <div class="fg">
              <label class="flabel">On-site contact <span class="opt"
                  style="font-size:11px; color:var(--muted); font-weight:normal;">(if different)</span></label>
              <input class="fi" type="text" id="tech-f-onsite-contact"
                placeholder="Name of person receiving technician" />
            </div>
            <div class="fg">
              <label class="flabel">Availability notes</label>
              <input class="fi" type="text" id="tech-f-avail-notes" value="" />
            </div>
          </div>
        </div>
      </div>

      <!-- STEP 4 PANEL -->
      <div class="tech-step-panel" id="tech-step-panel-4" style="display:none;">
        <div style="display:flex; flex-direction:column; gap:16px; text-align: left;">
          <div class="rv-grid">
            <div class="rv-card">
              <div class="rv-lbl">Visit Type</div>
              <div class="rv-val" id="tech-rv-type">-</div>
            </div>
            <div class="rv-card">
              <div class="rv-lbl">Status</div>
              <div class="rv-val" id="tech-rv-status">-</div>
            </div>
            <div class="rv-card">
              <div class="rv-lbl">Date &amp; Time</div>
              <div class="rv-val" id="tech-rv-dt">-</div>
            </div>
            <div class="rv-card">
              <div class="rv-lbl">Duration</div>
              <div class="rv-val" id="tech-rv-duration">-</div>
            </div>
            <div class="rv-card">
              <div class="rv-lbl">Technician</div>
              <div class="rv-val" id="tech-rv-tech">-</div>
            </div>
            <div class="rv-card">
              <div class="rv-lbl">Priority</div>
              <div class="rv-val" id="tech-rv-prio">-</div>
            </div>
            <div class="rv-card">
              <div class="rv-lbl">Location</div>
              <div class="rv-val" id="tech-rv-loc">-</div>
            </div>
            <div class="rv-card" style="grid-column: span 2;">
              <div class="rv-lbl">Customer contact</div>
              <div class="rv-val" id="tech-rv-contact">-</div>
              <div class="rv-sub" id="tech-rv-contact-sub">-</div>
            </div>
          </div>
          <div class="rv-full">
            <div class="rv-fl">Why Remote Failed</div>
            <div class="rv-fv" id="tech-rv-reason">-</div>
          </div>
        </div>
      </div>
    </div>

    <div class="custom-modal-footer"
      style="padding-top:12px; border-top:1px solid var(--border); display:flex; gap:10px; justify-content:space-between;">
      <button type="button" class="btn btn-ghost" id="btn-tech-back"
        style="display:none; justify-content:center;">Back</button>
      <div style="display:flex; gap:10px; margin-left:auto;">
        <button type="button" class="btn btn-ghost" id="btn-cancel-tech-visit-modal"
          style="justify-content:center;">Cancel</button>
        <button type="button" class="btn btn-primary" id="btn-tech-new-trigger"
          style="display:none; justify-content:center; align-items:center; gap:6px;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="width:14px;height:14px;">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          Schedule Visit
        </button>
        <button type="button" class="btn btn-primary" id="btn-tech-next" style="justify-content:center;">Next</button>
        <button type="button" class="btn btn-primary" id="btn-save-tech-visit"
          style="display:none; justify-content:center;">Confirm &amp; Schedule Visit</button>
      </div>
    </div>
  </div>
</div>

<!-- Technician Visit Reason Picker Modal -->
<div id="tech-visit-reason-picker-modal" class="custom-modal-overlay" style="display:none; z-index: 10100 !important;">
  <div class="custom-modal-dialog">
    <div class="custom-modal-header">
      <div style="display:flex; align-items:center; gap:8px;">
        <div
          style="width:32px; height:32px; border-radius:50%; background:var(--danger-soft, #fef2f2); color:var(--danger, #ef4444); display:flex; align-items:center; justify-content:center;">
          ⚠️
        </div>
        <div>
          <div class="custom-modal-title"
            style="font-family:var(--font-h); font-size:16px; font-weight:700; color:var(--text); line-height:1.2; text-align: left;">
            Select Reason for Remote Failure</div>
          <div style="font-size:12px; color:var(--muted); text-align: left;">Choose why remote resolution did not work
          </div>
        </div>
      </div>
      <button type="button" class="custom-modal-close-btn" onclick="window.closeTechVisitReasonModal()">✕</button>
    </div>
    <div class="custom-modal-body">
      <div class="vtype-grid" id="tech-visit-reason-picker-grid"
        style="display: grid; gap: 12px; max-height: 400px; overflow-y: auto; padding: 4px;">
        <!-- Filled dynamically via JS -->
      </div>
    </div>
    <div class="custom-modal-footer"
      style="padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:center;">
      <button type="button" class="btn btn-ghost" onclick="window.closeTechVisitReasonModal()"
        style="width:100%; justify-content:center;">Cancel</button>
    </div>
  </div>
</div>

<!-- Technician Visit Type Picker Modal -->
<div id="tech-visit-type-picker-modal" class="custom-modal-overlay" style="display:none; z-index: 10100 !important;">
  <div class="custom-modal-dialog">
    <div class="custom-modal-header">
      <div style="display:flex; align-items:center; gap:8px;">
        <div
          style="width:32px; height:32px; border-radius:50%; background:var(--accent-soft); color:var(--accent); display:flex; align-items:center; justify-content:center;">
          🔧
        </div>
        <div>
          <div class="custom-modal-title"
            style="font-family:var(--font-h); font-size:16px; font-weight:700; color:var(--text); line-height:1.2; text-align: left;">
            Select Visit Type</div>
          <div style="font-size:12px; color:var(--muted); text-align: left;">Choose the purpose of the on-site visit
          </div>
        </div>
      </div>
      <button type="button" class="custom-modal-close-btn" onclick="window.closeTechVisitTypeModal()">✕</button>
    </div>
    <div class="custom-modal-body">
      <div class="vtype-grid" id="tech-visit-type-picker-grid"
        style="display: grid; gap: 12px; max-height: 400px; overflow-y: auto; padding: 4px;">
        <!-- Filled dynamically via JS -->
      </div>
    </div>
    <div class="custom-modal-footer"
      style="padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:center;">
      <button type="button" class="btn btn-ghost" onclick="window.closeTechVisitTypeModal()"
        style="width:100%; justify-content:center;">Cancel</button>
    </div>
  </div>
</div>

<!-- Technician Visit Status Picker Modal -->
<div id="tech-visit-status-picker-modal" class="custom-modal-overlay" style="display:none; z-index: 10100 !important;">
  <div class="custom-modal-dialog">
    <div class="custom-modal-header">
      <div style="display:flex; align-items:center; gap:8px;">
        <div
          style="width:32px; height:32px; border-radius:50%; background:var(--accent-soft); color:var(--accent); display:flex; align-items:center; justify-content:center;">
          📊
        </div>
        <div>
          <div class="custom-modal-title"
            style="font-family:var(--font-h); font-size:16px; font-weight:700; color:var(--text); line-height:1.2; text-align: left;">
            Select Visit Status</div>
          <div style="font-size:12px; color:var(--muted); text-align: left;">Choose the current status of this visit
          </div>
        </div>
      </div>
      <button type="button" class="custom-modal-close-btn" onclick="window.closeTechVisitStatusModal()">✕</button>
    </div>
    <div class="custom-modal-body">
      <div class="vtype-grid" id="tech-visit-status-picker-grid"
        style="display: grid; gap: 12px; max-height: 400px; overflow-y: auto; padding: 4px;">
        <!-- Filled dynamically via JS -->
      </div>
    </div>
    <div class="custom-modal-footer"
      style="padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:center;">
      <button type="button" class="btn btn-ghost" onclick="window.closeTechVisitStatusModal()"
        style="width:100%; justify-content:center;">Cancel</button>
    </div>
  </div>
</div>

<!-- Technician Visit Slot Picker Modal -->
<div id="tech-visit-slot-picker-modal" class="custom-modal-overlay" style="display:none; z-index: 10100 !important;">
  <div class="custom-modal-dialog">
    <div class="custom-modal-header">
      <div style="display:flex; align-items:center; gap:8px;">
        <div
          style="width:32px; height:32px; border-radius:50%; background:var(--accent-soft); color:var(--accent); display:flex; align-items:center; justify-content:center;">
          🕒
        </div>
        <div>
          <div class="custom-modal-title"
            style="font-family:var(--font-h); font-size:16px; font-weight:700; color:var(--text); line-height:1.2; text-align: left;">
            Select Time Slot</div>
          <div style="font-size:12px; color:var(--muted); text-align: left;">Choose an available slot for the technician
          </div>
        </div>
      </div>
      <button type="button" class="custom-modal-close-btn" onclick="window.closeTechVisitSlotModal()">✕</button>
    </div>
    <div class="custom-modal-body">
      <div class="slot-grid" id="tech-visit-slot-picker-grid"
        style="display: grid; gap: 12px; max-height: 300px; overflow-y: auto; padding: 4px; margin-bottom: 12px;">
        <!-- Filled dynamically via JS -->
      </div>
      <div
        style="padding: 12px; border: 1px dashed var(--border); border-radius: 12px; background: var(--surface-2); display: flex; flex-direction: column; gap: 8px;">
        <div style="font-size: 12px; font-weight: 600; color: var(--text); text-align: left;">Or enter custom time slot:
        </div>
        <div style="display: flex; gap: 8px;">
          <input type="text" id="tech-f-slot-custom-inp" class="fi" placeholder="e.g. 5:30 PM, Morning, etc."
            style="flex: 1;" />
          <button type="button" class="btn btn-accent" onclick="window.saveCustomTechVisitSlot()"
            style="padding: 0 16px;">Apply</button>
        </div>
      </div>
    </div>
    <div class="custom-modal-footer"
      style="padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:center;">
      <button type="button" class="btn btn-ghost" onclick="window.closeTechVisitSlotModal()"
        style="width:100%; justify-content:center;">Cancel</button>
    </div>
  </div>
</div>

<!-- Technician Assignee Picker Modal -->
<div id="tech-visit-assignee-picker-modal" class="custom-modal-overlay"
  style="display:none; z-index: 10100 !important;">
  <div class="custom-modal-dialog">
    <div class="custom-modal-header">
      <div style="display:flex; align-items:center; gap:8px;">
        <div
          style="width:32px; height:32px; border-radius:50%; background:var(--accent-soft); color:var(--accent); display:flex; align-items:center; justify-content:center;">
          👤
        </div>
        <div>
          <div class="custom-modal-title"
            style="font-family:var(--font-h); font-size:16px; font-weight:700; color:var(--text); line-height:1.2; text-align: left;">
            Assign Technician</div>
          <div style="font-size:12px; color:var(--muted); text-align: left;">Select a technician to complete the on-site
            visit</div>
        </div>
      </div>
      <button type="button" class="custom-modal-close-btn" onclick="window.closeTechVisitAssigneeModal()">✕</button>
    </div>
    <div class="custom-modal-body">
      <div style="padding: 0 4px 12px 4px;">
        <input class="fi" type="text" id="tech-visit-assignee-search"
          placeholder="Search technician by name or designation..." style="width: 100%;" />
      </div>
      <div class="tech-grid" id="tech-visit-assignee-picker-grid"
        style="display: grid; gap: 12px; max-height: 350px; overflow-y: auto; padding: 4px;">
        <!-- Filled dynamically via JS -->
      </div>
    </div>
    <div class="custom-modal-footer"
      style="padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:center;">
      <button type="button" class="btn btn-ghost" onclick="window.closeTechVisitAssigneeModal()"
        style="width:100%; justify-content:center;">Cancel</button>
    </div>
  </div>
</div>

<!-- Technician Visit Priority Picker Modal -->
<div id="tech-visit-priority-picker-modal" class="custom-modal-overlay"
  style="display:none; z-index: 10100 !important;">
  <div class="custom-modal-dialog">
    <div class="custom-modal-header">
      <div style="display:flex; align-items:center; gap:8px;">
        <div
          style="width:32px; height:32px; border-radius:50%; background:var(--accent-soft); color:var(--accent); display:flex; align-items:center; justify-content:center;">
          ⚠️
        </div>
        <div>
          <div class="custom-modal-title"
            style="font-family:var(--font-h); font-size:16px; font-weight:700; color:var(--text); line-height:1.2; text-align: left;">
            Select Visit Priority</div>
          <div style="font-size:12px; color:var(--muted); text-align: left;">Choose urgency level for the visit</div>
        </div>
      </div>
      <button type="button" class="custom-modal-close-btn" onclick="window.closeTechVisitPriorityModal()">✕</button>
    </div>
    <div class="custom-modal-body">
      <div class="prio-row" id="tech-visit-priority-picker-grid"
        style="display: grid; gap: 12px; max-height: 400px; overflow-y: auto; padding: 4px;">
        <!-- Filled dynamically via JS -->
      </div>
    </div>
    <div class="custom-modal-footer"
      style="padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:center;">
      <button type="button" class="btn btn-ghost" onclick="window.closeTechVisitPriorityModal()"
        style="width:100%; justify-content:center;">Cancel</button>
    </div>
  </div>
</div>

<!-- Technician Visit Location Picker Modal -->
<div id="tech-visit-location-picker-modal" class="custom-modal-overlay"
  style="display:none; z-index: 10100 !important;">
  <div class="custom-modal-dialog">
    <div class="custom-modal-header">
      <div style="display:flex; align-items:center; gap:8px;">
        <div
          style="width:32px; height:32px; border-radius:50%; background:var(--accent-soft); color:var(--accent); display:flex; align-items:center; justify-content:center;">
          📍
        </div>
        <div>
          <div class="custom-modal-title"
            style="font-family:var(--font-h); font-size:16px; font-weight:700; color:var(--text); line-height:1.2; text-align: left;">
            Select Visit Location</div>
          <div style="font-size:12px; color:var(--muted); text-align: left;">Choose customer linked address for the
            visit</div>
        </div>
      </div>
      <button type="button" class="custom-modal-close-btn" onclick="window.closeTechVisitLocationModal()">✕</button>
    </div>
    <div class="custom-modal-body">
      <div class="tech-grid" id="tech-visit-location-picker-grid"
        style="display: grid; gap: 12px; max-height: 400px; overflow-y: auto; padding: 4px;">
        <!-- Filled dynamically via JS -->
      </div>
    </div>
    <div class="custom-modal-footer"
      style="padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:center;">
      <button type="button" class="btn btn-ghost" onclick="window.closeTechVisitLocationModal()"
        style="width:100%; justify-content:center;">Cancel</button>
    </div>
  </div>
</div>

<!-- Technician Visit Contact Picker Modal -->
<div id="tech-visit-contact-picker-modal" class="custom-modal-overlay" style="display:none; z-index: 10100 !important;">
  <div class="custom-modal-dialog">
    <div class="custom-modal-header">
      <div style="display:flex; align-items:center; gap:8px;">
        <div
          style="width:32px; height:32px; border-radius:50%; background:var(--accent-soft); color:var(--accent); display:flex; align-items:center; justify-content:center;">
          📞
        </div>
        <div>
          <div class="custom-modal-title"
            style="font-family:var(--font-h); font-size:16px; font-weight:700; color:var(--text); line-height:1.2; text-align: left;">
            Select Customer Contact</div>
          <div style="font-size:12px; color:var(--muted); text-align: left;">Choose contact person for the technician
            visit</div>
        </div>
      </div>
      <button type="button" class="custom-modal-close-btn" onclick="window.closeTechVisitContactModal()">✕</button>
    </div>
    <div class="custom-modal-body">
      <div class="tech-grid" id="tech-visit-contact-picker-grid"
        style="display: grid; gap: 12px; max-height: 400px; overflow-y: auto; padding: 4px;">
        <!-- Filled dynamically via JS -->
      </div>
    </div>
    <div class="custom-modal-footer"
      style="padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:center;">
      <button type="button" class="btn btn-ghost" onclick="window.closeTechVisitContactModal()"
        style="width:100%; justify-content:center;">Cancel</button>
    </div>
  </div>
</div>



<!-- Technician Visit Estimated Duration Picker Modal -->
<div id="tech-visit-estduration-picker-modal" class="custom-modal-overlay"
  style="display:none; z-index: 10100 !important;">
  <div class="custom-modal-dialog">
    <div class="custom-modal-header">
      <div style="display:flex; align-items:center; gap:8px;">
        <div
          style="width:32px; height:32px; border-radius:50%; background:var(--accent-soft); color:var(--accent); display:flex; align-items:center; justify-content:center;">
          ⏳
        </div>
        <div>
          <div class="custom-modal-title"
            style="font-family:var(--font-h); font-size:16px; font-weight:700; color:var(--text); line-height:1.2; text-align: left;">
            Select Estimated Duration</div>
          <div style="font-size:12px; color:var(--muted); text-align: left;">Select expected length of on-site visit
          </div>
        </div>
      </div>
      <button type="button" class="custom-modal-close-btn" onclick="window.closeTechVisitEstDurationModal()">✕</button>
    </div>
    <div class="custom-modal-body">
      <div class="vtype-grid" id="tech-visit-estduration-picker-grid"
        style="display: grid; gap: 12px; max-height: 300px; overflow-y: auto; padding: 4px; margin-bottom: 12px;">
        <!-- Filled dynamically via JS -->
      </div>
      <div
        style="padding: 12px; border: 1px dashed var(--border); border-radius: 12px; background: var(--surface-2); display: flex; flex-direction: column; gap: 8px;">
        <div style="font-size: 12px; font-weight: 600; color: var(--text); text-align: left;">Or enter custom duration:
        </div>
        <div style="display: flex; gap: 8px;">
          <input type="text" id="tech-f-estduration-custom-inp" class="fi" placeholder="e.g. 3 hours, 2 days, etc."
            style="flex: 1;" />
          <button type="button" class="btn btn-accent" onclick="window.saveCustomTechVisitEstDuration()"
            style="padding: 0 16px;">Apply</button>
        </div>
      </div>
    </div>
    <div class="custom-modal-footer"
      style="padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:center;">
      <button type="button" class="btn btn-ghost" onclick="window.closeTechVisitEstDurationModal()"
        style="width:100%; justify-content:center;">Cancel</button>
    </div>
  </div>
</div>

<!-- Escalation Vendor Brand Picker Modal -->
<div id="escalate-vendor-brand-modal" class="custom-modal-overlay" style="display:none; z-index: 10100 !important;">
  <div class="custom-modal-dialog">
    <div class="custom-modal-header">
      <div style="display:flex; align-items:center; gap:8px;">
        <div
          style="width:32px; height:32px; border-radius:50%; background:var(--accent-soft); color:var(--accent); display:flex; align-items:center; justify-content:center;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px;height:16px;">
            <path
              d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          </svg>
        </div>
        <div>
          <div class="custom-modal-title"
            style="font-family:var(--font-h); font-size:16px; font-weight:700; color:var(--text); line-height:1.2; text-align: left;">
            Select Vendor / OEM</div>
          <div style="font-size:12px; color:var(--muted); text-align: left;">Choose an OEM / Vendor brand</div>
        </div>
      </div>
      <button type="button" class="custom-modal-close-btn" id="btn-close-escalate-vendor-brand-modal">✕</button>
    </div>

    <div class="custom-modal-body">
      <div class="modal-search-wrapper" style="margin-bottom: 14px; position: relative;">
        <input type="text" id="escalate-vendor-search" class="form-input"
          placeholder="Search OEM / Vendor brand name..."
          style="padding-left: 36px; height: 38px; font-size: 13px; border-radius: 8px;"
          oninput="window.filterEscalateVendorBrands(this.value)">
        <svg style="position: absolute; left: 12px; top: 11px; width: 15px; height: 15px; color: var(--muted);"
          viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
      </div>
      <div id="escalate-vendor-picker-container" style="max-height: 300px; overflow-y: auto;">
        <!-- Populated dynamically via JS -->
      </div>
    </div>

    <div class="custom-modal-footer"
      style="padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:center;">
      <button type="button" class="btn btn-ghost" id="btn-cancel-escalate-vendor-brand-modal"
        style="width:100%; justify-content:center;">Cancel</button>
    </div>
  </div>
</div>

<!-- Escalation Vendor Partner Picker Modal -->
<div id="escalate-vendor-partner-modal" class="custom-modal-overlay" style="display:none; z-index: 10100 !important;">
  <div class="custom-modal-dialog">
    <div class="custom-modal-header">
      <div style="display:flex; align-items:center; gap:8px;">
        <div
          style="width:32px; height:32px; border-radius:50%; background:var(--accent-soft); color:var(--accent); display:flex; align-items:center; justify-content:center;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px;height:16px;">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        </div>
        <div>
          <div class="custom-modal-title"
            style="font-family:var(--font-h); font-size:16px; font-weight:700; color:var(--text); line-height:1.2; text-align: left;">
            Select Vendor Partner</div>
          <div style="font-size:12px; color:var(--muted); text-align: left;">Choose a supplier partner</div>
        </div>
      </div>
      <button type="button" class="custom-modal-close-btn" id="btn-close-escalate-vendor-partner-modal">✕</button>
    </div>

    <div class="custom-modal-body">
      <div class="modal-search-wrapper" style="margin-bottom: 14px; position: relative;">
        <input type="text" id="escalate-vendor-partner-search-input" class="form-input"
          placeholder="Search Supplier / Partner name..."
          style="padding-left: 36px; height: 38px; font-size: 13px; border-radius: 8px;"
          oninput="window.filterEscalateVendorPartners(this.value)">
        <svg style="position: absolute; left: 12px; top: 11px; width: 15px; height: 15px; color: var(--muted);"
          viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
      </div>
      <div id="escalate-vendor-partner-picker-container" style="max-height: 300px; overflow-y: auto;">
        <!-- Populated dynamically via JS -->
      </div>
    </div>

    <div class="custom-modal-footer"
      style="padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:center;">
      <button type="button" class="btn btn-ghost" id="btn-cancel-escalate-vendor-partner-modal"
        style="width:100%; justify-content:center;">Cancel</button>
    </div>
  </div>
</div>

<!-- Escalation Type Picker Modal -->
<div id="esc-type-picker-modal" class="custom-modal-overlay" style="display:none; z-index: 10100 !important;">
  <div class="custom-modal-dialog">
    <div class="custom-modal-header">
      <div style="display:flex; align-items:center; gap:8px;">
        <div
          style="width:32px; height:32px; border-radius:50%; background:var(--accent-soft); color:var(--accent); display:flex; align-items:center; justify-content:center;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px;height:16px;">
            <path
              d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z" />
          </svg>
        </div>
        <div>
          <div class="custom-modal-title"
            style="font-family:var(--font-h); font-size:16px; font-weight:700; color:var(--text); line-height:1.2; text-align: left;">
            Select Escalation Type</div>
          <div style="font-size:12px; color:var(--muted); text-align: left;">Choose the escalation category
            type</div>
        </div>
      </div>
      <button type="button" class="custom-modal-close-btn" id="btn-close-esc-type-modal">✕</button>
    </div>
    <div class="custom-modal-body">
      <div class="query-picker-layout" id="esc-type-picker-container">
        <!-- Populated dynamically via JS -->
      </div>
    </div>
    <div class="custom-modal-footer"
      style="padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:center;">
      <button type="button" class="btn btn-ghost" id="btn-cancel-esc-type-modal"
        style="width:100%; justify-content:center;">Cancel</button>
    </div>
  </div>
</div>

<!-- Escalation Status Picker Modal -->
<div id="esc-status-picker-modal" class="custom-modal-overlay" style="display:none; z-index: 10100 !important;">
  <div class="custom-modal-dialog">
    <div class="custom-modal-header">
      <div style="display:flex; align-items:center; gap:8px;">
        <div
          style="width:32px; height:32px; border-radius:50%; background:var(--warn-bg); color:var(--warn); display:flex; align-items:center; justify-content:center;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px;height:16px;">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        </div>
        <div>
          <div class="custom-modal-title"
            style="font-family:var(--font-h); font-size:16px; font-weight:700; color:var(--text); line-height:1.2; text-align: left;">
            Select Escalation Status</div>
          <div style="font-size:12px; color:var(--muted); text-align: left;">Choose the current vendor
            tracking status</div>
        </div>
      </div>
      <button type="button" class="custom-modal-close-btn" id="btn-close-esc-status-modal">✕</button>
    </div>
    <div class="custom-modal-body">
      <div class="query-picker-layout" id="esc-status-picker-container">
        <!-- Populated dynamically via JS -->
      </div>
    </div>
    <div class="custom-modal-footer"
      style="padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:center;">
      <button type="button" class="btn btn-ghost" id="btn-cancel-esc-status-modal"
        style="width:100%; justify-content:center;">Cancel</button>
    </div>
  </div>
</div>

<!-- Visit Slot Picker Modal -->
<div id="esc-vslot-picker-modal" class="custom-modal-overlay" style="display:none; z-index: 10100 !important;">
  <div class="custom-modal-dialog" style="max-width: 580px; width: 90%;">
    <div class="custom-modal-header">
      <div style="display:flex; align-items:center; gap:8px;">
        <div
          style="width:32px; height:32px; border-radius:50%; background:var(--purple-bg); color:var(--purple); display:flex; align-items:center; justify-content:center;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px;height:16px;">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
        </div>
        <div>
          <div class="custom-modal-title"
            style="font-family:var(--font-h); font-size:16px; font-weight:700; color:var(--text); line-height:1.2; text-align: left;">
            Select Visit Slot</div>
          <div style="font-size:12px; color:var(--muted); text-align: left;">Choose the preferred engineer
            dispatch slot</div>
        </div>
      </div>
      <button type="button" class="custom-modal-close-btn" id="btn-close-esc-vslot-modal">✕</button>
    </div>
    <div class="custom-modal-body">
      <div class="query-picker-layout" id="esc-vslot-picker-container">
        <!-- Populated dynamically via JS -->
      </div>
    </div>
    <div class="custom-modal-footer"
      style="padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:center;">
      <button type="button" class="btn btn-ghost" id="btn-cancel-esc-vslot-modal"
        style="width:100%; justify-content:center;">Cancel</button>
    </div>
  </div>
</div>



<!-- Resolution Checklist Modals -->
<!-- SELECT CHECKLIST MODAL -->
<div class="mo" id="mo-select-checklist">
  <div class="mo-box">
    <div class="mo-head">
      <div style="display:flex; flex-direction:column; align-items:flex-start;">
        <div class="mo-title">Select Required Checklist Items</div>
        <div class="mo-sub">Select the checklist items required to resolve this ticket</div>
      </div>
      <button class="mo-close" id="btn-close-mo-select-checklist" type="button"><svg viewBox="0 0 24 24" fill="none"
          stroke="currentColor" stroke-width="2">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg></button>
    </div>
    <div class="mo-body" style="max-height: 400px; overflow-y: auto; padding: 18px 22px;">
      <!-- Search Box -->
      <div style="margin-bottom: 16px; position: relative;">
        <input type="text" id="chk-select-search" placeholder="Search checklist items..."
          style="width: 100%; padding: 8px 12px 8px 32px; border: 1.5px solid var(--border); border-radius: 6px; font-size: 13px; font-family: var(--fb); outline: none; transition: border-color 0.15s, box-shadow 0.15s; background: var(--surface);" />
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          style="position: absolute; left: 10px; top: 50%; transform: translateY(-50%); width: 14px; height: 14px; color: var(--muted); pointer-events: none;">
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
      </div>
      <!-- Tiles Container -->
      <div id="checklist-tiles-container" class="checklist-tiles-container">
        <!-- Dynamic checklist tiles populated via JS -->
      </div>
    </div>
    <div class="mo-foot">
      <button class="mbtn mbtn-ghost" id="btn-cancel-mo-select-checklist" type="button">Cancel</button>
      <button class="mbtn mbtn-ok" id="btn-confirm-mo-select-checklist" type="button">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="20 6 9 17 4 12" />
        </svg>
        Save Selection
      </button>
    </div>
  </div>
</div>

<!-- TRANSFORM MODAL (action logging) -->
<div class="mo" id="mo-transform">
  <div class="mo-box">
    <div class="mo-head">
      <div style="display:flex; flex-direction:column; align-items:flex-start;">
        <div class="mo-title">Log Action Performed</div>
        <div class="mo-sub">Log the action performed to complete this checkpoint</div>
      </div>
      <button class="mo-close" id="btn-close-mo-transform" type="button"><svg viewBox="0 0 24 24" fill="none"
          stroke="currentColor" stroke-width="2">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg></button>
    </div>
    <div class="mo-body">
      <div class="mo-ref">
        <div class="mo-ref-l">Checkpoint</div>
        <div class="mo-ref-v" id="tm-name">—</div>
      </div>
      <div class="fg">
        <label class="fl">Action Performed <span class="req">*</span></label>
        <textarea class="fi" id="tm-action" rows="3"
          placeholder="e.g. Ran Dell SupportAssist — battery cell 3 confirmed failed"
          style="resize: vertical;"></textarea>
      </div>
    </div>
    <div class="mo-foot">
      <button class="mbtn mbtn-ghost" id="btn-cancel-mo-transform" type="button">Cancel</button>
      <button class="mbtn mbtn-ghost" id="btn-draft-mo-transform" type="button"
        style="margin-left:auto; margin-right:8px; border-color:var(--warn); color:var(--warn);">Save Draft</button>
      <button class="mbtn mbtn-ok" id="btn-confirm-mo-transform" type="button">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="20 6 9 17 4 12" />
        </svg>
        Mark Complete
      </button>
    </div>
  </div>
</div>

<!-- NOT REQUIRED MODAL -->
<div class="mo" id="mo-nr">
  <div class="mo-box">
    <div class="mo-head">
      <div style="display:flex; flex-direction:column; align-items:flex-start;">
        <div class="mo-title">Mark as Not Required</div>
        <div class="mo-sub">This checkpoint will be skipped and marked N/A</div>
      </div>
      <button class="mo-close" id="btn-close-mo-nr" type="button"><svg viewBox="0 0 24 24" fill="none"
          stroke="currentColor" stroke-width="2">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg></button>
    </div>
    <div class="mo-body">
      <div class="mo-ref">
        <div class="mo-ref-l">Checkpoint</div>
        <div class="mo-ref-v" id="nr-name">—</div>
      </div>
      <div class="fg">
        <label class="fl">Reason</label>
        <div class="nr-grid">
          <div class="nr-opt">Not applicable to this ticket</div>
          <div class="nr-opt">Already completed externally</div>
          <div class="nr-opt">Covered by another checkpoint</div>
          <div class="nr-opt">Customer waived requirement</div>
          <div class="nr-opt">Out of scope for this issue</div>
          <div class="nr-opt">Other</div>
        </div>
      </div>
    </div>
    <div class="mo-foot">
      <button class="mbtn mbtn-ghost" id="btn-cancel-mo-nr" type="button">Cancel</button>
      <button class="mbtn mbtn-nr" id="btn-confirm-mo-nr" type="button">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
        Mark Not Required
      </button>
    </div>
  </div>
</div>

<!-- TRANSFER MODAL -->
<div class="mo" id="mo-transfer">
  <div class="mo-box">
    <div class="mo-head">
      <div style="display:flex; flex-direction:column; align-items:flex-start;">
        <div class="mo-title" id="trf-title">Transfer Checkpoint</div>
        <div class="mo-sub" id="trf-sub">Select the support level and reason to transfer</div>
      </div>
      <button class="mo-close" id="btn-close-mo-transfer" type="button"><svg viewBox="0 0 24 24" fill="none"
          stroke="currentColor" stroke-width="2">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg></button>
    </div>
    <div class="mo-body">
      <div class="trf-opts" id="trf-opts" style="margin-bottom: 16px;">
        <!-- filled by JS -->
      </div>
      <div class="form-group" style="display:flex; flex-direction:column; gap:6px;">
        <label style="font-size:11px; font-weight:700; color:var(--text); text-transform:uppercase;">Reason for
          Transfer</label>
        <textarea id="trf-reason" class="form-control" rows="3"
          placeholder="Enter description/reason for transferring task to another level..."
          style="font-size:12.5px; border-radius:var(--r); resize:none; padding:8px; border:1px solid var(--border); background:var(--surface); color:var(--text); outline:none; font-family:inherit;"></textarea>
      </div>
    </div>
    <div class="mo-foot">
      <button class="mbtn mbtn-ghost" id="btn-cancel-mo-transfer" type="button">Cancel</button>
      <button class="mbtn mbtn-transfer" id="btn-confirm-mo-transfer" type="button">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <line x1="5" y1="12" x2="19" y2="12" />
          <polyline points="12 5 19 12 12 19" />
        </svg>
        Confirm Transfer
      </button>
    </div>
  </div>
</div>

<!-- Toast -->
<div class="toast hidden" id="toast">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="color:#22c55e;">
    <polyline points="20 6 9 17 4 12" />
  </svg>
  <span id="toast-msg">Done!</span>
</div>

</div><!-- /page-detail -->

<!-- PAGE 4 — NEW TICKET -->
<div id="page-new" class="tl-page agent-shell">
  <div class="agent-main">
    <div class="agent-topbar">
      <div class="topbar-breadcrumb">
        <a data-go-dashboard="1">Ticket</a>
        <span class="sep">›</span>
        <span class="cur">New Ticket</span>
      </div>
      <div class="topbar-right">
        <button class="btn btn-ghost btn-sm" data-go-dashboard="1">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          Back to Queue
        </button>
      </div>
    </div>

    <div class="agent-content" style="padding: 0; display: flex; flex-direction: column;">

      <!-- TOP STEPPER -->
      <div class="step-header">
        <div class="step-track" id="steps-list">
          <div class="si active" data-step="1">
            <div class="si-circle"><span class="num">1</span><svg class="chk" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" stroke-width="3">
                <polyline points="20 6 9 17 4 12" />
              </svg></div>
            <div class="si-label">Ticket Type</div>
            <div class="si-sub">Select External or Internal</div>
          </div>
          <div class="si" data-step="2">
            <div class="si-circle"><span class="num">2</span><svg class="chk" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" stroke-width="3">
                <polyline points="20 6 9 17 4 12" />
              </svg></div>
            <div class="si-label" id="step-2-label">Basic &amp; Customer</div>
            <div class="si-sub" id="step-2-sub">Subject &amp; Customer Info</div>
          </div>
          <div class="si" data-step="3">
            <div class="si-circle"><span class="num">3</span><svg class="chk" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" stroke-width="3">
                <polyline points="20 6 9 17 4 12" />
              </svg></div>
            <div class="si-label" id="step-3-label">Classification</div>
            <div class="si-sub" id="step-3-sub">Dept, Category &amp; Desc</div>
          </div>
          <div class="si" data-step="4">
            <div class="si-circle"><span class="num">4</span><svg class="chk" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" stroke-width="3">
                <polyline points="20 6 9 17 4 12" />
              </svg></div>
            <div class="si-label" id="step-4-label">OEM &amp; Attachments</div>
            <div class="si-sub" id="step-4-sub">Vendor &amp; Files</div>
          </div>
          <div class="si" data-step="5">
            <div class="si-circle"><span class="num">5</span><svg class="chk" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" stroke-width="3">
                <polyline points="20 6 9 17 4 12" />
              </svg></div>
            <div class="si-label">Review &amp; Submit</div>
            <div class="si-sub">Confirm and Create</div>
          </div>
        </div>
        <div class="progress-bar-wrap hidden">
          <div class="sp-fill" id="sp-fill" style="width:20%;"></div>
        </div>
      </div>

      <div class="wiz-layout">
        <!-- FORM AREA -->
        <div class="form-area">

          <!-- STEP 1: Ticket Type Selection -->
          <div class="step-panel active" id="p1">
            <div class="sph-title">Select Ticket Type</div>
            <div class="sph-desc" style="margin-bottom: 20px;">
              Choose whether this ticket is for an External Customer or an Internal Team operation.
            </div>

            <div class="tt-selection-grid"
              style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px;">
              <!-- External Ticket Card -->
              <div class="tt-card" id="tt-card-external" data-tt-type="External"
                style="border: 1px solid var(--cust-line-soft, #e5e7eb); background: #ffffff; border-radius: 12px; padding: 20px; cursor: pointer; transition: all 0.2s ease; position: relative;">
                <div class="tt-card-check"
                  style="position: absolute; top: 12px; right: 12px; width: 22px; height: 22px; border-radius: 50%; background: transparent; border: 2px solid #d1d5db; color: transparent; display: flex; align-items: center; justify-content: center;">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"
                    style="width: 13px; height: 13px;">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <div
                  style="width: 44px; height: 44px; border-radius: 10px; background: rgba(59, 130, 246, 0.12); color: #2563eb; display: flex; align-items: center; justify-content: center; margin-bottom: 12px;">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                    style="width: 24px; height: 24px;">
                    <circle cx="12" cy="12" r="10" />
                    <path
                      d="M2 12h20M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z" />
                  </svg>
                </div>
                <div style="font-weight: 700; font-size: 16px; color: var(--cust-ink, #1f2937); margin-bottom: 6px;">
                  External Ticket</div>
                <div
                  style="font-size: 12.5px; color: var(--cust-ink-subtle, #6b7280); line-height: 1.4; margin-bottom: 12px;">
                  Customer-facing issue. Requires customer lookup and selecting contact person(s).
                </div>
                <span class="badge"
                  style="background: #e0f2fe; color: #0369a1; font-weight: 600; font-size: 11px; padding: 4px 8px; border-radius: 6px;">
                  🌐 External Customer
                </span>
              </div>

              <!-- Internal Ticket Card -->
              <div class="tt-card" id="tt-card-internal" data-tt-type="Internal"
                style="border: 1px solid var(--cust-line-soft, #e5e7eb); background: #ffffff; border-radius: 12px; padding: 20px; cursor: pointer; transition: all 0.2s ease; position: relative;">
                <div class="tt-card-check"
                  style="position: absolute; top: 12px; right: 12px; width: 22px; height: 22px; border-radius: 50%; background: transparent; border: 2px solid #d1d5db; color: transparent; display: flex; align-items: center; justify-content: center;">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"
                    style="width: 13px; height: 13px;">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <div
                  style="width: 44px; height: 44px; border-radius: 10px; background: rgba(124, 58, 237, 0.12); color: #7c3aed; display: flex; align-items: center; justify-content: center; margin-bottom: 12px;">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                    style="width: 24px; height: 24px;">
                    <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
                    <polyline points="9 22 9 12 15 12 15 22" />
                  </svg>
                </div>
                <div style="font-weight: 700; font-size: 16px; color: var(--cust-ink, #1f2937); margin-bottom: 6px;">
                  Internal Ticket</div>
                <div
                  style="font-size: 12.5px; color: var(--cust-ink-subtle, #6b7280); line-height: 1.4; margin-bottom: 12px;">
                  Internal team task, IT maintenance, or internal operational request. Customer lookup skipped.
                </div>
                <span class="badge"
                  style="background: #f3e8ff; color: #6b21a8; font-weight: 600; font-size: 11px; padding: 4px 8px; border-radius: 6px;">
                  🏢 Internal Team
                </span>
              </div>
            </div>

            <input type="hidden" id="f-ticket-type" value="" />

            <div class="step-nav">
              <div></div>
              <button class="btn btn-primary" onclick="goNext(1)">Continue<svg viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" stroke-width="2.5" style="width:14px;height:14px;">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg></button>
            </div>
          </div>

          <!-- STEP 2: Basic & Customer Information -->
          <div class="step-panel" id="p2">
            <div class="sph-title" id="p2-sph-title">Customer &amp; Basic Information</div>

            <!-- External Ticket Fields Container (Hidden when Internal Ticket selected) -->
            <div id="ext-ticket-fields-step2">
              <div class="fg">
                <label class="flabel">Subject <span class="req">*</span></label>
                <input class="fi" id="f-subject" type="text"
                  placeholder="e.g. Dell Latitude 5540 — battery not charging beyond 42%" />
                <span class="ferr" id="e-subject">Subject is required.</span>
              </div>

              <div class="fg">
                <label class="flabel">Raised via Channel <span class="req">*</span></label>
                <div class="sw">
                  <select class="si2" id="f-channel">
                    <option value="">— How was this ticket raised? —</option>
                    <option value="Customer Portal" selected>Customer Portal</option>
                    <option value="Phone Call">Phone Call</option>
                    <option value="Email">Email</option>
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="Walk-in">Walk-in</option>
                    <option value="Agent Created">Agent Created</option>
                  </select>
                </div>
              </div>

              <!-- Customer Search & Card (Shown only when External) -->
              <div class="fg" id="cust-fg">
                <label class="flabel">Customer <span class="req">*</span></label>
                <div class="cs-wrap">
                  <div class="cs-irow">
                    <div class="cs-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="11" cy="11" r="8" />
                        <line x1="21" y1="21" x2="16.65" y2="16.65" />
                      </svg></div>
                    <input class="fi cs-fi" id="f-csearch" type="text" placeholder="Search by name, company or email..."
                      oninput="searchC(this.value)" onfocus="if(this.value.trim())searchC(this.value)"
                      autocomplete="off" />
                  </div>
                  <div class="cs-dd" id="cs-dd"></div>
                </div>
                <div class="cust-card" id="cust-card">
                  <div class="cc-av2" id="cc-av2"></div>
                  <div style="flex:1;">
                    <div class="cc-n" id="cc-n"></div>
                    <div class="cc-m" id="cc-m"></div>
                    <a class="cc-lnk" id="cc-lnk" href="#" onclick="return false;">↗ View Profile</a>
                  </div>
                  <button class="cc-chg" onclick="clearC()">Change</button>
                </div>
                <span class="ferr" id="e-cust">Please select a customer.</span>
              </div>

              <!-- Contacts Selection -->
              <div class="fg" id="contact-grp" style="display:none;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 8px;">
                  <label class="flabel" style="margin-bottom:0;">Contact Person(s) <span class="req">*</span></label>
                  <button type="button" class="btn btn-ghost" onclick="openContactModal()"
                    style="padding: 4px 10px; font-size: 12px; border-radius: 4px;">+ Add
                    Contact</button>
                </div>
                <div class="flist" id="wizard-contacts-list" style="margin-top: 8px; margin-bottom: 8px;">
                  <!-- Dynamically populated with selected contacts -->
                </div>
                <span class="ferr" id="e-cust-contact">Please add at least one contact.</span>
              </div>
            </div>

            <!-- Internal Ticket Step 2: Basic & Requester Info -->
            <div id="int-ticket-step2-container" style="display:none;">
              <div class="fg">
                <label class="flabel">Subject <span class="req">*</span></label>
                <input class="fi" id="f-int-subject" type="text"
                  placeholder="e.g. VPN not connecting from home network">
                <span class="ferr" id="e-int-subject" style="display:none;">Subject is required.</span>
              </div>

              <!-- Section Divider: Requester Information -->
              <div
                style="font-weight: 700; font-size: 13.5px; text-transform: uppercase; letter-spacing: 0.03em; color: var(--cust-ink, #374151); margin: 24px 0 14px; display: flex; align-items: center; gap: 8px;">
                <svg viewBox="0 0 24 24" fill="none" stroke="var(--brand, #3b82f6)" stroke-width="2"
                  style="width: 16px; height: 16px;">
                  <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                Requester Information
              </div>

              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
                <div class="fg">
                  <label class="flabel">Employee ID<span class="opt">(Link Employee)</span></label>
                  <div class="cs-wrap" id="int-emp-wrap" style="position:relative;">
                    <div class="cs-irow">
                      <div class="cs-ico">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                          <circle cx="12" cy="7" r="4" />
                        </svg>
                      </div>
                      <input class="fi cs-fi" id="f-int-employee-id" type="text"
                        placeholder="Search by Employee ID, Name..." oninput="window.searchIntEmployee(this.value)"
                        onfocus="window.searchIntEmployee(this.value)" autocomplete="off" />
                    </div>
                    <div class="cs-dd" id="f-int-emp-dd" style="max-height: 220px; overflow-y: auto;"></div>
                  </div>
                </div>
                <div class="fg">
                  <label class="flabel">Requester Name <span class="req">*</span></label>
                  <input class="fi" id="f-int-requester-name" type="text" placeholder="Employee name">
                  <span class="ferr" id="e-int-req-name" style="display:none;">Requester Name is required.</span>
                </div>
                <div class="fg">
                  <label class="flabel">Department</label>
                  <div class="cs-wrap" id="int-dept-wrap" style="position:relative;">
                    <div class="cs-irow">
                      <div class="cs-ico">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path
                            d="M19 21V5a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5m0 0v-5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5" />
                        </svg>
                      </div>
                      <input class="fi cs-fi" id="f-int-dept-input" type="text"
                        placeholder="Select or search department..." oninput="window.searchIntDepartment(this.value)"
                        onfocus="window.searchIntDepartment(this.value)" autocomplete="off" />
                    </div>
                    <div class="cs-dd" id="f-int-dept-dd" style="max-height: 220px; overflow-y: auto;"></div>
                    <select class="si2" id="f-int-department" style="display:none;">
                      <option value="">Select Department</option>
                    </select>
                  </div>
                  <span class="ferr" id="e-int-dept" style="display:none;">Department is required.</span>
                </div>
                <div class="fg">
                  <label class="flabel">Location / Office</label>
                  <input class="fi" id="f-int-location" type="text" placeholder="e.g. Hyderabad Office">
                </div>
                <div class="fg">
                  <label class="flabel">Email Address</label>
                  <input class="fi" id="f-int-email" type="email" placeholder="name@company.com">
                </div>
                <div class="fg">
                  <label class="flabel">Phone Number</label>
                  <input class="fi" id="f-int-phone" type="text" placeholder="+91 98765 43210">
                </div>
              </div>
            </div>

            <!-- Contacts Selection -->
            <div class="fg" id="contact-grp" style="display:none;">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 8px;">
                <label class="flabel" style="margin-bottom:0;">Contact Person(s) <span class="req">*</span></label>
                <button type="button" class="btn btn-ghost" onclick="openContactModal()"
                  style="padding: 4px 10px; font-size: 12px; border-radius: 4px;">+ Add
                  Contact</button>
              </div>
              <div class="flist" id="wizard-contacts-list" style="margin-top: 8px; margin-bottom: 8px;">
                <!-- Dynamically populated with selected contacts -->
              </div>
              <span class="ferr" id="e-cust-contact">Please add at least one contact.</span>
            </div>

            <div class="step-nav">
              <button class="btn btn-ghost" onclick="goBack(2)"><svg viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" stroke-width="2.5" style="width:14px;height:14px;">
                  <polyline points="19 12 5 12" />
                  <polyline points="12 19 5 12 12 5" />
                </svg>Back</button>
              <button class="btn btn-primary" onclick="goNext(2)">Continue<svg viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" stroke-width="2.5" style="width:14px;height:14px;">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg></button>
            </div>
          </div>

          <!-- STEP 3: Classification & Priority -->
          <div class="step-panel" id="p3">

            <div class="sph-title">Classification &amp; Priority</div>
            <div class="sph-desc">Route the ticket to the right team and set urgency so SLA kicks in correctly.</div>

            <!-- External Ticket Fields Container (Step 3) -->
            <div id="ext-ticket-fields-step3">
              <!-- Department Selection -->
              <div class="fg" id="dept-grp">
                <label class="flabel" style="margin-bottom:6px;">Department <span class="req">*</span></label>
                <div id="selected-dept-card" class="selected-model-card" onclick="openDeptModal()">
                  <!-- Filled dynamically -->
                </div>
                <span class="ferr" id="e-dept">Please select a department.</span>
              </div>

              <!-- Active Subscription Picker -->
              <div class="fg" id="sub-grp" style="display:none;">
                <label class="flabel" style="margin-bottom:6px;">Active Subscription / Asset <span class="req"
                    id="sub-req" style="display:none;">*</span></label>
                <div id="selected-sub-card" class="selected-model-card" onclick="openSubscriptionModal()">
                  <!-- Filled dynamically -->
                </div>
                <span class="ferr" id="e-sub">Please select a subscription or asset.</span>
              </div>

              <!-- Query Type Selection -->
              <div class="fg" id="query-type-grp" style="display:none;">
                <label class="flabel" style="margin-bottom:6px;">Query Type <span class="req"
                    id="query-type-req">*</span></label>
                <div id="selected-query-type-card" class="selected-model-card" onclick="openQueryTypeModal()">
                  <!-- Filled dynamically -->
                </div>
                <select id="f-cat" style="display:none;" onchange="onCatChg()">
                  <option value="">— Select category —</option>
                </select>
                <span class="ferr" id="e-cat" style="display:none;">Please select a query type.</span>
              </div>

              <!-- Description -->
              <div class="fg">
                <label class="flabel">Description <span class="req">*</span></label>
                <textarea class="ta" id="f-desc" style="display:none;"></textarea>
                <div id="f-desc-editor" class="ta" style="min-height:120px;"></div>
                <span class="ferr" id="e-desc">Description is required.</span>
              </div>

              <!-- Priority Selection -->
              <div class="fg">
                <label class="flabel">Priority <span class="req">*</span></label>
                <div class="prio-grid">
                  <div class="prio-card plow" data-priority="Low">
                    <div class="prio-em">🟢</div>
                    <div class="prio-nm">Low</div>
                    <div class="prio-sl">SLA 24h</div>
                  </div>
                  <div class="prio-card pmed sel" data-priority="Medium">
                    <div class="prio-em">🟡</div>
                    <div class="prio-nm">Medium</div>
                    <div class="prio-sl">SLA 8h</div>
                  </div>
                  <div class="prio-card phigh" data-priority="High">
                    <div class="prio-em">🔴</div>
                    <div class="prio-nm">High</div>
                    <div class="prio-sl">SLA 4h</div>
                  </div>
                  <div class="prio-card pcrit" data-priority="Critical">
                    <div class="prio-em">🚨</div>
                    <div class="prio-nm">Critical</div>
                    <div class="prio-sl">SLA 2h</div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Internal Ticket Step 3: Priority & Classification Container -->
            <div id="int-ticket-step3-container" style="display:none;">
              <div class="fg" style="margin-bottom: 20px;">
                <label class="flabel">Priority <span class="req">*</span></label>
                <div class="prio-grid">
                  <div class="prio-card plow" data-priority="Low">
                    <div class="prio-em">🟢</div>
                    <div class="prio-nm">Low</div>
                    <div class="prio-sl">SLA 24h</div>
                  </div>
                  <div class="prio-card pmed sel" data-priority="Medium">
                    <div class="prio-em">🟡</div>
                    <div class="prio-nm">Medium</div>
                    <div class="prio-sl">SLA 8h</div>
                  </div>
                  <div class="prio-card phigh" data-priority="High">
                    <div class="prio-em">🔴</div>
                    <div class="prio-nm">High</div>
                    <div class="prio-sl">SLA 4h</div>
                  </div>
                  <div class="prio-card pcrit" data-priority="Critical">
                    <div class="prio-em">🚨</div>
                    <div class="prio-nm">Critical</div>
                    <div class="prio-sl">SLA 2h</div>
                  </div>
                </div>
              </div>

              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px;">
                <div class="fg" style="margin-bottom: 0;">
                  <label class="flabel">Category <span class="req">*</span></label>
                  <div class="sw">
                    <select class="si2" id="f-int-category" onchange="window.onIntCategoryChange(this.value)">
                      <option value="IT">IT</option>
                      <option value="HR">HR</option>
                      <option value="Finance">Finance</option>
                      <option value="Facilities">Facilities</option>
                      <option value="Operations">Operations</option>
                    </select>
                  </div>
                </div>
                <div class="fg" style="margin-bottom: 0;">
                  <label class="flabel">Subcategory</label>
                  <div class="sw">
                    <select class="si2" id="f-int-subcategory">
                      <option value="Network">Network</option>
                      <option value="Hardware">Hardware</option>
                      <option value="Software">Software</option>
                      <option value="Access Request">Access Request</option>
                    </select>
                  </div>
                </div>
              </div>

              <div class="fg" style="margin-bottom: 16px;">
                <label class="flabel">Impact</label>
                <div class="sw">
                  <select class="si2" id="f-int-impact">
                    <option value="Single User">Single User</option>
                    <option value="Team">Team</option>
                    <option value="Organization-wide">Organization-wide</option>
                  </select>
                </div>
              </div>

              <div class="fg" style="margin-bottom: 16px;">
                <label class="flabel">Description <span class="req">*</span></label>
                <textarea class="ta" id="f-int-desc" style="min-height:120px;"
                  placeholder="Describe the issue in detail..."></textarea>
                <span class="ferr" id="e-int-desc" style="display:none;">Description is required.</span>
              </div>
            </div>

            <div class="step-nav">
              <button class="btn btn-ghost" onclick="goBack(3)"><svg viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" stroke-width="2.5" style="width:14px;height:14px;">
                  <polyline points="19 12 5 12" />
                  <polyline points="12 19 5 12 12 5" />
                </svg>Back</button>
              <button class="btn btn-primary" onclick="goNext(3)">Continue<svg viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" stroke-width="2.5" style="width:14px;height:14px;">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg></button>
            </div>
          </div>

          <!-- STEP 4: Details & Attachments -->
          <div class="step-panel" id="p4">
            <div class="sph-title" id="p4-sph-title">OEM Escalation &amp; Attachments</div>
            <div class="sph-desc" id="p4-sph-desc">Optionally enable vendor escalation or upload screenshots and files.
            </div>

            <!-- External Ticket Fields Container (Step 4) -->
            <div id="ext-ticket-fields-step4">
              <div class="oem-tog" id="oem-tog" onclick="togOEM()">
                <div class="oem-togico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M18.36 6.64a9 9 0 11-12.73 0" />
                    <line x1="12" y1="2" x2="12" y2="12" />
                  </svg></div>
                <div>
                  <div class="oem-togl">Requires OEM / Vendor Escalation</div>
                  <div class="oem-togs">Raise a case with Dell, Cisco, Microsoft, Fortinet, HP or others</div>
                </div>
                <div class="oem-sw"></div>
              </div>
              <form class="oem-body" id="oem-body" onsubmit="return false;">
                <div class="fg" style="margin-bottom:0;"><label class="flabel">Select Vendor / OEM <span
                      class="req">*</span></label>
                  <div id="selected-vendor-card" class="selected-model-card" onclick="openVendorModal()">
                    <!-- Filled dynamically -->
                  </div>
                </div>
                <div class="fg" id="other-vend-row" style="display:none;margin-bottom:0;"><label class="flabel">Vendor
                    Name <span class="req">*</span></label><input class="fi" id="f-othervend" type="text"
                    placeholder="Enter vendor name" /></div>
                <div class="fg" style="margin-bottom:0;">
                  <label class="flabel">Vendor Partner</label>
                  <div id="selected-vendor-partner-card" class="selected-model-card"
                    onclick="window.openVendorPartnerModal()">
                    <!-- Filled dynamically -->
                  </div>
                </div>
                <div class="fg" style="margin-bottom:0;">
                  <label class="flabel">Vendor Case # / Reference ID <span class="opt">(Optional)</span></label>
                  <input class="fi" id="f-vcase" type="text" placeholder="e.g. SR-98412051 or DELL-992381" />
                </div>
                <div class="fg" style="margin-bottom:0;"><label class="flabel">Escalation Type <span
                      class="req">*</span></label>
                  <div class="oem-type-grid">
                    <div class="oem-tb sel" onclick="selOEMType(this)">🔧 Hardware Replacement</div>
                    <div class="oem-tb" onclick="selOEMType(this)">🧑‍💻 On-site Technician Visit</div>
                    <div class="oem-tb" onclick="selOEMType(this)">📦 Part or Component Dispatch</div>
                    <div class="oem-tb" onclick="selOEMType(this)">🔑 License or Key Issue</div>
                    <div class="oem-tb" onclick="selOEMType(this)">☁️ Cloud or SaaS Issue</div>
                    <div class="oem-tb" onclick="selOEMType(this)">📋 Configuration or Firmware</div>
                  </div>
                </div>
                <div class="fg" style="margin-bottom:0;"><label class="flabel">Escalation Status</label>
                  <div class="sw">
                    <select class="si2" id="f-oemstatus">
                      <option>Not Yet Raised</option>
                      <option>Initiated</option>
                      <option>Created</option>
                      <option>Case Raised — Awaiting Vendor Response</option>
                      <option>Vendor Acknowledged — SLA Running</option>
                      <option>On-site Visit Scheduled</option>
                      <option>Parts Ordered / In Transit</option>
                      <option>Part Replaced — Pending Verification</option>
                      <option>Vendor Resolved — Verifying with Customer</option>
                      <option>Closed by Vendor</option>
                    </select>
                  </div>
                </div>
                <div class="fg" style="margin-bottom:0;">
                  <label class="flabel">OEM Description</label>
                  <div id="f-oem-desc-editor" class="ta" style="min-height:120px;"></div>
                  <input type="hidden" id="f-oem-desc" />
                </div>
                <div class="fg" style="margin-bottom:0;"><label class="flabel">Internal OEM Notes <span class="opt">(not
                      visible to customer)</span></label><textarea class="ta" id="f-oemnotes"
                    style="min-height:80px;background:#fffbeb;border-color:#fde68a;"
                    placeholder="Vendor SLA commitments, case history, internal tracking..."></textarea>
                </div>
              </form>

              <div style="margin-top: 20px;">
                <label class="flabel">Attachments</label>
                <div class="az" id="new-attach-zone">
                  <div class="az-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                      <path
                        d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48" />
                    </svg></div>
                  <div class="az-l">Click to attach or drag &amp; drop</div>
                  <div class="az-s">Screenshots, PDFs, logs — up to 10 MB each</div>
                </div>
                <input type="file" id="file-in" multiple style="display:none;" />
                <div class="flist" id="flist"></div>
              </div>
            </div>

            <!-- Internal Ticket Step 4: Details & Attachments Container -->
            <div id="int-ticket-step4-container" style="display:none;">
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
                <div class="fg">
                  <label class="flabel">Affected Application / System</label>
                  <input class="fi" id="f-int-system" type="text" placeholder="e.g. ERP/CRM, Email, VPN">
                </div>
                <div class="fg">
                  <label class="flabel">Asset / Device Information</label>
                  <input class="fi" id="f-int-asset" type="text" placeholder="e.g. Laptop / Printer / Server ID">
                </div>
              </div>

              <div class="fg">
                <label class="flabel">Attachments <span class="opt">(Optional)</span></label>
                <div class="az" id="int-attach-zone">
                  <div class="az-ico">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                      <path
                        d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48" />
                    </svg>
                  </div>
                  <div class="az-l">Click to attach or drag &amp; drop</div>
                  <div class="az-s">Screenshots, PDFs, logs — up to 10 MB each</div>
                </div>
                <input type="file" id="f-int-file-input" style="display:none;" multiple>
                <div id="f-int-file-list" style="margin-top: 8px; display: flex; flex-direction: column; gap: 4px;">
                </div>
              </div>
            </div>

            <div class="step-nav">
              <button class="btn btn-ghost" onclick="goBack(4)"><svg viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" stroke-width="2.5" style="width:14px;height:14px;">
                  <polyline points="19 12 5 12" />
                  <polyline points="12 19 5 12 12 5" />
                </svg>Back</button>
              <button class="btn btn-primary" onclick="goNext(4)">Review Ticket<svg viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" stroke-width="2.5" style="width:14px;height:14px;">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg></button>
            </div>
          </div>

          <!-- STEP 5 REVIEW -->
          <div class="step-panel" id="p5">
            <div class="sph-title" id="p5-sph-title">Review &amp; Submit</div>
            <div class="sph-desc" id="p5-sph-desc">Everything looks good? Submit to create the ticket and notify the
              customer.</div>
            <div class="rv-grid">
              <div class="rv-card">
                <div class="rv-lbl">Subject</div>
                <div class="rv-val" id="r-subject">—</div>
              </div>
              <div class="rv-card">
                <div class="rv-lbl">Channel</div>
                <div class="rv-val" id="r-channel">—</div>
              </div>
              <div class="rv-card">
                <div class="rv-lbl" id="r-cust-lbl">Customer</div>
                <div class="rv-val" id="r-cust">—</div>
                <div class="rv-sub" id="r-co">—</div>
              </div>
              <div class="rv-card">
                <div class="rv-lbl" id="r-sub-lbl">Subscription / Asset</div>
                <div class="rv-val" id="r-sub">—</div>
              </div>
              <div class="rv-card">
                <div class="rv-lbl">Department</div>
                <div class="rv-val" id="r-dept">—</div>
              </div>
              <div class="rv-card">
                <div class="rv-lbl">Category</div>
                <div class="rv-val" id="r-cat">—</div>
              </div>
              <div class="rv-card">
                <div class="rv-lbl">Priority</div>
                <div class="rv-val" id="r-prio">Medium</div>
              </div>

            </div>
            <div class="rv-full">
              <div class="rv-fl">Description</div>
              <div class="rv-fv" id="r-desc">—</div>
            </div>
            <div class="oem-banner" id="r-oem" style="display:none;"><svg viewBox="0 0 24 24" fill="none"
                stroke="currentColor" stroke-width="2">
                <path d="M18.36 6.64a9 9 0 11-12.73 0" />
                <line x1="12" y1="2" x2="12" y2="12" />
              </svg>OEM Escalation included — <span id="r-vend" style="margin-left:4px;"></span></div>
            <div class="rv-full" id="r-oem-details-block" style="display:none; margin-top: 12px; margin-bottom: 12px;">
              <div class="rv-fl">OEM Escalation Details</div>
              <div class="rv-fv"
                style="padding: 14px 16px; background: var(--orange-bg); border: 1px solid rgba(194,94,0,0.15); border-radius: var(--r-sm); color: var(--text-soft); font-size: 13px; line-height: 1.5;">
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px 24px;">
                  <div><span style="color: var(--orange); font-weight: 600;">OEM/Vendor Brand:</span> <span
                      id="r-oem-vend" style="font-weight: 500;">—</span></div>
                  <div><span style="color: var(--orange); font-weight: 600;">Vendor Partner:</span> <span
                      id="r-oem-partner" style="font-weight: 500;">—</span></div>
                  <div><span style="color: var(--orange); font-weight: 600;">Escalation Type:</span> <span
                      id="r-oem-type" style="font-weight: 500;">—</span></div>
                  <div><span style="color: var(--orange); font-weight: 600;">Escalation Status:</span> <span
                      id="r-oem-status" style="font-weight: 500;">—</span></div>
                </div>
              </div>
            </div>
            <div class="rv-full" id="r-oem-desc-block" style="display:none; margin-top: 12px; margin-bottom: 12px;">
              <div class="rv-fl">OEM Description</div>
              <div class="rv-fv" id="r-oem-desc-val"
                style="padding: 14px 16px; background: var(--orange-bg); border: 1px solid rgba(194,94,0,0.15); border-radius: var(--r-sm); color: var(--text-soft); font-size: 13px; line-height: 1.5; min-height: 80px;">
                —</div>
            </div>
            <div
              style="padding:11px 13px;background:var(--surface-2);border:1px solid var(--border);border-radius:var(--r-sm);font-size:12.5px;color:var(--muted-2); text-align: left;"
              id="r-att">📎 No attachments added</div>
            <div class="step-nav">
              <button class="btn btn-ghost" onclick="goBack(5)"><svg viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" stroke-width="2.5" style="width:14px;height:14px;">
                  <polyline points="19 12 5 12" />
                  <polyline points="12 19 5 12 12 5" />
                </svg>Back</button>
              <button class="btn btn-success" id="sub-btn" onclick="submitTkt()"><svg viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" stroke-width="2" style="width: 14px; height: 14px; margin-right: 6px;">
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>Create Ticket</button>
            </div>
          </div>

        </div><!-- /form-area -->

        <!-- RIGHT SUMMARY -->
        <div class="sum-panel">
          <div>
            <div class="sum-h">Ticket Summary</div>
            <div class="sum-s">Updates as you fill the form</div>
          </div>
          <div class="sum-block">
            <div class="sb-hd">
              <div class="sb-hico" style="background:var(--accent-soft);color:var(--accent);"><svg viewBox="0 0 24 24"
                  fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg></div>
              <div class="sb-hl">Ticket Info</div>
            </div>
            <div class="sb-bd">
              <div class="sbr">
                <div class="sbrl">Subject</div>
                <div class="sbrv" id="s-subj">—</div>
              </div>
              <div class="sbr">
                <div class="sbrl">Channel</div>
                <div class="sbrv" id="s-ch">—</div>
              </div>

            </div>
          </div>
          <div class="sum-block">
            <div class="sb-hd">
              <div class="sb-hico" style="background:var(--teal-bg);color:var(--teal);"><svg viewBox="0 0 24 24"
                  fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                </svg></div>
              <div class="sb-hl" id="s-cust-title">Customer</div>
            </div>
            <div class="sb-bd">
              <div class="sbr">
                <div class="sbrl" id="s-cust-lbl">Name</div>
                <div class="sbrv" id="s-cust">—</div>
              </div>
              <div class="sbr">
                <div class="sbrl" id="s-sub-lbl">Subscription</div>
                <div class="sbrv" id="s-sub">—</div>
              </div>
            </div>
          </div>
          <div class="sum-block">
            <div class="sb-hd">
              <div class="sb-hico" style="background:var(--purple-bg);color:var(--purple);"><svg viewBox="0 0 24 24"
                  fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg></div>
              <div class="sb-hl">Classification</div>
            </div>
            <div class="sb-bd">
              <div class="sbr">
                <div class="sbrl">Department</div>
                <div class="sbrv" id="s-dept">—</div>
              </div>
              <div class="sbr">
                <div class="sbrl">Priority</div>
                <div class="sbrv" id="s-prio">Medium · SLA 8h</div>
              </div>

            </div>
          </div>
          <div class="sum-block oem-sum-block" id="s-oem-blk">
            <div class="sb-hd">
              <div class="sb-hico" style="background:var(--orange-bg);color:var(--orange);"><svg viewBox="0 0 24 24"
                  fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M18.36 6.64a9 9 0 11-12.73 0" />
                  <line x1="12" y1="2" x2="12" y2="12" />
                </svg></div>
              <div class="sb-hl">OEM Escalation</div>
            </div>
            <div class="sb-bd">
              <div class="sbr">
                <div class="sbrl">Vendor</div>
                <div class="sbrv" id="s-vend">Dell Technologies</div>
              </div>
              <div class="sbr" id="s-vp-row" style="display:none;">
                <div class="sbrl">Partner</div>
                <div class="sbrv" id="s-vp">—</div>
              </div>
              <div class="sbr" id="s-url-row" style="display:none;">
                <div class="sbrl">Portal URL</div>
                <div class="sbrv" id="s-vurl">—</div>
              </div>
              <div class="sbr" id="s-contact-row" style="display:none;">
                <div class="sbrl">Contact</div>
                <div class="sbrv" id="s-vcontact">—</div>
              </div>
              <div class="sbr">
                <div class="sbrl">Type</div>
                <div class="sbrv mu" id="s-oemt">Hardware Replacement</div>
              </div>
            </div>
          </div>
          <div>
            <div class="sum-h" style="font-size:12px;margin-bottom:8px;">SLA Reference</div>
            <div class="sla-tbl">
              <div class="sla-r" data-priority="critical"><span class="sla-rn">🚨 Critical</span><span class="sla-rv">2
                  hours</span></div>
              <div class="sla-r" data-priority="high"><span class="sla-rn">🔴 High</span><span class="sla-rv">4
                  hours</span></div>
              <div class="sla-r" data-priority="medium"><span class="sla-rn">🟡 Medium</span><span class="sla-rv">8
                  hours</span></div>
              <div class="sla-r" data-priority="low"><span class="sla-rn">🟢 Low</span><span class="sla-rv">24
                  hours</span></div>
            </div>
          </div>
        </div>
      </div><!-- /wiz-layout -->

      <!-- Vendor / OEM Selection Modal -->
      <div id="vendor-modal" class="custom-modal-overlay" style="display:none;">
        <div class="custom-modal-dialog">
          <div class="custom-modal-header">
            <div style="display:flex; align-items:center; gap:8px;">
              <div
                style="width:32px; height:32px; border-radius:50%; background:var(--accent-soft); color:var(--accent); display:flex; align-items:center; justify-content:center;">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                  style="width:16px;height:16px;">
                  <path
                    d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                </svg>
              </div>
              <div>
                <div class="custom-modal-title"
                  style="font-family:var(--font-h); font-size:16px; font-weight:700; color:var(--text); line-height:1.2; text-align: left;">
                  Select Vendor / OEM</div>
                <div style="font-size:12px; color:var(--muted); text-align: left;">Choose an OEM /
                  Vendor brand</div>
              </div>
            </div>
            <button type="button" class="custom-modal-close-btn" id="btn-close-vendor-modal">✕</button>
          </div>

          <div class="custom-modal-body">
            <div class="modal-search-wrapper" style="margin-bottom: 14px; position: relative;">
              <input type="text" id="vendor-search-input" class="form-input"
                placeholder="Search OEM / Vendor brand name..."
                style="padding-left: 36px; height: 38px; font-size: 13px; border-radius: 8px;"
                oninput="window.filterVendors(this.value)">
              <svg style="position: absolute; left: 12px; top: 11px; width: 15px; height: 15px; color: var(--muted);"
                viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
            </div>
            <div id="vendor-picker-container">
              <!-- Populated dynamically via JS -->
            </div>
          </div>

          <div class="custom-modal-footer"
            style="padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:center;">
            <button type="button" class="btn btn-ghost" id="btn-cancel-vendor-modal"
              style="width:100%; justify-content:center;">Cancel</button>
          </div>
        </div>
      </div>



      <!-- Vendor Partner (Supplier) Selection Modal -->
      <div id="vendor-partner-modal" class="custom-modal-overlay" style="display:none;">
        <div class="custom-modal-dialog">
          <div class="custom-modal-header">
            <div style="display:flex; align-items:center; gap:8px;">
              <div
                style="width:32px; height:32px; border-radius:50%; background:var(--accent-soft); color:var(--accent); display:flex; align-items:center; justify-content:center;">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                  style="width:16px;height:16px;">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </div>
              <div>
                <div class="custom-modal-title"
                  style="font-family:var(--font-h); font-size:16px; font-weight:700; color:var(--text); line-height:1.2; text-align: left;">
                  Select Vendor Partner</div>
                <div style="font-size:12px; color:var(--muted); text-align: left;">Choose a supplier partner</div>
              </div>
            </div>
            <button type="button" class="custom-modal-close-btn" id="btn-close-vendor-partner-modal">✕</button>
          </div>

          <div class="custom-modal-body">
            <div class="modal-search-wrapper" style="margin-bottom: 14px; position: relative;">
              <input type="text" id="vendor-partner-search-input" class="form-input"
                placeholder="Search Supplier / Partner name..."
                style="padding-left: 36px; height: 38px; font-size: 13px; border-radius: 8px;"
                oninput="window.filterVendorPartners(this.value)">
              <svg style="position: absolute; left: 12px; top: 11px; width: 15px; height: 15px; color: var(--muted);"
                viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
            </div>
            <div id="vendor-partner-picker-container" style="max-height: 300px; overflow-y: auto;">
              <!-- Populated dynamically via JS -->
            </div>
          </div>

          <div class="custom-modal-footer"
            style="padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:center;">
            <button type="button" class="btn btn-ghost" id="btn-cancel-vendor-partner-modal"
              style="width:100%; justify-content:center;">Cancel</button>
          </div>
        </div>
      </div>

      <!-- Subscription Picker Modal -->
      <div id="subscription-modal" class="custom-modal-overlay" style="display:none;">
        <div class="custom-modal-dialog">
          <div class="custom-modal-header">
            <div style="display:flex; align-items:center; gap:8px;">
              <div
                style="width:32px; height:32px; border-radius:50%; background:var(--accent-soft); color:var(--accent); display:flex; align-items:center; justify-content:center;">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                  style="width:16px;height:16px;">
                  <rect x="2" y="7" width="20" height="14" rx="2" />
                  <path d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2" />
                </svg>
              </div>
              <div>
                <div class="custom-modal-title"
                  style="font-family:var(--font-h); font-size:16px; font-weight:700; color:var(--text); line-height:1.2; text-align: left;">
                  Select Subscription</div>
                <div style="font-size:12px; color:var(--muted); text-align: left;">Choose an active
                  subscription or
                  asset</div>
              </div>
            </div>
            <button type="button" class="custom-modal-close-btn" id="btn-close-sub-modal">✕</button>
          </div>

          <div class="custom-modal-body">
            <div class="modal-search-wrapper" style="margin-bottom: 14px; position: relative;">
              <input type="text" id="sub-search-input" class="form-input"
                placeholder="Search product name, ID or contract..."
                style="padding-left: 36px; height: 38px; font-size: 13px; border-radius: 8px;"
                oninput="filterSubscriptions(this.value)">
              <svg style="position: absolute; left: 12px; top: 11px; width: 15px; height: 15px; color: var(--muted);"
                viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
            </div>
            <div id="subscription-list" style=" gap:10px;">
              <!-- Populated dynamically via JS -->
            </div>
          </div>

          <div class="custom-modal-footer"
            style="padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:center;">
            <button type="button" class="btn btn-ghost" id="btn-cancel-sub-modal"
              style="width:100%; justify-content:center;">Cancel</button>
          </div>
        </div>
      </div>

      <!-- SUCCESS OVERLAY -->
      <div class="success-ov" id="suc-ov">
        <div class="suc-ring"><svg viewBox="0 0 24 24">
            <polyline points="20 6 9 17 4 12" />
          </svg></div>
        <div class="suc-title">Ticket Created!</div>
        <div class="suc-id" id="suc-id"></div>
        <div class="suc-sub">The ticket is now in the queue and the customer has been notified. SLA clock is
          running.
        </div>
        <div class="suc-acts">
          <button class="btn btn-primary" onclick="resetWiz()"><svg viewBox="0 0 24 24" fill="none"
              stroke="currentColor" stroke-width="2" style="width: 14px; height: 14px; margin-right: 4px;">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>New Ticket</button>
          <button class="btn btn-ghost" id="suc-view-btn">View Ticket</button>
        </div>
      </div>

      <!-- Custom Contact Modal Overlay (re-nested inside page-new) -->
      <div id="contact-modal" class="custom-modal-overlay" style="display:none;">
        <div class="custom-modal-dialog">
          <div class="custom-modal-header">
            <div style="display:flex; align-items:center; gap:8px;">
              <div
                style="width:32px; height:32px; border-radius:50%; background:var(--accent-soft); color:var(--accent); display:flex; align-items:center; justify-content:center;">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                  style="width:16px;height:16px;">
                  <path d="M16 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <line x1="19" y1="8" x2="19" y2="14" />
                  <line x1="16" y1="11" x2="22" y2="11" />
                </svg>
              </div>
              <div>
                <div class="custom-modal-title"
                  style="font-family:var(--font-h); font-size:16px; font-weight:700; color:var(--text); line-height:1.2; text-align: left;">
                  Add Contact</div>
                <div style="font-size:12px; color:var(--muted); text-align: left;">Select a contact or
                  add manually
                </div>
              </div>
            </div>
            <button type="button" class="custom-modal-close-btn" id="btn-close-contact-modal">✕</button>
          </div>

          <div class="custom-modal-tabs">
            <div class="custom-modal-tab active" id="tab-existing-contacts">Existing Contacts</div>
            <div class="custom-modal-tab" id="tab-add-manually">Add Manually</div>
          </div>

          <div class="custom-modal-body">
            <!-- Existing Contacts Tab Content -->
            <div class="tab-content-pane active" id="pane-existing-contacts">
              <div class="existing-contacts-scroll" id="existing-contacts-list">
                <!-- Populated dynamically via JS -->
              </div>
            </div>

            <!-- Add Manually Tab Content (5-Step Wizard copied from customer_list) -->
            <div class="tab-content-pane" id="pane-add-manually" style="padding: 16px 20px;">
              <!-- Wizard step bar indicator -->
              <div class="cust-wiz-steps-bar"
                style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; border-bottom: 1px solid var(--cust-line-soft, #e5e7eb); padding-bottom: 15px;">
                <div class="cm-wiz-step-item active" data-step="1"
                  style="display: flex; flex-direction: column; align-items: center; flex: 1; cursor: pointer;">
                  <div class="step-circle"
                    style="width: 24px; height: 24px; border-radius: 50%; background: #3b7ef8; color: white; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; border: 2px solid #3b7ef8; transition: all 0.3s ease;">
                    1</div>
                  <span
                    style="font-size: 10px; margin-top: 4px; font-weight: 600; color: #1f2937; transition: all 0.3s ease;">Name</span>
                </div>
                <div style="flex: 1; height: 2px; background: #e5e7eb; margin-bottom: 14px;"></div>
                <div class="cm-wiz-step-item" data-step="2"
                  style="display: flex; flex-direction: column; align-items: center; flex: 1; cursor: pointer;">
                  <div class="step-circle"
                    style="width: 24px; height: 24px; border-radius: 50%; background: #f3f4f6; color: #9ca3af; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; border: 2px solid #e5e7eb; transition: all 0.3s ease;">
                    2</div>
                  <span
                    style="font-size: 10px; margin-top: 4px; font-weight: 500; color: #9ca3af; transition: all 0.3s ease;">Email</span>
                </div>
                <div style="flex: 1; height: 2px; background: #e5e7eb; margin-bottom: 14px;"></div>
                <div class="cm-wiz-step-item" data-step="3"
                  style="display: flex; flex-direction: column; align-items: center; flex: 1; cursor: pointer;">
                  <div class="step-circle"
                    style="width: 24px; height: 24px; border-radius: 50%; background: #f3f4f6; color: #9ca3af; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; border: 2px solid #e5e7eb; transition: all 0.3s ease;">
                    3</div>
                  <span
                    style="font-size: 10px; margin-top: 4px; font-weight: 500; color: #9ca3af; transition: all 0.3s ease;">Phone</span>
                </div>
                <div style="flex: 1; height: 2px; background: #e5e7eb; margin-bottom: 14px;"></div>
                <div class="cm-wiz-step-item" data-step="4"
                  style="display: flex; flex-direction: column; align-items: center; flex: 1; cursor: pointer;">
                  <div class="step-circle"
                    style="width: 24px; height: 24px; border-radius: 50%; background: #f3f4f6; color: #9ca3af; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; border: 2px solid #e5e7eb; transition: all 0.3s ease;">
                    4</div>
                  <span
                    style="font-size: 10px; margin-top: 4px; font-weight: 500; color: #9ca3af; transition: all 0.3s ease;">Details</span>
                </div>
                <div style="flex: 1; height: 2px; background: #e5e7eb; margin-bottom: 14px;"></div>
                <div class="cm-wiz-step-item" data-step="5"
                  style="display: flex; flex-direction: column; align-items: center; flex: 1; cursor: pointer;">
                  <div class="step-circle"
                    style="width: 24px; height: 24px; border-radius: 50%; background: #f3f4f6; color: #9ca3af; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; border: 2px solid #e5e7eb; transition: all 0.3s ease;">
                    5</div>
                  <span
                    style="font-size: 10px; margin-top: 4px; font-weight: 500; color: #9ca3af; transition: all 0.3s ease;">Review</span>
                </div>
              </div>

              <!-- Step 1 Panel: Name -->
              <div class="cm-wiz-panel" data-panel="1">
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
                  <div>
                    <label
                      style="font-size:12px; font-weight:600; color:#374151; display:block; margin-bottom:4px;">First
                      Name <span style="color:#dc2626;">*</span></label>
                    <input id="cm-first-name" placeholder="First name" class="form-control"
                      style="height:38px; border-radius:6px; font-size:13px;" />
                  </div>
                  <div>
                    <label
                      style="font-size:12px; font-weight:600; color:#374151; display:block; margin-bottom:4px;">Last
                      Name</label>
                    <input id="cm-last-name" placeholder="Last name" class="form-control"
                      style="height:38px; border-radius:6px; font-size:13px;" />
                  </div>
                </div>
              </div>

              <!-- Step 2 Panel: Email -->
              <div class="cm-wiz-panel" data-panel="2" style="display: none;">
                <div class="cust-field">
                  <label
                    style="font-weight: 700; color: #1f2937; font-size: 13.5px; margin-bottom: 6px; display:block;">Add
                    New Email</label>
                  <div style="display: flex; gap: 8px; align-items: center; margin-bottom: 12px;">
                    <input id="cm-new-email" placeholder="Email Address" class="form-control"
                      style="flex: 1; height: 38px; border: 1px solid #d1d5db; border-radius: 8px; padding: 0 12px; font-size: 13px;" />
                    <label
                      style="display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 600; cursor: pointer; margin: 0; user-select: none;">
                      <input type="checkbox" id="cm-new-email-primary" style="width: 15px; height: 15px;" /> Primary
                    </label>
                    <button type="button" class="btn btn-primary btn-sm cm-new-email-add-btn" id="cm-new-email-add-btn"
                      style="height: 38px; padding: 0 14px; font-size: 12px; display: inline-flex; align-items: center; gap: 4px;">+
                      Add</button>
                  </div>
                  <div
                    style="font-weight: 700; color: #1f2937; font-size: 13px; margin-bottom: 6px; border-top: 1px solid #e5e7eb; padding-top: 10px;">
                    Added Emails</div>
                  <div id="cm-emails-list" class="cm-emails-list"
                    style="max-height: 220px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px;"></div>
                </div>
              </div>

              <!-- Step 3 Panel: Phone -->
              <div class="cm-wiz-panel" data-panel="3" style="display: none;">
                <div class="cust-field">
                  <label
                    style="font-weight: 700; color: #1f2937; font-size: 13.5px; margin-bottom: 6px; display:block;">Add
                    New Phone Number</label>
                  <div
                    style="display: flex; flex-direction: column; gap: 8px; margin-bottom: 12px; padding: 10px; border: 1px solid #d1d5db; border-radius: 8px; background: #f9fafb;">
                    <div style="display: flex; gap: 8px; align-items: center;">
                      <input id="cm-new-phone" placeholder="Phone Number" class="form-control cm-new-phone"
                        style="flex: 1; height: 38px; border: 1px solid #d1d5db; border-radius: 8px; padding: 0 12px; font-size: 13px; background: #fff;" />
                      <button type="button" class="btn btn-primary btn-sm cm-new-phone-add-btn"
                        id="cm-new-phone-add-btn"
                        style="height: 38px; padding: 0 14px; font-size: 12px; display: inline-flex; align-items: center; gap: 4px;">+
                        Add</button>
                    </div>
                    <div style="display: flex; gap: 16px; margin-top: 2px;">
                      <label
                        style="display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 600; cursor: pointer; margin: 0; user-select: none;">
                        <input type="checkbox" id="cm-new-phone-primary-phone" class="cm-new-phone-primary-phone"
                          style="width: 15px; height: 15px;" /> Primary Phone
                      </label>
                      <label
                        style="display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 600; cursor: pointer; margin: 0; user-select: none;">
                        <input type="checkbox" id="cm-new-phone-primary-mobile" class="cm-new-phone-primary-mobile"
                          style="width: 15px; height: 15px;" /> Primary Mobile
                      </label>
                    </div>
                  </div>
                  <div
                    style="font-weight: 700; color: #1f2937; font-size: 13px; margin-bottom: 6px; border-top: 1px solid #e5e7eb; padding-top: 10px;">
                    Added Phone Numbers</div>
                  <div id="cm-phones-list" class="cm-phones-list"
                    style="max-height: 220px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px;"></div>
                </div>
              </div>

              <!-- Step 4 Panel: Details -->
              <div class="cm-wiz-panel" data-panel="4" style="display: none;">
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                  <div>
                    <label
                      style="font-size:12px; font-weight:600; color:#374151; display:block; margin-bottom:4px;">Address</label>
                    <select id="cm-address" class="form-control"
                      style="height:38px; border-radius:6px; font-size:13px;">
                      <option value="">-- Select Address --</option>
                    </select>
                    <input type="hidden" id="cm-company-name" />
                  </div>
                  <div>
                    <label
                      style="font-size:12px; font-weight:600; color:#374151; display:block; margin-bottom:4px;">Status</label>
                    <select id="cm-status" class="form-control" style="height:38px; border-radius:6px; font-size:13px;">
                      <option value="Open">Open</option>
                      <option value="Passive">Passive</option>
                      <option value="Do Not Contact">Do Not Contact</option>
                    </select>
                  </div>
                  <div>
                    <label
                      style="font-size:12px; font-weight:600; color:#374151; display:block; margin-bottom:4px;">Designation
                      <span style="color:#dc2626;">*</span></label>
                    <select id="cm-designation-select" class="form-control"
                      style="height:38px; border-radius:6px; font-size:13px;">
                      <option value="">-- Select Designation --</option>
                      <option value="CEO">CEO</option>
                      <option value="CTO">CTO</option>
                      <option value="CIO">CIO</option>
                      <option value="IT Director">IT Director</option>
                      <option value="IT Head">IT Head</option>
                      <option value="IT Manager">IT Manager</option>
                      <option value="IT Support">IT Support</option>
                      <option value="Network Engineer">Network Engineer</option>
                      <option value="System Administrator">System Administrator</option>
                      <option value="Purchase Manager">Purchase Manager</option>
                      <option value="Account Manager">Account Manager</option>
                      <option value="Custom">Custom...</option>
                    </select>
                    <input id="cm-designation-custom" placeholder="Enter Custom Designation" class="form-control"
                      style="margin-top: 6px; display: none; height:34px; font-size:13px;" />
                    <input type="hidden" id="cm-designation" />
                  </div>
                  <div>
                    <label
                      style="font-size:12px; font-weight:600; color:#374151; display:block; margin-bottom:4px;">Department
                      <span style="color:#dc2626;">*</span></label>
                    <select id="cm-department-select" class="form-control"
                      style="height:38px; border-radius:6px; font-size:13px;">
                      <option value="">-- Select Department --</option>
                      <option value="Management">Management</option>
                      <option value="IT">IT</option>
                      <option value="Networking">Networking</option>
                      <option value="Security">Security</option>
                      <option value="Purchasing">Purchasing</option>
                      <option value="Finance">Finance</option>
                      <option value="Operations">Operations</option>
                      <option value="Sales">Sales</option>
                      <option value="Human Resources">Human Resources</option>
                      <option value="Support">Support</option>
                      <option value="Custom">Custom...</option>
                    </select>
                    <input id="cm-department-custom" placeholder="Enter Custom Department" class="form-control"
                      style="margin-top: 6px; display: none; height:34px; font-size:13px;" />
                    <input type="hidden" id="cm-department" />
                  </div>
                  <div>
                    <label
                      style="font-size:12px; font-weight:600; color:#374151; display:block; margin-bottom:4px;">Gender
                      <span style="color:#dc2626;">*</span></label>
                    <select id="cm-gender" class="form-control" style="height:38px; border-radius:6px; font-size:13px;">
                      <option value="">-- Select --</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label
                      style="font-size:12px; font-weight:600; color:#374151; display:block; margin-bottom:4px;">Date of
                      Birth</label>
                    <input id="cm-dob" type="date" class="form-control"
                      style="height:38px; border-radius:6px; font-size:13px;" />
                  </div>
                  <div style="grid-column:1/-1;">
                    <label
                      style="font-size:12px; font-weight:600; color:#374151; display:block; margin-bottom:4px;">LinkedIn
                      Profile</label>
                    <input id="cm-linkedin" placeholder="https://linkedin.com/in/username" class="form-control"
                      style="height:38px; border-radius:6px; font-size:13px;" />
                  </div>
                  <div style="grid-column:1/-1; display:flex; align-items:center; gap:8px; margin-top:4px;">
                    <input type="checkbox" id="cm-is-primary" style="width: 16px; height: 16px; cursor: pointer;" />
                    <span style="font-size: 13px; color: #374151; font-weight: 500; user-select: none;">Set as Primary
                      Contact</span>
                  </div>
                  <div style="grid-column:1/-1; display:flex; align-items:center; gap:8px;">
                    <input type="checkbox" id="m-contact-tpoc"
                      style="width: 16px; height: 16px; cursor: pointer; accent-color:#3b7ef8;" />
                    <span style="font-size: 13px; color: #374151; font-weight: 500; user-select: none;">Technical Point
                      of Contact (TPOC)</span>
                  </div>
                </div>
              </div>

              <!-- Step 5 Panel: Review -->
              <div class="cm-wiz-panel" data-panel="5" style="display: none;">
                <div id="cm-review-summary" class="cm-review-summary" style="padding: 4px 0;"></div>
              </div>

              <input type="hidden" id="cm-contact-id" value="" />

              <!-- Wizard Footer Navigation -->
              <div
                style="padding:14px 0 0 0; border-top:1px solid #e5e7eb; margin-top:16px; display:flex; justify-content:space-between; align-items:center;">
                <button type="button" class="btn btn-default btn-sm cm-wiz-cancel-btn"
                  id="btn-cancel-contact-modal-manual">Cancel</button>
                <div style="display: flex; gap: 8px;">
                  <button type="button" class="btn btn-secondary btn-sm cm-wiz-back-btn" id="cust-contact-modal-back"
                    style="display: none;">Back</button>
                  <button type="button" class="btn btn-primary btn-sm cm-wiz-next-btn"
                    id="cust-contact-modal-next">Next</button>
                  <button type="button" class="btn btn-success btn-sm cm-wiz-save-btn" id="cust-contact-modal-save"
                    style="display: none;">✓ Save Contact</button>
                </div>
              </div>
            </div>
          </div>
          <!-- Removing the shared footer so we can put it uniquely in Existing Contacts if needed, or hide it. 
               Wait, lets keep the shared footer for the Existing Contacts tab. -->
          <div class="custom-modal-footer" id="contact-modal-shared-footer"
            style="padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:center;">
            <button type="button" class="btn btn-ghost" id="btn-cancel-contact-modal"
              style="width:100%; justify-content:center;">Cancel</button>
          </div>
        </div>
      </div>

      <!-- Department Picker Modal -->
      <div id="dept-modal" class="custom-modal-overlay" style="display:none;">
        <div class="custom-modal-dialog">
          <div class="custom-modal-header">
            <div style="display:flex; align-items:center; gap:8px;">
              <div
                style="width:32px; height:32px; border-radius:50%; background:var(--accent-soft); color:var(--accent); display:flex; align-items:center; justify-content:center;">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                  style="width:16px;height:16px;">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </div>
              <div>
                <div class="custom-modal-title"
                  style="font-family:var(--font-h); font-size:16px; font-weight:700; color:var(--text); line-height:1.2; text-align: left;">
                  Select Department</div>
                <div style="font-size:12px; color:var(--muted); text-align: left;">Choose the target
                  team for this
                  ticket</div>
              </div>
            </div>
            <button type="button" class="custom-modal-close-btn" id="btn-close-dept-modal">✕</button>
          </div>
          <div class="custom-modal-body">
            <div class="dept-picker-layout" id="dept-picker-container">
              <!-- Populated dynamically via JS -->
            </div>
          </div>
          <div class="custom-modal-footer"
            style="padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:center;">
            <button type="button" class="btn btn-ghost" id="btn-cancel-dept-modal"
              style="width:100%; justify-content:center;">Cancel</button>
          </div>
        </div>
      </div>

      <!-- Query Type Picker Modal -->
      <div id="query-type-modal" class="custom-modal-overlay" style="display:none;">
        <div class="custom-modal-dialog">
          <div class="custom-modal-header">
            <div style="display:flex; align-items:center; gap:8px;">
              <div
                style="width:32px; height:32px; border-radius:50%; background:var(--accent-soft); color:var(--accent); display:flex; align-items:center; justify-content:center;">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                  style="width:16px;height:16px;">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="16" x2="12" y2="12" />
                  <line x1="12" y1="8" x2="12.01" y2="8" />
                </svg>
              </div>
              <div>
                <div class="custom-modal-title"
                  style="font-family:var(--font-h); font-size:16px; font-weight:700; color:var(--text); line-height:1.2; text-align: left;">
                  Select Query Type</div>
                <div style="font-size:12px; color:var(--muted); text-align: left;">Select the query type
                  category for
                  this ticket</div>
              </div>
            </div>
            <button type="button" class="custom-modal-close-btn" id="btn-close-query-type-modal">✕</button>
          </div>
          <div class="custom-modal-body">
            <div class="query-picker-layout" id="query-type-picker-container">
              <!-- Populated dynamically via JS -->
            </div>
          </div>
          <div class="custom-modal-footer"
            style="padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:center;">
            <button type="button" class="btn btn-ghost" id="btn-cancel-query-type-modal"
              style="width:100%; justify-content:center;">Cancel</button>
          </div>
          <template id="tmpl-contact-wizard">
            <div class="wiz-container" style="padding: 4px 0;">
              <div class="cust-wiz-steps-bar"
                style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; border-bottom: 1px solid #e5e7eb; padding-bottom: 12px;">
                <div class="cm-wiz-step-item active" data-step="1"
                  style="display: flex; flex-direction: column; align-items: center; flex: 1; cursor: pointer;">
                  <div class="step-circle"
                    style="width: 24px; height: 24px; border-radius: 50%; background: #3b7ef8; color: white; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; border: 2px solid #3b7ef8; transition: all 0.3s ease;">
                    1</div>
                  <span
                    style="font-size: 10px; margin-top: 4px; font-weight: 600; color: #1f2937; transition: all 0.3s ease;">Name</span>
                </div>
                <div style="flex: 1; height: 2px; background: #e5e7eb; margin-bottom: 14px;"></div>
                <div class="cm-wiz-step-item" data-step="2"
                  style="display: flex; flex-direction: column; align-items: center; flex: 1; cursor: pointer;">
                  <div class="step-circle"
                    style="width: 24px; height: 24px; border-radius: 50%; background: #f3f4f6; color: #9ca3af; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; border: 2px solid #e5e7eb; transition: all 0.3s ease;">
                    2</div>
                  <span
                    style="font-size: 10px; margin-top: 4px; font-weight: 500; color: #9ca3af; transition: all 0.3s ease;">Email</span>
                </div>
                <div style="flex: 1; height: 2px; background: #e5e7eb; margin-bottom: 14px;"></div>
                <div class="cm-wiz-step-item" data-step="3"
                  style="display: flex; flex-direction: column; align-items: center; flex: 1; cursor: pointer;">
                  <div class="step-circle"
                    style="width: 24px; height: 24px; border-radius: 50%; background: #f3f4f6; color: #9ca3af; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; border: 2px solid #e5e7eb; transition: all 0.3s ease;">
                    3</div>
                  <span
                    style="font-size: 10px; margin-top: 4px; font-weight: 500; color: #9ca3af; transition: all 0.3s ease;">Phone</span>
                </div>
                <div style="flex: 1; height: 2px; background: #e5e7eb; margin-bottom: 14px;"></div>
                <div class="cm-wiz-step-item" data-step="4"
                  style="display: flex; flex-direction: column; align-items: center; flex: 1; cursor: pointer;">
                  <div class="step-circle"
                    style="width: 24px; height: 24px; border-radius: 50%; background: #f3f4f6; color: #9ca3af; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; border: 2px solid #e5e7eb; transition: all 0.3s ease;">
                    4</div>
                  <span
                    style="font-size: 10px; margin-top: 4px; font-weight: 500; color: #9ca3af; transition: all 0.3s ease;">Details</span>
                </div>
                <div style="flex: 1; height: 2px; background: #e5e7eb; margin-bottom: 14px;"></div>
                <div class="cm-wiz-step-item" data-step="5"
                  style="display: flex; flex-direction: column; align-items: center; flex: 1; cursor: pointer;">
                  <div class="step-circle"
                    style="width: 24px; height: 24px; border-radius: 50%; background: #f3f4f6; color: #9ca3af; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; border: 2px solid #e5e7eb; transition: all 0.3s ease;">
                    5</div>
                  <span
                    style="font-size: 10px; margin-top: 4px; font-weight: 500; color: #9ca3af; transition: all 0.3s ease;">Review</span>
                </div>
              </div>

              <div class="cm-wiz-panel" data-panel="1">
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; text-align:left;">
                  <div>
                    <label
                      style="font-size:11px; font-weight:600; color:#374151; display:block; margin-bottom:4px;">First
                      Name <span style="color:#dc2626;">*</span></label>
                    <input class="cm-first-name form-control" placeholder="First name"
                      style="height:34px; border-radius:6px; font-size:12.5px;" />
                  </div>
                  <div>
                    <label
                      style="font-size:11px; font-weight:600; color:#374151; display:block; margin-bottom:4px;">Last
                      Name</label>
                    <input class="cm-last-name form-control" placeholder="Last name"
                      style="height:34px; border-radius:6px; font-size:12.5px;" />
                  </div>
                </div>
              </div>

              <div class="cm-wiz-panel" data-panel="2" style="display: none;">
                <div class="cust-field" style="text-align:left;">
                  <label
                    style="font-weight: 700; color: #1f2937; font-size: 12.5px; margin-bottom: 6px; display:block;">Add
                    New Email</label>
                  <div style="display: flex; gap: 6px; align-items: center; margin-bottom: 10px;">
                    <input placeholder="Email Address" class="cm-new-email form-control"
                      style="flex: 1; height: 34px; border: 1px solid #d1d5db; border-radius: 6px; padding: 0 10px; font-size: 12.5px;" />
                    <label
                      style="display: inline-flex; align-items: center; gap: 4px; font-size: 11.5px; font-weight: 600; cursor: pointer; margin: 0; user-select: none;">
                      <input type="checkbox" class="cm-new-email-primary" style="width: 14px; height: 14px;" /> Primary
                    </label>
                    <button type="button" class="btn btn-primary btn-sm cm-new-email-add-btn"
                      style="height: 34px; padding: 0 12px; font-size: 11.5px; display: inline-flex; align-items: center; gap: 4px;">+
                      Add</button>
                  </div>
                  <div
                    style="font-weight: 700; color: #1f2937; font-size: 12px; margin-bottom: 6px; border-top: 1px solid #e5e7eb; padding-top: 8px;">
                    Added Emails</div>
                  <div class="cm-emails-list"
                    style="max-height: 140px; overflow-y: auto; display: flex; flex-direction: column; gap: 6px;"></div>
                </div>
              </div>

              <div class="cm-wiz-panel" data-panel="3" style="display: none;">
                <div class="cust-field" style="text-align:left;">
                  <label
                    style="font-weight: 700; color: #1f2937; font-size: 12.5px; margin-bottom: 6px; display:block;">Add
                    New Phone Number</label>
                  <div
                    style="display: flex; flex-direction: column; gap: 6px; margin-bottom: 10px; padding: 8px; border: 1px solid #d1d5db; border-radius: 6px; background: #f9fafb;">
                    <div style="display: flex; gap: 6px; align-items: center;">
                      <input placeholder="Phone Number" class="cm-new-phone form-control"
                        style="flex: 1; height: 34px; border: 1px solid #d1d5db; border-radius: 6px; padding: 0 10px; font-size: 12.5px; background: #fff;" />
                      <button type="button" class="btn btn-primary btn-sm cm-new-phone-add-btn"
                        style="height: 34px; padding: 0 12px; font-size: 11.5px; display: inline-flex; align-items: center; gap: 4px;">+
                        Add</button>
                    </div>
                    <div style="display: flex; gap: 12px; margin-top: 2px;">
                      <label
                        style="display: inline-flex; align-items: center; gap: 4px; font-size: 11px; font-weight: 600; cursor: pointer; margin: 0; user-select: none;">
                        <input type="checkbox" class="cm-new-phone-primary-phone" style="width: 14px; height: 14px;" />
                        Primary Phone
                      </label>
                      <label
                        style="display: inline-flex; align-items: center; gap: 4px; font-size: 11px; font-weight: 600; cursor: pointer; margin: 0; user-select: none;">
                        <input type="checkbox" class="cm-new-phone-primary-mobile" style="width: 14px; height: 14px;" />
                        Primary Mobile
                      </label>
                    </div>
                  </div>
                  <div
                    style="font-weight: 700; color: #1f2937; font-size: 12px; margin-bottom: 6px; border-top: 1px solid #e5e7eb; padding-top: 8px;">
                    Added Phone Numbers</div>
                  <div class="cm-phones-list"
                    style="max-height: 140px; overflow-y: auto; display: flex; flex-direction: column; gap: 6px;"></div>
                </div>
              </div>

              <div class="cm-wiz-panel" data-panel="4" style="display: none;">
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; text-align:left;">
                  <div>
                    <label
                      style="font-size:11px; font-weight:600; color:#374151; display:block; margin-bottom:3px;">Address</label>
                    <select class="cm-address form-control" style="height:34px; border-radius:6px; font-size:12px;">
                      <option value="">-- Select Address --</option>
                    </select>
                  </div>
                  <div>
                    <label
                      style="font-size:11px; font-weight:600; color:#374151; display:block; margin-bottom:3px;">Status</label>
                    <select class="cm-status form-control" style="height:34px; border-radius:6px; font-size:12px;">
                      <option value="Open">Open</option>
                      <option value="Passive">Passive</option>
                      <option value="Do Not Contact">Do Not Contact</option>
                    </select>
                  </div>
                  <div>
                    <label
                      style="font-size:11px; font-weight:600; color:#374151; display:block; margin-bottom:3px;">Designation</label>
                    <select class="cm-designation-select form-control"
                      style="height:34px; border-radius:6px; font-size:12px;">
                      <option value="">-- Select --</option>
                      <option value="CEO">CEO</option>
                      <option value="CTO">CTO</option>
                      <option value="CIO">CIO</option>
                      <option value="IT Director">IT Director</option>
                      <option value="IT Head">IT Head</option>
                      <option value="IT Manager">IT Manager</option>
                      <option value="IT Support">IT Support</option>
                      <option value="Network Engineer">Network Engineer</option>
                      <option value="System Administrator">System Administrator</option>
                      <option value="Purchase Manager">Purchase Manager</option>
                      <option value="Account Manager">Account Manager</option>
                      <option value="Custom">Custom...</option>
                    </select>
                    <input placeholder="Custom Designation" class="cm-designation-custom form-control"
                      style="margin-top: 4px; display: none; height:32px; font-size:12px;" />
                  </div>
                  <div>
                    <label
                      style="font-size:11px; font-weight:600; color:#374151; display:block; margin-bottom:3px;">Department</label>
                    <select class="cm-department-select form-control"
                      style="height:34px; border-radius:6px; font-size:12px;">
                      <option value="">-- Select --</option>
                      <option value="Management">Management</option>
                      <option value="IT">IT</option>
                      <option value="Networking">Networking</option>
                      <option value="Security">Security</option>
                      <option value="Purchasing">Purchasing</option>
                      <option value="Finance">Finance</option>
                      <option value="Operations">Operations</option>
                      <option value="Sales">Sales</option>
                      <option value="Human Resources">Human Resources</option>
                      <option value="Support">Support</option>
                      <option value="Custom">Custom...</option>
                    </select>
                    <input placeholder="Custom Department" class="cm-department-custom form-control"
                      style="margin-top: 4px; display: none; height:32px; font-size:12px;" />
                  </div>
                  <div>
                    <label
                      style="font-size:11px; font-weight:600; color:#374151; display:block; margin-bottom:3px;">Gender</label>
                    <select class="cm-gender form-control" style="height:34px; border-radius:6px; font-size:12px;">
                      <option value="">-- Select --</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label
                      style="font-size:11px; font-weight:600; color:#374151; display:block; margin-bottom:3px;">Date of
                      Birth</label>
                    <input type="date" class="cm-dob form-control"
                      style="height:34px; border-radius:6px; font-size:12px;" />
                  </div>
                  <div style="grid-column:1/-1;">
                    <label
                      style="font-size:11px; font-weight:600; color:#374151; display:block; margin-bottom:3px;">LinkedIn
                      Profile</label>
                    <input placeholder="https://linkedin.com/in/username" class="cm-linkedin form-control"
                      style="height:34px; border-radius:6px; font-size:12px;" />
                  </div>
                  <div style="grid-column:1/-1; display:flex; align-items:center; gap:6px; margin-top:2px;">
                    <input type="checkbox" class="cm-is-primary" style="width: 15px; height: 15px; cursor: pointer;" />
                    <span style="font-size: 12px; color: #374151; font-weight: 500; user-select: none;">Set as Primary
                      Contact</span>
                  </div>
                  <div style="grid-column:1/-1; display:flex; align-items:center; gap:6px;">
                    <input type="checkbox" class="cm-tpoc"
                      style="width: 15px; height: 15px; cursor: pointer; accent-color:#3b7ef8;" />
                    <span style="font-size: 12px; color: #374151; font-weight: 500; user-select: none;">Technical Point
                      of Contact (TPOC/POC)</span>
                  </div>
                </div>
              </div>

              <div class="cm-wiz-panel" data-panel="5" style="display: none;">
                <div class="cm-review-summary" style="padding: 2px 0; text-align:left;"></div>
              </div>

              <div
                style="padding:12px 0 0 0; border-top:1px solid #e5e7eb; margin-top:14px; display:flex; justify-content:space-between; align-items:center;">
                <button type="button" class="btn btn-default btn-sm cm-wiz-cancel-btn">Cancel</button>
                <div style="display: flex; gap: 6px;">
                  <button type="button" class="btn btn-secondary btn-sm cm-wiz-back-btn"
                    style="display: none;">Back</button>
                  <button type="button" class="btn btn-primary btn-sm cm-wiz-next-btn">Next</button>
                  <button type="button" class="btn btn-success btn-sm cm-wiz-save-btn" style="display: none;">✓ Save
                    Contact</button>
                </div>
              </div>
            </div>
          </template>
        </div><!-- /page-new -->
      </div>
    </div>