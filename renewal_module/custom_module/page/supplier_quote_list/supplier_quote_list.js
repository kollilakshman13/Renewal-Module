// ═══════════════════════════════════════════════════════════
//  Supplier Quotation — Desk Page  (Part 1: Scaffold + List View)
//  Mirrors quote_list.js architecture for STANDARD Supplier
//  Quotation fields. Detail (Part 2) and New Form (Part 3) are
//  stubbed below and get replaced in later parts — no constructor
//  changes required.
// ═══════════════════════════════════════════════════════════

frappe.pages['supplier-quote-list'].on_page_load = function (wrapper) {
	new SupplierQuoteListPage(wrapper);
};

frappe.pages['supplier-quote-list'].on_page_show = function (wrapper) {

	// Global: remove orphaned filter popovers on any route change
	if (!frappe._sqFilterPopoverCleanup) {
		frappe._sqFilterPopoverCleanup = true;
		const sweep = () => {
			$("body > .popover.filter-popover, body > .popover.show").off().remove();
			try {
				$("#sqOpenFilters, #qlOpenFilters, #olOpenFilters").each(function () {
					const pop = $(this).data("bs.popover");
					if (pop && pop.tip) $(pop.tip).off();
					$(this).popover("dispose");
				});
			} catch (e) { }
			$(document).off("mousedown.sqStandardFilter");
		};
		if (frappe.router && frappe.router.on) frappe.router.on("change", sweep);
		$(window).on("popstate.filterSweep", sweep);
	}

	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "supplier-quote-list");
	ensureSupplierQuoteListAssets();

	const ensureSupportLayoutLoaded = (cb) => {
		if (typeof loadSupportLayout === "function") return cb();
		frappe.require(["/assets/renewal_module/js/issue_themes/support_layout2.js"], () => {
			setTimeout(cb, 10);
		});
		frappe.require(["/assets/renewal_module/css/issue_themes/support_theme2.css"]);
	};

	// capture opportunity from Connections (route_options) before Frappe clears it
	const _routeOpp = (frappe.route_options && frappe.route_options.opportunity) || null;
	if (_routeOpp) frappe.route_options = null;

	ensureSupportLayoutLoaded(() => {
		loadSupportLayout(pageWrapper, () => {
			if (!frappe.supplier_quote_list_page || frappe.supplier_quote_list_page.wrapper !== pageWrapper) {
				frappe.supplier_quote_list_page = new SupplierQuoteListPage(pageWrapper);
			}
			if (_routeOpp) {
				const sf = frappe.supplier_quote_list_page.saved_filters || [];
				if (!sf.some(f => Array.isArray(f) && f[1] === "opportunity")) sf.push(["Supplier Quotation", "opportunity", "=", _routeOpp]);
				frappe.supplier_quote_list_page.saved_filters = sf;
				try {
					const u = new URL(window.location.href);
					u.searchParams.set("opportunity", _routeOpp);
					window.history.replaceState({}, "", u);
				} catch (e) { }
			}
			frappe.supplier_quote_list_page.render();
		});
	});
};

function ensureSupplierQuoteListAssets() {
	const stylesheets = [
		"https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700&family=DM+Sans:wght@300;400;500&display=swap",
		"https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css",
	];
	stylesheets.forEach((href) => {
		if (document.querySelector(`link[href="${href}"]`)) return;
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = href;
		document.head.appendChild(link);
	});


}


// ═══════════════════════════════════════════════════════════
//  SupplierQuoteListPage
// ═══════════════════════════════════════════════════════════
class SupplierQuoteListPage {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: "",
			single_column: true,
		});

		// ── List state ──────────────────────────────────────
		this.hasFetched = false;
		this.hasFetchedOwners = false;
		this.isLoading = false;
		this.statusFilter = "";
		this.selectedSuppliers = [];
		this.selectedOwners = [];
		this.ownerOptions = [];
		this.saved_filters = [];
		this.resolved_filters = [];
		this.childFilterParents = null;
		this.fiscalYearMap = {};
		this.filterDoctype = "Supplier Quotation";
		this.activeFilterPopoverButton = null;
		this.amountSortDir = "";
		this.pageSize = 20;
		this.pageStep = 20;
		this.records = [];

		// ── Detail state (used by Part 2) ────────────────────
		this.selectedRecord = null;
		this.detailRecord = null;
		this.detailActivities = [];
		this.detailAttachments = [];
		this.isLoadingDetail = false;
		this.detailItems = [];
		this.activeTab = "notes";
		this.activeFilter = "all";

		this.tabConfig = {
			notes: { label: "+ Add Note", icon: "ti-notes", inputId: "inputNotes" },
			calls: { label: "+ Log Call", icon: "ti-phone", inputId: "inputCalls" },
			tasks: { label: "+ Add Task", icon: "ti-checklist", inputId: "inputTasks" },
			appointments: { label: "+ Appointment", icon: "ti-calendar-event", inputId: "inputAppointments" },
			comments: { label: "+ Comment", icon: "ti-message-circle", inputId: "inputComments" },
			attachments: { label: null, icon: null, inputId: null },
		};
	}

	// ─── RENDER ENTRY ─────────────────────────────────────
	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) { setTimeout(waitForContent, 50); return; }
			this.$content = $content;
			const route = (frappe.get_route && frappe.get_route()) || [];
			const routeName = route.length > 1 ? String(route[1] || "").trim() : "";
			this.loadDataAndRender(routeName);
			this.setActiveSidebar();
		};
		waitForContent();
	}

	setActiveSidebar() {
		const route = frappe.get_route();
		const baseRoute = route[0];
		$(".side-nav-link").removeClass("active-menu");
		$(".side-nav-item").removeClass("active-menu-item");
		$(".menu-parent").removeClass("active");

		$(".side-nav-link[data-page]").each(function () {
			const linkPage = $(this).data("page");
			if (!linkPage) return;
			if (linkPage === baseRoute) {
				$(this).addClass("active-menu");
				const $item = $(this).closest(".side-nav-item");
				$item.addClass("active-menu-item");
				const $parent = $(this).closest(".menu-parent");
				if ($parent.length) {
					$parent.addClass("active");
					$parent.closest(".sub-menu").each((idx, el) => {
						const $ancestor = $(el).closest(".menu-parent");
						if ($ancestor.length) $ancestor.addClass("active");
					});
				}
			}
		});

		if (window.syncSupportSidebarArrows) window.syncSupportSidebarArrows();
	}

	loadDataAndRender(routeName = "") {
		// opportunity from Connections (route_options) or URL → standard advanced filter
		const ro = frappe.route_options || {};
		const urlOpp = new URLSearchParams(window.location.search).get("opportunity") || "";
		const incomingOpp = ro.opportunity || urlOpp || "";
		if (ro.opportunity) { frappe.route_options = null; this._writeOppToUrl(incomingOpp); }
		if (incomingOpp) {
			this.saved_filters = this.saved_filters || [];
			if (!this.saved_filters.some(f => Array.isArray(f) && f[1] === "opportunity")) {
				this.saved_filters.push(["Supplier Quotation", "opportunity", "=", incomingOpp]);
			}
		}

		this.closeStandardFilterPopover();   // kill any orphaned popover on navigation

		if (this.isLoading) return;
		this.isLoading = true;
		this.renderListLoading();

		Promise.all([this.fetchRecords(), this.fetchOwnerOptions()])
			.then(() => {
				if (routeName === "new") {
					this.selectedRecord = null;
					this.detailRecord = null;
					return this.renderNewView();
				}
				if (routeName && routeName !== "new") {
					this.selectedRecord = this.records.find((r) => r.id === routeName) || null;
					this.detailRecord = null;
				} else {
					this.selectedRecord = null;
					this.detailRecord = null;
				}
				if (this.selectedRecord) return this.renderDetailView();
				this.applyUrlFilters();
				this.renderListView();
			})
			.finally(() => { this.isLoading = false; });
	}


	_writeOppToUrl(oppId) {
		try {
			const url = new URL(window.location.href);
			if (oppId) url.searchParams.set("opportunity", oppId);
			else url.searchParams.delete("opportunity");
			window.history.replaceState({}, "", url);
		} catch (e) { }
	}

	_buildServerFilters() {
		const out = [];
		(this.saved_filters || []).forEach((f) => {
			if (Array.isArray(f) && f.length >= 4) out.push([f[0], f[1], f[2], f[3]]);
			else if (Array.isArray(f) && f.length === 3) out.push(["Supplier Quotation", f[0], f[1], f[2]]);
		});
		return out;
	}

	_refetchAndRender() {
		this.renderListView();
	}

	// ─── DATA FETCH ───────────────────────────────────────
	fetchOwnerOptions() {
		if (this.hasFetchedOwners) return Promise.resolve();
		return new Promise((resolve) => {
			frappe.call({
				method: "frappe.client.get_list",
				args: {
					doctype: "User",
					fields: ["name", "full_name"],
					filters: { enabled: 1 },
					limit_page_length: 2000,
					order_by: "full_name asc",
				},
				callback: (r) => {
					this.ownerOptions = ((r && r.message) || []).map((row) => ({
						value: row.name,
						label: row.full_name ? `${row.full_name} (${row.name})` : row.name,
					}));
					this.hasFetchedOwners = true;
					resolve();
				},
				error: () => { this.ownerOptions = []; resolve(); },
			});
		});
	}

	fetchRecords() {
		if (this.hasFetched) return Promise.resolve();

		const callGetList = (limitStart, limitPageLength) => new Promise((resolve, reject) => {
			frappe.call({
				method: "frappe.client.get_list",
				args: {
					doctype: "Supplier Quotation",
					fields: [
						"name", "status",
						"supplier", "supplier_name",
						"owner", "grand_total", "net_total",
						"transaction_date", "valid_till",
						"opportunity", "company", "currency",
						"creation", "modified",
						"contact_person", "contact_email", "contact_mobile",
					],
					limit_start: limitStart,
					limit_page_length: limitPageLength,
					order_by: "modified desc",
				},
				callback: (r) => resolve((r && r.message) || []),
				error: reject,
			});
		});

		let start = 0, allRows = [];
		const fetchNextPage = () => callGetList(start, 500).then((rows) => {
			allRows = allRows.concat(rows);
			if (rows.length < 500) return;
			start += 500;
			return fetchNextPage();
		});

		return fetchNextPage().then(() => {
			this.records = allRows.map((doc) => ({
				id: doc.name,
				name: doc.name,
				subject: doc.name,
				party: doc.supplier_name || doc.supplier || "-",
				supplier: doc.supplier || "",
				supplier_name: doc.supplier_name || "",
				status: doc.status || "Draft",
				amount: Number(doc.grand_total || 0),
				grand_total: Number(doc.grand_total || 0),
				net_total: Number(doc.net_total || 0),
				owner: doc.owner || "-",
				transaction_date_raw: doc.transaction_date || "",
				transaction_date: doc.transaction_date || "",
				valid_till_raw: doc.valid_till || "",
				valid_till: doc.valid_till ? this.formatDate(doc.valid_till) : "—",
				creation_raw: doc.creation || "",
				creation: this.formatDate(doc.transaction_date || doc.creation),
				modified_raw: doc.modified || "",
				opportunity: doc.opportunity || "",
				company: doc.company || "",
				currency: doc.currency || "",
				contact_person: doc.contact_person || "",
				contact_email: doc.contact_email || "",
				contact_mobile: doc.contact_mobile || "",
				raw: doc,
			}));
			this.hasFetched = true;
		}).catch(() => { this.records = []; });
	}

	// ─── HELPERS ──────────────────────────────────────────
	formatDate(value) {
		if (!value) return "—";
		try {
			const d = frappe.datetime ? frappe.datetime.str_to_obj(value) : new Date(value);
			if (!d) return "—";
			return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
		} catch (e) { return "—"; }
	}

	toIsoDate(d) {
		const s = String(d || "").trim();
		if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);          // already ISO
		const m = s.match(/^(\d{2})-(\d{2})-(\d{4})$/);                    // dd-mm-yyyy
		if (m) return `${m[3]}-${m[2]}-${m[1]}`;
		return s;
	}

	toUserDateStr(d) {
		const s = String(d || "").trim();
		const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
		if (m) return `${m[3]}-${m[2]}-${m[1]}`;
		return s;
	}

	getTimespanRange(span) {
		const today = new Date(); today.setHours(0, 0, 0, 0);
		const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
		const addDays = (d, n) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
		const addMonths = (d, n) => { const r = new Date(d); r.setMonth(r.getMonth() + n); return r; };
		const startOfWeek = (d) => addDays(d, -d.getDay());
		const endOfWeek = (d) => addDays(startOfWeek(d), 6);
		const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
		const endOfMonth = (d) => new Date(d.getFullYear(), d.getMonth() + 1, 0);
		const startOfQuarter = (d) => { const q = Math.floor(d.getMonth() / 3); return new Date(d.getFullYear(), q * 3, 1); };
		const endOfQuarter = (d) => { const s = startOfQuarter(d); return new Date(s.getFullYear(), s.getMonth() + 3, 0); };
		const startOfYear = (d) => new Date(d.getFullYear(), 0, 1);
		const endOfYear = (d) => new Date(d.getFullYear(), 11, 31);
		const map = {
			"today": [today, today],
			"yesterday": [addDays(today, -1), addDays(today, -1)],
			"tomorrow": [addDays(today, 1), addDays(today, 1)],
			"this week": [startOfWeek(today), endOfWeek(today)],
			"last week": [addDays(startOfWeek(today), -7), addDays(endOfWeek(today), -7)],
			"next week": [addDays(startOfWeek(today), 7), addDays(endOfWeek(today), 7)],
			"this month": [startOfMonth(today), endOfMonth(today)],
			"last month": [startOfMonth(addMonths(today, -1)), endOfMonth(addMonths(today, -1))],
			"next month": [startOfMonth(addMonths(today, 1)), endOfMonth(addMonths(today, 1))],
			"last 6 months": [addMonths(today, -6), today],
			"this quarter": [startOfQuarter(today), endOfQuarter(today)],
			"last quarter": [startOfQuarter(addMonths(today, -3)), endOfQuarter(addMonths(today, -3))],
			"next quarter": [startOfQuarter(addMonths(today, 3)), endOfQuarter(addMonths(today, 3))],
			"this year": [startOfYear(today), endOfYear(today)],
			"last year": [startOfYear(addMonths(today, -12)), endOfYear(addMonths(today, -12))],
			"next year": [startOfYear(addMonths(today, 12)), endOfYear(addMonths(today, 12))],
		};
		const pair = map[span];
		if (pair) return { from: fmt(pair[0]), to: fmt(pair[1]) };

		const m = span.match(/^(last|next)\s+(\d+)\s+days?$/);
		if (m) {
			const dir = m[1];
			const n = parseInt(m[2], 10);
			if (dir === "last") return { from: fmt(addDays(today, -n)), to: fmt(today) };
			return { from: fmt(today), to: fmt(addDays(today, n)) };
		}

		return null;
	}

	formatCurrency(value) {
		return `₹${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
	}

	getStatusClass(status) {
		return {
			"Draft": "sq-status-draft",
			"Submitted": "sq-status-submitted",
			"Stopped": "sq-status-stopped",
			"Cancelled": "sq-status-cancelled",
			"Expired": "sq-status-expired",
		}[status] || "sq-status-draft";
	}

	escapeAttr(value) {
		return String(value || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
	}

	getSupplierAvatarText(name) {
		const raw = String(name || "").trim();
		if (!raw || raw === "-") return "NA";
		const parts = raw.split(/\s+/).map((p) => p.replace(/[^A-Za-z0-9]/g, "")).filter(Boolean);
		if (!parts.length) return "NA";
		if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
		return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
	}

	// ─── LIST LOADING PLACEHOLDER ─────────────────────────
	renderListLoading() {
		this.page.set_title("Supplier Quotations");
		document.title = "Supplier Quotations";
		$("#support-page-content").removeClass("sq-content-scroll").addClass("sq-content-fixed");
		this.$content.html(`<div class="sq-list-view"><div class="card sq-list-card"><div class="sq-loading">Loading supplier quotations...</div></div></div>`);
	}

	// ─── LIST VIEW ────────────────────────────────────────
	renderListView() {
		this.page.set_title("Supplier Quotations");
		document.title = "Supplier Quotations";
		$("#support-page-content").removeClass("sq-content-scroll").addClass("sq-content-fixed");
		const spc = document.getElementById("support-page-content");
		if (spc) {
			spc.style.height = "";
			spc.style.minHeight = "";
			spc.style.alignSelf = "";
		}

		const supplierOptions = Array.from(new Set(this.records.map((r) => String(r.party || "").trim()).filter((n) => n && n !== "-"))).sort();
		const ownerOptions = this.ownerOptions.length
			? this.ownerOptions
			: Array.from(new Set(this.records.map((r) => String(r.owner || "").trim()).filter(Boolean))).sort().map((o) => ({ value: o, label: o }));
		const rows = this.getFilteredRows();
		const visibleRows = rows.slice(0, this.pageSize);
		const appliedCount = (this.saved_filters || []).length;
		const amountSortIcon = this.amountSortDir === "asc" ? "ti-sort-ascending" : this.amountSortDir === "desc" ? "ti-sort-descending" : "ti-arrows-sort";
		const statusOptions = ["", ...Array.from(new Set(this.records.map((r) => r.status).filter(Boolean)))];

		const tableRows = visibleRows.map((row) => {
			const safeParty = this.escapeAttr(row.party || "-");
			const safeOwner = this.escapeAttr(row.owner || "-");
			const safeSubject = this.escapeAttr(row.subject || "-");
			return `
			<tr class="sq-list-row" data-name="${row.id}">
				<td class="sq-cell-id-subject">
					<div class="sq-cell-subject" title="${safeSubject}" style="cursor:pointer;">${safeSubject}</div>
					<div class="sq-cell-id" title="${safeSubject}">${safeSubject}</div>
				</td>
				<td><span class="sq-customer-text" title="${safeParty}">${safeParty}</span></td>
				<td><span class="sq-status ${this.getStatusClass(row.status)}">${this.escapeAttr(row.status)}</span></td>
				<td class="sq-cell-amt">${this.formatCurrency(row.amount)}</td>
				<td class="sq-cell-owner" title="${safeOwner}">${safeOwner}</td>
				<td class="sq-cell-dates">
					<div class="sq-date-txn"   title="Transaction Date">${row.creation}</div>
					<div class="sq-date-valid" title="Valid Till">${row.valid_till}</div>
				</td>
			</tr>`;
		}).join("");

		this.$content.html(`
		<div class="sq-list-view">
			<div class="card sq-list-card">
				<div class="sq-list-toolbar">
					${this.renderMultiFilter("supplier", supplierOptions.map((c) => ({ value: c, label: c })), this.selectedSuppliers, "Supplier")}
					${this.renderMultiFilter("owner", ownerOptions, this.selectedOwners, "Owner")}
					<select id="sqStatusFilter" class="sq-input sq-select">
						${statusOptions.map((s) => `<option value="${s}" ${this.statusFilter === s ? "selected" : ""}>${s || "Status"}</option>`).join("")}
					</select>
					<div class="sq-list-toolbar-right">
						<div class="sq-filter-wrap">
							<button id="sqOpenFilters" class="btn sq-filter-trigger" type="button" style="white-space:nowrap;padding:0;overflow:hidden;">
								<span class="sq-filter-btn-label" style="display:inline-flex;align-items:center;gap:6px;padding:7px 12px;"><i class="ti ti-filter"></i> Filters${appliedCount ? ` (${appliedCount})` : ""}</span>
								<span class="sq-filter-btn-close" style="display:none;align-items:center;justify-content:center;min-width:28px;padding:7px 10px;border-left:1px solid rgba(15,23,42,0.12);cursor:pointer;">×</span>
							</button>
							<button id="sqClearFilters" class="btn" type="button" title="Clear Filters"><i class="ti ti-filter-off"></i></button>
						</div>
						<button id="sqNewDoc" class="btn btn-primary" type="button"><i class="ti ti-plus"></i> New Supplier Quotation</button>
					</div>
				</div>

				<div class="table-wrap sq-list-table-wrap">
					<table class="sq-list-table">
						<colgroup>
							<col class="col-id-subject">
							<col class="col-customer">
							<col class="col-status">
							<col class="col-amount">
							<col class="col-owner">
							<col class="col-dates">
						</colgroup>
						<thead>
							<tr>
								<th>Supplier Quotation</th>
								<th>Supplier</th>
								<th>Status</th>
								<th id="sqSortAmount" class="sq-sortable ${this.amountSortDir ? "sq-sort-active" : ""}">
									Grand Total <i class="ti ${amountSortIcon}"></i>
								</th>
								<th>Owner</th>
								<th>Date / Valid Till</th>
							</tr>
						</thead>
						<tbody>
							${tableRows || '<tr><td colspan="6" class="sq-empty">No records found</td></tr>'}
						</tbody>
					</table>
				</div>

				<div class="sq-list-footer">
					<div class="page-size-btns">
						${[20, 100, 500, 2500].map((s) => `<button class="ps-btn ${this.pageSize === s ? "active" : ""}" data-size="${s}" type="button">${s}</button>`).join("")}
					</div>
					<div class="record-count">${visibleRows.length} of ${rows.length}</div>
					<button id="sqLoadMore" class="load-more-btn" type="button" ${visibleRows.length >= rows.length ? "disabled" : ""}>Load More</button>
				</div>
			</div>
		</div>`);

		this.bindListActions();
	}

	renderMultiFilter(key, options, selectedValues, placeholder) {
		const selectedSet = new Set(selectedValues || []);
		const selectedCount = selectedSet.size;
		const triggerText = selectedCount ? `${placeholder} (${selectedCount})` : placeholder;
		const sortedOptions = [...(options || [])].sort((a, b) => {
			const aS = selectedSet.has(String(a?.value || "").trim()) ? 0 : 1;
			const bS = selectedSet.has(String(b?.value || "").trim()) ? 0 : 1;
			if (aS !== bS) return aS - bS;
			return String(a?.label || "").localeCompare(String(b?.label || ""));
		});

		return `
		<div class="sq-multi-wrap">
			<div class="sq-multi" data-filter="${key}">
				<button type="button" class="sq-multi-trigger" data-filter-trigger="${key}">
					<span>${this.escapeAttr(triggerText)}</span><i class="ti ti-chevron-down"></i>
				</button>
				<div class="sq-multi-menu" data-filter-menu="${key}">
					<div class="sq-multi-search-wrap">
						<input type="text" class="sq-multi-search" data-filter-search="${key}" placeholder="Search ${placeholder.toLowerCase()}..."/>
					</div>
					<div class="sq-multi-options">
						${sortedOptions.map((opt) => {
			const value = String(opt.value || "").trim();
			const label = String(opt.label || value).trim();
			if (!value) return "";
			return `
							<label class="sq-multi-option" data-filter-option="${key}" data-label="${this.escapeAttr(label.toLowerCase())}">
								<input type="checkbox" class="sq-multi-checkbox" data-filter-check="${key}" value="${this.escapeAttr(value)}" ${selectedSet.has(value) ? "checked" : ""}>
								<span>${this.escapeAttr(label)}</span>
							</label>`;
		}).join("")}
					</div>
				</div>
			</div>
		</div>`;
	}

	// ─── FILTER POPOVER ───────────────────────────────────
	closeStandardFilterPopover(button) {
		const candidates = [];
		if (button) candidates.push($(button));
		if (this.activeFilterPopoverButton?.length) candidates.push(this.activeFilterPopoverButton);
		candidates.push(this.$content ? this.$content.find("#sqOpenFilters") : $("#sqOpenFilters"));
		candidates.forEach(($btn) => {
			if (!$btn?.length) return;
			try {
				const pop = $btn.data("bs.popover");
				if (pop && pop.tip) $(pop.tip).off();
				$btn.popover("dispose");
			} catch (e) { }
			$btn.find(".sq-filter-btn-close").css("display", "none");
		});
		$("body > .popover.filter-popover, body > .popover.show").off().remove();
		this.activeFilterPopoverButton = null;
		$(document).off("mousedown.sqStandardFilter");
	}

	openStandardFilterPopover(button) {
		const me = this;
		const DOCTYPE = this.filterDoctype || "Supplier Quotation";
		const $btn = $(button);

		if (this.activeFilterPopoverButton?.length && this.activeFilterPopoverButton[0] !== $btn[0]) {
			this.closeStandardFilterPopover(this.activeFilterPopoverButton);
		}

		const setFilterButtonState = (isOpen) => $btn.find(".sq-filter-btn-close").css("display", isOpen ? "inline-flex" : "none");
		const safeClose = () => { me.closeStandardFilterPopover($btn); setFilterButtonState(false); };

		const isAlreadyOpen = $btn.find(".sq-filter-btn-close").css("display") !== "none";
		if (isAlreadyOpen) { safeClose(); return; }

		frappe.model.with_doctype(DOCTYPE, () => {
			if (!$btn.length || !document.body.contains($btn[0])) return;
			try { $btn.popover("dispose"); } catch (e) { }

			const popover_content = $('<div class="filter-area">');
			const FG = new frappe.ui.FilterGroup({ parent: popover_content, doctype: DOCTYPE, on_change: function () { } });
			FG.update_filter_button = function () { };
			setTimeout(() => {
				if ((me.saved_filters || []).length) {
					const filtersForPopover = me.saved_filters.map((f) => {
						const norm = me.normalizeStandardFilter(f);
						if (norm.op === "between" && Array.isArray(norm.value)) {
							const isDate = ["transaction_date", "valid_till", "creation", "modified"].includes(norm.field)
								|| norm.value.some((d) => /^\d{4}-\d{2}-\d{2}/.test(String(d || "")));
							if (isDate) {
								return [norm.doctype || DOCTYPE, norm.field, norm.op, norm.value.map((d) => me.toIsoDate(d)), false];
							}
						}
						return f;
					});
					FG.add_filters(filtersForPopover);
				} else {
					FG.add_filter(DOCTYPE, "name", "=", "", false);
				}
			}, 0);

			const footer = $(`
			<div class="filter-action-buttons sq-std-filter-footer mt-1 d-flex justify-content-between align-items-center">
				<button type="button" class="text-muted add-filter btn btn-xs sq-std-btn sq-std-btn-add">+ Add a Filter</button>
				<div class="filter-action-right">
					<button type="button" class="btn btn-secondary btn-xs clear-filters mr-2 sq-std-btn sq-std-btn-clear">Clear</button>
					<button type="button" class="btn btn-primary btn-xs apply-filters sq-std-btn sq-std-btn-apply">Apply</button>
				</div>
			</div>`);

			popover_content.find(".filter-action-buttons").remove();
			popover_content.append(footer);
			footer.css({ marginTop: "2px", paddingTop: "3px", borderTop: "none", gap: "4px" });
			footer.find(".filter-action-right").css({ display: "inline-flex", alignItems: "center", gap: "8px" });
			footer.find(".sq-std-btn").css({ height: "26px", padding: "0 9px", borderRadius: "8px", fontSize: "11px", fontWeight: "600", boxShadow: "none" });
			footer.find(".sq-std-btn-add").css({ background: "#f8fafc", color: "#334155", border: "1px solid rgba(15,23,42,0.14)" });
			footer.find(".sq-std-btn-clear").css({ background: "#fff", color: "#0f172a", border: "1px solid rgba(15,23,42,0.2)", marginRight: "0" });
			footer.find(".sq-std-btn-apply").css({ background: "#2f6fe5", color: "#fff", border: "1px solid #2f6fe5" });

			footer.find(".add-filter").on("click", () => FG.add_filter(DOCTYPE, "name", "=", "", false));
			footer.find(".clear-filters").on("click", () => {
				FG.clear_filters();
				me.saved_filters = [];
				me.resolved_filters = [];
				me.childFilterParents = null;
				me.pageSize = 20;
				safeClose();
				me._writeOppToUrl("");
				me.renderListView();
			});
			footer.find(".apply-filters").on("click", () => {
				const rawFilters = FG.get_filters() || [];
				const normalizedBetweens = rawFilters.map((f) => {
					if (Array.isArray(f) && f.length >= 4 && String(f[2] || "").toLowerCase() === "between" && Array.isArray(f[3])) {
						const field = String(f[1] || "");
						const isDate = ["transaction_date", "valid_till", "creation", "modified"].includes(field)
							|| f[3].some((d) => /^\d{2}-\d{2}-\d{4}|\d{4}-\d{2}-\d{2}/.test(String(d || "")));
						if (isDate) {
							return [f[0], f[1], f[2], f[3].map((d) => me.toIsoDate(d)), f[4]];
						}
					}
					return f;
				});
				me.pageSize = 20;
				safeClose();
				// Keep saved_filters as the user-defined filters so the popover opens with exact operators and values
				me.saved_filters = normalizedBetweens;
				me.resolveFiscalYearFilters(normalizedBetweens).then((resolved) => {
					me.resolved_filters = resolved;
					return me.resolveChildTableFilters(me.resolved_filters);
				}).then(() => me.renderListView());
			});

			try {
				$btn.popover({
					html: true,
					placement: "bottom",
					content: popover_content[0],
					trigger: "manual",
					animation: false,
					container: document.body,
					template: '<div class="popover filter-popover" role="tooltip"><div class="arrow"></div><h3 class="popover-header"></h3><div class="popover-body"></div></div>',
					popperConfig: {
						modifiers: [
							{ name: 'offset', options: { offset: [0, 4] } },
							{ name: 'arrow', options: { element: '.arrow', padding: 6 } },
							{ name: 'preventOverflow', options: { padding: 10, altBoundary: true, tether: false } }
						]
					}
				});
				if (!document.body.contains($btn[0])) { safeClose(); return; }
				$btn.popover("show");
				this.activeFilterPopoverButton = $btn;
				setFilterButtonState(true);
				const tipInstance = $btn.data("bs.popover");
				const tipElement = tipInstance?.getTipElement?.() || $("body > .popover.filter-popover").last()[0] || null;
				if (tipElement) {
					$(tipElement).addClass("filter-popover");
					$(tipElement).find(".popover-body").css({ padding: "6px 8px", overflow: "visible" });
					$(tipElement).find(".filter-area").css({ lineHeight: "1.15", width: "100%" });
					$(tipElement).find(".filter-group .form-control, .filter-group input, .filter-group select").css({ height: "26px", minHeight: "26px", paddingTop: "2px", paddingBottom: "2px", fontSize: "11px" });
					$(tipElement).find(".filter-group .filter-row, .filter-group .filter-field").css({ marginBottom: "2px" });
					$(tipElement).find(".filter-group .text-muted, .filter-group small").css({ display: "none" });
					$(tipElement).find("hr, .filter-group hr").css({ display: "none" });
				}
			} catch (err) { console.error("Filter popover error", err); safeClose(); return; }

			$(document).off("mousedown.sqStandardFilter").on("mousedown.sqStandardFilter", (e) => {
				// Also exclude .popover and all its children (inputs inside the filter popover), calendar datepickers, and select/autocomplete dropdown menus
				if (!$(e.target).closest(".popover, .filter-popover, #sqOpenFilters, .flatpickr-calendar, .ui-datepicker, .datepicker, .bootstrap-datetimepicker-widget, .pika-single, .daterangepicker, .awesomplete, .dropdown-menu").length) safeClose();
			});
		});
	}

	// ─── FILTER LOGIC ─────────────────────────────────────
	applyUrlFilters() {
		const urlParams = new URLSearchParams(window.location.search);
		const filters_encoded = urlParams.get("filters") || "";
		if (filters_encoded) {
			try {
				const parsed = JSON.parse(filters_encoded);
				this.saved_filters = Array.isArray(parsed) ? parsed : [];
			} catch (e) {
				try {
					const decoded = decodeURIComponent(filters_encoded);
					const parsed = JSON.parse(decoded);
					this.saved_filters = Array.isArray(parsed) ? parsed : [];
				} catch (err) {
					console.warn("Failed to parse adv filters:", err);
				}
			}
			if (this.saved_filters.length) {
				this.resolveFiscalYearFilters(this.saved_filters)
					.then((resolved) => {
						this.resolved_filters = resolved;
						return this.resolveChildTableFilters(this.resolved_filters);
					})
					.then(() => {
						this.renderListView();
					});
			}
		}
	}

	getFilteredRows() {
		const sc = new Set(this.selectedSuppliers), so = new Set(this.selectedOwners);
		const activeFilters = (this.resolved_filters && this.resolved_filters.length)
			? this.resolved_filters
			: (this.saved_filters || []);
		const filtered = this.records.filter((row) => {
			if (this.childFilterParents && !this.childFilterParents.has(row.id)) return false;
			if (this.statusFilter && row.status !== this.statusFilter) return false;
			if (sc.size && !sc.has(String(row.party || "")) && !sc.has(String(row.supplier || ""))) return false;
			if (so.size && !so.has(String(row.owner || ""))) return false;
			if (activeFilters.length && !activeFilters.every((f) => this.matchStandardFilter(row, f))) return false;
			return true;
		});
		if (!this.amountSortDir) return filtered;
		return filtered.sort((a, b) => { const d = Number(a.amount) - Number(b.amount); return this.amountSortDir === "asc" ? d : -d; });
	}

	getFilterFieldValue(row, field) {
		if (field === "name" || field === "id") return row.id;
		if (field === "supplier_name" || field === "supplier" || field === "party_name") return row.party;
		if (field === "status") return row.status;
		if (field === "owner") return row.owner;
		if (field === "grand_total" || field === "amount" || field === "total" || field === "net_total") return row.amount;
		if (field === "transaction_date") return row.transaction_date_raw || row.transaction_date || "";
		if (field === "valid_till") return row.valid_till_raw || "";
		if (field === "creation") return row.creation_raw || "";
		if (field === "modified") return row.modified_raw || "";
		if (field === "company") return row.company || "";
		if (field === "currency") return row.currency || "";
		if (field === "contact_person") return row.contact_person || "";
		if (field === "contact_email") return row.contact_email || "";
		if (field === "contact_mobile") return row.contact_mobile || "";
		if (field === "opportunity") return row.opportunity || "";
		if (row[field] !== undefined && row[field] !== null) return row[field];
		if (row.raw && row.raw[field] !== undefined && row.raw[field] !== null) return row.raw[field];
		return "";
	}

	normalizeStandardFilter(rawFilter) {
		if (Array.isArray(rawFilter)) {
			if (rawFilter.length >= 4) return { doctype: String(rawFilter[0] || this.filterDoctype), field: String(rawFilter[1] || "").trim(), op: String(rawFilter[2] || "=").trim().toLowerCase(), value: rawFilter[3] };
			if (rawFilter.length >= 3) return { doctype: this.filterDoctype, field: String(rawFilter[0] || "").trim(), op: String(rawFilter[1] || "=").trim().toLowerCase(), value: rawFilter[2] };
		}
		if (rawFilter && typeof rawFilter === "object") return { doctype: rawFilter.doctype || this.filterDoctype, field: String(rawFilter.fieldname || rawFilter.field || "").trim(), op: String(rawFilter.operator || rawFilter.op || "=").trim().toLowerCase(), value: rawFilter.value };
		return { doctype: this.filterDoctype, field: "", op: "=", value: "" };
	}

	resolveFiscalYearFilters(filters) {
		const me = this;
		const fyFilters = (filters || []).filter((f) => {
			const norm = me.normalizeStandardFilter(f);
			return norm.op === "fiscal year";
		});
		if (!fyFilters.length) return Promise.resolve(filters);

		const lookups = fyFilters.map((f) => {
			const norm = me.normalizeStandardFilter(f);
			const fyName = String(norm.value || "").trim();
			return new Promise((resolve) => {
				if (!fyName) { resolve(null); return; }
				if (me.fiscalYearMap && me.fiscalYearMap[fyName]) {
					const fy = me.fiscalYearMap[fyName];
					resolve({
						original: f,
						replacement: [norm.doctype, norm.field, "between", [fy.year_start_date, fy.year_end_date], false],
					});
					return;
				}
				frappe.call({
					method: "frappe.client.get_list",
					args: {
						doctype: "Fiscal Year",
						fields: ["name", "year_start_date", "year_end_date"],
						filters: [["Fiscal Year", "name", "=", fyName]],
						limit_page_length: 1,
					},
					callback: (r) => {
						const fy = (r.message || [])[0];
						if (!fy) { resolve(null); return; }
						me.fiscalYearMap = me.fiscalYearMap || {};
						me.fiscalYearMap[fyName] = fy;
						resolve({
							original: f,
							replacement: [norm.doctype, norm.field, "between", [fy.year_start_date, fy.year_end_date], false],
						});
					},
					error: () => resolve(null),
				});
			});
		});

		return Promise.all(lookups).then((resolved) => {
			return filters.map((f) => {
				const hit = resolved.find((r) => r && r.original === f);
				return hit ? hit.replacement : f;
			});
		});
	}

	resolveChildTableFilters(filters) {
		const me = this;
		const getRawParts = (rawFilter) => {
			if (Array.isArray(rawFilter) && rawFilter.length >= 4) return { doctype: rawFilter[0], field: rawFilter[1], op: rawFilter[2], value: rawFilter[3] };
			if (rawFilter && typeof rawFilter === "object") return { doctype: rawFilter.doctype || me.filterDoctype, field: rawFilter.fieldname || rawFilter.field, op: rawFilter.operator || rawFilter.op || "=", value: rawFilter.value };
			return { doctype: me.filterDoctype, field: "", op: "=", value: "" };
		};
		const childParts = (filters || []).map(getRawParts).filter(p => p.doctype && p.doctype !== me.filterDoctype && p.field);
		if (!childParts.length) { me.childFilterParents = null; return Promise.resolve(); }

		const fetches = childParts.map(p => new Promise((resolve) => {
			frappe.call({
				method: "frappe.client.get_list",
				args: {
					doctype: me.filterDoctype,
					fields: ["name"],
					filters: [[p.doctype, p.field, p.op, p.value]],
					limit_page_length: 0,
				},
				callback: (r) => resolve(new Set(((r && r.message) || []).map(row => row.name))),
				error: () => resolve(new Set()),
			});
		}));

		return Promise.all(fetches).then((sets) => {
			let result = sets[0] || new Set();
			for (let i = 1; i < sets.length; i++) result = new Set([...result].filter(x => sets[i].has(x)));
			me.childFilterParents = result;
		});
	}

	matchStandardFilter(row, rawFilter) {
		const { doctype, field, op, value } = this.normalizeStandardFilter(rawFilter);
		if (doctype && doctype !== this.filterDoctype) return true;   // resolved separately via childFilterParents
		if (!field) return true;
		const left = this.getFilterFieldValue(row, field);
		const isAmt = ["amount", "grand_total", "net_total", "total"].includes(field);
		const lt = String(left || "").toLowerCase().trim();
		const normArr = (v) => Array.isArray(v) ? v.map((i) => String(i || "").trim()).filter(Boolean) : String(v || "").split(",").map((i) => i.trim()).filter(Boolean);

		const isDateField = ["transaction_date", "valid_till", "creation", "modified"].includes(field)
			|| /^\d{4}-\d{2}-\d{2}/.test(String(left))
			|| (/^\d{2}-\d{2}-\d{4}/.test(String(value)) && !isAmt);

		// Existence operators
		if (op === "set") return left !== null && left !== undefined && String(left).trim() !== "" && String(left).trim() !== "—" && String(left).trim() !== "-";
		if (op === "not set") return !left || String(left).trim() === "" || String(left).trim() === "—" || String(left).trim() === "-";
		if (op === "is") {
			const isSet = String(value || "").trim().toLowerCase() === "set";
			const hasVal = left !== null && left !== undefined && String(left).trim() !== "" && String(left).trim() !== "—" && String(left).trim() !== "-";
			return isSet ? hasVal : !hasVal;
		}

		// Array inclusion operators
		if (op === "in" || op === "not in") {
			const values = normArr(value).map((i) => i.toLowerCase());
			let match = values.includes(lt);
			if (field === "supplier" || field === "supplier_name") {
				const suppId = String(row.supplier || "").toLowerCase().trim();
				const suppName = String(row.party || row.supplier_name || "").toLowerCase().trim();
				match = values.includes(suppId) || values.includes(suppName);
			}
			return op === "in" ? match : !match;
		}

		// Fiscal Year operator
		if (op === "fiscal year") {
			const fy = this.fiscalYearMap && this.fiscalYearMap[String(value || "").trim()];
			if (!fy) return true;
			const leftDate = this.toIsoDate(String(left || "").slice(0, 10));
			const fromDate = this.toIsoDate(fy.year_start_date);
			const toDate = this.toIsoDate(fy.year_end_date);
			if (!leftDate) return false;
			if (fromDate && leftDate < fromDate) return false;
			if (toDate && leftDate > toDate) return false;
			return true;
		}

		// Timespan operator
		if (op === "timespan") {
			const range = this.getTimespanRange(String(value || "").trim().toLowerCase());
			if (!range) return true;
			const leftDate = this.toIsoDate(String(left || "").slice(0, 10));
			const fromDate = this.toIsoDate(String(range.from || "").slice(0, 10));
			const toDate = this.toIsoDate(String(range.to || "").slice(0, 10));
			if (!leftDate) return false;
			if (fromDate && leftDate < fromDate) return false;
			if (toDate && leftDate > toDate) return false;
			return true;
		}

		// Between operator (both numeric and date)
		if (op === "between") {
			const parts = Array.isArray(value) ? value : String(value || "").split(",");
			const p0 = String(parts[0] || "").trim();
			const p1 = String(parts[1] || "").trim();

			if (!isDateField && (isAmt || (!isNaN(Number(p0)) && !isNaN(Number(p1)) && p0 !== "" && p1 !== ""))) {
				const lhs = Number(left || 0);
				const min = Number(p0);
				const max = Number(p1);
				if (Number.isFinite(min) && lhs < min) return false;
				if (Number.isFinite(max) && lhs > max) return false;
				return true;
			}

			const leftDate = this.toIsoDate(String(left || "").slice(0, 10));
			const fromDate = this.toIsoDate(p0.slice(0, 10));
			const toDate = this.toIsoDate(p1.slice(0, 10));
			if (!leftDate) return false;
			if (fromDate && leftDate < fromDate) return false;
			if (toDate && leftDate > toDate) return false;
			return true;
		}

		// Numeric comparisons
		if (!isDateField && (isAmt || (Number.isFinite(Number(left)) && Number.isFinite(Number(value)) && String(value).trim() !== ""))) {
			if ([">", ">=", "<", "<=", "=", "!="].includes(op)) {
				const lhs = Number(left || 0), rhs = Number(value);
				if (Number.isFinite(rhs)) {
					if (op === ">") return lhs > rhs;
					if (op === ">=") return lhs >= rhs;
					if (op === "<") return lhs < rhs;
					if (op === "<=") return lhs <= rhs;
					if (op === "=") return lhs === rhs;
					if (op === "!=") return lhs !== rhs;
				}
			}
		}

		// Date comparisons
		if (isDateField && [">", ">=", "<", "<=", "=", "!="].includes(op)) {
			const lDate = this.toIsoDate(String(left || "").slice(0, 10));
			const rDate = this.toIsoDate(String(value || "").trim().slice(0, 10));
			if (!lDate) return false;
			if (op === "=") return lDate === rDate;
			if (op === "!=") return lDate !== rDate;
			if (op === ">") return lDate > rDate;
			if (op === ">=") return lDate >= rDate;
			if (op === "<") return lDate < rDate;
			if (op === "<=") return lDate <= rDate;
		}

		// String / Link comparisons
		const rt = String(value || "").toLowerCase().trim();
		if (field === "supplier" || field === "supplier_name") {
			const sId = String(row.supplier || "").toLowerCase().trim();
			const sName = String(row.party || row.supplier_name || "").toLowerCase().trim();
			if (op === "=") return sId === rt || sName === rt;
			if (op === "!=") return sId !== rt && sName !== rt;
			if (op === "like") {
				const p = rt.replace(/%/g, "").trim();
				return !p || sId.includes(p) || sName.includes(p);
			}
			if (op === "not like") {
				const p = rt.replace(/%/g, "").trim();
				return !p || (!sId.includes(p) && !sName.includes(p));
			}
		}

		if (op === "=") return lt === rt;
		if (op === "!=") return lt !== rt;
		if (op === "like") { const p = rt.replace(/%/g, "").trim(); return !p || lt.includes(p); }
		if (op === "not like") { const p = rt.replace(/%/g, "").trim(); return !p || !lt.includes(p); }
		if (op === ">") return lt > rt;
		if (op === ">=") return lt >= rt;
		if (op === "<") return lt < rt;
		if (op === "<=") return lt <= rt;
		return true;
	}

	// ─── LIST BINDINGS ────────────────────────────────────
	bindListActions() {
		this.$content
			.off("click.sq", "[data-filter-trigger]")
			.on("click.sq", "[data-filter-trigger]", (e) => {
				e.preventDefault(); e.stopPropagation();
				const key = String($(e.currentTarget).data("filterTrigger") || "");
				const $menu = this.$content.find(`[data-filter-menu='${key}']`);
				const open = !$menu.hasClass("open");
				this.$content.find("[data-filter-menu]").removeClass("open");
				this.closeStandardFilterPopover(this.$content.find("#sqOpenFilters"));
				if (open) $menu.addClass("open");
			});

		this.$content
			.off("change.sq", ".sq-multi-checkbox")
			.on("change.sq", ".sq-multi-checkbox", (e) => {
				const key = String($(e.currentTarget).data("filterCheck") || "");
				const values = this.$content.find(`.sq-multi-checkbox[data-filter-check='${key}']:checked`).map((_, el) => String(el.value || "").trim()).get().filter(Boolean);
				if (key === "supplier") this.selectedSuppliers = values;
				if (key === "owner") this.selectedOwners = values;
				this.pageSize = 20; this.renderListView();
			});

		this.$content
			.off("input.sq", ".sq-multi-search")
			.on("input.sq", ".sq-multi-search", (e) => {
				const key = String($(e.currentTarget).data("filterSearch") || "");
				const query = String($(e.currentTarget).val() || "").trim().toLowerCase();
				this.$content.find(`[data-filter-option='${key}']`).each((_, item) => $(item).toggle(!query || String($(item).data("label") || "").toLowerCase().includes(query)));
			});

		this.$content
			.off("click.sq", "#sqOpenFilters .sq-filter-btn-close")
			.on("click.sq", "#sqOpenFilters .sq-filter-btn-close", (e) => { e.preventDefault(); e.stopPropagation(); this.closeStandardFilterPopover(this.$content.find("#sqOpenFilters")); });

		this.$content
			.off("click.sq", "#sqOpenFilters")
			.on("click.sq", "#sqOpenFilters", (e) => {
				e.preventDefault(); e.stopPropagation();
				if ($(e.target).closest(".sq-filter-btn-close").length) { this.closeStandardFilterPopover(e.currentTarget); return; }
				this.$content.find("[data-filter-menu]").removeClass("open");
				this.openStandardFilterPopover(e.currentTarget);
			});

		this.$content
			.off("change.sq", "#sqStatusFilter")
			.on("change.sq", "#sqStatusFilter", (e) => { this.statusFilter = String($(e.currentTarget).val() || "").trim(); this.renderListView(); });

		this.$content
			.off("click.sq", "#sqClearFilters")
			.on("click.sq", "#sqClearFilters", () => {
				this.selectedSuppliers = [];
				this.selectedOwners = [];
				this.statusFilter = "";
				this.saved_filters = [];
				this.resolved_filters = [];
				this.childFilterParents = null;
				this._writeOppToUrl("");
				this.pageSize = 20;
				this.renderListView();
			});

		this.$content
			.off("click.sq", "#sqSortAmount")
			.on("click.sq", "#sqSortAmount", (e) => { e.preventDefault(); this.amountSortDir = !this.amountSortDir ? "asc" : this.amountSortDir === "asc" ? "desc" : ""; this.renderListView(); });

		this.$content
			.off("click.sq", ".ps-btn")
			.on("click.sq", ".ps-btn", (e) => { const s = Number($(e.currentTarget).data("size") || 20); if (!Number.isFinite(s) || s <= 0) return; this.pageSize = s; this.renderListView(); });

		this.$content
			.off("click.sq", "#sqLoadMore")
			.on("click.sq", "#sqLoadMore", () => { this.pageSize += this.pageStep; this.renderListView(); });

		this.$content
			.off("click.sq", "#sqNewDoc")
			.on("click.sq", "#sqNewDoc", () => frappe.set_route("supplier-quote-list", "new"));

		this.$content
			.off("click.sq", ".sq-list-row")
			.on("click.sq", ".sq-list-row", (e) => {
				const name = String($(e.currentTarget).data("name") || "");
				const selected = this.records.find((r) => r.id === name);
				if (!selected) return;
				this.closeStandardFilterPopover();
				this.selectedRecord = selected;
				frappe.set_route("supplier-quote-list", name);
			});

		$(document).off("click.sqListFilters").on("click.sqListFilters", (e) => {
			if (!$(e.target).closest(".sq-multi").length) this.$content.find("[data-filter-menu]").removeClass("open");
		});
	}

	// ─── DATA FETCH (detail) ──────────────────────────────
	fetchDetailRecord(recordId) {
		return new Promise((resolve) => {
			frappe.call({
				method: "frappe.client.get",
				args: { doctype: "Supplier Quotation", name: recordId },
				callback: (r) => { this.detailRecord = (r && r.message) || null; resolve(this.detailRecord); },
				error: () => { this.detailRecord = null; resolve(null); },
			});
		});
	}

	fetchDetailActivities(recordId) {
		const me = this;
		return new Promise((resolve) => {
			Promise.all([
				// Notes — CRM Note rows on Supplier Quotation.notes (added_by / added_on)
				// Notes — read directly off the already-loaded Supplier Quotation doc
				// (avoids querying CRM Note as a standalone doctype, which needs its own
				// list-view permission most roles don't have on a child table)
				new Promise(res => {
					const noteRows = Array.isArray(me.detailRecord?.notes) ? me.detailRecord.notes : [];
					const sorted = [...noteRows].sort((a, b) => String(b.added_on || "").localeCompare(String(a.added_on || "")));
					res(sorted.map(c => {
						let when = "—";
						if (c.added_on) {
							try {
								when = frappe.datetime.str_to_obj(c.added_on).toLocaleString("en-IN", {
									day: "2-digit", month: "short", year: "numeric",
									hour: "2-digit", minute: "2-digit"
								});
							} catch (e) { when = String(c.added_on).slice(0, 16); }
						}
						return {
							id: c.name,
							title: me._htmlToText(c.note || ""),
							rawNote: c.note || "",
							type: "Note", tab: "notes",
							owner: c.added_by || "",
							created: when,
							status: "completed", meta: ""
						};
					}));
				}),

				// Comments — Comment doctype, type "Comment" only
				new Promise(res => frappe.call({
					method: "frappe.client.get_list",
					args: {
						doctype: "Comment",
						fields: ["name", "content", "comment_type", "owner", "creation"],
						filters: [
							["Comment", "reference_doctype", "=", "Supplier Quotation"],
							["Comment", "reference_name", "=", recordId],
							["Comment", "comment_type", "=", "Comment"],
						],
						limit_page_length: 100,
						order_by: "creation desc",
					},
					callback: r => res((r.message || []).map(c => ({
						id: c.name,
						title: me._htmlToText(c.content || ""),
						type: "Comment", tab: "comments",
						owner: c.owner || "",
						created: me.formatActivityTime(c.creation),
						status: "completed", meta: "",
					}))),
					error: () => res([]),
				})),

				// Call List
				new Promise(res => frappe.call({
					method: "frappe.client.get_list",
					args: {
						doctype: "Call List",
						fields: ["name", "owner", "creation"],
						filters: [
							["Call List", "reference", "=", "Supplier Quotation"],
							["Call List", "reference_to", "=", recordId],
						],
						limit_page_length: 100,
						order_by: "creation desc",
					},
					callback: r => {
						const rows = r.message || [];
						if (!rows.length) { res([]); return; }
						Promise.all(rows.map(row =>
							new Promise(resDoc => frappe.call({
								method: "frappe.client.get",
								args: { doctype: "Call List", name: row.name },
								callback: rd => resDoc(rd.message || row),
								error: () => resDoc(row),
							}))
						)).then(async docs => {
							const names = await me._contactNames(docs);
							res(docs.map(c => ({
								id: c.name,
								title: c.subject || c.name,
								type: "Call", tab: "calls",
								owner: c.owner || "",
								created: me.formatActivityTime(c.creation),
								status: (c.status === "Scheduled" ? "scheduled" : "completed"),
								meta: [
									c.start_date ? `${c.start_date}${c.start_timing ? " " + c.start_timing : ""}` : "",
									c.contact ? (names[c.contact] || c.contact) : "",
								].filter(Boolean).join(" · "),
							})));
						});
					},
					error: () => res([]),
				})),

				// Appointment
				new Promise(res => frappe.call({
					method: "frappe.client.get_list",
					args: {
						doctype: "Appointment",
						fields: ["name", "owner", "creation"],
						filters: [
							["Appointment", "reference", "=", "Supplier Quotation"],
							["Appointment", "reference_to", "=", recordId],
						],
						limit_page_length: 100,
						order_by: "creation desc",
					},
					callback: r => {
						const rows = r.message || [];
						if (!rows.length) { res([]); return; }
						Promise.all(rows.map(row =>
							new Promise(resDoc => frappe.call({
								method: "frappe.client.get",
								args: { doctype: "Appointment", name: row.name },
								callback: rd => resDoc(rd.message || row),
								error: () => resDoc(row),
							}))
						)).then(docs => {
							res(docs.map(c => ({
								id: c.name,
								title: c.subject || c.name,
								type: "Appointment", tab: "appointments",
								owner: c.owner || "",
								created: me.formatActivityTime(c.scheduled_time || c.creation),
								status: c.status === "Closed" ? "completed" : "scheduled",
								meta: c.scheduled_time
									? new Date(c.scheduled_time).toLocaleString("en-IN", {
										day: "2-digit", month: "short",
										hour: "2-digit", minute: "2-digit"
									}) : ""
							})));
						});
					},
					error: () => res([]),
				})),

				// Task
				new Promise(res => frappe.call({
					method: "frappe.client.get_list",
					args: {
						doctype: "Task",
						fields: ["name", "owner", "creation"],
						filters: [
							["Task", "reference", "=", "Supplier Quotation"],
							["Task", "reference_to", "=", recordId],
						],
						limit_page_length: 100,
						order_by: "creation desc",
					},
					callback: r => {
						const rows = r.message || [];
						if (!rows.length) { res([]); return; }
						const today = frappe.datetime.get_today();
						Promise.all(rows.map(row =>
							new Promise(resDoc => frappe.call({
								method: "frappe.client.get",
								args: { doctype: "Task", name: row.name },
								callback: rd => resDoc(rd.message || row),
								error: () => resDoc(row),
							}))
						)).then(docs => {
							res(docs.map(c => {
								const endDay = c.exp_end_date ? String(c.exp_end_date).slice(0, 10) : "";
								return {
									id: c.name, title: c.subject || c.name,
									type: "Task", tab: "tasks", owner: c.owner || "",
									created: me.formatActivityTime(c.creation),
									status: (endDay && endDay >= today) ? "scheduled" : "completed",
									meta: [c.priority, c.exp_end_date ? me.formatDate(c.exp_end_date) : ""].filter(Boolean).join(" · "),
								};
							}));
						});
					},
					error: () => res([]),
				})),
			]).then(([notes, comments, calls, appointments, tasks]) => {
				this.detailActivities = [...notes, ...calls, ...appointments, ...tasks, ...comments];
				resolve(this.detailActivities);
			});
		});
	}

	fetchDetailAttachments(recordId) {
		return new Promise((resolve) => {
			frappe.call({
				method: "frappe.client.get_list",
				args: {
					doctype: "File",
					fields: ["name", "file_name", "file_url", "file_size", "creation", "owner"],
					filters: { attached_to_doctype: "Supplier Quotation", attached_to_name: recordId },
					limit_page_length: 100,
					order_by: "creation desc",
				},
				callback: (r) => {
					const files = ((r && r.message) || []).map(f => ({
						id: f.name, name: f.file_name || f.name, url: f.file_url || "",
						size: f.file_size || 0, owner: f.owner || "",
						created: this.formatActivityTime(f.creation), description: "",
					}));
					this.detailAttachments = files;
					if (!files.length) { resolve(files); return; }
					const fileNames = files.map(f => f.id);
					frappe.call({
						method: "frappe.client.get_list",
						args: {
							doctype: "Comment",
							fields: ["name", "reference_name", "content"],
							filters: [
								["Comment", "comment_type", "=", "Info"],
								["Comment", "reference_doctype", "=", "File"],
								["Comment", "reference_name", "in", fileNames],
							],
							limit_page_length: 100,
						},
						callback: (rc) => {
							const descMap = {};
							(rc.message || []).forEach(c => { descMap[c.reference_name] = c.content || ""; });
							this.detailAttachments.forEach(f => { f.description = descMap[f.id] || ""; });
							resolve(this.detailAttachments);
						},
						error: () => resolve(this.detailAttachments),
					});
				},
				error: () => { this.detailAttachments = []; resolve([]); },
			});
		});
	}

	_fetchAddresses(linkDoctype, linkName, cb) {
		frappe.call({
			method: "frappe.client.get_list",
			args: {
				doctype: "Address",
				fields: ["name", "address_line1", "address_line2", "city", "state", "pincode", "is_primary_address", "is_shipping_address"],
				filters: [
					["Dynamic Link", "link_doctype", "=", linkDoctype],
					["Dynamic Link", "link_name", "=", linkName],
				],
				limit_page_length: 50,
				order_by: "`tabAddress`.is_primary_address desc, `tabAddress`.modified desc",
			},
			callback: (r) => cb((r.message || []).map(a => ({
				name: a.name,
				line1: a.address_line1 || "", line2: a.address_line2 || "",
				city: a.city || "", state: a.state || "", pincode: a.pincode || "",
				primary: !!a.is_primary_address, shipping: !!a.is_shipping_address,
			}))),
			error: () => cb([]),
		});
	}

	// ─── HELPERS (detail) ─────────────────────────────────
	formatActivityTime(timestamp) {
		if (!timestamp) return "Just now";
		try {
			const created = frappe.datetime ? frappe.datetime.str_to_obj(timestamp) : new Date(timestamp);
			if (!created) return "Just now";
			const s = Math.floor((Date.now() - created.getTime()) / 1000);
			const m = Math.floor(s / 60), h = Math.floor(m / 60), d = Math.floor(h / 24);
			if (s < 60) return "Just now";
			if (m < 60) return `${m}m ago`;
			if (h < 24) return `${h}h ago`;
			if (d < 7) return `${d}d ago`;
			return created.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
		} catch (e) { return "Just now"; }
	}

	_stripHtml(html) {
		if (!html) return "";
		const tmp = document.createElement("div");
		tmp.innerHTML = String(html);
		return (tmp.textContent || tmp.innerText || "").trim();
	}

	_htmlToText(html) {
		if (!html) return "";
		let s = String(html).replace(/<br\s*\/?>/gi, "\n");
		const tmp = document.createElement("div");
		tmp.innerHTML = s;
		return (tmp.textContent || tmp.innerText || "").trim();
	}

	// ─── DETAIL VIEW ──────────────────────────────────────
	renderDetailView() {
		if (!this.selectedRecord) { this.$content.html('<div style="padding:20px;text-align:center;">Record not found</div>'); return; }
		if (this.isLoadingDetail) return;
		this.isLoadingDetail = true;
		$("#support-page-content").removeClass("sq-content-fixed").addClass("sq-content-scroll");

		this.$content.html('<div style="padding:40px;text-align:center;"><div class="spinner-border" role="status"></div><p style="margin-top:15px;">Loading...</p></div>');

		this.fetchDetailRecord(this.selectedRecord.id)
			.then(() => Promise.all([
				this.fetchDetailActivities(this.selectedRecord.id),
				this.fetchDetailAttachments(this.selectedRecord.id),
			]))
			.then(() => {
				this.$content.empty().html(frappe.supplier_quote_list_page_template.detail);
				this.injectDetailHeader();
				this.injectDetailMeta();
				this.injectDetailContacts();
				this.injectDetailAddress();
				this.injectDetailItems();
				this.injectDetailFinancialsSummary();
				this.injectPaymentSchedule();
				this.injectConnections();
				this.injectDetailActivities();
				this.injectDetailAttachments();
				this.setPageTitle();
				this.bindActivityFilters();
				this.bindDetailActions();
			})
			.then(() => {
				const fixHeights = () => {
					["support-layout", "support-layout-row", "support-sidebar", "support-main", "support-page-content"].forEach(id => {
						const el = document.getElementById(id);
						if (!el) return;
						el.style.height = "auto"; el.style.minHeight = "unset"; el.style.alignSelf = "flex-start";
					});
				};
				fixHeights(); setTimeout(fixHeights, 100);
			})
			.finally(() => { this.isLoadingDetail = false; });
	}

	injectDetailHeader() {
		if (!this.selectedRecord) return;
		const record = this.detailRecord || this.selectedRecord;
		const supplierName = record.supplier_name || record.supplier || this.selectedRecord.party || "-";
		const status = record.status || this.selectedRecord.status || "Draft";
		const isDraft = Number(record.docstatus || 0) === 0;
		const isSubmitted = Number(record.docstatus || 0) === 1;

		this.$content.find("#sqBreadcrumbId").text(record.name || this.selectedRecord.id);
		this.$content.find("#sqSubjectLabel").text(record.name || this.selectedRecord.id).attr("title", record.name || "");
		this.$content.find(".customer-avatar").text(this.getSupplierAvatarText(supplierName)).attr("title", supplierName);
		this.$content.find(".customer-name").text(supplierName);
		this.$content.find(".customer-sub").text(`Owner · ${record.owner || this.selectedRecord.owner}`);

		const statusColors = {
			Draft: "#6b7280", Submitted: "#16a34a", Stopped: "#d97706",
			Cancelled: "#dc2626", Expired: "#4f46e5",
		};
		const clr = statusColors[status] || "#6b7280";
		this.$content.find("#statusBadge")
			.css({ background: `${clr}1f`, color: clr })
			.html(`<i class="ti ti-circle-dot"></i> ${this.escapeAttr(status)}`);

		// draft-only: Submit ; submitted-only: Create PO + Connections + PDF
		this.$content.find("#sqBtnSubmit").toggle(isDraft);
		this.$content.find("#sqBtnCreatePo").toggle(isSubmitted);
		this.$content.find("#sqConnectionsWrap").toggle(isSubmitted);
		this.$content.find("#sqBtnPdf").toggle(!isDraft || true); // PDF always available
	}

	injectDetailMeta() {
		const record = this.detailRecord || this.selectedRecord;
		if (!record) return;

		this.$content.find("#sqMetaTxnDate").text(this.formatDate(record.transaction_date));
		this.$content.find("#sqMetaValidTill").text(this.formatDate(record.valid_till));


		const opp = record.opportunity || "";
		if (opp) {
			this.$content.find("#sqMetaOpp").html(
				`<a href="javascript:void(0)" class="sq-link-opp" data-opp="${this.escapeAttr(opp)}" style="color:#4f46e5;text-decoration:none;font-weight:600;">${this.escapeAttr(opp)}</a>`
			);
			this.$content.off("click.sqMeta", ".sq-link-opp").on("click.sqMeta", ".sq-link-opp", (e) => {
				frappe.set_route("opp-list", $(e.currentTarget).data("opp"));
			});
		} else {
			this.$content.find("#sqMetaOpp").text("—");
		}

		const quote = record.quotation_id || "";
		if (quote) {
			this.$content.find("#sqMetaQuotation").html(
				`<a href="javascript:void(0)" class="sq-link-quote" data-quote="${this.escapeAttr(quote)}" style="color:#4f46e5;text-decoration:none;font-weight:600;">${this.escapeAttr(quote)}</a>`
			);
			this.$content.off("click.sqMeta", ".sq-link-quote").on("click.sqMeta", ".sq-link-quote", (e) => {
				frappe.set_route("quote-list", $(e.currentTarget).data("quote"));
			});
		} else {
			this.$content.find("#sqMetaQuotation").text("—");
		}

		// Company — editable live-search input + open link
		const companyVal = record.company || "";
		this.$content.find("#sqMetaCompanyInput").val(companyVal);
		this._bindDetailCompanySearch();
		const $companyOpen = this.$content.find("#sqCompanyOpen");
		if (companyVal) {
			$companyOpen.attr("href", "/app/company/" + encodeURIComponent(companyVal))
				.attr("title", "Open " + companyVal).css("display", "inline-flex");
		} else {
			$companyOpen.css("display", "none");
		}
	}

	_bindDetailCompanySearch() {
		const me = this;
		const runSearch = () => {
			const $input = me.$content.find("#sqMetaCompanyInput");
			const $dd = me.$content.find("#sqMetaCompanyDD");
			const q = ($input.val() || "").trim();
			$dd.css({ width: $input.outerWidth() + "px" })
				.html(`<div style="padding:10px 12px;font-size:12px;color:#9ca3af;"><i class="ti ti-loader" style="margin-right:6px;"></i>Searching…</div>`).show();
			if (me._dCompanyTimer) clearTimeout(me._dCompanyTimer);
			me._dCompanyTimer = setTimeout(() => {
				const filters = q ? [["Company", "name", "like", `%${q}%`]] : [];
				frappe.call({
					method: "frappe.client.get_list",
					args: { doctype: "Company", fields: ["name"], filters, limit_page_length: 12, order_by: "name asc" },
					callback: (r) => {
						const rows = r.message || [];
						if (!rows.length) { $dd.html(`<div style="padding:12px;text-align:center;font-size:12px;color:#9ca3af;"><i class="ti ti-search-off"></i> No Company found</div>`); return; }
						$dd.html(rows.map(row => `
							<div class="sq-dcompany-item" data-label="${me.escapeAttr(row.name)}" style="display:flex;align-items:center;gap:10px;padding:9px 12px;cursor:pointer;">
								<div style="width:28px;height:28px;border-radius:50%;background:rgba(79,70,229,0.12);color:#4f46e5;display:flex;align-items:center;justify-content:center;flex-shrink:0;"><i class="ti ti-building" style="font-size:13px;"></i></div>
								<div style="font-size:12px;font-weight:500;color:#111827;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${me.escapeAttr(row.name)}</div>
							</div>`).join(""));
						$dd.find(".sq-dcompany-item")
							.on("mouseenter", function () { $(this).css("background", "rgba(79,70,229,0.06)"); })
							.on("mouseleave", function () { $(this).css("background", ""); });
					},
				});
			}, 250);
		};
		me.$content.off("input.sqDCompany focus.sqDCompany", "#sqMetaCompanyInput")
			.on("input.sqDCompany focus.sqDCompany", "#sqMetaCompanyInput", runSearch);
		me.$content.off("mousedown.sqDCompany", ".sq-dcompany-item")
			.on("mousedown.sqDCompany", ".sq-dcompany-item", (e) => {
				e.preventDefault();
				const company = String($(e.currentTarget).data("label") || "");
				me.$content.find("#sqMetaCompanyInput").val(company);
				me.$content.find("#sqMetaCompanyDD").hide().empty();
				me.$content.find("#sqCompanyOpen").attr("href", "/app/company/" + encodeURIComponent(company)).attr("title", "Open " + company).css("display", "inline-flex");
				me._saveDetailField("company", company, "Company updated.");
			});
		$(document).off("click.sqDCompanyDoc").on("click.sqDCompanyDoc", (ev) => {
			if (!$(ev.target).closest("#sqMetaCompanyInput, #sqMetaCompanyDD").length) me.$content.find("#sqMetaCompanyDD").hide();
		});
	}

	// Generic single-field save on the Supplier Quotation (get → set → save)
	_saveDetailField(fieldname, value, okMsg) {
		const me = this;
		const record = me.detailRecord || {};
		if (!record.name) return;
		frappe.call({
			method: "frappe.client.get",
			args: { doctype: "Supplier Quotation", name: record.name },
			callback: (r) => {
				const doc = r.message;
				if (!doc) return;
				doc[fieldname] = value;
				frappe.call({
					method: "frappe.client.save",
					args: { doc },
					callback: (r2) => {
						if (r2.message) { me.detailRecord = r2.message; frappe.show_alert({ message: okMsg || "Updated.", indicator: "green" }); }
					},
					error: () => frappe.show_alert({ message: "Update failed (field may be locked on a submitted doc).", indicator: "red" }),
				});
			},
		});
	}

	injectDetailSupplier() { }

	// ─── CONTACTS CARD (opp-list model) ───────────────────
	injectDetailContacts() {
		const me = this;
		const record = me.detailRecord || {};
		const $list = me.$content.find("#sqDetailContactsList");
		const $count = me.$content.find("#sqContactCount");
		if (!$list.length) return;
		me._detailPrimaryIdx = undefined;

		const supplier = record.supplier || "";
		const isSubmitted = Number(record.docstatus || 0) === 1;
		const colors = ["#3b7ef8", "#16a34a", "#d97706", "#7c3aed", "#dc2626", "#0891b2"];

		if (isSubmitted) {
			me.$content.find("#sqAddContactDetailBtn").hide();
		} else {
			me.$content.find("#sqAddContactDetailBtn").show();
		}

		// Map contacts_list child table rows
		me._detailContacts = (Array.isArray(record.contacts_list) ? record.contacts_list : [])
			.map(c => ({
				docname: c.user_name || "",        // user_name IS the Contact docname (Link field)
				name: c.user_name || "—",
				email: c.email_id || "",
				phone: c.mobile_no || "",
				role: c.designation || "",
				poc: Number(c.poc) || 0,
			}));

		// If contacts_list is empty on this document, fallback to header contact fields
		if (!me._detailContacts.length && (record.contact_person || record.contact_display)) {
			me._detailContacts = [{
				docname: record.contact_person || "",
				name: record.contact_display || record.contact_person || "—",
				email: record.contact_email || "",
				phone: record.contact_mobile || "",
				role: "",
				poc: 1,
			}];
		}

		// primary = the row whose poc === 1, else match contact_person, else first
		me._detailPrimaryIdx = me._detailContacts.findIndex(c => c.poc === 1);
		if (me._detailPrimaryIdx < 0) {
			const primaryRef = String(record.contact_person || "").trim();
			me._detailPrimaryIdx = me._detailContacts.findIndex(c =>
				primaryRef && String(c.docname).trim() === primaryRef
			);
		}
		if (me._detailPrimaryIdx < 0 && me._detailContacts.length > 0) me._detailPrimaryIdx = 0;

		const renderContacts = () => {
			$count.text(me._detailContacts.length);
			if (!me._detailContacts.length) {
				$list.html(`<div style="font-size:12px;color:#9ca3af;padding:4px 0;
					grid-column:1/-1;">No contacts linked to this supplier quotation</div>`);
				return;
			}
			$list.html(me._detailContacts.map((c, i) => {
				const av = (c.name !== "—" ? c.name : c.docname || "?").substring(0, 2).toUpperCase();
				const color = colors[i % colors.length];
				const isPrimary = (i === me._detailPrimaryIdx);
				const dispName = c.name || c.docname || "—";
				// name links to the Contact record when we have a docname
				const nameHtml = c.docname
					? `<a href="/app/contact-list/${encodeURIComponent(c.docname)}" style="font-size:13px;font-weight:600;color:#3b7ef8;text-decoration:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block;" title="Open ${me.escapeAttr(dispName)}">${me.escapeAttr(dispName)}</a>`
					: `<div style="font-size:13px;font-weight:600;color:#111827;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${me.escapeAttr(dispName)}</div>`;
				return `
				<div style="background:${isPrimary ? "rgba(59,126,248,0.05)" : "#f8fafc"};
					border:${isPrimary ? "2px solid #3b7ef8" : "1px solid rgba(0,0,0,0.08)"};
					border-radius:10px;padding:12px 14px;position:relative;display:flex;flex-direction:column;gap:8px;">

					<div style="display:flex;align-items:flex-start;gap:10px;">
						<div style="position:relative;width:34px;height:34px;border-radius:50%;
							background:${color}18;color:${color};
							display:flex;align-items:center;justify-content:center;
							font-family:Syne,sans-serif;font-size:13px;font-weight:700;flex-shrink:0;">
							${me.escapeAttr(av)}
							${isPrimary ? `<span style="position:absolute;bottom:-1px;right:-1px;width:11px;height:11px;
								border-radius:50%;background:#3b7ef8;border:2px solid #fff;"></span>` : ""}
						</div>
						<div style="flex:1;min-width:0;padding-right:${isPrimary ? "72px" : "26px"};">
							${nameHtml}
							${c.role ? `<div style="font-size:10px;color:#9ca3af;margin-top:1px;">${me.escapeAttr(c.role)}</div>` : ""}
							${c.email ? `<div style="font-size:11px;color:#3b7ef8;margin-top:4px;
								display:flex;align-items:center;gap:4px;">
								<i class="ti ti-mail" style="font-size:10px;color:#9ca3af;flex-shrink:0;"></i>
								<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${me.escapeAttr(c.email)}</span>
								<button class="sq-copy-btn" data-copy="${me.escapeAttr(c.email)}" title="Copy email" style="border:none;background:transparent;cursor:pointer;color:#9ca3af;padding:0 2px;display:inline-flex;flex-shrink:0;"><i class="ti ti-copy" style="font-size:12px;"></i></button>
								</div>` : ""}
							${c.phone ? `<div style="font-size:11px;color:#374151;margin-top:2px;
								display:flex;align-items:center;gap:4px;">
								<i class="ti ti-device-mobile" style="font-size:10px;color:#9ca3af;flex-shrink:0;"></i>
								<span>${me.escapeAttr(c.phone)}</span>
								<button class="sq-copy-btn" data-copy="${me.escapeAttr(c.phone)}" title="Copy mobile" style="border:none;background:transparent;cursor:pointer;color:#9ca3af;padding:0 2px;display:inline-flex;flex-shrink:0;"><i class="ti ti-copy" style="font-size:12px;"></i></button>
								</div>` : ""}
						</div>
					</div>

					${isPrimary ? `<span style="position:absolute;top:12px;right:12px;display:inline-flex;align-items:center;gap:4px;
						background:#3b7ef8;color:#fff;font-size:9px;font-weight:700;padding:2px 8px;border-radius:10px;
						text-transform:uppercase;letter-spacing:.04em;">
						<span style="width:6px;height:6px;border-radius:50%;background:#fff;display:inline-block;"></span>Primary
					</span>` : ""}

					${!isPrimary && !isSubmitted ? `
					<button class="sq-contact-remove" data-ci="${i}"
						style="position:absolute;top:12px;right:12px;width:22px;height:22px;border-radius:50%;
							border:1px solid rgba(220,38,38,0.2);background:rgba(220,38,38,0.06);
							color:#dc2626;cursor:pointer;display:flex;
							align-items:center;justify-content:center;font-size:11px;" title="Remove">
						<i class="ti ti-x"></i>
					</button>` : ""}

					${!isPrimary && c.docname && !isSubmitted ? `
					<button class="sq-set-primary" data-ci="${i}"
						style="width:100%;padding:5px;border-radius:6px;border:1px solid rgba(59,126,248,0.3);
							background:rgba(59,126,248,0.04);color:#3b7ef8;font-size:11px;font-weight:600;cursor:pointer;
							display:flex;align-items:center;justify-content:center;gap:4px;">
						<i class="ti ti-star" style="font-size:12px;"></i> Set as Primary
					</button>` : ""}
				</div>`;
			}).join(""));
		};

		renderContacts();

		// Set as Primary → update index + poc flags, re-render, SAVE
		$list.off("click.sqPrimary", ".sq-set-primary")
			.on("click.sqPrimary", ".sq-set-primary", function (e) {
				e.preventDefault();
				e.stopPropagation();
				const i = parseInt($(this).data("ci"));
				if (!Number.isFinite(i) || !me._detailContacts[i]) return;
				me._detailPrimaryIdx = i;
				me._detailContacts.forEach((c, j) => { c.poc = (j === i) ? 1 : 0; });
				renderContacts();
				me._saveDetailContacts(record);
			});

		// Remove contact
		$list.off("click.sqRemove", ".sq-contact-remove")
			.on("click.sqRemove", ".sq-contact-remove", function (e) {
				e.preventDefault();
				e.stopPropagation();
				const i = parseInt($(this).data("ci"));
				const contactName = me._detailContacts[i]?.name || "this contact";
				frappe.confirm(`Remove <strong>${me.escapeAttr(contactName)}</strong> from this supplier quotation?`, () => {
					me._detailContacts.splice(i, 1);
					if (me._detailPrimaryIdx >= me._detailContacts.length) me._detailPrimaryIdx = 0;
					renderContacts();
					me._saveDetailContacts(record);
				});
			});

		// Copy email / mobile
		$list.off("click.sqCopy", ".sq-copy-btn")
			.on("click.sqCopy", ".sq-copy-btn", function (e) {
				e.preventDefault();
				e.stopPropagation();
				const val = String($(this).data("copy") || "");
				navigator.clipboard.writeText(val)
					.then(() => frappe.show_alert({ message: "Copied to clipboard", indicator: "green" }))
					.catch(() => frappe.show_alert({ message: "Copy failed", indicator: "red" }));
			});

		// Add Contact button
		me.$content.off("click.sqDCon", "#sqAddContactDetailBtn")
			.on("click.sqDCon", "#sqAddContactDetailBtn", () => {
				me._openDetailContactPicker(supplier, record, renderContacts);
			});
	}

	_saveDetailContacts(record) {
		const me = this;
		if (!record?.name) return;

		const contacts = me._detailContacts || [];
		const primaryIdx = (me._detailPrimaryIdx >= 0 && me._detailPrimaryIdx < contacts.length) ? me._detailPrimaryIdx : 0;
		const primary = contacts[primaryIdx] || {};

		const contactList = contacts.map((c, i) => ({
			doctype: "Renewal Contacts",
			user_name: c.docname || "",
			mobile_no: c.phone || "",
			email_id: c.email || "",
			designation: c.role || "",
			poc: (i === primaryIdx) ? 1 : 0,
		}));

		frappe.call({
			method: "frappe.client.get",
			args: { doctype: "Supplier Quotation", name: record.name },
			callback: (r) => {
				if (!r.message) return;
				const doc = { ...r.message };
				doc.contacts_list = contactList;
				doc.contact_person = primary.docname || "";
				doc.contact_display = primary.name || primary.docname || "";
				doc.contact_email = primary.email || "";
				doc.contact_mobile = primary.phone || "";

				frappe.call({
					method: "frappe.client.save",
					args: { doc },
					callback: (r2) => {
						if (r2.message) {
							me.detailRecord = r2.message;
							frappe.show_alert({ message: "Contacts saved!", indicator: "green" });
						} else {
							frappe.show_alert({ message: "Failed to save contacts.", indicator: "red" });
						}
					},
					error: () => frappe.show_alert({ message: "Error saving contacts.", indicator: "red" })
				});
			}
		});
	}

	_openDetailContactPicker(supplier, record, onAdded) {
		const me = this;
		$("#sqDConPickerOverlay").remove();

		if (!supplier) {
			frappe.show_alert({ message: "No supplier associated with this quotation.", indicator: "orange" });
			return;
		}

		// Fetch supplier contacts using backend whitelist to ignore permissions
		frappe.call({
			method: "renewal_module.custom_module.page.supplier_quote_list.supplier_quote_list.get_supplier_contacts",
			args: { supplier: supplier },
			callback: (r) => {
				const all = (r.message || []).map(c => ({
					docname: c.docname,
					name: c.name || c.docname,
					email: c.email || "",
					phone: c.phone || "",
					role: c.role || "",
				}));

				const addedDocnames = new Set((me._detailContacts || []).map(c => c.docname));
				const available = all.filter(c => !addedDocnames.has(c.docname));

				const supplierName = (record && (record.supplier_name || record.supplier)) || supplier || "Supplier";

				const $overlay = $(`
				<div id="sqDConPickerOverlay"
					style="position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:9000;
						display:flex;align-items:center;justify-content:center;padding:20px;">
					<div style="background:#fff;border-radius:14px;width:100%;max-width:480px;
						max-height:85vh;display:flex;flex-direction:column;
						box-shadow:0 24px 64px rgba(0,0,0,0.18);">

						<!-- Header -->
						<div style="padding:16px 20px 12px;border-bottom:1px solid rgba(0,0,0,0.08);
							display:flex;align-items:center;justify-content:space-between;">
							<div>
								<div style="font-family:Syne,sans-serif;font-size:15px;font-weight:700;color:#111827;">
									Add Contact
								</div>
								<div style="font-size:11px;color:#9ca3af;margin-top:2px;">
									${me.escapeAttr(supplierName)}
								</div>
							</div>
							<button id="sqDConClose"
								style="width:28px;height:28px;border-radius:50%;
									border:1px solid rgba(0,0,0,0.1);background:transparent;
									color:#9ca3af;cursor:pointer;font-size:14px;
									display:flex;align-items:center;justify-content:center;">
								<i class="ti ti-x"></i>
							</button>
						</div>

						<!-- Tabs -->
						<div style="display:flex;gap:4px;padding:10px 20px;
							border-bottom:1px solid rgba(0,0,0,0.08);background:#f8fafc;">
							<button class="sq-dcon-tab active" data-tab="existing"
								style="padding:6px 14px;border-radius:6px;border:1.5px solid rgba(59,126,248,0.3);
									background:#fff;font-size:12px;font-weight:600;cursor:pointer;
									color:#3b7ef8;">Existing Contacts</button>
							<button class="sq-dcon-tab" data-tab="new"
								style="padding:6px 14px;border-radius:6px;border:1px solid transparent;
									background:transparent;font-size:12px;font-weight:500;cursor:pointer;
									color:#6b7280;">+ Create New</button>
						</div>

						<!-- Existing contacts list -->
						<div id="sqDConExisting" style="flex:1;overflow-y:auto;padding:14px 20px;
							display:flex;flex-direction:column;gap:8px;">
							${available.length ? available.map((c, i) => `
							<div class="sq-dcon-pick" data-ci="${i}"
								style="display:flex;align-items:center;gap:10px;padding:10px 12px;
									border:1.5px solid rgba(0,0,0,0.08);border-radius:10px;
									cursor:pointer;transition:all .12s;">
								<div style="width:32px;height:32px;border-radius:50%;
									background:rgba(59,126,248,0.1);color:#3b7ef8;
									display:flex;align-items:center;justify-content:center;
									font-family:Syne,sans-serif;font-size:12px;font-weight:700;flex-shrink:0;">
									${me.escapeAttr((c.name || "?").substring(0, 2).toUpperCase())}
								</div>
								<div style="flex:1;min-width:0;">
									<div style="font-size:13px;font-weight:600;color:#111827;">
										${me.escapeAttr(c.name)}</div>
									${c.role ? `<div style="font-size:10px;color:#9ca3af;">${me.escapeAttr(c.role)}</div>` : ""}
									${c.email ? `<div style="font-size:11px;color:#3b7ef8;">${me.escapeAttr(c.email)}</div>` : ""}
									${c.phone ? `<div style="font-size:11px;color:#374151;">${me.escapeAttr(c.phone)}</div>` : ""}
								</div>
								<i class="ti ti-plus" style="font-size:15px;color:#3b7ef8;flex-shrink:0;"></i>
							</div>`).join("") : `
							<div style="text-align:center;padding:24px;color:#9ca3af;font-size:12px;">
								<i class="ti ti-user-off" style="font-size:24px;display:block;
									margin-bottom:8px;color:#d1d5db;"></i>
								All contacts already added, or none found.<br>
								Use <strong>+ Create New</strong> to add a new one.
							</div>`}
						</div>

						<!-- Create new contact form -->
						<div id="sqDConNew" style="display:none;flex:1;overflow-y:auto;padding:16px 20px;">
							<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
								<div>
									<label style="font-size:11px;font-weight:600;color:#6b7280;
										text-transform:uppercase;letter-spacing:.05em;display:block;margin-bottom:4px;">
										First Name <span style="color:#dc2626;">*</span>
									</label>
									<input id="sqDConFirstName" type="text"
										style="width:100%;background:#fff;border:1px solid rgba(0,0,0,0.12);border-radius:6px;padding:6px 10px;font-size:12px;color:#111827;height:34px;box-sizing:border-box;outline:none;"
										placeholder="First name">
								</div>
								<div>
									<label style="font-size:11px;font-weight:600;color:#6b7280;
										text-transform:uppercase;letter-spacing:.05em;display:block;margin-bottom:4px;">
										Last Name
									</label>
									<input id="sqDConLastName" type="text"
										style="width:100%;background:#fff;border:1px solid rgba(0,0,0,0.12);border-radius:6px;padding:6px 10px;font-size:12px;color:#111827;height:34px;box-sizing:border-box;outline:none;"
										placeholder="Last name">
								</div>
								<div style="grid-column:1/-1;">
									<label style="font-size:11px;font-weight:600;color:#6b7280;
										text-transform:uppercase;letter-spacing:.05em;display:block;margin-bottom:4px;">
										Designation / Role
									</label>
									<input id="sqDConRole" type="text"
										style="width:100%;background:#fff;border:1px solid rgba(0,0,0,0.12);border-radius:6px;padding:6px 10px;font-size:12px;color:#111827;height:34px;box-sizing:border-box;outline:none;"
										placeholder="e.g. IT Manager">
								</div>
								<div style="grid-column:1/-1;">
									<label style="font-size:11px;font-weight:600;color:#6b7280;
										text-transform:uppercase;letter-spacing:.05em;display:block;margin-bottom:4px;">
										Email
									</label>
									<input id="sqDConEmail" type="email"
										style="width:100%;background:#fff;border:1px solid rgba(0,0,0,0.12);border-radius:6px;padding:6px 10px;font-size:12px;color:#111827;height:34px;box-sizing:border-box;outline:none;"
										placeholder="email@company.com">
								</div>
								<div style="grid-column:1/-1;">
									<label style="font-size:11px;font-weight:600;color:#6b7280;
										text-transform:uppercase;letter-spacing:.05em;display:block;margin-bottom:4px;">
										Mobile
									</label>
									<input id="sqDConPhone" type="tel"
										style="width:100%;background:#fff;border:1px solid rgba(0,0,0,0.12);border-radius:6px;padding:6px 10px;font-size:12px;color:#111827;height:34px;box-sizing:border-box;outline:none;"
										placeholder="+91 XXXXX XXXXX">
								</div>
							</div>
						</div>

						<!-- Footer -->
						<div style="padding:12px 20px;border-top:1px solid rgba(0,0,0,0.08);
							background:#f8fafc;display:flex;justify-content:flex-end;gap:8px;">
							<button id="sqDConCancel"
								style="padding:7px 16px;border-radius:6px;
									border:1px solid rgba(0,0,0,0.1);background:#fff;
									font-size:13px;cursor:pointer;color:#374151;">Cancel</button>
							<button id="sqDConSaveNew" style="display:none;padding:7px 16px;
								border-radius:6px;border:none;background:#3b7ef8;color:#fff;
								font-size:13px;font-weight:600;cursor:pointer;">
								<i class="ti ti-check" style="margin-right:4px;"></i> Save & Add
							</button>
						</div>
					</div>
				</div>`);

				$("body").append($overlay);

				// Tab switching
				$overlay.on("click", ".sq-dcon-tab", function () {
					const tab = $(this).data("tab");
					$overlay.find(".sq-dcon-tab").css({
						border: "1px solid transparent",
						background: "transparent",
						color: "#6b7280",
						fontWeight: "500",
					});
					$(this).css({
						border: "1.5px solid rgba(59,126,248,0.3)",
						background: "#fff",
						color: "#3b7ef8",
						fontWeight: "600",
					});
					if (tab === "existing") {
						$overlay.find("#sqDConExisting").show();
						$overlay.find("#sqDConNew").hide();
						$overlay.find("#sqDConSaveNew").hide();
					} else {
						$overlay.find("#sqDConExisting").hide();
						$overlay.find("#sqDConNew").show();
						$overlay.find("#sqDConSaveNew").show();
					}
				});

				// Hover on existing
				$overlay.on("mouseenter", ".sq-dcon-pick", function () {
					$(this).css({ "border-color": "#3b7ef8", background: "rgba(59,126,248,0.04)" });
				}).on("mouseleave", ".sq-dcon-pick", function () {
					$(this).css({ "border-color": "rgba(0,0,0,0.08)", background: "" });
				});

				// Pick existing
				$overlay.on("click", ".sq-dcon-pick", function () {
					const i = parseInt($(this).data("ci"));
					if (!me._detailContacts) me._detailContacts = [];
					me._detailContacts.push(available[i]);
					onAdded();
					me._saveDetailContacts(record);
					$overlay.remove();
				});

				// Save new contact → create in Frappe then add
				$overlay.on("click", "#sqDConSaveNew", () => {
					const firstName = $overlay.find("#sqDConFirstName").val().trim();
					if (!firstName) {
						frappe.show_alert({ message: "First name is required.", indicator: "orange" });
						return;
					}
					const lastName = $overlay.find("#sqDConLastName").val().trim();
					const role = $overlay.find("#sqDConRole").val().trim();
					const email = $overlay.find("#sqDConEmail").val().trim();
					const phone = $overlay.find("#sqDConPhone").val().trim();
					const fullName = [firstName, lastName].filter(Boolean).join(" ");

					const $btn = $overlay.find("#sqDConSaveNew");
					$btn.html('<i class="ti ti-loader"></i> Saving…').prop("disabled", true);

					frappe.call({
						method: "renewal_module.custom_module.page.supplier_quote_list.supplier_quote_list.add_supplier_contact",
						args: {
							first_name: firstName,
							last_name: lastName,
							role: role,
							email: email,
							phone: phone,
							supplier: supplier
						},
						callback: (r) => {
							if (r && r.message) {
								const newContact = {
									docname: r.message.docname,
									name: r.message.name || fullName,
									email: r.message.email || email,
									phone: r.message.phone || phone,
									role: r.message.role || role,
									poc: 0,
								};
								if (!me._detailContacts) me._detailContacts = [];
								me._detailContacts.push(newContact);
								onAdded();
								me._saveDetailContacts(record);
								frappe.show_alert({ message: `Contact "${fullName}" created and added!`, indicator: "green" });
								$overlay.remove();
							} else {
								$btn.html('<i class="ti ti-check" style="margin-right:4px;"></i> Save & Add').prop("disabled", false);
								frappe.show_alert({ message: "Failed to create contact.", indicator: "red" });
							}
						},
						error: () => {
							$btn.html('<i class="ti ti-check" style="margin-right:4px;"></i> Save & Add').prop("disabled", false);
						}
					});
				});

				$overlay.on("click", "#sqDConClose, #sqDConCancel", () => $overlay.remove());
				$overlay.on("click", (e) => { if ($(e.target).is($overlay)) $overlay.remove(); });
			},
			error: () => frappe.show_alert({ message: "Failed to load supplier contacts.", indicator: "red" })
		});
	}

	// ─── ADDRESS ──────────────────────────────────────────
	injectDetailAddress() {
		const me = this;
		const record = me.detailRecord || {};
		me._detailAddrSlots = {
			supplier: { field: "supplier_address", listKey: "_detailSupAddrs", cardId: "sqDetailSupAddrCard", accent: "#4f46e5", icon: "ti-map-pin", label: "Supplier Address", empty: "No supplier addresses found." },
			shipping: { field: "shipping_address", listKey: "_detailCompAddrs", cardId: "sqDetailShipAddrCard", accent: "#16a34a", icon: "ti-truck-delivery", label: "Shipping Address", empty: "No company addresses found." },
		};
		const supplier = record.supplier || "";
		const company = record.company || "";
		me._detailSupAddrs = me._detailSupAddrs || [];
		me._detailCompAddrs = me._detailCompAddrs || [];
		["supplier", "shipping"].forEach(k => me.renderDetailAddressSlot(k));

		if (supplier) me._fetchAddresses("Supplier", supplier, (list) => { me._detailSupAddrs = list; me.renderDetailAddressSlot("supplier"); });
		if (company) me._fetchAddresses("Company", company, (list) => { me._detailCompAddrs = list; me.renderDetailAddressSlot("shipping"); });

		me.$content.off("click.sqDAddr", ".sq-daddr-add, .sq-daddr-change")
			.on("click.sqDAddr", ".sq-daddr-add, .sq-daddr-change", (e) => me.openDetailAddressPicker(String($(e.currentTarget).data("addrSlot"))));
		me.$content.off("click.sqDAddrRm", ".sq-daddr-remove")
			.on("click.sqDAddrRm", ".sq-daddr-remove", (e) => {
				const slotKey = String($(e.currentTarget).data("addrSlot"));
				const slot = me._detailAddrSlots[slotKey];
				if (!slot) return;
				me.detailRecord[slot.field] = "";
				me._saveDetailField(slot.field, "", "Address removed.");
				me.renderDetailAddressSlot(slotKey);
			});
	}

	renderDetailAddressSlot(slotKey) {
		const me = this;
		const slot = me._detailAddrSlots && me._detailAddrSlots[slotKey];
		if (!slot) return;
		const $card = me.$content.find(`#${slot.cardId}`);
		if (!$card.length) return;
		const record = me.detailRecord || {};
		const list = me[slot.listKey] || [];
		const name = (record[slot.field] || "").trim();
		const addr = list.find(a => a.name === name);

		if (!name) {
			$card.html(`
				<button type="button" class="sq-daddr-add" data-addr-slot="${slotKey}" style="width:100%;border:2px dashed rgba(0,0,0,0.14);border-radius:12px;padding:18px;display:flex;align-items:center;justify-content:center;gap:8px;background:#f7f8fa;color:#6b7280;cursor:pointer;font-size:13px;font-weight:500;">
					<i class="ti ti-plus" style="font-size:16px;color:${slot.accent};"></i> Add ${me.escapeAttr(slot.label)}
				</button>`);
			return;
		}
		const renderCard = (a) => {
			const clr = slot.accent;
			const cityLine = [a.city, a.state, a.pincode].filter(Boolean).join(", ");
			const badge = (txt, c) => `<span style="display:inline-flex;align-items:center;margin-left:6px;padding:1px 7px;border-radius:20px;background:${c}1a;font-size:9px;font-weight:700;color:${c};">${txt}</span>`;
			let badges = "";
			if (a.primary) badges += badge("PRIMARY", "#16a34a");
			if (a.shipping) badges += badge("SHIPPING", "#4f46e5");
			$card.html(`
				<div style="background:#fff;border:1px solid rgba(0,0,0,0.09);border-radius:14px;padding:14px 18px;display:flex;align-items:flex-start;gap:14px;box-shadow:0 1px 6px rgba(0,0,0,0.06);position:relative;">
					<div style="width:42px;height:42px;border-radius:50%;background:${clr}1a;border:2px solid ${clr}33;display:flex;align-items:center;justify-content:center;color:${clr};flex-shrink:0;"><i class="ti ${slot.icon}" style="font-size:18px;"></i></div>
					<div style="flex:1;min-width:0;">
						<div style="font-size:14px;font-weight:600;color:#111827;">${me.escapeAttr(a.name || name)}${badges}</div>
						${a.line1 ? `<div style="font-size:12px;color:#374151;margin-top:4px;">${me.escapeAttr(a.line1)}</div>` : ""}
						${a.line2 ? `<div style="font-size:12px;color:#374151;margin-top:2px;">${me.escapeAttr(a.line2)}</div>` : ""}
						${cityLine ? `<div style="font-size:12px;color:#6b7280;margin-top:3px;"><i class="ti ti-building-community" style="font-size:13px;color:#9ca3af;margin-right:6px;"></i>${me.escapeAttr(cityLine)}</div>` : ""}
						<button type="button" class="sq-daddr-change" data-addr-slot="${slotKey}" style="margin-top:8px;background:transparent;border:none;color:${clr};font-size:11px;font-weight:600;cursor:pointer;padding:0;display:inline-flex;align-items:center;gap:4px;"><i class="ti ti-switch-horizontal" style="font-size:12px;"></i> Change</button>
					</div>
					<button type="button" class="sq-daddr-remove" data-addr-slot="${slotKey}" style="position:absolute;top:10px;right:10px;width:24px;height:24px;border-radius:50%;border:1px solid rgba(0,0,0,0.08);background:transparent;color:#9ca3af;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:12px;" title="Remove"><i class="ti ti-x"></i></button>
				</div>`);
		};
		if (addr) { renderCard(addr); return; }
		frappe.call({
			method: "frappe.client.get_value",
			args: { doctype: "Address", filters: { name }, fieldname: ["address_line1", "address_line2", "city", "state", "pincode", "is_primary_address", "is_shipping_address"] },
			callback: (r) => {
				const a = r.message || {};
				renderCard({ name, line1: a.address_line1 || "", line2: a.address_line2 || "", city: a.city || "", state: a.state || "", pincode: a.pincode || "", primary: !!a.is_primary_address, shipping: !!a.is_shipping_address });
			},
			error: () => renderCard({ name }),
		});
	}

	openDetailAddressPicker(slotKey) {
		const me = this;
		const slot = me._detailAddrSlots && me._detailAddrSlots[slotKey];
		if (!slot) return;
		const list = me[slot.listKey] || [];
		$("#sqDAddrPickerOverlay").remove();
		const rows = list.length
			? list.map((a, i) => {
				const cityLine = [a.city, a.state, a.pincode].filter(Boolean).join(", ");
				let tags = "";
				if (a.primary) tags += `<span style="font-size:9px;font-weight:700;color:#16a34a;margin-left:6px;">• PRIMARY</span>`;
				if (a.shipping) tags += `<span style="font-size:9px;font-weight:700;color:#4f46e5;margin-left:6px;">• SHIPPING</span>`;
				return `<div class="sq-daddr-pick" data-ai="${i}" style="display:flex;align-items:flex-start;gap:12px;padding:12px 14px;border:1.5px solid rgba(0,0,0,0.08);border-radius:10px;cursor:pointer;margin-bottom:8px;">
					<div style="width:34px;height:34px;border-radius:50%;background:${slot.accent}1a;display:flex;align-items:center;justify-content:center;color:${slot.accent};flex-shrink:0;"><i class="ti ti-map-pin" style="font-size:15px;"></i></div>
					<div style="flex:1;min-width:0;">
						<div style="font-size:13px;font-weight:600;color:#111827;">${me.escapeAttr(a.name)}${tags}</div>
						${a.line1 ? `<div style="font-size:11px;color:#6b7280;margin-top:2px;">${me.escapeAttr(a.line1)}</div>` : ""}
						${cityLine ? `<div style="font-size:11px;color:#9ca3af;">${me.escapeAttr(cityLine)}</div>` : ""}
					</div>
					<i class="ti ti-plus" style="font-size:16px;color:${slot.accent};flex-shrink:0;"></i>
				</div>`;
			}).join("")
			: `<div style="text-align:center;padding:24px;color:#9ca3af;font-size:12px;"><i class="ti ti-map-pin-off" style="font-size:24px;display:block;margin-bottom:8px;"></i>${me.escapeAttr(slot.empty)}</div>`;
		const $overlay = $(`
		<div id="sqDAddrPickerOverlay" style="position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:9000;display:flex;align-items:center;justify-content:center;padding:20px;">
			<div style="background:#fff;border-radius:16px;width:100%;max-width:520px;max-height:80vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.18);">
				<div style="padding:18px 22px 14px;border-bottom:1px solid rgba(0,0,0,0.08);display:flex;align-items:center;justify-content:space-between;">
					<div style="font-size:15px;font-weight:700;color:#111827;display:flex;align-items:center;gap:8px;"><i class="ti ${slot.icon}" style="color:${slot.accent};"></i> Select ${me.escapeAttr(slot.label)}</div>
					<button id="sqDAddrClose" style="width:30px;height:30px;border-radius:50%;border:1px solid rgba(0,0,0,0.1);background:transparent;color:#9ca3af;cursor:pointer;font-size:15px;display:flex;align-items:center;justify-content:center;"><i class="ti ti-x"></i></button>
				</div>
				<div style="flex:1;overflow-y:auto;padding:16px 22px;">${rows}</div>
				<div style="padding:12px 22px;border-top:1px solid rgba(0,0,0,0.08);display:flex;justify-content:flex-end;background:#f8fafc;">
					<button id="sqDAddrCancel" style="padding:8px 16px;border-radius:6px;border:1px solid rgba(0,0,0,0.1);background:#fff;font-size:13px;cursor:pointer;color:#374151;">Cancel</button>
				</div>
			</div>
		</div>`);
		$("body").append($overlay);
		$overlay.on("click", ".sq-daddr-pick", function () {
			const a = list[parseInt($(this).data("ai"))];
			if (a) { me.detailRecord[slot.field] = a.name; me._saveDetailField(slot.field, a.name, "Address updated."); me.renderDetailAddressSlot(slotKey); }
			$overlay.remove();
		});
		$overlay.on("mouseenter", ".sq-daddr-pick", function () { $(this).css({ "border-color": slot.accent, "background": slot.accent + "0a" }); })
			.on("mouseleave", ".sq-daddr-pick", function () { $(this).css({ "border-color": "rgba(0,0,0,0.08)", "background": "" }); });
		$overlay.on("click", "#sqDAddrClose, #sqDAddrCancel", () => $overlay.remove());
		$overlay.on("click", (e) => { if ($(e.target).is($overlay)) $overlay.remove(); });
	}

	// ─── ITEMS ────────────────────────────────────────────
	// 	injectDetailItems() {
	// 		const me = this;
	// 		me.$content.find("#sqItemsSaveBar").hide();
	// 		const record = this.detailRecord || {};
	// 		const items = Array.isArray(record.items) ? record.items : [];
	// 		const $wrap = this.$content.find("#sqItemsTableBody");
	// 		const editable = Number(record.docstatus || 0) === 0; // editable only in Draft

	// 		if (!items.length) {
	// 			$wrap.html(`<div style="text-align:center;padding:32px;color:#9ca3af;font-size:12px;"><i class="ti ti-inbox" style="font-size:26px;display:block;margin-bottom:8px;"></i>No items on this supplier quotation</div>`);
	// 			this.$content.find("#sqItemsTotalQty").text("0");
	// 			return;
	// 		}
	// 		const fmtINR = n => Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

	// 		let cards = "";
	// 		items.forEach((item, idx) => {
	// 			const qty = Number(item.qty || 0);
	// 			const rate = Number(item.rate || 0);
	// 			const amt = Number(item.amount || (qty * rate));
	// 			const hasDesc = item.description && String(item.description).replace(/<[^>]*>/g, "").trim().length > 0;
	// 			cards += `
	// <div class="sq-di-card" data-idx="${idx}">
	// 	<div class="sq-ic-row1">
	// 		<div class="sq-ic-num">${idx + 1}</div>
	// 		<div class="sq-ic-item">
	// 			<div class="sq-ic-name">${me.escapeAttr(item.item_name || item.item_code || "—")}</div>
	// 			<div class="sq-ic-sub">${item.item_code ? me.escapeAttr(item.item_code) : ""}</div>
	// 		</div>
	// 		<div class="sq-ic-field" style="width:70px;">
	// 			<label class="sq-ic-label">Qty</label>
	// 			${editable ? `<input class="sq-di-qty sq-ic-input" type="number" min="1" step="1" value="${qty}" style="text-align:right;">` : `<div class="sq-ic-roval" style="text-align:right;">${qty.toLocaleString("en-IN")}</div>`}
	// 		</div>
	// 		<div class="sq-ic-field" style="width:80px;">
	// 			<label class="sq-ic-label">UOM</label>
	// 			<div class="sq-ic-roval">${me.escapeAttr(item.uom || item.stock_uom || "Nos")}</div>
	// 		</div>
	// 		<div class="sq-ic-field" style="width:140px;">
	// 			<label class="sq-ic-label">Rate (₹)</label>
	// 			${editable ? `<input class="sq-di-rate sq-ic-input" type="number" min="0" step="0.01" value="${rate}" style="text-align:right;">` : `<div class="sq-ic-roval" style="text-align:right;">₹${fmtINR(rate)}</div>`}
	// 		</div>
	// 		<div class="sq-ic-field" style="width:160px;">
	// 			<label class="sq-ic-label">Amount (₹)</label>
	// 			<div class="sq-ic-roval sq-ic-amt sq-di-amt" style="text-align:right;">₹${fmtINR(amt)}</div>
	// 		</div>
	// 		<div class="sq-ic-field" style="width:34px;align-items:center;margin-left:auto;">
	// 			<label class="sq-ic-label">Desc</label>
	// 			<button class="sq-di-desc-btn ${hasDesc ? "has-desc" : ""}" data-idx="${idx}" type="button"><i class="ti ${hasDesc ? "ti-file-check" : "ti-file-text"}"></i></button>
	// 		</div>
	// 		${editable ? `
	// 		<div class="sq-ic-field" style="width:34px;align-items:center;">
	// 			<label class="sq-ic-label">&nbsp;</label>
	// 			<button class="sq-di-del-btn" data-idx="${idx}" type="button"><i class="ti ti-trash"></i></button>
	// 		</div>` : ""}
	// 	</div>
	// </div>`;
	// 		});
	// 		$wrap.html(cards);

	// 		me.$content.off("input.sqDIEdit", "#sqItemsTableBody .sq-di-qty, #sqItemsTableBody .sq-di-rate")
	// 			.on("input.sqDIEdit", "#sqItemsTableBody .sq-di-qty, #sqItemsTableBody .sq-di-rate", (e) => {
	// 				const $card = $(e.currentTarget).closest(".sq-di-card");
	// 				const idx = parseInt($card.data("idx"));
	// 				if (!Number.isFinite(idx) || !items[idx]) return;
	// 				const q = parseFloat($card.find(".sq-di-qty").val()) || 0;
	// 				const r = parseFloat($card.find(".sq-di-rate").val()) || 0;
	// 				items[idx].qty = q; items[idx].rate = r; items[idx].amount = q * r;
	// 				$card.find(".sq-di-amt").text("₹" + fmtINR(q * r));
	// 				me.$content.find("#sqItemsSaveBar").css("display", "flex");
	// 			});

	// 		const totalQty = items.reduce((s, it) => s + Number(it.qty || 0), 0);
	// 		this.$content.find("#sqItemsTotalQty").text(totalQty.toLocaleString("en-IN"));

	// 		me.$content.off("click.sqDIDesc", "#sqItemsTableBody .sq-di-desc-btn")
	// 			.on("click.sqDIDesc", "#sqItemsTableBody .sq-di-desc-btn", (e) => { e.stopPropagation(); me.openDetailDescEdit(parseInt($(e.currentTarget).data("idx"))); });

	// 		me.$content.off("click.sqDIDel", "#sqItemsTableBody .sq-di-del-btn")
	// 			.on("click.sqDIDel", "#sqItemsTableBody .sq-di-del-btn", (e) => {
	// 				e.stopPropagation();
	// 				const idx = parseInt($(e.currentTarget).data("idx"));
	// 				const nm = (items[idx] && (items[idx].item_name || items[idx].item_code)) || `Item ${idx + 1}`;
	// 				me._showDeleteConfirm(nm, () => me._deleteDetailItem(idx));
	// 			});
	// 	}

	injectDetailItems() {
		const me = this;
		const REC_FIELD = "recommended_";                       // ◄ NEW: child checkbox fieldname
		me.$content.find("#sqItemsSaveBar").hide();
		const record = this.detailRecord || {};
		const items = Array.isArray(record.items) ? record.items : [];
		const $wrap = this.$content.find("#sqItemsTableBody");
		const editable = Number(record.docstatus || 0) === 0; // editable only in Draft

		if (!items.length) {
			$wrap.html(`<div style="text-align:center;padding:32px;color:#9ca3af;font-size:12px;"><i class="ti ti-inbox" style="font-size:26px;display:block;margin-bottom:8px;"></i>No items on this supplier quotation</div>`);
			this.$content.find("#sqItemsTotalQty").text("0");
			return;
		}
		const fmtINR = n => Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

		let cards = "";
		items.forEach((item, idx) => {
			const qty = Number(item.qty || 0);
			const rate = Number(item.rate || 0);
			const amt = Number(item.amount || (qty * rate));
			const hasDesc = item.description && String(item.description).replace(/<[^>]*>/g, "").trim().length > 0;
			const recommended = !!item[REC_FIELD];               // ◄ NEW
			cards += `
<div class="sq-di-card ${recommended ? "sq-di-rec-on" : ""}" data-idx="${idx}">
	<div class="sq-ic-row1">
		<div class="sq-ic-num">${idx + 1}</div>
		<div class="sq-ic-item">
			<div class="sq-ic-name">${me.escapeAttr(item.item_name || item.item_code || "—")}</div>
			<div class="sq-ic-sub">${item.item_code ? me.escapeAttr(item.item_code) : ""}</div>
		</div>
		<div class="sq-ic-field" style="width:70px;">
			<label class="sq-ic-label">Qty</label>
			${editable ? `<input class="sq-di-qty sq-ic-input" type="number" min="1" step="1" value="${qty}" style="text-align:right;">` : `<div class="sq-ic-roval" style="text-align:right;">${qty.toLocaleString("en-IN")}</div>`}
		</div>
		<div class="sq-ic-field" style="width:80px;">
			<label class="sq-ic-label">UOM</label>
			<div class="sq-ic-roval">${me.escapeAttr(item.uom || item.stock_uom || "Nos")}</div>
		</div>
		<div class="sq-ic-field" style="width:140px;">
			<label class="sq-ic-label">Rate (₹)</label>
			${editable ? `<input class="sq-di-rate sq-ic-input" type="number" min="0" step="0.01" value="${rate}" style="text-align:right;">` : `<div class="sq-ic-roval" style="text-align:right;">₹${fmtINR(rate)}</div>`}
		</div>
		<div class="sq-ic-field" style="width:160px;">
			<label class="sq-ic-label">Amount (₹)</label>
			<div class="sq-ic-roval sq-ic-amt sq-di-amt" style="text-align:right;">₹${fmtINR(amt)}</div>
		</div>
 
		<!-- ◄ NEW: Recommended checkbox cell (margin-left:auto moved here from Desc) -->
		<div class="sq-ic-field" style="width:50px;align-items:center;margin-left:auto;">
			<label class="sq-ic-label">Rec.</label>
			${editable
					? `<div style="height:30px;display:flex;align-items:center;justify-content:center;"><input class="sq-di-rec" type="checkbox" data-idx="${idx}" ${recommended ? "checked" : ""} style="width:17px;height:17px;accent-color:#16a34a;cursor:pointer;margin:0;"></div>`
					: `<div style="height:30px;display:flex;align-items:center;justify-content:center;">${recommended ? '<i class="ti ti-circle-check" style="color:#16a34a;font-size:17px;"></i>' : '<span style="color:#cbd5e1;">—</span>'}</div>`}
		</div>
 
		<div class="sq-ic-field" style="width:34px;align-items:center;">
			<label class="sq-ic-label">Desc</label>
			<button class="sq-di-desc-btn ${hasDesc ? "has-desc" : ""}" data-idx="${idx}" type="button"><i class="ti ${hasDesc ? "ti-file-check" : "ti-file-text"}"></i></button>
		</div>
		${editable ? `
		<div class="sq-ic-field" style="width:34px;align-items:center;">
			<label class="sq-ic-label">&nbsp;</label>
			<button class="sq-di-del-btn" data-idx="${idx}" type="button"><i class="ti ti-trash"></i></button>
		</div>` : ""}
	</div>
</div>`;
		});
		$wrap.html(cards);

		me.$content.off("input.sqDIEdit", "#sqItemsTableBody .sq-di-qty, #sqItemsTableBody .sq-di-rate")
			.on("input.sqDIEdit", "#sqItemsTableBody .sq-di-qty, #sqItemsTableBody .sq-di-rate", (e) => {
				const $card = $(e.currentTarget).closest(".sq-di-card");
				const idx = parseInt($card.data("idx"));
				if (!Number.isFinite(idx) || !items[idx]) return;
				const q = parseFloat($card.find(".sq-di-qty").val()) || 0;
				const r = parseFloat($card.find(".sq-di-rate").val()) || 0;
				items[idx].qty = q; items[idx].rate = r; items[idx].amount = q * r;
				$card.find(".sq-di-amt").text("₹" + fmtINR(q * r));
				me.$content.find("#sqItemsSaveBar").css("display", "flex");
			});

		// ◄ NEW: Recommended toggle handler
		// me.$content.off("change.sqDIRec", "#sqItemsTableBody .sq-di-rec")
		// 	.on("change.sqDIRec", "#sqItemsTableBody .sq-di-rec", (e) => {
		// 		const idx = parseInt($(e.currentTarget).data("idx"));
		// 		if (!Number.isFinite(idx) || !items[idx]) return;
		// 		const on = $(e.currentTarget).prop("checked");
		// 		items[idx][REC_FIELD] = on ? 1 : 0;
		// 		const $card = $(e.currentTarget).closest(".sq-di-card");
		// 		$card.toggleClass("sq-di-rec-on", on);
		// 		// live-update the inline tag without a full re-render
		// 		const $name = $card.find(".sq-ic-name");
		// 		$name.find(".sq-rec-tag").remove();
		// 		if (on) $name.append(` <span class="sq-rec-tag" style="display:inline-flex;align-items:center;gap:3px;margin-left:6px;padding:1px 8px;border-radius:12px;background:rgba(22,163,74,0.12);color:#16a34a;font-size:9px;font-weight:700;letter-spacing:.03em;vertical-align:middle;"><i class="ti ti-star-filled" style="font-size:9px;"></i>RECOMMENDED</span>`);
		// 		me.$content.find("#sqItemsSaveBar").css("display", "flex");
		// 	});
		me.$content.off("change.sqDIRec", "#sqItemsTableBody .sq-di-rec")
			.on("change.sqDIRec", "#sqItemsTableBody .sq-di-rec", (e) => {
				const idx = parseInt($(e.currentTarget).data("idx"));
				if (!Number.isFinite(idx) || !items[idx]) return;
				items[idx][REC_FIELD] = $(e.currentTarget).prop("checked") ? 1 : 0;
				me.$content.find("#sqItemsSaveBar").css("display", "flex");
			});

		const totalQty = items.reduce((s, it) => s + Number(it.qty || 0), 0);
		this.$content.find("#sqItemsTotalQty").text(totalQty.toLocaleString("en-IN"));

		me.$content.off("click.sqDIDesc", "#sqItemsTableBody .sq-di-desc-btn")
			.on("click.sqDIDesc", "#sqItemsTableBody .sq-di-desc-btn", (e) => { e.stopPropagation(); me.openDetailDescEdit(parseInt($(e.currentTarget).data("idx"))); });

		me.$content.off("click.sqDIDel", "#sqItemsTableBody .sq-di-del-btn")
			.on("click.sqDIDel", "#sqItemsTableBody .sq-di-del-btn", (e) => {
				e.stopPropagation();
				const idx = parseInt($(e.currentTarget).data("idx"));
				const nm = (items[idx] && (items[idx].item_name || items[idx].item_code)) || `Item ${idx + 1}`;
				me._showDeleteConfirm(nm, () => me._deleteDetailItem(idx));
			});
	}

	saveDetailItems() {
		const me = this;
		const record = me.detailRecord || {};
		const editedItems = Array.isArray(record.items) ? record.items : [];
		frappe.call({
			method: "frappe.client.get",
			args: { doctype: "Supplier Quotation", name: record.name },
			callback: (r) => {
				const doc = r.message;
				if (!doc) return;
				const REC_FIELD = "recommended_";   // ← keep identical to injectDetailItems
				let netTotal = 0;
				doc.items.forEach((row, i) => {
					if (editedItems[i]) {
						row.qty = editedItems[i].qty;
						row.rate = editedItems[i].rate;
						row.amount = editedItems[i].qty * editedItems[i].rate;
						row.base_rate = editedItems[i].rate;
						row.base_amount = editedItems[i].qty * editedItems[i].rate;
						row.net_rate = editedItems[i].rate;
						row.net_amount = editedItems[i].qty * editedItems[i].rate;
						row[REC_FIELD] = editedItems[i][REC_FIELD] ? 1 : 0;   // ← must be here
					}
					netTotal += Number(row.amount || 0);
				});
				doc.total = doc.net_total = doc.base_total = doc.base_net_total = netTotal;
				let totalTax = 0;
				(doc.taxes || []).forEach(t => {
					if (t.charge_type === "On Net Total") {
						const amt = netTotal * Number(t.rate || 0) / 100;
						t.tax_amount = t.base_tax_amount = amt;
						totalTax += amt;
						t.total = t.base_total = netTotal + totalTax;
						t.tax_amount_after_discount_amount = amt;
						t.base_tax_amount_after_discount_amount = amt;
					}
				});
				doc.total_taxes_and_charges = doc.base_total_taxes_and_charges = totalTax;
				doc.grand_total = doc.base_grand_total = netTotal + totalTax;
				doc.rounded_total = doc.base_rounded_total = Math.round(netTotal + totalTax);
				frappe.call({
					method: "frappe.client.save",
					args: { doc },
					callback: (r2) => {
						if (r2.message) {
							me.detailRecord = r2.message;
							me.$content.find("#sqItemsSaveBar").hide();
							me.injectDetailItems();
							me.injectDetailFinancialsSummary();
							me.injectDetailHeader();
							frappe.show_alert({ message: "Updated.", indicator: "green" });
						}
					},
					error: () => frappe.show_alert({ message: "Save failed.", indicator: "red" }),
				});
			},
		});
	}

	_deleteDetailItem(idx) {
		const me = this;
		const record = me.detailRecord || {};
		frappe.call({
			method: "frappe.client.get",
			args: { doctype: "Supplier Quotation", name: record.name },
			callback: (r) => {
				const doc = r.message;
				if (!doc || !Array.isArray(doc.items) || !doc.items[idx]) return;
				doc.items.splice(idx, 1);
				frappe.call({
					method: "frappe.client.save",
					args: { doc },
					callback: (r2) => {
						if (r2.message) { me.detailRecord = r2.message; me.injectDetailItems(); me.injectDetailFinancialsSummary(); me.injectDetailHeader(); frappe.show_alert({ message: "Item removed.", indicator: "green" }); }
					},
					error: () => frappe.show_alert({ message: "Failed to remove item.", indicator: "red" }),
				});
			},
		});
	}

	openDetailDescEdit(idx) {
		const me = this;
		const record = me.detailRecord || {};
		const items = Array.isArray(record.items) ? record.items : [];
		const item = items[idx];
		if (!item) return;
		$("#sqDIDescOverlay").remove();
		const itemName = item.item_name || item.item_code || `Item ${idx + 1}`;
		const editable = Number(record.docstatus || 0) === 0;
		const $overlay = $(`
		<div id="sqDIDescOverlay" style="position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:9000;display:flex;align-items:center;justify-content:center;padding:20px;">
			<div style="background:#fff;border-radius:16px;width:100%;max-width:640px;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.18);">
				<div style="padding:16px 20px 12px;border-bottom:1px solid rgba(0,0,0,0.08);display:flex;align-items:center;justify-content:space-between;">
					<div><div style="font-size:15px;font-weight:700;color:#111827;display:flex;align-items:center;gap:8px;"><i class="ti ti-align-left" style="color:#4f46e5;"></i> ${editable ? "Edit" : "View"} Description</div>
						<div style="font-size:11px;color:#9ca3af;margin-top:2px;max-width:560px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${me.escapeAttr(itemName)}</div></div>
					<button id="sqDIDescClose" style="width:28px;height:28px;border-radius:50%;border:1px solid rgba(0,0,0,0.1);background:transparent;color:#9ca3af;cursor:pointer;font-size:14px;display:flex;align-items:center;justify-content:center;"><i class="ti ti-x"></i></button>
				</div>
				<div style="flex:1;overflow-y:auto;padding:16px 20px;"><div id="sqDIDescEditorHost"></div></div>
				<div style="padding:12px 20px;border-top:1px solid rgba(0,0,0,0.08);background:#f8fafc;display:flex;justify-content:flex-end;gap:8px;">
					<button id="sqDIDescCancel" style="padding:7px 16px;border-radius:6px;border:1px solid rgba(0,0,0,0.1);background:#fff;font-size:13px;cursor:pointer;color:#374151;">Close</button>
					${editable ? `<button id="sqDIDescSave" style="padding:7px 18px;border-radius:6px;border:none;background:#4f46e5;color:#fff;font-size:13px;font-weight:600;cursor:pointer;"><i class="ti ti-check" style="margin-right:4px;"></i> Save</button>` : ""}
				</div>
			</div>
		</div>`);
		$("body").append($overlay);
		const ctrl = frappe.ui.form.make_control({ parent: $overlay.find("#sqDIDescEditorHost").get(0), df: { fieldname: "sq_di_desc", fieldtype: "Text Editor", label: "" }, render_input: true });
		ctrl.set_value(item.description || "");
		if (!editable) try { ctrl.$input && ctrl.$input.attr("contenteditable", "false"); } catch (e) { }
		const close = () => $overlay.remove();
		$overlay.on("click", "#sqDIDescClose, #sqDIDescCancel", close);
		$overlay.on("click", (e) => { if ($(e.target).is($overlay)) close(); });
		$overlay.on("click", "#sqDIDescSave", () => {
			const newDesc = ctrl.get_value() || "";
			frappe.call({
				method: "frappe.client.get",
				args: { doctype: "Supplier Quotation", name: record.name },
				callback: (r) => {
					const doc = r.message;
					if (!doc || !Array.isArray(doc.items) || !doc.items[idx]) { close(); return; }
					doc.items[idx].description = newDesc;
					frappe.call({
						method: "frappe.client.save",
						args: { doc },
						callback: (r2) => {
							if (r2.message) { me.detailRecord = r2.message; me.injectDetailItems(); frappe.show_alert({ message: "Description updated.", indicator: "green" }); }
							close();
						},
						error: () => { frappe.show_alert({ message: "Failed to save.", indicator: "red" }); close(); },
					});
				},
			});
		});
	}

	injectDetailFinancialsSummary() {
		const me = this;
		const record = this.detailRecord || {};
		const toNum = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
		const fmt = n => me.formatCurrency(n);
		const subtotal = toNum(record.net_total || record.total);
		const tax = toNum(record.total_taxes_and_charges);
		const grand = toNum(record.grand_total || record.rounded_total);

		this.$content.find("#sqNetTotal").html(`<span class="currency">₹</span>${(subtotal).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
		this.$content.find("#sqTaxTotal").text(fmt(tax));
		this.$content.find("#sqGrandTotal").text(fmt(grand));
		this.$content.find("#sqSumSubtotal").text(fmt(subtotal));
		this.$content.find("#sqSumTax").text(fmt(tax));
		this.$content.find("#sqSumGrandTotal").text(fmt(grand));
	}

	// ─── PAYMENT SCHEDULE (read-only) ─────────────────────
	// ─── PAYMENT SCHEDULE (editable, with approval gate) ──
	injectPaymentSchedule() {
		const me = this;
		const repaintOnly = !!me._payRepaintOnly;
		me._payRepaintOnly = false;
		if (!repaintOnly) me._detailApprovalRow = undefined;
		const record = this.detailRecord || {};
		const $body = this.$content.find("#sqPaymentScheduleBody");
		if (!$body.length) return;
		this.$content.find("#sqPayTermsName").text(record.payment_terms_template || "");

		const grandTotal = Number(record.grand_total || record.rounded_total || 0);
		const combos = me._payComboConfig();
		const describe = (c) => {
			const parts = [];
			if (c.adv) parts.push(`Advance ${c.adv}%`);
			if (c.del) parts.push(`On Delivery ${c.del}%`);
			if (c.after) parts.push(`After Delivery ${c.after}%`);
			return parts.join(" / ");
		};

		if (me._detailPayCombo === undefined) me._detailPayCombo = "";
		if (me._detailPayDays === undefined) me._detailPayDays = 0;
		if (!repaintOnly) {
			me._paySched = (Array.isArray(record.payment_schedule) ? record.payment_schedule : []).map(p => ({
				description: p.description || p.payment_term || "",
				credit_days: Number(p.credit_days || 0),
				invoice_portion: Number(p.invoice_portion || 0),
				payment_amount: Number(p.payment_amount || 0),
			}));
		}

		// Prefer stored Custom Payment Terms grid if present
		const cpt = Array.isArray(me.detailRecord?.custom_payment_terms) ? me.detailRecord.custom_payment_terms : [];
		if (!repaintOnly && cpt.length) {
			const pctRow = cpt.find(r => String(r.type).toLowerCase() === "percentage") || {};
			const dayRow = cpt.find(r => String(r.type).toLowerCase() === "days") || {};
			const n = (x) => { const v = Number(x); return Number.isFinite(v) ? v : 0; };
			me._detailCustAdv = n(pctRow.advance);
			me._detailCustDel = n(pctRow.on_delivery);
			me._detailCustAfter = n(pctRow.after_delivery);
			me._detailDelDays = n(dayRow.on_delivery);
			me._detailPayDays = n(dayRow.after_delivery);
			const hit = Object.keys(combos).find(k => {
				const c = combos[k];
				if (c.custom) return false;
				return Number(c.adv) === me._detailCustAdv && Number(c.del) === me._detailCustDel && Number(c.after) === me._detailCustAfter;
			});
			me._detailPayCombo = hit || "custom";
			me._cptSeeded = true;
		} else if (!repaintOnly) {
			me._cptSeeded = false;
		}

		const matchCombo = () => {
			if (!me._paySched.length) return "";
			let adv = 0, del = 0, after = 0, delDays = 0, afterDays = 0;
			me._paySched.forEach(p => {
				const d = String(p.description || "").toLowerCase();
				if (d.includes("advance")) adv = p.invoice_portion;
				else if (d.includes("on delivery")) { del = p.invoice_portion; delDays = p.credit_days || 0; }
				else if (d.includes("after")) { after = p.invoice_portion; afterDays = p.credit_days || 0; }
			});
			const hit = Object.keys(combos).find(k => {
				const c = combos[k];
				if (c.custom) return false;
				return Number(c.adv) === Number(adv) && Number(c.del) === Number(del) && Number(c.after) === Number(after);
			});
			me._detailDelDays = delDays;
			me._detailPayDays = afterDays;
			me._detailCustAdv = adv; me._detailCustDel = del; me._detailCustAfter = after;
			return hit || (me._paySched.length ? "custom" : "");
		};
		if (!repaintOnly && !me._cptSeeded && (me._detailPayCombo === undefined || me._detailPayCombo === "")) {
			me._detailPayCombo = matchCombo();
		}

		const buildFromCombo = () => {
			const c = combos[me._detailPayCombo];
			if (!c) { me._paySched = []; return; }
			me._paySched = me._buildDetailPayMilestones(c, grandTotal).map(m => ({
				description: m.label, credit_days: Number(m.credit_days || 0),
				invoice_portion: m.portion, payment_amount: m.amount,
			}));
		};

		const renderSummary = () => {
			const fmt = n => me.formatCurrency(n);
			if (!me._paySched.length) {
				return `<div style="background:#f8fafc;border-radius:10px;padding:16px;text-align:center;color:#9ca3af;font-size:12px;">Select a payment combo to generate the schedule.</div>`;
			}
			const total = me._paySched.reduce((s, p) => s + Number(p.payment_amount || 0), 0);
			const count = me._paySched.length;
			const lines = me._paySched.map(p => `${me.escapeAttr(p.description)} · ${p.invoice_portion}%`).join("  ·  ");
			return `
				<div style="background:#f8fafc;border-radius:10px;padding:14px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;">
					<div style="min-width:0;">
						<div style="font-size:11px;font-weight:600;color:#9ca3af;text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px;">Payment Schedule</div>
						<div style="font-size:12px;color:#6b7280;white-space:normal;word-break:break-word;">${count} milestone${count !== 1 ? "s" : ""} · ${lines}</div>
					</div>
					<div style="text-align:right;flex-shrink:0;">
						<div style="font-size:22px;font-weight:700;color:#4f46e5;">${fmt(total)}</div>
						<div style="font-size:11px;color:#9ca3af;">grand total, incl. tax</div>
					</div>
				</div>`;
		};

		const isLockedForPaint = me._detailApprovalRow && me._detailApprovalRow.status === "Pending";
		const paint = () => {
			$body.html(`
				<div style="display:flex;align-items:center;gap:10px;margin-bottom:12px;flex-wrap:wrap;">
					<select id="sqPayComboDetail" class="sq-field-input" style="max-width:340px;height:38px;" ${isLockedForPaint ? "disabled" : ""}>
						<option value="">Choose payment combo…</option>
						${Object.keys(combos).map(k => {
				const label = combos[k].custom ? "Custom (enter manually)" : describe(combos[k]) + (combos[k].permission ? " (Approval)" : "");
				return `<option value="${k}" ${me._detailPayCombo === k ? "selected" : ""}>${me.escapeAttr(label)}</option>`;
			}).join("")}
					</select>
					${isLockedForPaint ? `<span style="font-size:11px;color:#d97706;font-weight:600;display:inline-flex;align-items:center;gap:4px;"><i class="ti ti-lock"></i> Locked — pending approval</span>` : ""}
				</div>
				<div id="sqPayTermsTableDetail" style="display:none;margin-bottom:14px;"></div>
				<div id="sqPaySchedSummary">${renderSummary()}</div>
				<div id="sqPaySaveBar" style="display:none;align-items:center;justify-content:space-between;padding:10px 0 0;margin-top:14px;border-top:1px solid rgba(0,0,0,0.06);">
					<span style="font-size:12px;color:#15803d;display:flex;align-items:center;gap:6px;"><i class="ti ti-pencil" style="font-size:13px;"></i> Payment terms have unsaved changes</span>
					<div style="display:flex;gap:8px;">
						<button id="sqPayDiscard" class="btn" type="button" style="height:30px;padding:0 12px;font-size:12px;">Discard</button>
						<button id="sqPaySave" class="btn btn-primary" type="button" style="height:30px;padding:0 14px;font-size:12px;background:#16a34a;border-color:#16a34a;display:flex;align-items:center;gap:5px;"><i class="ti ti-device-floppy" style="font-size:13px;"></i> Save Payment Terms</button>
					</div>
				</div>
			`);
		};

		paint();

		$body.off("change.sqPS", "#sqPayComboDetail").on("change.sqPS", "#sqPayComboDetail", (e) => {
			me._detailPayCombo = String($(e.currentTarget).val());
			me._detailCustAdv = 0; me._detailCustDel = 0; me._detailCustAfter = 0;
			me._detailDelDays = 0; me._detailPayDays = 0;
			buildFromCombo();
			paint();
			me.renderDetailPayTermsTable();
		});

		me.renderDetailPayTermsTable();

		$body.off("click.sqPS", "#sqPaySave").on("click.sqPS", "#sqPaySave", () => me._saveDetailPaymentSchedule());
		$body.off("click.sqPSd", "#sqPayDiscard").on("click.sqPSd", "#sqPayDiscard", () => me.injectPaymentSchedule());
	}

	_detailPayTermValues() {
		const me = this;
		const cfg = me._payComboConfig()[me._detailPayCombo] || {};
		const isCustom = !!cfg.custom;
		const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
		return {
			isCustom,
			permission: !!cfg.permission,
			adv: isCustom ? num(me._detailCustAdv) : num(cfg.adv),
			del: isCustom ? num(me._detailCustDel) : num(cfg.del),
			after: isCustom ? num(me._detailCustAfter) : num(cfg.after),
			delDays: num(me._detailDelDays, 0),
			afterDays: num(me._detailPayDays, 0),
		};
	}

	_detailPayNeedsApproval(v) {
		return false;
	}

	renderDetailPayTermsTable() {
		const me = this;
		const $box = me.$content.find("#sqPayTermsTableDetail");
		if (!$box.length) return;
		if (!me._detailPayCombo) { $box.hide().empty(); return; }
		const v = me._detailPayTermValues();
		const isCustom = v.isCustom;
		const record = me.detailRecord || {};
		const grand = Number(record.grand_total || record.rounded_total || 0);
		const isLocked = me._detailApprovalRow && me._detailApprovalRow.status === "Pending";

		const PCT_OPTS = [0, 25, 50, 75, 100];
		const DAY_OPTS = [0, 7, 15, 30, 45, 60];
		const fmt = n => "₹" + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

		const pctInput = (key, val) => (isCustom && !isLocked)
			? `<select class="sq-dpt-pct sq-field-input" data-pt="${key}" style="height:32px;text-align:center;width:84px;">
					${PCT_OPTS.map(o => `<option value="${o}" ${Number(val) === o ? "selected" : ""}>${o}%</option>`).join("")}
				</select>`
			: `<span style="font-size:14px;font-weight:500;">${val}%</span>`;

		const daysInput = (key, val, editable) => (editable && !isLocked)
			? `<select class="sq-dpt-days sq-field-input" data-pt="${key}" style="height:32px;text-align:center;width:74px;">
					${DAY_OPTS.map(o => `<option value="${o}" ${Number(val) === o ? "selected" : ""}>${o}</option>`).join("")}
				</select>`
			: `<span style="font-size:12px;color:#9ca3af;">${val || 0}</span>`;

		const total = Math.round(v.adv + v.del + v.after);
		const totalOk = total === 100;

		const row = (cfg) => {
			const active = cfg.pct > 0;
			const amt = grand * cfg.pct / 100;
			return `
			<div style="display:grid;grid-template-columns:36px 1fr 92px 84px 104px;align-items:center;gap:10px;padding:9px 12px;border:${active ? "2px solid #4f46e5" : "1px solid rgba(0,0,0,0.08)"};border-radius:10px;background:${active ? "#eef0fd" : "#fff"};">
				<div style="width:30px;height:30px;border-radius:8px;background:${active ? "#4f46e5" : "#f8fafc"};display:flex;align-items:center;justify-content:center;">
					<i class="ti ${cfg.icon}" style="font-size:15px;color:${active ? "#fff" : "#9ca3af"};"></i>
				</div>
				<div>
					<div style="font-size:13px;font-weight:600;color:${active ? "#3730a3" : "#111827"};">${cfg.label}</div>
					<div style="font-size:11px;color:${active ? "#4338ca" : "#9ca3af"};">${cfg.sub}</div>
				</div>
				<div style="text-align:center;">${pctInput(cfg.key, cfg.pct)}</div>
				<div style="text-align:center;">${daysInput(cfg.daysKey, cfg.days, cfg.daysEditable)}</div>
				<div style="text-align:right;font-size:13px;font-weight:${active ? "600" : "400"};color:${active ? "#4f46e5" : "#9ca3af"};">${fmt(amt)}</div>
			</div>`;
		};

		$box.html(`
			<div style="display:grid;grid-template-columns:36px 1fr 92px 84px 104px;gap:10px;padding:0 12px 6px;">
				<div></div>
				<div style="font-size:10px;color:#9ca3af;text-transform:uppercase;letter-spacing:.04em;">Milestone</div>
				<div style="font-size:10px;color:#9ca3af;text-transform:uppercase;letter-spacing:.04em;text-align:center;">Percent</div>
				<div style="font-size:10px;color:#9ca3af;text-transform:uppercase;letter-spacing:.04em;text-align:center;">Days</div>
				<div style="font-size:10px;color:#9ca3af;text-transform:uppercase;letter-spacing:.04em;text-align:right;">Amount</div>
			</div>
			<div style="display:flex;flex-direction:column;gap:8px;">
				${row({ key: "adv", daysKey: "advDays", label: "Advance", sub: "on order", icon: "ti-cash", pct: v.adv, days: 0, daysEditable: false })}
				${row({ key: "del", daysKey: "delDays", label: "On Delivery", sub: "at delivery", icon: "ti-truck-delivery", pct: v.del, days: v.delDays, daysEditable: v.del > 0 })}
				${row({ key: "after", daysKey: "afterDays", label: "After Delivery", sub: "post delivery", icon: "ti-calendar-due", pct: v.after, days: v.afterDays, daysEditable: v.after > 0 })}
			</div>
			<div style="display:flex;align-items:center;gap:10px;margin-top:12px;">
				<div style="flex:1;height:6px;border-radius:3px;background:#f1f5f9;overflow:hidden;">
					<div style="width:${Math.min(total, 100)}%;height:100%;background:${totalOk ? "#16a34a" : "#dc2626"};border-radius:3px;transition:width .2s;"></div>
				</div>
				<span style="font-size:12px;font-weight:600;color:${totalOk ? "#0f6e56" : "#dc2626"};white-space:nowrap;">
					${totalOk ? '<i class="ti ti-check" style="font-size:13px;vertical-align:-1px;"></i> ' : ""}Total ${total}%${totalOk ? "" : " — must equal 100%"}
				</span>
			</div>
			${me._detailPayNeedsApproval(v) ? me._renderDetailApprovalBox(v) : ""}
		`).show();

		if (me._detailPayNeedsApproval(v) && me._detailApprovalRow === undefined) {
			me._fetchDetailApproval();
		}
		me._bindDetailApprovalHandlers();

		$box.off("change.sqDPT", ".sq-dpt-pct").on("change.sqDPT", ".sq-dpt-pct", function () {
			if (isLocked) return;
			const key = $(this).data("pt"); const val = parseFloat(this.value) || 0;
			if (key === "adv") me._detailCustAdv = val;
			else if (key === "del") me._detailCustDel = val;
			else if (key === "after") me._detailCustAfter = val;
			me.renderDetailPayTermsTable();
			me._rebuildDetailScheduleFromTerms();
			me._markPayDirty();
		});
		$box.off("change.sqDPTd", ".sq-dpt-days").on("change.sqDPTd", ".sq-dpt-days", function () {
			if (isLocked) return;
			const key = $(this).data("pt"); const val = parseInt(this.value) || 0;
			if (key === "delDays") me._detailDelDays = val;
			else if (key === "afterDays") me._detailPayDays = val;
			me.renderDetailPayTermsTable();
			me._rebuildDetailScheduleFromTerms();
			me._markPayDirty();
		});
	}

	_markPayDirty() {
		this.$content.find("#sqPaySaveBar").css("display", "flex");
	}

	_rebuildDetailScheduleFromTerms() {
		const me = this;
		const v = me._detailPayTermValues();
		const record = me.detailRecord || {};
		const grandTotal = Number(record.grand_total || record.rounded_total || 0);
		const out = [];
		let cumDays = 0;
		if (v.adv) out.push({ description: "Advance", credit_days: 0, invoice_portion: v.adv, payment_amount: grandTotal * v.adv / 100 });
		if (v.del) { cumDays = v.delDays; out.push({ description: `On Delivery${v.delDays ? ` (${v.delDays} days)` : ""}`, credit_days: cumDays, invoice_portion: v.del, payment_amount: grandTotal * v.del / 100 }); }
		if (v.after) { cumDays += v.afterDays; out.push({ description: `After Delivery (${v.afterDays} days)`, credit_days: cumDays, invoice_portion: v.after, payment_amount: grandTotal * v.after / 100 }); }
		me._paySched = out;
		me._payRepaintOnly = true;
		me.injectPaymentSchedule();
	}

	_saveDetailPaymentSchedule() {
		const me = this;
		const record = me.detailRecord || {};
		if (!record.name) return;

		const total = me._paySched.reduce((s, p) => s + Number(p.invoice_portion || 0), 0);
		if (Math.round(total) !== 100) {
			frappe.msgprint(`Payment portions must total 100%. Currently ${total}%.`);
			return;
		}

		frappe.call({
			method: "frappe.client.get",
			args: { doctype: "Supplier Quotation", name: record.name },
			callback: (r) => {
				const doc = r.message;
				if (!doc) return;
				doc.payment_schedule = me._paySched.map(p => ({
					description: p.description,
					invoice_portion: p.invoice_portion,
					credit_days: p.credit_days,
					payment_amount: p.payment_amount,
					due_date_based_on: "Day(s) after invoice date",
					due_date: frappe.datetime.add_days(frappe.datetime.now_date(), Number(p.credit_days || 0)),
				}));
				const dv = me._detailPayTermValues();
				doc.custom_payment_terms = [
					{ type: "Percentage", advance: String(dv.adv), on_delivery: String(dv.del), after_delivery: String(dv.after) },
					{ type: "Days", advance: "0", on_delivery: String(dv.delDays || 0), after_delivery: String(dv.afterDays || 0) },
				];

				const seenDates = {};
				for (const row of doc.payment_schedule) {
					const d = String(row.due_date || "");
					if (seenDates[d]) {
						frappe.msgprint(`Two payment milestones fall on the same due date (${d}). Enter different days so each milestone has its own date.`);
						return;
					}
					seenDates[d] = true;
				}

				frappe.call({
					method: "frappe.client.save",
					args: { doc },
					callback: (r2) => {
						if (r2.message) {
							me.detailRecord = r2.message;
							me.injectPaymentSchedule();
							frappe.show_alert({ message: "Payment terms updated.", indicator: "green" });
						}
					},
					error: () => frappe.show_alert({ message: "Save failed (field may be locked on a submitted doc).", indicator: "red" }),
				});
			},
		});
	}

	// ── Approval box + handlers ─────────────────────────────
	_renderDetailApprovalBox(v) {
		const me = this;
		const row = me._detailApprovalRow;

		if (row && row.status === "Pending") {
			const isRequester = row.requested_by === frappe.session.user;
			const withdrawBtn = isRequester ? `
				<button id="sqWithdrawBtn" type="button" style="margin-top:10px;padding:6px 14px;border-radius:6px;border:1px solid rgba(0,0,0,0.12);background:#fff;color:#374151;font-size:12px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:5px;">
					<i class="ti ti-x"></i> Withdraw Request
				</button>` : "";
			return `
			<div id="sqDetailPayApprovalWrap" style="margin-top:16px;background:rgba(217,119,6,0.06);border:1px solid rgba(217,119,6,0.25);border-radius:10px;padding:12px 14px;">
				<div style="display:flex;align-items:center;gap:8px;">
					<i class="ti ti-clock-hour-4" style="color:#d97706;font-size:16px;"></i>
					<div style="font-size:12px;font-weight:600;color:#92400e;">
						Awaiting approval — requested by ${me.escapeAttr(row.requested_by)} on ${me.formatDate(row.requested_on)}
					</div>
				</div>
				<div style="font-size:11px;color:#b45309;margin-top:6px;">
					Requested: Advance ${row.requested_advance_pct}% · On Delivery ${row.requested_on_delivery_pct}% (${row.requested_on_delivery_days || 0}d) · After Delivery ${row.requested_after_delivery_pct}% (${row.requested_after_delivery_days || 0}d)
				</div>
				${withdrawBtn}
			</div>`;
		}

		if (row && row.status === "Approved") {
			return `
			<div id="sqDetailPayApprovalWrap" style="margin-top:16px;background:rgba(22,163,74,0.06);border:1px solid rgba(22,163,74,0.25);border-radius:10px;padding:12px 14px;">
				<div style="display:flex;align-items:center;gap:8px;">
					<i class="ti ti-circle-check" style="color:#16a34a;font-size:16px;"></i>
					<div style="font-size:12px;font-weight:600;color:#0f6e56;">
						Approved by ${me.escapeAttr(row.approved_by)} on ${me.formatDate(row.approved_on)}
					</div>
				</div>
			</div>`;
		}

		return `
		<div id="sqDetailPayApprovalWrap" style="margin-top:16px;background:rgba(217,119,6,0.06);border:1px solid rgba(217,119,6,0.25);border-radius:10px;padding:12px 14px;">
			<div style="display:flex;align-items:flex-start;gap:8px;">
				<i class="ti ti-alert-triangle" style="color:#d97706;font-size:16px;margin-top:1px;"></i>
				<div style="flex:1;">
					<div style="font-size:12px;font-weight:600;color:#92400e;">This payment split requires approval</div>
					<div style="font-size:11px;color:#b45309;margin-top:2px;">Send a request — status, submit, and PDF are blocked until it's approved.</div>
					<button id="sqDetailPayRequestBtn" type="button" style="margin-top:10px;padding:6px 14px;border-radius:6px;border:none;background:#d97706;color:#fff;font-size:12px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:5px;">
						<i class="ti ti-send"></i> Request Approval
					</button>
				</div>
			</div>
		</div>`;
	}

	_bindDetailApprovalHandlers() {
		const me = this;
		me.$content.off("click.sqApprove", "#sqDetailPayRequestBtn")
			.on("click.sqApprove", "#sqDetailPayRequestBtn", () => me._submitApprovalRequest());
		me.$content.off("click.sqApprove", "#sqApproveBtn")
			.on("click.sqApprove", "#sqApproveBtn", () => me._approvePaymentRequest());
		me.$content.off("click.sqApprove", "#sqRejectBtn")
			.on("click.sqApprove", "#sqRejectBtn", () => me._rejectPaymentRequest());
		me.$content.off("click.sqApprove", "#sqWithdrawBtn")
			.on("click.sqApprove", "#sqWithdrawBtn", () => me._withdrawPaymentRequest());
	}

	_fetchDetailApproval() {
		this._detailApprovalRow = null;
	}

	_submitApprovalRequest() {
		frappe.show_alert({ message: "Approval workflow is not applicable to Supplier Quotations.", indicator: "orange" });
	}

	_approvePaymentRequest() {
		const me = this;
		const row = me._detailApprovalRow;
		if (!row || !row.name) return;
		frappe.call({
			method: "frappe.client.set_value",
			args: {
				doctype: "Payment Terms Approval",
				name: row.name,
				fieldname: {
					status: "Approved",
					approved_advance_pct: row.requested_advance_pct,
					approved_on_delivery_pct: row.requested_on_delivery_pct,
					approved_after_delivery_pct: row.requested_after_delivery_pct,
					approved_on_delivery_days: row.requested_on_delivery_days,
					approved_after_delivery_days: row.requested_after_delivery_days,
				},
			},
			callback: (r) => {
				if (r.message) {
					frappe.show_alert({ message: "Payment terms approved.", indicator: "green" });
					me._detailApprovalRow = undefined;
					me.fetchDetailRecord(me.detailRecord.name).then(() => {
						me.injectDetailHeader();
						me.injectPaymentSchedule();
					});
				}
			},
			error: () => frappe.show_alert({ message: "Failed to approve. You may not have permission.", indicator: "red" }),
		});
	}

	_rejectPaymentRequest() {
		const me = this;
		const row = me._detailApprovalRow;
		if (!row || !row.name) return;
		frappe.confirm("Reject this payment terms request?", () => {
			frappe.call({
				method: "frappe.client.set_value",
				args: { doctype: "Payment Terms Approval", name: row.name, fieldname: "status", value: "Rejected" },
				callback: (r) => {
					if (r.message) {
						frappe.show_alert({ message: "Request rejected.", indicator: "orange" });
						me._detailApprovalRow = undefined;
						me._fetchDetailApproval();
					}
				},
				error: () => frappe.show_alert({ message: "Failed to reject.", indicator: "red" }),
			});
		});
	}

	_withdrawPaymentRequest() {
		const me = this;
		const row = me._detailApprovalRow;
		if (!row || !row.name) return;
		frappe.confirm("Withdraw this approval request? You'll be able to edit the payment terms again.", () => {
			frappe.call({
				method: "frappe.client.set_value",
				args: { doctype: "Payment Terms Approval", name: row.name, fieldname: "status", value: "Withdrawn" },
				callback: (r) => {
					if (r.message) {
						frappe.show_alert({ message: "Request withdrawn. You can edit the payment terms now.", indicator: "blue" });
						me._detailApprovalRow = undefined;
						me._fetchDetailApproval();
						me.injectPaymentSchedule();
					}
				},
				error: () => frappe.show_alert({ message: "Failed to withdraw request.", indicator: "red" }),
			});
		});
	}

	// milestones for a fixed combo, keyed off delDays/afterDays like the wizard
	_buildDetailPayMilestones(c, grandTotal) {
		const me = this;
		const out = [];
		let cumulativeDays = 0;
		if (c.adv) out.push({ label: "Advance", portion: c.adv, credit_days: 0, amount: grandTotal * c.adv / 100 });
		if (c.del) {
			const delDays = Number(me._detailDelDays != null ? me._detailDelDays : 0);
			cumulativeDays = delDays;
			out.push({ label: `On Delivery${delDays ? ` (${delDays} days)` : ""}`, portion: c.del, credit_days: cumulativeDays, amount: grandTotal * c.del / 100 });
		}
		if (c.after) {
			const days = Number(me._detailPayDays || 0);
			cumulativeDays += days;
			out.push({ label: `After Delivery (${days} days)`, portion: c.after, credit_days: cumulativeDays, amount: grandTotal * c.after / 100 });
		}
		return out;
	}

	// ─── CONNECTIONS → Purchase Orders ────────────────────
	injectConnections() {
		const me = this;
		const record = me.detailRecord || {};
		const $card = me.$content.find("#sqConnectionsCard");
		if (Number(record.docstatus || 0) !== 1) { $card.hide(); return; }
		$card.show();
		frappe.call({
			method: "frappe.client.get_list",
			args: {
				doctype: "Purchase Order Item",
				filters: [["Purchase Order Item", "supplier_quotation", "=", record.name]],
				fields: ["parent"], limit_page_length: 200,
			},
			callback: (r) => {
				const pos = Array.from(new Set((r.message || []).map(x => x.parent).filter(Boolean)));
				me._renderConnections({ po: pos });
			},
			error: () => me._renderConnections({ po: [] }),
		});
	}

	_renderConnections(results) {
		const me = this;
		const $body = me.$content.find("#sqConnectionsBody");
		const group = (label, icon, color, names) => {
			if (!names.length) return "";
			const chips = names.map(n => `
				<div class="sq-conn-chip" data-name="${me.escapeAttr(n)}" style="display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border:1px solid rgba(0,0,0,0.1);border-radius:8px;background:#fff;cursor:pointer;font-size:12px;font-weight:600;color:#111827;">
					<i class="ti ${icon}" style="color:${color};font-size:14px;"></i> ${me.escapeAttr(n)}
				</div>`).join("");
			return `<div><div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#9ca3af;margin-bottom:8px;">${label} <span style="color:#cbd5e1;">(${names.length})</span></div><div style="display:flex;flex-wrap:wrap;gap:8px;">${chips}</div></div>`;
		};
		const html = group("Purchase Orders", "ti-clipboard-check", "#16a34a", results.po) ||
			`<div style="padding:16px;text-align:center;color:#9ca3af;font-size:12px;">No linked documents yet.</div>`;
		$body.html(html);
		$body.off("click.sqConn", ".sq-conn-chip").on("click.sqConn", ".sq-conn-chip", function () {
			frappe.set_route("Form", "Purchase Order", $(this).data("name"));
		});
	}

	// ─── ACTIVITY (Comments) + ATTACHMENTS ────────────────
	injectDetailActivities() {
		const me = this;
		const $list = this.$content.find("#activityList");
		if (!$list.length) return;
		$list.empty();

		if (!this.detailActivities.length) {
			$list.html('<div style="padding:20px;text-align:center;color:#9ca3af;font-size:12px;">No activities yet</div>');
			return;
		}

		const iconMap = { Note: "ti-notes", Call: "ti-phone", Appointment: "ti-calendar-event", Task: "ti-checklist", Comment: "ti-message-circle" };
		const colorMap = { Note: "#4f46e5", Call: "#16a34a", Appointment: "#d97706", Task: "#dc2626", Comment: "#7c3aed" };

		this.detailActivities.forEach((a) => {
			const icon = iconMap[a.type] || "ti-notes";
			const color = colorMap[a.type] || "#9ca3af";
			const hasEdit = ["Note", "Call", "Appointment", "Task"].includes(a.type);
			$list.append(`
			<div class="act-item" data-tab="${a.tab}" data-status="${a.status}"
				style="display:flex;align-items:flex-start;gap:12px;padding:12px 16px;border-bottom:1px solid rgba(0,0,0,0.05);">
				<div style="width:30px;height:30px;border-radius:8px;background:${color}15;color:${color};display:flex;align-items:center;justify-content:center;font-size:14px;flex-shrink:0;margin-top:1px;">
					<i class="ti ${icon}"></i>
				</div>
				<div style="flex:1;min-width:0;">
					<div style="font-size:13px;color:#111827;line-height:1.5;word-break:break-word;text-align:left;white-space:pre-wrap;display:flex;align-items:flex-start;">
						<span>${me.escapeAttr(a.title)}</span>
						${hasEdit ? `<span style="display:inline-flex;align-items:center;gap:4px;margin-left:6px;vertical-align:middle;"><button class="sq-act-edit" data-act-type="${a.type}" data-act-id="${me.escapeAttr(a.id)}" title="Edit" style="border:none;background:transparent;color:#4f46e5;cursor:pointer;padding:2px;display:inline-flex;"><i class="ti ti-pencil" style="font-size:13px;"></i></button></span>` : ""}
					</div>
					<div style="font-size:11px;color:#9ca3af;margin-top:3px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
						<span>${me.escapeAttr(a.owner)}</span><span>·</span><span>${a.created}</span>
						${a.meta ? `<span>·</span><span style="color:#374151;">${me.escapeAttr(a.meta)}</span>` : ""}
					</div>
				</div>
				<span style="font-size:10px;font-weight:600;padding:2px 8px;border-radius:10px;background:${color}15;color:${color};white-space:nowrap;">${me.escapeAttr(a.type)}</span>
			</div>`);
		});

		$list.off("click.sqActEdit", ".sq-act-edit").on("click.sqActEdit", ".sq-act-edit", function (e) {
			e.preventDefault();
			e.stopPropagation();
			me._openActivityEditModal($(this).data("actType"), $(this).data("actId"));
		});

		this.applyFilter();
	}

	injectDetailAttachments() {
		const me = this;
		const $list = this.$content.find("#sqAttFileList");
		if (!$list.length) return;
		const extIcon = (name) => {
			const ext = (name || "").split(".").pop().toLowerCase();
			return { pdf: "ti-file-type-pdf", doc: "ti-file-type-doc", docx: "ti-file-type-doc", xls: "ti-file-spreadsheet", xlsx: "ti-file-spreadsheet", png: "ti-photo", jpg: "ti-photo", jpeg: "ti-photo" }[ext] || "ti-file";
		};
		const fmtSize = (b) => { if (!b) return ""; if (b < 1024) return `${b} B`; if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`; return `${(b / 1048576).toFixed(1)} MB`; };
		const renderFiles = () => {
			if (!me.detailAttachments.length) { $list.html(`<div style="text-align:center;padding:8px;font-size:12px;color:#9ca3af;">No attachments yet</div>`); return; }
			$list.html(me.detailAttachments.map(f => `
				<div style="display:flex;align-items:center;gap:10px;padding:8px 10px;background:#f8fafc;border:1px solid rgba(0,0,0,0.07);border-radius:8px;">
					<i class="ti ${extIcon(f.name)}" style="font-size:20px;color:#4f46e5;flex-shrink:0;"></i>
					<div style="flex:1;min-width:0;">
						<a href="${me.escapeAttr(f.url)}" target="_blank" style="font-size:12px;font-weight:600;color:#111827;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block;text-decoration:none;">${me.escapeAttr(f.name)}</a>
						<div style="font-size:10px;color:#9ca3af;margin-top:1px;">${fmtSize(f.size)}${f.size ? " · " : ""}${me.escapeAttr(f.owner)} · ${f.created}</div>
						${f.description ? `<div style="font-size:11px;color:#374151;margin-top:3px;font-style:italic;">${me.escapeAttr(f.description)}</div>` : ""}
					</div>
					<a href="${me.escapeAttr(f.url)}" download="${me.escapeAttr(f.name)}" style="width:26px;height:26px;border-radius:6px;border:1px solid rgba(0,0,0,0.1);background:#fff;display:flex;align-items:center;justify-content:center;color:#6b7280;text-decoration:none;flex-shrink:0;" title="Download"><i class="ti ti-download" style="font-size:13px;"></i></a>
				</div>`).join(""));
		};
		renderFiles();
		this.$content.off("click.sqAtt", "#sqAttUploadZone").on("click.sqAtt", "#sqAttUploadZone", () => {
			const record = me.detailRecord || me.selectedRecord;
			if (!record?.name) return;
			const description = me.$content.find("#sqAttDescription").val().trim();
			new frappe.ui.FileUploader({
				doctype: "Supplier Quotation", docname: record.name,
				on_success: (file) => {
					if (description && file.name) {
						frappe.call({ method: "frappe.client.insert", args: { doc: { doctype: "Comment", comment_type: "Info", reference_doctype: "File", reference_name: file.name, content: description } } });
					}
					me.detailAttachments.unshift({ id: file.name, name: file.file_name || file.name, url: file.file_url || "", size: file.file_size || 0, owner: frappe.session.user, created: "Just now", description });
					me.$content.find("#sqAttDescription").val("");
					renderFiles();
					frappe.show_alert({ message: "File uploaded!", indicator: "green" });
				},
			});
		});
	}

	// ─── ACTIVITY TABS (Comments | Attachments) ───────────
	bindActivityFilters() {
		const me = this;
		const $tabs = this.$content.find("#actTabs");
		const $filter = this.$content.find("#actFilter");
		const $actHeader = $tabs.closest(".card");

		$actHeader.off("click.sqTab", ".act-tab").on("click.sqTab", ".act-tab", (e) => {
			const tab = String($(e.currentTarget).data("tab") || "notes");
			$actHeader.find(".act-tab").removeClass("active");
			$(e.currentTarget).addClass("active");
			me.activeTab = tab;
			me.applyFilter();
		});

		$filter.off("click.sq", ".act-filter").on("click.sq", ".act-filter", (e) => {
			const $f = $(e.currentTarget);
			$filter.find(".act-filter").css({ background: "#f1f5f9", color: "#6b7280", border: "1px solid rgba(0,0,0,0.08)" });
			$f.css({ background: "rgba(79,70,229,0.1)", color: "#4f46e5", border: "1px solid rgba(79,70,229,0.2)" });
			me.activeFilter = String($f.data("filter") || "all");
			me.applyFilter();
		});

		// sync the active TAB highlight on render
		$actHeader.find(".act-tab").removeClass("active");
		$actHeader.find(`.act-tab[data-tab="${me.activeTab}"]`).addClass("active");

		// sync the active FILTER pill highlight on render (Scheduled by default)
		$filter.find(".act-filter").css({ background: "#f1f5f9", color: "#6b7280", border: "1px solid rgba(0,0,0,0.08)" });
		$filter.find(`.act-filter[data-filter="${me.activeFilter}"]`)
			.css({ background: "rgba(79,70,229,0.1)", color: "#4f46e5", border: "1px solid rgba(79,70,229,0.2)" });

		this.applyFilter();
	}

	applyFilter() {
		if (!this.activeFilter) this.activeFilter = "scheduled";
		const isAttach = this.activeTab === "attachments";
		const isActivity = this.activeTab === "activity";

		this.$content.find("#activityList").toggle(!isAttach);
		this.$content.find("#attachmentsPanel").toggleClass("hidden", !isAttach).toggle(isAttach);
		this.$content.find("#actFilter").toggle(isActivity || this.activeTab === "calls" || this.activeTab === "appointments" || this.activeTab === "tasks");
		this.$content.find("#actBottom").toggle(!isAttach);

		if (!isAttach) {
			this.$content.find("#activityList .act-item").each((_, item) => {
				const $item = $(item);
				const tabOk = isActivity || $item.data("tab") === this.activeTab;
				const isNoteOrComment = (this.activeTab === "notes" || this.activeTab === "comments");
				const filtOk = isNoteOrComment || this.activeFilter === "all" || $item.data("status") === this.activeFilter;
				$item.css("display", tabOk && filtOk ? "flex" : "none");
			});
		}

		this.closeAllInputs();
		this.renderBottomBtn();
	}

	renderBottomBtn() {
		const cfg = this.tabConfig[this.activeTab];
		const $bottom = this.$content.find("#actBottom");
		if (!cfg || !cfg.label) { $bottom.empty(); return; }
		$bottom.html(`<button class="add-btn" type="button" data-toggle-input="${this.activeTab}"><i class="ti ${cfg.icon}"></i> ${cfg.label}</button>`);
	}

	closeAllInputs() { this.$content.find(".act-input-area").addClass("hidden").hide(); }

	setPageTitle() {
		const record = this.detailRecord || this.selectedRecord;
		if (!record) { document.title = "Supplier Quotations"; this.page.set_title("Supplier Quotations"); return; }
		const supplierName = this.$content.find(".customer-name").text().trim();
		document.title = supplierName ? `Supplier Quotation — ${supplierName}` : "Supplier Quotation Detail";
		this.page.set_title("");
		$(this.wrapper).find(".page-head").css("display", "none");
	}

	// ─── DELETE CONFIRM ───────────────────────────────────
	_showDeleteConfirm(itemName, onConfirm) {
		$("#sqDelConfirmOverlay").remove();
		const $overlay = $(`
		<div id="sqDelConfirmOverlay" style="position:fixed;inset:0;background:rgba(0,0,0,0.4);z-index:9100;display:flex;align-items:center;justify-content:center;padding:20px;">
			<div style="background:#fff;border-radius:16px;width:100%;max-width:380px;box-shadow:0 24px 64px rgba(0,0,0,0.18);overflow:hidden;">
				<div style="padding:24px 24px 0;text-align:center;">
					<div style="width:52px;height:52px;border-radius:50%;background:rgba(220,38,38,0.08);border:2px solid rgba(220,38,38,0.15);display:flex;align-items:center;justify-content:center;margin:0 auto 14px;"><i class="ti ti-trash" style="font-size:22px;color:#dc2626;"></i></div>
					<div style="font-size:16px;font-weight:700;color:#111827;margin-bottom:8px;">Remove Item?</div>
					<div style="font-size:13px;color:#6b7280;line-height:1.6;">Are you sure you want to remove<br><strong style="color:#111827;">${this.escapeAttr(itemName)}</strong>?</div>
				</div>
				<div style="display:flex;gap:10px;padding:20px 24px 24px;">
					<button id="sqDelCancel" style="flex:1;height:38px;border-radius:8px;border:1px solid rgba(0,0,0,0.12);background:#f7f8fa;color:#374151;font-size:13px;cursor:pointer;">Cancel</button>
					<button id="sqDelConfirm" style="flex:1;height:38px;border-radius:8px;border:none;background:#dc2626;color:#fff;font-size:13px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;"><i class="ti ti-trash" style="font-size:14px;"></i> Remove</button>
				</div>
			</div>
		</div>`);
		$("body").append($overlay);
		const close = () => $overlay.remove();
		$overlay.on("click", "#sqDelCancel", close);
		$overlay.on("click", "#sqDelConfirm", () => { close(); onConfirm(); });
		$overlay.on("click", (e) => { if ($(e.target).is($overlay)) close(); });
	}

	// ─── PDF PREVIEW ──────────────────────────────────────
	openPdfPreview() {
		const record = this.detailRecord || this.selectedRecord;
		if (!record?.name) return;
		this._showPdfPreviewModal(record.name);
	}

	_showPdfPreviewModal(docname) {
		const me = this;
		$("#sqPdfPreviewOverlay").remove();
		const printUrl = `/printview?doctype=Supplier%20Quotation&name=${encodeURIComponent(docname)}&trigger_print=0`;
		const $overlay = $(`
		<div id="sqPdfPreviewOverlay" style="position:fixed;inset:0;background:rgba(0,0,0,0.55);z-index:9000;display:flex;align-items:center;justify-content:center;padding:20px;">
			<div style="background:#fff;border-radius:14px;width:100%;max-width:880px;height:92vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.28);overflow:hidden;">
				<div style="padding:14px 20px;border-bottom:1px solid rgba(0,0,0,0.08);display:flex;align-items:center;justify-content:space-between;flex-shrink:0;">
					<div style="font-size:15px;font-weight:700;color:#111827;display:flex;align-items:center;gap:8px;"><i class="ti ti-file-type-pdf" style="color:#dc2626;"></i> ${me.escapeAttr(docname)}</div>
					<div style="display:flex;gap:8px;align-items:center;">
						<button id="sqPdfPrint" style="padding:8px 18px;border-radius:6px;border:none;background:#4f46e5;color:#fff;font-size:13px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:5px;"><i class="ti ti-printer"></i> Print</button>
						<button id="sqPdfClose" style="width:32px;height:32px;border-radius:6px;border:1px solid rgba(0,0,0,0.1);background:#fff;color:#6b7280;cursor:pointer;display:flex;align-items:center;justify-content:center;"><i class="ti ti-x"></i></button>
					</div>
				</div>
				<div style="flex:1;background:#525659;position:relative;">
					<div id="sqPdfLoading" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#cbd5e1;font-size:13px;"><i class="ti ti-loader-2" style="font-size:22px;margin-right:8px;"></i> Loading preview…</div>
					<iframe id="sqPdfFrame" src="${printUrl}" style="width:100%;height:100%;border:none;position:relative;z-index:1;" onload="(function(f){var l=document.getElementById('sqPdfLoading');if(l)l.style.display='none';try{var doc=f.contentDocument||f.contentWindow.document;var st=doc.createElement('style');st.innerHTML='.action-banner{display:none !important;}';doc.head.appendChild(st);}catch(e){}})(this)"></iframe>
				</div>
			</div>
		</div>`);
		$("body").append($overlay);
		const close = () => $overlay.remove();
		$overlay.on("click", "#sqPdfClose", close);
		$overlay.on("click", (e) => { if ($(e.target).is($overlay)) close(); });
		$overlay.on("click", "#sqPdfPrint", () => {
			const frame = $overlay.find("#sqPdfFrame").get(0);
			if (frame && frame.contentWindow) { frame.contentWindow.focus(); frame.contentWindow.print(); }
		});
	}

	// ─── DETAIL BINDINGS (.sqD) ───────────────────────────
	bindDetailActions() {
		const me = this;
		this.$content.off("click.sqD");

		this.$content.on("click.sqD", ".sq-back-btn", () => frappe.set_route("supplier-quote-list"));

		this.$content.on("click.sqD", "#sqBtnOpenFrappe", () => {
			const record = me.detailRecord || me.selectedRecord;
			if (record?.name) frappe.set_route("Form", "Supplier Quotation", record.name);
		});

		this.$content.on("click.sqD", "#sqSaveItemsBtn", () => me.saveDetailItems());

		this.$content.on("click.sqD", "#sqBtnPdf", () => me.openPdfPreview());

		// Submit
		this.$content.on("click.sqD", "#sqBtnSubmit", () => {
			const record = me.detailRecord || me.selectedRecord;
			if (!record?.name) return;
			frappe.confirm("Submit this supplier quotation? Items can't be edited after submission.", () => {
				frappe.call({
					method: "frappe.client.submit",
					args: { doc: { ...me.detailRecord, docstatus: 1 } },
					callback: (r) => {
						if (r.message) { me.detailRecord = r.message; frappe.show_alert({ message: "Submitted!", indicator: "green" }); me.renderDetailView(); }
					},
					error: () => frappe.show_alert({ message: "Submit failed.", indicator: "red" }),
				});
			});
		});

		// Create Purchase Order (standard ERPNext mapper)
		this.$content.on("click.sqD", "#sqBtnCreatePo", () => {
			const record = me.detailRecord;
			if (!record?.name) return;
			frappe.model.open_mapped_doc({
				method: "erpnext.buying.doctype.supplier_quotation.supplier_quotation.make_purchase_order",
				source_name: record.name,
			});
		});

		// Connections dropdown
		this.$content.on("click.sqD", "#sqBtnConnections", (e) => {
			e.stopPropagation();
			const record = me.detailRecord;
			if (!record?.name) return;
			frappe.call({
				method: "frappe.client.get_list",
				args: { doctype: "Purchase Order Item", filters: [["Purchase Order Item", "supplier_quotation", "=", record.name]], fields: ["parent"], limit_page_length: 200 },
				callback: (r) => {
					const pos = Array.from(new Set((r.message || []).map(x => x.parent).filter(Boolean)));
					me._openConnectionsDropdown(e.currentTarget, pos);
				},
				error: () => me._openConnectionsDropdown(e.currentTarget, []),
			});
		});

		// Toggle comment input
		// Toggle input panels (Notes/Calls/Appointments/Tasks/Comments)
		this.$content.on("click.sqD", "[data-toggle-input]", (e) => {
			const tab = String($(e.currentTarget).data("toggleInput") || "");
			const cfg = this.tabConfig[tab]; if (!cfg?.inputId) return;
			const $el = me.$content.find(`#${cfg.inputId}`);
			const open = $el.is(":visible");
			me.closeAllInputs();
			if (!open) {
				$el.removeClass("hidden").show();
				$el.find("textarea,input:not([readonly])").first().focus();

				const record = me.detailRecord || me.selectedRecord;
				const supDocname = record?.supplier || me.selectedRecord?.party || "";
				const supLabel = record?.supplier_name || supDocname || "";

				if (tab === "calls") {
					const today = new Date().toISOString().split("T")[0];
					const now = new Date().toTimeString().slice(0, 5);
					if (!me.$content.find("#callStartDate").val()) me.$content.find("#callStartDate").val(today);
					if (!me.$content.find("#callStartTime").val()) me.$content.find("#callStartTime").val(now);
					if (!me.$content.find("#callEndDate").val()) me.$content.find("#callEndDate").val(today);
					me.$content.find("#callRelatedTo").val(supLabel).attr("data-docname", supDocname);

					me._callContact = null;
					me._createContactField(me.$content.find("#callContactHost"), supDocname, "act-input").then((field) => {
						me._callContact = field;
						field.set(record?.contact_person, record?.contact_display);
					});

					const quotationId = record?.quotation_id || "";
					me._callSP = null;
					me.$content.find("#callSalesTeam").val("").removeAttr("data-docname");
					if (quotationId) {
						frappe.call({
							method: "frappe.client.get",
							args: { doctype: "Quotation", name: quotationId },
							callback: (r) => {
								const team = (r.message && r.message.sales_team) || [];
								const sp = team[0];
								if (!sp) return;
								const spName = sp.sales_person_name || sp.sales_person;
								me.$content.find("#callSalesTeam").val(spName).attr("data-docname", sp.sales_person || "");
								frappe.call({
									method: "frappe.client.get",
									args: { doctype: "Sales Person", name: sp.sales_person },
									callback: (rSP) => {
										const spDoc = rSP.message || {};
										if (spDoc.email_id || spDoc.email) {
											me._callSP = { email: spDoc.email_id || spDoc.email || "", mobile: spDoc.mobile_no || spDoc.mobile || "" };
											return;
										}
										const empId = spDoc.employee || "";
										if (!empId) return;
										frappe.call({
											method: "frappe.client.get",
											args: { doctype: "Employee", name: empId },
											callback: (rEmp) => {
												const emp = rEmp.message || {};
												me._callSP = { email: emp.company_email || emp.personal_email || "", mobile: emp.cell_number || emp.mobile_no || "" };
											},
										});
									},
								});
							},
						});
					}
				}

				if (tab === "tasks") {
					if (!me.$content.find("#taskDescHost").data("built")) {
						me._taskDescCtrl = frappe.ui.form.make_control({
							parent: me.$content.find("#taskDescHost").get(0),
							df: { fieldname: "sq_task_desc", fieldtype: "Text Editor", label: "" },
							render_input: true,
						});
						me.$content.find("#taskDescHost").data("built", true);
					}
					const currentSel = me.$content.find("#taskAssignMenu").data("selected") ? [...me.$content.find("#taskAssignMenu").data("selected")] : [];
					me._buildParticipantsPicker({
						triggerSel: "#taskAssignTrigger",
						menuSel: "#taskAssignMenu",
						labelSel: "#taskAssignLabel",
						chipsSel: "#taskAssignChips",
						preselected: currentSel,
						ns: "sqTaskAssign",
						entityLabel: "user",
						defaultLabel: "Search & select users…",
					});
				}

				if (tab === "appointments") {
					me.$content.find("#apptCustomerName").val(supLabel).attr("data-docname", supDocname);
					const now = new Date();
					now.setHours(now.getHours() + 1, 0, 0, 0);
					const pad = n => String(n).padStart(2, "0");
					const dt = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:00`;
					if (!me.$content.find("#apptScheduledTime").val()) me.$content.find("#apptScheduledTime").val(dt);
					if (!me.$content.find("#apptCustomerEmail").val()) me.$content.find("#apptCustomerEmail").val(record?.contact_email || "");
					if (!me.$content.find("#apptCustomerPhone").val()) me.$content.find("#apptCustomerPhone").val(record?.contact_mobile || "");

					const currentPart = me.$content.find("#apptPartMenu").data("selected") ? [...me.$content.find("#apptPartMenu").data("selected")] : [];
					me._buildParticipantsPicker({
						triggerSel: "#apptPartTrigger", menuSel: "#apptPartMenu",
						labelSel: "#apptPartLabel", chipsSel: "#apptPartChips",
						preselected: currentPart, ns: "sqApptPart",
						entityLabel: "participant", defaultLabel: "Search & select participants…",
					});
				}
			}
		});

		this.$content.on("click.sqD", "[data-close-tab]", (e) => {
			const tab = String($(e.currentTarget).data("closeTab") || "");
			const cfg = this.tabConfig[tab];
			if (cfg?.inputId) this.$content.find(`#${cfg.inputId}`).addClass("hidden").hide();
		});

		// ── Save Note → CRM Note ───────────────────────────
		this.$content.on("click.sqD", "[data-action='save-note']", () => {
			const record = me.detailRecord || me.selectedRecord;
			const $note = me.$content.find("#noteText");
			const txt = ($note.val() || "").trim();
			const txtHtml = txt.replace(/\n/g, "<br>");
			if (!txt) return;
			frappe.call({
				method: "frappe.client.insert",
				args: {
					doc: {
						doctype: "CRM Note",
						note: txtHtml,
						added_by: frappe.session.user,
						added_on: frappe.datetime.now_datetime(),
						parenttype: "Supplier Quotation",
						parentfield: "notes",
						parent: record?.name || "",
					}
				},
				callback: (r) => {
					if (r.message) {
						if (!me.detailRecord) me.detailRecord = {};
						if (!Array.isArray(me.detailRecord.notes)) me.detailRecord.notes = [];
						me.detailRecord.notes.unshift(r.message);
						me.detailActivities.unshift({ id: r.message.name, title: txt, rawNote: txtHtml, type: "Note", tab: "notes", owner: frappe.session.user, created: "Just now", status: "completed", meta: "" });
						me.injectDetailActivities();
						frappe.show_alert({ message: "Note saved!", indicator: "green" });
					}
					$note.val("");
					me.$content.find("#inputNotes").addClass("hidden").hide();
					me.applyFilter();
				},
				error: () => frappe.show_alert({ message: "Failed to save note.", indicator: "red" }),
			});
		});

		// ── Save Call ───────────────────────────────────────
		this.$content.on("click.sqD", "[data-action='save-call']", async () => {
			const record = me.detailRecord || me.selectedRecord;
			const $btn = me.$content.find("[data-action='save-call']");
			if ($btn.prop("disabled")) return;

			const subject = me.$content.find("#callSubject").val().trim();
			const startDate = me.$content.find("#callStartDate").val().trim();
			const startTime = me.$content.find("#callStartTime").val().trim();
			const endDate = me.$content.find("#callEndDate").val().trim();
			const endTime = me.$content.find("#callEndTime").val().trim();
			const relatedTo = me.$content.find("#callRelatedTo").attr("data-docname") || me.$content.find("#callRelatedTo").val().trim();
			const spName = me.$content.find("#callSalesTeam").attr("data-docname") || "";
			const status = me.$content.find("#callStatus").val() || "Scheduled";
			const description = me.$content.find("#callDescription").val().trim();

			if (!subject) { frappe.show_alert({ message: "Subject is required.", indicator: "orange" }); return; }
			$btn.prop("disabled", true);

			const picked = me._callContact ? await me._callContact.resolve() : { ok: true, value: "", label: "" };
			if (!picked.ok) { $btn.prop("disabled", false); return; }

			const sp = me._callSP || {};
			const salesTeamRow = spName ? [{
				doctype: "sales_team",
				sales_person: spName,
				team_name: spName,
				allocated_percentage: 100,
				mobile_no: sp.mobile || "",
				email: sp.email || "",
			}] : [];

			frappe.call({
				method: "frappe.client.insert",
				args: {
					doc: {
						doctype: "Call List",
						custom_date: new Date().toISOString().split("T")[0],
						subject: subject,
						start_date: startDate,
						start_timing: startTime,
						end_date: endDate,
						end_timing: endTime,
						related_to: "Supplier",
						name1: relatedTo,
						contact: picked.value,
						status: status,
						description: description,
						sales_team: salesTeamRow,
						reference: "Supplier Quotation",
						reference_to: record?.name || "",
					}
				},
				callback: (r) => {
					if (r.message) {
						me.detailActivities.unshift({
							id: r.message.name, title: subject, type: "Call", tab: "calls",
							owner: frappe.session.user, created: "Just now",
							status: (status === "Scheduled" ? "scheduled" : "completed"),
							meta: [startDate ? `${startDate}${startTime ? " " + startTime : ""}` : "", picked.label].filter(Boolean).join(" · ")
						});
						me.injectDetailActivities();
						frappe.show_alert({ message: "Call logged!", indicator: "green" });
					}
					me.$content.find("#callSubject,#callStartDate,#callStartTime,#callEndDate,#callEndTime,#callDescription").val("");
					me.$content.find("#callStatus").val("Scheduled");
					me._callSP = null;
					me.$content.find("#inputCalls").addClass("hidden").hide();
					$btn.prop("disabled", false);
					me.applyFilter();
				},
				error: () => { $btn.prop("disabled", false); frappe.show_alert({ message: "Failed to log call.", indicator: "red" }); },
			});
		});

		// ── Save Appointment ─────────────────────────────────
		this.$content.on("click.sqD", "[data-action='save-appointment']", () => {
			const record = me.detailRecord || me.selectedRecord;
			const subject = me.$content.find("#apptSubject").val().trim();
			const scheduledTime = me.$content.find("#apptScheduledTime").val().trim();
			const custDocname = me.$content.find("#apptCustomerName").attr("data-docname") || "";
			const custName = me.$content.find("#apptCustomerName").val().trim();
			const custPhone = me.$content.find("#apptCustomerPhone").val().trim();
			const custEmail = me.$content.find("#apptCustomerEmail").val().trim();
			const partSet = me.$content.find("#apptPartMenu").data("selected") || new Set();
			const participants = [...partSet].map(id => ({ user: id }));
			const details = me.$content.find("#apptDetails").val().trim();

			if (!subject) { frappe.show_alert({ message: "Subject is required.", indicator: "orange" }); return; }
			if (!scheduledTime) { frappe.show_alert({ message: "Scheduled time is required.", indicator: "orange" }); return; }

			frappe.call({
				method: "frappe.client.insert",
				args: {
					doc: {
						doctype: "Appointment",
						appointment_with: "Supplier",
						party: custDocname || custName,
						subject: subject,
						customer_name: custName,
						customer_phone_number: custPhone,
						customer_email: custEmail,
						custom_participants: participants,
						customer_details: details,
						scheduled_time: scheduledTime.replace("T", " "),
						reference: "Supplier Quotation",
						reference_to: record?.name || "",
					}
				},
				callback: (r) => {
					if (r.message) {
						const displayTime = scheduledTime
							? new Date(scheduledTime).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
							: "";
						me.detailActivities.unshift({
							id: r.message.name, title: subject, type: "Appointment", tab: "appointments",
							owner: frappe.session.user, created: "Just now", status: "scheduled", meta: displayTime,
						});
						me.injectDetailActivities();
						frappe.show_alert({ message: "Appointment scheduled!", indicator: "green" });
					}
					me.$content.find("#apptSubject, #apptScheduledTime, #apptCustomerPhone, #apptCustomerEmail, #apptDetails").val("");
					me.$content.find("#apptPartMenu").data("selected", new Set());
					me.$content.find("#apptPartChips").html("");
					me.$content.find("#apptPartLabel").text("Search & select participants…").css("color", "#9ca3af");
					me.$content.find("#inputAppointments").addClass("hidden").hide();
					me.applyFilter();
				},
				error: () => frappe.show_alert({ message: "Failed to schedule appointment.", indicator: "red" }),
			});
		});

		// ── Save Task ─────────────────────────────────────────
		this.$content.on("click.sqD", "[data-action='save-task']", () => {
			const record = me.detailRecord || me.selectedRecord;
			const subject = me.$content.find("#taskSubject").val().trim();
			if (!subject) { frappe.show_alert({ message: "Subject is required.", indicator: "orange" }); return; }
			const priority = me.$content.find("#taskPriority").val() || "Medium";
			const endRaw = me.$content.find("#taskEndDate").val();
			const endVal = endRaw ? endRaw.replace("T", " ") + ":00" : "";
			const desc = me._taskDescCtrl ? (me._taskDescCtrl.get_value() || "") : "";
			const assignSet = me.$content.find("#taskAssignMenu").data("selected") || new Set();
			const users = [...assignSet].map(u => ({ user: u }));

			frappe.call({
				method: "frappe.client.insert",
				args: {
					doc: {
						doctype: "Task", subject, priority,
						exp_end_date: endVal, description: desc,
						reference: "Supplier Quotation", reference_to: record?.name || "",
						custom_users: users, status: "Open",
					}
				},
				callback: (r) => {
					if (r.message) {
						const today = frappe.datetime.get_today();
						const endDay = endVal ? endVal.slice(0, 10) : "";
						me.detailActivities.unshift({
							id: r.message.name, title: subject, type: "Task", tab: "tasks",
							owner: frappe.session.user, created: "Just now",
							status: (endDay && endDay >= today) ? "scheduled" : "completed",
							meta: [priority, endVal ? me.formatDate(endVal) : ""].filter(Boolean).join(" · "),
						});
						me.injectDetailActivities();
						frappe.show_alert({ message: "Task created!", indicator: "green" });
					}
					me.$content.find("#taskSubject,#taskEndDate").val("");
					me.$content.find("#taskAssignMenu").data("selected", new Set());
					me.$content.find("#taskAssignChips").html("");
					me.$content.find("#taskAssignLabel").text("Search & select users…").css("color", "#9ca3af");
					if (me._taskDescCtrl) me._taskDescCtrl.set_value("");
					me.$content.find("#inputTasks").addClass("hidden").hide();
					me.applyFilter();
				},
				error: () => frappe.show_alert({ message: "Failed to create task.", indicator: "red" }),
			});
		});

		// Save Comment (with @-mention)
		this.$content.on("click.sqD", "[data-action='save-comment']", () => {
			const record = me.detailRecord || me.selectedRecord;
			const $comment = me.$content.find("#commentText");
			const txt = ($comment.val() || "").trim();
			if (!txt) return;
			const mentionMap = me._mentionMap || {};
			let html = frappe.utils.escape_html ? frappe.utils.escape_html(txt) : txt;
			Object.keys(mentionMap).forEach(nameKey => {
				const email = mentionMap[nameKey];
				const span = `<span class="mention" data-id="${email}" data-value="${frappe.utils.escape_html(nameKey)}" data-denotation-char="@">@${frappe.utils.escape_html(nameKey)}</span>`;
				html = html.split("@" + nameKey).join(span);
			});
			frappe.call({
				method: "frappe.desk.form.utils.add_comment",
				args: {
					reference_doctype: "Supplier Quotation", reference_name: record?.name || "",
					content: html, comment_email: frappe.session.user,
					comment_by: frappe.session.user_fullname || frappe.session.user,
				},
				callback: (r) => {
					if (r.message) {
						me.detailActivities.unshift({ id: r.message.name, title: txt, type: "Comment", tab: "comments", owner: frappe.session.user, created: "Just now", status: "completed", meta: "" });
						me.injectDetailActivities();
						frappe.show_alert({ message: "Comment posted!", indicator: "green" });
					}
					$comment.val(""); me._mentionMap = {};
					me.$content.find("#mentionDropdown").addClass("hidden").hide();
					me.$content.find("#inputComments").addClass("hidden").hide();
					me.applyFilter();
				},
				error: () => frappe.show_alert({ message: "Failed to post comment.", indicator: "red" }),
			});
		});

		// @-mention autocomplete
		this.$content.on("input.sqD keyup.sqD", "#commentText", (e) => {
			if (!me._mentionMap) me._mentionMap = {};
			const $dd = me.$content.find("#mentionDropdown");
			const ta = e.currentTarget;
			const before = (ta.value || "").slice(0, ta.selectionStart);
			const m = before.match(/@([^\s@]*)$/);
			if (!m) { $dd.addClass("hidden").hide(); return; }
			const q = (m[1] || "").toLowerCase();
			const paint = (list) => {
				if (!list.length) { $dd.addClass("hidden").hide(); return; }
				$dd.html(list.slice(0, 8).map(u => {
					const initials = (u.label || "?").split(" ").map(w => w[0]).join("").substring(0, 2).toUpperCase();
					return `<div class="mention-item" data-email="${me.escapeAttr(u.email)}" data-name="${me.escapeAttr(u.label)}"><div class="mention-avatar">${me.escapeAttr(initials)}</div><div><div class="mention-name">${me.escapeAttr(u.label)}</div><div class="mention-role">${me.escapeAttr(u.email)}</div></div></div>`;
				}).join("")).removeClass("hidden").show();
			};
			const filterAndPaint = () => {
				const users = me._mentionUsers || [];
				const filtered = q ? users.filter(u => u.label.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) : users;
				paint(filtered);
			};
			if (me._mentionUsers) filterAndPaint();
			else frappe.call({
				method: "frappe.client.get_list",
				args: { doctype: "User", filters: { enabled: 1, user_type: "System User" }, fields: ["name", "full_name"], limit_page_length: 0, order_by: "full_name asc" },
				callback: (r) => { me._mentionUsers = (r.message || []).filter(u => u.name && !["Administrator", "Guest"].includes(u.name)).map(u => ({ email: u.name, label: u.full_name || u.name })); filterAndPaint(); },
			});
		});
		this.$content.on("click.sqD", ".mention-item", (e) => {
			const $item = $(e.currentTarget);
			const email = $item.data("email"); const name = $item.data("name");
			const $dd = me.$content.find("#mentionDropdown");
			if (!email || !name) { $dd.addClass("hidden").hide(); return; }
			const ta = me.$content.find("#commentText")[0];
			const caret = ta.selectionStart;
			const beforeTxt = ta.value.slice(0, caret).replace(/@([^\s@]*)$/, "@" + name + " ");
			const after = ta.value.slice(caret);
			ta.value = beforeTxt + after;
			if (!me._mentionMap) me._mentionMap = {};
			me._mentionMap[name] = email;
			$dd.addClass("hidden").hide(); ta.focus(); ta.setSelectionRange(beforeTxt.length, beforeTxt.length);
		});

		$(document).off("click.sqD").on("click.sqD", (e) => {
			const $dd = me.$content.find("#mentionDropdown").get(0);
			if ((!$dd || !$dd.contains(e.target)) && e.target.id !== "commentText") me.$content.find("#mentionDropdown").addClass("hidden").hide();
			if (!$(e.target).closest("#taskAssignWrap").length) me.$content.find("#taskAssignMenu").hide();
		});
	}

	_buildParticipantsPicker(opts) {
		const me = this;
		const ns = opts.ns || "sqPart";
		const $menu = me.$content.find(opts.menuSel);
		const $trigger = me.$content.find(opts.triggerSel);
		const $label = me.$content.find(opts.labelSel);
		const $chips = me.$content.find(opts.chipsSel);
		if (!$menu.length) return;

		const selected = new Set(opts.preselected || []);
		$menu.data("selected", selected);

		const loadUsers = () => {
			if (me._mentionUsers) return Promise.resolve(me._mentionUsers);
			return new Promise(res => frappe.call({
				method: "frappe.client.get_list",
				args: { doctype: "User", fields: ["name", "full_name"], filters: { enabled: 1, user_type: "System User" }, limit_page_length: 0, order_by: "full_name asc" },
				callback: r => {
					me._mentionUsers = (r.message || []).filter(u => !["Administrator", "Guest"].includes(u.name)).map(u => ({ email: u.name, label: u.full_name || u.name }));
					res(me._mentionUsers);
				},
				error: () => { me._mentionUsers = []; res([]); },
			}));
		};
		const nameFor = (id) => { const u = (me._mentionUsers || []).find(x => x.email === id); return u ? u.label : id; };

		const entity = opts.entityLabel || "participant";
		const defaultLabel = opts.defaultLabel || `Search & select ${entity}s…`;

		const renderChips = () => {
			if (!$chips.length) return;
			if (!selected.size) { $chips.html(`<span style="font-size:11px;color:#9ca3af;">No ${entity}s selected</span>`); return; }
			$chips.html([...selected].map(id => `
				<span style="display:inline-flex;align-items:center;gap:5px;background:rgba(59,126,248,0.1);color:#3b7ef8;font-size:11px;font-weight:600;padding:3px 8px;border-radius:14px;margin:2px 4px 2px 0;">
					${me.escapeAttr(nameFor(id))}
					<i class="ti ti-x ${ns}-chip-x" data-id="${me.escapeAttr(id)}" style="cursor:pointer;font-size:12px;"></i>
				</span>`).join(""));
		};
		const updateLabel = () => {
			const n = selected.size;
			$label.text(n ? `${n} ${entity}(s) selected` : defaultLabel).css("color", n ? "#111827" : "#9ca3af");
		};
		const renderMenu = (filter) => {
			const q = (filter || "").toLowerCase();
			const users = (me._mentionUsers || []).filter(u => !q || u.label.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
			const list = users.map(u => `
				<label style="display:flex;align-items:center;gap:8px;padding:7px 10px;border-radius:6px;cursor:pointer;font-size:12px;color:#374151;">
					<input type="checkbox" class="${ns}-cb" value="${me.escapeAttr(u.email)}" ${selected.has(u.email) ? "checked" : ""} style="accent-color:#3b7ef8;width:14px;height:14px;cursor:pointer;">
					<span>${me.escapeAttr(u.label)} <span style="color:#9ca3af;">(${me.escapeAttr(u.email)})</span></span>
				</label>`).join("");
			$menu.html(`
				<div style="position:sticky;top:0;background:#fff;padding:4px 4px 8px;z-index:2;">
					<input type="text" class="${ns}-search sq-field-input" placeholder="Search users…" style="height:32px;font-size:12px;">
				</div>
				<div class="${ns}-list">${list || `<div style="padding:10px;color:#9ca3af;font-size:12px;">No users found</div>`}</div>`);
		};

		$trigger.off("click." + ns).on("click." + ns, (ev) => {
			ev.stopPropagation();
			const open = $menu.is(":visible");
			$menu.toggle(!open);
			if (!open) {
				loadUsers().then(() => {
					renderMenu("");
					setTimeout(() => $menu.find("." + ns + "-search").focus(), 50);
				});
			}
		});
		$menu.off("input." + ns, "." + ns + "-search").on("input." + ns, "." + ns + "-search", function () {
			const q = (this.value || "").toLowerCase();
			const users = (me._mentionUsers || []).filter(u => !q || u.label.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
			$menu.find("." + ns + "-list").html(users.length
				? users.map(u => `
					<label style="display:flex;align-items:center;gap:8px;padding:7px 10px;border-radius:6px;cursor:pointer;font-size:12px;color:#374151;">
						<input type="checkbox" class="${ns}-cb" value="${me.escapeAttr(u.email)}" ${selected.has(u.email) ? "checked" : ""} style="accent-color:#3b7ef8;width:14px;height:14px;cursor:pointer;">
						<span>${me.escapeAttr(u.label)} <span style="color:#9ca3af;">(${me.escapeAttr(u.email)})</span></span>
					</label>`).join("")
				: `<div style="padding:10px;color:#9ca3af;font-size:12px;">No users found</div>`);
		});
		$menu.off("change." + ns, "." + ns + "-cb").on("change." + ns, "." + ns + "-cb", function () {
			if (this.checked) selected.add(this.value); else selected.delete(this.value);
			updateLabel(); renderChips();
		});
		me.$content.off("click." + ns + "chip", "." + ns + "-chip-x").on("click." + ns + "chip", "." + ns + "-chip-x", function (ev) {
			ev.stopPropagation();
			selected.delete($(this).data("id"));
			updateLabel(); renderChips();
			$menu.find("." + ns + "-cb[value='" + $.escapeSelector($(this).data("id")) + "']").prop("checked", false);
		});
		me.$content.off("click." + ns + "hide").on("click." + ns + "hide", (ev) => {
			if (!$(ev.target).closest(opts.menuSel + "," + opts.triggerSel).length) $menu.hide();
		});

		loadUsers().then(() => { updateLabel(); renderChips(); });
	}

	_loadContactField() {
		return new Promise((resolve) => frappe.require(["/assets/renewal_module/js/issue_themes/shared/call_contact_field.js"], () => resolve(renewal_module.call_contact_field)));
	}

	async _createContactField($host, supplier, inputClass) {
		const lib = await this._loadContactField();
		return lib.create({ $host, inputClass, parties: [{ type: "Supplier", name: supplier }] });
	}

	/* {Contact ID: full name} for the contacts used in these Call List docs */
	async _contactNames(calls) {
		const linked = calls.filter((c) => c.contact && c.name1);
		if (!linked.length) return {};
		try {
			const lib = await this._loadContactField();
			const suppliers = [...new Set(linked.map((c) => c.name1))];
			const contacts = await lib.load(suppliers.map((name) => ({ type: "Supplier", name })));
			return Object.fromEntries(contacts.map((c) => [c.name, c.full_name]));
		} catch (e) {
			return {};
		}
	}

	_openActivityEditModal(type, docname) {
		const me = this;
		if (!type || !docname) return;
		const dtMap = { Note: "CRM Note", Call: "Call List", Appointment: "Appointment", Task: "Task" };
		const doctype = dtMap[type];
		if (!doctype) return;

		if (type === "Note") {
			// Check if note already exists in Supplier Quotation's notes child table
			let noteDoc = (me.detailRecord?.notes || []).find((n) => String(n.name) === String(docname));
			if (!noteDoc) {
				const act = (me.detailActivities || []).find((a) => a.type === "Note" && String(a.id) === String(docname));
				if (act) {
					noteDoc = {
						name: docname,
						note: act.rawNote || act.title || "",
						doctype: "CRM Note",
					};
				}
			}
			if (noteDoc) {
				me._renderActivityEditModal(type, doctype, noteDoc);
				return;
			}
			// Fallback: fetch with parent: "Supplier Quotation" to satisfy check_parent_permission
			frappe.call({
				method: "frappe.client.get",
				args: { doctype, name: docname, parent: "Supplier Quotation" },
				callback: (r) => {
					const doc = r.message;
					if (!doc) { frappe.show_alert({ message: "Could not load record.", indicator: "red" }); return; }
					me._renderActivityEditModal(type, doctype, doc);
				},
				error: () => frappe.show_alert({ message: "Could not load record.", indicator: "red" }),
			});
			return;
		}

		frappe.call({
			method: "frappe.client.get",
			args: { doctype, name: docname },
			callback: (r) => {
				const doc = r.message;
				if (!doc) { frappe.show_alert({ message: "Could not load record.", indicator: "red" }); return; }
				me._renderActivityEditModal(type, doctype, doc);
			},
			error: () => frappe.show_alert({ message: "Could not load record.", indicator: "red" }),
		});
	}

	_renderActivityEditModal(type, doctype, doc) {
		const me = this;
		$("#sqActEditOverlay").remove();
		const esc = (v) => me.escapeAttr(v == null ? "" : String(v));
		let body = "";

		if (type === "Note") {
			body = `
				<div class="sq-field">
					<label class="sq-field-label">Note</label>
					<textarea class="sq-field-input" id="aeNote" rows="5" style="resize:vertical;">${esc(me._htmlToText(doc.note))}</textarea>
				</div>`;
		} else if (type === "Call") {
			const opts = ["Scheduled", "Held", "Cancelled", "Not Responding"];
			body = `
				<div class="sq-field"><label class="sq-field-label">Subject</label>
					<input class="sq-field-input" id="aeSubject" value="${esc(doc.subject || "")}"></div>
				<div class="sq-field" style="margin-top:10px;"><label class="sq-field-label">Status</label>
					<select class="sq-field-input" id="aeStatus">
						${opts.map(o => `<option value="${o}" ${doc.status === o ? "selected" : ""}>${o}</option>`).join("")}
					</select></div>
				<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px;">
					<div class="sq-field"><label class="sq-field-label">Start Date</label>
						<input type="date" class="sq-field-input" id="aeStartDate" value="${esc(doc.start_date || "")}"></div>
					<div class="sq-field"><label class="sq-field-label">Start Time</label>
						<input type="time" class="sq-field-input" id="aeStartTime" value="${esc(doc.start_timing || "")}"></div>
					<div class="sq-field"><label class="sq-field-label">End Date</label>
						<input type="date" class="sq-field-input" id="aeEndDate" value="${esc(doc.end_date || "")}"></div>
					<div class="sq-field"><label class="sq-field-label">End Time</label>
						<input type="time" class="sq-field-input" id="aeEndTime" value="${esc(doc.end_timing || "")}"></div>
				</div>
				<div class="sq-field" style="margin-top:10px;"><label class="sq-field-label">Contact Person</label>
					<div id="aeContactHost"></div></div>
				<div class="sq-field" style="margin-top:10px;"><label class="sq-field-label">Description</label>
					<textarea class="sq-field-input" id="aeDesc" rows="3" style="resize:vertical;">${esc(doc.description || "")}</textarea></div>`;
		} else if (type === "Appointment") {
			const dt = (doc.scheduled_time || "").replace(" ", "T").slice(0, 16);
			body = `
				<div class="sq-field"><label class="sq-field-label">Subject</label>
					<input class="sq-field-input" id="aeSubject" value="${esc(doc.subject || doc.custom_subject || "")}"></div>
				<div class="sq-field" style="margin-top:10px;"><label class="sq-field-label">Scheduled Time</label>
					<input type="datetime-local" class="sq-field-input" id="aeSched" value="${esc(dt)}"></div>
				<div class="sq-field" style="margin-top:10px;"><label class="sq-field-label">Details</label>
					<textarea class="sq-field-input" id="aeDetails" rows="3" style="resize:vertical;">${esc(doc.customer_details || "")}</textarea></div>
				<div class="sq-field" style="margin-top:10px;">
					<label class="sq-field-label">Participants</label>
					<div style="position:relative;">
						<div id="aePartTrigger" style="border:1px solid rgba(0,0,0,0.12);border-radius:8px;padding:8px 12px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;background:#fff;">
							<span id="aePartLabel" style="font-size:12px;color:#9ca3af;">Search & select participants…</span>
							<i class="ti ti-chevron-down" style="font-size:13px;color:#9ca3af;"></i>
						</div>
						<div id="aePartMenu" style="display:none;position:absolute;top:calc(100% + 4px);left:0;right:0;max-height:240px;overflow-y:auto;background:#fff;border:1px solid rgba(0,0,0,0.1);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,0.12);z-index:9300;padding:6px;"></div>
					</div>
					<div id="aePartChips" style="margin-top:8px;display:flex;flex-wrap:wrap;"></div>
				</div>`;
		} else if (type === "Task") {
			const prio = ["Low", "Medium", "High"];
			const end = (doc.exp_end_date || "").replace(" ", "T").slice(0, 16);
			body = `
				<div class="sq-field"><label class="sq-field-label">Subject</label>
					<input class="sq-field-input" id="aeSubject" value="${esc(doc.subject || "")}"></div>
				<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px;">
					<div class="sq-field"><label class="sq-field-label">Priority</label>
						<select class="sq-field-input" id="aePriority">
							${prio.map(p => `<option value="${p}" ${doc.priority === p ? "selected" : ""}>${p}</option>`).join("")}
						</select></div>
					<div class="sq-field"><label class="sq-field-label">Expected End</label>
						<input type="datetime-local" class="sq-field-input" id="aeEnd" value="${esc(end)}"></div>
				</div>
				<div class="sq-field" style="margin-top:10px;"><label class="sq-field-label">Description</label>
					<textarea class="sq-field-input" id="aeDesc" rows="3" style="resize:vertical;">${esc(me._stripHtml(doc.description || ""))}</textarea></div>
				<div class="sq-field" style="margin-top:10px;">
					<label class="sq-field-label">Assign To</label>
					<div style="position:relative;">
						<div id="aeTaskAssignTrigger" style="border:1px solid rgba(0,0,0,0.12);border-radius:8px;padding:8px 12px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;background:#fff;">
							<span id="aeTaskAssignLabel" style="font-size:12px;color:#9ca3af;">Search & select users…</span>
							<i class="ti ti-chevron-down" style="font-size:13px;color:#9ca3af;"></i>
						</div>
						<div id="aeTaskAssignMenu" style="display:none;position:absolute;top:calc(100% + 4px);left:0;right:0;max-height:240px;overflow-y:auto;background:#fff;border:1px solid rgba(0,0,0,0.1);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,0.12);z-index:9300;padding:6px;"></div>
					</div>
					<div id="aeTaskAssignChips" style="margin-top:8px;display:flex;flex-wrap:wrap;"></div>
				</div>`;
		}

		const $ov = $(`
		<div id="sqActEditOverlay" style="position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:9200;display:flex;align-items:center;justify-content:center;padding:20px;backdrop-filter:blur(2px);">
			<div style="background:#fff;border-radius:16px;width:100%;max-width:520px;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.18);">
				<div style="padding:16px 22px;border-bottom:1px solid rgba(0,0,0,0.08);display:flex;align-items:center;justify-content:space-between;">
					<div style="font-family:'Syne',sans-serif;font-size:15px;font-weight:700;color:#111827;">Edit ${esc(type)}</div>
					<button id="aeClose" style="width:30px;height:30px;border-radius:50%;border:1px solid rgba(0,0,0,0.1);background:transparent;color:#9ca3af;cursor:pointer;display:flex;align-items:center;justify-content:center;"><i class="ti ti-x"></i></button>
				</div>
				<div class="sq-ae-body" style="flex:1;overflow-y:auto;padding:18px 22px;">${body}</div>
				<div style="padding:12px 22px;border-top:1px solid rgba(0,0,0,0.08);display:flex;justify-content:flex-end;gap:8px;background:#f8fafc;">
					<button id="aeCancel" style="padding:8px 16px;border-radius:6px;border:1px solid rgba(0,0,0,0.1);background:#fff;font-size:13px;cursor:pointer;color:#374151;">Cancel</button>
					<button id="aeSave" class="btn btn-primary" style="padding:8px 20px;background:#3b7ef8;border-color:#3b7ef8;"><i class="ti ti-device-floppy" style="margin-right:4px;"></i>Save</button>
				</div>
			</div>
		</div>`);
		me.$content.append($ov);

		if (type === "Appointment") {
			const pre = (Array.isArray(doc.custom_participants) ? doc.custom_participants : []).map(r => r.user).filter(Boolean);
			me._buildParticipantsPicker({
				triggerSel: "#aePartTrigger",
				menuSel: "#aePartMenu",
				labelSel: "#aePartLabel",
				chipsSel: "#aePartChips",
				preselected: pre,
				ns: "aeApptPart",
				entityLabel: "participant",
				defaultLabel: "Search & select participants…",
			});
		}
		if (type === "Task") {
			const pre = (Array.isArray(doc.custom_users) ? doc.custom_users : []).map(r => r.user).filter(Boolean);
			me._buildParticipantsPicker({
				triggerSel: "#aeTaskAssignTrigger",
				menuSel: "#aeTaskAssignMenu",
				labelSel: "#aeTaskAssignLabel",
				chipsSel: "#aeTaskAssignChips",
				preselected: pre,
				ns: "aeTaskAssign",
				entityLabel: "user",
				defaultLabel: "Search & select users…",
			});
		}

		let editContact = null;
		if (type === "Call") {
			const supplier = doc.name1 || me.detailRecord?.supplier || "";
			me._createContactField($ov.find("#aeContactHost"), supplier, "sq-field-input").then((field) => {
				editContact = field;
				// Calls logged before the contact was linked only have its name in the description
				const old = (doc.description || "").match(/Contact(?: Person)?:\s*([^\n\r]+)/);
				field.set(doc.contact, !doc.contact && old ? old[1].trim() : "");
			});
		}

		const close = () => $ov.remove();
		$ov.on("click", "#aeClose, #aeCancel", close);
		$ov.on("click", (e) => { if ($(e.target).is($ov)) close(); });

		$ov.on("click", "#aeSave", async () => {
			const updates = {};
			if (type === "Note") {
				updates.note = $ov.find("#aeNote").val().trim().replace(/\n/g, "<br>");
			} else if (type === "Call") {
				updates.subject = $ov.find("#aeSubject").val().trim();
				updates.status = $ov.find("#aeStatus").val();
				updates.start_date = $ov.find("#aeStartDate").val();
				updates.start_timing = $ov.find("#aeStartTime").val();
				updates.end_date = $ov.find("#aeEndDate").val();
				updates.end_timing = $ov.find("#aeEndTime").val();
				updates.description = $ov.find("#aeDesc").val().trim();
				if (editContact) {
					const picked = await editContact.resolve();
					if (!picked.ok) return;
					updates.contact = picked.value;
				}
			} else if (type === "Appointment") {
				updates.subject = $ov.find("#aeSubject").val().trim();
				updates.scheduled_time = ($ov.find("#aeSched").val() || "").replace("T", " ");
				updates.customer_details = $ov.find("#aeDetails").val().trim();
			} else if (type === "Task") {
				updates.subject = $ov.find("#aeSubject").val().trim();
				updates.priority = $ov.find("#aePriority").val();
				const end = $ov.find("#aeEnd").val();
				updates.exp_end_date = end ? end.replace("T", " ") + ":00" : "";
				updates.description = $ov.find("#aeDesc").val().trim();
			}

			const afterSave = () => {
				frappe.show_alert({ message: `${type} updated.`, indicator: "green" });
				close();
				const recId = me.detailRecord?.name || me.selectedRecord?.id;
				const reload = () => me.fetchDetailActivities(recId).then(() => me.injectDetailActivities());
				if (type === "Note") {
					frappe.call({
						method: "frappe.client.get",
						args: { doctype: "Supplier Quotation", name: recId },
						callback: (r2) => { if (r2.message) me.detailRecord = r2.message; reload(); },
						error: reload,
					});
				} else {
					reload();
				}
			};

			if (type === "Note") {
				frappe.call({
					method: "renewal_module.custom_module.page.supplier_quote_list.supplier_quote_list.update_crm_note",
					args: { name: doc.name, note: updates.note },
					callback: (r) => {
						if (r.message) {
							if (me.detailRecord?.notes) {
								const nRow = me.detailRecord.notes.find((n) => String(n.name) === String(doc.name));
								if (nRow) nRow.note = updates.note;
							}
							const act = (me.detailActivities || []).find((a) => a.type === "Note" && String(a.id) === String(doc.name));
							if (act) {
								act.rawNote = updates.note;
								act.title = me._htmlToText(updates.note);
							}
							afterSave();
						} else {
							frappe.show_alert({ message: "Failed to update Note.", indicator: "red" });
						}
					},
					error: () => {
						// Fallback to frappe.client.set_value if needed
						frappe.call({
							method: "frappe.client.set_value",
							args: {
								doctype: "CRM Note",
								name: doc.name,
								fieldname: "note",
								value: updates.note,
							},
							callback: (r2) => {
								if (r2.message) {
									if (me.detailRecord?.notes) {
										const nRow = me.detailRecord.notes.find((n) => String(n.name) === String(doc.name));
										if (nRow) nRow.note = updates.note;
									}
									const act = (me.detailActivities || []).find((a) => a.type === "Note" && String(a.id) === String(doc.name));
									if (act) {
										act.rawNote = updates.note;
										act.title = me._htmlToText(updates.note);
									}
									afterSave();
								}
							},
							error: () => frappe.show_alert({ message: "Failed to update Note.", indicator: "red" }),
						});
					},
				});
			} else if (type === "Appointment") {
				const partSet = me.$content.find("#aePartMenu").data("selected") || new Set();
				frappe.call({
					method: "frappe.client.get",
					args: { doctype: "Appointment", name: doc.name },
					callback: (r) => {
						const ap = r.message;
						if (!ap) { frappe.show_alert({ message: "Could not load appointment.", indicator: "red" }); return; }
						ap.subject = updates.subject;
						ap.scheduled_time = updates.scheduled_time;
						ap.customer_details = updates.customer_details;
						ap.custom_participants = [...partSet].map(id => ({ user: id }));
						frappe.call({
							method: "frappe.client.save",
							args: { doc: ap },
							callback: (r2) => { if (r2.message) afterSave(); },
							error: () => frappe.show_alert({ message: "Failed to update Appointment.", indicator: "red" }),
						});
					},
					error: () => frappe.show_alert({ message: "Could not load appointment.", indicator: "red" }),
				});
			} else if (type === "Task") {
				const assignSet = me.$content.find("#aeTaskAssignMenu").data("selected") || new Set();
				frappe.call({
					method: "frappe.client.get",
					args: { doctype: "Task", name: doc.name },
					callback: (r) => {
						const tk = r.message;
						if (!tk) { frappe.show_alert({ message: "Could not load task.", indicator: "red" }); return; }
						tk.subject = updates.subject;
						tk.priority = updates.priority;
						tk.exp_end_date = updates.exp_end_date;
						tk.description = updates.description;
						tk.custom_users = [...assignSet].map(id => ({ user: id }));
						frappe.call({
							method: "frappe.client.save",
							args: { doc: tk },
							callback: (r2) => { if (r2.message) afterSave(); },
							error: () => frappe.show_alert({ message: "Failed to update Task.", indicator: "red" }),
						});
					},
					error: () => frappe.show_alert({ message: "Could not load task.", indicator: "red" }),
				});
			} else {
				frappe.call({
					method: "frappe.client.set_value",
					args: { doctype, name: doc.name, fieldname: updates },
					callback: (r) => { if (r.message) afterSave(); },
					error: () => frappe.show_alert({ message: `Failed to update ${type}.`, indicator: "red" }),
				});
			}
		});
	}

	_openConnectionsDropdown(btnEl, pos) {
		const me = this;
		$("#sqConnectionsDropdown").remove();
		const rect = btnEl.getBoundingClientRect();
		const items = (pos || []).map(n => `
			<div class="sq-conn-item" data-name="${me.escapeAttr(n)}" style="display:flex;align-items:center;gap:10px;padding:10px 14px;cursor:pointer;border-bottom:1px solid rgba(0,0,0,0.05);">
				<i class="ti ti-clipboard-check" style="color:#16a34a;font-size:16px;flex-shrink:0;"></i>
				<div style="min-width:0;"><div style="font-size:12px;font-weight:600;color:#111827;white-space:nowrap;">${me.escapeAttr(n)}</div><div style="font-size:10px;color:#9ca3af;">Purchase Order</div></div>
			</div>`).join("") || `<div style="padding:18px 16px;text-align:center;color:#9ca3af;font-size:12px;">No linked documents</div>`;
		const $dd = $(`<div id="sqConnectionsDropdown" style="position:fixed;top:${rect.bottom + 6}px;left:${rect.left}px;min-width:240px;max-width:320px;max-height:340px;overflow-y:auto;background:#fff;border:1px solid rgba(0,0,0,0.1);border-radius:10px;box-shadow:0 12px 32px rgba(0,0,0,0.15);z-index:9999;">${items}</div>`);
		$("body").append($dd);
		const ddRect = $dd[0].getBoundingClientRect();
		if (ddRect.right > window.innerWidth - 8) $dd.css({ left: "auto", right: (window.innerWidth - rect.right) + "px" });
		$dd.on("mouseenter", ".sq-conn-item", function () { $(this).css("background", "#f1f5f9"); });
		$dd.on("mouseleave", ".sq-conn-item", function () { $(this).css("background", "transparent"); });
		$dd.on("click", ".sq-conn-item", function () { $dd.remove(); frappe.set_route("Form", "Purchase Order", $(this).data("name")); });
		setTimeout(() => {
			$(document).on("click.sqConnDD", (ev) => {
				if (!$(ev.target).closest("#sqConnectionsDropdown, #sqBtnConnections").length) { $dd.remove(); $(document).off("click.sqConnDD"); }
			});
		}, 0);
	}
	// end Section A

	// ─── NEW FORM ENTRY ───────────────────────────────────
	renderNewView() {
		this.page.set_title("New Supplier Quotation");
		document.title = "New Supplier Quotation";
		$("#support-page-content").removeClass("sq-content-fixed").addClass("sq-content-scroll");
		this.$content.html(frappe.supplier_quote_list_page_template.newForm);
		this.initWizard();
	}

	initWizard() {
		const me = this;
		me.wizardStep = 1;
		me.wizardItems = [];
		me.wizardFiles = [];
		me.wizardERP_Items = [];
		me.supplierAddresses = [];
		me.companyAddresses = [];
		me.selectedSupplierDoc = null;
		me.wizardContact = null;
		me.wizardContacts = [];
		me.wizardPocIndex = 0;
		me._payCombo = "";
		me._payAfterDays = 0;
		me._payDelDays = 0;
		me._payCustomAdv = 0;
		me._payCustomDel = 0;
		me._payCustomAfter = 0;
		me._payApproved = false;
		me._sqTaxCategory = "";
		me.fromOpportunity = "";
		me.defaultCompanyName = "64 Network Security Pvt Ltd - TG";

		me._wizAddrSlots = {
			supplier: { label: "Supplier Address", inputId: "sqFSupAddress", cardId: "sqSupAddrCard", listKey: "supplierAddresses", accent: "#4f46e5", icon: "ti-map-pin", empty: "Select a supplier first to load addresses." },
			shipping: { label: "Shipping Address", inputId: "sqFShipAddress", cardId: "sqShipAddrCard", listKey: "companyAddresses", accent: "#16a34a", icon: "ti-truck-delivery", empty: "Select a company first to load addresses." },
		};
		["supplier", "shipping"].forEach(k => me.renderWizAddressSlot(k));

		// Item catalogue (buying: last_purchase_rate / valuation_rate)
		frappe.call({
			method: "frappe.client.get_list",
			args: {
				doctype: "Item",
				fields: ["name", "item_name", "item_code", "item_group", "brand", "description", "stock_uom", "last_purchase_rate", "valuation_rate"],
				filters: { disabled: 0 },
				limit_page_length: 500,
				order_by: "item_name asc",
			},
			callback: (r) => {
				me.wizardERP_Items = (r.message || []).map((it, idx) => ({
					id: idx + 1,
					name: it.item_name || it.name,
					code: it.item_code || it.name,
					group: it.item_group || "General",
					brand: it.brand || "—",
					description: it.description || "",
					uom: it.stock_uom || "Nos",
					rate: Number(it.last_purchase_rate || it.valuation_rate || 0),
				}));
			},
		});

		// Back / stepper / nav
		me.$content.on("click.sqNew", ".sq-back-btn", () => frappe.set_route("supplier-quote-list"));
		me.$content.on("click.sqNew", ".sq-step", (e) => {
			const n = parseInt($(e.currentTarget).data("step"));
			if (n < me.wizardStep) me.goWizardStep(n);
		});
		me.$content.on("click.sqNew", "[data-wiz-next]", (e) => {
			const n = parseInt($(e.currentTarget).data("wizNext"));
			if (me.validateWizardStep(me.wizardStep)) {
				if (me.wizardStep === 1 && n === 2) {
					const val = (me.$content.find("#sqFSupplier").val() || "").trim();
					const docname = (me.$content.find("#sqFSupplier").attr("data-docname") || "").trim() || val;
					if (val && (!me.selectedSupplierDoc || (me.selectedSupplierDoc.name !== docname && me.selectedSupplierDoc.supplier_name !== val))) {
						me.onSupplierSelected(docname || val);
					}
				}
				me.goWizardStep(n);
			}
		});
		me.$content.on("click.sqNew", "[data-wiz-back]", (e) => me.goWizardStep(parseInt($(e.currentTarget).data("wizBack"))));

		// Supplier live search
		me.$content.on("input.sqNew focus.sqNew", "#sqFSupplier", (e) =>
			me.searchLiveLink($(e.currentTarget), "#sqSupDD", "Supplier", "supplier_name", ".sq-sup-item", "ti-truck"));
		me.$content.on("keydown.sqNew", "#sqFSupplier", (e) => me.linkKeyNav(e, "#sqSupDD"));
		me.$content.on("mousedown.sqNew", ".sq-sup-item", (e) => {
			e.preventDefault();
			const $item = $(e.currentTarget);
			me.$content.find("#sqFSupplier").val($item.data("label")).attr("data-docname", $item.data("docname"));
			me.$content.find("#sqSupDD").removeClass("open");
			me.onSupplierSelected($item.data("docname") || $item.data("label"));
		});
		me.$content.on("change.sqNew blur.sqNew", "#sqFSupplier", () => {
			const val = (me.$content.find("#sqFSupplier").val() || "").trim();
			const docname = (me.$content.find("#sqFSupplier").attr("data-docname") || "").trim() || val;
			if (val && (!me.selectedSupplierDoc || (me.selectedSupplierDoc.name !== docname && me.selectedSupplierDoc.supplier_name !== val))) {
				me.onSupplierSelected(docname || val);
			}
		});


		// ◄ NEW: Quotation live search — filtered to the source opportunity when we have one
		me.$content.on("input.sqNew focus.sqNew", "#sqFQuotation", (e) => {
			const extra = me.fromOpportunity ? [["Quotation", "opportunity", "=", me.fromOpportunity]] : [];
			me.searchLiveLink($(e.currentTarget), "#sqQuotationDD", "Quotation", "name", ".sq-quotation-item", "ti-file-invoice", extra);
		});
		me.$content.on("keydown.sqNew", "#sqFQuotation", (e) => me.linkKeyNav(e, "#sqQuotationDD"));
		me.$content.on("mousedown.sqNew", ".sq-quotation-item", (e) => {
			e.preventDefault();
			const $item = $(e.currentTarget);
			me.wizardQuotation = String($item.data("docname") || "");
			me.$content.find("#sqFQuotation").val(me.wizardQuotation).attr("data-docname", me.wizardQuotation);
			me.$content.find("#sqQuotationDD").removeClass("open");
		});

		// Company live search
		me.$content.on("input.sqNew focus.sqNew", "#sqFCompany", (e) =>
			me.searchLiveLink($(e.currentTarget), "#sqCompanyDD", "Company", "name", ".sq-company-item", "ti-building"));
		me.$content.on("keydown.sqNew", "#sqFCompany", (e) => me.linkKeyNav(e, "#sqCompanyDD"));
		me.$content.on("mousedown.sqNew", ".sq-company-item", (e) => {
			e.preventDefault();
			const company = $(e.currentTarget).data("label");
			me.$content.find("#sqFCompany").val(company);
			me.$content.find("#sqCompanyDD").removeClass("open");
			me.loadCompanyAddresses(company);
		});

		// Taxes template live search
		me.$content.on("input.sqNew focus.sqNew", "#sqFTaxes", (e) =>
			me.searchLiveLink($(e.currentTarget), "#sqTaxesDD", "Purchase Taxes and Charges Template", "name", ".sq-taxes-item", "ti-percentage"));
		me.$content.on("keydown.sqNew", "#sqFTaxes", (e) => me.linkKeyNav(e, "#sqTaxesDD"));
		me.$content.on("mousedown.sqNew", ".sq-taxes-item", (e) => {
			e.preventDefault();
			const tpl = $(e.currentTarget).data("label");
			me.$content.find("#sqFTaxes").val(tpl);
			me.$content.find("#sqTaxesDD").removeClass("open");
			me.renderTaxBreakdown(tpl);
		});

		// Terms live search
		me.$content.on("input.sqNew focus.sqNew", "#sqFTerms", (e) =>
			me.searchLiveLink($(e.currentTarget), "#sqTermsDD", "Terms and Conditions", "name", ".sq-terms-item", "ti-file-text"));
		me.$content.on("keydown.sqNew", "#sqFTerms", (e) => me.linkKeyNav(e, "#sqTermsDD"));
		me.$content.on("mousedown.sqNew", ".sq-terms-item", (e) => {
			e.preventDefault();
			const tpl = $(e.currentTarget).data("label");
			me.$content.find("#sqFTerms").val(tpl);
			me.$content.find("#sqTermsDD").removeClass("open");
			me.renderTermsContent(tpl);
		});

		$(document).on("click.sqNewLink", (e) => {
			if (!$(e.target).closest(".sq-link-wrap").length) me.$content.find(".sq-link-dd").removeClass("open");
		});

		// Address slots
		me.$content.on("click.sqNew", ".sq-waddr-add, .sq-waddr-change", (e) => me.openWizAddressPicker(String($(e.currentTarget).data("addrSlot"))));
		me.$content.on("click.sqNew", ".sq-waddr-remove", (e) => {
			const slotKey = String($(e.currentTarget).data("addrSlot"));
			const slot = me._wizAddrSlots[slotKey];
			if (!slot) return;
			me.$content.find(`#${slot.inputId}`).val("");
			me.renderWizAddressSlot(slotKey);
		});

		// Contact picker & cards
		me.$content.on("click.sqNew", "#sqPickContactBtn", () => me.openWizContactPicker());
		me.$content.on("click.sqNew", "#sqClearContactBtn", () => {
			me.wizardContacts = [];
			me.wizardContact = null;
			me.renderWizContact();
		});
		me.$content.on("change.sqNew", ".sq-poc-check", (e) => {
			const idx = parseInt($(e.currentTarget).data("pocIdx"));
			if (!Number.isFinite(idx)) return;
			me.wizardPocIndex = idx;
			me.wizardContact = (me.wizardContacts && me.wizardContacts[idx]) || null;
			me.renderWizContact();
		});
		me.$content.on("click.sqNew", ".sq-con-card-remove", (e) => {
			const idx = parseInt($(e.currentTarget).data("conIdx"));
			if (Array.isArray(me.wizardContacts)) {
				me.wizardContacts.splice(idx, 1);
				if (me.wizardPocIndex === idx) me.wizardPocIndex = 0;
				else if (me.wizardPocIndex > idx) me.wizardPocIndex--;
				me.wizardContact = me.wizardContacts[me.wizardPocIndex] || null;
			}
			me.renderWizContact();
		});

		// Add item
		me.$content.on("click.sqNew", "#sqAddItemBtn", (e) => {
			e.stopPropagation();
			const $m = me.$content.find("#sqAddItemMenu");
			$m.css("display", $m.css("display") === "none" ? "block" : "none");
		});
		$(document).on("click.sqNewItem", (e) => {
			if (!$(e.target).closest("#sqAddItemWrap").length) me.$content.find("#sqAddItemMenu").css("display", "none");
		});
		me.$content.on("click.sqNew", "[data-item-popup]", () => {
			me.$content.find("#sqAddItemMenu").css("display", "none");
			me.openItemPopup();
		});

		// Payment combo
		me.$content.on("change.sqNew", "#sqPayComboSelect", (e) => me.selectPayCombo(String($(e.currentTarget).val())));
		me.$content.on("change.sqNew", "#sqPayApprovedChk", (e) => { me._payApproved = $(e.currentTarget).prop("checked"); });

		// Attachments
		me.$content.on("change.sqNew", "#sqFileInput", (e) => me.handleFiles(e.target.files));

		// Submit
		me.$content.on("click.sqNew", "#sqSubmitForm", () => me.submitWizard());

		// Defaults
		if (!me.$content.find("#sqFCompany").val().trim()) me.$content.find("#sqFCompany").val(me.defaultCompanyName);
		me.loadCompanyAddresses(me.$content.find("#sqFCompany").val().trim());
		me.$content.find("#sqFTxnDate").val(frappe.datetime.get_today());
		me.renderPayCombos();
		me.renderWizContact();

		// Opportunity prefill
		if (frappe._supplierQuoteFromOpportunity) {
			const oppId = frappe._supplierQuoteFromOpportunity;
			frappe._supplierQuoteFromOpportunity = null;
			me.prefillFromOpportunity(oppId);
		}
	}

	// ─── OPPORTUNITY PREFILL ──────────────────────────────

	// ─── OPPORTUNITY PREFILL (entry) ──────────────────────
	prefillFromOpportunity(payload) {
		const me = this;
		if (!payload) return;

		// DEBUG: shows the exact payload shape opp-list handed over.
		console.log("[sq] opportunity prefill payload →", payload);

		const isObj = (typeof payload === "object" && payload !== null);

		// Normalise the Opportunity docname out of whatever opp-list stashed
		const oppId = String(
			isObj
				? (payload.opportunity || payload.opportunity || payload.opp_id ||
					payload.opportunity_name || payload.name || "")
				: payload
		).trim();

		if (!oppId) {
			console.warn("[sq] opportunity prefill: could not find an Opportunity name in the payload.", payload);
			// Object with no id — still try to prefill straight from the payload
			if (isObj) me._applyOpportunityPrefill({}, payload);
			return;
		}

		me.fromOpportunity = oppId;
		me.$content.find("#sqOppBanner").css("display", "flex").find("#sqOppBannerId").text(oppId);

		frappe.call({
			method: "frappe.client.get",
			args: { doctype: "Opportunity", name: oppId },
			callback: (r) => me._applyOpportunityPrefill(r.message || {}, isObj ? payload : {}),
			error: () => {
				frappe.show_alert({ message: `Could not load Opportunity ${oppId}.`, indicator: "orange" });
				me._applyOpportunityPrefill({}, isObj ? payload : {});
			},
		});
	}

	// ─── OPPORTUNITY PREFILL (apply) ──────────────────────
	//  opp = fetched Opportunity doc ; P = payload object (may be {})
	_applyOpportunityPrefill(opp, P) {
		const me = this;
		P = P || {};
		const pick = (...vals) => {
			for (const v of vals) if (v !== undefined && v !== null && v !== "") return v;
			return "";
		};
		const day = (v) => v ? String(v).slice(0, 10) : "";

		// ── Title ──────────────────────────────────────────
		me.$content.find("#sqFTitle").val(
			pick(P.title, P.subject, opp.title, me.fromOpportunity ? `Supplier Quotation against ${me.fromOpportunity}` : "")
		);

		// ── Company (+ its addresses for the shipping slot) ─
		const company = pick(P.company, opp.company, me.defaultCompanyName);
		if (company) {
			me.$content.find("#sqFCompany").val(company);
			me.loadCompanyAddresses(company);
		}

		// ── Dates ──────────────────────────────────────────
		me.$content.find("#sqFTxnDate").val(
			day(pick(P.transaction_date, opp.transaction_date)) || frappe.datetime.get_today()
		);
		const validTill = day(pick(P.valid_till, opp.valid_till));
		if (validTill) me.$content.find("#sqFValidTill").val(validTill);

		// ── Supplier (only if the payload carries one; an
		//    Opportunity has no supplier field) ─────────────
		const supplier = pick(P.supplier, P.supplier_name);
		if (supplier) {
			me.$content.find("#sqFSupplier").val(supplier).attr("data-docname", pick(P.supplier, supplier));
			me.onSupplierSelected(pick(P.supplier, supplier));
		}

		// ── Terms & Conditions ─────────────────────────────
		const tc = pick(P.tc_name, opp.tc_name);
		if (tc) {
			me.$content.find("#sqFTerms").val(tc);
			me.renderTermsContent(tc);
		}

		// ── Items ──────────────────────────────────────────
		// Payload items win if it carries them; otherwise use the doc's.
		const rawItems = (Array.isArray(P.items) && P.items.length)
			? P.items
			: (Array.isArray(opp.items) ? opp.items : []);

		me.wizardItems = rawItems.map(it => ({
			name: pick(it.item_name, it.item_code, it.name, "—"),
			code: pick(it.item_code, ""),
			brand: pick(it.brand, "—"),
			group: pick(it.item_group, "General"),
			description: pick(it.description, ""),
			_oppItemName: it.name || "",
			qty: Number(it.qty || 1),
			uom: pick(it.uom, it.stock_uom, "Nos"),
			// `spq_rate` on the Opportunity Item is the SUPPLIER-quote (buying) rate.
			// `rate` there is the selling price — never use it here.
			rate: Number(pick(it.spq_rate, it.buying_rate, 0)),
			rec: 0,
			_oppQty: Number(it.qty || 1),
			_oppRate: Number(pick(it.spq_rate, it.buying_rate, 0)),
		}));
		me.renderItemsTable();

		// ── Rates missing on the opportunity? fall back to
		//    each Item's last purchase rate ─────────────────
		me._fillMissingBuyingRates();

		// If a supplier came along, its tax template may need a nudge
		if (me._sqTaxCategory && company) me.autoSetTaxTemplate(me._sqTaxCategory, company);
	}

	// For any prefetched item with rate 0, pull the Item master's
	// last_purchase_rate / valuation_rate so the buyer isn't typing
	// every rate from scratch.
	_fillMissingBuyingRates() {
		const me = this;
		const codes = (me.wizardItems || [])
			.filter(it => !Number(it.rate) && it.code)
			.map(it => it.code);
		if (!codes.length) return;

		frappe.call({
			method: "frappe.client.get_list",
			args: {
				doctype: "Item",
				fields: ["name", "last_purchase_rate", "valuation_rate"],
				filters: [["Item", "name", "in", Array.from(new Set(codes))]],
				limit_page_length: 0,
			},
			callback: (r) => {
				const map = {};
				(r.message || []).forEach(row => {
					map[row.name] = Number(row.last_purchase_rate || row.valuation_rate || 0);
				});
				let touched = false;
				me.wizardItems.forEach(it => {
					if (!Number(it.rate) && map[it.code]) { it.rate = map[it.code]; touched = true; }
				});
				if (touched) me.renderItemsTable();
			},
		});
	}

	// ─── SUPPLIER SELECTED ────────────────────────────────
	onSupplierSelected(supplierIdentifier) {
		const me = this;
		if (!supplierIdentifier) return;
		const ident = String(supplierIdentifier).trim();
		if (!ident) return;

		// Resolve actual Supplier document (handles both name e.g. "Ingram Micro India Pvt Limited" 
		// and supplier_name e.g. "Ingram Micro India Private Limited")
		const fetchSupplierDoc = () => new Promise((resolve) => {
			frappe.call({
				method: "frappe.client.get_list",
				args: {
					doctype: "Supplier",
					fields: ["name", "supplier_name", "tax_category"],
					filters: [["Supplier", "name", "=", ident]],
					limit_page_length: 1
				},
				callback: (r1) => {
					const row = (r1 && r1.message && r1.message[0]);
					if (row) return resolve(row);
					// Try searching by supplier_name
					frappe.call({
						method: "frappe.client.get_list",
						args: {
							doctype: "Supplier",
							fields: ["name", "supplier_name", "tax_category"],
							filters: [["Supplier", "supplier_name", "=", ident]],
							limit_page_length: 1
						},
						callback: (r2) => {
							const row2 = (r2 && r2.message && r2.message[0]);
							if (row2) return resolve(row2);
							// Try fuzzy like search
							frappe.call({
								method: "frappe.client.get_list",
								args: {
									doctype: "Supplier",
									fields: ["name", "supplier_name", "tax_category"],
									filters: [["Supplier", "supplier_name", "like", `%${ident}%`]],
									limit_page_length: 1
								},
								callback: (r3) => {
									const row3 = (r3 && r3.message && r3.message[0]);
									resolve(row3 || { name: ident, supplier_name: ident });
								},
								error: () => resolve({ name: ident, supplier_name: ident })
							});
						},
						error: () => resolve({ name: ident, supplier_name: ident })
					});
				},
				error: () => resolve({ name: ident, supplier_name: ident })
			});
		});

		fetchSupplierDoc().then((supDoc) => {
			const docname = supDoc.name;
			const supName = supDoc.supplier_name || docname;

			me.selectedSupplierDoc = {
				name: docname,
				supplier_name: supName,
				contacts: [],
				isFetching: true
			};

			// Ensure inputs have canonical attributes
			me.$content.find("#sqFSupplier").val(supName).attr("data-docname", docname);

			// Tax category
			me._sqTaxCategory = supDoc.tax_category || "";
			if (me._sqTaxCategory) me.$content.find("#sqFTaxCategory").val(me._sqTaxCategory);
			me.autoSetTaxTemplate(me._sqTaxCategory, me.$content.find("#sqFCompany").val().trim());

			// Load addresses using docname
			me.loadSupplierAddresses(docname);

			// Query contacts via backend whitelist method to ignore user/sales permissions
			frappe.call({
				method: "renewal_module.custom_module.page.supplier_quote_list.supplier_quote_list.get_supplier_contacts",
				args: {
					supplier: docname || supName
				},
				callback: (r) => {
					me.selectedSupplierDoc.isFetching = false;
					me.selectedSupplierDoc.contacts = r.message || [];

					// Auto-add first contact if none added yet
					if (!Array.isArray(me.wizardContacts)) me.wizardContacts = [];
					if (me.wizardContacts.length === 0 && me.selectedSupplierDoc.contacts.length > 0) {
						me.wizardContacts.push({ ...me.selectedSupplierDoc.contacts[0] });
						me.wizardPocIndex = 0;
						me.wizardContact = { ...me.wizardContacts[0] };
					} else if (me.wizardContact) {
						const stillExists = me.selectedSupplierDoc.contacts.find(c => c.docname === me.wizardContact.docname);
						if (!stillExists && me.selectedSupplierDoc.contacts.length > 0) {
							me.wizardContacts = [{ ...me.selectedSupplierDoc.contacts[0] }];
							me.wizardPocIndex = 0;
							me.wizardContact = { ...me.wizardContacts[0] };
						}
					}

					if (me.wizardStep === 2) me.renderWizContact();
				},
				error: () => {
					if (me.selectedSupplierDoc) me.selectedSupplierDoc.isFetching = false;
				}
			});
		});
	}

	// ─── CONTACTS (opp-list clone) ─────────────────────────
	renderWizContact() {
		const me = this;
		const $card = me.$content.find("#sqContactCard");
		if (!$card.length) return;
		const supName = (me.selectedSupplierDoc && me.selectedSupplierDoc.supplier_name) || me.$content.find("#sqFSupplier").val() || "—";
		me.$content.find("#sqContactHeading").text(`Contacts — ${supName}`);
		const contacts = (me.selectedSupplierDoc && me.selectedSupplierDoc.contacts) || [];

		if (!Array.isArray(me.wizardContacts)) me.wizardContacts = [];
		if (!Number.isFinite(me.wizardPocIndex)) me.wizardPocIndex = 0;

		// Show/hide no-contacts notice
		if (contacts.length > 0 || me.wizardContacts.length > 0) {
			me.$content.find("#sqNoContactsMsg").hide();
		} else if (me.selectedSupplierDoc && !me.selectedSupplierDoc.isFetching) {
			me.$content.find("#sqNoContactsMsg").show();
		} else {
			me.$content.find("#sqNoContactsMsg").hide();
		}

		if (!me.wizardContacts.length) {
			$card.html(`
				<div style="border:2px dashed rgba(0,0,0,0.12);border-radius:12px;padding:32px;text-align:center;color:#9ca3af;">
					<i class="ti ti-user-plus" style="font-size:28px;display:block;margin-bottom:8px;color:#d1d5db;"></i>
					<div style="font-size:13px;font-weight:500;margin-bottom:4px;">No contacts added yet</div>
					<div style="font-size:12px;">Click <strong>Add Contact</strong> to pick from this supplier's contacts</div>
				</div>`);
			return;
		}

		const colors = ["#3b7ef8", "#16a34a", "#d97706", "#7c3aed", "#dc2626", "#0891b2"];
		$card.html(me.wizardContacts.map((c, idx) => {
			const av = (c.name || "?").substring(0, 1).toUpperCase();
			const color = colors[idx % colors.length];
			const isPoc = (me.wizardPocIndex === idx);
			return `
			<div class="ol-con-card" style="background:#fff;border:${isPoc ? "2px solid #3b7ef8" : "1px solid rgba(0,0,0,0.09)"};border-radius:14px;padding:16px 18px;display:flex;align-items:center;gap:14px;box-shadow:0 1px 6px rgba(0,0,0,0.06);position:relative;margin-bottom:10px;">
				<!-- Avatar -->
				<div style="width:42px;height:42px;border-radius:50%;background:${color}1a;border:2px solid ${color}33;
						display:flex;align-items:center;justify-content:center;font-family:Syne,sans-serif;
						font-size:16px;font-weight:700;color:${color};flex-shrink:0;">${me.escapeAttr(av)}</div>
				<!-- Info -->
				<div style="flex:1;min-width:0;">
					<div style="font-family:Syne,sans-serif;font-size:14px;font-weight:600;color:#111827;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
						${me.escapeAttr(c.name || "—")}
						${c.company ? `<span style="font-size:12px;font-weight:400;color:#6b7280;"> — ${me.escapeAttr(c.company)}</span>` : ""}
					</div>
					${c.email ? `<div style="display:flex;align-items:center;gap:6px;margin-top:5px;font-size:12px;color:#3b7ef8;"><i class="ti ti-mail" style="font-size:13px;color:#9ca3af;"></i>${me.escapeAttr(c.email)}</div>` : ""}
					${c.phone ? `<div style="display:flex;align-items:center;gap:6px;margin-top:3px;font-size:12px;color:#374151;"><i class="ti ti-device-mobile" style="font-size:13px;color:#9ca3af;"></i>${me.escapeAttr(c.phone)}</div>` : ""}
					${c.role ? `<div style="display:inline-flex;align-items:center;margin-top:6px;padding:2px 8px;border-radius:20px;background:rgba(59,126,248,0.08);font-size:10px;font-weight:600;color:#3b7ef8;">${me.escapeAttr(c.role)}</div>` : ""}
				</div>

				<label class="ol-poc-toggle" style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;">
					<input type="checkbox" class="sq-poc-check" data-poc-idx="${idx}" ${isPoc ? "checked" : ""}
						style="accent-color:#3b7ef8;width:14px;height:14px;cursor:pointer;">
					<span style="font-size:11px;font-weight:600;color:${isPoc ? "#3b7ef8" : "#9ca3af"};">
						${isPoc ? "✓ Point of Contact" : "Set as Point of Contact"}
					</span>
				</label>
				<!-- Remove -->
				<button class="sq-con-card-remove" data-con-idx="${idx}"
					style="position:absolute;top:10px;right:10px;width:24px;height:24px;border-radius:50%;
						border:1px solid rgba(0,0,0,0.08);background:transparent;color:#9ca3af;cursor:pointer;
						display:flex;align-items:center;justify-content:center;font-size:12px;"
					title="Remove">
					<i class="ti ti-x"></i>
				</button>
			</div>`;
		}).join(""));
	}

	openWizContactPicker() {
		const me = this;
		const rawVal = (me.$content.find("#sqFSupplier").val() || "").trim();
		const rawDocname = (me.$content.find("#sqFSupplier").attr("data-docname") || "").trim() || rawVal;
		const supplierDocname = (me.selectedSupplierDoc && me.selectedSupplierDoc.name) || rawDocname;
		const supplierName = (me.selectedSupplierDoc && me.selectedSupplierDoc.supplier_name) || rawVal || supplierDocname || "Supplier";
		$("#sqConPickerOverlay").remove();

		const $overlay = $(`
		<div id="sqConPickerOverlay">
			<div class="sq-con-modal-box">
				<!-- Header -->
				<div style="padding:18px 22px 14px;border-bottom:1px solid rgba(0,0,0,0.08);display:flex;align-items:center;justify-content:space-between;">
					<div>
						<div style="font-family:Syne,sans-serif;font-size:15px;font-weight:700;color:#111827;display:flex;align-items:center;gap:8px;"><i class="ti ti-user-plus" style="color:#3b7ef8;"></i> Add Contact</div>
						<div style="font-size:11px;color:#9ca3af;margin-top:3px;">Select a contact or add manually</div>
					</div>
					<button id="sqConPickerClose" style="width:30px;height:30px;border-radius:50%;border:1px solid rgba(0,0,0,0.1);background:transparent;color:#9ca3af;cursor:pointer;font-size:15px;display:flex;align-items:center;justify-content:center;"><i class="ti ti-x"></i></button>
				</div>
				<!-- Tabs -->
				<div style="display:flex;gap:4px;padding:10px 22px;border-bottom:1px solid rgba(0,0,0,0.08);background:#f8fafc;">
					<button class="sq-con-tab active" data-tab="existing" style="padding:6px 14px;border-radius:6px;border:1px solid rgba(59,126,248,0.3);background:#fff;font-family:DM Sans,sans-serif;font-size:12px;font-weight:600;cursor:pointer;color:#3b7ef8;">Existing Contacts</button>
					<button class="sq-con-tab" data-tab="manual" style="padding:6px 14px;border-radius:6px;border:1px solid transparent;background:transparent;font-family:DM Sans,sans-serif;font-size:12px;font-weight:500;cursor:pointer;color:#6b7280;">Add Manually</button>
				</div>
				<!-- Body: Existing contacts -->
				<div style="flex:1;overflow-y:auto;padding:16px 22px;" id="sqConPickerBody">
					<div style="text-align:center;padding:24px;color:#9ca3af;font-size:12px;">
						<i class="ti ti-loader" style="font-size:24px;display:block;margin-bottom:8px;color:#3b7ef8;"></i>
						Loading contacts…
					</div>
				</div>
				<!-- Manual form (styled exactly as opp-list) -->
				<div id="sqConManualForm" style="display:none;padding:16px 22px;flex:1;overflow-y:auto;">
					<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
						<div class="ol-field">
							<label class="ol-field-label">Full Name <span class="ol-req">*</span></label>
							<input class="ol-field-input" id="sqManName" placeholder="Contact full name">
						</div>
						<div class="ol-field">
							<label class="ol-field-label">Designation</label>
							<input class="ol-field-input" id="sqManRole" placeholder="e.g. Sales Manager">
						</div>
						<div class="ol-field">
							<label class="ol-field-label">Mobile</label>
							<input class="ol-field-input" id="sqManPhone" type="tel" placeholder="+91 XXXXX XXXXX">
						</div>
						<div class="ol-field">
							<label class="ol-field-label">Email</label>
							<input class="ol-field-input" id="sqManEmail" type="email" placeholder="email@company.com">
						</div>
						<div class="ol-field" style="grid-column:1/-1;">
							<label class="ol-field-label">Company / Supplier</label>
							<input class="ol-field-input" id="sqManCompany" placeholder="Company name" value="${me.escapeAttr(supplierName)}">
						</div>
					</div>
				</div>
				<!-- Footer -->
				<div style="padding:12px 22px;border-top:1px solid rgba(0,0,0,0.08);display:flex;justify-content:flex-end;gap:8px;background:#f8fafc;">
					<button id="sqConPickerCancel" style="padding:8px 16px;border-radius:6px;border:1px solid rgba(0,0,0,0.1);background:#fff;font-family:DM Sans,sans-serif;font-size:13px;cursor:pointer;color:#374151;">Cancel</button>
					<button id="sqConManualAdd" style="display:none;padding:8px 20px;border-radius:6px;border:none;background:#3b7ef8;color:#fff;font-family:DM Sans,sans-serif;font-size:13px;font-weight:600;cursor:pointer;"><i class="ti ti-check" style="margin-right:4px;"></i>Add Contact</button>
				</div>
			</div>
		</div>`);

		$("body").append($overlay);

		let availableContacts = [];

		const renderPickerItems = (contactList) => {
			const picked = Array.isArray(me.wizardContacts) ? me.wizardContacts : [];
			const isPicked = (c) => picked.some(p =>
				(c.docname && p.docname && c.docname === p.docname) ||
				((c.name || "") === (p.name || "") && (c.email || "") === (p.email || ""))
			);
			availableContacts = (contactList || []).filter(c => !isPicked(c));

			if (!availableContacts.length) {
				const emptyMsg = (contactList && contactList.length)
					? '<div style="text-align:center;padding:24px;color:#9ca3af;font-size:12px;"><i class="ti ti-checks" style="font-size:24px;display:block;margin-bottom:8px;color:#16a34a;"></i>All contacts already added.<br>Use <strong>Add Manually</strong> for more.</div>'
					: '<div style="text-align:center;padding:24px;color:#9ca3af;font-size:12px;"><i class="ti ti-search-off" style="font-size:24px;display:block;margin-bottom:8px;color:#d1d5db;"></i>No linked contacts found for this supplier.<br>Use <strong>Add Manually</strong> tab.</div>';
				$overlay.find("#sqConPickerBody").html(emptyMsg);
				return;
			}

			$overlay.find("#sqConPickerBody").html(availableContacts.map((c, ci) => `
				<div class="sq-con-pick-item" data-ci="${ci}">
					<div style="width:36px;height:36px;border-radius:50%;background:rgba(59,126,248,0.12);display:flex;align-items:center;justify-content:center;font-family:Syne,sans-serif;font-size:13px;font-weight:700;color:#3b7ef8;flex-shrink:0;">${(c.name || "?")[0].toUpperCase()}</div>
					<div style="flex:1;min-width:0;">
						<div style="font-size:13px;font-weight:600;color:#111827;">${me.escapeAttr(c.name)}</div>
						${c.role ? `<div style="font-size:11px;color:#6b7280;">${me.escapeAttr(c.role)}</div>` : ""}
						${c.email ? `<div style="font-size:11px;color:#3b7ef8;margin-top:2px;"><i class="ti ti-mail" style="font-size:12px;margin-right:4px;"></i>${me.escapeAttr(c.email)}</div>` : ""}
						${c.phone ? `<div style="font-size:11px;color:#374151;margin-top:2px;"><i class="ti ti-device-mobile" style="font-size:12px;margin-right:4px;"></i>${me.escapeAttr(c.phone)}</div>` : ""}
					</div>
					<i class="ti ti-plus" style="font-size:16px;color:#3b7ef8;flex-shrink:0;"></i>
				</div>`).join(""));
		};

		// Fetch dynamically if contacts list is currently empty
		if (me.selectedSupplierDoc && me.selectedSupplierDoc.contacts && me.selectedSupplierDoc.contacts.length) {
			renderPickerItems(me.selectedSupplierDoc.contacts);
		} else {
			const targetSupplier = supplierDocname || supplierName;
			frappe.call({
				method: "renewal_module.custom_module.page.supplier_quote_list.supplier_quote_list.get_supplier_contacts",
				args: { supplier: targetSupplier },
				callback: (r) => {
					const list = r.message || [];
					if (!me.selectedSupplierDoc) {
						me.selectedSupplierDoc = { name: supplierDocname || targetSupplier, supplier_name: supplierName || targetSupplier, contacts: [] };
					}
					me.selectedSupplierDoc.contacts = list;
					renderPickerItems(list);
					if (list.length) me.$content.find("#sqNoContactsMsg").hide();
				},
				error: () => renderPickerItems([])
			});
		}

		// Tab switching
		$overlay.on("click", ".sq-con-tab", function () {
			$overlay.find(".sq-con-tab").css({ background: "transparent", color: "#6b7280", "border-color": "transparent", "font-weight": "500" });
			$(this).css({ background: "#fff", color: "#3b7ef8", "border-color": "rgba(59,126,248,0.3)", "font-weight": "600" });
			const tab = $(this).data("tab");
			if (tab === "existing") {
				$overlay.find("#sqConPickerBody").show();
				$overlay.find("#sqConManualForm").hide();
				$overlay.find("#sqConManualAdd").hide();
			} else {
				$overlay.find("#sqConPickerBody").hide();
				$overlay.find("#sqConManualForm").show();
				$overlay.find("#sqConManualAdd").show();
			}
		});

		// Pick existing contact
		$overlay.on("click", ".sq-con-pick-item", function () {
			const ci = parseInt($(this).data("ci"));
			if (!availableContacts[ci]) return;
			if (!Array.isArray(me.wizardContacts)) me.wizardContacts = [];
			me.wizardContacts.push({ ...availableContacts[ci] });
			if (me.wizardContacts.length === 1) me.wizardPocIndex = 0;
			me.wizardContact = me.wizardContacts[me.wizardPocIndex] || null;
			me.renderWizContact();
			$overlay.remove();
		});

		// Add manual contact -> insert Contact doc in Frappe linked to Supplier
		$overlay.on("click", "#sqConManualAdd", () => {
			const fullName = $overlay.find("#sqManName").val().trim();
			if (!fullName) { frappe.msgprint("Please enter a name."); return; }
			const role = $overlay.find("#sqManRole").val().trim();
			const phone = $overlay.find("#sqManPhone").val().trim();
			const email = $overlay.find("#sqManEmail").val().trim();
			const company = $overlay.find("#sqManCompany").val().trim() || supplierName;

			const nameParts = fullName.split(" ");
			const firstName = nameParts[0] || fullName;
			const lastName = nameParts.slice(1).join(" ") || "";

			const $btn = $overlay.find("#sqConManualAdd");
			$btn.html('<i class="ti ti-loader"></i> Saving…').prop("disabled", true);

			const targetSupplierDocname = (me.selectedSupplierDoc && me.selectedSupplierDoc.name) || supplierDocname;

			frappe.call({
				method: "renewal_module.custom_module.page.supplier_quote_list.supplier_quote_list.add_supplier_contact",
				args: {
					first_name: firstName,
					last_name: lastName,
					email: email,
					phone: phone,
					role: role,
					supplier: targetSupplierDocname || supplierName
				},
				callback: (r) => {
					if (r && r.message) {
						const newContact = r.message;
						if (!me.selectedSupplierDoc) me.selectedSupplierDoc = { name: targetSupplierDocname, supplier_name: supplierName, contacts: [] };
						if (!Array.isArray(me.selectedSupplierDoc.contacts)) me.selectedSupplierDoc.contacts = [];
						me.selectedSupplierDoc.contacts.push(newContact);
						if (!Array.isArray(me.wizardContacts)) me.wizardContacts = [];
						me.wizardContacts.push(newContact);
						me.wizardPocIndex = me.wizardContacts.length - 1;
						me.wizardContact = newContact;
						me.renderWizContact();
						frappe.show_alert({ message: `Contact "${fullName}" created and linked to Supplier!`, indicator: "green" });
						$overlay.remove();
					} else {
						$btn.html('<i class="ti ti-check" style="margin-right:4px;"></i>Add Contact').prop("disabled", false);
						frappe.show_alert({ message: "Failed to create contact.", indicator: "red" });
					}
				},
				error: () => {
					$btn.html('<i class="ti ti-check" style="margin-right:4px;"></i>Add Contact').prop("disabled", false);
				}
			});
		});

		// Close
		$overlay.on("click", "#sqConPickerClose, #sqConPickerCancel", () => $overlay.remove());
		$overlay.on("click", (e) => { if ($(e.target).is($overlay)) $overlay.remove(); });
	}

	// ─── ADDRESS (wizard) ─────────────────────────────────
	loadSupplierAddresses(supplierDocname) {
		const me = this;
		if (!supplierDocname) { me.supplierAddresses = []; return; }
		me._fetchAddresses("Supplier", supplierDocname, (list) => {
			me.supplierAddresses = list;
			me._autoFillAddress("#sqFSupAddress", list, [a => a.primary]);
			me.renderWizAddressSlot("supplier");
		});
	}

	loadCompanyAddresses(company) {
		const me = this;
		if (!company) { me.companyAddresses = []; return; }
		me._fetchAddresses("Company", company, (list) => {
			me.companyAddresses = list;
			me._autoFillAddress("#sqFShipAddress", list, [a => a.shipping, a => a.primary]);
			me.renderWizAddressSlot("shipping");
		});
	}

	_autoFillAddress(inputSel, list, preferFns) {
		const $input = this.$content.find(inputSel);
		if (!$input.length || !list.length || ($input.val() || "").trim()) return;
		let pick = null;
		for (const fn of (preferFns || [])) { pick = list.find(fn); if (pick) break; }
		pick = pick || list[0];
		$input.val(pick.name);
	}

	renderWizAddressSlot(slotKey) {
		const me = this;
		const slot = me._wizAddrSlots && me._wizAddrSlots[slotKey];
		if (!slot) return;
		const $card = me.$content.find(`#${slot.cardId}`);
		if (!$card.length) return;
		const list = me[slot.listKey] || [];
		const name = (me.$content.find(`#${slot.inputId}`).val() || "").trim();
		const addr = list.find(a => a.name === name);

		if (!name || !addr) {
			$card.html(`
			<button type="button" class="sq-waddr-add" data-addr-slot="${slotKey}" style="width:100%;border:2px dashed rgba(0,0,0,0.14);border-radius:12px;padding:18px;display:flex;align-items:center;justify-content:center;gap:8px;background:#f7f8fa;color:#6b7280;cursor:pointer;font-size:13px;font-weight:500;">
				<i class="ti ti-plus" style="font-size:16px;color:${slot.accent};"></i> Add ${me.escapeAttr(slot.label)}
			</button>`);
			return;
		}
		const clr = slot.accent;
		const cityLine = [addr.city, addr.state, addr.pincode].filter(Boolean).join(", ");
		const badge = (txt, c) => `<span style="display:inline-flex;align-items:center;margin-left:6px;padding:1px 7px;border-radius:20px;background:${c}1a;font-size:9px;font-weight:700;color:${c};">${txt}</span>`;
		let badges = "";
		if (addr.primary) badges += badge("PRIMARY", "#16a34a");
		if (addr.shipping) badges += badge("SHIPPING", "#4f46e5");
		$card.html(`
		<div style="background:#fff;border:1px solid rgba(0,0,0,0.09);border-radius:14px;padding:14px 18px;display:flex;align-items:flex-start;gap:14px;box-shadow:0 1px 6px rgba(0,0,0,0.06);position:relative;">
			<div style="width:42px;height:42px;border-radius:50%;background:${clr}1a;border:2px solid ${clr}33;display:flex;align-items:center;justify-content:center;color:${clr};flex-shrink:0;"><i class="ti ${slot.icon}" style="font-size:18px;"></i></div>
			<div style="flex:1;min-width:0;">
				<div style="font-size:14px;font-weight:600;color:#111827;">${me.escapeAttr(addr.name)}${badges}</div>
				${addr.line1 ? `<div style="font-size:12px;color:#374151;margin-top:4px;">${me.escapeAttr(addr.line1)}</div>` : ""}
				${addr.line2 ? `<div style="font-size:12px;color:#374151;margin-top:2px;">${me.escapeAttr(addr.line2)}</div>` : ""}
				${cityLine ? `<div style="font-size:12px;color:#6b7280;margin-top:3px;"><i class="ti ti-building-community" style="font-size:13px;color:#9ca3af;margin-right:6px;"></i>${me.escapeAttr(cityLine)}</div>` : ""}
				<button type="button" class="sq-waddr-change" data-addr-slot="${slotKey}" style="margin-top:8px;background:transparent;border:none;color:${clr};font-size:11px;font-weight:600;cursor:pointer;padding:0;display:inline-flex;align-items:center;gap:4px;"><i class="ti ti-switch-horizontal" style="font-size:12px;"></i> Change</button>
			</div>
			<button type="button" class="sq-waddr-remove" data-addr-slot="${slotKey}" style="position:absolute;top:10px;right:10px;width:24px;height:24px;border-radius:50%;border:1px solid rgba(0,0,0,0.08);background:transparent;color:#9ca3af;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:12px;" title="Remove"><i class="ti ti-x"></i></button>
		</div>`);
	}

	openWizAddressPicker(slotKey) {
		const me = this;
		const slot = me._wizAddrSlots && me._wizAddrSlots[slotKey];
		if (!slot) return;
		const list = me[slot.listKey] || [];
		$("#sqWAddrPickerOverlay").remove();
		const rows = list.length
			? list.map((a, i) => {
				const cityLine = [a.city, a.state, a.pincode].filter(Boolean).join(", ");
				let tags = "";
				if (a.primary) tags += `<span style="font-size:9px;font-weight:700;color:#16a34a;margin-left:6px;">• PRIMARY</span>`;
				if (a.shipping) tags += `<span style="font-size:9px;font-weight:700;color:#4f46e5;margin-left:6px;">• SHIPPING</span>`;
				return `<div class="sq-waddr-pick" data-ai="${i}" style="display:flex;align-items:flex-start;gap:12px;padding:12px 14px;border:1.5px solid rgba(0,0,0,0.08);border-radius:10px;cursor:pointer;margin-bottom:8px;">
					<div style="width:34px;height:34px;border-radius:50%;background:${slot.accent}1a;display:flex;align-items:center;justify-content:center;color:${slot.accent};flex-shrink:0;"><i class="ti ti-map-pin" style="font-size:15px;"></i></div>
					<div style="flex:1;min-width:0;">
						<div style="font-size:13px;font-weight:600;color:#111827;">${me.escapeAttr(a.name)}${tags}</div>
						${a.line1 ? `<div style="font-size:11px;color:#6b7280;margin-top:2px;">${me.escapeAttr(a.line1)}</div>` : ""}
						${cityLine ? `<div style="font-size:11px;color:#9ca3af;">${me.escapeAttr(cityLine)}</div>` : ""}
					</div>
					<i class="ti ti-plus" style="font-size:16px;color:${slot.accent};flex-shrink:0;"></i>
				</div>`;
			}).join("")
			: `<div style="text-align:center;padding:24px;color:#9ca3af;font-size:12px;"><i class="ti ti-map-pin-off" style="font-size:24px;display:block;margin-bottom:8px;"></i>${me.escapeAttr(slot.empty)}</div>`;
		const $overlay = $(`
		<div id="sqWAddrPickerOverlay" style="position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:9000;display:flex;align-items:center;justify-content:center;padding:20px;">
			<div style="background:#fff;border-radius:16px;width:100%;max-width:520px;max-height:80vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.18);">
				<div style="padding:18px 22px 14px;border-bottom:1px solid rgba(0,0,0,0.08);display:flex;align-items:center;justify-content:space-between;">
					<div style="font-size:15px;font-weight:700;color:#111827;display:flex;align-items:center;gap:8px;"><i class="ti ${slot.icon}" style="color:${slot.accent};"></i> Select ${me.escapeAttr(slot.label)}</div>
					<button id="sqWAddrClose" style="width:30px;height:30px;border-radius:50%;border:1px solid rgba(0,0,0,0.1);background:transparent;color:#9ca3af;cursor:pointer;display:flex;align-items:center;justify-content:center;"><i class="ti ti-x"></i></button>
				</div>
				<div style="flex:1;overflow-y:auto;padding:16px 22px;">${rows}</div>
				<div style="padding:12px 22px;border-top:1px solid rgba(0,0,0,0.08);display:flex;justify-content:flex-end;background:#f8fafc;">
					<button id="sqWAddrCancel" style="padding:8px 16px;border-radius:6px;border:1px solid rgba(0,0,0,0.1);background:#fff;font-size:13px;cursor:pointer;color:#374151;">Cancel</button>
				</div>
			</div>
		</div>`);
		$("body").append($overlay);
		$overlay.on("click", ".sq-waddr-pick", function () {
			const a = list[parseInt($(this).data("ai"))];
			if (a) { me.$content.find(`#${slot.inputId}`).val(a.name); me.renderWizAddressSlot(slotKey); }
			$overlay.remove();
		});
		$overlay.on("mouseenter", ".sq-waddr-pick", function () { $(this).css({ "border-color": slot.accent, background: slot.accent + "0a" }); })
			.on("mouseleave", ".sq-waddr-pick", function () { $(this).css({ "border-color": "rgba(0,0,0,0.08)", background: "" }); });
		$overlay.on("click", "#sqWAddrClose, #sqWAddrCancel", () => $overlay.remove());
		$overlay.on("click", (e) => { if ($(e.target).is($overlay)) $overlay.remove(); });
	}

	// ─── WIZARD NAV ───────────────────────────────────────
	goWizardStep(n) {
		const me = this;
		me.wizardStep = n;
		me.$content.find(".sq-wiz-panel").removeClass("active");
		me.$content.find(`#sqPanel${n}`).addClass("active");
		me.$content.find(".sq-step").each(function () {
			const sn = parseInt($(this).data("step"));
			$(this).removeClass("active done");
			const $c = $(this).find(".sq-step-circle");
			if (sn === n) { $(this).addClass("active"); $c.html(sn); }
			else if (sn < n) { $(this).addClass("done"); $c.html('<i class="ti ti-check" style="font-size:13px;"></i>'); }
			else { $c.html(sn); }
		});
		me.$content.find("#sqProgressFill").css("width", (n / 7 * 100) + "%");
		if (n === 2) me.renderWizContact();
		if (n === 7) me.buildReview();
		$("#support-page-content").scrollTop(0);
	}

	validateWizardStep(n) {
		const me = this;
		if (n === 1) {
			if (!me.$content.find("#sqFTitle").val().trim()) { frappe.msgprint("Please enter a Title."); return false; }
			if (!me.$content.find("#sqFSupplier").val().trim()) { frappe.msgprint("Please select a Supplier."); return false; }
			if (!me.$content.find("#sqFCompany").val().trim()) { frappe.msgprint("Please select a Company."); return false; }

			if (!me.$content.find("#sqFQuotation").val().trim()) {        // ◄ NEW
				frappe.msgprint("Please select the Quotation this supplier quote is against.");
				return false;
			}
		}
		if (n === 4 && !me.wizardItems.length) { frappe.msgprint("Please add at least one item."); return false; }
		return true;
	}

	// ─── LIVE LINK SEARCH ─────────────────────────────────
	searchLiveLink($input, ddSel, doctype, labelField, itemClass, icon, extraFilters) {   // ◄ NEW arg
		const me = this;
		const q = ($input.val() || "").trim();
		const $dd = me.$content.find(ddSel);
		$dd.css({ width: $input.outerWidth() + "px" })
			.html(`<div style="padding:10px 12px;font-size:12px;color:#9ca3af;"><i class="ti ti-loader" style="margin-right:6px;"></i>Searching...</div>`).addClass("open");

		const timerKey = `_liveSearchTimer_${doctype}`;
		if (me[timerKey]) clearTimeout(me[timerKey]);
		me[timerKey] = setTimeout(() => {
			const filters = q ? [[doctype, labelField, "like", `%${q}%`]] : [];
			(extraFilters || []).forEach(f => filters.push(f));                              // ◄ NEW

			const fields = doctype === "Supplier"
				? ["name", "supplier_name", "supplier_group", "tax_category"]
				: doctype === "Quotation"
					? ["name", "customer_name", "grand_total", "opportunity", "status"]      // ◄ NEW
					: ["name"];

			frappe.call({
				method: "frappe.client.get_list",
				args: { doctype, fields, filters, limit_page_length: 12, order_by: doctype === "Quotation" ? "modified desc" : `${labelField} asc` },
				callback: (r) => {
					const rows = r.message || [];
					if (!rows.length) {
						$dd.html(`<div style="padding:12px;text-align:center;font-size:12px;color:#9ca3af;"><i class="ti ti-search-off"></i> No ${doctype} found</div>`);
						return;
					}
					$dd.html(rows.map(row => {
						const label = row.supplier_name || row.name;
						const av = String(label).substring(0, 2).toUpperCase();
						const meta = [];
						let sub = (row.name !== label) ? row.name : "";

						if (doctype === "Quotation") {                                       // ◄ NEW
							sub = row.customer_name || "";
							if (row.grand_total) meta.push(`<span><i class="ti ti-currency-rupee" style="font-size:10px;color:#9ca3af;margin-right:3px;"></i>${Number(row.grand_total).toLocaleString("en-IN")}</span>`);
							if (row.status) meta.push(`<span><i class="ti ti-circle-dot" style="font-size:10px;color:#9ca3af;margin-right:3px;"></i>${me.escapeAttr(row.status)}</span>`);
						} else {
							if (row.supplier_group) meta.push(`<span><i class="ti ti-users" style="font-size:10px;color:#9ca3af;margin-right:3px;"></i>${me.escapeAttr(row.supplier_group)}</span>`);
							if (row.tax_category) meta.push(`<span><i class="ti ti-percentage" style="font-size:10px;color:#9ca3af;margin-right:3px;"></i>${me.escapeAttr(row.tax_category)}</span>`);
						}

						return `
						<div class="sq-link-item ${itemClass.replace(".", "")}" style="display:flex;align-items:flex-start;gap:10px;padding:9px 12px;cursor:pointer;transition:.12s;"
							data-label="${me.escapeAttr(label)}" data-docname="${me.escapeAttr(row.name)}">
							<div style="width:28px;height:28px;border-radius:50%;background:rgba(79,70,229,0.12);color:#4f46e5;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex-shrink:0;">${me.escapeAttr(av)}</div>
							<div style="flex:1;min-width:0;">
								<div style="font-size:12px;font-weight:600;color:#111827;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${me.escapeAttr(label)}</div>
								${sub ? `<div style="font-size:10px;color:#9ca3af;">${me.escapeAttr(sub)}</div>` : ""}
								${meta.length ? `<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:3px;font-size:10px;color:#6b7280;">${meta.join("")}</div>` : ""}
							</div>
						</div>`;
					}).join("")).addClass("open");
					$dd.find(itemClass)
						.on("mouseenter", function () { $(this).css("background", "rgba(79,70,229,0.06)"); })
						.on("mouseleave", function () { $(this).css("background", ""); });
				},
			});
		}, 250);
	}

	linkKeyNav(e, ddSel) {
		const $dd = this.$content.find(ddSel || ".sq-link-dd");
		if (!$dd.hasClass("open")) return;
		const $items = $dd.find(".sq-link-item");
		let idx = $items.index($items.filter(".hi"));
		if (e.key === "ArrowDown") { e.preventDefault(); idx = Math.min(idx + 1, $items.length - 1); }
		else if (e.key === "ArrowUp") { e.preventDefault(); idx = Math.max(idx - 1, 0); }
		else if (e.key === "Enter" && idx >= 0) { e.preventDefault(); $items.eq(idx).trigger("mousedown"); return; }
		else if (e.key === "Escape") { $dd.removeClass("open"); return; }
		$items.removeClass("hi").eq(idx).addClass("hi");
	}

	// ─── ITEM POPUP ───────────────────────────────────────
	openItemPopup() {
		const me = this;
		const CATALOGUE = me.wizardERP_Items.length ? me.wizardERP_Items : [];
		const selected = new Set();
		const groups = [...new Set(CATALOGUE.map(i => i.group).filter(Boolean))].sort();
		const brands = [...new Set(CATALOGUE.map(i => i.brand).filter(g => g && g !== "—"))].sort();

		$("#sqItemOverlay").remove();
		const $overlay = $(`
		<div id="sqItemOverlay" style="position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:9000;display:flex;align-items:center;justify-content:center;padding:20px;">
			<div style="background:#fff;border-radius:16px;width:100%;max-width:800px;max-height:90vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.18);">
				<div style="padding:18px 22px 14px;border-bottom:1px solid rgba(0,0,0,0.08);display:flex;align-items:flex-start;justify-content:space-between;">
					<div>
						<div style="font-size:16px;font-weight:700;color:#111827;display:flex;align-items:center;gap:8px;"><i class="ti ti-box" style="color:#4f46e5;"></i>Add Item</div>
						<div style="font-size:11px;color:#9ca3af;margin-top:3px;">Search and select from the item catalogue — rate defaults to last purchase rate</div>
					</div>
					<button id="sqItemPopupClose" style="width:30px;height:30px;border-radius:50%;border:1px solid rgba(0,0,0,0.1);background:transparent;color:#9ca3af;cursor:pointer;display:flex;align-items:center;justify-content:center;"><i class="ti ti-x"></i></button>
				</div>
				<div style="display:flex;gap:8px;padding:10px 22px;border-bottom:1px solid rgba(0,0,0,0.08);background:#f8fafc;flex-wrap:wrap;">
					<div style="display:flex;align-items:center;gap:8px;flex:1;min-width:180px;background:#fff;border:1px solid rgba(0,0,0,0.1);border-radius:6px;padding:0 10px;height:32px;">
						<i class="ti ti-search" style="font-size:14px;color:#9ca3af;flex-shrink:0;"></i>
						<input id="sqItemSearch" placeholder="Search..." style="flex:1;border:none;background:transparent;outline:none;font-family:'DM Sans',sans-serif;font-size:12px;color:#111827;">
					</div>
					<select id="sqItemGroup" style="height:32px;padding:0 10px;border:1px solid rgba(0,0,0,0.1);border-radius:6px;background:#fff;font-size:12px;min-width:120px;outline:none;"><option value="">All Groups</option>${groups.map(g => `<option value="${me.escapeAttr(g)}">${me.escapeAttr(g)}</option>`).join("")}</select>
					<select id="sqItemBrand" style="height:32px;padding:0 10px;border:1px solid rgba(0,0,0,0.1);border-radius:6px;background:#fff;font-size:12px;min-width:120px;outline:none;"><option value="">All Brands</option>${brands.map(b => `<option value="${me.escapeAttr(b)}">${me.escapeAttr(b)}</option>`).join("")}</select>
				</div>
				<div id="sqItemBody" style="flex:1;overflow-y:auto;padding:16px 22px;display:flex;flex-direction:column;gap:8px;"></div>
				<div style="padding:14px 22px;border-top:1px solid rgba(0,0,0,0.08);display:flex;align-items:center;justify-content:space-between;background:#f8fafc;">
					<span id="sqItemSelCount" style="font-size:12px;font-weight:500;color:#6b7280;">0 item(s) selected</span>
					<div style="display:flex;gap:8px;">
						<button id="sqItemCancel" style="padding:8px 16px;border-radius:6px;border:1px solid rgba(0,0,0,0.1);background:#fff;font-size:13px;cursor:pointer;">Cancel</button>
						<button id="sqItemConfirm" style="padding:8px 20px;border-radius:6px;border:none;background:#4f46e5;color:#fff;font-size:13px;font-weight:600;cursor:pointer;"><i class="ti ti-check" style="margin-right:4px;"></i> Add Selected</button>
					</div>
				</div>
			</div>
		</div>`);
		$("body").append($overlay);
		const $body = $overlay.find("#sqItemBody");
		const updateSel = () => $overlay.find("#sqItemSelCount").text(selected.size + " item(s) selected");

		const renderBody = () => {
			const q = ($overlay.find("#sqItemSearch").val() || "").toLowerCase();
			const group = $overlay.find("#sqItemGroup").val();
			const brand = $overlay.find("#sqItemBrand").val();
			const filtered = CATALOGUE.filter(i =>
				(!q || (i.name || "").toLowerCase().includes(q) || (i.code || "").toLowerCase().includes(q)) &&
				(!group || i.group === group) && (!brand || i.brand === brand));
			$body.html(filtered.length
				? filtered.map(item => `
					<div class="sq-item-card" data-iid="${item.id}" style="cursor:pointer;display:flex;align-items:center;gap:16px;width:100%;padding:12px 18px;border:1.5px solid ${selected.has(item.id) ? "#4f46e5" : "rgba(0,0,0,0.08)"};border-radius:10px;background:${selected.has(item.id) ? "rgba(79,70,229,0.04)" : "#fff"};box-sizing:border-box;">
						<div style="width:20px;height:20px;border-radius:5px;flex-shrink:0;border:1.5px solid ${selected.has(item.id) ? "#4f46e5" : "rgba(0,0,0,0.2)"};background:${selected.has(item.id) ? "#4f46e5" : "transparent"};display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;">${selected.has(item.id) ? '<i class="ti ti-check"></i>' : ""}</div>
						<div style="flex:1;min-width:0;">
							<div style="font-size:13px;font-weight:600;color:#111827;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${me.escapeAttr(item.name)}</div>
							<div style="font-size:11px;color:#9ca3af;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${me.escapeAttr(item.code)}${item.brand && item.brand !== "—" ? ` · ${me.escapeAttr(item.brand)}` : ""}</div>
						</div>
						<div style="flex-shrink:0;width:160px;">${item.group ? `<span style="font-size:10px;font-weight:600;color:#6b7280;background:#f1f5f9;padding:3px 10px;border-radius:20px;white-space:nowrap;">${me.escapeAttr(item.group)}</span>` : ""}</div>
						<div style="flex-shrink:0;width:120px;text-align:right;">
							<div style="font-size:13px;font-weight:700;color:#4f46e5;">₹${Number(item.rate || 0).toLocaleString("en-IN")}</div>
							<div style="font-size:10px;color:#9ca3af;">last purchase</div>
						</div>
					</div>`).join("")
				: '<div style="text-align:center;padding:32px;color:#9ca3af;font-size:12px;"><i class="ti ti-search-off" style="font-size:28px;display:block;margin-bottom:8px;"></i>No items found</div>');
			$body.find(".sq-item-card").off("click").on("click", function () {
				const id = parseInt($(this).data("iid"));
				selected.has(id) ? selected.delete(id) : selected.add(id);
				updateSel(); renderBody();
			});
		};
		renderBody();
		$overlay.on("input change", "#sqItemSearch, #sqItemGroup, #sqItemBrand", renderBody);
		const closeIt = () => $overlay.remove();
		$overlay.on("click", "#sqItemPopupClose, #sqItemCancel", closeIt);
		$overlay.on("click", (e) => { if ($(e.target).is($overlay)) closeIt(); });
		$overlay.on("click", "#sqItemConfirm", () => {
			CATALOGUE.filter(i => selected.has(i.id)).forEach(item => {
				me.wizardItems.push({
					name: item.name || "", code: item.code || "", brand: item.brand || "—",
					group: item.group || "General", description: item.description || "",
					qty: 1, uom: item.uom || "Nos", rate: Number(item.rate || 0), rec: 0,
				});
			});
			me.renderItemsTable();
			closeIt();
		});
	}

	// ─── ITEMS TABLE (wizard) ─────────────────────────────
	renderItemsTable() {
		const me = this;
		const $wrap = me.$content.find("#sqItemsTbody");
		if (!$wrap.length) return;

		if (!me.wizardItems.length) {
			$wrap.html(`<div style="text-align:center;padding:36px;color:#9ca3af;font-size:12px;">
				<i class="ti ti-inbox" style="font-size:28px;display:block;margin-bottom:8px;"></i>
				No items added yet. Click <strong>+ Add Item</strong> to get started.
			</div>`);
			me.calcTotals();
			return;
		}
		const fmtINR = n => Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

		let cards = "";
		me.wizardItems.forEach((item, idx) => {
			const amt = Number(item.qty || 0) * Number(item.rate || 0);
			const hasDesc = item.description && String(item.description).replace(/<[^>]*>/g, "").trim().length > 0;
			cards += `
<div class="sq-item-card2 sq-drag-row" data-idx="${idx}" draggable="true">
	<div class="sq-ic-row1">
		<div class="sq-ic-grip" title="Drag to reorder"><i class="ti ti-grip-vertical"></i></div>
		<div class="sq-ic-num">${idx + 1}</div>
		<div class="sq-ic-item sq-ic-replace" data-idx="${idx}" title="Click to change item">
			<div class="sq-ic-name">${me.escapeAttr(item.name || "—")}</div>
			<div class="sq-ic-sub">${item.code ? me.escapeAttr(item.code) : ""}${item.code && item.brand && item.brand !== "—" ? "  ·  " : ""}${item.brand && item.brand !== "—" ? me.escapeAttr(item.brand) : ""}</div>
		</div>
		<div class="sq-ic-field" style="width:64px;">
			<label class="sq-ic-label">Qty</label>
			<input class="sq-item-qty sq-ic-input" type="number" min="1" step="1" value="${item.qty}" style="text-align:right;">
		</div>
		<div class="sq-ic-field" style="width:80px;">
			<label class="sq-ic-label">UOM</label>
			<div class="sq-ic-roval sq-uom-cell" style="white-space:nowrap;border:1px solid rgba(0,0,0,0.10);border-radius:6px;padding:0 8px;height:32px;display:flex;align-items:center;justify-content:flex-start;background:#fff;width:100%;box-sizing:border-box;font-size:12px;color:#374151;">${me.escapeAttr(item.uom || "Nos")}</div>
		</div>
		<div class="sq-ic-field" style="width:130px;">
			<label class="sq-ic-label">Rate (₹)</label>
			<input class="sq-item-rate sq-ic-input" type="number" min="0" step="0.01" value="${item.rate}" style="text-align:right;">
		</div>
		<div class="sq-ic-field" style="width:150px;">
			<label class="sq-ic-label">Amount</label>
			<div class="sq-ic-sa sq-sa-cell" style="white-space:nowrap;border:1px solid rgba(0,0,0,0.10);border-radius:6px;padding:0 8px;height:32px;display:flex;align-items:center;justify-content:flex-end;background:#fff;width:100%;box-sizing:border-box;font-size:12px;font-weight:700;color:#111827;">₹${fmtINR(amt)}</div>
		</div>
		<div class="sq-ic-field" style="width:50px;align-items:center;margin-left:auto;">
			<label class="sq-ic-label">Rec.</label>
			<div style="height:32px;display:flex;align-items:center;justify-content:center;">
				<input class="sq-item-rec" type="checkbox" data-idx="${idx}" ${item.rec ? "checked" : ""} style="width:17px;height:17px;accent-color:#16a34a;cursor:pointer;margin:0;">
			</div>
		</div>
		<div class="sq-ic-field" style="width:34px;align-items:center;">
			<label class="sq-ic-label">Desc</label>
			<button class="sq-ic-desc-btn ${hasDesc ? "has-desc" : ""}" data-idx="${idx}" type="button" title="Edit description"><i class="ti ${hasDesc ? "ti-file-check" : "ti-file-text"}"></i></button>
		</div>
		<div class="sq-ic-field" style="width:34px;align-items:center;">
			<label class="sq-ic-label">&nbsp;</label>
			<button class="sq-item-del-btn sq-ic-del" data-idx="${idx}" type="button" title="Remove item"><i class="ti ti-trash"></i></button>
		</div>
	</div>
</div>`;
		});
		$wrap.html(cards);
		me.calcTotals();
		me.initDragDrop();
		me.bindItemCards();
	}

	bindItemCards() {
		const me = this;
		const fmt = v => "₹" + Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

		me.$content.off("input.sqCard change.sqCard", "#sqItemsTbody .sq-item-qty, #sqItemsTbody .sq-item-rate")
			.on("input.sqCard change.sqCard", "#sqItemsTbody .sq-item-qty, #sqItemsTbody .sq-item-rate", (e) => {
				const $card = $(e.currentTarget).closest(".sq-item-card2");
				const idx = parseInt($card.data("idx"));
				if (!Number.isFinite(idx) || !me.wizardItems[idx]) return;
				me.wizardItems[idx].qty = parseFloat($card.find(".sq-item-qty").val()) || 1;
				me.wizardItems[idx].rate = parseFloat($card.find(".sq-item-rate").val()) || 0;
				$card.find(".sq-sa-cell").text(fmt(me.wizardItems[idx].qty * me.wizardItems[idx].rate));
				me.calcTotals();
			});

		me.$content.off("change.sqCardRec", "#sqItemsTbody .sq-item-rec")
			.on("change.sqCardRec", "#sqItemsTbody .sq-item-rec", (e) => {
				const idx = parseInt($(e.currentTarget).data("idx"));
				if (!Number.isFinite(idx) || !me.wizardItems[idx]) return;
				me.wizardItems[idx].rec = $(e.currentTarget).prop("checked") ? 1 : 0;
			});

		me.$content.off("click.sqCard", "#sqItemsTbody .sq-ic-replace")
			.on("click.sqCard", "#sqItemsTbody .sq-ic-replace", () => me.openItemPopup());

		me.$content.off("click.sqCard", "#sqItemsTbody .sq-ic-desc-btn")
			.on("click.sqCard", "#sqItemsTbody .sq-ic-desc-btn", (e) => {
				e.stopPropagation();
				me.openItemDescModal(parseInt($(e.currentTarget).data("idx")));
			});

		me.$content.off("click.sqCard", "#sqItemsTbody .sq-item-del-btn")
			.on("click.sqCard", "#sqItemsTbody .sq-item-del-btn", (e) => {
				e.stopPropagation();
				const idx = parseInt($(e.currentTarget).data("idx"));
				if (!Number.isFinite(idx) || !me.wizardItems[idx]) return;
				me._showDeleteConfirm(me.wizardItems[idx].name || `Item ${idx + 1}`, () => {
					me.wizardItems.splice(idx, 1);
					me.renderItemsTable();
				});
			});
	}

	openItemDescModal(idx) {
		const me = this;
		if (!me.wizardItems[idx]) return;
		$("#sqDescModalOverlay").remove();
		const itemName = me.wizardItems[idx].name || `Item ${idx + 1}`;
		const $overlay = $(`
		<div id="sqDescModalOverlay" style="position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:9000;display:flex;align-items:center;justify-content:center;padding:20px;">
			<div style="background:#fff;border-radius:16px;width:100%;max-width:640px;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.18);">
				<div style="padding:16px 20px 12px;border-bottom:1px solid rgba(0,0,0,0.08);display:flex;align-items:center;justify-content:space-between;">
					<div><div style="font-size:15px;font-weight:700;color:#111827;display:flex;align-items:center;gap:8px;"><i class="ti ti-align-left" style="color:#4f46e5;"></i> Description</div>
						<div style="font-size:11px;color:#9ca3af;margin-top:2px;max-width:560px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${me.escapeAttr(itemName)}</div></div>
					<button id="sqDescClose" style="width:28px;height:28px;border-radius:50%;border:1px solid rgba(0,0,0,0.1);background:transparent;color:#9ca3af;cursor:pointer;display:flex;align-items:center;justify-content:center;"><i class="ti ti-x"></i></button>
				</div>
				<div style="flex:1;overflow-y:auto;padding:16px 20px;"><div id="sqDescEditorHost"></div></div>
				<div style="padding:12px 20px;border-top:1px solid rgba(0,0,0,0.08);background:#f8fafc;display:flex;justify-content:flex-end;gap:8px;">
					<button id="sqDescCancel" style="padding:7px 16px;border-radius:6px;border:1px solid rgba(0,0,0,0.1);background:#fff;font-size:13px;cursor:pointer;color:#374151;">Cancel</button>
					<button id="sqDescSave" style="padding:7px 18px;border-radius:6px;border:none;background:#4f46e5;color:#fff;font-size:13px;font-weight:600;cursor:pointer;"><i class="ti ti-check" style="margin-right:4px;"></i> Save</button>
				</div>
			</div>
		</div>`);
		$("body").append($overlay);
		const ctrl = frappe.ui.form.make_control({ parent: $overlay.find("#sqDescEditorHost").get(0), df: { fieldname: "sq_desc_modal", fieldtype: "Text Editor", label: "" }, render_input: true });
		ctrl.set_value(me.wizardItems[idx].description || "");
		const close = () => $overlay.remove();
		$overlay.on("click", "#sqDescClose, #sqDescCancel", close);
		$overlay.on("click", (e) => { if ($(e.target).is($overlay)) close(); });
		$overlay.on("click", "#sqDescSave", () => {
			me.wizardItems[idx].description = ctrl.get_value() || "";
			const hasDesc = String(me.wizardItems[idx].description).replace(/<[^>]*>/g, "").trim().length > 0;
			const $btn = me.$content.find(`#sqItemsTbody .sq-ic-desc-btn[data-idx="${idx}"]`);
			$btn.toggleClass("has-desc", hasDesc);
			$btn.find("i").attr("class", `ti ${hasDesc ? "ti-file-check" : "ti-file-text"}`);
			close();
		});
	}

	calcTotals() {
		const me = this;
		let total = 0, totalQty = 0;
		me.wizardItems.forEach((item) => {
			total += Number(item.qty || 0) * Number(item.rate || 0);
			totalQty += Number(item.qty || 0);
		});
		const fmt = n => "₹ " + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
		me.$content.find("#sqSumQtyLabel").text(totalQty % 1 === 0 ? totalQty : totalQty.toFixed(1));
		me.$content.find("#sqSumGrand").text(fmt(total));
		return total;
	}

	initDragDrop() {
		const me = this;
		const $tbody = me.$content.find("#sqItemsTbody");
		let dragIdx = null;
		$tbody.find(".sq-drag-row").each(function () {
			const el = this;
			const idx = parseInt($(el).data("idx"));
			el.addEventListener("dragstart", (e) => { dragIdx = idx; e.dataTransfer.effectAllowed = "move"; $(el).css("opacity", "0.4"); });
			el.addEventListener("dragend", () => { $(el).css("opacity", "1"); $tbody.find(".sq-drag-row").css("border-top", ""); });
			el.addEventListener("dragover", (e) => { e.preventDefault(); $tbody.find(".sq-drag-row").css("border-top", ""); if (parseInt($(el).data("idx")) !== dragIdx) $(el).css("border-top", "2px solid #4f46e5"); });
			el.addEventListener("drop", (e) => {
				e.preventDefault();
				const dropIdx = parseInt($(el).data("idx"));
				if (dragIdx === null || dragIdx === dropIdx) return;
				const moved = me.wizardItems.splice(dragIdx, 1)[0];
				me.wizardItems.splice(dropIdx, 0, moved);
				dragIdx = null;
				me.renderItemsTable();
			});
		});
	}

	handleFiles(files) {
		const me = this;
		[...files].forEach(f => {
			me.wizardFiles.push(f);
			const ext = f.name.split(".").pop().toLowerCase();
			const imap = { pdf: "ti-file-type-pdf", doc: "ti-file-type-doc", docx: "ti-file-type-doc", xls: "ti-file-spreadsheet", xlsx: "ti-file-spreadsheet", png: "ti-photo", jpg: "ti-photo" };
			me.$content.find("#sqAttPreview").append(`
				<div class="sq-att-item" data-fname="${me.escapeAttr(f.name)}">
					<i class="ti ${imap[ext] || "ti-file"}" style="font-size:18px;color:#4f46e5;flex-shrink:0;"></i>
					<span style="font-size:11px;font-weight:500;color:#111827;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${me.escapeAttr(f.name)}</span>
					<i class="ti ti-x" style="font-size:13px;color:#9ca3af;cursor:pointer;flex-shrink:0;" data-del-file="${me.escapeAttr(f.name)}"></i>
				</div>`);
		});
		me.$content.off("click.sqFile", "[data-del-file]").on("click.sqFile", "[data-del-file]", function () {
			const name = $(this).data("delFile");
			me.wizardFiles = me.wizardFiles.filter(f => f.name !== name);
			$(this).closest(".sq-att-item").remove();
		});
	}

	// ─── TAXES ────────────────────────────────────────────
	autoSetTaxTemplate(taxCategory, company) {
		const me = this;
		if (!company) return;
		const filters = [["company", "=", company], ["disabled", "=", 0]];
		if (taxCategory) filters.push(["tax_category", "=", taxCategory]);
		frappe.call({
			method: "frappe.client.get_list",
			args: { doctype: "Purchase Taxes and Charges Template", filters, fields: ["name"], limit_page_length: 1 },
			callback: (rt) => {
				const tpl = (rt.message && rt.message[0] && rt.message[0].name) || "";
				if (tpl) { me.$content.find("#sqFTaxes").val(tpl); me.renderTaxBreakdown(tpl); }
			},
		});
	}

	renderTaxBreakdown(templateName) {
		const me = this;
		const $box = me.$content.find("#sqTaxBreakdown");
		if (!templateName) { $box.hide().empty(); return; }
		const netTotal = (me.wizardItems || []).reduce((s, it) => s + Number(it.qty || 0) * Number(it.rate || 0), 0);

		frappe.call({
			method: "frappe.client.get",
			args: { doctype: "Purchase Taxes and Charges Template", name: templateName },
			callback: (r) => {
				const taxes = (r.message && r.message.taxes) || [];
				if (!taxes.length) { $box.hide().empty(); return; }
				const fmt = n => "₹ " + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
				let cumulativeTax = 0;
				const rows = taxes.map((t, i) => {
					const rate = Number(t.rate || 0);
					const chargeType = t.charge_type || "On Net Total";
					let amount = 0;
					if (chargeType === "On Net Total") amount = netTotal * rate / 100;
					else if (chargeType === "Actual") amount = Number(t.tax_amount || 0);
					else if (chargeType === "On Previous Row Total") amount = (netTotal + cumulativeTax) * rate / 100;
					else amount = netTotal * rate / 100;
					cumulativeTax += amount;
					return `
					<tr style="border-bottom:1px solid rgba(0,0,0,0.06);">
						<td style="padding:9px 10px;color:#9ca3af;font-size:11px;text-align:center;">${i + 1}</td>
						<td style="padding:9px 10px;font-size:12px;color:#111827;font-weight:500;">${me.escapeAttr(chargeType)}</td>
						<td style="padding:9px 10px;font-size:12px;color:#374151;max-width:180px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${me.escapeAttr(t.account_head || t.description || "—")}</td>
						<td style="padding:9px 10px;font-size:12px;text-align:right;color:#374151;">${rate}</td>
						<td style="padding:9px 10px;font-size:12px;text-align:right;color:#6b7280;">${fmt(netTotal)}</td>
						<td style="padding:9px 10px;font-size:12px;text-align:right;font-weight:600;color:#4f46e5;">${fmt(amount)}</td>
						<td style="padding:9px 10px;font-size:12px;text-align:right;font-weight:700;color:#111827;">${fmt(netTotal + cumulativeTax)}</td>
					</tr>`;
				}).join("");
				me._wizTaxAmount = cumulativeTax;

				$box.html(`
				<div style="font-size:13px;font-weight:600;color:#111827;margin-bottom:10px;">Purchase Taxes and Charges</div>
				<div style="border:1px solid rgba(0,0,0,0.08);border-radius:10px;overflow:hidden;">
					<table style="width:100%;border-collapse:collapse;">
						<thead><tr style="background:#f8fafc;">
							<th style="padding:10px;width:42px;font-size:11px;font-weight:600;color:#6b7280;text-align:center;">No.</th>
							<th style="padding:10px;font-size:11px;font-weight:600;color:#6b7280;text-align:left;">Type</th>
							<th style="padding:10px;font-size:11px;font-weight:600;color:#6b7280;text-align:left;">Account Head</th>
							<th style="padding:10px;font-size:11px;font-weight:600;color:#6b7280;text-align:right;">Tax Rate</th>
							<th style="padding:10px;font-size:11px;font-weight:600;color:#6b7280;text-align:right;">Net Amount</th>
							<th style="padding:10px;font-size:11px;font-weight:600;color:#6b7280;text-align:right;">Amount (INR)</th>
							<th style="padding:10px;font-size:11px;font-weight:600;color:#6b7280;text-align:right;">Total (INR)</th>
						</tr></thead>
						<tbody>${rows}</tbody>
						<tfoot><tr style="background:#f8fafc;">
							<td colspan="5" style="padding:10px;text-align:right;font-size:11px;font-weight:600;color:#9ca3af;text-transform:uppercase;">Total Taxes</td>
							<td style="padding:10px;text-align:right;font-weight:700;font-size:13px;color:#4f46e5;">${fmt(cumulativeTax)}</td>
							<td style="padding:10px;text-align:right;font-weight:700;font-size:14px;color:#111827;">${fmt(netTotal + cumulativeTax)}</td>
						</tr></tfoot>
					</table>
				</div>`).show();
			},
			error: () => $box.hide().empty(),
		});
	}

	// ─── PAYMENT TERMS ────────────────────────────────────
	_payComboConfig() {
		return {
			i: { adv: 100, del: 0, after: 0, permission: false },
			ii: { adv: 0, del: 100, after: 0, permission: false },
			iii: { adv: 50, del: 25, after: 25, permission: false },
			iv: { adv: 50, del: 50, after: 0, permission: false },
			v: { adv: 0, del: 0, after: 100, permission: false },
			vi: { adv: 0, del: 50, after: 50, permission: false },
			custom: { adv: 0, del: 0, after: 0, permission: false, custom: true },
		};
	}

	_payTermValues() {
		const me = this;
		const cfg = me._payComboConfig()[me._payCombo] || {};
		const isCustom = !!cfg.custom;
		const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
		return {
			isCustom, permission: !!cfg.permission,
			adv: isCustom ? num(me._payCustomAdv) : num(cfg.adv),
			del: isCustom ? num(me._payCustomDel) : num(cfg.del),
			after: isCustom ? num(me._payCustomAfter) : num(cfg.after),
			delDays: num(me._payDelDays, 0),
			afterDays: num(me._payAfterDays, 0),
		};
	}

	_payPercentValid() {
		const v = this._payTermValues();
		return Math.round(v.adv + v.del + v.after) === 100;
	}

	renderPayCombos() {
		const me = this;
		const $sel = me.$content.find("#sqPayComboSelect");
		if (!$sel.length) return;
		const combos = me._payComboConfig();
		const describe = (c) => {
			const parts = [];
			if (c.adv) parts.push(`Advance ${c.adv}%`);
			if (c.del) parts.push(`On Delivery ${c.del}%`);
			if (c.after) parts.push(`After Delivery ${c.after}%`);
			return parts.join(" / ") + (c.permission ? "  (Approval)" : "");
		};
		$sel.html(['<option value="">Select payment terms…</option>']
			.concat(Object.keys(combos).map(key => {
				const label = combos[key].custom ? "Custom (enter manually)" : describe(combos[key]);
				return `<option value="${key}" ${me._payCombo === key ? "selected" : ""}>${me.escapeAttr(label)}</option>`;
			})).join(""));
	}

	selectPayCombo(key) {
		const me = this;
		const c = me._payComboConfig()[key];
		if (!c) return;
		me._payCombo = key;
		me._payApproved = false;
		me._payCustomAdv = 0; me._payCustomDel = 0; me._payCustomAfter = 0;
		me._payDelDays = 0; me._payAfterDays = 0;
		me.renderPayCombos();
		me.$content.find("#sqPayApprovalWrap").toggle(!!c.permission);
		me.$content.find("#sqPayApprovedChk").prop("checked", false);
		me.renderPaymentTermsTable();
		me.renderPaymentScheduleFromCombo();
	}

	renderPaymentTermsTable() {
		const me = this;
		const $box = me.$content.find("#sqPayTermsTable");
		if (!me._payCombo) { $box.hide().empty(); return; }
		const v = me._payTermValues();
		const PCT_OPTS = [0, 25, 50, 75, 100];
		const DAY_OPTS = [0, 7, 15, 30, 45, 60];

		const pctCell = (key, val) => v.isCustom
			? `<select class="sq-pt-pct sq-field-input" data-pt="${key}" style="height:30px;text-align:center;width:84px;">${PCT_OPTS.map(o => `<option value="${o}" ${Number(val) === o ? "selected" : ""}>${o}%</option>`).join("")}</select>`
			: `<div style="font-weight:700;color:#111827;">${val}%</div>`;
		const daysCell = (key, val, editable) => editable
			? `<select class="sq-pt-days sq-field-input" data-pt="${key}" style="height:30px;text-align:center;width:74px;">${DAY_OPTS.map(o => `<option value="${o}" ${Number(val) === o ? "selected" : ""}>${o}</option>`).join("")}</select>`
			: `<div style="color:#9ca3af;">${val || 0}</div>`;
		const termCol = (pctHtml, daysHtml) => `
			<td style="padding:0;border-left:1px solid rgba(0,0,0,0.08);">
				<div style="padding:10px;border-bottom:1px solid rgba(0,0,0,0.06);">${pctHtml}</div>
				<div style="padding:10px;">${daysHtml}</div>
			</td>`;
		const total = Math.round(v.adv + v.del + v.after);
		const totalOk = total === 100;

		$box.html(`
		<div style="font-size:13px;font-weight:600;color:#111827;margin-bottom:10px;">Payment Terms</div>
		<div style="border:1px solid rgba(0,0,0,0.08);border-radius:10px;overflow:hidden;">
			<table style="width:100%;border-collapse:collapse;text-align:center;">
				<thead><tr style="background:#f8fafc;">
					<th style="padding:10px;width:64px;font-size:11px;font-weight:600;color:#6b7280;border-right:1px solid rgba(0,0,0,0.08);"></th>
					<th style="padding:10px;font-size:11px;font-weight:600;color:#6b7280;border-left:1px solid rgba(0,0,0,0.08);">Advance</th>
					<th style="padding:10px;font-size:11px;font-weight:600;color:#6b7280;border-left:1px solid rgba(0,0,0,0.08);">On Delivery</th>
					<th style="padding:10px;font-size:11px;font-weight:600;color:#6b7280;border-left:1px solid rgba(0,0,0,0.08);">After Delivery</th>
				</tr></thead>
				<tbody><tr>
					<td style="padding:0;border-right:1px solid rgba(0,0,0,0.08);font-size:11px;font-weight:600;color:#6b7280;">
						<div style="padding:10px;border-bottom:1px solid rgba(0,0,0,0.06);">%</div>
						<div style="padding:10px;">Days</div>
					</td>
					${termCol(pctCell("adv", v.adv), daysCell("advDays", 0, false))}
					${termCol(pctCell("del", v.del), daysCell("delDays", v.delDays, true))}
					${termCol(pctCell("after", v.after), daysCell("afterDays", v.afterDays, true))}
				</tr></tbody>
			</table>
		</div>
		<div style="display:flex;justify-content:flex-end;margin-top:6px;">
			<span style="font-size:11px;font-weight:600;color:${totalOk ? "#16a34a" : "#dc2626"};">Total: ${total}%${totalOk ? "" : " — must equal 100%"}</span>
		</div>`).show();

		$box.off("change.sqPT", ".sq-pt-pct").on("change.sqPT", ".sq-pt-pct", function () {
			const key = $(this).data("pt"); const val = parseFloat(this.value) || 0;
			if (key === "adv") me._payCustomAdv = val;
			else if (key === "del") me._payCustomDel = val;
			else if (key === "after") me._payCustomAfter = val;
			me.renderPaymentTermsTable();
			me.renderPaymentScheduleFromCombo();
		});
		$box.off("change.sqPTd", ".sq-pt-days").on("change.sqPTd", ".sq-pt-days", function () {
			const key = $(this).data("pt"); const val = parseInt(this.value) || 0;
			if (key === "delDays") me._payDelDays = val;
			else if (key === "afterDays") me._payAfterDays = val;
			me.renderPaymentScheduleFromCombo();
		});
	}

	renderPaymentScheduleFromCombo() {
		const me = this;
		const $box = me.$content.find("#sqPaymentSchedule");
		if (!me._payCombo) { $box.hide().empty(); me._payMilestones = []; return; }
		const v = me._payTermValues();
		const subtotal = (me.wizardItems || []).reduce((s, it) => s + Number(it.qty || 0) * Number(it.rate || 0), 0);
		const grandTotal = subtotal + Number(me._wizTaxAmount || 0);
		const fmt = n => "₹ " + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

		const milestones = [];
		if (v.adv) milestones.push({ label: "Advance", portion: v.adv, credit_days: 0, amount: grandTotal * v.adv / 100 });
		if (v.del) milestones.push({ label: `On Delivery${v.delDays ? ` (${v.delDays} days)` : ""}`, portion: v.del, credit_days: v.delDays, amount: grandTotal * v.del / 100 });
		if (v.after) milestones.push({ label: `After Delivery (${v.afterDays} days)`, portion: v.after, credit_days: v.afterDays, amount: grandTotal * v.after / 100 });
		me._payMilestones = milestones;

		const rows = milestones.length
			? milestones.map((m, i) => `
				<tr style="border-bottom:1px solid rgba(0,0,0,0.06);">
					<td style="padding:9px 10px;color:#9ca3af;font-size:11px;text-align:center;">${i + 1}</td>
					<td style="padding:9px 10px;font-size:12px;color:#111827;">${me.escapeAttr(m.label)}</td>
					<td style="padding:9px 10px;font-size:12px;color:#374151;">${m.credit_days > 0 ? m.credit_days + " days" : "0 (on invoice)"}</td>
					<td style="padding:9px 10px;font-size:12px;text-align:right;color:#374151;">${m.portion}%</td>
					<td style="padding:9px 10px;font-size:12px;text-align:right;font-weight:700;color:#4f46e5;">${fmt(m.amount)}</td>
				</tr>`).join("")
			: `<tr><td colspan="5" style="padding:14px;text-align:center;color:#9ca3af;font-size:12px;">Set percentages above to generate the schedule.</td></tr>`;

		$box.html(`
		<div style="font-size:13px;font-weight:600;color:#111827;margin:16px 0 10px;">Payment Schedule <span style="font-size:11px;font-weight:500;color:#9ca3af;">(on grand total incl. tax)</span></div>
		<div style="border:1px solid rgba(0,0,0,0.08);border-radius:10px;overflow:hidden;">
			<table style="width:100%;border-collapse:collapse;">
				<thead><tr style="background:#f8fafc;">
					<th style="padding:10px;width:42px;font-size:11px;font-weight:600;color:#6b7280;text-align:center;">No.</th>
					<th style="padding:10px;font-size:11px;font-weight:600;color:#6b7280;text-align:left;">Milestone</th>
					<th style="padding:10px;font-size:11px;font-weight:600;color:#6b7280;text-align:left;">Due Days</th>
					<th style="padding:10px;font-size:11px;font-weight:600;color:#6b7280;text-align:right;">Portion</th>
					<th style="padding:10px;font-size:11px;font-weight:600;color:#6b7280;text-align:right;">Amount</th>
				</tr></thead>
				<tbody>${rows}</tbody>
			</table>
		</div>`).show();
	}

	renderTermsContent(termsName) {
		const me = this;
		const $box = me.$content.find("#sqTermsContent");
		if (!termsName) { $box.hide().empty(); return; }
		frappe.call({
			method: "frappe.client.get",
			args: { doctype: "Terms and Conditions", name: termsName },
			callback: (r) => {
				const html = (r.message && r.message.terms) || "";
				if (!html) { $box.hide().empty(); return; }
				$box.html(`
					<div style="font-size:13px;font-weight:600;color:#111827;margin:14px 0 10px;">Terms &amp; Conditions Preview</div>
					<div style="border:1px solid rgba(0,0,0,0.08);border-radius:10px;padding:14px 16px;background:#f8fafc;font-size:12px;color:#374151;line-height:1.6;max-height:240px;overflow-y:auto;">${html}</div>
				`).show();
			},
			error: () => $box.hide().empty(),
		});
	}

	// ─── REVIEW ───────────────────────────────────────────
	buildReview() {
		const me = this;
		const g = id => (me.$content.find(id).val() || "—").trim();
		const subtotal = me.calcTotals();
		const tax = Number(me._wizTaxAmount || 0);
		const fmt = n => "₹ " + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
		const title = g("#sqFTitle"), supplier = g("#sqFSupplier"), company = g("#sqFCompany");
		const txnDate = g("#sqFTxnDate"), validTill = g("#sqFValidTill");
		const taxes = g("#sqFTaxes"), taxCat = g("#sqFTaxCategory"), terms = g("#sqFTerms");
		const supAddr = g("#sqFSupAddress"), shipAddr = g("#sqFShipAddress");
		const contacts = Array.isArray(me.wizardContacts) && me.wizardContacts.length
			? me.wizardContacts
			: (me.wizardContact ? [me.wizardContact] : []);
		const pocIdx = Number.isFinite(me.wizardPocIndex) ? me.wizardPocIndex : 0;
		const c = contacts[pocIdx] || contacts[0] || null;
		me.wizardContact = c;

		const contactHTML = contacts.length
			? `<div style="display:flex;flex-direction:column;gap:8px;padding:6px 0;">
				${contacts.map((con, idx) => {
				const isPoc = (idx === pocIdx);
				return `
						<div style="display:flex;align-items:center;gap:12px;padding:8px 10px;border-radius:8px;background:${isPoc ? "rgba(59,126,248,0.06)" : "#f8fafc"};border:1px solid ${isPoc ? "rgba(59,126,248,0.2)" : "rgba(0,0,0,0.05)"};">
							<div style="width:32px;height:32px;border-radius:50%;background:rgba(59,126,248,0.12);display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;color:#3b7ef8;flex-shrink:0;">${me.escapeAttr((con.name || "?")[0].toUpperCase())}</div>
							<div style="flex:1;min-width:0;">
								<div style="font-weight:600;font-size:13px;color:#111827;">${me.escapeAttr(con.name || "—")}${isPoc ? ` <span style="font-size:10px;color:#3b7ef8;font-weight:700;margin-left:6px;">✓ POC</span>` : ""}</div>
								${con.email ? `<div style="font-size:11px;color:#3b7ef8;margin-top:2px;"><i class="ti ti-mail" style="font-size:11px;margin-right:4px;color:#9ca3af;"></i>${me.escapeAttr(con.email)}</div>` : ""}
								${con.phone ? `<div style="font-size:11px;color:#374151;margin-top:2px;"><i class="ti ti-device-mobile" style="font-size:11px;margin-right:4px;color:#9ca3af;"></i>${me.escapeAttr(con.phone)}</div>` : ""}
							</div>
						</div>`;
			}).join("")}
			</div>`
			: '<div style="padding:16px;text-align:center;color:#9ca3af;font-size:12px;">No contact selected</div>';

		const itemsHTML = me.wizardItems.length
			? `<table style="width:100%;border-collapse:collapse;font-size:12px;">
				<thead><tr style="background:#f8fafc;">
					<th style="padding:7px 10px;text-align:left;font-size:10px;font-weight:700;text-transform:uppercase;color:#9ca3af;border-bottom:1px solid rgba(0,0,0,0.08);">#</th>
					<th style="padding:7px 10px;text-align:left;font-size:10px;font-weight:700;text-transform:uppercase;color:#9ca3af;border-bottom:1px solid rgba(0,0,0,0.08);">Item</th>
					<th style="padding:7px 10px;text-align:center;font-size:10px;font-weight:700;text-transform:uppercase;color:#9ca3af;border-bottom:1px solid rgba(0,0,0,0.08);">Rec.</th>
					<th style="padding:7px 10px;text-align:right;font-size:10px;font-weight:700;text-transform:uppercase;color:#9ca3af;border-bottom:1px solid rgba(0,0,0,0.08);">Qty</th>
					<th style="padding:7px 10px;text-align:right;font-size:10px;font-weight:700;text-transform:uppercase;color:#9ca3af;border-bottom:1px solid rgba(0,0,0,0.08);">Rate</th>
					<th style="padding:7px 10px;text-align:right;font-size:10px;font-weight:700;text-transform:uppercase;color:#9ca3af;border-bottom:1px solid rgba(0,0,0,0.08);">Amount</th>
				</tr></thead>
				<tbody>${me.wizardItems.map((item, i) => `
					<tr style="border-bottom:1px solid rgba(0,0,0,0.06);">
						<td style="padding:8px 10px;color:#9ca3af;font-size:11px;">${i + 1}</td>
						<td style="padding:8px 10px;"><div style="font-weight:600;color:#111827;">${me.escapeAttr(item.name)}</div>${item.code ? `<div style="font-size:10px;color:#9ca3af;">${me.escapeAttr(item.code)}</div>` : ""}</td>
						<td style="padding:8px 10px;text-align:center;">${item.rec ? '<i class="ti ti-circle-check" style="color:#16a34a;font-size:15px;"></i>' : '<span style="color:#cbd5e1;">—</span>'}</td>
						<td style="padding:8px 10px;text-align:right;">${item.qty}</td>
						<td style="padding:8px 10px;text-align:right;">₹${Number(item.rate || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
						<td style="padding:8px 10px;text-align:right;font-weight:600;">₹${(Number(item.qty || 0) * Number(item.rate || 0)).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
					</tr>`).join("")}</tbody>
				<tfoot>
					<tr style="background:#f8fafc;"><td colspan="5" style="padding:8px 10px;text-align:right;font-size:12px;color:#6b7280;">Subtotal</td><td style="padding:8px 10px;text-align:right;font-weight:600;">${fmt(subtotal)}</td></tr>
					<tr style="background:#f8fafc;"><td colspan="5" style="padding:8px 10px;text-align:right;font-size:12px;color:#6b7280;">Total Tax</td><td style="padding:8px 10px;text-align:right;font-weight:600;">${fmt(tax)}</td></tr>
					<tr style="background:#f8fafc;"><td colspan="5" style="padding:10px;text-align:right;font-weight:700;font-size:13px;color:#111827;">Grand Total</td><td style="padding:10px;text-align:right;font-weight:700;font-size:15px;color:#4f46e5;">${fmt(subtotal + tax)}</td></tr>
				</tfoot>
			</table>`
			: '<div style="padding:20px;text-align:center;color:#9ca3af;font-size:12px;">No items added</div>';

		me.$content.find("#sqReviewContent").html(`
		<div style="grid-column:1/-1;background:linear-gradient(135deg,#6366f1 0%,#4f46e5 100%);border-radius:14px;padding:20px 24px;color:#fff;margin-bottom:4px;">
			<div style="font-size:10px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;opacity:.7;margin-bottom:6px;">New Supplier Quotation</div>
			<div style="font-size:20px;font-weight:700;margin-bottom:10px;">${me.escapeAttr(title !== "—" ? title : supplier)}</div>
			<div style="display:flex;gap:24px;flex-wrap:wrap;font-size:12px;opacity:.85;">
				<span><i class="ti ti-truck" style="margin-right:4px;"></i>${me.escapeAttr(supplier)}</span>
				${validTill !== "—" ? `<span><i class="ti ti-calendar-due" style="margin-right:4px;"></i>Valid till ${me.escapeAttr(validTill)}</span>` : ""}
				${me.fromOpportunity ? `<span><i class="ti ti-link" style="margin-right:4px;"></i>From ${me.escapeAttr(me.fromOpportunity)}</span>` : ""}
			</div>
		</div>
		<div class="sq-review-card">
			<div class="sq-review-card-title">Quotation Details</div>
			<div class="sq-review-row"><span>Title</span><span>${me.escapeAttr(title)}</span></div>
			<div class="sq-review-row"><span>Supplier</span><span>${me.escapeAttr(supplier)}</span></div>
			<div class="sq-review-row"><span>Company</span><span>${me.escapeAttr(company)}</span></div>
			<div class="sq-review-row"><span>Date</span><span>${me.escapeAttr(txnDate)}</span></div>
			${validTill !== "—" ? `<div class="sq-review-row"><span>Valid Till</span><span>${me.escapeAttr(validTill)}</span></div>` : ""}
			${taxCat !== "—" && taxCat ? `<div class="sq-review-row"><span>Tax Category</span><span>${me.escapeAttr(taxCat)}</span></div>` : ""}
			${taxes !== "—" ? `<div class="sq-review-row"><span>Taxes &amp; Charges</span><span>${me.escapeAttr(taxes)}</span></div>` : ""}
			${terms !== "—" ? `<div class="sq-review-row"><span>Terms &amp; Conditions</span><span>${me.escapeAttr(terms)}</span></div>` : ""}
			${supAddr !== "—" ? `<div class="sq-review-row"><span>Supplier Address</span><span>${me.escapeAttr(supAddr)}</span></div>` : ""}
			${shipAddr !== "—" ? `<div class="sq-review-row"><span>Shipping Address</span><span>${me.escapeAttr(shipAddr)}</span></div>` : ""}
			<div class="sq-review-row"><span>Attachments</span><span>${me.wizardFiles.length} file(s)</span></div>
		</div>
		<div class="sq-review-card">
			<div class="sq-review-card-title">Contact</div>
			${contactHTML}
		</div>
		<div style="grid-column:1/-1;" class="sq-review-card">
			<div class="sq-review-card-title">Items (${me.wizardItems.length})</div>
			<div style="overflow-x:auto;margin-top:8px;">${itemsHTML}</div>
		</div>`);
	}

	// ─── SUBMIT ───────────────────────────────────────────
	async submitWizard() {
		const me = this;
		const REC_FIELD = "recommended_";           // ← keep identical to injectDetailItems()
		if (!me.validateWizardStep(1)) { me.goWizardStep(1); return; }
		if (!me.wizardItems.length) { frappe.msgprint("Please add at least one item."); me.goWizardStep(4); return; }

		const supplier = (me.$content.find("#sqFSupplier").attr("data-docname") || "").trim()
			|| (me.selectedSupplierDoc && me.selectedSupplierDoc.name) || "";
		if (!supplier) { frappe.msgprint("Please select a Supplier."); me.goWizardStep(1); return; }

		const quotationId = (me.$content.find("#sqFQuotation").attr("data-docname") || "").trim()
			|| me.wizardQuotation || "";                              // ◄ NEW
		if (!quotationId) {
			frappe.msgprint("Quotation is required on a Supplier Quotation.");
			me.goWizardStep(1);
			return;
		}

		// payment terms gates
		const payCombo = me._payComboConfig()[me._payCombo];
		if (me._payCombo && !me._payPercentValid()) {
			const v = me._payTermValues();
			frappe.msgprint(`Payment term percentages must total 100%. Currently ${Math.round(v.adv + v.del + v.after)}%.`);
			me.goWizardStep(6); return;
		}
		if (me._payCombo && payCombo && payCombo.permission && !me._payApproved) {
			frappe.msgprint("This payment term requires approval. Tick the approval confirmation in the Terms step before submitting.");
			me.goWizardStep(6); return;
		}

		// taxes
		const taxesTemplate = me.$content.find("#sqFTaxes").val().trim();
		let taxRows = [];
		if (taxesTemplate) {
			try {
				const tr = await frappe.call({ method: "frappe.client.get", args: { doctype: "Purchase Taxes and Charges Template", name: taxesTemplate } });
				taxRows = ((tr.message && tr.message.taxes) || []).map(t => ({
					charge_type: t.charge_type, account_head: t.account_head, description: t.description,
					rate: t.rate, cost_center: t.cost_center, category: t.category,
					add_deduct_tax: t.add_deduct_tax, included_in_print_rate: t.included_in_print_rate,
				}));
			} catch (e) { }
		}

		// terms text
		const termsTemplate = me.$content.find("#sqFTerms").val().trim();
		let termsText = "";
		if (termsTemplate) {
			try {
				const tt = await frappe.call({ method: "frappe.client.get", args: { doctype: "Terms and Conditions", name: termsTemplate } });
				termsText = (tt.message && tt.message.terms) || "";
			} catch (e) { }
		}

		// payment schedule
		const baseDate = me.$content.find("#sqFTxnDate").val() || frappe.datetime.get_today();
		let paymentSchedule = [];
		if (me._payCombo) {
			me.renderPaymentScheduleFromCombo();
			paymentSchedule = (me._payMilestones || []).map(m => ({
				description: m.label,
				due_date_based_on: "Day(s) after invoice date",
				credit_days: Number(m.credit_days || 0),
				due_date: frappe.datetime.add_days(baseDate, Number(m.credit_days || 0)),
				invoice_portion: m.portion,
				payment_amount: m.amount,
			}));
		}

		const items = me.wizardItems.map(it => ({
			item_code: it.code || "",
			item_name: it.name || "",
			description: it.description || it.name || "",
			qty: Number(it.qty || 0),
			uom: it.uom || "Nos",
			rate: Number(it.rate || 0),
			amount: Number(it.qty || 0) * Number(it.rate || 0),
			opportunity_item: it._oppItemName || "",      // ◄ NEW
			[REC_FIELD]: it.rec ? 1 : 0,
		}));

		const contacts = Array.isArray(me.wizardContacts) && me.wizardContacts.length
			? me.wizardContacts
			: (me.wizardContact ? [me.wizardContact] : []);
		const pocIdx = Number.isFinite(me.wizardPocIndex) ? me.wizardPocIndex : 0;
		const primaryContact = contacts[pocIdx] || contacts[0] || me.wizardContact || null;
		me.wizardContact = primaryContact;

		const contactsListRows = contacts
			.filter(c => c && (c.docname || c.name))
			.map((c, i) => ({
				doctype: "Renewal Contacts",
				user_name: c.docname || c.name || "",
				email_id: c.email || "",
				mobile_no: c.phone || "",
				designation: c.role || "",
				poc: (i === pocIdx) ? 1 : 0
			}));

		const doc = {
			doctype: "Supplier Quotation",
			supplier: supplier,
			quotation_id: quotationId,
			subject: me.$content.find("#sqFTitle").val().trim(),
			company: me.$content.find("#sqFCompany").val().trim(),
			transaction_date: baseDate,
			valid_till: me.$content.find("#sqFValidTill").val().trim() || "",
			supplier_address: me.$content.find("#sqFSupAddress").val().trim() || "",
			shipping_address: me.$content.find("#sqFShipAddress").val().trim() || "",
			contact_person: (primaryContact && primaryContact.docname) || "",
			contact_display: (primaryContact && primaryContact.name) || (primaryContact && primaryContact.docname) || "",
			contact_email: (primaryContact && primaryContact.email) || "",
			contact_mobile: (primaryContact && primaryContact.phone) || "",
			contacts_list: contactsListRows,
			tax_category: me._sqTaxCategory || "",
			taxes_and_charges: taxesTemplate || "",
			taxes: taxRows,
			tc_name: termsTemplate || "",
			terms: termsText,
			payment_schedule: paymentSchedule,
			opportunity: me.fromOpportunity || "",     // ◄ NEW
			items,
		};

		frappe.call({
			method: "frappe.client.insert",
			args: { doc },
			callback: (r) => {
				if (!r.message) return;
				const docname = r.message.name;
				me.hasFetched = false;
				const done = () => {
					frappe.show_alert({ message: "Supplier Quotation created!", indicator: "green" });
					frappe.set_route("supplier-quote-list", docname);
				};
				if (!me.wizardFiles.length) { done(); return; }
				// upload staged attachments, then route
				let pending = me.wizardFiles.length;
				me.wizardFiles.forEach(file => {
					const reader = new FileReader();
					reader.onload = () => {
						frappe.call({
							method: "frappe.client.attach_file",
							args: {
								filename: file.name,
								filedata: String(reader.result).split(",")[1],
								doctype: "Supplier Quotation",
								docname: docname,
								decode_base64: true,
							},
							always: () => { if (--pending <= 0) done(); },
						});
					};
					reader.onerror = () => { if (--pending <= 0) done(); };
					reader.readAsDataURL(file);
				});
			},
			error: () => frappe.show_alert({ message: "Failed to create Supplier Quotation.", indicator: "red" }),
		});
	}
}

// ═══════════════════════════════════════════════════════════
//  HTML TEMPLATES  (detail + newForm filled in Part 2 / Part 3)
// ═══════════════════════════════════════════════════════════
frappe.supplier_quote_list_page_template = {
	detail: `
	<div class="sq-page">
	<div class="page-wrap">
 
		<!-- Breadcrumb band (buying-side indigo) -->
		<div class="doctype-band" style="position:sticky;top:0;z-index:50;width:100%;display:flex;align-items:center;gap:14px;padding:16px 22px;margin-bottom:16px;border-radius:12px;background:linear-gradient(135deg,#6366f1 0%,#4f46e5 100%);box-shadow:0 4px 14px rgba(79,70,229,0.25);">
			<div style="width:44px;height:44px;border-radius:11px;background:rgba(255,255,255,0.18);display:flex;align-items:center;justify-content:center;flex-shrink:0;"><i class="ti ti-file-invoice" style="font-size:22px;color:#fff;"></i></div>
			<div style="flex:1;min-width:0;">
				<div style="font-size:18px;font-weight:700;color:#fff;letter-spacing:-.01em;">Supplier Quotation</div>
				<ol class="breadcrumb" style="background:transparent;padding:0;margin:2px 0 0;display:flex;align-items:center;">
					<li class="breadcrumb-item"><a href="javascript:void(0)" style="color:rgba(255,255,255,0.75);font-size:12px;">Buying</a></li>
					<li class="breadcrumb-item" style="padding-left:5px;"><a href="/app/supplier-quote-list" class="sq-back-btn" style="color:rgba(255,255,255,0.75);font-size:12px;">Supplier Quotations</a></li>
					<li class="breadcrumb-item active" style="padding-left:5px;font-size:12px;color:#fff;font-weight:600;" id="sqBreadcrumbId">—</li>
				</ol>
			</div>
		</div>
 
		<!-- Top split -->
		<div class="top-split">
			<div class="top-left1">
				<div class="subject-label" id="sqSubjectLabel" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:420px;">—</div>
				<div class="top-left-row1">
					<div class="customer-avatar">--</div>
					<div class="customer-info">
						<div class="customer-name">—</div>
						<div class="customer-sub">Owner · —</div>
					</div>
					<span class="badge" id="statusBadge"><i class="ti ti-circle-dot"></i> Draft</span>
				</div>
				<div class="fin-grid">
					<div class="fin-card"><div class="fin-label">Net Total</div><div class="fin-value" id="sqNetTotal"><span class="currency">₹</span>0.00</div></div>
					<div class="fin-card"><div class="fin-label">Taxes</div><div class="fin-value" id="sqTaxTotal">₹0.00</div></div>
					<div class="fin-card"><div class="fin-label">Grand Total</div><div class="fin-value profit" id="sqGrandTotal">₹0.00</div></div>
				</div>
			</div>
 
			<div class="top-right1">
				<div class="top-actions-row">
					<div class="header-title">Supplier Quotation Detail</div>
					<button class="btn btn-primary" id="sqBtnSubmit" type="button" title="Submit" style="background:#16a34a;border-color:transparent;"><i class="ti ti-send"></i> Submit</button>
					<div id="sqConnectionsWrap" style="position:relative;display:inline-block;">
						<button class="btn" id="sqBtnConnections" type="button" title="Connections"><i class="ti ti-link"></i> Connections <i class="ti ti-chevron-down" style="font-size:11px;"></i></button>
					</div>
					<button class="btn" id="sqBtnPdf" type="button" title="Download PDF"><i class="ti ti-file-type-pdf"></i> PDF</button>
					<div class="vdivider"></div>
					<button class="btn btn-primary" id="sqBtnCreatePo" type="button"><i class="ti ti-plus"></i> Create PO</button>
				</div>
 
				<div style="display:flex;flex-direction:column;gap:0;">
					<div style="display:grid;grid-template-columns:1fr 1fr;border-bottom:1px solid rgba(0,0,0,0.06);">
						<div style="display:flex;align-items:center;gap:10px;padding:10px 14px;border-right:1px solid rgba(0,0,0,0.06);">
							<span class="sq-mi-label"><i class="ti ti-calendar"></i> Date</span>
							<span class="sq-mi-val" id="sqMetaTxnDate">—</span>
						</div>
						<div style="display:flex;align-items:center;gap:10px;padding:10px 14px;">
							<span class="sq-mi-label"><i class="ti ti-calendar-due"></i> Valid Till</span>
							<span class="sq-mi-val" id="sqMetaValidTill">—</span>
						</div>
					</div>
					<div style="display:grid;grid-template-columns:1fr 1fr;border-bottom:1px solid rgba(0,0,0,0.06);">
						<div style="display:flex;align-items:center;gap:10px;padding:10px 14px;border-right:1px solid rgba(0,0,0,0.06);">
							<span class="sq-mi-label"><i class="ti ti-link"></i> Opportunity</span>
							<span class="sq-mi-val" id="sqMetaOpp">—</span>
						</div>
						<div style="display:flex;align-items:center;gap:10px;padding:10px 14px;">
							<span class="sq-mi-label"><i class="ti ti-link"></i> Quotation</span>
							<span class="sq-mi-val" id="sqMetaQuotation">—</span>
						</div>
					</div>
					<div style="display:flex;align-items:center;gap:10px;padding:10px 14px;">
						<span class="sq-mi-label"><i class="ti ti-building"></i> Company</span>
						<div style="position:relative;display:flex;align-items:center;gap:6px;justify-content:flex-start;flex:1;min-width:0;">
							<a id="sqCompanyOpen" href="#" target="_blank" style="display:none;order:2;flex-shrink:0;color:#4f46e5;text-decoration:none;align-items:center;justify-content:center;" title="Open Company"><i class="ti ti-external-link" style="font-size:14px;"></i></a>
							<input id="sqMetaCompanyInput" placeholder="Search company…" autocomplete="off" style="width:100%;max-width:calc(100% - 26px);border:none;border-bottom:1px dashed transparent;background:transparent;outline:none;font-size:14px;font-weight:500;text-align:right;color:#111827;" onfocus="this.style.borderColor='#4f46e5';" onblur="this.style.borderColor='transparent';">
							<div id="sqMetaCompanyDD" style="display:none;position:absolute;top:calc(100% + 4px);left:0;width:240px;max-height:200px;overflow-y:auto;background:#fff;border:1px solid rgba(0,0,0,0.1);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,0.1);z-index:200;"></div>
						</div>
					</div>
					
				</div>
			</div>
		</div>

		<!-- CONTACTS CARD -->
		<div class="card" style="padding:16px 18px;">
			<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
				<div style="display:flex;align-items:center;gap:8px;">
					<i class="ti ti-users" style="font-size:15px;color:#374151;"></i>
					<span style="font-size:13px;font-weight:700;color:#111827;">Contacts</span>
					<span id="sqContactCount"
						style="background:#e5e7eb;color:#6b7280;font-size:10px;font-weight:700;
							padding:1px 7px;border-radius:10px;">0</span>
				</div>
				<button id="sqAddContactDetailBtn" class="btn btn-primary" type="button"
					style="height:28px;padding:0 12px;font-size:12px;
						display:flex;align-items:center;gap:4px;">
					<i class="ti ti-plus" style="font-size:13px;"></i> Add Contact
				</button>
			</div>
			<div id="sqDetailContactsList"
				style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;">
				<div style="font-size:12px;color:#9ca3af;padding:4px 0;">Loading…</div>
			</div>
		</div>
 
		<!-- ADDRESS -->
		<div class="card">
			<div class="section-head"><div class="section-title">Address</div></div>
			<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:6px;">
				<div><label class="sq-field-label" style="display:block;margin-bottom:8px;">Supplier Address</label><div id="sqDetailSupAddrCard"></div></div>
				<div><label class="sq-field-label" style="display:block;margin-bottom:8px;">Shipping Address</label><div id="sqDetailShipAddrCard"></div></div>
			</div>
		</div>
 
		<!-- ITEMS -->
		<div class="card">
			<div class="section-head"><div class="section-title">Items</div></div>
			<div style="border:1px solid rgba(0,0,0,0.08);border-radius:10px;overflow:hidden;background:#f8fafc;">
				<div id="sqItemsTableBody" style="max-height:460px;overflow-y:auto;padding:10px;display:flex;flex-direction:column;gap:10px;">
					<div style="text-align:center;padding:32px;color:#9ca3af;font-size:12px;">Loading...</div>
				</div>
			</div>
			<div id="sqItemsSaveBar" style="display:none;margin-top:12px;padding:10px 14px;background:rgba(79,70,229,0.08);border:1px solid rgba(79,70,229,0.25);border-radius:8px;align-items:center;justify-content:space-between;">
				<span style="font-size:12px;color:#4f46e5;font-weight:600;">You have unsaved changes</span>
				<button class="btn btn-primary" id="sqSaveItemsBtn" type="button" style="background:#4f46e5;border-color:transparent;"><i class="ti ti-device-floppy"></i> Save Items</button>
			</div>
			<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-top:14px;padding-top:12px;border-top:1px solid rgba(0,0,0,0.08);">
				<div style="display:flex;align-items:center;gap:12px;">
					<span style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#9ca3af;">Total Qty</span>
					<span id="sqItemsTotalQty" style="font-size:18px;font-weight:700;color:#111827;">0</span>
				</div>
				<div style="min-width:260px;">
					<div style="display:flex;justify-content:space-between;padding:5px 0;font-size:12px;"><span style="color:#6b7280;">Subtotal</span><span id="sqSumSubtotal" style="font-weight:600;color:#111827;">₹0.00</span></div>
					<div style="display:flex;justify-content:space-between;padding:5px 0;font-size:12px;"><span style="color:#6b7280;">Total Tax</span><span id="sqSumTax" style="font-weight:600;color:#111827;">₹0.00</span></div>
					<div style="display:flex;justify-content:space-between;padding:8px 0 0;margin-top:5px;border-top:1px solid rgba(0,0,0,0.08);font-size:13px;"><span style="font-weight:700;color:#111827;">Grand Total</span><span id="sqSumGrandTotal" style="font-size:18px;font-weight:700;color:#4f46e5;">₹0.00</span></div>
				</div>
			</div>
		</div>
 
		<!-- CONNECTIONS -->
		<div class="card" id="sqConnectionsCard" style="display:none;">
			<div class="section-head"><div class="section-title">Connections</div></div>
			<div id="sqConnectionsBody" style="display:flex;flex-direction:column;gap:14px;"></div>
		</div>
 
		<!-- PAYMENT -->
		<div class="card">
			<div class="section-head"><div class="section-title">Payment Terms</div><div id="sqPayTermsName" style="font-size:12px;color:#6b7280;"></div></div>
			<div id="sqPaymentScheduleBody"></div>
		</div>
 
		<!-- ACTIVITY -->
		<div class="card">
			<div style="display:flex;align-items:center;gap:0;border-bottom:2px solid rgba(0,0,0,0.07);padding:0 16px;margin:0 -16px 0;">
				<div class="act-tab active" data-tab="activity"
				style="font-size:14px;font-weight:700;padding:12px 16px 12px 0;white-space:nowrap;flex-shrink:0;cursor:pointer;border-right:1px solid rgba(0,0,0,0.08);margin-right:4px;margin-bottom:-2px;transition:all .15s;">
				Activity
			</div>
				<div id="actTabs" style="display:flex;gap:0;flex:1;">
				<div class="act-tab" data-tab="notes" style="padding:12px 14px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;margin-bottom:-2px;transition:all .15s;flex-shrink:0;">Notes</div>
				<div class="act-tab" data-tab="calls" style="padding:12px 14px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;margin-bottom:-2px;transition:all .15s;flex-shrink:0;">Calls</div>
				<div class="act-tab" data-tab="appointments" style="padding:12px 14px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;margin-bottom:-2px;transition:all .15s;flex-shrink:0;">Appointments</div>
				<div class="act-tab" data-tab="comments" style="padding:12px 14px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;margin-bottom:-2px;transition:all .15s;flex-shrink:0;">Comments</div>
				<div class="act-tab" data-tab="tasks" style="padding:12px 14px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;margin-bottom:-2px;transition:all .15s;flex-shrink:0;">Tasks</div>
				<div class="act-tab" data-tab="attachments" style="padding:12px 14px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;margin-bottom:-2px;transition:all .15s;flex-shrink:0;">Attachments</div>
			</div>
			</div>

			<div id="actFilter"
			style="display:flex;gap:6px;padding:8px 16px;
				border-bottom:1px solid rgba(0,0,0,0.05);">
			<div class="act-filter active" data-filter="scheduled"
				style="padding:3px 12px;font-size:11px;font-weight:600;border-radius:20px;
					background:rgba(79,70,229,0.1);color:#4f46e5;cursor:pointer;
					border:1px solid rgba(79,70,229,0.2);">Scheduled</div>
			<div class="act-filter" data-filter="completed"
				style="padding:3px 12px;font-size:11px;font-weight:600;border-radius:20px;
					background:#f1f5f9;color:#6b7280;cursor:pointer;
					border:1px solid rgba(0,0,0,0.08);">Completed</div>
			<div class="act-filter" data-filter="all"
				style="padding:3px 12px;font-size:11px;font-weight:600;border-radius:20px;
					background:#f1f5f9;color:#6b7280;cursor:pointer;
					border:1px solid rgba(0,0,0,0.08);">All</div>
		</div>
 
			<div id="activityList"><div style="padding:20px;text-align:center;color:#9ca3af;font-size:12px;">No activities yet</div></div>
 
			<div id="attachmentsPanel" class="attachments-panel hidden">
				<div style="padding:12px 16px;border-bottom:1px solid rgba(0,0,0,0.06);">
					<div class="act-field" style="margin-bottom:10px;"><label class="act-field-label">Description</label><input id="sqAttDescription" type="text" class="act-input" placeholder="e.g. Quote PDF, Datasheet"></div>
					<div id="sqAttUploadZone" style="border:2px dashed rgba(0,0,0,0.12);border-radius:10px;padding:20px;text-align:center;cursor:pointer;background:#fafafa;">
						<i class="ti ti-cloud-upload" style="font-size:26px;color:#9ca3af;display:block;margin-bottom:5px;"></i>
						<div style="font-size:13px;font-weight:600;color:#374151;">Click to upload</div>
						<div style="font-size:11px;color:#9ca3af;margin-top:2px;">PDF, DOCX, XLSX, PNG, JPG</div>
					</div>
				</div>
				<div id="sqAttFileList" style="padding:8px 16px 12px;display:flex;flex-direction:column;gap:6px;"></div>
			</div>
 
			<div id="actBottom" class="act-bottom"></div>

			<!-- Notes input -->
			<div id="inputNotes" class="act-input-area hidden">
				<textarea id="noteText" class="act-textarea" placeholder="Write a note…"></textarea>
				<div class="act-input-actions">
					<button class="btn btn-primary" type="button" data-action="save-note" style="background:#4f46e5;border-color:transparent;"><i class="ti ti-check"></i> Save Note</button>
					<button class="btn" type="button" data-close-tab="notes">Cancel</button>
				</div>
			</div>

			<!-- Calls input -->
			<div id="inputCalls" class="act-input-area hidden">
				<div style="padding:14px 16px;border-bottom:1px solid rgba(0,0,0,0.06);">
					<div class="act-field" style="margin-bottom:12px;">
						<label class="act-field-label">Subject</label>
						<input id="callSubject" type="text" class="act-input" placeholder="e.g. Follow-up call regarding quote">
					</div>
					<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">
						<div class="act-field"><label class="act-field-label">Start Date</label><input id="callStartDate" type="date" class="act-input"></div>
						<div class="act-field"><label class="act-field-label">Start Time</label><input id="callStartTime" type="time" class="act-input"></div>
						<div class="act-field"><label class="act-field-label">End Date</label><input id="callEndDate" type="date" class="act-input"></div>
						<div class="act-field"><label class="act-field-label">End Time</label><input id="callEndTime" type="time" class="act-input"></div>
					</div>
					<div class="sq-field" style="margin-top:10px;">
						<label class="sq-field-label">Status</label>
						<select class="sq-field-input act-input" id="callStatus">
							<option value="Scheduled">Scheduled</option>
							<option value="Held">Held</option>
							<option value="Not Responding">Not Responding</option>
							<option value="Cancelled">Cancelled</option>
						</select>
					</div>
					<div class="sq-field" style="margin-top:10px;">
						<label class="sq-field-label">Contact Person</label>
						<div id="callContactHost"></div>
					</div>
					<div class="sq-field" style="margin-top:10px;">
						<label class="sq-field-label">Description</label>
						<textarea class="sq-field-input act-input" id="callDescription" rows="3" placeholder="Call notes / summary…" style="resize:vertical;"></textarea>
					</div>
					<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:4px;margin-top:12px;">
						<div class="act-field"><label class="act-field-label">Related To (Supplier)</label><input id="callRelatedTo" type="text" class="act-input" readonly style="background:#f8fafc;color:#6b7280;cursor:default;"></div>
						<div class="act-field"><label class="act-field-label">Sales Team</label><input id="callSalesTeam" type="text" class="act-input" readonly style="background:#f8fafc;color:#6b7280;cursor:default;"></div>
					</div>
				</div>
				<div class="act-input-actions">
					<button class="btn btn-primary" type="button" data-action="save-call" style="background:#4f46e5;border-color:transparent;"><i class="ti ti-check"></i> Log Call</button>
					<button class="btn" type="button" data-close-tab="calls">Cancel</button>
				</div>
			</div>

			<!-- Task input -->
			<div id="inputTasks" class="act-input-area hidden">
				<div style="padding:14px 16px;border-bottom:1px solid rgba(0,0,0,0.06);">
					<div class="act-field" style="margin-bottom:12px;">
						<label class="act-field-label">Subject</label>
						<input id="taskSubject" type="text" class="act-input" placeholder="e.g. Follow up with supplier">
					</div>
					<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">
						<div class="act-field">
							<label class="act-field-label">Priority</label>
							<select id="taskPriority" class="act-input">
								<option value="Low">Low</option>
								<option value="Medium" selected>Medium</option>
								<option value="High">High</option>
							</select>
						</div>
						<div class="act-field"><label class="act-field-label">Expected End Date</label><input id="taskEndDate" type="datetime-local" class="act-input"></div>
					</div>
					<div class="act-field" style="margin-bottom:12px;">
						<label class="act-field-label">Assign To</label>
						<div id="taskAssignWrap" style="position:relative;">
							<button type="button" id="taskAssignTrigger" class="act-input" style="text-align:left;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:6px;">
								<span id="taskAssignLabel" style="color:#9ca3af;">Select users…</span><i class="ti ti-chevron-down" style="font-size:13px;color:#9ca3af;"></i>
							</button>
							<div id="taskAssignMenu" style="display:none;position:absolute;top:calc(100% + 4px);left:0;right:0;max-height:220px;overflow-y:auto;background:#fff;border:1px solid rgba(0,0,0,0.1);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,0.12);z-index:600;padding:6px;"></div>
							<div id="taskAssignChips" style="margin-top:8px;display:flex;flex-wrap:wrap;"></div>
						</div>
					</div>
					<div class="act-field">
						<label class="act-field-label">Description</label>
						<div id="taskDescHost"></div>
					</div>
				</div>
				<div class="act-input-actions">
					<button class="btn btn-primary" type="button" data-action="save-task" style="background:#4f46e5;border-color:transparent;"><i class="ti ti-check"></i> Save Task</button>
					<button class="btn" type="button" data-close-tab="tasks">Cancel</button>
				</div>
			</div>

			<!-- Appointments input -->
			<div id="inputAppointments" class="act-input-area hidden">
				<div style="padding:14px 16px;border-bottom:1px solid rgba(0,0,0,0.06);">
					<div class="act-field" style="margin-bottom:12px;">
						<label class="act-field-label">Subject <span style="color:#dc2626;">*</span></label>
						<input id="apptSubject" type="text" class="act-input" placeholder="e.g. Supplier negotiation call">
					</div>
					<div class="act-field" style="margin-bottom:12px;">
						<label class="act-field-label">Scheduled Time <span style="color:#dc2626;">*</span></label>
						<input id="apptScheduledTime" type="datetime-local" class="act-input">
					</div>
					<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
						<div class="act-field"><label class="act-field-label">Supplier</label><input id="apptCustomerName" type="text" class="act-input" readonly style="background:#f8fafc;color:#6b7280;cursor:default;"></div>
						<div class="act-field"><label class="act-field-label">Phone</label><input id="apptCustomerPhone" type="text" class="act-input" placeholder="Phone number"></div>
						<div class="act-field" style="grid-column:1/-1;"><label class="act-field-label">Email</label><input id="apptCustomerEmail" type="email" class="act-input" placeholder="supplier@email.com"></div>
						<div class="sq-field" style="grid-column:1/-1;margin-top:2px;">
							<label class="sq-field-label">Participants</label>
							<div id="apptPartWrap" style="position:relative;">
								<div id="apptPartTrigger" class="sq-field-input" style="cursor:pointer;display:flex;align-items:center;justify-content:space-between;background:#fff;">
									<span id="apptPartLabel" style="font-size:12px;color:#9ca3af;">Search & select participants…</span>
									<i class="ti ti-chevron-down" style="font-size:13px;color:#9ca3af;"></i>
								</div>
								<div id="apptPartMenu" style="display:none;position:absolute;top:calc(100% + 4px);left:0;right:0;max-height:220px;overflow-y:auto;background:#fff;border:1px solid rgba(0,0,0,0.1);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,0.12);z-index:600;padding:6px;"></div>
								<div id="apptPartChips" style="margin-top:8px;display:flex;flex-wrap:wrap;"></div>
							</div>
						</div>
						<div class="sq-field" style="grid-column:1/-1;margin-top:2px;">
							<label class="sq-field-label">Details</label>
							<textarea class="sq-field-input act-input" id="apptDetails" rows="3" placeholder="Appointment details / agenda…" style="resize:vertical;"></textarea>
						</div>
					</div>
				</div>
				<div class="act-input-actions">
					<button class="btn btn-primary" type="button" data-action="save-appointment" style="background:#4f46e5;border-color:transparent;"><i class="ti ti-check"></i> Schedule</button>
					<button class="btn" type="button" data-close-tab="appointments">Cancel</button>
				</div>
			</div>
 
			<div id="inputComments" class="act-input-area hidden">
				<div class="rel-wrap">
					<textarea id="commentText" class="act-textarea" placeholder="Write a comment…"></textarea>
					<div id="mentionDropdown" class="mention-dropdown hidden"></div>
				</div>
				<div class="act-input-actions">
					<button class="btn btn-primary" type="button" data-action="save-comment" style="background:#4f46e5;border-color:transparent;"><i class="ti ti-check"></i> Post Comment</button>
					<button class="btn" type="button" data-close-tab="comments">Cancel</button>
				</div>
			</div>
		</div>
 
	</div>
</div>`,
	newForm: `<div class="sq-page">
	<div class="page-wrap">
 
		<ol class="breadcrumb" style="background:transparent;padding:0;margin-bottom:16px;">
			<li class="breadcrumb-item"><a href="javascript:void(0)">Buying</a></li>
			<li class="breadcrumb-item" style="padding-left:5px;"><a href="/app/supplier-quote-list" class="sq-back-btn">Supplier Quotations</a></li>
			<li class="breadcrumb-item" style="padding-left:5px;">New Supplier Quotation</li>
		</ol>
 
		<div id="sqOppBanner" style="display:none;align-items:center;gap:8px;background:rgba(79,70,229,0.06);border:1px solid rgba(79,70,229,0.25);border-radius:10px;padding:10px 14px;margin-bottom:14px;">
			<i class="ti ti-link" style="color:#4f46e5;font-size:15px;"></i>
			<span style="font-size:12px;color:#4f46e5;">Pre-filled from Opportunity <strong id="sqOppBannerId"></strong> — rates default to the opportunity's buying price; review before saving.</span>
		</div>
 
		<div style="margin-bottom:20px;">
			<div style="height:4px;background:rgba(0,0,0,0.08);border-radius:2px;overflow:hidden;">
				<div id="sqProgressFill" style="height:100%;width:14.28%;background:#4f46e5;border-radius:2px;transition:width .4s ease;"></div>
			</div>
		</div>
 
		<div style="display:flex;align-items:flex-start;margin-bottom:28px;">
			<div class="sq-step active" data-step="1"><div class="sq-step-circle">1</div><div class="sq-step-label">Info</div></div>
			<div class="sq-step" data-step="2"><div class="sq-step-circle">2</div><div class="sq-step-label">Contact</div></div>
			<div class="sq-step" data-step="3"><div class="sq-step-circle">3</div><div class="sq-step-label">Address</div></div>
			<div class="sq-step" data-step="4"><div class="sq-step-circle">4</div><div class="sq-step-label">Items</div></div>
			<div class="sq-step" data-step="5"><div class="sq-step-circle">5</div><div class="sq-step-label">Taxes</div></div>
			<div class="sq-step" data-step="6"><div class="sq-step-circle">6</div><div class="sq-step-label">Terms</div></div>
			<div class="sq-step" data-step="7"><div class="sq-step-circle">7</div><div class="sq-step-label">Summary</div></div>
		</div>
 
		<!-- ══ STEP 1: INFO ══ -->
		<div class="sq-wiz-panel active" id="sqPanel1">
			<div class="card">
				<div class="card-title">Supplier Quotation Information</div>
				<div class="card-subtitle">Fill in the core details of this supplier quotation.</div>
 
				<div class="sq-field" style="margin-bottom:20px;">
					<label class="sq-field-label">Title <span class="sq-req">*</span></label>
					<input class="sq-field-input" id="sqFTitle" placeholder="e.g. Kaspersky EDR Renewal — Q3 2026" style="font-size:15px;height:44px;">
				</div>
 
				<div class="sq-wiz-grid" style="margin-bottom:16px;">
					<div class="sq-field">
						<label class="sq-field-label">Supplier <span class="sq-req">*</span></label>
						<div class="sq-link-wrap">
							<input class="sq-field-input" id="sqFSupplier" placeholder="Search Supplier…" autocomplete="off">
							<i class="ti ti-truck sq-link-icon"></i>
							<div class="sq-link-dd" id="sqSupDD"></div>
						</div>
					</div>
					<div class="sq-field">
						<label class="sq-field-label">Company <span class="sq-req">*</span></label>
						<div class="sq-link-wrap">
							<input class="sq-field-input" id="sqFCompany" placeholder="Search Company…" autocomplete="off">
							<i class="ti ti-building sq-link-icon"></i>
							<div class="sq-link-dd" id="sqCompanyDD"></div>
						</div>
					</div>
				</div>

				<div class="sq-wiz-grid" style="margin-bottom:16px;">
					<div class="sq-field">
						<label class="sq-field-label">Quotation <span class="sq-req">*</span></label>
						<div class="sq-link-wrap">
							<input class="sq-field-input" id="sqFQuotation" placeholder="Search Quotation…" autocomplete="off">
							<i class="ti ti-file-invoice sq-link-icon"></i>
							<div class="sq-link-dd" id="sqQuotationDD"></div>
						</div>
						<div id="sqQuotationHint" style="display:none;font-size:11px;color:#4f46e5;margin-top:4px;"></div>
					</div>
					<div class="sq-field"></div>
				</div>
 
				<div class="sq-wiz-grid">
					<div class="sq-field">
						<label class="sq-field-label">Date</label>
						<input class="sq-field-input" id="sqFTxnDate" type="date">
					</div>
					<div class="sq-field">
						<label class="sq-field-label">Valid Till</label>
						<input class="sq-field-input" id="sqFValidTill" type="date">
					</div>
				</div>
			</div>
			<div class="sq-wiz-footer">
				<button class="btn sq-back-btn" type="button"><i class="ti ti-arrow-left"></i> Cancel</button>
				<button class="btn btn-primary" data-wiz-next="2" type="button">Next: Contact <i class="ti ti-arrow-right"></i></button>
			</div>
		</div>
 
		<!-- ══ STEP 2: CONTACT ══ -->
		<div class="sq-wiz-panel" id="sqPanel2">
			<div class="card">
				<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;">
					<div>
						<div class="card-title" id="sqContactHeading" style="margin-bottom:0;">Supplier Contact</div>
						<div class="card-subtitle" style="margin-top:2px;margin-bottom:0;">Add contacts linked to the selected supplier. You can also add contacts manually.</div>
					</div>
					<button class="btn btn-primary" id="sqPickContactBtn" type="button" style="white-space:nowrap;flex-shrink:0;"><i class="ti ti-user-plus"></i> Add Contact</button>
				</div>

				<!-- No contacts notice -->
				<div id="sqNoContactsMsg" style="display:none;background:rgba(217,119,6,0.07);border:1px solid rgba(217,119,6,0.18);border-radius:8px;padding:10px 14px;font-size:12px;color:#d97706;margin:12px 0 0;">
					<i class="ti ti-alert-triangle" style="margin-right:5px;"></i>
					No linked contacts found for this supplier. Use <strong>Add Contact &rarr; Add Manually</strong>.
				</div>

				<div id="sqContactCard" style="margin-top:16px;"></div>
			</div>
			<div class="sq-wiz-footer">
				<button class="btn" data-wiz-back="1" type="button"><i class="ti ti-arrow-left"></i> Back</button>
				<button class="btn btn-primary" data-wiz-next="3" type="button">Next: Address <i class="ti ti-arrow-right"></i></button>
			</div>
		</div>
 
		<!-- ══ STEP 3: ADDRESS ══ -->
		<div class="sq-wiz-panel" id="sqPanel3">
			<div class="card">
				<div class="card-title">Address</div>
				<div class="card-subtitle">Supplier address auto-fills from the supplier; shipping address is your company's. Use <strong>Add</strong> or <strong>Change</strong> to pick another.</div>
				<input type="hidden" id="sqFSupAddress">
				<input type="hidden" id="sqFShipAddress">
				<div style="margin-top:8px;">
					<label class="sq-field-label" style="display:block;margin-bottom:8px;">Supplier Address</label>
					<div id="sqSupAddrCard"></div>
				</div>
				<div style="margin-top:16px;">
					<label class="sq-field-label" style="display:block;margin-bottom:8px;">Shipping Address</label>
					<div id="sqShipAddrCard"></div>
				</div>
			</div>
			<div class="sq-wiz-footer">
				<button class="btn" data-wiz-back="2" type="button"><i class="ti ti-arrow-left"></i> Back</button>
				<button class="btn btn-primary" data-wiz-next="4" type="button">Next: Items <i class="ti ti-arrow-right"></i></button>
			</div>
		</div>
 
		<!-- ══ STEP 4: ITEMS ══ -->
		<div class="sq-wiz-panel" id="sqPanel4">
			<div class="card">
				<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">
					<div>
						<div class="card-title" style="margin-bottom:0;">Items</div>
						<div class="card-subtitle" style="margin-top:2px;margin-bottom:0;">Tick <strong>Rec.</strong> to flag an item as recommended.</div>
					</div>
					<div style="position:relative;" id="sqAddItemWrap">
						<button class="btn btn-primary" id="sqAddItemBtn" type="button"><i class="ti ti-plus"></i> Add Item <i class="ti ti-chevron-down" style="font-size:11px;margin-left:2px;"></i></button>
						<div id="sqAddItemMenu" style="display:none;position:absolute;top:calc(100% + 6px);right:0;min-width:240px;z-index:500;background:#fff;border:1px solid rgba(0,0,0,0.1);border-radius:10px;box-shadow:0 8px 32px rgba(0,0,0,0.12);overflow:hidden;">
							<div class="sq-aim-item" data-item-popup="new">
								<div class="sq-aim-icon" style="background:rgba(79,70,229,0.1);color:#4f46e5;"><i class="ti ti-box"></i></div>
								<div><div class="sq-aim-label">From Catalogue</div><div class="sq-aim-sub">ERPNext Item master</div></div>
							</div>
						</div>
					</div>
				</div>
 
				<div style="border:1px solid rgba(0,0,0,0.08);border-radius:10px;overflow:hidden;background:#f8fafc;">
					<div id="sqItemsTbody" style="max-height:460px;overflow-y:auto;padding:10px;display:flex;flex-direction:column;gap:10px;">
						<div style="text-align:center;padding:36px;color:#9ca3af;font-size:12px;">
							<i class="ti ti-inbox" style="font-size:28px;display:block;margin-bottom:8px;"></i>
							No items added yet. Click <strong>+ Add Item</strong> to get started.
						</div>
					</div>
				</div>
 
				<div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px;padding-top:12px;border-top:1px solid rgba(0,0,0,0.08);">
					<div style="display:flex;align-items:center;gap:16px;">
						<span style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#9ca3af;">Total Qty</span>
						<span id="sqSumQtyLabel" style="font-size:20px;font-weight:700;color:#111827;">0</span>
					</div>
					<div style="text-align:right;">
						<div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:#9ca3af;margin-bottom:4px;">Subtotal</div>
						<div id="sqSumGrand" style="font-size:22px;font-weight:700;color:#4f46e5;">₹ 0.00</div>
					</div>
				</div>
			</div>
 
			<div class="card">
				<div class="card-title">Attachments</div>
				<div class="card-subtitle">Upload the supplier's quote PDF, datasheets, etc.</div>
				<label style="border:2px dashed rgba(0,0,0,0.14);border-radius:14px;padding:28px;display:flex;flex-direction:column;align-items:center;gap:8px;cursor:pointer;background:#f7f8fa;text-align:center;">
					<i class="ti ti-cloud-upload" style="font-size:32px;color:#9ca3af;"></i>
					<p style="font-size:13px;color:#6b7280;font-weight:500;margin:0;">Click to upload or drag &amp; drop</p>
					<span style="font-size:11px;color:#9ca3af;">PDF, DOCX, XLSX, PNG up to 10MB</span>
					<input type="file" id="sqFileInput" style="display:none;" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg">
				</label>
				<div id="sqAttPreview" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px;"></div>
			</div>
 
			<div class="sq-wiz-footer">
				<button class="btn" data-wiz-back="3" type="button"><i class="ti ti-arrow-left"></i> Back</button>
				<button class="btn btn-primary" data-wiz-next="5" type="button">Next: Taxes <i class="ti ti-arrow-right"></i></button>
			</div>
		</div>
 
		<!-- ══ STEP 5: TAXES ══ -->
		<div class="sq-wiz-panel" id="sqPanel5">
			<div class="card">
				<div class="card-title">Taxes &amp; Charges</div>
				<div class="card-subtitle">Tax category auto-fills from the supplier. The template determines GST rates.</div>
				<div class="sq-wiz-grid" style="margin-top:8px;">
					<div class="sq-field">
						<label class="sq-field-label">Tax Category</label>
						<input class="sq-field-input" id="sqFTaxCategory" placeholder="Auto-filled from supplier" readonly style="background:#f8fafc;color:#6b7280;">
					</div>
					<div class="sq-field">
						<label class="sq-field-label">Purchase Taxes &amp; Charges Template</label>
						<div class="sq-link-wrap">
							<input class="sq-field-input" id="sqFTaxes" placeholder="Search Tax Template…" autocomplete="off">
							<i class="ti ti-percentage sq-link-icon"></i>
							<div class="sq-link-dd" id="sqTaxesDD"></div>
						</div>
					</div>
				</div>
				<div id="sqTaxBreakdown" style="margin-top:18px;display:none;"></div>
			</div>
			<div class="sq-wiz-footer">
				<button class="btn" data-wiz-back="4" type="button"><i class="ti ti-arrow-left"></i> Back</button>
				<button class="btn btn-primary" data-wiz-next="6" type="button">Next: Terms <i class="ti ti-arrow-right"></i></button>
			</div>
		</div>
 
		<!-- ══ STEP 6: TERMS ══ -->
		<div class="sq-wiz-panel" id="sqPanel6">
			<div class="card">
				<div class="card-title">Payment &amp; Terms</div>
				<div class="card-subtitle">Set payment terms and attach the terms &amp; conditions.</div>
 
				<div style="margin-top:8px;margin-bottom:16px;">
					<label class="sq-field-label" style="display:block;margin-bottom:10px;">Payment Terms</label>
					<select id="sqPayComboSelect" class="sq-field-input" style="max-width:420px;height:42px;"><option value="">Select payment terms…</option></select>
 
					<div id="sqPayApprovalWrap" style="display:none;margin-top:16px;background:rgba(217,119,6,0.06);border:1px solid rgba(217,119,6,0.25);border-radius:10px;padding:12px 14px;">
						<div style="display:flex;align-items:flex-start;gap:8px;">
							<i class="ti ti-alert-triangle" style="color:#d97706;font-size:16px;margin-top:1px;"></i>
							<div style="flex:1;">
								<div style="font-size:12px;font-weight:600;color:#92400e;">This payment term requires approval</div>
								<div style="font-size:11px;color:#b45309;margin-top:2px;">You cannot submit until approval is confirmed.</div>
								<label style="display:inline-flex;align-items:center;gap:6px;margin-top:8px;cursor:pointer;">
									<input type="checkbox" id="sqPayApprovedChk" style="accent-color:#d97706;width:14px;height:14px;cursor:pointer;">
									<span style="font-size:12px;font-weight:600;color:#92400e;">I have obtained approval for this payment term</span>
								</label>
							</div>
						</div>
					</div>
 
					<div id="sqPayTermsTable" style="display:none;margin-top:16px;"></div>
					<div id="sqPaymentSchedule" style="display:none;"></div>
				</div>
 
				<div class="sq-field">
					<label class="sq-field-label">Terms &amp; Conditions</label>
					<div class="sq-link-wrap">
						<input class="sq-field-input" id="sqFTerms" placeholder="Search Terms &amp; Conditions…" autocomplete="off">
						<i class="ti ti-file-text sq-link-icon"></i>
						<div class="sq-link-dd" id="sqTermsDD"></div>
					</div>
					<div id="sqTermsContent" style="display:none;"></div>
				</div>
			</div>
			<div class="sq-wiz-footer">
				<button class="btn" data-wiz-back="5" type="button"><i class="ti ti-arrow-left"></i> Back</button>
				<button class="btn btn-primary" data-wiz-next="7" type="button">Review &amp; Save <i class="ti ti-arrow-right"></i></button>
			</div>
		</div>
 
		<!-- ══ STEP 7: SUMMARY ══ -->
		<div class="sq-wiz-panel" id="sqPanel7">
			<div class="card">
				<div class="card-title">Review &amp; Save</div>
				<div class="card-subtitle">Review all details before saving.</div>
				<div id="sqReviewContent" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:8px;"></div>
			</div>
			<div class="sq-wiz-footer">
				<button class="btn" data-wiz-back="6" type="button"><i class="ti ti-arrow-left"></i> Back</button>
				<button class="btn btn-primary" id="sqSubmitForm" type="button" style="background:#16a34a;border-color:transparent;"><i class="ti ti-device-floppy"></i> Save Supplier Quotation</button>
			</div>
		</div>
 
	</div>
</div>`,
};
