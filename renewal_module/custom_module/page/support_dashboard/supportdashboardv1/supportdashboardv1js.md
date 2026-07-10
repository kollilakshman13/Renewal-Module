
frappe.pages['support-dashboard'].on_page_load = function (wrapper) {
    new SupportDashboard(wrapper);
};

// };
frappe.pages['support-dashboard'].on_page_show = function (wrapper) {
    //console.log("🔄 Tickets page showing", wrapper);
    const pageWrapper = wrapper || $(".page")[0] || document.body;
    const ensureSupportLayoutLoaded = (cb) => {
        if (typeof loadSupportLayout === "function") return cb();
        frappe.require(["/assets/renewal_module/js/issue_themes/support_layout2.js"], () => {
            setTimeout(cb, 10);
        });
        frappe.require([
            "/assets/renewal_module/css/issue_themes/support_theme2.css",
        ]);
    };
    ensureSupportLayoutLoaded(() => {
        loadSupportLayout(pageWrapper, () => {
            if (!frappe.support_dashboard_page || frappe.support_dashboard_page.wrapper !== pageWrapper) {
                frappe.support_dashboard_page = new SupportDashboard(pageWrapper);
            }
            frappe.support_dashboard_page.render();
        });
    });
};

class SupportDashboard {
    constructor(wrapper) {
        this.wrapper = wrapper;
        this.page = frappe.ui.make_app_page({
            parent: wrapper,
            title: 'Support Dashboard',
            single_column: true
        });
    }
    render() {
        const $content = $("#support-page-content");
        if (!$content.length) {
            console.error("❌ support-page-content not found");
            return;
        }
        $content.empty().append(frappe.render_template("support_dashboard", {}));
        this.setActiveSidebar();

        // Initialize visual dashboard elements and charts
        if (window.buildHeatmap) window.buildHeatmap();
        if (window.buildWeeklyBar) window.buildWeeklyBar();
        if (window.buildMonthlyStack) window.buildMonthlyStack();
        if (window.buildSLABreachBar) window.buildSLABreachBar();
        if (window.buildTechDailyBar) window.buildTechDailyBar();
    }

    setActiveSidebar() {
        const route = frappe.get_route();
        const baseRoute = route[0]; // "support-dashboard"

        // Reset states - use new class names
        $(".side-nav-link").removeClass("active-menu");
        $(".side-nav-item").removeClass("active-menu-item");
        $(".menu-parent").removeClass("active");

        // Use data-page for reliable matching
        $(".side-nav-link[data-page]").each((index, element) => {
            const $link = $(element);
            const linkPage = $link.data("page");
            if (!linkPage) return;

            if (linkPage === baseRoute) {
                // Highlight the current link
                $link.addClass("active-menu");

                // Mark the item as active
                const $item = $link.closest(".side-nav-item");
                $item.addClass("active-menu-item");

                // Open all parent menus
                const $parent = $link.closest(".menu-parent");
                if ($parent.length) {
                    $parent.addClass("active");

                    // Also open any ancestor menus
                    $parent.closest(".sub-menu").each((idx, el) => {
                        const $ancestor = $(el).closest(".menu-parent");
                        if ($ancestor.length) {
                            $ancestor.addClass("active");
                        }
                    });
                }
            }
        });
        if (window.syncSupportSidebarArrows) {
            window.syncSupportSidebarArrows();
        }
    }



    fetch_ticket_counts() {
        frappe.call({
            method: "renewal_module.custom_module.page.support_dashboard.support_dashboard.get_ticket_counts",
            callback: (r) => {
                if (!r.message) return;

                const data = r.message;
                console.log("fetch tickets", data);

                this.is_tech_support = data.is_tech_support;
                this.current_user = data.current_user;

                this.render_kpis(data);
            }
        });
    }

    render_kpis(data) {
        const kpiContainer = document.getElementById("kpi-container");
        kpiContainer.innerHTML = "";

        const STATUS_CONFIG = {
            "Open": { icon: "🎫", label: "My Tickets" },
            "Created": { icon: "✏️", label: "Created" },
            "Resolved": { icon: "✅", label: "Resolved" },
            "Client Input Pending": { icon: "⏳", label: "Client Input Pending" },
            "OEM Escalated": { icon: "⏸️", label: "OEM Escalated" },
            "Closed": { icon: "🔒", label: "Closed" },
            "Overdue": { icon: "⚠️", label: "Overdue" }
        };

        Object.keys(STATUS_CONFIG).forEach(status => {
            const count = data[status];
            if (count === undefined) return; // skip missing statuses

            const { icon, label } = STATUS_CONFIG[status];

            const kpi = document.createElement("div");
            kpi.className = "kpi ticket-status-card";
            kpi.setAttribute("data-status", status);

            kpi.innerHTML = `
            <div class="kpi-icon">${icon}</div>
            <div>
                <div class="kpi-num">${count}</div>
                <div class="kpi-label">${label}</div>
            </div>
        `;

            kpiContainer.appendChild(kpi);
        });

        this.bindCardClickEvents();
    }

