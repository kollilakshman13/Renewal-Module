/**
 * ticket_list.js
 * ──────────────────────────────────────────────────────────────────────────────
 * Main controller for the "Ticket List" custom Frappe page.
 *
 * Responsibilities:
 *   • Page lifecycle hooks  (on_page_load / on_page_show)
 *   • ticketlistpage class  – constructs the page and handles routing
 *   • Filter bar            – Status / Priority / Working-Agent dropdowns
 *   • Queue (list) view     – fetches, renders, and paginates Issue rows
 *   • Detail view           – full ticket detail panel with timeline, SLA,
 *                             assignments, contacts, attachments, notes
 *   • Compose area          – inline reply / email / note editor with
 *                             @mention support and attachments
 *   • Action buttons        – Reply, Resolve, Escalate, Client-Input-Pending
 *   • Work timer            – shift-aware timer with overtime approval flow
 *   • New ticket wizard     – multi-step form to create a new Issue
 *   • Utility helpers       – date formatting, HTML escaping, avatar rendering
 * ──────────────────────────────────────────────────────────────────────────────
 */

/* ─── PAGE LIFECYCLE ─── */

/**
 * Called once when the Frappe page is first loaded into the DOM.
 * Creates a new ticketlistpage instance attached to the page wrapper.
 *
 * @param {HTMLElement} wrapper - The Frappe page wrapper element.
 */
frappe.pages['ticket-list'].on_page_load = function (wrapper) {
	new ticketlistpage(wrapper);
};

/**
 * Called every time the user navigates to the ticket-list page.
 * Ensures the support layout CSS/JS assets are loaded before rendering,
 * then delegates to ticketlistpage.render() to populate the content area.
 *
 * @param {HTMLElement} wrapper - The Frappe page wrapper element.
 */
frappe.pages['ticket-list'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "ticket-list");
	ensureTicketListAssets();
	bindTicketListModalCloseHandlers();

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
			if (!frappe.tickets_page || frappe.tickets_page.wrapper !== pageWrapper) {
				frappe.tickets_page = new ticketlistpage(pageWrapper);
			}
			frappe.tickets_page.render();
		});
	});
};

/**
 * Lazily injects external font and icon stylesheet links into <head> if they
 * have not already been added (guarded by data-attributes to avoid duplicates).
 *
 * Fonts:  Syne + DM Sans (Google Fonts)
 * Icons:  Tabler Icons webfont (jsDelivr CDN)
 */
function ensureTicketListAssets() {
	if (!document.querySelector('link[data-ticket-list-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
		link.setAttribute("data-ticket-list-fonts", "1");
		document.head.appendChild(link);
	}

	if (!document.querySelector('link[data-ticket-list-tabler-icons="1"]')) {
		const tabler = document.createElement("link");
		tabler.rel = "stylesheet";
		tabler.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css";
		tabler.setAttribute("data-ticket-list-tabler-icons", "1");
		document.head.appendChild(tabler);
	}
}

let ticketListModalCloseHandlersBound = false;

/**
 * Attaches global click and keyboard (Escape) handlers to close any open
 * Bootstrap modals or Frappe msgprint dialogs that appear on this page.
 * Guards against double-binding with the `ticketListModalCloseHandlersBound` flag.
 */
function bindTicketListModalCloseHandlers() {
	if (ticketListModalCloseHandlersBound) return;
	ticketListModalCloseHandlersBound = true;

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
		.off("click.ticketListModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']")
		.on("click.ticketListModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']", function (e) {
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

/* ─── PAGE CLASS ─── */

/**
 * ticketlistpage
 * Frappe page class that manages the ticket list UI lifecycle.
 *
 * constructor(wrapper) – Creates the Frappe app page shell.
 * render()             – Waits for the support layout to inject
 *                        #support-page-content, then populates it and
 *                        initialises all page logic.
 * setActiveSidebar()   – Highlights the correct sidebar nav item based on
 *                        the current Frappe route.
 */
class ticketlistpage {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: "Tickets",
			single_column: true,
		});
	}

	setPageTitle(title) {
		document.title = title;
		if (this.page && typeof this.page.set_title === "function") {
			this.page.set_title(title);
		}
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) {
				setTimeout(waitForContent, 50);
				return;
			}
			$content.empty().append(frappe.render_template("ticket_list", {}));
			this.$content = $content;
			initTicketListPage();
			this.setActiveSidebar();
		};
		waitForContent();
	}

	setActiveSidebar() {
		const route = frappe.get_route();
		const baseRoute = route[0]; // "ticket"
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
					//$parent.children(".sub-menu").slideDown(0);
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
}

function setPageTitle(title) {
	document.title = title;
	if (frappe.tickets_page && typeof frappe.tickets_page.setPageTitle === "function") {
		frappe.tickets_page.setPageTitle(title);
	} else if (frappe.container && frappe.container.page && typeof frappe.container.page.set_title === "function") {
		frappe.container.page.set_title(title);
	}
}

/* ─── GLOBAL STATE & LOOKUP MAPS ─── */

/**
 * QUEUE          – In-memory array of Issue records currently loaded.
 * STATUS_MAP     – Maps Issue status strings to CSS badge class names.
 * PRIO_MAP       – Maps priority strings to CSS badge class names.
 * ASSET_TYPE_ICONS – SVG path data for hardware/software/SaaS/networking icons.
 * SLA_MAP        – Visual config for SLA ok / warn / over states.
 */
/* ─── AGENT DATA ─── */
let QUEUE = [];

const STATUS_MAP = {
	'Created': 'b-created',
	'Assigned': 'b-assigned',
	'Open': 'b-open',
	'In Progress': 'b-inprog',
	'Client Input Pending': 'b-pending',
	'Overdue': 'b-overdue',
	'OEM Escalated': 'b-oem-escalated',
	'Duplicate': 'b-duplicate',
	'Resolved': 'b-resolved',
	'Closed': 'b-closed',
};
const PRIO_MAP = {
	'Critical': 'p-critical',
	'High': 'p-high',
	'Medium': 'p-medium',
	'Low': 'p-low',
};
const ASSET_TYPE_ICONS = {
	Hardware: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2"/>',
	Software: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
	SaaS: '<path d="M18 10h-1.26A8 8 0 109 20h9a5 5 0 000-10z"/>',
	Networking: '<rect x="2" y="2" width="6" height="6" rx="1"/><rect x="16" y="2" width="6" height="6" rx="1"/><rect x="9" y="16" width="6" height="6" rx="1"/><line x1="5" y1="8" x2="5" y2="14"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="5" y1="14" x2="12" y2="19"/><line x1="19" y1="14" x2="12" y2="19"/>',
};
const SLA_MAP = {
	ok: { cls: 'sla-ok', icon: '✓' },
	warn: { cls: 'sla-warn', icon: '⚠' },
	over: { cls: 'sla-over', icon: '!' },
};

let currentFilter = 'all';
let activeTicketType = '';
let selectedTicketId = null;
let workTimerInterval = null;
let shiftMonitorInterval = null;
let approvalPollInterval = null;
let autoShiftResumeInterval = null;
let _current_ticket_details = null;
let _current_ticket_contacts = [];
let _current_customer_contacts = [];
let _system_users = [];
let mentionSelectionIndex = -1;
const TICKET_LIST_PAGE_LENGTH_KEY = "ticket_list_page_length";
const DEFAULT_PAGE_LENGTH = 20;
const LOAD_MORE_SIZE = 50;
let ticketListPageLength = DEFAULT_PAGE_LENGTH;
let queueTotalRecords = 0;
let queueStatusCounts = {};
let isLoadingMore = false;
let ticketListNewFormStep = 1;
let selectedContacts = [];
let customerExistingContacts = [];
let customerRenewals = [];
let _tlKpiCounts = null;       // populated by loadKpiCounts() from server
let _tlWizardControls = null;
let _tlGetContactList = null;
let _tlResetContactList = null;
let detailContactActionsBound = false;

// ── Filter State ────────────────────────────────────────────────────────────
// These module-level variables track the current selections of each filter
// widget so they can be persisted to the URL and restored on page refresh.
// Filter state variables
let active_status = [];
let active_priority = "";
let active_working_agent = [];
let saved_filters = [];
let allStatuses = [
	"Created",
	"Open",
	"Assigned",
	"Client Input Pending",
	"Overdue",
	"Resolved",
	"OEM Escalated",
	"Duplicate",
	"Closed"
];
let selectedStatuses = [];
let allAgents = [];
let selectedAgents = [];
let filter_group = null;
let _suspend_on_change = false;
let _fetch_in_progress = false;

/* ─── FILTER FUNCTIONS ─── */
// All functions below manage the status, priority, and working-agent
// filter dropdowns shown in the ticket list toolbar.

/**
 * Fetches available filter options (working agents list) from the server
 * and initialises the Status and Working Agent dropdown modals.
 */
async function loadFilters() {
	try {
		const res = await frappe.call({
			method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_customer_filters"
		});
		const filters = (res && res.message) ? res.message : {};

		initializeStatusModal(allStatuses);
		initializeWorkingAgentModal(filters.working_agent || []);
	} catch (err) {
		console.error("loadFilters error:", err);
	}
}

/**
 * Initialises the custom status multi-select dropdown.
 * Sets up click-outside-to-close behaviour and wires up the search input.
 *
 * @param {string[]} statusList - All available status values.
 */
function initializeStatusModal(statusList) {
	const container = document.getElementById("filterstatus");
	const dropdown = document.getElementById("status-dropdown");
	if (!container || !dropdown) return;

	allStatuses = statusList || [];
	selectedStatuses = selectedStatuses || [];

	$(container).off("click").on("click", (e) => {
		e.stopPropagation();
		const isVisible = dropdown.style.display === "block";
		if (isVisible) {
			closeStatusDropdown();
		} else {
			openStatusDropdown();
		}
	});

	$(document).off("click.statusDropdown").on("click.statusDropdown", (e) => {
		if (!dropdown.contains(e.target) && e.target !== container && !container.contains(e.target)) {
			closeStatusDropdown();
		}
	});

	const searchInput = document.getElementById("status-search-dropdown");
	if (searchInput) {
		$(searchInput).off("input").on("input", (e) => {
			e.stopPropagation();
			renderStatusOptions(e.target.value);
		});
		$(searchInput).off("click").on("click", (e) => e.stopPropagation());
	}

	updateStatusDisplay();
}

/** Opens the status filter dropdown and focuses the search input. */
function openStatusDropdown() {
	const dropdown = document.getElementById("status-dropdown");
	const searchInput = document.getElementById("status-search-dropdown");
	if (!dropdown) return;

	dropdown.style.display = "block";

	if (searchInput) {
		searchInput.value = "";
		setTimeout(() => searchInput.focus(), 50);
	}
	renderStatusOptions();
}

/** Hides the status filter dropdown. */
function closeStatusDropdown() {
	const dropdown = document.getElementById("status-dropdown");
	if (dropdown) {
		dropdown.style.display = "none";
	}
}

/**
 * Renders the list of selectable status options inside the dropdown,
 * filtered by the optional search text. Highlights already-selected items.
 *
 * @param {string} [filterText=""] - Text to filter the status list by.
 */
function renderStatusOptions(filterText = "") {
	const optionsList = document.getElementById("status-options-dropdown");
	if (!optionsList) return;

	const term = (filterText || "").toLowerCase();
	optionsList.innerHTML = "";

	let hasResults = false;

	allStatuses.forEach(status => {
		const lbl = status || "";
		if (term && !lbl.toLowerCase().includes(term)) return;

		hasResults = true;
		const isSelected = selectedStatuses.includes(lbl);

		const statusDiv = document.createElement("div");
		statusDiv.className = "working-agent-option";
		statusDiv.style.cssText = `
			background-color: ${isSelected ? "#e8f4fd" : "white"};
		`;

		const label = document.createElement("span");
		label.style.cssText = "flex: 1; font-size: 12.25px; color: #36414c; user-select: none;";
		label.textContent = escapeHtml(lbl);

		statusDiv.appendChild(label);

		statusDiv.addEventListener("mouseenter", () => {
			const nowSelected = selectedStatuses.includes(lbl);
			statusDiv.style.backgroundColor = nowSelected ? "#d1e7f7" : "#f8f9fa";
		});
		statusDiv.addEventListener("mouseleave", () => {
			const nowSelected = selectedStatuses.includes(lbl);
			statusDiv.style.backgroundColor = nowSelected ? "#e8f4fd" : "white";
		});

		statusDiv.addEventListener("click", async (e) => {
			e.stopPropagation();
			if (selectedStatuses.includes(lbl)) {
				selectedStatuses = selectedStatuses.filter(s => s !== lbl);
			} else {
				selectedStatuses.push(lbl);
			}

			const nowSelected = selectedStatuses.includes(lbl);
			statusDiv.style.backgroundColor = nowSelected ? "#e8f4fd" : "white";

			await applyStatusFilterImmediately();
		});

		optionsList.appendChild(statusDiv);
	});

	if (!hasResults) {
		const emptyDiv = document.createElement("div");
		emptyDiv.textContent = "No status found";
		emptyDiv.style.cssText = "padding: 20px 12px; text-align: center; color: #999; font-size: 13px;";
		optionsList.appendChild(emptyDiv);
	}
}

/**
 * Clears the active/highlighted state from all KPI cards.
 */
function clearKpiHighlights() {
	$("#support-page-content .kpi").removeClass("kpi-active");
}

/**
 * Applies the currently selected statuses as an active filter,
 * reloads the issue list, and updates the browser URL query-string.
 */
async function applyStatusFilterImmediately() {
	updateStatusDisplay();
	updateStatusTooltip(document.getElementById("filterstatus"));

	clearKpiHighlights();
	active_status = selectedStatuses;
	await loadIssueDashboardData({
		append: false,
		saved_filters: saved_filters,
		override_filters: {
			status: selectedStatuses,
			priority: active_priority,
			working_agent: active_working_agent
		}
	});

	const newUrl = new URL(window.location.href);
	const priorityEl = document.querySelector('[data-table-range-filter="priority"]');
	const workingAgentEl = document.querySelector('[data-table-range-filter="working_agents"]');
	const priorityVal = priorityEl ? priorityEl.value : "";
	const workingAgentVals = workingAgentEl ? getSelectValues(workingAgentEl) : [];
	const filtersEncoded = newUrl.searchParams.get("filters") || "";

	if (selectedStatuses.length) {
		newUrl.searchParams.set("status", selectedStatuses.join(","));
	} else {
		newUrl.searchParams.delete("status");
	}
	if (priorityVal) newUrl.searchParams.set("priority", priorityVal);
	else newUrl.searchParams.delete("priority");
	if (workingAgentVals.length) newUrl.searchParams.set("working_agent", workingAgentVals.join(","));
	else newUrl.searchParams.delete("working_agent");
	if (activeTicketType) newUrl.searchParams.set("ticket_type", activeTicketType);
	else newUrl.searchParams.delete("ticket_type");
	if (filtersEncoded) newUrl.searchParams.set("filters", filtersEncoded);
	window.history.replaceState({}, "", newUrl.toString());
}

/**
 * Updates the status filter button's display text to reflect the current
 * selection (placeholder, single value, or "N status selected").
 */
function updateStatusDisplay() {
	const display = document.getElementById("status-display");
	if (!display) return;

	const selected = selectedStatuses || [];
	if (selected.length === 0) {
		display.textContent = "status";
		const container = document.getElementById("filterstatus");
		if (container) container.classList.add("placeholder");
	} else if (selected.length === 1) {
		display.textContent = selected[0];
		const container = document.getElementById("filterstatus");
		if (container) container.classList.remove("placeholder");
	} else {
		display.textContent = `${selected.length} status selected`;
		const container = document.getElementById("filterstatus");
		if (container) container.classList.remove("placeholder");
	}
}

/**
 * Initialises the working-agent multi-select dropdown.
 * Mirrors the behaviour of initializeStatusModal but for agents.
 *
 * @param {Array<string|{value:string,label:string}>} agentList - Agent options.
 */
function initializeWorkingAgentModal(agentList) {
	const container = document.getElementById("filterworkingagent");
	const dropdown = document.getElementById("working-agent-dropdown");
	if (!container || !dropdown) return;

	allAgents = agentList || [];
	selectedAgents = selectedAgents || [];

	$(container).off("click").on("click", (e) => {
		e.stopPropagation();
		const isVisible = dropdown.style.display === "block";
		if (isVisible) {
			closeWorkingAgentDropdown();
		} else {
			openWorkingAgentDropdown();
		}
	});

	$(document).off("click.agentDropdown").on("click.agentDropdown", (e) => {
		if (!dropdown.contains(e.target) && e.target !== container && !container.contains(e.target)) {
			closeWorkingAgentDropdown();
		}
	});

	const searchInput = document.getElementById("agent-search-dropdown");
	if (searchInput) {
		$(searchInput).off("input").on("input", (e) => {
			e.stopPropagation();
			renderWorkingAgents(e.target.value);
		});
		$(searchInput).off("click").on("click", (e) => e.stopPropagation());
	}

	updateWorkingAgentDisplay();
}

/** Opens the working-agent filter dropdown and focuses the search input. */
function openWorkingAgentDropdown() {
	const dropdown = document.getElementById("working-agent-dropdown");
	const searchInput = document.getElementById("agent-search-dropdown");
	if (!dropdown) return;

	dropdown.style.display = "block";

	if (searchInput) {
		searchInput.value = "";
		setTimeout(() => searchInput.focus(), 50);
	}
	renderWorkingAgents();
}

/** Hides the working-agent filter dropdown. */
function closeWorkingAgentDropdown() {
	const dropdown = document.getElementById("working-agent-dropdown");
	if (dropdown) {
		dropdown.style.display = "none";
	}
}

/**
 * Renders the list of agent options inside the dropdown,
 * filtered by the optional search text.
 *
 * @param {string} [filterText=""] - Text to filter agents by.
 */
function renderWorkingAgents(filterText = "") {
	const optionsList = document.getElementById("agent-options-dropdown");
	if (!optionsList) return;

	const term = (filterText || "").toLowerCase();
	optionsList.innerHTML = "";

	let hasResults = false;

	allAgents.forEach(agent => {
		const val = typeof agent === "string" ? agent : (agent.value ?? "");
		const lbl = typeof agent === "string" ? agent : (agent.label ?? val);

		if (term && !lbl.toLowerCase().includes(term)) return;

		hasResults = true;
		const isSelected = selectedAgents.includes(val);

		const agentDiv = document.createElement("div");
		agentDiv.className = "working-agent-option";
		agentDiv.style.cssText = `
			background-color: ${isSelected ? "#e8f4fd" : "white"};
		`;

		const label = document.createElement("span");
		label.style.cssText = "flex: 1; font-size: 12.25px; color: #36414c; user-select: none;";
		label.textContent = escapeHtml(lbl);

		agentDiv.appendChild(label);

		agentDiv.addEventListener("mouseenter", () => {
			const nowSelected = selectedAgents.includes(val);
			agentDiv.style.backgroundColor = nowSelected ? "#d1e7f7" : "#f8f9fa";
		});
		agentDiv.addEventListener("mouseleave", () => {
			const nowSelected = selectedAgents.includes(val);
			agentDiv.style.backgroundColor = nowSelected ? "#e8f4fd" : "white";
		});

		agentDiv.addEventListener("click", async (e) => {
			e.stopPropagation();

			if (selectedAgents.includes(val)) {
				selectedAgents = selectedAgents.filter(a => a !== val);
			} else {
				selectedAgents.push(val);
			}

			const nowSelected = selectedAgents.includes(val);
			agentDiv.style.backgroundColor = nowSelected ? "#e8f4fd" : "white";

			await applyWorkingAgentFilterImmediately();
		});

		optionsList.appendChild(agentDiv);
	});

	if (!hasResults) {
		const emptyDiv = document.createElement("div");
		emptyDiv.textContent = "No agents found";
		emptyDiv.style.cssText = "padding: 20px 12px; text-align: center; color: #999; font-size: 13px;";
		optionsList.appendChild(emptyDiv);
	}
}

/**
 * Applies the currently selected agents as an active filter,
 * reloads the issue list, and updates the browser URL query-string.
 */
async function applyWorkingAgentFilterImmediately() {
	updateWorkingAgentDisplay();
	updateWorkingAgentTooltip();

	clearKpiHighlights();
	active_working_agent = selectedAgents;
	await loadIssueDashboardData({
		append: false,
		saved_filters: saved_filters,
		override_filters: {
			status: active_status,
			priority: active_priority,
			working_agent: selectedAgents
		}
	});

	const params = new URLSearchParams(window.location.search);
	const statusEl = document.querySelector('[data-table-filter="status"]');
	const statusVals = statusEl ? getSelectValues(statusEl) : [];
	const priorityVal = params.get("priority") || "";
	const filtersEncoded = params.get("filters") || "";
	const newUrl = new URL(window.location.href);

	if (statusVals.length) newUrl.searchParams.set("status", statusVals.join(","));
	else newUrl.searchParams.delete("status");
	if (priorityVal) newUrl.searchParams.set("priority", priorityVal);
	else newUrl.searchParams.delete("priority");
	if (selectedAgents.length) {
		newUrl.searchParams.set("working_agent", selectedAgents.join(","));
	} else {
		newUrl.searchParams.delete("working_agent");
	}
	if (activeTicketType) {
		newUrl.searchParams.set("ticket_type", activeTicketType);
	} else {
		newUrl.searchParams.delete("ticket_type");
	}
	if (filtersEncoded) {
		newUrl.searchParams.set("filters", filtersEncoded);
	}
	window.history.replaceState({}, "", newUrl.toString());
}

/**
 * Updates the working-agent filter button's display text to reflect the
 * current selection (placeholder, agent name, or "N agents selected").
 */
function updateWorkingAgentDisplay() {
	const display = document.getElementById("working-agent-display");
	if (!display) return;

	const selected = selectedAgents || [];

	if (selected.length === 0) {
		display.textContent = "working agents";
		const container = document.getElementById("filterworkingagent");
		if (container) container.classList.add("placeholder");
	} else if (selected.length === 1) {
		const agent = allAgents.find(a => (a.value || a) === selected[0]);
		const label = typeof agent === "string" ? agent : (agent?.label || agent?.value || selected[0]);
		display.textContent = label;
		const container = document.getElementById("filterworkingagent");
		if (container) container.classList.remove("placeholder");
	} else {
		display.textContent = `${selected.length} agents selected`;
		const container = document.getElementById("filterworkingagent");
		if (container) container.classList.remove("placeholder");
	}
}

/**
 * Returns the currently selected values for a filter element.
 * Handles the custom dropdown elements (status / working-agent) as well as
 * native <select> elements.
 *
 * @param {HTMLElement} select - The filter container or <select> element.
 * @returns {string[]} Array of selected values.
 */
function getSelectValues(select) {
	if (!select) return [];

	if (select.id === "filterworkingagent") {
		return selectedAgents || [];
	}

	if (select.id === "filterstatus" || (select.getAttribute("data-table-filter") === "status" && select.tagName !== "SELECT")) {
		return selectedStatuses || [];
	}

	if (!select.multiple) return select.value ? [select.value] : [];
	return Array.from(select.selectedOptions || [])
		.map(opt => opt.value)
		.filter(v => v);
}

/**
 * Returns the text labels of selected <option> elements in a native <select>.
 *
 * @param {HTMLSelectElement} select
 * @returns {string[]}
 */
function getSelectLabels(select) {
	if (!select) return [];
	const opts = select.multiple ? Array.from(select.selectedOptions || []) : [select.options[select.selectedIndex]];
	return (opts || [])
		.filter(Boolean)
		.map(opt => (opt && opt.textContent ? opt.textContent.trim() : ""))
		.filter(Boolean);
}

/**
 * Adds or removes the "placeholder" CSS class on a <select> element
 * depending on whether it has a non-empty value.
 *
 * @param {HTMLSelectElement} select
 */
function syncPlaceholder(select) {
	if (!select) return;
	if (select.value) {
		select.classList.remove("placeholder");
	} else {
		select.classList.add("placeholder");
	}
}

/**
 * Attaches Bootstrap tooltips to all filter widgets so hovering over them
 * shows the full selected value(s). Also wires the priority filter's change
 * event so its tooltip updates when the selection changes.
 */
function initializeFilterTooltips() {
	const statusFilter = document.getElementById("filterstatus");
	if (statusFilter) {
		updateStatusTooltip(statusFilter);
		statusFilter.setAttribute('data-toggle', 'tooltip');
	}

	const priorityFilter = document.getElementById("filterPriority");
	if (priorityFilter) {
		updatePriorityTooltip(priorityFilter);
		priorityFilter.setAttribute('data-toggle', 'tooltip');

		$(priorityFilter).off("change.tooltip").on('change.tooltip', () => {
			updatePriorityTooltip(priorityFilter);
		});
	}

	const workingAgentFilter = document.getElementById("filterworkingagent");
	if (workingAgentFilter) {
		updateWorkingAgentTooltip();
		workingAgentFilter.setAttribute('data-toggle', 'tooltip');
	}

	if (typeof $ !== 'undefined' && $.fn.tooltip) {
		$('[data-toggle="tooltip"]').tooltip({
			placement: 'top',
			trigger: 'hover',
			container: 'body',
			delay: { show: 300, hide: 100 }
		});
	}
}

/**
 * Refreshes the tooltip on the status filter button to show selected values.
 *
 * @param {HTMLElement} statusFilter - The status filter container element.
 */
function updateStatusTooltip(statusFilter) {
	if (!statusFilter) return;

	let tooltipText = "status";
	const selected = selectedStatuses || [];
	tooltipText = selected.length ? selected.join(", ") : "status";

	statusFilter.setAttribute('title', tooltipText);

	if (typeof $ !== 'undefined' && $.fn.tooltip) {
		$(statusFilter).tooltip('dispose').tooltip({
			placement: 'top',
			trigger: 'hover',
			container: 'body',
			delay: { show: 300, hide: 100 },
			title: tooltipText
		});
	}
}

/**
 * Refreshes the tooltip on the priority <select> to show the selected value.
 *
 * @param {HTMLSelectElement} priorityFilter
 */
function updatePriorityTooltip(priorityFilter) {
	if (!priorityFilter) return;

	const selectedValue = priorityFilter.value;
	let tooltipText = selectedValue ? selectedValue : 'priority';

	priorityFilter.setAttribute('title', tooltipText);

	if (typeof $ !== 'undefined' && $.fn.tooltip) {
		$(priorityFilter).tooltip('dispose').tooltip({
			placement: 'top',
			trigger: 'hover',
			container: 'body',
			delay: { show: 300, hide: 100 },
			title: tooltipText
		});
	}
}

/**
 * Refreshes the tooltip on the working-agent filter button to show the
 * display names of all selected agents.
 */
function updateWorkingAgentTooltip() {
	const workingAgentFilter = document.getElementById("filterworkingagent");
	if (!workingAgentFilter) return;

	const selected = selectedAgents || [];
	let tooltipText;
	if (selected.length === 0) {
		tooltipText = 'working agent';
	} else {
		const agentNames = selected.map(val => {
			const agent = allAgents.find(a => (a.value || a) === val);
			return typeof agent === "string" ? agent : (agent?.label || agent?.value || val);
		});
		tooltipText = agentNames.join(', ');
	}

	workingAgentFilter.setAttribute('title', tooltipText);

	if (typeof $ !== 'undefined' && $.fn.tooltip) {
		$(workingAgentFilter).tooltip('dispose').tooltip({
			placement: 'top',
			trigger: 'hover',
			container: 'body',
			delay: { show: 300, hide: 100 },
			title: tooltipText
		});
	}
}

/**
 * Converts the operator strings returned by Frappe's FilterGroup widget
 * (e.g. "Equals", "Not Equal") into the standard API operator format
 * ("=", "!=", "like", etc.).
 *
 * @param {Array} rawFilters - Raw filter tuples from FilterGroup.get_filters().
 * @returns {Array} Normalised filter tuples safe to send to the server.
 */
function normalizeFiltersFromFilterGroup(rawFilters) {
	return (rawFilters || []).map(f => {
		if (Array.isArray(f)) {
			const normalized = [...f];
			const opIdx = (normalized.length === 4 || normalized.length === 5) ? 2 : (normalized.length === 3 ? 1 : 2);
			let op = normalized[opIdx] || "=";
			let opLower = String(op).toLowerCase();

			if (opLower === "equals" || opLower === "=" || opLower === "==") op = "=";
			else if (opLower === "not equals" || opLower === "not equal" || opLower === "!=" || opLower === "<>") op = "!=";
			else if (opLower === "like" || opLower === "contains") op = "like";
			else if (opLower === "not like" || opLower === "does not contain") op = "not like";
			else if (opLower === "in") op = "in";
			else if (opLower === "not in" || opLower === "nin") op = "not in";
			else if (opLower === "is") op = "is";
			else if (opLower === "between") op = "Between";
			else if (opLower === "timespan") op = "Timespan";
			else op = op;

			normalized[opIdx] = op;
			return normalized;
		}
		return f;
	});
}

/**
 * Wires up all filter bar events:
 *   • Priority <select> onChange  – reloads data and updates URL.
 *   • Filter button (popover)     – opens Frappe FilterGroup with Apply/Clear.
 *   • Clear-filter (×) button     – resets all filter state and reloads data.
 *
 * Also defines inner helpers:
 *   update_filter_button_count($btn, count) – updates the badge on the Filter button.
 *   updateUrlWithFilters(filters)           – syncs current filter state to the URL.
 */
function bindFilterEvents() {
	setupTicketSavedFilters();

	const statusFilter = document.getElementById("filterstatus");
	const priorityFilter = document.getElementById("filterPriority");
	const workingAgentFilter = document.getElementById("filterworkingagent");
	const ticketTypeFilter = document.getElementById("filterTicketType");
	const filterButton = document.querySelector('.filter-button');
	const clearFilterButton = document.querySelector('.filter-x-button');

	if (priorityFilter) {
		syncPlaceholder(priorityFilter);
		$(priorityFilter).off("change").on("change", () => {
			syncPlaceholder(priorityFilter);
			active_priority = priorityFilter.value || "";
			clearKpiHighlights();
			loadIssueDashboardData({ reset: true, saved_filters: saved_filters });
			updateUrlWithFilters(saved_filters);
		});
	}

	if (ticketTypeFilter) {
		syncPlaceholder(ticketTypeFilter);
		$(ticketTypeFilter).off("change").on("change", () => {
			syncPlaceholder(ticketTypeFilter);
			activeTicketType = ticketTypeFilter.value || "";
			try {
				if (activeTicketType) {
					localStorage.setItem("ticket_list_active_tab", activeTicketType);
				} else {
					localStorage.removeItem("ticket_list_active_tab");
				}
			} catch (e) { }
			clearKpiHighlights();
			loadIssueDashboardData({ reset: true, saved_filters: saved_filters });
			updateUrlWithFilters(saved_filters);
		});
	}

	function update_filter_button_count($btn, filters) {
		const list = Array.isArray(filters) ? filters : [];
		const realCount = list.filter(f => {
			if (!f) return false;
			let field = Array.isArray(f) ? (f.length === 4 || f.length === 5 ? f[1] : f[0]) : (f.fieldname || f.field);
			return field !== "sla_status" && field !== "pending_calls" && field !== "has_pending_call";
		}).length;
		let $label = $btn.find(".button-label");
		$label.text(realCount > 0 ? `Filter (${realCount})` : "Filter");
	}

	function updateUrlWithFilters(filters) {
		try {
			const newUrl = new URL(window.location.href);
			if (selectedStatuses.length) newUrl.searchParams.set("status", selectedStatuses.join(","));
			else newUrl.searchParams.delete("status");

			if (active_priority) newUrl.searchParams.set("priority", active_priority);
			else newUrl.searchParams.delete("priority");

			if (selectedAgents.length) {
				newUrl.searchParams.set("working_agent", selectedAgents.join(","));
			} else {
				newUrl.searchParams.delete("working_agent");
			}

			if (activeTicketType) {
				newUrl.searchParams.set("ticket_type", activeTicketType);
			} else {
				newUrl.searchParams.delete("ticket_type");
			}

			if (filters && filters.length) {
				const encoded = encodeURIComponent(JSON.stringify(filters));
				newUrl.searchParams.set("filters", encoded);
			} else {
				newUrl.searchParams.delete("filters");
			}

			window.history.replaceState({}, "", newUrl.toString());
		} catch (err) {
			console.error("Failed to update URL:", err);
		}
	}

	if (filterButton) {
		$(filterButton).off("click").on("click", async function (e) {
			_suspend_on_change = true;
			e.preventDefault();
			e.stopPropagation();

			const $btn = $(this);
			if ($btn.data("bs.popover")) {
				teardownGuards($btn);
				$btn.popover("dispose");
				return;
			}

			let popover_content = $('<div class="filter-area">');
			await frappe.model.with_doctype("Issue");
			filter_group = new frappe.ui.FilterGroup({
				parent: popover_content,
				doctype: "Issue",
				on_change: function () {
					if (_suspend_on_change) return;
					let rawFilters = filter_group.get_filters();
					saved_filters = normalizeFiltersFromFilterGroup(rawFilters);
					clearKpiHighlights();
					loadIssueDashboardData({ reset: true, saved_filters: saved_filters });
					update_filter_button_count($btn, saved_filters);
					updateUrlWithFilters(saved_filters);
				}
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
				const realFilters = (saved_filters || []).filter(f => {
					if (!f) return false;
					let fieldname = "";
					if (Array.isArray(f)) {
						if (f.length === 4 || f.length === 5) {
							fieldname = f[1];
						} else if (f.length === 3) {
							fieldname = f[0];
						} else {
							fieldname = f[1] || "";
						}
					} else {
						fieldname = f.fieldname || f.field || "";
					}
					return fieldname !== "sla_status" && fieldname !== "pending_calls" && fieldname !== "has_pending_call";
				});
				if (realFilters.length) {
					filter_group.add_filters(realFilters);
				} else {
					filter_group.add_filter("Issue", "name", "=", "", false);
				}
			}, 0);

			let footer = $(`
				<div class="filter-action-buttons mt-1 flex justify-between items-center">
					<button class="text-muted add-filter btn btn-xs">+ Add a Filter</button>
					<div>
						<button class="btn btn-secondary btn-xs clear-filters mr-2">Clear</button>
						<button class="btn btn-primary btn-xs apply-filters">Apply</button>
					</div>
				</div>
			`);

			popover_content.find(".filter-action-buttons").remove();
			popover_content.append(footer);

			footer.find('.add-filter').on("click", () => filter_group.add_filter("Issue", "name", "=", "", false));

			footer.find('.clear-filters').on("click", async () => {
				if (filter_group) {
					filter_group.clear_filters();
				}
				saved_filters = [];
				_suspend_on_change = false;
				clearKpiHighlights();
				await loadIssueDashboardData({
					reset: true,
					saved_filters: []
				});
				update_filter_button_count($btn, []);
				updateUrlWithFilters([]);
				closePopover($btn, "clear-filters");
			});

			footer.find('.apply-filters').on("click", async () => {
				if (filter_group) {
					let rawFilters = filter_group.get_filters();
					saved_filters = normalizeFiltersFromFilterGroup(rawFilters);

					_suspend_on_change = false;
					clearKpiHighlights();
					await loadIssueDashboardData({
						reset: true,
						saved_filters: saved_filters,
						override_filters: {
							status: active_status,
							priority: active_priority,
							working_agent: active_working_agent
						}
					});
					update_filter_button_count($btn, saved_filters);
					updateUrlWithFilters(saved_filters);
				}
				closePopover($btn, "apply-filters");
			});

			$btn.popover({
				html: true,
				placement: "bottom",
				content: popover_content,
				trigger: "manual",
				container: document.body,
				template: `
					<div class="popover filter-popover fade bs-popover-bottom" role="tooltip">
						<div class="arrow"></div>
						<div class="popover-body popover-content"></div>
					</div>
				`,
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
				calendars.forEach(input => {
					adjustFlatpickr(input);
				});
			}, 300);

			// Dynamically adjust flatpickr position and parent for new filter fields
			popover_content.on("focusin click", ".flatpickr-input", function () {
				adjustFlatpickr(this);
			});

			function isInsidePopoverOrBtn(event) {
				if ($(event.target).closest(".filter-popover, .filter-button").length) return true;
				const oe = event.originalEvent || event;
				if (oe && typeof oe.composedPath === "function") {
					const path = oe.composedPath();
					if (path.some(node => node && node.classList && (
						node.classList.contains('filter-popover') ||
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
				closePopover($btn, "outside-click");
			};

			$(document).on("click.filterPopover", onDocClick);
			$btn.data("guardHandlers", { onDocClick, onDocMouseDownCapture, onDatepickerPointerDown });

			function closePopover($btn, reason) {
				teardownGuards($btn);
				$btn.popover("dispose");
			}

			function teardownGuards($btn) {
				const guards = $btn.data("guardHandlers");
				if (guards) {
					$(document).off("click.filterPopover", guards.onDocClick);
					document.removeEventListener("mousedown", guards.onDocMouseDownCapture, true);
					document.removeEventListener("pointerdown", guards.onDatepickerPointerDown, true);
					$btn.removeData("guardHandlers");
				}
			}
		});
	}

	if (clearFilterButton) {
		$(clearFilterButton).off("click").on("click", () => {
			if (filter_group) filter_group.clear_filters();
			saved_filters = [];
			selectedStatuses = [];
			updateStatusDisplay();

			if (priorityFilter) priorityFilter.value = "";
			selectedAgents = [];
			updateWorkingAgentDisplay();

			const ticketTypeFilter = document.getElementById("filterTicketType");
			if (ticketTypeFilter) {
				ticketTypeFilter.value = "";
				syncPlaceholder(ticketTypeFilter);
			}

			clearKpiHighlights();

			active_status = [];
			active_priority = "";
			active_working_agent = [];
			activeTicketType = "";
			try { localStorage.removeItem("ticket_list_active_tab"); } catch (e) { }

			if (priorityFilter) syncPlaceholder(priorityFilter);

			if (filterButton) {
				const $btn = $(filterButton);
				const $label = $btn.find(".button-label");
				if ($label && $label.length) $label.text("Filter");
			}

			_fetch_in_progress = false;
			loadIssueDashboardData({ reset: true, saved_filters: [] });
			localStorage.removeItem("issue_theme_last_filters");
			update_filter_button_count($(filterButton), 0);
			updateUrlWithFilters([]);
		});
	}
}

/**
 * Reads status / priority / working_agent / filters query-string parameters
 * from the current URL (falling back to localStorage) and applies them to
 * the filter widgets and the issue list on initial page load.
 */
async function applyUrlFilters() {
	const priorityFilter = document.getElementById("filterPriority");

	// Restore saved filters when returning from detail view (no URL params present).
	// openDetail() saves filters under "ticket_list_last_filters".
	// The older "issue_theme_last_filters" key is kept for backward compat.
	if (!window.location.search) {
		const savedQs =
			localStorage.getItem("ticket_list_last_filters") ||
			localStorage.getItem("issue_theme_last_filters") ||
			"";
		if (savedQs) {
			window.history.replaceState({}, "", window.location.pathname + savedQs);
			// Clear the saved key now that we've restored it into the URL
			localStorage.removeItem("ticket_list_last_filters");
		}
	}

	const params = new URLSearchParams(window.location.search);
	const ticketTypeFromUrl = params.get("ticket_type");
	if (ticketTypeFromUrl !== null) {
		activeTicketType = ticketTypeFromUrl;
	} else {
		activeTicketType = "";
	}
	const ticketTypeFilter = document.getElementById("filterTicketType");
	if (ticketTypeFilter) {
		ticketTypeFilter.value = activeTicketType || "";
		syncPlaceholder(ticketTypeFilter);
	}

	const statusRaw = params.get("status") || "";
	const statusList = statusRaw ? statusRaw.split(",").map(v => v.trim()).filter(v => v) : [];
	const priority = params.get("priority") || "";
	const working_agent_raw = params.get("working_agent") || "";
	const working_agent = working_agent_raw ? working_agent_raw.split(",").map(v => v.trim()).filter(v => v) : [];
	const filters_encoded = params.get("filters") || "";

	selectedStatuses = statusList;
	updateStatusDisplay();

	if (priorityFilter) {
		priorityFilter.value = priority;
		syncPlaceholder(priorityFilter);
	}

	selectedAgents = working_agent;
	updateWorkingAgentDisplay();

	active_status = statusList;
	active_priority = priority;
	active_working_agent = working_agent;

	let restored_saved_filters = [];
	if (filters_encoded) {
		try {
			let parsed = null;
			try {
				parsed = JSON.parse(filters_encoded);
			} catch (e1) {
				let decoded = decodeURIComponent(filters_encoded);
				parsed = JSON.parse(decoded);
			}
			if (parsed) {
				restored_saved_filters = normalizeFiltersFromFilterGroup(parsed);
			}
		} catch (e) {
			console.error("Failed to decode advanced filters:", e);
		}
	}

	saved_filters = restored_saved_filters;

	const filterButton = document.querySelector('.filter-button');
	if (filterButton) {
		const $btn = $(filterButton);
		const $label = $btn.find(".button-label");
		if ($label && $label.length) {
			const realCount = (saved_filters || []).filter(f => {
				if (!f) return false;
				let field = Array.isArray(f) ? (f.length === 4 || f.length === 5 ? f[1] : f[0]) : (f.fieldname || f.field);
				return field !== "sla_status" && field !== "pending_calls" && field !== "has_pending_call";
			}).length;
			$label.text(realCount > 0 ? `Filter (${realCount})` : "Filter");
		}
	}

	await loadIssueDashboardData({
		reset: true,
		saved_filters: saved_filters,
		force: true
	});

	setTimeout(() => {
		const statusFilter = document.getElementById("filterstatus");
		if (statusFilter) updateStatusTooltip(statusFilter);
		if (priorityFilter) updatePriorityTooltip(priorityFilter);
		updateWorkingAgentTooltip();
	}, 200);
}

const DETAIL_STATUS_THEME = {
	"Comment": "td-comment",
	"Communication": "td-comment",
	"Status Change": "td-status",
	"Created": "td-create",
};

/* ─── NAV ─── */
/**
 * Shows a specific "page" panel within the SPA and hides all others.
 * Scrolls the window back to the top.
 *
 * @param {string} pageId - The id of the .tl-page element to activate
 *                          (e.g. "page-dashboard", "page-detail", "page-new").
 */
function goTo(pageId) {
	document.querySelectorAll('.tl-page').forEach(p => p.classList.remove('active'));
	document.getElementById(pageId).classList.add('active');
	window.scrollTo(0, 0);
}


/* ─── QUEUE ─── */
/**
 * Renders the ticket list table from the in-memory QUEUE array.
 * Applies an optional client-side filter, generates HTML rows, populates
 * assigned-user avatars asynchronously, and updates the pagination UI.
 *
 * @param {string} [filter] - Optional quick-filter key
 *   ("mine", "open", "inprog", "oem_escalated", "resolved", or empty for all).
 */
function renderQueue(filter) {
	currentFilter = filter || "";
	let data = QUEUE;
	if (filter === 'mine') data = QUEUE.filter(t => t.mine);
	else if (filter === 'open') data = QUEUE.filter(t => t.status === 'Open');
	else if (filter === 'inprog') data = QUEUE.filter(t => t.status === 'In Progress');
	else if (filter === 'oem_escalated') data = QUEUE.filter(t => t.status === 'OEM Escalated');
	else if (filter === 'resolved') data = QUEUE.filter(t => t.status === 'Resolved' || t.status === 'Closed');

	const tbody = document.getElementById('queue-tbody');
	if (!tbody) return;
	if (!selectedTicketId && data.length) selectedTicketId = data[0].id;
	if (!data.length) {
		tbody.innerHTML = `<tr><td colspan="9" class="text-center text-muted" style="padding:16px;">No tickets found</td></tr>`;
		updateQueuePaginationUI(0);
		return;
	}
	tbody.innerHTML = data.map((t, i) => {
		const sla = SLA_MAP[t.slaStatus];
		const isSelected = t.id === selectedTicketId;
		const safeCategory = t.category || t.asset || "";
		const safeAssetType = t.custom_issue_type || pickAssetType(safeCategory);
		const tType = t.ticket_type || "External";
		const tTypeClass = tType === "Internal" ? "type-internal" : "type-external";
		const tTypeIcon = tType === "Internal" ? "🏠" : "🌐";
		return `
			<tr class="${isSelected ? 'selected-row' : ''}" onclick="openDetail('${t.id}')" style="animation:fadeUp .28s ease ${i * .04}s both;">
				<td><div class="tkt-id">${t.id}</div></td>
				<td>
					<div class="tkt-title-cell">
					<div class="tkt-title">${t.title.length > 65 ? t.title.slice(0, 65) + '...' : t.title}</div>
					<div class="tkt-customer tkt-customer-copy-wrap">
						<span class="tkt-customer-name">${escapeHtml(t.customer)}</span>
						<span class="tkt-copy-icon" title="Copy customer name" onclick="event.stopPropagation();window.copyToClipboard('${escapeHtml((t.customer || '').replace(/'/g, "\\'"))}')">
							<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:11px;height:11px;"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
						</span>
					</div>
					</div>
						</td>
						<td>
					<div class="tkt-asset-chip">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${ASSET_TYPE_ICONS[safeAssetType] || ASSET_TYPE_ICONS.Hardware}</svg>
					${escapeHtml(safeCategory)}
					</div>
				</td>
				<td><span class="badge ${PRIO_MAP[t.priority]}">${t.priority}</span></td>
				<td><span class="badge ${STATUS_MAP[t.status]}"><span class="badge-dot"></span>${t.status}</span></td>
				<td><span class="badge tkt-type-badge ${tTypeClass}">${tTypeIcon} ${escapeHtml(tType)}</span></td>
				<td>
					${(() => {
				const sla = calculateSLADetails(t.sla_resolution_by, t.creation, t.status === "Resolved" || t.status === "Closed", t.agreement_status);
				if (sla) {
					return `
								<div style="display:flex; flex-direction:column; gap:4px; min-width:130px; margin-top:2px;">
									<span style="font-size:11.5px; color:${sla.textColor}; font-weight:600; white-space:nowrap;" title="${escapeHtml(t.sla)}">
										${escapeHtml(t.sla)}${sla.warningIcon}
									</span>
									<div class="sla-mini-wrap" style="margin-bottom:0; display:flex; align-items:center; gap:8px;">
										<div class="sla-mini-bar" style="flex:1; height:4px; background:var(--border); border-radius:2px; overflow:hidden;">
											<div class="sla-mini-fill" style="width:${sla.percentElapsed}%; height:100%; background:${sla.barColor}; border-radius:2px;"></div>
										</div>
										<span style="font-size:9.5px; color:var(--muted); font-weight:600; white-space:nowrap;">
											${sla.timeText}
										</span>
									</div>
								</div>
							`;
				} else {
					return `
								<div style="display:flex; flex-direction:column; gap:2px; min-width:130px;">
									<span style="font-size:12px; color:var(--muted); font-weight:500;">No SLA</span>
								</div>
							`;
				}
			})()}
				</td>
				<td>
					<div class="agent-cell" title="${escapeHtml(t.working_agent || 'Unassigned')}">
						${t.assigned_to_image ? `<img src="${t.assigned_to_image}" alt="agent" class="agent-img" />` : `<span class="avatar-initials">${t.assigned_to_initials || t.assignee}</span>`}
						<span class="agent-name ellipsis">${escapeHtml(t.working_agent || 'Unassigned')}</span>
					</div>
				</td>
				<td>
					<div class="d-flex align-items-center" id="assigned_to_container_${t.id.replace(/[^a-zA-Z0-9]/g, "_")}">
					</div>
				</td>
				
				</tr>
			`;
	}).join('');

	// After rendering rows, populate assigned avatars for each row (like ticketss page)
	data.forEach(async (t) => {
		try {
			if (!t._assign) return;
			const containerId = `assigned_to_container_${t.id.replace(/[^a-zA-Z0-9]/g, "_")}`;
			renderAssignedAvatars(containerId, t._assign);
		} catch (e) {
			// ignore per-row failures
		}
	});

	updateQueuePaginationUI(data.length);
}

// Render assigned avatars into a container (parses _assign JSON and fetches basic user info)
async function renderAssignedAvatars(containerId, assignJson) {
	const container = document.getElementById(containerId);
	if (!container || !assignJson) return;

	let users = [];
	try {
		users = Array.isArray(assignJson) ? assignJson : JSON.parse(assignJson);
	} catch (e) {
		return;
	}

	if (!users.length) return;

	try {
		const res = await frappe.call({
			method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_users_basic_info",
			args: { users: users }
		});
		const userDocs = res.message || [];

		const visible = userDocs.slice(0, 3);
		const extra = Math.max(0, userDocs.length - visible.length);

		container.innerHTML = `
			${visible.map((u, i) => {
			const hasImage = !!u.user_image;
			const gradient = getAvatarGradient(u.full_name || u.name);
			return `
					<div class="assign-avatar ${hasImage ? '' : 'assign-initials'}" 
						title="${escapeHtml(u.full_name || u.name)}" 
						style="margin-left:${i === 0 ? 0 : '-8px'}; ${hasImage ? '' : `background:${gradient};`}">
						${hasImage
					? `<img src="${frappe.utils.get_file_link(u.user_image)}">`
					: `${getInitials(u.full_name || u.name)}`
				}
					</div>
				`;
		}).join('')}
			${extra > 0 ? `<div class="assign-avatar" title="${userDocs.slice(3).map(u => escapeHtml(u.full_name || u.name)).join(', ')}" style="margin-left:-8px;background:#6c757d;color:#fff;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:600;">+${extra}</div>` : ''}
		`;
	} catch (err) {
		// If server call fails, fallback to initials-only rendering
		container.innerHTML = users.slice(0, 3).map((u, i) => {
			const gradient = getAvatarGradient(u);
			return `
				<div class="assign-avatar assign-initials" 
					title="${escapeHtml(u)}" 
					style="margin-left:${i === 0 ? 0 : '-8px'}; background:${gradient};">
					${getInitials(u)}
				</div>
			`;
		}).join('') + (users.length > 3 ? `<div class="assign-avatar" title="${users.slice(3).map(u => escapeHtml(u)).join(', ')}" style="margin-left:-8px;background:#6c757d;color:#fff;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:600;">+${users.length - 3}</div>` : '');
	}
}

/**
 * Activates a quick-filter chip button and triggers a server-side data reload
 * for the given filter key.
 *
 * @param {string} filter - Quick-filter key ("mine", status name, etc.).
 * @param {HTMLElement} el - The chip element to mark as active.
 */
function filterQueue(filter, el) {
	document.querySelectorAll('.qf-chip').forEach(c => c.classList.remove('active'));
	if (el) el.classList.add('active');
	currentFilter = filter;
	loadIssueDashboardData({ append: false, override_filters: getQueueFilterParams(filter) });
}

/**
 * Maps a quick-filter key to a server-side filter parameter object.
 *
 * @param {string} filter - Quick-filter key.
 * @returns {Object} Filter params suitable for fetchIssueList().
 */
function getQueueFilterParams(filter) {
	if (filter === 'mine') {
		return { working_agent: frappe.session.user };
	}
	const exactStatuses = [
		"Created",
		"Assigned",
		"Open",
		"Client Input Pending",
		"Overdue",
		"Resolved",
		"OEM Escalated",
		"Duplicate",
		"Closed"
	];
	if (exactStatuses.includes(filter)) {
		return { status: filter, working_agent: frappe.session.user };
	}
	return {};
}

/**
 * Navigates to the detail view for a ticket by updating the Frappe route.
 *
 * @param {string} id - Issue / ticket name (e.g. "ISS-0001").
 */
function openDetail(id) {
	if (!id) return;
	// Save active filters (query string) before navigating away so
	// applyUrlFilters() can restore them when the user returns to the list.
	try {
		const qs = window.location.search || "";
		if (qs) {
			localStorage.setItem("ticket_list_last_filters", qs);
		}
	} catch (err) {
		console.warn("Failed to save filters before opening detail:", err);
	}
	frappe.set_route("ticket-list", id);
}
window.openDetail = openDetail;

/** Switches the SPA to the ticket list / dashboard panel and syncs active ticket type filter. */
function showDashboardView(options = {}) {
	goTo("page-dashboard");
	setPageTitle("Ticket List");
	const ticketTypeFilter = document.getElementById("filterTicketType");
	if (ticketTypeFilter) {
		ticketTypeFilter.value = activeTicketType || "";
		syncPlaceholder(ticketTypeFilter);
	}
	if (!options.skipFetch) {
		loadIssueDashboardData({ reset: true });
	}
}

/**
 * Switches the SPA to the ticket detail panel and loads the given issue.
 * Redirects to the dashboard if no issueId is provided.
 *
 * @param {string} issueId - Issue name to display.
 */
function showDetailView(issueId) {
	if (!issueId) {
		frappe.set_route("ticket-list");
		return;
	}
	selectedTicketId = issueId;
	goTo("page-detail");
	setPageTitle(issueId);
	loadTicketDetail(issueId);
}



const SUB_ICONS_MAP = {
	Hardware: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2"/>',
	Software: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
	SaaS: '<path d="M18 10h-1.26A8 8 0 109 20h9a5 5 0 000-10z"/>',
	Networking: '<rect x="2" y="2" width="6" height="6" rx="1"/><rect x="16" y="2" width="6" height="6" rx="1"/><rect x="9" y="16" width="6" height="6" rx="1"/><line x1="5" y1="8" x2="5" y2="14"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="5" y1="14" x2="12" y2="19"/><line x1="19" y1="14" x2="12" y2="19"/>',
};
const SUB_THEMES_MAP = {
	Hardware: { bg: 'rgba(47,77,224,.1)', color: '#2f4de0' },
	Software: { bg: 'rgba(18,119,196,.1)', color: '#1277c4' },
	SaaS: { bg: 'rgba(26,143,92,.1)', color: '#1a8f5c' },
	Networking: { bg: 'rgba(184,120,0,.1)', color: '#b87800' },
};



/**
 * Strips HTML tags from a string and normalises non-breaking spaces.
 * Uses frappe.utils.strip_html when available, falls back to a temporary DOM node.
 *
 * @param {string|null} value - Raw HTML string.
 * @returns {string} Plain text.
 */
function stripHtmlText(value) {
	const html = value == null ? "" : String(value);
	if (!html) return "";
	if (frappe?.utils?.strip_html) {
		return frappe.utils.strip_html(html).replace(/\u00a0/g, " ").trim();
	}
	const temp = document.createElement("div");
	temp.innerHTML = html;
	return (temp.textContent || temp.innerText || "").replace(/\u00a0/g, " ").trim();
}

/**
 * Resolves a user / employee display name or email to its canonical
 * Sales Person docname using a multi-step lookup chain:
 *   1. Direct Sales Person name match.
 *   2. User ID → Employee → Sales Person.
 *   3. Full name → User → Employee → Sales Person.
 *   4. Employee name → Sales Person.
 *   5. Sales Person name match.
 *   6. Returns the raw value as a last resort.
 *
 * @param {string} value - Raw input (email, full name, employee name, etc.).
 * @returns {Promise<string>} Resolved Sales Person name or the original value.
 */
async function resolveIssueSalesPersonLink(value) {
	const rawValue = (value || "").toString().trim();
	if (!rawValue) return "";

	// 1. If it's already a valid Sales Person, return it
	if (frappe.db?.exists) {
		try {
			const exists = await frappe.db.exists("Sales Person", rawValue);
			if (exists) return rawValue;
		} catch (error) {
			// Continue.
		}
	}

	const resolveSalesPerson = async (employeeName) => {
		if (!employeeName) return "";
		try {
			const salesResponse = await frappe.call({
				method: "frappe.client.get_value",
				args: {
					doctype: "Sales Person",
					filters: { employee: employeeName },
					fieldname: ["name"],
				},
				silent: true,
			});
			return salesResponse?.message?.name || "";
		} catch (error) {
			return "";
		}
	};

	// 2. Identify userId. If it has "@" or exists as a User, use it directly.
	let userId = "";
	if (rawValue.includes("@")) {
		userId = rawValue;
	} else if (frappe.db?.exists) {
		try {
			const exists = await frappe.db.exists("User", rawValue);
			if (exists) userId = rawValue;
		} catch (e) { }
	}

	// 3. If we found a userId, try to resolve the Sales Person from Employee
	if (userId) {
		try {
			const employeeByUser = await frappe.call({
				method: "frappe.client.get_value",
				args: {
					doctype: "Employee",
					filters: { user_id: userId },
					fieldname: ["name"],
				},
				silent: true,
			});
			const employeeName = employeeByUser?.message?.name || "";
			const resolvedFromUser = await resolveSalesPerson(employeeName);
			if (resolvedFromUser) return resolvedFromUser;
		} catch (error) {
			// Continue.
		}
	}

	// 4. Fallback: Search User by full_name = rawValue
	try {
		const userByFullName = await frappe.call({
			method: "frappe.client.get_value",
			args: {
				doctype: "User",
				filters: { full_name: rawValue },
				fieldname: ["name"],
			},
			silent: true,
		});
		const resolvedUserId = userByFullName?.message?.name || "";
		if (resolvedUserId) {
			const employeeByUser = await frappe.call({
				method: "frappe.client.get_value",
				args: {
					doctype: "Employee",
					filters: { user_id: resolvedUserId },
					fieldname: ["name"],
				},
				silent: true,
			});
			const employeeName = employeeByUser?.message?.name || "";
			const resolvedFromUser = await resolveSalesPerson(employeeName);
			if (resolvedFromUser) return resolvedFromUser;
		}
	} catch (error) {
		// Continue.
	}

	// 5. Fallback: Search Employee directly by employee_name = rawValue
	try {
		const employeeByName = await frappe.call({
			method: "frappe.client.get_value",
			args: {
				doctype: "Employee",
				filters: { employee_name: rawValue },
				fieldname: ["name"],
			},
			silent: true,
		});
		const employeeName = employeeByName?.message?.name || "";
		const resolvedFromEmployee = await resolveSalesPerson(employeeName);
		if (resolvedFromEmployee) return resolvedFromEmployee;
	} catch (error) {
		// Continue.
	}

	// 6. Last fallback: Try if there is a Sales Person that matches employee field or name
	try {
		const salesPersonByName = await frappe.call({
			method: "frappe.client.get_value",
			args: {
				doctype: "Sales Person",
				filters: { sales_person_name: rawValue },
				fieldname: ["name"],
			},
			silent: true,
		});
		if (salesPersonByName?.message?.name) return salesPersonByName.message.name;
	} catch (error) {
		// Continue.
	}

	return rawValue;
}



/**
 * Attaches a click handler to a Frappe dialog's close button as a fallback
 * in case the default hide behaviour is not wired correctly.
 * Also removes any lingering .modal-backdrop elements.
 *
 * @param {frappe.ui.Dialog} dialog - The Frappe dialog instance.
 */
function bindDialogCloseFallback(dialog) {
	if (!dialog) return;
	setTimeout(() => {
		try {
			const closeBtn = typeof dialog.get_close_btn === "function" ? dialog.get_close_btn() : null;
			if (closeBtn && closeBtn.length) {
				closeBtn.off("click.ticketListClose").on("click.ticketListClose", () => dialog.hide());
			}

			const $modal = dialog.$wrapper ? dialog.$wrapper.closest(".modal") : $(".modal:visible");
			const $close = $modal.find(".btn-modal-close, .btn-close");
			if ($close.length) {
				$close.off("click.ticketListClose").on("click.ticketListClose", () => {
					if (typeof dialog.hide === "function") {
						dialog.hide();
					}
					$(".modal-backdrop").remove();
				});
			}
		} catch (error) {
			console.error("Failed to bind dialog close fallback:", error);
		}
	}, 50);
}



/**
 * Reads the current Frappe route and switches to the appropriate view:
 *   • /ticket-list          → dashboard (list) view
 *   • /ticket-list/new      → new ticket wizard
 *   • /ticket-list/<id>     → detail view for that issue
 */
function handleTicketListRoute(options = {}) {
	const route = frappe.get_route() || [];
	if (!route.length || route[0] !== "ticket-list") {
		showDashboardView(options);
		return;
	}

	if (route.length === 1) {
		showDashboardView(options);
		return;
	}

	if (route[1] === "new") {
		showNewView();
		return;
	}

	showDetailView(route[1]);
}

/* ─── TICKET SAVED FILTERS ─── */
function setupTicketSavedFilters() {
	// Fetch and render existing saved filters
	fetchAndRenderTicketSavedFilters();

	// Reload list when dropdown is opened (via standard BS events)
	$("#ticket-saved-filters-dropdown").on("show.bs.dropdown", function () {
		fetchAndRenderTicketSavedFilters();
	});

	// Trigger reload on dropdown toggle button click (more reliable in custom pages)
	$("#ticket-saved-filters-dropdown .dropdown-toggle").off("click.savedFilters").on("click.savedFilters", function () {
		fetchAndRenderTicketSavedFilters();
	});

	// Prevent dropdown from closing when clicking inside the menu (e.g. on input or save buttons)
	$("#ticket-saved-filters-dropdown .dropdown-menu").off("click.savedFilters").on("click.savedFilters", function (e) {
		e.stopPropagation();
	});

	// Bind event for saving new filter
	const $saveBtn = $("#btn-ticket-save-current-filter");
	const $nameInput = $("#new-ticket-saved-filter-name");

	$saveBtn.off("click").on("click", function (e) {
		e.preventDefault();
		e.stopPropagation();
		const filterName = ($nameInput.val() || "").trim();
		if (!filterName) {
			frappe.msgprint(__("Please enter a filter name."));
			return;
		}
		saveTicketCurrentFilter(filterName);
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
			saveTicketCurrentFilter(filterName);
		}
	});

	// Bind click to apply filter
	const $listContainer = $("#ticket-saved-filters-list");
	$listContainer.off("click", ".filter-name-link").on("click", ".filter-name-link", function (e) {
		e.preventDefault();
		e.stopPropagation();
		const filterId = $(this).closest(".saved-filter-item").data("name");
		applyTicketSavedFilter(filterId);
		// Close the dropdown after applying
		$("#ticket-saved-filters-dropdown").removeClass("show");
		$("#ticket-saved-filters-dropdown .dropdown-menu").removeClass("show");
	});

	// Bind click to delete filter
	$listContainer.off("click", ".delete-saved-filter").on("click", ".delete-saved-filter", function (e) {
		e.preventDefault();
		e.stopPropagation();
		const filterId = $(this).data("name");
		const filterName = $(this).closest(".saved-filter-item").find(".filter-name-link").text();
		deleteTicketSavedFilter(filterId, filterName);
	});
}

function fetchAndRenderTicketSavedFilters() {
	const $listContainer = $("#ticket-saved-filters-list");
	if (!$listContainer.length) return;

	frappe.db.get_list("List Filter", {
		filters: { reference_doctype: "Issue" },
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
					<span class="filter-name-link text-truncate" style="flex: 1; max-width: 170px;" title="${frappe.utils.escape_html(filter.filter_name)}">${frappe.utils.escape_html(filter.filter_name)}</span>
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

function saveTicketCurrentFilter(filterName) {
	const $nameInput = $("#new-ticket-saved-filter-name");

	frappe.db.get_list("List Filter", {
		filters: {
			reference_doctype: "Issue",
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

		if (active_priority) {
			filtersArray.push(["Issue", "priority", "=", active_priority, false]);
		}
		if (selectedStatuses && selectedStatuses.length) {
			if (selectedStatuses.length === 1) {
				filtersArray.push(["Issue", "status", "=", selectedStatuses[0], false]);
			} else {
				filtersArray.push(["Issue", "status", "in", selectedStatuses, false]);
			}
		}
		if (selectedAgents && selectedAgents.length) {
			if (selectedAgents.length === 1) {
				filtersArray.push(["Issue", "working_agent", "=", selectedAgents[0], false]);
			} else {
				filtersArray.push(["Issue", "working_agent", "in", selectedAgents, false]);
			}
		}

		// Add advanced filters
		if (saved_filters && saved_filters.length) {
			saved_filters.forEach(f => {
				if (Array.isArray(f)) {
					filtersArray.push([
						f[0] || "Issue",
						f[1],
						f[2],
						f[3],
						f[4] ?? false
					]);
				} else if (f && typeof f === "object") {
					filtersArray.push([
						f.doctype || "Issue",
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
			reference_doctype: "Issue",
			filter_name: filterName,
			for_user: frappe.session.user,
			filters: JSON.stringify(filtersArray)
		}).then(() => {
			frappe.show_alert({ message: __("Filter saved successfully"), indicator: "green" });
			$nameInput.val("");
			fetchAndRenderTicketSavedFilters();
		}).catch(err => {
			console.error("Error inserting saved filter:", err);
			frappe.msgprint(__("Failed to save filter."));
		});
	});
}

function applyTicketSavedFilter(filterId) {
	frappe.db.get_doc("List Filter", filterId).then(doc => {
		if (!doc || !doc.filters) return;

		let parsedFilters = [];
		try {
			parsedFilters = JSON.parse(doc.filters);
		} catch (e) {
			console.error("Error parsing saved filters JSON:", e);
			return;
		}

		// Clear UI inputs and variables first
		const priorityFilter = document.getElementById("filterPriority");
		if (priorityFilter) priorityFilter.value = "";

		selectedStatuses = [];
		selectedAgents = [];
		active_priority = "";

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

			if (field === "priority" && priorityFilter) {
				priorityFilter.value = value || "";
				active_priority = value || "";
			} else if (field === "status") {
				if (operator.toLowerCase() === "in" && Array.isArray(value)) {
					selectedStatuses = value;
				} else if (value) {
					if (typeof value === "string" && value.includes(",")) {
						selectedStatuses = value.split(",").map(s => s.trim()).filter(Boolean);
					} else {
						selectedStatuses.push(value);
					}
				}
			} else if (field === "working_agent") {
				if (operator.toLowerCase() === "in" && Array.isArray(value)) {
					selectedAgents = value;
				} else if (value) {
					if (typeof value === "string" && value.includes(",")) {
						selectedAgents = value.split(",").map(a => a.trim()).filter(Boolean);
					} else {
						selectedAgents.push(value);
					}
				}
			} else {
				advancedFilters.push(f);
			}
		});

		// Sync display functions
		if (priorityFilter) syncPlaceholder(priorityFilter);
		updateStatusDisplay();
		updateWorkingAgentDisplay();

		active_status = selectedStatuses;
		active_working_agent = selectedAgents;
		saved_filters = normalizeFiltersFromFilterGroup(advancedFilters);

		// Update the filter button label with count
		const filterButton = document.querySelector('.filter-button');
		if (filterButton) {
			let $label = $(filterButton).find(".button-label");
			$label.text(saved_filters.length > 0 ? `Filter (${saved_filters.length})` : "Filter");
		}

		// Load dashboard and update URL
		loadIssueDashboardData({ reset: true, saved_filters: saved_filters });

		try {
			const newUrl = new URL(window.location.href);
			if (selectedStatuses.length) newUrl.searchParams.set("status", selectedStatuses.join(","));
			else newUrl.searchParams.delete("status");

			if (active_priority) newUrl.searchParams.set("priority", active_priority);
			else newUrl.searchParams.delete("priority");

			if (selectedAgents.length) {
				newUrl.searchParams.set("working_agent", selectedAgents.join(","));
			} else {
				newUrl.searchParams.delete("working_agent");
			}

			if (activeTicketType) {
				newUrl.searchParams.set("ticket_type", activeTicketType);
			} else {
				newUrl.searchParams.delete("ticket_type");
			}

			if (saved_filters && saved_filters.length) {
				const encoded = encodeURIComponent(JSON.stringify(saved_filters));
				newUrl.searchParams.set("filters", encoded);
			} else {
				newUrl.searchParams.delete("filters");
			}
			window.history.replaceState({}, "", newUrl.toString());
		} catch (err) {
			console.error("Failed to update URL:", err);
		}

		frappe.show_alert({ message: __("Applied filter: {0}", [doc.filter_name]), indicator: "blue" });
	}).catch(err => {
		console.error("Error applying saved filter:", err);
		frappe.msgprint(__("Failed to apply saved filter."));
	});
}

function deleteTicketSavedFilter(filterId, filterName) {
	frappe.confirm(
		__("Are you sure you want to delete the saved filter '{0}'?", [filterName]),
		() => {
			frappe.db.delete_doc("List Filter", filterId).then(() => {
				frappe.show_alert({ message: __("Deleted saved filter: {0}", [filterName]), indicator: "orange" });
				fetchAndRenderTicketSavedFilters();
			}).catch(err => {
				console.error("Error deleting saved filter:", err);
				frappe.msgprint(__("Failed to delete saved filter."));
			});
		}
	);
}








/* ─── CHECKLIST ─── */
// Checklist click events are now managed dynamically inside renderDetailChecklist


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

/* ─── COMPOSE TABS ─── */
window._inline_email_attachments = [];
let inline_email_to_field = null;
let inline_email_cc_field = null;
let inline_email_bcc_field = null;
let inline_email_subject_field = null;
let inline_email_message_field = null;

/**
 * Re-renders the list of staged attachments inside the inline email compose
 * area, showing file names with individual remove buttons.
 */
function renderInlineAttachmentList() {
	const $list = $('#email-compose-attachments-list');
	if (!$list.length) return;
	const items = window._inline_email_attachments || [];
	if (!items.length) {
		$list.html('<div class="text-muted small">No attachments</div>');
		return;
	}
	const html = items.map((att, idx) => {
		const name = att.file_name || att.file_url || `File ${idx + 1}`;
		return `<div class="attachment-item">
			<i class="fa fa-paperclip text-muted"></i>
			<span class="text-truncate" style="max-width: 240px;" title="${frappe.utils.escape_html(name)}">${frappe.utils.escape_html(name)}</span>
			<a href="#" data-idx="${idx}" class="remove-inline-att" title="Remove">&times;</a>
		</div>`;
	}).join("");
	$list.html(html);
}

/**
 * Initialises the To / CC / BCC / Subject / Body Frappe field controls for
 * the inline email compose panel. Also fetches the customer's primary contact
 * email to pre-populate the To field.
 */
async function initInlineEmailControls() {
	const toContainer = document.getElementById("email-compose-to-container");
	const ccContainer = document.getElementById("email-compose-cc-container");
	const bccContainer = document.getElementById("email-compose-bcc-container");
	const subjectContainer = document.getElementById("email-compose-subject-container");
	const messageContainer = document.getElementById("email-compose-message-container");

	if (!toContainer || typeof frappe?.ui?.form?.make_control !== "function") return;

	const issue = selectedTicketId;
	if (!issue || !_current_ticket_details) return;

	let customer = _current_ticket_details.customer || null;

	const normalizeEmails = (items) => {
		const map = new Map();
		(items || []).forEach((email) => {
			if (!email) return;
			const value = String(email).trim();
			if (!value) return;
			const key = value.toLowerCase();
			if (!map.has(key)) map.set(key, value);
		});
		return Array.from(map.values());
	};

	const normalizeOptionValue = (option) => {
		if (!option) return null;
		if (typeof option === "string") return option;
		if (typeof option === "object") {
			return option.value || option.email || option.name || option.label || null;
		}
		return String(option);
	};

	const buildDefaultCc = async () => {
		try {
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_cc_emails",
				args: { issue }
			});
			const ccEmails = Array.isArray(res?.message) ? res.message : [];
			return normalizeEmails(ccEmails);
		} catch (err) {
			console.warn("[email] server cc lookup failed", err);
			return [];
		}
	};

	// Fetch contact + user email options
	let email_options = [];
	try {
		const res = await frappe.call({
			method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_contact_emails",
			args: { customer: customer }
		});
		email_options = (res.message || []).map(normalizeOptionValue).filter(Boolean);
	} catch (err) {
		console.error("Error fetching contact emails:", err);
	}

	const issueContactEmails = normalizeEmails(
		(_current_ticket_contacts || []).map((row) => row.email_id)
	);
	const defaultRecipients = issueContactEmails;
	if (defaultRecipients.length === 0 && _current_ticket_details.raised_by && _current_ticket_details.raised_by.includes('@')) {
		defaultRecipients.push(_current_ticket_details.raised_by);
	}
	const defaultCcList = await buildDefaultCc();
	const ccDefaults = normalizeEmails(defaultCcList);

	// Extract OEM/Vendor escalation contacts if available
	let oemRecipients = [];
	if (_current_ticket_details && _current_ticket_details.vendor_escalations && _current_ticket_details.vendor_escalations.length > 0) {
		const latestEsc = _current_ticket_details.vendor_escalations[0];
		if (latestEsc.contacts && latestEsc.contacts.length > 0) {
			oemRecipients = normalizeEmails(latestEsc.contacts.map(c => c.email_id).filter(e => e && e.includes('@')));
		}
	}

	const activeTab = document.querySelector('.compose-tab[data-compose-mode].active');
	const mode = activeTab ? activeTab.getAttribute('data-compose-mode') : 'reply';
	const isOemMode = (mode === 'oem_update');
	const finalRecipients = isOemMode && oemRecipients.length > 0 ? oemRecipients : defaultRecipients;

	email_options = normalizeEmails([...email_options, ...defaultRecipients, ...ccDefaults, ...oemRecipients]);

	const getCurrentUserEmailSignature = async () => {
		try {
			const response = await frappe.db.get_value("User", frappe.session.user, "email_signature");
			return String(response?.message?.email_signature || "").trim();
		} catch (err) {
			console.warn("Unable to fetch signature", err);
			return "";
		}
	};

	const userEmailSignature = await getCurrentUserEmailSignature();
	let defaultMessageContent = userEmailSignature
		? `${"<p><br></p>".repeat(5)}${userEmailSignature}`
		: "";

	if (isOemMode) {
		const getFormattedNow = () => {
			const d = new Date();
			const pad = (num) => String(num).padStart(2, '0');
			return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
		};
		const nowStr = frappe.datetime?.now_datetime ? frappe.datetime.now_datetime() : getFormattedNow();
		defaultMessageContent = `<p><strong>OEM Update</strong> - ${nowStr}</p><p><br></p>` + defaultMessageContent;
	}

	const subjectValue = isOemMode
		? `[${_current_ticket_details.name}]-${_current_ticket_details.subject || _current_ticket_details.name}`
		: `Re: ${_current_ticket_details.subject || _current_ticket_details.name}`;

	if (inline_email_to_field && inline_email_cc_field && inline_email_bcc_field && inline_email_subject_field && inline_email_message_field) {
		// Update options and values on existing controls rather than recreating them
		inline_email_to_field.df.options = email_options;
		inline_email_to_field.refresh();
		inline_email_to_field.set_value(finalRecipients.join(", "));

		inline_email_cc_field.df.options = email_options;
		inline_email_cc_field.refresh();
		inline_email_cc_field.set_value(ccDefaults.join(", "));

		inline_email_bcc_field.df.options = email_options;
		inline_email_bcc_field.refresh();
		inline_email_bcc_field.set_value('');

		inline_email_subject_field.set_value(subjectValue);
		inline_email_message_field.set_value(defaultMessageContent);
	} else {
		// Clear containers to avoid duplicates
		toContainer.innerHTML = "";
		ccContainer.innerHTML = "";
		bccContainer.innerHTML = "";
		subjectContainer.innerHTML = "";
		messageContainer.innerHTML = "";

		// Create To field (Custom Tag Input)
		inline_email_to_field = new CustomEmailTagInput(
			toContainer,
			__("To"),
			"recipients",
			email_options,
			true
		);
		inline_email_to_field.set_value(finalRecipients.join(", "));

		// Create CC field (Custom Tag Input)
		inline_email_cc_field = new CustomEmailTagInput(
			ccContainer,
			__("CC"),
			"cc",
			email_options,
			false
		);
		inline_email_cc_field.set_value(ccDefaults.join(", "));

		// Create BCC field (Custom Tag Input)
		inline_email_bcc_field = new CustomEmailTagInput(
			bccContainer,
			__("BCC"),
			"bcc",
			email_options,
			false
		);

		// Create Subject field
		inline_email_subject_field = frappe.ui.form.make_control({
			parent: $(subjectContainer),
			df: {
				fieldtype: "Data",
				fieldname: "subject",
				label: __("Subject"),
				reqd: 1
			},
			render_input: true
		});
		inline_email_subject_field.set_value(subjectValue);

		// Create Message Text Editor field (Quill)
		inline_email_message_field = frappe.ui.form.make_control({
			parent: $(messageContainer),
			df: {
				fieldtype: "Text Editor",
				fieldname: "content",
				label: __("Message"),
				reqd: 1
			},
			render_input: true
		});
		inline_email_message_field.set_value(defaultMessageContent);
	}

	// Show/hide CC container based on ccDefaults
	if (ccDefaults.length > 0) {
		ccContainer.style.display = 'block';
		const addCcLink = document.getElementById('email-compose-add-cc');
		if (addCcLink) addCcLink.style.display = 'none';
	} else {
		ccContainer.style.display = 'none';
		const addCcLink = document.getElementById('email-compose-add-cc');
		if (addCcLink) addCcLink.style.display = 'inline-block';
	}
}

/**
 * Switches between compose tabs (Reply / Email / Note) in the ticket detail
 * panel. Updates the active tab indicator and shows/hides the relevant fields.
 *
 * @param {HTMLElement} el   - The clicked tab element.
 * @param {string}      mode - Tab key: "reply", "email", or "note".
 */
function switchTab(el, mode) {
	document.querySelectorAll('.compose-tab[data-compose-mode]').forEach(t => t.classList.remove('active'));
	el.classList.add('active');
	const area = document.getElementById('compose-area');

	const emailFields = document.getElementById('email-compose-fields');
	const sendCopyLabel = document.getElementById('email-compose-send-copy-label');
	const postBtn = document.querySelector('[data-post-reply="1"]');

	if (mode === 'email' || mode === 'oem_update') {
		if (area) area.style.display = 'none';
		if (emailFields) emailFields.style.display = 'flex';
		if (sendCopyLabel) sendCopyLabel.style.display = 'inline-flex';
		if (postBtn) {
			postBtn.textContent = mode === 'oem_update' ? 'Send OEM Update' : 'Send Email';
		}

		// Initialize the dynamically loaded native controls
		initInlineEmailControls();
	} else if (mode === 'note') {
		if (area) {
			area.style.display = 'block';
			area.setAttribute('data-placeholder', '🔒 Internal reply — visible only to your team...');
			area.classList.add('note-mode');
			area.focus();
		}
		if (emailFields) emailFields.style.display = 'none';
		if (sendCopyLabel) sendCopyLabel.style.display = 'none';
		if (postBtn) postBtn.textContent = 'Comment';
	} else {
		if (area) {
			area.style.display = 'block';
			area.setAttribute('data-placeholder', 'Type your reply to the customer...');
			area.classList.remove('note-mode');
			area.focus();
		}
		if (emailFields) emailFields.style.display = 'none';
		if (sendCopyLabel) sendCopyLabel.style.display = 'none';
		if (postBtn) postBtn.textContent = 'Comment';
	}
}

/* ─── ACTIONS ─── */
/* ─── TICKET ACTIONS ─── */

/**
 * Posts a new comment/reply on the current ticket.
 * Reads the message from the compose area, calls the server API, then
 * refreshes the activity timeline and clears the editor.
 */
function postReply() {
	const area = document.getElementById('compose-area');
	if (!area) return;

	const activeTab = document.querySelector('.compose-tab[data-compose-mode].active');
	const mode = activeTab ? activeTab.getAttribute('data-compose-mode') : 'reply';

	let html = "";

	if (mode === 'email' || mode === 'oem_update') {
		if (!inline_email_to_field || !inline_email_subject_field || !inline_email_message_field) {
			return;
		}

		const recipients = (inline_email_to_field.get_value() || "").trim();
		const subject = (inline_email_subject_field.get_value() || "").trim();
		const content = (inline_email_message_field.get_value() || "").trim();
		const plainContent = $("<div>").html(content).text().trim();

		if (!recipients || !subject || !plainContent || content === "<p><br></p>" || content === "<br>") {
			frappe.msgprint("Please fill in all required fields (To, Subject, and Message).");
			return;
		}
	} else {
		html = (area.innerHTML || "").trim();
		const plain = $("<div>").html(html).text().trim();

		if (!plain || html === "<p><br></p>" || html === "<br>") {
			area.style.borderColor = 'var(--danger)';
			setTimeout(() => area.style.borderColor = '', 1400);
			return;
		}
	}

	if (!selectedTicketId) {
		frappe.msgprint("No ticket selected.");
		return;
	}

	const sendBtn = document.querySelector('[data-post-reply="1"]');
	if (sendBtn) {
		if (sendBtn.disabled) return;
		sendBtn.disabled = true;
	}

	if (mode === 'reply') {
		let recipients = _current_ticket_contacts.map(c => c.email_id).filter(e => e && e.includes('@')).join(", ");
		if (!recipients && _current_ticket_details && _current_ticket_details.raised_by && _current_ticket_details.raised_by.includes('@')) {
			recipients = _current_ticket_details.raised_by;
		}

		if (!recipients) {
			frappe.msgprint({
				title: __("Missing Recipient"),
				message: __("This customer has no valid contact person emails, and the ticket owner has no valid email address to reply to."),
				indicator: "red"
			});
			if (sendBtn) sendBtn.disabled = false;
			return;
		}

		const subject = _current_ticket_details ? `Re: ${_current_ticket_details.subject || _current_ticket_details.name}` : `Re: Ticket ${selectedTicketId}`;

		frappe.call({
			method: "renewal_module.custom_module.page.ticket_list.ticket_list.send_issue_email",
			args: {
				recipients: recipients,
				subject: subject,
				content: html,
				issue: selectedTicketId,
				attachments: [],
				send_me_a_copy: 0
			},
			freeze: true,
			freeze_message: "Sending email...",
			callback: function (r) {
				if (sendBtn) sendBtn.disabled = false;
				if (!r.exc) {
					showToast('Reply sent to customer successfully');
					area.innerHTML = '';
					area.classList.add("ql-blank");
					loadTicketDetail(selectedTicketId);
				} else {
					frappe.msgprint("Failed to send email reply.");
				}
			},
			error: function (err) {
				if (sendBtn) sendBtn.disabled = false;
				console.error("send_issue_email reply failed", err);
			}
		});

	} else if (mode === 'email' || mode === 'oem_update') {
		if (!inline_email_to_field || !inline_email_subject_field || !inline_email_message_field) {
			if (sendBtn) sendBtn.disabled = false;
			return;
		}

		const recipients = (inline_email_to_field.get_value() || "").trim();
		const cc = (inline_email_cc_field ? inline_email_cc_field.get_value() : "").trim();
		const bcc = (inline_email_bcc_field ? inline_email_bcc_field.get_value() : "").trim();
		const subject = (inline_email_subject_field.get_value() || "").trim();
		const content = (inline_email_message_field.get_value() || "").trim();

		if (!recipients || !subject || !content) {
			frappe.msgprint("Please fill in all required fields (To, Subject, and Message).");
			if (sendBtn) sendBtn.disabled = false;
			return;
		}

		const sendCopy = document.getElementById('email-compose-send-copy');
		const sendMeACopyVal = sendCopy && sendCopy.checked ? 1 : 0;
		const attachments = window._inline_email_attachments || [];

		frappe.call({
			method: "renewal_module.custom_module.page.ticket_list.ticket_list.send_issue_email",
			args: {
				recipients: recipients,
				cc: cc,
				bcc: bcc,
				subject: subject,
				content: content,
				issue: selectedTicketId,
				attachments: attachments,
				send_me_a_copy: sendMeACopyVal
			},
			freeze: true,
			freeze_message: mode === 'oem_update' ? "Sending OEM update email..." : "Sending email...",
			callback: function (r) {
				if (sendBtn) sendBtn.disabled = false;
				if (!r.exc) {
					showToast(mode === 'oem_update' ? 'OEM update sent successfully!' : 'Email sent successfully!');

					// Reset email compose form using native controls safely
					if (inline_email_to_field) inline_email_to_field.set_value('');
					if (inline_email_cc_field) inline_email_cc_field.set_value('');
					if (inline_email_bcc_field) inline_email_bcc_field.set_value('');
					if (inline_email_subject_field) inline_email_subject_field.set_value('');
					if (inline_email_message_field) inline_email_message_field.set_value('');

					window._inline_email_attachments = [];
					renderInlineAttachmentList();

					// Hide CC/BCC groups if shown
					const ccContainer = document.getElementById("email-compose-cc-container");
					if (ccContainer) ccContainer.style.display = 'none';
					const addCcLink = document.getElementById('email-compose-add-cc');
					if (addCcLink) addCcLink.style.display = 'inline-block';

					const bccContainer = document.getElementById("email-compose-bcc-container");
					if (bccContainer) bccContainer.style.display = 'none';
					const addBccLink = document.getElementById('email-compose-add-bcc');
					if (addBccLink) addBccLink.style.display = 'inline-block';

					loadTicketDetail(selectedTicketId);
				} else {
					frappe.msgprint("Failed to send email.");
				}
			},
			error: function (err) {
				if (sendBtn) sendBtn.disabled = false;
				console.error("send_issue_email failed", err);
			}
		});
	} else {
		frappe.call({
			method: "renewal_module.custom_module.page.ticket_list.ticket_list.add_custom_comment",
			args: {
				docname: selectedTicketId,
				content: html
			},
			freeze: true,
			freeze_message: "Posting comment...",
			callback: function (r) {
				if (sendBtn) sendBtn.disabled = false;
				if (!r.exc) {
					showToast('Internal reply posted successfully');
					area.innerHTML = '';
					area.classList.add("ql-blank");
					loadTicketDetail(selectedTicketId);
				} else {
					frappe.msgprint("Failed to post internal reply.");
				}
			},
			error: function (err) {
				if (sendBtn) sendBtn.disabled = false;
				console.error("add_custom_comment failed", err);
			}
		});
	}
}

/**
 * Marks the current ticket as Resolved.
 * Prompts the agent for a resolution description if one is not already
 * present, then calls the server to update the status and refreshes the UI.
 */
function markResolved() {
	const issue = selectedTicketId;
	if (!issue) {
		frappe.msgprint(__("No ticket selected."));
		return;
	}

	// First, fetch existing resolution details
	frappe.call({
		method: "frappe.client.get_value",
		args: {
			doctype: "Issue",
			filters: { name: issue },
			fieldname: ["resolution_details"]
		},
		callback: function (response) {
			const existing_resolution = response.message?.resolution_details || "";

			const resolved_dialog = new frappe.ui.Dialog({
				title: __("Resolve Issue"),
				fields: [
					{
						fieldtype: "Text Editor",
						fieldname: "resolution_details",
						label: __("Resolution Details"),
						default: existing_resolution
					}
				],
				primary_action_label: __("Save & Resolve"),
				primary_action(values) {
					const rawResolution = values.resolution_details || "";
					const stripHtml = (html) => {
						if (frappe?.utils?.strip_html) {
							return frappe.utils.strip_html(html);
						}
						const tmp = document.createElement("div");
						tmp.innerHTML = html;
						return tmp.textContent || tmp.innerText || "";
					};
					const normalizedResolution = stripHtml(rawResolution)
						.replace(/\u00a0/g, " ")
						.trim();
					if (!normalizedResolution) {
						frappe.msgprint({
							title: __("Missing Resolution Details"),
							message: __("Please enter resolution details before marking as Resolved."),
							indicator: "red"
						});
						return; // ⛔ stop execution
					}
					// Enforce minimum length for resolution details (plain text)
					if (normalizedResolution.length < 50) {
						frappe.msgprint({
							title: __("Resolution Details Too Short"),
							message: __("Please provide at least 50 characters in the resolution details before marking as Resolved."),
							indicator: "red"
						});
						return; // ⛔ stop execution
					}
					const new_status = "Resolved";
					frappe.call({
						method: "frappe.client.set_value",
						args: {
							doctype: "Issue",
							name: issue,
							fieldname: "status",
							value: new_status
						},
						freeze: true,
						freeze_message: "Updating Resolved status ...",
						callback: function (r) {
							if (!r.exc) {
								frappe.call({
									method: "frappe.client.set_value",
									args: {
										doctype: "Issue",
										name: issue,
										fieldname: "resolution_details",
										value: values.resolution_details
									},
									callback: function (r2) {
										if (!r2.exc) {
											frappe.show_alert({
												message: __("Issue marked as Resolved with status {0}", [new_status]),
												indicator: "green"
											});
											resolved_dialog.hide();
											loadTicketDetail(issue);
											loadIssueDashboardData({ append: false });
										} else {
											frappe.msgprint(__("Error saving resolution details: {0}", [r2.exc]));
										}
									}
								});
							} else {
								frappe.msgprint(__("Error updating status: {0}", [r.exc]));
							}
						}
					});
				}
			});
			resolved_dialog.show();
			setTimeout(() => {
				const closeBtn = resolved_dialog.get_close_btn();
				if (!closeBtn || !closeBtn.length) {
					return;
				}
				closeBtn.off("click.dialog").on("click.dialog", function () {
					resolved_dialog.hide();
				});
			}, 50);
		}
	});
}

/**
 * Sets the current ticket status to "Client Input Pending".
 * Used when the agent is waiting for more information from the customer.
 */
function setClientInputPending() {
	const issue = selectedTicketId;
	if (!issue) {
		frappe.msgprint(__("No ticket selected."));
		return;
	}

	if (_current_ticket_details && (_current_ticket_details.status === "Resolved" || _current_ticket_details.status === "Closed")) {
		frappe.msgprint(__("Ticket is already Resolved or Closed."));
		return;
	}

	frappe.call({
		method: "frappe.client.set_value",
		args: {
			doctype: "Issue",
			name: issue,
			fieldname: "status",
			value: "Client Input Pending"
		},
		freeze: true,
		freeze_message: "Updating status to Client Input Pending...",
		callback: function (r) {
			if (!r.exc) {
				frappe.show_alert({
					message: __("Issue status updated to Client Input Pending"),
					indicator: "orange"
				});

				// Pause local timer intervals
				stop_work_timer_interval();
				stop_shift_monitor_interval();
				stop_approval_poll_interval();

				const hasOpenLog = _current_ticket_details && _current_ticket_details.time_logs &&
					_current_ticket_details.time_logs.some(log => log.user === frappe.session.user && !log.to_time);

				if (hasOpenLog) {
					// Call backend to update the last time log to paused/completed
					frappe.call({
						method: "renewal_module.custom_issue.update_last_time_log",
						args: {
							user: frappe.session.user,
							issue: issue
						},
						callback: function () {
							loadTicketDetail(issue);
							loadIssueDashboardData({ append: false });
						}
					});
				} else {
					loadTicketDetail(issue);
					loadIssueDashboardData({ append: false });
				}
			} else {
				frappe.msgprint(__("Error updating status: {0}", [r.exc]));
			}
		}
	});
}

/**
 * Sets the current ticket status to "Open".
 * Used when re-opening the ticket from "Client Input Pending" status.
 */
function setTicketOpen() {
	const issue = selectedTicketId;
	if (!issue) {
		frappe.msgprint(__("No ticket selected."));
		return;
	}

	frappe.call({
		method: "frappe.client.set_value",
		args: {
			doctype: "Issue",
			name: issue,
			fieldname: "status",
			value: "Open"
		},
		freeze: true,
		freeze_message: "Updating status to Open...",
		callback: function (r) {
			if (!r.exc) {
				frappe.show_alert({
					message: __("Issue status updated to Open"),
					indicator: "green"
				});
				loadTicketDetail(issue);
				loadIssueDashboardData({ append: false });
			} else {
				frappe.msgprint(__("Error updating status: {0}", [r.exc]));
			}
		}
	});
}

/**
 * Escalates the current ticket to OEM / Vendor (status → "OEM Escalated").
 * Prompts for escalation details if required, then updates the server record.
 */
function escalateToVendor() {
	const issue = selectedTicketId;
	if (!issue) {
		frappe.msgprint(__("No ticket selected."));
		return;
	}

	window.openEscalateVendorModal(issue);
}

/**
 * Sends an email from the inline compose panel.
 * Validates the To / Subject / Body fields, uploads any staged attachments,
 * and calls the server to send the email and log a Communication record.
 *
 * @param {Event} e - The submit/click event from the Send button.
 */
async function sendEmail(e) {
	if (e) e.preventDefault();

	const issue = selectedTicketId;
	if (!issue) {
		frappe.msgprint("No ticket selected.");
		return;
	}

	// 🔹 Fetch Issue details
	let issue_doc = await frappe.db.get_doc("Issue", issue);
	let customer = issue_doc.customer || null;

	const normalizeEmails = (items) => {
		const map = new Map();
		(items || []).forEach((email) => {
			if (!email) return;
			const value = String(email).trim();
			if (!value) return;
			const key = value.toLowerCase();
			if (!map.has(key)) map.set(key, value);
		});
		return Array.from(map.values());
	};

	const getCurrentUserEmailSignature = async () => {
		try {
			const response = await frappe.db.get_value("User", frappe.session.user, "email_signature");
			return String(response?.message?.email_signature || "").trim();
		} catch (err) {
			console.warn("Unable to fetch current user email signature", err);
			return "";
		}
	};

	const normalizeOptionValue = (option) => {
		if (!option) return null;
		if (typeof option === "string") return option;
		if (typeof option === "object") {
			return option.value || option.email || option.name || option.label || null;
		}
		return String(option);
	};

	const buildDefaultCc = async () => {
		try {
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_cc_emails",
				args: { issue }
			});
			const ccEmails = Array.isArray(res?.message) ? res.message : [];
			return normalizeEmails(ccEmails);
		} catch (err) {
			console.warn("[email] server cc lookup failed, falling back to client logic.", err);
			return [];
		}
	};

	// 🔹 Fetch contact + user email options
	let email_options = [];
	try {
		const res = await frappe.call({
			method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_contact_emails",
			args: { customer: customer }
		});
		email_options = (res.message || []).map(normalizeOptionValue).filter(Boolean);
	} catch (err) {
		console.error("Error fetching contact emails:", err);
	}

	const issueContactEmails = normalizeEmails(
		(issue_doc.issue_contact_list || []).map((row) => row.email_id)
	);
	const defaultRecipients = issueContactEmails;
	const defaultCcList = await buildDefaultCc();
	const ccDefaults = normalizeEmails(defaultCcList);
	email_options = normalizeEmails([...email_options, ...defaultRecipients, ...ccDefaults]);
	const userEmailSignature = await getCurrentUserEmailSignature();
	const defaultMessageContent = userEmailSignature
		? `${"<p><br></p>".repeat(5)}${userEmailSignature}`
		: "";

	// 🔹 Create dialog
	let email_dialog = new frappe.ui.Dialog({
		title: __("Send Email"),
		fields: [
			{
				label: __("To"),
				fieldname: "recipients",
				fieldtype: "MultiSelect",
				reqd: 1,
				options: email_options,
				default: defaultRecipients,
				description: "Select one or more recipients"
			},
			{
				fieldtype: "HTML",
				fieldname: "cc_bcc_links",
				options: `
						<div style="margin-top:-10px; font-size:12px;">
							<a href="#" class="add-cc">${__("Add CC")}</a> |
							<a href="#" class="add-bcc">${__("Add BCC")}</a>
						</div>
					`
			},
			{
				label: __("CC"),
				fieldname: "cc",
				fieldtype: "MultiSelect",
				options: email_options,
				default: ccDefaults,
				hidden: ccDefaults.length ? 0 : 1
			},
			{
				label: __("BCC"),
				fieldname: "bcc",
				fieldtype: "MultiSelect",
				options: email_options,
				hidden: 1
			},
			{
				label: __("Subject"),
				fieldname: "subject",
				fieldtype: "Data",
				default: ` ${issue_doc.subject || issue_doc.name}`,
				reqd: 1
			},
			{
				label: __("Message"),
				fieldname: "content",
				fieldtype: "Text Editor",
				reqd: 1,
				default: defaultMessageContent
			},
			{
				fieldtype: "Section Break",
				label: __("Attachments")
			},
			{
				fieldtype: "HTML",
				fieldname: "attachments_list",
				options: `<div id="email-attachments-list" class="text-muted small">${__("No attachments")}</div>`
			},
			{
				label: __("Add Attachments"),
				fieldname: "add_attachments_btn",
				fieldtype: "Button"
			},
			{
				label: __("Send me a copy"),
				fieldname: "send_me_a_copy",
				fieldtype: "Check",
				default: 1
			}
		],
		primary_action_label: __("Send"),
		primary_action: function (values) {
			const readMultiSelect = (fieldname) => {
				const value = email_dialog.get_value(fieldname);
				if (Array.isArray(value)) {
					return value
						.map((item) => (item && typeof item === "object")
							? (item.value || item.email || item.name || item.label || "")
							: item
						)
						.filter(Boolean);
				}
				if (typeof value === "string") {
					return value.split(",").map((item) => item.trim()).filter(Boolean);
				}
				return [];
			};

			const recipientsList = readMultiSelect("recipients");
			const ccList = readMultiSelect("cc");
			const bccList = readMultiSelect("bcc");

			if (!values.recipients || !values.subject || !values.content) {
				frappe.msgprint("Please fill in all required fields.");
				return;
			}

			const recipients = recipientsList.join(", ");
			const cc = ccList.join(", ");
			const bcc = bccList.join(", ");

			let attachments = Array.isArray(email_dialog.__attachments) ? email_dialog.__attachments : [];
			if (!attachments.length && values.attachments) {
				attachments = [{
					file_url: values.attachments.file_url || values.attachments,
					file_name: values.attachments.file_name || null
				}];
			}

			frappe.call({
				method: "renewal_module.custom_module.page.ticket_list.ticket_list.send_issue_email",
				args: {
					recipients: recipients,
					cc: cc,
					bcc: bcc,
					subject: values.subject,
					content: values.content,
					issue: issue,
					attachments: attachments,
					send_me_a_copy: values.send_me_a_copy || 0
				},
				freeze: true,
				freeze_message: "Sending email...",
				callback: function (r) {
					if (!r.exc) {
						frappe.show_alert({
							message: __("✅ Email sent successfully!"),
							indicator: "green"
						});
						email_dialog.hide();
						// Reload details to show the new email/communication event in activity timeline
						loadTicketDetail(issue);
					} else {
						frappe.msgprint("Failed to send email.");
					}
				}
			});
		}
	});

	// Track attachments added via the button
	email_dialog.__attachments = [];

	const getAttachmentsList = () => email_dialog.get_field("attachments_list")?.$wrapper.find("#email-attachments-list");

	function renderAttachmentList() {
		const $list = getAttachmentsList();
		if (!$list || !$list.length) return;
		const items = email_dialog.__attachments || [];
		if (!items.length) {
			$list.html(__("No attachments"));
			return;
		}
		const html = items.map((att, idx) => {
			const name = att.file_name || att.file_url || att.name || `File ${idx + 1}`;
			return `<div class="d-flex align-items-center gap-1 mb-1">
				<i class="fa fa-paperclip text-muted"></i>
				<span class="text-truncate" title="${frappe.utils.escape_html(name)}">${frappe.utils.escape_html(name)}</span>
				<a href="#" data-idx="${idx}" class="text-danger remove-att" title="${__("Remove")}">&times;</a>
			</div>`;
		}).join("");
		$list.html(html);
	}

	// Add attachments button
	const addBtn = email_dialog.get_field("add_attachments_btn");
	if (addBtn) {
		addBtn.$input.off("click.addatt").on("click.addatt", () => {
			new frappe.ui.FileUploader({
				allow_multiple: true,
				on_success(file) {
					email_dialog.__attachments.push({
						file_url: file.file_url,
						file_name: file.file_name || file.name || null
					});
					renderAttachmentList();
				}
			});
		});
	}

	// Remove attachment from list
	email_dialog.get_field("attachments_list").$wrapper.off("click.removeatt").on("click.removeatt", "a.remove-att", function (e) {
		e.preventDefault();
		const idx = Number($(this).data("idx"));
		if (Number.isInteger(idx) && email_dialog.__attachments[idx]) {
			email_dialog.__attachments.splice(idx, 1);
			renderAttachmentList();
		}
	});

	renderAttachmentList();

	// 🔹 Handle CC/BCC show/hide (ERPNext style)
	email_dialog.$wrapper.find(".add-cc").on("click", function (e) {
		e.preventDefault();
		const cc_field = email_dialog.get_field("cc");
		cc_field.df.hidden = 0; // make visible
		cc_field.refresh(); // re-render field
		$(this).hide();
	});

	email_dialog.$wrapper.find(".add-bcc").on("click", function (e) {
		e.preventDefault();
		const bcc_field = email_dialog.get_field("bcc");
		bcc_field.df.hidden = 0;
		bcc_field.refresh();
		$(this).hide();
	});

	email_dialog.show();
	if (ccDefaults.length) {
		const cc_field = email_dialog.get_field("cc");
		cc_field.df.options = email_options;
		cc_field.refresh();
		cc_field.set_value(ccDefaults.join(", "));
		cc_field.df.hidden = 0;
		cc_field.refresh();
		email_dialog.$wrapper.find(".add-cc").hide();
		setTimeout(() => {
			cc_field.df.options = email_options;
			cc_field.refresh();
			cc_field.set_value(ccDefaults.join(", "));
			cc_field.df.hidden = 0;
			cc_field.refresh();
		}, 50);
	}

	setTimeout(() => {
		const closeBtn = email_dialog.get_close_btn();
		if (!closeBtn || !closeBtn.length) {
			return;
		}
		closeBtn.off("click.email_dialog").on("click.email_dialog", function () {
			email_dialog.hide();
		});
	}, 50);
}

/* ─── TOAST ─── */
/**
 * Displays a brief notification toast at the bottom of the screen.
 *
 * @param {string} msg - Message text to show in the toast.
 */
function showToast(msg) {
	const t = document.getElementById('toast');
	document.getElementById('toast-msg').textContent = msg;
	t.classList.remove('hidden');
	clearTimeout(t._timer);
	t._timer = setTimeout(() => t.classList.add('hidden'), 3200);
}
window.showToast = showToast;

/* ─── INIT ─── */

/* ─── INITIALISATION ─── */

/**
 * Fetches the list of active system users from the Frappe User doctype
 * and caches them in the module-level `_system_users` variable.
 * Used to populate @mention suggestions in the compose area.
 */
function loadEnabledUsers() {
	if (_system_users && _system_users.length) return;
	frappe.call({
		method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_enabled_users",
		callback: (r) => {
			_system_users = (r.message || [])
				.map(u => ({
					email: u.email || u.name,
					name: u.full_name || u.name
				}))
				.filter(u => !!u.email);
		}
	});
}

/**
 * Main page initialisation routine called after the HTML template is
 * injected into the DOM.
 *
 * Sequence:
 *   1. Load available filter options from the server.
 *   2. Bind all filter and template event handlers.
 *   3. Apply filters from the URL (or localStorage).
 *   4. Set up the route handler so back/forward navigation works.
 *   5. Load system users for @mentions.
 */
async function initTicketListPage() {
	if (!document.getElementById("queue-tbody")) return;

	// Determine the current view from the route BEFORE doing any setup,
	// so we can skip list-only work when the user is on the Detail or New form.
	const _route = frappe.get_route() || [];
	const _isListView = _route.length <= 1;           // /ticket-list
	const _isNewView = _route[1] === "new";           // /ticket-list/new
	const _isDetailView = _route.length >= 2 && !_isNewView; // /ticket-list/<id>

	// Route immediately to show the correct page pane (dashboard, detail, or new) synchronously,
	// preventing the list/dashboard view from flashing or showing first.
	handleTicketListRoute({ skipFetch: true });

	// These are needed in all views
	ticketListPageLength = parseInt(localStorage.getItem(TICKET_LIST_PAGE_LENGTH_KEY) || `${DEFAULT_PAGE_LENGTH}`, 10) || DEFAULT_PAGE_LENGTH;
	ensureQueuePaginationControls();
	bindTicketListTemplateEvents();
	loadEnabledUsers();

	// Detail contact actions are only relevant for the detail view
	if (_isDetailView) {
		setupDetailContactActions();
	}

	// Filter loading, data fetching, and KPI counts are only needed for the list/dashboard view.
	// When the user is on the Detail or New form view, skip these expensive calls.
	if (_isListView) {
		try {
			await loadFilters();
			initializeFilterTooltips();
			bindFilterEvents();
			await applyUrlFilters();
		} catch (err) {
			console.error("Error initializing filters in initTicketListPage:", err);
			await loadIssueDashboardData();
		}
	}
}

let _kpi_fetch_in_progress = false;

/**
 * Fetches KPI summary counts (open tickets, overdue, resolved today, etc.)
 * from the server and stores them in `_tlKpiCounts`.
 * Called on page init so the dashboard metrics cards can be populated.
 */
async function loadKpiCounts() {
	if (_kpi_fetch_in_progress) return;
	_kpi_fetch_in_progress = true;
	// Fetch accurate server-side KPI counts (not limited by page size)
	try {
		const ticketTypeEl = document.getElementById("filterTicketType");
		const currentTicketType = (ticketTypeEl ? ticketTypeEl.value : activeTicketType) || "";
		const args = {};
		if (currentTicketType) {
			args.ticket_type = currentTicketType;
		}
		if (typeof active_status !== "undefined" && active_status && active_status.length) {
			args.status = JSON.stringify(active_status);
		}
		if (typeof active_priority !== "undefined" && active_priority) {
			args.priority = active_priority;
		}
		if (typeof active_working_agent !== "undefined" && active_working_agent && active_working_agent.length) {
			args.working_agent = JSON.stringify(active_working_agent);
		}

		const currentFilters = (typeof saved_filters !== "undefined" && saved_filters) || [];
		const filtersPayload = currentFilters.map(f => {
			if (Array.isArray(f)) {
				if (f.length === 4 || f.length === 5) {
					return [f[1], f[2], f[3]];
				} else if (f.length === 3) {
					return f;
				}
				return f;
			}
			return f;
		});
		if (filtersPayload && filtersPayload.length) {
			args.filters = JSON.stringify(filtersPayload);
		}

		const response = await frappe.call({
			method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_kpi_counts",
			args: args
		});
		const data = response && response.message ? response.message : null;
		if (data) {
			_tlKpiCounts = data;
			updateDashboardMetrics();
		}
	} catch (err) {
		console.warn("get_kpi_counts failed, falling back to QUEUE-based estimates:", err);
	} finally {
		_kpi_fetch_in_progress = false;
	}
}

/**
 * Central data-loading function for the ticket list.
 * Fetches issues from the server respecting all active filters, updates the
 * in-memory QUEUE, re-renders the list, and refreshes the KPI / metrics panel.
 *
 * @param {Object}  [options]
 * @param {boolean} [options.append=false]        - If true, appends results to QUEUE
 *                                                  (used by "Load More"). If false, replaces.
 * @param {Array}   [options.saved_filters=[]]     - Advanced FilterGroup filters.
 * @param {Object}  [options.override_filters={}]  - Quick filter overrides
 *                                                  ({status, priority, working_agent}).
 */
async function loadIssueDashboardData({ append = false, saved_filters: passed_saved_filters = null, override_filters = {}, force = false } = {}) {
	if (!ticketListPageLength) ticketListPageLength = DEFAULT_PAGE_LENGTH;
	if (_fetch_in_progress && !force) {
		console.warn("[loadIssueDashboardData] fetch already in progress — skipping");
		return;
	}
	_fetch_in_progress = true;
	try {
		const start = append ? QUEUE.length : 0;
		const pageLength = append ? LOAD_MORE_SIZE : ticketListPageLength;

		const statusEl = document.getElementById("filterstatus");
		const priorityEl = document.getElementById("filterPriority");
		const workingAgentEl = document.getElementById("filterworkingagent");
		const ticketTypeEl = document.getElementById("filterTicketType");

		const normalizeAgents = (val) => {
			if (!val) return [];
			if (Array.isArray(val)) return val.filter(Boolean);
			return String(val).split(',').map(v => v.trim()).filter(Boolean);
		};
		const normalizeStatus = (val) => {
			if (!val) return [];
			if (Array.isArray(val)) return val.filter(Boolean);
			return String(val).split(',').map(v => v.trim()).filter(Boolean);
		};

		active_status = override_filters.hasOwnProperty('status')
			? normalizeStatus(override_filters.status)
			: (statusEl ? getSelectValues(statusEl) : (active_status || []));
		active_priority = override_filters.hasOwnProperty('priority')
			? override_filters.priority
			: (priorityEl ? priorityEl.value : (active_priority || ""));
		active_working_agent = override_filters.hasOwnProperty('working_agent')
			? normalizeAgents(override_filters.working_agent)
			: (workingAgentEl ? getSelectValues(workingAgentEl) : (active_working_agent || []));
		activeTicketType = override_filters.hasOwnProperty('ticket_type')
			? override_filters.ticket_type
			: (ticketTypeEl ? ticketTypeEl.value : (activeTicketType || ""));

		const activeSavedFilters = (passed_saved_filters !== null && passed_saved_filters !== undefined) ? passed_saved_filters : saved_filters;
		const filtersPayload = (activeSavedFilters || []).map(f => {
			if (Array.isArray(f)) {
				if (f.length === 4 || f.length === 5) {
					return [f[1], f[2], f[3]];
				} else if (f.length === 3) {
					return f;
				}
				return f;
			}
			return f;
		});

		const payload = await fetchIssueList({
			start,
			pageLength,
			status: active_status,
			priority: active_priority,
			working_agent: active_working_agent,
			filters: filtersPayload,
			ticket_type: activeTicketType
		});

		const issues = Array.isArray(payload.data) ? payload.data : [];

		if (!append) {
			QUEUE = [];
			queueStatusCounts = payload.status_counts || {};
			queueTotalRecords = Number(payload.total || 0);
		}

		if (issues.length) {
			const mapped = issues.map(mapIssueToQueue).filter(Boolean);
			QUEUE = append ? [...QUEUE, ...mapped] : mapped;
		}

		if (append && !queueTotalRecords) {
			queueTotalRecords = QUEUE.length;
		}

		selectedTicketId = QUEUE[0] ? QUEUE[0].id : null;
		renderQueue();
		updateDashboardMetrics();
		if (!append) {
			loadKpiCounts();
		}
	} catch (e) {
		console.error("loadIssueDashboardData error:", e);
	} finally {
		_fetch_in_progress = false;
	}
}

/**
 * Makes the actual server API call to retrieve a page of Issue records.
 *
 * @param {Object}        [options]
 * @param {number}        [options.start=0]                     - Pagination offset.
 * @param {number}        [options.pageLength=DEFAULT_PAGE_LENGTH] - Page size.
 * @param {string|string[]|null} [options.status=null]          - Status filter value(s).
 * @param {string|null}   [options.priority=null]               - Priority filter value.
 * @param {string|string[]|null} [options.working_agent=null]   - Agent filter value(s).
 * @param {Array|null}    [options.filters=null]                - Advanced filter tuples.
 * @returns {Promise<{issues: Object[], total_count: number, status_counts: Object}>}
 */
async function fetchIssueList({ start = 0, pageLength = DEFAULT_PAGE_LENGTH, status = null, priority = null, working_agent = null, filters = null, ticket_type = null } = {}) {
	try {
		const args = {
			start,
			page_length: pageLength,
		};
		if (status && status.length) args.status = JSON.stringify(status);
		if (priority) args.priority = priority;
		if (working_agent && working_agent.length) args.working_agent = JSON.stringify(working_agent);
		if (filters && filters.length) args.filters = JSON.stringify(filters);
		if (ticket_type) args.ticket_type = ticket_type;

		const response = await frappe.call({
			method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_dashboard_tickets",
			args,
		});
		const payload = response && response.message ? response.message : {};
		return {
			data: Array.isArray(payload.data) ? payload.data : [],
			total: Number(payload.total || 0),
			status_counts: payload.status_counts || {},
		};
	} catch (error) {
		console.error("Failed to fetch Issue list from ticket_list.get_dashboard_tickets", error);
		try {
			const fallbackResponse = await frappe.call({
				method: "frappe.client.get_list",
				args: {
					doctype: "Issue",
					fields: [
						"name",
						"subject",
						"status",
						"priority",
						"owner",
						"creation",
						"modified",
						"customer",
						"raised_by",
						"working_agent",
						"sla_resolution_by",
						"agreement_status",
						"_assign",
					],
					order_by: "modified desc",
					limit_page_length: 200,
				},
			});
			const data = Array.isArray(fallbackResponse.message) ? fallbackResponse.message : [];
			return { data, total: data.length, status_counts: {} };
		} catch (fallbackError) {
			console.error("Failed to fetch Issue list", fallbackError);
			return { data: [], total: 0, status_counts: {} };
		}
	}
}

/* ─── PAGINATION ─── */

/**
 * Injects the pagination controls HTML (page-length selector + Load More
 * button) into the DOM if they are not already present.
 */
function ensureQueuePaginationControls() {
	const queueWrap = document.querySelector(".queue-table-wrap");
	if (!queueWrap || document.getElementById("ticket-list-pagination-controls")) return;

	const controls = document.createElement("div");
	controls.id = "ticket-list-pagination-controls";
	controls.className = "ticket-list-pagination-controls";
	controls.innerHTML = `
		<div class="ticket-list-pager-row">
			<div class="ticket-list-pager-left">
				<div class="btn-group" role="group" aria-label="Page Length">
					<button type="button" class="btn btn-sm btn-default btn-paging" data-value="20">20</button>
					<button type="button" class="btn btn-sm btn-default btn-paging" data-value="100">100</button>
					<button type="button" class="btn btn-sm btn-default btn-paging" data-value="500">500</button>
					<button type="button" class="btn btn-sm btn-default btn-paging" data-value="2500">2500</button>
				</div>
			</div>
			<div class="ticket-list-pager-center">
				<span id="ticket-list-pagination-info" class="text-muted ticket-list-pagination-info">0 of 0</span>
			</div>
			<div class="ticket-list-pager-right">
				<button type="button" class="btn btn-sm btn-default btn-more" id="ticket-list-load-more">Load More</button>
			</div>
		</div>
	`;

	queueWrap.insertAdjacentElement("afterend", controls);
	bindQueuePaginationEvents();
	updatePageLengthButtonState();
	updateQueuePaginationUI(0);
}

/**
 * Attaches click handlers to the page-length selector buttons and the
 * "Load More" button so they trigger the correct data reload.
 */
function bindQueuePaginationEvents() {
	const container = document.getElementById("ticket-list-pagination-controls");
	if (!container) return;

	container.querySelectorAll(".btn-paging").forEach((btn) => {
		btn.addEventListener("click", async () => {
			const value = parseInt(btn.dataset.value || `${DEFAULT_PAGE_LENGTH}`, 10) || DEFAULT_PAGE_LENGTH;
			ticketListPageLength = value;
			localStorage.setItem(TICKET_LIST_PAGE_LENGTH_KEY, String(value));
			updatePageLengthButtonState();
			await loadIssueDashboardData({ append: false });
		});
	});

	const loadMoreBtn = document.getElementById("ticket-list-load-more");
	if (loadMoreBtn) {
		loadMoreBtn.addEventListener("click", async () => {
			if (isLoadingMore || !canLoadMore()) return;
			isLoadingMore = true;
			loadMoreBtn.disabled = true;
			try {
				await loadIssueDashboardData({ append: true });
			} finally {
				isLoadingMore = false;
				loadMoreBtn.disabled = false;
				updateQueuePaginationUI(getCurrentFilteredData().length);
			}
		});
	}
}

function updatePageLengthButtonState() {
	document.querySelectorAll("#ticket-list-pagination-controls .btn-paging").forEach((btn) => {
		const isActive = String(ticketListPageLength) === String(btn.dataset.value || "");
		btn.classList.toggle("active-pagination", isActive);
		btn.classList.toggle("btn-info", isActive);
		if (isActive) {
			btn.style.backgroundColor = "#0ea5e9";
			btn.style.borderColor = "#0284c7";
			btn.style.color = "#ffffff";
			btn.style.fontWeight = "700";
		} else {
			btn.style.backgroundColor = "";
			btn.style.borderColor = "";
			btn.style.color = "";
			btn.style.fontWeight = "";
		}
	});
}

function getCurrentFilteredData() {
	if (currentFilter === 'mine') return QUEUE.filter(t => t.mine);
	if (currentFilter === 'open') return QUEUE.filter(t => t.status === 'Open');
	if (currentFilter === 'inprog') return QUEUE.filter(t => t.status === 'In Progress');
	if (currentFilter === 'oem_escalated') return QUEUE.filter(t => t.status === 'OEM Escalated');
	if (currentFilter === 'resolved') return QUEUE.filter(t => t.status === 'Resolved');
	return QUEUE;
}

function canLoadMore() {
	if (!queueTotalRecords) return false;
	return QUEUE.length < queueTotalRecords;
}

function updateQueuePaginationUI(filteredCount) {
	const info = document.getElementById("ticket-list-pagination-info");
	if (info) {
		info.textContent = `${filteredCount} of ${queueTotalRecords || QUEUE.length}`;
	}
	const loadMoreBtn = document.getElementById("ticket-list-load-more");
	if (loadMoreBtn) {
		loadMoreBtn.style.display = canLoadMore() ? "inline-block" : "none";
		loadMoreBtn.disabled = isLoadingMore;
	}
}

/* ─── TICKET DETAIL ─── */

/**
 * Fetches the full detail for a single Issue from the server and renders
 * all detail panel sections (assignments, SLA, contacts, timeline, etc.).
 *
 * @param {string} issueId - Issue name (e.g. "ISS-0001").
 */
async function loadTicketDetail(issueId) {
	setDetailLoadingState(issueId);
	try {
		const response = await frappe.call({
			method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_ticket_detail",
			args: { issue_name: issueId },
		});
		const detail = response && response.message ? response.message : null;
		if (!detail) return;
		renderDetailData(detail);
		bindcallcardsEvents(detail.name);
		bindAppointmentCardsEvents(detail.name);
		bindTaskCardsEvents(detail.name);
		bindIssuesActivitiesEvents(detail.name);
		bindTagEvents(detail.name);
		bindComposeAreaEvents();
		bind_work_timer_controls(detail);
		bind_overtime_approval_controls(detail);
	} catch (error) {
		console.error("Failed to load ticket detail", error);
		const descNode = document.getElementById("d-description");
		if (descNode) {
			descNode.innerHTML = '<p>Unable to load ticket details.</p>';
		}
	}
}

/**
 * Shows a skeleton/loading state in the detail panel while the full
 * ticket data is being fetched from the server.
 *
 * @param {string} issueId - Issue name, displayed in the loading header.
 */
function setDetailLoadingState(issueId) {
	reset_work_timer_ui();
	setText("breadcrumb-id", issueId || "-");
	setText("d-id", issueId || "-");
	setText("d-title", "Loading...");
	setText("d-opened-at", "Loading...");
	setText("d-customer-meta", "Loading...");
	setText("d-location-meta", "-");
	setText("d-activity-count", "Loading...");
	setText("d-raised-by", "Loading...");
	setText("d-assigned-to", "Loading...");
	setText("d-raised-via-channel", "Loading...");

	const waAvatar = document.getElementById("d-working-agent-avatar");
	const rbAvatar = document.getElementById("d-raised-by-avatar");
	const spAvatar = document.getElementById("d-salesperson-avatar");

	if (waAvatar) {
		waAvatar.innerHTML = "";
		waAvatar.className = "mini-av unassigned-av";
		waAvatar.style.background = "";
	}
	if (rbAvatar) {
		rbAvatar.innerHTML = "";
		rbAvatar.className = "mini-av unassigned-av";
		rbAvatar.style.background = "";
	}
	if (spAvatar) {
		spAvatar.innerHTML = "";
		spAvatar.className = "mini-av unassigned-av";
		spAvatar.style.background = "";
	}

	const descNode = document.getElementById("d-description");
	if (descNode) {
		descNode.innerHTML = "<p>Loading description...</p>";
	}

	const timelineNode = document.getElementById("d-activity-timeline");
	if (timelineNode) {
		timelineNode.innerHTML = "<p class=\"text-muted\">Loading timeline...</p>";
	}
	// Clear cached activity
	_currentActivityAll = [];

	const contactNode = document.getElementById("d-contact-list");
	if (contactNode) {
		contactNode.innerHTML = "<span class=\"text-muted\">Loading contacts...</span>";
	}

	const attachmentsNode = document.getElementById("issue-attachments-list");
	if (attachmentsNode) {
		attachmentsNode.innerHTML = "<span class=\"text-muted\">Loading attachments...</span>";
	}

	// Reset inline email fields and attachments
	window._inline_email_attachments = [];
	const inlineAttsNode = document.getElementById("email-compose-attachments-list");
	if (inlineAttsNode) {
		inlineAttsNode.textContent = "No attachments";
	}

	// Reset CC/BCC expander groups
	const addCcLink = document.getElementById('email-compose-add-cc');
	if (addCcLink) addCcLink.style.display = 'inline-block';
	const ccContainer = document.getElementById('email-compose-cc-container');
	if (ccContainer) ccContainer.style.display = 'none';

	const addBccLink = document.getElementById('email-compose-add-bcc');
	if (addBccLink) addBccLink.style.display = 'inline-block';
	const bccContainer = document.getElementById('email-compose-bcc-container');
	if (bccContainer) bccContainer.style.display = 'none';

	// Reset global control fields references and recreate them on next view to prevent buggy cache/stale CC values
	inline_email_to_field = null;
	inline_email_cc_field = null;
	inline_email_bcc_field = null;
	inline_email_subject_field = null;
	inline_email_message_field = null;

	const toContainer = document.getElementById("email-compose-to-container");
	const subjectContainer = document.getElementById("email-compose-subject-container");
	const messageContainer = document.getElementById("email-compose-message-container");

	if (toContainer) toContainer.innerHTML = "";
	if (ccContainer) ccContainer.innerHTML = "";
	if (bccContainer) bccContainer.innerHTML = "";
	if (subjectContainer) subjectContainer.innerHTML = "";
	if (messageContainer) messageContainer.innerHTML = "";

	// Reset active compose tab to Reply
	const replyTab = document.querySelector('.compose-tab[data-compose-mode="reply"]');
	if (replyTab) {
		switchTab(replyTab, 'reply');
	}

	const oemTab = document.getElementById("compose-tab-oem-update");
	if (oemTab) {
		oemTab.style.display = "none";
	}
}

/**
 * Binds click handlers for the contact action buttons (Add Contact,
 * Delete Contact, Toggle TPOC) in the ticket detail contacts tab.
 * Guards against double-binding with the `detailContactActionsBound` flag.
 */
function setupDetailContactActions() {
	if (detailContactActionsBound) return;
	detailContactActionsBound = true;

	document.addEventListener("click", async function (event) {
		const addBtn = event.target.closest("#d-add-contact-btn");
		if (addBtn) {
			event.preventDefault();
			openDetailContactDialog();
			return;
		}

		const deleteBtn = event.target.closest(".d-contact-delete");
		if (deleteBtn) {
			event.preventDefault();
			event.stopPropagation();
			const rowname = deleteBtn.dataset.rowname;
			if (rowname) {
				deleteDetailContact(rowname);
			}
		}
	});
}

/**
 * Opens a Frappe dialog that allows the agent to search for and add a
 * contact to the current ticket. Searches across Contact and User doctypes
 * and populates the matching results in a pick-list.
 */
async function openDetailContactDialog() {
	const issueName = frappe.get_route()[1];
	if (!issueName) {
		frappe.msgprint("No issue found.");
		return;
	}

	let issueDoc = null;
	let issueCustomer = "";
	let linkedContacts = [];

	try {
		issueDoc = await frappe.db.get_doc("Issue", issueName);
		issueCustomer = issueDoc.customer || "";

		// Fetch linked contacts for the customer
		if (issueCustomer) {
			const res = await frappe.call({
				method: "frappe.client.get_list",
				args: {
					doctype: "Contact",
					fields: ["name", "email_id", "mobile_no", "phone", "designation", "first_name", "last_name"],
					filters: { company_name: issueCustomer },
					limit_page_length: 500
				}
			});
			linkedContacts = (res.message || []).map(c => ({
				contact_id: c.name,
				name: c.first_name ? `${c.first_name} ${c.last_name || ""}`.trim() : c.name,
				email: c.email_id || "",
				phone: c.mobile_no || c.phone || "",
				role: c.designation || ""
			}));

			// Filter out contacts already linked to this issue
			const currentLinked = Array.isArray(issueDoc.issue_contact_list) ? issueDoc.issue_contact_list : [];
			linkedContacts = linkedContacts.filter(c => {
				const isAlreadyAdded = currentLinked.some(row =>
					(c.email && row.email_id === c.email) ||
					(c.phone && row.mobile_no === c.phone) ||
					(row.user_name === c.name)
				);
				return !isAlreadyAdded;
			});
		}
	} catch (err) {
		console.warn("Failed to load issue/customer data", err);
	}

	// Remove existing overlay if any
	const existing = document.getElementById("tlConPickerOverlay");
	if (existing) existing.remove();

	const overlayHtml = `
		<div id="tlConPickerOverlay" style="position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:9000;display:flex;align-items:center;justify-content:center;padding:20px;">
			<div class="tl-con-picker">
				<!-- Header -->
				<div class="tl-con-picker-header" style="padding:18px 22px 14px;border-bottom:1px solid rgba(0,0,0,0.08);display:flex;align-items:center;justify-content:space-between;">
					<div>
						<div class="tl-con-picker-title" style="font-family:'DM Sans',sans-serif;font-size:15px;font-weight:700;color:#111827;display:flex;align-items:center;gap:8px;"><i class="fa fa-user-plus" style="color:#3b7ef8;"></i> Add Contact Person</div>
						<div class="tl-con-picker-subtitle" style="font-size:11px;color:#9ca3af;margin-top:3px;">Select a contact or add manually</div>
					</div>
					<button id="tlConPickerClose" class="tl-con-picker-close" style="width:30px;height:30px;border-radius:50%;border:1px solid rgba(0,0,0,0.1);background:transparent;color:#9ca3af;cursor:pointer;font-size:15px;display:flex;align-items:center;justify-content:center;"><i class="fa fa-times"></i></button>
				</div>
				<!-- Tabs -->
				<div class="tl-con-tabs" style="display:flex;gap:4px;padding:10px 22px;border-bottom:1px solid rgba(0,0,0,0.08);background:#f8fafc;">
					<button class="tl-con-tab active" data-tab="existing" style="padding:6px 14px;border-radius:6px;border:1px solid rgba(59,126,248,0.3);background:#fff;font-family:'DM Sans',sans-serif;font-size:12px;font-weight:600;cursor:pointer;color:#3b7ef8;">Existing Contacts</button>
					<button class="tl-con-tab" data-tab="manual" style="padding:6px 14px;border-radius:6px;border:1px solid transparent;background:transparent;font-family:'DM Sans',sans-serif;font-size:12px;font-weight:500;cursor:pointer;color:#6b7280;">Add Manually</button>
				</div>
				<!-- Body -->
				<div class="tl-con-picker-body" style="flex:1;overflow-y:auto;padding:16px 22px;" id="tlConPickerBody">
					${linkedContacts.length
			? linkedContacts.map((c, ci) => `
							<div class="tl-con-pick-item" style="display:flex;align-items:center;gap:12px;padding:12px 14px;border:1.5px solid rgba(0,0,0,0.08);border-radius:10px;transition:0.15s;margin-bottom:8px;">
								<div class="tl-con-pick-avatar" style="width:36px;height:36px;border-radius:50%;background:${getAvatarGradient(c.name)};display:flex;align-items:center;justify-content:center;font-family:'DM Sans',sans-serif;font-size:13px;font-weight:700;color:#fff;flex-shrink:0;">${(c.name || "?")[0].toUpperCase()}</div>
								<div style="flex:1;min-width:0;text-align:left;">
									<div class="tl-con-pick-name" style="font-size:13px;font-weight:600;color:#111827;">${escapeHtml(c.name)}</div>
									${c.role ? `<div class="tl-con-pick-role" style="font-size:11px;color:#6b7280;">${escapeHtml(c.role)}</div>` : ""}
									${c.email ? `<div class="tl-con-pick-email" style="font-size:11px;color:#3b7ef8;margin-top:2px;">${escapeHtml(c.email)}</div>` : ""}
									${c.phone ? `<div class="tl-con-pick-phone" style="font-size:11px;color:#374151;">${escapeHtml(c.phone)}</div>` : ""}
								</div>
								<div style="display:flex;align-items:center;gap:12px;flex-shrink:0;">
									<div style="display:flex;align-items:center;gap:4px;">
										<input type="checkbox" class="tl-existing-tpoc-chk" id="tl-existing-tpoc-${ci}" style="width:14px;height:14px;cursor:pointer;accent-color:#3b7ef8;">
										<label for="tl-existing-tpoc-${ci}" style="font-size:11px;font-weight:600;color:#4b5563;margin-bottom:0;cursor:pointer;user-select:none;">TPOC</label>
									</div>
									<button class="tl-con-pick-add-btn" data-ci="${ci}" style="width:28px;height:28px;border-radius:6px;border:none;background:#3b7ef8;color:#fff;font-size:16px;font-weight:600;cursor:pointer;display:flex;align-items:center;justify-content:center;">+</button>
								</div>
							</div>`).join("")
			: '<div class="tl-con-empty" style="text-align:center;padding:24px;color:#9ca3af;font-size:12px;"><i class="fa fa-search" style="font-size:24px;display:block;margin-bottom:8px;"></i>No linked contacts found for this customer.<br>Use <strong>Add Manually</strong> tab.</div>'
		}
				</div>
				<!-- Manual form (hidden) -->
				<div id="tlConManualForm" style="display:none;padding:16px 22px;flex:1;overflow-y:auto;">
					${window.getContactWizardHTML()}
				</div>
			</div>
		</div>`;

	document.body.insertAdjacentHTML("beforeend", overlayHtml);
	const overlay = document.getElementById("tlConPickerOverlay");

	document.getElementById("tlConPickerClose").addEventListener("click", () => overlay.remove());

	window.setupContactWizardInElement(
		overlay.querySelector("#tlConManualForm"),
		(createdContact) => {
			addContactToIssue(issueName, createdContact.name, createdContact.email_id, createdContact.mobile_no, createdContact.designation, createdContact.tpoc);
			overlay.remove();
		},
		() => overlay.remove(),
		{ linkDoctype: "Customer", linkName: issueCustomer }
	);

	// Tab switching
	overlay.querySelectorAll(".tl-con-tab").forEach(tab => {
		tab.addEventListener("click", function () {
			overlay.querySelectorAll(".tl-con-tab").forEach(t => {
				t.style.background = "transparent";
				t.style.color = "#6b7280";
				t.style.borderColor = "transparent";
				t.style.fontWeight = "500";
			});
			this.style.background = "#fff";
			this.style.color = "#3b7ef8";
			this.style.borderColor = "rgba(59,126,248,0.3)";
			this.style.fontWeight = "600";

			const tabName = this.getAttribute("data-tab");
			if (tabName === "existing") {
				overlay.querySelector("#tlConPickerBody").style.display = "block";
				overlay.querySelector("#tlConManualForm").style.display = "none";
			} else {
				overlay.querySelector("#tlConPickerBody").style.display = "none";
				overlay.querySelector("#tlConManualForm").style.display = "block";
			}
		});
	});

	// Pick existing contact
	overlay.querySelectorAll(".tl-con-pick-add-btn").forEach(btn => {
		btn.addEventListener("click", async function (e) {
			e.preventDefault();
			e.stopPropagation();
			const ci = parseInt(this.getAttribute("data-ci"));
			const contact = linkedContacts[ci];
			if (!contact) return;

			const tpocChk = overlay.querySelector(`#tl-existing-tpoc-${ci}`);
			const isTpoc = tpocChk && tpocChk.checked ? 1 : 0;

			await addContactToIssue(issueName, contact.contact_id, contact.email, contact.phone, contact.role, isTpoc);
			overlay.remove();
		});
	});

	// Close handlers
	const closeBtn = overlay.querySelector("#tlConPickerClose");
	if (closeBtn) closeBtn.addEventListener("click", () => overlay.remove());
	overlay.addEventListener("click", (e) => {
		if (e.target === overlay) overlay.remove();
	});
}

/**
 * Saves a new contact row to the Issue's "contacts" child table via the server.
 *
 * @param {string} issueName    - The Issue name.
 * @param {string} userName     - User / contact name.
 * @param {string} email        - Contact email address.
 * @param {string} phone        - Contact phone number.
 * @param {string} designation  - Contact job title / designation.
 * @param {0|1}   [tpoc=0]     - Whether this contact is the primary point of contact.
 */
async function addContactToIssue(issueName, userName, email, phone, designation, tpoc = 0) {
	try {
		frappe.call({
			method: "frappe.client.insert",
			args: {
				doc: {
					doctype: "Issue Contact List",
					parent: issueName,
					parentfield: "issue_contact_list",
					parenttype: "Issue",
					user_name: userName,
					email_id: email,
					mobile_no: phone,
					designation: designation,
					tpoc: tpoc
				}
			},
			freeze: true,
			freeze_message: __("Adding contact to ticket..."),
			callback: function (r) {
				if (!r.exc) {
					frappe.show_alert({
						message: __("✅ Contact added successfully."),
						indicator: "green"
					});
					loadTicketDetail(issueName);
				}
			}
		});
	} catch (err) {
		frappe.msgprint("Error adding contact: " + err.message);
	}
}

/**
 * Removes a contact row from the Issue's contacts child table.
 *
 * @param {string} rowname - The child-table row name to delete.
 */
function deleteDetailContact(rowname) {
	const issueName = frappe.get_route()[1];
	if (!issueName) {
		frappe.msgprint("No issue found.");
		return;
	}

	frappe.confirm(
		__("Are you sure you want to remove this contact?"),
		() => {
			frappe.call({
				method: "frappe.client.delete",
				args: { doctype: "Issue Contact List", name: rowname },
				callback: function (r) {
					if (!r.exc) {
						frappe.show_alert({
							message: __("🗑️ Contact removed successfully."),
							indicator: "green"
						});
						loadTicketDetail(issueName);
					}
				}
			});
		}
	);
}

/* ─── AVATAR & DISPLAY UTILITIES ─── */

/**
 * Derives a consistent CSS gradient string from a name string by hashing
 * its characters. Used as the background for initial-based user avatars.
 *
 * @param {string} name - User's full name or username.
 * @returns {string} CSS linear-gradient value.
 */
function getAvatarGradient(name) {
	const colors = [
		["#2f4de0", "#6d88f8"],
		["#10b981", "#34d399"],
		["#f59e0b", "#fbbf24"],
		["#ef4444", "#f87171"],
		["#8b5cf6", "#a78bfa"],
		["#ec4899", "#f472b6"],
		["#06b6d4", "#22d3ee"],
		["#f97316", "#fb923c"]
	];
	const cleanName = String(name || "").trim();
	let hash = 0;
	for (let i = 0; i < cleanName.length; i++) {
		hash += cleanName.charCodeAt(i);
	}
	const pair = colors[hash % colors.length];
	return `linear-gradient(135deg, ${pair[0]}, ${pair[1]})`;
}

function renderDynamicAvatar(avatarEl, userDetails, fallbackName) {
	if (!avatarEl) return;

	const hasUser = userDetails && (userDetails.full_name || userDetails.user_image);
	const name = hasUser ? userDetails.full_name : fallbackName;
	const image = hasUser ? userDetails.user_image : null;

	const cleanName = String(name || "").trim();

	if (!cleanName || cleanName === "-" || cleanName.toLowerCase() === "unassigned") {
		avatarEl.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:12px;height:12px;color:var(--muted);"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
		avatarEl.className = "mini-av unassigned-av";
		avatarEl.style.background = "";
		return;
	}

	avatarEl.className = "mini-av";
	if (image) {
		avatarEl.innerHTML = `<img src="${frappe.utils.get_file_link(image)}" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover; display: block;" alt="avatar" />`;
		avatarEl.style.background = "none";
	} else {
		avatarEl.innerHTML = "";
		avatarEl.textContent = getInitials(cleanName);
		avatarEl.style.background = getAvatarGradient(cleanName);
	}
}

/**
 * Master render function for the ticket detail panel.
 * Populates all static fields (subject, customer, status, priority, etc.)
 * and then delegates to specialist renderers for assignments, SLA,
 * contacts, attachments, notes, timeline, and the compose area.
 *
 * @param {Object} detail - The full Issue document returned by the server.
 */
function renderDetailData(detail) {
	_current_ticket_details = detail;
	_current_ticket_contacts = detail.issue_contact_list || [];
	_current_customer_contacts = detail.customer_contact_list || [];
	const mappedStatus = normalizeIssueStatus(detail.status);
	const mappedPriority = normalizeIssuePriority(detail.priority);
	const isInternalTicket = (detail.ticket_type === "Internal");
	const category = isInternalTicket ? (detail.category || "") : (detail.category || detail.custom_query_type || detail.issue_type || "");
	const safeCategory = category || "";

	if (detail.name) {
		setPageTitle(detail.name);
	}

	setText("breadcrumb-id", detail.name || "-");
	setText("d-id", detail.name || "-");
	setText("d-title", detail.subject || detail.name || "-");
	setText("d-opened-at", formatReadableDate(detail.creation));
	const custMetaNode = document.getElementById("d-customer-meta");
	const custLabelNode = document.getElementById("d-customer-label");
	const locMetaWrapper = document.getElementById("d-location-meta-wrapper");

	if (detail.ticket_type === "Internal") {
		if (custLabelNode) custLabelNode.textContent = "Employee: ";
		if (custMetaNode) {
			const reqName = detail.person_name || "Internal Employee";
			const empIdStr = detail.employee_id ? ` (${escapeHtml(detail.employee_id)})` : '';
			custMetaNode.innerHTML = `<span style="color: var(--accent, #3b82f6); font-weight: 600;">${escapeHtml(reqName)}${empIdStr}</span>`;
		}
		if (locMetaWrapper) locMetaWrapper.style.display = "none";
	} else {
		if (custLabelNode) custLabelNode.textContent = "Customer: ";
		if (custMetaNode) {
			if (detail.customer) {
				custMetaNode.innerHTML = `<a href="/app/customers/${encodeURIComponent(detail.customer)}" style="color: var(--brand, #0d6efd); text-decoration: none; font-weight: 500;">${escapeHtml(detail.customer)}</a>`;
			} else {
				custMetaNode.textContent = "-";
			}
		}
		if (locMetaWrapper) locMetaWrapper.style.display = "";
	}
	setText("d-location-meta", detail.location || detail.custom_location || detail.customer_territory || "-");

	const workingAgent = detail.working_agent || "";
	const raisedBy = detail.raised_by || detail.owner || "";
	const salesPerson = detail.sales_person || "";

	const workingAgentName = (detail.working_agent_details && detail.working_agent_details.full_name) || workingAgent;
	const raisedByName = (detail.raised_by_details && detail.raised_by_details.full_name) || raisedBy;
	const salesPersonName = (detail.sales_person_details && detail.sales_person_details.full_name) || salesPerson;

	const waMeta = document.getElementById("d-working-agent-meta");
	if (waMeta) {
		if (workingAgentName && workingAgentName !== "-") {
			waMeta.textContent = workingAgentName;
			waMeta.style.color = "";
			waMeta.style.cursor = "default";
		} else {
			waMeta.textContent = "Unassigned (Click to Assign)";
			waMeta.style.color = "var(--brand, #2b6cb0)";
			waMeta.style.cursor = "pointer";
		}
	}
	setText("d-raised-by-meta", raisedByName || "-");
	setText("d-salesperson-meta", salesPersonName || "-");

	// ── Origin & Assignment Card ──
	const displayRaisedBy = (detail.raised_by_details && detail.raised_by_details.full_name)
		|| (detail.person_name ? `${detail.person_name}${detail.employee_id ? ' (' + detail.employee_id + ')' : ''}` : "")
		|| detail.raised_by
		|| detail.owner
		|| "-";
	setText("d-raised-by", displayRaisedBy);

	const displayAssignedTo = workingAgentName
		|| (detail.assignees && detail.assignees.length ? detail.assignees.join(", ") : "")
		|| "Unassigned";
	setText("d-assigned-to", displayAssignedTo);

	const presentAgentRow = document.getElementById("d-present-agent-row");
	if (presentAgentRow) {
		presentAgentRow.style.cursor = "pointer";
		presentAgentRow.title = "Click to set or change working agent";
		$(presentAgentRow).off("click.assignAgent").on("click.assignAgent", () => {
			const btn = document.getElementById("d-reassign-ticket-btn");
			if (btn) btn.click();
		});
	}

	let displayChannel = detail.raised_via_channel
		|| "";
	setText("d-raised-via-channel", displayChannel);

	const spWrapper = document.getElementById("d-salesperson-wrapper");
	if (spWrapper) {
		if (detail.ticket_type === "Internal" || !salesPersonName || salesPersonName === "-") {
			spWrapper.style.display = "none";
		} else {
			spWrapper.style.display = "";
		}
	}

	// Helper: pick role_profile first, fall back to designation, then blank
	function resolveRoleLabel(detailsObj, roleOverride) {
		if (roleOverride) return roleOverride;
		if (!detailsObj) return "";
		return detailsObj.role_profile || detailsObj.designation || "";
	}

	// ── Assigned To extra (role + logged time) ────────────────────────────────
	const waExtra = document.getElementById("d-working-agent-extra");
	if (waExtra) {
		const waParts = [];
		const waRole = resolveRoleLabel(detail.working_agent_details);
		if (waRole) waParts.push(waRole);
		if (detail.working_agent_time_formatted && detail.working_agent_time_formatted !== "0s") {
			waParts.push("\u23f1 " + detail.working_agent_time_formatted);
		}
		waExtra.textContent = waParts.join(" \xb7 ");
	}

	// ── Raised By extra (role / designation) ─────────────────────────────────
	const rbExtra = document.getElementById("d-raised-by-extra");
	if (rbExtra) {
		rbExtra.textContent = resolveRoleLabel(detail.raised_by_details);
	}

	// ── Sales Person extra (role / designation) ───────────────────────────────
	const spExtra = document.getElementById("d-salesperson-extra");
	if (spExtra) {
		spExtra.textContent = resolveRoleLabel(detail.sales_person_details);
	}

	const waAvatar = document.getElementById("d-working-agent-avatar");
	const rbAvatar = document.getElementById("d-raised-by-avatar");
	const spAvatar = document.getElementById("d-salesperson-avatar");

	renderDynamicAvatar(waAvatar, detail.working_agent_details, workingAgent);
	renderDynamicAvatar(rbAvatar, detail.raised_by_details, raisedBy);
	renderDynamicAvatar(spAvatar, detail.sales_person_details, salesPerson);


	// ── Full Agent History ─────────────────────────────────────────────────────
	// Shows every working-agent change for this ticket, newest first,
	// in a collapsible list under the "Assigned To" row.
	const agentHistory = Array.isArray(detail.agent_history) ? detail.agent_history : [];
	const historySection = document.getElementById("d-agent-history-section");
	const historyList = document.getElementById("d-agent-history-list");
	const historyToggle = document.getElementById("d-agent-history-toggle");
	const historyChevron = document.getElementById("d-agent-history-chevron");

	if (historySection && historyList) {
		if (agentHistory.length === 0) {
			historySection.style.display = "none";
		} else {
			historySection.style.display = "";

			// Build history rows HTML
			historyList.innerHTML = agentHistory.map((entry, idx) => {
				const fromName = escapeHtml(entry.from_agent_name || entry.from_agent || "Unknown");
				const toName = escapeHtml(entry.to_agent_name || entry.to_agent || "Unknown");
				const byName = escapeHtml(entry.changed_by_name || entry.changed_by || "");
				const ts = entry.timestamp ? formatReadableDate(entry.timestamp) : "";

				// Role / designation labels
				const fromRole = escapeHtml(entry.from_agent_role || "");
				const toRole = escapeHtml(entry.to_agent_role || "");

				// Build initials avatars
				const fromInit = getInitials(entry.from_agent_name || entry.from_agent || "?");
				const toInit = getInitials(entry.to_agent_name || entry.to_agent || "?");
				const fromGrad = getAvatarGradient(entry.from_agent || "from");
				const toGrad = getAvatarGradient(entry.to_agent || "to");

				const fromImgHtml = entry.from_agent_image
					? `<img src="${frappe.utils.get_file_link(entry.from_agent_image)}"
					        style="width:100%;height:100%;border-radius:50%;object-fit:cover;" alt="" />`
					: fromInit;
				const toImgHtml = entry.to_agent_image
					? `<img src="${frappe.utils.get_file_link(entry.to_agent_image)}"
					        style="width:100%;height:100%;border-radius:50%;object-fit:cover;" alt="" />`
					: toInit;

				return `
					<div class="history-timeline-item">
					  <div class="history-timeline-axis">
					    <div class="history-timeline-avatar" style="background:${toGrad};">
					      ${toImgHtml}
					    </div>
					    <div class="history-timeline-line"></div>
					  </div>
					  <div class="history-timeline-content">
					    <div class="history-timeline-header">
					      <span class="history-timeline-title">${toName}</span>
					      ${toRole ? `<span class="history-timeline-badge">${toRole}</span>` : ""}
					    </div>
					    <div class="history-timeline-body">
					      <div class="history-timeline-meta">
					        Assigned from <span class="history-timeline-meta-highlight">${fromName}</span>
					        ${fromRole ? `(${fromRole})` : ""}
					      </div>
					      <div class="history-timeline-footer">
					        ${byName ? `<span>by ${byName}</span><span class="history-timeline-dot-separator">•</span>` : ""}
					        <span>${ts}</span>
					      </div>
					    </div>
					  </div>
					</div>`;
			}).join("");


			// Wire up toggle (once)
			if (historyToggle && !historyToggle.dataset.historyToggleBound) {
				historyToggle.dataset.historyToggleBound = "1";
				historyToggle.addEventListener("click", () => {
					const isOpen = historyList.style.display !== "none";
					historyList.style.display = isOpen ? "none" : "";
					if (historyChevron) {
						historyChevron.style.transform = isOpen ? "" : "rotate(180deg)";
					}
				});
			}
		}
	}


	const topbarStatus = document.getElementById("d-topbar-status");
	if (topbarStatus) {
		let techBadgeHtml = "";
		const visits = detail.technician_visits || [];
		if (visits.length > 0) {
			const sortedVisits = [...visits].sort((a, b) => {
				const dateA = a.visit_date || "";
				const dateB = b.visit_date || "";
				if (dateA !== dateB) {
					return dateB.localeCompare(dateA); // latest date first
				}
				return (b.name || "").localeCompare(a.name || "");
			});
			const latestVisit = sortedVisits[0];
			const vStatus = latestVisit.status || "Scheduled";
			const vDate = latestVisit.visit_date || "";
			let badgeStyle = "";
			if (vStatus === "Scheduled") {
				badgeStyle = "background: var(--accent-soft); color: var(--accent);";
			} else if (vStatus === "In Progress") {
				badgeStyle = "background: var(--warn-bg); color: var(--warn);";
			} else if (vStatus === "Completed") {
				badgeStyle = "background: var(--success-bg); color: var(--success);";
			} else if (vStatus === "Cancelled") {
				badgeStyle = "background: var(--danger-bg); color: var(--danger);";
			}

			const dateDisplay = vDate ? ` on ${vDate}` : "";
			techBadgeHtml = `
				<span class="badge" style="margin-right: 12px; font-weight: 600; font-size: 12px; ${badgeStyle}">
					<span class="badge-dot"></span>Technician Visit: ${escapeHtml(vStatus)}
				</span>
			`;
		}

		topbarStatus.innerHTML = `
			<span class="badge ${STATUS_MAP[mappedStatus] || 'b-open'}" style="margin-right: 12px; font-weight: 600; font-size: 12px;"><span class="badge-dot"></span>${escapeHtml(mappedStatus)}</span>
			${techBadgeHtml}
		`;
	}

	const badges = document.getElementById("d-badges");
	if (badges) {
		const supportType = detail.custom_support_type || "";
		let supportBadgeHtml = "";
		if (supportType) {
			const isRemote = supportType.toLowerCase().includes("remote");
			const isPhysical = supportType.toLowerCase().includes("physical");
			const supportIcon = isRemote ? "💻" : "🚗";
			let supportBg = "var(--teal-bg, rgba(20, 184, 166, 0.08))";
			let supportColor = "var(--teal, #14b8a6)";

			if (isRemote) {
				supportBg = "var(--blue-bg, rgba(13, 110, 253, 0.08))";
				supportColor = "var(--brand, #0d6efd)";
			} else if (isPhysical) {
				supportBg = "var(--danger-bg, rgba(220, 38, 38, 0.08))";
				supportColor = "var(--danger, #dc2626)";
			}

			supportBadgeHtml = `<span class="badge" style="background:${supportBg};color:${supportColor};">${supportIcon} ${escapeHtml(supportType)}</span>`;
		}

		const tType = detail.ticket_type || "External";
		const tTypeClass = tType === "Internal" ? "type-internal" : "type-external";
		const tTypeIcon = tType === "Internal" ? "🏠" : "🌐";
		const displayCategory = (tType === "Internal" && detail.category)
			? `${detail.category}${detail.sub_category ? ' / ' + detail.sub_category : ''}`
			: safeCategory;

		const typeBadgeNode = document.getElementById("d-ticket-type-badge");
		if (typeBadgeNode) {
			typeBadgeNode.className = `badge tkt-type-badge ${tTypeClass}`;
			typeBadgeNode.innerHTML = `${tTypeIcon} ${escapeHtml(tType)}`;
			typeBadgeNode.style.display = "inline-flex";
		}

		badges.innerHTML = `
			<span class="badge ${PRIO_MAP[mappedPriority] || 'p-medium'}">${mappedPriority === 'Critical' ? '🚨' : mappedPriority === 'High' ? '🔴' : mappedPriority === 'Medium' ? '🟡' : '🟢'} ${escapeHtml(mappedPriority)}</span>
			<span class="badge" style="background:var(--purple-bg);color:var(--purple);">🔧 ${escapeHtml(displayCategory)}</span>
			${supportBadgeHtml}
			<span class="badge tkt-type-badge ${tTypeClass}">${tTypeIcon} ${escapeHtml(tType)}</span>
			<span class="badge ${STATUS_MAP[mappedStatus] || 'b-open'}"><span class="badge-dot"></span>${escapeHtml(mappedStatus)}</span>
		`;
	}

	const descNode = document.getElementById("d-description");
	const descToggle = document.getElementById("d-description-toggle");
	setText("d-location-meta", detail.location || detail.custom_location || detail.customer_territory || "-");
	if (descNode) {
		const description = detail.description ? String(detail.description) : "No description available.";
		descNode.innerHTML = description;
		descNode.classList.add("collapsed");
		descNode.classList.remove("expanded");

		const updateToggle = () => {
			if (!descToggle) return;
			const needsToggle = descNode.scrollHeight > descNode.clientHeight + 8;
			descToggle.style.display = needsToggle ? "inline-flex" : "none";
			descToggle.textContent = descNode.classList.contains("expanded") ? "Show less" : "Show more";
		};

		if (descToggle && !descToggle.dataset.descToggleAttached) {
			descToggle.addEventListener("click", () => {
				const isExpanded = !descNode.classList.contains("expanded");
				descNode.classList.toggle("expanded", isExpanded);
				descNode.classList.toggle("collapsed", !isExpanded);
				descToggle.textContent = isExpanded ? "Show less" : "Show more";
			});
			descToggle.dataset.descToggleAttached = "1";
		}

		requestAnimationFrame(updateToggle);
	}

	const isInternal = (detail.ticket_type === "Internal");
	const contactCardTitle = document.getElementById("d-contact-card-title");
	const contactLabel = document.getElementById("d-contact-label");
	const addContactBtn = document.getElementById("d-add-contact-btn");

	// if (contactCardTitle) contactCardTitle.textContent = isInternal ? "Internal Ticket Details" : "Contact Details";
	if (contactCardTitle) contactCardTitle.textContent = "Contact Details";
	if (contactLabel) contactLabel.textContent = isInternal ? "Requester Information" : "Contact Persons";
	if (addContactBtn) addContactBtn.style.display = isInternal ? "none" : "";

	// Populate Classification & Impact Card (Only shown for Internal tickets)
	const classCard = document.getElementById("d-classification-card");
	if (classCard) {
		if (isInternal) {
			classCard.style.display = "";
			setText("d-classification-cat", detail.category || "-");
			setText("d-classification-subcat", detail.sub_category || "-");
			setText("d-classification-impact", detail.impact || "-");
			setText("d-classification-priority", mappedPriority || detail.priority || "Medium");
		} else {
			classCard.style.display = "none";
		}
	}

	// Compose Tabs adjustment for Internal Ticket (hide "Reply to Customer" tab for Internal tickets)
	const replyTab = document.getElementById("compose-tab-reply");
	const noteTab = document.getElementById("compose-tab-note");

	if (isInternal) {
		if (replyTab) replyTab.style.display = "none";
		if (noteTab) {
			noteTab.style.display = "inline-block";
			if (replyTab && replyTab.classList.contains("active")) {
				if (typeof switchTab === "function") {
					switchTab(noteTab, "note");
				} else {
					replyTab.classList.remove("active");
					noteTab.classList.add("active");
				}
			}
		}
	} else {
		if (replyTab) replyTab.style.display = "inline-block";
	}

	renderDetailContacts(detail.issue_contact_list || [], detail);
	renderDetailAssetWarranty(detail.active_renewals || []);

	renderDetailTimeline(Array.isArray(detail.activity) ? detail.activity : []);
	renderDetailSLA(detail);
	renderDetailAssignments(detail);
	renderDetailResolution(detail);
	renderDetailScopeOfWork(detail);
	renderDetailChecklist(detail);

	// Toggle visibility of Client Input Pending / Open buttons based on ticket status
	const showPendingBtn = detail.status !== "Resolved" && detail.status !== "Closed";
	const showOpenBtn = detail.status === "Client Input Pending";

	const pendingBtns = document.querySelectorAll("[data-client-pending]");
	pendingBtns.forEach((btn) => {
		if (showPendingBtn) {
			btn.classList.remove("hidden");
			btn.style.display = "";
		} else {
			btn.classList.add("hidden");
			btn.style.display = "none";
		}
	});

	const openBtns = document.querySelectorAll("[data-set-open]");
	openBtns.forEach((btn) => {
		if (showOpenBtn) {
			btn.classList.remove("hidden");
			btn.style.display = "";
		} else {
			btn.classList.add("hidden");
			btn.style.display = "none";
		}
	});

	// Dynamic Quick Action Background Colors based on active states
	const isPending = detail.status === "Client Input Pending";
	const isEscalated = detail.status === "OEM Escalated" || (detail.vendor_escalations && detail.vendor_escalations.length > 0);
	const isVisitScheduled = (detail.technician_visits && detail.technician_visits.length > 0) || detail.custom_support_type === "Physical Support";
	const isResolved = detail.status === "Resolved" || detail.status === "Closed";

	document.querySelectorAll("[data-client-pending]").forEach((btn) => {
		btn.classList.toggle("active-pending", isPending);
	});

	document.querySelectorAll("[data-escalate-vendor]").forEach((btn) => {
		btn.classList.toggle("active-escalated", isEscalated);
	});

	document.querySelectorAll("[data-schedule-technician-visit]").forEach((btn) => {
		btn.classList.toggle("active-visit", isVisitScheduled);
	});

	document.querySelectorAll("[data-mark-resolved]").forEach((btn) => {
		btn.classList.toggle("active-resolved", isResolved);
	});

	const oemTab = document.getElementById("compose-tab-oem-update");
	if (oemTab) {
		if (detail.status === "OEM Escalated") {
			oemTab.style.display = "inline-block";
		} else {
			oemTab.style.display = "none";
			if (oemTab.classList.contains("active")) {
				const replyTab = document.querySelector('.compose-tab[data-compose-mode="reply"]');
				if (replyTab) {
					switchTab(replyTab, 'reply');
				}
			}
		}
	}
}

/**
 * Renders the "Assigned To" section in the ticket detail panel.
 * Fetches user profile pictures for each assignee and displays them as
 * stacked avatars with a dropdown to add or remove assignments.
 *
 * @param {Object} detail - The Issue document.
 */
async function renderDetailAssignments(detail) {
	const container = document.getElementById("d-assigned-users-list");
	if (!container) return;

	let users = detail.assignees || [];
	if (!users.length) {
		container.innerHTML = `<span class="text-muted" style="font-size:12px;">No assignments</span>`;
		return;
	}

	const res = await frappe.call({
		method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_users_basic_info",
		args: {
			users: users
		}
	});

	const userDocs = res.message || [];
	const visible = userDocs.slice(0, 3);
	const extra = userDocs.length - visible.length;

	container.innerHTML = `
		${visible.map((u, i) => `
			<div class="assign-avatar-wrapper" style="margin-left:${i === 0 ? 0 : "-8px"};">
				<div class="assign-avatar"
					title="${escapeHtml(u.full_name || u.name)}">
					${u.user_image
			? `<img src="${frappe.utils.get_file_link(u.user_image)}">`
			: `<div class="assign-avatar assign-initials">
							${getInitials(u.full_name || u.name)}
						</div>`
		}
				</div>
				<button class="remove-assign-btn" 
					title="Remove ${escapeHtml(u.full_name || u.name)}"
					onclick="removeAssignmentDynamic('${escapeHtml(u.name)}', '${escapeHtml(detail.name)}')">
					&times;
				</button>
			</div>
		`).join("")}

		${extra > 0 ? `
			<div class="assign-avatar"
				title="${userDocs.slice(3).map(u => u.full_name).join(", ")}"
				style="margin-left:-8px;background:#6c757d;color:#fff;
						display:flex;align-items:center;justify-content:center;
						font-size:10px;font-weight:600;">
				+${extra}
			</div>
		` : ""}
	`;
}

window.removeAssignmentDynamic = function (userEmail, issueName) {
	frappe.confirm(
		__("Are you sure you want to remove the assignment for {0}?", [userEmail]),
		async () => {
			try {
				await frappe.xcall("frappe.desk.form.assign_to.remove", {
					doctype: "Issue",
					name: issueName,
					assign_to: userEmail
				});
				frappe.show_alert({
					message: __("Assignment removed successfully"),
					indicator: "green"
				});
				if (typeof loadTicketDetail === "function" && selectedTicketId) {
					loadTicketDetail(selectedTicketId);
				}
				if (typeof loadIssueDashboardData === "function") {
					loadIssueDashboardData({ append: false });
				}
			} catch (err) {
				console.error("Failed to remove assignment:", err);
				frappe.show_alert({
					message: __("Failed to remove assignment"),
					indicator: "red"
				});
			}
		}
	);
};

let current_resolution_field = null;

/**
 * Renders the "Resolution" rich-text editor section in the ticket detail
 * panel. Uses a Frappe TextEditor field and syncs changes back to the server.
 *
 * @param {Object} detail - The Issue document.
 */
function renderDetailResolution(detail) {
	const card = document.getElementById("d-resolution-card");
	const fieldContainer = document.getElementById("d-resolution-editor-field");
	if (!card || !fieldContainer) return;

	const resDetails = detail.resolution_details || "";

	// If resolution_details is empty, hide the entire resolution section
	if (!resDetails || resDetails.trim() === "") {
		card.classList.add("d-none");
		fieldContainer.innerHTML = "";
		current_resolution_field = null;
		return;
	}

	card.classList.remove("d-none");
	fieldContainer.innerHTML = ""; // Clear existing editor instance to prevent duplicates

	let original_value = resDetails;
	let isInitializing = true;
	let has_changed = false;
	let isProcessing = false;
	let $editorElement = null;

	// Create Frappe Text Editor field
	current_resolution_field = frappe.ui.form.make_control({
		parent: $(fieldContainer),
		df: {
			fieldtype: "Text Editor",
			fieldname: "resolution_details",
			label: __("Resolution Details")
		},
		render_input: true
	});

	// Set the value
	current_resolution_field.set_value(resDetails);

	// Helper function to show/hide buttons reliably
	const setButtonsVisible = function (visible) {
		const $buttons = $("#d-resolution-buttons");
		if (visible) {
			$buttons.removeClass("d-none").addClass("d-flex");
		} else {
			$buttons.removeClass("d-flex").addClass("d-none");
		}
	};

	// Helper function to detach all event listeners
	const detachListeners = function () {
		if ($editorElement) {
			$editorElement.off('.resolution');
		}
		if (current_resolution_field && current_resolution_field.quill) {
			current_resolution_field.quill.off('text-change');
		}
	};

	// Helper function to reattach all event listeners
	const reattachListeners = function () {
		if (!$editorElement) return;
		$editorElement
			.on('change.resolution', function () {
				if (!isInitializing && !isProcessing) checkForChanges();
			})
			.on('keyup.resolution', function () {
				if (!isInitializing && !isProcessing) checkForChanges();
			})
			.on('paste.resolution', function () {
				setTimeout(() => {
					if (!isInitializing && !isProcessing) checkForChanges();
				}, 50);
			})
			.on('input.resolution', function () {
				if (!isInitializing && !isProcessing) checkForChanges();
			})
			.on('blur.resolution', function () {
				if (!isInitializing && !isProcessing) checkForChanges();
			});

		if (current_resolution_field && current_resolution_field.quill) {
			current_resolution_field.quill.on('text-change', function (delta, oldDelta, source) {
				if (!isInitializing && !isProcessing && source === 'user') {
					setTimeout(() => checkForChanges(), 100);
				}
			});
		}
	};

	// Helper function to check if data has changed
	const checkForChanges = function () {
		if (isProcessing || isInitializing) return;

		const current_value = current_resolution_field.get_value() || "";
		const normalizeHtml = (html) => {
			if (!html) return "";
			return html.trim()
				.replace(/<p><\/p>/g, '')
				.replace(/<p><br><\/p>/g, '')
				.replace(/>\s+</g, '><');
		};

		const normalized_current = normalizeHtml(current_value);
		const normalized_original = normalizeHtml(original_value || "");

		has_changed = normalized_current !== normalized_original;

		if (has_changed) {
			setButtonsVisible(true);
		} else {
			setButtonsVisible(false);
		}
	};

	// Wait for editor to fully initialize before enabling change detection
	setTimeout(function () {
		original_value = current_resolution_field.get_value() || "";
		has_changed = false;
		isProcessing = false;

		setButtonsVisible(false);

		isInitializing = false;
		$editorElement = current_resolution_field.$input || current_resolution_field.$wrapper.find('.ql-editor, textarea, [contenteditable]');

		if ($editorElement) {
			reattachListeners();
		}

		if (current_resolution_field) {
			const originalSetValue = current_resolution_field.set_value;
			current_resolution_field.set_value = function (value) {
				originalSetValue.call(this, value);
				if (!isInitializing && !isProcessing) {
					setTimeout(() => checkForChanges(), 50);
				}
			};
		}
	}, 800);

	// Save button handler
	$(document).off("click", "#d-save-resolution-btn").on("click", "#d-save-resolution-btn", function (e) {
		e.preventDefault();

		isProcessing = true;
		detachListeners();

		const new_value = current_resolution_field.get_value();
		$(this).prop('disabled', true);

		frappe.call({
			method: "frappe.client.set_value",
			args: {
				doctype: "Issue",
				name: detail.name,
				fieldname: "resolution_details",
				value: new_value
			},
			freeze: true,
			freeze_message: __("Saving resolution details..."),
			callback: function (r) {
				if (!r.exc) {
					frappe.show_alert({
						message: __("Resolution details saved successfully"),
						indicator: "green"
					}, 3);

					original_value = new_value || "";
					has_changed = false;

					setButtonsVisible(false);
					$("#d-save-resolution-btn").prop('disabled', false);

					setTimeout(() => {
						isProcessing = false;
						reattachListeners();
					}, 500);
				} else {
					frappe.msgprint(__("Error saving resolution details"));
					$("#d-save-resolution-btn").prop('disabled', false);
					isProcessing = false;
					reattachListeners();
				}
			},
			error: function (err) {
				$("#d-save-resolution-btn").prop('disabled', false);
				isProcessing = false;
				reattachListeners();
				console.error("Save resolution details failed", err);
			}
		});
	});

	// Cancel/Undo button handler
	$(document).off("click", "#d-cancel-resolution-btn").on("click", "#d-cancel-resolution-btn", function (e) {
		e.preventDefault();

		isProcessing = true;
		detachListeners();

		// Reset value to original
		current_resolution_field.set_value(original_value);
		has_changed = false;
		setButtonsVisible(false);

		setTimeout(() => {
			isProcessing = false;
			reattachListeners();
		}, 100);
	});
}

let current_scope_field = null;

/**
 * Renders the Resolution Checklist in the ticket detail panel.
 * Categorizes checklist items by support_level into tabs (L1, L2, L3) and sorts by sequence.
 * Preserves selected state using localStorage.
 *
 * @param {Object} detail - The Issue document.
 */
function renderDetailChecklist(detail) {
	// Mapping DB level strings to UI level codes
	const DB_LEVEL_TO_CODE = {
		"L1 - Tech Support": "l1",
		"L2 - Tech Support": "l2",
		"L3 - Tech Support": "l3",
		"": "l1"
	};
	const CODE_TO_DB_LEVEL = {
		"l1": "L1 - Tech Support",
		"l2": "L2 - Tech Support",
		"l3": "L3 - Tech Support"
	};
	const LEVEL_LABELS = {
		"l1": "L1 - Technical Support",
		"l2": "L2 - Technical Support",
		"l3": "L3 - Technical Support"
	};


	function getNowDatetime() {
		if (frappe.datetime && frappe.datetime.now_datetime) {
			return frappe.datetime.now_datetime();
		}
		const d = new Date();
		const pad = (num) => String(num).padStart(2, '0');
		return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
	}

	// ── Role-based transfer gate ──────────────────────────────────────────────
	const userRoles = frappe.user_roles || [];
	const userCanTransferFrom = new Set();
	const ROLE_LEVEL_MAP = {
		"L1 - Tech Support": "L1 - Tech Support",
		"L2 - Tech Support": "L2 - Tech Support",
		"L3 - Tech Support": "L3 - Tech Support"
	};
	Object.entries(ROLE_LEVEL_MAP).forEach(([role, levelLabel]) => {
		if (userRoles.includes(role)) {
			userCanTransferFrom.add(levelLabel);
		}
	});
	const isAdmin = userRoles.includes("System Manager") || userRoles.includes("Administrator");
	// ─────────────────────────────────────────────────────────────────────────

	// Load server state first, fallback to local storage
	const storageKey = `checklist_checked_${detail.name}`;
	let checkedStates = {};

	const serverStateStr = detail.custom_checklist_state;
	let loadedFromServer = false;

	if (serverStateStr && serverStateStr !== "{}") {
		try {
			const parsed = JSON.parse(serverStateStr);
			if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
				const keys = Object.keys(parsed).filter(k => k !== "_unlocked" && k !== "_selected_items");
				if (keys.length > 0 || parsed._selected_items !== undefined) {
					checkedStates = parsed;
					loadedFromServer = true;
					// Sync to local storage to keep it updated for this user
					try {
						localStorage.setItem(storageKey, serverStateStr);
					} catch (err) { }
				}
			}
		} catch (e) {
			console.error("Failed to parse server checklist state", e);
		}
	}

	if (!loadedFromServer) {
		try {
			const stored = localStorage.getItem(storageKey);
			if (stored) {
				const parsed = JSON.parse(stored);
				if (Array.isArray(parsed) && parsed.length > 0) {
					parsed.forEach(k => {
						checkedStates[k] = { status: "completed", user: "", username: "", timestamp: "" };
					});
					setTimeout(() => {
						saveChecklistState();
					}, 500);
				} else if (typeof parsed === "object" && parsed !== null) {
					const keys = Object.keys(parsed).filter(k => k !== "_unlocked" && k !== "_selected_items");
					if (keys.length > 0 || parsed._selected_items !== undefined) {
						checkedStates = parsed;
						// Sync to server immediately
						setTimeout(() => {
							saveChecklistState();
						}, 500);
					}
				}
			}
		} catch (e) {
			checkedStates = {};
		}
	}

	// Load level unlock statuses
	let unlockedLevels = checkedStates._unlocked || { l1: true, l2: false, l3: false };
	// Safety bypass: if any higher level item is already completed, or any item is transferred to a higher level, ensure it is unlocked
	Object.keys(checkedStates).forEach(key => {
		if (key === "_unlocked" || key === "_selected_items") return;
		const lvlCode = DB_LEVEL_TO_CODE[key.split("::")[0]];
		if (lvlCode === "l2") unlockedLevels.l2 = true;
		if (lvlCode === "l3") unlockedLevels.l3 = true;

		const info = checkedStates[key];
		if (info && typeof info === "object" && info.status === "transferred" && info.transferred_to) {
			const targetCode = DB_LEVEL_TO_CODE[info.transferred_to];
			if (targetCode === "l2") unlockedLevels.l2 = true;
			if (targetCode === "l3") {
				unlockedLevels.l2 = true;
				unlockedLevels.l3 = true;
			}
		}
	});

	const checklistItems = detail.checklist_items || [];

	// 1. Build a dynamic array of items to render
	let itemsToRender = checklistItems.map(item => ({
		support_level: item.support_level || "",
		activity: item.activity,
		sequence: flt(item.sequence || 0),
		is_clone: false,
		transferred_from: null
	})).filter(item => {
		const key = item.support_level ? `${item.support_level}::${item.activity}` : item.activity;
		const legacyKey = `L1 - Tech Support::${item.activity}`;
		if (checkedStates._selected_items) {
			if (checkedStates._selected_items.includes(key) || checkedStates._selected_items.includes(legacyKey)) return true;
			if ((checkedStates[key] && (checkedStates[key].status === "completed" || checkedStates[key].status === "not_required" || checkedStates[key].status === "transferred")) ||
				(checkedStates[legacyKey] && (checkedStates[legacyKey].status === "completed" || checkedStates[legacyKey].status === "not_required" || checkedStates[legacyKey].status === "transferred"))) {
				return true;
			}
			return false;
		}
		if ((checkedStates[key] && (checkedStates[key].status === "completed" || checkedStates[key].status === "not_required" || checkedStates[key].status === "transferred")) ||
			(checkedStates[legacyKey] && (checkedStates[legacyKey].status === "completed" || checkedStates[legacyKey].status === "not_required" || checkedStates[legacyKey].status === "transferred"))) {
			return true;
		}
		return false;
	});

	// 2. Scan checkedStates to find any item transferred to a higher level, and insert a clone under that higher level
	Object.keys(checkedStates).forEach(key => {
		if (key === "_unlocked" || key === "_selected_items") return;
		const info = checkedStates[key];
		if (info && typeof info === "object" && info.status === "transferred" && info.transferred_to) {
			const activityText = key.split("::")[1] || key;
			const original = checklistItems.find(i => i.activity === activityText);
			const seq = original ? flt(original.sequence || 0) + 0.1 : 999;

			const cloneKey = `${info.transferred_to}::${activityText}`;
			const alreadyExists = itemsToRender.some(i => `${i.support_level}::${i.activity}` === cloneKey);
			if (!alreadyExists) {
				itemsToRender.push({
					support_level: info.transferred_to,
					activity: activityText,
					sequence: seq,
					is_clone: true,
					transferred_from: original ? original.support_level : key.split("::")[0]
				});
			}
		}
	});

	// Sort itemsToRender by sequence
	const sortedItems = itemsToRender.sort((a, b) => a.sequence - b.sequence);
	//if empty, hide the entire checklist section
	const checklistCard = document.getElementById("resolution-checklist-card");
	if (checklistCard) {
		if (checklistItems.length === 0) {
			checklistCard.style.display = "none";
			return;
		} else {
			checklistCard.style.display = "";
		}
	}

	// Get active levels
	const activeLevels = ["l1", "l2", "l3"];

	function getNextLevel(currentLevel) {
		const idx = activeLevels.indexOf(currentLevel);
		if (idx !== -1 && idx < activeLevels.length - 1) {
			return activeLevels[idx + 1];
		}
		return null;
	}

	function checkAndUnlockNextLevels() {
		let changed = false;

		// 1. Check L1 -> Unlock L2
		if (!unlockedLevels.l2) {
			const l1Items = sortedItems.filter(item => DB_LEVEL_TO_CODE[item.support_level] === "l1");
			const l1Done = l1Items.filter(item => {
				const itemKey = `${item.support_level}::${item.activity}`;
				return checkedStates[itemKey] && (checkedStates[itemKey].status === "completed" || checkedStates[itemKey].status === "not_required" || checkedStates[itemKey].status === "transferred");
			}).length;
			if (l1Items.length > 0 && l1Done === l1Items.length) {
				unlockedLevels.l2 = true;
				changed = true;
			}
		}

		// 2. Check L2 -> Unlock L3
		if (unlockedLevels.l2 && !unlockedLevels.l3) {
			const l2Items = sortedItems.filter(item => DB_LEVEL_TO_CODE[item.support_level] === "l2");
			const l2Done = l2Items.filter(item => {
				const itemKey = `${item.support_level}::${item.activity}`;
				return checkedStates[itemKey] && (checkedStates[itemKey].status === "completed" || checkedStates[itemKey].status === "not_required" || checkedStates[itemKey].status === "transferred");
			}).length;
			if (l2Items.length > 0 && l2Done === l2Items.length) {
				unlockedLevels.l3 = true;
				changed = true;
			}
		}

		if (changed) {
			checkedStates._unlocked = unlockedLevels;
		}
	}

	// Run auto-unlock checks on load
	checkAndUnlockNextLevels();


	// Helper to save checklist state
	function saveChecklistState() {
		checkAndUnlockNextLevels();
		detail.custom_checklist_state = JSON.stringify(checkedStates);
		try {
			localStorage.setItem(storageKey, JSON.stringify(checkedStates));
		} catch (err) {
			console.error("Failed to save checklist state to localStorage", err);
		}
		frappe.call({
			method: "renewal_module.custom_module.page.ticket_list.ticket_list.save_ticket_checklist_state",
			args: {
				ticket_name: detail.name,
				checklist_state: JSON.stringify(checkedStates)
			}
		});
	}

	// Helper to display toast notifications
	function showToastNotification(msg) {
		const t = document.getElementById("toast");
		if (!t) return;
		const msgEl = document.getElementById("toast-msg");
		if (msgEl) msgEl.textContent = msg;
		t.classList.remove("hidden");
		clearTimeout(t._t);
		t._t = setTimeout(() => t.classList.add("hidden"), 3200);
	}

	// Dynamic element creation helper for checklist items (XSS Safe)
	function createChecklistItemElement(item, status, itemInfo, canTransfer, nextLevel, itemKey, lvl) {
		const itemDiv = document.createElement("div");
		itemDiv.className = `cl-item`;
		if (status === 'completed') itemDiv.classList.add('st-done');
		if (status === 'not_required' || status === 'transferred') itemDiv.classList.add('st-nr');
		itemDiv.dataset.level = lvl;
		itemDiv.dataset.key = itemKey;
		itemDiv.dataset.status = status;
		itemDiv.dataset.activity = item.activity;

		// Create check circle column
		const chkCol = document.createElement("div");
		chkCol.className = "cl-chk-col";

		const circle = document.createElement("div");
		circle.className = "cl-circle";
		if (status === 'completed') circle.classList.add('done');
		if (status === 'not_required' || status === 'transferred') circle.classList.add('nr');
		if (status === 'pending' && itemInfo && itemInfo.action) circle.classList.add('draft');

		const svgNS = "http://www.w3.org/2000/svg";
		const svg = document.createElementNS(svgNS, "svg");
		svg.setAttribute("viewBox", "0 0 24 24");
		svg.setAttribute("fill", "none");
		svg.setAttribute("stroke", "currentColor");
		svg.setAttribute("stroke-width", "3");

		const polyline = document.createElementNS(svgNS, "polyline");
		polyline.setAttribute("points", "20 6 9 17 4 12");
		svg.appendChild(polyline);
		circle.appendChild(svg);
		chkCol.appendChild(circle);
		itemDiv.appendChild(chkCol);

		// Create main info column
		const clMain = document.createElement("div");
		clMain.className = "cl-main";

		const clTtl = document.createElement("div");
		clTtl.className = "cl-ttl";
		if (status === 'completed') clTtl.classList.add('done-t');
		if (status === 'not_required' || status === 'transferred') clTtl.classList.add('nr-t');

		const clStrike = document.createElement("span");
		clStrike.className = "cl-strike";

		// Clone from badge
		if (item.is_clone && item.transferred_from) {
			const badge = document.createElement("span");
			badge.className = "badge";
			badge.style.cssText = "font-size: 9.5px; background-color: rgba(26, 115, 232, 0.08); color: var(--blue, #1a73e8); border: 1px solid rgba(26, 115, 232, 0.15); margin-right: 6px; padding: 2px 4px; border-radius: 3px; font-weight: normal; display: inline-flex; align-items: center; gap: 2px;";
			const badgeIcon = document.createElement("i");
			badgeIcon.className = "fa fa-reply";
			badgeIcon.style.fontSize = "8px";
			badge.appendChild(badgeIcon);
			badge.appendChild(document.createTextNode(` Transferred from ${DB_LEVEL_TO_CODE[item.transferred_from] ? DB_LEVEL_TO_CODE[item.transferred_from].toUpperCase() : item.transferred_from}`));
			clStrike.appendChild(badge);
		}

		clStrike.appendChild(document.createTextNode(item.activity));
		clTtl.appendChild(clStrike);

		// Pill
		if (status !== 'transferred') {
			const pill = document.createElement("span");
			pill.className = "st-pill";
			if (status === 'completed') {
				pill.classList.add('sp-done');
				pill.textContent = "✓ Done";
			} else if (status === 'not_required') {
				pill.classList.add('sp-nr');
				pill.textContent = "— N/A";
			} else {
				pill.classList.add('sp-pend');
				if (itemInfo && itemInfo.action) {
					pill.textContent = "📝 Draft";
					pill.style.backgroundColor = "rgba(224, 160, 0, 0.08)";
					pill.style.color = "var(--warn)";
					pill.style.borderColor = "rgba(224, 160, 0, 0.15)";
				} else {
					pill.textContent = "⏳ Pending";
				}
			}
			clTtl.appendChild(document.createTextNode(" "));
			clTtl.appendChild(pill);
		}
		clMain.appendChild(clTtl);

		// Metadata chips
		const hasDraft = (status === "pending" && itemInfo && itemInfo.action);
		if ((status !== "pending" || hasDraft) && itemInfo && (itemInfo.username || itemInfo.user)) {
			const clMeta = document.createElement("div");
			clMeta.className = "cl-meta";
			clMeta.style.display = "flex";
			clMeta.style.flexDirection = "column";
			clMeta.style.alignItems = "flex-start";
			clMeta.style.gap = "6px";
			clMeta.style.marginTop = "7px";

			// Detail row (action/reason/transfer text on its own row)
			const detailRow = document.createElement("div");
			detailRow.style.display = "flex";
			detailRow.style.width = "100%";

			const detailChip = document.createElement("div");
			detailChip.className = "meta-chip";
			detailChip.style.display = "flex";
			detailChip.style.alignItems = "flex-start";
			detailChip.style.gap = "6px";
			detailChip.style.whiteSpace = "pre-wrap";
			detailChip.style.lineHeight = "1.4";

			const detailSvg = document.createElementNS(svgNS, "svg");
			detailSvg.setAttribute("viewBox", "0 0 24 24");
			detailSvg.setAttribute("fill", "none");
			detailSvg.setAttribute("stroke", "currentColor");
			detailSvg.setAttribute("stroke-width", "2");
			detailSvg.style.width = "11px";
			detailSvg.style.height = "11px";
			detailSvg.style.flexShrink = "0";
			detailSvg.style.marginTop = "2px";

			if (status === "completed" || hasDraft) {
				detailChip.classList.add("mc-ok");
				if (hasDraft) {
					detailChip.classList.remove("mc-ok");
					detailChip.classList.add("mc-draft");
				}
				const dPoly = document.createElementNS(svgNS, "polyline");
				dPoly.setAttribute("points", "9 11 12 14 22 4");
				const dPath = document.createElementNS(svgNS, "path");
				dPath.setAttribute("d", "M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11");
				detailSvg.appendChild(dPoly);
				detailSvg.appendChild(dPath);
				detailChip.appendChild(detailSvg);

				const actText = itemInfo.action || "";
				detailChip.appendChild(document.createTextNode((hasDraft ? "[Draft] " : "") + actText));
			} else if (status === "not_required") {
				detailChip.classList.add("mc-nr");
				const dLine1 = document.createElementNS(svgNS, "line");
				dLine1.setAttribute("x1", "18"); dLine1.setAttribute("y1", "6");
				dLine1.setAttribute("x2", "6"); dLine1.setAttribute("y2", "18");
				const dLine2 = document.createElementNS(svgNS, "line");
				dLine2.setAttribute("x1", "6"); dLine2.setAttribute("y1", "6");
				dLine2.setAttribute("x2", "18"); dLine2.setAttribute("y2", "18");
				detailSvg.appendChild(dLine1);
				detailSvg.appendChild(dLine2);
				detailChip.appendChild(detailSvg);

				const reasonText = itemInfo.reason || "Not required";
				detailChip.appendChild(document.createTextNode(reasonText));
			} else if (status === "transferred") {
				detailChip.classList.add("mc-action");
				const dPath = document.createElementNS(svgNS, "path");
				dPath.setAttribute("d", "M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z");
				detailSvg.appendChild(dPath);
				detailChip.appendChild(detailSvg);
				const codeTarget = DB_LEVEL_TO_CODE[itemInfo.transferred_to] ? DB_LEVEL_TO_CODE[itemInfo.transferred_to].toUpperCase() : itemInfo.transferred_to;
				const reasonText = itemInfo.reason ? `: ${itemInfo.reason}` : "";
				const fullDetailText = `Transferred to ${codeTarget}${reasonText}`;
				detailChip.appendChild(document.createTextNode(fullDetailText));
			}

			detailRow.appendChild(detailChip);
			clMeta.appendChild(detailRow);

			// User and Time row below
			const actorRow = document.createElement("div");
			actorRow.style.display = "flex";
			actorRow.style.alignItems = "center";
			actorRow.style.gap = "12px";
			actorRow.style.flexWrap = "wrap";
			actorRow.style.marginTop = "2px";

			// User chip
			const userChip = document.createElement("div");
			userChip.className = "meta-chip";

			const userSvg = document.createElementNS(svgNS, "svg");
			userSvg.setAttribute("viewBox", "0 0 24 24");
			userSvg.setAttribute("fill", "none");
			userSvg.setAttribute("stroke", "currentColor");
			userSvg.setAttribute("stroke-width", "2");
			const userPath1 = document.createElementNS(svgNS, "path");
			userPath1.setAttribute("d", "M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2");
			const userCircle = document.createElementNS(svgNS, "circle");
			userCircle.setAttribute("cx", "12");
			userCircle.setAttribute("cy", "7");
			userCircle.setAttribute("r", "4");
			userSvg.appendChild(userPath1);
			userSvg.appendChild(userCircle);

			userChip.appendChild(userSvg);
			userChip.appendChild(document.createTextNode(itemInfo.username || itemInfo.user));
			actorRow.appendChild(userChip);

			// Time chip
			const timeChip = document.createElement("div");
			timeChip.className = "meta-chip";

			const timeSvg = document.createElementNS(svgNS, "svg");
			timeSvg.setAttribute("viewBox", "0 0 24 24");
			timeSvg.setAttribute("fill", "none");
			timeSvg.setAttribute("stroke", "currentColor");
			timeSvg.setAttribute("stroke-width", "2");
			const timeCircle = document.createElementNS(svgNS, "circle");
			timeCircle.setAttribute("cx", "12");
			timeCircle.setAttribute("cy", "12");
			timeCircle.setAttribute("r", "10");
			const timePoly = document.createElementNS(svgNS, "polyline");
			timePoly.setAttribute("points", "12 6 12 12 16 14");
			timeSvg.appendChild(timeCircle);
			timeSvg.appendChild(timePoly);

			timeChip.appendChild(timeSvg);
			const timeVal = formatDateTimeDisplay(itemInfo.timestamp);
			if (timeVal) {
				timeChip.appendChild(document.createTextNode(timeVal));
			}
			actorRow.appendChild(timeChip);

			clMeta.appendChild(actorRow);
			clMain.appendChild(clMeta);
		}

		itemDiv.appendChild(clMain);

		// Create actions column
		const clActs = document.createElement("div");
		clActs.className = "cl-acts";

		if (status === "completed") {
			const compBtn = document.createElement("button");
			compBtn.className = "abtn";
			compBtn.style.cssText = "background:var(--ok-bg); color:var(--ok); border:1px solid var(--ok-br); cursor:default;";
			const compSvg = document.createElementNS(svgNS, "svg");
			compSvg.setAttribute("viewBox", "0 0 24 24");
			compSvg.setAttribute("fill", "none");
			compSvg.setAttribute("stroke", "currentColor");
			compSvg.setAttribute("stroke-width", "2");
			const compPoly = document.createElementNS(svgNS, "polyline");
			compPoly.setAttribute("points", "20 6 9 17 4 12");
			compSvg.appendChild(compPoly);
			compBtn.appendChild(compSvg);
			compBtn.appendChild(document.createTextNode(" Completed"));
			clActs.appendChild(compBtn);

			const undoBtn = document.createElement("button");
			undoBtn.className = "abtn abtn-undo";
			const undoSvg = document.createElementNS(svgNS, "svg");
			undoSvg.setAttribute("viewBox", "0 0 24 24");
			undoSvg.setAttribute("fill", "none");
			undoSvg.setAttribute("stroke", "currentColor");
			undoSvg.setAttribute("stroke-width", "2");
			const undoPoly = document.createElementNS(svgNS, "polyline");
			undoPoly.setAttribute("points", "1 4 1 10 7 10");
			const undoPath = document.createElementNS(svgNS, "path");
			undoPath.setAttribute("d", "M3.51 15a9 9 0 102.13-9.36L1 10");
			undoSvg.appendChild(undoPoly);
			undoSvg.appendChild(undoPath);
			undoBtn.appendChild(undoSvg);
			undoBtn.appendChild(document.createTextNode(" Undo"));
			clActs.appendChild(undoBtn);
		} else if (status === "not_required") {
			const nrBtn = document.createElement("button");
			nrBtn.className = "abtn abtn-nr marked";
			const nrSvg = document.createElementNS(svgNS, "svg");
			nrSvg.setAttribute("viewBox", "0 0 24 24");
			nrSvg.setAttribute("fill", "none");
			nrSvg.setAttribute("stroke", "currentColor");
			nrSvg.setAttribute("stroke-width", "2");
			const nrLine1 = document.createElementNS(svgNS, "line");
			nrLine1.setAttribute("x1", "18"); nrLine1.setAttribute("y1", "6");
			nrLine1.setAttribute("x2", "6"); nrLine1.setAttribute("y2", "18");
			const nrLine2 = document.createElementNS(svgNS, "line");
			nrLine2.setAttribute("x1", "6"); nrLine2.setAttribute("y1", "6");
			nrLine2.setAttribute("x2", "18"); nrLine2.setAttribute("y2", "18");
			nrSvg.appendChild(nrLine1);
			nrSvg.appendChild(nrLine2);
			nrBtn.appendChild(nrSvg);
			nrBtn.appendChild(document.createTextNode(" Not Required"));
			clActs.appendChild(nrBtn);

			const restoreBtn = document.createElement("button");
			restoreBtn.className = "abtn abtn-undo";
			const resSvg = document.createElementNS(svgNS, "svg");
			resSvg.setAttribute("viewBox", "0 0 24 24");
			resSvg.setAttribute("fill", "none");
			resSvg.setAttribute("stroke", "currentColor");
			resSvg.setAttribute("stroke-width", "2");
			const resPoly = document.createElementNS(svgNS, "polyline");
			resPoly.setAttribute("points", "1 4 1 10 7 10");
			const resPath = document.createElementNS(svgNS, "path");
			resPath.setAttribute("d", "M3.51 15a9 9 0 102.13-9.36L1 10");
			resSvg.appendChild(resPoly);
			resSvg.appendChild(resPath);
			restoreBtn.appendChild(resSvg);
			restoreBtn.appendChild(document.createTextNode(" Restore"));
			clActs.appendChild(restoreBtn);
		} else if (status === "transferred") {
			const trfBtn = document.createElement("button");
			trfBtn.className = "abtn";
			trfBtn.style.cssText = "background:var(--purp-bg); color:var(--purple); border:1px solid var(--purp-br); cursor:default; font-weight:700;";
			const trfSvg = document.createElementNS(svgNS, "svg");
			trfSvg.setAttribute("viewBox", "0 0 24 24");
			trfSvg.setAttribute("fill", "none");
			trfSvg.setAttribute("stroke", "currentColor");
			trfSvg.setAttribute("stroke-width", "2");
			const trfPath = document.createElementNS(svgNS, "path");
			trfPath.setAttribute("d", "M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z");
			trfSvg.appendChild(trfPath);
			trfBtn.appendChild(trfSvg);
			trfBtn.appendChild(document.createTextNode(" Transferred"));
			clActs.appendChild(trfBtn);
		} else {
			// Pending
			const nrBtn = document.createElement("button");
			nrBtn.className = "abtn abtn-nr";
			const nrSvg = document.createElementNS(svgNS, "svg");
			nrSvg.setAttribute("viewBox", "0 0 24 24");
			nrSvg.setAttribute("fill", "none");
			nrSvg.setAttribute("stroke", "currentColor");
			nrSvg.setAttribute("stroke-width", "2");
			const nrLine1 = document.createElementNS(svgNS, "line");
			nrLine1.setAttribute("x1", "18"); nrLine1.setAttribute("y1", "6");
			nrLine1.setAttribute("x2", "6"); nrLine1.setAttribute("y2", "18");
			const nrLine2 = document.createElementNS(svgNS, "line");
			nrLine2.setAttribute("x1", "6"); nrLine2.setAttribute("y1", "6");
			nrLine2.setAttribute("x2", "18"); nrLine2.setAttribute("y2", "18");
			nrSvg.appendChild(nrLine1);
			nrSvg.appendChild(nrLine2);
			nrBtn.appendChild(nrSvg);
			nrBtn.appendChild(document.createTextNode(" Not Required"));
			clActs.appendChild(nrBtn);

			if (canTransfer) {
				const trfBtn = document.createElement("button");
				trfBtn.className = "abtn abtn-transfer";
				const trfSvg = document.createElementNS(svgNS, "svg");
				trfSvg.setAttribute("viewBox", "0 0 24 24");
				trfSvg.setAttribute("fill", "none");
				trfSvg.setAttribute("stroke", "currentColor");
				trfSvg.setAttribute("stroke-width", "2");
				const trfLine = document.createElementNS(svgNS, "line");
				trfLine.setAttribute("x1", "5"); trfLine.setAttribute("y1", "12");
				trfLine.setAttribute("x2", "19"); trfLine.setAttribute("y2", "12");
				const trfPoly = document.createElementNS(svgNS, "polyline");
				trfPoly.setAttribute("points", "12 5 19 12 12 19");
				trfSvg.appendChild(trfLine);
				trfSvg.appendChild(trfPoly);
				trfBtn.appendChild(trfSvg);
				trfBtn.appendChild(document.createTextNode(" Transfer"));
				clActs.appendChild(trfBtn);
			}

			// Clear Draft option if a draft exists
			if (itemInfo && itemInfo.action) {
				const undoBtn = document.createElement("button");
				undoBtn.className = "abtn abtn-undo";
				const undoSvg = document.createElementNS(svgNS, "svg");
				undoSvg.setAttribute("viewBox", "0 0 24 24");
				undoSvg.setAttribute("fill", "none");
				undoSvg.setAttribute("stroke", "currentColor");
				undoSvg.setAttribute("stroke-width", "2");
				const undoPoly = document.createElementNS(svgNS, "polyline");
				undoPoly.setAttribute("points", "1 4 1 10 7 10");
				const undoPath = document.createElementNS(svgNS, "path");
				undoPath.setAttribute("d", "M3.51 15a9 9 0 102.13-9.36L1 10");
				undoSvg.appendChild(undoPoly);
				undoSvg.appendChild(undoPath);
				undoBtn.appendChild(undoSvg);
				undoBtn.appendChild(document.createTextNode(" Clear Draft"));
				clActs.appendChild(undoBtn);
			}
		}

		itemDiv.appendChild(clActs);
		return itemDiv;
	}

	// UI Updators
	function updateOverallProgress() {
		const all = sortedItems;
		const done = all.filter(item => {
			const supportLvl = item.support_level || "";
			const itemKey = supportLvl ? `${supportLvl}::${item.activity}` : item.activity;
			const legacyKey = `L1 - Tech Support::${item.activity}`;
			const state = checkedStates[itemKey] || checkedStates[legacyKey];
			return state && state.status === "completed";
		}).length;
		const escalated = all.filter(item => {
			const supportLvl = item.support_level || "";
			const itemKey = supportLvl ? `${supportLvl}::${item.activity}` : item.activity;
			const legacyKey = `L1 - Tech Support::${item.activity}`;
			const state = checkedStates[itemKey] || checkedStates[legacyKey];
			return state && state.status === "transferred";
		}).length;
		const nr = all.filter(item => {
			const supportLvl = item.support_level || "";
			const itemKey = supportLvl ? `${supportLvl}::${item.activity}` : item.activity;
			const legacyKey = `L1 - Tech Support::${item.activity}`;
			const state = checkedStates[itemKey] || checkedStates[legacyKey];
			return state && state.status === "not_required";
		}).length;

		const totalExcluded = nr + escalated;
		const eff = all.length - totalExcluded;
		const pct = eff > 0 ? Math.round((done / eff) * 100) : (all.length > 0 ? 100 : 0);

		const ovrPct = document.getElementById("ovr-pct");
		if (ovrPct) ovrPct.textContent = pct + "%";
		const ovrFill = document.getElementById("ovr-fill");
		if (ovrFill) ovrFill.style.width = pct + "%";

		const pendingCount = all.filter(item => {
			const supportLvl = item.support_level || "";
			const itemKey = supportLvl ? `${supportLvl}::${item.activity}` : item.activity;
			const legacyKey = `L1 - Tech Support::${item.activity}`;
			const state = checkedStates[itemKey] || checkedStates[legacyKey];
			return !state || state.status === "pending";
		}).length;

		const cntDone = document.getElementById("cnt-done");
		if (cntDone) cntDone.textContent = `${done} Done`;
		const cntEsc = document.getElementById("cnt-esc");
		if (cntEsc) cntEsc.textContent = `${escalated} Escalated`;
		const cntPend = document.getElementById("cnt-pend");
		if (cntPend) cntPend.textContent = `${pendingCount} Pending`;
		const cntNr = document.getElementById("cnt-nr");
		if (cntNr) cntNr.textContent = `${nr} N/A`;
	}

	function updateFooterUI() {
		const done = sortedItems.filter(item => {
			const supportLvl = item.support_level || "L1 - Tech Support";
			const itemKey = `${supportLvl}::${item.activity}`;
			return checkedStates[itemKey] && checkedStates[itemKey].status === "completed";
		}).length;
		const escalated = sortedItems.filter(item => {
			const supportLvl = item.support_level || "L1 - Tech Support";
			const itemKey = `${supportLvl}::${item.activity}`;
			return checkedStates[itemKey] && checkedStates[itemKey].status === "transferred";
		}).length;
		const nr = sortedItems.filter(item => {
			const supportLvl = item.support_level || "L1 - Tech Support";
			const itemKey = `${supportLvl}::${item.activity}`;
			return checkedStates[itemKey] && checkedStates[itemKey].status === "not_required";
		}).length;

		const totalExcluded = nr + escalated;
		const eff = sortedItems.length - totalExcluded;

		const fOvr = document.getElementById("fovr-l1");
		if (fOvr) fOvr.textContent = `${done}/${eff}`;

		// Dynamic User Summary Boxes in the footer
		const userBoxesContainer = document.getElementById("cl-user-boxes-l1");
		if (userBoxesContainer) {
			userBoxesContainer.replaceChildren();

			// Group active, completed/transferred checks by username/user
			const userStats = {};
			sortedItems.forEach(item => {
				const supportLvl = item.support_level || "L1 - Tech Support";
				const itemKey = `${supportLvl}::${item.activity}`;
				const state = checkedStates[itemKey];
				if (!state || !state.status) return;
				if (state.status !== "completed" && state.status !== "transferred") return;

				const userName = state.username || state.user || "System";
				if (!userStats[userName]) {
					userStats[userName] = {
						username: userName,
						user_id: state.user,
						doneCount: 0,
						escCount: 0,
						levels: new Set()
					};
				}

				if (state.status === "completed") {
					userStats[userName].doneCount++;
				} else if (state.status === "transferred") {
					userStats[userName].escCount++;
				}
				userStats[userName].levels.add(supportLvl);
			});

			// Render a box/card for each user
			Object.values(userStats).forEach(stats => {
				const card = document.createElement("div");
				card.className = "cl-user-card";

				// Get initials for avatar (e.g. Anil Panyam -> AP)
				const nameParts = stats.username.split(" ").filter(Boolean);
				let initials = "";
				if (nameParts.length > 0) {
					initials = nameParts[0].charAt(0).toUpperCase();
					if (nameParts.length > 1) {
						initials += nameParts[nameParts.length - 1].charAt(0).toUpperCase();
					}
				} else {
					initials = "?";
				}

				const avatar = document.createElement("div");
				avatar.className = "cl-user-avatar";
				avatar.textContent = initials;

				// Generate background color based on name string for aesthetic variety
				let hash = 0;
				for (let i = 0; i < stats.username.length; i++) {
					hash = stats.username.charCodeAt(i) + ((hash << 5) - hash);
				}
				const hue = Math.abs(hash % 360);
				avatar.style.background = `hsl(${hue}, 60%, 45%)`;

				const infoDiv = document.createElement("div");
				infoDiv.className = "cl-user-info";

				const nameSpan = document.createElement("span");
				nameSpan.className = "cl-user-name";
				nameSpan.textContent = stats.username;

				// Format role/support levels
				let roleText = "Support Agent";
				if (stats.levels.size > 0) {
					roleText = Array.from(stats.levels).map(lvl => {
						// e.g. "L1 - Tech Support" -> "L1 Tech Support"
						return lvl.replace(/\s*-\s*/g, " ");
					}).join(", ");
				}

				const roleSpan = document.createElement("span");
				roleSpan.className = "cl-user-role";
				roleSpan.textContent = roleText;

				infoDiv.appendChild(nameSpan);
				infoDiv.appendChild(roleSpan);

				const badgesDiv = document.createElement("div");
				badgesDiv.className = "cl-user-stats-badges";

				if (stats.doneCount > 0) {
					const badge = document.createElement("div");
					badge.className = "cl-stat-badge done";
					badge.innerHTML = `✓ ${stats.doneCount}`;
					badgesDiv.appendChild(badge);
				}

				if (stats.escCount > 0) {
					const badge = document.createElement("div");
					badge.className = "cl-stat-badge esc";
					badge.innerHTML = `➜ ${stats.escCount}`;
					badgesDiv.appendChild(badge);
				}

				card.appendChild(avatar);
				card.appendChild(infoDiv);
				card.appendChild(badgesDiv);

				userBoxesContainer.appendChild(card);
			});
		}
	}

	function renderLevel(lvl) {
		const container = document.getElementById("items-l1");
		if (!container) return;

		container.replaceChildren();

		if (sortedItems.length === 0) {
			const emptyDiv = document.createElement("div");
			emptyDiv.className = "empty-tab-checklist";
			emptyDiv.style.cssText = "padding: 30px 24px; text-align: center; color: var(--muted); font-size: 13px; font-weight: 500; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px;";

			const icon = document.createElement("i");
			icon.className = "fa fa-info-circle";
			icon.style.cssText = "font-size: 20px; color: var(--muted); opacity: 0.5;";

			const text = document.createElement("span");
			text.innerHTML = `No checkpoints selected.<br><span style="font-size: 11.5px; color: var(--m2); font-weight: normal;">Click the <strong>Select Checklist</strong> button above to specify required points.</span>`;

			emptyDiv.appendChild(icon);
			emptyDiv.appendChild(text);
			container.appendChild(emptyDiv);

			const footerEl = document.getElementById("foot-l1");
			if (footerEl) footerEl.style.display = "none";
			return;
		}

		// Sort items by sequence
		sortedItems.sort((a, b) => a.sequence - b.sequence);

		// Render all items
		sortedItems.forEach(item => {
			const supportLvl = item.support_level || "";
			const itemKey = supportLvl ? `${supportLvl}::${item.activity}` : item.activity;
			const legacyKey = `L1 - Tech Support::${item.activity}`;
			const itemInfo = checkedStates[itemKey] || checkedStates[legacyKey];
			const status = itemInfo ? itemInfo.status : "pending";

			// Enable transfer option for pending items in flat layout
			const canTransfer = true;
			const nextLevel = null;

			const itemEl = createChecklistItemElement(item, status, itemInfo, canTransfer, nextLevel, itemKey, "l1");
			container.appendChild(itemEl);
		});

		updateFooterUI();
		const footerEl = document.getElementById("foot-l1");
		if (footerEl) footerEl.style.display = "flex";
	}

	// Modal interaction states
	let pendingActionItemKey = null;
	let pendingActionLvl = null;

	function openTransformModal(itemKey, activity, lvl) {
		pendingActionItemKey = itemKey;
		pendingActionLvl = lvl;

		const tmName = document.getElementById("tm-name");
		if (tmName) tmName.textContent = activity;

		const tmAction = document.getElementById("tm-action");
		if (tmAction) {
			const existing = checkedStates[itemKey];
			tmAction.value = (existing && existing.action) ? existing.action : "";
			tmAction.classList.remove("err");
		}

		const modal = document.getElementById("mo-transform");
		if (modal) modal.classList.add("show");

		setTimeout(() => {
			if (tmAction) tmAction.focus();
		}, 120);
	}

	function closeTransformModal() {
		const modal = document.getElementById("mo-transform");
		if (modal) modal.classList.remove("show");
	}

	function confirmTransform() {
		const tmAction = document.getElementById("tm-action");
		const actionVal = tmAction ? tmAction.value.trim() : "";
		if (!actionVal) {
			if (tmAction) {
				tmAction.classList.add("err");
				setTimeout(() => tmAction.classList.remove("err"), 1200);
			}
			return;
		}

		checkedStates[pendingActionItemKey] = {
			status: "completed",
			action: actionVal,
			user: frappe.session.user,
			username: frappe.session.user_fullname || frappe.session.user,
			timestamp: getNowDatetime()
		};

		saveChecklistState();
		closeTransformModal();

		renderDetailChecklist(detail);

		showToastNotification("Checkpoint marked complete ✓");
	}

	function saveTransformDraft() {
		const tmAction = document.getElementById("tm-action");
		const actionVal = tmAction ? tmAction.value.trim() : "";
		if (!actionVal) {
			if (tmAction) {
				tmAction.classList.add("err");
				setTimeout(() => tmAction.classList.remove("err"), 1200);
			}
			return;
		}

		checkedStates[pendingActionItemKey] = {
			status: "pending",
			action: actionVal,
			is_draft: true,
			user: frappe.session.user,
			username: frappe.session.user_fullname || frappe.session.user,
			timestamp: getNowDatetime()
		};

		saveChecklistState();
		closeTransformModal();

		renderDetailChecklist(detail);

		showToastNotification("Draft action saved ✓");
	}

	let pendingNRItemKey = null;
	let pendingNRLvl = null;
	let selectedNRReason = null;

	function openNRModal(itemKey, activity, lvl) {
		pendingNRItemKey = itemKey;
		pendingNRLvl = lvl;
		selectedNRReason = null;

		const nrName = document.getElementById("nr-name");
		if (nrName) nrName.textContent = activity;

		$(".nr-opt").removeClass("sel");

		const modal = document.getElementById("mo-nr");
		if (modal) modal.classList.add("show");
	}

	function closeNRModal() {
		const modal = document.getElementById("mo-nr");
		if (modal) modal.classList.remove("show");
	}

	function confirmNR() {
		if (!selectedNRReason) {
			const nrGrid = document.querySelector(".nr-grid");
			if (nrGrid) {
				nrGrid.classList.add("err");
				setTimeout(() => nrGrid.classList.remove("err"), 1200);
			}
			return;
		}

		checkedStates[pendingNRItemKey] = {
			status: "not_required",
			reason: selectedNRReason,
			user: frappe.session.user,
			username: frappe.session.user_fullname || frappe.session.user,
			timestamp: getNowDatetime()
		};

		saveChecklistState();
		closeNRModal();

		renderDetailChecklist(detail);

		showToastNotification("Checkpoint marked as Not Required");
	}

	let pendingTransferItemKey = null;
	let pendingTransferLvl = null;
	let selectedTransferLevel = "l2"; // default

	function openItemTransferModal(itemKey, activity, lvl) {
		pendingTransferItemKey = itemKey;
		pendingTransferLvl = lvl;
		selectedTransferLevel = "l2"; // default

		const trTitle = document.getElementById("trf-title");
		if (trTitle) trTitle.textContent = "Transfer Checkpoint";
		const trSub = document.getElementById("trf-sub");
		if (trSub) trSub.textContent = `Select the support level and reason to transfer: "${activity}"`;

		const trOpts = document.getElementById("trf-opts");
		if (trOpts) {
			trOpts.replaceChildren();

			["l1", "l2", "l3"].forEach(code => {
				const opt = document.createElement("div");
				opt.className = `trf-opt ${code === selectedTransferLevel ? "sel" : ""}`;
				opt.dataset.code = code;

				const ico = document.createElement("div");
				ico.className = `trf-ico ico-${code}`;
				ico.textContent = code.toUpperCase();
				opt.appendChild(ico);

				const info = document.createElement("div");
				const nameDiv = document.createElement("div");
				nameDiv.className = "trf-nm";
				nameDiv.textContent = LEVEL_LABELS[code];
				info.appendChild(nameDiv);

				const subDiv = document.createElement("div");
				subDiv.className = "trf-sub";
				subDiv.textContent = `Transfer checkpoint to ${code.toUpperCase()}`;
				info.appendChild(subDiv);
				opt.appendChild(info);

				const chk = document.createElement("div");
				chk.className = "trf-chk";
				const dot = document.createElement("div");
				dot.className = "trf-chk-dot";
				if (code === selectedTransferLevel) {
					dot.style.display = "block";
				}
				chk.appendChild(dot);
				opt.appendChild(chk);

				opt.addEventListener("click", () => {
					$(".trf-opt").removeClass("sel");
					$(".trf-chk-dot").css("display", "none");
					opt.classList.add("sel");
					dot.style.display = "block";
					selectedTransferLevel = code;
				});

				trOpts.appendChild(opt);
			});
		}

		const reasonTa = document.getElementById("trf-reason");
		if (reasonTa) {
			reasonTa.value = "";
			reasonTa.classList.remove("err");
		}

		const modal = document.getElementById("mo-transfer");
		if (modal) modal.classList.add("show");
	}

	function closeTransferModal() {
		const modal = document.getElementById("mo-transfer");
		if (modal) modal.classList.remove("show");
	}

	function confirmTransfer() {
		if (pendingTransferItemKey) {
			const reasonTa = document.getElementById("trf-reason");
			const reasonVal = reasonTa ? reasonTa.value.trim() : "";
			if (!reasonVal) {
				if (reasonTa) {
					reasonTa.classList.add("err");
					setTimeout(() => reasonTa.classList.remove("err"), 1200);
				}
				return;
			}

			const targetLevelStr = CODE_TO_DB_LEVEL[selectedTransferLevel] || selectedTransferLevel;
			checkedStates[pendingTransferItemKey] = {
				status: "transferred",
				transferred_to: targetLevelStr,
				reason: reasonVal,
				user: frappe.session.user,
				username: frappe.session.user_fullname || frappe.session.user,
				timestamp: getNowDatetime()
			};

			saveChecklistState();
			closeTransferModal();

			renderDetailChecklist(detail);
			showToastNotification(`Checkpoint transferred to ${selectedTransferLevel.toUpperCase()}`);
		}
	}



	function openSelectChecklistModal() {
		// Clear search text field
		const searchInput = document.getElementById("chk-select-search");
		if (searchInput) {
			searchInput.value = "";
		}

		// Sort all items by sequence, ignoring support level filtering
		const allItems = (detail.checklist_items || []).slice().sort((a, b) => flt(a.sequence || 0) - flt(b.sequence || 0));
		const container = document.getElementById("checklist-tiles-container");
		if (container) {
			container.replaceChildren();
		}

		allItems.forEach(item => {
			const supportLvl = item.support_level || "";
			const key = supportLvl ? `${supportLvl}::${item.activity}` : item.activity;
			const legacyKey = `L1 - Tech Support::${item.activity}`;
			const isCompleted = (checkedStates[key] && (checkedStates[key].status === "completed" || checkedStates[key].status === "not_required" || checkedStates[key].status === "transferred")) ||
				(checkedStates[legacyKey] && (checkedStates[legacyKey].status === "completed" || checkedStates[legacyKey].status === "not_required" || checkedStates[legacyKey].status === "transferred"));
			if (isCompleted) return; // skip rendering completed options

			const isChecked = checkedStates._selected_items ?
				(checkedStates._selected_items.includes(key) || checkedStates._selected_items.includes(legacyKey)) :
				(checkedStates[key] !== undefined || checkedStates[legacyKey] !== undefined);

			const tileLabel = document.createElement("label");
			tileLabel.className = `checklist-tile${isChecked ? ' selected' : ''}`;
			tileLabel.dataset.key = key;

			const chk = document.createElement("input");
			chk.type = "checkbox";
			chk.className = "chk-select-item";
			chk.dataset.key = key;
			chk.checked = isChecked;

			const contentDiv = document.createElement("div");
			contentDiv.className = "checklist-tile-content";
			contentDiv.textContent = item.activity;

			tileLabel.appendChild(chk);
			tileLabel.appendChild(contentDiv);

			// Listen for checkbox state change to toggle visual selected state
			chk.addEventListener("change", function () {
				if (this.checked) {
					tileLabel.classList.add("selected");
				} else {
					tileLabel.classList.remove("selected");
				}
			});

			if (container) {
				container.appendChild(tileLabel);
			}
		});

		const modal = document.getElementById("mo-select-checklist");
		if (modal) modal.classList.add("show");
	}

	function closeSelectChecklistModal() {
		const modal = document.getElementById("mo-select-checklist");
		if (modal) modal.classList.remove("show");
	}

	function confirmSelectChecklist() {
		const selectedKeys = [];
		document.querySelectorAll("#mo-select-checklist .chk-select-item:checked").forEach(chk => {
			selectedKeys.push(chk.dataset.key);
		});

		// Preserve selected keys for items that are already completed/not_required/transferred, since they were hidden in the modal
		const allItems = detail.checklist_items || [];
		allItems.forEach(item => {
			const supportLvl = item.support_level || "";
			const key = supportLvl ? `${supportLvl}::${item.activity}` : item.activity;
			const legacyKey = `L1 - Tech Support::${item.activity}`;
			const isCompleted = (checkedStates[key] && (checkedStates[key].status === "completed" || checkedStates[key].status === "not_required" || checkedStates[key].status === "transferred")) ||
				(checkedStates[legacyKey] && (checkedStates[legacyKey].status === "completed" || checkedStates[legacyKey].status === "not_required" || checkedStates[legacyKey].status === "transferred"));
			if (isCompleted && checkedStates._selected_items && (checkedStates._selected_items.includes(key) || checkedStates._selected_items.includes(legacyKey))) {
				if (!selectedKeys.includes(key)) {
					selectedKeys.push(key);
				}
			}
		});

		checkedStates._selected_items = selectedKeys;
		saveChecklistState();
		closeSelectChecklistModal();

		renderDetailChecklist(detail);
		showToastNotification("Checklist selection saved successfully");
	}

	function undoChecklistItem(itemKey, lvl) {
		delete checkedStates[itemKey];
		saveChecklistState();

		renderDetailChecklist(detail);
		showToastNotification("Checkpoint restored");
	}

	// Setup initial state
	renderLevel("l1");
	updateOverallProgress();


	// Checklist item interaction delegated handlers
	$(document).off("click.checklist", ".cl-circle").on("click.checklist", ".cl-circle", function (e) {
		const itemEl = this.closest(".cl-item");
		if (!itemEl) {
			return;
		}
		const status = itemEl.dataset.status;
		const itemKey = itemEl.dataset.key;
		const lvl = itemEl.dataset.level;
		const activity = itemEl.dataset.activity;

		if (status === 'completed' || status === 'not_required' || status === 'transferred') {
			return;
		}

		openTransformModal(itemKey, activity, lvl);
	});

	$(document).off("click.checklist", ".cl-acts .abtn-nr").on("click.checklist", ".cl-acts .abtn-nr", function (e) {
		if (this.classList.contains("marked")) {
			return;
		}
		const itemEl = this.closest(".cl-item");
		if (!itemEl) {
			return;
		}

		const itemKey = itemEl.dataset.key;
		const lvl = itemEl.dataset.level;
		const activity = itemEl.dataset.activity;

		openNRModal(itemKey, activity, lvl);
	});

	$(document).off("click.checklist", ".cl-acts .abtn-transfer").on("click.checklist", ".cl-acts .abtn-transfer", function (e) {
		const itemEl = this.closest(".cl-item");
		if (!itemEl) {
			return;
		}

		const itemKey = itemEl.dataset.key;
		const lvl = itemEl.dataset.level;
		const activity = itemEl.dataset.activity;
		openItemTransferModal(itemKey, activity, lvl);
	});

	$(document).off("click.checklist", ".cl-acts .abtn-undo").on("click.checklist", ".cl-acts .abtn-undo", function (e) {
		const itemEl = this.closest(".cl-item");
		if (!itemEl) {
			return;
		}

		const itemKey = itemEl.dataset.key;
		const lvl = itemEl.dataset.level;
		undoChecklistItem(itemKey, lvl);
	});

	// Modal action buttons
	$(document).off("click.checklist", "#btn-close-mo-transform, #btn-cancel-mo-transform").on("click.checklist", "#btn-close-mo-transform, #btn-cancel-mo-transform", function (e) {
		e.preventDefault();
		closeTransformModal();
	});

	$(document).off("click.checklist", "#btn-confirm-mo-transform").on("click.checklist", "#btn-confirm-mo-transform", function (e) {
		e.preventDefault();
		confirmTransform();
	});

	$(document).off("click.checklist", "#btn-draft-mo-transform").on("click.checklist", "#btn-draft-mo-transform", function (e) {
		e.preventDefault();
		saveTransformDraft();
	});

	$(document).off("click.checklist", "#btn-close-mo-nr, #btn-cancel-mo-nr").on("click.checklist", "#btn-close-mo-nr, #btn-cancel-mo-nr", function (e) {
		e.preventDefault();
		closeNRModal();
	});

	$(document).off("click.checklist", "#btn-confirm-mo-nr").on("click.checklist", "#btn-confirm-mo-nr", function (e) {
		e.preventDefault();
		confirmNR();
	});

	$(document).off("click.checklist", ".nr-opt").on("click.checklist", ".nr-opt", function (e) {
		$(".nr-opt").removeClass("sel");
		$(this).addClass("sel");
		selectedNRReason = $(this).text().trim();
	});

	$(document).off("click.checklist", "#btn-close-mo-transfer, #btn-cancel-mo-transfer").on("click.checklist", "#btn-close-mo-transfer, #btn-cancel-mo-transfer", function (e) {
		e.preventDefault();
		closeTransferModal();
	});

	$(document).off("click.checklist", "#btn-confirm-mo-transfer").on("click.checklist", "#btn-confirm-mo-transfer", function (e) {
		e.preventDefault();
		confirmTransfer();
	});

	$(document).off("click.checklist", "#btn-select-checklist").on("click.checklist", "#btn-select-checklist", function (e) {
		e.preventDefault();
		openSelectChecklistModal();
	});

	$(document).off("click.checklist", "#btn-close-mo-select-checklist, #btn-cancel-mo-select-checklist").on("click.checklist", "#btn-close-mo-select-checklist, #btn-cancel-mo-select-checklist", function (e) {
		e.preventDefault();
		closeSelectChecklistModal();
	});

	$(document).off("click.checklist", "#btn-confirm-mo-select-checklist").on("click.checklist", "#btn-confirm-mo-select-checklist", function (e) {
		e.preventDefault();
		confirmSelectChecklist();
	});

	$(document).off("input.checklist", "#chk-select-search").on("input.checklist", "#chk-select-search", function (e) {
		const query = this.value.toLowerCase().trim();

		document.querySelectorAll("#mo-select-checklist .checklist-tile").forEach(tile => {
			const text = tile.textContent.toLowerCase();
			const isMatch = text.includes(query);
			tile.style.display = isMatch ? "flex" : "none";
		});
	});

	$(document).off("click.checklist", ".mo").on("click.checklist", ".mo", function (e) {
		if (e.target === this) {
			this.classList.remove("show");
		}
	});
}

/**
 * Renders the "Scope of Work" rich-text editor section in the ticket detail
 * panel. Allows agents to document the agreed scope for the issue.
 *
 * @param {Object} detail - The Issue document.
 */
function renderDetailScopeOfWork(detail) {
	const card = document.getElementById("d-scope-of-work-card");
	const fieldContainer = document.getElementById("d-scope-editor-field");
	if (!card || !fieldContainer) return;

	const scopeBodyWrap = document.getElementById("d-scope-body-wrap");
	const scopeToggle = document.getElementById("d-scope-toggle");
	const createBtn = document.getElementById("d-scope-create-btn");

	// Clean up any dynamic placeholder elements from previous versions
	const oldPlaceholder = document.getElementById("d-scope-placeholder");
	if (oldPlaceholder) oldPlaceholder.remove();

	if (scopeBodyWrap) {
		scopeBodyWrap.classList.add("collapsed");
		scopeBodyWrap.classList.remove("expanded");
	}

	const scopeDetails = detail.scope_of_work || "";

	card.classList.remove("d-none");
	fieldContainer.innerHTML = ""; // Clear existing editor instance to prevent duplicates

	let original_value = scopeDetails;
	let isInitializing = true;
	let has_changed = false;
	let isProcessing = false;
	let $editorElement = null;

	const normalizeHtml = (html) => {
		if (!html) return "";
		return html.trim()
			.replace(/<p><\/p>/g, '')
			.replace(/<p><br><\/p>/g, '')
			.replace(/<br>/g, '')
			.replace(/>\s+</g, '><');
	};

	// Create Frappe Text Editor field
	current_scope_field = frappe.ui.form.make_control({
		parent: $(fieldContainer),
		df: {
			fieldtype: "Text Editor",
			fieldname: "scope_of_work",
		},
		render_input: true
	});

	// Set the value
	current_scope_field.set_value(scopeDetails);

	const hasData = normalizeHtml(scopeDetails) !== "";

	if (!hasData) {
		if (scopeBodyWrap) scopeBodyWrap.style.display = "none";
		if (createBtn) createBtn.style.display = "inline-flex";
		if (scopeToggle) scopeToggle.style.display = "none";
	} else {
		if (scopeBodyWrap) scopeBodyWrap.style.display = "block";
		if (createBtn) createBtn.style.display = "none";
	}

	// Helper function to show/hide buttons reliably
	const setButtonsVisible = function (visible) {
		const $buttons = $("#d-scope-buttons");
		if (visible) {
			$buttons.removeClass("d-none").addClass("d-flex");
		} else {
			$buttons.removeClass("d-flex").addClass("d-none");
		}
	};

	// Helper: update toggle visibility & text
	const updateScopeToggle = () => {
		if (!scopeToggle || !scopeBodyWrap) return;
		const hasDataNow = normalizeHtml(current_scope_field ? current_scope_field.get_value() : "") !== "";
		if (!hasDataNow || scopeBodyWrap.style.display === "none") {
			scopeToggle.style.display = "none";
			return;
		}
		const threshold = 140; // collapsed max-height
		const needsToggle = scopeBodyWrap.scrollHeight > threshold + 10;
		scopeToggle.style.display = needsToggle ? "inline-flex" : "none";
		scopeToggle.textContent = scopeBodyWrap.classList.contains("expanded") ? "Show less" : "Show more";
	};

	// Attach toggle button event listener (once)
	if (scopeToggle && scopeBodyWrap && !scopeToggle.dataset.scopeToggleAttached) {
		scopeToggle.addEventListener("click", () => {
			const isExpanded = !scopeBodyWrap.classList.contains("expanded");
			scopeBodyWrap.classList.toggle("expanded", isExpanded);
			scopeBodyWrap.classList.toggle("collapsed", !isExpanded);
			scopeToggle.textContent = isExpanded ? "Show less" : "Show more";
		});
		scopeToggle.dataset.scopeToggleAttached = "1";
	}

	// Helper function to detach all event listeners
	const detachListeners = function () {
		if ($editorElement) {
			$editorElement.off('.scope');
		}
		if (current_scope_field && current_scope_field.quill) {
			current_scope_field.quill.off('text-change');
		}
	};

	// Helper function to reattach all event listeners
	const reattachListeners = function () {
		if (!$editorElement) return;
		$editorElement
			.on('change.scope', function () {
				if (!isInitializing && !isProcessing) {
					checkForChanges();
					updateScopeToggle();
				}
			})
			.on('keyup.scope', function () {
				if (!isInitializing && !isProcessing) {
					checkForChanges();
					updateScopeToggle();
				}
			})
			.on('paste.scope', function () {
				setTimeout(() => {
					if (!isInitializing && !isProcessing) {
						checkForChanges();
						updateScopeToggle();
					}
				}, 50);
			})
			.on('input.scope', function () {
				if (!isInitializing && !isProcessing) {
					checkForChanges();
					updateScopeToggle();
				}
			})
			.on('blur.scope', function () {
				if (!isInitializing && !isProcessing) {
					checkForChanges();
					updateScopeToggle();
				}
			});

		// Auto-expand scope body when editor gets focus or clicked
		$editorElement.on('focus.scope click.scope', function () {
			if (scopeBodyWrap && !scopeBodyWrap.classList.contains("expanded")) {
				scopeBodyWrap.classList.add("expanded");
				scopeBodyWrap.classList.remove("collapsed");
				if (scopeToggle) {
					scopeToggle.textContent = "Show less";
				}
			}
		});

		if (current_scope_field && current_scope_field.quill) {
			current_scope_field.quill.on('text-change', function (delta, oldDelta, source) {
				if (!isInitializing && !isProcessing && source === 'user') {
					setTimeout(() => {
						checkForChanges();
						updateScopeToggle();
					}, 100);
				}
			});
		}
	};

	// Helper function to check if data has changed
	const checkForChanges = function () {
		if (isProcessing || isInitializing) return;

		const current_value = current_scope_field.get_value() || "";
		const normalized_current = normalizeHtml(current_value);
		const normalized_original = normalizeHtml(original_value || "");

		has_changed = normalized_current !== normalized_original;

		if (has_changed) {
			setButtonsVisible(true);
		} else {
			setButtonsVisible(false);
		}
	};

	// Wait for editor to fully initialize before enabling change detection
	setTimeout(function () {
		original_value = current_scope_field.get_value() || "";
		has_changed = false;
		isProcessing = false;

		setButtonsVisible(false);

		isInitializing = false;
		$editorElement = current_scope_field.$input || current_scope_field.$wrapper.find('.ql-editor, textarea, [contenteditable]');

		if ($editorElement) {
			reattachListeners();
		}

		if (current_scope_field) {
			const originalSetValue = current_scope_field.set_value;
			current_scope_field.set_value = function (value) {
				originalSetValue.call(this, value);
				if (!isInitializing && !isProcessing) {
					setTimeout(() => {
						checkForChanges();
						updateScopeToggle();
					}, 50);
				}
			};
		}

		requestAnimationFrame(updateScopeToggle);
	}, 800);

	// Create button handler (in header)
	$(document).off("click", "#d-scope-create-btn").on("click", "#d-scope-create-btn", function (e) {
		e.preventDefault();
		if (createBtn) createBtn.style.display = "none";
		if (scopeBodyWrap) {
			scopeBodyWrap.style.display = "block";
			scopeBodyWrap.classList.add("expanded");
			scopeBodyWrap.classList.remove("collapsed");
		}
		setButtonsVisible(true);
		if (current_scope_field && current_scope_field.quill) {
			current_scope_field.quill.focus();
		}
		updateScopeToggle();
	});

	// Save button handler
	$(document).off("click", "#d-save-scope-btn").on("click", "#d-save-scope-btn", function (e) {
		e.preventDefault();

		isProcessing = true;
		detachListeners();

		const new_value = current_scope_field.get_value();
		$(this).prop('disabled', true);

		frappe.call({
			method: "frappe.client.set_value",
			args: {
				doctype: "Issue",
				name: detail.name,
				fieldname: "scope_of_work",
				value: new_value
			},
			freeze: true,
			freeze_message: __("Saving scope of work..."),
			callback: function (r) {
				if (!r.exc) {
					frappe.show_alert({
						message: __("Scope of Work saved successfully"),
						indicator: "green"
					}, 3);

					original_value = new_value || "";
					has_changed = false;

					setButtonsVisible(false);
					$("#d-save-scope-btn").prop('disabled', false);

					const hasSavedData = normalizeHtml(original_value) !== "";
					if (!hasSavedData) {
						if (scopeBodyWrap) scopeBodyWrap.style.display = "none";
						if (createBtn) createBtn.style.display = "inline-flex";
						if (scopeToggle) scopeToggle.style.display = "none";
					} else {
						if (scopeBodyWrap) scopeBodyWrap.style.display = "block";
						if (createBtn) createBtn.style.display = "none";
					}

					setTimeout(() => {
						isProcessing = false;
						reattachListeners();
						updateScopeToggle();
					}, 500);
				} else {
					frappe.msgprint(__("Error saving scope of work"));
					$("#d-save-scope-btn").prop('disabled', false);
					isProcessing = false;
					reattachListeners();
				}
			},
			error: function (err) {
				$("#d-save-scope-btn").prop('disabled', false);
				isProcessing = false;
				reattachListeners();
				console.error("Save scope of work failed", err);
			}
		});
	});

	// Cancel/Undo button handler
	$(document).off("click", "#d-cancel-scope-btn").on("click", "#d-cancel-scope-btn", function (e) {
		e.preventDefault();

		isProcessing = true;
		detachListeners();

		// Reset value to original
		current_scope_field.set_value(original_value);
		has_changed = false;
		setButtonsVisible(false);

		const hasOriginalData = normalizeHtml(original_value) !== "";
		if (!hasOriginalData) {
			if (scopeBodyWrap) scopeBodyWrap.style.display = "none";
			if (createBtn) createBtn.style.display = "inline-flex";
			if (scopeToggle) scopeToggle.style.display = "none";
		}

		setTimeout(() => {
			isProcessing = false;
			reattachListeners();
			updateScopeToggle();
		}, 100);
	});
}

/**
 * Renders the SLA status section in the ticket detail panel.
 * Shows the SLA name, resolution deadline, a progress bar indicating
 * elapsed time, and a warning/overdue indicator.
 *
 * @param {Object} detail - The Issue document.
 */
function renderDetailSLA(detail) {
	const container = document.getElementById("d-sla-timeline");
	if (!container) return;

	let slaHtml = "";

	const formatSlaDeadline = (dateObj) => {
		if (!dateObj) return "";
		const now = new Date();
		const isToday = dateObj.getDate() === now.getDate() &&
			dateObj.getMonth() === now.getMonth() &&
			dateObj.getFullYear() === now.getFullYear();
		const hour24 = dateObj.getHours();
		const minutes = String(dateObj.getMinutes()).padStart(2, "0");
		const meridiem = hour24 >= 12 ? "PM" : "AM";
		const hour12 = hour24 % 12 || 12;
		const timeStr = `${hour12}:${minutes} ${meridiem}`;
		if (isToday) {
			return timeStr;
		} else {
			const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
			return `${dateObj.getDate()} ${months[dateObj.getMonth()]}, ${timeStr}`;
		}
	};

	const formatSlaTime = (timeStr) => {
		if (!timeStr) return "";
		const dateObj = parseDateTime(timeStr);
		return formatSlaDeadline(dateObj);
	};

	// Response SLA (L1/L2/L3 support tiers)
	if (detail.response_by) {
		const creationDate = parseDateTime(detail.creation);
		const responseDate = parseDateTime(detail.response_by);
		if (creationDate && responseDate) {
			const now = new Date();
			let totalMs = responseDate - creationDate;
			if (totalMs <= 0) totalMs = 1;

			// Step limits (using pre-calculated working-hours deadlines from backend)
			const t1 = detail.sla_t1 ? parseDateTime(detail.sla_t1) : new Date(creationDate.getTime() + totalMs * 0.25);
			const t2 = detail.sla_t2 ? parseDateTime(detail.sla_t2) : new Date(creationDate.getTime() + totalMs * 0.75);
			const t3 = detail.sla_t3 ? parseDateTime(detail.sla_t3) : responseDate;

			const step1DeadlineText = formatSlaDeadline(t1);
			const step2DeadlineText = formatSlaDeadline(t2);
			const step3DeadlineText = formatSlaDeadline(t3);

			const isResolvedOrClosed = detail.status === "Resolved" || detail.status === "Closed";

			// Determine properties for steps
			let s1Icon = "1", s2Icon = "2", s3Icon = "3";
			let s1BgColor = "var(--surface-3)", s2BgColor = "var(--surface-3)", s3BgColor = "var(--surface-3)";
			let s1BorderColor = "var(--border)", s2BorderColor = "var(--border)", s3BorderColor = "var(--border)";
			let s1TextColor = "var(--muted-2)", s2TextColor = "var(--muted-2)", s3TextColor = "var(--muted-2)";
			let s1LineColor = "var(--border)", s2LineColor = "var(--border)";
			let s1TitleColor = "var(--text)", s2TitleColor = "var(--text)", s3TitleColor = "var(--text)";
			let s1StatusText = "Pending", s2StatusText = "Pending", s3StatusText = "Pending";
			let s1StatusColor = "var(--muted)", s2StatusColor = "var(--muted)", s3StatusColor = "var(--muted)";

			let l1Assigned = !!detail.has_l1_assigned;
			let l2Assigned = !!detail.has_l2_assigned;
			let l3Assigned = !!detail.has_l3_assigned;

			const effectiveTime = isResolvedOrClosed
				? (parseDateTime(detail.sla_resolution_date)
					|| parseDateTime(detail.custom_resolved_date)
					|| parseDateTime(detail.first_responded_on)
					|| parseDateTime(detail.modified)
					|| now)
				: now;

			// If an assigned agent has both L2 and L3 roles, determine the active tier by time
			if (l2Assigned && l3Assigned) {
				if (effectiveTime <= t2) {
					// Handled/resolved within L2 window -> L2 is the active assigned tier, L3 was not needed/reached
					l3Assigned = false;
				} else {
					// Exceeded L2 deadline -> escalated to L3
					l2Assigned = false;
				}
			}
			if (l1Assigned && l2Assigned) {
				if (effectiveTime <= t1) {
					l2Assigned = false;
				} else {
					l1Assigned = false;
				}
			}
			if (l1Assigned && l3Assigned) {
				if (effectiveTime <= t1) {
					l3Assigned = false;
				} else {
					l1Assigned = false;
				}
			}

			if (isResolvedOrClosed) {
				const resTime = effectiveTime;
				const isFailed = detail.agreement_status === "Failed";

				// Determine which tier resolved or handled the issue
				const role = detail.working_agent_role || "";
				let resolvedAtTier = 1;
				if (l3Assigned || (!l2Assigned && (role.includes("L3") || resTime > t2))) {
					resolvedAtTier = 3;
				} else if (l2Assigned || role.includes("L2") || resTime > t1) {
					resolvedAtTier = 2;
				}

				const isBreached = isFailed || (resolvedAtTier === 1 && resTime > t1) || (resolvedAtTier === 2 && resTime > t2) || (resolvedAtTier === 3 && resTime > t3);

				if (!isBreached) {
					// Resolved on time
					if (resolvedAtTier === 1) {
						s1BgColor = "rgba(16, 185, 129, 0.12)";
						s1BorderColor = "#10b981";
						s1TextColor = "#10b981";
						s1Icon = "✓";
						s1TitleColor = "#10b981";
						s1StatusText = "Resolved (On Time)";
						s1StatusColor = "#10b981";
						s1LineColor = "var(--border)";

						s2StatusText = "N/A";
						s2StatusColor = "var(--muted)";
						s2Icon = "2";
						s2BgColor = "var(--surface-3)";
						s2BorderColor = "var(--border)";
						s2TextColor = "var(--muted-2)";
						s2TitleColor = "var(--text)";
						s2LineColor = "var(--border)";

						s3StatusText = "N/A";
						s3StatusColor = "var(--muted)";
						s3Icon = "3";
						s3BgColor = "var(--surface-3)";
						s3BorderColor = "var(--border)";
						s3TextColor = "var(--muted-2)";
						s3TitleColor = "var(--text)";
					} else if (resolvedAtTier === 2) {
						s1BgColor = l1Assigned ? "rgba(16, 185, 129, 0.12)" : "rgba(245, 158, 11, 0.12)";
						s1BorderColor = l1Assigned ? "#10b981" : "#f59e0b";
						s1TextColor = l1Assigned ? "#10b981" : "#f59e0b";
						s1Icon = "✓";
						s1TitleColor = l1Assigned ? "#10b981" : "var(--text-soft)";
						s1StatusText = l1Assigned ? "Assigned" : "Escalated";
						s1StatusColor = l1Assigned ? "#10b981" : "#f59e0b";
						s1LineColor = l1Assigned ? "#10b981" : "#f59e0b";

						s2BgColor = "rgba(16, 185, 129, 0.12)";
						s2BorderColor = "#10b981";
						s2TextColor = "#10b981";
						s2Icon = "✓";
						s2TitleColor = "#10b981";
						s2StatusText = "Resolved (On Time)";
						s2StatusColor = "#10b981";
						s2LineColor = "var(--border)";

						s3StatusText = "N/A";
						s3StatusColor = "var(--muted)";
						s3Icon = "3";
						s3BgColor = "var(--surface-3)";
						s3BorderColor = "var(--border)";
						s3TextColor = "var(--muted-2)";
						s3TitleColor = "var(--text)";
					} else {
						// resolvedAtTier === 3
						s1BgColor = l1Assigned ? "rgba(16, 185, 129, 0.12)" : "rgba(245, 158, 11, 0.12)";
						s1BorderColor = l1Assigned ? "#10b981" : "#f59e0b";
						s1TextColor = l1Assigned ? "#10b981" : "#f59e0b";
						s1Icon = "✓";
						s1TitleColor = l1Assigned ? "#10b981" : "var(--text-soft)";
						s1StatusText = l1Assigned ? "Assigned" : "Escalated";
						s1StatusColor = l1Assigned ? "#10b981" : "#f59e0b";
						s1LineColor = "#f59e0b";

						s2BgColor = l2Assigned ? "rgba(16, 185, 129, 0.12)" : "rgba(245, 158, 11, 0.12)";
						s2BorderColor = l2Assigned ? "#10b981" : "#f59e0b";
						s2TextColor = l2Assigned ? "#10b981" : "#f59e0b";
						s2Icon = "✓";
						s2TitleColor = l2Assigned ? "#10b981" : "var(--text-soft)";
						s2StatusText = l2Assigned ? "Assigned" : "Escalated";
						s2StatusColor = l2Assigned ? "#10b981" : "#f59e0b";
						s2LineColor = "#f59e0b";

						s3BgColor = "rgba(16, 185, 129, 0.12)";
						s3BorderColor = "#10b981";
						s3TextColor = "#10b981";
						s3Icon = "✓";
						s3TitleColor = "#10b981";
						s3StatusText = "Resolved (On Time)";
						s3StatusColor = "#10b981";
					}
				} else {
					// Breached
					s1BgColor = "rgba(245, 158, 11, 0.12)";
					s1BorderColor = "#f59e0b";
					s1TextColor = "#f59e0b";
					s1Icon = "✓";
					s1TitleColor = "var(--text-soft)";
					s1StatusText = l1Assigned ? "Assigned" : "Escalated";
					s1StatusColor = "#f59e0b";
					s1LineColor = "#f59e0b";

					s2BgColor = "rgba(245, 158, 11, 0.12)";
					s2BorderColor = "#f59e0b";
					s2TextColor = "#f59e0b";
					s2Icon = "✓";
					s2TitleColor = "var(--text-soft)";
					s2StatusText = l2Assigned ? "Assigned" : "Escalated";
					s2StatusColor = "#f59e0b";
					s2LineColor = "#f59e0b";

					s3BgColor = "rgba(239, 68, 68, 0.12)";
					s3BorderColor = "#ef4444";
					s3TextColor = "#ef4444";
					s3Icon = "✓";
					s3TitleColor = "#ef4444";
					s3StatusText = "Resolved (Breached)";
					s3StatusColor = "#ef4444";
				}
			} else {
				let activeStep = 1;
				if (l3Assigned) {
					activeStep = 3;
				} else if (l2Assigned) {
					activeStep = 2;
				} else if (l1Assigned) {
					activeStep = 1;
				} else if (detail.working_agent) {
					if (now > t2) activeStep = 3;
					else if (now > t1) activeStep = 2;
					else activeStep = 1;
				} else {
					if (now > t2) activeStep = 3;
					else if (now > t1) activeStep = 2;
					else activeStep = 1;
				}

				// L1 Step styling
				if (activeStep === 1) {
					s1BgColor = "rgba(16, 185, 129, 0.12)";
					s1BorderColor = "#10b981";
					s1TextColor = "#10b981";
					s1TitleColor = "#10b981";
					s1Icon = "✓";
					s1StatusText = detail.working_agent ? "Claimed" : `${Math.round(Math.max(0, t1 - now) / (1000 * 60))}m left`;
					s1StatusColor = "#10b981";
					s1LineColor = "var(--border)";
				} else {
					s1BgColor = l1Assigned ? "rgba(16, 185, 129, 0.12)" : "rgba(245, 158, 11, 0.12)";
					s1BorderColor = l1Assigned ? "#10b981" : "#f59e0b";
					s1TextColor = l1Assigned ? "#10b981" : "#f59e0b";
					s1Icon = "✓";
					s1LineColor = "#f59e0b";
					s1TitleColor = l1Assigned ? "#10b981" : "var(--text-soft)";
					s1StatusText = l1Assigned ? "Assigned" : "Escalated";
					s1StatusColor = l1Assigned ? "#10b981" : "#f59e0b";
				}

				// L2 Step styling
				if (activeStep === 2) {
					s2BgColor = "rgba(16, 185, 129, 0.12)";
					s2BorderColor = "#10b981";
					s2TextColor = "#10b981";
					s2TitleColor = "#10b981";
					s2Icon = "✓";
					s2StatusText = detail.working_agent ? "Claimed" : `${Math.round(Math.max(0, t2 - now) / (1000 * 60))}m left`;
					s2StatusColor = "#10b981";
					s2LineColor = "var(--border)";
				} else if (activeStep > 2) {
					s2BgColor = l2Assigned ? "rgba(16, 185, 129, 0.12)" : "rgba(245, 158, 11, 0.12)";
					s2BorderColor = l2Assigned ? "#10b981" : "#f59e0b";
					s2TextColor = l2Assigned ? "#10b981" : "#f59e0b";
					s2Icon = "✓";
					s2LineColor = "#f59e0b";
					s2TitleColor = l2Assigned ? "#10b981" : "var(--text-soft)";
					s2StatusText = l2Assigned ? "Assigned" : "Escalated";
					s2StatusColor = l2Assigned ? "#10b981" : "#f59e0b";
				} else {
					// activeStep is 1, so L2 is a future step and escalation is stopped
					s2StatusText = "Pending";
					s2StatusColor = "var(--muted)";
					s2LineColor = "var(--border)";
				}

				// L3 Step styling
				if (activeStep === 3) {
					s3BgColor = "rgba(16, 185, 129, 0.12)";
					s3BorderColor = "#10b981";
					s3TextColor = "#10b981";
					s3TitleColor = "#10b981";
					s3Icon = "✓";
					if (detail.working_agent) {
						s3StatusText = "Claimed";
						s3StatusColor = "#10b981";
					} else {
						let leftMs = t3 - now;
						if (leftMs < 0) {
							const overrunMs = Math.abs(leftMs);
							const hoursOverrun = overrunMs / (1000 * 60 * 60);
							let overrunText = "";
							if (hoursOverrun > 24) {
								overrunText = `-${Math.round(hoursOverrun / 24)}d`;
							} else if (hoursOverrun > 1) {
								overrunText = `-${Math.round(hoursOverrun)}h`;
							} else {
								const minsOverrun = Math.round(overrunMs / (1000 * 60));
								overrunText = `-${minsOverrun}m`;
							}
							s3StatusText = `Breached (${overrunText})`;
							s3StatusColor = "#ef4444";
						} else {
							const minsLeft = Math.round(leftMs / (1000 * 60));
							s3StatusText = `${minsLeft}m left`;
							s3StatusColor = "#10b981";
						}
					}
				} else {
					// activeStep is 1 or 2, so L3 is a future step and escalation is stopped
					s3StatusText = "Pending";
					s3StatusColor = "var(--muted)";
				}
			}

			slaHtml += `
				<div class="ds-field" style="margin-top: 4px; margin-bottom: 8px;">
					<div class="ds-label" style="font-weight: 700; color: var(--text-soft); font-size: 11px; letter-spacing: 0.05em;">RESPONSE SLA (TIERS)</div>
				</div>
				<div class="sla-vertical-timeline" style="display: flex; flex-direction: column; gap: 16px; margin: 12px 0 24px 4px; position: relative;">
					<!-- L1 Step -->
					<div class="sla-step-item" style="display: flex; gap: 12px; position: relative;">
						<div style="display: flex; flex-direction: column; align-items: center; width: 20px; position: relative;">
							<div style="width: 2px; background: ${s1LineColor}; position: absolute; top: 20px; height: calc(100% + 16px); z-index: 1;"></div>
							<div style="width: 20px; height: 20px; border-radius: 50%; background: ${s1BgColor}; border: 2px solid ${s1BorderColor}; display: flex; align-items: center; justify-content: center; z-index: 2; color: ${s1TextColor}; font-size: 9px; font-weight: 800;">
								${s1Icon}
							</div>
						</div>
						<div style="flex: 1; min-width: 0;">
							<div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
								<span style="font-size: 12px; font-weight: 600; color: ${s1TitleColor};">L1 Support</span>
								<span class="badge ${l1Assigned ? 'sla-ok' : 'sla-pending'}" style="font-size: 9px; padding: 1.5px 6px; border-radius: 12px; font-weight: 600; display: inline-flex; align-items: center; gap: 4px; border: none; white-space: nowrap;">
									<i class="fa ${l1Assigned ? 'fa-user-check' : 'fa-circle-notch'}" style="font-size: 8px;"></i>
									${l1Assigned ? 'Assigned' : 'Unassigned'}
								</span>
							</div>
							<div style="display: flex; justify-content: space-between; font-size: 11px; color: var(--muted); margin-top: 2px; gap: 8px;">
								<span style="font-weight: 700;">Deadline: ${step1DeadlineText}</span>
								<span style="font-weight: 700; color: ${s1StatusColor}; text-align: right;">${s1StatusText}</span>
							</div>
							${detail.l1_claim_user ? `
								<div style="font-size: 10.5px; color: #10b981; margin-top: 4px; display: flex; align-items: center; gap: 4px;">
									<span style="background: rgba(16, 185, 129, 0.1); padding: 1px 4px; border-radius: 4px; font-weight: 600;">Claimed</span>
									<span>by <strong>${escapeHtml(detail.l1_claim_name)}</strong> at ${formatSlaTime(detail.l1_claim_time)}</span>
								</div>
							` : ''}
							${detail.l2_escalated_user ? `
								<div style="font-size: 10.5px; color: #f59e0b; margin-top: 4px; display: flex; align-items: center; gap: 4px;">
									<span style="background: rgba(245, 158, 11, 0.1); padding: 1px 4px; border-radius: 4px; font-weight: 600;">Escalated</span>
									<span>to L2 (<strong>${escapeHtml(detail.l2_escalated_name)}</strong>) at ${formatSlaTime(detail.l2_escalated_time)}</span>
								</div>
							` : ''}
						</div>
					</div>

					<!-- L2 Step -->
					<div class="sla-step-item" style="display: flex; gap: 12px; position: relative;">
						<div style="display: flex; flex-direction: column; align-items: center; width: 20px; position: relative;">
							<div style="width: 2px; background: ${s2LineColor}; position: absolute; top: 20px; height: calc(100% + 16px); z-index: 1;"></div>
							<div style="width: 20px; height: 20px; border-radius: 50%; background: ${s2BgColor}; border: 2px solid ${s2BorderColor}; display: flex; align-items: center; justify-content: center; z-index: 2; color: ${s2TextColor}; font-size: 9px; font-weight: 800;">
								${s2Icon}
							</div>
						</div>
						<div style="flex: 1; min-width: 0;">
							<div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
								<span style="font-size: 12px; font-weight: 600; color: ${s2TitleColor};">L2 Support</span>
								<span class="badge ${l2Assigned ? 'sla-warn' : 'sla-pending'}" style="font-size: 9px; padding: 1.5px 6px; border-radius: 12px; font-weight: 600; display: inline-flex; align-items: center; gap: 4px; border: none; white-space: nowrap;">
									<i class="fa ${l2Assigned ? 'fa-user-check' : 'fa-circle-notch'}" style="font-size: 8px;"></i>
									${l2Assigned ? 'Assigned' : 'Unassigned'}
								</span>
							</div>
							<div style="display: flex; justify-content: space-between; font-size: 11px; color: var(--muted); margin-top: 2px; gap: 8px;">
								<span style="font-weight: 700;">Deadline: ${step2DeadlineText}</span>
								<span style="font-weight: 700; color: ${s2StatusColor}; text-align: right;">${s2StatusText}</span>
							</div>
							${detail.l2_claim_user ? `
								<div style="font-size: 10.5px; color: #10b981; margin-top: 4px; display: flex; align-items: center; gap: 4px;">
									<span style="background: rgba(16, 185, 129, 0.1); padding: 1px 4px; border-radius: 4px; font-weight: 600;">Claimed</span>
									<span>by <strong>${escapeHtml(detail.l2_claim_name)}</strong> at ${formatSlaTime(detail.l2_claim_time)}</span>
								</div>
							` : ''}
							${detail.l3_escalated_user ? `
								<div style="font-size: 10.5px; color: #f59e0b; margin-top: 4px; display: flex; align-items: center; gap: 4px;">
									<span style="background: rgba(245, 158, 11, 0.1); padding: 1px 4px; border-radius: 4px; font-weight: 600;">Escalated</span>
									<span>to L3 (<strong>${escapeHtml(detail.l3_escalated_name)}</strong>) at ${formatSlaTime(detail.l3_escalated_time)}</span>
								</div>
							` : ''}
						</div>
					</div>

					<!-- L3 Step -->
					<div class="sla-step-item" style="display: flex; gap: 12px; position: relative;">
						<div style="display: flex; flex-direction: column; align-items: center; width: 20px; position: relative;">
							<div style="width: 20px; height: 20px; border-radius: 50%; background: ${s3BgColor}; border: 2px solid ${s3BorderColor}; display: flex; align-items: center; justify-content: center; z-index: 2; color: ${s3TextColor}; font-size: 9px; font-weight: 800;">
								${s3Icon}
							</div>
						</div>
						<div style="flex: 1; min-width: 0;">
							<div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
								<span style="font-size: 12px; font-weight: 600; color: ${s3TitleColor};">L3 Support</span>
								<span class="badge ${l3Assigned ? 'sla-over' : 'sla-pending'}" style="font-size: 9px; padding: 1.5px 6px; border-radius: 12px; font-weight: 600; display: inline-flex; align-items: center; gap: 4px; border: none; white-space: nowrap;">
									<i class="fa ${l3Assigned ? 'fa-user-check' : 'fa-circle-notch'}" style="font-size: 8px;"></i>
									${l3Assigned ? 'Assigned' : 'Unassigned'}
								</span>
							</div>
							<div style="display: flex; justify-content: space-between; font-size: 11px; color: var(--muted); margin-top: 2px; gap: 8px;">
								<span style="font-weight: 700;">Deadline: ${step3DeadlineText}</span>
								<span style="font-weight: 700; color: ${s3StatusColor}; text-align: right;">${s3StatusText}</span>
							</div>
							${detail.l3_claim_user ? `
								<div style="font-size: 10.5px; color: #10b981; margin-top: 4px; display: flex; align-items: center; gap: 4px;">
									<span style="background: rgba(16, 185, 129, 0.1); padding: 1px 4px; border-radius: 4px; font-weight: 600;">Claimed</span>
									<span>by <strong>${escapeHtml(detail.l3_claim_name)}</strong> at ${formatSlaTime(detail.l3_claim_time)}</span>
								</div>
							` : ''}
						</div>
					</div>
				</div>
				<hr style="border-top: 1px solid var(--border); margin: 16px 0;" />
			`;
		}
	} else {
		slaHtml += `
			<div class="ds-field" style="margin-top: 4px;">
				<div class="ds-label" style="font-weight: 700; color: var(--text-soft); font-size: 11px;">RESPONSE SLA (TIERS)</div>
				<div class="ds-val text-muted" style="font-size: 12px;">No Response SLA</div>
			</div>
			<hr style="border-top: 1px solid var(--border); margin: 16px 0;" />
		`;
	}

	// Resolution SLA Due and Progress Bar
	const sla = calculateSLADetails(detail.sla_resolution_by, detail.creation, detail.status === "Resolved" || detail.status === "Closed", detail.agreement_status);
	if (sla) {
		slaHtml += `
			<div class="ds-field">
				<div class="ds-label" style="font-weight: 700; color: var(--text-soft); font-size: 11px;">RESOLUTION SLA</div>
				<div class="ds-val" style="color: ${sla.textColor}; font-weight: 600; font-size: 12px;">
					${formatReadableDate(detail.sla_resolution_by)}${sla.warningIcon}
				</div>
			</div>
			<div style="margin-bottom:16px;">
				<div class="sla-mini-wrap">
					<div class="sla-mini-bar">
						<div class="sla-mini-fill" style="width:${sla.percentElapsed}%;background:${sla.barColor};"></div>
					</div>
					<span style="font-size:11px;color:${sla.textColor};font-weight:600;white-space:nowrap;">
						${sla.timeText}
					</span>
				</div>
			</div>
		`;
	} else {
		slaHtml += `
			<div class="ds-field">
				<div class="ds-label" style="font-weight: 700; color: var(--text-soft); font-size: 11px;">RESOLUTION SLA</div>
				<div class="ds-val text-muted" style="font-size: 12px;">No SLA</div>
			</div>
		`;
	}

	// Vendor SLA (calculated from creation to closed/now) - only displayed if data is present
	if (detail.vendor_escalations && detail.vendor_escalations.length > 0) {
		slaHtml += `
			<div class="ds-field" style="margin-top: 12px; margin-bottom: 8px;">
				<div class="ds-label" style="font-weight: 700; color: var(--text-soft); font-size: 11px;">VENDOR SLA</div>
			</div>
			<div class="vendor-sla-list" style="margin-bottom: 16px; display: flex; flex-direction: column; gap: 12px;">
		`;
		detail.vendor_escalations.forEach(esc => {
			const creationDate = parseDateTime(esc.creation);
			const isClosed = esc.escalation_status === "Closed by Vendor" || (esc.escalation_status && esc.escalation_status.toLowerCase() === "closed by vendor");
			const endDate = isClosed ? parseDateTime(esc.modified) : new Date();

			let durationText = "N/A";
			if (creationDate && endDate) {
				const diffSeconds = Math.max(0, Math.floor((endDate - creationDate) / 1000));
				durationText = formatReadableDuration(diffSeconds);
			}

			const barColor = isClosed ? "#10b981" : "#ef4444";
			const textColor = isClosed ? "var(--success)" : "var(--danger)";
			const statusLabelText = isClosed ? "Closed by Vendor" : (esc.escalation_status || "Created");

			slaHtml += `
				<div style="margin-bottom: 8px;">
					<div class="ds-field" style="margin-bottom: 4px;">
						<div class="ds-val" style="color: var(--text); font-weight: 600; font-size: 12px;">
							${formatReadableDate(esc.creation)}
						</div>
					</div>
					<div class="sla-mini-wrap">
						<div class="sla-mini-bar">
							<div class="sla-mini-fill" style="width: 100%; background: ${barColor};"></div>
						</div>
						<span style="font-size:11px; color: ${textColor}; font-weight: 600; white-space: nowrap;">
							${statusLabelText} (${durationText})
						</span>
					</div>
				</div>
			`;
		});
		slaHtml += `</div><hr style="border-top: 1px solid var(--border); margin: 16px 0;" />`;
	}

	slaHtml += `
		<div class="ds-field">
			<div class="ds-label">Opened</div>
			<div class="ds-val">${formatReadableDate(detail.creation)}</div>
		</div>
		<div class="ds-field">
			<div class="ds-label">Last Updated</div>
			<div class="ds-val">${formatReadableDate(detail.modified)}</div>
		</div>
	`;

	if (detail.custom_oem_id) {
		slaHtml += `
			<div class="ds-field">
				<div class="ds-label">Vendor Case ID</div>
				<div class="ds-val accent">${escapeHtml(detail.custom_oem_id)}</div>
			</div>
		`;
	}

	// Time Logs Integration
	const logs = detail.time_logs || [];
	if (logs.length) {
		const sortedLogs = logs.slice().sort((a, b) => {
			const aTime = a.from_time ? new Date(a.from_time.replace(" ", "T")).getTime() : 0;
			const bTime = b.from_time ? new Date(b.from_time.replace(" ", "T")).getTime() : 0;
			return bTime - aTime;
		});

		slaHtml += `
			<hr style="border-top: 1px dashed var(--border); margin: 16px 0;" />
			<div class="ds-field">
				<div class="ds-label" style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 8px;">
					<span>TIME LOGS</span>
					<span class="badge" style="background:var(--accent-bg); color:var(--accent); font-size:10px; padding: 2px 6px; border-radius: 10px;">${logs.length} Entries</span>
				</div>
				<div class="time-logs-list">
		`;

		sortedLogs.forEach(log => {
			const userInitials = log.user ? log.user.split('@')[0].substring(0, 2).toUpperCase() : "U";
			const durationText = formatReadableDuration(log.time_duration);
			const fromFormatted = log.from_time ? frappe.datetime.str_to_user(log.from_time) : "-";
			const toFormatted = log.to_time ? frappe.datetime.str_to_user(log.to_time) : "Active";

			slaHtml += `
				<div class="time-log-item" style="background:var(--surface-2); border:1px solid var(--border); border-radius:6px; padding:10px; margin-bottom:8px; display:flex; flex-direction:column; gap:6px;">
					<div style="display:flex; align-items:center; gap:8px;">
						<div style="width:24px; height:24px; border-radius:50%; background:var(--accent); color:white; display:flex; align-items:center; justify-content:center; font-size:10px; font-weight:bold;" title="${escapeHtml(log.user)}">
							${userInitials}
						</div>
						<div style="flex:1; min-width:0; display:flex; flex-direction:column;">
							<span style="font-size:12px; font-weight:600; color:var(--text); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escapeHtml(log.user)}">${log.user}</span>
							<span style="font-size:11px; color:var(--muted); margin-top: 1px;"><i class="fa fa-hourglass-half" style="margin-right:4px; color:var(--accent);"></i>${durationText}</span>
						</div>
					</div>
					<div style="display:flex; flex-direction:column; font-size:11px; color:var(--text); gap:2px; border-top:1px solid var(--border); padding-top:4px;">
						<div><span style="color:var(--muted);">From:</span> ${fromFormatted}</div>
						<div><span style="color:var(--muted);">Till:</span> <span style="${!log.to_time ? 'color:var(--success); font-weight:600;' : ''}">${toFormatted}</span></div>
					</div>
				</div>
			`;
		});

		slaHtml += `
				</div>
			</div>
		`;
	}

	container.innerHTML = slaHtml;
}

/**
 * Renders the asset/warranty renewal cards in the ticket detail panel.
 * Displays each active renewal with its product, AMC dates, and days remaining.
 *
 * @param {Object[]} activeRenewals - Array of active renewal records.
 */
function renderDetailAssetWarranty(activeRenewals) {
	const container = document.getElementById("d-asset-warranty");
	if (!container) return;

	const rows = Array.isArray(activeRenewals) ? activeRenewals : [];
	if (!rows.length) {
		container.innerHTML = '<p class="text-muted">No active renewals available for this ticket.</p>';
		return;
	}

	const html = rows.map((row, idx) => {
		const item = escapeHtml(row.item || row.item_name || "Asset");
		const renewalId = escapeHtml(row.renewal_id || "");
		const startDate = row.start_date ? formatShortDate(row.start_date) : "";
		const endDate = row.end_date ? formatShortDate(row.end_date) : "";
		const quantity = row.quantity != null ? escapeHtml(row.quantity) : "-";
		const amount = row.amount != null ? `₹${escapeHtml(row.amount)}` : "-";

		return `
			<div class="warranty-row" style="margin-bottom:12px;">
				<div class="warranty-ic ic-blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<rect x="2" y="3" width="20" height="14" rx="2" />
					<line x1="8" y1="21" x2="16" y2="21" />
					<line x1="12" y1="17" x2="12" y2="21" />
				</svg></div>
				<div>
					<div class="warranty-name">${item}</div>
					<div class="warranty-exp">${renewalId ? `${renewalId} · ` : ""}${endDate || ""} ${quantity ? ` · Qty: ${quantity}` : ""}</div>
				</div>
			</div>		
		`;
	}).join("");

	container.innerHTML = html;
}

/* ─── DATE & FORMAT UTILITIES ─── */

/**
 * Formats a date string into a short "DD Mon YYYY" display format.
 *
 * @param {string} value - ISO date string.
 * @returns {string} Formatted date, or empty string if invalid.
 */
function formatShortDate(value) {
	const dt = new Date(value);
	if (Number.isNaN(dt.getTime())) return String(value || "");

	const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
	return `${dt.getDate()} ${monthNames[dt.getMonth()]} ${dt.getFullYear()}`;
}

/**
 * Renders the contacts list in the ticket detail panel.
 * Shows each contact's name, email, phone, designation, and TPOC status,
 * with edit / delete action buttons.
 *
 * @param {Object[]} contactList - Array of contact child-table rows.
 */
function renderDetailContacts(contactList, detail = {}) {
	const container = document.getElementById("d-contact-list");
	if (!container) return;

	if (detail && detail.ticket_type === "Internal") {
		const name = escapeHtml(detail.person_name || "Internal Requester");
		const empId = detail.employee_id ? escapeHtml(detail.employee_id) : "";
		const dept = detail.department ? escapeHtml(detail.department) : "";
		const loc = (detail.location || detail.custom_location) ? escapeHtml(detail.location || detail.custom_location) : "";
		const email = detail.contact_email ? escapeHtml(detail.contact_email) : "";
		const phone = detail.contact_number ? escapeHtml(detail.contact_number) : "";

		function copyTextInternal(text) {
			if (!text) return;
			const doAlert = () => frappe.show_alert({ message: __("Copied to clipboard: {0}", [text]), indicator: "green" });
			if (navigator.clipboard && window.isSecureContext) {
				navigator.clipboard.writeText(text).then(doAlert).catch(() => fallback());
			} else {
				fallback();
			}
			function fallback() {
				const ta = document.createElement("textarea");
				ta.value = text;
				ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;";
				document.body.appendChild(ta);
				ta.focus(); ta.select();
				try { document.execCommand("copy"); doAlert(); } catch (e) { /* silent */ }
				document.body.removeChild(ta);
			}
		}

		let infoGrid = '';
		if (dept) {
			infoGrid += `<div class="tl-copy-item" data-copy-text="${dept}" title="Click to copy Department" style="display: flex; align-items: center; gap: 8px; font-size: 12.5px; cursor: pointer; padding: 3px 4px; border-radius: 6px; transition: background 0.15s ease;">
				<div style="width: 26px; height: 26px; border-radius: 6px; background: rgba(59, 130, 246, 0.1); color: #3b82f6; display: flex; align-items: center; justify-content: center; flex-shrink: 0;" title="Department">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:13px;height:13px;"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/></svg>
				</div>
				<div style="min-width: 0;"><strong style="color:var(--text, #1e293b); font-weight: 600; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${dept}</strong></div>
			</div>`;
		}
		if (loc) {
			infoGrid += `<div class="tl-copy-item" data-copy-text="${loc}" title="Click to copy Location" style="display: flex; align-items: center; gap: 8px; font-size: 12.5px; cursor: pointer; padding: 3px 4px; border-radius: 6px; transition: background 0.15s ease;">
				<div style="width: 26px; height: 26px; border-radius: 6px; background: rgba(239, 68, 68, 0.1); color: #ef4444; display: flex; align-items: center; justify-content: center; flex-shrink: 0;" title="Location / Office">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:13px;height:13px;"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
				</div>
				<div style="min-width: 0;"><strong style="color:var(--text, #1e293b); font-weight: 600; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${loc}</strong></div>
			</div>`;
		}
		if (email) {
			infoGrid += `<div class="tl-copy-item" data-copy-text="${email}" title="Click to copy Email" style="display: flex; align-items: center; gap: 8px; font-size: 12.5px; cursor: pointer; padding: 3px 4px; border-radius: 6px; transition: background 0.15s ease;">
				<div style="width: 26px; height: 26px; border-radius: 6px; background: rgba(13, 110, 253, 0.1); color: #0d6efd; display: flex; align-items: center; justify-content: center; flex-shrink: 0;" title="Email Address">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:13px;height:13px;"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
				</div>
				<div style="min-width: 0; overflow: hidden; text-overflow: ellipsis;"><span style="color:#0d6efd; font-weight: 600; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${email}">${email}</span></div>
			</div>`;
		}
		if (phone) {
			infoGrid += `<div class="tl-copy-item" data-copy-text="${phone}" title="Click to copy Phone" style="display: flex; align-items: center; gap: 8px; font-size: 12.5px; cursor: pointer; padding: 3px 4px; border-radius: 6px; transition: background 0.15s ease;">
				<div style="width: 26px; height: 26px; border-radius: 6px; background: rgba(16, 185, 129, 0.1); color: #10b981; display: flex; align-items: center; justify-content: center; flex-shrink: 0;" title="Phone Number">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:13px;height:13px;"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
				</div>
				<div style="min-width: 0;"><strong style="color:var(--text, #1e293b); font-weight: 600; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${phone}</strong></div>
			</div>`;
		}

		container.innerHTML = `
			<div style="background: var(--surface-2, #f8fafc); border: 1px solid var(--border, #e2e8f0); border-radius: 12px; padding: 14px; margin-top: 4px;">
				<div style="display: flex; align-items: center; gap: 12px; margin-bottom: ${infoGrid ? '12px' : '0'}; border-bottom: ${infoGrid ? '1px solid var(--border, #e2e8f0)' : 'none'}; padding-bottom: ${infoGrid ? '10px' : '0'};">
					<div style="width: 40px; height: 40px; border-radius: 50%; background: linear-gradient(135deg, #3b82f6, #1d4ed8); color: #fff; font-weight: 700; display: flex; align-items: center; justify-content: center; font-size: 15px; flex-shrink: 0;">
						${name.substring(0, 1).toUpperCase()}
					</div>
					<div>
						<div class="tl-copy-item" data-copy-text="${name}" title="Click to copy Name" style="font-weight: 700; font-size: 14px; color: var(--text, #1e293b); cursor: pointer; display: inline-block;">${name}</div>
						${empId ? `<div class="tl-copy-item" data-copy-text="${empId}" title="Click to copy Employee ID" style="font-size: 11.5px; color: var(--muted, #64748b); cursor: pointer;"><strong style="color:var(--accent,#3b82f6);">${empId}</strong></div>` : ''}
					</div>
				</div>
				${infoGrid ? `<div style="display: flex; flex-direction: column; gap: 8px; font-size: 12.5px;">${infoGrid}</div>` : ''}
			</div>
		`;

		// Attach click listener for copying text to clipboard
		container.querySelectorAll(".tl-copy-item").forEach((item) => {
			item.addEventListener("click", (e) => {
				e.preventDefault();
				e.stopPropagation();
				const text = item.getAttribute("data-copy-text");
				if (text) copyTextInternal(text);
			});
		});

		return;
	}

	const rows = Array.isArray(contactList) ? contactList : [];

	if (!rows.length) {
		container.innerHTML = `
			<div style="border:2px dashed rgba(0,0,0,0.12);border-radius:12px;padding:32px;text-align:center;color:#9ca3af;">
				<i class="fa fa-user-plus" style="font-size:28px;display:block;margin-bottom:8px;color:#d1d5db;"></i>
				<div style="font-size:13px;font-weight:500;margin-bottom:4px;">No contacts added yet</div>
				<div style="font-size:12px;">Click <strong>Add Contact</strong> to pick from customer's contacts</div>
			</div>`;
		return;
	}

	// ── clipboard helper (mirrors customer list copyToClipboard) ──────────────
	function copyText(text) {
		if (!text) return;
		const doAlert = () => frappe.show_alert({ message: __("Copied to clipboard: {0}", [text]), indicator: "green" });
		if (navigator.clipboard && window.isSecureContext) {
			navigator.clipboard.writeText(text).then(doAlert).catch(() => fallback());
		} else {
			fallback();
		}
		function fallback() {
			const ta = document.createElement("textarea");
			ta.value = text;
			ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;";
			document.body.appendChild(ta);
			ta.focus(); ta.select();
			try { document.execCommand("copy"); doAlert(); } catch (e) { /* silent */ }
			document.body.removeChild(ta);
		}
	}

	const html = rows.map((row, idx) => {
		const displayName = (row.user_name || "").split("-")[0].trim() || row.user_name || "Unnamed Contact";
		const av = displayName.substring(0, 1).toUpperCase();
		const colors = ["#3b7ef8", "#16a34a", "#d97706", "#7c3aed", "#dc2626", "#0891b2"];
		const color = colors[idx % colors.length];
		const email = escapeHtml(row.email_id || "");
		const mobile = escapeHtml(row.mobile_no || "");
		const designation = escapeHtml(row.designation || "");
		const tpoc = row.tpoc ? "TPOC" : "";

		const emailRow = email
			? `<div class="tl-con-info-row" data-copy-text="${escapeHtml(row.email_id || '')}" title="Click to copy email"
				style="display:flex;align-items:center;gap:6px;margin-top:5px;font-size:12px;color:#3b7ef8;word-break:break-all;">
				<i class="fa fa-envelope" style="font-size:12px;color:#9ca3af;flex-shrink:0;"></i>
				<span style="flex:1;">${email}</span>
			</div>`
			: "";

		const mobileRow = mobile
			? `<div class="tl-con-info-row" data-copy-text="${escapeHtml(row.mobile_no || '')}" title="Click to copy phone"
				style="display:flex;align-items:center;gap:6px;margin-top:3px;font-size:12px;color:#374151;word-break:break-all;">
				<i class="fa fa-phone" style="font-size:12px;color:#9ca3af;flex-shrink:0;"></i>
				<span style="flex:1;">${mobile}</span>
			</div>`
			: "";

		return `
			<div class="tl-con-card tl-con-card-hover" style="background:#fff;border:1px solid rgba(0,0,0,0.09);border-radius:14px;padding:16px 18px;display:flex;align-items:center;gap:14px;box-shadow:0 1px 6px rgba(0,0,0,0.06);position:relative;">
				<!-- Avatar -->
				<div style="width:42px;height:42px;border-radius:50%;background:${color}1a;border:2px solid ${color}33;
						display:flex;align-items:center;justify-content:center;font-family:'DM Sans',sans-serif;
						font-size:16px;font-weight:700;color:${color};flex-shrink:0;">${av}</div>
				<!-- Info -->
				<div style="flex:1;min-width:0;">
					<div class="tl-con-name-row" style="font-family:'DM Sans',sans-serif;font-size:14px;font-weight:600;color:#111827;display:flex;align-items:center;gap:6px;overflow:hidden;">
						<a href="/app/contact-list/${encodeURIComponent(row.user_name || '')}" style="color:#111827;text-decoration:none !important;font-weight:600;display:inline-block;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" onmouseover="this.style.textDecoration='underline'" onmouseout="this.style.textDecoration='none'">
							${escapeHtml(displayName)}
						</a>
					</div>
					${designation ? `<div style="font-size:11px;color:#6b7280;margin-top:3px;">${designation}</div>` : ""}
					${emailRow}
					${mobileRow}
					${tpoc ? `<div style="display:inline-flex;align-items:center;margin-top:6px;padding:2px 8px;border-radius:20px;background:rgba(59,126,248,0.08);font-size:10px;font-weight:600;color:#3b7ef8;">${tpoc}</div>` : ""}
				</div>
				<!-- Remove -->
				<button class="tl-con-card-remove" data-con-idx="${idx}"
					style="position:absolute;top:10px;right:10px;width:24px;height:24px;border-radius:50%;
						border:1px solid rgba(0,0,0,0.08);background:transparent;color:#9ca3af;cursor:pointer;
						display:flex;align-items:center;justify-content:center;font-size:12px;padding:0;"
					title="Remove">
					<i class="fa fa-trash-can"></i>
				</button>
			</div>`;
	}).join("");

	container.innerHTML = html;

	// ── Remove buttons ──────────────────────────────────────────────────────
	container.querySelectorAll(".tl-con-card-remove").forEach((btn) => {
		btn.addEventListener("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const idx = parseInt(btn.getAttribute("data-con-idx"));
			if (rows[idx] && rows[idx].name) {
				deleteDetailContact(rows[idx].name);
			}
		});
	});

	// ── Email / Phone row — click anywhere copies ───────────────────────────
	container.querySelectorAll(".tl-con-info-row").forEach((row) => {
		row.addEventListener("click", (e) => {
			e.stopPropagation();
			const text = row.dataset.copyText;
			if (text) copyText(text);
		});
	});
}


/**
 * Fetches and renders file attachments for the given issue.
 * Displays each file with an icon, name, size, uploader, and download link.
 * Also wires up the "Upload Attachment" button.
 *
 * @param {string} issueName - Issue name used to query attached files.
 */
function renderDetailAttachments(issueName) {
	const listNode = document.getElementById("issue-attachments-list");
	if (!listNode) return;

	if (!issueName) {
		listNode.innerHTML = '<span class="text-muted">No attachments to show.</span>';
		return;
	}

	listNode.innerHTML = '<span class="text-muted">Loading attachments...</span>';
	const isAdmin = frappe.user_roles.includes("Administrator");

	const renderList = (files) => {
		if (!files || !files.length) {
			listNode.innerHTML = '<span class="text-muted">No attachments yet.</span>';
			return;
		}

		const html = files.map((file) => {
			const label = escapeHtml(file.file_name || file.file_url || file.name || "");
			const url = file.file_url ? encodeURI(file.file_url) : "";
			const link = url
				? `<a href="${url}" target="_blank" rel="noopener noreferrer" class="attach-link" title="${label}">${label}</a>`
				: `<span class="attach-link text-muted" title="${label}">${label}</span>`;
			const deleteButton = isAdmin
				? `<button class="btn btn-link btn-sm text-danger p-0 attachment-delete" data-file-name="${escapeHtml(file.name)}" title="Delete attachment"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px;"><path d="M3 6h18" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="M9 6V4h6v2" /></svg></button>`
				: "";

			return `
				<div class="attach-item">
					<div class="attach-ic ${getAttachmentIconClass(file.file_name || file.file_url || file.name || "")}">${getAttachmentBadge(file.file_name || file.file_url || file.name || "")}</div>
					<div style="flex:1;min-width:0;">
						<div class="attach-name">${link}</div>
						<div class="attach-sz">${escapeHtml(formatAttachmentMeta(file))}</div>
					</div>
					${deleteButton}
				</div>
			`;
		}).join("");

		listNode.innerHTML = html;

		if (isAdmin) {
			listNode.querySelectorAll(".attachment-delete").forEach((btn) => {
				btn.addEventListener("click", (event) => {
					event.preventDefault();
					event.stopPropagation();
					const fileName = btn.dataset.fileName;
					if (!fileName) return;

					frappe.confirm(
						"Delete this attachment?",
						() => {
							listNode.innerHTML = '<span class="text-muted">Removing attachment...</span>';
							frappe.call({
								method: "frappe.client.delete",
								args: {
									doctype: "File",
									name: fileName,
								},
								callback: () => {
									frappe.show_alert({ message: "Attachment removed", indicator: "green" });
									renderDetailAttachments(issueName);
								},
								error: (err) => {
									console.error("Attachment delete failed", err);
									frappe.msgprint({ message: "Unable to delete attachment", indicator: "red" });
									renderDetailAttachments(issueName);
								}
							});
						}
					);
				});
			});
		}
	};

	frappe.db.get_list("File", {
		fields: ["name", "file_name", "file_url", "creation", "owner"],
		filters: {
			attached_to_doctype: "Issue",
			attached_to_name: issueName,
			is_folder: 0
		},
		order_by: "creation desc",
		limit: 50
	}).then((files) => {
		renderList(files);
	}).catch((err) => {
		console.error("Failed to load attachments", err);
		listNode.innerHTML = '<span class="text-danger">Unable to load attachments</span>';
	});

	const addBtn = document.getElementById("add-attachment-btn");
	if (addBtn) {
		addBtn.onclick = (event) => {
			event.preventDefault();
			if (!issueName) {
				frappe.msgprint("No issue selected.");
				return;
			}

			new frappe.ui.FileUploader({
				doctype: "Issue",
				docname: issueName,
				allow_multiple: true,
				make_attachments_public: true,
				restrictions: { max_file_size: 2 * 1024 * 1024 },
				upload_notes: "Max file size: 2 MB.",
				on_success(file) {
					frappe.show_alert({ message: "Attachment added", indicator: "green" });
					renderDetailAttachments(issueName);
				}
			});
		};
	}
}

/**
 * Returns a CSS class name representing the file-type badge colour for a
 * given file name (PDF → red, DOCX → blue, XLSX → green, etc.).
 *
 * @param {string} fileName
 * @returns {string} CSS class name.
 */
function getAttachmentBadge(fileName) {
	const ext = String(fileName || "").split(".").pop().toLowerCase();
	switch (ext) {
		case "png":
		case "jpg":
		case "jpeg":
		case "gif":
			return "IMG";
		case "pdf":
			return "PDF";
		case "xls":
		case "xlsx":
			return "XLS";
		case "doc":
		case "docx":
			return "DOC";
		default:
			return ext.toUpperCase() || "FILE";
	}
}

/**
 * Returns a Tabler icon CSS class for a given file type.
 *
 * @param {string} fileName
 * @returns {string} Icon class (e.g. "ti ti-file-type-pdf").
 */
function getAttachmentIconClass(fileName) {
	const ext = String(fileName || "").split(".").pop().toLowerCase();
	switch (ext) {
		case "png":
		case "jpg":
		case "jpeg":
		case "gif":
			return "aic-img";
		case "pdf":
			return "aic-pdf";
		case "xls":
		case "xlsx":
			return "aic-xls";
		default:
			return "aic-file";
	}
}

/**
 * Builds a short meta string for an attachment (e.g. "120 KB · John Doe").
 *
 * @param {Object} file - File document object.
 * @returns {string} Formatted meta string.
 */
function formatAttachmentMeta(file) {
	const owner = file.owner || "Unknown";
	const created = file.creation ? formatReadableDate(file.creation) : "Unknown date";
	return `${owner} · ${created}`;
}

// Types that belong to "Doc & Changes" tab
const ACTIVITY_DOC_TYPES = new Set([
	"Comment", "Status Change", "Created", "Assigned", "Assignment Completed",
	"File Attached", "File Removed", "Attachment", "Attachment Removed",
	"Info Added", "Info", "Label", "Label Added", "Workflow", "Workflow Updated",
	"Edit", "Edited", "Updated", "Submitted", "Cancelled", "Deleted",
	"Shared", "Unshared", "Bot", "Bot Activity", "Relinked", "Document Created"
]);
// Types that belong to "Email & Communication" tab
const ACTIVITY_EMAIL_TYPES = new Set([
	"Communication", "Notification"
]);

function _buildTimelineHTML(items) {
	if (!items.length) {
		return '<div class="tl-empty"><p style="color:var(--muted);font-size:13px;margin:0;">No activity found.</p></div>';
	}

	const getActivityIcon = (type) => {
		const icons = {
			"Comment": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" /></svg>',
			"Communication": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="2,4 12,13 22,4"/></svg>',
			"Notification": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
			"Status Change": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 11-2.12-9.36L23 10"/></svg>',
			"Created": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
			"Document Created": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
			"Assigned": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
			"File Attached": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48"/></svg>',
			"Info Added": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
			"Time Log": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
		};
		return icons[type] || icons["Status Change"];
	};

	const getActivityColor = (type) => {
		const colors = {
			"Comment": "td-comment",
			"Communication": "td-comment",
			"Notification": "td-comment",
			"Status Change": "td-status",
			"Created": "td-create",
			"Document Created": "td-create",
			"Assigned": "td-assign",
			"Assignment Completed": "td-assign",
			"File Attached": "td-vendor",
			"Attachment": "td-vendor",
			"Info Added": "td-assign",
			"Info": "td-assign",
			"Time Log": "td-status",
		};
		return colors[type] || "td-status";
	};

	const formatRelativeTime = (timestamp) => {
		if (!timestamp) return "";
		const now = new Date();
		const date = parseDate(timestamp);
		if (!date) return timestamp;
		const diffMs = now - date;
		const diffMins = Math.floor(diffMs / 60000);
		const diffHours = Math.floor(diffMins / 60);
		const diffDays = Math.floor(diffHours / 24);
		if (diffMins < 1) return "now";
		if (diffMins < 60) return `${diffMins}m ago`;
		if (diffHours < 24) return `${diffHours}h ago`;
		if (diffDays < 7) return `${diffDays}d ago`;
		return formatReadableDate(timestamp);
	};

	// ── Pre-pass: compute the ticket status at the moment of each activity ──
	// Items are displayed newest-first; walk oldest-first to track status changes.
	const itemsForStatus = [...items].reverse(); // oldest → newest
	let _trackedStatus = 'Created';
	itemsForStatus.forEach(item => {
		if (item.type === 'Status Change' && item.description) {
			const m = item.description.match(/from\s+(.+?)\s+to\s+(.+?)\.?$/i);
			if (m) {
				// The status change event itself carries the NEW status
				item._statusAtTime = m[2].replace(/\.$/, '').trim();
				_trackedStatus = item._statusAtTime;
				return;
			}
		}
		// Every other event gets the status that was current at that time
		item._statusAtTime = _trackedStatus;
	});
	// (items is still in newest-first order for display — the reverse was a copy)

	return items.map((row, idx) => {
		const dotClass = getActivityColor(row.type);
		const icon = getActivityIcon(row.type);
		const connector = idx < items.length - 1 ? '<div class="tl-connector"></div>' : '';
		const title = escapeHtml(row.title || row.type || "Activity");
		const by = escapeHtml(row.by || "System");
		const stamp = row.timestamp || "";               // ISO string — used for date math
		const displayStamp = row.display               // pre-formatted human string from server
			? escapeHtml(row.display)
			: escapeHtml(formatReadableDate(stamp));    // fallback: format the ISO string
		const relativeTime = formatRelativeTime(stamp);

		// ── Status-at-time badge ──────────────────────────────────────────────
		const statusAtTime = row._statusAtTime || '';
		const statusSlug = statusAtTime.toLowerCase().replace(/\s+/g, '-');
		const statusBadgeHtml = statusAtTime
			? `<span class="tl-cur-status tl-status-badge tl-status-${statusSlug}" title="Ticket status at this point">${escapeHtml(statusAtTime)}</span>`
			: '';

		let contentHtml = '';
		if (row.description) {
			const desc = row.description;
			const t = row.type || '';

			if (row.is_html) {
				// Build email metadata header (To, CC, Subject) for Communication items
				let emailMetaHtml = '';
				if (t === 'Communication') {
					let senderStr = row.sender || '';
					const senderFullName = row.sender_full_name || row.by || '';
					if (senderStr && senderFullName && senderStr !== senderFullName && !senderStr.includes('<')) {
						senderStr = `${senderFullName} <${senderStr}>`;
					} else if (!senderStr && senderFullName) {
						senderStr = senderFullName;
					}
					const fromVal = escapeHtml(senderStr);
					const toVal = escapeHtml(row.recipients || '');
					const ccVal = escapeHtml(row.cc || '');
					const subjVal = escapeHtml(row.subject || '');
					const fromRow = fromVal ? `<div class="tl-email-meta-row tl-email-meta-from"><span class="tl-email-meta-label">From</span><span class="tl-email-meta-value">${fromVal}</span></div>` : '';
					const toRows = toVal ? `<div class="tl-email-meta-row"><span class="tl-email-meta-label">To</span><span class="tl-email-meta-value">${toVal}</span></div>` : '';
					const ccRows = ccVal ? `<div class="tl-email-meta-row"><span class="tl-email-meta-label">CC</span><span class="tl-email-meta-value">${ccVal}</span></div>` : '';
					const subjRow = subjVal ? `<div class="tl-email-meta-row tl-email-meta-subject"><span class="tl-email-meta-label">Subject</span><span class="tl-email-meta-value">${subjVal}</span></div>` : '';
					if (fromRow || toRows || ccRows || subjRow) {
						emailMetaHtml = `<div class="tl-email-meta">${fromRow}${toRows}${ccRows}${subjRow}</div>`;
					}
				}

				// Raw HTML from server (e.g. Communication email body) — render collapsed if long
				const plainText = desc.replace(/<[^>]*>/g, '').trim();
				if (plainText.length > 150 || desc.length > 300) {
					contentHtml = `
						${emailMetaHtml}
						<div class="tl-content-html collapsed">${desc}</div>
						<button type="button" class="btn-toggle-email" onclick="window.toggleEmailExpand(this)">
							<span>Show More</span>
							<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
						</button>
					`;
				} else {
					contentHtml = `${emailMetaHtml}<div class="tl-content-html">${desc}</div>`;
				}
			} else if (t === 'Comment') {
				// User comment — chat bubble style
				const safe = escapeHtml(desc).replace(/\n/g, '<br>');
				contentHtml = `<div class="tl-comment-bubble">${safe}</div>`;
			} else if (t === 'Status Change') {
				// Status change — render status names as colored badge pills
				const statusBadge = (s) => {
					const slug = s.toLowerCase().replace(/\s+/g, '-');
					return `<span class="tl-status-badge tl-status-${slug}">${escapeHtml(s)}</span>`;
				};
				const m = desc.match(/from\s+(.+?)\s+to\s+(.+?)\.?$/i);
				let safe;
				if (m) {
					const fromStatus = m[1].trim();
					const toStatus = m[2].replace(/\.$/, '').trim();
					safe = `${statusBadge(fromStatus)}<span class="tl-status-arrow">→</span>${statusBadge(toStatus)}`;
				} else {
					safe = escapeHtml(desc);
				}
				contentHtml = `<div class="tl-desc-line tl-status-change-line">${safe}</div>`;
			} else if (t.includes('Info') || t === 'Label' || t === 'Label Added') {
				// Info / label entries
				const safe = escapeHtml(desc).replace(/\n/g, '<br>');
				contentHtml = `<div class="tl-info-box"><span class="info-label">ℹ️ Info</span><p>${safe}</p></div>`;
			} else {
				// All other system events (Assigned, Created, File Attached, Workflow, etc.)
				// Show as a clean muted description line — no box, no icon label
				const safe = escapeHtml(desc).replace(/\n/g, '<br>');
				contentHtml = `<div class="tl-desc-line">${safe}</div>`;
			}
		}

		return `
			<div class="tl-item">
				<div class="tl-dot-col">
					<div class="tl-dot ${dotClass}">
						${icon}
					</div>
					${connector}
				</div>
				<div class="tl-body">
					<div class="tl-hd">
						<div class="tl-hd-left">
							<span class="tl-author">${by}</span>
							<span class="tl-action">${title}</span>
							${statusBadgeHtml}
						</div>
						<span class="tl-time" title="${displayStamp}">${relativeTime || displayStamp}</span>
					</div>
					${contentHtml}
				</div>
			</div>
		`;
	}).join("");
}

window.toggleEmailExpand = function (btn) {
	const wrapper = btn.previousElementSibling;
	if (!wrapper) return;
	const isCollapsed = wrapper.classList.contains("collapsed");
	if (isCollapsed) {
		wrapper.classList.remove("collapsed");
		btn.classList.add("expanded");
		btn.querySelector("span").textContent = "Show Less";
	} else {
		wrapper.classList.add("collapsed");
		btn.classList.remove("expanded");
		btn.querySelector("span").textContent = "Show More";
		wrapper.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
	}
};

// Cached full activity list for the current ticket (set by renderDetailTimeline)
let _currentActivityAll = [];

/**
 * Renders the activity timeline in the ticket detail panel.
 * Groups activity items by date and renders them using _buildTimelineHTML.
 *
 * @param {Object[]} activity - Array of timeline item objects from the server.
 */
function renderDetailTimeline(activity) {
	_currentActivityAll = activity || [];

	const timelineNode = document.getElementById("d-activity-timeline");

	// Update count badge: show total events count
	const totalCount = _currentActivityAll.length;
	setText("d-activity-count", `${totalCount} events`);

	if (!timelineNode) return;
	timelineNode.innerHTML = _buildTimelineHTML(_currentActivityAll);
}


/**
 * Formats a datetime string into a human-readable relative or absolute date
 * label (e.g. "Today", "Yesterday", "3 Jun 2025").
 *
 * @param {string} value - ISO datetime string.
 * @returns {string} Human-readable date label.
 */
function formatReadableDate(value) {
	if (!value) return "-";
	let dt = null;

	if (frappe.datetime && frappe.datetime.str_to_obj) {
		dt = frappe.datetime.str_to_obj(value);
	}

	if (!dt) {
		dt = parseDate(value);
	}

	if (!dt) return String(value);

	const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
	const day = dt.getDate();
	const month = months[dt.getMonth()];
	const year = dt.getFullYear();
	const hour24 = dt.getHours();
	const minutes = String(dt.getMinutes()).padStart(2, "0");
	const meridiem = hour24 >= 12 ? "PM" : "AM";
	const hour12 = hour24 % 12 || 12;

	return `${day} ${month} ${year}, ${hour12}:${minutes} ${meridiem}`;
}

/**
 * Escapes special HTML characters in a string to prevent XSS when
 * inserting user-supplied content into innerHTML.
 *
 * @param {string|null|undefined} value - Raw string to escape.
 * @returns {string} HTML-safe string.
 */
function escapeHtml(value) {
	return String(value || "")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/\"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

/* ─── DATA MAPPING UTILITIES ─── */

/**
 * Maps a raw Issue document from the server to the normalised queue row
 * object used throughout the UI.
 *
 * @param {Object} issue - Raw Issue document.
 * @returns {Object} Normalised queue item.
 */
function mapIssueToQueue(issue) {
	const userId = frappe.session.user;
	const userName = frappe.session.user_fullname || "Current User";
	const assignees = getAssignedUsers(issue._assign);
	const status = normalizeIssueStatus(issue.status);
	const priority = normalizeIssuePriority(issue.priority);

	const isAssigned = !!issue.working_agent;
	const workingAgentName = isAssigned ? (issue.working_agent === userId ? userName : issue.working_agent) : "Unassigned";
	const isMine = isAssigned && issue.working_agent === userId;
	const slaResolutionBy = parseDate(issue.sla_resolution_by);
	const queryType = issue.custom_query_type || issue.issue_type || "";

	return {
		id: issue.name,
		title: issue.subject || issue.name,
		customer: issue.customer || issue.raised_by || "Customer",
		company: "Issue",
		asset: queryType,
		assetType: pickAssetType(queryType),
		category: queryType,
		priority,
		status,
		ticket_type: issue.ticket_type || "External",
		sla: formatSlaDueLabel(slaResolutionBy),
		slaStatus: computeSlaStatus(slaResolutionBy, status, issue.agreement_status),
		creation: issue.creation,
		sla_resolution_by: issue.sla_resolution_by,
		agreement_status: issue.agreement_status,
		// Display name for working agent (used by ticketss list)
		working_agent: workingAgentName,
		// Preserve raw assign list as JSON string so ticketss renderer can parse and render avatars
		_assign: (typeof issue._assign === "string") ? issue._assign : JSON.stringify(issue._assign || []),
		// Compact assignee initials / name for simplified queue renderer
		assignee: isAssigned ? getInitials(workingAgentName) : "UN",
		assigneeName: workingAgentName,
		assigneeColor: isAssigned ? (isMine ? "#2f4de0" : "#7c3aed") : "#94a3b8",
		// Avatar helpers (may be null)
		assigned_to_image: isAssigned ? (issue.assigned_to_image || null) : null,
		assigned_to_initials: isAssigned ? (issue.assigned_to_initials || getInitials(workingAgentName)) : "UN",
		mine: isMine,
		delay: 0,
	};
}

/**
 * Parses the _assign JSON string from an Issue record into an array of
 * user email strings.
 *
 * @param {string|Array|null} assignRaw - Raw _assign value.
 * @returns {string[]} Array of user emails.
 */
function getAssignedUsers(assignRaw) {
	if (!assignRaw) return [];
	if (Array.isArray(assignRaw)) return assignRaw;
	if (typeof assignRaw !== "string") return [];
	try {
		const parsed = JSON.parse(assignRaw);
		return Array.isArray(parsed) ? parsed : [];
	} catch (_err) {
		return [];
	}
}

/**
 * Normalises legacy or non-standard status strings to the current set of
 * valid Issue statuses (e.g. "In Progress" → "Open").
 *
 * @param {string} status
 * @returns {string} Normalised status string.
 */
function normalizeIssueStatus(status) {
	const value = String(status || "Created").trim();
	if (value === "Created") return "Created";
	if (value === "Assigned") return "Assigned";
	if (value === "Open") return "Open";
	if (value === "Client Input Pending") return "Client Input Pending";
	if (value === "Overdue") return "Overdue";
	if (value === "Resolved") return "Resolved";
	if (value === "OEM Escalated") return "OEM Escalated";
	if (value === "Duplicate") return "Duplicate";
	if (value === "Closed") return "Closed";
	return value;
}

/**
 * Normalises a priority string to one of: Critical / High / Medium / Low.
 * Defaults to "Medium" if the value is unrecognised.
 *
 * @param {string} priority
 * @returns {string} Normalised priority string.
 */
function normalizeIssuePriority(priority) {
	const value = String(priority || "Medium").trim();
	if (["Urgent", "Critical"].includes(value)) return "Critical";
	if (value === "High") return "High";
	if (["Low", "Minor"].includes(value)) return "Low";
	return "Medium";
}

/**
 * Determines which asset-type icon to display for an issue based on its
 * issue_type / category field value.
 *
 * @param {string} issueType - Raw issue type string.
 * @returns {string} One of: "Hardware", "Software", "SaaS", "Networking".
 */
function pickAssetType(issueType) {
	const value = String(issueType || "").toLowerCase();
	if (value.includes("network")) return "Networking";
	if (value.includes("software") || value.includes("license")) return "Software";
	if (value.includes("cloud") || value.includes("saas")) return "SaaS";
	return "Hardware";
}

/**
 * Parses a date string into a JavaScript Date object.
 * Returns null for invalid or empty values.
 *
 * @param {string|null} value
 * @returns {Date|null}
 */
function parseDate(value) {
	if (!value) return null;
	const dt = new Date(value);
	return Number.isNaN(dt.getTime()) ? null : dt;
}

/**
 * Computes the SLA status indicator (ok / warn / over) for a ticket.
 *
 * @param {string} slaResolutionBy  - SLA deadline datetime string.
 * @param {string} status           - Current Issue status.
 * @param {string} agreementStatus  - SLA agreement status ("Fulfilled", etc.).
 * @returns {string} One of: "ok", "warn", "over".
 */
function computeSlaStatus(slaResolutionBy, status, agreementStatus) {
	if (status === "Resolved" || status === "Closed") return "ok";
	if (agreementStatus === "Failed") return "over";
	if (!slaResolutionBy) return "warn";
	const hoursUntilDue = (slaResolutionBy.getTime() - Date.now()) / 3600000;
	if (hoursUntilDue < 0) return "over";
	if (hoursUntilDue <= 24) return "warn";
	return "ok";
}

function formatSlaDueLabel(slaResolutionBy) {
	if (!slaResolutionBy) return "No SLA";
	return formatReadableDate(slaResolutionBy);
}

/**
 * Extracts up to two initials from a full name string.
 * E.g. "John Doe" → "JD", "Alice" → "A".
 *
 * @param {string} name
 * @returns {string} 1–2 character initials string.
 */
function getInitials(name) {
	const clean = String(name || "NA").trim();
	if (!clean) return "NA";
	const parts = clean.split(/\s+/).slice(0, 2);
	return parts.map((part) => part.charAt(0).toUpperCase()).join("");
}

function pad2(value) {
	return String(value).padStart(2, "0");
}

function parseDateTime(value) {
	if (!value) return null;
	if (value instanceof Date) {
		return Number.isNaN(value.getTime()) ? null : value;
	}
	if (frappe?.datetime?.str_to_obj) {
		const parsed = frappe.datetime.str_to_obj(value);
		if (parsed instanceof Date && !Number.isNaN(parsed.getTime())) {
			return parsed;
		}
	}
	const fallback = new Date(value);
	return Number.isNaN(fallback.getTime()) ? null : fallback;
}

function formatDateTimeDisplay(value) {
	const dt = parseDateTime(value);
	if (!dt) return "";

	const dd = pad2(dt.getDate());
	const mm = pad2(dt.getMonth() + 1);
	const yy = String(dt.getFullYear()).slice(-2);
	const hh = pad2(dt.getHours());
	const min = pad2(dt.getMinutes());

	return `${dd}-${mm}-${yy} ${hh}:${min}`;
}

/**
 * Calculates detailed SLA display data for a ticket:
 *   percentElapsed  – percentage of SLA time consumed (0–100, capped at 100).
 *   timeText        – human-readable time remaining or overdue duration.
 *   barColor        – progress bar colour (green / orange / red).
 *   textColor       – text colour matching the bar.
 *   warningIcon     – ⚠ or ! icon string for warn/over states, empty for ok.
 *
 * @param {string}  slaResolutionBy   - SLA deadline datetime string.
 * @param {string}  creationDateStr   - Issue creation datetime string.
 * @param {boolean} isFulfilled       - True if the SLA is already fulfilled.
 * @returns {Object|null} SLA detail object, or null if no SLA deadline.
 */
function calculateSLADetails(slaResolutionBy, creationDateStr, isResolvedOrClosed, agreementStatus) {
	if (!slaResolutionBy) return null;
	const slaDate = parseDateTime(slaResolutionBy);
	const creationDate = parseDateTime(creationDateStr);
	if (!slaDate || !creationDate) return null;
	const now = new Date();

	let timeDiffMs = slaDate - now;
	let totalMs = slaDate - creationDate;
	if (totalMs <= 0) totalMs = 1;

	let percentElapsed = ((now - creationDate) / totalMs) * 100;
	if (percentElapsed < 0) percentElapsed = 0;
	if (percentElapsed > 100) percentElapsed = 100;

	let timeText = "";
	let barColor = "#10b981"; // green
	let textColor = "var(--success)";
	let warningIcon = "";

	if (isResolvedOrClosed) {
		percentElapsed = 100;
		if (agreementStatus === "Failed") {
			timeText = "Fulfilled (Late)";
			barColor = "#ef4444"; // red
			textColor = "var(--danger)";
			warningIcon = " ⚠️";
		} else {
			timeText = "Fulfilled (On Time)";
			barColor = "#10b981"; // green
			textColor = "var(--success)";
		}
	} else if (agreementStatus === "Failed" || timeDiffMs < 0) {
		const overrunMs = Math.abs(timeDiffMs);
		const hoursOverrun = overrunMs / (1000 * 60 * 60);
		let overrunText = "";
		if (hoursOverrun > 24) {
			overrunText = `-${Math.round(hoursOverrun / 24)}d`;
		} else if (hoursOverrun > 1) {
			overrunText = `-${Math.round(hoursOverrun)}h`;
		} else {
			const minsOverrun = Math.round(overrunMs / (1000 * 60));
			overrunText = `-${minsOverrun}m`;
		}
		timeText = `Breached (${overrunText})`;
		barColor = "#ef4444"; // red
		textColor = "var(--danger)";
		warningIcon = " ⚠️";
	} else {
		const hoursLeft = timeDiffMs / (1000 * 60 * 60);
		if (hoursLeft > 24) {
			timeText = `~${Math.round(hoursLeft / 24)}d left`;
		} else if (hoursLeft > 1) {
			timeText = `~${Math.round(hoursLeft)}h left`;
		} else {
			const minsLeft = Math.round(timeDiffMs / (1000 * 60));
			timeText = `${minsLeft}m left`;
		}

		if (hoursLeft < 2) {
			barColor = "#ef4444"; // red
			textColor = "var(--danger)";
			warningIcon = " ⚠️";
		} else if (hoursLeft < 6) {
			barColor = "#f59e0b"; // orange
			textColor = "var(--warn)";
		}
	}

	return {
		percentElapsed,
		timeText,
		barColor,
		textColor,
		warningIcon
	};
}

/* ─── DASHBOARD METRICS ─── */

/**
 * Reads the cached KPI counts (_tlKpiCounts) and QUEUE status breakdown to
 * update all metric cards and filter chip counts shown in the list header.
 */
function updateDashboardMetrics() {
	// --- Server-side accurate KPI counts (from get_kpi_counts) ---
	// These are preferred because they cover ALL tickets, not just the current page.
	const kpi = _tlKpiCounts;

	// --- Fallback: derive from status_counts returned with the ticket list ---
	// status_counts is computed over ALL issues server-side (not paged), so it
	// is also accurate for status-based counts.
	const statusBuckets = buildStatusBucketsFromServerCounts(queueStatusCounts);

	// ── Total Tickets (assigned or working agent, all statuses) ──────────────
	const totalTickets = kpi
		? kpi.total_tickets
		: (queueTotalRecords || QUEUE.length);

	// ── My Open (working agent base) ─────────────────────────────────────────
	const myOpen = kpi
		? kpi.my_open
		: QUEUE.filter((t) => t.mine && !["Resolved", "Closed"].includes(t.status)).length;

	// ── My Closed (working agent base) ───────────────────────────────────────
	const myClosed = kpi
		? kpi.my_closed
		: QUEUE.filter((t) => t.mine && ["Resolved", "Closed"].includes(t.status)).length;

	// ── SLA Breaches (working agent base) ────────────────────────────────────
	const slaBreaches = kpi
		? kpi.sla_breaches
		: QUEUE.filter((t) => t.slaStatus === "over").length;

	// ── Vendor Escalations (working agent base) ──────────────────────────────
	const vendorEscalations = kpi
		? kpi.vendor_escalations
		: (statusBuckets.oem_escalated || QUEUE.filter((t) => t.status === "OEM Escalated").length);

	// ── Avg Resolution Time (working agent base) ─────────────────────────────
	let avgResolutionText;
	if (kpi) {
		const h = kpi.avg_resolution_hours;
		avgResolutionText = h > 0 ? `${h}h` : "0h";
	} else {
		avgResolutionText = "—";
	}

	setText("kpi-total-open", String(totalTickets));
	setText("kpi-my-open", String(myOpen));
	setText("my-tkt-count", String(myOpen));
	setText("kpi-my-closed", String(myClosed));
	setText("kpi-sla-breach", String(slaBreaches));
	setText("kpi-vendor-escalations", String(vendorEscalations));
	setText("kpi-avg-resolution", avgResolutionText);

	// ── Dynamic Trend Text population ──
	const totalOpen = kpi ? kpi.total_open : (statusBuckets.open || 0);
	const totalClosed = totalTickets - totalOpen;
	setText("trend-total-tickets", `${totalOpen} active, ${totalClosed} closed`);

	const openHigh = kpi ? kpi.my_open_high : 0;
	setText("trend-my-open", openHigh > 0 ? `${openHigh} high priority` : `No high priority`);

	const closed7 = kpi ? kpi.my_closed_7days : 0;
	setText("trend-my-closed", `${closed7} closed in last 7 days`);

	setText("trend-sla-breach", `${slaBreaches} breached of ${myOpen} active`);
	setText("trend-avg-resolution", `Based on ${myClosed} resolved`);

	const escNames = kpi ? kpi.escalated_names : "";
	setText("trend-vendor-escalations", escNames ? escNames : `No active escalations`);

	const pendingCalls = kpi ? kpi.pending_calls : 0;
	const callsToday = kpi ? kpi.calls_today : 0;
	setText("kpi-pending-call", String(pendingCalls));
	setText("trend-pending-call", `${callsToday} scheduled for today`);

	updateFilterChipCount("all", totalTickets);
	updateFilterChipCount("mine", kpi ? kpi.my_total : QUEUE.filter((t) => t.mine).length);

	const exactStatuses = [
		"Created",
		"Assigned",
		"Open",
		"Client Input Pending",
		"Overdue",
		"Resolved",
		"OEM Escalated",
		"Duplicate",
		"Closed"
	];
	exactStatuses.forEach((statusVal) => {
		const count = QUEUE.filter((t) => t.mine && t.status === statusVal).length;
		updateFilterChipCount(statusVal, count);
	});
}

function buildStatusBucketsFromServerCounts(counts = {}) {
	const buckets = {};
	Object.entries(counts || {}).forEach(([status, count]) => {
		const mapped = normalizeIssueStatus(status);
		buckets[mapped] = (buckets[mapped] || 0) + Number(count || 0);
	});
	return buckets;
}

function setText(id, value) {
	const node = document.getElementById(id);
	if (node) node.textContent = value;
}

window.copyToClipboard = function (text) {
	if (!text) return;

	const showSuccessAlert = () => {
		frappe.show_alert({ message: __("Copied to clipboard: " + text), indicator: "green" });
	};

	const fallbackCopy = () => {
		const el = document.createElement('textarea');
		el.value = text;
		el.style.position = 'absolute';
		el.style.left = '-9999px';
		document.body.appendChild(el);
		el.select();
		document.execCommand('copy');
		document.body.removeChild(el);
		showSuccessAlert();
	};

	if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
		navigator.clipboard.writeText(text)
			.then(showSuccessAlert)
			.catch(fallbackCopy);
	} else {
		fallbackCopy();
	}
};

function updateFilterChipCount(filter, count) {
	const chip = document.querySelector(`.qf-chip[data-filter="${filter}"]`);
	if (!chip) return;
	if (!chip.dataset.baseLabel) {
		chip.dataset.baseLabel = chip.textContent.replace(/\(\d+\)/g, "").trim();
	}
	chip.textContent = `${chip.dataset.baseLabel} `;
	const cnt = document.createElement("span");
	cnt.className = "cnt";
	cnt.textContent = `(${count})`;
	chip.appendChild(cnt);
}

/* ─── TEMPLATE EVENT BINDING ─── */

/**
 * Wires up all DOM event listeners for the main ticket list template:
 *   • Search / sort controls
 *   • Quick-filter chip buttons
 *   • "New Ticket" button
 *   • Table row click → openDetail()
 *   • Load More button
 *   • Keyboard shortcuts
 * Called once after the HTML template is injected into the page.
 */
function bindTicketListTemplateEvents() {
	const $root = $("#support-page-content");
	$root.off("click.ticketListTemplate");
	$root.off("submit.ticketListTemplate");
	$root.on("click.ticketListTemplate", "[data-go-dashboard]", () => {
		frappe.set_route("ticket-list");
	});

	$root.on("click.ticketListTemplate", "[data-go-new]", () => {
		frappe.set_route("ticket-list", "new");
	});

	// Mark non-clickable KPI cards
	$root.find('#kpi-avg-resolution, #kpi-pending-call').closest('.kpi').addClass('kpi-noclick');

	$root.on("click.ticketListTemplate", ".kpi:not(.kpi-noclick)", async function () {
		const $valNode = $(this).find(".kpi-val");
		if (!$valNode.length) return;
		const id = $valNode.attr("id");
		if (id) {
			const isAlreadyActive = $(this).hasClass("kpi-active");

			// Remove active class from all KPI cards
			$root.find(".kpi").removeClass("kpi-active");

			if (isAlreadyActive) {
				// If it was already active, we deselect it completely (no card is highlighted, clear filters)
				await handleKpiCardClick("kpi-total-open");
			} else {
				// Highlight the clicked card
				$(this).addClass("kpi-active");
				await handleKpiCardClick(id);
			}
		}
	});

	$root.on("click.ticketListTemplate", "[data-my-queue]", async () => {
		const is_manager = frappe.user_roles.includes("System Manager") ||
			frappe.user_roles.includes("Administrator") ||
			frappe.user_roles.includes("Arya - Accounts Manager") ||
			frappe.user_roles.includes("Renewal Manager") ||
			frappe.session.user === "Administrator";
		const has_tech_role = !is_manager && (
			frappe.user_roles.includes("L1 - Tech Support") ||
			frappe.user_roles.includes("L2 - Tech Support") ||
			frappe.user_roles.includes("L3 - Tech Support") ||
			frappe.user_roles.includes("Tech Support")
		);
		selectedAgents = has_tech_role ? [frappe.session.user] : [];

		// Remove all highlights when changing queue tab manually
		$root.find(".kpi").removeClass("kpi-active");

		await applyWorkingAgentFilterImmediately();
	});
	$root.on("click.ticketListTemplate", "[data-all-tickets]", async () => {
		selectedStatuses = [];
		updateStatusDisplay();
		const priorityFilter = document.getElementById("filterPriority");
		if (priorityFilter) {
			priorityFilter.value = "";
			syncPlaceholder(priorityFilter);
		}
		selectedAgents = [];
		updateWorkingAgentDisplay();
		active_status = [];
		active_priority = "";
		active_working_agent = [];
		saved_filters = [];
		if (filter_group) filter_group.clear_filters();
		const filterButton = document.querySelector('.filter-button');
		if (filterButton) {
			const $btn = $(filterButton);
			const $label = $btn.find(".button-label");
			if ($label && $label.length) $label.text("Filter");
		}

		// Remove all highlights when changing queue tab manually
		$root.find(".kpi").removeClass("kpi-active");

		activeTicketType = "";
		const ticketTypeFilter = document.getElementById("filterTicketType");
		if (ticketTypeFilter) {
			ticketTypeFilter.value = "";
			syncPlaceholder(ticketTypeFilter);
		}
		const newUrl = new URL(window.location.href);
		newUrl.searchParams.delete("status");
		newUrl.searchParams.delete("priority");
		newUrl.searchParams.delete("working_agent");
		newUrl.searchParams.delete("ticket_type");
		newUrl.searchParams.delete("filters");
		window.history.replaceState({}, "", newUrl.toString());
		await loadIssueDashboardData({ reset: true });
	});
	$root.on("click.ticketListTemplate", "[data-compose-mode]", function () {
		switchTab(this, String(this.getAttribute("data-compose-mode") || "reply"));
	});
	$root.on("click.ticketListTemplate", "[data-mark-resolved]", () => {
		markResolved();
	});
	$root.on("click.ticketListTemplate", "[data-client-pending]", () => {
		setClientInputPending();
	});
	$root.on("click.ticketListTemplate", "[data-set-open]", () => {
		setTicketOpen();
	});
	$root.on("click.ticketListTemplate", "[data-escalate-vendor]", () => {
		escalateToVendor();
	});
	$root.on("click.ticketListTemplate", "[data-schedule-technician-visit]", () => {
		openScheduleTechnicianVisitModal();
	});
	$root.on("click.ticketListTemplate", "#email-send", (e) => {
		e.preventDefault();
		const tab = document.getElementById('compose-tab-email');
		if (tab) {
			tab.click();
			const card = tab.closest('.card');
			if (card) {
				card.scrollIntoView({ behavior: 'smooth', block: 'center' });
			}
		}
	});
	$root.on("click.ticketListTemplate", "[data-post-reply]", () => {
		postReply();
	});

	// CC/BCC expand links for inline email
	$root.on("click.ticketListTemplate", "#email-compose-add-cc", (e) => {
		e.preventDefault();
		const ccContainer = document.getElementById('email-compose-cc-container');
		if (ccContainer) ccContainer.style.display = 'block';
		$(e.currentTarget).hide();
	});

	$root.on("click.ticketListTemplate", "#email-compose-add-bcc", (e) => {
		e.preventDefault();
		const bccContainer = document.getElementById('email-compose-bcc-container');
		if (bccContainer) bccContainer.style.display = 'block';
		$(e.currentTarget).hide();
	});

	// Inline file upload button
	$root.on("click.ticketListTemplate", "#email-compose-upload-btn", (e) => {
		e.preventDefault();
		new frappe.ui.FileUploader({
			allow_multiple: true,
			on_success(file) {
				if (!window._inline_email_attachments) window._inline_email_attachments = [];
				window._inline_email_attachments.push({
					file_url: file.file_url,
					file_name: file.file_name || file.name || null
				});
				renderInlineAttachmentList();
			}
		});
	});

	// Remove inline attachment from list
	$root.on("click.ticketListTemplate", "a.remove-inline-att", function (e) {
		e.preventDefault();
		const idx = Number($(this).data("idx"));
		if (Number.isInteger(idx) && window._inline_email_attachments && window._inline_email_attachments[idx]) {
			window._inline_email_attachments.splice(idx, 1);
			renderInlineAttachmentList();
		}
	});
}

async function handleKpiCardClick(id) {
	let targetStatus = [];
	let targetWorkingAgent = [];
	let targetPriority = "";
	let targetFilters = [];

	const is_manager = frappe.user_roles.includes("System Manager") ||
		frappe.user_roles.includes("Administrator") ||
		frappe.user_roles.includes("Arya - Accounts Manager") ||
		frappe.user_roles.includes("Renewal Manager") ||
		frappe.session.user === "Administrator";
	const has_tech_role = !is_manager && (
		frappe.user_roles.includes("L1 - Tech Support") ||
		frappe.user_roles.includes("L2 - Tech Support") ||
		frappe.user_roles.includes("L3 - Tech Support") ||
		frappe.user_roles.includes("Tech Support")
	);
	const defaultAgent = has_tech_role ? [frappe.session.user] : [];

	if (id === "kpi-total-open") {
		targetStatus = [];
		targetWorkingAgent = [];
		targetPriority = "";
		targetFilters = [];
	} else if (id === "kpi-my-open") {
		targetStatus = ["Open", "Assigned", "Created"];
		targetWorkingAgent = defaultAgent;
	} else if (id === "kpi-my-closed") {
		targetStatus = ["Resolved", "Closed"];
		targetWorkingAgent = defaultAgent;
	} else if (id === "kpi-sla-breach") {
		targetStatus = ["Created", "Open", "Assigned"];
		targetWorkingAgent = defaultAgent;
		targetFilters = [["Issue", "sla_status", "=", "breached"]];
	} else if (id === "kpi-vendor-escalations") {
		targetStatus = ["OEM Escalated"];
		targetWorkingAgent = defaultAgent;
	} else {
		return;
	}

	selectedStatuses = targetStatus;
	selectedAgents = targetWorkingAgent;
	active_status = targetStatus;
	active_priority = targetPriority;
	active_working_agent = targetWorkingAgent;
	saved_filters = targetFilters;

	updateStatusDisplay();
	updateStatusTooltip(document.getElementById("filterstatus"));

	const priorityFilter = document.getElementById("filterPriority");
	if (priorityFilter) {
		priorityFilter.value = targetPriority;
		syncPlaceholder(priorityFilter);
		updatePriorityTooltip(priorityFilter);
	}

	updateWorkingAgentDisplay();
	updateWorkingAgentTooltip();

	if (filter_group) {
		filter_group.clear_filters();
	}
	const filterButton = document.querySelector('.filter-button');
	if (filterButton) {
		const $btn = $(filterButton);
		const $label = $btn.find(".button-label");
		if ($label && $label.length) {
			const realCount = (saved_filters || []).filter(f => {
				if (!f) return false;
				let field = Array.isArray(f) ? (f.length === 4 || f.length === 5 ? f[1] : f[0]) : (f.fieldname || f.field);
				return field !== "sla_status" && field !== "pending_calls" && field !== "has_pending_call";
			}).length;
			$label.text(realCount > 0 ? `Filter (${realCount})` : "Filter");
		}
	}

	const newUrl = new URL(window.location.href);
	if (selectedStatuses.length) {
		newUrl.searchParams.set("status", selectedStatuses.join(","));
	} else {
		newUrl.searchParams.delete("status");
	}

	if (active_priority) {
		newUrl.searchParams.set("priority", active_priority);
	} else {
		newUrl.searchParams.delete("priority");
	}

	if (selectedAgents.length) {
		newUrl.searchParams.set("working_agent", selectedAgents.join(","));
	} else {
		newUrl.searchParams.delete("working_agent");
	}

	if (activeTicketType) {
		newUrl.searchParams.set("ticket_type", activeTicketType);
	} else {
		newUrl.searchParams.delete("ticket_type");
	}

	if (saved_filters.length) {
		newUrl.searchParams.set("filters", encodeURIComponent(JSON.stringify(saved_filters)));
	} else {
		newUrl.searchParams.delete("filters");
	}
	window.history.replaceState({}, "", newUrl.toString());

	await loadIssueDashboardData({
		append: false,
		saved_filters: saved_filters,
		override_filters: {
			status: selectedStatuses,
			priority: active_priority,
			working_agent: selectedAgents,
			ticket_type: activeTicketType
		}
	});
}


function bindTagEvents(issue) {
	const issue_name = issue;
	const self = { renderNotesList: renderNotesList };

	$(document)
		.off("click", "#add-note-btn")
		.on("click", "#add-note-btn", function () {
			const d = frappe.prompt(
				[{ label: "Note", fieldname: "note", fieldtype: "Small Text", reqd: true }],
				function (values) {
					d.disable_primary_action();
					frappe.call({
						method: "renewal_module.custom_module.page.ticket_list.ticket_list.add_issue_note",
						args: { issue_name, note_text: values.note },
						callback: function (r) {
							d.enable_primary_action();
							d.hide();
							if (r.message?.notes) self.renderNotesList(r.message.notes);
						},
						error: function (err) {
							d.enable_primary_action();
							console.error("Add note failed", err);
						}
					});
				},
				"Add Note"
			);
			setTimeout(() => {
				try {
					if (d && d.get_close_btn) {
						d.get_close_btn().off("click").on("click", () => d.hide());
					} else {
						$(".modal:visible .btn-modal-close").off("click").on("click", () => {
							$(".modal:visible").modal("hide");
							$(".modal-backdrop").remove();
						});
					}
				} catch (err) {
					console.error("Failed to bind dialog close:", err);
				}
			}, 50);
		});
	$(document)
		.off("click", "#d-assign-todo-btn")
		.on("click", "#d-assign-todo-btn", async function (e) {
			e.preventDefault();
			if (!issue) return frappe.msgprint("No issue selected.");
			window.openAssignTodoModal(issue);
		});

	$(document)
		.off("click", "#d-reassign-ticket-btn")
		.on("click", "#d-reassign-ticket-btn", async function (e) {
			e.preventDefault();
			if (!issue) return frappe.msgprint("No issue selected.");

			const previousAgent = _current_ticket_details?.working_agent || null;
			const ticketAssignees = _current_ticket_details?.assignees || [];

			window.openReassignAgentModal(previousAgent, function (selectedAgent) {
				const finalize = () => {
					frappe.msgprint(
						__("Working agent updated to {0}", [selectedAgent])
					);
					// Refresh the current ticket details
					loadTicketDetail(issue);
					// Also trigger queue refresh so the list on the left is updated if needed
					loadIssueDashboardData();
				};

				frappe.call({
					method: "renewal_module.custom_module.page.ticket_list.ticket_list.update_working_agent",
					args: {
						issue_name: issue,
						working_agent: selectedAgent
					},
					freeze: true,
					freeze_message: __("Updating working agent..."),
					callback: function (r) {
						if (!r.exc) {
							// Show alert if server auto-transitioned status to Open
							if (r.message && r.message.status_updated) {
								frappe.show_alert({
									message: __("Status updated to Open"),
									indicator: "blue"
								});
							}
							if (previousAgent && previousAgent !== selectedAgent) {
								frappe.call({
									method: "renewal_module.custom_issue.update_last_time_log",
									args: {
										user: previousAgent,
										issue: issue
									},
									callback: () => finalize(),
									error: () => finalize()
								});
								return;
							}
							finalize();
						} else {
							frappe.show_alert({
								message: __("Failed to update working agent. Please try again."),
								indicator: "red"
							});
						}
					}
				});
			}, ticketAssignees);
		});

	$(document)
		.off("click", ".note-edit")
		.on("click", ".note-edit", function () {
			const idx = $(this).data("idx");
			const currentText = $(this).attr("data-note") || $(this).closest(".note-card").find(".note-text").text().trim();

			const d = frappe.prompt(
				[{ label: "Edit Note", fieldname: "note", fieldtype: "Small Text", default: currentText }],
				function (values) {
					frappe.call({
						method: "renewal_module.custom_module.page.ticket_list.ticket_list.update_issue_note",
						args: { issue_name, idx, note_text: values.note },
						callback: function (r) {
							if (r.message?.notes) {
								self.renderNotesList(r.message.notes);
								if (window.ticket_list_activities && window.ticket_list_activities.fetch) {
									window.ticket_list_activities.fetch().then(window.ticket_list_activities.inject);
								}
							}
						}
					});
				},
				"Edit Note"
			);
			setTimeout(() => {
				try {
					if (d && d.get_close_btn) {
						d.get_close_btn().off("click").on("click", () => d.hide());
					} else {
						$(".modal:visible .btn-modal-close").off("click").on("click", () => {
							$(".modal:visible").modal("hide");
							$(".modal-backdrop").remove();
						});
					}
				} catch (err) {
					console.error("Failed to bind dialog close:", err);
				}
			}, 50);
		});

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

	$(document)
		.off("click", ".note-delete")
		.on("click", ".note-delete", function (e) {
			e.preventDefault();
			e.stopPropagation();
			const idx = $(this).data("idx");
			frappe.confirm(
				"Delete this note?",
				() => {
					frappe.call({
						method: "renewal_module.custom_module.page.ticket_list.ticket_list.delete_issue_note",
						args: { issue_name, idx },
						callback: function (r) {
							if (r.message?.notes) {
								self.renderNotesList(r.message.notes);
								if (window.ticket_list_activities && window.ticket_list_activities.fetch) {
									window.ticket_list_activities.fetch().then(window.ticket_list_activities.inject);
								}
							}
						}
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
		});



}

/* helper to load notes from server and render */
/* ─── NOTES ─── */

/**
 * Fetches internal notes for an Issue from the server and renders them
 * in the Notes tab of the ticket detail panel.
 *
 * @param {string} issue_name - Issue name.
 */
function loadAndRenderNotes(issue_name) {
	// show loading placeholder in notes list
	$("#main-notes-list").html(`
			<div class="d-flex align-items-center text-muted small py-2">
				<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
				<span>Loading notes...</span>
			</div>
		`);

	const self = { renderNotesList: renderNotesList };
	frappe.call({
		method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_issue_notes",
		args: { issue_name },
		callback: function (r) {
			const notes = (r.message && r.message.notes) || [];
			self.renderNotesList(notes);

			// Update pipeline notes count
			const notesCount = notes.length || 0;
			$("#pipeline-notes-count").text(notesCount);
			if (typeof updatePipelineAllCount === "function") {
				updatePipelineAllCount();
			}
		}
	});
}

/**
 * Renders an array of note objects into the notes list container in the
 * ticket detail panel.
 *
 * @param {Object[]} notes - Array of note records.
 */
function renderNotesList(notes) {
	const $lists = $(".rightcol #notes-list, #mobile-sla-modal #notes-list, #main-notes-list");
	if (!$lists.length) return;

	if (!notes.length) {
		$lists.html('<p class="mb-0 text-muted small">No notes added yet.</p>');
		return;
	}

	const sortedNotes = [...notes].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
	const cardsHtml = sortedNotes.map((note) => {
		const initials = (note.created_by || note.owner || '').split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
		const timestamp = note.timestamp ? frappe.datetime.str_to_user(note.timestamp) : '';
		const is_owner = frappe.session.user === note.owner;
		const is_admin = frappe.session.user === 'Administrator';
		const creatorName = frappe.utils.escape_html(note.created_by || note.owner || '');
		const customRole = frappe.utils.escape_html(note.custom_role || '');
		const rawNote = note.note || '';
		const isHtml = /<[a-z][\s\S]*>/i.test(rawNote);
		let noteBody = '';
		if (isHtml) {
			if (typeof DOMPurify !== "undefined") {
				noteBody = DOMPurify.sanitize(rawNote);
			} else if (typeof frappe !== "undefined" && frappe.dom && frappe.dom.remove_script_and_style) {
				noteBody = frappe.dom.remove_script_and_style(rawNote);
			} else {
				noteBody = rawNote;
			}
		} else {
			noteBody = frappe.utils.escape_html(rawNote).replace(/\n/g, '<br>');
		}
		const avatarInitials = frappe.utils.escape_html(initials || 'NA');
		const escapedNote = frappe.utils.escape_html(note.note || '');
		const action_buttons = `
	            		${is_owner || is_admin ? `<button class="note-edit btn btn-sm btn-light border me-1" data-idx="${note.idx}" data-note="${escapedNote}" title="Edit note" aria-label="Edit note">✏️</button>` : ''}
	            		${is_admin ? `<button class="note-delete btn btn-sm btn-light border text-danger" data-idx="${note.idx}" title="Delete note" aria-label="Delete note">🗑️</button>` : ''}
        		`;
		const user_avatar = `<div class="rounded-circle bg-primary text-white d-flex align-items-center justify-content-center fw-bold me-2 flex-shrink-0" style="width:32px;height:32px;">${avatarInitials}</div>`;

		return `
					<div class="note-card mb-2 p-2 border rounded bg-white">
						<div class="d-flex justify-content-between align-items-start gap-2">
							<div class="d-flex align-items-center flex-grow-1" style="min-width:0;gap:10px;">
								${user_avatar}
								<div class="flex-grow-1" style="min-width:0;">
									<div class="text-muted text-truncate" title="${creatorName}">${creatorName}</div>
									${customRole ? `<div class="small text-muted">${customRole}</div>` : ''}
								</div>
							</div>
							<div class="d-flex align-items-center">${action_buttons}</div>
						</div>
						<div class="note-text p-2 mt-2 border rounded bg-light" style="max-height:180px;overflow:auto;">
							${noteBody}
						</div>
						<div class="mt-2 d-flex justify-content-end">
							<div class="small text-muted">${timestamp}</div>
						</div>

					</div>
				`;
	}).join("");

	$lists.html(cardsHtml);
}


/* ─── ACTIVITY / CALLS / APPOINTMENTS ─── */

/**
 * Returns sensible default date/time values for a new activity log entry
 * based on the activity type (Call, Appointment, Task, etc.).
 *
 * @param {string} activityType - Activity type string.
 * @returns {{date: string, time: string}} Default date and time strings.
 */
function getActivityDateTimeDefaults(activityType) {
	const now = new Date();
	const durationMinutes = activityType === "Appointments" ? 60 : activityType === "Calls" ? 10 : 0;
	const end = new Date(now.getTime() + (durationMinutes * 60 * 1000));

	const pad2 = (value) => String(value).padStart(2, "0");
	const toDateInput = (dateObj) => `${dateObj.getFullYear()}-${pad2(dateObj.getMonth() + 1)}-${pad2(dateObj.getDate())}`;
	const toTimeInput = (dateObj) => `${pad2(dateObj.getHours())}:${pad2(dateObj.getMinutes())}`;

	return {
		start_date: toDateInput(now),
		start_time: toTimeInput(now),
		end_date: toDateInput(end),
		end_time: toTimeInput(end),
		scheduled_time: frappe.datetime?.now_datetime ? frappe.datetime.now_datetime() : "",
	};
}


async function getCustomerSalesPerson(customer) {
	if (!customer) return "";

	const res = await frappe.call({
		method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_customer_sales_person",
		args: { customer },
		silent: true
	});

	return res.message || "";
}


/**
 * Opens a dialog to log a new phone call activity against an Issue.
 * Pre-fills the customer, contact, and Sales Person fields from the issue
 * record. On save, creates a CRM Call Log document and refreshes the detail.
 *
 * @param {string} issue_name - Issue name.
 */
async function openNewCallDialog(issue_name) {
	const issue = await frappe.call({
		method: "frappe.client.get_value",
		args: {
			doctype: "Issue",
			filters: { name: issue_name },
			fieldname: ["customer"]
		},
		silent: true
	});
	const default_customer = issue.message?.customer || "";
	let selected_customer = default_customer;
	let callNameControl = null;

	// Synchronous guard flag — prevents any queued duplicate clicks from
	// reaching the async body. Must be a closure var, not DOM state.
	let _callSubmitting = false;

	const d = new frappe.ui.Dialog({
		title: "New Call List",
		fields: [
			{ label: "Subject", fieldname: "subject", fieldtype: "Data", reqd: true },
			{ fieldtype: "Section Break" },
			{ label: "Related To", fieldname: "related_to", fieldtype: "Select", options: ["Customer", "Contact"], default: "Customer" },
			{ fieldtype: "Column Break" },
			{ label: "Full Name", fieldname: "name1_html", fieldtype: "HTML" },
			{ fieldtype: "Section Break" },
			{ label: "Start Date", fieldname: "start_date", fieldtype: "Date" },
			{ fieldtype: "Column Break" },
			{ label: "Start Time", fieldname: "start_timing", fieldtype: "Time" },
			{ fieldtype: "Section Break" },
			{ label: "End Date", fieldname: "end_date", fieldtype: "Date" },
			{ fieldtype: "Column Break" },
			{ label: "End Time", fieldname: "end_timing", fieldtype: "Time" },
			{ fieldtype: "Section Break" },
			{ label: "Status", fieldname: "status", fieldtype: "Select", options: ["Held", "Scheduled", "Cancelled"], default: "Held" },
			{ fieldtype: "Section Break" },
			{ label: "Description", fieldname: "description", fieldtype: "Small Text" }
		],
		primary_action_label: "Create",
		primary_action: async () => {
			// ── Guard: reject any re-entrant call immediately (synchronous) ──
			if (_callSubmitting) return;
			_callSubmitting = true;
			d.disable_primary_action();

			const v = d.get_values();
			if (!v) {
				_callSubmitting = false;
				d.enable_primary_action();
				return;
			}

			try {
				const related_to = v.related_to || "Customer";
				const name1 = callNameControl?.get_value?.() || "";
				const customer_name = related_to === "Customer" ? name1 : (selected_customer || default_customer || "");

				if (!v.subject || !name1) {
					frappe.msgprint(__((related_to === "Contact")
						? "Please select a contact."
						: "Please select a customer."));
					_callSubmitting = false;
					d.enable_primary_action();
					return;
				}

				const sales_person = (related_to === "Customer" && customer_name)
					? await getCustomerSalesPerson(customer_name)
					: "";

				const doc = {
					doctype: "Call List",
					subject: v.subject,
					name1,
					related_to,
					status: v.status,
					description: v.description,
					reference: "Issue",
					reference_to: issue_name,
					custom_date: frappe.datetime.get_today(),
					start_date: v.start_date,
					end_date: v.end_date,
					start_timing: v.start_timing,
					end_timing: v.end_timing,
					custom_sales_person: sales_person
				};

				const insert = await frappe.call({
					method: "frappe.client.insert",
					args: { doc },
					freeze: true,
					freeze_message: __("Creating call...")
				});

				const callName = insert.message.name;

				const userInfo = await frappe.call({
					method: "frappe.client.get_value",
					args: {
						doctype: "User",
						filters: { name: frappe.session.user },
						fieldname: ["full_name", "email", "mobile_no", "phone"]
					}
				});

				const u = userInfo.message || {};

				await frappe.call({
					method: "frappe.client.insert",
					args: {
						doc: {
							parent: callName,
							parenttype: "Call List",
							parentfield: "sales_team",
							doctype: "Sales Team",
							sales_person: u.full_name || frappe.session.user,
							mobile_no: u.mobile_no || u.phone,
							email_id: u.email
						}
					}
				});

				d.hide();
				frappe.show_alert("Call created", "green");
				bindcallcardsEvents(issue_name);
			} catch (err) {
				console.error("Create call failed", err);
			} finally {
				// Always reset the flag and re-enable so dialog stays usable
				_callSubmitting = false;
				d.enable_primary_action();
			}
		}
	});

	const renderDialogNameControl = () => {
		const related_to = d.get_value("related_to") || "Customer";
		const $wrapper = $(d.fields_dict.name1_html.wrapper);
		$wrapper.empty();

		callNameControl = frappe.ui.form.make_control({
			parent: d.fields_dict.name1_html.wrapper,
			df: {
				fieldtype: "Link",
				fieldname: "name1",
				label: "",
				options: related_to,
				reqd: true,
				onchange: () => {
					if (related_to === "Customer") {
						selected_customer = callNameControl?.get_value?.() || selected_customer;
					}
				}
			},
			render_input: true,
		});

		if (callNameControl?.refresh) {
			callNameControl.refresh();
		}

		if (related_to === "Contact") {
			callNameControl.get_query = function () {
				return {
					query: "frappe.contacts.doctype.contact.contact.contact_query",
					filters: {
						link_doctype: "Customer",
						link_name: selected_customer || default_customer || ""
					}
				};
			};
			callNameControl.set_value("");
		} else {
			callNameControl.set_value(selected_customer || default_customer || "");
		}
	};

	d.show();

	const callDefaults = getActivityDateTimeDefaults("Calls");
	d.set_value("start_date", callDefaults.start_date);
	d.set_value("start_timing", callDefaults.start_time);
	d.set_value("end_date", callDefaults.end_date);
	d.set_value("end_timing", callDefaults.end_time);

	d.fields_dict.related_to.$input.on("change", function () {
		if ((d.get_value("related_to") || "Customer") === "Contact") {
			const current_customer = callNameControl?.get_value?.();
			if (current_customer) {
				selected_customer = current_customer;
			}
		}
		renderDialogNameControl();
	});

	renderDialogNameControl();
}


/**
 * Opens a dialog to schedule a new appointment against an Issue.
 * Pre-fills customer and contact details. On save, creates a CRM Appointment
 * document and refreshes the detail.
 *
 * @param {string} issue_name - Issue name.
 */
async function openNewAppointmentDialog(issue_name) {
	const issue = await frappe.call({
		method: "frappe.client.get_value",
		args: {
			doctype: "Issue",
			filters: { name: issue_name },
			fieldname: ["customer"]
		},
		silent: true
	});
	let users = [];
	try {
		const res = await frappe.call({
			method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_enabled_users",
			silent: true
		});
		users = res.message || [];
	} catch (err) {
		console.error("Failed to load users for participants:", err);
	}
	const default_customer = issue.message?.customer || "";
	// Synchronous guard flag — prevents queued duplicate clicks
	let _apptSubmitting = false;
	const default_scheduled_time = frappe.datetime?.now_datetime
		? frappe.datetime.now_datetime()
		: "";
	const d = frappe.prompt([
		{ label: "Appointment With", fieldname: "appointment_with", fieldtype: "Select", options: ["Customer", "Lead"], "default": "Customer" },
		{ fieldtype: "Column Break" },
		{ label: "Party", fieldname: "party", fieldtype: "Dynamic Link", options: "appointment_with", "default": default_customer },
		{ fieldtype: "Section Break" },
		{ label: "Name", fieldname: "customer_name", fieldtype: "Data", reqd: true },
		{ label: "Email", fieldname: "customer_email", fieldtype: "Data", reqd: true },
		{ fieldtype: "Column Break" },
		{ label: "Phone Number", fieldname: "customer_phone_number", fieldtype: "Data" },
		{ fieldtype: "Section Break" },
		{ label: "Start Date", fieldname: "custom_start_date", fieldtype: "Date", reqd: true },
		{ fieldtype: "Column Break" },
		{ label: "Start Time", fieldname: "custom_start_time", fieldtype: "Time", reqd: true },
		{ fieldtype: "Section Break" },
		{ label: "End Date", fieldname: "custom_end_date", fieldtype: "Date", reqd: true },
		{ fieldtype: "Column Break" },
		{ label: "End Time", fieldname: "custom_end_time", fieldtype: "Time", reqd: true },
		{ fieldtype: "Section Break" },
		{
			label: "Participants", fieldname: "custom_participants", fieldtype: "MultiSelect", options: users.map((u) => ({ label: u.full_name, value: u.email, description: u.name })), reqd: true
		},
		{ fieldtype: "Section Break" },
		{ label: "Scheduled Time", fieldname: "scheduled_time", fieldtype: "Datetime", reqd: true, "default": default_scheduled_time, hidden: true },
		{ label: "Details", fieldname: "customer_details", fieldtype: "Long Text" }
	], function (values) {
		// ── Guard: reject any re-entrant call immediately (synchronous) ──
		if (_apptSubmitting) return;
		_apptSubmitting = true;
		d.disable_primary_action();

		const participants = (() => {
			if (!values.custom_participants) return [];
			const raw = Array.isArray(values.custom_participants)
				? values.custom_participants
				: String(values.custom_participants)
					.split(",")
					.map((val) => val.trim())
					.filter(Boolean);
			return raw.map((user) => ({ user }));
		})();

		const doc = {
			doctype: "Appointment",
			appointment_with: values.appointment_with,
			party: values.party,
			customer_name: values.customer_name,
			customer_phone_number: values.customer_phone_number,
			customer_email: values.customer_email,
			scheduled_time: values.scheduled_time,
			custom_participants: participants,
			customer_details: values.customer_details,
			custom_start_date: values.custom_start_date,
			custom_start_time: values.custom_start_time,
			custom_end_date: values.custom_end_date,
			custom_end_time: values.custom_end_time,
			reference: "Issue",
			reference_to: issue_name
		};

		frappe.call({
			method: "frappe.client.insert",
			args: { doc },
			freeze: true,
			freeze_message: __("Creating appointment..."),
			callback: function () {
				_apptSubmitting = false;
				d.enable_primary_action();
				d.hide();
				frappe.show_alert("Appointment created", "green");
				bindcallcardsEvents(issue_name);
				bindAppointmentCardsEvents(issue_name);
				loadTicketDetail(issue_name);
			},
			error: function (err) {
				_apptSubmitting = false;
				d.enable_primary_action();
				console.error("Create appointment failed", err);
			}
		});
	});

	setTimeout(() => {
		const appointment_with_field = d.fields_dict.appointment_with?.$input;
		const party_field = d.fields_dict.party;
		const scheduled_time_field = d.fields_dict.scheduled_time;
		const appointmentDefaults = getActivityDateTimeDefaults("Appointments");

		d?.set_value?.("custom_start_date", appointmentDefaults.start_date);
		d?.set_value?.("custom_start_time", appointmentDefaults.start_time);
		d?.set_value?.("custom_end_date", appointmentDefaults.end_date);
		d?.set_value?.("custom_end_time", appointmentDefaults.end_time);

		if (default_customer && party_field && party_field.get_value && !party_field.get_value()) {
			party_field.set_value(default_customer);
		}
		if (scheduled_time_field && scheduled_time_field.get_value && !scheduled_time_field.get_value()) {
			scheduled_time_field.set_value(appointmentDefaults.scheduled_time || default_scheduled_time);
		}

		if (appointment_with_field) {
			appointment_with_field.on("change", function () {
				const val = appointment_with_field.val();
				if (val === "Customer") {
					party_field?.set_value(default_customer);
				} else {
					party_field?.set_value("");
				}
			});
		}
	}, 200);

	setTimeout(() => {
		try {
			if (d && d.get_close_btn) {
				d.get_close_btn().off("click").on("click", () => d.hide());
			} else {
				$(".modal:visible .btn-modal-close").off("click").on("click", () => {
					$(".modal:visible").modal("hide");
					$(".modal-backdrop").remove();
				});
			}
		} catch (err) {
			console.error("Failed to bind dialog close:", err);
		}
	}, 50);
}


/**
 * Binds event handlers for the Task activity cards rendered in the
 * ticket detail Activities tab (Add Task, complete task, delete task, etc.).
 *
 * @param {string} issueName - Issue name.
 */
function bindTaskCardsEvents(issueName) {
	const issue_name = issueName;
	const taskCardBody = document.querySelector("#tasks-card .card-body");
	const loadMoreBtn = document.querySelector("#tasks-card-load-more");
	if (!taskCardBody || !loadMoreBtn) return;

	const MAX_VISIBLE_TASKS = 5;
	let activeTaskFilter = "all";
	frappe.call({
		method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_tasks_with_children",
		args: { issue_name },
		callback: async function (r) {
			const tasks = r.message || [];
			const normalizeStatus = (status) => (status || "").toLowerCase();
			const isCompleted = (task) => normalizeStatus(task.status) === "completed";
			const getFilteredTasks = (filter) => {
				switch (filter) {
					case "completed":
						return tasks.filter(isCompleted);
					case "pending":
						return tasks.filter(t => !isCompleted(t));
					default:
						return tasks;
				}
			};

			const updateTitleAndTabCounts = () => {
				const totalCount = tasks.length;
				const completedCount = tasks.filter(isCompleted).length;
				const pendingCount = totalCount - completedCount;

				$("#tasks-card-title").text(
					totalCount ? `Tasks (${totalCount})` : "Tasks"
				);

				// Update pipeline task count
				$("#pipeline-tasks-count").text(totalCount);
				if (typeof updatePipelineAllCount === "function") updatePipelineAllCount();

				$("#tasks-card-tabs .task-tab").each(function () {
					const $btn = $(this);
					switch ($btn.data("taskFilter")) {
						case "completed":
							$btn.text(`Completed (${completedCount})`);
							break;
						case "pending":
							$btn.text(`Pending (${pendingCount})`);
							break;
						default:
							$btn.text(`All (${totalCount})`);
							break;
					}
				});
			};

			const updateTabStyles = (filter) => {
				$("#tasks-card-tabs .task-tab").each(function () {
					const $btn = $(this);
					const isActive = $btn.data("taskFilter") === filter;
					$btn.toggleClass("active", isActive);
					$btn.css("border", isActive ? "1px solid #007bff" : "");
					$btn.css("color", isActive ? "#007bff" : "");
					$btn.toggleClass("btn-outline-secondary", !isActive);
				});
			};

			const renderTasks = (filter) => {
				const filteredTasks = getFilteredTasks(filter);
				const filteredCount = filteredTasks.length;

				if (filteredCount > MAX_VISIBLE_TASKS) {
					loadMoreBtn.style.display = "block";
				} else {
					loadMoreBtn.style.display = "none";
				}

				taskCardBody.innerHTML = "";
				const $section = $("#activity-tasks-section");
				if (!filteredTasks.length) {
					taskCardBody.innerHTML =
						`<div class="empty-state-list text-center py-4"><i class="fa-regular fa-folder-open text-muted mb-2" style="font-size: 24px;"></i><p class="text-muted mb-0" style="font-size: 13px;">No tasks found.</p></div>`;
					$section.addClass("is-empty");
					return;
				}
				$section.removeClass("is-empty");

				filteredTasks.forEach((t, index) => {
					const html = buildTaskCardHTML(t, userMap, index >= MAX_VISIBLE_TASKS);
					taskCardBody.insertAdjacentHTML("beforeend", html);
				});
				fillTaskAvatars(filteredTasks, userMap);
			};

			const allUsers = [
				...new Set(
					tasks.flatMap(t => (t.custom_users || []).map(u => u.user))
				)
			];
			const userMap = await fetchUserMap(allUsers);

			updateTitleAndTabCounts();
			updateTabStyles(activeTaskFilter);
			renderTasks(activeTaskFilter);

			$(document)
				.off("click", "#tasks-card-tabs .task-tab")
				.on("click", "#tasks-card-tabs .task-tab", function () {
					const filter = $(this).data("taskFilter") || "all";
					activeTaskFilter = filter;
					updateTabStyles(activeTaskFilter);
					renderTasks(activeTaskFilter);
				});
		}
	});

	function taskStatusBadgeClass(status) {
		switch (status) {
			case "Open": return "bg-warning text-white";
			case "Working": return "bg-primary text-white";
			case "Pending Review": return "bg-success text-white";
			case "Overdue": return "bg-secondary text-white";
			case "Templated": return "bg-info text-white";
			case "Cancelled": return "bg-danger text-white";
			default: return "bg-light text-dark";
		}
	}

	function buildTaskCardHTML(t, userMap, hidden = false) {
		const safeId = frappe.utils.escape_html(
			t.name.replace(/[^a-zA-Z0-9-_]/g, "_")
		);
		return `
				<div id="tasks-card-${safeId}" class="task-card p-2 mb-2 rounded shadow-sm ${hidden ? "task-hidden" : ""}"
					style="background:#f8f9fa; border:1px solid #eee;">

					<div class="d-flex justify-content-between align-items-center gap-1 mb-1">
						<div style="width:70%;">
							<div class="fw-bold text-primary text-truncate mb-1" title="${frappe.utils.escape_html(t.subject || "")}">
								${frappe.utils.escape_html(t.subject || "")}
							</div>
						</div>
						<div style="width:30%; display:flex; justify-content:end;">
							<div class="avatar-holder" id="avatars-${safeId}"
								style="min-width:60px;text-align:right;"></div>
						</div>
					</div>

					<div class="d-flex justify-content-between align-items-center gap-1 mb-1">
						<span class="task-open text-truncate" data-name="${frappe.utils.escape_html(t.name)}" style="cursor:pointer;" title="${frappe.utils.escape_html(t.name)}">
							${frappe.utils.escape_html(t.name)}
						</span>
						<span class="status-badge ${taskStatusBadgeClass(t.status)} text-truncate rounded" title="${frappe.utils.escape_html(t.status || "")}">${t.status || ""}</span>
						<span class="priority-badge bg-info text-white text-truncate rounded" title="${frappe.utils.escape_html(t.priority || "")}">${t.priority || ""}</span>
					</div>
					<div class="mb-1">
					${t.exp_end_date ? `<span class="text-danger" title="${formatDateTimeDisplay(t.exp_end_date)}">${formatDateTimeDisplay(t.exp_end_date)}</span>` : ""}
					</div>

				</div>
			`;
	}

	$(document)
		.off("click", ".task-open")
		.on("click", ".task-open", function () {
			const name = $(this).data("name");
			if (name) {
				const url = "/app/tasks/" + name;
				window.open(url, "_blank");
			}
		});

	$(document)
		.off("click", "#tasks-card-load-more ,#tasks-card-title")
		.on("click", "#tasks-card-load-more ,#tasks-card-title", function () {
			const advancedFilters = [
				["Task", "reference", "=", "Issue"],
				["Task", "reference_to", "=", issue_name],
			];

			if (activeTaskFilter === "completed") {
				advancedFilters.push(["Task", "status", "=", "Completed"]);
			} else if (activeTaskFilter === "pending") {
				advancedFilters.push(["Task", "status", "!=", "Completed"]);
			}

			const params = new URLSearchParams();
			params.set("filters", encodeURIComponent(JSON.stringify(advancedFilters)));
			const url = `/app/tasks?${params.toString()}`;
			window.open(url, "_blank");
		});

	function fillTaskAvatars(tasks, userMap) {
		tasks.forEach(t => {
			const safeId = t.name.replace(/[^a-zA-Z0-9-_]/g, "_");
			const holder = document.getElementById(`avatars-${safeId}`);
			if (!holder) return;

			const assigned = (t.custom_users || [])
				.map(u => userMap[u.user])
				.filter(Boolean);

			holder.innerHTML = buildAvatarGroup(assigned);
		});
	}

	function buildAvatarGroup(users) {
		if (!users?.length) return "";
		const shown = users.slice(0, 2);
		const extra = users.length - shown.length;
		return `
			<div style="display:flex;justify-content:end;align-items:center;">
				${shown.map((u, i) => `
					<div class="tasks-avatar-item"
						title="${u.full_name}"
						style="margin-left:${i === 0 ? "0" : "-8px"};">
						${buildAvatar(u)}
					</div>`)
				.join("")}
					${extra > 0 ? `
						<div class="extra-tasks-avatar"
							title="${users.slice(2).map(u => u.full_name).join(", ")}"
							>
							+${extra}
						</div>
					` : ""}
			</div>
		`;
	}

	function buildAvatar(user) {
		if (user.image) {
			return `<img src="${user.image}">`;
		}

		const initials = getInitials(user.full_name);
		return `
				<span class="tasks-avatar-initials" style="display:flex;align-items:center;justify-content:center;">
					${initials}
				</span>
			`;
	}

	// Using top-level getInitials

	async function fetchUserMap(users) {
		if (!users.length) return {};
		const res = await frappe.call({
			method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_users_basic_info",
			args: {
				users: users
			}
		});

		const map = {};
		(res.message || []).forEach(u => {
			map[u.name] = {
				full_name: u.full_name,
				image: u.user_image
			};
		});
		return map;
	}

	$(document).off("click", "#add-tasks-btn").on("click", "#add-tasks-btn", function (e) {
		e.preventDefault();
		e.stopPropagation();
		handleNewTaskClick();
	});

	function handleNewTaskClick() {
		// Synchronous guard flag — prevents queued duplicate clicks
		let _taskSubmitting = false;

		frappe.call({
			method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_enabled_users",
			callback: function (res) {

				const users = res.message || [];
				const d = frappe.prompt([
					{ label: "Subject", fieldname: "subject", fieldtype: "Data", reqd: true },

					{
						label: "Assign To",
						fieldname: "assign_to",
						fieldtype: "MultiSelect",
						options: users.map(u => ({
							label: u.full_name,
							value: u.email,
							description: u.name
						}))
					},

					{ label: "Description", fieldname: "description", fieldtype: "Small Text" },
					{
						label: "Expected End Date",
						fieldname: "exp_end_date",
						fieldtype: "Date"
					}

				], function (values) {
					// ── Guard: reject any re-entrant call immediately (synchronous) ──
					if (_taskSubmitting) return;
					_taskSubmitting = true;
					d.disable_primary_action();

					let selected = values.assign_to || [];

					if (typeof selected === "string") {
						selected = selected
							.split(",")
							.map(v => v.trim())
							.filter(Boolean);
					}

					const childRows = selected.map(email => ({
						user: email
					}));

					frappe.call({
						method: "frappe.client.insert",
						args: {
							doc: {
								doctype: "Task",
								subject: values.subject,
								description: values.description || "",
								exp_end_date: values.exp_end_date || "",
								reference: "Issue",
								reference_to: issue_name,
								custom_users: childRows
							}
						},
						freeze: true,
						freeze_message: __("Creating task..."),
						callback: function () {
							_taskSubmitting = false;
							d.enable_primary_action();
							d.hide();
							frappe.show_alert("Task created", "green");
							bindTaskCardsEvents(issue_name);
						},
						error: function (err) {
							_taskSubmitting = false;
							d.enable_primary_action();
							console.error("Create task failed", err);
						}
					});

				}, "New Task");

				setTimeout(() => {
					try {
						if (d && d.get_close_btn) {
							d.get_close_btn().off("click").on("click", () => d.hide());
						} else {
							$(".modal:visible .btn-modal-close").off("click").on("click", () => {
								$(".modal:visible").modal("hide");
								$(".modal-backdrop").remove();
							});
						}
					} catch (err) {
						console.error("Failed to bind dialog close:", err);
					}
				}, 50);
			}
		});
	}
}


/**
 * Binds event handlers for the Call activity cards rendered in the
 * ticket detail Activities tab (Add Call, edit call, delete call, etc.).
 *
 * @param {string} issueName - Issue name.
 */
function bindcallcardsEvents(issueName) {
	const issue_name = issueName;

	const callsCardBody = document.querySelector("#calls-card .card-body");
	const loadMoreBtn = document.querySelector("#calls-card-load-more");
	if (!callsCardBody || !loadMoreBtn) return;
	const MAX_VISIBLE_CALLS = 5;
	let activeCallFilter = "all";

	// ================= FETCH CALLS =================
	frappe.call({
		method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_permitted_call_list",
		args: { issue_name },
		callback: async function (r) {
			const calls = r.message || [];
			const normalizeStatus = (status) => (status || "").toLowerCase();
			const getFilteredCalls = (filter) => {
				if (filter === "all") return calls;
				return calls.filter(c => normalizeStatus(c.status) === filter);
			};

			const updateCallTabCounts = () => {
				const totalCount = calls.length;
				const heldCount = calls.filter(c => normalizeStatus(c.status) === "held").length;
				const scheduledCount = calls.filter(c => normalizeStatus(c.status) === "scheduled").length;
				const cancelledCount = calls.filter(c => normalizeStatus(c.status) === "cancelled").length;

				$("#calls-card-tabs .call-tab").each(function () {
					const $btn = $(this);
					switch ($btn.data("callFilter")) {
						case "held":
							$btn.text(`Held (${heldCount})`);
							break;
						case "scheduled":
							$btn.text(`Scheduled (${scheduledCount})`);
							break;
						case "cancelled":
							$btn.text(`Cancelled (${cancelledCount})`);
							break;
						default:
							$btn.text(`All (${totalCount})`);
							break;
					}
				});
			};

			const updateTitle = () => {
				const count = calls.length;
				$("#calls-card-title").text(
					count ? `Calls (${count})` : "Calls"
				);
				// Update pipeline call count
				$("#pipeline-calls-count").text(count);
				if (typeof updatePipelineAllCount === "function") updatePipelineAllCount();
			};

			const updateTabStyles = (filter) => {
				$("#calls-card-tabs .call-tab").each(function () {
					const $btn = $(this);
					const isActive = $btn.data("callFilter") === filter;
					$btn.toggleClass("active", isActive);
					$btn.css("border", isActive ? "1px solid #007bff" : "");
					$btn.css("color", isActive ? "#007bff" : "");
					$btn.toggleClass("btn-outline-secondary", !isActive);
				});
			};

			const renderCalls = async (filter) => {
				const filteredCalls = getFilteredCalls(filter);
				const filteredCount = filteredCalls.length;

				loadMoreBtn.style.display = filteredCount > MAX_VISIBLE_CALLS ? "block" : "none";

				callsCardBody.innerHTML = "";
				const $section = $("#activity-calls-section");
				if (!filteredCalls.length) {
					callsCardBody.innerHTML =
						`<div class="empty-state-list text-center py-4"><i class="fa-solid fa-phone-slash text-muted mb-2" style="font-size: 24px;"></i><p class="text-muted mb-0" style="font-size: 13px;">No calls found.</p></div>`;
					$section.addClass("is-empty");
					return;
				}
				$section.removeClass("is-empty");

				filteredCalls.forEach((c, index) => {
					const html = buildCallCard(c, index >= MAX_VISIBLE_CALLS);
					callsCardBody.insertAdjacentHTML("beforeend", html);
				});

				await loadCallAvatars(filteredCalls);
			};
			updateCallTabCounts();
			updateTitle();
			updateTabStyles(activeCallFilter);
			await renderCalls(activeCallFilter);

			$(document)
				.off("click", "#calls-card-tabs .call-tab")
				.on("click", "#calls-card-tabs .call-tab", async function () {
					const filter = $(this).data("callFilter") || "all";
					activeCallFilter = filter;
					updateTabStyles(activeCallFilter);
					await renderCalls(activeCallFilter);
				});
		}
	});

	// ================= HELPERS =================
	const esc = frappe.utils.escape_html;

	function safeId(v) {
		return String(v).replace(/[^a-zA-Z0-9-_]/g, "_");
	}

	function formatDate(dt) {
		if (!dt) return "";
		const [y, m, d] = String(dt).split(" ")[0].split("-");
		return `${d}-${m}-${y}`;
	}

	function formatTime(t) {
		if (!t) return "";
		return String(t).split(".")[0].split(" ")[1] || t;
	}

	function callStatusBadgeClass(status) {
		switch (status) {
			case "Held":
				return "bg-warning text-white";
			case "Scheduled":
				return "bg-primary text-white";
			case "Cancelled":
				return "bg-danger text-white";
			default:
				return "bg-secondary text-white";
		}
	}

	function appointmentStatusBadgeClass(status) {
		switch (status) {
			case "Open":
				return "bg-success text-white";
			case "Closed":
				return "bg-secondary text-white";
			case "Unverified":
				return "bg-warning text-white";
			default:
				return "bg-light text-dark";
		}
	}

	// ================= CARD HTML =================
	function buildCallCard(c, hidden = false) {
		const id = safeId(c.name);

		return `
		<div class="call-card p-2 mb-2 rounded shadow-sm ${hidden ? "call-hidden" : ""}"
			style="background:#f8f9fa;border:1px solid #e6e6e6;">

			<div class="d-flex justify-content-between align-items-center mb-1 gap-1">
				<div class="fw-bold text-primary text-truncate" title="${esc(c.subject || "")}">
					${esc(c.subject || "")}
				</div>
				<div id="avatar-${id}" title="${esc(c.owner || "")}">
					${simpleInitialAvatar(c.owner)}
				</div>
			</div>

			<div class="d-flex justify-content-between align-items-center mb-1 gap-1">
				<span class="text-dark text-truncate" title="${esc(c.name1 || "")}">${esc(c.name1 || "")}</span>
				<span class=" text-truncate status-badge ${callStatusBadgeClass(c.status)} rounded" title="${esc(c.status || "")}">${esc(c.status || "")}</span>
				<span class="call-open badge bg-light p-1"
					data-name="${esc(c.name)}" title="${esc(c.name)}"
					style="cursor:pointer;border:1px solid #ddd;">
					${esc(c.name)}
				</span>
			</div>

			<div class="row small">
				<div class="col-6">
					${c.start_date ? `<div><i class="fa fa-calendar-days text-warning mr-1"></i>${esc(formatDate(c.start_date))}</div>` : ""}
					${c.start_timing ? `<div><i class="fa fa-clock text-primary mr-1"></i>${esc(formatTime(c.start_timing))}</div>` : ""}
				</div>

				<div class="col-6">
					${c.end_date ? `<div><i class="fa fa-calendar-days text-warning mr-1"></i>${esc(formatDate(c.end_date))}</div>` : ""}
					${c.end_timing ? `<div><i class="fa fa-clock text-primary mr-1"></i>${esc(formatTime(c.end_timing))}</div>` : ""}
				</div>
			</div>
		</div>
	`;
	}

	function simpleInitialAvatar(owner) {
		const init = (owner || "U").substring(0, 2).toUpperCase();
		return `
		<span style="width:22px;height:22px;border-radius:50%;
			background:#4A81D4;color:#fff;
			display:flex;align-items:center;justify-content:center;font-size:11px;">
			${init}
		</span>`;
	}

	// ================= AVATARS =================
	async function loadCallAvatars(list) {
		if (!frappe.model.can_read("User")) return;

		const owners = [...new Set(list.map(x => x.owner))];

		const res = await frappe.call({
			method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_users_basic_info",
			args: {
				users: owners
			}
		});

		const map = {};
		(res.message || []).forEach(u => map[u.name] = u);

		list.forEach(c => {
			const u = map[c.owner];
			const holder = document.getElementById(`avatar-${safeId(c.name)}`);
			if (!holder) return;

			if (u?.user_image) {
				holder.innerHTML = `<img src="${u.user_image}"
				style="width:22px;height:22px;border-radius:50%;">`;
			}
		});
	}

	// ================= EVENTS =================
	$(document)
		.off("click", ".call-open")
		.on("click", ".call-open", function () {
			const name = $(this).data("name");
			if (name) {
				const url = "/app/call-lists/" + name;
				window.open(url, "_blank");
			}
		});

	$(document)
		.off("click", ".appointment-open")
		.on("click", ".appointment-open", function () {
			const name = $(this).data("name");
			if (name) {
				const url = "/app/appointments/" + name;
				window.open(url, "_blank");
			}
		});

	$(document)
		.off("click", "#calls-card-load-more, #calls-card-title")
		.on("click", "#calls-card-load-more, #calls-card-title", function () {
			const advancedFilters = [
				["Call List", "reference", "=", "Issue"],
				["Call List", "reference_to", "=", issue_name],
			];
			const params = new URLSearchParams();
			params.set("filters", encodeURIComponent(JSON.stringify(advancedFilters)));

			if (activeCallFilter === "held") {
				params.set("status", "Held");
			} else if (activeCallFilter === "scheduled") {
				params.set("status", "Scheduled");
			} else if (activeCallFilter === "cancelled") {
				params.set("status", "Cancelled");
			}
			const url = `/app/call-lists?${params.toString()}`;
			window.open(url, "_blank");
		});

	$(document).off("click", "#add-calls-btn").on("click", "#add-calls-btn", function (e) {
		e.preventDefault();
		e.stopPropagation();
		openNewCallDialog(issue_name);
	});

	$(document).off("click", "#add-appointments-btn").on("click", "#add-appointments-btn", function (e) {
		e.preventDefault();
		e.stopPropagation();
		openNewAppointmentDialog(issue_name);
	});
}


/**
 * Binds event handlers for the Appointment activity cards rendered in the
 * ticket detail Activities tab (Add Appointment, edit, delete, etc.).
 *
 * @param {string} issueName - Issue name.
 */
function bindAppointmentCardsEvents(issueName) {
	const issue_name = issueName;
	const appointmentsCardBody = document.querySelector("#appointments-card .card-body");
	const loadMoreBtn = document.querySelector("#appointments-card-load-more");
	if (!appointmentsCardBody || !loadMoreBtn) return;

	const MAX_VISIBLE_APPOINTMENTS = 5;
	let activeAppointmentFilter = "all";

	frappe.call({
		method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_permitted_appointments",
		args: { issue_name },
		callback: async function (r) {
			let appointments = r.message || [];

			const participantIds = [...new Set(
				appointments.flatMap(a => a.custom_participants || []).filter(Boolean)
			)];
			let participantMap = {};

			if (participantIds.length && frappe.model.can_read("User")) {
				try {
					const usersRes = await frappe.call({
						method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_users_basic_info",
						args: { users: participantIds },
						silent: true
					});
					(usersRes.message || []).forEach((u) => {
						participantMap[u.name] = {
							full_name: u.full_name || u.name,
							image: u.user_image ? frappe.utils.get_file_link(u.user_image) : null
						};
					});
				} catch (err) {
					console.error("Failed to load appointment participants:", err);
				}
			}

			appointments = appointments.map((a) => ({
				...a,
				participant_info: (a.custom_participants || [])
					.map((id) => participantMap[id])
					.filter(Boolean)
			}));

			const normalizeStatus = (status) => (status || "").toLowerCase();

			const getFilteredAppointments = (filter) => {
				const status = normalizeStatus(filter);
				if (status === "all") return appointments;
				return appointments.filter(a => normalizeStatus(a.status) === status);
			};

			const updateTitle = () => {
				const count = appointments.length;
				$("#appointments-card-title").text(count ? `Appointments (${count})` : "Appointments");

				// Update pipeline appointment count
				$("#pipeline-appointments-count").text(count);
				if (typeof updatePipelineAllCount === "function") updatePipelineAllCount();
			};

			const updateAppointmentTabCounts = () => {
				const totalCount = appointments.length;
				const openCount = appointments.filter(a => normalizeStatus(a.status) === "open").length;
				const unverifiedCount = appointments.filter(a => normalizeStatus(a.status) === "unverified").length;
				const closedCount = appointments.filter(a => normalizeStatus(a.status) === "closed").length;
				$("#appointments-card-tabs .appointment-tab").each(function () {
					const $btn = $(this);
					switch ($btn.data("appointmentFilter")) {
						case "open":
							$btn.text(`Open (${openCount})`);
							break;
						case "unverified":
							$btn.text(`Unverified (${unverifiedCount})`);
							break;
						case "closed":
							$btn.text(`Closed (${closedCount})`);
							break;
						default:
							$btn.text(`All (${totalCount})`);
							break;
					}
				});
			};

			const updateAppointmentTabStyles = (filter) => {
				$("#appointments-card-tabs .appointment-tab").each(function () {
					const $btn = $(this);
					const isActive = $btn.data("appointmentFilter") === filter;
					$btn.toggleClass("active", isActive);
					$btn.css("border", isActive ? "1px solid #007bff" : "");
					$btn.css("color", isActive ? "#007bff" : "");
					$btn.toggleClass("btn-outline-secondary", !isActive);
				});
			};

			const esc = frappe.utils.escape_html;
			const safeId = (v) => String(v).replace(/[^a-zA-Z0-9-_]/g, "_");
			const formatDate = (dt) => {
				if (!dt) return "";
				const [y, m, d] = String(dt).split(" ")[0].split("-");
				return `${d}-${m}-${y}`;
			};

			const appointmentStatusBadgeClass = (status) => {
				switch (status) {
					case "Open":
						return "bg-success text-white";
					case "Closed":
						return "bg-secondary text-white";
					case "Unverified":
						return "bg-warning text-white";
					default:
						return "bg-light text-dark";
				}
			};

			const getAppointmentInitials = (name) => {
				const parts = (name || "User").trim().split(/\s+/);
				return ((parts[0]?.[0] || "U") + (parts[1]?.[0] || "")).toUpperCase();
			};

			const buildAppointmentAvatar = (user) => {
				if (user.image) return `<img src="${user.image}">`;
				return `<span class="avatar-initials">${getAppointmentInitials(user.full_name)}</span>`;
			};

			const buildAppointmentAvatarGroup = (users) => {
				const visible = users.slice(0, 3);
				const extra = users.length - visible.length;
				return `
					<div style="display:flex;align-items:center;justify-content:end;">
						${visible.map((u, i) => `
							<div class="avatar-item" title="${esc(u.full_name || "")}" style="margin-left:${i === 0 ? 0 : "-6px"};">
								${buildAppointmentAvatar(u)}
							</div>
						`).join("")}
						${extra > 0 ? `<div class="extra-avatar" title="${esc(users.slice(3).map(u => u.full_name).join(", "))}">+${extra}</div>` : ""}
					</div>
				`;
			};

			const simpleInitialAvatar = (owner) => {
				const init = (owner || "U").substring(0, 2).toUpperCase();
				return `<span style="width:22px;height:22px;border-radius:50%;background:#4A81D4;color:#fff;display:flex;align-items:center;justify-content:center;font-size:11px;">${init}</span>`;
			};

			const buildAppointmentCard = (a, hidden = false) => {
				const startDate = a.custom_start_date ? formatDate(a.custom_start_date) : "";
				const startTime = a.custom_start_time || "";
				const endDate = a.custom_end_date ? formatDate(a.custom_end_date) : "";
				const endTime = a.custom_end_time || "";
				const participantInfo = a.participant_info || [];
				const avatarHtml = participantInfo.length
					? buildAppointmentAvatarGroup(participantInfo)
					: simpleInitialAvatar(a.owner);

				return `
					<div class="call-card p-2 mb-2 rounded shadow-sm ${hidden ? "call-hidden" : ""}" style="background:#f8f9fa;border:1px solid #e6e6e6;">
						<div class="d-flex justify-content-between align-items-center mb-1 gap-1">
							<div class="fw-bold text-primary text-truncate" title="${esc(a.customer_name || "")}">${esc(a.customer_name || "")}</div>
							<div>${avatarHtml}</div>
						</div>
						${a.subject ? `<div class="text-truncate text-dark mb-1" title="${esc(a.subject)}">${esc(a.subject)}</div>` : ""}
						<div class="d-flex justify-content-between align-items-center mb-1 gap-1">
							<span class="text-dark text-truncate" title="${esc(a.customer_phone_number || "")}">${esc(a.customer_phone_number || "")}</span>
							<span class="text-truncate status-badge ${appointmentStatusBadgeClass(a.status)} rounded" title="${esc(a.status || "")}">${esc(a.status || "")}</span>
							<span class="appointment-open badge bg-light p-1" data-name="${esc(a.name)}" title="${esc(a.name)}" style="cursor:pointer;border:1px solid #ddd;">${esc(a.name)}</span>
						</div>
						<div class="row small">
							<div class="col-12">
								${a.customer_email ? `<div title="${esc(a.customer_email)}"><i class="fa fa-envelope text-primary mr-1"></i>${esc(a.customer_email)}</div>` : ""}
							</div>
						</div>
						<div class="d-flex justify-content-between align-items-center mb-1 gap-1">
							<div>
								${startDate ? `<div><i class="fa fa-calendar-days text-warning mr-1"></i>${esc(startDate)}</div>` : ""}
								${startTime ? `<div><i class="fa fa-clock text-primary mr-1"></i>${esc(startTime)}</div>` : ""}
							</div>
							<div>
								${endDate ? `<div><i class="fa fa-calendar-days text-warning mr-1"></i>${esc(endDate)}</div>` : ""}
								${endTime ? `<div><i class="fa fa-clock text-primary mr-1"></i>${esc(endTime)}</div>` : ""}
							</div>
						</div>
					</div>
				`;
			};

			const renderAppointments = (filter) => {
				const filteredAppointments = getFilteredAppointments(filter);
				loadMoreBtn.style.display = filteredAppointments.length > MAX_VISIBLE_APPOINTMENTS ? "block" : "none";
				appointmentsCardBody.innerHTML = "";
				const $section = $("#activity-appointments-section");
				if (!filteredAppointments.length) {
					appointmentsCardBody.innerHTML = `<div class="empty-state-list text-center py-4"><i class="fa-regular fa-calendar-xmark text-muted mb-2" style="font-size: 24px;"></i><p class="text-muted mb-0" style="font-size: 13px;">No appointments found.</p></div>`;
					$section.addClass("is-empty");
					return;
				}
				$section.removeClass("is-empty");
				filteredAppointments.forEach((a, index) => {
					appointmentsCardBody.insertAdjacentHTML("beforeend", buildAppointmentCard(a, index >= MAX_VISIBLE_APPOINTMENTS));
				});
			};

			updateTitle();
			updateAppointmentTabCounts();
			updateAppointmentTabStyles(activeAppointmentFilter);
			renderAppointments(activeAppointmentFilter);

			$(document)
				.off("click", "#appointments-card-tabs .appointment-tab")
				.on("click", "#appointments-card-tabs .appointment-tab", function () {
					const filter = $(this).data("appointmentFilter") || "all";
					activeAppointmentFilter = filter;
					updateAppointmentTabStyles(activeAppointmentFilter);
					renderAppointments(activeAppointmentFilter);
				});

			$(document)
				.off("click", "#appointments-card-load-more, #appointments-card-title")
				.on("click", "#appointments-card-load-more, #appointments-card-title", function () {
					const advancedFilters = [
						["Appointment", "reference", "=", "Issue"],
						["Appointment", "reference_to", "=", issue_name],
					];
					const params = new URLSearchParams();
					params.set("filters", encodeURIComponent(JSON.stringify(advancedFilters)));

					if (activeAppointmentFilter === "open") {
						params.set("status", "Open");
					} else if (activeAppointmentFilter === "unverified") {
						params.set("status", "Unverified");
					} else if (activeAppointmentFilter === "closed") {
						params.set("status", "Closed");
					}
					const url = `/app/appointments?${params.toString()}`;
					window.open(url, "_blank");
				});
		}
	});
}


/**
 * Master binder for all activity-tab events in the ticket detail panel.
 * Calls bindTaskCardsEvents, bindcallcardsEvents, and bindAppointmentCardsEvents
 * and also wires up the tab-switch buttons (Tasks / Calls / Appointments).
 *
 * @param {string} issueName - Issue name.
 */
function bindIssuesActivitiesEvents(issueName) {
	const me = {
		issueName: issueName,
		detailActivities: [],
		detailAttachments: [],
		activeTab: "activity",
		activeFilter: "scheduled",
		tabConfig: {
			activity: { label: null, icon: null, inputId: null },
			notes: { label: "+ Add Note", icon: "ti-notes", inputId: "inputNotes" },
			calls: { label: "+ Log Call", icon: "ti-phone", inputId: "inputCalls" },
			appointments: { label: "+ Appointment", icon: "ti-calendar-event", inputId: "inputAppointments" },
			tasks: { label: "+ New Task", icon: "ti-checkbox", inputId: "inputTasks" },
			attachments: { label: null, icon: null, inputId: null }
		}
	};

	let defaultCustomer = "";
	let enabledUsers = [];

	const callApi = (options) => new Promise((resolve, reject) => {
		frappe.call({
			...options,
			callback: (r) => resolve(r),
			error: (err) => reject(err),
		});
	});

	const esc = (val) => frappe.utils.escape_html(String(val || ""));

	const formatActivityTime = (timestamp) => {
		if (!timestamp) return "";
		try {
			return frappe.datetime.str_to_user(timestamp);
		} catch (e) {
			return timestamp;
		}
	};

	const ensurePanelContext = async () => {
		if (!defaultCustomer) {
			try {
				const issueRes = await callApi({
					method: "frappe.client.get_value",
					args: {
						doctype: "Issue",
						filters: { name: issueName },
						fieldname: ["customer"],
					},
					silent: true,
				});
				defaultCustomer = issueRes?.message?.customer || "";
			} catch (e) {
				defaultCustomer = "";
			}
		}

		if (!enabledUsers.length) {
			try {
				const usersRes = await callApi({
					method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_enabled_users",
					silent: true,
				});
				enabledUsers = Array.isArray(usersRes?.message) ? usersRes.message : [];
			} catch (e) {
				enabledUsers = [];
			}
		}
	};



	const fetchDetailActivities = () => {
		return new Promise((resolve) => {
			Promise.all([
				// 1. Notes
				new Promise(res => frappe.call({
					method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_issue_notes",
					args: { issue_name: issueName },
					callback: r => {
						const notes = (r.message && r.message.notes) || [];
						res(notes.map(c => ({
							id: c.name || String(c.idx),
							title: c.note || "",
							type: "Note", tab: "notes",
							owner: c.owner || c.created_by || "",
							created: formatActivityTime(c.timestamp || c.creation),
							status: "completed", meta: ""
						})));
					},
					error: () => res([])
				})),

				// 2. Calls
				new Promise(res => frappe.call({
					method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_permitted_call_list",
					args: { issue_name: issueName },
					callback: r => {
						const rows = r.message || [];
						res(rows.map(c => ({
							id: c.name,
							title: c.subject || c.name,
							type: "Call", tab: "calls",
							owner: c.owner || "",
							created: formatActivityTime(c.creation),
							status: (c.status || "").toLowerCase() === "cancelled" ? "completed" : ((c.status || "").toLowerCase() === "scheduled" ? "scheduled" : "completed"),
							meta: c.start_date ? `${c.start_date}${c.start_timing ? " " + c.start_timing : ""}` : ""
						})));
					},
					error: () => res([])
				})),

				// 3. Appointments
				new Promise(res => frappe.call({
					method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_permitted_appointments",
					args: { issue_name: issueName },
					callback: r => {
						const rows = r.message || [];
						res(rows.map(c => ({
							id: c.name,
							title: c.subject || c.name,
							type: "Appointment", tab: "appointments",
							owner: c.owner || "",
							created: formatActivityTime(c.creation),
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

				// 4. Tasks
				new Promise(res => frappe.call({
					method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_tasks_with_children",
					args: { issue_name: issueName },
					callback: r => {
						const rows = r.message || [];
						res(rows.map(c => ({
							id: c.name,
							title: c.subject || c.name,
							type: "Task", tab: "tasks",
							owner: c.owner || "",
							created: formatActivityTime(c.creation),
							status: (c.status || "").toLowerCase() === "completed" ? "completed" : "scheduled",
							meta: c.exp_end_date
								? new Date(c.exp_end_date).toLocaleString("en-IN", {
									day: "2-digit", month: "short",
									hour: "2-digit", minute: "2-digit"
								}) : ""
						})));
					},
					error: () => res([])
				}))
			]).then(([notes, calls, appointments, tasks]) => {
				me.detailActivities = [...notes, ...calls, ...appointments, ...tasks];
				me.detailActivities.sort((a, b) => b.id.localeCompare(a.id));
				resolve(me.detailActivities);
			});
		});
	};

	const injectDetailActivities = () => {
		const $list = $("#activityList");
		if (!$list.length) return;
		$list.empty();

		if (!me.detailActivities.length) {
			$list.html('<div style="padding:20px;text-align:center;color:#9ca3af;font-size:12px;">No activities yet</div>');
			applyFilter();
			return;
		}

		const iconMap = { Note: "ti-notes", Call: "ti-phone", Appointment: "ti-calendar-event", Task: "ti-checklist" };
		const colorMap = { Note: "#3b7ef8", Call: "#16a34a", Appointment: "#d97706", Task: "#dc2626" };

		me.detailActivities.forEach((a) => {
			const icon = iconMap[a.type] || "ti-notes";
			const color = colorMap[a.type] || "#9ca3af";

			let actionButtons = "";
			if (["Call", "Appointment", "Task"].includes(a.type)) {
				actionButtons = `
					<button class="ol-act-edit" data-act-type="${a.type}" data-act-id="${esc(a.id)}"
						title="Edit" style="border:none;background:transparent;color:#2f4de0;cursor:pointer;padding:2px;display:inline-flex;">
						<i class="ti ti-pencil" style="font-size:13px;"></i>
					</button>
				`;
			} else if (a.type === "Note") {
				const is_owner = frappe.session.user === a.owner;
				const is_admin = frappe.session.user === 'Administrator';
				if (is_owner || is_admin) {
					actionButtons = `
						<button class="ol-act-edit" data-act-type="Note" data-act-id="${esc(a.id)}"
							title="Edit Note" style="border:none;background:transparent;color:#2f4de0;cursor:pointer;padding:2px;display:inline-flex;">
							<i class="ti ti-pencil" style="font-size:13px;"></i>
						</button>
						${is_admin ? `
						<button class="note-delete" data-idx="${a.id}"
							title="Delete Note" style="border:none;background:transparent;color:#dc2626;cursor:pointer;padding:2px;display:inline-flex;margin-left:4px;">
							<i class="ti ti-trash" style="font-size:13px;"></i>
						</button>` : ''}
					`;
				}
			}

			$list.append(`
				<div class="act-item" data-tab="${a.tab}" data-status="${a.status}"
					style="display:flex;align-items:flex-start;gap:12px;
						padding:12px 16px;border-bottom:1px solid rgba(0,0,0,0.05);">
					<div style="width:30px;height:30px;border-radius:8px;
						background:${color}15;color:${color};
						display:flex;align-items:center;justify-content:center;
						font-size:14px;flex-shrink:0;margin-top:1px;">
						<i class="ti ${icon}"></i>
					</div>
					<div style="flex:1;min-width:0;">
						<div style="font-size:13px;color:#111827;line-height:1.5;word-break:break-word;text-align:left;white-space:pre-wrap;display:flex;align-items:flex-start;"><span>${esc(a.title)}</span>${actionButtons ? `<span style="display:inline-flex;align-items:center;gap:4px;margin-left:6px;margin-top:2px;flex-shrink:0;">${actionButtons}</span>` : ""}</div>
						<div style="font-size:11px;color:#9ca3af;margin-top:3px;
							display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
							<span>${esc(a.owner)}</span>
							<span>·</span>
							<span>${a.created}</span>
							${a.meta ? `<span>·</span><span style="color:#374151;">${esc(a.meta)}</span>` : ""}
						</div>
					</div>
					<div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;flex-shrink:0;margin-top:2px;">
						<span style="font-size:10px;font-weight:600;padding:2px 8px;border-radius:10px;
							background:${color}15;color:${color};white-space:nowrap;">
							${esc(a.type)}
						</span>
					</div>
				</div>
			`);
		});

		$list.off("click.olActEdit", ".ol-act-edit").on("click.olActEdit", ".ol-act-edit", function (e) {
			e.preventDefault();
			e.stopPropagation();
			const type = $(this).data("actType");
			const id = $(this).data("actId");
			_openActivityEditModal(type, id);
		});

		$list.off("click.olActDelete", ".note-delete").on("click.olActDelete", ".note-delete", function (e) {
			e.preventDefault();
			e.stopPropagation();
			const idx = $(this).data("idx");
			frappe.confirm(
				"Are you sure you want to delete this note?",
				() => {
					frappe.call({
						method: "renewal_module.custom_module.page.ticket_list.ticket_list.delete_issue_note",
						args: { issue_name: issueName, idx: idx },
						callback: function (r) {
							frappe.show_alert({ message: "Note deleted!", indicator: "green" });
							fetchDetailActivities().then(injectDetailActivities);
						}
					});
				}
			);
		});

		applyFilter();
	};

	const fetchDetailAttachments = () => {
		return new Promise((resolve) => {
			frappe.call({
				method: "frappe.client.get_list",
				args: {
					doctype: "File",
					fields: ["name", "file_name", "file_url", "file_size", "creation", "owner"],
					filters: {
						attached_to_doctype: "Issue",
						attached_to_name: issueName,
						is_folder: 0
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
						created: formatActivityTime(f.creation),
						description: "",
					}));

					me.detailAttachments = files;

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
							(rc.message || []).forEach(c => {
								descMap[c.reference_name] = c.content || "";
							});
							me.detailAttachments.forEach(f => {
								f.description = descMap[f.id] || "";
							});
							resolve(me.detailAttachments);
						}
					});
				},
				error: () => resolve([])
			});
		});
	};

	const injectDetailAttachments = () => {
		const $list = $("#ticketAttFileList");
		if (!$list.length) return;

		const extIcon = (name) => {
			const ext = (name || "").split(".").pop().toLowerCase();
			return {
				pdf: "fa-file-pdf-o", doc: "fa-file-word-o", docx: "fa-file-word-o",
				xls: "fa-file-excel-o", xlsx: "fa-file-excel-o",
				png: "fa-file-image-o", jpg: "fa-file-image-o", jpeg: "fa-file-image-o"
			}[ext] || "fa-file-o";
		};
		const fmtSize = (b) => {
			if (!b) return "";
			if (b < 1024) return `${b} B`;
			if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`;
			return `${(b / 1048576).toFixed(1)} MB`;
		};

		const renderFiles = () => {
			if (!me.detailAttachments.length) {
				$list.html(`<div style="text-align:center;padding:16px;font-size:12px;color:#9ca3af;">
					No attachments yet</div>`);
				return;
			}
			const isAdmin = frappe.user_roles.includes("Administrator");
			$list.html(me.detailAttachments.map(f => {
				const deleteButton = isAdmin
					? `<button class="btn btn-link btn-sm text-danger p-0 attachment-delete" data-file-name="${esc(f.id)}" title="Delete attachment"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px;"><path d="M3 6h18" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="M9 6V4h6v2" /></svg></button>`
					: "";
				return `
				<div style="display:flex;align-items:center;gap:10px;padding:8px 10px;
					background:#f8fafc;border:1px solid rgba(0,0,0,0.07);border-radius:8px;margin-bottom:6px;">
					<i class="fa ${extIcon(f.name)}"
						style="font-size:20px;color:#3b7ef8;flex-shrink:0;"></i>
					<div style="flex:1;min-width:0;">
						<a href="${esc(f.url)}" target="_blank"
							style="font-size:12px;font-weight:600;color:#111827;
								white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
								display:block;text-decoration:none;"
							onmouseenter="this.style.color='#3b7ef8'"
							onmouseleave="this.style.color='#111827'">
							${esc(f.name)}
						</a>
						<div style="font-size:10px;color:#9ca3af;margin-top:1px;">
							${fmtSize(f.size)}${f.size ? " · " : ""}${esc(f.owner)} · ${f.created}
						</div>
						${f.description ? `<div style="font-size:11px;color:#374151;margin-top:3px;
							font-style:italic;">${esc(f.description)}</div>` : ""}
					</div>
					<div style="display:flex;align-items:center;gap:6px;">
						<a href="${esc(f.url)}" download="${esc(f.name)}"
							style="width:26px;height:26px;border-radius:6px;
								border:1px solid rgba(0,0,0,0.1);background:#fff;
								display:flex;align-items:center;justify-content:center;
								color:#6b7280;text-decoration:none;flex-shrink:0;"
							title="Download">
							<i class="fa fa-download" style="font-size:13px;"></i>
						</a>
						${deleteButton}
					</div>
				</div>`;
			}).join(""));

			if (isAdmin) {
				$list.find(".attachment-delete").off("click").on("click", function (event) {
					event.preventDefault();
					event.stopPropagation();
					const fileName = $(this).data("fileName");
					if (!fileName) return;

					frappe.confirm(
						"Delete this attachment?",
						() => {
							frappe.call({
								method: "frappe.client.delete",
								args: {
									doctype: "File",
									name: fileName,
								},
								callback: () => {
									frappe.show_alert({ message: "Attachment removed", indicator: "green" });
									fetchDetailAttachments().then(injectDetailAttachments);
								}
							});
						}
					);
				});
			}
		};

		renderFiles();

		$(document).off("click.ticketAtt", "#ticketAttUploadZone")
			.on("click.ticketAtt", "#ticketAttUploadZone", () => {
				const description = $("#ticketAttDescription").val().trim();

				new frappe.ui.FileUploader({
					doctype: "Issue",
					docname: issueName,
					on_success: (file) => {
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

						me.detailAttachments.unshift({
							id: file.name,
							name: file.file_name || file.name,
							url: file.file_url || "",
							size: file.file_size || 0,
							owner: frappe.session.user,
							created: "Just now",
							description: description,
						});

						$("#ticketAttDescription").val("");
						renderFiles();
						frappe.show_alert({ message: "File uploaded!", indicator: "green" });
					},
				});
			});
	};

	const applyFilter = () => {
		const isAttach = me.activeTab === "attachments";
		const isActivity = me.activeTab === "activity";
		const supportsFilter = isActivity || ["calls", "appointments", "tasks"].includes(me.activeTab);

		$("#activityList").toggle(!isAttach);
		$("#attachmentsPanel").toggleClass("hidden", !isAttach).toggle(isAttach);
		$("#actFilter").toggle(supportsFilter);
		$("#actBottom").toggle(!isAttach);

		if (!supportsFilter) {
			me.activeFilter = "all";
			const $filter = $("#actFilter");
			$filter.find(".act-filter").css({ background: "#f1f5f9", color: "#6b7280", border: "1px solid rgba(0,0,0,0.08)" }).removeClass("active");
			$filter.find('.act-filter[data-filter="all"]').css({ background: "rgba(59,126,248,0.1)", color: "#3b7ef8", border: "1px solid rgba(59,126,248,0.2)" }).addClass("active");
		}

		if (!isAttach) {
			$("#activityList .act-item").each((_, item) => {
				const $item = $(item);
				const tabOk = isActivity || $item.data("tab") === me.activeTab;
				const filtOk = me.activeFilter === "all" || $item.data("status") === me.activeFilter;
				$item.css("display", tabOk && filtOk ? "flex" : "none");
			});

			const visibleCount = $("#activityList .act-item:visible").length;
			if (visibleCount === 0) {
				$("#activityList .empty-notice").remove();
			} else {
				$("#activityList .empty-notice").remove();
			}
		}

		closeAllInputs();
		renderBottomBtn();
	};

	const renderBottomBtn = () => {
		const cfg = me.tabConfig[me.activeTab];
		const $bottom = $("#actBottom");
		if (!cfg || !cfg.label) { $bottom.empty(); return; }
		$bottom.html(`<button class="add-btn" type="button" data-toggle-input="${me.activeTab}"><i class="ti ${cfg.icon}"></i> ${cfg.label}</button>`);
	};

	const closeAllInputs = () => { $(".act-input-area").addClass("hidden").hide(); };

	const bindActivityFilters = () => {
		const $header = $("#actHeader");
		const $filter = $("#actFilter");

		$header.off("click.olTab", ".act-tab").on("click.olTab", ".act-tab", (e) => {
			const $t = $(e.currentTarget);
			const tab = String($t.data("tab") || "notes");

			$header.find(".act-tab").removeClass("active");
			$t.addClass("active");

			me.activeTab = tab;
			if (tab === "attachments") {
				fetchDetailAttachments().then(injectDetailAttachments);
			}
			applyFilter();
		});

		$filter.off("click.ol", ".act-filter").on("click.ol", ".act-filter", (e) => {
			const $f = $(e.currentTarget);
			$filter.find(".act-filter").css({ background: "#f1f5f9", color: "#6b7280", border: "1px solid rgba(0,0,0,0.08)" }).removeClass("active");
			$f.css({ background: "rgba(59,126,248,0.1)", color: "#3b7ef8", border: "1px solid rgba(59,126,248,0.2)" }).addClass("active");
			me.activeFilter = String($f.data("filter") || "all");
			applyFilter();
		});

		// Initial highlight matching the active filter
		$filter.find(".act-filter").css({ background: "#f1f5f9", color: "#6b7280", border: "1px solid rgba(0,0,0,0.08)" }).removeClass("active");
		$filter.find(`.act-filter[data-filter="${me.activeFilter}"]`)
			.css({ background: "rgba(59,126,248,0.1)", color: "#3b7ef8", border: "1px solid rgba(59,126,248,0.2)" }).addClass("active");
	};

	// ─── Save Handlers ──────────────────────────────────────────

	$(document).off("click.tlD").on("click.tlD", "[data-toggle-input]", (e) => {
		e.stopPropagation();
		const tab = String($(e.currentTarget).data("toggleInput") || "");
		const cfg = me.tabConfig[tab]; if (!cfg?.inputId) return;
		const $el = $(`#${cfg.inputId}`);
		const open = $el.is(":visible");
		closeAllInputs();
		if (!open) {
			$el.removeClass("hidden").show();
			$el.find("textarea,input:not([readonly])").first().focus();

			if (tab === "calls") {
				const today = new Date().toISOString().split("T")[0];
				const now = new Date().toTimeString().slice(0, 5);

				if (!$("#callStartDate").val()) $("#callStartDate").val(today);
				if (!$("#callStartTime").val()) $("#callStartTime").val(now);
				if (!$("#callEndDate").val()) $("#callEndDate").val(today);

				ensurePanelContext().then(() => {
					$("#callRelatedTo").val(defaultCustomer || "");

					const spName = (_current_ticket_details && (_current_ticket_details.sales_person || (_current_ticket_details.sales_person_details && _current_ticket_details.sales_person_details.full_name))) || "";
					if (spName) {
						$("#callSalesTeam").val(spName);
						me._callSP = { name: spName, email_id: "", mobile_no: "" };
						frappe.call({
							method: "frappe.client.get_list",
							args: {
								doctype: "Sales Person",
								fields: ["name", "employee"],
								filters: [["Sales Person", "sales_person_name", "=", spName]],
								limit_page_length: 1,
							},
							callback: (r) => {
								const sp = (r.message || [])[0];
								if (!sp?.employee) return;
								frappe.call({
									method: "frappe.client.get",
									args: { doctype: "Employee", name: sp.employee },
									callback: (r2) => {
										const emp = r2.message || {};
										me._callSP.email_id = emp.company_email || emp.personal_email || "";
										me._callSP.mobile_no = emp.cell_number || emp.mobile_no || "";
									}
								});
							}
						});
					} else {
						$("#callSalesTeam").val(frappe.session.user || "");
						me._callSP = { name: frappe.session.user, email_id: "", mobile_no: "" };
						frappe.call({
							method: "frappe.client.get_value",
							args: {
								doctype: "User",
								filters: { name: frappe.session.user },
								fieldname: ["full_name", "email", "mobile_no", "phone"]
							},
							callback: (r) => {
								const u = r.message || {};
								me._callSP.name = u.full_name || frappe.session.user;
								me._callSP.email_id = u.email || "";
								me._callSP.mobile_no = u.mobile_no || u.phone || "";
								$("#callSalesTeam").val(me._callSP.name);
							}
						});
					}

					if (!$("#callStatus").val()) $("#callStatus").val("Scheduled");
				});
			}

			if (tab === "appointments") {
				ensurePanelContext().then(() => {
					$("#apptCustomerName").val(defaultCustomer || "");

					const now = new Date();
					now.setHours(now.getHours() + 1, 0, 0, 0);
					const pad = n => String(n).padStart(2, "0");
					const dt = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:00`;
					if (!$("#apptScheduledTime").val())
						$("#apptScheduledTime").val(dt);

					// Prefill customer email & phone from ticket contacts
					const contact = (_current_ticket_contacts && _current_ticket_contacts.length) ? _current_ticket_contacts[0] : null;
					if (contact) {
						if (!$("#apptCustomerEmail").val())
							$("#apptCustomerEmail").val(contact.email_id || contact.email || "");
						if (!$("#apptCustomerPhone").val())
							$("#apptCustomerPhone").val(contact.mobile_no || contact.phone || "");
					}

					_buildParticipantsPicker({
						triggerSel: "#apptPartTrigger",
						menuSel: "#apptPartMenu",
						labelSel: "#apptPartLabel",
						chipsSel: "#apptPartChips",
						preselected: [],
						ns: "olApptPartInline",
					});
				});
			}

			if (tab === "tasks") {
				ensurePanelContext().then(() => {
					if (!$("#taskDescHost").data("built")) {
						me._taskDescCtrl = frappe.ui.form.make_control({
							parent: $("#taskDescHost").get(0),
							df: { fieldname: "ol_task_desc", fieldtype: "Text Editor", label: "" },
							render_input: true,
						});
						$("#taskDescHost").data("built", true);
					}
					_buildParticipantsPicker({
						triggerSel: "#taskAssignTrigger",
						menuSel: "#taskAssignMenu",
						labelSel: "#taskAssignLabel",
						chipsSel: "#taskAssignChips",
						preselected: [],
						ns: "olTaskAssignInline",
					});
				});
			}
		}
	});

	$(document).on("click.olD", "[data-close-tab]", (e) => {
		const tab = String($(e.currentTarget).data("closeTab") || "");
		const cfg = me.tabConfig[tab]; if (cfg?.inputId) $(`#${cfg.inputId}`).addClass("hidden").hide();
	});

	// Save Note
	$(document).on("click.olD", "[data-action='save-note']", () => {
		const $note = $("#noteText");
		const txt = ($note.val() || "").trim();
		if (!txt) return;
		frappe.call({
			method: "renewal_module.custom_module.page.ticket_list.ticket_list.add_issue_note",
			args: {
				issue_name: issueName,
				note_text: txt
			},
			callback: (r) => {
				$note.val("");
				$("#inputNotes").addClass("hidden").hide();
				frappe.show_alert({ message: "Note saved!", indicator: "green" });
				fetchDetailActivities().then(injectDetailActivities);
			},
			error: () => frappe.show_alert({ message: "Failed to save note.", indicator: "red" })
		});
	});

	// Save Call
	$(document).on("click.olD", "[data-action='save-call']", async () => {
		const subject = $("#callSubject").val().trim();
		const status = $("#callStatus").val() || "Scheduled";
		const description = $("#callDescription").val().trim();
		const startDate = $("#callStartDate").val().trim();
		const startTime = $("#callStartTime").val().trim();
		const endDate = $("#callEndDate").val().trim();
		const endTime = $("#callEndTime").val().trim();
		const relatedTo = $("#callRelatedTo").val().trim();

		if (!subject) {
			frappe.show_alert({ message: "Subject is required.", indicator: "orange" });
			return;
		}
		if (!description) {
			frappe.show_alert({ message: "Description is required.", indicator: "orange" });
			return;
		}

		const customer_name = relatedTo || defaultCustomer;
		const sales_person = customer_name ? await getCustomerSalesPerson(customer_name) : "";

		frappe.call({
			method: "frappe.client.insert",
			args: {
				doc: {
					doctype: "Call List",
					custom_date: new Date().toISOString().split("T")[0],
					subject: subject,
					status: status,
					description: description,
					start_date: startDate,
					start_timing: startTime ? startTime + ":00" : "00:00:00",
					end_date: endDate,
					end_timing: endTime ? endTime + ":00" : "00:00:00",
					related_to: "Customer",
					name1: customer_name,
					reference: "Issue",
					reference_to: issueName,
					custom_sales_person: sales_person
				}
			},
			callback: async (r) => {
				if (r.message) {
					const callName = r.message.name;
					const userInfo = await frappe.call({
						method: "frappe.client.get_value",
						args: {
							doctype: "User",
							filters: { name: frappe.session.user },
							fieldname: ["full_name", "email", "mobile_no", "phone"]
						}
					});
					const u = userInfo.message || {};

					await frappe.call({
						method: "frappe.client.insert",
						args: {
							doc: {
								parent: callName,
								parenttype: "Call List",
								parentfield: "sales_team",
								doctype: "Sales Team",
								sales_person: u.full_name || frappe.session.user,
								mobile_no: u.mobile_no || u.phone,
								email_id: u.email
							}
						}
					});

					$("#callSubject, #callDescription, #callStartDate, #callStartTime, #callEndDate, #callEndTime").val("");
					$("#callStatus").val("Scheduled");
					$("#inputCalls").addClass("hidden").hide();
					frappe.show_alert({ message: "Call logged!", indicator: "green" });
					fetchDetailActivities().then(injectDetailActivities);
				}
			},
			error: () => frappe.show_alert({ message: "Failed to log call.", indicator: "red" })
		});
	});

	// Save Appointment
	$(document).on("click.olD", "[data-action='save-appointment']", () => {
		const subject = $("#apptSubject").val().trim();
		const custName = $("#apptCustomerName").val().trim();
		const custPhone = $("#apptCustomerPhone").val().trim();
		const custEmail = $("#apptCustomerEmail").val().trim();
		const scheduledTimeRaw = $("#apptScheduledTime").val().trim();
		const apptDescription = $("#apptDetails").val().trim();

		if (!subject) {
			frappe.show_alert({ message: "Subject is required.", indicator: "orange" });
			return;
		}
		if (!custEmail) {
			frappe.show_alert({ message: "Customer Email is required.", indicator: "orange" });
			return;
		}
		if (!scheduledTimeRaw) {
			frappe.show_alert({ message: "Scheduled Time is required.", indicator: "orange" });
			return;
		}

		const scheduledTime = scheduledTimeRaw.replace("T", " ") + ":00";
		const partSet = $("#apptPartMenu").data("selected") || new Set();

		frappe.call({
			method: "frappe.client.insert",
			args: {
				doc: {
					doctype: "Appointment",
					appointment_with: "Customer",
					party: custName || defaultCustomer,
					subject: subject,
					customer_name: custName || defaultCustomer,
					customer_phone_number: custPhone,
					customer_email: custEmail,
					customer_details: apptDescription,
					description: apptDescription,
					scheduled_time: scheduledTime,
					custom_participants: [...partSet].map(id => ({ user: id })),
					reference: "Issue",
					reference_to: issueName,
				}
			},
			callback: (r) => {
				$("#apptSubject, #apptScheduledTime, #apptCustomerPhone, #apptCustomerEmail, #apptDetails").val("");
				const pickerMenu = $("#apptPartMenu");
				if (pickerMenu.data("selected")) {
					pickerMenu.data("selected").clear();
				}
				$("#apptPartChips").html(`<span style="font-size:11px;color:#9ca3af;">No participants selected</span>`);
				$("#apptPartLabel").text("Select participants…").css("color", "#9ca3af");

				$("#inputAppointments").addClass("hidden").hide();
				frappe.show_alert({ message: "Appointment scheduled!", indicator: "green" });
				fetchDetailActivities().then(injectDetailActivities);
			},
			error: () => frappe.show_alert({ message: "Failed to schedule appointment.", indicator: "red" })
		});
	});

	// Save Task
	$(document).on("click.olD", "[data-action='save-task']", () => {
		const subject = $("#taskSubject").val().trim();
		const exp_end_date = $("#taskEndDate").val().trim();
		const priority = $("#taskPriority").val() || "Medium";
		const description = me._taskDescCtrl ? (me._taskDescCtrl.get_value() || "") : "";
		const assignSet = $("#taskAssignMenu").data("selected") || new Set();

		if (!subject) {
			frappe.show_alert({ message: "Subject is required.", indicator: "orange" });
			return;
		}
		if (!assignSet.size) {
			frappe.show_alert({ message: "Assign To is required.", indicator: "orange" });
			return;
		}

		frappe.call({
			method: "frappe.client.insert",
			args: {
				doc: {
					doctype: "Task",
					subject: subject,
					description: description,
					exp_end_date: exp_end_date ? exp_end_date.replace("T", " ") + ":00" : "",
					priority: priority,
					reference: "Issue",
					reference_to: issueName,
					custom_users: [...assignSet].map((u) => ({ user: u })),
				}
			},
			callback: (r) => {
				$("#taskSubject, #taskEndDate").val("");
				$("#taskPriority").val("Medium");
				const pickerMenu = $("#taskAssignMenu");
				if (pickerMenu.data("selected")) {
					pickerMenu.data("selected").clear();
				}
				$("#taskAssignChips").html(`<span style="font-size:11px;color:#9ca3af;">No participants selected</span>`);
				$("#taskAssignLabel").text("Select users…").css("color", "#9ca3af");

				if (me._taskDescCtrl) me._taskDescCtrl.set_value("");
				$("#inputTasks").addClass("hidden").hide();
				frappe.show_alert({ message: "Task created!", indicator: "green" });
				fetchDetailActivities().then(injectDetailActivities);
			},
			error: () => frappe.show_alert({ message: "Failed to save task.", indicator: "red" })
		});
	});

	// Native Date picker native picker helper
	$(document).off("click.showPicker", ".act-input-area input[type='date'], .act-input-area input[type='time'], .act-input-area input[type='datetime-local']")
		.on("click.showPicker", ".act-input-area input[type='date'], .act-input-area input[type='time'], .act-input-area input[type='datetime-local']", function () {
			if (typeof this.showPicker === "function") {
				try {
					this.showPicker();
				} catch (e) {
					console.warn("showPicker failed", e);
				}
			}
		});

	const _openActivityEditModal = (type, docname) => {
		if (!type || !docname) return;

		if (type === "Note") {
			const noteAct = me.detailActivities.find(a => a.type === "Note" && String(a.id) === String(docname));
			if (!noteAct) {
				frappe.show_alert({ message: "Could not find Note.", indicator: "red" });
				return;
			}
			const doc = {
				name: docname,
				note: noteAct.title
			};
			_renderActivityEditModal(type, "custom_note", doc);
		} else {
			const dtMap = { Call: "Call List", Appointment: "Appointment", Task: "Task" };
			const doctype = dtMap[type];
			if (!doctype) return;

			frappe.call({
				method: "frappe.client.get",
				args: { doctype, name: docname },
				callback: (r) => {
					const doc = r.message;
					if (!doc) { frappe.show_alert({ message: "Could not load record.", indicator: "red" }); return; }
					_renderActivityEditModal(type, doctype, doc);
				},
				error: () => frappe.show_alert({ message: "Could not load record.", indicator: "red" }),
			});
		}
	};

	const _renderActivityEditModal = (type, doctype, doc) => {
		$("#olActEditOverlay").remove();

		let body = "";
		if (type === "Note") {
			body = `
				<div class="ol-field">
					<label class="ol-field-label">Note</label>
					<textarea class="ol-field-input" id="aeNote" rows="5" style="resize:vertical;">${esc(doc.note)}</textarea>
				</div>`;
		} else if (type === "Call") {
			const opts = ["Scheduled", "Held", "Cancelled", "Not Responding"];
			body = `
				<div class="ol-field"><label class="ol-field-label">Subject</label>
					<input class="ol-field-input" id="aeSubject" value="${esc(doc.subject)}"></div>
				<div class="ol-field" style="margin-top:10px;"><label class="ol-field-label">Status</label>
					<select class="ol-field-input" id="aeStatus">
						${opts.map(o => `<option value="${o}" ${doc.status === o ? "selected" : ""}>${o}</option>`).join("")}
					</select></div>
				<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px;">
					<div class="ol-field"><label class="ol-field-label">Start Date</label>
						<input type="date" class="ol-field-input" id="aeStartDate" value="${esc(doc.start_date)}"></div>
					<div class="ol-field"><label class="ol-field-label">Start Time</label>
						<input type="time" class="ol-field-input" id="aeStartTime" value="${esc(doc.start_timing ? doc.start_timing.slice(0, 5) : "")}"></div>
					<div class="ol-field"><label class="ol-field-label">End Date</label>
						<input type="date" class="ol-field-input" id="aeEndDate" value="${esc(doc.end_date)}"></div>
					<div class="ol-field"><label class="ol-field-label">End Time</label>
						<input type="time" class="ol-field-input" id="aeEndTime" value="${esc(doc.end_timing ? doc.end_timing.slice(0, 5) : "")}"></div>
				</div>
				<div class="ol-field" style="margin-top:10px;"><label class="ol-field-label">Description</label>
					<textarea class="ol-field-input" id="aeDesc" rows="3" style="resize:vertical;">${esc(doc.description)}</textarea></div>`;
		} else if (type === "Appointment") {
			const dt = (doc.scheduled_time || "").replace(" ", "T").slice(0, 16);
			body = `
				<div class="ol-field"><label class="ol-field-label">Subject</label>
					<input class="ol-field-input" id="aeSubject" value="${esc(doc.subject || doc.custom_subject)}"></div>
				<div class="ol-field" style="margin-top:10px;"><label class="ol-field-label">Scheduled Time</label>
					<input type="datetime-local" class="ol-field-input" id="aeSched" value="${esc(dt)}"></div>
				<div class="ol-field" style="margin-top:10px;"><label class="ol-field-label">Details</label>
					<textarea class="ol-field-input" id="aeDetails" rows="3" style="resize:vertical;">${esc(doc.customer_details)}</textarea>
				</div>
				<div class="ol-field" style="margin-top:10px;">
					<label class="ol-field-label">Participants</label>
					<div style="position:relative;">
						<div id="aePartTrigger" style="border:1px solid rgba(0,0,0,0.12);border-radius:8px;padding:8px 12px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;background:#fff;">
							<span id="aePartLabel" style="font-size:12px;color:#9ca3af;">Search & select participants…</span>
							<i class="ti ti-chevron-down" style="font-size:13px;color:#9ca3af;"></i>
						</div>
						<div id="aePartMenu" style="display:none;position:absolute;top:calc(100% + 4px);left:0;right:0;max-height:240px;overflow-y:auto;background:#fff;border:1px solid rgba(0,0,0,0.1);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,0.12);z-index:9300;padding:6px;width:100%;"></div>
					</div>
					<div id="aePartChips" style="margin-top:8px;display:flex;flex-wrap:wrap;"></div>
				</div>`;
		} else if (type === "Task") {
			const prio = ["Low", "Medium", "High"];
			const end = (doc.exp_end_date || "").replace(" ", "T").slice(0, 16);
			body = `
				<div class="ol-field"><label class="ol-field-label">Subject</label>
					<input class="ol-field-input" id="aeSubject" value="${esc(doc.subject)}"></div>
				<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px;">
					<div class="ol-field"><label class="ol-field-label">Priority</label>
						<select class="ol-field-input" id="aePriority">
							${prio.map(p => `<option value="${p}" ${doc.priority === p ? "selected" : ""}>${p}</option>`).join("")}
						</select></div>
					<div class="ol-field"><label class="ol-field-label">Expected End</label>
						<input type="datetime-local" class="ol-field-input" id="aeEnd" value="${esc(end)}"></div>
				</div>
				<div class="ol-field" style="margin-top:10px;"><label class="ol-field-label">Description</label>
					<textarea class="ol-field-input" id="aeDesc" rows="3" style="resize:vertical;">${esc(_stripHtml(doc.description))}</textarea></div>
				<div class="ol-field" style="margin-top:10px;">
					<label class="ol-field-label">Assign To</label>
					<div style="position:relative;">
						<div id="aeTaskAssignTrigger" style="border:1px solid rgba(0,0,0,0.12);border-radius:8px;padding:8px 12px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;background:#fff;">
							<span id="aeTaskAssignLabel" style="font-size:12px;color:#9ca3af;">Search & select users…</span>
							<i class="ti ti-chevron-down" style="font-size:13px;color:#9ca3af;"></i>
						</div>
						<div id="aeTaskAssignMenu" style="display:none;position:absolute;top:calc(100% + 4px);left:0;right:0;max-height:240px;overflow-y:auto;background:#fff;border:1px solid rgba(0,0,0,0.1);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,0.12);z-index:9300;padding:6px;width:100%;"></div>
					</div>
					<div id="aeTaskAssignChips" style="margin-top:8px;display:flex;flex-wrap:wrap;"></div>
				</div>`;
		}

		const $ov = $(`
		<div id="olActEditOverlay" style="position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:9200;display:flex;align-items:center;justify-content:center;padding:20px;">
			<div style="background:#fff;border-radius:16px;width:100%;max-width:520px;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.18);">
				<div style="padding:16px 22px;border-bottom:1px solid rgba(0,0,0,0.08);display:flex;align-items:center;justify-content:space-between;">
					<div style="font-family:'DM Sans',sans-serif;font-size:15px;font-weight:700;color:#111827;">Edit ${esc(type)}</div>
					<button id="aeClose" style="width:30px;height:30px;border-radius:50%;border:1px solid rgba(0,0,0,0.1);background:transparent;color:#9ca3af;cursor:pointer;display:flex;align-items:center;justify-content:center;"><i class="ti ti-x"></i></button>
				</div>
				<div style="flex:1;overflow-y:auto;padding:18px 22px;">${body}</div>
				<div style="padding:12px 22px;border-top:1px solid rgba(0,0,0,0.08);display:flex;justify-content:flex-end;gap:8px;background:#f8fafc;border-radius:0 0 16px 16px;">
					<button id="aeCancel" style="padding:8px 16px;border-radius:6px;border:1px solid rgba(0,0,0,0.1);background:#fff;font-size:13px;cursor:pointer;color:#374151;">Cancel</button>
					<button id="aeSave" class="btn btn-primary" style="padding:8px 20px;"><i class="ti ti-device-floppy" style="margin-right:4px;"></i>Save</button>
				</div>
			</div>
		</div>`);

		$(document.body).append($ov);

		if (type === "Appointment") {
			const pre = (Array.isArray(doc.custom_participants) ? doc.custom_participants : [])
				.map(r => r.user).filter(Boolean);
			_buildParticipantsPicker({
				triggerSel: "#aePartTrigger",
				menuSel: "#aePartMenu",
				labelSel: "#aePartLabel",
				chipsSel: "#aePartChips",
				preselected: pre,
				ns: "aeApptPart",
			});
		}
		if (type === "Task") {
			const pre = (Array.isArray(doc.custom_users) ? doc.custom_users : [])
				.map(r => r.user).filter(Boolean);
			_buildParticipantsPicker({
				triggerSel: "#aeTaskAssignTrigger",
				menuSel: "#aeTaskAssignMenu",
				labelSel: "#aeTaskAssignLabel",
				chipsSel: "#aeTaskAssignChips",
				preselected: pre,
				ns: "aeTaskAssign",
			});
		}

		const close = () => $ov.remove();
		$ov.on("click", "#aeClose, #aeCancel", close);
		$ov.on("click", (e) => { if ($(e.target).is($ov)) close(); });

		$ov.on("click", "#aeSave", () => {
			const updates = {};
			if (type === "Note") {
				updates.note = $ov.find("#aeNote").val().trim();
			} else if (type === "Call") {
				updates.subject = $ov.find("#aeSubject").val().trim();
				updates.status = $ov.find("#aeStatus").val();
				updates.start_date = $ov.find("#aeStartDate").val();
				updates.start_timing = $ov.find("#aeStartTime").val();
				updates.end_date = $ov.find("#aeEndDate").val();
				updates.end_timing = $ov.find("#aeEndTime").val();
				updates.description = $ov.find("#aeDesc").val().trim();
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
				fetchDetailActivities().then(injectDetailActivities);
			};

			if (type === "Note") {
				frappe.call({
					method: "renewal_module.custom_module.page.ticket_list.ticket_list.update_issue_note",
					args: {
						issue_name: issueName,
						idx: doc.name,
						note_text: updates.note
					},
					callback: (r) => { if (r.message) afterSave(); },
					error: () => frappe.show_alert({ message: "Failed to update Note.", indicator: "red" }),
				});
			} else if (type === "Appointment") {
				const partSet = $("#aePartMenu").data("selected") || new Set();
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
				const assignSet = $("#aeTaskAssignMenu").data("selected") || new Set();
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
	};

	const _buildParticipantsPicker = (opts) => {
		const ns = opts.ns || "olPart";
		const $menu = $(opts.menuSel);
		const $trigger = $(opts.triggerSel);
		const $label = $(opts.labelSel);
		const $chips = $(opts.chipsSel);
		if (!$menu.length) return;

		const selected = new Set(opts.preselected || []);
		$menu.data("selected", selected);

		const nameFor = (id) => {
			const u = enabledUsers.find(x => (x.user_id || x.email) === id);
			return u ? (u.name || u.email || id) : id;
		};

		const renderChips = () => {
			if (!$chips.length) return;
			if (!selected.size) {
				$chips.html(`<span style="font-size:11px;color:#9ca3af;">No participants selected</span>`);
			} else {
				$chips.html([...selected].map(id => `
					<span style="display:inline-flex;align-items:center;gap:5px;background:rgba(59,126,248,0.1);color:#3b7ef8;font-size:11px;font-weight:600;padding:3px 8px;border-radius:14px;margin:2px 4px 2px 0;">
						${esc(nameFor(id))}
						<i class="ti ti-x ${ns}-chip-x" data-id="${esc(id)}" style="cursor:pointer;font-size:12px;"></i>
					</span>`).join(""));
			}
		};

		const updateLabel = () => {
			const n = selected.size;
			$label.text(n ? `${n} participant(s) selected` : "Search & select participants…")
				.css("color", n ? "#111827" : "#9ca3af");
		};

		const renderMenu = (filter) => {
			const q = (filter || "").toLowerCase();
			const users = enabledUsers.filter(u => {
				const id = u.user_id || u.email || "";
				const name = u.name || "";
				const email = u.email || "";
				return !q || name.toLowerCase().includes(q) || email.toLowerCase().includes(q) || id.toLowerCase().includes(q);
			});
			const list = users.map(u => {
				const id = u.user_id || u.email;
				const label = u.name || u.email || id;
				return `
				<label style="display:flex;align-items:center;gap:8px;padding:7px 10px;border-radius:6px;cursor:pointer;font-size:12px;color:#374151;margin-bottom:0;">
					<input type="checkbox" class="${ns}-cb" value="${esc(id)}" ${selected.has(id) ? "checked" : ""} style="accent-color:#3b7ef8;width:14px;height:14px;cursor:pointer;">
					<span>${esc(label)} <span style="color:#9ca3af;">(${esc(u.email || id)})</span></span>
				</label>`;
			}).join("");
			$menu.html(`
				<div style="position:sticky;top:0;background:#fff;padding:4px 4px 8px;z-index:1;">
					<input type="text" class="${ns}-search ol-field-input" placeholder="Search users…" style="height:32px;font-size:12px;">
				</div>
				<div class="${ns}-list">${list || `<div style="padding:10px;color:#9ca3af;font-size:12px;">No users found</div>`}</div>`);
		};

		$trigger.off("click." + ns).on("click." + ns, (ev) => {
			ev.stopPropagation();
			const open = $menu.is(":visible");
			$menu.toggle(!open);
			if (!open) { renderMenu(""); }
		});

		$menu.off("input." + ns, "." + ns + "-search").on("input." + ns, "." + ns + "-search", function () {
			const q = (this.value || "").toLowerCase();
			const users = enabledUsers.filter(u => {
				const id = u.user_id || u.email || "";
				const name = u.name || "";
				const email = u.email || "";
				return !q || name.toLowerCase().includes(q) || email.toLowerCase().includes(q) || id.toLowerCase().includes(q);
			});
			$menu.find("." + ns + "-list").html(
				users.length
					? users.map(u => {
						const id = u.user_id || u.email;
						const label = u.name || u.email || id;
						return `
						<label style="display:flex;align-items:center;gap:8px;padding:7px 10px;border-radius:6px;cursor:pointer;font-size:12px;color:#374151;margin-bottom:0;">
							<input type="checkbox" class="${ns}-cb" value="${esc(id)}" ${selected.has(id) ? "checked" : ""} style="accent-color:#3b7ef8;width:14px;height:14px;cursor:pointer;">
							<span>${esc(label)} <span style="color:#9ca3af;">(${esc(u.email || id)})</span></span>
						</label>`;
					}).join("")
					: `<div style="padding:10px;color:#9ca3af;font-size:12px;">No users found</div>`
			);
		});

		$menu.off("change." + ns, "." + ns + "-cb").on("change." + ns, "." + ns + "-cb", function () {
			if (this.checked) selected.add(this.value); else selected.delete(this.value);
			updateLabel(); renderChips();
		});

		$(document).off("click." + ns + "chip", "." + ns + "-chip-x").on("click." + ns + "chip", "." + ns + "-chip-x", function (ev) {
			ev.stopPropagation();
			selected.delete($(this).data("id"));
			updateLabel(); renderChips();
			$menu.find("." + ns + "-cb[value='" + $.escapeSelector($(this).data("id")) + "']").prop("checked", false);
		});

		$(document).off("click." + ns + "hide").on("click." + ns + "hide", (ev) => {
			if (!$(ev.target).closest(opts.menuSel + "," + opts.triggerSel).length) $menu.hide();
		});

		updateLabel(); renderChips();
	};

	const _stripHtml = (html) => {
		if (!html) return "";
		const tmp = document.createElement("div");
		tmp.innerHTML = String(html);
		return (tmp.textContent || tmp.innerText || "").trim();
	};

	// Initial load
	ensurePanelContext().then(() => {
		bindActivityFilters();
		fetchDetailActivities().then(injectDetailActivities);
		window.ticket_list_activities = {
			fetch: fetchDetailActivities,
			inject: injectDetailActivities
		};
	});
}

// --- DYNAMIC @ MENTIONS AUTOCOMPLETE ---
let _mentionDropdown = null;

/* ─── @MENTION SYSTEM ─── */
// The mention system allows agents to type @<name> in the compose area to
// tag other users. A floating dropdown appears with matching user suggestions.

/**
 * Creates the floating mention suggestion dropdown DOM element if it does
 * not already exist and appends it to the document body.
 *
 * @returns {HTMLElement} The mention dropdown element.
 */
function ensureMentionDropdown() {
	if (_mentionDropdown) return _mentionDropdown;
	_mentionDropdown = $('<div id="mention-dropdown" class="mention-dropdown d-none" style="position:fixed;z-index:99999;min-width:240px;max-height:240px;overflow-y:auto;background:var(--card-bg,#fff);border:1px solid var(--border-color,#e2e8f0);border-radius:10px;box-shadow:0 8px 32px rgba(0,0,0,0.18);padding:6px;"></div>');
	$(document.body).append(_mentionDropdown);
	return _mentionDropdown;
}

function hideMentionDropdown() {
	if (_mentionDropdown) {
		_mentionDropdown.addClass('d-none').empty();
	}
}

function positionDropdown(rect) {
	const dropdown = ensureMentionDropdown();
	if (!rect) return hideMentionDropdown();
	// Use fixed positioning with viewport coordinates.
	// Prefer positioning below the caret; if not enough room, flip above the editor.
	const ddHeight = 240;
	const viewportH = window.innerHeight;
	const spaceBelow = viewportH - rect.bottom;
	let top;
	if (spaceBelow >= ddHeight || spaceBelow >= 100) {
		top = rect.bottom + 4;
	} else {
		// Flip above: anchor to top of caret minus dropdown height
		const $editor = $('#compose-area');
		const editorRect = $editor.length ? $editor[0].getBoundingClientRect() : rect;
		top = editorRect.top - ddHeight - 4;
	}
	let left = rect.left;
	const ddWidth = 240;
	if (left + ddWidth > window.innerWidth - 8) {
		left = window.innerWidth - ddWidth - 8;
	}
	dropdown.css({
		top: Math.max(8, top) + 'px',
		left: Math.max(8, left) + 'px'
	}).removeClass('d-none');
}

function getCaretCharacterOffsetWithin(element) {
	let caretOffset = 0;
	const sel = window.getSelection();
	if (sel.rangeCount > 0) {
		const range = sel.getRangeAt(0);
		const preRange = range.cloneRange();
		preRange.selectNodeContents(element);
		preRange.setEnd(range.endContainer, range.endOffset);
		caretOffset = preRange.toString().length;
	}
	return caretOffset;
}

function createRangeFromCharacterOffsets(root, start, end) {
	const nodeIterator = document.createNodeIterator(root, NodeFilter.SHOW_TEXT, null);
	let currentNode, count = 0, range = null;
	while ((currentNode = nodeIterator.nextNode())) {
		const nextCount = count + currentNode.textContent.length;
		if (start >= count && start <= nextCount) {
			const rangeStart = { node: currentNode, offset: start - count };
			if (end >= count && end <= nextCount) {
				const rangeEnd = { node: currentNode, offset: end - count };
				range = document.createRange();
				range.setStart(rangeStart.node, rangeStart.offset);
				range.setEnd(rangeEnd.node, rangeEnd.offset);
				return range;
			} else {
				const rangeEndNode = (function () {
					let it2 = document.createNodeIterator(root, NodeFilter.SHOW_TEXT, null);
					let cur2, c2 = 0;
					while ((cur2 = it2.nextNode())) {
						const nc = c2 + cur2.textContent.length;
						if (end <= nc) return { node: cur2, offset: end - c2 };
						c2 = nc;
					}
					return null;
				})();
				if (rangeEndNode) {
					range = document.createRange();
					range.setStart(rangeStart.node, rangeStart.offset);
					range.setEnd(rangeEndNode.node, rangeEndNode.offset);
					return range;
				}
			}
		}
		count = nextCount;
	}
	return null;
}

function getMentionQuery($editor) {
	const caret = getCaretCharacterOffsetWithin($editor[0]);
	const text = $editor.text();
	const lastAt = text.lastIndexOf('@', caret - 1);
	if (lastAt === -1) return null;
	if (lastAt > 0 && /\S@\S/.test(text.substring(lastAt - 1, lastAt + 2))) return null;
	const query = text.substring(lastAt + 1, caret);
	if (/\s/.test(query)) return null;
	return { start: lastAt, end: caret, query };
}

function insertMentionAtRange(start, end, user) {
	const editor = document.getElementById("compose-area");
	if (!editor) return;
	const range = createRangeFromCharacterOffsets(editor, start, end);
	if (!range) return;
	const mentionEmail = user.email || user.name || "";
	const mentionName = user.name || mentionEmail;
	const a = document.createElement('a');
	a.href = mentionEmail ? `mailto:${mentionEmail}` : "#";
	a.textContent = `@${mentionName}`;
	a.setAttribute('data-id', mentionEmail);
	a.setAttribute('data-mention-email', mentionEmail);
	a.setAttribute('data-mention-name', mentionName);
	a.className = 'mention';
	a.setAttribute('contenteditable', 'false');
	const sel = window.getSelection();
	const frag = document.createDocumentFragment();
	const spaceNode = document.createTextNode(' ');
	frag.appendChild(a);
	frag.appendChild(spaceNode);
	range.deleteContents();
	range.insertNode(frag);
	const newRange = document.createRange();
	newRange.setStartAfter(spaceNode);
	newRange.collapse(true);
	sel.removeAllRanges();
	sel.addRange(newRange);
	$("#compose-area").trigger('input');
	$("#compose-area").focus();
}

function triggerMention() {
	const $editor = $("#compose-area");
	if (!$editor.length) return;
	$editor.focus();
	const sel = window.getSelection();
	if (sel.rangeCount > 0) {
		const range = sel.getRangeAt(0);
		const atNode = document.createTextNode("@");
		range.insertNode(atNode);
		const newRange = document.createRange();
		newRange.setStartAfter(atNode);
		newRange.collapse(true);
		sel.removeAllRanges();
		sel.addRange(newRange);
	} else {
		$editor.append("@");
		const newRange = document.createRange();
		newRange.selectNodeContents($editor[0]);
		newRange.collapse(false);
		sel.removeAllRanges();
		sel.addRange(newRange);
	}
	// Use requestAnimationFrame so the browser has rendered the new caret
	// position before we read getClientRects() for dropdown positioning.
	requestAnimationFrame(() => $editor.trigger("input"));
}

// Bind autocomplete events on the compose editor
/**
 * Wires up all keyboard and input events for the compose area editor:
 *   • @mention trigger on "@" keypress.
 *   • Arrow / Enter / Escape navigation within the mention dropdown.
 *   • Tab insertion.
 *   • Paste handling to strip rich formatting.
 *   • Character / word count updates.
 */
function bindComposeAreaEvents() {
	const $editor = $('#compose-area');
	if (!$editor.length) return;

	// Placeholder toggle behavior
	const togglePlaceholder = () => {
		const text = ($editor.text() || "").trim();
		if (text) {
			$editor.removeClass("ql-blank");
		} else {
			$editor.addClass("ql-blank");
		}
	};
	["input", "keyup", "paste", "blur", "change"].forEach(evt => {
		$editor.off(`${evt}.placeholder`).on(`${evt}.placeholder`, togglePlaceholder);
	});
	togglePlaceholder();

	$editor.off('keyup.mention paste.mention input.mention').on('keyup.mention paste.mention input.mention', function (e) {
		const mention = getMentionQuery($editor);
		if (!mention) return hideMentionDropdown();
		const q = (mention.query || '').toLowerCase();

		// Determine active compose tab
		const activeTab = document.querySelector('.compose-tab[data-compose-mode].active');
		const mode = activeTab ? activeTab.getAttribute('data-compose-mode') : 'reply';

		let matches = [];
		if (mode === 'reply' || mode === 'email' || mode === 'oem_update') {
			// Show customer contact person email addresses
			const allContacts = [..._current_ticket_contacts, ...(_current_customer_contacts || [])];
			const uniqueContacts = [];
			const seenEmails = new Set();
			allContacts.forEach(c => {
				const email = (c.email_id || "").trim();
				if (email && !seenEmails.has(email.toLowerCase())) {
					seenEmails.add(email.toLowerCase());
					uniqueContacts.push(c);
				}
			});
			matches = uniqueContacts
				.map(c => ({
					email: c.email_id || "",
					name: c.user_name ? c.user_name.split("-")[0].trim() : ""
				}))
				.filter(c => c.email && (c.email.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)));
		} else {
			// Show system users
			matches = _system_users.filter(u => (u.email && u.email.toLowerCase().includes(q)) || (u.name && u.name.toLowerCase().includes(q)));
		}

		if (!matches.length) return hideMentionDropdown();

		let rect = null;
		try {
			const sel = window.getSelection();
			if (sel.rangeCount) {
				const r = sel.getRangeAt(0).cloneRange();
				r.collapse(false);
				const clientRects = r.getClientRects();
				rect = clientRects[clientRects.length - 1] || r.getBoundingClientRect();
			}
		} catch (err) {
			console.warn('Caret rect calculation failed', err);
		}
		// Fallback: if the caret rect is at the origin (button-click path before
		// browser paints the new caret) anchor the dropdown to the compose area.
		if (!rect || (rect.top < 5 && rect.left < 5)) {
			const editorEl = document.getElementById('compose-area');
			if (editorEl) rect = editorEl.getBoundingClientRect();
		}

		const dropdown = ensureMentionDropdown();
		positionDropdown(rect);

		dropdown.empty();
		matches.slice(0, 10).forEach((m, idx) => {
			const displayName = frappe.utils.escape_html(m.name || m.email);
			const displayEmail = frappe.utils.escape_html(m.email);
			const avatar = (m.name || m.email || '?')[0].toUpperCase();
			const $item = $(`<div class="mention-item" data-idx="${idx}" data-email="${displayEmail}" style="display:flex;align-items:center;gap:8px;cursor:pointer;border-radius:7px;padding:7px 9px;font-size:13px;transition:background .15s;"><span style="width:28px;height:28px;border-radius:50%;background:var(--primary,#4f46e5);color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;flex-shrink:0;">${avatar}</span><span style="display:flex;flex-direction:column;min-width:0;"><span style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${displayName}</span><span style="font-size:11px;opacity:.6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${displayEmail}</span></span></div>`);
			$item.on('mouseenter', function () { $(this).css('background', 'var(--bg-light-gray,#f1f5f9)'); });
			$item.on('mouseleave', function () { if (!$(this).hasClass('active')) $(this).css('background', ''); });
			$item.on('mousedown touchstart', function (ev) {
				ev.preventDefault();
				insertMentionAtRange(mention.start, mention.end, m);
				hideMentionDropdown();
			});
			dropdown.append($item);
		});
		mentionSelectionIndex = -1;
	});

	$editor.off('keydown.mention').on('keydown.mention', function (e) {
		const dropdown = ensureMentionDropdown();
		const dropdownVisible = !dropdown.hasClass('d-none');

		// --- Backspace: remove whole mention chip if caret is right after one ---
		if (e.key === 'Backspace') {
			const sel = window.getSelection();
			if (sel && sel.rangeCount > 0 && sel.isCollapsed) {
				const range = sel.getRangeAt(0);
				// Check the node immediately before the caret
				let prevNode = null;
				if (range.startOffset > 0) {
					// Caret is in a text node or after a child element
					const container = range.startContainer;
					if (container.nodeType === Node.ELEMENT_NODE) {
						prevNode = container.childNodes[range.startOffset - 1];
					}
				} else {
					// Caret is at the start of a node — look at the previous sibling
					prevNode = range.startContainer.previousSibling;
				}
				// If previous node is a mention chip, delete it atomically
				if (prevNode && prevNode.nodeType === Node.ELEMENT_NODE &&
					prevNode.classList && prevNode.classList.contains('mention')) {
					e.preventDefault();
					// Also remove trailing space text node if present
					const nextSib = prevNode.nextSibling;
					if (nextSib && nextSib.nodeType === Node.TEXT_NODE &&
						nextSib.textContent.startsWith(' ')) {
						if (nextSib.textContent.length === 1) {
							nextSib.parentNode.removeChild(nextSib);
						} else {
							nextSib.textContent = nextSib.textContent.slice(1);
						}
					}
					prevNode.parentNode.removeChild(prevNode);
					$editor.trigger('input');
					return;
				}
				// Also handle: caret is inside a text node that starts with space
				// and the previous sibling element is a mention
				if (range.startContainer.nodeType === Node.TEXT_NODE &&
					range.startOffset === 0) {
					const prev = range.startContainer.previousSibling;
					if (prev && prev.nodeType === Node.ELEMENT_NODE &&
						prev.classList && prev.classList.contains('mention')) {
						e.preventDefault();
						prev.parentNode.removeChild(prev);
						$editor.trigger('input');
						return;
					}
				}
			}
		}

		// --- Dropdown navigation ---
		if (!dropdownVisible) return;
		const items = dropdown.children();
		if (!items.length) return;

		if (e.key === 'ArrowDown') {
			e.preventDefault();
			mentionSelectionIndex = Math.min(mentionSelectionIndex + 1, items.length - 1);
			items.removeClass('active');
			$(items.get(mentionSelectionIndex)).addClass('active').scrollIntoViewIfNeeded?.();
			return;
		}
		if (e.key === 'ArrowUp') {
			e.preventDefault();
			mentionSelectionIndex = Math.max(mentionSelectionIndex - 1, 0);
			items.removeClass('active');
			$(items.get(mentionSelectionIndex)).addClass('active').scrollIntoViewIfNeeded?.();
			return;
		}
		if (e.key === 'Enter') {
			if (mentionSelectionIndex >= 0 && mentionSelectionIndex < items.length) {
				e.preventDefault();
				$(items.get(mentionSelectionIndex)).trigger('mousedown');
			}
		}
		if (e.key === 'Escape') {
			hideMentionDropdown();
		}
	});
}

// Document level outside-click handler
$(document).on('mousedown.mention_global', function (e) {
	if (!$(e.target).closest('#mention-dropdown, #compose-area').length) {
		hideMentionDropdown();
	}
});


/* ─── WORK TIMER & OVERTIME CONTROLS ─── */

/**
 * Resets all work timer UI elements to their default (stopped) state.
 * Clears the timer display, hides the running indicator, and resets
 * button labels.
 */
function reset_work_timer_ui() {
	stop_work_timer_interval();
	stop_shift_monitor_interval();
	stop_approval_poll_interval();
	stop_auto_shift_resume_interval();
	const { $timer, $startBtn, $stopBtn, $overtimeBtn, $overtimeApproveBtn, $overtimeRejectBtn } = get_work_timer_elements();
	if ($timer.length) {
		$timer.addClass("d-none");
		$startBtn.addClass("d-none");
		$stopBtn.addClass("d-none");
		$overtimeBtn.addClass("d-none").removeData("otPending");
		$overtimeApproveBtn.addClass("d-none");
		$overtimeRejectBtn.addClass("d-none");
	}
}

/**
 * Returns references to all work-timer UI DOM elements as a plain object.
 * Returns null if the timer container is not present in the DOM.
 *
 * @returns {Object|null} Map of element references, or null if not found.
 */
function get_work_timer_elements() {
	const $headerRight = $("#page-detail .topbar-right");
	return {
		$headerRight,
		$timer: $headerRight.find(".custom-work-timer"),
		$timerLabel: $headerRight.find("#live-work-label"),
		$timerValue: $headerRight.find("#live-work-timer"),
		$startBtn: $headerRight.find(".custom-start-btn"),
		$stopBtn: $headerRight.find(".custom-stop-btn"),
		$overtimeBtn: $headerRight.find(".overtime-request-btn"),
		$overtimeApproveBtn: $headerRight.find(".overtime-approve-btn"),
		$overtimeRejectBtn: $headerRight.find(".overtime-reject-btn")
	};
}

function get_auto_resume_storage_key(issueName) {
	return `ticket_auto_resume_shift::${frappe.session.user}::${issueName}`;
}

function get_manual_resume_storage_key(issueName) {
	return `ticket_manual_resume_required::${frappe.session.user}::${issueName}`;
}

function get_stopped_until_shift_key(issueName) {
	return `ticket_stopped_until_shift::${frappe.session.user}::${issueName}`;
}

function set_auto_resume_after_shift(issueName, enabled = true) {
	const key = get_auto_resume_storage_key(issueName);
	if (enabled) {
		localStorage.setItem(key, "1");
	} else {
		localStorage.removeItem(key);
	}
}

function has_auto_resume_after_shift(issueName) {
	const key = get_auto_resume_storage_key(issueName);
	return localStorage.getItem(key) === "1";
}

function set_manual_resume_required(issueName, enabled = true) {
	const key = get_manual_resume_storage_key(issueName);
	if (enabled) {
		localStorage.setItem(key, "1");
	} else {
		localStorage.removeItem(key);
	}
}

function has_manual_resume_required(issueName) {
	const key = get_manual_resume_storage_key(issueName);
	return localStorage.getItem(key) === "1";
}

function set_stopped_until_next_shift(issueName, enabled = true) {
	const key = get_stopped_until_shift_key(issueName);
	if (enabled) {
		localStorage.setItem(key, "1");
	} else {
		localStorage.removeItem(key);
	}
}

function has_stopped_until_next_shift(issueName) {
	const key = get_stopped_until_shift_key(issueName);
	return localStorage.getItem(key) === "1";
}

/** Clears the active work timer setInterval, if running. */
function stop_work_timer_interval() {
	if (workTimerInterval) {
		clearInterval(workTimerInterval);
		workTimerInterval = null;
	}
}

function stop_shift_monitor_interval() {
	if (shiftMonitorInterval) {
		clearInterval(shiftMonitorInterval);
		shiftMonitorInterval = null;
	}
}

function stop_approval_poll_interval() {
	if (approvalPollInterval) {
		clearInterval(approvalPollInterval);
		approvalPollInterval = null;
	}
}

function stop_auto_shift_resume_interval() {
	if (autoShiftResumeInterval) {
		clearInterval(autoShiftResumeInterval);
		autoShiftResumeInterval = null;
	}
}

/**
 * Starts a polling interval that checks whether the next working shift
 * has begun and automatically resumes the work timer if the agent had
 * enabled "auto-resume after shift".
 *
 * @param {string} issueName - Issue name for storage key scoping.
 */
function start_auto_shift_resume_interval(issueName) {
	stop_auto_shift_resume_interval();
	autoShiftResumeInterval = setInterval(() => {
		if (!has_auto_resume_after_shift(issueName)) {
			stop_auto_shift_resume_interval();
			return;
		}

		frappe.call({
			method: "renewal_module.custom_issue.get_timer_permission_status",
			args: { issue_name: issueName },
			callback: (r) => {
				const perm = r?.message || {};
				if (perm.status !== "within_shift") return;

				stop_auto_shift_resume_interval();
				set_auto_resume_after_shift(issueName, false);
				set_stopped_until_next_shift(issueName, false);
				frappe.call({
					method: "renewal_module.custom_issue.start_time_log",
					args: { issue: issueName },
					callback: (res) => {
						const status = res?.message?.status;
						if (status === "started" || status === "resumed") {
							frappe.show_alert({ message: __("New shift started. Timer resumed automatically."), indicator: "green" }, 5);
						}
						loadTicketDetail(issueName);
					}
				});
			}
		});
	}, 60000);
}

/**
 * Starts a polling interval that checks whether an overtime request for
 * the current issue has been approved by a manager.
 * Stops polling and updates the UI once an approval decision is received.
 *
 * @param {string} issueName - Issue name.
 */
function poll_overtime_approval(issueName) {
	stop_approval_poll_interval();
	approvalPollInterval = setInterval(() => {
		frappe.call({
			method: "renewal_module.custom_issue.get_overtime_approval_status",
			args: { issue_name: issueName },
			callback: (r) => {
				const status = r?.message?.status;
				if (status === "approved") {
					stop_approval_poll_interval();
					set_manual_resume_required(issueName, true);
					frappe.show_alert({ message: __("Overtime approved. Click Start to continue."), indicator: "green" }, 5);
					loadTicketDetail(issueName);
				} else if (status === "not_requested") {
					stop_approval_poll_interval();
					set_manual_resume_required(issueName, false);
					loadTicketDetail(issueName);
				}
			}
		});
	}, 3000);
}

function format_work_time(seconds) {
	const hrs = String(Math.floor(seconds / 3600)).padStart(2, "0");
	const mins = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0");
	const secs = String(seconds % 60).padStart(2, "0");
	return `${hrs}:${mins}:${secs}`;
}

function formatReadableDuration(totalSeconds) {
	if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return "0s";
	let remaining = Math.floor(totalSeconds);
	const secondsInMinute = 60;
	const secondsInHour = 60 * secondsInMinute;
	const secondsInDay = 24 * secondsInHour;

	const days = Math.floor(remaining / secondsInDay);
	remaining %= secondsInDay;
	const hours = Math.floor(remaining / secondsInHour);
	remaining %= secondsInHour;
	const minutes = Math.floor(remaining / secondsInMinute);
	const seconds = remaining % secondsInMinute;

	const output = [];
	if (days) output.push(`${days}d`);
	if (hours) output.push(`${hours}h`);
	if (minutes) output.push(`${minutes}m`);
	if (seconds || !output.length) output.push(`${seconds}s`);
	return output.join(" ");
}

function set_paused_timer_ui(fromTimeStr, countedSeconds = null) {
	const { $timerLabel, $timerValue } = get_work_timer_elements();
	if (!$timerValue.length) return;

	let formattedTime = "00:00:00";
	if (Number.isFinite(countedSeconds) && countedSeconds >= 0) {
		formattedTime = format_work_time(Math.floor(countedSeconds));
	} else if (fromTimeStr) {
		const cleaned = fromTimeStr.split(".")[0].replace(" ", "T");
		const startTime = new Date(cleaned);
		if (!isNaN(startTime.getTime())) {
			const diffSeconds = Math.floor((new Date() - startTime) / 1000);
			formattedTime = format_work_time(diffSeconds);
		}
	}

	$timerLabel.text("Paused:");
	$timerValue.text(formattedTime);
	$timerValue.css({
		color: "orange",
		fontWeight: "bold"
	});
}

/**
 * Starts the live work timer, updating the display every second.
 * Handles the shift-end detection, overtime warning dialogs, and
 * auto-stop behaviour when the shift ends.
 *
 * @param {string} fromTimeStr - ISO datetime string marking when the timer started.
 * @param {string} issueName   - Issue name used for shift/OT storage keys.
 */
function start_live_work_timer(fromTimeStr, issueName) {
	const { $timerLabel, $timerValue, $startBtn, $stopBtn, $overtimeBtn } = get_work_timer_elements();
	if (!$timerValue.length) return;

	$stopBtn.addClass("d-none");

	let lastKnownIssueData = null;
	let isFirstUpdate = true;
	let lastApprovalState = null;
	let shiftEndHandled = false;

	const updateTimer = () => {
		frappe.call({
			method: "renewal_module.custom_issue.get_elapsed_working_seconds",
			args: {
				user: frappe.session.user,
				from_time_str: fromTimeStr,
				issue_name: issueName
			},
			callback: (r) => {
				const requiresApproval = r?.message?.requires_approval || false;
				const isWithinShift = !!r?.message?.is_within_shift;
				const countedSeconds = Number(r?.message?.seconds || 0);
				const approvalStatus = r?.message?.approval_status;
				const isApprovedServer = approvalStatus === "approved";

				if (!isWithinShift) {
					if (isApprovedServer) {
						shiftEndHandled = false;
						$timerLabel.text("Work:");
						$timerValue.text(format_work_time(countedSeconds));
						$timerValue.css({ color: "#ffffff", fontWeight: "bold" });
						$startBtn.addClass("d-none");
						$stopBtn.removeClass("d-none");
						$overtimeBtn.addClass("d-none").removeData("otPending");
						stop_approval_poll_interval();
						lastApprovalState = false;
						isFirstUpdate = false;
						return;
					}

					set_paused_timer_ui(fromTimeStr, countedSeconds);
					$stopBtn.addClass("d-none");
					$startBtn.addClass("d-none");

					const isPendingServer = approvalStatus === "pending";
					const isPendingLocal =
						$overtimeBtn.data("otPending") === 1
						|| $overtimeBtn.data("otPending") === true
						|| $overtimeBtn.data("otPending") === "1";
					const isWaitingApproval = isPendingServer || isPendingLocal;

					if (isWaitingApproval) {
						$overtimeBtn.text("OT Pending").removeClass("d-none").prop("disabled", true);
						$startBtn.addClass("d-none");
						if (!approvalPollInterval) {
							poll_overtime_approval(issueName);
						}
					} else {
						if (!isApprovedServer || requiresApproval) {
							$overtimeBtn.text("OT Request").removeClass("d-none").prop("disabled", false).removeData("otPending");
							$startBtn.addClass("d-none");
						} else {
							$overtimeBtn.addClass("d-none").removeData("otPending");
							$startBtn.text("Start").removeClass("d-none");
						}
						stop_approval_poll_interval();
					}

					const { $timer } = get_work_timer_elements();
					$timer.removeClass("d-none");
					if (!shiftEndHandled) {
						frappe.show_alert({
							message: __("Shift time completed. Timer paused."),
							indicator: "orange"
						}, 5);
						shiftEndHandled = true;
					}
					stop_work_timer_interval();
					stop_shift_monitor_interval();
					lastApprovalState = true;
					isFirstUpdate = false;
					return;
				}

				const seconds = r?.message?.seconds;
				if (typeof seconds === "number" && !isNaN(seconds)) {
					shiftEndHandled = false;
					$timerLabel.text("Work:");
					$timerValue.text(format_work_time(seconds));
					$timerValue.css({ color: "#ffffff", fontWeight: "bold" });
					$overtimeBtn.addClass("d-none").removeData("otPending");
					$stopBtn.addClass("d-none");
					$startBtn.addClass("d-none");
					lastApprovalState = false;
					isFirstUpdate = false;
					return;
				}

				stop_work_timer_interval();
				set_paused_timer_ui(fromTimeStr);
				$stopBtn.addClass("d-none");
				lastApprovalState = false;
				isFirstUpdate = false;
			},
			error: (err) => {
				console.error("Timer update error:", err);
				isFirstUpdate = false;
			}
		});
	};

	const monitorIssueChanges = () => {
		frappe.call({
			method: "frappe.client.get",
			args: {
				doctype: "Issue",
				name: issueName,
				fields: ["name", "status", "working_agent", "default_shift"]
			},
			callback: (r) => {
				if (!r.message) return;

				const currentIssue = r.message;
				const currentUser = frappe.session.user;

				if (currentIssue.status === "Closed" || currentIssue.status === "Resolved" || currentIssue.status === "Client Input Pending" || currentIssue.status === "OEM Escalated") {
					stop_work_timer_interval();
					set_paused_timer_ui(fromTimeStr);
					$stopBtn.addClass("d-none");
					$overtimeBtn.removeClass("d-none");
					frappe.show_alert({
						message: __("Issue status changed to {0}. Timer paused.", [currentIssue.status]),
						indicator: "red"
					}, 5);
					return;
				}

				if (currentIssue.working_agent && currentIssue.working_agent !== currentUser) {
					stop_work_timer_interval();
					set_paused_timer_ui(fromTimeStr);
					$stopBtn.addClass("d-none");
					frappe.show_alert({
						message: __("Working agent changed. Timer paused."),
						indicator: "orange"
					}, 5);
					return;
				}

				lastKnownIssueData = currentIssue;
			}
		});
	};

	updateTimer();
	workTimerInterval = setInterval(updateTimer, 1000);
	shiftMonitorInterval = setInterval(monitorIssueChanges, 5000);
}

/**
 * Wires up all work timer control button events (Start, Pause, Resume, Stop)
 * for the given issue. Also initialises the timer state from localStorage
 * if the timer was previously running.
 *
 * @param {Object} issue - The Issue document.
 */
function bind_work_timer_controls(issue) {
	const { $timer, $startBtn, $stopBtn, $overtimeBtn } = get_work_timer_elements();
	if (!$timer.length || !$startBtn.length) return;

	stop_work_timer_interval();
	stop_shift_monitor_interval();
	stop_auto_shift_resume_interval();
	$timer.addClass("d-none");
	$startBtn.addClass("d-none");
	$stopBtn.addClass("d-none");
	$overtimeBtn.addClass("d-none").removeData("otPending").prop("disabled", false).text("OT Request");

	const currentUser = frappe.session.user;

	if (!issue?.working_agent || issue.working_agent !== currentUser || issue?.status === "Closed" || issue?.status === "Resolved" || issue?.status === "Client Input Pending" || issue?.status === "OEM Escalated") {
		return;
	}

	const timeLogs = issue.time_logs || [];
	const openLog = timeLogs.find((log) => {
		return log.user === currentUser && !log.to_time;
	});

	if (openLog?.from_time) {
		if (has_stopped_until_next_shift(issue.name)) {
			if (!has_auto_resume_after_shift(issue.name)) {
				set_stopped_until_next_shift(issue.name, false);
			} else {
				$timer.addClass("d-none");
				$startBtn.addClass("d-none");
				$stopBtn.addClass("d-none");
				$overtimeBtn.addClass("d-none").removeData("otPending");
				if (has_auto_resume_after_shift(issue.name)) {
					start_auto_shift_resume_interval(issue.name);
				}
				return;
			}
		}

		if (has_manual_resume_required(issue.name)) {
			$timer.removeClass("d-none");
			$stopBtn.addClass("d-none");
			$overtimeBtn.addClass("d-none").removeData("otPending");
			$startBtn.text("Start").removeClass("d-none");
			set_paused_timer_ui(openLog.from_time);
			return;
		}

		$timer.removeClass("d-none");
		$stopBtn.addClass("d-none");
		start_live_work_timer(openLog.from_time, issue.name);
	} else {
		set_manual_resume_required(issue.name, false);
		set_stopped_until_next_shift(issue.name, false);
		frappe.call({
			method: "renewal_module.custom_issue.get_timer_permission_status",
			args: { issue_name: issue.name },
			callback: (r) => {
				const perm = r?.message || {};
				if (perm.status === "within_shift" && has_auto_resume_after_shift(issue.name)) {
					set_auto_resume_after_shift(issue.name, false);
					frappe.call({
						method: "renewal_module.custom_issue.start_time_log",
						args: { issue: issue.name },
						callback: (res) => {
							const status = res?.message?.status;
							const fromTime = res?.message?.from_time;
							if ((status === "started" || status === "resumed") && fromTime) {
								$startBtn.addClass("d-none");
								$timer.removeClass("d-none");
								$stopBtn.addClass("d-none");
								$overtimeBtn.addClass("d-none").removeData("otPending");
								start_live_work_timer(fromTime, issue.name);
								return;
							}
							loadTicketDetail(issue.name);
						}
					});
					return;
				}

				if (perm.status === "pending") {
					$startBtn.addClass("d-none");
					$overtimeBtn
						.text("OT Pending")
						.removeClass("d-none")
						.prop("disabled", true)
						.data("otPending", 1);
					poll_overtime_approval(issue.name);
				} else if (perm.status === "not_requested" && perm.requires_approval) {
					$startBtn.addClass("d-none");
					$overtimeBtn
						.text("OT Request")
						.removeClass("d-none")
						.prop("disabled", false)
						.removeData("otPending");
				} else {
					$startBtn.text("Start");
					$startBtn.removeClass("d-none");
					$stopBtn.addClass("d-none");
					if (has_auto_resume_after_shift(issue.name)) {
						start_auto_shift_resume_interval(issue.name);
					}
				}
			}
		});
	}

	$startBtn.off("click.worktimer").on("click.worktimer", () => {
		$startBtn.prop("disabled", true);
		frappe.call({
			method: "renewal_module.custom_issue.start_time_log",
			args: { issue: issue.name },
			callback: (r) => {
				$startBtn.prop("disabled", false);
				const status = r?.message?.status;
				const message = r?.message?.message;
				const fromTime = r?.message?.from_time;

				if (status === "approval_requested") {
					$startBtn.addClass("d-none");
					$overtimeBtn
						.text("OT Pending")
						.removeClass("d-none")
						.prop("disabled", true)
						.data("otPending", 1);
					frappe.msgprint(message || __("Approval request sent to manager."));
					poll_overtime_approval(issue.name);
					return;
				}

				if (status === "approval_required") {
					$startBtn.addClass("d-none");
					$overtimeBtn
						.text("OT Request")
						.removeClass("d-none")
						.prop("disabled", false)
						.removeData("otPending");
					frappe.msgprint(message || __("Overtime approval is required to start the timer."));
					return;
				}

				if (status === "blocked") {
					frappe.msgprint(message || __("Unable to start timer."));
					return;
				}

				if ((status === "started" || status === "resumed") && fromTime) {
					const syncedLogs = issue.time_logs || [];
					const hasOpenLog = syncedLogs.some((log) => log.user === currentUser && !log.to_time);
					if (!hasOpenLog) {
						syncedLogs.unshift({
							user: currentUser,
							from_time: fromTime,
							to_time: null,
							doctype: "Issue Time Log"
						});
						issue.time_logs = syncedLogs;
					}

					$startBtn.addClass("d-none");
					$timer.removeClass("d-none");
					$stopBtn.addClass("d-none");
					$overtimeBtn.addClass("d-none").removeData("otPending");
					set_manual_resume_required(issue.name, false);
					set_stopped_until_next_shift(issue.name, false);
					set_auto_resume_after_shift(issue.name, false);
					start_live_work_timer(fromTime, issue.name);
					return;
				}

				loadTicketDetail(issue.name);
			},
			error: (err) => {
				$startBtn.prop("disabled", false);
				frappe.msgprint(err?.message || "Failed to start work timer.");
			}
		});
	});

	$stopBtn.off("click.worktimerstop").on("click.worktimerstop", () => {
		$stopBtn.prop("disabled", true);

		stop_work_timer_interval();
		stop_shift_monitor_interval();
		stop_approval_poll_interval();
		$timer.addClass("d-none");
		$stopBtn.addClass("d-none");
		$startBtn.addClass("d-none");
		$overtimeBtn.addClass("d-none").removeData("otPending");

		set_manual_resume_required(issue.name, false);
		set_stopped_until_next_shift(issue.name, true);
		set_auto_resume_after_shift(issue.name, true);
		start_auto_shift_resume_interval(issue.name);
		$stopBtn.prop("disabled", false);
		frappe.show_alert({ message: __("Timer paused. It will auto-resume at next shift start."), indicator: "orange" }, 6);
	});

	$overtimeBtn.off("click.overtimerequest").on("click.overtimerequest", () => {
		$overtimeBtn.prop("disabled", true);

		frappe.call({
			method: "renewal_module.custom_issue.request_overtime_approval",
			args: { issue_name: issue.name },
			callback: (r) => {
				$overtimeBtn.prop("disabled", false);
				const response = r?.message || {};
				const status = response.status;
				const email_status = response.email_status;
				const email_message = response.email_message;

				if (status === "approval_requested") {
					if (email_status === "sent" || email_status === "queued") {
						frappe.msgprint(__("Overtime approval request sent to manager."));
						$overtimeBtn.text("OT Pending").prop("disabled", true).data("otPending", 1);
						poll_overtime_approval(issue.name);
					} else {
						frappe.msgprint(__("Request created but failed to send email:") + " " + (email_message || __("Unknown email error.")));
						$overtimeBtn.text("Request Failed - Retry").prop("disabled", false).removeData("otPending");
					}
				} else if (status === "approved") {
					frappe.msgprint(__("Overtime already approved."));
					$overtimeBtn.text("Approved").prop("disabled", true).removeData("otPending");
				} else if (status === "blocked" || status === "failed") {
					$overtimeBtn.removeData("otPending");
					frappe.msgprint(response.message || __("Failed to send overtime request."));
				} else {
					$overtimeBtn.removeData("otPending");
					frappe.msgprint(response.message || __("Failed to send overtime request."));
				}
			},
			error: (err) => {
				$overtimeBtn.prop("disabled", false).removeData("otPending");
				frappe.msgprint(err?.message || "Error requesting overtime approval.");
			}
		});
	});
}

/**
 * Wires up the Overtime Approval section controls (Request OT, Cancel OT).
 * Sends an approval request to the manager and starts polling for the decision.
 *
 * @param {Object} issue - The Issue document.
 */
function bind_overtime_approval_controls(issue) {
	const { $overtimeApproveBtn, $overtimeRejectBtn } = get_work_timer_elements();
	if (!$overtimeApproveBtn.length || !$overtimeRejectBtn.length || !issue?.name) return;

	$overtimeApproveBtn.addClass("d-none").prop("disabled", false).removeData("ot-token");
	$overtimeRejectBtn.addClass("d-none").prop("disabled", false).removeData("ot-token");

	frappe.call({
		method: "renewal_module.custom_issue.get_my_pending_overtime_request",
		args: { issue_name: issue.name },
		callback: (r) => {
			const data = r?.message || {};
			if (data.status !== "pending" || !data.token) return;

			$overtimeApproveBtn
				.removeClass("d-none")
				.data("ot-token", data.token)
				.attr("title", __("Approve overtime request"));

			$overtimeRejectBtn
				.removeClass("d-none")
				.data("ot-token", data.token)
				.attr("title", __("Reject overtime request"));

			const processAction = (action) => {
				const token = data.token;
				$overtimeApproveBtn.prop("disabled", true);
				$overtimeRejectBtn.prop("disabled", true);

				frappe.call({
					method: "renewal_module.custom_issue.process_overtime_approval_action",
					args: { token, action },
					callback: (res) => {
						const out = res?.message || {};
						if (out.status === "approved") {
							frappe.msgprint(out.message || __("Overtime request approved."));
						} else if (out.status === "rejected") {
							frappe.msgprint(out.message || __("Overtime request rejected."));
						} else {
							frappe.msgprint(out.message || __("Unable to process overtime action."));
						}

						$overtimeApproveBtn.addClass("d-none").prop("disabled", false).removeData("ot-token");
						$overtimeRejectBtn.addClass("d-none").prop("disabled", false).removeData("ot-token");
						loadTicketDetail(issue.name);
					},
					error: (err) => {
						$overtimeApproveBtn.prop("disabled", false);
						$overtimeRejectBtn.prop("disabled", false);
						frappe.msgprint(err?.message || __("Error processing overtime action."));
					}
				});
			};

			$overtimeApproveBtn
				.off("click.overtimeapprove")
				.on("click.overtimeapprove", () => processAction("approve"));

			$overtimeRejectBtn
				.off("click.overtimereject")
				.on("click.overtimereject", () => processAction("reject"));
		}
	});
}

// ==========================================
// PREMIUM NEW TICKET FORM & WORKFLOW INTERACTION
// ==========================================

/* ─── NEW TICKET WIZARD ─── */

/**
 * Ensures the Working Agent dropdown exists in Step 2 of the New Ticket wizard
 * and is populated with eligible support agents (Tech Support role only).
 */
function ensureWizardWorkingAgentField() {
	const channelFg = document.querySelector("#page-new #f-channel")?.closest(".fg");
	if (channelFg && !document.getElementById("fg-wizard-working-agent")) {
		const agentFg = document.createElement("div");
		agentFg.className = "fg";
		agentFg.id = "fg-wizard-working-agent";
		agentFg.innerHTML = `
			<label class="flabel">Working Agent</label>
			<div class="sw">
				<select class="si2" id="f-wizard-working-agent">
					<option value="">— Select Working Agent (Unassigned) —</option>
				</select>
			</div>
		`;
		channelFg.parentNode.insertBefore(agentFg, channelFg.nextSibling);
	}

	const sel = document.getElementById("f-wizard-working-agent");
	if (sel && sel.options.length <= 1) {
		frappe.call({
			method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_users_with_role_query",
			args: {
				doctype: "User",
				txt: "",
				searchfield: "name",
				start: 0,
				page_len: 200,
				filters: {}
			},
			callback: function (r) {
				const currentVal = sel ? sel.value : "";
				const agents = r.message || [];
				if (!sel) return;
				sel.innerHTML = '<option value="">— Select Working Agent (Unassigned) —</option>';
				agents.forEach((a) => {
					const opt = document.createElement("option");
					opt.value = a[0];
					opt.textContent = a[1] ? `${a[1]} (${a[0]})` : a[0];
					sel.appendChild(opt);
				});
				if (currentVal) sel.value = currentVal;
			}
		});
	}
}

/**
 * Switches the SPA to the New Ticket multi-step wizard view.
 * Resets the form state back to step 1 before showing the panel.
 */
function showNewView() {
	goTo("page-new");
	setPageTitle("New Ticket");
	initNewTicketDescriptionEditor();
	initNewTicketOemDescriptionEditor();
	window.resetWiz();
	bindPremiumFormEvents();
	ensureWizardWorkingAgentField();

	const urlParams = new URLSearchParams(window.location.search);
	const customerParam = urlParams.get('customer') || urlParams.get('customer_name') || urlParams.get('party_name') || urlParams.get('name1');
	if (customerParam) {
		frappe.call({
			method: "frappe.client.get_value",
			args: {
				doctype: "Customer",
				filters: { name: customerParam },
				fieldname: ["name", "customer_name", "customer_type", "territory", "email_id", "account_manager"]
			},
			callback: function (r) {
				if (r && r.message) {
					const customer = r.message;
					window.customerSearchResults = window.customerSearchResults || [];
					if (!window.customerSearchResults.find(c => c.name === customer.name)) {
						window.customerSearchResults.push(customer);
					}
					window.pickC(customer.name);
				}
			}
		});
	}
}

// Global Wizard State variables
let cs = 1; // Current step
let selectedCustomer = null;
let selectedDept = "";
let selectedPriority = "Medium";
let oemOpen = false;
let selectedVendorName = "Dell";
let selectedVendorPartner = "";
let escalateSelectedVendorPartner = "";
let escalateSelectedVendor = "";
let currentEscalationName = "";
let escalateContacts = [];
let currentTechVisitName = "";
let selectedOEMTypeStr = "🔧 Hardware Replacement";
let newUploadedFiles = [];
let activeRenewalsData = [];
let activeSub = null;
let newTicketDescField = null;
let newTicketOemDescField = null;
let escalateDescField = null;

/**
 * Returns the current HTML content of the new-ticket description rich-text
 * editor field.
 *
 * @returns {string} HTML string from the editor.
 */
function getNewTicketDescriptionHtml() {
	if (newTicketDescField && typeof newTicketDescField.get_value === "function") {
		return (newTicketDescField.get_value() || "").trim();
	}
	const el = document.getElementById("f-desc");
	return el ? (el.value || "").trim() : "";
}

function getNewTicketDescriptionText() {
	const html = getNewTicketDescriptionHtml();
	if (!html) return "";
	const probe = document.createElement("div");
	probe.innerHTML = html;
	return (probe.textContent || probe.innerText || "").trim();
}

function getNewTicketDescriptionReviewHtml() {
	const html = getNewTicketDescriptionHtml();
	if (!html) return "";

	const source = document.createElement("div");
	source.innerHTML = html;

	const editorRoot = source.querySelector(".ql-editor") || source;
	const safeRoot = editorRoot.cloneNode(true);

	safeRoot.querySelectorAll("script, style, iframe, object, embed, link, meta").forEach((el) => el.remove());

	safeRoot.querySelectorAll("*").forEach((el) => {
		[...el.attributes].forEach((attr) => {
			const name = attr.name.toLowerCase();
			const value = String(attr.value || "").trim();
			if (name.startsWith("on")) {
				el.removeAttribute(attr.name);
				return;
			}
			if ((name === "href" || name === "src") && /^\s*javascript:/i.test(value)) {
				el.removeAttribute(attr.name);
			}
		});
	});

	return (safeRoot.innerHTML || "").trim();
}

function getNewTicketOemDescriptionHtml() {
	if (newTicketOemDescField && typeof newTicketOemDescField.get_value === "function") {
		return (newTicketOemDescField.get_value() || "").trim();
	}
	const el = document.getElementById("f-oem-desc");
	return el ? (el.value || "").trim() : "";
}

function getNewTicketOemDescriptionReviewHtml() {
	const html = getNewTicketOemDescriptionHtml();
	if (!html) return "";

	const source = document.createElement("div");
	source.innerHTML = html;

	const editorRoot = source.querySelector(".ql-editor") || source;
	const safeRoot = editorRoot.cloneNode(true);

	safeRoot.querySelectorAll("script, style, iframe, object, embed, link, meta").forEach((el) => el.remove());

	safeRoot.querySelectorAll("*").forEach((el) => {
		[...el.attributes].forEach((attr) => {
			const name = attr.name.toLowerCase();
			const value = String(attr.value || "").trim();
			if (name.startsWith("on")) {
				el.removeAttribute(attr.name);
				return;
			}
			if ((name === "href" || name === "src") && /^\s*javascript:/i.test(value)) {
				el.removeAttribute(attr.name);
			}
		});
	});

	return (safeRoot.innerHTML || "").trim();
}

/**
 * Initialises the rich-text description editor in the New Ticket wizard
 * step. Uses a Frappe TextEditor field and applies the current theme.
 */
function initNewTicketDescriptionEditor() {
	const container = document.getElementById("f-desc-editor");
	const hiddenField = document.getElementById("f-desc");
	if (!container || !hiddenField || typeof frappe?.ui?.form?.make_control !== "function") return;

	container.innerHTML = "";
	newTicketDescField = frappe.ui.form.make_control({
		parent: $(container),
		df: {
			fieldtype: "Text Editor",
			fieldname: "new_ticket_description",
			label: ""
		},
		render_input: true
	});

	newTicketDescField.set_value("");
	hiddenField.value = "";

	const syncDescriptionValue = () => {
		hiddenField.value = getNewTicketDescriptionHtml();
	};

	if (newTicketDescField.quill) {
		newTicketDescField.quill.on("text-change", function (delta, oldDelta, source) {
			syncDescriptionValue();
			if (source === "user" && getNewTicketDescriptionText()) {
				clErr("f-desc-editor", "e-desc");
			}
		});
	}

	setTimeout(() => {
		const $editor = $(container).find(".ql-editor");
		if ($editor.length) {
			$editor.css("min-height", "120px");
			$editor.off("input.newticketdesc").on("input.newticketdesc", () => {
				syncDescriptionValue();
				if (getNewTicketDescriptionText()) {
					clErr("f-desc-editor", "e-desc");
				}
			});
		}
		syncDescriptionValue();
	}, 200);
}

function initNewTicketOemDescriptionEditor() {
	const container = document.getElementById("f-oem-desc-editor");
	const hiddenField = document.getElementById("f-oem-desc");
	if (!container || !hiddenField || typeof frappe?.ui?.form?.make_control !== "function") return;

	container.innerHTML = "";
	newTicketOemDescField = frappe.ui.form.make_control({
		parent: $(container),
		df: {
			fieldtype: "Text Editor",
			fieldname: "new_ticket_oem_description",
			label: ""
		},
		render_input: true
	});

	newTicketOemDescField.set_value("");
	hiddenField.value = "";

	const syncOemDescriptionValue = () => {
		hiddenField.value = (newTicketOemDescField && typeof newTicketOemDescField.get_value === "function")
			? (newTicketOemDescField.get_value() || "").trim()
			: "";
	};

	if (newTicketOemDescField.quill) {
		newTicketOemDescField.quill.on("text-change", function () {
			syncOemDescriptionValue();
		});
	}

	setTimeout(() => {
		const $editor = $(container).find(".ql-editor");
		if ($editor.length) {
			$editor.css("min-height", "120px");
			$editor.off("input.newticketoemdesc").on("input.newticketoemdesc", () => {
				syncOemDescriptionValue();
			});
		}
		syncOemDescriptionValue();
	}, 200);
}

// Helper functions for validation & summary updates
window.gv = function (id) {
	const el = document.querySelector('#page-new #' + id) || document.getElementById(id);
	return el ? el.value.trim() : '';
};

window.shErr = function (fid, eid) {
	if (fid) {
		const $el = $("#" + fid);
		if ($el.length) {
			$el.addClass('err');
			setTimeout(() => $el.removeClass('err'), 800);
		}
	}
	if (eid) {
		$("#" + eid).addClass('show');
	}
};

window.clErr = function (fid, eid) {
	if (fid) {
		$("#" + fid).removeClass('err');
	}
	if (eid) {
		$("#" + eid).removeClass('show');
	}
};

window.upd = function (id, v) {
	const el = document.getElementById(id);
	if (el) el.textContent = v;
};

// Wizard Step Navigation
window.setStep = function (s) {
	// Toggle active class on panels
	document.querySelectorAll('.step-panel').forEach(p => p.classList.remove('active'));
	const activePanel = document.getElementById('p' + s);
	if (activePanel) activePanel.classList.add('active');

	// Update stepper header states (.si elements)
	document.querySelectorAll('.si').forEach(item => {
		const n = parseInt(item.dataset.step);
		item.classList.remove('active', 'done');
		if (n < s) {
			item.classList.add('done');
		} else if (n === s) {
			item.classList.add('active');
		}
	});

	// Fill progress bar width
	const pct = Math.round((s / 5) * 100);
	const spFill = document.getElementById('sp-fill');
	if (spFill) spFill.style.width = pct + '%';

	cs = s;

	// Scroll ALL scrollable containers to top so step header is always visible
	const formArea = document.querySelector('.form-area');
	if (formArea) formArea.scrollTop = 0;

	// Also scroll Frappe's page content wrapper
	const pageContent = document.querySelector('.page-content') || document.querySelector('.agent-content') || document.querySelector('#page-new');
	if (pageContent) pageContent.scrollTop = 0;

	// Also scroll the wiz-layout itself in case it overflows
	const wizLayout = document.querySelector('.wiz-layout');
	if (wizLayout) wizLayout.scrollTop = 0;

	// Scroll window to top as fallback
	window.scrollTo({ top: 0, behavior: 'smooth' });

	// Scroll the step header into view so it is always visible
	const stepHeader = document.querySelector('.step-header');
	if (stepHeader) stepHeader.scrollIntoView({ behavior: 'smooth', block: 'start' });

	const sumPanel = document.querySelector('.sum-panel');
	if (wizLayout && sumPanel) {
		if (s === 5) {
			sumPanel.style.display = 'none';
			wizLayout.style.gridTemplateColumns = '1fr';
		} else {
			sumPanel.style.display = '';
			wizLayout.style.gridTemplateColumns = '';
		}
	}

	if (s === 5) {
		window.buildReview();
	}
};

window.goNext = function (s) {
	if (window.validate(s)) {
		window.setStep(s + 1);
	}
};


window.goBack = function (s) {
	window.setStep(s - 1);
};

// Wizard Step Validation
window.validate = function (s) {
	let ok = true;
	const ticketType = ($('#f-ticket-type').val() || '').trim();

	if (s === 1) {
		// Step 1: Ticket Type Selection - Require manual selection
		if (!ticketType) {
			frappe.msgprint(__('Please select a Ticket Type (External or Internal) to proceed.'));
			return false;
		}
		clErr(null, 'e-cust');
		clErr(null, 'e-cust-contact');
		upd('s-sub', ticketType + ' Ticket');
		return true;
	}

	if (s === 2) {
		// Step 2: Basic & Customer Information
		if (ticketType === 'Internal') {
			const intSubject = (document.getElementById('f-int-subject')?.value || document.getElementById('f-subject')?.value || '').trim();
			if (!intSubject) {
				shErr('f-int-subject', 'e-int-subject');
				shErr('f-subject', 'e-subject');
				ok = false;
			} else {
				clErr('f-int-subject', 'e-int-subject');
				clErr('f-subject', 'e-subject');
				const fSub = document.getElementById('f-subject');
				if (fSub) fSub.value = intSubject;
			}

			const reqName = (document.getElementById('f-int-requester-name')?.value || '').trim();
			if (!reqName) {
				shErr('f-int-requester-name', 'e-int-req-name');
				ok = false;
			} else {
				clErr('f-int-requester-name', 'e-int-req-name');
			}

			clErr(null, 'e-cust');
			clErr(null, 'e-cust-contact');
		} else {
			if (!gv('f-subject')) { shErr('f-subject', 'e-subject'); ok = false; } else clErr('f-subject', 'e-subject');
			if (!gv('f-channel')) { shErr('f-channel', 'e-channel'); ok = false; } else clErr('f-channel', 'e-channel');
			if (!selectedCustomer) { shErr(null, 'e-cust'); ok = false; } else clErr(null, 'e-cust');
			if (!selectedContacts || !selectedContacts.length) { shErr(null, 'e-cust-contact'); ok = false; } else clErr(null, 'e-cust-contact');
		}

		if (ok) {
			const sub = ticketType === 'Internal' ? (document.getElementById('f-int-subject')?.value || document.getElementById('f-subject')?.value || '').trim() : gv('f-subject');
			upd('s-subj', sub.length > 38 ? sub.slice(0, 38) + '...' : sub);
			upd('s-ch', ticketType === 'Internal' ? 'Internal Operation' : (gv('f-channel') || '—'));
			const fDate = document.getElementById('f-date');
			if (fDate) upd('s-dt', fDate.value || '—');
			upd('s-cust', ticketType === 'External' ? (selectedCustomer ? selectedCustomer.customer_name : '—') : 'Internal Ticket');
		}
	}

	if (s === 3) {
		// Step 3: Classification & Details
		if (ticketType === 'Internal') {
			const intDept = (document.getElementById('f-int-department')?.value || '').trim();
			if (intDept) selectedDept = intDept;
			clErr(null, 'e-dept');
			clErr(null, 'e-cat');
			clErr('f-desc-editor', 'e-desc');
			clErr(null, 'e-sub');
		} else {
			if (!selectedDept) { shErr(null, 'e-dept'); ok = false; } else clErr(null, 'e-dept');
			const catVal = document.getElementById('f-cat').value;
			const isQueryTypeRequired = selectedDept === 'Technical';
			if (isQueryTypeRequired && !catVal) { shErr(null, 'e-cat'); ok = false; } else clErr(null, 'e-cat');
			if (!getNewTicketDescriptionText()) { shErr('f-desc-editor', 'e-desc'); ok = false; } else clErr('f-desc-editor', 'e-desc');

			if (selectedDept === 'Technical' && !activeSub) {
				shErr(null, 'e-sub');
				ok = false;
			} else {
				clErr(null, 'e-sub');
			}
		}

		if (ok) {
			upd('s-dept', selectedDept || 'IT');
			const slaM = { 'Low': '24h', 'Medium': '8h', 'High': '4h', 'Critical': '2h' };
			upd('s-prio', selectedPriority + ' · SLA ' + (slaM[selectedPriority] || '8h'));
			upd('s-sub', activeSub ? (activeSub.product_name.length > 28 ? activeSub.product_name.slice(0, 28) + '...' : activeSub.product_name) : (ticketType === 'Internal' ? 'Internal Operation' : '—'));
		}
	}

	if (s === 4) {
		// Step 4: OEM Escalation & Attachments
		const oemBlk = document.getElementById('s-oem-blk');
		if (oemBlk) oemBlk.style.display = oemOpen ? 'block' : 'none';
	}

	// Scroll to error if any
	if (!ok) {
		setTimeout(() => {
			const firstErr = $(".ferr.show:visible").first();
			if (firstErr.length) {
				firstErr[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
			}
		}, 100);
	}
	return ok;
};

// Customer Search & Selection (Real-time DB query with debounce)
let _searchC_timer = null;
window.searchC = function (q) {
	const dd = document.getElementById('cs-dd');
	if (!dd) return;

	if (!q || !q.trim()) {
		if (_searchC_timer) clearTimeout(_searchC_timer);
		dd.classList.remove('open');
		return;
	}

	if (_searchC_timer) clearTimeout(_searchC_timer);
	_searchC_timer = setTimeout(() => {
		const query = String(q).trim();

		frappe.call({
			method: "frappe.client.get_list",
			args: {
				doctype: "Customer",
				fields: ["name", "customer_name", "customer_type", "primary_address", "territory", "email_id", "account_manager"],
				or_filters: [
					["name", "like", `%${query}%`],
					["customer_name", "like", `%${query}%`],
					["email_id", "like", `%${query}%`],
					["account_manager", "like", `%${query}%`]
				],
				limit_page_length: 8
			},
		callback: function (r) {
			const items = r.message || [];
			dd.innerHTML = '';
			if (!items.length) {
				dd.innerHTML = '<div style="padding:12px 14px;font-size:13px;color:var(--muted);text-align:left;">No customers found</div>';
				dd.classList.add('open');
				return;
			}

			// Cache local results for picking
			window.customerSearchResults = items;

			let html = '';
			items.forEach(c => {
				const color = getAvatarGradient(c.customer_name);
				const initials = (c.customer_name || '?').charAt(0).toUpperCase();
				html += `
					<div class="cs-di" onclick="pickC('${c.name}')">
						<div class="cs-dav" style="background:${color}; color:#ffffff;">${initials}</div>
						<div style="flex:1; min-width:0; text-align: left;">
							<div class="cs-dn" style="font-weight:600; font-size:13.5px; color:var(--text);">${c.customer_name}</div>
							<div class="cs-dm" style="font-size:12px; color:var(--muted-2);">${c.account_manager || 'No Manager'} · ${c.territory || 'No Territory'}</div>
						</div>
						<span class="cs-dt" style="background:var(--accent-soft); color:var(--accent); font-size:11px; padding:2px 8px; border-radius:4px; font-weight:600;">${c.customer_type || 'Customer'}</span>
					</div>
				`;
			});
			dd.innerHTML = html;
			dd.classList.add('open');
		}
	});
	}, 250);
};

window.pickC = function (name) {
	const customer = (window.customerSearchResults || []).find(c => c.name === name);
	if (!customer) return;

	selectedCustomer = customer;
	activeSub = null;
	selectedContacts = [];
	activeRenewalsData = [];

	upd('s-cust', customer.customer_name || '—');
	upd('s-sub', '—');

	const csWrap = document.querySelector('.cs-wrap');
	if (csWrap) csWrap.style.display = 'none';
	document.getElementById('cs-dd').classList.remove('open');

	const card = document.getElementById('cust-card');
	if (card) card.classList.add('show');

	const color = getAvatarGradient(customer.customer_name);
	const initials = (customer.customer_name || '?').charAt(0).toUpperCase();

	const ccAv = document.getElementById('cc-av2');
	if (ccAv) {
		ccAv.textContent = initials;
		ccAv.style.background = color;
	}

	upd('cc-n', customer.customer_name);
	upd('cc-m', `${customer.account_manager || 'No Manager'} · ${customer.email_id || customer.territory || ''}`);

	const ccLnk = document.getElementById('cc-lnk');
	if (ccLnk) {
		ccLnk.textContent = `↗ View Profile`;
		ccLnk.onclick = function () {
			window.open(`/app/customers/${customer.name}`, '_blank');
			return false;
		};
	}

	document.getElementById('contact-grp').style.display = 'block';

	// Update active subscription picker visibility
	window.updateQueryTypeRequirement();

	// Show empty state for contacts on initial load
	window.renderSelectedContacts();

	clErr(null, 'e-cust');

	// Load customer-related subscriptions and contacts
	window.loadCustomerRenewals(customer.name);
	window.loadCustomerContacts(customer.name);
};

window.clearC = function () {
	selectedCustomer = null;
	activeSub = null;
	selectedContacts = [];
	activeRenewalsData = [];

	const csWrap = document.querySelector('.cs-wrap');
	if (csWrap) csWrap.style.display = 'block';
	const fSearch = document.getElementById('f-csearch');
	if (fSearch) {
		fSearch.style.display = 'block';
		fSearch.value = '';
	}
	document.getElementById('cust-card').classList.remove('show');

	document.getElementById('contact-grp').style.display = 'none';

	// Reset Query Type options to defaults
	window.resetQueryTypesToDefault();

	// Update active subscription picker visibility
	window.updateQueryTypeRequirement();

	document.getElementById('wizard-contacts-list').innerHTML = '';
	window.renderSelectedSubscription();

	upd('s-cust', '—');
	upd('s-sub', '—');

	clErr(null, 'e-cust');
	clErr(null, 'e-sub');
	clErr(null, 'e-cust-contact');

	// Explicitly hide error elements
	const errSub = document.getElementById('e-sub');
	if (errSub) {
		errSub.style.display = 'none';
		errSub.classList.remove('show');
	}

	activeSub = null;
};

// Alias standard functions to keep existing dashboard routes clean
window.clearCustomer = window.clearC;
window.selectCustomer = window.pickC;

// Helper to smart-classify renewal product categories
function getProductType(name) {
	const n = String(name || "").toLowerCase();
	if (n.includes("switch") || n.includes("cisco") || n.includes("forti") || n.includes("network") || n.includes("router")) return "Networking";
	if (n.includes("dell") || n.includes("latitude") || n.includes("server") || n.includes("poweredge") || n.includes("hardware") || n.includes("laptop") || n.includes("device") || n.includes("proliant") || n.includes("hp")) return "Hardware";
	if (n.includes("microsoft") || n.includes("office") || n.includes("m365") || n.includes("zoom") || n.includes("adobe") || n.includes("saas") || n.includes("cloud")) return "SaaS";
	return "Software";
}

// Helper to compute remaining active validity days
function getDaysLeft(endDateStr) {
	if (!endDateStr) return 9999;
	const today = new Date();
	today.setHours(0, 0, 0, 0);
	const end = new Date(endDateStr);
	end.setHours(0, 0, 0, 0);
	const diffTime = end - today;
	const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
	return diffDays;
}

// Load real customer renewal list records
window.loadCustomerRenewals = function (customerName) {
	frappe.call({
		method: "frappe.client.get_list",
		args: {
			doctype: "Renewal List",
			fields: ["name", "product_name", "start_date", "end_date", "total_quantity", "total_amount", "sla_product"],
			filters: {
				customer_name: customerName,
				status: ["in", ["Active", "Cofed"]]
			},
			limit_page_length: 100
		},
		callback: function (r) {
			const items = r.message || [];
			customerRenewals = items;

			// Render in modal when modal is opened
			if (typeof window.renderSubscriptionList === "function") {
				window.renderSubscriptionList();
			}
		}
	});
};

window.pickSub = function (el, name) {
	document.querySelectorAll('.sub-card').forEach(c => c.classList.remove('sel'));
	el.classList.add('sel');
	activeSub = customerRenewals.find(r => r.name === name);

	// Map to hidden input
	$("#f-subscription").val(name);
	$("#e-sub").removeClass("show");

	// Build renewals selection data
	if (activeSub) {
		activeRenewalsData = [{
			item: activeSub.product_name,
			start_date: activeSub.start_date,
			end_date: activeSub.end_date,
			quantity: activeSub.total_quantity,
			amount: activeSub.total_amount,
			renewal_id: activeSub.name
		}];

		upd('s-sub', activeSub.product_name.length > 28 ? activeSub.product_name.slice(0, 28) + '...' : activeSub.product_name);
	}
	window.renderSelectedSubscription();
};

// Department and Priority handlers
// Department and Priority handlers
const DEPARTMENTS = [
	{ id: "Technical", name: "Technical", desc: "Hardware, software, and network configuration or troubleshooting issues.", icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z"/></svg>', color: "var(--accent)", bg: "var(--accent-soft)" },
	{ id: "Accounts Team & Billing", name: "Accounts & Billing", desc: "Invoices, payments, credit limits, and billing questions.", icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/></svg>', color: "var(--teal)", bg: "var(--teal-bg)" },
	{ id: "Sales", name: "Sales", desc: "Product quotes, renewal agreements, orders, or new purchase requests.", icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>', color: "var(--purple)", bg: "var(--purple-bg)" },
	{ id: "Demo", name: "Demo", desc: "Product demonstrations and presentations for customers.", icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>', color: "var(--warn)", bg: "var(--warn-bg)" },
	{ id: "Licence Activation", name: "Licence Activation", desc: "Product keys, activations, provisioning, and license generation.", icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>', color: "var(--orange)", bg: "var(--orange-bg)" },
	{ id: "Other", name: "Other", desc: "Any other requests or questions that do not fit into the standard categories.", icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>', color: "var(--muted-2)", bg: "var(--surface-3)" }
];

const ESCALATION_TYPES = [
	{ id: "Hardware Replacement", name: "Hardware Replacement", desc: "Replacement of faulty physical parts or equipment.", icon: "🔧", bg: "var(--accent-soft)", color: "var(--accent)" },
	{ id: "On-site Technician Visit", name: "On-site Technician Visit", desc: "Schedule a support engineer to visit the physical site.", icon: "🧑‍💻", bg: "var(--purple-bg)", color: "var(--purple)" },
	{ id: "Part or Component Dispatch", name: "Part or Component Dispatch", desc: "Direct shipment of standard components for user installation.", icon: "📦", bg: "var(--orange-bg)", color: "var(--orange)" },
	{ id: "License or Key Issue", name: "License or Key Issue", desc: "Software authorization, licensing renewal, or key issues.", icon: "🔑", bg: "var(--teal-bg)", color: "var(--teal)" },
	{ id: "Cloud or SaaS Issue", name: "Cloud or SaaS Issue", desc: "Hosting, subscription, or software-as-a-service issues.", icon: "☁️", bg: "var(--cyan-bg)", color: "var(--cyan)" },
	{ id: "Configuration", name: "Configuration", desc: "Assistance with setup adjustments or configuration updates.", icon: "📋", bg: "var(--warn-bg)", color: "var(--warn)" },
	{ id: "Firmware or Agent Issue or Software Issue", name: "Firmware or Agent Issue or Software Issue", desc: "Assistance with setup adjustments or firmware updates.", icon: "📋", bg: "var(--warn-bg)", color: "var(--warn)" }
];

const ESCALATION_STATUSES = [
	{ id: "Not Yet Raised", name: "Not Yet Raised", desc: "The case has not been created with the vendor yet.", icon: "⚪", bg: "var(--surface-3)", color: "var(--muted-2)" },
	{ id: "Initiated", name: "Initiated", desc: "Vendor case has been initiated/triggered.", icon: "⚡", bg: "var(--accent-soft)", color: "var(--accent)" },
	{ id: "Created", name: "Created", desc: "The case has been created in our system.", icon: "📝", bg: "var(--surface-3)", color: "var(--muted)" },
	{ id: "Case Raised — Awaiting Vendor Response", name: "Case Raised — Awaiting Vendor Response", desc: "Ticket submitted to vendor support; waiting for initial contact.", icon: "⏳", bg: "var(--warn-bg)", color: "var(--warn)" },
	{ id: "Vendor Acknowledged — SLA Running", name: "Vendor Acknowledged — SLA Running", desc: "Vendor is working on the case under SLA terms.", icon: "⚙️", bg: "var(--accent-soft)", color: "var(--accent)" },
	{ id: "On-site Visit Scheduled", name: "On-site Visit Scheduled", desc: "Field service engineer's visit has been arranged.", icon: "📅", bg: "var(--purple-bg)", color: "var(--purple)" },
	{ id: "Parts Ordered / In Transit", name: "Parts Ordered / In Transit", desc: "Necessary replacement hardware is on its way.", icon: "🚚", bg: "var(--orange-bg)", color: "var(--orange)" },
	{ id: "Part Replaced — Pending Verification", name: "Part Replaced — Pending Verification", desc: "Physical replacement completed; testing/verifying functionality.", icon: "✅", bg: "var(--teal-bg)", color: "var(--teal)" },
	{ id: "Vendor Resolved — Verifying with Customer", name: "Vendor Resolved — Verifying with Customer", desc: "Vendor marked case as resolved; customer validation pending.", icon: "🏁", bg: "var(--success-bg, #f0fdf4)", color: "var(--success, #22c55e)" },
	{ id: "Closed by Vendor", name: "Closed by Vendor", desc: "The issue is fully completed and ticket is archived.", icon: "🔒", bg: "var(--surface-2)", color: "var(--muted)" }
];

const VISIT_SLOTS = [
	{ id: "", name: "None", desc: "No specific service visit scheduled.", icon: "🚫", bg: "var(--surface-3)", color: "var(--muted-2)" },
	{ id: "Morning (9 AM – 12 PM)", name: "Morning (9 AM – 12 PM)", desc: "Early morning support dispatch slot.", icon: "🌅", bg: "var(--orange-bg)", color: "var(--orange)" },
	{ id: "Afternoon (12 – 2 PM)", name: "Afternoon (12 – 2 PM)", desc: "Mid-day support dispatch slot.", icon: "☀️", bg: "var(--warn-bg)", color: "var(--warn)" },
	{ id: "Afternoon (2 – 5 PM)", name: "Afternoon (2 – 5 PM)", desc: "Late afternoon support dispatch slot.", icon: "🌤️", bg: "var(--accent-soft)", color: "var(--accent)" },
	{ id: "Evening (5 – 7 PM)", name: "Evening (5 – 7 PM)", desc: "After-hours support dispatch slot.", icon: "🌆", bg: "var(--purple-bg)", color: "var(--purple)" },
	{ id: "Full Day", name: "Full Day", desc: "Flexible visit scheduling option.", icon: "📅", bg: "var(--teal-bg)", color: "var(--teal)" }
];

let selectedEscalationType = "";
let selectedEscalationStatus = "";
let selectedVisitSlot = "Afternoon (2 – 5 PM)";

window.openEscTypeModal = function () {
	const modal = document.getElementById("esc-type-picker-modal");
	if (modal) modal.style.display = "flex";
	window.renderEscTypeModal();
};

window.closeEscTypeModal = function () {
	const modal = document.getElementById("esc-type-picker-modal");
	if (modal) modal.style.display = "none";
};

window.renderEscTypeModal = function () {
	const container = document.getElementById("esc-type-picker-container");
	if (!container) return;
	container.replaceChildren();

	const tilesContainer = document.createElement("div");
	tilesContainer.className = "dept-tiles-container";

	ESCALATION_TYPES.forEach((t) => {
		const tile = document.createElement("div");
		tile.className = "dept-tile";
		if (selectedEscalationType === t.id) {
			tile.classList.add("selected");
		}

		const avatar = document.createElement("div");
		avatar.className = "dept-tile-avatar";
		avatar.style.background = t.bg;
		avatar.style.color = t.color;
		avatar.innerHTML = `<span style="font-size:20px;">${t.icon}</span>`;
		tile.appendChild(avatar);

		const nameDiv = document.createElement("div");
		nameDiv.className = "dept-tile-name";
		nameDiv.textContent = t.name;
		tile.appendChild(nameDiv);

		const subDiv = document.createElement("div");
		subDiv.className = "dept-tile-sub";
		subDiv.textContent = t.desc;
		tile.appendChild(subDiv);

		tile.addEventListener("click", () => {
			selectedEscalationType = t.id;
			window.renderSelectedEscType();
			window.closeEscTypeModal();
		});

		tilesContainer.appendChild(tile);
	});

	container.appendChild(tilesContainer);
};

window.renderSelectedEscType = function () {
	const card = document.getElementById("selected-escalate-type-card");
	if (!card) return;
	card.replaceChildren();

	if (!selectedEscalationType) {
		card.classList.add("placeholder-state");
		card.style.borderStyle = "dashed";

		const leftWrap = document.createElement("div");
		leftWrap.className = "smc-left";

		const ico = document.createElement("div");
		ico.className = "smc-ico";
		ico.style.background = "var(--surface-3)";
		ico.style.color = "var(--muted-2)";
		ico.style.borderRadius = "10px";
		const svgDoc = new DOMParser().parseFromString('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>', 'image/svg+xml');
		ico.appendChild(svgDoc.documentElement);
		leftWrap.appendChild(ico);

		const info = document.createElement("div");
		info.className = "smc-info";

		const name = document.createElement("div");
		name.className = "smc-title";
		name.style.color = "var(--muted-2)";
		name.textContent = "Select Escalation Type";
		info.appendChild(name);

		const sub = document.createElement("div");
		sub.className = "smc-sub";
		sub.textContent = "Choose the escalation type";
		info.appendChild(sub);

		leftWrap.appendChild(info);
		card.appendChild(leftWrap);
		return;
	}

	card.classList.remove("placeholder-state");
	card.style.borderStyle = "solid";

	const t = ESCALATION_TYPES.find(item => item.id === selectedEscalationType) || ESCALATION_TYPES[0];

	const leftWrap = document.createElement("div");
	leftWrap.className = "smc-left";

	const ico = document.createElement("div");
	ico.className = "smc-ico";
	ico.style.background = t.bg;
	ico.style.color = t.color;
	ico.style.display = "flex";
	ico.style.alignItems = "center";
	ico.style.justifyContent = "center";
	const span = document.createElement("span");
	span.style.fontSize = "20px";
	span.textContent = t.icon;
	ico.appendChild(span);
	leftWrap.appendChild(ico);

	const info = document.createElement("div");
	info.className = "smc-info";

	const name = document.createElement("div");
	name.className = "smc-title";
	name.style.color = "var(--accent)";
	name.textContent = t.name;
	info.appendChild(name);

	const sub = document.createElement("div");
	sub.className = "smc-sub";
	sub.style.color = "var(--muted)";
	sub.textContent = t.desc;
	info.appendChild(sub);

	leftWrap.appendChild(info);
	card.appendChild(leftWrap);

	const radioChk = document.createElement("div");
	radioChk.className = "smc-radio-chk";
	const radioDot = document.createElement("div");
	radioDot.className = "smc-radio-dot";
	radioChk.appendChild(radioDot);
	card.appendChild(radioChk);
	if (typeof window.renderEscalateSidebar === "function") {
		window.renderEscalateSidebar();
	}
};

window.openEscStatusModal = function () {
	const modal = document.getElementById("esc-status-picker-modal");
	if (modal) modal.style.display = "flex";
	window.renderEscStatusModal();
};

window.closeEscStatusModal = function () {
	const modal = document.getElementById("esc-status-picker-modal");
	if (modal) modal.style.display = "none";
};

window.renderEscStatusModal = function () {
	const container = document.getElementById("esc-status-picker-container");
	if (!container) return;
	container.replaceChildren();

	const tilesContainer = document.createElement("div");
	tilesContainer.className = "dept-tiles-container";

	ESCALATION_STATUSES.forEach((s) => {
		const tile = document.createElement("div");
		tile.className = "dept-tile";
		if (selectedEscalationStatus === s.id) {
			tile.classList.add("selected");
		}

		const avatar = document.createElement("div");
		avatar.className = "dept-tile-avatar";
		avatar.style.background = s.bg;
		avatar.style.color = s.color;
		avatar.innerHTML = `<span style="font-size:20px;">${s.icon}</span>`;
		tile.appendChild(avatar);

		const nameDiv = document.createElement("div");
		nameDiv.className = "dept-tile-name";
		nameDiv.textContent = s.name;
		tile.appendChild(nameDiv);

		const subDiv = document.createElement("div");
		subDiv.className = "dept-tile-sub";
		subDiv.textContent = s.desc;
		tile.appendChild(subDiv);

		tile.addEventListener("click", () => {
			selectedEscalationStatus = s.id;
			const statusSel = document.getElementById("escalate-f-oemstatus");
			if (statusSel) {
				statusSel.value = s.id;
				$(statusSel).trigger("change");
			}
			window.renderSelectedEscStatus();
			window.closeEscStatusModal();
		});

		tilesContainer.appendChild(tile);
	});

	container.appendChild(tilesContainer);
};

window.renderSelectedEscStatus = function () {
	const card = document.getElementById("selected-escalate-status-card");
	if (!card) return;
	card.replaceChildren();

	if (!selectedEscalationStatus) {
		card.classList.add("placeholder-state");
		card.style.borderStyle = "dashed";

		const leftWrap = document.createElement("div");
		leftWrap.className = "smc-left";

		const ico = document.createElement("div");
		ico.className = "smc-ico";
		ico.style.background = "var(--surface-3)";
		ico.style.color = "var(--muted-2)";
		ico.style.borderRadius = "10px";
		const svgDoc = new DOMParser().parseFromString('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>', 'image/svg+xml');
		ico.appendChild(svgDoc.documentElement);
		leftWrap.appendChild(ico);

		const info = document.createElement("div");
		info.className = "smc-info";

		const name = document.createElement("div");
		name.className = "smc-title";
		name.style.color = "var(--muted-2)";
		name.textContent = "Select Escalation Status";
		info.appendChild(name);

		const sub = document.createElement("div");
		sub.className = "smc-sub";
		sub.textContent = "Choose the current escalation status";
		info.appendChild(sub);

		leftWrap.appendChild(info);
		card.appendChild(leftWrap);
		return;
	}

	card.classList.remove("placeholder-state");
	card.style.borderStyle = "solid";

	const s = ESCALATION_STATUSES.find(item => item.id === selectedEscalationStatus) || ESCALATION_STATUSES[0];

	const leftWrap = document.createElement("div");
	leftWrap.className = "smc-left";

	const ico = document.createElement("div");
	ico.className = "smc-ico";
	ico.style.background = s.bg;
	ico.style.color = s.color;
	ico.style.display = "flex";
	ico.style.alignItems = "center";
	ico.style.justifyContent = "center";
	const span = document.createElement("span");
	span.style.fontSize = "20px";
	span.textContent = s.icon;
	ico.appendChild(span);
	leftWrap.appendChild(ico);

	const info = document.createElement("div");
	info.className = "smc-info";

	const name = document.createElement("div");
	name.className = "smc-title";
	name.style.color = "var(--accent)";
	name.textContent = s.name;
	info.appendChild(name);

	const sub = document.createElement("div");
	sub.className = "smc-sub";
	sub.style.color = "var(--muted)";
	sub.textContent = s.desc;
	info.appendChild(sub);

	leftWrap.appendChild(info);
	card.appendChild(leftWrap);

	const radioChk = document.createElement("div");
	radioChk.className = "smc-radio-chk";
	const radioDot = document.createElement("div");
	radioDot.className = "smc-radio-dot";
	radioChk.appendChild(radioDot);
	card.appendChild(radioChk);
	if (typeof window.renderEscalateSidebar === "function") {
		window.renderEscalateSidebar();
	}
};

window.openEscVSlotModal = function () {
	const modal = document.getElementById("esc-vslot-picker-modal");
	if (modal) modal.style.display = "flex";
	window.renderEscVSlotModal();
};

window.closeEscVSlotModal = function () {
	const modal = document.getElementById("esc-vslot-picker-modal");
	if (modal) modal.style.display = "none";
};

window.renderEscVSlotModal = function () {
	const container = document.getElementById("esc-vslot-picker-container");
	if (!container) return;
	container.replaceChildren();

	const tilesContainer = document.createElement("div");
	tilesContainer.className = "dept-tiles-container";

	VISIT_SLOTS.forEach((vs) => {
		const tile = document.createElement("div");
		tile.className = "dept-tile";
		if (selectedVisitSlot === vs.id) {
			tile.classList.add("selected");
		}

		const avatar = document.createElement("div");
		avatar.className = "dept-tile-avatar";
		avatar.style.background = vs.bg;
		avatar.style.color = vs.color;
		avatar.innerHTML = `<span style="font-size:20px;">${vs.icon}</span>`;
		tile.appendChild(avatar);

		const nameDiv = document.createElement("div");
		nameDiv.className = "dept-tile-name";
		nameDiv.textContent = vs.name;
		tile.appendChild(nameDiv);

		const subDiv = document.createElement("div");
		subDiv.className = "dept-tile-sub";
		subDiv.textContent = vs.desc;
		tile.appendChild(subDiv);

		tile.addEventListener("click", () => {
			selectedVisitSlot = vs.id;
			const vslotSel = document.getElementById("escalate-f-vslot");
			if (vslotSel) {
				vslotSel.value = vs.id;
				$(vslotSel).trigger("change");
			}
			window.renderSelectedEscVSlot();
			window.closeEscVSlotModal();
		});

		tilesContainer.appendChild(tile);
	});

	container.appendChild(tilesContainer);
};

window.renderSelectedEscVSlot = function () {
	const card = document.getElementById("selected-escalate-vslot-card");
	if (!card) return;
	card.replaceChildren();

	card.classList.remove("placeholder-state");
	card.style.borderStyle = "solid";

	const vs = VISIT_SLOTS.find(item => item.id === selectedVisitSlot) || VISIT_SLOTS[3];

	const leftWrap = document.createElement("div");
	leftWrap.className = "smc-left";

	const ico = document.createElement("div");
	ico.className = "smc-ico";
	ico.style.background = vs.bg;
	ico.style.color = vs.color;
	ico.style.display = "flex";
	ico.style.alignItems = "center";
	ico.style.justifyContent = "center";
	ico.innerHTML = `<span style="font-size:20px;">${vs.icon}</span>`;
	leftWrap.appendChild(ico);

	const info = document.createElement("div");
	info.className = "smc-info";

	const name = document.createElement("div");
	name.className = "smc-title";
	name.style.color = "var(--accent)";
	name.textContent = vs.name;
	info.appendChild(name);

	const sub = document.createElement("div");
	sub.className = "smc-sub";
	sub.style.color = "var(--muted)";
	sub.textContent = vs.desc;
	info.appendChild(sub);

	leftWrap.appendChild(info);
	card.appendChild(leftWrap);

	const radioChk = document.createElement("div");
	radioChk.className = "smc-radio-chk";
	const radioDot = document.createElement("div");
	radioDot.className = "smc-radio-dot";
	radioChk.appendChild(radioDot);
	card.appendChild(radioChk);
	if (typeof window.renderEscalateSidebar === "function") {
		window.renderEscalateSidebar();
	}
};

window.setEscalateMode = function (mode) {
	const listPanel = document.getElementById("esc-existing-list-panel");
	const stepperHeader = document.getElementById("esc-stepper-header");
	const stepPanels = document.querySelectorAll(".esc-step-panel");
	const nextBtn = document.getElementById("btn-escalate-next");
	const backBtn = document.getElementById("btn-escalate-back");
	const saveBtn = document.getElementById("btn-save-escalate-vendor");
	const newTriggerBtn = document.getElementById("btn-escalate-new-trigger");
	const spanel = document.getElementById("spanel");

	if (mode === "list") {
		if (listPanel) listPanel.style.display = "block";
		if (stepperHeader) stepperHeader.style.display = "none";
		stepPanels.forEach(p => p.style.display = "none");
		if (spanel) spanel.style.display = "none";

		if (backBtn) backBtn.style.display = "none";
		if (nextBtn) nextBtn.style.display = "none";
		if (saveBtn) saveBtn.style.display = "none";
		if (newTriggerBtn) newTriggerBtn.style.display = "block";
	} else {
		if (listPanel) listPanel.style.display = "none";
		if (stepperHeader) stepperHeader.style.display = "flex";
		if (spanel) spanel.style.display = "flex";
		if (newTriggerBtn) newTriggerBtn.style.display = "none";
	}
};

window.openEscalateVendorModal = function (issueId) {
	const modal = document.getElementById("escalate-vendor-modal");
	if (modal) modal.style.display = "flex";

	const tktIdEl = document.getElementById("escalate-modal-ticket-id");
	const tktSubjectEl = document.getElementById("escalate-modal-ticket-subject");
	const tktPriorityEl = document.getElementById("escalate-modal-ticket-priority");
	if (tktIdEl) tktIdEl.textContent = _current_ticket_details?.name || "-";
	if (tktSubjectEl) tktSubjectEl.textContent = _current_ticket_details?.subject || "-";
	if (tktPriorityEl) {
		tktPriorityEl.textContent = (_current_ticket_details?.priority || "-") + " Priority";
	}

	currentEscalationName = ""; // Global state variable

	let currentStep = 1;

	// Initialize Description Text Editor
	const descContainer = document.getElementById("escalate-f-desc-editor");
	if (descContainer && typeof frappe?.ui?.form?.make_control === "function") {
		descContainer.innerHTML = "";
		escalateDescField = frappe.ui.form.make_control({
			parent: $(descContainer),
			df: {
				fieldtype: "Text Editor",
				fieldname: "description",
				label: ""
			},
			render_input: true
		});
	}

	// Clear/Set default fields
	const statusSel = document.getElementById("escalate-f-oemstatus");
	const notesTa = document.getElementById("escalate-f-notes");
	const searchInp = document.getElementById("escalate-vendor-search");

	// Reset Step 2 fields
	const escUrlInp = document.getElementById("escalate-f-vendor-url");
	const escUsernameInp = document.getElementById("escalate-f-vendor-username");
	const escPasswordInp = document.getElementById("escalate-f-vendor-password");
	const escContactNameInp = document.getElementById("escalate-f-vendor-contact-name");
	const escContactEmailInp = document.getElementById("escalate-f-vendor-contact-email");
	const escContactNumberInp = document.getElementById("escalate-f-vendor-contact-number");

	let currentBrandsList = activeBrands.length ? activeBrands.filter(b => b.name !== "Other") : DEFAULT_BRANDS.filter(b => b.name !== "Other");

	// Function to open new form (blank)
	const openNewEscalationForm = () => {
		currentEscalationName = "";
		currentStep = 1;
		window.setEscalateStep(1);

		if (escUrlInp) escUrlInp.value = "";
		if (escUsernameInp) escUsernameInp.value = "";
		if (escPasswordInp) {
			escPasswordInp.value = "";
			escPasswordInp.type = "password";
		}
		const escPassToggle = document.getElementById("btn-escalate-toggle-password");
		if (escPassToggle) {
			$(escPassToggle).find(".eye-show").show();
			$(escPassToggle).find(".eye-hide").hide();
		}
		escalateContacts = [{
			contact_person_name: "",
			email_id: "",
			contact_number: "",
			is_poc: 1
		}];
		renderEscalateContacts();

		escalateSelectedVendorPartner = "";
		window.renderSelectedVendorPartnerForEscalate();

		selectedEscalationType = "";
		selectedEscalationStatus = "";

		if (statusSel) statusSel.value = selectedEscalationStatus;
		if (notesTa) notesTa.value = "";
		if (escalateDescField && typeof escalateDescField.set_value === "function") {
			escalateDescField.set_value("");
		}

		const notesSection = document.getElementById("escalate-existing-notes-section");
		const notesList = document.getElementById("escalate-existing-notes-list");
		const notesLabel = document.getElementById("escalate-notes-label");
		const addNoteTriggerWrap = document.getElementById("escalate-add-note-trigger-wrap");
		const addNoteInputWrap = document.getElementById("escalate-add-note-input-wrap");
		if (notesSection) notesSection.style.display = "none";
		if (notesList) notesList.replaceChildren();
		if (notesLabel) notesLabel.textContent = "Internal OEM Notes";
		if (addNoteTriggerWrap) addNoteTriggerWrap.style.display = "block";
		if (addNoteInputWrap) addNoteInputWrap.style.display = "none";
		const noteSaveBtn = document.getElementById("btn-escalate-add-note-save");
		if (noteSaveBtn) noteSaveBtn.style.display = "none";
		if (searchInp) searchInp.value = "";

		// Update grid tiles selection
		$("#esc-vtype-grid .vtype").removeClass("sel");

		$("#esc-slot-grid .slot").removeClass("sel");
		$(`#esc-slot-grid .slot[data-val="Afternoon (2 – 5 PM)"]`).addClass("sel");

		window.renderSelectedEscStatus();

		escalateSelectedVendor = "";
		window.renderSelectedVendorForEscalate();
	};

	// Function to load existing escalation into form
	const loadEscalationIntoForm = (esc, keepStep = false) => {
		currentEscalationName = esc.name;
		if (!keepStep) {
			currentStep = 1;
			window.setEscalateStep(1);
		}

		if (escUrlInp) escUrlInp.value = esc.url || "";
		if (escUsernameInp) escUsernameInp.value = esc.user_name || "";
		if (escPasswordInp) {
			escPasswordInp.value = esc.password || "";
			escPasswordInp.type = "password";
		}
		const escPassToggle = document.getElementById("btn-escalate-toggle-password");
		if (escPassToggle) {
			$(escPassToggle).find(".eye-show").show();
			$(escPassToggle).find(".eye-hide").hide();
		}
		if (esc.contacts && esc.contacts.length > 0) {
			escalateContacts = esc.contacts.map(c => ({
				contact_person_name: c.contact_person_name || "",
				email_id: c.email_id || "",
				contact_number: c.contact_number || "",
				is_poc: c.is_poc || 0
			}));
		} else {
			escalateContacts = [];
		}
		renderEscalateContacts();

		escalateSelectedVendorPartner = esc.vendor_partner || "";
		window.renderSelectedVendorPartnerForEscalate();

		selectedEscalationType = esc.escalation_type || "";
		selectedEscalationStatus = esc.escalation_status || "";

		if (statusSel) statusSel.value = selectedEscalationStatus;
		if (escalateDescField && typeof escalateDescField.set_value === "function") {
			escalateDescField.set_value(esc.description || "");
		}

		// Update grid tiles selection
		$("#esc-vtype-grid .vtype").removeClass("sel");
		$(`#esc-vtype-grid .vtype[data-val="${selectedEscalationType}"]`).addClass("sel");

		// Render existing oem notes list
		const notesSection = document.getElementById("escalate-existing-notes-section");
		const notesList = document.getElementById("escalate-existing-notes-list");
		const notesLabel = document.getElementById("escalate-notes-label");
		const addNoteTriggerWrap = document.getElementById("escalate-add-note-trigger-wrap");
		const addNoteInputWrap = document.getElementById("escalate-add-note-input-wrap");

		if (addNoteTriggerWrap) addNoteTriggerWrap.style.display = "block";
		if (addNoteInputWrap) addNoteInputWrap.style.display = "none";
		const noteSaveBtn = document.getElementById("btn-escalate-add-note-save");
		if (noteSaveBtn) noteSaveBtn.style.display = "inline-flex";

		if (notesSection && notesList) {
			const escNotes = esc.notes || [];
			if (escNotes.length > 0) {
				notesSection.style.display = "block";
				notesList.replaceChildren();

				// Sort notes by date descending (newest first)
				const sortedEscNotes = [...escNotes].sort((a, b) => new Date(b.added_on) - new Date(a.added_on));

				sortedEscNotes.forEach(n => {
					const initials = (n.added_by || '').split(' ').map(part => part[0]).join('').substring(0, 2).toUpperCase();
					const timestamp = n.added_on ? frappe.datetime.str_to_user(n.added_on) : '';
					const creatorName = frappe.utils.escape_html(n.added_by || '');
					const is_owner = frappe.session.user === n.added_by;
					const is_admin = frappe.session.user === 'Administrator';

					const rawNoteText = n.note || '';
					const isNoteHtml = /<[a-z][\s\S]*>/i.test(rawNoteText);
					let noteTextBody = '';
					if (isNoteHtml) {
						if (typeof DOMPurify !== "undefined") {
							noteTextBody = DOMPurify.sanitize(rawNoteText);
						} else if (typeof frappe !== "undefined" && frappe.dom && frappe.dom.remove_script_and_style) {
							noteTextBody = frappe.dom.remove_script_and_style(rawNoteText);
						} else {
							noteTextBody = rawNoteText;
						}
					} else {
						noteTextBody = frappe.utils.escape_html(rawNoteText).replace(/\n/g, '<br>');
					}

					const avatarInitials = frappe.utils.escape_html(initials || 'NA');
					const escapedNoteText = frappe.utils.escape_html(rawNoteText);
					const action_buttons = `
						${is_owner || is_admin ? `<button type="button" class="esc-note-edit btn btn-sm btn-light border p-0 me-1" data-idx="${n.idx}" data-note="${escapedNoteText}" title="Edit note" aria-label="Edit note" style="width: 22px; height: 22px; font-size: 10px; line-height: 22px; display: inline-flex; align-items: center; justify-content: center;">✏️</button>` : ''}
						${is_admin ? `<button type="button" class="esc-note-delete btn btn-sm btn-light border p-0 text-danger" data-idx="${n.idx}" title="Delete note" aria-label="Delete note" style="width: 22px; height: 22px; font-size: 10px; line-height: 22px; display: inline-flex; align-items: center; justify-content: center;">🗑️</button>` : ''}
					`;

					const card = document.createElement("div");
					card.className = "note-card p-2 border rounded bg-white";
					card.style.cssText = "display: flex; flex-direction: column; gap: 4px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); margin-bottom: 4px;";

					card.innerHTML = `
						<div class="d-flex justify-content-between align-items-start gap-2" style="font-size: 12px;">
							<div class="d-flex align-items-center flex-grow-1" style="min-width:0; gap:8px;">
								<div class="rounded-circle bg-primary text-white d-flex align-items-center justify-content-center fw-bold flex-shrink-0" style="width:28px; height:28px; font-size:10px;">${avatarInitials}</div>
								<div class="flex-grow-1" style="min-width:0;">
									<div class="fw-semibold text-truncate" title="${creatorName}" style="color: var(--text);">${creatorName}</div>
								</div>
							</div>
							<div class="d-flex align-items-center gap-2">
								<div class="small text-muted" style="font-size: 11px;">${timestamp}</div>
								<div style="display: flex; align-items: center;">${action_buttons}</div>
							</div>
						</div>
						<div class="note-text p-2 mt-1 border rounded bg-light" style="font-size: 12px; color: var(--text); max-height:120px; overflow:auto; white-space: normal;">
							${noteTextBody}
						</div>
					`;
					notesList.appendChild(card);
				});

				if (notesLabel) notesLabel.textContent = "Add OEM Note";
			} else {
				notesSection.style.display = "none";
				if (notesLabel) notesLabel.textContent = "Internal OEM Notes";
			}
		}

		if (notesTa) notesTa.value = "";

		window.renderSelectedEscType();
		window.renderSelectedEscStatus();

		// Handle brand selection
		const brandName = esc.select_vendor_oem || "";
		escalateSelectedVendor = brandName;

		window.renderSelectedVendorForEscalate();
	};

	// Fetch all brands dynamically on opening to refresh list (async background)
	frappe.call({
		method: "frappe.client.get_list",
		args: {
			doctype: "Brand",
			fields: ["name", "image"],
			page_length: 500,
			limit_page_length: 500
		},
		callback: function (r) {
			let fetchedBrands = [];
			if (r.message && Array.isArray(r.message)) {
				fetchedBrands = r.message.map(brand => ({
					name: brand.name,
					brand_name: brand.name,
					image: brand.image || ""
				}));
			}

			if (fetchedBrands.length) {
				currentBrandsList = fetchedBrands.filter(b => b.name !== "Other");
				activeBrands = fetchedBrands;
				window.renderSelectedVendorForEscalate();
			}
		}
	});

	// Check if there are existing escalations
	const escalations = (_current_ticket_details && _current_ticket_details.vendor_escalations) || [];

	if (escalations.length > 0) {
		window.setEscalateMode("list");
		// Render existing list
		const listContainer = document.getElementById("esc-existing-list-container");
		if (listContainer) {
			listContainer.replaceChildren();
			escalations.forEach(esc => {
				const card = document.createElement("div");
				card.className = "existing-esc-card";
				card.style.cssText = "padding: 14px 16px; border: 1px solid var(--line); border-radius: 8px; background: var(--sf); display: flex; flex-direction: column; gap: 10px; transition: all 0.2s ease; margin-bottom: 10px; text-align: left;";

				// Hover effect
				card.onmouseover = () => {
					card.style.borderColor = "var(--blue, #2563eb)";
					card.style.boxShadow = "var(--sh1, 0 1px 4px rgba(15,17,23,.07), 0 4px 16px rgba(15,17,23,.06))";
				};
				card.onmouseout = () => {
					card.style.borderColor = "var(--line, #e4e7ef)";
					card.style.boxShadow = "none";
				};

				card.innerHTML = `
					<!-- Card Header Row -->
					<div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; width: 100%;">
						<div style="display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1;">
							<div style="font-weight: 700; font-size: 13.5px; color: var(--ink);">${esc.name || '—'} : ${esc.select_vendor_oem} Escalation</div>
							<div style="font-size: 11.5px; color: var(--ghost);">
								Type: <span style="color: var(--ink2); font-weight: 500;">${esc.escalation_type || '—'}</span> | Status: <span style="font-weight: 600; color: var(--amber);">${esc.escalation_status || '—'}</span>
							</div>
							<div style="font-size: 11px; color: var(--ghost);">Partner: ${esc.vendor_partner || '—'}</div>
						</div>
						
						<!-- Actions -->
						<div style="display: flex; align-items: center; gap: 8px; flex-shrink: 0;">
							<button type="button" class="btn btn-sm btn-light border esc-card-notes-toggle" style="font-size: 11.5px; padding: 5px 9px; display: inline-flex; align-items: center; gap: 4px;">
								💬 Notes (${esc.notes?.length || 0}) <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:12px; height:12px; transition: transform 0.2s;"><polyline points="6 9 12 15 18 9"/></svg>
							</button>
							<button type="button" class="btn btn-sm btn-blue esc-card-edit" style="font-size: 11.5px; padding: 5px 9px; display: inline-flex; align-items: center; gap: 4px;">
								Edit <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:12px; height:12px;"><polyline points="9 18 15 12 9 6"/></svg>
							</button>
						</div>
					</div>

					<!-- Collapsible Notes Container -->
					<div class="esc-card-notes-panel" style="display: none; border-top: 1px solid var(--line); padding-top: 10px; margin-top: 2px; width: 100%;">
						<!-- Notes List -->
						<div class="esc-card-notes-list" style="max-height: 160px; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; margin-bottom: 8px; padding-right: 4px;">
						</div>
						
						<!-- Add Note Input Wrap -->
						<div style="display: flex; gap: 6px; align-items: stretch; width: 100%;">
							<input type="text" class="fi esc-card-note-input" placeholder="Type a note..." style="font-size: 12px; padding: 5px 8px; flex: 1; min-width: 0; box-sizing: border-box;">
							<button type="button" class="btn btn-sm btn-blue esc-card-note-save" style="font-size: 11.5px; padding: 5px 12px; font-weight:600; flex-shrink: 0;">Add</button>
						</div>
					</div>
				`;

				const renderCardNotesList = (notesListEl, notesList) => {
					notesListEl.innerHTML = "";
					if (!notesList || notesList.length === 0) {
						notesListEl.innerHTML = `<div style="font-size: 11.5px; color: var(--ghost); font-style: italic; padding: 4px 0;">No notes added yet.</div>`;
						return;
					}
					const sortedNotes = [...notesList].sort((a, b) => new Date(b.added_on) - new Date(a.added_on));
					sortedNotes.forEach(n => {
						const initials = (n.added_by || '').split(' ').map(part => part[0]).join('').substring(0, 2).toUpperCase() || 'NA';
						const timestamp = n.added_on ? frappe.datetime.str_to_user(n.added_on) : '';
						const creatorName = frappe.utils.escape_html(n.added_by || '');

						const noteEl = document.createElement("div");
						noteEl.style.cssText = "display: flex; gap: 8px; align-items: flex-start; padding: 6px 8px; background: var(--sf2); border-radius: 6px; border: 1px solid var(--line2);";
						noteEl.innerHTML = `
							<div class="rounded-circle text-white d-flex align-items-center justify-content-center fw-bold" style="width:24px; height:24px; font-size:9px; flex-shrink:0; background: var(--blue) !important;">${initials}</div>
							<div style="flex: 1; min-width: 0;">
								<div class="d-flex justify-content-between align-items-center" style="font-size: 10.5px; color: var(--ghost); margin-bottom: 2px;">
									<span class="fw-semibold text-truncate" style="color: var(--ink2);">${creatorName}</span>
									<span>${timestamp}</span>
								</div>
								<div style="font-size: 11.5px; color: var(--ink); word-break: break-word; white-space: normal;">
									${frappe.utils.escape_html(n.note || '').replace(/\n/g, '<br>')}
								</div>
							</div>
						`;
						notesListEl.appendChild(noteEl);
					});
				};

				const toggleBtn = card.querySelector(".esc-card-notes-toggle");
				const notesPanel = card.querySelector(".esc-card-notes-panel");
				const notesListEl = card.querySelector(".esc-card-notes-list");
				const arrow = toggleBtn.querySelector("svg");

				// Initial render of notes list
				renderCardNotesList(notesListEl, esc.notes);

				toggleBtn.addEventListener("click", (e) => {
					e.preventDefault();
					e.stopPropagation();
					const isHidden = notesPanel.style.display === "none";
					notesPanel.style.display = isHidden ? "block" : "none";
					if (arrow) {
						arrow.style.transform = isHidden ? "rotate(180deg)" : "rotate(0deg)";
					}
				});

				const noteInput = card.querySelector(".esc-card-note-input");
				const saveBtnEl = card.querySelector(".esc-card-note-save");

				// Stop propagation of click events inside inputs/panels so clicking them doesn't edit/open the card wizard!
				notesPanel.addEventListener("click", (e) => {
					e.stopPropagation();
				});

				saveBtnEl.addEventListener("click", (e) => {
					e.preventDefault();
					e.stopPropagation();
					const noteVal = noteInput.value.trim();
					if (!noteVal) {
						frappe.msgprint("Please enter note content.");
						return;
					}

					frappe.call({
						method: "renewal_module.custom_module.page.ticket_list.ticket_list.add_escalation_note",
						args: {
							escalation_name: esc.name,
							note_text: noteVal
						},
						freeze: true,
						callback: function (r) {
							if (r.message) {
								frappe.show_alert({ message: "Note added successfully", indicator: "green" });
								noteInput.value = "";

								// Update esc notes in list and current details
								esc.notes = r.message;
								esc.internal_oem_notes = r.message[0]?.note || "";

								// Update ticket details object
								if (_current_ticket_details && _current_ticket_details.vendor_escalations) {
									const matched = _current_ticket_details.vendor_escalations.find(x => x.name === esc.name);
									if (matched) {
										matched.notes = r.message;
										matched.internal_oem_notes = r.message[0]?.note || "";
									}
								}

								// Re-render count in button
								toggleBtn.innerHTML = `💬 Notes (${esc.notes.length}) <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:12px; height:12px; transition: transform 0.2s; transform: rotate(180deg);"><polyline points="6 9 12 15 18 9"/></svg>`;

								// Re-render sidebar
								if (typeof window.renderEscalateSidebar === "function") {
									window.renderEscalateSidebar();
								}

								// Re-render card notes list
								renderCardNotesList(notesListEl, esc.notes);
							}
						}
					});
				});

				const editBtn = card.querySelector(".esc-card-edit");
				editBtn.addEventListener("click", (e) => {
					e.preventDefault();
					e.stopPropagation();
					window.setEscalateMode("wizard");
					loadEscalationIntoForm(esc);
				});

				card.addEventListener("click", () => {
					window.setEscalateMode("wizard");
					loadEscalationIntoForm(esc);
				});

				listContainer.appendChild(card);
			});
		}
	} else {
		window.setEscalateMode("wizard");
		openNewEscalationForm();
	}

	// Bind "+ New Escalation" button trigger to open new vendor escalation form
	const newTriggerBtn = document.getElementById("btn-escalate-new-trigger");
	if (newTriggerBtn) {
		newTriggerBtn.innerHTML = `
			<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="width:14px;height:14px;">
				<line x1="12" y1="5" x2="12" y2="19" />
				<line x1="5" y1="12" x2="19" y2="12" />
			</svg>
			New Escalation
		`;
		$(newTriggerBtn).off("click").on("click", (e) => {
			e.preventDefault();
			window.setEscalateMode("wizard");
			openNewEscalationForm();
		});
	}

	// Back / Next buttons logic
	const backBtn = document.getElementById("btn-escalate-back");
	const nextBtn = document.getElementById("btn-escalate-next");

	if (nextBtn) {
		$(nextBtn).off("click").on("click", (e) => {
			e.preventDefault();
			if (currentStep === 1 && !escalateSelectedVendor) {
				frappe.msgprint("Please select a Vendor/OEM brand first.");
				return;
			}
			if (currentStep === 3 && !selectedEscalationType) {
				frappe.msgprint("Please select an Escalation Type.");
				return;
			}
			if (currentStep === 4 && !selectedEscalationStatus) {
				frappe.msgprint("Please select an Escalation Status.");
				return;
			}
			if (currentStep === 1 && !currentEscalationName) {
				currentStep = 3;
			} else {
				currentStep++;
			}
			window.setEscalateStep(currentStep);
		});
	}

	if (backBtn) {
		$(backBtn).off("click").on("click", (e) => {
			e.preventDefault();
			if (currentStep === 3 && !currentEscalationName) {
				currentStep = 1;
			} else {
				currentStep--;
			}
			window.setEscalateStep(currentStep);
		});
	}

	$(document).off("click", ".esc-step-indicator").on("click", ".esc-step-indicator", function (e) {
		e.preventDefault();
		const targetStep = parseInt($(this).attr("data-step"), 10);
		if (!targetStep) return;
		if (targetStep > 1 && !escalateSelectedVendor) {
			frappe.msgprint("Please select a Vendor/OEM brand first.");
			return;
		}
		if (targetStep === 2 && !currentEscalationName) {
			return;
		}
		currentStep = targetStep;
		window.setEscalateStep(currentStep);
	});

	// Password visibility toggle click handler
	$(document).off("click", "#btn-escalate-toggle-password").on("click", "#btn-escalate-toggle-password", function (e) {
		e.preventDefault();
		const pwdInput = document.getElementById("escalate-f-vendor-password");
		if (!pwdInput) return;

		const eyeShow = $(this).find(".eye-show");
		const eyeHide = $(this).find(".eye-hide");

		if (pwdInput.type === "password") {
			pwdInput.type = "text";
			eyeShow.hide();
			eyeHide.show();
		} else {
			pwdInput.type = "password";
			eyeShow.show();
			eyeHide.hide();
		}
	});

	// Bind "+ Add OEM Note" trigger buttons
	$(document).off("click", "#btn-escalate-add-note-trigger").on("click", "#btn-escalate-add-note-trigger", function (e) {
		e.preventDefault();
		const addNoteTriggerWrap = document.getElementById("escalate-add-note-trigger-wrap");
		const addNoteInputWrap = document.getElementById("escalate-add-note-input-wrap");
		if (addNoteTriggerWrap && addNoteInputWrap) {
			addNoteTriggerWrap.style.display = "none";
			addNoteInputWrap.style.display = "block";
			const notesTa = document.getElementById("escalate-f-notes");
			if (notesTa) notesTa.focus();
		}
	});

	$(document).off("click", "#btn-escalate-add-note-cancel").on("click", "#btn-escalate-add-note-cancel", function (e) {
		e.preventDefault();
		const addNoteTriggerWrap = document.getElementById("escalate-add-note-trigger-wrap");
		const addNoteInputWrap = document.getElementById("escalate-add-note-input-wrap");
		if (addNoteTriggerWrap && addNoteInputWrap) {
			addNoteTriggerWrap.style.display = "block";
			addNoteInputWrap.style.display = "none";
			const notesTa = document.getElementById("escalate-f-notes");
			if (notesTa) notesTa.value = "";
		}
	});

	$(document).off("click", "#btn-escalate-add-note-save").on("click", "#btn-escalate-add-note-save", function (e) {
		e.preventDefault();
		const notesTa = document.getElementById("escalate-f-notes");
		const noteText = notesTa ? notesTa.value.trim() : "";
		if (!noteText) {
			frappe.msgprint("Please enter note content.");
			return;
		}
		if (!currentEscalationName) {
			frappe.msgprint("Escalation name not found.");
			return;
		}

		frappe.call({
			method: "renewal_module.custom_module.page.ticket_list.ticket_list.add_escalation_note",
			args: {
				escalation_name: currentEscalationName,
				note_text: noteText
			},
			freeze: true,
			callback: function (r) {
				if (r.message) {
					frappe.show_alert({ message: "Note added successfully", indicator: "green" });
					if (_current_ticket_details && _current_ticket_details.vendor_escalations) {
						const matchedEsc = _current_ticket_details.vendor_escalations.find(x => x.name === currentEscalationName);
						if (matchedEsc) {
							matchedEsc.notes = r.message;
							matchedEsc.internal_oem_notes = r.message[0]?.note || "";
							loadEscalationIntoForm(matchedEsc, true);
						}
					}
				}
			}
		});
	});

	// Bind edit/delete handlers for escalation notes
	$(document)
		.off("click", ".esc-note-edit")
		.on("click", ".esc-note-edit", function (e) {
			e.preventDefault();
			e.stopPropagation();
			const idx = $(this).data("idx");
			const currentText = $(this).attr("data-note") || $(this).closest(".note-card").find(".note-text").text().trim();

			const d = frappe.prompt(
				[{ label: "Edit Note", fieldname: "note", fieldtype: "Small Text", default: currentText }],
				function (values) {
					frappe.call({
						method: "renewal_module.custom_module.page.ticket_list.ticket_list.update_escalation_note",
						args: {
							escalation_name: currentEscalationName,
							idx: idx,
							note_text: values.note
						},
						freeze: true,
						callback: function (r) {
							if (r.message) {
								// Update global details data
								if (_current_ticket_details && _current_ticket_details.vendor_escalations) {
									const matchedEsc = _current_ticket_details.vendor_escalations.find(x => x.name === currentEscalationName);
									if (matchedEsc) {
										matchedEsc.notes = r.message;
										matchedEsc.internal_oem_notes = r.message[0]?.note || "";
										// Re-render notes list
										loadEscalationIntoForm(matchedEsc, true);
									}
								}
							}
						}
					});
				},
				"Edit Note"
			);
			setTimeout(() => {
				try {
					if (d && d.get_close_btn) {
						d.get_close_btn().off("click").on("click", () => d.hide());
					} else {
						$(".modal:visible .btn-modal-close").off("click").on("click", () => {
							$(".modal:visible").modal("hide");
							$(".modal-backdrop").remove();
						});
					}
				} catch (err) {
					console.error("Failed to bind dialog close:", err);
				}
			}, 50);
		});

	$(document)
		.off("click", ".esc-note-delete")
		.on("click", ".esc-note-delete", function (e) {
			e.preventDefault();
			e.stopPropagation();
			const idx = $(this).data("idx");
			frappe.confirm(
				"Delete this note?",
				() => {
					frappe.call({
						method: "renewal_module.custom_module.page.ticket_list.ticket_list.delete_escalation_note",
						args: {
							escalation_name: currentEscalationName,
							idx: idx
						},
						freeze: true,
						callback: function (r) {
							if (r.message) {
								// Update global details data
								if (_current_ticket_details && _current_ticket_details.vendor_escalations) {
									const matchedEsc = _current_ticket_details.vendor_escalations.find(x => x.name === currentEscalationName);
									if (matchedEsc) {
										matchedEsc.notes = r.message;
										matchedEsc.internal_oem_notes = r.message[0]?.note || "";
										// Re-render notes list
										loadEscalationIntoForm(matchedEsc, true);
									}
								}
							}
						}
					});
				}
			);
			const localWaitForConfirm = (callback) => {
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
			};
			localWaitForConfirm(($modal) => {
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
		});

	// Save button logic
	const saveBtn = document.getElementById("btn-save-escalate-vendor");
	if (saveBtn) {
		$(saveBtn).off("click").on("click", (e) => {
			e.preventDefault();
			const finalVendor = escalateSelectedVendor;

			if (!selectedEscalationType) {
				frappe.msgprint("Please select an Escalation Type.");
				return;
			}
			if (!selectedEscalationStatus) {
				frappe.msgprint("Please select an Escalation Status.");
				return;
			}

			const values = {
				name: currentEscalationName || undefined,
				issue: issueId,
				naming_series: "VE-.YYYY.-.#####",
				select_vendor_oem: finalVendor,
				vendor_partner: escalateSelectedVendorPartner || undefined,
				url: escUrlInp ? escUrlInp.value.trim() || undefined : undefined,
				user_name: escUsernameInp ? escUsernameInp.value.trim() || undefined : undefined,
				password: escPasswordInp ? escPasswordInp.value.trim() || undefined : undefined,
				contacts: escalateContacts.filter(c => c.contact_person_name || c.email_id || c.contact_number),
				subject: _current_ticket_details ? _current_ticket_details.subject : "",
				contract__support_id: "",
				existing_vendor_case_no: "",
				escalation_type: selectedEscalationType,
				escalation_status: statusSel ? statusSel.value : "",
				visit_date: "",
				visit_slot: "",
				rma_number: "",
				replacement_part: "",
				description: (escalateDescField && typeof escalateDescField.get_value === "function") ? escalateDescField.get_value() : "",
				internal_oem_notes: notesTa ? notesTa.value : ""
			};

			$(saveBtn).prop("disabled", true);

			frappe.call({
				method: "renewal_module.custom_module.page.ticket_list.ticket_list.create_vendor_escalation",
				args: {
					doc_data: values
				},
				freeze: true,
				freeze_message: "Escalating to vendor...",
				callback: function (r) {
					$(saveBtn).prop("disabled", false);
					if (!r.exc) {
						frappe.show_alert({
							message: __("Ticket successfully escalated to vendor."),
							indicator: "green"
						});

						// Pause local timer intervals
						stop_work_timer_interval();
						stop_shift_monitor_interval();
						stop_auto_shift_resume_interval();
						stop_approval_poll_interval();

						window.closeEscalateVendorModal();
						loadTicketDetail(issueId);
						loadIssueDashboardData({ append: false });
					} else {
						frappe.msgprint(__("Failed to escalate to vendor: {0}", [r.exc]));
					}
				}
			});
		});
	}
};

window.setEscalateStep = function (step) {
	if (step === 2) {
		loadEscalateSupplierContacts();
	}
	// Hide all panels
	document.querySelectorAll(".esc-step-panel").forEach(p => p.style.display = "none");
	// Show active panel
	const activePanel = document.getElementById(`esc-step-panel-${step}`);
	if (activePanel) activePanel.style.display = "block";

	// Show/hide lines
	document.querySelectorAll(".esc-step-line").forEach(line => {
		const lineAfter = parseInt(line.getAttribute("data-after"), 10);
		if (lineAfter === 2 && !currentEscalationName) {
			line.style.display = "none";
		} else {
			line.style.display = "block";
		}
	});

	// Update indicators
	let stepNum = 1;
	document.querySelectorAll(".esc-step-indicator").forEach(indicator => {
		const indicatorStep = parseInt(indicator.getAttribute("data-step"), 10);
		const numEl = indicator.querySelector(".esc-step-num");

		if (indicatorStep === 2 && !currentEscalationName) {
			indicator.style.display = "none";
			return;
		}
		indicator.style.display = "flex";
		if (numEl) {
			numEl.textContent = stepNum;
			stepNum++;
		}

		indicator.classList.remove("active", "done");

		if (indicatorStep === step) {
			indicator.classList.add("active");
			indicator.style.color = "var(--accent)";
			indicator.style.fontWeight = "700";
			if (numEl) {
				numEl.style.background = "var(--accent)";
				numEl.style.color = "#fff";
			}
		} else if (indicatorStep < step) {
			indicator.classList.add("done");
			indicator.style.color = "var(--success, #22c55e)";
			indicator.style.fontWeight = "600";
			if (numEl) {
				numEl.style.background = "var(--success, #22c55e)";
				numEl.style.color = "#fff";
			}
		} else {
			indicator.style.color = "var(--muted)";
			indicator.style.fontWeight = "500";
			if (numEl) {
				numEl.style.background = "var(--surface-3)";
				numEl.style.color = "var(--muted)";
			}
		}
	});

	// Update footer buttons (5 steps wizard)
	const backBtn = document.getElementById("btn-escalate-back");
	const nextBtn = document.getElementById("btn-escalate-next");
	const saveBtn = document.getElementById("btn-save-escalate-vendor");

	if (backBtn) backBtn.style.display = step === 1 ? "none" : "block";
	if (nextBtn) nextBtn.style.display = step === 5 ? "none" : "block";
	if (saveBtn) saveBtn.style.display = step === 5 ? "block" : "none";

	// Progress updates
	const stepLbl = document.getElementById("step-lbl");
	const pmFill = document.getElementById("pm-fill");
	if (stepLbl) stepLbl.textContent = `Step ${step} of 5`;
	if (pmFill) pmFill.style.width = Math.round((step - 1) / 4 * 100) + "%";

	// Sidebar update
	if (typeof window.renderEscalateSidebar === "function") {
		window.renderEscalateSidebar();
	}
};

window.renderEscalateSidebar = function () {
	const spanel = document.getElementById("spanel");
	if (!spanel) return;

	const ticketId = _current_ticket_details ? _current_ticket_details.name : "-";
	const priority = _current_ticket_details ? _current_ticket_details.priority : "-";
	const category = _current_ticket_details ? _current_ticket_details.custom_query_type || _current_ticket_details.issue_type || "General Support" : "-";
	const slaStatus = _current_ticket_details ? _current_ticket_details.agreement_status || "Within SLA" : "-";
	const model = _current_ticket_details ? _current_ticket_details.custom_model || "-" : "-";
	const assetId = _current_ticket_details ? _current_ticket_details.custom_asset || "-" : "-";
	const warranty = "-";

	const vendor = escalateSelectedVendor || "No vendor selected";
	const type = selectedEscalationType || "—";
	const pnm = priority;
	const status = selectedEscalationStatus || "—";
	const notesCount = (currentEscalationName && _current_ticket_details?.vendor_escalations) ? (_current_ticket_details.vendor_escalations.find(x => x.name === currentEscalationName)?.notes?.length || 0) : 0;

	spanel.innerHTML = `
		<div class="sp-sec">
			<div class="sp-lbl">Ticket context</div>
			<div class="sp-row"><span class="sp-k">Ticket ID</span><span class="sp-v mono">${ticketId}</span></div>
			<div class="sp-row"><span class="sp-k">Priority</span><span class="sp-v ${priority === 'High' || priority === 'Critical' ? 'dg' : 'ok'}">${priority}</span></div>
			<div class="sp-row"><span class="sp-k">Category</span><span class="sp-v">${category}</span></div>
			<div class="sp-row"><span class="sp-k">SLA status</span><span class="sp-v">${slaStatus}</span></div>
		</div>
		<div class="sp-sec">
			<div class="sp-lbl">Device / asset</div>
			<div class="sp-row"><span class="sp-k">Model</span><span class="sp-v">${model}</span></div>
			<div class="sp-row"><span class="sp-k">Asset ID</span><span class="sp-v mono">${assetId}</span></div>
			<div class="sp-row"><span class="sp-k">Warranty</span><span class="sp-v">${warranty}</span></div>
		</div>
		<div class="sp-sec">
			<div class="sp-lbl">This escalation</div>
			<div class="sp-row"><span class="sp-k">Vendor</span><span class="sp-v">${vendor}</span></div>
			<div class="sp-row"><span class="sp-k">Type</span><span class="sp-v">${type}</span></div>
			<div class="sp-row"><span class="sp-k">Status</span><span class="sp-v">${status}</span></div>
			<div class="sp-row"><span class="sp-k">Notes</span><span class="sp-v">${notesCount}</span></div>
		</div>
		<div class="sp-sec">
			<div class="sp-lbl">SLA targets</div>
			<table class="sla-t">
				<tr><td style="color:var(--ghost);">🟢 Low</td><td style="text-align:right;font-weight:600;color:var(--green);">3–5 days</td></tr>
				<tr><td style="color:var(--ghost);">🟡 Medium</td><td style="text-align:right;font-weight:600;color:var(--amber);">1–2 days</td></tr>
				<tr><td style="color:var(--ghost);">🔴 High</td><td style="text-align:right;font-weight:600;color:var(--red);">Same day</td></tr>
				<tr><td style="color:var(--ghost);">🚨 Critical</td><td style="text-align:right;font-weight:600;color:var(--red);">ASAP</td></tr>
			</table>
		</div>
	`;
};

window.closeEscalateVendorModal = function () {
	const modal = document.getElementById("escalate-vendor-modal");
	if (modal) modal.style.display = "none";
};

window.renderEscalateVendorTiles = function (brandsList, query = "", selectedVendor = "", onSelectCallback) {
	const container = document.getElementById("escalate-vendor-picker-container");
	if (!container) return;

	container.replaceChildren();

	let brandsToRender = brandsList;

	if (query.trim()) {
		const q = query.toLowerCase().trim();
		brandsToRender = brandsToRender.filter(b => {
			const name = (b.name || "").toLowerCase();
			const brandName = (b.brand_name || "").toLowerCase();
			return name.includes(q) || brandName.includes(q);
		});
	} else {
		const hasOther = brandsToRender.some(b => b.name === "Other");
		const otherBrand = brandsToRender.find(b => b.name === "Other");
		let temp = brandsToRender.filter(b => b.name !== "Other");
		temp = temp.slice(0, 19);
		if (hasOther && otherBrand) {
			temp.push(otherBrand);
		}
		brandsToRender = temp;
	}

	brandsToRender.forEach((b) => {
		const tile = document.createElement("div");
		tile.className = "query-tile";
		tile.style.padding = "10px";
		tile.style.gap = "6px";
		tile.style.borderRadius = "8px";
		tile.style.borderWidth = "1.5px";

		if (selectedVendor === b.name) {
			tile.classList.add("selected");
		}

		const avatar = document.createElement("div");
		avatar.className = "query-tile-avatar";
		avatar.style.background = "var(--accent-soft)";
		avatar.style.color = "var(--accent)";
		avatar.style.display = "flex";
		avatar.style.alignItems = "center";
		avatar.style.justifyContent = "center";
		avatar.style.borderRadius = "8px";
		avatar.style.width = "32px";
		avatar.style.height = "32px";

		if (b.image) {
			avatar.innerHTML = `<img src="${b.image}" style="width:100%;height:100%;object-fit:contain;border-radius:6px;" />`;
		} else {
			avatar.textContent = (b.name || "OEM").substring(0, 3).toUpperCase();
			avatar.style.fontWeight = "bold";
			avatar.style.fontSize = "10px";
		}
		tile.appendChild(avatar);

		const nameDiv = document.createElement("div");
		nameDiv.className = "query-tile-name";
		nameDiv.style.fontSize = "12px";
		nameDiv.textContent = b.brand_name || b.name;
		tile.appendChild(nameDiv);

		tile.addEventListener("click", () => {
			container.querySelectorAll(".query-tile").forEach(t => t.classList.remove("selected"));
			tile.classList.add("selected");
			onSelectCallback(b.name);
		});

		container.appendChild(tile);
	});
};



let supportUsersPromise = null;
function getSupportUsers() {
	if (!supportUsersPromise) {
		supportUsersPromise = frappe.call({
			method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_users_with_role_query",
			args: {
				doctype: "User",
				txt: "",
				searchfield: "name",
				start: 0,
				page_len: 200,
				filters: {}
			}
		}).then((r) => {
			const rows = r.message || [];
			return rows.map((u) => ({
				name: u[1] || u[0],
				email: u[0],
				user_id: u[0],
				user_image: u[2] || "",
				designation: u[3] || ""
			}));
		});
	}
	return supportUsersPromise;
}

window.openAssignTodoModal = async function (ticketId) {
	const modal = document.getElementById("assign-todo-modal");
	if (modal) modal.style.display = "flex";

	// Reset fields
	const assignToMeChk = document.getElementById("assign-todo-me");
	const assignToGroupSel = document.getElementById("assign-todo-group");
	const searchInput = document.getElementById("assign-todo-search");
	const dateInput = document.getElementById("assign-todo-date");
	const prioritySel = document.getElementById("assign-todo-priority");
	const descInput = document.getElementById("assign-todo-description");

	if (assignToMeChk) assignToMeChk.checked = false;
	if (assignToGroupSel) assignToGroupSel.value = "";
	if (searchInput) searchInput.value = "";
	if (dateInput) dateInput.value = "";
	if (prioritySel) prioritySel.value = "Medium";
	if (descInput) descInput.value = "";

	let selectedAssignees = [];

	// Populate groups if empty
	if (assignToGroupSel && assignToGroupSel.options.length <= 1) {
		const groups = await frappe.db.get_list("User Group", { fields: ["name"], limit_page_length: 0 });
		(groups || []).forEach(g => {
			const opt = document.createElement("option");
			opt.value = g.name;
			opt.textContent = g.name;
			assignToGroupSel.appendChild(opt);
		});
	}

	// Fetch users first, then render
	const supportUsers = await getSupportUsers();

	const updateSelectedPills = () => {
		const container = document.getElementById("assign-todo-selected-container");
		const pillsContainer = document.getElementById("assign-todo-selected-pills");
		if (!container || !pillsContainer) return;

		pillsContainer.replaceChildren();

		if (!selectedAssignees.length) {
			container.style.display = "none";
			return;
		}

		container.style.display = "block";

		selectedAssignees.forEach(userId => {
			const u = supportUsers.find(user => user.user_id === userId) || { name: userId, user_id: userId };
			const fullName = u.name || u.user_id;

			const pill = document.createElement("div");
			pill.style.display = "inline-flex";
			pill.style.alignItems = "center";
			pill.style.gap = "6px";
			pill.style.background = "var(--accent-soft)";
			pill.style.border = "1px solid var(--accent)";
			pill.style.borderRadius = "16px";
			pill.style.padding = "2px 8px";
			pill.style.fontSize = "11px";
			pill.style.fontWeight = "600";
			pill.style.color = "var(--accent)";

			const txt = document.createElement("span");
			txt.textContent = fullName;
			pill.appendChild(txt);

			const removeBtn = document.createElement("span");
			removeBtn.textContent = "✕";
			removeBtn.style.cursor = "pointer";
			removeBtn.style.fontWeight = "bold";
			removeBtn.style.fontSize = "10px";
			removeBtn.style.marginLeft = "4px";
			removeBtn.addEventListener("click", () => {
				selectedAssignees = selectedAssignees.filter(id => id !== userId);
				if (userId === frappe.session.user && assignToMeChk) {
					assignToMeChk.checked = false;
				}
				if (assignToGroupSel) {
					assignToGroupSel.value = "";
				}
				performRender();
			});
			pill.appendChild(removeBtn);

			pillsContainer.appendChild(pill);
		});
	};

	const performRender = () => {
		const query = (searchInput ? searchInput.value : "").trim().toLowerCase();
		const currentAssignees = _current_ticket_details?.assignees || [];
		const unassignedUsers = supportUsers.filter(u => !currentAssignees.includes(u.user_id));

		let filtered = unassignedUsers;
		if (query) {
			filtered = unassignedUsers.filter(u => {
				const name = (u.name || "").toLowerCase();
				const userId = (u.user_id || "").toLowerCase();
				const email = (u.email || "").toLowerCase();
				return name.includes(query) || userId.includes(query) || email.includes(query);
			});
		} else {
			filtered = unassignedUsers.slice(0, 10); // Show default 10 users, remaining hidden
		}
		window.renderAssignTodoUserList(filtered, selectedAssignees, (userId, isSelected) => {
			if (isSelected) {
				if (!selectedAssignees.includes(userId)) {
					selectedAssignees.push(userId);
				}
			} else {
				selectedAssignees = selectedAssignees.filter(id => id !== userId);
			}
			updateSelectedPills();
		});

		updateSelectedPills();
	};

	performRender();

	if (searchInput) {
		$(searchInput).off("input").on("input", () => {
			performRender();
		});
	}

	// Handle "Assign To Me"
	if (assignToMeChk) {
		$(assignToMeChk).off("change").on("change", () => {
			if (assignToMeChk.checked) {
				if (assignToGroupSel) assignToGroupSel.value = "";
				selectedAssignees = [frappe.session.user];
				performRender();
			}
		});
	}

	// Handle "Assign to User Group" change
	if (assignToGroupSel) {
		$(assignToGroupSel).off("change").on("change", async () => {
			const groupVal = assignToGroupSel.value;
			if (assignToMeChk) assignToMeChk.checked = false;
			if (!groupVal) {
				selectedAssignees = [];
				performRender();
				return;
			}
			const members = await frappe.db.get_list("User Group Member", {
				parent_doctype: "User Group",
				filters: { parent: groupVal },
				fields: ["user"],
				limit_page_length: 0
			});
			selectedAssignees = (members || []).map(r => r.user).filter(Boolean);
			performRender();
		});
	}

	// Save click
	const saveBtn = document.getElementById("btn-save-assign-todo");
	if (saveBtn) {
		$(saveBtn).off("click").on("click", (e) => {
			e.preventDefault();
			const assignToMe = assignToMeChk && assignToMeChk.checked ? 1 : 0;
			const assignToUserGroup = assignToGroupSel ? assignToGroupSel.value : "";

			if (!selectedAssignees.length && !assignToMe && !assignToUserGroup) {
				frappe.msgprint("Please select at least one assignee, Assign To Me, or a User Group.");
				return;
			}

			const subjectNode = document.getElementById("d-subject");
			const issueSubject = subjectNode ? subjectNode.innerText.trim() : "";

			frappe.call({
				method: "frappe.desk.form.assign_to.add",
				args: {
					doctype: "Issue",
					name: ticketId,
					assign_to: selectedAssignees,
					assign_to_me: assignToMe,
					assign_to_user_group: assignToUserGroup || null,
					description: (descInput ? descInput.value : "") || issueSubject || "",
					date: (dateInput ? dateInput.value : "") || null,
					priority: (prioritySel ? prioritySel.value : "Medium"),
				},
				callback: (r) => {
					if (r.exc) return;
					frappe.show_alert({
						message: __("Assigned successfully"),
						indicator: "green"
					});
					window.closeAssignTodoModal();

					// Auto-update status from "Created" → "Assigned" without automatically setting working agent
					const currentStatus = _current_ticket_details && _current_ticket_details.status;
					if (currentStatus === "Created") {
						frappe.db.set_value("Issue", ticketId, "status", "Assigned")
							.then(() => {
								frappe.show_alert({
									message: __("Status updated to Assigned"),
									indicator: "blue"
								});
								loadTicketDetail(ticketId);
								loadIssueDashboardData();
							})
							.catch(() => {
								// Still refresh even if status update fails
								loadTicketDetail(ticketId);
							});
					} else {
						loadTicketDetail(ticketId);
						loadIssueDashboardData();
					}
				},
				error: () => {
					frappe.show_alert({
						message: __("Failed to assign. Please try again."),
						indicator: "red"
					});
				}
			});
		});
	}
};

window.closeAssignTodoModal = function () {
	const modal = document.getElementById("assign-todo-modal");
	if (modal) modal.style.display = "none";
};

window.renderAssignTodoUserList = function (users, selectedAssignees, onToggleCallback) {
	const container = document.getElementById("assign-todo-user-list");
	if (!container) return;

	container.replaceChildren();

	const tilesContainer = document.createElement("div");
	tilesContainer.className = "agent-tiles-container";
	tilesContainer.style.display = "grid";
	tilesContainer.style.gap = "8px";
	tilesContainer.style.padding = "4px";

	users.forEach((user) => {
		const isSelected = selectedAssignees.includes(user.user_id);

		const tile = document.createElement("div");
		tile.className = "agent-tile";
		tile.style.padding = "6px 8px";
		tile.style.gap = "8px";
		tile.style.borderRadius = "6px";
		tile.style.border = "1px solid var(--border)";
		tile.style.cursor = "pointer";
		tile.style.display = "flex";
		tile.style.alignItems = "center";

		if (isSelected) {
			tile.classList.add("selected");
			tile.style.borderColor = "var(--accent)";
			tile.style.background = "var(--accent-soft)";
		}

		const chk = document.createElement("input");
		chk.type = "checkbox";
		chk.checked = isSelected;
		chk.style.cursor = "pointer";
		chk.style.margin = "0";
		chk.style.width = "14px";
		chk.style.height = "14px";
		chk.style.accentColor = "var(--accent)";
		tile.appendChild(chk);

		const avatar = document.createElement("div");
		avatar.className = "agent-tile-avatar";
		avatar.style.width = "24px";
		avatar.style.height = "24px";
		avatar.style.fontSize = "10px";
		avatar.style.borderRadius = "50%";
		avatar.style.display = "flex";
		avatar.style.alignItems = "center";
		avatar.style.justifyContent = "center";

		const fullName = user.name || user.user_id;
		avatar.textContent = getInitials(fullName);
		avatar.style.background = getAvatarGradient(fullName);
		avatar.style.color = "#ffffff";
		tile.appendChild(avatar);

		const infoDiv = document.createElement("div");
		infoDiv.style.display = "flex";
		infoDiv.style.flexDirection = "column";
		infoDiv.style.overflow = "hidden";

		const nameSpan = document.createElement("span");
		nameSpan.style.fontSize = "12px";
		nameSpan.style.fontWeight = "600";
		nameSpan.style.whiteSpace = "nowrap";
		nameSpan.style.overflow = "hidden";
		nameSpan.style.textOverflow = "ellipsis";
		nameSpan.textContent = fullName;
		infoDiv.appendChild(nameSpan);

		const emailSpan = document.createElement("span");
		emailSpan.style.fontSize = "10px";
		emailSpan.style.color = "var(--muted)";
		emailSpan.style.whiteSpace = "nowrap";
		emailSpan.style.overflow = "hidden";
		emailSpan.style.textOverflow = "ellipsis";
		emailSpan.textContent = user.user_id;
		infoDiv.appendChild(emailSpan);

		tile.appendChild(infoDiv);

		const toggleState = () => {
			const nextState = !selectedAssignees.includes(user.user_id);
			chk.checked = nextState;
			if (nextState) {
				tile.classList.add("selected");
				tile.style.borderColor = "var(--accent)";
				tile.style.background = "var(--accent-soft)";
			} else {
				tile.classList.remove("selected");
				tile.style.borderColor = "var(--border)";
				tile.style.background = "";
			}
			onToggleCallback(user.user_id, nextState);
		};

		tile.addEventListener("click", (e) => {
			if (e.target === chk) return;
			toggleState();
		});

		chk.addEventListener("change", () => {
			onToggleCallback(user.user_id, chk.checked);
			if (chk.checked) {
				tile.classList.add("selected");
				tile.style.borderColor = "var(--accent)";
				tile.style.background = "var(--accent-soft)";
			} else {
				tile.classList.remove("selected");
				tile.style.borderColor = "var(--border)";
				tile.style.background = "";
			}
		});

		tilesContainer.appendChild(tile);
	});

	container.appendChild(tilesContainer);
};

window.openReassignAgentModal = function (currentAgent, onSaveCallback, assigneesList) {
	const modal = document.getElementById("reassign-agent-modal");
	if (modal) modal.style.display = "flex";

	const searchInput = document.getElementById("reassign-agent-search");
	if (searchInput) searchInput.value = "";

	let rawAssignees = assigneesList || _current_ticket_details?.assignees || [];
	if (typeof rawAssignees === "string") {
		try { rawAssignees = JSON.parse(rawAssignees); } catch (e) { rawAssignees = []; }
	}
	const ticketAssignees = Array.isArray(rawAssignees) ? rawAssignees.filter(Boolean) : [];

	const subEl = modal ? modal.querySelector(".custom-modal-title + div") : null;
	if (subEl) {
		if (ticketAssignees.length > 0) {
			subEl.textContent = `Choose Working Agent from assigned users (${ticketAssignees.length} assigned)`;
		} else {
			subEl.textContent = "No allocated users for this ticket";
		}
	}

	const renderWithAgents = (agents) => {
		const performRender = () => {
			const query = (searchInput ? searchInput.value : "").trim().toLowerCase();
			let filtered = agents;
			if (query) {
				filtered = agents.filter(a => {
					const name = (a[0] || "").toLowerCase();
					const fullName = (a[1] || "").toLowerCase();
					return name.includes(query) || fullName.includes(query);
				});
			} else {
				filtered = agents;
			}
			window.renderReassignAgentModal(filtered, currentAgent, onSaveCallback);
		};

		performRender();

		if (searchInput) {
			$(searchInput).off("input").on("input", () => {
				performRender();
			});
		}
	};

	// If this ticket has specific assigned users (e.g. anil, ajay), ONLY show those assigned users
	if (ticketAssignees.length > 0) {
		frappe.call({
			method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_users_basic_info",
			args: {
				users: ticketAssignees
			},
			callback: function (r) {
				const userDocs = r.message || [];
				const map = new Map();
				userDocs.forEach(u => {
					map.set(u.name, [u.name, u.full_name || u.name, u.user_image || ""]);
				});
				const agents = ticketAssignees.map(userId => {
					return map.get(userId) || [userId, userId, ""];
				});
				renderWithAgents(agents);
			}
		});
	} else {
		// If no allocated users exist, show empty working agent options
		renderWithAgents([]);
	}
};

window.closeReassignAgentModal = function () {
	const modal = document.getElementById("reassign-agent-modal");
	if (modal) modal.style.display = "none";
};

window.renderReassignAgentModal = function (agents, currentAgent, onSaveCallback) {
	const container = document.getElementById("reassign-agent-picker-container");
	if (!container) return;

	container.replaceChildren();

	if (!agents || !agents.length) {
		const emptyDiv = document.createElement("div");
		emptyDiv.style.cssText = "padding: 36px 16px; text-align: center; color: var(--muted); font-size: 13px; width: 100%; box-sizing: border-box;";
		emptyDiv.innerHTML = `
			<div style="font-weight: 600; margin-bottom: 6px; color: var(--text); font-size: 14px;">No allocated users</div>
			<div style="font-size: 12px; color: var(--muted); line-height: 1.5; max-width: 380px; margin: 0 auto;">
				This ticket currently has no allocated users.<br>
				Please add an assignment in the <strong>Assignments</strong> section first before selecting a working agent.
			</div>
		`;
		container.appendChild(emptyDiv);

		const saveBtn = document.getElementById("btn-save-reassign-agent");
		if (saveBtn) {
			$(saveBtn).off("click").on("click", (e) => {
				e.preventDefault();
				frappe.msgprint(__("No allocated user is available to set as working agent. Please assign a user first."));
			});
		}
		return;
	}

	const tilesContainer = document.createElement("div");
	tilesContainer.className = "agent-tiles-container";

	let selectedAgent = currentAgent;

	agents.forEach((agent) => {
		// agent is [name, full_name, user_image]
		const name = agent[0];
		const fullName = agent[1] || name;
		const userImage = agent[2];

		const tile = document.createElement("div");
		tile.className = "agent-tile";
		if (selectedAgent === name) {
			tile.classList.add("selected");
		}

		// Avatar element
		const avatar = document.createElement("div");
		avatar.className = "agent-tile-avatar";
		if (userImage) {
			avatar.innerHTML = `<img src="${frappe.utils.get_file_link(userImage)}" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover; display: block;" alt="avatar" />`;
			avatar.style.background = "none";
		} else {
			avatar.textContent = getInitials(fullName);
			avatar.style.background = getAvatarGradient(fullName);
			avatar.style.color = "#ffffff";
		}
		tile.appendChild(avatar);

		// Name element
		const nameDiv = document.createElement("div");
		nameDiv.className = "agent-tile-name";
		nameDiv.textContent = fullName;
		tile.appendChild(nameDiv);

		// Sub element (username / email)
		const subDiv = document.createElement("div");
		subDiv.className = "agent-tile-sub";
		subDiv.textContent = name;
		tile.appendChild(subDiv);

		tile.addEventListener("click", () => {
			tilesContainer.querySelectorAll(".agent-tile").forEach(t => t.classList.remove("selected"));
			tile.classList.add("selected");
			selectedAgent = name;
		});

		tile.addEventListener("dblclick", () => {
			selectedAgent = name;
			onSave(selectedAgent);
		});

		tilesContainer.appendChild(tile);
	});

	container.appendChild(tilesContainer);

	const saveBtn = document.getElementById("btn-save-reassign-agent");
	if (saveBtn) {
		$(saveBtn).off("click").on("click", (e) => {
			e.preventDefault();
			onSave(selectedAgent);
		});
	}

	function onSave(agentToSave) {
		if (!agentToSave) {
			frappe.msgprint("Please select an agent.");
			return;
		}
		window.closeReassignAgentModal();
		onSaveCallback(agentToSave);
	}
};

window.openDeptModal = function () {
	const modal = document.getElementById("dept-modal");
	if (modal) modal.style.display = "flex";
	window.renderDeptModal();
};

window.closeDeptModal = function () {
	const modal = document.getElementById("dept-modal");
	if (modal) modal.style.display = "none";
};

window.renderDeptModal = function () {
	const container = document.getElementById("dept-picker-container");
	if (!container) return;

	container.replaceChildren();

	const tilesContainer = document.createElement("div");
	tilesContainer.className = "dept-tiles-container";

	DEPARTMENTS.forEach((d) => {
		const tile = document.createElement("div");
		tile.className = "dept-tile";
		if (selectedDept === d.id) {
			tile.classList.add("selected");
		}

		const avatar = document.createElement("div");
		avatar.className = "dept-tile-avatar";
		avatar.style.background = d.bg;
		avatar.style.color = d.color;
		avatar.innerHTML = d.icon;
		tile.appendChild(avatar);

		const nameDiv = document.createElement("div");
		nameDiv.className = "dept-tile-name";
		nameDiv.textContent = d.name;
		tile.appendChild(nameDiv);

		tile.addEventListener("click", () => {
			window.selectDept(d.id);
			window.closeDeptModal();
		});

		tilesContainer.appendChild(tile);
	});

	container.appendChild(tilesContainer);
};

window.selectDept = function (deptId) {
	selectedDept = deptId;
	clErr(null, 'e-dept');
	upd('s-dept', selectedDept);
	window.renderSelectedDept();
	window.updateQueryTypeRequirement();
};

window.updateQueryTypeRequirement = function () {
	const isQueryTypeRequired = selectedDept === "Technical";
	const queryTypeGroup = document.getElementById("query-type-grp");
	const reqStar = document.getElementById("query-type-req");
	const catSelect = document.getElementById("f-cat");

	if (queryTypeGroup) {
		queryTypeGroup.style.display = isQueryTypeRequired ? "" : "none";
	}

	if (reqStar) {
		reqStar.style.display = isQueryTypeRequired ? "inline" : "none";
	}

	if (!isQueryTypeRequired && catSelect) {
		catSelect.value = "";
		$(catSelect).trigger("change");
		clErr(null, "e-cat");
	}

	// Active Subscription Picker
	const subGroup = document.getElementById("sub-grp");
	const subReqStar = document.getElementById("sub-req");

	if (subGroup) {
		subGroup.style.display = (isQueryTypeRequired && selectedCustomer) ? "block" : "none";
	}

	if (subReqStar) {
		subReqStar.style.display = isQueryTypeRequired ? "inline" : "none";
	}

	if (!isQueryTypeRequired) {
		activeSub = null;
		clErr(null, "e-sub");
		upd("s-sub", "—");
		$("#f-subscription").val("");
	}
	window.renderSelectedSubscription();

	window.renderSelectedQueryType();
};

window.renderSelectedDept = function () {
	const card = document.getElementById("selected-dept-card");
	if (!card) return;

	card.replaceChildren();

	if (!selectedDept) {
		card.classList.add("placeholder-state");
		card.style.borderStyle = "dashed";

		const leftWrap = document.createElement("div");
		leftWrap.className = "smc-left";

		const ico = document.createElement("div");
		ico.className = "smc-ico";
		ico.style.background = "var(--surface-3)";
		ico.style.color = "var(--muted-2)";
		ico.style.borderRadius = "10px";
		ico.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>';
		leftWrap.appendChild(ico);

		const info = document.createElement("div");
		info.className = "smc-info";

		const name = document.createElement("div");
		name.className = "smc-title";
		name.style.color = "var(--muted-2)";
		name.textContent = "Select Department";
		info.appendChild(name);

		const sub = document.createElement("div");
		sub.className = "smc-sub";
		sub.textContent = "Choose a department to route this ticket to";
		info.appendChild(sub);

		leftWrap.appendChild(info);
		card.appendChild(leftWrap);
		return;
	}

	card.classList.remove("placeholder-state");
	card.style.borderStyle = "solid";

	const d = DEPARTMENTS.find(dept => dept.id === selectedDept) || DEPARTMENTS[5];

	const leftWrap = document.createElement("div");
	leftWrap.className = "smc-left";

	const ico = document.createElement("div");
	ico.className = "smc-ico";
	ico.style.background = d.bg;
	ico.style.color = d.color;
	ico.innerHTML = d.icon;
	leftWrap.appendChild(ico);

	const info = document.createElement("div");
	info.className = "smc-info";

	const name = document.createElement("div");
	name.className = "smc-title";
	name.style.color = "var(--accent)";
	name.textContent = d.id === "Technical" ? "Technical" : (d.id === "Accounts Team & Billing" ? "Accounts & Billing" : d.name);
	info.appendChild(name);

	leftWrap.appendChild(info);
	card.appendChild(leftWrap);

	// Add stylized radio dot on the right
	const radioChk = document.createElement("div");
	radioChk.className = "smc-radio-chk";
	const radioDot = document.createElement("div");
	radioDot.className = "smc-radio-dot";
	radioChk.appendChild(radioDot);
	card.appendChild(radioChk);
	if (typeof window.renderEscalateSidebar === "function") {
		window.renderEscalateSidebar();
	}
};

window.selPrio = function (el, p) {
	document.querySelectorAll('.prio-card').forEach(c => c.classList.remove('sel'));
	el.classList.add('sel');
	selectedPriority = p;

	const slaM = { 'Low': '24h', 'Medium': '8h', 'High': '4h', 'Critical': '2h' };
	upd('s-prio', p + ' · SLA ' + slaM[p]);

	// Highlight matching SLA reference row immediately
	const prioLow = p.toLowerCase();
	document.querySelectorAll('.sla-r').forEach(row => {
		const rowPrio = (row.dataset.priority || '').toLowerCase();
		row.classList.toggle('active', rowPrio === prioLow);
	});
};

// OEM Escalation handlers
window.togOEM = function () {
	oemOpen = !oemOpen;
	document.getElementById('oem-tog').classList.toggle('on', oemOpen);
	document.getElementById('oem-body').classList.toggle('open', oemOpen);
	document.getElementById('s-oem-blk').style.display = oemOpen ? 'block' : 'none';
};

let activeBrands = [];

const DEFAULT_BRANDS = [
	{ name: "Dell", brand_name: "Dell Technologies", image: "" },
	{ name: "Cisco", brand_name: "Cisco Systems", image: "" },
	{ name: "Microsoft", brand_name: "Microsoft", image: "" },
	{ name: "HP", brand_name: "HP / HPE", image: "" },
	{ name: "Fortinet", brand_name: "Fortinet", image: "" },
	{ name: "Other", brand_name: "Other Vendor", image: "" }
];

window.fetchBrandsList = function () {
	frappe.call({
		method: "frappe.client.get_list",
		args: {
			doctype: "Brand",
			fields: ["name", "image"],
			page_length: 500,
			limit_page_length: 500
		},
		callback: function (r) {
			if (r.message && Array.isArray(r.message)) {
				activeBrands = r.message.map(brand => ({
					name: brand.name,
					brand_name: brand.name,
					image: brand.image || ""
				}));
				if (!activeBrands.some(b => b.name === "Other")) {
					activeBrands.push({ name: "Other", brand_name: "Other Vendor", image: "" });
				}
			} else {
				activeBrands = DEFAULT_BRANDS;
			}
			window.renderSelectedVendor();
			window.renderSelectedVendorPartner();
		}
	});
};

window.openVendorModal = function () {
	const searchInp = document.getElementById("vendor-search-input");
	if (searchInp) searchInp.value = "";
	const modal = document.getElementById("vendor-modal");
	if (modal) modal.style.display = "flex";
	window.renderVendorModal();
};

window.closeVendorModal = function () {
	const modal = document.getElementById("vendor-modal");
	if (modal) modal.style.display = "none";
};

window.filterVendors = function (query) {
	window.renderVendorModal(query);
};

window.renderVendorModal = function (query = "") {
	const container = document.getElementById("vendor-picker-container");
	if (!container) return;

	container.replaceChildren();

	const tilesContainer = document.createElement("div");
	tilesContainer.className = "query-tiles-container";

	let brandsToRender = activeBrands.length ? activeBrands : DEFAULT_BRANDS;

	if (query.trim()) {
		const q = query.toLowerCase().trim();
		brandsToRender = brandsToRender.filter(b =>
			(b.brand_name && b.brand_name.toLowerCase().includes(q)) ||
			(b.name && b.name.toLowerCase().includes(q))
		);
	}

	brandsToRender.forEach((b) => {
		const tile = document.createElement("div");
		tile.className = "query-tile";
		if (selectedVendorName === b.name) {
			tile.classList.add("selected");
		}

		const avatar = document.createElement("div");
		avatar.className = "query-tile-avatar";
		avatar.style.background = "var(--accent-soft)";
		avatar.style.color = "var(--accent)";
		avatar.style.display = "flex";
		avatar.style.alignItems = "center";
		avatar.style.justifyContent = "center";
		avatar.style.borderRadius = "10px";
		avatar.style.width = "40px";
		avatar.style.height = "40px";

		if (b.image) {
			avatar.innerHTML = `<img src="${b.image}" style="width:100%;height:100%;object-fit:contain;border-radius:8px;" />`;
		} else {
			avatar.textContent = (b.name || "OEM").substring(0, 4).toUpperCase();
			avatar.style.fontWeight = "bold";
			avatar.style.fontSize = "11px";
		}
		tile.appendChild(avatar);

		const nameDiv = document.createElement("div");
		nameDiv.className = "query-tile-name";
		nameDiv.textContent = b.brand_name || b.name;
		tile.appendChild(nameDiv);

		const subDiv = document.createElement("div");
		subDiv.className = "query-tile-sub";
		subDiv.textContent = b.name === "Other" ? "Specify custom name below" : "Partner / OEM Support";
		tile.appendChild(subDiv);

		tile.addEventListener("click", () => {
			window.selectVendor(b.name);
			window.closeVendorModal();
		});

		tilesContainer.appendChild(tile);
	});

	container.appendChild(tilesContainer);
};

window.selectVendor = function (vendorId) {
	selectedVendorName = vendorId;

	// Handle "Other" vendor row display
	const otherVendRow = document.getElementById('other-vend-row');
	if (otherVendRow) {
		otherVendRow.style.display = vendorId === 'Other' ? 'flex' : 'none';
	}

	const finalVend = vendorId === 'Other' ? (document.getElementById('f-othervend').value || 'Other Vendor') : vendorId;
	upd('s-vend', finalVend);

	window.renderSelectedVendor();

	if (vendorId && vendorId !== 'Other') {
		window.autoSelectVendorPartner(vendorId);
	} else {
		window.clearVendorPartner();
	}
};

let cachedSuppliers = [];

window.openVendorPartnerModal = function () {
	const searchInp = document.getElementById("vendor-partner-search-input");
	if (searchInp) searchInp.value = "";
	const modal = document.getElementById("vendor-partner-modal");
	if (modal) modal.style.display = "flex";

	frappe.call({
		method: "frappe.client.get_list",
		args: {
			doctype: "Supplier",
			fields: ["name", "supplier_name", "supplier_group"],
			limit_page_length: 200
		},
		callback: function (r) {
			cachedSuppliers = r.message || [];
			window.renderVendorPartnerModal(cachedSuppliers);
		}
	});
};

window.closeVendorPartnerModal = function () {
	const modal = document.getElementById("vendor-partner-modal");
	if (modal) modal.style.display = "none";
};

window.filterVendorPartners = function (query) {
	window.renderVendorPartnerModal(cachedSuppliers, query);
};

window.renderVendorPartnerModal = function (suppliersList, query = "") {
	const container = document.getElementById("vendor-partner-picker-container");
	if (!container) return;

	container.replaceChildren();

	const tilesContainer = document.createElement("div");
	tilesContainer.className = "query-tiles-container";

	let suppliersToRender = suppliersList;
	if (query.trim()) {
		const q = query.toLowerCase().trim();
		suppliersToRender = suppliersToRender.filter(s =>
			(s.supplier_name && s.supplier_name.toLowerCase().includes(q)) ||
			(s.name && s.name.toLowerCase().includes(q))
		);
	} else {
		suppliersToRender = suppliersToRender.slice(0, 20);
	}

	suppliersToRender.forEach((s) => {
		const tile = document.createElement("div");
		tile.className = "query-tile";
		if (selectedVendorPartner === s.name) {
			tile.classList.add("selected");
		}

		const avatar = document.createElement("div");
		avatar.className = "query-tile-avatar";
		avatar.style.background = getAvatarGradient(s.supplier_name || s.name);
		avatar.style.color = "#ffffff";
		avatar.style.display = "flex";
		avatar.style.alignItems = "center";
		avatar.style.justifyContent = "center";
		avatar.style.borderRadius = "10px";
		avatar.style.width = "40px";
		avatar.style.height = "40px";
		avatar.textContent = (s.supplier_name || s.name || "?").charAt(0).toUpperCase();
		avatar.style.fontWeight = "bold";
		tile.appendChild(avatar);

		const nameDiv = document.createElement("div");
		nameDiv.className = "query-tile-name";
		nameDiv.textContent = s.supplier_name || s.name;
		tile.appendChild(nameDiv);

		const subDiv = document.createElement("div");
		subDiv.className = "query-tile-sub";
		subDiv.textContent = s.supplier_group || "Supplier Partner";
		tile.appendChild(subDiv);

		tile.addEventListener("click", () => {
			window.pickVendorPartner(s.name, s.supplier_name || s.name);
			window.closeVendorPartnerModal();
		});

		tilesContainer.appendChild(tile);
	});

	container.appendChild(tilesContainer);
};

window.pickVendorPartner = function (supplierId, supplierName) {
	selectedVendorPartner = supplierId;

	// Update summary sidebar
	upd('s-vp', supplierName || supplierId);
	const vpRow = document.getElementById('s-vp-row');
	if (vpRow) vpRow.style.display = 'flex';

	window.renderSelectedVendorPartner();
};

window.clearVendorPartner = function () {
	selectedVendorPartner = "";

	// Update summary sidebar
	upd('s-vp', '—');
	const vpRow = document.getElementById('s-vp-row');
	if (vpRow) vpRow.style.display = 'none';

	window.renderSelectedVendorPartner();
};

let cachedEscalateSuppliers = [];

window.openEscalateVendorPartnerModal = function () {
	const searchInp = document.getElementById("escalate-vendor-partner-search-input");
	if (searchInp) searchInp.value = "";
	const modal = document.getElementById("escalate-vendor-partner-modal");
	if (modal) modal.style.display = "flex";

	frappe.call({
		method: "frappe.client.get_list",
		args: {
			doctype: "Supplier",
			fields: ["name", "supplier_name", "supplier_group"],
			limit_page_length: 200
		},
		callback: function (r) {
			cachedEscalateSuppliers = r.message || [];
			window.renderEscalateVendorPartnerModal(cachedEscalateSuppliers);
		}
	});
};

window.closeEscalateVendorPartnerModal = function () {
	const modal = document.getElementById("escalate-vendor-partner-modal");
	if (modal) modal.style.display = "none";
};

window.filterEscalateVendorPartners = function (query) {
	window.renderEscalateVendorPartnerModal(cachedEscalateSuppliers, query);
};

window.renderEscalateVendorPartnerModal = function (suppliersList, query = "") {
	const container = document.getElementById("escalate-vendor-partner-picker-container");
	if (!container) return;

	container.replaceChildren();

	const tilesContainer = document.createElement("div");
	tilesContainer.className = "query-tiles-container";

	let suppliersToRender = suppliersList;
	if (query.trim()) {
		const q = query.toLowerCase().trim();
		suppliersToRender = suppliersToRender.filter(s =>
			(s.supplier_name && s.supplier_name.toLowerCase().includes(q)) ||
			(s.name && s.name.toLowerCase().includes(q))
		);
	} else {
		suppliersToRender = suppliersToRender.slice(0, 20);
	}

	suppliersToRender.forEach((s) => {
		const tile = document.createElement("div");
		tile.className = "query-tile";
		if (escalateSelectedVendorPartner === s.name) {
			tile.classList.add("selected");
		}

		const avatar = document.createElement("div");
		avatar.className = "query-tile-avatar";
		avatar.style.background = getAvatarGradient(s.supplier_name || s.name);
		avatar.style.color = "#ffffff";
		avatar.style.display = "flex";
		avatar.style.alignItems = "center";
		avatar.style.justifyContent = "center";
		avatar.style.borderRadius = "10px";
		avatar.style.width = "40px";
		avatar.style.height = "40px";
		avatar.textContent = (s.supplier_name || s.name || "?").charAt(0).toUpperCase();
		avatar.style.fontWeight = "bold";
		tile.appendChild(avatar);

		const nameDiv = document.createElement("div");
		nameDiv.className = "query-tile-name";
		nameDiv.textContent = s.supplier_name || s.name;
		tile.appendChild(nameDiv);

		const subDiv = document.createElement("div");
		subDiv.className = "query-tile-sub";
		subDiv.textContent = s.supplier_group || "Supplier Partner";
		tile.appendChild(subDiv);

		tile.addEventListener("click", () => {
			escalateSelectedVendorPartner = s.name;
			window.renderSelectedVendorPartnerForEscalate();
			window.closeEscalateVendorPartnerModal();
		});

		tilesContainer.appendChild(tile);
	});

	container.appendChild(tilesContainer);
};

window.autoSelectEscalateVendorPartner = function (brandName) {
	if (!brandName || brandName === 'Other') return;

	frappe.call({
		method: "frappe.client.get_list",
		args: {
			doctype: "Supplier",
			fields: ["name", "supplier_name"],
			or_filters: [
				["name", "like", `%${brandName}%`],
				["supplier_name", "like", `%${brandName}%`]
			],
			limit_page_length: 1
		},
		callback: function (r) {
			const items = r.message || [];
			if (items.length > 0) {
				const match = items[0];
				escalateSelectedVendorPartner = match.name;
				window.renderSelectedVendorPartnerForEscalate();
			} else {
				window.clearEscalateVendorPartner();
			}
		}
	});
};

window.clearEscalateVendorPartner = function () {
	escalateSelectedVendorPartner = "";
	window.renderSelectedVendorPartnerForEscalate();
};

window.autoSelectVendorPartner = function (brandName) {
	if (!brandName || brandName === 'Other') return;

	frappe.call({
		method: "frappe.client.get_list",
		args: {
			doctype: "Supplier",
			fields: ["name", "supplier_name"],
			or_filters: [
				["name", "like", `%${brandName}%`],
				["supplier_name", "like", `%${brandName}%`]
			],
			limit_page_length: 1
		},
		callback: function (r) {
			const items = r.message || [];
			if (items.length > 0) {
				const match = items[0];
				window.pickVendorPartner(match.name, match.supplier_name || match.name);
			} else {
				window.clearVendorPartner();
			}
		}
	});
};

window.renderSelectedVendorPartner = function () {
	const card = document.getElementById("selected-vendor-partner-card");
	if (!card) return;

	card.replaceChildren();

	if (!selectedVendorPartner) {
		card.classList.add("placeholder-state");
		card.style.borderStyle = "dashed";

		const leftWrap = document.createElement("div");
		leftWrap.className = "smc-left";

		const ico = document.createElement("div");
		ico.className = "smc-ico";
		ico.style.background = "var(--surface-3)";
		ico.style.color = "var(--muted-2)";
		ico.style.borderRadius = "10px";
		ico.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>';
		leftWrap.appendChild(ico);

		const info = document.createElement("div");
		info.className = "smc-info";

		const name = document.createElement("div");
		name.className = "smc-title";
		name.style.color = "var(--muted-2)";
		name.textContent = "Select Vendor Partner";
		info.appendChild(name);

		const sub = document.createElement("div");
		sub.className = "smc-sub";
		sub.textContent = "Choose a supplier partner";
		info.appendChild(sub);

		leftWrap.appendChild(info);
		card.appendChild(leftWrap);
		return;
	}

	card.classList.remove("placeholder-state");
	card.style.borderStyle = "solid";

	const leftWrap = document.createElement("div");
	leftWrap.className = "smc-left";

	const ico = document.createElement("div");
	ico.className = "smc-ico";
	ico.style.background = getAvatarGradient(selectedVendorPartner);
	ico.style.color = "#ffffff";
	ico.style.display = "flex";
	ico.style.alignItems = "center";
	ico.style.justifyContent = "center";
	ico.style.borderRadius = "10px";
	ico.style.width = "40px";
	ico.style.height = "40px";
	ico.textContent = (selectedVendorPartner || "?").charAt(0).toUpperCase();
	ico.style.fontWeight = "bold";
	leftWrap.appendChild(ico);

	const info = document.createElement("div");
	info.className = "smc-info";

	const name = document.createElement("div");
	name.className = "smc-title";
	name.style.color = "var(--accent)";
	name.textContent = selectedVendorPartner;
	info.appendChild(name);

	const sub = document.createElement("div");
	sub.className = "smc-sub";
	sub.style.color = "var(--muted)";
	sub.textContent = "Supplier Partner";
	info.appendChild(sub);

	leftWrap.appendChild(info);
	card.appendChild(leftWrap);

	const radioChk = document.createElement("div");
	radioChk.className = "smc-radio-chk";
	const radioDot = document.createElement("div");
	radioDot.className = "smc-radio-dot";
	radioChk.appendChild(radioDot);
	card.appendChild(radioChk);
	if (typeof window.renderEscalateSidebar === "function") {
		window.renderEscalateSidebar();
	}
};

window.openEscalateVendorBrandModal = function () {
	const searchInp = document.getElementById("escalate-vendor-search");
	if (searchInp) searchInp.value = "";
	const modal = document.getElementById("escalate-vendor-brand-modal");
	if (modal) modal.style.display = "flex";
	window.renderEscalateVendorBrandModal();
};

window.closeEscalateVendorBrandModal = function () {
	const modal = document.getElementById("escalate-vendor-brand-modal");
	if (modal) modal.style.display = "none";
};

window.filterEscalateVendorBrands = function (query) {
	window.renderEscalateVendorBrandModal(query);
};

window.renderEscalateVendorBrandModal = function (query = "") {
	const container = document.getElementById("escalate-vendor-picker-container");
	if (!container) return;

	container.replaceChildren();

	const tilesContainer = document.createElement("div");
	tilesContainer.className = "query-tiles-container";

	let currentBrandsList = activeBrands.length ? activeBrands.filter(b => b.name !== "Other") : DEFAULT_BRANDS.filter(b => b.name !== "Other");

	let brandsToRender = currentBrandsList;

	if (query.trim()) {
		const q = query.toLowerCase().trim();
		brandsToRender = brandsToRender.filter(b => {
			const name = (b.name || "").toLowerCase();
			const brandName = (b.brand_name || "").toLowerCase();
			return name.includes(q) || brandName.includes(q);
		});
	} else {
		brandsToRender = brandsToRender.slice(0, 20);
	}

	brandsToRender.forEach((b) => {
		const tile = document.createElement("div");
		tile.className = "query-tile";
		tile.style.padding = "10px";
		tile.style.gap = "6px";
		tile.style.borderRadius = "8px";
		tile.style.borderWidth = "1.5px";

		if (escalateSelectedVendor === b.name) {
			tile.classList.add("selected");
		}

		const avatar = document.createElement("div");
		avatar.className = "query-tile-avatar";
		avatar.style.background = "var(--accent-soft)";
		avatar.style.color = "var(--accent)";
		avatar.style.display = "flex";
		avatar.style.alignItems = "center";
		avatar.style.justifyContent = "center";
		avatar.style.borderRadius = "8px";
		avatar.style.width = "32px";
		avatar.style.height = "32px";

		if (b.image) {
			avatar.innerHTML = `<img src="${b.image}" style="width:100%;height:100%;object-fit:contain;border-radius:6px;" />`;
		} else {
			avatar.textContent = (b.name || "OEM").substring(0, 3).toUpperCase();
			avatar.style.fontWeight = "bold";
			avatar.style.fontSize = "10px";
		}
		tile.appendChild(avatar);

		const nameDiv = document.createElement("div");
		nameDiv.className = "query-tile-name";
		nameDiv.style.fontSize = "12px";
		nameDiv.textContent = b.brand_name || b.name;
		tile.appendChild(nameDiv);

		tile.addEventListener("click", () => {
			escalateSelectedVendor = b.name;
			window.renderSelectedVendorForEscalate();
			window.closeEscalateVendorBrandModal();

			if (escalateSelectedVendor) {
				window.autoSelectEscalateVendorPartner(escalateSelectedVendor);
			} else {
				window.clearEscalateVendorPartner();
			}
		});

		tilesContainer.appendChild(tile);
	});

	container.appendChild(tilesContainer);
};

window.renderSelectedVendorForEscalate = function () {
	const card = document.getElementById("escalate-selected-vendor-card");
	if (!card) return;

	card.replaceChildren();

	if (!escalateSelectedVendor) {
		card.classList.add("placeholder-state");
		card.style.borderStyle = "dashed";

		const leftWrap = document.createElement("div");
		leftWrap.className = "smc-left";

		const ico = document.createElement("div");
		ico.className = "smc-ico";
		ico.style.background = "var(--surface-3)";
		ico.style.color = "var(--muted-2)";
		ico.style.borderRadius = "10px";
		ico.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>';
		leftWrap.appendChild(ico);

		const info = document.createElement("div");
		info.className = "smc-info";

		const name = document.createElement("div");
		name.className = "smc-title";
		name.style.color = "var(--muted-2)";
		name.textContent = "Select Vendor / OEM";
		info.appendChild(name);

		const sub = document.createElement("div");
		sub.className = "smc-sub";
		sub.textContent = "Choose the OEM / Vendor brand";
		info.appendChild(sub);

		leftWrap.appendChild(info);
		card.appendChild(leftWrap);
		return;
	}

	card.classList.remove("placeholder-state");
	card.style.borderStyle = "solid";

	const leftWrap = document.createElement("div");
	leftWrap.className = "smc-left";

	const ico = document.createElement("div");
	ico.className = "smc-ico";
	ico.style.background = "var(--orange-bg)";
	ico.style.color = "var(--orange)";
	ico.style.display = "flex";
	ico.style.alignItems = "center";
	ico.style.justifyContent = "center";
	ico.style.borderRadius = "10px";
	ico.style.width = "40px";
	ico.style.height = "40px";

	// Find brand details
	const brandsToRender = activeBrands.length ? activeBrands : DEFAULT_BRANDS;
	const b = brandsToRender.find(brand => brand.name === escalateSelectedVendor) || { name: escalateSelectedVendor, brand_name: escalateSelectedVendor };

	if (b.image) {
		ico.innerHTML = `<img src="${b.image}" style="width:100%;height:100%;object-fit:contain;border-radius:8px;" />`;
	} else {
		ico.textContent = (b.name || "OEM").substring(0, 4).toUpperCase();
		ico.style.fontWeight = "bold";
		ico.style.fontSize = "10px";
	}
	leftWrap.appendChild(ico);

	const info = document.createElement("div");
	info.className = "smc-info";

	const name = document.createElement("div");
	name.className = "smc-title";
	name.style.color = "var(--accent)";
	name.textContent = b.brand_name || b.name;
	info.appendChild(name);

	const sub = document.createElement("div");
	sub.className = "smc-sub";
	sub.style.color = "var(--muted)";
	sub.textContent = "Partner / OEM Support";
	info.appendChild(sub);

	leftWrap.appendChild(info);
	card.appendChild(leftWrap);

	const radioChk = document.createElement("div");
	radioChk.className = "smc-radio-chk";
	const radioDot = document.createElement("div");
	radioDot.className = "smc-radio-dot";
	radioChk.appendChild(radioDot);
	card.appendChild(radioChk);
	if (typeof window.renderEscalateSidebar === "function") {
		window.renderEscalateSidebar();
	}
};

window.renderSelectedVendorPartnerForEscalate = function () {
	const card = document.getElementById("escalate-selected-vendor-partner-card");
	if (!card) return;

	card.replaceChildren();

	if (!escalateSelectedVendorPartner) {
		card.classList.add("placeholder-state");
		card.style.borderStyle = "dashed";

		const leftWrap = document.createElement("div");
		leftWrap.className = "smc-left";

		const ico = document.createElement("div");
		ico.className = "smc-ico";
		ico.style.background = "var(--surface-3)";
		ico.style.color = "var(--muted-2)";
		ico.style.borderRadius = "10px";
		ico.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>';
		leftWrap.appendChild(ico);

		const info = document.createElement("div");
		info.className = "smc-info";

		const name = document.createElement("div");
		name.className = "smc-title";
		name.style.color = "var(--muted-2)";
		name.textContent = "Select Vendor Partner";
		info.appendChild(name);

		const sub = document.createElement("div");
		sub.className = "smc-sub";
		sub.textContent = "Choose a supplier partner";
		info.appendChild(sub);

		leftWrap.appendChild(info);
		card.appendChild(leftWrap);
		return;
	}

	card.classList.remove("placeholder-state");
	card.style.borderStyle = "solid";

	const leftWrap = document.createElement("div");
	leftWrap.className = "smc-left";

	const ico = document.createElement("div");
	ico.className = "smc-ico";

	const cleanPartner = typeof frappe !== "undefined" && frappe.utils && frappe.utils.escape_html ?
		frappe.utils.escape_html(escalateSelectedVendorPartner) : escalateSelectedVendorPartner;

	ico.style.background = getAvatarGradient(cleanPartner);
	ico.style.color = "#ffffff";
	ico.style.display = "flex";
	ico.style.alignItems = "center";
	ico.style.justifyContent = "center";
	ico.style.borderRadius = "10px";
	ico.style.width = "40px";
	ico.style.height = "40px";
	ico.textContent = (cleanPartner || "?").charAt(0).toUpperCase();
	ico.style.fontWeight = "bold";
	leftWrap.appendChild(ico);

	const info = document.createElement("div");
	info.className = "smc-info";

	const name = document.createElement("div");
	name.className = "smc-title";
	name.style.color = "var(--accent)";
	name.textContent = cleanPartner;
	info.appendChild(name);

	const sub = document.createElement("div");
	sub.className = "smc-sub";
	sub.style.color = "var(--muted)";
	sub.textContent = "Supplier Partner";
	info.appendChild(sub);

	leftWrap.appendChild(info);
	card.appendChild(leftWrap);

	const radioChk = document.createElement("div");
	radioChk.className = "smc-radio-chk";
	const radioDot = document.createElement("div");
	radioDot.className = "smc-radio-dot";
	radioChk.appendChild(radioDot);
	card.appendChild(radioChk);
	if (typeof window.renderEscalateSidebar === "function") {
		window.renderEscalateSidebar();
	}
};

let escalateSupplierContactsList = [];

function loadEscalateSupplierContacts() {
	if (!escalateSelectedVendorPartner) {
		escalateSupplierContactsList = [];
		return;
	}

	frappe.call({
		method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_supplier_contacts",
		args: { supplier_name: escalateSelectedVendorPartner },
		callback: function (r) {
			escalateSupplierContactsList = r.message || [];
		}
	});
}
window.loadEscalateSupplierContacts = loadEscalateSupplierContacts;

function ensureOnePoc() {
	if (escalateContacts.length === 0) return;
	const hasPoc = escalateContacts.some(c => c.is_poc === 1 || c.is_poc === true);
	if (!hasPoc) {
		escalateContacts[0].is_poc = 1;
	}
}

function renderEscalateContacts() {
	const container = document.getElementById("escalate-contacts-list-container");
	if (!container) return;

	ensureOnePoc();

	container.replaceChildren();

	if (escalateContacts.length === 0) {
		const placeholder = document.createElement("div");
		placeholder.style.cssText = "border: 2px dashed rgba(0,0,0,0.12); border-radius: 12px; padding: 24px; text-align: center; color: #9ca3af; font-size: 13px; font-weight: 500;";
		placeholder.innerHTML = `
			<i class="fa fa-user-plus" style="font-size:24px;display:block;margin-bottom:8px;color:#d1d5db;"></i>
			No contacts added yet. Click "Add Contact" to add a contact person.
		`;
		container.appendChild(placeholder);
		return;
	}

	escalateContacts.forEach((contact, idx) => {
		const displayName = contact.contact_person_name || "Unnamed Contact";
		const av = displayName.substring(0, 1).toUpperCase();
		const colors = ["#3b7ef8", "#16a34a", "#d97706", "#7c3aed", "#dc2626", "#0891b2"];
		const color = colors[idx % colors.length];
		const email = contact.email_id || "";
		const phone = contact.contact_number || "";
		const isPoc = contact.is_poc === 1 || contact.is_poc === true;

		const card = document.createElement("div");
		card.className = "tl-con-card tl-con-card-hover";
		card.style.cssText = "background:#fff;border:1px solid rgba(0,0,0,0.09);border-radius:14px;padding:14px 16px;display:flex;align-items:center;gap:14px;box-shadow:0 1px 6px rgba(0,0,0,0.06);position:relative;margin-bottom:8px;";

		if (contact.is_editing) {
			card.innerHTML = `
				<div style="width: 100%; display: flex; flex-direction: column; gap: 8px;">
					<div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border); padding-bottom: 6px; margin-bottom: 4px;">
						<span style="font-weight: 700; font-size: 12px; color: var(--text);">Edit Contact #${idx + 1}</span>
						<div style="display: flex; gap: 8px;">
							<button type="button" class="btn btn-sm btn-ghost btn-save-contact-edit" data-idx="${idx}" style="padding:2px 6px;font-size:11px;font-weight:700;color:var(--success, #22c55e);border:none;background:none;cursor:pointer;">✓ Save</button>
							<button type="button" class="btn btn-sm btn-ghost text-muted btn-cancel-contact-edit" data-idx="${idx}" style="padding:2px 6px;font-size:11px;font-weight:600;border:none;background:none;cursor:pointer;">Cancel</button>
						</div>
					</div>
					<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
						<div class="fg" style="margin-bottom: 0;">
							<label class="flabel" style="font-size: 11px; font-weight: 600; margin-bottom: 2px; display: block;">Name</label>
							<input type="text" class="fi inline-contact-name" data-idx="${idx}" placeholder="Contact name" style="height: 30px; font-size: 12px;" value="${escapeHtml(displayName)}" />
						</div>
						<div class="fg" style="margin-bottom: 0;">
							<label class="flabel" style="font-size: 11px; font-weight: 600; margin-bottom: 2px; display: block;">Email ID</label>
							<input type="email" class="fi inline-contact-email" data-idx="${idx}" placeholder="email@vendor.com" style="height: 30px; font-size: 12px;" value="${escapeHtml(email)}" />
						</div>
					</div>
					<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; align-items: end;">
						<div class="fg" style="margin-bottom: 0;">
							<label class="flabel" style="font-size: 11px; font-weight: 600; margin-bottom: 2px; display: block;">Contact Number</label>
							<input type="text" class="fi inline-contact-phone" data-idx="${idx}" placeholder="Contact number" style="height: 30px; font-size: 12px;" value="${escapeHtml(phone)}" />
						</div>
						<div style="display: flex; align-items: center; gap: 8px; height: 30px;">
							<input type="checkbox" class="contact-poc-checkbox" data-idx="${idx}" id="esc-inline-poc-${idx}" ${isPoc ? 'checked' : ''} style="margin: 0; cursor: pointer; width: 14px; height: 14px;" />
							<label class="flabel" for="esc-inline-poc-${idx}" style="margin-bottom: 0; cursor: pointer; user-select: none; font-size: 11px; font-weight: 600; color: var(--text);">Point of Contact</label>
						</div>
					</div>
				</div>
			`;
		} else {
			card.innerHTML = `
				<!-- Avatar -->
				<div style="width:40px;height:40px;border-radius:50%;background:${color}1a;border:2px solid ${color}33;
						display:flex;align-items:center;justify-content:center;font-family:'DM Sans',sans-serif;
						font-size:15px;font-weight:700;color:${color};flex-shrink:0;">${av}</div>
				<!-- Details -->
				<div style="flex:1;min-width:0;text-align:left;">
					<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
						<span style="font-weight:700;font-size:13.5px;color:#1f2937;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:180px;">${escapeHtml(displayName)}</span>
						${isPoc ? `<span class="badge" style="background:var(--success-bg, #f0fdf4);color:var(--success, #22c55e);font-size:9.5px;font-weight:700;padding:2px 6px;border-radius:12px;border:1px solid rgba(34,197,94,0.2);">POC</span>` : ''}
					</div>
					${email ? `
					<div style="display:flex;align-items:center;gap:6px;margin-top:4px;font-size:11.5px;color:#3b7ef8;word-break:break-all;">
						<i class="fa fa-envelope" style="font-size:11px;color:#9ca3af;flex-shrink:0;"></i>
						<span>${escapeHtml(email)}</span>
					</div>` : ''}
					${phone ? `
					<div style="display:flex;align-items:center;gap:6px;margin-top:3px;font-size:11.5px;color:#374151;word-break:break-all;">
						<i class="fa fa-phone" style="font-size:11px;color:#9ca3af;flex-shrink:0;"></i>
						<span>${escapeHtml(phone)}</span>
					</div>` : ''}
				</div>
				<!-- Actions -->
				<div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end;flex-shrink:0;">
					<div style="display:flex;gap:8px;align-items:center;">
						<button type="button" class="btn btn-sm btn-ghost btn-edit-contact" data-idx="${idx}" style="padding:2px 6px;border:none;background:none;cursor:pointer;font-size:13px;color:var(--accent);" title="Edit"><i class="fa fa-edit"></i></button>
						<button type="button" class="btn btn-sm btn-ghost text-danger btn-delete-contact" data-idx="${idx}" style="padding:2px 6px;border:none;background:none;cursor:pointer;font-size:13px;color:var(--danger);" title="Remove"><i class="fa fa-trash"></i></button>
					</div>
					<label style="display:flex;align-items:center;gap:4px;font-size:11px;font-weight:600;cursor:pointer;margin:0;color:var(--text);">
						<input type="checkbox" class="contact-poc-checkbox" data-idx="${idx}" ${isPoc ? 'checked' : ''} style="margin:0;cursor:pointer;width:14px;height:14px;" />
						POC
					</label>
				</div>
			`;
		}
		container.appendChild(card);
	});
}
window.renderEscalateContacts = renderEscalateContacts;

// Bind events for the Escalation Contacts list
$(document)
	.off("input", "#escalate-contacts-list-container .inline-contact-name")
	.on("input", "#escalate-contacts-list-container .inline-contact-name", function () {
		const idx = parseInt($(this).data("idx"), 10);
		if (escalateContacts[idx]) {
			escalateContacts[idx].contact_person_name = $(this).val();
		}
	});

$(document)
	.off("input", "#escalate-contacts-list-container .inline-contact-email")
	.on("input", "#escalate-contacts-list-container .inline-contact-email", function () {
		const idx = parseInt($(this).data("idx"), 10);
		if (escalateContacts[idx]) {
			escalateContacts[idx].email_id = $(this).val();
		}
	});

$(document)
	.off("input", "#escalate-contacts-list-container .inline-contact-phone")
	.on("input", "#escalate-contacts-list-container .inline-contact-phone", function () {
		const idx = parseInt($(this).data("idx"), 10);
		if (escalateContacts[idx]) {
			escalateContacts[idx].contact_number = $(this).val();
		}
	});

$(document)
	.off("click", "#escalate-contacts-list-container .btn-edit-contact")
	.on("click", "#escalate-contacts-list-container .btn-edit-contact", function (e) {
		e.preventDefault();
		const idx = parseInt($(this).data("idx"), 10);
		const c = escalateContacts[idx];
		if (c) {
			c._backup = {
				contact_person_name: c.contact_person_name,
				email_id: c.email_id,
				contact_number: c.contact_number,
				is_poc: c.is_poc
			};
			c.is_editing = true;
			renderEscalateContacts();
		}
	});

$(document)
	.off("click", "#escalate-contacts-list-container .btn-save-contact-edit")
	.on("click", "#escalate-contacts-list-container .btn-save-contact-edit", function (e) {
		e.preventDefault();
		const idx = parseInt($(this).data("idx"), 10);
		const c = escalateContacts[idx];
		if (c) {
			if (!c.contact_person_name || !c.contact_person_name.trim()) {
				frappe.msgprint("Please enter the contact person's name.");
				return;
			}
			delete c._backup;
			c.is_editing = false;
			renderEscalateContacts();
		}
	});

$(document)
	.off("click", "#escalate-contacts-list-container .btn-cancel-contact-edit")
	.on("click", "#escalate-contacts-list-container .btn-cancel-contact-edit", function (e) {
		e.preventDefault();
		const idx = parseInt($(this).data("idx"), 10);
		const c = escalateContacts[idx];
		if (c) {
			if (c._backup) {
				c.contact_person_name = c._backup.contact_person_name;
				c.email_id = c._backup.email_id;
				c.contact_number = c._backup.contact_number;
				c.is_poc = c._backup.is_poc;
				delete c._backup;
			}
			c.is_editing = false;
			renderEscalateContacts();
		}
	});

$(document)
	.off("change", "#escalate-contacts-list-container .contact-poc-checkbox")
	.on("change", "#escalate-contacts-list-container .contact-poc-checkbox", function () {
		const idx = parseInt($(this).data("idx"), 10);
		const isChecked = $(this).is(":checked");

		escalateContacts.forEach((c, i) => {
			if (i === idx) {
				c.is_poc = isChecked ? 1 : 0;
			} else {
				c.is_poc = 0;
			}
		});

		renderEscalateContacts();
	});

$(document)
	.off("click", "#escalate-contacts-list-container .btn-delete-contact")
	.on("click", "#escalate-contacts-list-container .btn-delete-contact", function (e) {
		e.preventDefault();
		const idx = parseInt($(this).data("idx"), 10);
		const wasPoc = escalateContacts[idx] && escalateContacts[idx].is_poc;

		escalateContacts.splice(idx, 1);

		if (wasPoc && escalateContacts.length > 0) {
			escalateContacts[0].is_poc = 1;
		}

		renderEscalateContacts();
	});

function openEscalateContactDialog() {
	if (!escalateSelectedVendorPartner) {
		frappe.msgprint("Please select a vendor partner in Step 1 first.");
		return;
	}

	const renderDialog = () => {
		const existing = document.getElementById("escConPickerOverlay");
		if (existing) existing.remove();

		const availableContacts = escalateSupplierContactsList.filter(c => {
			const fullName = [c.first_name, c.last_name].filter(Boolean).join(" ") || c.name;
			return !escalateContacts.some(ec => ec.email_id === c.email_id || ec.contact_person_name === fullName);
		});

		const overlayHtml = `
			<div id="escConPickerOverlay" style="position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:10200 !important;display:flex;align-items:center;justify-content:center;padding:20px;">
				<div class="tl-con-picker" style="background:#fff;border-radius:16px;box-shadow:0 10px 25px -5px rgba(0,0,0,0.1),0 8px 10px -6px rgba(0,0,0,0.1);width:100%;max-width:480px;display:flex;flex-direction:column;max-height:85vh;animation:modalEnter 0.25s cubic-bezier(0.16,1,0.3,1);">
					<!-- Header -->
					<div class="tl-con-picker-header" style="padding:18px 22px 14px;border-bottom:1px solid rgba(0,0,0,0.08);display:flex;align-items:center;justify-content:space-between;">
						<div>
							<div class="tl-con-picker-title" style="font-family:'DM Sans',sans-serif;font-size:15px;font-weight:700;color:#111827;display:flex;align-items:center;gap:8px;"><i class="fa fa-user-plus" style="color:#3b7ef8;"></i> Add Vendor Contact</div>
							<div class="tl-con-picker-subtitle" style="font-size:11px;color:#9ca3af;margin-top:3px;">Select an existing contact or add manually</div>
						</div>
						<button id="escConPickerClose" class="tl-con-picker-close" style="width:30px;height:30px;border-radius:50%;border:1px solid rgba(0,0,0,0.1);background:transparent;color:#9ca3af;cursor:pointer;font-size:15px;display:flex;align-items:center;justify-content:center;line-height:0;">✕</button>
					</div>
					<!-- Tabs -->
					<div class="tl-con-tabs" style="display:flex;gap:4px;padding:10px 22px;border-bottom:1px solid rgba(0,0,0,0.08);background:#f8fafc;">
						<button class="esc-con-tab active" data-tab="existing" style="padding:6px 14px;border-radius:6px;border:1px solid rgba(59,126,248,0.3);background:#fff;font-family:'DM Sans',sans-serif;font-size:12px;font-weight:600;cursor:pointer;color:#3b7ef8;outline:none;">Existing Contacts</button>
						<button class="esc-con-tab" data-tab="manual" style="padding:6px 14px;border-radius:6px;border:1px solid transparent;background:transparent;font-family:'DM Sans',sans-serif;font-size:12px;font-weight:500;cursor:pointer;color:#6b7280;outline:none;">Add Manually</button>
					</div>
					<!-- Body -->
					<div class="tl-con-picker-body" style="flex:1;overflow-y:auto;padding:16px 22px;" id="escConPickerBody">
						${availableContacts.length
				? availableContacts.map((c) => {
					const fullName = [c.first_name, c.last_name].filter(Boolean).join(" ") || c.name;
					const idx = escalateSupplierContactsList.indexOf(c);
					return `
								<div class="tl-con-pick-item" style="display:flex;align-items:center;gap:12px;padding:12px 14px;border:1.5px solid rgba(0,0,0,0.08);border-radius:10px;transition:0.15s;margin-bottom:8px;">
									<div class="tl-con-pick-avatar" style="width:36px;height:36px;border-radius:50%;background:${getAvatarGradient(fullName)};display:flex;align-items:center;justify-content:center;font-family:'DM Sans',sans-serif;font-size:13px;font-weight:700;color:#fff;flex-shrink:0;">${(fullName || "?")[0].toUpperCase()}</div>
									<div style="flex:1;min-width:0;text-align:left;">
										<div class="tl-con-pick-name" style="font-size:13px;font-weight:600;color:#111827;">${escapeHtml(fullName)}</div>
										${c.designation ? `<div class="tl-con-pick-role" style="font-size:11px;color:#6b7280;">${escapeHtml(c.designation)}</div>` : ""}
										${c.email_id ? `<div class="tl-con-pick-email" style="font-size:11px;color:#3b7ef8;margin-top:2px;">${escapeHtml(c.email_id)}</div>` : ""}
										${c.mobile_no || c.phone ? `<div class="tl-con-pick-phone" style="font-size:11px;color:#374151;">${escapeHtml(c.mobile_no || c.phone)}</div>` : ""}
									</div>
									<div style="display:flex;align-items:center;gap:12px;flex-shrink:0;">
										<div style="display:flex;align-items:center;gap:4px;">
											<input type="checkbox" class="esc-existing-poc-chk" id="esc-existing-poc-${idx}" data-idx="${idx}" style="width:14px;height:14px;cursor:pointer;accent-color:#3b7ef8;">
											<label for="esc-existing-poc-${idx}" style="font-size:11px;font-weight:600;color:#4b5563;margin-bottom:0;cursor:pointer;user-select:none;">POC</label>
										</div>
										<button class="esc-con-pick-add-btn btn btn-sm btn-primary" data-idx="${idx}" style="padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer;border-radius:6px;">Add</button>
									</div>
								</div>`;
				}).join("")
				: '<div class="tl-con-empty" style="text-align:center;padding:24px;color:#9ca3af;font-size:12px;"><i class="fa fa-search" style="font-size:24px;display:block;margin-bottom:8px;color:#d1d5db;"></i>No other contacts found for this vendor.<br>Use the <strong>Add Manually</strong> tab.</div>'
			}
					</div>
					<!-- Manual form (hidden) -->
					<div id="escConManualForm" style="display:none;padding:16px 22px;flex:1;overflow-y:auto;">
						${window.getContactWizardHTML()}
					</div>
				</div>
			</div>`;

		document.body.insertAdjacentHTML("beforeend", overlayHtml);
		const overlay = document.getElementById("escConPickerOverlay");

		document.getElementById("escConPickerClose").addEventListener("click", () => overlay.remove());

		window.setupContactWizardInElement(
			overlay.querySelector("#escConManualForm"),
			(createdContact) => {
				const isPoc = createdContact.tpoc || (escalateContacts.length === 0 ? 1 : 0);
				if (isPoc === 1) {
					escalateContacts.forEach(ec => ec.is_poc = 0);
				}
				escalateContacts.push({
					contact_person_name: createdContact.fullName,
					email_id: createdContact.email_id,
					contact_number: createdContact.mobile_no,
					is_poc: isPoc
				});
				if (typeof renderEscalateContacts === "function") {
					renderEscalateContacts();
				}
				if (createdContact.name && escalateSupplierContactsList) {
					escalateSupplierContactsList.push({
						name: createdContact.name,
						first_name: createdContact.fullName,
						email_id: createdContact.email_id,
						mobile_no: createdContact.mobile_no,
						designation: createdContact.designation
					});
				}
				overlay.remove();
			},
			() => overlay.remove(),
			{ linkDoctype: "Supplier", linkName: escalateSelectedVendorPartner }
		);

		overlay.querySelectorAll(".esc-con-tab").forEach(tab => {
			tab.addEventListener("click", function () {
				overlay.querySelectorAll(".esc-con-tab").forEach(t => {
					t.classList.remove("active");
					t.style.background = "transparent";
					t.style.color = "#6b7280";
					t.style.borderColor = "transparent";
					t.style.fontWeight = "500";
				});
				this.classList.add("active");
				this.style.background = "#fff";
				this.style.color = "#3b7ef8";
				this.style.borderColor = "rgba(59,126,248,0.3)";
				this.style.fontWeight = "600";

				const tabName = this.getAttribute("data-tab");
				if (tabName === "existing") {
					overlay.querySelector("#escConPickerBody").style.display = "block";
					overlay.querySelector("#escConManualForm").style.display = "none";
				} else {
					overlay.querySelector("#escConPickerBody").style.display = "none";
					overlay.querySelector("#escConManualForm").style.display = "block";
				}
			});
		});

		overlay.querySelectorAll(".esc-con-pick-add-btn").forEach(btn => {
			btn.addEventListener("click", function () {
				const idx = parseInt(this.getAttribute("data-idx"), 10);
				const c = escalateSupplierContactsList[idx];
				if (!c) return;

				const name = [c.first_name, c.last_name].filter(Boolean).join(" ") || c.name;
				const email = c.email_id || "";
				const phone = c.mobile_no || c.phone || "";

				const isPocChecked = overlay.querySelector(`#esc-existing-poc-${idx}`).checked;
				const isPoc = isPocChecked ? 1 : (escalateContacts.length === 0 ? 1 : 0);

				if (isPoc === 1) {
					escalateContacts.forEach(ec => ec.is_poc = 0);
				}

				escalateContacts.push({
					contact_person_name: name,
					email_id: email,
					contact_number: phone,
					is_poc: isPoc
				});

				overlay.remove();
				renderEscalateContacts();
			});
		});
	};

	if (!escalateSupplierContactsList || escalateSupplierContactsList.length === 0) {
		frappe.call({
			method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_supplier_contacts",
			args: { supplier_name: escalateSelectedVendorPartner },
			freeze: true,
			freeze_message: "Loading vendor contacts...",
			callback: function (r) {
				escalateSupplierContactsList = r.message || [];
				renderDialog();
			}
		});
	} else {
		renderDialog();
	}
}
window.openEscalateContactDialog = openEscalateContactDialog;

$(document)
	.off("click", "#btn-escalate-add-contact")
	.on("click", "#btn-escalate-add-contact", function (e) {
		e.preventDefault();
		openEscalateContactDialog();
	});

window.renderSelectedVendor = function () {
	const card = document.getElementById("selected-vendor-card");
	if (!card) return;

	card.replaceChildren();

	if (!selectedVendorName) {
		card.classList.add("placeholder-state");
		card.style.borderStyle = "dashed";

		const leftWrap = document.createElement("div");
		leftWrap.className = "smc-left";

		const ico = document.createElement("div");
		ico.className = "smc-ico";
		ico.style.background = "var(--surface-3)";
		ico.style.color = "var(--muted-2)";
		ico.style.borderRadius = "10px";
		ico.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>';
		leftWrap.appendChild(ico);

		const info = document.createElement("div");
		info.className = "smc-info";

		const name = document.createElement("div");
		name.className = "smc-title";
		name.style.color = "var(--muted-2)";
		name.textContent = "Select Vendor / OEM";
		info.appendChild(name);

		const sub = document.createElement("div");
		sub.className = "smc-sub";
		sub.textContent = "Choose the OEM / Vendor brand";
		info.appendChild(sub);

		leftWrap.appendChild(info);
		card.appendChild(leftWrap);
		return;
	}

	card.classList.remove("placeholder-state");
	card.style.borderStyle = "solid";

	const brandsToRender = activeBrands.length ? activeBrands : DEFAULT_BRANDS;
	const b = brandsToRender.find(brand => brand.name === selectedVendorName) || { name: selectedVendorName, brand_name: selectedVendorName };

	const leftWrap = document.createElement("div");
	leftWrap.className = "smc-left";

	const ico = document.createElement("div");
	ico.className = "smc-ico";
	ico.style.background = "var(--orange-bg)";
	ico.style.color = "var(--orange)";
	ico.style.display = "flex";
	ico.style.alignItems = "center";
	ico.style.justifyContent = "center";
	ico.style.borderRadius = "10px";
	ico.style.width = "40px";
	ico.style.height = "40px";

	if (b.image) {
		ico.innerHTML = `<img src="${b.image}" style="width:100%;height:100%;object-fit:contain;border-radius:8px;" />`;
	} else {
		ico.textContent = (b.name || "OEM").substring(0, 4).toUpperCase();
		ico.style.fontWeight = "bold";
		ico.style.fontSize = "10px";
	}
	leftWrap.appendChild(ico);

	const info = document.createElement("div");
	info.className = "smc-info";

	const name = document.createElement("div");
	name.className = "smc-title";
	name.style.color = "var(--accent)";
	name.textContent = b.brand_name || b.name;
	info.appendChild(name);

	const sub = document.createElement("div");
	sub.className = "smc-sub";
	sub.style.color = "var(--muted)";
	sub.textContent = b.name === "Other" ? "Custom vendor name" : "Partner / OEM Support";
	info.appendChild(sub);

	leftWrap.appendChild(info);
	card.appendChild(leftWrap);

	const radioChk = document.createElement("div");
	radioChk.className = "smc-radio-chk";
	const radioDot = document.createElement("div");
	radioDot.className = "smc-radio-dot";
	radioChk.appendChild(radioDot);
	card.appendChild(radioChk);
	if (typeof window.renderEscalateSidebar === "function") {
		window.renderEscalateSidebar();
	}
};

$(document).on("input", "#f-othervend", function () {
	selectedVendorName = "Other";
	const val = $(this).val().trim();
	upd('s-vend', val || "Other Vendor");
	window.renderSelectedVendor();

	if (val) {
		window.autoSelectVendorPartner(val);
	} else {
		window.clearVendorPartner();
	}
});

window.selOEMType = function (el) {
	document.querySelectorAll('.oem-tb').forEach(b => b.classList.remove('sel'));
	el.classList.add('sel');
	selectedOEMTypeStr = el.textContent.trim();
	upd('s-oemt', selectedOEMTypeStr);
};

// Query Type Modal Handlers
const QUERY_TYPES = [];

window.activeQueryTypes = QUERY_TYPES;

window.openQueryTypeModal = function () {
	if (selectedDept !== "Technical") return;
	const modal = document.getElementById("query-type-modal");
	if (modal) modal.style.display = "flex";
	window.renderQueryTypeModal();
};

window.closeQueryTypeModal = function () {
	const modal = document.getElementById("query-type-modal");
	if (modal) modal.style.display = "none";
};

window.renderQueryTypeModal = function () {
	const container = document.getElementById("query-type-picker-container");
	if (!container) return;

	container.replaceChildren();

	const activeCat = document.getElementById("f-cat").value;
	const items = window.activeQueryTypes || [];

	if (!items.length) {
		const emptyDiv = document.createElement("div");
		emptyDiv.style.cssText = "padding: 24px 16px; text-align: center; color: var(--muted-2); font-size: 13.5px; font-weight: 500; line-height: 1.5; width: 100%;";
		emptyDiv.innerHTML = `
			<div style="font-size: 32px; margin-bottom: 12px;">📋</div>
			<div style="font-weight: 600; color: var(--text); margin-bottom: 4px;">No SLA Tasks Available</div>
			<div>Please select an active subscription / asset first to view and select task options.</div>
		`;
		container.appendChild(emptyDiv);
		return;
	}

	const tilesContainer = document.createElement("div");
	tilesContainer.className = "query-tiles-container";

	items.forEach((q) => {
		const tile = document.createElement("div");
		tile.className = "query-tile";
		if (activeCat === q.id) {
			tile.classList.add("selected");
		}

		const avatar = document.createElement("div");
		avatar.className = "query-tile-avatar";
		avatar.style.background = q.bg;
		avatar.style.color = q.color;
		avatar.innerHTML = q.icon;
		tile.appendChild(avatar);

		const nameDiv = document.createElement("div");
		nameDiv.className = "query-tile-name";
		nameDiv.textContent = q.name;
		tile.appendChild(nameDiv);

		tile.addEventListener("click", () => {
			window.selectQueryType(q.id);
			window.closeQueryTypeModal();
		});

		tilesContainer.appendChild(tile);
	});

	container.appendChild(tilesContainer);
};

window.selectQueryType = function (catId) {
	const catSelect = document.getElementById("f-cat");
	if (catSelect) {
		catSelect.value = catId;
		$(catSelect).trigger("change");
	}
	clErr(null, 'e-cat');
	window.renderSelectedQueryType();
};

window.renderSelectedQueryType = function () {
	const card = document.getElementById("selected-query-type-card");
	if (!card) return;

	card.replaceChildren();

	const activeCat = document.getElementById("f-cat").value;

	if (!activeCat) {
		card.classList.add("placeholder-state");
		card.style.borderStyle = "dashed";

		const leftWrap = document.createElement("div");
		leftWrap.className = "smc-left";

		const ico = document.createElement("div");
		ico.className = "smc-ico";
		ico.style.background = "var(--surface-3)";
		ico.style.color = "var(--muted-2)";
		ico.style.borderRadius = "10px";
		ico.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>';
		leftWrap.appendChild(ico);

		const info = document.createElement("div");
		info.className = "smc-info";

		const name = document.createElement("div");
		name.className = "smc-title";
		name.style.color = "var(--muted-2)";
		name.textContent = "Select Query Type";
		info.appendChild(name);

		const sub = document.createElement("div");
		sub.className = "smc-sub";
		sub.textContent = "Choose the type of support query";
		info.appendChild(sub);

		leftWrap.appendChild(info);
		card.appendChild(leftWrap);
		return;
	}

	card.classList.remove("placeholder-state");
	card.style.borderStyle = "solid";

	const q = (window.activeQueryTypes || QUERY_TYPES).find(qt => qt.id === activeCat) || (window.activeQueryTypes || QUERY_TYPES)[0];

	const leftWrap = document.createElement("div");
	leftWrap.className = "smc-left";

	const ico = document.createElement("div");
	ico.className = "smc-ico";
	ico.style.background = q.bg;
	ico.style.color = q.color;
	ico.innerHTML = q.icon;
	leftWrap.appendChild(ico);

	const info = document.createElement("div");
	info.className = "smc-info";

	const name = document.createElement("div");
	name.className = "smc-title";
	name.style.color = "var(--accent)";
	name.textContent = q.name;
	info.appendChild(name);

	leftWrap.appendChild(info);
	card.appendChild(leftWrap);

	// Add stylized radio dot on the right
	const radioChk = document.createElement("div");
	radioChk.className = "smc-radio-chk";
	const radioDot = document.createElement("div");
	radioDot.className = "smc-radio-dot";
	radioChk.appendChild(radioDot);
	card.appendChild(radioChk);
	if (typeof window.renderEscalateSidebar === "function") {
		window.renderEscalateSidebar();
	}
};

window.onCatChg = function () {
	const cat = document.getElementById('f-cat').value;
	if (cat === 'OEM / Vendor Escalation' && !oemOpen) {
		window.togOEM();
	}
};

// Custom Multi-Contact Select logic
window.loadCustomerContacts = function (customerName) {
	if (!customerName) {
		customerExistingContacts = [];
		return;
	}

	frappe.call({
		method: "frappe.client.get_list",
		args: {
			doctype: "Contact",
			fields: ["name", "first_name", "last_name", "email_id", "phone", "mobile_no", "designation"],
			filters: { company_name: customerName },
			limit_page_length: 50
		},
		callback: function (r) {
			customerExistingContacts = r.message || [];
			if (typeof window.renderExistingContactsInModal === "function") {
				window.renderExistingContactsInModal();
			}
		}
	});
};

window.renderExistingContactsInModal = function () {
	const listContainer = document.getElementById("existing-contacts-list");
	if (!listContainer) return;

	listContainer.innerHTML = '';

	if (customerExistingContacts.length === 0) {
		listContainer.innerHTML = `<div style="padding: 24px 16px; text-align: center; color: var(--muted-2);">No existing contacts found for this customer.</div>`;
		return;
	}

	let html = '';
	customerExistingContacts.forEach((c) => {
		const fullName = [c.first_name, c.last_name].filter(Boolean).join(" ") || c.name;
		const isSelected = selectedContacts.some(sc => sc.email_id === c.email_id || (sc.mobile_no && sc.mobile_no === c.mobile_no));
		if (isSelected) return;

		const avatarCol = getAvatarGradient(fullName);
		const initial = fullName.charAt(0).toUpperCase();
		const isTpoc = c.tpoc ? 1 : 0;

		html += `
			<div class="existing-contact-item">
				<div class="existing-contact-avatar" style="background:${avatarCol}; color:#ffffff;">${initial}</div>
				<div class="existing-contact-info" style="text-align: left;">
					<div class="existing-contact-name">${fullName}</div>
					${c.designation ? `<div class="existing-contact-role">${c.designation}</div>` : ''}
					${c.email_id ? `<div class="existing-contact-email">${c.email_id}</div>` : ''}
					${(c.mobile_no || c.phone) ? `<div class="existing-contact-phone">${c.mobile_no || c.phone}</div>` : ''}
				</div>
				<div style="display:flex; align-items:center; gap:10px; flex-shrink:0;">
					<div style="display:flex; align-items:center; gap:4px;">
						<input type="checkbox" id="existing-tpoc-${c.name}" style="width:14px; height:14px; cursor:pointer; accent-color: var(--accent);" ${isTpoc ? 'checked' : ''} />
						<label for="existing-tpoc-${c.name}" style="font-size:11px; font-weight:600; color:var(--text-soft); margin-bottom:0; cursor:pointer; user-select:none;">TPOC</label>
					</div>
					<button type="button" class="existing-contact-select-btn" onclick="addContactToSelExisting('${c.name}', '${fullName.replace(/'/g, "\\'")}', '${(c.email_id || "").replace(/'/g, "\\'")}', '${(c.mobile_no || c.phone || "").replace(/'/g, "\\'")}', '${(c.designation || "").replace(/'/g, "\\'")}')">+</button>
				</div>
			</div>
		`;
	});

	listContainer.innerHTML = html || `<div style="padding: 24px 16px; text-align: center; color: var(--muted-2);">All available contacts have been added.</div>`;
};

window.addContactToSelExisting = function (name, fullName, email_id, mobile_no, designation) {
	const tpocChk = document.getElementById(`existing-tpoc-${name}`);
	const isTpoc = tpocChk && tpocChk.checked ? 1 : 0;
	window.addContactToSelection({
		name: name,
		fullName: fullName,
		email_id: email_id,
		mobile_no: mobile_no,
		designation: designation,
		tpoc: isTpoc
	});
};

window.addContactToSelection = function (contact) {
	const isDup = selectedContacts.some(sc =>
		(contact.email_id && sc.email_id === contact.email_id) ||
		(contact.mobile_no && sc.mobile_no === contact.mobile_no)
	);

	if (isDup) {
		frappe.show_alert({
			message: __("This contact has already been added."),
			indicator: "orange"
		});
		return;
	}

	selectedContacts.push(contact);
	window.renderSelectedContacts();
	window.closeContactModal();
};

window.removeContactFromSel = function (idx) {
	selectedContacts.splice(idx, 1);
	window.renderSelectedContacts();
};

window.renderSelectedContacts = function () {
	const wrap = document.getElementById("wizard-contacts-list");
	if (!wrap) return;

	wrap.innerHTML = '';

	if (selectedContacts.length === 0) {
		wrap.innerHTML = `
			<div class="empty-contact-state" style="padding: 20px; text-align: center; border: 1px dashed var(--border); border-radius: 8px; background: var(--surface-2);">
				<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="width:32px; height:32px; color:var(--muted); margin: 0 auto 8px; display:block;">
					<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
					<circle cx="9" cy="7" r="4"></circle>
					<line x1="19" y1="8" x2="19" y2="14"></line>
					<line x1="16" y1="11" x2="22" y2="11"></line>
				</svg>
				<div style="font-weight: 700; font-size: 13.5px; color: var(--text); margin-bottom: 2px;">No contacts added yet</div>
				<div style="font-size: 11.5px; color: var(--muted-2);">Click Add Contact to associate contact people with this ticket.</div>
			</div>
		`;
		return;
	}

	selectedContacts.forEach((c, idx) => {
		const avatarColor = getAvatarGradient(c.fullName || c.name);
		const initial = (c.fullName || c.name || "?").charAt(0).toUpperCase();

		const card = document.createElement("div");
		card.className = "contact-card";
		card.style.display = "flex";
		card.style.alignItems = "center";
		card.style.gap = "12px";
		card.style.padding = "10px 14px";
		card.style.border = "1px solid var(--border)";
		card.style.borderRadius = "var(--r-sm)";
		card.style.position = "relative";
		card.style.background = "var(--accent-soft)";

		card.innerHTML = `
			<div class="contact-avatar" style="width:36px; height:36px; border-radius:50%; background:${avatarColor}; color:#ffffff; display:flex; align-items:center; justify-content:center; font-weight:600; font-size:14px; flex-shrink:0;">${initial}</div>
			<div class="contact-info-block" style="flex:1; min-width:0; text-align: left;">
				<div class="contact-name-row" style="display:flex; align-items:center;">
					<span class="contact-name-text" style="font-weight:600; font-size:13.5px; color:var(--text);">${c.fullName || c.name}</span>
					${c.tpoc ? `<span class="tpoc-badge" title="TPOC" style="margin-left: 8px; width: 18px; height: 18px; border-radius: 50%; background: #16a34a; color: #ffffff; font-size: 12px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; line-height: 1;">✓</span>` : ''}
				</div>
				<div class="contact-meta-row" style="display:flex; flex-direction:column; gap:6px; margin-top:8px; font-size:12px; color:var(--muted-2);">
					${c.email_id ? `
						<span class="contact-meta-item" style="display:flex; align-items:center; gap:4px;">
							<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
							<span>${c.email_id}</span>
						</span>
					` : ''}
					${c.mobile_no ? `
						<span class="contact-meta-item" style="display:flex; align-items:center; gap:4px;">
							<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12" y2="18"/></svg>
							<span>${c.mobile_no}</span>
						</span>
					` : ''}
					${c.designation ? `<span class="contact-designation-badge" style="padding:2px 8px;font-size:11px; font-weight:500; color:var(--text-soft);">${c.designation}</span>` : ''}
				</div>
			</div>
			<button type="button" class="contact-delete-btn" onclick="removeContactFromSel(${idx})" style="background:none; border:none; color:var(--danger); cursor:pointer; font-size:14px; padding:4px 8px; position:absolute; top:8px; right:8px;">✕</button>
		`;
		wrap.appendChild(card);
	});

	$("#e-cust-contact").removeClass("show");
};

let currentContactContext = "new";

window.openContactModal = function (context = "new") {
	currentContactContext = context;
	const modal = document.getElementById("contact-modal");
	if (modal) modal.style.display = "flex";
	if (context === "detail" || context === "vendor") {
		window.switchContactTab("manual");
	} else {
		window.switchContactTab("existing");
	}
};

window.closeContactModal = function () {
	const modal = document.getElementById("contact-modal");
	if (modal) modal.style.display = "none";

	const nameErr = document.getElementById("me-contact-name");
	const emailErr = document.getElementById("me-contact-email");
	if (nameErr) nameErr.style.display = "none";
	if (emailErr) emailErr.style.display = "none";
};

window.getContactWizardHTML = function () {
	const pane = document.getElementById("pane-add-manually");
	if (pane && pane.innerHTML.trim()) {
		return pane.innerHTML;
	}
	const tmpl = document.getElementById("tmpl-contact-wizard");
	if (tmpl && tmpl.innerHTML.trim()) {
		return tmpl.innerHTML;
	}
	return "";
};

window.setupContactWizardInElement = function (rootEl, onSaveCallback, onCancelCallback, options = {}) {
	if (!rootEl) return;

	let wizStep = 1;
	let emailsArr = [];
	let phonesArr = [];

	const fnameInput = rootEl.querySelector(".cm-first-name") || rootEl.querySelector("#cm-first-name");
	const lnameInput = rootEl.querySelector(".cm-last-name") || rootEl.querySelector("#cm-last-name");
	const emailInput = rootEl.querySelector(".cm-new-email") || rootEl.querySelector("#cm-new-email");
	const emailPrimChk = rootEl.querySelector(".cm-new-email-primary") || rootEl.querySelector("#cm-new-email-primary");
	const phoneInput = rootEl.querySelector(".cm-new-phone") || rootEl.querySelector("#cm-new-phone");
	const phonePrimPhoneChk = rootEl.querySelector(".cm-new-phone-primary-phone") || rootEl.querySelector("#cm-new-phone-primary-phone");
	const phonePrimMobChk = rootEl.querySelector(".cm-new-phone-primary-mobile") || rootEl.querySelector("#cm-new-phone-primary-mobile");
	const statusSel = rootEl.querySelector(".cm-status") || rootEl.querySelector("#cm-status");
	const genderSel = rootEl.querySelector(".cm-gender") || rootEl.querySelector("#cm-gender");
	const linkedinInput = rootEl.querySelector(".cm-linkedin") || rootEl.querySelector("#cm-linkedin");
	const dobInput = rootEl.querySelector(".cm-dob") || rootEl.querySelector("#cm-dob");
	const primaryChk = rootEl.querySelector(".cm-is-primary") || rootEl.querySelector("#cm-is-primary");
	const tpocChk = rootEl.querySelector(".cm-tpoc") || rootEl.querySelector("#m-contact-tpoc");

	const desigSel = rootEl.querySelector(".cm-designation-select") || rootEl.querySelector("#cm-designation-select");
	const desigCustom = rootEl.querySelector(".cm-designation-custom") || rootEl.querySelector("#cm-designation-custom");
	const deptSel = rootEl.querySelector(".cm-department-select") || rootEl.querySelector("#cm-department-select");
	const deptCustom = rootEl.querySelector(".cm-department-custom") || rootEl.querySelector("#cm-department-custom");

	const backBtn = rootEl.querySelector(".cm-wiz-back-btn") || rootEl.querySelector("#cust-contact-modal-back");
	const nextBtn = rootEl.querySelector(".cm-wiz-next-btn") || rootEl.querySelector("#cust-contact-modal-next");
	const saveBtn = rootEl.querySelector(".cm-wiz-save-btn") || rootEl.querySelector("#cust-contact-modal-save");
	const cancelBtn = rootEl.querySelector(".cm-wiz-cancel-btn") || rootEl.querySelector("#btn-cancel-contact-modal-manual");

	const addrSel = rootEl.querySelector(".cm-address") || rootEl.querySelector("#cm-address");
	if (addrSel) {
		addrSel.innerHTML = '<option value="">-- Select Address --</option>';
		if (typeof selectedCustomer !== "undefined" && selectedCustomer && selectedCustomer.addresses && Array.isArray(selectedCustomer.addresses)) {
			selectedCustomer.addresses.forEach(item => {
				const opt = document.createElement("option");
				opt.value = item.id || item.name;
				opt.innerText = `${item.address_title || item.id || item.name} (${item.address_type || 'Address'})`;
				addrSel.appendChild(opt);
			});
		}
	}

	const renderEmails = () => {
		const list = rootEl.querySelector(".cm-emails-list") || rootEl.querySelector("#cm-emails-list");
		if (!list) return;
		if (!emailsArr.length) {
			list.innerHTML = `<div style="text-align:center;color:#9ca3af;padding:10px;font-size:11.5px;border:1px dashed #d1d5db;border-radius:6px;background:#f9fafb;">No email addresses added yet.</div>`;
			return;
		}
		list.innerHTML = emailsArr.map((e, i) => `
			<div style="display:flex;align-items:center;justify-content:space-between;padding:6px 10px;background:#f3f4f6;border:1px solid #e5e7eb;border-radius:6px;font-size:12px;">
				<div><strong>${escapeHtml(e.email_id)}</strong> ${e.is_primary ? '<span style="font-size:8.5px;padding:2px 5px;background:#e0edff;color:#3b7ef8;font-weight:700;border-radius:3px;margin-left:4px;">Primary</span>' : ''}</div>
				<button type="button" class="btn btn-link text-danger p-0 cm-del-email" data-i="${i}" style="font-size:12px;text-decoration:none;">✕</button>
			</div>
		`).join("");
		list.querySelectorAll(".cm-del-email").forEach(b => {
			b.addEventListener("click", () => {
				emailsArr.splice(parseInt(b.dataset.i), 1);
				renderEmails();
			});
		});
	};

	const renderPhones = () => {
		const list = rootEl.querySelector(".cm-phones-list") || rootEl.querySelector("#cm-phones-list");
		if (!list) return;
		if (!phonesArr.length) {
			list.innerHTML = `<div style="text-align:center;color:#9ca3af;padding:10px;font-size:11.5px;border:1px dashed #d1d5db;border-radius:6px;background:#f9fafb;">No phone numbers added yet.</div>`;
			return;
		}
		list.innerHTML = phonesArr.map((p, i) => {
			let badges = "";
			if (p.is_primary_phone) badges += `<span style="font-size:8.5px;padding:2px 5px;background:#e0edff;color:#3b7ef8;font-weight:700;border-radius:3px;margin-left:4px;">Primary Phone</span>`;
			if (p.is_primary_mobile_no) badges += `<span style="font-size:8.5px;padding:2px 5px;background:#e0f2fe;color:#0369a1;font-weight:700;border-radius:3px;margin-left:4px;">Primary Mobile</span>`;
			return `
			<div style="display:flex;align-items:center;justify-content:space-between;padding:6px 10px;background:#f3f4f6;border:1px solid #e5e7eb;border-radius:6px;font-size:12px;">
				<div><strong>${escapeHtml(p.phone)}</strong> ${badges}</div>
				<button type="button" class="btn btn-link text-danger p-0 cm-del-phone" data-i="${i}" style="font-size:12px;text-decoration:none;">✕</button>
			</div>`;
		}).join("");
		list.querySelectorAll(".cm-del-phone").forEach(b => {
			b.addEventListener("click", () => {
				phonesArr.splice(parseInt(b.dataset.i), 1);
				renderPhones();
			});
		});
	};

	const renderReview = () => {
		const rev = rootEl.querySelector(".cm-review-summary") || rootEl.querySelector("#cm-review-summary");
		if (!rev) return;

		const fn = fnameInput ? fnameInput.value.trim() : "";
		const ln = lnameInput ? lnameInput.value.trim() : "";
		const name = [fn, ln].filter(Boolean).join(" ") || "—";

		const desig = (desigSel && desigSel.value === "Custom") ? (desigCustom?.value || "").trim() : (desigSel?.value || "").trim();
		const dept = (deptSel && deptSel.value === "Custom") ? (deptCustom?.value || "").trim() : (deptSel?.value || "").trim();

		const st = statusSel ? statusSel.value : "Open";
		const gn = genderSel ? genderSel.value : "—";
		const db = dobInput ? dobInput.value : "—";
		const li = linkedinInput ? linkedinInput.value.trim() : "—";
		const isP = primaryChk && primaryChk.checked;
		const isT = tpocChk && tpocChk.checked;
		const comp = (options && options.linkName) ? options.linkName : ((typeof selectedCustomer !== "undefined" && selectedCustomer ? selectedCustomer.name : "") || "—");

		let eHtml = emailsArr.length ? emailsArr.map(e => `<div style="display:flex;justify-content:space-between;padding:4px 8px;background:#fff;border:1px solid #e5e7eb;border-radius:4px;font-size:11.5px;"><span>${escapeHtml(e.email_id)}</span>${e.is_primary ? '<span style="color:#3b7ef8;font-weight:700;">Primary</span>' : ''}</div>`).join("") : `<div style="color:#9ca3af;font-size:11.5px;">No emails</div>`;
		let pHtml = phonesArr.length ? phonesArr.map(p => `<div style="display:flex;justify-content:space-between;padding:4px 8px;background:#fff;border:1px solid #e5e7eb;border-radius:4px;font-size:11.5px;"><span>${escapeHtml(p.phone)}</span></div>`).join("") : `<div style="color:#9ca3af;font-size:11.5px;">No phones</div>`;

		rev.innerHTML = `
			<h4 style="margin: 0 0 10px 0; font-weight: 700; font-size: 13.5px; color: #3b7ef8;">✓ Review details before saving</h4>
			<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:10px;">
				<div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 6px; padding: 10px; font-size: 12px;">
					<div style="font-weight: 700; color: #3b7ef8; margin-bottom: 6px; border-bottom: 1px solid #e5e7eb; padding-bottom: 4px;">General Info</div>
					<div><strong>Name:</strong> ${escapeHtml(name)}</div>
					<div><strong>Company:</strong> ${escapeHtml(comp)}</div>
					<div><strong>Designation:</strong> ${escapeHtml(desig || "—")}</div>
					<div><strong>Department:</strong> ${escapeHtml(dept || "—")}</div>
					<div><strong>Gender:</strong> ${escapeHtml(gn)}</div>
				</div>
				<div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 6px; padding: 10px; font-size: 12px;">
					<div style="font-weight: 700; color: #3b7ef8; margin-bottom: 6px; border-bottom: 1px solid #e5e7eb; padding-bottom: 4px;">Settings</div>
					<div><strong>Status:</strong> ${escapeHtml(st)}</div>
					<div><strong>Primary:</strong> ${isP ? "Yes" : "No"}</div>
					<div><strong>TPOC/POC:</strong> ${isT ? "Yes" : "No"}</div>
					<div><strong>DOB:</strong> ${escapeHtml(db)}</div>
					<div><strong>LinkedIn:</strong> ${escapeHtml(li)}</div>
				</div>
			</div>
			<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
				<div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 6px; padding: 10px; font-size: 12px;">
					<div style="font-weight: 700; color: #3b7ef8; margin-bottom: 6px; border-bottom: 1px solid #e5e7eb; padding-bottom: 4px;">Emails</div>
					<div style="display:flex; flex-direction:column; gap:4px;">${eHtml}</div>
				</div>
				<div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 6px; padding: 10px; font-size: 12px;">
					<div style="font-weight: 700; color: #3b7ef8; margin-bottom: 6px; border-bottom: 1px solid #e5e7eb; padding-bottom: 4px;">Phones</div>
					<div style="display:flex; flex-direction:column; gap:4px;">${pHtml}</div>
				</div>
			</div>
		`;
	};

	const validateStep = (currentS) => {
		if (currentS === 1) {
			const fn = fnameInput ? fnameInput.value.trim() : "";
			if (!fn) {
				frappe.show_alert({ message: "First name is required.", indicator: "orange" });
				return false;
			}
		}
		if (currentS === 4) {
			const desigVal = (desigSel && desigSel.value === "Custom") ? (desigCustom?.value || "").trim() : (desigSel?.value || "").trim();
			const deptVal = (deptSel && deptSel.value === "Custom") ? (deptCustom?.value || "").trim() : (deptSel?.value || "").trim();
			const genderVal = genderSel ? genderSel.value : "";

			if (desigSel && !desigVal) {
				frappe.show_alert({ message: "Designation is required.", indicator: "orange" });
				return false;
			}
			if (deptSel && !deptVal) {
				frappe.show_alert({ message: "Department is required.", indicator: "orange" });
				return false;
			}
			if (genderSel && !genderVal) {
				frappe.show_alert({ message: "Gender is required.", indicator: "orange" });
				return false;
			}
		}
		return true;
	};

	const setStep = (s) => {
		wizStep = s;
		rootEl.querySelectorAll(".cm-wiz-panel").forEach(p => {
			p.style.display = parseInt(p.dataset.panel) === s ? "block" : "none";
		});
		rootEl.querySelectorAll(".cm-wiz-step-item").forEach(item => {
			const itemStep = parseInt(item.dataset.step);
			const circle = item.querySelector(".step-circle");
			const text = item.querySelector("span");
			if (!circle || !text) return;
			if (itemStep === s) {
				circle.style.background = "#3b7ef8"; circle.style.color = "white"; circle.style.borderColor = "#3b7ef8";
				text.style.fontWeight = "700"; text.style.color = "#1f2937";
			} else if (itemStep < s) {
				circle.style.background = "#e0edff"; circle.style.color = "#3b7ef8"; circle.style.borderColor = "#3b7ef8";
				text.style.fontWeight = "500"; text.style.color = "#4b5563";
			} else {
				circle.style.background = "#f3f4f6"; circle.style.color = "#9ca3af"; circle.style.borderColor = "#e5e7eb";
				text.style.fontWeight = "500"; text.style.color = "#9ca3af";
			}
		});

		if (backBtn) backBtn.style.display = s > 1 ? "inline-block" : "none";
		if (nextBtn) nextBtn.style.display = s < 5 ? "inline-block" : "none";
		if (saveBtn) saveBtn.style.display = s === 5 ? "inline-block" : "none";

		if (s === 5) renderReview();
	};

	rootEl.querySelectorAll(".cm-wiz-step-item").forEach(item => {
		item.addEventListener("click", () => {
			const targetStep = parseInt(item.dataset.step);
			if (targetStep < wizStep) {
				setStep(targetStep);
			} else if (targetStep > wizStep) {
				for (let checkS = wizStep; checkS < targetStep; checkS++) {
					if (!validateStep(checkS)) return;
				}
				setStep(targetStep);
			}
		});
	});

	if (nextBtn) {
		nextBtn.addEventListener("click", (e) => {
			e.preventDefault();
			if (!validateStep(wizStep)) return;

			if (wizStep === 2 && emailInput && emailInput.value.trim()) {
				emailsArr.push({ email_id: emailInput.value.trim(), is_primary: emailPrimChk && emailPrimChk.checked ? 1 : 0 });
				emailInput.value = "";
				if (emailPrimChk) emailPrimChk.checked = false;
				renderEmails();
			} else if (wizStep === 3 && phoneInput && phoneInput.value.trim()) {
				phonesArr.push({ phone: phoneInput.value.trim(), is_primary_phone: phonePrimPhoneChk && phonePrimPhoneChk.checked ? 1 : 0, is_primary_mobile_no: phonePrimMobChk && phonePrimMobChk.checked ? 1 : 0 });
				phoneInput.value = "";
				if (phonePrimPhoneChk) phonePrimPhoneChk.checked = false;
				if (phonePrimMobChk) phonePrimMobChk.checked = false;
				renderPhones();
			}
			if (wizStep < 5) setStep(wizStep + 1);
		});
	}

	if (backBtn) {
		backBtn.addEventListener("click", (e) => {
			e.preventDefault();
			if (wizStep > 1) setStep(wizStep - 1);
		});
	}

	if (cancelBtn) {
		cancelBtn.addEventListener("click", (e) => {
			e.preventDefault();
			if (typeof onCancelCallback === "function") onCancelCallback();
		});
	}

	const addEmailBtn = rootEl.querySelector(".cm-new-email-add-btn") || rootEl.querySelector("#cm-new-email-add-btn");
	if (addEmailBtn) {
		addEmailBtn.addEventListener("click", (e) => {
			e.preventDefault();
			const val = emailInput ? emailInput.value.trim() : "";
			if (!val) { frappe.show_alert({ message: "Please enter an email.", indicator: "orange" }); return; }
			emailsArr.push({ email_id: val, is_primary: emailPrimChk && emailPrimChk.checked ? 1 : 0 });
			emailInput.value = "";
			if (emailPrimChk) emailPrimChk.checked = false;
			renderEmails();
		});
	}

	const addPhoneBtn = rootEl.querySelector(".cm-new-phone-add-btn") || rootEl.querySelector("#cm-new-phone-add-btn");
	if (addPhoneBtn) {
		addPhoneBtn.addEventListener("click", (e) => {
			e.preventDefault();
			const val = phoneInput ? phoneInput.value.trim() : "";
			if (!val) { frappe.show_alert({ message: "Please enter a phone number.", indicator: "orange" }); return; }
			phonesArr.push({ phone: val, is_primary_phone: phonePrimPhoneChk && phonePrimPhoneChk.checked ? 1 : 0, is_primary_mobile_no: phonePrimMobChk && phonePrimMobChk.checked ? 1 : 0 });
			phoneInput.value = "";
			if (phonePrimPhoneChk) phonePrimPhoneChk.checked = false;
			if (phonePrimMobChk) phonePrimMobChk.checked = false;
			renderPhones();
		});
	}

	if (desigSel) {
		desigSel.addEventListener("change", () => {
			if (desigCustom) desigCustom.style.display = desigSel.value === "Custom" ? "block" : "none";
		});
	}
	if (deptSel) {
		deptSel.addEventListener("change", () => {
			if (deptCustom) deptCustom.style.display = deptSel.value === "Custom" ? "block" : "none";
		});
	}

	if (saveBtn) {
		saveBtn.addEventListener("click", (e) => {
			e.preventDefault();
			const fnameVal = fnameInput ? fnameInput.value.trim() : "";
			const lnameVal = lnameInput ? lnameInput.value.trim() : "";
			if (!fnameVal) {
				frappe.show_alert({ message: "First name is required.", indicator: "orange" });
				setStep(1);
				return;
			}

			const desigVal = (desigSel && desigSel.value === "Custom") ? (desigCustom?.value || "").trim() : (desigSel?.value || "").trim();
			const deptVal = (deptSel && deptSel.value === "Custom") ? (deptCustom?.value || "").trim() : (deptSel?.value || "").trim();
			const statusVal = statusSel ? statusSel.value : "Open";
			const genderVal = genderSel ? genderSel.value : "";

			if (desigSel && !desigVal) {
				frappe.show_alert({ message: "Designation is required.", indicator: "orange" });
				setStep(4);
				return;
			}
			if (deptSel && !deptVal) {
				frappe.show_alert({ message: "Department is required.", indicator: "orange" });
				setStep(4);
				return;
			}
			if (genderSel && !genderVal) {
				frappe.show_alert({ message: "Gender is required.", indicator: "orange" });
				setStep(4);
				return;
			}
			const linkedinVal = linkedinInput ? linkedinInput.value.trim() : "";
			const dobVal = dobInput ? dobInput.value : "";
			const isPrimaryVal = primaryChk && primaryChk.checked ? 1 : 0;
			const isTpoc = tpocChk && tpocChk.checked ? 1 : 0;
			const addressVal = rootEl.querySelector(".cm-address")?.value || "";

			const fullName = [fnameVal, lnameVal].filter(Boolean).join(" ");

			if (saveBtn.disabled) return;
			saveBtn.innerHTML = "Saving...";
			saveBtn.disabled = true;

			let links = [];
			let companyName = "";

			if (options && options.linkDoctype && options.linkName) {
				links.push({ link_doctype: options.linkDoctype, link_name: options.linkName });
				companyName = options.linkName;
			} else if (typeof escalateSelectedVendorPartner !== "undefined" && escalateSelectedVendorPartner && (typeof currentContactContext !== "undefined" && currentContactContext === "vendor")) {
				links.push({ link_doctype: "Supplier", link_name: escalateSelectedVendorPartner });
				companyName = escalateSelectedVendorPartner;
			} else {
				const customerId = (typeof selectedCustomer !== "undefined" && selectedCustomer) ? (selectedCustomer.name || selectedCustomer.id || "") : "";
				if (customerId) {
					links.push({ link_doctype: "Customer", link_name: customerId });
					companyName = customerId;
				}
			}

			const primaryEmailObj = emailsArr.find(e => e.is_primary) || emailsArr[0];
			const primaryPhoneObj = phonesArr.find(p => p.is_primary_mobile_no || p.is_primary_phone) || phonesArr[0];
			const emailVal = primaryEmailObj ? primaryEmailObj.email_id : "";
			const phoneVal = primaryPhoneObj ? primaryPhoneObj.phone : "";

			const docPayload = {
				doctype: "Contact",
				status: statusVal || "Open",
				first_name: fnameVal,
				last_name: lnameVal,
				designation: desigVal,
				company_name: companyName,
				email_ids: emailsArr.map(e => ({ email_id: e.email_id, is_primary: e.is_primary ? 1 : 0 })),
				phone_nos: phonesArr.map(p => ({ phone: p.phone, is_primary_phone: p.is_primary_phone ? 1 : 0, is_primary_mobile_no: p.is_primary_mobile_no ? 1 : 0 })),
				links: links
			};
			if (deptVal) docPayload.department = deptVal;
			if (genderVal) docPayload.gender = genderVal;
			if (linkedinVal) docPayload.custom_linked_in = linkedinVal;
			if (dobVal) docPayload.date_of_birth = dobVal;
			if (isPrimaryVal) docPayload.is_primary_contact = isPrimaryVal;
			if (addressVal) docPayload.address = addressVal;

			frappe.call({
				method: "frappe.client.insert",
				args: { doc: docPayload },
				callback: (r) => {
					saveBtn.innerHTML = "✓ Save Contact";
					saveBtn.disabled = false;
					if (r.message && typeof onSaveCallback === "function") {
						onSaveCallback({
							name: r.message.name,
							fullName: fullName,
							email_id: emailVal,
							mobile_no: phoneVal,
							designation: desigVal,
							tpoc: isTpoc
						});
					} else if (!r.message) {
						frappe.show_alert({ message: "Failed to create contact.", indicator: "red" });
					}
				},
				error: (err) => {
					saveBtn.innerHTML = "✓ Save Contact";
					saveBtn.disabled = false;
					console.error(err);
				}
			});
		});
	}

	renderEmails();
	renderPhones();
	setStep(1);
};

/* ─── CONTACT WIZARD MODAL HELPERS (from customer_list) ─── */
let contactWizStep = 1;
let contactEmails = [];
let contactPhones = [];

window.initContactWizard = function () {
	contactWizStep = 1;
	contactEmails = [];
	contactPhones = [];

	if (document.getElementById("cm-first-name")) document.getElementById("cm-first-name").value = "";
	if (document.getElementById("cm-last-name")) document.getElementById("cm-last-name").value = "";
	if (document.getElementById("cm-new-email")) document.getElementById("cm-new-email").value = "";
	if (document.getElementById("cm-new-email-primary")) document.getElementById("cm-new-email-primary").checked = false;
	if (document.getElementById("cm-new-phone")) document.getElementById("cm-new-phone").value = "";
	if (document.getElementById("cm-new-phone-primary-phone")) document.getElementById("cm-new-phone-primary-phone").checked = false;
	if (document.getElementById("cm-new-phone-primary-mobile")) document.getElementById("cm-new-phone-primary-mobile").checked = false;
	if (document.getElementById("cm-status")) document.getElementById("cm-status").value = "Open";
	if (document.getElementById("cm-gender")) document.getElementById("cm-gender").value = "";
	if (document.getElementById("cm-linkedin")) document.getElementById("cm-linkedin").value = "";
	if (document.getElementById("cm-dob")) document.getElementById("cm-dob").value = "";
	if (document.getElementById("cm-is-primary")) document.getElementById("cm-is-primary").checked = false;
	if (document.getElementById("m-contact-tpoc")) document.getElementById("m-contact-tpoc").checked = false;

	const desigSelect = document.getElementById("cm-designation-select");
	const desigCustom = document.getElementById("cm-designation-custom");
	if (desigSelect) desigSelect.value = "";
	if (desigCustom) { desigCustom.value = ""; desigCustom.style.display = "none"; }

	const deptSelect = document.getElementById("cm-department-select");
	const deptCustom = document.getElementById("cm-department-custom");
	if (deptSelect) deptSelect.value = "";
	if (deptCustom) { deptCustom.value = ""; deptCustom.style.display = "none"; }

	const addrSelect = document.getElementById("cm-address");
	if (addrSelect) {
		addrSelect.innerHTML = '<option value="">-- Select Address --</option>';
		if (typeof selectedCustomer !== "undefined" && selectedCustomer && selectedCustomer.addresses && Array.isArray(selectedCustomer.addresses)) {
			selectedCustomer.addresses.forEach(item => {
				const opt = document.createElement("option");
				opt.value = item.id || item.name;
				opt.innerText = `${item.address_title || item.id || item.name} (${item.address_type || 'Address'})`;
				addrSelect.appendChild(opt);
			});
		}
	}

	window.renderModalEmails();
	window.renderModalPhones();
	window.setContactWizStep(1);
};

window.setContactWizStep = function (step) {
	contactWizStep = step;

	document.querySelectorAll("#pane-add-manually .cm-wiz-panel").forEach(panel => {
		const pNum = parseInt(panel.dataset.panel);
		panel.style.display = pNum === step ? "block" : "none";
	});

	document.querySelectorAll("#pane-add-manually .cm-wiz-step-item").forEach(item => {
		const itemStep = parseInt(item.dataset.step);
		const circle = item.querySelector(".step-circle");
		const text = item.querySelector("span");

		if (!circle || !text) return;

		if (itemStep === step) {
			circle.style.background = "#3b7ef8";
			circle.style.color = "white";
			circle.style.borderColor = "#3b7ef8";
			text.style.fontWeight = "700";
			text.style.color = "#1f2937";
		} else if (itemStep < step) {
			circle.style.background = "#e0edff";
			circle.style.color = "#3b7ef8";
			circle.style.borderColor = "#3b7ef8";
			text.style.fontWeight = "500";
			text.style.color = "#4b5563";
		} else {
			circle.style.background = "#f3f4f6";
			circle.style.color = "#9ca3af";
			circle.style.borderColor = "#e5e7eb";
			text.style.fontWeight = "500";
			text.style.color = "#9ca3af";
		}
	});

	const backBtn = document.getElementById("cust-contact-modal-back");
	const nextBtn = document.getElementById("cust-contact-modal-next");
	const saveBtn = document.getElementById("cust-contact-modal-save");

	if (backBtn) backBtn.style.display = step > 1 ? "inline-block" : "none";
	if (nextBtn) nextBtn.style.display = step < 5 ? "inline-block" : "none";
	if (saveBtn) saveBtn.style.display = step === 5 ? "inline-block" : "none";

	if (step === 5) {
		window.renderWizReviewSummary();
	}
};

window.renderModalEmails = function () {
	const container = document.getElementById("cm-emails-list");
	if (!container) return;
	if (!contactEmails.length) {
		container.innerHTML = `
			<div style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 16px; border: 1px dashed #d1d5db; border-radius: 8px; background: #f9fafb; text-align: center;">
				<span style="font-size: 12.5px; color: #6b7280; font-weight: 500;">No email addresses added yet.</span>
			</div>
		`;
		return;
	}

	container.innerHTML = contactEmails.map((email, idx) => `
		<div style="display: flex; align-items: center; justify-content: space-between; padding: 8px 12px; background: #f3f4f6; border: 1px solid #e5e7eb; border-radius: 8px; font-size: 13px;">
			<div style="display: flex; align-items: center; gap: 8px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
				<span style="font-weight: 600; color: #1f2937;">${escapeHtml(email.email_id)}</span>
				${email.is_primary ? `<span style="font-size: 9px; font-weight: 700; text-transform: uppercase; padding: 2px 6px; border-radius: 4px; background: #e0edff; color: #3b7ef8;">Primary</span>` : ""}
			</div>
			<button type="button" class="btn btn-link text-danger p-0 cm-delete-email-btn" data-index="${idx}" style="font-size: 13px; text-decoration: none;">✕</button>
		</div>
	`).join("");

	container.querySelectorAll(".cm-delete-email-btn").forEach(btn => {
		btn.addEventListener("click", () => {
			const idx = parseInt(btn.dataset.index);
			contactEmails.splice(idx, 1);
			window.renderModalEmails();
		});
	});
};

window.renderModalPhones = function () {
	const container = document.getElementById("cm-phones-list");
	if (!container) return;
	if (!contactPhones.length) {
		container.innerHTML = `
			<div style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 16px; border: 1px dashed #d1d5db; border-radius: 8px; background: #f9fafb; text-align: center;">
				<span style="font-size: 12.5px; color: #6b7280; font-weight: 500;">No phone numbers added yet.</span>
			</div>
		`;
		return;
	}

	container.innerHTML = contactPhones.map((phone, idx) => {
		let badges = "";
		if (phone.is_primary_phone) badges += `<span style="font-size: 9px; font-weight: 700; text-transform: uppercase; padding: 2px 6px; border-radius: 4px; background: #e0edff; color: #3b7ef8; margin-left: 4px;">Primary Phone</span>`;
		if (phone.is_primary_mobile_no) badges += `<span style="font-size: 9px; font-weight: 700; text-transform: uppercase; padding: 2px 6px; border-radius: 4px; background: #e0f2fe; color: #0369a1; margin-left: 4px;">Primary Mobile</span>`;
		return `
		<div style="display: flex; align-items: center; justify-content: space-between; padding: 8px 12px; background: #f3f4f6; border: 1px solid #e5e7eb; border-radius: 8px; font-size: 13px;">
			<div style="display: flex; align-items: center; gap: 8px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
				<span style="font-weight: 600; color: #1f2937;">${escapeHtml(phone.phone)}</span>
				${badges}
			</div>
			<button type="button" class="btn btn-link text-danger p-0 cm-delete-phone-btn" data-index="${idx}" style="font-size: 13px; text-decoration: none;">✕</button>
		</div>`;
	}).join("");

	container.querySelectorAll(".cm-delete-phone-btn").forEach(btn => {
		btn.addEventListener("click", () => {
			const idx = parseInt(btn.dataset.index);
			contactPhones.splice(idx, 1);
			window.renderModalPhones();
		});
	});
};

window.renderWizReviewSummary = function () {
	const reviewDiv = document.getElementById("cm-review-summary");
	if (!reviewDiv) return;

	const firstName = (document.getElementById("cm-first-name")?.value || "").trim();
	const lastName = (document.getElementById("cm-last-name")?.value || "").trim();

	const desigSel = document.getElementById("cm-designation-select");
	const desigVal = (desigSel && desigSel.value === "Custom")
		? (document.getElementById("cm-designation-custom")?.value || "").trim()
		: (desigSel?.value || "").trim();

	const deptSel = document.getElementById("cm-department-select");
	const deptVal = (deptSel && deptSel.value === "Custom")
		? (document.getElementById("cm-department-custom")?.value || "").trim()
		: (deptSel?.value || "").trim();

	const status = document.getElementById("cm-status")?.value || "Open";
	const gender = document.getElementById("cm-gender")?.value || "—";
	const linkedin = (document.getElementById("cm-linkedin")?.value || "").trim();
	const dob = document.getElementById("cm-dob")?.value || "—";
	const isPrimary = document.getElementById("cm-is-primary")?.checked;
	const isTpoc = document.getElementById("m-contact-tpoc")?.checked;
	const companyName = (typeof selectedCustomer !== "undefined" && selectedCustomer ? selectedCustomer.name : "") || "—";

	const fullName = [firstName, lastName].filter(Boolean).join(" ") || "—";

	let emailsHtml = contactEmails.length
		? contactEmails.map(e => `
			<div style="display: flex; justify-content: space-between; align-items: center; padding: 6px 10px; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 6px; font-size: 12px;">
				<span style="font-weight: 500; color: #1f2937;">${escapeHtml(e.email_id)}</span>
				${e.is_primary ? "<span style='font-size: 8.5px; padding: 2px 6px; font-weight: 700; background:#e0edff; color:#3b7ef8; border-radius:3px;'>Primary</span>" : ""}
			</div>
		`).join("")
		: `<div style="text-align: center; color: #9ca3af; padding: 8px; font-size: 12px;">No emails added.</div>`;

	let phonesHtml = contactPhones.length
		? contactPhones.map(p => {
			let details = [];
			if (p.is_primary_phone) details.push("Phone");
			if (p.is_primary_mobile_no) details.push("Mobile");
			const badge = details.length ? `<span style='font-size: 8.5px; padding: 2px 6px; font-weight: 700; background:#e0edff; color:#3b7ef8; border-radius:3px;'>Primary ${details.join("/")}</span>` : "";
			return `
			<div style="display: flex; justify-content: space-between; align-items: center; padding: 6px 10px; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 6px; font-size: 12px;">
				<span style="font-weight: 500; color: #1f2937;">${escapeHtml(p.phone)}</span>
				${badge}
			</div>`;
		}).join("")
		: `<div style="text-align: center; color: #9ca3af; padding: 8px; font-size: 12px;">No phone numbers added.</div>`;

	reviewDiv.innerHTML = `
		<h4 style="margin: 0 0 12px 0; font-weight: 700; font-size: 14px; color: #3b7ef8;">✓ Review details before saving</h4>
		<div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:12px;">
			<div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px; font-size: 12.5px;">
				<div style="font-weight: 700; color: #3b7ef8; margin-bottom: 8px; border-bottom: 1px solid #e5e7eb; padding-bottom: 4px;">General Info</div>
				<div style="display: flex; justify-content: space-between; margin-bottom:4px;"><span style="color: #6b7280;">Name:</span> <strong>${escapeHtml(fullName)}</strong></div>
				<div style="display: flex; justify-content: space-between; margin-bottom:4px;"><span style="color: #6b7280;">Company:</span> <strong>${escapeHtml(companyName)}</strong></div>
				<div style="display: flex; justify-content: space-between; margin-bottom:4px;"><span style="color: #6b7280;">Designation:</span> <strong>${escapeHtml(desigVal || "—")}</strong></div>
				<div style="display: flex; justify-content: space-between; margin-bottom:4px;"><span style="color: #6b7280;">Department:</span> <strong>${escapeHtml(deptVal || "—")}</strong></div>
				<div style="display: flex; justify-content: space-between;"><span style="color: #6b7280;">Gender:</span> <strong>${escapeHtml(gender)}</strong></div>
			</div>
			<div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px; font-size: 12.5px;">
				<div style="font-weight: 700; color: #3b7ef8; margin-bottom: 8px; border-bottom: 1px solid #e5e7eb; padding-bottom: 4px;">Settings & Flags</div>
				<div style="display: flex; justify-content: space-between; margin-bottom:4px;"><span style="color: #6b7280;">Status:</span> <strong>${escapeHtml(status)}</strong></div>
				<div style="display: flex; justify-content: space-between; margin-bottom:4px;"><span style="color: #6b7280;">Date of Birth:</span> <strong>${escapeHtml(dob)}</strong></div>
				<div style="display: flex; justify-content: space-between; margin-bottom:4px;"><span style="color: #6b7280;">Primary Contact:</span> <strong>${isPrimary ? "Yes" : "No"}</strong></div>
				<div style="display: flex; justify-content: space-between; margin-bottom:4px;"><span style="color: #6b7280;">TPOC:</span> <strong>${isTpoc ? "Yes" : "No"}</strong></div>
				<div style="display: flex; justify-content: space-between;"><span style="color: #6b7280;">LinkedIn:</span> <strong>${escapeHtml(linkedin || "—")}</strong></div>
			</div>
		</div>
		<div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
			<div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px; font-size: 12.5px;">
				<div style="font-weight: 700; color: #3b7ef8; margin-bottom: 8px; border-bottom: 1px solid #e5e7eb; padding-bottom: 4px;">Emails</div>
				<div style="display:flex; flex-direction:column; gap:6px;">${emailsHtml}</div>
			</div>
			<div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px; font-size: 12.5px;">
				<div style="font-weight: 700; color: #3b7ef8; margin-bottom: 8px; border-bottom: 1px solid #e5e7eb; padding-bottom: 4px;">Phone Numbers</div>
				<div style="display:flex; flex-direction:column; gap:6px;">${phonesHtml}</div>
			</div>
		</div>
	`;
};

window.saveContactWizard = function () {
	const fnameVal = (document.getElementById("cm-first-name")?.value || "").trim();
	const lnameVal = (document.getElementById("cm-last-name")?.value || "").trim();

	if (!fnameVal) {
		frappe.show_alert({ message: "First name is required.", indicator: "orange" });
		window.setContactWizStep(1);
		return;
	}

	const desigSel = document.getElementById("cm-designation-select");
	const desigVal = (desigSel && desigSel.value === "Custom")
		? (document.getElementById("cm-designation-custom")?.value || "").trim()
		: (desigSel?.value || "").trim();

	const deptSel = document.getElementById("cm-department-select");
	const deptVal = (deptSel && deptSel.value === "Custom")
		? (document.getElementById("cm-department-custom")?.value || "").trim()
		: (deptSel?.value || "").trim();

	const statusVal = document.getElementById("cm-status")?.value || "Open";
	const genderVal = document.getElementById("cm-gender")?.value || "";
	const linkedinVal = (document.getElementById("cm-linkedin")?.value || "").trim();
	const dobVal = document.getElementById("cm-dob")?.value || "";
	const isPrimaryVal = document.getElementById("cm-is-primary")?.checked ? 1 : 0;
	const tpocChk = document.getElementById("m-contact-tpoc");
	const isTpoc = tpocChk && tpocChk.checked ? 1 : 0;
	const addressVal = document.getElementById("cm-address")?.value || "";

	const fullName = [fnameVal, lnameVal].filter(Boolean).join(" ");
	const saveBtn = document.getElementById("cust-contact-modal-save");

	if (saveBtn) {
		saveBtn.innerHTML = 'Saving...';
		saveBtn.disabled = true;
	}

	let links = [];
	const customerId = (typeof selectedCustomer !== "undefined" && selectedCustomer) ? (selectedCustomer.name || selectedCustomer.id || "") : "";
	if (customerId) {
		links.push({ link_doctype: "Customer", link_name: customerId });
	}

	const primaryEmailObj = contactEmails.find(e => e.is_primary) || contactEmails[0];
	const primaryPhoneObj = contactPhones.find(p => p.is_primary_mobile_no || p.is_primary_phone) || contactPhones[0];

	const emailVal = primaryEmailObj ? primaryEmailObj.email_id : "";
	const phoneVal = primaryPhoneObj ? primaryPhoneObj.phone : "";

	const docPayload = {
		doctype: "Contact",
		status: statusVal || "Open",
		first_name: fnameVal,
		last_name: lnameVal,
		designation: desigVal,
		company_name: customerId,
		email_ids: contactEmails.map(e => ({ email_id: e.email_id, is_primary: e.is_primary ? 1 : 0 })),
		phone_nos: contactPhones.map(p => ({ phone: p.phone, is_primary_phone: p.is_primary_phone ? 1 : 0, is_primary_mobile_no: p.is_primary_mobile_no ? 1 : 0 })),
		links: links
	};

	if (deptVal) docPayload.department = deptVal;
	if (genderVal) docPayload.gender = genderVal;
	if (linkedinVal) docPayload.custom_linked_in = linkedinVal;
	if (dobVal) docPayload.date_of_birth = dobVal;
	if (isPrimaryVal) docPayload.is_primary_contact = isPrimaryVal;
	if (addressVal) docPayload.address = addressVal;

	frappe.call({
		method: "frappe.client.insert",
		args: {
			doc: docPayload
		},
		callback: (r) => {
			if (saveBtn) {
				saveBtn.innerHTML = '✓ Save Contact';
				saveBtn.disabled = false;
			}
			if (r.message) {
				if (currentContactContext === "detail") {
					const issueName = (typeof frappe !== "undefined" && frappe.get_route && frappe.get_route()[1]) || (typeof selectedTicketId !== "undefined" ? selectedTicketId : "");
					if (issueName && typeof addContactToIssue === "function") {
						addContactToIssue(issueName, r.message.name, emailVal, phoneVal, desigVal, isTpoc);
					} else {
						frappe.show_alert({ message: `Contact "${fullName}" created!`, indicator: "green" });
					}
				} else if (currentContactContext === "vendor") {
					const isPoc = isTpoc || (typeof escalateContacts !== "undefined" && escalateContacts.length === 0 ? 1 : 0);
					if (typeof escalateContacts !== "undefined" && Array.isArray(escalateContacts)) {
						if (isPoc === 1) {
							escalateContacts.forEach(ec => ec.is_poc = 0);
						}
						escalateContacts.push({
							contact_person_name: fullName,
							email_id: emailVal,
							contact_number: phoneVal,
							is_poc: isPoc
						});
						if (typeof renderEscalateContacts === "function") {
							renderEscalateContacts();
						}
					}
					frappe.show_alert({ message: `Vendor contact "${fullName}" added!`, indicator: "green" });
				} else {
					window.addContactToSelection({
						name: r.message.name,
						fullName: fullName,
						email_id: emailVal,
						mobile_no: phoneVal,
						designation: desigVal,
						tpoc: isTpoc
					});
					frappe.show_alert({ message: `Contact "${fullName}" created successfully!`, indicator: "green" });
				}
				window.closeContactModal();
			} else {
				frappe.show_alert({ message: "Failed to create contact.", indicator: "red" });
			}
		},
		error: (err) => {
			if (saveBtn) {
				saveBtn.innerHTML = '✓ Save Contact';
				saveBtn.disabled = false;
			}
			console.error("Save contact error:", err);
		}
	});
};

window.switchContactTab = function (tabName) {
	const tabExisting = document.getElementById("tab-existing-contacts");
	const tabManual = document.getElementById("tab-add-manually");
	const paneExisting = document.getElementById("pane-existing-contacts");
	const paneManual = document.getElementById("pane-add-manually");
	const sharedFooter = document.getElementById("contact-modal-shared-footer");

	if (tabName === "existing") {
		if (tabExisting) tabExisting.classList.add("active");
		if (tabManual) tabManual.classList.remove("active");
		if (paneExisting) paneExisting.classList.add("active");
		if (paneManual) paneManual.classList.remove("active");
		if (sharedFooter) sharedFooter.style.display = "flex";
		window.renderExistingContactsInModal();
	} else {
		if (tabExisting) tabExisting.classList.remove("active");
		if (tabManual) tabManual.classList.add("active");
		if (paneExisting) paneExisting.classList.remove("active");
		if (paneManual) paneManual.classList.add("active");
		if (sharedFooter) sharedFooter.style.display = "none";
		const pMan = document.getElementById("pane-add-manually");
		if (pMan) {
			pMan.innerHTML = window.getContactWizardHTML();
			window.setupContactWizardInElement(
				pMan,
				(createdContact) => {
					window.addContactToSelection(createdContact);
					window.closeContactModal();
				},
				() => window.closeContactModal()
			);
		}
	}
};

// Subscription Modal Functions
// Subscription Modal Functions
window.openSubscriptionModal = function () {
	const modal = document.getElementById("subscription-modal");
	if (modal) modal.style.display = "flex";
	const searchInput = document.getElementById("sub-search-input");
	if (searchInput) searchInput.value = "";
	window.renderSubscriptionList();
};

window.closeSubscriptionModal = function () {
	const modal = document.getElementById("subscription-modal");
	if (modal) modal.style.display = "none";
};

window.filterSubscriptions = function (query) {
	window.renderSubscriptionList(query);
};

window.renderSubscriptionList = function (filterQuery = "") {
	const list = document.getElementById("subscription-list");
	if (!list) return;

	let items = customerRenewals || [];

	if (filterQuery.trim()) {
		const q = filterQuery.toLowerCase().trim();
		items = items.filter(s =>
			(s.product_name || "").toLowerCase().includes(q) ||
			(s.name || "").toLowerCase().includes(q) ||
			(s.sla_product || "").toLowerCase().includes(q)
		);
	}

	if (!items.length) {
		list.innerHTML = `<div style="padding:16px; color:var(--muted); font-size:13px; text-align:center;">${filterQuery ? 'No matching subscriptions found.' : 'No active subscriptions or assets found for this customer.'}</div>`;
		return;
	}

	const SUBIC = {
		Hardware: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2"/>',
		Software: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
		SaaS: '<path d="M18 10h-1.26A8 8 0 109 20h9a5 5 0 000-10z"/>',
		Networking: '<rect x="2" y="2" width="6" height="6" rx="1"/><rect x="16" y="2" width="6" height="6" rx="1"/><rect x="9" y="16" width="6" height="6" rx="1"/><line x1="5" y1="8" x2="5" y2="14"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="5" y1="14" x2="12" y2="19"/><line x1="19" y1="14" x2="12" y2="19"/>'
	};
	const SUBBG = { Hardware: 'rgba(47,77,224,.1)', Software: 'rgba(18,119,196,.1)', SaaS: 'rgba(26,143,92,.1)', Networking: 'rgba(184,120,0,.1)' };
	const SUBCOL = { Hardware: '#2f4de0', Software: '#1277c4', SaaS: '#1a8f5c', Networking: '#b87800' };

	let html = '';
	items.forEach((s) => {
		const type = getProductType(s.product_name || s.name);
		const days = getDaysLeft(s.end_date);

		let expL = "";
		let expC = "exp-ok";
		let expIcon = "✓";
		if (days >= 9999) {
			expL = "Perpetual";
			expC = "exp-ok";
			expIcon = "∞";
		} else if (days < 0) {
			expL = "EXPIRED";
			expC = "exp-dead";
			expIcon = "✕";
		} else if (days <= 60) {
			expL = `${days}d left`;
			expC = "exp-warn";
			expIcon = "⚠";
		} else {
			expL = `${days}d left`;
			expC = "exp-ok";
			expIcon = "✓";
		}

		const isSelected = activeSub && activeSub.name === s.name ? "sel" : "";

		html += `
			<div class="renewal-card ${isSelected}" onclick="pickSub(this,'${s.name}')" style="min-height:auto !important; padding:16px;">

				<div class="renewal-title" style="font-size:15px; font-weight:700; color:var(--text); line-height:1.3; margin-bottom:8px;">
					${s.product_name || ""} - <span class="${expC}" style="font-size:13px; font-weight:600;">${expL}</span>
				</div>

				<div class="renewal-details" style="display:flex; align-items:center; gap:8px; font-size:12px; color:var(--muted-2); font-weight:500;">
					<span style="font-weight: 600; color: var(--text-soft);">${s.name}</span>
					<span>||</span>
					<span style="font-weight: 700; color: var(--accent);">${s.total_quantity || 0}</span>
					<span>||</span>
					<span style="font-weight: 600; color: var(--text-soft);">${frappe.datetime.str_to_user(s.end_date || "")}</span>
				</div>

			</div>
		`;
	});
	list.innerHTML = html;
};

window.resetQueryTypesToDefault = function () {
	window.activeQueryTypes = QUERY_TYPES;

	const catSelect = document.getElementById("f-cat");
	if (catSelect) {
		catSelect.innerHTML = '<option value="">— Select category —</option>' +
			QUERY_TYPES.map(q => `<option value="${q.id}">${q.name}</option>`).join('');
		catSelect.value = "";
		$(catSelect).trigger("change");
	}
	window.renderSelectedQueryType();
};

window.loadDynamicQueryTypes = function () {
	if (!activeSub) {
		window.resetQueryTypesToDefault();
		return;
	}

	frappe.call({
		method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_sla_tasks_for_subscription",
		args: {
			subscription_name: activeSub.name
		},
		callback: function (r) {
			const tasks = r.message || [];
			if (tasks.length) {
				window.activeQueryTypes = tasks.map(t => ({
					id: t.task_name,
					name: t.task_name,
					desc: t.description || `Sequence: ${t.sequence}`,
					icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"/><path d="M9 12l2 2 4-4"/></svg>',
					color: "var(--accent)",
					bg: "var(--accent-soft)"
				}));
			} else {
				window.activeQueryTypes = QUERY_TYPES;
			}

			const catSelect = document.getElementById("f-cat");
			if (catSelect) {
				catSelect.innerHTML = '<option value="">— Select category —</option>' +
					window.activeQueryTypes.map(q => `<option value="${q.id}">${q.name}</option>`).join('');
				catSelect.value = "";
				$(catSelect).trigger("change");
			}
			window.renderSelectedQueryType();
		}
	});
};

window.pickSub = function (element, subName) {
	const item = customerRenewals.find(s => s.name === subName);
	if (!item) return;

	activeSub = item;

	activeRenewalsData = [{
		item: item.product_name,
		start_date: item.start_date,
		end_date: item.end_date,
		quantity: item.total_quantity,
		amount: item.total_amount,
		renewal_id: item.name
	}];

	// Update display
	window.renderSelectedSubscription();

	// Update step display
	upd('s-sub', item.product_name);

	// Hide error message explicitly
	const errEl = document.getElementById('e-sub');
	if (errEl) {
		errEl.classList.remove('show');
		errEl.style.display = 'none';
	}

	// Refresh modal to show selection state
	window.renderSubscriptionList();

	// Close modal
	window.closeSubscriptionModal();

	// Load dynamic query types based on SLA tasks for the selected subscription
	window.loadDynamicQueryTypes();
};

window.clearSelectedSub = function () {
	activeSub = null;
	window.renderSelectedSubscription();

	// Hide error before opening modal
	const errEl = document.getElementById('e-sub');
	if (errEl) {
		errEl.classList.remove('show');
		errEl.style.display = 'none';
	}

	upd('s-sub', '—');
	window.resetQueryTypesToDefault();
	window.openSubscriptionModal();
};

window.renderSelectedSubscription = function () {
	const card = document.getElementById("selected-sub-card");
	if (!card) return;

	card.replaceChildren();

	if (!activeSub) {
		card.classList.add("placeholder-state");
		card.style.borderStyle = "dashed";

		const leftWrap = document.createElement("div");
		leftWrap.className = "smc-left";

		const ico = document.createElement("div");
		ico.className = "smc-ico";
		ico.style.background = "var(--surface-3)";
		ico.style.color = "var(--muted-2)";
		ico.style.borderRadius = "10px";
		ico.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>';
		leftWrap.appendChild(ico);

		const info = document.createElement("div");
		info.className = "smc-info";

		const name = document.createElement("div");
		name.className = "smc-title";
		name.style.color = "var(--muted-2)";
		name.textContent = "Select Subscription / Asset";
		info.appendChild(name);

		const sub = document.createElement("div");
		sub.className = "smc-sub";
		sub.textContent = "Choose an active subscription or asset for this ticket";
		info.appendChild(sub);

		leftWrap.appendChild(info);
		card.appendChild(leftWrap);
		return;
	}

	card.classList.remove("placeholder-state");
	card.style.borderStyle = "solid";

	const type = getProductType(activeSub.product_name || activeSub.name);
	const SUBIC = {
		Hardware: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2"/></svg>',
		Software: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
		SaaS: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 10h-1.26A8 8 0 109 20h9a5 5 0 000-10z"/></svg>',
		Networking: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="2" width="6" height="6" rx="1"/><rect x="16" y="2" width="6" height="6" rx="1"/><rect x="9" y="16" width="6" height="6" rx="1"/><line x1="5" y1="8" x2="5" y2="14"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="5" y1="14" x2="12" y2="19"/><line x1="19" y1="14" x2="12" y2="19"/></svg>'
	};
	const SUBBG = { Hardware: 'rgba(47,77,224,.1)', Software: 'rgba(18,119,196,.1)', SaaS: 'rgba(26,143,92,.1)', Networking: 'rgba(184,120,0,.1)' };
	const SUBCOL = { Hardware: '#2f4de0', Software: '#1277c4', SaaS: '#1a8f5c', Networking: '#b87800' };

	const iconHtml = SUBIC[type] || SUBIC.Software;
	const bgVal = SUBBG[type] || SUBBG.Software;
	const colVal = SUBCOL[type] || SUBCOL.Software;

	const leftWrap = document.createElement("div");
	leftWrap.className = "smc-left";

	const ico = document.createElement("div");
	ico.className = "smc-ico";
	ico.style.background = bgVal;
	ico.style.color = colVal;
	ico.innerHTML = iconHtml;
	leftWrap.appendChild(ico);

	const info = document.createElement("div");
	info.className = "smc-info";

	const name = document.createElement("div");
	name.className = "smc-title";
	name.style.color = "var(--accent)";
	name.textContent = activeSub.product_name;
	info.appendChild(name);

	const sub = document.createElement("div");
	sub.className = "smc-sub";
	const formattedDate = frappe.datetime.str_to_user(activeSub.end_date || "");
	sub.innerHTML = `${activeSub.name} · Qty: <strong>${activeSub.total_quantity || 0}</strong> · Exp: ${formattedDate}`;
	info.appendChild(sub);

	leftWrap.appendChild(info);
	card.appendChild(leftWrap);

	// Add stylized radio dot on the right
	const radioChk = document.createElement("div");
	radioChk.className = "smc-radio-chk";
	const radioDot = document.createElement("div");
	radioDot.className = "smc-radio-dot";
	radioChk.appendChild(radioDot);
	card.appendChild(radioChk);
	if (typeof window.renderEscalateSidebar === "function") {
		window.renderEscalateSidebar();
	}
};


// Dynamic File row rendering (Step 5)
/**
 * Re-renders the list of files staged for upload in the New Ticket wizard,
 * showing file names with individual remove buttons.
 */
function renderNewUploadedFiles() {
	const list = document.getElementById('flist');
	if (!list) return;

	list.innerHTML = '';

	newUploadedFiles.forEach((f, index) => {
		const ext = String(f.file_name).split('.').pop().toLowerCase();
		const isI = ['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext);

		const d = document.createElement('div');
		d.className = 'frow';
		d.innerHTML = `
			<div class="frico ${isI ? 'fi-img' : 'fi-pdf'}">${ext.toUpperCase().slice(0, 3)}</div>
			<div class="fr-nm">${f.file_name}</div>
			<div class="fr-sz">Ready</div>
			<button type="button" class="fr-del" onclick="removeUploadedFile(${index})">
				<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
				</svg>
			</button>
		`;
		list.appendChild(d);
	});

	const fc = newUploadedFiles.length;
	upd('r-att', fc ? `📎 ${fc} file(s) attached` : '📎 No attachments added');
}

window.removeUploadedFile = function (index) {
	newUploadedFiles.splice(index, 1);
	renderNewUploadedFiles();
};

// Build Review Panel (Step 6)
window.buildReview = function () {
	const ticketTypeVal = ($('#f-ticket-type').val() || 'External').trim();
	const fDate = document.getElementById('f-date');
	if (fDate) {
		upd('r-date', fDate.value || '—');
	}

	const rCustLbl = document.getElementById('r-cust-lbl');
	const rSubLbl = document.getElementById('r-sub-lbl');

	if (ticketTypeVal === 'Internal') {
		const intSubj = (document.getElementById('f-int-subject')?.value || document.getElementById('f-subject')?.value || '').trim();
		upd('r-subject', intSubj || '—');
		upd('r-channel', 'Internal Operation');

		const reqName = (document.getElementById('f-int-requester-name')?.value || '').trim();
		const empId = (document.getElementById('f-int-employee-id')?.value || '').trim();
		const intDept = (document.getElementById('f-int-department')?.value || '').trim();

		if (rCustLbl) rCustLbl.textContent = 'Requester';
		upd('r-cust', reqName || 'Internal Requester');
		upd('r-co', empId ? 'Emp ID: ' + empId : (intDept || 'Internal Operation'));

		const intSys = (document.getElementById('f-int-system')?.value || '').trim();
		const intAsset = (document.getElementById('f-int-asset')?.value || '').trim();
		if (rSubLbl) rSubLbl.textContent = 'Affected System / Asset';
		let sysAssetStr = '—';
		if (intSys && intAsset) sysAssetStr = `${intSys} (${intAsset})`;
		else if (intSys) sysAssetStr = intSys;
		else if (intAsset) sysAssetStr = intAsset;
		upd('r-sub', sysAssetStr);

		upd('r-dept', intDept || selectedDept || 'IT');

		const intCat = (document.getElementById('f-int-category')?.value || '').trim();
		const intSubcat = (document.getElementById('f-int-subcategory')?.value || '').trim();
		upd('r-cat', intCat ? `${intCat}${intSubcat ? ' / ' + intSubcat : ''}` : '—');
		upd('r-prio', selectedPriority || 'Medium');

		const reviewDesc = document.getElementById('r-desc');
		if (reviewDesc) {
			reviewDesc.style.whiteSpace = 'normal';
			reviewDesc.innerHTML = getInternalTicketDescriptionHtml() || '—';
			reviewDesc.querySelectorAll('ol, ul').forEach((list) => {
				list.style.margin = '0 0 0 1.25rem';
				list.style.padding = '0';
			});
		}

		const ob = document.getElementById('r-oem');
		if (ob) ob.style.display = 'none';
		const rOemDetails = document.getElementById('r-oem-details-block');
		if (rOemDetails) rOemDetails.style.display = 'none';
		const rOemDescBlock = document.getElementById('r-oem-desc-block');
		if (rOemDescBlock) rOemDescBlock.style.display = 'none';
	} else {
		upd('r-subject', gv('f-subject') || '—');
		upd('r-channel', gv('f-channel') || '—');

		if (rCustLbl) rCustLbl.textContent = 'Customer';
		if (rSubLbl) rSubLbl.textContent = 'Subscription / Asset';

		if (selectedCustomer) {
			upd('r-cust', selectedCustomer.customer_name);
			upd('r-co', selectedCustomer.territory || selectedCustomer.customer_type || '—');
		} else {
			upd('r-cust', '—');
			upd('r-co', '—');
		}

		upd('r-sub', activeSub ? activeSub.product_name : '—');
		upd('r-dept', selectedDept || '—');
		upd('r-cat', document.getElementById('f-cat').value || '—');
		upd('r-prio', selectedPriority || 'Medium');

		const reviewDesc = document.getElementById('r-desc');
		if (reviewDesc) {
			const reviewHtml = getNewTicketDescriptionReviewHtml();
			reviewDesc.style.whiteSpace = 'normal';
			reviewDesc.innerHTML = reviewHtml || '—';
			reviewDesc.querySelectorAll('ol, ul').forEach((list) => {
				list.style.margin = '0 0 0 1.25rem';
				list.style.padding = '0';
			});
		}

		const ob = document.getElementById('r-oem');
		if (ob) {
			ob.style.display = oemOpen ? 'flex' : 'none';
			if (oemOpen) {
				const finalVendor = selectedVendorName === 'Other' ? (document.getElementById('f-othervend').value || 'Other Vendor') : selectedVendorName;
				upd('r-vend', finalVendor + ' support');
			}
		}

		const rOemDetails = document.getElementById('r-oem-details-block');
		if (rOemDetails) {
			rOemDetails.style.display = oemOpen ? 'block' : 'none';
			if (oemOpen) {
				const finalVendor = selectedVendorName === 'Other' ? (document.getElementById('f-othervend').value || 'Other Vendor') : selectedVendorName;
				upd('r-oem-vend', finalVendor);

				const partnerVal = selectedVendorPartner || '';
				upd('r-oem-partner', partnerVal || '—');

				upd('r-oem-type', selectedOEMTypeStr || '—');

				const statusVal = (document.getElementById('f-oemstatus')?.value || '').trim() || 'Not Yet Raised';
				upd('r-oem-status', statusVal);
			}
		}

		const rOemDescBlock = document.getElementById('r-oem-desc-block');
		if (rOemDescBlock) {
			rOemDescBlock.style.display = oemOpen ? 'block' : 'none';
			if (oemOpen) {
				const reviewOemDesc = document.getElementById('r-oem-desc-val');
				if (reviewOemDesc) {
					const reviewOemHtml = getNewTicketOemDescriptionReviewHtml();
					reviewOemDesc.style.whiteSpace = 'normal';
					reviewOemDesc.innerHTML = reviewOemHtml || '—';
					reviewOemDesc.querySelectorAll('ol, ul').forEach((list) => {
						list.style.margin = '0 0 0 1.25rem';
						list.style.padding = '0';
					});
				}
			}
		}
	}

	const fc = newUploadedFiles.length;
	upd('r-att', fc ? `📎 ${fc} file(s) attached` : '📎 No attachments added');

	// Highlight the active priority row in SLA reference table
	const prio = (selectedPriority || 'Medium').toLowerCase();
	document.querySelectorAll('.sla-r').forEach(row => {
		const rowPrio = (row.dataset.priority || '').toLowerCase();
		row.classList.toggle('active', rowPrio === prio);
	});
};

// Submit Wizard Ticket (Calls standard whitelisted insertion and files attachments)
window.submitTkt = async function () {
	const btn = document.getElementById('sub-btn');
	if (!btn) return;

	btn.innerHTML = '<div class="spinner" style="width:14px;height:14px;border:2px solid #fff;border-top-color:transparent;border-radius:50%;animation:spin .8s linear infinite;display:inline-block;margin-right:6px;vertical-align:middle;"></div> Creating...';
	btn.disabled = true;

	const subject = gv('f-subject');
	const desc = getNewTicketDescriptionHtml();
	const fDate = document.getElementById('f-date');
	const fTime = document.getElementById('f-time');
	const dateReported = fDate ? fDate.value : '';
	const timeReported = fTime ? fTime.value : '';
	const channel = gv('f-channel');
	const category = document.getElementById('f-cat').value;
	const activeSubVal = activeSub ? activeSub.product_name : '';

	let selectedSalesperson = "";
	if (selectedCustomer) {
		await new Promise((resolve) => {
			frappe.db.get_value("Customer", selectedCustomer.name, "account_manager", (r) => {
				if (r && r.account_manager) {
					selectedSalesperson = r.account_manager;
				}
				resolve();
			});
		});
	}

	const ticketTypeVal = (document.getElementById('f-ticket-type')?.value || 'External').trim();
	const intSubjectVal = (document.getElementById('f-int-subject')?.value || document.getElementById('f-int-title')?.value || '').trim();
	const intEmpIdVal = (document.getElementById('f-int-employee-id')?.value || '').trim();
	const intReqNameVal = (document.getElementById('f-int-requester-name')?.value || '').trim();
	const intLocVal = (document.getElementById('f-int-location')?.value || '').trim();
	const intEmailVal = (document.getElementById('f-int-email')?.value || '').trim();
	const intPhoneVal = (document.getElementById('f-int-phone')?.value || '').trim();
	const intCatVal = (document.getElementById('f-int-category')?.value || '').trim();
	const intSubCatVal = (document.getElementById('f-int-subcategory')?.value || '').trim();
	const intImpactVal = (document.getElementById('f-int-impact')?.value || '').trim();
	const intDescVal = (document.getElementById('f-int-desc')?.value || '').trim();

	const finalSubject = (ticketTypeVal === 'Internal' && intSubjectVal) ? intSubjectVal : subject;
	const finalDesc = (ticketTypeVal === 'Internal' && intDescVal) ? intDescVal : desc;
	const finalQueryType = (ticketTypeVal === 'Internal' && intCatVal) ? intCatVal : category;

	const selectedWorkingAgent = gv('f-wizard-working-agent');

	const new_issue_doc = {
		doctype: "Issue",
		ticket_type: ticketTypeVal,
		subject: finalSubject,
		customer: selectedCustomer ? selectedCustomer.name : "",
		department: selectedDept,
		description: finalDesc,
		raised_via_channel: channel,
		raised_by: frappe.session?.user || "",
		sales_person: selectedSalesperson || "",
		working_agent: selectedWorkingAgent || undefined,
		status: selectedWorkingAgent ? "Assigned" : "Created",
		priority: selectedPriority || "Medium",
		custom_query_type: finalQueryType || undefined,
		active_subscription: activeSubVal || undefined,

		// Specific Internal Ticket Fields Mapping
		employee_id: (ticketTypeVal === 'Internal') ? intEmpIdVal : undefined,
		person_name: (ticketTypeVal === 'Internal') ? intReqNameVal : undefined,
		location: (ticketTypeVal === 'Internal') ? intLocVal : undefined,
		contact_email: (ticketTypeVal === 'Internal') ? intEmailVal : undefined,
		contact_number: (ticketTypeVal === 'Internal') ? intPhoneVal : undefined,
		category: (ticketTypeVal === 'Internal') ? intCatVal : undefined,
		sub_category: (ticketTypeVal === 'Internal') ? intSubCatVal : undefined,
		impact: (ticketTypeVal === 'Internal') ? intImpactVal : undefined,
		imapct: (ticketTypeVal === 'Internal') ? intImpactVal : undefined,

		issue_contact_list: selectedContacts.map(c => ({
			user_name: c.name.startsWith("MANUAL-") ? "" : c.name,
			email_id: c.email_id || "",
			mobile_no: c.mobile_no || "",
			designation: c.designation || "",
			company_name: c.company_name || "",
			tpoc: c.tpoc || 0
		})),
		active_renewals: activeRenewalsData.map(row => ({
			item: row.item,
			start_date: row.start_date,
			end_date: row.end_date,
			quantity: row.quantity,
			amount: row.amount,
			renewal_id: row.renewal_id
		}))
	};

	frappe.show_alert({
		message: __("Creating Issue..."),
		indicator: "blue"
	});

	frappe.call({
		method: "renewal_module.custom_module.page.ticket_list.ticket_list.create_issue_ticket",
		args: {
			doc_data: new_issue_doc
		},
		freeze: true,
		freeze_message: "Creating Ticket...",
		callback: async function (r) {
			if (r.message) {
				const issueName = r.message.name;

				// If a working agent was chosen, trigger update_working_agent so assignment email & ToDo are dispatched
				if (selectedWorkingAgent) {
					frappe.call({
						method: "renewal_module.custom_module.page.ticket_list.ticket_list.update_working_agent",
						args: {
							issue_name: issueName,
							working_agent: selectedWorkingAgent
						}
					});
				}

				// Attach files
				if (newUploadedFiles.length) {
					const filePromises = newUploadedFiles.map(file => {
						return new Promise((resolve) => {
							frappe.call({
								method: "renewal_module.custom_module.page.ticket_list.ticket_list.attach_file_to_issue",
								args: {
									file_url: file.file_url,
									issue_name: issueName
								},
								callback: (res) => {
									resolve(res);
								}
							});
						});
					});
					await Promise.all(filePromises);
				}

				// OEM Escalation
				if (oemOpen) {
					// Map form fields to the actual Vendor Escalation doctype field names
					const vendorEscalationData = {
						issue: issueName,
						subject: `OEM Escalation for ${subject}`,
						naming_series: "VE-.YYYY.-.#####",
						// OEM Vendor section — exact doctype field names
						select_vendor_oem: selectedVendorName || undefined,
						vendor_partner: selectedVendorPartner || undefined,
						existing_vendor_case_no: ($("#page-new #f-vcase").val() || "").trim() || undefined,
						escalation_type: selectedOEMTypeStr ? selectedOEMTypeStr.replace(/^[^\w]+/, "").trim() : undefined,
						escalation_status: ($("#page-new #f-oemstatus").val() || "").trim() || "Not Yet Raised",
						description: ($("#page-new #f-oem-desc").val() || "").trim() || undefined,
						internal_oem_notes: ($("#page-new #f-oemnotes").val() || "").trim() || undefined
					};

					await new Promise((resolve) => {
						frappe.call({
							method: "renewal_module.custom_module.page.ticket_list.ticket_list.create_vendor_escalation",
							args: {
								doc_data: vendorEscalationData
							},
							callback: (res) => {
								resolve(res);
							}
						});
					});
				}

				const createdTicketType = (r.message && r.message.ticket_type) ? r.message.ticket_type : ($('#f-ticket-type').val() || 'External').trim();
				activeTicketType = createdTicketType;
				try {
					localStorage.setItem("ticket_list_active_tab", activeTicketType);
				} catch (e) { }

				if (typeof window.switchTicketTypeTab === "function") {
					window.switchTicketTypeTab(activeTicketType);
				} else if (typeof loadIssueDashboardData === "function") {
					loadIssueDashboardData({ reset: true });
				}

				frappe.show_alert({
					message: __("Ticket {0} created successfully.", [issueName]),
					indicator: "green"
				});

				// Update success page and buttons
				document.getElementById('suc-id').textContent = issueName;

				const viewBtn = document.getElementById('suc-view-btn');
				if (viewBtn) {
					viewBtn.onclick = function () {
						document.getElementById('suc-ov').classList.remove('show');
						frappe.set_route("ticket-list", issueName);
					};
				}

				// Show premium success overlay screen
				document.getElementById('suc-ov').classList.add('show');
			} else {
				frappe.msgprint(__("Failed to create ticket."));
				btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width: 14px; height: 14px; margin-right: 6px;"><line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></svg>Create Ticket';
				btn.disabled = false;
			}
		},
		error: function () {
			btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width: 14px; height: 14px; margin-right: 6px;"><line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></svg>Create Ticket';
			btn.disabled = false;
		}
	});
};

// Reset Wizard state fully
window.resetWiz = function () {
	document.getElementById('suc-ov').classList.remove('show');

	const btn = document.getElementById('sub-btn');
	if (btn) {
		btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width: 14px; height: 14px; margin-right: 6px;"><line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></svg>Create Ticket';
		btn.disabled = false;
	}

	['f-subject', 'f-desc', 'f-othervend', 'f-contract', 'f-vcase', 'm-contact-fname', 'm-contact-lname', 'm-contact-email', 'm-contact-phone', 'm-contact-designation', 'f-vendor-url', 'f-vendor-username', 'f-vendor-password', 'f-vendor-contact-name', 'f-vendor-contact-email', 'f-vendor-contact-number', 'f-wizard-working-agent'].forEach(id => {
		const el = document.querySelector('#page-new #' + id) || document.getElementById(id);
		if (el) el.value = '';
	});

	window.clearVendorPartner();
	const passInput = document.querySelector("#page-new #f-vendor-password");
	if (passInput) passInput.type = "password";
	const eyeShow = document.getElementById("eye-show");
	const eyeHide = document.getElementById("eye-hide");
	if (eyeShow) eyeShow.style.display = "block";
	if (eyeHide) eyeHide.style.display = "none";

	// Clear dynamic summary rows
	const vpRow = document.getElementById('s-vp-row');
	if (vpRow) vpRow.style.display = 'none';
	const urlRow = document.getElementById('s-url-row');
	if (urlRow) urlRow.style.display = 'none';
	const contactRow = document.getElementById('s-contact-row');
	if (contactRow) contactRow.style.display = 'none';

	if (newTicketDescField && typeof newTicketDescField.set_value === "function") {
		newTicketDescField.set_value("");
	}

	if (newTicketOemDescField && typeof newTicketOemDescField.set_value === "function") {
		newTicketOemDescField.set_value("");
	}
	const fOemDesc = document.getElementById("f-oem-desc");
	if (fOemDesc) fOemDesc.value = "";

	const fDate = document.getElementById('f-date');
	if (fDate) {
		const todayStr = frappe.datetime.get_today();
		fDate.value = todayStr;
	}

	const fTime = document.getElementById('f-time');
	if (fTime) {
		const now = new Date();
		const hh = String(now.getHours()).padStart(2, '0');
		const mm = String(now.getMinutes()).padStart(2, '0');
		fTime.value = `${hh}:${mm}`;
	}

	const chEl = document.getElementById('f-channel');
	if (chEl) chEl.value = '';
	clErr('f-channel', 'e-channel');

	const catEl = document.getElementById('f-cat');
	if (catEl) catEl.value = '';

	window.clearC();

	selectedDept = "";
	selectedPriority = "Medium";
	window.renderSelectedDept();
	window.updateQueryTypeRequirement();

	document.querySelectorAll('.prio-card').forEach(c => c.classList.remove('sel'));
	const pmed = document.querySelector('.pmed');
	if (pmed) pmed.classList.add('sel');

	// Highlight default priority (Medium) in SLA reference table
	document.querySelectorAll('.sla-r').forEach(row => {
		row.classList.toggle('active', (row.dataset.priority || '').toLowerCase() === 'medium');
	});

	oemOpen = false;
	const oemTog = document.getElementById('oem-tog');
	if (oemTog) oemTog.classList.remove('on');
	const oemBody = document.getElementById('oem-body');
	if (oemBody) oemBody.classList.remove('open');
	const oemBlk = document.getElementById('s-oem-blk');
	if (oemBlk) oemBlk.style.display = 'none';

	selectedVendorName = "Dell";
	window.fetchBrandsList();

	document.querySelectorAll('.oem-tb').forEach(b => b.classList.remove('sel'));
	const oFirst = document.querySelector('.oem-tb');
	if (oFirst) oFirst.classList.add('sel');
	selectedOEMTypeStr = "🔧 Hardware Replacement";

	newUploadedFiles = [];
	renderNewUploadedFiles();

	document.querySelectorAll('.ferr').forEach(el => el.classList.remove('show'));
	document.querySelectorAll('.fi, .ta').forEach(el => el.classList.remove('err'));
	const descEditor = document.getElementById('f-desc-editor');
	if (descEditor) descEditor.classList.remove('err');

	const defaultType = '';
	const fTicketType = document.getElementById('f-ticket-type');
	if (fTicketType) fTicketType.value = defaultType;
	window.selectWizardTicketType(defaultType);

	['s-subj', 's-dt', 's-cust', 's-sub', 's-dept'].forEach(id => upd(id, '—'));
	upd('s-ch', chEl ? chEl.value : '—');
	upd('s-prio', 'Medium · SLA 8h');

	window.setStep(1);
};

/* ─── TICKET TYPE TAB & WIZARD HELPERS ─── */
window.switchTicketTypeTab = function (type, el) {
	activeTicketType = type || "";
	const ticketTypeFilter = document.getElementById("filterTicketType");
	if (ticketTypeFilter) {
		ticketTypeFilter.value = activeTicketType;
		syncPlaceholder(ticketTypeFilter);
	}
	clearKpiHighlights();
	loadIssueDashboardData({ reset: true, saved_filters: saved_filters });
	try {
		const newUrl = new URL(window.location.href);
		if (activeTicketType) {
			newUrl.searchParams.set("ticket_type", activeTicketType);
		} else {
			newUrl.searchParams.delete("ticket_type");
		}
		window.history.replaceState({}, "", newUrl.toString());
	} catch (e) { }
};

window.setWizardTicketType = function (type, el) {
	window.selectWizardTicketType(type, el);
};

window.selectWizardTicketType = function (type, el) {
	const val = (type || "").trim();
	const hiddenInput = document.getElementById("f-ticket-type");
	if (hiddenInput) hiddenInput.value = val;

	const cardExt = document.getElementById("tt-card-external");
	const cardInt = document.getElementById("tt-card-internal");

	if (val === "External") {
		if (cardExt) {
			cardExt.classList.add("active");
			cardExt.style.border = "2px solid #3b82f6";
			cardExt.style.background = "rgba(59, 130, 246, 0.04)";
			const chk = cardExt.querySelector(".tt-card-check");
			if (chk) { chk.style.background = "#3b82f6"; chk.style.borderColor = "#3b82f6"; chk.style.color = "#fff"; }
		}
		if (cardInt) {
			cardInt.classList.remove("active");
			cardInt.style.border = "1px solid var(--cust-line-soft, #e5e7eb)";
			cardInt.style.background = "#ffffff";
			const chk = cardInt.querySelector(".tt-card-check");
			if (chk) { chk.style.background = "transparent"; chk.style.borderColor = "#d1d5db"; chk.style.color = "transparent"; }
		}
	} else if (val === "Internal") {
		if (cardInt) {
			cardInt.classList.add("active");
			cardInt.style.border = "2px solid #7c3aed";
			cardInt.style.background = "rgba(124, 58, 237, 0.04)";
			const chk = cardInt.querySelector(".tt-card-check");
			if (chk) { chk.style.background = "#7c3aed"; chk.style.borderColor = "#7c3aed"; chk.style.color = "#fff"; }
		}
		if (cardExt) {
			cardExt.classList.remove("active");
			cardExt.style.border = "1px solid var(--cust-line-soft, #e5e7eb)";
			cardExt.style.background = "#ffffff";
			const chk = cardExt.querySelector(".tt-card-check");
			if (chk) { chk.style.background = "transparent"; chk.style.borderColor = "#d1d5db"; chk.style.color = "transparent"; }
		}
	} else {
		if (cardExt) {
			cardExt.classList.remove("active");
			cardExt.style.border = "1px solid var(--cust-line-soft, #e5e7eb)";
			cardExt.style.background = "#ffffff";
			const chk = cardExt.querySelector(".tt-card-check");
			if (chk) { chk.style.background = "transparent"; chk.style.borderColor = "#d1d5db"; chk.style.color = "transparent"; }
		}
		if (cardInt) {
			cardInt.classList.remove("active");
			cardInt.style.border = "1px solid var(--cust-line-soft, #e5e7eb)";
			cardInt.style.background = "#ffffff";
			const chk = cardInt.querySelector(".tt-card-check");
			if (chk) { chk.style.background = "transparent"; chk.style.borderColor = "#d1d5db"; chk.style.color = "transparent"; }
		}
	}

	const extFieldsStep2 = document.getElementById("ext-ticket-fields-step2");
	const intStep2Container = document.getElementById("int-ticket-step2-container");

	const extFieldsStep3 = document.getElementById("ext-ticket-fields-step3");
	const intStep3Container = document.getElementById("int-ticket-step3-container");

	const extFieldsStep4 = document.getElementById("ext-ticket-fields-step4");
	const intStep4Container = document.getElementById("int-ticket-step4-container");

	const p2Title = document.getElementById("p2-sph-title");
	const p4Title = document.getElementById("p4-sph-title");
	const p4Desc = document.getElementById("p4-sph-desc");

	const step2Label = document.getElementById("step-2-label");
	const step2Sub = document.getElementById("step-2-sub");

	const step3Label = document.getElementById("step-3-label");
	const step3Sub = document.getElementById("step-3-sub");

	const step4Label = document.getElementById("step-4-label");
	const step4Sub = document.getElementById("step-4-sub");

	if (val === "Internal") {
		if (extFieldsStep2) extFieldsStep2.style.display = "none";
		if (intStep2Container) {
			intStep2Container.style.display = "block";
			window.initInternalTicketUIForm();
		}

		if (extFieldsStep3) extFieldsStep3.style.display = "none";
		if (intStep3Container) intStep3Container.style.display = "block";

		if (extFieldsStep4) extFieldsStep4.style.display = "none";
		if (intStep4Container) intStep4Container.style.display = "block";

		if (p2Title) p2Title.textContent = "Internal Ticket Information";
		if (p4Title) p4Title.textContent = "System Details & Attachments";
		if (p4Desc) p4Desc.textContent = "Optionally specify affected system details or upload screenshots and files.";

		const p5Desc = document.getElementById("p5-sph-desc");
		if (p5Desc) p5Desc.textContent = "Everything looks good? Submit to create the internal ticket.";

		const sCustTitle = document.getElementById("s-cust-title");
		const sCustLbl = document.getElementById("s-cust-lbl");
		const sSubLbl = document.getElementById("s-sub-lbl");
		if (sCustTitle) sCustTitle.textContent = "Requester Info";
		if (sCustLbl) sCustLbl.textContent = "Requester";
		if (sSubLbl) sSubLbl.textContent = "Emp ID";

		const rCustLbl = document.getElementById("r-cust-lbl");
		const rSubLbl = document.getElementById("r-sub-lbl");
		if (rCustLbl) rCustLbl.textContent = "Requester";
		if (rSubLbl) rSubLbl.textContent = "Affected System / Asset";

		const sOemBlk = document.getElementById("s-oem-blk");
		if (sOemBlk) sOemBlk.style.display = "none";

		if (step2Label) step2Label.textContent = "Basic & Requester";
		if (step2Sub) step2Sub.textContent = "Subject & Requester Details";

		if (step3Label) step3Label.textContent = "Priority & Category";
		if (step3Sub) step3Sub.textContent = "Category, Impact & Description";

		if (step4Label) step4Label.textContent = "System & Attachments";
		if (step4Sub) step4Sub.textContent = "System & Files";

		clErr(null, "e-cust");
		clErr(null, "e-cust-contact");
		clErr(null, "e-sub");
	} else {
		if (extFieldsStep2) extFieldsStep2.style.display = "block";
		if (intStep2Container) intStep2Container.style.display = "none";

		if (extFieldsStep3) extFieldsStep3.style.display = "block";
		if (intStep3Container) intStep3Container.style.display = "none";

		if (extFieldsStep4) extFieldsStep4.style.display = "block";
		if (intStep4Container) intStep4Container.style.display = "none";

		if (p2Title) p2Title.textContent = "Customer & Basic Information";
		if (p4Title) p4Title.textContent = "OEM Escalation & Attachments";
		if (p4Desc) p4Desc.textContent = "Optionally enable vendor escalation or upload screenshots and files.";

		const p5Desc = document.getElementById("p5-sph-desc");
		if (p5Desc) p5Desc.textContent = "Everything looks good? Submit to create the ticket and notify the customer.";

		const sCustTitle = document.getElementById("s-cust-title");
		const sCustLbl = document.getElementById("s-cust-lbl");
		const sSubLbl = document.getElementById("s-sub-lbl");
		if (sCustTitle) sCustTitle.textContent = "Customer";
		if (sCustLbl) sCustLbl.textContent = "Name";
		if (sSubLbl) sSubLbl.textContent = "Subscription";

		const rCustLbl = document.getElementById("r-cust-lbl");
		const rSubLbl = document.getElementById("r-sub-lbl");
		if (rCustLbl) rCustLbl.textContent = "Customer";
		if (rSubLbl) rSubLbl.textContent = "Subscription / Asset";

		const sOemBlk = document.getElementById("s-oem-blk");
		if (sOemBlk) sOemBlk.style.display = typeof oemOpen !== 'undefined' && oemOpen ? "block" : "none";

		if (step2Label) step2Label.textContent = "Basic & Customer";
		if (step2Sub) step2Sub.textContent = "Subject & Customer Info";

		if (step3Label) step3Label.textContent = "Classification";
		if (step3Sub) step3Sub.textContent = "Dept, Category & Desc";

		if (step4Label) step4Label.textContent = "OEM & Attachments";
		if (step4Sub) step4Sub.textContent = "Vendor & Files";
	}
};

// Dynamic Department Search & Fetching from Frappe Doctype "Department"
window.defaultIntDepartments = [];
window.loadIntDefaultDepartments = function () {
	if (window.defaultIntDepartments && window.defaultIntDepartments.length) return;
	frappe.call({
		method: "frappe.client.get_list",
		args: {
			doctype: "Department",
			fields: ["name", "department_name"],
			limit_page_length: 10,
			order_by: "name asc"
		},
		callback: function (r) {
			const items = r.message || [];
			if (items.length) {
				window.defaultIntDepartments = items;
				const sel = document.getElementById("f-int-department");
				if (sel) {
					let html = '<option value="">Select Department</option>';
					items.forEach(d => {
						const deptName = d.department_name || d.name;
						html += `<option value="${frappe.utils.escape_html(deptName)}">${frappe.utils.escape_html(deptName)}</option>`;
					});
					sel.innerHTML = html;
				}
			}
		}
	});
};

let intDeptSearchTimer = null;
window.searchIntDepartment = function (queryStr) {
	window.loadIntDefaultDepartments();
	const dd = document.getElementById("f-int-dept-dd");
	if (!dd) return;

	const q = String(queryStr || "").trim();

	if (!q) {
		renderIntDeptDropdown(window.defaultIntDepartments || [], false);
		return;
	}

	const localMatches = (window.defaultIntDepartments || []).filter(d => {
		const nameStr = (d.department_name || d.name || "").toLowerCase();
		return nameStr.includes(q.toLowerCase());
	});

	renderIntDeptDropdown(localMatches, true, "Searching database...");

	clearTimeout(intDeptSearchTimer);
	intDeptSearchTimer = setTimeout(() => {
		frappe.call({
			method: "frappe.client.get_list",
			args: {
				doctype: "Department",
				fields: ["name", "department_name"],
				or_filters: [
					["name", "like", `%${q}%`],
					["department_name", "like", `%${q}%`]
				],
				limit_page_length: 20,
				order_by: "name asc"
			},
			callback: function (r) {
				const remoteItems = r.message || [];
				renderIntDeptDropdown(remoteItems, true, remoteItems.length ? "" : "No departments found in database");
			}
		});
	}, 250);
};

function renderIntDeptDropdown(items, isSearching, customEmptyMsg) {
	const dd = document.getElementById("f-int-dept-dd");
	if (!dd) return;

	dd.innerHTML = "";

	if (!items.length) {
		const msg = customEmptyMsg || "No departments found";
		dd.innerHTML = `<div style="padding:10px 14px;font-size:12.5px;color:var(--muted);">${msg}</div>`;
		dd.classList.add("open");
		return;
	}

	let html = "";
	items.forEach(d => {
		const deptName = d.department_name || d.name;
		const escapedName = frappe.utils.escape_html(deptName);
		const initial = (deptName || "D").charAt(0).toUpperCase();
		html += `
			<div class="cs-di" onclick="window.pickIntDepartment('${escapedName.replace(/'/g, "\\'")}')">
				<div class="cs-dav" style="background:var(--accent-soft); color:var(--accent); font-weight:600; font-size:12px;">${initial}</div>
				<div style="flex:1; min-width:0; text-align: left;">
					<div class="cs-dn" style="font-weight:600; font-size:13px; color:var(--text);">${escapedName}</div>
					<div class="cs-dm" style="font-size:11.5px; color:var(--muted-2);">${frappe.utils.escape_html(d.name)}</div>
				</div>
			</div>
		`;
	});

	if (!isSearching) {
		html += `
			<div style="padding: 6px 12px; font-size: 11px; color: var(--muted-2); background: var(--surface-2); border-top: 1px solid var(--border); text-align: left;">
				Showing top 10 departments. Type to search remaining departments...
			</div>
		`;
	}

	dd.innerHTML = html;
	dd.classList.add("open");
}

window.pickIntDepartment = function (deptName) {
	const inp = document.getElementById("f-int-dept-input");
	const sel = document.getElementById("f-int-department");
	const dd = document.getElementById("f-int-dept-dd");

	if (inp) inp.value = deptName;

	if (sel) {
		let exists = false;
		for (let i = 0; i < sel.options.length; i++) {
			if (sel.options[i].value === deptName) {
				exists = true;
				break;
			}
		}
		if (!exists) {
			const opt = document.createElement("option");
			opt.value = deptName;
			opt.textContent = deptName;
			sel.appendChild(opt);
		}
		sel.value = deptName;
		$(sel).trigger("change");
	}

	if (dd) dd.classList.remove("open");
	clErr(null, "e-int-dept");
	clErr(null, "e-dept");
	selectedDept = deptName;
	upd("s-dept", deptName);
};

// Dynamic Employee Link Search & Selection from Frappe Doctype "Employee"
let intEmpSearchTimer = null;
window.searchIntEmployee = function (queryStr) {
	const dd = document.getElementById("f-int-emp-dd");
	if (!dd) return;

	const q = String(queryStr || "").trim();

	const args = {
		doctype: "Employee",
		fields: ["name", "employee_name", "department", "company_email", "prefered_email", "cell_number", "emergency_phone_number", "branch", "user_id"],
		filters: { status: "Active" },
		limit_page_length: 15,
		order_by: "name asc"
	};

	if (q) {
		args.or_filters = [
			["name", "like", `%${q}%`],
			["employee_name", "like", `%${q}%`],
			["company_email", "like", `%${q}%`],
			["department", "like", `%${q}%`]
		];
	}

	clearTimeout(intEmpSearchTimer);
	intEmpSearchTimer = setTimeout(() => {
		frappe.call({
			method: "frappe.client.get_list",
			args: args,
			callback: function (r) {
				const items = r.message || [];
				renderIntEmpDropdown(items, q);
			}
		});
	}, q ? 200 : 0);
};

function renderIntEmpDropdown(items, queryStr) {
	const dd = document.getElementById("f-int-emp-dd");
	if (!dd) return;

	dd.innerHTML = "";

	if (!items.length) {
		dd.innerHTML = `<div style="padding:10px 14px;font-size:12.5px;color:var(--muted);">No matching active employees found</div>`;
		dd.classList.add("open");
		return;
	}

	window._int_emp_search_cache = items;

	let html = "";
	items.forEach(emp => {
		const empId = emp.name;
		const empName = emp.employee_name || emp.name;
		const dept = emp.department || "No Dept";
		const loc = emp.branch || "";
		const initial = (empName || "E").charAt(0).toUpperCase();

		html += `
			<div class="cs-di" onclick="window.pickIntEmployee('${frappe.utils.escape_html(empId)}')">
				<div class="cs-dav" style="background:var(--accent-soft); color:var(--accent); font-weight:600; font-size:12px;">${initial}</div>
				<div style="flex:1; min-width:0; text-align: left;">
					<div class="cs-dn" style="font-weight:600; font-size:13px; color:var(--text);">${frappe.utils.escape_html(empName)} <span style="font-weight:400; font-size:11.5px; color:var(--muted); font-family:var(--font-mono);">(${frappe.utils.escape_html(empId)})</span></div>
					<div class="cs-dm" style="font-size:11.5px; color:var(--muted-2);">${frappe.utils.escape_html(dept)}${loc ? ' · ' + frappe.utils.escape_html(loc) : ''}</div>
				</div>
			</div>
		`;
	});

	if (!queryStr) {
		html += `
			<div style="padding: 6px 12px; font-size: 11px; color: var(--muted-2); background: var(--surface-2); border-top: 1px solid var(--border); text-align: left;">
				Showing active employees. Type ID, Name, or Email to filter...
			</div>
		`;
	}

	dd.innerHTML = html;
	dd.classList.add("open");
}

window.pickIntEmployee = function (empId) {
	const items = window._int_emp_search_cache || [];
	const emp = items.find(e => e.name === empId);

	const empIdInput = document.getElementById("f-int-employee-id");
	const reqNameInput = document.getElementById("f-int-requester-name");
	const emailInput = document.getElementById("f-int-email");
	const phoneInput = document.getElementById("f-int-phone");
	const locInput = document.getElementById("f-int-location");
	const dd = document.getElementById("f-int-emp-dd");

	if (empIdInput) empIdInput.value = empId;

	if (emp) {
		if (reqNameInput) reqNameInput.value = emp.employee_name || "";
		if (emailInput) emailInput.value = emp.company_email || emp.prefered_email || emp.user_id || "";
		if (phoneInput) phoneInput.value = emp.cell_number || emp.emergency_phone_number || "";
		if (locInput) locInput.value = emp.branch || "";

		// Automatically fetch & select Department from Employee record
		if (emp.department) {
			window.pickIntDepartment(emp.department);
		}
	} else {
		frappe.call({
			method: "frappe.client.get",
			args: { doctype: "Employee", name: empId },
			callback: function (r) {
				if (r && r.message) {
					const e = r.message;
					if (reqNameInput) reqNameInput.value = e.employee_name || "";
					if (emailInput) emailInput.value = e.company_email || e.prefered_email || e.user_id || "";
					if (phoneInput) phoneInput.value = e.cell_number || e.emergency_phone_number || "";
					if (locInput) locInput.value = e.branch || "";
					if (e.department) {
						window.pickIntDepartment(e.department);
					}
				}
			}
		});
	}

	if (dd) dd.classList.remove("open");
	clErr("f-int-requester-name", "e-int-req-name");
};

window.initInternalTicketUIForm = function () {
	window.loadIntDefaultDepartments();
	const tktIdEl = document.getElementById("f-int-ticket-id");
	const tktBadge = document.getElementById("tkt-ticket-id-badge");
	if (tktIdEl && (!tktIdEl.value || tktIdEl.value === "INT-00482")) {
		const randomNum = Math.floor(10000 + Math.random() * 90000);
		const genId = `INT-${randomNum}`;
		tktIdEl.value = genId;
		if (tktBadge) tktBadge.textContent = `#${genId}`;
	}

	const reqNameEl = document.getElementById("f-int-requester-name");
	const reqEmailEl = document.getElementById("f-int-email");
	if (frappe.session && frappe.session.user) {
		if (reqNameEl && !reqNameEl.value) {
			reqNameEl.value = frappe.session.user_fullname || frappe.session.user;
		}
		if (reqEmailEl && !reqEmailEl.value) {
			reqEmailEl.value = frappe.session.user;
		}
	}

	const prioritySpans = document.querySelectorAll("#int-priority-tagrow span");
	prioritySpans.forEach(span => {
		span.onclick = function () {
			prioritySpans.forEach(s => {
				s.className = "";
			});
			const prio = this.getAttribute("data-prio") || this.textContent.trim();
			if (prio === "Low") this.className = "tkt-active-low";
			else if (prio === "Medium") this.className = "tkt-active-med";
			else if (prio === "High") this.className = "tkt-active-high";
			else if (prio === "Critical") this.className = "tkt-active-crit";
			selectedPriority = prio;
		};
	});

	const intPrioCards = document.querySelectorAll("#int-ticket-step3-container .prio-card");
	let hasSelCard = false;
	intPrioCards.forEach(card => {
		if (card.classList.contains("sel")) {
			selectedPriority = card.getAttribute("data-priority") || "Medium";
			hasSelCard = true;
		}
		card.onclick = function () {
			intPrioCards.forEach(c => c.classList.remove("sel"));
			this.classList.add("sel");
			selectedPriority = this.getAttribute("data-priority") || "Medium";
		};
	});
	if (!hasSelCard) {
		const medCard = document.querySelector("#int-ticket-step3-container .prio-card.pmed");
		if (medCard) {
			intPrioCards.forEach(c => c.classList.remove("sel"));
			medCard.classList.add("sel");
		}
		selectedPriority = "Medium";
	}

	const intSubject = document.getElementById("f-int-subject") || document.getElementById("f-int-title");
	const wizSubject = document.getElementById("f-subject");
	if (intSubject && wizSubject) {
		intSubject.oninput = function () {
			wizSubject.value = this.value;
		};
		wizSubject.oninput = function () {
			intSubject.value = this.value;
		};
		if (wizSubject.value && !intSubject.value) {
			intSubject.value = wizSubject.value;
		} else if (intSubject.value && !wizSubject.value) {
			wizSubject.value = intSubject.value;
		}
	}

	const attachZone = document.getElementById("int-attach-zone") || document.getElementById("f-int-dropzone");
	const fileInput = document.getElementById("f-int-file-input");
	if (attachZone && fileInput) {
		attachZone.onclick = () => fileInput.click();
		attachZone.ondragover = (e) => {
			e.preventDefault();
			attachZone.style.borderColor = "var(--brand, #3b82f6)";
		};
		attachZone.ondragleave = (e) => {
			e.preventDefault();
			attachZone.style.borderColor = "";
		};
		attachZone.ondrop = (e) => {
			e.preventDefault();
			attachZone.style.borderColor = "";
			if (e.dataTransfer && e.dataTransfer.files.length) {
				window.handleIntFileUpload(e.dataTransfer.files);
			}
		};
		fileInput.onchange = function () {
			if (this.files && this.files.length) {
				window.handleIntFileUpload(this.files);
			}
		};
	}
};

window.handleIntFileUpload = function (files) {
	const listEl = document.getElementById("f-int-file-list");
	if (!listEl) return;
	Array.from(files).forEach(file => {
		const formData = new FormData();
		formData.append("file", file);
		formData.append("is_private", 1);

		const itemEl = document.createElement("div");
		itemEl.style.cssText = "display:flex;align-items:center;justify-content:space-between;background:#f1f5f9;padding:6px 10px;border-radius:6px;font-size:12px;";
		itemEl.textContent = `Uploading ${file.name}...`;
		listEl.appendChild(itemEl);

		fetch("/api/method/upload_file", {
			method: "POST",
			headers: {
				"X-Frappe-CSRF-Token": frappe.csrf_token || ""
			},
			body: formData
		})
			.then(r => r.json())
			.then(res => {
				if (res.message && res.message.file_url) {
					newUploadedFiles.push(res.message);
					itemEl.textContent = `✓ ${file.name}`;
					itemEl.style.color = "#16a34a";
				} else {
					itemEl.textContent = `❌ ${file.name} (upload failed)`;
					itemEl.style.color = "#dc2626";
				}
			})
			.catch(err => {
				itemEl.textContent = `❌ ${file.name} (error)`;
				itemEl.style.color = "#dc2626";
			});
	});
};

window.onIntCategoryChange = function (cat) {
	const subcatEl = document.getElementById("f-int-subcategory");
	if (!subcatEl) return;
	subcatEl.innerHTML = "";
	const subcatsMap = {
		"IT": ["Network", "Hardware", "Software", "Access Request"],
		"HR": ["Onboarding", "Payroll", "Leave Request", "Policy Query"],
		"Finance": ["Invoice", "Reimbursement", "Budgeting", "Vendor Payment"],
		"Facilities": ["Maintenance", "Seating", "Access Card", "Cleaning"],
		"Operations": ["Process Flow", "Resource Allocation", "Escalation"]
	};
	const subcats = subcatsMap[cat] || ["General"];
	subcats.forEach(sub => {
		const opt = document.createElement("option");
		opt.value = sub;
		opt.textContent = sub;
		subcatEl.appendChild(opt);
	});
};

function getInternalTicketDescriptionHtml() {
	const descVal = (document.getElementById('f-int-desc')?.value || '').trim();
	if (!descVal) return 'No description provided.';
	return frappe.utils.escape_html(descVal).replace(/\n/g, '<br>');
};

$(document).off("click", ".tt-tab").on("click", ".tt-tab", function (e) {
	e.preventDefault();
	const type = $(this).attr("data-type") || "External";
	window.switchTicketTypeTab(type, this);
});

$(document).off("click", ".tt-card").on("click", ".tt-card", function (e) {
	e.preventDefault();
	const type = $(this).attr("data-tt-type") || "External";
	window.selectWizardTicketType(type, this);
});

// Bind elements and click events
/**
 * Binds all event handlers for the "Premium" new-ticket form variant,
 * including customer/contact lookup, field validation, step navigation,
 * and the final form submit.
 */
function bindPremiumFormEvents() {
	const $root = $("#page-new");
	ensureWizardWorkingAgentField();

	$(document).off("click", "#btn-close-contact-modal, #btn-cancel-contact-modal").on("click", "#btn-close-contact-modal, #btn-cancel-contact-modal", (e) => {
		e.preventDefault();
		window.closeContactModal();
	});

	$(document).off("click", "#tab-existing-contacts").on("click", "#tab-existing-contacts", (e) => {
		e.preventDefault();
		window.switchContactTab("existing");
	});

	$(document).off("click", "#tab-add-manually").on("click", "#tab-add-manually", (e) => {
		e.preventDefault();
		window.switchContactTab("manual");
	});

	$(document).off("click", "#btn-cancel-contact-modal-manual").on("click", "#btn-cancel-contact-modal-manual", (e) => {
		e.preventDefault();
		window.closeContactModal();
	});

	$(document).off("click", "#cust-contact-modal-back").on("click", "#cust-contact-modal-back", (e) => {
		e.preventDefault();
		if (contactWizStep > 1) {
			window.setContactWizStep(contactWizStep - 1);
		}
	});

	$(document).off("click", "#cust-contact-modal-next").on("click", "#cust-contact-modal-next", (e) => {
		e.preventDefault();
		if (contactWizStep === 1) {
			const fname = (document.getElementById("cm-first-name")?.value || "").trim();
			if (!fname) {
				frappe.show_alert({ message: "First name is required.", indicator: "orange" });
				return;
			}
		} else if (contactWizStep === 2) {
			const emailInput = document.getElementById("cm-new-email");
			if (emailInput && emailInput.value.trim()) {
				const emailVal = emailInput.value.trim();
				const isPrimary = document.getElementById("cm-new-email-primary")?.checked;
				contactEmails.push({ email_id: emailVal, is_primary: isPrimary ? 1 : 0 });
				emailInput.value = "";
				if (document.getElementById("cm-new-email-primary")) document.getElementById("cm-new-email-primary").checked = false;
				window.renderModalEmails();
			}
		} else if (contactWizStep === 3) {
			const phoneInput = document.getElementById("cm-new-phone");
			if (phoneInput && phoneInput.value.trim()) {
				const phoneVal = phoneInput.value.trim();
				const isPrimaryPhone = document.getElementById("cm-new-phone-primary-phone")?.checked;
				const isPrimaryMobile = document.getElementById("cm-new-phone-primary-mobile")?.checked;
				contactPhones.push({ phone: phoneVal, is_primary_phone: isPrimaryPhone ? 1 : 0, is_primary_mobile_no: isPrimaryMobile ? 1 : 0 });
				phoneInput.value = "";
				if (document.getElementById("cm-new-phone-primary-phone")) document.getElementById("cm-new-phone-primary-phone").checked = false;
			}
		} else if (contactWizStep === 4) {
			const desigSel = document.getElementById("cm-designation-select");
			const desigCustom = document.getElementById("cm-designation-custom");
			const desigVal = (desigSel && desigSel.value === "Custom") ? (desigCustom?.value || "").trim() : (desigSel?.value || "").trim();

			const deptSel = document.getElementById("cm-department-select");
			const deptCustom = document.getElementById("cm-department-custom");
			const deptVal = (deptSel && deptSel.value === "Custom") ? (deptCustom?.value || "").trim() : (deptSel?.value || "").trim();

			const genderSel = document.getElementById("cm-gender");
			const genderVal = genderSel ? genderSel.value : "";

			if (desigSel && !desigVal) {
				frappe.show_alert({ message: "Designation is required.", indicator: "orange" });
				return;
			}
			if (deptSel && !deptVal) {
				frappe.show_alert({ message: "Department is required.", indicator: "orange" });
				return;
			}
			if (genderSel && !genderVal) {
				frappe.show_alert({ message: "Gender is required.", indicator: "orange" });
				return;
			}
		}
		if (contactWizStep < 5) {
			window.setContactWizStep(contactWizStep + 1);
		}
	});

	$(document).off("click", "#cust-contact-modal-save").on("click", "#cust-contact-modal-save", (e) => {
		e.preventDefault();
		window.saveContactWizard();
	});

	$(document).off("click", "#cm-new-email-add-btn").on("click", "#cm-new-email-add-btn", (e) => {
		e.preventDefault();
		const emailInput = document.getElementById("cm-new-email");
		const val = emailInput ? emailInput.value.trim() : "";
		if (!val) {
			frappe.show_alert({ message: "Please enter an email address.", indicator: "orange" });
			return;
		}
		const isPrimary = document.getElementById("cm-new-email-primary")?.checked;
		contactEmails.push({ email_id: val, is_primary: isPrimary ? 1 : 0 });
		emailInput.value = "";
		if (document.getElementById("cm-new-email-primary")) document.getElementById("cm-new-email-primary").checked = false;
		window.renderModalEmails();
	});

	$(document).off("click", "#cm-new-phone-add-btn").on("click", "#cm-new-phone-add-btn", (e) => {
		e.preventDefault();
		const phoneInput = document.getElementById("cm-new-phone");
		const val = phoneInput ? phoneInput.value.trim() : "";
		if (!val) {
			frappe.show_alert({ message: "Please enter a phone number.", indicator: "orange" });
			return;
		}
		const isPrimaryPhone = document.getElementById("cm-new-phone-primary-phone")?.checked;
		const isPrimaryMobile = document.getElementById("cm-new-phone-primary-mobile")?.checked;
		contactPhones.push({ phone: val, is_primary_phone: isPrimaryPhone ? 1 : 0, is_primary_mobile_no: isPrimaryMobile ? 1 : 0 });
		phoneInput.value = "";
		if (document.getElementById("cm-new-phone-primary-phone")) document.getElementById("cm-new-phone-primary-phone").checked = false;
		if (document.getElementById("cm-new-phone-primary-mobile")) document.getElementById("cm-new-phone-primary-mobile").checked = false;
		window.renderModalPhones();
	});

	$(document).off("change", "#cm-designation-select").on("change", "#cm-designation-select", function () {
		const customInput = document.getElementById("cm-designation-custom");
		if (customInput) {
			customInput.style.display = this.value === "Custom" ? "block" : "none";
		}
	});

	$(document).off("change", "#cm-department-select").on("change", "#cm-department-select", function () {
		const customInput = document.getElementById("cm-department-custom");
		if (customInput) {
			customInput.style.display = this.value === "Custom" ? "block" : "none";
		}
	});

	$(document).off("click", "#pane-add-manually .cm-wiz-step-item").on("click", "#pane-add-manually .cm-wiz-step-item", function () {
		const targetStep = parseInt(this.dataset.step);
		if (targetStep < contactWizStep) {
			window.setContactWizStep(targetStep);
		} else if (targetStep > contactWizStep && contactWizStep === 1) {
			const fname = (document.getElementById("cm-first-name")?.value || "").trim();
			if (!fname) {
				frappe.show_alert({ message: "First name is required.", indicator: "orange" });
				return;
			}
			window.setContactWizStep(targetStep);
		}
	});

	$root.off("click", "#btn-close-sub-modal, #btn-cancel-sub-modal").on("click", "#btn-close-sub-modal, #btn-cancel-sub-modal", (e) => {
		e.preventDefault();
		window.closeSubscriptionModal();
	});

	$root.off("click", "#btn-close-dept-modal, #btn-cancel-dept-modal").on("click", "#btn-close-dept-modal, #btn-cancel-dept-modal", (e) => {
		e.preventDefault();
		window.closeDeptModal();
	});

	$root.off("click", "#btn-close-query-type-modal, #btn-cancel-query-type-modal").on("click", "#btn-close-query-type-modal, #btn-cancel-query-type-modal", (e) => {
		e.preventDefault();
		window.closeQueryTypeModal();
	});

	$root.off("click", "#btn-close-vendor-modal, #btn-cancel-vendor-modal").on("click", "#btn-close-vendor-modal, #btn-cancel-vendor-modal", (e) => {
		e.preventDefault();
		window.closeVendorModal();
	});

	$root.off("click", "#btn-close-vendor-partner-modal, #btn-cancel-vendor-partner-modal").on("click", "#btn-close-vendor-partner-modal, #btn-cancel-vendor-partner-modal", (e) => {
		e.preventDefault();
		window.closeVendorPartnerModal();
	});

	$root.off("click", "#new-attach-zone").on("click", "#new-attach-zone", () => {
		new frappe.ui.FileUploader({
			allow_multiple: true,
			on_success(file) {
				newUploadedFiles.push({
					file_url: file.file_url,
					file_name: file.file_name || file.name || "Attachment"
				});
				renderNewUploadedFiles();
			}
		});
	});

	// Dynamic priority card click event binding
	$root.off("click", ".prio-card").on("click", ".prio-card", function () {
		const val = $(this).attr("data-priority");
		window.selPrio(this, val);
	});

	// Dynamic vendor button click event binding
	$root.off("click", ".vend-btn").on("click", ".vend-btn", function () {
		const val = $(this).attr("data-vendor");
		window.selVend(this, val);
	});

	// Real-time update for Subject:
	$root.off("input.s-subj", "#f-subject").on("input.s-subj", "#f-subject", function () {
		const val = $(this).val() || "";
		upd('s-subj', val.trim().length > 38 ? val.trim().slice(0, 38) + '...' : val.trim() || '—');
	});

	// Real-time update for Channel:
	$root.off("change.s-ch", "#f-channel").on("change.s-ch", "#f-channel", function () {
		clErr('f-channel', 'e-channel');
		upd('s-ch', $(this).val() || '—');
	});

}

// Close search dropdown on click outside
$(document).on("click", (e) => {
	if (!$(e.target).closest(".cs-wrap").length) {
		const dd = document.getElementById("cs-dd");
		if (dd) dd.classList.remove("open");
		const vpDd = document.getElementById("vp-dd");
		if (vpDd) vpDd.classList.remove("open");
		const intDeptDd = document.getElementById("f-int-dept-dd");
		if (intDeptDd) intDeptDd.classList.remove("open");
		const intEmpDd = document.getElementById("f-int-emp-dd");
		if (intEmpDd) intEmpDd.classList.remove("open");
	}
});

// Close modals on overlay click
$(document).on("click", (e) => {
	if ($(e.target).is("#contact-modal")) {
		window.closeContactModal();
	}
	if ($(e.target).is("#subscription-modal")) {
		window.closeSubscriptionModal();
	}
	if ($(e.target).is("#reassign-agent-modal")) {
		window.closeReassignAgentModal();
	}
	if ($(e.target).is("#assign-todo-modal")) {
		window.closeAssignTodoModal();
	}
	if ($(e.target).is("#escalate-vendor-modal")) {
		window.closeEscalateVendorModal();
	}
	if ($(e.target).is("#schedule-technician-visit-modal")) {
		window.closeScheduleTechnicianVisitModal();
	}
	if ($(e.target).is("#vendor-modal")) {
		window.closeVendorModal();
	}
	if ($(e.target).is("#vendor-partner-modal")) {
		window.closeVendorPartnerModal();
	}
	if ($(e.target).is("#escalate-vendor-partner-modal")) {
		window.closeEscalateVendorPartnerModal();
	}
	if ($(e.target).is("#esc-type-picker-modal")) {
		window.closeEscTypeModal();
	}
	if ($(e.target).is("#esc-status-picker-modal")) {
		window.closeEscStatusModal();
	}
	if ($(e.target).is("#esc-vslot-picker-modal")) {
		window.closeEscVSlotModal();
	}
	if ($(e.target).is("#tech-visit-type-picker-modal")) {
		window.closeTechVisitTypeModal();
	}
	if ($(e.target).is("#tech-visit-priority-picker-modal")) {
		window.closeTechVisitPriorityModal();
	}
	if ($(e.target).is("#tech-visit-status-picker-modal")) {
		window.closeTechVisitStatusModal();
	}

	if ($(e.target).is("#tech-visit-estduration-picker-modal")) {
		window.closeTechVisitEstDurationModal();
	}
	if ($(e.target).is("#tech-visit-location-picker-modal")) {
		window.closeTechVisitLocationModal();
	}
	if ($(e.target).is("#tech-visit-contact-picker-modal")) {
		window.closeTechVisitContactModal();
	}
	if ($(e.target).is("#tech-visit-slot-picker-modal")) {
		window.closeTechVisitSlotModal();
	}
	if ($(e.target).is("#tech-visit-assignee-picker-modal")) {
		window.closeTechVisitAssigneeModal();
	}
});

// Close/cancel buttons for Reassign Agent modal
$(document).off("click", "#btn-close-reassign-agent-modal, #btn-cancel-reassign-agent-modal").on("click", "#btn-close-reassign-agent-modal, #btn-cancel-reassign-agent-modal", (e) => {
	e.preventDefault();
	window.closeReassignAgentModal();
});

// Close/cancel buttons for Assign ToDo modal
$(document).off("click", "#btn-close-assign-todo-modal, #btn-cancel-assign-todo-modal").on("click", "#btn-close-assign-todo-modal, #btn-cancel-assign-todo-modal", (e) => {
	e.preventDefault();
	window.closeAssignTodoModal();
});

// Close/cancel buttons for Escalate Vendor modal
$(document).off("click", "#btn-close-escalate-vendor-modal, #btn-cancel-escalate-vendor-modal").on("click", "#btn-close-escalate-vendor-modal, #btn-cancel-escalate-vendor-modal", (e) => {
	e.preventDefault();
	window.closeEscalateVendorModal();
});

// Close/cancel buttons for Escalation Type Picker modal
$(document).off("click", "#btn-close-esc-type-modal, #btn-cancel-esc-type-modal").on("click", "#btn-close-esc-type-modal, #btn-cancel-esc-type-modal", (e) => {
	e.preventDefault();
	window.closeEscTypeModal();
});

// Close/cancel buttons for Escalation Status Picker modal
$(document).off("click", "#btn-close-esc-status-modal, #btn-cancel-esc-status-modal").on("click", "#btn-close-esc-status-modal, #btn-cancel-esc-status-modal", (e) => {
	e.preventDefault();
	window.closeEscStatusModal();
});

// Close/cancel buttons for Visit Slot Picker modal
$(document).off("click", "#btn-close-esc-vslot-modal, #btn-cancel-esc-vslot-modal").on("click", "#btn-close-esc-vslot-modal, #btn-cancel-esc-vslot-modal", (e) => {
	e.preventDefault();
	window.closeEscVSlotModal();
});

// Close/cancel buttons for Escalate Vendor Partner modal
$(document).off("click", "#btn-close-escalate-vendor-partner-modal, #btn-cancel-escalate-vendor-partner-modal").on("click", "#btn-close-escalate-vendor-partner-modal, #btn-cancel-escalate-vendor-partner-modal", (e) => {
	e.preventDefault();
	window.closeEscalateVendorPartnerModal();
});

// Close/cancel buttons for Escalate Vendor Brand modal
$(document).off("click", "#btn-close-escalate-vendor-brand-modal, #btn-cancel-escalate-vendor-brand-modal").on("click", "#btn-close-escalate-vendor-brand-modal, #btn-cancel-escalate-vendor-brand-modal", (e) => {
	e.preventDefault();
	window.closeEscalateVendorBrandModal();
});

// ═══════════════════════ TECHNICIAN VISIT WIZARD LOGIC ═══════════════════════

let selectedTechVisitStatus = "Scheduled";
let selectedTechVisitType = "Diagnosis & Repair";
let selectedTechVisitPriority = "Normal";
let selectedTechVisitSlot = "10:00 AM";
let selectedTechVisitTechnician = "";
let selectedTechVisitContact = null;
let customerContactsList = [];
let currentTechVisitStep = 1;
let techVisitCounter = 89;
let loadedTechnicians = [];
let customerAddressesList = [];
let selectedTechVisitLocation = "";
let selectedTechVisitEstDuration = "1.5 - 2 hours";
let selectedTechVisitReason = "";

const DEFAULT_WHY_REMOTE_FAILED_OPTIONS = [
	"Product Configuration Issue Requires Onsite Access",
	"Network Connectivity Issue",
	"Device Not Reachable Remotely",
	"Hardware Failure or Physical Component Issue",
	"Operating System or System-Level Corruption",
	"Required Physical Access to Device",
	"Customer Environment Restriction (Firewall, VPN, Security Policy)",
	"Software Installation or Upgrade Failed",
	"Issue Requires Vendor or Higher-Level Technical Support",
	"Customer Requested Onsite Technician Visit"
];

window.openTechVisitReasonModal = function () {
	const modal = document.getElementById("tech-visit-reason-picker-modal");
	if (modal) modal.style.display = "flex";
	window.renderTechVisitReasonPicker();
};

window.closeTechVisitReasonModal = function () {
	const modal = document.getElementById("tech-visit-reason-picker-modal");
	if (modal) modal.style.display = "none";
};

window.renderTechVisitReasonPicker = function () {
	const grid = document.getElementById("tech-visit-reason-picker-grid");
	if (!grid) return;
	grid.replaceChildren();

	const optionsList = (_current_ticket_details && _current_ticket_details.why_remote_failed_options && _current_ticket_details.why_remote_failed_options.length)
		? _current_ticket_details.why_remote_failed_options
		: DEFAULT_WHY_REMOTE_FAILED_OPTIONS;

	optionsList.forEach(opt => {
		const div = document.createElement("div");
		div.className = "vtype";
		div.setAttribute("data-val", opt);
		if (selectedTechVisitReason === opt) {
			div.classList.add("sel");
		}

		const ico = document.createElement("div");
		ico.className = "vtype-ico";
		ico.textContent = "⚠️";
		div.appendChild(ico);

		const nm = document.createElement("div");
		nm.className = "vtype-nm";
		nm.textContent = opt;
		div.appendChild(nm);

		const sub = document.createElement("div");
		sub.className = "vtype-sub";
		sub.textContent = "Click to select this failure reason";
		div.appendChild(sub);

		div.addEventListener("click", (e) => {
			e.preventDefault();
			selectedTechVisitReason = opt;
			window.renderSelectedTechVisitReason();
			window.closeTechVisitReasonModal();
		});

		grid.appendChild(div);
	});
};

window.renderSelectedTechVisitReason = function () {
	const card = document.getElementById("selected-tech-visit-reason-card");
	if (!card) return;
	card.replaceChildren();

	if (!selectedTechVisitReason) {
		card.classList.add("placeholder-state");
		card.style.borderStyle = "dashed";

		const leftWrap = document.createElement("div");
		leftWrap.className = "smc-left";

		const ico = document.createElement("div");
		ico.className = "smc-ico";
		ico.style.background = "var(--surface-3)";
		ico.style.color = "var(--muted-2)";
		ico.style.borderRadius = "10px";
		ico.textContent = "+";
		leftWrap.appendChild(ico);

		const info = document.createElement("div");
		info.className = "smc-info";

		const name = document.createElement("div");
		name.className = "smc-title";
		name.style.color = "var(--muted-2)";
		name.textContent = "Select failure reason...";
		info.appendChild(name);

		leftWrap.appendChild(info);
		card.appendChild(leftWrap);
		return;
	}

	card.classList.remove("placeholder-state");
	card.style.borderStyle = "solid";

	const leftWrap = document.createElement("div");
	leftWrap.className = "smc-left";

	const av = document.createElement("div");
	av.className = "smc-ico";
	av.style.background = "var(--danger-soft, #fef2f2)";
	av.style.color = "var(--danger, #ef4444)";
	av.style.fontWeight = "bold";
	av.style.borderRadius = "50%";
	av.style.display = "flex";
	av.style.alignItems = "center";
	av.style.justifyContent = "center";
	av.textContent = "⚠️";
	leftWrap.appendChild(av);

	const info = document.createElement("div");
	info.className = "smc-info";

	const nameDiv = document.createElement("div");
	nameDiv.className = "smc-title";
	nameDiv.style.color = "var(--accent)";
	nameDiv.textContent = selectedTechVisitReason;
	info.appendChild(nameDiv);

	leftWrap.appendChild(info);
	card.appendChild(leftWrap);

	const radioChk = document.createElement("div");
	radioChk.className = "smc-radio-chk";
	const radioDot = document.createElement("div");
	radioDot.className = "smc-radio-dot";
	radioChk.appendChild(radioDot);
	card.appendChild(radioChk);
	if (typeof window.renderEscalateSidebar === "function") {
		window.renderEscalateSidebar();
	}
};

const TECH_VISIT_TYPES = [
	{ id: "Diagnosis & Repair", name: "Diagnosis & Repair", desc: "Full on-site hardware fault resolution", icon: "🔧" },
	{ id: "Installation & Setup", name: "Installation & Setup", desc: "Install and configure hardware, software, or system", icon: "🖥️" },
	{ id: "Hardware Replacement", name: "Hardware Replacement", desc: "Swap faulty component or part", icon: "🖥️" },
	{ id: "Inspection Only", name: "Inspection Only", desc: "Assess physical equipment and report", icon: "🔍" },
	{ id: "Data Backup", name: "Data Backup", desc: "Backup customer data before work", icon: "💾" },
	{ id: "Preventive Maintenance", name: "Preventive Maintenance", desc: "Perform routine maintenance to prevent future issues", icon: "🛠️" },
	{ id: "OEM Vendor Visit", name: "OEM Vendor Visit", desc: "Escalate to Dell/HP on-site technician", icon: "🏭" },
	{ id: "Post-Repair Verify", name: "Post-Repair Verify", desc: "Confirm issue resolution post-fix", icon: "✅" }
];

const TECH_VISIT_STATUSES = [
	{ id: "Scheduled", name: "Scheduled", desc: "Visit is planned and technician is assigned", icon: "📅" },
	{ id: "In Progress", name: "In Progress", desc: "Technician is currently on-site working", icon: "⚡" },
	{ id: "Completed", name: "Completed", desc: "Visit is finished and issue is resolved", icon: "✅" },
	{ id: "Cancelled", name: "Cancelled", desc: "Visit was cancelled or postponed", icon: "❌" }
];

const TECH_VISIT_SLOTS = [
	{ id: "9:00 AM", name: "9:00 AM", desc: "Morning slot", status: "available", tagClass: "tag-ok", tagText: "Available" },
	{ id: "10:00 AM", name: "10:00 AM", desc: "Morning slot", status: "available", tagClass: "tag-ok", tagText: "Available" },
	{ id: "11:00 AM", name: "11:00 AM", desc: "Late morning slot", status: "available", tagClass: "tag-ok", tagText: "Available" },
	{ id: "12:00 PM", name: "12:00 PM", desc: "Noon slot", status: "available", tagClass: "tag-ok", tagText: "Available" },
	{ id: "1:00 PM", name: "1:00 PM", desc: "Afternoon slot", status: "available", tagClass: "tag-ok", tagText: "Available" },
	{ id: "2:00 PM", name: "2:00 PM", desc: "Afternoon slot", status: "available", tagClass: "tag-pf", tagText: "Available" },
	{ id: "3:00 PM", name: "3:00 PM", desc: "Afternoon slot", status: "available", tagClass: "tag-ok", tagText: "Available" },
	{ id: "4:00 PM", name: "4:00 PM", desc: "Late afternoon slot", status: "available", tagClass: "tag-ok", tagText: "Available" }
];

const TECH_VISIT_PRIORITIES = [
	{ id: "Low", name: "Low", desc: "3–5 days SLA", emoji: "🟢", class: "plo" },
	{ id: "Normal", name: "Normal", desc: "1–2 days SLA", emoji: "🟡", class: "pnm" },
	{ id: "Urgent", name: "Urgent", desc: "Same day SLA", emoji: "🔴", class: "phi" },
	{ id: "Critical", name: "Critical", desc: "ASAP SLA", emoji: "🚨", class: "pcr" }
];

const PRIO_COLORS = {
	Low: { bg: "var(--success-bg)", text: "var(--success)" },
	Normal: { bg: "var(--warn-bg)", text: "var(--warn)" },
	Urgent: { bg: "var(--danger-bg)", text: "var(--danger)" },
	Critical: { bg: "rgba(139, 0, 0, 0.07)", text: "#8b0000" }
};



const TECH_VISIT_ESTDURATIONS = [
	{ id: "30 minutes", name: "30 minutes", desc: "Quick check/minor component swap", icon: "⏱️" },
	{ id: "1 hour", name: "1 hour", desc: "Standard diagnosis or part swap", icon: "🕐" },
	{ id: "1.5 - 2 hours", name: "1.5 - 2 hours", desc: "Full testing and verification", icon: "⏳" },
	{ id: "Half day", name: "Half day", desc: "Complex multi-system repair", icon: "🌗" },
	{ id: "Full day", name: "Full day", desc: "Extended on-site integration or setup", icon: "☀️" }
];

window.formatCustomTimeSlot = function (val) {
	if (!val) return "";
	let str = String(val).trim();
	if (!str) return "";

	if (/am|pm/i.test(str)) {
		return str.replace(/\s*(am|pm)/i, (m, p) => " " + p.toUpperCase());
	}
	let timeMatch = str.match(/^(\d{1,2})(?::(\d{2}))?$/);
	if (timeMatch) {
		let hrs = parseInt(timeMatch[1], 10);
		let mins = timeMatch[2] ? timeMatch[2] : "00";
		if (hrs >= 0 && hrs <= 23) {
			let period = "AM";
			let displayHrs = hrs;
			if (hrs >= 12) {
				period = "PM";
				if (hrs > 12) displayHrs = hrs - 12;
			} else if (hrs === 0) {
				displayHrs = 12;
			} else if (hrs >= 1 && hrs <= 7) {
				period = "PM";
			}
			return `${displayHrs}:${mins} ${period}`;
		}
	}
	return str;
};

window.formatCustomDuration = function (val) {
	if (!val) return "";
	let str = String(val).trim();
	if (!str) return "";

	if (/[-/]|half|full/i.test(str)) {
		return str;
	}

	if (/^\d+(\.\d+)?$/.test(str)) {
		let num = parseFloat(str);
		if (num === 1) {
			return "1 hour";
		} else if (num > 0 && num <= 12) {
			return `${num} hours`;
		} else if (num > 12) {
			return `${num} mins`;
		}
	}

	let lower = str.toLowerCase();
	let dMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:days?|d)(?=\d|\s|$)/);
	let hMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)(?=\d|\s|$)/);
	let mMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|m)(?=\d|\s|$)/);

	let parts = [];
	if (dMatch) {
		let d = parseFloat(dMatch[1]);
		parts.push(d === 1 ? "1 day" : `${d} days`);
	}
	if (hMatch) {
		let h = parseFloat(hMatch[1]);
		parts.push(h === 1 ? "1 hour" : `${h} hours`);
	}
	if (mMatch) {
		let m = parseFloat(mMatch[1]);
		parts.push(m === 1 ? "1 min" : `${m} mins`);
	}

	if (parts.length > 0) {
		return parts.join(" ");
	}

	return str;
};


window.renderSelectedTechVisitContact = function () {
	const card = document.getElementById("selected-tech-visit-contact-card");
	if (!card) return;

	card.replaceChildren();

	if (!selectedTechVisitContact) {
		card.classList.add("placeholder-state");
		card.style.borderStyle = "dashed";

		const leftWrap = document.createElement("div");
		leftWrap.className = "smc-left";

		const ico = document.createElement("div");
		ico.className = "smc-ico";
		ico.style.background = "var(--surface-3)";
		ico.style.color = "var(--muted-2)";
		ico.style.borderRadius = "10px";
		ico.textContent = "+";
		leftWrap.appendChild(ico);

		const info = document.createElement("div");
		info.className = "smc-info";

		const name = document.createElement("div");
		name.className = "smc-title";
		name.style.color = "var(--muted-2)";
		name.textContent = "Select Contact Person";
		info.appendChild(name);

		leftWrap.appendChild(info);
		card.appendChild(leftWrap);
		return;
	}

	card.classList.remove("placeholder-state");
	card.style.borderStyle = "solid";

	const leftWrap = document.createElement("div");
	leftWrap.className = "smc-left";

	const av = document.createElement("div");
	av.className = "smc-ico";
	av.style.background = getAvatarGradient(selectedTechVisitContact.name);
	av.style.color = "#fff";
	av.style.fontWeight = "bold";
	av.style.borderRadius = "50%";
	av.style.display = "flex";
	av.style.alignItems = "center";
	av.style.justifyContent = "center";
	av.textContent = getInitials(selectedTechVisitContact.name);
	leftWrap.appendChild(av);

	const info = document.createElement("div");
	info.className = "smc-info";

	const nameDiv = document.createElement("div");
	nameDiv.className = "smc-title";
	nameDiv.style.color = "var(--accent)";
	nameDiv.textContent = selectedTechVisitContact.name;
	info.appendChild(nameDiv);

	const sub = document.createElement("div");
	sub.className = "smc-sub";
	sub.textContent = selectedTechVisitContact.meta || "";
	info.appendChild(sub);

	leftWrap.appendChild(info);
	card.appendChild(leftWrap);

	const radioChk = document.createElement("div");
	radioChk.className = "smc-radio-chk";
	const radioDot = document.createElement("div");
	radioDot.className = "smc-radio-dot";
	radioChk.appendChild(radioDot);
	card.appendChild(radioChk);
	if (typeof window.renderEscalateSidebar === "function") {
		window.renderEscalateSidebar();
	}
};

window.populateTechniciansInWizard = function (agents) {
	const grid = document.getElementById("tech-visit-assignee-picker-grid");
	if (!grid) return;
	grid.replaceChildren();

	const list = agents || [];

	list.forEach((agent) => {
		const name = agent[0];
		const fullName = agent[1] || name;
		const userImage = agent[2];
		const designation = agent[3] || "";

		const card = document.createElement("div");
		card.className = "tech";
		card.setAttribute("data-val", fullName);
		if (selectedTechVisitTechnician === fullName) {
			card.classList.add("sel");
		}

		const avatar = document.createElement("div");
		avatar.className = "t-av";
		if (userImage) {
			const img = document.createElement("img");
			img.src = frappe.utils.get_file_link(userImage);
			img.style.width = "100%";
			img.style.height = "100%";
			img.style.borderRadius = "50%";
			img.style.objectFit = "cover";
			img.style.display = "block";
			img.alt = "avatar";
			img.onerror = function () {
				avatar.replaceChildren();
				avatar.textContent = getInitials(fullName);
				avatar.style.background = getAvatarGradient(fullName);
				avatar.style.color = "#ffffff";
			};
			avatar.replaceChildren(img);
			avatar.style.background = "none";
		} else {
			avatar.textContent = getInitials(fullName);
			avatar.style.background = getAvatarGradient(fullName);
			avatar.style.color = "#ffffff";
		}
		card.appendChild(avatar);

		const info = document.createElement("div");
		info.style.flex = "1";

		const nameDiv = document.createElement("div");
		nameDiv.className = "t-nm";
		nameDiv.textContent = fullName;
		info.appendChild(nameDiv);

		const roleDiv = document.createElement("div");
		roleDiv.className = "t-role";
		roleDiv.textContent = designation;
		info.appendChild(roleDiv);

		const availDiv = document.createElement("div");
		availDiv.className = "t-avail";

		const dot = document.createElement("div");
		dot.className = "av-dot d-ok";
		availDiv.appendChild(dot);

		const textSpan = document.createElement("span");
		textSpan.style.fontSize = "10.5px";
		textSpan.style.color = "var(--success)";
		textSpan.textContent = "Available today";
		availDiv.appendChild(textSpan);

		info.appendChild(availDiv);
		card.appendChild(info);

		const radio = document.createElement("div");
		radio.className = "t-radio";
		const rdot = document.createElement("div");
		rdot.className = "t-rdot";
		radio.appendChild(rdot);
		card.appendChild(radio);

		card.addEventListener("click", (e) => {
			e.preventDefault();
			grid.querySelectorAll(".tech").forEach(c => c.classList.remove("sel"));
			card.classList.add("sel");
			selectedTechVisitTechnician = fullName;
			window.renderSelectedTechVisitAssignee();
			window.closeTechVisitAssigneeModal();
		});

		grid.appendChild(card);
	});
};

window.renderSelectedTechVisitType = function () {
	const card = document.getElementById("selected-tech-visit-type-card");
	if (!card) return;

	card.replaceChildren();

	if (!selectedTechVisitType) {
		card.classList.add("placeholder-state");
		card.style.borderStyle = "dashed";

		const leftWrap = document.createElement("div");
		leftWrap.className = "smc-left";

		const ico = document.createElement("div");
		ico.className = "smc-ico";
		ico.style.background = "var(--surface-3)";
		ico.style.color = "var(--muted-2)";
		ico.style.borderRadius = "10px";
		ico.textContent = "+";
		leftWrap.appendChild(ico);

		const info = document.createElement("div");
		info.className = "smc-info";

		const name = document.createElement("div");
		name.className = "smc-title";
		name.style.color = "var(--muted-2)";
		name.textContent = "Select Visit Type";
		info.appendChild(name);

		leftWrap.appendChild(info);
		card.appendChild(leftWrap);
		return;
	}

	card.classList.remove("placeholder-state");
	card.style.borderStyle = "solid";

	const t = TECH_VISIT_TYPES.find(item => item.id === selectedTechVisitType) || TECH_VISIT_TYPES[0];

	const leftWrap = document.createElement("div");
	leftWrap.className = "smc-left";

	const ico = document.createElement("div");
	ico.className = "smc-ico";
	ico.style.background = "var(--accent-soft)";
	ico.style.color = "var(--accent)";
	ico.style.fontSize = "20px";
	ico.style.display = "flex";
	ico.style.alignItems = "center";
	ico.style.justifyContent = "center";
	ico.textContent = t.icon;
	leftWrap.appendChild(ico);

	const info = document.createElement("div");
	info.className = "smc-info";

	const name = document.createElement("div");
	name.className = "smc-title";
	name.style.color = "var(--accent)";
	name.textContent = t.name;
	info.appendChild(name);

	const sub = document.createElement("div");
	sub.className = "smc-sub";
	sub.textContent = t.desc;
	info.appendChild(sub);

	leftWrap.appendChild(info);
	card.appendChild(leftWrap);

	const radioChk = document.createElement("div");
	radioChk.className = "smc-radio-chk";
	const radioDot = document.createElement("div");
	radioDot.className = "smc-radio-dot";
	radioChk.appendChild(radioDot);
	card.appendChild(radioChk);
	if (typeof window.renderEscalateSidebar === "function") {
		window.renderEscalateSidebar();
	}
};

window.renderSelectedTechVisitPriority = function () {
	const card = document.getElementById("selected-tech-visit-priority-card");
	if (!card) return;

	card.replaceChildren();

	if (!selectedTechVisitPriority) {
		card.classList.add("placeholder-state");
		card.style.borderStyle = "dashed";

		const leftWrap = document.createElement("div");
		leftWrap.className = "smc-left";

		const ico = document.createElement("div");
		ico.className = "smc-ico";
		ico.style.background = "var(--surface-3)";
		ico.style.color = "var(--muted-2)";
		ico.style.borderRadius = "10px";
		ico.textContent = "+";
		leftWrap.appendChild(ico);

		const info = document.createElement("div");
		info.className = "smc-info";

		const name = document.createElement("div");
		name.className = "smc-title";
		name.style.color = "var(--muted-2)";
		name.textContent = "Select Visit Priority";
		info.appendChild(name);

		leftWrap.appendChild(info);
		card.appendChild(leftWrap);
		return;
	}

	card.classList.remove("placeholder-state");
	card.style.borderStyle = "solid";

	const t = TECH_VISIT_PRIORITIES.find(item => item.id === selectedTechVisitPriority) || TECH_VISIT_PRIORITIES[1];
	const colors = PRIO_COLORS[t.id] || { bg: "var(--accent-soft)", text: "var(--accent)" };

	const leftWrap = document.createElement("div");
	leftWrap.className = "smc-left";

	const ico = document.createElement("div");
	ico.className = "smc-ico";
	ico.style.background = colors.bg;
	ico.style.color = colors.text;
	ico.style.fontSize = "20px";
	ico.style.display = "flex";
	ico.style.alignItems = "center";
	ico.style.justifyContent = "center";
	ico.textContent = t.emoji;
	leftWrap.appendChild(ico);

	const info = document.createElement("div");
	info.className = "smc-info";

	const name = document.createElement("div");
	name.className = "smc-title";
	name.style.color = colors.text;
	name.textContent = t.name;
	info.appendChild(name);

	const sub = document.createElement("div");
	sub.className = "smc-sub";
	sub.textContent = t.desc;
	info.appendChild(sub);

	leftWrap.appendChild(info);
	card.appendChild(leftWrap);

	const radioChk = document.createElement("div");
	radioChk.className = "smc-radio-chk";
	const radioDot = document.createElement("div");
	radioDot.className = "smc-radio-dot";
	radioChk.appendChild(radioDot);
	card.appendChild(radioChk);
	if (typeof window.renderEscalateSidebar === "function") {
		window.renderEscalateSidebar();
	}
};

window.renderSelectedTechVisitLocation = function () {
	const card = document.getElementById("selected-tech-visit-location-card");
	if (!card) return;

	card.replaceChildren();

	if (!selectedTechVisitLocation) {
		card.classList.add("placeholder-state");
		card.style.borderStyle = "dashed";

		const leftWrap = document.createElement("div");
		leftWrap.className = "smc-left";

		const ico = document.createElement("div");
		ico.className = "smc-ico";
		ico.style.background = "var(--surface-3)";
		ico.style.color = "var(--muted-2)";
		ico.style.borderRadius = "10px";
		ico.textContent = "+";
		leftWrap.appendChild(ico);

		const info = document.createElement("div");
		info.className = "smc-info";

		const name = document.createElement("div");
		name.className = "smc-title";
		name.style.color = "var(--muted-2)";
		name.textContent = "Select Location";
		info.appendChild(name);

		leftWrap.appendChild(info);
		card.appendChild(leftWrap);
		return;
	}

	card.classList.remove("placeholder-state");
	card.style.borderStyle = "solid";

	const addr = customerAddressesList.find(item => item.name === selectedTechVisitLocation) || {
		name: selectedTechVisitLocation,
		address_title: selectedTechVisitLocation,
		address_line1: "Customer Address"
	};

	const leftWrap = document.createElement("div");
	leftWrap.className = "smc-left";

	const ico = document.createElement("div");
	ico.className = "smc-ico";
	ico.style.background = "var(--accent-soft)";
	ico.style.color = "var(--accent)";
	ico.style.fontSize = "20px";
	ico.style.display = "flex";
	ico.style.alignItems = "center";
	ico.style.justifyContent = "center";
	ico.textContent = "📍";
	leftWrap.appendChild(ico);

	const info = document.createElement("div");
	info.className = "smc-info";

	const name = document.createElement("div");
	name.className = "smc-title";
	name.style.color = "var(--accent)";
	name.textContent = addr.address_title || addr.name;
	info.appendChild(name);

	const sub = document.createElement("div");
	sub.className = "smc-sub";
	const parts = [];
	if (addr.address_line1) parts.push(addr.address_line1);
	if (addr.address_line2) parts.push(addr.address_line2);

	let cityStatePin = "";
	if (addr.city) cityStatePin += addr.city;
	if (addr.state) {
		if (cityStatePin) cityStatePin += ", ";
		cityStatePin += addr.state;
	}
	if (addr.pincode) {
		if (cityStatePin) cityStatePin += " - ";
		cityStatePin += addr.pincode;
	}
	if (cityStatePin) parts.push(cityStatePin);

	sub.textContent = parts.join(", ") || addr.name;
	info.appendChild(sub);

	leftWrap.appendChild(info);
	card.appendChild(leftWrap);

	const radioChk = document.createElement("div");
	radioChk.className = "smc-radio-chk";
	const radioDot = document.createElement("div");
	radioDot.className = "smc-radio-dot";
	radioChk.appendChild(radioDot);
	card.appendChild(radioChk);
	if (typeof window.renderEscalateSidebar === "function") {
		window.renderEscalateSidebar();
	}
};

window.renderSelectedTechVisitSlot = function () {
	const card = document.getElementById("selected-tech-visit-slot-card");
	if (!card) return;

	card.replaceChildren();

	if (!selectedTechVisitSlot) {
		card.classList.add("placeholder-state");
		card.style.borderStyle = "dashed";

		const leftWrap = document.createElement("div");
		leftWrap.className = "smc-left";

		const ico = document.createElement("div");
		ico.className = "smc-ico";
		ico.style.background = "var(--surface-3)";
		ico.style.color = "var(--muted-2)";
		ico.style.borderRadius = "10px";
		ico.textContent = "+";
		leftWrap.appendChild(ico);

		const info = document.createElement("div");
		info.className = "smc-info";

		const name = document.createElement("div");
		name.className = "smc-title";
		name.style.color = "var(--muted-2)";
		name.textContent = "Select Time Slot";
		info.appendChild(name);

		leftWrap.appendChild(info);
		card.appendChild(leftWrap);
		return;
	}

	card.classList.remove("placeholder-state");
	card.style.borderStyle = "solid";

	let s = TECH_VISIT_SLOTS.find(item => item.id === selectedTechVisitSlot);
	if (!s) {
		const formattedSlot = window.formatCustomTimeSlot(selectedTechVisitSlot);
		s = { id: selectedTechVisitSlot, name: formattedSlot, desc: "Custom time slot", tagClass: "tag-pf", tagText: "Custom" };
	}

	const leftWrap = document.createElement("div");
	leftWrap.className = "smc-left";

	const ico = document.createElement("div");
	ico.className = "smc-ico";
	ico.style.background = "var(--accent-soft)";
	ico.style.color = "var(--accent)";
	ico.style.fontSize = "20px";
	ico.style.display = "flex";
	ico.style.alignItems = "center";
	ico.style.justifyContent = "center";
	ico.textContent = "🕒";
	leftWrap.appendChild(ico);

	const info = document.createElement("div");
	info.className = "smc-info";

	const name = document.createElement("div");
	name.className = "smc-title";
	name.style.color = "var(--accent)";
	name.textContent = s.name;
	info.appendChild(name);

	const sub = document.createElement("div");
	sub.className = "smc-sub";
	sub.textContent = s.desc;
	info.appendChild(sub);

	leftWrap.appendChild(info);
	card.appendChild(leftWrap);

	const radioChk = document.createElement("div");
	radioChk.className = "smc-radio-chk";
	const radioDot = document.createElement("div");
	radioDot.className = "smc-radio-dot";
	radioChk.appendChild(radioDot);
	card.appendChild(radioChk);
	if (typeof window.renderEscalateSidebar === "function") {
		window.renderEscalateSidebar();
	}
};

window.renderSelectedTechVisitAssignee = function () {
	const card = document.getElementById("selected-tech-visit-assignee-card");
	if (!card) return;

	card.replaceChildren();

	if (!selectedTechVisitTechnician) {
		card.classList.add("placeholder-state");
		card.style.borderStyle = "dashed";

		const leftWrap = document.createElement("div");
		leftWrap.className = "smc-left";

		const ico = document.createElement("div");
		ico.className = "smc-ico";
		ico.style.background = "var(--surface-3)";
		ico.style.color = "var(--muted-2)";
		ico.style.borderRadius = "10px";
		ico.textContent = "+";
		leftWrap.appendChild(ico);

		const info = document.createElement("div");
		info.className = "smc-info";

		const name = document.createElement("div");
		name.className = "smc-title";
		name.style.color = "var(--muted-2)";
		name.textContent = "Assign Technician";
		info.appendChild(name);

		leftWrap.appendChild(info);
		card.appendChild(leftWrap);
		return;
	}

	card.classList.remove("placeholder-state");
	card.style.borderStyle = "solid";

	const agent = loadedTechnicians.find(a => (a[1] || a[0]) === selectedTechVisitTechnician);
	const fullName = selectedTechVisitTechnician;
	const userImage = agent ? agent[2] : null;
	const designation = agent ? (agent[3] || "Field Technician") : "Field Technician";

	const leftWrap = document.createElement("div");
	leftWrap.className = "smc-left";

	const avatar = document.createElement("div");
	avatar.className = "smc-ico";
	avatar.style.borderRadius = "10px";
	avatar.style.overflow = "hidden";
	if (userImage) {
		const img = document.createElement("img");
		img.src = frappe.utils.get_file_link(userImage);
		img.style.width = "100%";
		img.style.height = "100%";
		img.style.objectFit = "cover";
		img.style.display = "block";
		img.alt = "avatar";
		img.onerror = function () {
			avatar.replaceChildren();
			avatar.textContent = getInitials(fullName);
			avatar.style.background = getAvatarGradient(fullName);
			avatar.style.color = "#ffffff";
			avatar.style.display = "flex";
			avatar.style.alignItems = "center";
			avatar.style.justifyContent = "center";
		};
		avatar.replaceChildren(img);
		avatar.style.background = "none";
	} else {
		avatar.textContent = getInitials(fullName);
		avatar.style.background = getAvatarGradient(fullName);
		avatar.style.color = "#ffffff";
		avatar.style.display = "flex";
		avatar.style.alignItems = "center";
		avatar.style.justifyContent = "center";
	}
	leftWrap.appendChild(avatar);

	const info = document.createElement("div");
	info.className = "smc-info";

	const nameDiv = document.createElement("div");
	nameDiv.className = "smc-title";
	nameDiv.style.color = "var(--accent)";
	nameDiv.textContent = fullName;
	info.appendChild(nameDiv);

	const sub = document.createElement("div");
	sub.className = "smc-sub";
	sub.textContent = designation;
	info.appendChild(sub);

	leftWrap.appendChild(info);
	card.appendChild(leftWrap);

	const radioChk = document.createElement("div");
	radioChk.className = "smc-radio-chk";
	const radioDot = document.createElement("div");
	radioDot.className = "smc-radio-dot";
	radioChk.appendChild(radioDot);
	card.appendChild(radioChk);
	if (typeof window.renderEscalateSidebar === "function") {
		window.renderEscalateSidebar();
	}
};

window.renderSelectedTechVisitStatus = function () {
	const card = document.getElementById("selected-tech-visit-status-card");
	if (!card) return;

	card.replaceChildren();

	if (!selectedTechVisitStatus) {
		card.classList.add("placeholder-state");
		card.style.borderStyle = "dashed";

		const leftWrap = document.createElement("div");
		leftWrap.className = "smc-left";

		const ico = document.createElement("div");
		ico.className = "smc-ico";
		ico.style.background = "var(--surface-3)";
		ico.style.color = "var(--muted-2)";
		ico.style.borderRadius = "10px";
		ico.textContent = "+";
		leftWrap.appendChild(ico);

		const info = document.createElement("div");
		info.className = "smc-info";

		const name = document.createElement("div");
		name.className = "smc-title";
		name.style.color = "var(--muted-2)";
		name.textContent = "Select Visit Status";
		info.appendChild(name);

		leftWrap.appendChild(info);
		card.appendChild(leftWrap);
		return;
	}

	card.classList.remove("placeholder-state");
	card.style.borderStyle = "solid";

	const t = TECH_VISIT_STATUSES.find(item => item.id === selectedTechVisitStatus) || TECH_VISIT_STATUSES[0];

	const leftWrap = document.createElement("div");
	leftWrap.className = "smc-left";

	const ico = document.createElement("div");
	ico.className = "smc-ico";
	ico.style.background = "var(--accent-soft)";
	ico.style.color = "var(--accent)";
	ico.style.fontSize = "20px";
	ico.style.display = "flex";
	ico.style.alignItems = "center";
	ico.style.justifyContent = "center";
	ico.textContent = t.icon;
	leftWrap.appendChild(ico);

	const info = document.createElement("div");
	info.className = "smc-info";

	const name = document.createElement("div");
	name.className = "smc-title";
	name.style.color = "var(--accent)";
	name.textContent = t.name;
	info.appendChild(name);

	const sub = document.createElement("div");
	sub.className = "smc-sub";
	sub.textContent = t.desc;
	info.appendChild(sub);

	leftWrap.appendChild(info);
	card.appendChild(leftWrap);

	const radioChk = document.createElement("div");
	radioChk.className = "smc-radio-chk";
	const radioDot = document.createElement("div");
	radioDot.className = "smc-radio-dot";
	radioChk.appendChild(radioDot);
	card.appendChild(radioChk);
	if (typeof window.renderEscalateSidebar === "function") {
		window.renderEscalateSidebar();
	}
};

window.openTechVisitStatusModal = function () {
	const modal = document.getElementById("tech-visit-status-picker-modal");
	if (modal) modal.style.display = "flex";
	window.renderTechVisitStatusPicker();
};

window.closeTechVisitStatusModal = function () {
	const modal = document.getElementById("tech-visit-status-picker-modal");
	if (modal) modal.style.display = "none";
};

window.renderTechVisitStatusPicker = function () {
	const grid = document.getElementById("tech-visit-status-picker-grid");
	if (!grid) return;

	grid.replaceChildren();

	TECH_VISIT_STATUSES.forEach(t => {
		const div = document.createElement("div");
		div.className = "vtype";
		div.setAttribute("data-val", t.id);
		if (selectedTechVisitStatus === t.id) {
			div.classList.add("sel");
		}

		const ico = document.createElement("div");
		ico.className = "vtype-ico";
		ico.textContent = t.icon;
		div.appendChild(ico);

		const nm = document.createElement("div");
		nm.className = "vtype-nm";
		nm.textContent = t.name;
		div.appendChild(nm);

		const sub = document.createElement("div");
		sub.className = "vtype-sub";
		sub.textContent = t.desc;
		div.appendChild(sub);

		div.addEventListener("click", (e) => {
			e.preventDefault();
			selectedTechVisitStatus = t.id;
			window.renderSelectedTechVisitStatus();
			window.closeTechVisitStatusModal();
		});

		grid.appendChild(div);
	});
};

window.openTechVisitTypeModal = function () {
	const modal = document.getElementById("tech-visit-type-picker-modal");
	if (modal) modal.style.display = "flex";
	window.renderTechVisitTypePicker();
};

window.closeTechVisitTypeModal = function () {
	const modal = document.getElementById("tech-visit-type-picker-modal");
	if (modal) modal.style.display = "none";
};

window.renderTechVisitTypePicker = function () {
	const grid = document.getElementById("tech-visit-type-picker-grid");
	if (!grid) return;

	grid.replaceChildren();

	TECH_VISIT_TYPES.forEach(t => {
		const div = document.createElement("div");
		div.className = "vtype";
		div.setAttribute("data-val", t.id);
		if (selectedTechVisitType === t.id) {
			div.classList.add("sel");
		}

		const ico = document.createElement("div");
		ico.className = "vtype-ico";
		ico.textContent = t.icon;
		div.appendChild(ico);

		const nm = document.createElement("div");
		nm.className = "vtype-nm";
		nm.textContent = t.name;
		div.appendChild(nm);

		const sub = document.createElement("div");
		sub.className = "vtype-sub";
		sub.textContent = t.desc;
		div.appendChild(sub);

		div.addEventListener("click", (e) => {
			e.preventDefault();
			selectedTechVisitType = t.id;
			window.renderSelectedTechVisitType();
			window.closeTechVisitTypeModal();
		});

		grid.appendChild(div);
	});
};

window.openTechVisitPriorityModal = function () {
	const modal = document.getElementById("tech-visit-priority-picker-modal");
	if (modal) modal.style.display = "flex";
	window.renderTechVisitPriorityPicker();
};

window.closeTechVisitPriorityModal = function () {
	const modal = document.getElementById("tech-visit-priority-picker-modal");
	if (modal) modal.style.display = "none";
};

window.renderTechVisitPriorityPicker = function () {
	const grid = document.getElementById("tech-visit-priority-picker-grid");
	if (!grid) return;

	grid.replaceChildren();

	TECH_VISIT_PRIORITIES.forEach(t => {
		const div = document.createElement("div");
		div.className = `prio ${t.class}`;
		if (selectedTechVisitPriority === t.id) {
			div.classList.add("sel");
		}
		div.setAttribute("data-val", t.id);

		const em = document.createElement("div");
		em.className = "prio-em";
		em.textContent = t.emoji;
		div.appendChild(em);

		const nm = document.createElement("div");
		nm.className = "prio-nm";
		nm.textContent = t.name;
		div.appendChild(nm);

		const sl = document.createElement("div");
		sl.className = "prio-sl";
		sl.textContent = t.desc;
		div.appendChild(sl);

		div.addEventListener("click", (e) => {
			e.preventDefault();
			selectedTechVisitPriority = t.id;
			window.renderSelectedTechVisitPriority();
			window.closeTechVisitPriorityModal();
		});

		grid.appendChild(div);
	});
};



window.openTechVisitEstDurationModal = function () {
	const modal = document.getElementById("tech-visit-estduration-picker-modal");
	if (modal) modal.style.display = "flex";
	const customInp = document.getElementById("tech-f-estduration-custom-inp");
	if (customInp) customInp.value = "";
	window.renderTechVisitEstDurationPicker();
};

window.closeTechVisitEstDurationModal = function () {
	const modal = document.getElementById("tech-visit-estduration-picker-modal");
	if (modal) modal.style.display = "none";
};

window.saveCustomTechVisitEstDuration = function () {
	const val = document.getElementById("tech-f-estduration-custom-inp")?.value?.trim();
	if (!val) {
		frappe.msgprint("Please enter a custom estimated duration value.");
		return;
	}
	selectedTechVisitEstDuration = window.formatCustomDuration(val);
	window.renderSelectedTechVisitEstDuration();
	window.closeTechVisitEstDurationModal();
};

window.renderSelectedTechVisitEstDuration = function () {
	const card = document.getElementById("selected-tech-visit-estduration-card");
	if (!card) return;

	card.replaceChildren();

	if (!selectedTechVisitEstDuration) {
		card.classList.add("placeholder-state");
		card.style.borderStyle = "dashed";

		const leftWrap = document.createElement("div");
		leftWrap.className = "smc-left";

		const ico = document.createElement("div");
		ico.className = "smc-ico";
		ico.style.background = "var(--surface-3)";
		ico.style.color = "var(--muted-2)";
		ico.style.borderRadius = "10px";
		ico.textContent = "+";
		leftWrap.appendChild(ico);

		const info = document.createElement("div");
		info.className = "smc-info";

		const name = document.createElement("div");
		name.className = "smc-title";
		name.style.color = "var(--muted-2)";
		name.textContent = "Select Estimated Duration";
		info.appendChild(name);

		leftWrap.appendChild(info);
		card.appendChild(leftWrap);
		return;
	}

	card.classList.remove("placeholder-state");
	card.style.borderStyle = "solid";

	let t = TECH_VISIT_ESTDURATIONS.find(item => item.id === selectedTechVisitEstDuration);
	if (!t) {
		const formattedDur = window.formatCustomDuration(selectedTechVisitEstDuration);
		t = { id: selectedTechVisitEstDuration, name: formattedDur, desc: "Custom duration", icon: "⏳" };
	}

	const leftWrap = document.createElement("div");
	leftWrap.className = "smc-left";

	const ico = document.createElement("div");
	ico.className = "smc-ico";
	ico.style.background = "var(--accent-soft)";
	ico.style.color = "var(--accent)";
	ico.style.fontSize = "20px";
	ico.style.display = "flex";
	ico.style.alignItems = "center";
	ico.style.justifyContent = "center";
	ico.textContent = t.icon;
	leftWrap.appendChild(ico);

	const info = document.createElement("div");
	info.className = "smc-info";

	const name = document.createElement("div");
	name.className = "smc-title";
	name.style.color = "var(--accent)";
	name.textContent = t.name;
	info.appendChild(name);

	const sub = document.createElement("div");
	sub.className = "smc-sub";
	sub.textContent = t.desc;
	info.appendChild(sub);

	leftWrap.appendChild(info);
	card.appendChild(leftWrap);

	const radioChk = document.createElement("div");
	radioChk.className = "smc-radio-chk";
	const radioDot = document.createElement("div");
	radioDot.className = "smc-radio-dot";
	radioChk.appendChild(radioDot);
	card.appendChild(radioChk);
	if (typeof window.renderEscalateSidebar === "function") {
		window.renderEscalateSidebar();
	}
};

window.renderTechVisitEstDurationPicker = function () {
	const grid = document.getElementById("tech-visit-estduration-picker-grid");
	if (!grid) return;

	grid.replaceChildren();

	TECH_VISIT_ESTDURATIONS.forEach(t => {
		const div = document.createElement("div");
		div.className = "vtype";
		if (selectedTechVisitEstDuration === t.id) {
			div.classList.add("sel");
		}
		div.setAttribute("data-val", t.id);

		const ico = document.createElement("div");
		ico.className = "vtype-ico";
		ico.textContent = t.icon;
		div.appendChild(ico);

		const nm = document.createElement("div");
		nm.className = "vtype-nm";
		nm.textContent = t.name;
		div.appendChild(nm);

		const sub = document.createElement("div");
		sub.className = "vtype-sub";
		sub.textContent = t.desc;
		div.appendChild(sub);

		div.addEventListener("click", (e) => {
			e.preventDefault();
			selectedTechVisitEstDuration = t.id;
			window.renderSelectedTechVisitEstDuration();
			window.closeTechVisitEstDurationModal();
		});

		grid.appendChild(div);
	});
};

window.openTechVisitLocationModal = function () {
	const modal = document.getElementById("tech-visit-location-picker-modal");
	if (modal) modal.style.display = "flex";
	window.renderTechVisitLocationPicker();
};

window.closeTechVisitLocationModal = function () {
	const modal = document.getElementById("tech-visit-location-picker-modal");
	if (modal) modal.style.display = "none";
};

window.renderTechVisitLocationPicker = function () {
	const grid = document.getElementById("tech-visit-location-picker-grid");
	if (!grid) return;

	grid.replaceChildren();

	if (customerAddressesList.length === 0) {
		const emptyMsg = document.createElement("div");
		emptyMsg.style.gridColumn = "1 / -1";
		emptyMsg.style.textAlign = "center";
		emptyMsg.style.padding = "24px";
		emptyMsg.style.color = "var(--muted)";
		emptyMsg.textContent = "No addresses linked to this Customer.";
		grid.appendChild(emptyMsg);
		return;
	}

	customerAddressesList.forEach(addr => {
		const div = document.createElement("div");
		div.className = "tech";
		div.style.flexDirection = "column";
		div.style.alignItems = "flex-start";
		div.style.gap = "4px";
		div.style.padding = "12px 14px";
		if (selectedTechVisitLocation === addr.name) {
			div.classList.add("sel");
		}
		div.setAttribute("data-val", addr.name);

		const title = document.createElement("div");
		title.style.fontWeight = "700";
		title.style.fontSize = "13px";
		title.style.color = selectedTechVisitLocation === addr.name ? "var(--accent)" : "var(--text)";
		title.textContent = addr.address_title || addr.name;
		div.appendChild(title);

		const line1 = document.createElement("div");
		line1.style.fontSize = "11px";
		line1.style.color = "var(--muted)";
		line1.textContent = addr.address_line1 || "";
		div.appendChild(line1);

		if (addr.address_line2) {
			const line2 = document.createElement("div");
			line2.style.fontSize = "11px";
			line2.style.color = "var(--muted)";
			line2.textContent = addr.address_line2;
			div.appendChild(line2);
		}

		const cityState = document.createElement("div");
		cityState.style.fontSize = "11.5px";
		cityState.style.fontWeight = "600";
		cityState.style.color = "var(--muted)";
		const csParts = [];
		if (addr.city) csParts.push(addr.city);
		if (addr.state) csParts.push(addr.state);
		if (addr.pincode) csParts.push(addr.pincode);
		cityState.textContent = csParts.join(", ");
		div.appendChild(cityState);

		div.addEventListener("click", (e) => {
			e.preventDefault();
			selectedTechVisitLocation = addr.name;
			window.renderSelectedTechVisitLocation();
			window.closeTechVisitLocationModal();
		});

		grid.appendChild(div);
	});
};

window.openTechVisitContactModal = function () {
	const modal = document.getElementById("tech-visit-contact-picker-modal");
	if (modal) modal.style.display = "flex";
	window.renderTechVisitContactPicker();
};

window.closeTechVisitContactModal = function () {
	const modal = document.getElementById("tech-visit-contact-picker-modal");
	if (modal) modal.style.display = "none";
};

window.renderTechVisitContactPicker = function () {
	const grid = document.getElementById("tech-visit-contact-picker-grid");
	if (!grid) return;

	grid.replaceChildren();

	if (customerContactsList.length === 0) {
		const emptyMsg = document.createElement("div");
		emptyMsg.style.gridColumn = "1 / -1";
		emptyMsg.style.textAlign = "center";
		emptyMsg.style.padding = "24px";
		emptyMsg.style.color = "var(--muted)";
		emptyMsg.textContent = "No contacts linked to this Customer.";
		grid.appendChild(emptyMsg);
		return;
	}

	customerContactsList.forEach(c => {
		const div = document.createElement("div");
		div.className = "tech"; // reuse tech element styling
		div.style.flexDirection = "row";
		div.style.alignItems = "center";
		div.style.gap = "12px";
		div.style.padding = "12px 14px";

		const isSelected = selectedTechVisitContact && selectedTechVisitContact.contact_id === c.name;
		if (isSelected) {
			div.classList.add("sel");
		}
		div.setAttribute("data-val", c.name);

		// Avatar circle
		const av = document.createElement("div");
		av.style.width = "36px";
		av.style.height = "36px";
		av.style.borderRadius = "50%";
		av.style.background = getAvatarGradient(c.first_name || c.name);
		av.style.color = "#fff";
		av.style.fontWeight = "bold";
		av.style.display = "flex";
		av.style.alignItems = "center";
		av.style.justifyContent = "center";
		av.style.fontSize = "13px";
		av.style.flexShrink = "0";
		const fullName = c.first_name ? `${c.first_name} ${c.last_name || ""}`.trim() : c.name;
		av.textContent = getInitials(fullName);
		div.appendChild(av);

		// Info container
		const info = document.createElement("div");
		info.style.flex = "1";
		info.style.minWidth = "0";
		info.style.textAlign = "left";

		const nameDiv = document.createElement("div");
		nameDiv.style.fontWeight = "700";
		nameDiv.style.fontSize = "13px";
		nameDiv.style.color = isSelected ? "var(--accent)" : "var(--text)";
		nameDiv.textContent = fullName;
		info.appendChild(nameDiv);

		if (c.designation) {
			const desig = document.createElement("div");
			desig.style.fontSize = "11px";
			desig.style.color = "var(--muted)";
			desig.textContent = c.designation;
			info.appendChild(desig);
		}

		const contactDetails = [];
		if (c.email_id) contactDetails.push(c.email_id);
		if (c.mobile_no || c.phone) contactDetails.push(c.mobile_no || c.phone);
		if (contactDetails.length > 0) {
			const detailsDiv = document.createElement("div");
			detailsDiv.style.fontSize = "11px";
			detailsDiv.style.color = "var(--accent)";
			detailsDiv.style.marginTop = "2px";
			detailsDiv.textContent = contactDetails.join(" · ");
			info.appendChild(detailsDiv);
		}

		div.appendChild(info);

		div.addEventListener("click", (e) => {
			e.preventDefault();
			const parts = [];
			if (c.designation) parts.push(c.designation);
			if (c.email_id) parts.push(c.email_id);
			if (c.mobile_no || c.phone) parts.push(c.mobile_no || c.phone);

			selectedTechVisitContact = {
				contact_id: c.name,
				name: fullName,
				meta: parts.join(" · ")
			};
			window.renderSelectedTechVisitContact();
			window.closeTechVisitContactModal();
		});

		grid.appendChild(div);
	});
};

window.openTechVisitSlotModal = function () {
	const modal = document.getElementById("tech-visit-slot-picker-modal");
	if (modal) modal.style.display = "flex";
	const customInp = document.getElementById("tech-f-slot-custom-inp");
	if (customInp) customInp.value = "";
	window.renderTechVisitSlotPicker();
};

window.closeTechVisitSlotModal = function () {
	const modal = document.getElementById("tech-visit-slot-picker-modal");
	if (modal) modal.style.display = "none";
};

window.saveCustomTechVisitSlot = function () {
	const val = document.getElementById("tech-f-slot-custom-inp")?.value?.trim();
	if (!val) {
		frappe.msgprint("Please enter a custom time slot value.");
		return;
	}
	selectedTechVisitSlot = window.formatCustomTimeSlot(val);
	window.renderSelectedTechVisitSlot();
	window.closeTechVisitSlotModal();
};

window.renderTechVisitSlotPicker = function () {
	const grid = document.getElementById("tech-visit-slot-picker-grid");
	if (!grid) return;

	grid.replaceChildren();

	TECH_VISIT_SLOTS.forEach(s => {
		const div = document.createElement("div");
		div.className = "slot";
		if (s.status === "taken") {
			div.classList.add("taken");
		} else if (selectedTechVisitSlot === s.id) {
			div.classList.add("sel");
		}
		div.setAttribute("data-val", s.id);

		const t = document.createElement("div");
		t.className = "slot-t";
		t.textContent = s.name;
		div.appendChild(t);

		const l = document.createElement("div");
		l.className = "slot-l";
		l.textContent = s.desc;
		div.appendChild(l);

		const tag = document.createElement("span");
		tag.className = `slot-tag ${s.tagClass}`;
		tag.textContent = s.tagText;
		div.appendChild(tag);

		div.addEventListener("click", (e) => {
			e.preventDefault();
			selectedTechVisitSlot = s.id;
			window.renderSelectedTechVisitSlot();
			window.closeTechVisitSlotModal();
		});

		grid.appendChild(div);
	});
};

window.openTechVisitAssigneeModal = function () {
	const modal = document.getElementById("tech-visit-assignee-picker-modal");
	if (modal) modal.style.display = "flex";
	const searchInp = document.getElementById("tech-visit-assignee-search");
	if (searchInp) searchInp.value = "";
	window.renderTechVisitAssigneePicker();
};

window.closeTechVisitAssigneeModal = function () {
	const modal = document.getElementById("tech-visit-assignee-picker-modal");
	if (modal) modal.style.display = "none";
};

window.renderTechVisitAssigneePicker = function () {
	window.populateTechniciansInWizard(loadedTechnicians);
};

$(document).off("input", "#tech-visit-assignee-search").on("input", "#tech-visit-assignee-search", function () {
	const query = $(this).val().toLowerCase().trim();
	if (!query) {
		window.populateTechniciansInWizard(loadedTechnicians);
		return;
	}
	const filtered = loadedTechnicians.filter(agent => {
		const name = (agent[1] || agent[0] || "").toLowerCase();
		const designation = (agent[3] || "").toLowerCase();
		return name.includes(query) || designation.includes(query);
	});
	window.populateTechniciansInWizard(filtered);
});

window.setTechVisitMode = function (mode) {
	const listPanel = document.getElementById("tech-existing-list-panel");
	const stepperHeader = document.getElementById("tech-stepper-header");
	const step1Panel = document.getElementById("tech-step-panel-1");
	const step2Panel = document.getElementById("tech-step-panel-2");
	const step3Panel = document.getElementById("tech-step-panel-3");
	const step4Panel = document.getElementById("tech-step-panel-4");
	const saveBtn = document.getElementById("btn-save-tech-visit");
	const nextBtn = document.getElementById("btn-tech-next");
	const backBtn = document.getElementById("btn-tech-back");
	const newTriggerBtn = document.getElementById("btn-tech-new-trigger");

	if (mode === "list") {
		if (listPanel) listPanel.style.display = "block";
		if (stepperHeader) stepperHeader.style.display = "none";
		if (step1Panel) step1Panel.style.display = "none";
		if (step2Panel) step2Panel.style.display = "none";
		if (step3Panel) step3Panel.style.display = "none";
		if (step4Panel) step4Panel.style.display = "none";
		if (saveBtn) saveBtn.style.display = "none";
		if (nextBtn) nextBtn.style.display = "none";
		if (backBtn) backBtn.style.display = "none";
		if (newTriggerBtn) newTriggerBtn.style.display = "inline-flex";
	} else {
		if (listPanel) listPanel.style.display = "none";
		if (stepperHeader) stepperHeader.style.display = "flex";
		if (newTriggerBtn) newTriggerBtn.style.display = "none";
		currentTechVisitStep = 1;
		window.setScheduleTechnicianVisitStep(1);
	}
};

const loadTechnicianVisitIntoForm = (visit) => {
	currentTechVisitName = visit.name;

	// Set Step 1 fields
	selectedTechVisitReason = visit.why_remote_failed || "";
	window.renderSelectedTechVisitReason();



	const findingsTa = document.getElementById("tech-f-findings");
	if (findingsTa) findingsTa.value = visit.diagnostic_findings || "";

	const errReason = document.getElementById("tech-err-reason");
	if (errReason) errReason.style.display = "none";

	selectedTechVisitStatus = visit.status || "Scheduled";
	window.renderSelectedTechVisitStatus();

	selectedTechVisitType = visit.visit_type || "Diagnosis & Repair";
	window.renderSelectedTechVisitType();

	const visitDateInp = document.getElementById("tech-f-visitdate");
	if (visitDateInp) visitDateInp.value = visit.visit_date || "";

	selectedTechVisitPriority = visit.visit_priority || "Normal";
	window.renderSelectedTechVisitPriority();

	selectedTechVisitSlot = visit.time_slot || "10:00 AM";
	window.renderSelectedTechVisitSlot();

	selectedTechVisitLocation = visit.location || "";
	window.renderSelectedTechVisitLocation();

	selectedTechVisitEstDuration = visit.estimated_duration || "1.5 - 2 hours";
	window.renderSelectedTechVisitEstDuration();

	// Match technician User ID to full name
	const techObj = loadedTechnicians.find(u => (u[0] === visit.assigned_technician) || (u[1] === visit.assigned_technician));
	selectedTechVisitTechnician = techObj ? (techObj[1] || techObj[0]) : (visit.assigned_technician || "");
	window.renderSelectedTechVisitAssignee();

	// Match contact
	const contactObj = customerContactsList.find(c => c.name === visit.customer_contact);
	if (contactObj) {
		const parts = [];
		if (contactObj.designation) parts.push(contactObj.designation);
		if (contactObj.email_id) parts.push(contactObj.email_id);
		if (contactObj.mobile_no || contactObj.phone) parts.push(contactObj.mobile_no || contactObj.phone);

		selectedTechVisitContact = {
			contact_id: contactObj.name,
			name: contactObj.first_name ? `${contactObj.first_name} ${contactObj.last_name || ""}`.trim() : contactObj.name,
			meta: parts.join(" · ")
		};
	} else if (visit.customer_contact) {
		selectedTechVisitContact = {
			contact_id: visit.customer_contact,
			name: visit.customer_contact,
			meta: ""
		};
	} else {
		selectedTechVisitContact = null;
	}
	window.renderSelectedTechVisitContact();

	const onsiteContactInp = document.getElementById("tech-f-onsite-contact");
	if (onsiteContactInp) onsiteContactInp.value = visit.on_site_contact || "";

	const availNotesInp = document.getElementById("tech-f-avail-notes");
	if (availNotesInp) availNotesInp.value = visit.availability_notes || "";
};

const getDefaultTechVisitContact = () => {
	const issueContacts = _current_ticket_details?.issue_contact_list || [];
	const tpocContact = issueContacts.find(c => c.tpoc);
	if (tpocContact) {
		// user_name is the actual Contact docname (Link field); `name` is just the child row ID
		const actualContactId = tpocContact.user_name || tpocContact.name;
		if (!actualContactId) return null;

		const parts = [];
		const customerName = _current_ticket_details?.customer || "";
		if (customerName) parts.push(customerName);
		if (tpocContact.designation) parts.push(tpocContact.designation);
		if (tpocContact.email_id) parts.push(tpocContact.email_id);
		const ph = tpocContact.mobile_no || tpocContact.phone;
		if (ph) parts.push(ph);

		return {
			contact_id: actualContactId,
			name: tpocContact.user_name || "Unnamed Contact",
			meta: parts.join(" · ")
		};
	}

	const customerTpoc = customerContactsList.find(c => c.tpoc || c.custom_tpoc);
	if (customerTpoc) {
		const parts = [];
		const customerName = _current_ticket_details?.customer || "";
		if (customerName) parts.push(customerName);
		if (customerTpoc.designation) parts.push(customerTpoc.designation);
		if (customerTpoc.email_id) parts.push(customerTpoc.email_id);
		const ph = customerTpoc.mobile_no || customerTpoc.phone;
		if (ph) parts.push(ph);

		return {
			contact_id: customerTpoc.name,
			name: customerTpoc.first_name ? `${customerTpoc.first_name} ${customerTpoc.last_name || ""}`.trim() : customerTpoc.name,
			meta: parts.join(" · ")
		};
	}

	return null;
};

const openNewTechnicianVisitForm = () => {
	currentTechVisitName = "";

	selectedTechVisitReason = "";
	window.renderSelectedTechVisitReason();



	const findingsTa = document.getElementById("tech-f-findings");
	if (findingsTa) findingsTa.value = "";

	const errReason = document.getElementById("tech-err-reason");
	if (errReason) errReason.style.display = "none";

	selectedTechVisitStatus = "";
	window.renderSelectedTechVisitStatus();

	selectedTechVisitType = "";
	window.renderSelectedTechVisitType();

	const visitDateInp = document.getElementById("tech-f-visitdate");
	if (visitDateInp) {
		const tomorrow = new Date();
		tomorrow.setDate(tomorrow.getDate() + 1);
		visitDateInp.value = tomorrow.toISOString().split("T")[0];
	}

	selectedTechVisitPriority = "";
	window.renderSelectedTechVisitPriority();

	selectedTechVisitSlot = "";
	window.renderSelectedTechVisitSlot();

	selectedTechVisitLocation = "";
	if (customerAddressesList.length > 0) {
		const primary = customerAddressesList.find(addr => addr.is_primary_address) || customerAddressesList[0];
		selectedTechVisitLocation = primary.name;
	}
	window.renderSelectedTechVisitLocation();

	selectedTechVisitEstDuration = "";
	window.renderSelectedTechVisitEstDuration();

	selectedTechVisitTechnician = "";
	window.renderSelectedTechVisitAssignee();

	const onsiteContactInp = document.getElementById("tech-f-onsite-contact");
	if (onsiteContactInp) onsiteContactInp.value = "";

	const availNotesInp = document.getElementById("tech-f-avail-notes");
	if (availNotesInp) availNotesInp.value = "";

	selectedTechVisitContact = getDefaultTechVisitContact();
	window.renderSelectedTechVisitContact();
};

window.openScheduleTechnicianVisitModal = function () {
	frappe.call({
		method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_users_with_role_query",
		args: {
			doctype: "User",
			txt: "",
			searchfield: "name",
			start: 0,
			page_len: 100,
			filters: {}
		},
		callback: function (r) {
			loadedTechnicians = r.message || [];
			selectedTechVisitTechnician = "";
			window.renderSelectedTechVisitAssignee();
		}
	});

	window.renderSelectedTechVisitReason();
	const modal = document.getElementById("schedule-technician-visit-modal");
	if (modal) modal.style.display = "flex";

	const visits = (_current_ticket_details && _current_ticket_details.technician_visits) || [];
	if (visits.length > 0) {
		window.setTechVisitMode("list");
		const listContainer = document.getElementById("tech-existing-list-container");
		if (listContainer) {
			listContainer.replaceChildren();
			visits.forEach(v => {
				const card = document.createElement("div");
				card.className = "existing-tech-card";
				card.style.cssText = "padding: 12px 16px; border: 1px solid var(--border); border-radius: 8px; cursor: pointer; background: var(--surface); display: flex; justify-content: space-between; align-items: center; transition: all 0.2s ease;";

				// Hover effect
				card.onmouseover = () => {
					card.style.borderColor = "var(--accent)";
					card.style.background = "var(--accent-soft)";
					card.style.transform = "translateY(-1px)";
					card.style.boxShadow = "0 4px 12px rgba(0, 0, 0, 0.05)";
				};
				card.onmouseout = () => {
					card.style.borderColor = "var(--border)";
					card.style.background = "var(--surface)";
					card.style.transform = "none";
					card.style.boxShadow = "none";
				};

				const leftInfo = document.createElement("div");
				const titleDiv = document.createElement("div");
				titleDiv.style.fontWeight = "700";
				titleDiv.style.fontSize = "14px";
				titleDiv.style.color = "var(--text)";
				titleDiv.textContent = `${v.name} : ${v.visit_type}`;
				leftInfo.appendChild(titleDiv);

				const metaDiv = document.createElement("div");
				metaDiv.style.fontSize = "12px";
				metaDiv.style.color = "var(--muted-2)";
				metaDiv.style.marginTop = "4px";
				metaDiv.style.display = "flex";
				metaDiv.style.alignItems = "center";
				metaDiv.style.gap = "8px";
				metaDiv.textContent = `Date: ${v.visit_date} | Slot: ${window.formatCustomTimeSlot(v.time_slot)} | Priority: ${v.visit_priority}`;

				const statusSpan = document.createElement("span");
				statusSpan.style.fontSize = "10.5px";
				statusSpan.style.fontWeight = "600";
				statusSpan.style.padding = "1px 6px";
				statusSpan.style.borderRadius = "20px";
				const statusVal = v.status || "Scheduled";
				statusSpan.textContent = statusVal;
				if (statusVal === "Scheduled") {
					statusSpan.style.background = "var(--accent-soft)";
					statusSpan.style.color = "var(--accent)";
				} else if (statusVal === "In Progress") {
					statusSpan.style.background = "var(--warn-bg)";
					statusSpan.style.color = "var(--warn)";
				} else if (statusVal === "Completed") {
					statusSpan.style.background = "var(--success-bg)";
					statusSpan.style.color = "var(--success)";
				} else if (statusVal === "Cancelled") {
					statusSpan.style.background = "var(--danger-bg)";
					statusSpan.style.color = "var(--danger)";
				}
				metaDiv.appendChild(statusSpan);
				leftInfo.appendChild(metaDiv);

				const detailDiv = document.createElement("div");
				detailDiv.style.fontSize = "11px";
				detailDiv.style.color = "var(--muted)";
				detailDiv.style.marginTop = "2px";
				detailDiv.textContent = `Technician: ${v.assigned_technician}`;
				leftInfo.appendChild(detailDiv);

				card.appendChild(leftInfo);

				const editLabel = document.createElement("div");
				editLabel.style.color = "var(--accent)";
				editLabel.style.fontWeight = "600";
				editLabel.style.fontSize = "13px";
				editLabel.style.display = "flex";
				editLabel.style.alignItems = "center";
				editLabel.style.gap = "4px";
				editLabel.innerHTML = `Edit <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px; height:14px;"><polyline points="9 18 15 12 9 6"/></svg>`;
				card.appendChild(editLabel);

				card.addEventListener("click", () => {
					window.setTechVisitMode("wizard");
					loadTechnicianVisitIntoForm(v);
				});

				listContainer.appendChild(card);
			});
		}
	} else {
		window.setTechVisitMode("wizard");
		openNewTechnicianVisitForm();
	}

	currentTechVisitStep = 1;

	// Reset Step 1 fields
	selectedTechVisitReason = "";
	window.renderSelectedTechVisitReason();



	const findingsTa = document.getElementById("tech-f-findings");
	if (findingsTa) findingsTa.value = "";

	const errReason = document.getElementById("tech-err-reason");
	if (errReason) errReason.style.display = "none";

	// Reset Step 2 fields
	selectedTechVisitType = "";
	window.renderSelectedTechVisitType();

	const visitDateInp = document.getElementById("tech-f-visitdate");
	if (visitDateInp) {
		const tomorrow = new Date();
		tomorrow.setDate(tomorrow.getDate() + 1);
		visitDateInp.value = tomorrow.toISOString().split("T")[0];
	}

	selectedTechVisitPriority = "";
	window.renderSelectedTechVisitPriority();

	selectedTechVisitSlot = "";
	window.renderSelectedTechVisitSlot();

	customerAddressesList = [];
	selectedTechVisitLocation = "";
	window.renderSelectedTechVisitLocation();

	const customerName = (_current_ticket_details && _current_ticket_details.customer) || "";
	if (customerName) {
		frappe.call({
			method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_customer_addresses",
			args: { customer: customerName },
			callback: function (res) {
				customerAddressesList = res.message || [];
				if (customerAddressesList.length > 0) {
					const primary = customerAddressesList.find(addr => addr.is_primary_address) || customerAddressesList[0];
					selectedTechVisitLocation = primary.name;
				}
				window.renderSelectedTechVisitLocation();
			}
		});
	}

	selectedTechVisitEstDuration = "";
	window.renderSelectedTechVisitEstDuration();

	selectedTechVisitTechnician = "";
	window.renderSelectedTechVisitAssignee();

	const successOverlay = document.getElementById("tech-suc-ov");
	if (successOverlay) successOverlay.style.display = "none";

	const onsiteContactInp = document.getElementById("tech-f-onsite-contact");
	if (onsiteContactInp) onsiteContactInp.value = "";

	const availNotesInp = document.getElementById("tech-f-avail-notes");
	if (availNotesInp) availNotesInp.value = "";

	// Initialize and fetch customer contacts
	customerContactsList = [];
	selectedTechVisitContact = null;
	window.renderSelectedTechVisitContact();

	if (customerName) {
		frappe.call({
			method: "renewal_module.custom_module.page.ticket_list.ticket_list.get_customer_contacts",
			args: { customer: customerName },
			callback: function (res) {
				customerContactsList = res.message || [];
				selectedTechVisitContact = getDefaultTechVisitContact();
				window.renderSelectedTechVisitContact();
			}
		});
	} else {
		selectedTechVisitContact = getDefaultTechVisitContact();
		window.renderSelectedTechVisitContact();
	}
};

window.closeScheduleTechnicianVisitModal = function () {
	const modal = document.getElementById("schedule-technician-visit-modal");
	if (modal) modal.style.display = "none";
};

window.setScheduleTechnicianVisitStep = function (step) {
	// Hide all panels
	document.querySelectorAll(".tech-step-panel").forEach(p => p.style.display = "none");
	// Show active panel
	const activePanel = document.getElementById(`tech-step-panel-${step}`);
	if (activePanel) activePanel.style.display = "block";

	// Update indicators
	document.querySelectorAll(".tech-step-indicator").forEach(indicator => {
		const indicatorStep = parseInt(indicator.getAttribute("data-step"), 10);
		const numEl = indicator.querySelector(".tech-step-num");

		if (indicatorStep === step) {
			indicator.style.color = "var(--accent)";
			indicator.style.fontWeight = "700";
			if (numEl) {
				numEl.style.background = "var(--accent)";
				numEl.style.color = "#fff";
			}
		} else if (indicatorStep < step) {
			indicator.style.color = "var(--success, #22c55e)";
			indicator.style.fontWeight = "600";
			if (numEl) {
				numEl.style.background = "var(--success, #22c55e)";
				numEl.style.color = "#fff";
			}
		} else {
			indicator.style.color = "var(--muted)";
			indicator.style.fontWeight = "500";
			if (numEl) {
				numEl.style.background = "var(--surface-3)";
				numEl.style.color = "var(--muted)";
			}
		}
	});

	// Update buttons
	const backBtn = document.getElementById("btn-tech-back");
	const nextBtn = document.getElementById("btn-tech-next");
	const saveBtn = document.getElementById("btn-save-tech-visit");

	if (backBtn) backBtn.style.display = step === 1 ? "none" : "block";
	if (nextBtn) nextBtn.style.display = step === 4 ? "none" : "block";
	if (saveBtn) saveBtn.style.display = step === 4 ? "block" : "none";

	// Update Review step
	if (step === 4) {
		const dateVal = document.getElementById("tech-f-visitdate")?.value || "";
		let formattedDate = "";
		if (dateVal) {
			try {
				const dt = new Date(dateVal);
				formattedDate = dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
			} catch (e) {
				formattedDate = dateVal;
			}
		}

		const estDur = window.formatCustomDuration(selectedTechVisitEstDuration);
		const addressObj = customerAddressesList.find(addr => addr.name === selectedTechVisitLocation);
		let loc = "";
		if (addressObj) {
			const parts = [];
			if (addressObj.address_title) parts.push(addressObj.address_title);
			if (addressObj.address_line1) parts.push(addressObj.address_line1);
			if (addressObj.address_line2) parts.push(addressObj.address_line2);

			let cityStatePin = "";
			if (addressObj.city) cityStatePin += addressObj.city;
			if (addressObj.state) {
				if (cityStatePin) cityStatePin += ", ";
				cityStatePin += addressObj.state;
			}
			if (addressObj.pincode) {
				if (cityStatePin) cityStatePin += " - ";
				cityStatePin += addressObj.pincode;
			}
			if (cityStatePin) parts.push(cityStatePin);

			loc = parts.join(", ");
		} else {
			loc = selectedTechVisitLocation || "";
		}
		const reason = selectedTechVisitReason || "";

		const rvType = document.getElementById("tech-rv-type");
		if (rvType) rvType.textContent = selectedTechVisitType;

		const rvStatus = document.getElementById("tech-rv-status");
		if (rvStatus) rvStatus.textContent = selectedTechVisitStatus || "Scheduled";

		const rvDt = document.getElementById("tech-rv-dt");
		if (rvDt) rvDt.textContent = `${formattedDate} · ${window.formatCustomTimeSlot(selectedTechVisitSlot)}`;

		const rvDur = document.getElementById("tech-rv-duration");
		if (rvDur) rvDur.textContent = estDur;

		const rvTech = document.getElementById("tech-rv-tech");
		if (rvTech) rvTech.textContent = selectedTechVisitTechnician;

		const rvPrio = document.getElementById("tech-rv-prio");
		if (rvPrio) {
			const emoji = selectedTechVisitPriority === "Low" ? "🟢" : selectedTechVisitPriority === "Normal" ? "🟡" : selectedTechVisitPriority === "Urgent" ? "🔴" : "🚨";
			rvPrio.textContent = `${emoji} ${selectedTechVisitPriority}`;
		}

		const rvLoc = document.getElementById("tech-rv-loc");
		if (rvLoc) rvLoc.textContent = loc;

		const onsiteContactName = document.getElementById("tech-f-onsite-contact")?.value || "";
		const availNotes = document.getElementById("tech-f-avail-notes")?.value || "";

		const rvContactName = onsiteContactName.trim() ? onsiteContactName.trim() : (selectedTechVisitContact?.name || "");
		let rvContactMeta = selectedTechVisitContact?.meta || "";
		if (availNotes) {
			rvContactMeta += ` · ${availNotes}`;
		}

		const rvContact = document.getElementById("tech-rv-contact");
		if (rvContact) rvContact.textContent = rvContactName;

		const rvContactSub = document.getElementById("tech-rv-contact-sub");
		if (rvContactSub) rvContactSub.textContent = rvContactMeta;

		const rvReason = document.getElementById("tech-rv-reason");
		if (rvReason) rvReason.textContent = reason;
	}
};

// Selection clicks in Step 2
$(document).off("click", "#esc-vtype-grid .vtype").on("click", "#esc-vtype-grid .vtype", function (e) {
	e.preventDefault();
	$("#esc-vtype-grid .vtype").removeClass("sel");
	$(this).addClass("sel");
	selectedEscalationType = $(this).attr("data-val") || "";
});

$(document).off("click", "#esc-slot-grid .slot").on("click", "#esc-slot-grid .slot", function (e) {
	e.preventDefault();
	$("#esc-slot-grid .slot").removeClass("sel");
	$(this).addClass("sel");
	selectedVisitSlot = $(this).attr("data-val") || "";
});




// Close/Cancel button triggers
$(document).off("click", "#btn-close-tech-visit-modal, #btn-cancel-tech-visit-modal").on("click", "#btn-close-tech-visit-modal, #btn-cancel-tech-visit-modal", (e) => {
	e.preventDefault();
	window.closeScheduleTechnicianVisitModal();
});

$(document).off("click", "#btn-tech-new-trigger").on("click", "#btn-tech-new-trigger", (e) => {
	e.preventDefault();
	window.setTechVisitMode("wizard");
	openNewTechnicianVisitForm();
});

// Next / Back triggers
$(document).off("click", "#btn-tech-next").on("click", "#btn-tech-next", (e) => {
	e.preventDefault();
	if (currentTechVisitStep === 1) {
		const reason = selectedTechVisitReason;
		const errSpan = document.getElementById("tech-err-reason");
		const reasonCard = document.getElementById("selected-tech-visit-reason-card");

		if (!reason) {
			if (errSpan) errSpan.style.display = "block";
			if (reasonCard) reasonCard.classList.add("err");
			return;
		} else {
			if (errSpan) errSpan.style.display = "none";
			if (reasonCard) reasonCard.classList.remove("err");
		}
	}
	if (currentTechVisitStep === 2) {
		if (!selectedTechVisitContact) {
			frappe.msgprint("Please select a customer contact.");
			return;
		}
		if (!selectedTechVisitLocation) {
			frappe.msgprint("Please select a visit location.");
			return;
		}
		if (!selectedTechVisitTechnician) {
			frappe.msgprint("Please select an assigned technician.");
			return;
		}
	}
	if (currentTechVisitStep === 3) {
		const dateVal = document.getElementById("tech-f-visitdate")?.value || "";
		if (!dateVal) {
			frappe.msgprint("Please pick a visit date.");
			return;
		}
		if (!selectedTechVisitType) {
			frappe.msgprint("Please select a visit type.");
			return;
		}
		if (!selectedTechVisitStatus) {
			frappe.msgprint("Please select a visit status.");
			return;
		}
		if (!selectedTechVisitPriority) {
			frappe.msgprint("Please select a visit priority.");
			return;
		}
		if (!selectedTechVisitSlot) {
			frappe.msgprint("Please select a time slot.");
			return;
		}
		if (!selectedTechVisitEstDuration) {
			frappe.msgprint("Please select an estimated duration.");
			return;
		}
	}
	currentTechVisitStep++;
	window.setScheduleTechnicianVisitStep(currentTechVisitStep);
});

$(document).off("click", "#btn-tech-back").on("click", "#btn-tech-back", (e) => {
	e.preventDefault();
	currentTechVisitStep--;
	window.setScheduleTechnicianVisitStep(currentTechVisitStep);
});

// Confirm & Schedule Save trigger
$(document).off("click", "#btn-save-tech-visit").on("click", "#btn-save-tech-visit", (e) => {
	e.preventDefault();

	const issueName = selectedTicketId || document.getElementById("d-id")?.textContent?.trim();
	if (!issueName || issueName === "-") {
		frappe.show_alert({ message: __("Error: No active ticket loaded."), indicator: "red" });
		return;
	}

	const reason = selectedTechVisitReason;
	if (!reason) {
		frappe.show_alert({ message: __("Please select why remote resolution failed."), indicator: "red" });
		return;
	}

	const visitDate = document.getElementById("tech-f-visitdate")?.value;
	if (!visitDate) {
		frappe.show_alert({ message: __("Please select a visit date."), indicator: "red" });
		return;
	}

	if (!selectedTechVisitType) {
		frappe.show_alert({ message: __("Please select a visit type."), indicator: "red" });
		return;
	}

	if (!selectedTechVisitStatus) {
		frappe.show_alert({ message: __("Please select a visit status."), indicator: "red" });
		return;
	}

	if (!selectedTechVisitPriority) {
		frappe.show_alert({ message: __("Please select a visit priority."), indicator: "red" });
		return;
	}

	if (!selectedTechVisitSlot) {
		frappe.show_alert({ message: __("Please select a time slot."), indicator: "red" });
		return;
	}

	if (!selectedTechVisitEstDuration) {
		frappe.show_alert({ message: __("Please select an estimated duration."), indicator: "red" });
		return;
	}

	const techObj = loadedTechnicians.find(u => (u[1] || u[0]) === selectedTechVisitTechnician);
	const assigned_tech_id = techObj ? techObj[0] : selectedTechVisitTechnician;
	if (!assigned_tech_id) {
		frappe.show_alert({ message: __("Please select an assigned technician."), indicator: "red" });
		return;
	}

	const contact_id = selectedTechVisitContact ? selectedTechVisitContact.contact_id : null;
	if (!contact_id) {
		frappe.show_alert({ message: __("Please select a customer contact."), indicator: "red" });
		return;
	}

	if (!selectedTechVisitLocation) {
		frappe.show_alert({ message: __("Please select a location."), indicator: "red" });
		return;
	}

	const dateVal = document.getElementById("tech-f-visitdate")?.value || "";
	let formattedDate = "";
	if (dateVal) {
		try {
			const dt = new Date(dateVal);
			formattedDate = dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
		} catch (err) {
			formattedDate = dateVal;
		}
	}

	const addressObj = customerAddressesList.find(addr => addr.name === selectedTechVisitLocation);
	let loc = "";
	if (addressObj) {
		const parts = [];
		if (addressObj.address_title) parts.push(addressObj.address_title);
		if (addressObj.address_line1) parts.push(addressObj.address_line1);
		if (addressObj.address_line2) parts.push(addressObj.address_line2);

		let cityStatePin = "";
		if (addressObj.city) cityStatePin += addressObj.city;
		if (addressObj.state) {
			if (cityStatePin) cityStatePin += ", ";
			cityStatePin += addressObj.state;
		}
		if (addressObj.pincode) {
			if (cityStatePin) cityStatePin += " - ";
			cityStatePin += addressObj.pincode;
		}
		if (cityStatePin) parts.push(cityStatePin);

		loc = parts.join(", ");
	} else {
		loc = selectedTechVisitLocation || "";
	}

	const docData = {
		issue: issueName,
		status: selectedTechVisitStatus || "Scheduled",
		visit_type: selectedTechVisitType,
		visit_date: visitDate,
		visit_priority: selectedTechVisitPriority,
		time_slot: selectedTechVisitSlot,
		estimated_duration: selectedTechVisitEstDuration,
		assigned_technician: assigned_tech_id,
		customer_contact: contact_id,
		location: selectedTechVisitLocation,
		on_site_contact: document.getElementById("tech-f-onsite-contact")?.value?.trim() || "",
		why_remote_failed: reason,
		diagnostic_findings: document.getElementById("tech-f-findings")?.value?.trim() || "",
		availability_notes: document.getElementById("tech-f-avail-notes")?.value?.trim() || ""
	};

	frappe.call({
		method: "renewal_module.custom_module.page.ticket_list.ticket_list.create_technician_visit",
		args: {
			doc_data: docData,
			name: currentTechVisitName || undefined
		},
		freeze: true,
		freeze_message: __("Scheduling technician visit..."),
		callback: function (r) {
			if (r.message) {
				const docname = r.message;

				window.closeScheduleTechnicianVisitModal();

				const activeIssue = selectedTicketId || document.getElementById("d-id")?.textContent?.trim();
				if (activeIssue && activeIssue !== "-") {
					loadTicketDetail(activeIssue);
				}

				frappe.show_alert({
					message: currentTechVisitName
						? __("Technician visit {0} successfully updated.", [docname])
						: __("Technician visit {0} successfully scheduled.", [docname]),
					indicator: "green"
				});
			}
		}
	});
});

// Success screen buttons
$(document).off("click", "#btn-tech-suc-close").on("click", "#btn-tech-suc-close", (e) => {
	e.preventDefault();
	window.closeScheduleTechnicianVisitModal();
	const activeIssue = document.getElementById("d-id")?.textContent?.trim();
	if (activeIssue && activeIssue !== "-") {
		loadTicketDetail(activeIssue);
	}
});


