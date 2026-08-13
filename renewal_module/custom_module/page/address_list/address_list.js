frappe.pages['address-list'].on_page_load = function (wrapper) {
	new addresslistpage(wrapper);
};

frappe.pages['address-list'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "address-list");
	ensureaddresslistAssets();
	bindaddresslistModalCloseHandlers();

	const ensureSupportLayoutLoaded = (cb) => {
		if (typeof loadSupportLayout === "function") return cb();
		frappe.require(["/assets/renewal_module/js/issue_themes/support_layout2.js"], () => {
			setTimeout(cb, 10);
		});
		frappe.require(["/assets/renewal_module/css/issue_themes/support_theme2.css"]);
	};

	ensureSupportLayoutLoaded(() => {
		loadSupportLayout(pageWrapper, () => {
			if (!frappe.address_list_page || frappe.address_list_page.wrapper !== pageWrapper) {
				frappe.address_list_page = new addresslistpage(pageWrapper);
			}
			frappe.address_list_page.render();
		});
	});
};

function ensureaddresslistAssets() {
	if (!document.querySelector('link[data-address-list-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
		link.setAttribute("data-address-list-fonts", "1");
		document.head.appendChild(link);
	}

	if (!document.querySelector('link[data-address-list-tabler-icons="1"]')) {
		const tabler = document.createElement("link");
		tabler.rel = "stylesheet";
		tabler.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css";
		tabler.setAttribute("data-address-list-tabler-icons", "1");
		document.head.appendChild(tabler);
	}
}

let addresslistModalCloseHandlersBound = false;

function bindaddresslistModalCloseHandlers() {
	if (addresslistModalCloseHandlersBound) return;
	addresslistModalCloseHandlersBound = true;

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
		.off("click.addresslistModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']")
		.on("click.addresslistModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']", function (e) {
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

class addresslistpage {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: "",
			single_column: true,
		});
		this.addresses = [];
		this.selectedAddress = null;
		this.currentFilter = "All";
		this.searchQuery = "";
		this.pageLength = 20;
		this.currentStart = 0;
		this.totalCount = 0;
		this.saved_filters = [];
		this._skip_route_open = false;
		this.user_permissions = { create: true, write: true, delete: true };
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) {
				setTimeout(waitForContent, 50);
				return;
			}
			$content.empty().append(frappe.render_template("address_list", {}));
			this.$content = $content;
			this.setActiveSidebar();
			this.bindEvents();
			this.loadTaxCategories();
			this.applyRoleBasedPermissions();
			this.applyUrlFilters();
			this.loadAddresses(false);
		};
		waitForContent();
	}

	updateUrlWithFilters(filters) {
		try {
			const newUrl = new URL(window.location.href);
			if (this.currentFilter && this.currentFilter !== "All") {
				newUrl.searchParams.set("filter_type", this.currentFilter);
			} else {
				newUrl.searchParams.delete("filter_type");
			}

			if (this.searchQuery) {
				newUrl.searchParams.set("search_txt", this.searchQuery);
			} else {
				newUrl.searchParams.delete("search_txt");
			}

			if (filters && filters.length) {
				const realFilters = this.normalizeFiltersFromFilterGroup(filters);
				const encoded = encodeURIComponent(JSON.stringify(realFilters));
				newUrl.searchParams.set("filters", encoded);
			} else {
				newUrl.searchParams.delete("filters");
			}

			window.history.replaceState({}, "", newUrl.toString());
			try {
				localStorage.setItem("address_list_last_filters", newUrl.search);
			} catch (e) {}
		} catch (err) {
			console.error("Failed to update URL:", err);
		}
	}

	applyUrlFilters() {
		if (!window.location.search) {
			const savedQs = localStorage.getItem("address_list_last_filters") || "";
			if (savedQs) {
				window.history.replaceState({}, "", window.location.pathname + savedQs);
			}
		}

		const params = new URLSearchParams(window.location.search);
		const filterType = params.get("filter_type") || "All";
		const searchTxt = params.get("search_txt") || "";
		const filtersEncoded = params.get("filters") || "";

		this.currentFilter = filterType;
		$("#adr-filter-chips .adr-chip").removeClass("active");
		$(`#adr-filter-chips .adr-chip[data-filter="${filterType}"]`).addClass("active");
		if (!$("#adr-filter-chips .adr-chip.active").length) {
			$('#adr-filter-chips .adr-chip[data-filter="All"]').addClass("active");
		}

		this.searchQuery = searchTxt;
		$("#adr-search-input").val(searchTxt);

		let restored = [];
		if (filtersEncoded) {
			try {
				const decoded = decodeURIComponent(filtersEncoded);
				const parsed = JSON.parse(decoded);
				restored = this.normalizeFiltersFromFilterGroup(parsed);
			} catch (e) {
				console.error("Failed to parse URL filters:", e);
			}
		}
		this.saved_filters = restored;
		this.updateFilterButtonCount(restored.length);
	}

	normalizeFiltersFromFilterGroup(rawFilters) {
		return (rawFilters || []).map(f => {
			if (Array.isArray(f)) {
				const normalized = [...f];
				if (normalized[2] === "Equals") normalized[2] = "=";
				else if (normalized[2] === "Not Equals") normalized[2] = "!=";
				else if (normalized[2] === "Not Equal") normalized[2] = "!=";
				else if (normalized[2] === "Like") normalized[2] = "like";
				else if (normalized[2] === "Not Like") normalized[2] = "not like";
				else if (normalized[2] === "In") normalized[2] = "in";
				else if (normalized[2] === "Not In") normalized[2] = "not in";
				else if (normalized[2] === "Is") normalized[2] = "is";

				let op = normalized[2] || "=";
				if (op.toLowerCase() === "between") {
					normalized[2] = "Between";
				} else if (op.toLowerCase() === "timespan") {
					normalized[2] = "Timespan";
				} else {
					normalized[2] = op.toLowerCase();
				}
				return normalized;
			}
			return f;
		});
	}

	updateFilterButtonCount(count) {
		const $btn = $("#adr-btn-filter-toggle");
		$btn.find(".adr-filter-count").remove();
		if (count > 0) {
			$btn.append(`<span class="adr-filter-count">${count}</span>`);
		}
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

	bindEvents() {
		const self = this;

		// Filter chips
		$("#adr-filter-chips").on("click", ".adr-chip", function () {
			$("#adr-filter-chips .adr-chip").removeClass("active");
			$(this).addClass("active");
			self.currentFilter = $(this).attr("data-filter") || "All";
			self.currentStart = 0;
			self.updateUrlWithFilters(self.saved_filters);
			self.loadAddresses(false);
		});

		// Search input
		let searchTimer = null;
		$("#adr-search-input").on("input", function () {
			clearTimeout(searchTimer);
			searchTimer = setTimeout(() => {
				self.searchQuery = ($(this).val() || "").trim();
				self.currentStart = 0;
				self.updateUrlWithFilters(self.saved_filters);
				self.loadAddresses(false);
			}, 300);
		});

		// Page length selector
		$("#adr-page-length-select").on("change", function () {
			self.pageLength = parseInt($(this).val() || "20", 10);
			self.currentStart = 0;
			self.loadAddresses(false);
		});

		// Load More button
		$("#adr-btn-load-more").on("click", function () {
			self.currentStart += self.pageLength;
			self.loadAddresses(true);
		});

		// Tabs switching
		$(".adr-tabs").on("click", ".adr-tab", function () {
			const tabName = $(this).attr("data-tab");
			$(".adr-tab").removeClass("active");
			$(".adr-panel").removeClass("active");
			$(this).addClass("active");
			$(`#panel-${tabName}`).addClass("active");
		});

		// Drawer triggers
		$("#adr-btn-new-address").on("click", () => {
			if (self.user_permissions && !self.user_permissions.create) {
				frappe.show_alert({ message: "You do not have permission to create Address records", indicator: "red" });
				return;
			}
			self._skip_route_open = false;
			self.openDrawer(null);
		});
		$("#adr-btn-edit-address").on("click", () => {
			if (!self.selectedAddress) {
				frappe.show_alert({ message: "Please select an address first", indicator: "warning" });
				return;
			}
			if (self.selectedAddress.can_write === false || (self.user_permissions && !self.user_permissions.write)) {
				frappe.show_alert({ message: "You do not have permission to edit this Address", indicator: "red" });
				return;
			}
			self.toggleInlineEditMode();
		});

		self.bindInlineEditHandlers();

		$("#adr-btn-delete-address").on("click", () => {
			if (!self.selectedAddress) {
				frappe.show_alert({ message: "Please select an address first", indicator: "warning" });
				return;
			}
			if (self.selectedAddress.can_delete === false || (self.user_permissions && !self.user_permissions.delete)) {
				frappe.show_alert({ message: "You do not have permission to delete this Address", indicator: "red" });
				return;
			}
			self.deleteAddress(self.selectedAddress.name);
		});

		// Drawer close
		$("#adr-drawer-close, #adr-btn-drawer-cancel").on("click", () => self.closeDrawer());

		// Drawer switches toggle
		$(".adr-switch").on("click", function () {
			$(this).toggleClass("on");
		});

		// Add link row
		$("#adr-btn-add-link").on("click", () => self.addLinkRow());

		// Remove link row
		$("#adr-link-rows").on("click", ".adr-remove", function () {
			$(this).closest(".adr-link-repeat").remove();
		});

		// Wizard Back & Next buttons
		$("#adr-btn-wiz-back").on("click", (e) => {
			e.preventDefault();
			self.setWizStep(self.wizStep - 1);
		});

		$("#adr-btn-wiz-next").on("click", (e) => {
			e.preventDefault();
			self.setWizStep(self.wizStep + 1);
		});

		// Wizard Step Indicator clicks
		$(".adr-wiz-step-item").on("click", function () {
			const targetStep = parseInt($(this).attr("data-step") || "1", 10);
			self.setWizStep(targetStep);
		});

		// Drawer save button
		$("#adr-btn-drawer-save").on("click", (e) => {
			e.preventDefault();
			self.saveDrawerAddress();
		});

		// ── Advanced Filter Popover (Custom Floating Card) ───────────────────
		let adr_filter_group = null;
		let lastDownInsideAdrPopover = false;

		function isDatepickerNode(node) {
			if (!node) return false;
			const selector = '.flatpickr-calendar, .ui-datepicker, .datepicker, .bootstrap-datetimepicker-widget, .pika-single, .daterangepicker, .datepickers-container, .datepicker--cell, .datepicker--nav, .datepicker--nav-title, .datepicker--nav-action, .datepicker--buttons, .datepicker--button';
			return !!(node.closest && node.closest(selector));
		}

		function isInsideAdrPopoverOrDatepicker(ev) {
			if (!ev) return false;
			const target = ev.target;
			if (target && target.closest) {
				if (target.closest('#adr-filter-popover-card, #adr-btn-filter-toggle, #adr-btn-filter-clear')) return true;
				if (isDatepickerNode(target)) return true;
			}
			const path = (ev.composedPath && ev.composedPath()) || (ev.originalEvent && ev.originalEvent.composedPath && ev.originalEvent.composedPath());
			if (path && Array.isArray(path)) {
				const matches = path.some(n => {
					if (!n || !n.classList) return false;
					if (n.id === 'adr-filter-popover-card' || n.id === 'adr-btn-filter-toggle' || n.id === 'adr-btn-filter-clear') return true;
					return [
						'adr-filter-popover-card',
						'flatpickr-calendar',
						'ui-datepicker',
						'datepicker',
						'bootstrap-datetimepicker-widget',
						'pika-single',
						'daterangepicker',
						'datepickers-container',
						'datepicker--cell',
						'datepicker--nav',
						'datepicker--nav-title',
						'datepicker--nav-action',
						'datepicker--buttons',
						'datepicker--button'
					].some(cls => n.classList.contains(cls));
				});
				if (matches) return true;
			}
			return false;
		}

		function onAdrMouseDownCapture(ev) {
			if (isInsideAdrPopoverOrDatepicker(ev)) {
				lastDownInsideAdrPopover = true;
			}
		}

		function adrCloseFilterPopover() {
			$('#adr-filter-popover-card').hide();
			$('#adr-btn-filter-toggle').removeClass('active');
			$(document).off('click.adrFilterPopoverOutside');
			document.removeEventListener('mousedown', onAdrMouseDownCapture, true);
			document.removeEventListener('pointerdown', onAdrMouseDownCapture, true);
			lastDownInsideAdrPopover = false;
		}

		// Clear Filter Button (top bar X button)
		$('#adr-btn-filter-clear, .filter-x-button').off('click.adrFilterClear').on('click.adrFilterClear', function (e) {
			e.preventDefault();
			e.stopPropagation();

			if (adr_filter_group) {
				try { adr_filter_group.clear_filters(); } catch (err) {}
			}
			self.saved_filters = [];
			self.currentFilter = "All";
			self.searchQuery = "";
			$("#adr-search-input").val("");
			$("#adr-filter-chips .adr-chip").removeClass("active");
			$('#adr-filter-chips .adr-chip[data-filter="All"]').addClass("active");
			self.currentStart = 0;
			self.updateFilterButtonCount(0);
			self.updateUrlWithFilters([]);
			localStorage.removeItem("address_list_last_filters");
			self.loadAddresses(false);
			adrCloseFilterPopover();
		});

		$('#adr-btn-filter-toggle').off('click.adrFilterToggle').on('click.adrFilterToggle', async function (e) {
			e.preventDefault();
			e.stopPropagation();

			const $btn = $(this);
			let $popover = $('#adr-filter-popover-card');

			if ($popover.is(':visible')) {
				adrCloseFilterPopover();
				return;
			}

			if (!$popover.length) {
				$popover = $('<div id="adr-filter-popover-card" class="adr-filter-popover-card"></div>').appendTo('body');
			}

			// Position card dynamically below the Filter button
			const btnOffset = $btn.offset();
			const btnWidth = $btn.outerWidth();
			const btnHeight = $btn.outerHeight();
			const popoverWidth = 480;

			let leftPos = btnOffset.left + btnWidth - popoverWidth;
			if (leftPos < 10) leftPos = 10;

			$popover.css({
				top: (btnOffset.top + btnHeight + 8) + 'px',
				left: leftPos + 'px'
			});

			$popover.empty();
			$btn.addClass('active');

			await frappe.model.with_doctype('Address');

			const $filterArea = $('<div class="adr-filter-area"></div>').appendTo($popover);

			adr_filter_group = new frappe.ui.FilterGroup({
				parent: $filterArea,
				doctype: 'Address',
				on_change: function () {
					let rawFilters = adr_filter_group.get_filters();
					self.saved_filters = self.normalizeFiltersFromFilterGroup(rawFilters);
					self.currentStart = 0;
					self.loadAddresses(false);
					self.updateFilterButtonCount(self.saved_filters.length);
					self.updateUrlWithFilters(self.saved_filters);
				}
			});
			adr_filter_group.update_filter_button = function () {};

			// Restore existing filters or add a blank filter row
			if (self.saved_filters && self.saved_filters.length) {
				adr_filter_group.add_filters(self.saved_filters);
			} else {
				adr_filter_group.add_filter('Address', 'name', '=', '', false);
			}

			const footer = $(`
				<div class="adr-filter-action-buttons">
					<button class="btn btn-xs text-muted adr-add-filter-btn">+ Add a Filter</button>
					<div style="display:flex;gap:8px;">
						<button class="btn btn-secondary btn-xs adr-clear-filters-btn">Clear</button>
						<button class="btn btn-primary btn-xs adr-apply-filters-btn">Apply</button>
					</div>
				</div>
			`);
			$popover.find(".filter-action-buttons").remove();
			$popover.append(footer);

			footer.find('.adr-add-filter-btn').off('click').on('click', () => {
				adr_filter_group.add_filter('Address', 'name', '=', '', false);
			});

			footer.find('.adr-clear-filters-btn').off('click').on('click', () => {
				if (adr_filter_group) adr_filter_group.clear_filters();
				self.saved_filters = [];
				self.currentFilter = "All";
				self.searchQuery = "";
				$("#adr-search-input").val("");
				$("#adr-filter-chips .adr-chip").removeClass("active");
				$('#adr-filter-chips .adr-chip[data-filter="All"]').addClass("active");
				self.currentStart = 0;
				self.loadAddresses(false);
				self.updateFilterButtonCount(0);
				self.updateUrlWithFilters([]);
				localStorage.removeItem("address_list_last_filters");
				adrCloseFilterPopover();
			});

			footer.find('.adr-apply-filters-btn').off('click').on('click', () => {
				if (adr_filter_group) {
					let rawFilters = adr_filter_group.get_filters();
					self.saved_filters = self.normalizeFiltersFromFilterGroup(rawFilters);
					self.currentStart = 0;
					self.loadAddresses(false);
					self.updateFilterButtonCount(self.saved_filters.length);
					self.updateUrlWithFilters(self.saved_filters);
				}
				adrCloseFilterPopover();
			});

			// Register capture-phase listeners to detect mousedown on datepicker/popover before DOM elements are detached
			document.addEventListener('mousedown', onAdrMouseDownCapture, true);
			document.addEventListener('pointerdown', onAdrMouseDownCapture, true);

			$popover.show();

			// Handle click-outside safely
			setTimeout(() => {
				$(document).off('click.adrFilterPopoverOutside').on('click.adrFilterPopoverOutside', function (ev) {
					if (lastDownInsideAdrPopover || isInsideAdrPopoverOrDatepicker(ev)) {
						lastDownInsideAdrPopover = false;
						return;
					}
					adrCloseFilterPopover();
				});
			}, 0);
		}); // end $filterBtn click handler
	} // end bindEvents

	loadAddresses(append = false, autoSelectName = null) {
		const self = this;
		if (!append) {
			self.currentStart = 0;
			$("#adr-groups").html(`
				<div class="adr-empty" style="padding: 30px 0;">
					<i class="ti ti-loader spin" style="font-size:24px"></i>
					<p>Loading addresses...</p>
				</div>
			`);
		} else {
			$("#adr-btn-load-more").html('<i class="ti ti-loader spin"></i> Loading...');
		}

		frappe.call({
			method: "renewal_module.custom_module.page.address_list.address_list.get_address_list",
			args: {
				search_txt: self.searchQuery || "",
				filter_type: self.currentFilter || "All",
				start: self.currentStart,
				page_length: self.pageLength,
				filters: JSON.stringify(self.saved_filters || [])
			},
			callback: function (r) {
				$("#adr-btn-load-more").html('<i class="ti ti-chevron-down"></i>Load More');

				if (!r.message) return;
				if (r.message.user_permissions) {
					self.user_permissions = r.message.user_permissions;
					self.updatePermissionUI();
				}
				const resData = (r.message && r.message.addresses) ? r.message.addresses : (Array.isArray(r.message) ? r.message : []);
				self.totalCount = (r.message && r.message.total_count !== undefined) ? r.message.total_count : resData.length;

				if (append) {
					self.addresses = self.addresses.concat(resData);
				} else {
					self.addresses = resData;
				}

				self.renderRail();
				self.updatePaginationUI();

				if (self.addresses.length > 0) {
					if (!self.selectedAddress || !append) {
						let toSelect = self.addresses[0];
						if (autoSelectName) {
							const found = self.addresses.find(a => a.name === autoSelectName);
							if (found) toSelect = found;
						}
						self.selectAddress(toSelect.name);
					}
				} else {
					self.renderEmptyDetail();
				}

				if (!autoSelectName && !self._skip_route_open) {
					self.checkRouteOptions();
				}
			}
		});
	}

	checkRouteOptions() {
		const self = this;
		if (self._skip_route_open) return;
		const route = frappe.get_route();
		const opts = frappe.route_options || {};

		if (opts.new || (route && route[1] === "new")) {
			if (self.user_permissions && !self.user_permissions.create) {
				frappe.show_alert({ message: "You do not have permission to create Address records", indicator: "red" });
				frappe.route_options = null;
				return;
			}
			frappe.route_options = null;
			const initialCustomer = opts.customer || opts.link_name || "";
			const initialTitle = opts.address_title || "";
			self.openDrawer(null);
			if (initialTitle) $("#adr-form-title").val(initialTitle);
			if (initialCustomer) {
				$("#adr-link-rows").empty();
				self.addLinkRow(opts.link_doctype || "Customer", initialCustomer);
			}
		} else if (route && route[1] === "edit" && route[2]) {
			const addressName = route[2];
			self.selectAddress(addressName);
			setTimeout(() => {
				if (!self._skip_route_open && self.selectedAddress && $("#adr-list-view").is(":visible")) {
					if (self.selectedAddress.can_write === false || (self.user_permissions && !self.user_permissions.write)) {
						frappe.show_alert({ message: "You do not have permission to edit this Address", indicator: "red" });
						return;
					}
					self.openDrawer(self.selectedAddress);
				}
			}, 300);
		} else if (opts.name || opts.address_name) {
			const nameToSelect = opts.name || opts.address_name;
			frappe.route_options = null;
			self.selectAddress(nameToSelect);
		}
	}

	updatePaginationUI() {
		const loadedCount = this.addresses.length;
		const total = this.totalCount || loadedCount;
		$("#adr-count-info").text(`Showing ${loadedCount} of ${total} records`);

		if (loadedCount < total) {
			$("#adr-btn-load-more").show();
		} else {
			$("#adr-btn-load-more").hide();
		}
	}

	renderRail() {
		const self = this;
		const $container = $("#adr-groups");
		$container.empty();

		let filtered = self.addresses;

		if (filtered.length === 0) {
			$container.html(`
				<div class="adr-empty">
					<i class="ti ti-map-pin-off"></i>
					<p>No matching addresses found</p>
				</div>
			`);
			return;
		}

		// Group by group_label
		const groups = {};
		filtered.forEach(item => {
			const grp = item.group_label || "Other";
			if (!groups[grp]) groups[grp] = [];
			groups[grp].push(item);
		});

		Object.keys(groups).forEach(grpLabel => {
			const $grpHeader = $("<div>").addClass("adr-group-label").text(grpLabel);
			$container.append($grpHeader);

			groups[grpLabel].forEach(item => {
				const initials = self.getInitials(item.group_label || item.address_title || "AD");
				const subText = [item.address_line2 || item.address_line1, item.city, item.state]
					.filter(Boolean)
					.join(", ");

				const isSelected = self.selectedAddress && self.selectedAddress.name === item.name;

				const $row = $("<div>")
					.addClass("adr-row" + (isSelected ? " active" : ""))
					.attr("data-name", item.name)
					.on("click", () => self.selectAddress(item.name));

				let badgeHtml = "";
				if (item.is_primary_address) {
					badgeHtml += `<span class="adr-badge primary">Primary</span>`;
				}
				if (item.disabled) {
					badgeHtml += `<span class="adr-badge disabled">Disabled</span>`;
				}

				$row.html(`
					<div class="adr-avatar">${frappe.utils.escape_html(initials)}</div>
					<div class="adr-row-main">
						<div class="adr-row-title">
							${frappe.utils.escape_html(item.address_title || item.name)}
							${badgeHtml}
						</div>
						<div class="adr-row-sub">${frappe.utils.escape_html(subText || item.country || "Address")}</div>
					</div>
				`);

				$container.append($row);
			});
		});
	}

	selectAddress(addressName) {
		const self = this;
		$(".adr-row").removeClass("active");
		$(`.adr-row[data-name="${addressName}"]`).addClass("active");

		if (window.history && window.history.pushState) {
			window.history.pushState(null, "", `/app/address-list/${addressName}`);
		}

		frappe.call({
			method: "renewal_module.custom_module.page.address_list.address_list.get_address_detail",
			args: { address_name: addressName },
			callback: function (r) {
				if (!r.message) return;
				const data = r.message;
				self.selectedAddress = data;

				// Permission-based action visibility
				const canWrite = (data.can_write !== undefined) ? data.can_write : (self.user_permissions && self.user_permissions.write);
				const canDelete = (data.can_delete !== undefined) ? data.can_delete : (self.user_permissions && self.user_permissions.delete);

				if (!canWrite) {
					$("#adr-btn-edit-address").hide();
				} else {
					$("#adr-btn-edit-address").show();
				}

				if (!canDelete) {
					$("#adr-btn-delete-address").hide();
				} else {
					$("#adr-btn-delete-address").show();
				}

				// Reset inline edit mode on record switch
				self.cancelAllInlineFields();

				// Header & Identity
				const initials = self.getInitials(data.address_title || data.name);
				$("#adr-detail-avatar").text(initials);
				$("#adr-detail-title").html(`
					${frappe.utils.escape_html(data.address_title || data.name)}
					${data.is_primary_address ? '<span class="adr-badge primary">Primary</span>' : ''}
					${data.disabled ? '<span class="adr-badge disabled">Disabled</span>' : ''}
				`);

				let subInfo = data.address_type || "Address";
				if (data.links && data.links.length > 0) {
					const l = data.links[0];
					subInfo = `${frappe.utils.escape_html(l.link_title || l.link_name)} &nbsp;·&nbsp; ${frappe.utils.escape_html(data.address_type || 'Address')}`;
				}
				$("#adr-detail-link-sub").html(subInfo);

				// Quick Tiles
				$("#adr-qtile-city").text(data.city || "--");
				$("#adr-qtile-state").text(data.state || "--");
				
				if (data.phone && data.phone.trim()) {
					$("#adr-qtile-phone-wrap").show();
					$("#adr-qtile-phone").text(data.phone.trim());
				} else {
					$("#adr-qtile-phone-wrap").hide();
				}

				const linkCount = (data.links || []).length;
				$("#adr-qtile-linked").text(`${linkCount} record${linkCount === 1 ? '' : 's'}`);

				// Overview Fields
				$("#adr-val-line1").text(data.address_line1 || "--");

				if (data.address_line2 && data.address_line2.trim()) {
					$("#adr-field-line2").show();
					$("#adr-val-line2").text(data.address_line2.trim());
				} else {
					$("#adr-field-line2").hide();
				}

				$("#adr-val-city").text(data.city || "--");
				$("#adr-val-state").text(data.state || "--");
				$("#adr-val-country").text(data.country || "--");
				$("#adr-val-pincode").text(data.pincode || "--");

				if (data.phone && data.phone.trim()) {
					$("#adr-field-phone").show();
					$("#adr-val-phone").text(data.phone.trim());
				} else {
					$("#adr-field-phone").hide();
				}

				if (data.email_id && data.email_id.trim()) {
					$("#adr-field-email").show();
					$("#adr-val-email").text(data.email_id.trim());
				} else {
					$("#adr-field-email").hide();
				}

				// Tax & GST Details
				const gstinVal = (data.gstin || "").trim();
				const gstCatVal = (data.gst_category || "").trim();
				const taxCatVal = (data.tax_category || "").trim();

				$("#adr-val-gstin").text(gstinVal || "Not Provided");
				$("#adr-val-gst-category").text(gstCatVal || "Not Provided");
				$("#adr-val-tax-category").text(taxCatVal || "Not Provided");

				$("#adr-val-gstin").toggleClass("text-muted-faint", !gstinVal);
				$("#adr-val-gst-category").toggleClass("text-muted-faint", !gstCatVal);
				$("#adr-val-tax-category").toggleClass("text-muted-faint", !taxCatVal);

				// Flags
				$("#adr-flag-primary").toggleClass("on", Boolean(data.is_primary_address));
				$("#adr-flag-shipping").toggleClass("on", Boolean(data.is_shipping_address));
				$("#adr-flag-disabled").toggleClass("on", Boolean(data.disabled));

				// Linked Documents
				self.renderDetailLinks(data);

				// Activity
				const $actContainer = $("#adr-activity-container");
				$actContainer.empty();
				if (data.activity && data.activity.length > 0) {
					data.activity.forEach(act => {
						const $item = $("<div>").css({ padding: "10px 0", borderBottom: "1px solid var(--line2)" }).html(`
							<div style="font-weight:600; font-size:12.5px;">${frappe.utils.escape_html(act.by_name || act.owner)} <span style="font-weight:400; color:var(--mut);">${frappe.datetime.comment_when(act.creation)}</span></div>
							<div style="font-size:13px; margin-top:4px;">${act.content}</div>
						`);
						$actContainer.append($item);
					});
				} else {
					$actContainer.html(`
						<div class="adr-empty">
							<i class="ti ti-history"></i>
							<p>No activity recorded yet</p>
						</div>
					`);
				}
			}
		});
	}

	renderEmptyDetail() {
		this.selectedAddress = null;
		$("#adr-detail-avatar").text("--");
		$("#adr-detail-title").text("No Address Selected");
		$("#adr-detail-link-sub").text("");
		$("#adr-qtile-city, #adr-qtile-state, #adr-qtile-phone").text("--");
		$("#adr-qtile-linked").text("0 records");
		$("#adr-val-line1, #adr-val-line2, #adr-val-city, #adr-val-state, #adr-val-country, #adr-val-pincode, #adr-val-phone, #adr-val-email").text("--");
		$("#adr-val-gstin, #adr-val-gst-category, #adr-val-tax-category").text("--").removeClass("text-muted-faint");
		$("#adr-field-phone, #adr-field-email, #adr-field-line2, #adr-qtile-phone-wrap").hide();
		$(".adr-flag").removeClass("on");
		$("#adr-linked-items-container").html(`
			<div class="adr-empty"><i class="ti ti-link-off"></i><p>No linked documents found</p></div>
		`);
	}

	loadTaxCategories() {
		frappe.call({
			method: "frappe.client.get_list",
			args: {
				doctype: "Tax Category",
				fields: ["name"],
				limit: 100
			},
			callback: (r) => {
				this.taxCategories = (r.message || []).map(tc => tc.name);
				const select = document.getElementById("adr-form-tax-category");
				if (select) {
					select.innerHTML = '<option value="">-- Select Tax Category --</option>' +
						(r.message || []).map(tc => `<option value="${frappe.utils.escape_html(tc.name)}">${frappe.utils.escape_html(tc.name)}</option>`).join("");
				}
			}
		});
	}

	setWizStep(step) {
		const targetStep = Math.max(1, Math.min(5, step));

		// Validate forward transitions
		if (targetStep > this.wizStep) {
			if (this.wizStep === 1) {
				const title = ($("#adr-form-title").val() || "").trim();
				if (!title) {
					frappe.show_alert({ message: "Address Title is required", indicator: "red" });
					$("#adr-form-title").focus();
					return;
				}
			} else if (this.wizStep === 2) {
				const line1 = ($("#adr-form-line1").val() || "").trim();
				if (!line1) {
					frappe.show_alert({ message: "Address Line 1 is required", indicator: "red" });
					$("#adr-form-line1").focus();
					return;
				}
			}
		}

		this.wizStep = targetStep;

		// Update panels visibility
		$(".adr-wiz-panel").hide();
		$(`.adr-wiz-panel[data-panel="${targetStep}"]`).show();

		// Update steps indicator bar and connector lines
		$(".adr-wiz-step-item").each(function () {
			const itemStep = parseInt($(this).attr("data-step") || "1", 10);
			$(this).removeClass("active completed");
			if (itemStep === targetStep) {
				$(this).addClass("active");
			} else if (itemStep < targetStep) {
				$(this).addClass("completed");
			}
		});

		$(".step-line").each(function () {
			const lineNum = parseInt($(this).attr("data-line") || "1", 10);
			if (lineNum < targetStep) {
				$(this).addClass("completed");
			} else {
				$(this).removeClass("completed");
			}
		});

		// Update buttons visibility & step counter
		$("#adr-wiz-step-counter").text(`Step ${targetStep} of 5`);
		$("#adr-btn-wiz-back").toggle(targetStep > 1);
		$("#adr-btn-wiz-next").toggle(targetStep < 5);
		$("#adr-btn-drawer-save").toggle(targetStep === 5);

		if (targetStep === 5) {
			this.renderWizReviewSummary();
		}
	}

	renderWizReviewSummary() {
		const title = ($("#adr-form-title").val() || "").trim();
		const type = $("#adr-form-type").val();
		const country = $("#adr-form-country").val() || "India";
		const line1 = ($("#adr-form-line1").val() || "").trim();
		const line2 = ($("#adr-form-line2").val() || "").trim();
		const city = ($("#adr-form-city").val() || "").trim();
		const state = ($("#adr-form-state").val() || "").trim();
		const pincode = ($("#adr-form-pincode").val() || "").trim();
		const gstin = ($("#adr-form-gstin").val() || "").trim();
		const gstCategory = $("#adr-form-gst-category").val();
		const taxCategory = $("#adr-form-tax-category").val();
		const phone = ($("#adr-form-phone").val() || "").trim();
		const email = ($("#adr-form-email").val() || "").trim();
		const isPrimary = $("#adr-switch-primary").hasClass("on");
		const isShipping = $("#adr-switch-shipping").hasClass("on");
		const isDisabled = $("#adr-switch-disabled").hasClass("on");

		const postalText = [line1, line2, [city, state].filter(Boolean).join(", "), pincode ? `- ${pincode}` : "", country]
			.filter(Boolean)
			.join("<br/>");

		const linksCount = $("#adr-link-rows .adr-link-repeat").length;

		$("#adr-review-summary").html(`
			<div class="adr-review-grid">
				<div class="adr-review-card">
					<div class="adr-review-card-title"><i class="ti ti-map-pin"></i> Address & Location</div>
					<div class="adr-review-row"><label>Title:</label> <val>${frappe.utils.escape_html(title)}</val></div>
					<div class="adr-review-row"><label>Type:</label> <val>${frappe.utils.escape_html(type)}</val></div>
					<div style="margin-top:8px; padding:8px 10px; background:var(--line2); border-radius:6px; font-size:12px; line-height:1.4;">
						<strong>Formatted Postal Address:</strong><br/>
						${postalText}
					</div>
				</div>

				<div class="adr-review-card">
					<div class="adr-review-card-title"><i class="ti ti-receipt"></i> Tax Information</div>
					<div class="adr-review-row"><label>GSTIN:</label> <val>${frappe.utils.escape_html(gstin || "—")}</val></div>
					<div class="adr-review-row"><label>GST Category:</label> <val>${frappe.utils.escape_html(gstCategory || "—")}</val></div>
					<div class="adr-review-row"><label>Tax Category:</label> <val>${frappe.utils.escape_html(taxCategory || "—")}</val></div>
				</div>

				<div class="adr-review-card">
					<div class="adr-review-card-title"><i class="ti ti-adjustments"></i> Options & Dynamic Links</div>
					<div class="adr-review-row"><label>Primary Address:</label> <val>${isPrimary ? "Yes" : "No"}</val></div>
					<div class="adr-review-row"><label>Shipping Address:</label> <val>${isShipping ? "Yes" : "No"}</val></div>
					<div class="adr-review-row"><label>Disabled:</label> <val>${isDisabled ? "Yes" : "No"}</val></div>
					<div class="adr-review-row"><label>Linked Entities:</label> <val>${linksCount} record(s)</val></div>
				</div>
			</div>
		`);
	}

	applyRoleBasedPermissions() {
		const self = this;
		frappe.call({
			method: "renewal_module.custom_module.page.address_list.address_list.get_address_permissions",
			callback: function (r) {
				if (r && r.message) {
					self.user_permissions = r.message;
				}
				self.updatePermissionUI();
			}
		});
	}

	updatePermissionUI() {
		const canCreate = Boolean(this.user_permissions && this.user_permissions.create);
		const $newBtn = $("#adr-btn-new-address");
		if (!canCreate) {
			$newBtn.hide();
		} else {
			$newBtn.show();
		}
	}

	openDrawer(addressDoc = null) {
		const isEdit = Boolean(addressDoc);
		if (!isEdit && self.user_permissions && !self.user_permissions.create) {
			frappe.show_alert({ message: "You do not have permission to create Address records", indicator: "red" });
			return;
		}
		if (isEdit && addressDoc && (addressDoc.can_write === false || (self.user_permissions && !self.user_permissions.write))) {
			frappe.show_alert({ message: "You do not have permission to edit this Address", indicator: "red" });
			return;
		}
		$("#adr-drawer-title").text(isEdit ? "Edit Address" : "New Address");
		$("#adr-form-name").val(isEdit ? addressDoc.name : "");

		$("#adr-form-title").val(isEdit ? (addressDoc.address_title || "") : "");
		$("#adr-form-type").val(isEdit ? (addressDoc.address_type || "Billing") : "Billing");
		$("#adr-form-country").val(isEdit ? (addressDoc.country || "India") : "India");
		$("#adr-form-line1").val(isEdit ? (addressDoc.address_line1 || "") : "");
		$("#adr-form-line2").val(isEdit ? (addressDoc.address_line2 || "") : "");
		$("#adr-form-city").val(isEdit ? (addressDoc.city || "") : "");
		$("#adr-form-state").val(isEdit ? (addressDoc.state || "") : "");
		$("#adr-form-pincode").val(isEdit ? (addressDoc.pincode || "") : "");
		$("#adr-form-county").val(isEdit ? (addressDoc.county || "") : "");
		$("#adr-form-gstin").val(isEdit ? (addressDoc.gstin || "") : "");
		$("#adr-form-gst-category").val(isEdit ? (addressDoc.gst_category || "") : "");

		$("#adr-switch-primary").toggleClass("on", isEdit ? Boolean(addressDoc.is_primary_address) : false);
		$("#adr-switch-shipping").toggleClass("on", isEdit ? Boolean(addressDoc.is_shipping_address) : false);
		$("#adr-switch-disabled").toggleClass("on", isEdit ? Boolean(addressDoc.disabled) : false);

		this.loadTaxCategories();

		if (isEdit && addressDoc.tax_category) {
			setTimeout(() => {
				$("#adr-form-tax-category").val(addressDoc.tax_category);
			}, 200);
		}

		// Render link rows
		const $linkRows = $("#adr-link-rows");
		$linkRows.empty();

		if (isEdit && addressDoc.links && addressDoc.links.length > 0) {
			addressDoc.links.forEach(l => {
				this.addLinkRow(l.link_doctype, l.link_name);
			});
		} else {
			this.addLinkRow("Customer", "");
		}

		this.setWizStep(1);

		// Switch in-screen view: Hide List View Screen, Show Form View Screen
		$("#adr-list-view").hide();
		$("#adr-form-view").show();

		// Silently update browser URL without triggering Frappe page reload loop
		if (window.history && window.history.pushState) {
			const subPath = isEdit && addressDoc && addressDoc.name ? `edit/${addressDoc.name}` : "new";
			window.history.pushState(null, "", `/app/address-list/${subPath}`);
		}
	}

	closeDrawer() {
		this._skip_route_open = true;
		// Switch in-screen view: Hide Form View Screen, Show List View Screen
		$("#adr-form-view").hide();
		$("#adr-list-view").show();

		// Update route to list view without triggers
		if (window.history && window.history.pushState) {
			window.history.pushState(null, "", "/app/address-list");
		}
		if (frappe.get_route()[1]) {
			try {
				frappe.route_flags = frappe.route_flags || {};
				frappe.route_flags.replace_state = true;
				frappe.set_route("address-list");
			} catch (e) {}
		}
	}

	addLinkRow(defaultDoctype = "Customer", defaultName = "") {
		const $row = $("<div>").addClass("adr-link-repeat").html(`
			<div class="adr-remove"><i class="ti ti-x"></i></div>
			<div class="adr-form-row">
				<div class="adr-form-field">
					<label>Link Doctype</label>
					<select class="adr-link-doctype">
						<option value="Customer" ${defaultDoctype === "Customer" ? "selected" : ""}>Customer</option>
						<option value="Supplier" ${defaultDoctype === "Supplier" ? "selected" : ""}>Supplier</option>
						<option value="Contact" ${defaultDoctype === "Contact" ? "selected" : ""}>Contact</option>
						<option value="Lead" ${defaultDoctype === "Lead" ? "selected" : ""}>Lead</option>
					</select>
				</div>
				<div class="adr-form-field" style="position: relative;">
					<label>Link Name</label>
					<input type="text" class="adr-link-name" placeholder="Search name..." value="${frappe.utils.escape_html(defaultName)}" autocomplete="off" />
				</div>
			</div>
		`);
		$("#adr-link-rows").append($row);
		this.bindLinkNameAutocomplete($row);
	}

	bindLinkNameAutocomplete($row) {
		const $doctypeSelect = $row.find(".adr-link-doctype");
		const $nameInput = $row.find(".adr-link-name");
		const $fieldContainer = $nameInput.parent();

		let $dropdown = $("<div>").addClass("adr-autocomplete-dropdown").hide();
		$fieldContainer.append($dropdown);

		let fetchTimeout = null;

		function fetchAndShowResults(txt = "") {
			const doctype = $doctypeSelect.val();
			if (!doctype) return;

			frappe.call({
				method: "renewal_module.custom_module.page.address_list.address_list.search_link_names",
				args: { doctype: doctype, txt: txt },
				callback: function (r) {
					const items = r.message || [];
					$dropdown.empty();
					if (items.length === 0) {
						$dropdown.html('<div class="adr-ac-item empty">No records found</div>').show();
						return;
					}
					items.forEach(item => {
						const val = item.value || item.name || "";
						const label = item.label || val;
						if (!val) return;

						const $item = $("<div>").addClass("adr-ac-item").attr("data-val", val);
						const $titleEl = $("<div>").addClass("adr-ac-title").text(label);
						$item.append($titleEl);

						const descText = item.description || (item.account_manager ? `Account Manager: ${item.account_manager}` : "");
						if (descText) {
							const $descEl = $("<div>").addClass("adr-ac-desc").html(`<i class="ti ti-user-check" style="font-size:11px; margin-right:4px;"></i>${frappe.utils.escape_html(descText)}`);
							$item.append($descEl);
						}

						$item.on("mousedown touchstart", function (e) {
							e.preventDefault();
							e.stopPropagation();
							$nameInput.val(val);
							$dropdown.hide();
						});
						$dropdown.append($item);
					});
					$dropdown.show();
				}
			});
		}

		$nameInput.on("focus click", function () {
			fetchAndShowResults($(this).val().trim());
		});

		$nameInput.on("input", function () {
			const txt = $(this).val().trim();
			clearTimeout(fetchTimeout);
			fetchTimeout = setTimeout(() => {
				fetchAndShowResults(txt);
			}, 200);
		});

		$doctypeSelect.on("change", function () {
			$nameInput.val("");
			$dropdown.hide();
		});

		$nameInput.on("blur", function () {
			setTimeout(() => $dropdown.hide(), 200);
		});
	}

	saveDrawerAddress() {
		const self = this;
		const name = $("#adr-form-name").val();
		const isEdit = Boolean(name);

		if (!isEdit && self.user_permissions && !self.user_permissions.create) {
			frappe.show_alert({ message: "You do not have permission to create Address records", indicator: "red" });
			return;
		}
		if (isEdit && self.selectedAddress && (self.selectedAddress.can_write === false || (self.user_permissions && !self.user_permissions.write))) {
			frappe.show_alert({ message: "You do not have permission to edit this Address", indicator: "red" });
			return;
		}

		const title = ($("#adr-form-title").val() || "").trim();
		const line1 = ($("#adr-form-line1").val() || "").trim();

		if (!title) {
			frappe.show_alert({ message: "Address Title is required", indicator: "red" });
			self.setWizStep(1);
			$("#adr-form-title").focus();
			return;
		}
		if (!line1) {
			frappe.show_alert({ message: "Address Line 1 is required", indicator: "red" });
			self.setWizStep(2);
			$("#adr-form-line1").focus();
			return;
		}

		// Gather dynamic link rows
		const links = [];
		$("#adr-link-rows .adr-link-repeat").each(function () {
			const dt = $(this).find(".adr-link-doctype").val();
			const dn = ($(this).find(".adr-link-name").val() || "").trim();
			if (dt && dn) {
				links.push({
					link_doctype: dt,
					link_name: dn,
					link_title: dn
				});
			}
		});

		const docData = {
			address_title: title,
			address_type: $("#adr-form-type").val(),
			country: $("#adr-form-country").val(),
			address_line1: line1,
			address_line2: $("#adr-form-line2").val(),
			city: $("#adr-form-city").val(),
			state: $("#adr-form-state").val(),
			pincode: $("#adr-form-pincode").val(),
			county: $("#adr-form-county").val(),
			phone: "",
			fax: "",
			email_id: "",
			gstin: $("#adr-form-gstin").val(),
			gst_category: $("#adr-form-gst-category").val(),
			tax_category: $("#adr-form-tax-category").val(),
			is_primary_address: $("#adr-switch-primary").hasClass("on") ? 1 : 0,
			is_shipping_address: $("#adr-switch-shipping").hasClass("on") ? 1 : 0,
			disabled: $("#adr-switch-disabled").hasClass("on") ? 1 : 0,
			links: links
		};

		frappe.call({
			method: "renewal_module.custom_module.page.address_list.address_list.save_address",
			args: {
				address_name: name || null,
				doc_data: JSON.stringify(docData)
			},
			callback: function (r) {
				if (r.message) {
					frappe.show_alert({
						message: `Address ${name ? 'updated' : 'created'} successfully`,
						indicator: "green"
					});
					self._skip_route_open = true;
					self.closeDrawer();
					self.loadAddresses(false, r.message.name);
				}
			}
		});
	}

	deleteAddress(addressName) {
		const self = this;
		if (self.selectedAddress && (self.selectedAddress.can_delete === false || (self.user_permissions && !self.user_permissions.delete))) {
			frappe.show_alert({ message: "You do not have permission to delete this Address", indicator: "red" });
			return;
		}
		frappe.confirm(`Are you sure you want to delete Address <strong>${frappe.utils.escape_html(addressName)}</strong>?`, () => {
			frappe.call({
				method: "renewal_module.custom_module.page.address_list.address_list.delete_address",
				args: { address_name: addressName },
				callback: function (r) {
					if (r.message && r.message.status === "success") {
						frappe.show_alert({ message: "Address deleted successfully", indicator: "green" });
						self.loadAddresses();
					}
				}
			});
		});
	}

	getInitials(nameStr) {
		if (!nameStr) return "AD";
		const parts = nameStr.trim().split(/\s+/);
		if (parts.length >= 2) {
			return (parts[0][0] + parts[1][0]).toUpperCase();
		}
		return nameStr.substring(0, 2).toUpperCase();
	}

	/* ============================================================
	   INLINE FIELD EDITING SYSTEM
	   ============================================================ */
	bindInlineEditHandlers() {
		const self = this;

		// 1. Click on field value to edit (only when Edit mode is active)
		$(document).off("click.adrFieldValue", ".adr-field-val").on("click.adrFieldValue", ".adr-field-val", function (e) {
			if (!$("#panel-overview").hasClass("editing-mode")) return;
			if ($(this).find(".adr-inline-editor-wrap").length) return;
			const $field = $(this).closest(".adr-field");
			if ($field.length) {
				self.startInlineEditField($field);
			}
		});

		// 2. Flag clicks to toggle (only when Edit mode is active)
		$(document).off("click.adrFlagToggle", ".adr-flag[data-fieldname]").on("click.adrFlagToggle", ".adr-flag[data-fieldname]", function (e) {
			if (!self.selectedAddress) return;
			if (!$("#panel-overview").hasClass("editing-mode")) return;
			if (self.selectedAddress.can_write === false || (self.user_permissions && !self.user_permissions.write)) {
				frappe.show_alert({ message: "You do not have permission to edit this Address", indicator: "red" });
				return;
			}
			const fieldname = $(this).attr("data-fieldname");
			const currentVal = Boolean(self.selectedAddress[fieldname]);
			const newVal = currentVal ? 0 : 1;
			const $flagElem = $(this);

			self.saveSingleField(fieldname, newVal, null, function() {
				$flagElem.toggleClass("on", Boolean(newVal));
			});
		});

		// 3. Floating Action Bar Save & Cancel
		$("#adr-btn-inline-save").off("click.adrGlobalSave").on("click.adrGlobalSave", function () {
			self.saveAllInlineFields();
		});

		$("#adr-btn-inline-cancel").off("click.adrGlobalCancel").on("click.adrGlobalCancel", function () {
			self.cancelAllInlineFields();
		});

		// 4. Manage Links button click inside Linked Documents tab
		$(document).off("click.adrManageLinks", "#adr-btn-manage-links").on("click.adrManageLinks", "#adr-btn-manage-links", function (e) {
			e.preventDefault();
			self.openDetailLinkManager();
		});

		// 5. Add another link row inside detail link manager
		$(document).off("click.adrAddDetailLinkRow", "#adr-btn-add-detail-link-row").on("click.adrAddDetailLinkRow", "#adr-btn-add-detail-link-row", function (e) {
			e.preventDefault();
			self.addDetailLinkRow("Customer", "");
		});

		// 6. Save detail links
		$(document).off("click.adrSaveDetailLinks", "#adr-btn-save-detail-links").on("click.adrSaveDetailLinks", "#adr-btn-save-detail-links", function (e) {
			e.preventDefault();
			self.saveDetailLinks();
		});

		// 7. Cancel detail links
		$(document).off("click.adrCancelDetailLinks", "#adr-btn-cancel-detail-links").on("click.adrCancelDetailLinks", "#adr-btn-cancel-detail-links", function (e) {
			e.preventDefault();
			$("#adr-detail-link-edit-area").slideUp(150);
		});

		// 8. Delete individual link item directly from list
		$(document).off("click.adrDeleteLinkItem", ".adr-linked-item .adr-remove-link-btn").on("click.adrDeleteLinkItem", ".adr-linked-item .adr-remove-link-btn", function (e) {
			e.preventDefault();
			e.stopPropagation();
			const idx = $(this).attr("data-index");
			self.removeDetailLinkItem(parseInt(idx, 10));
		});
	}

	toggleInlineEditMode() {
		const self = this;
		if (!self.selectedAddress) return;

		// Make sure overview tab is active
		$(".adr-tab[data-tab='overview']").click();

		const $panel = $("#panel-overview");
		const $fields = $panel.find(".adr-field[data-fieldname]");
		if (!$fields.length) return;

		const isEditing = $panel.hasClass("editing-mode");

		if (isEditing) {
			self.cancelAllInlineFields();
		} else {
			$panel.addClass("editing-mode");
			$fields.each(function() {
				self.startInlineEditField($(this));
			});
			$("#adr-inline-global-bar").slideDown(150);
			$("#adr-btn-edit-address").html('<i class="ti ti-x"></i>Cancel');
		}
	}

	startInlineEditField($field) {
		if (!this.selectedAddress) return;
		if (this.selectedAddress.can_write === false || (this.user_permissions && !this.user_permissions.write)) {
			frappe.show_alert({ message: "You do not have permission to edit this Address", indicator: "red" });
			return;
		}

		const fieldname = $field.attr("data-fieldname");
		const fieldtype = $field.attr("data-fieldtype") || "text";
		const label = $field.attr("data-label") || fieldname;
		if (!fieldname) return;

		const $valDiv = $field.find(".adr-field-val");
		if ($valDiv.find(".adr-inline-editor-wrap").length) return; // already editing

		const currentVal = (this.selectedAddress[fieldname] || "").toString();
		$valDiv.data("original-html", $valDiv.html());

		let inputHtml = "";
		if (fieldtype === "select" && fieldname === "gst_category") {
			const options = ["", "Registered Regular", "Registered Composition", "Unregistered", "SEZ", "Overseas", "Deemed Export", "UIN Holders"];
			const optHtml = options.map(o => `<option value="${o}" ${o === currentVal ? "selected" : ""}>${o || "-- Select GST Category --"}</option>`).join("");
			inputHtml = `<select class="adr-inline-select">${optHtml}</select>`;
		} else if (fieldtype === "select" && fieldname === "tax_category") {
			const options = ["", ...(this.taxCategories || [])];
			const optHtml = options.map(o => `<option value="${frappe.utils.escape_html(o)}" ${o === currentVal ? "selected" : ""}>${frappe.utils.escape_html(o) || "-- Select Tax Category --"}</option>`).join("");
			inputHtml = `<select class="adr-inline-select">${optHtml}</select>`;
		} else {
			inputHtml = `<input type="text" class="adr-inline-input" value="${frappe.utils.escape_html(currentVal)}" placeholder="Enter ${frappe.utils.escape_html(label)}" />`;
		}

		const editorHtml = `
			<div class="adr-inline-editor-wrap">
				${inputHtml}
				<button class="adr-inline-btn-save" title="Save (Enter)"><i class="ti ti-check"></i></button>
				<button class="adr-inline-btn-cancel" title="Cancel (Esc)"><i class="ti ti-x"></i></button>
			</div>
		`;

		$valDiv.html(editorHtml);
		const $input = $valDiv.find(".adr-inline-input, .adr-inline-select");
		$input.focus();

		const self = this;
		// Save button click
		$valDiv.find(".adr-inline-btn-save").on("click", function (e) {
			e.stopPropagation();
			const newVal = $input.val();
			self.saveSingleField(fieldname, newVal, $field);
		});

		// Cancel button click
		$valDiv.find(".adr-inline-btn-cancel").on("click", function (e) {
			e.stopPropagation();
			self.cancelSingleField($field);
		});

		// Keyboard controls
		$input.on("keydown", function (e) {
			if (e.key === "Enter") {
				e.preventDefault();
				const newVal = $(this).val();
				self.saveSingleField(fieldname, newVal, $field);
			} else if (e.key === "Escape") {
				e.preventDefault();
				self.cancelSingleField($field);
			}
		});
	}

	cancelSingleField($field) {
		const $valDiv = $field.find(".adr-field-val");
		const originalHtml = $valDiv.data("original-html");
		if (originalHtml !== undefined) {
			$valDiv.html(originalHtml);
		}
		if (!$(".adr-inline-editor-wrap").length) {
			$("#adr-inline-global-bar").slideUp(150);
		}
	}

	cancelAllInlineFields() {
		const self = this;
		const $panel = $("#panel-overview");
		$panel.removeClass("editing-mode");
		$panel.find(".adr-field[data-fieldname]").each(function () {
			self.cancelSingleField($(this));
		});
		$("#adr-inline-global-bar").slideUp(150);
		$("#adr-btn-edit-address").html('<i class="ti ti-pencil"></i>Edit');
	}

	saveSingleField(fieldname, newVal, $field, callback) {
		const self = this;
		if (!self.selectedAddress) return;

		const payload = {};
		payload[fieldname] = newVal;

		frappe.call({
			method: "renewal_module.custom_module.page.address_list.address_list.save_address",
			args: {
				address_name: self.selectedAddress.name,
				doc_data: JSON.stringify(payload)
			},
			freeze: false,
			callback: function (r) {
				if (r.message) {
					frappe.show_alert({ message: "Address updated successfully", indicator: "green" });
					self.selectedAddress[fieldname] = newVal;

					if ($field && $field.jquery) {
						const $valDiv = $field.find(".adr-field-val");
						$valDiv.text(newVal || "--");
						$valDiv.removeClass("text-muted-faint");
						if (!newVal) $valDiv.addClass("text-muted-faint");
					}

					if (typeof callback === "function") {
						callback();
					}

					// Update header / quick tiles if relevant
					if (fieldname === "city") $("#adr-qtile-city").text(newVal || "--");
					if (fieldname === "state") $("#adr-qtile-state").text(newVal || "--");
					if (fieldname === "address_title") {
						$("#adr-detail-title").contents().filter(function() { return this.nodeType === 3; }).first().replaceWith(newVal);
					}

					// Refresh left rail row
					self.updateLeftRailRow(self.selectedAddress.name, fieldname, newVal);

					if (!$(".adr-inline-editor-wrap").length) {
						$("#adr-inline-global-bar").slideUp(150);
					}
				}
			}
		});
	}

	saveAllInlineFields() {
		const self = this;
		if (!self.selectedAddress) return;

		const payload = {};
		$(".adr-field[data-fieldname]").each(function () {
			const $input = $(this).find(".adr-inline-input, .adr-inline-select");
			if ($input.length) {
				const fieldname = $(this).attr("data-fieldname");
				payload[fieldname] = $input.val();
			}
		});

		if ($.isEmptyObject(payload)) {
			self.cancelAllInlineFields();
			return;
		}

		frappe.call({
			method: "renewal_module.custom_module.page.address_list.address_list.save_address",
			args: {
				address_name: self.selectedAddress.name,
				doc_data: JSON.stringify(payload)
			},
			freeze: true,
			freeze_message: "Saving changes...",
			callback: function (r) {
				if (r.message) {
					frappe.show_alert({ message: "All changes saved successfully", indicator: "green" });
					Object.assign(self.selectedAddress, payload);
					self.selectAddress(self.selectedAddress.name);
					self.cancelAllInlineFields();
				}
			}
		});
	}

	updateLeftRailRow(addressName, fieldname, newVal) {
		const $row = $(`.adr-row[data-name="${addressName}"]`);
		if (!$row.length) return;
		if (fieldname === "address_title") {
			$row.find(".adr-row-title").contents().filter(function() { return this.nodeType === 3; }).first().replaceWith(newVal);
		} else if (fieldname === "city" || fieldname === "country" || fieldname === "address_type") {
			const subText = this.selectedAddress.city ? `${this.selectedAddress.city}, ${this.selectedAddress.country || ''}` : (this.selectedAddress.country || this.selectedAddress.address_type || "Address");
			$row.find(".adr-row-sub").text(subText);
		}
	}

	/* ============================================================
	   DETAIL LINK MANAGER SYSTEM
	   ============================================================ */
	openDetailLinkManager() {
		if (!this.selectedAddress) return;
		if (this.selectedAddress.can_write === false || (this.user_permissions && !this.user_permissions.write)) {
			frappe.show_alert({ message: "You do not have permission to edit links for this Address", indicator: "red" });
			return;
		}

		// Make sure Linked Documents tab is active
		$(".adr-tab[data-tab='linked']").click();

		const $container = $("#adr-detail-link-rows");
		$container.empty();

		const existingLinks = this.selectedAddress.links || [];
		if (existingLinks.length > 0) {
			existingLinks.forEach(l => {
				this.addDetailLinkRow(l.link_doctype, l.link_name);
			});
		} else {
			this.addDetailLinkRow("Customer", "");
		}

		$("#adr-detail-link-edit-area").slideDown(150);
	}

	addDetailLinkRow(defaultDoctype = "Customer", defaultName = "") {
		const $row = $("<div>").addClass("adr-link-repeat").html(`
			<div class="adr-remove" title="Remove link row"><i class="ti ti-x"></i></div>
			<div class="adr-form-row">
				<div class="adr-form-field">
					<label>Link Doctype</label>
					<select class="adr-link-doctype">
						<option value="Customer" ${defaultDoctype === "Customer" ? "selected" : ""}>Customer</option>
						<option value="Supplier" ${defaultDoctype === "Supplier" ? "selected" : ""}>Supplier</option>
						<option value="Contact" ${defaultDoctype === "Contact" ? "selected" : ""}>Contact</option>
						<option value="Lead" ${defaultDoctype === "Lead" ? "selected" : ""}>Lead</option>
					</select>
				</div>
				<div class="adr-form-field" style="position: relative;">
					<label>Link Name</label>
					<input type="text" class="adr-link-name" placeholder="Search name..." value="${frappe.utils.escape_html(defaultName)}" autocomplete="off" />
				</div>
			</div>
		`);
		$("#adr-detail-link-rows").append($row);
		this.bindLinkNameAutocomplete($row);
	}

	saveDetailLinks() {
		const self = this;
		if (!self.selectedAddress) return;

		const links = [];
		$("#adr-detail-link-rows .adr-link-repeat").each(function () {
			const doctype = $(this).find(".adr-link-doctype").val();
			const name = ($(this).find(".adr-link-name").val() || "").trim();
			if (doctype && name) {
				links.push({ link_doctype: doctype, link_name: name });
			}
		});

		frappe.call({
			method: "renewal_module.custom_module.page.address_list.address_list.save_address",
			args: {
				address_name: self.selectedAddress.name,
				doc_data: JSON.stringify({ links: links })
			},
			freeze: true,
			freeze_message: "Saving links...",
			callback: function (r) {
				if (r.message) {
					frappe.show_alert({ message: "Linked documents updated successfully", indicator: "green" });
					self.selectedAddress.links = links;
					self.renderDetailLinks(self.selectedAddress);
					$("#adr-detail-link-edit-area").slideUp(150);
				}
			}
		});
	}

	removeDetailLinkItem(index) {
		const self = this;
		if (!self.selectedAddress || !self.selectedAddress.links) return;
		const updatedLinks = [...self.selectedAddress.links];
		updatedLinks.splice(index, 1);

		frappe.call({
			method: "renewal_module.custom_module.page.address_list.address_list.save_address",
			args: {
				address_name: self.selectedAddress.name,
				doc_data: JSON.stringify({ links: updatedLinks })
			},
			freeze: false,
			callback: function (r) {
				if (r.message) {
					frappe.show_alert({ message: "Link removed successfully", indicator: "green" });
					self.selectedAddress.links = updatedLinks;
					self.renderDetailLinks(self.selectedAddress);
				}
			}
		});
	}

	renderDetailLinks(data) {
		const $linkedContainer = $("#adr-linked-items-container");
		$linkedContainer.empty();

		let subInfo = data.address_type || "Address";
		if (data.links && data.links.length > 0) {
			const l = data.links[0];
			subInfo = `${frappe.utils.escape_html(l.link_title || l.link_name)} &nbsp;·&nbsp; ${frappe.utils.escape_html(data.address_type || 'Address')}`;
		}
		$("#adr-detail-link-sub").html(subInfo);

		const linkCount = (data.links || []).length;
		$("#adr-qtile-linked").text(`${linkCount} record${linkCount === 1 ? '' : 's'}`);

		if (data.links && data.links.length > 0) {
			data.links.forEach((l, idx) => {
				const iconClass = l.link_doctype === "Customer" ? "ti-building" :
					(l.link_doctype === "Contact" ? "ti-user" : "ti-link");

				const $item = $("<div>").addClass("adr-linked-item").html(`
					<div class="adr-linked-icon"><i class="ti ${iconClass}"></i></div>
					<div class="adr-linked-main">
						<div class="adr-linked-title">${frappe.utils.escape_html(l.link_title || l.link_name)}</div>
						<div class="adr-linked-sub">${frappe.utils.escape_html(l.link_name)}</div>
					</div>
					<div class="adr-linked-type">${frappe.utils.escape_html(l.link_doctype)}</div>
					<button class="adr-remove-link-btn" data-index="${idx}" title="Remove link" style="background:transparent; border:none; color:var(--rose); cursor:pointer; padding:4px 8px; margin-left:6px; font-size:14px;"><i class="ti ti-trash"></i></button>
				`);

				$linkedContainer.append($item);
			});
		} else {
			$linkedContainer.html(`
				<div class="adr-empty">
					<i class="ti ti-link-off"></i>
					<p>No linked documents found</p>
				</div>
			`);
		}
	}
}
