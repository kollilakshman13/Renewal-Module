
//function initSupportTheme() {
window.syncSupportSidebarArrows = function (container = document) {
    const root = container && container.querySelectorAll ? container : document;
    root.querySelectorAll(".menu-parent").forEach(menu => {
        const arrow = menu.querySelector(".menu-arrow");
        if (!arrow) return;

        const isOpen = menu.classList.contains("active");
        arrow.classList.toggle("fa-chevron-up", !!isOpen);
        arrow.classList.toggle("fa-chevron-down", !isOpen);
    });
};

//function initSupportTheme() {
window.initSupportTheme = function () {
    //console.log("🔄 initSupportTheme called");
    // Clean previously attached handlers to avoid double toggles on re-init
    document.removeEventListener("click", window.__supportThemeDocClick);
    document.removeEventListener("click", window.__supportThemeMobileOutsideClick);
    if (window.__supportThemeResizeHandler) {
        window.removeEventListener("resize", window.__supportThemeResizeHandler);
    }
    if (window.__supportThemeSidebarEl && window.__supportThemeSidebarClickHandler) {
        window.__supportThemeSidebarEl.removeEventListener("click", window.__supportThemeSidebarClickHandler, true);
    }
    if (window.__supportThemeHamburgerEl && window.__supportThemeHamburgerClickHandler) {
        window.__supportThemeHamburgerEl.removeEventListener("click", window.__supportThemeHamburgerClickHandler);
    }
    if (window.__supportThemeNotifBtnEl && window.__supportThemeNotifBtnHandler) {
        window.__supportThemeNotifBtnEl.removeEventListener("click", window.__supportThemeNotifBtnHandler);
    }
    if (window.__supportThemeNotifDropdownEl && window.__supportThemeNotifDropdownHandler) {
        window.__supportThemeNotifDropdownEl.removeEventListener("click", window.__supportThemeNotifDropdownHandler);
    }
    if (window.__supportThemeUserBtnEl && window.__supportThemeUserBtnHandler) {
        window.__supportThemeUserBtnEl.removeEventListener("click", window.__supportThemeUserBtnHandler);
    }
    if (window.__supportThemeUserDropdownEl && window.__supportThemeUserDropdownHandler) {
        window.__supportThemeUserDropdownEl.removeEventListener("click", window.__supportThemeUserDropdownHandler);
    }
    if (window.__supportThemeSeeMoreEl && window.__supportThemeSeeMoreHandler) {
        window.__supportThemeSeeMoreEl.removeEventListener("click", window.__supportThemeSeeMoreHandler);
    }

    const notifBtn = document.getElementById('notifBtn');
    const notifDropdown = document.getElementById('notifDropdown');
    const userBtn = document.getElementById('userMenuBtn');
    const userDropdown = document.getElementById('userDropdown');

    function closeDropdown(dropdown) {
        if (!dropdown) return;
        dropdown.classList.remove("open");
        dropdown.setAttribute("aria-hidden", "true");
    }
    function openDropdown(dropdown) {
        if (!dropdown) return;
        dropdown.classList.add("open");
        dropdown.setAttribute("aria-hidden", "false");
    }

    function isOpen(dropdown) {
        return dropdown && dropdown.classList.contains("open");
    }

    function closeAll() {
        closeDropdown(notifDropdown);
        closeDropdown(userDropdown);
    }

    // Always reset to closed state on init / re-init
    closeAll();

    // Attach single, deduplicated handlers
    if (notifBtn && notifDropdown) {
        window.__supportThemeNotifBtnEl = notifBtn;
        window.__supportThemeNotifBtnHandler = function (e) {
            if (e.target.closest("#notifDropdown")) return;
            e.stopPropagation();
            if (isOpen(notifDropdown)) {
                closeDropdown(notifDropdown); // double click closes
            } else {
                closeDropdown(userDropdown); // close other dropdown
                openDropdown(notifDropdown);
            }
        };
        notifBtn.addEventListener('click', window.__supportThemeNotifBtnHandler);

        window.__supportThemeNotifDropdownEl = notifDropdown;
        window.__supportThemeNotifDropdownHandler = function (e) {
            e.stopPropagation(); // keep open when clicking inside
        };
        notifDropdown.addEventListener("click", window.__supportThemeNotifDropdownHandler);
    }

    if (userBtn && userDropdown) {
        window.__supportThemeUserBtnEl = userBtn;
        window.__supportThemeUserBtnHandler = function (e) {
            e.stopPropagation();
            if (isOpen(userDropdown)) {
                closeDropdown(userDropdown); // double click closes
            } else {
                closeDropdown(notifDropdown); // close other dropdown
                openDropdown(userDropdown);
            }
        };
        userBtn.addEventListener('click', window.__supportThemeUserBtnHandler);

        window.__supportThemeUserDropdownEl = userDropdown;
        window.__supportThemeUserDropdownHandler = function (e) {
            e.stopPropagation();
        };
        userDropdown.addEventListener("click", window.__supportThemeUserDropdownHandler);
    }

    window.__supportThemeDocClick = () => {
        closeAll();
    };
    document.addEventListener("click", window.__supportThemeDocClick);

    // Ensure dropdowns are cleanly closed if user navigates back/forward
    if (!window.__supportThemePopstateBound) {
        window.__supportThemePopstateBound = true;
        window.addEventListener("popstate", function () {
            const notif = document.getElementById("notifDropdown");
            const user = document.getElementById("userDropdown");
            if (notif) {
                notif.classList.remove("open");
                notif.setAttribute("aria-hidden", "true");
            }
            if (user) {
                user.classList.remove("open");
                user.setAttribute("aria-hidden", "true");
            }
        });
    }

    // ========================================
    // SIDEBAR & MENU HANDLER - Clean Model
    // ========================================
    const sidebar = document.querySelector(".sidebar");
    const hamburger = document.querySelector(".hamburger");
    const contentArea = document.querySelector(".content1");

    if (!sidebar) {
        console.error("Sidebar not found!");
        return;
    }

    // Helper: toggle chevron icon class
    function setArrowState(menuElement, isOpen) {
        const arrow = menuElement.querySelector(".menu-arrow");
        if (!arrow) return;
        arrow.classList.toggle("fa-chevron-up", !!isOpen);
        arrow.classList.toggle("fa-chevron-down", !isOpen);
    }

    // Ensure correct initial state on load (tablet/mobile should start hidden)
    function enforceResponsiveState() {
        const w = window.innerWidth;
        if (w <= 1200) {
            sidebar.classList.remove("collapsed");
            if (!sidebar.classList.contains("open")) {
                sidebar.classList.remove("open");
                contentArea && contentArea.classList.remove("dimmed");
            }
        } else {
            sidebar.classList.remove("open");
            contentArea && contentArea.classList.remove("dimmed");
        }
        // Sync chevron icons with current state
        sidebar.querySelectorAll(".menu-parent").forEach(menu => {
            setArrowState(menu, menu.classList.contains("active"));
        });
    }

    enforceResponsiveState();

    // Update on resize so tablet/desktop switches behave
    let resizeTimer;
    window.__supportThemeResizeHandler = () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(enforceResponsiveState, 120);
    };
    window.addEventListener("resize", window.__supportThemeResizeHandler);

    // Hamburger toggle
    function handleSidebarToggle() {
        if (window.innerWidth <= 900) {
            sidebar.classList.toggle("open");
            contentArea && contentArea.classList.toggle("dimmed");
        } else {
            sidebar.classList.toggle("collapsed");
            if (sidebar.classList.contains("collapsed")) {
                sidebar.querySelectorAll(".menu-parent.active").forEach(menu => {
                    if (!menu.querySelector(".active-menu")) {
                        menu.classList.remove("active");
                        setArrowState(menu, false);
                    }
                });
            } else {
                reapplyActiveStates();
            }
        }
    }

    // Function to reapply active states when sidebar is toggled
    function reapplyActiveStates() {
        const activeLinks = sidebar.querySelectorAll(".side-nav-link.active-menu");
        activeLinks.forEach(link => {
            let parent = link.closest(".menu-parent");
            while (parent) {
                if (!parent.classList.contains("active")) {
                    parent.classList.add("active");
                }
                setArrowState(parent, true);
                const parentId = parent.getAttribute("data-parent-id");
                parent = parentId ? sidebar.querySelector(`[data-menu-id="${parentId}"]`) : null;
            }
        });
        // Also ensure non-active menus show chevron-down
        sidebar.querySelectorAll(".menu-parent").forEach(menu => {
            if (!menu.classList.contains("active")) setArrowState(menu, false);
        });
    }

    if (hamburger) {
        window.__supportThemeHamburgerEl = hamburger;
        window.__supportThemeHamburgerClickHandler = e => {
            e.stopPropagation();
            handleSidebarToggle();
        };
        hamburger.addEventListener("click", window.__supportThemeHamburgerClickHandler);
    }

    // Handle Opportunity link click to navigate and reload
    const opportunityLink = sidebar.querySelector(".customer-analysis-link");
    if (opportunityLink) {
        opportunityLink.addEventListener("click", function (e) {
            e.preventDefault();
            e.stopPropagation();
            window.location.href = "/app/custom-reports?report=customer_analysis";
        });
    }

    const renewalAnalysisLink = sidebar.querySelector(".renewal-analysis-link");
    if (renewalAnalysisLink) {
        renewalAnalysisLink.addEventListener("click", function (e) {
            e.preventDefault();
            e.stopPropagation();
            window.location.href = "/app/query-report/Renewal%20Report?company=64+Network+Security+Pvt+Ltd+-+TG&timespan=this+month&based_on=End+Date&group_by=Renewals";
        });
    }

    const appointmentLink = sidebar.querySelector(".appointment-link");

    if (appointmentLink) {
        appointmentLink.addEventListener("click", function (e) {
            e.preventDefault();
            e.stopPropagation();

            const roles = (frappe.boot && frappe.boot.user && frappe.boot.user.roles) || frappe.user_roles || [];

            //Admin should NEVER get filtered view
            if (roles.includes("Administrator")) {
                window.location.href = "/app/appointment";
                return;
            }

            const supportRoles = new Set([
                "L1 - Tech Support",
                "L2 - Tech Support",
                "Tech Support",
            ]);

            const isSupportUser = roles.some(role => supportRoles.has(role));

            if (isSupportUser) {
                frappe.route_options = { user: frappe.session.user };
                frappe.set_route("List", "Appointment");
                return;
            }

            // Default (no filter)
            window.location.href = "/app/appointment";
        });
    }


    const customcalendarLink = sidebar.querySelector(".custom-calendar-link");
    if (customcalendarLink) {
        customcalendarLink.addEventListener("click", function (e) {
            e.preventDefault();
            e.stopPropagation();
            window.location.href = "/app/custom-calendar-view";
        });
    }

    // Function to close all menus (but preserve active-menu classes)
    function closeAllMenus() {
        sidebar.querySelectorAll(".menu-parent.active").forEach(menu => {
            // Don't close menus that contain the active item
            if (!menu.querySelector(".active-menu")) {
                menu.classList.remove("active");
            }
        });
    }

    // Function to toggle a specific menu
    function toggleMenu(menuElement, forceOpen = false) {
        if (!menuElement) return;

        const menuId = menuElement.getAttribute("data-menu-id");
        const isCurrentlyActive = menuElement.classList.contains("active");
        const isNested = menuElement.classList.contains("menu-nested");
        const parentId = menuElement.getAttribute("data-parent-id");

        if (sidebar.classList.contains("collapsed")) return;

        if (forceOpen) {
            menuElement.classList.add("active");
            setArrowState(menuElement, true);
        } else if (isCurrentlyActive) {
            menuElement.classList.remove("active");
            setArrowState(menuElement, false);
            if (menuId) {
                const children = sidebar.querySelectorAll(`[data-parent-id="${menuId}"]`);
                children.forEach(child => {
                    child.classList.remove("active");
                    setArrowState(child, false);
                });
            }
        } else {
            menuElement.classList.add("active");
            setArrowState(menuElement, true);
            if (isNested && parentId) {
                const parentMenu = sidebar.querySelector(`[data-menu-id="${parentId}"]`);
                if (parentMenu && !parentMenu.classList.contains("active")) {
                    parentMenu.classList.add("active");
                    setArrowState(parentMenu, true);
                }
            }
        }
    }

    // Event delegation for menu clicks
    window.__supportThemeSidebarEl = sidebar;
    window.__supportThemeSidebarClickHandler = function (e) {
        // Accept clicks on the link and directly on the chevron icon.
        const menuHit = e.target.closest(".menu-toggle, .menu-arrow");
        if (menuHit) {
            e.preventDefault();
            e.stopPropagation();

            const menuParent = menuHit.closest(".menu-parent");
            //console.log("Found menu parent:", menuParent);

            if (menuParent) {
                const menuId = menuParent.getAttribute("data-menu-id");
                //console.log("Toggling menu:", menuId);
                toggleMenu(menuParent);
            }
        }
    };
    sidebar.addEventListener("click", window.__supportThemeSidebarClickHandler, true); // Use capture phase to catch events early

    // Close sidebar and menus on outside click (mobile only)
    window.__supportThemeMobileOutsideClick = function (e) {
        if (window.innerWidth > 900) return;
        if (!sidebar || !hamburger) return;

        if (
            sidebar.classList.contains("open") &&
            !sidebar.contains(e.target) &&
            !hamburger.contains(e.target)
        ) {
            sidebar.classList.remove("open");
            contentArea && contentArea.classList.remove("dimmed");
            // Don't completely close menus on mobile - just close the sidebar
            // Menu states are preserved
        }
    };
    document.addEventListener("click", window.__supportThemeMobileOutsideClick);



    //global search
    // console.log("🔍 Initializing Global Search...");

    const $input = $(".search-input");
    if (!$input.length) {
        //console.warn(" Missing .search-input input");
        return;
    }

    let $dropdown = null;

    function clearSearchResults() {
        if ($dropdown) {
            $dropdown.remove();
            $dropdown = null;
            $(document).off("click.searchDropdown");
        }
    }

    function showSearchResults(results, searchText) {
        clearSearchResults();

        const $searchBar = $input.closest(".search-outer");
        $searchBar.css("position", "relative");

        $dropdown = $('<div class="search-results-dropdown"></div>').css({
            position: "absolute",
            top: "100%",
            left: 0,
            background: "#fff",
            color: "#4c4c5d",
            border: "1px solid #ddd",
            width: "100%",
            zIndex: 9999,
            maxHeight: "300px",
            overflowY: "auto",
            display: "none",
        });

        $searchBar.append($dropdown);

        const regex = new RegExp(`(${searchText})`, "ig");

        results.forEach(item => {
            const label = item.label || item.name || item.doctype || item.value;
            const highlightedLabel = label.replace(regex, "<mark>$1</mark>");
            const $item = $('<div class="search-item"></div>')
                .css({ padding: "5px 10px", cursor: "pointer" })
                .html(highlightedLabel);

            $item.hover(
                () => $item.css("background", "#f8f9fa"),
                () => $item.css("background", "white")
            );

            //$item.on("click", () => frappe.set_route("Form", item.doctype, item.value));
            $item.on("click", () => {
                $input.val("");
                clearSearchResults();
                frappe.set_route("Form", item.doctype, item.value);
            });

            $dropdown.append($item);
        });

        $dropdown.show();

        $(document).on("click.searchDropdown", (e) => {
            if (!$(e.target).closest($searchBar).length) clearSearchResults();
        });
    }

    $input.off("input").on(
        "input",
        frappe.utils.debounce(function () {
            const txt = $(this).val().trim();
            //console.log("🔎 Search text:", txt);
            if (!txt) {
                clearSearchResults();
                return;
            }

            frappe.call({
                method: "renewal_module.api.global_search",
                args: { txt },
                callback: (r) => {
                    if (r.message && r.message.length) {
                        showSearchResults(r.message, txt);
                    } else {
                        clearSearchResults();
                    }
                },
            });
        }, 300)
    );

    /***Notification dropdown */
    let notificationOffset = 0;
    const pageLength = 10;
    let totalUnread = 0;
    let isLoadingNotifications = false;

    // DocType to Custom Page mapping for in-app navigation
    // (Note: Sales Order routes to standard Form/Sales Order, Customer Order Form to cof-list)
    const DEFAULT_CUSTOM_PAGE_MAP = {
        "Customer": "customer-list",
        "Contact": "contact-list",
        "Address": "address-list",
        "Opportunity": "opp-list",
        "Quotation": "quote-list",
        "Customer Order Form": "cof-list",
        "Supplier Quotation": "supplier-quote-list",
        "Issue": "ticket-list",
        "Task": "tasks",
        "Appointment": "appointments",
        "Call List": "call-lists",
        "Renewal List":"renewals"
    };

    /* ----------------------------------
     * Show Notification Modal Dialog
     * (For notifications without document link)
     * ---------------------------------- */
    function showNotificationModal(notification) {
        const safeSubject = typeof DOMPurify !== "undefined"
            ? DOMPurify.sanitize(String(notification.subject || __("Notification")))
            : frappe.utils.escape_html(String(notification.subject || __("Notification")));

        let rawContent = notification.email_content || notification.subject || "";
        const safeContent = typeof DOMPurify !== "undefined"
            ? DOMPurify.sanitize(rawContent)
            : frappe.utils.escape_html(rawContent);

        const timeStr = notification.creation
            ? frappe.datetime.prettyDate(notification.creation)
            : "";
        const senderStr = notification.from_user
            ? frappe.utils.escape_html(notification.from_user)
            : "";

        const modalHtml = `
            <div class="notification-dialog-body" style="padding: 6px 2px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; padding-bottom: 8px; border-bottom: 1px solid #e5e7eb; font-size: 12px; color: #6b7280;">
                    <div>${senderStr ? `<strong>From:</strong> ${senderStr}` : ""}</div>
                    <div><i class="fa fa-clock-o me-1"></i>${timeStr}</div>
                </div>
                <div style="font-size: 13.5px; line-height: 1.6; color: #1f2937; word-break: break-word;">
                    ${safeContent || "<p class='text-muted'>No additional content.</p>"}
                </div>
            </div>
        `;

        const d = new frappe.ui.Dialog({
            title: safeSubject,
            fields: [
                {
                    fieldname: "content_html",
                    fieldtype: "HTML",
                    options: modalHtml
                }
            ],
            primary_action_label: __("Close"),
            primary_action: () => d.hide()
        });
        d.show();
    }

    /* ----------------------------------
     * Open Notification (Navigate or Show Modal)
     * ---------------------------------- */
    function openNotification(notification, element) {
        // 1. Mark as read immediately
        markAsRead(notification, element);

        // 2. Close notification dropdown
        closeDropdown(notifDropdown);

        const customPageMap = Object.assign({}, DEFAULT_CUSTOM_PAGE_MAP, window.NOTIFICATION_CUSTOM_PAGE_MAP || {});
        const docType = notification.document_type;
        const docName = notification.document_name;
        const link = notification.link;

        // 3. Direct URL link
        if (link && typeof link === "string") {
            const trimmedLink = link.trim();
            if (/^https?:\/\//i.test(trimmedLink)) {
                window.open(trimmedLink, "_blank");
                return;
            } else {
                const internalRoute = trimmedLink.replace(/^\/?(app\/)?/, "").replace(/^#/, "");
                frappe.set_route(internalRoute);
                return;
            }
        }

        // Permission check before routing to prevent landing on "No Permission" page
        if (docType && typeof frappe !== "undefined" && frappe.model && typeof frappe.model.can_read === "function") {
            if (!frappe.model.can_read(docType)) {
                if (typeof frappe.show_alert === "function") {
                    frappe.show_alert({
                        message: __("You do not have permission to view {0} records.", [docType]),
                        indicator: "orange"
                    }, 5);
                }
                showNotificationModal(notification);
                return;
            }
        }

        // 4. Custom Page mapping
        if (docType && customPageMap[docType]) {
            const page = customPageMap[docType];
            if (docName) {
                frappe.set_route(page, docName);
            } else {
                frappe.set_route(page);
            }
            return;
        }

        // 5. Standard Desk Form or List routing
        if (docType) {
            if (docName) {
                frappe.set_route("Form", docType, docName);
            } else {
                frappe.set_route("List", docType);
            }
            return;
        }

        // 6. No document or link -> open standard modal dialog
        showNotificationModal(notification);
    }

    /* ----------------------------------
     * Load Notifications
     * ---------------------------------- */
    function loadNotifications(reset = false) {
        if (isLoadingNotifications) {
            console.warn("[Notifications] Already loading, skipping");
            return;
        }

        isLoadingNotifications = true;

        if (reset) {
            notificationOffset = 0;
            totalUnread = 0;
            const list = document.getElementById("notification-list");
            if (list) list.innerHTML = "";
        }

        frappe.call({
            method: "renewal_module.api.get_user_notifications",
            args: { offset: notificationOffset, limit: pageLength },
            callback: (r) => {
                isLoadingNotifications = false;

                const notifications = r.message || [];
                const container = document.getElementById("notification-list");
                const seeMoreBtn = document.getElementById("see-more-btn");

                if (!container) {
                    console.error("[Notifications] Missing notification-list");
                    return;
                }

                if (notifications.length === 0) {
                    console.warn("[Notifications] No more notifications");
                    if (seeMoreBtn) seeMoreBtn.style.display = "none";
                    return;
                }

                notifications.forEach((n) => {
                    const safeHtml =
                        typeof DOMPurify !== "undefined"
                            ? DOMPurify.sanitize(String(n.subject || ""))
                            : frappe.utils.escape_html(String(n.subject || ""));

                    const item = document.createElement("div");
                    item.className = "notification-item text-wrap";
                    item.setAttribute("role", "button");
                    item.setAttribute("tabindex", "0");

                    // Build reference label if document info exists
                    let docInfoHtml = "";
                    if (n.document_type) {
                        const safeDocType = frappe.utils.escape_html(n.document_type);
                        const safeDocName = n.document_name ? ` · ${frappe.utils.escape_html(n.document_name)}` : "";
                        docInfoHtml = `<div class="notif-doc-ref text-muted">
                            <i class="fa fa-file-text-o me-1"></i>${safeDocType}${safeDocName}
                        </div>`;
                    }

                    item.innerHTML = `
                        <span class="notif-dot ${n.read ? "read" : "unread"}" title="${n.read ? "Read" : "Mark as read"}"></span>
                        <div class="notif-body flex-grow-1">
                            <div class="notif-title">${safeHtml}</div>
                            ${docInfoHtml}
                            <div class="notif-time">${frappe.datetime.prettyDate(n.creation)}</div>
                        </div>
                    `;

                    // Dot click: marks as read ONLY (does not navigate)
                    const dotEl = item.querySelector(".notif-dot");
                    if (dotEl) {
                        dotEl.addEventListener("click", (e) => {
                            e.stopPropagation();
                            markAsRead(n, item);
                        });
                    }

                    // Main item click: marks as read AND navigates to custom page / standard model / modal
                    item.addEventListener("click", (e) => {
                        e.stopPropagation();
                        openNotification(n, item);
                    });

                    // Keyboard access: Enter / Space triggers navigation
                    item.addEventListener("keydown", (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            openNotification(n, item);
                        }
                    });

                    container.appendChild(item);
                });

                // Update offset correctly
                notificationOffset += notifications.length;

                // Update unread count
                const unreadCount = notifications.filter(n => !n.read).length;
                totalUnread += unreadCount;
                updateBadge(totalUnread);

                // Update total text
                const totalEl = document.getElementById("total-notifications");
                if (totalEl) {
                    totalEl.innerText = `${notificationOffset}`;
                }

                // Show / hide See More
                if (seeMoreBtn) {
                    seeMoreBtn.style.display =
                        notifications.length < pageLength ? "none" : "block";
                }
            }
        });
    }

    function markAsRead(notification, element) {
        if (notification.read) return;

        // Optimistically update UI immediately
        notification.read = 1;
        if (element) {
            const dot = element.querySelector(".notif-dot");
            if (dot) {
                dot.classList.remove("unread");
                dot.classList.add("read");
                dot.setAttribute("title", __("Read"));
            }
        }
        if (totalUnread > 0) totalUnread--;
        updateBadge(totalUnread);

        frappe.call({
            method: "renewal_module.api.mark_notification_as_read",
            args: { notification_name: notification.name }
        });
    }


    function updateBadge(count) {
        //console.log("[Notifications] Badge update:", count);
        const badge = document.getElementById("notifCount");
        if (!badge) return;

        if (count > 0) {
            badge.innerText = count;
            badge.classList.remove("d-none");
        } else {
            badge.classList.add("d-none");
        }
    }


    const seeMoreBtn = document.getElementById("see-more-btn");

    if (seeMoreBtn) {
        window.__supportThemeSeeMoreEl = seeMoreBtn;
        window.__supportThemeSeeMoreHandler = function (e) {
            e.preventDefault();
            e.stopPropagation(); // 🔥 VERY IMPORTANT (inside button)
            //console.log("[Notifications] See More clicked");
            loadNotifications(false);
        };
        seeMoreBtn.addEventListener("click", window.__supportThemeSeeMoreHandler);
    }

    frappe.after_ajax(() => {
        //console.log("[Notifications] Initial load");
        loadNotifications(true);
    });


    const avatarEl = document.getElementById("topbar-user-avatar1");
    if (!avatarEl) {
        console.warn("Missing #topbar-user-avatar element");
        return;
    }



    frappe.db.get_value("User", frappe.session.user, ["user_image", "full_name"])
        .then(r => {
            if (!r || !r.message) return;
            const { user_image, full_name } = r.message;

            // 1. Populate Topbar User Avatar
            if (user_image) {
                avatarEl.innerHTML = `
					<img src="${user_image}" width="32" height="32" class="rounded-circle1" alt="user-image">
				`;
            } else {
                const firstLetter = (full_name || frappe.session.user || "?").charAt(0).toUpperCase();
                avatarEl.textContent = firstLetter;
            }

            // 2. Populate Sidebar User Details
            const sidebarAvatar = document.getElementById("sidebar-user-avatar");
            const sidebarName = document.getElementById("sidebar-user-name");
            const sidebarRole = document.getElementById("sidebar-user-role");

            if (sidebarName) {
                const nameVal = full_name || frappe.session.user;
                sidebarName.textContent = nameVal;
                sidebarName.setAttribute("title", nameVal);
            }

            if (sidebarRole) {
                frappe.db.get_value("Employee", { user_id: frappe.session.user }, "designation")
                    .then(empRes => {
                        let roleVal = "User";
                        if (empRes && empRes.message && empRes.message.designation) {
                            roleVal = empRes.message.designation;
                        } else {
                            const displayRoles = (frappe.user_roles || []).filter(role => !["All", "Guest"].includes(role));
                            roleVal = displayRoles[0] || "User";
                        }
                        sidebarRole.textContent = roleVal;
                        sidebarRole.setAttribute("title", roleVal);
                    })
                    .catch(() => {
                        const displayRoles = (frappe.user_roles || []).filter(role => !["All", "Guest"].includes(role));
                        const roleVal = displayRoles[0] || "User";
                        sidebarRole.textContent = roleVal;
                        sidebarRole.setAttribute("title", roleVal);
                    });
            }

            if (sidebarAvatar) {
                if (user_image) {
                    sidebarAvatar.innerHTML = `
                        <img src="${user_image}" alt="user-image">
                    `;
                } else {
                    const firstLetter = (full_name || frappe.session.user || "?").charAt(0).toUpperCase();
                    sidebarAvatar.textContent = firstLetter;
                }
            }
        })
        .catch(err => console.error("Failed to load user avatar details:", err));


}