    bindCardClickEvents() {
        const wrapper = this.page.wrapper[0] || this.page.wrapper;
        wrapper.querySelectorAll('.ticket-status-card').forEach(card => {
            card.addEventListener('click', () => {
                const status = card.getAttribute('data-status');
                let url = `/app/ticket-list?status=${encodeURIComponent(status)}`;

                // For "Created" status with tech support, use issue owner filter.
                if (status === "Created" && this.is_tech_support && this.current_user) {
                    const filters = encodeURIComponent(JSON.stringify([
                        ["Issue", "owner", "=", this.current_user]
                    ]));
                    url = `/app/ticket-list?status=${encodeURIComponent(status)}&filters=${filters}`;
                }
                // For other statuses, tech support users should see only their assigned tickets.
                else if (this.is_tech_support && this.current_user) {
                    url = `/app/ticket-list?status=${encodeURIComponent(status)}&working_agent=${encodeURIComponent(this.current_user)}`;
                }

                window.location.href = url;
            });
        });
    }

    loadIssue() {
        const me = this;
        me.start = 0;
        me.limit = 5;

        if (!$("#issue-list").length) {
            //console.warn("#issue-list not found");
            return;
        }

        const getStatusClass = (status) => {

            switch (status) {
                case "Open": return "bg-warning-subtle text-warning";
                case "Closed": return "bg-success-subtle text-success";
                case "Resolved": return "bg-info-subtle text-info";
                case "Cancelled": return "bg-danger-subtle text-danger";
                case "Overdue": return "bg-danger-subtle text-danger";
                case "Client Input Pending": return "bg-primary-subtle text-primary";
                case "OEM Escalated": return "bg-secondary-subtle text-secondary";
                case "Created": return "bg-primary-subtle text-primary";
                case "Assigned": return "bg-info-subtle text-info";
                default: return "bg-secondary-subtle text-secondary";
            }

        };

        const getPriorityClass = (priority) => {
            switch (priority) {
                case "High": return "bg-danger-subtle text-danger";
                case "Medium": return "bg-warning-subtle text-info";
                case "Low": return "bg-success-subtle text-warning";
                default: return "bg-secondary-subtle text-secondary";
            }

        }

        function buildSLAFilters() {
            const today = frappe.datetime.get_today();
            return encodeURIComponent(JSON.stringify([
                ["Issue", "resolution_by", ">=", `${today} 00:00:00`],
                ["Issue", "resolution_by", "<=", `${today} 23:59:59`],
                ["Issue", "status", "!=", "Closed"]
            ]));
        }

        function buildSLAUrl() {
            const filters = buildSLAFilters();
            let url = `/app/ticket-list?filters=${filters}`;
            if (!frappe.user_roles.includes("System Manager")) {
                url += `&working_agent=${encodeURIComponent(frappe.session.user)}`;
            }
            return url;
        }

        const loadIssues = (append = false) => {
            frappe.call({
                method: "renewal_module.custom_module.page.support_dashboard.support_dashboard.get_todays_sla_issues",
                args: {
                    start: me.start,
                    limit: me.limit
                },
                callback: function (r) {
                    const data = r.message?.data || [];
                    const totalCount = r.message?.total_count || 0;

                    if (!append) $("#issue-list").empty();

                    if (!data.length) {
                        $("#issue-list").html(
                            `<p class="text-center text-muted mt-3">No issues found</p>`
                        );
                        $("#issue-load-more").addClass("hidden");
                        return;
                    }

                    data.forEach(issue => {
                        const row = `
							<div class="new-row">
								<a href="/app/ticket-list/${issue.name}" class="text-decoration-none">
									${issue.subject ? `<p class="mb-0 fw-semibold ellipsis">${issue.subject}</p>` : ''}
								</a>	
								<div class="d-flex justify-content-between align-items-center mb-1">
									<a href="/app/ticket-list/${issue.name}" class="text-decoration-none">
										<p class="mb-0 fw-semibold">${issue.name}</p>
									</a>
									<span class="badge1 ${getStatusClass(issue.status)}">${issue.status}</span>
								</div>
								<div class="d-flex justify-content-between align-items-center mb-1 gap-1">
									${issue.customer ? `<p class="ellipsis mb-0">${issue.customer}</p>` : ''}
									${issue.priority ? `<span class="badge1 ${getPriorityClass(issue.priority)}">${issue.priority}</span>` : ''}
								</div>
								${issue.working_agent ? `<span class="text-info ellipsis">${issue.working_agent}</span>` : ''}
							</div>
						`;
                        $("#issue-list").append(row);
                    });

                    me.start += me.limit;
                    $("#today-tickets-count").text(totalCount);

                    if (me.start <= totalCount) {
                        $("#issue-load-more").show();
                    } else {
                        $("#issue-load-more").hide();
                    }
                }
            });
        };

        loadIssues(false);

        $(".issue-card-header").off("click").on("click", () => {
            window.location.href = buildSLAUrl();
        });

        $("#issue-load-more").off("click").on("click", () => {
            window.location.href = buildSLAUrl();
        });
    }

