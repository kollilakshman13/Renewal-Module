

frappe.pages['contact-list'].on_page_load = function (wrapper) {
	localStorage.removeItem('tickets_page_length');
	new contactlistpage(wrapper);
};

frappe.pages['contact-list'].on_page_show = function (wrapper) {
	console.log("🔄 Contact list page showing");
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	const ensureSupportLayoutLoaded = (cb) => {
		if (typeof loadSupportLayout === "function") return cb();
		frappe.require(["/assets/renewal_module/js/issue_themes/support_layout2.js"], () => {
			setTimeout(cb, 10);
		});
		frappe.require([
			"/assets/renewal_module/css/issue_themes/support_theme2.css"
		]);
	};
	ensureSupportLayoutLoaded(() => {
		loadSupportLayout(pageWrapper, () => {
			if (!frappe.contact_list_page || frappe.contact_list_page.wrapper !== pageWrapper) {
				frappe.contact_list_page = new contactlistpage(pageWrapper);
			}
			frappe.contact_list_page.render();
		});
	});
};





class contactlistpage {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.contacts = [];
		this.all_contacts = [];
		this.total_records = 0;
		this.visible_count = 0;
		this.page_length = 20;
		this.saved_filters = [];
		this._fetch_in_progress = false;
		this.current_quick_view_contact = null;
		this.active_filters = {
			name: "",
			full_name: "",
			company_name: "",
			status: "",
		};
		this.debouncedFetch = this.debounce(() => this.fetch_list_data({ reset: true, saved_filters: this.saved_filters }), 250);

		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: '',
			single_column: true
		});
	}

	render() {

		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) {
				// wait until layout injects DOM
				setTimeout(waitForContent, 50);
				return;
			}
			$content.empty().append(frappe.contact_list_page_template.body);
			this.handleRoute();
		};

		waitForContent();
	}


	handleRoute() {
		const route = frappe.get_route();
		console.log("handleRoute:", route);
		// console.log("frappe.get_route:", frappe.get_route());
		if (route.length === 1) {
			return this.show_list();
		}
		// contact-list/new
		if (route.length === 2 && route[1] === "new") {
			return this.show_new();
		}
		// contact-list/<id>
		if (route.length === 2) {
			const issue_id = route[1];
			return this.show_details(issue_id);
		}
	}

	setPageTitle(title) {
		document.title = title; // Browser tab title
		this.page.set_title(title); // ERPNext body title
	}
	bindActionDropdown() {
		$(document).off("click.msgclose");

		$(document).on("click.msgclose", ".btn-modal-close", function (e) {
			e.preventDefault();
			e.stopPropagation();

			// Proper way to close msgprint
			if (frappe.msg_dialog && frappe.msg_dialog.hide) {
				frappe.msg_dialog.hide();
			}
		});
	}

	// ...sidebar active code...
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


	show_list() {
		$(".contact-list-view").removeClass("d-none");
		$(".contact-details-view").addClass("d-none");
		$(".new-contacts").addClass("d-none");
		setTimeout(async () => {
			try {
				this.setPageTitle("Contact List");
				this.setActiveSidebar();
				this.bind_filter_events();
				this.bindPaginationEvents();
				this.applyUrlFilters();
			} catch (err) {
				console.error("contactListPage.make error:", err);
			}
		}, 200);
	}

	fetch_list_data({ reset = true, saved_filters = [], override_filters = {} } = {}) {
		if (this._fetch_in_progress) return Promise.resolve();
		this._fetch_in_progress = true;

		if (reset) {
			this.all_contacts = [];
			this.visible_count = 0;
		}

		const wrapper = this.page.wrapper[0] || this.page.wrapper;
		const nameEl = wrapper.querySelector('[data-table-filter="name"]');
		const fullnameEl = wrapper.querySelector('[data-table-filter="fullname"]');
		const companyEl = wrapper.querySelector('[data-table-filter="customer_name"]');
		const statusEl = wrapper.querySelector('[data-table-filter="status"]');

		this.active_filters.name = override_filters.name !== undefined ? override_filters.name : (nameEl?.value?.trim() || "");
		this.active_filters.full_name = override_filters.full_name !== undefined ? override_filters.full_name : (fullnameEl?.value?.trim() || "");
		this.active_filters.company_name = override_filters.company_name !== undefined ? override_filters.company_name : (companyEl?.value?.trim() || "");
		this.active_filters.status = override_filters.status !== undefined ? override_filters.status : (statusEl?.value || "");

		const normalizedFilters = (saved_filters || []).map(f => {
			if (Array.isArray(f)) {
				const arr = f.length >= 5 ? f.slice(1, 4) : f.slice(0, 3);
				const [field, operatorRaw, valueRaw] = arr;
				const operator = (operatorRaw || "=").toLowerCase();
				let value = valueRaw;
				if (operator === "between" && typeof value === "string" && value.includes(",")) value = value.split(",").map(v => v.trim());
				return { field, operator, value };
			}
			if (typeof f === "object" && f !== null) {
				const field = f.fieldname || f.field || "";
				const operator = (f.operator || "=").toLowerCase();
				let value = f.value;
				if (operator === "between" && typeof value === "string" && value.includes(",")) value = value.split(",").map(v => v.trim());
				return { field, operator, value };
			}
			return {};
		});

		const filtersPayload = normalizedFilters.map(f => {
			if (f.field && f.operator) {
				let val = f.value;
				if (f.operator === "between" && !Array.isArray(val)) val = [val, val];
				return [f.field, f.operator, val];
			}
			return f;
		});

		if (reset) {
			const $grid = $("#contact-list-grid");
			$grid.html(`<div class="contact-list-loading"><div class="spinner-border text-primary" role="status"><span class="visually-hidden">Loading...</span></div></div>`);
		}

		return new Promise((resolve, reject) => {
			frappe.call({
				method: "renewal_module.custom_module.page.contact_list.contact_list.get_contacts",
				args: {
					start: reset ? 0 : (this.all_contacts ? this.all_contacts.length : 0),
					limit: this.page_length,
					name: this.active_filters.name || "",
					full_name: this.active_filters.full_name || "",
					company_name: this.active_filters.company_name || "",
					status: this.active_filters.status || "",
					filters: JSON.stringify(filtersPayload),
				},
				callback: (r) => {
					this._fetch_in_progress = false;
					if (!r || !r.message) {
						if (reset) { this.all_contacts = []; this.total_records = 0; }
						this.render_contact_cards(this.all_contacts, reset);
						return resolve();
					}
					const { contacts = [], count = 0 } = r.message || {};
					this.total_records = Number.isFinite(parseInt(count, 10)) ? parseInt(count, 10) : 0;
					if (reset) {
						this.all_contacts = Array.isArray(contacts) ? contacts.slice() : [];
					} else if (Array.isArray(contacts) && contacts.length) {
						this.all_contacts = [...(this.all_contacts || []), ...contacts];
					}
					this.visible_count = this.all_contacts.length;
					this.update_count_display();
					this.render_contact_cards(Array.isArray(contacts) ? contacts : [], reset);
					this.update_load_more_visibility();
					resolve();
				},
				error: (err) => {
					this._fetch_in_progress = false;
					console.error("Failed to load contacts:", err);
					if (reset) {
						$("#contact-list-grid").html(`<div class="contact-list-empty-state"><div class="contact-empty-title">Unable to load contacts</div><div class="contact-empty-subtitle">Refresh the page and try again.</div></div>`);
					}
					reject(err);
				},
			});
		});
	}

	update_count_display() {
		const visible = this.visible_count || 0;
		const total = this.total_records || 0;
		const $count = $("#contact-list-count");
		$count.text(` ${visible} of ${total}`);
		const visEl = document.getElementById("contact-visible-count");
		const totEl = document.getElementById("contact-total-count");
		if (visEl) visEl.textContent = visible.toLocaleString();
		if (totEl) totEl.textContent = total.toLocaleString();
	}

	update_load_more_visibility() {
		const loadMoreBtn = document.querySelector(".contact-btn-more");
		if (!loadMoreBtn) return;
		const hasMore = this.all_contacts.length < this.total_records;
		loadMoreBtn.style.display = hasMore ? "" : "none";
	}

	render_contact_cards(contacts, reset = true) {
		const $grid = $("#contact-list-grid");

		if (!contacts.length && reset) {
			$grid.html(`
				<div class="contact-list-empty-state">
					<div class="contact-empty-title">No contacts found</div>
					<div class="contact-empty-subtitle">Contacts will appear here once they are created.</div>
				</div>
			`);
			return;
		}

		if (reset) {
			$grid.html(contacts.map((contact) => this.get_contact_card_html(contact)).join(""));
			this.current_quick_view_contact = null;
			this.reset_quick_view_panel();
		} else if (contacts.length) {
			$grid.find(".contact-list-empty-state").remove();
			$grid.append(contacts.map((contact) => this.get_contact_card_html(contact)).join(""));
		}
		this.bind_contact_card_events();
	}

	get_contact_card_html(contact) {
		const name = frappe.utils.escape_html(contact.full_name || "Contact");
		const designation = frappe.utils.escape_html(contact.designation || "Not specified");
		const department = frappe.utils.escape_html(contact.department || "Not assigned");
		const companyName = frappe.utils.escape_html(contact.company_name || "Not assigned");
		const email = frappe.utils.escape_html(contact.email_id || "No email added");
		const mobile = frappe.utils.escape_html(contact.mobile_no || "No phone added");
		const status = frappe.utils.escape_html(contact.status || "Active");
		const statusKey = String(contact.status || "").trim().toLowerCase();
		const statusClass = statusKey === "passive"
			? "is-passive"
			: statusKey === "replied"
				? "is-replied"
				: statusKey === "open"
					? "is-open"
					: "is-active";
		const initials = frappe.utils.escape_html(contact.initials || "CT");
		const image = contact.image ? frappe.utils.escape_html(contact.image) : "";
		const docname = frappe.utils.escape_html(contact.name || "");

		return `
			<div class="contact-card" data-contact-name="${docname}">
				<div class="contact-card__header">
					<div class="contact-card__person">
						${image ? `<img src="${image}" alt="${name}" class="contact-card__avatar-image">` : `<div class="contact-card__avatar">${initials}</div>`}
						<div class="contact-card__identity">
							<div class="contact-card__name">${name}</div>
							<div class="contact-card__designation">${designation}</div>
						</div>
					</div>
					<div class="contact-card__status ${statusClass}">${status}</div>
				</div>

				<div class="contact-card__body">
					<div class="contact-card__meta-row">
						<span class="contact-card__icon"><i class="fa fa-envelope-o"></i></span>
						<span class="contact-card__value">${email}</span>
					</div>
					<div class="contact-card__meta-row">
						<span class="contact-card__icon"><i class="fa fa-phone"></i></span>
						<span class="contact-card__value">${mobile}</span>
					</div>
				</div>

				<div class="contact-card__footer">
					<div class="contact-card__department-wrap">
						<div class="contact-card__footer-label">Department</div>
						<div class="contact-card__department">${department}</div>
						<div class="contact-card__footer-label contact-card__footer-label--secondary">Company</div>
						<div class="contact-card__company">${companyName}</div>
					</div>
					<button type="button" class="contact-card__view-btn" data-contact-name="${docname}">Quick Details <i class="fa fa-long-arrow-right"></i></button>
				</div>
			</div>
		`;
	}

	bind_filter_events() {
		const me = this;
		const wrapper = this.page.wrapper[0] || this.page.wrapper;
		const nameFilter = wrapper.querySelector('[data-table-filter="name"]');
		const fullNameFilter = wrapper.querySelector('[data-table-filter="fullname"]');
		const companyFilter = wrapper.querySelector('[data-table-filter="customer_name"]');
		const statusFilter = wrapper.querySelector('[data-table-filter="status"]');
		const filterButton = wrapper.querySelector('.contact-filter-button');
		const clearXButton = wrapper.querySelector('.contact-filter-x-button');

		if (statusFilter) {
			this.syncPlaceholder(statusFilter);
			statusFilter.addEventListener("change", () => {
				this.syncPlaceholder(statusFilter);
				me.fetch_list_data({ reset: true, saved_filters: me.saved_filters });
				me.updateUrlWithFilters(me.saved_filters);
			});
		}

		if (nameFilter) {
			nameFilter.addEventListener("input", () => {
				me.debouncedFetch = me.debouncedFetch || me.debounce(() => {
					me.fetch_list_data({ reset: true, saved_filters: me.saved_filters });
					me.updateUrlWithFilters(me.saved_filters);
				}, 250);
				me.debouncedFetch();
			});
		}

		if (fullNameFilter) {
			fullNameFilter.addEventListener("input", () => {
				me.debouncedFetch();
			});
		}

		if (companyFilter) {
			companyFilter.addEventListener("input", () => {
				me.debouncedFetch();
			});
		}

		const $scope = $(wrapper);

		// Advanced filter button (popover with frappe.ui.FilterGroup)
		let filter_group = null;
		me.saved_filters = me.saved_filters || [];

		if (filterButton) {
			setTimeout(() => {
				const $btn = $(filterButton);
				_update_filter_btn_count($btn, me.saved_filters.length);
			}, 100);

			$(filterButton).on("click", async function (e) {
				e.preventDefault();
				e.stopPropagation();

				const $btn = $(this);
				if ($btn.data("bs.popover")) {
					_teardown_guards($btn);
					$btn.popover("dispose");
					return;
				}

				let popover_content = $('<div class="filter-area">');
				await frappe.model.with_doctype("Contact");
				filter_group = new frappe.ui.FilterGroup({
					parent: popover_content,
					doctype: "Contact",
					on_change: function () {
						me.saved_filters = filter_group.get_filters();
						me.fetch_list_data({ reset: true, saved_filters: me.saved_filters });
						_update_filter_btn_count($btn, me.saved_filters.length);
						me.updateUrlWithFilters(me.saved_filters);
					}
				});
				filter_group.update_filter_button = function () { };

				let lastDownInsidePopover = false;
				let lastDownOnRemove = false;

				function isDatepickerNode(node) {
					if (!node) return false;
					return !!node.closest && !!node.closest('.flatpickr-calendar, .ui-datepicker, .datepicker, .pika-single, .daterangepicker');
				}

				function onDocMouseDownCapture(ev) {
					const inside = !!ev.target.closest(".filter-popover");
					const onRemove = !!ev.target.closest(".filter-popover .filter-remove, .filter-popover .remove-filter");
					const clickedDatepicker = isDatepickerNode(ev.target);
					lastDownInsidePopover = inside || clickedDatepicker;
					lastDownOnRemove = onRemove;
				}

				function onDatepickerPointerDown(ev) {
					if (isDatepickerNode(ev.target)) lastDownInsidePopover = true;
				}

				document.addEventListener("mousedown", onDocMouseDownCapture, true);
				document.addEventListener("pointerdown", onDatepickerPointerDown, true);

				setTimeout(() => {
					if (me.saved_filters && me.saved_filters.length) {
						filter_group.add_filters(me.saved_filters);
					} else {
						filter_group.add_filter("Contact", "name", "=", "", false);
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
				footer.find('.add-filter').off("click").on("click", () => filter_group.add_filter("Contact", "name", "=", "", false));
				footer.find('.clear-filters').off("click").on("click", () => {
					if (filter_group) filter_group.clear_filters();
					me.saved_filters = [];
					me.fetch_list_data({ reset: true, saved_filters: [] });
					_update_filter_btn_count($btn, 0);
					me.updateUrlWithFilters([]);
					_close_popover($btn);
				});
				footer.find('.apply-filters').off("click").on("click", () => {
					if (filter_group) {
						me.saved_filters = filter_group.get_filters();
						me.fetch_list_data({ reset: true, saved_filters: me.saved_filters });
						_update_filter_btn_count($btn, me.saved_filters.length);
						me.updateUrlWithFilters(me.saved_filters);
					}
					_close_popover($btn);
				});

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

				function isInsidePopoverOrBtn(event) {
					if ($(event.target).closest(".filter-popover, .contact-filter-button").length) return true;
					const oe = event.originalEvent || event;
					if (oe && typeof oe.composedPath === "function") {
						const path = oe.composedPath();
						if (path.some(n => n && n.classList && (n.classList.contains('filter-popover') || n.classList.contains('contact-filter-button') || n.classList.contains('flatpickr-calendar')))) return true;
					}
					if (isDatepickerNode(event.target)) return true;
					return false;
				}

				const onDocClick = function (event) {
					if (lastDownOnRemove || lastDownInsidePopover || isInsidePopoverOrBtn(event)) {
						lastDownOnRemove = false;
						return;
					}
					_close_popover($btn);
				};

				$(document).on("click.contactFilterPopover", onDocClick);
				$btn.data("guardHandlers", { onDocClick, onDocMouseDownCapture, onDatepickerPointerDown });
			});
		}

		if (clearXButton) {
			clearXButton.addEventListener("click", () => {
				me.saved_filters = [];
				me.active_filters = { name: "", full_name: "", company_name: "", status: "" };
				if (nameFilter) nameFilter.value = "";
				if (fullNameFilter) fullNameFilter.value = "";
				if (companyFilter) companyFilter.value = "";
				if (statusFilter) { statusFilter.value = ""; me.syncPlaceholder(statusFilter); }
				me.fetch_list_data({ reset: true, saved_filters: [] });
				_update_filter_btn_count($(filterButton), 0);
				me.updateUrlWithFilters([]);
			});
		}

		function _update_filter_btn_count($btn, count) {
			if (!$btn || !$btn.length) return;
			let $label = $btn.find(".button-label");
			$label.text(count > 0 ? `Filter (${count})` : "Filter");
		}

		function _close_popover($btn) {
			_teardown_guards($btn);
			$btn.popover("dispose");
		}

		function _teardown_guards($btn) {
			const guards = $btn.data("guardHandlers");
			if (guards) {
				$(document).off("click.contactFilterPopover", guards.onDocClick);
				document.removeEventListener("mousedown", guards.onDocMouseDownCapture, true);
				document.removeEventListener("pointerdown", guards.onDatepickerPointerDown, true);
				$btn.removeData("guardHandlers");
			}
		}
	}

	bindPaginationEvents() {
		const wrapper = this.page.wrapper[0] || this.page.wrapper;
		let pageButtons = wrapper.querySelectorAll(".contact-btn-paging");
		pageButtons.forEach(btn => btn.replaceWith(btn.cloneNode(true)));
		pageButtons = wrapper.querySelectorAll(".contact-btn-paging");

		pageButtons.forEach(btn => {
			btn.addEventListener("click", async () => {
				pageButtons.forEach(b => {
					b.classList.remove("btn-info", "active-pagination");
					b.style.backgroundColor = "";
					b.style.color = "";
				});
				btn.classList.add("btn-info", "active-pagination");
				btn.style.backgroundColor = "#6C5CE7";
				btn.style.color = "white";
				this.page_length = parseInt(btn.dataset.value, 10);
				localStorage.setItem("contact_list_page_length", this.page_length);
				await this.fetch_list_data({ reset: true, saved_filters: this.saved_filters });
			});
		});

		const savedPageLength = localStorage.getItem("contact_list_page_length");
		this.page_length = savedPageLength ? parseInt(savedPageLength, 10) : 20;
		const activeBtn = wrapper.querySelector(`.contact-btn-paging[data-value="${this.page_length}"]`);
		if (activeBtn) {
			activeBtn.classList.add("btn-info", "active-pagination");
			activeBtn.style.backgroundColor = "#6C5CE7";
			activeBtn.style.color = "white";
		}

		const loadMoreBtn = wrapper.querySelector(".contact-btn-more");
		if (loadMoreBtn) {
			loadMoreBtn.style.display = "none";
			loadMoreBtn.addEventListener("click", async () => {
				loadMoreBtn.classList.add("active-pagination");
				loadMoreBtn.style.backgroundColor = "#E7E5F9";
				loadMoreBtn.style.color = "black";
				await this.fetch_list_data({ reset: false, saved_filters: this.saved_filters });
				setTimeout(() => {
					loadMoreBtn.classList.remove("active-pagination");
					loadMoreBtn.style.backgroundColor = "";
					loadMoreBtn.style.color = "";
				}, 500);
			});
		}
	}

	applyUrlFilters() {
		const wrapper = this.page.wrapper[0] || this.page.wrapper;
		let qs = localStorage.getItem("contact_list_url_filters") || "";
		if (!window.location.search && qs) {
			window.history.replaceState({}, "", window.location.pathname + qs);
		}
		const params = new URLSearchParams(window.location.search);
		const nameVal = params.get("name") || "";
		const fullNameVal = params.get("fullname") || "";
		const statusVal = params.get("status") || "";
		const companyNameVal = params.get("company_name") || "";
		const filters_encoded = params.get("filters") || "";

		const nameEl = wrapper.querySelector('[data-table-filter="name"]');
		const fullNameEl = wrapper.querySelector('[data-table-filter="fullname"]');
		const statusEl = wrapper.querySelector('[data-table-filter="status"]');
		const companyEl = wrapper.querySelector('[data-table-filter="customer_name"]');

		if (nameEl) nameEl.value = nameVal;
		if (fullNameEl) fullNameEl.value = fullNameVal;
		if (statusEl) { statusEl.value = statusVal; this.syncPlaceholder(statusEl); }
		if (companyEl) companyEl.value = companyNameVal;

		this.active_filters.name = nameVal;
		this.active_filters.full_name = fullNameVal;
		this.active_filters.status = statusVal;
		this.active_filters.company_name = companyNameVal;

		let restored_saved_filters = [];
		if (filters_encoded) {
			try {
				let parsed = JSON.parse(decodeURIComponent(filters_encoded));
				restored_saved_filters = parsed.map(f => {
					if (f[2] === "Equals") f[2] = "=";
					if (f[2] === "Not Equal") f[2] = "!=";
					return [f[0], f[1], f[2], f[3], f[4] ?? false];
				});
			} catch (e) {
				console.error("Failed to decode advanced filters:", e);
			}
		}
		this.saved_filters = restored_saved_filters;

		const filterButton = wrapper.querySelector(".contact-filter-button");
		if (filterButton && this.saved_filters.length) {
			const $btn = $(filterButton);
			const $label = $btn.find(".button-label");
			$label.text(`Filter (${this.saved_filters.length})`);
		}

		this.fetch_list_data({ reset: true, saved_filters: restored_saved_filters });
	}

	updateUrlWithFilters(filters) {
		try {
			const newUrl = new URL(window.location.href);
			const wrapper = this.page.wrapper[0] || this.page.wrapper;
			const nameVal = wrapper.querySelector('[data-table-filter="name"]')?.value?.trim() || "";
			const fullNameVal = wrapper.querySelector('[data-table-filter="fullname"]')?.value?.trim() || "";
			const statusVal = wrapper.querySelector('[data-table-filter="status"]')?.value || "";
			const companyNameVal = wrapper.querySelector('[data-table-filter="customer_name"]')?.value?.trim() || "";

			nameVal ? newUrl.searchParams.set("name", nameVal) : newUrl.searchParams.delete("name");
			fullNameVal ? newUrl.searchParams.set("fullname", fullNameVal) : newUrl.searchParams.delete("fullname");
			statusVal ? newUrl.searchParams.set("status", statusVal) : newUrl.searchParams.delete("status");
			companyNameVal ? newUrl.searchParams.set("company_name", companyNameVal) : newUrl.searchParams.delete("company_name");

			if (filters && filters.length) {
				newUrl.searchParams.set("filters", encodeURIComponent(JSON.stringify(filters)));
			} else {
				newUrl.searchParams.delete("filters");
			}
			window.history.replaceState({}, "", newUrl.toString());
		} catch (err) {
			console.error("Failed to update URL with filters:", err);
		}
	}

	syncPlaceholder(select) {
		if (!select) return;
		if (!select.value) select.classList.add("placeholder");
		else select.classList.remove("placeholder");
	}

	debounce(fn, wait = 200) {
		let timeoutId;
		return (...args) => {
			clearTimeout(timeoutId);
			timeoutId = setTimeout(() => fn.apply(this, args), wait);
		};
	}

	bind_contact_card_events() {
		const me = this;

		$(document)
			.off("click.contactListViewDetails", ".contact-card__view-btn")
			.on("click.contactListViewDetails", ".contact-card__view-btn", function () {
				const $btn = $(this);
				const contactName = ($btn.data("contactName") || "").toString();
				if (!contactName) return;

				if (me.current_quick_view_contact === contactName) {
					me.close_quick_view();
					return;
				}

				me.open_quick_view(contactName);
			});

		$(document)
			.off("click.contactListQuickClose", ".contact-quick-view__close")
			.on("click.contactListQuickClose", ".contact-quick-view__close", () => {
				this.close_quick_view();
			});
	}

	open_quick_view(contactName) {
		const contact = (this.all_contacts || []).find((item) => item && item.name === contactName);
		if (!contact) return;

		$(".contact-card.is-quick-open").removeClass("is-quick-open");

		const $card = $(".contact-card").filter(function () {
			return ($(this).data("contactName") || "").toString() === contactName;
		});
		if (!$card.length) return;

		$card.addClass("is-quick-open");
		$(".contact-card__view-btn.is-open").removeClass("is-open").html('View Details <i class="fa fa-long-arrow-right"></i>');
		$card.find(".contact-card__view-btn").addClass("is-open").text("Hide Details");
		this.render_quick_view_panel(contact);
		this.current_quick_view_contact = contactName;
	}

	close_quick_view() {
		$(".contact-card.is-quick-open").removeClass("is-quick-open");
		$(".contact-card__view-btn.is-open").each(function () {
			const icon = '<i class="fa fa-long-arrow-right"></i>';
			$(this).removeClass("is-open").html(`View Details ${icon}`);
		});
		this.reset_quick_view_panel();
		this.current_quick_view_contact = null;
	}

	render_quick_view_panel(contact) {
		const $panel = $("#contact-quick-view-panel");
		const $layout = $("#contact-list-layout");
		if (!$panel.length) return;
		$layout.addClass("has-quick-view");
		$panel.removeClass("is-empty").html(this.get_quick_view_html(contact));
	}

	reset_quick_view_panel() {
		const $panel = $("#contact-quick-view-panel");
		const $layout = $("#contact-list-layout");
		if (!$panel.length) return;
		$layout.removeClass("has-quick-view");
		$panel.addClass("is-empty").html(`
			<div class="contact-quick-view-empty">
				<div class="contact-quick-view-empty__icon"><i class="fa fa-id-card-o"></i></div>
				<div class="contact-quick-view-empty__title">Quick Details Panel</div>
				<div class="contact-quick-view-empty__text">Select any contact card and click View Details to see quick information here.</div>
			</div>
		`);
	}

	get_quick_view_html(contact) {
		const fullName = frappe.utils.escape_html(contact.full_name || contact.name || "Contact");
		const email = frappe.utils.escape_html(contact.email_id || "Not Available");
		const mobile = frappe.utils.escape_html(contact.mobile_no || "Not Available");
		const designation = frappe.utils.escape_html(contact.designation || "Not Available");
		const department = frappe.utils.escape_html(contact.department || "Not Available");
		const company = frappe.utils.escape_html(contact.company_name || "Not Available");
		const status = frappe.utils.escape_html(contact.status || "Passive");

		return `
			<div class="contact-quick-view contact-quick-view--panel">
				<div class="contact-quick-view__header">
					<h6 class="contact-quick-view__title">Quick Details: ${fullName}</h6>
					<button type="button" class="contact-quick-view__close" aria-label="Close quick view">
						<i class="fa fa-times"></i>
					</button>
				</div>
				<div class="contact-quick-view__grid">
					<div class="contact-quick-view__item"><span class="label">Contact ID</span><span class="value">${frappe.utils.escape_html(contact.name || "-")}</span></div>
					<div class="contact-quick-view__item"><span class="label">Email</span><span class="value">${email}</span></div>
					<div class="contact-quick-view__item"><span class="label">Phone</span><span class="value">${mobile}</span></div>
					<div class="contact-quick-view__item"><span class="label">Designation</span><span class="value">${designation}</span></div>
					<div class="contact-quick-view__item"><span class="label">Department</span><span class="value">${department}</span></div>
					<div class="contact-quick-view__item"><span class="label">Company</span><span class="value">${company}</span></div>
					<div class="contact-quick-view__item"><span class="label">Status</span><span class="value">${status}</span></div>
				</div>
			</div>
		`;
	}

	show_details(issue_id) {
		$(".contact-list-view").addClass("d-none");
		$(".contact-details-view").removeClass("d-none");
		$(".new-contacts").addClass("d-none");
		this.setPageTitle(`contacts/${issue_id}`)
		this.setActiveSidebar();
	}

	show_new() {
		this.setPageTitle("New Contact");
		this.setActiveSidebar();
		$(".contact-list-view").addClass("d-none");
		$(".contact-details-view").addClass("d-none");
		$(".new-contacts").removeClass("d-none");
	}
}

frappe.contact_list_page_template = {
	body: `
		<div class="wrapper quotation-list-wrapper">
			<div class='contact-list-view'>
				<div class="contact-list-shell">
					<div class="contact-list-topbar">
						
						<div class="contact-list-filters">
							<input type="text" id="contact-filter-name" data-table-filter="name" class="contact-filter-input" placeholder="ID">
							<input type="text" id="contact-filter-full-name" data-table-filter="fullname" class="contact-filter-input" placeholder="Full Name">
							<input type="text" id="contact-filter-company" data-table-filter="customer_name" class="contact-filter-input" placeholder="Company Name">
							<select id="contact-filter-status" data-table-filter="status" class="contact-filter-input contact-filter-select placeholder">
								<option value="">Status</option>
								<option value="Open">Open</option>
								<option value="Passive">Passive</option>
								<option value="Replied">Replied</option>
							</select>
						</div>
						<div class="contact-list-actions d-flex align-items-center gap-2">	
							<div class="btn-group filter-actions" style="display:inline-flex;align-items:center;gap:2px;">
								<button class="btn btn-default btn-sm contact-filter-button" title="Advanced Filters">
									<span class="filter-icon">
										<svg class="es-icon es-line icon-sm" aria-hidden="true"><use href="#es-line-filter"></use></svg>
									</span>
									<span class="button-label hidden-xs">Filter</span>
								</button>
								<button class="btn btn-default btn-sm contact-filter-x-button" title="Clear All Filters">
									<span class="filter-icon">
										<svg class="es-icon es-line icon-sm" aria-hidden="true"><use href="#es-small-close"></use></svg>
									</span>
								</button>
							</div>
							<div id="contact-list-count" class="contact-list-count">Showing 0 Contacts</div>
						</div>
					</div>
					<div id="contact-list-layout" class="contact-list-layout">
						<div class="contact-list-layout__left">
							<div id="contact-list-grid" class="contact-list-grid"></div>
						</div>
						<div class="contact-list-layout__right">
							<div id="contact-quick-view-panel" class="contact-quick-view-panel is-empty">
								<div class="contact-quick-view-empty">
									<div class="contact-quick-view-empty__icon"><i class="fa fa-id-card-o"></i></div>
									<div class="contact-quick-view-empty__title">Quick Details Panel</div>
									<div class="contact-quick-view-empty__text">Select any contact card and click Quick Details to see quick information here.</div>
								</div>
							</div>
						</div>
					</div>
					<div class="d-flex justify-content-between align-items-center contact-list-pagination-bar mt-3 gap-2">
						<div class="p-1">
							<div class="btn-group">
								<button type="button" class="btn btn-default1 btn-sm contact-btn-paging" data-value="20">20</button>
								<button type="button" class="btn btn-default1 btn-sm contact-btn-paging" data-value="100">100</button>
								<button type="button" class="btn btn-default1 btn-sm contact-btn-paging" data-value="500">500</button>
								<button type="button" class="btn btn-default1 btn-sm contact-btn-paging" data-value="2500">2500</button>
							</div>
						</div>
						<div class="p-1">
							<button class="btn btn-default1 btn-sm contact-btn-more" style="display:none;">Load More</button>
						</div>
					</div>
				</div>
			</div>
			<div class='contact-details-view d-none'>
			</div>
			<div class='new-contacts d-none'>
			</div>	
		</div>
	`,
}