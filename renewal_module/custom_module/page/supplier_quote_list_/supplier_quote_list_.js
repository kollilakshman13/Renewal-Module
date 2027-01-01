// ---------------------------------------------------------------------------
// Shared rich-text description editor (Frappe Text Editor / Quill + tables).
// rmMountDescEditor($parent, html, { readOnly, onChange(html, text) })
//   -> { control, get(), set(html), text(), focus() }
// ---------------------------------------------------------------------------
if (!window.rmMountDescEditor) {
	window.rmDescToEditorHtml = function (str) {
		if (!str) return "";
		const s = String(str);
		if (/<[a-z][\s\S]*>/i.test(s)) return s; // already HTML
		return s.split(/\n/).map((l) => `<p>${frappe.utils.escape_html(l) || "<br>"}</p>`).join("");
	};
	window.rmMountDescEditor = function ($parent, value, opts) {
		opts = opts || {};
		$parent = $($parent).empty().addClass("rm-rte-host");
		const control = frappe.ui.form.make_control({
			parent: $parent[0],
			df: {
				fieldtype: "Text Editor",
				fieldname: "rm_item_description",
				placeholder: opts.placeholder || __("Item description…"),
				get_toolbar_options: () => [
					[{ header: [1, 2, 3, false] }],
					["bold", "italic", "underline", "strike"],
					[{ color: [] }, { background: [] }],
					[{ list: "ordered" }, { list: "bullet" }],
					[{ align: [] }],
					[{ indent: "-1" }, { indent: "+1" }],
					["blockquote", "link"],
					[{ table: ["insert-table", "insert-row-above", "insert-row-below", "insert-column-right", "insert-column-left", "delete-row", "delete-column", "delete-table"] }],
					["clean"],
				],
			},
			only_input: true,
			render_input: true,
		});
		const quill = () => control.quill;
		const text = () => (quill() ? quill().getText().replace(/\n$/, "") : $("<div>").html(control.get_value() || "").text());
		const get = () => {
			const html = (quill() ? control.get_input_value() : control.get_value()) || "";
			if (!text().trim() && !/<(table|img)\b/i.test(html)) return ""; // empty editor -> blank
			return html;
		};
		const set = (html) => control.set_value(window.rmDescToEditorHtml(html));
		set(value);
		if (opts.readOnly) {
			if (quill()) quill().enable(false);
			$parent.addClass("rm-rte-readonly");
		}
		if (quill() && opts.onChange) quill().on("text-change", () => opts.onChange(get(), text()));
		const focus = () => setTimeout(() => quill() && !opts.readOnly && quill().focus(), 50);
		return { control, get, set, text, focus };
	};
}

/**
 * Supplier Quotation Page Controller
 * Route: supplier-quote-list-
 */

frappe.pages['supplier-quote-list-'].on_page_load = function (wrapper) {
	frappe.supplier_quote_list_page = new supplierquotelistpage(wrapper);
};

frappe.pages['supplier-quote-list-'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "supplier-quote-list-");
	ensuresupplierquotelistAssets();
	bindsupplierquotelistModalCloseHandlers();
	bindsupplierquotelistRouterHandler();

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
			if (!frappe.supplier_quote_list_page || frappe.supplier_quote_list_page.wrapper !== pageWrapper) {
				frappe.supplier_quote_list_page = new supplierquotelistpage(pageWrapper);
			}
			frappe.supplier_quote_list_page.render();
		});
	});
};

function ensuresupplierquotelistAssets() {
	if (!document.querySelector('link[data-supplier-quote-list-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
		link.setAttribute("data-supplier-quote-list-fonts", "1");
		document.head.appendChild(link);
	}
}

function hideSqlvBsModal($modal, dialogObj) {
	if (dialogObj && typeof dialogObj.hide === "function") {
		try {
			dialogObj.hide();
		} catch (err) {
			/* ignore */
		}
	}
	if ($modal && $modal.length) {
		const el = $modal[0];
		if (window.cur_dialog && window.cur_dialog.$wrapper && window.cur_dialog.$wrapper[0] === el && typeof window.cur_dialog.hide === "function") {
			try {
				window.cur_dialog.hide();
			} catch (err) {
				/* ignore */
			}
		}
		if (window.bootstrap && window.bootstrap.Modal) {
			try {
				const inst = window.bootstrap.Modal.getInstance(el) ||
					(typeof window.bootstrap.Modal.getOrCreateInstance === "function" ? window.bootstrap.Modal.getOrCreateInstance(el) : null);
				if (inst && typeof inst.hide === "function") {
					inst.hide();
				}
			} catch (err) {
				/* ignore */
			}
		}
		if ($modal.modal) {
			try {
				$modal.modal("hide");
			} catch (err) {
				/* ignore */
			}
		}
		$modal.removeClass("show in").hide().trigger("hide.bs.modal").trigger("hidden.bs.modal");
	}
	if (!$(".modal.show:visible, .modal:visible").length) {
		$(".modal-backdrop").remove();
		$("body").removeClass("modal-open").css("padding-right", "");
	}
	if (frappe.supplier_quote_list_page) {
		frappe.supplier_quote_list_page._recPromptOpen = false;
	}
}

let supplierquotelistModalCloseHandlersBound = false;
function bindsupplierquotelistModalCloseHandlers() {
	if (supplierquotelistModalCloseHandlersBound) return;
	supplierquotelistModalCloseHandlersBound = true;

	$(document)
		.off("click.sqlvMsgprintClose")
		.on("click.sqlvMsgprintClose", ".msgprint-dialog .btn-modal-close, .msgprint-dialog .modal-header .close, .msgprint-dialog .btn-close, .msgprint-dialog [data-dismiss='modal'], .msgprint-dialog [data-bs-dismiss='modal']", function (e) {
			e.preventDefault();
			e.stopPropagation();
			if (frappe.msg_dialog && typeof frappe.msg_dialog.hide === "function") {
				hideSqlvBsModal(frappe.msg_dialog.$wrapper, frappe.msg_dialog);
				return;
			}
			const $dialog = $(this).closest(".msgprint-dialog");
			hideSqlvBsModal($dialog);
		});

	$(document)
		.off("click.sqlvModalClose")
		.on("click.sqlvModalClose", ".modal .btn-modal-close, .modal .modal-header .close, .modal .btn-close, .modal [data-dismiss='modal'], .modal [data-bs-dismiss='modal']", function (e) {
			e.preventDefault();
			e.stopPropagation();
			const $modal = $(this).closest(".modal");
			hideSqlvBsModal($modal);
		});

	$(document).on("click.sqlvGlobal", function (e) {
		if (!$(e.target).closest(".sqlv-fb, .sqlv-pop").length) {
			if (frappe.supplier_quote_list_page && frappe.supplier_quote_list_page.closePopups) {
				frappe.supplier_quote_list_page.closePopups(true);
			} else {
				$(".sqlv-pop").remove();
			}
		}
		if (!$(e.target).closest(".sqlv-autocomplete-wrap, .sqlv-dropdown-menu").length) {
			$(".sqlv-dropdown-menu").hide();
		}
	});

	document.addEventListener("keydown", function (event) {
		if (event.key === "Escape") {
			const $visibleModal = $(".modal.show:visible, .modal:visible").last();
			if ($visibleModal.length) {
				hideSqlvBsModal($visibleModal);
			}
			if (frappe.supplier_quote_list_page && frappe.supplier_quote_list_page.closePopups) {
				frappe.supplier_quote_list_page.closePopups(false);
			} else {
				$(".sqlv-pop").remove();
			}
			$(".sqlv-dropdown-menu").hide();
		}
	}, true);
}

let supplierquotelistRouterBound = false;
function bindsupplierquotelistRouterHandler() {
	if (supplierquotelistRouterBound) return;
	supplierquotelistRouterBound = true;

	if (frappe.router && frappe.router.on) {
		frappe.router.on("change", () => {
			const route = frappe.get_route();
			if (route && route[0] === "supplier-quote-list-" && frappe.supplier_quote_list_page) {
				frappe.supplier_quote_list_page.setActiveSidebar();
				frappe.supplier_quote_list_page.load();
			}
		});
	}
}

class supplierquotelistpage {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: "",
			single_column: true,
		});

		// State management (opp_list_v3 model)
		this.state = {
			search: "",
			ids: [],
			suppliers: [],
			owners: [],
			status: "All",
			sortField: "creation",
			sortOrder: "DESC",
			page: 1,
			pageSize: 20,
			totalCount: 0,
			selectedIds: new Set(),
			adv: [],
			advLabels: [],
			activeSaved: null,
			savedFilters: [
				{ name: "Expiring this week", status: "Submitted", adv: [["valid_till", "<=", frappe.datetime.add_days(frappe.datetime.nowdate(), 7)]] },
				{ name: "My drafts", status: "Draft", adv: [] },
				{ name: "High value (₹5L+)", status: "All", adv: [["grand_total", ">=", 500000]] }
			],
			currentDoc: null,
			currentStep: 1,
			newFormData: {
				opportunity: "",
				quotation_id: "",
				supplier: "",
				supplier_ref: "",
				transaction_date: frappe.datetime.nowdate(),
				valid_till: "",
				currency: "INR",
				buying_price_list: "Standard Buying",
				items: [],
				notes: "",
				terms: ""
			}
		};

		this.dynamicStatuses = [];
		this.availableSuppliers = [];
		this.searchDebounceTimer = null;
	}

	canWrite(doc) {
		const d = doc || (this.state && this.state.currentDoc);
		if (!d) return false;
		if (d._can_write !== undefined) {
			return Boolean(d._can_write);
		}
		return true;
	}

	canShare(doc) {
		const d = doc || (this.state && this.state.currentDoc);
		if (!d) return false;
		if (d._can_share !== undefined) {
			return Boolean(d._can_share);
		}
		return true;
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) {
				setTimeout(waitForContent, 50);
				return;
			}
			$content.empty().append(frappe.render_template("supplier_quote_list_", {}));
			this.$content = $content;
			this.setActiveSidebar();
			this.bindGlobalEvents();
			this.load();
		};
		waitForContent();
	}

	setActiveSidebar() {
		const route = frappe.get_route();
		const baseRoute = route[0];
		$(".side-nav-link").removeClass("active-menu");
		$(".side-nav-item").removeClass("active-menu-item");
		$(".menu-parent").removeClass("active");

		$(`.side-nav-link[data-page="${baseRoute}"]`).each(function () {
			$(this).addClass("active-menu");
			$(this).closest(".side-nav-item").addClass("active-menu-item");
			const $parent = $(this).closest(".menu-parent");
			if ($parent.length) $parent.addClass("active");
		});

		if (window.syncSupportSidebarArrows) {
			window.syncSupportSidebarArrows();
		}
	}

	getQuoteRouteName() {
		const r = frappe.get_route();
		if (r && r[0] === "supplier-quote-list-" && r[1]) {
			return r[1];
		}
		return null;
	}

	async load() {
		const routeParam = this.getQuoteRouteName() || "list";
		if (!this.$content || !this.$content.length) return;

		this.$content.find("#sqlv-compare-view").hide();
		if (routeParam === "compare") {
			this.$content.find("#sqlv-list-view, #sqlv-detail-view, #sqlv-new-view").hide();
			this.$content.find("#sqlv-compare-view").show();
			const rr = frappe.get_route();
			this.state.cmpOpp = (rr && rr[2]) ? rr[2] : (this.state.cmpOpp || "");
			this.loadCompareView();
			return;
		}

		if (routeParam === "list") {
			this.$content.find("#sqlv-detail-view").hide();
			this.$content.find("#sqlv-new-view").hide();
			this.$content.find("#sqlv-list-view").show();
			await this.applyUrlFilters();
			this.loadListData();
			return;
		}

		if (routeParam === "new") {
			this.$content.find("#sqlv-list-view").hide();
			this.$content.find("#sqlv-detail-view").hide();
			this.$content.find("#sqlv-new-view").show();

			const r = frappe.get_route();
			const routeOpp = (r && r[0] === "supplier-quote-list-" && r[1] === "new" && r[2]) ? r[2] : "";
			const params = new URLSearchParams(window.location.search);
			const urlOpp = routeOpp || params.get("opportunity") || (frappe.route_options && frappe.route_options.opportunity) || "";

			let oppData = null;
			let selectedItems = null;
			if (frappe._supplierQuoteFromOpportunity) {
				oppData = frappe._supplierQuoteFromOpportunity;
				frappe._supplierQuoteFromOpportunity = null;
				if (oppData && Array.isArray(oppData.items)) {
					selectedItems = oppData.items;
				}
			} else if (frappe._createFromOpportunity) {
				oppData = frappe._createFromOpportunity;
				frappe._createFromOpportunity = null;
				if (oppData && Array.isArray(oppData.items)) {
					selectedItems = oppData.items;
				}
			}
			if (frappe.route_options && frappe.route_options.opportunity) frappe.route_options = null;

			const targetOpp = (oppData && oppData.opportunity) ? oppData.opportunity : urlOpp;
			this.initNewForm(targetOpp, selectedItems, oppData);
			return;
		}

		// Detail View
		this.$content.find("#sqlv-list-view").hide();
		this.$content.find("#sqlv-new-view").hide();
		this.$content.find("#sqlv-detail-view").show();
		this.loadDetailData(routeParam);
	}

	/* =========================================================================
	   GLOBAL EVENT BINDINGS
	   ========================================================================= */
	bindGlobalEvents() {
		const self = this;
		if (!this.$content || !this.$content.length) return;
		if (this.$content.data("sqlvBoundInstance") === self) {
			return;
		}
		// Prevent duplicate delegated listeners when revisiting or re-rendering the page
		this.$content.off("click change input keydown focus");
		this.$content.data("sqlvBoundInstance", self);

		// Close filter popups when clicking outside
		$(document).off("click.sqlvpop").on("click.sqlvpop", function (e) {
			if (!$(e.target).closest(".sqlv-fb, .sqlv-pop").length) {
				self.closePopups(true);
			}
		});

		// Navigation buttons
		this.$content.on("click", "#sqlv-btn-new-quote", function (e) {
			e.preventDefault();
			self.saveCurrentFiltersToStorage();
			frappe.set_route("supplier-quote-list-", "new");
		});

		this.$content.on("click", "#sqlv-btn-refresh-list", async function (e) {
			e.preventDefault();
			const $rBtn = $(this);
			if ($rBtn.hasClass("is-refreshing")) return;
			$rBtn.addClass("is-refreshing");
			try {
				await self.loadListData();
			} finally {
				$rBtn.removeClass("is-refreshing");
			}
		});

		this.$content.on("click", "#sqlv-btn-refresh-compare", async function (e) {
			e.preventDefault();
			const $rBtn = $(this);
			if ($rBtn.hasClass("is-refreshing")) return;
			$rBtn.addClass("is-refreshing");
			try {
				await self.loadCompareView();
			} finally {
				$rBtn.removeClass("is-refreshing");
			}
		});

		this.$content.on("click", "#sqlv-btn-refresh-detail", async function (e) {
			e.preventDefault();
			const $rBtn = $(this);
			const sqName = (self.state.currentDoc && self.state.currentDoc.name) || self.getQuoteRouteName();
			if ($rBtn.hasClass("is-refreshing") || !sqName || sqName === "list" || sqName === "new" || sqName === "compare") return;
			$rBtn.addClass("is-refreshing");
			try {
				await self.loadDetailData(sqName);
			} finally {
				$rBtn.removeClass("is-refreshing");
			}
		});

		// List View KPI card click & keyboard filtering (opp_list_v3 model)
		this.$content.on("click keydown", "#sqlv-kpis-container .sqlv-kpi-card[data-kpi-filter]", function (e) {
			if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
			e.preventDefault();
			const filter = $(this).attr("data-kpi-filter");
			if (!filter) return;

			if (filter === "All") {
				self.state.status = "All";
				if (self.state.sortField === "grand_total" && self.state.sortOrder === "DESC") {
					self.state.sortField = "creation";
					self.state.sortOrder = "DESC";
				}
			} else if (filter === "Total Value") {
				const isAlreadyValSort = self.state.status === "All" && self.state.sortField === "grand_total" && self.state.sortOrder === "DESC";
				self.state.status = "All";
				if (isAlreadyValSort) {
					self.state.sortField = "creation";
					self.state.sortOrder = "DESC";
				} else {
					self.state.sortField = "grand_total";
					self.state.sortOrder = "DESC";
				}
			} else {
				self.state.status = (self.state.status === filter) ? "All" : filter;
			}

			self.state.page = 1;
			self.state.activeSaved = null;
			self.saveCurrentFiltersToStorage();
			self.loadListData();
		});



		// View switch: All quotations | Compare prices
		this.$content.on("click", "[data-sqlv-tab]", function (e) {
			e.preventDefault();
			const tab = $(this).attr("data-sqlv-tab");
			if (tab === "compare") {
				frappe.set_route("supplier-quote-list-", "compare");
			} else {
				frappe.set_route("supplier-quote-list-");
			}
		});



		// Compare view: Opportunity ID filter
		this.$content.on("change", "#sqlv-cmp-opp", function () {
			const v = $(this).val() || "";
			self.state.cmpOpp = v;
			if (v) {
				frappe.set_route("supplier-quote-list-", "compare", v);
			} else {
				frappe.set_route("supplier-quote-list-", "compare");
			}
		});


		// Compare view: open a supplier quotation in detail view
		this.$content.on("click", "[data-cmp-sq]", function (e) {
			e.preventDefault();
			const sq = $(this).attr("data-cmp-sq");
			if (sq) frappe.set_route("supplier-quote-list-", sq);
		});




		// Compare view: Select as final / undo / revalidate
		this.$content.on("click", "[data-cmp-act]", function (e) {
			e.preventDefault();
			const $b = $(this);
			const act = $b.attr("data-cmp-act");
			const opp = self.state.cmpOpp || "";

			if (act === "final" || act === "unfinal") {
				const row = $b.attr("data-row");
				if (!row || !opp) return;
				$b.prop("disabled", true).text(act === "final" ? "Saving…" : "Removing…");
				frappe.call({
					method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.set_sq_compare_final",
					args: { opportunity: opp, row_name: row, final: act === "final" ? 1 : 0 },
					callback(r) {
						if (r.exc || !r.message) { self.loadCompareView(); return; }
						self.cmpData = r.message;
						self.renderCmpFilter(r.message.opportunities || []);
						self.renderCmpBody(r.message);
						frappe.show_alert({ message: act === "final" ? __("Final price selected") : __("Final price removed"), indicator: "green" });
					},
					error() { self.loadCompareView(); }
				});
				return;
			}

			if (act === "revalidate") {
				const sq = $b.attr("data-sq");
				if (!sq) return;
				frappe.db.get_value("Supplier Quotation", sq, ["contact_email", "supplier_name"]).then((res) => {
					const v = (res && res.message) || {};
					new frappe.views.CommunicationComposer({
						doc: { doctype: "Supplier Quotation", name: sq },
						subject: `Request to revalidate quotation ${sq}`,
						recipients: v.contact_email || "",
						message: `Dear ${v.supplier_name || "Sir/Madam"},<br><br>Your quotation ${sq} has expired. Please share a revalidated quotation with the current price and validity.<br><br>Regards`
					});
				});
				return;
			}

			if (act === "apply") {
				if (!opp) return;
				frappe.confirm(
					__("Copy the final supplier rates into {0} as buying rates (SPQ rate)? Existing buying rates on those items will be overwritten.", [opp]),
					() => {
						$b.prop("disabled", true).text(__("Updating…"));
						frappe.call({
							method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.apply_sq_final_prices",
							args: { opportunity: opp },
							callback(r) {
								const res = (r && r.message) || {};
								const esc = frappe.utils.escape_html;
								const up = res.updated || [];
								const sk = res.skipped || [];
								let html = up.length
									? `<b>${up.length} buying rate${up.length > 1 ? "s" : ""} updated in ${esc(opp)}</b><br><br>` +
									up.map((u) => `${esc(u.item_code)}: ${self.formatINR(u.rate)} · ${esc(u.supplier)} (${esc(u.sq)})`).join("<br>")
									: `No items were updated.`;
								if (sk.length) {
									html += `<br><br><span style="color:#b45309;">Not found in the opportunity: ${sk.map(esc).join(", ")}</span>`;
								}
								frappe.msgprint({ title: __("Final prices applied"), message: html, indicator: up.length ? "green" : "orange" });
								self.loadCompareView();
							},
							error() {
								$b.prop("disabled", false).text(__("Use final prices in {0}", [opp]));
							}
						});
					}
				);
			}
		});



		this.$content.on("click", "#sqlv-detail-back-btn, #sqlv-new-cancel-top, #sqlv-new-cancel-btn", function (e) {
			e.preventDefault();
			frappe.set_route("supplier-quote-list-");
		});

		// Search input
		this.$content.on("input", "#sqlv-search-input", function () {
			const val = $(this).val();
			if (val) {
				$("#sqlv-search-clear").show();
			} else {
				$("#sqlv-search-clear").hide();
			}
			clearTimeout(self.searchDebounceTimer);
			self.searchDebounceTimer = setTimeout(() => {
				self.state.search = val;
				self.state.page = 1;
				self.loadListData();
			}, 300);
		});

		this.$content.on("click", "#sqlv-search-clear", function () {
			$("#sqlv-search-input").val("");
			$(this).hide();
			self.state.search = "";
			self.state.page = 1;
			self.loadListData();
		});

		// Table sort headers
		this.$content.on("click", ".sqlv-table th.sortable", function () {
			const sortField = $(this).data("sort");
			if (self.state.sortField === sortField) {
				self.state.sortOrder = self.state.sortOrder === "ASC" ? "DESC" : "ASC";
			} else {
				self.state.sortField = sortField;
				self.state.sortOrder = "DESC";
			}
			self.updateUrlWithFilters();
			self.loadListData();
		});

		// Checkbox select all & batch actions
		this.$content.on("change", "#sqlv-th-select-all", function () {
			const checked = $(this).is(":checked");
			$(".sqlv-row-chk").prop("checked", checked);
			self.state.selectedIds.clear();
			if (checked) {
				$(".sqlv-row-chk").each(function () {
					self.state.selectedIds.add($(this).data("id"));
				});
			}
			self.updateBatchSelectionBar();
		});

		this.$content.on("change", ".sqlv-row-chk", function () {
			const id = $(this).data("id");
			if ($(this).is(":checked")) {
				self.state.selectedIds.add(id);
			} else {
				self.state.selectedIds.delete(id);
			}
			self.updateBatchSelectionBar();
		});

		this.$content.on("click", "#sqlv-batch-clear", function () {
			self.state.selectedIds.clear();
			$("#sqlv-th-select-all, .sqlv-row-chk").prop("checked", false);
			self.updateBatchSelectionBar();
		});

		this.$content.on("click", "#sqlv-batch-delete", function () {
			const count = self.state.selectedIds.size;
			if (!count) return;
			frappe.confirm(`Delete ${count} selected draft supplier quotations?`, () => {
				const ids = Array.from(self.state.selectedIds);
				frappe.call({
					method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.delete_supplier_quotation",
					args: { name: ids[0] },
					callback: function (r) {
						if (!r.exc) {
							frappe.show_alert({ message: "Quotations deleted", indicator: "green" });
							self.state.selectedIds.clear();
							self.loadListData();
						}
					}
				});
			});
		});

		// Row click -> Detail View
		this.$content.on("click", ".sqlv-id-link, .sqlv-row-click-target", function (e) {
			e.preventDefault();
			const name = $(this).data("id");
			if (name) {
				self.saveCurrentFiltersToStorage();
				frappe.set_route("supplier-quote-list-", name);
			}
		});

		// Detail View: Tab Switching
		// Detail View: Tab Switching (Activity: Comments & Attachments)
		this.$content.on("click", ".sqlv-act-tab", function () {
			$(".sqlv-act-tab").removeClass("active");
			$(this).addClass("active");
			const tab = $(this).data("tab");
			if (tab === "attachments") {
				$("#sqlv-act-pane-comments").hide();
				$("#sqlv-act-pane-attachments").show();
			} else {
				$("#sqlv-act-pane-attachments").hide();
				$("#sqlv-act-pane-comments").show();
			}
		});

		// Detail View: Top Menus (More ... and Create)
		this.$content.on("click", "#sqlv-btn-detail-more", function (e) {
			e.stopPropagation();
			$("#sqlv-detail-create-menu").hide();
			$("#sqlv-detail-more-menu").toggle();
		});

		this.$content.on("click", "#sqlv-btn-detail-create", function (e) {
			e.stopPropagation();
			$("#sqlv-detail-more-menu").hide();
			$("#sqlv-detail-create-menu").toggle();
		});

		$(document).on("click.sqlvDetailMenus", function (e) {
			if (!$(e.target).closest(".sqlv-dropdown-wrap").length) {
				$("#sqlv-detail-more-menu, #sqlv-detail-create-menu").hide();
			}
		});

		// Detail Actions: Create PO
		this.$content.on("click", "#sqlv-act-create-po", function (e) {
			e.preventDefault();
			$("#sqlv-detail-create-menu").hide();
			if (!self.state.currentDoc) return;
			frappe.confirm(`Create Purchase Order from ${self.state.currentDoc.name}?`, () => {
				frappe.call({
					method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.create_purchase_order_from_sq",
					args: { name: self.state.currentDoc.name },
					callback: function (r) {
						if (!r.exc && r.message && r.message.name) {
							frappe.show_alert({ message: `Purchase Order ${r.message.name} created`, indicator: "green" });
							frappe.set_route("Form", "Purchase Order", r.message.name);
						}
					}
				});
			});
		});

		// Detail Actions: open full Compare prices view for this SQ's opportunity
		this.$content.on("click", "#sqlv-act-compare-quotes, #sqlv-btn-open-comp", function (e) {
			e.preventDefault();
			$("#sqlv-detail-create-menu").hide();
			const doc = self.state.currentDoc || {};
			const opp = doc.opportunity || (doc.source_info && doc.source_info.opportunity_id) || "";
			if (opp) {
				self.state.cmpOpp = opp;
				frappe.set_route("supplier-quote-list-", "compare", opp);
				return;
			}
			// No opportunity linked: fall back to the on-page comparison card
			const $target = $(".sqlv-comp-card");
			if ($target.length) {
				$('html, body').animate({ scrollTop: $target.offset().top - 80 }, 300);
			}
		});

		// Detail Actions: Email Supplier
		this.$content.on("click", "#sqlv-btn-detail-email", function () {
			if (!self.state.currentDoc) return;
			const email = (self.state.currentDoc.supplier_details && self.state.currentDoc.supplier_details.contact && self.state.currentDoc.supplier_details.contact.email) || "";
			new frappe.views.CommunicationComposer({
				doc: {
					doctype: "Supplier Quotation",
					name: self.state.currentDoc.name
				},
				subject: `Quotation Inquiry: ${self.state.currentDoc.name}`,
				recipients: email
			});
		});

		// Detail Actions: Edit Subject
		this.$content.on("click", "#sqlv-btn-edit-subject", function () {
			const doc = self.state.currentDoc;
			if (!doc) return;
			frappe.prompt(
				{
					label: __("Subject"),
					fieldname: "subject",
					fieldtype: "Data",
					reqd: 1,
					default: doc.subject || ""
				},
				function (values) {
					frappe.call({
						method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.update_supplier_quotation_subject",
						args: { name: doc.name, subject: values.subject },
						callback: function (r) {
							if (!r.exc) {
								frappe.show_alert({ message: __("Subject updated"), indicator: "green" });
								self.loadDetailData(doc.name);
							}
						}
					});
				},
				__("Update Subject"),
				__("Save")
			);
		});

		// Detail Actions: Edit Validity
		this.$content.on("click", "#sqlv-btn-edit-valid", function () {
			if (!self.state.currentDoc) return;
			frappe.prompt(
				{
					label: __("Valid Till Date"),
					fieldname: "valid_till",
					fieldtype: "Date",
					reqd: 1,
					default: self.state.currentDoc.valid_till || frappe.datetime.nowdate()
				},
				function (values) {
					frappe.call({
						method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.update_supplier_quotation_valid_till",
						args: { name: self.state.currentDoc.name, valid_till: values.valid_till },
						callback: function (r) {
							if (!r.exc) {
								frappe.show_alert({ message: "Validity date updated", indicator: "green" });
								self.loadDetailData(self.state.currentDoc.name);
							}
						}
					});
				},
				__("Update Validity Date"),
				__("Save")
			);
		});

		// Detail Actions: Request Validity Extension
		this.$content.on("click", "#sqlv-btn-request-ext", function () {
			if (!self.state.currentDoc) return;
			frappe.confirm(`Request 7-day validity extension from supplier?`, () => {
				frappe.call({
					method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.request_validity_extension",
					args: { name: self.state.currentDoc.name, extra_days: 7 },
					callback: function (r) {
						if (!r.exc) {
							frappe.show_alert({ message: "7-day validity extension requested", indicator: "green" });
							self.loadDetailData(self.state.currentDoc.name);
						}
					}
				});
			});
		});

		// Deal Flow Step Click -> Custom v3 Routes
		this.$content.on("click", ".flow-step-item.is-clickable", function () {
			const routePage = $(this).data("route-page");
			const docname = $(this).data("docname");

			if (routePage === "opp-list-v3") {
				if (docname) frappe.set_route("opp-list-v3", docname);
				else frappe.set_route("opp-list-v3");
			} else if (routePage === "quote-list-v3") {
				if (docname) frappe.set_route("quote-list-v3", docname);
				else frappe.set_route("quote-list-v3");
			} else if (routePage === "cof-list-v3") {
				if (docname) frappe.set_route("cof-list-v3", docname);
				else frappe.set_route("cof-list-v3");
			} else if (routePage === "supplier-quote-list-") {
				if (docname && self.state.currentDoc && docname !== self.state.currentDoc.name) {
					frappe.set_route("supplier-quote-list-", docname);
				}
			} else if (routePage && routePage.startsWith("Form/")) {
				const dt = routePage.replace("Form/", "");
				if (docname) frappe.set_route("Form", dt, docname);
			}
		});

		// Deal Flow "View All" Button
		this.$content.on("click", "#sqlv-btn-flow-all", function () {
			if (!self.state.currentDoc) return;
			const opp = self.state.currentDoc.opportunity;
			const qtn = self.state.currentDoc.quotation_id || self.state.currentDoc.quotation_number;
			if (opp) {
				frappe.set_route("opp-list-v3", opp);
			} else if (qtn) {
				frappe.set_route("quote-list-v3", qtn);
			} else {
				frappe.set_route("opp-list-v3");
			}
		});

		// Hero Card & Source Card Custom v3 Links
		this.$content.on("click", "#sqlv-detail-link-qtn", function (e) {
			e.preventDefault();
			const qtn = $(this).data("qtn-id") || $(this).text().trim();
			if (qtn) frappe.set_route("quote-list-v3", qtn);
		});

		this.$content.on("click", "#sqlv-detail-link-opp", function (e) {
			e.preventDefault();
			const opp = $(this).data("opp-id") || $(this).text().trim();
			if (opp) frappe.set_route("opp-list-v3", opp);
		});

		this.$content.on("click", "#sqlv-side-link-qtn", function (e) {
			e.preventDefault();
			const qtn = $(this).data("qtn-id");
			if (qtn) frappe.set_route("quote-list-v3", qtn);
		});

		this.$content.on("click", "#sqlv-side-link-supplier", function (e) {
			e.preventDefault();
			if (self.state.currentDoc && self.state.currentDoc.supplier) {
				frappe.set_route("Form", "Supplier", self.state.currentDoc.supplier);
			}
		});

		this.$content.on("click", "#sqlv-source-opp-info", function (e) {
			e.preventDefault();
			const opp = $(this).data("opp-id");
			if (opp) frappe.set_route("opp-list-v3", opp);
		});

		this.$content.on("click", ".sqlv-th-sq-link", function (e) {
			e.preventDefault();
			const sq = $(this).data("sq");
			if (sq) frappe.set_route("supplier-quote-list-", sq);
		});

		// Detail View: Recommended Toggle with Competitor Justification Check
		this.$content.off("click.sqlvRec", ".custom-rec-chk-wrap").on("click.sqlvRec", ".custom-rec-chk-wrap", function (e) {
			e.preventDefault();
			e.stopPropagation();
			e.stopImmediatePropagation();
			if (self._recPromptOpen) return;

			const $chk = $(this);
			const isCheckedNow = $chk.hasClass("checked") ? 1 : 0;
			const willCheck = isCheckedNow ? 0 : 1;
			const itemRowName = $chk.data("item-name");
			const itemTitle = $chk.data("item-title") || "Item";
			const isBest = String($chk.data("is-best")) === "1";
			const diffVsBest = flt($chk.data("diff-vs-best") || 0);
			const compRate = flt($chk.data("comp-rate") || 0);
			const compSupplier = $chk.data("comp-supplier") || "Competitor";
			const buyRate = flt($chk.data("buy-rate") || 0);

			if (!itemRowName) return;

			const syncCompRow = (recState) => {
				if (self.state.currentDoc && self.state.currentDoc.price_comparison && self.state.currentDoc.price_comparison.items) {
					const cItems = self.state.currentDoc.price_comparison.items;
					const rowIt = cItems.find(x => x.item_row_name === itemRowName || x.item_code === $chk.data("item-code"));
					if (rowIt) {
						rowIt.this_is_recommended = Boolean(recState);
						self.renderPriceComparison(self.state.currentDoc.price_comparison);
					}
				}
			};

			// If unchecking, remove recommendation directly
			if (!willCheck) {
				$chk.removeClass("checked").attr("aria-checked", "false").find("svg").hide();
				self.updateRecIndicator();
				syncCompRow(0);
				frappe.call({
					method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.toggle_item_recommended",
					args: { item_row_name: itemRowName, recommended: 0 },
					callback: function (r) {
						if (!r.exc) {
							frappe.show_alert({
								message: "Recommendation removed",
								indicator: "orange"
							});
						}
					}
				});
				return;
			}

			// If checking and item rate is higher than competitor: prompt for justification comment
			if (!isBest && diffVsBest > 0) {
				const diffStr = self.formatINR(diffVsBest);
				const buyRateStr = self.formatINR(buyRate);
				const compRateStr = self.formatINR(compRate);

				const promptFields = [
					{
						fieldtype: "HTML",
						options: `
							<div style="background:#fffbeb; border:1px solid #fef3c7; border-radius:8px; padding:12px; margin-bottom:12px; font-size:12.5px; color:#92400e; line-height:1.5;">
								<strong>Higher Rate Notice:</strong><br>
								This item is priced at <b>${buyRateStr}</b> (${diffStr} higher than <b>${frappe.utils.escape_html(compSupplier)}</b> at ${compRateStr}).<br>
								Please provide a justification comment for recommending this item over the lower-priced competitor.
							</div>
						`
					},
					{
						label: __("Justification Comment"),
						fieldname: "justification",
						fieldtype: "Small Text",
						reqd: 0,
						placeholder: __("e.g. Higher rate accepted due to faster 7-day delivery, inclusive accessories, or certified warranty.")
					}
				];

				self._recPromptOpen = true;
				const recDialog = frappe.prompt(
					promptFields,
					function (vals) {
						self._recPromptOpen = false;
						const userReason = (vals.justification || "").trim();
						let fullComment = "";
						if (userReason) {
							fullComment = `${itemTitle}: Rate is ${diffStr}/unit higher than ${compSupplier}, but ${userReason}`;
						} else {
							fullComment = `${itemTitle}: Recommended at ${buyRateStr} (${diffStr} higher than ${compSupplier} at ${compRateStr})`;
						}

						$chk.addClass("checked").attr("aria-checked", "true").find("svg").show();
						self.updateRecIndicator();
						syncCompRow(1);

						frappe.call({
							method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.toggle_item_recommended",
							args: {
								item_row_name: itemRowName,
								recommended: 1,
								comment: fullComment,
								sq_name: self.state.currentDoc ? self.state.currentDoc.name : null
							},
							callback: function (r) {
								if (!r.exc) {
									frappe.show_alert({
										message: "Item marked as recommended and justification logged",
										indicator: "green"
									});
									if (r.message && r.message.comment) {
										self.appendComment(r.message.comment);
									}
								}
							}
						});
					},
					__("Confirm Recommendation & Justification"),
					__("Recommend Item")
				);
				if (recDialog) {
					const origOnhide = recDialog.onhide;
					recDialog.onhide = function () {
						self._recPromptOpen = false;
						if (typeof origOnhide === "function") origOnhide.apply(this, arguments);
					};
					if (typeof recDialog.set_secondary_action_label === "function") {
						recDialog.set_secondary_action_label(__("Cancel"));
					}
					if (typeof recDialog.set_secondary_action === "function") {
						recDialog.set_secondary_action(() => hideSqlvBsModal(recDialog.$wrapper, recDialog));
					}
					if (recDialog.$wrapper && recDialog.$wrapper.length) {
						recDialog.$wrapper
							.find(".btn-modal-close, .close, [data-dismiss='modal'], [data-bs-dismiss='modal']")
							.off("click.sqlvPromptClose")
							.on("click.sqlvPromptClose", function (ev) {
								ev.preventDefault();
								ev.stopPropagation();
								hideSqlvBsModal(recDialog.$wrapper, recDialog);
							});
					}
				}
				return;
			}

			// If lowest rate or single-source: recommend directly without prompt
			$chk.addClass("checked").attr("aria-checked", "true").find("svg").show();
			self.updateRecIndicator();
			syncCompRow(1);

			frappe.call({
				method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.toggle_item_recommended",
				args: { item_row_name: itemRowName, recommended: 1 },
				callback: function (r) {
					if (!r.exc) {
						frappe.show_alert({
							message: "Item marked as recommended",
							indicator: "green"
						});
					}
				}
			});
		});

		this.$content.off("change.sqlvRec", ".custom-rec-chk").on("change.sqlvRec", ".custom-rec-chk", function () {
			const itemRowName = $(this).data("item-name");
			const isChecked = $(this).is(":checked") ? 1 : 0;
			frappe.call({
				method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.toggle_item_recommended",
				args: { item_row_name: itemRowName, recommended: isChecked },
				callback: function (r) {
					if (!r.exc) {
						frappe.show_alert({ message: isChecked ? "Item marked as recommended" : "Recommendation removed", indicator: "green" });
						self.updateRecIndicator();
					}
				}
			});
		});

		// Detail View: Comment Post
		const submitComment = () => {
			const comment = $("#sqlv-comment-input").val().trim();
			if (!comment || !self.state.currentDoc) return;
			frappe.call({
				method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.add_supplier_quotation_comment",
				args: { name: self.state.currentDoc.name, content: comment },
				callback: function (r) {
					if (!r.exc && r.message) {
						$("#sqlv-comment-input").val("");
						self.appendComment(r.message);
						frappe.show_alert({ message: "Comment posted", indicator: "green" });
					}
				}
			});
		};

		this.$content.on("click", "#sqlv-btn-post-comment", submitComment);
		this.$content.on("keydown", "#sqlv-comment-input", function (e) {
			if (e.key === "Enter" && !e.shiftKey) {
				e.preventDefault();
				submitComment();
			}
		});

		// Detail View: Add / Edit Items
		this.$content.on("click", "#sqlv-btn-add-item", function () {
			if (self.state.currentDoc) {
				self.openLinkableItemsPicker(self.state.currentDoc.name);
			}
		});

		this.$content.on("click", "#sqlv-cancel-items-btn", function () {
			self.state.isItemsEditing = false;
			if (self.state.currentDoc) {
				self.loadDetailData(self.state.currentDoc.name);
			}
		});

		this.$content.on("click", "#sqlv-save-items-btn", function () {
			if (!self.state.currentDoc) return;
			const sqName = self.state.currentDoc.name;
			const itemsToSave = [];

			self.$content.find(".sqlv-items-table tbody tr").each(function () {
				const rowName = $(this).find(".sqlv-inline-qty").data("row");
				if (!rowName) return;
				const q = flt($(this).find(".sqlv-inline-qty").val()) || 1;
				const r = flt($(this).find(".sqlv-inline-rate").val()) || 0;
				itemsToSave.push({
					name: rowName,
					qty: q,
					rate: r
				});
			});

			if (!itemsToSave.length) {
				self.state.isItemsEditing = false;
				self.renderDetailItems(self.state.currentDoc.items || []);
				return;
			}

			const btn = $(this);
			btn.prop("disabled", true).find("span").text("Saving…");

			frappe.call({
				method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.save_supplier_quotation_items",
				args: {
					sq_name: sqName,
					items: JSON.stringify(itemsToSave)
				},
				freeze: true,
				freeze_message: __("Saving Items…"),
				callback: (r) => {
					self.state.isItemsEditing = false;
					if (r && r.message && r.message.status === "success") {
						frappe.show_alert({ message: __("Items saved successfully!"), indicator: "green" });
						self.loadDetailData(sqName);
					} else {
						self.renderDetailItems(self.state.currentDoc.items || []);
					}
				},
				error: (err) => {
					btn.prop("disabled", false).find("span").text("Save Changes");
					frappe.msgprint({
						title: __("Save Failed"),
						indicator: "red",
						message: err.message || __("Failed to save items.")
					});
				}
			});
		});

		// Real-time calculation on inline qty/rate editing
		this.$content.off("input.sqlvItemEdit", ".sqlv-inline-qty, .sqlv-inline-rate").on("input.sqlvItemEdit", ".sqlv-inline-qty, .sqlv-inline-rate", function (e) {
			const $row = $(this).closest("tr");
			const idx = parseInt($(this).data("idx"), 10);
			if (isNaN(idx) || !self.state.currentDoc || !self.state.currentDoc.items || !self.state.currentDoc.items[idx]) return;

			const q = flt($row.find(".sqlv-inline-qty").val()) || 0;
			const r = flt($row.find(".sqlv-inline-rate").val()) || 0;
			const it = self.state.currentDoc.items[idx];
			it.qty = q;
			it.rate = r;
			const itemAmount = q * r;
			it.amount = itemAmount;

			const sellRate = flt(it.selling_rate || 0);
			let marginAmt = 0;
			let marginPct = 0;
			if (sellRate > 0 && sellRate >= r) {
				marginAmt = (sellRate - r) * q;
				marginPct = ((sellRate - r) / sellRate) * 100;
			}
			it.margin_amount = marginAmt;
			it.margin_pct = Math.round(marginPct * 10) / 10;

			$row.find(".sqlv-row-amount").text(self.formatINR(itemAmount));
			if (marginAmt > 0) {
				$row.find(".sqlv-row-margin").html(`<b style="color:#16a34a; font-size:12px; display:block;">${self.formatINR(marginAmt)}</b><span style="font-size:10.5px; color:#16a34a;">${it.margin_pct}%</span>`);
			} else {
				$row.find(".sqlv-row-margin").html('<span style="color:#94a3b8;">-</span>');
			}

			// Recalculate totals
			let net = 0;
			self.state.currentDoc.items.forEach(item => {
				net += (flt(item.rate) * flt(item.qty));
			});
			const taxCgst = net * 0.09;
			const taxSgst = net * 0.09;
			const grand = net + taxCgst + taxSgst;

			$("#sqlv-detail-calc-net").text(self.formatINR(net));
			$("#sqlv-detail-calc-cgst").text(self.formatINR(taxCgst));
			$("#sqlv-detail-calc-sgst").text(self.formatINR(taxSgst));
			$("#sqlv-detail-calc-grand").text(self.formatINR(grand));
		});

		// Description modal open
		this.$content.off("click", ".sqlv-btn-desc-row, [data-open-desc]").on("click", ".sqlv-btn-desc-row, [data-open-desc]", function (e) {
			e.preventDefault();
			e.stopPropagation();
			const idx = parseInt($(this).data("itemIdx") !== undefined ? $(this).data("itemIdx") : $(this).data("openDesc"), 10);
			if (!isNaN(idx)) {
				self.openItemDescriptionModal(idx);
			}
		});

		// Wizard Item Description modal open
		this.$content.off("click", ".sqlv-wiz-btn-desc-row, .sqlv-wiz-desc-snippet").on("click", ".sqlv-wiz-btn-desc-row, .sqlv-wiz-desc-snippet", function (e) {
			e.preventDefault();
			e.stopPropagation();
			const idx = cint($(this).data("idx"));
			self.openWizardItemDescriptionModal(idx);
		});

		// Edit item details modal open
		this.$content.off("click", ".sqlv-btn-edit-row").on("click", ".sqlv-btn-edit-row", function (e) {
			e.preventDefault();
			e.stopPropagation();
			const idx = parseInt($(this).data("itemIdx"), 10);
			if (!isNaN(idx)) {
				self.openEditItemModal(idx);
			}
		});

		// Delete Item
		this.$content.off("click", ".sqlv-btn-trash").on("click", ".sqlv-btn-trash", function (e) {
			e.preventDefault();
			e.stopPropagation();
			const rowName = $(this).data("itemDel");
			const itemName = $(this).data("itemName") || "this item";
			if (!rowName || !self.state.currentDoc) return;
			const sqName = self.state.currentDoc.name;

			frappe.confirm(
				__("Are you sure you want to remove item <b>{0}</b> from this supplier quotation?", [frappe.utils.escape_html(itemName)]),
				() => {
					frappe.call({
						method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.delete_supplier_quotation_item",
						args: {
							sq_name: sqName,
							item_row_name: rowName
						},
						freeze: true,
						freeze_message: __("Deleting Item…"),
						callback: (r) => {
							if (r && r.message && r.message.status === "success") {
								frappe.show_alert({ message: __("Item removed successfully."), indicator: "green" });
								self.loadDetailData(sqName);
							}
						},
						error: (err) => {
							frappe.msgprint({
								title: __("Delete Failed"),
								indicator: "red",
								message: err.message || __("Failed to remove item.")
							});
						}
					});
				}
			);
		});

		this.$content.on("click", "#sqlv-btn-edit-terms", function () {
			if (!self.state.currentDoc) return;
			frappe.prompt(
				[
					{
						label: __("Payment Terms Template"),
						fieldname: "payment_terms_template",
						fieldtype: "Link",
						options: "Payment Terms Template",
						default: self.state.currentDoc.payment_terms_template || ""
					},
					{
						label: __("Commercial Terms (T&C)"),
						fieldname: "tc_name",
						fieldtype: "Link",
						options: "Terms and Conditions",
						default: self.state.currentDoc.tc_name || ""
					}
				],
				function (vals) {
					frappe.call({
						method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.update_supplier_quotation_terms",
						args: {
							name: self.state.currentDoc.name,
							payment_terms_template: vals.payment_terms_template,
							tc_name: vals.tc_name
						},
						callback: function (r) {
							if (!r.exc) {
								frappe.show_alert({ message: "Terms updated successfully", indicator: "green" });
								self.loadDetailData(self.state.currentDoc.name);
							}
						}
					});
				},
				__("Edit Commercial & Payment Terms"),
				__("Update")
			);
		});

		// Detail View: Submit & Cancel Actions
		this.$content.on("click", "#sqlv-btn-detail-submit", function () {
			if (!self.state.currentDoc) return;
			frappe.confirm(`Submit Supplier Quotation ${self.state.currentDoc.name}?`, () => {
				frappe.call({
					method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.update_supplier_quotation_status",
					args: { name: self.state.currentDoc.name, action: "submit" },
					callback: function (r) {
						if (!r.exc) {
							self.loadDetailData(self.state.currentDoc.name);
						}
					}
				});
			});
		});

		this.$content.on("click", "#sqlv-btn-detail-cancel", function () {
			if (!self.state.currentDoc) return;
			frappe.confirm(`Cancel Supplier Quotation ${self.state.currentDoc.name}?`, () => {
				frappe.call({
					method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.update_supplier_quotation_status",
					args: { name: self.state.currentDoc.name, action: "cancel" },
					callback: function (r) {
						if (!r.exc) {
							self.loadDetailData(self.state.currentDoc.name);
						}
					}
				});
			});
		});

		this.$content.on("click", "#sqlv-btn-detail-desk", function (e) {
			e.preventDefault();
			if (self.state.currentDoc) {
				frappe.set_route("Form", "Supplier Quotation", self.state.currentDoc.name);
			}
		});

		this.$content.on("click", "#sqlv-btn-detail-print", function () {
			if (self.state.currentDoc) {
				frappe.utils.print("Supplier Quotation", self.state.currentDoc.name);
			}
		});

		// Wizard Form Events
		this.$content.on("click", ".sqlv-step-pill", function () {
			const step = cint($(this).data("step"));
			self.goToStep(step);
		});

		this.$content.on("click", "[data-jump-step]", function (e) {
			e.preventDefault();
			const step = cint($(this).data("jump-step"));
			self.goToStep(step);
		});

		this.$content.on("click", "#sqlv-wiz-back-btn", function () {
			if (self.state.currentStep > 1) {
				self.goToStep(self.state.currentStep - 1);
			}
		});

		this.$content.on("click", "#sqlv-wiz-next-btn", function () {
			if (self.state.currentStep === 1) {
				self.goToStep(2);
			} else if (self.state.currentStep === 2) {
				const suppVal = $("#sqlv-form-supplier-input").val().trim();
				const suppId = $("#sqlv-form-supplier-input").attr("data-supplier-id");
				self.state.newFormData.supplier = (suppId && suppVal) ? suppId : suppVal;
				if (!self.state.newFormData.supplier) {
					frappe.msgprint(__("Please select a Supplier in Step 2."));
					return;
				}
				const attachVal = ($("#sqlv-supplier-attachment-url").val() || self.state.newFormData.supplier_attachment || "").trim();
				if (!attachVal) {
					frappe.msgprint(__("Supplier Attachment is mandatory. Please upload the vendor quotation document before proceeding."));
					$("#sqlv-supplier-attach-box").css({ "border-color": "#e11d48", "background-color": "#fff1f2" });
					return;
				}
				$("#sqlv-supplier-attach-box").css({ "border-color": "#cbd5e1", "background-color": "#f8fafc" });
				self.goToStep(3);
			} else if (self.state.currentStep === 3) {
				if (!self.state.newFormData.items.length) {
					frappe.msgprint(__("Please add at least one item in Step 3."));
					return;
				}
				self.goToStep(4);
			} else if (self.state.currentStep === 4) {
				const v = self._payTermValues();
				const total = Math.round(v.adv + v.del + v.after);
				if (total !== 100) {
					frappe.msgprint(__("Payment terms distribution must total exactly 100%. Current total: " + total + "%"));
					return;
				}
				self.goToStep(5);
			} else {
				self.submitNewQuotation();
			}
		});

		// Payment terms Step 4 preset and inputs
		this.$content.on("click", "#sqlv-presets-grid .sqlv-preset-btn", function () {
			const preset = $(this).data("preset");
			self.state.newFormData.payPreset = preset;
			if (preset === "adv100") {
				self.state.newFormData.pay_adv = 100;
				self.state.newFormData.pay_del = 0;
				self.state.newFormData.pay_after = 0;
				self.state.newFormData.pay_del_days = 0;
				self.state.newFormData.pay_after_days = 0;
			} else if (preset === "del100") {
				self.state.newFormData.pay_adv = 0;
				self.state.newFormData.pay_del = 100;
				self.state.newFormData.pay_after = 0;
				self.state.newFormData.pay_del_days = 0;
				self.state.newFormData.pay_after_days = 0;
			} else if (preset === "split50") {
				self.state.newFormData.pay_adv = 50;
				self.state.newFormData.pay_del = 50;
				self.state.newFormData.pay_after = 0;
				self.state.newFormData.pay_del_days = 0;
				self.state.newFormData.pay_after_days = 0;
			}
			self.renderWizardMilestones();
		});

		this.$content.on("change", ".sqlv-pt-pct", function () {
			const pt = $(this).data("pt");
			const val = cint($(this).val());
			if (pt === "adv") self.state.newFormData.pay_adv = val;
			if (pt === "del") self.state.newFormData.pay_del = val;
			if (pt === "after") self.state.newFormData.pay_after = val;
			self.renderWizardMilestones();
		});

		this.$content.on("change", ".sqlv-pt-days", function () {
			const pt = $(this).data("pt");
			const val = cint($(this).val());
			if (pt === "delDays") self.state.newFormData.pay_del_days = val;
			if (pt === "afterDays") self.state.newFormData.pay_after_days = val;
			self.renderWizardMilestones();
		});

		this.$content.on("input", "#sqlv-custom-reason", function () {
			self.state.newFormData.custom_reason = $(this).val();
		});

		// Step 2: Supplier Attachment Handlers
		this.$content.on("click", "#sqlv-btn-upload-supp-file", function () {
			new frappe.ui.FileUploader({
				folder: "Home/Attachments",
				on_success: (file_doc) => {
					const fileUrl = file_doc.file_url;
					const fileName = file_doc.file_name || (fileUrl ? fileUrl.split("/").pop() : "Quotation File");
					self.state.newFormData.supplier_attachment = fileUrl;
					self.state.newFormData.supplier_attachment_name = fileName;
					$("#sqlv-supplier-attachment-url").val(fileUrl);
					$("#sqlv-supplier-attach-name").text(fileName).css("color", "#059669");
					$("#sqlv-supplier-attach-hint").text(fileUrl);
					$("#sqlv-supplier-attach-box").css({ "border-color": "#cbd5e1", "background-color": "#f8fafc" });
					$("#sqlv-supp-attach-status").show();
					$("#sqlv-btn-remove-supp-file").show();
					$("#sqlv-btn-upload-supp-file").html(`
						<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
						Change File
					`);
					frappe.show_alert({ message: __("Supplier attachment uploaded successfully!"), indicator: "green" });
				}
			});
		});

		this.$content.on("click", "#sqlv-btn-remove-supp-file", function () {
			self.state.newFormData.supplier_attachment = "";
			self.state.newFormData.supplier_attachment_name = "";
			$("#sqlv-supplier-attachment-url").val("");
			$("#sqlv-supplier-attach-name").text("No file attached").css("color", "#1e293b");
			$("#sqlv-supplier-attach-hint").text("Upload PDF, DOCX, XLSX, or images (Up to 25MB)");
			$("#sqlv-supplier-attach-box").css({ "border-color": "#cbd5e1", "background-color": "#f8fafc" });
			$("#sqlv-supp-attach-status").hide();
			$(this).hide();
			$("#sqlv-btn-upload-supp-file").html(`
				<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
				Attach File
			`);
		});

		// Step 4: Terms & Conditions Template (tc_name, terms) Handlers
		this.$content.on("change", "#sqlv-form-tc-name", function () {
			const tcName = $(this).val();
			self.state.newFormData.tc_name = tcName;
			if (!tcName) {
				$("#sqlv-form-terms").val("").show();
				$("#sqlv-tc-preview-box").hide().empty();
				self.state.newFormData.terms = "";
				return;
			}
			const found = (self.tcTemplates || []).find(t => t.name === tcName);
			if (found && found.terms) {
				self.state.newFormData.terms = found.terms;
				$("#sqlv-form-terms").val(found.terms);
				$("#sqlv-tc-preview-box").html(found.terms).show();
				$("#sqlv-form-terms").hide();
				$("#sqlv-tc-toggle-edit-btn").text(__("Edit Terms"));
			} else {
				frappe.call({
					method: "erpnext.setup.doctype.terms_and_conditions.terms_and_conditions.get_terms_and_conditions",
					args: { template_name: tcName },
					callback: function (res) {
						const terms = (res && res.message) || "";
						self.state.newFormData.terms = terms;
						$("#sqlv-form-terms").val(terms);
						$("#sqlv-tc-preview-box").html(terms).show();
						$("#sqlv-form-terms").hide();
						$("#sqlv-tc-toggle-edit-btn").text(__("Edit Terms"));
					}
				});
			}
		});

		this.$content.on("click", "#sqlv-tc-toggle-edit-btn", function () {
			if ($("#sqlv-form-terms").is(":visible")) {
				$("#sqlv-form-terms").hide();
				$("#sqlv-tc-preview-box").html($("#sqlv-form-terms").val()).show();
				$(this).text(__("Edit Terms"));
			} else {
				$("#sqlv-tc-preview-box").hide();
				$("#sqlv-form-terms").show().focus();
				$(this).text(__("Preview Terms"));
			}
		});

		this.$content.on("input", "#sqlv-form-terms", function () {
			self.state.newFormData.terms = $(this).val();
		});

		// Autocomplete Source & Supplier with immediate click/focus triggers
		this.$content.on("focus click", "#sqlv-form-opp-input", function (e) {
			e.stopPropagation();
			const q = $(this).val();
			self.triggerOppDropdown(q);
		});

		let oppSearchTimer = null;
		this.$content.on("input", "#sqlv-form-opp-input", function () {
			const q = $(this).val();
			clearTimeout(oppSearchTimer);
			oppSearchTimer = setTimeout(() => {
				self.triggerOppDropdown(q);
			}, 200);
		});

		this.$content.on("focus click", "#sqlv-form-qtn-input", function (e) {
			e.stopPropagation();
			const q = $(this).val();
			self.triggerQtnDropdown(q);
		});

		let qtnSearchTimer = null;
		this.$content.on("input", "#sqlv-form-qtn-input", function () {
			const q = $(this).val();
			clearTimeout(qtnSearchTimer);
			qtnSearchTimer = setTimeout(() => {
				self.triggerQtnDropdown(q);
			}, 200);
		});

		this.$content.on("focus click", "#sqlv-form-supplier-input", function (e) {
			e.stopPropagation();
			const q = $(this).val();
			self.triggerSupplierDropdown(q);
		});

		let suppSearchTimer = null;
		this.$content.on("input", "#sqlv-form-supplier-input", function () {
			const q = $(this).val();
			$(this).removeAttr("data-supplier-id");
			clearTimeout(suppSearchTimer);
			suppSearchTimer = setTimeout(() => {
				self.triggerSupplierDropdown(q);
			}, 200);
		});

		this.$content.on("click", ".sqlv-dropdown-item", function (e) {
			e.stopPropagation();
			const type = $(this).data("type");
			const name = $(this).data("name");
			const title = $(this).data("title");

			if (type === "opp") {
				self.loadOpportunityContext(name);
			} else if (type === "qtn") {
				self.loadQuotationContext(name);
			} else if (type === "supp") {
				self.state.newFormData.supplier = name;
				self.state.newFormData.supplier_name = title || name;
				$("#sqlv-form-supplier-input").val(title || name).attr("data-supplier-id", name);
				$("#sqlv-supp-dropdown").hide();
				const cur = $(this).data("currency");
				const terms = $(this).data("terms");
				if (cur) {
					self.state.newFormData.currency = cur;
					$("#sqlv-form-currency").val(cur);
				}
				if (terms) {
					self.state.newFormData.payment_terms_template = terms;
					$("#sqlv-form-pay-terms").val(terms);
				}
			}
		});

		this.$content.on("click", "#sqlv-wiz-unlink-opp", function () {
			self.state.newFormData.opportunity = "";
			self.autofillSubject("");
			$("#sqlv-form-opp-input").val("");
			$("#sqlv-opp-context-card").hide().empty();
			$("#sqlv-suggested-suppliers-wrap").hide().empty();
			$("#sqlv-wiz-carried-hint").empty();
			self.state.newFormData.items = [];
			self.renderWizItems();
			self.recalcWizTotals();
		});

		this.$content.on("click", ".sqlv-btn-link-qtn", function () {
			const qtn = $(this).data("qtn");
			if (qtn) {
				self.loadQuotationContext(qtn);
			}
		});

		this.$content.on("click", ".sqlv-suggested-supp-btn", function () {
			const supp = $(this).data("supp");
			const cur = $(this).data("currency");
			const terms = $(this).data("terms");
			const suppTitle = $(this).find("span").first().text().trim() || supp;
			self.state.newFormData.supplier = supp;
			self.state.newFormData.supplier_name = suppTitle;
			$("#sqlv-form-supplier-input").val(suppTitle).attr("data-supplier-id", supp);
			if (cur) {
				self.state.newFormData.currency = cur;
				$("#sqlv-form-currency").val(cur);
			}
			if (terms) {
				self.state.newFormData.payment_terms_template = terms;
				$("#sqlv-form-pay-terms").val(terms);
			}
			frappe.show_alert({ message: `Supplier ${supp} selected`, indicator: "blue" });
		});

		this.$content.on("click", "#sqlv-form-add-item-btn", function () {
			const $box = $("#sqlv-item-search-box");
			$box.toggle();
			if ($box.is(":visible")) {
				$("#sqlv-wiz-item-search-input").val("").focus();
				self.performItemSearch("");
			}
		});

		let itemSearchTimer = null;
		this.$content.on("input", "#sqlv-wiz-item-search-input", function () {
			const q = $(this).val();
			clearTimeout(itemSearchTimer);
			itemSearchTimer = setTimeout(() => {
				self.performItemSearch(q);
			}, 250);
		});

		this.$content.on("click", ".sqlv-wiz-pick-item", function () {
			const code = $(this).data("code");
			const name = $(this).data("name") || code;
			const desc = $(this).data("desc") || "";
			const uom = $(this).data("uom") || "Nos";
			const buyRate = flt($(this).data("buyRate") || 0);
			const sellRate = flt($(this).data("sellRate") || buyRate);

			self.state.newFormData.items.push({
				item_code: code,
				item_name: name,
				description: desc,
				qty: 1,
				uom: uom,
				rate: buyRate,
				selling_rate: sellRate,
				amount: buyRate,
				recommended_: 0
			});

			$("#sqlv-item-dropdown").hide();
			$("#sqlv-wiz-item-search-input").val("");
			$("#sqlv-item-search-box").hide();

			self.renderWizItems();
			self.recalcWizTotals();
		});

		this.$content.on("click", ".sqlv-wiz-item-del", function () {
			const idx = cint($(this).data("idx"));
			self.state.newFormData.items.splice(idx, 1);
			self.renderWizItems();
			self.recalcWizTotals();
		});

		this.$content.on("input", ".sqlv-wiz-rate-input", function () {
			const idx = cint($(this).data("idx"));
			const rate = flt($(this).val());
			if (self.state.newFormData.items[idx]) {
				self.state.newFormData.items[idx].rate = rate;
				self.state.newFormData.items[idx].amount = rate * flt(self.state.newFormData.items[idx].qty);
				$(`.sqlv-wiz-amount-cell[data-idx="${idx}"]`).text(self.formatINR(self.state.newFormData.items[idx].amount));
				self.updateItemRowMargin(idx);
				self.recalcWizTotals();
			}
		});

		this.$content.on("input", ".sqlv-wiz-qty-input", function () {
			const idx = cint($(this).data("idx"));
			const qty = flt($(this).val());
			if (self.state.newFormData.items[idx]) {
				self.state.newFormData.items[idx].qty = qty;
				self.state.newFormData.items[idx].amount = flt(self.state.newFormData.items[idx].rate) * qty;
				$(`.sqlv-wiz-amount-cell[data-idx="${idx}"]`).text(self.formatINR(self.state.newFormData.items[idx].amount));
				self.updateItemRowMargin(idx);
				self.recalcWizTotals();
			}
		});

		this.$content.on("input", ".sqlv-wiz-selling-rate-input", function () {
			const idx = cint($(this).data("idx"));
			const sRate = flt($(this).val());
			if (self.state.newFormData.items[idx]) {
				self.state.newFormData.items[idx].selling_rate = sRate;
				self.updateItemRowMargin(idx);
				self.recalcWizTotals();
			}
		});

		this.$content.on("input", ".sqlv-wiz-desc-input", function () {
			const idx = cint($(this).data("idx"));
			if (self.state.newFormData.items[idx]) {
				self.state.newFormData.items[idx].description = $(this).val();
			}
		});

		this.$content.on("change", ".sqlv-wiz-rec-chk", function () {
			const idx = cint($(this).data("idx"));
			if (self.state.newFormData.items[idx]) {
				self.state.newFormData.items[idx].recommended_ = $(this).is(":checked") ? 1 : 0;
			}
		});

		this.$content.on("change", "#sqlv-form-pay-terms", function () {
			self.state.newFormData.payment_terms_template = $(this).val();
		});

		$(document).off("click.sqlv_dropdowns").on("click.sqlv_dropdowns", function (e) {
			if (!$(e.target).closest("#sqlv-form-opp-input, #sqlv-opp-dropdown").length) {
				$("#sqlv-opp-dropdown").hide();
			}
			if (!$(e.target).closest("#sqlv-form-qtn-input, #sqlv-qtn-dropdown").length) {
				$("#sqlv-qtn-dropdown").hide();
			}
			if (!$(e.target).closest("#sqlv-form-supplier-input, #sqlv-supp-dropdown").length) {
				$("#sqlv-supp-dropdown").hide();
			}
			if (!$(e.target).closest("#sqlv-wiz-item-search-input, #sqlv-item-dropdown, #sqlv-form-add-item-btn").length) {
				$("#sqlv-item-dropdown").hide();
			}
		});
	}

	/* =========================================================================
	   LIST VIEW LOGIC & opp_list_v3 MODEL INTEGRATION
	   ========================================================================= */
	loadListData() {
		const self = this;
		this.$content.find("#sqlv-tbody").html('<tr><td colspan="9" style="text-align:center; padding:30px; color:#8a90ad;">Loading quotations...</td></tr>');

		return frappe.call({
			method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.get_supplier_quotation_list_data",
			args: {
				status: this.state.status,
				suppliers: JSON.stringify(this.state.suppliers),
				ids: JSON.stringify(this.state.ids),
				owners: JSON.stringify(this.state.owners),
				search: this.state.search,
				sort_field: this.state.sortField,
				sort_order: this.state.sortOrder,
				page: this.state.page,
				page_size: this.state.pageSize,
				advanced_filters: JSON.stringify(this.state.adv)
			},
			callback: function (r) {
				if (r.exc) {
					self.$content.find("#sqlv-tbody").html('<tr><td colspan="9" style="text-align:center; padding:30px; color:#b91c1c;">Failed to load quotations.</td></tr>');
					return;
				}

				const data = r.message || {};
				self.state.totalCount = data.total_count || 0;
				self.dynamicStatuses = data.statuses || [];
				self.availableSuppliers = data.available_suppliers || [];
				self.availableOwners = data.available_owners || [];

				// Render KPIs + context badge
				self.renderKPIs(data.kpis, data.kpi_context, data.kpi_context_label);

				// Update count badge in list header and filter bar
				self.$content.find('#sqlv-list-view [data-l="rc"]').html(`<strong>${self.state.totalCount}</strong>`);

				// Render Filter Bar Buttons (4 equal-width quick filters on left, more on right)
				self.renderListBar();

				// Render Chips
				self.renderListChips();

				// Render Table Rows
				self.renderTableRows(data.records || []);

				// Render Footer & Pagination (opp_list_v3 model)
				self.renderFooter();

				// Keep URL synchronized with active filters
				self.updateUrlWithFilters();
			}
		});
	}



	/* =========================================================================
   COMPARE PRICES VIEW
   ========================================================================= */
	loadCompareView() {
		const self = this;
		const opp = this.state.cmpOpp || "";
		this.$content.find("#sqlv-cmp-body").html(
			`<div class="sqlv-cmp-empty"><span>Loading supplier quotations…</span></div>`
		);

		return frappe.call({
			method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.get_sq_compare_data",
			args: { opportunity: opp },
			callback(r) {
				const data = (r && r.message) || {};
				self.cmpData = data;
				self.renderCmpFilter(data.opportunities || []);

				const $title = self.$content.find("#sqlv-cmp-title");
				const $sub = self.$content.find("#sqlv-cmp-sub");

				if (!opp || !data.opportunity) {
					$title.text("Compare prices");
					$sub.html(`Buying <span class="sep">/</span> Supplier Quotations <span class="sep">/</span> <b>Compare prices</b>`);
					self.$content.find("#sqlv-cmp-body").html(`
						<div class="sqlv-cmp-empty">
							<b>${opp ? "No supplier quotations for " + frappe.utils.escape_html(opp) : "Pick an opportunity"}</b>
							<span>Choose an Opportunity ID to compare its supplier quotations, product by product.</span>
						</div>`);
					return;
				}

				const o = data.opportunity;
				const esc = frappe.utils.escape_html;
				$title.text(`${o.name}${o.customer_name ? " · " + o.customer_name : ""}`);
				$sub.html(`${(data.products || []).length} products <span class="sep">·</span> ${data.supplier_count || 0} suppliers quoted <span class="sep">·</span> ${data.sq_count || 0} supplier quotations${o.status ? ` <span class="sep">·</span> ${esc(o.status)}` : ""}`);

				self.renderCmpBody(data);
			}
		});
	}

	renderCmpFilter(opps = []) {
		const esc = frappe.utils.escape_html;
		const cur = this.state.cmpOpp || "";
		let found = false;
		const opts = opps.map((o) => {
			const left = Math.max(0, (o.product_count || 0) - (o.final_count || 0));
			const tag = left ? `${left} to decide` : "all final";
			if (o.name === cur) found = true;
			return `<option value="${esc(o.name)}" ${o.name === cur ? "selected" : ""}>${esc(o.name)}${o.customer_name ? " · " + esc(o.customer_name) : ""} · ${tag}</option>`;
		}).join("");
		const extra = (cur && !found) ? `<option value="${esc(cur)}" selected>${esc(cur)}</option>` : "";

		this.$content.find("#sqlv-cmp-filter").html(`
			<label class="sqlv-cmp-flabel">Opportunity ID
				<select id="sqlv-cmp-opp" class="sqlv-cmp-select">
					<option value="">Select opportunity…</option>${extra}${opts}
				</select>
			</label>
			<span class="sqlv-cmp-fhint">${opps.length} opportunities with supplier quotes · prices are compared for one opportunity at a time</span>
		`);
	}

	renderCmpBody(data) {
		const products = data.products || [];
		let quotes = 0, best = 0, finals = 0, saved = 0;

		products.forEach((p) => {
			const priced = (p.quotes || []).filter((q) => flt(q.rate) > 0);
			quotes += priced.length;
			if (priced.length) {
				const totals = priced.map((q) => flt(q.amount));
				best += Math.min(...totals);
				const fin = priced.find((q) => q.recommended);
				if (fin) {
					finals++;
					saved += Math.max(...totals) - flt(fin.amount);
				}
			}
		});

		const lakh = (v) => (v >= 1e7 ? `₹${(v / 1e7).toFixed(2)} Cr` : v >= 1e5 ? `₹${(v / 1e5).toFixed(2)}L` : this.formatINR(v));
		const left = products.length - finals;

		this.$content.find("#sqlv-cmp-body").html(`
			<div class="sqlv-kpis-grid">
				<div class="sqlv-kpi-card" style="background:#eef0ff; border-color:#dde2f8;">
					<div class="sqlv-kpi-val" style="color:#3730a3;">${products.length}</div>
					<div class="sqlv-kpi-lbl">Products</div>
					<div class="sqlv-kpi-sub">in this opportunity</div>
				</div>
				<div class="sqlv-kpi-card" style="background:#fff4e6; border-color:#fde1c3;">
					<div class="sqlv-kpi-val" style="color:#b45309;">${quotes}</div>
					<div class="sqlv-kpi-lbl">Quotes received</div>
					<div class="sqlv-kpi-sub">from ${data.supplier_count || 0} suppliers</div>
				</div>
				<div class="sqlv-kpi-card" style="background:#d9f7ea; border-color:#bbf0d8;">
					<div class="sqlv-kpi-val" style="color:#065f46;">${lakh(best)}</div>
					<div class="sqlv-kpi-lbl">Best possible buying</div>
					<div class="sqlv-kpi-sub">if lowest is picked for every product</div>
				</div>
				<div class="sqlv-kpi-card" style="background:#eff6ff; border-color:#dbeafe;">
					<div class="sqlv-kpi-val" style="color:#1d4ed8;">${finals} / ${products.length}</div>
					<div class="sqlv-kpi-lbl">Final prices chosen</div>
					<div class="sqlv-kpi-sub">${left ? left + " to decide" : "all decided"}</div>
				</div>
				<div class="sqlv-kpi-card" style="background:#ecfdf5; border-color:#bbf7d0;">
					<div class="sqlv-kpi-val" style="color:#047857;">${this.formatINR(saved)}</div>
					<div class="sqlv-kpi-lbl">Saved so far</div>
					<div class="sqlv-kpi-sub">vs highest quote</div>
				</div>
			</div>
			<div id="sqlv-cmp-cards"></div>
			<div id="sqlv-cmp-final"></div>
		`);
		this.renderCmpCards(products);
		this.renderCmpFinal(products);
	}


	renderCmpCards(products = []) {
		const esc = frappe.utils.escape_html;
		const $box = this.$content.find("#sqlv-cmp-cards");

		if (!products.length) {
			$box.html(`<div class="sqlv-cmp-empty"><b>No items quoted yet</b><span>Supplier quotations for this opportunity have no item rows.</span></div>`);
			return;
		}

		const initials = (s) => String(s || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
		const avColors = [["#fff1e6", "#c2410c"], ["#fce7f3", "#be185d"], ["#e6f6f4", "#0f766e"], ["#f3e8ff", "#6d28d9"], ["#e0f2fe", "#0369a1"], ["#fef9c3", "#a16207"]];
		const avStyle = (s) => { let h = 0; String(s || "").split("").forEach((c) => { h = (h * 31 + c.charCodeAt(0)) % 997; }); const c = avColors[h % avColors.length]; return `background:${c[0]};color:${c[1]};`; };

		const html = products.map((p, pi) => {
			const quotes = p.quotes || [];
			const priced = quotes.filter((q) => flt(q.rate) > 0);
			const low = priced.length ? Math.min(...priced.map((q) => flt(q.rate))) : 0;
			const high = priced.length ? Math.max(...priced.map((q) => flt(q.rate))) : 0;
			const lowQ = priced.find((q) => flt(q.rate) === low);
			const fin = priced.find((q) => q.recommended);
			const qty = flt(p.qty) || 1;
			const desc = this.stripHtml(p.description || "").slice(0, 90);
			const subParts = [p.item_code, desc && desc !== p.item_name ? desc : "", p.brand, `${priced.length} of ${quotes.length} quotes received`].filter(Boolean);

			const pill = fin
				? `<span class="sqlv-pc-pill fin">✓ Final: ${esc(fin.supplier_name)}</span>`
				: `<span class="sqlv-pc-pill todo">No final price yet</span>`;

			const rows = quotes.map((q) => {
				const rate = flt(q.rate);
				const hasRate = rate > 0;
				const isLow = hasRate && rate === low;
				const isFin = hasRate && !!q.recommended;
				const vs = !hasRate ? "" : (isLow ? "—" : `+${(((rate - low) / low) * 100).toFixed(1)}%`);
				const lead = q.lead_time_days ? `${q.lead_time_days} day${q.lead_time_days > 1 ? "s" : ""}` : "—";
				const valid = !q.valid_till ? "—"
					: q.expired ? `<span class="sqlv-pc-exp">Expired ${this.formatDayMonth(q.valid_till)}</span>`
						: this.formatDayMonth(q.valid_till);
				const tag = isFin ? `<span class="sqlv-pc-tag fin">✓ FINAL</span>` : (isLow ? `<span class="sqlv-pc-tag low">LOWEST</span>` : "");

				let act;
				if (!hasRate) {
					act = `<button class="sqlv-pc-btn ghost" data-cmp-sq="${esc(q.sq)}">Open quote</button>`;
				} else if (isFin) {
					act = `<button class="sqlv-pc-btn final" data-cmp-act="unfinal" data-row="${esc(q.row_name)}" data-pi="${pi}">✓ Final price</button>`;
				} else if (q.expired) {
					act = `<button class="sqlv-pc-btn ghost" data-cmp-act="revalidate" data-sq="${esc(q.sq)}">Ask to revalidate</button>`;
				} else {
					act = `<button class="sqlv-pc-btn" data-cmp-act="final" data-row="${esc(q.row_name)}" data-pi="${pi}">Select as final</button>`;
				}

				const cls = ["sqlv-pc-row", isFin ? "is-fin" : "", isLow && !isFin ? "is-low" : "", q.expired && !isFin ? "is-exp" : ""].filter(Boolean).join(" ");
				return `
					<div class="${cls}">
						<span class="sqlv-pc-sup">
							<span class="sqlv-pc-av" style="${avStyle(q.supplier_name)}">${esc(initials(q.supplier_name))}</span>
							<span class="sqlv-pc-supn"><b>${esc(q.supplier_name)}</b>${q.supplier_group ? `<span class="sqlv-pc-grp">${esc(q.supplier_group)}</span>` : ""}</span>
						</span>
						<a href="#" class="sqlv-pc-sq" data-cmp-sq="${esc(q.sq)}">${esc(q.sq)}</a>
						<span class="sqlv-pc-num ${isFin || isLow ? "good" : ""}">${hasRate ? this.formatINR(rate) : `<i class="sqlv-pc-wait">No rate entered</i>`} ${tag}</span>
						<span class="sqlv-pc-num">${hasRate ? this.formatINR(rate * qty) : "—"}</span>
						<span class="sqlv-pc-num ${vs && vs !== "—" ? "warn" : ""}">${vs || "—"}</span>
						<span>${lead}</span>
						<span>${valid}</span>
						<span class="sqlv-pc-act">${act}</span>
					</div>`;
			}).join("");

			let foot = "";
			if (priced.length) {
				const spread = high - low;
				const left = `Lowest ${this.formatINR(low)} (${esc(lowQ ? lowQ.supplier_name : "")}) · highest ${this.formatINR(high)} · spread ${this.formatINR(spread)} per unit`;
				const right = fin
					? `<b class="good">Saving ${this.formatINR((high - flt(fin.rate)) * qty)} vs highest</b>`
					: `<span class="muted">Pick a final price to see the saving</span>`;
				foot = `<div class="sqlv-pc-foot"><span>${left}</span>${right}</div>`;
			}

			return `
				<div class="sqlv-card sqlv-pc">
					<div class="sqlv-pc-head">
						<span class="sqlv-pc-no">${pi + 1}</span>
						<span class="sqlv-pc-title"><b>${esc(p.item_name || p.item_code)}</b><span>${subParts.map(esc).join(" · ")}</span></span>
						${pill}
					</div>
					<div class="sqlv-pc-scroll">
						<div class="sqlv-pc-grid">
							<div class="sqlv-pc-row sqlv-pc-th">
								<span>Supplier</span><span>Quotation</span><span class="r">Unit rate</span><span class="r">Total (qty ${qty})</span><span class="r">Vs lowest</span><span>Lead time</span><span>Valid till</span><span class="r">Action</span>
							</div>
							${rows}
						</div>
					</div>
					${foot}
				</div>`;
		}).join("");

		$box.html(html);
	}

	renderCmpFinal(products = []) {
		const esc = frappe.utils.escape_html;
		const $box = this.$content.find("#sqlv-cmp-final");
		if (!products.length) { $box.empty(); return; }

		let total = 0, saved = 0, nFin = 0;
		const pos = {};
		const rows = products.map((p) => {
			const priced = (p.quotes || []).filter((q) => flt(q.rate) > 0);
			const fin = priced.find((q) => q.recommended);
			const qty = flt(p.qty) || 1;
			if (!fin) {
				return `<div class="sqlv-fs-row"><b>${esc(p.item_name || p.item_code)}</b><span class="sqlv-fs-none">Not selected yet</span><span class="r">—</span><span class="r">—</span><span class="r good">—</span></div>`;
			}
			const high = Math.max(...priced.map((q) => flt(q.rate)));
			const amt = flt(fin.rate) * qty;
			const sv = (high - flt(fin.rate)) * qty;
			total += amt; saved += sv; nFin++;
			pos[fin.supplier_name] = 1;
			return `<div class="sqlv-fs-row"><b>${esc(p.item_name || p.item_code)}</b><span class="sqlv-fs-sup">${esc(fin.supplier_name)} · ${esc(fin.sq)}</span><span class="r">${this.formatINR(fin.rate)}</span><b class="r">${this.formatINR(amt)}</b><span class="r good">${sv > 0 ? this.formatINR(sv) : "—"}</span></div>`;
		}).join("");

		const all = nFin === products.length;
		const nPo = Object.keys(pos).length;
		const oppId = (this.cmpData && this.cmpData.opportunity && this.cmpData.opportunity.name) || "";

		$box.html(`
			<div class="sqlv-card sqlv-fs">
				<div class="sqlv-fs-head">
					<b>Final selection</b>
					<span class="sqlv-fs-pill ${all ? "done" : ""}">${nFin} of ${products.length} final</span>
					<span class="sqlv-fs-note">Final prices become buying rates · one PO per supplier</span>
				</div>
				<div class="sqlv-fs-row sqlv-fs-th"><span>Product</span><span>Final supplier</span><span class="r">Unit rate</span><span class="r">Total</span><span class="r">Saved vs highest</span></div>
				${rows}
				<div class="sqlv-fs-foot">
					<span>Total buying <b class="big">${this.formatINR(total)}</b></span>
					<span>Saved vs highest quotes <b class="good">${this.formatINR(saved)}</b></span>
					<span>${nPo ? `${nPo} purchase order${nPo > 1 ? "s" : ""} (${Object.keys(pos).map(esc).join(", ")})` : ""}</span>
					<button class="sqlv-fs-apply" data-cmp-act="apply" ${all ? "" : "disabled"} title="${all ? "" : "Pick a final price for every product first"}">Use final prices in ${esc(oppId)}</button>
				</div>
			</div>
		`);
	}

	/* -------------------------------------------------------------------------
	   Filter Bar Rendering (opp_list_v3 model with 4 equal-width buttons on left,
	   Advanced & Saved + Count Badge on right)
	   ------------------------------------------------------------------------- */
	renderListBar() {
		const $f = this.$content.find('#sqlv-list-view [data-l="fbtns"]');
		const chev = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6l6 -6"></path></svg>`;
		const bd = (n) => (n ? `<span class="bd">${n}</span>` : "");

		const nIds = (this.state.ids || []).length;
		const nSups = (this.state.suppliers || []).length;
		const nOwners = (this.state.owners || []).length;
		const statusText = (!this.state.status || this.state.status === "All") ? "Status" : "Status: " + frappe.utils.escape_html(this.state.status);

		// 4 Quick Filter Buttons on LEFT with equal width: ID, Supplier, Owner, Status
		$f.html(`
			<span class="sqlv-fb"><button class="sqlv-fbtn ${nIds ? "on" : ""}" data-pick="id"><span class="lbl">ID</span>${bd(nIds)}${chev}</button></span>
			<span class="sqlv-fb"><button class="sqlv-fbtn ${nSups ? "on" : ""}" data-pick="supplier"><span class="lbl">Supplier</span>${bd(nSups)}${chev}</button></span>
			<span class="sqlv-fb"><button class="sqlv-fbtn ${nOwners ? "on" : ""}" data-pick="owner"><span class="lbl">Owner</span>${bd(nOwners)}${chev}</button></span>
			<span class="sqlv-fb"><button class="sqlv-fbtn ${this.state.status && this.state.status !== "All" ? "on" : ""}" data-pick="status"><span class="lbl">${statusText}</span>${chev}</button></span>
		`);

		// Bind quick filter clicks
		$f.off("click.sqlvf").on("click.sqlvf", "[data-pick]", (e) => {
			e.stopPropagation();
			const kind = $(e.currentTarget).data("pick");
			const $host = $(e.currentTarget).parent();
			const wasOpen = $host.find(".sqlv-pop").length;
			this.closePopups(true);
			if (!wasOpen) this.openListPick(kind, $host);
		});

		// Render Advanced & Saved filter buttons on the RIGHT
		this.renderAdvButton();
		this.renderSavedButton();
	}

	renderAdvButton() {
		const $slot = this.$content.find('#sqlv-list-view [data-l="more"]');
		const nAdv = (this.state.adv || []).length;
		const chev = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6l6 -6"></path></svg>`;
		const bd = (n) => (n ? `<span class="bd">${n}</span>` : "");

		$slot.html(`
			<span class="sqlv-fb" data-l="advwrap"><button class="sqlv-fbtn ${nAdv ? "on" : ""}" data-l="advbtn">
				<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 6h16M7 12h10M10 18h4"></path></svg>
				<span class="lbl">filter</span>${bd(nAdv)}${chev}
			</button></span>
		`);

		$slot.find('[data-l="advbtn"]').off("click").on("click", (e) => {
			e.stopPropagation();
			const $w = $slot.find('[data-l="advwrap"]');
			const wasOpen = $w.find(".sqlv-pop").length;
			this.closePopups();
			if (!wasOpen) this.openAdv($w);
		});
	}

	renderSavedButton() {
		const $slot = this.$content.find('#sqlv-list-view [data-l="more"]');
		const activeSaved = this.state.activeSaved;
		const chev = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6l6 -6"></path></svg>`;

		const $w = $(`
			<span class="sqlv-fb" data-l="svwrap"><button class="sqlv-fbtn ${activeSaved ? "on" : ""}" data-l="svbtn">
				<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 7v14l-6 -4l-6 4v-14a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4z"></path></svg>
				<span class="lbl">${frappe.utils.escape_html(activeSaved || "Saved filters")}</span>${chev}
			</button></span>
		`).appendTo($slot);

		$w.find('[data-l="svbtn"]').off("click").on("click", (e) => {
			e.stopPropagation();
			const wasOpen = $w.find(".sqlv-pop").length;
			this.closePopups();
			if (!wasOpen) this.openSaved($w);
		});
	}

	adjustPopupPosition($pop) {
		if (!$pop || !$pop.length) return;
		const winW = $(window).width() || window.innerWidth || 1200;
		const winH = $(window).height() || window.innerHeight || 800;
		if (winW <= 768) {
			$pop.css({ left: "", right: "", "max-width": "", width: "" });
			return;
		}
		$pop.css({ left: "", right: "", "max-width": "" });

		const isAdv = $pop.hasClass("sqlv-adv");
		const rect = $pop[0].getBoundingClientRect();
		if (rect.right > winW - 12) {
			$pop.css({ left: "auto", right: "0" });
		}
		const r2 = $pop[0].getBoundingClientRect();
		if (r2.left < 10) {
			const maxW = isAdv ? Math.min(500, winW - 20) : Math.min(320, winW - 20);
			$pop.css({ left: "0", right: "auto", "max-width": maxW + "px" });
		}

		// Ensure popup and its footer action buttons are never pushed below the viewport
		const r3 = $pop[0].getBoundingClientRect();
		if (r3.bottom > winH - 12) {
			const overflow = r3.bottom - (winH - 12);
			const $ls = $pop.find(".ls");
			if ($ls.length) {
				const curH = $ls.height();
				const newH = Math.max(90, curH - overflow);
				$ls.css("max-height", newH + "px");
			}
		}
	}

	closePopups(applyPending = true) {
		if (this._activePickClose) {
			const fn = this._activePickClose;
			this._activePickClose = null;
			fn(applyPending);
			return;
		}
		this.$content.find("#sqlv-list-view .sqlv-pop").remove();
	}

	/* -------------------------------------------------------------------------
	   Popovers: Status, ID, Supplier, Owner, Advanced, Saved
	   ------------------------------------------------------------------------- */
	openListPick(kind, $host) {
		const esc = frappe.utils.escape_html;

		// 1. Status single choice popover
		if (kind === "status") {
			let statuses = this.dynamicStatuses || [];
			const totalAll = statuses.reduce((t, s) => t + (s.count || 0), 0);
			const allOpt = { status: "All", color: "#c3c9de", count: totalAll };

			let opts = [];
			if (this.state.status && this.state.status !== "All") {
				const sel = statuses.filter(s => s.status === this.state.status);
				const rest = statuses.filter(s => s.status !== this.state.status);
				opts = [allOpt, ...sel, ...rest];
			} else {
				opts = [allOpt, ...statuses];
			}

			const $p = $(`<span class="sqlv-pop sqlv-pop-status">${opts.map((s) => `
				<button type="button" class="op ${this.state.status === s.status ? "on" : ""}" data-st="${esc(s.status)}">
					<span class="dot" style="background:${s.color}"></span>
					<b>${s.status === "All" ? "All statuses" : esc(s.status)}</b>
					<span class="n">${s.count !== undefined ? s.count : ""}</span>
				</button>`).join("")}</span>`).appendTo($host);
			this.adjustPopupPosition($p);

			$p.on("click", (e) => e.stopPropagation());
			$p.on("click", "[data-st]", (e) => {
				e.preventDefault();
				e.stopPropagation();
				const chosen = $(e.currentTarget).data("st");
				this.state.status = (chosen === this.state.status) ? "All" : chosen;
				this.state.page = 1;
				this.state.activeSaved = null;
				this.saveCurrentFiltersToStorage();
				$p.remove();
				this.loadListData();
			});
			return;
		}

		// 2. ID / Supplier / Owner searchable multi-select
		const isId = kind === "id";
		const isOwner = kind === "owner";
		const picked = isId ? [...this.state.ids] : (isOwner ? [...this.state.owners] : [...this.state.suppliers]);
		const placeholder = isId ? "Search quotation ID..." : (isOwner ? "Search owner..." : "Search supplier...");
		let isDirty = false;

		const $p = $(`<span class="sqlv-pop">
			<span class="q">
				<input placeholder="${placeholder}" autocomplete="off">
				<button class="q-clear" type="button" style="display:none;" title="Clear search">&times;</button>
			</span>
			<span class="ls"><span style="padding:16px; color:#8a90ad; text-align:center;">Loading…</span></span>
			<span class="ft">
				<button type="button" class="clr">Clear</button>
				<button type="button" class="ok">Done</button>
			</span>
		</span>`).appendTo($host);
		this.adjustPopupPosition($p);
		$p.on("click", (e) => e.stopPropagation());

		const search = async (q) => {
			let items = [];
			const qTrim = (q || "").trim();
			const qLower = qTrim.toLowerCase();

			if (isId) {
				const res = await frappe.call({
					method: "frappe.client.get_list",
					args: {
						doctype: "Supplier Quotation",
						fields: ["name", "supplier_name", "opportunity", "quotation_id"],
						filters: qTrim ? { name: ["like", `%${qTrim}%`] } : {},
						limit_page_length: 50,
						order_by: "modified desc"
					}
				}).catch(() => ({ message: [] }));
				items = (res.message || []).map(r => ({
					id: String(r.name),
					title: r.name,
					sub: r.supplier_name ? `${r.supplier_name}${r.opportunity ? " · " + r.opportunity : ""}` : (r.opportunity || r.quotation_id || "")
				}));

				// Ensure all already-picked items are present in items
				picked.forEach((id) => {
					if (!items.some((it) => String(it.id) === String(id))) {
						if (!qLower || String(id).toLowerCase().includes(qLower)) {
							items.push({
								id: String(id),
								title: String(id),
								sub: "Selected quotation"
							});
						}
					}
				});
			} else if (isOwner) {
				const ownerList = this.availableOwners || [];
				items = ownerList
					.filter(o => !qLower || (o.full_name || o.owner || "").toLowerCase().includes(qLower) || (o.owner || "").toLowerCase().includes(qLower))
					.map(o => ({
						id: String(o.owner),
						title: o.full_name || o.owner,
						sub: `${o.count || 0} quotation${(o.count || 0) === 1 ? "" : "s"} · ${o.owner}`
					}));

				// Ensure all already-picked items are present in items
				picked.forEach((u) => {
					if (!items.some((it) => String(it.id) === String(u))) {
						if (!qLower || String(u).toLowerCase().includes(qLower)) {
							const fullName = (frappe.user_info && frappe.user_info(u) && frappe.user_info(u).fullname) || u;
							items.push({
								id: String(u),
								title: fullName,
								sub: u
							});
						}
					}
				});
			} else {
				const suppList = this.availableSuppliers || [];
				items = suppList
					.filter(s => !qLower || (s.supplier_name || s.supplier || "").toLowerCase().includes(qLower))
					.map(s => ({
						id: String(s.supplier),
						title: s.supplier_name || s.supplier,
						sub: `${s.count || 0} quotation${(s.count || 0) === 1 ? "" : "s"}`
					}));

				// Ensure all already-picked items are present in items
				picked.forEach((s) => {
					if (!items.some((it) => String(it.id) === String(s))) {
						if (!qLower || String(s).toLowerCase().includes(qLower)) {
							items.push({
								id: String(s),
								title: String(s),
								sub: "Selected supplier"
							});
						}
					}
				});
			}

			// Show SELECTED / CHECKED options first at the top, followed by remaining options
			const selectedItems = [];
			const unselectedItems = [];
			items.forEach(it => {
				if (picked.includes(String(it.id))) {
					selectedItems.push(it);
				} else {
					unselectedItems.push(it);
				}
			});

			const sortFn = (a, b) => (a.title || a.id || "").localeCompare(b.title || b.id || "", undefined, { numeric: true, sensitivity: "base" });
			selectedItems.sort(sortFn);
			unselectedItems.sort(sortFn);

			const finalItems = selectedItems.concat(unselectedItems);

			if (!finalItems.length) {
				$p.find(".ls").html('<span style="padding:16px; color:#8a90ad; text-align:center;">No matching results</span>');
				return;
			}

			$p.find(".ls").html(finalItems.map(it => {
				const on = picked.includes(String(it.id));
				return `
					<button type="button" class="it ${on ? "on" : ""}" data-val="${esc(it.id)}">
						<input type="checkbox" class="sqlv-chk" ${on ? "checked" : ""} tabindex="-1" style="pointer-events:none;" />
						<div style="min-width:0;">
							<b style="display:block; font-size:12px; color:var(--sqlv-ink); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(it.title)}</b>
							<span style="display:block; font-size:11px; color:var(--sqlv-subtle); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(it.sub || '')}</span>
						</div>
					</button>
				`;
			}).join(""));

			this.adjustPopupPosition($p);
		};

		search("");

		$p.find(".q input").on("input", (e) => {
			const v = $(e.target).val();
			$p.find(".q-clear").toggle(!!v);
			search(v);
		});

		$p.find(".q-clear").on("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			$p.find(".q input").val("");
			$p.find(".q-clear").hide();
			search("");
		});

		$p.off("click", ".it").on("click", ".it", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const val = String($(e.currentTarget).data("val") || "");
			const idx = picked.indexOf(val);
			let on = false;
			if (idx >= 0) {
				picked.splice(idx, 1);
				on = false;
			} else {
				picked.push(val);
				on = true;
			}
			isDirty = true;
			$(e.currentTarget).toggleClass("on", on).find(".sqlv-chk").prop("checked", on);
		});

		const apply = () => {
			this._activePickClose = null;
			if (isId) this.state.ids = picked.slice();
			else if (isOwner) this.state.owners = picked.slice();
			else this.state.suppliers = picked.slice();
			this.state.page = 1;
			this.state.activeSaved = null;
			this.saveCurrentFiltersToStorage();
			$p.remove();
			this.loadListData();
		};

		this._activePickClose = (shouldApply) => {
			if (shouldApply && isDirty) {
				apply();
			} else {
				$p.remove();
			}
		};

		$p.find(".clr").off("click").on("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			picked.length = 0;
			isDirty = true;
			apply();
		});

		$p.find(".ok").off("click").on("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			apply();
		});
	}

	async advFieldList() {
		if (this.advFields) return this.advFields;
		await new Promise((res) => frappe.model.with_doctype("Supplier Quotation", res));
		const OK = ["Data", "Link", "Select", "Date", "Datetime", "Currency", "Int", "Float", "Percent", "Check", "Small Text", "Text", "Long Text", "Dynamic Link", "Autocomplete", "Duration", "Rating"];
		const meta = frappe.get_meta("Supplier Quotation");

		// 1. Standard + Supplier Quotation parent fields
		const stdParentFields = [
			{ doctype: "Supplier Quotation", fieldname: "name", key: "name", label: "ID", fieldtype: "Link", options: "Supplier Quotation" },
			{ doctype: "Supplier Quotation", fieldname: "supplier", key: "supplier", label: "Supplier", fieldtype: "Link", options: "Supplier" },
			{ doctype: "Supplier Quotation", fieldname: "supplier_name", key: "supplier_name", label: "Supplier Name", fieldtype: "Data" },
			{ doctype: "Supplier Quotation", fieldname: "status", key: "status", label: "Status", fieldtype: "Select", options: "Draft\nSubmitted\nExpired\nCancelled" },
			{ doctype: "Supplier Quotation", fieldname: "docstatus", key: "docstatus", label: "Docstatus", fieldtype: "Int" },
			{ doctype: "Supplier Quotation", fieldname: "owner", key: "owner", label: "Created By", fieldtype: "Link", options: "User" },
			{ doctype: "Supplier Quotation", fieldname: "creation", key: "creation", label: "Created Date", fieldtype: "Datetime" },
			{ doctype: "Supplier Quotation", fieldname: "modified", key: "modified", label: "Last Modified Date", fieldtype: "Datetime" },
			{ doctype: "Supplier Quotation", fieldname: "modified_by", key: "modified_by", label: "Last Modified By", fieldtype: "Link", options: "User" },
		];
		const stdFieldNames = new Set(stdParentFields.map((f) => f.fieldname));

		const parentFields = stdParentFields.concat(
			(meta.fields || [])
				.filter((f) => OK.includes(f.fieldtype) && !stdFieldNames.has(f.fieldname) && f.label)
				.map((f) => ({
					doctype: "Supplier Quotation",
					fieldname: f.fieldname,
					key: f.fieldname,
					label: f.label,
					fieldtype: f.fieldtype,
					options: f.options
				}))
		);

		// 2. Child tables (e.g. items)
		const childTableFields = [];
		const childFields = (meta.fields || []).filter((f) => f.fieldtype === "Table" && f.options);
		for (const cf of childFields) {
			await new Promise((res) => frappe.model.with_doctype(cf.options, res));
			const cm = frappe.get_meta(cf.options);
			if (cm && cm.fields) {
				const cLabel = cf.label || cf.options;
				cm.fields.filter((f) => OK.includes(f.fieldtype) && f.label).forEach((f) => {
					childTableFields.push({
						doctype: cf.options,
						fieldname: f.fieldname,
						key: `${cf.options}:${f.fieldname}`,
						label: `${cLabel}: ${f.label}`,
						fieldtype: f.fieldtype,
						options: f.options
					});
				});
			}
		}

		this.advFields = parentFields.concat(childTableFields);
		return this.advFields;
	}

	advOps(ft) {
		const isDate = ["Date", "Datetime"].includes(ft);
		const isNum = ["Currency", "Int", "Float", "Percent"].includes(ft);
		const isCheck = ft === "Check";
		const isSelect = ft === "Select";
		const isLink = ft === "Link";

		if (isCheck) {
			return [
				["=", __("Equals")],
				["!=", __("Not Equals")],
				["is", __("Is")]
			];
		}

		if (isDate) {
			return [
				["=", __("On")],
				["!=", __("Not On")],
				[">", __("After")],
				["<", __("Before")],
				[">=", __("On or After")],
				["<=", __("On or Before")],
				["Between", __("Between")],
				["Timespan", __("Timespan")],
				["fiscal year", __("Fiscal Year")],
				["is", __("Is")]
			];
		}

		if (isNum) {
			return [
				["=", __("Equals")],
				["!=", __("Not Equals")],
				[">", __("Greater Than")],
				["<", __("Less Than")],
				[">=", __("Greater Than Or Equal To")],
				["<=", __("Less Than Or Equal To")],
				["Between", __("Between")],
				["in", __("In")],
				["not in", __("Not In")],
				["is", __("Is")]
			];
		}

		if (isSelect) {
			return [
				["=", __("Equals")],
				["!=", __("Not Equals")],
				["in", __("In")],
				["not in", __("Not In")],
				["is", __("Is")]
			];
		}

		// Text / Data / Link
		const ops = [
			["=", __("Equals")],
			["!=", __("Not Equals")],
			["like", __("Like")],
			["not like", __("Not Like")],
			["in", __("In")],
			["not in", __("Not In")],
			[">", __("Greater Than")],
			["<", __("Less Than")],
			[">=", __("Greater Than Or Equal To")],
			["<=", __("Less Than Or Equal To")],
			["Between", __("Between")],
			["is", __("Is")]
		];

		if (isLink) {
			ops.push(["descendants of", __("Descendants Of")]);
			ops.push(["not descendants of", __("Not Descendants Of")]);
		}

		return ops;
	}

	async openAdv($host) {
		const esc = frappe.utils.escape_html;
		const fields = await this.advFieldList();
		const fmeta = (fn) => fields.find((f) => f.key === fn || f.fieldname === fn || (f.doctype + ":" + f.fieldname) === fn) || fields[0];

		// working copy: [key, op, value]
		const rows = (this.state.adv || []).map((c) => {
			let key = c[0];
			let op = c[1];
			let val = c[2];
			if (c.length >= 4 && c[0] && c[1]) {
				if (c[0] !== "Supplier Quotation") {
					key = `${c[0]}:${c[1]}`;
				} else {
					key = c[1];
				}
				op = c[2];
				val = c[3];
			}
			const vClean = typeof val === "string" ? val.replace(/^%|%$/g, "") : val;
			const f = fmeta(key);
			return [f ? f.key : key, op, vClean];
		});
		if (!rows.length) rows.push(["grand_total", ">=", ""]);

		const $p = $(`<span class="sqlv-pop sqlv-adv">
			<span class="hd"><b>Advanced filter</b><span>All conditions must match</span></span>
			<span class="rows"></span>
			<span class="af">
				<button class="clr" type="button">Clear all</button>
				<span class="sqlv-adv-acts">
					<button class="cc" type="button">Cancel</button>
					<button class="sv" type="button"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>Save as Filter</button>
					<button class="ap" type="button">Apply</button>
				</span>
			</span>
		</span>`).appendTo($host);
		this.adjustPopupPosition($p);
		$p.on("click", (e) => e.stopPropagation());

		const valInput = (f, op, v) => {
			const opLower = String(op || "").toLowerCase();
			if (opLower === "is") {
				return `<select data-k="v"><option value="set" ${v === "set" ? "selected" : ""}>set</option><option value="not set" ${v === "not set" ? "selected" : ""}>not set</option></select>`;
			}
			if (opLower === "fiscal year") {
				const fys = ["2026-2027", "2025-2026", "2024-2025", "2023-2024", "2022-2023"];
				const curFy = v || fys[0] || "";
				return `<select data-k="v">${fys.map((fy) => `<option value="${esc(fy)}" ${fy === curFy ? "selected" : ""}>${esc(fy)}</option>`).join("")}</select>`;
			}
			if (opLower === "timespan") {
				const spans = [
					["this fiscal year", "This Fiscal Year"],
					["last fiscal year", "Last Fiscal Year"],
					["next fiscal year", "Next Fiscal Year"],
					["this quarter", "This Fiscal Quarter"],
					["last quarter", "Last Fiscal Quarter"],
					["next quarter", "Next Fiscal Quarter"],
					["today", "Today"],
					["yesterday", "Yesterday"],
					["tomorrow", "Tomorrow"],
					["this week", "This Week"],
					["last week", "Last Week"],
					["next week", "Next Week"],
					["this month", "This Month"],
					["last month", "Last Month"],
					["next month", "Next Month"],
					["last 7 days", "Last 7 Days"],
					["last 30 days", "Last 30 Days"],
					["last 60 days", "Last 60 Days"],
					["last 90 days", "Last 90 Days"],
					["this calendar year", "This Calendar Year"],
					["last calendar year", "Last Calendar Year"],
					["next calendar year", "Next Calendar Year"],
				];
				const rawSpan = (v || "this fiscal year").toLowerCase();
				const curSpan = (rawSpan === "this year" || rawSpan === "this fiscal year")
					? "this fiscal year"
					: (rawSpan === "last year" || rawSpan === "last fiscal year")
						? "last fiscal year"
						: (rawSpan === "next year" || rawSpan === "next fiscal year")
							? "next fiscal year"
							: rawSpan;
				return `<select data-k="v">${spans.map(([sp, lbl]) => `<option value="${sp}" ${sp === curSpan ? "selected" : ""}>${lbl}</option>`).join("")}</select>`;
			}
			if (opLower === "between") {
				let v0 = "", v1 = "";
				if (Array.isArray(v)) {
					v0 = v[0] || "";
					v1 = v[1] || "";
				} else if (typeof v === "string" && v.includes(",")) {
					const parts = v.split(",");
					v0 = parts[0].trim();
					v1 = parts[1].trim();
				} else if (v !== undefined && v !== null) {
					v0 = v;
				}
				const isDate = ["Date", "Datetime"].includes(f.fieldtype);
				const isNum = ["Currency", "Int", "Float", "Percent"].includes(f.fieldtype);
				if (isDate) {
					return `<span style="display:inline-flex;align-items:center;gap:4px;width:100%;min-width:0;">
						<input type="date" data-k="v_start" value="${esc(v0)}" style="font-size:11px;padding:0 3px;height:26px;border:1px solid #dde2f3;border-radius:5px;width:calc(50% - 10px);min-width:0;box-sizing:border-box;">
						<span style="font-size:11px;color:#8a90ad;flex-shrink:0;">to</span>
						<input type="date" data-k="v_end" value="${esc(v1)}" style="font-size:11px;padding:0 3px;height:26px;border:1px solid #dde2f3;border-radius:5px;width:calc(50% - 10px);min-width:0;box-sizing:border-box;">
					</span>`;
				}
				return `<span style="display:inline-flex;align-items:center;gap:4px;width:100%;min-width:0;">
					<input ${isNum ? 'type="number"' : 'type="text"'} data-k="v_start" value="${esc(v0)}" placeholder="${isNum ? 'Min' : 'From'}" style="font-size:11px;padding:0 6px;height:26px;border:1px solid #dde2f3;border-radius:5px;width:calc(50% - 10px);min-width:0;box-sizing:border-box;">
					<span style="font-size:11px;color:#8a90ad;flex-shrink:0;">to</span>
					<input ${isNum ? 'type="number"' : 'type="text"'} data-k="v_end" value="${esc(v1)}" placeholder="${isNum ? 'Max' : 'To'}" style="font-size:11px;padding:0 6px;height:26px;border:1px solid #dde2f3;border-radius:5px;width:calc(50% - 10px);min-width:0;box-sizing:border-box;">
				</span>`;
			}
			const targetDoc = (f.fieldtype === "Link" && f.options) ? f.options : (f.fieldname === "name" ? "Supplier Quotation" : null);
			if (targetDoc && !["between", "timespan", "fiscal year", "is"].includes(opLower)) {
				const valStr = Array.isArray(v) ? v.join(", ") : (v === undefined ? "" : v);
				return `<div class="sqlv-v-link-wrap">
					<input type="text" data-k="v" class="sqlv-v-link-input" data-doctype="${esc(targetDoc)}" value="${esc(valStr)}" placeholder="${["in", "not in"].includes(opLower) ? "Select or enter comma-separated" : "Select " + esc(f.label || targetDoc)}" autocomplete="off">
					<div class="sqlv-v-link-menu">
						<div class="sqlv-v-link-list"></div>
					</div>
				</div>`;
			}
			if (["in", "not in"].includes(opLower)) {
				const valStr = Array.isArray(v) ? v.join(", ") : (v === undefined ? "" : v);
				return `<input data-k="v" value="${esc(valStr)}" placeholder="Values separated by commas">`;
			}
			if (f.fieldtype === "Check") return `<select data-k="v"><option value="1" ${v == 1 ? "selected" : ""}>Yes</option><option value="0" ${v == 0 && v !== "" ? "selected" : ""}>No</option></select>`;
			if (f.fieldtype === "Select") {
				const opts = (f.options || "").split("\n").map((o) => o.trim()).filter(Boolean);
				return `<select data-k="v">${opts.map((o) => `<option value="${esc(o)}" ${o === v ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
			}
			if (["Date", "Datetime"].includes(f.fieldtype)) return `<input type="date" data-k="v" value="${esc(v || "")}">`;
			const num = ["Currency", "Int", "Float", "Percent"].includes(f.fieldtype);
			return `<input data-k="v" ${num ? 'type="number"' : ""} value="${esc(v === undefined ? "" : v)}" placeholder="${num ? "Number" : "Text"}">`;
		};

		const draw = () => {
			$p.find(".rows").html(rows.map((r, i) => {
				const f = fmeta(r[0]);
				const ops = this.advOps(f.fieldtype);
				if (!ops.some((o) => o[0].toLowerCase() === String(r[1] || "").toLowerCase())) r[1] = ops[0][0];
				return `<span class="cr" data-i="${i}">
					<span class="lead">${i ? "and" : "where"}</span>
					<div class="sqlv-f-drop">
						<button type="button" class="sqlv-f-btn" data-act="toggle-f">
							<span class="f-txt">${esc(f.label)}</span>
							<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 9l6 6l6 -6"></path></svg>
						</button>
						<div class="sqlv-f-menu">
							<div class="sqlv-f-search-wrap">
								<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2.5"><circle cx="11" cy="11" r="8"></circle><path d="M21 21l-4.35-4.35"></path></svg>
								<input type="text" class="sqlv-f-q" placeholder="Search field..." autocomplete="off">
								<button class="sqlv-f-q-clear" type="button" style="display:none;" title="Clear search" aria-label="Clear search">×</button>
							</div>
							<div class="sqlv-f-list">
								${fields.map((x) => {
					let name = x.label;
					let tag = "";
					if (x.label && x.label.includes(": ")) {
						const parts = x.label.split(": ");
						tag = parts[0];
						name = parts.slice(1).join(": ");
					}
					const isSel = x.key === f.key;
					return `<div class="sqlv-f-opt ${isSel ? 'on' : ''}" data-val="${esc(x.key)}" title="${esc(x.label)}">
										<span class="f-name">${esc(name)}</span>
										${tag ? `<span class="f-tag">${esc(tag)}</span>` : ""}
										${isSel ? `<span class="f-chk">✓</span>` : ""}
									</div>`;
				}).join("")}
								<div class="sqlv-f-empty">No fields match</div>
							</div>
						</div>
					</div>
					<select data-k="op">${ops.map((o) => `<option value="${esc(o[0])}" ${o[0].toLowerCase() === String(r[1] || "").toLowerCase() ? "selected" : ""}>${esc(o[1])}</option>`).join("")}</select>
					${valInput(f, r[1], r[2])}
					<button class="rm" data-rm="${i}" aria-label="Remove condition">×</button>
				</span>`;
			}).join("") + `<button class="add" type="button">+ Add condition</button>`);
		};
		draw();

		$p.on("click", '[data-act="toggle-f"]', (e) => {
			e.stopPropagation();
			const $drop = $(e.currentTarget).closest(".sqlv-f-drop");
			const $cr = $(e.currentTarget).closest(".cr");
			const $menu = $drop.find(".sqlv-f-menu");
			const wasOpen = $menu.hasClass("open");
			$p.find(".sqlv-f-menu, .sqlv-v-link-menu").removeClass("open");
			$p.find(".cr").css("z-index", "");
			if (!wasOpen) {
				$cr.css("z-index", "100");
				$menu.addClass("open");
				$menu.find(".sqlv-f-q").val("").trigger("focus");
				$menu.find(".sqlv-f-q-clear").hide();
				$menu.find(".sqlv-f-opt").show();
			}
		});

		$p.on("click", ".sqlv-f-menu", (e) => e.stopPropagation());

		$p.on("input", ".sqlv-f-q", (e) => {
			const raw = String(e.target.value || "");
			const q = raw.toLowerCase().trim();
			const $menu = $(e.currentTarget).closest(".sqlv-f-menu");
			$menu.find(".sqlv-f-q-clear").toggle(Boolean(raw.length > 0));
			const $list = $menu.find(".sqlv-f-list");
			let count = 0;
			$list.find(".sqlv-f-opt").each(function () {
				const val = String($(this).data("val") || "").toLowerCase();
				const txt = $(this).text().toLowerCase();
				const match = !q || txt.includes(q) || val.includes(q);
				$(this).toggle(match);
				if (match) count++;
			});
			$list.find(".sqlv-f-empty").toggle(count === 0);
		});

		$p.on("click", ".sqlv-f-q-clear", (e) => {
			e.stopPropagation();
			const $wrap = $(e.currentTarget).closest(".sqlv-f-search-wrap");
			const $inp = $wrap.find(".sqlv-f-q");
			$inp.val("").trigger("focus");
			$(e.currentTarget).hide();
			const $menu = $wrap.closest(".sqlv-f-menu");
			$menu.find(".sqlv-f-opt").show();
			$menu.find(".sqlv-f-empty").hide();
		});

		$p.on("click", ".sqlv-f-opt", (e) => {
			e.stopPropagation();
			const i = +$(e.currentTarget).closest(".cr").data("i");
			const v = $(e.currentTarget).data("val");
			const f = fmeta(v);
			const firstOp = this.advOps(f.fieldtype)[0][0];
			const firstOpLower = String(firstOp || "").toLowerCase();
			let initVal = "";
			if (firstOpLower === "is") initVal = "set";
			else if (firstOpLower === "timespan") initVal = "this fiscal year";
			else if (firstOpLower === "fiscal year") initVal = "2026-2027";
			else if (firstOpLower === "between") initVal = ["", ""];
			else if (f.fieldtype === "Check") initVal = "1";
			else if (f.fieldtype === "Select") {
				const firstOpt = (f.options || "").split("\n").map(s => s.trim()).filter(Boolean)[0];
				initVal = firstOpt || "";
			}
			rows[i] = [v, firstOp, initVal];
			draw();
		});

		// Link field dropdown search & select
		let linkSearchTimer = null;
		const fetchLinkOptions = ($wrap, q) => {
			const $inp = $wrap.find(".sqlv-v-link-input");
			const dt = $inp.data("doctype");
			const $menu = $wrap.find(".sqlv-v-link-menu");
			const $list = $wrap.find(".sqlv-v-link-list");
			$list.html(`<div class="sqlv-v-link-loading">Loading...</div>`);
			$menu.addClass("open");
			$wrap.closest(".cr").css("z-index", "100");

			frappe.call({
				type: "GET",
				method: "frappe.desk.search.search_link",
				args: { doctype: dt, txt: q || "", page_length: 25 },
				callback: (r) => {
					const items = (r && r.message) || [];
					if (!items.length) {
						$list.html(`<div class="sqlv-v-link-empty">No results found</div>`);
						return;
					}
					$list.html(items.map((item) => `
						<div class="sqlv-v-link-opt" data-val="${esc(item.value)}">
							<div class="opt-val">${esc(item.value)}</div>
							${item.description && item.description !== item.value ? `<div class="opt-desc">${esc(item.description)}</div>` : ""}
						</div>
					`).join(""));
				}
			});
		};

		$p.on("focus click", ".sqlv-v-link-input", function (e) {
			e.stopPropagation();
			const $wrap = $(this).closest(".sqlv-v-link-wrap");
			$p.find(".sqlv-f-menu").removeClass("open");
			$p.find(".sqlv-v-link-menu").not($wrap.find(".sqlv-v-link-menu")).removeClass("open");
			fetchLinkOptions($wrap, $(this).val());
		});

		$p.on("click", ".sqlv-v-link-menu", (e) => e.stopPropagation());

		$p.on("input", ".sqlv-v-link-input", function () {
			const $wrap = $(this).closest(".sqlv-v-link-wrap");
			const i = +$(this).closest(".cr").data("i");
			const val = $(this).val();
			rows[i][2] = val;
			clearTimeout(linkSearchTimer);
			linkSearchTimer = setTimeout(() => {
				const lastWord = val.includes(",") ? val.split(",").pop().trim() : val.trim();
				fetchLinkOptions($wrap, lastWord);
			}, 250);
		});

		$p.on("click", ".sqlv-v-link-opt", function (e) {
			e.stopPropagation();
			const $wrap = $(this).closest(".sqlv-v-link-wrap");
			const $inp = $wrap.find(".sqlv-v-link-input");
			const $menu = $wrap.find(".sqlv-v-link-menu");
			const i = +$wrap.closest(".cr").data("i");
			const selVal = String($(this).data("val") || "");
			const opLower = String(rows[i] && rows[i][1] || "").toLowerCase();

			if (["in", "not in"].includes(opLower)) {
				const current = ($inp.val() || "").split(",").map(s => s.trim()).filter(Boolean);
				if (!current.includes(selVal)) current.push(selVal);
				const newVal = current.join(", ");
				$inp.val(newVal);
				rows[i][2] = newVal;
			} else {
				$inp.val(selVal);
				rows[i][2] = selVal;
				$menu.removeClass("open");
				$wrap.closest(".cr").css("z-index", "");
			}
		});

		$p.on("click", (e) => {
			if (!$(e.target).closest(".sqlv-f-drop").length) {
				$p.find(".sqlv-f-menu.open").removeClass("open");
			}
			if (!$(e.target).closest(".sqlv-v-link-wrap").length) {
				$p.find(".sqlv-v-link-menu.open").removeClass("open");
			}
			if (!$(e.target).closest(".sqlv-f-drop, .sqlv-v-link-wrap").length) {
				$p.find(".cr").css("z-index", "");
			}
		});

		$p.on("change input", "[data-k]", (e) => {
			const i = +$(e.currentTarget).closest(".cr").data("i");
			const k = $(e.currentTarget).data("k");
			const v = $(e.currentTarget).val();
			if (k === "op") {
				rows[i][1] = v;
				const opLower = String(v || "").toLowerCase();
				if (opLower === "is") rows[i][2] = "set";
				else if (opLower === "timespan") rows[i][2] = "this fiscal year";
				else if (opLower === "fiscal year") rows[i][2] = "2026-2027";
				else if (opLower === "between") rows[i][2] = ["", ""];
				else if (Array.isArray(rows[i][2])) rows[i][2] = "";
				draw();
			} else if (k === "v_start") {
				if (!Array.isArray(rows[i][2])) rows[i][2] = [v, ""];
				else rows[i][2][0] = v;
			} else if (k === "v_end") {
				if (!Array.isArray(rows[i][2])) rows[i][2] = ["", v];
				else rows[i][2][1] = v;
			} else {
				rows[i][2] = v;
			}
		});

		$p.on("click", "[data-rm]", (e) => { rows.splice(+$(e.currentTarget).data("rm"), 1); draw(); });
		$p.on("click", ".add", () => {
			rows.push(["status", "=", "Submitted"]);
			draw();
		});

		$p.find(".cc").on("click", () => $p.remove());

		$p.find(".clr").on("click", () => {
			this.state.adv = [];
			this.state.advLabels = [];
			this.state.page = 1;
			this.updateUrlWithFilters();
			$p.remove();
			this.loadListData();
		});

		const syncAndApplyAdv = () => {
			$p.find(".rows .cr").each(function () {
				const i = +$(this).data("i");
				if (rows[i]) {
					const op = rows[i][1];
					const opLower = String(op || "").toLowerCase();
					if (opLower === "between") {
						const v0 = $(this).find('[data-k="v_start"]').val();
						const v1 = $(this).find('[data-k="v_end"]').val();
						rows[i][2] = [v0, v1];
					} else if (opLower !== "is") {
						const v = $(this).find('[data-k="v"]').val();
						if (v !== undefined) rows[i][2] = v;
					}
				}
			});
			const ok = rows.filter((r) => {
				const opL = String(r[1] || "").toLowerCase();
				if (opL === "is") return true;
				if (opL === "timespan" || opL === "fiscal year") return !!r[2];
				if (opL === "between") {
					if (Array.isArray(r[2])) return (r[2][0] !== "" && r[2][0] !== undefined) || (r[2][1] !== "" && r[2][1] !== undefined);
					return r[2] !== "" && r[2] !== undefined && r[2] !== null;
				}
				return r[2] !== "" && r[2] !== undefined && r[2] !== null;
			});

			this.state.adv = ok.map((r) => {
				const f = fmeta(r[0]);
				let val = r[2];
				const opL = String(r[1] || "").toLowerCase();
				if (["like", "not like"].includes(opL) && typeof val === "string") {
					val = `%${val}%`;
				}
				return [f.doctype || "Supplier Quotation", f.fieldname, r[1], val, f.key];
			});

			this.state.advLabels = ok.map((r) => {
				const f = fmeta(r[0]);
				const val = Array.isArray(r[2]) ? r[2].join(" to ") : String(r[2]);
				return [`${f.label} ${r[1]}`, val];
			});

			this.state.page = 1;
			this.state.activeSaved = null;
			this.updateUrlWithFilters();
			$p.remove();
			this.loadListData();
		};

		$p.find(".ap").on("click", syncAndApplyAdv);

		$p.find(".sv").on("click", () => {
			syncAndApplyAdv();
			frappe.prompt(
				{
					fieldname: "filter_name",
					label: __("Filter Name"),
					fieldtype: "Data",
					reqd: 1,
				},
				async ({ filter_name }) => {
					if (!filter_name) return;
					const me = frappe.session.user;
					const filters = JSON.stringify(this.listFilters());
					await frappe.db.insert({
						doctype: "List Filter",
						reference_doctype: "Supplier Quotation",
						filter_name,
						for_user: me,
						filters
					}).catch(() => { });
					this.state.activeSaved = filter_name;
					frappe.show_alert({ message: __("Filter saved and applied"), indicator: "green" });
					this.renderListBar();
				},
				__("Save as Filter"),
				__("Save & Apply")
			);
		});
	}

	listFilters() {
		const f = [];
		if (this.state.ids && this.state.ids.length) f.push(["Supplier Quotation", "name", "in", this.state.ids]);
		if (this.state.suppliers && this.state.suppliers.length) f.push(["Supplier Quotation", "supplier", "in", this.state.suppliers]);
		if (this.state.owners && this.state.owners.length) f.push(["Supplier Quotation", "owner", "in", this.state.owners]);
		if (this.state.status && this.state.status !== "All") f.push(["Supplier Quotation", "status", "=", this.state.status]);
		(this.state.adv || []).forEach((c) => {
			if (c.length >= 4) {
				f.push([c[0], c[1], c[2], c[3]]);
			} else {
				f.push(["Supplier Quotation", c[0], c[1], c[2]]);
			}
		});
		return f;
	}

	async loadSavedFilters(force) {
		if (this.savedFilters && !force) return this.savedFilters;
		this.savedFilters = await frappe.db.get_list("List Filter", {
			fields: ["name", "filter_name", "filters", "for_user"],
			filters: { reference_doctype: "Supplier Quotation" },
			or_filters: [["for_user", "=", frappe.session.user], ["for_user", "is", "not set"]],
			order_by: "filter_name asc", limit: 100,
		}).catch(() => []);
		return this.savedFilters;
	}

	async openSaved($host) {
		const esc = frappe.utils.escape_html;
		const me = frappe.session.user;
		const $p = $(`<span class="sqlv-pop sqlv-sv">
			<span class="cap">SAVED FILTERS</span>
			<span class="q">
				<input class="sqlv-sv-q" placeholder="Search saved filters..." autocomplete="off" />
				<button class="q-clear sqlv-sv-q-clear" type="button" style="display:none;" title="Clear search" aria-label="Clear search">&times;</button>
			</span>
			<span class="lst"><span class="none" style="padding:12px;color:#8a90ad;display:block;">Loading…</span></span>
			<span class="save">
				<span class="lb">Save current filters</span>
				<span class="sqlv-sv-save-row">
					<input placeholder="${this.listFilters().length ? "Filter name (e.g. My Urgent)" : "Apply some filters first"}" id="sqlv-new-filter-name" />
					<button id="sqlv-btn-save-custom-filter" type="button" ${this.listFilters().length ? "" : "disabled"}>Save</button>
				</span>
			</span>
		</span>`).appendTo($host);
		this.adjustPopupPosition($p);
		$p.on("click", (e) => e.stopPropagation());

		const fields = await this.advFieldList().catch(() => []);
		const label = (fn) => (fields.find((f) => f.fieldname === fn || f.key === fn) || { label: fn }).label;

		const describe = (arr) => arr.map((c) => {
			const fn = c.length >= 4 ? c[1] : c[0];
			const op = c.length >= 4 ? c[2] : c[1];
			const v = c.length >= 4 ? c[3] : c[2];
			let val = "";
			if (Array.isArray(v)) {
				const clean = v.filter((x) => x !== null && x !== undefined && x !== "");
				val = clean.length > 2 ? `${clean.length} selected` : clean.join(", ");
			} else {
				val = String(v === null || v === undefined ? "" : v).replace(/^%|%$/g, "");
			}
			return `${label(fn)} ${op} ${val}`;
		}).join(" · ") || "No conditions";

		const $q = $p.find(".sqlv-sv-q");
		const $qClr = $p.find(".sqlv-sv-q-clear");
		setTimeout(() => $q.trigger("focus"), 0);

		let allSaved = [];
		const renderListItems = () => {
			if (!allSaved.length) {
				$p.find(".lst").html(`<span class="none" style="padding:12px;color:#8a90ad;display:block;">No saved filters yet.</span>`);
				return;
			}
			const q = ($q.val() || "").trim().toLowerCase();
			const rowsHtml = allSaved.reduce((acc, f, idx) => {
				let arr = [];
				try { arr = f.raw ? JSON.parse(f.raw) : (f.adv || []); } catch (e) { arr = []; }
				const descParts = [];
				if (f.status && f.status !== "All") descParts.push(`Status = ${f.status}`);
				const advDesc = describe(arr);
				if (advDesc && advDesc !== "No conditions") descParts.push(advDesc);
				const desc = descParts.join(" · ") || "No conditions";
				if (q && !String(f.name || "").toLowerCase().includes(q) && !desc.toLowerCase().includes(q)) {
					return acc;
				}
				const mine = !f.isDoc || f.for_user === me;
				acc.push(`<div class="it ${this.state.activeSaved === f.name ? "on" : ""}" style="display:flex;align-items:center;justify-content:space-between;padding:6px 10px;">
					<button class="go" data-apply-idx="${idx}" data-apply="${esc(f.name)}" style="background:none;border:none;display:flex;align-items:center;gap:8px;text-align:left;flex:1;min-width:0;cursor:pointer;padding:0;">
						<span class="dot"></span>
						<div style="min-width:0;">
							<b style="display:block;font-size:12px;color:#1e293b;">${esc(f.name)} ${mine ? "" : `<span class="sh" style="font-size:9px;background:#e2e8f0;padding:1px 4px;border-radius:3px;">SHARED</span>`}</b>
							<span class="s" style="display:block;font-size:11px;color:#8a90ad;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(desc)}</span>
						</div>
					</button>
					${f.docname && mine ? `<button class="del" data-del="${esc(f.docname)}" title="Delete" style="background:none;border:none;color:#be123c;font-size:15px;cursor:pointer;padding:0 4px;">&times;</button>` : ""}
				</div>`);
				return acc;
			}, []);
			$p.find(".lst").html(rowsHtml.length ? rowsHtml.join("") : `<span class="none" style="padding:12px;color:#8a90ad;display:block;">No saved filters match.</span>`);
		};

		const draw = async (force) => {
			const list = await this.loadSavedFilters(force);
			allSaved = (this.state.savedFilters || []).concat(list.map(f => ({ name: f.filter_name, docname: f.name, isDoc: true, raw: f.filters, for_user: f.for_user })));
			renderListItems();
		};
		draw();

		$q.on("input", () => {
			$qClr.toggle(Boolean(($q.val() || "").length > 0));
			renderListItems();
		});

		$qClr.on("click", (e) => {
			e.stopPropagation();
			$q.val("").trigger("focus");
			$qClr.hide();
			renderListItems();
		});

		$p.on("click", "[data-apply-idx]", async (e) => {
			e.stopPropagation();
			const idx = parseInt($(e.currentTarget).attr("data-apply-idx"), 10);
			const found = allSaved[idx];
			if (found) {
				let arr = [];
				try { arr = found.raw ? JSON.parse(found.raw) : (found.adv || []); } catch (er) { arr = []; }
				this.state.ids = [];
				this.state.suppliers = [];
				this.state.owners = [];
				this.state.status = (found.status && found.status !== "All") ? found.status : "All";
				this.state.adv = [];
				this.state.advLabels = [];
				this.state.page = 1;

				(Array.isArray(arr) ? arr : []).forEach((c) => {
					if (!Array.isArray(c) || c.length < 3) return;
					const dt = (c.length >= 4 ? c[0] : "Supplier Quotation") || "Supplier Quotation";
					const fn = c.length >= 4 ? c[1] : c[0];
					const op = c.length >= 4 ? c[2] : c[1];
					const v = c.length >= 4 ? c[3] : c[2];
					const opL = String(op || "").toLowerCase().trim();

					if (dt === "Supplier Quotation" && fn === "name" && (opL === "in" || opL === "=")) {
						this.state.ids = [].concat(v || []).map(String).filter(Boolean);
					} else if (dt === "Supplier Quotation" && fn === "supplier" && (opL === "in" || opL === "=")) {
						this.state.suppliers = [].concat(v || []).map(String).filter(Boolean);
					} else if (dt === "Supplier Quotation" && fn === "owner" && (opL === "in" || opL === "=")) {
						this.state.owners = [].concat(v || []).map(String).filter(Boolean);
					} else if (dt === "Supplier Quotation" && fn === "status" && opL === "=") {
						this.state.status = String(v || "All");
					} else {
						const key = dt && dt !== "Supplier Quotation" ? `${dt}:${fn}` : fn;
						this.state.adv.push([dt, fn, op, v, key]);
						const valDisplay = Array.isArray(v)
							? v.filter((x) => x !== null && x !== undefined && x !== "").join(", ")
							: String(v === null || v === undefined ? "" : v).replace(/^%|%$/g, "");
						this.state.advLabels.push([`${label(fn)} ${op}`, valDisplay]);
					}
				});
				this.state.activeSaved = found.name;
				this.updateUrlWithFilters();
				$p.remove();
				this.loadListData();
			}
		});

		$p.on("click", "[data-del]", async (e) => {
			e.stopPropagation();
			const docname = $(e.currentTarget).attr("data-del");
			frappe.confirm(__("Are you sure you want to delete this saved filter?"), async () => {
				await frappe.db.delete_doc("List Filter", docname);
				await this.loadSavedFilters(true);
				draw(true);
				frappe.show_alert({ message: __("Filter deleted"), indicator: "green" });
			});
		});

		const saveCurrentFilter = async () => {
			const filter_name = ($p.find("#sqlv-new-filter-name").val() || "").trim();
			if (!filter_name || !this.listFilters().length) return;
			const filters = JSON.stringify(this.listFilters());
			await this.loadSavedFilters();
			const existing = (this.savedFilters || []).find((x) => x.filter_name === filter_name && x.for_user === me);
			if (existing) {
				await frappe.db.set_value("List Filter", existing.name, "filters", filters);
			} else {
				await frappe.db.insert({
					doctype: "List Filter",
					reference_doctype: "Supplier Quotation",
					filter_name,
					for_user: me,
					filters
				}).catch(() => { });
			}
			this.state.activeSaved = filter_name;
			await this.loadSavedFilters(true);
			$p.remove();
			frappe.show_alert({ message: `Filter "${filter_name}" saved`, indicator: "green" });
			this.renderListBar();
		};

		$p.find("#sqlv-btn-save-custom-filter").on("click", saveCurrentFilter);
		$p.find("#sqlv-new-filter-name").on("keydown", (e) => {
			if (e.key === "Enter") saveCurrentFilter();
		});
	}

	/* -------------------------------------------------------------------------
	   Filter Chips Rendering (opp_list_v3 model)
	   ------------------------------------------------------------------------- */
	renderListChips() {
		const esc = frappe.utils.escape_html;
		const chips = [];

		(this.state.ids || []).forEach(v => {
			chips.push(["ID", v, () => {
				this.state.ids = this.state.ids.filter(x => x !== v);
			}]);
		});

		(this.state.suppliers || []).forEach(v => {
			chips.push(["Supplier", v, () => {
				this.state.suppliers = this.state.suppliers.filter(x => x !== v);
			}]);
		});

		(this.state.owners || []).forEach(v => {
			const owObj = (this.availableOwners || []).find(o => o.owner === v);
			const label = owObj ? (owObj.full_name || owObj.owner) : v;
			chips.push(["Owner", label, () => {
				this.state.owners = this.state.owners.filter(x => x !== v);
			}]);
		});

		if (this.state.status && this.state.status !== "All") {
			chips.push(["Status", this.state.status, () => {
				this.state.status = "All";
			}]);
		}

		if (this.state.advLabels && this.state.advLabels.length) {
			(this.state.advLabels || []).forEach((lab, i) => {
				chips.push([lab[0], lab[1], () => {
					this.state.adv.splice(i, 1);
					this.state.advLabels.splice(i, 1);
				}]);
			});
		} else {
			(this.state.adv || []).forEach((r, i) => {
				const fld = r.length >= 4 ? r[1] : r[0];
				const op = r.length >= 4 ? r[2] : r[1];
				const val = r.length >= 4 ? r[3] : r[2];
				const valDisplay = Array.isArray(val) ? val.join(" to ") : String(val || "").replace(/^%|%$/g, "");
				chips.push([`${fld} ${op}`, valDisplay, () => {
					this.state.adv.splice(i, 1);
				}]);
			});
		}

		const $c = this.$content.find('#sqlv-list-view [data-l="chips"]');
		if (!chips.length) {
			$c.empty().hide();
			return;
		}

		$c.show().html(
			chips.map((c, i) => `
				<span class="sqlv-lchip">
					<em>${esc(c[0])}:</em> ${esc(c[1])}
					<button data-chip="${i}" aria-label="Remove filter">&times;</button>
				</span>
			`).join("") +
			`<button class="clrall" data-l="clrall">Clear all</button>`
		);

		$c.off("click").on("click", "[data-chip]", (e) => {
			const idx = +$(e.currentTarget).data("chip");
			chips[idx][2]();
			this.state.page = 1;
			this.updateUrlWithFilters();
			this.loadListData();
		}).on("click", '[data-l="clrall"]', () => {
			this.state.ids = [];
			this.state.suppliers = [];
			this.state.owners = [];
			this.state.status = "All";
			this.state.adv = [];
			this.state.advLabels = [];
			this.state.activeSaved = null;
			this.state.page = 1;
			this.updateUrlWithFilters();
			this.loadListData();
		});
	}

	/* -------------------------------------------------------------------------
	   URL Filter Synchronization (matching opp_list_v3 model)
	   ------------------------------------------------------------------------- */
	updateUrlWithFilters() {
		try {
			const route = (frappe.get_route && frappe.get_route()) || [];
			if (route[0] !== "supplier-quote-list-" || (route[1] && route[1] !== "list")) {
				return;
			}
			const newUrl = new URL(window.location.href);

			if (this.state.ids && this.state.ids.length) {
				newUrl.searchParams.set("id", this.state.ids.map(encodeURIComponent).join(","));
			} else {
				newUrl.searchParams.delete("id");
			}

			if (this.state.suppliers && this.state.suppliers.length) {
				newUrl.searchParams.set("supplier", this.state.suppliers.map(encodeURIComponent).join(","));
			} else {
				newUrl.searchParams.delete("supplier");
			}

			if (this.state.owners && this.state.owners.length) {
				newUrl.searchParams.set("owner", this.state.owners.map(encodeURIComponent).join(","));
			} else {
				newUrl.searchParams.delete("owner");
			}

			if (this.state.status && this.state.status !== "All") {
				newUrl.searchParams.set("status", this.state.status);
			} else {
				newUrl.searchParams.delete("status");
			}

			if (this.state.sortField && this.state.sortField !== "creation") {
				newUrl.searchParams.set("sort", this.state.sortField);
				newUrl.searchParams.set("dir", (this.state.sortOrder || "DESC").toLowerCase());
			} else if (this.state.sortOrder && this.state.sortOrder !== "DESC") {
				newUrl.searchParams.set("dir", (this.state.sortOrder || "DESC").toLowerCase());
			} else {
				newUrl.searchParams.delete("sort");
				newUrl.searchParams.delete("dir");
			}

			if (this.state.adv && this.state.adv.length) {
				const standardAdvFilters = this.state.adv.map(c => {
					if (c.length >= 4) return [c[0] || "Supplier Quotation", c[1], c[2], c[3]];
					return ["Supplier Quotation", c[0], c[1], c[2]];
				});
				newUrl.searchParams.set("filters", JSON.stringify(standardAdvFilters));
			} else {
				newUrl.searchParams.delete("filters");
			}

			window.history.replaceState({}, "", newUrl.toString());
		} catch (err) {
			console.error("Failed to update URL with filters:", err);
		}
	}

	async applyUrlFilters() {
		// Restore saved filters when returning from detail view (no URL params present).
		if (!window.location.search) {
			const savedQs = localStorage.getItem("supplier_quote_list_last_filters") || "";
			if (savedQs) {
				window.history.replaceState({}, "", window.location.pathname + savedQs);
				localStorage.removeItem("supplier_quote_list_last_filters");
			}
		}

		const params = new URLSearchParams(window.location.search);
		const hasFilterParams = params.has("filters") || params.has("supplier") || params.has("supplier_name") || params.has("id") || params.has("name") || params.has("owner") || params.has("status") || params.has("sort") || params.has("dir");

		if (hasFilterParams) {
			this.state.ids = [];
			this.state.suppliers = [];
			this.state.owners = [];
			this.state.status = "All";
			this.state.adv = [];
			this.state.advLabels = [];
			this.state.page = 1;

			// Direct params: id / name
			const idRaw = params.get("id") || params.get("name") || "";
			if (idRaw) {
				this.state.ids = idRaw.split(",").map(i => {
					try { return decodeURIComponent(i.trim()); } catch (e) { return i.trim(); }
				}).filter(Boolean);
			}

			// Direct params: supplier
			const supplierRaw = params.get("supplier") || params.get("supplier_name") || "";
			if (supplierRaw) {
				this.state.suppliers = supplierRaw.split(",").map(s => {
					try { return decodeURIComponent(s.trim()); } catch (e) { return s.trim(); }
				}).filter(Boolean);
			}

			// Direct params: owner
			const ownerRaw = params.get("owner") || "";
			if (ownerRaw) {
				this.state.owners = ownerRaw.split(",").map(o => {
					try { return decodeURIComponent(o.trim()); } catch (e) { return o.trim(); }
				}).filter(Boolean);
			}

			// Direct params: status
			const statusRaw = params.get("status") || "";
			if (statusRaw) {
				try { this.state.status = decodeURIComponent(statusRaw).trim() || "All"; } catch (e) { this.state.status = statusRaw.trim() || "All"; }
			}

			// Direct params: sort and dir
			const sortRaw = params.get("sort") || "";
			if (sortRaw) this.state.sortField = sortRaw.trim();
			const dirRaw = params.get("dir") || "";
			if (dirRaw) this.state.sortOrder = dirRaw.toUpperCase();

			// JSON-encoded filters: ?filters=[[...]]
			const filtersRaw = params.get("filters") || "";
			if (filtersRaw) {
				let parsed = null;
				try {
					parsed = JSON.parse(filtersRaw);
				} catch (e1) {
					try {
						parsed = JSON.parse(decodeURIComponent(filtersRaw));
					} catch (e2) { }
				}

				if (parsed && Array.isArray(parsed)) {
					const fields = await this.advFieldList().catch(() => []);
					const getFieldLabel = (dt, fn) => {
						const match = (fields || []).find(f => (f.doctype === dt && f.fieldname === fn) || f.fieldname === fn || f.key === fn);
						return match ? match.label : fn;
					};

					parsed.forEach(c => {
						if (!c) return;
						let dt = "Supplier Quotation", fn = "", op = "=", val = "";
						if (Array.isArray(c)) {
							if (c.length >= 4) {
								dt = c[0] || "Supplier Quotation";
								fn = c[1];
								op = c[2] || "=";
								val = c[3];
							} else if (c.length === 3) {
								fn = c[0];
								op = c[1] || "=";
								val = c[2];
							} else if (c.length === 2) {
								fn = c[0];
								op = "=";
								val = c[1];
							}
						} else if (typeof c === "object") {
							dt = c.doctype || "Supplier Quotation";
							fn = c.fieldname || "";
							op = c.operator || "=";
							val = c.value;
						}

						if (!fn) return;
						const opLower = String(op).toLowerCase().trim();
						let cleanVal = val;
						if (typeof cleanVal === "string") cleanVal = cleanVal.trim();

						if ((fn === "supplier" || fn === "supplier_name") && (opLower === "=" || opLower === "in" || opLower === "equals" || opLower === "==")) {
							const arr = Array.isArray(cleanVal) ? cleanVal : [cleanVal];
							arr.forEach(item => {
								const s = String(item || "").trim();
								if (s && !this.state.suppliers.includes(s)) this.state.suppliers.push(s);
							});
						} else if ((fn === "name" || fn === "id") && (opLower === "=" || opLower === "in" || opLower === "equals" || opLower === "==")) {
							const arr = Array.isArray(cleanVal) ? cleanVal : [cleanVal];
							arr.forEach(item => {
								const s = String(item || "").trim();
								if (s && !this.state.ids.includes(s)) this.state.ids.push(s);
							});
						} else if (fn === "owner" && (opLower === "=" || opLower === "in" || opLower === "equals" || opLower === "==")) {
							const arr = Array.isArray(cleanVal) ? cleanVal : [cleanVal];
							arr.forEach(item => {
								const s = String(item || "").trim();
								if (s && !this.state.owners.includes(s)) this.state.owners.push(s);
							});
						} else if (fn === "status" && (opLower === "=" || opLower === "equals" || opLower === "==")) {
							this.state.status = String(cleanVal || "").trim() || "All";
						} else {
							const key = dt && dt !== "Supplier Quotation" ? `${dt}:${fn}` : fn;
							const exists = this.state.adv.some(a => (a[0] === dt || (!a[0] && dt === "Supplier Quotation")) && a[1] === fn && a[2] === op && a[3] == cleanVal);
							if (!exists) {
								this.state.adv.push([dt || "Supplier Quotation", fn, op, cleanVal, key]);
								const valDisplay = Array.isArray(cleanVal)
									? cleanVal.filter((x) => x !== null && x !== undefined && x !== "").join(opLower === "between" ? " to " : ", ")
									: String(cleanVal === null || cleanVal === undefined ? "" : cleanVal);
								this.state.advLabels.push([`${getFieldLabel(dt, fn)} ${op}`, valDisplay]);
							}
						}
					});
				}
			}
		}

		this.updateUrlWithFilters();
	}

	saveCurrentFiltersToStorage() {
		try {
			const qs = window.location.search || "";
			if (qs) {
				localStorage.setItem("supplier_quote_list_last_filters", qs);
			}
		} catch (err) { }
	}

	/* -------------------------------------------------------------------------
	   Footer & Pagination (opp_list_v3 exact model)
	   ------------------------------------------------------------------------- */
	renderFooter() {
		const total = this.state.totalCount;
		const page = this.state.page;
		const pageSize = this.state.pageSize;
		const pages = Math.max(1, Math.ceil(total / pageSize));
		const from = total ? (page - 1) * pageSize + 1 : 0;
		const to = Math.min(total, page * pageSize);

		const nums = [];
		for (let p = Math.max(1, page - 2); p <= Math.min(pages, page + 2); p++) {
			nums.push(p);
		}

		const $foot = this.$content.find('#sqlv-list-view [data-l="foot"]');
		$foot.html(`
			<span>Showing ${from}–${to} of ${total}</span>
			<span class="sqlv-pg">
				<button data-pg="${page - 1}" ${page <= 1 ? "disabled" : ""}>‹</button>
				${nums.map(p => `<button data-pg="${p}" class="${p === page ? "on" : ""}">${p}</button>`).join("")}
				<button data-pg="${page + 1}" ${page >= pages ? "disabled" : ""}>›</button>
			</span>
		`);

		// Header subtitle counter
		$('[data-l="rc"]').text(`${total}`);

		// Bind pagination button events
		$foot.off("click").on("click", "[data-pg]", (e) => {
			e.preventDefault();
			const p = +$(e.currentTarget).data("pg");
			if (p >= 1 && p <= pages && p !== this.state.page) {
				this.state.page = p;
				this.loadListData();
			}
		});
	}

	renderKPIs(kpis = {}, kpiContext = "all", kpiContextLabel = "All Quotations") {
		const esc = frappe.utils.escape_html;
		const totalVal = flt(kpis.total_value);
		const totalStr = totalVal >= 1e7 ? `₹${(totalVal / 1e7).toFixed(2)} Cr` : `₹${(totalVal / 1e5).toFixed(1)}L`;

		$("#kpi-total-val").text(kpis.total_count || 0);
		$("#kpi-total-sub").text(`${totalStr} total volume`);

		const subVal = flt(kpis.submitted_value);
		const subStr = subVal >= 1e7 ? `₹${(subVal / 1e7).toFixed(2)} Cr` : `₹${(subVal / 1e5).toFixed(1)}L`;
		$("#kpi-sub-val").text(kpis.submitted_count || 0);
		$("#kpi-sub-sub").text(`${subStr} value`);

		const draftVal = flt(kpis.draft_value);
		const draftStr = draftVal >= 1e7 ? `₹${(draftVal / 1e7).toFixed(2)} Cr` : `₹${(draftVal / 1e5).toFixed(1)}L`;
		$("#kpi-draft-val").text(kpis.draft_count || 0);
		$("#kpi-draft-sub").text(`${draftStr} value`);

		const expVal = flt(kpis.expiring_value);
		const expStr = expVal >= 1e7 ? `₹${(expVal / 1e7).toFixed(2)} Cr` : `₹${(expVal / 1e5).toFixed(1)}L`;
		$("#kpi-exp-val").text(kpis.expiring_count || 0);
		$("#kpi-exp-sub").text(`${expStr} value`);

		$("#kpi-val-val").text(totalStr);

		// KPI Context Badge (All Quotations vs Filtered)
		const $badge = $("#sqlv-kpi-ctx-badge");
		if ($badge.length) {
			const isFiltered = kpiContext === "filtered";
			const iconSvg = isFiltered
				? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>`
				: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`;
			$badge
				.toggleClass("sqlv-kpi-ctx-filtered", isFiltered)
				.toggleClass("sqlv-kpi-ctx-all", !isFiltered)
				.html(`${iconSvg}<span>${esc(kpiContextLabel || (isFiltered ? "Filtered" : "All Quotations"))}</span>`);
		}

		// Sync active highlight state on KPI cards
		const st = this.state.status || "All";
		const isValSort = st === "All" && this.state.sortField === "grand_total" && this.state.sortOrder === "DESC";
		const $cards = this.$content.find("#sqlv-kpis-container .sqlv-kpi-card[data-kpi-filter]");
		$cards.removeClass("is-active");
		if (st === "Submitted" || st === "Draft" || st === "Expiring Soon") {
			$cards.filter(`[data-kpi-filter="${st}"]`).addClass("is-active");
		} else if (isValSort) {
			$cards.filter('[data-kpi-filter="Total Value"]').addClass("is-active");
		}
	}

	renderTableRows(records = []) {
		const $tbody = $("#sqlv-tbody");
		$tbody.empty();

		if (!records.length) {
			$("#sqlv-empty-state").show();
			$("#sqlv-main-table").hide();
			return;
		}

		$("#sqlv-empty-state").hide();
		$("#sqlv-main-table").show();

		const pal = [
			["#eef0ff", "#4f46e5"],
			["#d9f7ea", "#047857"],
			["#fff0e2", "#c2410c"],
			["#fce7f3", "#be185d"],
			["#f3e8ff", "#6d28d9"],
			["#e0f2fe", "#0369a1"]
		];

		const getPalette = (str = "") => {
			let h = 0;
			for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 997;
			return pal[h % pal.length];
		};

		const getInitials = (str = "") => {
			return str.split(" ").filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "SQ";
		};

		records.forEach(r => {
			const [bg, col] = getPalette(r.supplier || r.name);
			const ini = getInitials(r.supplier_name || r.supplier || "Supplier");
			const ownerIni = getInitials(r.owner_name || "Admin");

			const statusClass = `status-${(r.status || 'draft').toLowerCase()}`;
			let daysClass = "valid";
			if (r.days_left !== null && r.days_left !== undefined) {
				if (r.days_left < 0) daysClass = "expired";
				else if (r.days_left <= 5) daysClass = "warning";
			}

			const isChecked = this.state.selectedIds.has(r.name) ? "checked" : "";
			const selectedClass = isChecked ? "selected" : "";

			const rowHtml = `
				<tr class="${selectedClass}">
					<td style="text-align: center;">
						<input type="checkbox" class="sqlv-chk sqlv-row-chk" data-id="${r.name}" ${isChecked} />
					</td>
					<td>
						<a href="#" class="sqlv-id-link" data-id="${r.name}">${r.name}</a>
					</td>
					<td>
						<div class="sqlv-supp-cell sqlv-row-click-target" data-id="${r.name}" style="cursor:pointer;">
							<span class="sqlv-avatar" style="background:${bg}; color:${col};">${ini}</span>
							<div class="sqlv-supp-info">
								<b class="sqlv-supp-name">${frappe.utils.escape_html(r.supplier_name || r.supplier)}</b>
								<span class="sqlv-supp-title">${r.title || ''}</span>
								<span class="sqlv-supp-sub">${frappe.utils.escape_html(r.linked_ref || '')}</span>
							</div>
						</div>
					</td>
					
					<td>
						<span class="sqlv-status-badge ${statusClass}">● ${r.status || 'Draft'}</span>
					</td>
					<td style="text-align: right; font-weight: 700; font-family: 'DM Sans', sans-serif;">
						${this.formatINR(r.grand_total)}
					</td>
					<td style="text-align: center;">
						<span style="display:block; font-size:12px;">${r.valid_till ? frappe.datetime.str_to_user(r.valid_till) : '-'}</span>
						<span class="sqlv-days-badge ${daysClass}">${r.valid_text || ''}</span>
					</td>
					<td>
						<div style="display:flex; align-items:center; gap:6px;">
							<span class="sqlv-avatar" style="width:24px; height:24px; font-size:10px; background:#f1f5f9; color:#475569;">${ownerIni}</span>
							<span style="font-size:12px; color:var(--sqlv-ink-light);">${frappe.utils.escape_html(r.owner_name)}</span>
						</div>
					</td>
					
				</tr>
			`;
			$tbody.append(rowHtml);
		});
	}

	updateBatchSelectionBar() {
		const count = this.state.selectedIds.size;
		if (count > 0) {
			$("#sqlv-sel-count").text(count);
			$("#sqlv-sel-bar").show();
		} else {
			$("#sqlv-sel-bar").hide();
		}
	}

	/* =========================================================================
	   DETAIL VIEW LOGIC
	   ========================================================================= */
	loadDetailData(name) {
		const self = this;
		return frappe.call({
			method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.get_supplier_quotation_detail",
			args: { name: name },
			callback: function (r) {
				if (r.exc || !r.message) {
					frappe.msgprint(__("Error loading Supplier Quotation details."));
					frappe.set_route("supplier-quote-list-");
					return;
				}
				self.state.currentDoc = r.message;
				self.renderDetail(r.message);
			}
		});
	}

	renderDetail(doc) {
		const esc = frappe.utils.escape_html;
		$("#sqlv-detail-crumb-id").text(doc.name);
		$("#sqlv-detail-sq-id").text(doc.name);
		$("#sqlv-detail-supplier-title").text(doc.supplier_name || doc.supplier);
		$("#sqlv-detail-subject").text(doc.subject || "-");
		$("#sqlv-btn-edit-subject").toggle(doc.docstatus !== 2 && this.canWrite(doc));

		const initials = (doc.supplier_name || doc.supplier || "SQ").split(" ").filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();
		$("#sqlv-detail-avatar").text(initials);

		const supp = doc.supplier_details || {};
		const brandOrGroup = supp.brand || supp.supplier_group || "";
		if (brandOrGroup) {
			$("#sqlv-detail-subtitle").text(supp.supplier_type ? `${supp.supplier_type} · ${brandOrGroup}` : brandOrGroup);
		} else {
			$("#sqlv-detail-subtitle").text(supp.supplier_type || "");
		}

		// Status pill
		const st = (doc.status || "Draft").toLowerCase();
		const statusPill = $("#sqlv-detail-status-pill");
		statusPill.attr("class", `sqlv-status-pill-badge status-${st}`);
		statusPill.find(".txt").text(doc.status || "Submitted");

		// Header Action Menu controls
		if (doc.docstatus === 0) {
			$("#sqlv-btn-detail-submit").show();
			$("#sqlv-btn-detail-cancel").hide();
		} else if (doc.docstatus === 1) {
			$("#sqlv-btn-detail-submit").hide();
			$("#sqlv-btn-detail-cancel").show();
		} else {
			$("#sqlv-btn-detail-submit").hide();
			$("#sqlv-btn-detail-cancel").hide();
		}

		// Source info links
		const src = doc.source_info || {};
		const qtnId = doc.quotation_id || doc.quotation_number || src.quotation_id || "";
		const oppId = doc.opportunity || src.opportunity_id || "";
		const oppDesc = src.opportunity_title || "";
		const custName = src.customer_name || "";

		if (qtnId) {
			$("#sqlv-detail-link-qtn").text(qtnId).attr("href", "#").data("qtn-id", qtnId).attr("title", `Open ${qtnId} in quote-list-v3`);
			$("#sqlv-detail-link-qtn").closest(".meta-item").show();
		} else {
			$("#sqlv-detail-link-qtn").closest(".meta-item").hide();
		}

		if (oppId) {
			$("#sqlv-detail-link-opp").text(oppId).attr("href", "#").data("opp-id", oppId).attr("title", `Open ${oppId} in opp-list-v3`);
			$("#sqlv-detail-opp-desc").text(oppDesc ? ` · ${oppDesc}` : "");
			$("#sqlv-detail-link-opp").closest(".meta-item").show();
		} else {
			$("#sqlv-detail-link-opp").closest(".meta-item").hide();
		}

		if (custName) {
			$("#sqlv-detail-customer-name").text(custName).show();
		} else {
			$("#sqlv-detail-customer-name").hide();
		}

		// Submeta
		$("#sqlv-detail-sup-ref").text(doc.supplier_quotation_number || "-");
		const payTermsVal = doc.payment_terms_template || doc.supplier_details?.payment_terms || (doc.tc_name && !doc.tc_name.toLowerCase().includes("standard") ? doc.tc_name : "30 Days Credit");
		$("#sqlv-detail-pay-terms").text(payTermsVal);
		$("#sqlv-detail-curr").text(doc.currency || "INR");
		$("#sqlv-detail-owner").text(doc.owner_name || (doc.owner ? doc.owner.split("@")[0].replace(".", " ").replace(/\b\w/g, l => l.toUpperCase()) : "-"));

		// Validity line & pill
		const validStr = doc.valid_till ? this.formatFullDate(doc.valid_till) : "-";
		$("#sqlv-detail-valid-date").text(validStr);
		const daysLeft = doc.days_left !== undefined && doc.days_left !== null ? doc.days_left : null;
		if (daysLeft === null) {
			$("#sqlv-detail-days-pill").text("No expiry").css({ background: "#f1f5f9", color: "#64748b", "border-color": "#e2e8f0" });
		} else if (daysLeft < 0) {
			$("#sqlv-detail-days-pill").text(`Expired ${Math.abs(daysLeft)}d ago`).css({ background: "#fef2f2", color: "#b91c1c", "border-color": "#fecaca" });
		} else {
			$("#sqlv-detail-days-pill").text(`${daysLeft} days left`).css({ background: "#fff7ed", color: "#c2410c", "border-color": "#fed7aa" });
		}

		// 6 KPI Mini Cards
		$("#sqlv-dkpi-grand").text(this.formatINR(doc.grand_total || 0));
		$("#sqlv-dkpi-net").text(this.formatINR(doc.net_total || 0));
		$("#sqlv-dkpi-margin-amt").text(doc.calculated_margin_amt ? this.formatINR(doc.calculated_margin_amt) : "-");
		$("#sqlv-dkpi-margin-pct").text(doc.calculated_margin_pct ? `${doc.calculated_margin_pct}%` : "-");
		$("#sqlv-dkpi-rec-count").text(doc.items && doc.items.length ? `${doc.recommended_count || 0}/${doc.items.length}` : "0/0");

		const comp = doc.price_comparison || {};
		if (comp && comp.has_data) {
			$("#sqlv-dkpi-quotes-count").text(`of ${comp.total_quotes || 2} quotes`);
			$("#sqlv-dkpi-price-pos").text(comp.price_position_label || "Best rate");
		} else {
			$("#sqlv-dkpi-quotes-count").text("1 quote");
			$("#sqlv-dkpi-price-pos").text("Single source");
		}

		// 1. Quoted Items Table
		this.renderDetailItems(doc.items || []);

		// 2. Price Comparison Matrix
		this.renderPriceComparison(comp);

		// 3. Terms Breakdown
		this.renderTerms(doc.terms_breakdown || [], doc);

		// 4. Deal Flow
		this.renderDealFlow(doc.deal_flow || []);

		// 5. Activity (Notes, Calls, Appointments, Tasks, Comments, Attachments)
		this.renderActivity(doc);

		// 6. Right Sidebar Cards
		// Validity Card
		const totalDays = doc.total_validity_days || 0;
		if (doc.valid_till) {
			$("#sqlv-side-valid-ratio").text(daysLeft !== null ? `${Math.max(0, daysLeft)} of ${totalDays} days left` : "");
			const pct = doc.validity_pct !== undefined ? doc.validity_pct : (totalDays > 0 && daysLeft !== null ? Math.min(100, Math.max(0, ((totalDays - daysLeft) / totalDays) * 100)) : 100);
			$("#sqlv-side-valid-progress").css("width", `${pct}%`);
			$("#sqlv-side-quote-date").text(doc.transaction_date ? this.formatDayMonth(doc.transaction_date) : "-");
			$("#sqlv-side-today-date").text(this.formatDayMonth(frappe.datetime.nowdate()));
			$("#sqlv-side-expire-date").text(this.formatDayMonth(doc.valid_till));
		} else {
			$("#sqlv-side-valid-ratio").text("No expiry date");
			$("#sqlv-side-valid-progress").css("width", "0%");
			$("#sqlv-side-quote-date").text(doc.transaction_date ? this.formatDayMonth(doc.transaction_date) : "-");
			$("#sqlv-side-today-date").text(this.formatDayMonth(frappe.datetime.nowdate()));
			$("#sqlv-side-expire-date").text("-");
		}

		// Supplier Profile Card
		const suppName = doc.supplier_name || doc.supplier || "-";
		$("#sqlv-side-supplier-name").text(suppName);

		if (supp.supplier_type) {
			$("#sqlv-side-supplier-type").text(supp.supplier_type).show();
		} else {
			$("#sqlv-side-supplier-type").hide();
		}

		if (doc.supplier) {
			$("#sqlv-side-link-supplier").attr("href", `/app/supplier/${encodeURIComponent(doc.supplier)}`);
		}

		// Contacts rendering: supports multiple contacts from contacts_list table
		const contacts = doc._contacts || (supp && supp.contacts) || [];
		$("#sqlv-side-contact-count").text(contacts.length);

		const $cList = $("#sqlv-side-contacts-list");
		$cList.empty();

		if (contacts.length) {
			contacts.forEach((c, i) => {
				const cName = c.full_name || c.name || "Contact";
				const cIni = cName.replace(/[^a-zA-Z ]/g, "").split(" ").filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "C";
				const linkUrl = c.docname ? `/app/contact/${encodeURIComponent(c.docname)}` : null;

				const $row = $(`
					<div class="sqlv-contact-item ${c.is_primary ? 'is-primary' : ''}" data-ci="${i}">
						<div class="sqlv-contact-item-head">
							<div class="sqlv-c-av">${frappe.utils.escape_html(cIni)}</div>
							<div style="flex:1;min-width:0;">
								<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
									${linkUrl ? `<a href="${linkUrl}" target="_blank" class="sqlv-c-name" title="Open Contact ${frappe.utils.escape_html(cName)}">${frappe.utils.escape_html(cName)}</a>` : `<span class="sqlv-c-name">${frappe.utils.escape_html(cName)}</span>`}
									${c.is_primary ? `<span class="sqlv-pill-primary">PRIMARY</span>` : ''}
								</div>
								<div class="sqlv-c-desig">${frappe.utils.escape_html(c.designation || 'Contact Person')}</div>
							</div>
							<div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
								${!c.is_primary ? `
									<button type="button" class="sqlv-btn-set-primary" data-ci="${i}" title="Set as Primary Contact">
										Set Primary
									</button>
									${contacts.length > 1 ? `
										<button type="button" class="sqlv-btn-remove-contact" data-ci="${i}" title="Remove Contact">
											&times;
										</button>
									` : ''}
								` : ''}
							</div>
						</div>
						${(c.phone || c.email) ? `
							<div class="sqlv-c-details">
								${c.phone ? `
									<div class="sqlv-c-detail-line">
										<a href="tel:${frappe.utils.escape_html(c.phone)}" class="sqlv-c-link">
											<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
											<span>${frappe.utils.escape_html(c.phone)}</span>
										</a>
										<button type="button" class="sqlv-copy-mini-btn" data-copy="${frappe.utils.escape_html(c.phone)}" title="Copy phone" style="background:none;border:none;padding:0;cursor:pointer;color:#94a3b8;font-size:11px;">
											<i class="fa fa-copy"></i>
										</button>
									</div>
								` : ''}
								${c.email ? `
									<div class="sqlv-c-detail-line">
										<a href="mailto:${frappe.utils.escape_html(c.email)}" class="sqlv-c-link email">
											<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>
											<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:180px;">${frappe.utils.escape_html(c.email)}</span>
										</a>
										<button type="button" class="sqlv-copy-mini-btn" data-copy="${frappe.utils.escape_html(c.email)}" title="Copy email" style="background:none;border:none;padding:0;cursor:pointer;color:#94a3b8;font-size:11px;">
											<i class="fa fa-copy"></i>
										</button>
									</div>
								` : ''}
							</div>
						` : ''}
					</div>
				`);

				$cList.append($row);
			});

			// Copy buttons inside contact rows
			$cList.find(".sqlv-copy-mini-btn").on("click", function (e) {
				e.preventDefault();
				const val = $(this).data("copy");
				if (val) {
					frappe.utils.copy_to_clipboard(val);
					frappe.show_alert({ message: __("Copied: {0}", [val]), indicator: "green" });
				}
			});

			// Set Primary contact
			$cList.find(".sqlv-btn-set-primary").on("click", function (e) {
				e.preventDefault();
				const ci = parseInt($(this).data("ci"), 10);
				if (isNaN(ci) || !contacts[ci]) return;

				contacts.forEach((ct, idx) => {
					ct.is_primary = (idx === ci);
					ct.poc = (idx === ci) ? 1 : 0;
				});

				frappe.call({
					method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.save_supplier_quotation_contacts",
					args: {
						sq_name: doc.name,
						contacts: JSON.stringify(contacts)
					},
					freeze: true,
					freeze_message: __("Updating primary contact..."),
					callback: (r) => {
						if (r && r.message && r.message.status === "success") {
							frappe.show_alert({ message: __("Primary contact updated."), indicator: "green" });
							me.loadDetailData(doc.name);
						}
					}
				});
			});

			// Remove contact
			$cList.find(".sqlv-btn-remove-contact").on("click", function (e) {
				e.preventDefault();
				const ci = parseInt($(this).data("ci"), 10);
				if (isNaN(ci) || !contacts[ci]) return;

				frappe.confirm(__("Remove {0} from quotation contacts?", [contacts[ci].full_name || contacts[ci].name]), () => {
					contacts.splice(ci, 1);
					if (!contacts.some(ct => ct.is_primary) && contacts.length) {
						contacts[0].is_primary = true;
						contacts[0].poc = 1;
					}

					frappe.call({
						method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.save_supplier_quotation_contacts",
						args: {
							sq_name: doc.name,
							contacts: JSON.stringify(contacts)
						},
						freeze: true,
						freeze_message: __("Removing contact..."),
						callback: (r) => {
							if (r && r.message && r.message.status === "success") {
								frappe.show_alert({ message: __("Contact removed."), indicator: "green" });
								me.loadDetailData(doc.name);
							}
						}
					});
				});
			});
		} else {
			$cList.html(`
				<div style="text-align:center;padding:16px 10px;border:1px dashed #cbd5e1;border-radius:8px;background:#f8fafc;font-size:12px;color:#64748b;">
					<div>No contacts on file.</div>
					<button type="button" id="sqlv-btn-add-contact-empty" style="margin-top:6px;background:#fff;border:1px solid #cbd5e1;border-radius:6px;font-size:11px;font-weight:600;color:#2563eb;padding:3px 10px;cursor:pointer;">+ Add Contact</button>
				</div>
			`);
			$cList.find("#sqlv-btn-add-contact-empty").on("click", () => {
				this.openAddSupplierContactModal(doc);
			});
		}

		// Bind + Add Contact button
		$("#sqlv-btn-add-contact").off("click").on("click", (e) => {
			e.preventDefault();
			this.openAddSupplierContactModal(doc);
		});

		// Address details
		const address = supp.address || {};
		const addrTitle = address.address_title || (doc.supplier_address ? doc.supplier_address.replace(new RegExp(`^${doc.supplier}-?`), "") : "") || suppName;
		$("#sqlv-side-addr-title").text(addrTitle);

		const addrLinesArr = [address.address_line1, address.address_line2].filter(Boolean);
		let addrLines = addrLinesArr.join(", ");
		if (!addrLines && address.address_display) {
			addrLines = address.address_display.replace(/<br\s*[\/]?>/gi, ", ").replace(/<[^>]+>/g, "").trim();
			addrLines = addrLines.replace(/,\s*,/g, ",").replace(/,\s*$/, "");
		}
		$("#sqlv-side-addr-lines").text(addrLines || "Address not specified");

		const locArr = [address.city, address.state, address.pincode, address.country].filter(Boolean);
		$("#sqlv-side-contact-loc").text(locArr.join(", ") || "");

		const gstin = address.gstin || doc.supplier_gstin || supp.tax_id || "";
		if (gstin) {
			$("#sqlv-side-gstin-row").show();
			$("#sqlv-side-gstin-val").text(gstin);
			$("#sqlv-copy-gstin").off("click").on("click", (e) => {
				e.preventDefault();
				frappe.utils.copy_to_clipboard(gstin);
				frappe.show_alert({ message: __("GSTIN copied: {0}", [gstin]), indicator: "green" });
			});
		} else {
			$("#sqlv-side-gstin-row").hide();
		}

		// Bind Change Address button
		$("#sqlv-btn-change-addr").off("click").on("click", (e) => {
			e.preventDefault();
			this.openChangeSupplierAddressModal(doc);
		});

		// Supplier Performance Card
		const perf = doc.supplier_performance || {};
		$("#sqlv-perf-quotes").text(perf.quotes_received !== undefined ? perf.quotes_received : 0);
		$("#sqlv-perf-win").text(perf.win_rate !== undefined && perf.win_rate !== "-" ? `${perf.win_rate}%` : "-");
		$("#sqlv-perf-deliv").text(perf.avg_delivery || "-");
		$("#sqlv-perf-ontime").text(perf.ontime_delivery || "-");

		// Team & Access Card
		this.renderTeamAccess(doc);

		// Source Card
		if (src.quotation_amount) {
			$("#sqlv-source-cust-quote").text(this.formatINR(src.quotation_amount));
			$("#sqlv-source-margin").text(src.margin_at_rates ? this.formatINR(src.margin_at_rates) : "-");
			const custInitials = custName ? custName.split(" ").filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase() : "CU";
			$("#sqlv-source-cust-av").text(custInitials || "CU");
			$("#sqlv-source-cust-name").text(custName || "-");
			const oppDetails = [src.opportunity_id, src.opportunity_stage, src.opportunity_close ? `close ${src.opportunity_close}` : ""].filter(Boolean).join(" · ");
			$("#sqlv-source-opp-info").text(oppDetails || "-").data("opp-id", src.opportunity_id || "").css("cursor", src.opportunity_id ? "pointer" : "default").attr("title", src.opportunity_id ? `Open ${src.opportunity_id} in opp-list-v3` : "");
			$("#sqlv-side-link-qtn").attr("href", "#").data("qtn-id", src.quotation_id).show();
		} else {
			$("#sqlv-source-cust-quote").text("-");
			$("#sqlv-source-margin").text("-");
			$("#sqlv-source-cust-av").text("CU");
			$("#sqlv-source-cust-name").text(src.customer_name || "No Customer Quote linked");
			$("#sqlv-source-opp-info").text(src.opportunity_id ? `Opportunity: ${src.opportunity_id}` : "No Opportunity linked").data("opp-id", src.opportunity_id || "").css("cursor", src.opportunity_id ? "pointer" : "default");
			$("#sqlv-side-link-qtn").hide();
		}
	}

	stripHtml(str) {
		if (!str) return "";
		return $("<div>").html(str).text().trim();
	}

	renderDetailItems(items = []) {
		const esc = frappe.utils.escape_html;
		const $tbody = $("#sqlv-detail-items-tbody");
		$tbody.empty();
		$("#sqlv-items-count-badge").text(items.length);

		const isEditing = Boolean(this.state.isItemsEditing);
		if (isEditing) {
			$("#sqlv-items-save-bar").css("display", "flex");
			$("#sqlv-edit-items-lbl").text("Cancel");
		} else {
			$("#sqlv-items-save-bar").hide();
			$("#sqlv-edit-items-lbl").text("Edit");
		}

		let net = 0;
		let recCount = 0;

		items.forEach((it, idx) => {
			const itemAmount = flt(it.amount) || (flt(it.rate) * flt(it.qty));
			net += itemAmount;
			if (it.is_recommended) recCount++;

			const marginPct = it.margin_pct || 0;
			const marginAmt = it.margin_amount || 0;

			// Tag pills
			const tagsHtml = (it.tags || []).map(t => `<span class="item-tag-pill tag-${t.type || 'hw'}">${esc(t.label)}</span>`).join(" ");

			// Buy Rate vs Best
			const vsBestHtml = it.is_best
				? `<span class="rate-vs-best is-best">Best rate</span>`
				: (it.vs_best ? `<span class="rate-vs-best vs-best">${esc(it.vs_best)}</span>` : "");

			const sellPriceHtml = flt(it.selling_rate) > 0 ? this.formatINR(it.selling_rate) : '<span style="color:#94a3b8;">-</span>';
			const marginHtml = flt(marginAmt) > 0
				? `<b style="color:#16a34a; font-size:12px; display:block;">${this.formatINR(marginAmt)}</b><span style="font-size:10.5px; color:#16a34a;">${marginPct}%</span>`
				: '<span style="color:#94a3b8;">-</span>';

			const descText = this.stripHtml(it.description || "");
			const descSnippetHtml = (descText && descText !== (it.item_name || ''))
				? `<div class="sqlv-item-desc-snippet" data-open-desc="${idx}" title="Click to view/edit description">${esc(descText)}</div>`
				: '';

			const qtyCellHtml = isEditing
				? `<input type="number" class="sqlv-inline-qty" data-row="${esc(it.name || '')}" data-idx="${idx}" value="${it.qty}" min="1" step="any" style="width:58px; text-align:center; padding:3px 5px; font-weight:600; border:1px solid #93c5fd; border-radius:6px; background:#eff6ff;">`
				: `<span style="font-weight: 600; color:#1e293b;">${it.qty}</span>`;

			const buyRateCellHtml = isEditing
				? `<input type="number" class="sqlv-inline-rate" data-row="${esc(it.name || '')}" data-idx="${idx}" value="${it.rate}" min="0" step="any" style="width:105px; text-align:right; padding:3px 6px; font-weight:700; border:1px solid #93c5fd; border-radius:6px; background:#eff6ff;">`
				: `<b style="color:#0f172a; font-size:12.5px;">${this.formatINR(it.rate)}</b>${vsBestHtml}`;

			const rowHtml = `
				<tr data-row-idx="${idx}" data-row-name="${esc(it.name || '')}">
					<td style="color:#94a3b8; font-size:11px;">${idx + 1}</td>
					<td>
						<div class="sqlv-item-desc-cell">
							<div class="item-thumb-box">
								<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
									<rect x="2" y="2" width="20" height="8" rx="2" ry="2"></rect>
									<rect x="2" y="14" width="20" height="8" rx="2" ry="2"></rect>
									<line x1="6" y1="6" x2="6.01" y2="6"></line>
									<line x1="6" y1="18" x2="6.01" y2="18"></line>
								</svg>
							</div>
							<div class="item-meta-wrap">
								<span class="item-name-bold">${esc(it.item_name || it.item_code)}</span>
								<div class="item-meta-sub">
									<span>${esc(it.item_code)}</span>
									${tagsHtml}
								</div>
								${descSnippetHtml}
							</div>
						</div>
					</td>
					<td style="text-align: center;">${qtyCellHtml}</td>
					<td style="text-align: right;">${buyRateCellHtml}</td>
					<td style="text-align: right; color:#64748b; font-size:12px;">${sellPriceHtml}</td>
					<td class="sqlv-row-amount" style="text-align: right; font-weight: 700; color:#0f172a;">${this.formatINR(itemAmount)}</td>
					<td class="sqlv-row-margin" style="text-align: right;">${marginHtml}</td>
					<td style="text-align: center;">
						<div class="custom-rec-chk-wrap ${it.is_recommended ? 'checked' : ''}" 
							data-item-name="${esc(it.name || '')}" 
							data-item-code="${esc(it.item_code || '')}"
							data-item-title="${esc(it.item_name || it.item_code || '')}"
							data-is-best="${it.is_best ? '1' : '0'}"
							data-diff-vs-best="${flt(it.diff_vs_best || 0)}"
							data-comp-rate="${flt(it.competitor_rate || 0)}"
							data-comp-supplier="${esc(it.competitor_supplier || '')}"
							data-buy-rate="${flt(it.rate || 0)}"
							role="checkbox" 
							aria-checked="${it.is_recommended ? 'true' : 'false'}">
							<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" style="${it.is_recommended ? '' : 'display:none;'}"><polyline points="20 6 9 17 4 12"></polyline></svg>
						</div>
					</td>
					<td style="text-align: center; white-space: nowrap;">
						<div style="display:inline-flex; align-items:center; gap:2px;">
							<button class="sqlv-btn-icon-subtle sqlv-btn-desc-row" data-item-idx="${idx}" data-item-row="${esc(it.name || '')}" title="View & Edit Description">
								<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
							</button>
							<button class="sqlv-btn-icon-subtle sqlv-btn-edit-row" data-item-idx="${idx}" data-item-row="${esc(it.name || '')}" title="Edit Item Details">
								<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
							</button>
							<button class="sqlv-btn-trash" data-item-del="${esc(it.name || '')}" data-item-name="${esc(it.item_name || it.item_code || '')}" title="Delete Item">
								<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
							</button>
						</div>
					</td>
				</tr>
			`;
			$tbody.append(rowHtml);
		});

		const taxCgst = (net * 0.09);
		const taxSgst = (net * 0.09);
		const grand = net + taxCgst + taxSgst;

		$("#sqlv-detail-calc-net").text(this.formatINR(net));
		$("#sqlv-detail-calc-cgst").text(this.formatINR(taxCgst));
		$("#sqlv-detail-calc-sgst").text(this.formatINR(taxSgst));
		$("#sqlv-detail-calc-grand").text(this.formatINR(grand));

		$("#sqlv-dkpi-rec-count").text(items.length ? `${recCount}/${items.length}` : "0/0");
	}

	openLinkableItemsPicker(sqName) {
		const me = this;
		if (!sqName) return;

		frappe.call({
			method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.get_linkable_source_items",
			args: { sq_name: sqName },
			freeze: true,
			freeze_message: __("Checking Linked Items…"),
			callback: (r) => {
				const data = r && r.message;
				if (!data) return;

				if (!data.has_source) {
					me._showNoSourceLinkedModal(sqName);
					return;
				}

				if (!data.available_items || !data.available_items.length) {
					me._showSourceAllItemsAddedModal(data);
					return;
				}

				me._renderSourceItemsPickerDialog(sqName, data);
			},
			error: (err) => {
				frappe.msgprint({
					title: __("Source Lookup Error"),
					indicator: "red",
					message: __("Could not fetch items for Supplier Quotation {0}.", [sqName])
				});
			}
		});
	}

	_showNoSourceLinkedModal(sqName) {
		const esc = frappe.utils.escape_html;
		$("#sqlvNoSourceOverlay").remove();

		const $ov = $(`
			<div id="sqlvNoSourceOverlay" style="position:fixed;inset:0;background:rgba(15,23,42,0.5);backdrop-filter:blur(2px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;">
				<div style="background:#fff;border-radius:16px;width:100%;max-width:500px;box-shadow:0 24px 64px rgba(0,0,0,0.2);overflow:hidden;animation:sqlvModalPop 0.18s cubic-bezier(0.16,1,0.3,1);">
					<div style="padding:18px 22px;border-bottom:1px solid rgba(0,0,0,0.08);display:flex;align-items:center;justify-content:space-between;background:#f8fafc;">
						<div style="font-size:15px;font-weight:700;color:#0f172a;display:flex;align-items:center;gap:8px;">
							<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>
							<span>Opportunity / Quotation Required</span>
						</div>
						<button id="sqlvNoSourceClose" type="button" style="width:30px;height:30px;border-radius:50%;border:1px solid rgba(0,0,0,0.1);background:#fff;color:#9ca3af;cursor:pointer;font-size:16px;display:flex;align-items:center;justify-content:center;line-height:1;">&times;</button>
					</div>
					<div style="padding:24px 22px;text-align:center;">
						<div style="width:56px;height:56px;border-radius:50%;background:#eff6ff;color:#2563eb;display:flex;align-items:center;justify-content:center;margin:0 auto 14px;font-size:24px;border:1px solid #bfdbfe;">
							<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
						</div>
						<h4 style="margin:0 0 8px;font-size:16px;font-weight:700;color:#1e293b;">No Linked Opportunity or Customer Quotation</h4>
						<p style="margin:0 0 16px;font-size:13.5px;color:#64748b;line-height:1.5;">To maintain synchronization across deal flows, only items from a linked <b>Opportunity</b> or <b>Customer Quotation</b> can be added to this Supplier Quotation.</p>
						<div style="padding:14px 16px;border-radius:10px;background:#f8fafc;border:1px dashed #cbd5e1;font-size:13px;color:#475569;text-align:left;line-height:1.5;">
							<div style="display:flex;align-items:flex-start;gap:10px;">
								<span style="color:#f59e0b;font-size:18px;">💡</span>
								<div>Please link an Opportunity or Customer Quotation to <b>${esc(sqName)}</b> before adding line items.</div>
							</div>
						</div>
					</div>
					<div style="padding:14px 22px;border-top:1px solid rgba(0,0,0,0.08);background:#f8fafc;display:flex;justify-content:flex-end;align-items:center;gap:10px;">
						<button id="sqlvNoSourceCancel" type="button" style="padding:8px 18px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;color:#475569;font-size:13px;font-weight:600;cursor:pointer;">Close</button>
						<button id="sqlvNoSourceEditDoc" type="button" style="padding:8px 18px;border-radius:8px;border:none;background:#2563eb;color:#fff;font-size:13px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:6px;">Link Opportunity / Quotation</button>
					</div>
				</div>
			</div>
		`).appendTo("body");

		const close = () => { $ov.remove(); $(document).off("keydown.sqlvnosrc"); };
		$(document).on("keydown.sqlvnosrc", (e) => { if (e.key === "Escape") close(); });
		$ov.on("mousedown", (e) => { if (e.target === $ov[0]) close(); });
		$ov.find("#sqlvNoSourceClose, #sqlvNoSourceCancel").on("click", close);
		$ov.find("#sqlvNoSourceEditDoc").on("click", () => {
			close();
			frappe.set_route("Form", "Supplier Quotation", sqName);
		});
	}

	_showSourceAllItemsAddedModal(data) {
		const esc = frappe.utils.escape_html;
		$("#sqlvAllAddedOverlay").remove();

		const srcName = esc(data.source_name || data.linked_opp || data.linked_qtn || "");
		const srcType = esc(data.source_doctype || "Opportunity");
		const totalCount = data.total_source_items || 0;
		const oppName = data.linked_opp;
		const qtnName = data.linked_qtn;

		const $ov = $(`
			<div id="sqlvAllAddedOverlay" style="position:fixed;inset:0;background:rgba(15,23,42,0.5);backdrop-filter:blur(2px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;">
				<div style="background:#fff;border-radius:16px;width:100%;max-width:520px;box-shadow:0 24px 64px rgba(0,0,0,0.2);overflow:hidden;animation:sqlvModalPop 0.18s cubic-bezier(0.16,1,0.3,1);">
					<div style="padding:18px 22px;border-bottom:1px solid rgba(0,0,0,0.08);display:flex;align-items:center;justify-content:space-between;background:#f8fafc;">
						<div style="font-size:15px;font-weight:700;color:#0f172a;display:flex;align-items:center;gap:8px;">
							<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>
							<span>Linked ${srcType} Items</span>
						</div>
						<button id="sqlvAllAddedClose" type="button" style="width:30px;height:30px;border-radius:50%;border:1px solid rgba(0,0,0,0.1);background:#fff;color:#9ca3af;cursor:pointer;font-size:16px;display:flex;align-items:center;justify-content:center;line-height:1;">&times;</button>
					</div>
					<div style="padding:24px 22px;text-align:center;">
						<div style="width:56px;height:56px;border-radius:50%;background:#eff6ff;color:#2563eb;display:flex;align-items:center;justify-content:center;margin:0 auto 14px;font-size:24px;border:1px solid #bfdbfe;">
							<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
						</div>
						<h4 style="margin:0 0 8px;font-size:16px;font-weight:700;color:#1e293b;">All ${srcType} Items Already Added</h4>
						<p style="margin:0 0 16px;font-size:13.5px;color:#64748b;line-height:1.5;">All <b>${totalCount}</b> item${totalCount === 1 ? '' : 's'} from linked ${srcType} <b style="color:#2563eb;">${srcName}</b> are already added to this Supplier Quotation.</p>
						<div style="padding:14px 16px;border-radius:10px;background:#f8fafc;border:1px dashed #cbd5e1;font-size:13px;color:#475569;text-align:left;line-height:1.5;">
							<div style="display:flex;align-items:flex-start;gap:10px;">
								<span style="color:#f59e0b;font-size:18px;">💡</span>
								<div>If you want to add new items, please <b>first add them into ${oppName ? `Opportunity <a href="/app/opp-list-v3/${encodeURIComponent(oppName)}" target="_blank" style="color:#2563eb;font-weight:600;">${esc(oppName)}</a>` : `Quotation <a href="/app/quote-list-v3/${encodeURIComponent(qtnName)}" target="_blank" style="color:#2563eb;font-weight:600;">${esc(qtnName)}</a>`}</b> so all records stay synchronized.</div>
							</div>
						</div>
					</div>
					<div style="padding:14px 22px;border-top:1px solid rgba(0,0,0,0.08);background:#f8fafc;display:flex;justify-content:flex-end;align-items:center;gap:10px;">
						<button id="sqlvAllAddedCancel" type="button" style="padding:8px 18px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;color:#475569;font-size:13px;font-weight:600;cursor:pointer;">Close</button>
						${oppName ? `
							<a href="/app/opp-list-v3/${encodeURIComponent(oppName)}" target="_blank" style="padding:8px 18px;border-radius:8px;border:none;background:#2563eb;color:#fff;font-size:13px;font-weight:600;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;gap:6px;">
								<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
								Open Opportunity
							</a>
						` : ''}
					</div>
				</div>
			</div>
		`).appendTo("body");

		const close = () => { $ov.remove(); $(document).off("keydown.sqlvalladded"); };
		$(document).on("keydown.sqlvalladded", (e) => { if (e.key === "Escape") close(); });
		$ov.on("mousedown", (e) => { if (e.target === $ov[0]) close(); });
		$ov.find("#sqlvAllAddedClose, #sqlvAllAddedCancel").on("click", close);
	}

	_renderSourceItemsPickerDialog(sqName, data) {
		const me = this;
		const esc = frappe.utils.escape_html;
		const availableItems = data.available_items || [];
		const srcType = data.source_doctype || "Opportunity";
		const srcName = data.source_name || data.linked_opp || data.linked_qtn || "";

		$("#sqlvSourcePickerOverlay").remove();

		const rowsHtml = availableItems.map((it, idx) => {
			const qty = Number(it.qty || 1);
			const sellRate = Number(it.selling_rate || 0);
			const code = esc(it.item_code || "");
			const name = esc(it.item_name || it.item_code || "Item");
			const brand = esc(it.brand || "Others");
			const desc = esc(me.stripHtml(it.description || ""));

			return `
				<tr class="sqlv-picker-item-row" data-picker-idx="${idx}" style="cursor:pointer; border-bottom:1px solid #f1f5f9; transition:background 0.1s;">
					<td style="padding:12px 14px; width:38px; text-align:center;">
						<input type="checkbox" class="sqlv-picker-chk" data-picker-idx="${idx}" style="cursor:pointer; width:16px; height:16px; accent-color:#2563eb;">
					</td>
					<td style="padding:12px 14px;">
						<div style="font-weight:600; font-size:13.5px; color:#1e293b;">${name}</div>
						<div style="font-size:12px; color:#64748b; margin-top:2px; display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
							<code>${code}</code>
							${brand ? `<span style="display:inline-block; padding:1px 6px; border-radius:4px; background:#f1f5f9; font-size:11px; color:#475569; font-weight:500;">${brand}</span>` : ''}
							${it.opportunity_type ? `<span style="display:inline-block; padding:1px 6px; border-radius:4px; background:#eff6ff; font-size:11px; color:#2563eb; font-weight:500;">${esc(it.opportunity_type)}</span>` : ''}
						</div>
						${desc && desc !== name ? `<div style="font-size:11.5px; color:#94a3b8; margin-top:3px; max-width:380px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${desc}</div>` : ''}
					</td>
					<td style="padding:12px 14px; text-align:center; width:90px;">
						<input type="number" class="sqlv-picker-qty" data-picker-idx="${idx}" value="${qty}" min="1" step="any" style="width:65px; text-align:center; padding:4px 6px; border:1px solid #cbd5e1; border-radius:6px; font-weight:600; font-size:12.5px;">
						<div style="font-size:11px; color:#94a3b8; margin-top:2px;">${esc(it.uom || 'Nos')}</div>
					</td>
					<td style="padding:12px 14px; text-align:right; width:130px;">
						<input type="number" class="sqlv-picker-buy-rate" data-picker-idx="${idx}" value="0" min="0" step="any" placeholder="0.00" style="width:100px; text-align:right; padding:4px 8px; border:1px solid #cbd5e1; border-radius:6px; font-weight:600; font-size:12.5px;">
						<div style="font-size:11px; color:#64748b; margin-top:2px;">Buy Rate</div>
					</td>
					<td style="padding:12px 14px; text-align:right; font-weight:600; font-size:13px; color:#64748b;">
						${sellRate > 0 ? me.formatINR(sellRate) : '—'}
						<div style="font-size:11px; color:#94a3b8; margin-top:2px;">Sell Price</div>
					</td>
				</tr>
			`;
		}).join("");

		const $ov = $(`
			<div id="sqlvSourcePickerOverlay" style="position:fixed;inset:0;background:rgba(15,23,42,0.5);backdrop-filter:blur(2px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;">
				<div style="background:#fff;border-radius:16px;width:100%;max-width:820px;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.2);overflow:hidden;animation:sqlvModalPop 0.18s cubic-bezier(0.16,1,0.3,1);">
					<!-- Header -->
					<div style="padding:16px 22px;border-bottom:1px solid rgba(0,0,0,0.08);display:flex;align-items:center;justify-content:space-between;background:#f8fafc;">
						<div>
							<div style="display:flex;align-items:center;gap:8px;">
								<span style="display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:6px;background:#eff6ff;color:#2563eb;font-size:11px;font-weight:700;letter-spacing:0.3px;text-transform:uppercase;">
									<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>
									Linked ${srcType}
								</span>
								<h3 style="margin:0;font-size:16px;font-weight:700;color:#0f172a;">Add Items from ${esc(srcName)}</h3>
							</div>
							<div style="font-size:12.5px;color:#64748b;margin-top:3px;">
								Only items belonging to linked ${srcType} <b style="color:#2563eb;">${esc(srcName)}</b> can be added to this Supplier Quotation.
							</div>
						</div>
						<button id="sqlvSourcePickerClose" type="button" style="width:32px;height:32px;border-radius:50%;border:1px solid rgba(0,0,0,0.1);background:#fff;color:#9ca3af;cursor:pointer;font-size:16px;display:flex;align-items:center;justify-content:center;line-height:1;">&times;</button>
					</div>

					<!-- Search & selection toolbar -->
					<div style="padding:12px 22px;border-bottom:1px solid #f1f5f9;background:#fff;display:flex;align-items:center;justify-content:space-between;gap:16px;">
						<div style="position:relative;flex:1;max-width:360px;">
							<input type="text" id="sqlv-picker-search" placeholder="Filter ${srcType.toLowerCase()} items..." style="width:100%;padding:7px 12px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;outline:none;">
						</div>
						<div style="display:flex;align-items:center;gap:12px;">
							<label style="display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;color:#475569;cursor:pointer;margin:0;">
								<input type="checkbox" id="sqlv-picker-select-all" style="width:15px;height:15px;cursor:pointer;accent-color:#2563eb;">
								<span>Select All (${availableItems.length})</span>
							</label>
							<span id="sqlv-picker-selected-badge" style="display:none;font-size:12px;font-weight:600;padding:2px 8px;border-radius:12px;background:#eff6ff;color:#2563eb;">
								0 selected
							</span>
						</div>
					</div>

					<!-- Table Body -->
					<div style="flex:1;overflow-y:auto;background:#fff;">
						<table style="width:100%;border-collapse:collapse;">
							<thead>
								<tr style="position:sticky;top:0;background:#f8fafc;z-index:2;border-bottom:1px solid #e2e8f0;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;">
									<th style="padding:9px 14px;width:38px;text-align:center;"></th>
									<th style="padding:9px 14px;text-align:left;">Item Details</th>
									<th style="padding:9px 14px;text-align:center;">Qty</th>
									<th style="padding:9px 14px;text-align:right;">Buy Rate (₹)</th>
									<th style="padding:9px 14px;text-align:right;">Sell Price (₹)</th>
								</tr>
							</thead>
							<tbody id="sqlv-picker-items-tbody">
								${rowsHtml}
							</tbody>
						</table>
						<div id="sqlv-picker-items-empty" style="display:none;padding:36px 20px;text-align:center;color:#94a3b8;font-size:13px;">
							No items matched your search filter.
						</div>
					</div>

					<!-- Footer -->
					<div style="padding:14px 22px;border-top:1px solid rgba(0,0,0,0.08);background:#f8fafc;display:flex;justify-content:space-between;align-items:center;gap:12px;">
						<div style="font-size:12px;color:#64748b;display:flex;align-items:center;gap:5px;">
							<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
							<span>Items will be added with specified Buy Rates and automatically recalculated.</span>
						</div>
						<div style="display:flex;align-items:center;gap:10px;">
							<button id="sqlvSourcePickerCancel" type="button" style="padding:8px 16px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;color:#475569;font-size:13px;font-weight:600;cursor:pointer;">Cancel</button>
							<button id="sqlvSourcePickerAddBtn" type="button" disabled style="padding:8px 20px;border-radius:8px;border:none;background:#2563eb;color:#fff;font-size:13px;font-weight:600;cursor:pointer;opacity:0.6;display:inline-flex;align-items:center;gap:6px;transition:opacity 0.15s;">
								<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14"></path></svg>
								Add Selected Items (0)
							</button>
						</div>
					</div>
				</div>
			</div>
		`).appendTo("body");

		const close = () => { $ov.remove(); $(document).off("keydown.sqlvsrcpk"); };
		$(document).on("keydown.sqlvsrcpk", (e) => { if (e.key === "Escape") close(); });
		$ov.on("mousedown", (e) => { if (e.target === $ov[0]) close(); });
		$ov.find("#sqlvSourcePickerClose, #sqlvSourcePickerCancel").on("click", close);

		const updateSelectionState = () => {
			const checkedCount = $ov.find(".sqlv-picker-chk:checked").length;
			const totalVisible = $ov.find(".sqlv-picker-item-row:visible .sqlv-picker-chk").length;
			const addBtn = $ov.find("#sqlvSourcePickerAddBtn");
			const badge = $ov.find("#sqlv-picker-selected-badge");

			if (checkedCount > 0) {
				addBtn.prop("disabled", false).css("opacity", "1").html(`<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14"></path></svg> Add Selected Items (${checkedCount})`);
				badge.show().text(`${checkedCount} selected`);
			} else {
				addBtn.prop("disabled", true).css("opacity", "0.6").html(`<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14"></path></svg> Add Selected Items (0)`);
				badge.hide();
			}

			const selectAllChk = $ov.find("#sqlv-picker-select-all");
			if (totalVisible > 0 && checkedCount === totalVisible) {
				selectAllChk.prop("checked", true).prop("indeterminate", false);
			} else if (checkedCount > 0) {
				selectAllChk.prop("checked", false).prop("indeterminate", true);
			} else {
				selectAllChk.prop("checked", false).prop("indeterminate", false);
			}
		};

		$ov.find(".sqlv-picker-item-row").on("click", function (e) {
			if ($(e.target).is("input")) return;
			const chk = $(this).find(".sqlv-picker-chk");
			chk.prop("checked", !chk.prop("checked"));
			updateSelectionState();
		});

		$ov.find(".sqlv-picker-chk").on("change", updateSelectionState);

		$ov.find("#sqlv-picker-select-all").on("change", function () {
			const isChecked = $(this).is(":checked");
			$ov.find(".sqlv-picker-item-row:visible .sqlv-picker-chk").prop("checked", isChecked);
			updateSelectionState();
		});

		$ov.find("#sqlv-picker-search").on("input", function () {
			const q = $(this).val().toLowerCase().trim();
			let visibleCount = 0;
			$ov.find(".sqlv-picker-item-row").each(function () {
				const idx = parseInt($(this).data("pickerIdx"), 10);
				const it = availableItems[idx];
				if (!it) return;
				const text = `${it.item_code || ''} ${it.item_name || ''} ${it.brand || ''} ${me.stripHtml(it.description || '')}`.toLowerCase();
				if (!q || text.includes(q)) {
					$(this).show();
					visibleCount++;
				} else {
					$(this).hide();
				}
			});
			if (visibleCount === 0) {
				$ov.find("#sqlv-picker-items-empty").show();
			} else {
				$ov.find("#sqlv-picker-items-empty").hide();
			}
			updateSelectionState();
		});

		$ov.find("#sqlvSourcePickerAddBtn").on("click", function () {
			const selectedItems = [];
			$ov.find(".sqlv-picker-chk:checked").each(function () {
				const idx = parseInt($(this).data("pickerIdx"), 10);
				if (!isNaN(idx) && availableItems[idx]) {
					const baseItem = availableItems[idx];
					const $row = $(this).closest("tr");
					const qtyVal = flt($row.find(".sqlv-picker-qty").val()) || baseItem.qty || 1;
					const buyRateVal = flt($row.find(".sqlv-picker-buy-rate").val()) || 0;

					selectedItems.push({
						item_code: baseItem.item_code,
						item_name: baseItem.item_name,
						description: baseItem.description,
						brand: baseItem.brand,
						item_group: baseItem.item_group,
						uom: baseItem.uom,
						qty: qtyVal,
						rate: buyRateVal,
						amount: qtyVal * buyRateVal,
						opportunity_item: baseItem.opportunity_item || ""
					});
				}
			});

			if (!selectedItems.length) return;

			const btn = $(this);
			btn.prop("disabled", true).text("Adding…");

			frappe.call({
				method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.add_items_to_supplier_quotation",
				args: {
					sq_name: sqName,
					items: JSON.stringify(selectedItems)
				},
				freeze: true,
				freeze_message: __("Adding Items…"),
				callback: (r) => {
					close();
					if (r && r.message && r.message.status === "success") {
						frappe.show_alert({
							message: __("{0} item(s) added successfully!", [selectedItems.length]),
							indicator: "green"
						});
						me.loadDetailData(sqName);
					}
				},
				error: (err) => {
					btn.prop("disabled", false).html(`<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14"></path></svg> Add Selected Items (${selectedItems.length})`);
					frappe.msgprint({
						title: __("Failed to Add Items"),
						indicator: "red",
						message: err.message || __("An error occurred while adding items.")
					});
				}
			});
		});
	}

	openItemDescriptionModal(idx) {
		const me = this;
		const it = (me.state.currentDoc && me.state.currentDoc.items && me.state.currentDoc.items[idx]);
		if (!it) return;

		$("#sqlvDescModalOverlay").remove();

		const sqName = me.state.currentDoc.name;
		const itemName = it.item_name || it.item_code || `Item ${idx + 1}`;
		const rawDesc = it.description || "";

		const $ov = $(`
			<div id="sqlvDescModalOverlay" style="position:fixed;inset:0;background:rgba(15,23,42,0.5);backdrop-filter:blur(2px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;">
				<div style="background:#fff;border-radius:16px;width:100%;max-width:620px;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.2);overflow:hidden;animation:sqlvModalPop 0.18s cubic-bezier(0.16,1,0.3,1);">
					<!-- Header -->
					<div style="padding:16px 20px 14px;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;background:#f8fafc;">
						<div style="min-width:0;flex:1;">
							<div style="font-size:15px;font-weight:700;color:#0f172a;display:flex;align-items:center;gap:8px;">
								<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
								<span>Item Description</span>
							</div>
							<div style="font-size:12px;color:#64748b;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
								<b>${frappe.utils.escape_html(itemName)}</b> ${it.item_code && it.item_code !== itemName ? `(${frappe.utils.escape_html(it.item_code)})` : ''}
							</div>
						</div>
						<button id="sqlvDescModalClose" style="width:28px;height:28px;border-radius:50%;border:1px solid #e2e8f0;background:transparent;color:#94a3b8;cursor:pointer;font-size:16px;display:flex;align-items:center;justify-content:center;">&times;</button>
					</div>

					<!-- Body -->
					<div style="padding:18px 20px;flex:1;overflow-y:auto;">
						<div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.04em;margin-bottom:6px;">
							DESCRIPTION & SPECIFICATIONS
						</div>
						<div class="rm-rte">
							<div id="sqlv-desc-editor"></div>
						</div>
						<div class="sqlv-desc-cnt" style="text-align:right;font-size:11px;color:#94a3b8;margin-top:6px;"></div>
					</div>

					<!-- Footer -->
					<div style="padding:14px 20px;border-top:1px solid #e2e8f0;background:#f8fafc;display:flex;justify-content:flex-end;align-items:center;gap:10px;">
						<button id="sqlvDescModalCancel" type="button" style="padding:8px 16px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;color:#475569;font-size:13px;font-weight:600;cursor:pointer;">Cancel</button>
						<button id="sqlvDescModalSave" type="button" style="padding:8px 18px;border-radius:8px;border:none;background:#2563eb;color:#fff;font-size:13px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:5px;">
							<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline></svg>
							Save Description
						</button>
					</div>
				</div>
			</div>
		`).appendTo("body");

		const close = () => { $ov.remove(); $(document).off("keydown.sqlvdesc"); };
		$(document).on("keydown.sqlvdesc", (e) => { if (e.key === "Escape") close(); });
		$ov.on("mousedown", (e) => { if (e.target === $ov[0]) close(); });
		$ov.find("#sqlvDescModalClose, #sqlvDescModalCancel").on("click", close);

		const descEditor = rmMountDescEditor($ov.find("#sqlv-desc-editor"), rawDesc, {
			onChange: (html, txt) => $ov.find(".sqlv-desc-cnt").text(txt.length + " characters"),
		});
		$ov.find(".sqlv-desc-cnt").text(descEditor.text().length + " characters");
		descEditor.focus();

		$ov.find("#sqlvDescModalSave").on("click", function () {
			const newHtml = descEditor.get();
			const btn = $(this);
			btn.prop("disabled", true).text("Saving…");

			frappe.call({
				method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.update_supplier_quotation_item",
				args: {
					sq_name: sqName,
					item_row_name: it.name,
					description: newHtml
				},
				callback: (r) => {
					close();
					if (r && r.message && r.message.status === "success") {
						frappe.show_alert({ message: __("Description updated successfully!"), indicator: "green" });
						me.loadDetailData(sqName);
					}
				},
				error: () => {
					btn.prop("disabled", false).text("Save Description");
				}
			});
		});
	}

	openWizardItemDescriptionModal(idx) {
		const me = this;
		const it = (me.state.newFormData && me.state.newFormData.items && me.state.newFormData.items[idx]);
		if (!it) return;

		$("#sqlvDescModalOverlay").remove();

		const itemName = it.item_name || it.item_code || `Item ${idx + 1}`;
		const rawDesc = it.description || "";

		const $ov = $(`
			<div id="sqlvDescModalOverlay" style="position:fixed;inset:0;background:rgba(15,23,42,0.5);backdrop-filter:blur(2px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;">
				<div style="background:#fff;border-radius:16px;width:100%;max-width:620px;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.2);overflow:hidden;animation:sqlvModalPop 0.18s cubic-bezier(0.16,1,0.3,1);">
					<!-- Header -->
					<div style="padding:16px 20px 14px;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;background:#f8fafc;">
						<div style="min-width:0;flex:1;">
							<div style="font-size:15px;font-weight:700;color:#0f172a;display:flex;align-items:center;gap:8px;">
								<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
								<span>Item Description</span>
							</div>
							<div style="font-size:12px;color:#64748b;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
								<b>${frappe.utils.escape_html(itemName)}</b> ${it.item_code && it.item_code !== itemName ? `(${frappe.utils.escape_html(it.item_code)})` : ''}
							</div>
						</div>
						<button id="sqlvDescModalClose" style="width:28px;height:28px;border-radius:50%;border:1px solid #e2e8f0;background:transparent;color:#94a3b8;cursor:pointer;font-size:16px;display:flex;align-items:center;justify-content:center;">&times;</button>
					</div>

					<!-- Body -->
					<div style="padding:18px 20px;flex:1;overflow-y:auto;">
						<div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.04em;margin-bottom:6px;">
							DESCRIPTION & SPECIFICATIONS
						</div>
						<div class="rm-rte">
							<div id="sqlv-desc-editor"></div>
						</div>
						<div class="sqlv-desc-cnt" style="text-align:right;font-size:11px;color:#94a3b8;margin-top:6px;"></div>
					</div>

					<!-- Footer -->
					<div style="padding:14px 20px;border-top:1px solid #e2e8f0;background:#f8fafc;display:flex;justify-content:flex-end;align-items:center;gap:10px;">
						<button id="sqlvDescModalCancel" type="button" style="padding:8px 16px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;color:#475569;font-size:13px;font-weight:600;cursor:pointer;">Cancel</button>
						<button id="sqlvDescModalSave" type="button" style="padding:8px 18px;border-radius:8px;border:none;background:#2563eb;color:#fff;font-size:13px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:5px;">
							<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline></svg>
							Save Description
						</button>
					</div>
				</div>
			</div>
		`).appendTo("body");

		const close = () => { $ov.remove(); $(document).off("keydown.sqlvdesc"); };
		$(document).on("keydown.sqlvdesc", (e) => { if (e.key === "Escape") close(); });
		$ov.on("mousedown", (e) => { if (e.target === $ov[0]) close(); });
		$ov.find("#sqlvDescModalClose, #sqlvDescModalCancel").on("click", close);

		const descEditor = rmMountDescEditor($ov.find("#sqlv-desc-editor"), rawDesc, {
			onChange: (html, txt) => $ov.find(".sqlv-desc-cnt").text(txt.length + " characters"),
		});
		$ov.find(".sqlv-desc-cnt").text(descEditor.text().length + " characters");
		descEditor.focus();

		$ov.find("#sqlvDescModalSave").on("click", function () {
			const newHtml = descEditor.get();
			me.state.newFormData.items[idx].description = newHtml;

			const descText = me.stripHtml(newHtml || "").trim();
			const $snippet = me.$content.find(`.sqlv-wiz-desc-snippet[data-idx="${idx}"]`);
			if ($snippet.length) {
				$snippet.html(descText ? frappe.utils.escape_html(descText) : '<span style="color:#94a3b8; font-style:italic;">+ Add Description</span>')
					.attr("title", descText || "Click to view/edit description in modal");
			}

			close();
			frappe.show_alert({ message: __("Description updated!"), indicator: "green" });
		});
	}

	openEditItemModal(idx) {
		const me = this;
		const it = (me.state.currentDoc && me.state.currentDoc.items && me.state.currentDoc.items[idx]);
		if (!it) return;

		$("#sqlvEditItemModalOverlay").remove();

		const sqName = me.state.currentDoc.name;
		const esc = frappe.utils.escape_html;
		const itemName = it.item_name || it.item_code || `Item ${idx + 1}`;
		const qty = it.qty || 1;
		const rate = it.rate || 0;
		const desc = it.description || "";

		const $ov = $(`
			<div id="sqlvEditItemModalOverlay" style="position:fixed;inset:0;background:rgba(15,23,42,0.5);backdrop-filter:blur(2px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;">
				<div style="background:#fff;border-radius:16px;width:100%;max-width:550px;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.2);overflow:hidden;animation:sqlvModalPop 0.18s cubic-bezier(0.16,1,0.3,1);">
					<!-- Header -->
					<div style="padding:16px 20px 14px;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;background:#f8fafc;">
						<div style="min-width:0;flex:1;">
							<div style="font-size:15px;font-weight:700;color:#0f172a;display:flex;align-items:center;gap:8px;">
								<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
								<span>Edit Item Details</span>
							</div>
							<div style="font-size:12px;color:#64748b;margin-top:2px;">
								${esc(itemName)}
							</div>
						</div>
						<button id="sqlvEditItemModalClose" style="width:28px;height:28px;border-radius:50%;border:1px solid #e2e8f0;background:transparent;color:#94a3b8;cursor:pointer;font-size:16px;display:flex;align-items:center;justify-content:center;">&times;</button>
					</div>

					<!-- Body -->
					<div style="padding:20px;flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:14px;">
						<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
							<div>
								<label style="display:block;font-size:11.5px;font-weight:700;color:#64748b;text-transform:uppercase;margin-bottom:5px;">Quantity</label>
								<input type="number" id="sqlv-edit-m-qty" value="${qty}" min="1" step="any" style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13.5px;font-weight:600;outline:none;">
							</div>
							<div>
								<label style="display:block;font-size:11.5px;font-weight:700;color:#64748b;text-transform:uppercase;margin-bottom:5px;">Buy Rate (₹)</label>
								<input type="number" id="sqlv-edit-m-rate" value="${rate}" min="0" step="any" style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13.5px;font-weight:600;outline:none;">
							</div>
						</div>
						<div>
							<label style="display:block;font-size:11.5px;font-weight:700;color:#64748b;text-transform:uppercase;margin-bottom:5px;">Total Amount Preview</label>
							<div id="sqlv-edit-m-amt-preview" style="font-size:15px;font-weight:700;color:#2563eb;padding:8px 12px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;">
								${me.formatINR(qty * rate)}
							</div>
						</div>
						<div>
							<label style="display:block;font-size:11.5px;font-weight:700;color:#64748b;text-transform:uppercase;margin-bottom:5px;">Description</label>
							<div class="rm-rte rm-rte-sm"><div id="sqlv-edit-m-desc"></div></div>
						</div>
					</div>

					<!-- Footer -->
					<div style="padding:14px 20px;border-top:1px solid #e2e8f0;background:#f8fafc;display:flex;justify-content:flex-end;align-items:center;gap:10px;">
						<button id="sqlvEditItemModalCancel" type="button" style="padding:8px 16px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;color:#475569;font-size:13px;font-weight:600;cursor:pointer;">Cancel</button>
						<button id="sqlvEditItemModalSave" type="button" style="padding:8px 18px;border-radius:8px;border:none;background:#2563eb;color:#fff;font-size:13px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:5px;">
							<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline></svg>
							Update Item
						</button>
					</div>
				</div>
			</div>
		`).appendTo("body");

		const close = () => { $ov.remove(); $(document).off("keydown.sqlveditm"); };
		$(document).on("keydown.sqlveditm", (e) => { if (e.key === "Escape") close(); });
		$ov.on("mousedown", (e) => { if (e.target === $ov[0]) close(); });
		$ov.find("#sqlvEditItemModalClose, #sqlvEditItemModalCancel").on("click", close);

		const updateAmt = () => {
			const q = flt($ov.find("#sqlv-edit-m-qty").val()) || 0;
			const r = flt($ov.find("#sqlv-edit-m-rate").val()) || 0;
			$ov.find("#sqlv-edit-m-amt-preview").text(me.formatINR(q * r));
		};
		$ov.find("#sqlv-edit-m-qty, #sqlv-edit-m-rate").on("input", updateAmt);

		const editDescEditor = rmMountDescEditor($ov.find("#sqlv-edit-m-desc"), desc);

		$ov.find("#sqlvEditItemModalSave").on("click", function () {
			const newQty = flt($ov.find("#sqlv-edit-m-qty").val()) || 1;
			const newRate = flt($ov.find("#sqlv-edit-m-rate").val()) || 0;
			const newDesc = editDescEditor.get();

			const btn = $(this);
			btn.prop("disabled", true).text("Updating…");

			frappe.call({
				method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.update_supplier_quotation_item",
				args: {
					sq_name: sqName,
					item_row_name: it.name,
					qty: newQty,
					rate: newRate,
					description: newDesc
				},
				callback: (r) => {
					close();
					if (r && r.message && r.message.status === "success") {
						frappe.show_alert({ message: __("Item updated successfully!"), indicator: "green" });
						me.loadDetailData(sqName);
					}
				},
				error: () => {
					btn.prop("disabled", false).text("Update Item");
				}
			});
		});
	}

	openAddSupplierContactModal(doc) {
		const me = this;
		$("#sqlvAddContactModal").remove();

		const supp = doc.supplier_details || {};
		const allContacts = supp.available_contacts || [];
		const currentContacts = doc._contacts || (supp && supp.contacts) || [];
		const addedDocnames = new Set(currentContacts.map(c => c.docname || c.name));
		const available = allContacts.filter(c => !addedDocnames.has(c.docname || c.name));
		const suppName = doc.supplier_name || doc.supplier || "Supplier";

		const contactsHtml = available.length ? available.map((c, i) => {
			const cIni = c.name.replace(/[^a-zA-Z ]/g, "").split(" ").filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "C";
			return `
				<div class="sqlv-con-pick" data-ci="${i}" style="display:flex;align-items:center;gap:12px;padding:10px 14px;border:1px solid #e2e8f0;border-radius:10px;background:#fff;transition:all .15s;margin-bottom:8px;">
					<div style="width:34px;height:34px;border-radius:50%;background:#eff6ff;color:#2563eb;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;flex-shrink:0;">${cIni}</div>
					<div style="flex:1;min-width:0;">
						<div style="font-size:13px;font-weight:700;color:#0f172a;">${frappe.utils.escape_html(c.name)}</div>
						<div style="font-size:11px;color:#64748b;margin-top:1px;">${frappe.utils.escape_html(c.designation || 'Contact Person')}</div>
						<div style="font-size:11px;color:#475569;margin-top:2px;display:flex;gap:12px;flex-wrap:wrap;">
							${c.phone ? `<span><i class="fa fa-phone" style="font-size:10px;margin-right:3px;"></i>${frappe.utils.escape_html(c.phone)}</span>` : ''}
							${c.email ? `<span><i class="fa fa-envelope" style="font-size:10px;margin-right:3px;"></i>${frappe.utils.escape_html(c.email)}</span>` : ''}
						</div>
					</div>
					<button type="button" class="sqlv-btn-pick-add" data-docname="${frappe.utils.escape_html(c.docname)}" style="height:30px;padding:0 12px;border-radius:6px;border:none;background:#2563eb;color:#fff;font-size:11.5px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:4px;">
						+ Add
					</button>
				</div>
			`;
		}).join("") : `
			<div style="text-align:center;padding:28px 16px;color:#64748b;font-size:12px;border:1px dashed #e2e8f0;border-radius:8px;background:#f8fafc;">
				${allContacts.length ? 'All supplier contacts are already added to this quotation.' : 'No additional contacts found on file for this supplier.'}
			</div>
		`;

		const $modal = $(`
			<div id="sqlvAddContactModal" style="position:fixed;inset:0;background:rgba(15,23,42,0.5);backdrop-filter:blur(3px);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;">
				<div style="background:#fff;border-radius:14px;width:100%;max-width:500px;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.25);overflow:hidden;border:1px solid #e2e8f0;font-family:inherit;">
					<div style="padding:16px 20px;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;background:#f8fafc;">
						<div>
							<h3 style="font-size:15px;font-weight:700;color:#0f172a;margin:0;">Add Contact Person</h3>
							<div style="font-size:12px;color:#64748b;margin-top:2px;">${frappe.utils.escape_html(suppName)} · ${frappe.utils.escape_html(doc.name)}</div>
						</div>
						<button id="sqlvCloseAddConBtn" style="width:30px;height:30px;border-radius:50%;border:1px solid #cbd5e1;background:#fff;color:#64748b;cursor:pointer;font-size:15px;display:flex;align-items:center;justify-content:center;">&times;</button>
					</div>

					<div style="flex:1;overflow-y:auto;padding:16px 20px;">
						${contactsHtml}
					</div>

					<div style="padding:12px 20px;border-top:1px solid #e2e8f0;display:flex;justify-content:flex-end;gap:10px;background:#f8fafc;">
						<button id="sqlvCancelAddConBtn" style="padding:7px 16px;border-radius:6px;background:#fff;border:1px solid #cbd5e1;color:#475569;font-size:12px;font-weight:600;cursor:pointer;">Cancel</button>
					</div>
				</div>
			</div>
		`);

		$("body").append($modal);

		$modal.find("#sqlvCloseAddConBtn, #sqlvCancelAddConBtn").on("click", () => {
			$modal.remove();
		});

		$modal.on("click", ".sqlv-btn-pick-add", function (e) {
			const docname = $(this).data("docname");
			const picked = allContacts.find(c => c.docname === docname);
			if (!picked) return;

			const newContacts = currentContacts.slice();
			newContacts.push({
				user_name: picked.docname,
				docname: picked.docname,
				name: picked.docname,
				full_name: picked.name,
				email: picked.email || "",
				phone: picked.phone || "",
				designation: picked.designation || "Contact Person",
				is_primary: (newContacts.length === 0),
				poc: (newContacts.length === 0) ? 1 : 0
			});

			frappe.call({
				method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.save_supplier_quotation_contacts",
				args: {
					sq_name: doc.name,
					contacts: JSON.stringify(newContacts)
				},
				freeze: true,
				freeze_message: __("Adding contact..."),
				callback: (r) => {
					if (r && r.message && r.message.status === "success") {
						frappe.show_alert({ message: __("Contact added successfully."), indicator: "green" });
						$modal.remove();
						me.loadDetailData(doc.name);
					}
				}
			});
		});
	}

	openChangeSupplierAddressModal(doc) {
		const me = this;
		$("#sqlvChangeAddrModal").remove();

		const supp = doc.supplier_details || {};
		const addresses = supp.available_addresses || [];
		const currentAddress = (supp.address && supp.address.supplier_address) || doc.supplier_address || "";
		const suppName = doc.supplier_name || doc.supplier || "Supplier";

		const addressesHtml = addresses.length ? addresses.map(a => {
			const isSel = (a.docname === currentAddress);
			const fullAddr = [a.address_line1, a.address_line2, a.city, a.state, a.pincode, a.country].filter(Boolean).join(", ");
			return `
				<div class="sqlv-pick-item ${isSel ? 'active' : ''}" data-docname="${frappe.utils.escape_html(a.docname)}" style="display:flex;align-items:flex-start;gap:12px;padding:11px 14px;border:1.5px solid ${isSel ? '#2563eb' : '#e2e8f0'};border-radius:10px;cursor:pointer;background:${isSel ? '#eff6ff' : '#fff'};transition:all .15s;margin-bottom:8px;">
					<div style="width:34px;height:34px;border-radius:8px;background:${isSel ? '#dbeafe' : '#f1f5f9'};color:${isSel ? '#1e40af' : '#475569'};display:flex;align-items:center;justify-content:center;font-size:14px;flex-shrink:0;margin-top:2px;">
						<i class="fa fa-map-marker"></i>
					</div>
					<div style="flex:1;min-width:0;">
						<div style="display:flex;align-items:center;gap:6px;">
							<b style="font-size:13px;color:#0f172a;">${frappe.utils.escape_html(a.title || a.docname)}</b>
							<span style="font-size:9.5px;padding:1px 6px;background:#e0f2fe;color:#0369a1;border-radius:4px;font-weight:700;text-transform:uppercase;">${frappe.utils.escape_html(a.address_type || 'Address')}</span>
							${isSel ? '<span style="font-size:9.5px;padding:1px 6px;background:#2563eb;color:#fff;border-radius:4px;font-weight:700;">CURRENT</span>' : ''}
						</div>
						<div style="font-size:11.5px;color:#475569;margin-top:4px;line-height:1.45;">${frappe.utils.escape_html(fullAddr || 'No address text')}</div>
						${a.gstin ? `<div style="font-size:11px;color:#1e40af;font-weight:600;margin-top:3px;">GSTIN: ${frappe.utils.escape_html(a.gstin)}</div>` : ''}
					</div>
					<button type="button" class="sqlv-btn-select-address" data-docname="${frappe.utils.escape_html(a.docname)}" style="height:30px;padding:0 12px;border-radius:6px;border:1px solid ${isSel ? '#2563eb' : '#cbd5e1'};background:${isSel ? '#2563eb' : '#fff'};color:${isSel ? '#fff' : '#334155'};font-size:11.5px;font-weight:600;cursor:pointer;align-self:center;">
						${isSel ? 'Selected' : 'Select'}
					</button>
				</div>
			`;
		}).join("") : `
			<div style="text-align:center;padding:28px 16px;color:#64748b;font-size:12px;border:1px dashed #e2e8f0;border-radius:8px;background:#f8fafc;">
				No addresses found on file for this supplier.
			</div>
		`;

		const $modal = $(`
			<div id="sqlvChangeAddrModal" style="position:fixed;inset:0;background:rgba(15,23,42,0.5);backdrop-filter:blur(3px);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;">
				<div style="background:#fff;border-radius:14px;width:100%;max-width:520px;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.25);overflow:hidden;border:1px solid #e2e8f0;font-family:inherit;">
					<div style="padding:16px 20px;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;background:#f8fafc;">
						<div>
							<h3 style="font-size:15px;font-weight:700;color:#0f172a;margin:0;">Select Supplier Address</h3>
							<div style="font-size:12px;color:#64748b;margin-top:2px;">${frappe.utils.escape_html(suppName)} · ${frappe.utils.escape_html(doc.name)}</div>
						</div>
						<button id="sqlvCloseChangeAddrBtn" style="width:30px;height:30px;border-radius:50%;border:1px solid #cbd5e1;background:#fff;color:#64748b;cursor:pointer;font-size:15px;display:flex;align-items:center;justify-content:center;">&times;</button>
					</div>

					<div style="flex:1;overflow-y:auto;padding:16px 20px;">
						${addressesHtml}
					</div>

					<div style="padding:12px 20px;border-top:1px solid #e2e8f0;display:flex;justify-content:flex-end;gap:10px;background:#f8fafc;">
						<button id="sqlvCancelChangeAddrBtn" style="padding:7px 16px;border-radius:6px;background:#fff;border:1px solid #cbd5e1;color:#475569;font-size:12px;font-weight:600;cursor:pointer;">Cancel</button>
					</div>
				</div>
			</div>
		`);

		$("body").append($modal);

		$modal.find("#sqlvCloseChangeAddrBtn, #sqlvCancelChangeAddrBtn").on("click", () => {
			$modal.remove();
		});

		$modal.on("click", ".sqlv-btn-select-address, .sqlv-pick-item", function (e) {
			const docname = $(this).closest("[data-docname]").data("docname");
			if (!docname) return;
			frappe.call({
				method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.update_supplier_quotation_address",
				args: { sq_name: doc.name, supplier_address: docname },
				freeze: true,
				freeze_message: __("Updating address..."),
				callback: (r) => {
					if (r && r.message && r.message.status === "success") {
						frappe.show_alert({ message: __("Address updated successfully."), indicator: "green" });
						$modal.remove();
						me.loadDetailData(doc.name);
					}
				}
			});
		});
	}

	renderPriceComparison(comp = {}) {
		const esc = frappe.utils.escape_html;
		const $tbody = $("#sqlv-comp-tbody");
		$tbody.empty();

		if (!comp || !comp.has_data || !comp.items || !comp.items.length) {
			$("#sqlv-comp-against-qtn").text(comp.against_qtn || "-");
			$("#sqlv-comp-th-this").text("-");
			$("#sqlv-comp-th-other").text("-");
			$tbody.html(`
				<tr>
					<td colspan="4" style="text-align:center; padding: 28px; color: #94a3b8; font-size: 12px;">
						No competitor supplier quotations found to compare for this quotation or opportunity.
					</td>
				</tr>
			`);
			$(".sqlv-comp-table tfoot").hide();
			return;
		}

		$(".sqlv-comp-table tfoot").show();
		$("#sqlv-comp-against-qtn").text(comp.against_qtn || "-");
		$("#sqlv-comp-th-this").text(`${comp.this_supplier || "This supplier"} · this`);
		if (comp.other_sq_id) {
			$("#sqlv-comp-th-other").html(`${esc(comp.other_supplier || "Competitor")} · <a href="#" class="sqlv-th-sq-link" data-sq="${esc(comp.other_sq_id)}" style="color:#4f46e5; text-decoration:underline;">${esc(comp.other_sq_id)}</a>`);
		} else {
			$("#sqlv-comp-th-other").text(`${comp.other_supplier || "Competitor"}`);
		}

		const items = comp.items || [];
		items.forEach(it => {
			const isThisPicked = Boolean(it.this_is_recommended);
			const isOtherPicked = Boolean(it.other_is_recommended);

			// This Supplier Rate Cell
			const thisRateVal = this.formatINR(it.this_rate);
			const thisPill = it.best_is_this
				? `<span class="comp-pill-best" title="Lowest rate">${thisRateVal}</span>`
				: `<span>${thisRateVal}</span>`;
			const thisPickedBadge = isThisPicked
				? `<span class="comp-picked-pill" title="User chosen price"><svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg> Picked</span>`
				: "";
			const thisRateHtml = `<div class="comp-rate-wrap">${thisPill}${thisPickedBadge}</div>`;

			// Competitor Supplier Rate Cell
			let otherRateHtml = "";
			if (it.other_rate !== null && it.other_rate !== undefined) {
				const otherRateVal = this.formatINR(it.other_rate);
				const otherPill = !it.best_is_this
					? `<span class="comp-pill-best" title="Lowest rate">${otherRateVal}</span>`
					: `<span>${otherRateVal}</span>`;
				const otherPickedBadge = isOtherPicked
					? `<span class="comp-picked-pill other" title="User chosen price in competitor quote"><svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg> Picked</span>`
					: "";
				otherRateHtml = `<div class="comp-rate-wrap">${otherPill}${otherPickedBadge}</div>`;
			} else {
				otherRateHtml = `<span style="color:#94a3b8;">-</span>`;
			}

			const diffClass = it.diff_is_positive ? "text-danger" : "text-good";
			const unitHint = (flt(it.qty) > 1 && it.diff_unit_str)
				? `<span style="display:block; font-size:10px; color:#94a3b8; font-weight:normal;">(${esc(it.diff_unit_str)} × ${it.qty})</span>`
				: "";

			$tbody.append(`
				<tr data-item-code="${esc(it.item_code || '')}" data-row-name="${esc(it.item_row_name || '')}">
					<td style="font-weight: 500; color:#0f172a;">${esc(it.name)}</td>
					<td style="text-align: right;">${thisRateHtml}</td>
					<td style="text-align: right;">${otherRateHtml}</td>
					<td style="text-align: right;" class="${diffClass}">
						<b>${esc(it.diff || '-')}</b>
						${unitHint}
					</td>
				</tr>
			`);
		});

		$("#sqlv-comp-foot-this").text(this.formatINR(comp.this_net_total || 0));
		$("#sqlv-comp-foot-other").text(comp.other_net_total ? this.formatINR(comp.other_net_total) : "-");
		const footDiffClass = comp.diff_is_positive ? "text-danger" : "text-good";
		$("#sqlv-comp-foot-diff").attr("class", footDiffClass).html(`<b>${esc(comp.net_diff || "-")}</b>`);
	}

	renderTerms(terms = [], doc = {}) {
		const esc = frappe.utils.escape_html;
		const resolvedPayTerms = doc.payment_terms_template || doc.supplier_details?.payment_terms || (doc.tc_name && !doc.tc_name.toLowerCase().includes("standard") ? doc.tc_name : "30 Days Credit");
		$("#sqlv-term-pay").html(`<span style="background:#eff6ff; color:#1d4ed8; padding:3px 9px; border-radius:4px; font-weight:600; font-size:12px;">${esc(resolvedPayTerms)}</span>`);

		if (terms && terms.length) {
			const map = {
				"Delivery": "#sqlv-term-delivery",
				"Freight": "#sqlv-term-freight",
				"Taxes": "#sqlv-term-taxes",
				"Licence activation": "#sqlv-term-license"
			};
			terms.forEach(t => {
				const sel = map[t.label];
				if (sel) {
					$(sel).text(t.val || "-");
				}
			});
		}

		// Render Payment Schedule Split Bar & Milestones (Matching quote_list_v3)
		const $schedBox = $("#sqlv-payment-schedule-box");
		let sched = doc.payment_schedule || [];
		const totalAmt = flt(doc.grand_total || doc.net_total || 0);

		if (!sched || !sched.length) {
			sched = [{
				payment_term: resolvedPayTerms,
				description: resolvedPayTerms,
				invoice_portion: 100,
				credit_days: 30,
				payment_amount: totalAmt
			}];
		}

		const barColors = ["#2563eb", "#10b981", "#f59e0b", "#7c3aed", "#db2777", "#0891b2"];
		let splitSegmentsHtml = "";
		let milestoneCardsHtml = "";

		sched.forEach((ps, idx) => {
			const portion = flt(ps.invoice_portion) || (totalAmt > 0 ? (flt(ps.payment_amount) / totalAmt * 100) : (100 / sched.length));
			const color = barColors[idx % barColors.length];
			const rounded = Math.round(portion);
			const amt = ps.payment_amount ? this.formatINR(ps.payment_amount) : this.formatINR(totalAmt * portion / 100);
			const desc = ps.payment_term || ps.description || `Milestone ${idx + 1}`;
			const creditDays = cint(ps.credit_days || 0);

			let dueText = "on order";
			const dLower = desc.toLowerCase();
			if (idx === 0 || dLower.includes("advance") || dLower.includes("along with po")) {
				dueText = "on order";
			} else if (creditDays > 0) {
				dueText = `${creditDays} days credit`;
			} else if (dLower.includes("delivery")) {
				dueText = "on delivery";
			} else {
				dueText = "against invoice";
			}

			splitSegmentsHtml += `
				<div class="sqlv-split-segment" style="width:${portion}%; background:${color}; display:flex; align-items:center; justify-content:center; color:#fff; font-weight:700; font-size:12px; border-radius:${idx === 0 ? '6px 0 0 6px' : (idx === sched.length - 1 ? '0 6px 6px 0' : '0')};" title="${esc(desc)}: ${rounded}% (${amt})">
					${rounded}%
				</div>
			`;

			milestoneCardsHtml += `
				<div class="sqlv-pay-milestone-box" style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:12px 14px; display:flex; flex-direction:column; justify-content:space-between; min-width:180px;">
					<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:6px;">
						<div style="display:flex; align-items:center; gap:6px; min-width:0;">
							<span style="width:8px; height:8px; border-radius:50%; background:${color}; flex-shrink:0;"></span>
							<span class="title" style="font-size:12px; font-weight:700; color:#334155; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${esc(desc)}">${esc(desc)}</span>
						</div>
						<span style="font-size:11px; font-weight:700; color:#475569; background:#e2e8f0; padding:1px 6px; border-radius:4px;">${rounded}%</span>
					</div>
					<div class="amount" style="font-size:15px; font-weight:800; color:#0f172a; margin-bottom:4px;">${amt}</div>
					<div style="font-size:11px; color:#64748b;">${esc(dueText)}</div>
				</div>
			`;
		});

		$schedBox.html(`
			<div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:10px;">
				<div style="display:flex; align-items:center; gap:8px;">
					<span style="font-size:13px; font-weight:700; color:#0f172a;">Payment Schedule</span>
					<span style="font-size:12px; color:#64748b;">${esc(resolvedPayTerms)} · ${sched.length} milestone${sched.length > 1 ? 's' : ''}</span>
				</div>
				<span class="sqlv-pill" style="background:#eff6ff; color:#1d4ed8; font-size:11px; font-weight:600; padding:2px 8px; border-radius:9999px;">Standard terms</span>
			</div>
			<div class="sqlv-split-bar" style="display:flex; height:28px; border-radius:6px; overflow:hidden; gap:2px; margin-bottom:12px;">
				${splitSegmentsHtml}
			</div>
			<div class="sqlv-pay-milestone-grid" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:12px; margin-bottom:6px;">
				${milestoneCardsHtml}
			</div>
		`).show();
	}

	renderDealFlow(flow = []) {
		const esc = frappe.utils.escape_html;
		const $box = $("#sqlv-deal-flow-timeline");
		$box.empty();

		flow.forEach(step => {
			let circleHtml = "";
			if (step.state === "completed") {
				circleHtml = `<div class="flow-node-circle circle-completed">
					<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg>
				</div>`;
			} else if (step.state === "active") {
				circleHtml = `<div class="flow-node-circle circle-active">
					<span style="width:6px; height:6px; border-radius:50%; background:#fff;"></span>
				</div>`;
			} else {
				circleHtml = `<div class="flow-node-circle circle-pending"></div>`;
			}

			const isClickable = Boolean(step.docname || (step.route_page && step.route_page !== ""));
			const titleClass = step.state === "pending" ? "flow-title text-muted" : "flow-title";
			const hoverTitle = isClickable ? `Click to open ${esc(step.stage)} (${esc(step.docname || '')})` : "";

			$box.append(`
				<div class="flow-step-item ${isClickable ? 'is-clickable' : ''}" 
					data-route-page="${esc(step.route_page || '')}" 
					data-docname="${esc(step.docname || '')}" 
					data-stage="${esc(step.stage || '')}" 
					title="${hoverTitle}">
					${circleHtml}
					<div class="flow-step-content">
						<div>
							<div class="${titleClass}">${esc(step.stage)}</div>
							<div class="flow-sub">${esc(step.sub)}</div>
						</div>
						<div class="flow-step-meta">
							<span class="flow-badge badge-${step.badge_type || 'gray'}">${esc(step.badge)}</span>
							${step.date ? `<span class="flow-date">${esc(step.date)}</span>` : ""}
						</div>
					</div>
				</div>
			`);
		});
	}

	/* ==========================================================================
	   Activity Management (Notes, Calls, Appointments, Tasks, Comments, Attachments)
	   Matching opp_list_v3 detail view inside activity section
	   ========================================================================== */
	actTypes() {
		return {
			Note: ["#eef2ff", "#4338ca", "M14 3v4a1 1 0 0 0 1 1h4M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2zM9 13h6M9 17h4"],
			Call: ["#d9f7ea", "#047857", "M5 4h4l2 5l-2.5 1.5a11 11 0 0 0 5 5l1.5 -2.5l5 2v4a2 2 0 0 1 -2 2a16 16 0 0 1 -15 -15a2 2 0 0 1 2 -2"],
			Appointment: ["#fff0e2", "#c2410c", "M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2zM16 3v4M8 3v4M4 11h16"],
			Task: ["#ffe4e6", "#be123c", "M9 11l3 3l8 -8M20 12v6a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2h9"],
			Comment: ["#f1f3f9", "#4b5270", "M8 9h8M8 13h6M18 4a3 3 0 0 1 3 3v8a3 3 0 0 1 -3 3h-5l-5 3v-3h-2a3 3 0 0 1 -3 -3v-8a3 3 0 0 1 3 -3h12z"],
			Attachment: ["#e0f2fe", "#0284c7", "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8"],
		};
	}

	brandColor(b) {
		const PAL = [["#fff1f2", "#c81e3a"], ["#e0f2fe", "#0369a1"], ["#eef2ff", "#3730a3"], ["#ecfdf5", "#047857"], ["#fff7ed", "#c2410c"], ["#fdf4ff", "#a21caf"], ["#f0fdfa", "#0f766e"]];
		if (!b) return ["#f1f3f9", "#4b5270"];
		let h = 0;
		for (let i = 0; i < b.length; i++) h = (h * 31 + b.charCodeAt(i)) % 997;
		return PAL[h % PAL.length];
	}

	userFullName(uid) {
		if (!uid) return "—";
		try {
			if (typeof frappe.user_info === "function") {
				const info = frappe.user_info(uid);
				if (info && info.fullname && info.fullname !== "You" && info.fullname !== __("You")) {
					return info.fullname;
				}
			}
			if (frappe.boot && frappe.boot.user_info && frappe.boot.user_info[uid]) {
				const info = frappe.boot.user_info[uid];
				if (info.fullname && info.fullname !== "You" && info.fullname !== __("You")) {
					return info.fullname;
				}
			}
			if (frappe.boot && frappe.boot.user && (uid === frappe.session.user || uid === frappe.boot.user.name)) {
				const fn = frappe.boot.user.fullname || frappe.boot.user.full_name;
				if (fn && fn !== "You" && fn !== __("You")) return fn;
			}
			if (frappe.user && typeof frappe.user.full_name === "function") {
				const fn = frappe.user.full_name(uid);
				if (fn && fn !== uid && fn !== "You" && fn !== __("You")) return fn;
			}
		} catch (e) { }
		return uid === "Administrator" ? "Administrator" : uid;
	}

	async loadUsers() {
		if (this.users) return this.users;
		this.users = await frappe.db.get_list("User", { filters: { enabled: 1, user_type: "System User" }, fields: ["name", "full_name"], order_by: "full_name asc", limit: 500 });
		return this.users;
	}

	userPicker($host, users, selected, ph) {
		const esc = frappe.utils.escape_html;
		const ini = (n) => (n || "?").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
		let q = "";
		$host.addClass("olv3-ms").html(`<div class="box"></div><div class="list"></div>`);
		const draw = () => {
			const chips = selected.map((u) => {
				const x = users.find((y) => y.name === u) || { name: u, full_name: u };
				const c = this.brandColor(x.full_name);
				return `<span class="chip" style="background:${c[0]};color:${c[1]}"><span class="a">${esc(ini(x.full_name))}</span>${esc(x.full_name || x.name)}<button data-rm="${esc(u)}">×</button></span>`;
			}).join("");
			$host.find(".box").html(chips + `<input placeholder="${selected.length ? "Add more" : esc(ph)}" value="${esc(q)}">`);
			const list = users.filter((u) => !q || ((u.full_name || "") + " " + u.name).toLowerCase().includes(q.toLowerCase())).slice(0, 50);
			$host.find(".list").html(list.map((u) => {
				const on = selected.includes(u.name), c = this.brandColor(u.full_name);
				return `<button class="opt ${on ? "on" : ""}" data-u="${esc(u.name)}"><span class="a" style="background:${c[0]};color:${c[1]}">${esc(ini(u.full_name))}</span>
					<span><b>${esc(u.full_name || u.name)}</b><span class="s" style="font-size:11px;color:#8a90ad;margin-left:6px;">${esc(u.name)}</span></span><span class="ck" style="margin-left:auto;color:#2563eb;font-weight:700;">${on ? "✓" : ""}</span></button>`;
			}).join("") || `<div style="padding:12px;color:#8a90ad;font-size:12px">No users found</div>`);
		};
		draw();
		$host.on("mousedown", ".opt", (e) => { e.preventDefault(); const u = $(e.currentTarget).data("u"); const i = selected.indexOf(u); i >= 0 ? selected.splice(i, 1) : selected.push(u); draw(); $host.find("input").trigger("focus"); });
		$host.on("click", "[data-rm]", (e) => { e.stopPropagation(); selected.splice(selected.indexOf($(e.currentTarget).data("rm")), 1); draw(); });
		$host.on("click", ".box", () => { $host.addClass("open"); $host.find("input").trigger("focus"); });
		$host.on("input", "input", (e) => { q = e.target.value; const pos = e.target.selectionStart; draw(); $host.find("input").trigger("focus")[0].setSelectionRange(pos, pos); });
		$host.on("focusout", () => setTimeout(() => { if (!$host[0].contains(document.activeElement)) { $host.removeClass("open"); } }, 120));
		return selected;
	}

	_getCaretCoordinates(textarea, position) {
		try {
			const div = document.createElement("div");
			const computed = window.getComputedStyle(textarea);
			const props = [
				"direction", "boxSizing", "width", "overflowX", "overflowY",
				"borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth",
				"paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
				"fontStyle", "fontVariant", "fontWeight", "fontStretch", "fontSize",
				"lineHeight", "fontFamily", "textAlign", "textTransform", "letterSpacing", "wordSpacing"
			];
			div.style.position = "absolute";
			div.style.visibility = "hidden";
			div.style.top = "0";
			div.style.left = "-9999px";
			div.style.whiteSpace = "pre-wrap";
			div.style.wordWrap = "break-word";
			props.forEach((p) => { if (computed[p]) div.style[p] = computed[p]; });
			div.style.width = (textarea.clientWidth || 500) + "px";
			div.textContent = (textarea.value || "").substring(0, position);
			const span = document.createElement("span");
			span.textContent = (textarea.value || "").substring(position, position + 1) || "@";
			div.appendChild(span);
			document.body.appendChild(div);
			const top = span.offsetTop - (textarea.scrollTop || 0);
			const left = span.offsetLeft - (textarea.scrollLeft || 0);
			const height = span.offsetHeight || 18;
			document.body.removeChild(div);
			return { top, left, height };
		} catch (e) {
			return { top: 8, left: 10, height: 18 };
		}
	}

	setupMentionAutocomplete($ta, $dd, mentionMap = {}, $btnAt = null) {
		const me = this;
		if (!$ta || !$ta.length || !$dd || !$dd.length) return mentionMap;
		const esc = frappe.utils.escape_html;
		let activeIndex = 0;
		let mentionList = [];

		const selectMention = (fullName, email) => {
			if (!fullName || !email) return;
			const ta = $ta[0];
			const caret = ta.selectionStart !== undefined ? ta.selectionStart : ta.value.length;
			const text = ta.value || "";
			const before = text.slice(0, caret).replace(/@([^\s@]*)$/, "@" + fullName + " ");
			const after = text.slice(caret);
			ta.value = before + after;
			mentionMap[fullName] = email;
			$dd.addClass("hidden").hide();
			ta.focus();
			const newPos = before.length;
			if (typeof ta.setSelectionRange === "function") {
				ta.setSelectionRange(newPos, newPos);
			}
		};

		const updateActiveItem = () => {
			const $items = $dd.find(".mention-item");
			$items.removeClass("active");
			if ($items.length && activeIndex >= 0 && activeIndex < $items.length) {
				$items.eq(activeIndex).addClass("active");
				const el = $items.eq(activeIndex)[0];
				if (el && typeof el.scrollIntoView === "function") {
					el.scrollIntoView({ block: "nearest" });
				}
			}
		};

		const showMentions = async (query = "") => {
			const q = (query || "").toLowerCase();
			const users = await me.loadUsers();
			mentionList = (users || []).filter((u) => {
				const full = (u.full_name || "").toLowerCase();
				const uname = (u.name || "").toLowerCase();
				return !q || full.includes(q) || uname.includes(q);
			}).slice(0, 10);

			if (!mentionList.length) {
				$dd.addClass("hidden").hide();
				return;
			}
			activeIndex = 0;

			const ini = (n) => (n || "?").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
			$dd.html(mentionList.map((u, idx) => `
				<div class="mention-item ${idx === 0 ? "active" : ""}" data-email="${esc(u.name)}" data-name="${esc(u.full_name || u.name)}">
					<div class="mention-avatar">${esc(ini(u.full_name || u.name))}</div>
					<div style="flex-grow:1;min-width:0">
						<div class="mention-name">${esc(u.full_name || u.name)}</div>
						<div class="mention-role">${esc(u.name)}</div>
					</div>
				</div>`).join(""));

			// Position dropdown relative to $ta inside .rel-wrap
			const taEl = $ta[0];
			const rect = taEl.getBoundingClientRect();
			const spaceBelow = window.innerHeight - rect.bottom;
			if (spaceBelow < 230 && rect.top > 230) {
				$dd.css({ top: "auto", bottom: "calc(100% + 4px)", left: "0", display: "block" }).removeClass("hidden");
			} else {
				$dd.css({ top: "calc(100% + 4px)", bottom: "auto", left: "0", display: "block" }).removeClass("hidden");
			}
		};

		// Keyboard navigation
		$ta.off("keydown.sqlvm").on("keydown.sqlvm", (e) => {
			if ($dd.is(":visible") && !$dd.hasClass("hidden") && mentionList.length) {
				if (e.key === "ArrowDown") {
					e.preventDefault();
					activeIndex = (activeIndex + 1) % mentionList.length;
					updateActiveItem();
					return;
				}
				if (e.key === "ArrowUp") {
					e.preventDefault();
					activeIndex = (activeIndex - 1 + mentionList.length) % mentionList.length;
					updateActiveItem();
					return;
				}
				if (e.key === "Enter" || e.key === "Tab") {
					e.preventDefault();
					const chosen = mentionList[activeIndex] || mentionList[0];
					if (chosen) selectMention(chosen.full_name || chosen.name, chosen.name);
					return;
				}
				if (e.key === "Escape") {
					e.preventDefault();
					$dd.addClass("hidden").hide();
					return;
				}
			}
		});

		// Input and typing detection
		$ta.off("input.sqlvm keyup.sqlvm").on("input.sqlvm keyup.sqlvm", async (e) => {
			if (["ArrowDown", "ArrowUp", "Enter"].includes(e.key) && $dd.is(":visible")) return;
			const ta = e.currentTarget;
			const caret = ta.selectionStart !== undefined ? ta.selectionStart : ta.value.length;
			const before = (ta.value || "").slice(0, caret);
			const m = before.match(/@([^\s@]*)$/);
			if (!m) {
				$dd.addClass("hidden").hide();
				return;
			}
			await showMentions(m[1] || "");
		});

		// Click on mention item
		$dd.off("click", ".mention-item").on("click", ".mention-item", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const $item = $(e.currentTarget);
			selectMention($item.data("name"), $item.data("email"));
		});

		// Trigger via @ button if present
		if ($btnAt && $btnAt.length) {
			$btnAt.off("click.sqlvmat").on("click.sqlvmat", async (e) => {
				e.preventDefault();
				e.stopPropagation();
				const ta = $ta[0];
				ta.focus();
				const val = ta.value || "";
				const caret = ta.selectionStart !== undefined ? ta.selectionStart : val.length;
				const before = val.slice(0, caret);
				const after = val.slice(caret);
				const prefix = (before.length > 0 && !/\s$/.test(before)) ? " @" : "@";
				ta.value = before + prefix + after;
				const newPos = caret + prefix.length;
				if (typeof ta.setSelectionRange === "function") {
					ta.setSelectionRange(newPos, newPos);
				}
				await showMentions("");
			});
		}

		// Close dropdown when clicking outside
		const ns = "sqlvmClose_" + ($ta.attr("id") || Math.random().toString(36).substring(2, 7));
		$(document).off("click." + ns).on("click." + ns, (e) => {
			if (!$(e.target).closest($ta).length && !$(e.target).closest($dd).length && (!$btnAt || !$(e.target).closest($btnAt).length)) {
				$dd.addClass("hidden").hide();
			}
		});

		return mentionMap;
	}

	formatComment(raw) {
		if (!raw) return "";
		let text = String(raw).trim();
		// If HTML entity encoded, decode first
		if (text.includes("&lt;") && text.includes("&gt;")) {
			text = $("<div>").html(text).text();
		}
		// If contains HTML tags
		if (/<[a-z][\s\S]*>/i.test(text)) {
			const $div = $("<div>").html(text);
			$div.find(".mention").each(function () {
				const val = $(this).attr("data-value") || $(this).text().replace(/[\uFEFF@]/g, "").trim();
				$(this).replaceWith(`<span class="mention" style="display:inline-flex;align-items:center;padding:1px 6px;border-radius:4px;background:#eef2ff;color:#2563eb;font-weight:600;font-size:12px;margin:0 2px;">@${frappe.utils.escape_html(val)}</span>`);
			});
			$div.find("p, div, br").each(function () {
				if (this.tagName.toLowerCase() === "br") return;
				$(this).after("<br>");
			});
			let html = $div.html();
			html = html.replace(/[\uFEFF]/g, "");
			html = html.replace(/(?:<br\s*\/?>\s*){3,}/gi, "<br><br>").trim();
			return html;
		}
		// Plain text: escape html, highlight @mentions if any, replace newlines with <br>
		let escaped = frappe.utils.escape_html(text);
		escaped = escaped.replace(/@([a-zA-Z0-9._\- ]+?)(?=\s|$|[.,!?])/g, (m, name) => {
			return `<span class="mention" style="display:inline-flex;align-items:center;padding:1px 6px;border-radius:4px;background:#eef2ff;color:#2563eb;font-weight:600;font-size:12px;margin:0 2px;">@${name}</span>`;
		});
		return escaped.replace(/\n/g, "<br>");
	}

	async reloadDetailActivities(doc) {
		const me = this;
		doc = doc || me.state.currentDoc;
		if (!doc || !doc.name) return;
		try {
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.get_supplier_quotation_activities",
				args: { name: doc.name }
			});
			if (res && res.message) {
				doc._activities = res.message;
				doc.activity_comments = (res.message.comments || []).map(c => ({
					name: c.name,
					content: c.content,
					comment_by: c.owner,
					full_name: c.by,
					creation: c.creation,
					formatted_time: c.creation ? frappe.datetime.str_to_user(c.creation) : ""
				}));
				doc.attachments = res.message.attachments || [];
				me.renderActivity(doc);
			}
		} catch (e) {
			console.error("Failed to reload supplier quotation activities:", e);
		}
	}

	renderActivity(doc, targetTab, targetStatusFilter) {
		const me = this;
		doc = doc || me.state.currentDoc || {};
		me.actDoc = doc;

		const esc = frappe.utils.escape_html;
		const AT = me.actTypes();
		const today = frappe.datetime.get_today();
		const $box = me.$content.find("#sqlv-activity");
		if (!$box.length) return;

		if (targetTab !== undefined) me.actTab = targetTab;
		if (targetStatusFilter !== undefined) me.actFF = targetStatusFilter;

		me.actTab = me.actTab || "Activity";
		me.actFF = me.actFF || "Scheduled";

		const acts = doc._activities || {};
		const notesList = acts.notes || [];
		const callsList = acts.calls || [];
		const apptsList = acts.appointments || [];
		const tasksList = acts.tasks || [];
		const commentsList = acts.comments || doc.activity_comments || [];
		const attachmentsList = acts.attachments || doc.attachments || [];

		// If no _activities yet and doc has name, fetch in background
		if (!doc._activities && doc.name && !me._fetching_acts) {
			me._fetching_acts = true;
			me.reloadDetailActivities(doc).finally(() => { me._fetching_acts = false; });
		}

		const plain = (h) => $("<div>").html(h || "").text().trim();

		const A = [];
		notesList.forEach((n) => A.push({
			type: "Note", id: n.id || n.name, title: "Note", body: plain(n.note),
			when: n.creation, by: n.by || n.owner, status: "Completed"
		}));
		callsList.forEach((c) => {
			const st = c.status || "Scheduled";
			A.push({
				type: "Call", id: c.id || c.name, title: c.subject || "Call", body: plain(c.description || ""),
				when: c.start_date ? (c.start_date + (c.start_timing ? " " + c.start_timing : "")) : c.creation,
				by: c.by || c.owner, status: st === "Scheduled" ? "Scheduled" : "Completed",
				chips: [c.contact_name || c.contact || c.name1, c.direction, st].filter(Boolean)
			});
		});
		apptsList.forEach((a) => {
			const isDone = a.status === "Closed" || a.status === "Completed";
			A.push({
				type: "Appointment", id: a.id || a.name, title: a.subject || "Appointment", body: plain(a.details || a.customer_details || ""),
				when: a.scheduled_time || a.creation, by: a.by || a.owner, status: isDone ? "Completed" : "Scheduled",
				chips: [a.party || a.customer_name, a.phone, a.email].filter(Boolean)
			});
		});
		tasksList.forEach((t) => {
			const endDay = t.exp_end_date ? String(t.exp_end_date).slice(0, 10) : "";
			const isDone = t.status === "Completed" || t.status === "Closed";
			A.push({
				type: "Task", id: t.id || t.name, title: t.subject || "Task", body: plain(t.description || ""),
				when: t.exp_end_date || t.creation, by: t.by || t.owner,
				status: isDone ? "Completed" : "Scheduled",
				chips: [t.priority ? t.priority + " priority" : "", t.status].filter(Boolean)
			});
		});
		commentsList.forEach((c) => A.push({
			type: "Comment", id: c.id || c.name, title: me.userFullName(c.by || c.owner || c.comment_by) + " commented", body: plain(c.content),
			bodyHtml: me.formatComment(c.content),
			when: c.creation, by: c.by || c.owner || c.comment_by, status: "Completed"
		}));

		me.acts = A;

		const TABS = [
			["Activity", null],
			["Notes", "Note"],
			["Calls", "Call"],
			["Appointments", "Appointment"],
			["Tasks", "Task"],
			["Comments", "Comment"],
			["Attachments", "Attachment"]
		];

		const tabType = (TABS.find((t) => t[0] === me.actTab) || [])[1];
		const showFF = ["Call", "Appointment", "Task"].includes(tabType);

		const ini = (u) => me.userFullName(u || "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
		const fd = (s) => frappe.datetime.str_to_user((s || "").slice(0, 10));
		const tm = (s) => (s || "").length > 10 ? s.slice(11, 16) : "";
		const dayLabel = (s) => {
			const d = (s || "").slice(0, 10);
			if (d === today) return "Today";
			if (d === frappe.datetime.add_days(today, -1)) return "Yesterday";
			return moment(d).format("ddd, DD MMM");
		};
		const PEN = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4l10.5 -10.5a2.8 2.8 0 0 0 -4 -4l-10.5 10.5v4"></path><path d="M13.5 6.5l4 4"></path></svg>`;

		const nUp = A.filter((a) => a.status === "Scheduled").length;
		const nDone = A.length - nUp;

		const tabs = TABS.map(([k, t]) => {
			const on = me.actTab === k;
			const c = t && AT[t] ? AT[t][1] : "#2563eb";
			const bg = t && AT[t] ? AT[t][0] : "#eff6ff";
			let n = 0;
			if (t === "Attachment") n = attachmentsList.length;
			else if (t) n = A.filter((a) => a.type === t).length;
			else n = A.filter((a) => a.status === "Scheduled").length;

			return `<button class="olv3-tab ${on ? "on" : ""}" data-tab="${k}" style="${on ? `border:1.5px solid ${c};background:${bg};color:${c}` : ""}">
				<i style="background:${c}"></i>${k}<em style="${on ? `color:${c}` : ""}">${n}</em></button>`;
		}).join("");

		let feedContent = "";

		if (tabType === "Attachment") {
			// Attachments Grid Pane
			if (!attachmentsList.length) {
				feedContent = `
					<div class="olv3-empty" style="text-align:center;padding:30px 14px;color:#94a3b8;font-size:12.5px;">
						No attachments uploaded yet for this quotation.
					</div>`;
			} else {
				const attCards = attachmentsList.map(att => {
					const sizeStr = att.file_size ? `${Math.round(att.file_size / 1024)} KB` : "";
					return `
						<div class="sqlv-attach-card" style="display:flex;align-items:center;justify-content:space-between;padding:10px 14px;background:#fff;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:8px;">
							<div style="display:flex;align-items:center;gap:10px;min-width:0;">
								<span style="width:32px;height:32px;border-radius:8px;background:#e0f2fe;color:#0284c7;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
									<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
								</span>
								<div style="min-width:0;">
									<a href="${esc(att.file_url)}" target="_blank" class="sqlv-link" style="font-weight:600;font-size:13px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(att.file_name)}</a>
									<span style="font-size:11px;color:#94a3b8;">${esc(att.by || att.owner || "")}${att.creation ? " · " + frappe.datetime.str_to_user(att.creation) : ""}</span>
								</div>
							</div>
							<div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
								<span style="font-size:11.5px;color:#64748b;font-weight:500;margin-right:4px;">${sizeStr}</span>
								<a href="${esc(att.file_url)}" download class="sqlv-btn sqlv-btn-outline" style="padding:4px 8px;font-size:11px;display:inline-flex;align-items:center;gap:4px;" title="Download">
									<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
								</a>
								<button type="button" class="sqlv-btn sqlv-btn-outline sqlv-btn-del-attachment" data-file-id="${esc(att.name || att.id)}" data-file-name="${esc(att.file_name)}" style="padding:4px 8px;font-size:11px;color:#e11d48;border-color:#fecdd3;display:inline-flex;align-items:center;gap:4px;" title="Delete Attachment">
									<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
								</button>
							</div>
						</div>`;
				}).join("");
				feedContent = `<div style="padding:4px 6px;">${attCards}</div>`;
			}
		} else {
			// Normal Activities Feed (Timeline)
			const vis = A.filter((a) => {
				if (!tabType) return true;
				if (a.type !== tabType) return false;
				if (!showFF || me.actFF === "All") return true;
				return a.status === me.actFF;
			});

			const item = (a, last) => {
				const t = AT[a.type] || ["#f1f5f9", "#4b5270", "M12 5v14M5 12h14"];
				const sched = a.status === "Scheduled";
				const overdue = sched && (a.when || "").slice(0, 10) < today;
				const card = overdue ? "border:1px solid #fecdd3;background:#fff7f8" : sched ? `border:1px solid ${t[1]}33;background:${t[0]}66` : "border:1px solid #eef1fb;background:#fff";
				const sts = overdue ? "background:#ffe4e6;color:#be123c" : sched ? "background:#fff1d6;color:#92400e" : "background:#e3f7ee;color:#065f46";
				const when = sched ? (a.type === "Task" ? (overdue ? "Overdue" : "Due " + fd(a.when)) : fd(a.when) + (tm(a.when) ? " · " + tm(a.when) : "")) : (tm(a.when) || fd(a.when)) + " · " + me.userFullName(a.by);
				const pal = me.brandColor(a.by || "");

				return `
				<div class="olv3-fi">
					<span class="rail">
						<span class="ico" style="background:${t[0]};color:${t[1]}">
							<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${t[2]}"></path></svg>
						</span>
						${last ? "" : `<span class="ln"></span>`}
					</span>
					<div class="crd" style="${card}">
						${a.type === "Task" ? `<button class="tk ${sched ? "" : "done"}" data-task="${esc(a.id)}" title="Mark done">${sched ? "" : "✓"}</button>` : ""}
						<div style="flex-grow:1;min-width:0">
							<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
								<b class="ttl ${a.type === "Task" && !sched ? "strike" : ""}">${esc(a.title)}</b>
								<span class="tg" style="background:${t[0]};color:${t[1]}">${a.type}</span>
								${a.type !== "Comment" ? `<span class="sts" style="${sts}">${overdue ? "Overdue" : a.status}</span>` : ""}
								${a.type !== "Comment" ? `<button class="olv3-act-edit" data-act-type="${a.type}" data-act-id="${esc(a.id)}" title="Edit ${a.type}">${PEN}</button>` : ""}
							</div>
							${(a.body || (a.type === "Comment" && a.bodyHtml)) ? `<div class="body" style="word-break:break-word;line-height:1.5;">${a.type === "Comment" && a.bodyHtml ? a.bodyHtml : esc(a.body)}</div>` : ""}
							${(a.chips || []).length ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">${a.chips.map((c) => `<span class="fch">${esc(c)}</span>`).join("")}</div>` : ""}
						</div>
						<span style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;flex-shrink:0">
							<span class="when">${esc(when)}</span>
							<span class="olv3-av2" style="background:${pal[0]};color:${pal[1]}" title="${esc(me.userFullName(a.by))}">${esc(ini(a.by))}</span>
						</span>
					</div>
				</div>`;
			};

			const upcoming = vis.filter((a) => a.status === "Scheduled").sort((x, y) => (x.when < y.when ? -1 : 1));
			const done = vis.filter((a) => a.status !== "Scheduled").sort((x, y) => (x.when < y.when ? 1 : -1));
			const groups = [];
			if (upcoming.length) groups.push(["Upcoming", upcoming, "#92400e"]);
			done.forEach((a) => {
				const L = dayLabel(a.when);
				const g = groups.find((x) => x[0] === L);
				g ? g[1].push(a) : groups.push([L, [a], "#4b5270"]);
			});

			feedContent = groups.map(([L, arr, c]) => `
				<div class="olv3-grp"><b style="color:${c}">${esc(L)}</b><hr><span>${arr.length} item${arr.length > 1 ? "s" : ""}</span></div>
				${arr.map((a, k) => item(a, k === arr.length - 1)).join("")}
			`).join("") || `<div class="olv3-empty">${!tabType ? "No pending activities. You are all caught up." : "Nothing here for this filter."}</div>`;

			// Optional inline composer for comments tab
			if (tabType === "Comment") {
				const myInitials = (frappe.session.user_fullname || frappe.session.user || "U").split(" ").filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();
				feedContent = `
					<div class="sqlv-comment-composer" style="margin-bottom:14px;background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px;box-shadow:0 1px 3px rgba(0,0,0,0.04);">
						<div style="display:flex;align-items:flex-start;gap:10px;">
							<div class="composer-av" style="width:32px;height:32px;border-radius:50%;background:#e0e7ff;color:#4338ca;font-weight:700;font-size:11px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${esc(myInitials)}</div>
							<div class="rel-wrap" style="flex:1;position:relative;">
								<textarea id="sqlv-comment-input" rows="2" placeholder="Write a comment… type @ to mention someone" style="width:100%;border:1px solid #cbd5e1;border-radius:8px;padding:8px 36px 8px 10px;font-size:13px;line-height:1.4;outline:none;resize:vertical;min-height:56px;"></textarea>
								<button type="button" id="sqlv-btn-at-trigger" title="Mention someone (@)" style="position:absolute;right:8px;top:8px;width:24px;height:24px;border-radius:4px;border:none;background:#f1f5f9;color:#475569;font-weight:700;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:background 0.15s ease;">@</button>
								<div id="sqlvInlineMentionDropdown" class="mention-dropdown hidden" style="position:absolute;top:calc(100% + 4px);left:0;right:0;max-height:220px;overflow-y:auto;z-index:10050;background:#fff;border:1px solid #dbeafe;border-radius:10px;box-shadow:0 12px 28px rgba(0,0,0,0.15);padding:6px;"></div>
							</div>
						</div>
						<div style="display:flex;justify-content:flex-end;align-items:center;margin-top:8px;gap:8px;">
							<span style="font-size:11px;color:#94a3b8;">Ctrl+Enter to post</span>
							<button class="sqlv-btn sqlv-btn-primary" id="sqlv-btn-post-comment" style="padding:6px 16px;font-size:12px;font-weight:600;border-radius:6px;background:#2563eb;color:#fff;">Post</button>
						</div>
					</div>
					${feedContent}
				`;
			}
		}

		const addLabels = { Note: "Add note", Call: "Log call", Appointment: "Schedule appointment", Task: "Add task", Comment: "Add comment", Attachment: "Upload file" };
		const addBtnColor = tabType && AT[tabType] ? AT[tabType][1] : "#2563eb";

		$box.html(`
			<div class="olv3-head">
				<b>Activity</b>
				<span class="sub" style="font-size:11px">${nUp} upcoming · ${nDone} done</span>
			</div>
			<div class="olv3-tabs">${tabs}</div>
			${(showFF || tabType || !tabType) ? `
				<div class="olv3-sub">
					${showFF ? `
						<span style="font-size:12px;color:#8a90ad;font-weight:600;">Show</span>
						<span class="olv3-ff">
							${["Scheduled", "Completed", "All"].map((k) => `<button data-ff="${k}" class="${me.actFF === k ? "on" : ""}">${k}</button>`).join("")}
						</span>
					` : ""}
					${tabType && tabType !== "Attachment" ? `
						<button class="olv3-addact" data-addact="${tabType}" style="background:${addBtnColor};">
							<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"></path></svg>
							${addLabels[tabType] || "Add activity"}
						</button>
					` : ""}
					${tabType === "Attachment" ? `
						<button class="olv3-addact" data-act="upload-attachment" style="background:#0284c7;">
							<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"></path></svg>
							Upload file
						</button>
					` : ""}
					${!tabType ? `
						<div class="sqlv-dropdown-wrap" style="margin-left:auto;position:relative;">
							<button class="olv3-addact" id="sqlv-act-add-dropdown-btn" style="background:#2563eb;">
								<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"></path></svg>
								<span>Add activity ▾</span>
							</button>
							<div class="sqlv-menu-popover" id="sqlv-act-add-dropdown-menu" style="display:none;right:0;left:auto;min-width:180px;position:absolute;top:calc(100% + 4px);z-index:100;background:#fff;border:1px solid #e2e8f0;border-radius:8px;box-shadow:0 10px 25px rgba(0,0,0,0.1);padding:4px 0;">
								<a href="#" class="sqlv-menu-item" data-addact="Note" style="display:block;padding:8px 12px;font-size:12px;color:#1e293b;text-decoration:none;">📝 Add note</a>
								<a href="#" class="sqlv-menu-item" data-addact="Call" style="display:block;padding:8px 12px;font-size:12px;color:#1e293b;text-decoration:none;">📞 Log call</a>
								<a href="#" class="sqlv-menu-item" data-addact="Appointment" style="display:block;padding:8px 12px;font-size:12px;color:#1e293b;text-decoration:none;">📅 Schedule appointment</a>
								<a href="#" class="sqlv-menu-item" data-addact="Task" style="display:block;padding:8px 12px;font-size:12px;color:#1e293b;text-decoration:none;">✓ Add task</a>
								<a href="#" class="sqlv-menu-item" data-addact="Comment" style="display:block;padding:8px 12px;font-size:12px;color:#1e293b;text-decoration:none;">💬 Add comment</a>
								<a href="#" class="sqlv-menu-item" data-act="upload-attachment" style="display:block;padding:8px 12px;font-size:12px;color:#1e293b;text-decoration:none;">📎 Upload file</a>
							</div>
						</div>
					` : ""}
				</div>
			` : ""}
			<div class="olv3-feed">${feedContent}</div>
		`);

		// Event handlers
		$box.find("[data-tab]").on("click", (e) => {
			me.actTab = $(e.currentTarget).data("tab");
			me.actFF = "Scheduled";
			me.renderActivity(doc);
		});

		$box.find("[data-ff]").on("click", (e) => {
			me.actFF = $(e.currentTarget).data("ff");
			me.renderActivity(doc);
		});

		$box.find("#sqlv-act-add-dropdown-btn").on("click", (e) => {
			e.stopPropagation();
			$box.find("#sqlv-act-add-dropdown-menu").toggle();
		});

		$(document).off("click.sqlvactdd").on("click.sqlvactdd", () => {
			$box.find("#sqlv-act-add-dropdown-menu").hide();
		});

		$box.find("[data-addact]").on("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			$box.find("#sqlv-act-add-dropdown-menu").hide();
			const type = $(e.currentTarget).data("addact");
			me.openActForm(type);
		});

		$box.find(".olv3-act-edit").on("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const type = $(e.currentTarget).data("actType");
			const id = $(e.currentTarget).data("actId");
			me.openActForm(type, id);
		});

		$box.find("[data-task]").on("click", async (e) => {
			e.preventDefault();
			e.stopPropagation();
			const id = $(e.currentTarget).data("task");
			const a = (me.acts || []).find((x) => x.type === "Task" && String(x.id) === String(id));
			if (!a) return;
			const newStatus = a.status === "Scheduled" ? "Completed" : "Open";
			await frappe.db.set_value("Task", id, "status", newStatus);
			a.status = newStatus === "Completed" ? "Completed" : "Scheduled";
			const tkDoc = (doc._activities?.tasks || []).find(t => String(t.id || t.name) === String(id));
			if (tkDoc) tkDoc.status = newStatus;
			me.renderActivity(doc);
		});

		// Upload Attachment action
		$box.find('[data-act="upload-attachment"]').on("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			$box.find("#sqlv-act-add-dropdown-menu").hide();
			if (!doc || !doc.name) return;
			new frappe.ui.FileUploader({
				doctype: "Supplier Quotation",
				docname: doc.name,
				on_success: () => {
					frappe.show_alert({ message: __("Attachment uploaded successfully"), indicator: "green" });
					me.reloadDetailActivities(doc);
				}
			});
		});

		// Delete Attachment action
		$box.find(".sqlv-btn-del-attachment").on("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const fileId = $(e.currentTarget).data("fileId");
			const fileName = $(e.currentTarget).data("fileName") || "this file";
			frappe.confirm(
				__("Are you sure you want to delete attachment <b>{0}</b>?", [frappe.utils.escape_html(fileName)]),
				async () => {
					try {
						await frappe.call({
							method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.delete_supplier_quotation_attachment",
							args: { file_name: fileId }
						});
						frappe.show_alert({ message: __("Attachment deleted successfully"), indicator: "green" });
						me.reloadDetailActivities(doc);
					} catch (err) {
						console.error("Failed to delete attachment:", err);
						frappe.show_alert({ message: __("Failed to delete attachment"), indicator: "red" });
					}
				}
			);
		});

		// Inline Comment bar mention autocomplete & post
		const inlineMentionMap = {};
		const $inlineTa = $box.find("#sqlv-comment-input");
		const $inlineDd = $box.find("#sqlvInlineMentionDropdown");
		const $inlineBtnAt = $box.find("#sqlv-btn-at-trigger");
		if ($inlineTa.length && $inlineDd.length) {
			me.setupMentionAutocomplete($inlineTa, $inlineDd, inlineMentionMap, $inlineBtnAt);
		}

		const postInlineComment = async () => {
			const text = $inlineTa.val().trim();
			if (!text || !doc || !doc.name) return;
			let html = text;
			Object.keys(inlineMentionMap).forEach((nameKey) => {
				const email = inlineMentionMap[nameKey];
				const span = `<span class="mention" data-id="${esc(email)}" data-value="${esc(nameKey)}" data-denotation-char="@">@${esc(nameKey)}</span>`;
				html = html.split("@" + nameKey).join(span);
			});
			try {
				await frappe.call({
					method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.add_supplier_quotation_comment",
					args: { name: doc.name, content: html }
				});
				$inlineTa.val("");
				for (let k in inlineMentionMap) delete inlineMentionMap[k];
				frappe.show_alert({ message: __("Comment posted"), indicator: "green" });
				me.reloadDetailActivities(doc);
			} catch (err) {
				console.error("Failed to post comment:", err);
				frappe.show_alert({ message: __("Failed to post comment"), indicator: "red" });
			}
		};

		$box.find("#sqlv-btn-post-comment").on("click", (e) => {
			e.preventDefault();
			postInlineComment();
		});

		$inlineTa.on("keydown", (e) => {
			if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
				if ($inlineDd.is(":visible")) return;
				e.preventDefault();
				postInlineComment();
			}
		});
	}

	async openActForm(type, docId = null, opts = {}) {
		const me = this;
		const isEdit = Boolean(docId);
		const esc = frappe.utils.escape_html;
		const AT = me.actTypes();
		const t = AT[type] || ["#f1f5f9", "#2563eb", "M12 5v14M5 12h14"];
		const doc = me.actDoc || me.state.currentDoc || {};
		const today = frappe.datetime.get_today();

		const TITLE = isEdit ? `Edit ${type}` : { Note: "Add note", Call: "Log call", Appointment: "Schedule appointment", Task: "Add task", Comment: "Add comment" }[type] || `Add ${type}`;
		const BTN_LABEL = isEdit ? "Save changes" : (type === "Call" ? "Log call" : { Note: "Save note", Appointment: "Schedule", Task: "Add task", Comment: "Post comment" }[type] || "Save");
		const suppName = doc.supplier_name || doc.supplier || "Supplier";
		const contactPerson = doc.contact_person || (doc.contacts_list && doc.contacts_list[0] ? (doc.contacts_list[0].user_name || doc.contacts_list[0].name) : "") || "";
		const contactPhone = (doc.contacts_list && doc.contacts_list[0] ? doc.contacts_list[0].mobile_no : "") || doc.supplier_phone || "";
		const contactEmail = (doc.contacts_list && doc.contacts_list[0] ? doc.contacts_list[0].email_id : "") || doc.supplier_email || "";

		const segs = (name, optsList, on) => `<div class="seg" data-seg="${name}">${optsList.map(([v, dot]) => `<button data-v="${v}" class="${v === on ? "on" : ""}">${dot ? `<i style="background:${dot}"></i>` : ""}${v}</button>`).join("")}</div>`;
		const quick = (arr) => `<div class="qk">${arr.map(([l, d, tm]) => `<button data-qd="${frappe.datetime.add_days(today, d)}" data-qt="${tm}">${l}</button>`).join("")}</div>`;
		const nextMon = ((8 - moment(today).isoWeekday()) % 7) || 7;

		if (type === "Call") {
			await new Promise((resolve) => frappe.require(["/assets/renewal_module/js/issue_themes/shared/call_contact_field.js"], resolve));
		}

		const BODY = {
			Note: `<div><div class="sec">NOTE <span style="color:#be123c">*</span></div><textarea data-k="text" style="height:140px" placeholder="Write a note about this supplier quotation..."></textarea></div>`,
			Call: `
				<div><div class="sec">CALL STATUS</div>${segs("callSt", [["Scheduled", "#2f4de0"], ["Held", "#047857"], ["Cancelled", "#be123c"]], "Held")}</div>
				<div><div class="sec">DIRECTION</div>${segs("dir", [["Outbound"], ["Inbound"]], "Outbound")}</div>
				<div><div class="sec">SUBJECT <span style="color:#be123c">*</span></div><input data-k="text" placeholder="e.g. Price negotiation with supplier / delivery query"></div>
				<div class="g2" style="margin-top:8px">
					<div><div class="sec">START DATE</div><input type="date" data-k="date" value="${today}"></div>
					<div><div class="sec">START TIME</div><input type="time" data-k="time" value="${moment().format("HH:mm")}"></div>
				</div>
				<div class="qk">${quick([["Now", 0, moment().format("HH:mm")], ["+1h", 0, moment().add(1, "hour").format("HH:mm")], ["Tomorrow 10:00", 1, "10:00"], ["Next Mon 10:00", nextMon, "10:00"]])}</div>
				<div class="when"></div>
				<div class="g2" style="margin-top:8px">
					<div><div class="sec">END DATE</div><input type="date" data-k="end_date" value="${today}"></div>
					<div><div class="sec">END TIME</div><input type="time" data-k="end_time" value="${moment().add(15, "minutes").format("HH:mm")}"></div>
				</div>
				<div style="margin-top:8px"><div class="sec">SUPPLIER CONTACT</div><div data-contact-host></div></div>
				<div style="margin-top:8px"><div class="sec">NOTES / SUMMARY</div><textarea data-k="body" placeholder="What was discussed with the vendor, discounts agreed…"></textarea></div>`,
			Appointment: `
				<div><div class="sec">SUBJECT <span style="color:#be123c">*</span></div><input data-k="text" placeholder="e.g. Supplier quotation review / Commercial discussion"></div>
				<div class="g2" style="margin-top:8px">
					<div><div class="sec">DATE</div><input type="date" data-k="date" value="${frappe.datetime.add_days(today, 1)}"></div>
					<div><div class="sec">TIME</div><input type="time" data-k="time" value="11:00"></div>
				</div>
				<div class="qk">${quick([["Tomorrow 11:00", 1, "11:00"], ["+2d 15:00", 2, "15:00"], ["Next Mon 11:00", nextMon, "11:00"]])}</div>
				<div class="when"></div>
				<div class="g2" style="margin-top:8px">
					<div><div class="sec">SUPPLIER</div><div class="cust"><span class="av">${esc(suppName.slice(0, 2).toUpperCase())}</span>
						<span><b style="color:#2563eb">${esc(suppName)}</b><div class="s">${esc(contactPerson || "Supplier")}</div></span></div></div>
					<div><div class="sec">SUPPLIER PHONE</div><input data-k="phone" value="${esc(contactPhone)}" placeholder="Phone number"></div>
				</div>
				<div style="margin-top:8px"><div class="sec">SUPPLIER EMAIL</div><input type="email" data-k="email" value="${esc(contactEmail)}" placeholder="supplier@email.com"></div>
				<div style="margin-top:8px"><div class="sec">PARTICIPANTS</div><div data-ms="pp"></div></div>
				<div style="margin-top:8px"><div class="sec">DETAILS / AGENDA</div><textarea data-k="body" placeholder="Meeting agenda, location, discussion points…"></textarea></div>`,
			Task: `
				<div><div class="sec">SUBJECT <span style="color:#be123c">*</span></div><input data-k="text" placeholder="e.g. Request revised supplier quote with GST break-up"></div>
				<div style="margin-top:8px"><div class="sec">PRIORITY</div>${segs("prio", [["Low", "#64748b"], ["Medium", "#b45309"], ["High", "#be123c"]], "Medium")}</div>
				<div class="g2" style="margin-top:8px">
					<div><div class="sec">EXPECTED END DATE</div><input type="date" data-k="date" value="${frappe.datetime.add_days(today, 1)}"></div>
					<div><div class="sec">TIME</div><input type="time" data-k="time" value="18:00"></div>
				</div>
				<div class="when"></div>
				<div style="margin-top:8px"><div class="sec">ASSIGN TO <span style="color:#be123c">*</span></div><div data-ms="as"></div></div>
				<div style="margin-top:8px"><div class="sec">DESCRIPTION</div><textarea data-k="body" placeholder="Task description and instructions for assignee…"></textarea></div>`,
			Comment: `
				<div class="rel-wrap" style="position:relative;">
					<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
						<div class="sec" style="margin:0;">COMMENT <span style="color:#be123c">*</span></div>
						<button type="button" id="sqlv-modal-btn-at" class="sqlv-btn sqlv-btn-outline" style="padding:2px 8px;font-size:12px;font-weight:600;display:inline-flex;align-items:center;gap:4px;color:#2563eb;border-color:#bfdbfe;" title="Mention someone">
							<span style="font-weight:800;color:#2563eb;font-size:13px;">@</span> Mention
						</button>
					</div>
					<textarea data-k="text" id="sqlvCommentModalText" style="height:140px" placeholder="Write a comment… type @ to mention someone"></textarea>
					<div id="sqlvMentionDropdownModal" class="mention-dropdown hidden" style="position:absolute;top:calc(100% + 4px);left:0;right:0;max-height:220px;overflow-y:auto;z-index:10050;background:#fff;border:1px solid #dbeafe;border-radius:10px;box-shadow:0 12px 28px rgba(0,0,0,0.15);padding:6px;"></div>
				</div>`,
		};

		$(".olv3-ov").remove();
		const $ov = $(`
			<div class="olv3-ov">
				<div class="olv3-dlg olv3-af ${type === 'Comment' ? 'olv3-af-comment' : ''}" style="--ac:${t[1]};--acbg:${t[0]}" role="dialog" aria-label="${TITLE}">
					<div class="hd" style="background:${t[0]};border-bottom:none;align-items:center">
						<span class="ico" style="color:${t[1]}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${t[2]}"></path></svg></span>
						<div style="flex-grow:1"><div class="ttl" style="color:${t[1]}">${TITLE}</div>
						<div style="font-size:13px;color:#5b6180;margin-top:2px">${esc(doc.name || "")} · ${esc(suppName)}</div></div>
						<button class="x" data-act="close" aria-label="Close">×</button>
					</div>
					<div class="bd">${BODY[type] || ""}</div>
					<div class="ft">
						<button class="c" data-act="close">Cancel</button>
						<button class="s" data-act="save" style="background:${t[1]}">${BTN_LABEL}</button>
					</div>
				</div>
			</div>`).appendTo("body");

		const close = () => { $ov.remove(); $(document).off("keydown.sqlvaf"); };
		$(document).on("keydown.sqlvaf", (e) => { if (e.key === "Escape") close(); });
		$ov.on("mousedown", (e) => { if (e.target === $ov[0]) close(); });
		$ov.on("click", '[data-act="close"]', close);

		const val = (k) => ($ov.find(`[data-k="${k}"]`).val() || "").trim();
		const seg = (n) => $ov.find(`[data-seg="${n}"] button.on`).data("v");
		$ov.on("click", ".seg button", (e) => { $(e.currentTarget).addClass("on").siblings().removeClass("on"); syncBtn(); });
		const syncWhen = () => {
			const d = val("date"), tmVal = val("time");
			$ov.find(".when").text(d ? (type === "Task" ? "Due " : "") + moment(`${d} ${tmVal || "00:00"}`).format("ddd, DD MMM · h:mm A") : "");
			$ov.find(".qk button").each((_, b) => $(b).toggleClass("on", $(b).data("qd") === d && $(b).data("qt") === tmVal));
		};
		$ov.on("click", ".qk button", (e) => { $ov.find('[data-k="date"]').val($(e.currentTarget).data("qd")); $ov.find('[data-k="time"]').val($(e.currentTarget).data("qt")); syncWhen(); });
		$ov.on("input change", '[data-k="date"],[data-k="time"]', syncWhen);
		syncWhen();

		const syncBtn = () => {
			if (type === "Call" && !isEdit) $ov.find('[data-act="save"]').text(seg("callSt") === "Scheduled" ? "Schedule call" : "Log call");
		};

		let pp = [], as = [frappe.session.user];
		if (type === "Appointment" || type === "Task") {
			const users = await me.loadUsers();
			if (type === "Appointment") pp = me.userPicker($ov.find('[data-ms="pp"]'), users, [frappe.session.user], "Search & select participants");
			if (type === "Task") as = me.userPicker($ov.find('[data-ms="as"]'), users, as, "Search & select users");
		}

		let callContact = null;
		if (type === "Call") {
			callContact = renewal_module.call_contact_field.create({
				$host: $ov.find("[data-contact-host]"),
				parties: [{ type: "Supplier", name: doc.supplier || doc.supplier_name }],
			});
			if (!isEdit) callContact.set(contactPerson);
		}

		// Pre-populate fields in Edit mode
		if (isEdit) {
			const acts = doc._activities || {};
			if (type === "Note") {
				const n = (acts.notes || []).find(x => String(x.id || x.name) === String(docId));
				if (n) $ov.find('[data-k="text"]').val(n.note || "");
			} else if (type === "Call") {
				const c = (acts.calls || []).find(x => String(x.id || x.name) === String(docId));
				if (c) {
					$ov.find('[data-k="text"]').val(c.subject || "");
					$ov.find('[data-k="body"]').val(c.description || "");
					if (c.start_date) $ov.find('[data-k="date"]').val(c.start_date);
					if (c.start_timing) $ov.find('[data-k="time"]').val(c.start_timing);
					if (c.end_date) $ov.find('[data-k="end_date"]').val(c.end_date);
					if (c.end_timing) $ov.find('[data-k="end_time"]').val(c.end_timing);
					callContact.set(c.contact, c.contact_name);
					if (c.status) {
						$ov.find('[data-seg="callSt"] button').removeClass("on");
						$ov.find(`[data-seg="callSt"] button[data-v="${c.status}"]`).addClass("on");
					}
					if (c.direction) {
						$ov.find('[data-seg="dir"] button').removeClass("on");
						$ov.find(`[data-seg="dir"] button[data-v="${c.direction}"]`).addClass("on");
					}
					syncWhen();
				}
			} else if (type === "Appointment") {
				const a = (acts.appointments || []).find(x => String(x.id || x.name) === String(docId));
				if (a) {
					$ov.find('[data-k="text"]').val(a.subject || "");
					$ov.find('[data-k="body"]').val(a.details || "");
					if (a.phone) $ov.find('[data-k="phone"]').val(a.phone);
					if (a.email) $ov.find('[data-k="email"]').val(a.email);
					if (a.scheduled_time) {
						const parts = a.scheduled_time.split(" ");
						$ov.find('[data-k="date"]').val(parts[0]);
						if (parts[1]) $ov.find('[data-k="time"]').val(parts[1].slice(0, 5));
						syncWhen();
					}
				}
			} else if (type === "Task") {
				const tk = (acts.tasks || []).find(x => String(x.id || x.name) === String(docId));
				if (tk) {
					$ov.find('[data-k="text"]').val(tk.subject || "");
					$ov.find('[data-k="body"]').val(tk.description || "");
					if (tk.priority) {
						$ov.find('[data-seg="prio"] button').removeClass("on");
						$ov.find(`[data-seg="prio"] button[data-v="${tk.priority}"]`).addClass("on");
					}
					if (tk.exp_end_date) {
						const parts = tk.exp_end_date.split(" ");
						$ov.find('[data-k="date"]').val(parts[0]);
						if (parts[1]) $ov.find('[data-k="time"]').val(parts[1].slice(0, 5));
						syncWhen();
					}
				}
			}
		}

		// Mention dropdown setup for Comment
		const mentionMap = {};
		if (type === "Comment") {
			const $dd = $ov.find("#sqlvMentionDropdownModal");
			const $ta = $ov.find("#sqlvCommentModalText");
			const $btnAt = $ov.find("#sqlv-modal-btn-at");
			me.setupMentionAutocomplete($ta, $dd, mentionMap, $btnAt);
			setTimeout(() => { $ta.trigger("focus"); }, 100);
		} else {
			setTimeout(() => { $ov.find('[data-k="text"]').trigger("focus"); }, 100);
		}

		$ov.on("click", '[data-act="save"]', async () => {
			const text = val("text");
			if (!text) {
				frappe.show_alert({ message: __("Please enter a subject / note"), indicator: "orange" });
				return;
			}
			const dt = `${val("date") || today} ${val("time") || "00:00"}:00`;
			const $btn = $ov.find('[data-act="save"]').prop("disabled", true);

			try {
				if (type === "Note") {
					await frappe.call({
						method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.save_supplier_quotation_crm_note",
						args: { name: doc.name, note: text, doc_id: docId }
					});
				} else if (type === "Call") {
					const picked = await callContact.resolve();
					if (!picked.ok) { $btn.prop("disabled", false); return; }
					const startDate = val("date") || today;
					const startTime = val("time") || moment().format("HH:mm");
					const endDate = val("end_date") || startDate;
					const endTime = val("end_time") || moment().add(15, "minutes").format("HH:mm");
					await frappe.call({
						method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.save_supplier_quotation_call",
						args: {
							name: doc.name,
							subject: text,
							start_date: startDate,
							start_timing: startTime,
							end_date: endDate,
							end_timing: endTime,
							status: seg("callSt") || "Held",
							direction: seg("dir") || "Outbound",
							duration: 15,
							contact: picked.value,
							description: val("body") || "",
							doc_id: docId
						}
					});
				} else if (type === "Appointment") {
					await frappe.call({
						method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.save_supplier_quotation_appointment",
						args: {
							name: doc.name,
							subject: text,
							scheduled_time: dt,
							details: val("body") || "",
							phone: val("phone") || "",
							email: val("email") || "",
							participants: JSON.stringify((pp && pp.length ? pp : [frappe.session.user]).map(u => ({ user: u }))),
							doc_id: docId
						}
					});
				} else if (type === "Task") {
					await frappe.call({
						method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.save_supplier_quotation_task",
						args: {
							name: doc.name,
							subject: text,
							priority: seg("prio") || "Medium",
							exp_end_date: dt,
							description: val("body") || "",
							users: JSON.stringify((as && as.length ? as : [frappe.session.user]).map(u => ({ user: u }))),
							doc_id: docId
						}
					});
				} else if (type === "Comment") {
					let html = text;
					Object.keys(mentionMap).forEach((nameKey) => {
						const email = mentionMap[nameKey];
						const span = `<span class="mention" data-id="${esc(email)}" data-value="${esc(nameKey)}" data-denotation-char="@">@${esc(nameKey)}</span>`;
						html = html.split("@" + nameKey).join(span);
					});
					await new Promise((resolve, reject) => {
						frappe.call({
							method: "frappe.desk.form.utils.add_comment",
							args: {
								reference_doctype: "Supplier Quotation",
								reference_name: doc.name,
								content: html,
								comment_email: frappe.session.user,
								comment_by: frappe.session.user_fullname || frappe.session.user,
							},
							callback: (r) => (r && !r.exc ? resolve(r.message || r) : reject(new Error("Failed to post comment"))),
							error: reject
						});
					});
				}

				close();
				frappe.show_alert({ message: __(isEdit ? `${type} updated successfully!` : `${TITLE} saved successfully!`), indicator: "green" });
				await me.reloadDetailActivities(doc);
			} catch (e) {
				console.error("Failed to save activity:", e);
				$btn.prop("disabled", false);
				frappe.show_alert({ message: __("Failed to save: " + (e.message || "Error")), indicator: "red" });
			}
		});
	}

	appendComment(c) {
		const me = this;
		if (me.state.currentDoc) {
			me.reloadDetailActivities(me.state.currentDoc);
		}
	}

	updateRecIndicator() {
		let total = $(".custom-rec-chk-wrap").length || $(".custom-rec-chk").length;
		let checked = $(".custom-rec-chk-wrap.checked").length || $(".custom-rec-chk:checked").length;
		$("#sqlv-dkpi-rec-count").text(total ? `${checked}/${total}` : "0/0");
	}

	/* =========================================================================
	   NEW FORM WIZARD LOGIC
	   ========================================================================= */
	initNewForm(oppName, selectedItems, oppData) {
		this.state.currentStep = 1;
		this.state.newFormData = {
			subject: "",
			opportunity: oppName || "",
			quotation_id: "",
			supplier: "",
			supplier_name: "",
			supplier_ref: "",
			supplier_attachment: "",
			supplier_attachment_name: "",
			tc_name: "",
			transaction_date: frappe.datetime.nowdate(),
			valid_till: frappe.datetime.add_days(frappe.datetime.nowdate(), 14),
			currency: "INR",
			buying_price_list: "Standard Buying",
			payment_terms_template: "Advance 100%",
			payPreset: "adv100",
			pay_adv: 100,
			pay_del: 0,
			pay_after: 0,
			pay_del_days: 0,
			pay_after_days: 0,
			custom_reason: "",
			payment_schedule_rows: [],
			items: [],
			notes: "",
			terms: ""
		};

		this.autoSubject = "";
		$("#sqlv-form-subject").val("").css("border-color", "");
		$("#sqlv-form-opp-input").val(oppName || "");
		$("#sqlv-form-qtn-input").val("");
		$("#sqlv-form-supplier-input").val("").removeAttr("data-supplier-id");
		$("#sqlv-form-supplier-ref").val("");
		$("#sqlv-supplier-attachment-url").val("");
		$("#sqlv-supplier-attach-box").css({ "border-color": "#cbd5e1", "background-color": "#f8fafc" });
		$("#sqlv-supplier-attach-name").text("No file attached").css("color", "#1e293b");
		$("#sqlv-supplier-attach-hint").text("Upload PDF, DOCX, XLSX, or images (Up to 25MB)");
		$("#sqlv-supp-attach-status").hide();
		$("#sqlv-btn-remove-supp-file").hide();
		$("#sqlv-btn-upload-supp-file").html(`
			<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
			Attach File
		`);
		$("#sqlv-form-tc-name").val("");
		$("#sqlv-tc-preview-box").hide().empty();
		$("#sqlv-form-terms").show().val("");
		$("#sqlv-tc-toggle-edit-btn").text(__("Edit Terms"));
		$("#sqlv-form-date").val(this.state.newFormData.transaction_date);
		$("#sqlv-form-valid-till").val(this.state.newFormData.valid_till);
		$("#sqlv-form-currency").val("INR");
		$("#sqlv-form-pay-terms").val("30 Days Credit");
		$("#sqlv-form-notes").val("");
		$("#sqlv-opp-context-card").hide().empty();
		$("#sqlv-suggested-suppliers-wrap").hide().empty();
		$("#sqlv-wiz-carried-hint").empty();
		$("#sqlv-item-search-box").hide();
		$("#sqlv-wiz-item-search-input").val("");

		// Dynamically populate Payment Terms Templates
		frappe.call({
			method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.get_payment_terms_templates",
			callback: function (r) {
				if (r.message && r.message.length) {
					const curVal = $("#sqlv-form-pay-terms").val() || "30 Days Credit";
					const $pt = $("#sqlv-form-pay-terms").empty();
					$pt.append('<option value="">Select Payment Terms...</option>');
					r.message.forEach(tName => {
						$pt.append(`<option value="${frappe.utils.escape_html(tName)}">${frappe.utils.escape_html(tName)}</option>`);
					});
					$pt.val(curVal);
				}
			}
		});

		// Dynamically populate Terms and Conditions Templates
		this.loadTermsTemplates();

		this.goToStep(1);

		if (oppName) {
			this.loadOpportunityContext(oppName, selectedItems, oppData);
		} else {
			this.renderWizItems();
			this.recalcWizTotals();
		}
	}

	// Fill Subject from the linked opportunity, without replacing text the user typed
	autofillSubject(subject) {
		const $input = $("#sqlv-form-subject");
		const current = ($input.val() || "").trim();
		if (current && current !== this.autoSubject) return;
		this.autoSubject = (subject || "").trim();
		$input.val(this.autoSubject).css("border-color", "");
	}

	// Subject is mandatory: store it, or tell the user it is missing
	validateSubject() {
		const $input = $("#sqlv-form-subject");
		const subject = ($input.val() || "").trim();
		this.state.newFormData.subject = subject;
		$input.css("border-color", subject ? "" : "#e11d48");
		if (!subject) frappe.msgprint(__("Subject is mandatory. Please enter a Subject in Step 2."));
		return Boolean(subject);
	}

	loadTermsTemplates() {
		const self = this;
		frappe.call({
			method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.get_terms_and_conditions_templates",
			callback: function (r) {
				const list = r.message || [];
				self.tcTemplates = list;
				const $sel = $("#sqlv-form-tc-name");
				$sel.empty().append('<option value="">-- No Terms Template Selected --</option>');
				list.forEach(t => {
					const title = t.title || t.name;
					const tag = t.buying ? " (Buying)" : "";
					$sel.append(`<option value="${frappe.utils.escape_html(t.name)}">${frappe.utils.escape_html(title + tag)}</option>`);
				});
				if (self.state.newFormData.tc_name) {
					$sel.val(self.state.newFormData.tc_name);
				}
			}
		});
	}

	loadOpportunityContext(oppName, selectedItems, oppData) {
		const self = this;
		if (!oppName) return;

		self.state.newFormData.opportunity = oppName;
		$("#sqlv-form-opp-input").val(oppName);
		$("#sqlv-opp-dropdown").hide();

		frappe.call({
			method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.get_opportunity_supplier_quote_context",
			args: { opportunity: oppName },
			callback: function (r) {
				if (r.exc || !r.message) return;
				const ctx = r.message;
				self.opportunityContext = ctx;
				self.autofillSubject(ctx.subject);

				if (ctx.currency) {
					self.state.newFormData.currency = ctx.currency;
					$("#sqlv-form-currency").val(ctx.currency);
				}
				if (ctx.company) {
					self.state.newFormData.company = ctx.company;
				}
				if (ctx.quotations && ctx.quotations.length && !self.state.newFormData.quotation_id) {
					self.state.newFormData.quotation_id = ctx.quotations[0].name;
					$("#sqlv-form-qtn-input").val(ctx.quotations[0].name);
				}

				if (ctx.payment_terms_templates && ctx.payment_terms_templates.length) {
					const curVal = $("#sqlv-form-pay-terms").val() || "30 Days Credit";
					const $pt = $("#sqlv-form-pay-terms").empty();
					$pt.append('<option value="">Select Payment Terms...</option>');
					ctx.payment_terms_templates.forEach(tName => {
						$pt.append(`<option value="${frappe.utils.escape_html(tName)}">${frappe.utils.escape_html(tName)}</option>`);
					});
					$pt.val(curVal);
				}

				if (selectedItems && selectedItems.length) {
					self.state.newFormData.items = selectedItems.map(it => {
						const matched = (ctx.items || []).find(ci => ci.item_code === it.item_code);
						const buyRate = flt(it.rate || (matched ? matched.rate : 0));
						const sellRate = flt(it.selling_rate || (matched ? matched.selling_rate : 0));
						const qty = flt(it.qty || 1);
						return {
							item_code: it.item_code,
							item_name: it.item_name || it.item_code,
							description: it.description || (matched ? matched.description : ""),
							qty: qty,
							uom: it.uom || (matched ? matched.uom : "Nos"),
							selling_rate: sellRate,
							rate: buyRate,
							amount: qty * buyRate,
							opportunity_item: it.opportunity_item || (matched ? matched.opportunity_item : null),
							recommended_: 0
						};
					});
				} else if (ctx.items && ctx.items.length) {
					self.state.newFormData.items = ctx.items.map(it => ({
						item_code: it.item_code,
						item_name: it.item_name || it.item_code,
						description: it.description || "",
						qty: flt(it.qty || 1),
						uom: it.uom || "Nos",
						selling_rate: flt(it.selling_rate || 0),
						rate: flt(it.rate || 0),
						amount: flt(it.amount || (flt(it.qty || 1) * flt(it.rate || 0))),
						opportunity_item: it.opportunity_item,
						recommended_: 0
					}));
				}

				self.renderOppContextCard(ctx);
				self.renderSuggestedSuppliers(ctx.suggested_suppliers || []);

				const carriedCount = (self.state.newFormData.items || []).length;
				const custLabel = ctx.customer_name ? ` · Customer: ${ctx.customer_name}` : "";
				$("#sqlv-wiz-carried-hint").html(`
					<span style="display:inline-flex; align-items:center; gap:6px; color:#2563eb; background:#eff6ff; padding:4px 10px; border-radius:4px; font-weight:500; font-size:11.5px;">
						<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
						${carriedCount} item${carriedCount === 1 ? '' : 's'} carried from ${ctx.opportunity}${custLabel}
					</span>
				`);

				self.renderWizItems();
				self.recalcWizTotals();

				frappe.show_alert({
					message: __(`${carriedCount} item(s) loaded from Opportunity ${ctx.opportunity}`),
					indicator: "blue"
				});
			}
		});
	}

	loadQuotationContext(qtnName) {
		const self = this;
		if (!qtnName) return;

		self.state.newFormData.quotation_id = qtnName;
		$("#sqlv-form-qtn-input").val(qtnName);
		$("#sqlv-qtn-dropdown").hide();

		frappe.call({
			method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.get_quotation_supplier_quote_context",
			args: { quotation: qtnName },
			callback: function (r) {
				if (r.exc || !r.message) return;
				const ctx = r.message;

				if (ctx.opportunity && !self.state.newFormData.opportunity) {
					self.loadOpportunityContext(ctx.opportunity);
				}

				if (ctx.currency) {
					self.state.newFormData.currency = ctx.currency;
					$("#sqlv-form-currency").val(ctx.currency);
				}

				if (ctx.items && ctx.items.length) {
					self.state.newFormData.items = ctx.items.map(it => ({
						item_code: it.item_code,
						item_name: it.item_name || it.item_code,
						description: it.description || "",
						qty: flt(it.qty || 1),
						uom: it.uom || "Nos",
						selling_rate: flt(it.selling_rate || 0),
						rate: flt(it.rate || 0),
						amount: flt(it.amount || (flt(it.qty || 1) * flt(it.rate || 0))),
						opportunity_item: it.opportunity_item,
						recommended_: 0
					}));
					self.renderWizItems();
					self.recalcWizTotals();

					const carriedCount = ctx.items.length;
					const custLabel = ctx.customer_name ? ` · Customer: ${ctx.customer_name}` : "";
					$("#sqlv-wiz-carried-hint").html(`
						<span style="display:inline-flex; align-items:center; gap:6px; color:#10b981; background:#ecfdf5; padding:4px 10px; border-radius:4px; font-weight:500; font-size:11.5px;">
							<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
							${carriedCount} item${carriedCount === 1 ? '' : 's'} loaded from Customer Quote ${ctx.quotation_id}${custLabel}
						</span>
					`);

					frappe.show_alert({
						message: __(`${carriedCount} item(s) copied from Customer Quotation ${ctx.quotation_id}`),
						indicator: "green"
					});
				}
			}
		});
	}

	renderOppContextCard(ctx) {
		const $card = $("#sqlv-opp-context-card");
		if (!$card.length) return;

		if (!ctx || !ctx.opportunity) {
			$card.hide().empty();
			return;
		}

		const esc = frappe.utils.escape_html;
		const oppName = esc(ctx.opportunity);
		const custName = esc(ctx.customer_name || ctx.title || "No customer");
		const status = esc(ctx.status || "Open");
		const itemsCount = (ctx.items || []).length;
		const quotes = ctx.quotations || [];
		const sqs = ctx.existing_sqs || [];

		let qtnPillsHtml = "";
		if (quotes.length) {
			qtnPillsHtml = `
				<div style="margin-top:10px; font-size:12px;">
					<span style="color:#64748b; font-weight:500; margin-right:6px;">Linked Customer Quotes:</span>
					<div style="display:inline-flex; flex-wrap:wrap; gap:6px; margin-top:4px;">
						${quotes.map(q => `
							<button type="button" class="sqlv-btn-link-qtn" data-qtn="${esc(q.name)}" title="Load items from this quotation" style="font-size:11.5px; padding:2px 8px; background:#fff; border:1px solid #cbd5e1; border-radius:4px; cursor:pointer; color:#1e293b; display:inline-flex; align-items:center; gap:4px;">
								<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
								<b>${esc(q.name)}</b>
								<span style="color:#64748b;">(${this.formatINR(q.grand_total)})</span>
							</button>
						`).join("")}
					</div>
				</div>
			`;
		}

		let existingSqHtml = "";
		if (sqs.length) {
			existingSqHtml = `
				<div style="margin-top:8px; font-size:11.5px; color:#475569; display:flex; align-items:center; gap:6px;">
					<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
					<span>${sqs.length} existing Supplier Quote${sqs.length === 1 ? '' : 's'} for this Opportunity</span>
				</div>
			`;
		}

		$card.html(`
			<div class="sqlv-opp-ctx-card">
				<div class="sqlv-opp-ctx-head">
					<div class="sqlv-opp-ctx-tags">
						<span style="background:#dbeafe; color:#1d4ed8; font-size:11.5px; font-weight:700; padding:2px 8px; border-radius:4px;">
							${oppName}
						</span>
						<span style="font-size:12px; font-weight:600; color:#0f172a;">${custName}</span>
						<span style="font-size:11px; color:#64748b; background:#f1f5f9; padding:1px 6px; border-radius:3px;">${status}</span>
					</div>
					<button type="button" id="sqlv-wiz-unlink-opp" class="sqlv-link-btn" style="font-size:11.5px; color:#dc2626; cursor:pointer;">
						✕ Unlink
					</button>
				</div>
				<div class="sqlv-opp-ctx-meta">
					<span>Items in Opportunity: <b>${itemsCount}</b></span>
					${ctx.currency ? `<span>Currency: <b>${esc(ctx.currency)}</b></span>` : ''}
					${ctx.company ? `<span>Company: <b>${esc(ctx.company)}</b></span>` : ''}
				</div>
				${qtnPillsHtml}
				${existingSqHtml}
			</div>
		`).show();
	}

	renderSuggestedSuppliers(suppliers) {
		const $wrap = $("#sqlv-suggested-suppliers-wrap");
		if (!$wrap.length) return;

		if (!suppliers || !suppliers.length) {
			$wrap.hide().empty();
			return;
		}

		const esc = frappe.utils.escape_html;
		$wrap.html(`
			<div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px; padding:10px 12px; margin-top:12px;">
				<div style="font-size:11.5px; font-weight:600; color:#475569; margin-bottom:6px; display:flex; align-items:center; gap:5px;">
					<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="8.5" cy="7" r="4"></circle><line x1="20" y1="8" x2="20" y2="14"></line><line x1="23" y1="11" x2="17" y2="11"></line></svg>
					Suggested Suppliers for this Opportunity:
				</div>
				<div style="display:flex; flex-wrap:wrap; gap:6px;">
					${suppliers.map(s => `
						<button type="button" class="sqlv-suggested-supp-btn" data-supp="${esc(s.name)}" data-currency="${esc(s.default_currency || '')}" data-terms="${esc(s.payment_terms || '')}" style="font-size:11.5px; padding:3px 10px; background:#fff; border:1px solid #cbd5e1; border-radius:4px; cursor:pointer; color:#0f172a; font-weight:500; display:inline-flex; align-items:center; gap:4px;">
							<span>${esc(s.supplier_name || s.name)}</span>
							${s.supplier_group ? `<span style="font-size:10px; color:#64748b;">(${esc(s.supplier_group)})</span>` : ''}
						</button>
					`).join("")}
				</div>
			</div>
		`).show();
	}

	performItemSearch(q) {
		const self = this;
		const $menu = $("#sqlv-item-dropdown");
		frappe.call({
			method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.search_items",
			args: { query: q || "" },
			callback: function (r) {
				if (!r.message || !r.message.length) {
					$menu.html('<div style="padding:10px; text-align:center; color:#94a3b8; font-size:12px;">No matching items found</div>').show();
					return;
				}
				const items = r.message;
				const esc = frappe.utils.escape_html;
				$menu.html(items.map(it => {
					const buyRate = flt(it.valuation_rate || it.standard_rate || 0);
					const sellRate = flt(it.standard_rate || it.valuation_rate || 0);
					return `
						<div class="sqlv-wiz-pick-item" data-code="${esc(it.item_code)}" data-name="${esc(it.item_name || it.item_code)}" data-desc="${esc(it.description || '')}" data-uom="${esc(it.uom || 'Nos')}" data-buy-rate="${buyRate}" data-sell-rate="${sellRate}" style="padding:8px 12px; border-bottom:1px solid #f1f5f9; cursor:pointer; display:flex; justify-content:space-between; align-items:center; font-size:12px;">
							<div>
								<b style="color:#0f172a; display:block;">${esc(it.item_name || it.item_code)}</b>
								<span style="font-size:11px; color:#64748b;">${esc(it.item_code)} · ${esc(it.uom || 'Nos')}</span>
							</div>
							<div style="text-align:right;">
								<span style="display:block; font-weight:600; color:#0f172a;">Buy: ${self.formatINR(buyRate)}</span>
								<span style="font-size:10.5px; color:#64748b;">Std: ${self.formatINR(sellRate)}</span>
							</div>
						</div>
					`;
				}).join("")).show();
			}
		});
	}

	goToStep(step) {
		if (step > 2) {
			const suppVal = $("#sqlv-form-supplier-input").val().trim();
			const suppId = $("#sqlv-form-supplier-input").attr("data-supplier-id");
			const supplier = (suppId && suppVal) ? suppId : (this.state.newFormData.supplier || suppVal);
			const attachVal = ($("#sqlv-supplier-attachment-url").val() || this.state.newFormData.supplier_attachment || "").trim();

			if (!supplier) {
				frappe.msgprint(__("Please select a Supplier in Step 2 before proceeding."));
				return;
			}
			if (!attachVal) {
				frappe.msgprint(__("Supplier Attachment is mandatory. Please upload the vendor quotation document in Step 2 before proceeding."));
				$("#sqlv-supplier-attach-box").css({ "border-color": "#e11d48", "background-color": "#fff1f2" });
				return;
			}
			$("#sqlv-supplier-attach-box").css({ "border-color": "#cbd5e1", "background-color": "#f8fafc" });
			if (!this.validateSubject()) return;
		}

		this.state.currentStep = step;
		$(".sqlv-step-pill").removeClass("active completed");
		$(`.sqlv-step-pill[data-step="${step}"]`).addClass("active");

		for (let i = 1; i < step; i++) {
			$(`.sqlv-step-pill[data-step="${i}"]`).addClass("completed");
		}

		$(".sqlv-step-panel").hide();
		$(`#sqlv-step-${step}`).show();

		// Smoothly scroll active stepper pill into view on mobile
		const $activePill = $(`.sqlv-step-pill[data-step="${step}"]`);
		if ($activePill.length && $activePill[0].scrollIntoView) {
			try {
				$activePill[0].scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
			} catch (e) { }
		}

		if (step === 1) {
			$("#sqlv-wiz-back-btn").css("visibility", "hidden");
			$("#sqlv-wiz-next-btn").text("Next: Supplier ›");
		} else if (step === 2) {
			$("#sqlv-wiz-back-btn").css("visibility", "visible");
			$("#sqlv-wiz-next-btn").text("Next: Items ›");
		} else if (step === 3) {
			$("#sqlv-wiz-back-btn").css("visibility", "visible");
			$("#sqlv-wiz-next-btn").text("Next: Payment terms ›");
		} else if (step === 4) {
			$("#sqlv-wiz-back-btn").css("visibility", "visible");
			$("#sqlv-wiz-next-btn").text("Next: Terms & review ›");
			this.renderWizardMilestones();
		} else if (step === 5) {
			$("#sqlv-wiz-back-btn").css("visibility", "visible");
			$("#sqlv-wiz-next-btn").text("Save Supplier Quotation");
			this.renderReviewSummary();
		}
	}

	_payTermValues() {
		const s = this.state.newFormData || {};
		const preset = s.payPreset || "adv100";
		const isCustom = preset === "custom";
		const num = (v, d = 0) => (v === undefined || v === null || isNaN(Number(v))) ? d : Number(v);

		let adv = 0, del = 0, after = 0;
		if (preset === "adv100") {
			adv = 100; del = 0; after = 0;
		} else if (preset === "del100") {
			adv = 0; del = 100; after = 0;
		} else if (preset === "split50") {
			adv = 50; del = 50; after = 0;
		} else {
			adv = num(s.pay_adv, 0);
			del = num(s.pay_del, 0);
			after = num(s.pay_after, 0);
		}

		const delDays = num(s.pay_del_days, (del > 0 && preset !== "adv100") ? (s.pay_del_days !== undefined ? s.pay_del_days : 0) : 0);
		const afterDays = num(s.pay_after_days, 0);

		return {
			preset,
			isCustom,
			adv,
			del,
			after,
			advDays: 0,
			delDays,
			afterDays
		};
	}

	renderWizardMilestones() {
		const self = this;
		const v = this._payTermValues();
		const isCustom = v.isCustom;
		const PCT_OPTS = [0, 10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90, 100];
		const DAY_OPTS = [0, 7, 14, 15, 21, 30, 40, 45, 60, 90];

		// Highlight active preset button
		$("#sqlv-presets-grid .sqlv-preset-btn").removeClass("active");
		$(`#sqlv-presets-grid [data-preset="${v.preset}"]`).addClass("active");

		// 1. Visual Segmented Milestone Bar
		const $bar = $("#sqlv-milestone-bar");
		$bar.empty();
		if (v.adv > 0) {
			$bar.append(`<div class="sqlv-mbar-seg seg-blue" style="width:${v.adv}%;">Advance ${v.adv}%</div>`);
		}
		if (v.del > 0) {
			$bar.append(`<div class="sqlv-mbar-seg seg-teal" style="width:${v.del}%;">On Delivery ${v.del}%</div>`);
		}
		if (v.after > 0) {
			$bar.append(`<div class="sqlv-mbar-seg seg-orange" style="width:${v.after}%;">After Delivery ${v.after}%</div>`);
		}
		if (v.adv === 0 && v.del === 0 && v.after === 0) {
			$bar.append(`<div class="sqlv-mbar-seg" style="width:100%; background:#f1f5f9; color:#64748b; font-weight:600;">Select or configure percentages below</div>`);
		}

		// 2. Payment Terms Grid (% and Days)
		const pctCell = (key, val) => isCustom
			? `<select class="sqlv-pt-pct" data-pt="${key}" style="height:32px; text-align:center; width:86px; padding:2px 8px; font-weight:600; font-size:12.5px; border:1px solid #cbd5e1; border-radius:6px;">
					${PCT_OPTS.map(o => `<option value="${o}" ${Number(val) === o ? "selected" : ""}>${o}%</option>`).join("")}
				</select>`
			: `<div style="font-weight:700; color:#0f172a; font-size:13px;">${val}%</div>`;

		const daysCell = (key, val, editable) => editable
			? `<select class="sqlv-pt-days" data-pt="${key}" style="height:32px; text-align:center; width:96px; padding:2px 8px; font-weight:600; font-size:12.5px; border:1px solid #cbd5e1; border-radius:6px;">
					${DAY_OPTS.map(o => `<option value="${o}" ${Number(val) === o ? "selected" : ""}>${o} days</option>`).join("")}
				</select>`
			: `<div style="color:#94a3b8; font-size:12.5px; font-weight:500;">${val || 0} days</div>`;

		const total = Math.round(v.adv + v.del + v.after);
		const totalOk = total === 100;

		const termCol = (pctHtml, daysHtml) => `
			<td class="sqlv-pt-col">
				<div class="sqlv-pt-cell-top">${pctHtml}</div>
				<div class="sqlv-pt-cell-bot">${daysHtml}</div>
			</td>`;

		$("#sqlv-pt-table-box").html(`
			<div style="font-size:11.5px; font-weight:700; color:#64748b; margin-top:16px; margin-bottom:8px; text-transform:uppercase; letter-spacing:0.04em;">Payment Terms Distribution</div>
			<div class="sqlv-pt-table-wrap">
				<table class="sqlv-pt-dist-table">
					<thead><tr>
						<th class="th-type">TYPE</th>
						<th>Advance</th>
						<th>On Delivery</th>
						<th>After Delivery</th>
					</tr></thead>
					<tbody><tr>
						<td class="td-type">
							<div class="sub-row pct-sub">%</div>
							<div class="sub-row">Days</div>
						</td>
						${termCol(pctCell("adv", v.adv), daysCell("advDays", 0, false))}
						${termCol(pctCell("del", v.del), daysCell("delDays", v.delDays, isCustom || v.del > 0))}
						${termCol(pctCell("after", v.after), daysCell("afterDays", v.afterDays, isCustom || v.after > 0))}
					</tr></tbody>
				</table>
			</div>
			<div style="display:flex; justify-content:flex-end; margin-top:8px;">
				<span id="sqlv-milestone-total-pill" style="font-size:11.5px; font-weight:700; padding:3px 12px; border-radius:12px; border:1px solid ${totalOk ? "#a7f3d0" : "#fca5a5"}; background:${totalOk ? "#ecfdf5" : "#fef2f2"}; color:${totalOk ? "#059669" : "#dc2626"};">
					Total: ${total}% ${totalOk ? "✓" : "— must equal 100%"}
				</span>
			</div>
		`);

		// Reason Box for Custom
		if (isCustom) {
			$("#sqlv-custom-approval-box").show();
		} else {
			$("#sqlv-custom-approval-box").hide();
		}

		// 4. Payment Schedule Milestones Table Rows
		const $tbody = $("#sqlv-milestones-tbody");
		$tbody.empty();

		let grandTotal = 0;
		(this.state.newFormData.items || []).forEach(it => {
			grandTotal += flt(it.rate) * flt(it.qty);
		});
		grandTotal = grandTotal * 1.18; // with GST
		if (!grandTotal || grandTotal <= 0) {
			grandTotal = 225675.00; // sensible preview if no items yet
		}

		const scheduleRows = [];
		if (v.adv > 0) {
			scheduleRows.push({
				name: "Advance",
				dot: "#2563eb",
				share: v.adv,
				due: "On order (0 credit days)",
				credit_days: 0,
				amt: (grandTotal * v.adv) / 100
			});
		}
		if (v.del > 0) {
			scheduleRows.push({
				name: `On Delivery${v.delDays ? ` (${v.delDays} days)` : ""}`,
				dot: "#059669",
				share: v.del,
				due: v.delDays === 0 ? "On delivery (0 credit days)" : `${v.delDays} days credit after delivery`,
				credit_days: v.delDays || 0,
				amt: (grandTotal * v.del) / 100
			});
		}
		if (v.after > 0) {
			scheduleRows.push({
				name: `After Delivery (${v.afterDays} days)`,
				dot: "#d97706",
				share: v.after,
				due: `${v.delDays + v.afterDays} days after delivery`,
				credit_days: (v.delDays || 0) + (v.afterDays || 0),
				amt: (grandTotal * v.after) / 100
			});
		}

		this.state.newFormData.payment_schedule_rows = scheduleRows;

		// Set template label
		if (v.preset === "adv100") {
			this.state.newFormData.payment_terms_template = "Advance 100%";
		} else if (v.preset === "del100") {
			this.state.newFormData.payment_terms_template = v.delDays > 0 ? `${v.delDays} Days Credit` : "On Delivery 100%";
		} else if (v.preset === "split50") {
			this.state.newFormData.payment_terms_template = "Advance 50% / On Delivery 50%";
		} else {
			this.state.newFormData.payment_terms_template = `Custom (${v.adv}% / ${v.del}% / ${v.after}%)`;
		}

		if (scheduleRows.length === 0) {
			$tbody.html(`<tr><td colspan="4" style="text-align:center; padding:16px; color:#94a3b8; font-size:12px;">Configure payment terms percentages above to generate milestones.</td></tr>`);
		} else {
			scheduleRows.forEach(row => {
				$tbody.append(`
					<tr>
						<td style="font-weight:600; color:#0f172a; vertical-align:middle;">
							<span class="sqlv-milestone-dot" style="background:${row.dot};"></span>
							${frappe.utils.escape_html(row.name)}
						</td>
						<td style="text-align:center; font-weight:700; color:#1e40af; vertical-align:middle;">
							${row.share}%
						</td>
						<td style="color:#475569; font-size:12.5px; vertical-align:middle;">
							${frappe.utils.escape_html(row.due)}
						</td>
						<td style="text-align:right; font-weight:700; color:#0f172a; vertical-align:middle;">
							${self.formatINR(row.amt)}
						</td>
					</tr>
				`);
			});
		}
	}

	renderWizItems() {
		const $tbody = $("#sqlv-wiz-items-tbody");
		$tbody.empty();

		if (!this.state.newFormData.items.length) {
			$tbody.append('<tr><td colspan="9" style="text-align:center; padding:24px; color:var(--sqlv-subtle);">No items added yet. Click "+ Add Item" or link an Opportunity / Customer Quotation.</td></tr>');
			return;
		}

		const esc = frappe.utils.escape_html;

		this.state.newFormData.items.forEach((it, idx) => {
			const qty = flt(it.qty || 1);
			const rate = flt(it.rate || 0);
			const sellRate = flt(it.selling_rate || 0);
			const itemAmount = rate * qty;

			let marginHtml = '<span style="color:#94a3b8; font-size:11px;">-</span>';
			if (sellRate > 0) {
				const diff = sellRate - rate;
				const pct = Math.round(((diff / sellRate) * 100) * 10) / 10;
				const isPos = diff >= 0;
				const col = isPos ? "#16a34a" : "#dc2626";
				const sign = isPos && diff > 0 ? "+" : "";
				marginHtml = `<span style="color:${col}; font-weight:600; font-size:11.5px;">${sign}${this.formatINR(diff)} (${sign}${pct}%)</span>`;
			}

			const descText = this.stripHtml(it.description || "").trim();
			const descSnippetHtml = (descText && descText !== (it.item_name || ''))
				? `<div class="sqlv-item-desc-snippet sqlv-wiz-desc-snippet" data-idx="${idx}" title="${esc(descText)}" style="margin-top:3px; max-width:280px; font-size:11.5px; cursor:pointer;">${esc(descText)}</div>`
				: `<div class="sqlv-item-desc-snippet sqlv-wiz-desc-snippet" data-idx="${idx}" title="Click to add description in modal" style="margin-top:3px; font-size:11px; color:#94a3b8; font-style:italic; cursor:pointer;">+ Add Description</div>`;

			const rowHtml = `
				<tr>
					<td style="text-align: center; font-weight: 600; color: #64748b; font-size: 12px; vertical-align: middle;">
						${idx + 1}
					</td>
					<td style="vertical-align: middle;">
						<b style="display:block; font-size:12px; color:var(--sqlv-ink);">${esc(it.item_name || it.item_code || 'Item')}</b>
						<span style="font-size:11px; color:var(--sqlv-muted);">${esc(it.item_code || '')}</span>
						${it.opportunity_item ? `<span style="font-size:10px; color:#2563eb; background:#eff6ff; padding:1px 4px; border-radius:3px; margin-left:4px;">opp line</span>` : ''}
						${descSnippetHtml}
					</td>
					<td style="text-align: right; vertical-align: middle;">
						<input type="number" class="sqlv-wiz-qty-input" data-idx="${idx}" value="${qty}" min="0.01" step="any" style="width:65px; height:30px; text-align:right; border:1px solid var(--sqlv-line); border-radius:4px; padding:0 4px;" />
					</td>
					<td style="text-align: right; vertical-align: middle;">
						<input type="number" class="sqlv-wiz-rate-input" data-idx="${idx}" value="${rate}" min="0" step="any" style="width:105px; height:30px; text-align:right; border:1px solid var(--sqlv-line); border-radius:4px; padding:0 6px;" />
					</td>
					<td style="text-align: right; vertical-align: middle;">
						<input type="number" class="sqlv-wiz-selling-rate-input" data-idx="${idx}" value="${sellRate}" min="0" step="any" title="Customer selling rate" style="width:105px; height:30px; text-align:right; border:1px solid var(--sqlv-line); border-radius:4px; padding:0 6px; color:#475569;" />
					</td>
					<td style="text-align: right; vertical-align: middle;" class="sqlv-wiz-margin-cell" data-idx="${idx}">
						${marginHtml}
					</td>
					<td style="text-align: right; font-weight: 700; vertical-align: middle;" class="sqlv-wiz-amount-cell" data-idx="${idx}">
						${this.formatINR(itemAmount)}
					</td>
					<td style="text-align: center; vertical-align: middle;">
						<input type="checkbox" class="sqlv-chk sqlv-wiz-rec-chk" data-idx="${idx}" ${it.recommended_ ? 'checked' : ''} />
					</td>
					<td style="text-align: center; vertical-align: middle; white-space: nowrap;">
						<div style="display:inline-flex; align-items:center; gap:2px;">
							<button type="button" class="sqlv-btn-icon-subtle sqlv-wiz-btn-desc-row" data-idx="${idx}" title="View & Edit Description in Modal">
								<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
							</button>
							<button type="button" class="sqlv-link-btn sqlv-wiz-item-del" data-idx="${idx}" style="color:var(--sqlv-danger); font-size:16px; cursor:pointer;" title="Delete Item">&times;</button>
						</div>
					</td>
				</tr>
			`;
			$tbody.append(rowHtml);
		});
	}

	updateItemRowMargin(idx) {
		const it = this.state.newFormData.items[idx];
		if (!it) return;
		const rate = flt(it.rate);
		const sRate = flt(it.selling_rate);
		const $mCell = $(`.sqlv-wiz-margin-cell[data-idx="${idx}"]`);
		if (!$mCell.length) return;

		if (sRate > 0) {
			const diff = sRate - rate;
			const pct = Math.round(((diff / sRate) * 100) * 10) / 10;
			const isPos = diff >= 0;
			const col = isPos ? "#16a34a" : "#dc2626";
			const sign = isPos && diff > 0 ? "+" : "";
			$mCell.html(`<span style="color:${col}; font-weight:600; font-size:11.5px;">${sign}${this.formatINR(diff)} (${sign}${pct}%)</span>`);
		} else {
			$mCell.html(`<span style="color:#94a3b8; font-size:11px;">-</span>`);
		}
	}

	recalcWizTotals() {
		let custTotal = 0;
		let vendorNet = 0;

		(this.state.newFormData.items || []).forEach(it => {
			custTotal += flt(it.selling_rate) * flt(it.qty);
			vendorNet += flt(it.rate) * flt(it.qty);
		});

		const gst = vendorNet * 0.18;
		const grand = vendorNet + gst;
		const margin = custTotal - vendorNet;
		const marginPct = custTotal > 0 ? ((margin / custTotal) * 100).toFixed(1) : 0;

		$("#sqlv-wiz-sb-cust-total").text(this.formatINR(custTotal));
		$("#sqlv-wiz-sb-net-total").text(this.formatINR(vendorNet));
		$("#sqlv-wiz-sb-gst-total").text(this.formatINR(gst));
		$("#sqlv-wiz-sb-grand-total").text(this.formatINR(grand));

		const isProfitable = margin >= 0;
		const marginColor = isProfitable ? "#16a34a" : "#dc2626";
		const marginBg = isProfitable ? "#ecfdf5" : "#fef2f2";
		const marginSign = isProfitable && margin > 0 ? "+" : "";

		$("#sqlv-wiz-margin-box")
			.css({
				"background": marginBg,
				"color": marginColor,
				"border": `1px solid ${isProfitable ? "#bbf7d0" : "#fecaca"}`,
				"padding": "8px 10px",
				"border-radius": "6px",
				"margin-top": "12px",
				"font-size": "12px"
			});
		$("#sqlv-wiz-margin-text").html(`
			<span style="font-weight:700; color:${marginColor};">
				${marginSign}${this.formatINR(margin)} · ${marginSign}${marginPct}% margin
			</span>
		`);
	}

	renderReviewSummary() {
		$("#sqlv-rev-subject").text(this.state.newFormData.subject || "-");
		$("#sqlv-rev-opp").html(this.state.newFormData.opportunity ? `<span class="sqlv-badge-pill blue">${frappe.utils.escape_html(this.state.newFormData.opportunity)}</span>` : `<span style="color:#94a3b8; font-weight:400;">None</span>`);
		$("#sqlv-rev-qtn").html(this.state.newFormData.quotation_id ? `<span class="sqlv-badge-pill slate">${frappe.utils.escape_html(this.state.newFormData.quotation_id)}</span>` : `<span style="color:#94a3b8; font-weight:400;">None</span>`);

		let suppDisplay = this.state.newFormData.supplier_name || this.state.newFormData.supplier || "Not selected";
		if (suppDisplay) {
			// Remove redundant identical name in parentheses: "Acer India Pvt Ltd (Acer India Pvt Ltd)" -> "Acer India Pvt Ltd"
			suppDisplay = suppDisplay.replace(/^(.+?)\s*\(\1\)$/, "$1");
		}
		$("#sqlv-rev-supp").html(this.state.newFormData.supplier ? `<span class="sqlv-badge-pill purple">${frappe.utils.escape_html(suppDisplay)}</span>` : `<span style="color:#94a3b8; font-weight:400;">Not selected</span>`);

		if (this.state.newFormData.supplier_attachment) {
			const fName = this.state.newFormData.supplier_attachment_name || this.state.newFormData.supplier_attachment.split("/").pop();
			$("#sqlv-rev-attach").html(`<a href="${this.state.newFormData.supplier_attachment}" target="_blank" class="sqlv-badge-pill green" style="text-decoration:none;"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48"></path></svg>${frappe.utils.escape_html(fName)}</a>`);
		} else {
			$("#sqlv-rev-attach").html(`<span style="color:#94a3b8; font-weight:400;">None</span>`);
		}

		const pt = this.state.newFormData.payment_terms_template || "Advance 100%";
		$("#sqlv-rev-pay-terms").html(`<span class="sqlv-badge-pill green">${frappe.utils.escape_html(pt)}</span>`);
		$("#sqlv-rev-valid").text(this.state.newFormData.valid_till ? frappe.datetime.str_to_user(this.state.newFormData.valid_till) : "Not set");

		let vendorNet = 0;
		let custTotal = 0;
		(this.state.newFormData.items || []).forEach(it => {
			vendorNet += flt(it.rate) * flt(it.qty);
			custTotal += flt(it.selling_rate) * flt(it.qty);
		});
		const gst = vendorNet * 0.18;
		const grand = vendorNet + gst;

		const itemCount = this.state.newFormData.items ? this.state.newFormData.items.length : 0;
		$("#sqlv-rev-items-count").html(`<span class="sqlv-badge-pill slate">${itemCount} ${itemCount === 1 ? 'Item' : 'Items'}</span>`);
		$("#sqlv-rev-net").text(this.formatINR(vendorNet));
		$("#sqlv-rev-tax").text(this.formatINR(gst));
		$("#sqlv-rev-tc-name").html(this.state.newFormData.tc_name ? `<span class="sqlv-badge-pill slate">${frappe.utils.escape_html(this.state.newFormData.tc_name)}</span>` : `<span style="color:#94a3b8; font-weight:400;">None</span>`);
		$("#sqlv-rev-grand").text(this.formatINR(grand));
	}

	renderAutocompleteMenu(menuSelector, list, type) {
		const $menu = $(menuSelector);
		$menu.empty();
		if (!list || !list.length) {
			$menu.html('<div style="padding:10px 14px; text-align:center; color:#94a3b8; font-size:12px;">No results found</div>').show();
			return;
		}
		list.forEach(item => {
			$menu.append(`
				<div class="sqlv-dropdown-item" data-type="${type}" data-name="${item.name}" data-title="${frappe.utils.escape_html(item.title)}" data-currency="${frappe.utils.escape_html(item.currency || '')}" data-terms="${frappe.utils.escape_html(item.payment_terms || '')}">
					<b style="display:block; color:#0f172a;">${frappe.utils.escape_html(item.title)}</b>
					<span style="font-size:11px; color:var(--sqlv-muted);">${frappe.utils.escape_html(item.subtitle || '')}</span>
				</div>
			`);
		});
		$menu.show();
	}

	triggerSupplierDropdown(query) {
		const self = this;
		frappe.call({
			method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.search_suppliers",
			args: { query: (query || "").trim() },
			callback: function (r) {
				const list = (r.message || []).map(s => {
					const title = (s.supplier_name && s.name && s.supplier_name !== s.name)
						? `${s.supplier_name} (${s.name})`
						: (s.supplier_name || s.name);
					return {
						name: s.name,
						title: title,
						subtitle: [s.supplier_group, s.default_currency, s.payment_terms].filter(Boolean).join(" · "),
						currency: s.default_currency || "",
						payment_terms: s.payment_terms || ""
					};
				});
				self.renderAutocompleteMenu("#sqlv-supp-dropdown", list, "supp");
			}
		});
	}

	triggerOppDropdown(query) {
		const self = this;
		frappe.call({
			method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.search_source_documents",
			args: { doctype: "Opportunity", query: (query || "").trim() },
			callback: function (r) {
				const list = r.message || [];
				self.renderAutocompleteMenu("#sqlv-opp-dropdown", list, "opp");
			}
		});
	}

	triggerQtnDropdown(query) {
		const self = this;
		frappe.call({
			method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.search_source_documents",
			args: { doctype: "Quotation", query: (query || "").trim() },
			callback: function (r) {
				const list = r.message || [];
				self.renderAutocompleteMenu("#sqlv-qtn-dropdown", list, "qtn");
			}
		});
	}

	submitNewQuotation() {
		const self = this;
		this.state.newFormData.opportunity = this.state.newFormData.opportunity || $("#sqlv-form-opp-input").val().trim();
		this.state.newFormData.quotation_id = this.state.newFormData.quotation_id || $("#sqlv-form-qtn-input").val().trim();

		const suppVal = $("#sqlv-form-supplier-input").val().trim();
		const suppId = $("#sqlv-form-supplier-input").attr("data-supplier-id");
		this.state.newFormData.supplier = (suppId && suppVal) ? suppId : (this.state.newFormData.supplier || suppVal);

		this.state.newFormData.supplier_ref = $("#sqlv-form-supplier-ref").val().trim();
		this.state.newFormData.transaction_date = $("#sqlv-form-date").val();
		this.state.newFormData.valid_till = $("#sqlv-form-valid-till").val();
		this.state.newFormData.currency = $("#sqlv-form-currency").val() || this.state.newFormData.currency || "INR";
		this.state.newFormData.buying_price_list = $("#sqlv-form-price-list").val() || this.state.newFormData.buying_price_list || "Standard Buying";
		this.state.newFormData.supplier_attachment = $("#sqlv-supplier-attachment-url").val() || this.state.newFormData.supplier_attachment || "";
		this.state.newFormData.tc_name = $("#sqlv-form-tc-name").val() || this.state.newFormData.tc_name || "";
		this.state.newFormData.terms = $("#sqlv-form-terms").val().trim() || this.state.newFormData.terms || "";
		this.state.newFormData.notes = $("#sqlv-form-notes").val().trim();

		if (!this.state.newFormData.supplier) {
			frappe.msgprint(__("Please select a Supplier in Step 2."));
			this.goToStep(2);
			return;
		}

		if (!this.state.newFormData.supplier_attachment) {
			frappe.msgprint(__("Supplier Attachment is mandatory. Please upload the vendor quotation document."));
			this.goToStep(2);
			$("#sqlv-supplier-attach-box").css({ "border-color": "#e11d48", "background-color": "#fff1f2" });
			return;
		}

		if (!this.validateSubject()) {
			this.goToStep(2);
			return;
		}

		if (!this.state.newFormData.items.length) {
			frappe.msgprint(__("Please add at least one item in Step 3."));
			this.goToStep(3);
			return;
		}

		if (this.state.newFormData.payPreset === "custom") {
			const v = this._payTermValues();
			const total = Math.round(v.adv + v.del + v.after);
			if (total !== 100) {
				frappe.msgprint(__("Payment terms distribution must total exactly 100%. Current total: " + total + "%"));
				this.goToStep(4);
				return;
			}
		}

		frappe.call({
			method: "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.create_supplier_quotation",
			args: { doc_data: JSON.stringify(this.state.newFormData) },
			freeze: true,
			freeze_message: __("Creating Supplier Quotation..."),
			callback: function (r) {
				if (!r.exc && r.message && r.message.name) {
					frappe.show_alert({ message: r.message.message, indicator: "green" });
					frappe.set_route("supplier-quote-list-", r.message.name);
				}
			}
		});
	}

	formatINR(n) {
		const num = Math.round(flt(n));
		return "₹" + num.toLocaleString("en-IN");
	}

	formatDayMonth(d) {
		if (!d) return "-";
		const parts = String(d).split(/[- :]/);
		if (parts.length >= 3) {
			const year = parseInt(parts[0], 10);
			const monthIndex = parseInt(parts[1], 10) - 1;
			const day = parseInt(parts[2], 10);
			const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
			if (monthIndex >= 0 && monthIndex < 12 && !isNaN(day)) {
				return `${day} ${months[monthIndex]}`;
			}
		}
		const dt = new Date(d);
		if (!isNaN(dt.getTime())) {
			return dt.toLocaleDateString("en-US", { day: "numeric", month: "short" });
		}
		return d;
	}

	formatFullDate(d) {
		if (!d) return "-";
		const parts = String(d).split(/[- :]/);
		if (parts.length >= 3) {
			const year = parts[0];
			const monthIndex = parseInt(parts[1], 10) - 1;
			const day = parseInt(parts[2], 10);
			const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
			if (monthIndex >= 0 && monthIndex < 12 && !isNaN(day)) {
				return `${day} ${months[monthIndex]} ${year}`;
			}
		}
		return frappe.datetime ? frappe.datetime.str_to_user(d) : d;
	}

	renderTeamAccess(doc) {
		const $box = this.$content ? this.$content.find("#sqlv-team-access") : $("#sqlv-team-access");
		if (!$box.length) return;

		const API_TA = "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.";
		const esc = frappe.utils.escape_html;
		const ownerUid = doc.owner || "";
		let ownerName = doc.owner_name || (ownerUid ? this.userFullName(ownerUid) : null) || doc._owner_full_name || ownerUid || "";
		if (ownerName === "You" || ownerName === __("You")) {
			ownerName = doc._owner_full_name
				|| doc.owner_name
				|| (frappe.boot && frappe.boot.user && (frappe.boot.user.fullname || frappe.boot.user.full_name))
				|| (typeof frappe.user_info === "function" && frappe.user_info(ownerUid) && frappe.user_info(ownerUid).fullname)
				|| (ownerUid === "Administrator" ? "Administrator" : ownerUid)
				|| "";
		}
		const ownerIni = ownerName.split(" ").filter(Boolean).map((w) => w[0]).join("").toUpperCase().slice(0, 2) || "SQ";

		// ---- Visibility (Private / Team / Global) ----
		const vis = doc.siq_visibility || "Private";
		const rawTeams = (doc.siq_teams || []).map((t) => {
			if (typeof t === "string") return { team: t, read: 1, write: 0, share: 0 };
			return {
				team: t.team,
				read: t.read != null ? (parseInt(t.read, 10) || 0) : 1,
				write: (parseInt(t.write, 10) || 0),
				share: (parseInt(t.share, 10) || 0),
			};
		}).filter((x) => x.team);
		let teams = rawTeams;
		const VIS_ICON = {
			Private: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>',
			Team: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>',
			Global: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>',
		};
		const VIS_HINT = {
			Private: "Only the owner and their managers",
			Team: "Owner, managers and everyone in these teams",
			Global: "Everyone whose role allows Supplier Quotation",
		};
		const segBtn = (v) => {
			const on = v === vis;
			return `<button type="button" class="sqlv-ta-seg-btn ${on ? "active" : ""}" data-vis="${v}" style="display:inline-flex;align-items:center;gap:4px;border-radius:6px;padding:3px 9px;font-size:11px;cursor:pointer;white-space:nowrap;${on
				? "background:#fff;color:#1e40af;border:1px solid #e2e8f0;box-shadow:0 1px 2px rgba(0,0,0,0.05);font-weight:600;"
				: "background:transparent;color:#64748b;border:1px solid transparent;font-weight:500;"}">${VIS_ICON[v]} ${v}</button>`;
		};
		const teamCanTxt = (t) => {
			const rights = ["View", "Read"];
			if (t.write) rights.push("Edit");
			if (t.share) rights.push("Share");
			return rights.join(", ");
		};
		const canManageAccess = this.canShare(doc) || this.canWrite(doc);
		const teamChip = (t) => {
			const tName = typeof t === "string" ? t : t.team;
			const tObj = typeof t === "object" ? t : (teams.find((x) => x.team === tName) || { team: tName, read: 1, write: 0, share: 0 });
			return `<span class="sqlv-ta-team-chip" data-team="${esc(tName)}" title="${esc(tName)} · ${canManageAccess ? __("click to change permissions") : __("view permissions")}" style="display:inline-flex;align-items:center;gap:5px;background:#dbeafe;color:#1d4ed8;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:${canManageAccess ? "pointer" : "default"};">
				<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
				${esc(tName)} · ${esc(teamCanTxt(tObj))}
				<button type="button" class="sqlv-ta-team-eye" data-team="${esc(tName)}" title="${__("View team members")}" style="width:16px;height:16px;border-radius:50%;background:#bfdbfe;color:#1d4ed8;display:inline-flex;align-items:center;justify-content:center;font-size:10px;line-height:1;border:none;cursor:pointer;padding:0;margin-left:2px;">
					<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
				</button>
				${canManageAccess ? `<button type="button" class="sqlv-ta-team-x" title="${__("Remove team")}" style="width:14px;height:14px;border-radius:50%;background:#bfdbfe;color:#1d4ed8;display:inline-flex;align-items:center;justify-content:center;font-size:11px;line-height:1;border:none;cursor:pointer;padding:0;">×</button>` : ""}
			</span>`;
		};
		const opt = (key, title, text, on, locked) => `<label class="sqlv-sp-opt" style="display:flex;gap:10px;align-items:flex-start;padding:9px 11px;border:1px solid ${on ? "#c7d2fe" : "#e2e8f0"};background:${on ? "#eef2ff" : "#fff"};border-radius:9px;cursor:${locked ? "default" : "pointer"};margin:0;">
				<input type="checkbox" data-k="${key}" ${on ? "checked" : ""} ${locked ? "disabled" : ""} style="width:16px;height:16px;margin-top:2px;accent-color:#2f4de0;flex-shrink:0;">
				<span><b style="font-size:12.5px;color:#0f172a;">${title}</b><span style="display:block;font-size:11.5px;color:#64748b;line-height:1.35;">${text}</span></span></label>`;

		$box.html(`
			<div class="sqlv-team-access-head" style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
				<b style="font-size:14px;font-weight:700;color:#0f172a;">Team & Access</b>
				${this.canWrite(doc) ? `
					<button type="button" class="sqlv-btn-reassign" style="display:inline-flex;align-items:center;gap:5px;background:#eff6ff;color:#2563eb;border:1px solid #bfdbfe;border-radius:6px;padding:3px 10px;font-size:11.5px;font-weight:600;cursor:pointer;">
						<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>
						Reassign
					</button>
				` : ""}
			</div>
			<div class="sqlv-ta-body" style="display:flex;flex-direction:column;gap:11px;font-size:12.5px;">
				<!-- Row 1: Owner -->
				<div class="sqlv-ta-row" style="display:flex;align-items:center;">
					<span class="sqlv-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;">Owner</span>
					<div class="sqlv-ta-val" style="display:inline-flex;align-items:center;gap:7px;">
						<span style="width:22px;height:22px;border-radius:50%;background:#fce7f3;color:#db2777;font-size:10px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${esc(ownerIni)}</span>
						<b style="color:#0f172a;font-size:13px;font-weight:700;">${esc(ownerName)}</b>
					</div>
				</div>

				<!-- Row 2: Reports to -->
				<div class="sqlv-ta-row" style="display:flex;align-items:flex-start;">
					<span class="sqlv-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;">Reports to</span>
					<div class="sqlv-ta-val sqlv-ta-reports" style="color:#334155;font-size:12.5px;font-weight:500;"><span style="color:#94a3b8;">…</span></div>
				</div>

				<!-- Row 3: Sales team -->
				<div class="sqlv-ta-row sqlv-ta-row-sales" style="display:flex;align-items:flex-start;flex-wrap:wrap;">
					<span class="sqlv-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:3px;">Sales team</span>
					<div class="sqlv-ta-val sqlv-ta-sales" style="color:#334155;font-size:12.5px;font-weight:500;min-width:0;flex:1;"><span style="color:#94a3b8;">…</span></div>
					<div class="sqlv-ta-members-box sqlv-ta-sales-members-box" style="display:none;width:100%;margin-top:6px;"></div>
				</div>

				<!-- Row 4: Customer team -->
				<div class="sqlv-ta-row sqlv-ta-row-cust" style="display:flex;align-items:flex-start;flex-wrap:wrap;">
					<span class="sqlv-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:2px;">Customer team</span>
					<div class="sqlv-ta-val sqlv-ta-cust" style="display:flex;flex-direction:column;gap:4px;min-width:0;flex:1;"><span style="color:#94a3b8;">…</span></div>
					<div class="sqlv-ta-members-box sqlv-ta-cust-members-box" style="display:none;width:100%;margin-top:6px;"></div>
				</div>

				<!-- Row 5: Pre-sales -->
				<div class="sqlv-ta-row" style="display:flex;align-items:flex-start;">
					<span class="sqlv-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:2px;">Pre-sales</span>
					<div class="sqlv-ta-val sqlv-ta-presales" style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;"><span style="color:#94a3b8;">…</span></div>
				</div>

				<!-- Row 6: Visibility -->
				<div class="sqlv-ta-row sqlv-ta-row-vis" style="display:flex;align-items:flex-start;flex-wrap:wrap;gap:6px;">
					<span class="sqlv-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:5px;">Visibility</span>
					<div class="sqlv-ta-val" style="display:flex;flex-direction:column;gap:6px;min-width:0;flex:1 1 180px;max-width:100%;">
						<div class="sqlv-ta-segmented" style="display:inline-flex;align-items:center;background:#f1f5f9;border-radius:8px;padding:3px;gap:2px;width:max-content;max-width:100%;flex-wrap:wrap;box-sizing:border-box;${canManageAccess ? "" : "pointer-events:none;opacity:0.8;"}">
							${segBtn("Private")}${segBtn("Team")}${segBtn("Global")}
						</div>
						<div class="sqlv-ta-teams-wrap" style="display:${vis === "Team" ? "flex" : "none"};align-items:center;gap:6px;flex-wrap:wrap;">
							<div class="sqlv-ta-teams" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
								${teams.map(teamChip).join("")}
							</div>
							${canManageAccess ? `<button type="button" class="sqlv-ta-add-team" style="display:inline-flex;align-items:center;gap:4px;border:1.5px dashed #93c5fd;background:#fff;color:#2563eb;border-radius:999px;padding:2px 10px;font-size:11px;font-weight:600;cursor:pointer;">+ Add team</button>` : ""}
						</div>
						<div class="sqlv-ta-members-box sqlv-ta-vis-members-box" style="display:none;width:100%;margin-top:6px;"></div>
						<div class="sqlv-ta-team-find" style="display:none;max-width:240px;"></div>
						<div class="sqlv-ta-team-panel"></div>
						<span class="sqlv-ta-vis-hint" style="font-size:11px;color:#64748b;line-height:1.35;">${VIS_HINT[vis]}</span>
					</div>
				</div>

				<!-- Row 7: Shared with -->
				<div class="sqlv-ta-row" style="display:flex;align-items:flex-start;">
					<span class="sqlv-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:3px;">Shared with</span>
					<div class="sqlv-ta-val sqlv-ta-shared" style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0;">
						<span style="font-size:11px;color:#94a3b8;">Loading…</span>
					</div>
				</div>

				<!-- Row 8: Brand -->
				<div class="sqlv-ta-row" style="display:flex;align-items:flex-start;">
					<span class="sqlv-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:2px;">Brand</span>
					<div class="sqlv-ta-val sqlv-ta-brand" style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;"><span style="color:#94a3b8;">…</span></div>
				</div>
			</div>

			<!-- Footer -->
			<div class="sqlv-ta-foot" style="border-top:1px solid #f1f5f9;margin-top:14px;padding-top:12px;display:flex;align-items:center;justify-content:space-between;font-size:12px;">
				<span class="sqlv-ta-count" style="color:#94a3b8;">Counting who can see this quotation…</span>
				<a href="javascript:void(0)" class="sqlv-ta-view-list" style="color:#2563eb;font-weight:600;text-decoration:none;cursor:pointer;">View list →</a>
			</div>
			<div class="sqlv-ta-seelist" style="display:none;"></div>
		`);

		// Visibility: save Private / Team / Global and the teams
		const saveVis = (newVis, newTeams) => {
			frappe.call({
				method: API_TA + "set_sq_visibility",
				args: { name: doc.name, visibility: newVis, teams: JSON.stringify(newTeams) },
				freeze: true,
			}).then((r) => {
				const m = r.message || {};
				doc.siq_visibility = m.visibility;
				doc.siq_teams = (m.teams || []).map((t) => (typeof t === "string" ? { team: t, read: 1, write: 0, share: 0 } : t));
				if (this.state && this.state.currentDoc && this.state.currentDoc.name === doc.name) {
					this.state.currentDoc.siq_visibility = doc.siq_visibility;
					this.state.currentDoc.siq_teams = doc.siq_teams;
				}
				this.renderTeamAccess(doc);
				frappe.show_alert({ message: __("Visibility: {0}", [m.visibility]), indicator: "green" });
			});
		};

		// Search dropdown for + Add team / + Add person
		const AVC = [["#fce7f3", "#db2777"], ["#e0f2fe", "#0284c7"], ["#dcfce7", "#15803d"], ["#fef3c7", "#b45309"], ["#ede9fe", "#6d28d9"]];
		const TEAM_IC = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>';
		const inlinePicker = ($f, { kind, exclude = [], onPick }) => {
			$f.empty().show().css({ position: "relative", display: "flex", "align-items": "center", gap: "6px" });
			const $wrap = $(`<div style="flex:1;min-width:0;display:flex;align-items:center;gap:6px;height:26px;padding:0 10px;background:#fff;border:1.5px solid #2f4de0;border-radius:999px;box-shadow:0 0 0 3px rgba(47,77,224,0.12);">
				<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2.6" stroke-linecap="round" style="flex-shrink:0"><circle cx="11" cy="11" r="7"></circle><line x1="21" y1="21" x2="16.6" y2="16.6"></line></svg>
				<input type="text" placeholder="${kind === "team" ? __("Search a team…") : __("Search a person…")}" style="flex:1;min-width:0;border:none;outline:none;background:transparent;font-size:11.5px;color:#0f172a;padding:0;height:22px;box-shadow:none;">
			</div>`).appendTo($f);
			const $in = $wrap.find("input");
			const closePicker = () => {
				$f.hide().empty();
				if (kind === "team" && vis !== "Team" && (!doc.siq_teams || !doc.siq_teams.length) && !$box.find(".sqlv-ta-team-panel").children().length) {
					this.renderTeamAccess(doc);
				}
			};
			$(`<button type="button" title="${__("Close")}" style="width:20px;height:20px;border-radius:50%;border:none;background:#eff6ff;color:#2563eb;font-size:12px;line-height:1;cursor:pointer;padding:0;flex-shrink:0;">×</button>`)
				.appendTo($f).on("click", closePicker);
			const $list = $(`<div style="display:none;position:absolute;left:0;top:31px;z-index:20;width:${kind === "team" ? 240 : 290}px;max-width:calc(100vw - 32px);background:#fff;border:1px solid #e2e8f0;border-radius:10px;box-shadow:0 8px 24px rgba(15,23,42,0.12);padding:4px;max-height:260px;overflow-y:auto;box-sizing:border-box;"></div>`).appendTo($f);

			const teamRow = (t) => {
				const added = exclude.includes(t.name);
				return `<div class="sqlv-pick-it" data-v="${esc(t.name)}" data-label="${esc(t.label)}" data-off="${added ? 1 : 0}" style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:7px;cursor:${added ? "default" : "pointer"};${added ? "opacity:.55;" : ""}">
					<span style="width:22px;height:22px;border-radius:6px;background:#dbeafe;color:#1d4ed8;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${TEAM_IC}</span>
					<span style="flex:1;min-width:0;line-height:1.25;"><b style="display:block;font-size:12px;font-weight:600;color:#0f172a;">${esc(t.label)}</b><span style="display:block;font-size:10.5px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${t.lead ? __("Lead: {0}", [esc(t.lead)]) : __("No lead")}</span></span>
					${added ? `<span style="font-size:10.5px;color:#16a34a;font-weight:700;white-space:nowrap;">✓ ${__("added")}</span>`
						: `<span style="font-size:10.5px;color:#94a3b8;white-space:nowrap;">${t.members} ${t.members === 1 ? __("person") : __("people")}</span>`}
				</div>`;
			};
			const personRow = (p) => {
				const c = AVC[[...p.user].reduce((a, ch) => a + ch.charCodeAt(0), 0) % AVC.length];
				const ini = (p.full_name || p.user).split(" ").filter(Boolean).map((w) => w[0]).join("").toUpperCase().slice(0, 2);
				return `<div class="sqlv-pick-it" data-v="${esc(p.user)}" data-label="${esc(p.full_name)}" data-off="0" style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:7px;cursor:pointer;">
					<span style="width:22px;height:22px;border-radius:50%;background:${c[0]};color:${c[1]};font-size:9.5px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${esc(ini)}</span>
					<span style="flex:1;min-width:0;line-height:1.25;"><b style="display:block;font-size:12px;font-weight:600;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(p.full_name)}</b>
						<span style="display:block;font-size:10.5px;color:#1d4ed8;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc((p.teams || []).join(", ") || __("No team"))}</span>
						<span style="display:block;font-size:10.5px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(p.user)}</span></span>
					${p.role ? `<span title="${esc(p.role)}" style="font-size:10px;font-weight:600;color:#475569;background:#f1f5f9;border-radius:999px;padding:1px 7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:92px;flex-shrink:0;">${esc(p.role)}</span>` : ""}
				</div>`;
			};

			let seq = 0;
			const method = API_TA + (kind === "team" ? "search_teams_for_access" : "search_people_for_access");
			const search = frappe.utils.debounce(() => {
				const q = ($in.val() || "").trim(), my = ++seq;
				frappe.call({ method, args: { txt: q } }).then((r) => {
					if (my !== seq) return;
					const res = r.message || [];
					$list.html(res.length ? res.map(kind === "team" ? teamRow : personRow).join("")
						: `<div style="padding:9px 10px;font-size:11.5px;color:#94a3b8;">${q ? __("No {0} matches “{1}”", [kind === "team" ? __("team") : __("person"), esc(q)]) : __("Nothing to show")}</div>`).show();
				});
			}, 250);
			$list.on("mouseenter", '.sqlv-pick-it[data-off="0"]', (e) => $(e.currentTarget).css("background", "#eff6ff"))
				.on("mouseleave", ".sqlv-pick-it", (e) => $(e.currentTarget).css("background", ""))
				.on("mousedown", ".sqlv-pick-it", (e) => {
					e.preventDefault();
					const $it = $(e.currentTarget);
					if ($it.attr("data-off") === "1") return;
					$f.hide().empty();
					onPick($it.attr("data-v"), $it.attr("data-label"));
				});
			$in.on("input focus", search)
				.on("keydown", (e) => { if (e.key === "Escape") closePicker(); })
				.on("blur", () => setTimeout(() => $list.hide(), 150));
			setTimeout(() => {
				$in.focus();
				search();
			}, 50);
		};

		const showTeamMembersBox = ($container, teamName) => {
			if (!$container || !$container.length) return;
			if ($container.is(":visible") && $container.attr("data-loaded-team") === teamName) {
				$container.slideUp(150, () => $container.empty().removeAttr("data-loaded-team"));
				return;
			}
			$container.attr("data-loaded-team", teamName);
			$container.html(`
				<div style="border:1px solid #cbd5e1;background:#f8fafc;border-radius:10px;padding:10px;box-shadow:0 1px 3px rgba(0,0,0,0.05);width:100%;box-sizing:border-box;">
					<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;padding-bottom:6px;border-bottom:1px solid #e2e8f0;">
						<div style="display:flex;align-items:center;gap:6px;">
							<span style="font-size:12px;font-weight:700;color:#0f172a;">👥 ${esc(teamName)}</span>
							<span class="sqlv-mb-count" style="font-size:10.5px;background:#e2e8f0;color:#475569;border-radius:999px;padding:1px 7px;font-weight:600;">Loading…</span>
						</div>
						<button type="button" class="sqlv-mb-close" style="background:none;border:none;color:#94a3b8;font-size:16px;line-height:1;cursor:pointer;padding:0 4px;" title="${__("Close")}">×</button>
					</div>
					<div class="sqlv-mb-list" style="display:flex;flex-direction:column;gap:5px;max-height:180px;overflow-y:auto;">
						<span style="font-size:11.5px;color:#94a3b8;padding:4px 0;">${__("Loading team members…")}</span>
					</div>
				</div>
			`).slideDown(150);

			$container.find(".sqlv-mb-close").on("click", (e) => {
				e.stopPropagation();
				$container.slideUp(150, () => $container.empty().removeAttr("data-loaded-team"));
			});

			frappe.call({
				method: API_TA + "get_team_members",
				args: { team: teamName },
			}).then((r) => {
				if ($container.attr("data-loaded-team") !== teamName) return;
				const data = r.message || { count: 0, members: [] };
				const members = data.members || [];
				$container.find(".sqlv-mb-count").text(`${data.count || members.length} ${members.length === 1 ? __("member") : __("members")}`);
				if (!members.length) {
					$container.find(".sqlv-mb-list").html(`<span style="font-size:11.5px;color:#94a3b8;padding:4px 0;">${__("No members found in this team.")}</span>`);
					return;
				}
				const html = members.map((m) => {
					const ini = (m.name || m.user || "?").split(" ").filter(Boolean).map((w) => w[0]).join("").toUpperCase().slice(0, 2) || "U";
					const isLead = (m.role || "").toLowerCase().includes("lead");
					const bg = isLead ? "#dcfce7" : "#e0e7ff";
					const color = isLead ? "#15803d" : "#4338ca";
					return `
						<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 8px;background:#fff;border:1px solid #e2e8f0;border-radius:7px;">
							<div style="display:flex;align-items:center;gap:7px;min-width:0;flex:1;">
								<span style="width:22px;height:22px;border-radius:50%;background:${bg};color:${color};font-size:9.5px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${esc(ini)}</span>
								<div style="min-width:0;line-height:1.2;">
									<b style="display:block;font-size:11.5px;font-weight:600;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(m.name || m.user)}</b>
									<span style="display:block;font-size:10px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(m.designation || m.email || m.user)}</span>
								</div>
							</div>
							<span style="font-size:10px;font-weight:600;padding:2px 7px;border-radius:999px;background:${isLead ? "#dcfce7" : "#f1f5f9"};color:${isLead ? "#15803d" : "#475569"};white-space:nowrap;flex-shrink:0;">
								${esc(m.role || "Member")}
							</span>
						</div>
					`;
				}).join("");
				$container.find(".sqlv-mb-list").html(html);
			});
		};

		const openTeamPanel = (teamName) => {
			const cur = teams.find((x) => x.team === teamName) || { team: teamName, read: 1, write: 0, share: 0 };
			$box.find(".sqlv-ta-team-panel").html(`<div style="margin-top:8px;border:1.5px solid #2f4de0;background:#f8fafc;border-radius:12px;padding:12px;box-sizing:border-box;">
				<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
					<b style="font-size:13px;color:#0f172a;">${__("Set access for {0}", [esc(teamName)])}</b>
					<span style="font-size:11px;background:#dbeafe;color:#1d4ed8;border-radius:999px;padding:2px 8px;font-weight:600;">${__("Team")}</span>
				</div>
				<div style="font-size:11.5px;color:#64748b;margin-bottom:10px;">${__("Tick what members of {0} can do on this quotation. Their role can still limit it.", [esc(teamName)])}</div>

				<!-- Team members preview inside panel -->
				<div class="sqlv-tp-members" style="margin-bottom:10px;background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;">
					<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;">
						<span style="font-size:11px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:.04em;">${__("Team Members")}</span>
						<span class="sqlv-tp-members-count" style="font-size:10.5px;color:#64748b;">Loading…</span>
					</div>
					<div class="sqlv-tp-members-list" style="display:flex;flex-direction:column;gap:4px;max-height:120px;overflow-y:auto;font-size:11.5px;color:#64748b;">
						${__("Loading…")}
					</div>
				</div>

				<div style="display:flex;flex-direction:column;gap:6px;">
					${opt("view", "View · always", "See it in lists and reports: name, supplier, status, amount", true, true)}
					${opt("read", "Read · always", "Open full details: items, prices, notes, files, history", true, true)}
					${opt("write", "Edit", "Change items, prices, terms, validity; add notes and files", !!cur.write, false)}
					${opt("share", "Share", "Share this quotation with other people or teams", !!cur.share, false)}
				</div>
				<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;">
					<button type="button" class="sqlv-tp-cancel" style="border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:8px;padding:6px 14px;font-size:12px;font-weight:600;cursor:pointer;">${__("Cancel")}</button>
					<button type="button" class="sqlv-tp-save" data-team="${esc(teamName)}" style="background:#2f4de0;color:#fff;border:none;border-radius:8px;padding:6px 16px;font-size:12px;font-weight:600;cursor:pointer;">${__("Save Permissions")}</button>
				</div>
			</div>`);

			frappe.call({
				method: API_TA + "get_team_members",
				args: { team: teamName },
			}).then((r) => {
				const data = r.message || { count: 0, members: [] };
				const members = data.members || [];
				const $p = $box.find(".sqlv-ta-team-panel");
				$p.find(".sqlv-tp-members-count").text(`${members.length} ${members.length === 1 ? __("person") : __("people")}`);
				if (!members.length) {
					$p.find(".sqlv-tp-members-list").html(`<span style="color:#94a3b8;">${__("No members assigned to this team")}</span>`);
					return;
				}
				$p.find(".sqlv-tp-members-list").html(members.map((m) => {
					const isLead = (m.role || "").toLowerCase().includes("lead");
					return `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:2px 0;">
						<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"><b style="color:#0f172a;">${esc(m.name || m.user)}</b>${m.designation ? ` <span style="color:#64748b;">(${esc(m.designation)})</span>` : ""}</span>
						<span style="font-size:9.5px;padding:1px 6px;border-radius:999px;background:${isLead ? "#dcfce7" : "#f1f5f9"};color:${isLead ? "#15803d" : "#64748b"};font-weight:600;flex-shrink:0;">${esc(m.role || "Member")}</span>
					</div>`;
				}).join(""));
			});
		};

		$box.off("change.sqlvtpopt").on("change.sqlvtpopt", ".sqlv-ta-team-panel .sqlv-sp-opt input", (e) => {
			const on = e.currentTarget.checked;
			$(e.currentTarget).closest(".sqlv-sp-opt").css({ background: on ? "#eef2ff" : "#fff", "border-color": on ? "#c7d2fe" : "#e2e8f0" });
		});

		$box.off("click.sqlvtpcancel").on("click.sqlvtpcancel", ".sqlv-tp-cancel", () => {
			$box.find(".sqlv-ta-team-panel").empty();
			$box.find(".sqlv-ta-team-find").hide().empty();
			if (vis !== "Team" && (!doc.siq_teams || !doc.siq_teams.length)) {
				this.renderTeamAccess(doc);
			}
		});

		$box.off("click.sqlvtpsave").on("click.sqlvtpsave", ".sqlv-tp-save", (e) => {
			const tName = $(e.currentTarget).attr("data-team");
			const w = $box.find('.sqlv-ta-team-panel input[data-k="write"]').is(":checked") ? 1 : 0;
			const s = $box.find('.sqlv-ta-team-panel input[data-k="share"]').is(":checked") ? 1 : 0;

			const existing = teams.find((x) => x.team === tName);
			if (existing) {
				existing.read = 1;
				existing.write = w;
				existing.share = s;
			} else {
				teams.push({ team: tName, read: 1, write: w, share: s });
			}
			$box.find(".sqlv-ta-team-panel").empty();
			saveVis("Team", teams);
		});

		$box.off("click.sqlvteamchip").on("click.sqlvteamchip", ".sqlv-ta-team-chip", (e) => {
			if (!canManageAccess) return;
			if ($(e.target).closest(".sqlv-ta-team-x, .sqlv-ta-team-eye").length) return;
			const t = $(e.currentTarget).attr("data-team");
			openTeamPanel(t);
		});

		$box.off("click.sqlvteameye").on("click.sqlvteameye", ".sqlv-ta-team-eye", (e) => {
			e.stopPropagation();
			const t = $(e.currentTarget).attr("data-team") || $(e.currentTarget).closest(".sqlv-ta-team-chip").attr("data-team");
			showTeamMembersBox($box.find(".sqlv-ta-vis-members-box"), t);
		});

		const pickTeam = (cb) => inlinePicker($box.find(".sqlv-ta-team-find"), { kind: "team", exclude: teams.map((x) => x.team), onPick: cb });

		$box.find(".sqlv-ta-seg-btn").on("click", (e) => {
			if (!canManageAccess) return;
			const v = $(e.currentTarget).attr("data-vis");
			if (v === vis) {
				if (v === "Team") {
					pickTeam((t) => {
						let existing = teams.find((x) => x.team === t);
						if (!existing) {
							existing = { team: t, read: 1, write: 0, share: 0 };
							teams.push(existing);
						}
						openTeamPanel(t);
					});
				}
				return;
			}
			if (v === "Team") {
				if (!teams.length) {
					$box.find(".sqlv-ta-teams-wrap").show();
					$box.find(".sqlv-ta-seg-btn").removeClass("active").css({ background: "transparent", color: "#64748b", border: "1px solid transparent", "font-weight": "500" });
					$(e.currentTarget).addClass("active").css({ background: "#fff", color: "#1e40af", border: "1px solid #e2e8f0", "box-shadow": "0 1px 2px rgba(0,0,0,0.05)", "font-weight": "600" });
					$box.find(".sqlv-ta-vis-hint").text(VIS_HINT["Team"]);
					pickTeam((t) => {
						let existing = teams.find((x) => x.team === t);
						if (!existing) {
							existing = { team: t, read: 1, write: 0, share: 0 };
							teams.push(existing);
						}
						openTeamPanel(t);
					});
					return;
				}
				saveVis("Team", teams);
				return;
			}
			if (v === "Global") {
				frappe.confirm(__("Make this quotation <b>Global</b>? Everyone whose role allows Supplier Quotation will see it."), () => saveVis("Global", teams));
				return;
			}
			saveVis(v, teams);
		});

		$box.off("click.sqlvaddteam").on("click.sqlvaddteam", ".sqlv-ta-add-team", () => {
			if (!canManageAccess) return;
			pickTeam((t) => {
				let existing = teams.find((x) => x.team === t);
				if (!existing) {
					existing = { team: t, read: 1, write: 0, share: 0 };
					teams.push(existing);
				}
				openTeamPanel(t);
			});
		});

		$box.off("click.sqlvteamx").on("click.sqlvteamx", ".sqlv-ta-team-x", (e) => {
			if (!canManageAccess) return;
			e.stopPropagation();
			const tName = $(e.currentTarget).closest(".sqlv-ta-team-chip").attr("data-team");
			const left = teams.filter((x) => x.team !== tName);
			if (!left.length) { frappe.msgprint(__("Team needs at least one team. Choose Private or Global instead.")); return; }
			$box.find(".sqlv-ta-team-panel").empty();
			saveVis("Team", left);
		});

		$box.find(".sqlv-btn-reassign").on("click", () => {
			this.openReassignModal(doc);
		});

		// Shared with: real shares, inline add / change
		const $shared = $box.find(".sqlv-ta-shared");
		$box.find(".sqlv-ta-body").after('<div class="sqlv-ta-share-panel"></div>');
		const $panel = $box.find(".sqlv-ta-share-panel");
		let shares = [];
		const canTxt = (s) => ["View", "Read"].concat(s.write ? ["Edit"] : [], s.share ? ["Share"] : []).join(", ") + (flt(s.credit) ? ` · ${flt(s.credit)}%` : "");
		const drawShares = (list) => {
			shares = list || [];
			$shared.html(`${shares.filter((s) => !s.presales).map((s) => `<span class="sqlv-ta-share-chip" data-user="${esc(s.user)}" title="${esc(s.user)} · ${canManageAccess ? "click to change" : "shared user"}" style="display:inline-flex;align-items:center;gap:5px;background:#fef3c7;color:#b45309;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:${canManageAccess ? "pointer" : "default"};">${esc(s.name)} · ${canTxt(s)}${canManageAccess ? `<button type="button" class="sqlv-ta-share-x" title="Stop sharing" style="width:14px;height:14px;border-radius:50%;background:#fde68a;color:#b45309;display:inline-flex;align-items:center;justify-content:center;font-size:11px;line-height:1;border:none;cursor:pointer;padding:0;">×</button>` : ""}</span>`).join("")}
				${canManageAccess ? `<button type="button" class="sqlv-ta-btn-add-person" style="display:inline-flex;align-items:center;gap:4px;border:1.5px dashed #93c5fd;background:#fff;color:#2563eb;border-radius:999px;padding:2px 10px;font-size:11px;font-weight:600;cursor:pointer;">+ Add person</button>
				<div class="sqlv-ta-share-find" style="display:none;width:100%;"></div>` : ""}`);
			const ps = shares.filter((s) => s.presales);
			$box.find(".sqlv-ta-presales").html(ps.length ? ps.map((s) => `<span class="sqlv-ta-share-chip" data-user="${esc(s.user)}" title="${esc(s.role || "")} · ${canManageAccess ? "click to change" : "pre-sales user"}" style="display:inline-flex;align-items:center;gap:6px;background:#f3e8ff;color:#7c3aed;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:${canManageAccess ? "pointer" : "default"};">${esc(s.name)} · ${canTxt(s)}${canManageAccess ? `<button type="button" class="sqlv-ta-share-x" title="Stop sharing" style="width:14px;height:14px;border-radius:50%;background:#e9d5ff;color:#7c3aed;display:inline-flex;align-items:center;justify-content:center;font-size:11px;line-height:1;border:none;cursor:pointer;padding:0;">×</button>` : ""}</span>`).join("") : '<span style="color:#94a3b8;">—</span>');
		};
		const openPanel = (user, label) => {
			const cur = shares.find((s) => s.user === user);
			const nm = cur ? cur.name : (label || frappe.user.full_name(user) || user);
			$panel.html(`<div style="margin-top:12px;border:1.5px solid #2f4de0;border-radius:12px;padding:12px;">
				<b style="font-size:13px;color:#0f172a;">${cur ? __("Change access for {0}", [esc(nm)]) : __("Share with {0}", [esc(nm)])}</b>
				<div style="font-size:11.5px;color:#64748b;margin:2px 0 10px;">${__("Tick what {0} can do on this quotation. Their role can still limit it.", [esc(nm)])}</div>
				<div style="display:flex;flex-direction:column;gap:6px;">
					${opt("view", "View · always", "See it in lists and reports: name, supplier, status, amount", true, true)}
					${opt("read", "Read · always", "Open full details: items, prices, notes, files, history", true, true)}
					${opt("write", "Edit", "Change items, prices, terms, validity; add notes and files", cur ? !!cur.write : false, false)}
					${opt("share", "Share", "Share this quotation with other people or teams", cur ? !!cur.share : false, false)}
					<div style="display:flex;align-items:center;gap:10px;padding:9px 11px;border:1px solid #e2e8f0;border-radius:9px;">
						<span style="flex:1;min-width:0;"><b style="font-size:12.5px;color:#0f172a;">${__("Sales team credit")}</b><span style="display:block;font-size:11.5px;color:#64748b;line-height:1.35;">${__("Their share of this quotation. It comes from the owner's share. 0 = access only.")}</span></span>
						<input type="number" class="sqlv-sp-pct" min="0" max="100" step="5" value="${cur ? flt(cur.credit) : 50}" style="width:64px;height:30px;border:1px solid #cbd5e1;border-radius:7px;padding:0 6px;font-size:13px;text-align:right;"><b style="font-size:12.5px;color:#334155;">%</b>
					</div>
				</div>
				<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">
					<button type="button" class="sqlv-sp-cancel" style="border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:8px;padding:6px 14px;font-size:12.5px;font-weight:600;cursor:pointer;">${__("Cancel")}</button>
					<button type="button" class="sqlv-sp-save" data-user="${esc(user)}" style="background:#2f4de0;color:#fff;border:none;border-radius:8px;padding:6px 16px;font-size:12.5px;font-weight:600;cursor:pointer;">${cur ? __("Save") : __("Share")}</button>
				</div></div>`);
		};

		$shared.on("click", ".sqlv-ta-btn-add-person", () => {
			if (!canManageAccess) return;
			inlinePicker($shared.find(".sqlv-ta-share-find"), { kind: "person", onPick: (u, label) => openPanel(u, label) });
		});

		$box.off("click.sqlvchip").on("click.sqlvchip", ".sqlv-ta-share-chip", (e) => {
			if (!canManageAccess) return;
			if ($(e.target).closest(".sqlv-ta-share-x").length) return;
			openPanel($(e.currentTarget).attr("data-user"));
		});
		$box.off("click.sqlvx").on("click.sqlvx", ".sqlv-ta-share-x", (e) => {
			if (!canManageAccess) return;
			e.stopPropagation();
			const user = $(e.currentTarget).closest(".sqlv-ta-share-chip").attr("data-user");
			frappe.call({ method: API_TA + "unshare_sq", args: { name: doc.name, user } }).then((r) => {
				$panel.empty();
				drawShares(r.message);
				frappe.show_alert({ message: __("Removed"), indicator: "orange" });
			});
		});
		$panel.on("change", ".sqlv-sp-opt input", (e) => {
			const on = e.currentTarget.checked;
			$(e.currentTarget).closest(".sqlv-sp-opt").css({ background: on ? "#eef2ff" : "#fff", "border-color": on ? "#c7d2fe" : "#e2e8f0" });
		});
		$panel.on("click", ".sqlv-sp-cancel", () => {
			$panel.empty();
			$shared.find(".sqlv-ta-share-find").hide().empty();
		});
		$panel.on("click", ".sqlv-sp-save", (e) => {
			const user = $(e.currentTarget).attr("data-user");
			const k = (key) => ($panel.find(`input[data-k="${key}"]`).is(":checked") ? 1 : 0);
			frappe.call({ method: API_TA + "share_sq", args: { name: doc.name, user, write: k("write"), share: k("share"), credit: $panel.find(".sqlv-sp-pct").val() || 0 } })
				.then((r) => {
					$panel.empty();
					drawShares(r.message);
					frappe.show_alert({ message: __("Saved"), indicator: "green" });
				});
		});
		frappe.call({ method: API_TA + "get_sq_shares", args: { name: doc.name } }).then((r) => drawShares(r.message));

		// Reports to, Sales team, Customer team, Brand: real data
		const dash = '<span style="color:#94a3b8;">—</span>';
		frappe.call({ method: API_TA + "get_team_access", args: { name: doc.name } }).then((r) => {
			const m = r.message || {};
			$box.find(".sqlv-ta-reports").html((m.reports_to || []).length ? m.reports_to.map((n) => esc(n)).join(" → ") : dash);

			// Sales team row: owner's team with member preview + credit split
			const ownerTeams = m.owner_teams || [];
			if (ownerTeams.length) {
				const badges = ownerTeams.map((t) => `
					<span class="sqlv-ta-sales-team-btn" data-team="${esc(t.name)}" title="${__("Click to view members of {0}", [esc(t.label || t.name)])}" style="display:inline-flex;align-items:center;gap:5px;background:#e0f2fe;color:#0369a1;border:1px solid #bae6fd;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:pointer;">
						<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
						${esc(t.label || t.name)}
						<span style="display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;border-radius:50%;background:#bae6fd;color:#0284c7;font-size:10px;">
							<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
						</span>
					</span>
				`).join("");
				const splitInfo = (m.sales_team || []).length ? `<span style="color:#64748b;font-size:11.5px;margin-left:4px;">(${m.sales_team.map((s) => `${esc(s.name)} ${flt(s.pct)}%`).join(", ")})</span>` : "";
				$box.find(".sqlv-ta-sales").html(`<div style="display:inline-flex;align-items:center;flex-wrap:wrap;gap:4px;">${badges}${splitInfo}</div>`);
			} else if ((m.sales_team || []).length) {
				$box.find(".sqlv-ta-sales").html(m.sales_team.map((s) => `${esc(s.name)} ${flt(s.pct)}%`).join(" · "));
			} else {
				$box.find(".sqlv-ta-sales").html(dash);
			}

			// Customer team row
			const custTeams = m.customer_teams || [];
			if (custTeams.length) {
				const custBadges = custTeams.map((t) => `
					<span class="sqlv-ta-cust-team-btn" data-team="${esc(t)}" title="${__("Click to view members of {0}", [esc(t)])}" style="display:inline-flex;align-items:center;gap:5px;background:#d1fae5;color:#047857;border:1px solid #a7f3d0;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:pointer;">
						<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
						${esc(t)}
						<span style="display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;border-radius:50%;background:#a7f3d0;color:#047857;font-size:10px;">
							<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
						</span>
					</span>
				`).join("");
				$box.find(".sqlv-ta-cust").html(`<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">${custBadges}</div><span style="font-size:11px;color:#64748b;line-height:1.35;">${__("Teams set on this customer")}</span>`);
			} else {
				$box.find(".sqlv-ta-cust").html(dash);
			}

			$box.find(".sqlv-ta-brand").html((m.brands || []).length
				? m.brands.map((b) => `<span style="background:#ffedd5;color:#c2410c;border-radius:6px;padding:2px 8px;font-size:11px;font-weight:700;">${esc(b.brand)}</span>${b.head ? `<span style="color:#64748b;font-size:12px;">head: <b style="color:#0f172a;font-weight:700;">${esc(b.head)}</b></span>` : ""}`).join("")
				: dash);
		});

		$box.off("click.sqlvsalesview").on("click.sqlvsalesview", ".sqlv-ta-sales-team-btn", (e) => {
			const teamName = $(e.currentTarget).attr("data-team");
			showTeamMembersBox($box.find(".sqlv-ta-sales-members-box"), teamName);
		});
		$box.off("click.sqlvcustview").on("click.sqlvcustview", ".sqlv-ta-cust-team-btn", (e) => {
			const teamName = $(e.currentTarget).attr("data-team");
			showTeamMembersBox($box.find(".sqlv-ta-cust-members-box"), teamName);
		});

		// Footer: who can see this quotation
		let seeData = null;
		const WHY = { "Own record": __("Owner"), "Their people": __("Manager"), "Team": __("Team"), "Global or shared": __("Global / shared"), "System Manager": __("Admin"), "Access engine": __("Role") };
		const WHY_C = { "Own record": ["#fce7f3", "#db2777"], "Their people": ["#e0e7ff", "#3730a3"], "Team": ["#dbeafe", "#1d4ed8"], "Global or shared": ["#dcfce7", "#15803d"], "System Manager": ["#fee2e2", "#b91c1c"] };
		const drawSeeList = () => {
			const cols = "display:grid;grid-template-columns:minmax(0,1fr) 92px 70px;gap:6px;";
			$box.find(".sqlv-ta-seelist").html(`<div style="margin-top:10px;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
				<div style="${cols}padding:7px 10px;background:#f8fafc;font-size:10.5px;font-weight:700;color:#64748b;letter-spacing:.04em;text-transform:uppercase;"><span>${__("Person")}</span><span>${__("Why")}</span><span style="text-align:right;">${__("Can")}</span></div>
				<div style="max-height:260px;overflow-y:auto;">${(seeData.people || []).map((p) => {
				const c = WHY_C[p.why] || ["#f1f5f9", "#475569"];
				return `<div style="${cols}align-items:center;padding:6px 10px;border-top:1px solid #f1f5f9;font-size:12px;">
						<span style="min-width:0;line-height:1.25;"><b style="display:block;font-weight:600;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(p.name)}</b><span style="display:block;font-size:10.5px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${esc(p.detail)}">${esc(p.detail || p.user)}</span></span>
						<span><span style="background:${c[0]};color:${c[1]};border-radius:999px;padding:1px 8px;font-size:10.5px;font-weight:600;white-space:nowrap;">${esc(WHY[p.why] || p.why)}</span></span>
						<span style="text-align:right;font-size:11px;color:#334155;">${esc(p.can || __("View"))}</span></div>`;
			}).join("")}</div></div>`);
		};
		frappe.call({ method: API_TA + "get_who_can_see", args: { name: doc.name } }).then((r) => {
			seeData = r.message || { count: 0, people: [] };
			$box.find(".sqlv-ta-count").css("color", "#475569").html(`<b style="color:#0f172a;font-weight:700;">${seeData.count} ${seeData.count === 1 ? __("person") : __("people")}</b> ${__("can see this quotation")}`);
		});
		$box.find(".sqlv-ta-view-list").on("click", (e) => {
			e.preventDefault();
			if (!seeData) return;
			const $l = $box.find(".sqlv-ta-seelist"), $a = $(e.currentTarget);
			if ($l.is(":visible")) { $l.hide(); $a.text(__("View list →")); return; }
			drawSeeList(); $l.show(); $a.text(__("Hide ↑"));
		});
	}

	openReassignModal(doc) {
		const esc = frappe.utils.escape_html;
		const docId = doc.name || "";
		const supplier = doc.supplier_name || doc.supplier || "";
		const items = doc.items || [];
		const brand = (items && items.find((x) => x.brand && x.brand !== "—") && items.find((x) => x.brand && x.brand !== "—").brand) || (items && items[0] && items[0].brand && items[0].brand !== "—" ? items[0].brand : "") || "";
		const subject = (doc.custom_subject || doc.subject || (doc.title && doc.title !== doc.supplier_name ? doc.title : "") || "").trim();
		const ownerUid = doc.owner || "";
		let currentOwner = doc.owner_name || (ownerUid ? this.userFullName(ownerUid) : null) || doc._owner_full_name || ownerUid || "";
		if (currentOwner === "You" || currentOwner === __("You")) {
			currentOwner = doc._owner_full_name
				|| doc.owner_name
				|| (frappe.boot && frappe.boot.user && (frappe.boot.user.fullname || frappe.boot.user.full_name))
				|| (typeof frappe.user_info === "function" && frappe.user_info(ownerUid) && frappe.user_info(ownerUid).fullname)
				|| (ownerUid === "Administrator" ? "Administrator" : ownerUid)
				|| "";
		}

		$(".sqlv-reassign-ov").remove();

		const $ov = $(`
			<div class="sqlv-ov sqlv-reassign-ov" style="position:fixed;inset:0;z-index:2000;background:rgba(15,23,42,0.48);backdrop-filter:blur(2px);display:flex;align-items:center;justify-content:center;padding:16px;overflow-y:auto;">
				<div class="sqlv-reassign-dialog" style="background:#fff;width:540px;max-width:100%;border-radius:14px;box-shadow:0 20px 40px rgba(15,23,42,0.2);padding:24px;position:relative;animation:sqlvFadeIn 0.2s ease-out;box-sizing:border-box;">
					<!-- Header -->
					<div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:18px;">
						<div>
							<h3 style="font-size:17.5px;font-weight:700;color:#0f172a;margin:0 0 4px;">Reassign ${esc(docId)}</h3>
							<div style="font-size:12.5px;color:#64748b;font-weight:500;">
								${[esc(supplier), esc(brand), esc(subject)].filter(Boolean).join(" · ")}
							</div>
						</div>
						<button type="button" class="sqlv-reassign-close" style="width:28px;height:28px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;color:#64748b;display:flex;align-items:center;justify-content:center;font-size:16px;cursor:pointer;padding:0;transition:all 0.15s;" title="Close">
							<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
						</button>
					</div>

					<!-- From -> To Row -->
					<div style="display:grid;grid-template-columns:1fr 24px 1.25fr;align-items:center;gap:8px;margin-bottom:12px;">
						<div>
							<label style="display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:6px;">From</label>
							<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:9px 12px;display:flex;align-items:center;gap:6px;min-height:40px;box-sizing:border-box;min-width:0;overflow:hidden;">
								<b style="font-size:13px;color:#0f172a;white-space:nowrap;">${esc(currentOwner)}</b>
								<span style="font-size:11.5px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(ownerUid)}</span>
							</div>
						</div>
						<div style="text-align:center;padding-top:20px;color:#94a3b8;font-size:16px;font-weight:600;">→</div>
						<div>
							<label style="display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:6px;">To</label>
							<div class="sqlv-reassign-to-wrap"></div>
						</div>
					</div>

					<!-- New Team Row -->
					<div style="display:flex;align-items:center;gap:8px;font-size:12.5px;margin-bottom:16px;">
						<span style="color:#64748b;">New team</span>
						<span id="sqlv-reassign-team-chip" style="background:#eff6ff;color:#2563eb;font-weight:700;font-size:12px;padding:2px 10px;border-radius:999px;">—</span>
						<span style="color:#64748b;">from the new owner</span>
					</div>

					<!-- Keep Access Notice Box -->
					<div style="background:#fffdf0;border:1px solid #fef08a;border-radius:10px;padding:12px 14px;display:flex;align-items:flex-start;gap:10px;margin-bottom:16px;">
						<input type="checkbox" id="sqlv-reassign-keep-chk" checked style="width:16px;height:16px;accent-color:#2563eb;cursor:pointer;margin-top:2px;">
						<label for="sqlv-reassign-keep-chk" style="margin:0;cursor:pointer;">
							<b style="display:block;font-size:13px;color:#78350f;font-weight:700;">Keep ${esc(currentOwner)}'s access</b>
							<span style="display:block;font-size:11.5px;color:#92400e;margin-top:2px;line-height:1.35;">Only for this quotation. They'll be added under "Shared with".</span>
						</label>
					</div>

					<!-- Reason Row -->
					<div style="margin-bottom:16px;">
						<label style="display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:6px;">Reason</label>
						<div style="position:relative;">
							<select id="sqlv-reassign-reason-select" style="width:100%;height:38px;border:1px solid #cbd5e1;border-radius:8px;padding:0 30px 0 12px;font-size:13px;color:#0f172a;background:#fff;appearance:none;cursor:pointer;outline:none;">
								<option value="Territory change" selected>Territory change</option>
								<option value="Workload rebalancing">Workload rebalancing</option>
								<option value="Leave of absence">Leave of absence</option>
								<option value="Account reassignment">Account reassignment</option>
								<option value="Escalation">Escalation</option>
								<option value="Other">Other</option>
							</select>
							<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="position:absolute;right:12px;top:13px;pointer-events:none;"><polyline points="6 9 12 15 18 9"></polyline></svg>
						</div>
					</div>

					<!-- Access Impact: 2 Cards -->
					<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:20px;">
						<!-- Gets Access -->
						<div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:12px 14px;">
							<div style="font-size:11px;font-weight:700;color:#15803d;letter-spacing:0.5px;text-transform:uppercase;margin-bottom:8px;">GETS ACCESS</div>
							<div id="sqlv-gets-access-list" style="display:flex;flex-direction:column;gap:5px;font-size:12.5px;color:#166534;font-weight:500;">
								<span style="color:#64748b">Pick a person</span>
							</div>
						</div>

						<!-- Loses Access -->
						<div style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:12px 14px;">
							<div style="font-size:11px;font-weight:700;color:#b91c1c;letter-spacing:0.5px;text-transform:uppercase;margin-bottom:8px;">LOSES ACCESS</div>
							<div id="sqlv-loses-access-val" style="font-size:12.5px;color:#64748b;">
								Nobody
							</div>
						</div>
					</div>

					<!-- Footer Actions -->
					<div style="border-top:1px solid #f1f5f9;padding-top:16px;display:flex;align-items:center;justify-content:flex-end;gap:10px;">
						<button type="button" class="sqlv-reassign-cancel-btn" style="border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:8px;padding:8px 18px;font-size:13px;font-weight:600;cursor:pointer;">Cancel</button>
						<button type="button" class="sqlv-reassign-submit-btn" style="background:#2563eb;color:#fff;border:none;border-radius:8px;padding:8px 22px;font-size:13px;font-weight:600;cursor:pointer;box-shadow:0 1px 2px rgba(37,99,235,0.2);">Reassign</button>
					</div>
				</div>
			</div>
		`).appendTo("body");

		const close = () => {
			$ov.remove();
			$(document).off("keydown.sqlvreassign");
		};

		// Event listeners inside modal
		$ov.find(".sqlv-reassign-close, .sqlv-reassign-cancel-btn").on("click", close);
		$ov.on("click", (e) => {
			if ($(e.target).hasClass("sqlv-reassign-ov")) close();
		});
		$(document).off("keydown.sqlvreassign").on("keydown.sqlvreassign", (e) => {
			if (e.key === "Escape") close();
		});

		// Live: pick a person, preview access, save
		const API = "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.";
		const keep = () => $ov.find("#sqlv-reassign-keep-chk").is(":checked");
		const loadPreview = () => {
			const to = toCtl.get_value();
			if (!to) {
				$ov.find("#sqlv-reassign-team-chip").text("—");
				$ov.find("#sqlv-gets-access-list").html(`<span style="color:#64748b">${__("Pick a person")}</span>`);
				$ov.find("#sqlv-loses-access-val").text(__("Nobody"));
				return;
			}
			frappe.call({ method: API + "preview_reassign", args: { name: doc.name, to_user: to, keep_access: keep() ? 1 : 0 } }).then((r) => {
				if (toCtl.get_value() !== to) return;
				const p = r.message || {};
				$ov.find("#sqlv-reassign-team-chip").text((p.teams || []).join(", ") || __("No team"));
				$ov.find("#sqlv-gets-access-list").html((p.gets || []).length
					? p.gets.map((n) => `<div class="sqlv-ga-item">✓ ${esc(n)}</div>`).join("")
					: `<span style="color:#64748b">${__("Nobody new")}</span>`);
				$ov.find("#sqlv-loses-access-val").html((p.loses || []).length
					? p.loses.map((n) => `<div style="color:#b91c1c;font-weight:600">✕ ${esc(n)}</div>`).join("")
					: __("Nobody"));
			});
		};
		const toCtl = frappe.ui.form.make_control({
			parent: $ov.find(".sqlv-reassign-to-wrap"),
			df: {
				fieldtype: "Link", fieldname: "to_user", options: "User", placeholder: __("Search a person…"),
				get_query: () => ({ filters: { enabled: 1, user_type: "System User" } }),
				change: () => loadPreview(),
			},
			render_input: true,
		});
		if (toCtl && toCtl.refresh) toCtl.refresh();
		$ov.find("#sqlv-reassign-keep-chk").on("change", loadPreview);

		$ov.find(".sqlv-reassign-submit-btn").on("click", () => {
			const to = toCtl.get_value();
			if (!to) { frappe.show_alert({ message: __("Pick a person"), indicator: "orange" }); return; }
			const $btn = $ov.find(".sqlv-reassign-submit-btn").prop("disabled", true).text(__("Reassigning…"));
			frappe.call({
				method: API + "reassign_sq",
				args: { name: doc.name, to_user: to, keep_access: keep() ? 1 : 0, reason: $ov.find("#sqlv-reassign-reason-select").val() },
			}).then((r) => {
				const m = r.message || {};
				doc.owner = m.owner;
				doc.owner_name = m.owner_name;
				if (this.state && this.state.currentDoc && this.state.currentDoc.name === doc.name) {
					this.state.currentDoc.owner = m.owner;
					this.state.currentDoc.owner_name = m.owner_name;
				}
				$("#sqlv-detail-owner").text(m.owner_name);
				this.renderTeamAccess(doc);
				close();
				frappe.show_alert({ message: __("Reassigned to {0}", [m.owner_name]), indicator: "green" });
			}).catch(() => { }).then(() => $btn.prop("disabled", false).text(__("Reassign")));
		});
	}
}