    loadTasks() {
        const me = this;
        me.task_start = 0;
        me.task_limit = 5;

        if (!$("#task-list").length) {
            //console.warn("#task-list not found");
            return;
        }

        const getStatusClass = (status) => {
            switch (status) {
                case "Open": return "bg-warning-subtle text-warning";
                case "Completed": return "bg-success-subtle text-success";
                case "Cancelled": return "bg-danger-subtle text-danger";
                case "Pending Review": return "bg-info-subtle text-info";
                case "Overdue": return "bg-danger-subtle text-danger";
                case "Working": return "bg-primary-subtle text-primary";
                case "Template": return "bg-primary-subtle text-primary";
                default: return "bg-secondary-subtle text-secondary";
            }
        };

        const getPriorityClass = (priority) => {
            switch (priority) {
                case "High": return "bg-danger-subtle text-danger";
                case "Medium": return "bg-warning-subtle text-warning";
                case "Low": return "bg-success-subtle text-success";
                default: return "bg-secondary-subtle text-secondary";
            }

        };

        function buildTaskFilters() {
            let params = [];
            params.push(`status=${encodeURIComponent("Open")}`);

            if (!frappe.user_roles.includes("System Manager")) {
                params.push(`user=${encodeURIComponent(frappe.session.user)}`);
            }
            return params.join("&");
        }


        const loadTask = (append = false) => {
            frappe.call({
                method: "renewal_module.custom_module.page.support_dashboard.support_dashboard.todays_due_tasks",
                args: {
                    start: me.task_start,
                    limit: me.task_limit
                },
                callback: function (r) {
                    const data = r.message?.data || [];
                    //console.log("today task list", data);
                    const totalCount = r.message?.total_count || 0;

                    if (!append) $("#task-list").empty();

                    if (!data.length) {
                        $("#task-list").html(
                            `<p class="text-center text-muted mt-3">No tasks found</p>`
                        );
                        $("#task-load-more").addClass("hidden");
                        $("#today-task-count").text(0);
                        return;
                    }

                    data.forEach(t => {
                        const row = `
                        <div class="new-row">
							<div>
								<!-- Subject -->
								<a href="/app/tasks/${t.name}" class="text-decoration-none">
									${t.subject ? `<p class="mb-0 fw-semibold ellipsis" title="${t.subject}">${t.subject}</p>` : ''}
								</a>
							</div>
                            <div class="d-flex justify-content-between align-items-center gap-1 mb-1">
								<a href="/app/tasks/${t.name}" class="text-decoration-none">
									<p class="mb-0">${t.name}</p>
								</a>
								<span class="badge1 ${getStatusClass(t.status)}">Open</span>
							</div>
							<div class="d-flex justify-content-between align-items-center gap-1">
								${t.due_date ? `<p class="mb-0 small text-danger">${me.formatDateDMY(t.due_date)}</p>` : ''}
								<!-- Priority -->
								${t.priority ? `<span class="badge1 ${getPriorityClass(t.priority)} small">${t.priority}</span>` : ''}
							</div>
                        </div>
                    `;
                        $("#task-list").append(row);
                    });

                    me.task_start += me.task_limit;
                    $("#today-task-count").text(totalCount);

                    if (me.task_start <= totalCount) {
                        $("#task-load-more").show();
                    } else {
                        $("#task-load-more").hide();
                    }
                }
            });
        };

        loadTask(false);

        $(".task-card-header").off("click").on("click", () => {
            const filters = buildTaskFilters();
            window.location.href = `/app/tasks?${filters}`;
            //window.location.href = `/app/tasks?user=ajay.p%4064network.com&status=Open`;
        });

        $("#task-load-more").off("click").on("click", () => {
            const filters = buildTaskFilters();
            window.location.href = `/app/tasks?${filters}`;
        });

    }

    formatDateDMY(dateStr) {
        if (!dateStr) return "";

        // Expecting yyyy-mm-dd
        const parts = dateStr.split("-");
        if (parts.length !== 3) return dateStr;

        const [yyyy, mm, dd] = parts;
        return `${dd}-${mm}-${yyyy}`;
    }

