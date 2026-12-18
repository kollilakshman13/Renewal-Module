
frappe.pages['renewal-insights'].on_page_load = function (wrapper) {
	new renewalinsightspage(wrapper);
};

frappe.pages['renewal-insights'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "renewal-insights");
	ensurerenewalinsightsAssets();
	bindrenewalinsightsModalCloseHandlers();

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
			if (!frappe.renewal_insights_page || frappe.renewal_insights_page.wrapper !== pageWrapper) {
				frappe.renewal_insights_page = new renewalinsightspage(pageWrapper);
			}
			frappe.renewal_insights_page.render();
		});
	});
};

function ensurerenewalinsightsAssets() {
	if (!document.querySelector('link[data-renewal-insights-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
		link.setAttribute("data-renewal-insights-fonts", "1");
		document.head.appendChild(link);
	}

	if (!document.querySelector('link[data-renewal-insights-tabler-icons="1"]')) {
		const tabler = document.createElement("link");
		tabler.rel = "stylesheet";
		tabler.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css";
		tabler.setAttribute("data-renewal-insights-tabler-icons", "1");
		document.head.appendChild(tabler);
	}
}

let renewalinsightsModalCloseHandlersBound = false;

/**
 * Attaches global click and keyboard (Escape) handlers to close any open
 * Bootstrap modals or Frappe msgprint dialogs that appear on this page.
 * Guards against double-binding with the `renewalinsightsModalCloseHandlersBound` flag.
 */
function bindrenewalinsightsModalCloseHandlers() {
	if (renewalinsightsModalCloseHandlersBound) return;
	renewalinsightsModalCloseHandlersBound = true;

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
		.off("click.renewalinsightsModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']")
		.on("click.renewalinsightsModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']", function (e) {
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

class renewalinsightspage {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: "",
			single_column: true,
		});
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) {
				setTimeout(waitForContent, 50);
				return;
			}
			$content.empty().append(frappe.render_template("renewal_insights", {}));
			this.$content = $content;
			this.setActiveSidebar();
			this.initReport();
		};
		waitForContent();
	}

	setActiveSidebar() {
		const route = frappe.get_route();
		const baseRoute = route[0]; // "renewal-insights"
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

		initReport() {
		this.state = { page: 1, page_length: 50, total: 0 };
		this.makeFilters();
		this._lastFilterSig = JSON.stringify(this.getFilterValues());
		this.bindPager();
		this.fetchData();
	}

	setupSearchMultiselect({ btn, panel, allLabel, fetchFn, onChange }) {
		let selected = [];
		let selectedLabels = {};
		let debounceTimer = null;

		panel.innerHTML = `
			<div class="omd-ms-search-wrap"><input type="text" class="omd-ms-search" placeholder="Type to search..."></div>
			<div class="omd-ms-list"><div style="padding:8px;color:var(--ri-sub);font-size:11.5px;">Type to search...</div></div>
		`;
		const labelEl = btn.querySelector(".omd-multiselect-label");
		const searchInput = panel.querySelector(".omd-ms-search");
		const listEl = panel.querySelector(".omd-ms-list");

		const updateLabel = () => {
			if (!selected.length) {
				labelEl.textContent = allLabel;
				return;
			}
			if (selected.length === 1) {
				labelEl.textContent = selectedLabels[selected[0]] || selected[0];
				return;
			}
			labelEl.textContent = `${selected.length} selected`;
		};

		const renderList = (items) => {
			listEl.innerHTML = items.length
				? items
						.map(
							(it) => `
					<label class="omd-ms-item">
						<input type="checkbox" value="${frappe.utils.escape_html(it.value)}" ${
								selected.includes(it.value) ? "checked" : ""
							}>
						<span>
							<div class="omd-ms-cust-name">${frappe.utils.escape_html(it.label)}</div>
							${
								it.sales_person || it.territory || it.industry
									? `
							<div class="omd-ms-cust-meta">
								${it.sales_person ? `<span>${frappe.utils.escape_html(it.sales_person)}</span>` : ""}
								${it.territory ? `<span>${frappe.utils.escape_html(it.territory)}</span>` : ""}
							</div>`
									: ""
							}
						</span>
					</label>
				`
						)
						.join("")
				: `<div style="padding:8px;color:var(--ri-sub);font-size:11.5px;">No matches</div>`;

			listEl.querySelectorAll("input[type=checkbox]").forEach((cb) => {
				cb.addEventListener("change", () => {
					if (cb.checked) {
						if (!selected.includes(cb.value)) selected.push(cb.value);
						const nameEl = cb.nextElementSibling.querySelector(".omd-ms-cust-name");
						selectedLabels[cb.value] = nameEl ? nameEl.textContent : cb.nextElementSibling.textContent;
					} else {
						selected = selected.filter((v) => v !== cb.value);
					}
					updateLabel();
					if (onChange) onChange();
				});
			});
		};

		fetchFn("").then(renderList);

		searchInput.addEventListener("click", (e) => e.stopPropagation());
		searchInput.addEventListener("input", () => {
			clearTimeout(debounceTimer);
			const q = searchInput.value.trim();
			debounceTimer = setTimeout(() => {
				fetchFn(q).then(renderList);
			}, 300);
		});

		btn.addEventListener("click", (e) => {
			e.stopPropagation();
			document
				.querySelectorAll(".omd-multiselect-panel.omd-ms-open")
				.forEach((p) => {
					if (p !== panel) p.classList.remove("omd-ms-open");
				});
			panel.classList.toggle("omd-ms-open");
			if (panel.classList.contains("omd-ms-open")) {
				searchInput.focus();
			}
		});

		return {
			get: () => selected,
			set: (vals) => {
				selected = Array.isArray(vals) ? vals : vals ? [vals] : [];
				updateLabel();
			},
			clear: () => {
				selected = [];
				updateLabel();
			},
		};
	}

	setupMultiselect({ btn, panel, items, allLabel, initialSelected, onChange }) {
		let selected = initialSelected ? [...initialSelected] : [];
		panel.innerHTML = `
			<div class="omd-ms-search-wrap"><input type="text" class="omd-ms-search" placeholder="Search..."></div>
			<div class="omd-ms-list">
				${items
					.map(
						(it) => `
					<label class="omd-ms-item">
						<input type="checkbox" value="${frappe.utils.escape_html(it.value)}" ${
							selected.includes(it.value) ? "checked" : ""
						}>
						<span>${frappe.utils.escape_html(it.label)}</span>
					</label>
				`
					)
					.join("")}
			</div>
		`;
		const labelEl = btn.querySelector(".omd-multiselect-label");
		const searchInput = panel.querySelector(".omd-ms-search");
		const listEl = panel.querySelector(".omd-ms-list");

		const updateLabel = () => {
			if (!selected.length) {
				labelEl.textContent = allLabel;
				return;
			}
			if (selected.length === 1) {
				const match = items.find((i) => i.value === selected[0]);
				labelEl.textContent = match ? match.label : selected[0];
				return;
			}
			labelEl.textContent = `${selected.length} selected`;
		};
		updateLabel();

		panel.querySelectorAll("input[type=checkbox]").forEach((cb) => {
			cb.addEventListener("change", () => {
				selected = Array.from(panel.querySelectorAll("input[type=checkbox]"))
					.filter((c) => c.checked)
					.map((c) => c.value);
				updateLabel();
				if (onChange) onChange();
			});
		});

		searchInput.addEventListener("click", (e) => e.stopPropagation());
		searchInput.addEventListener("input", () => {
			const q = searchInput.value.trim().toLowerCase();
			listEl.querySelectorAll(".omd-ms-item").forEach((label) => {
				label.style.display = label.textContent.trim().toLowerCase().includes(q)
					? ""
					: "none";
			});
		});

		btn.addEventListener("click", (e) => {
			e.stopPropagation();
			document
				.querySelectorAll(".omd-multiselect-panel.omd-ms-open")
				.forEach((p) => {
					if (p !== panel) p.classList.remove("omd-ms-open");
				});
			panel.classList.toggle("omd-ms-open");
			if (panel.classList.contains("omd-ms-open")) {
				searchInput.focus();
			}
		});

		return {
			get: () => selected,
			set: (vals) => {
				selected = Array.isArray(vals) ? vals : vals ? [vals] : [];
				panel.querySelectorAll("input[type=checkbox]").forEach((cb) => {
					cb.checked = selected.includes(cb.value);
				});
				updateLabel();
			},
			clear: () => {
				selected = [];
				panel.querySelectorAll("input[type=checkbox]").forEach((cb) => {
					cb.checked = false;
				});
				updateLabel();
			},
		};
	}

	makeFilters() {
		const onChange = frappe.utils.debounce(() => {
			const sig = JSON.stringify(this.getFilterValues());
			if (sig === this._lastFilterSig) return; // blur without a real change
			this._lastFilterSig = sig;
			this.state.page = 1;
			this.fetchData();
		}, 300);

		this.multiselects = {};

		// 1. Searchable Customer Multiselect
		const custBtn = this.$content.find("#ri-cust-ms-btn")[0];
		const custPanel = this.$content.find("#ri-cust-ms-panel")[0];
		if (custBtn && custPanel) {
			this.multiselects.customer = this.setupSearchMultiselect({
				btn: custBtn,
				panel: custPanel,
				allLabel: "All Customers",
				fetchFn: (txt) =>
					new Promise((resolve) => {
						frappe.call({
							method: "renewal_module.custom_module.page.renewal_insights.renewal_insights.get_customers",
							args: { txt, limit: 25 },
							callback: (r) => resolve(r.message || []),
						});
					}),
				onChange,
			});
		}

		// 2. Searchable Brand Multiselect
		frappe.call({
			method: "renewal_module.custom_module.page.renewal_insights.renewal_insights.get_brands",
			callback: (r) => {
				const brandBtn = this.$content.find("#ri-brand-ms-btn")[0];
				const brandPanel = this.$content.find("#ri-brand-ms-panel")[0];
				if (brandBtn && brandPanel) {
					this.multiselects.brand = this.setupMultiselect({
						btn: brandBtn,
						panel: brandPanel,
						items: r.message || [],
						allLabel: "All Brands",
						onChange,
					});
				}
			},
		});

		// 3. Searchable Item Group Multiselect
		frappe.call({
			method: "renewal_module.custom_module.page.renewal_insights.renewal_insights.get_item_groups",
			callback: (r) => {
				const igBtn = this.$content.find("#ri-ig-ms-btn")[0];
				const igPanel = this.$content.find("#ri-ig-ms-panel")[0];
				if (igBtn && igPanel) {
					this.multiselects.item_group = this.setupMultiselect({
						btn: igBtn,
						panel: igPanel,
						items: r.message || [],
						allLabel: "All Item Groups",
						onChange,
					});
				}
			},
		});

		// Global click to close multiselect panels
		$(document)
			.off("click.riMsOutside")
			.on("click.riMsOutside", (e) => {
				if (!$(e.target).closest(".omd-multiselect").length) {
					document
						.querySelectorAll(".omd-multiselect-panel.omd-ms-open")
						.forEach((p) => p.classList.remove("omd-ms-open"));
				}
			});

		const make = (sel, df) => {
			const ctrl = frappe.ui.form.make_control({
				parent: this.$content.find(sel),
				df: Object.assign({}, df, { change: onChange }),
				render_input: true,
			});
			ctrl.refresh();
			return ctrl;
		};

		const timespanOptions = [
			{ label: "All / As linked", value: "" },
			{ label: "This Month", value: "this month" },
			{ label: "This Week", value: "this week" },
			{ label: "This Quarter", value: "this quarter" },
			{ label: "This Year", value: "this year" },
			{ label: "Next Week", value: "next week" },
			{ label: "Next Month", value: "next month" },
			{ label: "Next Quarter", value: "next quarter" },
			{ label: "Next 6 Months", value: "next 6 months" },
			{ label: "Next Year", value: "next year" },
			{ label: "Last Week", value: "last week" },
			{ label: "Last Month", value: "last month" },
			{ label: "Last Quarter", value: "last quarter" },
			{ label: "Last 6 Months", value: "last 6 months" },
			{ label: "Last Year", value: "last year" },
			{ label: "Custom Range", value: "custom" },
		];

		this.filters = {
			timespan: make("#ri-f-timespan", {
				fieldtype: "Select",
				fieldname: "timespan",
				options: timespanOptions,
				default: "this month",
			}),
			from_date: make("#ri-f-from", {
				fieldtype: "Date",
				fieldname: "from_date",
				placeholder: "End Date From",
			}),
			to_date: make("#ri-f-to", {
				fieldtype: "Date",
				fieldname: "to_date",
				placeholder: "End Date To",
			}),
		};

		this.filters.timespan.set_value("this month");

		const updateTimespanVisibility = () => {
			const ts = (this.filters.timespan.get_value() || "").toLowerCase();
			const isCustom = ts === "custom";
			this.$content.find("#ri-f-from-wrap, #ri-f-to-wrap").css("display", isCustom ? "flex" : "none");
			if (!isCustom) {
				if (this.filters.from_date.get_value()) this.filters.from_date.set_value("");
				if (this.filters.to_date.get_value()) this.filters.to_date.set_value("");
			}
		};

		this.filters.timespan.$input &&
			this.filters.timespan.$input.on("change", () => {
				updateTimespanVisibility();
			});
		updateTimespanVisibility();
	}

	getFilterValues() {
		const ms = this.multiselects || {};
		const f = this.filters || {};
		return {
			customer: ms.customer ? ms.customer.get().join(",") : "",
			brand: ms.brand ? ms.brand.get().join(",") : "",
			item_group: ms.item_group ? ms.item_group.get().join(",") : "",
			timespan: f.timespan ? f.timespan.get_value() || "" : "",
			from_date: f.from_date ? f.from_date.get_value() || "" : "",
			to_date: f.to_date ? f.to_date.get_value() || "" : "",
		};
	}

	fetchData() {
		const vals = this.getFilterValues();
		const args = {
			customer: vals.customer || null,
			brand: vals.brand || null,
			item_group: vals.item_group || null,
			timespan: vals.timespan || null,
			from_date: vals.from_date || null,
			to_date: vals.to_date || null,
			page: this.state.page,
			page_length: this.state.page_length,
		};

		const reqId = (this._reqId = (this._reqId || 0) + 1);
		this.$content.find("#ri-tbody").html(`<tr><td colspan="6" class="ri-empty">Loading…</td></tr>`);

		frappe.call({
			method: "renewal_module.custom_module.page.renewal_insights.renewal_insights.get_renewal_report",
			args,
			callback: (r) => {
				if (reqId !== this._reqId) return; // ignore stale responses
				const d = r.message || {};
				this.state.total = d.total || 0;
				this.renderRows(d.rows || []);
				this.renderPager();
			},
		});
	}

	renderRows(rows) {
		this.$content.find(".ri-table-wrap").scrollTop(0);
		const esc = (v) => frappe.utils.escape_html(v == null ? "" : String(v));
		const fmtDate = (v) => (v ? frappe.datetime.str_to_user(v) : "—");
		const $tbody = this.$content.find("#ri-tbody");

		if (!rows.length) {
			$tbody.html(`<tr><td colspan="6" class="ri-empty">No renewals found</td></tr>`);
			return;
		}

		$tbody.html(rows.map((r) => `
			<tr>
				<td>
					<div class="ri-cust">${esc(r.customer_name)}</div>
					<div class="ri-id">${esc(r.id)}</div>
				</td>
				<td>
					<div class="ri-product">${esc(r.product)}</div>
					<div class="ri-badges">
						${r.brand ? `<span class="ri-badge-brand">${esc(r.brand)}</span>` : ""}
						${r.item_group ? `<span class="ri-badge-group">${esc(r.item_group)}</span>` : ""}
					</div>
				</td>
				<td class="ri-num">${r.qty != null ? esc(r.qty) : "—"}</td>
				<td>${fmtDate(r.start_date)}</td>
				<td>${fmtDate(r.end_date)}</td>
				<td>${r.sales_person ? esc(r.sales_person) : "—"}</td>
			</tr>`).join(""));
	}

		renderPager() {
		const { page, page_length, total } = this.state;
		const pages = Math.max(1, Math.ceil(total / page_length));
		const from = total ? (page - 1) * page_length + 1 : 0;
		const to = Math.min(page * page_length, total);

		this.$content.find("#ri-count").text(`${total} rows`);
		this.$content.find("#ri-page-info").text(`Showing ${from}–${to} of ${total}`);

		const btn = (label, target, opts = {}) => `
			<button type="button"
				class="ri-page-btn${opts.active ? " active" : ""}"
				data-page="${target}"
				${opts.disabled ? "disabled" : ""}
				${opts.aria ? `aria-label="${opts.aria}"` : ""}>${label}</button>`;

		let html = btn("‹", page - 1, { disabled: page <= 1, aria: "Previous page" });
		this.getPageNumbers(page, pages).forEach((n) => {
			html += n === "…"
				? `<span class="ri-page-gap">…</span>`
				: btn(n, n, { active: n === page });
		});
		html += btn("›", page + 1, { disabled: page >= pages, aria: "Next page" });

		this.$content.find("#ri-pager-btns").html(html);
	}

	bindPager() {
		this.$content.find("#ri-pager-btns").off("click").on("click", ".ri-page-btn", (e) => {
			const target = parseInt($(e.currentTarget).data("page"), 10);
			const pages = Math.max(1, Math.ceil(this.state.total / this.state.page_length));
			if (!target || target < 1 || target > pages || target === this.state.page) return;
			this.state.page = target;
			this.fetchData();
		});

		this.$content.find("#ri-page-size").off("change").on("change", (e) => {
			this.state.page_length = parseInt(e.target.value, 10) || 50;
			this.state.page = 1;
			this.fetchData();
		});
	}

	getPageNumbers(page, pages) {
		if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
		const out = [1];
		const start = Math.max(2, page - 1);
		const end = Math.min(pages - 1, page + 1);
		if (start > 2) out.push("…");
		for (let i = start; i <= end; i++) out.push(i);
		if (end < pages - 1) out.push("…");
		out.push(pages);
		return out;
	}


}

