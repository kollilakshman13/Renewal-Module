frappe.pages['items'].on_page_load = function (wrapper) {
	frappe.items_page = new itemspage(wrapper);
};

frappe.pages['items'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "items");
	ensureitemsAssets();
	binditemsModalCloseHandlers();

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
			if (!frappe.items_page || frappe.items_page.wrapper !== pageWrapper) {
				frappe.items_page = new itemspage(pageWrapper);
			}
			frappe.items_page.render();
		});
	});
};

function ensureitemsAssets() {
	if (!document.querySelector('link[data-items-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
		link.setAttribute("data-items-fonts", "1");
		document.head.appendChild(link);
	}

	if (!document.querySelector('link[data-items-tabler-icons="1"]')) {
		const tabler = document.createElement("link");
		tabler.rel = "stylesheet";
		tabler.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css";
		tabler.setAttribute("data-items-tabler-icons", "1");
		document.head.appendChild(tabler);
	}

}

const ITEMS_STATUS_BADGE = {
	active: ["active", "Active"],
	low: ["low", "Low Stock"],
	out: ["out", "Disabled"],
};

let itemsModalCloseHandlersBound = false;

function binditemsModalCloseHandlers() {
	if (itemsModalCloseHandlersBound) return;
	itemsModalCloseHandlersBound = true;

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
		.off("click.itemsModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']")
		.on("click.itemsModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']", function (e) {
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

class itemspage {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.itemsData = [];
		this.itemsPage = 1;
		this.itemsPageLength = 10;
		this.itemsTotal = 0;
		this.itemsTotalPages = 1;
		this.filterState = { group: [], brand: [] };
		this.statusChip = "All";
		this.currentItem = null;
		this.currentView = "list";
		this._$content = null;
		this.cachedGroups = [];
		this.cachedBrands = [];
		this.cachedUoms = [];
		this.cachedHsnCodes = [];
		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: "",
			single_column: true,
		});
	}

	get $content() {
		if (this._$content && this._$content.length && document.body.contains(this._$content[0])) {
			return this._$content;
		}
		const $el = $("#support-page-content");
		if ($el.length) {
			this._$content = $el;
		}
		return $el;
	}

	set $content($val) {
		this._$content = $val;
	}

	async fetchItemsData(page = 1) {
		const start = (page - 1) * this.itemsPageLength;
		const $c = this.$content;

		const search_text = ($c && $c.length) ? $c.find("#itmFilterId").val().trim() : "";
		const uom = ($c && $c.length) ? $c.find("#itmFilterUom").val() : "";
		const disabled = ($c && $c.length) ? $c.find("#itmFilterDisabled").val() : "";

		try {
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.items.items.get_items_list",
				args: {
					start,
					page_length: this.itemsPageLength,
					search_text,
					group_filters: this.filterState.group,
					brand_filters: this.filterState.brand,
					uom,
					disabled,
					status_chip: this.statusChip
				}
			});

			const data = res.message || { items: [], total: 0 };
			const rows = data.items || [];
			this.itemsTotal = data.total || 0;
			this.itemsTotalPages = Math.max(1, Math.ceil(this.itemsTotal / this.itemsPageLength));
			this.itemsPage = Math.min(Math.max(1, page), this.itemsTotalPages);

			this.itemsData = rows.map((row) => ({
				code: row.item_code || row.name,
				name: row.item_name || row.name || "Untitled Item",
				group: row.item_group || "",
				brand: row.brand || "",
				uom: row.stock_uom || "",
				sales_uom: row.sales_uom || row.stock_uom || "",
				purchase_uom: row.purchase_uom || row.stock_uom || "",
				rate: this.formatRate(row.standard_rate),
				buying_rate: this.formatRate(row.valuation_rate || row.last_purchase_rate),
				stock: row.stock_qty !== undefined ? `${row.stock_qty} ${row.stock_uom || ''}` : "—",
				status: row.disabled ? "out" : "active",
				renewal_option: row.renewal_option || "",
				tenure: row.tenure || "",
				years: row.years !== undefined && row.years !== null ? String(row.years) : "",
				months: row.months !== undefined && row.months !== null ? String(row.months) : "",
				valuation_method: row.valuation_method || "FIFO",
				warranty_period: row.warranty_period || "",
				safety_stock: row.safety_stock || 0,
				tax_rate: row.tax_rate || "",
				gst_hsn_code: row.gst_hsn_code || "",
				description: row.description || "",
				creation: row.creation || "",
				icon: "ti-box",
				_raw: row,
			}));
		} catch (err) {
			console.error("Error fetching items data:", err);
			this.itemsData = [];
			this.itemsTotal = 0;
			this.itemsTotalPages = 1;
		}
	}

	formatRate(value) {
		if (value === undefined || value === null || value === "") {
			return "—";
		}
		const numberValue = Number(value);
		if (isNaN(numberValue)) {
			return value;
		}
		return "₹" + numberValue.toLocaleString("en-IN", {
			minimumFractionDigits: 2,
			maximumFractionDigits: 2,
		});
	}

	render() {
		const waitForContent = async () => {
			const $content = $("#support-page-content");
			if (!$content.length) {
				setTimeout(() => waitForContent(), 50);
				return;
			}

			if (!$content.find(".itm-app").length) {
				$content.empty().append(frappe.render_template("items", {}));
			}
			this.$content = $content;

			this.setActiveSidebar();
			this.bindPageActions();
			this.bindDetailTabs();
			this.bindDetailEdit();
			this.initWizard();
			await this.loadFilterOptions();
			await this.loadItemsPage(1);
			this.handleRoute();
		};
		waitForContent();
	}

	// ---------- Route & Sub-route handling (items, items/new, items/:code) ----------
	handleRoute() {
		const route = (frappe.get_route && frappe.get_route()) || [];
		let subRoute = "";

		if (route[0] === "app" && route[1] === "items") {
			subRoute = route[2] ? decodeURIComponent(route[2]).trim() : "";
		} else if (route[0] === "items") {
			subRoute = route[1] ? decodeURIComponent(route[1]).trim() : "";
		}

		if (subRoute === "new") {
			this.resetWizard();
			this.gotoView("wizard", false);
		} else if (subRoute) {
			this.openItemDetailByCode(subRoute, false);
		} else {
			this.gotoView("list", false);
		}
		this.setActiveSidebar();
	}

	// ---------- view switching (list / wizard / detail) ----------
	gotoView(view, updateRoute = true) {
		this.currentView = view;
		const $c = this.$content;
		if (!$c || !$c.length) return;

		$c.find(".itm-view").removeClass("active");
		$c.find("#itmView-" + view).addClass("active");

		if (updateRoute) {
			if (view === "list") {
				frappe.set_route("items");
			} else if (view === "wizard") {
				frappe.set_route("items", "new");
			} else if (view === "detail" && this.currentItem) {
				frappe.set_route("items", this.currentItem.code);
			}
		}
	}

	bindPageActions() {
		const $c = this.$content;
		if (!$c || !$c.length) return;

		$c.find("#itmNewItemBtn").off("click").on("click", () => {
			this.resetWizard();
			this.gotoView("wizard", true);
		});
		$c.find("#itmOpenFrappeFormBtn").off("click").on("click", () => {
			frappe.new_doc("Item");
		});
		$c.find("#itmCancelWizardBtn").off("click").on("click", () => this.gotoView("list", true));
		$c.find("#itmBackToListBtn").off("click").on("click", () => this.gotoView("list", true));

		$c.find("#itmDuplicateBtn").off("click").on("click", () => {
			if (this.currentItem) {
				this.resetWizard();
				this.wizardData.name = (this.currentItem.name || "") + " (Copy)";
				this.wizardData.group = this.currentItem.group || "";
				this.wizardData.brand = this.currentItem.brand || "";
				this.wizardData.uom = this.currentItem.uom || "Nos";
				this.renderWizardPanel();
			} else {
				this.resetWizard();
			}
			this.gotoView("wizard", true);
		});

		let idFilterTimer;
		$c.find("#itmFilterId").off("input").on("input", () => {
			clearTimeout(idFilterTimer);
			idFilterTimer = setTimeout(() => this.loadItemsPage(1), 400);
		});

		$c.find("#itmFilterUom, #itmFilterDisabled").off("change").on("change", () => {
			this.loadItemsPage(1);
		});

		$c.find(".itm-chip").off("click").on("click", (e) => {
			const $chip = $(e.currentTarget);
			$c.find(".itm-chip").removeClass("active");
			$chip.addClass("active");
			this.statusChip = $chip.text().trim();
			this.loadItemsPage(1);
		});
	}

	async openItemDetailByCode(itemCode, updateRoute = true) {
		const existing = this.itemsData.find((i) => i.code === itemCode);
		if (existing) {
			await this.openItemDetail(existing, updateRoute);
		} else {
			try {
				const res = await frappe.call({
					method: "renewal_module.custom_module.page.items.items.get_item_details",
					args: { item_code: itemCode }
				});

				if (res.message && res.message.item) {
					const row = res.message.item;
					const itemObj = {
						code: row.item_code || row.name,
						name: row.item_name || row.name || "Untitled Item",
						group: row.item_group || "",
						brand: row.brand || "",
						uom: row.stock_uom || "",
						sales_uom: row.sales_uom || row.stock_uom || "",
						purchase_uom: row.purchase_uom || row.stock_uom || "",
						rate: this.formatRate(row.standard_rate),
						buying_rate: this.formatRate(row.valuation_rate || row.last_purchase_rate),
						stock: "—",
						status: row.disabled ? "out" : "active",
						renewal_option: row.renewal_option || "",
						tenure: row.tenure || "",
						years: row.years !== undefined && row.years !== null ? String(row.years) : "",
						months: row.months !== undefined && row.months !== null ? String(row.months) : "",
						valuation_method: row.valuation_method || "FIFO",
						warranty_period: row.warranty_period || "",
						safety_stock: row.safety_stock || 0,
						tax_rate: row.tax_rate || "",
						gst_hsn_code: row.gst_hsn_code || "",
						description: row.description || "",
						creation: row.creation || "",
						icon: "ti-box",
						_raw: row,
					};
					await this.openItemDetail(itemObj, updateRoute);
				} else {
					this.gotoView("list", true);
				}
			} catch (e) {
				console.error("Item not found:", itemCode, e);
				this.gotoView("list", true);
			}
		}
	}

	async openItemDetail(item, updateRoute = true) {
		this.currentItem = item;
		const $c = this.$content;
		if (!$c || !$c.length) return;

		$c.find("#itmDetailIcon").attr("class", "ti " + (item.icon || "ti-box"));
		$c.find("#itmDetailName").text(item.name);
		$c.find("#itmDetailCodeLine").html(`${item.code} &nbsp;•&nbsp; ${item.group || "No Group"} &nbsp;•&nbsp; ${item.uom || "Nos"}`);

		// Populate basic fields in Overview
		$c.find("#itmTab-overview .itm-kv-grid").html(`
			<div><span class="k">Item Code</span><span class="v" id="itmDetCode" data-field="item_code">${item.code}</span></div>
			<div><span class="k">Item Name</span><span class="v" id="itmDetName" data-field="item_name">${item.name}</span></div>
			<div><span class="k">Item Group</span><span class="v" id="itmDetGroup" data-field="item_group">${item.group || "—"}</span></div>
			<div><span class="k">Brand</span><span class="v" id="itmDetBrand" data-field="brand">${item.brand || "—"}</span></div>
			<div><span class="k">Stock UOM</span><span class="v" id="itmDetUom" data-field="stock_uom">${item.uom || "—"}</span></div>
			<div><span class="k">Sales UOM</span><span class="v" id="itmDetSalesUom" data-field="sales_uom">${item.sales_uom || item.uom || "—"}</span></div>
			<div><span class="k">HSN/SAC Code</span><span class="v" id="itmDetHsn" data-field="gst_hsn_code">${item.gst_hsn_code || "—"}</span></div>
			<div><span class="k">Tax Rate</span><span class="v" id="itmDetTax" data-field="tax_rate">${item.tax_rate ? item.tax_rate + "%" : "18%"}</span></div>
			<div><span class="k">Valuation Method</span><span class="v" id="itmDetValuation" data-field="valuation_method">${item.valuation_method || "FIFO"}</span></div>
			<div><span class="k">Warranty Period</span><span class="v" id="itmDetWarranty" data-field="warranty_period">${item.warranty_period || "—"}</span></div>
			<div><span class="k">Created On</span><span class="v">${item.creation ? item.creation.split(' ')[0] : "—"}</span></div>
		`);

		if (item.description) {
			$c.find("#itmTab-overview .itm-desc-block").text(item.description);
		}

		// Populate Tenure fields
		$c.find("#itmDetailRenewalOption").text(item.renewal_option || "—").attr("data-field", "renewal_option");
		$c.find("#itmDetailTenure").text(item.tenure || "—").attr("data-field", "tenure");
		$c.find("#itmDetailYears").text(item.years !== undefined && item.years !== "" ? item.years : "—").attr("data-field", "years");
		$c.find("#itmDetailMonths").text(item.months !== undefined && item.months !== "" ? item.months : "—").attr("data-field", "months");

		this.gotoView("detail", updateRoute);

		// Fetch extended warehouse and price list details from backend
		try {
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.items.items.get_item_details",
				args: { item_code: item.code }
			});

			if (res.message) {
				const { item: fullItem, warehouses, prices } = res.message;
				this.currentItem._full = fullItem;

				// Update stats
				$c.find(".itm-stat:nth-child(1) .val").text(this.formatRate(fullItem.standard_rate));
				$c.find(".itm-stat:nth-child(2) .val").text(this.formatRate(fullItem.valuation_rate || fullItem.last_purchase_rate));

				const totalQty = (warehouses || []).reduce((acc, w) => acc + (w.actual_qty || 0), 0);
				$c.find(".itm-stat:nth-child(3) .val").text(`${totalQty} ${fullItem.stock_uom || "Nos"}`);

				if (fullItem.safety_stock) {
					$c.find(".itm-stat:nth-child(4) .val").text(`${fullItem.safety_stock} ${fullItem.stock_uom || "Nos"}`);
				}

				// Render inventory table
				if (warehouses && warehouses.length) {
					$c.find("#itmTab-inventory table tbody").html(
						warehouses.map(w => `<tr><td>${w.warehouse}</td><td>${w.actual_qty}</td><td>${w.reserved_qty}</td><td>—</td></tr>`).join("")
					);
				} else {
					$c.find("#itmTab-inventory table tbody").html(`<tr><td colspan="4" class="text-center">No warehouse stock recorded.</td></tr>`);
				}

				// Render prices table
				if (prices && prices.length) {
					$c.find("#itmTab-pricing table tbody").html(
						prices.map(p => `<tr><td>${p.price_list}</td><td>${this.formatRate(p.price_list_rate)}</td><td>${p.currency || "INR"}</td><td>${p.valid_from || "—"}</td></tr>`).join("")
					);
				} else {
					$c.find("#itmTab-pricing table tbody").html(`<tr><td colspan="4" class="text-center">No price list entries found.</td></tr>`);
				}
			}
		} catch (e) {
			console.error("Failed to load item detail details:", e);
		}
	}

	// ---------- detail view tabs ----------
	bindDetailTabs() {
		const $c = this.$content;
		if (!$c || !$c.length) return;

		$c.find("#itmDetailTabs .itm-tab").off("click").on("click", (e) => {
			const key = $(e.currentTarget).data("tab");
			$c.find("#itmDetailTabs .itm-tab").removeClass("active");
			$(e.currentTarget).addClass("active");
			$c.find(".itm-tab-panel").removeClass("active");
			$c.find("#itmTab-" + key).addClass("active");
		});
	}

	renderItemsList() {
		const $c = this.$content;
		if (!$c || !$c.length) return;

		const $body = $c.find("#itmTableBody");
		if (!$body.length) return;

		if (!this.itemsData.length) {
			$body.html("<tr><td colspan=8 class='text-center' style='padding:30px;color:var(--itm-ink-soft);'>No items found matching the selected filters.</td></tr>");
			this.renderPager();
			this.bindPager();
			return;
		}

		$body.html(
			this.itemsData
				.map((it, idx) => {
					const [cls, label] = ITEMS_STATUS_BADGE[it.status] || ["active", "Active"];
					return `<tr data-idx="${idx}">
						<td class="itm-no-nav"><input type="checkbox"></td>
						<td><div class="itm-cell-item">
							<div class="itm-thumb"><i class="ti ${it.icon}"></i></div>
							<div class="itm-code-name"><div class="itm-code">${it.code}</div><div class="itm-name">${it.name}</div></div>
						</div></td>
						<td>${it.group || "—"}</td>
						<td>${it.uom || "—"}</td>
						<td>${it.rate}</td>
						<td>${it.stock}</td>
						<td><span class="itm-badge ${cls}"><i class="ti ti-circle-filled" style="font-size:7px"></i>${label}</span></td>
						<td class="itm-no-nav"><div class="itm-row-actions">
							<div class="itm-icon-btn itm-view-item" title="View"><i class="ti ti-eye"></i></div>
							<div class="itm-icon-btn itm-edit-item" title="Edit"><i class="ti ti-pencil"></i></div>
						</div></td>
					</tr>`;
				})
				.join("")
		);

		$body.find("tr").off("click").on("click", (e) => {
			if ($(e.target).closest(".itm-no-nav").length) return;
			this.openItemDetail(this.itemsData[$(e.currentTarget).data("idx")], true);
		});
		$body.find(".itm-view-item").off("click").on("click", (e) => {
			const idx = $(e.currentTarget).closest("tr").data("idx");
			this.openItemDetail(this.itemsData[idx], true);
		});
		$body.find(".itm-edit-item").off("click").on("click", (e) => {
			const idx = $(e.currentTarget).closest("tr").data("idx");
			const item = this.itemsData[idx];
			this.openItemDetail(item, true);
			setTimeout(() => this.enterDetailEditMode(), 100);
		});

		this.renderPager();
		this.bindPager();
	}

	async loadItemsPage(page) {
		await this.fetchItemsData(page);
		this.renderItemsList();
	}

	renderPager() {
		const $c = this.$content;
		if (!$c || !$c.length) return;

		const $footer = $c.find(".itm-table-foot");
		const $info = $footer.find("#itmPagerInfo");
		const $pages = $footer.find("#itmPagerPages");
		const $prev = $footer.find("#itmPagerPrev");
		const $next = $footer.find("#itmPagerNext");

		const start = this.itemsTotal === 0 ? 0 : (this.itemsPage - 1) * this.itemsPageLength + 1;
		const end = Math.min(this.itemsTotal, this.itemsPage * this.itemsPageLength);
		$info.text(`Showing ${start}–${end} of ${this.itemsTotal} items`);

		$pages.empty();
		const visiblePages = Math.min(this.itemsTotalPages, 5);
		let firstPage = Math.max(1, this.itemsPage - Math.floor(visiblePages / 2));
		if (firstPage + visiblePages - 1 > this.itemsTotalPages) {
			firstPage = Math.max(1, this.itemsTotalPages - visiblePages + 1);
		}

		for (let i = firstPage; i < firstPage + visiblePages; i++) {
			const activeClass = i === this.itemsPage ? "active" : "";
			$pages.append(`<button class="itm-pager-btn ${activeClass}" data-page="${i}" type="button">${i}</button>`);
		}

		$prev.prop("disabled", this.itemsPage <= 1);
		$next.prop("disabled", this.itemsPage >= this.itemsTotalPages);
	}

	bindPager() {
		const $c = this.$content;
		if (!$c || !$c.length) return;

		const $footer = $c.find(".itm-table-foot");
		$footer.off("click", "#itmPagerPrev, #itmPagerNext, .itm-pager-btn");
		$footer.on("click", "#itmPagerPrev", async () => {
			if (this.itemsPage <= 1) return;
			await this.loadItemsPage(this.itemsPage - 1);
		});
		$footer.on("click", "#itmPagerNext", async () => {
			if (this.itemsPage >= this.itemsTotalPages) return;
			await this.loadItemsPage(this.itemsPage + 1);
		});
		$footer.on("click", ".itm-pager-btn", async (e) => {
			const page = Number($(e.currentTarget).data("page"));
			if (!page || page === this.itemsPage) return;
			await this.loadItemsPage(page);
		});
	}

	// ---------- create-item wizard ----------
	initWizard() {
		this.wizardSteps = [
			{ key: "basic", label: "Basic Info" },
			{ key: "classify", label: "Classification" },
			{ key: "pricing", label: "Pricing & Tax" },
			{ key: "inventory", label: "Inventory" },
			{ key: "tenure", label: "Item Tenure" },
			{ key: "variants", label: "Variants" },
			{ key: "review", label: "Review" },
		];
		this.resetWizard();
	}

	resetWizard() {
		this.wizardCurrent = 0;
		const defaultUom = (Array.isArray(this.cachedUoms) && this.cachedUoms.length)
			? (this.cachedUoms.includes("Nos") ? "Nos" : this.cachedUoms[0])
			: "Nos";

		this.wizardData = {
			name: "", code: "", group: "", brand: "", description: "",
			uom: defaultUom, sales_uom: defaultUom, purchase_uom: defaultUom, rate: "", buying_rate: "",
			stock: true, is_sales_item: true, is_purchase_item: true,
			reorder: "", hasVariants: false,
			renewalOption: "", tenure: "", years: "0", months: "0",
			valuation_method: "", warranty_period: "", safety_stock: "", tax_rate: "", gst_hsn_code: ""
		};
		this.renderStepper();
		this.renderWizardPanel();
	}

	renderStepper() {
		const $c = this.$content;
		if (!$c || !$c.length) return;

		const $stepper = $c.find("#itmStepper");
		$stepper.html(
			this.wizardSteps.map((s, i) => `
				<div class="itm-step ${i < this.wizardCurrent ? "done" : ""} ${i === this.wizardCurrent ? "active" : ""}">
					<div class="itm-step-dot">${i < this.wizardCurrent ? '<i class="ti ti-check"></i>' : i + 1}</div>
					<div class="itm-step-label">${s.label}</div>
				</div>`).join("")
		);
	}

	renderWizardPanel() {
		const $c = this.$content;
		if (!$c || !$c.length) return;

		const $host = $c.find("#itmPanelHost");
		const key = this.wizardSteps[this.wizardCurrent].key;
		const d = this.wizardData;
		let html = "";

		const groupOpts = (Array.isArray(this.cachedGroups) ? this.cachedGroups : []).map(g => `<option value="${g}" ${d.group === g ? 'selected' : ''}>${g}</option>`).join("");
		const brandOpts = (Array.isArray(this.cachedBrands) ? this.cachedBrands : []).map(b => `<option value="${b}" ${d.brand === b ? 'selected' : ''}>${b}</option>`).join("");
		const uomOpts = (Array.isArray(this.cachedUoms) ? this.cachedUoms : []).map(u => `<option value="${u}" ${d.uom === u ? 'selected' : ''}>${u}</option>`).join("");

		const hsnCodes = Array.isArray(this.cachedHsnCodes) ? this.cachedHsnCodes : [];
		const hsnOpts = hsnCodes.map(h => {
			const code = typeof h === "object" ? (h.hsn_code || h.name) : h;
			const desc = typeof h === "object" ? (h.description || code) : code;
			const fullText = `${code} - ${desc}`;
			let displayText = fullText;
			if (displayText.length > 55) {
				displayText = displayText.substring(0, 52) + "...";
			}
			const name = typeof h === "object" ? h.name : h;
			return `<option value="${name}" title="${fullText}" ${d.gst_hsn_code === name ? 'selected' : ''}>${displayText}</option>`;
		}).join("");

		if (key === "basic") {
			html = `<h3>Basic Info</h3><p class="itm-sub">Item identity matching Item DocType</p>
			<div class="itm-form-grid">
				<div class="itm-field full"><label>Upload Image</label>
					<div class="itm-upload"><i class="ti ti-cloud-upload"></i>Drag & drop or click to upload item image</div></div>
				<div class="itm-field"><label>Item Name</label><input id="itmF_name" placeholder="e.g. 24-Port Managed Gigabit Switch" value="${d.name || ''}"></div>
				<div class="itm-field"><label>Item Code <span style="color:#e0455a">*</span></label><input id="itmF_code" placeholder="e.g. ITM-NET-2481" value="${d.code || ''}"></div>
				<div class="itm-field full"><label>Description</label><textarea id="itmF_desc" rows="3" placeholder="Short description shown on quotes and orders">${d.description || ''}</textarea></div>
			</div>`;
		} else if (key === "classify") {
			html = `<h3>Classification</h3><p class="itm-sub">Group, brand, and UOM settings</p>
			<div class="itm-form-grid">
				<div class="itm-field"><label>Item Group <span style="color:#e0455a">*</span></label>
					<select id="itmF_group"><option value="">Select Group</option>${groupOpts}</select></div>
				<div class="itm-field"><label>Brand</label>
					<select id="itmF_brand"><option value="">Select Brand</option>${brandOpts}</select></div>
				<div class="itm-field"><label>Stock UOM <span style="color:#e0455a">*</span></label>
					<select id="itmF_uom"><option value="">Select UOM</option>${uomOpts}</select></div>
				<div class="itm-field"><label>Sales UOM</label>
					<select id="itmF_sales_uom"><option value="">Select UOM</option>${uomOpts}</select></div>
				<div class="itm-field full"><div class="itm-toggle-row">
					<div><div class="t">Is Sales Item</div><div class="d">Available in quotes and sales orders</div></div>
					<label class="itm-switch"><input id="itmF_is_sales_item" type="checkbox" ${d.is_sales_item ? 'checked' : ''}><span class="slider"></span></label></div></div>
				<div class="itm-field full"><div class="itm-toggle-row">
					<div><div class="t">Is Purchase Item</div><div class="d">Available in purchase orders</div></div>
					<label class="itm-switch"><input id="itmF_is_purchase_item" type="checkbox" ${d.is_purchase_item ? 'checked' : ''}><span class="slider"></span></label></div></div>
			</div>`;
		} else if (key === "pricing") {
			html = `<h3>Pricing & Tax</h3><p class="itm-sub">Rates, HSN/SAC code, and tax settings</p>
			<div class="itm-form-grid">
				<div class="itm-field"><label>Standard Selling Rate (₹) <span style="color:#e0455a">*</span></label><input id="itmF_rate" type="number" step="0.01" placeholder="0.00" value="${d.rate || ''}"></div>
				<div class="itm-field"><label>Valuation / Buying Rate (₹)</label><input id="itmF_buying_rate" type="number" step="0.01" placeholder="0.00" value="${d.buying_rate || ''}"></div>
				<div class="itm-field"><label>HSN/SAC Code <span style="color:#e0455a">*</span></label>
					<select id="itmF_gst_hsn_code">
						<option value="">Select HSN/SAC Code</option>
						${hsnOpts}
					</select></div>
				<div class="itm-field"><label>Tax Rate (%) <span style="color:#e0455a">*</span></label>
					<select id="itmF_tax_rate">
						<option value="">Select Tax Rate</option>
						<option value="18" ${String(d.tax_rate) === "18" ? "selected" : ""}>18%</option>
						<option value="12" ${String(d.tax_rate) === "12" ? "selected" : ""}>12%</option>
						<option value="5" ${String(d.tax_rate) === "5" ? "selected" : ""}>5%</option>
						<option value="0" ${String(d.tax_rate) === "0" ? "selected" : ""}>0% / Exempt</option>
					</select></div>
				<div class="itm-field full"><label>Warranty Period</label><input id="itmF_warranty_period" placeholder="e.g. 24 Months" value="${d.warranty_period || ''}"></div>
			</div>`;
		} else if (key === "inventory") {
			html = `<h3>Inventory</h3><p class="itm-sub">Stock tracking and valuation method</p>
			<div class="itm-form-grid">
				<div class="itm-field full"><div class="itm-toggle-row">
					<div><div class="t">Maintain Stock</div><div class="d">Track inventory quantity for this item</div></div>
					<label class="itm-switch"><input id="itmF_stock" type="checkbox" ${d.stock ? 'checked' : ''}><span class="slider"></span></label></div></div>
				<div class="itm-field"><label>Valuation Method <span style="color:#e0455a">*</span></label>
					<select id="itmF_valuation_method">
						<option value="">Select Valuation Method</option>
						<option value="FIFO" ${d.valuation_method === "FIFO" ? "selected" : ""}>FIFO</option>
						<option value="Moving Average" ${d.valuation_method === "Moving Average" ? "selected" : ""}>Moving Average</option>
						<option value="LIFO" ${d.valuation_method === "LIFO" ? "selected" : ""}>LIFO</option>
					</select></div>
				<div class="itm-field"><label>Safety Stock</label><input id="itmF_safety_stock" type="number" placeholder="e.g. 10" value="${d.safety_stock || ''}"></div>
			</div>`;
		} else if (key === "tenure") {
			const yearOpts = [0, 1, 2, 3, 4, 5];
			const monthOpts = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
			html = `<h3>Item Tenure</h3><p class="itm-sub">Item tenure and renewal options</p>
			<div class="itm-form-grid">
				<div class="itm-field"><label>Renewal Option <span style="color:#e0455a">*</span></label>
					<select id="itmF_renewalOption">
						<option value="">Select Renewal Option</option>
						<option value="Yes" ${d.renewalOption === "Yes" ? "selected" : ""}>Yes</option>
						<option value="No" ${d.renewalOption === "No" ? "selected" : ""}>No</option>
						<option value="Pay Per Use" ${d.renewalOption === "Pay Per Use" ? "selected" : ""}>Pay Per Use</option>
					</select></div>
				<div class="itm-field"><label>Tenure <span style="color:#e0455a">*</span></label>
					<select id="itmF_tenure">
						<option value="">Select Tenure</option>
						<option value="Years" ${d.tenure === "Years" ? "selected" : ""}>Years</option>
						<option value="Months" ${d.tenure === "Months" ? "selected" : ""}>Months</option>
					</select></div>
				<div class="itm-field"><label>Years</label>
					<select id="itmF_years">${yearOpts.map((y) => `<option ${String(y) === String(d.years) ? "selected" : ""}>${y}</option>`).join("")}</select></div>
				<div class="itm-field"><label>Months</label>
					<select id="itmF_months">${monthOpts.map((m) => `<option ${String(m) === String(d.months) ? "selected" : ""}>${m}</option>`).join("")}</select></div>
			</div>`;
		} else if (key === "variants") {
			html = `<h3>Variants</h3><p class="itm-sub">Optional — add attributes if this item comes in multiple versions</p>
			<div class="itm-toggle-row" style="margin-bottom:18px;">
				<div><div class="t">Has Variants</div><div class="d">e.g. PoE / non-PoE, different port counts</div></div>
				<label class="itm-switch"><input id="itmF_hasVariants" type="checkbox" ${d.hasVariants ? 'checked' : ''}><span class="slider"></span></label></div>
			<div id="itmAttrList">
				<div class="itm-variant-attr"><input placeholder="Attribute name, e.g. PoE Support"><input placeholder="Values, comma separated, e.g. Yes, No"><div class="itm-icon-btn itm-remove-attr"><i class="ti ti-trash"></i></div></div>
			</div>
			<button class="itm-add-attr" id="itmAddAttrBtn" type="button"><i class="ti ti-plus"></i> Add Attribute</button>`;
		} else if (key === "review") {
			html = `<h3>Review & Create</h3><p class="itm-sub">Confirm details before creating the item</p>
			<div class="itm-review-grid">
				<div class="itm-review-item"><span>Item Name</span><span>${d.name || "—"}</span></div>
				<div class="itm-review-item"><span>Item Code</span><span>${d.code || "Auto-generated"}</span></div>
				<div class="itm-review-item"><span>Item Group</span><span>${d.group || "—"}</span></div>
				<div class="itm-review-item"><span>Stock UOM</span><span>${d.uom || "—"}</span></div>
				<div class="itm-review-item"><span>HSN/SAC Code</span><span>${d.gst_hsn_code || "Auto default"}</span></div>
				<div class="itm-review-item"><span>Selling Rate</span><span>${d.rate ? "₹" + d.rate : "—"}</span></div>
				<div class="itm-review-item"><span>Buying Rate</span><span>${d.buying_rate ? "₹" + d.buying_rate : "—"}</span></div>
				<div class="itm-review-item"><span>Tax Rate</span><span>${d.tax_rate ? d.tax_rate + "%" : "—"}</span></div>
				<div class="itm-review-item"><span>Maintain Stock</span><span>${d.stock ? "Yes" : "No"}</span></div>
				<div class="itm-review-item"><span>Renewal Option</span><span>${d.renewalOption || "—"}</span></div>
				<div class="itm-review-item"><span>Tenure</span><span>${d.tenure || "—"}</span></div>
				<div class="itm-review-item"><span>Brand</span><span>${d.brand || "—"}</span></div>
			</div>`;
		}

		// Footer action bar inside the step card
		const isFirst = this.wizardCurrent === 0;
		const isLast = this.wizardCurrent === this.wizardSteps.length - 1;
		const navHtml = `
			<div class="itm-wizard-nav" style="display:flex;justify-content:space-between;align-items:center;margin-top:28px;padding-top:18px;border-top:1px solid var(--itm-line);">
				<button class="itm-btn itm-btn-ghost" id="itmBackBtn" type="button" ${isFirst ? "disabled" : ""}><i class="ti ti-chevron-left"></i> Back</button>
				<button class="itm-btn itm-btn-primary" id="itmNextBtn" type="button">${isLast ? '<i class="ti ti-check"></i> Create Item' : 'Next <i class="ti ti-chevron-right"></i>'}</button>
			</div>`;

		$host.html(html + navHtml);
		this.bindWizardInputs();
		this.updatePreview();

		$host.find("#itmBackBtn").off("click").on("click", () => this.wizardStep(-1));
		$host.find("#itmNextBtn").off("click").on("click", () => this.wizardStep(1));
	}

	bindWizardInputs() {
		const $c = this.$content;
		if (!$c || !$c.length) return;
		const d = this.wizardData;

		const bind = (id, field, isCheckbox) => {
			const $el = $c.find("#" + id);
			if (!$el.length) return;
			$el.off("input change").on("input change", () => {
				d[field] = isCheckbox ? $el.prop("checked") : $el.val();
				this.updatePreview();
			});
		};

		bind("itmF_name", "name");
		bind("itmF_code", "code");
		bind("itmF_desc", "description");
		bind("itmF_group", "group");
		bind("itmF_brand", "brand");
		bind("itmF_uom", "uom");
		bind("itmF_sales_uom", "sales_uom");
		bind("itmF_is_sales_item", "is_sales_item", true);
		bind("itmF_is_purchase_item", "is_purchase_item", true);
		bind("itmF_rate", "rate");
		bind("itmF_buying_rate", "buying_rate");
		bind("itmF_gst_hsn_code", "gst_hsn_code");
		bind("itmF_tax_rate", "tax_rate");
		bind("itmF_warranty_period", "warranty_period");
		bind("itmF_stock", "stock", true);
		bind("itmF_valuation_method", "valuation_method");
		bind("itmF_safety_stock", "safety_stock");
		bind("itmF_renewalOption", "renewalOption");
		bind("itmF_tenure", "tenure");
		bind("itmF_years", "years");
		bind("itmF_months", "months");
		bind("itmF_hasVariants", "hasVariants", true);

		$c.find("#itmAddAttrBtn").off("click").on("click", () => {
			const row = $(`<div class="itm-variant-attr"><input placeholder="Attribute name"><input placeholder="Values, comma separated"><div class="itm-icon-btn itm-remove-attr"><i class="ti ti-trash"></i></div></div>`);
			$c.find("#itmAttrList").append(row);
		});
		$c.find("#itmAttrList").off("click", ".itm-remove-attr").on("click", ".itm-remove-attr", function () {
			$(this).closest(".itm-variant-attr").remove();
		});
	}

	updatePreview() {
		const $c = this.$content;
		if (!$c || !$c.length) return;

		const d = this.wizardData;
		$c.find("#itmPvName").text(d.name || "Untitled item");
		$c.find("#itmPvCode").text(d.code || "ITEM-CODE");
		$c.find("#itmPvGroup").text(d.group || "—");
		$c.find("#itmPvUom").text(d.uom || "—");
		$c.find("#itmPvRate").text(d.rate ? "₹" + d.rate : "—");
		$c.find("#itmPvStock").text(d.stock ? "Yes" : "No");
	}

	async wizardStep(dir) {
		if (dir > 0) {
			const currentKey = this.wizardSteps[this.wizardCurrent].key;
			if (currentKey === "basic") {
				if (!this.wizardData.code || !this.wizardData.code.trim()) {
					frappe.msgprint({ title: "Validation Error", message: "Please enter an Item Code.", indicator: "orange" });
					return;
				}
			} else if (currentKey === "classify") {
				if (!this.wizardData.group || !this.wizardData.group.trim()) {
					frappe.msgprint({ title: "Validation Error", message: "Please select an Item Group.", indicator: "orange" });
					return;
				}
				if (!this.wizardData.uom || !this.wizardData.uom.trim()) {
					frappe.msgprint({ title: "Validation Error", message: "Please select a Stock UOM.", indicator: "orange" });
					return;
				}
			} else if (currentKey === "pricing") {
				if (this.wizardData.rate === undefined || this.wizardData.rate === null || String(this.wizardData.rate).trim() === "") {
					frappe.msgprint({ title: "Validation Error", message: "Please enter Standard Selling Rate (₹).", indicator: "orange" });
					return;
				}
				if (!this.wizardData.gst_hsn_code || !this.wizardData.gst_hsn_code.trim()) {
					frappe.msgprint({ title: "Validation Error", message: "Please select an HSN/SAC Code.", indicator: "orange" });
					return;
				}
				if (!this.wizardData.tax_rate || !this.wizardData.tax_rate.trim()) {
					frappe.msgprint({ title: "Validation Error", message: "Please select a Tax Rate.", indicator: "orange" });
					return;
				}
			} else if (currentKey === "inventory") {
				if (!this.wizardData.valuation_method || !this.wizardData.valuation_method.trim()) {
					frappe.msgprint({ title: "Validation Error", message: "Please select a Valuation Method.", indicator: "orange" });
					return;
				}
			} else if (currentKey === "tenure") {
				if (!this.wizardData.renewalOption || !this.wizardData.renewalOption.trim()) {
					frappe.msgprint({ title: "Validation Error", message: "Please select a Renewal Option.", indicator: "orange" });
					return;
				}
				if (!this.wizardData.tenure || !this.wizardData.tenure.trim()) {
					frappe.msgprint({ title: "Validation Error", message: "Please select a Tenure.", indicator: "orange" });
					return;
				}
			}

			if (this.wizardCurrent === this.wizardSteps.length - 1) {
				if (!this.wizardData.code || !this.wizardData.code.trim()) {
					frappe.msgprint({ title: "Validation Error", message: "Item Code is missing.", indicator: "orange" });
					return;
				}
				if (!this.wizardData.group || !this.wizardData.group.trim()) {
					frappe.msgprint({ title: "Validation Error", message: "Item Group is missing.", indicator: "orange" });
					return;
				}
				if (!this.wizardData.uom || !this.wizardData.uom.trim()) {
					frappe.msgprint({ title: "Validation Error", message: "Stock UOM is missing.", indicator: "orange" });
					return;
				}
				if (this.wizardData.rate === undefined || this.wizardData.rate === null || String(this.wizardData.rate).trim() === "") {
					frappe.msgprint({ title: "Validation Error", message: "Standard Selling Rate (₹) is missing.", indicator: "orange" });
					return;
				}
				if (!this.wizardData.gst_hsn_code || !this.wizardData.gst_hsn_code.trim()) {
					frappe.msgprint({ title: "Validation Error", message: "HSN/SAC Code is missing.", indicator: "orange" });
					return;
				}
				if (!this.wizardData.tax_rate || !this.wizardData.tax_rate.trim()) {
					frappe.msgprint({ title: "Validation Error", message: "Tax Rate is missing.", indicator: "orange" });
					return;
				}
				if (!this.wizardData.valuation_method || !this.wizardData.valuation_method.trim()) {
					frappe.msgprint({ title: "Validation Error", message: "Valuation Method is missing.", indicator: "orange" });
					return;
				}
				if (!this.wizardData.renewalOption || !this.wizardData.renewalOption.trim()) {
					frappe.msgprint({ title: "Validation Error", message: "Renewal Option is missing.", indicator: "orange" });
					return;
				}
				if (!this.wizardData.tenure || !this.wizardData.tenure.trim()) {
					frappe.msgprint({ title: "Validation Error", message: "Tenure is missing.", indicator: "orange" });
					return;
				}

				try {
					const res = await frappe.call({
						method: "renewal_module.custom_module.page.items.items.create_item",
						args: { item_data: this.wizardData },
						freeze: true,
						freeze_message: "Creating Item..."
					});

					if (res.message && res.message.success) {
						frappe.show_alert({ message: `Item ${res.message.item_code} created successfully!`, indicator: "green" });
						this.resetWizard();
						this.gotoView("list", true);
						await this.loadItemsPage(1);
					}
				} catch (e) {
					console.error("Failed to create item:", e);
				}
				return;
			}
		}
		this.wizardCurrent = Math.max(0, Math.min(this.wizardSteps.length - 1, this.wizardCurrent + dir));
		this.renderStepper();
		this.renderWizardPanel();
	}

	// ---------- toolbar multiselect filters (Item Group, Brand) ----------
	async loadFilterOptions() {
		try {
			const [groups, brands, uoms, hsnCodes] = await Promise.all([
				frappe.db.get_list("Item Group", { fields: ["name"], limit_page_length: 0, order_by: "name asc" }),
				frappe.db.get_list("Brand", { fields: ["name"], limit_page_length: 0, order_by: "name asc" }),
				frappe.call({ method: "renewal_module.custom_module.page.items.items.get_uom_list" }),
				frappe.call({ method: "renewal_module.custom_module.page.items.items.get_hsn_code_list" })
			]);

			this.cachedGroups = (groups || []).map((g) => g.name);
			this.cachedBrands = (brands || []).map((b) => b.name);
			this.cachedUoms = ((uoms && uoms.message) || []).map(u => u.name);
			this.cachedHsnCodes = (hsnCodes && hsnCodes.message) || [];

			if (this.wizardData) {
				if (!this.wizardData.uom && this.cachedUoms.length) {
					this.wizardData.uom = this.cachedUoms.includes("Nos") ? "Nos" : this.cachedUoms[0];
					if (!this.wizardData.sales_uom) this.wizardData.sales_uom = this.wizardData.uom;
					if (!this.wizardData.purchase_uom) this.wizardData.purchase_uom = this.wizardData.uom;
				}
			}

			this.renderMultiselect("itmFilterGroup", this.cachedGroups, "group", "Item Groups");
			this.renderMultiselect("itmFilterBrand", this.cachedBrands, "brand", "Brands");

			const $c = this.$content;
			if ($c && $c.length) {
				const $uomSelect = $c.find("#itmFilterUom");
				if ($uomSelect.length) {
					$uomSelect.html('<option value="">All UOM</option>' + this.cachedUoms.map(u => `<option value="${u}">${u}</option>`).join(""));
				}
			}

			this.bindMultiselectToggles();
		} catch (e) {
			console.error("Error loading filter options:", e);
		}
	}

	renderMultiselect(containerId, options, stateKey, label) {
		const $c = this.$content;
		if (!$c || !$c.length) return;

		const $container = $c.find("#" + containerId);
		const $panel = $container.find(".itm-multiselect-panel");

		const optionsHtml = options
			.map(
				(opt) => `<label class="itm-multiselect-option">
					<input type="checkbox" value="${opt}" ${this.filterState[stateKey].includes(opt) ? "checked" : ""}> ${opt}
				</label>`
			)
			.join("") || `<div style="padding:8px;color:var(--itm-ink-soft);font-size:12.5px;">No options found</div>`;

		$panel.html(`
			<input type="text" class="itm-multiselect-search" placeholder="Search ${label.toLowerCase()}...">
			<div class="itm-multiselect-options">${optionsHtml}</div>
		`);

		$panel.find('input[type="checkbox"]').off("change").on("change", (e) => {
			const val = $(e.currentTarget).val();
			const checked = $(e.currentTarget).prop("checked");
			const state = this.filterState[stateKey];
			if (checked && !state.includes(val)) state.push(val);
			if (!checked) this.filterState[stateKey] = state.filter((v) => v !== val);
			this.updateMultiselectLabel(containerId, label);
			this.loadItemsPage(1);
		});

		$panel.find(".itm-multiselect-search").off("click").on("click", (e) => e.stopPropagation());
		$panel.find(".itm-multiselect-search").off("input").on("input", (e) => {
			const term = $(e.currentTarget).val().trim().toLowerCase();
			$panel.find(".itm-multiselect-option").each((i, el) => {
				const val = $(el).find("input").val().toLowerCase();
				$(el).toggle(val.includes(term));
			});
		});

		this.updateMultiselectLabel(containerId, label);
	}

	updateMultiselectLabel(containerId, label) {
		const $c = this.$content;
		if (!$c || !$c.length) return;

		const stateKey = containerId === "itmFilterGroup" ? "group" : "brand";
		const selected = this.filterState[stateKey];
		const $btn = $c.find("#" + containerId + " .itm-multiselect-btn");
		const text = selected.length ? `${selected.length} ${label} selected` : `All ${label}`;
		$btn.html(`${text} <i class="ti ti-chevron-down"></i>`);
	}

	bindMultiselectToggles() {
		const $c = this.$content;
		if (!$c || !$c.length) return;

		$c.find(".itm-multiselect-btn").off("click").on("click", (e) => {
			e.stopPropagation();
			const $ms = $(e.currentTarget).closest(".itm-multiselect");
			const wasOpen = $ms.hasClass("open");
			$c.find(".itm-multiselect").removeClass("open");
			if (!wasOpen) $ms.addClass("open");
		});
		$(document).off("click.itmMultiselectClose").on("click.itmMultiselectClose", () => {
			if ($c && $c.length) {
				$c.find(".itm-multiselect").removeClass("open");
			}
		});
	}

	// ---------- detail view: inline edit toggle ----------
	bindDetailEdit() {
		const $c = this.$content;
		if (!$c || !$c.length) return;

		$c.find("#itmEditDetailBtn").off("click").on("click", () => this.enterDetailEditMode());
		$c.find("#itmCancelDetailBtn").off("click").on("click", () => this.exitDetailEditMode(false));
		$c.find("#itmSaveDetailBtn").off("click").on("click", () => this.exitDetailEditMode(true));
	}

	enterDetailEditMode() {
		const $c = this.$content;
		if (!$c || !$c.length) return;

		$c.find("#itmTab-overview .itm-kv-grid .v[data-field]").each((i, el) => {
			const $el = $(el);
			if ($el.find("input, select").length) return;
			const field = $el.attr("data-field");
			const val = $el.text().trim();
			$el.attr("data-original", val);

			if (field === "renewal_option") {
				$el.html(`<select class="itm-inline-edit" style="padding:3px;">
					<option value="Yes" ${val === "Yes" ? "selected" : ""}>Yes</option>
					<option value="No" ${val === "No" ? "selected" : ""}>No</option>
					<option value="Pay Per Use" ${val === "Pay Per Use" ? "selected" : ""}>Pay Per Use</option>
				</select>`);
			} else if (field === "tenure") {
				$el.html(`<select class="itm-inline-edit" style="padding:3px;">
					<option value="Years" ${val === "Years" ? "selected" : ""}>Years</option>
					<option value="Months" ${val === "Months" ? "selected" : ""}>Months</option>
				</select>`);
			} else if (field === "valuation_method") {
				$el.html(`<select class="itm-inline-edit" style="padding:3px;">
					<option value="FIFO" ${val === "FIFO" ? "selected" : ""}>FIFO</option>
					<option value="Moving Average" ${val === "Moving Average" ? "selected" : ""}>Moving Average</option>
					<option value="LIFO" ${val === "LIFO" ? "selected" : ""}>LIFO</option>
				</select>`);
			} else if (field === "gst_hsn_code") {
				const hsnOpts = (this.cachedHsnCodes || []).map(h => `<option value="${h.name}" ${val === h.name || val === h.hsn_code ? "selected" : ""}>${h.hsn_code}</option>`).join("");
				$el.html(`<select class="itm-inline-edit" style="padding:3px;"><option value="">Select HSN</option>${hsnOpts}</select>`);
			} else {
				$el.html(`<input type="text" class="itm-inline-edit" value="${val === "—" ? "" : val}">`);
			}
		});

		$c.find("#itmEditDetailBtn").hide();
		$c.find("#itmSaveDetailBtn, #itmCancelDetailBtn").show();
	}

	async exitDetailEditMode(save) {
		const $c = this.$content;
		if (!$c || !$c.length) return;

		const updatedData = {};

		if (save && this.currentItem) {
			$c.find("#itmTab-overview .v[data-field]").each((i, el) => {
				const $el = $(el);
				const field = $el.attr("data-field");
				const $input = $el.find("input, select");
				if ($input.length && field) {
					updatedData[field] = $input.val();
				}
			});

			try {
				const res = await frappe.call({
					method: "renewal_module.custom_module.page.items.items.update_item",
					args: {
						item_code: this.currentItem.code,
						item_data: updatedData
					},
					freeze: true,
					freeze_message: "Saving Changes..."
				});

				if (res.message && res.message.success) {
					frappe.show_alert({ message: "Item details updated successfully!", indicator: "green" });
				}
			} catch (e) {
				console.error("Failed to update item details:", e);
			}
		}

		$c.find("#itmTab-overview .v[data-field]").each((i, el) => {
			const $el = $(el);
			const $input = $el.find("input, select");
			const value = save && $input.length ? $input.val() : $el.attr("data-original");
			$el.text(value || "—");
			$el.removeAttr("data-original");
		});

		$c.find("#itmSaveDetailBtn, #itmCancelDetailBtn").hide();
		$c.find("#itmEditDetailBtn").show();

		if (save) {
			await this.openItemDetailByCode(this.currentItem.code, false);
			await this.loadItemsPage(this.itemsPage);
		}
	}

	setActiveSidebar() {
		const route = frappe.get_route();
		const baseRoute = route[0]; // "items"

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
}