    loadCalls() {
        const me = this;

        // ✅ Initialize pagination
        me.call_start = 0;
        me.call_limit = 5;

        // ✅ Ensure container exists
        if (!$("#call-list").length) {
            //console.warn("#call-list container not found in DOM!");
            return;
        }

        // Helper for status badge1 styling
        const getStatusbadge1 = (status) => {
            switch (status) {
                case "Held": return "bg-warning-subtle text-warning";
                case "scheduled": return "bg-success-subtle text-success";
                case "Cancelled": return "bg-danger-subtle text-danger";
                default: return "bg-secondary-subtle text-secondary";
            }
        };

        function buildCallFilters() {
            const filters = [
                ["Call List", "start_date", "timespan", "today"]
            ];
            return `filters=${encodeURIComponent(JSON.stringify(filters))}`;
        }



        // ✅ Define the loader
        const loadCall = (append = false) => {
            //console.log("Fetching calls:", me.task_start, me.task_limit);

            frappe.call({
                method: "renewal_module.custom_module.page.support_dashboard.support_dashboard.today_calls",
                args: {
                    start: me.call_start,
                    limit: me.call_limit
                },
                callback: (r) => {
                    //console.log("today call list", r.message);
                    if (r.message && r.message.data && r.message.data.length) {
                        const tasks = r.message.data;
                        const totalCount = r.message.total_count || 0;

                        if (!append) $("#call-list").empty();

                        tasks.forEach(t => {
                            const row = `
									<div class="new-row">
										<div>
											<a href="/app/call-lists/${t.name}" class="text-decoration-none">
											 <p class="mb-0 ellipsis fw-semibold" title="${t.subject}">${t.subject}</p>
											</a>
										</div>
										
										<div class="d-flex justify-content-between align-items-center mb-1 gap-1">
											<a href="/app/call-lists/${t.name}" class="text-decoration-none">
												<p class="mb-0 fw-semibold">${t.name}</p>
											</a>
											<span class="badge1 ${getStatusbadge1(t.status)}">${t.status}</span>
										</div>
										<div class="d-flex justify-content-between align-items-center mb-1 gap-1">
										${t.name1 ? `<p class="mb-0 text-muted ellipsis">${t.name1}</p>` : ''}
										</div>
										
										<div class="d-flex justify-content-between align-items-center mb-1 gap-1">
										${t.start_date ? `<span class="text-info">${me.formatDateDMY(t.start_date)} ${t.start_timing || ""}</span>` : ''}
										${t.end_date ? `<span class="text-success">${me.formatDateDMY(t.end_date)} ${t.end_timing || ""}</span>` : ''}
										</div>
										
									</div>
								`;
                            $("#call-list").append(row);
                        });

                        // ✅ Update pagination state
                        me.task_start += me.task_limit;

                        // ✅ Update total count
                        $("#today-call-count").text(totalCount);

                        // ✅ Show/hide Load More button
                        if (me.task_start <= totalCount) {
                            $("#call-load-more").show();
                        } else {
                            $("#call-load-more").hide();
                        }
                    } else {
                        if (!append) {
                            $("#call-list").html('<p class="text-center text-muted mt-3">No tasks found.</p>');
                        }
                        $("#call-load-more").hide();
                        $("#today-call-count").text(0);
                    }
                }
            });
        };

        // ✅ Initial load
        loadCall(false);

        // ✅ Manual "Load More"
        /*$("#call-load-more").off("click").on("click", function () {
            loadCall(true);
        });*/

        $(document).on("click", ".call-card-header", function () {
            const filters = buildCallFilters();
            window.location.href = `/app/call-lists?${filters}`;
        });


        $("#call-load-more").off("click").on("click", function () {
            const filters = buildCallFilters();
            window.location.href = `/app/call-lists?${filters}`;
        });
    }

    loadAppointments() {
        const me = this;

        // ✅ Initialize pagination values
        me.start = 0;
        me.limit = 5; // set your desired limit (e.g., 10 per load)

        // ✅ Ensure container exists
        if (!$("#appointment-list").length) {
            //console.warn("#appointment-list container not found in DOM!");
            return;
        }

        function buildAppointmentFilters() {
            const today = frappe.datetime.get_today();
            const filters = [
                ["Appointment", "custom_start_date", "=", today],
                ["Appointment", "status", "!=", "Completed"]
            ];
            return `filters=${encodeURIComponent(JSON.stringify(filters))}`;
        }

        // Helper for status badge1 styling
        const getStatusbadge1 = (status) => {
            switch (status) {
                case "Open": return "bg-warning-subtle text-warning";
                case "Closed": return "bg-success-subtle text-success";
                default: return "bg-secondary-subtle text-secondary";
            }
        };

        // Main loader function
        const loadAppointment = (append = false) => {
            //console.log("Fetching appointments:", me.start, me.limit);

            frappe.call({
                method: "renewal_module.custom_module.page.support_dashboard.support_dashboard.today_appointments",
                args: {
                    start: me.start,
                    limit: me.limit
                },
                callback: function (r) {
                    //console.log("appointment data", r.message);
                    if (r.message && r.message.data && r.message.data.length) {

                        const appointments = r.message.data;
                        const totalCount = r.message.total_count || 0;

                        if (!append) $("#appointment-list").empty();

                        appointments.forEach(a => {
                            const row = `
									<div class="new-row">
										<div class="mb-1">
											<a href="/app/appointments/${a.name}" class="text-decoration-none">
											${a.party ? `<p class="fw-semibold ellipsis mb-0" title="${a.party}">${a.party}</p>` : ''}
											</a>
										</div>
										<div class="d-flex justify-content-between align-items-center mb-1 gap-1">
											<a href="/app/appointments/${a.name}" class="text-decoration-none">
												<p class="mb-0 fw-semibold">${a.name}</p>
											</a>
											<span class="badge1 ${getStatusbadge1(a.status)}">${a.status}</span>
										</div>
										
										<div class="d-flex justify-content-between align-items-center mb-1 gap-1">
											${a.customer_name ? `<p class="mb-0 text-muted ellipsis" title="${a.customer_name}">${a.customer_name}</p>` : ''}
											${a.customer_email ? `<p class="text-secondary ellipsis mb-0" title="${a.customer_email}">${a.customer_email}</p>` : ''}
										</div>
										<div class="d-flex justify-content-between align-items-center mb-1 gap-1">
											${a.custom_start_date ? `<span class="text-info">${me.formatDateDMY(a.custom_start_date)} ${a.custom_start_time}</span>` : ''}
										</div>
									</div>
								`;
                            $("#appointment-list").append(row);
                        });

                        // ✅ Update pagination state
                        me.start += me.limit;

                        // ✅ Update total count display
                        $("#today-appointment-count").text(totalCount);

                        // ✅ Show/hide "Load More" button correctly
                        if (me.start <= totalCount) {
                            $("#appointment-load-more").show();
                        } else {
                            $("#appointment-load-more").hide();
                        }
                    } else {
                        if (!append) {
                            $("#appointment-list").html('<p class="text-center text-muted mt-3">No appointments found.</p>');
                        }
                        $("#appointment-load-more").hide();
                        $("#today-appointment-count").text(0);
                    }
                }
            });
        };

        // ✅ Initial load
        loadAppointment(false);

        $(document).on("click", ".appointment-card-header", function () {
            const filters = buildAppointmentFilters();
            window.location.href = `/app/appointments?${filters}`;
        });


        $("#appointment-load-more").off("click").on("click", function () {
            const filters = buildAppointmentFilters();
            window.location.href = `/app/appointments?${filters}`;
        });
    }

