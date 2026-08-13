<div class="cust-root">
  <div class="cust-wrap">

    <!-- LIST -->
    <div id="cust-list-view">
      <div class="row">
        <div class="col-12">
          <div class="page-title-head d-flex align-items-center">
            <div class="flex-grow-1">
              <h3 class="fs-xl fw-bold m-0" style="font-size: 24px; font-weight: 800;">Customers</h3>
            </div>
            <div class="text-end">
              <ol class="breadcrumb m-0 py-0" style="background-color: transparent;">
                <li class="breadcrumb-item"><a href="javascript: void(0);">CRM</a></li>
                <li class="breadcrumb-item active">Customers</li>
              </ol>
            </div>
          </div>
        </div>
      </div>

      <div class="row mt-3">
        <div class="col-12">
          <div class="controls-wrapper">
            <div class="controls">
              <div class="left-controls">
                <input type="text" class="control-select" id="cust-search" data-table-filter="customer_name"
                  placeholder="Customer Name" />

                <select data-table-filter="account_manager" class="control-select placeholder">
                  <option value="">Account Manager</option>
                </select>

                <select data-table-filter="territory" class="control-select placeholder">
                  <option value="">Territory</option>
                </select>

                <select data-table-filter="customer_group" class="control-select placeholder">
                  <option value="">Customer Group</option>
                </select>
              </div>

              <div class="right-controls">
                <div class="dropdown" id="cust-saved-filters-dropdown"
                  style="display: inline-block; margin-right: 8px;">
                  <button class="btn btn-default btn-sm dropdown-toggle" type="button" data-bs-toggle="dropdown"
                    data-toggle="dropdown" aria-haspopup="true" aria-expanded="false"
                    style="padding: 4px 10px; display: inline-flex; align-items: center; gap: 4px; font-size: 13px; background: white;">
                    <i class="ti ti-bookmark" style="font-size: 14px;"></i>
                    <span class="saved-filter-label">Saved Filters</span>
                  </button>
                  <div class="dropdown-menu dropdown-menu-right"
                    style="min-width: 240px; padding: 12px; border-radius: 8px; box-shadow: var(--cust-shadow-lg); border: 1px solid var(--cust-line);">
                    <div style="margin-bottom: 10px;">
                      <input type="text" class="form-control form-control-sm" id="new-saved-filter-name"
                        placeholder="Filter Name"
                        style="font-size: 12px; margin-bottom: 6px; height: 30px; border-radius: 4px;" />
                      <button class="btn btn-primary btn-xs btn-block" id="btn-save-current-filter"
                        style="width: 100%; font-size: 11px; padding: 4px; border-radius: 4px;">Save Current
                        Filter</button>
                    </div>
                    <div style="border-top: 1px solid var(--cust-line-soft); padding-top: 8px;">
                      <div
                        style="font-size: 11px; font-weight: 700; color: var(--cust-ink-faint); margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.5px;">
                        Saved Filter List</div>
                      <div id="saved-filters-list"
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

                <button class="btn btn-sm btn-primary mr-2" id="cust-new-btn">
                  <i class="fa fa-plus me-1"></i> New Customers
                </button>
                <div class="dropdown d-none" id="actions-dropdown">
                  <button class="btn btn-sm btn-secondary dropdown-toggle" type="button" data-bs-toggle="dropdown"
                    data-toggle="dropdown">
                    Actions
                  </button>
                  <ul class="dropdown-menu">
                    <li><a class="dropdown-item" href="#" data-action="edit">Edit</a></li>
                    <li><a class="dropdown-item" href="#" data-action="assign_to">Assign To</a></li>
                    <li><a class="dropdown-item" href="#" data-action="apply_rule">Apply Rule</a></li>
                    <li><a class="dropdown-item" href="#" data-action="add_tags">Add Tags</a></li>
                    <li><a class="dropdown-item" href="#" data-action="print">Print</a></li>
                    <li><a class="dropdown-item" href="#" data-action="delete">Delete</a></li>
                  </ul>
                </div>
              </div>
            </div>
          </div>

          <div class="table-container mt-2">
            <table id="customersTable" class="customers-table">
              <thead>
                <tr>
                  <th>
                    <input type="checkbox" id="customercheckAll" />
                  </th>
                  <th>Customer Name</th>
                  <th>Status</th>
                  <th>Industry</th>
                  <th>Territory</th>
                  <th>Employees</th>
                  <th>Account Manager</th>
                  <th class="text-center ellipsis" id="count-header" title="0 of 0" style="cursor: default;">
                    <span id="visible-count">0</span> of <span id="total-count">0</span>
                  </th>
                </tr>
              </thead>
              <tbody id="cust-tbody"></tbody>
            </table>
          </div>

          <div class="d-flex justify-content-between align-items-center mt-3" id="cust-pager">
            <div class="list-paging-area d-flex justify-content-between align-items-center w-100">
              <div class="p-2">
                <div class="btn-group">
                  <button type="button" class="btn btn-default1 btn-sm btn-paging" data-value="20">20</button>
                  <button type="button" class="btn btn-default1 btn-sm btn-paging" data-value="100">100</button>
                  <button type="button" class="btn btn-default1 btn-sm btn-paging" data-value="500">500</button>
                  <button type="button" class="btn btn-default1 btn-sm btn-paging" data-value="2500">2500</button>
                </div>
              </div>
              <div class="p-2">
                <button class="btn btn-default1 btn-more btn-sm" id="cust-loadmore">Load More</button>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>

    <!-- DETAIL -->
    <div class="cust-detail" id="cust-detail-view">
      <button class="cust-back" id="cust-back"><i class="ti ti-arrow-left"></i>All customers</button>
      <div class="cust-profile">
        <div class="cust-profile-head">
          <div class="cust-mono-lg" id="cd-mono"></div>
          <div class="cust-profile-id">
            <h2 id="cd-name"></h2>
            <div class="cust-profile-meta" id="cd-meta"></div>
          </div>
          <div class="cust-profile-actions hidden">
            <span class="cust-pill" id="cd-pill"></span>
            <button class="cust-btn cust-btn-ghost cust-edit" id="cd-edit"><i class="ti ti-pencil"></i>Edit</button>
          </div>
        </div>
        <div class="cust-band" id="cd-band" style="display: none;"></div>
      </div>

      <div class="cust-tabs" id="cust-tabs">
        <button class="cust-tab is-on" data-pane="overview">Overview</button>
        <button class="cust-tab" data-pane="contacts">Contacts</button>
        <button class="cust-tab" data-pane="addresses">Addresses</button>
        <button class="cust-tab" data-pane="connections">Connections</button>
        <button class="cust-tab" data-pane="insights">Insights</button>
        <button class="cust-tab" data-pane="renewals">Renewals</button>
        <button class="cust-tab" data-pane="logs">Logs</button>
        <button class="cust-tab" data-pane="more">More</button>
      </div>

      <div class="cust-pane is-on" data-pane="overview">
        <!-- 5-Year Billing Trend -->
        <div class="cust-section-header" style="margin-top: 24px;">
          <i class="ti ti-chart-bar"></i> 5-Year Billing Trend
        </div>
        <div class="cust-five-year-card" id="cd-five-year-billing-block" style="margin-top: 16px;margin-bottom: 16px;">
          <div class="cust-five-year-layout">
            <!-- Left Side: Stats Summary -->
            <div class="cust-five-year-stats" id="cd-five-year-stats">
              <!-- Rendered dynamically -->
            </div>
            <!-- Right Side: Bar Chart -->
            <div class="cust-five-year-chart-container">
              <div id="cd-five-year-billing-chart" class="cust-five-year-chart-wrapper"></div>
            </div>
          </div>
        </div>

        <div class="cust-insights-header" style="margin-bottom: 16px;">
          <div class="cust-insights-filter">
            <label class="cust-fy-label"><i class="ti ti-calendar-stats"></i> Fiscal Year</label>
            <select class="cust-fy-select" id="cd-overview-fy-select"></select>
            <div class="cust-fy-custom" id="cd-overview-fy-custom" style="display:none">
              <div class="cust-fy-date-group">
                <label>From</label>
                <input type="date" id="cd-overview-fy-start" class="cust-fy-date" />
              </div>
              <div class="cust-fy-date-group">
                <label>To</label>
                <input type="date" id="cd-overview-fy-end" class="cust-fy-date" />
              </div>
              <button class="cust-fy-apply" id="cd-overview-fy-apply"><i class="ti ti-check"></i> Apply</button>
            </div>
          </div>
          <div class="cust-insights-period" id="cd-overview-period">Showing: <strong>All time</strong></div>
        </div>
        <div class="cust-section-header">
          <i class="ti ti-dashboard"></i> Account Metrics
        </div>
        <div class="cust-overview-grid" id="cd-overview-grid"></div>


        <!-- Payment Metrics Cards -->
        <div class="cust-section-header" style="margin-top: 24px;">
          <i class="ti ti-timeline"></i> Payment & Billing Cycles
        </div>
        <div class="cust-overview-grid" id="cd-payment-metrics-grid"></div>
        <!-- Charts moved to Overview tab -->
        <div class="cust-cols" id="cd-overview-charts" style="margin-top: 16px;">
          <div class="cust-block" id="cd-brand-block">
            <div class="cust-block-head">
              <h3><i class="ti ti-tag"></i>By Brand</h3>
            </div>
            <div id="cd-brand-chart" class="cust-donut-wrap"></div>
            <div class="cust-chart-total" id="cd-brand-total"></div>
          </div>
          <div class="cust-block" id="cd-group-block">
            <div class="cust-block-head">
              <h3><i class="ti ti-category"></i>By Item Group</h3>
            </div>
            <div id="cd-group-chart" class="cust-donut-wrap"></div>
            <div class="cust-chart-total" id="cd-group-total"></div>
          </div>
        </div>
        <!-- Monthly billing bar chart -->
        <div class="cust-block" id="cd-monthly-block" style="margin-top: 16px;">
          <div class="cust-block-head">
            <h3><i class="ti ti-chart-bar"></i>Month-wise Billing</h3>
          </div>
          <div id="cd-monthly-chart" class="cust-monthly-chart-wrap"></div>
        </div>
      </div>

      <div class="cust-pane" data-pane="contacts">
        <div class="cust-block">
          <div class="cust-block-head">
            <h3><i class="ti ti-users"></i>Contacts</h3><button class="cust-add" id="cd-add-contact"
              title="New Contact"><i class="ti ti-plus"></i></button>
          </div>
          <div class="cust-search-filter" style="margin-bottom: 12px; width: 100%;">
            <i class="ti ti-search"></i>
            <input type="text" id="cd-contacts-search" placeholder="Search contacts..." />
          </div>
          <div id="cd-contacts"></div>
        </div>
      </div>

      <div class="cust-pane" data-pane="addresses">
        <div class="cust-block">
          <div class="cust-block-head">
            <h3><i class="ti ti-map-pin"></i>Addresses</h3><button class="cust-add" id="cd-add-address"
              title="New Address"><i class="ti ti-plus"></i></button>
          </div>
          <div id="cd-addresses"></div>
        </div>
      </div>

      <div class="cust-pane" data-pane="connections">
        <div id="cd-connections"></div>
      </div>
      <div class="cust-pane" data-pane="insights">
        <div id="cd-insights"></div>
      </div>
      <div class="cust-pane" data-pane="renewals">
        <div id="cd-renewals"></div>
      </div>
      <div class="cust-pane" data-pane="logs">
        <div id="cd-logs"></div>
      </div>
      <div class="cust-pane" data-pane="more">
        <div id="cd-more"></div>
      </div>

      <div class="cust-activity-section" id="cd-activity" style="margin-top: 24px;"></div>
    </div>

    <!-- WIZARD -->
    <div class="cust-wiz-view" id="cust-wiz-view">
      <div class="cust-wiz">
        <div class="cust-wiz-head">
          <h2>New customer</h2><button class="cust-x" id="cust-wiz-close"><i class="ti ti-x"></i></button>
        </div>
        <div class="cust-stepper" id="cust-stepper"></div>
        <div class="cust-wiz-body" id="cust-wiz-body"></div>
        <div class="cust-wiz-foot">
          <button class="cust-btn cust-btn-ghost" id="cust-wiz-prev"><i class="ti ti-chevron-left"></i>Back</button>
          <span class="step-n" id="cust-wiz-stepn"></span>
          <button class="cust-btn" id="cust-wiz-next">Continue<i class="ti ti-chevron-right"></i></button>
        </div>
      </div>
    </div>
  </div>

  <!-- MINI DOC MODAL (separate Contact / Address document) -->
  <div class="cust-overlay" id="cust-mini-overlay">
    <div class="cust-mini">
      <div class="cust-mini-head">
        <h2 id="cust-mini-title"></h2><button class="cust-x" id="cust-mini-close"><i class="ti ti-x"></i></button>
      </div>
      <div class="cust-mini-body" id="cust-mini-body"></div>
      <div class="cust-mini-foot">
        <button class="cust-btn cust-btn-ghost" id="cust-mini-cancel">Cancel</button>
        <button class="cust-btn" id="cust-mini-save"><i class="ti ti-check"></i>Save</button>
      </div>
    </div>
  </div>

  <!-- CONTACT WIZARD MODAL -->
  <div class="cust-overlay" id="cust-contact-modal-overlay">
    <div class="cust-mini">
      <div class="cust-mini-head">
        <h2 id="cust-contact-modal-title">New Contact</h2>
        <button class="cust-x" id="cust-contact-modal-close"><i class="ti ti-x"></i></button>
      </div>
      <div class="cust-mini-body" id="cust-contact-modal-body" style="padding-top: 12px;">
        <!-- Wizard step bar indicator -->
        <div class="cust-wiz-steps-bar"
          style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; border-bottom: 1px solid var(--cust-line-soft); padding-bottom: 15px;">
          <div class="cm-wiz-step-item active" data-step="1"
            style="display: flex; flex-direction: column; align-items: center; flex: 1;">
            <div class="step-circle"
              style="width: 24px; height: 24px; border-radius: 50%; background: var(--cust-primary); color: white; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; border: 2px solid var(--cust-primary); transition: all 0.3s ease;">
              1</div>
            <span
              style="font-size: 10px; margin-top: 4px; font-weight: 600; color: var(--cust-ink); transition: all 0.3s ease;">Name</span>
          </div>
          <div style="flex: 1; height: 2px; background: var(--cust-line-soft); margin-bottom: 14px;"></div>
          <div class="cm-wiz-step-item" data-step="2"
            style="display: flex; flex-direction: column; align-items: center; flex: 1;">
            <div class="step-circle"
              style="width: 24px; height: 24px; border-radius: 50%; background: var(--cust-surface-2); color: var(--cust-ink-faint); display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; border: 2px solid var(--cust-line); transition: all 0.3s ease;">
              2</div>
            <span
              style="font-size: 10px; margin-top: 4px; font-weight: 500; color: var(--cust-ink-faint); transition: all 0.3s ease;">Email</span>
          </div>
          <div style="flex: 1; height: 2px; background: var(--cust-line-soft); margin-bottom: 14px;"></div>
          <div class="cm-wiz-step-item" data-step="3"
            style="display: flex; flex-direction: column; align-items: center; flex: 1;">
            <div class="step-circle"
              style="width: 24px; height: 24px; border-radius: 50%; background: var(--cust-surface-2); color: var(--cust-ink-faint); display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; border: 2px solid var(--cust-line); transition: all 0.3s ease;">
              3</div>
            <span
              style="font-size: 10px; margin-top: 4px; font-weight: 500; color: var(--cust-ink-faint); transition: all 0.3s ease;">Phone</span>
          </div>
          <div style="flex: 1; height: 2px; background: var(--cust-line-soft); margin-bottom: 14px;"></div>
          <div class="cm-wiz-step-item" data-step="4"
            style="display: flex; flex-direction: column; align-items: center; flex: 1;">
            <div class="step-circle"
              style="width: 24px; height: 24px; border-radius: 50%; background: var(--cust-surface-2); color: var(--cust-ink-faint); display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; border: 2px solid var(--cust-line); transition: all 0.3s ease;">
              4</div>
            <span
              style="font-size: 10px; margin-top: 4px; font-weight: 500; color: var(--cust-ink-faint); transition: all 0.3s ease;">Details</span>
          </div>
          <div style="flex: 1; height: 2px; background: var(--cust-line-soft); margin-bottom: 14px;"></div>
          <div class="cm-wiz-step-item" data-step="5"
            style="display: flex; flex-direction: column; align-items: center; flex: 1;">
            <div class="step-circle"
              style="width: 24px; height: 24px; border-radius: 50%; background: var(--cust-surface-2); color: var(--cust-ink-faint); display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; border: 2px solid var(--cust-line); transition: all 0.3s ease;">
              5</div>
            <span
              style="font-size: 10px; margin-top: 4px; font-weight: 500; color: var(--cust-ink-faint); transition: all 0.3s ease;">Review</span>
          </div>
        </div>

        <!-- Step 1 Panel: Name -->
        <div class="cm-wiz-panel" data-panel="1">
          <div class="cust-field-row">
            <div class="cust-field">
              <label>First Name <span class="req">*</span></label>
              <input id="cm-first-name" placeholder="First name" />
            </div>
            <div class="cust-field">
              <label>Last Name</label>
              <input id="cm-last-name" placeholder="Last name" />
            </div>
          </div>
        </div>

        <!-- Step 2 Panel: Email -->
        <div class="cm-wiz-panel" data-panel="2" style="display: none;">
          <div class="cust-field">
            <label style="font-weight: 700; color: var(--cust-ink); font-size: 13.5px; margin-bottom: 6px;">Add New
              Email</label>
            <div style="display: flex; gap: 8px; align-items: center; margin-bottom: 12px;">
              <input id="cm-new-email" placeholder="Email Address"
                style="flex: 1; height: 38px; border: 1px solid var(--cust-line); border-radius: 8px; padding: 0 12px; font-size: 13px;" />
              <label
                style="display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 600; cursor: pointer; margin: 0; user-select: none;">
                <input type="checkbox" id="cm-new-email-primary" style="width: 15px; height: 15px;" /> Primary
              </label>
              <button type="button" class="cust-btn" id="cm-new-email-add-btn"
                style="height: 38px; padding: 0 14px; font-size: 12px; display: inline-flex; align-items: center; gap: 4px;"><i
                  class="ti ti-plus"></i> Add</button>
            </div>
            <div
              style="font-weight: 700; color: var(--cust-ink); font-size: 13px; margin-bottom: 6px; border-top: 1px solid var(--cust-line-soft); padding-top: 10px;">
              Added Emails</div>
            <div id="cm-emails-list"
              style="max-height: 220px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px;"></div>
          </div>
        </div>

        <!-- Step 3 Panel: Phone -->
        <div class="cm-wiz-panel" data-panel="3" style="display: none;">
          <div class="cust-field">
            <label style="font-weight: 700; color: var(--cust-ink); font-size: 13.5px; margin-bottom: 6px;">Add New
              Phone Number</label>
            <div
              style="display: flex; flex-direction: column; gap: 8px; margin-bottom: 12px; padding: 10px; border: 1px solid var(--cust-line); border-radius: 8px; background: var(--cust-surface-2);">
              <div style="display: flex; gap: 8px; align-items: center;">
                <input id="cm-new-phone" placeholder="Phone Number"
                  style="flex: 1; height: 38px; border: 1px solid var(--cust-line); border-radius: 8px; padding: 0 12px; font-size: 13px; background: var(--cust-surface);" />
                <button type="button" class="cust-btn" id="cm-new-phone-add-btn"
                  style="height: 38px; padding: 0 14px; font-size: 12px; display: inline-flex; align-items: center; gap: 4px;"><i
                    class="ti ti-plus"></i> Add</button>
              </div>
              <div style="display: flex; gap: 16px; margin-top: 2px;">
                <label
                  style="display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 600; cursor: pointer; margin: 0; user-select: none;">
                  <input type="checkbox" id="cm-new-phone-primary-phone" style="width: 15px; height: 15px;" /> Primary
                  Phone
                </label>
                <label
                  style="display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 600; cursor: pointer; margin: 0; user-select: none;">
                  <input type="checkbox" id="cm-new-phone-primary-mobile" style="width: 15px; height: 15px;" /> Primary
                  Mobile
                </label>
              </div>
            </div>
            <div
              style="font-weight: 700; color: var(--cust-ink); font-size: 13px; margin-bottom: 6px; border-top: 1px solid var(--cust-line-soft); padding-top: 10px;">
              Added Phone Numbers</div>
            <div id="cm-phones-list"
              style="max-height: 220px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px;"></div>
          </div>
        </div>

        <!-- Step 4 Panel: Details -->
        <div class="cm-wiz-panel" data-panel="4" style="display: none;">
          <div class="cust-field-row">
            <div class="cust-field">
              <label>Address</label>
              <select id="cm-address">
                <option value="">-- Select Address --</option>
              </select>
              <input type="hidden" id="cm-company-name" />
            </div>
          </div>
          <div class="cust-field-row" style="margin-top: 8px;">
            <div class="cust-field">
              <label>Designation <span class="req">*</span></label>
              <select id="cm-designation-select">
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
              <input id="cm-designation-custom" placeholder="Enter Custom Designation"
                style="margin-top: 6px; display: none;" />
              <input type="hidden" id="cm-designation" />
            </div>
            <div class="cust-field">
              <label>Department <span class="req">*</span></label>
              <select id="cm-department-select">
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
              <input id="cm-department-custom" placeholder="Enter Custom Department"
                style="margin-top: 6px; display: none;" />
              <input type="hidden" id="cm-department" />
            </div>
          </div>
          <div class="cust-field-row" style="margin-top: 8px;">
            <div class="cust-field">
              <label>Status</label>
              <select id="cm-status">
                <option value="Open">Open</option>
                <option value="Passive">Passive</option>
                <option value="Do Not Contact">Do Not Contact</option>
              </select>
            </div>
            <div class="cust-field">
              <label>Gender <span class="req">*</span></label>
              <select id="cm-gender">
                <option value="">-- Select --</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>
          <div class="cust-field-row" style="margin-top: 8px;">
            <div class="cust-field">
              <label>Date of Birth</label>
              <input id="cm-dob" type="date" />
            </div>
            <div class="cust-field">
              <label>LinkedIn Profile</label>
              <input id="cm-linkedin" placeholder="https://linkedin.com/in/username" />
            </div>
          </div>
          <div class="cust-field" style="margin-top: 12px;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <input type="checkbox" id="cm-is-primary" style="width: 16px; height: 16px; cursor: pointer;" />
              <span style="font-size: 13px; color: var(--cust-ink-soft); font-weight: 500; user-select: none;">Set as
                Primary Contact</span>
            </div>
          </div>
        </div>

        <!-- Step 5 Panel: Review -->
        <div class="cm-wiz-panel" data-panel="5" style="display: none;">
          <div id="cm-review-summary" style="padding: 4px 0;"></div>
        </div>

        <input type="hidden" id="cm-contact-id" value="" />
      </div>
      <div class="cust-mini-foot" style="display: flex; justify-content: space-between; align-items: center;">
        <button class="cust-btn cust-btn-ghost" id="cust-contact-modal-cancel">Cancel</button>
        <div style="display: flex; gap: 8px;">
          <button class="cust-btn cust-btn-ghost" id="cust-contact-modal-back" style="display: none;">Back</button>
          <button class="cust-btn" id="cust-contact-modal-next">Next</button>
          <button class="cust-btn" id="cust-contact-modal-save" style="display: none;"><i class="ti ti-check"></i>Save
            Contact</button>
        </div>
      </div>
    </div>
  </div>

  <!-- ADDRESS WIZARD MODAL -->
  <div class="cust-overlay" id="cust-address-modal-overlay">
    <div class="cust-mini">
      <div class="cust-mini-head">
        <h2 id="cust-address-modal-title">New Address</h2>
        <button class="cust-x" id="cust-address-modal-close"><i class="ti ti-x"></i></button>
      </div>
      <div class="cust-mini-body" id="cust-address-modal-body" style="padding-top: 12px;">
        <!-- Wizard step bar indicator -->
        <div class="addr-wiz-steps-bar"
          style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; border-bottom: 1px solid var(--cust-line-soft); padding-bottom: 15px;">
          <div class="am-wiz-step-item active" data-step="1"
            style="display: flex; flex-direction: column; align-items: center; flex: 1;">
            <div class="step-circle"
              style="width: 24px; height: 24px; border-radius: 50%; background: var(--cust-primary); color: white; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; border: 2px solid var(--cust-primary); transition: all 0.3s ease;">
              1</div>
            <span
              style="font-size: 10px; margin-top: 4px; font-weight: 600; color: var(--cust-ink); transition: all 0.3s ease;">Type</span>
          </div>
          <div style="flex: 1; height: 2px; background: var(--cust-line-soft); margin-bottom: 14px;"></div>
          <div class="am-wiz-step-item" data-step="2"
            style="display: flex; flex-direction: column; align-items: center; flex: 1;">
            <div class="step-circle"
              style="width: 24px; height: 24px; border-radius: 50%; background: var(--cust-surface-2); color: var(--cust-ink-faint); display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; border: 2px solid var(--cust-line); transition: all 0.3s ease;">
              2</div>
            <span
              style="font-size: 10px; margin-top: 4px; font-weight: 500; color: var(--cust-ink-faint); transition: all 0.3s ease;">Address
              Lines</span>
          </div>
          <div style="flex: 1; height: 2px; background: var(--cust-line-soft); margin-bottom: 14px;"></div>
          <div class="am-wiz-step-item" data-step="3"
            style="display: flex; flex-direction: column; align-items: center; flex: 1;">
            <div class="step-circle"
              style="width: 24px; height: 24px; border-radius: 50%; background: var(--cust-surface-2); color: var(--cust-ink-faint); display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; border: 2px solid var(--cust-line); transition: all 0.3s ease;">
              3</div>
            <span
              style="font-size: 10px; margin-top: 4px; font-weight: 500; color: var(--cust-ink-faint); transition: all 0.3s ease;">Tax
              & Prefs</span>
          </div>
          <div style="flex: 1; height: 2px; background: var(--cust-line-soft); margin-bottom: 14px;"></div>
          <div class="am-wiz-step-item" data-step="4"
            style="display: flex; flex-direction: column; align-items: center; flex: 1;">
            <div class="step-circle"
              style="width: 24px; height: 24px; border-radius: 50%; background: var(--cust-surface-2); color: var(--cust-ink-faint); display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; border: 2px solid var(--cust-line); transition: all 0.3s ease;">
              4</div>
            <span
              style="font-size: 10px; margin-top: 4px; font-weight: 500; color: var(--cust-ink-faint); transition: all 0.3s ease;">Review</span>
          </div>
        </div>

        <!-- Step 1 Panel: Type -->
        <div class="am-wiz-panel" data-panel="1">
          <div class="cust-field-row">
            <div class="cust-field">
              <label>Address Title <span class="req">*</span></label>
              <input id="am-address-title" placeholder="e.g. Head Office" />
            </div>
            <div class="cust-field">
              <label>Address Type <span class="req">*</span></label>
              <select id="am-address-type">
                <option value="Billing">Billing</option>
                <option value="Shipping">Shipping</option>
                <option value="Office">Office</option>
                <option value="Personal">Personal</option>
                <option value="Plant">Plant</option>
                <option value="Warehouse">Warehouse</option>
                <option value="Postal">Postal</option>
                <option value="Sub-contracting">Sub-contracting</option>
                <option value="Subsidiary">Subsidiary</option>
                <option value="Others">Others</option>
              </select>
            </div>
          </div>
        </div>

        <!-- Step 2 Panel: Lines -->
        <div class="am-wiz-panel" data-panel="2" style="display: none;">
          <div class="cust-field">
            <label>Address Line 1 <span class="req">*</span></label>
            <input id="am-address-line1" placeholder="Street Address, PO Box" />
          </div>
          <div class="cust-field" style="margin-top: 8px;">
            <label>Address Line 2</label>
            <input id="am-address-line2" placeholder="Apartment, suite, unit, building, floor, etc." />
          </div>
          <div class="cust-field-row" style="margin-top: 8px;">
            <div class="cust-field">
              <label>City <span class="req">*</span></label>
              <input id="am-city" placeholder="City" />
            </div>
            <div class="cust-field">
              <label>State</label>
              <input id="am-state" placeholder="State" />
            </div>
          </div>
          <div class="cust-field-row" style="margin-top: 8px;">
            <div class="cust-field">
              <label>Country <span class="req">*</span></label>
              <input id="am-country" placeholder="Country" value="India" />
            </div>
            <div class="cust-field">
              <label>Pincode</label>
              <input id="am-pincode" placeholder="Pincode" />
            </div>
          </div>
        </div>

        <!-- Step 3 Panel: Contact & Flags -->
        <div class="am-wiz-panel" data-panel="3" style="display: none;">
          <div class="cust-field-row">
            <div class="cust-field">
              <label>GSTIN</label>
              <input id="am-gstin" placeholder="e.g. 07AAAAA1111A1Z1" />
            </div>
            <div class="cust-field">
              <label>GST Category</label>
              <select id="am-gst-category">
                <option value="">-- Select GST Category --</option>
                <option value="Registered Regular">Registered Regular</option>
                <option value="Registered Composition">Registered Composition</option>
                <option value="Unregistered">Unregistered</option>
                <option value="SEZ">SEZ</option>
                <option value="Overseas">Overseas</option>
                <option value="Deemed Export">Deemed Export</option>
                <option value="UIN Holders">UIN Holders</option>
                <option value="Tax Deductor">Tax Deductor</option>
              </select>
            </div>
          </div>
          <div class="cust-field-row" style="margin-top: 8px;">
            <div class="cust-field">
              <label>Tax Category</label>
              <select id="am-tax-category">
                <option value="">-- Select Tax Category --</option>
              </select>
            </div>
          </div>
          <div style="margin-top: 12px; display: flex; flex-direction: column; gap: 8px;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <input type="checkbox" id="am-is-primary-billing" style="width: 16px; height: 16px; cursor: pointer;" />
              <span style="font-size: 13px; color: var(--cust-ink-soft); font-weight: 500; user-select: none;">Preferred
                Billing Address</span>
            </div>
            <div style="display: flex; align-items: center; gap: 8px;">
              <input type="checkbox" id="am-is-primary-shipping" style="width: 16px; height: 16px; cursor: pointer;" />
              <span style="font-size: 13px; color: var(--cust-ink-soft); font-weight: 500; user-select: none;">Preferred
                Shipping Address</span>
            </div>
            <div style="display: flex; align-items: center; gap: 8px;">
              <input type="checkbox" id="am-disabled" style="width: 16px; height: 16px; cursor: pointer;" />
              <span
                style="font-size: 13px; color: var(--cust-ink-soft); font-weight: 500; user-select: none;">Disabled</span>
            </div>
          </div>
        </div>

        <!-- Step 4 Panel: Review -->
        <div class="am-wiz-panel" data-panel="4" style="display: none;">
          <div id="am-review-summary"
            style="border: 1px solid var(--cust-line); border-radius: 8px; padding: 12px; background: var(--cust-surface-2); font-size: 13px; overflow-y: auto;">
          </div>
        </div>

        <input type="hidden" id="am-address-id" value="" />
      </div>
      <div class="cust-mini-foot" style="display: flex; justify-content: space-between; align-items: center;">
        <button class="cust-btn cust-btn-ghost" id="cust-address-modal-cancel">Cancel</button>
        <div style="display: flex; gap: 8px;">
          <button class="cust-btn cust-btn-ghost" id="cust-address-modal-back" style="display: none;">Back</button>
          <button class="cust-btn" id="cust-address-modal-next">Next</button>
          <button class="cust-btn" id="cust-address-modal-save" style="display: none;"><i class="ti ti-check"></i>Save
            Address</button>
        </div>
      </div>
    </div>
  </div>
</div>