// function applyRoleBasedSidebar() {
//     const roles = frappe.user_roles || [];

//     let hideNonBilling = !roles.includes("System Manager");
//     let hideCustomerAnalysis = !roles.some(role => ["System Manager", "Tech Sales", "Sales Manager", "Sales User"].includes(role));

//     // Hide "Non Billing Customer" if user is not a System Manager
//     if (hideNonBilling) {
//         $('[data-page="non-billing-customer"]').closest('.side-nav-item').hide();
//     }

//     // Hide "Customer Analysis" if user is not System Manager or Tech Sales
//     if (hideCustomerAnalysis) {
//         $('[data-page="customer-analysis"]').closest('.side-nav-item').hide();
//         $('[data-page="renewal-analysis"]').closest('.side-nav-item').hide();
//     }

//     // Only hide the Reports menu if both items should be hidden
//     if (hideNonBilling && hideCustomerAnalysis) {
//         $('[data-menu-id="reports-menu"]').hide();
//     }
// }

function applyRoleBasedSidebar() {
    const roles = new Set(frappe.user_roles || []);
    const isAdmin = roles.has("Administrator");
    let pagePermissions = {};
    let reportPermissions = {};

    /**
     * Fetch page and report roles from backend
     * Returns: { pages: {page: [roles]}, reports: {report: [roles]} }
     */
    async function fetchPermissionsFromDoctype() {
        try {
            const response = await frappe.call({
                method: "renewal_module.api.get_page_and_report_permissions",
                async: true
            });
            if (response && response.message) {
                pagePermissions = response.message.pages || {};
                reportPermissions = response.message.reports || {};
                return { pagePermissions, reportPermissions };
            }
            return { pagePermissions: {}, reportPermissions: {} };
        } catch (error) {
            console.error("❌ Error fetching permissions:", error);
            return { pagePermissions: {}, reportPermissions: {} };
        }
    }

    /**
     * Check if user has permission to access a page or report
     * @param {string} pageId - The data-page value / page name
     * @param {string} reportId - The data-report value / report name
     * @returns {boolean} - True if user can access, false otherwise
     */
    function userCanAccess(pageId, reportId) {
        if (isAdmin) return true;
        if (reportId) {
            const requiredRoles = reportPermissions[reportId];
            if (!requiredRoles) return true;
            return requiredRoles.some(role => roles.has(role));
        }
        if (pageId) {
            const requiredRoles = pagePermissions[pageId];
            if (!requiredRoles) return true;
            return requiredRoles.some(role => roles.has(role));
        }
        return true;
    }

    function itemHasVisibleChildren(item) {
        if (!item.classList.contains("menu-nested")) return false;
        const subMenu = item.querySelector(".sub-menu");
        if (!subMenu) return false;
        const children = subMenu.querySelectorAll(":scope > .side-nav-item");
        for (let child of children) {
            if (child.style.display !== "none") {
                if (child.classList.contains("menu-nested")) {
                    if (itemHasVisibleChildren(child)) return true;
                } else {
                    return true;
                }
            }
        }
        return false;
    }

    function hideMenuItem(item) {
        item.style.display = "none";
        if (item.classList.contains("menu-nested")) {
            const subMenu = item.querySelector(".sub-menu");
            if (subMenu) {
                subMenu.querySelectorAll(".side-nav-item").forEach(child => hideMenuItem(child));
            }
        }
    }

    function applyPermissionsToItem(item) {
        const link = item.querySelector(".side-nav-link");
        const pageId = link ? link.getAttribute("data-page") : null;
        const reportId = link ? link.getAttribute("data-report") : null;
        if ((pageId || reportId) && !userCanAccess(pageId, reportId)) {
            hideMenuItem(item);
            return;
        }
        if (item.classList.contains("menu-nested")) {
            const subMenu = item.querySelector(".sub-menu");
            if (subMenu) {
                subMenu.querySelectorAll(":scope > .side-nav-item").forEach(child => applyPermissionsToItem(child));
            }
            if (!itemHasVisibleChildren(item)) {
                hideMenuItem(item);
            }
        } else if (!pageId && !reportId) {
            hideMenuItem(item);
        }
    }

    function menuHasVisibleChildren(menuParent) {
        const subMenu = menuParent.querySelector(".sub-menu");
        if (!subMenu) return false;
        const children = subMenu.querySelectorAll(":scope > .side-nav-item");
        for (let child of children) {
            if (child.style.display !== "none") {
                if (child.classList.contains("menu-nested")) {
                    if (itemHasVisibleChildren(child)) return true;
                } else {
                    return true;
                }
            }
        }
        return false;
    }

    function applyRoleFiltering() {
        const sidebar = document.querySelector(".sidebar");
        if (!sidebar) return;
        const menuParents = sidebar.querySelectorAll(".menu-parent");
        menuParents.forEach(menuParent => {
            const subMenu = menuParent.querySelector(".sub-menu");
            if (subMenu) {
                subMenu.querySelectorAll(":scope > .side-nav-item").forEach(item => applyPermissionsToItem(item));
            }
            if (!menuHasVisibleChildren(menuParent)) {
                menuParent.style.display = "none";
            }
        });
    }

    fetchPermissionsFromDoctype().then(() => {
        applyRoleFiltering();
    }).catch((error) => {
        console.error("❌ Failed to apply role-based sidebar:", error);
        applyRoleFiltering();
    });
}