    loadOems() {
        const me = this;
        me.start = 0;
        me.limit = 5;

        // ✅ Ensure #oem-list exists
        if (!$("#oem-list").length) {
            //console.warn("#oem-list container not found in DOM!");
            return;
        }

        // Helper for status badge1 classes
        const getStatusbadge1 = (status) => {
            switch (status) {
                case "Open": return "bg-warning-subtle text-warning";
                case "Closed": return "bg-success-subtle text-success";
                case "Resolved": return "bg-info-subtle text-info";
                case "Cancelled": return "bg-danger-subtle text-danger";
                default: return "bg-secondary-subtle text-secondary";
            }
        };

        function buildSLAFilters() {
            const today = frappe.datetime.get_today();

            let baseFilters = [
                ["Issue", "resolution_by", ">=", `${today} 00:00:00`, false],
                ["Issue", "resolution_by", "<=", `${today} 23:59:59`, false],
                ["Issue", "status", "!=", "Closed", false]
            ];

            return encodeURIComponent(JSON.stringify(baseFilters));
        }

        function buildSLAUrl() {
            const filters = buildSLAFilters();
            let url = `/app/ticket-list?filters=${filters}`;

            // For non-admin users → append working_agent
            if (!frappe.user_roles.includes("System Manager")) {
                const workingAgent = encodeURIComponent(frappe.session.user);
                url = `/app/ticket-list?working_agent=${workingAgent}&filters=${filters}`;
            }

            return url;
        }

        // Main function to load issues
        const loadOem = (append = false) => {
            frappe.call({
                method: "renewal_module.custom_module.page.support_dashboard.support_dashboard.get_todays_oem_issues",
                args: {
                    start: me.start,
                    limit: me.limit
                },
                callback: function (r) {
                    if (r.message && r.message.data && r.message.data.length) {
                        const issues = r.message.data;
                        const totalCount = r.message.total_count || 0;

                        if (!append) $("#oem-list").empty();

                        issues.forEach(issue => {
                            const row = `
							<div class="new-row">
								<div class="d-flex justify-content-between align-items-center mb-1">
									<a href="/app/ticket-list/${issue.name}" class="text-decoration-none">
										<p class="mb-0 fw-semibold text-primary">${issue.name}</p>
									</a>
									<span class="badge1 ${getStatusbadge1(issue.status)}">${issue.status}</span>
								</div>
								${issue.subject ? `<p class="mb-0 text-muted ellipsis">${issue.subject}</p>` : ''}
								${issue.customer ? `<p class="text-secondary ellipsis mb-0">${issue.customer || ''}</p>` : ''}
								${issue.working_agent ? `<span class="text-info ellipsis">${issue.working_agent}</span>` : ''}
							</div>
						`;
                            $("#oem-list").append(row);
                        });

                        // ✅ Update start pointer
                        me.start += me.limit;

                        // ✅ Show total (not loaded count)
                        $("#today-oem-count").text(totalCount);

                        // ✅ Load More visibility
                        if (me.start <= totalCount) {
                            $("#oem-load-more").show();
                        } else {
                            $("#oem-load-more").hide();
                        }
                    } else {
                        if (!append) {
                            $("#oem-list").html('<p class="text-center text-muted mt-3">No issues found.</p>');
                        }
                        $("#oem-load-more").hide();
                    }
                }
            });
        };

        // Initial load
        loadOem(false);

        $(document).on("click", ".escalated-card-header", function () {
            window.location.href = buildSLAUrl();
        });


        $("#oem-load-more").off("click").on("click", function () {
            window.location.href = buildSLAUrl();
        });
    }

