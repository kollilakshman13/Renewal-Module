
frappe.pages['customer-list'].on_page_load = function (wrapper) {
	new customerlistpage(wrapper);
};

frappe.pages['customer-list'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "customer-list");
	ensureCustomerListAssets();
	bindCustomerListModalCloseHandlers();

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
			if (!frappe.customer_list_page || frappe.customer_list_page.wrapper !== pageWrapper) {
				frappe.customer_list_page = new customerlistpage(pageWrapper);
			}
			frappe.customer_list_page.render();
		});
	});
};

function ensureCustomerListAssets() {
	if (!document.querySelector('link[data-customer-list-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
		link.setAttribute("data-customer-list-fonts", "1");
		document.head.appendChild(link);
	}

	if (!document.querySelector('link[data-customer-list-tabler-icons="1"]')) {
		const tabler = document.createElement("link");
		tabler.rel = "stylesheet";
		tabler.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css";
		tabler.setAttribute("data-customer-list-tabler-icons", "1");
		document.head.appendChild(tabler);
	}
}

var customerListModalCloseHandlersBound = false;

/**
 * Attaches global click and keyboard (Escape) handlers to close any open
 * Bootstrap modals or Frappe msgprint dialogs that appear on this page.
 * Guards against double-binding with the `customerListModalCloseHandlersBound` flag.
 */
function bindCustomerListModalCloseHandlers() {
	if (customerListModalCloseHandlersBound) return;
	customerListModalCloseHandlersBound = true;

	$(document)
		.off("click.msgprintclose")
		.on("click.msgprintclose", ".msgprint-dialog .btn-modal-close, .msgprint-dialog .modal-header .close, .msgprint-dialog .btn-close, .msgprint-dialog [data-dismiss='modal']", function (e) {
			e.preventDefault();
			e.stopPropagation();

			if (frappe.msg_dialog && typeof frappe.msg_dialog.hide === "function") {
				frappe.msg_dialog.hide();
				return;
			}

			const $dialog = $(this).closest(".msgprint-dialog");
			$dialog.remove();
			$(".modal-backdrop").remove();
		});

	$(document)
		.off("click.customerListModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']")
		.on("click.customerListModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']", function (e) {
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

	document.addEventListener("keydown", function (event) {
		if (event.key !== "Escape") return;
		const visibleModal = $(".modal.show:visible, .modal:visible").last();
		if (!visibleModal.length) return;
		if (visibleModal.modal) {
			visibleModal.modal("hide");
		} else {
			visibleModal.removeClass("show").hide();
		}
		$(".modal-backdrop").remove();
	}, true);
}

// Module Constants
var MONO = ["#2f4de0", "#0f9d58", "#d8941f", "#c14b8f", "#0e8aa8", "#7b54d4", "#d8533c", "#3a7d44"];
var INR = n => "रु " + Number(n || 0).toLocaleString("en-IN");
var compactINR = n => {
	const val = Number(n || 0);
	if (val >= 10000000) return "रु " + (val / 10000000).toFixed(2) + " Cr";
	if (val >= 100000) return "रु " + (val / 100000).toFixed(2) + " L";
	if (val >= 1000) return "रु " + (val / 1000).toFixed(2) + " K";
	return "रु " + val.toFixed(0);
};
var initials = s => s.split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase();
var STANDING = { good: "In good standing", warn: "Watch · outstanding", due: "Payment overdue" };

function hash(s) {
	let h = 2166136261;
	for (const c of s) {
		h ^= c.charCodeAt(0);
		h = Math.imul(h, 16777619);
	}
	return h >>> 0;
}

var monoColor = s => MONO[hash(s) % MONO.length];
var sumA = a => a.reduce((s, x) => s + (x.a || 0), 0);
var sumR = a => a.reduce((s, x) => s + (x.value || 0), 0);

function splitVal(total, labels, seed) {
	const ws = labels.map(l => (hash(seed + "|" + l) % 60) + 15), sum = ws.reduce((a, b) => a + b, 0);
	return labels.map((l, i) => ({ label: l, value: Math.max(0, Math.round(total * ws[i] / sum)) })).sort((a, b) => b.value - a.value);
}

var STEPS = ["Basic Info", "Business", "Tax Info", "Contact", "Review"];

function escapeHTML(str) {
	if (str === null || str === undefined) return "";
	return String(str)
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#039;");
}

var customerlistpage = class customerlistpage {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: "Customer List",
			single_column: true,
		});
		this.init_mock_data();
		this.seg = "All";
		this.pageSize = 20;
		this.editing = false;
		this.wizStep = 0;
		this.wizData = {};
		this.active = null;
		this.savingCustomer = false;

		this.saved_filters = [];
		this.active_filters = {
			account_manager: "",
			territory: "",
			customer_group: "",
			customer_name: "",
		};
		this.all_customers = [];
		this.visible_count = 0;
		this.total_records = 0;
		this._fetch_in_process = false;
		this._filtersLoaded = false;
		this.selected_customers = new Set();
		this.fiveYearBillingData = [];
		this.fiveYearTaxMode = "net";
		this._lastFiveYearStatsHeight = 0;
		this._lastFiveYearChartWidth = 0;
		this._fiveYearResizeObserver = null;
		this.monthlyBillingData = [];
		this.monthlyBillingMode = "net";

		// ─── Activity section state ────────────────────────────────────
		this.custDetailActivities = [];
		this.custDetailAttachments = [];
		this.custActiveTab = "activity";
		this.custActiveFilter = "scheduled";
		this.custTabConfig = {
			notes: { label: "+ Add Note", icon: "ti-notes", inputId: "cdInputNotes" },
			calls: { label: "+ Log Call", icon: "ti-phone", inputId: "cdInputCalls" },
			tasks: { label: "+ Add Task", icon: "ti-checklist", inputId: "cdInputTasks" },
			appointments: { label: "+ Appointment", icon: "ti-calendar-event", inputId: "cdInputAppointments" },
			comments: { label: "+ Comment", icon: "ti-message-circle", inputId: "cdInputComments" },
			attachments: { label: null, icon: null, inputId: null },
			emails: { label: "+ Compose Email", icon: "ti-mail", inputId: "cdInputEmails" },
		};
	}

	init_mock_data() {
		this.MOCK = [];
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) {
				setTimeout(waitForContent, 50);
				return;
			}
			$content.empty().append(frappe.render_template("customer_list", {}));
			this.$content = $content;
			this.setActiveSidebar();

			// Bind events
			this.bind_events();

			// Handle views based on the route
			this.handleCustomerListRoute();
		};
		waitForContent();
	}

	handleCustomerListRoute() {
		const route = frappe.get_route() || [];
		if (!route.length || route[0] !== "customer-list") {
			this.showListView();
			return;
		}

		if (route.length === 1) {
			this.showListView();
			return;
		}

		if (route[1] === "new") {
			this.showNewView();
			return;
		}

		this.showDetailView(route[1]);
	}

	setPageTitle(title) {
		document.title = title;
		if (this.page && typeof this.page.set_title === "function") {
			this.page.set_title(title);
		}
	}

	async showListView() {
		this.setPageTitle("Customer List");
		document.getElementById("cust-detail-view").classList.remove("is-on");
		document.getElementById("cust-list-view").style.display = "block";
		this.closeWiz();

		await this.loadFilters();
		this.restoreFilters();

		this.renderSegs();
		await this.loadcustomer({ reset: true, saved_filters: this.saved_filters });
	}

	showNewView() {
		this.setPageTitle("New Customer");
		document.getElementById("cust-detail-view").classList.remove("is-on");
		document.getElementById("cust-list-view").style.display = "none";
		this.openWiz();
	}

	showDetailView(id) {
		this.closeWiz();
		this.setPageTitle(id);
		this.openDetail(id);
	}

	setActiveSidebar() {
		const route = frappe.get_route();
		const baseRoute = route[0]; // "customer-list"
		// Reset states
		$(".side-nav-link").removeClass("active-menu");
		$(".side-nav-item").removeClass("active-menu-item");
		$(".menu-parent").removeClass("active");

		// Use data-page for reliable matching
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

	enrich(c) {
		if (c._enriched) return c;

		c.outstanding = c.outstanding || 0;
		c.credit_limit = c.credit_limit || 0;
		c.open_opps = c.open_opps || 0;
		c.billed_ytd = c.billed_ytd || 0;
		c.standing = c.outstanding > 0 ? 'due' : 'good';
		c.opps = c.opps || [];
		c.quotes = c.quotes || [];
		c.orders = c.orders || [];
		c.contacts = c.contacts || [];
		c.addresses = c.addresses || [];
		c.salesTeam = (c.sales_team || []).map(s => ({
			n: s.sales_person || s.sales_team,
			pct: s.allocated_percentage || 0,
			t: s.team_name || "",
			mobile: s.mobile_no || "",
			email: s.email_id || "",
			name: s.name || ""
		}));
		c.account_manager = c.account_manager || "None";
		c.portalUsers = (c.portal_users || []).map(u => ({ n: u.user, e: u.user, on: true }));
		c.so_required = c.so_required ?? 0;
		c.dn_required = c.dn_required ?? 0;
		c.is_frozen = c.is_frozen ?? 0;
		c.disabled = c.disabled ?? 0;
		c.appointments_count = c.appointments_count || 0;
		c.tickets_count = c.issues_count || 0;
		c.demos_count = c.demos_count || 0;

		c.brands = (c.brands || []).map(r => ({ label: r.label, value: Number(r.value) || 0 }));
		c.itemGroups = (c.item_groups || []).map(r => ({ label: r.label, value: Number(r.value) || 0 }));
		const now = Date.now();

		if (c.renewals_db && c.renewals_db.length) {
			c.renewals = c.renewals_db.map(r => {
				const expiryDate = r.end_date ? new Date(r.end_date) : new Date(now);
				const diffTime = expiryDate - now;
				const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
				return {
					item: r.item || "Renewal Item",
					brand: r.brand || "Others",
					expiry: expiryDate,
					days: days,
					value: r.quantity * 1000
				};
			});
		} else {
			c.renewals = [];
		}

		// Build connections using live server counts when available, else fallback to mock-derived values
		const invoicesArr = c.invoices || [];
		const dnCount = c.delivery_notes_count || 0;
		const cofCount = c.cof_count || 0;
		const peCount = c.payment_entries_count || 0;
		const issCount = c.issues_count || 0;
		c.conn = [
			{
				grp: "Sales", items: [
					["Opportunity", "target", c.opps.length, sumA(c.opps)],
					["Quotation", "file-invoice", c.quotes.length, sumA(c.quotes)],
					["Sales Order", "shopping-cart", c.orders.length, sumA(c.orders)],
					["Sales Invoice", "receipt-2", invoicesArr.length, sumA(invoicesArr)],
					["Delivery Note", "truck-delivery", dnCount, null]
				]
			},
			{
				grp: "Renewals", items: [
					["COF", "file-certificate", cofCount, null],
					["Renewal", "refresh", c.renewals.length, sumR(c.renewals)]
				]
			},
			{
				grp: "Payments & Support", items: [
					["Payment Entry", "cash", peCount, null],
					["Issue", "lifebuoy", issCount, null]
				]
			},
		];

		c._enriched = true;
		return c;
	}

	renderSegs() { }

	formatModifiedDate(dateString) {
		if (!dateString) return "";

		const modifiedDate = new Date(dateString);
		const now = new Date();
		const diffMs = now - modifiedDate;

		const seconds = Math.floor(diffMs / 1000);
		const minutes = Math.floor(seconds / 60);
		const hours = Math.floor(minutes / 60);
		const days = Math.floor(hours / 24);
		const months = Math.floor(days / 30);
		const years = Math.floor(days / 365);

		if (years > 0) return years + "y";
		if (months > 0) return months + "m";
		if (days > 0) return days + "d";
		if (hours > 0) return hours + "h";
		if (minutes > 0) return minutes + "m";
		return seconds + "s";
	}

	rowHTML(c) {
		const avatarHtml = c.image
			? `<img src="${c.image}" class="img-fluid rounded-circle" alt="">`
			: `<span class="avatar-title text-white">
				${escapeHTML((c.customer_name || "?").substring(0, 1))}
			   </span>`;

		return `
		<tr data-id="${escapeHTML(c.name)}">
			<td>
				<input class="row-check form-check-input form-check-input-light fs-14 mt-0" type="checkbox" data-id="${c.name}" />
			</td>
			<td>
				<div class="customer-cell">
					<div class="customer-avatar">${avatarHtml}</div>
					<div class="customer-info">
						<div class="customer-link customer-name text-truncate"
							 title="${escapeHTML(c.customer_name || "")}"
							 data-customer="${c.name}">
							${escapeHTML(c.customer_name || "")}
						</div>
						<div class="customer-email ellipsis"
							 title="${escapeHTML(c.email_id || "")}">
							${escapeHTML(c.email_id || "")}
						</div>
					</div>
				</div>
			</td>
			<td><span class="badge1 text-info" title="${escapeHTML(c.custom_customer_status || "Active")}">
				${escapeHTML(c.custom_customer_status || "Active")}
			</span></td>
			<td title="${escapeHTML(c.industry || "")}">${escapeHTML(c.industry || "")}</td>
			<td title="${escapeHTML(c.territory || "")}">${escapeHTML(c.territory || "")}</td>
			<td title="${escapeHTML(c.employees || "")}">${escapeHTML(c.employees || "")}</td>
			<td title="${escapeHTML(c.account_manager || "")}">${escapeHTML(c.account_manager || "")}</td>
			<td>
				<div class="d-flex align-items-center justify-content-center gap-1 customer-link" data-customer="${escapeHTML(c.name)}" style="cursor:pointer;">
					<span title="${escapeHTML(c.modified || "")}">
						${this.formatModifiedDate(c.modified)}
					</span>
					<span class="d-flex align-items-center gap-1" title="${c.comment_count || 0}">
						<i class="fa fa-comment fs-lg"></i>
						${c.comment_count || 0}
					</span>
				</div>
			</td>
		</tr>`;
	}

	renderList() {
		const total = this.total_records;
		const slice = this.all_customers || [];

		// Reset select all checkbox in header
		const selectAll = document.getElementById("customercheckAll");
		if (selectAll) selectAll.checked = false;

		this.selected_customers.clear();
		this.updateActionBarState();

		// Update header counts
		const visibleCountEl = document.getElementById("visible-count");
		const totalCountEl = document.getElementById("total-count");
		if (visibleCountEl) visibleCountEl.textContent = slice.length.toLocaleString();
		if (totalCountEl) totalCountEl.textContent = total.toLocaleString();

		const countHeader = document.getElementById("count-header");
		if (countHeader) {
			countHeader.setAttribute("title", `${slice.length} of ${total}`);
		}

		document.getElementById("cust-tbody").innerHTML = slice.length
			? slice.map(c => this.rowHTML(this.enrich(c))).join("")
			: `<tr><td colspan="8" style="padding:48px 24px;text-align:center;"><div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:#64748b;"><i class="ti ti-search-off" style="font-size:36px;color:#94a3b8;"></i><div style="font-size:15px;font-weight:600;color:#334155;">No customers match your search filters</div><div style="font-size:13px;color:#64748b;">Try adjusting your search query or clearing active filters.</div></div></td></tr>`;
		this.renderPager(total, slice.length);
	}

	updateActionBarState() {
		const wrapper = this.wrapper[0] || this.wrapper;
		const newCustomerBtn = wrapper.querySelector("#cust-new-btn");
		const actionsDropdown = wrapper.querySelector("#actions-dropdown");
		if (!newCustomerBtn || !actionsDropdown) return;

		const selectedCount = this.selected_customers.size;
		if (selectedCount > 0) {
			newCustomerBtn.classList.add("d-none");
			actionsDropdown.classList.remove("d-none");
		} else {
			newCustomerBtn.classList.remove("d-none");
			actionsDropdown.classList.add("d-none");
		}
	}

	renderPager(total, visible) {
		const wrapper = this.wrapper[0] || this.wrapper;
		const pageButtons = wrapper.querySelectorAll(".btn-paging");
		pageButtons.forEach(btn => {
			if (+btn.dataset.value === this.pageSize) {
				btn.classList.add("btn-info", "active-pagination");
				btn.style.backgroundColor = "#6C5CE7";
				btn.style.color = "black";
			} else {
				btn.classList.remove("btn-info", "active-pagination");
				btn.style.backgroundColor = "";
				btn.style.color = "";
			}
		});

		const loadMoreBtn = wrapper.querySelector("#cust-loadmore");
		if (loadMoreBtn) {
			loadMoreBtn.style.display = (total > visible) ? "block" : "none";
		}
	}

	ed(v, k) {
		return `<span class="cust-ed" data-k="${escapeHTML(k)}">${escapeHTML(v)}</span>`;
	}

	openDetail(id) {
		// 1. Instant UI view switch (0ms delay)
		document.getElementById("cust-list-view").style.display = "none";
		document.getElementById("cust-detail-view").classList.add("is-on");
		window.scrollTo(0, 0);

		// Find in memory customer if available for instant header rendering
		const cachedCust = (this.all_customers || []).find(c => c.name === id || c.customer_name === id);
		if (cachedCust) {
			this.active = this.enrich(cachedCust);
		} else if (!this.active || this.active.name !== id) {
			this.active = this.enrich({ name: id, customer_name: id });
		}

		if (this.active && this.active.customer_name) {
			this.setPageTitle(this.active.customer_name);
		}

		const renderHeader = () => {
			const cdMonoEl = document.getElementById("cd-mono");
			if (cdMonoEl) {
				const custImg = this.active && (this.active.image || this.active.customer_logo);
				const custName = (this.active && this.active.customer_name) || "";
				if (custImg && custImg.trim()) {
					cdMonoEl.style.background = "transparent";
					cdMonoEl.innerHTML = `<img src="${escapeHTML(custImg.trim())}" alt="${escapeHTML(custName)}" style="width:100%; height:100%; object-fit:cover; border-radius:16px;" onerror="this.remove(); const m = document.getElementById('cd-mono'); if(m) { m.textContent = initials('${escapeHTML(custName)}'); m.style.background = monoColor('${escapeHTML(custName)}'); }">`;
				} else {
					cdMonoEl.textContent = initials(custName);
					cdMonoEl.style.background = monoColor(custName);
				}
			}
			document.getElementById("cd-name").innerHTML = this.ed(this.active.customer_name || id, "customer_name");
			document.getElementById("cd-meta").innerHTML =
				`<span><i class="ti ti-user-star"></i>${this.ed(this.active.account_manager || "None", "account_manager")}</span><span><i class="ti ti-building"></i>${this.ed(this.active.customer_type || "None", "customer_type")}</span><span><i class="ti ti-map-pin"></i>${this.ed(this.active.territory || "None", "territory")}</span><span><i class="ti ti-receipt-tax"></i>${this.ed(this.active.gstin || "None", "gstin")}</span>`;
		};

		renderHeader();

		const loadFullDetail = () => {
			if (this.active && this.active.customer_name) {
				this.setPageTitle(this.active.customer_name);
			}

			renderHeader();

			this.renderOverviewGrid();
			this.setupOverviewFilters();

			const searchInput = document.getElementById("cd-contacts-search");
			if (searchInput) {
				searchInput.value = "";
			}

			this.renderContactsList();
			this.renderDetailAddresses();

			this.editing = false;
			document.getElementById("cust-detail-view").classList.remove("is-editing");
			document.getElementById("cd-edit").innerHTML = '<i class="ti ti-pencil"></i>Edit';
			this.renderConnections();
			this.renderInsights();
			this.renderRenewals();
			this.renderMore();
			// Reset activity state when opening a new customer detail
			this.custDetailActivities = [];
			this.custDetailAttachments = [];
			this.custActiveTab = "activity";
			this.custActiveFilter = "scheduled";
			this.renderCustActivitySection();
			this.renderLogs();
			// Fetch activities/attachments in parallel and inject once ready
			Promise.all([
				this.fetchCustDetailActivities(id),
				this.fetchCustDetailAttachments(id)
			]).then(() => {
				this.injectCustDetailActivities();
				this.injectCustDetailAttachments(id);
				this.bindCustActivityFilters();
				this.bindCustActivityActions(id);
			});
			document.querySelectorAll(".cust-tab").forEach(t => t.classList.toggle("is-on", t.dataset.pane === "overview"));
			document.querySelectorAll(".cust-pane").forEach(p => p.classList.toggle("is-on", p.dataset.pane === "overview"));
		};

		// 2. Fetch full details from Server asynchronously
		const defaultFY = this._last5FYOptions()[0];
		frappe.call({
			method: "renewal_module.custom_module.page.customer_list.customer_list.get_customer_details",
			args: {
				name: id,
				start_date: defaultFY.start,
				end_date: defaultFY.end
			},
			callback: (res) => {
				const customer_data = res && res.message ? res.message : null;
				if (!customer_data) {
					frappe.msgprint("Customer details not found.");
					frappe.set_route("customer-list");
					return;
				}
				this.active = this.enrich({
					...customer_data,
					name: id,
					customer_name: customer_data.customer_name || id,
					customer_type: customer_data.customer_type,
					group: customer_data.customer_group,
					territory: customer_data.territory,
					gstin: customer_data.gstin,
					standing: customer_data.custom_customer_status ? (customer_data.custom_customer_status.toLowerCase().includes("overdue") ? "due" : customer_data.custom_customer_status.toLowerCase().includes("warn") ? "warn" : "good") : "good",
					outstanding: customer_data.outstanding || 0,
					overdue: customer_data.overdue || 0,
					upcoming_due: customer_data.upcoming_due || 0,
					credit_limit: (customer_data.credit_limits && customer_data.credit_limits[0]) ? customer_data.credit_limits[0].credit_limit : 0,
					open_opps: customer_data.open_opps || 0,
					billed_ytd: customer_data.billed_ytd || 0,
					billed_net: customer_data.billed_net != null ? customer_data.billed_net : 0,
					billed_tax: customer_data.billed_tax != null ? customer_data.billed_tax : 0,
					contacts: (customer_data.contacts || []).map(c => ({
						id: c.name,
						n: c.full_name || c.name || "Contact",
						role: c.is_primary_contact ? "Primary" : (c.is_billing_contact ? "Billing" : null),
						designation: c.designation || "",
						department: c.department || "",
						custom_linked_in: c.custom_linked_in || "",
						emails: c.emails || [],
						phones: c.phones || [],
						e: (c.emails && c.emails[0]) ? c.emails[0].email_id : "—",
						p: (c.phones && c.phones[0]) ? c.phones[0].phone : "—",
						status: c.status || "",
						company_name: c.company_name || "",
						address: c.address || "",
						linked_counts: c.linked_counts || {}
					})),
					addresses: (customer_data.addresses || []).map(a => ({
						id: a.name,
						is_primary_address: a.is_primary_address,
						is_shipping_address: a.is_shipping_address,
						address_type: a.address_type,
						address_title: a.address_title,
						gstin: a.gstin,
						address_line1: a.address_line1,
						address_line2: a.address_line2,
						city: a.city,
						state: a.state,
						country: a.country,
						pincode: a.pincode,
						l: [a.address_line1, a.address_line2, a.city, a.state, a.pincode].filter(Boolean).join(", ")
					})),

					opps: customer_data.opps || [],
					quotes: customer_data.quotes || [],
					orders: customer_data.orders || [],
					invoices: customer_data.invoices || [],
					delivery_notes_count: customer_data.delivery_notes_count || 0,
					cof_count: customer_data.cof_count || 0,
					payment_entries_count: customer_data.payment_entries_count || 0,
					issues_count: customer_data.issues_count || 0,
					appointments_count: customer_data.appointments_count || 0,
					demos_count: customer_data.demos_count || 0,
					call_list_count: customer_data.call_list_count || 0,
					sales_team: customer_data.sales_team || [],
					portal_users: customer_data.portal_users || [],
					renewals_db: customer_data.renewals_db || [],
					active_renewals: customer_data.renewals || [],
					new_renewals: customer_data.new_renewals || [],
					connection_counts: customer_data.connection_counts || {},
					brands: customer_data.brands || [],
					item_groups: customer_data.item_groups || []
				}, true);
				loadFullDetail();
			},
			error: (err) => {
				frappe.msgprint("Error loading customer details.");
				frappe.set_route("customer-list");
			}
		});
	}

	renderConnections() {
		const customerId = this.active.name;
		const container = document.getElementById("cd-connections");
		if (!container) return;

		// --- Connection definitions (same order / icons as customers page) ---
		const CONNECTION_GROUPS = [
			{
				grp: "Sales",
				items: [
					{ label: "Opportunity", icon: "ti ti-target", field: "party_name" },
					{ label: "Quotation", icon: "ti ti-file-invoice", field: "party_name" },
					{ label: "Customer Order Form", icon: "ti ti-file-certificate", field: "customer" },
					{ label: "Sales Order", icon: "ti ti-shopping-cart", field: "customer" },
					{ label: "Sales Invoice", icon: "ti ti-receipt-2", field: "customer" },
				]
			},
			{
				grp: "Renewals",
				items: [
					{ label: "Renewal List", icon: "ti ti-refresh", field: "customer_name" },
				]
			},
			{
				grp: "Payments & Support",
				items: [
					{ label: "Payment Entry", icon: "ti ti-cash", field: "party_name" },
					{ label: "Issue", icon: "ti ti-lifebuoy", field: "customer" },
					{ label: "Call List", icon: "ti ti-phone-call", field: "name1" },
				]
			}
		];

		// Route map — where each badge click navigates to
		const ROUTE_MAP = {
			"Opportunity": "opp-list-v3",
			"Quotation": "quote-list-v3",
			"Customer Order Form": "cof-list-v3",
			"Sales Order": "sales-order",
			"Sales Invoice": "sales-invoice",
			"Renewal List": "renewal-list",
			"Payment Entry": "payment-entry",
			"Issue": "ticket-list",
			"Call List": "call-lists"
		};

		// Build only the groups/items the current user can read
		const visibleGroups = CONNECTION_GROUPS
			.map(g => ({
				...g,
				items: g.items.filter(item => this.canReadDoctype(item.label))
			}))
			.filter(g => g.items.length > 0);

		if (!visibleGroups.length) {
			container.innerHTML = `<p class="cust-conn-empty">No connections available for your role.</p>`;
			return;
		}

		// Render badge HTML immediately (count shows "…" while loading)
		container.innerHTML = visibleGroups.map(g => `
			<div class="cust-conn-group">
				<h4>${escapeHTML(g.grp)}</h4>
				<div class="cust-conn-grid">
					${g.items.map(item => {
			const canWrite = this.canWriteDoctype(item.label);
			return `
						<div class="cust-conn" data-doctype="${escapeHTML(item.label)}" data-field="${escapeHTML(item.field)}">
							<div class="cust-conn-head">
								<div class="cust-conn-ico"><i class="${escapeHTML(item.icon)}"></i></div>
								${canWrite ? `<button class="cust-conn-new" data-new="${escapeHTML(item.label)}" title="New ${escapeHTML(item.label)}"><i class="ti ti-plus"></i>New</button>` : ""}
							</div>
							<div class="cust-conn-n cust-conn-count" data-doctype="${escapeHTML(item.label)}">…</div>
							<div class="cust-conn-l">${escapeHTML(item.label)}</div>
						</div>`;
		}).join("")}
				</div>
			</div>`).join("");

		// Use pre-computed connection_counts if available (0ms delay, 0 network calls)
		if (this.active && this.active.connection_counts && Object.keys(this.active.connection_counts).length > 0) {
			visibleGroups.forEach(g => {
				g.items.forEach(item => {
					const badge = container.querySelector(`.cust-conn-count[data-doctype="${item.label}"]`);
					if (badge) {
						badge.textContent = this.active.connection_counts[item.label] ?? 0;
						badge.style.animation = "none";
					}
				});
			});
		} else {
			// Single batch fetch fallback instead of 9 parallel HTTP calls
			frappe.call({
				method: "renewal_module.custom_module.page.customer_list.customer_list.get_all_connection_counts",
				args: { customer_id: customerId },
				callback: (r) => {
					const counts = (r && r.message) || {};
					if (this.active) this.active.connection_counts = counts;
					visibleGroups.forEach(g => {
						g.items.forEach(item => {
							const badge = container.querySelector(`.cust-conn-count[data-doctype="${item.label}"]`);
							if (badge) {
								badge.textContent = counts[item.label] ?? 0;
								badge.style.animation = "none";
							}
						});
					});
				},
				error: () => {
					container.querySelectorAll(".cust-conn-count").forEach(b => {
						b.textContent = "—";
						b.style.animation = "none";
					});
				}
			});
		}

		// ---------------------------------------------------------------
		// Navigation config — same as customers.js toggleInlineConnectionDetails
		// Custom pages expect ?filters=[[...]] JSON param.
		// Standard Frappe list views use /app/list/<slug>?field=["=","val"]
		// ---------------------------------------------------------------
		const NAV_CONFIG = {
			"Opportunity": { doctype: "Opportunity", fieldname: "party_name", customRoute: "opp-list-v3" },
			"Quotation": { doctype: "Quotation", fieldname: "party_name", customRoute: "quote-list-v3" },
			"Customer Order Form": { doctype: "Customer Order Form", fieldname: "customer", customRoute: "cof-list-v3" },
			"Sales Order": { doctype: "Sales Order", fieldname: "customer", customRoute: "sales-order" },
			"Sales Invoice": { doctype: "Sales Invoice", fieldname: "customer", customRoute: "sales-invoice" },
			"Renewal List": { doctype: "Renewal List", fieldname: "customer_name", customRoute: "renewal-list" },
			"Payment Entry": { doctype: "Payment Entry", fieldname: "party_name", customRoute: "payment-entry" },
			"Issue": { doctype: "Issue", fieldname: "customer", customRoute: "ticket-list" },
			"Call List": { doctype: "Call List", fieldname: "name1", customRoute: "call-lists" }
		};

		// Custom-page doctypes that accept ?filters=[[...]] — same list as customers.js
		const CUSTOM_ROUTE_TYPES = new Set([
			"Issue", "Opportunity", "Quotation", "Call List", "Customer Order Form"
		]);

		const navigate = (dt, isNew) => {
			const cfg = NAV_CONFIG[dt];
			if (!cfg) { frappe.msgprint(`No navigation configured for ${dt}`); return; }

			if (isNew) {
				// Open a new-document form pre-filled with only the relevant customer field
				const enc = encodeURIComponent(customerId);
				const params = new URLSearchParams();
				params.set(cfg.fieldname, customerId);  // only the correct field for this doctype
				window.location.assign(`/app/${cfg.customRoute}/new?${params.toString()}`);
				return;
			}

			if (CUSTOM_ROUTE_TYPES.has(dt) && cfg.customRoute) {
				// Custom pages (ticket-list, opp-list etc.) expect JSON-encoded filters
				const filters = [[cfg.doctype, cfg.fieldname, "=", customerId, false]];
				const encodedFilters = encodeURIComponent(JSON.stringify(filters));
				window.location.assign(`/app/${cfg.customRoute}?filters=${encodedFilters}`);
			} else {
				// Standard Frappe list view
				const routeName = frappe.router?.slug?.(cfg.doctype) || cfg.doctype.toLowerCase().replace(/ /g, "-");
				const val = encodeURIComponent(`["=","${customerId}"]`);
				window.location.assign(`/app/list/${routeName}?${cfg.fieldname}=${val}`);
			}
		};

		// Click: card body → open filtered list | New btn → open new form
		container.addEventListener("click", (e) => {
			const newBtn = e.target.closest(".cust-conn-new");
			if (newBtn) {
				e.stopPropagation();
				navigate(newBtn.dataset.new, true);
				return;
			}
			const card = e.target.closest(".cust-conn");
			if (card) navigate(card.dataset.doctype, false);
		});
	}

	triggerCustomerLogoUpload() {
		const input = document.getElementById("cd-logo-input");
		if (input) input.click();
	}

	uploadCustomerLogo(input) {
		if (!input || !input.files || !input.files[0] || !this.active || !this.active.name) return;
		const file = input.files[0];
		const customerName = this.active.name;

		const monoEl = document.getElementById("cd-mono");
		let origHtml = "";
		if (monoEl) {
			origHtml = monoEl.innerHTML;
			monoEl.innerHTML = '<i class="ti ti-loader spin" style="font-size:24px; color:#fff;"></i>';
		}

		const updateLogoUI = (fileUrl) => {
			frappe.call({
				method: "renewal_module.custom_module.page.customer_list.customer_list.upload_customer_logo",
				args: {
					customer_name: customerName,
					file_url: fileUrl
				},
				callback: (r) => {
					if (r.message && r.message.status === "success") {
						frappe.show_alert({ message: __("Customer logo updated!"), indicator: "green" });
						this.active.image = fileUrl;
						this.active.customer_logo = fileUrl;
						if (monoEl) {
							monoEl.style.background = "transparent";
							monoEl.innerHTML = `<img src="${escapeHTML(fileUrl)}" alt="${escapeHTML(this.active.customer_name || '')}" style="width:100%; height:100%; object-fit:cover; border-radius:16px;">`;
						}
					} else {
						const msg = (r.message && r.message.message) || __("Failed to update logo");
						frappe.show_alert({ message: msg, indicator: "red" });
						if (monoEl) monoEl.innerHTML = origHtml;
					}
				},
				error: () => {
					frappe.show_alert({ message: __("Error updating customer logo"), indicator: "red" });
					if (monoEl) monoEl.innerHTML = origHtml;
				}
			});
		};

		if (window.frappe && typeof window.frappe.upload_doc === "function") {
			frappe.upload_doc({
				file: file,
				doctype: "Customer",
				docname: customerName,
				is_private: 0,
				callback: (attachment) => {
					const url = attachment && (attachment.file_url || (attachment.message && attachment.message.file_url));
					if (url) {
						updateLogoUI(url);
					} else {
						this._fallbackUploadLogo(file, customerName, monoEl, origHtml);
					}
				},
				error: () => {
					this._fallbackUploadLogo(file, customerName, monoEl, origHtml);
				}
			});
		} else {
			this._fallbackUploadLogo(file, customerName, monoEl, origHtml);
		}
	}

	_fallbackUploadLogo(file, customerName, monoEl, origHtml) {
		const formData = new FormData();
		formData.append("file", file);
		formData.append("customer_name", customerName);
		formData.append("cmd", "renewal_module.custom_module.page.customer_list.customer_list.upload_customer_logo");

		const xhr = new XMLHttpRequest();
		xhr.open("POST", "/api/method/renewal_module.custom_module.page.customer_list.customer_list.upload_customer_logo", true);
		xhr.setRequestHeader("X-Frappe-CSRF-Token", frappe.csrf_token || "");
		xhr.onload = () => {
			try {
				const res = JSON.parse(xhr.responseText);
				const dataMsg = res.message;
				if (dataMsg && dataMsg.status === "success") {
					const fileUrl = dataMsg.file_url;
					frappe.show_alert({ message: __("Customer logo updated!"), indicator: "green" });
					this.active.image = fileUrl;
					this.active.customer_logo = fileUrl;
					if (monoEl) {
						monoEl.style.background = "transparent";
						monoEl.innerHTML = `<img src="${escapeHTML(fileUrl)}" alt="${escapeHTML(this.active.customer_name || '')}" style="width:100%; height:100%; object-fit:cover; border-radius:16px;">`;
					}
				} else {
					const msg = (dataMsg && dataMsg.message) || __("Failed to upload logo");
					frappe.show_alert({ message: msg, indicator: "red" });
					if (monoEl) monoEl.innerHTML = origHtml;
				}
			} catch (e) {
				frappe.show_alert({ message: __("Error uploading logo"), indicator: "red" });
				if (monoEl) monoEl.innerHTML = origHtml;
			}
		};
		xhr.onerror = () => {
			frappe.show_alert({ message: __("Network error uploading logo"), indicator: "red" });
			if (monoEl) monoEl.innerHTML = origHtml;
		};
		xhr.send(formData);
	}

	/**
	 * Check if the current user has READ permission on a doctype.
	 * Mirrors canReadDoctype() from customers.js exactly.
	 */
	canReadDoctype(doctype) {
		if (!doctype) return false;
		// Administrators can always read everything
		if ((frappe?.user_roles || []).includes("Administrator")) return true;
		// frappe.model.can_read is the fastest path when available
		if (frappe.model && typeof frappe.model.can_read === "function") {
			const val = frappe.model.can_read(doctype);
			if (typeof val === "boolean") return val;
		}
		// frappe.perm.get_perm returns an array of permission rows
		const permRows = frappe.perm?.get_perm?.(doctype) || [];
		if (Array.isArray(permRows) && permRows.length) {
			return permRows.some((p) => !!p?.read);
		}
		// Fall back to frappe.boot.user.can_read list
		const canReadList = frappe.boot?.user?.can_read;
		if (Array.isArray(canReadList)) {
			return canReadList.includes(doctype);
		}
		// Last resort: has_perm API
		if (frappe.perm?.has_perm) {
			return Boolean(
				frappe.perm.has_perm(doctype, 0, "read") ||
				frappe.perm.has_perm(doctype, "read")
			);
		}
		return false;
	}

	/**
	 * Check if the current user has WRITE/CREATE permission on a doctype.
	 * Used to decide whether to show the "New" button on connection cards.
	 */
	canWriteDoctype(doctype) {
		if (!doctype) return false;
		if ((frappe?.user_roles || []).includes("Administrator")) return true;
		if (frappe.model && typeof frappe.model.can_create === "function") {
			const val = frappe.model.can_create(doctype);
			if (typeof val === "boolean") return val;
		}
		const permRows = frappe.perm?.get_perm?.(doctype) || [];
		if (Array.isArray(permRows) && permRows.length) {
			return permRows.some((p) => !!p?.write || !!p?.create);
		}
		const canWriteList = frappe.boot?.user?.can_write;
		if (Array.isArray(canWriteList)) {
			return canWriteList.includes(doctype);
		}
		if (frappe.perm?.has_perm) {
			return Boolean(
				frappe.perm.has_perm(doctype, 0, "write") ||
				frappe.perm.has_perm(doctype, "write")
			);
		}
		return false;
	}

	chart(data, accent) {
		const max = Math.max(...data.map(d => d.value), 1);
		return data.map(d => `<div class="cust-chart-row"><div class="cust-chart-lbl">${escapeHTML(d.label)}</div>
		<div class="cust-chart-track"><i style="width:${Math.round(d.value / max * 100)}%;background:${escapeHTML(accent)}"></i></div>
		<div class="cust-chart-val cust-num">${escapeHTML(INR(d.value))}</div></div>`).join("");
	}

	donutChart(data, colors) {
		if (!data || !data.length) return "";
		const total = data.reduce((s, d) => s + d.value, 0);
		if (total === 0) return "";

		const r = 54, cx = 64, cy = 64, stroke = 18;
		const circ = 2 * Math.PI * r;
		let offset = 0;
		// rotate so first slice starts at 12 o'clock
		const slices = data.map((d, i) => {
			const pct = d.value / total;
			const dash = pct * circ;
			const gap = circ - dash;
			const thisOffset = offset;
			offset += dash;
			return { dash, gap, offset: thisOffset, color: colors[i % colors.length], label: d.label, value: d.value, pct };
		});

		const svgSlices = slices.map(s =>
			`<circle class="cust-donut-slice" r="${r}" cx="${cx}" cy="${cy}"
				fill="none" stroke="${escapeHTML(s.color)}" stroke-width="${stroke}"
				stroke-dasharray="${s.dash.toFixed(3)} ${s.gap.toFixed(3)}"
				stroke-dashoffset="${(-s.offset + circ * 0.25).toFixed(3)}"
				transform="rotate(-90 ${cx} ${cy})"
				style="transition: stroke-dasharray 0.6s ease;"/>`
		).join("");

		const legend = slices.map(s =>
			`<div class="cust-donut-legend-item">
				<span class="cust-donut-legend-dot" style="background:${escapeHTML(s.color)}"></span>
				<span class="cust-donut-legend-label" title="${escapeHTML(s.label)}">${escapeHTML(s.label)}</span>
				<span class="cust-donut-legend-val">${escapeHTML(INR(s.value))}</span>
			</div>`
		).join("");

		return `
		<div class="cust-donut-wrap">
			<svg class="cust-donut-svg" width="128" height="128" viewBox="0 0 128 128">
				<circle r="${r}" cx="${cx}" cy="${cy}" fill="none" stroke="var(--cust-line-soft)" stroke-width="${stroke}"/>
				${svgSlices}
				<text x="${cx}" y="${cy - 4}" text-anchor="middle" class="cust-donut-center-text">${INR(total).replace(/\.00$/, '')}</text>
				<text x="${cx}" y="${cy + 14}" text-anchor="middle" class="cust-donut-center-sub">Total</text>
			</svg>
			<div class="cust-donut-legend">${legend}</div>
		</div>`;
	}

	monthlyBarChart(data, mode = (this.monthlyBillingMode || "net")) {
		if (!data || !data.length) return `<div class="cust-insights-empty"><i class="ti ti-chart-bar-off"></i><span>No billing data</span></div>`;

		const isNet = mode === "net";
		const isStacked = mode === "stacked";

		const max = Math.max(...data.map(d => {
			if (isNet) {
				return Number(d.net_amount != null ? d.net_amount : d.amount) || 0;
			}
			return Number(d.amount) || 0;
		}), 1);

		const barHeight = 140;
		const bars = data.map(d => {
			const totalVal = Number(d.amount) || 0;
			const netVal = Number(d.net_amount != null ? d.net_amount : d.amount) || 0;
			const taxVal = Number(d.tax_amount != null ? d.tax_amount : 0) || 0;

			const tooltip = `${escapeHTML(d.month)}&#10;` +
				`• Net Amount: ${escapeHTML(INR(netVal))}&#10;` +
				`• Tax Amount: ${escapeHTML(INR(taxVal))}&#10;` +
				`• Total Amount: ${escapeHTML(INR(totalVal))}`;

			let displayVal = totalVal;
			let barHTML = "";

			if (isNet) {
				displayVal = netVal;
				const h = Math.max(4, Math.round((netVal / max) * barHeight));
				barHTML = `<div class="cust-monthly-bar net" style="height:${h}px;" title="${tooltip}"></div>`;
			} else if (isStacked) {
				displayVal = totalVal;
				const hTotal = Math.max(4, Math.round((totalVal / max) * barHeight));
				const hNet = totalVal > 0 ? Math.round((netVal / totalVal) * hTotal) : hTotal;
				const hTax = Math.max(0, hTotal - hNet);
				barHTML = `<div class="cust-monthly-bar-stacked" style="height:${hTotal}px;" title="${tooltip}">
					${hTax > 0 ? `<div class="cust-monthly-bar-seg tax" style="height:${hTax}px;" title="Tax: ${escapeHTML(INR(taxVal))}"></div>` : ""}
					<div class="cust-monthly-bar-seg net" style="height:${hNet}px;" title="Net: ${escapeHTML(INR(netVal))}"></div>
				</div>`;
			} else {
				displayVal = totalVal;
				const h = Math.max(4, Math.round((totalVal / max) * barHeight));
				barHTML = `<div class="cust-monthly-bar total" style="height:${h}px;" title="${tooltip}"></div>`;
			}

			return `<div class="cust-monthly-bar-col" title="${tooltip}">
				<div class="cust-monthly-bar-val ${isNet ? 'net' : ''}">${escapeHTML(compactINR(displayVal))}</div>
				${barHTML}
				<div class="cust-monthly-bar-lbl">${escapeHTML(d.month)}</div>
			</div>`;
		}).join("");
		return `<div class="cust-monthly-chart">${bars}</div>`;
	}

	fiveYearLineChart(data, mode = "gross", targetHeight = null, targetWidth = null) {
		if (!data || !data.length) {
			return `<div class="cust-insights-empty"><i class="ti ti-chart-bar"></i><span>No billing data</span></div>`;
		}

		const isGross = (mode === "gross");
		const legendHeight = 28;
		const totalHeight = (targetHeight && targetHeight >= 140) ? Math.round(targetHeight) : 226;
		const svgHeight = Math.max(160, totalHeight - legendHeight);
		const width = (targetWidth && targetWidth >= 200) ? Math.round(targetWidth) : 720;
		const leftPad = 68;
		const rightPad = 44;
		const topPad = 32;
		const bottomPad = 28;

		const plotWidth = Math.max(100, width - leftPad - rightPad);
		const plotHeight = Math.max(50, svgHeight - topPad - bottomPad);
		const baselineY = topPad + plotHeight;

		const maxVal = Math.max(...data.map(d => {
			const g = Number(d.amount) || 0;
			const net = Number(d.net_amount != null ? d.net_amount : d.amount) || 0;
			const total = isGross ? g : net;
			const o = Number(d.outstanding) || 0;
			const p = (d.paid_amount != null ? Number(d.paid_amount) : Math.max(0, g - o)) || 0;
			return Math.max(total, p + o, o, 1);
		}), 1);

		const n = data.length;
		const xStep = n > 1 ? plotWidth / (n - 1) : plotWidth;
		const barWidth = Math.min(44, Math.max(24, Math.round(plotWidth / (n * 2.8))));

		// Helper to render SVG rounded rectangle path with custom top and bottom corner radii
		const roundedBarPath = (bx, by, bw, bh, rTop, rBottom) => {
			if (bh <= 0) return "";
			const rT = Math.min(rTop, bw / 2, bh / 2);
			const rB = Math.min(rBottom, bw / 2, bh / 2);
			return `M ${(bx + rT).toFixed(1)},${by.toFixed(1)} ` +
				`L ${(bx + bw - rT).toFixed(1)},${by.toFixed(1)} ` +
				`Q ${(bx + bw).toFixed(1)},${by.toFixed(1)} ${(bx + bw).toFixed(1)},${(by + rT).toFixed(1)} ` +
				`L ${(bx + bw).toFixed(1)},${(by + bh - rB).toFixed(1)} ` +
				`Q ${(bx + bw).toFixed(1)},${(by + bh).toFixed(1)} ${(bx + bw - rB).toFixed(1)},${(by + bh).toFixed(1)} ` +
				`L ${(bx + rB).toFixed(1)},${(by + bh).toFixed(1)} ` +
				`Q ${bx.toFixed(1)},${(by + bh).toFixed(1)} ${bx.toFixed(1)},${(by + bh - rB).toFixed(1)} ` +
				`L ${bx.toFixed(1)},${(by + rT).toFixed(1)} ` +
				`Q ${bx.toFixed(1)},${by.toFixed(1)} ${(bx + rT).toFixed(1)},${by.toFixed(1)} Z`;
		};

		// Points for the Total Amount line
		const pointsTotal = data.map((d, i) => {
			const x = leftPad + i * xStep;
			const netVal = Number(d.net_amount != null ? d.net_amount : d.amount) || 0;
			const grossVal = Number(d.amount) || 0;
			const taxVal = Number(d.tax_amount) || 0;
			const outVal = Number(d.outstanding) || 0;
			const paidVal = (d.paid_amount != null ? Number(d.paid_amount) : Math.max(0, grossVal - outVal)) || 0;
			const totalVal = isGross ? grossVal : netVal;

			const y = baselineY - (totalVal / maxVal) * plotHeight;
			return { x, y, totalVal, grossVal, netVal, taxVal, outVal, paidVal, fy: d.fy };
		});

		// Fritsch-Carlson monotonic spline algorithm for Total Amount line
		const getSmoothPath = (pts) => {
			if (!pts.length) return "";
			if (pts.length === 1) return `M ${pts[0].x - 20},${pts[0].y} L ${pts[0].x + 20},${pts[0].y}`;
			const nPts = pts.length;
			const deltas = [];
			for (let i = 0; i < nPts - 1; i++) {
				const dx = pts[i + 1].x - pts[i].x;
				deltas.push(dx !== 0 ? (pts[i + 1].y - pts[i].y) / dx : 0);
			}

			const m = new Array(nPts).fill(0);
			m[0] = deltas[0];
			m[nPts - 1] = deltas[nPts - 2];
			for (let i = 1; i < nPts - 1; i++) {
				if (deltas[i - 1] * deltas[i] <= 0) {
					m[i] = 0;
				} else {
					m[i] = (deltas[i - 1] + deltas[i]) / 2;
				}
			}

			for (let i = 0; i < nPts - 1; i++) {
				if (deltas[i] === 0) {
					m[i] = 0;
					m[i + 1] = 0;
				} else {
					const alpha = m[i] / deltas[i];
					const beta = m[i + 1] / deltas[i];
					if (alpha < 0) m[i] = 0;
					if (beta < 0) m[i + 1] = 0;
					const sumSq = (alpha * alpha) + (beta * beta);
					if (sumSq > 9) {
						const tau = 3 / Math.sqrt(sumSq);
						m[i] = tau * alpha * deltas[i];
						m[i + 1] = tau * beta * deltas[i];
					}
				}
			}

			let d = `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
			for (let i = 0; i < nPts - 1; i++) {
				const p1 = pts[i];
				const p2 = pts[i + 1];
				const dx = (p2.x - p1.x) / 3;
				let cp1x = p1.x + dx;
				let cp1y = p1.y + m[i] * dx;
				let cp2x = p2.x - dx;
				let cp2y = p2.y - m[i + 1] * dx;

				if (p1.totalVal === 0 && p2.totalVal === 0) {
					cp1y = baselineY;
					cp2y = baselineY;
				} else {
					cp1y = Math.min(baselineY, Math.max(topPad - 10, cp1y));
					cp2y = Math.min(baselineY, Math.max(topPad - 10, cp2y));
				}

				d += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
			}
			return d;
		};

		const linePathTotal = getSmoothPath(pointsTotal);
		const areaPathTotal = `${linePathTotal} L ${pointsTotal[n - 1].x.toFixed(1)},${baselineY} L ${pointsTotal[0].x.toFixed(1)},${baselineY} Z`;

		// Grid lines (100%, 50%, 0)
		const midVal = maxVal / 2;
		const midY = topPad + plotHeight / 2;

		// Render interactive FY columns with stacked bars, badges, and node dots
		const columnsHTML = data.map((d, i) => {
			const pt = pointsTotal[i];
			const x = pt.x;
			const barX = x - barWidth / 2;

			const paidH = Math.round((pt.paidVal / maxVal) * plotHeight);
			const outH = Math.round((pt.outVal / maxVal) * plotHeight);

			const compactTotal = compactINR(pt.totalVal);

			const tooltip = `FY ${escapeHTML(d.fy)}&#10;` +
				`• Billing Amount: ${escapeHTML(INR(pt.grossVal))}&#10;` +
				`• Net Billed (Without Tax): ${escapeHTML(INR(pt.netVal))}&#10;` +
				`• Tax Amount (GST): ${escapeHTML(INR(pt.taxVal))}&#10;` +
				`• Paid: ${escapeHTML(INR(pt.paidVal))}&#10;` +
				`• Outstanding: ${escapeHTML(INR(pt.outVal))}`;

			// Build stacked bar paths
			let barHTML = "";
			if (paidH > 0 && outH > 0) {
				// Stack: bottom is paid, top is outstanding
				const paidY = baselineY - paidH;
				const outY = paidY - outH;
				const paidPath = roundedBarPath(barX, paidY, barWidth, paidH, 0, 4);
				const outPath = roundedBarPath(barX, outY, barWidth, outH, 5, 0);

				barHTML = `
					<path class="cust-svg-bar-seg billed" d="${paidPath}" fill="url(#fyBarBilledGrad)" filter="url(#fyBarShadow)">
						<title>FY ${escapeHTML(d.fy)}: Paid ${escapeHTML(INR(pt.paidVal))}</title>
					</path>
					<path class="cust-svg-bar-seg outstanding" d="${outPath}" fill="url(#fyBarOutGrad)" filter="url(#fyBarShadow)">
						<title>FY ${escapeHTML(d.fy)}: Outstanding ${escapeHTML(INR(pt.outVal))}</title>
					</path>
				`;
			} else if (paidH > 0) {
				const paidY = baselineY - paidH;
				const paidPath = roundedBarPath(barX, paidY, barWidth, paidH, 5, 4);
				barHTML = `
					<path class="cust-svg-bar-seg billed" d="${paidPath}" fill="url(#fyBarBilledGrad)" filter="url(#fyBarShadow)">
						<title>FY ${escapeHTML(d.fy)}: Paid ${escapeHTML(INR(pt.paidVal))}</title>
					</path>
				`;
			} else if (outH > 0) {
				const outY = baselineY - outH;
				const outPath = roundedBarPath(barX, outY, barWidth, outH, 5, 4);
				barHTML = `
					<path class="cust-svg-bar-seg outstanding" d="${outPath}" fill="url(#fyBarOutGrad)" filter="url(#fyBarShadow)">
						<title>FY ${escapeHTML(d.fy)}: Outstanding ${escapeHTML(INR(pt.outVal))}</title>
					</path>
				`;
			} else {
				// Zero placeholder subtle pill
				const zeroH = 3;
				const zeroY = baselineY - zeroH;
				const zeroPath = roundedBarPath(barX, zeroY, barWidth, zeroH, 2, 2);
				barHTML = `<path class="cust-svg-bar-seg zero" d="${zeroPath}" fill="#e2e8f0" />`;
			}

			// Total Amount badge floating above the line/bar point
			const badgeW = Math.max(52, compactTotal.length * 7.2 + 14);
			const badgeY = Math.max(3, pt.y - 23);

			return `
				<g class="cust-svg-col" tabindex="0">
					<title>${tooltip}</title>
					<!-- Vertical hover guide line -->
					<line class="cust-svg-col-guide" x1="${x.toFixed(1)}" y1="${topPad - 6}" x2="${x.toFixed(1)}" y2="${baselineY}" />

					<!-- Stacked Bar Column -->
					<g class="cust-svg-stacked-bar">
						${barHTML}
					</g>

					<!-- Total Amount Node on Line -->
					<g class="cust-svg-total-node">
						<!-- Floating Total Value Badge -->
						<g class="cust-svg-total-badge-grp">
							<rect class="cust-svg-badge-bg total" x="${(x - badgeW / 2).toFixed(1)}" y="${badgeY.toFixed(1)}" width="${badgeW}" height="19" rx="5" />
							<text class="cust-svg-badge-txt total" x="${x.toFixed(1)}" y="${(badgeY + 13).toFixed(1)}" text-anchor="middle">${escapeHTML(compactTotal)}</text>
						</g>
						<circle class="cust-svg-line-glow" cx="${x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="10" />
						<circle class="cust-svg-line-dot" cx="${x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="4.5" />
					</g>

					<!-- X-axis Label -->
					<text class="cust-svg-x-lbl" x="${x.toFixed(1)}" y="${baselineY + 18}" text-anchor="middle">FY ${escapeHTML(d.fy)}</text>
				</g>
			`;
		}).join("");

		return `
		<div class="cust-five-year-line-chart cust-five-year-combo-chart" style="width: 100%; height: ${totalHeight}px; min-height: ${totalHeight}px; display: flex; flex-direction: column;">
			<div class="cust-five-year-chart-legend" style="height: ${legendHeight}px; flex-shrink: 0;">
				<div class="cust-legend-item">
					<span class="cust-legend-indicator">
						<span class="cust-legend-line total"></span>
						<span class="cust-legend-dot total"></span>
					</span>
					<span class="cust-legend-text">Billing Amount</span>
				</div>
				<div class="cust-legend-item">
					<span class="cust-legend-bar billed"></span>
					<span class="cust-legend-text">Paid</span>
				</div>
				<div class="cust-legend-item">
					<span class="cust-legend-bar outstanding"></span>
					<span class="cust-legend-text">Outstanding</span>
				</div>
			</div>

			<svg class="cust-five-year-svg cust-five-year-combo-svg" viewBox="0 0 ${width} ${svgHeight}" width="100%" height="${svgHeight}" style="width: 100%; height: ${svgHeight}px; min-height: ${svgHeight}px; flex: 1 1 auto; display: block; overflow: visible;" preserveAspectRatio="none">
				<defs>
					<!-- Stack Bar - Billed (Paid) Gradient -->
					<linearGradient id="fyBarBilledGrad" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0%" stop-color="#6a329f"/>
						<stop offset="100%" stop-color="#6a329f"/>
					</linearGradient>

					<!-- Stack Bar - Outstanding Gradient -->
					<linearGradient id="fyBarOutGrad" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0%" stop-color="#c90076" />
						<stop offset="100%" stop-color="#c90076" />
					</linearGradient>

					<!-- Total Line Gradient -->
					<linearGradient id="fyTotalLineGrad" x1="0" y1="0" x2="1" y2="0">
						<stop offset="0%" stop-color="#8e7cc3" />
						<stop offset="50%" stop-color="#8e7cc3" />
						<stop offset="100%" stop-color="#8e7cc3" />
					</linearGradient>

					<!-- Total Area Gradient -->
					<linearGradient id="fyTotalAreaGrad" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0%" stop-color="#6366f1" stop-opacity="0.10" />
						<stop offset="65%" stop-color="#6366f1" stop-opacity="0.02" />
						<stop offset="100%" stop-color="#6366f1" stop-opacity="0.00" />
					</linearGradient>

					<!-- Bar drop shadow -->
					<filter id="fyBarShadow" x="-10%" y="-10%" width="120%" height="120%">
						<feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#0f172a" flood-opacity="0.08" />
					</filter>

					<!-- Total Line Glow Filter -->
					<filter id="fyTotalGlow" x="-10%" y="-20%" width="120%" height="140%">
						<feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-color="#6366f1" flood-opacity="0.25" />
					</filter>
				</defs>

				<!-- Reference Grid Lines -->
				<line x1="${leftPad}" y1="${topPad}" x2="${width - rightPad}" y2="${topPad}" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="3 3" />
				<text x="${leftPad - 10}" y="${topPad + 3}" text-anchor="end" class="cust-svg-guide-txt">${escapeHTML(compactINR(maxVal))}</text>

				<line x1="${leftPad}" y1="${midY.toFixed(1)}" x2="${width - rightPad}" y2="${midY.toFixed(1)}" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="3 3" />
				<text x="${leftPad - 10}" y="${(midY + 3).toFixed(1)}" text-anchor="end" class="cust-svg-guide-txt">${escapeHTML(compactINR(midVal))}</text>

				<line x1="${leftPad}" y1="${baselineY}" x2="${width - rightPad}" y2="${baselineY}" stroke="#cbd5e1" stroke-width="1.5" />
				<text x="${leftPad - 10}" y="${baselineY + 3}" text-anchor="end" class="cust-svg-guide-txt">0</text>

				<!-- Total Line Area Fill (Subtle) -->
				<path d="${areaPathTotal}" fill="url(#fyTotalAreaGrad)" />

				<!-- Spline Line for Total Amount -->
				<path d="${linePathTotal}" fill="none" stroke="url(#fyTotalLineGrad)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" filter="url(#fyTotalGlow)" />

				<!-- Columns with Stacked Bars and Total Amount Badges -->
				${columnsHTML}
			</svg>
		</div>`;
	}

	fiveYearBarChart(data, mode = "gross", targetHeight = null, targetWidth = null) {
		return this.fiveYearLineChart(data, mode, targetHeight, targetWidth);
	}


	// ─── Fiscal Year helpers ────────────────────────────────────────────────────
	_fyLabel(startYear) {
		// e.g. startYear=2021 → "2021-2022"
		return `${startYear}-${startYear + 1}`;
	}

	_last5FYOptions() {
		// Indian FY: Apr 1 → Mar 31. Determine current FY start year.
		const now = new Date();
		const curFYStart = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
		const options = [];
		for (let i = 0; i < 5; i++) {
			const sy = curFYStart - i;
			options.push({
				label: this._fyLabel(sy),
				start: `${sy}-04-01`,
				end: `${sy + 1}-03-31`
			});
		}
		return options; // newest first
	}

	// ─── Render Insights ───────────────────────────────────────────────────────
	renderInsights() {
		const fyOpts = this._last5FYOptions();
		const optionsHTML =
			`<option value="all">All</option>` +
			fyOpts.map((o, idx) =>
				`<option value="${escapeHTML(o.label)}" data-start="${escapeHTML(o.start)}" data-end="${escapeHTML(o.end)}"${idx === 0 ? " selected" : ""}>${escapeHTML(o.label)}</option>`
			).join("") +
			`<option value="custom">Custom range\u2026</option>`;

		document.getElementById("cd-insights").innerHTML = `
		<div class="cust-insights-header">
			<div class="cust-insights-filter">
				<label class="cust-fy-label"><i class="ti ti-calendar-stats"></i> Fiscal Year</label>
				<select class="cust-fy-select" id="cd-fy-select">${optionsHTML}</select>
				<div class="cust-fy-custom" id="cd-fy-custom" style="display:none">
					<div class="cust-fy-date-group">
						<label>From</label>
						<input type="date" id="cd-fy-start" class="cust-fy-date"/>
					</div>
					<div class="cust-fy-date-group">
						<label>To</label>
						<input type="date" id="cd-fy-end" class="cust-fy-date"/>
					</div>
					<button class="cust-fy-apply" id="cd-fy-apply"><i class="ti ti-check"></i> Apply</button>
				</div>
			</div>
			<div class="cust-insights-period" id="cd-insights-period">Period: <strong>${escapeHTML(fyOpts[0].start)}</strong> &rarr; <strong>${escapeHTML(fyOpts[0].end)}</strong></div>
		</div>
		<div class="cust-overview-grid" id="cd-insights-metric-grid" style="margin-top: 16px;"></div>`;

		// Wire up the FY select
		const sel = document.getElementById("cd-fy-select");
		const customBox = document.getElementById("cd-fy-custom");
		const periodEl = () => document.getElementById("cd-insights-period");

		sel.addEventListener("change", () => {
			customBox.style.display = "none";
			periodEl().style.display = "";

			if (sel.value === "all") {
				periodEl().innerHTML = "Showing: <strong>All time</strong>";
				this._loadInsightsData(null, null);
			} else if (sel.value === "custom") {
				customBox.style.display = "flex";
				periodEl().style.display = "none";
			} else {
				const opt = sel.options[sel.selectedIndex];
				const start = opt.dataset.start;
				const end = opt.dataset.end;
				periodEl().innerHTML = `Period: <strong>${escapeHTML(start)}</strong> \u2192 <strong>${escapeHTML(end)}</strong>`;
				this._loadInsightsData(start, end);
			}
		});

		// Custom apply button
		document.getElementById("cd-fy-apply").addEventListener("click", () => {
			const start = document.getElementById("cd-fy-start").value;
			const end = document.getElementById("cd-fy-end").value;
			if (!start || !end) { frappe.msgprint("Please select both From and To dates."); return; }
			if (start > end) { frappe.msgprint("From date cannot be after To date."); return; }
			periodEl().style.display = "";
			periodEl().innerHTML = `Period: <strong>${escapeHTML(start)}</strong> \u2192 <strong>${escapeHTML(end)}</strong>`;
			this._loadInsightsData(start, end);
		});

		// Default: render metric grid immediately from active customer data (0ms, 0 extra server calls)
		this.renderInsightsMetricGrid(this.active, false);
	}

	renderInsightsMetricGrid(customer_data, isAllSelected = false) {
		const metricGrid = document.getElementById("cd-insights-metric-grid");
		if (!metricGrid) return;

		const open_opps = customer_data.open_opps || 0;
		const appointments_count = customer_data.appointments_count || 0;
		const tickets_count = customer_data.issues_count ?? customer_data.tickets_count ?? 0;
		const demos_count = customer_data.demos_count || 0;
		const call_list_count = customer_data.call_list_count || 0;

		metricGrid.innerHTML = `
			<div class="cust-stat-card theme-opps" style="cursor:pointer">
				<div class="cust-stat-icon"><i class="ti ti-bulb"></i></div>
				<div class="cust-stat-info">
					<div class="lbl">Open Opportunities</div>
					<div class="val">${this.ed(open_opps, "open_opps")}</div>
					<div class="sub">Active negotiations</div>
				</div>
			</div>
			<div class="cust-stat-card theme-cycle" style="cursor:pointer">
				<div class="cust-stat-icon"><i class="ti ti-refresh"></i></div>
				<div class="cust-stat-info">
					<div class="lbl">Calling Cycle</div>
					<div class="val">${call_list_count}</div>
					<div class="sub">Total calls</div>
				</div>
			</div>
			<div class="cust-stat-card theme-appointments" style="cursor:pointer">
				<div class="cust-stat-icon"><i class="ti ti-calendar-event"></i></div>
				<div class="cust-stat-info">
					<div class="lbl">Appointments</div>
					<div class="val">${appointments_count}</div>
					<div class="sub">Linked meetings</div>
				</div>
			</div>
			<div class="cust-stat-card theme-demos">
				<div class="cust-stat-icon"><i class="ti ti-presentation"></i></div>
				<div class="cust-stat-info">
					<div class="lbl">Demos</div>
					<div class="val">${demos_count}</div>
					<div class="sub">Completed presentations</div>
				</div>
			</div>
			<div class="cust-stat-card theme-tickets" style="cursor:pointer">
				<div class="cust-stat-icon"><i class="ti ti-ticket"></i></div>
				<div class="cust-stat-info">
					<div class="lbl">${isAllSelected ? "Tickets Per Year" : "Tickets"}</div>
					<div class="val">${tickets_count}</div>
					<div class="sub">Support issues</div>
				</div>
			</div>
		`;

		metricGrid.querySelector(".theme-opps")?.addEventListener("click", () => this.navigateToOverviewList("Opportunity"));
		metricGrid.querySelector(".theme-cycle")?.addEventListener("click", () => this.navigateToOverviewList("Call List"));
		metricGrid.querySelector(".theme-appointments")?.addEventListener("click", () => this.navigateToOverviewList("Appointment"));
		metricGrid.querySelector(".theme-tickets")?.addEventListener("click", () => this.navigateToOverviewList("Issue"));
	}

	_loadInsightsData(startDate, endDate) {
		const metricGrid = document.getElementById("cd-insights-metric-grid");
		if (!metricGrid) return;

		metricGrid.innerHTML = `<div class="cust-insights-loading" style="grid-column: span 4;"><i class="ti ti-loader-2 spin"></i> Loading\u2026</div>`;

		const selectEl = document.getElementById("cd-fy-select");
		const isAllSelected = !selectEl || selectEl.value === "all";

		frappe.call({
			method: "renewal_module.custom_module.page.customer_list.customer_list.get_customer_details",
			args: {
				name: this.active.name,
				start_date: startDate || "",
				end_date: endDate || ""
			},
			callback: (res) => {
				const customer_data = res && res.message ? res.message : null;
				if (!customer_data) {
					metricGrid.innerHTML = `<div class="cust-insights-empty"><i class="ti ti-alert-circle"></i><span>Failed to load data</span></div>`;
					return;
				}

				this.renderInsightsMetricGrid(customer_data, isAllSelected);
			},
			error: () => {
				metricGrid.innerHTML = `<div class="cust-insights-empty"><i class="ti ti-alert-circle"></i><span>Failed to load data</span></div>`;
			}
		});
	}
	getOverviewDates() {
		const sel = document.getElementById("cd-overview-fy-select");
		if (!sel) return { start: null, end: null };
		if (sel.value === "all") {
			return { start: null, end: null };
		} else if (sel.value === "custom") {
			const start = document.getElementById("cd-overview-fy-start")?.value;
			const end = document.getElementById("cd-overview-fy-end")?.value;
			return { start: start || null, end: end || null };
		} else {
			const opt = sel.options[sel.selectedIndex];
			return { start: opt.dataset.start || null, end: opt.dataset.end || null };
		}
	}

	navigateToOverviewList(doctypeName) {
		const customerId = this.active.name;
		const cfgMap = {
			"Opportunity": { doctype: "Opportunity", fieldname: "party_name", route: "opp-list-v3", isCustom: true, dateField: "creation" },
			"Call List": { doctype: "Call List", fieldname: "reference_to", route: "call-lists", isCustom: true, dateField: "creation" },
			"Appointment": { doctype: "Appointment", fieldname: "party", route: "appointments", isCustom: true, dateField: "scheduled_time" },
			"Issue": { doctype: "Issue", fieldname: "customer", route: "ticket-list", isCustom: true, dateField: "creation" }
		};

		const cfg = cfgMap[doctypeName];
		if (!cfg) return;

		const dates = this.getOverviewDates();
		let filters = [];

		if (doctypeName === "Call List") {
			filters.push(["Call List", "reference", "=", "Customer", false]);
			filters.push(["Call List", "reference_to", "=", customerId, false]);
		} else {
			filters.push([cfg.doctype, cfg.fieldname, "=", customerId, false]);
		}

		if (doctypeName === "Opportunity") {
			filters.push(["Opportunity", "status", "=", "Open", false]);
		}

		if (dates.start && dates.end) {
			filters.push([cfg.doctype, cfg.dateField, "between", [dates.start, dates.end], false]);
		}

		if (cfg.isCustom) {
			const encoded = encodeURIComponent(JSON.stringify(filters));
			window.location.assign(`/app/${cfg.route}?filters=${encoded}`);
		} else {
			const customerVal = encodeURIComponent(`["=","${customerId}"]`);
			let url = `/app/${cfg.route}?${cfg.fieldname}=${customerVal}`;
			if (dates.start && dates.end) {
				const dateVal = encodeURIComponent(`["between",["${dates.start}","${dates.end}"]]`);
				url += `&${cfg.dateField}=${dateVal}`;
			}
			window.location.assign(url);
		}
	}

	renderOverviewGrid() {
		const totalOut = Number(this.active.outstanding) || 0;
		const overdueAmt = Number(this.active.overdue) || 0;
		const upcomingAmt = this.active.upcoming_due != null ? Number(this.active.upcoming_due) : Math.max(0, totalOut - overdueAmt);
		const duePct = totalOut > 0 ? Math.min(100, Math.round((overdueAmt / totalOut) * 100)) : 0;
		const upPct = totalOut > 0 ? Math.max(0, 100 - duePct) : 100;

		if (overdueAmt > 0) {
			this.active.standing = 'due';
		} else if (totalOut > 0) {
			this.active.standing = 'warn';
		} else {
			this.active.standing = 'good';
		}

		let outBadgeClass = "clean";
		let outBadgeIcon = "ti ti-check";
		let outBadgeText = "Clear";
		if (overdueAmt > 0) {
			outBadgeClass = "overdue";
			outBadgeIcon = "ti ti-alert-triangle";
			outBadgeText = "Overdue";
		} else if (totalOut > 0) {
			outBadgeClass = "upcoming";
			outBadgeIcon = "ti ti-clock";
			outBadgeText = "In Terms";
		}

		const pill = document.getElementById("cd-pill");
		if (pill) {
			pill.className = `cust-pill ${this.active.standing}`;
			pill.innerHTML = `<i class="ti ti-circle-filled" style="font-size:9px"></i>${escapeHTML(STANDING[this.active.standing])}`;
		}

		const used = this.active.credit_limit ? Math.min(100, Math.round(totalOut / this.active.credit_limit * 100)) : 0;
		const avail = Math.max(0, this.active.credit_limit - totalOut);

		const selectEl = document.getElementById("cd-overview-fy-select");
		const isAllSelected = !selectEl || selectEl.value === "all";

		const gridEl = document.getElementById("cd-overview-grid");
		if (gridEl) {
			const totalBilled = Number(this.active.billed_ytd) || 0;
			const netBilled = this.active.billed_net != null ? Number(this.active.billed_net) : totalBilled;
			const taxBilled = this.active.billed_tax != null ? Number(this.active.billed_tax) : Math.max(0, totalBilled - netBilled);
			const netPct = totalBilled > 0 ? Math.min(100, Math.round((netBilled / totalBilled) * 100)) : 100;
			const taxPct = totalBilled > 0 ? Math.max(0, 100 - netPct) : 0;

			gridEl.innerHTML = `
				<div class="cust-stat-card theme-billed" title="Total Billed: ${INR(totalBilled)} | Net Billed: ${INR(netBilled)} | Tax: ${INR(taxBilled)}">
					<div class="cust-stat-icon"><i class="ti ti-receipt-2"></i></div>
					<div class="cust-stat-info">
						<div class="cust-stat-head-flex">
							<span class="lbl">${isAllSelected ? "Billed" : "Billed (YTD)"}</span>
							<span class="cust-card-pill-badge gross">Incl. Tax</span>
						</div>
						<div class="val">${this.ed(INR(this.active.billed_ytd), "billed_ytd")}</div>
						
						<!-- Net vs Tax Proportion Bar -->
						<div class="cust-billed-ratio-bar" title="Net: ${INR(netBilled)} (${netPct}%) | Tax: ${INR(taxBilled)} (${taxPct}%)">
							<div class="cust-billed-bar-fill net" style="width: ${netPct}%"></div>
							<div class="cust-billed-bar-fill tax" style="width: ${taxPct}%"></div>
						</div>

						<!-- Net & Tax Breakdown Amounts -->
						<div class="cust-billed-breakdown">
							<div class="cust-billed-chip net" title="Base revenue before GST/taxes: ${INR(netBilled)}">
								<span class="dot net"></span>
								<span class="lbl">Net</span>
								<span class="amt">${compactINR(netBilled)}</span>
							</div>
							<div class="cust-billed-chip tax" title="Statutory GST/Taxes: ${INR(taxBilled)}">
								<span class="dot tax"></span>
								<span class="lbl">Tax</span>
								<span class="amt">${compactINR(taxBilled)}</span>
							</div>
						</div>
					</div>
				</div>
				<div class="cust-stat-card theme-outstanding" title="Total Outstanding: ${INR(totalOut)} | Due: ${INR(overdueAmt)} | Upcoming: ${INR(upcomingAmt)}">
					<div class="cust-stat-icon"><i class="ti ti-wallet"></i></div>
					<div class="cust-stat-info">
						<div class="cust-stat-head-flex">
							<span class="lbl">Outstanding</span>
							<span class="cust-card-pill-badge ${outBadgeClass}"><i class="${outBadgeIcon}"></i> ${outBadgeText}</span>
						</div>
						<div class="val ${this.active.standing}">${this.ed(INR(this.active.outstanding), "outstanding")}</div>

						<!-- Overdue vs Upcoming Due Proportion Bar -->
						<div class="cust-billed-ratio-bar" title="Due: ${INR(overdueAmt)} (${duePct}%) | Upcoming: ${INR(upcomingAmt)} (${upPct}%)">
							<div class="cust-billed-bar-fill overdue" style="width: ${duePct}%"></div>
							<div class="cust-billed-bar-fill upcoming" style="width: ${upPct}%"></div>
						</div>

						<!-- Overdue & Upcoming Breakdown Amounts -->
						<div class="cust-billed-breakdown">
							<div class="cust-billed-chip overdue" title="Overdue balance past due date: ${INR(overdueAmt)}">
								<span class="dot overdue"></span>
								<span class="lbl">Due</span>
								<span class="amt">${compactINR(overdueAmt)}</span>
							</div>
							<div class="cust-billed-chip upcoming" title="Upcoming balance within payment terms: ${INR(upcomingAmt)}">
								<span class="dot upcoming"></span>
								<span class="lbl">Upcoming</span>
								<span class="amt">${compactINR(upcomingAmt)}</span>
							</div>
						</div>
					</div>
				</div>
				<div class="cust-stat-card theme-credit">
					<div class="cust-stat-icon"><i class="ti ti-credit-card"></i></div>
					<div class="cust-stat-info">
						<div class="lbl">Credit Limit</div>
						<div class="val">${this.ed(INR(this.active.credit_limit), "credit_limit")}</div>
						<div class="sub">Available: ${INR(avail)}</div>
					</div>
				</div>
				<div class="cust-stat-card theme-balance">
					<div class="cust-stat-icon"><i class="ti ti-scale"></i></div>
					<div class="cust-stat-info">
						<div class="lbl">Credit Balance</div>
						<div class="val">${INR(avail)}</div>
						<div class="sub">Remaining credit limit</div>
					</div>
				</div>
				<div class="cust-stat-card theme-credit-days">
					<div class="cust-stat-icon"><i class="ti ti-clock"></i></div>
					<div class="cust-stat-info">
						<div class="lbl">Credit Days</div>
						<div class="val">0</div>
						<div class="sub">Average credit days</div>
					</div>
				</div>
			`;
		}
	}

	setupOverviewFilters() {
		const sel = document.getElementById("cd-overview-fy-select");
		if (!sel) return;

		const fyOpts = this._last5FYOptions();
		const optionsHTML =
			`<option value="all">All</option>` +
			fyOpts.map((o, idx) =>
				`<option value="${escapeHTML(o.label)}" data-start="${escapeHTML(o.start)}" data-end="${escapeHTML(o.end)}"${idx === 0 ? " selected" : ""}>${escapeHTML(o.label)}</option>`
			).join("") +
			`<option value="custom">Custom range\u2026</option>`;

		sel.innerHTML = optionsHTML;

		const customBox = document.getElementById("cd-overview-fy-custom");
		const periodEl = document.getElementById("cd-overview-period");

		customBox.style.display = "none";
		periodEl.style.display = "";
		periodEl.innerHTML = `Period: <strong>${escapeHTML(fyOpts[0].start)}</strong> &rarr; <strong>${escapeHTML(fyOpts[0].end)}</strong>`;

		sel.onchange = () => {
			customBox.style.display = "none";
			periodEl.style.display = "";

			if (sel.value === "all") {
				periodEl.innerHTML = "Showing: <strong>All time</strong>";
				this._loadOverviewData(null, null);
			} else if (sel.value === "custom") {
				customBox.style.display = "flex";
				periodEl.style.display = "none";
			} else {
				const opt = sel.options[sel.selectedIndex];
				const start = opt.dataset.start;
				const end = opt.dataset.end;
				periodEl.innerHTML = `Period: <strong>${escapeHTML(start)}</strong> \u2192 <strong>${escapeHTML(end)}</strong>`;
				this._loadOverviewData(start, end);
			}
		};

		const applyBtn = document.getElementById("cd-overview-fy-apply");
		if (applyBtn) {
			applyBtn.onclick = () => {
				const start = document.getElementById("cd-overview-fy-start").value;
				const end = document.getElementById("cd-overview-fy-end").value;
				if (!start || !end) { frappe.msgprint("Please select both From and To dates."); return; }
				if (start > end) { frappe.msgprint("From date cannot be after To date."); return; }
				periodEl.style.display = "";
				periodEl.innerHTML = `Period: <strong>${escapeHTML(start)}</strong> \u2192 <strong>${escapeHTML(end)}</strong>`;
				this._loadOverviewData(start, end);
			};
		}

		// Render donut charts immediately from active customer data (0ms, 0 extra server calls)
		this.renderDonutCharts(this.active.brands || [], this.active.item_groups || [], false);
		// Trigger secondary charts
		this._loadMonthlyChart(fyOpts[0].start, fyOpts[0].end, false);
		this._loadPaymentMetrics(fyOpts[0].start, fyOpts[0].end);
		this._loadFiveYearBilling();
	}

	renderDonutCharts(brandsData, groupsData, isAllSelected = false) {
		const bElLive = document.getElementById("cd-brand-chart");
		const gElLive = document.getElementById("cd-group-chart");
		const bTot = document.getElementById("cd-brand-total");
		const gTot = document.getElementById("cd-group-total");

		if (bElLive && gElLive) {
			const brands = (brandsData || []).map(r => ({ label: r.label, value: Number(r.value) || 0 }));
			const groups = (groupsData || []).map(r => ({ label: r.label, value: Number(r.value) || 0 }));
			const brandTotal = brands.reduce((s, d) => s + d.value, 0);
			const groupTotal = groups.reduce((s, d) => s + d.value, 0);
			const emptyMsg = isAllSelected ? "No data found" : "No data for this period";

			const DONUT_BRAND_COLORS = ["#2f4de0", "#6366f1", "#06b6d4", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];
			const DONUT_GROUP_COLORS = ["#17a673", "#0891b2", "#4f46e5", "#d97706", "#db2777", "#f43f5e", "#84cc16", "#a855f7"];

			bElLive.innerHTML = brandTotal > 0
				? this.donutChart(brands, DONUT_BRAND_COLORS)
				: `<div class="cust-insights-empty"><i class="ti ti-chart-bar-off"></i><span>${emptyMsg}</span></div>`;
			gElLive.innerHTML = groupTotal > 0
				? this.donutChart(groups, DONUT_GROUP_COLORS)
				: `<div class="cust-insights-empty"><i class="ti ti-chart-bar-off"></i><span>${emptyMsg}</span></div>`;
			if (bTot) bTot.innerHTML = `Total amount: <strong>${escapeHTML(INR(brandTotal))}</strong>`;
			if (gTot) gTot.innerHTML = `Total amount: <strong>${escapeHTML(INR(groupTotal))}</strong>`;
		}
	}

	_loadOverviewData(startDate, endDate) {
		const gridEl = document.getElementById("cd-overview-grid");
		const bEl = document.getElementById("cd-brand-chart");
		const gEl = document.getElementById("cd-group-chart");
		if (!gridEl) return;

		const loadingHTML = `<div class="cust-insights-loading"><i class="ti ti-loader-2 spin"></i> Loading\u2026</div>`;
		gridEl.innerHTML = loadingHTML;
		if (bEl) bEl.innerHTML = loadingHTML;
		if (gEl) gEl.innerHTML = loadingHTML;

		const selectEl = document.getElementById("cd-overview-fy-select");
		const isAllSelected = !selectEl || selectEl.value === "all";

		frappe.call({
			method: "renewal_module.custom_module.page.customer_list.customer_list.get_customer_details",
			args: {
				name: this.active.name,
				start_date: startDate || "",
				end_date: endDate || ""
			},
			callback: (res) => {
				const customer_data = res && res.message ? res.message : null;
				if (!customer_data) {
					this.renderOverviewGrid();
					return;
				}

				this.active.outstanding = customer_data.outstanding || 0;
				this.active.overdue = customer_data.overdue || 0;
				this.active.upcoming_due = customer_data.upcoming_due || 0;
				this.active.open_opps = customer_data.open_opps || 0;
				this.active.billed_ytd = customer_data.billed_ytd || 0;
				this.active.billed_net = customer_data.billed_net != null ? customer_data.billed_net : 0;
				this.active.billed_tax = customer_data.billed_tax != null ? customer_data.billed_tax : 0;
				this.active.appointments_count = customer_data.appointments_count || 0;
				this.active.tickets_count = customer_data.issues_count || 0;
				this.active.demos_count = customer_data.demos_count || 0;
				this.active.call_list_count = customer_data.call_list_count || 0;
				this.active.brands = customer_data.brands || [];
				this.active.item_groups = customer_data.item_groups || [];

				this.renderOverviewGrid();
				this.renderDonutCharts(customer_data.brands, customer_data.item_groups, isAllSelected);

				// Render Monthly Billing Chart
				this._loadMonthlyChart(startDate, endDate, isAllSelected);
				// Render Payment Metrics Cards
				this._loadPaymentMetrics(startDate, endDate);
				// Render Five Year Billing Chart
				this._loadFiveYearBilling();
			},
			error: () => {
				this.renderOverviewGrid();
				const bElLive = document.getElementById("cd-brand-chart");
				const gElLive = document.getElementById("cd-group-chart");
				const errHTML = `<div class="cust-insights-empty"><i class="ti ti-alert-circle"></i><span>Failed to load data</span></div>`;
				if (bElLive) bElLive.innerHTML = errHTML;
				if (gElLive) gElLive.innerHTML = errHTML;
				const mEl = document.getElementById("cd-monthly-chart");
				if (mEl) mEl.innerHTML = errHTML;
				const fEl = document.getElementById("cd-five-year-billing-chart");
				if (fEl) fEl.innerHTML = errHTML;
			}
		});
	}

	_loadMonthlyChart(startDate, endDate, isAllSelected) {
		const mEl = document.getElementById("cd-monthly-chart");
		if (!mEl) return;
		mEl.innerHTML = `<div class="cust-insights-loading"><i class="ti ti-loader-2 spin"></i> Loading…</div>`;

		frappe.call({
			method: "renewal_module.custom_module.page.customer_list.customer_list.get_monthly_billing",
			args: {
				customer: this.active.name,
				start_date: startDate || "",
				end_date: endDate || ""
			},
			callback: (res) => {
				const mElNow = document.getElementById("cd-monthly-chart");
				if (!mElNow) return;
				const rows = (res && res.message) ? res.message : [];
				this.monthlyBillingData = rows;
				this.renderMonthlyBillingChart();
			},
			error: () => {
				const mElNow = document.getElementById("cd-monthly-chart");
				if (mElNow) mElNow.innerHTML = `<div class="cust-insights-empty"><i class="ti ti-alert-circle"></i><span>Failed to load monthly data</span></div>`;
			}
		});
	}

	renderMonthlyBillingChart() {
		const mElNow = document.getElementById("cd-monthly-chart");
		if (!mElNow) return;
		const rows = this.monthlyBillingData || [];
		const mode = this.monthlyBillingMode || "net";
		mElNow.innerHTML = this.monthlyBarChart(rows, mode);
		this.setupMonthlyBillingToggle();
	}

	setupMonthlyBillingToggle() {
		const toggleWrap = document.getElementById("cd-monthly-toggle-group");
		if (!toggleWrap) return;
		const mode = this.monthlyBillingMode || "net";
		toggleWrap.querySelectorAll(".cust-monthly-toggle-btn").forEach(btn => {
			btn.classList.toggle("active", btn.getAttribute("data-mode") === mode);
			btn.onclick = (e) => {
				e.preventDefault();
				const newMode = btn.getAttribute("data-mode");
				if (newMode && newMode !== this.monthlyBillingMode) {
					this.monthlyBillingMode = newMode;
					this.renderMonthlyBillingChart();
				}
			};
		});
	}

	_renderFiveYearView() {
		const fElNow = document.getElementById("cd-five-year-billing-chart");
		const statsElNow = document.getElementById("cd-five-year-stats");
		const rows = this.fiveYearBillingData || [];

		if (statsElNow) {
			if (!rows || !rows.length) {
				statsElNow.innerHTML = `<div class="cust-insights-empty"><i class="ti ti-alert-circle"></i><span>No summary stats</span></div>`;
				if (fElNow) {
					fElNow.innerHTML = `<div class="cust-insights-empty"><i class="ti ti-chart-line"></i><span>No billing data</span></div>`;
				}
				return;
			}

			const totalNet = rows.reduce((sum, r) => sum + (Number(r.net_amount != null ? r.net_amount : r.amount) || 0), 0);
			const totalTax = rows.reduce((sum, r) => sum + (Number(r.tax_amount) || 0), 0);
			const totalGross = rows.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
			const totalOutstanding = rows.reduce((sum, r) => sum + (Number(r.outstanding) || 0), 0);

			const netPct = totalGross > 0 ? Math.min(100, Math.round((totalNet / totalGross) * 100)) : 100;
			const taxPct = totalGross > 0 ? Math.max(0, 100 - netPct) : 0;
			const avgNet = Math.round(totalNet / (rows.length || 1));

			let peakGrossFY = "—";
			let peakGrossAmt = 0;

			rows.forEach(r => {
				const gross = Number(r.amount) || 0;
				if (gross > peakGrossAmt) {
					peakGrossAmt = gross;
					peakGrossFY = r.fy;
				}
			});

			statsElNow.innerHTML = `
				<div class="cust-five-year-stat-item cust-stat-unified-billed">
					<div class="cust-five-year-stat-head">
						<span class="cust-five-year-stat-label"><i class="ti ti-receipt-2"></i> Total Billed</span>
					</div>
					<div class="cust-stat-inner-grid">
						<div class="cust-inner-stat-card net" title="Base revenue before GST/taxes across 5 years">
							<span class="cust-inner-lbl"><i class="ti ti-file-invoice"></i> Net Billed</span>
							<span class="cust-inner-val">${escapeHTML(INR(totalNet))}</span>
						</div>
						<div class="cust-inner-stat-card tax" title="total amount collected across 5 years">
							<span class="cust-inner-lbl"><i class="ti ti-receipt-tax"></i> Total Billed</span>
							<span class="cust-inner-val">${escapeHTML(INR(totalGross))}</span>
						</div>
					</div>
				</div>

				<div class="cust-five-year-stat-item cust-stat-outstanding" title="Unpaid balance across 5 years">
					<div class="cust-five-year-stat-head">
						<span class="cust-five-year-stat-label"><i class="ti ti-wallet"></i> Total Outstanding</span>
						<span class="cust-fy-stat-badge outstanding">Unpaid</span>
					</div>
					<span class="cust-five-year-stat-value outstanding">${escapeHTML(INR(totalOutstanding))}</span>
					<span class="cust-five-year-stat-subtext">Uncollected balance across 5 years</span>
				</div>

				<div class="cust-five-year-mini-metrics">
					<div class="cust-mini-metric avg" title="Average annual net billed revenue (excl. tax) across 5 years">
						<div class="cust-mini-metric-head">
							<span class="lbl"><i class="ti ti-chart-arrows"></i> Avg Annual</span>
							<span class="cust-mini-badge avg">Net</span>
						</div>
						<span class="val">${escapeHTML(INR(avgNet))}</span>
						<span class="sub">Net run-rate (excl. tax)</span>
					</div>
					<div class="cust-mini-metric peak" title="Highest billing fiscal year: FY ${escapeHTML(peakGrossFY)}">
						<div class="cust-mini-metric-head">
							<span class="lbl"><i class="ti ti-crown"></i> Peak FY</span>
							<span class="cust-mini-badge peak">${escapeHTML(peakGrossFY !== '—' ? 'FY ' + peakGrossFY : '—')}</span>
						</div>
						<span class="val">${escapeHTML(INR(peakGrossAmt))}</span>
						<span class="sub">Highest billing year</span>
					</div>
				</div>
			`;
		}

		if (fElNow) {
			const measuredH = statsElNow ? (statsElNow.offsetHeight || statsElNow.getBoundingClientRect().height) : 0;
			const statsH = measuredH >= 120 ? Math.round(measuredH) : 226;
			const chartW = Math.round(fElNow.clientWidth || fElNow.offsetWidth) || 720;
			this._lastFiveYearStatsHeight = statsH;
			this._lastFiveYearChartWidth = chartW;
			fElNow.innerHTML = this.fiveYearLineChart(rows, "gross", statsH, chartW);
		}

		// Double-check after paint to ensure exact match if layout settles
		setTimeout(() => {
			this._syncFiveYearHeight();
		}, 80);

		this._attachFiveYearResizeObserver();
	}

	_syncFiveYearHeight() {
		const statsEl = document.getElementById("cd-five-year-stats");
		const chartEl = document.getElementById("cd-five-year-billing-chart");
		if (!statsEl || !chartEl) return;

		const measuredH = statsEl.offsetHeight || statsEl.getBoundingClientRect().height || 0;
		const statsH = measuredH >= 120 ? Math.round(measuredH) : 226;
		const chartW = Math.round(chartEl.clientWidth || chartEl.offsetWidth) || 720;
		const rows = this.fiveYearBillingData || [];
		if (!rows.length) return;

		const diffH = Math.abs(statsH - (this._lastFiveYearStatsHeight || 0));
		const diffW = Math.abs(chartW - (this._lastFiveYearChartWidth || 0));
		if (diffH > 2 || diffW > 30) {
			this._lastFiveYearStatsHeight = statsH;
			this._lastFiveYearChartWidth = chartW;
			chartEl.innerHTML = this.fiveYearLineChart(rows, "gross", statsH, chartW);
		}
	}

	_attachFiveYearResizeObserver() {
		if (this._fiveYearResizeObserver) {
			try { this._fiveYearResizeObserver.disconnect(); } catch (e) {}
			this._fiveYearResizeObserver = null;
		}

		const statsEl = document.getElementById("cd-five-year-stats");
		if (!statsEl || typeof ResizeObserver === "undefined") return;

		let rafId = null;
		this._fiveYearResizeObserver = new ResizeObserver(() => {
			if (rafId) cancelAnimationFrame(rafId);
			rafId = requestAnimationFrame(() => {
				this._syncFiveYearHeight();
			});
		});

		this._fiveYearResizeObserver.observe(statsEl);

		if (!this._fiveYearWindowResizeBound) {
			this._fiveYearWindowResizeBound = true;
			window.addEventListener("resize", () => {
				if (rafId) cancelAnimationFrame(rafId);
				rafId = requestAnimationFrame(() => {
					this._syncFiveYearHeight();
				});
			});
		}
	}

	_loadFiveYearBilling() {
		const fEl = document.getElementById("cd-five-year-billing-chart");
		const statsEl = document.getElementById("cd-five-year-stats");
		if (!fEl) return;

		const loadingHTML = `<div class="cust-insights-loading"><i class="ti ti-loader-2 spin"></i> Loading…</div>`;
		fEl.innerHTML = loadingHTML;
		if (statsEl) statsEl.innerHTML = loadingHTML;

		frappe.call({
			method: "renewal_module.custom_module.page.customer_list.customer_list.get_five_year_billing",
			args: {
				customer: this.active.name
			},
			callback: (res) => {
				const rows = (res && res.message) ? res.message : [];
				this.fiveYearBillingData = rows;
				this._renderFiveYearView();
			},
			error: () => {
				const fElNow = document.getElementById("cd-five-year-billing-chart");
				const statsElNow = document.getElementById("cd-five-year-stats");
				const errHTML = `<div class="cust-insights-empty"><i class="ti ti-alert-circle"></i><span>Failed to load data</span></div>`;
				if (fElNow) fElNow.innerHTML = errHTML;
				if (statsElNow) statsElNow.innerHTML = errHTML;
			}
		});
	}

	_loadPaymentMetrics(startDate, endDate) {
		const pGrid = document.getElementById("cd-payment-metrics-grid");
		if (!pGrid) return;

		pGrid.innerHTML = `<div class="cust-insights-loading" style="grid-column: span 4;"><i class="ti ti-loader-2 spin"></i> Loading…</div>`;

		frappe.call({
			method: "renewal_module.custom_module.page.customer_list.customer_list.get_customer_payment_metrics",
			args: {
				customer: this.active.name,
				start_date: startDate || "",
				end_date: endDate || ""
			},
			callback: (res) => {
				const data = res && res.message ? res.message : null;
				const pGridNow = document.getElementById("cd-payment-metrics-grid");
				if (!pGridNow) return;

				if (!data) {
					pGridNow.innerHTML = `<div class="cust-insights-empty" style="grid-column: span 4;"><i class="ti ti-alert-circle"></i><span>Failed to load payment metrics</span></div>`;
					return;
				}

				const formatDaysToYMD = (totalDays) => {
					if (totalDays === null || totalDays === undefined || isNaN(totalDays)) {
						return `<span class="cust-stat-na">—</span>`;
					}
					totalDays = Math.round(totalDays);
					if (totalDays === 0) {
						return "0 days";
					}
					const years = Math.floor(totalDays / 365);
					const remainingDaysAfterYears = totalDays % 365;
					const months = Math.floor(remainingDaysAfterYears / 30);
					const days = remainingDaysAfterYears % 30;

					let parts = [];
					if (years > 0) {
						parts.push(`${years} yr${years > 1 ? 's' : ''}`);
					}
					if (months > 0) {
						parts.push(`${months} m`);
					}
					if (days > 0 || parts.length === 0) {
						parts.push(`${days} d`);
					}
					return parts.join(' ');
				};

				const revCycle = formatDaysToYMD(data.avg_revenue_cycle_days);
				const fyLabel = data.fiscal_year_label || "Fiscal Year";
				const lastPayAmt = data.last_payment_amount ? INR(data.last_payment_amount) : `<span class="cust-stat-na">—</span>`;

				let lastPayDate = "No payments";
				if (data.last_payment_date) {
					let formattedDate = data.last_payment_date;
					const datePart = formattedDate.split(' ')[0];
					const parts = datePart.split('-');
					if (parts.length === 3 && parts[0].length === 4) {
						formattedDate = `${parts[2]}-${parts[1]}-${parts[0]}`;
					}
					lastPayDate = `On ${formattedDate}`;
				}

				const payCycle = data.avg_payment_cycle_days !== null ? `${data.avg_payment_cycle_days} days` : `<span class="cust-stat-na">—</span>`;
				const pendingInvoices = data.pending_invoice_count !== null ? `${data.pending_invoice_count}` : "0";


				pGridNow.innerHTML = `
					<div class="cust-stat-card theme-cycle-days">
						<div class="cust-stat-icon"><i class="ti ti-refresh"></i></div>
						<div class="cust-stat-info">
							<div class="lbl">Avg Revenue Cycle</div>
							<div class="val">${revCycle}</div>
							<div class="sub">Present Fiscal View (${fyLabel})</div>
						</div>
					</div>
					<div class="cust-stat-card theme-last-payment">
						<div class="cust-stat-icon"><i class="ti ti-currency-rupee"></i></div>
						<div class="cust-stat-info">
							<div class="lbl">Last Payment</div>
							<div class="val">${lastPayAmt}</div>
							<div class="sub">${lastPayDate}</div>
						</div>
					</div>
					<div class="cust-stat-card theme-pay-cycle">
						<div class="cust-stat-icon"><i class="ti ti-clock-history"></i></div>
						<div class="cust-stat-info">
							<div class="lbl">Avg Payment Cycle</div>
							<div class="val">${payCycle}</div>
							<div class="sub">From post date to paid</div>
						</div>
					</div>
					<div class="cust-stat-card theme-overdue">
						<div class="cust-stat-icon"><i class="ti ti-alert-triangle"></i></div>
						<div class="cust-stat-info">
							<div class="lbl">Pending Invoices</div>
							<div class="val">${pendingInvoices}</div>
							<div class="sub">Overdue invoices count</div>
						</div>
					</div>
				`;
			},
			error: () => {
				const pGridNow = document.getElementById("cd-payment-metrics-grid");
				if (pGridNow) {
					pGridNow.innerHTML = `<div class="cust-insights-empty" style="grid-column: span 4;"><i class="ti ti-alert-circle"></i><span>Failed to load payment metrics</span></div>`;
				}
			}
		});
	}


	renSt(d) {
		return d < 0 ? ["expired", "Expired"] : d <= 30 ? ["soon", "Expiring soon"] : ["active", "Active"];
	}

	renderRenewals() {
		const fmtDate = s => {
			if (!s) return "—";
			const d = new Date(s);
			return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
		};
		const daysLeft = endStr => {
			if (!endStr) return null;
			return Math.ceil((new Date(endStr) - Date.now()) / 864e5);
		};
		const statusBadge = endStr => {
			const d = daysLeft(endStr);
			if (d === null) return ["", "—"];
			if (d < 0) return ["expired", `${Math.abs(d)}d overdue`];
			if (d <= 30) return ["soon", `${d}d left`];
			return ["active", `${d}d left`];
		};

		// Pull server data first; fallback to enriched mock renewals
		const activeList = (this.active.active_renewals && this.active.active_renewals.length)
			? this.active.active_renewals
			: (this.active.renewals || []).map(r => ({
				item: r.item,
				quantity: null,
				start_date: null,
				end_date: r.expiry ? r.expiry.toISOString().slice(0, 10) : null,
				renewal_id: null
			}));

		const newList = (this.active.new_renewals && this.active.new_renewals.length)
			? this.active.new_renewals
			: [];

		const renderCard = (r) => {
			const [st, badge] = statusBadge(r.end_date);
			const linkBtn = r.renewal_id
				? `<a href="/app/renewal-list/${escapeHTML(r.renewal_id)}" target="_blank" class="cust-ren-link" title="Open Renewal List"><i class="ti ti-external-link"></i></a>`
				: "";
			return `
			<div class="cust-ren-card ${escapeHTML(st)}">
				<div class="cust-ren-card-icon">
					<i class="ti ti-refresh"></i>
				</div>
				<div class="cust-ren-card-body">
					<div class="cust-ren-card-title">${escapeHTML(r.item || "—")}</div>
					<div class="cust-ren-card-meta">
						<span><i class="ti ti-calendar"></i> ${escapeHTML(fmtDate(r.start_date))} → ${escapeHTML(fmtDate(r.end_date))}</span>
						${r.quantity != null ? `<span><i class="ti ti-package"></i> Qty: ${escapeHTML(String(r.quantity))}</span>` : ""}
					</div>
				</div>
				<div class="cust-ren-card-right">
					<span class="cust-ren-badge ${escapeHTML(st)}">${escapeHTML(badge)}</span>
					${linkBtn}
				</div>
			</div>`;
		};

		const emptyState = msg => `
			<div class="cust-ren-empty">
				<i class="ti ti-calendar-off"></i>
				<span>${escapeHTML(msg)}</span>
			</div>`;

		const activeHTML = activeList.length
			? activeList.map(renderCard).join("")
			: emptyState("No active renewals");

		const newHTML = newList.length
			? newList.map(renderCard).join("")
			: emptyState("No new opportunities");

		document.getElementById("cd-renewals").innerHTML = `
		<div class="cust-block">
			<div class="cust-block-head">
				<h3><i class="ti ti-refresh"></i>Renewals</h3>
			</div>
			<div class="cust-ren-tabs">
				<button class="cust-ren-tab is-on" data-ren-tab="active">
					Active
					<span class="cust-ren-tab-count">${activeList.length}</span>
				</button>
				<button class="cust-ren-tab" data-ren-tab="new">
					New Opp
					<span class="cust-ren-tab-count">${newList.length}</span>
				</button>
			</div>
			<div class="cust-ren-pane is-on" data-ren-pane="active">
				${activeHTML}
			</div>
			<div class="cust-ren-pane" data-ren-pane="new">
				${newHTML}
			</div>
		</div>`;

		// Wire up sub-tab switching
		document.querySelectorAll(".cust-ren-tab").forEach(btn => {
			btn.addEventListener("click", () => {
				document.querySelectorAll(".cust-ren-tab").forEach(b => b.classList.remove("is-on"));
				document.querySelectorAll(".cust-ren-pane").forEach(p => p.classList.remove("is-on"));
				btn.classList.add("is-on");
				const pane = document.querySelector(`.cust-ren-pane[data-ren-pane="${btn.dataset.renTab}"]`);
				if (pane) pane.classList.add("is-on");
			});
		});
	}

	renderLogs() {
		const logsDiv = document.getElementById("cd-logs");
		if (!logsDiv) return;

		// Clear previous contents securely
		logsDiv.replaceChildren();

		// Create block wrapper
		const blockDiv = document.createElement("div");
		blockDiv.className = "cust-block";

		// Create block head
		const blockHead = document.createElement("div");
		blockHead.className = "cust-block-head";

		const heading = document.createElement("h3");
		const headIcon = document.createElement("i");
		headIcon.className = "ti ti-history";
		heading.appendChild(headIcon);
		heading.appendChild(document.createTextNode("Activity log"));
		blockHead.appendChild(heading);
		blockDiv.appendChild(blockHead);

		// Loading state container
		const statusContainer = document.createElement("div");
		statusContainer.className = "text-center py-4 text-muted";
		const spinnerIcon = document.createElement("i");
		spinnerIcon.className = "fa fa-spinner fa-spin me-2";
		statusContainer.appendChild(spinnerIcon);
		statusContainer.appendChild(document.createTextNode("Loading activities..."));
		blockDiv.appendChild(statusContainer);
		logsDiv.appendChild(blockDiv);

		const getPriorityColor = (priority) => {
			const priorityColors = {
				'High': '#dc3545',
				'Medium': '#ffc107',
				'Low': '#28a745'
			};
			return priorityColors[priority] || '#6c757d';
		};

		const getStatusColor = (status) => {
			if (!status) return '#6c757d';
			const statusColors = {
				'Open': '#007bff',
				'Replied': '#17a2b8',
				'Closed': '#28a745',
				'Draft': '#6c757d',
				'Submitted': '#007bff',
				'Cancelled': '#dc3545',
				'Active': '#28a745',
				'Inactive': '#6c757d',
				'To Deliver and Bill': '#ffc107',
				'To Bill': '#fd7e14',
				'To Deliver': '#20c997',
				'Completed': '#28a745',
				'Unpaid': '#dc3545',
				'Paid': '#28a745',
				'Overdue': '#dc3545',
				'Partially Paid': '#ffc107'
			};
			return statusColors[status] || '#6c757d';
		};

		frappe.call({
			method: "renewal_module.custom_module.page.customer_list.customer_list.get_recent_activities",
			args: { customer_id: this.active.name },
			callback: (r) => {
				statusContainer.remove();

				if (!r.message || r.message.length === 0) {
					const noDataContainer = document.createElement("div");
					noDataContainer.className = "text-center py-4 text-muted";
					const inboxIcon = document.createElement("i");
					inboxIcon.className = "fa fa-inbox me-2";
					noDataContainer.appendChild(inboxIcon);
					noDataContainer.appendChild(document.createTextNode("No recent activities found"));
					blockDiv.appendChild(noDataContainer);
					return;
				}

				const logsContainer = document.createElement("div");
				logsContainer.className = "cust-logs-container";
				logsContainer.style.maxHeight = "400px";
				logsContainer.style.overflowY = "auto";
				logsContainer.style.paddingRight = "5px";

				r.message.forEach(activity => {
					const details = activity.details;
					const doctype = activity.doctype;

					let dateField = activity.creation;
					if (doctype === "Opportunity") {
						dateField = details.creation;
					} else if (doctype === "Quotation" || doctype === "Customer Order Form" || doctype === "Sales Order") {
						dateField = details.delivery_date || activity.creation;
					} else if (doctype === "Sales Invoice" || doctype === "Payment Entry") {
						dateField = details.posting_date || activity.creation;
					} else if (doctype === "Issue" || doctype === "Call List") {
						dateField = details.creation;
					} else if (doctype === "Renewal List") {
						dateField = activity.creation;
					}

					const modifiedDate = typeof moment !== "undefined" ? moment(dateField).fromNow() : dateField;
					let extraInfoText = '';
					let isExtraInfoStyled = false;
					let extraInfoColor = '';

					if (doctype === "Opportunity") {
						if (details.total) {
							extraInfoText = INR(details.total);
						}
					} else if (doctype === "Quotation" || doctype === "Customer Order Form" || doctype === "Sales Order" || doctype === "Sales Invoice") {
						if (details.grand_total) {
							extraInfoText = INR(details.grand_total);
						} else if (details.total) {
							extraInfoText = INR(details.total);
						}
					} else if (doctype === "Renewal List") {
						if (details.total_amount) {
							extraInfoText = INR(details.total_amount);
						}
					} else if (doctype === "Payment Entry") {
						if (details.total_allocated_amount) {
							extraInfoText = INR(details.total_allocated_amount);
						} else if (details.paid_amount) {
							extraInfoText = INR(details.paid_amount);
						}
					} else if (doctype === "Issue") {
						isExtraInfoStyled = true;
						extraInfoColor = getPriorityColor(details.priority);
						extraInfoText = details.priority + (details.subject ? ` - ${details.subject}` : '');
					} else if (doctype === "Call List") {
						extraInfoText = details.subject || '';
						if (details.start_date) {
							const formattedDate = typeof moment !== "undefined" ? moment(details.start_date).format('DD MMM YYYY') : details.start_date;
							extraInfoText += ` (Date: ${formattedDate})`;
						}
					}

					let doctypeUrl = doctype.toLowerCase().replace(/ /g, '-');
					if (doctype === "Opportunity") {
						doctypeUrl = "opp-list-v3";
					} else if (doctype === "Quotation") {
						doctypeUrl = "quote-list-v3";
					} else if (doctype === "Call List") {
						doctypeUrl = "cal-lists";
					} else if (doctype === "Issue") {
						doctypeUrl = "ticket-list";
					} else if (doctype === "Customer Order Form") {
						doctypeUrl = "cof-list-v3";
					} else if (doctype === "Renewal List") {
						doctypeUrl = "renewals";
					}

					const logRow = document.createElement("div");
					logRow.className = "cust-log";

					// Icon container
					const iconDiv = document.createElement("div");
					iconDiv.className = "cust-log-ico";
					iconDiv.style.backgroundColor = `${activity.color}20`;
					iconDiv.style.color = activity.color;
					iconDiv.style.borderColor = `${activity.color}40`;

					const iconEl = document.createElement("i");
					iconEl.className = `fa ${activity.icon}`;
					iconDiv.appendChild(iconEl);
					logRow.appendChild(iconDiv);

					// Body container
					const logBody = document.createElement("div");
					logBody.className = "cust-log-body";

					// Title container
					const logTitle = document.createElement("div");
					logTitle.className = "cust-log-title";

					const titleLink = document.createElement("a");
					titleLink.setAttribute("href", `/app/${doctypeUrl}/${activity.name}`);
					titleLink.setAttribute("target", "_blank");
					titleLink.style.color = "inherit";
					titleLink.style.fontWeight = "600";
					titleLink.textContent = `${doctype} - ${activity.name}`;
					logTitle.appendChild(titleLink);

					if (activity.status) {
						const statusSpan = document.createElement("span");
						statusSpan.className = "activity-status badge ml-2";
						const sColor = getStatusColor(activity.status);
						statusSpan.style.backgroundColor = `${sColor}20`;
						statusSpan.style.color = sColor;
						statusSpan.style.borderColor = `${sColor}40`;
						statusSpan.style.border = `1px solid ${sColor}40`;
						statusSpan.style.fontSize = "10px";
						statusSpan.style.padding = "2px 6px";
						statusSpan.textContent = activity.status;
						logTitle.appendChild(statusSpan);
					}

					logBody.appendChild(logTitle);

					// Meta container
					const logMeta = document.createElement("div");
					logMeta.className = "cust-log-meta";

					const timeSpan = document.createElement("span");
					const clockIcon = document.createElement("i");
					clockIcon.className = "fa fa-clock-o me-1";
					timeSpan.appendChild(clockIcon);
					timeSpan.appendChild(document.createTextNode(modifiedDate));
					logMeta.appendChild(timeSpan);

					if (extraInfoText) {
						const extraSpan = document.createElement("span");
						extraSpan.style.marginLeft = "8px";
						if (isExtraInfoStyled) {
							extraSpan.style.color = extraInfoColor;
							extraSpan.style.fontWeight = "600";
						} else {
							extraSpan.className = "text-muted";
						}
						extraSpan.textContent = extraInfoText;
						logMeta.appendChild(extraSpan);
					}

					logBody.appendChild(logMeta);
					logRow.appendChild(logBody);
					logsContainer.appendChild(logRow);
				});

				blockDiv.appendChild(logsContainer);
			},
			error: (err) => {
				statusContainer.remove();
				console.error("Error loading activities:", err);
			}
		});
	}

	fetchCustDetailActivities(customerId) {
		const me = this;
		return new Promise((resolve) => {
			Promise.all([
				// CRM Note
				new Promise(res => {
					if (!customerId) { res([]); return; }
					frappe.call({
						method: "renewal_module.custom_module.page.customer_list.customer_list.get_crm_notes",
						args: { parent: customerId },
						callback: r => {
							const docs = r.message || [];
							res(docs.map(c => {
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
									type: "Note", tab: "notes",
									owner: c.added_by || "",
									created: when,
									status: "completed", meta: ""
								};
							}));
						},
						error: () => res([]),
					});
				}),

				// Call List
				new Promise(res => frappe.call({
					method: "frappe.client.get_list",
					args: {
						doctype: "Call List",
						fields: ["name", "owner", "creation", "subject", "status", "start_date", "start_timing"],
						filters: [
							["Call List", "reference", "=", "Customer"],
							["Call List", "reference_to", "=", customerId],
						],
						limit_page_length: 50,
						order_by: "creation desc",
					},
					callback: r => {
						const docs = r.message || [];
						res(docs.map(c => ({
							id: c.name,
							title: c.subject || c.name,
							type: "Call", tab: "calls",
							owner: c.owner || "",
							created: me.formatActivityTime(c.creation),
							status: (c.status === "Scheduled" ? "scheduled" : "completed"),
							meta: c.start_date
								? `${c.start_date}${c.start_timing ? " " + c.start_timing : ""}`
								: ""
						})));
					},
					error: () => res([])
				})),

				// Appointment
				new Promise(res => frappe.call({
					method: "frappe.client.get_list",
					args: {
						doctype: "Appointment",
						fields: ["name", "owner", "creation", "subject", "status", "scheduled_time"],
						filters: [
							["Appointment", "reference", "=", "Customer"],
							["Appointment", "reference_to", "=", customerId],
						],
						limit_page_length: 50,
						order_by: "creation desc",
					},
					callback: r => {
						const docs = r.message || [];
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
					},
					error: () => res([])
				})),

				// Task
				new Promise(res => {
					const today = frappe.datetime.get_today();
					frappe.call({
						method: "frappe.client.get_list",
						args: {
							doctype: "Task",
							fields: ["name", "owner", "creation", "subject", "status", "exp_end_date", "priority"],
							filters: [
								["Task", "reference", "=", "Customer"],
								["Task", "reference_to", "=", customerId],
							],
							limit_page_length: 50,
							order_by: "creation desc",
						},
						callback: r => {
							const docs = r.message || [];
							res(docs.map(c => {
								const endDay = c.exp_end_date ? String(c.exp_end_date).slice(0, 10) : "";
								return {
									id: c.name,
									title: c.subject || c.name,
									type: "Task", tab: "tasks",
									owner: c.owner || "",
									created: me.formatActivityTime(c.creation),
									status: (endDay && endDay >= today) ? "scheduled" : "completed",
									meta: [c.priority, c.exp_end_date ? me.formatDate(c.exp_end_date) : ""].filter(Boolean).join(" · "),
								};
							}));
						},
						error: () => res([])
					});
				}),

				// Comment
				new Promise(res => frappe.call({
					method: "frappe.client.get_list",
					args: {
						doctype: "Comment",
						fields: ["name", "content", "comment_type", "owner", "creation"],
						filters: [
							["Comment", "reference_doctype", "=", "Customer"],
							["Comment", "reference_name", "=", customerId],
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
						status: "completed", meta: ""
					}))),
					error: () => res([])
				})),

				// Email
				new Promise(res => frappe.call({
					method: "renewal_module.custom_module.page.customer_list.customer_list.get_customer_emails",
					args: {
						customer: customerId
					},
					callback: r => res((r.message || []).map(c => ({
						id: c.name,
						subject: c.subject || "No Subject",
						content: c.content || "",
						type: "Email", tab: "emails",
						owner: c.sender || "",
						created: me.formatEmailTime(c.creation),
						status: "completed", meta: c.recipients || ""
					}))),
					error: () => res([])
				})),
			]).then(([notes, calls, appointments, tasks, comments, emails]) => {
				me.custDetailActivities = [...notes, ...calls, ...appointments, ...tasks, ...comments, ...emails];
				resolve(me.custDetailActivities);
			});
		});
	}

	fetchCustDetailAttachments(customerId) {
		const me = this;
		return new Promise((resolve) => {
			frappe.call({
				method: "frappe.client.get_list",
				args: {
					doctype: "File",
					fields: ["name", "file_name", "file_url", "file_size", "creation", "owner"],
					filters: {
						attached_to_doctype: "Customer",
						attached_to_name: customerId,
					},
					limit_page_length: 100,
					order_by: "creation desc",
				},
				callback: (r) => {
					const files = ((r && r.message) || []).map(f => ({
						id: f.name,
						name: f.file_name || f.name,
						url: f.file_url || "",
						size: f.file_size || 0,
						owner: f.owner || "",
						created: me.formatActivityTime(f.creation),
						description: "",
					}));
					me.custDetailAttachments = files;
					resolve(files);
				},
				error: () => {
					me.custDetailAttachments = [];
					resolve([]);
				}
			});
		});
	}

	renderCustActivitySection() {
		const logsDiv = document.getElementById("cd-activity");
		if (!logsDiv) return;

		logsDiv.innerHTML = `
		<div class="card">
			<!-- Row 1: "Activity" label + tabs side by side -->
			<div style="display:flex;align-items:center;gap:0;
				border-bottom:2px solid rgba(0,0,0,0.07);
				padding:0 16px;">

				<div class="act-tab active" data-tab="activity"
					style="font-size:14px;font-weight:700;padding:12px 16px 12px 0;white-space:nowrap;flex-shrink:0;cursor:pointer;border-right:1px solid rgba(0,0,0,0.08);margin-right:4px;margin-bottom:-2px;transition:all .15s;">
					Activity
				</div>

				<!-- Tabs -->
				<div id="cdActTabs"
					style="display:flex;gap:0;overflow-x:auto;scrollbar-width:none;flex:1;">
					<div class="act-tab" data-tab="notes"
						style="padding:12px 14px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;transition:all .15s;flex-shrink:0;">Notes</div>
					<div class="act-tab" data-tab="calls"
						style="padding:12px 14px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;transition:all .15s;flex-shrink:0;">Calls</div>
					<div class="act-tab" data-tab="appointments"
						style="padding:12px 14px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;transition:all .15s;flex-shrink:0;">Appointments</div>
					<div class="act-tab" data-tab="comments"
						style="padding:12px 14px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;transition:all .15s;flex-shrink:0;">Comments</div>
					<div class="act-tab" data-tab="tasks"
						style="padding:12px 14px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;transition:all .15s;flex-shrink:0;">Tasks</div>
					<div class="act-tab" data-tab="attachments"
						style="padding:12px 14px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;transition:all .15s;flex-shrink:0;">Attachments</div>
					<div class="act-tab" data-tab="emails"
						style="padding:12px 14px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;transition:all .15s;flex-shrink:0;">Emails</div>
				</div>
			</div>

			<!-- Row 2: Filter pills — hidden on attachments tab -->
			<div id="cdActFilter"
				style="display:flex;gap:6px;padding:8px 16px;
					border-bottom:1px solid rgba(0,0,0,0.05);">
				<div class="act-filter active" data-filter="scheduled"
					style="padding:3px 12px;font-size:11px;font-weight:600;border-radius:20px;
						background:#f1f5f9;color:#6b7280;cursor:pointer;
						border:1px solid rgba(59,126,248,0.2);">Scheduled</div>
				<div class="act-filter" data-filter="completed"
					style="padding:3px 12px;font-size:11px;font-weight:600;border-radius:20px;
						background:#f1f5f9;color:#6b7280;cursor:pointer;
						border:1px solid rgba(0,0,0,0.08);">Completed</div>
				<div class="act-filter" data-filter="all"
					style="padding:3px 12px;font-size:11px;font-weight:600;border-radius:20px;
						background:#f1f5f9;color:#6b7280;cursor:pointer;
						border:1px solid rgba(0,0,0,0.08);">All</div>		
			</div>

			<!-- Activity list -->
			<div id="cdActivityList">
				<div style="padding:20px;text-align:center;color:#9ca3af;font-size:12px;">
					Loading activities...
				</div>
			</div>

			<!-- Attachments panel -->
			<div id="cdAttachmentsPanel" class="attachments-panel hidden">
				<!-- Description + Upload -->
				<div style="padding:12px 16px;border-bottom:1px solid rgba(0,0,0,0.06);">
					<div class="act-field" style="margin-bottom:10px;">
						<label class="act-field-label">Description (what is this attachment?)</label>
						<input id="cdAttDescription" type="text" class="act-input"
							placeholder="e.g. Purchase Order, Product Brochure, Contract">
					</div>
					<div id="cdAttUploadZone"
						style="border:2px dashed rgba(0,0,0,0.12);border-radius:10px;
							padding:20px;text-align:center;cursor:pointer;
							transition:all .15s;background:#fafafa;">
						<i class="ti ti-cloud-upload"
							style="font-size:26px;color:#9ca3af;display:block;margin-bottom:5px;"></i>
						<div style="font-size:13px;font-weight:600;color:#374151;">Click to upload</div>
						<div style="font-size:11px;color:#9ca3af;margin-top:2px;">PDF, DOCX, XLSX, PNG, JPG</div>
					</div>
				</div>

				<!-- File list -->
				<div id="cdAttFileList"
					style="padding:8px 16px 12px;display:flex;flex-direction:column;gap:6px;">
				</div>
			</div>

			<div id="cdActBottom" class="act-bottom" style="margin-top: 10px; display: flex; padding: 0 16px 10px;"></div>

			<!-- Notes input -->
			<div id="cdInputNotes" class="act-input-area hidden">
				<textarea id="cdNoteText" class="act-textarea" placeholder="Write a note…"></textarea>
				<div class="act-input-actions">
					<button class="btn btn-primary" type="button" data-action="save-note">
						<i class="ti ti-check"></i> Save Note
					</button>
					<button class="btn" type="button" data-close-tab="notes">Cancel</button>
				</div>
			</div>

			<!-- Calls input -->
			<div id="cdInputCalls" class="act-input-area hidden">
				<div style="padding:14px 16px;border-bottom:1px solid rgba(0,0,0,0.06);">
					<!-- Subject: full width -->
					<div class="act-field" style="margin-bottom:12px;">
						<label class="act-field-label">Subject</label>
						<input id="cdCallSubject" type="text" class="act-input"
							placeholder="e.g. Follow-up call regarding renewal">
					</div>

					<!-- Date/Time row -->
					<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">
						<div class="act-field">
							<label class="act-field-label">Start Date</label>
							<input id="cdCallStartDate" type="date" class="act-input">
						</div>
						<div class="act-field">
							<label class="act-field-label">Start Time</label>
							<input id="cdCallStartTime" type="time" class="act-input">
						</div>
						<div class="act-field">
							<label class="act-field-label">End Date</label>
							<input id="cdCallEndDate" type="date" class="act-input">
						</div>
						<div class="act-field">
							<label class="act-field-label">End Time</label>
							<input id="cdCallEndTime" type="time" class="act-input">
						</div>
					</div>
					<div class="act-field" style="margin-top:10px;">
						<label class="act-field-label">Status</label>
						<select class="act-input" id="cdCallStatus">
							<option value="Scheduled">Scheduled</option>
							<option value="Held">Held</option>
							<option value="Not Responding">Not Responding</option>
							<option value="Cancelled">Cancelled</option>
						</select>
					</div>
					<div class="act-field" style="margin-top:10px;">
						<label class="act-field-label">Description</label>
						<textarea class="act-textarea" id="cdCallDescription" rows="3" placeholder="Call notes / summary…" style="resize:vertical;"></textarea>
					</div>

					<!-- Auto-filled info (read-only display) -->
					<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:4px;margin-top:10px;">
						<div class="act-field">
							<label class="act-field-label">Related To (Customer)</label>
							<input id="cdCallRelatedTo" type="text" class="act-input"
								readonly
								style="background:#f8fafc;color:#6b7280;cursor:default;">
						</div>
						<div class="act-field">
							<label class="act-field-label">Sales Team</label>
							<input id="cdCallSalesTeam" type="text" class="act-input"
								readonly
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
			<div id="cdInputAppointments" class="act-input-area hidden">
				<div style="padding:14px 16px;border-bottom:1px solid rgba(0,0,0,0.06);">
					<!-- Subject: full width -->
					<div class="act-field" style="margin-bottom:12px;">
						<label class="act-field-label">Subject <span style="color:#dc2626;">*</span></label>
						<input id="cdApptSubject" type="text" class="act-input"
							placeholder="e.g. Product demo, Renewal discussion">
					</div>

					<!-- Scheduled Time: full width -->
					<div class="act-field" style="margin-bottom:12px;">
						<label class="act-field-label">Scheduled Time <span style="color:#dc2626;">*</span></label>
						<input id="cdApptScheduledTime" type="datetime-local" class="act-input">
					</div>

					<!-- Auto-filled customer info (readonly) -->
					<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
						<div class="act-field">
							<label class="act-field-label">Customer</label>
							<input id="cdApptCustomerName" type="text" class="act-input"
								readonly style="background:#f8fafc;color:#6b7280;cursor:default;">
						</div>
						<div class="act-field">
							<label class="act-field-label">Phone</label>
							<input id="cdApptCustomerPhone" type="text" class="act-input"
								placeholder="Phone number">
						</div>
						<div class="act-field" style="grid-column:1/-1;">
							<label class="act-field-label">Email</label>
							<input id="cdApptCustomerEmail" type="email" class="act-input"
								placeholder="customer@email.com">
						</div>
						<!-- Participants (Table MultiSelect → Multiselect Users) -->
						<div class="act-field" style="grid-column:1/-1;margin-top:10px;">
							<label class="act-field-label">Participants</label>
							<div id="cdApptPartWrap" style="position:relative;">
								<div id="cdApptPartChips" style="margin-top:8px;display:flex;flex-wrap:wrap;"></div>
								<div id="cdApptPartTrigger" style="border:1px solid rgba(0,0,0,0.12);border-radius:8px;padding:8px 12px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;background:#fff;">
									<span id="cdApptPartLabel" style="font-size:12px;color:#9ca3af;">Select participants…</span>
									<i class="ti ti-chevron-down" style="font-size:13px;color:#9ca3af;"></i>
								</div>
								<div id="cdApptPartMenu" style="display:none;position:absolute;top:calc(100% + 4px);left:0;right:0;max-height:220px;overflow-y:auto;background:#fff;border:1px solid rgba(0,0,0,0.1);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,0.12);z-index:600;padding:6px;"></div>
							</div>
						</div>

						<!-- Details / Description -->
						<div class="act-field" style="grid-column:1/-1;margin-top:10px;">
							<label class="act-field-label">Details</label>
							<textarea class="act-textarea" id="cdApptDetails" rows="3" placeholder="Appointment details / agenda…" style="resize:vertical;"></textarea>
						</div>
					</div>
				</div>
				<div class="act-input-actions">
					<button class="btn btn-primary" type="button" data-action="save-appointment">
						<i class="ti ti-check"></i> Schedule
					</button>
					<button class="btn" type="button" data-close-tab="appointments">Cancel</button>
				</div>
			</div>

			<!-- Task input -->
			<div id="cdInputTasks" class="act-input-area hidden">
				<div style="padding:14px 16px;border-bottom:1px solid rgba(0,0,0,0.06);">
					<div class="act-field" style="margin-bottom:12px;">
						<label class="act-field-label">Subject</label>
						<input id="cdTaskSubject" type="text" class="act-input" placeholder="e.g. Send proposal to client">
					</div>
					<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">
						<div class="act-field">
							<label class="act-field-label">Priority</label>
							<select id="cdTaskPriority" class="act-input">
								<option value="Low">Low</option>
								<option value="Medium" selected>Medium</option>
								<option value="High">High</option>
							</select>
						</div>
						<div class="act-field">
							<label class="act-field-label">Expected End Date</label>
							<input id="cdTaskEndDate" type="datetime-local" class="act-input">
						</div>
					</div>
					<div class="act-field" style="margin-bottom:12px;">
						<label class="act-field-label">Assign To</label>
						<div id="cdTaskAssignWrap" style="position:relative;">
							<button type="button" id="cdTaskAssignTrigger" class="act-input" style="text-align:left;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:6px;">
								<span id="cdTaskAssignLabel" style="color:#9ca3af;">Select users…</span><i class="ti ti-chevron-down" style="font-size:13px;color:#9ca3af;"></i>
							</button>
							<div id="cdTaskAssignMenu" style="display:none;position:absolute;top:calc(100% + 4px);left:0;width:100%;max-height:220px;overflow-y:auto;background:#fff;border:1px solid rgba(0,0,0,0.1);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,0.12);z-index:300;padding:4px;"></div>
							<div id="cdTaskAssignChips" style="margin-top:8px;display:flex;flex-wrap:wrap;"></div>
						</div>
					</div>
					<div class="act-field">
						<label class="act-field-label">Description</label>
						<textarea id="cdTaskDescription" class="act-textarea" placeholder="Task description…" style="resize:vertical;"></textarea>
					</div>
				</div>
				<div class="act-input-actions">
					<button class="btn btn-primary" type="button" data-action="save-task"><i class="ti ti-check"></i> Save Task</button>
					<button class="btn" type="button" data-close-tab="tasks">Cancel</button>
				</div>
			</div>

			<!-- Comments input -->
			<div id="cdInputComments" class="act-input-area hidden">
				<div class="rel-wrap">
					<textarea id="cdCommentText" class="act-textarea"
						placeholder="Write a comment… type @ to mention someone"></textarea>
					<div id="cdMentionDropdown" class="mention-dropdown hidden">
						<div class="mention-item" data-mention="You">
							<div class="mention-avatar">YO</div>
							<div><div class="mention-name">You</div><div class="mention-role">Current User</div></div>
						</div>
					</div>
				</div>
				<div class="act-input-actions">
					<button class="btn btn-primary" type="button" data-action="save-comment">
						<i class="ti ti-check"></i> Post Comment
					</button>
					<button class="btn" type="button" data-close-tab="comments">Cancel</button>
				</div>
			</div>

			<!-- Emails input -->
			<div id="cdInputEmails" class="act-input-area hidden">
				<div style="padding:14px 16px;border-bottom:1px solid rgba(0,0,0,0.06);">
					<!-- To Address Container -->
					<div id="cdEmailToContainer" style="margin-bottom:12px;"></div>
					<!-- CC Container -->
					<div id="cdEmailCcContainer" style="margin-bottom:12px;"></div>
					<!-- BCC Container -->
					<div id="cdEmailBccContainer" style="margin-bottom:12px;"></div>

					<div class="act-field" style="margin-bottom:12px;">
						<label class="act-field-label">Subject</label>
						<input id="cdEmailSubject" type="text" class="act-input" placeholder="Subject line…">
					</div>
					<div class="act-field">
						<label class="act-field-label">Message</label>
						<textarea id="cdEmailMessage" class="act-textarea" rows="5" placeholder="Write your email here…"></textarea>
					</div>

					<!-- Inline Attachments section -->
					<div class="attachments-section" style="border-top: 1px solid rgba(0, 0, 0, 0.06); padding-top: 14px; margin-top: 14px;">
						<div class="attachments-header" style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;">
							<span class="attachments-title" style="font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.8px; color: #6b7280;">Attachments</span>
							<button type="button" id="cdEmailUploadBtn" class="btn btn-xs btn-default" style="font-weight:600; font-size:11px; padding:4px 12px; cursor:pointer;">+ Attach File</button>
						</div>
						<div id="cdEmailAttachmentsList" style="display:flex; flex-wrap:wrap; gap:8px;">
							<div class="text-muted small">No attachments</div>
						</div>
					</div>
				</div>
				<div class="act-input-actions" style="display:flex;align-items:center;justify-content:space-between;padding: 10px 16px;">
					<label style="display:inline-flex; align-items:center; gap:6px; font-size:12.5px; color:#4b5563; margin-bottom:0; cursor:pointer; user-select:none;">
						<input type="checkbox" id="cdEmailSendCopy" checked style="cursor:pointer;">
						Send me a copy
					</label>
					<div style="display:flex; gap:8px;">
						<button class="btn btn-primary" type="button" data-action="save-email">
							<i class="ti ti-mail"></i> Send Email
						</button>
						<button class="btn" type="button" data-close-tab="emails">Cancel</button>
					</div>
				</div>
			</div>
		</div>`;
	}

	injectCustDetailActivities() {
		const me = this;
		const $list = $(this.wrapper).find("#cdActivityList");
		if (!$list.length) return;
		$list.empty();

		if (!this.custDetailActivities.length) {
			$list.html('<div style="padding:20px;text-align:center;color:#9ca3af;font-size:12px;">No activities yet</div>');
			return;
		}

		const iconMap = { Note: "ti-notes", Call: "ti-phone", Appointment: "ti-calendar-event", Task: "ti-checklist", Comment: "ti-message-circle", Email: "ti-mail" };
		const colorMap = { Note: "#3b7ef8", Call: "#16a34a", Appointment: "#d97706", Task: "#dc2626", Comment: "#7c3aed", Email: "#ea580c" };

		this.custDetailActivities.forEach((a) => {
			const icon = iconMap[a.type] || "ti-notes";
			const color = colorMap[a.type] || "#9ca3af";
			const isAllowedEdit = (frappe.session.user === "Administrator") ||
				(frappe.user && frappe.user.has_role("System Manager")) ||
				(a.owner === frappe.session.user);
			const hasEdit = ["Note", "Call", "Appointment", "Task"].includes(a.type) && isAllowedEdit;
			if (a.type === "Email") {
				$list.append(`
				<div class="act-item cd-act-item" data-tab="${a.tab}" data-status="${a.status}"
					style="display:flex;align-items:flex-start;gap:12px;
						padding:16px;border-bottom:1px solid rgba(0,0,0,0.05);background:#fcfdfe;width:100%;">
					<div style="width:30px;height:30px;border-radius:8px;
						background:${color}15;color:${color};
						display:flex;align-items:center;justify-content:center;
						font-size:14px;flex-shrink:0;margin-top:1px;">
						<i class="ti ${icon}"></i>
					</div>
					<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:6px;">
						<div style="display:flex;justify-content:space-between;align-items:start;flex-wrap:wrap;gap:8px;width:100%;">
							<div style="font-size:13.5px;font-weight:700;color:#1e293b;word-break:break-word;text-align:left;">
								${escapeHTML(a.subject)}
							</div>
							<div style="margin-left:auto;font-size:11px;color:#9ca3af;">
								${a.created}
							</div>
						</div>
						<div style="font-size:12px;color:#64748b;display:flex;flex-direction:column;gap:2px;text-align:left;">
							<div><strong style="color:#475569;">From:</strong> ${escapeHTML(a.owner)}</div>
							<div><strong style="color:#475569;">To:</strong> ${escapeHTML(a.meta)}</div>
						</div>
						<div class="email-message-body">
							${a.content}
						</div>
					</div>
					<div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;flex-shrink:0;margin-top:2px;">
						<span style="font-size:10px;font-weight:600;padding:2px 8px;border-radius:10px;
							background:${color}15;color:${color};white-space:nowrap;">
							Email
						</span>
					</div>
				</div>`);
			} else {
				$list.append(`
				<div class="act-item cd-act-item" data-tab="${a.tab}" data-status="${a.status}"
					style="display:flex;align-items:flex-start;gap:12px;
						padding:12px 16px;border-bottom:1px solid rgba(0,0,0,0.05);">
					<div style="width:30px;height:30px;border-radius:8px;
						background:${color}15;color:${color};
						display:flex;align-items:center;justify-content:center;
						font-size:14px;flex-shrink:0;margin-top:1px;">
						<i class="ti ${icon}"></i>
					</div>
					<div style="flex:1;min-width:0;">
						<div style="font-size:13px;color:#111827;line-height:1.5;word-break:break-word;text-align:left;white-space:pre-wrap;display:flex;align-items:flex-start;">
							<span>${escapeHTML(a.title)}</span>
							${hasEdit ? `<span style="display:inline-flex;align-items:center;gap:4px;margin-left:6px;vertical-align:middle;">
								<button class="cd-act-edit" data-act-type="${a.type}" data-act-id="${escapeHTML(a.id)}" title="Edit" style="border:none;background:transparent;color:#3b7ef8;cursor:pointer;padding:2px;display:inline-flex;">
									<i class="ti ti-pencil" style="font-size:13px;"></i>
								</button>
							</span>` : ""}
						</div>
						<div style="font-size:11px;color:#9ca3af;margin-top:3px;
							display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
							<span>${escapeHTML(a.owner)}</span>
							<span>·</span>
							<span>${a.created}</span>
							${a.meta ? `<span>·</span><span style="color:#374151;">${escapeHTML(a.meta)}</span>` : ""}
						</div>
					</div>
					<div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;flex-shrink:0;margin-top:2px;">
						<span style="font-size:10px;font-weight:600;padding:2px 8px;border-radius:10px;
							background:${color}15;color:${color};white-space:nowrap;">
							${escapeHTML(a.type)}
						</span>
					</div>
				</div>`);
			}
		});

		$list.off("click.cdActEdit", ".cd-act-edit").on("click.cdActEdit", ".cd-act-edit", function (e) {
			e.preventDefault();
			e.stopPropagation();
			const type = $(this).data("actType");
			const id = $(this).data("actId");
			me._openCustActivityEditModal(type, id);
		});

		this.applyCustFilter();
	}

	injectCustDetailAttachments(customerId) {
		const me = this;
		const $list = $(this.wrapper).find("#cdAttFileList");
		if (!$list.length) return;

		const extIcon = (name) => {
			const ext = (name || "").split(".").pop().toLowerCase();
			return {
				pdf: "ti-file-type-pdf", doc: "ti-file-type-doc", docx: "ti-file-type-doc",
				xls: "ti-file-spreadsheet", xlsx: "ti-file-spreadsheet",
				png: "ti-photo", jpg: "ti-photo", jpeg: "ti-photo"
			}[ext] || "ti-file";
		};
		const fmtSize = (b) => {
			if (!b) return "";
			if (b < 1024) return `${b} B`;
			if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`;
			return `${(b / 1048576).toFixed(1)} MB`;
		};

		const renderFiles = () => {
			if (!me.custDetailAttachments.length) {
				$list.html(`<div style="text-align:center;padding:8px;font-size:12px;color:#9ca3af;">
					No attachments yet</div>`);
				return;
			}
			$list.html(me.custDetailAttachments.map(f => `
				<div style="display:flex;align-items:center;gap:10px;padding:8px 10px;
					background:#f8fafc;border:1px solid rgba(0,0,0,0.07);border-radius:8px;">
					<i class="ti ${extIcon(f.name)}"
						style="font-size:20px;color:#3b7ef8;flex-shrink:0;"></i>
					<div style="flex:1;min-width:0;">
						<a href="${escapeHTML(f.url)}" target="_blank"
							style="font-size:12px;font-weight:600;color:#111827;
								white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
								display:block;text-decoration:none;"
							onmouseenter="this.style.color='#3b7ef8'"
							onmouseleave="this.style.color='#111827'">
							${escapeHTML(f.name)}
						</a>
						<div style="font-size:10px;color:#9ca3af;margin-top:1px;">
							${fmtSize(f.size)}${f.size ? " · " : ""}${escapeHTML(f.owner)} · ${f.created}
						</div>
						${f.description ? `<div style="font-size:11px;color:#374151;margin-top:3px;
							font-style:italic;">${escapeHTML(f.description)}</div>` : ""}
					</div>
					<a href="${escapeHTML(f.url)}" download="${escapeHTML(f.name)}"
						style="width:26px;height:26px;border-radius:6px;
							border:1px solid rgba(0,0,0,0.1);background:#fff;
							display:flex;align-items:center;justify-content:center;
							color:#6b7280;text-decoration:none;flex-shrink:0;"
						title="Download">
						<i class="ti ti-download" style="font-size:13px;"></i>
					</a>
				</div>`).join(""));
		};

		renderFiles();

		// Upload zone click
		$(this.wrapper).off("click.cdAtt", "#cdAttUploadZone")
			.on("click.cdAtt", "#cdAttUploadZone", () => {
				if (!customerId) return;

				const description = $(me.wrapper).find("#cdAttDescription").val().trim();

				new frappe.ui.FileUploader({
					doctype: "Customer",
					docname: customerId,
					on_success: (file) => {
						// Save description as a comment on the file if provided
						if (description && file.name) {
							frappe.call({
								method: "frappe.client.insert",
								args: {
									doc: {
										doctype: "Comment",
										comment_type: "Info",
										reference_doctype: "File",
										reference_name: file.name,
										content: description,
									}
								},
							});
						}

						me.custDetailAttachments.unshift({
							id: file.name,
							name: file.file_name || file.name,
							url: file.file_url || "",
							size: file.file_size || 0,
							owner: frappe.session.user,
							created: "Just now",
							description: description,
						});

						// Clear description after upload
						$(me.wrapper).find("#cdAttDescription").val("");

						renderFiles();
						frappe.show_alert({ message: "File uploaded!", indicator: "green" });
					},
				});
			});
	}

	bindCustActivityFilters() {
		const me = this;
		const $tabs = $(me.wrapper).find("#cdActTabs");
		const $filter = $(me.wrapper).find("#cdActFilter");
		const $actHeader = $tabs.closest(".card");

		$actHeader.off("click.cdTab", ".act-tab").on("click.cdTab", ".act-tab", (e) => {
			const tab = String($(e.currentTarget).data("tab") || "notes");
			$actHeader.find(".act-tab").removeClass("active");
			$(e.currentTarget).addClass("active");
			me.custActiveTab = tab;
			me.applyCustFilter();
		});

		$filter.off("click.cdF", ".act-filter").on("click.cdF", ".act-filter", (e) => {
			const $f = $(e.currentTarget);
			$filter.find(".act-filter").css({ background: "#f1f5f9", color: "#6b7280", border: "1px solid rgba(0,0,0,0.08)" });
			$f.css({ background: "rgba(59,126,248,0.1)", color: "#3b7ef8", border: "1px solid rgba(59,126,248,0.2)" });
			me.custActiveFilter = String($f.data("filter") || "scheduled");
			me.applyCustFilter();
		});

		// sync classes
		$actHeader.find(".act-tab").removeClass("active");
		$actHeader.find(`.act-tab[data-tab="${me.custActiveTab}"]`).addClass("active");

		$filter.find(".act-filter").css({ background: "#f1f5f9", color: "#6b7280", border: "1px solid rgba(0,0,0,0.08)" });
		$filter.find(`.act-filter[data-filter="${me.custActiveFilter}"]`)
			.css({ background: "rgba(59,126,248,0.1)", color: "#3b7ef8", border: "1px solid rgba(59,126,248,0.2)" });

		me.applyCustFilter();
	}

	applyCustFilter() {
		if (!this.custActiveFilter) this.custActiveFilter = "scheduled";
		const isAttach = this.custActiveTab === "attachments";
		const isNotes = this.custActiveTab === "notes";
		const isActivity = this.custActiveTab === "activity";
		$(this.wrapper).find("#cdActivityList").toggle(!isAttach);
		$(this.wrapper).find("#cdAttachmentsPanel").toggleClass("hidden", !isAttach).toggle(isAttach);
		$(this.wrapper).find("#cdActFilter").toggle(isActivity || this.custActiveTab === "calls" || this.custActiveTab === "appointments" || this.custActiveTab === "tasks");
		$(this.wrapper).find("#cdActBottom").toggle(!isAttach);

		if (!isAttach) {
			$(this.wrapper).find("#cdActivityList .cd-act-item").each((_, item) => {
				const $item = $(item);
				const tabOk = isActivity || $item.data("tab") === this.custActiveTab;
				const isNoteOrComment = (this.custActiveTab === "notes" || this.custActiveTab === "comments" || this.custActiveTab === "emails");
				const filtOk = isNoteOrComment || this.custActiveFilter === "all" || $item.data("status") === this.custActiveFilter;
				$item.css("display", tabOk && filtOk ? "flex" : "none");
			});
		}

		this.closeAllInputs();
		this.renderBottomBtn();
	}

	renderBottomBtn() {
		const cfg = this.custTabConfig[this.custActiveTab];
		const $bottom = $(this.wrapper).find("#cdActBottom");
		if (!cfg || !cfg.label) { $bottom.empty(); return; }
		$bottom.html(`<button class="add-btn" type="button" data-toggle-input="${this.custActiveTab}"><i class="ti ${cfg.icon}"></i> ${cfg.label}</button>`);
	}

	closeAllInputs() {
		$(this.wrapper).find(".act-input-area").addClass("hidden").hide();
	}

	_buildCustParticipantsPicker(opts) {
		const me = this;
		const ns = opts.ns || "cdPart";
		const $menu = $(me.wrapper).find(opts.menuSel);
		const $trigger = $(me.wrapper).find(opts.triggerSel);
		const $label = $(me.wrapper).find(opts.labelSel);
		const $chips = $(me.wrapper).find(opts.chipsSel);
		if (!$menu.length) return;

		const selected = new Set(opts.preselected || []);
		$menu.data("selected", selected);

		const loadUsers = () => {
			if (me._mentionUsers) return Promise.resolve(me._mentionUsers);
			return new Promise(res => frappe.call({
				method: "renewal_module.custom_module.page.customer_list.customer_list.get_system_users",
				args: { system_users_only: true },
				callback: r => {
					me._mentionUsers = (r.message || [])
						.filter(u => u.name && !["Administrator", "Guest"].includes(u.name))
						.map(u => ({ email: u.name, label: u.full_name || u.name }));
					res(me._mentionUsers);
				},
				error: () => { me._mentionUsers = []; res([]); },
			}));
		};

		const nameFor = (id) => {
			const u = (me._mentionUsers || []).find(x => x.email === id);
			return u ? u.label : id;
		};

		const renderChips = () => {
			if (!$chips.length) return;
			if (!selected.size) { $chips.html(`<span style="font-size:11px;color:#9ca3af;">No participants selected</span>`); }
			else {
				$chips.html([...selected].map(id => `
					<span style="display:inline-flex;align-items:center;gap:5px;background:rgba(59,126,248,0.1);color:#3b7ef8;font-size:11px;font-weight:600;padding:3px 8px;border-radius:14px;margin:2px 4px 2px 0;">
						${escapeHTML(nameFor(id))}
						<i class="ti ti-x ${ns}-chip-x" data-id="${escapeHTML(id)}" style="cursor:pointer;font-size:12px;"></i>
					</span>`).join(""));
			}
		};

		const updateLabel = () => {
			const n = selected.size;
			$label.text(n ? `${n} selected` : "Select…")
				.css("color", n ? "#111827" : "#9ca3af");
		};

		const renderMenu = (filter) => {
			const q = (filter || "").toLowerCase();
			const users = (me._mentionUsers || []).filter(u =>
				!q || u.label.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
			const list = users.map(u => `
				<label style="display:flex;align-items:center;gap:8px;padding:7px 10px;border-radius:6px;cursor:pointer;font-size:12px;color:#374151;">
					<input type="checkbox" class="${ns}-cb" value="${escapeHTML(u.email)}" ${selected.has(u.email) ? "checked" : ""} style="accent-color:#3b7ef8;width:14px;height:14px;cursor:pointer;">
					<span>${escapeHTML(u.label)} <span style="color:#9ca3af;">(${escapeHTML(u.email)})</span></span>
				</label>`).join("");
			$menu.html(`
				<div style="position:sticky;top:0;background:#fff;padding:4px 4px 8px;">
					<input type="text" class="${ns}-search act-input" placeholder="Search users…" style="height:32px;font-size:12px;">
				</div>
				<div class="${ns}-list">${list || `<div style="padding:10px;color:#9ca3af;font-size:12px;">No users found</div>`}</div>`);
		};

		$trigger.off("click." + ns).on("click." + ns, (ev) => {
			ev.stopPropagation();
			const open = $menu.is(":visible");
			$menu.toggle(!open);
			if (!open) loadUsers().then(() => { renderMenu(""); });
		});

		$menu.off("input." + ns, "." + ns + "-search").on("input." + ns, "." + ns + "-search", function () {
			const q = (this.value || "").toLowerCase();
			const users = (me._mentionUsers || []).filter(u =>
				!q || u.label.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
			$menu.find("." + ns + "-list").html(
				users.length
					? users.map(u => `
						<label style="display:flex;align-items:center;gap:8px;padding:7px 10px;border-radius:6px;cursor:pointer;font-size:12px;color:#374151;">
							<input type="checkbox" class="${ns}-cb" value="${escapeHTML(u.email)}" ${selected.has(u.email) ? "checked" : ""} style="accent-color:#3b7ef8;width:14px;height:14px;cursor:pointer;">
							<span>${escapeHTML(u.label)} <span style="color:#9ca3af;">(${escapeHTML(u.email)})</span></span>
						</label>`).join("")
					: `<div style="padding:10px;color:#9ca3af;font-size:12px;">No users found</div>`
			);
		});

		$menu.off("change." + ns, "." + ns + "-cb").on("change." + ns, "." + ns + "-cb", function () {
			if (this.checked) selected.add(this.value); else selected.delete(this.value);
			updateLabel(); renderChips();
		});

		$(me.wrapper).off("click." + ns + "chip", "." + ns + "-chip-x").on("click." + ns + "chip", "." + ns + "-chip-x", function (ev) {
			ev.stopPropagation();
			selected.delete($(this).data("id"));
			updateLabel(); renderChips();
			$menu.find("." + ns + "-cb[value='" + $.escapeSelector($(this).data("id")) + "']").prop("checked", false);
		});

		$(me.wrapper).off("click." + ns + "hide").on("click." + ns + "hide", (ev) => {
			if (!$(ev.target).closest(opts.menuSel + "," + opts.triggerSel).length) $menu.hide();
		});

		loadUsers().then(() => { updateLabel(); renderChips(); });
	}

	_openCustActivityEditModal(type, docname) {
		const me = this;
		if (!type || !docname) return;
		const dtMap = { Note: "CRM Note", Call: "Call List", Appointment: "Appointment", Task: "Task" };
		const doctype = dtMap[type];
		if (!doctype) return;

		frappe.call({
			method: "frappe.client.get",
			args: { doctype, name: docname },
			callback: (r) => {
				const doc = r.message;
				if (!doc) { frappe.show_alert({ message: "Could not load record.", indicator: "red" }); return; }
				me._renderCustActivityEditModal(type, doctype, doc);
			},
			error: () => frappe.show_alert({ message: "Could not load record.", indicator: "red" }),
		});
	}

	_renderCustActivityEditModal(type, doctype, doc) {
		const me = this;
		const customerId = me.active?.name || "";
		$("#cdActEditOverlay").remove();

		// build the body fields per type
		const esc = (v) => escapeHTML(v == null ? "" : String(v));
		let body = "";
		if (type === "Note") {
			body = `
				<div class="act-field">
					<label class="act-field-label">Note</label>
					<textarea class="act-textarea" id="cdAeNote" rows="5" style="resize:vertical;">${esc(me._htmlToText(doc.note))}</textarea>
				</div>`;
		} else if (type === "Call") {
			const opts = ["Scheduled", "Held", "Cancelled", "Not Responding"];
			body = `
				<div class="act-field"><label class="act-field-label">Subject</label>
					<input class="act-input" id="cdAeSubject" value="${esc(doc.subject)}"></div>
				<div class="act-field" style="margin-top:10px;"><label class="act-field-label">Status</label>
					<select class="act-input" id="cdAeStatus">
						${opts.map(o => `<option value="${o}" ${doc.status === o ? "selected" : ""}>${o}</option>`).join("")}
					</select></div>
				<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px;">
					<div class="act-field"><label class="act-field-label">Start Date</label>
						<input type="date" class="act-input" id="cdAeStartDate" value="${esc(doc.start_date)}"></div>
					<div class="act-field"><label class="act-field-label">Start Time</label>
						<input type="time" class="act-input" id="cdAeStartTime" value="${esc(doc.start_timing)}"></div>
					<div class="act-field"><label class="act-field-label">End Date</label>
						<input type="date" class="act-input" id="cdAeEndDate" value="${esc(doc.end_date)}"></div>
					<div class="act-field"><label class="act-field-label">End Time</label>
						<input type="time" class="act-input" id="cdAeEndTime" value="${esc(doc.end_timing)}"></div>
				</div>
				<div class="act-field" style="margin-top:10px;"><label class="act-field-label">Description</label>
					<textarea class="act-textarea" id="cdAeDesc" rows="3" style="resize:vertical;">${esc(doc.description)}</textarea></div>`;
		} else if (type === "Appointment") {
			const dt = (doc.scheduled_time || "").replace(" ", "T").slice(0, 16);
			body = `
				<div class="act-field"><label class="act-field-label">Subject</label>
					<input class="act-input" id="cdAeSubject" value="${esc(doc.subject || doc.custom_subject)}"></div>
				<div class="act-field" style="margin-top:10px;"><label class="act-field-label">Scheduled Time</label>
					<input type="datetime-local" class="act-input" id="cdAeSched" value="${esc(dt)}"></div>
				<div class="act-field" style="margin-top:10px;"><label class="act-field-label">Details</label>
					<textarea class="act-textarea" id="cdAeDetails" rows="3" style="resize:vertical;">${esc(doc.customer_details)}</textarea>
				</div>
				<div class="act-field" style="margin-top:10px;">
					<label class="act-field-label">Participants</label>
					<div style="position:relative;">
						<div id="cdAePartTrigger" style="border:1px solid rgba(0,0,0,0.12);border-radius:8px;padding:8px 12px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;background:#fff;">
							<span id="cdAePartLabel" style="font-size:12px;color:#9ca3af;">Search & select participants…</span>
							<i class="ti ti-chevron-down" style="font-size:13px;color:#9ca3af;"></i>
						</div>
						<div id="cdAePartMenu" style="display:none;position:absolute;top:calc(100% + 4px);left:0;right:0;max-height:240px;overflow-y:auto;background:#fff;border:1px solid rgba(0,0,0,0.1);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,0.12);z-index:9300;padding:6px;"></div>
					</div>
					<div id="cdAePartChips" style="margin-top:8px;display:flex;flex-wrap:wrap;"></div>
				</div>`;
		} else if (type === "Task") {
			const prio = ["Low", "Medium", "High"];
			const end = (doc.exp_end_date || "").replace(" ", "T").slice(0, 16);
			body = `
				<div class="act-field"><label class="act-field-label">Subject</label>
					<input class="act-input" id="cdAeSubject" value="${esc(doc.subject)}"></div>
				<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px;">
					<div class="act-field"><label class="act-field-label">Priority</label>
						<select class="act-input" id="cdAePriority">
							${prio.map(p => `<option value="${p}" ${doc.priority === p ? "selected" : ""}>${p}</option>`).join("")}
						</select></div>
					<div class="act-field"><label class="act-field-label">Expected End</label>
						<input type="datetime-local" class="act-input" id="cdAeEnd" value="${esc(end)}"></div>
				</div>
				<div class="act-field" style="margin-top:10px;"><label class="act-field-label">Description</label>
					<textarea class="act-textarea" id="cdAeDesc" rows="3" style="resize:vertical;">${esc(me._stripHtml(doc.description))}</textarea></div>
				<div class="act-field" style="margin-top:10px;">
					<label class="act-field-label">Assign To</label>
					<div style="position:relative;">
						<div id="cdAeTaskAssignTrigger" style="border:1px solid rgba(0,0,0,0.12);border-radius:8px;padding:8px 12px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;background:#fff;">
							<span id="cdAeTaskAssignLabel" style="font-size:12px;color:#9ca3af;">Search & select users…</span>
							<i class="ti ti-chevron-down" style="font-size:13px;color:#9ca3af;"></i>
						</div>
						<div id="cdAeTaskAssignMenu" style="display:none;position:absolute;top:calc(100% + 4px);left:0;right:0;max-height:240px;overflow-y:auto;background:#fff;border:1px solid rgba(0,0,0,0.1);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,0.12);z-index:9300;padding:6px;"></div>
					</div>
					<div id="cdAeTaskAssignChips" style="margin-top:8px;display:flex;flex-wrap:wrap;"></div>
				</div>`;
		}

		const $ov = $(`
		<div id="cdActEditOverlay" style="position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:9200;display:flex;align-items:center;justify-content:center;padding:20px;">
			<div style="background:#fff;border-radius:16px;width:100%;max-width:520px;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.18);">
				<div style="padding:16px 22px;border-bottom:1px solid rgba(0,0,0,0.08);display:flex;align-items:center;justify-content:space-between;">
					<div style="font-family:Syne,sans-serif;font-size:15px;font-weight:700;color:#111827;">Edit ${esc(type)}</div>
					<button id="cdAeClose" style="width:30px;height:30px;border-radius:50%;border:1px solid rgba(0,0,0,0.1);background:transparent;color:#9ca3af;cursor:pointer;display:flex;align-items:center;justify-content:center;"><i class="ti ti-x"></i></button>
				</div>
				<div style="flex:1;overflow-y:auto;padding:18px 22px;">${body}</div>
				<div style="padding:12px 22px;border-top:1px solid rgba(0,0,0,0.08);display:flex;justify-content:flex-end;gap:8px;background:#f8fafc;">
					<button id="cdAeCancel" style="padding:8px 16px;border-radius:6px;border:1px solid rgba(0,0,0,0.1);background:#fff;font-size:13px;cursor:pointer;color:#374151;">Cancel</button>
					<button id="cdAeSave" class="btn btn-primary" style="padding:8px 20px;"><i class="ti ti-device-floppy" style="margin-right:4px;"></i>Save</button>
				</div>
			</div>
		</div>`);
		$(me.wrapper).append($ov);

		if (type === "Appointment") {
			const pre = (Array.isArray(doc.custom_participants) ? doc.custom_participants : [])
				.map(r => r.user).filter(Boolean);
			me._buildCustParticipantsPicker({
				triggerSel: "#cdAePartTrigger",
				menuSel: "#cdAePartMenu",
				labelSel: "#cdAePartLabel",
				chipsSel: "#cdAePartChips",
				preselected: pre,
				ns: "cdAeApptPart",
			});
		}
		if (type === "Task") {
			const pre = (Array.isArray(doc.custom_users) ? doc.custom_users : [])
				.map(r => r.user).filter(Boolean);
			me._buildCustParticipantsPicker({
				triggerSel: "#cdAeTaskAssignTrigger",
				menuSel: "#cdAeTaskAssignMenu",
				labelSel: "#cdAeTaskAssignLabel",
				chipsSel: "#cdAeTaskAssignChips",
				preselected: pre,
				ns: "cdAeTaskAssign",
			});
		}

		const close = () => $ov.remove();
		$ov.on("click", "#cdAeClose, #cdAeCancel", close);
		$ov.on("click", (e) => { if ($(e.target).is($ov)) close(); });

		$ov.on("click", "#cdAeSave", () => {
			const updates = {};
			if (type === "Note") {
				updates.note = $ov.find("#cdAeNote").val().trim().replace(/\n/g, "<br>");
			} else if (type === "Call") {
				updates.subject = $ov.find("#cdAeSubject").val().trim();
				updates.status = $ov.find("#cdAeStatus").val();
				updates.start_date = $ov.find("#cdAeStartDate").val();
				updates.start_timing = $ov.find("#cdAeStartTime").val();
				updates.end_date = $ov.find("#cdAeEndDate").val();
				updates.end_timing = $ov.find("#cdAeEndTime").val();
				updates.description = $ov.find("#cdAeDesc").val().trim();
			} else if (type === "Appointment") {
				updates.subject = $ov.find("#cdAeSubject").val().trim();
				updates.scheduled_time = ($ov.find("#cdAeSched").val() || "").replace("T", " ");
				updates.customer_details = $ov.find("#cdAeDetails").val().trim();
			} else if (type === "Task") {
				updates.subject = $ov.find("#cdAeSubject").val().trim();
				updates.priority = $ov.find("#cdAePriority").val();
				const end = $ov.find("#cdAeEnd").val();
				updates.exp_end_date = end ? end.replace("T", " ") + ":00" : "";
				updates.description = $ov.find("#cdAeDesc").val().trim();
			}

			const afterSave = () => {
				frappe.show_alert({ message: `${type} updated.`, indicator: "green" });
				close();
				me.fetchCustDetailActivities(customerId).then(() => me.injectCustDetailActivities());
			};

			if (type === "Note") {
				frappe.call({
					method: "frappe.client.get",
					args: { doctype: "CRM Note", name: doc.name },
					callback: (r) => {
						const noteDoc = r.message;
						if (!noteDoc) { frappe.show_alert({ message: "Could not load note.", indicator: "red" }); return; }
						noteDoc.note = updates.note;
						frappe.call({
							method: "frappe.client.save",
							args: { doc: noteDoc },
							callback: (r2) => { if (r2.message) afterSave(); },
							error: () => frappe.show_alert({ message: "Failed to update Note.", indicator: "red" }),
						});
					},
					error: () => frappe.show_alert({ message: "Could not load note.", indicator: "red" }),
				});
			} else if (type === "Appointment") {
				const partSet = $ov.find("#cdAePartMenu").data("selected") || new Set();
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
				const assignSet = $ov.find("#cdAeTaskAssignMenu").data("selected") || new Set();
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

	_loadMentionUsers() {
		const me = this;
		if (me._mentionUsers) return Promise.resolve(me._mentionUsers);
		return new Promise((resolve) => {
			frappe.call({
				method: "renewal_module.custom_module.page.customer_list.customer_list.get_system_users",
				args: { system_users_only: true },
				callback: (r) => {
					me._mentionUsers = (r.message || [])
						.filter(u => u.name && !["Administrator", "Guest"].includes(u.name))
						.map(u => ({ email: u.name, label: u.full_name || u.name }));
					resolve(me._mentionUsers);
				},
				error: () => { me._mentionUsers = []; resolve([]); },
			});
		});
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

	formatActivityTime(timestamp) {
		if (!timestamp) return "Just now";
		try {
			const created = frappe.datetime ? frappe.datetime.str_to_obj(timestamp) : new Date(timestamp);
			if (!created) return "Just now";
			const s = Math.floor((Date.now() - created.getTime()) / 1000);
			const m = Math.floor(s / 60), h = Math.floor(m / 60), d = Math.floor(h / 24);
			if (s < 60) return "Just now"; if (m < 60) return `${m}m ago`; if (h < 24) return `${h}h ago`; if (d < 7) return `${d}d ago`;
			return created.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
		} catch (e) { return "Just now"; }
	}

	formatEmailTime(timestamp) {
		if (!timestamp) return "";
		try {
			const parts = timestamp.split(" ");
			if (parts.length >= 2) {
				const dateParts = parts[0].split("-");
				const timeParts = parts[1].split(":");
				if (dateParts.length === 3 && timeParts.length >= 2) {
					const dd = dateParts[2];
					const mm = dateParts[1];
					const yy = dateParts[0].slice(-2);
					const hh = timeParts[0];
					const min = timeParts[1];
					return `${dd}-${mm}-${yy} ${hh}:${min}`;
				}
			}
			const dt = new Date(timestamp);
			const dd = String(dt.getDate()).padStart(2, "0");
			const mm = String(dt.getMonth() + 1).padStart(2, "0");
			const yy = String(dt.getFullYear()).slice(-2);
			const hh = String(dt.getHours()).padStart(2, "0");
			const min = String(dt.getMinutes()).padStart(2, "0");
			return `${dd}-${mm}-${yy} ${hh}:${min}`;
		} catch (e) {
			return timestamp;
		}
	}

	formatDate(value) {
		if (!value) return "—";
		try {
			const d = frappe.datetime ? frappe.datetime.str_to_obj(value) : new Date(value);
			if (!d) return "—";
			return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
		} catch (e) { return "—"; }
	}

	bindCustActivityActions(customerId) {
		const me = this;
		$(me.wrapper).off("click.cdD").off("input.cdD").off("keyup.cdD").off("change.cdD");

		$(me.wrapper).on("click.cdD", "[data-toggle-input]", (e) => {
			const tab = String($(e.currentTarget).data("toggleInput") || "");
			const cfg = me.custTabConfig[tab]; if (!cfg?.inputId) return;
			const $el = $(me.wrapper).find(`#${cfg.inputId}`);
			const open = $el.is(":visible");
			me.closeAllInputs();
			if (!open) {
				$el.removeClass("hidden").show();
				$el.find("textarea,input:not([readonly])").first().focus();

				if (tab === "emails") {
					$(me.wrapper).find("#cdEmailSubject").val("");
					$(me.wrapper).find("#cdEmailMessage").val("");
					me._inline_email_attachments = [];
					me.renderInlineAttachmentList();
					$(me.wrapper).find("#cdEmailSendCopy").prop("checked", true);

					frappe.call({
						method: "renewal_module.custom_module.page.customer_list.customer_list.get_contact_emails",
						args: { customer: customerId },
						callback: function (r) {
							const emails = r.message || [];
							const options = emails.map(e => ({ value: e, label: e }));

							if (!me.inline_email_to) {
								me.inline_email_to = new CustomEmailTagInput(
									$(me.wrapper).find("#cdEmailToContainer"),
									"To Address",
									"recipients",
									options,
									true
								);
								me.inline_email_cc = new CustomEmailTagInput(
									$(me.wrapper).find("#cdEmailCcContainer"),
									"CC",
									"cc",
									options,
									false
								);
								me.inline_email_bcc = new CustomEmailTagInput(
									$(me.wrapper).find("#cdEmailBccContainer"),
									"BCC",
									"bcc",
									options,
									false
								);
							} else {
								me.inline_email_to.df.options = options;
								me.inline_email_to.set_value("");
								me.inline_email_to.refresh();

								me.inline_email_cc.df.options = options;
								me.inline_email_cc.set_value("");
								me.inline_email_cc.refresh();

								me.inline_email_bcc.df.options = options;
								me.inline_email_bcc.set_value("");
								me.inline_email_bcc.refresh();
							}

							// Pre-populate with first contact email if available
							const contact = me.active && (me.active.contacts || [])[0];
							if (contact && contact.e && contact.e !== "—") {
								me.inline_email_to.set_value(contact.e);
							}
						}
					});
				}

				if (tab === "calls") {
					const today = new Date().toISOString().split("T")[0];
					const now = new Date().toTimeString().slice(0, 5);
					$(me.wrapper).find("#cdCallDescription").val("");
					$(me.wrapper).find("#cdCallStatus").val("Scheduled");

					if (!$(me.wrapper).find("#cdCallStartDate").val())
						$(me.wrapper).find("#cdCallStartDate").val(today);
					if (!$(me.wrapper).find("#cdCallStartTime").val())
						$(me.wrapper).find("#cdCallStartTime").val(now);
					if (!$(me.wrapper).find("#cdCallEndDate").val())
						$(me.wrapper).find("#cdCallEndDate").val(today);

					$(me.wrapper).find("#cdCallRelatedTo").val(me.active.customer_name || customerId);
					$(me.wrapper).find("#cdCallSalesTeam").val(me.active.account_manager || "");

					const spName = me.active.account_manager || "";
					me._callSP = { name: spName, email: "", mobile: "" };
				}

				if (tab === "appointments") {
					$(me.wrapper).find("#cdApptCustomerName").val(me.active.customer_name || customerId);

					const now = new Date();
					now.setHours(now.getHours() + 1, 0, 0, 0);
					const pad = n => String(n).padStart(2, "0");
					const dt = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:00`;
					if (!$(me.wrapper).find("#cdApptScheduledTime").val())
						$(me.wrapper).find("#cdApptScheduledTime").val(dt);

					const contact = (me.active.contacts || [])[0];
					if (contact) {
						const email = (contact.emails || []).find(e => e.is_primary)?.email_id || (contact.emails || [])[0]?.email_id || "";
						const phone = (contact.phones || []).find(p => p.is_primary_mobile_no || p.is_primary_phone)?.phone || (contact.phones || [])[0]?.phone || "";
						if (!$(me.wrapper).find("#cdApptCustomerEmail").val())
							$(me.wrapper).find("#cdApptCustomerEmail").val(email);
						if (!$(me.wrapper).find("#cdApptCustomerPhone").val())
							$(me.wrapper).find("#cdApptCustomerPhone").val(phone);
					}

					me._buildCustParticipantsPicker({
						triggerSel: "#cdApptPartTrigger",
						menuSel: "#cdApptPartMenu",
						labelSel: "#cdApptPartLabel",
						chipsSel: "#cdApptPartChips",
						preselected: [],
						ns: "cdApptPart",
					});
				}

				if (tab === "tasks") {
					me._buildCustParticipantsPicker({
						triggerSel: "#cdTaskAssignTrigger",
						menuSel: "#cdTaskAssignMenu",
						labelSel: "#cdTaskAssignLabel",
						chipsSel: "#cdTaskAssignChips",
						preselected: [],
						ns: "cdTaskAssign",
					});
				}
			}
		});

		$(me.wrapper).on("click.cdD", "[data-close-tab]", (e) => {
			const tab = String($(e.currentTarget).data("closeTab") || "");
			const cfg = me.custTabConfig[tab]; if (cfg?.inputId) $(me.wrapper).find(`#${cfg.inputId}`).addClass("hidden").hide();
		});

		// Save Note
		$(me.wrapper).on("click.cdD", "[data-action='save-note']", (e) => {
			const btn = e.currentTarget;
			if (btn.disabled) {
				console.warn("Save note in progress. Duplicate click ignored.");
				return;
			}
			const $note = $(me.wrapper).find("#cdNoteText");
			const txt = ($note.val() || "").trim();
			if (!txt) return;

			btn.disabled = true;
			const originalText = btn.innerHTML;
			btn.innerHTML = `<i class="ti ti-loader spin"></i> Saving...`;

			const restoreBtn = () => {
				btn.disabled = false;
				btn.innerHTML = originalText;
			};

			frappe.call({
				method: "frappe.client.insert",
				args: {
					doc: {
						doctype: "CRM Note",
						note: txt,
						added_by: frappe.session.user,
						added_on: frappe.datetime.now_datetime(),
						parenttype: "Customer",
						parentfield: "notes",
						parent: customerId,
					}
				},
				callback: (r) => {
					restoreBtn();
					if (r.message) {
						me.custDetailActivities.unshift({
							id: r.message.name, title: txt, type: "Note",
							tab: "notes", owner: frappe.session.user,
							created: "Just now", status: "completed", meta: ""
						});
						me.injectCustDetailActivities();
						frappe.show_alert({ message: "Note saved!", indicator: "green" });
					}
					$note.val("");
					$(me.wrapper).find("#cdInputNotes").addClass("hidden").hide();
					me.applyCustFilter();
				},
				error: (err) => {
					restoreBtn();
					console.error("Save note failed", err);
					frappe.show_alert({ message: "Failed to save note.", indicator: "red" });
				}
			});
		});

		// Save Call
		$(me.wrapper).on("click.cdD", "[data-action='save-call']", (e) => {
			const btn = e.currentTarget;
			if (btn.disabled) {
				console.warn("Save call in progress. Duplicate click ignored.");
				return;
			}
			const subject = $(me.wrapper).find("#cdCallSubject").val().trim();
			const startDate = $(me.wrapper).find("#cdCallStartDate").val().trim();
			const startTime = $(me.wrapper).find("#cdCallStartTime").val().trim();
			const endDate = $(me.wrapper).find("#cdCallEndDate").val().trim();
			const endTime = $(me.wrapper).find("#cdCallEndTime").val().trim();
			const relatedTo = $(me.wrapper).find("#cdCallRelatedTo").val().trim();
			const spName = $(me.wrapper).find("#cdCallSalesTeam").val().trim();
			const status = $(me.wrapper).find("#cdCallStatus").val() || "Scheduled";
			const description = $(me.wrapper).find("#cdCallDescription").val().trim();

			if (!subject) {
				frappe.show_alert({ message: "Subject is required.", indicator: "orange" });
				return;
			}

			btn.disabled = true;
			const originalText = btn.innerHTML;
			btn.innerHTML = `<i class="ti ti-loader spin"></i> Saving...`;

			const restoreBtn = () => {
				btn.disabled = false;
				btn.innerHTML = originalText;
			};

			const saveCallDoc = (sp) => {
				const resolvedSP = sp.sales_person || spName;
				const salesTeamRow = resolvedSP ? [{
					doctype: "Sales Team",
					sales_person: resolvedSP,
					team_name: sp.team_name || resolvedSP,
					allocated_percentage: 100,
					mobile_no: sp.mobile || "",
					email_id: sp.email || "",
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
							related_to: "Customer",
							name1: relatedTo,
							status: status,
							description: description,
							sales_team: salesTeamRow,
							reference: "Customer",
							reference_to: customerId,
							custom_sales_person: resolvedSP
						}
					},
					callback: (r) => {
						restoreBtn();
						if (r.message) {
							me.custDetailActivities.unshift({
								id: r.message.name,
								title: subject,
								type: "Call", tab: "calls",
								owner: frappe.session.user,
								created: "Just now", status: (status === "Scheduled" ? "scheduled" : "completed"),
								meta: startDate ? `${startDate}${startTime ? " " + startTime : ""}` : ""
							});
							me.injectCustDetailActivities();
							frappe.show_alert({ message: "Call logged!", indicator: "green" });
						}
						$(me.wrapper).find("#cdCallSubject, #cdCallStartDate, #cdCallStartTime, #cdCallEndDate, #cdCallEndTime, #cdCallDescription").val("");
						$(me.wrapper).find("#cdCallStatus").val("Scheduled");
						me._callSP = null;
						$(me.wrapper).find("#cdInputCalls").addClass("hidden").hide();
						me.applyCustFilter();
					},
					error: (err) => {
						restoreBtn();
						console.error("Save call failed", err);
						frappe.show_alert({ message: "Failed to log call.", indicator: "red" });
					}
				});
			};

			if (spName) {
				frappe.call({
					method: "renewal_module.custom_module.page.customer_list.customer_list.get_sales_person_details",
					args: { sales_person: spName },
					callback: (res) => {
						const details = res.message || {};
						saveCallDoc(details);
					},
					error: (err) => {
						restoreBtn();
						console.error("Get sales person details failed", err);
					}
				});
			} else {
				saveCallDoc({});
			}
		});

		// Save Appointment
		$(me.wrapper).on("click.cdD", "[data-action='save-appointment']", (e) => {
			const btn = e.currentTarget;
			if (btn.disabled) {
				console.warn("Save appointment in progress. Duplicate click ignored.");
				return;
			}
			const subject = $(me.wrapper).find("#cdApptSubject").val().trim();
			const scheduledTime = $(me.wrapper).find("#cdApptScheduledTime").val().trim();
			const custName = $(me.wrapper).find("#cdApptCustomerName").val().trim();
			const custPhone = $(me.wrapper).find("#cdApptCustomerPhone").val().trim();
			const custEmail = $(me.wrapper).find("#cdApptCustomerEmail").val().trim();
			const partSet = $(me.wrapper).find("#cdApptPartMenu").data("selected") || new Set();
			const participants = [...partSet].map(id => ({ user: id }));
			const details = $(me.wrapper).find("#cdApptDetails").val().trim();

			if (!subject) {
				frappe.show_alert({ message: "Subject is required.", indicator: "orange" });
				return;
			}
			if (!scheduledTime) {
				frappe.show_alert({ message: "Scheduled time is required.", indicator: "orange" });
				return;
			}

			btn.disabled = true;
			const originalText = btn.innerHTML;
			btn.innerHTML = `<i class="ti ti-loader spin"></i> Saving...`;

			const restoreBtn = () => {
				btn.disabled = false;
				btn.innerHTML = originalText;
			};

			frappe.call({
				method: "frappe.client.insert",
				args: {
					doc: {
						doctype: "Appointment",
						appointment_with: "Customer",
						party: customerId,
						subject: subject,
						customer_name: custName,
						customer_phone_number: custPhone,
						customer_email: custEmail,
						custom_participants: participants,
						customer_details: details,
						scheduled_time: scheduledTime.replace("T", " "),
						reference: "Customer",
						reference_to: customerId,
					}
				},
				callback: (r) => {
					restoreBtn();
					if (r.message) {
						const displayTime = scheduledTime
							? new Date(scheduledTime).toLocaleString("en-IN", {
								day: "2-digit", month: "short",
								hour: "2-digit", minute: "2-digit"
							}) : "";
						me.custDetailActivities.unshift({
							id: r.message.name,
							title: subject,
							type: "Appointment", tab: "appointments",
							owner: frappe.session.user,
							created: "Just now", status: "scheduled",
							meta: displayTime
						});
						me.injectCustDetailActivities();
						frappe.show_alert({ message: "Appointment scheduled!", indicator: "green" });
					}
					$(me.wrapper).find("#cdApptSubject, #cdApptScheduledTime, #cdApptCustomerPhone, #cdApptCustomerEmail").val("");
					$(me.wrapper).find("#cdInputAppointments").addClass("hidden").hide();
					$(me.wrapper).find("#cdApptDetails").val("");
					$(me.wrapper).find("#cdApptPartMenu").data("selected", new Set());
					$(me.wrapper).find("#cdApptPartChips").html("");
					$(me.wrapper).find("#cdApptPartLabel").text("Select participants…").css("color", "#9ca3af");
					me.applyCustFilter();
				},
				error: (err) => {
					restoreBtn();
					console.error("Save appointment failed", err);
					frappe.show_alert({ message: "Failed to schedule appointment.", indicator: "red" });
				}
			});
		});

		// Save Task
		$(me.wrapper).on("click.cdD", "[data-action='save-task']", (e) => {
			const btn = e.currentTarget;
			if (btn.disabled) {
				console.warn("Save task in progress. Duplicate click ignored.");
				return;
			}
			const subject = $(me.wrapper).find("#cdTaskSubject").val().trim();
			if (!subject) { frappe.show_alert({ message: "Subject is required.", indicator: "orange" }); return; }
			const priority = $(me.wrapper).find("#cdTaskPriority").val() || "Medium";
			const endRaw = $(me.wrapper).find("#cdTaskEndDate").val();
			const endVal = endRaw ? endRaw.replace("T", " ") + ":00" : "";
			const desc = $(me.wrapper).find("#cdTaskDescription").val().trim();
			const assignSet = $(me.wrapper).find("#cdTaskAssignMenu").data("selected") || new Set();
			const users = [...assignSet].map(id => ({ user: id }));

			btn.disabled = true;
			const originalText = btn.innerHTML;
			btn.innerHTML = `<i class="ti ti-loader spin"></i> Saving...`;

			const restoreBtn = () => {
				btn.disabled = false;
				btn.innerHTML = originalText;
			};

			frappe.call({
				method: "frappe.client.insert",
				args: {
					doc: {
						doctype: "Task",
						subject,
						priority,
						exp_end_date: endVal,
						description: desc,
						reference: "Customer",
						reference_to: customerId,
						custom_users: users,
						status: "Open",
					}
				},
				callback: (r) => {
					restoreBtn();
					if (r.message) {
						const today = frappe.datetime.get_today();
						const endDay = endVal ? endVal.slice(0, 10) : "";
						me.custDetailActivities.unshift({
							id: r.message.name, title: subject, type: "Task", tab: "tasks",
							owner: frappe.session.user, created: "Just now",
							status: (endDay && endDay >= today) ? "scheduled" : "completed",
							meta: [priority, endVal ? me.formatDate(endVal) : ""].filter(Boolean).join(" · "),
						});
						me.injectCustDetailActivities();
						frappe.show_alert({ message: "Task created!", indicator: "green" });
					}
					$(me.wrapper).find("#cdTaskSubject,#cdTaskEndDate,#cdTaskDescription").val("");
					$(me.wrapper).find("#cdTaskAssignMenu").data("selected", new Set());
					$(me.wrapper).find("#cdTaskAssignChips").html("");
					$(me.wrapper).find("#cdTaskAssignLabel").text("Select users…").css("color", "#9ca3af");
					$(me.wrapper).find("#cdInputTasks").addClass("hidden").hide();
					me.applyCustFilter();
				},
				error: (err) => {
					restoreBtn();
					console.error("Save task failed", err);
					frappe.show_alert({ message: "Failed to create task.", indicator: "red" });
				},
			});
		});

		// Save Comment
		$(me.wrapper).on("click.cdD", "[data-action='save-comment']", (e) => {
			const btn = e.currentTarget;
			if (btn.disabled) {
				console.warn("Save comment in progress. Duplicate click ignored.");
				return;
			}
			const $comment = $(me.wrapper).find("#cdCommentText");
			const raw = ($comment.val() || "").trim();
			if (!raw) return;

			// Convert "@Full Name" tokens into Frappe mention spans.
			const mentionMap = me._mentionMap || {};
			let html = frappe.utils.escape_html ? frappe.utils.escape_html(raw) : raw;
			Object.keys(mentionMap).forEach(nameKey => {
				const email = mentionMap[nameKey];
				const span = `<span class="mention" data-id="${email}" data-value="${frappe.utils.escape_html(nameKey)}" data-denotation-char="@">@${frappe.utils.escape_html(nameKey)}</span>`;
				html = html.split("@" + nameKey).join(span);
			});

			btn.disabled = true;
			const originalText = btn.innerHTML;
			btn.innerHTML = `<i class="ti ti-loader spin"></i> Posting...`;

			const restoreBtn = () => {
				btn.disabled = false;
				btn.innerHTML = originalText;
			};

			frappe.call({
				method: "frappe.desk.form.utils.add_comment",
				args: {
					reference_doctype: "Customer",
					reference_name: customerId,
					content: html,
					comment_email: frappe.session.user,
					comment_by: frappe.session.user_fullname || frappe.session.user,
					comment_type: "Comment",
				},
				callback: (r) => {
					restoreBtn();
					if (r.message) {
						me.custDetailActivities.unshift({
							id: r.message.name,
							title: raw,
							type: "Comment", tab: "comments",
							owner: frappe.session.user,
							created: "Just now", status: "completed", meta: ""
						});
						me.injectCustDetailActivities();
						frappe.show_alert({ message: "Comment posted!", indicator: "green" });
					}
					$comment.val("");
					me._mentionMap = {};
					$(me.wrapper).find("#cdMentionDropdown").addClass("hidden").hide();
					$(me.wrapper).find("#cdInputComments").addClass("hidden").hide();
					me.applyCustFilter();
				},
				error: (err) => {
					restoreBtn();
					console.error("Save comment failed", err);
					frappe.show_alert({ message: "Failed to post comment.", indicator: "red" });
				}
			});
		});

		// Save Email
		$(me.wrapper).on("click.cdD", "[data-action='save-email']", (e) => {
			const btn = e.currentTarget;
			if (btn.disabled) {
				console.warn("Save email in progress. Duplicate click ignored.");
				return;
			}
			const recipients = me.inline_email_to ? me.inline_email_to.get_value() : "";
			if (!recipients) { frappe.show_alert({ message: "No recipient selected.", indicator: "orange" }); return; }
			const cc = me.inline_email_cc ? me.inline_email_cc.get_value() : "";
			const bcc = me.inline_email_bcc ? me.inline_email_bcc.get_value() : "";
			const subject = $(me.wrapper).find("#cdEmailSubject").val().trim();
			if (!subject) { frappe.show_alert({ message: "Subject is required.", indicator: "orange" }); return; }
			const content = $(me.wrapper).find("#cdEmailMessage").val().trim();
			if (!content) { frappe.show_alert({ message: "Message body is required.", indicator: "orange" }); return; }

			const sendMeACopyVal = $(me.wrapper).find("#cdEmailSendCopy").is(":checked") ? 1 : 0;
			const attachments = me._inline_email_attachments || [];

			btn.disabled = true;
			const originalText = btn.innerHTML;
			btn.innerHTML = `<i class="ti ti-loader spin"></i> Sending...`;

			const restoreBtn = () => {
				btn.disabled = false;
				btn.innerHTML = originalText;
			};

			frappe.call({
				method: "renewal_module.custom_module.page.customer_list.customer_list.send_issue_email",
				args: {
					customer: customerId,
					recipients: recipients,
					cc: cc,
					bcc: bcc,
					subject: subject,
					content: content.replace(/\n/g, "<br>"),
					attachments: JSON.stringify(attachments),
					send_me_a_copy: sendMeACopyVal
				},
				freeze: true,
				freeze_message: "Sending email...",
				callback: (r) => {
					restoreBtn();
					if (!r.exc) {
						frappe.show_alert({ message: "Email sent successfully!", indicator: "green" });
						$(me.wrapper).find("#cdEmailSubject, #cdEmailMessage").val("");
						if (me.inline_email_to) me.inline_email_to.set_value("");
						if (me.inline_email_cc) me.inline_email_cc.set_value("");
						if (me.inline_email_bcc) me.inline_email_bcc.set_value("");
						me._inline_email_attachments = [];
						me.renderInlineAttachmentList();
						$(me.wrapper).find("#cdInputEmails").addClass("hidden").hide();
						me.fetchCustDetailActivities(customerId).then(() => {
							me.injectCustDetailActivities();
						});
					} else {
						frappe.show_alert({ message: "Failed to send email.", indicator: "red" });
					}
				},
				error: (err) => {
					restoreBtn();
					console.error("Save email failed", err);
					frappe.show_alert({ message: "Failed to send email.", indicator: "red" });
				}
			});
		});

		// Inline file upload button for emails composer
		$(me.wrapper).on("click.cdD", "#cdEmailUploadBtn", (e) => {
			e.preventDefault();
			new frappe.ui.FileUploader({
				allow_multiple: true,
				on_success(file) {
					if (!me._inline_email_attachments) me._inline_email_attachments = [];
					me._inline_email_attachments.push({
						file_url: file.file_url,
						file_name: file.file_name || file.name || null
					});
					me.renderInlineAttachmentList();
				}
			});
		});

		// Remove inline attachment from list
		$(me.wrapper).on("click.cdD", "a.remove-inline-att", function (e) {
			e.preventDefault();
			const idx = Number($(this).data("idx"));
			if (Number.isInteger(idx) && me._inline_email_attachments && me._inline_email_attachments[idx]) {
				me._inline_email_attachments.splice(idx, 1);
				me.renderInlineAttachmentList();
			}
		});

		// ── @-mention autocomplete for Comments ──
		$(me.wrapper).on("input.cdD keyup.cdD", "#cdCommentText", (e) => {
			if (!me._mentionMap) me._mentionMap = {};
			const $dd = $(me.wrapper).find("#cdMentionDropdown");
			const ta = e.currentTarget;
			const before = (ta.value || "").slice(0, ta.selectionStart);
			const m = before.match(/@([^\s@]*)$/);
			if (!m) { $dd.addClass("hidden").hide(); return; }
			const q = (m[1] || "").toLowerCase();

			const renderItems = (list) => {
				if (!list.length) { $dd.addClass("hidden").hide(); return; }
				$dd.html(list.slice(0, 8).map(u => {
					const initials = (u.label || "?").split(" ").map(w => w[0]).join("").substring(0, 2).toUpperCase();
					return `<div class="mention-item" data-email="${escapeHTML(u.email)}" data-name="${escapeHTML(u.label)}">
						<div class="mention-avatar">${escapeHTML(initials)}</div>
						<div><div class="mention-name">${escapeHTML(u.label)}</div><div class="mention-role">${escapeHTML(u.email)}</div></div>
					</div>`;
				}).join("")).removeClass("hidden").show();
			};

			const filterAndPaint = () => {
				const users = me._mentionUsers || [];
				const filtered = q ? users.filter(u => u.label.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) : users;
				renderItems(filtered);
			};

			if (me._mentionUsers) {
				filterAndPaint();
			} else {
				me._loadMentionUsers().then(() => {
					filterAndPaint();
				});
			}
		});

		// Pick a mention
		$(me.wrapper).on("click.cdD", "#cdMentionDropdown .mention-item", function (e) {
			e.preventDefault();
			e.stopPropagation();
			const $ta = $(me.wrapper).find("#cdCommentText");
			const $dd = $(me.wrapper).find("#cdMentionDropdown");
			const email = $(this).data("email");
			const name = $(this).data("name");
			if (!email || !name) { $dd.addClass("hidden").hide(); return; }
			const ta = $ta[0];
			const val = ta.value;
			const caret = ta.selectionStart;
			const before = val.slice(0, caret);
			const after = val.slice(caret);
			const newBefore = before.replace(/@([^\s@]*)$/, "@" + name + " ");
			ta.value = newBefore + after;
			if (!me._mentionMap) me._mentionMap = {};
			me._mentionMap[name] = email;
			$dd.addClass("hidden").hide();
			ta.focus();
			const pos = newBefore.length;
			ta.setSelectionRange(pos, pos);
		});

		// Hide dropdown on outside click
		$(window).off("click.cdMentionHide").on("click.cdMentionHide", (e) => {
			const $dd = $(me.wrapper).find("#cdMentionDropdown");
			if (!$dd.length || $dd.hasClass("hidden") || !$dd.is(":visible")) return;
			if (!$(e.target).closest("#cdMentionDropdown, #cdCommentText").length) {
				$dd.addClass("hidden").hide();
			}
		});
	}

	row(label, v, fieldname) {
		const k = fieldname || label.toLowerCase().replace(/ /g, "_");
		return `<div class="cust-sum-row"><span class="k">${escapeHTML(label)}</span><span class="v">${this.ed(v || "None", k)}</span></div>`;
	}

	renderMore() {
		const avail = Math.max(0, this.active.credit_limit - this.active.outstanding);

		const salesTeamRows = (this.active.salesTeam || []).map((s, idx) => {
			const name = escapeHTML(s.n || "Sales Person");

			let subItems = [];
			if (s.t) {
				subItems.push(`<span class="cust-contact-sub-item"><i class="ti ti-briefcase" style="font-size:13px"></i> ${escapeHTML(s.t)}</span>`);
			}
			if (s.email && s.email !== "—") {
				subItems.push(`<span class="cust-contact-sub-item click-to-copy" data-copy-text="${escapeHTML(s.email)}" title="Click to copy email"><i class="ti ti-mail" style="font-size:13px"></i> ${escapeHTML(s.email)}</span>`);
			}
			if (s.mobile && s.mobile !== "—") {
				subItems.push(`<span class="cust-contact-sub-item click-to-copy" data-copy-text="${escapeHTML(s.mobile)}" title="Click to copy phone number"><i class="ti ti-phone" style="font-size:13px"></i> ${escapeHTML(s.mobile)}</span>`);
			}

			const subHTML = subItems.length ? `<div class="cust-contact-flex-sub">${subItems.join('<span class="cust-contact-separator">|</span>')}</div>` : "";

			return `
				<div class="cust-sum-row d-flex justify-content-between align-items-start py-2" style="border-bottom: 1px solid var(--cust-line-soft);">
					<div class="d-flex flex-column" style="gap: 2px; flex: 1; min-width: 0;">
						<span class="v" style="font-weight:600; font-size:13.5px;">${name}</span>
						${subHTML}
					</div>
					<div class="d-flex align-items-center gap-2" style="flex-shrink: 0; margin-left: 12px; margin-top: 2px;">
						<span class="v" style="font-size:13px;">${s.pct}%</span>
						<button class="btn btn-xs btn-link text-muted edit-sales-member-btn" data-row-index="${idx}" style="padding:0; margin-left: 8px;"><i class="ti ti-pencil"></i></button>
					</div>
				</div>
			`;
		}).join("");
		document.getElementById("cd-more").innerHTML = `<div class="cust-more">
		<div class="cust-block">
			<div class="cust-block-head">
				<h3><i class="ti ti-users-group"></i>Sales team</h3>
				<button class="cust-add" id="cd-add-sales-member"><i class="ti ti-plus"></i></button>
			</div>
			<div id="sales-team-form-container" style="display: none; margin-bottom: 16px; padding: 16px; background: var(--cust-surface-2); border: 1px solid var(--cust-line); border-radius: 12px; box-shadow: var(--cust-shadow);"></div>
			<div class="sales-team-list">
				${salesTeamRows || '<p class="text-muted fs-sm mb-0">No sales team members added.</p>'}
			</div>
		</div>
		<div class="cust-block"><div class="cust-block-head"><h3><i class="ti ti-receipt-tax"></i>Taxes</h3></div>
			${this.row("GSTIN", this.active.gstin, "gstin")}${this.row("PAN", this.active.pan, "pan")}${this.row("Tax category", this.active.tax_category, "tax_category")}${this.row("Place of supply", this.active.territory, "territory")}</div>
		<div class="cust-block">
			<div class="cust-block-head"><h3><i class="ti ti-settings"></i>Settings</h3></div>
			<div class="cust-setting-item d-flex justify-content-between align-items-center py-2" style="border-bottom: 1px solid var(--cust-line-soft);">
				<span class="cust-setting-label" style="font-size:13px; color:var(--cust-ink-soft);">Allow Sales Invoice Creation Without Sales Order</span>
				<div class="cust-toggle ${this.active.so_required ? "" : "off"}" data-setting-field="so_required" style="cursor: pointer;"></div>
			</div>
			<div class="cust-setting-item d-flex justify-content-between align-items-center py-2" style="border-bottom: 1px solid var(--cust-line-soft);">
				<span class="cust-setting-label" style="font-size:13px; color:var(--cust-ink-soft);">Allow Sales Invoice Creation Without Delivery Note</span>
				<div class="cust-toggle ${this.active.dn_required ? "" : "off"}" data-setting-field="dn_required" style="cursor: pointer;"></div>
			</div>
			<div class="cust-setting-item d-flex justify-content-between align-items-center py-2" style="border-bottom: 1px solid var(--cust-line-soft);">
				<span class="cust-setting-label" style="font-size:13px; color:var(--cust-ink-soft);">Is Frozen</span>
				<div class="cust-toggle ${this.active.is_frozen ? "" : "off"}" data-setting-field="is_frozen" style="cursor: pointer;"></div>
			</div>
			<div class="cust-setting-item d-flex justify-content-between align-items-center py-2">
				<span class="cust-setting-label" style="font-size:13px; color:var(--cust-ink-soft);">Disabled</span>
				<div class="cust-toggle ${this.active.disabled ? "" : "off"}" data-setting-field="disabled" style="cursor: pointer;"></div>
			</div>
		</div>
		<div class="cust-block"><div class="cust-block-head"><h3><i class="ti ti-building-bank"></i>Accounts</h3></div>
			${this.row("Outstanding", INR(this.active.outstanding))}${this.row("Credit limit", INR(this.active.credit_limit))}${this.row("Available credit", INR(avail))}${this.row("Payment terms", "Net 30")}${this.row("Default currency", "INR · रु")}</div>
		</div>`;

		this.bindMoreEvents();
	}

	bindMoreEvents() {
		const moreContainer = document.getElementById("cd-more");
		if (!moreContainer) return;

		// 1. Add sales member
		const addBtn = moreContainer.querySelector("#cd-add-sales-member");
		if (addBtn) {
			addBtn.addEventListener("click", (e) => {
				e.preventDefault();
				this.openSalesTeamDialog();
			});
		}

		// 2. Edit sales member
		const editBtns = moreContainer.querySelectorAll(".edit-sales-member-btn");
		editBtns.forEach(btn => {
			btn.addEventListener("click", (e) => {
				e.preventDefault();
				const idx = parseInt(btn.dataset.rowIndex, 10);
				if (!Number.isNaN(idx)) {
					this.openSalesTeamDialog(idx);
				}
			});
		});

		// 3. Settings Toggles (Auto-save on toggle click)
		const settingToggles = moreContainer.querySelectorAll("[data-setting-field]");
		settingToggles.forEach(toggle => {
			toggle.addEventListener("click", (e) => {
				e.preventDefault();
				const field = toggle.dataset.settingField;
				const is_off = toggle.classList.contains("off");

				// Update UI state immediately
				toggle.classList.toggle("off", !is_off);

				// Update active data structure
				this.active[field] = is_off ? 1 : 0;

				// Save to database
				const values = {
					so_required: this.active.so_required || 0,
					dn_required: this.active.dn_required || 0,
					is_frozen: this.active.is_frozen || 0,
					disabled: this.active.disabled || 0
				};

				frappe.call({
					method: "renewal_module.custom_module.page.customer_list.customer_list.update_customer_settings",
					args: {
						customer_id: this.active.name,
						settings: JSON.stringify(values)
					},
					callback: (r) => {
						if (r && r.message) {
							// Sync state from server response
							const updated = r.message;
							this.active.so_required = updated.so_required || 0;
							this.active.dn_required = updated.dn_required || 0;
							this.active.is_frozen = updated.is_frozen || 0;
							this.active.disabled = updated.disabled || 0;
						}
						frappe.show_alert({ message: "Settings updated", indicator: "green" });
					},
					error: (err) => {
						console.error("Failed to update settings", err);
						// Revert toggle state on failure
						toggle.classList.toggle("off", is_off);
						this.active[field] = is_off ? 0 : 1;
						frappe.msgprint("Failed to update settings.");
					}
				});
			});
		});

		// 4. Click-to-copy for sales team email and mobile
		this.bindCopyEvents("cd-more");
	}

	openSalesTeamDialog(rowIndex = null) {
		const formContainer = document.getElementById("sales-team-form-container");
		if (!formContainer) return;

		const isEdit = Number.isInteger(rowIndex);
		const row = isEdit ? (this.active.salesTeam[rowIndex] || {}) : {};

		formContainer.style.display = "block";
		formContainer.innerHTML = `
			<h4 style="margin: 0 0 14px 0; font-weight: 700; font-size: 13.5px; color: var(--cust-primary); display: flex; align-items: center; justify-content: space-between;">
				<span><i class="ti ti-user-plus" style="font-size: 15px; margin-right: 4px;"></i>${isEdit ? "Edit Sales Member" : "Add Sales Member"}</span>
				<button type="button" class="btn btn-xs btn-link text-muted" id="close-sales-team-form" style="padding: 0; font-size: 16px; border: none; background: none; outline: none;"><i class="ti ti-x"></i></button>
			</h4>
			
			<div class="cust-review-grid" style="margin-bottom: 12px;">
				<div class="cust-field" style="margin: 0;">
					<label>Sales Person <span class="req">*</span></label>
					<div id="sales-member-link-field"></div>
				</div>
				<div class="cust-field" style="margin: 0;">
					<label>Team Name</label>
					<input type="text" id="sm-team-name" placeholder="e.g. Enterprise Sales" />
				</div>
			</div>
			
			<div class="cust-review-grid" style="margin-bottom: 12px;">
				<div class="cust-field" style="margin: 0;">
					<label>Email Address</label>
					<input type="email" id="sm-email-id" placeholder="email@company.com" />
				</div>
				<div class="cust-field" style="margin: 0;">
					<label>Mobile Number</label>
					<input type="text" id="sm-mobile-no" placeholder="Phone/Mobile" />
				</div>
			</div>
			
			<div class="cust-review-grid" style="margin-bottom: 4px; align-items: flex-end;">
				<div class="cust-field" style="margin: 0;">
					<label>Allocated Percentage (%)</label>
					<input type="number" id="sm-allocated-percentage" value="100" min="0" max="100" />
				</div>
				<div class="cust-field" style="display: flex; justify-content: flex-end; gap: 8px; margin: 0;">
					<button type="button" class="cust-btn cust-btn-ghost" id="cancel-sales-team-form" style="height: 40px; padding: 0 16px; font-size: 13px;">Cancel</button>
					<button type="button" class="cust-btn" id="save-sales-team-form" style="height: 40px; padding: 0 16px; font-size: 13px;"><i class="ti ti-check" style="margin-right: 4px;"></i>Save Member</button>
				</div>
			</div>
		`;

		// Instantiate the Sales Person Link autocomplete control
		const salesPersonControl = frappe.ui.form.make_control({
			parent: document.getElementById("sales-member-link-field"),
			df: {
				fieldtype: "Link",
				options: "Sales Person",
				fieldname: "sales_person",
				ignore_user_permissions: 1
			},
			only_input: true,
			render_input: true
		});

		salesPersonControl.refresh();
		if (row.n) {
			salesPersonControl.set_value(row.n);
		}

		// Populate other fields
		document.getElementById("sm-team-name").value = row.t || "";
		document.getElementById("sm-email-id").value = row.email || "";
		document.getElementById("sm-mobile-no").value = row.mobile || "";
		document.getElementById("sm-allocated-percentage").value = row.pct ?? 100;

		// Fetch details on change
		const fetchDetails = () => {
			const sp = salesPersonControl.get_value();
			if (sp) {
				frappe.call({
					method: "renewal_module.custom_module.page.customer_list.customer_list.get_sales_person_details",
					args: { sales_person: sp },
					callback: (r) => {
						if (r && r.message) {
							document.getElementById("sm-team-name").value = r.message.team_name || "";
							document.getElementById("sm-email-id").value = r.message.email || "";
							document.getElementById("sm-mobile-no").value = r.message.mobile || "";
						}
					}
				});
			}
		};

		// Assign handlers for selection change
		salesPersonControl.df.onchange = fetchDetails;
		salesPersonControl.on_change = fetchDetails;

		// Attach DOM change listener as a reliable backup
		setTimeout(() => {
			const inputEl = document.querySelector("#sales-member-link-field input");
			if (inputEl) {
				inputEl.addEventListener("change", fetchDetails);
				inputEl.addEventListener("blur", fetchDetails);
			}
		}, 100);

		// Scroll to form smoothly
		formContainer.scrollIntoView({ behavior: "smooth", block: "nearest" });

		// Cancel event
		const closeForm = () => {
			formContainer.innerHTML = "";
			formContainer.style.display = "none";
		};
		document.getElementById("close-sales-team-form").addEventListener("click", closeForm);
		document.getElementById("cancel-sales-team-form").addEventListener("click", closeForm);

		// Save event
		document.getElementById("save-sales-team-form").addEventListener("click", () => {
			const saveBtn = document.getElementById("save-sales-team-form");
			if (saveBtn && saveBtn.disabled) {
				console.warn("Save sales team member in progress. Duplicate click ignored.");
				return;
			}
			const salesPerson = salesPersonControl.get_value();
			if (!salesPerson) {
				frappe.msgprint("Sales Person is required.");
				return;
			}
			const teamName = document.getElementById("sm-team-name").value.trim();
			const emailId = document.getElementById("sm-email-id").value.trim();
			const mobileNo = document.getElementById("sm-mobile-no").value.trim();
			const allocatedVal = document.getElementById("sm-allocated-percentage").value;
			const allocated = parseFloat(allocatedVal);

			if (!Number.isFinite(allocated) || allocated < 0 || allocated > 100) {
				frappe.msgprint("Allocated Percentage must be between 0 and 100.");
				return;
			}

			// Validate email format if entered
			if (emailId) {
				const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
				if (!emailRegex.test(emailId)) {
					frappe.msgprint("Please enter a valid email address.");
					return;
				}
			}

			// Validate mobile number format if entered
			if (mobileNo) {
				const formatRegex = /^\+?[0-9\s\-()]+$/;
				if (!formatRegex.test(mobileNo)) {
					frappe.msgprint(__("Mobile number contains invalid characters. Only digits, spaces, hyphens, parentheses, and a leading + are allowed."));
					return;
				}

				let cleanPhone = mobileNo.replace(/\D/g, "");
				if (cleanPhone.startsWith("91") && cleanPhone.length === 12) {
					cleanPhone = cleanPhone.substring(2);
				} else if (cleanPhone.startsWith("1") && cleanPhone.length === 11) {
					cleanPhone = cleanPhone.substring(1);
				}

				if (cleanPhone.length !== 10) {
					frappe.msgprint(__("Mobile number must be exactly 10 digits."));
					return;
				}
			}

			const updatedRow = {
				name: row.name || "",
				sales_person: salesPerson,
				team_name: teamName,
				email_id: emailId,
				mobile_no: mobileNo,
				allocated_percentage: allocated
			};

			let updatedSalesTeam = [];
			if (isEdit) {
				updatedSalesTeam = this.active.salesTeam.map((item, idx) =>
					idx === rowIndex ? updatedRow : {
						name: item.name || "",
						sales_person: item.n,
						team_name: item.t,
						email_id: item.email,
						mobile_no: item.mobile,
						allocated_percentage: item.pct
					}
				);
			} else {
				updatedSalesTeam = this.active.salesTeam.map(item => ({
					name: item.name || "",
					sales_person: item.n,
					team_name: item.t,
					email_id: item.email,
					mobile_no: item.mobile,
					allocated_percentage: item.pct
				}));
				updatedSalesTeam.push(updatedRow);
			}

			const mockDialog = {
				hide: () => {
					closeForm();
				}
			};

			this.saveSalesTeam(updatedSalesTeam, mockDialog);
		});
	}

	saveSalesTeam(salesTeam, dialog) {
		const customerId = this.active.name;
		const saveBtn = document.getElementById("save-sales-team-form");
		if (saveBtn) {
			saveBtn.disabled = true;
			saveBtn.innerHTML = `<i class="ti ti-loader spin"></i> Saving...`;
		}

		const restoreBtn = () => {
			if (saveBtn) {
				saveBtn.disabled = false;
				saveBtn.innerHTML = `<i class="ti ti-check" style="margin-right: 4px;"></i>Save Member`;
			}
		};

		if (customerId.startsWith("CUST-000")) {
			this.active.salesTeam = salesTeam.map(s => ({
				n: s.sales_person || s.sales_team,
				pct: s.allocated_percentage || 0,
				t: s.team_name || "",
				mobile: s.mobile_no || "",
				email: s.email_id || "",
				name: s.name || ""
			}));
			this.renderMore();
			restoreBtn();
			if (dialog) dialog.hide();
			frappe.show_alert({ message: "Sales team updated (Mock)", indicator: "green" });
			return;
		}
		frappe.call({
			method: "renewal_module.custom_module.page.customer_list.customer_list.update_customer_sales_team",
			args: {
				customer_id: customerId,
				sales_team: JSON.stringify(salesTeam || [])
			},
			callback: (r) => {
				restoreBtn();
				const updated = r && r.message && Array.isArray(r.message.sales_team)
					? r.message.sales_team
					: salesTeam;

				this.active.salesTeam = updated.map(s => ({
					n: s.sales_person || s.sales_team,
					pct: s.allocated_percentage || 0,
					t: s.team_name || "",
					mobile: s.mobile_no || "",
					email: s.email_id || "",
					name: s.name || ""
				}));

				this.renderMore();
				if (dialog) dialog.hide();
				frappe.show_alert({ message: "Sales team updated", indicator: "green" });
			},
			error: (err) => {
				restoreBtn();
				console.error("Sales team update failed", err);
				frappe.msgprint("Failed to update sales team.");
			}
		});
	}

	paneHTML(i) {
		switch (i) {
			case 0:
				return `
				<div class="cust-field"><div id="w-customer-name-field"></div></div>
				<div class="cust-field-row">
					<div class="cust-field"><div id="w-customer-status-field"></div></div>
					<div class="cust-field"><div id="w-customer-type-field"></div></div>
				</div>
				<div class="cust-field-row">
					<div class="cust-field"><div id="w-territory-field"></div></div>
					<div class="cust-field"><div id="w-account-manager-field"></div></div>
				</div>`;
			case 1:
				return `
				<div class="cust-field-row">
					<div class="cust-field"><div id="w-industry-field"></div></div>
					<div class="cust-field"><div id="w-employees-field"></div></div>
				</div>
				<div class="cust-field-row">
					<div class="cust-field"><div id="w-customer-group-field"></div></div>
					<div class="cust-field"><div id="w-member-of-field"></div></div>
				</div>`;
			case 2:
				return `
				<div class="cust-field-row">
					<div class="cust-field"><div id="w-gstin-field"></div></div>
					<div class="cust-field"><div id="w-gst-category-field"></div></div>
				</div>
				<div class="cust-field-row">
					<div class="cust-field"><div id="w-pan-field"></div></div>
					<div class="cust-field"><div id="w-tax-category-field"></div></div>
				</div>`;
			case 3:
				return `
				<div class="cust-field-row">
					<div class="cust-field"><div id="w-phone-number-field"></div></div>
					<div class="cust-field" style="margin-top: 15px;"><div id="w-verified-phone-field"></div></div>
				</div>
				<div class="cust-field-row">
					<div class="cust-field"><div id="w-website-field"></div></div>
					<div class="cust-field"><div id="w-customer-linked-in-field"></div></div>
				</div>
				<div class="cust-field"><div id="w-mxrecord-field"></div></div>`;
			case 4:
				return `
				<div class="cust-review-pane" style="max-height: 400px; overflow-y: auto; padding-right: 8px;">
					<div class="cust-block-head" style="margin-bottom: 12px; border-bottom: 1px solid var(--cust-line);">
						<h3 style="margin: 0; font-size: 16px; font-weight: 700;"><i class="ti ti-eye" style="margin-right: 6px;"></i>Review Customer Details</h3>
					</div>
					<div class="cust-review-grid" style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px 24px;">
						<div class="cust-sum-row"><span class="k">Customer Name</span><span class="v">${escapeHTML(this.wizData.customer_name || "—")}</span></div>
						<div class="cust-sum-row"><span class="k">Customer Status</span><span class="v">${escapeHTML(this.wizData.customer_status || "Enabled")}</span></div>
						<div class="cust-sum-row"><span class="k">Customer Type</span><span class="v">${escapeHTML(this.wizData.customer_type || "—")}</span></div>
						<div class="cust-sum-row"><span class="k">Territory</span><span class="v">${escapeHTML(this.wizData.territory || "—")}</span></div>
						<div class="cust-sum-row"><span class="k">Account Manager</span><span class="v">${escapeHTML(this.wizData.account_manager || "—")}</span></div>
						<div class="cust-sum-row"><span class="k">Industry</span><span class="v">${escapeHTML(this.wizData.industry || "—")}</span></div>
						<div class="cust-sum-row"><span class="k">Employees</span><span class="v">${escapeHTML(this.wizData.employees || "—")}</span></div>
						<div class="cust-sum-row"><span class="k">Customer Group</span><span class="v">${escapeHTML(this.wizData.customer_group || "—")}</span></div>
						<div class="cust-sum-row"><span class="k">Member Of</span><span class="v">${escapeHTML(this.wizData.member_of || "—")}</span></div>
						<div class="cust-sum-row"><span class="k">GSTIN / UIN</span><span class="v">${escapeHTML(this.wizData.gstin || "—")}</span></div>
						<div class="cust-sum-row"><span class="k">GST Category</span><span class="v">${escapeHTML(this.wizData.gst_category || "—")}</span></div>
						<div class="cust-sum-row"><span class="k">PAN</span><span class="v">${escapeHTML(this.wizData.pan || "—")}</span></div>
						<div class="cust-sum-row"><span class="k">Tax Category</span><span class="v">${escapeHTML(this.wizData.tax_category || "—")}</span></div>
						<div class="cust-sum-row"><span class="k">Phone</span><span class="v">${escapeHTML(this.wizData.custom_phone_number || "—")}</span></div>
						<div class="cust-sum-row"><span class="k">Website</span><span class="v">${escapeHTML(this.wizData.website || "—")}</span></div>
					</div>
				</div>`;
		}
	}

	renderWiz() {
		document.getElementById("cust-stepper").innerHTML = STEPS.map((s, i) => `<div class="cust-step ${i < this.wizStep ? "done" : ""} ${i === this.wizStep ? "active" : ""}">
		<div class="cust-step-dot">${i < this.wizStep ? '<i class="ti ti-check"></i>' : i + 1}</div><div class="cust-step-lbl">${escapeHTML(s)}</div></div>`).join("");
		document.getElementById("cust-wiz-body").innerHTML = this.paneHTML(this.wizStep);
		document.getElementById("cust-wiz-stepn").textContent = `Step ${this.wizStep + 1} of ${STEPS.length}`;
		document.getElementById("cust-wiz-prev").style.visibility = this.wizStep === 0 ? "hidden" : "visible";
		document.getElementById("cust-wiz-next").innerHTML = this.wizStep === STEPS.length - 1 ? 'Create customer<i class="ti ti-check"></i>' : 'Continue<i class="ti ti-chevron-right"></i>';

		this.initStepControls(this.wizStep);
	}

	initStepControls(step) {
		this.stepControls = {};

		const statusFieldname = frappe.meta.has_field("Customer", "custom_customer_status")
			? "custom_customer_status"
			: (frappe.meta.has_field("Customer", "customer_status") ? "customer_status" : "custom_customer_status");
		const statusDf = frappe.meta.get_docfield("Customer", statusFieldname);
		const statusOptions = (statusDf && statusDf.options) ? statusDf.options : "\nDuplicate\nEnabled\nDisabled";
		const customerTypeDf = frappe.meta.get_docfield("Customer", "customer_type");
		const customerTypeOptions = (customerTypeDf && customerTypeDf.options) ? customerTypeDf.options : "\nIndividual\nCompany\nPartner";
		const gstCategoryDf = frappe.meta.get_docfield("Customer", "gst_category");
		const gstCategoryOptions = (gstCategoryDf && gstCategoryDf.options) ? gstCategoryDf.options : "\nRegistered Regular\nRegistered Composition\nUnregistered\nSEZ\nOverseas\nDeemed Export\nUIN Holders\nTax Deductor";

		if (step === 0) {
			this.stepControls.customer_name = frappe.ui.form.make_control({
				parent: document.getElementById("w-customer-name-field"),
				df: { fieldtype: "Data", reqd: 1, label: "Customer Name", fieldname: "customer_name" },
				render_input: true
			});
			this.stepControls.customer_name.refresh();
			this.stepControls.customer_name.set_value(this.wizData.customer_name || "");

			this.stepControls.customer_status = frappe.ui.form.make_control({
				parent: document.getElementById("w-customer-status-field"),
				df: {
					fieldtype: "Select",
					options: statusOptions,
					label: "Customer Status",
					default: (statusDf && statusDf.default) ? statusDf.default : "Enabled",
					fieldname: statusFieldname
				},
				render_input: true
			});
			this.stepControls.customer_status.refresh();
			this.stepControls.customer_status.set_value(this.wizData.customer_status || "Enabled");

			this.stepControls.customer_type = frappe.ui.form.make_control({
				parent: document.getElementById("w-customer-type-field"),
				df: {
					fieldtype: "Select",
					options: customerTypeOptions,
					label: "Customer Type",
					reqd: 1,
					default: "Company",
					fieldname: "customer_type"
				},
				render_input: true
			});
			this.stepControls.customer_type.refresh();
			this.stepControls.customer_type.set_value(this.wizData.customer_type || "Company");

			this.stepControls.territory = frappe.ui.form.make_control({
				parent: document.getElementById("w-territory-field"),
				df: {
					fieldtype: "Link",
					options: "Territory",
					label: "Territory",
					reqd: 1,
					fieldname: "territory"
				},
				render_input: true
			});
			this.stepControls.territory.refresh();
			this.stepControls.territory.set_value(this.wizData.territory || "");

			this.stepControls.account_manager = frappe.ui.form.make_control({
				parent: document.getElementById("w-account-manager-field"),
				df: {
					fieldtype: "Link",
					options: "User",
					label: "Account Manager",
					reqd: 1,
					fieldname: "account_manager"
				},
				render_input: true
			});
			this.stepControls.account_manager.refresh();
			this.stepControls.account_manager.set_value(this.wizData.account_manager || frappe.session.user || "");
		}

		else if (step === 1) {
			this.stepControls.industry = frappe.ui.form.make_control({
				parent: document.getElementById("w-industry-field"),
				df: {
					fieldtype: "Link",
					options: "Industry Type",
					label: "Industry",
					reqd: 1,
					fieldname: "industry"
				},
				render_input: true
			});
			this.stepControls.industry.refresh();
			this.stepControls.industry.set_value(this.wizData.industry || "");

			this.stepControls.employees = frappe.ui.form.make_control({
				parent: document.getElementById("w-employees-field"),
				df: {
					fieldtype: "Int",
					label: "Employees",
					reqd: 1,
					fieldname: "employees"
				},
				render_input: true
			});
			this.stepControls.employees.refresh();
			this.stepControls.employees.set_value(this.wizData.employees || "");

			this.stepControls.customer_group = frappe.ui.form.make_control({
				parent: document.getElementById("w-customer-group-field"),
				df: {
					fieldtype: "Link",
					options: "Customer Group",
					label: "Customer Group",
					fieldname: "customer_group"
				},
				render_input: true
			});
			this.stepControls.customer_group.refresh();
			this.stepControls.customer_group.set_value(this.wizData.customer_group || "");

			this.stepControls.member_of = frappe.ui.form.make_control({
				parent: document.getElementById("w-member-of-field"),
				df: {
					fieldtype: "Link",
					options: "Customer",
					label: "Member Of",
					fieldname: "member_of"
				},
				render_input: true
			});
			this.stepControls.member_of.refresh();
			this.stepControls.member_of.set_value(this.wizData.member_of || "");
		}

		else if (step === 2) {
			this.stepControls.gstin = frappe.ui.form.make_control({
				parent: document.getElementById("w-gstin-field"),
				df: {
					fieldtype: "Data",
					label: "GSTIN / UIN",
					fieldname: "gstin"
				},
				render_input: true
			});
			this.stepControls.gstin.refresh();
			this.stepControls.gstin.set_value(this.wizData.gstin || "");

			this.stepControls.gst_category = frappe.ui.form.make_control({
				parent: document.getElementById("w-gst-category-field"),
				df: {
					fieldtype: "Select",
					options: gstCategoryOptions,
					label: "GST Category",
					fieldname: "gst_category"
				},
				render_input: true
			});
			this.stepControls.gst_category.refresh();
			this.stepControls.gst_category.set_value(this.wizData.gst_category || "");

			this.stepControls.pan = frappe.ui.form.make_control({
				parent: document.getElementById("w-pan-field"),
				df: {
					fieldtype: "Data",
					label: "PAN",
					fieldname: "pan"
				},
				render_input: true
			});
			this.stepControls.pan.refresh();
			this.stepControls.pan.set_value(this.wizData.pan || "");

			this.stepControls.tax_category = frappe.ui.form.make_control({
				parent: document.getElementById("w-tax-category-field"),
				df: {
					fieldtype: "Link",
					options: "Tax Category",
					label: "Tax Category",
					fieldname: "tax_category"
				},
				render_input: true
			});
			this.stepControls.tax_category.refresh();
			this.stepControls.tax_category.set_value(this.wizData.tax_category || "");
		}

		else if (step === 3) {
			this.stepControls.custom_phone_number = frappe.ui.form.make_control({
				parent: document.getElementById("w-phone-number-field"),
				df: {
					fieldtype: "Data",
					label: "Phone",
					fieldname: "custom_phone_number"
				},
				render_input: true
			});
			this.stepControls.custom_phone_number.refresh();
			this.stepControls.custom_phone_number.set_value(this.wizData.custom_phone_number || "");

			this.stepControls.custom_verified = frappe.ui.form.make_control({
				parent: document.getElementById("w-verified-phone-field"),
				df: {
					fieldtype: "Check",
					label: "Verified",
					fieldname: "custom_verified"
				},
				render_input: true
			});
			this.stepControls.custom_verified.refresh();
			this.stepControls.custom_verified.set_value(this.wizData.custom_verified || 0);

			this.stepControls.website = frappe.ui.form.make_control({
				parent: document.getElementById("w-website-field"),
				df: {
					fieldtype: "Data",
					label: "Website",
					fieldname: "website"
				},
				render_input: true
			});
			this.stepControls.website.refresh();
			this.stepControls.website.set_value(this.wizData.website || "");

			this.stepControls.custom_linked_in = frappe.ui.form.make_control({
				parent: document.getElementById("w-customer-linked-in-field"),
				df: {
					fieldtype: "Data",
					label: "LinkedIn",
					fieldname: "custom_linked_in"
				},
				render_input: true
			});
			this.stepControls.custom_linked_in.refresh();
			this.stepControls.custom_linked_in.set_value(this.wizData.custom_linked_in || "");

			this.stepControls.mx_record = frappe.ui.form.make_control({
				parent: document.getElementById("w-mxrecord-field"),
				df: {
					fieldtype: "Data",
					label: "MX Record",
					fieldname: "mx_record"
				},
				render_input: true
			});
			this.stepControls.mx_record.refresh();
			this.stepControls.mx_record.set_value(this.wizData.mx_record || "");
		}
	}

	captureStep() {
		if (!this.stepControls) return;
		Object.keys(this.stepControls).forEach(fieldname => {
			const ctrl = this.stepControls[fieldname];
			if (ctrl && typeof ctrl.get_value === "function") {
				this.wizData[fieldname] = ctrl.get_value();
			}
		});
	}

	async openWiz() {
		this.wizStep = 0;
		this.wizData = {
			account_manager: frappe.session.user || ""
		};

		frappe.dom.freeze(__("Loading Form Metadata..."));
		await frappe.model.with_doctype("Customer");
		frappe.dom.unfreeze();

		this.renderWiz();
		document.getElementById("cust-wiz-view").classList.add("is-on");
	}

	closeWiz() {
		this.stepControls = {};
		this.wizData = {};
		document.getElementById("cust-wiz-view").classList.remove("is-on");
	}

	renderDetailAddresses() {
		const billingHtml = this.active.addresses
			.filter(a => a.address_type === "Billing" || a.is_primary_address)
			.map(a => {
				let tagsHtml = "";
				if (a.is_primary_address) {
					tagsHtml += `<span class="cust-tag status-open" style="margin-left: 6px;">Primary</span>`;
				}
				return `
				<div class="cust-line-item cust-address-row" data-id="${escapeHTML(a.id || "")}">
					<div class="cust-li-ico" style="background: #eff6ff; border: 1px solid #dbeafe; color: #2563eb;"><i class="ti ti-map-pin"></i></div>
					<div class="cust-li-body">
						<div class="cust-li-title">
							
							${a.address_title ? `<span class="cust-address-title" style="color: var(--cust-ink-soft); font-size: 12px;">${escapeHTML(a.address_title)}</span>` : ""}
							${tagsHtml}
							<button class="btn btn-link p-0 ms-2 edit-address-btn" data-action="edit-address" data-id="${escapeHTML(a.id || "")}" title="Edit Address" style="border: none; background: none; cursor: pointer;"><i class="ti ti-pencil" style="font-size:12px"></i></button>
						</div>
						<div class="cust-li-sub" style="display: flex; flex-direction: column; gap: 2px; margin-top: 4px;">
							${a.address_line1 ? `<span>${escapeHTML(a.address_line1)}</span>` : ""}
							${a.address_line2 ? `<span>${escapeHTML(a.address_line2)}</span>` : ""}
							${(a.city || a.state || a.pincode) ? `<span>${[a.city, a.state, a.pincode].filter(Boolean).map(escapeHTML).join(", ")}</span>` : ""}
							${(a.country || a.gstin) ? `<span style="display: inline-flex; align-items: center; gap: 8px; flex-wrap: wrap;">${a.country ? `<span>${escapeHTML(a.country)}</span>` : ""}${a.gstin ? `<span style="display: inline-flex; align-items: center; gap: 4px; font-size: 11px; color: var(--cust-ink-soft); background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 4px; padding: 2px 7px;"><i class="ti ti-receipt-tax" style="font-size: 10px;"></i>GSTIN: ${escapeHTML(a.gstin)}</span>` : ""}</span>` : ""}
						</div>
					</div>
				</div>`;
			}).join("");

		const shippingHtml = this.active.addresses
			.filter(a => a.address_type === "Shipping" || a.is_shipping_address)
			.map(a => {
				let tagsHtml = "";
				if (a.is_primary_address) {
					tagsHtml += `<span class="cust-tag status-open" style="margin-left: 6px;">Primary</span>`;
				}
				return `
				<div class="cust-line-item cust-address-row" data-id="${escapeHTML(a.id || "")}">
					<div class="cust-li-ico" style="background: #faf5ff; border: 1px solid #f3e8ff; color: #9333ea;"><i class="ti ti-map-pin"></i></div>
					<div class="cust-li-body">
						<div class="cust-li-title">
							${a.address_title ? `<span class="cust-address-title" style="color: var(--cust-ink-soft); font-size: 12px;">${escapeHTML(a.address_title)}</span>` : ""}
							${tagsHtml}
							<button class="btn btn-link p-0 ms-2 edit-address-btn" data-action="edit-address" data-id="${escapeHTML(a.id || "")}" title="Edit Address" style="border: none; background: none; cursor: pointer;"><i class="ti ti-pencil" style="font-size:12px"></i></button>
						</div>
						<div class="cust-li-sub" style="display: flex; flex-direction: column; gap: 2px; margin-top: 4px;">
							${a.address_line1 ? `<span>${escapeHTML(a.address_line1)}</span>` : ""}
							${a.address_line2 ? `<span>${escapeHTML(a.address_line2)}</span>` : ""}
							${(a.city || a.state || a.pincode) ? `<span>${[a.city, a.state, a.pincode].filter(Boolean).map(escapeHTML).join(", ")}</span>` : ""}
							${(a.country || a.gstin) ? `<span style="display: inline-flex; align-items: center; gap: 8px; flex-wrap: wrap;">${a.country ? `<span>${escapeHTML(a.country)}</span>` : ""}${a.gstin ? `<span style="display: inline-flex; align-items: center; gap: 4px; font-size: 11px; color: var(--cust-ink-soft); background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 4px; padding: 2px 7px;"><i class="ti ti-receipt-tax" style="font-size: 10px;"></i>GSTIN: ${escapeHTML(a.gstin)}</span>` : ""}</span>` : ""}
						</div>
					</div>
				</div>`;

			}).join("");

		const otherHtml = this.active.addresses
			.filter(a => a.address_type !== "Billing" && !a.is_primary_address && a.address_type !== "Shipping" && !a.is_shipping_address)
			.map(a => {
				return `
				<div class="cust-line-item cust-address-row" data-id="${escapeHTML(a.id || "")}">
					<div class="cust-li-ico" style="background: #f8fafc; border: 1px solid #e2e8f0; color: #64748b;"><i class="ti ti-map-pin"></i></div>
					<div class="cust-li-body">
						<div class="cust-li-title">
							${a.address_title ? `<span class="cust-address-title" style="color: var(--cust-ink-soft); font-size: 12px;">${escapeHTML(a.address_title)}</span>` : ""}
							<button class="btn btn-link p-0 ms-2 edit-address-btn" data-action="edit-address" data-id="${escapeHTML(a.id || "")}" title="Edit Address" style="border: none; background: none; cursor: pointer;"><i class="ti ti-pencil" style="font-size:12px"></i></button>
						</div>
						<div class="cust-li-sub" style="display: flex; flex-direction: column; gap: 2px; margin-top: 4px;">
							${a.address_line1 ? `<span>${escapeHTML(a.address_line1)}</span>` : ""}
							${a.address_line2 ? `<span>${escapeHTML(a.address_line2)}</span>` : ""}
							${(a.city || a.state || a.pincode) ? `<span>${[a.city, a.state, a.pincode].filter(Boolean).map(escapeHTML).join(", ")}</span>` : ""}
							${(a.country || a.gstin) ? `<span style="display: inline-flex; align-items: center; gap: 8px; flex-wrap: wrap;">${a.country ? `<span>${escapeHTML(a.country)}</span>` : ""}${a.gstin ? `<span style="display: inline-flex; align-items: center; gap: 4px; font-size: 11px; color: var(--cust-ink-soft); background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 4px; padding: 2px 7px;"><i class="ti ti-receipt-tax" style="font-size: 10px;"></i>GSTIN: ${escapeHTML(a.gstin)}</span>` : ""}</span>` : ""}
						</div>
					</div>
				</div>`;
			}).join("");

		let combinedHtml = "";
		let mainGridHtml = "";

		if (billingHtml) {
			mainGridHtml += `
			<div class="cust-address-group" style="margin-bottom: 20px;">
				<div class="cust-address-group-title" style="font-weight: 700; margin-bottom: 12px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 6px; background: #eff6ff; color: #1e40af; border: 1px solid #bfdbfe;">
					<i class="ti ti-receipt" style="font-size: 13px;"></i> Billing Address
				</div>
				${billingHtml}
			</div>`;
		}
		if (shippingHtml) {
			mainGridHtml += `
			<div class="cust-address-group" style="margin-bottom: 20px;">
				<div class="cust-address-group-title" style="font-weight: 700; margin-bottom: 12px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 6px; background: #faf5ff; color: #6b21a8; border: 1px solid #e9d5ff;">
					<i class="ti ti-truck" style="font-size: 13px;"></i> Shipping Address
				</div>
				${shippingHtml}
			</div>`;
		}

		if (mainGridHtml) {
			combinedHtml += `<div class="cust-address-grid">${mainGridHtml}</div>`;
		}

		if (otherHtml) {
			combinedHtml += `
			<div class="cust-address-group" style="margin-bottom: 20px;">
				<div class="cust-address-group-title" style="font-weight: 700; margin-bottom: 12px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 6px; background: #f1f5f9; color: #334155; border: 1px solid #e2e8f0;">
					<i class="ti ti-map-pin" style="font-size: 13px;"></i> Other Address
				</div>
				${otherHtml}
			</div>`;
		}
		if (!combinedHtml) {
			combinedHtml = `<p class="cust-hint">No addresses found.</p>`;
		}
		document.getElementById("cd-addresses").innerHTML = combinedHtml;
	}

	renderContactsList() {
		const contactsContainer = document.getElementById("cd-contacts");
		if (!contactsContainer) return;
		const _portalEmails = new Set((this.active.portalUsers || []).map(u => u.e));

		let contacts = this.active.contacts || [];

		// Apply search filter if query is present
		const searchInput = document.getElementById("cd-contacts-search");
		const query = searchInput ? searchInput.value.toLowerCase().trim() : "";
		if (query) {
			contacts = contacts.filter(c => {
				const name = (c.n || "").toLowerCase();
				const email = (c.e || "").toLowerCase();
				const phone = (c.p || "").toLowerCase();
				const company = (c.company_name || "").toLowerCase();
				const designation = (c.designation || "").toLowerCase();

				let city = "";
				if (c.address) {
					const selectedAddr = (this.active.addresses || []).find(a => a.id === c.address);
					if (selectedAddr && selectedAddr.city) {
						city = selectedAddr.city.toLowerCase();
					}
				}

				return name.includes(query) ||
					email.includes(query) ||
					phone.includes(query) ||
					company.includes(query) ||
					designation.includes(query) ||
					city.includes(query);
			});
		}

		if (!contacts.length) {
			contactsContainer.innerHTML = `<p class="cust-hint">${query ? "No matching contacts found." : "No contacts found."}</p>`;
			return;
		}

		// Group contacts by address city (empty or missing address is grouped under "Others")
		const groups = {};
		contacts.forEach(c => {
			let city = "";
			if (c.address) {
				const selectedAddr = (this.active.addresses || []).find(a => a.id === c.address);
				if (selectedAddr && selectedAddr.city) {
					city = selectedAddr.city.trim();
				}
			}
			if (!groups[city]) {
				groups[city] = [];
			}
			groups[city].push(c);
		});

		// Sort cities so that "Others" (empty string) comes last
		const sortedLocations = Object.keys(groups).sort((a, b) => {
			if (!a) return 1;
			if (!b) return -1;
			return a.localeCompare(b);
		});

		let combinedHtml = "";

		sortedLocations.forEach(loc => {
			const groupContacts = groups[loc];
			const groupHeader = loc
				? `<div class="cust-location-group-header" style="margin-top: 16px; margin-bottom: 8px; padding-bottom: 4px; border-bottom: 1.5px solid var(--cust-primary); display: flex; align-items: center; gap: 6px;"><i class="ti ti-map-pin" style="color: var(--cust-primary); font-size: 15px;"></i> <strong style="font-size: 13.5px; color: var(--cust-primary);">${escapeHTML(loc)}</strong> <span style="font-size: 11px; background: var(--cust-primary-soft); color: var(--cust-primary); padding: 2px 6px; border-radius: 12px; font-weight: 700; margin-left: auto;">${groupContacts.length}</span></div>`
				: `<div class="cust-location-group-header" style="margin-top: 16px; margin-bottom: 8px; padding-bottom: 4px; border-bottom: 1px solid var(--cust-line); display: flex; align-items: center; gap: 6px;"><i class="ti ti-users" style="color: var(--cust-ink-soft); font-size: 15px;"></i> <strong style="font-size: 13.5px; color: var(--cust-ink-soft);">Others</strong> <span style="font-size: 11px; background: var(--cust-surface-2); color: var(--cust-ink-soft); padding: 2px 6px; border-radius: 12px; font-weight: 700; margin-left: auto;">${groupContacts.length}</span></div>`;

			const listHtml = groupContacts.map(c => {
				const _isPortal = c.e && c.e !== "—";
				const pUser = (this.active.portalUsers || []).find(u => u.e === c.e);
				const isEnabled = pUser && pUser.on;

				let subItems = [];
				if (c.designation) {
					subItems.push(`<span class="cust-contact-sub-item"><i class="ti ti-briefcase" style="font-size:13px; color: #059669; margin-right: 3px;"></i> ${escapeHTML(c.designation)}</span>`);
				}
				if (c.department) {
					subItems.push(`<span class="cust-contact-sub-item"><i class="ti ti-building-community" style="font-size:13px; color: #7c3aed; margin-right: 3px;"></i> ${escapeHTML(c.department)}</span>`);
				}
				if (c.e && c.e !== "—") {
					subItems.push(`<span class="cust-contact-sub-item cust-contact-copy-row" data-copy-text="${escapeHTML(c.e)}" title="Click to copy email"><i class="ti ti-mail" style="font-size:13px; color: #ea580c; margin-right: 3px;"></i> ${escapeHTML(c.e)}</span>`);
				}
				if (c.p && c.p !== "—") {
					subItems.push(`<span class="cust-contact-sub-item cust-contact-copy-row" data-copy-text="${escapeHTML(c.p)}" title="Click to copy phone number"><i class="ti ti-phone" style="font-size:13px; color: #2563eb; margin-right: 3px;"></i> ${escapeHTML(c.p)}</span>`);
				}

				const subHTML = subItems.length ? `<div class="cust-contact-flex-sub">${subItems.join('<span class="cust-contact-separator">|</span>')}</div>` : "";

				let statusBadgeHTML = "";
				if (c.status) {
					const sVal = c.status;
					const sLower = sVal.toLowerCase();
					let tagClass = "status-generic";
					let icon = "ti-circle";
					if (sLower === "passive") {
						tagClass = "status-passive";
						icon = "ti-hourglass";
					} else if (sLower === "open") {
						tagClass = "status-open";
						icon = "ti-circle-dot";
					} else if (sLower === "replied") {
						tagClass = "status-replied";
						icon = "ti-corner-up-left";
					}
					statusBadgeHTML = `<span class="cust-tag ${tagClass}" title="Status: ${escapeHTML(sVal)}"><i class="ti ${icon}" style="font-size:11px"></i> ${escapeHTML(sVal)}</span>`;
				}

				const rightPanelHTML = _isPortal ? `
					<div class="cust-contact-right-panel single-row">
						<div class="cust-contact-right-row">
							<span class="cust-contact-right-label">Portal User</span>
							<div class="cust-toggle ${isEnabled ? "" : "off"}" data-portal-email="${escapeHTML(c.e)}" title="${isEnabled ? "Enabled" : "Disabled"}" style="cursor: pointer;"></div>
						</div>
					</div>
				` : "";

				const hash = Array.from(c.n || "").reduce((acc, char) => acc + char.charCodeAt(0), 0);
				const colors = [
					{ bg: "#eff6ff", border: "#dbeafe", text: "#2563eb" }, // Blue
					{ bg: "#ecfdf5", border: "#a7f3d0", text: "#059669" }, // Emerald
					{ bg: "#faf5ff", border: "#f3e8ff", text: "#9333ea" }, // Purple
					{ bg: "#fff7ed", border: "#ffedd5", text: "#ea580c" }, // Orange
					{ bg: "#fff1f2", border: "#ffe4e6", text: "#e11d48" }, // Rose
					{ bg: "#f0fdfa", border: "#ccfbf1", text: "#0d9488" }  // Teal
				];
				const color = c.role === "Primary"
					? { bg: "#ecfdf5", border: "#a7f3d0", text: "#059669" }
					: colors[hash % colors.length];

				const avatarStyle = `background: ${color.bg}; border: 1px solid ${color.border}; color: ${color.text}; font-weight: 700; font-size: 12px;`;
				const initials = c.n ? c.n.split(/\s+/).filter(Boolean).map(w => w[0]).join("").slice(0, 2).toUpperCase() : "";
				const avatarContent = initials || `<i class="ti ti-user"></i>`;

				return `
					<div class="cust-line-item cust-contact-row" data-id="${escapeHTML(c.id || "")}">
						<div class="cust-li-ico" style="${avatarStyle}">${avatarContent}</div>
						<div class="cust-li-body">
							<div class="cust-li-title">
								<span class="cust-contact-name" style="cursor: pointer; font-weight: 600;" data-id="${escapeHTML(c.id || "")}">${escapeHTML(c.n)}</span>
								${c.role ? `<span class="cust-tag">${escapeHTML(c.role)}</span>` : ""}
								${statusBadgeHTML}
								<button class="btn btn-link p-0 ms-2 view-contact-detail-btn" data-action="view-contact-detail" data-id="${escapeHTML(c.id || "")}" title="View Contact Detail" style="border: none; background: none; cursor: pointer; color: #6366f1;"><i class="ti ti-eye" style="font-size:13px"></i></button>
								<button class="btn btn-link p-0 ms-1 edit-contact-btn" data-action="edit-contact" data-id="${escapeHTML(c.id || "")}" title="Edit Contact" style="border: none; background: none; cursor: pointer;"><i class="ti ti-pencil" style="font-size:12px"></i></button>
							</div>
							${subHTML}
						</div>
						${rightPanelHTML}
					</div>
				`;
			}).join("");

			combinedHtml += `
				<div class="cust-location-group" style="margin-bottom: 16px;">
					${groupHeader}
					<div style="display: flex; flex-direction: column; gap: 8px;">
						${listHtml}
					</div>
				</div>
			`;
		});

		contactsContainer.innerHTML = combinedHtml;
		this.bindCopyEvents();
		this.bindContactToggleEvents();
	}

	openContactDetailSidePanel(contactId) {
		const wrapper = document.getElementById("cust-contacts-split-wrapper");
		const rightCol = document.getElementById("cust-contacts-right-col");
		if (!wrapper || !rightCol) return;

		this._activeDetailContactId = contactId;
		this._activeDetailDoctype = "opportunity";

		wrapper.classList.add("split-layout-active");
		rightCol.style.display = "block";

		// Highlight selected contact row in left list
		document.querySelectorAll("#cd-contacts .cust-contact-row").forEach(row => {
			row.classList.toggle("is-selected", row.dataset.id === contactId);
		});

		// Bind close side panel button
		const closeSideBtn = document.getElementById("cust-side-detail-close");
		if (closeSideBtn && !closeSideBtn._hasBoundClose) {
			closeSideBtn._hasBoundClose = true;
			closeSideBtn.addEventListener("click", () => {
				wrapper.classList.remove("split-layout-active");
				rightCol.style.display = "none";
				document.querySelectorAll("#cd-contacts .cust-contact-row").forEach(row => row.classList.remove("is-selected"));
			});
		
		}

		// Loading state
		const nameEl = document.getElementById("side-cdm-full-name");
		if (nameEl) nameEl.textContent = "Loading...";
		const avatarEl = document.getElementById("side-cdm-avatar");
		if (avatarEl) avatarEl.innerHTML = `<i class="ti ti-loader spin"></i>`;
		const quickBar = document.getElementById("side-cdm-quick-bar");
		if (quickBar) quickBar.innerHTML = `<div class="cust-spinner" style="padding: 8px; font-size: 13px; color: var(--cust-ink-soft);"><i class="ti ti-loader spin"></i> Fetching contact profile...</div>`;

		frappe.call({
			method: "renewal_module.custom_module.page.customer_list.customer_list.get_contact_person_linked_data",
			args: { contact_name: contactId },
			callback: (r) => {
				if (!r.message) {
					frappe.msgprint(__("Could not fetch contact details."));
					wrapper.classList.remove("split-layout-active");
					rightCol.style.display = "none";
					return;
				}
				this._contactDetailData = r.message;
				this.renderContactDetailSidePanelContent();
			},
			error: () => {
				wrapper.classList.remove("split-layout-active");
				rightCol.style.display = "none";
			}
		});
	}

	openKpiCardRoute(dt) {
		const customerId = this.active ? (this.active.name || "") : "";
		const contactId = this._activeDetailContactId || (this._contactDetailData && this._contactDetailData.info ? (this._contactDetailData.info.name || "") : "");

		// Two navigation strategies based on how each custom page reads its filters:
		//   "json_filters"  → ?filters=[[doctype, field, "=", value, false], ...]
		//   "query_params"  → ?customerField=X&contactField=Y  (plain key=value)
		const doctypeMap = {
			"opportunity":         { strategy: "json_filters",  page: "opp-list-v3",      doctype: "Opportunity",         customerField: "party_name",   contactField: "user_name", contactDoctype: "Renewal Contacts" },
			"quotation":           { strategy: "json_filters",  page: "quote-list-v3",    doctype: "Quotation",           customerField: "party_name",   contactField: "user_name", contactDoctype: "Renewal Contacts" },
			"customer_order_form": { strategy: "json_filters",  page: "cof-list-v3",      doctype: "Customer Order Form", customerField: "customer",     contactField: "user_name", contactDoctype: "Renewal Contacts" },
			"sales_order":         { strategy: "query_params",  page: "sales-order",   doctype: "Sales Order",         customerField: "customer",     contactField: "user_name" },
			"sales_invoice":       { strategy: "query_params",  page: "sales-invoice", doctype: "Sales Invoice",       customerField: "customer",     contactField: "user_name" },
			"renewal_list":        { strategy: "query_params",  page: "renewal-list",  doctype: "Renewal List",        customerField: "customer_name",contactField: "user_name" },
			"issue":               { strategy: "json_filters",  page: "ticket-list",   doctype: "Issue",               customerField: "customer",     contactField: "user_name", contactDoctype: "Issue Contact List" }
		};

		const config = doctypeMap[dt];
		if (!config) {
			frappe.msgprint(__("No navigation configured for {0}", [dt]));
			return;
		}

		if (config.strategy === "json_filters") {
			// ----------------------------------------------------------------
			// Pages that accept ?filters=[[doctype, field, "=", value, false]]
			// e.g. opp-list, quote-list, cof-list, ticket-list
			// ----------------------------------------------------------------
			const filterArray = [];
			if (customerId) {
				filterArray.push([config.doctype, config.customerField, "=", customerId, false]);
			}
			if (contactId && config.contactField) {
				const contactDoctype = config.contactDoctype || config.doctype;
				filterArray.push([contactDoctype, config.contactField, "=", contactId, false]);
			}
			const encodedFilters = encodeURIComponent(encodeURIComponent(JSON.stringify(filterArray)));
			window.location.assign(`/app/${config.page}?filters=${encodedFilters}`);

		} else {
			// ----------------------------------------------------------------
			// Pages that accept plain ?customerField=X&contactField=Y params
			// e.g. sales-order, sales-invoice, renewal-list
			// Contact person is passed as "user_name" on these pages
			// ----------------------------------------------------------------
			const params = new URLSearchParams();
			if (customerId && config.customerField) {
				params.set(config.customerField, customerId);
			}
			if (contactId && config.contactField) {
				params.set(config.contactField, contactId);
			}
			window.location.assign(`/app/${config.page}?${params.toString()}`);
		}
	}

	renderContactDetailSidePanelContent() {
		const data = this._contactDetailData;
		if (!data) return;

		const info = data.info || {};
		const counts = data.counts || {};

		// Avatar & Header
		const fullName = info.full_name || info.name || "--";
		const initials = fullName ? fullName.split(/\s+/).filter(Boolean).map(w => w[0]).join("").slice(0, 2).toUpperCase() : "";
		const avatarEl = document.getElementById("side-cdm-avatar");
		if (avatarEl) avatarEl.textContent = initials || "CN";

		const nameEl = document.getElementById("side-cdm-full-name");
		if (nameEl) nameEl.textContent = fullName;

		// Update 7 KPI Cards
		const doctypes = ["opportunity", "quotation", "customer_order_form", "sales_order", "sales_invoice", "renewal_list", "issue"];
		doctypes.forEach(dt => {
			const count = counts[dt] || 0;
			const kpiEl = document.getElementById(`side-cdm-count-${dt}`);
			if (kpiEl) kpiEl.textContent = count;
		});

		// Bind KPI cards click to open custom page or standard list view with filters
		document.querySelectorAll(".side-kpi-grid .cust-kpi-card").forEach(card => {
			card.onclick = () => {
				const dt = card.dataset.sideDoctype;
				if (dt) {
					this._activeDetailDoctype = dt;
					this.openKpiCardRoute(dt);
				}
			};
		});
	}

	renderContactDetailSidePanelLinkedRecordsList() {
		// Removed side panel linked records list as requested
	}



	bindContactToggleEvents() {
		const container = document.getElementById("cd-contacts");
		if (!container) return;
		container.querySelectorAll("[data-portal-email]").forEach(toggle => {
			toggle.addEventListener("click", (e) => {
				e.preventDefault();
				const email = toggle.dataset.portalEmail;
				const isCurrentlyOff = toggle.classList.contains("off");
				const enable = isCurrentlyOff;

				const msg = enable
					? __("Are you sure you want to create a portal user for {0}?", [email])
					: __("Are you sure you want to disable the portal user for {0}?", [email]);

				frappe.confirm(msg, () => {
					// User confirmed: apply visual state and trigger action
					toggle.classList.toggle("off", !enable);
					toggle.setAttribute("title", enable ? "Enabled" : "Disabled");
					this.togglePortalUser(email, enable);
				}, () => {
					// User cancelled: do nothing (remains in previous toggle state)
				});
			});
		});
	}

	togglePortalUser(email, enable) {
		if (this.is_mock) {
			let pUser = (this.active.portalUsers || []).find(u => u.e === email);
			if (!pUser) {
				const contact = (this.active.contacts || []).find(c => c.e === email);
				pUser = { n: contact ? contact.n : email, e: email, on: false };
				this.active.portalUsers.push(pUser);
			}
			pUser.on = enable;
			this.renderContactsList();
			this.renderMore();
			return;
		}

		frappe.call({
			method: "renewal_module.custom_module.page.customer_list.customer_list.toggle_portal_user",
			args: {
				customer_id: this.active.name,
				email: email,
				enable: enable ? 1 : 0
			},
			callback: (r) => {
				if (r && r.message) {
					const portal_users = r.message.portal_users || [];
					this.active.portalUsers = portal_users.map(u => ({ n: u.user, e: u.user, on: true }));
				}
				this.renderContactsList();
				this.renderMore();
				frappe.show_alert({
					message: enable ? "Portal user enabled" : "Portal user disabled",
					indicator: "green"
				});
			},
			error: (err) => {
				console.error("Failed to toggle portal user", err);
				frappe.msgprint("Failed to update portal user status.");
				this.renderContactsList();
				this.renderMore();
			}
		});
	}

	copyToClipboard(text) {
		if (navigator.clipboard && window.isSecureContext) {
			return navigator.clipboard.writeText(text);
		} else {
			return new Promise((resolve, reject) => {
				try {
					const textArea = document.createElement("textarea");
					textArea.value = text;
					textArea.style.top = "0";
					textArea.style.left = "0";
					textArea.style.position = "fixed";
					textArea.style.opacity = "0";
					document.body.appendChild(textArea);
					textArea.focus();
					textArea.select();
					const successful = document.execCommand("copy");
					document.body.removeChild(textArea);
					if (successful) {
						resolve();
					} else {
						reject(new Error("execCommand('copy') failed"));
					}
				} catch (err) {
					reject(err);
				}
			});
		}
	}

	bindCopyEvents(containerId = "cd-contacts") {
		const container = document.getElementById(containerId);
		if (!container) return;

		// Email / phone rows — click anywhere on the row copies the text
		container.querySelectorAll(".cust-contact-copy-row").forEach(el => {
			el.addEventListener("click", e => {
				if (this.editing) return;
				if (e.target.closest("input")) return;

				const text = el.dataset.copyText;
				if (!text || text === "—") return;

				this.copyToClipboard(text).then(() => {
					frappe.show_alert({
						message: __("Copied to clipboard: {0}", [text]),
						indicator: "green"
					});
				}).catch(err => {
					console.error("Failed to copy text: ", err);
				});
			});
		});

		// Legacy click-to-copy support
		container.querySelectorAll(".click-to-copy").forEach(el => {
			el.addEventListener("click", e => {
				if (this.editing) return;
				if (e.target.closest("input")) return;

				const textEl = el.querySelector(".cust-ed");
				const text = textEl ? (textEl.dataset.val || textEl.textContent.trim()) : el.dataset.copyText;
				if (!text || text === "—") return;

				this.copyToClipboard(text).then(() => {
					frappe.show_alert({
						message: __("Copied to clipboard: {0}", [text]),
						indicator: "green"
					});
				}).catch(err => {
					console.error("Failed to copy text: ", err);
				});
			});
		});
	}

	openMini(kind) {
		document.getElementById("cust-mini-title").innerHTML = `New ${escapeHTML(kind)} <span class="doc-tag">${escapeHTML(kind)} doctype</span>`;
		document.getElementById("cust-mini-body").innerHTML = kind === "Contact" ? `
		<p class="cust-hint">Creates a <b>Contact</b> document linked to ${escapeHTML(this.active.customer_name)} via Dynamic Link.</p>
		<div class="cust-field-row"><div class="cust-field"><label>First name</label><input id="m-fn"/></div><div class="cust-field"><label>Last name</label><input/></div></div>
		<div class="cust-field"><label>Email</label><input id="m-em"/></div>
		<div class="cust-field-row"><div class="cust-field"><label>Mobile</label><input/></div><div class="cust-field"><label>Designation</label><input id="m-dsg"/></div></div>`
			: `<p class="cust-hint">Creates an <b>Address</b> document linked to ${escapeHTML(this.active.customer_name)} via Dynamic Link.</p>
		<div class="cust-field-row"><div class="cust-field"><label>Address type</label><select id="m-at"><option>Billing</option><option>Shipping</option></select></div><div class="cust-field"><label>City</label><input id="m-ci"/></div></div>
		<div class="cust-field"><label>Address line 1</label><input id="m-l1"/></div>
		<div class="cust-field-row"><div class="cust-field"><label>State</label><input/></div><div class="cust-field"><label>Pincode</label><input/></div></div>`;

		document.getElementById("cust-mini-overlay").classList.add("is-on");

		document.getElementById("cust-mini-save").onclick = () => {
			if (kind === "Contact") {
				const fn = (document.getElementById("m-fn") || {}).value || "New Contact";
				const dsg = (document.getElementById("m-dsg") || {}).value || "";
				this.active.contacts.push({ n: fn, role: null, designation: dsg, e: (document.getElementById("m-em") || {}).value || "—", p: "—", status: "Open" });
				this.renderContactsList();
			} else {
				const at = (document.getElementById("m-at") || {}).value || "Billing";
				this.active.addresses.push({ t: at, l: ((document.getElementById("m-l1") || {}).value || "") + ", " + ((document.getElementById("m-ci") || {}).value || "") });
				this.renderDetailAddresses();
			}
			this.closeMini();
		};
	}

	closeMini() {
		document.getElementById("cust-mini-overlay").classList.remove("is-on");
	}

	openContactModal(docId = null) {
		const modal = document.getElementById("cust-contact-modal-overlay");
		if (!modal) return;

		// Initialize arrays
		this.contactEmails = [];
		this.contactPhones = [];

		// Clear form fields
		document.getElementById("cm-contact-id").value = docId || "";
		document.getElementById("cm-first-name").value = "";
		document.getElementById("cm-last-name").value = "";
		document.getElementById("cm-designation").value = "";
		document.getElementById("cm-department").value = "";

		const desigSelect = document.getElementById("cm-designation-select");
		const desigCustom = document.getElementById("cm-designation-custom");
		if (desigSelect) desigSelect.value = "";
		if (desigCustom) {
			desigCustom.value = "";
			desigCustom.style.display = "none";
		}

		const deptSelect = document.getElementById("cm-department-select");
		const deptCustom = document.getElementById("cm-department-custom");
		if (deptSelect) deptSelect.value = "";
		if (deptCustom) {
			deptCustom.value = "";
			deptCustom.style.display = "none";
		}
		document.getElementById("cm-status").value = "Open";
		document.getElementById("cm-gender").value = "";
		document.getElementById("cm-linkedin").value = "";
		document.getElementById("cm-dob").value = "";
		document.getElementById("cm-is-primary").checked = false;
		document.getElementById("cm-company-name").value = this.active.customer_name || this.active.name || "";
		const addrSelect = document.getElementById("cm-address");
		if (addrSelect) {
			addrSelect.innerHTML = '<option value="">-- Select Address --</option>' +
				(this.active.addresses || []).map(a => `<option value="${escapeHTML(a.id)}">${escapeHTML(a.address_title || a.id)} (${escapeHTML(a.address_type)})</option>`).join("");
			addrSelect.value = "";
		}

		if (document.getElementById("cm-new-email")) document.getElementById("cm-new-email").value = "";
		if (document.getElementById("cm-new-email-primary")) document.getElementById("cm-new-email-primary").checked = false;
		if (document.getElementById("cm-new-phone")) document.getElementById("cm-new-phone").value = "";
		if (document.getElementById("cm-new-phone-primary-phone")) document.getElementById("cm-new-phone-primary-phone").checked = false;
		if (document.getElementById("cm-new-phone-primary-mobile")) document.getElementById("cm-new-phone-primary-mobile").checked = false;

		document.getElementById("cust-contact-modal-title").innerText = docId ? "Edit Contact" : "New Contact";

		this.renderModalEmails();
		this.renderModalPhones();
		this.setContactWizStep(1);

		if (docId) {
			// Fetch contact details from server
			frappe.call({
				method: "frappe.client.get",
				args: {
					doctype: "Contact",
					name: docId
				},
				callback: (r) => {
					if (r.message) {
						const doc = r.message;
						document.getElementById("cm-first-name").value = doc.first_name || "";
						document.getElementById("cm-last-name").value = doc.last_name || "";
						document.getElementById("cm-designation").value = doc.designation || "";
						document.getElementById("cm-department").value = doc.department || "";

						const dVal = doc.designation || "";
						if (desigSelect) {
							const hasOption = Array.from(desigSelect.options).some(opt => opt.value === dVal);
							if (dVal && hasOption) {
								desigSelect.value = dVal;
								desigCustom.style.display = "none";
							} else if (dVal) {
								desigSelect.value = "Custom";
								desigCustom.value = dVal;
								desigCustom.style.display = "block";
							} else {
								desigSelect.value = "";
								desigCustom.style.display = "none";
							}
						}

						const deptVal = doc.department || "";
						if (deptSelect) {
							const hasOption = Array.from(deptSelect.options).some(opt => opt.value === deptVal);
							if (deptVal && hasOption) {
								deptSelect.value = deptVal;
								deptCustom.style.display = "none";
							} else if (deptVal) {
								deptSelect.value = "Custom";
								deptCustom.value = deptVal;
								deptCustom.style.display = "block";
							} else {
								deptSelect.value = "";
								deptCustom.style.display = "none";
							}
						}
						document.getElementById("cm-status").value = doc.status || "Open";
						document.getElementById("cm-gender").value = doc.gender || "";
						document.getElementById("cm-linkedin").value = doc.custom_linked_in || "";
						document.getElementById("cm-dob").value = doc.date_of_birth || "";
						document.getElementById("cm-is-primary").checked = !!doc.is_primary_contact;
						document.getElementById("cm-company-name").value = doc.company_name || "";
						if (addrSelect) {
							addrSelect.value = doc.address || "";
						}

						// Load emails and phones tables
						this.contactEmails = (doc.email_ids || []).map(e => ({
							email_id: e.email_id,
							is_primary: e.is_primary
						}));
						this.contactPhones = (doc.phone_nos || []).map(p => ({
							phone: p.phone,
							is_primary_phone: p.is_primary_phone,
							is_primary_mobile_no: p.is_primary_mobile_no
						}));

						this.renderModalEmails();
						this.renderModalPhones();
					}
				}
			});
		}

		modal.classList.add("is-on");
	}

	setContactWizStep(step) {
		this.contactWizStep = step;

		// Show/hide panels
		document.querySelectorAll(".cm-wiz-panel").forEach(panel => {
			const pNum = parseInt(panel.dataset.panel);
			panel.style.display = pNum === step ? "block" : "none";
		});

		// Update indicators
		document.querySelectorAll(".cm-wiz-step-item").forEach(item => {
			const itemStep = parseInt(item.dataset.step);
			const circle = item.querySelector(".step-circle");
			const text = item.querySelector("span");

			if (!circle || !text) return;

			if (itemStep === step) {
				circle.style.background = "var(--cust-primary)";
				circle.style.color = "white";
				circle.style.borderColor = "var(--cust-primary)";
				text.style.fontWeight = "700";
				text.style.color = "var(--cust-ink)";
			} else if (itemStep < step) {
				circle.style.background = "var(--cust-primary-soft)";
				circle.style.color = "var(--cust-primary)";
				circle.style.borderColor = "var(--cust-primary)";
				text.style.fontWeight = "500";
				text.style.color = "var(--cust-ink-soft)";
			} else {
				circle.style.background = "var(--cust-surface-2)";
				circle.style.color = "var(--cust-ink-faint)";
				circle.style.borderColor = "var(--cust-line)";
				text.style.fontWeight = "500";
				text.style.color = "var(--cust-ink-faint)";
			}
		});

		// Update buttons
		const backBtn = document.getElementById("cust-contact-modal-back");
		const nextBtn = document.getElementById("cust-contact-modal-next");
		const saveBtn = document.getElementById("cust-contact-modal-save");

		if (backBtn) backBtn.style.display = step > 1 ? "block" : "none";
		if (nextBtn) nextBtn.style.display = step < 5 ? "block" : "none";
		if (saveBtn) saveBtn.style.display = step === 5 ? "block" : "none";

		// If review step, render summary
		if (step === 5) {
			this.renderWizReviewSummary();
		}
	}

	renderWizReviewSummary() {
		const reviewDiv = document.getElementById("cm-review-summary");
		if (!reviewDiv) return;

		const firstName = document.getElementById("cm-first-name").value.trim();
		const lastName = document.getElementById("cm-last-name").value.trim();
		const designation = document.getElementById("cm-designation").value.trim();
		const department = document.getElementById("cm-department").value.trim();
		const status = document.getElementById("cm-status").value;
		const gender = document.getElementById("cm-gender").value;
		const linkedin = document.getElementById("cm-linkedin").value.trim();
		const dob = document.getElementById("cm-dob").value;
		const isPrimary = document.getElementById("cm-is-primary").checked;
		const companyName = document.getElementById("cm-company-name").value.trim();
		const addressId = document.getElementById("cm-address").value;
		const selectedAddrObj = (this.active.addresses || []).find(a => a.id === addressId);
		const addressText = selectedAddrObj ? `${selectedAddrObj.address_title || selectedAddrObj.id} (${selectedAddrObj.address_type})` : "—";

		const fullName = [firstName, lastName].filter(Boolean).join(" ") || "—";
		const statusBadgeClass = status.toLowerCase() === "open" ? "status-open" : "status-replied";

		let emailsHtml = this.contactEmails.length
			? this.contactEmails.map(e => `
				<div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--cust-surface-2); border: 1px solid var(--cust-line-soft); border-radius: 8px; font-size: 12.5px;">
					<span style="font-weight: 500; color: var(--cust-ink); display: flex; align-items: center; gap: 6px;"><i class="ti ti-mail" style="color: var(--cust-primary); font-size: 14px;"></i>${escapeHTML(e.email_id)}</span>
					${e.is_primary ? "<span class='cust-tag status-open' style='font-size: 8.5px; padding: 2px 6px; border: none; font-weight: 700; text-transform: uppercase;'>Primary</span>" : ""}
				</div>
			`).join("")
			: `<div style="text-align: center; color: var(--cust-ink-faint); font-style: italic; padding: 16px; font-size: 12.5px; background: var(--cust-surface-2); border: 1px dashed var(--cust-line); border-radius: 8px; width: 100%;">No emails added.</div>`;

		let phonesHtml = this.contactPhones.length
			? this.contactPhones.map(p => {
				let details = [];
				if (p.is_primary_phone) details.push("Phone");
				if (p.is_primary_mobile_no) details.push("Mobile");
				const badge = details.length ? `<span class='cust-tag status-open' style='font-size: 8.5px; padding: 2px 6px; border: none; font-weight: 700; text-transform: uppercase;'>Primary ${details.join("/")}</span>` : "";
				return `
				<div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--cust-surface-2); border: 1px solid var(--cust-line-soft); border-radius: 8px; font-size: 12.5px;">
					<span style="font-weight: 500; color: var(--cust-ink); display: flex; align-items: center; gap: 6px;"><i class="ti ti-phone" style="color: var(--cust-primary); font-size: 14px;"></i>${escapeHTML(p.phone)}</span>
					${badge}
				</div>`;
			}).join("")
			: `<div style="text-align: center; color: var(--cust-ink-faint); font-style: italic; padding: 16px; font-size: 12.5px; background: var(--cust-surface-2); border: 1px dashed var(--cust-line); border-radius: 8px; width: 100%;">No phone numbers added.</div>`;

		reviewDiv.innerHTML = `
			<h4 style="margin: 0 0 16px 0; font-weight: 700; font-size: 14.5px; color: var(--cust-primary); display: flex; align-items: center; gap: 6px;"><i class="ti ti-circle-check-filled" style="font-size: 17px; color: var(--cust-primary);"></i> Review details before saving</h4>
			
			<div class="cust-review-grid" style="margin-bottom: 16px;">
				<!-- Section: Profile Info -->
				<div style="background: var(--cust-surface); border: 1px solid var(--cust-line); border-radius: 12px; padding: 16px; box-shadow: var(--cust-shadow);">
					<h4 style="margin-top: 0; margin-bottom: 12px; font-weight: 700; font-size: 13.5px; color: var(--cust-primary); display: flex; align-items: center; gap: 6px; border-bottom: 1px solid var(--cust-line-soft); padding-bottom: 6px;"><i class="ti ti-user" style="font-size: 15px;"></i> General Info</h4>
					<div style="display: flex; flex-direction: column; gap: 10px; font-size: 13px;">
						<div style="display: flex; justify-content: space-between; border-bottom: 1px dashed var(--cust-line-soft); padding-bottom: 4px;"><span style="color: var(--cust-ink-soft); font-weight: 500;">Name:</span> <strong style="color: var(--cust-ink);">${escapeHTML(fullName)}</strong></div>
						<div style="display: flex; justify-content: space-between; border-bottom: 1px dashed var(--cust-line-soft); padding-bottom: 4px;"><span style="color: var(--cust-ink-soft); font-weight: 500;">Company Name:</span> <strong style="color: var(--cust-ink);">${escapeHTML(companyName || "—")}</strong></div>
						<div style="display: flex; justify-content: space-between; border-bottom: 1px dashed var(--cust-line-soft); padding-bottom: 4px;"><span style="color: var(--cust-ink-soft); font-weight: 500;">Address:</span> <strong style="color: var(--cust-ink);">${escapeHTML(addressText)}</strong></div>
						<div style="display: flex; justify-content: space-between; border-bottom: 1px dashed var(--cust-line-soft); padding-bottom: 4px;"><span style="color: var(--cust-ink-soft); font-weight: 500;">Designation:</span> <strong style="color: var(--cust-ink);">${escapeHTML(designation || "—")}</strong></div>
						<div style="display: flex; justify-content: space-between; border-bottom: 1px dashed var(--cust-line-soft); padding-bottom: 4px;"><span style="color: var(--cust-ink-soft); font-weight: 500;">Department:</span> <strong style="color: var(--cust-ink);">${escapeHTML(department || "—")}</strong></div>
						<div style="display: flex; justify-content: space-between; padding-bottom: 2px;"><span style="color: var(--cust-ink-soft); font-weight: 500;">Gender:</span> <strong style="color: var(--cust-ink);">${escapeHTML(gender || "—")}</strong></div>
					</div>
				</div>

				<!-- Section: Settings -->
				<div style="background: var(--cust-surface); border: 1px solid var(--cust-line); border-radius: 12px; padding: 16px; box-shadow: var(--cust-shadow);">
					<h4 style="margin-top: 0; margin-bottom: 12px; font-weight: 700; font-size: 13.5px; color: var(--cust-primary); display: flex; align-items: center; gap: 6px; border-bottom: 1px solid var(--cust-line-soft); padding-bottom: 6px;"><i class="ti ti-settings" style="font-size: 15px;"></i> Status & Settings</h4>
					<div style="display: flex; flex-direction: column; gap: 10px; font-size: 13px;">
						<div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px dashed var(--cust-line-soft); padding-bottom: 4px;"><span style="color: var(--cust-ink-soft); font-weight: 500;">Status:</span> <span class="cust-tag ${statusBadgeClass}" style="font-weight: 700; padding: 2px 6px; border: none; font-size: 10px; text-transform: uppercase;">${escapeHTML(status)}</span></div>
						<div style="display: flex; justify-content: space-between; border-bottom: 1px dashed var(--cust-line-soft); padding-bottom: 4px;"><span style="color: var(--cust-ink-soft); font-weight: 500;">Date of Birth:</span> <strong style="color: var(--cust-ink);">${escapeHTML(dob || "—")}</strong></div>
						<div style="display: flex; justify-content: space-between; border-bottom: 1px dashed var(--cust-line-soft); padding-bottom: 4px;"><span style="color: var(--cust-ink-soft); font-weight: 500;">Primary Contact:</span> <span style="font-weight: 700; color: ${isPrimary ? "var(--cust-primary)" : "var(--cust-ink-soft)"};">${isPrimary ? "Yes" : "No"}</span></div>
						<div style="display: flex; justify-content: space-between; padding-bottom: 2px;"><span style="color: var(--cust-ink-soft); font-weight: 500;">LinkedIn:</span> <strong style="color: var(--cust-ink);">${escapeHTML(linkedin || "—")}</strong></div>
					</div>
				</div>
			</div>

			<div class="cust-review-grid">
				<!-- Section: Email List -->
				<div style="background: var(--cust-surface); border: 1px solid var(--cust-line); border-radius: 12px; padding: 16px; box-shadow: var(--cust-shadow); min-height: 100px;">
					<h4 style="margin-top: 0; margin-bottom: 12px; font-weight: 700; font-size: 13.5px; color: var(--cust-primary); display: flex; align-items: center; gap: 6px; border-bottom: 1px solid var(--cust-line-soft); padding-bottom: 6px;"><i class="ti ti-mail" style="font-size: 15px;"></i> Emails</h4>
					<div style="display: flex; flex-direction: column; gap: 8px;">${emailsHtml}</div>
				</div>

				<!-- Section: Phone List -->
				<div style="background: var(--cust-surface); border: 1px solid var(--cust-line); border-radius: 12px; padding: 16px; box-shadow: var(--cust-shadow); min-height: 100px;">
					<h4 style="margin-top: 0; margin-bottom: 12px; font-weight: 700; font-size: 13.5px; color: var(--cust-primary); display: flex; align-items: center; gap: 6px; border-bottom: 1px solid var(--cust-line-soft); padding-bottom: 6px;"><i class="ti ti-phone" style="font-size: 15px;"></i> Phone Numbers</h4>
					<div style="display: flex; flex-direction: column; gap: 8px;">${phonesHtml}</div>
				</div>
			</div>
		`;
	}

	renderModalEmails() {
		const container = document.getElementById("cm-emails-list");
		if (!container) return;
		if (!this.contactEmails.length) {
			container.innerHTML = `
				<div style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 20px; border: 1px dashed var(--cust-line); border-radius: 10px; background: var(--cust-surface-2); text-align: center;">
					<i class="ti ti-mail-off" style="font-size: 24px; color: var(--cust-ink-faint); margin-bottom: 6px;"></i>
					<span style="font-size: 12.5px; color: var(--cust-ink-soft); font-weight: 500;">No email addresses added yet.</span>
				</div>
			`;
			return;
		}

		container.innerHTML = this.contactEmails.map((email, idx) => {
			if (email.is_editing) {
				return `
				<div style="display: flex; flex-direction: column; gap: 8px; padding: 12px; background: var(--cust-surface); border: 1px solid var(--cust-primary); border-radius: 10px; font-size: 13px;">
					<div style="display: flex; gap: 8px; align-items: center;">
						<input type="text" class="cm-edit-email-input" data-index="${idx}" value="${escapeHTML(email.email_id)}" style="flex: 1; height: 34px; border: 1px solid var(--cust-line); border-radius: 6px; padding: 0 10px; font-size: 13px;" />
						<label style="display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 600; cursor: pointer; margin: 0; user-select: none;">
							<input type="checkbox" class="cm-edit-email-primary" ${email.is_primary ? "checked" : ""} style="width: 14px; height: 14px;" /> Primary
						</label>
					</div>
					<div style="display: flex; justify-content: flex-end; gap: 6px;">
						<button type="button" class="cust-btn cm-save-edit-email" data-index="${idx}" style="height: 28px; padding: 0 10px; font-size: 11px; background: var(--cust-primary); display: inline-flex; align-items: center; gap: 4px;"><i class="ti ti-check"></i> Save</button>
						<button type="button" class="cust-btn cust-btn-ghost cm-cancel-edit-email" data-index="${idx}" style="height: 28px; padding: 0 10px; font-size: 11px; border: 1px solid var(--cust-line); background: var(--cust-surface); color: var(--cust-ink-soft); display: inline-flex; align-items: center; gap: 4px;"><i class="ti ti-x"></i> Cancel</button>
					</div>
				</div>
				`;
			}
			return `
			<div style="display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; background: var(--cust-surface-2); border: 1px solid var(--cust-line); border-radius: 10px; font-size: 13px; transition: all 0.2s ease;">
				<div style="display: flex; align-items: center; gap: 8px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
					<i class="ti ti-mail" style="color: var(--cust-primary); font-size: 15px;"></i>
					<span style="font-weight: 600; color: var(--cust-ink);">${escapeHTML(email.email_id)}</span>
					${email.is_primary ? `<span class="cust-tag status-open" style="font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.03em; padding: 2px 6px; border-radius: 4px; background: var(--cust-primary-soft); color: var(--cust-primary); border: none;">Primary</span>` : ""}
				</div>
				<div style="display: flex; align-items: center; gap: 4px;">
					<button type="button" class="btn btn-link p-0 text-muted cm-edit-email" data-index="${idx}" style="cursor: pointer; border: none; background: none; font-size: 14px; display: flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 50%;" title="Edit"><i class="ti ti-pencil"></i></button>
					<button type="button" class="btn btn-link p-0 text-danger cm-delete-email" data-index="${idx}" style="cursor: pointer; border: none; background: none; font-size: 14px; display: flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 50%;" title="Delete"><i class="ti ti-trash"></i></button>
				</div>
			</div>
			`;
		}).join("");

		// bind inline edit start
		container.querySelectorAll(".cm-edit-email").forEach(btn => {
			btn.addEventListener("click", (e) => {
				const idx = parseInt(btn.dataset.index);
				this.contactEmails[idx].is_editing = true;
				this.renderModalEmails();
			});
		});

		// bind inline edit save
		container.querySelectorAll(".cm-save-edit-email").forEach(btn => {
			btn.addEventListener("click", (e) => {
				const idx = parseInt(btn.dataset.index);
				const row = btn.closest("div").parentNode;
				const input = row.querySelector(".cm-edit-email-input");
				const primaryCheckbox = row.querySelector(".cm-edit-email-primary");
				const val = input.value.trim();
				if (!val) {
					frappe.msgprint(__("Email Address is required."));
					return;
				}
				const isPrimary = primaryCheckbox.checked;
				if (isPrimary) {
					this.contactEmails.forEach((x, i) => { if (i !== idx) x.is_primary = 0; });
				}
				this.contactEmails[idx] = {
					email_id: val,
					is_primary: isPrimary ? 1 : 0,
					is_editing: false
				};
				this.renderModalEmails();
			});
		});

		// bind inline edit cancel
		container.querySelectorAll(".cm-cancel-edit-email").forEach(btn => {
			btn.addEventListener("click", (e) => {
				const idx = parseInt(btn.dataset.index);
				this.contactEmails[idx].is_editing = false;
				this.renderModalEmails();
			});
		});

		// bind delete handlers
		container.querySelectorAll(".cm-delete-email").forEach(btn => {
			btn.addEventListener("click", (e) => {
				const idx = parseInt(btn.dataset.index);
				this.contactEmails.splice(idx, 1);
				this.renderModalEmails();
			});
		});
	}

	renderModalPhones() {
		const container = document.getElementById("cm-phones-list");
		if (!container) return;
		if (!this.contactPhones.length) {
			container.innerHTML = `
				<div style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 20px; border: 1px dashed var(--cust-line); border-radius: 10px; background: var(--cust-surface-2); text-align: center;">
					<i class="ti ti-phone-off" style="font-size: 24px; color: var(--cust-ink-faint); margin-bottom: 6px;"></i>
					<span style="font-size: 12.5px; color: var(--cust-ink-soft); font-weight: 500;">No phone numbers added yet.</span>
				</div>
			`;
			return;
		}

		container.innerHTML = this.contactPhones.map((phone, idx) => {
			if (phone.is_editing) {
				return `
				<div style="display: flex; flex-direction: column; gap: 8px; padding: 12px; background: var(--cust-surface); border: 1px solid var(--cust-primary); border-radius: 10px; font-size: 13px;">
					<div style="display: flex; gap: 8px; align-items: center;">
						<input type="text" class="cm-edit-phone-input" data-index="${idx}" value="${escapeHTML(phone.phone)}" style="flex: 1; height: 34px; border: 1px solid var(--cust-line); border-radius: 6px; padding: 0 10px; font-size: 13px;" />
					</div>
					<div style="display: flex; gap: 16px; margin-top: 2px;">
						<label style="display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 600; cursor: pointer; margin: 0; user-select: none;">
							<input type="checkbox" class="cm-edit-phone-primary-phone" ${phone.is_primary_phone ? "checked" : ""} style="width: 14px; height: 14px;" /> Primary Phone
						</label>
						<label style="display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 600; cursor: pointer; margin: 0; user-select: none;">
							<input type="checkbox" class="cm-edit-phone-primary-mobile" ${phone.is_primary_mobile_no ? "checked" : ""} style="width: 14px; height: 14px;" /> Primary Mobile
						</label>
					</div>
					<div style="display: flex; justify-content: flex-end; gap: 6px; margin-top: 4px;">
						<button type="button" class="cust-btn cm-save-edit-phone" data-index="${idx}" style="height: 28px; padding: 0 10px; font-size: 11px; background: var(--cust-primary); display: inline-flex; align-items: center; gap: 4px;"><i class="ti ti-check"></i> Save</button>
						<button type="button" class="cust-btn cust-btn-ghost cm-cancel-edit-phone" data-index="${idx}" style="height: 28px; padding: 0 10px; font-size: 11px; border: 1px solid var(--cust-line); background: var(--cust-surface); color: var(--cust-ink-soft); display: inline-flex; align-items: center; gap: 4px;"><i class="ti ti-x"></i> Cancel</button>
					</div>
				</div>
				`;
			}
			let badges = "";
			if (phone.is_primary_phone) badges += `<span class="cust-tag status-open" style="font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.03em; padding: 2px 6px; border-radius: 4px; background: var(--cust-primary-soft); color: var(--cust-primary); border: none; margin-left: 4px;">Primary Phone</span>`;
			if (phone.is_primary_mobile_no) badges += `<span class="cust-tag status-replied" style="font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.03em; padding: 2px 6px; border-radius: 4px; background: #e0f2fe; color: #0369a1; border: none; margin-left: 4px;">Primary Mobile</span>`;
			return `
			<div style="display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; background: var(--cust-surface-2); border: 1px solid var(--cust-line); border-radius: 10px; font-size: 13px; transition: all 0.2s ease;">
				<div style="display: flex; align-items: center; gap: 8px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
					<i class="ti ti-phone" style="color: var(--cust-primary); font-size: 15px;"></i>
					<span style="font-weight: 600; color: var(--cust-ink);">${escapeHTML(phone.phone)}</span>
					${badges}
				</div>
				<div style="display: flex; align-items: center; gap: 4px;">
					<button type="button" class="btn btn-link p-0 text-muted cm-edit-phone" data-index="${idx}" style="cursor: pointer; border: none; background: none; font-size: 14px; display: flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 50%;" title="Edit"><i class="ti ti-pencil"></i></button>
					<button type="button" class="btn btn-link p-0 text-danger cm-delete-phone" data-index="${idx}" style="cursor: pointer; border: none; background: none; font-size: 14px; display: flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 50%;" title="Delete"><i class="ti ti-trash"></i></button>
				</div>
			</div>`;
		}).join("");

		// bind inline edit start
		container.querySelectorAll(".cm-edit-phone").forEach(btn => {
			btn.addEventListener("click", (e) => {
				const idx = parseInt(btn.dataset.index);
				this.contactPhones[idx].is_editing = true;
				this.renderModalPhones();
			});
		});

		// bind inline edit save
		container.querySelectorAll(".cm-save-edit-phone").forEach(btn => {
			btn.addEventListener("click", (e) => {
				const idx = parseInt(btn.dataset.index);
				const row = btn.closest("div").parentNode;
				const input = row.querySelector(".cm-edit-phone-input");
				const primaryPhoneCheckbox = row.querySelector(".cm-edit-phone-primary-phone");
				const primaryMobileCheckbox = row.querySelector(".cm-edit-phone-primary-mobile");
				const val = input.value.trim();
				if (!val) {
					frappe.msgprint(__("Phone Number is required."));
					return;
				}

				// Phone validation logic
				const formatRegex = /^\+?[0-9\s\-()]+$/;
				if (!formatRegex.test(val)) {
					frappe.msgprint(__("Phone number contains invalid characters. Only digits, spaces, hyphens, parentheses, and a leading + are allowed."));
					return;
				}

				let cleanPhone = val.replace(/\D/g, "");
				if (cleanPhone.startsWith("91") && cleanPhone.length === 12) {
					cleanPhone = cleanPhone.substring(2);
				} else if (cleanPhone.startsWith("1") && cleanPhone.length === 11) {
					cleanPhone = cleanPhone.substring(1);
				}

				if (cleanPhone.length !== 10) {
					frappe.msgprint(__("Phone number must be exactly 10 digits."));
					return;
				}

				const isPrimaryPhone = primaryPhoneCheckbox.checked;
				const isPrimaryMobile = primaryMobileCheckbox.checked;
				if (isPrimaryPhone) {
					this.contactPhones.forEach((x, i) => { if (i !== idx) x.is_primary_phone = 0; });
				}
				if (isPrimaryMobile) {
					this.contactPhones.forEach((x, i) => { if (i !== idx) x.is_primary_mobile_no = 0; });
				}
				this.contactPhones[idx] = {
					phone: val,
					is_primary_phone: isPrimaryPhone ? 1 : 0,
					is_primary_mobile_no: isPrimaryMobile ? 1 : 0,
					is_editing: false
				};
				this.renderModalPhones();
			});
		});

		// bind inline edit cancel
		container.querySelectorAll(".cm-cancel-edit-phone").forEach(btn => {
			btn.addEventListener("click", (e) => {
				const idx = parseInt(btn.dataset.index);
				this.contactPhones[idx].is_editing = false;
				this.renderModalPhones();
			});
		});

		// bind delete handlers
		container.querySelectorAll(".cm-delete-phone").forEach(btn => {
			btn.addEventListener("click", (e) => {
				const idx = parseInt(btn.dataset.index);
				this.contactPhones.splice(idx, 1);
				this.renderModalPhones();
			});
		});
	}

	closeContactModal() {
		const modal = document.getElementById("cust-contact-modal-overlay");
		if (modal) {
			modal.classList.remove("is-on");
		}
	}

	openAddressModal(docId = null) {
		const modal = document.getElementById("cust-address-modal-overlay");
		if (!modal) return;

		// Clear form fields
		document.getElementById("am-address-id").value = docId || "";
		document.getElementById("am-address-title").value = "";
		document.getElementById("am-address-type").value = "Billing";
		document.getElementById("am-address-line1").value = "";
		document.getElementById("am-address-line2").value = "";
		document.getElementById("am-city").value = "";
		document.getElementById("am-state").value = "";
		document.getElementById("am-country").value = "India";
		document.getElementById("am-pincode").value = "";
		document.getElementById("am-gstin").value = "";
		document.getElementById("am-gst-category").value = "";
		document.getElementById("am-tax-category").innerHTML = '<option value="">Loading...</option>';
		document.getElementById("am-is-primary-billing").checked = false;
		document.getElementById("am-is-primary-shipping").checked = false;
		document.getElementById("am-disabled").checked = false;

		document.getElementById("cust-address-modal-title").innerText = docId ? "Edit Address" : "New Address";

		this.setAddressWizStep(1);

		// Fetch tax categories and populate dropdown
		frappe.call({
			method: "frappe.client.get_list",
			args: {
				doctype: "Tax Category",
				fields: ["name"],
				limit: 100
			},
			callback: (r) => {
				const select = document.getElementById("am-tax-category");
				if (select) {
					select.innerHTML = '<option value="">-- Select Tax Category --</option>' +
						(r.message || []).map(tc => `<option value="${escapeHTML(tc.name)}">${escapeHTML(tc.name)}</option>`).join("");
				}

				if (docId) {
					// Fetch address details from server
					frappe.call({
						method: "frappe.client.get",
						args: {
							doctype: "Address",
							name: docId
						},
						callback: (res) => {
							if (res.message) {
								const doc = res.message;
								document.getElementById("am-address-title").value = doc.address_title || "";
								document.getElementById("am-address-type").value = doc.address_type || "Billing";
								document.getElementById("am-address-line1").value = doc.address_line1 || "";
								document.getElementById("am-address-line2").value = doc.address_line2 || "";
								document.getElementById("am-city").value = doc.city || "";
								document.getElementById("am-state").value = doc.state || "";
								document.getElementById("am-country").value = doc.country || "India";
								document.getElementById("am-pincode").value = doc.pincode || "";
								document.getElementById("am-gstin").value = doc.gstin || "";
								document.getElementById("am-gst-category").value = doc.gst_category || "";
								if (select) {
									select.value = doc.tax_category || "";
								}
								document.getElementById("am-is-primary-billing").checked = !!doc.is_primary_address;
								document.getElementById("am-is-primary-shipping").checked = !!doc.is_shipping_address;
								document.getElementById("am-disabled").checked = !!doc.disabled;
							}
						}
					});
				}
			}
		});

		modal.classList.add("is-on");
	}

	setAddressWizStep(step) {
		this.addressWizStep = step;

		// Show/hide panels
		document.querySelectorAll(".am-wiz-panel").forEach(panel => {
			const pNum = parseInt(panel.dataset.panel);
			panel.style.display = pNum === step ? "block" : "none";
		});

		// Update indicators
		document.querySelectorAll(".addr-wiz-steps-bar .am-wiz-step-item").forEach(item => {
			const itemStep = parseInt(item.dataset.step);
			const circle = item.querySelector(".step-circle");
			const text = item.querySelector("span");

			if (!circle || !text) return;

			if (itemStep === step) {
				circle.style.background = "var(--cust-primary)";
				circle.style.color = "white";
				circle.style.borderColor = "var(--cust-primary)";
				text.style.fontWeight = "700";
				text.style.color = "var(--cust-ink)";
			} else if (itemStep < step) {
				circle.style.background = "var(--cust-primary-soft)";
				circle.style.color = "var(--cust-primary)";
				circle.style.borderColor = "var(--cust-primary)";
				text.style.fontWeight = "500";
				text.style.color = "var(--cust-ink-soft)";
			} else {
				circle.style.background = "var(--cust-surface-2)";
				circle.style.color = "var(--cust-ink-faint)";
				circle.style.borderColor = "var(--cust-line)";
				text.style.fontWeight = "500";
				text.style.color = "var(--cust-ink-faint)";
			}
		});

		// Update buttons
		const backBtn = document.getElementById("cust-address-modal-back");
		const nextBtn = document.getElementById("cust-address-modal-next");
		const saveBtn = document.getElementById("cust-address-modal-save");

		if (backBtn) backBtn.style.display = step > 1 ? "block" : "none";
		if (nextBtn) nextBtn.style.display = step < 4 ? "block" : "none";
		if (saveBtn) saveBtn.style.display = step === 4 ? "block" : "none";

		// If review step, render summary
		if (step === 4) {
			this.renderAddrWizReviewSummary();
		}
	}

	renderAddrWizReviewSummary() {
		const reviewDiv = document.getElementById("am-review-summary");
		if (!reviewDiv) return;

		const addressTitle = document.getElementById("am-address-title").value.trim();
		const addressType = document.getElementById("am-address-type").value;
		const addressLine1 = document.getElementById("am-address-line1").value.trim();
		const addressLine2 = document.getElementById("am-address-line2").value.trim();
		const city = document.getElementById("am-city").value.trim();
		const state = document.getElementById("am-state").value.trim();
		const country = document.getElementById("am-country").value.trim();
		const pincode = document.getElementById("am-pincode").value.trim();
		const gstin = document.getElementById("am-gstin").value.trim();
		const gstCategory = document.getElementById("am-gst-category").value;
		const taxCategory = document.getElementById("am-tax-category").value;
		const isPrimaryBilling = document.getElementById("am-is-primary-billing").checked;
		const isPrimaryShipping = document.getElementById("am-is-primary-shipping").checked;
		const isDisabled = document.getElementById("am-disabled").checked;

		// Format address lines nicely
		const line2Html = addressLine2 ? `<div>${escapeHTML(addressLine2)}</div>` : "";
		const cityStatePin = [city, state].filter(Boolean).join(", ") + (pincode ? ` - ${pincode}` : "");

		reviewDiv.innerHTML = `
			<h4 style="margin: 0 0 16px 0; font-weight: 700; font-size: 14.5px; color: var(--cust-primary); display: flex; align-items: center; gap: 6px;"><i class="ti ti-circle-check-filled" style="font-size: 17px; color: var(--cust-primary);"></i> Review details before saving</h4>
			
			<div class="cust-review-grid">
				<!-- Card 1: Location & Details -->
				<div style="background: var(--cust-surface); border: 1px solid var(--cust-line); border-radius: 12px; padding: 16px; box-shadow: var(--cust-shadow); display: flex; flex-direction: column; gap: 12px;">
					<h4 style="margin: 0; font-weight: 700; font-size: 13.5px; color: var(--cust-primary); display: flex; align-items: center; gap: 6px; border-bottom: 1px solid var(--cust-line-soft); padding-bottom: 6px;"><i class="ti ti-map-pin" style="font-size: 15px;"></i> Address Details</h4>
					<div style="font-size: 13px; display: flex; flex-direction: column; gap: 8px;">
						<div style="display: flex; justify-content: space-between; border-bottom: 1px dashed var(--cust-line-soft); padding-bottom: 4px;"><span style="color: var(--cust-ink-soft); font-weight: 500;">Title:</span> <strong style="color: var(--cust-ink);">${escapeHTML(addressTitle)}</strong></div>
						<div style="display: flex; justify-content: space-between; border-bottom: 1px dashed var(--cust-line-soft); padding-bottom: 4px;"><span style="color: var(--cust-ink-soft); font-weight: 500;">Type:</span> <span class="cust-tag status-open" style="font-weight: 700; padding: 2px 6px; border: none; font-size: 10px; text-transform: uppercase;">${escapeHTML(addressType)}</span></div>
						
						<!-- Formatted Address Box -->
						<div style="margin-top: 4px; padding: 10px; background: var(--cust-surface-2); border: 1px solid var(--cust-line-soft); border-radius: 8px; font-size: 12.5px; line-height: 1.5; color: var(--cust-ink);">
							<div style="font-weight: 700; margin-bottom: 4px; color: var(--cust-ink-soft); font-size: 11px; text-transform: uppercase; letter-spacing: 0.02em;">Postal Address</div>
							<div>${escapeHTML(addressLine1)}</div>
							${line2Html}
							<div>${escapeHTML(cityStatePin)}</div>
							<div style="font-weight: 600; margin-top: 2px;">${escapeHTML(country)}</div>
						</div>
					</div>
				</div>

				<!-- Card 2: Tax & Configuration Options -->
				<div style="background: var(--cust-surface); border: 1px solid var(--cust-line); border-radius: 12px; padding: 16px; box-shadow: var(--cust-shadow); display: flex; flex-direction: column; gap: 12px;">
					<h4 style="margin: 0; font-weight: 700; font-size: 13.5px; color: var(--cust-primary); display: flex; align-items: center; gap: 6px; border-bottom: 1px solid var(--cust-line-soft); padding-bottom: 6px;"><i class="ti ti-receipt" style="font-size: 15px;"></i> Tax & Options</h4>
					<div style="font-size: 13px; display: flex; flex-direction: column; gap: 10px;">
						<div style="display: flex; justify-content: space-between; border-bottom: 1px dashed var(--cust-line-soft); padding-bottom: 4px;"><span style="color: var(--cust-ink-soft); font-weight: 500;">GSTIN:</span> <strong style="color: var(--cust-ink); font-variant-numeric: tabular-nums;">${escapeHTML(gstin || "—")}</strong></div>
						<div style="display: flex; justify-content: space-between; border-bottom: 1px dashed var(--cust-line-soft); padding-bottom: 4px;"><span style="color: var(--cust-ink-soft); font-weight: 500;">GST Category:</span> <strong style="color: var(--cust-ink);">${escapeHTML(gstCategory || "—")}</strong></div>
						<div style="display: flex; justify-content: space-between; border-bottom: 1px dashed var(--cust-line-soft); padding-bottom: 4px;"><span style="color: var(--cust-ink-soft); font-weight: 500;">Tax Category:</span> <strong style="color: var(--cust-ink);">${escapeHTML(taxCategory || "—")}</strong></div>
						
						<!-- Preference Tags -->
						<div style="display: flex; flex-direction: column; gap: 8px; margin-top: 4px;">
							<div style="display: flex; justify-content: space-between; align-items: center;">
								<span style="color: var(--cust-ink-soft); font-weight: 500;">Preferred Billing:</span>
								<span class="cust-tag" style="font-weight: 700; font-size: 10px; border: none; text-transform: uppercase; padding: 2px 6px; background: ${isPrimaryBilling ? "var(--cust-primary-soft)" : "var(--cust-surface-2)"}; color: ${isPrimaryBilling ? "var(--cust-primary)" : "var(--cust-ink-faint)"};">${isPrimaryBilling ? "Yes" : "No"}</span>
							</div>
							<div style="display: flex; justify-content: space-between; align-items: center;">
								<span style="color: var(--cust-ink-soft); font-weight: 500;">Preferred Shipping:</span>
								<span class="cust-tag" style="font-weight: 700; font-size: 10px; border: none; text-transform: uppercase; padding: 2px 6px; background: ${isPrimaryShipping ? "var(--cust-primary-soft)" : "var(--cust-surface-2)"}; color: ${isPrimaryShipping ? "var(--cust-primary)" : "var(--cust-ink-faint)"};">${isPrimaryShipping ? "Yes" : "No"}</span>
							</div>
							<div style="display: flex; justify-content: space-between; align-items: center;">
								<span style="color: var(--cust-ink-soft); font-weight: 500;">Status:</span>
								<span class="cust-tag" style="font-weight: 700; font-size: 10px; border: none; text-transform: uppercase; padding: 2px 6px; background: ${isDisabled ? "var(--cust-danger-soft)" : "var(--cust-good-soft)"}; color: ${isDisabled ? "var(--cust-danger)" : "var(--cust-good)"};">${isDisabled ? "Disabled" : "Active"}</span>
							</div>
						</div>
					</div>
				</div>
			</div>
		`;
	}

	closeAddressModal() {
		const modal = document.getElementById("cust-address-modal-overlay");
		if (modal) {
			modal.classList.remove("is-on");
		}
	}

	async loadcustomer({ reset = false, saved_filters = [], override_filters = {} } = {}) {
		return new Promise((resolve, reject) => {
			if (!this.pageSize) this.pageSize = 20;
			if (this._fetch_in_process) {
				return resolve();
			}

			this._fetch_in_process = true;

			try {
				if (reset) {
					this.all_customers = [];
					this.visible_count = 0;
				}

				const wrapper = this.wrapper[0] || this.wrapper;

				const accountManagerSelect = wrapper.querySelector('[data-table-filter="account_manager"]');
				const territorySelect = wrapper.querySelector('[data-table-filter="territory"]');
				const customerGroupSelect = wrapper.querySelector('[data-table-filter="customer_group"]');
				const customerNameInput = wrapper.querySelector('[data-table-filter="customer_name"]');

				this.active_filters.account_manager = override_filters.account_manager !== undefined
					? override_filters.account_manager
					: (accountManagerSelect?.value || "");

				this.active_filters.territory = override_filters.territory !== undefined
					? override_filters.territory
					: (territorySelect?.value || "");

				this.active_filters.customer_group = override_filters.customer_group !== undefined
					? override_filters.customer_group
					: (customerGroupSelect?.value || "");

				this.active_filters.customer_name = override_filters.customer_name !== undefined
					? override_filters.customer_name
					: (customerNameInput?.value?.trim() || "");

				// Sync seg active state
				this.seg = this.active_filters.customer_group || "All";

				const normalizedFilters = (saved_filters || []).map(f => {
					if (Array.isArray(f)) {
						let field = "";
						let operatorRaw = "=";
						let valueRaw = "";

						if (f.length >= 4) {
							[, field, operatorRaw, valueRaw] = f;
						} else if (f.length === 3) {
							[field, operatorRaw, valueRaw] = f;
						}
						const operator = (operatorRaw || "=").toLowerCase();
						let value = valueRaw;
						if (operator === "between" && typeof value === "string" && value.includes(",")) {
							value = value.split(",").map(v => v.trim());
						}
						return { field, operator, value };
					}
					if (typeof f === "object" && f !== null) {
						const field = f.fieldname || f.field || "";
						const operator = (f.operator || "=").toLowerCase();
						let value = f.value;
						if (operator === "between" && typeof value === "string" && value.includes(",")) {
							value = value.split(",").map(v => v.trim());
						}
						return { field, operator, value };
					}
					return {};
				});

				const filtersPayload = normalizedFilters.map(f => {
					if (f.field && f.operator) {
						let val = f.value;
						if (f.operator === "between") {
							if (typeof val === "string" && val.includes(",")) {
								val = val.split(",").map(v => v.trim());
							} else if (!Array.isArray(val)) {
								val = [val, val];
							}
						}
						return [f.field, f.operator, val];
					}
					return f;
				});

				frappe.call({
					method: "renewal_module.custom_module.page.customer_list.customer_list.get_customer_list",
					args: {
						start: reset ? 0 : this.all_customers.length,
						page_length: this.pageSize,
						account_manager: this.active_filters.account_manager,
						territory: this.active_filters.territory,
						customer_name: this.active_filters.customer_name,
						customer_group: this.active_filters.customer_group,
						filters: JSON.stringify(filtersPayload)
					},
					callback: (r) => {
						try {
							if (!r || !r.message) {
								if (reset) {
									this.all_customers = [];
									this.total_records = 0;
								}
								this.renderList();
								this._fetch_in_process = false;
								return resolve();
							}
							const { rows = [], total = 0 } = r.message || {};
							this.total_records = Number.isFinite(total) ? parseInt(total, 10) : (rows.length || 0);
							if (reset) {
								this.all_customers = Array.isArray(rows) ? rows.slice() : [];
							} else if (Array.isArray(rows) && rows.length > 0) {
								this.all_customers = [...(this.all_customers || []), ...rows];
							}
							this.visible_count = Math.min((this.all_customers || []).length, this.total_records);

							if (this.total_records === 0) {
								this.all_customers = [];
								this.visible_count = 0;
							}

							this.renderSegs();
							this.renderList();
							resolve();
						}
						catch (err) {
							reject(err);
						}
						finally {
							this._fetch_in_process = false;
						}
					},
					error: (err) => {
						this._fetch_in_process = false;
						reject(err);
					}
				});
			} catch (err) {
				this._fetch_in_process = false;
				reject(err);
			}
		});
	}

	// ---- fetch filter options and populate selects ----
	async loadFilters() {
		try {
			let filters = this.filtersData;
			if (!filters) {
				const res = await frappe.call({
					method: "renewal_module.custom_module.page.customer_list.customer_list.get_customer_filters"
				});
				filters = (res && res.message) ? res.message : {};
				this.filtersData = filters;
			}

			this.populateFilter("account_manager", filters.account_manager);
			this.populateFilter("territory", filters.territory);
			this.populateFilter("customer_group", filters.customer_group);

		} catch (err) {
			console.error("loadFilters error:", err);
		}
	}

	populateFilter(fieldname, list) {
		const select = document.querySelector(`select[data-table-filter="${fieldname}"]`);
		if (!select) return;

		const oldValue = select.value || "";
		const label = fieldname.replace("_", " ").replace(/\b\w/g, c => c.toUpperCase());
		select.innerHTML = `<option value="">${label}</option>`;

		(list || []).forEach(item => {
			const val = typeof item === "string" ? item : (item.value ?? "");
			const lbl = typeof item === "string" ? item : (item.label ?? val);

			const opt = document.createElement("option");
			opt.value = val;
			opt.textContent = lbl;
			select.appendChild(opt);
		});

		if ([...select.options].some(o => o.value === oldValue)) {
			select.value = oldValue;
		}
		this.syncPlaceholder(select);
	}

	syncPlaceholder(select) {
		if (!select) return;
		if (!select.value) {
			select.classList.add("placeholder");
		} else {
			select.classList.remove("placeholder");
		}
	}

	saveFiltersToSession() {
		try {
			const wrapper = this.wrapper[0] || this.wrapper;
			const territory = wrapper.querySelector('[data-table-filter="territory"]')?.value || "";
			const account_mgr = wrapper.querySelector('[data-table-filter="account_manager"]')?.value || "";
			const customer_grp = wrapper.querySelector('[data-table-filter="customer_group"]')?.value || "";
			const customer_name = wrapper.querySelector('[data-table-filter="customer_name"]')?.value?.trim() || "";
			const saved_filters = this.saved_filters || [];

			sessionStorage.setItem("customer_list_filters", JSON.stringify({
				territory,
				account_manager: account_mgr,
				customer_group: customer_grp,
				customer_name: customer_name,
				saved_filters
			}));
		} catch (e) {
			console.error("Failed to save filters to session:", e);
		}
	}

	restoreFilters() {
		const wrapper = this.wrapper[0] || this.wrapper;
		const param = new URLSearchParams(window.location.search);

		let territory = param.get("territory");
		let account_mgr = param.get("account_manager");
		let customer_grp = param.get("customer_group");
		let customer_name = param.get("customer_name");
		let filters_encoded = param.get("filters");

		const hasUrlParams = territory !== null || account_mgr !== null || customer_grp !== null || customer_name !== null || filters_encoded !== null;

		let saved_filters = [];

		if (!hasUrlParams) {
			try {
				const stored = sessionStorage.getItem("customer_list_filters");
				if (stored) {
					const data = JSON.parse(stored);
					territory = data.territory || "";
					account_mgr = data.account_manager || "";
					customer_grp = data.customer_group || "";
					customer_name = data.customer_name || "";
					saved_filters = data.saved_filters || [];
				}
			} catch (e) {
				console.error("Failed to parse stored filters:", e);
			}
		} else {
			territory = territory || "";
			account_mgr = account_mgr || "";
			customer_grp = customer_grp || "";
			customer_name = customer_name || "";

			if (filters_encoded) {
				try {
					const decoded = decodeURIComponent(filters_encoded);
					const parsed = JSON.parse(decoded);
					saved_filters = parsed.map(f => {
						if (f[2] === "Equals") f[2] = "=";
						if (f[2] === "Not Equal") f[2] = "!=";
						return [f[0], f[1], f[2], f[3], f[4] ?? false];
					});
				} catch (e) {
					console.error("Failed to decode advanced filters:", e);
				}
			}
		}

		this.active_filters.territory = territory || "";
		this.active_filters.account_manager = account_mgr || "";
		this.active_filters.customer_group = customer_grp || "";
		this.active_filters.customer_name = customer_name || "";
		this.saved_filters = saved_filters;

		const territorySel = wrapper.querySelector('[data-table-filter="territory"]');
		const accountMgrSel = wrapper.querySelector('[data-table-filter="account_manager"]');
		const customerGrpSel = wrapper.querySelector('[data-table-filter="customer_group"]');
		const customerNameInput = wrapper.querySelector('[data-table-filter="customer_name"]');

		if (territorySel) {
			territorySel.value = this.active_filters.territory;
			this.syncPlaceholder(territorySel);
		}
		if (accountMgrSel) {
			accountMgrSel.value = this.active_filters.account_manager;
			this.syncPlaceholder(accountMgrSel);
		}
		if (customerGrpSel) {
			customerGrpSel.value = this.active_filters.customer_group;
			this.syncPlaceholder(customerGrpSel);
		}
		if (customerNameInput) {
			customerNameInput.value = this.active_filters.customer_name;
			this.syncPlaceholder(customerNameInput);
		}

		this.seg = this.active_filters.customer_group || "All";

		this.updateUrlWithFilters(this.saved_filters);
	}

	updateUrlWithFilters(filters) {
		try {
			const url = new URL(window.location.href);

			const territory = document.querySelector('[data-table-filter="territory"]')?.value || "";
			const account_mgr = document.querySelector('[data-table-filter="account_manager"]')?.value || "";
			const customer_grp = document.querySelector('[data-table-filter="customer_group"]')?.value || "";
			const customer_name = document.querySelector('[data-table-filter="customer_name"]')?.value?.trim() || "";

			territory ? url.searchParams.set("territory", territory) : url.searchParams.delete("territory");
			account_mgr ? url.searchParams.set("account_manager", account_mgr) : url.searchParams.delete("account_manager");
			customer_grp ? url.searchParams.set("customer_group", customer_grp) : url.searchParams.delete("customer_group");
			customer_name ? url.searchParams.set("customer_name", customer_name) : url.searchParams.delete("customer_name");

			if (filters && filters.length) {
				url.searchParams.set("filters", encodeURIComponent(JSON.stringify(filters)));
			} else {
				url.searchParams.delete("filters");
			}

			window.history.replaceState({}, "", url.toString());

			this.saveFiltersToSession();
		} catch (err) {
			console.error("updateUrlWithFilters error:", err);
		}
	}

	applyUrlFilters() {
		this.restoreFilters();
	}

	bind_events() {
		const me = this;
		const wrapper = this.wrapper[0] || this.wrapper;

		me.setupSavedFilters();

		const accountmanagerFilter = wrapper.querySelector('[data-table-filter="account_manager"]');
		const territoryFilter = wrapper.querySelector('[data-table-filter="territory"]');
		const customerGroupFilter = wrapper.querySelector('[data-table-filter="customer_group"]');
		const customerNameFilter = wrapper.querySelector('[data-table-filter="customer_name"]');
		const filterButton = wrapper.querySelector('.filter-button');
		const clearFilterButton = wrapper.querySelector('.filter-x-button');

		const selectAll = wrapper.querySelector('#customercheckAll');

		const updateSelectAllState = () => {
			const checkboxes = wrapper.querySelectorAll("tbody .row-check");
			const allChecked = checkboxes.length > 0 && [...checkboxes].every(cb => cb.checked);
			if (selectAll) {
				selectAll.checked = allChecked;
			}
		};

		if (selectAll) {
			selectAll.addEventListener("change", e => {
				const checkboxes = wrapper.querySelectorAll("tbody .row-check");
				checkboxes.forEach(cb => {
					cb.checked = e.target.checked;
					const id = cb.dataset.id;
					if (id) {
						if (e.target.checked) {
							this.selected_customers.add(id);
						} else {
							this.selected_customers.delete(id);
						}
					}
				});
				this.updateActionBarState();
			});
		}

		document.getElementById("cust-tbody").addEventListener("click", e => {
			const checkboxCell = e.target.closest("td");
			if (checkboxCell && checkboxCell.firstElementChild && checkboxCell.firstElementChild.classList.contains("row-check")) {
				const checkbox = checkboxCell.querySelector(".row-check");
				if (checkbox && e.target !== checkbox) {
					checkbox.checked = !checkbox.checked;
				}

				const id = checkbox.dataset.id;
				if (id) {
					if (checkbox.checked) {
						this.selected_customers.add(id);
					} else {
						this.selected_customers.delete(id);
					}
				}

				updateSelectAllState();
				this.updateActionBarState();
				return;
			}
			if (e.target.classList.contains("row-check")) {
				const id = e.target.dataset.id;
				if (id) {
					if (e.target.checked) {
						this.selected_customers.add(id);
					} else {
						this.selected_customers.delete(id);
					}
				}
				updateSelectAllState();
				this.updateActionBarState();
				return;
			}
			const r = e.target.closest("tr[data-id]");
			if (r) frappe.set_route("customer-list", r.dataset.id);
		});

		const custSegs = document.getElementById("cust-segs");
		if (custSegs) {
			custSegs.addEventListener("click", e => {
				const b = e.target.closest(".cust-seg");
				if (b) {
					this.seg = b.dataset.seg;
					if (customerGroupFilter) {
						customerGroupFilter.value = this.seg === "All" ? "" : this.seg;
						this.syncPlaceholder(customerGroupFilter);
					}
					this.loadcustomer({ reset: true, saved_filters: this.saved_filters });
					this.updateUrlWithFilters(this.saved_filters);
				}
			});
		}

		if (accountmanagerFilter) {
			accountmanagerFilter.addEventListener("change", () => {
				this.syncPlaceholder(accountmanagerFilter);
				this.loadcustomer({ reset: true, saved_filters: this.saved_filters });
				this.updateUrlWithFilters(this.saved_filters);
			});
		}

		if (territoryFilter) {
			territoryFilter.addEventListener("change", () => {
				this.syncPlaceholder(territoryFilter);
				this.loadcustomer({ reset: true, saved_filters: this.saved_filters });
				this.updateUrlWithFilters(this.saved_filters);
			});
		}

		if (customerGroupFilter) {
			customerGroupFilter.addEventListener("change", () => {
				this.syncPlaceholder(customerGroupFilter);
				this.loadcustomer({ reset: true, saved_filters: this.saved_filters });
				this.updateUrlWithFilters(this.saved_filters);
			});
		}

		if (customerNameFilter) {
			customerNameFilter.addEventListener("input", () => {
				this.syncPlaceholder(customerNameFilter);
				this.loadcustomer({ reset: true, saved_filters: this.saved_filters });
				this.updateUrlWithFilters(this.saved_filters);
			});
		}

		// Helper to update advanced filter button count
		function update_filter_button_count($btn, count) {
			let $label = $btn.find(".button-label");
			$label.text(count > 0 ? `Filter (${count})` : "Filter");
		}

		// Initial advanced filter count sync
		setTimeout(() => {
			if (filterButton && this.saved_filters && this.saved_filters.length > 0) {
				update_filter_button_count($(filterButton), this.saved_filters.length);
			}
		}, 100);

		// Advanced filter popover toggle
		if (filterButton) {
			$(filterButton).on("click", async function (e) {
				e.preventDefault();
				e.stopPropagation();

				const $btn = $(this);

				// Toggle off if already open
				if ($btn.data("bs.popover")) {
					teardownGuards($btn);
					$btn.popover("dispose");
					return;
				}

				let popover_content = $('<div class="filter-area">');
				await frappe.model.with_doctype("Customer");

				let filter_group = new frappe.ui.FilterGroup({
					parent: popover_content,
					doctype: "Customer",
					on_change: function () {
						me.saved_filters = filter_group.get_filters();
					},
				});

				filter_group.update_filter_button = function () { };

				let lastDownInsidePopover = false;
				let lastDownOnRemove = false;

				function isDatepickerNode(node) {
					if (!node) return false;
					return !!node.closest && !!node.closest(
						'.flatpickr-calendar, .ui-datepicker, .datepicker, .bootstrap-datetimepicker-widget, .pika-single, .daterangepicker'
					);
				}

				function onDocMouseDownCapture(ev) {
					const inside = !!ev.target.closest(".filter-popover");
					const onRemove = !!ev.target.closest(".filter-popover .filter-remove, .filter-popover .remove-filter");
					const clickedDatepicker =
						isDatepickerNode(ev.target) ||
						(ev.composedPath && ev.composedPath().some(n => n && n.classList && (
							n.classList.contains('flatpickr-calendar') ||
							n.classList.contains('ui-datepicker') ||
							n.classList.contains('datepicker') ||
							n.classList.contains('bootstrap-datetimepicker-widget') ||
							n.classList.contains('pika-single') ||
							n.classList.contains('daterangepicker')
						)));
					lastDownInsidePopover = inside || clickedDatepicker;
					lastDownOnRemove = onRemove;
				}

				function onDatepickerPointerDown(ev) {
					if (isDatepickerNode(ev.target)) {
						lastDownInsidePopover = true;
					}
				}

				document.addEventListener("mousedown", onDocMouseDownCapture, true);
				document.addEventListener("pointerdown", onDatepickerPointerDown, true);

				popover_content.on("pointerdown", ".filter-remove, .remove-filter", function (ev) {
					ev.stopPropagation();
					lastDownInsidePopover = true;
					lastDownOnRemove = true;
				});

				setTimeout(() => {
					if (me.saved_filters && me.saved_filters.length) {
						filter_group.add_filters(me.saved_filters);
					} else {
						filter_group.add_filter("Customer", "name", "=", "", false);
					}
				}, 0);

				let footer = $(`
					<div class="filter-action-buttons mt-1" style="display:flex; justify-content:space-between; align-items:center; margin-top: 10px;">
						<button class="text-muted add-filter btn btn-xs" style="background:transparent; border:none; color:#6b7280; cursor:pointer;">+ Add a Filter</button>
						<div>
							<button class="btn btn-secondary btn-xs clear-filters" style="margin-right:6px;">Clear</button>
							<button class="btn btn-primary btn-xs apply-filters">Apply</button>
						</div>
					</div>
				`);

				popover_content.find(".filter-action-buttons").remove();
				popover_content.append(footer);
				footer.find('.add-filter').off("click").on("click", () => filter_group.add_filter("Customer", "name", "=", "", false));

				footer.find('.clear-filters').off("click").on("click", () => {
					if (filter_group) filter_group.clear_filters();
					me.saved_filters = [];
					update_filter_button_count($btn, 0);
					me.updateUrlWithFilters([]);
					me.loadcustomer({ reset: true, saved_filters: [] });
					closePopover($btn);
				});

				footer.find('.apply-filters').off("click").on("click", () => {
					if (filter_group) {
						me.saved_filters = filter_group.get_filters();
						me.updateUrlWithFilters(me.saved_filters);
						update_filter_button_count($btn, me.saved_filters.length);
						me.loadcustomer({ reset: true, saved_filters: me.saved_filters });
					}
					closePopover($btn);
				});

				// placement: "bottom-end" aligns the popover's RIGHT edge with the filter button's RIGHT edge,
				// so the popover extends LEFTWARD — away from the "+ New Customers" button to the right.
				$btn.popover({
					html: true,
					placement: "bottom",
					content: popover_content,
					trigger: "manual",
					container: document.body,
					template: `<div class="popover filter-popover fade bs-popover-bottom" role="tooltip"><div class="arrow"></div><div class="popover-body popover-content"></div></div>`,
					popperConfig: {
						modifiers: [
							{ name: 'offset', options: { offset: [0, 4] } },
							{ name: 'arrow', options: { element: '.arrow', padding: 6 } },
							{ name: 'preventOverflow', options: { padding: 10, altBoundary: true, tether: false } }
						]
					}
				}).popover("show");

				function adjustFlatpickr(input) {
					if (input._flatpickr && !input._flatpickr_adjusted) {
						const fp = input._flatpickr;
						if (fp.calendarContainer && fp.calendarContainer.parentNode !== document.body) {
							document.body.appendChild(fp.calendarContainer);
						}
						if (!fp.config.onOpen) {
							fp.config.onOpen = [];
						} else if (!Array.isArray(fp.config.onOpen)) {
							fp.config.onOpen = [fp.config.onOpen];
						}
						fp.config.onOpen.push(function (selectedDates, dateStr, instance) {
							setTimeout(() => {
								const calendar = instance.calendarContainer;
								const inputEl = instance.element;
								if (calendar && inputEl) {
									const rect = inputEl.getBoundingClientRect();
									const calendarWidth = calendar.offsetWidth || 307;
									let left = rect.right + window.scrollX - calendarWidth;
									if (left < 10) left = 10;
									let top = rect.bottom + window.scrollY;
									const calendarHeight = calendar.offsetHeight || 300;
									if (rect.bottom + calendarHeight > window.innerHeight && rect.top - calendarHeight > 10) {
										top = rect.top + window.scrollY - calendarHeight;
									}
									calendar.style.left = left + "px";
									calendar.style.top = top + "px";
								}
							}, 0);
						});
						input._flatpickr_adjusted = true;
					}
				}

				setTimeout(() => {
					const calendars = document.querySelectorAll(".filter-popover .flatpickr-input");
					calendars.forEach(input => { adjustFlatpickr(input); });
				}, 300);

				popover_content.on("focusin click", ".flatpickr-input", function () {
					adjustFlatpickr(this);
				});

				function isInsidePopoverOrBtn(event) {
					if ($(event.target).closest(".filter-popover, .filter-actions").length) return true;
					const oe = event.originalEvent || event;
					if (oe && typeof oe.composedPath === "function") {
						const path = oe.composedPath();
						if (path.some(node => node && node.classList && (
							node.classList.contains('filter-popover') ||
							node.classList.contains('filter-actions') ||
							node.classList.contains('filter-button') ||
							node.classList.contains('flatpickr-calendar') ||
							node.classList.contains('ui-datepicker') ||
							node.classList.contains('datepicker') ||
							node.classList.contains('bootstrap-datetimepicker-widget') ||
							node.classList.contains('pika-single') ||
							node.classList.contains('daterangepicker')
						))) {
							return true;
						}
					}
					if (isDatepickerNode(event.target)) return true;
					return false;
				}

				const onDocClick = function (event) {
					const pathInside = isInsidePopoverOrBtn(event);
					if (lastDownOnRemove || lastDownInsidePopover || pathInside) {
						lastDownOnRemove = false;
						return;
					}
					closePopover($btn);
				};

				$(document).on("click.filterPopover", onDocClick);
				$btn.data("guardHandlers", { onDocClick, onDocMouseDownCapture, onDatepickerPointerDown });

				function closePopover($b) {
					teardownGuards($b);
					$b.popover("dispose");
				}

				function teardownGuards($b) {
					const guards = $b.data("guardHandlers");
					if (guards) {
						$(document).off("click.filterPopover", guards.onDocClick);
						document.removeEventListener("mousedown", guards.onDocMouseDownCapture, true);
						document.removeEventListener("pointerdown", guards.onDatepickerPointerDown, true);
						$b.removeData("guardHandlers");
					}
				}
			});
		}

		if (clearFilterButton) {
			clearFilterButton.addEventListener("click", () => {
				this.saved_filters = [];
				if (accountmanagerFilter) accountmanagerFilter.value = "";
				if (territoryFilter) territoryFilter.value = "";
				if (customerGroupFilter) customerGroupFilter.value = "";
				if (customerNameFilter) customerNameFilter.value = "";

				this.syncPlaceholder(accountmanagerFilter);
				this.syncPlaceholder(territoryFilter);
				this.syncPlaceholder(customerGroupFilter);
				this.syncPlaceholder(customerNameFilter);

				this.active_filters = {
					account_manager: "",
					territory: "",
					customer_group: "",
					customer_name: "",
				};

				this._fetch_in_process = false;
				this.loadcustomer({ reset: true, saved_filters: [] });

				if (filterButton) {
					update_filter_button_count($(filterButton), 0);
				}
				this.updateUrlWithFilters([]);
			});
		}

		document.getElementById("cust-pager").addEventListener("click", e => {
			const ps = e.target.closest(".btn-paging");
			if (ps) {
				this.pageSize = +ps.dataset.value;
				this.loadcustomer({ reset: true, saved_filters: this.saved_filters });
				return;
			}
			if (e.target.closest("#cust-loadmore")) {
				this.loadcustomer({ reset: false, saved_filters: this.saved_filters });
			}
		});

		document.getElementById("cust-back").addEventListener("click", () => {
			frappe.set_route("customer-list");
		});

		document.getElementById("cust-tabs").addEventListener("click", e => {
			const t = e.target.closest(".cust-tab");
			if (!t) return;
			document.querySelectorAll(".cust-tab").forEach(x => x.classList.toggle("is-on", x === t));
			document.querySelectorAll(".cust-pane").forEach(p => p.classList.toggle("is-on", p.dataset.pane === t.dataset.pane));
		});

		document.getElementById("cd-edit").addEventListener("click", () => {
			this.editing = !this.editing;
			document.getElementById("cust-detail-view").classList.toggle("is-editing", this.editing);
			document.getElementById("cd-edit").innerHTML = this.editing ? '<i class="ti ti-check"></i>Done' : '<i class="ti ti-pencil"></i>Edit';
		});

		document.getElementById("cust-detail-view").addEventListener("click", e => {
			const viewContactDetailBtn = e.target.closest('[data-action="view-contact-detail"]') || e.target.closest(".cust-contact-name") || e.target.closest(".cust-contact-row");
			if (viewContactDetailBtn && !e.target.closest('[data-action="edit-contact"]') && !e.target.closest('.cust-toggle') && !e.target.closest('.cust-contact-copy-row')) {
				const docId = viewContactDetailBtn.dataset.id || viewContactDetailBtn.closest(".cust-contact-row")?.dataset.id;
				if (docId) {
					this.openContactDetailSidePanel(docId);
				}
				return;
			}

			const editContactBtn = e.target.closest('[data-action="edit-contact"]');
			if (editContactBtn) {
				const docId = editContactBtn.dataset.id;
				if (docId) {
					this.openContactModal(docId);
				}
				return;
			}

			const editAddressBtn = e.target.closest('[data-action="edit-address"]');
			if (editAddressBtn) {
				const docId = editAddressBtn.dataset.id;
				if (docId) {
					this.openAddressModal(docId);
				}
				return;
			}

			const span = e.target.closest(".cust-ed");
			if (!span) return;

			const key = span.dataset.k;
			if (key === "customer_name") {
				this.openCustomerRenamePopup(this.active.name);
				return;
			}
			if (key === "account_manager") {

				const userRoles = frappe?.user_roles || [];
				const isPrivilegedUser =
					userRoles.includes("System Manager") ||
					userRoles.includes("Administrator") ||
					frappe?.session?.user === "Administrator";

				if (isPrivilegedUser) {
					this.openAccountManagerDialog();
				} else {
					frappe.call({
						method: "renewal_module.custom_module.page.customer_list.customer_list.can_change_account_manager",
						args: { customer_id: this.active.name },
						callback: (r) => {
							const allowed = !!(r?.message?.allowed);
							if (!allowed) {
								frappe.msgprint(__("You do not have permission to change the Account Manager."));
								return;
							}
							this.openAccountManagerDialog();
						}
					});
				}
				return;
			}
			if (["customer_type", "territory", "gstin", "pan", "tax_category"].includes(key)) {

				const is_account_manager = this.active.account_manager && (this.active.account_manager === frappe.session.user);
				const hasWritePermission = this.customer_permissions && this.customer_permissions.write;
				const userRoles = frappe?.user_roles || [];
				const isPrivilegedUser =
					userRoles.includes("System Manager") ||
					userRoles.includes("Administrator") ||
					frappe?.session?.user === "Administrator";

				if (isPrivilegedUser || is_account_manager || hasWritePermission) {
					this.openFieldEditDialog(key);
				} else {
					const label = (this.getFieldConfig(key) || {}).label || key;
					frappe.msgprint(__("You do not have permission to edit {0}.", [label]));
				}
				return;
			}

			if (!this.editing || span.dataset.editing) return;
			const val = span.dataset.val ?? span.textContent.trim();
			const inp = document.createElement("input");
			inp.className = "cust-ed-input";
			inp.value = val;
			inp.style.width = Math.max(60, span.offsetWidth + 24) + "px";
			span.dataset.editing = "1";
			span.textContent = "";
			span.appendChild(inp);
			inp.focus();
			inp.select();

			const commit = () => {
				span.textContent = inp.value;
				span.dataset.val = inp.value;
				delete span.dataset.editing;
			};
			inp.addEventListener("blur", commit);
			inp.addEventListener("keydown", ev => {
				if (ev.key === "Enter") inp.blur();
				else if (ev.key === "Escape") {
					inp.value = val;
					inp.blur();
				}
			});
		});

		// cd-connections click is now handled inside renderConnections() per render cycle

		document.getElementById("cd-add-contact").addEventListener("click", () => {
			this.openContactModal();
		});

		const contactsSearch = document.getElementById("cd-contacts-search");
		if (contactsSearch) {
			contactsSearch.addEventListener("input", () => {
				this.renderContactsList();
			});
		}

		// Bind Designation and Department dropdown select / custom input toggles
		const desigSel = document.getElementById("cm-designation-select");
		const desigCust = document.getElementById("cm-designation-custom");
		const desigHid = document.getElementById("cm-designation");

		if (desigSel && desigCust && desigHid) {
			desigSel.addEventListener("change", () => {
				const val = desigSel.value;
				if (val === "Custom") {
					desigCust.style.display = "block";
					desigCust.value = "";
					desigHid.value = "";
				} else {
					desigCust.style.display = "none";
					desigHid.value = val;
				}
			});

			desigCust.addEventListener("input", () => {
				desigHid.value = desigCust.value.trim();
			});
		}

		const deptSel = document.getElementById("cm-department-select");
		const deptCust = document.getElementById("cm-department-custom");
		const deptHid = document.getElementById("cm-department");

		if (deptSel && deptCust && deptHid) {
			deptSel.addEventListener("change", () => {
				const val = deptSel.value;
				if (val === "Custom") {
					deptCust.style.display = "block";
					deptCust.value = "";
					deptHid.value = "";
				} else {
					deptCust.style.display = "none";
					deptHid.value = val;
				}
			});

			deptCust.addEventListener("input", () => {
				deptHid.value = deptCust.value.trim();
			});
		}

		// Bind custom contact modal action handlers
		const modalCloseBtn = document.getElementById("cust-contact-modal-close");
		if (modalCloseBtn) {
			modalCloseBtn.addEventListener("click", () => this.closeContactModal());
		}
		const modalCancelBtn = document.getElementById("cust-contact-modal-cancel");
		if (modalCancelBtn) {
			modalCancelBtn.addEventListener("click", () => this.closeContactModal());
		}

		// Bind Inline Add Email button
		const addEmailBtn = document.getElementById("cm-new-email-add-btn");
		if (addEmailBtn) {
			addEmailBtn.addEventListener("click", (e) => {
				e.preventDefault();
				const input = document.getElementById("cm-new-email");
				const primaryCheckbox = document.getElementById("cm-new-email-primary");
				const emailVal = (input.value || "").trim();
				if (!emailVal) {
					frappe.msgprint(__("Email Address is required."));
					return;
				}
				if (this.contactEmails.some(x => x.email_id === emailVal)) {
					frappe.msgprint(__("This email is already added."));
					return;
				}
				const isPrimary = primaryCheckbox.checked;
				if (isPrimary) {
					this.contactEmails.forEach(x => x.is_primary = 0);
				}
				this.contactEmails.push({
					email_id: emailVal,
					is_primary: isPrimary ? 1 : 0
				});
				input.value = "";
				primaryCheckbox.checked = false;
				this.renderModalEmails();
			});
		}

		// Bind Inline Add Phone button
		const addPhoneBtn = document.getElementById("cm-new-phone-add-btn");
		if (addPhoneBtn) {
			addPhoneBtn.addEventListener("click", (e) => {
				e.preventDefault();
				const input = document.getElementById("cm-new-phone");
				const primaryPhoneCheckbox = document.getElementById("cm-new-phone-primary-phone");
				const primaryMobileCheckbox = document.getElementById("cm-new-phone-primary-mobile");
				const phoneVal = (input.value || "").trim();
				if (!phoneVal) {
					frappe.msgprint(__("Phone Number is required."));
					return;
				}

				// Phone validation logic
				const formatRegex = /^\+?[0-9\s\-()]+$/;
				if (!formatRegex.test(phoneVal)) {
					frappe.msgprint(__("Phone number contains invalid characters. Only digits, spaces, hyphens, parentheses, and a leading + are allowed."));
					return;
				}

				let cleanPhone = phoneVal.replace(/\D/g, "");
				if (cleanPhone.startsWith("91") && cleanPhone.length === 12) {
					cleanPhone = cleanPhone.substring(2);
				} else if (cleanPhone.startsWith("1") && cleanPhone.length === 11) {
					cleanPhone = cleanPhone.substring(1);
				}

				if (cleanPhone.length !== 10) {
					frappe.msgprint(__("Phone number must be exactly 10 digits."));
					return;
				}

				if (this.contactPhones.some(x => x.phone === phoneVal)) {
					frappe.msgprint(__("This phone number is already added."));
					return;
				}
				const isPrimaryPhone = primaryPhoneCheckbox.checked;
				const isPrimaryMobile = primaryMobileCheckbox.checked;
				if (isPrimaryPhone) {
					this.contactPhones.forEach(x => x.is_primary_phone = 0);
				}
				if (isPrimaryMobile) {
					this.contactPhones.forEach(x => x.is_primary_mobile_no = 0);
				}
				this.contactPhones.push({
					phone: phoneVal,
					is_primary_phone: isPrimaryPhone ? 1 : 0,
					is_primary_mobile_no: isPrimaryMobile ? 1 : 0
				});
				input.value = "";
				primaryPhoneCheckbox.checked = false;
				primaryMobileCheckbox.checked = false;
				this.renderModalPhones();
			});
		}

		const modalNextBtn = document.getElementById("cust-contact-modal-next");
		if (modalNextBtn) {
			modalNextBtn.addEventListener("click", () => {
				if (this.contactWizStep === 1) {
					const firstName = document.getElementById("cm-first-name").value.trim();
					if (!firstName) {
						frappe.msgprint(__("First Name is required."));
						return;
					}
				}
				if (this.contactWizStep === 3) {
					const phoneInput = document.getElementById("cm-new-phone");
					const phoneVal = phoneInput ? phoneInput.value.trim() : "";
					if (phoneVal) {
						// Format check
						const formatRegex = /^\+?[0-9\s\-()]+$/;
						if (!formatRegex.test(phoneVal)) {
							frappe.msgprint(__("Phone number contains invalid characters. Only digits, spaces, hyphens, parentheses, and a leading + are allowed."));
							return;
						}

						let cleanPhone = phoneVal.replace(/\D/g, "");
						if (cleanPhone.startsWith("91") && cleanPhone.length === 12) {
							cleanPhone = cleanPhone.substring(2);
						} else if (cleanPhone.startsWith("1") && cleanPhone.length === 11) {
							cleanPhone = cleanPhone.substring(1);
						}

						if (cleanPhone.length !== 10) {
							frappe.msgprint(__("Phone number must be exactly 10 digits."));
							return;
						}

						if (this.contactPhones.some(x => x.phone === phoneVal)) {
							frappe.msgprint(__("This phone number is already added."));
							return;
						}

						const primaryPhoneCheckbox = document.getElementById("cm-new-phone-primary-phone");
						const primaryMobileCheckbox = document.getElementById("cm-new-phone-primary-mobile");
						const isPrimaryPhone = primaryPhoneCheckbox ? primaryPhoneCheckbox.checked : false;
						const isPrimaryMobile = primaryMobileCheckbox ? primaryMobileCheckbox.checked : false;

						if (isPrimaryPhone) {
							this.contactPhones.forEach(x => x.is_primary_phone = 0);
						}
						if (isPrimaryMobile) {
							this.contactPhones.forEach(x => x.is_primary_mobile_no = 0);
						}

						this.contactPhones.push({
							phone: phoneVal,
							is_primary_phone: isPrimaryPhone ? 1 : 0,
							is_primary_mobile_no: isPrimaryMobile ? 1 : 0
						});

						phoneInput.value = "";
						if (primaryPhoneCheckbox) primaryPhoneCheckbox.checked = false;
						if (primaryMobileCheckbox) primaryMobileCheckbox.checked = false;
						this.renderModalPhones();
					}
				}
				if (this.contactWizStep === 4) {
					const designation = document.getElementById("cm-designation").value.trim();
					const department = document.getElementById("cm-department").value.trim();
					const gender = document.getElementById("cm-gender").value;

					if (!designation) {
						frappe.msgprint(__("Designation is required."));
						return;
					}
					if (!department) {
						frappe.msgprint(__("Department is required."));
						return;
					}
					if (!gender) {
						frappe.msgprint(__("Gender is required."));
						return;
					}
				}
				this.setContactWizStep(this.contactWizStep + 1);
			});
		}

		const modalBackBtn = document.getElementById("cust-contact-modal-back");
		if (modalBackBtn) {
			modalBackBtn.addEventListener("click", () => {
				this.setContactWizStep(this.contactWizStep - 1);
			});
		}

		const modalSaveBtn = document.getElementById("cust-contact-modal-save");
		if (modalSaveBtn) {
			modalSaveBtn.addEventListener("click", () => {
				const docId = document.getElementById("cm-contact-id").value;
				const firstName = document.getElementById("cm-first-name").value.trim();
				const lastName = document.getElementById("cm-last-name").value.trim();
				const designation = document.getElementById("cm-designation").value.trim();
				const department = document.getElementById("cm-department").value.trim();
				const status = document.getElementById("cm-status").value;
				const gender = document.getElementById("cm-gender").value;
				const linkedin = document.getElementById("cm-linkedin").value.trim();
				const dob = document.getElementById("cm-dob").value;
				const isPrimary = document.getElementById("cm-is-primary").checked ? 1 : 0;
				const companyName = document.getElementById("cm-company-name").value.trim();
				const address = document.getElementById("cm-address").value;

				if (!firstName) {
					frappe.msgprint(__("First Name is required."));
					return;
				}

				if (!designation) {
					frappe.msgprint(__("Designation is required."));
					return;
				}

				if (!department) {
					frappe.msgprint(__("Department is required."));
					return;
				}

				if (!gender) {
					frappe.msgprint(__("Gender is required."));
					return;
				}

				if (modalSaveBtn.disabled) {
					console.warn("Save contact in progress. Duplicate click ignored.");
					return;
				}
				modalSaveBtn.disabled = true;
				const originalText = modalSaveBtn.innerHTML;
				modalSaveBtn.innerHTML = `<i class="ti ti-loader spin"></i> Saving...`;

				const restoreBtn = () => {
					modalSaveBtn.disabled = false;
					modalSaveBtn.innerHTML = originalText;
				};

				frappe.call({
					method: "renewal_module.custom_module.page.customer_list.customer_list.save_contact",
					args: {
						docname: docId || null,
						customer_id: this.active.name,
						first_name: firstName,
						last_name: lastName,
						designation: designation,
						department: department,
						status: status,
						gender: gender,
						is_primary: isPrimary,
						emails: JSON.stringify(this.contactEmails),
						phones: JSON.stringify(this.contactPhones),
						custom_linked_in: linkedin,
						date_of_birth: dob,
						company_name: companyName,
						address: address
					},
					callback: (r) => {
						restoreBtn();
						if (r.message) {
							frappe.show_alert({
								message: docId ? __("Contact updated successfully") : __("Contact created successfully"),
								indicator: "green"
							});
							this.closeContactModal();
							this.openDetail(this.active.name);
						}
					},
					error: (err) => {
						restoreBtn();
						console.error("Save contact failed", err);
					}
				});
			});
		}
		document.getElementById("cd-add-address").addEventListener("click", () => {
			this.openAddressModal();
		});

		const addrCloseBtn = document.getElementById("cust-address-modal-close");
		if (addrCloseBtn) {
			addrCloseBtn.addEventListener("click", () => this.closeAddressModal());
		}

		const addrCancelBtn = document.getElementById("cust-address-modal-cancel");
		if (addrCancelBtn) {
			addrCancelBtn.addEventListener("click", () => this.closeAddressModal());
		}

		const addrNextBtn = document.getElementById("cust-address-modal-next");
		if (addrNextBtn) {
			addrNextBtn.addEventListener("click", () => {
				if (this.addressWizStep === 1) {
					const title = document.getElementById("am-address-title").value.trim();
					if (!title) {
						frappe.msgprint(__("Address Title is required."));
						return;
					}
				} else if (this.addressWizStep === 2) {
					const line1 = document.getElementById("am-address-line1").value.trim();
					const city = document.getElementById("am-city").value.trim();
					const country = document.getElementById("am-country").value.trim();
					const pincode = document.getElementById("am-pincode").value.trim();

					if (!line1) {
						frappe.msgprint(__("Address Line 1 is required."));
						return;
					}
					if (!city) {
						frappe.msgprint(__("City is required."));
						return;
					}
					if (!country) {
						frappe.msgprint(__("Country is required."));
						return;
					}

					// Pincode validation
					if (pincode) {
						const isIndia = country.toLowerCase() === "india";
						if (isIndia) {
							const IndiaPinRegex = /^[1-9][0-9]{5}$/;
							if (!IndiaPinRegex.test(pincode)) {
								frappe.msgprint(__("Pincode for India must be exactly 6 digits and cannot start with 0."));
								return;
							}
						} else {
							const generalPinRegex = /^[a-zA-Z0-9\s\-]{3,10}$/;
							if (!generalPinRegex.test(pincode)) {
								frappe.msgprint(__("Please enter a valid Pincode / Postal Code (3-10 characters, alphanumeric)."));
								return;
							}
						}
					}
				} else if (this.addressWizStep === 3) {
					const gstin = document.getElementById("am-gstin").value.trim();
					if (gstin) {
						const gstinRegex = /^[0-9]{2}[A-Za-z]{5}[0-9]{4}[A-Za-z]{1}[1-9A-Za-z]{1}Z[0-9A-Za-z]{1}$/;
						if (!gstinRegex.test(gstin)) {
							frappe.msgprint(__("Please enter a valid Indian GSTIN format (e.g. 07AAAAA1111A1Z1). It must be exactly 15 characters long."));
							return;
						}
					}
				}
				this.setAddressWizStep(this.addressWizStep + 1);
			});
		}

		const addrBackBtn = document.getElementById("cust-address-modal-back");
		if (addrBackBtn) {
			addrBackBtn.addEventListener("click", () => {
				this.setAddressWizStep(this.addressWizStep - 1);
			});
		}

		const addrSaveBtn = document.getElementById("cust-address-modal-save");
		if (addrSaveBtn) {
			addrSaveBtn.addEventListener("click", () => {
				const docId = document.getElementById("am-address-id").value;
				const title = document.getElementById("am-address-title").value.trim();
				const type = document.getElementById("am-address-type").value;
				const line1 = document.getElementById("am-address-line1").value.trim();
				const line2 = document.getElementById("am-address-line2").value.trim();
				const city = document.getElementById("am-city").value.trim();
				const state = document.getElementById("am-state").value.trim();
				const country = document.getElementById("am-country").value.trim();
				const pincode = document.getElementById("am-pincode").value.trim();
				const gstin = document.getElementById("am-gstin").value.trim();
				const gstCategory = document.getElementById("am-gst-category").value;
				const taxCategory = document.getElementById("am-tax-category").value;
				const isPrimaryBilling = document.getElementById("am-is-primary-billing").checked ? 1 : 0;
				const isPrimaryShipping = document.getElementById("am-is-primary-shipping").checked ? 1 : 0;
				const disabled = document.getElementById("am-disabled").checked ? 1 : 0;

				if (!title || !line1 || !city || !country) {
					frappe.msgprint(__("Please fill all required fields in Step 1 and Step 2."));
					return;
				}

				// Pincode validation
				if (pincode) {
					const isIndia = country.toLowerCase() === "india";
					if (isIndia) {
						const IndiaPinRegex = /^[1-9][0-9]{5}$/;
						if (!IndiaPinRegex.test(pincode)) {
							frappe.msgprint(__("Pincode for India must be exactly 6 digits and cannot start with 0."));
							return;
						}
					} else {
						const generalPinRegex = /^[a-zA-Z0-9\s\-]{3,10}$/;
						if (!generalPinRegex.test(pincode)) {
							frappe.msgprint(__("Please enter a valid Pincode / Postal Code (3-10 characters, alphanumeric)."));
							return;
						}
					}
				}

				// GSTIN validation
				if (gstin) {
					const gstinRegex = /^[0-9]{2}[A-Za-z]{5}[0-9]{4}[A-Za-z]{1}[1-9A-Za-z]{1}Z[0-9A-Za-z]{1}$/;
					if (!gstinRegex.test(gstin)) {
						frappe.msgprint(__("Please enter a valid Indian GSTIN format (e.g. 07AAAAA1111A1Z1). It must be exactly 15 characters long."));
						return;
					}
				}

				if (addrSaveBtn.disabled) {
					console.warn("Save address in progress. Duplicate click ignored.");
					return;
				}
				addrSaveBtn.disabled = true;
				const originalText = addrSaveBtn.innerHTML;
				addrSaveBtn.innerHTML = `<i class="ti ti-loader spin"></i> Saving...`;

				const restoreBtn = () => {
					addrSaveBtn.disabled = false;
					addrSaveBtn.innerHTML = originalText;
				};

				frappe.call({
					method: "renewal_module.custom_module.page.customer_list.customer_list.save_address",
					args: {
						docname: docId || null,
						customer_id: this.active.name,
						address_title: title,
						address_type: type,
						address_line1: line1,
						address_line2: line2,
						city: city,
						state: state,
						country: country,
						pincode: pincode,
						gstin: gstin,
						tax_category: taxCategory,
						gst_category: gstCategory,
						is_primary_billing: isPrimaryBilling,
						is_primary_shipping: isPrimaryShipping,
						disabled: disabled
					},
					callback: (r) => {
						restoreBtn();
						if (r.message) {
							frappe.show_alert({
								message: docId ? __("Address updated successfully") : __("Address created successfully"),
								indicator: "green"
							});
							this.closeAddressModal();
							this.openDetail(this.active.name);
						}
					},
					error: (err) => {
						restoreBtn();
						console.error("Save address failed", err);
					}
				});
			});
		}
		document.getElementById("cust-new-btn").addEventListener("click", () => {
			frappe.set_route("customer-list", "new");
		});
		document.getElementById("cust-wiz-close").addEventListener("click", () => {
			frappe.set_route("customer-list");
		});

		document.getElementById("cust-wiz-prev").addEventListener("click", () => {
			this.captureStep();
			if (this.wizStep > 0) {
				this.wizStep--;
				this.renderWiz();
			}
		});

		document.getElementById("cust-wiz-next").addEventListener("click", async () => {
			this.captureStep();

			if (this.wizStep === 0) {
				if (!this.wizData.customer_name || !this.wizData.customer_name.trim()) {
					frappe.show_alert({ message: __("Please enter Customer Name"), indicator: "red" });
					return;
				}
				if (!this.wizData.territory) {
					frappe.show_alert({ message: __("Please select Territory"), indicator: "red" });
					return;
				}
				if (!this.wizData.account_manager) {
					frappe.show_alert({ message: __("Please select Account Manager"), indicator: "red" });
					return;
				}
			}

			if (this.wizStep === 1) {
				if (!this.wizData.industry) {
					frappe.show_alert({ message: __("Please select Industry"), indicator: "red" });
					return;
				}
				if (this.wizData.employees === undefined || this.wizData.employees === null || this.wizData.employees === "" || parseInt(this.wizData.employees) <= 0) {
					frappe.show_alert({ message: __("Please enter number of Employees"), indicator: "red" });
					return;
				}

			}

			if (this.wizStep < STEPS.length - 1) {
				this.wizStep++;
				this.renderWiz();
			} else {
				// Submit form!
				// Global validation check with step redirection
				if (!this.wizData.customer_name || !this.wizData.customer_name.trim()) {
					frappe.show_alert({ message: __("Please enter Customer Name"), indicator: "red" });
					this.wizStep = 0;
					this.renderWiz();
					return;
				}
				if (!this.wizData.territory) {
					frappe.show_alert({ message: __("Please select Territory"), indicator: "red" });
					this.wizStep = 0;
					this.renderWiz();
					return;
				}
				if (!this.wizData.account_manager) {
					frappe.show_alert({ message: __("Please select Account Manager"), indicator: "red" });
					this.wizStep = 0;
					this.renderWiz();
					return;
				}
				if (!this.wizData.industry) {
					frappe.show_alert({ message: __("Please select Industry"), indicator: "red" });
					this.wizStep = 1;
					this.renderWiz();
					return;
				}
				if (this.wizData.employees === undefined || this.wizData.employees === null || this.wizData.employees === "" || parseInt(this.wizData.employees) <= 0) {
					frappe.show_alert({ message: __("Please enter number of Employees"), indicator: "red" });
					this.wizStep = 1;
					this.renderWiz();
					return;
				}

				if (this.savingCustomer) {
					console.warn("Customer creation in progress. Duplicate click ignored.");
					return;
				}
				this.savingCustomer = true;

				const create_customer_doc = (sp_data) => {
					const new_customer_data = {
						doctype: "Customer",
						customer_name: this.wizData.customer_name || "New Customer",
						customer_type: this.wizData.customer_type || "Company",
						territory: this.wizData.territory || "All Territories",
						industry: this.wizData.industry || "",
						employees: parseInt(this.wizData.employees) || 0,
						account_manager: this.wizData.account_manager || "",
						gstin: this.wizData.gstin || "",
						tax_id: this.wizData.gstin || "",
						gst_category: this.wizData.gst_category || "",
						pan: this.wizData.pan || "",
						tax_category: this.wizData.tax_category || "",
						customer_group: this.wizData.customer_group || "All Customer Groups",
						custom_phone_number: this.wizData.custom_phone_number || "",
						custom_verified: this.wizData.custom_verified || 0,
						custom_linked_in: this.wizData.custom_linked_in || "",
						mx_record: this.wizData.mx_record || "",
						member_of: this.wizData.member_of || "",
						website: this.wizData.website || "",
					};

					if (sp_data && sp_data.sales_person) {
						new_customer_data.sales_person = sp_data.sales_person;
						new_customer_data.sales_team = [
							{
								sales_person: sp_data.sales_person,
								team_name: sp_data.team_name || "",
								mobile_no: sp_data.mobile_no || "",
								email_id: this.wizData.account_manager,
								allocated_percentage: 100
							}
						];
					}

					const statusFieldname = frappe.meta.has_field("Customer", "custom_customer_status")
						? "custom_customer_status"
						: (frappe.meta.has_field("Customer", "customer_status") ? "customer_status" : "custom_customer_status");
					new_customer_data[statusFieldname] = this.wizData.customer_status || "Enabled";

					// Insert into local Mock
					const newCust = {
						name: new_customer_data.customer_name,
						customer_name: new_customer_data.customer_name,
						group: new_customer_data.customer_group,
						territory: new_customer_data.territory,
						gstin: new_customer_data.gstin || "—",
						standing: "good",
						outstanding: 0,
						credit_limit: 0,
						open_opps: 0,
						billed_ytd: 0,
						contacts: [],
						addresses: [],
						opps: [],
						quotes: [],
						orders: []
					};
					this.MOCK.unshift(newCust);
					this.seg = "All";

					frappe.dom.freeze(__("Creating Customer..."));
					frappe.call({
						method: "frappe.client.insert",
						args: { doc: new_customer_data },
						callback: (r) => {
							frappe.dom.unfreeze();
							this.savingCustomer = false;
							if (r.message) {
								frappe.show_alert({ message: __("Customer created successfully"), indicator: "green" });
								this.loadcustomer({ reset: true, saved_filters: this.saved_filters });
								frappe.set_route("customer-list");
							}
						},
						error: (err) => {
							frappe.dom.unfreeze();
							this.savingCustomer = false;
							console.error("Customer creation failed", err);
						}
					});
				};

				if (this.wizData.account_manager) {
					frappe.dom.freeze(__("Resolving Sales Person..."));
					frappe.call({
						method: "renewal_module.custom_module.page.customer_list.customer_list.get_sales_person_for_user",
						args: { user_email: this.wizData.account_manager },
						callback: (res) => {
							frappe.dom.unfreeze();
							create_customer_doc(res && res.message ? res.message : null);
						},
						error: () => {
							frappe.dom.unfreeze();
							create_customer_doc(null);
						}
					});
				} else {
					create_customer_doc(null);
				}
			}
		});

		document.getElementById("cust-mini-close").addEventListener("click", () => this.closeMini());
		document.getElementById("cust-mini-cancel").addEventListener("click", () => this.closeMini());

		document.getElementById("cust-mini-overlay").addEventListener("click", e => {
			if (e.target.id === "cust-mini-overlay") this.closeMini();
		});

		this.applyRoleBasedActionVisibility();
		this.bindActionDropdownHandler();
	}

	openCustomerRenamePopup(customer_id) {
		const me = this;
		const currentName = String(customer_id || me.active.name || "").trim();
		if (!currentName) {
			frappe.msgprint(__("Customer name is missing."));
			return;
		}

		const canMerge = frappe.model?.can_write
			? frappe.model.can_write("Customer")
			: frappe.perm.has_perm("Customer", 0, "write");
		const mergeWarning = __("This cannot be undone");

		const dialog = new frappe.ui.Dialog({
			title: __("Rename {0}", [currentName]),
			fields: [
				{
					label: __("Current Name"),
					fieldname: "old_name_display",
					fieldtype: "Data",
					default: currentName,
					read_only: 1,
				},
				{
					label: __("New Name"),
					fieldname: "new_name",
					fieldtype: "Data",
					reqd: 1,
					default: currentName,
				},
				{
					label: __("Merge with existing") + " <b>(" + mergeWarning + ")</b>",
					fieldname: "merge",
					fieldtype: "Check",
					default: 0,
					read_only: canMerge ? 0 : 1,
					description: canMerge
						? __("Choose this only when merging into an existing Customer.")
						: __("You need Customer write access to use merge."),
				},
			],
		});

		const forceHideDialog = () => {
			try {
				dialog.hide();
			} catch (e) {
				console.warn("Unable to hide rename dialog via dialog.hide()", e);
			}

			const $wrapper = dialog.$wrapper || $(dialog.wrapper);
			if ($wrapper && $wrapper.length) {
				if (typeof $wrapper.modal === "function") {
					$wrapper.modal("hide");
				}
				$wrapper.removeClass("show").hide();
			}

			$(".modal-backdrop").remove();
			$("body").removeClass("modal-open");
		};

		const showRenameError = (error, attemptedMerge = false) => {
			let serverMessage = "";
			const rawMessages = error?._server_messages;

			if (rawMessages) {
				try {
					const parsedMessages = JSON.parse(rawMessages);
					serverMessage = (parsedMessages || [])
						.map((msg) => {
							try {
								const parsed = JSON.parse(msg);
								return parsed.message || parsed;
							} catch (e) {
								return msg;
							}
						})
						.filter(Boolean)
						.join("<br>");
				} catch (e) {
					serverMessage = "";
				}
			}

			const fallbackMessage = attemptedMerge
				? __("You do not have permission to merge these customer records.")
				: error?.message || __("Unable to rename customer.");

			frappe.msgprint({
				title: attemptedMerge ? __("Merge not allowed") : __("Rename failed"),
				indicator: "red",
				message: serverMessage || fallbackMessage,
			});
		};

		const executeRename = (newName, merge = false) => {
			dialog.disable_primary_action();

			const is_mock = me.MOCK.some(m => m.name === currentName);

			const handleRenameSuccess = (finalName) => {
				frappe.show_alert({
					message: merge
						? __("Customer merged into {0}", [finalName])
						: __("Customer renamed to {0}", [finalName]),
					indicator: "green",
				});

				// Update local states
				const mockIdx = me.MOCK.findIndex(m => m.name === currentName);
				if (mockIdx !== -1) {
					me.MOCK[mockIdx].name = finalName;
					me.MOCK[mockIdx].customer_name = finalName;
				}

				const idx = me.all_customers.findIndex(c => c.name === currentName);
				if (idx !== -1) {
					me.all_customers[idx].name = finalName;
					me.all_customers[idx].customer_name = finalName;
				}

				// Redirect to new name
				frappe.set_route("customer-list", finalName);
			};

			if (is_mock) {
				forceHideDialog();
				handleRenameSuccess(newName);
				return Promise.resolve();
			}

			return frappe.call({
				method: "renewal_module.custom_module.page.customer_list.customer_list.rename_or_merge_customer",
				freeze: true,
				freeze_message: merge ? __("Merging customer...") : __("Updating related fields..."),
				args: {
					old_name: currentName,
					new_name: newName,
					merge: merge ? 1 : 0,
				},
			})
				.then((r) => {
					if (r.exc) return;
					forceHideDialog();
					handleRenameSuccess(r.message || newName);
				})
				.catch((error) => {
					dialog.enable_primary_action();
					showRenameError(error, merge);
				});
		};

		dialog.set_primary_action(__("Rename"), () => {
			const values = dialog.get_values();
			const newName = String(values?.new_name || "").trim();
			const shouldMerge = !!values?.merge;

			if (!newName) return;

			if (!shouldMerge && newName === currentName) {
				frappe.show_alert({
					indicator: "info",
					message: __("Unchanged"),
				});
				return;
			}

			if (shouldMerge && newName === currentName) {
				frappe.msgprint(__("Please select another existing Customer to merge into."));
				return;
			}

			if (shouldMerge && !canMerge) {
				showRenameError(null, true);
				return;
			}

			if (shouldMerge) {
				const confirmMessage = `${__("Are you sure you want to merge {0} with {1}?", [
					currentName.bold(),
					newName.bold(),
				])}<br><b>${mergeWarning}</b>`;

				frappe.confirm(confirmMessage, () => executeRename(newName, true));
				return;
			}

			executeRename(newName, false);
		});

		dialog.show();
		setTimeout(() => {
			const closeBtn = dialog.get_close_btn();
			if (closeBtn && closeBtn.length) {
				closeBtn.off("click.customerRenameDialog").on("click.customerRenameDialog", function (e) {
					e.preventDefault();
					e.stopImmediatePropagation();
					forceHideDialog();
				});
			}
		}, 50);
	}

	getFieldConfig(fieldname) {
		const configs = {
			customer_name: {
				label: "Customer Name",
				fieldtype: "Data",
				reqd: 1
			},
			customer_type: {
				label: "Company Type",
				fieldtype: "Select",
				reqd: 1,
				getOptions: () => {
					const customerTypeDf = frappe.meta.get_docfield("Customer", "customer_type");
					return (customerTypeDf && customerTypeDf.options) ? customerTypeDf.options : "Individual\nCompany\nPartner";
				}
			},
			territory: {
				label: "Territory",
				fieldtype: "Link",
				options: "Territory",
				reqd: 1
			},
			gstin: {
				label: "GSTIN / UIN",
				fieldtype: "Data"
			},
			pan: {
				label: "PAN",
				fieldtype: "Data"
			},
			tax_category: {
				label: "Tax Category",
				fieldtype: "Link",
				options: "Tax Category"
			}
		};
		return configs[fieldname];
	}

	openFieldEditDialog(fieldname) {
		const me = this;
		const customerId = me.active.name;
		const config = me.getFieldConfig(fieldname);
		if (!config) return;

		let currentValue = String(me.active[fieldname] || "").trim();
		if (currentValue === "None") {
			currentValue = "";
		}

		let fieldOptions = config.options;
		if (config.getOptions) {
			fieldOptions = config.getOptions();
		}

		const dialog = new frappe.ui.Dialog({
			title: __("Set {0}", [config.label]),
			fields: [
				{
					fieldtype: config.fieldtype,
					fieldname: fieldname,
					label: __(config.label),
					options: fieldOptions,
					reqd: config.reqd || 0,
					default: currentValue || (config.fieldtype === "Select" ? "Company" : "")
				}
			],
			primary_action_label: __("Save"),
			primary_action: (values) => {
				const newValue = values[fieldname] || "";

				const update_local = (new_value) => {
					me.active[fieldname] = new_value;

					const idx = me.all_customers.findIndex(c => c.name === customerId);
					if (idx !== -1) {
						me.all_customers[idx][fieldname] = new_value;
					}

					// Special handling: if gstin changes, also update PAN if PAN is empty/derived
					if (fieldname === "gstin" && new_value && new_value.length >= 12) {
						const derivedPan = new_value.substr(2, 10);
						if (!me.active.pan) {
							me.active.pan = derivedPan;
							if (idx !== -1) me.all_customers[idx].pan = derivedPan;
						}
					}

					me.openDetail(customerId);
					me.renderList();
					dialog.hide();
				};

				dialog.disable_primary_action();
				frappe.call({
					method: "frappe.client.set_value",
					args: {
						doctype: "Customer",
						name: customerId,
						fieldname: fieldname,
						value: newValue
					},
					callback: (r) => {
						dialog.hide();
						const updatedVal = r?.message?.[fieldname] || newValue;
						frappe.show_alert({
							indicator: "green",
							message: __("{0} updated successfully", [config.label])
						});
						update_local(updatedVal);
					},
					error: (err) => {
						console.error(`Failed to update ${fieldname}`, err);
						dialog.enable_primary_action();
						frappe.msgprint(__("Failed to update {0}.", [config.label]));
					}
				});
			}
		});

		dialog.show();
		setTimeout(() => {
			const closeBtn = dialog.get_close_btn();
			if (!closeBtn || !closeBtn.length) return;
			closeBtn.off("click.dialog").on("click.dialog", () => dialog.hide());
		}, 50);
	}

	openAccountManagerDialog() {
		const me = this;
		const customerId = me.active.name;
		let currentUser = String(me.active.account_manager || "").trim();
		if (currentUser === "None") currentUser = "";

		const openPicker = async () => {
			let userOptions = [];
			try {
				const filtersResp = await frappe.call({
					method: "renewal_module.custom_module.page.customer_list.customer_list.get_customer_filters"
				});
				const managerRows = filtersResp?.message?.account_manager || [];
				let userIds = managerRows
					.map(row => (typeof row === "string" ? row : row?.value))
					.filter(Boolean);

				if (currentUser && !userIds.includes(currentUser)) {
					userIds.push(currentUser);
				}

				if (userIds.length) {
					const infoResp = await frappe.call({
						method: "renewal_module.custom_module.page.customer_list.customer_list.get_users_basic_info",
						args: { users: JSON.stringify(userIds) }
					});

					const infoRows = Array.isArray(infoResp?.message) ? infoResp.message : [];
					userOptions = infoRows.map(u => {
						const userId = String(u.name || u.email || "").trim();
						const label = String(u.full_name || userId).trim();
						return {
							value: userId,
							label: label
						};
					}).filter(u => u.value);
				}
			} catch (err) {
				console.warn("Failed loading account manager user options", err);
			}

			if (!userOptions.length && currentUser) {
				userOptions = [{ value: currentUser, label: currentUser }];
			}

			const optionsString = userOptions
				.map(opt => `${opt.value}`)
				.join("\n");

			const dialog = new frappe.ui.Dialog({
				title: __("Set Account Manager and Share Linked Documents"),
				fields: [
					{
						fieldtype: "Select",
						fieldname: "user",
						label: __("User"),
						options: optionsString,
						reqd: 1,
						default: currentUser
					}
				],
				primary_action_label: __("Save"),
				primary_action: (values) => {
					if (!values?.user) return;

					const update_local = (new_manager) => {
						me.active.account_manager = new_manager || values.user;

						const idx = me.all_customers.findIndex(c => c.name === customerId);
						if (idx !== -1) {
							me.all_customers[idx].account_manager = me.active.account_manager;
						}

						me.openDetail(customerId);
						me.renderList();
						dialog.hide();
					};

					dialog.disable_primary_action();
					frappe.call({
						method: "renewal_module.custom_module.page.customer_list.customer_list.assign_account_manager_and_share",
						args: {
							customer_id: customerId,
							user_email: values.user
						},
						callback: (r) => {
							dialog.hide();
							const result = r?.message || {};
							const updatedUser = result.account_manager || values.user;
							const sharesCount = Number(result.shared_doc_count || 0);
							frappe.show_alert({
								indicator: "green",
								message: __("Account Manager updated and {0} linked documents shared", [sharesCount])
							});
							update_local(updatedUser);
						},
						error: (err) => {
							console.error("Failed to update account manager", err);
							dialog.enable_primary_action();
							frappe.msgprint(__("Failed to update Account Manager."));
						}
					});
				}
			});

			dialog.show();
			setTimeout(() => {
				const closeBtn = dialog.get_close_btn();
				if (!closeBtn || !closeBtn.length) return;
				closeBtn.off("click.dialog").on("click.dialog", () => dialog.hide());
			}, 50);
		};

		openPicker();
	}

	applyRoleBasedActionVisibility() {
		const wrapper = this.wrapper[0] || this.wrapper;

		frappe.call({
			method: "renewal_module.custom_module.page.customer_list.customer_list.get_customer_permissions",
			callback: (r) => {
				if (r.message) {
					const has_write = r.message.write;
					const has_delete = r.message.delete;
					const has_export = r.message.export;
					const has_print = r.message.print;

					const permissionMap = {
						"apply_rule": has_write,
						"edit": has_write,
						"assign_to": has_write,
						"export": has_export,
						"delete": has_delete,
						"add_tags": has_write,
						"print": has_print,
					};

					Object.keys(permissionMap).forEach(action => {
						const isAllowed = permissionMap[action];
						const item = wrapper.querySelector(`.dropdown-item[data-action="${action}"]`);
						if (!item) return;

						if (!isAllowed) {
							item.style.display = "none";
						} else {
							item.style.display = "";
						}
					});
				}
			}
		});
	}

	bindActionDropdownHandler() {
		const wrapper = this.wrapper[0] || this.wrapper;
		const actionsDropdown = wrapper.querySelector("#actions-dropdown");

		if (!actionsDropdown) return;

		actionsDropdown.addEventListener("click", async (e) => {
			const item = e.target.closest(".dropdown-item");
			if (!item) return;
			e.preventDefault();
			const action = item.dataset.action;

			const checkedBoxes = wrapper.querySelectorAll('.customers-table tbody .row-check:checked');

			if (!checkedBoxes.length) {
				frappe.msgprint(__("Please select at least one Customer"));
				return;
			}

			const customers = Array.from(checkedBoxes)
				.map(cb => cb.dataset.id)
				.filter(Boolean);

			if (!customers.length) {
				frappe.msgprint(__("No valid Customer IDs found."));
				return;
			}

			const doctype = "Customer";
			const me = this;
			function waitForConfirmModal(callback) {
				let tries = 0;
				const maxTries = 20;

				const check = () => {
					const $modal = $(".modal:visible");
					if ($modal.length) {
						callback($modal);
					} else if (tries < maxTries) {
						tries++;
						setTimeout(check, 20);
					}
				};

				check();
			}

			// ---------------------- ACTIONS ----------------------

			// Bulk Edit
			if (action === "edit") {
				frappe.model.with_doctype(doctype, () => {
					const fields = frappe.meta.get_docfields(doctype)
						.filter(df =>
							df.fieldname &&
							df.label &&
							!df.hidden &&
							!df.read_only &&
							df.fieldtype !== "Table"
						);

					const d = new frappe.ui.Dialog({
						title: __("Bulk Edit Customers"),
						fields: [
							{
								label: __("Field"),
								fieldname: "fieldname",
								fieldtype: "Select",
								options: fields.map(df => ({
									label: df.label,
									value: df.fieldname
								})),
								reqd: 1,
								onchange() {
									const fieldname = d.get_value("fieldname");
									if (!fieldname) return;
									const df = frappe.meta.get_docfield(doctype, fieldname);
									const wrapper = d.get_field("value_wrapper").$wrapper;
									wrapper.empty();

									d.__value_control = frappe.ui.form.make_control({
										df: {
											label: __("Value"),
											fieldname: "value",
											fieldtype: df.fieldtype,
											options: df.options || "",
											reqd: 1
										},
										parent: wrapper,
										render_input: true
									});
									d.__value_control.refresh();
								}
							},
							{ fieldtype: "HTML", fieldname: "value_wrapper" }
						],
						primary_action_label: __("Update {0} Customers", [customers.length]),
						primary_action() {
							const fieldname = d.get_value("fieldname");
							if (!d.__value_control) {
								frappe.msgprint(__("Please enter a value"));
								return;
							}

							const value = d.__value_control.get_value();
							d.hide();

							me.bulkUpdate(customers, { fieldname, value });
						}
					});

					d.show();
					setTimeout(() => {
						const closeBtn = d.get_close_btn();
						if (!closeBtn || !closeBtn.length) {
							return;
						}
						closeBtn.off("click.dialog").on("click.dialog", function () {
							d.hide();
						});
					}, 50);
				});
			}

			// DELETE CUSTOMERS
			else if (action === "delete") {
				frappe.confirm(
					__("Delete {0} selected Customers?", [customers.length]),
					() => {
						Promise.all(
							customers.map(name =>
								frappe.call({
									method: "frappe.client.delete",
									args: { doctype, name }
								})
							)
						).then(() => {
							frappe.show_alert({ message: __("Customers deleted"), indicator: "red" });
							me.resetActionBar();
							me.loadcustomer({ reset: true, saved_filters: me.saved_filters });
						});
					}
				);
				waitForConfirmModal(($modal) => {
					const $close = $modal.find(".btn-modal-close");
					$close.off("click.note-confirm").on("click.note-confirm", function (ev) {
						ev.preventDefault();
						ev.stopPropagation();
						try {
							$modal.modal("hide");
						} catch (err) {
							$modal.removeClass("show in").hide();
						}
						$(".modal-backdrop").remove();
					});
				});
			}

			else if (action === "assign_to") {
				let d = new frappe.ui.form.AssignToDialog({ doctype, docname: customers[0] });

				d.dialog.set_primary_action(__("Assign"), () => {
					const values = d.dialog.get_values();
					if (!values) return;
					d.dialog.hide();

					const calls = customers.map(name =>
						frappe.call({
							method: "frappe.desk.form.assign_to.add",
							args: {
								doctype,
								name,
								assign_to: values.assign_to,
								assign_to_me: values.assign_to_me,
								assign_to_user_group: values.assign_to_user_group,
								description: values.description,
								due_date: values.due_date,
								priority: values.priority,
								notify: values.notify || 0
							}
						})
					);

					Promise.allSettled(calls).then(() => {
						frappe.show_alert({ message: __("Assigned successfully"), indicator: "green" });
						me.resetActionBar();
						me.loadcustomer({ reset: true, saved_filters: me.saved_filters });
					});
				});

				d.dialog.show();
				setTimeout(() => {
					const closeBtn = d.dialog.get_close_btn();
					if (!closeBtn || !closeBtn.length) {
						return;
					}
					closeBtn.off("click.dialog").on("click.dialog", function () {
						d.dialog.hide();
					});
				}, 50);
			}

			else if (action === "add_tags") {
				const dialog = new frappe.ui.Dialog({
					title: __("Add Tags"),
					fields: [
						{
							fieldtype: "Link",
							fieldname: "tag",
							label: __("Tag"),
							options: "Tag",
							reqd: 1
						}
					],
					primary_action_label: __("Add"),
					primary_action(values) {
						dialog.hide();
						let promises = customers.map(name =>
							frappe.call({
								method: "frappe.desk.doctype.tag.tag.add_tag",
								args: { tag: values.tag, dt: doctype, dn: name }
							})
						);

						Promise.all(promises).then(() => {
							frappe.show_alert({ message: __("Tag added"), indicator: "green" });
							me.resetActionBar();
							me.loadcustomer({ reset: true, saved_filters: me.saved_filters });
						});
					}
				});

				dialog.show();
				setTimeout(() => {
					const closeBtn = dialog.get_close_btn();
					if (!closeBtn || !closeBtn.length) {
						return;
					}
					closeBtn.off("click.dialog").on("click.dialog", function () {
						dialog.hide();
					});
				}, 50);
			}

			else if (action === "apply_rule") {
				frappe.dom.freeze(__("Applying assignment rule..."));

				const calls = customers.map(name =>
					frappe.call({
						method: "renewal_module.custom_module.page.customer_list.customer_list.apply_assignment_rule",
						args: { doctype, name }
					})
				);

				Promise.allSettled(calls).then((res) => {
					frappe.dom.unfreeze();
					const failed = res.filter(r => r.status === "rejected" || r.value?.exc).length;
					if (failed) {
						frappe.msgprint(__("{0} records failed to apply assignment rule.", [failed]));
					} else {
						frappe.show_alert({ message: __("Assignment Rule applied"), indicator: "green" });
					}
					me.resetActionBar();
					me.loadcustomer({ reset: true, saved_filters: me.saved_filters });
				});
			}

			else if (action === "print") {
				frappe.model.with_doctype(doctype, () => {
					const print_formats = frappe.meta.get_print_formats
						? frappe.meta.get_print_formats(doctype)
						: ["Standard"];

					const d = new frappe.ui.Dialog({
						title: __("Bulk Print"),
						fields: [
							{
								label: __("Print Format"),
								fieldname: "print_format",
								fieldtype: "Select",
								options: print_formats.join("\n"),
								default: print_formats[0]
							},
							{
								label: __("With Letterhead"),
								fieldname: "with_letterhead",
								fieldtype: "Check",
								default: 1
							},
							{
								label: __("Letterhead (optional)"),
								fieldname: "letterhead",
								fieldtype: "Link",
								options: "Letter Head"
							}
						],
						primary_action_label: __("Open {0} Print Views", [customers.length]),
						primary_action(values) {
							d.hide();
							customers.forEach(name => {
								const params = new URLSearchParams({
									doctype,
									name,
									format: values.print_format || "Standard",
									no_letterhead: values.with_letterhead ? "0" : "1"
								});
								if (values.letterhead) params.set("letterhead", values.letterhead);
								window.open(`/printview?${params.toString()}`, "_blank");
							});
						}
					});

					d.show();
					setTimeout(() => {
						const closeBtn = d.get_close_btn();
						if (!closeBtn || !closeBtn.length) {
							return;
						}
						closeBtn.off("click.dialog").on("click.dialog", function () {
							d.hide();
						});
					}, 50);
				});
			}

			else {
				frappe.msgprint(__("Action '{0}' not implemented for Customer", [action]));
			}
		});
	}

	resetActionBar() {
		const wrapper = this.wrapper[0] || this.wrapper;
		const newBtn = wrapper.querySelector("#cust-new-btn");
		const actionsDropdown = wrapper.querySelector("#actions-dropdown");

		if (newBtn && actionsDropdown) {
			newBtn.classList.remove("d-none");
			actionsDropdown.classList.add("d-none");
		}

		this.selected_customers.clear();

		const checkboxes = wrapper.querySelectorAll('.row-check');
		checkboxes.forEach(cb => (cb.checked = false));

		const selectAllCheckbox = wrapper.querySelector("#customercheckAll");
		if (selectAllCheckbox) selectAllCheckbox.checked = false;
	}

	renderInlineAttachmentList() {
		const me = this;
		const $list = $(me.wrapper).find('#cdEmailAttachmentsList');
		if (!$list.length) return;
		const items = me._inline_email_attachments || [];
		if (!items.length) {
			$list.html('<div class="text-muted small">No attachments</div>');
			return;
		}
		const html = items.map((att, idx) => {
			const name = att.file_name || att.file_url || `File ${idx + 1}`;
			return `<div class="attachment-item" style="display: inline-flex; align-items: center; gap: 8px; background: #f9fafb; padding: 6px 12px; border-radius: 8px; border: 1px solid rgba(0, 0, 0, 0.04); font-size: 12.5px; color: #374151; max-width: max-content; transition: all 0.2s ease; margin-right: 8px; margin-bottom: 8px;">
				<i class="ti ti-paperclip text-muted"></i>
				<span class="text-truncate" style="max-width: 240px; display:inline-block;" title="${escapeHTML(name)}">${escapeHTML(name)}</span>
				<a href="#" data-idx="${idx}" class="remove-inline-att" style="color:#ef4444; font-weight:700; text-decoration:none; margin-left:4px; font-size:14px;" title="Remove">&times;</a>
			</div>`;
		}).join("");
		$list.html(html);
	}

	bulkUpdate(customers, updates) {
		return new Promise((resolve, reject) => {
			if (!customers.length) return resolve();

			frappe.dom.freeze(__("Updating Customers..."));

			const promises = customers.map(name =>
				frappe.call({
					method: "frappe.client.set_value",
					args: {
						doctype: "Customer",
						name,
						fieldname: updates.fieldname,
						value: updates.value
					}
				})
			);

			Promise.allSettled(promises)
				.then(async () => {
					frappe.dom.unfreeze();
					frappe.show_alert({ message: __("Customers updated successfully"), indicator: "green" });

					this.resetActionBar();
					await this.loadcustomer({ reset: true, saved_filters: this.saved_filters });

					resolve();
				})
				.catch((err) => {
					frappe.dom.unfreeze();
					console.error("Customer Bulk update failed:", err);
					reject(err);
				});
		});
	}

	setupSavedFilters() {
		const me = this;
		const wrapper = this.wrapper[0] || this.wrapper;

		// Fetch and render existing saved filters
		me.fetchAndRenderSavedFilters();

		// Reload list when dropdown is opened
		$(wrapper).find("#cust-saved-filters-dropdown").on("show.bs.dropdown", function () {
			me.fetchAndRenderSavedFilters();
		})

		// Trigger reload on dropdown toggle button click (more reliable in custom pages)
		$(wrapper).find("#cust-saved-filters-dropdown .dropdown-toggle").off("click.savedFilters").on("click.savedFilters", function () {
			me.fetchAndRenderSavedFilters();
		});

		// Prevent dropdown from closing when clicking inside the menu (e.g. on input or save buttons)
		$(wrapper).find("#cust-saved-filters-dropdown .dropdown-menu").off("click.savedFilters").on("click.savedFilters", function (e) {
			e.stopPropagation();
		});

		// Bind event for saving new filter
		const $saveBtn = $(wrapper).find("#btn-save-current-filter");
		const $nameInput = $(wrapper).find("#new-saved-filter-name");

		$saveBtn.off("click").on("click", function (e) {
			e.preventDefault();
			e.stopPropagation();
			const filterName = ($nameInput.val() || "").trim();
			if (!filterName) {
				frappe.msgprint(__("Please enter a filter name."));
				return;
			}
			me.saveCurrentFilter(filterName);
		});

		$nameInput.off("keydown").on("keydown", function (e) {
			if (e.which === 13) { // Enter key
				e.preventDefault();
				e.stopPropagation();
				const filterName = ($nameInput.val() || "").trim();
				if (!filterName) {
					frappe.msgprint(__("Please enter a filter name."));
					return;
				}
				me.saveCurrentFilter(filterName);
			}
		});

		// Bind click to apply filter
		const $listContainer = $(wrapper).find("#saved-filters-list");
		$listContainer.off("click", ".filter-name-link").on("click", ".filter-name-link", function (e) {
			e.preventDefault();
			e.stopPropagation();
			const filterId = $(this).closest(".saved-filter-item").data("name");
			me.applySavedFilter(filterId);
			// Close the dropdown after applying
			$(wrapper).find("#cust-saved-filters-dropdown").removeClass("show");
			$(wrapper).find("#cust-saved-filters-dropdown .dropdown-menu").removeClass("show");
		});

		// Bind click to delete filter
		$listContainer.off("click", ".delete-saved-filter").on("click", ".delete-saved-filter", function (e) {
			e.preventDefault();
			e.stopPropagation();
			const filterId = $(this).data("name");
			const filterName = $(this).closest(".saved-filter-item").find(".filter-name-link").text();
			me.deleteSavedFilter(filterId, filterName);
		});
	}

	fetchAndRenderSavedFilters() {
		const me = this;
		const wrapper = this.wrapper[0] || this.wrapper;
		const $listContainer = $(wrapper).find("#saved-filters-list");

		if (!$listContainer.length) return;

		frappe.db.get_list("List Filter", {
			filters: { reference_doctype: "Customer" },
			or_filters: [
				["for_user", "=", frappe.session.user],
				["for_user", "=", ""]
			],
			fields: ["name", "filter_name", "for_user", "filters"],
			order_by: "filter_name asc"
		}).then(filters => {
			$listContainer.empty();
			if (!filters || !filters.length) {
				$listContainer.append('<div class="text-muted text-center py-2" style="font-size: 12px;">No saved filters</div>');
				return;
			}

			filters.forEach(filter => {
				const item = $(`
					<div class="dropdown-item d-flex justify-content-between align-items-center saved-filter-item" data-name="${filter.name}" style="padding: 4px 8px; cursor: pointer; font-size: 13px;">
						<span class="filter-name-link text-truncate" style="flex: 1; max-width: 170px;" title="${escapeHTML(filter.filter_name)}">${escapeHTML(filter.filter_name)}</span>
						<button class="btn btn-link text-danger btn-xs delete-saved-filter" data-name="${filter.name}" style="padding: 0 4px; background: transparent; border: none; outline: none;">
							<i class="ti ti-trash"></i>
						</button>
					</div>
				`);
				$listContainer.append(item);
			});
		}).catch(err => {
			console.error("Error fetching saved filters:", err);
		});
	}

	saveCurrentFilter(filterName) {
		const me = this;
		const wrapper = this.wrapper[0] || this.wrapper;

		frappe.db.get_list("List Filter", {
			filters: {
				reference_doctype: "Customer",
				filter_name: filterName
			},
			or_filters: [
				["for_user", "=", frappe.session.user],
				["for_user", "=", ""]
			]
		}).then(exists => {
			if (exists && exists.length) {
				frappe.msgprint(__("A filter with this name already exists. Please choose a different name."));
				return;
			}

			// Gather current filters
			const filtersArray = [];

			const account_manager = wrapper.querySelector('[data-table-filter="account_manager"]')?.value || "";
			const territory = wrapper.querySelector('[data-table-filter="territory"]')?.value || "";
			const customer_group = wrapper.querySelector('[data-table-filter="customer_group"]')?.value || "";
			const customer_name = wrapper.querySelector('[data-table-filter="customer_name"]')?.value?.trim() || "";

			if (account_manager) {
				filtersArray.push(["Customer", "account_manager", "=", account_manager, false]);
			}
			if (territory) {
				filtersArray.push(["Customer", "territory", "=", territory, false]);
			}
			if (customer_group) {
				filtersArray.push(["Customer", "customer_group", "=", customer_group, false]);
			}
			if (customer_name) {
				filtersArray.push(["Customer", "customer_name", "like", `%${customer_name}%`, false]);
			}

			// Add advanced filters
			if (me.saved_filters && me.saved_filters.length) {
				me.saved_filters.forEach(f => {
					if (Array.isArray(f)) {
						filtersArray.push([
							f[0] || "Customer",
							f[1],
							f[2],
							f[3],
							f[4] ?? false
						]);
					} else if (f && typeof f === "object") {
						filtersArray.push([
							f.doctype || "Customer",
							f.fieldname || f.field,
							f.operator || "=",
							f.value,
							f.is_parameter ?? false
						]);
					}
				});
			}

			frappe.db.insert({
				doctype: "List Filter",
				reference_doctype: "Customer",
				filter_name: filterName,
				for_user: frappe.session.user,
				filters: JSON.stringify(filtersArray)
			}).then(() => {
				frappe.show_alert({ message: __("Filter saved successfully"), indicator: "green" });
				$(wrapper).find("#new-saved-filter-name").val("");
				me.fetchAndRenderSavedFilters();
			}).catch(err => {
				console.error("Error inserting saved filter:", err);
				frappe.msgprint(__("Failed to save filter."));
			});
		});
	}

	applySavedFilter(filterId) {
		const me = this;
		const wrapper = this.wrapper[0] || this.wrapper;

		frappe.db.get_doc("List Filter", filterId).then(doc => {
			if (!doc || !doc.filters) return;

			let parsedFilters = [];
			try {
				parsedFilters = JSON.parse(doc.filters);
			} catch (e) {
				console.error("Error parsing saved filters JSON:", e);
				return;
			}

			// Clear UI inputs first
			const accountmanagerFilter = wrapper.querySelector('[data-table-filter="account_manager"]');
			const territoryFilter = wrapper.querySelector('[data-table-filter="territory"]');
			const customerGroupFilter = wrapper.querySelector('[data-table-filter="customer_group"]');
			const customerNameFilter = wrapper.querySelector('[data-table-filter="customer_name"]');

			if (accountmanagerFilter) accountmanagerFilter.value = "";
			if (territoryFilter) territoryFilter.value = "";
			if (customerGroupFilter) customerGroupFilter.value = "";
			if (customerNameFilter) customerNameFilter.value = "";

			const advancedFilters = [];

			parsedFilters.forEach(f => {
				let field = "";
				let operator = "=";
				let value = "";

				if (Array.isArray(f)) {
					field = f[1];
					operator = f[2];
					value = f[3];
				} else if (f && typeof f === "object") {
					field = f.fieldname || f.field;
					operator = f.operator || "=";
					value = f.value;
				}

				if (!field) return;

				if (field === "account_manager" && accountmanagerFilter) {
					accountmanagerFilter.value = value || "";
				} else if (field === "territory" && territoryFilter) {
					territoryFilter.value = value || "";
				} else if (field === "customer_group" && customerGroupFilter) {
					customerGroupFilter.value = value || "";
				} else if (field === "customer_name" && customerNameFilter) {
					customerNameFilter.value = (value || "").replace(/%/g, "");
				} else {
					advancedFilters.push(f);
				}
			});

			me.syncPlaceholder(accountmanagerFilter);
			me.syncPlaceholder(territoryFilter);
			me.syncPlaceholder(customerGroupFilter);
			me.syncPlaceholder(customerNameFilter);

			me.saved_filters = advancedFilters;

			const filterButton = wrapper.querySelector('.filter-button');
			if (filterButton) {
				let $label = $(filterButton).find(".button-label");
				$label.text(me.saved_filters.length > 0 ? `Filter (${me.saved_filters.length})` : "Filter");
			}

			me.loadcustomer({ reset: true, saved_filters: me.saved_filters });
			me.updateUrlWithFilters(me.saved_filters);

			frappe.show_alert({ message: __("Applied filter: {0}", [doc.filter_name]), indicator: "blue" });
		}).catch(err => {
			console.error("Error applying saved filter:", err);
			frappe.msgprint(__("Failed to apply saved filter."));
		});
	}

	deleteSavedFilter(filterId, filterName) {
		const me = this;
		frappe.confirm(
			__("Are you sure you want to delete the saved filter '{0}'?", [filterName]),
			() => {
				frappe.db.delete_doc("List Filter", filterId).then(() => {
					frappe.show_alert({ message: __("Deleted saved filter: {0}", [filterName]), indicator: "orange" });
					me.fetchAndRenderSavedFilters();
				}).catch(err => {
					console.error("Error deleting saved filter:", err);
					frappe.msgprint(__("Failed to delete saved filter."));
				});
			}
		);
	}
}

var CustomEmailTagInput = class CustomEmailTagInput {
	constructor(parent, label, fieldname, options = [], required = false) {
		this.parent = $(parent);
		this.label = label;
		this.fieldname = fieldname;
		this.df = { options: options };
		this.required = required;
		this.tags = [];
		this.activeSuggestionIndex = -1;

		this.initDOM();
		this.bindEvents();
	}

	initDOM() {
		this.parent.empty();
		const requiredClass = this.required ? 'reqd' : '';
		const groupHtml = `
			<div class="form-group ${requiredClass}">
				<div class="clearfix">
					<label class="control-label">${this.label}</label>
				</div>
				<div class="control-input-wrapper">
					<div class="custom-email-tag-container">
						<div class="custom-email-tag-wrapper">
							<div class="custom-email-tag-list"></div>
							<input type="text" class="custom-email-input" placeholder="" autocomplete="off" />
						</div>
						<div class="custom-email-suggestions-container">
							<div class="custom-email-suggestions-dropdown"></div>
						</div>
					</div>
				</div>
			</div>
		`;
		this.parent.html(groupHtml);

		this.wrapper = this.parent.find('.custom-email-tag-wrapper');
		this.tagList = this.parent.find('.custom-email-tag-list');
		this.input = this.parent.find('.custom-email-input');
		this.dropdown = this.parent.find('.custom-email-suggestions-dropdown');
	}

	bindEvents() {
		const self = this;

		this.wrapper.on('click', () => {
			self.input.focus();
		});

		this.input.on('focus', () => {
			self.renderDropdown();
			self.dropdown.show();
		});

		this.input.on('blur', () => {
			setTimeout(() => {
				const val = self.input.val().trim();
				if (val) {
					self.addTag(val);
					self.input.val('');
				}
				self.dropdown.hide();
			}, 200);
		});

		this.input.on('input', () => {
			self.activeSuggestionIndex = -1;
			self.renderDropdown();
		});

		this.input.on('keydown', (e) => {
			const key = e.key;
			const val = self.input.val().trim();

			if (key === ',' || key === 'Enter') {
				e.preventDefault();
				if (self.activeSuggestionIndex >= 0) {
					const visibleSuggestions = self.getFilteredSuggestions();
					if (visibleSuggestions[self.activeSuggestionIndex]) {
						self.addTag(visibleSuggestions[self.activeSuggestionIndex].email);
						self.input.val('');
						self.dropdown.hide();
						return;
					}
				}
				if (val) {
					self.addTag(val);
					self.input.val('');
				}
				self.dropdown.hide();
			} else if (key === 'Backspace' && !self.input.val()) {
				self.removeLastTag();
			} else if (key === 'ArrowDown') {
				e.preventDefault();
				const visibleSuggestions = self.getFilteredSuggestions();
				if (visibleSuggestions.length > 0) {
					self.activeSuggestionIndex = (self.activeSuggestionIndex + 1) % visibleSuggestions.length;
					self.highlightSuggestion();
				}
			} else if (key === 'ArrowUp') {
				e.preventDefault();
				const visibleSuggestions = self.getFilteredSuggestions();
				if (visibleSuggestions.length > 0) {
					if (self.activeSuggestionIndex <= 0) {
						self.activeSuggestionIndex = visibleSuggestions.length - 1;
					} else {
						self.activeSuggestionIndex--;
					}
					self.highlightSuggestion();
				}
			} else if (key === 'Escape') {
				self.dropdown.hide();
			}
		});

		this.input.on('paste', (e) => {
			e.preventDefault();
			const pastedData = (e.originalEvent || e).clipboardData.getData('text');
			const emails = pastedData.split(/[,;\n\r\t]+/).map(em => em.trim()).filter(Boolean);
			emails.forEach(email => self.addTag(email));
			self.input.val('');
			self.dropdown.hide();
		});
	}

	getFilteredSuggestions() {
		const query = this.input.val().toLowerCase().trim();
		const allOptions = this.df.options || [];
		const seen = new Set();
		return allOptions.map(opt => {
			let email = '';
			let label = '';
			let desc = '';
			if (typeof opt === 'string') {
				email = opt.trim();
			} else if (opt && typeof opt === 'object') {
				email = (opt.value || opt.email || opt.name || '').trim();
				label = (opt.label || opt.name || '').trim();
				desc = (opt.description || '').trim();
			}
			return { email, label, desc };
		}).filter(item => {
			if (!item.email) return false;
			if (this.tags.includes(item.email)) return false;
			if (seen.has(item.email.toLowerCase())) return false;
			seen.add(item.email.toLowerCase());

			if (!query) return true;
			return item.email.toLowerCase().includes(query) ||
				item.label.toLowerCase().includes(query) ||
				item.desc.toLowerCase().includes(query);
		});
	}

	renderDropdown() {
		const suggestions = this.getFilteredSuggestions();
		this.dropdown.empty();

		if (suggestions.length === 0) {
			this.dropdown.hide();
			return;
		}

		suggestions.forEach((item, idx) => {
			const displayLabel = item.label && item.label !== item.email ? item.label : '';
			const itemHtml = `
				<div class="custom-email-suggestion-item ${idx === this.activeSuggestionIndex ? 'active' : ''}" data-index="${idx}">
					<div>
						<span class="custom-email-suggestion-email">${frappe.utils.escape_html(item.email)}</span>
						${displayLabel ? `<span class="custom-email-suggestion-desc" style="margin-left: 8px;">(${frappe.utils.escape_html(displayLabel)})</span>` : ''}
					</div>
					${item.desc ? `<span class="custom-email-suggestion-desc">${frappe.utils.escape_html(item.desc)}</span>` : ''}
				</div>
			`;
			const $item = $(itemHtml);
			$item.on('mousedown', (e) => {
				e.preventDefault();
				this.addTag(item.email);
				this.input.val('');
				this.dropdown.hide();
			});
			this.dropdown.append($item);
		});

		this.dropdown.show();
	}

	highlightSuggestion() {
		this.dropdown.find('.custom-email-suggestion-item').removeClass('active');
		const $activeItem = this.dropdown.find(`.custom-email-suggestion-item[data-index="${this.activeSuggestionIndex}"]`);
		$activeItem.addClass('active');
		if ($activeItem.length) {
			const dropdownEl = this.dropdown[0];
			const itemEl = $activeItem[0];
			if (itemEl.offsetTop + itemEl.clientHeight > dropdownEl.scrollTop + dropdownEl.clientHeight) {
				dropdownEl.scrollTop = itemEl.offsetTop + itemEl.clientHeight - dropdownEl.clientHeight;
			} else if (itemEl.offsetTop < dropdownEl.scrollTop) {
				dropdownEl.scrollTop = itemEl.offsetTop;
			}
		}
	}

	validateEmail(email) {
		const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
		return re.test(email);
	}

	addTag(value) {
		value = value.trim();
		if (!value) return;
		if (this.tags.includes(value)) return;

		this.tags.push(value);
		this.renderTags();
		this.input.trigger('input');
	}

	removeTag(value) {
		this.tags = this.tags.filter(t => t !== value);
		this.renderTags();
	}

	removeLastTag() {
		if (this.tags.length > 0) {
			this.tags.pop();
			this.renderTags();
		}
	}

	renderTags() {
		const self = this;
		this.tagList.empty();
		this.tags.forEach(tag => {
			const isValid = self.validateEmail(tag);
			const tagClass = isValid ? '' : 'invalid';
			const tagHtml = `
				<div class="custom-email-tag ${tagClass}">
					<span>${frappe.utils.escape_html(tag)}</span>
					<span class="remove-tag" data-tag="${frappe.utils.escape_html(tag)}">&times;</span>
				</div>
			`;
			const $tag = $(tagHtml);
			$tag.find('.remove-tag').on('click', (e) => {
				e.stopPropagation();
				self.removeTag(tag);
			});
			self.tagList.append($tag);
		});
	}

	get_value() {
		return this.tags.join(', ');
	}

	set_value(val) {
		if (!val) {
			this.tags = [];
		} else if (Array.isArray(val)) {
			this.tags = val.map(v => String(v).trim()).filter(Boolean);
		} else if (typeof val === 'string') {
			this.tags = val.split(',').map(v => v.trim()).filter(Boolean);
		}
		this.renderTags();
		if (this.input) this.input.val('');
	}

	refresh() {
		this.renderTags();
	}
}
