
(function seedRoleHomeRoute() {
    const supportRoles = new Set([
        "L1 - Tech Support",
        "L2 - Tech Support",
        "L3 - Tech Support",
        "Tech Support",
    ]);

    const salesRoles = new Set([
        "Sales User",
        "Sales Manager"
    ]);

    const currentPath = window.location.pathname.replace(/\/+$/, "") || "/";

    // Exit early if we're not on the base /app path — no redirect needed
    if (currentPath !== "/app") {
        return;
    }

    const roles =
        (frappe.boot && frappe.boot.user && frappe.boot.user.roles) ||
        frappe.user_roles ||
        [];

    const normalizedRoles = roles
        .map(role => String(role || "").trim())
        .filter(Boolean);

    const user = (frappe.session && frappe.session.user) || (frappe.boot && frappe.boot.user && frappe.boot.user.name) || "";
    const isAdmin = user === "Administrator" || normalizedRoles.includes("Administrator") || normalizedRoles.includes("System Manager");

    if (isAdmin) {
        try {
            localStorage.removeItem("session_last_route");
        } catch (e) {}
        return;
    }

    const isSupportUser = normalizedRoles.some(role => supportRoles.has(role));
    const isSalesUser = normalizedRoles.some(role => salesRoles.has(role));

    const targetRoute = isSupportUser
        ? "/app/support-dashboard-te-1"
        : isSalesUser
            ? "/app/home-crm"
            : null;

    if (!targetRoute) {
        return;
    }

    localStorage.setItem("session_last_route", targetRoute);
    if (frappe.re_route) {
        frappe.re_route[""] = targetRoute;
    }
})();

if (window.frappe) {
    window.frappe.re_route = window.frappe.re_route || {};
    window.frappe.re_route["designations"] = "saleiq-designations";
    window.frappe.re_route["people"] = "saleiq-people";
    window.frappe.re_route["teams"] = "saleiq-team";
    window.frappe.re_route["role-permission"] = "saleiq-role-permissi";
}

// Clean URLs that may carry a sub-path, e.g. /app/user-profile/<email>. frappe.re_route only matches the
// whole path, so these are handled here. The address bar is replaced (no extra history entry), so Back works.
//   /app/access-levels            -> saleiq-access-levels
//   /app/user-profile[/<user>]    -> saleiq-user-profile[/<user>]   (takes over Frappe's own user-profile page)
(function saleiqRouteAliases() {
    const ALIASES = {
        "access-levels": "saleiq-access-levels",
        "user-profile": "saleiq-user-profile",
    };
    const router = window.frappe && frappe.router;
    if (!router || typeof router.re_route !== "function" || router.__saleiqAliases) return;
    router.__saleiqAliases = true;
    const original = router.re_route;
    router.re_route = function (sub_path) {
        const parts = String(sub_path || "").split("/");
        const target = ALIASES[parts[0]];
        if (target) {
            frappe.route_flags.replace_route = true;
            frappe.set_route([target].concat(parts.slice(1)));
            return true;
        }
        return original.apply(this, arguments);
    };
})();