    loadOverdueTickets() {
        const me = this;
        me.start = 0;
        me.limit = 5;

        // Ensure container exists
        if (!$("#overdue-list").length) {
            //console.warn("#overdue-list container not found in DOM!");
            return;
        }

        // badge1 colors
        const getStatusbadge1 = (status) => {
            switch (status) {
                case "Open": return "bg-warning-subtle text-warning";
                case "Completed": return "bg-success-subtle text-success";
                case "Cancelled": return "bg-danger-subtle text-danger";
                case "Pending Review": return "bg-info-subtle text-info";
                case "Overdue": return "bg-danger-subtle text-danger";
                case "Working": return "bg-primary-subtle text-primary";
                case "Template": return "bg-primary-subtle text-primary";
                default: return "bg-secondary-subtle text-secondary";
            }
        };

        const getPriorityClass = (priority) => {
            switch (priority) {
                case "High": return "bg-danger-subtle text-danger";
                case "Medium": return "bg-warning-subtle text-info";
                case "Low": return "bg-success-subtle text-warning";
                default: return "bg-secondary-subtle text-secondary";
            }

        }

        // Function to dynamically build Frappe list-view filters
        function buildOverdueFilters() {
            const today = new Date();
            const formatted = today.toISOString().slice(0, 19).replace("T", " ");

            let filters = [
                ["Issue", "status", "=", "Open", false],
                ["Issue", "resolution_by", "<", formatted, false]
            ];
            return encodeURIComponent(JSON.stringify(filters));
        }

        function buildSLAUrl() {
            const filters = buildOverdueFilters();
            let url = `/app/ticket-list?filters=${filters}`;

            // For non-admin users → append working_agent
            if (!frappe.user_roles.includes("System Manager")) {
                const workingAgent = encodeURIComponent(frappe.session.user);
                url = `/app/ticket-list?working_agent=${workingAgent}&filters=${filters}`;
            }
            return url;
        }

        // Main loader function
        const loadOverdue = (append = false) => {
            frappe.call({
                method: "renewal_module.custom_module.page.support_dashboard.support_dashboard.overdue_tickets",
                args: {
                    offset: me.start,
                    limit: me.limit
                },
                callback: function (r) {
                    //console.log("overdue tickets data", r.message);

                    if (!r.message) return;
                    const issues = r.message.data || [];
                    const totalCount = r.message.total_count || 0;
                    if (issues.length) {
                        if (!append) $("#overdue-list").empty();
                        issues.forEach(issue => {
                            const row = `
									<div class="new-row">
										<a href="/app/ticket-list/${issue.name}" class="text-decoration-none">
											${issue.subject ? `<p class="mb-0 fw-semibold text-truncate">${issue.subject}</p>` : ''}
										</a>
										<div class="d-flex justify-content-between align-items-center mb-1 gap-1">
											<a href="/app/ticket-list/${issue.name}" class="text-decoration-none">
												<p class="mb-0 fw-semibold">${issue.name}</p>
											</a>
											<span class="badge1 ${getStatusbadge1(issue.status)}">${issue.status}</span>
										</div>
										<div class="d-flex justify-content-between align-items-center mb-1 gap-1">
											${issue.customer ? `<p class="text-truncate mb-0">${issue.customer}</p>` : ''}
											${issue.priority ? `<span class="badge1 ${getPriorityClass(issue.priority)}">${issue.priority}</span>` : ''}
										</div>
										${issue.working_agent ? `<span class="text-info text-truncate">${issue.working_agent}</span>` : ''}
									</div>
								`;
                            $("#overdue-list").append(row);
                        });

                        me.start += me.limit;

                        // Update count
                        $("#today-overdue-count").text(totalCount);

                        // Show/Hide Load More
                        if (me.start <= totalCount) {
                            $("#overdue-load-more").show();
                        } else {
                            $("#overdue-load-more").hide();
                        }
                    } else {
                        if (!append) {
                            $("#overdue-list").html('<p class="text-center text-muted mt-3">No issues found.</p>');
                        }
                        $("#overdue-load-more").hide();
                    }
                }
            });
        };

        // Initial load
        loadOverdue(false);

        // Card header click → open full list with filters
        $(document).on("click", ".overload-card-header", function () {
            window.location.href = buildSLAUrl();
        });

        // Load More button click → open full list with filters
        $("#overdue-load-more").off("click").on("click", function () {
            window.location.href = buildSLAUrl();
        });
    }


}


