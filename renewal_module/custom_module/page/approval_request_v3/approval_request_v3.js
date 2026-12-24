// ============================================================================
// Approval Request v3 Page Controller
// Route: approval-request-v3
// Fully dynamic data integration with Frappe Backend with Permission & Access Control
// ============================================================================

const APPR_ROUTE = "approval-request-v3";
const APPR_TYPES = { PT: "Payment terms", ORC: "ORC", COF: "COF" };
// The list without any filter. Filters, links, saved filters and the dashboard all use these keys.
const APPR_VIEW = {
	category: "All", status: "Pending", search: "", raiser: [], cust: [], date: "All time", from: null, to: null, amount: "Any",
	urgent: 0, adv: [], sort: null, dir: "desc"
};
// Advanced filter: [field, label, kind] and the operators of each kind (same as ADVANCED_FIELDS on the server)
const APPR_ADV_FIELDS = [
	["amount", "Amount", "number"], ["margin", "Margin %", "number"], ["created_at", "Request date", "date"], ["customer", "Customer", "text"],
	["reference", "Reference", "text"], ["raised_by", "Raised by", "text"], ["id", "ID", "text"], ["remarks", "Remarks", "text"]
];
const APPR_ADV_OPS = {
	text: [["like", "Contains"], ["not like", "Does not contain"], ["=", "Equals"], ["!=", "Not equals"]],
	number: [[">=", "At least"], ["<=", "At most"], ["=", "Equals"]],
	date: [[">=", "On or after"], ["<=", "On or before"], ["=", "On"]]
};
// Saved filters are kept per user in Frappe's user settings under this name
const APPR_SETTINGS = "Approval Request v3";
const APPR_API = "renewal_module.custom_module.page.approval_request_v3.approval_request_v3";

frappe.pages['approval-request-v3'].on_page_load = function (wrapper) {
	frappe.approval_request_v3_page = new approvalrequestv3page(wrapper);
};

let approvalrequestv3RouterBound = false;
function bindapprovalrequestv3RouterHandler() {
	if (approvalrequestv3RouterBound) return;
	approvalrequestv3RouterBound = true;

	if (frappe.router && frappe.router.on) {
		frappe.router.on("change", () => {
			const route = (frappe.get_route && frappe.get_route()) || [];
			if (route[0] === "approval-request-v3" && frappe.approval_request_v3_page) {
				frappe.approval_request_v3_page.setActiveSidebar();
				const $content = $("#support-page-content");
				if ($content.find("#apprv3-root").length) {
					frappe.approval_request_v3_page.$content = $content;
					frappe.approval_request_v3_page.handleRoute();
				}
			}
		});
	}

	$(window).off("popstate.apprv3RouteSync").on("popstate.apprv3RouteSync", () => {
		const route = (frappe.get_route && frappe.get_route()) || [];
		if (route[0] === "approval-request-v3" && frappe.approval_request_v3_page) {
			const $content = $("#support-page-content");
			if ($content.find("#apprv3-root").length) {
				frappe.approval_request_v3_page.$content = $content;
				frappe.approval_request_v3_page.handleRoute();
			}
		}
	});
}

frappe.pages['approval-request-v3'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "approval-request-v3");
	ensureapprovalrequestv3Assets();
	bindapprovalrequestv3ModalCloseHandlers();
	bindapprovalrequestv3RouterHandler();

	const ensureSupportLayoutLoaded = (cb) => {
		if (typeof DOMPurify === "undefined") {
			frappe.require("https://cdn.jsdelivr.net/npm/dompurify@2.4.0/dist/purify.min.js");
		}
		if (typeof loadSupportLayout === "function") return cb();
		frappe.require(["/assets/renewal_module/js/issue_themes/support_layout2.js"], () => {
			setTimeout(cb, 10);
		});
		frappe.require(["/assets/renewal_module/css/issue_themes/support_theme2.css"]);
	};

	ensureSupportLayoutLoaded(() => {
		loadSupportLayout(pageWrapper, () => {
			if (!frappe.approval_request_v3_page || frappe.approval_request_v3_page.wrapper !== pageWrapper) {
				frappe.approval_request_v3_page = new approvalrequestv3page(pageWrapper);
			}
			frappe.approval_request_v3_page.render();
		});
	});
};