$(function () {

    const supportRoles = new Set([
        "L1 - Tech Support",
        "L2 - Tech Support",
        "L3 - Tech Support",
        "Tech Support",
    ]);

    const salesRoles = new Set([
        "Sales User",
        "Sales Manager"
    ]);

    function getRoles() {
        const roles =
            (frappe.boot && frappe.boot.user && frappe.boot.user.roles) ||
            frappe.user_roles ||
            [];

        const normalizedRoles = roles
            .map(role => String(role || "").trim())
            .filter(Boolean);

        return normalizedRoles;
    }

    function getTargetHref() {
        const roles = getRoles();
        const user = (frappe.session && frappe.session.user) || (frappe.boot && frappe.boot.user && frappe.boot.user.name) || "";

        // 🔴 HARD ADMIN OVERRIDE
        if (user === "Administrator" || roles.includes("Administrator") || roles.includes("System Manager")) {
            try {
                localStorage.removeItem("session_last_route");
            } catch (e) {}
            return "/app";
        }

        const isSupportUser = roles.some(role => supportRoles.has(role));
        const isSalesUser = roles.some(role => salesRoles.has(role));

        const route = isSupportUser
            ? "/app/support-dashboard-te-1"
            : isSalesUser
                ? "/app/home-crm"
                : "/app";

        return route;
    }

    function updateNavbarHomeHref(reason) {
        const href = getTargetHref();
        const $home = $(".navbar-home");

        if ($home.length) {
            $home.attr("href", href);
        }
    }

    function scheduleUpdate(reason, attempt) {
        const tryCount = attempt || 0;
        updateNavbarHomeHref(reason);

        const rolesReady = getRoles().length > 0;
        if (!rolesReady && tryCount < 5) {
            setTimeout(() => scheduleUpdate(reason, tryCount + 1), 300);
        }
    }

    function navigateToTarget(href) {
        if (!href) return;

        if (href.startsWith("/app/") && frappe.set_route) {
            const route = href.replace(/^\/app\/?/, "");
            if (route) {
                frappe.set_route(route);
                return;
            }
        }

        window.location.assign(href);
    }

    function redirectFromBareApp(reason, attempt) {
        const tryCount = attempt || 0;
        const currentPath = window.location.pathname.replace(/\/+$/, "") || "/";
        if (currentPath !== "/app") {
            return;
        }

        const user = (frappe.session && frappe.session.user) || (frappe.boot && frappe.boot.user && frappe.boot.user.name) || "";
        const roles = getRoles();
        const normalizedRoles = roles.map(r => String(r || "").trim()).filter(Boolean);
        const isAdmin = user === "Administrator" || normalizedRoles.includes("Administrator") || normalizedRoles.includes("System Manager");

        if (isAdmin) {
            try {
                localStorage.removeItem("session_last_route");
            } catch (e) {}
            return;
        }

        const rolesReady = roles.length > 0;
        if (!rolesReady && tryCount < 10) {
            setTimeout(() => redirectFromBareApp(reason, tryCount + 1), 300);
            return;
        }

        const href = getTargetHref();
        if (!href || href === "/app") {
            return;
        }

        if (window.location.pathname.replace(/\/+$/, "") === href.replace(/\/+$/, "")) {
            return;
        }

        window.location.replace(href);
    }

    // Set href AFTER desk is fully ready
    frappe.after_ajax(() => {
        scheduleUpdate("after-ajax");
        redirectFromBareApp("after-ajax");
    });

    if (frappe.router && frappe.router.on) {
        frappe.router.on("change", () => {
            scheduleUpdate("route-change");
        });
    }

    function bindHomeRedirect() {
        $(document)
            .off("click.brandHomeRedirect", ".navbar-home, .navbar-home *, .app-logo, .brand a, .brand img, .log a, .log img")
            .on("click.brandHomeRedirect", ".navbar-home, .navbar-home *, .app-logo, .brand a, .brand img, .log a, .log img", function (e) {
                e.preventDefault();
                e.stopPropagation();
                if (e.stopImmediatePropagation) {
                    e.stopImmediatePropagation();
                }

                const href = getTargetHref();
                navigateToTarget(href);
            });
    }

    bindHomeRedirect();

    scheduleUpdate("initial");
    redirectFromBareApp("initial");

    (function seedWithFallback(attempt) {
        const tryCount = attempt || 0;
        const currentPath = window.location.pathname.replace(/\/+$/, "") || "/";
        if (currentPath !== "/app") return;

        const user = (frappe.session && frappe.session.user) || (frappe.boot && frappe.boot.user && frappe.boot.user.name) || "";
        const roles = (frappe.boot && frappe.boot.user && frappe.boot.user.roles) || frappe.user_roles || [];
        const normalizedRoles = roles.map(r => String(r || "").trim()).filter(Boolean);
        const isAdmin = user === "Administrator" || normalizedRoles.includes("Administrator") || normalizedRoles.includes("System Manager");

        if (isAdmin) {
            try {
                localStorage.removeItem("session_last_route");
            } catch (e) {}
            return;
        }

        if (window.frappe && frappe.boot && frappe.boot.role_home_route) {
            const targetRoute = frappe.boot.role_home_route;
            try {
                localStorage.setItem("session_last_route", targetRoute);
            } catch (e) {
                try { document.cookie = "session_last_route=" + encodeURIComponent(targetRoute) + "; path=/"; } catch (e2) { }
                window.session_last_route = targetRoute;
            }
            if (window.frappe && frappe.re_route) frappe.re_route[""] = targetRoute;
            if (window.location.pathname.replace(/\/+$/, "") !== targetRoute.replace(/\/+$/, "")) {
                try { window.location.replace(targetRoute); } catch (e) { }
            }
            return;
        }

        if (normalizedRoles.length === 0 && tryCount < 10) {
            setTimeout(() => seedWithFallback(tryCount + 1), 300);
            return;
        }

        const supportRoles = new Set([
            "L1 - Tech Support",
            "L2 - Tech Support",
            "L3 - Tech Support",
            "Tech Support",
        ]);

        const salesRoles = new Set([
            "Sales User",
            "Sales Manager"
        ]);

        const isSupportUser = normalizedRoles.some(role => supportRoles.has(role));
        const isSalesUser = normalizedRoles.some(role => salesRoles.has(role));

        const targetRoute = isSupportUser
            ? "/app/support-dashboard-te-1"
            : isSalesUser
                ? "/app/home-crm"
                : null;

        if (!targetRoute) return;

        try {
            localStorage.setItem("session_last_route", targetRoute);
        } catch (e) {
            console.warn("[BrandClick] localStorage blocked, falling back:", e);
            try { document.cookie = "session_last_route=" + encodeURIComponent(targetRoute) + "; path=/"; } catch (e2) { }
            window.session_last_route = targetRoute;
        }

        if (window.frappe && frappe.re_route) frappe.re_route[""] = targetRoute;

        if (window.location.pathname.replace(/\/+$/, "") !== targetRoute.replace(/\/+$/, "")) {
            try { window.location.replace(targetRoute); } catch (e) { }
        }
    })(0);

    if (window.frappe) {
        frappe.re_route = frappe.re_route || {};
        frappe.re_route["designations"] = "saleiq-designations";
        frappe.re_route["people"] = "saleiq-people";
        frappe.re_route["teams"] = "saleiq-team";
        frappe.re_route["role-permission"] = "saleiq-role-permissi";
    }
});