/* ══ TAB SWITCHING ══ */
window.switchTab = function (name, el) {
    if (name && typeof name !== 'string') {
        const targetEl = name;
        name = targetEl.getAttribute('data-tab-name');
        const targetSelector = targetEl.getAttribute('data-tab-target');
        el = targetSelector ? document.querySelector(targetSelector) : targetEl;
    }
    ['overview', 'volume', 'sla', 'tech', 'resolution'].forEach(t => {
        const el2 = document.getElementById('tab-' + t);
        if (el2) el2.style.display = t === name ? '' : 'none';
    });
    document.querySelectorAll('.rtab').forEach(t => t.classList.remove('active'));
    if (el) el.classList.add('active');

    // Re-build/re-draw SVGs upon tab switches to ensure proper layout
    if (name === 'volume') {
        if (window.buildWeeklyBar) window.buildWeeklyBar();
        if (window.buildMonthlyStack) window.buildMonthlyStack();
    } else if (name === 'sla') {
        if (window.buildSLABreachBar) window.buildSLABreachBar();
    } else if (name === 'tech') {
        if (window.buildTechDailyBar) window.buildTechDailyBar();
    }
};

/* ══ FILTER ══ */
window.setFilter = function (period, el) {
    if (period && typeof period !== 'string') {
        const targetEl = period;
        period = targetEl.getAttribute('data-filter-period');
        el = targetEl;
    }
    document.querySelectorAll('.qf').forEach(q => q.classList.remove('active'));
    if (el) el.classList.add('active');
    const DATA = {
        today: { total: 12, resolved: 9, sla: 91, avgres: '3.2h', csat: 96 },
        week: { total: 58, resolved: 44, sla: 86, avgres: '5.1h', csat: 94 },
        month: { total: 247, resolved: 189, sla: 83, avgres: '6.4h', csat: 94 },
        quarter: { total: 698, resolved: 541, sla: 81, avgres: '6.9h', csat: 93 },
        year: { total: 2841, resolved: 2204, sla: 85, avgres: '6.6h', csat: 95 },
    };
    const d = DATA[period] || DATA.month;
    if (window.animateCount) {
        window.animateCount('kv-total', d.total, '');
        window.animateCount('kv-resolved', d.resolved, '');
        window.animateCount('kv-sla', d.sla, '%');
        window.animateCount('kv-csat', d.csat, '%');
    }
    const avgEl = document.getElementById('kv-avgres');
    if (avgEl) avgEl.innerHTML = d.avgres + (d.avgres.endsWith('h') ? '' : '<span style="font-size:16px;">h</span>');
};

window.applyDateRange = function () {
    const f = document.getElementById('date-from').value;
    const t = document.getElementById('date-to').value;
    document.querySelectorAll('.qf').forEach(q => q.classList.remove('active'));
    if (window.showToast) window.showToast('Filtered: ' + f + ' → ' + t);
};

window.animateCount = function (id, target, suffix) {
    const el = document.getElementById(id);
    if (!el) return;
    let start = 0;
    const dur = 600;
    const step = target / dur * 16;
    const t = setInterval(() => {
        start = Math.min(start + step, target);
        el.innerHTML = Math.round(start) + (suffix === '%' ? '<span style="font-size:16px;">%</span>' : suffix);
        if (start >= target) clearInterval(t);
    }, 16);
};

/* ══ HEATMAP ══ */
const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const hours = ['9', '10', '11', '12', '13', '14', '15', '16', '17', '18'];
const hmData = [
    [2, 3, 4, 5, 4, 3, 2, 1, 1, 0],
    [3, 5, 7, 8, 7, 5, 3, 2, 1, 0],
    [4, 6, 9, 10, 9, 7, 5, 3, 2, 1],
    [3, 5, 8, 9, 8, 6, 4, 3, 1, 0],
    [5, 7, 8, 7, 6, 5, 4, 3, 2, 1],
    [1, 2, 3, 2, 1, 1, 0, 0, 0, 0],
    [0, 1, 1, 1, 0, 0, 0, 0, 0, 0]
];

window.buildHeatmap = function () {
    const hm = document.getElementById('heatmap');
    const cl = document.getElementById('hm-col-labels');
    if (!hm || !cl) return;
    cl.innerHTML = hours.map(h => `<div class="hm-col-lbl">${h}</div>`).join('');
    hm.innerHTML = days.map((d, di) => `
    <div class="hm-row">
      <div class="hm-label">${d}</div>
      <div class="hm-cells">${hmData[di].map((v, hi) => {
        const cls = v === 0 ? 'h0' : v <= 2 ? 'h1' : v <= 4 ? 'h2' : v <= 6 ? 'h3' : v <= 8 ? 'h4' : 'h5';
        return `<div class="hm-cell ${cls}" title="${d} ${hours[hi]}:00 — ${v} tickets"></div>`;
    }).join('')}</div>
    </div>`).join('');
};