function ensureapprovalrequestv3Assets() {
	if (!document.querySelector('link[data-approval-request-v3-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&display=swap";
		link.setAttribute("data-approval-request-v3-fonts", "1");
		document.head.appendChild(link);
	}
}

let approvalrequestv3ModalCloseHandlersBound = false;

function bindapprovalrequestv3ModalCloseHandlers() {
	if (approvalrequestv3ModalCloseHandlersBound) return;
	approvalrequestv3ModalCloseHandlersBound = true;

	$(document)
		.off("click.approvalrequestv3ModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']")
		.on("click.approvalrequestv3ModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']", function (e) {
			e.preventDefault();
			e.stopPropagation();
			const $modal = $(this).closest(".modal");
			if ($modal.length && $modal.modal) {
				$modal.modal("hide");
			} else if ($modal.length) {
				$modal.removeClass("show").hide();
			}
			$(".modal-backdrop").remove();
		});
}

class approvalrequestv3page {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: "",
			single_column: true,
		});

		// Dynamic state management
		this.currentView = "list"; // 'list' | 'detail'
		this.setView({});
		this.selectedIds = new Set();
		this.selectedRowsMap = new Map(); // id -> full row object for accurate multi-page totals
		this.pageSize = 20;
		this.data = [];
		this.totalCount = 0;
		this.categoryCounts = { All: 0, PT: 0, ORC: 0, COF: 0 };
		this.statusCounts = { Pending: 0, Approved: 0, Rejected: 0, All: 0 };
		this.userCanApprove = false;
		this.accessibleTypes = ["PT", "ORC", "COF"];
		this.hasAnyAccess = true;
		this.filterOptions = {
			customers: [],
			raisers: [],
			amounts: ["Any", "< 1L", "1L - 10L", "> 10L"],
			dates: ["All time", "Today", "This week", "This month", "This quarter"]
		};
		this.selectedDetailItem = null;

		// Deterministic avatar color palette
		this.avatarPalette = [
			{ bg: "#e8edff", col: "#2f4de0" },
			{ bg: "#fce7f3", col: "#be185d" },
			{ bg: "#e6f6f4", col: "#0f766e" },
			{ bg: "#fff0e2", col: "#c2410c" },
			{ bg: "#f3e8ff", col: "#7e22ce" },
			{ bg: "#ecfdf5", col: "#047857" },
			{ bg: "#fee2e2", col: "#b91c1c" },
			{ bg: "#fef3c7", col: "#b45309" }
		];
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) {
				setTimeout(waitForContent, 50);
				return;
			}
			if ($content.find("#apprv3-root").length) {
				this.$content = $content;
				this.setActiveSidebar();
				this.handleRoute();
				return;
			}
			$content.empty().append(frappe.render_template("approval_request_v3", {}));
			this.$content = $content;
			this._lastHandledRouteKey = null;
			this.setActiveSidebar();
			this.bindEvents();
			this.syncControlsFromState();
			this.handleRoute();
		};
		waitForContent();
	}

	// ---------- filters as one object ----------

	// Set every filter at once; what is left out goes back to its default
	setView(view) {
		const v = Object.assign({}, APPR_VIEW, view);
		this.activeCategory = v.category; // 'All' | 'PT' | 'ORC' | 'COF'
		this.activeStatus = v.status; // 'Pending' | 'Approved' | 'Rejected' | 'All'
		this.searchQuery = v.search;
		this.filters = {
			raiser: [...v.raiser], cust: [...v.cust], date: v.date, from: v.from, to: v.to, amount: v.amount,
			urgent: v.urgent, adv: v.adv.map((c) => [...c])
		};
		this.sort = { field: v.sort, dir: v.dir };
		this.activeSaved = null;
		this.currentPage = 1;
	}

	getView() {
		return Object.assign(
			{ category: this.activeCategory, status: this.activeStatus, search: this.searchQuery, sort: this.sort.field, dir: this.sort.dir },
			this.filters
		);
	}

	// Only what differs from the defaults
	viewChanges() {
		const view = this.getView();
		return Object.fromEntries(Object.entries(view).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(APPR_VIEW[k]) && !(k === "dir" && !view.sort)));
	}

	applyView(view) {
		this.setView(view);
		this.selectedIds.clear();
		this.selectedRowsMap.clear();
		this.syncControlsFromState();
	}

	// Change some filters and reload from the first page
	changeFilters(changes) {
		Object.assign(this.filters, changes);
		this.filtersChanged();
	}

	filtersChanged() {
		this.currentPage = 1;
		this.activeSaved = null;
		this.syncControlsFromState();
		this.fetchData();
	}

	// /app/approval-request-v3?status=Approved&category=PT&cust=A&cust=B&amount=...
	syncUrl() {
		const path = `/app/${APPR_ROUTE}`;
		if (this.currentView !== "list" || this.getRouteParams().view !== "list" || !window.location.pathname.startsWith(path)) return;
		const q = new URLSearchParams();
		Object.entries(this.viewChanges()).forEach(([k, v]) => {
			if (k === "adv") q.set(k, JSON.stringify(v));
			else [].concat(v).forEach((x) => q.append(k, x));
		});
		const qs = q.toString();
		this._listQuery = qs ? "?" + qs : "";
		if (window.location.search !== this._listQuery) {
			// replaceState: changing a filter doesn't add a Back step
			window.history.replaceState(window.history.state, "", path + this._listQuery);
		}
	}

	// Filters sent by the Approval Dashboard, or from the link (a refreshed, shared or Back page)
	readIncomingFilters() {
		const preset = frappe.approval_list_preset;
		const query = window.location.search;
		frappe.approval_list_preset = null;
		if (query) frappe.route_options = null; // Frappe copies the query here; don't let it filter the next list
		if (preset) return this.applyView(preset);
		if (!query || query === this._listQuery) return;

		const q = new URLSearchParams(query), view = {};
		const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || "") && !isNaN(Date.parse(v));
		const pick = (k, ok) => {
			if (ok(q.get(k))) view[k] = q.get(k);
		};
		pick("category", (v) => v in APPR_TYPES);
		pick("status", (v) => ["All", "Pending", "Approved", "Rejected", "Withdrawn", "Superseded"].includes(v));
		pick("date", (v) => this.filterOptions.dates.includes(v));
		pick("amount", (v) => this.filterOptions.amounts.includes(v));
		pick("sort", (v) => this.$content.find(`.apprv3-sort[data-sort="${frappe.utils.escape_html(v || "")}"]`).length);
		pick("dir", (v) => ["asc", "desc"].includes(v));
		view.search = (q.get("search") || "").trim();
		view.raiser = q.getAll("raiser").filter(Boolean);
		view.cust = q.getAll("cust").filter(Boolean);
		if (isDate(q.get("from")) && isDate(q.get("to"))) Object.assign(view, { from: q.get("from"), to: q.get("to") });
		if (q.get("urgent") === "1") view.urgent = 1;
		try {
			const known = (c) => APPR_ADV_FIELDS.some((f) => f[0] === c[0] && APPR_ADV_OPS[f[2]].some((o) => o[0] === c[1]));
			view.adv = JSON.parse(q.get("adv") || "[]").filter((c) => Array.isArray(c) && c.length === 3 && known(c));
		} catch (e) {
			view.adv = [];
		}
		this.applyView(view);
	}

	getRouteParams() {
		const route = (frappe.get_route && frappe.get_route()) || [];
		if (route[0] !== "approval-request-v3") return { view: "list", id: null };

		const p1 = route[1] ? decodeURIComponent(route[1]).trim() : "";
		const p2 = route[2] ? decodeURIComponent(route[2]).trim() : "";

		if (!p1 || p1 === "list") {
			return { view: "list", id: null };
		}
		if (p1 === "dashboard") {
			return { view: "dashboard", id: null };
		}
		if (p1 === "detail") {
			return { view: "detail", id: p2 || null };
		}
		return { view: "detail", id: p1 };
	}

	syncControlsFromState() {
		if (!this.$content || !this.$content.length) return;

		this.$content.find(".apprv3-cat-tab").removeClass("is-active");
		this.$content.find(`.apprv3-cat-tab[data-cat="${this.activeCategory}"]`).addClass("is-active");

		this.$content.find(".apprv3-status-btn").removeClass("is-active");
		this.$content.find(`.apprv3-status-btn[data-status="${this.activeStatus}"]`).addClass("is-active");

		const $searchInput = this.$content.find("#apprv3-search-input");
		const $searchClear = this.$content.find("#apprv3-search-clear");
		$searchInput.val(this.searchQuery || "");
		if (this.searchQuery) {
			$searchClear.show();
		} else {
			$searchClear.hide();
		}

		this.updateFilterButtons();
		this.renderChips();
		this.updateSortHeaders();
		this.updateCategoryTabsVisibility();
		this.updateCategoryCounts();
		this.updateStatusCounts();
		this.populateFilterDropdowns();
	}

	handleRoute() {
		if (!this.$content || !this.$content.length) return;
		const params = this.getRouteParams();

		const routeKey = `${params.view}:${params.id || ""}`;
		const now = Date.now();
		if (this._lastHandledRouteKey === routeKey && (now - (this._lastHandledRouteTime || 0)) < 250) {
			return;
		}
		this._lastHandledRouteKey = routeKey;
		this._lastHandledRouteTime = now;

		if (params.view === "dashboard") {
			// The dashboard has its own page now; keep old links working
			frappe.route_flags.replace_route = true;
			frappe.set_route("approval-dashboard");
			return;
		}

		if (params.view === "detail") {
			const targetId = params.id;
			const cached =
				(this.selectedDetailItem && (!targetId || this.selectedDetailItem.id === targetId) ? this.selectedDetailItem : null) ||
				(targetId ? this.data.find((x) => x.id === targetId) : null) ||
				(targetId ? this.selectedRowsMap.get(targetId) : null);

			if (cached) {
				// Drop earlier detail data so a revisited request is loaded fresh
				this.selectedDetailItem = Object.assign({}, cached, { detail: null });
				this.switchView("detail", { updateRoute: false });
				if (!this.data.length) {
					this.fetchData({ keepView: true });
				}
				return;
			}

			if (targetId) {
				this.selectedDetailItem = null;
				this.switchView("detail", { updateRoute: false, deferItem: true });
				this.showDetailMessage(`Loading ${this.esc(targetId)}…`);

				const self = this;
				frappe.call({
					method: `${APPR_API}.get_approval_detail`,
					args: { request_id: targetId },
					callback: function (r) {
						if (self.getRouteParams().id !== targetId) return; // moved on while loading
						if (r && r.message) {
							self.selectedDetailItem = r.message;
							if (self.currentView === "detail") {
								self.renderDetailPane();
							}
							if (!self.data.length) {
								self.fetchData({ keepView: true });
							}
						} else {
							frappe.show_alert({
								message: __("Approval request {0} not found or inaccessible.", [frappe.utils.escape_html(targetId)]),
								indicator: "orange"
							});
							self.switchView("list", { updateRoute: true });
							self.fetchData();
						}
					},
					error: function () {
						self.switchView("list", { updateRoute: true });
						self.fetchData();
					}
				});
				return;
			}

			this.switchView("detail", { updateRoute: false });
			if (!this.data.length) {
				this.fetchData({ keepView: true });
			}
			return;
		}

		this.readIncomingFilters();
		this.switchView("list", { updateRoute: false });
		this.fetchData();
	}


	setActiveSidebar() {
		const route = frappe.get_route();
		const baseRoute = route[0]; // "approval-request-v3"
		$(".side-nav-link").removeClass("active-menu");
		$(".side-nav-item").removeClass("active-menu-item");
		$(".menu-parent").removeClass("active");

		$(`.side-nav-link[data-page="${baseRoute}"]`).each(function () {
			$(this).addClass("active-menu");
			const $item = $(this).closest(".side-nav-item");
			$item.addClass("active-menu-item");
			const $parent = $(this).closest(".menu-parent");
			if ($parent.length) {
				$parent.addClass("active");
			}
		});

		if (window.syncSupportSidebarArrows) {
			window.syncSupportSidebarArrows();
		}
	}

	bindEvents() {
		const self = this;

		// Back to list button in Detail
		this.$content.find("[data-back-to-list='1']").on("click", function () {
			self.switchView("list");
		});

		// 2. Search Box
		const $searchInput = this.$content.find("#apprv3-search-input");
		const $searchClear = this.$content.find("#apprv3-search-clear");
		let searchTimer = null;

		$searchInput.on("input", function () {
			const val = $(this).val();
			if (val) {
				$searchClear.show();
			} else {
				$searchClear.hide();
			}
			clearTimeout(searchTimer);
			searchTimer = setTimeout(() => {
				self.searchQuery = val.trim();
				self.currentPage = 1;
				self.activeSaved = null;
				self.renderChips();
				self.updateFilterButtons();
				self.fetchData();
			}, 250);
		});

		$searchClear.on("click", function () {
			$searchInput.val("").trigger("input");
		});

		// 3. Category Tabs
		this.$content.find(".apprv3-cat-tab").on("click", function () {
			self.activeCategory = $(this).data("cat");
			self.filtersChanged();
		});

		// 4. Status Switcher
		this.$content.find(".apprv3-status-btn").on("click", function () {
			self.activeStatus = $(this).data("status");
			self.filters.urgent = 0;
			self.filtersChanged();
		});

		// 5. Popover Filter Dropdowns
		this.bindFilterPopovers();

		// 6. Column sorting & Refresh
		this.$content.find(".apprv3-sort").on("click", function () {
			self.sortBy($(this).data("sort"));
		});

		this.$content.find("#apprv3-btn-refresh").on("click", function () {
			const $btn = $(this);
			if ($btn.hasClass("is-refreshing")) return;
			$btn.addClass("is-refreshing");
			const done = () => $btn.removeClass("is-refreshing");
			self.fetchData().then(done, done);
		});

		// 7. Bulk Selection Bar Actions
		this.$content.find("#apprv3-bulk-clear").on("click", function () {
			self.selectedIds.clear();
			self.selectedRowsMap.clear();
			self.updateRowCheckboxes();
			self.updateSelectionBanner();
		});

		this.$content.find("#apprv3-bulk-approve").on("click", function () {
			self.bulkApproveSelected();
		});

		this.$content.find("#apprv3-bulk-reject").on("click", function () {
			self.bulkRejectSelected();
		});

		// 8. Table Header Select All Checkbox (Only selects rows user is permitted to approve)
		this.$content.find("#apprv3-chk-all").on("click", function () {
			const isChecked = $(this).hasClass("is-checked");
			const selectableRows = self.data.filter((row) => row.can_approve && (row.status || "Pending") === "Pending");
			if (!selectableRows.length) return;

			if (isChecked) {
				selectableRows.forEach((row) => {
					self.selectedIds.delete(row.id);
					self.selectedRowsMap.delete(row.id);
				});
			} else {
				selectableRows.forEach((row) => {
					self.selectedIds.add(row.id);
					self.selectedRowsMap.set(row.id, row);
				});
			}
			self.updateRowCheckboxes();
			self.updateSelectionBanner();
		});

		// 9. Reset Filters button in Empty State
		this.$content.find("#apprv3-btn-reset-filters").on("click", function () {
			self.resetFilters();
		});

		// 10. Pagination Controls
		this.$content.find("#apprv3-footer").on("click", "[data-pg]", function () {
			self.currentPage = Number($(this).data("pg"));
			self.fetchData();
		});

		// 11. Detail View Actions
		this.bindRichDetailEvents();
		this.$content.find("#detail-btn-approve").on("click", function () {
			if (self.selectedDetailItem && self.selectedDetailItem.can_approve) {
				self.approveSingleRequest(self.selectedDetailItem);
			}
		});
		this.$content.find("#detail-btn-reject").on("click", function () {
			if (self.selectedDetailItem && self.selectedDetailItem.can_approve) {
				self.rejectSingleRequest(self.selectedDetailItem);
			}
		});
	}

	brandColor(b) {
		const PAL = [
			["#fff1f2", "#c81e3a"],
			["#e0f2fe", "#0369a1"],
			["#eef2ff", "#3730a3"],
			["#ecfdf5", "#047857"],
			["#fff7ed", "#c2410c"],
			["#fdf4ff", "#a21caf"],
			["#f0fdfa", "#0f766e"]
		];
		if (!b) return ["#f1f3f9", "#4b5270"];
		let h = 0;
		for (let i = 0; i < b.length; i++) h = (h * 31 + b.charCodeAt(i)) % 997;
		return PAL[h % PAL.length];
	}

	adjustPopupPosition($pop) {
		if (!$pop || !$pop.length) return;
		$pop.css({ left: "", right: "", "max-width": "" });
		const page = this.$content.find("#apprv3-root")[0].getBoundingClientRect();
		if (page.width <= 720) return; // phones: the stylesheet makes it as wide as the filter bar
		if ($pop[0].getBoundingClientRect().right > page.right - 12) $pop.css({ left: "auto", right: "0" });
		if ($pop[0].getBoundingClientRect().left < page.left + 10) $pop.css({ left: "0", right: "auto" });
	}

	closePopups(applyPending = true) {
		if (this._activePickClose) {
			const fn = this._activePickClose;
			this._activePickClose = null;
			fn(applyPending);
			return;
		}
		if (this.$content) {
			this.$content.find(".apprv3-pop").remove();
			this.$content.find(".apprv3-filter-pill").removeClass("is-open");
		}
	}

	updateFilterButtons() {
		if (!this.$content) return;

		// 1. Raiser
		const $btnRaiser = this.$content.find("#btn-filter-raiser");
		const $lblRaiser = this.$content.find("#label-filter-raiser");
		const $bdRaiser = $btnRaiser.find(".bd");
		const raisers = Array.isArray(this.filters.raiser) ? this.filters.raiser : (this.filters.raiser && this.filters.raiser !== "Anyone" ? [this.filters.raiser] : []);
		if (!raisers.length) {
			$lblRaiser.text("Raised by: Anyone");
			$btnRaiser.removeClass("on");
			$bdRaiser.hide();
		} else if (raisers.length === 1) {
			$lblRaiser.text(`Raised by: ${raisers[0]}`);
			$btnRaiser.addClass("on");
			$bdRaiser.hide();
		} else {
			$lblRaiser.text(`Raised by: ${raisers.length} selected`);
			$btnRaiser.addClass("on");
			$bdRaiser.text(raisers.length).show();
		}

		// 2. Customer
		const $btnCust = this.$content.find("#btn-filter-cust");
		const $lblCust = this.$content.find("#label-filter-cust");
		const $bdCust = $btnCust.find(".bd");
		const custs = Array.isArray(this.filters.cust) ? this.filters.cust : (this.filters.cust && this.filters.cust !== "All" ? [this.filters.cust] : []);
		if (!custs.length) {
			$lblCust.text("Customer: All");
			$btnCust.removeClass("on");
			$bdCust.hide();
		} else if (custs.length === 1) {
			$lblCust.text(`Customer: ${custs[0]}`);
			$btnCust.addClass("on");
			$bdCust.hide();
		} else {
			$lblCust.text(`Customer: ${custs.length} selected`);
			$btnCust.addClass("on");
			$bdCust.text(custs.length).show();
		}

		// 3. Date
		const $btnDate = this.$content.find("#btn-filter-date");
		const $lblDate = this.$content.find("#label-filter-date");
		const user = (d) => frappe.datetime.str_to_user(d);
		const dt = this.filters.from ? `${user(this.filters.from)} – ${user(this.filters.to)}` : this.filters.date || "All time";
		$lblDate.text(`Date: ${dt}`);
		if (dt !== "All time") {
			$btnDate.addClass("on");
		} else {
			$btnDate.removeClass("on");
		}

		// 4. Amount
		const $btnAmt = this.$content.find("#btn-filter-amount");
		const $lblAmt = this.$content.find("#label-filter-amount");
		const amt = this.filters.amount || "Any";
		$lblAmt.text(`Amount: ${amt}`);
		if (amt !== "Any") {
			$btnAmt.addClass("on");
		} else {
			$btnAmt.removeClass("on");
		}

		// 5. Advanced and saved filters
		const nAdv = this.filters.adv.length;
		this.$content.find("#btn-filter-adv").toggleClass("on", nAdv > 0).find(".bd").text(nAdv).toggle(nAdv > 0);
		this.$content.find("#btn-filter-saved").toggleClass("on", Boolean(this.activeSaved)).find(".lbl").text(this.activeSaved || __("Saved filters"));
	}

	bindFilterPopovers() {
		const self = this;
		this.$content.find(".apprv3-filter-bar").off("click.apprv3f").on("click.apprv3f", "[data-pick]", function (e) {
			e.stopPropagation();
			const kind = $(this).data("pick");
			const $host = $(this).closest(".apprv3-popover-anchor");
			const wasOpen = $host.find(".apprv3-pop").length > 0;
			self.closePopups(true);
			if (wasOpen) return;
			if (kind === "adv") self.openAdvanced($host);
			else if (kind === "saved") self.openSaved($host);
			else self.openListPick(kind, $host);
		});

		$(document).off("click.apprv3pop").on("click.apprv3pop", function (e) {
			if (!$(e.target).closest(".apprv3-popover-anchor").length) {
				self.closePopups(true);
			}
		});
	}

	async openListPick(kind, $host) {
		const self = this;
		const esc = frappe.utils.escape_html;
		const ini = (s) => (s || "?").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

		const $btn = $host.find(".apprv3-filter-pill");
		$btn.addClass("is-open");

		let isDirty = false;

		// --- DATE / AMOUNT: Single-Choice with search ---
		if (kind === "date" || kind === "amount") {
			const isDate = kind === "date";
			const currentVal = isDate ? (this.filters.date || "All time") : (this.filters.amount || "Any");
			let chosen = currentVal;

			const defaultOptions = isDate
				? (this.filterOptions.dates && this.filterOptions.dates.length ? this.filterOptions.dates : ["All time", "Today", "This week", "This month", "This quarter"])
				: (this.filterOptions.amounts && this.filterOptions.amounts.length ? this.filterOptions.amounts : ["Any", "< 1L", "1L - 10L", "> 10L"]);

			const placeholder = isDate ? "Search date range..." : "Search amount range...";
			const defaultVal = isDate ? "All time" : "Any";

			const $p = $(`<span class="apprv3-pop">
				<span class="q">
					<input placeholder="${placeholder}" autocomplete="off">
					<button class="apprv3-q-clear" type="button" style="display:none;" title="Clear search">×</button>
				</span>
				<span class="ls"></span>
				<span class="ft">
					<button class="clr" type="button">Clear</button>
					<button class="ok" type="button">Done</button>
				</span>
			</span>`).appendTo($host);

			this.adjustPopupPosition($p);
			$p.on("click", (e) => e.stopPropagation());

			const draw = (list) => {
				const html = list.length ? list.map((opt) => {
					const on = opt === chosen;
					const dotColor = on ? "#2f4de0" : "#9aa1bd";
					return `<button class="op ${on ? "on" : ""}" data-v="${esc(opt)}" type="button">
						<span class="apprv3-lck ${on ? "on" : ""}">${on ? "✓" : ""}</span>
						<span class="dot" style="background:${dotColor}"></span>
						<span style="min-width:0;flex-grow:1"><b>${esc(opt)}</b></span>
					</button>`;
				}).join("") : `<span class="none">No matches</span>`;
				$p.find(".ls").html(html);
			};

			const filterOptions = (q) => {
				const qTrim = (q || "").trim().toLowerCase();
				if (!qTrim) {
					const sel = defaultOptions.filter((o) => o === chosen);
					const rest = defaultOptions.filter((o) => o !== chosen);
					draw([...sel, ...rest]);
				} else {
					const filtered = defaultOptions.filter((o) => o.toLowerCase().includes(qTrim));
					draw(filtered);
				}
			};

			filterOptions("");

			$p.on("click", "[data-v]", function (e) {
				e.preventDefault();
				e.stopPropagation();
				const v = String($(this).attr("data-v") || "");
				chosen = v;
				isDirty = true;
				$p.find(".op").removeClass("on").find(".apprv3-lck").removeClass("on").text("");
				$p.find(".op .dot").css("background", "#9aa1bd");
				$(this).addClass("on").find(".apprv3-lck").addClass("on").text("✓");
				$(this).find(".dot").css("background", "#2f4de0");
			});

			const apply = () => {
				self._activePickClose = null;
				$p.remove();
				$btn.removeClass("is-open");
				self.changeFilters(isDate ? { date: chosen, from: null, to: null } : { amount: chosen });
			};

			this._activePickClose = (shouldApply) => {
				if (shouldApply && isDirty) {
					apply();
				} else {
					$p.remove();
					$btn.removeClass("is-open");
				}
			};

			$p.find(".ok").on("click", (e) => {
				e.preventDefault();
				e.stopPropagation();
				apply();
			});

			$p.find(".clr").on("click", (e) => {
				e.preventDefault();
				e.stopPropagation();
				chosen = defaultVal;
				apply();
			});

			let t;
			const $qInp = $p.find(".q input");
			const $qClr = $p.find(".apprv3-q-clear");

			$qInp.on("input", (e) => {
				clearTimeout(t);
				const val = e.target.value;
				if (val) {
					$qClr.show();
				} else {
					$qClr.hide();
				}
				t = setTimeout(() => filterOptions(val), 150);
			});

			$qClr.on("click", (e) => {
				e.preventDefault();
				e.stopPropagation();
				$qInp.val("").focus();
				$qClr.hide();
				filterOptions("");
			});

			return;
		}

		// --- RAISED BY / CUSTOMER: Multi-select with Search & Avatars ---
		const isRaiser = kind === "raiser";
		const currentPicked = isRaiser
			? (Array.isArray(this.filters.raiser) ? this.filters.raiser.slice() : (this.filters.raiser && this.filters.raiser !== "Anyone" ? [this.filters.raiser] : []))
			: (Array.isArray(this.filters.cust) ? this.filters.cust.slice() : (this.filters.cust && this.filters.cust !== "All" ? [this.filters.cust] : []));

		const picked = currentPicked.map((v) => String(v));

		const placeholder = isRaiser ? "Search raiser or user..." : "Name, sales person, territory";
		const $p = $(`<span class="apprv3-pop">
			<span class="q">
				<input placeholder="${placeholder}" autocomplete="off">
				<button class="apprv3-q-clear" type="button" style="display:none;" title="Clear search">×</button>
			</span>
			<span class="ls"><span class="none">Loading…</span></span>
			<span class="ft">
				<button class="clr" type="button">Clear</button>
				<button class="ok" type="button">Done</button>
			</span>
		</span>`).appendTo($host);

		this.adjustPopupPosition($p);
		$p.on("click", (e) => e.stopPropagation());

		// "Sales person · Territory" under a customer
		const note = (info) => (info ? [info.sales_person, info.territory].filter(Boolean).join(" · ") : "");
		const search = async (q) => {
			const qTrim = (q || "").trim();
			const qLower = qTrim.toLowerCase();
			let res = [];

			if (isRaiser) {
				const baseRaisers = self.filterOptions.raisers || [];
				baseRaisers.forEach((r) => {
					if (!res.some((item) => item.v === r)) {
						res.push({ v: r, t: r, s: "" });
					}
				});
				if (qTrim) {
					res = res.filter((r) => (r.t || "").toLowerCase().includes(qLower));
					if (res.length < 5) {
						try {
							const users = await frappe.db.get_list("User", {
								fields: ["name", "full_name"],
								filters: { enabled: 1, user_type: "System User" },
								or_filters: [["name", "like", `%${qTrim}%`], ["full_name", "like", `%${qTrim}%`]],
								limit: 10
							});
							users.forEach((u) => {
								const t = u.full_name || u.name;
								if (!res.some((item) => item.v === t || item.v === u.name)) {
									res.push({ v: t, t: t, s: u.name !== t ? u.name : "" });
								}
							});
						} catch (err) {}
					}
				}
			} else {
				const baseCusts = self.filterOptions.customers || [];
				baseCusts.forEach((c) => {
					if (!res.some((item) => item.v === c)) {
						res.push({ v: c, t: c, s: note((self.filterOptions.customer_info || {})[c]) });
					}
				});
				if (qTrim) {
					res = res.filter((c) => `${c.t} ${c.s}`.toLowerCase().includes(qLower));
					if (res.length < 5) {
						try {
							const custs = await frappe.db.get_list("Customer", {
								fields: ["name", "customer_name", "territory", "sales_team.sales_person"],
								or_filters: [["name", "like", `%${qTrim}%`], ["customer_name", "like", `%${qTrim}%`]],
								filters: { disabled: 0 },
								limit: 15
							});
							custs.forEach((c) => {
								const t = c.customer_name || c.name;
								if (!res.some((item) => item.v === t || item.v === c.name)) {
									res.push({ v: t, t: t, s: note(c) });
								}
							});
						} catch (err) {}
					}
				}
			}

			// Ensure all already-picked items are present in results if matching query
			picked.forEach((v) => {
				if (!res.some((r) => String(r.v) === String(v))) {
					if (!qLower || (v + "").toLowerCase().includes(qLower)) {
						res.push({ v: String(v), t: v, s: "" });
					}
				}
			});

			// Show SELECTED items at top, then remaining items sorted alphabetically
			const selectedItems = [];
			const unselectedItems = [];
			res.forEach((r) => {
				if (picked.includes(String(r.v))) {
					selectedItems.push(r);
				} else {
					unselectedItems.push(r);
				}
			});

			const sortFn = (a, b) => (a.t || "").localeCompare(b.t || "", undefined, { numeric: true, sensitivity: "base" });
			selectedItems.sort(sortFn);
			unselectedItems.sort(sortFn);

			draw(selectedItems.concat(unselectedItems));
		};

		const draw = (list) => {
			const html = list.length ? list.map((r) => {
				const on = picked.includes(String(r.v));
				const c = self.brandColor(r.t);
				return `<button class="op ${on ? "on" : ""}" data-v="${esc(r.v)}" type="button">
					<span class="apprv3-lck ${on ? "on" : ""}">${on ? "✓" : ""}</span>
					<span class="av" style="background:${c[0]};color:${c[1]}">${esc(ini(r.t))}</span>
					<span style="min-width:0;flex-grow:1">
						<b>${esc(r.t)}</b>
						${r.s ? `<span class="s">${esc(r.s)}</span>` : ""}
					</span>
				</button>`;
			}).join("") : `<span class="none">No matches</span>`;
			$p.find(".ls").html(html);
		};

		$p.on("click", "[data-v]", function (e) {
			e.preventDefault();
			e.stopPropagation();
			const v = String($(this).attr("data-v") || "");
			const i = picked.indexOf(v);
			if (i >= 0) {
				picked.splice(i, 1);
			} else {
				picked.push(v);
			}
			isDirty = true;
			const on = i < 0;
			$(this).toggleClass("on", on).find(".apprv3-lck").toggleClass("on", on).text(on ? "✓" : "");
		});

		const apply = () => {
			self._activePickClose = null;
			$p.remove();
			$btn.removeClass("is-open");
			self.changeFilters(isRaiser ? { raiser: picked.slice() } : { cust: picked.slice() });
		};

		this._activePickClose = (shouldApply) => {
			if (shouldApply && isDirty) {
				apply();
			} else {
				$p.remove();
				$btn.removeClass("is-open");
			}
		};

		$p.find(".ok").on("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			apply();
		});

		$p.find(".clr").on("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			picked.length = 0;
			apply();
		});

		let t;
		const $qInp = $p.find(".q input");
		const $qClr = $p.find(".apprv3-q-clear");

		$qInp.on("input", (e) => {
			clearTimeout(t);
			const val = e.target.value;
			if (val) {
				$qClr.show();
			} else {
				$qClr.hide();
			}
			t = setTimeout(() => search(val), 200);
		});

		$qClr.on("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			$qInp.val("").focus();
			$qClr.hide();
			search("");
		});

		search("");
	}

	// ---------- advanced filter ----------

	openAdvanced($host) {
		const esc = frappe.utils.escape_html;
		const kindOf = (field) => APPR_ADV_FIELDS.find((f) => f[0] === field)[2];
		const options = (list, value) => list.map((o) => `<option value="${esc(o[0])}" ${o[0] === value ? "selected" : ""}>${esc(__(o[1]))}</option>`).join("");
		const rows = this.filters.adv.map((c) => [...c]);
		if (!rows.length) rows.push(["amount", ">=", ""]);

		$host.find(".apprv3-filter-pill").addClass("is-open");
		const $p = $(`<span class="apprv3-pop apprv3-adv">
			<span class="hd"><b>${__("Advanced filter")}</b><span>${__("All conditions must match")}</span></span>
			<span class="rows"></span>
			<span class="ft">
				<button class="clr" type="button">${__("Clear all")}</button>
				<span class="acts">
					<button class="sv" type="button">${__("Save as filter")}</button>
					<button class="ok" type="button">${__("Apply")}</button>
				</span>
			</span>
		</span>`).appendTo($host);
		this.adjustPopupPosition($p);

		const draw = () => {
			$p.find(".rows").html(rows.map((c, i) => {
				const kind = kindOf(c[0]);
				return `<span class="cr" data-i="${i}">
					<span class="lead">${i ? __("and") : __("where")}</span>
					<select data-k="0" aria-label="${__("Field")}">${options(APPR_ADV_FIELDS, c[0])}</select>
					<select data-k="1" aria-label="${__("Condition")}">${options(APPR_ADV_OPS[kind], c[1])}</select>
					<input data-k="2" type="${kind}" ${kind === "number" ? 'step="any"' : ""} value="${esc(String(c[2]))}" placeholder="${__("Value")}" aria-label="${__("Value")}">
					<button type="button" class="rm" aria-label="${__("Remove condition")}">×</button>
				</span>`;
			}).join("") + `<button class="add" type="button">+ ${__("Add condition")}</button>`);
		};
		draw();

		const apply = () => {
			const adv = rows.filter((c) => String(c[2]).trim() !== "");
			this.closePopups();
			this.changeFilters({ adv });
		};
		$p.on("click", (e) => e.stopPropagation());
		$p.on("input change", "[data-k]", (e) => {
			const row = rows[$(e.target).closest(".cr").data("i")], k = Number($(e.target).data("k"));
			if (row[k] === e.target.value) return;
			const kind = kindOf(row[0]);
			row[k] = e.target.value;
			if (k === 0 && kindOf(row[0]) !== kind) {
				row[1] = APPR_ADV_OPS[kindOf(row[0])][0][0];
				row[2] = "";
			}
			if (k === 0) draw();
		});
		$p.on("keydown", "input", (e) => {
			if (e.key === "Enter") apply();
		});
		$p.on("click", ".rm", (e) => {
			rows.splice($(e.target).closest(".cr").data("i"), 1);
			draw();
		});
		$p.on("click", ".add", () => {
			rows.push(["amount", ">=", ""]);
			draw();
		});
		$p.on("click", ".clr", () => {
			rows.length = 0;
			apply();
		});
		$p.on("click", ".ok", apply);
		$p.on("click", ".sv", () => {
			apply();
			this.openSaved(this.$content.find("#btn-filter-saved").closest(".apprv3-popover-anchor"));
		});
	}

	// ---------- saved filters ----------

	readySavedFilters() {
		const me = frappe.session.user_fullname;
		return [
			{ name: __("Waiting over 1 day"), view: { urgent: 1, sort: "waiting", dir: "desc" } },
			{ name: __("Pending above 10L"), view: { amount: "> 10L", sort: "amount", dir: "desc" } },
			...(me ? [{ name: __("Raised by me"), view: { status: "All", raiser: [me] } }] : [])
		];
	}

	loadSavedFilters() {
		return frappe.call({ method: "frappe.model.utils.user_settings.get", args: { doctype: APPR_SETTINGS } })
			.then((r) => JSON.parse(r.message || "{}").saved_filters || []);
	}

	storeSavedFilters(saved) {
		return frappe.call({
			method: "frappe.model.utils.user_settings.save",
			args: { doctype: APPR_SETTINGS, user_settings: JSON.stringify({ saved_filters: saved }) }
		});
	}

	// "Pending · Payment terms · Amount: > 10L"
	describeView(view) {
		const v = Object.assign({}, APPR_VIEW, view);
		return [
			v.status === "All" ? __("All statuses") : __(v.status), v.category !== "All" ? __(APPR_TYPES[v.category]) : "",
			...this.chipsFor(v).map((c) => `${c.label}: ${c.value}`)
		].filter(Boolean).join(" · ");
	}

	async openSaved($host) {
		const esc = frappe.utils.escape_html;
		const canSave = Object.keys(this.viewChanges()).length > 0;
		$host.find(".apprv3-filter-pill").addClass("is-open");
		const $p = $(`<span class="apprv3-pop apprv3-sv">
			<span class="cap">${__("SAVED FILTERS")}</span>
			<span class="ls"><span class="none">${__("Loading…")}</span></span>
			<span class="save">
				<input placeholder="${canSave ? __("Name for the current filters") : __("Apply some filters first")}" maxlength="60" autocomplete="off" ${canSave ? "" : "disabled"}>
				<button type="button" class="ok" ${canSave ? "" : "disabled"}>${__("Save")}</button>
			</span>
		</span>`).appendTo($host);
		this.adjustPopupPosition($p);
		$p.on("click", (e) => e.stopPropagation());

		const ready = this.readySavedFilters();
		let saved = [];
		const draw = () => {
			$p.find(".ls").html([...ready, ...saved].map((f, i) => `
				<span class="it ${this.activeSaved === f.name ? "on" : ""}">
					<button type="button" class="go" data-i="${i}"><b>${esc(f.name)}</b><span class="s" title="${esc(this.describeView(f.view))}">${esc(this.describeView(f.view))}</span></button>
					${i >= ready.length ? `<button type="button" class="del" data-i="${i}" title="${__("Delete")}" aria-label="${__("Delete")}">×</button>` : ""}
				</span>`).join(""));
		};
		$p.on("click", ".go", (e) => {
			const f = [...ready, ...saved][$(e.currentTarget).data("i")];
			this.closePopups();
			this.applyView(f.view);
			this.activeSaved = f.name;
			this.updateFilterButtons();
			this.fetchData();
		});
		$p.on("click", ".del", (e) => {
			const name = [...ready, ...saved][$(e.currentTarget).data("i")].name;
			frappe.confirm(__("Delete the saved filter {0}?", [`<b>${esc(name)}</b>`]), async () => {
				saved = (await this.loadSavedFilters()).filter((f) => f.name !== name);
				await this.storeSavedFilters(saved);
				if (this.activeSaved === name) {
					this.activeSaved = null;
					this.updateFilterButtons();
				}
				draw();
			});
		});
		const save = async () => {
			const name = $p.find(".save input").val().trim();
			if (!name || !canSave) return;
			if (ready.some((f) => f.name === name)) {
				frappe.show_alert({ message: __("This name is already used"), indicator: "orange" });
				return;
			}
			const view = this.viewChanges();
			// read again first, so a filter saved in another tab is not lost
			const others = (await this.loadSavedFilters()).filter((f) => f.name !== name);
			await this.storeSavedFilters([...others, { name, view }]);
			this.activeSaved = name;
			this.closePopups();
			this.updateFilterButtons();
			frappe.show_alert({ message: __("Filter {0} saved", [esc(name)]), indicator: "green" });
		};
		$p.on("click", ".save .ok", save);
		$p.on("keydown", ".save input", (e) => {
			if (e.key === "Enter") save();
		});

		saved = await this.loadSavedFilters().catch(() => []);
		draw();
	}

	// ---------- active filter chips ----------

	// One entry per active filter (type and the usual statuses have their own buttons); `clear` removes just that one
	chipsFor(v) {
		const user = (d) => frappe.datetime.str_to_user(d);
		const chips = [];
		const add = (label, value, clear) => chips.push({ label: __(label), value, clear });
		if (!["Pending", "Approved", "Rejected", "All"].includes(v.status)) add("Status", __(v.status), { status: "All" });
		if (v.search) add("Search", v.search, { search: "" });
		v.raiser.forEach((x) => add("Raised by", x, { raiser: v.raiser.filter((y) => y !== x) }));
		v.cust.forEach((x) => add("Customer", x, { cust: v.cust.filter((y) => y !== x) }));
		if (v.from) add("Date", `${user(v.from)} – ${user(v.to)}`, { from: null, to: null });
		else if (v.date !== "All time") add("Date", __(v.date), { date: "All time" });
		if (v.amount !== "Any") add("Amount", v.amount, { amount: "Any" });
		if (v.urgent) add("Waiting", __("over 1 day"), { urgent: 0 });
		v.adv.forEach((c, i) => {
			const [, label, kind] = APPR_ADV_FIELDS.find((f) => f[0] === c[0]);
			const op = APPR_ADV_OPS[kind].find((o) => o[0] === c[1])[1].toLowerCase();
			add(label, `${__(op)} ${kind === "date" ? user(c[2]) : c[2]}`, { adv: v.adv.filter((_, k) => k !== i) });
		});
		return chips;
	}

	renderChips() {
		const esc = frappe.utils.escape_html;
		const chips = this.chipsFor(this.getView());
		this.$content.find("#apprv3-chips").toggle(chips.length > 0).html(chips.map((c, i) => `
			<span class="apprv3-chip"><em>${esc(c.label)}:</em> ${esc(c.value)}<button type="button" data-chip="${i}" aria-label="${__("Remove filter")}">×</button></span>`).join("")
			+ `<button type="button" class="clrall">${__("Clear all")}</button>`)
			.off("click").on("click", "[data-chip]", (e) => {
				const { status, search, ...changes } = chips[$(e.currentTarget).data("chip")].clear;
				if (status !== undefined) this.activeStatus = status;
				if (search !== undefined) this.searchQuery = search;
				this.changeFilters(changes);
			}).on("click", ".clrall", () => this.resetFilters());
	}

	// ---------- sorting ----------

	// First click: largest, longest or A to Z first. Second click: the other way. Third: back to pending and newest first.
	sortBy(field) {
		const first = ["amount", "margin", "waiting"].includes(field) ? "desc" : "asc";
		if (this.sort.field !== field) this.sort = { field, dir: first };
		else if (this.sort.dir === first) this.sort.dir = first === "asc" ? "desc" : "asc";
		else this.sort = { field: null, dir: "desc" };
		this.filtersChanged();
	}

	updateSortHeaders() {
		this.$content.find(".apprv3-sort").each((_, el) => {
			const on = el.dataset.sort === this.sort.field;
			$(el).toggleClass("on", on).find("i").text(on ? (this.sort.dir === "asc" ? "▲" : "▼") : "");
			$(el).parent().attr("aria-sort", on ? (this.sort.dir === "asc" ? "ascending" : "descending") : "none");
		});
	}

	switchView(viewName, opts = {}) {
		const updateRoute = opts.updateRoute !== false;
		this.currentView = viewName;
		this.$content.find(".apprv3-view-pane").hide();

		if (viewName === "detail") {
			this.$content.find("#apprv3-detail-pane").show();
			if (!opts.deferItem && !this.selectedDetailItem && this.data.length) {
				this.selectedDetailItem = this.data[0];
			}
			this.renderDetailPane();
		} else {
			this.$content.find("#apprv3-list-pane").show();
		}

		if (updateRoute && frappe.set_route) {
			const cur = (frappe.get_route && frappe.get_route()) || [];
			let targetRoute = ["approval-request-v3"];
			if (viewName === "detail" && this.selectedDetailItem && this.selectedDetailItem.id) {
				targetRoute = ["approval-request-v3", "detail", this.selectedDetailItem.id];
			}
			const sameRoute = cur.length === targetRoute.length && targetRoute.every((seg, i) => decodeURIComponent(cur[i] || "") === seg);
			if (!sameRoute) {
				this._lastHandledRouteKey = `${viewName}:${viewName === "detail" && this.selectedDetailItem ? this.selectedDetailItem.id : ""}`;
				this._lastHandledRouteTime = Date.now();
				frappe.set_route(...targetRoute);
			}
		}
	}

	updateCategoryTabsVisibility() {
		const accessible = this.accessibleTypes || [];
		const catTabs = [
			{ cat: "PT", sel: '.apprv3-cat-tab[data-cat="PT"]' },
			{ cat: "ORC", sel: '.apprv3-cat-tab[data-cat="ORC"]' },
			{ cat: "COF", sel: '.apprv3-cat-tab[data-cat="COF"]' }
		];
		catTabs.forEach(({ cat, sel }) => {
			const $tab = this.$content.find(sel);
			if (accessible.includes(cat)) {
				$tab.show();
			} else {
				$tab.hide();
			}
		});

		// If current activeCategory is no longer accessible, fallback to 'All'
		if (this.activeCategory !== "All" && !accessible.includes(this.activeCategory)) {
			this.activeCategory = "All";
			this.$content.find(".apprv3-cat-tab").removeClass("is-active");
			this.$content.find('.apprv3-cat-tab[data-cat="All"]').addClass("is-active");
		}
	}

	fetchData(opts = {}) {
		const self = this;
		const call = (this._lastListCall = (this._lastListCall || 0) + 1);
		this.syncUrl();
		return frappe.call({
			method: `${APPR_API}.get_approval_list`,
			args: {
				category: this.activeCategory,
				status: this.activeStatus,
				search: this.searchQuery,
				raised_by: JSON.stringify(this.filters.raiser),
				customer: JSON.stringify(this.filters.cust),
				date_range: this.filters.date,
				from_date: this.filters.from,
				to_date: this.filters.to,
				amount_range: this.filters.amount,
				urgent: this.filters.urgent,
				advanced: JSON.stringify(this.filters.adv),
				sort_field: this.sort.field,
				sort_order: this.sort.dir,
				page: this.currentPage,
				page_size: this.pageSize
			},
			callback: function (r) {
				if (call !== self._lastListCall) return; // a newer filter is already loading
				if (r && r.message) {
					const msg = r.message;
					self.data = msg.rows || [];
					self.currentPage = msg.page || 1;
					self.totalCount = msg.total_count || 0;
					self.categoryCounts = msg.category_counts || { All: 0, PT: 0, ORC: 0, COF: 0 };
					self.statusCounts = msg.status_counts || { Pending: 0, Approved: 0, Rejected: 0, All: 0 };
					self.userCanApprove = Boolean(msg.user_can_approve);
					self.accessibleTypes = msg.accessible_types || ["PT", "ORC", "COF"];
					self.hasAnyAccess = msg.has_any_access !== false;
					self.filterOptions = msg.filter_options || self.filterOptions;

					// Cache loaded row objects
					self.data.forEach((r) => {
						if (self.selectedIds.has(r.id)) {
							self.selectedRowsMap.set(r.id, r);
						}
					});

					self.updateCategoryTabsVisibility();
					self.renderList();
					self.updateCategoryCounts();
					self.updateStatusCounts();
					self.populateFilterDropdowns();
					if (self.currentView === "detail" && !self.selectedDetailItem && self.data.length) {
						self.selectedDetailItem = self.data[0];
						self.renderDetailPane();
					}
				}
			},
			error: function () {
				self.renderList();
			}
		});
	}

	renderList() {
		const self = this;
		const $tbody = this.$content.find("#apprv3-table-body");
		const $emptyState = this.$content.find("#apprv3-empty-state");
		$tbody.empty();

		// Update Showing count text dynamically
		this.$content.find("#apprv3-showing-count").text(this.totalCount);
		this.updatePagination();

		if (!this.data.length) {
			if (!this.hasAnyAccess) {
				$emptyState.find("h3").text(__("No Access"));
				$emptyState.find("p").text(__("You do not have permission to view approval requests."));
				$emptyState.find("#apprv3-btn-reset-filters").hide();
			} else {
				$emptyState.find("h3").text(__("No requests found"));
				$emptyState.find("p").text(__("No approval requests match the current filters or search keywords."));
				$emptyState.find("#apprv3-btn-reset-filters").show();
			}
			$emptyState.show();
			this.$content.find("#apprv3-chk-all").removeClass("is-checked").addClass("is-disabled").css("pointer-events", "none");
			this.updateSelectionBanner();
			return;
		}

		$emptyState.hide();
		// Check if any row on the current page can be approved by the user
		const hasActionableRow = this.data.some((r) => r.can_approve && (r.status || "Pending") === "Pending");
		if (hasActionableRow && this.userCanApprove) {
			this.$content.find("#apprv3-chk-all").removeClass("is-disabled").css("pointer-events", "auto");
		} else {
			this.$content.find("#apprv3-chk-all").removeClass("is-checked").addClass("is-disabled").css("pointer-events", "none");
		}

		// Render rows
		this.data.forEach((r, idx) => {
			const isChecked = self.selectedIds.has(r.id);
			const canApprove = Boolean(r.can_approve && (r.status || "Pending") === "Pending");
			const $row = $(self.buildRowHtml(r, isChecked, idx));

			// Checkbox click (only clickable if the user is permitted to approve this row)
			if (canApprove) {
				$row.find(".apprv3-row-chk").on("click", function (e) {
					e.stopPropagation();
					if (self.selectedIds.has(r.id)) {
						self.selectedIds.delete(r.id);
						self.selectedRowsMap.delete(r.id);
					} else {
						self.selectedIds.add(r.id);
						self.selectedRowsMap.set(r.id, r);
					}
					self.updateRowCheckboxes();
					self.updateSelectionBanner();
				});
			}

			// ID link click: opens detail view
			$row.find(".apprv3-cell-id").on("click", function (e) {
				e.preventDefault();
				e.stopPropagation();
				self.selectedDetailItem = r;
				self.switchView("detail");
			});

			// Approve & Reject button clicks (only active if user has permission to approve)
			if (canApprove) {
				$row.find(".apprv3-action-approve").on("click", function (e) {
					e.stopPropagation();
					self.approveSingleRequest(r);
				});

				$row.find(".apprv3-action-reject").on("click", function (e) {
					e.stopPropagation();
					self.rejectSingleRequest(r);
				});
			}

			$tbody.append($row);
		});

		this.updateSelectionBanner();
	}

	buildRowHtml(r, isChecked, idx) {
		const typeBadgeClass = r.type === "PT" ? "apprv3-type-pt" : r.type === "ORC" ? "apprv3-type-orc" : "apprv3-type-cof";
		const avStyle = this.getAvatarStyle(r.raised_by);
		const initials = this.getInitials(r.raised_by);

		// Margin style
		let marginHtml = `<span class="apprv3-cell-margin apprv3-margin-null">—</span>`;
		if (r.margin !== null && r.margin !== undefined && !isNaN(r.margin)) {
			const m = Number(r.margin);
			const cls = m >= 20 ? "apprv3-margin-high" : m >= 5 ? "apprv3-margin-mid" : "apprv3-margin-low";
			marginHtml = `<span class="apprv3-cell-margin ${cls}">${m.toFixed(1)}%</span>`;
		}

		// Waiting style
		let waitingHtml = `<span class="apprv3-cell-wait">${frappe.utils.escape_html(r.waiting || "—")}</span>`;
		if (r.is_urgent) {
			waitingHtml = `<span class="apprv3-cell-wait"><span class="apprv3-wait-urgent">${frappe.utils.escape_html(r.waiting)}</span></span>`;
		}

		// Status badge
		const st = (r.status || "Pending").toLowerCase();
		const statusBadgeClass = st === "approved" ? "apprv3-status-approved" : st === "rejected" ? "apprv3-status-rejected" : st === "pending" ? "apprv3-status-pending" : "apprv3-status-closed";

		const rowSelectedClass = isChecked ? "is-selected" : "";
		const chkCheckedClass = isChecked ? "is-checked" : "";

		const canApproveRow = Boolean(r.can_approve && (r.status || "Pending") === "Pending");

		let checkColHtml = `<span class="apprv3-chk is-disabled" title="${frappe.utils.escape_html(r.status !== 'Pending' ? r.status : 'No approval permission')}"></span>`;
		if (canApproveRow) {
			checkColHtml = `<button type="button" class="apprv3-chk apprv3-row-chk ${chkCheckedClass}" data-id="${frappe.utils.escape_html(r.id)}" aria-label="Select row"></button>`;
		}

		let actionsHtml = `<span class="apprv3-cell-no-action" title="${frappe.utils.escape_html(r.status !== 'Pending' ? r.status : 'No approval permission')}">—</span>`;
		if (canApproveRow) {
			actionsHtml = `
				<button type="button" class="apprv3-action-btn apprv3-action-reject" data-label="${__("Reject")}" title="Reject ${frappe.utils.escape_html(r.id)}">
					<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#be123c" stroke-width="2.4" stroke-linecap="round"><path d="M18 6l-12 12"></path><path d="M6 6l12 12"></path></svg>
				</button>
				<button type="button" class="apprv3-action-btn apprv3-action-approve" data-label="${__("Approve")}" title="Approve ${frappe.utils.escape_html(r.id)}">
					<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"><path d="M5 12l5 5l10 -10"></path></svg>
				</button>
			`;
		}

		return `
			<div class="apprv3-grid-row ${rowSelectedClass}" data-id="${frappe.utils.escape_html(r.id)}">
				<div class="apprv3-col-check">
					${checkColHtml}
				</div>
				<div class="apprv3-col-id">
					<a href="#" class="apprv3-cell-id" title="${frappe.utils.escape_html(r.id)}">${frappe.utils.escape_html(r.id)}</a>
				</div>
				<div class="apprv3-col-type">
					<span class="apprv3-type-pill ${typeBadgeClass}">${frappe.utils.escape_html(r.type)}</span>
				</div>
				<div class="apprv3-col-cust" title="${frappe.utils.escape_html(r.customer || '')}">
					<span class="apprv3-cell-cust" title="${frappe.utils.escape_html(r.customer || '—')}">${frappe.utils.escape_html(r.customer || '—')}</span>
				</div>
				<div class="apprv3-col-ref" data-th="${__("Reference")}" title="${frappe.utils.escape_html(r.reference || '')}">
					<span class="apprv3-cell-ref" title="${frappe.utils.escape_html(r.reference || '—')}">${frappe.utils.escape_html(r.reference || '—')}</span>
				</div>
				<div class="apprv3-col-by" data-th="${__("Raised by")}" title="${frappe.utils.escape_html(r.raised_by || 'Unknown')}">
					<div class="apprv3-cell-by">
						<span class="apprv3-avatar" style="background:${avStyle.bg}; color:${avStyle.col};">${initials}</span>
						<span class="apprv3-raiser-name" title="${frappe.utils.escape_html(r.raised_by || 'Unknown')}">${frappe.utils.escape_html(r.raised_by || 'Unknown')}</span>
					</div>
				</div>
				<div class="apprv3-col-amt" data-th="${__("Amount")}">
					<span class="apprv3-cell-amt">${frappe.utils.escape_html(r.amount_formatted || '₹0')}</span>
				</div>
				<div class="apprv3-col-margin" data-th="${__("Margin")}">
					${marginHtml}
				</div>
				<div class="apprv3-col-wait" data-th="${__("Waiting")}">
					${waitingHtml}
				</div>
				<div class="apprv3-col-status">
					<span class="apprv3-status-pill ${statusBadgeClass}">${frappe.utils.escape_html(r.status || 'Pending')}</span>
				</div>
				<div class="apprv3-col-actions">
					${actionsHtml}
				</div>
			</div>
		`;
	}

	updateRowCheckboxes() {
		const self = this;
		this.$content.find(".apprv3-grid-row").each(function () {
			const id = $(this).data("id");
			const isChecked = self.selectedIds.has(id);
			if (isChecked) {
				$(this).addClass("is-selected");
				$(this).find(".apprv3-row-chk").addClass("is-checked");
			} else {
				$(this).removeClass("is-selected");
				$(this).find(".apprv3-row-chk").removeClass("is-checked");
			}
		});

		// Header checkbox state based only on selectable items on this page
		const selectableRows = this.data.filter((r) => r.can_approve && (r.status || "Pending") === "Pending");
		const selectableIds = selectableRows.map((r) => r.id);
		const allSelectableChecked = selectableIds.length > 0 && selectableIds.every((id) => self.selectedIds.has(id));

		if (allSelectableChecked) {
			this.$content.find("#apprv3-chk-all").addClass("is-checked");
		} else {
			this.$content.find("#apprv3-chk-all").removeClass("is-checked");
		}
	}

	updateSelectionBanner() {
		const $banner = this.$content.find("#apprv3-bulk-bar");
		const count = this.selectedIds.size;

		if (count === 0) {
			$banner.hide();
			return;
		}

		$banner.css("display", "flex");
		this.$content.find("#apprv3-bulk-count").text(`${count} selected`);

		if (!this.userCanApprove) {
			this.$content.find("#apprv3-bulk-approve, #apprv3-bulk-reject").hide();
		} else {
			this.$content.find("#apprv3-bulk-approve, #apprv3-bulk-reject").show();
		}

		// Calculate total value of selected items dynamically
		let totalVal = 0;
		this.selectedIds.forEach((id) => {
			const row = this.selectedRowsMap.get(id);
			if (row && row.amount) {
				totalVal += Number(row.amount);
			} else {
				const currentMatch = this.data.find((d) => d.id === id);
				if (currentMatch && currentMatch.amount) {
					totalVal += Number(currentMatch.amount);
				}
			}
		});

		const formattedVal = this.formatInrLakhs(totalVal);
		this.$content.find("#apprv3-bulk-val").text(`Total value ${formattedVal}`);
	}

	updatePagination() {
		const pages = Math.max(1, Math.ceil(this.totalCount / this.pageSize)), page = this.currentPage;
		const from = this.totalCount ? (page - 1) * this.pageSize + 1 : 0;
		const button = (p, text, off) => `<button type="button" class="apprv3-page-btn ${p === page && !off ? "is-active" : ""}" data-pg="${p}" ${off ? "disabled" : ""}>${text}</button>`;
		let numbers = "";
		for (let p = Math.max(1, page - 2); p <= Math.min(pages, page + 2); p++) numbers += button(p, p);
		this.$content.find("#apprv3-footer").html(`
			<span>${__("Showing {0}–{1} of {2}", [from, Math.min(page * this.pageSize, this.totalCount), this.totalCount])}</span>
			<span class="apprv3-pagination">${button(page - 1, "‹", page <= 1)}${numbers}${button(page + 1, "›", page >= pages)}</span>`);
	}

	updateCategoryCounts() {
		this.$content.find("#count-cat-all").text(this.categoryCounts.All || 0);
		this.$content.find("#count-cat-pt").text(this.categoryCounts.PT || 0);
		this.$content.find("#count-cat-orc").text(this.categoryCounts.ORC || 0);
		this.$content.find("#count-cat-cof").text(this.categoryCounts.COF || 0);
	}

	updateStatusCounts() {
		const self = this;
		this.$content.find(".apprv3-status-btn").each(function () {
			const st = $(this).data("status");
			if (st === self.activeStatus) {
				$(this).addClass("is-active");
			} else {
				$(this).removeClass("is-active");
			}
		});
	}

	populateFilterDropdowns() {
		this.updateFilterButtons();
	}

	approveSingleRequest(r) {
		const self = this;
		frappe.confirm(
			`Are you sure you want to approve <b>${frappe.utils.escape_html(r.id)}</b> for <b>${frappe.utils.escape_html(r.customer)}</b>?`,
			function () {
				frappe.call({
					method: `${APPR_API}.update_approval_status`,
					args: {
						request_id: r.id,
						request_type: r.type,
						status: "Approved",
						remarks: "Approved from Approval Request v3 Desk Page"
					},
					callback: function (res) {
						if (res && res.message && res.message.success) {
							frappe.show_alert({
								message: `Request <b>${frappe.utils.escape_html(r.id)}</b> approved successfully.`,
								indicator: "green"
							});
							self.selectedIds.delete(r.id);
							self.selectedRowsMap.delete(r.id);
							self.selectedDetailItem = null;
							self.fetchData();
							if (self.currentView === "detail") {
								self.switchView("list");
							}
						}
					}
				});
			}
		);
	}

	rejectSingleRequest(r) {
		const self = this;
		frappe.prompt(
			[
				{
					label: "Rejection Reason",
					fieldname: "remarks",
					fieldtype: "Small Text",
					reqd: 1,
					default: "Rejected after commercial review."
				}
			],
			function (values) {
				frappe.call({
					method: `${APPR_API}.update_approval_status`,
					args: {
						request_id: r.id,
						request_type: r.type,
						status: "Rejected",
						remarks: values.remarks
					},
					callback: function (res) {
						if (res && res.message && res.message.success) {
							frappe.show_alert({
								message: `Request <b>${frappe.utils.escape_html(r.id)}</b> rejected.`,
								indicator: "orange"
							});
							self.selectedIds.delete(r.id);
							self.selectedRowsMap.delete(r.id);
							self.selectedDetailItem = null;
							self.fetchData();
							if (self.currentView === "detail") {
								self.switchView("list");
							}
						}
					}
				});
			},
			`Reject Approval: ${r.id}`,
			"Submit Rejection"
		);
	}

	bulkApproveSelected() {
		const self = this;
		const count = this.selectedIds.size;
		if (!count) return;

		frappe.confirm(
			`Are you sure you want to approve all <b>${count}</b> selected requests in bulk?`,
			function () {
				const idList = Array.from(self.selectedIds);
				frappe.call({
					method: `${APPR_API}.bulk_update_status`,
					args: {
						requests: idList,
						status: "Approved",
						remarks: "Bulk approved from Approval Request v3"
					},
					callback: function (res) {
						if (res && res.message && res.message.success) {
							frappe.show_alert({
								message: `<b>${res.message.count}</b> requests approved successfully.`,
								indicator: "green"
							});
							self.selectedIds.clear();
							self.selectedRowsMap.clear();
							self.fetchData();
						}
					}
				});
			}
		);
	}

	bulkRejectSelected() {
		const self = this;
		const count = this.selectedIds.size;
		if (!count) return;

		frappe.prompt(
			[
				{
					label: "Rejection Reason for Selected",
					fieldname: "remarks",
					fieldtype: "Small Text",
					reqd: 1,
					default: "Bulk rejected by manager."
				}
			],
			function (values) {
				const idList = Array.from(self.selectedIds);
				frappe.call({
					method: `${APPR_API}.bulk_update_status`,
					args: {
						requests: idList,
						status: "Rejected",
						remarks: values.remarks
					},
					callback: function (res) {
						if (res && res.message && res.message.success) {
							frappe.show_alert({
								message: `<b>${res.message.count}</b> requests rejected.`,
								indicator: "orange"
							});
							self.selectedIds.clear();
							self.selectedRowsMap.clear();
							self.fetchData();
						}
					}
				});
			},
			`Reject ${count} Requests`,
			"Reject All Selected"
		);
	}

	resetFilters() {
		this.applyView({});
		this.fetchData();
	}

	getCustomRouteForDoctype(doctype, name) {
		const dt = (doctype || "").trim();
		const docname = (name || "").trim();
		if (!dt || !docname) return null;

		if (dt === "Customer Order Form") return ["cof-list-v3", docname];
		if (dt === "ORC List") return ["orc-list-v3", docname];
		if (dt === "Quotation") return ["quote-list-v3", docname];
		if (dt === "Opportunity") return ["opp-list-v3", docname];
		return ["Form", dt, docname];
	}

	getDetailIdRoute(r) {
		if (!r) return null;
		if (r.doctype === "Customer Order Form" || (r.type === "COF" && r.doctype !== "Approval Request")) {
			return ["cof-list-v3", r.id];
		}
		if (r.doctype === "ORC List" || (r.type === "ORC" && r.doctype !== "Approval Request")) {
			return ["orc-list-v3", r.id];
		}
		if (r.doctype === "Payment Terms Approval") {
			const qtnName = r.reference_name || (r.reference && r.reference !== "PT Ref" && r.reference !== "—" ? r.reference : "");
			if (qtnName) {
				return ["quote-list-v3", qtnName];
			}
			return ["Form", "Payment Terms Approval", r.id];
		}
		if (r.doctype === "Approval Request") {
			const refRoute = this.getCustomRouteForDoctype(r.reference_doctype, r.reference_name);
			if (refRoute && refRoute[0] !== "Form") {
				return refRoute;
			}
			return ["Form", "Approval Request", r.id];
		}
		return this.getCustomRouteForDoctype(r.doctype, r.id);
	}

	getDetailRefRoute(r) {
		if (!r) return null;
		if (r.reference_doctype && r.reference_name) {
			return this.getCustomRouteForDoctype(r.reference_doctype, r.reference_name);
		}
		if (r.type === "PT" && r.reference && r.reference !== "PT Ref" && r.reference !== "—") {
			return ["quote-list-v3", r.reference];
		}
		if (r.type === "COF" && r.reference && r.reference !== "—") {
			return r.reference === r.id ? ["cof-list-v3", r.id] : ["quote-list-v3", r.reference];
		}
		return null;
	}

	routeToHref(route) {
		if (!route || !route.length) return "#";
		if (route[0] === "Form" && route.length >= 3 && frappe.utils && frappe.utils.get_form_link) {
			return frappe.utils.get_form_link(route[1], route[2]);
		}
		return "/app/" + route.map((seg) => encodeURIComponent(seg)).join("/");
	}

	renderDetailLink($el, text, route) {
		const label = text || "—";
		if (!route || !route.length || label === "—") {
			$el.text(label);
			return;
		}
		const href = this.routeToHref(route);
		const escapedLabel = frappe.utils.escape_html(label);
		const escapedHref = frappe.utils.escape_html(href);
		const $link = $(
			`<a href="${escapedHref}" class="apprv3-detail-link" title="Open ${escapedLabel}">${escapedLabel} ` +
			`<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
			`<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>` +
			`<polyline points="15 3 21 3 21 9"></polyline>` +
			`<line x1="10" y1="14" x2="21" y2="3"></line>` +
			`</svg></a>`
		);
		$link.on("click", function (e) {
			if (e.ctrlKey || e.metaKey || e.shiftKey || e.which === 2) return;
			e.preventDefault();
			frappe.set_route(...route);
		});
		$el.empty().append($link);
	}

	// ------------------------------------------------------------------------
	// Rich detail views: Payment Terms (PT), Customer Order Form (COF) and ORC
	// ------------------------------------------------------------------------

	hasRichDetail(r) {
		return Boolean(r) && ["Payment Terms Approval", "Customer Order Form", "ORC List"].includes(r.doctype);
	}

	esc(v) {
		return v === null || v === undefined ? "" : frappe.utils.escape_html(String(v));
	}

	inr(v) {
		if (v === null || v === undefined) return "—";
		return `${v < 0 ? "-" : ""}₹${Math.round(Math.abs(Number(v))).toLocaleString("en-IN")}`;
	}

	showDetailMessage(html) {
		this.$content.find("#apprv3-detail-generic").hide();
		this.$content.find("#apprv3-detail-rich").show().html(`<div class="apprv3-dv-message">${html}</div>`);
	}

	loadDetail(id) {
		const self = this;
		this.showDetailMessage(`Loading ${this.esc(id)}…`);
		const isCurrent = () => self.currentView === "detail" && self.selectedDetailItem && self.selectedDetailItem.id === id;
		const fail = () => {
			if (!isCurrent()) return;
			self.showDetailMessage(`Could not load ${self.esc(id)}. <button type="button" class="apprv3-dv-btn" data-dv="retry">Try again</button> <button type="button" class="apprv3-dv-btn" data-dv="back">Back to list</button>`);
		};
		frappe.call({
			method: `${APPR_API}.get_approval_detail`,
			args: { request_id: id },
			callback: function (r) {
				if (!isCurrent()) return;
				if (!r || !r.message || !r.message.detail) return fail();
				self.selectedDetailItem = r.message;
				self.renderDetailPane();
			},
			error: fail
		});
	}

	openDetail(id) {
		if (!id) return;
		this.selectedDetailItem = this.data.find((x) => x.id === id) || { id, doctype: this.selectedDetailItem.doctype };
		this.switchView("detail");
		window.scrollTo(0, 0);
	}

	renderRichDetail(r) {
		if (this._dv && this._dv.item !== r) this._dv = null;
		if (!this._dv) {
			const d = r.detail;
			this._dv = { item: r, editing: false, remark: "", terms: d.kind === "PT" ? Object.assign({}, d.approved || d.requested) : null };
		}
		const html = { PT: () => this.ptDetailHtml(r), COF: () => this.cofDetailHtml(r), ORC: () => this.orcDetailHtml(r) }[r.detail.kind]();
		this.$content.find("#apprv3-detail-generic").hide();
		this.$content.find("#apprv3-detail-rich").show().html(html);
	}

	bindRichDetailEvents() {
		const self = this;
		const $root = this.$content.find("#apprv3-detail-rich");

		$root.on("click", "[data-dv]", function (e) {
			const r = self.selectedDetailItem;
			const action = $(this).data("dv");
			if (!r) return;
			if (action === "back") return self.switchView("list");
			if (action === "retry") return self.loadDetail(r.id);
			if (action === "go") return self.openDetail($(this).attr("data-id"));
			if (action === "link") {
				if (e.ctrlKey || e.metaKey || e.shiftKey) return;
				e.preventDefault();
				return frappe.set_route(...JSON.parse($(this).attr("data-route")));
			}
			if (!r.can_approve) return;
			if (action === "edit") {
				self._dv.editing = true;
				self._dv.termsBeforeEdit = Object.assign({}, self._dv.terms);
				return self.renderRichDetail(r);
			}
			if (action === "edit-save") {
				self._dv.editing = false;
				self._dv.termsBeforeEdit = null;
				return self.renderRichDetail(r);
			}
			if (action === "edit-cancel") {
				if (self._dv.termsBeforeEdit) self._dv.terms = self._dv.termsBeforeEdit;
				self._dv.editing = false;
				self._dv.termsBeforeEdit = null;
				return self.renderRichDetail(r);
			}
			if (action === "reset") {
				self._dv.terms = Object.assign({}, r.detail.requested);
				return self.renderRichDetail(r);
			}
			if (action === "reason") {
				const text = $(this).data("text");
				self._dv.remark = self._dv.remark ? `${self._dv.remark.trim()}. ${text}` : text;
				return $root.find("#dv-remark").val(self._dv.remark).removeClass("is-missing").trigger("focus");
			}
			if (action === "approve") return self.decideFromDetail("Approved");
			if (action === "reject") return self.decideFromDetail("Rejected");
			if (action === "resubmit") return self.decideFromDetail("Resubmit");
		});

		$root.on("input", "#dv-remark", function () {
			self._dv.remark = $(this).val();
			$(this).removeClass("is-missing");
		});

		$root.on("change", "[data-term]", function () {
			self._dv.terms[$(this).data("term")] = Number($(this).val());
			self.renderRichDetail(self.selectedDetailItem);
		});
	}

	decideFromDetail(status) {
		const self = this;
		const r = this.selectedDetailItem;
		const remark = (this._dv.remark || "").trim();
		const isPT = r.detail.kind === "PT";

		if (status !== "Approved" && !remark) {
			this.$content.find("#dv-remark").addClass("is-missing").trigger("focus");
			frappe.show_alert({ message: __("Write a remark first."), indicator: "orange" });
			return;
		}

		let terms = null;
		let question;
		const id = `<b>${this.esc(r.id)}</b>`;
		if (status === "Approved") {
			question = isPT ? `Approve the payment terms ${id} for <b>${this.esc(r.customer)}</b>?` : `Approve ${id} for <b>${this.esc(r.customer)}</b>?`;
			if (isPT) {
				const problem = this.termsProblem(this._dv.terms);
				if (problem) {
					frappe.show_alert({ message: problem, indicator: "red" });
					return;
				}
				terms = this._dv.terms;
				if (this.termsEdited(r.detail)) question = `Approve ${id} with your changed terms (${this.termsText(terms)})?`;
			}
		} else if (status === "Rejected") {
			question = `Reject ${id}?`;
		} else {
			question = `Send ${id} back to draft so sales can correct and resubmit it?`;
		}

		frappe.confirm(question, () => {
			frappe.call({
				method: `${APPR_API}.update_approval_status`,
				args: { request_id: r.id, request_type: r.type, status, remarks: remark, terms: terms ? JSON.stringify(terms) : null },
				freeze: true,
				callback: function (res) {
					if (!(res && res.message && res.message.success)) return;
					const done = { Approved: "approved", Rejected: "rejected", Resubmit: "sent back for resubmission" }[status];
					frappe.show_alert({ message: `${id} ${done}.`, indicator: status === "Approved" ? "green" : "orange" });
					self.selectedIds.delete(r.id);
					self.selectedRowsMap.delete(r.id);
					self.selectedDetailItem = null;
					self._dv = null;
					self.switchView("list");
					self.fetchData();
				}
			});
		});
	}

	// --- shared pieces ---

	dvLink(label, route) {
		if (!label) return "";
		if (!route) return `<b>${this.esc(label)}</b>`;
		return `<a class="apprv3-dv-link" href="${this.esc(this.routeToHref(route))}" data-dv="link" data-route="${this.esc(JSON.stringify(route))}">${this.esc(label)} ↗</a>`;
	}

	dvPill(text, tone) {
		return text ? `<span class="apprv3-dv-pill is-${tone}">${this.esc(text)}</span>` : "";
	}

	statusTone(status) {
		const s = (status || "").toLowerCase();
		if (["approved", "confirmed", "closed won", "converted", "ordered"].includes(s)) return "green";
		if (["rejected", "lost", "closed lost", "cancelled"].includes(s)) return "red";
		if (["pending", "waiting for approval", "open"].includes(s)) return "amber";
		return "grey";
	}

	dvTopBar(r, section, buttons = "") {
		return `<div class="apprv3-dv-top">
			<div class="apprv3-dv-crumbs">
				<button type="button" class="apprv3-dv-back" data-dv="back">‹ Back to list</button>
				<span>·</span><span>${section}</span><span>›</span><b>${this.esc(r.id)}</b>
			</div>
			${buttons ? `<div class="apprv3-dv-actions">${buttons}</div>` : ""}
		</div>`;
	}

	dvTimeline(rows) {
		return `<section class="apprv3-dv-card"><h3>Approval timeline</h3><div class="apprv3-dv-timeline">
			${rows.map((t) => `<div class="apprv3-dv-step is-${t.state}"><span class="dot"></span><div><b>${this.esc(t.title)}</b><small>${this.esc(t.sub)}</small></div></div>`).join("")}
		</div></section>`;
	}

	dvRemarkBox(label, placeholder) {
		return `<label class="apprv3-dv-remark"><span>${label}</span>
			<textarea id="dv-remark" placeholder="${this.esc(placeholder)}">${this.esc(this._dv.remark)}</textarea></label>`;
	}

	dvComments(r) {
		const d = r.detail;
		return `<section class="apprv3-dv-card"><h3>Comments</h3>
			${d.comments.map((c) => `<div class="apprv3-dv-quote"><b>${this.esc(c.by)}</b> · ${this.esc(c.when)}<br>${this.esc(c.text)}</div>`).join("") || (r.can_approve ? "" : `<p class="muted">No comments yet.</p>`)}
			${r.can_approve ? this.dvRemarkBox("Remark (required to reject or resubmit)", "Add a remark") : ""}
		</section>`;
	}

	dvLinks(links) {
		const tone = { QTN: "blue", OPP: "grey", ORC: "teal", COF: "orange" };
		return `<section class="apprv3-dv-card"><h3>Linked documents</h3>
			${links.map((l) => `<div class="apprv3-dv-line"><span class="row">${this.dvPill(l.tag, tone[l.tag])}${this.dvLink(l.id, this.getCustomRouteForDoctype(l.doctype, l.id))}</span>${this.dvPill(l.status, this.statusTone(l.status))}</div>`).join("") || `<p class="muted">No linked documents.</p>`}
		</section>`;
	}

	dvChecks(checks) {
		return checks.map((c) => {
			const s = c.ok === null ? ["none", "–", "No data", "grey"] : c.ok ? ["pass", "✓", "Pass", "green"] : ["fail", "!", "Review", "amber"];
			return `<div class="apprv3-dv-check is-${s[0]}"><i>${s[1]}</i><div><b>${this.esc(c.title)}</b><small>${this.esc(c.sub)}</small></div>${this.dvPill(s[2], s[3])}</div>`;
		}).join("");
	}

	dvSubmitButtons(r) {
		return r.can_approve ? `
			<button type="button" class="apprv3-dv-btn is-reject" data-dv="reject">✕ Reject</button>
			<button type="button" class="apprv3-dv-btn is-resubmit" data-dv="resubmit">↩ Resubmit</button>
			<button type="button" class="apprv3-dv-btn is-approve" data-dv="approve">✓ Approve</button>` : "";
	}

	dvItemType(type) {
		const tone = { New: "blue", Renewal: "green", Additional: "orange" }[type] || "grey";
		return this.dvPill(type, tone);
	}

	// --- payment terms helpers. Days after delivery are counted from the delivery payment ---

	termsMilestones(t) {
		const delDay = t.del > 0 ? t.del_days : 0;
		return [
			{ key: "adv", label: "Advance", pct: t.adv, days: 0, day: 0 },
			{ key: "del", label: "On delivery", pct: t.del, days: t.del_days, day: t.del_days },
			{ key: "aft", label: "After delivery", pct: t.aft, days: t.aft_days, day: delDay + t.aft_days }
		];
	}

	termsFacts(t) {
		const active = this.termsMilestones(t).filter((m) => m.pct > 0);
		const later = active.filter((m) => m.key !== "adv");
		const credit = later.reduce((sum, m) => sum + m.pct, 0);
		return {
			total: t.adv + t.del + t.aft,
			lastDay: active.length ? Math.max(...active.map((m) => m.day)) : 0,
			// weighted over the whole quote, the advance counted as day 0: used for the cost of credit
			avgDays: active.reduce((sum, m) => sum + (m.pct * m.day) / 100, 0),
			// share of the quote paid after the order, and how long that balance waits on average
			credit,
			creditDays: credit ? later.reduce((sum, m) => sum + m.pct * m.day, 0) / credit : 0
		};
	}

	termsProblem(t) {
		const total = this.termsFacts(t).total;
		if (Math.abs(total - 100) > 0.01) return `Total is ${total}%, it must be 100%`;
		const days = this.termsMilestones(t).filter((m) => m.pct > 0).map((m) => m.day);
		if (new Set(days).size !== days.length) return "Two payments fall on the same day, change the days";
		return "";
	}

	termsLine(t) {
		if (!t) return "—";
		const parts = [];
		if (t.adv > 0) parts.push(`Advance <b>${t.adv}%</b>`);
		if (t.del > 0) parts.push(`On delivery <b>${t.del}%</b> · ${t.del_days}d`);
		if (t.aft > 0) parts.push(`After delivery <b>${t.aft}%</b> · ${t.aft_days}d`);
		return parts.join(`<i>|</i>`) || "—";
	}

	termsChanges(from, to) {
		if (!from || !to) return [];
		const fields = [["adv", "Advance", "%"], ["del", "On delivery", "%"], ["del_days", "On delivery days", "d"], ["aft", "After delivery", "%"], ["aft_days", "After delivery days", "d"]];
		return fields.filter(([k]) => Number(from[k]) !== Number(to[k])).map(([k, label, unit]) => `<span class="apprv3-dv-chg">${label} <s>${Number(from[k])}${unit}</s> → <b>${Number(to[k])}${unit}</b></span>`);
	}

	ptHistoryHtml(d) {
		const list = d.terms_history || [];
		if (list.length < 2) return "";
		const entries = list.map((h, i) => {
			const prev = i ? list[i - 1] : null;
			const prevFinal = prev && (prev.approved || prev.requested);
			const sinceLast = this.termsChanges(prevFinal, h.requested);
			const byApprover = h.approved ? this.termsChanges(h.requested, h.approved) : [];
			return `<div class="apprv3-dv-hist ${h.current ? "is-current" : ""}">
				<div class="head">
					<span class="who"><b>Request ${i + 1}</b><small>${this.esc(h.id)}</small>${h.current ? this.dvPill("This request", "blue") : ""}</span>
					${this.dvPill(h.status, this.statusTone(h.status))}
				</div>
				${prev ? `<div class="chg ${sinceLast.length ? "" : "muted"}"><span>${sinceLast.length ? `Changed from request ${i}${prev.approved ? " approved terms" : ""}` : `Same terms as request ${i}`}</span>${sinceLast.join("")}</div>` : ""}
				<div class="terms is-req"><span>Requested</span><div>${this.termsLine(h.requested)}<small>${this.esc(h.requested_by)} · ${this.esc(h.requested_on)}</small></div></div>
				${h.approved ? `<div class="terms is-appr"><span>Approved</span><div>${this.termsLine(h.approved)}${byApprover.length ? ` ${this.dvPill("Approver changed", "amber")}` : ""}
					<small>${this.esc(h.decided_by)} · ${this.esc(h.decided_on)}</small>${byApprover.length ? `<div class="chg is-inline">${byApprover.join("")}</div>` : ""}</div></div>`
				: h.decided_on ? `<div class="terms"><span>${this.esc(h.status)}</span><div><small>${this.esc(h.decided_by)} · ${this.esc(h.decided_on)}</small></div></div>` : ""}
				${h.reason ? `<div class="note"><span>Sales reason</span>${this.esc(h.reason)}</div>` : ""}
				${h.remark ? `<div class="note"><span>Approver remark</span>${this.esc(h.remark)}</div>` : ""}
			</div>`;
		}).reverse().join("");
		const approvals = list.filter((h) => h.approved).length;
		return `<section class="apprv3-dv-card">
			<div class="apprv3-dv-cardhead"><h3>Payment terms history</h3>${this.dvPill(`${list.length} requests · ${approvals} approved`, "grey")}</div>
			${entries}
		</section>`;
	}

	cofInsightHtml(ins) {
		if (!ins) return "";
		const money = (v) => this.inr(v);
		const lakhs = (v) => this.formatInrLakhs(v);
		const v = ins.verdict;
		const limit = ins.credit_limit;
		const usedPct = limit ? Math.min(100, (ins.exposure / limit) * 100) : 0;
		const lp = ins.last_payment;
		const row = (label, value, cls = "") => `<div class="row ${cls}"><span>${label}</span><b>${value}</b></div>`;
		return `<section class="apprv3-dv-card apprv3-dv-ins">
			<h3>Customer insight</h3>
			<div class="apprv3-dv-ins-verdict is-${v.tone}"><b>${this.esc(v.text)}</b>
				<ul>${v.reasons.map((x) => `<li>${this.esc(x)}</li>`).join("")}</ul></div>

			<div class="apprv3-dv-ins-block">
				<div class="apprv3-dv-ins-title">Money at risk</div>
				${row(`Overdue now${ins.overdue > 0 ? ` <small>oldest ${ins.oldest_days} days</small>` : ""}`, money(ins.overdue), ins.overdue > 0 ? "bad" : "good")}
				${row("Other unpaid invoices", money(Math.max(0, ins.unpaid - ins.overdue)))}
				${row(`Other open COFs${ins.open_cofs ? ` <small>${ins.open_cofs}</small>` : ""}`, money(ins.open_amount))}
				${row("This COF", `+ ${money(ins.this_amount)}`)}
				${row("Owed if approved", money(ins.exposure), "total")}
				${limit ? `<div class="meter"><i class="${ins.exposure > limit ? "over" : usedPct > 80 ? "near" : ""}" style="width:${usedPct}%"></i></div>
					<small class="${ins.exposure > limit ? "bad" : "muted"}">${Math.round((ins.exposure / limit) * 100)}% of the ${money(limit)} credit limit</small>`
				: `<small class="muted">No credit limit set on this customer</small>`}
			</div>

			<div class="apprv3-dv-ins-block">
				<div class="apprv3-dv-ins-title">How they pay</div>
				<div class="apprv3-dv-ins-mini">
					<div class="${ins.on_time_pct === null ? "" : ins.on_time_pct >= 80 ? "good" : "bad"}"><b>${ins.on_time_pct === null ? "—" : `${ins.on_time_pct}%`}</b><small>Paid on time</small></div>
					<div class="${ins.avg_delay ? "warn" : ""}"><b>${ins.avg_delay === null ? "—" : `${ins.avg_delay} d`}</b><small>Avg delay</small></div>
					<div class="${lp && lp.days_ago > 90 ? "warn" : ""}"><b>${lp ? `${lp.days_ago} d ago` : "—"}</b><small>Last payment</small></div>
				</div>
				${lp ? `<small class="muted">Last received ${money(lp.amount)} on ${this.esc(lp.on)}</small>` : `<small class="muted">No payment received yet</small>`}
			</div>

			<div class="apprv3-dv-ins-block">
				<div class="apprv3-dv-ins-title">This order</div>
				${row("This COF", money(ins.this_amount))}
				${row("Their usual order", ins.usual_order ? money(ins.usual_order) : "—")}
				${ins.size_x ? `<small class="${ins.size_x >= 2 ? "bad" : "muted"}">${ins.size_x >= 1 ? `${ins.size_x}× their usual order` : "Smaller than their usual order"}</small>` : ""}
			</div>

			<div class="apprv3-dv-ins-block">
				<div class="apprv3-dv-ins-title">Track record</div>
				${row("Billed, last 12 months", lakhs(ins.billed_12m))}
				${row(`Billed in total${ins.since ? ` <small>since ${ins.since}</small>` : ""}`, lakhs(ins.billed_total))}
				${row("Earlier COFs", ins.cof_count ? `${ins.cof_done} done · ${ins.cof_rejected} rejected · ${ins.cof_duplicate} duplicate` : "None, first COF")}
			</div>
		</section>`;
	}

	cofTermsHtml(d) {
		const rows = d.terms || [];
		const head = (pill) => `<div class="apprv3-dv-cardhead"><h3>Payment terms</h3>${pill}</div>`;
		if (!rows.length) return `<section class="apprv3-dv-card">${head("")}<p class="muted">No payment schedule on this COF.</p></section>`;
		const pct = Math.round(rows.reduce((s, p) => s + p.portion, 0) * 100) / 100;
		const amount = rows.reduce((s, p) => s + p.amount, 0);
		const pctOff = Math.abs(pct - 100) > 0.01;
		const tone = (i) => `t${i % 5}`;
		const label = (p) => this.esc(p.label || p.term || "Payment");
		const today = moment().startOf("day");
		const when = (text) => {
			if (!text) return "";
			const days = moment(text, "DD MMM YYYY").startOf("day").diff(today, "days");
			if (days === 0) return `<small class="is-today">Due today</small>`;
			return days > 0 ? `<small>in ${days} ${days === 1 ? "day" : "days"}</small>` : `<small class="is-past">${-days} ${days === -1 ? "day" : "days"} ago</small>`;
		};
		return `<section class="apprv3-dv-card">
			${head(this.dvPill(`${rows.length} ${rows.length === 1 ? "term" : "terms"}`, "grey"))}
			<div class="apprv3-dv-pbar">${rows.map((p, i) => `<div class="${tone(i)}" style="flex:${Math.max(p.portion, 0.5)}" title="${label(p)}: ${p.portion}%">${p.portion >= 12 ? `<b>${p.portion}%</b><span>${label(p)}</span>` : ""}</div>`).join("")}</div>
			<div class="apprv3-dv-itable apprv3-dv-pterms">
				<div class="apprv3-dv-irow is-head"><span>Payment term</span><span>Due date</span><span class="r">Share</span><span class="r">Amount</span></div>
				${rows.map((p, i) => `<div class="apprv3-dv-irow">
					<span class="item"><span class="no ${tone(i)}">${i + 1}</span><span class="txt"><b>${label(p)}</b>${p.term && p.term !== p.label ? `<small class="code">${this.esc(p.term)}</small>` : ""}</span></span>
					<span class="due" data-th="Due date">${p.due_date ? `<b>${this.esc(p.due_date)}</b>${when(p.due_date)}` : `<span class="muted">Not set</span>`}</span>
					<span class="r num share" data-th="Share">${p.portion}%</span>
					<span class="r num" data-th="Amount">${this.inr(p.amount)}</span>
				</div>`).join("")}
				<div class="apprv3-dv-irow is-total"><span>Total to collect</span><span></span>
					<span class="r num ${pctOff ? "bad" : ""}" data-th="Share">${pct}%</span><span class="r num" data-th="Amount">${this.inr(amount)}</span></div>
			</div>
			${pctOff ? `<small class="apprv3-dv-psnote">Portions add up to ${pct}%, not 100%.</small>` : ""}
		</section>`;
	}

	termsEdited(d) {
		return ["adv", "del", "aft", "del_days", "aft_days"].some((k) => Number(this._dv.terms[k]) !== Number(d.requested[k]));
	}

	termsText(t) {
		return this.termsMilestones(t).filter((m) => m.pct > 0).map((m) => `${m.pct}% ${m.day ? `on day ${m.day}` : "advance"}`).join(", ");
	}

	termsBar(t, tone) {
		return `<div class="apprv3-dv-bar ${tone}">${this.termsMilestones(t).filter((m) => m.pct > 0).map((m) => {
			const text = `${m.pct}% · day ${m.day}`;
			return `<div class="seg-${m.key}" style="width:${Math.min(100, m.pct)}%" title="${m.label}: ${text}">${m.pct >= 12 ? text : ""}</div>`;
		}).join("")}</div>`;
	}

	ptSummary(d, t) {
		const p = d.policy;
		const f = this.termsFacts(t);
		const h = d.history;
		const paysLate = h && h.on_time_pct !== null && (h.on_time_pct < p.min_on_time_pct || h.overdue > 0);
		const lowAdvance = t.adv < p.min_advance_pct;
		const longCredit = f.lastDay > p.max_last_payment_days;
		const lines = [];
		if (d.standard && t.adv !== d.standard.adv) lines.push(`Advance is ${t.adv}% against the standard ${d.standard.adv}%.`);
		lines.push(`${this.inr((d.grand_total * (100 - t.adv)) / 100)} is on credit and the last payment comes on day ${f.lastDay}.`);
		if (d.history && d.history.overdue > 0) lines.push(`The customer has ${this.inr(d.history.overdue)} overdue now.`);
		if (d.margin_pct !== null) lines.push(`Quotation margin is ${d.margin_pct}%.`);

		let hint;
		if (paysLate) hint = "Check the overdue and late invoices before approving.";
		else if (lowAdvance && longCredit) hint = `Consider at least ${p.min_advance_pct}% advance and a last payment by day ${p.max_last_payment_days}.`;
		else if (lowAdvance) hint = `Consider at least ${p.min_advance_pct}% advance.`;
		else if (longCredit) hint = `Consider a last payment by day ${p.max_last_payment_days}.`;
		else if (d.margin_pct !== null && d.margin_pct <= f.avgDays * p.credit_cost_pct_per_day) hint = "The margin does not cover the cost of credit.";
		else hint = "Advance and last payment are within the policy limits.";
		return { text: lines.join(" "), hint };
	}

	ptDetailHtml(r) {
		const d = r.detail;
		const q = d.quotation;
		const p = d.policy;
		const t = this._dv.terms;
		const editing = this._dv.editing && r.can_approve;
		const edited = this.termsEdited(d);
		const facts = this.termsFacts(t);
		const problem = this.termsProblem(t);
		const std = d.standard && this.termsFacts(d.standard);
		const stdNote = (text) => (std ? ` (standard ${text})` : "");
		const pending = r.status === "Pending";
		const h = d.history;
		const summary = this.ptSummary(d, t);
		const approveText = edited ? "✓ Approve with changes" : "✓ Approve";
		const finalLabel = pending ? "Approving" : d.approved ? "Approved" : "Requested";

		const buttons = r.can_approve ? `
			<button type="button" class="apprv3-dv-btn is-reject" data-dv="reject">✕ Reject</button>
			<button type="button" class="apprv3-dv-btn is-approve" data-dv="approve" ${problem ? "disabled" : ""}>${approveText}</button>` : "";

		const options = (list, value, unit) => Array.from(new Set(list.concat(value))).sort((a, b) => a - b)
			.map((v) => `<option value="${v}" ${v === value ? "selected" : ""}>${v}${unit}</option>`).join("");
		const cell = (m) => (m.pct > 0 ? `${m.pct}% · ${m.days}d` : "—");
		const stdM = d.standard && this.termsMilestones(d.standard);
		const reqM = this.termsMilestones(d.requested);
		const rows = this.termsMilestones(t).map((m, i) => {
			const changed = m.pct !== reqM[i].pct || (m.pct > 0 && m.days !== reqM[i].days);
			const sub = { adv: "on order", del: `day ${m.day}`, aft: `${m.days} days after delivery payment, day ${m.day}` }[m.key];
			const value = editing ? `
				<select data-term="${m.key}" aria-label="${m.label} percent">${options([0, 10, 20, 25, 30, 40, 50, 60, 70, 75, 100], m.pct, "%")}</select>
				${m.key === "adv" ? "" : `<select data-term="${m.key}_days" aria-label="${m.label} days">${options([0, 7, 15, 30, 45, 60, 90], m.days, "d")}</select>`}`
				: `<span class="${changed ? "is-changed" : ""}">${cell(m)}</span>`;
			return `<div class="apprv3-dv-trow">
				<span><b>${m.label}</b><small>${m.pct > 0 ? sub : "not used"}</small></span>
				<span class="c" data-th="Standard">${stdM ? cell(stdM[i]) : `<span class="muted">Not set</span>`}</span>
				<span class="c" data-th="Requested"><b>${cell(reqM[i])}</b></span>
				<span class="c v" data-th="${finalLabel}">${value}</span>
				<span class="r" data-th="Amount"><b>${this.inr((d.grand_total * m.pct) / 100)}</b></span>
			</div>`;
		}).join("");

		let note = "";
		if (!q) note = "The linked quotation was not found.";
		else if (q.docstatus === 0) note = edited ? `Approving updates ${this.esc(q.name)} to the new terms.` : `Approving unlocks status, Submit and PDF on ${this.esc(q.name)}.`;
		else note = `${this.esc(q.name)} is already ${q.docstatus === 1 ? "submitted" : "cancelled"}. Approving records the decision but does not change its terms.`;

		let decision;
		if (r.can_approve) {
			decision = `<div class="apprv3-dv-chips">${["Advance too low", "Credit period too long", "Use standard terms", "Customer has overdue", "Split differently"]
				.map((x) => `<button type="button" data-dv="reason" data-text="${x}">+ ${x}</button>`).join("")}</div>
				${this.dvRemarkBox("Remark (required to reject)", `Write a note for ${d.requested_by}`)}
				<div class="apprv3-dv-decide"><small>${problem ? `<b class="bad">${problem}</b>` : note}</small><div>
					<button type="button" class="apprv3-dv-btn is-reject" data-dv="reject">Reject</button>
					<button type="button" class="apprv3-dv-btn is-approve" data-dv="approve" ${problem ? "disabled" : ""}>${approveText}</button>
				</div></div>`;
		} else if (d.decision) {
			decision = `<p>${this.dvPill(d.decision.status, this.statusTone(d.decision.status))} by <b>${this.esc(d.decision.by)}</b> on ${this.esc(d.decision.on)}</p>
				<div class="apprv3-dv-quote">${this.esc(d.decision.remark || "No remark")}</div>`;
		} else {
			decision = `<p class="muted">This request is waiting for a System Manager. You can't decide on your own request.</p>`;
		}

		const maxLate = h ? Math.max(1, ...h.recent.map((x) => x.days_late)) : 1;
		const history = h ? `<div class="apprv3-dv-stats">
				<div><b>${this.formatInrLakhs(h.lifetime_revenue)}</b><small>Lifetime revenue, ${h.invoice_count} invoices</small></div>
				<div class="${h.on_time_pct === null ? "" : h.on_time_pct >= p.min_on_time_pct ? "good" : "warn"}"><b>${h.on_time_pct === null ? "—" : `${h.on_time_pct}%`}</b><small>Invoices paid on time</small></div>
				<div><b>${h.avg_delay === null ? "—" : `${h.avg_delay} days`}</b><small>Avg payment delay</small></div>
				<div class="${h.overdue > 0 ? "warn" : ""}"><b>${this.formatInrLakhs(h.overdue)}</b><small>Overdue now</small></div>
			</div>
			${h.recent.length ? `<small class="apprv3-dv-sub">Days late, last ${h.recent.length} due or paid invoices</small>
			<div class="apprv3-dv-late">${h.recent.map((x) => `<div title="${this.esc(x.invoice)}: ${x.days_late} days late${x.open ? ", still unpaid" : ""}"><span>${x.days_late}</span><i class="${x.days_late > 5 ? "warn" : ""}" style="height:${Math.max(4, (x.days_late / maxLate) * 44)}px"></i></div>`).join("")}</div>` : ""}`
			: `<p class="muted">No invoices for this customer yet.</p>`;

		const oppRoute = q && q.opportunity ? ["opp-list-v3", q.opportunity] : null;
		const qtnRoute = q ? ["quote-list-v3", q.name] : null;
		const meta = (parts) => parts.filter(Boolean).join(`<i>|</i>`);
		// The quotation's transaction date is day 0 of the payment terms, like its payment schedule.
		const txnDate = q && q.transaction_date ? moment(q.transaction_date, "YYYY-MM-DD") : null;
		const txnLabel = txnDate ? txnDate.format("DD MMM YYYY") : "";
		const paidBy = txnDate && facts.lastDay ? txnDate.clone().add(facts.lastDay, "days").format("DD MMM YYYY") : "";

		return `<div class="apprv3-dv">
		${this.dvTopBar(r, "Payment terms", buttons)}
		<div class="apprv3-dv-cols">
		<div class="apprv3-dv-main">
			<section class="apprv3-dv-card apprv3-dv-hero">
				<div class="apprv3-dv-logo is-teal">${this.esc(this.getInitials(r.customer))}</div>
				<div class="body">
					<div class="tags">${this.dvPill("Payment terms", "blue")}${this.dvPill(r.status, this.statusTone(r.status))}
						${pending ? `<span class="wait">Waiting <b>${this.esc(r.waiting)}</b></span>` : ""}</div>
					<h2>${this.esc(r.customer)}</h2>
					<div class="meta">${meta([this.dvLink(q && q.name, qtnRoute), this.dvLink(q && q.opportunity, oppRoute), this.esc(d.industry)])}</div>
					<div class="meta">${meta([`<span>Requested by <b>${this.esc(d.requested_by)}</b> on ${this.esc(txnLabel || d.requested_on)}</span>`,
						q && q.valid_till && `<span class="${q.expired ? "bad" : ""}">Quote ${q.expired ? "expired on" : "valid till"} <b>${this.esc(q.valid_till)}</b></span>`])}</div>
				</div>
			</section>

			<div class="apprv3-dv-kpis is-pt">
				<div class="k-blue"><b>${this.inr(d.grand_total)}</b><small>Quote value (incl. tax)</small></div>
				<div class="k-orange"><b>${this.inr((d.grand_total * t.adv) / 100)}</b><small>Advance ${t.adv}%${stdNote(`${d.standard && d.standard.adv}%`)}</small></div>
				<div class="k-pink"><b>${facts.lastDay ? (paidBy || `${facts.lastDay} days`) : "On order"}</b><small>${facts.lastDay ? (txnLabel ? `Fully paid, ${facts.lastDay} days after ${txnLabel}` : `Fully paid, day ${facts.lastDay} from quote date`) : "Fully paid"}${stdNote(std && `day ${std.lastDay}`)}</small></div>
				<div class="k-purple"><b>${this.inr((d.grand_total * facts.credit) / 100)}</b><small>Balance after advance (${facts.credit}%)</small></div>
				<div class="k-white"><b>${facts.credit ? `${facts.creditDays.toFixed(1)} days` : "—"}</b><small>Avg wait on the balance${stdNote(std && (std.credit ? `${std.creditDays.toFixed(1)} days` : "no balance"))}</small></div>
			</div>

			<section class="apprv3-dv-card">
				<div class="apprv3-dv-cardhead"><h3>Requested vs standard terms</h3><span class="apprv3-dv-headtools">${!pending ? this.dvPill(d.approved && edited ? "Approver changed the terms" : r.status, "grey")
					: editing ? this.dvPill("Editing", "green") : edited ? this.dvPill("You changed the terms", "green") : this.dvPill("As requested", "grey")}
					${!r.can_approve ? "" : editing ? `
						<button type="button" class="apprv3-dv-iconbtn is-cancel" data-dv="edit-cancel" title="Cancel, keep the terms as they were" aria-label="Cancel editing">✕</button>
						<button type="button" class="apprv3-dv-savebtn" data-dv="edit-save">Save</button>`
					: `<button type="button" class="apprv3-dv-iconbtn" data-dv="edit" title="Edit terms" aria-label="Edit terms">✎</button>`}</span></div>
				<div class="apprv3-dv-bars">
					<span>Standard</span>${d.standard ? `<div>${this.termsBar(d.standard, "is-std")}<small>Template: ${this.esc(d.standard.template)}</small></div>` : `<small>No default payment terms set on this customer</small>`}
					<span>Requested</span>${this.termsBar(d.requested, "")}
					${edited ? `<span class="new">${finalLabel}</span>${this.termsBar(t, "is-new")}` : ""}
				</div>
				<div class="apprv3-dv-terms">
					<div class="apprv3-dv-trow is-head"><span>Milestone</span><span class="c">Standard</span><span class="c">Requested</span><span class="c">${finalLabel}</span><span class="r">Amount</span></div>
					${rows}
					<div class="apprv3-dv-ttotal ${problem ? "bad" : ""}">${edited && r.can_approve ? `<button type="button" data-dv="reset">Reset to requested</button>` : ""}${problem || "✓ Total 100%"}</div>
				</div>
			</section>

			${this.ptHistoryHtml(d)}

			<section class="apprv3-dv-card">
				<div class="apprv3-dv-cardhead"><h3>Quotation summary</h3>${q ? this.dvLink(`Open ${q.name}`, qtnRoute) : ""}</div>
				${d.items.map((it) => `<div class="apprv3-dv-qrow">
					<span><b>${this.esc(it.name)}</b><small>${[it.code, it.brand, it.type].filter(Boolean).map((x) => this.esc(x)).join(" · ")}</small></span>
					<span class="r" data-th="Qty">${it.qty}</span><span class="r" data-th="Amount"><b>${this.inr(it.amount)}</b></span>
					<span class="r ${it.margin_pct === null ? "muted" : it.margin_pct < 0 ? "bad" : "good"}" data-th="Margin">${it.margin_pct === null ? "No cost" : `${it.margin_pct}%`}</span></div>`).join("") || `<p class="muted">No items found.</p>`}
				${q ? `<div class="apprv3-dv-sums"><span>Net <b>${this.inr(q.net_total)}</b></span><span>GST <b>${this.inr(q.tax)}</b></span>
					<span>Margin <b>${d.margin_pct === null ? "—" : `${d.margin_pct}%`}</b></span><span>Grand total <b class="big">${this.inr(q.grand_total)}</b></span></div>` : ""}
			</section>

			<section class="apprv3-dv-card"><h3>Decision</h3>${decision}</section>
		</div>

		<aside class="apprv3-dv-side">
			${pending ? `<section class="apprv3-dv-card is-summary"><h3>Approval summary</h3><p>${summary.text}</p><b>${summary.hint}</b></section>` : ""}
			<section class="apprv3-dv-card"><h3>Why sales asked</h3>
				<div class="apprv3-dv-quote">${this.esc(d.reason || "No reason given")}</div>
				<small class="muted">${this.esc(d.requested_by)} · ${this.esc(d.requested_on)}</small></section>
			<section class="apprv3-dv-card"><h3>Customer payment history</h3>${history}</section>
			${this.dvTimeline(d.timeline)}
		</aside>
		</div></div>`;
	}

	cofDetailHtml(r) {
		const d = r.detail;
		const pending = r.status === "Pending";
		const tot = d.totals;
		const waitLabel = pending && r.waiting && r.waiting !== "—" ? `Waiting ${r.waiting}` : "";
		const qtn = d.links.find((l) => l.tag === "QTN");
		const money = (v) => this.inr(v);
				const marginTone = d.margin === null ? "k-grey" : d.margin < 0 ? "k-red" : "k-green";

		return `<div class="apprv3-dv">
		${this.dvTopBar(r, "COF")}
		<section class="apprv3-dv-card apprv3-dv-hero">
			<div class="apprv3-dv-logo">${this.esc(this.getInitials(r.customer))}</div>
			<div class="body">
				<div class="tags">${this.dvPill("COF", "orange")}${this.dvPill(d.workflow_state, this.statusTone(d.workflow_state))}${this.dvPill(waitLabel, r.is_urgent ? "red" : "grey")}</div>
				<h2>${this.esc(r.customer)}</h2>
				<div class="meta">${[this.dvLink(r.id, ["cof-list-v3", r.id]), qtn && this.dvLink(qtn.id, ["quote-list-v3", qtn.id]), d.opportunity && this.dvLink(d.opportunity, ["opp-list-v3", d.opportunity]),
					`Raised by ${this.esc(d.raised_by)} on ${this.esc(d.raised_on)}`].filter(Boolean).join("<i>|</i>")}</div>
			</div>
			<div class="apprv3-dv-actions">${this.dvSubmitButtons(r)}</div>
		</section>
		<div class="apprv3-dv-cols is-cof">
		<div class="apprv3-dv-main">
			<div class="apprv3-dv-kpis is-cof">
				<div class="k-blue"><b>${money(d.total_sell)}</b><small>Total selling</small></div>
				<div class="k-orange"><b>${money(d.total_buy)}</b><small>Total buying${d.items_without_cost ? `, missing on ${d.items_without_cost} of ${d.items.length} items` : ""}</small></div>
				<div class="k-teal"><b>${money(d.total_orc)}</b><small>ORC payable</small></div>
				<div class="${marginTone}"><b>${d.margin === null ? "—" : `${money(d.margin)} · ${d.margin_pct}%`}</b><small>Margin after ORC</small></div>
			</div>

			<section class="apprv3-dv-card">
				<div class="apprv3-dv-cardhead"><h3>Items</h3>${this.dvPill(`${d.items.length} ${d.items.length === 1 ? "item" : "items"}`, "grey")}</div>
				<div class="apprv3-dv-itable">
					<div class="apprv3-dv-irow is-head"><span>Item</span><span class="r">Qty</span><span class="r">Selling amt</span><span class="r">Buying amt</span><span class="r">ORC amt</span><span class="r">Margin</span></div>
					${d.items.map((it) => `<div class="apprv3-dv-irow">
						<span class="item"><small class="code">${this.esc(it.code)}</small><b>${this.esc(it.name)}</b><span class="sub">${this.esc(it.brand)} ${this.dvItemType(it.type)}</span></span>
						<span class="r num" data-th="Qty">${it.qty}</span>
						<span class="r num" data-th="Selling">${money(it.sell)}</span>
						<span class="r num ${it.buy === null ? "muted" : ""}" data-th="Buying">${money(it.buy)}</span>
						<span class="r num" data-th="ORC">${it.orc ? `<span class="orc">${money(it.orc)}</span>` : `<span class="muted">${money(it.orc)}</span>`}</span>
						<span class="r num ${it.margin === null ? "muted" : it.margin < 0 ? "bad" : "good"}" data-th="Margin">${money(it.margin)}${it.margin !== null && it.sell ? `<small>${Math.round((it.margin / it.sell) * 1000) / 10}%</small>` : ""}</span>
					</div>`).join("") || `<p class="muted" style="padding:12px 14px">No items found.</p>`}
				</div>
				<div class="apprv3-dv-paybox">
					<div><span>Net total</span><b>${money(tot.net)}</b></div>
					<div><span>GST</span><b>${money(tot.tax)}</b></div>
					<div class="grand"><span>Grand total</span><b>${money(tot.grand)}</b></div>
				</div>
			</section>

			${this.cofTermsHtml(d)}
		</div>

		<aside class="apprv3-dv-side">
			${this.dvTimeline(d.timeline)}
			${this.dvComments(r)}
			${this.cofInsightHtml(d.insight)}
			${this.dvLinks(d.links)}
		</aside>
		</div></div>`;
	}

	orcChecks(d) {
		const pct = d.margin_before > 0 ? ((d.gross / d.margin_before) * 100).toFixed(1) : null;
		return [
			{ title: "Partner PAN recorded", sub: d.pan || "Missing", ok: Boolean(d.pan) },
			d.margin === null
				? { title: "Deal still profitable after ORC", sub: d.items.length ? `Buying cost missing on ${d.items_without_cost} of ${d.items.length} items` : "No items", ok: null }
				: { title: "Deal still profitable after ORC", sub: pct === null ? "Deal has no margin before ORC" : `ORC takes ${pct}% of the deal margin`, ok: d.margin > 0 },
			{ title: "Only ORC on this opportunity", sub: !d.opportunity ? "No opportunity linked" : d.same_opportunity_count ? `${d.same_opportunity_count} other ORC found, check for double payout` : "No other ORC found", ok: d.opportunity ? !d.same_opportunity_count : null }
		];
	}

	orcDetailHtml(r) {
		const d = r.detail;
		const money = (v) => this.inr(v);
		const pending = r.status === "Pending";
		const checks = this.orcChecks(d);
		const passed = checks.filter((c) => c.ok).length;
		const marginTone = d.margin === null ? "k-grey" : d.margin < 0 ? "k-red" : "k-green";
		const notes = [];
		if (d.items_cost_from_spq) notes.push(`Buying on ${d.items_cost_from_spq} of ${d.items.length} items comes from the opportunity SPQ, because the ORC has none saved.`);
		if (d.payable_calculated) notes.push("This ORC has no net payable saved. It is calculated here as ORC amount less TDS.");
		const row = (label, value) => `<div class="apprv3-dv-line"><span class="muted">${label}</span><b>${this.esc(value || "—")}</b></div>`;

		return `<div class="apprv3-dv">
		${this.dvTopBar(r, "ORC")}
		<section class="apprv3-dv-card apprv3-dv-hero">
			<div class="apprv3-dv-logo is-teal">${this.esc(this.getInitials(d.partner || r.customer))}</div>
			<div class="body">
				<div class="tags">${this.dvPill("ORC", "teal")}${this.dvPill(d.workflow_state, this.statusTone(d.workflow_state))}${this.dvPill(pending && r.waiting && r.waiting !== "—" ? `Waiting ${r.waiting}` : "", r.is_urgent ? "red" : "grey")}</div>
				<h2>${this.esc(d.partner || "No sales partner")}</h2>
				<div class="meta">${[`<span>For customer <b>${this.esc(r.customer)}</b></span>`, this.dvLink(r.id, ["orc-list-v3", r.id]), d.opportunity && this.dvLink(d.opportunity, ["opp-list-v3", d.opportunity]),
					`Raised by ${this.esc(d.raised_by)} on ${this.esc(d.raised_on)}`].filter(Boolean).join("<i>|</i>")}</div>
			</div>
			<div class="apprv3-dv-actions">${this.dvSubmitButtons(r)}</div>
		</section>
		<div class="apprv3-dv-cols is-cof">
		<div class="apprv3-dv-main">
			<div class="apprv3-dv-kpis is-cof">
				<div class="k-teal"><b>${money(d.gross)}</b><small>ORC amount</small></div>
				<div class="k-orange"><b>${money(d.tds)}</b><small>TDS deducted</small></div>
				<div class="k-blue"><b>${money(d.payable)}</b><small>Net payable to partner</small></div>
				<div class="${marginTone}"><b>${d.margin === null ? "—" : `${money(d.margin)} · ${d.margin_pct}%`}</b><small>Deal margin after ORC</small></div>
			</div>

			<section class="apprv3-dv-card">
				<div class="apprv3-dv-cardhead"><h3>Items</h3>${this.dvPill(`${d.items.length} ${d.items.length === 1 ? "item" : "items"}`, "grey")}</div>
				<div class="apprv3-dv-itable">
					<div class="apprv3-dv-irow is-head"><span>Item</span><span class="r">Qty</span><span class="r">Selling amt</span><span class="r">Buying amt</span><span class="r">ORC amt</span><span class="r">Margin</span></div>
					${d.items.map((it) => `<div class="apprv3-dv-irow">
						<span class="item"><small class="code">${this.esc(it.code)}</small><b>${this.esc(it.name)}</b><span class="sub">${this.esc(it.brand)} ${this.dvItemType(it.type)}</span></span>
						<span class="r num" data-th="Qty">${it.qty}</span>
						<span class="r num" data-th="Selling">${money(it.sell)}</span>
						<span class="r num" data-th="Buying">${money(it.buy)}</span>
						<span class="r num" data-th="ORC"><span class="orc">${money(it.orc)}</span></span>
						<span class="r num ${it.margin === null ? "muted" : it.margin < 0 ? "bad" : "good"}" data-th="Margin">${money(it.margin)}${it.margin !== null && it.sell ? `<small>${Math.round((it.margin / it.sell) * 1000) / 10}%</small>` : ""}</span>
					</div>`).join("") || `<p class="muted" style="padding:12px 14px">No items found.</p>`}
				</div>
				<div class="apprv3-dv-paybox">
					<div><span>ORC amount</span><b>${money(d.gross)}</b></div>
					<div><span>Less TDS</span><b class="minus">− ${money(d.tds)}</b></div>
					<div class="grand"><span>Net payable to partner</span><b>${money(d.payable)}</b></div>
				</div>
				${notes.map((n) => `<small class="apprv3-dv-note">${n}</small>`).join("")}
			</section>

			<div class="apprv3-dv-two">
				<section class="apprv3-dv-card">
					<div class="apprv3-dv-cardhead"><h3>Checks</h3>${this.dvPill(`${passed} of ${checks.length} passed`, passed === checks.length ? "green" : "amber")}</div>
					${this.dvChecks(checks)}
				</section>
				<section class="apprv3-dv-card"><h3>Deal margin</h3>
					<div class="apprv3-dv-totals is-wide">
						<div><span>Total selling</span><b>${money(d.total_sell)}</b></div>
						<div><span>Less buying</span><b>${money(d.items_without_cost ? null : d.total_buy)}</b></div>
						<div><span>Margin before ORC</span><b>${money(d.margin_before)}</b></div>
						<div><span>Less ORC</span><b>${money(d.gross)}</b></div>
						<div class="grand"><span>Margin after ORC</span><b>${money(d.margin)}</b></div>
					</div>
				</section>
			</div>
		</div>

		<aside class="apprv3-dv-side">
			${this.dvTimeline(d.timeline)}
			${this.dvComments(r)}
			<section class="apprv3-dv-card"><h3>Partner</h3>${row("Sales partner", d.partner)}${row("Contact", d.contact)}${row("PAN", d.pan)}${row("Paying company", d.company)}</section>
			${this.dvLinks(d.links)}
			${d.others.length ? `<section class="apprv3-dv-card"><h3>Related ORCs${d.other_count > d.others.length ? ` (${d.others.length} of ${d.other_count})` : ""}</h3>${d.others.map((x) => `<div class="apprv3-dv-line">
				<span><button type="button" class="apprv3-dv-link" data-dv="go" data-id="${this.esc(x.id)}">${this.esc(x.id)}</button>${x.same_opportunity ? ` ${this.dvPill("Same opportunity", "red")}` : ""}<small>${this.esc(x.customer)} · ${money(x.amount)} · ${this.esc(x.when)}</small></span>${this.dvPill(x.status, this.statusTone(x.status))}</div>`).join("")}</section>` : ""}
		</aside>
		</div></div>`;
	}

	renderDetailPane() {
		const r = this.selectedDetailItem;
		if (!r) return;

		// Payment Terms, COF and ORC have their own views; other types use the simple card below
		if (this.hasRichDetail(r)) {
			if (r.detail) {
				this.renderRichDetail(r);
			} else {
				this.loadDetail(r.id);
			}
			return;
		}
		this.$content.find("#apprv3-detail-rich").hide().empty();
		this.$content.find("#apprv3-detail-generic").show();

		this.$content.find("#detail-title").text(`Approval Request: ${r.id}`);
		this.renderDetailLink(this.$content.find("#detail-id"), r.id, this.getDetailIdRoute(r));
		this.$content.find("#detail-cust").text(r.customer || "—");
		this.renderDetailLink(this.$content.find("#detail-ref"), r.reference || "—", this.getDetailRefRoute(r));
		this.$content.find("#detail-by").text(r.raised_by || "—");
		this.$content.find("#detail-amt").text(r.amount_formatted || "₹0");
		this.$content.find("#detail-margin").text(r.margin_formatted || "—");
		this.$content.find("#detail-wait").text(r.waiting || "—");
		this.$content.find("#detail-doctype").text(r.doctype || "Approval Request");
		this.$content.find("#detail-remarks").text(r.remarks || "No remarks provided.");

		// Type badge
		const typeBadgeClass = r.type === "PT" ? "apprv3-type-pt" : r.type === "ORC" ? "apprv3-type-orc" : "apprv3-type-cof";
		this.$content.find("#detail-type-badge").html(`<span class="apprv3-type-pill ${typeBadgeClass}">${frappe.utils.escape_html(r.type_label || r.type)}</span>`);

		// Status badge
		const st = (r.status || "Pending").toLowerCase();
		const statusBadgeClass = st === "approved" ? "apprv3-status-approved" : st === "rejected" ? "apprv3-status-rejected" : st === "pending" ? "apprv3-status-pending" : "apprv3-status-closed";
		this.$content.find("#detail-status-badge").html(`<span class="apprv3-status-pill ${statusBadgeClass}">${frappe.utils.escape_html(r.status || 'Pending')}</span>`);

		// Permission check for detail view action buttons
		const canApproveDetail = Boolean(r.can_approve && (r.status || "Pending") === "Pending");
		if (canApproveDetail) {
			this.$content.find("#detail-actions").show();
		} else {
			this.$content.find("#detail-actions").hide();
		}
	}

	formatInrLakhs(val) {
		const v = Number(val || 0);
		if (v >= 10000000) return `₹${(v / 10000000).toFixed(1)}Cr`;
		if (v >= 100000) return `₹${(v / 100000).toFixed(1)}L`;
		if (v >= 1000) return `₹${(v / 1000).toFixed(1)}K`;
		return `₹${v.toLocaleString("en-IN")}`;
	}

	getAvatarStyle(name) {
		if (!name) return { bg: "#e8edff", col: "#2f4de0" };
		let hash = 0;
		for (let i = 0; i < name.length; i++) {
			hash = name.charCodeAt(i) + ((hash << 5) - hash);
		}
		const idx = Math.abs(hash) % this.avatarPalette.length;
		return this.avatarPalette[idx];
	}

	getInitials(name) {
		if (!name) return "U";
		const parts = name.split(/\s+/).filter((w) => /[a-z0-9]/i.test(w[0] || ""));
		if (!parts.length) return "U";
		if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
		return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
	}
}