/* ══ BAR CHARTS ══ */
window.buildWeeklyBar = function () {
    const el = document.getElementById('weekly-bar');
    if (!el) return;
    const data = [
        { lbl: 'W1', new: 62, res: 48 },
        { lbl: 'W2', new: 58, res: 51 },
        { lbl: 'W3', new: 71, res: 60 },
        { lbl: 'W4', new: 56, res: 30 }
    ];
    const max = Math.max(...data.map(d => d.new));
    el.innerHTML = data.map(d => `
    <div class="bar-group">
      <div class="bar-val">${d.new}</div>
      <div class="bar-stack" style="position:relative;display:flex;flex-direction:column;justify-content:flex-end;gap:2px;width:100%;height:120px;">
        <div style="width:100%;height:${Math.round(d.res / max * 100)}%;background:var(--ok);border-radius:4px 4px 0 0;min-height:3px;"></div>
        <div style="width:100%;height:${Math.round((d.new - d.res) / max * 100)}%;background:var(--ac);opacity:.5;min-height:2px;"></div>
      </div>
      <div class="bar-lbl">${d.lbl}</div>
    </div>`).join('');
};

window.buildMonthlyStack = function () {
    const el = document.getElementById('monthly-stack');
    if (!el) return;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May'];
    const vals = [
        [22, 18, 14, 12, 89],
        [30, 24, 16, 8, 54],
        [18, 12, 10, 8, 42],
        [10, 8, 6, 4, 31],
        [8, 6, 4, 4, 20]
    ];
    const max = 120;
    const colors = ['var(--ac)', 'var(--pu)', 'var(--tl)', 'var(--ok)', 'var(--mu)'];
    el.innerHTML = months.map((m, i) => {
        const segs = vals[i];
        const total = segs.reduce((a, b) => a + b, 0);
        return `<div class="bar-group">
      <div class="bar-val">${total}</div>
      <div class="bar-stack" style="justify-content:flex-end;height:120px;width:100%;gap:1px;">
        ${segs.map((v, ci) => `<div style="width:100%;height:${Math.round(v / max * 100)}%;background:${colors[ci]};border-radius:${ci === 0 ? '4px 4px 0 0' : '0'};min-height:2px;"></div>`).join('')}
      </div>
      <div class="bar-lbl">${m}</div>
    </div>`;
    }).join('');
};

window.buildSLABreachBar = function () {
    const el = document.getElementById('sla-breach-bar');
    if (!el) return;
    const data = [{ lbl: 'W1', v: 6 }, { lbl: 'W2', v: 9 }, { lbl: 'W3', v: 14 }, { lbl: 'W4', v: 13 }];
    const max = 14;
    el.innerHTML = data.map(d => `
    <div class="bar-group">
      <div class="bar-val" style="color:var(--dg);">${d.v}</div>
      <div class="bar-stack" style="height:120px;width:100%;justify-content:flex-end;">
        <div style="width:100%;height:${Math.round(d.v / max * 100)}%;background:var(--dg);border-radius:4px 4px 0 0;opacity:.8;min-height:3px;"></div>
      </div>
      <div class="bar-lbl">${d.lbl}</div>
    </div>`).join('');
};

window.buildTechDailyBar = function () {
    const el = document.getElementById('tech-daily-bar');
    if (!el) return;
    const agents = [
        { nm: 'SB', col: '#2f4de0', vals: [3, 4, 2, 5, 3, 4, 2] },
        { nm: 'AS', col: '#7c3aed', vals: [2, 3, 1, 4, 2, 3, 2] },
        { nm: 'RM', col: '#0b8c78', vals: [2, 2, 2, 3, 2, 2, 2] },
        { nm: 'DN', col: '#b87800', vals: [1, 2, 1, 2, 1, 2, 1] },
    ];
    const days2 = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const max = 12;
    el.innerHTML = days2.map((d, di) => {
        const total = agents.reduce((s, a) => s + a.vals[di], 0);
        return `<div class="bar-group">
      <div class="bar-val">${total}</div>
      <div class="bar-stack" style="height:120px;width:100%;justify-content:flex-end;gap:1px;">
        ${agents.map(a => `<div style="width:100%;height:${Math.round(a.vals[di] / max * 100)}%;background:${a.col};min-height:2px;border-radius:${a === agents[0] ? '4px 4px 0 0' : '0'};"></div>`).join('')}
      </div>
      <div class="bar-lbl">${d}</div>
    </div>`;
    }).join('');
};

/* ══ TOAST ══ */
window.showToast = function (msg) {
    let t = document.getElementById('_toast');
    if (!t) {
        t = document.createElement('div');
        t.id = '_toast';
        t.style.cssText = 'position:fixed;bottom:22px;right:22px;background:#141928;color:#fff;padding:11px 16px;border-radius:10px;font-size:13.5px;font-weight:500;box-shadow:0 4px 24px rgba(20,25,46,.15);z-index:999;display:flex;align-items:center;gap:8px;animation:fadeUp .25s ease both;';
        document.body.appendChild(t);
    }
    t.textContent = msg;
    t.style.display = 'flex';
    clearTimeout(t._t);
    t._t = setTimeout(() => t.style.display = 'none', 2800);
};			