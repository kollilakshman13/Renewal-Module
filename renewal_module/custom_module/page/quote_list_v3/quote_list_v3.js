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

frappe.pages['quote-list-v3'].on_page_load = function (wrapper) {
	frappe.quote_list_v3_page = new quotelistv3page(wrapper);
};

frappe.pages['quote-list-v3'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "quote-list-v3");
	ensurequotelistv3Assets();
	bindquotelistv3ModalCloseHandlers();
	bindquotelistv3RouterHandler();

	const ensureSupportLayoutLoaded = (cb) => {
		if (typeof loadSupportLayout === "function") return cb();
		frappe.require(["/assets/renewal_module/js/issue_themes/support_layout2.js"], () => {
			setTimeout(cb, 10);
		});
		frappe.require(["/assets/renewal_module/css/issue_themes/support_theme2.css"]);
	};

	ensureSupportLayoutLoaded(() => {
		loadSupportLayout(pageWrapper, () => {
			if (!frappe.quote_list_v3_page || frappe.quote_list_v3_page.wrapper !== pageWrapper) {
				frappe.quote_list_v3_page = new quotelistv3page(pageWrapper);
			}
			frappe.quote_list_v3_page.render();
		});
	});
};

function ensurequotelistv3Assets() {
	if (!document.querySelector('link[data-quote-list-v3-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
		link.setAttribute("data-quote-list-v3-fonts", "1");
		link.media = "print";
		link.onload = function () { this.media = "all"; };
		document.head.appendChild(link);
	}

	if (!document.querySelector('link[data-quote-list-v3-tabler-icons="1"]')) {
		const tabler = document.createElement("link");
		tabler.rel = "stylesheet";
		tabler.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css";
		tabler.setAttribute("data-quote-list-v3-tabler-icons", "1");
		tabler.media = "print";
		tabler.onload = function () { this.media = "all"; };
		document.head.appendChild(tabler);
	}
}

let quotelistv3ModalCloseHandlersBound = false;
function bindquotelistv3ModalCloseHandlers() {
	if (quotelistv3ModalCloseHandlersBound) return;
	quotelistv3ModalCloseHandlersBound = true;

	$(document).on("click", "[data-modal-close]", function (e) {
		e.preventDefault();
		const target = $(this).data("modal-close");
		if (target === "new") $("#qlv3-new-modal").fadeOut(150);
		else if (target === "disc") $("#qlv3-disc-modal").fadeOut(150);
		else $(".qlv3-modal-backdrop").fadeOut(150);
	});

	$(document).on("click", ".qlv3-modal-backdrop", function (e) {
		if ($(e.target).hasClass("qlv3-modal-backdrop")) {
			$(this).fadeOut(150);
		}
	});

	document.addEventListener("keydown", function (event) {
		if (event.key === "Escape") {
			$(".qlv3-modal-backdrop:visible").fadeOut(150);
		}
	}, true);
}

let quotelistv3RouterBound = false;
function bindquotelistv3RouterHandler() {
	if (quotelistv3RouterBound) return;
	quotelistv3RouterBound = true;
	if (frappe.router && frappe.router.on) {
		frappe.router.on("change", () => {
			const route = frappe.get_route();
			if (route && route[0] === "quote-list-v3" && frappe.quote_list_v3_page) {
				frappe.quote_list_v3_page.setActiveSidebar();
				frappe.quote_list_v3_page.load();
			}
		});
	}

	$(window).off("popstate.qlv3FilterSync").on("popstate.qlv3FilterSync", () => {
		const route = (frappe.get_route && frappe.get_route()) || [];
		if (route[0] === "quote-list-v3" && (!route[1] || route[1] === "list")) {
			if (frappe.quote_list_v3_page) {
				frappe.quote_list_v3_page.applyUrlFilters().then(() => {
					frappe.quote_list_v3_page.renderList();
				});
			}
		}
	});
}

// Stage configuration mapping (strictly Draft, Quote Sent, Confirmed, COF created)
const QLV3_STAGES = [
	{ label: "Draft", key: "Draft" },
	{ label: "Quote Sent", key: "Quote Sent" },
	{ label: "Confirmed", key: "Confirmed" },
	{ label: "COF created", key: "COF created" }
];

const QLV3_CUST_PALETTE = [
	["#2f4de0", "#ffffff"],
	["#0f766e", "#ffffff"],
	["#c2410c", "#ffffff"],
	["#7c3aed", "#ffffff"],
	["#be185d", "#ffffff"],
	["#0284c7", "#ffffff"]
];

class quotelistv3page {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: "",
			single_column: true,
		});

		this.state = {
			page: 1,
			per: 20,
			sort: "modified",
			dir: "desc",
			status: "All",
			qId: "",
			qCust: "",
			adv: [],
			sel: {},
			sysCurrency: "INR",
		};

		this.wizardState = {
			step: 1,
			items: [],
			priority: "Medium",
			paymentOption: "split",
			milestones: [
				{ label: "Advance", pct: 50, due: "On order" },
				{ label: "On delivery", pct: 50, due: "7 days after delivery" }
			],
			selectedContact: null,
			selectedBillingAddr: null,
			selectedShippingAddr: null,
		};
	}

	stripHtml(html) {
		if (!html) return "";
		return String(html)
			.replace(/<[^>]*>/g, " ")
			.replace(/&nbsp;/g, " ")
			.replace(/&amp;/g, "&")
			.replace(/&lt;/g, "<")
			.replace(/&gt;/g, ">")
			.replace(/&quot;/g, '"')
			.replace(/&#39;/g, "'")
			.replace(/\s+/g, " ")
			.trim();
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) {
				setTimeout(waitForContent, 50);
				return;
			}
			if ($content.find(".qlv3").length) {
				this.$content = $content;
				this.setActiveSidebar();
				this.load();
				return;
			}
			$content.empty().append(frappe.render_template("quote_list_v3", {}));
			this.$content = $content;
			this.setActiveSidebar();
			this.setupResponsiveObserver();
			this.bindGlobalEvents();
			this.load();
		};
		waitForContent();
	}

	setupResponsiveObserver() {
		if (this.resizeObserver) {
			try { this.resizeObserver.disconnect(); } catch (e) { }
		}
		const $root = this.$content ? this.$content.find(".qlv3") : $(".qlv3");
		if (!$root.length) return;

		const updateSize = (w) => {
			const width = w || $root.width() || $(window).width() || 1200;
			let mode = "desktop";
			if (width < 768) {
				mode = "mobile";
			} else if (width < 1200) {
				mode = "tablet";
			}
			$root.attr("data-win-mode", mode);
			$root.toggleClass("qlv3-win-mobile", mode === "mobile");
			$root.toggleClass("qlv3-win-tablet", mode === "tablet");
			$root.toggleClass("qlv3-win-desktop", mode === "desktop");
		};
		this.updateResponsiveMode = updateSize;

		if (window.ResizeObserver) {
			this.resizeObserver = new ResizeObserver((entries) => {
				for (let entry of entries) {
					const width = entry.contentRect ? entry.contentRect.width : $(entry.target).width();
					updateSize(width);
				}
			});
			this.resizeObserver.observe($root[0]);
		}

		$(window).off("resize.qlv3win").on("resize.qlv3win", () => updateSize());
		updateSize();
	}

	canWrite(doc) {
		const d = doc || this.currentDoc;
		if (!d) return false;
		if (d._can_write !== undefined) {
			return Boolean(d._can_write);
		}
		if (frappe.user_roles && frappe.user_roles.includes("System Manager")) return true;
		return true;
	}

	canShare(doc) {
		const d = doc || this.currentDoc;
		if (!d) return false;
		if (d._can_share !== undefined) {
			return Boolean(d._can_share);
		}
		if (frappe.user_roles && frappe.user_roles.includes("System Manager")) return true;
		return true;
	}

	getQuoteName() {
		const r = frappe.get_route();
		if (r && r[0] === "quote-list-v3" && r[1]) {
			return r[1];
		}
		return null;
	}

	async load() {
		const name = this.getQuoteName() || "list";
		if (!this.$content || !this.$content.length) return;

		// Deduplicate immediate repeat calls for the same route and query string
		const now = Date.now();
		const routeKey = name + (window.location.search || "");
		if (this._lastLoadedRouteKey === routeKey && (now - (this._lastLoadTime || 0)) < 400) {
			return;
		}
		this._lastLoadedRouteKey = routeKey;
		this._lastLoadTime = now;

		if (this.updateResponsiveMode) {
			this.updateResponsiveMode();
		}

		if (name === "list") {
			this.$content.find("#qlv3-wrap").hide();
			this.$content.find("#qlv3-new-wrap").hide();
			this.$content.find("#qlv3-list").show();
			await this.applyUrlFilters();
			this.renderList();
			return;
		}

		if (name === "new") {
			this.$content.find("#qlv3-list").hide();
			this.$content.find("#qlv3-wrap").hide();
			this.$content.find("#qlv3-new-wrap").show();
			if (this.updateResponsiveMode) {
				this.updateResponsiveMode();
			}
			let urlOpp = new URLSearchParams(window.location.search).get("opportunity") || (frappe.route_options && frappe.route_options.opportunity) || "";
			let selectedItems = null;
			if (frappe._quoteFromOpportunity) {
				const payload = frappe._quoteFromOpportunity;
				frappe._quoteFromOpportunity = null;
				urlOpp = (payload && typeof payload === "object") ? payload.opportunity : payload;
				selectedItems = (payload && typeof payload === "object" && Array.isArray(payload.items)) ? payload.items : null;
			}
			if (frappe.route_options && frappe.route_options.opportunity) frappe.route_options = null;
			await this.renderNewForm(urlOpp, selectedItems);
			return;
		}

		// Detail View
		this.$content.find("#qlv3-list").hide();
		this.$content.find("#qlv3-new-wrap").hide();
		this.$content.find("#qlv3-wrap").show();
		this.renderDetail(name);
	}

	bindGlobalEvents() {
		const $box = this.$content;

		// New Quotation button -> Navigate to route "quote-list-v3/new"
		$box.find('[data-l="new"]').off("click").on("click", (e) => {
			e.preventDefault();
			this.saveCurrentFiltersToStorage();
			frappe.set_route("quote-list-v3", "new");
		});

		// Refresh List button
		$box.find('[data-act="refresh-list"]').off("click").on("click", async (e) => {
			e.preventDefault();
			const $rBtn = $(e.currentTarget);
			if ($rBtn.hasClass("is-refreshing")) return;
			$rBtn.addClass("is-refreshing");
			try {
				await this.renderList();
			} finally {
				$rBtn.removeClass("is-refreshing");
			}
		});

		// Back to List buttons
		$box.find('[data-act="back-to-list"]').off("click").on("click", (e) => {
			e.preventDefault();
			frappe.set_route("quote-list-v3");
		});

		// Multi-selection actions
		$box.find('[data-l="sel-clear"]').off("click").on("click", () => {
			const L = this.listState();
			L.sel = {};
			this.updateSelBar();
			this.updateTableCheckboxes();
		});
	}

	async renderList() {
		const esc = frappe.utils.escape_html;
		const L = this.listState();
		const $box = this.$content.find("#qlv3-list");

		// 1. Render interactive filter toolbar (ID, Customer, Owner, Status, Advanced filter, Saved filters)
		this.renderListBar();

		// Fetch dynamic quotations data
		let data = null;
		try {
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.get_quotation_list_data",
				args: {
					sort: L.sort,
					dir: L.dir,
					page: L.page,
					per: L.per,
					status: L.status,
					ids: L.ids && L.ids.length ? JSON.stringify(L.ids) : null,
					custs: L.custs && L.custs.length ? JSON.stringify(L.custs) : null,
					owners: L.owners && L.owners.length ? JSON.stringify(L.owners) : null,
					adv_filters: L.adv && L.adv.length ? JSON.stringify(L.adv) : null,
				}
			});
			data = res.message;
			if (data && data.statuses) {
				this.dynamicStatuses = data.statuses;
			}
		} catch (e) {
			console.error("Failed to load quotations:", e);
		}

		if (!data) {
			data = { rows: [], total: 0, kpis: {} };
		}

		const rows = data.rows || [];
		const total = data.total || 0;
		const kpis = data.kpis || {};
		const sysCurrency = data.sys_currency || "INR";
		L.sysCurrency = sysCurrency;
		this.currentRows = rows;
		this.totalCount = total;
		this.renderResultCount();

		// Format currency helpers
		const formatCurr = (val) => {
			const n = flt(val);
			if (n >= 1e7) return "₹" + (n / 1e7).toFixed(2) + " Cr";
			if (n >= 1e5) return "₹" + (n / 1e5).toFixed(2) + " L";
			return "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
		};
		const formatInr = (n) => "₹" + Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

		// 1. Render Exact 4 KPI Cards (Pastel Style matching Image 1)
		const $kpis = $box.find('[data-l="kpis"]');
		const kpiCtx = data.kpi_context || "this_month";
		const kpiCtxLabel = data.kpi_context_label || "This Month";

		// Build context badge: icon + label
		const ctxIcon = kpiCtx === "this_month"
			? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`
			: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>`;
		const ctxClass = kpiCtx === "this_month" ? "qlv3-kpi-ctx-month" : "qlv3-kpi-ctx-filtered";

		const kOpenVal = kpis.open_val ? formatCurr(kpis.open_val) : "₹0.00 L";
		const kOpenNote = `${kpis.open_count || 0} open quotations`;
		const kWaitVal = `${kpis.pending_approval_count || 0} pending`;
		const kWaitNote = `${kpis.rejected_approval_count || 0} rejected, needs revision`;
		const kExpVal = `${kpis.exp_soon_count || 0} · ${formatCurr(kpis.exp_soon_val || 0)}`;
		const kExpNote = `Follow up before they lapse`;
		const kConfVal = `${kpis.won_count || 0} · ${formatCurr(kpis.won_val || 0)}`;
		const kConfNote = `${kpis.confirmed_without_cof || 0} without a COF yet`;

		const kOpenActive = L.status === "Open" ? "is-active" : "";
		const kWaitActive = (L.status === "Payment Terms Approval" || L.status === "Submitted") ? "is-active" : "";
		const kExpActive = (L.status === "Expiring in 7 days" || L.status === "Expiring Soon") ? "is-active" : "";
		const kConfActive = (L.status === "Confirmed" || L.status === "Won") ? "is-active" : "";

		$kpis.html(`
			<div class="qlv3-kpi-ctx-bar">
				<span class="qlv3-kpi-ctx-badge ${ctxClass}">${ctxIcon}${kpiCtxLabel}</span>
			</div>
			<div class="qlv3-kpi-pastel kpi-open ${kOpenActive}" data-kpi-filter="Open" title="Click to filter by Open pipeline">
				<div class="kpi-lbl">Open pipeline</div>
				<div class="kpi-val">${kOpenVal}</div>
				<div class="kpi-sub">${kOpenNote}</div>
			</div>
			<div class="qlv3-kpi-pastel kpi-approval ${kWaitActive}" data-kpi-filter="Payment Terms Approval" title="Click to filter by Payment terms approval">
				<div class="kpi-lbl">Payment terms approval</div>
				<div class="kpi-val">${kWaitVal}</div>
				<div class="kpi-sub">${kWaitNote}</div>
			</div>
			<div class="qlv3-kpi-pastel kpi-exp ${kExpActive}" data-kpi-filter="Expiring in 7 days" title="Click to filter by Expiring in 7 days">
				<div class="kpi-lbl">Expiring in 7 days</div>
				<div class="kpi-val">${kExpVal}</div>
				<div class="kpi-sub">${kExpNote}</div>
			</div>
			<div class="qlv3-kpi-pastel kpi-conf ${kConfActive}" data-kpi-filter="Confirmed" title="Click to filter by Confirmed">
				<div class="kpi-lbl">Confirmed</div>
				<div class="kpi-val">${kConfVal}</div>
				<div class="kpi-sub" data-kpi-subfilter="Confirmed without COF" title="Click to filter Confirmed without COF">${kConfNote}</div>
			</div>
		`);

		$kpis.find(".qlv3-kpi-pastel").off("click").on("click", (e) => {
			const filter = $(e.currentTarget).data("kpi-filter");
			if (!filter) return;
			L.status = (L.status === filter) ? "All" : filter;
			L.page = 1;
			this.saveListState();
			this.renderList();
		});

		$kpis.find('[data-kpi-subfilter]').off("click").on("click", (e) => {
			e.stopPropagation();
			const sub = $(e.currentTarget).data("kpi-subfilter");
			if (!sub) return;
			L.status = (L.status === sub) ? "All" : sub;
			L.page = 1;
			this.saveListState();
			this.renderList();
		});

		// 2. Render Table matching Image 1
		const $tblWrap = $box.find('[data-l="table"]');

		let html = `
			<table class="qlv3-table">
				<thead>
					<tr>
						<th style="width:36px;"><div class="qlv3-check" data-act="toggle-all"></div></th>
						<th>QUOTATION</th>
						<th>CUSTOMER</th>
						<th>OWNER</th>
						<th>VALID TILL</th>
						<th>STATUS</th>
						<th style="text-align:right;">GRAND TOTAL</th>
						<th>MARGIN</th>
						<th>NEXT ACTION</th>
						<th style="width:24px;"></th>
					</tr>
				</thead>
				<tbody>
		`;

		if (!rows.length) {
			html += `
				<tr>
					<td colspan="10" class="qlv3-empty">No quotations match these filters.</td>
				</tr>
			`;
		} else {
			const ownTones = [
				['#e8edff', '#2f4de0'],
				['#fce7f3', '#be185d'],
				['#e6f6f4', '#0f766e'],
				['#fff0e2', '#c2410c'],
				['#f3e8ff', '#7c3aed']
			];

			rows.forEach(r => {
				const checked = !!(L.sel && L.sel[r.name]);
			const custInitials = (r.customer || "C").replace(/[^a-zA-Z ]/g, "").split(" ").filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "C";
			const pal = QLV3_CUST_PALETTE[Math.abs((r.customer || "").length) % QLV3_CUST_PALETTE.length];
			const ownerName = r.owner_name || r.owner || "User";
			const ownerInitials = ownerName.replace(/[^a-zA-Z ]/g, "").split(" ").filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "U";
			const ownTone = ownTones[Math.abs(ownerName.length) % ownTones.length];

			// Status badge
			const stPillClass = `qlv3-pill-${(r.status || "Draft").replace(/\s+/g, "")}`;

			// Margin tones & percentages
			const mp = flt(r.margin_pct);
			const orcp = flt(r.orc_pct);
			const buyp = Math.max(0, 100 - mp - orcp);
			const mTone = mp >= 20 ? ["#047857", "#d9f7ea"] : (mp >= 10 ? ["#b45309", "#fff1d6"] : ["#be123c", "#ffe0e3"]);

			// Quotation Date
			let qDate = "";
			if (r.transaction_date) {
				const td = new Date(r.transaction_date);
				if (!isNaN(td.getTime())) {
					qDate = td.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
				} else {
					qDate = r.transaction_date;
				}
			} else if (r.creation) {
				const cd = new Date(r.creation);
				if (!isNaN(cd.getTime())) {
					qDate = cd.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
				}
			}

			// Validity text
			let validDateStr = "—";
			if (r.valid_till) {
				const vd = new Date(r.valid_till);
				if (!isNaN(vd.getTime())) {
					validDateStr = vd.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
				} else {
					validDateStr = r.valid_till;
				}
			}

			// Validity status & countdown calculation
			let validSub = "—";
			let validSubColor = "#9aa1bd";
			const isClosed = ["Confirmed", "Ordered", "Lost", "Cancelled"].indexOf(r.status) >= 0;

			if (!isClosed && r.days_left !== null && r.days_left !== undefined) {
				if (r.days_left < 0) {
					const diff = Math.abs(r.days_left);
					validSub = diff === 1 ? "Expired 1 day ago" : `Expired ${diff} days ago`;
					validSubColor = "#be123c";
				} else if (r.days_left === 0) {
					validSub = "Expires today";
					validSubColor = "#be123c";
				} else if (r.days_left === 1) {
					validSub = "1 day left";
					validSubColor = "#be123c";
				} else if (r.days_left <= 3) {
					validSub = `${r.days_left} days left`;
					validSubColor = "#be123c";
				} else if (r.days_left <= 7) {
					validSub = `${r.days_left} days left`;
					validSubColor = "#b45309";
				} else {
					validSub = `${r.days_left} days left`;
					validSubColor = "#047857";
				}
			}

			// Payment approval terms
			const payAp = r.payment_approval || "Standard";
			let approvalStatusHtml = "";
			if (payAp === "Pending") {
				approvalStatusHtml = `<span style="display:inline-block;padding:2px 7px;border-radius:4px;font-size:10px;font-weight:700;background:#fff7ed;color:#c2410c;border:1px solid #fed7aa;white-space:nowrap;">Pending Approval</span>`;
			} else if (payAp === "Rejected") {
				approvalStatusHtml = `<span style="display:inline-block;padding:2px 7px;border-radius:4px;font-size:10px;font-weight:700;background:#fef2f2;color:#dc2626;border:1px solid #fecaca;white-space:nowrap;">Terms Rejected</span>`;
			} else if (payAp === "Approved") {
				approvalStatusHtml = `<span style="display:inline-block;padding:2px 7px;border-radius:4px;font-size:10px;font-weight:700;background:#f0fdf4;color:#16a34a;border:1px solid #bbf7d0;white-space:nowrap;">Terms Approved</span>`;
			} else {
				approvalStatusHtml = `<span style="font-size:11px;font-weight:500;color:#9aa1bd;white-space:nowrap;">Standard terms</span>`;
			}

			// 1. Stage Action (strictly based on Quotation Custom Status)
			let stageActionHtml = "";
			if (r.status === "Draft") {
				stageActionHtml = `<button class="qlv3-row-action-btn" style="border:none;background:#2f4de0;color:#ffffff;" data-row-act="send" data-name="${r.name}">Send Quote</button>`;
			} else if (r.status === "Quote Sent" || r.status === "Sent to customer") {
				stageActionHtml = `<button class="qlv3-row-action-btn" style="border:1px solid #10b981;background:#ecfdf5;color:#047857;font-weight:600;" data-row-act="confirm" data-name="${r.name}">Confirm</button>`;
			} else if (r.status === "Confirmed") {
				if (r.linked_cof) {
					stageActionHtml = `
						<div style="display:flex;align-items:center;gap:6px;">
							<a href="/app/cof-list-v3/${esc(r.linked_cof)}" style="font-size:12px;color:#c2410c;font-weight:700;" title="View COF">${esc(r.linked_cof)}</a>
							<button class="qlv3-row-action-btn" style="border:1px solid #bbf7d0;background:#f0fdf4;color:#15803d;padding:2px 8px;font-size:11px;" data-row-act="create-cof" data-name="${r.name}" title="Create another COF">+ COF</button>
						</div>
					`;
				} else {
					stageActionHtml = `<button class="qlv3-row-action-btn" style="border:1px solid #bbf7d0;background:#f0fdf4;color:#15803d;" data-row-act="create-cof" data-name="${r.name}">Create COF</button>`;
				}
			} else if (r.status === "Expired") {
				stageActionHtml = `<button class="qlv3-row-action-btn" style="border:1px solid #cfd5ec;background:#ffffff;color:#2a3050;" data-row-act="revise" data-name="${r.name}">Revise</button>`;
			} else {
				stageActionHtml = `<span style="color:#9aa1bd;font-size:13px;">—</span>`;
			}

			// 2. Approval Action (shown separately below stage action if approval request exists)
			let approvalActionHtml = "";
			if (payAp === "Pending") {
				approvalActionHtml = `<button class="qlv3-row-action-btn" style="height:24px;padding:0 8px;font-size:11px;font-weight:600;border:1px dashed #f59e0b;background:#fffaf0;color:#b45309;border-radius:6px;" data-row-act="view-approval" data-name="${r.name}">Awaiting approval</button>`;
			} else if (payAp === "Rejected") {
				approvalActionHtml = `<button class="qlv3-row-action-btn" style="height:24px;padding:0 8px;font-size:11px;font-weight:600;border:1px solid #fecdd3;background:#fff1f2;color:#be123c;border-radius:6px;" data-row-act="view-approval" data-name="${r.name}">Revise terms</button>`;
			}

			html += `
				<tr class="qlv3-row ${checked ? "selected" : ""}" data-name="${r.name}">
					<td style="width:36px;" onclick="event.stopPropagation();">
						<div class="qlv3-check ${checked ? "checked" : ""}" data-act="toggle-row" data-name="${r.name}">${checked ? "✓" : ""}</div>
					</td>
					<td>
						<div class="qlv3-id-cell">
							<a href="/app/quote-list-v3/${r.name}" class="id-link" onclick="event.preventDefault(); frappe.set_route('quote-list-v3', '${r.name}');" style="display:block;font-size:14px;font-weight:700;color:#2f4de0;">${r.name}</a>
							${qDate ? `<span style="display:block;font-size:12px;color:#8a90ad;margin-top:2px;">${qDate}</span>` : ""}
						</div>
					</td>
					<td>
						<div class="qlv3-cust-cell">
							<div class="qlv3-cust-avatar" style="background:${pal[0]};color:${pal[1]};">${custInitials}</div>
							<div class="qlv3-cust-info">
								<div class="name">${esc(r.customer)}</div>
								<div class="sub" style="color:#2f4de0;font-weight:600;margin-top:2px;">
									${r.opportunity ? esc(r.opportunity) : r.name}
									<span style="color:#b3b9d1;font-weight:400;">·</span>
									${r.version || "v1"}
								</div>
							</div>
						</div>
					</td>
					<td>
						<div style="display:flex;align-items:center;gap:8px;font-size:13px;color:#2a3050;">
							<div style="width:26px;height:26px;border-radius:50%;background:${ownTone[0]};color:${ownTone[1]};display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;flex-shrink:0;">${ownerInitials}</div>
							<span>${esc(ownerName)}</span>
						</div>
					</td>
					<td>
						<div class="qlv3-valid-cell">
							<span style="display:block;font-size:13px;color:#161a33;">${validDateStr}</span>
							<span style="display:block;font-size:12px;font-weight:600;margin-top:3px;color:${validSubColor};">${validSub}</span>
						</div>
					</td>
					<td>
						<div class="qlv3-vertical-stack">
							<span class="qlv3-pill ${stPillClass}">${r.status}</span>
							${approvalStatusHtml}
						</div>
					</td>
					<td style="text-align:right;">
						<div style="font-size:14px;font-weight:700;color:#1d2b86;">${formatInr(r.grand_total)}</div>
					</td>
					<td>
						<div class="qlv3-margin-wrap">
							<div style="display:flex;align-items:center;gap:8px;">
								<span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:700;background:${mTone[1]};color:${mTone[0]};">${mp.toFixed(1)}%</span>
							</div>
							<div style="display:flex;height:6px;border-radius:999px;overflow:hidden;margin-top:6px;width:100%;min-width:80px;background:#eef1fb;">
								<span style="display:block;width:${buyp}%;background:#f59e0b;"></span>
								${orcp > 0 ? `<span style="display:block;width:${orcp}%;background:#14b8a6;margin-left:1px;"></span>` : ''}
								<span style="display:block;width:${mp}%;background:#10b981;margin-left:1px;"></span>
							</div>
						</div>
					</td>
					<td style="text-align:left;" onclick="event.stopPropagation();">
						<div class="qlv3-vertical-stack">
							${stageActionHtml}
							${approvalActionHtml}
						</div>
					</td>
					<td style="text-align:right;color:#9aa1bd;font-size:18px;">
						›
					</td>
				</tr>
			`;
		});
		}

		html += `</tbody></table>`;
		$tblWrap.html(html);
		this.updateTableCheckboxes();
		this.updateSelBar();

		// Table Row Click -> Navigate to Detail
		const me = this;
		$tblWrap.find(".qlv3-row").on("click", function () {
			const qName = $(this).data("name");
			me.saveCurrentFiltersToStorage();
			frappe.set_route("quote-list-v3", qName);
		});

		// Checkbox bindings
		$tblWrap.find('[data-act="toggle-row"]').on("click", (e) => {
			const qName = $(e.currentTarget).data("name");
			L.sel = L.sel || {};
			L.sel[qName] = !L.sel[qName];
			this.updateSelBar();
			this.updateTableCheckboxes();
		});

		$tblWrap.find('[data-act="toggle-all"]').on("click", () => {
			if (!rows.length) return;
			L.sel = L.sel || {};
			const allChecked = rows.every(r => L.sel[r.name]);
			rows.forEach(r => {
				L.sel[r.name] = !allChecked;
			});
			this.updateSelBar();
			this.updateTableCheckboxes();
		});

		// Quick Actions: strictly Quote Sent, Confirm, Create COF
		$tblWrap.find('[data-row-act]').on("click", async (e) => {
			const act = $(e.currentTarget).data("row-act");
			const name = $(e.currentTarget).data("name");
			if (act === "send") {
				await frappe.call({
					method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.update_quotation_status",
					args: { name, status: "Quote Sent" }
				});
				frappe.show_alert({ message: `Quotation ${name} marked as Quote Sent`, indicator: "blue" });
				this.renderList();
			} else if (act === "confirm") {
				await frappe.call({
					method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.update_quotation_status",
					args: { name, status: "Confirmed" }
				});
				frappe.show_alert({ message: `Quotation ${name} Confirmed!`, indicator: "green" });
				this.renderList();
			} else if (act === "create-cof") {
				const row = (this.currentRows || []).find(r => r.name === name) || { name };
				this.validateAndCreateCof(row, (docToUse) => {
					const targetDoc = docToUse || row;
					this.runQuoteToCofGate(targetDoc, () => {
						this.openCofNewView(targetDoc);
					});
				});
			} else if (act === "view-approval" || act === "new-version" || act === "revise") {
				frappe.set_route("quote-list-v3", name);
			}
		});

		// 4. Render Footer Pagination (opp_list_v3 model)
		const pages = Math.max(1, Math.ceil(total / L.per));
		const from = total ? (L.page - 1) * L.per + 1 : 0, to = Math.min(L.page * L.per, total);
		const nums = [];
		for (let p = Math.max(1, L.page - 2); p <= Math.min(pages, L.page + 2); p++) nums.push(p);

		$box.find('[data-l="foot"]').html(`<span>Showing ${from}–${to} of ${total} quotations</span>
			<span class="qlv3-pg"><button data-pg="${L.page - 1}" ${L.page <= 1 ? "disabled" : ""}>‹</button>
			${nums.map((p) => `<button data-pg="${p}" class="${p === L.page ? "on" : ""}">${p}</button>`).join("")}
			<button data-pg="${L.page + 1}" ${L.page >= pages ? "disabled" : ""}>›</button></span>`);

		$box.find('[data-l="foot"]').off("click.qlv3pg").on("click.qlv3pg", "[data-pg]", (e) => {
			e.preventDefault();
			const p = +$(e.currentTarget).data("pg");
			if (p >= 1 && p <= pages) {
				L.page = p;
				this.saveListState();
				this.renderList();
			}
		});

		// Render Active Filter Chips
		this.renderListChips();
	}

	updateTableCheckboxes() {
		const $tbl = this.$content.find(".qlv3-table");
		if (!$tbl.length) return;
		const L = this.listState();
		const rows = this.currentRows || [];
		const allChecked = rows.length > 0 && rows.every(r => L.sel && L.sel[r.name]);

		$tbl.find('[data-act="toggle-all"]').toggleClass("checked", allChecked).text(allChecked ? "✓" : "");

		rows.forEach(r => {
			const checked = !!(L.sel && L.sel[r.name]);
			const $tr = $tbl.find(`tr[data-name="${r.name}"]`);
			$tr.toggleClass("selected", checked);
			$tr.find('[data-act="toggle-row"]').toggleClass("checked", checked).text(checked ? "✓" : "");
		});
	}

	updateSelBar() {
		const L = this.listState();
		const selectedCount = Object.keys(L.sel || {}).filter(k => L.sel[k]).length;
		const $bar = this.$content.find('[data-l="sel-bar"]');
		if (selectedCount > 0) {
			$bar.show();
			$bar.find('[data-l="sel-count"]').text(`${selectedCount} selected`);
		} else {
			$bar.hide();
		}
	}

	/* ==========================================================================
	   Filter State, Persistence & Standard Frappe List Filters
	   ========================================================================== */
	listState() {
		if (!this.ls) {
			let saved = null;
			try {
				const raw = sessionStorage.getItem("quote_list_v3_state") || localStorage.getItem("quote_list_v3_state");
				if (raw) saved = JSON.parse(raw);
			} catch (e) { }
			this.ls = Object.assign({
				sort: "modified",
				dir: "desc",
				page: 1,
				per: 20,
				status: "All",
				ids: [],
				custs: [],
				custLabel: {},
				custMeta: {},
				owners: [],
				ownerLabel: {},
				adv: [],
				advLabels: [],
				activeSaved: null,
				activeSig: null,
				sel: {},
				sysCurrency: "INR"
			}, saved || {});
		}
		return this.ls;
	}

	saveCurrentFiltersToStorage() {
		try {
			const qs = window.location.search || "";
			if (qs) {
				localStorage.setItem("quote_list_v3_last_filters", qs);
			}
		} catch (err) {
			console.warn("Failed to save quote list v3 filters before navigation:", err);
		}
	}

	updateUrlWithFilters() {
		try {
			const route = (frappe.get_route && frappe.get_route()) || [];
			if (route[0] !== "quote-list-v3" || (route[1] && route[1] !== "list")) {
				return;
			}
			const L = this.listState();
			const newUrl = new URL(window.location.href);

			if (L.ids && L.ids.length) {
				newUrl.searchParams.set("id", L.ids.map(encodeURIComponent).join(","));
			} else {
				newUrl.searchParams.delete("id");
			}

			if (L.custs && L.custs.length) {
				newUrl.searchParams.set("customer", L.custs.map(encodeURIComponent).join(","));
			} else {
				newUrl.searchParams.delete("customer");
			}

			if (L.owners && L.owners.length) {
				newUrl.searchParams.set("owner", L.owners.map(encodeURIComponent).join(","));
			} else {
				newUrl.searchParams.delete("owner");
			}

			if (L.status && L.status !== "All") {
				newUrl.searchParams.set("status", L.status);
			} else {
				newUrl.searchParams.delete("status");
			}

			if (L.sort && L.sort !== "modified") {
				newUrl.searchParams.set("sort", L.sort);
				newUrl.searchParams.set("dir", L.dir || "desc");
			} else if (L.dir && L.dir !== "desc") {
				newUrl.searchParams.set("dir", L.dir);
			} else {
				newUrl.searchParams.delete("sort");
				newUrl.searchParams.delete("dir");
			}

			if (L.adv && L.adv.length) {
				const standardAdvFilters = L.adv.map(c => {
					if (c.length >= 4) return [c[0] || "Quotation", c[1], c[2], c[3]];
					return ["Quotation", c[0], c[1], c[2]];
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
		if (!window.location.search) {
			const savedQs = localStorage.getItem("quote_list_v3_last_filters") || "";
			if (savedQs) {
				window.history.replaceState({}, "", window.location.pathname + savedQs);
				localStorage.removeItem("quote_list_v3_last_filters");
			}
		}

		const params = new URLSearchParams(window.location.search);
		const hasFilterParams = params.has("filters") || params.has("customer") || params.has("party_name") || params.has("customer_name") || params.has("id") || params.has("name") || params.has("owner") || params.has("status") || params.has("sort") || params.has("dir");

		const L = this.listState();

		if (hasFilterParams) {
			L.ids = [];
			L.custs = [];
			L.owners = [];
			L.status = "All";
			L.adv = [];
			L.advLabels = [];
			L.page = 1;

			// Direct params: id / name
			const idRaw = params.get("id") || params.get("name") || "";
			if (idRaw) {
				L.ids = idRaw.split(",").map(i => {
					try { return decodeURIComponent(i.trim()); } catch (e) { return i.trim(); }
				}).filter(Boolean);
			}

			// Direct params: customer / party_name / customer_name
			const customerRaw = params.get("customer") || params.get("party_name") || params.get("customer_name") || "";
			if (customerRaw) {
				L.custs = customerRaw.split(",").map(c => {
					try { return decodeURIComponent(c.trim()); } catch (e) { return c.trim(); }
				}).filter(Boolean);
			}

			// Direct params: owner
			const ownerRaw = params.get("owner") || "";
			if (ownerRaw) {
				L.owners = ownerRaw.split(",").map(o => {
					try { return decodeURIComponent(o.trim()); } catch (e) { return o.trim(); }
				}).filter(Boolean);
			}

			// Direct params: status
			const statusRaw = params.get("status") || "";
			if (statusRaw) {
				try { L.status = decodeURIComponent(statusRaw).trim() || "All"; } catch (e) { L.status = statusRaw.trim() || "All"; }
			}

			// Direct params: sort and dir
			const sortRaw = params.get("sort") || "";
			if (sortRaw) L.sort = sortRaw.trim();
			const dirRaw = params.get("dir") || "";
			if (dirRaw === "asc" || dirRaw === "desc") L.dir = dirRaw;

			// JSON-encoded filters: ?filters=[[...]]
			const filtersRaw = params.get("filters") || "";
			if (filtersRaw) {
				let parsed = null;
				try {
					parsed = JSON.parse(filtersRaw);
				} catch (e1) {
					try {
						parsed = JSON.parse(decodeURIComponent(filtersRaw));
					} catch (e2) {}
				}

				if (parsed && Array.isArray(parsed)) {
					const fields = await this.advFieldList().catch(() => []);
					const getFieldLabel = (dt, fn) => {
						const match = (fields || []).find(f => (f.doctype === dt && f.fieldname === fn) || f.fieldname === fn || f.key === fn);
						return match ? match.label : fn;
					};

					parsed.forEach(c => {
						if (!c) return;
						let dt = "Quotation", fn = "", op = "=", val = "";
						if (Array.isArray(c)) {
							if (c.length >= 4) {
								dt = c[0] || "Quotation";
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
							dt = c.doctype || "Quotation";
							fn = c.fieldname || "";
							op = c.operator || "=";
							val = c.value;
						}

						if (!fn) return;
						const opLower = String(op).toLowerCase().trim();
						let cleanVal = val;
						if (typeof cleanVal === "string") cleanVal = cleanVal.trim();

						if ((fn === "party_name" || fn === "customer" || fn === "customer_name") && (opLower === "=" || opLower === "in" || opLower === "equals" || opLower === "==")) {
							const arr = Array.isArray(cleanVal) ? cleanVal : [cleanVal];
							arr.forEach(item => {
								const s = String(item || "").trim();
								if (s && !L.custs.includes(s)) L.custs.push(s);
							});
						} else if ((fn === "name" || fn === "id") && (opLower === "=" || opLower === "in" || opLower === "equals" || opLower === "==")) {
							const arr = Array.isArray(cleanVal) ? cleanVal : [cleanVal];
							arr.forEach(item => {
								const s = String(item || "").trim();
								if (s && !L.ids.includes(s)) L.ids.push(s);
							});
						} else if ((fn === "owner") && (opLower === "=" || opLower === "in" || opLower === "equals" || opLower === "==")) {
							const arr = Array.isArray(cleanVal) ? cleanVal : [cleanVal];
							arr.forEach(item => {
								const s = String(item || "").trim();
								if (s && !L.owners.includes(s)) L.owners.push(s);
							});
						} else if ((fn === "status" || fn === "custom_status") && (opLower === "=" || opLower === "equals" || opLower === "==")) {
							L.status = String(cleanVal || "").trim() || "All";
						} else {
							const key = dt && dt !== "Quotation" ? `${dt}:${fn}` : fn;
							const exists = L.adv.some(a => (a[0] === dt || (!a[0] && dt === "Quotation")) && a[1] === fn && a[2] === op && a[3] == cleanVal);
							if (!exists) {
								L.adv.push([dt || "Quotation", fn, op, cleanVal, key]);
								const valDisplay = Array.isArray(cleanVal) ? cleanVal.join(", ") : String(cleanVal || "");
								L.advLabels.push([`${getFieldLabel(dt, fn)} ${op}`, valDisplay]);
							}
						}
					});
				}
			}

			// Preload customer labels
			if (L.custs && L.custs.length) {
				L.custLabel = L.custLabel || {};
				const missing = L.custs.filter(v => !L.custLabel[v]);
				if (missing.length) {
					try {
						const custs = await frappe.db.get_list("Customer", {
							fields: ["name", "customer_name"],
							filters: { name: ["in", missing] },
							limit: missing.length
						});
						(custs || []).forEach(c => { L.custLabel[c.name] = c.customer_name || c.name; });
					} catch (e) {}
					missing.forEach(v => { if (!L.custLabel[v]) L.custLabel[v] = v; });
				}
			}

			// Preload owner labels
			if (L.owners && L.owners.length) {
				L.ownerLabel = L.ownerLabel || {};
				const missingOwners = L.owners.filter(v => !L.ownerLabel[v]);
				if (missingOwners.length) {
					try {
						const users = await frappe.db.get_list("User", {
							fields: ["name", "full_name"],
							filters: { name: ["in", missingOwners] },
							limit: missingOwners.length
						});
						(users || []).forEach(u => { L.ownerLabel[u.name] = u.full_name || u.name; });
					} catch (e) {}
					missingOwners.forEach(v => { if (!L.ownerLabel[v]) L.ownerLabel[v] = v; });
				}
			}

			this.saveListState(false);
		}

		this.updateUrlWithFilters();
	}

	saveListState(updateUrl = true) {
		try {
			if (!this.ls) return;
			const data = {
				sort: this.ls.sort,
				dir: this.ls.dir,
				page: this.ls.page,
				per: this.ls.per,
				status: this.ls.status,
				ids: this.ls.ids || [],
				custs: this.ls.custs || [],
				custLabel: this.ls.custLabel || {},
				custMeta: this.ls.custMeta || {},
				owners: this.ls.owners || [],
				ownerLabel: this.ls.ownerLabel || {},
				adv: this.ls.adv || [],
				advLabels: this.ls.advLabels || [],
				activeSaved: this.ls.activeSaved || null,
				activeSig: this.ls.activeSig || null
			};
			sessionStorage.setItem("quote_list_v3_state", JSON.stringify(data));
			localStorage.setItem("quote_list_v3_state", JSON.stringify(data));
			if (updateUrl) {
				this.updateUrlWithFilters();
			}
		} catch (e) { }
	}

	listFilters() {
		const L = this.listState(), f = [];
		if (L.ids && L.ids.length) f.push(["Quotation", "name", "in", L.ids]);
		if (L.custs && L.custs.length) f.push(["Quotation", "customer_name", "in", L.custs]);
		if (L.owners && L.owners.length) f.push(["Quotation", "owner", "in", L.owners]);
		if (L.status && L.status !== "All") f.push(["Quotation", "status", "=", L.status]);
		(L.adv || []).forEach((c) => {
			if (c.length >= 4) {
				f.push([c[0], c[1], c[2], c[3]]);
			} else {
				f.push(["Quotation", c[0], c[1], c[2]]);
			}
		});
		return f;
	}

	brandColor(s) {
		const pal = QLV3_CUST_PALETTE;
		return pal[Math.abs((s || "").length) % pal.length];
	}

	/* ==========================================================================
	   Filter Toolbar & Pick Popups
	   ========================================================================== */
	renderListBar() {
		const L = this.listState();
		const $f = this.$content.find('#qlv3-list [data-l="fbtns"]');
		const chev = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6l6 -6"></path></svg>`;
		const bd = (n) => (n ? `<span class="bd">${n}</span>` : "");

		$f.html(`
			<span class="qlv3-fb"><button class="qlv3-fbtn ${L.ids && L.ids.length ? "on" : ""}" data-pick="id"><span class="lbl">ID</span>${bd(L.ids ? L.ids.length : 0)}${chev}</button></span>
			<span class="qlv3-fb"><button class="qlv3-fbtn ${L.custs && L.custs.length ? "on" : ""}" data-pick="cust"><span class="lbl">Customer</span>${bd(L.custs ? L.custs.length : 0)}${chev}</button></span>
			<span class="qlv3-fb"><button class="qlv3-fbtn ${L.owners && L.owners.length ? "on" : ""}" data-pick="owner"><span class="lbl">Owner</span>${bd(L.owners ? L.owners.length : 0)}${chev}</button></span>
		`);

		$f.off("click.qlv3f").on("click.qlv3f", "[data-pick]", (e) => {
			e.stopPropagation();
			const kind = $(e.currentTarget).data("pick");
			const $host = $(e.currentTarget).parent();
			const wasOpen = $host.find(".qlv3-pop").length;
			this.closePopups(true);
			if (!wasOpen) this.openListPick(kind, $host);
		});

		// Close popups on click outside
		$(document).off("click.qlv3pop").on("click.qlv3pop", (e) => {
			if (!$(e.target).closest(".qlv3-fb").length) {
				this.closePopups(true);
			}
		});

		this.renderAdvButton();
		this.renderResultCount();
	}

	renderResultCount() {
		const total = this.totalCount !== undefined ? this.totalCount : 0;
		this.$content.find('#qlv3-list [data-l="resultText"]').text(`${Number(total).toLocaleString()} result${total === 1 ? "" : "s"}`);
	}

	adjustPopupPosition($pop) {
		if (!$pop || !$pop.length) return;
		const winW = $(window).width() || window.innerWidth || 1200;
		if (winW <= 768) {
			$pop.css({ left: "", right: "", "max-width": "", width: "" });
			return;
		}
		$pop.css({ left: "", right: "", "max-width": "" });

		const isAdv = $pop.hasClass("qlv3-adv") || $pop.hasClass("olv3-adv");
		const rect = $pop[0].getBoundingClientRect();
		if (rect.right > winW - 12) {
			$pop.css({ left: "auto", right: "0" });
		}
		const r2 = $pop[0].getBoundingClientRect();
		if (r2.left < 10) {
			const maxW = isAdv ? Math.min(500, winW - 20) : Math.min(320, winW - 20);
			$pop.css({ left: "0", right: "auto", "max-width": maxW + "px" });
		}
	}

	closePopups(applyPending = true) {
		if (this._activePickClose) {
			const fn = this._activePickClose;
			this._activePickClose = null;
			fn(applyPending);
			return;
		}
		this.$content.find("#qlv3-list .qlv3-pop").remove();
	}

	async openListPick(kind, $host) {
		const esc = frappe.utils.escape_html, L = this.listState();
		const ini = (s) => (s || "?").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
		L.custLabel = L.custLabel || {};
		L.ownerLabel = L.ownerLabel || {};

		// ---- Status: single choice with dynamic counts
		if (kind === "status") {
			let statuses = this.dynamicStatuses;
			if (!statuses || !statuses.length) {
				try {
					const res = await frappe.call({
						method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.get_quotation_list_data",
						args: { page: 1, per: 1 }
					});
					if (res && res.message && res.message.statuses) {
						statuses = res.message.statuses;
						this.dynamicStatuses = statuses;
					}
				} catch (e) { }
			}
			statuses = (statuses || []).slice();
			const totalAll = statuses.reduce((t, s) => t + (s.count || 0), 0);
			const allOpt = { status: "All", color: "#c3c9de", count: totalAll };

			// Show selected status at the top after All, then remaining statuses in order
			let opts = [];
			if (L.status && L.status !== "All") {
				const sel = statuses.filter(s => s.status === L.status);
				const rest = statuses.filter(s => s.status !== L.status);
				opts = [allOpt, ...sel, ...rest];
			} else {
				opts = [allOpt, ...statuses];
			}

			const $p = $(`<span class="qlv3-pop qlv3-pop-status">${opts.map((s) => `
				<button class="op ${L.status === s.status ? "on" : ""}" data-st="${esc(s.status)}">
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
				// If clicking the already selected status, deselect to All
				L.status = (chosen === L.status) ? "All" : chosen;
				L.page = 1;
				L.activeSaved = null;
				this.saveListState();
				$p.remove();
				this.renderList();
			});
			return;
		}

		// ---- ID / Customer / Owner: searchable multi-select
		const key = kind === "id" ? "ids" : kind === "cust" ? "custs" : "owners";
		const picked = (L[key] || []).map((v) => String(v));
		let isDirty = false;

		// Preload any missing labels/details for picked items so they show their metadata properly
		L.idDetails = L.idDetails || {};
		L.custLabel = L.custLabel || {};
		L.custMeta = L.custMeta || {};
		if (kind === "id" && picked.length) {
			const missing = picked.filter(v => !L.idDetails[v]);
			if (missing.length) {
				let quotes = [];
				try {
					const r = await frappe.call({
						method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.search_quotation_ids",
						args: { txt: "" }
					});
					quotes = ((r && r.message) || []).filter(q => missing.includes(q.name));
				} catch (e) {
					quotes = await frappe.db.get_list("Quotation", {
						fields: ["name", "customer_name", "party_name", "creation", "owner"],
						filters: { name: ["in", missing] },
						limit: missing.length
					}).catch(() => []);
				}
				const ownersToFetch = [...new Set(quotes.map(r => r.owner).filter(Boolean))].filter(u => !L.ownerLabel[u]);
				if (ownersToFetch.length) {
					const users = await frappe.db.get_list("User", {
						fields: ["name", "full_name"],
						filters: { name: ["in", ownersToFetch] },
						limit: ownersToFetch.length
					}).catch(() => []);
					users.forEach(u => { L.ownerLabel[u.name] = u.full_name || u.name; });
				}
				quotes.forEach(q => {
					const cust = q.customer_name || q.party_name || "";
					let cp = (L.ownerLabel && L.ownerLabel[q.owner]) || (frappe.user_info && frappe.user_info(q.owner) && frappe.user_info(q.owner).fullname) || q.owner || "";
					if (cp && cp.includes("@")) cp = cp.split("@")[0].replace(".", " ").replace(/\b\w/g, c => c.toUpperCase());
					let cd = "";
					try {
						cd = (frappe.datetime && frappe.datetime.str_to_user) ? frappe.datetime.str_to_user(q.creation) : new Date(q.creation).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
					} catch (e) {
						cd = String(q.creation || "").split(" ")[0];
					}
					L.idDetails[q.name] = { cust, created_date: cd, created_person: cp };
				});
			}
		} else if (kind === "cust" && picked.length) {
			const missing = picked.filter(v => !L.custLabel[v] || !L.custMeta[v]);
			if (missing.length) {
				let custs = [];
				try {
					const r = await frappe.call({
						method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.search_customers_for_list_filter",
						args: { names: JSON.stringify(missing) }
					});
					custs = (r && r.message) ? r.message : [];
				} catch (e) {
					const rawCusts = await frappe.db.get_list("Customer", {
						fields: ["name", "customer_name", "account_manager", "territory"],
						filters: { name: ["in", missing] },
						limit: missing.length
					}).catch(() => []);
					custs = rawCusts.map(c => {
						const t = c.customer_name || c.name;
						const sub = [c.account_manager, c.territory, (c.customer_name && c.customer_name !== c.name ? c.name : "")].filter(Boolean).join(" · ");
						return { v: String(c.name), t, s: sub, am: c.account_manager || "", territory: c.territory || "" };
					});
				}
				custs.forEach(c => {
					L.custLabel[c.v] = c.t || c.v;
					L.custMeta[c.v] = { s: c.s || "", am: c.am || "", territory: c.territory || "" };
				});
			}
		} else if (kind === "owner" && picked.length) {
			const missing = picked.filter(v => !L.ownerLabel[v]);
			if (missing.length) {
				const users = await frappe.db.get_list("User", {
					fields: ["name", "full_name"],
					filters: { name: ["in", missing] },
					limit: missing.length
				}).catch(() => []);
				users.forEach(u => { L.ownerLabel[u.name] = u.full_name || u.name; });
			}
		}

		const placeholder = kind === "id" ? "Search ID, customer, date, creator" : kind === "cust" ? "Search customer, manager, territory" : "Search owner or user";
		const $p = $(`<span class="qlv3-pop ${kind === "id" ? "qlv3-pop-id" : ""}">
			<span class="q">
				<input placeholder="${placeholder}" autocomplete="off">
				<button class="qlv3-q-clear" type="button" style="display:none;" title="Clear search" aria-label="Clear search">×</button>
			</span>
			<span class="ls"><span class="none">Loading…</span></span>
			<span class="ft"><button class="clr">Clear</button><button class="ok">Done</button></span></span>`).appendTo($host);
		this.adjustPopupPosition($p);
		$p.on("click", (e) => e.stopPropagation());

		const search = async (q) => {
			let res = [];
			const qTrim = (q || "").trim();
			const qLower = qTrim.toLowerCase();

			if (kind === "id") {
				try {
					const r = await frappe.call({
						method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.search_quotation_ids",
						args: { txt: qTrim }
					});
					res = (r && r.message) ? r.message : [];
				} catch (e) {
					res = await frappe.db.get_list("Quotation", {
						fields: ["name", "customer_name", "party_name", "creation", "owner"],
						or_filters: qTrim ? [
							["name", "like", `%${qTrim}%`],
							["customer_name", "like", `%${qTrim}%`],
							["party_name", "like", `%${qTrim}%`],
							["owner", "like", `%${qTrim}%`]
						] : [],
						order_by: "modified desc", limit: 50,
					}).catch(() => []);
				}

				const ownersToFetch = [...new Set(res.map(r => r.owner).filter(Boolean))].filter(u => !L.ownerLabel[u]);
				if (ownersToFetch.length) {
					const users = await frappe.db.get_list("User", {
						fields: ["name", "full_name"],
						filters: { name: ["in", ownersToFetch] },
						limit: ownersToFetch.length
					}).catch(() => []);
					users.forEach(u => { L.ownerLabel[u.name] = u.full_name || u.name; });
				}

				const cleanPerson = (u) => {
					if (!u) return "";
					const lbl = (L.ownerLabel && L.ownerLabel[u]) || (frappe.user_info && frappe.user_info(u) && frappe.user_info(u).fullname) || u;
					if (lbl.includes("@")) {
						return lbl.split("@")[0].replace(".", " ").replace(/\b\w/g, c => c.toUpperCase());
					}
					return lbl;
				};

				const formatCreateDate = (d) => {
					if (!d) return "";
					try {
						if (frappe.datetime && frappe.datetime.str_to_user) {
							return frappe.datetime.str_to_user(d);
						}
						const dt = new Date(d);
						return dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
					} catch (e) {
						return String(d).split(" ")[0];
					}
				};

				res = res.map((r) => {
					const cust = r.customer_name || r.party_name || "";
					const createdPerson = cleanPerson(r.owner);
					const createdDate = formatCreateDate(r.creation);
					L.idDetails[r.name] = { cust, created_date: createdDate, created_person: createdPerson };
					return {
						v: String(r.name),
						t: r.name,
						s: cust,
						cust: cust,
						created_date: createdDate,
						created_person: createdPerson,
						subject: r.subject || r.title || ""
					};
				});

				if (qTrim) {
					res = res.filter(r => {
						const haystack = (
							String(r.v || "") + " " +
							String(r.t || "") + " " +
							String(r.s || "") + " " +
							String(r.cust || "") + " " +
							String(r.created_date || "") + " " +
							String(r.created_person || "") + " " +
							String(r.subject || "")
						).toLowerCase();
						return haystack.includes(qLower);
					});
				}
			} else if (kind === "cust") {
				try {
					const r = await frappe.call({
						method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.search_customers_for_list_filter",
						args: { txt: qTrim }
					});
					res = (r && r.message) ? r.message : [];
				} catch (e) {
					const rawCusts = await frappe.db.get_list("Customer", {
						fields: ["name", "customer_name", "account_manager", "territory"],
						or_filters: qTrim ? [
							["name", "like", `%${qTrim}%`],
							["customer_name", "like", `%${qTrim}%`],
							["territory", "like", `%${qTrim}%`],
							["account_manager", "like", `%${qTrim}%`]
						] : [],
						filters: { disabled: 0 }, order_by: "customer_name asc", limit: 50,
					}).catch(() => []);
					res = rawCusts.map((r) => {
						const t = r.customer_name || r.name;
						const sub = [r.account_manager, r.territory, (r.customer_name && r.customer_name !== r.name ? r.name : "")].filter(Boolean).join(" · ");
						return { v: String(r.name), t, s: sub, am: r.account_manager || "", territory: r.territory || "" };
					});
				}
				res.forEach((r) => {
					L.custLabel[r.v] = r.t;
					L.custMeta[r.v] = { s: r.s || "", am: r.am || "", territory: r.territory || "" };
				});
			} else if (kind === "owner") {
				try {
					const users = await frappe.db.get_list("User", {
						fields: ["name", "full_name"],
						filters: { enabled: 1, user_type: "System User" },
						or_filters: qTrim ? [["name", "like", `%${qTrim}%`], ["full_name", "like", `%${qTrim}%`]] : [],
						order_by: "full_name asc", limit: 50,
					});
					res = users.map((u) => ({
						v: String(u.name),
						t: u.full_name ? `${u.full_name}` : u.name,
						s: u.full_name ? u.name : ""
					}));
					res.forEach((r) => { L.ownerLabel[r.v] = r.t; });
				} catch (e) {
					res = [];
				}
			}

			// Ensure all already-picked items are in res (if matching search or no search query)
			picked.forEach((v) => {
				if (!res.some((r) => String(r.v) === String(v))) {
					const meta = kind === "cust" ? (L.custMeta[v] || {}) : null;
					const t = kind === "cust" ? (L.custLabel[v] || v) : kind === "owner" ? (L.ownerLabel[v] || v) : v;
					const s = kind === "cust" ? (meta.s || "") : kind === "owner" ? v : "";
					const idDetail = (kind === "id" && L.idDetails && L.idDetails[v]) ? L.idDetails[v] : null;
					const cust = idDetail ? idDetail.cust : "";
					const created_date = idDetail ? idDetail.created_date : "";
					const created_person = idDetail ? idDetail.created_person : "";
					if (!qLower || (v + "").toLowerCase().includes(qLower) || (t + "").toLowerCase().includes(qLower) || (s + "").toLowerCase().includes(qLower) || (cust + "").toLowerCase().includes(qLower) || (created_person + "").toLowerCase().includes(qLower)) {
						res.push({
							v: String(v),
							t,
							s,
							am: meta ? (meta.am || "") : "",
							territory: meta ? (meta.territory || "") : "",
							cust,
							created_date,
							created_person
						});
					}
				}
			});

			// Show SELECTED options first at the top, followed by remaining options in orderwise sequence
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

			const finalRes = selectedItems.concat(unselectedItems);
			draw(finalRes);
		};

		const draw = (res) => {
			$p.find(".ls").html(res.length ? res.map((r) => {
				const on = picked.includes(String(r.v)), c = this.brandColor(r.t);
				if (kind === "id") {
					return `<button class="op ${on ? "on" : ""}" data-v="${esc(r.v)}" style="align-items: flex-start; padding: 8px 12px; border-bottom: 1px solid #f1f3f8;">
						<span class="qlv3-lck ${on ? "on" : ""}" style="margin-top: 2px;">${on ? "✓" : ""}</span>
						<span style="min-width: 0; text-align: left; flex-grow: 1; display: flex; flex-direction: column; gap: 2px;">
							<b style="display: block; font-size: 12px; font-weight: 700; color: #2f4de0;">${esc(r.t)}</b>
							<span style="display: block; font-size: 11px; color: #334155; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;"><span style="color: #8a90ad; font-weight: 500;">Customer: </span>${esc(r.cust || r.s || "—")}</span>
							<span style="display: block; font-size: 11px; color: #475569; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;"><span style="color: #8a90ad; font-weight: 500;">Created date: </span>${esc(r.created_date || "—")}</span>
							<span style="display: block; font-size: 11px; color: #475569; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;"><span style="color: #8a90ad; font-weight: 500;">Created person: </span>${esc(r.created_person || "—")}</span>
						</span>
					</button>`;
				}
				const tipParts = [r.t];
				if (kind === "cust") {
					if (r.am) tipParts.push(`Account Manager: ${r.am}`);
					if (r.territory) tipParts.push(`Territory: ${r.territory}`);
					if (!r.am && !r.territory && r.s) tipParts.push(r.s);
				} else if (r.s) {
					tipParts.push(r.s);
				}
				return `<button class="op ${on ? "on" : ""}" data-v="${esc(r.v)}" title="${esc(tipParts.join(" · "))}">
					<span class="qlv3-lck ${on ? "on" : ""}">${on ? "✓" : ""}</span>
					${kind === "cust" || kind === "owner" ? `<span class="av" style="background:${c[0]};color:${c[1]}">${esc(ini(r.t))}</span>` : ""}
					<span style="min-width:0;flex-grow:1"><b style="${kind === "id" ? "color:#2f4de0" : ""}">${esc(r.t)}</b>${r.s ? `<span class="s">${esc(r.s)}</span>` : ""}</span>
				</button>`;
			}).join("") : `<span class="none">No matches</span>`);
		};

		$p.on("click", "[data-v]", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const v = String($(e.currentTarget).attr("data-v") || "");
			const i = picked.indexOf(v);
			if (i >= 0) {
				picked.splice(i, 1);
			} else {
				picked.push(v);
			}
			isDirty = true;
			const on = i < 0;
			$(e.currentTarget).toggleClass("on", on).find(".qlv3-lck").toggleClass("on", on).text(on ? "✓" : "");
		});

		const apply = () => {
			this._activePickClose = null;
			L[key] = picked.slice();
			L.page = 1;
			L.activeSaved = null;
			this.saveListState();
			$p.remove();
			this.renderList();
		};

		this._activePickClose = (shouldApply) => {
			if (shouldApply && isDirty) {
				apply();
			} else {
				$p.remove();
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
		const $qClr = $p.find(".qlv3-q-clear");

		$qInp.on("input", (e) => {
			clearTimeout(t);
			const val = e.target.value;
			$qClr.toggle(Boolean(val && val.length > 0));
			const q = val.trim();
			t = setTimeout(() => search(q), 250);
		}).on("keydown", (e) => {
			if (e.key === "Enter") apply();
			else if (e.key === "Escape") {
				if ($qInp.val()) {
					e.stopPropagation();
					$qInp.val("");
					$qClr.hide();
					search("");
				}
			}
		}).trigger("focus");

		$qClr.on("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			$qInp.val("").trigger("focus");
			$qClr.hide();
			search("");
		});

		search("");
	}

	/* ==========================================================================
	   Advanced Filters (Fields, Ops, Values, Drawer/Popup)
	   ========================================================================== */
	/* ==========================================================================
	   Advanced Filters (Fields, Ops, Values, Searchable Dropdown & Autocomplete)
	   ========================================================================== */
	async advFieldList() {
		if (this.advFields) return this.advFields;
		await new Promise((res) => frappe.model.with_doctype("Quotation", res));
		const OK = ["Data", "Link", "Select", "Date", "Datetime", "Currency", "Int", "Float", "Percent", "Check", "Small Text", "Text", "Long Text", "Dynamic Link", "Autocomplete", "Duration", "Rating"];
		const meta = frappe.get_meta("Quotation");

		const stdParentFields = [
			{ doctype: "Quotation", fieldname: "name", key: "name", label: "ID", fieldtype: "Link", options: "Quotation" },
			{ doctype: "Quotation", fieldname: "customer_name", key: "customer_name", label: "Customer Name", fieldtype: "Data" },
			{ doctype: "Quotation", fieldname: "party_name", key: "party_name", label: "Customer", fieldtype: "Link", options: "Customer" },
			{ doctype: "Quotation", fieldname: "status", key: "status", label: "Status", fieldtype: "Select" },
			{ doctype: "Quotation", fieldname: "grand_total", key: "grand_total", label: "Grand Total", fieldtype: "Currency" },
			{ doctype: "Quotation", fieldname: "net_total", key: "net_total", label: "Net Total", fieldtype: "Currency" },
			{ doctype: "Quotation", fieldname: "valid_till", key: "valid_till", label: "Valid Till", fieldtype: "Date" },
			{ doctype: "Quotation", fieldname: "transaction_date", key: "transaction_date", label: "Date", fieldtype: "Date" },
			{ doctype: "Quotation", fieldname: "opportunity", key: "opportunity", label: "Opportunity", fieldtype: "Link", options: "Opportunity" },
			{ doctype: "Quotation", fieldname: "owner", key: "owner", label: "Created By", fieldtype: "Link", options: "User" },
			{ doctype: "Quotation", fieldname: "creation", key: "creation", label: "Created Date", fieldtype: "Datetime" },
			{ doctype: "Quotation", fieldname: "modified", key: "modified", label: "Last Modified Date", fieldtype: "Datetime" },
			{ doctype: "Quotation", fieldname: "modified_by", key: "modified_by", label: "Last Modified By", fieldtype: "Link", options: "User" },
			{ doctype: "Quotation", fieldname: "payment_terms_template", key: "payment_terms_template", label: "Payment Terms", fieldtype: "Link", options: "Payment Terms Template" },
			{ doctype: "Quotation", fieldname: "order_type", key: "order_type", label: "Order Type", fieldtype: "Select" },
		];
		const stdFieldNames = new Set(stdParentFields.map((f) => f.fieldname));

		const parentFields = stdParentFields.concat(
			(meta.fields || [])
				.filter((f) => OK.includes(f.fieldtype) && f.label && !f.hidden && !stdFieldNames.has(f.fieldname))
				.map((f) => ({
					doctype: "Quotation",
					fieldname: f.fieldname,
					key: f.fieldname,
					label: f.label,
					fieldtype: f.fieldtype,
					options: f.options
				}))
		).sort((a, b) => a.label.localeCompare(b.label));

		// Child table fields (Quotation Item, Payment Schedule, etc.)
		const childTables = (meta.fields || []).filter((f) => f.fieldtype === "Table" && f.options);
		const childFields = [];

		for (const t of childTables) {
			try {
				await new Promise((res) => frappe.model.with_doctype(t.options, res));
				const cmeta = frappe.get_meta(t.options);
				const groupLabel = t.label || t.options;
				(cmeta.fields || [])
					.filter((cf) => OK.includes(cf.fieldtype) && cf.label && !cf.hidden)
					.forEach((cf) => {
						childFields.push({
							doctype: t.options,
							fieldname: cf.fieldname,
							key: `${t.options}:${cf.fieldname}`,
							label: `${groupLabel}: ${cf.label}`,
							fieldtype: cf.fieldtype,
							options: cf.options,
							is_child: true,
							table_field: t.fieldname
						});
					});
			} catch (e) { }
		}

		childFields.sort((a, b) => a.label.localeCompare(b.label));
		this.advFields = parentFields.concat(childFields);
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

	renderAdvButton() {
		const L = this.listState();
		const $slot = this.$content.find('#qlv3-list [data-l="more"]');
		const n = (L.adv || []).length;
		const chev = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6l6 -6"></path></svg>`;

		$slot.html(`<span class="qlv3-fb" data-l="advwrap"><button class="qlv3-fbtn ${n ? "on" : ""}" data-l="advbtn">
			<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 6h16M7 12h10M10 18h4"></path></svg>
			<span class="lbl">Filter</span>${n ? `<span class="bd">${n}</span>` : ""}${chev}</button></span>`);

		$slot.find('[data-l="advbtn"]').on("click", (e) => {
			e.stopPropagation();
			const $w = $slot.find('[data-l="advwrap"]');
			const open = $w.find(".qlv3-pop").length;
			this.closePopups(true);
			if (!open) this.openAdv($w);
		});

		this.renderSavedButton();
	}

	async openAdv($host) {
		const esc = frappe.utils.escape_html, L = this.listState();
		if (!this.fiscalYears) {
			this.fiscalYears = await frappe.db.get_list("Fiscal Year", {
				fields: ["name", "year_start_date", "year_end_date"],
				order_by: "year_start_date desc",
				limit: 10
			}).catch(() => []);
		}

		const fields = await this.advFieldList();
		const fmeta = (fn) => fields.find((f) => f.key === fn || f.fieldname === fn || (f.doctype + ":" + f.fieldname) === fn) || fields[0];

		// working copy: [key, op, value]
		const rows = (L.adv || []).map((c) => {
			let key = c[0];
			let op = c[1];
			let val = c[2];
			if (c.length >= 4 && c[0] && c[1]) {
				if (c[0] !== "Quotation") {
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

		const $p = $(`<span class="qlv3-pop qlv3-adv">
			<span class="hd"><b>Advanced filter</b><span>All conditions must match</span></span>
			<span class="rows"></span>
			<span class="af"><button class="clr">Clear all</button><span class="qlv3-adv-acts"><button class="cc">Cancel</button><button class="sv" type="button"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>Save as Filter</button><button class="ap">Apply</button></span></span>
		</span>`).appendTo($host);
		this.adjustPopupPosition($p);
		$p.on("click", (e) => e.stopPropagation());

		const valInput = (f, op, v) => {
			const opLower = String(op || "").toLowerCase();
			if (opLower === "is") {
				return `<select data-k="v"><option value="set" ${v === "set" ? "selected" : ""}>set</option><option value="not set" ${v === "not set" ? "selected" : ""}>not set</option></select>`;
			}
			if (opLower === "fiscal year") {
				const fys = this.fiscalYears && this.fiscalYears.length ? this.fiscalYears.map(fy => fy.name) : ["2026-2027", "2025-2026", "2024-2025", "2023-2024", "2022-2023"];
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
					["this calendar quarter", "This Calendar Quarter"],
					["last calendar quarter", "Last Calendar Quarter"],
					["next calendar quarter", "Next Calendar Quarter"],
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
					<input ${isNum ? 'type="number"' : 'type="text"'} data-k="v_start" value="${esc(v0)}" placeholder="${isNum ? 'Min' : 'From'}" style="font-size:11.5px;padding:0 6px;height:26px;border:1px solid #dde2f3;border-radius:5px;width:calc(50% - 10px);min-width:0;box-sizing:border-box;">
					<span style="font-size:11px;color:#8a90ad;flex-shrink:0;">to</span>
					<input ${isNum ? 'type="number"' : 'type="text"'} data-k="v_end" value="${esc(v1)}" placeholder="${isNum ? 'Max' : 'To'}" style="font-size:11.5px;padding:0 6px;height:26px;border:1px solid #dde2f3;border-radius:5px;width:calc(50% - 10px);min-width:0;box-sizing:border-box;">
				</span>`;
			}
			const targetDoc = (f.fieldtype === "Link" && f.options) ? f.options : (f.fieldname === "name" ? "Quotation" : null);
			if (targetDoc && !["between", "timespan", "fiscal year", "is"].includes(opLower)) {
				const valStr = Array.isArray(v) ? v.join(", ") : (v === undefined ? "" : v);
				return `<div class="qlv3-v-link-wrap">
					<input type="text" data-k="v" class="qlv3-v-link-input" data-doctype="${esc(targetDoc)}" value="${esc(valStr)}" placeholder="${["in", "not in"].includes(opLower) ? "Select or enter comma-separated" : "Select " + esc(f.label || targetDoc)}" autocomplete="off">
					<div class="qlv3-v-link-menu">
						<div class="qlv3-v-link-list"></div>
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
					<div class="qlv3-f-drop">
						<button type="button" class="qlv3-f-btn" data-act="toggle-f">
							<span class="f-txt">${esc(f.label)}</span>
							<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 9l6 6l6 -6"></path></svg>
						</button>
						<div class="qlv3-f-menu">
							<div class="qlv3-f-search-wrap">
								<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2.5"><circle cx="11" cy="11" r="8"></circle><path d="M21 21l-4.35-4.35"></path></svg>
								<input type="text" class="qlv3-f-q" placeholder="Search field..." autocomplete="off">
								<button class="qlv3-f-q-clear" type="button" style="display:none;" title="Clear search" aria-label="Clear search">×</button>
							</div>
							<div class="qlv3-f-list">
								${fields.map((x) => {
									let name = x.label;
									let tag = "";
									if (x.label && x.label.includes(": ")) {
										const parts = x.label.split(": ");
										tag = parts[0];
										name = parts.slice(1).join(": ");
									}
									const isSel = x.key === f.key;
									return `<div class="qlv3-f-opt ${isSel ? 'on' : ''}" data-val="${esc(x.key)}" title="${esc(x.label)}">
										<span class="f-name">${esc(name)}</span>
										${tag ? `<span class="f-tag">${esc(tag)}</span>` : ""}
										${isSel ? `<span class="f-chk">✓</span>` : ""}
									</div>`;
								}).join("")}
								<div class="qlv3-f-empty">No fields match</div>
							</div>
						</div>
					</div>
					<select data-k="op">${ops.map((o) => `<option value="${esc(o[0])}" ${o[0].toLowerCase() === String(r[1] || "").toLowerCase() ? "selected" : ""}>${esc(o[1])}</option>`).join("")}</select>
					${valInput(f, r[1], r[2])}
					<button class="rm" data-rm="${i}" aria-label="Remove condition">×</button>
				</span>`;
			}).join("") + `<button class="add">+ Add condition</button>`);
		};
		draw();

		$p.on("click", '[data-act="toggle-f"]', (e) => {
			e.stopPropagation();
			const $drop = $(e.currentTarget).closest(".qlv3-f-drop");
			const $cr = $(e.currentTarget).closest(".cr");
			const $menu = $drop.find(".qlv3-f-menu");
			const wasOpen = $menu.hasClass("open");
			$p.find(".qlv3-f-menu, .qlv3-v-link-menu").removeClass("open");
			$p.find(".cr").css("z-index", "");
			if (!wasOpen) {
				$cr.css("z-index", "100");
				$menu.addClass("open");
				$menu.find(".qlv3-f-q").val("").trigger("focus");
				$menu.find(".qlv3-f-q-clear").hide();
				$menu.find(".qlv3-f-opt").show();
			}
		});

		$p.on("click", ".qlv3-f-menu", (e) => e.stopPropagation());

		$p.on("input", ".qlv3-f-q", (e) => {
			const raw = String(e.target.value || "");
			const q = raw.toLowerCase().trim();
			const $menu = $(e.currentTarget).closest(".qlv3-f-menu");
			$menu.find(".qlv3-f-q-clear").toggle(Boolean(raw.length > 0));
			const $list = $menu.find(".qlv3-f-list");
			let count = 0;
			$list.find(".qlv3-f-opt").each(function () {
				const val = String($(this).data("val") || "").toLowerCase();
				const txt = $(this).text().toLowerCase();
				const match = !q || txt.includes(q) || val.includes(q);
				$(this).toggle(match);
				if (match) count++;
			});
			$list.find(".qlv3-f-empty").toggle(count === 0);
		});

		$p.on("click", ".qlv3-f-q-clear", (e) => {
			e.stopPropagation();
			const $wrap = $(e.currentTarget).closest(".qlv3-f-search-wrap");
			const $inp = $wrap.find(".qlv3-f-q");
			$inp.val("").trigger("focus");
			$(e.currentTarget).hide();
			const $menu = $wrap.closest(".qlv3-f-menu");
			$menu.find(".qlv3-f-opt").show();
			$menu.find(".qlv3-f-empty").hide();
		});

		$p.on("click", ".qlv3-f-opt", (e) => {
			e.stopPropagation();
			const i = +$(e.currentTarget).closest(".cr").data("i");
			const v = $(e.currentTarget).data("val");
			const f = fmeta(v);
			const firstOp = this.advOps(f.fieldtype)[0][0];
			const firstOpLower = String(firstOp || "").toLowerCase();
			let initVal = "";
			if (firstOpLower === "is") initVal = "set";
			else if (firstOpLower === "timespan") initVal = "this fiscal year";
			else if (firstOpLower === "fiscal year") {
				const fys = this.fiscalYears && this.fiscalYears.length ? this.fiscalYears.map(fy => fy.name) : ["2026-2027", "2025-2026", "2024-2025"];
				initVal = fys[0] || "";
			}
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
			const $inp = $wrap.find(".qlv3-v-link-input");
			const dt = $inp.data("doctype");
			const $menu = $wrap.find(".qlv3-v-link-menu");
			const $list = $wrap.find(".qlv3-v-link-list");
			$list.html(`<div class="qlv3-v-link-loading">Loading...</div>`);
			$menu.addClass("open");
			$wrap.closest(".cr").css("z-index", "100");

			frappe.call({
				type: "GET",
				method: "frappe.desk.search.search_link",
				args: { doctype: dt, txt: q || "", page_length: 25 },
				callback: (r) => {
					const items = (r && r.message) || [];
					if (!items.length) {
						$list.html(`<div class="qlv3-v-link-empty">No results found</div>`);
						return;
					}
					$list.html(items.map((item) => `
						<div class="qlv3-v-link-opt" data-val="${esc(item.value)}">
							<div class="opt-val">${esc(item.value)}</div>
							${item.description && item.description !== item.value ? `<div class="opt-desc">${esc(item.description)}</div>` : ""}
						</div>
					`).join(""));
				}
			});
		};

		$p.on("focus click", ".qlv3-v-link-input", function (e) {
			e.stopPropagation();
			const $wrap = $(this).closest(".qlv3-v-link-wrap");
			$p.find(".qlv3-f-menu").removeClass("open");
			$p.find(".qlv3-v-link-menu").not($wrap.find(".qlv3-v-link-menu")).removeClass("open");
			fetchLinkOptions($wrap, $(this).val());
		});

		$p.on("click", ".qlv3-v-link-menu", (e) => e.stopPropagation());

		$p.on("input", ".qlv3-v-link-input", function () {
			const $wrap = $(this).closest(".qlv3-v-link-wrap");
			const i = +$(this).closest(".cr").data("i");
			const val = $(this).val();
			rows[i][2] = val;
			clearTimeout(linkSearchTimer);
			linkSearchTimer = setTimeout(() => {
				const lastWord = val.includes(",") ? val.split(",").pop().trim() : val.trim();
				fetchLinkOptions($wrap, lastWord);
			}, 250);
		});

		$p.on("click", ".qlv3-v-link-opt", function (e) {
			e.stopPropagation();
			const $wrap = $(this).closest(".qlv3-v-link-wrap");
			const $inp = $wrap.find(".qlv3-v-link-input");
			const $menu = $wrap.find(".qlv3-v-link-menu");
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
			if (!$(e.target).closest(".qlv3-f-drop").length) {
				$p.find(".qlv3-f-menu.open").removeClass("open");
			}
			if (!$(e.target).closest(".qlv3-v-link-wrap").length) {
				$p.find(".qlv3-v-link-menu.open").removeClass("open");
			}
			if (!$(e.target).closest(".qlv3-f-drop, .qlv3-v-link-wrap").length) {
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
				else if (opLower === "fiscal year") {
					const fys = this.fiscalYears && this.fiscalYears.length ? this.fiscalYears.map(fy => fy.name) : ["2026-2027", "2025-2026", "2024-2025"];
					rows[i][2] = fys[0] || "";
				}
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

		$p.on("click", "[data-rm]", (e) => {
			rows.splice(+$(e.currentTarget).data("rm"), 1);
			if (!rows.length) rows.push(["grand_total", ">=", ""]);
			draw();
		});

		$p.on("click", ".add", () => {
			const firstOpt = ((fields.find(f => f.fieldname === "status") || {}).options || "").split("\n").map(s => s.trim()).filter(Boolean)[0] || "Draft";
			rows.push(["status", "=", firstOpt]);
			draw();
		});

		$p.find(".cc").on("click", () => $p.remove());

		$p.find(".clr").on("click", () => {
			L.adv = [];
			L.advLabels = [];
			L.page = 1;
			L.activeSaved = null;
			this.saveListState();
			$p.remove();
			this.renderList();
		});

		const syncAndApplyAdv = () => {
			// Ensure all values currently in DOM inputs are synced into rows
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

			L.adv = ok.map((r) => {
				const f = fmeta(r[0]);
				let val = r[2];
				const opL = String(r[1] || "").toLowerCase();
				if (["like", "not like"].includes(opL) && typeof val === "string") {
					val = `%${val}%`;
				}
				return [f.doctype || "Quotation", f.fieldname, r[1], val, f.key];
			});

			L.advLabels = ok.map((r) => {
				const f = fmeta(r[0]);
				const opTxt = (this.advOps(f.fieldtype).find((o) => o[0].toLowerCase() === String(r[1] || "").toLowerCase()) || [r[1], r[1]])[1];
				let v = r[2];
				const opL = String(r[1] || "").toLowerCase();
				if (opL === "between") {
					let v0 = Array.isArray(v) ? v[0] : "";
					let v1 = Array.isArray(v) ? v[1] : "";
					if (["Date", "Datetime"].includes(f.fieldtype)) {
						v0 = v0 ? frappe.datetime.str_to_user(v0) : "";
						v1 = v1 ? frappe.datetime.str_to_user(v1) : "";
					} else if (f.fieldtype === "Currency") {
						v0 = v0 !== "" ? format_currency(v0) : "";
						v1 = v1 !== "" ? format_currency(v1) : "";
					}
					v = `${v0 || "…"} to ${v1 || "…"}`;
				} else if (opL === "timespan") {
					const spanMap = {
						"this fiscal year": "This Fiscal Year",
						"this year": "This Fiscal Year",
						"last fiscal year": "Last Fiscal Year",
						"last year": "Last Fiscal Year",
						"next fiscal year": "Next Fiscal Year",
						"next year": "Next Fiscal Year",
						"this quarter": "This Fiscal Quarter",
						"this fiscal quarter": "This Fiscal Quarter",
						"last quarter": "Last Fiscal Quarter",
						"last fiscal quarter": "Last Fiscal Quarter",
						"next quarter": "Next Fiscal Quarter",
						"next fiscal quarter": "Next Fiscal Quarter",
						"today": "Today",
						"yesterday": "Yesterday",
						"tomorrow": "Tomorrow",
						"this week": "This Week",
						"last week": "Last Week",
						"next week": "Next Week",
						"this month": "This Month",
						"last month": "Last Month",
						"next month": "Next Month",
						"last 7 days": "Last 7 Days",
						"last 30 days": "Last 30 Days",
						"last 60 days": "Last 60 Days",
						"last 90 days": "Last 90 Days",
						"this calendar year": "This Calendar Year",
						"last calendar year": "Last Calendar Year",
						"next calendar year": "Next Calendar Year",
						"this calendar quarter": "This Calendar Quarter",
						"last calendar quarter": "Last Calendar Quarter",
						"next calendar quarter": "Next Calendar Quarter",
					};
					const vKey = String(v || "").toLowerCase();
					v = spanMap[vKey] || v;
				} else if (opL === "fiscal year") {
					v = String(v || "");
				} else {
					if (f.fieldtype === "Currency" && v !== "") v = format_currency(v);
					else if (["Date", "Datetime"].includes(f.fieldtype) && opL !== "is") v = frappe.datetime.str_to_user(v);
					else if (f.fieldtype === "Check") v = v == 1 ? "Yes" : "No";
					else if (Array.isArray(v)) v = v.join(", ");
				}
				return [`${f.label} ${opTxt}`, String(v)];
			});

			L.page = 1;
			return ok;
		};

		$p.find(".ap").on("click", () => {
			syncAndApplyAdv();
			L.activeSaved = null;
			this.saveListState();
			$p.remove();
			this.renderList();
		});

		$p.find(".sv").on("click", () => {
			syncAndApplyAdv();
			if (!this.listFilters().length) {
				frappe.msgprint(__("Please configure at least one condition before saving."));
				return;
			}
			frappe.prompt(
				[
					{
						fieldname: "filter_name",
						label: __("Filter Name"),
						fieldtype: "Data",
						reqd: 1,
						default: L.activeSaved || ""
					}
				],
				async (values) => {
					const filter_name = (values.filter_name || "").trim();
					if (!filter_name) return;
					const me = frappe.session.user;
					const filters = JSON.stringify(this.listFilters());
					await this.loadSavedFilters();
					const existing = (this.savedFilters || []).find((x) => x.filter_name === filter_name && x.for_user === me);
					if (existing) await frappe.db.set_value("List Filter", existing.name, "filters", filters);
					else await frappe.db.insert({ doctype: "List Filter", reference_doctype: "Quotation", filter_name, for_user: me, filters });
					L.activeSaved = filter_name;
					L.activeSig = filters;
					await this.loadSavedFilters(true);
					this.saveListState();
					$p.remove();
					this.renderList();
					frappe.show_alert({ message: __("Filter saved and applied"), indicator: "green" });
				},
				__("Save as Filter"),
				__("Save & Apply")
			);
		});
	}


	/* ==========================================================================
	   Saved Filters (List Filter DocType Integration)
	   ========================================================================== */
	async loadSavedFilters(force) {
		if (this.savedFilters && !force) return this.savedFilters;
		this.savedFilters = await frappe.db.get_list("List Filter", {
			fields: ["name", "filter_name", "filters", "for_user"],
			filters: { reference_doctype: "Quotation" },
			or_filters: [["for_user", "=", frappe.session.user], ["for_user", "is", "not set"]],
			order_by: "filter_name asc", limit: 100,
		}).catch(() => []);
		return this.savedFilters;
	}

	renderSavedButton() {
		const L = this.listState();
		const $slot = this.$content.find('#qlv3-list [data-l="more"]');
		const sig = JSON.stringify(this.listFilters());
		if (L.activeSaved && L.activeSig !== sig) L.activeSaved = null;

		const $w = $(`<span class="qlv3-fb" data-l="svwrap"><button class="qlv3-fbtn ${L.activeSaved ? "on" : ""}" data-l="svbtn">
			<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 7v14l-6 -4l-6 4v-14a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4z"></path></svg>
			<span class="lbl">${frappe.utils.escape_html(L.activeSaved || "Saved filters")}</span>
			<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6l6 -6"></path></svg></button></span>`).appendTo($slot);

		$w.find('[data-l="svbtn"]').on("click", (e) => {
			e.stopPropagation();
			const open = $w.find(".qlv3-pop").length;
			this.closePopups(true);
			if (!open) this.openSaved($w);
		});
	}

	async openSaved($host) {
		const esc = frappe.utils.escape_html, L = this.listState();
		const me = frappe.session.user;
		const $p = $(`<span class="qlv3-pop qlv3-sv"><span class="cap">SAVED FILTERS</span>
			<span class="q">
				<input class="qlv3-sv-q" placeholder="Search saved filters..." autocomplete="off">
				<button class="qlv3-q-clear qlv3-sv-q-clear" type="button" style="display:none;" title="Clear search" aria-label="Clear search">×</button>
			</span>
			<span class="lst"><span class="none">Loading…</span></span>
			<span class="save"><span class="lb">Save current filters</span>
			<span class="qlv3-sv-save-row"><input placeholder="${this.listFilters().length ? "e.g. High Margin Quotes" : "Apply some filters first"}"><button disabled>Save</button></span></span></span>`).appendTo($host);
		this.adjustPopupPosition($p);
		$p.on("click", (e) => e.stopPropagation());

		const fields = await this.advFieldList();
		const label = (fn) => (fields.find((f) => f.fieldname === fn || f.key === fn) || { label: fn }).label;

		const describe = (arr) => arr.map((c) => {
			const [, fn, op, v] = c;
			let val = '';
			if (Array.isArray(v)) {
				const clean = v.filter((x) => x !== null && x !== undefined && x !== "");
				val = clean.length > 2 ? `${clean.length} selected` : clean.join(", ");
			} else {
				val = String(v === null || v === undefined ? "" : v).replace(/^%|%$/g, "");
			}
			return `${label(fn)} ${op} ${val}`;
		}).join(" · ") || "No conditions";

		const $q = $p.find(".qlv3-sv-q");
		const $qClr = $p.find(".qlv3-sv-q-clear");
		setTimeout(() => $q.trigger("focus"), 0);

		const renderListItems = () => {
			const list = this.savedFilters || [];
			const q = ($q.val() || "").trim().toLowerCase();
			if (!list.length) {
				$p.find(".lst").html(`<span class="none">No saved filters yet.</span>`);
				return;
			}
			const rowsHtml = list.reduce((acc, f) => {
				let arr = [];
				try { arr = JSON.parse(f.filters || "[]"); } catch (e) { arr = []; }
				const desc = describe(arr);
				if (q && !String(f.filter_name || "").toLowerCase().includes(q) && !desc.toLowerCase().includes(q)) {
					return acc;
				}
				const mine = f.for_user === me;
				acc.push(`<span class="it ${L.activeSaved === f.filter_name ? "on" : ""}">
					<button class="go" data-apply="${esc(f.name)}"><span class="dot"></span><span style="min-width:0">
						<b>${esc(f.filter_name)} ${mine ? "" : `<span class="sh">SHARED</span>`}</b><span class="s">${esc(desc)}</span></span></button>
					${mine ? `<button class="del" data-del="${esc(f.name)}" title="Delete">×</button>` : ""}
				</span>`);
				return acc;
			}, []);
			$p.find(".lst").html(rowsHtml.length ? rowsHtml.join("") : `<span class="none">No saved filters match.</span>`);
		};

		const draw = async (force) => {
			await this.loadSavedFilters(force);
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

		// apply a saved filter
		$p.on("click", "[data-apply]", async (e) => {
			const f = this.savedFilters.find((x) => x.name === $(e.currentTarget).data("apply"));
			let arr = [];
			try { arr = JSON.parse(f.filters || "[]"); } catch (er) { arr = []; }
			Object.assign(L, { ids: [], custs: [], owners: [], status: "All", adv: [], advLabels: [], page: 1 });
			arr.forEach((c) => {
				const [dt, fn, op, v] = c.length === 4 || c.length === 5 ? c : ["Quotation"].concat(c);
				if (fn === "name" && op === "in") L.ids = [].concat(v);
				else if ((fn === "party_name" || fn === "customer_name" || fn === "customer") && op === "in") L.custs = [].concat(v);
				else if (fn === "owner" && op === "in") L.owners = [].concat(v);
				else if (fn === "status" && op === "=") L.status = v;
				else {
					const key = dt && dt !== "Quotation" ? `${dt}:${fn}` : fn;
					L.adv.push([dt || "Quotation", fn, op, v, key]);
					L.advLabels.push([`${label(fn)} ${op}`, Array.isArray(v) ? v.join(", ") : String(v).replace(/^%|%$/g, "")]);
				}
			});
			if (L.custs.length) {
				const names = await frappe.db.get_list("Customer", { fields: ["name", "customer_name"], filters: { name: ["in", L.custs] }, limit: L.custs.length }).catch(() => []);
				L.custLabel = L.custLabel || {};
				names.forEach((n) => { L.custLabel[n.name] = n.customer_name || n.name; });
			}
			L.activeSaved = f.filter_name;
			L.activeSig = JSON.stringify(this.listFilters());
			this.saveListState();
			$p.remove();
			this.renderList();
		});

		$p.on("click", "[data-del]", async (e) => {
			const name = $(e.currentTarget).data("del");
			const f = this.savedFilters.find((x) => x.name === name);
			const fName = f ? f.filter_name : name;
			frappe.confirm(
				__("Are you sure you want to delete filter {0}?", [`<b>${frappe.utils.escape_html(fName)}</b>`]),
				async () => {
					await frappe.db.delete_doc("List Filter", name);
					if (L.activeSaved === fName) L.activeSaved = null;
					draw(true);
					frappe.show_alert({ message: __("Filter deleted"), indicator: "green" });
				}
			);
		});

		// save current filters
		const $in = $p.find(".save input"), $btn = $p.find(".save button");
		const canSave = () => this.listFilters().length && ($in.val() || "").trim();
		$in.on("input", () => $btn.prop("disabled", !canSave()));
		const save = async () => {
			if (!canSave()) return;
			const filter_name = $in.val().trim();
			const filters = JSON.stringify(this.listFilters());
			const existing = (this.savedFilters || []).find((x) => x.filter_name === filter_name && x.for_user === me);
			if (existing) await frappe.db.set_value("List Filter", existing.name, "filters", filters);
			else await frappe.db.insert({ doctype: "List Filter", reference_doctype: "Quotation", filter_name, for_user: me, filters });
			L.activeSaved = filter_name;
			L.activeSig = filters;
			await this.loadSavedFilters(true);
			this.saveListState();
			$p.remove();
			this.renderList();
			frappe.show_alert({ message: __("Filter saved"), indicator: "green" });
		};
		$btn.on("click", save);
		$in.on("keydown", (e) => { if (e.key === "Enter") save(); });
	}

	/* ==========================================================================
	   Filter Chips
	   ========================================================================== */
	renderListChips() {
		const esc = frappe.utils.escape_html, L = this.listState();
		const chips = []
			.concat((L.ids || []).map((v) => ["ID", v, () => { L.ids = (L.ids || []).filter((x) => String(x) !== String(v)); }]))
			.concat((L.custs || []).map((v) => ["Customer", (L.custLabel || {})[v] || v, () => { L.custs = (L.custs || []).filter((x) => String(x) !== String(v)); }]))
			.concat((L.owners || []).map((v) => ["Owner", (L.ownerLabel || {})[v] || v, () => { L.owners = (L.owners || []).filter((x) => String(x) !== String(v)); }]))
			.concat((L.status && L.status !== "All") ? [["Status", L.status, () => { L.status = "All"; }]] : [])
			.concat((L.advLabels || []).map((lab, i) => [lab[0], lab[1], () => { L.adv.splice(i, 1); L.advLabels.splice(i, 1); }]));

		const $c = this.$content.find('#qlv3-list [data-l="chips"]');
		if (!chips.length) {
			$c.empty();
			return;
		}

		$c.html(chips.map((c, i) => `<span class="qlv3-chip"><em>${esc(c[0])}</em>: ${esc(c[1])}<button data-chip="${i}" aria-label="Remove filter">×</button></span>`).join("")
			+ `<button class="clrall" data-l="clrall">Clear all</button>`);

		$c.off("click").on("click", "[data-chip]", (e) => {
			const idx = +$(e.currentTarget).data("chip");
			if (chips[idx]) chips[idx][2]();
			L.page = 1;
			L.activeSaved = null;
			this.saveListState();
			this.renderList();
		}).on("click", '[data-l="clrall"]', () => {
			Object.assign(L, { ids: [], custs: [], owners: [], status: "All", adv: [], advLabels: [], page: 1, activeSaved: null });
			this.saveListState();
			this.renderList();
		});
	}

	_checkDetailItemsMatchOpp(doc, items) {
		const me = this;
		const oppName = (doc && doc.opportunity) || "";
		const checkItems = Array.isArray(items) ? items : ((doc && doc.items) || []);

		if (!oppName) return Promise.resolve({ ok: true, mismatches: [] });

		const oppItemsFromDetail = (doc && doc._opportunity_items && Array.isArray(doc._opportunity_items) && doc._opportunity_items.length)
			? doc._opportunity_items
			: (doc && doc._opportunity_detail && Array.isArray(doc._opportunity_detail.items) ? doc._opportunity_detail.items : null);

		if (oppItemsFromDetail && oppItemsFromDetail.length) {
			const oppMap = {};
			const oppCodeMap = {};
			oppItemsFromDetail.forEach(oi => {
				const row = {
					qty: Number(oi.qty || 0),
					rate: Number(oi.rate || 0),
					name: oi.item_name || oi.item_code || oi.name
				};
				oppMap[oi.name] = row;
				if (oi.item_code && !oppCodeMap[oi.item_code]) {
					oppCodeMap[oi.item_code] = row;
				}
			});
			const mismatches = me._calculateMismatchList(checkItems, oppMap, oppCodeMap);
			return Promise.resolve({ ok: mismatches.length === 0, mismatches: mismatches });
		}

		return new Promise((resolve) => {
			frappe.call({
				method: "frappe.client.get",
				args: { doctype: "Opportunity", name: oppName },
				error: () => { resolve({ ok: true, mismatches: [] }); },
				callback: (r) => {
					const opp = r.message;
					if (!opp || !Array.isArray(opp.items)) {
						resolve({ ok: true, mismatches: [] });
						return;
					}

					const oppMap = {};
					const oppCodeMap = {};
					opp.items.forEach(oi => {
						const row = {
							qty: Number(oi.qty || 0),
							rate: Number(oi.rate || 0),
							name: oi.item_name || oi.item_code || oi.name
						};
						oppMap[oi.name] = row;
						if (oi.item_code && !oppCodeMap[oi.item_code]) {
							oppCodeMap[oi.item_code] = row;
						}
					});

					const mismatches = [];
					checkItems.forEach((it, i) => {
						const link = it.opportunity_item || "";
						let o = null;
						if (link && oppMap[link]) {
							o = oppMap[link];
						} else if (it.item_code && oppCodeMap[it.item_code]) {
							o = oppCodeMap[it.item_code];
						}
						if (!o) return;

						const qty = Number(it.qty || 0);
						const rate = Number(it.rate || 0);
						if (qty !== o.qty || rate !== o.rate) {
							mismatches.push({
								name: it.item_name || it.item_code || `Item ${i + 1}`,
								qty,
								rate,
								oQty: o.qty,
								oRate: o.rate
							});
						}
					});

					resolve({ ok: mismatches.length === 0, mismatches });
				},
				error: () => resolve({ ok: true, mismatches: [] })
			});
		});
	}

	_showItemMismatchPopup(mismatches, oppName, onProceed, onSyncAndProceed) {
		const me = this;
		const esc = frappe.utils.escape_html;
		const formatCurr = (val) => {
			const sym = (me.state && me.state.sysCurrency === "INR" || !me.state?.sysCurrency) ? "₹" : (me.state?.sysCurrency + " ");
			return sym + flt(val).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
		};

		const lines = mismatches.map(m =>
			`<div style="padding:10px 0;border-bottom:1px solid rgba(0,0,0,0.06);font-size:13px;color:#374151;">
				<strong style="color:#111827;font-size:13.5px;">${esc(me.stripHtml(m.name))}</strong><br>
				<div style="margin-top:4px;display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
					<span>Qty: <b style="color:#dc2626;">${m.qty}</b> (opp <span style="color:#2563eb;font-weight:600;">${m.oQty}</span>)</span>
					<span>·</span>
					<span>Rate: <b style="color:#dc2626;">${formatCurr(m.rate)}</b> (opp <span style="color:#2563eb;font-weight:600;">${formatCurr(m.oRate)}</span>)</span>
				</div>
			</div>`
		).join("");

		$("#qlMismatchOverlay").remove();
		const $ov = $(`
			<div id="qlMismatchOverlay" style="position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;">
				<div style="background:#fff;border-radius:16px;width:100%;max-width:540px;box-shadow:0 24px 64px rgba(0,0,0,0.22);overflow:hidden;animation:qlv3ModalPop 0.15s ease-out;display:flex;flex-direction:column;max-height:85vh;">
					<div style="padding:18px 22px;border-bottom:1px solid rgba(0,0,0,0.08);display:flex;align-items:center;justify-content:space-between;background:#fef2f2;">
						<div style="font-size:15px;font-weight:700;color:#991b1b;display:flex;align-items:center;gap:8px;">
							<i class="ti ti-alert-triangle" style="font-size:19px;color:#dc2626;"></i> Opportunity Rates Mismatch
						</div>
						<button id="qlMismatchClose" style="width:30px;height:30px;border-radius:50%;border:1px solid rgba(0,0,0,0.1);background:#fff;color:#9ca3af;cursor:pointer;font-size:15px;display:flex;align-items:center;justify-content:center;">
							<i class="ti ti-x"></i>
						</button>
					</div>
					<div style="padding:18px 22px;max-height:55vh;overflow-y:auto;flex:1;">
						<div style="font-size:13px;color:#475569;margin-bottom:12px;line-height:1.5;">
							The rates or quantities for the following items differ from Opportunity <b>${esc(oppName || "")}</b>. How would you like to proceed?
						</div>
						${lines}
					</div>
					<div style="padding:14px 22px;border-top:1px solid rgba(0,0,0,0.08);background:#f8fafc;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
						<button id="qlMismatchCancel" type="button" style="padding:8px 14px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;color:#475569;font-size:12.5px;font-weight:600;cursor:pointer;">
							Review Items
						</button>
						<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
							<button id="qlMismatchSyncAndProceed" type="button" style="padding:8px 14px;border-radius:8px;border:1px solid #bfdbfe;background:#eff6ff;color:#2563eb;font-size:12.5px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:5px;">
								<i class="ti ti-refresh" style="font-size:13px;"></i> Update Opp &amp; Create Quote
							</button>
							<button id="qlMismatchProceed" type="button" style="padding:8px 18px;border-radius:8px;border:none;background:#2563eb;color:#ffffff !important;font-size:12.5px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:5px;box-shadow:0 1px 3px rgba(37,99,235,0.3);">
								<i class="ti ti-check" style="font-size:13px;"></i> Proceed &amp; Create Quote
							</button>
						</div>
					</div>
				</div>
			</div>
		`);
		$("body").append($ov);
		const close = () => { $ov.remove(); $(document).off("keydown.qlv3mismatch"); };
		$(document).on("keydown.qlv3mismatch", (e) => { if (e.key === "Escape") close(); });
		$ov.on("click", "#qlMismatchClose", close);
		$ov.on("click", "#qlMismatchCancel", () => {
			close();
			me.wizardState.step = 3;
			me.updateWizardStepView();
		});
		$ov.on("click", "#qlMismatchProceed", () => {
			close();
			if (onProceed) onProceed();
		});
		$ov.on("click", "#qlMismatchSyncAndProceed", () => {
			close();
			if (onSyncAndProceed) onSyncAndProceed();
		});
		$ov.on("click", (e) => { if ($(e.target).is($ov)) close(); });
	}

	_showPreSubmitMismatchDialog(doc, mismatches, oppName, onSubmitSuccess) {
		const me = this;
		const esc = frappe.utils.escape_html;
		const formatCurr = (val) => {
			const sym = (me.state && me.state.sysCurrency === "INR" || !me.state?.sysCurrency) ? "₹" : (me.state?.sysCurrency + " ");
			return sym + flt(val).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
		};

		$("#qlv3PreSubmitOverlay").remove();

		const lines = mismatches.map(m => {
			const hasDisc = flt(m.discount_percentage) > 0;
			const quoteRateText = hasDisc
				? `<b style="color:#2563eb;">${formatCurr(m.rate)}</b> <span style="font-size:11px;color:#047857;background:#ecfdf5;padding:1px 6px;border-radius:4px;font-weight:600;margin-left:4px;">${m.discount_percentage}% off</span>`
				: `<b style="color:#2563eb;">${formatCurr(m.rate)}</b>`;
			const oppRateText = hasDisc
				? `<b>${formatCurr(m.oRate)}</b> <span style="font-size:11px;color:#64748b;background:#f1f5f9;padding:1px 6px;border-radius:4px;font-weight:600;margin-left:4px;">No disc</span>`
				: `<b>${formatCurr(m.oRate)}</b>`;

			return `
			<div style="padding:12px 14px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;margin-bottom:10px;">
				<div style="font-weight:700;font-size:13.5px;color:#0f172a;margin-bottom:6px;">${esc(m.name)}</div>
				<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;font-size:12.5px;">
					<div style="padding:8px 10px;background:#fff;border-radius:6px;border:1px solid #bfdbfe;">
						<div style="font-size:11px;font-weight:700;color:#2563eb;text-transform:uppercase;letter-spacing:0.3px;">This Quotation</div>
						<div style="margin-top:3px;color:#1e293b;">Qty: <b>${m.qty}</b> · Rate: ${quoteRateText}</div>
					</div>
					<div style="padding:8px 10px;background:#fff;border-radius:6px;border:1px solid #cbd5e1;">
						<div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.3px;">Opportunity (${esc(oppName)})</div>
						<div style="margin-top:3px;color:#1e293b;">Qty: <b>${m.oQty}</b> · Rate: ${oppRateText}</div>
					</div>
				</div>
			</div>
			`;
		}).join("");

		const $ov = $(`
			<div id="qlv3PreSubmitOverlay" style="position:fixed;inset:0;background:rgba(15,23,42,0.55);backdrop-filter:blur(3px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;">
				<div style="background:#fff;border-radius:16px;width:100%;max-width:560px;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.25);overflow:hidden;animation:qlv3ModalPop 0.18s cubic-bezier(0.16,1,0.3,1);">
					<!-- Header -->
					<div style="padding:16px 22px;border-bottom:1px solid rgba(0,0,0,0.08);display:flex;align-items:center;justify-content:space-between;background:#fef2f2;">
						<div style="display:flex;align-items:center;gap:10px;">
							<div style="width:34px;height:34px;border-radius:8px;background:#fee2e2;color:#dc2626;display:flex;align-items:center;justify-content:center;font-size:18px;">
								<i class="ti ti-alert-triangle"></i>
							</div>
							<div>
								<div style="font-size:15px;font-weight:700;color:#991b1b;">Opportunity Rates Mismatch</div>
								<div style="font-size:12px;color:#7f1d1d;">Quotation items differ from linked Opportunity <b style="color:#2563eb;">${esc(oppName)}</b></div>
							</div>
						</div>
						<button id="qlv3PreSubmitClose" type="button" style="width:30px;height:30px;border-radius:50%;border:1px solid rgba(0,0,0,0.1);background:#fff;color:#9ca3af;cursor:pointer;font-size:15px;display:flex;align-items:center;justify-content:center;line-height:1;">
							<i class="ti ti-x"></i>
						</button>
					</div>

					<!-- Body -->
					<div style="padding:18px 22px;overflow-y:auto;flex:1;">
						<div style="font-size:12.5px;color:#475569;margin-bottom:12px;line-height:1.5;">
							To finalize and submit this quotation, the rates must be aligned with Opportunity <b>${esc(oppName)}</b>. How would you like to proceed?
						</div>
						${lines}
					</div>

					<!-- Footer Actions -->
					<div style="padding:14px 22px;border-top:1px solid rgba(0,0,0,0.08);background:#f8fafc;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
						<div style="display:flex;align-items:center;gap:8px;">
							<button id="qlv3PreSubmitCancel" type="button" class="qlv3-btn" style="font-size:12.5px;padding:8px 14px;font-weight:600;background:#fff;color:#475569;border:1px solid #cbd5e1;border-radius:8px;cursor:pointer;transition:all 0.15s ease;">Cancel</button>
							<a href="/app/opp-list-v3/${encodeURIComponent(oppName)}" target="_blank" class="qlv3-btn" style="font-size:12px;padding:8px 12px;text-decoration:none;display:inline-flex;align-items:center;gap:5px;color:#475569;border:1px solid #cbd5e1;background:#fff;border-radius:8px;font-weight:500;transition:all 0.15s ease;" title="View or edit source opportunity">
								<i class="ti ti-external-link"></i> Open ${esc(oppName)}
							</a>
						</div>
						<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
							<button id="qlv3PreSubmitRevert" type="button" class="qlv3-btn" style="font-size:12.5px;padding:8px 14px;font-weight:600;color:#dc2626;border:1px solid #fecaca;background:#fff;border-radius:8px;cursor:pointer;display:inline-flex;align-items:center;gap:5px;transition:all 0.15s ease;" title="Reset quotation rates to match Opportunity and submit">
								<i class="ti ti-rotate-2" style="font-size:14px;"></i> Revert to Opp &amp; Submit
							</button>
							<button id="qlv3PreSubmitSyncOnly" type="button" class="qlv3-btn" style="font-size:12.5px;padding:8px 14px;font-weight:600;color:#2563eb;border:1px solid #bfdbfe;background:#eff6ff;border-radius:8px;cursor:pointer;display:inline-flex;align-items:center;gap:5px;transition:all 0.15s ease;" title="Update Opportunity rates to match Quotation without submitting yet">
								<i class="ti ti-refresh" style="font-size:14px;"></i> Update Opp Only
							</button>
							<button id="qlv3PreSubmitSync" type="button" class="qlv3-btn" style="font-size:12.5px;padding:8px 18px;font-weight:600;display:inline-flex;align-items:center;gap:6px;background:#2563eb;color:#ffffff !important;border:1px solid #2563eb;border-radius:8px;cursor:pointer;box-shadow:0 1px 3px rgba(37,99,235,0.3);transition:all 0.15s ease;" title="Update Opportunity rates to match this Quotation and submit">
								<i class="ti ti-check" style="font-size:14px;color:#ffffff;"></i> Update Opp &amp; Submit
							</button>
						</div>
					</div>
				</div>
			</div>
		`).appendTo("body");

		const close = () => { $ov.remove(); $(document).off("keydown.qlv3presub"); };
		$(document).on("keydown.qlv3presub", (e) => { if (e.key === "Escape") close(); });
		$ov.find("#qlv3PreSubmitClose, #qlv3PreSubmitCancel").on("click", close);

		// Button hover styles
		$ov.find("#qlv3PreSubmitSync").hover(
			function() { $(this).css({ "background": "#1d4ed8", "border-color": "#1d4ed8" }); },
			function() { $(this).css({ "background": "#2563eb", "border-color": "#2563eb" }); }
		);
		$ov.find("#qlv3PreSubmitSyncOnly").hover(
			function() { $(this).css({ "background": "#dbeafe", "border-color": "#93c5fd" }); },
			function() { $(this).css({ "background": "#eff6ff", "border-color": "#bfdbfe" }); }
		);
		$ov.find("#qlv3PreSubmitRevert").hover(
			function() { $(this).css({ "background": "#fef2f2", "border-color": "#f87171" }); },
			function() { $(this).css({ "background": "#ffffff", "border-color": "#fecaca" }); }
		);
		$ov.find("#qlv3PreSubmitCancel").hover(
			function() { $(this).css({ "background": "#f1f5f9", "border-color": "#94a3b8" }); },
			function() { $(this).css({ "background": "#ffffff", "border-color": "#cbd5e1" }); }
		);

		// 1. Update Opportunity & Submit
		$ov.find("#qlv3PreSubmitSync").on("click", async function() {
			const $btn = $(this);
			$btn.prop("disabled", true).text("Syncing & Submitting…");
			try {
				const res = await frappe.call({
					method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.submit_quotation",
					args: { name: doc.name, sync_opp: 1 }
				});
				if (res && res.message && (res.message.status === "success" || res.message.docstatus === 1)) {
					close();
					frappe.show_alert({
						message: __("Opportunity {0} updated and Quotation submitted successfully!", [oppName]),
						indicator: "green"
					});
					if (onSubmitSuccess) onSubmitSuccess();
				}
			} catch (e) {
				console.error(e);
				frappe.show_alert({ message: __("Failed to submit quotation"), indicator: "red" });
				$btn.prop("disabled", false).html('<i class="ti ti-check" style="font-size:14px;color:#ffffff;"></i> Update Opp &amp; Submit');
			}
		});

		// 2. Update Opportunity Rates Only (Keep Quote in Draft)
		$ov.find("#qlv3PreSubmitSyncOnly").on("click", async function() {
			const $btn = $(this);
			$btn.prop("disabled", true).text("Updating Opportunity…");
			try {
				const res = await frappe.call({
					method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.sync_quotation_to_opportunity",
					args: { name: doc.name }
				});
				if (res && res.message && res.message.status === "success") {
					close();
					frappe.show_alert({
						message: __("Opportunity {0} rates updated to match Quotation successfully!", [oppName]),
						indicator: "green"
					});
					me.renderDetail(doc.name);
				}
			} catch (e) {
				console.error(e);
				frappe.show_alert({ message: __("Failed to update Opportunity"), indicator: "red" });
				$btn.prop("disabled", false).html('<i class="ti ti-refresh"></i> Update Opp Only');
			}
		});

		// 3. Revert to Opp & Submit
		$ov.find("#qlv3PreSubmitRevert").on("click", async function() {
			const $btn = $(this);
			$btn.prop("disabled", true).text("Reverting & Submitting…");
			try {
				const res = await frappe.call({
					method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.submit_quotation",
					args: { name: doc.name, revert_opp: 1 }
				});
				if (res && res.message && (res.message.status === "success" || res.message.docstatus === 1)) {
					close();
					frappe.show_alert({
						message: __("Quotation reverted to Opportunity rates and submitted successfully!"),
						indicator: "green"
					});
					if (onSubmitSuccess) onSubmitSuccess();
				}
			} catch (e) {
				console.error(e);
				frappe.show_alert({ message: __("Failed to submit quotation"), indicator: "red" });
				$btn.prop("disabled", false).html('<i class="ti ti-rotate-2"></i> Revert to Opp &amp; Submit');
			}
		});
	}

	_showPreCofMismatchDialog(doc, mismatches, oppName, onResolved) {
		const me = this;
		const esc = frappe.utils.escape_html;
		const formatCurr = (val) => {
			const sym = (me.state && me.state.sysCurrency === "INR" || !me.state?.sysCurrency) ? "₹" : (me.state?.sysCurrency + " ");
			return sym + flt(val).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
		};

		$("#qlv3PreCofOverlay").remove();

		const lines = mismatches.map(m => {
			const hasDisc = flt(m.discount_percentage) > 0;
			const quoteRateText = hasDisc
				? `<b style="color:#2563eb;">${formatCurr(m.rate)}</b> <span style="font-size:11px;color:#047857;background:#ecfdf5;padding:1px 6px;border-radius:4px;font-weight:600;margin-left:4px;">${m.discount_percentage}% off</span>`
				: `<b style="color:#2563eb;">${formatCurr(m.rate)}</b>`;
			const oppRateText = hasDisc
				? `<b>${formatCurr(m.oRate)}</b> <span style="font-size:11px;color:#64748b;background:#f1f5f9;padding:1px 6px;border-radius:4px;font-weight:600;margin-left:4px;">No disc</span>`
				: `<b>${formatCurr(m.oRate)}</b>`;

			return `
			<div style="padding:12px 14px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;margin-bottom:10px;">
				<div style="font-weight:700;font-size:13.5px;color:#0f172a;margin-bottom:6px;">${esc(m.name)}</div>
				<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;font-size:12.5px;">
					<div style="padding:8px 10px;background:#fff;border-radius:6px;border:1px solid #bfdbfe;">
						<div style="font-size:11px;font-weight:700;color:#2563eb;text-transform:uppercase;letter-spacing:0.3px;">This Quotation</div>
						<div style="margin-top:3px;color:#1e293b;">Qty: <b>${m.qty}</b> · Rate: ${quoteRateText}</div>
					</div>
					<div style="padding:8px 10px;background:#fff;border-radius:6px;border:1px solid #cbd5e1;">
						<div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.3px;">Opportunity (${esc(oppName)})</div>
						<div style="margin-top:3px;color:#1e293b;">Qty: <b>${m.oQty}</b> · Rate: ${oppRateText}</div>
					</div>
				</div>
			</div>
			`;
		}).join("");

		const $ov = $(`
			<div id="qlv3PreCofOverlay" style="position:fixed;inset:0;background:rgba(15,23,42,0.55);backdrop-filter:blur(3px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;">
				<div style="background:#fff;border-radius:16px;width:100%;max-width:580px;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.25);overflow:hidden;animation:qlv3ModalPop 0.18s cubic-bezier(0.16,1,0.3,1);">
					<!-- Header -->
					<div style="padding:16px 22px;border-bottom:1px solid rgba(0,0,0,0.08);display:flex;align-items:center;justify-content:space-between;background:#fef2f2;">
						<div style="display:flex;align-items:center;gap:10px;">
							<div style="width:34px;height:34px;border-radius:8px;background:#fee2e2;color:#dc2626;display:flex;align-items:center;justify-content:center;font-size:18px;">
								<i class="ti ti-alert-triangle"></i>
							</div>
							<div>
								<div style="font-size:15px;font-weight:700;color:#991b1b;">Rates Mismatch Before Creating COF</div>
								<div style="font-size:12px;color:#7f1d1d;">Quotation items differ from linked Opportunity <b style="color:#2563eb;">${esc(oppName)}</b></div>
							</div>
						</div>
						<button id="qlv3PreCofClose" type="button" style="width:30px;height:30px;border-radius:50%;border:1px solid rgba(0,0,0,0.1);background:#fff;color:#9ca3af;cursor:pointer;font-size:15px;display:flex;align-items:center;justify-content:center;line-height:1;">
							<i class="ti ti-x"></i>
						</button>
					</div>

					<!-- Body -->
					<div style="padding:18px 22px;overflow-y:auto;flex:1;">
						<div style="font-size:12.5px;color:#475569;margin-bottom:12px;line-height:1.5;">
							The prices on this quotation were modified and differ from Opportunity <b>${esc(oppName)}</b>. Before creating a Customer Order Form (COF), the items must be aligned. How would you like to proceed?
						</div>
						${lines}
					</div>

					<!-- Footer Actions -->
					<div style="padding:14px 22px;border-top:1px solid rgba(0,0,0,0.08);background:#f8fafc;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
						<button id="qlv3PreCofCancel" type="button" class="qlv3-btn" style="font-size:12.5px;padding:8px 16px;font-weight:600;background:#ffffff;color:#475569;border:1px solid #cbd5e1;border-radius:8px;cursor:pointer;transition:all 0.15s ease;">Cancel</button>
						<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
							<button id="qlv3PreCofRevert" type="button" class="qlv3-btn" style="font-size:12.5px;padding:8px 16px;font-weight:600;color:#dc2626;border:1px solid #fecaca;background:#ffffff;border-radius:8px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;transition:all 0.15s ease;" title="Revert quotation rates to match Opportunity and create COF">
								<i class="ti ti-rotate-2" style="font-size:14px;"></i> Revert Quote &amp; Create COF
							</button>
							<button id="qlv3PreCofSync" type="button" class="qlv3-btn" style="font-size:12.5px;padding:8px 18px;font-weight:600;display:inline-flex;align-items:center;gap:6px;background:#2563eb;color:#ffffff !important;border:1px solid #2563eb;border-radius:8px;cursor:pointer;box-shadow:0 1px 3px rgba(37,99,235,0.3);transition:all 0.15s ease;" title="Update Opportunity rates to match Quotation and create COF">
								<i class="ti ti-check" style="font-size:14px;color:#ffffff;"></i> Update Opp &amp; Create COF
							</button>
						</div>
					</div>
				</div>
			</div>
		`).appendTo("body");

		const close = () => { $ov.remove(); $(document).off("keydown.qlv3precof"); };
		$(document).on("keydown.qlv3precof", (e) => { if (e.key === "Escape") close(); });
		$ov.find("#qlv3PreCofClose, #qlv3PreCofCancel").on("click", close);

		// Button hover styles
		$ov.find("#qlv3PreCofSync").hover(
			function() { $(this).css({ "background": "#1d4ed8", "border-color": "#1d4ed8" }); },
			function() { $(this).css({ "background": "#2563eb", "border-color": "#2563eb" }); }
		);
		$ov.find("#qlv3PreCofRevert").hover(
			function() { $(this).css({ "background": "#fef2f2", "border-color": "#f87171" }); },
			function() { $(this).css({ "background": "#ffffff", "border-color": "#fecaca" }); }
		);
		$ov.find("#qlv3PreCofCancel").hover(
			function() { $(this).css({ "background": "#f1f5f9", "border-color": "#94a3b8" }); },
			function() { $(this).css({ "background": "#ffffff", "border-color": "#cbd5e1" }); }
		);

		// 1. Update Opportunity & Create COF
		$ov.find("#qlv3PreCofSync").on("click", async function() {
			const $btn = $(this);
			$btn.prop("disabled", true).text("Updating Opportunity…");
			try {
				const res = await frappe.call({
					method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.sync_quotation_to_opportunity",
					args: { name: doc.name }
				});
				if (res && res.message && res.message.status === "success") {
					close();
					frappe.show_alert({
						message: __("Opportunity {0} updated to match Quotation!", [oppName]),
						indicator: "green"
					});
					if (onResolved) onResolved();
				}
			} catch (e) {
				console.error(e);
				frappe.show_alert({ message: __("Failed to update Opportunity"), indicator: "red" });
				$btn.prop("disabled", false).html('<i class="ti ti-check" style="font-size:14px;color:#ffffff;"></i> Update Opp &amp; Create COF');
			}
		});

		// 2. Revert Quote & Create COF
		$ov.find("#qlv3PreCofRevert").on("click", async function() {
			const $btn = $(this);
			$btn.prop("disabled", true).text("Reverting Quote…");
			try {
				const res = await frappe.call({
					method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.revert_quotation_to_opportunity",
					args: { name: doc.name }
				});
				if (res && res.message && res.message.status === "success") {
					close();
					frappe.show_alert({
						message: __("Quotation reverted to Opportunity rates!"),
						indicator: "green"
					});
					if (onResolved) onResolved();
				}
			} catch (e) {
				console.error(e);
				frappe.show_alert({ message: __("Failed to revert Quotation"), indicator: "red" });
				$btn.prop("disabled", false).html('<i class="ti ti-rotate-2"></i> Revert Quote &amp; Create COF');
			}
		});
	}

	async validateAndCreateCof(record, onPass) {
		const me = this;
		if (!record || !record.name) {
			if (onPass) onPass();
			return;
		}

		const oppId = record.opportunity;
		if (!oppId) {
			if (onPass) onPass();
			return;
		}

		try {
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.validate_quotation_opportunity_rates",
				args: { name: record.name }
			});
			const valData = res && res.message;
			if (valData && valData.has_mismatch) {
				me._showPreCofMismatchDialog(record, valData.mismatches, valData.opportunity || oppId, async () => {
					await me.renderDetail(record.name);
					frappe.call({
						method: "frappe.client.get",
						args: { doctype: "Quotation", name: record.name },
						callback: (freshRes) => {
							const freshDoc = (freshRes && freshRes.message) || record;
							if (onPass) onPass(freshDoc);
						}
					});
				});
				return;
			}
		} catch (e) {
			console.error("validateAndCreateCof error:", e);
		}

		if (onPass) onPass(record);
	}

	openOpportunityItemPicker(oppOrDoc, currentItems, onAdd) {
		const me = this;
		let oppName = "";
		if (typeof oppOrDoc === "string") {
			oppName = oppOrDoc;
		} else if (oppOrDoc && typeof oppOrDoc === "object") {
			oppName = oppOrDoc.opportunity || oppOrDoc.name || "";
		}

		if (!oppName) {
			if (typeof me.openPicker === "function") {
				me.openPicker("New", null, {}, (pickedCodes, cat) => {
					if (!pickedCodes || !pickedCodes.length) return;
					const added = [];
					pickedCodes.forEach(code => {
						const c = cat.find(x => x.name === code);
						if (!c) return;
						const rate = Number(c.rate) || 0;
						const buyRate = Math.round(rate * 0.8);
						added.push({
							name: "",
							item_code: c.name || c.item_code,
							item_name: c.item_name || c.name || "Item",
							description: c.description || c.item_name || c.name || "",
							brand: c.brand || "Others",
							opportunity_type: "New",
							renewal_status: "New",
							uom: c.stock_uom || c.uom || "Nos",
							qty: 1,
							rate: rate,
							amount: rate,
							buying_rate: buyRate,
							buying_amount: buyRate,
							discount_percentage: 0,
							orc_amount: 0,
						});
					});
					if (onAdd) onAdd(added);
				});
			}
			return;
		}

		frappe.call({
			method: "frappe.client.get",
			args: { doctype: "Opportunity", name: oppName },
			freeze: true,
			freeze_message: __("Checking Opportunity Items…"),
			error: () => {
				frappe.msgprint(__("Could not load Opportunity items. Please verify permissions."));
			},
			callback: (r) => {
				const opp = r && r.message;
				if (!opp || !Array.isArray(opp.items) || opp.items.length === 0) {
					me._showOppAllItemsAddedModal(oppName, 0, true);
					return;
				}

				const usedOppRowNames = new Set();
				const usedItemCodes = [];
				(currentItems || []).forEach(it => {
					if (it.opportunity_item) {
						usedOppRowNames.add(it.opportunity_item);
					} else if (it.item_code) {
						usedItemCodes.push(it.item_code);
					}
				});

				const availableOppItems = opp.items.filter(oi => {
					if (oi.name && usedOppRowNames.has(oi.name)) return false;
					const idx = usedItemCodes.indexOf(oi.item_code);
					if (idx !== -1) {
						usedItemCodes.splice(idx, 1);
						return false;
					}
					return true;
				});

				if (!availableOppItems.length) {
					me._showOppAllItemsAddedModal(oppName, opp.items.length, false);
				} else {
					me._renderOppItemsPickerDialog(oppName, availableOppItems, onAdd);
				}
			},
			error: () => {
				frappe.msgprint({
					title: __("Opportunity Not Found"),
					indicator: "red",
					message: __("Could not fetch items for linked Opportunity {0}.", [oppName])
				});
			}
		});
	}

	_showOppAllItemsAddedModal(oppName, totalCount, noItemsInOpp = false) {
		const esc = frappe.utils.escape_html;
		$("#qlv3OppAllAddedOverlay").remove();

		const heading = noItemsInOpp
			? "No Items in Opportunity"
			: "All Opportunity Items Already Added";

		const desc = noItemsInOpp
			? `The linked Opportunity <b style="color:#2563eb;">${esc(oppName)}</b> has no items configured yet.`
			: `All <b>${totalCount}</b> item${totalCount === 1 ? "" : "s"} from linked Opportunity <b style="color:#2563eb;">${esc(oppName)}</b> are already added to this Quotation.`;

		const hintText = noItemsInOpp
			? `To add items to this Quotation, please first add items into Opportunity <b>${esc(oppName)}</b>.`
			: `If you want to add new items to this Quotation, please <b>first add them into Opportunity <span style="color:#2563eb;">${esc(oppName)}</span></b> so both records stay synchronized.`;

		const $ov = $(`
			<div id="qlv3OppAllAddedOverlay" style="position:fixed;inset:0;background:rgba(15,23,42,0.5);backdrop-filter:blur(2px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;">
				<div style="background:#fff;border-radius:16px;width:100%;max-width:500px;box-shadow:0 24px 64px rgba(0,0,0,0.2);overflow:hidden;animation:qlv3ModalPop 0.18s cubic-bezier(0.16,1,0.3,1);">
					<div style="padding:18px 22px;border-bottom:1px solid rgba(0,0,0,0.08);display:flex;align-items:center;justify-content:space-between;background:#f8fafc;">
						<div style="font-size:15px;font-weight:700;color:#0f172a;display:flex;align-items:center;gap:8px;">
							<i class="ti ti-link" style="font-size:18px;color:#2563eb;"></i> Opportunity Linked Quotation
						</div>
						<button id="qlv3OppAllAddedClose" type="button" style="width:30px;height:30px;border-radius:50%;border:1px solid rgba(0,0,0,0.1);background:#fff;color:#9ca3af;cursor:pointer;font-size:16px;display:flex;align-items:center;justify-content:center;line-height:1;">
							<i class="ti ti-x"></i>
						</button>
					</div>
					<div style="padding:24px 22px;text-align:center;">
						<div style="width:56px;height:56px;border-radius:50%;background:#eff6ff;color:#2563eb;display:flex;align-items:center;justify-content:center;margin:0 auto 14px;font-size:26px;border:1px solid #bfdbfe;">
							<i class="ti ti-check-double"></i>
						</div>
						<h4 style="margin:0 0 8px;font-size:16px;font-weight:700;color:#1e293b;">${heading}</h4>
						<p style="margin:0 0 16px;font-size:13.5px;color:#64748b;line-height:1.5;">${desc}</p>
						<div style="padding:14px 16px;border-radius:10px;background:#f8fafc;border:1px dashed #cbd5e1;font-size:13px;color:#475569;text-align:left;line-height:1.5;">
							<div style="display:flex;align-items:flex-start;gap:10px;">
								<i class="ti ti-bulb" style="color:#f59e0b;font-size:18px;margin-top:2px;flex-shrink:0;"></i>
								<div>${hintText}</div>
							</div>
						</div>
					</div>
					<div style="padding:14px 22px;border-top:1px solid rgba(0,0,0,0.08);background:#f8fafc;display:flex;justify-content:flex-end;align-items:center;gap:10px;">
						<button id="qlv3OppAllAddedCancel" type="button" style="padding:8px 18px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;color:#475569;font-size:13px;font-weight:600;cursor:pointer;">Close</button>
						<a href="/app/opp-list-v3/${encodeURIComponent(oppName)}" target="_blank" style="padding:8px 18px;border-radius:8px;border:none;background:#2563eb;color:#fff;font-size:13px;font-weight:600;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;gap:6px;">
							<i class="ti ti-external-link"></i> Open Opportunity
						</a>
					</div>
				</div>
			</div>
		`).appendTo("body");

		const close = () => { $ov.remove(); $(document).off("keydown.qlv3oppall"); };
		$(document).on("keydown.qlv3oppall", (e) => { if (e.key === "Escape") close(); });
		$ov.on("mousedown", (e) => { if (e.target === $ov[0]) close(); });
		$ov.find("#qlv3OppAllAddedClose, #qlv3OppAllAddedCancel").on("click", close);
	}

	_renderOppItemsPickerDialog(oppName, availableOppItems, onAdd) {
		const me = this;
		const esc = frappe.utils.escape_html;
		const formatCurr = (val) => {
			const sym = (me.state && me.state.sysCurrency === "INR" || !me.state?.sysCurrency) ? "₹" : (me.state?.sysCurrency + " ");
			return sym + flt(val).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
		};

		$("#qlv3OppPickerOverlay").remove();

		const rowsHtml = availableOppItems.map((oi, idx) => {
			const qty = Number(oi.qty || 1);
			const rate = Number(oi.rate || 0);
			const amount = qty * rate;
			const code = esc(oi.item_code || "");
			const name = esc(oi.item_name || oi.item_code || "Item");
			const brand = esc(oi.brand || "Others");
			const desc = esc(me.stripHtml(oi.description || ""));

			return `
				<tr class="qlv3-opp-item-row" data-opp-item-idx="${idx}" style="cursor:pointer;border-bottom:1px solid #f1f5f9;transition:background 0.1s;">
					<td style="padding:12px 14px;width:38px;text-align:center;">
						<input type="checkbox" class="qlv3-opp-chk" data-opp-item-idx="${idx}" style="cursor:pointer;width:16px;height:16px;accent-color:#2563eb;">
					</td>
					<td style="padding:12px 14px;">
						<div style="font-weight:600;font-size:13.5px;color:#1e293b;">${name}</div>
						<div style="font-size:12px;color:#64748b;margin-top:2px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
							<code>${code}</code>
							<span style="display:inline-block;padding:1px 6px;border-radius:4px;background:#f1f5f9;font-size:11px;color:#475569;font-weight:500;">${brand}</span>
							${oi.opportunity_type ? `<span style="display:inline-block;padding:1px 6px;border-radius:4px;background:#eff6ff;font-size:11px;color:#2563eb;font-weight:500;">${esc(oi.opportunity_type)}</span>` : ""}
						</div>
						${desc && desc !== name ? `<div style="font-size:11.5px;color:#94a3b8;margin-top:3px;max-width:380px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${desc}</div>` : ""}
					</td>
					<td style="padding:12px 14px;text-align:right;font-weight:600;font-size:13px;color:#334155;">
						${qty} ${esc(oi.uom || oi.stock_uom || "Nos")}
					</td>
					<td style="padding:12px 14px;text-align:right;font-weight:600;font-size:13px;color:#334155;">
						${formatCurr(rate)}
					</td>
					<td style="padding:12px 14px;text-align:right;font-weight:700;font-size:13.5px;color:#2563eb;">
						${formatCurr(amount)}
					</td>
				</tr>
			`;
		}).join("");

		const $ov = $(`
			<div id="qlv3OppPickerOverlay" style="position:fixed;inset:0;background:rgba(15,23,42,0.5);backdrop-filter:blur(2px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;">
				<div style="background:#fff;border-radius:16px;width:100%;max-width:780px;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.2);overflow:hidden;animation:qlv3ModalPop 0.18s cubic-bezier(0.16,1,0.3,1);">
					<!-- Header -->
					<div style="padding:16px 22px;border-bottom:1px solid rgba(0,0,0,0.08);display:flex;align-items:center;justify-content:space-between;background:#f8fafc;">
						<div>
							<div style="display:flex;align-items:center;gap:8px;">
								<span style="display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:6px;background:#eff6ff;color:#2563eb;font-size:11px;font-weight:700;letter-spacing:0.3px;text-transform:uppercase;">
									<i class="ti ti-layers-linked"></i> Linked Opportunity
								</span>
								<h3 style="margin:0;font-size:16px;font-weight:700;color:#0f172a;">Add Items from ${esc(oppName)}</h3>
							</div>
							<div style="font-size:12.5px;color:#64748b;margin-top:3px;">
								Only items belonging to Opportunity <b style="color:#2563eb;">${esc(oppName)}</b> can be added to this Quotation.
							</div>
						</div>
						<button id="qlv3OppPickerClose" type="button" style="width:32px;height:32px;border-radius:50%;border:1px solid rgba(0,0,0,0.1);background:#fff;color:#9ca3af;cursor:pointer;font-size:16px;display:flex;align-items:center;justify-content:center;line-height:1;">
							<i class="ti ti-x"></i>
						</button>
					</div>

					<!-- Search & selection toolbar -->
					<div style="padding:12px 22px;border-bottom:1px solid #f1f5f9;background:#fff;display:flex;align-items:center;justify-content:space-between;gap:16px;">
						<div style="position:relative;flex:1;max-width:360px;">
							<i class="ti ti-search" style="position:absolute;left:11px;top:50%;transform:translateY(-50%);color:#94a3b8;font-size:14px;"></i>
							<input type="text" id="qlv3-opp-item-search" placeholder="Filter opportunity items..." style="width:100%;padding:7px 10px 7px 32px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;outline:none;">
						</div>
						<div style="display:flex;align-items:center;gap:12px;">
							<label style="display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;color:#475569;cursor:pointer;margin:0;">
								<input type="checkbox" id="qlv3-opp-select-all" style="width:15px;height:15px;cursor:pointer;accent-color:#2563eb;">
								<span>Select All (${availableOppItems.length})</span>
							</label>
							<span id="qlv3-opp-selected-badge" style="display:none;font-size:12px;font-weight:600;padding:2px 8px;border-radius:12px;background:#eff6ff;color:#2563eb;">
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
									<th style="padding:9px 14px;text-align:right;">Opp Qty</th>
									<th style="padding:9px 14px;text-align:right;">Opp Rate</th>
									<th style="padding:9px 14px;text-align:right;">Opp Amount</th>
								</tr>
							</thead>
							<tbody id="qlv3-opp-items-tbody">
								${rowsHtml}
							</tbody>
						</table>
						<div id="qlv3-opp-items-empty" style="display:none;padding:36px 20px;text-align:center;color:#94a3b8;font-size:13px;">
							No opportunity items matched your search filter.
						</div>
					</div>

					<!-- Footer -->
					<div style="padding:14px 22px;border-top:1px solid rgba(0,0,0,0.08);background:#f8fafc;display:flex;justify-content:space-between;align-items:center;gap:12px;">
						<div style="font-size:12px;color:#64748b;display:flex;align-items:center;gap:5px;">
							<i class="ti ti-info-circle" style="color:#2563eb;"></i>
							<span>Items will be added with Opportunity quantities and rates.</span>
						</div>
						<div style="display:flex;align-items:center;gap:10px;">
							<button id="qlv3OppPickerCancel" type="button" style="padding:8px 16px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;color:#475569;font-size:13px;font-weight:600;cursor:pointer;">Cancel</button>
							<button id="qlv3OppPickerAddBtn" type="button" disabled style="padding:8px 20px;border-radius:8px;border:none;background:#2563eb;color:#fff;font-size:13px;font-weight:600;cursor:pointer;opacity:0.6;display:inline-flex;align-items:center;gap:6px;transition:opacity 0.15s;">
								<i class="ti ti-plus"></i> Add Selected Items (0)
							</button>
						</div>
					</div>
				</div>
			</div>
		`).appendTo("body");

		const close = () => { $ov.remove(); $(document).off("keydown.qlv3opppk"); };
		$(document).on("keydown.qlv3opppk", (e) => { if (e.key === "Escape") close(); });
		$ov.on("mousedown", (e) => { if (e.target === $ov[0]) close(); });
		$ov.find("#qlv3OppPickerClose, #qlv3OppPickerCancel").on("click", close);

		const updateSelectionState = () => {
			const checkedCount = $ov.find(".qlv3-opp-chk:checked").length;
			const totalVisible = $ov.find(".qlv3-opp-item-row:visible .qlv3-opp-chk").length;
			const addBtn = $ov.find("#qlv3OppPickerAddBtn");
			const badge = $ov.find("#qlv3-opp-selected-badge");

			if (checkedCount > 0) {
				addBtn.prop("disabled", false).css("opacity", "1").html(`<i class="ti ti-plus"></i> Add Selected Items (${checkedCount})`);
				badge.show().text(`${checkedCount} selected`);
			} else {
				addBtn.prop("disabled", true).css("opacity", "0.6").html(`<i class="ti ti-plus"></i> Add Selected Items (0)`);
				badge.hide();
			}

			// Update select all checkbox state
			const selectAllChk = $ov.find("#qlv3-opp-select-all");
			if (totalVisible > 0 && checkedCount === totalVisible) {
				selectAllChk.prop("checked", true).prop("indeterminate", false);
			} else if (checkedCount > 0) {
				selectAllChk.prop("checked", false).prop("indeterminate", true);
			} else {
				selectAllChk.prop("checked", false).prop("indeterminate", false);
			}
		};

		// Row click to toggle checkbox
		$ov.find(".qlv3-opp-item-row").on("click", function(e) {
			if ($(e.target).is("input[type=checkbox]")) {
				updateSelectionState();
				return;
			}
			const chk = $(this).find(".qlv3-opp-chk");
			chk.prop("checked", !chk.prop("checked"));
			updateSelectionState();
		});

		$ov.find(".qlv3-opp-chk").on("change", updateSelectionState);

		// Select all toggle
		$ov.find("#qlv3-opp-select-all").on("change", function() {
			const isChecked = $(this).is(":checked");
			$ov.find(".qlv3-opp-item-row:visible .qlv3-opp-chk").prop("checked", isChecked);
			updateSelectionState();
		});

		// Search filter
		$ov.find("#qlv3-opp-item-search").on("input", function() {
			const q = $(this).val().toLowerCase().trim();
			let visibleCount = 0;
			$ov.find(".qlv3-opp-item-row").each(function() {
				const idx = parseInt($(this).data("oppItemIdx"), 10);
				const oi = availableOppItems[idx];
				if (!oi) return;
				const text = `${oi.item_code || ''} ${oi.item_name || ''} ${oi.brand || ''} ${me.stripHtml(oi.description || '')}`.toLowerCase();
				if (!q || text.includes(q)) {
					$(this).show();
					visibleCount++;
				} else {
					$(this).hide();
				}
			});
			if (visibleCount === 0) {
				$ov.find("#qlv3-opp-items-empty").show();
			} else {
				$ov.find("#qlv3-opp-items-empty").hide();
			}
			updateSelectionState();
		});

		// Add button click
		$ov.find("#qlv3OppPickerAddBtn").on("click", function() {
			const selectedItems = [];
			$ov.find(".qlv3-opp-chk:checked").each(function() {
				const idx = parseInt($(this).data("oppItemIdx"), 10);
				if (!isNaN(idx) && availableOppItems[idx]) {
					selectedItems.push(availableOppItems[idx]);
				}
			});

			if (!selectedItems.length) return;

			close();

			const addedRows = selectedItems.map(oi => {
				const qty = Number(oi.qty) || 1;
				const rate = Number(oi.rate) || 0;
				const buyRate = Number(oi.buying_rate || oi.spq_rate) || Math.round(rate * 0.8);
				return {
					name: "",
					item_code: oi.item_code,
					item_name: oi.item_name || oi.item_code || "Item",
					description: me.stripHtml(oi.description || oi.item_name || oi.item_code || ""),
					brand: oi.brand || "Others",
					opportunity_type: oi.opportunity_type || "New",
					renewal_status: oi.renewal_status || "New",
					uom: oi.uom || oi.stock_uom || "Nos",
					qty: qty,
					rate: rate,
					amount: qty * rate,
					buying_rate: buyRate,
					buying_amount: buyRate * qty,
					discount_percentage: Number(oi.discount_percentage) || 0,
					orc_amount: Number(oi.orc_amount) || 0,
					opportunity_item: oi.name || "",
					prevdoc_doctype: "Opportunity",
					prevdoc_docname: oppName,
					_oppQty: qty,
					_oppRate: rate,
					_oppItemName: oi.name || "",
				};
			});

			if (onAdd) onAdd(addedRows);
		});
	}

	/* ==========================================================================
	   Detail View Implementation
	   ========================================================================== */
	async renderDetail(name) {
		const me = this;
		const esc = frappe.utils.escape_html;
		const $wrap = this.$content.find("#qlv3-wrap");
		$wrap.find("#qlv3-hero").html(`<div class="qlv3-loading">Loading quotation ${esc(name)}…</div>`);

		let doc = null;
		try {
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.get_quotation_detail",
				args: { name }
			});
			doc = res.message;
		} catch (e) {
			console.error("Failed to fetch quotation detail:", e);
		}

		if (!doc) {
			$wrap.find("#qlv3-hero").html(`<div class="qlv3-card"><p>Quotation ${esc(name)} not found or no read permission.</p><a href="/app/quote-list-v3" class="qlv3-btn qlv3-btn-sm">Back to List</a></div>`);
			return;
		}

		if (this._activeQuoteName !== doc.name) {
			this._activeQuoteName = doc.name;
			this._isDiscEditing = false;
			this._isTaxesEditing = false;
		}

		this.currentDoc = doc;
		const formatCurr = (val) => {
			const sym = (this.state.sysCurrency === "INR" || !this.state.sysCurrency) ? "₹" : this.state.sysCurrency + " ";
			return sym + flt(val).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
		};

		const totalAmt = flt(doc.grand_total);
		const netAmt = flt(doc.net_total);
		const discAmt = flt(doc.discount_amount);
		const totalBuying = flt(doc._total_buying !== undefined && doc._total_buying !== null ? doc._total_buying : (netAmt * 0.82));
		const marginAmt = netAmt - totalBuying;
		const marginPct = flt(doc._overall_margin !== undefined && doc._overall_margin !== null ? doc._overall_margin : (netAmt > 0 ? (marginAmt / netAmt * 100) : 18.0));
		const taxAmt = flt(doc.total_taxes_and_charges);
		const discPct = flt(doc.additional_discount_percentage) > 0
			? flt(doc.additional_discount_percentage).toFixed(2)
			: ((netAmt + discAmt) > 0 ? ((discAmt / (netAmt + discAmt)) * 100).toFixed(2) : "0.00");
		const cust = doc.customer_name || doc.party_name || "Customer";
		const custInitials = cust.replace(/[^a-zA-Z ]/g, "").split(" ").filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "C";
		const curStatus = doc.custom_status || doc.status || "Draft";
		const statusPillClass = `qlv3-pill-${curStatus.replace(/\s+/g, "")}`;

		// Current version label from dynamic versions
		const versionsList = doc._versions || [];
		const currentVersionObj = versionsList.find(v => v.name === doc.name) || versionsList[0] || {};
		const versionLabel = currentVersionObj.version_label || (doc.version ? `v${doc.version}` : "v1");

		const validTillFormatted = doc.valid_till ? frappe.datetime.str_to_user(doc.valid_till) : "";
		const txDateFormatted = doc.transaction_date ? frappe.datetime.str_to_user(doc.transaction_date) : (doc.creation ? frappe.datetime.str_to_user(doc.creation) : "");

		// 1. Breadcrumbs / Top Bar Navigation & Actions (Equal alignment across full width)
		const isConfirmed = curStatus === "Confirmed" || doc.status === "Ordered" || doc.docstatus === 1;
		$wrap.find("#qlv3-crumb").html(`
			<div style="display:flex;align-items:center;gap:8px;font-size:14px;">
				<a href="/app/quote-list-v3" class="qlv3-crumb-back" data-act="back-to-list" style="font-weight:600;color:var(--brand);"><i class="ti ti-chevron-left"></i> Quotations</a>
				<span style="color:#94a3b8;">/</span>
				<b style="color:var(--ink);font-weight:700;">${esc(doc.name)}</b>
			</div>
			<div class="qlv3-hero-actions" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
				<button type="button" class="qlv3-btn qlv3-btn-subtle qlv3-refresh-btn" data-act="refresh-detail" title="Refresh details">
					<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2"/></svg>
					<span>Refresh</span>
				</button>
				${(!isConfirmed && this.canWrite(doc)) ? `
				<div id="qlv3-status-select-wrap" style="display:inline-flex;align-items:center;">
					<select id="qlv3-status-select" style="height:32px;border:1px solid #cbd5e1;border-radius:8px;padding:0 10px;font-size:12.5px;font-weight:600;color:#1e293b;background:#fff;cursor:pointer;outline:none;box-shadow:0 1px 2px rgba(0,0,0,0.05);">
						<option value="Draft" ${curStatus === "Draft" ? "selected" : ""}>Draft</option>
						<option value="Quote Sent" ${curStatus === "Quote Sent" ? "selected" : ""}>Quote Sent</option>
					</select>
				</div>
				` : `<span class="qlv3-pill ${statusPillClass}" style="font-size:11px;padding:4px 10px;font-weight:700;">${esc(curStatus)}</span>`}
				<button class="qlv3-btn qlv3-btn-subtle" id="qlv3-act-pdf"><i class="ti ti-file-text"></i> PDF</button>
				<button class="qlv3-btn qlv3-btn-subtle" id="qlv3-act-email"><i class="ti ti-mail"></i> Email</button>
				${doc.docstatus === 0 && this.canWrite(doc) ? `<button class="qlv3-btn qlv3-btn-primary" id="qlv3-act-submit" style="font-weight:600;"><i class="ti ti-send"></i> Submit</button>` : ""}
				${isConfirmed ? `
					${doc._linked_cof ? `<button class="qlv3-btn qlv3-btn-subtle" id="qlv3-act-view-cof"><i class="ti ti-file-text"></i> View COF (${esc(doc._linked_cof)})</button>` : ""}
					<button class="qlv3-btn qlv3-btn-primary" id="qlv3-act-cof"><i class="ti ti-plus"></i> ${doc._linked_cof ? "Create Another COF" : "Create COF"}</button>
				` : ""}
			</div>
		`);
		$wrap.find('[data-act="back-to-list"]').on("click", (e) => {
			e.preventDefault();
			frappe.set_route("quote-list-v3");
		});

		$wrap.find('[data-act="refresh-detail"]').on("click", async (e) => {
			e.preventDefault();
			const $rBtn = $(e.currentTarget);
			if ($rBtn.hasClass("is-refreshing")) return;
			$rBtn.addClass("is-refreshing");
			try {
				this._lastLoadedRouteKey = null;
				await this.renderDetail(doc.name);
			} finally {
				$rBtn.removeClass("is-refreshing");
			}
		});

		$wrap.find("#qlv3-status-select").on("change", async (e) => {
			const newStatus = $(e.currentTarget).val();
			if (newStatus === curStatus) return;
			const ok = await this._checkPaymentApprovalGate(doc);
			if (!ok) {
				$(e.currentTarget).val(curStatus);
				return;
			}
			this._doStatusChange(newStatus, doc);
		});

		$wrap.find("#qlv3-act-pdf").on("click", async (e) => {
			e.preventDefault();
			const ok = await this._checkPaymentApprovalGate(doc);
			if (!ok) return;
			this.openPdfPreview(doc);
		});
		$wrap.find("#qlv3-act-email").on("click", () => {
			const recipient = doc.contact_email || (doc._contacts && doc._contacts[0] ? doc._contacts[0].email : "");
			new frappe.views.CommunicationComposer({
				doc: {
					doctype: "Quotation",
					name: doc.name,
				},
				subject: __("Quotation {0} for {1}", [doc.name, doc.customer_name || doc.party_name || ""]),
				recipients: recipient,
				attach_print: true,
			});
		});
		$wrap.find("#qlv3-act-submit").on("click", async () => {
			const ok = await this._checkPaymentApprovalGate(doc);
			if (!ok) return;

			// Auto-save unsaved items if dirty bar is visible
			if ($wrap.find("#qlv3-items-save-bar").is(":visible")) {
				try {
					await frappe.call({
						method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.save_quotation_items",
						args: {
							name: doc.name,
							items: JSON.stringify(items.map((it, i) => ({
								name: it.name || "",
								idx: i + 1,
								item_code: it.item_code,
								item_name: it.item_name || it.item_code,
								qty: it.qty,
								rate: it.rate,
								buying_rate: it.buying_rate || 0,
								amount: it.amount,
								description: it.description || "",
								opportunity_item: it.opportunity_item || "",
								prevdoc_doctype: it.prevdoc_doctype || (doc.opportunity ? "Opportunity" : ""),
								prevdoc_docname: it.prevdoc_docname || (doc.opportunity || ""),
								brand: it.brand || "",
							})))
						}
					});
					$wrap.find("#qlv3-items-save-bar").hide();
				} catch (e) {
					console.error("Auto-save items before submit failed:", e);
				}
			}

			const executeSubmit = async () => {
				try {
					const res = await frappe.call({
						method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.submit_quotation",
						args: { name: doc.name }
					});
					const msg = res && res.message;
					if (msg && msg.status === "mismatch") {
						// Opportunity items mismatch detected at submit time!
						me._showPreSubmitMismatchDialog(doc, msg.mismatches, msg.opportunity || doc.opportunity, () => {
							me.renderDetail(doc.name);
						});
						return;
					}
					if (msg && (msg.status === "success" || msg.docstatus === 1)) {
						frappe.show_alert({ message: __("Quotation submitted successfully!"), indicator: "green" });
						me.renderDetail(doc.name);
					}
				} catch (e) {
					console.error("Failed to submit quotation:", e);
				}
			};

			frappe.confirm(__("Are you sure you want to submit Quotation {0}?", [doc.name]), executeSubmit);
		});
		$wrap.find("#qlv3-act-cof").on("click", () => {
			this.validateAndCreateCof(doc, (docToUse) => {
				const targetDoc = docToUse || doc;
				this.runQuoteToCofGate(targetDoc, () => {
					this.openCofNewView(targetDoc);
				});
			});
		});
		$wrap.find("#qlv3-act-view-cof").on("click", () => {
			if (doc._linked_cof) {
				frappe.set_route("cof-list-v3", doc._linked_cof);
			}
		});

		// 2. Hero Header Card (Subject below customer name, duplicate valid till removed)
		const canWrite = this.canWrite(doc);
		const canShare = this.canShare(doc);
		const canEditCustomer = doc.docstatus !== 2 && canWrite;
		const canEditCompany = doc.docstatus !== 2 && canWrite;
		const canEditSubject = doc.docstatus !== 2 && canWrite;
		const canEditDate = doc.docstatus === 0 && canWrite;
		const canEditDelivery = doc.docstatus !== 2 && canWrite;
		const currentSubject = doc.subject || doc.title || "";
		const ownerUid = doc.owner || "";
		let ownerName = doc._owner_full_name || (ownerUid ? this.userFullName(ownerUid) : null) || ownerUid || "—";
		if (ownerName === "You" || ownerName === __("You")) {
			ownerName = doc._owner_full_name
				|| (frappe.boot && frappe.boot.user && (frappe.boot.user.fullname || frappe.boot.user.full_name))
				|| (typeof frappe.user_info === "function" && frappe.user_info(ownerUid) && frappe.user_info(ownerUid).fullname)
				|| (ownerUid === "Administrator" ? "Administrator" : ownerUid)
				|| "—";
		}
		$wrap.find("#qlv3-hero").html(`
			<div class="qlv3-hero-top">
				<div class="qlv3-hero-left">
					<div class="qlv3-cust-avatar" style="width:52px;height:52px;font-size:18px;font-weight:700;background:#2563eb;color:#ffffff;border-radius:12px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${custInitials}</div>
					<div class="qlv3-hero-title">
						<div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;flex-wrap:wrap;">
							<span class="qlv3-pill ${statusPillClass}" style="font-size:11px;padding:2px 8px;border-radius:999px;">${curStatus}</span>
							<span style="font-size:11px;padding:2px 8px;border-radius:999px;background:#eff6ff;color:#2563eb;font-weight:600;">Version ${versionLabel.replace('v', '')}</span>
						</div>
						<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
							<h2 style="font-size:22px;margin:0 0 4px;">${esc(cust)}</h2>
							${canEditCustomer ? `
								<button id="qlv3-change-cust-btn" class="qlv3-btn qlv3-btn-subtle qlv3-btn-xs" style="width:24px;height:24px;padding:0;display:inline-flex;align-items:center;justify-content:center;color:#2563eb;border-color:#bfdbfe;background:#eff6ff;margin-bottom:4px;border-radius:6px;" title="Change customer">
									<i class="ti ti-pencil" style="font-size:12px;"></i>
								</button>
							` : ""}
						</div>
						<div class="qlv3-hero-subject-slot" style="margin:2px 0 6px;">
							<div class="qlv3-hero-subject-display" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
								${currentSubject ? `
									<div class="qlv3-hero-subject" style="font-size:13.5px;font-weight:600;color:#334155;margin:0;cursor:${canEditSubject ? 'pointer' : 'default'};" title="${canEditSubject ? 'Click to edit subject' : ''}">${esc(currentSubject)}</div>
								` : `
									<div class="qlv3-hero-subject" style="font-size:12.5px;font-style:italic;color:#94a3b8;margin:0;cursor:${canEditSubject ? 'pointer' : 'default'};" title="${canEditSubject ? 'Click to add subject' : ''}">+ Add subject</div>
								`}
								${canEditSubject ? `
									<button id="qlv3-edit-subject-btn" class="qlv3-btn qlv3-btn-subtle qlv3-btn-xs" style="width:22px;height:22px;padding:0;display:inline-flex;align-items:center;justify-content:center;color:#2563eb;border-color:#bfdbfe;background:#eff6ff;border-radius:6px;" title="Edit subject">
										<i class="ti ti-pencil" style="font-size:11px;"></i>
									</button>
								` : ""}
							</div>
							${canEditSubject ? `
								<div class="qlv3-hero-subject-edit" style="display:none;align-items:center;gap:6px;margin:2px 0;">
									<input type="text" id="qlv3-subject-input" class="qlv3-input" value="${esc(currentSubject)}" placeholder="Enter quotation subject…" style="height:28px;font-size:13px;padding:2px 10px;width:340px;max-width:100%;border-radius:6px;border:1px solid #2563eb;outline:none;box-shadow:0 0 0 2px rgba(37,99,235,0.15);" />
									<button id="qlv3-save-subject-btn" class="qlv3-btn qlv3-btn-primary qlv3-btn-xs" style="height:28px;padding:0 10px;font-weight:600;display:inline-flex;align-items:center;gap:4px;">
										<i class="ti ti-check" style="font-size:12px;"></i> Save
									</button>
									<button id="qlv3-cancel-subject-btn" class="qlv3-btn qlv3-btn-subtle qlv3-btn-xs" style="height:28px;padding:0 8px;color:#64748b;" title="Cancel">
										<i class="ti ti-x" style="font-size:12px;"></i>
									</button>
								</div>
							` : ""}
						</div>
						<div class="qlv3-hero-meta" style="font-size:12px;color:#64748b;display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
							${doc.opportunity ? `<a href="/app/opp-list-v3/${doc.opportunity}" style="color:#2563eb;font-weight:600;display:inline-flex;align-items:center;gap:3px;">${doc.opportunity} <i class="ti ti-arrow-up-right"></i></a><span>·</span>` : ""}
							<span class="qlv3-hero-owner-line" style="display:inline-flex;align-items:center;gap:6px;">
								<span>Owner: <b class="qlv3-hero-owner-val">${esc(ownerName)}</b></span>
								${(canShare || canWrite) ? `
								<button type="button" id="qlv3-hero-reassign-btn" class="qlv3-hero-reassign-btn" title="Reassign Quotation" style="width:20px;height:20px;border-radius:5px;border:1px solid #bfdbfe;background:#eff6ff;color:#2563eb;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0;transition:all 0.15s;vertical-align:middle;">
									<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>
								</button>` : ""}
							</span>
							<span class="qlv3-meta-date-slot" style="position:relative;display:inline-flex;align-items:center;gap:4px;">
								<span>·</span>
								<span>Date:</span>
								<b class="qlv3-date-text" style="${canEditDate ? 'cursor:pointer;color:#2563eb;' : ''}" title="${canEditDate ? 'Click to change date' : ''}">${esc(txDateFormatted || "—")}</b>
								${canEditDate ? `
									<button id="qlv3-change-date-btn" class="qlv3-btn qlv3-btn-subtle qlv3-btn-xs" style="width:20px;height:20px;padding:0;display:inline-flex;align-items:center;justify-content:center;color:#2563eb;border-color:#bfdbfe;background:#eff6ff;border-radius:5px;" title="Change Date">
										<i class="ti ti-pencil" style="font-size:11px;"></i>
									</button>
								` : ""}
								<div id="qlv3-date-edit-popover" style="display:none;position:absolute;top:calc(100% + 4px);left:0;width:220px;background:#fff;border:1px solid #cbd5e1;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,0.14);z-index:1050;padding:8px;">
									<input id="qlv3-date-edit-input" type="date" value="${esc(doc.transaction_date || '')}" style="width:100%;height:30px;font-size:12px;padding:4px 8px;border:1px solid #cbd5e1;border-radius:6px;outline:none;box-sizing:border-box;">
									<div style="display:flex;gap:4px;margin-top:6px;justify-content:flex-end;">
										<button id="qlv3-cancel-date-btn" class="qlv3-btn qlv3-btn-subtle qlv3-btn-xs" style="padding:2px 8px;">Cancel</button>
										<button id="qlv3-save-date-btn" class="qlv3-btn qlv3-btn-primary qlv3-btn-xs" style="padding:2px 8px;">Save</button>
									</div>
								</div>
							</span>
							<span class="qlv3-meta-company-slot" style="position:relative;display:inline-flex;align-items:center;gap:4px;">
								<span>·</span>
								<span>Company:</span>
								<b class="qlv3-company-text" style="${canEditCompany ? 'cursor:pointer;color:#2563eb;' : ''}" title="${canEditCompany ? 'Click to change company' : ''}">${esc(doc.company || "—")}</b>
								${canEditCompany ? `
									<button id="qlv3-change-company-btn" class="qlv3-btn qlv3-btn-subtle qlv3-btn-xs" style="width:20px;height:20px;padding:0;display:inline-flex;align-items:center;justify-content:center;color:#2563eb;border-color:#bfdbfe;background:#eff6ff;border-radius:5px;" title="Change Company">
										<i class="ti ti-pencil" style="font-size:11px;"></i>
									</button>
								` : ""}
								${doc.company ? `<a id="qlv3-company-open" href="/app/company/${encodeURIComponent(doc.company)}" target="_blank" style="color:#2563eb;text-decoration:none;display:inline-flex;align-items:center;" title="Open Company"><i class="ti ti-external-link" style="font-size:12px;"></i></a>` : ""}
								<div id="qlv3-company-search-popover" style="display:none;position:absolute;top:calc(100% + 4px);left:0;width:240px;background:#fff;border:1px solid #cbd5e1;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,0.14);z-index:1050;padding:8px;">
									<input id="qlv3-company-search-input" type="text" placeholder="Search company…" style="width:100%;height:30px;font-size:12px;padding:4px 8px;border:1px solid #cbd5e1;border-radius:6px;outline:none;box-sizing:border-box;">
									<div id="qlv3-company-search-results" style="max-height:160px;overflow-y:auto;margin-top:6px;display:flex;flex-direction:column;gap:2px;"></div>
								</div>
							</span>
							${doc._sales_person ? `<span>·</span><span>Salesperson: <b>${esc(doc._sales_person)}</b></span>` : ""}
							<span class="qlv3-meta-delivery-slot" style="position:relative;display:inline-flex;align-items:center;gap:4px;">
								<span>·</span>
								<span style="background:#f0fdf4;color:#16a34a;padding:1px 6px;border-radius:4px;font-weight:600;display:inline-flex;align-items:center;gap:4px;cursor:${canEditDelivery ? 'pointer' : 'default'};" class="qlv3-delivery-text" title="${canEditDelivery ? 'Click to change delivery timelines' : ''}">
									<i class="ti ti-truck-delivery"></i> Delivery: ${esc(doc.delivery_timelines || "Set timeline")}
								</span>
								${canEditDelivery ? `
									<button id="qlv3-change-delivery-btn" class="qlv3-btn qlv3-btn-subtle qlv3-btn-xs" style="width:20px;height:20px;padding:0;display:inline-flex;align-items:center;justify-content:center;color:#16a34a;border-color:#bbf7d0;background:#f0fdf4;border-radius:5px;" title="Change Delivery Timelines">
										<i class="ti ti-pencil" style="font-size:11px;"></i>
									</button>
								` : ""}
								<div id="qlv3-delivery-edit-popover" style="display:none;position:absolute;top:calc(100% + 4px);left:0;width:240px;background:#fff;border:1px solid #cbd5e1;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,0.14);z-index:1050;padding:8px;">
									<input id="qlv3-delivery-edit-input" type="text" value="${esc(doc.delivery_timelines || '')}" placeholder="e.g. 2-3 weeks, 4-6 weeks" style="width:100%;height:30px;font-size:12px;padding:4px 8px;border:1px solid #cbd5e1;border-radius:6px;outline:none;box-sizing:border-box;">
									<div style="display:flex;gap:4px;margin-top:6px;justify-content:flex-end;">
										<button id="qlv3-cancel-delivery-btn" class="qlv3-btn qlv3-btn-subtle qlv3-btn-xs" style="padding:2px 8px;">Cancel</button>
										<button id="qlv3-save-delivery-btn" class="qlv3-btn qlv3-btn-primary qlv3-btn-xs" style="padding:2px 8px;">Save</button>
									</div>
								</div>
							</span>
						</div>
					</div>
				</div>
			</div>
		`);

		// Inline Subject Edit Handler
		if (canEditSubject) {
			const startSubjectEdit = () => {
				$wrap.find(".qlv3-hero-subject-display").hide();
				const $editWrap = $wrap.find(".qlv3-hero-subject-edit").css("display", "flex");
				const $inp = $editWrap.find("#qlv3-subject-input");
				$inp.val(doc.subject || doc.title || "").focus().select();
			};

			const cancelSubjectEdit = () => {
				$wrap.find(".qlv3-hero-subject-edit").hide();
				$wrap.find(".qlv3-hero-subject-display").show();
			};

			const saveSubjectEdit = async () => {
				const $inp = $wrap.find("#qlv3-subject-input");
				const $btn = $wrap.find("#qlv3-save-subject-btn");
				const val = ($inp.val() || "").trim();
				const oldVal = (doc.subject || doc.title || "").trim();

				if (val === oldVal) {
					cancelSubjectEdit();
					return;
				}

				$btn.prop("disabled", true).html('<i class="ti ti-loader"></i> Saving…');
				try {
					const res = await frappe.call({
						method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.update_quotation_subject",
						args: { name: doc.name, subject: val }
					});
					if (res && res.message) {
						doc.subject = val;
						doc.title = val;
						if (val) {
							$wrap.find(".qlv3-hero-subject").text(val).css({ "font-style": "normal", "color": "#334155", "font-weight": "600" });
						} else {
							$wrap.find(".qlv3-hero-subject").text("+ Add subject").css({ "font-style": "italic", "color": "#94a3b8", "font-weight": "normal" });
						}

						// Update subject in versions card
						const $activeVerRow = $wrap.find(".qlv3-version-row.active");
						if ($activeVerRow.length) {
							let $vSubj = $activeVerRow.find(".qlv3-version-subj");
							if (val) {
								if (!$vSubj.length) {
									$activeVerRow.find("> div > div > div:first-child").after(`
										<div class="qlv3-version-subj" style="font-size:11.5px;color:#334155;margin:2px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${esc(val)}">${esc(val)}</div>
									`);
								} else {
									$vSubj.text(val).attr("title", val).show();
								}
							} else if ($vSubj.length) {
								$vSubj.remove();
							}
						}
						if (Array.isArray(doc._versions)) {
							const cv = doc._versions.find(x => x.name === doc.name);
							if (cv) cv.subject = val;
						}

						cancelSubjectEdit();
						frappe.show_alert({ message: __("Subject updated successfully"), indicator: "green" });
					}
				} catch (e) {
					console.error("Failed to update subject:", e);
					frappe.show_alert({ message: __("Failed to update subject"), indicator: "red" });
				} finally {
					$btn.prop("disabled", false).html('<i class="ti ti-check" style="font-size:12px;"></i> Save');
				}
			};

			$wrap.off("click", "#qlv3-edit-subject-btn, .qlv3-hero-subject").on("click", "#qlv3-edit-subject-btn, .qlv3-hero-subject", (e) => {
				e.preventDefault();
				startSubjectEdit();
			});

			$wrap.off("click", "#qlv3-cancel-subject-btn").on("click", "#qlv3-cancel-subject-btn", (e) => {
				e.preventDefault();
				cancelSubjectEdit();
			});

			$wrap.off("click", "#qlv3-save-subject-btn").on("click", "#qlv3-save-subject-btn", (e) => {
				e.preventDefault();
				saveSubjectEdit();
			});

			$wrap.off("keydown", "#qlv3-subject-input").on("keydown", "#qlv3-subject-input", (e) => {
				if (e.key === "Enter") {
					e.preventDefault();
					saveSubjectEdit();
				} else if (e.key === "Escape") {
					e.preventDefault();
					cancelSubjectEdit();
				}
			});
		}

		// Inline Date Edit Handler
		$wrap.find("#qlv3-change-date-btn, .qlv3-date-text").on("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			if (!canEditDate) return;
			const $pop = $wrap.find("#qlv3-date-edit-popover");
			$pop.toggle();
			if ($pop.is(":visible")) {
				$wrap.find("#qlv3-date-edit-input").focus();
			}
		});

		$wrap.find("#qlv3-cancel-date-btn").on("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			$wrap.find("#qlv3-date-edit-popover").hide();
		});

		$wrap.find("#qlv3-save-date-btn").on("click", async (e) => {
			e.preventDefault();
			e.stopPropagation();
			const val = ($wrap.find("#qlv3-date-edit-input").val() || "").trim();
			if (val === (doc.transaction_date || "")) {
				$wrap.find("#qlv3-date-edit-popover").hide();
				return;
			}
			try {
				const res = await frappe.call({
					method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.update_quotation_date",
					args: { name: doc.name, transaction_date: val }
				});
				if (res && res.message) {
					frappe.show_alert({ message: __("Quotation date updated successfully"), indicator: "green" });
					me.renderDetail(doc.name);
				}
			} catch (err) {
				console.error(err);
				frappe.show_alert({ message: __("Failed to update date"), indicator: "red" });
			}
		});

		$(document).off("click.qlv3DatePop").on("click.qlv3DatePop", (e) => {
			if (!$(e.target).closest(".qlv3-meta-date-slot").length) {
				$wrap.find("#qlv3-date-edit-popover").hide();
			}
		});

		// Inline Delivery Timelines Edit Handler
		$wrap.find("#qlv3-change-delivery-btn, .qlv3-delivery-text").on("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			if (!canEditDelivery) return;
			const $pop = $wrap.find("#qlv3-delivery-edit-popover");
			$pop.toggle();
			if ($pop.is(":visible")) {
				$wrap.find("#qlv3-delivery-edit-input").focus().select();
			}
		});

		$wrap.find("#qlv3-cancel-delivery-btn").on("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			$wrap.find("#qlv3-delivery-edit-popover").hide();
		});

		$wrap.find("#qlv3-save-delivery-btn").on("click", async (e) => {
			e.preventDefault();
			e.stopPropagation();
			const val = ($wrap.find("#qlv3-delivery-edit-input").val() || "").trim();
			if (val === (doc.delivery_timelines || "")) {
				$wrap.find("#qlv3-delivery-edit-popover").hide();
				return;
			}
			try {
				const res = await frappe.call({
					method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.save_quotation_note_or_remarks",
					args: { name: doc.name, delivery_timelines: val }
				});
				if (res && res.message) {
					frappe.show_alert({ message: __("Delivery timelines updated"), indicator: "green" });
					me.renderDetail(doc.name);
				}
			} catch (err) {
				console.error(err);
				frappe.show_alert({ message: __("Failed to update delivery timelines"), indicator: "red" });
			}
		});

		$(document).off("click.qlv3DeliveryPop").on("click.qlv3DeliveryPop", (e) => {
			if (!$(e.target).closest(".qlv3-meta-delivery-slot").length) {
				$wrap.find("#qlv3-delivery-edit-popover").hide();
			}
		});

		$wrap.find("#qlv3-change-cust-btn").on("click", (e) => {
			e.preventDefault();
			if (!canEditCustomer) return;
			this.openCustomerPickerModal(doc);
		});

		$wrap.find("#qlv3-hero-reassign-btn").off("click").on("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			if (!canShare && !canWrite) return;
			this.openReassignModal(doc);
		});

		$wrap.find("#qlv3-change-company-btn, .qlv3-company-text").on("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			if (!canEditCompany) return;
			const $pop = $wrap.find("#qlv3-company-search-popover");
			$pop.toggle();
			if ($pop.is(":visible")) {
				$wrap.find("#qlv3-company-search-input").val("").focus();
				me._runCompanySearch(doc);
			}
		});

		$wrap.find("#qlv3-company-search-input").on("input focus", () => {
			if (!canEditCompany) return;
			me._runCompanySearch(doc);
		});

		$(document).off("click.qlv3CompanyPop").on("click.qlv3CompanyPop", (e) => {
			if (!$(e.target).closest(".qlv3-meta-company-slot").length) {
				$wrap.find("#qlv3-company-search-popover").hide();
			}
		});

		// 3. Stage Stepper (Matching actual quotation status lifecycle: Draft -> Quote Sent -> Confirmed -> COF created)
		const stageHist = doc._stage_history || {};
		const getStageDate = (key, fallback) => {
			if (stageHist[key] && stageHist[key].date) {
				const d = stageHist[key].date.split(" ")[0];
				return frappe.datetime.str_to_user(d);
			}
			return fallback;
		};

		const stages = [
			{ key: "Draft", label: "Draft", sub: getStageDate("Draft", txDateFormatted || "Created") },
			{ key: "Quote Sent", label: "Quote Sent", sub: getStageDate("Quote Sent", (curStatus === "Quote Sent" || curStatus === "Confirmed" || curStatus === "Ordered" || doc.docstatus >= 1) ? (txDateFormatted || "Sent") : "Pending") },
			{ key: "Confirmed", label: "Confirmed", sub: getStageDate("Confirmed", (curStatus === "Confirmed" || doc.status === "Ordered" || doc.status === "Accepted") ? "Confirmed" : "Pending") },
			{ key: "COF created", label: "COF created", sub: doc._linked_cof ? "Created" : "Next" }
		];

		let curStageIdx = 0;
		if (curStatus === "Draft") {
			curStageIdx = 0;
		} else if (curStatus === "Quote Sent") {
			curStageIdx = 1;
		} else if (curStatus === "Confirmed" || curStatus === "Ordered" || curStatus === "Accepted") {
			curStageIdx = doc._linked_cof ? 3 : 2;
		}
		if (doc._linked_cof) {
			curStageIdx = 3;
		}

		const fillPct = (curStageIdx / (stages.length - 1)) * 100;
		let stepperHtml = `
			<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
				<h4 style="margin:0;font-size:14px;font-weight:700;color:var(--ink);">Quotation progress</h4>
				<span style="font-size:11px;font-weight:700;color:#047857;background:#ecfdf5;padding:2px 8px;border-radius:999px;">Stage ${curStageIdx + 1} of 4: ${stages[curStageIdx].label}</span>
			</div>
			<div class="qlv3-stage-scroll-wrap">
				<div class="qlv3-stepper">
					<div class="qlv3-stepper-line"><div class="qlv3-stepper-fill" style="width:${fillPct}%;"></div></div>
		`;
		stages.forEach((st, idx) => {
			const done = idx < curStageIdx;
			const active = idx === curStageIdx;
			const stateClass = done ? "done" : (active ? "active" : "");
			const circleContent = done ? "✓" : (idx + 1);
			stepperHtml += `
				<div class="qlv3-step-node ${stateClass}" data-step-key="${st.key}" data-step-idx="${idx}" title="Click to update status to ${st.label}">
					<div class="qlv3-step-circle">${circleContent}</div>
					<div class="qlv3-step-text">${st.label}</div>
					<div style="font-size:10px;color:#94a3b8;margin-top:2px;">${st.sub}</div>
				</div>
			`;
		});
		stepperHtml += `</div></div>`;
		$wrap.find("#qlv3-stage").html(stepperHtml);

		// Stepper node click to transition status
		$wrap.find(".qlv3-step-node").on("click", async (e) => {
			if (!canWrite) {
				frappe.msgprint(__("You do not have write permission for this quotation."));
				return;
			}
			const targetKey = $(e.currentTarget).data("step-key");
			if (targetKey === curStatus) return;

			if (targetKey === "Quote Sent" || targetKey === "Confirmed" || targetKey === "COF created") {
				const ok = await this._checkPaymentApprovalGate(doc);
				if (!ok) return;
			}

			if (targetKey === "Draft" && curStatus !== "Draft") {
				this._doStatusChange("Draft", doc);
			} else if (targetKey === "Quote Sent" && curStatus !== "Quote Sent") {
				this._doStatusChange("Quote Sent", doc);
			} else if (targetKey === "Confirmed" && curStatus !== "Confirmed") {
				await frappe.call({
					method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.update_quotation_status",
					args: { name: doc.name, status: "Confirmed" }
				});
				frappe.show_alert({ message: `Quotation Confirmed!`, indicator: "green" });
				this.renderDetail(doc.name);
			} else if (targetKey === "COF created") {
				if (doc._linked_cof) {
					frappe.set_route("cof-list-v3", doc._linked_cof);
				} else if (curStatus === "Confirmed" || doc.status === "Ordered") {
					this.validateAndCreateCof(doc, (docToUse) => {
						const targetDoc = docToUse || doc;
						this.runQuoteToCofGate(targetDoc, () => {
							this.openCofNewView(targetDoc);
						});
					});
				} else {
					frappe.msgprint(__("Quotation must be Confirmed before creating a Customer Order Form."));
				}
			}
		});

		// 4. KPI Summary Cards (4 Dynamic Cards)
		let validTillText = "No expiry set";
		if (doc.valid_till) {
			const diff = Math.ceil((new Date(doc.valid_till) - new Date()) / (1000 * 60 * 60 * 24));
			if (!isNaN(diff)) {
				validTillText = diff > 0 ? `${diff} days left` : (diff === 0 ? "Expires today" : "Expired");
			}
		}

		const canEditValidTill = doc.docstatus !== 2 && canWrite;
		$wrap.find("#qlv3-kpis").html(`
			<div class="qlv3-kpi-card kpi-selling">
				<div class="k-label">Total selling</div>
				<div class="k-val">${formatCurr(totalAmt)}</div>
			</div>
			<div class="qlv3-kpi-card kpi-buying">
				<div class="k-label">Total buying</div>
				<div class="k-val">${formatCurr(totalBuying)}</div>
			</div>
			<div class="qlv3-kpi-card kpi-margin">
				<div class="k-label">Margin</div>
				<div class="k-val">${formatCurr(marginAmt)} · ${marginPct.toFixed(1)}%</div>
			</div>
			<div class="qlv3-kpi-card kpi-valid" style="position:relative;">
				<div class="k-label" style="display:flex;align-items:center;justify-content:space-between;">
					<span>Valid till</span>
					${canEditValidTill ? `
						<button id="qlv3-edit-valid-till-btn" class="qlv3-btn qlv3-btn-subtle qlv3-btn-xs" style="width:20px;height:20px;padding:0;display:inline-flex;align-items:center;justify-content:center;color:#7c3aed;border:1px solid #ddd6fe;background:#f5f3ff;border-radius:4px;cursor:pointer;" title="Edit Valid till">
							<i class="ti ti-pencil" style="font-size:11px;"></i>
						</button>
					` : ""}
				</div>
				<div class="k-val qlv3-valid-till-display" style="cursor:${canEditValidTill ? 'pointer' : 'default'};" title="${canEditValidTill ? 'Click to edit Valid till' : ''}">
					${validTillFormatted ? `${validTillFormatted} · ${validTillText}` : validTillText}
				</div>
				${canEditValidTill ? `
					<div class="qlv3-valid-till-edit" style="display:none;align-items:center;gap:4px;margin-top:6px;">
						<input type="date" id="qlv3-valid-till-input" value="${esc(doc.valid_till || '')}" style="height:28px;font-size:12px;padding:2px 6px;border:1px solid #7c3aed;border-radius:6px;outline:none;background:#fff;color:#1e293b;flex:1;min-width:0;box-shadow:0 0 0 2px rgba(124,58,237,0.15);" />
						<button id="qlv3-save-valid-till-btn" class="qlv3-btn qlv3-btn-primary qlv3-btn-xs" style="height:28px;width:28px;padding:0;display:inline-flex;align-items:center;justify-content:center;background:#7c3aed;border-color:#7c3aed;" title="Save">
							<i class="ti ti-check" style="font-size:12px;"></i>
						</button>
						<button id="qlv3-cancel-valid-till-btn" class="qlv3-btn qlv3-btn-subtle qlv3-btn-xs" style="height:28px;width:28px;padding:0;display:inline-flex;align-items:center;justify-content:center;color:#64748b;" title="Cancel">
							<i class="ti ti-x" style="font-size:12px;"></i>
						</button>
					</div>
				` : ""}
			</div>
		`);

		// Inline Valid Till Edit Handler
		if (canEditValidTill) {
			const startValidTillEdit = () => {
				$wrap.find(".qlv3-valid-till-display").hide();
				const $edit = $wrap.find(".qlv3-valid-till-edit").css("display", "flex");
				$edit.find("#qlv3-valid-till-input").focus();
			};

			const cancelValidTillEdit = () => {
				$wrap.find(".qlv3-valid-till-edit").hide();
				$wrap.find(".qlv3-valid-till-display").show();
			};

			const saveValidTillEdit = async () => {
				const $inp = $wrap.find("#qlv3-valid-till-input");
				const $btn = $wrap.find("#qlv3-save-valid-till-btn");
				const val = ($inp.val() || "").trim();
				const oldVal = (doc.valid_till || "").trim();

				if (val === oldVal) {
					cancelValidTillEdit();
					return;
				}

				$btn.prop("disabled", true).html('<i class="ti ti-loader"></i>');
				try {
					const res = await frappe.call({
						method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.update_quotation_valid_till",
						args: { name: doc.name, valid_till: val }
					});
					if (res && res.message) {
						doc.valid_till = val;

						// Recalculate formatted display
						const newFormatted = val ? frappe.datetime.str_to_user(val) : "";
						let newDiffText = "No expiry set";
						if (val) {
							const diff = Math.ceil((new Date(val) - new Date()) / (1000 * 60 * 60 * 24));
							if (!isNaN(diff)) {
								newDiffText = diff > 0 ? `${diff} days left` : (diff === 0 ? "Expires today" : "Expired");
							}
						}

						$wrap.find(".qlv3-valid-till-display").text(newFormatted ? `${newFormatted} · ${newDiffText}` : newDiffText);

						cancelValidTillEdit();
						frappe.show_alert({ message: __("Valid till updated successfully"), indicator: "green" });
					}
				} catch (e) {
					console.error("Failed to update valid till:", e);
					frappe.show_alert({ message: __("Failed to update valid till"), indicator: "red" });
				} finally {
					$btn.prop("disabled", false).html('<i class="ti ti-check" style="font-size:12px;"></i>');
				}
			};

			$wrap.off("click", "#qlv3-edit-valid-till-btn, .qlv3-valid-till-display").on("click", "#qlv3-edit-valid-till-btn, .qlv3-valid-till-display", (e) => {
				e.preventDefault();
				startValidTillEdit();
			});

			$wrap.off("click", "#qlv3-cancel-valid-till-btn").on("click", "#qlv3-cancel-valid-till-btn", (e) => {
				e.preventDefault();
				cancelValidTillEdit();
			});

			$wrap.off("click", "#qlv3-save-valid-till-btn").on("click", "#qlv3-save-valid-till-btn", (e) => {
				e.preventDefault();
				saveValidTillEdit();
			});

			$wrap.off("keydown", "#qlv3-valid-till-input").on("keydown", "#qlv3-valid-till-input", (e) => {
				if (e.key === "Enter") {
					e.preventDefault();
					saveValidTillEdit();
				} else if (e.key === "Escape") {
					e.preventDefault();
					cancelValidTillEdit();
				}
			});
		}

		// ======================================================================
		// SECTION 1: Items Card (Dynamic items)
		// ======================================================================
		const stripHtml = (html) => {
			if (!html) return "";
			return String(html)
				.replace(/<[^>]*>/g, " ")
				.replace(/&nbsp;/g, " ")
				.replace(/&amp;/g, "&")
				.replace(/&lt;/g, "<")
				.replace(/&gt;/g, ">")
				.replace(/&quot;/g, '"')
				.replace(/\s+/g, " ")
				.trim();
		};

		// Fetch opportunity items for live mismatch comparison if quote is linked to an opportunity
		let oppItemsMap = null;
		const oppItemsFromDetail = (doc && doc._opportunity_items && Array.isArray(doc._opportunity_items) && doc._opportunity_items.length)
			? doc._opportunity_items
			: (doc && doc._opportunity_detail && Array.isArray(doc._opportunity_detail.items) ? doc._opportunity_detail.items : null);

		if (oppItemsFromDetail && oppItemsFromDetail.length) {
			oppItemsMap = {};
			oppItemsFromDetail.forEach(oi => {
				const row = {
					qty: Number(oi.qty || 0),
					rate: Number(oi.rate || 0),
					name: oi.item_name || oi.item_code || oi.name
				};
				oppItemsMap[oi.name] = row;
				if (oi.item_code && !oppItemsMap[oi.item_code]) {
					oppItemsMap[oi.item_code] = row;
				}
			});
		} else if (doc.opportunity) {
			try {
				const oppRes = await frappe.call({
					method: "frappe.client.get",
					args: { doctype: "Opportunity", name: doc.opportunity },
					error: () => {}
				});
				const oppDoc = oppRes && oppRes.message;
				if (oppDoc && Array.isArray(oppDoc.items)) {
					oppItemsMap = {};
					oppDoc.items.forEach(oi => {
						const row = {
							qty: Number(oi.qty || 0),
							rate: Number(oi.rate || 0),
							name: oi.item_name || oi.item_code || oi.name
						};
						oppItemsMap[oi.name] = row;
						if (oi.item_code && !oppItemsMap[oi.item_code]) {
							oppItemsMap[oi.item_code] = row;
						}
					});
				}
			} catch (e) {
				console.warn("Could not load Opportunity items for comparison:", e);
			}
		}

		const editable = doc.docstatus !== 2 && canWrite; // editable in draft AND submitted if user has write permission
		const items = (doc.items || []).map(x => ({ ...x }));

		let taxLabel = "Taxes & charges";
		if (Array.isArray(doc.taxes) && doc.taxes.length) {
			const totalTaxRate = doc.taxes.reduce((s, t) => s + flt(t.rate), 0);
			if (totalTaxRate > 0) {
				taxLabel = `GST ${totalTaxRate}%`;
			} else if (doc.taxes[0].description) {
				taxLabel = doc.taxes[0].description;
			}
		}

		$wrap.find("#qlv3-items-card").html(`
			<div class="qlv3-items-card-head" style="display:flex;align-items:center;justify-content:space-between;">
				<div style="display:flex;align-items:center;gap:12px;">
					<h3>Items</h3>
					<span class="count">${items.length} item${items.length === 1 ? '' : 's'}</span>
				</div>
				<div style="display:flex;align-items:center;gap:8px;">
					${doc.opportunity ? `
						<button class="qlv3-btn qlv3-btn-subtle qlv3-btn-xs" id="qlv3-sync-opp-rates-btn" type="button" style="color:#2563eb;border-color:#bfdbfe;background:#eff6ff;font-weight:600;display:inline-flex;align-items:center;gap:4px;" title="Update Opportunity ${esc(doc.opportunity)} rates to match this Quotation">
							<i class="ti ti-refresh"></i> Sync Rates to Opp
						</button>
					` : ""}
					${editable ? `
						<button class="qlv3-btn qlv3-btn-primary qlv3-btn-xs" id="qlv3-detail-add-item-btn" type="button" style="font-weight:600;display:inline-flex;align-items:center;gap:5px;">
							<i class="ti ti-plus" style="font-size:13px;"></i> Add Item
						</button>
					` : ""}
				</div>
			</div>
			<div class="qlv3-itbl-wrap">
				<div class="qlv3-itbl-inner">
					<div class="qlv3-igrid qlv3-ihead">
						<span class="n">#</span>
						<span>Product</span>
						<span class="r">Qty</span>
						<span class="r">Rate</span>
						<span class="r">Disc %</span>
						<span class="r">Sell Amt</span>
						<span class="r">Buy Amt</span>
						<span class="r">ORC Amt</span>
						<span class="r">Margin</span>
						<span class="c"></span>
					</div>
					<div class="qlv3-items-list"></div>
				</div>
			</div>
			<div id="qlv3-items-save-bar" style="display:none;margin-top:12px;padding:10px 16px;background:rgba(37,99,235,0.08);border:1px solid rgba(37,99,235,0.25);border-radius:8px;align-items:center;justify-content:space-between;">
				<span style="font-size:12.5px;color:#2563eb;font-weight:600;display:flex;align-items:center;gap:6px;">
					<i class="ti ti-alert-circle"></i> You have unsaved item changes
				</span>
				<div style="display:flex;gap:8px;">
					<button class="qlv3-btn qlv3-btn-subtle qlv3-btn-xs" id="qlv3-cancel-items-btn" type="button">Cancel</button>
					<button class="qlv3-btn qlv3-btn-primary qlv3-btn-xs" id="qlv3-save-items-btn" type="button" style="font-weight:600;">
						<i class="ti ti-device-floppy"></i> Save Items
					</button>
				</div>
			</div>
			<div class="qlv3-items-summary-wrap">
				<div class="qlv3-items-summary-tbl">
					<div class="qlv3-sum-row">
						<span>Items total</span>
						<b>${formatCurr(netAmt + discAmt)}</b>
					</div>
					${discAmt > 0 ? `
					<div class="qlv3-sum-row disc">
						<span>Additional discount</span>
						<b>- ${formatCurr(discAmt)}</b>
					</div>` : ""}
					<div class="qlv3-sum-row">
						<span>Net total</span>
						<b>${formatCurr(netAmt)}</b>
					</div>
					<div class="qlv3-sum-row">
						<span>${esc(taxLabel)}</span>
						<b>${formatCurr(taxAmt)}</b>
					</div>
					<div class="qlv3-sum-row total">
						<span class="total-lbl">Grand total</span>
						<span class="total-val">${formatCurr(totalAmt)}</span>
					</div>
				</div>
			</div>
		`);

		const recalcDetailSummary = () => {
			const newNet = items.reduce((s, it) => s + (flt(it.amount) || 0), 0);
			const newQty = items.reduce((s, it) => s + (flt(it.qty) || 0), 0);
			let newTax = 0;
			if (Array.isArray(doc.taxes)) {
				doc.taxes.forEach(t => {
					if (t.charge_type === "On Net Total") {
						newTax += newNet * flt(t.rate) / 100;
					} else {
						newTax += flt(t.tax_amount);
					}
				});
			}
			const newGrand = newNet + newTax - discAmt;

			$wrap.find(".qlv3-items-card-head .count").text(`${items.length} item${items.length === 1 ? '' : 's'} · ${newQty} qty`);
			$wrap.find(".qlv3-sum-row:first-child b").text(formatCurr(newNet + discAmt));
			$wrap.find(".qlv3-sum-row:contains('Net total') b").text(formatCurr(newNet));
			$wrap.find(".qlv3-sum-row:contains('Taxes') b, .qlv3-sum-row:contains('GST') b").text(formatCurr(newTax));
			$wrap.find(".qlv3-sum-row:contains('Grand total') .total-val").text(formatCurr(newGrand));
		};

		const renderItemsTable = () => {
			let totalQty = 0;
			let itemsListHtml = "";
			if (items.length) {
				items.forEach((it, idx) => {
					const qty = flt(it.qty) || 1;
					totalQty += qty;
					const disc = flt(it.discount_percentage) || 0;
					const rate = (flt(it.price_list_rate) > 0 ? flt(it.price_list_rate) : flt(it.rate)) || 0;
					const amt = flt(it.amount) || (qty * rate * (1 - disc / 100));
					const bRate = flt(it.buying_rate) || 0;
					const bAmt = flt(it.buying_amount) || (bRate * qty);
					const orcAmt = flt(it.orc_amount || 0);
					const itMargin = amt - bAmt;
					const sqRef = it.supplier_quotation || it.supplier_quotation_no || (doc._supplier_quotes && doc._supplier_quotes.length ? doc._supplier_quotes[0].name : "");

					let isMismatch = false;
					let oppTarget = null;
					if (oppItemsMap) {
						const link = it.opportunity_item || "";
						oppTarget = (link && oppItemsMap[link]) || (it.item_code && oppItemsMap[it.item_code]) || null;
						if (oppTarget) {
							const effRate = Math.round(rate * (1 - disc / 100) * 100) / 100;
							const oppR = Math.round(flt(oppTarget.rate) * 100) / 100;
							isMismatch = (Number(qty) !== Number(oppTarget.qty) || Math.abs(effRate - oppR) > 0.01);
						}
					}

					const itemName = (it.item_name || "").trim();
					const itemCode = (it.item_code || "").trim();
					const primaryTitle = itemName || itemCode || "Item";

					const groupPart = (it.brand || it.item_group || "").trim();
					const statusPart = (it.renewal_status || it.item_type || it.support_type || it.uom || "").trim();

					const subParts = [];
					if (itemCode) {
						subParts.push(`<span class="qlv3-sub-item-code" style="font-weight:600;color:#334155;">${esc(itemCode)}</span>`);
					}
					if (groupPart) subParts.push(esc(groupPart));
					if (statusPart) {
						const sLower = statusPart.toLowerCase();
						if (sLower === "new") {
							subParts.push(`<span class="qlv3-item-status-new">New</span>`);
						} else if (sLower === "renewal") {
							subParts.push(`<span class="qlv3-item-status-renewal">Renewal</span>`);
						} else if (sLower === "upgrade") {
							subParts.push(`<span class="qlv3-item-status-upgrade">Upgrade</span>`);
						} else {
							subParts.push(esc(statusPart));
						}
					}
					const subHtml = subParts.length ? subParts.join(" · ") : esc(groupPart || it.uom || "Unit");

					itemsListHtml += `
						<div class="qlv3-irow" data-idx="${idx}" draggable="${editable}">
							<div class="qlv3-igrid">
								<span class="n qlv3-icell-num" style="display:inline-flex;align-items:center;gap:3px;">
									${editable ? `
										<span class="qlv3-drag-handle" title="Drag row to reorder" style="cursor:grab;display:inline-flex;color:#94a3b8;">
											<i class="ti ti-grip-vertical" style="font-size:14px;"></i>
										</span>
									` : ""}
									<span class="qlv3-row-idx">${idx + 1}</span>
								</span>
								<div class="qlv3-prod">
									<span class="pm">
										<b class="qlv3-item-name" title="${esc(primaryTitle)}">${esc(primaryTitle)}</b>
										<span class="ds">${subHtml}</span>
										${sqRef ? `<span class="qlv3-chips"><span class="qlv3-chip sq">SQ: ${esc(sqRef)}</span></span>` : ""}
									</span>
								</div>
								<span class="r qlv3-icell-qty" data-label="Qty">
									${editable
										? `<input class="qlv3-di-qty qlv3-icell-input" type="number" min="1" step="1" value="${qty}" data-idx="${idx}" style="width:58px;text-align:right;height:26px;padding:2px 6px;font-size:12px;font-weight:600;border:1px solid ${isMismatch ? '#dc2626' : '#cbd5e1'};color:${isMismatch ? '#dc2626' : 'inherit'};border-radius:6px;background:#fff;outline:none;" title="${isMismatch && oppTarget ? `Opportunity Qty: ${oppTarget.qty}` : ''}">`
										: qty}
								</span>
								<span class="r qlv3-icell-rate" data-label="Rate">
									${editable
										? `<input class="qlv3-di-rate qlv3-icell-input" type="number" min="0" step="0.01" value="${rate}" data-idx="${idx}" style="width:96px;text-align:right;height:26px;padding:2px 6px;font-size:12px;font-weight:600;border:1px solid ${isMismatch ? '#dc2626' : '#cbd5e1'};color:${isMismatch ? '#dc2626' : 'inherit'};border-radius:6px;background:#fff;outline:none;" title="${isMismatch && oppTarget ? `Opportunity Rate: ₹${oppTarget.rate} (No disc)` : ''}">`
										: `<b>${formatCurr(rate)}</b>`}
								</span>
								<span class="r qlv3-icell-disc" data-label="Disc %">
									${editable
										? `<input class="qlv3-di-disc qlv3-icell-input" type="number" min="0" max="100" step="any" value="${disc}" data-idx="${idx}" style="width:54px;text-align:right;height:26px;padding:2px 4px;font-size:12px;font-weight:600;border:1px solid ${isMismatch && disc > 0 ? '#dc2626' : '#cbd5e1'};color:${isMismatch && disc > 0 ? '#dc2626' : 'inherit'};border-radius:6px;background:#fff;outline:none;" placeholder="0" title="${isMismatch && oppTarget && disc > 0 ? `Opportunity has 0% disc, Net rate is ₹${Math.round(rate * (1 - disc / 100) * 100) / 100}` : ''}">`
										: `<span>${disc ? `${disc}%` : '0%'}</span>`}
								</span>
								<span class="r qlv3-icell-sell qlv3-di-amt" data-label="Sell Amt"><b style="color:#2563eb;">${formatCurr(amt)}</b></span>
								<span class="r qlv3-icell-buy" data-label="Buy Amt">${bAmt > 0 ? formatCurr(bAmt) : '—'}</span>
								<span class="r qlv3-icell-orc" data-label="ORC Amt">${orcAmt > 0 ? formatCurr(orcAmt) : '—'}</span>
								<span class="r qlv3-icell-margin" data-label="Margin"><b style="color:${itMargin >= 0 ? '#047857' : '#dc2626'};">${formatCurr(itMargin)}</b></span>
								<span class="c qlv3-acts" style="display:inline-flex;align-items:center;justify-content:center;gap:4px;">
									<button class="qlv3-item-btn qlv3-desc-trigger" data-idx="${idx}" title="View / Edit item description" type="button">
										<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
											<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
											<polyline points="14 2 14 8 20 8"></polyline>
											<line x1="16" y1="13" x2="8" y2="13"></line>
											<line x1="16" y1="17" x2="8" y2="17"></line>
											<polyline points="10 9 9 9 8 9"></polyline>
										</svg>
									</button>
									${editable ? `
										<button class="qlv3-item-btn qlv3-del-item-btn" data-idx="${idx}" title="Delete item" type="button" style="color:#dc2626;">
											<i class="ti ti-trash" style="font-size:14px;"></i>
										</button>
									` : ""}
								</span>
							</div>
						</div>
					`;
				});
			} else {
				itemsListHtml = `
					<div style="text-align:center;padding:36px 20px;color:#94a3b8;font-size:13px;">
						<div style="font-size:28px;margin-bottom:6px;">📦</div>
						<div>No items added to this quotation yet.</div>
						${editable ? `
							<button class="qlv3-btn qlv3-btn-primary qlv3-btn-xs" id="qlv3-empty-add-item-btn" type="button" style="margin-top:12px;font-weight:600;display:inline-flex;align-items:center;gap:5px;">
								<i class="ti ti-plus"></i> Add Item
							</button>
						` : ""}
					</div>
				`;
			}

			$wrap.find(".qlv3-items-list").html(itemsListHtml);
			recalcDetailSummary();
		};

		renderItemsTable();

		// Drag and Drop row reordering
		let draggedIdx = null;

		$wrap.off("dragstart.qlv3Drag", ".qlv3-irow").on("dragstart.qlv3Drag", ".qlv3-irow", function (e) {
			if (!editable) return;
			draggedIdx = parseInt($(this).data("idx"), 10);
			$(this).addClass("qlv3-row-dragging");
			e.originalEvent.dataTransfer.effectAllowed = "move";
			e.originalEvent.dataTransfer.setData("text/plain", String(draggedIdx));
		});

		$wrap.off("dragend.qlv3Drag", ".qlv3-irow").on("dragend.qlv3Drag", ".qlv3-irow", function () {
			$(this).removeClass("qlv3-row-dragging");
			$wrap.find(".qlv3-irow").removeClass("qlv3-drag-over-top qlv3-drag-over-bottom");
		});

		$wrap.off("dragover.qlv3Drag", ".qlv3-irow").on("dragover.qlv3Drag", ".qlv3-irow", function (e) {
			if (!editable || draggedIdx === null) return;
			e.preventDefault();
			e.originalEvent.dataTransfer.dropEffect = "move";
			const targetIdx = parseInt($(this).data("idx"), 10);
			if (targetIdx === draggedIdx) return;

			const rect = this.getBoundingClientRect();
			const relY = e.originalEvent.clientY - rect.top;
			const isBottom = relY > rect.height / 2;

			$wrap.find(".qlv3-irow").removeClass("qlv3-drag-over-top qlv3-drag-over-bottom");
			if (isBottom) {
				$(this).addClass("qlv3-drag-over-bottom");
			} else {
				$(this).addClass("qlv3-drag-over-top");
			}
		});

		$wrap.off("dragleave.qlv3Drag", ".qlv3-irow").on("dragleave.qlv3Drag", ".qlv3-irow", function () {
			$(this).removeClass("qlv3-drag-over-top qlv3-drag-over-bottom");
		});

		$wrap.off("drop.qlv3Drag", ".qlv3-irow").on("drop.qlv3Drag", ".qlv3-irow", function (e) {
			if (!editable || draggedIdx === null) return;
			e.preventDefault();
			e.stopPropagation();

			const targetIdx = parseInt($(this).data("idx"), 10);
			$wrap.find(".qlv3-irow").removeClass("qlv3-row-dragging qlv3-drag-over-top qlv3-drag-over-bottom");

			if (isNaN(draggedIdx) || isNaN(targetIdx) || draggedIdx === targetIdx) {
				draggedIdx = null;
				return;
			}

			// Move item from draggedIdx to targetIdx (reordering)
			const [moved] = items.splice(draggedIdx, 1);
			items.splice(targetIdx, 0, moved);
			items.forEach((it, i) => { it.idx = i + 1; });
			draggedIdx = null;

			renderItemsTable();
			$wrap.find("#qlv3-items-save-bar").css("display", "flex");
			frappe.show_alert({ message: __("Items reordered. Click Save Items to save changes."), indicator: "blue" });
		});

		// Description edit button
		$wrap.off("click", ".qlv3-desc-trigger").on("click", ".qlv3-desc-trigger", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const idx = parseInt($(e.currentTarget).data("idx"), 10);
			this.openItemDesc(doc, idx);
		});

		// Sync Rates to Opportunity button (Detail View)
		$wrap.off("click", "#qlv3-sync-opp-rates-btn").on("click", "#qlv3-sync-opp-rates-btn", () => {
			frappe.confirm(__("Update all rates and quantities on Opportunity {0} to match this Quotation?", [doc.opportunity]), async () => {
				const $btn = $wrap.find("#qlv3-sync-opp-rates-btn");
				$btn.prop("disabled", true).text("Syncing…");
				try {
					const res = await frappe.call({
						method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.sync_quotation_to_opportunity",
						args: { name: doc.name }
					});
					if (res && res.message && res.message.status === "success") {
						frappe.show_alert({ message: res.message.message || __("Opportunity updated!"), indicator: "green" });
						me.renderDetail(doc.name);
					}
				} catch (e) {
					console.error(e);
					frappe.show_alert({ message: __("Failed to update Opportunity"), indicator: "red" });
					$btn.prop("disabled", false).html('<i class="ti ti-refresh"></i> Sync Rates to Opp');
				}
			});
		});

		// Add Item button (Detail View)
		$wrap.off("click", "#qlv3-detail-add-item-btn, #qlv3-empty-add-item-btn").on("click", "#qlv3-detail-add-item-btn, #qlv3-empty-add-item-btn", () => {
			if (doc.opportunity) {
				me.openOpportunityItemPicker(doc.opportunity, items, (pickedItems) => {
					if (!pickedItems || !pickedItems.length) return;
					pickedItems.forEach(pi => {
						pi.idx = items.length + 1;
						items.push(pi);
					});
					renderItemsTable();
					$wrap.find("#qlv3-items-save-bar").css("display", "flex");
					frappe.show_alert({
						message: __("{0} item(s) added from Opportunity {1}. Click Save Items to save.", [pickedItems.length, doc.opportunity]),
						indicator: "green"
					});
				});
				return;
			}

			this.openPicker("New", null, {}, (pickedCodes, cat) => {
				if (!pickedCodes || !pickedCodes.length) return;
				pickedCodes.forEach(code => {
					const c = cat.find(x => x.name === code);
					if (!c) return;
					const rate = Number(c.rate) || 0;
					const buyRate = Math.round(rate * 0.8);
					items.push({
						name: "",
						idx: items.length + 1,
						item_code: c.name || c.item_code,
						item_name: c.item_name || c.name || "Item",
						description: c.description || c.item_name || c.name || "",
						brand: c.brand || "Others",
						opportunity_type: "New",
						renewal_status: "New",
						uom: c.stock_uom || c.uom || "Nos",
						qty: 1,
						rate: rate,
						amount: rate,
						buying_rate: buyRate,
						buying_amount: buyRate,
						discount_percentage: 0,
						orc_amount: 0,
					});
				});
				renderItemsTable();
				$wrap.find("#qlv3-items-save-bar").css("display", "flex");
				frappe.show_alert({ message: __("{0} item(s) added. Click Save Items to save.", [pickedCodes.length]), indicator: "green" });
			});
		});

		// Inline Qty, Rate, and Disc % input editing
		$wrap.off("input.qlv3ItemEdit", ".qlv3-di-qty, .qlv3-di-rate, .qlv3-di-disc").on("input.qlv3ItemEdit", ".qlv3-di-qty, .qlv3-di-rate, .qlv3-di-disc", (e) => {
			const $row = $(e.currentTarget).closest(".qlv3-irow");
			const idx = parseInt($row.data("idx"), 10);
			if (isNaN(idx) || !items[idx]) return;

			const q = flt($row.find(".qlv3-di-qty").val()) || 0;
			const r = flt($row.find(".qlv3-di-rate").val()) || 0;
			const d = flt($row.find(".qlv3-di-disc").val()) || 0;
			items[idx].qty = q;
			items[idx].rate = r;
			items[idx].price_list_rate = r;
			items[idx].discount_percentage = d;
			const sellAmt = q * r * (1 - d / 100);
			items[idx].amount = sellAmt;

			const bRate = flt(items[idx].buying_rate) || 0;
			const bAmt = bRate * q;
			items[idx].buying_amount = bAmt;
			const itMargin = sellAmt - bAmt;

			$row.find(".qlv3-di-amt").html(`<b style="color:#2563eb;">${formatCurr(sellAmt)}</b>`);
			$row.find(".qlv3-icell-buy").text(bAmt > 0 ? formatCurr(bAmt) : '—');
			$row.find(".qlv3-icell-margin").html(`<b style="color:${itMargin >= 0 ? '#047857' : '#dc2626'};">${formatCurr(itMargin)}</b>`);

			// Real-time mismatch highlighting against source Opportunity
			if (oppItemsMap) {
				const link = items[idx].opportunity_item || "";
				const oppTarget = (link && oppItemsMap[link]) || (items[idx].item_code && oppItemsMap[items[idx].item_code]) || null;
				if (oppTarget) {
					const effRate = Math.round(r * (1 - d / 100) * 100) / 100;
					const oppR = Math.round(flt(oppTarget.rate) * 100) / 100;
					const bad = (q !== oppTarget.qty || Math.abs(effRate - oppR) > 0.01);
					$row.find(".qlv3-di-qty, .qlv3-di-rate").css({
						"border-color": bad ? "#dc2626" : "#cbd5e1",
						"color": bad ? "#dc2626" : ""
					});
					if (bad && d > 0) {
						$row.find(".qlv3-di-disc").css({ "border-color": "#dc2626", "color": "#dc2626" });
					} else {
						$row.find(".qlv3-di-disc").css({ "border-color": "#cbd5e1", "color": "" });
					}
					if (bad) {
						$row.find(".qlv3-di-qty").attr("title", `Opportunity Qty: ${oppTarget.qty}`);
						$row.find(".qlv3-di-rate").attr("title", `Opportunity Rate: ₹${oppTarget.rate} (No disc)`);
						if (d > 0) {
							$row.find(".qlv3-di-disc").attr("title", `Opportunity has 0% disc, Net rate is ₹${effRate}`);
						}
					} else {
						$row.find(".qlv3-di-qty, .qlv3-di-rate, .qlv3-di-disc").removeAttr("title");
					}
				}
			}

			recalcDetailSummary();
			$wrap.find("#qlv3-items-save-bar").css("display", "flex");
		});

		$wrap.find("#qlv3-cancel-items-btn").off("click").on("click", () => {
			this.renderDetail(doc.name);
		});

		$wrap.find("#qlv3-save-items-btn").off("click").on("click", async () => {
			const saveBtn = $wrap.find("#qlv3-save-items-btn");
			saveBtn.prop("disabled", true).text("Saving…");

			try {
				const res = await frappe.call({
					method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.save_quotation_items",
					args: {
						name: doc.name,
						items: JSON.stringify(items.map((it, i) => ({
							name: it.name || "",
							idx: i + 1,
							item_code: it.item_code,
							item_name: it.item_name || it.item_code,
							qty: it.qty,
							rate: it.rate,
							price_list_rate: it.price_list_rate || it.rate,
							discount_percentage: flt(it.discount_percentage) || 0,
							buying_rate: it.buying_rate || 0,
							amount: it.amount,
							description: it.description || "",
							opportunity_item: it.opportunity_item || "",
							prevdoc_doctype: it.prevdoc_doctype || (doc.opportunity ? "Opportunity" : ""),
							prevdoc_docname: it.prevdoc_docname || (doc.opportunity || ""),
							brand: it.brand || "",
						})))
					}
				});
				if (res && res.message) {
					frappe.show_alert({ message: __("Items updated successfully!"), indicator: "green" });
					this.renderDetail(doc.name);
				}
			} catch (err) {
				console.error("Save items failed:", err);
				frappe.show_alert({ message: __("Failed to save items: ") + (err.message || "Error"), indicator: "red" });
				saveBtn.prop("disabled", false).html('<i class="ti ti-device-floppy"></i> Save Items');
			}
		});

		$wrap.off("click.qlv3Del", ".qlv3-del-item-btn").on("click.qlv3Del", ".qlv3-del-item-btn", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const idx = parseInt($(e.currentTarget).data("idx"), 10);
			if (isNaN(idx) || !items[idx]) return;
			const targetItem = items[idx];
			const itemName = targetItem.item_name || targetItem.item_code || `Item ${idx + 1}`;

			// If it's a newly added item in memory that hasn't been saved yet
			if (!targetItem.name) {
				items.splice(idx, 1);
				items.forEach((it, i) => { it.idx = i + 1; });
				renderItemsTable();
				$wrap.find("#qlv3-items-save-bar").css("display", "flex");
				frappe.show_alert({ message: __("Item removed."), indicator: "blue" });
				return;
			}

			frappe.confirm(__("Are you sure you want to remove item <b>{0}</b> from this quotation?", [frappe.utils.escape_html(itemName)]), async () => {
				try {
					const res = await frappe.call({
						method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.delete_quotation_item",
						args: {
							name: doc.name,
							item_row_name: targetItem.name
						}
					});
					if (res && res.message) {
						frappe.show_alert({ message: __("Item removed successfully!"), indicator: "green" });
						this.renderDetail(doc.name);
					}
				} catch (err) {
					console.error("Delete item failed:", err);
					frappe.show_alert({ message: __("Failed to remove item: ") + (err.message || "Error"), indicator: "red" });
				}
			});
		});

		// ======================================================================
		// SECTION 2: Payment Terms Card (Dynamic schedule & inline editor)
		// ======================================================================
		this.renderDetailPaymentTermsSection(doc, $wrap);

		// ======================================================================
		// SECTION 3: Discount & Taxes Row (Dynamic Discount & Taxes)
		// ======================================================================
		this.renderDetailDiscountSection(doc, $wrap);

		// Taxes & Charges Card (Dynamic Tax Category & taxes child table)
		this.renderDetailTaxesSection(doc, $wrap);

		// ======================================================================
		// SECTION 4: Terms and conditions Card (Dynamic from doc.terms & doc.tc_name)
		// ======================================================================
		// ======================================================================
		// SECTION 4: Terms and conditions & Customer Note / Delivery Timelines
		// ======================================================================
		let termsContentHtml = "";
		if (doc.terms) {
			const cleanTerms = me.decodeTermsHtml(doc.terms);
			termsContentHtml = `<div class="qlv3-terms-content" style="font-size:12.5px;line-height:1.6;color:#334155;margin:12px 0 14px;">${cleanTerms}</div>`;
		} else {
			termsContentHtml = `<div style="font-size:12px;color:#94a3b8;font-style:italic;margin:12px 0 14px;">No custom terms and conditions specified on this quotation.</div>`;
		}

		const custNoteVal = doc.customer_note || doc.remarks || "";
		const deliveryVal = doc.delivery_timelines || "";

		$wrap.find("#qlv3-terms-card").html(`
			<div class="qlv3-terms-grid">
				<div class="qlv3-terms-col-left">
					<div class="qlv3-sec-head">
						<div style="display:flex;align-items:center;gap:8px;">
							<i class="ti ti-file-text" style="color:#2563eb;font-size:16px;"></i>
							<h3 class="qlv3-sec-title">Terms and conditions</h3>
						</div>
						<div style="display:flex;align-items:center;gap:6px;">
							<span class="qlv3-pill" id="qlv3-tc-pill" style="background:#f1f5f9;color:#334155;font-size:11px;font-weight:600;">${esc(doc.tc_name || "Standard Terms")}</span>
							${canWrite ? `<button class="qlv3-btn qlv3-btn-subtle qlv3-btn-xs" id="qlv3-edit-terms-btn" style="font-size:11.5px;">Edit</button>` : ""}
						</div>
					</div>
					<div id="qlv3-terms-display" style="${canWrite ? "cursor:pointer;" : ""}" title="${canWrite ? "Click to edit terms & conditions" : ""}">${termsContentHtml}</div>
					<div id="qlv3-terms-edit-wrap" style="display:none;margin:12px 0 14px;">
						<div id="qlv3-terms-fieldgroup-mount"></div>
						<div style="display:flex;gap:6px;justify-content:flex-end;margin-top:10px;">
							<button class="qlv3-btn qlv3-btn-subtle qlv3-btn-xs" id="qlv3-cancel-terms-btn">Cancel</button>
							<button class="qlv3-btn qlv3-btn-primary qlv3-btn-xs" id="qlv3-save-terms-btn">Save Terms</button>
						</div>
					</div>
					<div class="qlv3-terms-footer">Printed on the quotation PDF after the items.</div>
				</div>

				<div class="qlv3-terms-col-right">
					<div>
						<div class="qlv3-sec-head" style="margin-bottom:8px;">
							<div style="display:flex;align-items:center;gap:8px;">
								<i class="ti ti-notes" style="color:#0284c7;font-size:16px;"></i>
								<h3 class="qlv3-sec-title">Customer Note</h3>
							</div>
							${canWrite ? `<button class="qlv3-btn qlv3-btn-subtle qlv3-btn-xs" id="qlv3-edit-cnote-btn" style="font-size:11.5px;">Edit</button>` : ""}
						</div>
						<div id="qlv3-cnote-display" style="font-size:12.5px;line-height:1.5;color:#334155;background:#f8fafc;padding:10px 12px;border-radius:8px;border:1px solid #e2e8f0;${canWrite ? "cursor:pointer;" : ""}min-height:50px;" title="${canWrite ? "Click to edit customer note" : ""}">
							${custNoteVal ? esc(custNoteVal).replace(/\n/g, '<br>') : '<span style="color:#94a3b8;font-style:italic;">No customer note or instructions added. Click to add.</span>'}
						</div>
						<div id="qlv3-cnote-edit-wrap" style="display:none;margin-top:6px;">
							<textarea id="qlv3-cnote-input" class="qlv3-form-textarea" rows="3" style="width:100%;font-size:12px;box-sizing:border-box;" placeholder="Enter customer note or special instructions…">${esc(custNoteVal)}</textarea>
							<div style="display:flex;gap:6px;justify-content:flex-end;margin-top:6px;">
								<button class="qlv3-btn qlv3-btn-subtle qlv3-btn-xs" id="qlv3-cancel-cnote-btn">Cancel</button>
								<button class="qlv3-btn qlv3-btn-primary qlv3-btn-xs" id="qlv3-save-cnote-btn">Save Note</button>
							</div>
						</div>
					</div>

					<div style="margin-top:14px;padding-top:12px;border-top:1px dashed #e2e8f0;">
						<div class="qlv3-sec-head" style="margin-bottom:6px;">
							<div style="display:flex;align-items:center;gap:8px;">
								<i class="ti ti-truck-delivery" style="color:#059669;font-size:16px;"></i>
								<h3 class="qlv3-sec-title">Delivery Timelines</h3>
							</div>
							${canWrite ? `<button class="qlv3-btn qlv3-btn-subtle qlv3-btn-xs" id="qlv3-edit-dtimelines-btn" style="font-size:11.5px;">Edit</button>` : ""}
						</div>
						<div id="qlv3-dtimelines-display" style="font-size:12.5px;font-weight:600;color:#0f766e;${canWrite ? "cursor:pointer;" : ""}" title="${canWrite ? "Click to edit delivery timelines" : ""}">
							${deliveryVal ? esc(deliveryVal) : '<span style="color:#94a3b8;font-style:italic;font-weight:normal;">Not specified (e.g. 2-3 Weeks). Click to set.</span>'}
						</div>
						<div id="qlv3-dtimelines-edit-wrap" style="display:none;margin-top:6px;">
							<input type="text" id="qlv3-dtimelines-input" class="qlv3-form-input" style="width:100%;font-size:12px;box-sizing:border-box;" placeholder="e.g. 2-3 Weeks, Immediate, 7-10 Days" value="${esc(deliveryVal)}" />
							<div style="display:flex;gap:6px;justify-content:flex-end;margin-top:6px;">
								<button class="qlv3-btn qlv3-btn-subtle qlv3-btn-xs" id="qlv3-cancel-dtimelines-btn">Cancel</button>
								<button class="qlv3-btn qlv3-btn-primary qlv3-btn-xs" id="qlv3-save-dtimelines-btn">Save</button>
							</div>
						</div>
					</div>
				</div>
			</div>
		`);

		// Terms and Conditions Inline FieldGroup (Standard Quotation behavior with rich text)
		let termsFieldGroup = null;

		$wrap.find("#qlv3-edit-terms-btn, #qlv3-terms-display").on("click", (e) => {
			if ($(e.target).closest("a").length) return;
			$wrap.find("#qlv3-terms-display").hide();
			$wrap.find("#qlv3-terms-edit-wrap").show();

			const $mount = $wrap.find("#qlv3-terms-fieldgroup-mount");
			if (!termsFieldGroup) {
				$mount.empty();
				termsFieldGroup = new frappe.ui.FieldGroup({
					parent: $mount,
					fields: [
						{
							fieldname: "tc_name",
							label: __("Terms Template"),
							fieldtype: "Link",
							options: "Terms and Conditions",
							default: doc.tc_name || "",
							get_query: () => {
								return {
									filters: { selling: 1, disabled: 0 }
								};
							},
							change: () => {
								const tc = termsFieldGroup.get_value("tc_name");
								if (tc) {
									frappe.call({
										method: "erpnext.setup.doctype.terms_and_conditions.terms_and_conditions.get_terms_and_conditions",
										args: {
											template_name: tc,
											doc: doc
										},
										callback: (r) => {
											if (!r.exc && r.message) {
												termsFieldGroup.set_value("terms", r.message);
											}
										}
									});
								} else {
									termsFieldGroup.set_value("terms", "");
								}
							}
						},
						{
							fieldname: "terms",
							label: __("Terms Description"),
							fieldtype: "Text Editor",
							default: doc.terms || ""
						}
					]
				});
				termsFieldGroup.make();
				$mount.find(".form-section").css({ "padding": 0, "border": "none", "background": "transparent" });
				$mount.find(".form-column").css({ "padding": 0 });
				$mount.find(".frappe-control").css({ "margin-bottom": "8px" });
				$mount.find(".control-label").css({
					"font-size": "11px",
					"font-weight": "700",
					"color": "#64748b",
					"text-transform": "uppercase",
					"letter-spacing": ".04em",
					"margin-bottom": "4px"
				});
				$mount.find(".ql-editor").css({
					"min-height": "120px",
					"max-height": "220px",
					"font-size": "12px",
					"line-height": "1.6",
					"color": "#334155"
				});
			} else {
				termsFieldGroup.set_values({
					tc_name: doc.tc_name || "",
					terms: doc.terms || ""
				});
			}
		});

		$wrap.find("#qlv3-cancel-terms-btn").on("click", () => {
			$wrap.find("#qlv3-terms-edit-wrap").hide();
			$wrap.find("#qlv3-terms-display").show();
		});

		$wrap.find("#qlv3-save-terms-btn").on("click", async () => {
			if (!canWrite) return;
			const values = termsFieldGroup ? (termsFieldGroup.get_values() || {}) : {};
			const termsVal = values.terms || "";
			const selTemplate = values.tc_name || "";

			await frappe.call({
				method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.save_quotation_note_or_remarks",
				args: { name: doc.name, terms: termsVal, tc_name: selTemplate }
			});

			frappe.show_alert({ message: __("Terms and conditions updated!"), indicator: "green" });
			doc.terms = termsVal;
			doc.tc_name = selTemplate;
			$wrap.find("#qlv3-tc-pill").text(selTemplate || "Standard Terms");
			const updatedHtml = termsVal
				? `<div class="qlv3-terms-content" style="font-size:12.5px;line-height:1.6;color:#334155;margin:12px 0 14px;">${termsVal}</div>`
				: `<div style="font-size:12px;color:#94a3b8;font-style:italic;margin:12px 0 14px;">No custom terms and conditions specified on this quotation.</div>`;
			$wrap.find("#qlv3-terms-display").html(updatedHtml).show();
			$wrap.find("#qlv3-terms-edit-wrap").hide();
		});

		// Customer Note event listeners
		$wrap.find("#qlv3-edit-cnote-btn, #qlv3-cnote-display").on("click", () => {
			$wrap.find("#qlv3-cnote-display").hide();
			$wrap.find("#qlv3-cnote-edit-wrap").show();
			$wrap.find("#qlv3-cnote-input").focus();
		});
		$wrap.find("#qlv3-cancel-cnote-btn").on("click", () => {
			$wrap.find("#qlv3-cnote-edit-wrap").hide();
			$wrap.find("#qlv3-cnote-display").show();
		});
		$wrap.find("#qlv3-save-cnote-btn").on("click", async () => {
			if (!canWrite) return;
			const text = $wrap.find("#qlv3-cnote-input").val().trim();
			await frappe.call({
				method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.save_quotation_note_or_remarks",
				args: { name: doc.name, customer_note: text }
			});
			frappe.show_alert({ message: __("Customer note updated!"), indicator: "green" });
			doc.customer_note = text;
			$wrap.find("#qlv3-cnote-display").html(text ? esc(text).replace(/\n/g, '<br>') : '<span style="color:#94a3b8;font-style:italic;">No customer note or instructions added. Click to add.</span>').show();
			$wrap.find("#qlv3-cnote-edit-wrap").hide();
		});

		// Delivery Timelines event listeners
		$wrap.find("#qlv3-edit-dtimelines-btn, #qlv3-dtimelines-display").on("click", () => {
			$wrap.find("#qlv3-dtimelines-display").hide();
			$wrap.find("#qlv3-dtimelines-edit-wrap").show();
			$wrap.find("#qlv3-dtimelines-input").focus();
		});
		$wrap.find("#qlv3-cancel-dtimelines-btn").on("click", () => {
			$wrap.find("#qlv3-dtimelines-edit-wrap").hide();
			$wrap.find("#qlv3-dtimelines-display").show();
		});
		$wrap.find("#qlv3-save-dtimelines-btn").on("click", async () => {
			if (!canWrite) return;
			const text = $wrap.find("#qlv3-dtimelines-input").val().trim();
			await frappe.call({
				method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.save_quotation_note_or_remarks",
				args: { name: doc.name, delivery_timelines: text }
			});
			frappe.show_alert({ message: __("Delivery timelines updated!"), indicator: "green" });
			doc.delivery_timelines = text;
			$wrap.find("#qlv3-dtimelines-display").html(text ? esc(text) : '<span style="color:#94a3b8;font-style:italic;font-weight:normal;">Not specified. Click to set.</span>').show();
			$wrap.find("#qlv3-dtimelines-edit-wrap").hide();
		});

		// ======================================================================
		// SECTION 5: Contacts & Addresses Row (Dynamic Contacts & Addresses)
		// ======================================================================
		this.renderDetailContacts(doc);

		// Addresses Card (Dynamic Billing, Shipping & Company Addresses)
		this.renderDetailAddresses(doc, $wrap);

		// ======================================================================
		// SECTION 6: Activity Section (Timeline, Notes, Calls, Appts, Tasks, Comments, Audit)
		// ======================================================================
		this.renderDetailActivitySection(doc);

		// ======================================================================
		// RIGHT SIDEBAR: (Fully Dynamic Cards)
		// ======================================================================
		const apInfo = doc._approval_info;
		const userRoles = frappe.user_roles || frappe.boot?.user?.roles || [];
		const isManagerUser = userRoles.includes("System Manager") || userRoles.includes("Sales Manager") || userRoles.includes("Sales Master Manager") || frappe.session.user === "Administrator";
		const isApRequester = apInfo && (apInfo.requested_by === frappe.session.user || frappe.session.user === "Administrator");

		let approvalCardHtml = "";
		if (apInfo) {
			const reqDate = apInfo.requested_on ? frappe.datetime.str_to_user(apInfo.requested_on) : "";
			const appDate = apInfo.approved_on ? frappe.datetime.str_to_user(apInfo.approved_on) : "";
			const isPending = apInfo.status === "Pending";
			const isApproved = apInfo.status === "Approved";
			const isRejected = apInfo.status === "Rejected";

			const pillStyle = isApproved
				? "background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;"
				: (isPending
					? "background:#fef3c7;color:#b45309;border:1px solid #fde68a;"
					: (isRejected ? "background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;" : "background:#f1f5f9;color:#64748b;border:1px solid #cbd5e1;"));

			approvalCardHtml = `
				<div class="qlv3-side-card">
					<div class="qlv3-side-card-head">
						<h4>Payment terms approval</h4>
						<span class="qlv3-pill" style="${pillStyle}font-size:10.5px;font-weight:700;">${esc(apInfo.status || "Pending")}</span>
					</div>
					<div style="font-size:11px;color:#64748b;margin-bottom:12px;">${esc(apInfo.name)} · Approval Request</div>
					<div style="display:flex;flex-direction:column;gap:12px;font-size:12px;">
						<div style="display:flex;align-items:flex-start;gap:8px;">
							<div style="width:7px;height:7px;border-radius:50%;background:#3b82f6;margin-top:5px;flex-shrink:0;"></div>
							<div>
								<div style="font-weight:600;color:var(--ink);">Requested by ${esc(apInfo.requested_by || "User")}</div>
								${reqDate ? `<div style="font-size:10.5px;color:#94a3b8;margin:2px 0 4px;">${reqDate}</div>` : ""}
								${(apInfo.request_remarks || apInfo.custom_payment_terms_reason) ? `<div style="font-size:11.5px;color:#475569;line-height:1.4;">"${esc(apInfo.request_remarks || apInfo.custom_payment_terms_reason)}"</div>` : ""}
							</div>
						</div>
						${apInfo.approved_by ? `
						<div style="display:flex;align-items:flex-start;gap:8px;">
							<div style="width:7px;height:7px;border-radius:50%;background:${isApproved ? '#10b981' : '#ef4444'};margin-top:5px;flex-shrink:0;"></div>
							<div>
								<div style="font-weight:600;color:var(--ink);">${isApproved ? "Approved by" : (isRejected ? "Rejected by" : "Reviewed by")} ${esc(apInfo.approved_by)}</div>
								${appDate ? `<div style="font-size:10.5px;color:#94a3b8;margin:2px 0 4px;">${appDate}</div>` : ""}
								${(apInfo.decision_remarks || apInfo.remarks) ? `<div style="font-size:11.5px;color:#475569;line-height:1.4;">"${esc(apInfo.decision_remarks || apInfo.remarks)}"</div>` : ""}
							</div>
						</div>` : ""}
					</div>
					${isPending && isManagerUser ? `
					<div style="margin-top:12px;padding-top:10px;border-top:1px solid rgba(0,0,0,0.06);">
						<button id="qlv3-side-review-btn" class="qlv3-btn qlv3-btn-xs" style="width:100%;background:#16a34a;color:#fff;border:none;font-weight:600;padding:6px;border-radius:6px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:4px;">
							<i class="ti ti-check"></i> Review & Approve Below
						</button>
					</div>` : ""}
					${isPending && isApRequester && !isManagerUser ? `
					<div style="margin-top:12px;padding-top:10px;border-top:1px solid rgba(0,0,0,0.06);">
						<button id="qlv3-side-withdraw-btn" data-approval-name="${apInfo.name}" class="qlv3-btn qlv3-btn-xs" style="width:100%;background:#fff;border:1px solid #d1d5db;color:#374151;font-weight:600;padding:5px;border-radius:6px;cursor:pointer;">
							<i class="ti ti-x"></i> Withdraw Request
						</button>
					</div>` : ""}
				</div>
			`;
		} else {
			approvalCardHtml = `
				<div class="qlv3-side-card">
					<div class="qlv3-side-card-head">
						<h4>Payment terms approval</h4>
						<span class="qlv3-pill" style="background:#f1f5f9;color:#64748b;font-size:10.5px;font-weight:700;">Standard</span>
					</div>
					<div style="font-size:11.5px;color:#64748b;line-height:1.4;">Standard payment terms applied. No manager approval required.</div>
				</div>
			`;
		}

		// 2. Versions Card (Dynamic sibling quotes from doc._versions)
		let versionsHtml = "";
		(doc._versions || []).forEach(v => {
			const isCurrent = v.name === doc.name;
			const vDate = v.date ? frappe.datetime.str_to_user(v.date.split(" ")[0]) : "";
			const vSubj = v.subject || (isCurrent ? (doc.subject || doc.title || "") : "");
			versionsHtml += `
				<div class="qlv3-version-row ${isCurrent ? 'active' : ''}" style="cursor:pointer;" onclick="frappe.set_route('quote-list-v3', '${esc(v.name)}')">
					<div style="display:flex;align-items:flex-start;gap:8px;flex:1;min-width:0;">
						<span class="qlv3-version-badge" style="margin-top:2px;">${esc(v.version_label || 'v1')}</span>
						<div style="flex:1;min-width:0;">
							<div style="font-weight:${isCurrent ? '700' : '600'};color:${isCurrent ? '#1e40af' : '#475569'};font-size:12.5px;">${esc(v.name)}</div>
							${vSubj ? `<div class="qlv3-version-subj" style="font-size:11.5px;color:#334155;margin:2px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${esc(vSubj)}">${esc(vSubj)}</div>` : ""}
							<div style="font-size:10.5px;color:#64748b;">${vDate ? vDate + ' · ' : ''}${formatCurr(v.grand_total)}</div>
						</div>
					</div>
					<span class="qlv3-pill" style="background:${isCurrent ? '#ecfdf5' : '#f1f5f9'};color:${isCurrent ? '#047857' : '#64748b'};font-size:10px;padding:2px 6px;margin-left:6px;flex-shrink:0;">${esc(v.status || (isCurrent ? 'Active' : 'Closed'))}</span>
				</div>
			`;
		});

		// 3. Linked Documents Card (Dynamic from opportunity, supplier quotes, COF, Sales Orders)
		let linkedDocsHtml = "";
		if (doc.opportunity) {
			const oppStatus = (doc._opportunity_detail && doc._opportunity_detail.status) || "Active";
			linkedDocsHtml += `
				<div class="qlv3-doc-link-row">
					<div style="display:flex;align-items:center;gap:8px;">
						<span class="qlv3-doc-pill" style="background:#eff6ff;color:#2563eb;">OPP</span>
						<a href="/app/opp-list-v3/${esc(doc.opportunity)}" style="font-weight:600;color:var(--ink);">${esc(doc.opportunity)}</a>
					</div>
					<span style="font-size:11px;font-weight:600;color:#047857;">${esc(oppStatus)}</span>
				</div>
			`;
		}

		(doc._supplier_quotes || []).forEach(sq => {
			linkedDocsHtml += `
				<div class="qlv3-doc-link-row">
					<div style="display:flex;align-items:center;gap:8px;">
						<span class="qlv3-doc-pill" style="background:#f0fdf4;color:#16a34a;">SQ</span>
						<a href="/app/supplier-quote-list/${esc(sq.name)}" data-route-page="supplier-quote-list" data-doc-name="${esc(sq.name)}" style="font-weight:600;color:var(--ink);">${esc(sq.name)}</a>
					</div>
					<span style="font-size:11px;font-weight:600;color:#16a34a;">${esc(sq.status || "Received")}</span>
				</div>
			`;
		});

		if (doc._approval_info) {
			linkedDocsHtml += `
				<div class="qlv3-doc-link-row">
					<div style="display:flex;align-items:center;gap:8px;">
						<span class="qlv3-doc-pill" style="background:#fef3c7;color:#b45309;">APR</span>
						<span style="font-weight:600;color:var(--ink);">${esc(doc._approval_info.name)}</span>
					</div>
					<span style="font-size:11px;font-weight:600;color:#047857;">${esc(doc._approval_info.status)}</span>
				</div>
			`;
		}

		(doc._linked_so || []).forEach(so => {
			linkedDocsHtml += `
				<div class="qlv3-doc-link-row">
					<div style="display:flex;align-items:center;gap:8px;">
						<span class="qlv3-doc-pill" style="background:#f5f3ff;color:#7c3aed;">SO</span>
						<a href="/app/sales-order/${esc(so.name)}" style="font-weight:600;color:var(--ink);">${esc(so.name)}</a>
					</div>
					<span style="font-size:11px;font-weight:600;color:#2563eb;">${esc(so.status || "Active")}</span>
				</div>
			`;
		});

		const linkedCofs = (doc._linked_cofs && doc._linked_cofs.length) ? doc._linked_cofs : (doc._linked_cof ? [{ name: doc._linked_cof, status: "Created" }] : []);
		linkedCofs.forEach(cof => {
			linkedDocsHtml += `
				<div class="qlv3-doc-link-row">
					<div style="display:flex;align-items:center;gap:8px;">
						<span class="qlv3-doc-pill" style="background:#f1f5f9;color:#64748b;">COF</span>
						<a href="/app/cof-list/${esc(cof.name)}" style="font-weight:600;color:var(--ink);">${esc(cof.name)}</a>
					</div>
					<span style="font-size:11px;font-weight:600;color:#047857;">${esc(cof.status || "Created")}</span>
				</div>
			`;
		});

		if (!linkedDocsHtml) {
			linkedDocsHtml = `<div style="font-size:12px;color:#94a3b8;font-style:italic;padding:6px 0;">No linked documents.</div>`;
		}

		// 4. Comments Card (Dynamic comments - latest 3 comments)
		const allComments = doc._comments || [];
		const comments = allComments.slice(0, 3);
		let commentsHtml = "";
		if (comments.length) {
			comments.forEach(c => {
				const cDate = c.creation ? frappe.datetime.comment_when(c.creation) : "";
				const contentHtml = this.formatComment(c.content || c.text);
				commentsHtml += `
					<div style="background:#f8fafc;border-radius:8px;padding:8px 10px;font-size:12px;line-height:1.5;color:#1e293b;">
						<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:2px;">
							<b style="font-weight:600;color:#0f172a;">${esc(c.by || c.comment_by || "User")}</b>
							<span style="font-size:10.5px;color:#94a3b8;">${cDate}</span>
						</div>
						<div style="font-size:12px;color:#334155;word-break:break-word;">${contentHtml}</div>
					</div>
				`;
			});
		} else {
			commentsHtml = `<div style="font-size:11.5px;color:#94a3b8;font-style:italic;padding:4px 0;">No comments yet.</div>`;
		}

		// 5. Attachments Card (Dynamic attachments with delete button)
		const attachments = doc._attachments || [];
		let attHtml = "";
		if (attachments.length) {
			attachments.forEach(att => {
				const ext = (att.file_name || "").split(".").pop().toUpperCase().slice(0, 4) || "FILE";
				const sizeKb = att.file_size ? Math.round(att.file_size / 1024) + " KB" : "";
				const attDate = att.creation ? frappe.datetime.str_to_user(att.creation.split(" ")[0]) : "";
				attHtml += `
					<div class="qlv3-att-row" data-file-url="${esc(att.file_url)}">
						<span class="qlv3-att-icon">${esc(ext)}</span>
						<div class="qlv3-att-info" style="flex:1;min-width:0;cursor:pointer;" title="Click to view file">
							<div style="font-weight:600;font-size:12px;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(att.file_name)}</div>
							<div style="font-size:10.5px;color:#94a3b8;">${sizeKb ? sizeKb + ' · ' : ''}${esc(att.owner || '')}${attDate ? ' · ' + attDate : ''}</div>
						</div>
						<button type="button" class="qlv3-att-del-btn" data-file-name="${esc(att.name)}" data-file-title="${esc(att.file_name)}" title="Delete attachment">
							<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
								<polyline points="3 6 5 6 21 6"></polyline>
								<path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
								<line x1="10" y1="11" x2="10" y2="17"></line>
								<line x1="14" y1="11" x2="14" y2="17"></line>
							</svg>
						</button>
					</div>
				`;
			});
		} else {
			attHtml = `<div style="font-size:11.5px;color:#94a3b8;font-style:italic;padding:4px 0;">No attachments uploaded.</div>`;
		}

		$wrap.find("#qlv3-side").html(`
			<!-- 1. Payment Terms Approval Card -->
			${approvalCardHtml}

			<!-- 2. Versions Card -->
			<div class="qlv3-side-card">
				<div class="qlv3-side-card-head">
					<h4>Versions</h4>
					${doc.opportunity ? `<span style="font-size:11px;font-weight:600;color:#64748b;">${esc(doc.opportunity)}</span>` : ""}
				</div>
				<div class="qlv3-version-list">${versionsHtml}</div>
			</div>

			<!-- 3. Linked Documents Card -->
			<div class="qlv3-side-card">
				<div class="qlv3-side-card-head">
					<h4>Linked documents</h4>
				</div>
				<div class="qlv3-doc-link-list">${linkedDocsHtml}</div>
			</div>

			<!-- Team & Access Card -->
			<div class="qlv3-side-card" id="qlv3-team-access"></div>

			<!-- 4. Comments Card -->
			<div class="qlv3-side-card">
				<div class="qlv3-side-card-head" style="margin-bottom:8px;display:flex;align-items:baseline;justify-content:space-between;">
					<h4>Comments</h4>
					<span style="font-size:11px;color:#94a3b8;font-weight:500;">${allComments.length} total</span>
				</div>
				<div class="qlv3-comments-list" style="display:flex;flex-direction:column;gap:6px;font-size:12px;">${commentsHtml}</div>
				${allComments.length > 3 ? `
					<button class="qlv3-btn-subtle" data-act="view-all-comments-activity" style="margin-top:6px;padding:0;font-size:11.5px;color:#2563eb;background:none;border:none;font-weight:600;cursor:pointer;text-align:left;display:inline-flex;align-items:center;gap:4px;">
						View all ${allComments.length} comments in Activity →
					</button>
				` : ''}
				<div class="rel-wrap" style="position:relative;margin-top:10px;display:flex;flex-direction:column;gap:6px;">
					<textarea id="qlv3-side-comment-input" placeholder="Write a comment… type @ to mention someone" style="width:100%;height:56px;font-size:12px;border:1px solid #d5dbec;border-radius:8px;padding:8px 10px;color:#161a33;box-sizing:border-box;resize:none;outline:none;line-height:1.4;"></textarea>
					<div id="qlv3SideMentionDropdown" class="mention-dropdown hidden"></div>
					<button class="qlv3-btn qlv3-btn-primary qlv3-btn-xs" id="qlv3-side-comment-btn" style="align-self:flex-end;height:26px;padding:0 12px;font-size:11px;font-weight:600;">Post Comment</button>
				</div>
			</div>

			<!-- 5. Attachments Card -->
			<div class="qlv3-side-card">
				<div class="qlv3-side-card-head">
					<h4>Attachments</h4>
					<button class="qlv3-btn qlv3-btn-subtle qlv3-btn-xs" id="qlv3-side-upload-btn" style="font-size:11px;padding:2px 8px;">Upload</button>
				</div>
				<div class="qlv3-att-list">${attHtml}</div>
			</div>
		`);

		// Sidebar event listeners
		// Setup inline comment @-mention autocomplete
		const sideMentionMap = {};
		const $sideTa = $wrap.find("#qlv3-side-comment-input");
		const $sideDd = $wrap.find("#qlv3SideMentionDropdown");
		this.setupMentionAutocomplete($sideTa, $sideDd, sideMentionMap);

		// View all comments in Activity section
		$wrap.find('[data-act="view-all-comments-activity"]').off("click").on("click", (e) => {
			e.preventDefault();
			this.renderDetailActivitySection(doc, "Comments");
			const $act = this.$content.find("#qlv3-activity-card");
			if ($act.length) {
				$act[0].scrollIntoView({ behavior: "smooth", block: "start" });
			}
		});

		// Post Comment
		const handleAddComment = async () => {
			const text = $sideTa.val().trim();
			if (!text) {
				frappe.msgprint(__("Please write a comment first."));
				return;
			}
			const $btn = $wrap.find("#qlv3-side-comment-btn");
			$btn.prop("disabled", true).text(__("Posting…"));
			try {
				let html = text;
				Object.keys(sideMentionMap).forEach((nameKey) => {
					const email = sideMentionMap[nameKey];
					const span = `<span class="mention" data-id="${esc(email)}" data-value="${esc(nameKey)}" data-denotation-char="@">@${esc(nameKey)}</span>`;
					html = html.split("@" + nameKey).join(span);
				});

				await new Promise((resolve, reject) => {
					frappe.call({
						method: "frappe.desk.form.utils.add_comment",
						args: {
							reference_doctype: "Quotation",
							reference_name: doc.name,
							content: html,
							comment_email: frappe.session.user,
							comment_by: frappe.session.user_fullname || frappe.session.user
						},
						callback: (r) => (r && r.message ? resolve(r.message) : reject(new Error("Failed to post comment"))),
						error: reject
					});
				});

				frappe.show_alert({ message: __("Comment added!"), indicator: "green" });
				$sideTa.val("");
				await this.reloadDetailActivities(doc);
				this.renderDetail(doc.name);
			} catch (err) {
				console.error("Error adding comment:", err);
				frappe.show_alert({ message: __("Failed to post comment"), indicator: "red" });
				$btn.prop("disabled", false).text(__("Post Comment"));
			}
		};

		$wrap.find("#qlv3-side-comment-btn").off("click").on("click", handleAddComment);
		$sideTa.off("keydown.qlv3enter").on("keydown.qlv3enter", (e) => {
			if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
				e.preventDefault();
				handleAddComment();
			}
		});

		$wrap.find("#qlv3-side-review-btn").off("click").on("click", () => {
			const $el = $("#qlv3-payterms-card");
			if ($el.length) {
				$el[0].scrollIntoView({ behavior: "smooth", block: "center" });
				$el.css("outline", "2px solid #f59e0b");
				setTimeout(() => $el.css("outline", ""), 1500);
			}
		});
		$wrap.find("#qlv3-side-withdraw-btn").off("click").on("click", function () {
			const apprName = $(this).data("approval-name");
			me.withdrawApprovalRequest(apprName, doc, $wrap);
		});

		// Render Team & Access Card dynamically (parity with opp_list_v3)
		this.renderTeamAccess(doc);

		$wrap.find("#qlv3-side-upload-btn").on("click", () => {
			new frappe.ui.FileUploader({
				doctype: "Quotation",
				docname: doc.name,
				on_success: () => {
					frappe.show_alert({ message: __("File uploaded successfully!"), indicator: "green" });
					this.renderDetail(doc.name);
				}
			});
		});

		$wrap.find('a[data-route-page="supplier-quote-list"]').off("click").on("click", function (e) {
			e.preventDefault();
			const docname = $(this).data("doc-name");
			frappe.set_route("supplier-quote-list", docname);
		});

		$wrap.find(".qlv3-att-info").off("click").on("click", function (e) {
			e.preventDefault();
			const url = $(this).closest(".qlv3-att-row").data("file-url");
			if (url) window.open(url, "_blank");
		});

		$wrap.find(".qlv3-att-del-btn").off("click").on("click", function (e) {
			e.preventDefault();
			e.stopPropagation();
			const fileDocName = $(this).data("file-name");
			const fileTitle = $(this).data("file-title") || "this file";
			frappe.confirm(__("Are you sure you want to delete attachment <b>{0}</b>?", [frappe.utils.escape_html(fileTitle)]), () => {
				frappe.call({
					method: "frappe.client.delete",
					args: {
						doctype: "File",
						name: fileDocName
					},
					callback: (r) => {
						frappe.show_alert({ message: __("Attachment deleted successfully!"), indicator: "green" });
						me.renderDetail(doc.name);
					},
					error: (err) => {
						frappe.show_alert({ message: __("Failed to delete attachment: " + (err.message || "Error")), indicator: "red" });
					}
				});
			});
		});
	}

	async _doStatusChange(newStatus, doc) {
		const me = this;
		if (!doc || !doc.name) return;
		if (!this.canWrite(doc)) {
			frappe.msgprint(__("You do not have write permission for this quotation."));
			return;
		}
		try {
			const r = await frappe.call({
				method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.update_quotation_status",
				args: { name: doc.name, status: newStatus }
			});
			if (r && r.message && r.message.status === "error") {
				frappe.show_alert({ message: r.message.message || "Failed to update status.", indicator: "red" });
				return;
			}
			frappe.show_alert({ message: `Status updated to ${newStatus}`, indicator: "green" });
			me.renderDetail(doc.name);
		} catch (err) {
			console.error(err);
			frappe.show_alert({ message: "Failed to update status: " + (err.message || "Error"), indicator: "red" });
		}
	}

	openPdfPreview(doc) {
		const me = this;
		const record = doc || me.selectedDoc;
		if (!record || !record.name) return;
		const isDraft = (record.custom_status || record.status || "Draft") === "Draft" && Number(record.docstatus || 0) !== 1;
		me._showPdfPreviewModal(record.name, isDraft);
	}

	_showPdfPreviewModal(docname, isDraft) {
		const me = this;
		$("#qlPdfPreviewOverlay").remove();

		const printUrl = `/printview?doctype=Quotation&name=${encodeURIComponent(docname)}&trigger_print=0`;
		const downloadUrl = `/api/method/frappe.utils.print_format.download_pdf?doctype=Quotation&name=${encodeURIComponent(docname)}`;

		const $overlay = $(`
		<div id="qlPdfPreviewOverlay" style="position:fixed;inset:0;background:rgba(0,0,0,0.55);z-index:9000;display:flex;align-items:center;justify-content:center;padding:20px;">
			<div style="background:#fff;border-radius:14px;width:100%;max-width:880px;height:92vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.28);overflow:hidden;">
				<div style="padding:14px 20px;border-bottom:1px solid rgba(0,0,0,0.08);display:flex;align-items:center;justify-content:space-between;flex-shrink:0;">
					<div style="font-size:15px;font-weight:700;color:#111827;display:flex;align-items:center;gap:8px;">
						<i class="ti ti-file-type-pdf" style="color:#dc2626;font-size:18px;"></i>
						<span>${frappe.utils.escape_html(docname)}</span>
						${isDraft ? `<span style="font-size:10px;font-weight:700;color:#d97706;background:rgba(217,119,6,0.1);padding:3px 10px;border-radius:20px;text-transform:uppercase;letter-spacing:.04em;">Draft Preview</span>` : ""}
					</div>
					<div style="display:flex;gap:8px;align-items:center;">
						${isDraft
							? `<span style="font-size:11.5px;color:#94a3b8;font-style:italic;">Preview only — printing/download unlocks once this quotation is out of Draft</span>`
							: `
								<button id="qlPdfPrint" style="padding:6px 14px;border-radius:6px;border:none;background:#3b82f6;color:#fff;font-size:12.5px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:5px;">
									<i class="ti ti-printer"></i> Print
								</button>
								<a href="${downloadUrl}" target="_blank" download id="qlPdfDownload" style="padding:6px 14px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;color:#1e293b;font-size:12.5px;font-weight:600;text-decoration:none;display:inline-flex;align-items:center;gap:5px;">
									<i class="ti ti-download"></i> Download PDF
								</a>
							`
						}
						<button id="qlPdfClose" style="width:32px;height:32px;border-radius:6px;border:1px solid rgba(0,0,0,0.1);background:#fff;color:#6b7280;cursor:pointer;display:flex;align-items:center;justify-content:center;outline:none;"><i class="ti ti-x"></i></button>
					</div>
				</div>
				<div style="flex:1;background:#525659;position:relative;">
					<div id="qlPdfLoading" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#cbd5e1;font-size:13px;z-index:0;">
						<i class="ti ti-loader-2" style="font-size:22px;margin-right:8px;animation:qlspin 1s linear infinite;"></i> Loading preview…
					</div>
					<iframe id="qlPdfFrame" data-is-draft="${isDraft ? "1" : "0"}" src="${printUrl}" style="width:100%;height:100%;border:none;position:relative;z-index:1;" onload="(function(f){
						var l=document.getElementById('qlPdfLoading'); if(l) l.style.display='none';
						try {
							var fdoc = f.contentDocument || f.contentWindow.document;
							var style = fdoc.createElement('style');
							style.innerHTML = '.action-banner { display: none !important; }';
							fdoc.head.appendChild(style);
							if (f.getAttribute('data-is-draft') === '1') {
								var wmStyle = fdoc.createElement('style');
								wmStyle.innerHTML = '.ql-draft-watermark { position: fixed; top: 45%; left: 50%; transform: translate(-50%, -50%) rotate(-35deg); font-size: 90px; font-weight: 900; font-family: sans-serif; color: rgba(220,38,38,0.18); z-index: 9999; pointer-events: none; user-select: none; white-space: nowrap; }';
								fdoc.head.appendChild(wmStyle);
								var wm = fdoc.createElement('div');
								wm.className = 'ql-draft-watermark';
								wm.innerText = 'DRAFT';
								fdoc.body.appendChild(wm);
							}
						} catch(e) { console.error(e); }
					})(this)"></iframe>
				</div>
			</div>
		</div>
		<style>@keyframes qlspin{to{transform:rotate(360deg);}}</style>`);
		$("body").append($overlay);

		const close = () => $overlay.remove();
		$overlay.on("click", "#qlPdfClose", close);
		$overlay.on("click", (e) => { if ($(e.target).is($overlay)) close(); });
		$overlay.on("click", "#qlPdfPrint", () => {
			const frame = $overlay.find("#qlPdfFrame").get(0);
			if (frame && frame.contentWindow) {
				frame.contentWindow.focus();
				frame.contentWindow.print();
			}
		});
	}

	_runCompanySearch(doc) {
		const me = this;
		if (!this.canWrite(doc)) return;
		const $wrap = this.$content.find("#qlv3-wrap");
		const $input = $wrap.find("#qlv3-company-search-input");
		const $res = $wrap.find("#qlv3-company-search-results");
		const q = ($input.val() || "").trim();

		$res.html(`<div style="padding:8px;font-size:11.5px;color:#94a3b8;text-align:center;"><i class="ti ti-loader"></i> Searching…</div>`);
		if (me._companySearchTimer) clearTimeout(me._companySearchTimer);
		me._companySearchTimer = setTimeout(() => {
			frappe.call({
				method: "frappe.client.get_list",
				args: {
					doctype: "Company",
					fields: ["name"],
					filters: q ? [["Company", "name", "like", `%${q}%`]] : [],
					limit_page_length: 10,
					order_by: "name asc"
				},
				callback: (r) => {
					const rows = r.message || [];
					if (!rows.length) {
						$res.html(`<div style="padding:8px;font-size:11.5px;color:#94a3b8;text-align:center;">No company found</div>`);
						return;
					}
					$res.html(rows.map(row => `
						<div class="qlv3-company-item-opt" data-comp="${frappe.utils.escape_html(row.name)}" style="padding:6px 8px;font-size:12px;font-weight:500;color:#1e293b;border-radius:4px;cursor:pointer;display:flex;align-items:center;gap:6px;">
							<i class="ti ti-building" style="color:#2563eb;font-size:12px;"></i>
							<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${frappe.utils.escape_html(row.name)}</span>
						</div>
					`).join(""));
					$res.find(".qlv3-company-item-opt").on("mouseenter", function () { $(this).css("background", "#eff6ff"); });
					$res.find(".qlv3-company-item-opt").on("mouseleave", function () { $(this).css("background", ""); });
					$res.find(".qlv3-company-item-opt").on("mousedown", async function (e) {
						e.preventDefault();
						const selectedComp = $(this).data("comp");
						$wrap.find("#qlv3-company-search-popover").hide();
						if (selectedComp === doc.company) return;
						try {
							const res = await frappe.call({
								method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.update_quotation_company",
								args: { name: doc.name, company: selectedComp }
							});
							if (res && res.message) {
								frappe.show_alert({ message: __("Company updated to {0}", [selectedComp]), indicator: "green" });
								me.renderDetail(doc.name);
							}
						} catch (err) {
							console.error(err);
							frappe.show_alert({ message: __("Failed to update company"), indicator: "red" });
						}
					});
				}
			});
		}, 200);
	}

	openCustomerPickerModal(doc) {
		const me = this;
		if (!this.canWrite(doc)) return;
		$("#qlv3CustPickerOverlay").remove();

		const curCust = doc.customer_name || doc.party_name || "";
		const $overlay = $(`
		<div id="qlv3CustPickerOverlay" style="position:fixed;inset:0;background:rgba(15,23,42,0.5);backdrop-filter:blur(3px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;">
			<div style="background:#fff;border-radius:14px;width:100%;max-width:560px;max-height:88vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.2);overflow:hidden;border:1px solid #e2e8f0;font-family:inherit;">
				<div style="padding:16px 20px 14px;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;background:#fff;">
					<div>
						<div style="font-size:16px;font-weight:700;color:var(--ink, #0f172a);display:flex;align-items:center;gap:8px;">
							<i class="ti ti-building-store" style="color:#2563eb;font-size:18px;"></i>
							<span>Change Customer</span>
						</div>
						<div style="font-size:12px;color:#64748b;margin-top:2px;">
							Current: <b style="color:#1e293b;">${frappe.utils.escape_html(curCust)}</b>
						</div>
					</div>
					<button id="qlv3CustModalClose" style="width:30px;height:30px;border-radius:50%;border:1px solid #e2e8f0;background:transparent;color:#64748b;cursor:pointer;font-size:14px;display:flex;align-items:center;justify-content:center;outline:none;">
						<i class="ti ti-x"></i>
					</button>
				</div>
				<div style="padding:12px 20px;border-bottom:1px solid #e2e8f0;background:#f8fafc;">
					<div style="position:relative;">
						<i class="ti ti-search" style="position:absolute;left:12px;top:50%;transform:translateY(-50%);color:#94a3b8;font-size:14px;"></i>
						<input id="qlv3CustSearchInput" type="text" class="qlv3-form-input" placeholder="Search customer by name, territory, GSTIN…" style="width:100%;height:38px;padding-left:36px;padding-right:12px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;background:#fff;outline:none;" autofocus autocomplete="off" />
					</div>
					<div style="font-size:11.5px;color:#64748b;margin-top:8px;line-height:1.4;">
						<i class="ti ti-info-circle" style="color:#3b82f6;"></i> Changing customer will automatically update addresses, primary contacts, tax rules, and pricing according to standard Quotation rules.
					</div>
				</div>
				<div id="qlv3CustList" style="flex:1;overflow-y:auto;padding:12px 20px;display:flex;flex-direction:column;gap:8px;min-height:220px;max-height:380px;">
					<div style="text-align:center;padding:30px 10px;color:#94a3b8;font-size:12.5px;">
						<i class="ti ti-loader-2" style="font-size:20px;animation:qlspin 1s linear infinite;margin-bottom:6px;display:inline-block;"></i>
						<div>Loading customers…</div>
					</div>
				</div>
			</div>
		</div>
		`);
		$("body").append($overlay);

		const close = () => $overlay.remove();
		$overlay.on("click", "#qlv3CustModalClose", close);
		$overlay.on("click", (e) => { if ($(e.target).is($overlay)) close(); });

		const renderCustomers = (customers) => {
			const $list = $overlay.find("#qlv3CustList");
			if (!customers.length) {
				$list.html(`
					<div style="text-align:center;padding:32px 16px;color:#64748b;font-size:12.5px;">
						<div style="width:40px;height:40px;border-radius:50%;background:#f1f5f9;color:#94a3b8;display:flex;align-items:center;justify-content:center;margin:0 auto 10px;font-size:20px;">
							<i class="ti ti-building-off"></i>
						</div>
						No matching customers found.
					</div>
				`);
				return;
			}
			let html = "";
			customers.forEach((c) => {
				const isCurrent = c.name === doc.party_name;
				const meta = [c.territory, c.customer_group, c.gst_category].filter(Boolean).join(" · ");
				html += `
					<div class="qlv3-cust-pick-row" data-cust-id="${frappe.utils.escape_html(c.name)}" data-cust-label="${frappe.utils.escape_html(c.customer_name || c.name)}"
						style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 14px;border:1px solid ${isCurrent ? '#93c5fd' : '#e2e8f0'};border-radius:10px;cursor:${isCurrent ? 'default' : 'pointer'};background:${isCurrent ? '#f0f9ff' : '#fff'};transition:all .15s;">
						<div style="flex:1;min-width:0;">
							<div style="display:flex;align-items:center;gap:8px;">
								<div style="font-size:13px;font-weight:700;color:var(--ink, #0f172a);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${frappe.utils.escape_html(c.customer_name || c.name)}</div>
								${isCurrent ? `<span style="font-size:9.5px;padding:1px 6px;border-radius:4px;background:#2563eb;color:#fff;font-weight:700;">CURRENT</span>` : ""}
							</div>
							<div style="font-size:11px;color:#64748b;margin-top:2px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
								<span>${frappe.utils.escape_html(c.name)}</span>
								${meta ? `<span>·</span><span>${frappe.utils.escape_html(meta)}</span>` : ""}
								${c.gstin ? `<span>·</span><span style="font-family:monospace;background:#f1f5f9;padding:1px 5px;border-radius:3px;">${frappe.utils.escape_html(c.gstin)}</span>` : ""}
							</div>
						</div>
						${!isCurrent ? `
							<button class="qlv3-btn qlv3-btn-subtle qlv3-btn-xs" style="color:#2563eb;border-color:#bfdbfe;background:#eff6ff;font-weight:600;pointer-events:none;flex-shrink:0;">
								Select
							</button>
						` : ""}
					</div>
				`;
			});
			$list.html(html);
		};

		const loadList = async (query = "") => {
			try {
				const res = await frappe.call({
					method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.search_customers_v3",
					args: { query }
				});
				renderCustomers(res.message || []);
			} catch (e) {
				console.error(e);
			}
		};

		loadList("");

		let searchTimer = null;
		$overlay.on("input", "#qlv3CustSearchInput", function () {
			const q = $(this).val().trim();
			clearTimeout(searchTimer);
			searchTimer = setTimeout(() => {
				loadList(q);
			}, 250);
		});

		$overlay.on("click", ".qlv3-cust-pick-row", function () {
			const targetId = $(this).data("cust-id");
			const targetLabel = $(this).data("cust-label");
			if (!targetId || targetId === doc.party_name) return;

			$overlay.hide();
			frappe.confirm(
				__("Are you sure you want to change the customer from <b>{0}</b> to <b>{1}</b>?<br><br><span style='font-size:12px;color:#64748b;'>Addresses, contacts, taxes, and pricing will be refreshed to match the new customer.</span>", [
					frappe.utils.escape_html(curCust),
					frappe.utils.escape_html(targetLabel)
				]),
				async () => {
					try {
						frappe.show_alert({ message: __("Updating quotation customer…"), indicator: "blue" });
						const res = await frappe.call({
							method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.update_quotation_customer",
							args: { name: doc.name, customer: targetId }
						});
						$overlay.remove();
						if (res && res.message && res.message.status === "success") {
							frappe.show_alert({ message: __("Customer changed successfully!"), indicator: "green" });
							me.renderDetail(doc.name);
						}
					} catch (err) {
						console.error("Failed to update quotation customer:", err);
						$overlay.show();
					}
				},
				() => {
					// User cancelled the confirmation -> restore the customer picker dialog
					$overlay.show();
				}
			);
		});
	}

	/* ==========================================================================
	   New Quotation 5-Step Full-Page Screen View
	   ========================================================================== */
	async renderNewForm(oppName, selectedItems) {
		const me = this;
		me.page.set_title("New Quotation");
		document.title = "New Quotation";

		const defaultCompany = frappe.defaults.get_default("Company") || "64 Network Security Pvt Ltd - TG";
		const defaultSalesperson = "";
		const todayStr = frappe.datetime ? frappe.datetime.nowdate() : new Date().toISOString().slice(0, 10);
		const validTillStr = frappe.datetime ? frappe.datetime.add_days(todayStr, 30) : "";

		// Clean initial state (no dummy demo data)
		me.wizardState = {
			step: 1,
			opportunity: oppName || "",
			customer_name: "",
			customer_docname: "",
			customer_initials: "—",
			subject: "",
			quotation_date: todayStr,
			valid_till: validTillStr,
			delivery_timelines: "",
			customer_note: "",
			description: "",
			company: defaultCompany,
			salesperson: defaultSalesperson,
			version_label: oppName ? `Quotation for ${oppName}` : "New Quotation",
			items: [],
			contacts: [],
			customer_contacts: [],
			billing_address: null,
			shipping_address: null,
			company_address: null,
			company_addresses: [],
			customer_addresses: [],
			discount_amount: 0,
			discount_apply_on: "Net total",
			tax_category: "In-State",
			tax_template: "Output GST In-state - 64NS-TG",
			payment_preset: "adv100",
			pay_adv: 100,
			pay_del: 0,
			pay_after: 0,
			pay_adv_days: 0,
			pay_del_days: 0,
			pay_after_days: 0,
			custom_reason: "",
			schedule_milestones: [],
			approval_sent: false,
			source_docs: {
				opportunity: oppName ? { name: oppName, status: "Draft" } : null,
				supplier_quotes: [],
				quotation: null
			},
			tc_template: "Standard_Terms and Conditions",
			terms: ""
		};

		// Read URL query parameters to prefill the wizard (e.g. from Customer List)
		const params = new URLSearchParams(window.location.search);
		let customerParam = params.get("customer") || params.get("customer_name") || params.get("party_name") || params.get("name1") || "";
		let contactParam = params.get("contact") || params.get("contact_id") || params.get("user_name") || "";

		// Also check if filters=[["Quotation","party_name","=","..."]] was passed to /new
		const filtersRaw = params.get("filters") || "";
		if (filtersRaw) {
			try {
				let parsed = null;
				try { parsed = JSON.parse(filtersRaw); } catch (e1) {
					try { parsed = JSON.parse(decodeURIComponent(filtersRaw)); } catch (e2) {}
				}
				if (parsed && Array.isArray(parsed)) {
					parsed.forEach(c => {
						if (!c) return;
						const fn = Array.isArray(c) ? (c.length >= 4 ? c[1] : c[0]) : (c.fieldname || "");
						const val = Array.isArray(c) ? (c.length >= 4 ? c[3] : c[c.length - 1]) : c.value;
						if ((fn === "party_name" || fn === "customer" || fn === "customer_name") && val && !customerParam) {
							customerParam = Array.isArray(val) ? val[0] : val;
						}
						if ((fn === "user_name" || fn === "contact") && val && !contactParam) {
							contactParam = Array.isArray(val) ? val[0] : val;
						}
					});
				}
			} catch (e) {}
		}

		if (customerParam) {
			try { customerParam = decodeURIComponent(customerParam).trim(); } catch (e) { customerParam = customerParam.trim(); }
		}

		// Bind events
		me.initWizardEvents();

		// Load from opportunity if provided
		if (oppName) {
			me.loadOpportunityContext(oppName, selectedItems);
		} else if (customerParam) {
			await me.selectWizardCustomer(customerParam);
			me.populateWizardDOM();
			me.calcWizardTotals();
			me.updateSidebarCards();
			me.updateWizardStepView();
		} else {
			me.populateWizardDOM();
			me.calcWizardTotals();
			me.updateSidebarCards();
			me.updateWizardStepView();
		}

		const subjectParam = params.get("subject") || params.get("title") || "";
		if (subjectParam) {
			try { me.wizardState.subject = decodeURIComponent(subjectParam).trim(); } catch (e) { me.wizardState.subject = subjectParam.trim(); }
			$("#new-wiz-subject").val(me.wizardState.subject);
		}

		// Load meta options (Tax categories, Tax templates, T&C templates)
		let opts = me._metaOptions;
		if (!opts) {
			try {
				const metaRes = await frappe.call({
					method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.get_meta_options"
				});
				if (metaRes && metaRes.message) {
					opts = metaRes.message;
					me._metaOptions = opts;
				}
			} catch (err) {
				console.error("Failed to load meta options:", err);
			}
		}
		if (opts) {
			me.populateCompanyDropdown(me.wizardState.company);

				// Tax Categories dropdown
				const $taxCat = $("#new-wiz-tax-category");
				$taxCat.empty();
				const catList = opts.tax_categories || ["In-State", "Out-State", "SEZ", "Overseas"];
				catList.forEach(cat => {
					$taxCat.append(`<option value="${frappe.utils.escape_html(cat)}">${frappe.utils.escape_html(cat)}</option>`);
				});
				if (me.wizardState.tax_category) {
					if (!$taxCat.find(`option[value="${frappe.utils.escape_html(me.wizardState.tax_category)}"]`).length) {
						$taxCat.append(`<option value="${frappe.utils.escape_html(me.wizardState.tax_category)}">${frappe.utils.escape_html(me.wizardState.tax_category)}</option>`);
					}
					$taxCat.val(me.wizardState.tax_category);
				}
				me.populateTaxTemplatesDropdown(me.wizardState.tax_category || $taxCat.val());
				me.calcWizardTotals();
				me.updateSidebarCards();

				// Terms & Conditions Templates dropdown
				const $tcSelect = $("#new-wiz-tc-select");
				$tcSelect.empty();
				(opts.tc_templates || []).forEach(tc => {
					$tcSelect.append(`<option value="${frappe.utils.escape_html(tc.name)}">${frappe.utils.escape_html(tc.name)}</option>`);
				});
				$tcSelect.off("change").on("change", (e) => {
					const tpl = (opts.tc_templates || []).find(x => x.name === e.target.value);
					if (tpl) {
						me.wizardState.tc_template = tpl.name;
						me.wizardState.terms = tpl.terms;
						me.setTermsContent(tpl.terms);
					}
				});
				const initTc = (opts.tc_templates || []).find(x => x.name === me.wizardState.tc_template) || (opts.tc_templates && opts.tc_templates[0]);
				if (initTc) {
					$tcSelect.val(initTc.name);
					me.wizardState.tc_template = initTc.name;
					me.wizardState.terms = initTc.terms;
					me.setTermsContent(initTc.terms);
				}
		}
	}

	async loadOpportunityContext(opp, selectedItems) {
		const me = this;
		try {
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.get_opportunity_quote_context",
				args: { opportunity: opp }
			});
			if (res && res.message) {
				const ctx = res.message;
				me.wizardState.opportunity = ctx.opportunity || opp;
				if (ctx.customer_name) me.wizardState.customer_name = ctx.customer_name;
				if (ctx.customer_docname) me.wizardState.customer_docname = ctx.customer_docname;
				if (ctx.customer_initials) me.wizardState.customer_initials = ctx.customer_initials;
				if (ctx.subject) me.wizardState.subject = ctx.subject;
				if (ctx.quotation_date) me.wizardState.quotation_date = ctx.quotation_date;
				if (ctx.valid_till) me.wizardState.valid_till = ctx.valid_till;
				if (ctx.delivery_timelines) me.wizardState.delivery_timelines = ctx.delivery_timelines;
				if (ctx.customer_note) me.wizardState.customer_note = ctx.customer_note;
				if (ctx.description) me.wizardState.description = ctx.description;
				if (ctx.company) me.wizardState.company = ctx.company;
				if (ctx.salesperson) me.wizardState.salesperson = ctx.salesperson;
				if (ctx.salesperson_docname) me.wizardState.salesperson_docname = ctx.salesperson_docname;
				if (ctx.sales_team) me.wizardState.sales_team = ctx.sales_team;
				if (ctx.version_label) me.wizardState.version_label = ctx.version_label;

				// Filter to selected items or use all items from opportunity
				let allItems = ctx.items || [];
				if (Array.isArray(selectedItems) && selectedItems.length) {
					const selMap = new Map();
					selectedItems.forEach(it => {
						if (it.name) selMap.set(String(it.name), it);
						if (it.row_name) selMap.set(String(it.row_name), it);
						if (it.item_code) selMap.set(String(it.item_code), it);
					});
					const matched = allItems.filter(it =>
						selMap.has(String(it.row_name)) || selMap.has(String(it.item_code))
					).map(it => {
						const match = selMap.get(String(it.row_name)) || selMap.get(String(it.item_code));
						if (match && match.qty) {
							return { ...it, qty: flt(match.qty) };
						}
						return it;
					});
					if (matched.length) {
						allItems = matched;
					}
				}
				if (!allItems.length && Array.isArray(selectedItems) && selectedItems.length) {
					allItems = selectedItems.map((it, idx) => ({
						idx: idx + 1,
						row_name: it.name || "",
						item_code: it.item_code || "",
						item_name: it.item_name || it.item_code || "Item",
						description: me.stripHtml(it.description || it.item_name || it.item_code || ""),
						brand: it.brand || "Others",
						opportunity_type: (it.opportunity_type || "New").slice(0, 1).toUpperCase() + (it.opportunity_type || "New").slice(1),
						qty: flt(it.qty) || 1,
						uom: it.uom || "Nos",
						rate: flt(it.rate) || 0,
						buying_rate: flt(it.buying_rate || it.spq_rate) || Math.round((flt(it.rate) || 0) * 0.8),
						orc: Boolean(it.orc),
						orc_amount: flt(it.orc_amount || it.rate_value) || 0,
						orc_id: it.orc_id || "",
						supplier_quotation: it.supplier_quotation || it.supplier_quote || "",
						renewal_id: it.renewal_id || "",
						discount_percentage: flt(it.discount_percentage) || 0,
					}));
				}
				me.wizardState.items = (allItems || []).map(it => ({
					...it,
					_oppQty: flt(it.qty) || 1,
					_oppRate: flt(it.rate) || 0,
					_oppItemName: it.row_name || it.name || "",
					opportunity_item: it.row_name || it.name || "",
				}));

				if (ctx.contacts && ctx.contacts.length) me.wizardState.contacts = ctx.contacts;
				me.wizardState.customer_contacts = ctx.customer_contacts || [];
				if (ctx.billing_address) me.wizardState.billing_address = ctx.billing_address;
				if (ctx.shipping_address) me.wizardState.shipping_address = ctx.shipping_address;
				if (ctx.company_address) me.wizardState.company_address = ctx.company_address;
				if (ctx.company_addresses) me.wizardState.company_addresses = ctx.company_addresses;
				if (ctx.customer_addresses) me.wizardState.customer_addresses = ctx.customer_addresses;
				if (ctx.source_docs) me.wizardState.source_docs = ctx.source_docs;
				if (ctx.gst_category) me.wizardState.gst_category = ctx.gst_category;
				if (ctx.tax_category !== undefined) me.wizardState.tax_category = ctx.tax_category;
				if (ctx.tax_template !== undefined) me.wizardState.tax_template = ctx.tax_template;

				// SEZ / zero tax check from context
				const effGst = String(ctx.gst_category || (ctx.billing_address && ctx.billing_address.gst_category) || ctx.tax_category || "").toLowerCase();
				if (me._isZeroTaxCategory(effGst)) {
					const zeroCat = effGst === "sez" ? "SEZ" : (ctx.gst_category || "SEZ");
					me.wizardState.gst_category = zeroCat;
					me.wizardState.tax_category = zeroCat;
					me.wizardState.tax_template = "";
				}

				me.populateWizardDOM();
				me.calcWizardTotals();
				me.updateSidebarCards();
				me.updateWizardStepView();
				frappe.show_alert({ message: `Loaded ${allItems.length} item(s) from ${opp}`, indicator: "green" });
			}
		} catch (e) {
			console.error("Opp context failed:", e);
			me.populateWizardDOM();
			me.calcWizardTotals();
			me.updateSidebarCards();
			me.updateWizardStepView();
		}
	}

	populateWizardDOM() {
		const me = this;
		const s = me.wizardState;

		// Hero banner
		$("#new-wiz-banner-avatar").text(s.customer_initials || "—");
		$("#new-wiz-banner-customer").text(s.customer_name || "Select Customer");
		if (s.opportunity) {
			$("#new-wiz-banner-tag").text("CREATING QUOTATION FROM OPPORTUNITY");
			$("#new-wiz-banner-opp-link").show().text(`${s.opportunity} ↗`);
		} else {
			$("#new-wiz-banner-tag").text("NEW QUOTATION");
			$("#new-wiz-banner-opp-link").hide();
		}
		const totalQty = s.items.reduce((sum, it) => sum + (flt(it.qty) || 1), 0);
		const companyVal = s.company || (s.company_address && (s.company_address.title || s.company_address.name)) || frappe.defaults.get_default("Company") || "64 Network Security Pvt Ltd - TG";
		s.company = companyVal;
		$("#new-wiz-banner-company-text").text(companyVal);
		$("#new-wiz-banner-company").text(`Company: ${companyVal}`);
		me.populateCompanyDropdown(companyVal);
		$("#new-wiz-banner-sp").text(s.salesperson ? `Sales person: ${s.salesperson}` : "Sales person: —");
		$("#new-wiz-banner-version").text(s.version_label || (s.opportunity ? `Quotation for ${s.opportunity}` : "New Quotation"));

		// Step 1 fields
		$("#new-wiz-customer-search").val(s.customer_name || "");
		if (s.opportunity) {
			if (!$("#new-wiz-opp-select").find(`option[value="${s.opportunity}"]`).length) {
				$("#new-wiz-opp-select").append(`<option value="${s.opportunity}">${s.opportunity}</option>`);
			}
			$("#new-wiz-opp-select").val(s.opportunity);
		} else {
			$("#new-wiz-opp-select").val("");
		}
		$("#new-wiz-subject").val(s.subject || "");
		$("#new-wiz-date").val(s.quotation_date || "");
		$("#new-wiz-valid-till").val(s.valid_till || "");
		$("#new-wiz-delivery-timelines").val(s.delivery_timelines || "");
		$("#new-wiz-customer-note").val(s.customer_note || "");
		if ($("#new-wiz-desc").length) $("#new-wiz-desc").val(s.description || "");

		// Step 2 Contacts & Addresses
		me.renderWizardContacts();
		me.renderWizardAddresses();

		// Step 3 Items
		if (s.opportunity) {
			$("#new-wiz-items-carried-txt").text(`Carried from ${s.opportunity}. Selling price is locked.`);
		} else {
			$("#new-wiz-items-carried-txt").text("Quotation items and pricing");
		}
		$("#new-wiz-items-count-badge").text(`${s.items.length} items · ${totalQty} qty`);
		me.renderWizardItemsList();

		// Step 3 Discount & Tax Category
		$("#new-wiz-disc-amount").val(s.discount_amount || 0);
		const effGst = String((s.billing_address && s.billing_address.gst_category) || s.gst_category || s.tax_category || "").toLowerCase();
		const isZeroTax = me._isZeroTaxCategory(effGst) || me._isZeroTaxCategory(s.tax_category);
		if (isZeroTax) {
			const zeroCat = effGst === "sez" ? "SEZ" : (s.gst_category || "SEZ");
			s.tax_category = zeroCat;
			s.tax_template = "";
			const $cat = $("#new-wiz-tax-category");
			if (!$cat.find(`option[value="${zeroCat}"]`).length) {
				$cat.append(`<option value="${zeroCat}">${zeroCat}</option>`);
			}
			$cat.val(zeroCat);
			me.populateTaxTemplatesDropdown(zeroCat);
			$("#new-wiz-tax-template").val("");
		} else {
			if (s.tax_category) {
				const $cat = $("#new-wiz-tax-category");
				if (!$cat.find(`option[value="${frappe.utils.escape_html(s.tax_category)}"]`).length) {
					$cat.append(`<option value="${frappe.utils.escape_html(s.tax_category)}">${frappe.utils.escape_html(s.tax_category)}</option>`);
				}
				$cat.val(s.tax_category);
				me.populateTaxTemplatesDropdown(s.tax_category);
			}
			if (s.tax_template) {
				$("#new-wiz-tax-template").val(s.tax_template);
			}
		}

		// Step 4 Milestones
		me.renderWizardMilestones();
		$("#new-wiz-custom-reason").val(s.custom_reason);

		// Step 5 Terms & Review
		if (s.tc_template) $("#new-wiz-tc-select").val(s.tc_template);
		if (s.terms !== undefined) me.setTermsContent(s.terms);
		me.renderWizardReviewSummary();
	}

	initWizardEvents() {
		const me = this;
		const $view = $("#qlv3-new-wrap");

		// Cancel -> Back to list
		$view.off("click", "#new-wiz-cancel").on("click", "#new-wiz-cancel", () => {
			frappe.set_route("quote-list-v3");
		});

		// Save as draft
		$view.off("click", "#new-wiz-draft").on("click", "#new-wiz-draft", () => {
			frappe.show_alert({ message: "Draft saved automatically", indicator: "blue" });
		});

		// Opportunity link click
		$view.off("click", "#new-wiz-banner-opp-link").on("click", "#new-wiz-banner-opp-link", () => {
			const opp = me.wizardState.opportunity;
			if (opp) frappe.set_route("opp-list-v3", opp);
		});

		// Stepper step click (backward navigation)
		$view.off("click", ".new-wiz-step").on("click", ".new-wiz-step", function () {
			const step = parseInt($(this).data("step"));
			if (step < me.wizardState.step || me.validateWizardStep(me.wizardState.step)) {
				me.wizardState.step = step;
				me.updateWizardStepView();
			}
		});

		// Step 1: Today link
		$view.off("click", "#new-wiz-date-today").on("click", "#new-wiz-date-today", () => {
			const today = frappe.datetime ? frappe.datetime.nowdate() : new Date().toISOString().slice(0, 10);
			$("#new-wiz-date").val(today);
			me.wizardState.quotation_date = today;
			me.calcWizardTotals();
			me.updateSidebarCards();
		});

		// Step 1: Valid till pills (15, 30, 45 days)
		$view.off("click", "#new-wiz-valid-pills .new-wiz-pill").on("click", "#new-wiz-valid-pills .new-wiz-pill", function () {
			$("#new-wiz-valid-pills .new-wiz-pill").removeClass("active");
			$(this).addClass("active");
			const days = parseInt($(this).data("days")) || 30;
			const baseDate = $("#new-wiz-date").val() || frappe.datetime.nowdate();
			const newValid = frappe.datetime ? frappe.datetime.add_days(baseDate, days) : "";
			$("#new-wiz-valid-till").val(newValid);
			me.wizardState.valid_till = newValid;
			me.calcWizardTotals();
			me.updateSidebarCards();
		});

		// Header Inline Company editor
		$view.off("click", "#new-wiz-banner-company-display, #new-wiz-banner-company-edit-btn").on("click", "#new-wiz-banner-company-display, #new-wiz-banner-company-edit-btn", (e) => {
			e.stopPropagation();
			$("#new-wiz-banner-company-display").hide();
			$("#new-wiz-banner-company-editor").css("display", "inline-flex").show();
			$("#new-wiz-banner-company-select").val(me.wizardState.company).focus();
		});

		$view.off("click", "#new-wiz-banner-company-cancel").on("click", "#new-wiz-banner-company-cancel", (e) => {
			e.stopPropagation();
			$("#new-wiz-banner-company-editor").hide();
			$("#new-wiz-banner-company-display").css("display", "inline-flex").show();
		});

		$view.off("click", "#new-wiz-banner-company-save").on("click", "#new-wiz-banner-company-save", async (e) => {
			e.stopPropagation();
			const newComp = $("#new-wiz-banner-company-select").val();
			await me.setWizardCompany(newComp);
			$("#new-wiz-banner-company-editor").hide();
			$("#new-wiz-banner-company-display").css("display", "inline-flex").show();
		});

		$view.off("change", "#new-wiz-banner-company-select").on("change", "#new-wiz-banner-company-select", async (e) => {
			const newComp = e.target.value;
			await me.setWizardCompany(newComp);
			$("#new-wiz-banner-company-editor").hide();
			$("#new-wiz-banner-company-display").css("display", "inline-flex").show();
		});

		// Step 1: Customer Live Search & Dropdown
		let custSearchTimer = null;
		$view.off("input", "#new-wiz-customer-search").on("input", "#new-wiz-customer-search", function () {
			const q = $(this).val().trim();
			clearTimeout(custSearchTimer);
			const $dd = $("#new-wiz-customer-dropdown");
			if (!q) {
				$dd.hide().empty();
				return;
			}
			custSearchTimer = setTimeout(async () => {
				try {
					const res = await frappe.call({
						method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.search_customers_v3",
						args: { query: q }
					});
					const customers = (res && res.message) || [];
					if (!customers.length) {
						$dd.html('<div style="padding:12px;font-size:12px;color:#94a3b8;text-align:center;">No matching customers found.</div>').show();
						return;
					}
					let html = "";
					customers.forEach(c => {
						const meta = [c.territory, c.customer_group, c.gst_category].filter(Boolean).join(" · ");
						html += `
							<div class="new-wiz-cust-pick-item" data-cust-name="${frappe.utils.escape_html(c.name)}" style="padding:10px 14px;cursor:pointer;border-bottom:1px solid #f1f5f9;display:flex;flex-direction:column;gap:2px;">
								<div style="font-weight:600;font-size:13px;color:#0f172a;">${frappe.utils.escape_html(c.customer_name || c.name)}</div>
								<div style="font-size:11px;color:#64748b;display:flex;align-items:center;gap:6px;">
									<span>${frappe.utils.escape_html(c.name)}</span>
									${meta ? `<span>·</span><span>${frappe.utils.escape_html(meta)}</span>` : ''}
									${c.gstin ? `<span>·</span><span style="font-family:monospace;background:#f1f5f9;padding:1px 5px;border-radius:3px;">${frappe.utils.escape_html(c.gstin)}</span>` : ''}
								</div>
							</div>
						`;
					});
					$dd.html(html).show();
				} catch (err) {
					console.error("Customer search error:", err);
				}
			}, 250);
		});

		$view.off("mouseenter mouseleave", ".new-wiz-cust-pick-item").on("mouseenter", ".new-wiz-cust-pick-item", function () {
			$(this).css("background", "#f8fafc");
		}).on("mouseleave", ".new-wiz-cust-pick-item", function () {
			$(this).css("background", "#fff");
		});

		$view.off("click", ".new-wiz-cust-pick-item").on("click", ".new-wiz-cust-pick-item", function () {
			const custName = $(this).data("custName");
			$("#new-wiz-customer-dropdown").hide().empty();
			me.selectWizardCustomer(custName);
		});

		// Hide customer dropdown on click outside
		$(document).off("click.newWizCustDd").on("click.newWizCustDd", function (e) {
			if (!$(e.target).closest("#new-wiz-customer-section").length) {
				$("#new-wiz-customer-dropdown").hide();
			}
		});

		// Step 1: Opportunity Select Change
		$view.off("change", "#new-wiz-opp-select").on("change", "#new-wiz-opp-select", function () {
			const oppVal = $(this).val();
			if (oppVal) {
				me.loadOpportunityContext(oppVal);
			} else {
				me.wizardState.opportunity = "";
				me.wizardState.source_docs.opportunity = null;
				$("#new-wiz-banner-opp-link").hide();
				$("#new-wiz-banner-tag").text("NEW QUOTATION");
				$("#new-wiz-items-carried-txt").text("Quotation items and pricing");
				me.updateSidebarCards();
			}
		});

		// Step 1 Input changes
		$view.off("input", "#new-wiz-subject").on("input", "#new-wiz-subject", (e) => {
			me.wizardState.subject = e.target.value.trim();
			me.updateSidebarCards();
		});
		$view.off("change", "#new-wiz-valid-till").on("change", "#new-wiz-valid-till", (e) => {
			me.wizardState.valid_till = e.target.value;
			me.updateSidebarCards();
		});
		$view.off("input change", "#new-wiz-delivery-timelines").on("input change", "#new-wiz-delivery-timelines", (e) => {
			me.wizardState.delivery_timelines = e.target.value;
		});
		$view.off("input change", "#new-wiz-customer-note").on("input change", "#new-wiz-customer-note", (e) => {
			me.wizardState.customer_note = e.target.value;
		});
		$view.off("input", "#new-wiz-desc").on("input", "#new-wiz-desc", (e) => {
			me.wizardState.description = e.target.value;
		});

		// Navigation Next & Back buttons
		$view.off("click", "#new-wiz-next-1").on("click", "#new-wiz-next-1", () => {
			if (me.validateWizardStep(1)) {
				me.wizardState.step = 2;
				me.updateWizardStepView();
			}
		});

		$view.off("click", "#new-wiz-next-2").on("click", "#new-wiz-next-2", () => {
			if (me.validateWizardStep(2)) {
				me.wizardState.step = 3;
				me.updateWizardStepView();
			}
		});

		$view.off("click", "#new-wiz-next-3").on("click", "#new-wiz-next-3", () => {
			if (me.validateWizardStep(3)) {
				me.wizardState.step = 4;
				me.updateWizardStepView();
			}
		});

		$view.off("click", "#new-wiz-next-4").on("click", "#new-wiz-next-4", () => {
			if (me.validateWizardStep(4)) {
				me.wizardState.step = 5;
				me.updateWizardStepView();
			}
		});

		$view.off("click", "[data-goto-step]").on("click", "[data-goto-step]", function () {
			const s = parseInt($(this).data("gotoStep"));
			me.wizardState.step = s;
			me.updateWizardStepView();
		});

		// Step 2 Add contact button
		$view.off("click", "#new-wiz-add-contact").on("click", "#new-wiz-add-contact", () => {
			me.openContactPickerModal();
		});

		// Address Change buttons
		$view.off("click", ".new-wiz-addr-change").on("click", ".new-wiz-addr-change", function () {
			const slot = $(this).data("addrSlot");
			me.openAddressPickerModal(slot);
		});

		// Step 3 Add Item Button
		$view.off("click", "#new-wiz-add-item-btn").on("click", "#new-wiz-add-item-btn", () => {
			const opp = me.wizardState && (me.wizardState.opportunity || (me.wizardState.doc && me.wizardState.doc.opportunity));
			const oppName = (typeof opp === "object" && opp) ? (opp.name || "") : (opp || "");
			if (oppName) {
				me.openOpportunityItemPicker(oppName, me.wizardState.items, (pickedItems) => {
					if (!pickedItems || !pickedItems.length) return;
					pickedItems.forEach(pi => {
						pi.idx = me.wizardState.items.length + 1;
						me.wizardState.items.push(pi);
					});
					me.renderItemsStep();
					me.calcWizardTotals();
					me.updateSidebarCards();
					frappe.show_alert({
						message: __("{0} item(s) added from Opportunity {1}.", [pickedItems.length, oppName]),
						indicator: "green"
					});
				});
				return;
			}
			me.openPicker("New");
		});

		// Step 3 Discount inputs
		$view.off("input", "#new-wiz-disc-amount").on("input", "#new-wiz-disc-amount", (e) => {
			me.wizardState.discount_amount = flt(e.target.value) || 0;
			me.calcWizardTotals();
			me.updateSidebarCards();
		});
		$view.off("change", "#new-wiz-disc-apply").on("change", "#new-wiz-disc-apply", (e) => {
			me.wizardState.discount_apply_on = e.target.value;
			me.calcWizardTotals();
			me.updateSidebarCards();
		});

		// Step 3 Tax inputs
		$view.off("change", "#new-wiz-tax-category").on("change", "#new-wiz-tax-category", (e) => {
			const cat = e.target.value;
			me.wizardState.tax_category = cat;
			me.autoSetTaxTemplate(cat, me.wizardState.company);
		});
		$view.off("change", "#new-wiz-tax-template").on("change", "#new-wiz-tax-template", (e) => {
			me.wizardState.tax_template = e.target.value;
			const allTemplates = (me._metaOptions && me._metaOptions.tax_templates) || [];
			const tpl = allTemplates.find(t => t.name === e.target.value);
			if (tpl && tpl.tax_category && tpl.tax_category !== me.wizardState.tax_category) {
				me.wizardState.tax_category = tpl.tax_category;
				const $cat = $("#new-wiz-tax-category");
				if (!$cat.find(`option[value="${frappe.utils.escape_html(tpl.tax_category)}"]`).length) {
					$cat.append(`<option value="${frappe.utils.escape_html(tpl.tax_category)}">${frappe.utils.escape_html(tpl.tax_category)}</option>`);
				}
				$cat.val(tpl.tax_category);
			}
			me.calcWizardTotals();
			me.updateSidebarCards();
		});

		// Step 5 Edit terms toggle
		$view.off("click", "#new-wiz-edit-tc-btn").on("click", "#new-wiz-edit-tc-btn", function () {
			const $txt = $("#new-wiz-tc-text");
			const $prev = $("#new-wiz-tc-preview");
			if ($txt.is(":visible")) {
				const val = $txt.val();
				me.wizardState.terms = val;
				$prev.html(val || '<span style="color:#94a3b8;font-style:italic;">No terms and conditions text.</span>').show();
				$txt.hide();
				$(this).text("Edit terms");
			} else {
				$prev.hide();
				$txt.show().focus();
				$(this).text("Done editing");
			}
		});
		$view.off("input", "#new-wiz-tc-text").on("input", "#new-wiz-tc-text", function (e) {
			me.wizardState.terms = e.target.value;
			$("#new-wiz-tc-preview").html(e.target.value);
		});

		// Step 4 Preset toggle buttons
		$view.off("click", ".new-wiz-preset-btn").on("click", ".new-wiz-preset-btn", function () {
			$(".new-wiz-preset-btn").removeClass("active");
			$(this).addClass("active");
			const preset = $(this).data("preset");
			me.wizardState.payment_preset = preset;

			if (preset === "adv100") {
				me.wizardState.pay_adv = 100;
				me.wizardState.pay_del = 0;
				me.wizardState.pay_after = 0;
				me.wizardState.pay_del_days = 0;
				me.wizardState.pay_after_days = 0;
			} else if (preset === "del100") {
				me.wizardState.pay_adv = 0;
				me.wizardState.pay_del = 100;
				me.wizardState.pay_after = 0;
				me.wizardState.pay_del_days = me.wizardState.pay_del_days || 7;
				me.wizardState.pay_after_days = 0;
			} else if (preset === "split50") {
				me.wizardState.pay_adv = 50;
				me.wizardState.pay_del = 50;
				me.wizardState.pay_after = 0;
				me.wizardState.pay_del_days = me.wizardState.pay_del_days || 7;
				me.wizardState.pay_after_days = 0;
			} else {
				// Custom preset
				if (!me.wizardState.pay_adv && !me.wizardState.pay_del && !me.wizardState.pay_after) {
					me.wizardState.pay_adv = 30;
					me.wizardState.pay_del = 50;
					me.wizardState.pay_after = 20;
					me.wizardState.pay_del_days = 7;
					me.wizardState.pay_after_days = 30;
				}
			}
			me.renderWizardMilestones();
			me.calcWizardTotals();
			me.updateSidebarCards();
		});

		// Step 4 Payment Terms table % changes (Custom mode)
		$view.off("change", ".new-wiz-pt-pct").on("change", ".new-wiz-pt-pct", function () {
			const key = $(this).data("pt");
			const val = parseFloat($(this).val()) || 0;
			if (key === "adv") me.wizardState.pay_adv = val;
			else if (key === "del") me.wizardState.pay_del = val;
			else if (key === "after") me.wizardState.pay_after = val;
			me.renderWizardMilestones();
			me.calcWizardTotals();
			me.updateSidebarCards();
		});

		// Step 4 Payment Terms table Days changes (On Delivery / After Delivery)
		$view.off("change", ".new-wiz-pt-days").on("change", ".new-wiz-pt-days", function () {
			const key = $(this).data("pt");
			const val = parseInt($(this).val()) || 0;
			if (key === "delDays") me.wizardState.pay_del_days = val;
			else if (key === "afterDays") me.wizardState.pay_after_days = val;
			me.renderWizardMilestones();
			me.calcWizardTotals();
			me.updateSidebarCards();
		});

		// Step 4 Approval reason input
		$view.off("input", "#new-wiz-custom-reason").on("input", "#new-wiz-custom-reason", function () {
			me.wizardState.custom_reason = $(this).val();
		});

		// Step 5 Final Submit button
		$view.off("click", "#new-wiz-submit-btn").on("click", "#new-wiz-submit-btn", () => {
			me.submitNewQuotation();
		});
	}

	updateWizardStepView() {
		const me = this;
		const s = me.wizardState.step;
		const $view = $("#qlv3-new-wrap");

		// Header Stepper circles and lines
		$view.find(".new-wiz-step").each(function () {
			const stepNum = parseInt($(this).data("step"));
			const $c = $(this).find(".new-wiz-step-circle");
			$(this).removeClass("active done");
			if (stepNum === s) {
				$(this).addClass("active");
				$c.html(stepNum);
			} else if (stepNum < s) {
				$(this).addClass("done");
				$c.html("✔");
			} else {
				$c.html(stepNum);
			}
		});

		$view.find(".new-wiz-step-line").each(function () {
			const lineNum = parseInt($(this).data("line"));
			$(this).toggleClass("done", lineNum < s);
		});

		// Body Panes
		$view.find(".new-wiz-step-pane").hide();
		$view.find(`[data-step-pane="${s}"]`).show();

		// Refresh specific panes on activation
		if (s === 2) {
			me.renderWizardContacts();
			me.renderWizardAddresses();
		} else if (s === 3) {
			me.renderWizardItemsList();
			me.calcWizardTotals();
		} else if (s === 4) {
			me.renderWizardMilestones();
			me.calcWizardTotals();
		} else if (s === 5) {
			me.renderWizardReviewSummary();
		}

		me.updateSidebarCards();
		$("#support-page-content").scrollTop(0);
	}

	validateWizardStep(step) {
		const me = this;
		if (step === 1) {
			if (!me.wizardState.customer_name && !me.wizardState.customer_docname) {
				frappe.msgprint("Please search and select a Customer for the quotation.");
				$("#new-wiz-customer-search").focus();
				return false;
			}
			const subj = $("#new-wiz-subject").val().trim();
			const validTill = $("#new-wiz-valid-till").val().trim();
			if (!subj) {
				frappe.msgprint("Please enter a Subject for the quotation.");
				return false;
			}
			if (!validTill) {
				frappe.msgprint("Please select a Valid Till date.");
				return false;
			}
		} else if (step === 2) {
			const hasPrimary = (me.wizardState.contacts || []).some(c => c.is_primary && c.selected);
			if (!hasPrimary && (me.wizardState.contacts || []).length) {
				// Pick first as primary
				me.wizardState.contacts[0].is_primary = true;
				me.wizardState.contacts[0].selected = true;
				me.renderWizardContacts();
			}
		} else if (step === 3) {
			if (!me.wizardState.items.length) {
				frappe.msgprint("Please add at least one item to the quotation.");
				return false;
			}
		} else if (step === 4) {
			const v = me._payTermValues();
			const totalShare = Math.round((v.adv || 0) + (v.del || 0) + (v.after || 0));
			if (totalShare !== 100) {
				frappe.msgprint(`Payment milestone percentages must total 100%. Current total: ${totalShare}%.`);
				return false;
			}
			const needsApproval = me._payNeedsApproval(v);
			if (needsApproval) {
				const reason = ($("#new-wiz-custom-reason").val() || me.wizardState.custom_reason || "").trim();
				if (!reason) {
					frappe.msgprint("Please enter a Reason / Notes for the payment approval request.");
					$("#new-wiz-custom-reason").focus();
					return false;
				}
				me.wizardState.custom_reason = reason;
			}
		}
		return true;
	}

	calcWizardTotals() {
		const me = this;
		const s = me.wizardState;
		const items = s.items || [];

		let totalSell = 0;
		let totalBuy = 0;
		let totalOrc = 0;

		items.forEach(it => {
			const q = flt(it.qty) || 1;
			const r = flt(it.rate) || 0;
			const disc = flt(it.discount_percentage) || 0;
			const br = flt(it.buying_rate) || 0;
			const orc = it.orc ? (flt(it.orc_amount) || 0) : 0;

			const sellAmt = q * r * (1 - disc / 100);
			const buyAmt = q * br;
			const orcAmt = q * orc;

			totalSell += sellAmt;
			totalBuy += buyAmt;
			totalOrc += orcAmt;
		});

		const discAmt = flt(s.discount_amount) || 0;
		const isGrandDiscount = (s.discount_apply_on === "Grand total");
		
		let netTotal = totalSell;
		if (!isGrandDiscount) {
			netTotal = Math.max(0, totalSell - discAmt);
		}

		// GST computation matching quote_list.js
		const currentTplName = s.tax_template || $("#new-wiz-tax-template").val() || "";
		const allTemplates = (me._metaOptions && me._metaOptions.tax_templates) || [];
		let tplData = allTemplates.find(t => t.name === currentTplName);

		const cat = String(s.tax_category || "");
		const effGst = String((s.billing_address && s.billing_address.gst_category) || s.gst_category || "").toLowerCase();
		const isNoTax = me._isZeroTaxCategory(cat) || 
		                me._isZeroTaxCategory(effGst) || 
		                cat.toLowerCase().includes("reverse charge") || 
		                !currentTplName;

		let calculatedTaxRows = [];
		let totalTax = 0;

		if (!isNoTax && tplData && tplData.taxes && tplData.taxes.length) {
			let cumulativeTax = 0;
			calculatedTaxRows = tplData.taxes.map((t, i) => {
				const rate = flt(t.rate) || 0;
				const chargeType = t.charge_type || "On Net Total";
				let amt = 0;
				if (chargeType === "On Net Total") {
					amt = netTotal * rate / 100;
				} else if (chargeType === "Actual") {
					amt = flt(t.tax_amount) || 0;
				} else if (chargeType === "On Previous Row Total") {
					amt = (netTotal + cumulativeTax) * rate / 100;
				} else {
					amt = netTotal * rate / 100;
				}
				cumulativeTax += amt;
				const rowTotal = netTotal + cumulativeTax;
				return {
					idx: i + 1,
					charge_type: chargeType,
					account_head: t.account_head,
					description: t.description || t.account_head,
					rate: rate,
					amount: amt,
					rowTotal: rowTotal
				};
			});
			totalTax = cumulativeTax;
		} else if (!isNoTax && currentTplName && (!tplData || !tplData.taxes)) {
			// If template child taxes not yet in memory, fetch via frappe.client.get like quote_list.js
			if (!me._fetchingTplDoc && !me._fetchedTplDocs?.[currentTplName]) {
				me._fetchingTplDoc = true;
				me._fetchedTplDocs = me._fetchedTplDocs || {};
				frappe.call({
					method: "frappe.client.get",
					args: { doctype: "Sales Taxes and Charges Template", name: currentTplName },
					callback: (r) => {
						me._fetchingTplDoc = false;
						if (r && r.message) {
							me._fetchedTplDocs[currentTplName] = true;
							const idx = allTemplates.findIndex(x => x.name === currentTplName);
							const childTaxes = (r.message.taxes || []).map(tx => ({
								charge_type: tx.charge_type || "On Net Total",
								account_head: tx.account_head || "",
								description: tx.description || tx.account_head || "",
								rate: flt(tx.rate),
								tax_amount: flt(tx.tax_amount)
							}));
							if (idx >= 0) {
								allTemplates[idx].taxes = childTaxes;
							} else {
								allTemplates.push({ name: currentTplName, taxes: childTaxes });
							}
							me.calcWizardTotals();
							me.updateSidebarCards();
						}
					},
					error: () => { me._fetchingTplDoc = false; }
				});
			}

			// In-flight fallback
			const isInState = cat.toLowerCase().includes("in-state");
			if (isInState) {
				const cgst = netTotal * 0.09;
				const sgst = netTotal * 0.09;
				calculatedTaxRows = [
					{ idx: 1, charge_type: "On Net Total", account_head: "Output Tax CGST", description: "Output Tax CGST 9%", rate: 9, amount: cgst, rowTotal: netTotal + cgst },
					{ idx: 2, charge_type: "On Net Total", account_head: "Output Tax SGST", description: "Output Tax SGST 9%", rate: 9, amount: sgst, rowTotal: netTotal + cgst + sgst }
				];
				totalTax = cgst + sgst;
			} else {
				const igst = netTotal * 0.18;
				calculatedTaxRows = [
					{ idx: 1, charge_type: "On Net Total", account_head: "Output Tax IGST", description: "Output Tax IGST 18%", rate: 18, amount: igst, rowTotal: netTotal + igst }
				];
				totalTax = igst;
			}
		}

		let grandTotal = netTotal + totalTax;
		if (isGrandDiscount) {
			grandTotal = Math.max(0, grandTotal - discAmt);
		}

		const marginAmt = (isGrandDiscount ? (netTotal - discAmt) : netTotal) - totalBuy - totalOrc;
		const marginPct = netTotal > 0 ? (marginAmt / netTotal) * 100 : 0;
		const costPct = netTotal > 0 ? (totalBuy / netTotal) * 100 : 0;

		// Save computed values into state
		s._computed = {
			totalSell,
			totalBuy,
			totalOrc,
			discAmt,
			netTotal,
			marginAmt,
			marginPct,
			costPct,
			taxRows: calculatedTaxRows,
			totalTax,
			grandTotal
		};
		s.total_taxes_and_charges = totalTax;

		// Format INR
		const fmt = n => "₹" + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
		const fmt0 = n => "₹" + Number(Math.round(n || 0)).toLocaleString("en-IN");

		// Step 3 Totals
		$("#new-wiz-tot-net").text(fmt(netTotal));
		const taxRatesStr = calculatedTaxRows.filter(r => r.rate > 0).map(r => r.rate + "%").join(" + ");
		const taxHeader = taxRatesStr ? `Total taxes · GST ${taxRatesStr}` : "Total taxes";
		$("#new-wiz-tot-taxes").prev(".lbl").text(taxHeader);
		$("#new-wiz-tot-taxes").text(fmt(totalTax));
		$("#new-wiz-tot-grand").text(fmt(grandTotal));

		// Step 3 Tax breakdown table: dynamically render rows from template
		$("#new-wiz-tax-table-net").text(fmt(netTotal));
		const $tbody = $("#new-wiz-tax-table-tbody");
		if ($tbody.length) {
			$tbody.find("tr:not(.new-wiz-tax-net-row)").remove();

			if (!calculatedTaxRows.length) {
				$tbody.append(`
					<tr class="new-wiz-tax-empty-row">
						<td colspan="5" style="text-align:center;padding:14px;color:#94a3b8;font-size:12px;font-style:italic;">
							No taxes applicable (${frappe.utils.escape_html(cat || 'Zero Tax')})
						</td>
					</tr>
				`);
			} else {
				calculatedTaxRows.forEach(row => {
					let badgeClass = "cgst";
					const dLower = (row.description || row.account_head || "").toLowerCase();
					if (dLower.includes("sgst")) badgeClass = "sgst";
					else if (dLower.includes("igst")) badgeClass = "igst";
					else if (dLower.includes("cgst")) badgeClass = "cgst";

					const pillLabel = row.rate > 0 ? `${row.description || row.account_head} @ ${row.rate}%` : (row.description || row.account_head);

					$tbody.append(`
						<tr class="new-wiz-tax-calc-row">
							<td><span class="new-wiz-tax-pill ${badgeClass}">${frappe.utils.escape_html(pillLabel)}</span></td>
							<td style="font-size:12.5px;color:#334155;font-weight:500;">${frappe.utils.escape_html(row.account_head || '—')}</td>
							<td style="text-align:right;font-size:12px;color:#64748b;">${row.rate ? row.rate + '%' : '—'}</td>
							<td style="text-align:right;color:#2563eb;font-weight:600;font-size:13px;">+ ${fmt(row.amount)}</td>
							<td style="text-align:right;font-weight:700;font-size:13px;color:#0f172a;">${fmt(row.rowTotal)}</td>
						</tr>
					`);
				});
			}
		}

		// Discount bar
		const discPct = totalSell > 0 ? (discAmt / totalSell) * 100 : 0;
		$("#new-wiz-disc-bar-fill").css("width", `${Math.min(100, Math.max(10, marginPct * 3.5))}%`);
		$("#new-wiz-disc-pct-label").text(`${discPct.toFixed(2)}% off · margin after discount`);
		$("#new-wiz-disc-margin-label").text(`${fmt(marginAmt)} · ${marginPct.toFixed(1)}%`);

		// Step 4 Milestone amounts update
		(s.milestones || []).forEach((m, idx) => {
			const mAmt = (grandTotal * (flt(m.share) || 0)) / 100;
			$(`#new-wiz-m-amt-${idx}`).text(fmt(mAmt));
		});

		return s._computed;
	}

	updateSidebarCards() {
		const me = this;
		const s = me.wizardState;
		const c = s._computed || me.calcWizardTotals();

		const fmt0 = n => "₹" + Number(Math.round(n || 0)).toLocaleString("en-IN");
		const fmt = n => "₹" + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

		// Order Summary
		$("#new-wiz-sb-selling").text(fmt0(c.totalSell));
		$("#new-wiz-sb-buying").text(fmt0(c.totalBuy));
		$("#new-wiz-sb-orc").text(fmt0(c.totalOrc));
		$("#new-wiz-sb-margin").text(`${fmt0(c.marginAmt)} · ${c.marginPct.toFixed(1)}%`);

		// Cost vs Margin Bar
		const cPct = Math.min(95, Math.max(5, c.costPct || 80));
		const mPct = 100 - cPct;
		$("#new-wiz-sb-bar-cost").css("width", `${cPct}%`);
		$("#new-wiz-sb-bar-margin").css("width", `${mPct}%`);

		// Lines
		$("#new-wiz-sb-net-total").text(fmt(c.netTotal));
		$("#new-wiz-sb-gst").text(fmt(c.totalTax));
		$("#new-wiz-sb-grand-total").text(fmt(c.grandTotal));

		// Checklist
		const hasValidTill = !!(s.valid_till || $("#new-wiz-valid-till").val());
		const hasSubject = !!(s.subject || $("#new-wiz-subject").val());
		const hasPrimary = (s.contacts || []).some(x => x.is_primary && x.selected);
		const hasAddress = !!(s.billing_address && s.shipping_address);
		const hasBuying = (s.items || []).every(it => flt(it.buying_rate) > 0);
		const hasGoodMargin = c.marginPct >= 15;
		const isPaymentApproved = true;

		const setChk = (id, done, warn = false) => {
			const $el = $(`#${id}`);
			$el.removeClass("done warn");
			if (done) {
				$el.addClass("done").find(".icon").text("✔");
			} else if (warn) {
				$el.addClass("warn").find(".icon").text("!");
			} else {
				$el.addClass("warn").find(".icon").text("!");
			}
		};

		setChk("chk-valid-till", hasValidTill);
		setChk("chk-subject", hasSubject);
		setChk("chk-contact", hasPrimary);
		setChk("chk-address", hasAddress);
		setChk("chk-buying", hasBuying);
		setChk("chk-margin", hasGoodMargin);
		setChk("chk-payment", isPaymentApproved, !isPaymentApproved);

		// Source Documents – built from real data only
		this.renderWizardSourceDocs();
	}

	renderWizardSourceDocs() {
		const s = this.wizardState || {};
		const $box = $("#new-wiz-source-docs");
		if (!$box.length) return;
		const esc = (v) => frappe.utils.escape_html(String(v == null ? "" : v));
		const src = s.source_docs || {};
		const muted = 'style="color:#94a3b8;font-weight:500"';
		const row = (badge, cls, nameHtml, statusHtml, title) => `
			<div class="new-wiz-src-row" ${title ? `title="${esc(title)}"` : ""}>
				<div class="left">
					<span class="new-wiz-badge ${cls}">${badge}</span>
					${nameHtml}
				</div>
				${statusHtml}
			</div>`;
		const html = [];

		// Opportunity
		const opp = src.opportunity || (s.opportunity ? { name: s.opportunity, status: "" } : null);
		if (opp && opp.name) {
			html.push(row("OPP", "opp",
				`<span class="name">${esc(opp.name)}</span>`,
				`<span class="status opp-status">${esc(opp.status || "")}</span>`));
		} else {
			html.push(row("OPP", "opp", `<span class="name" ${muted}>—</span>`, `<span class="status" ${muted}>${__("No opportunity linked")}</span>`));
		}

		// Supplier quotations (all of them, not just the first)
		const sqs = Array.isArray(src.supplier_quotes) ? src.supplier_quotes : [];
		if (sqs.length) {
			sqs.forEach((sq) => {
				html.push(row("SQ", "sq",
					`<span class="name">${esc(sq.name)}</span>`,
					`<span class="status sq-status">${esc(sq.status || "")}</span>`,
					sq.supplier_name ? `${sq.name} · ${sq.supplier_name}` : sq.name));
			});
		} else {
			html.push(row("SQ", "sq", `<span class="name" ${muted}>${__("None")}</span>`, `<span class="status" ${muted}>${__("No supplier quotation")}</span>`));
		}

		// Previous quotation (only when a real one exists)
		const qtn = src.quotation;
		if (qtn && qtn.name) {
			html.push(row("QTN", "qtn",
				`<span class="name">${esc(qtn.name)}</span>`,
				`<span class="status qtn-status">${esc(qtn.status || "")}</span>`,
				qtn.current_status ? `${qtn.qtn_name || qtn.name} is ${qtn.current_status} – this new version replaces it` : ""));
		} else {
			html.push(row("QTN", "qtn", `<span class="name" ${muted}>${__("New quotation")}</span>`, `<span class="status" ${muted}>${__("First version")}</span>`));
		}

		$box.html(html.join(""));
	}

	renderWizardContacts() {
		const me = this;
		const $grid = $("#new-wiz-contacts-grid");
		$grid.empty();

		const contacts = me.wizardState.contacts || [];
		if (!contacts.length) {
			$grid.html(`
				<div style="grid-column: 1 / -1; border: 2px dashed #cbd5e1; border-radius: 12px; padding: 32px 20px; text-align: center; color: #94a3b8; background: #f8fafc;">
					<div style="font-size: 26px; margin-bottom: 6px;">👥</div>
					<div style="font-size: 13.5px; font-weight: 600; color: #475569;">No contacts added to this quotation yet</div>
					<div style="font-size: 12px; margin-top: 4px; color: #94a3b8;">Click <b>+ Add contact</b> above to pick contacts from the customer profile.</div>
				</div>
			`);
			return;
		}

		contacts.forEach((c, idx) => {
			const isSel = !!c.selected;
			const isPrim = !!c.is_primary;

			const $card = $(`
				<div class="new-wiz-contact-card ${isSel ? 'selected' : ''}" data-c-idx="${idx}">
					<input type="checkbox" class="new-wiz-contact-chk" data-c-idx="${idx}" ${isSel ? 'checked' : ''} />
					<div class="new-wiz-contact-avatar">${c.initials || 'CT'}</div>
					<div class="new-wiz-contact-info">
						<div class="new-wiz-contact-name-row">
							<span class="new-wiz-contact-name">${frappe.utils.escape_html(c.full_name)}</span>
							${isPrim ? '<span class="new-wiz-primary-badge">PRIMARY</span>' : ''}
						</div>
						<div class="new-wiz-contact-email">${frappe.utils.escape_html(c.email || '—')}</div>
						<div class="new-wiz-contact-phone">${frappe.utils.escape_html(c.phone || '')} · ${frappe.utils.escape_html(c.role || 'Contact')}</div>
					</div>
					${!isPrim ? `<button type="button" class="new-wiz-btn-primary-set" data-set-prim="${idx}">Set primary</button>` : ''}
					<button type="button" class="new-wiz-contact-remove" data-del-con="${idx}" title="Remove contact">&times;</button>
				</div>
			`);
			$grid.append($card);
		});

		// Checkbox toggle
		$grid.find(".new-wiz-contact-chk").off("change").on("change", function (e) {
			e.stopPropagation();
			const idx = parseInt($(this).data("cIdx"));
			me.wizardState.contacts[idx].selected = $(this).prop("checked");
			me.renderWizardContacts();
			me.updateSidebarCards();
		});

		// Card click toggle
		$grid.find(".new-wiz-contact-card").off("click").on("click", function (e) {
			if ($(e.target).closest(".new-wiz-btn-primary-set, .new-wiz-contact-chk, .new-wiz-contact-remove").length) return;
			const idx = parseInt($(this).data("cIdx"));
			me.wizardState.contacts[idx].selected = !me.wizardState.contacts[idx].selected;
			me.renderWizardContacts();
			me.updateSidebarCards();
		});

		// Set primary button
		$grid.find("[data-set-prim]").off("click").on("click", function (e) {
			e.stopPropagation();
			const idx = parseInt($(this).data("setPrim"));
			me.wizardState.contacts.forEach((c, i) => {
				c.is_primary = (i === idx);
				if (i === idx) c.selected = true;
			});
			me.renderWizardContacts();
			me.updateSidebarCards();
		});

		// Remove contact button
		$grid.find("[data-del-con]").off("click").on("click", function (e) {
			e.stopPropagation();
			const idx = parseInt($(this).data("delCon"));
			const removed = me.wizardState.contacts.splice(idx, 1)[0];
			if (removed && removed.is_primary && me.wizardState.contacts.length) {
				me.wizardState.contacts[0].is_primary = true;
				me.wizardState.contacts[0].selected = true;
			}
			me.renderWizardContacts();
			me.updateSidebarCards();
		});
	}

	openContactPickerModal() {
		const me = this;
		$("#new-wiz-con-picker-overlay").remove();

		const all = me.wizardState.customer_contacts || [];
		const addedNames = new Set((me.wizardState.contacts || []).map(c => c.docname || c.name || c.full_name));
		let available = all.filter(c => !addedNames.has(c.docname || c.name || c.full_name));

		const customerTitle = me.wizardState.customer_name || "Customer";

		const $overlay = $(`
			<div id="new-wiz-con-picker-overlay" style="position:fixed;inset:0;background:rgba(15,23,42,0.45);z-index:9000;display:flex;align-items:center;justify-content:center;padding:20px;">
				<div style="background:#fff;border-radius:16px;width:100%;max-width:500px;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.18);">
					<div style="padding:16px 20px 12px;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;">
						<div>
							<div style="font-size:15px;font-weight:700;color:#0f172a;display:flex;align-items:center;gap:8px;">
								<span style="color:#2563eb;">👤</span> Add Contact
							</div>
							<div style="font-size:11.5px;color:#64748b;margin-top:2px;">${frappe.utils.escape_html(customerTitle)}</div>
						</div>
						<button id="new-wiz-con-close" style="width:28px;height:28px;border-radius:50%;border:1px solid #e2e8f0;background:transparent;color:#94a3b8;cursor:pointer;font-size:14px;display:flex;align-items:center;justify-content:center;">&times;</button>
					</div>

					<div style="display:flex;gap:6px;padding:8px 20px;border-bottom:1px solid #e2e8f0;background:#f8fafc;">
						<button class="new-wiz-con-tab active" data-tab="existing" style="padding:6px 14px;border-radius:6px;border:1.5px solid #bfdbfe;background:#eff6ff;font-size:12px;font-weight:700;cursor:pointer;color:#2563eb;">Customer Contacts</button>
						<button class="new-wiz-con-tab" data-tab="new" style="padding:6px 14px;border-radius:6px;border:1px solid transparent;background:transparent;font-size:12px;font-weight:500;cursor:pointer;color:#64748b;">+ Create New Contact</button>
					</div>

					<div id="new-wiz-con-existing-pane" style="flex:1;overflow-y:auto;padding:14px 20px;display:flex;flex-direction:column;gap:8px;">
						<div style="margin-bottom:6px;">
							<input type="text" id="new-wiz-con-search" placeholder="Search contacts by name, email or role…" style="width:100%;height:34px;padding:0 12px;border:1px solid #cbd5e1;border-radius:6px;font-size:12.5px;box-sizing:border-box;">
						</div>
						<div id="new-wiz-con-list-rows" style="display:flex;flex-direction:column;gap:8px;"></div>
					</div>

					<div id="new-wiz-con-new-pane" style="display:none;flex:1;overflow-y:auto;padding:16px 20px;">
						<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
							<div>
								<label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;display:block;margin-bottom:4px;">First Name <span style="color:#ef4444;">*</span></label>
								<input id="new-wiz-cn-first" type="text" style="width:100%;height:34px;padding:0 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;box-sizing:border-box;" placeholder="First name">
							</div>
							<div>
								<label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;display:block;margin-bottom:4px;">Last Name</label>
								<input id="new-wiz-cn-last" type="text" style="width:100%;height:34px;padding:0 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;box-sizing:border-box;" placeholder="Last name">
							</div>
							<div style="grid-column:1/-1;">
								<label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;display:block;margin-bottom:4px;">Designation / Role</label>
								<input id="new-wiz-cn-role" type="text" style="width:100%;height:34px;padding:0 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;box-sizing:border-box;" placeholder="e.g. IT Manager, Purchase Head">
							</div>
							<div style="grid-column:1/-1;">
								<label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;display:block;margin-bottom:4px;">Email</label>
								<input id="new-wiz-cn-email" type="email" style="width:100%;height:34px;padding:0 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;box-sizing:border-box;" placeholder="contact@company.com">
							</div>
							<div style="grid-column:1/-1;">
								<label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;display:block;margin-bottom:4px;">Mobile No</label>
								<input id="new-wiz-cn-phone" type="tel" style="width:100%;height:34px;padding:0 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;box-sizing:border-box;" placeholder="+91 XXXXX XXXXX">
							</div>
						</div>
					</div>

					<div style="padding:12px 20px;border-top:1px solid #e2e8f0;background:#f8fafc;display:flex;justify-content:flex-end;gap:8px;">
						<button id="new-wiz-con-cancel" style="padding:7px 16px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;font-size:12.5px;cursor:pointer;color:#334155;">Cancel</button>
						<button id="new-wiz-con-save-new" style="display:none;padding:7px 18px;border-radius:6px;border:none;background:#2563eb;color:#fff;font-size:12.5px;font-weight:700;cursor:pointer;">Save & Add</button>
					</div>
				</div>
			</div>
		`);

		$("body").append($overlay);

		const renderRows = (list) => {
			const $rowsWrap = $overlay.find("#new-wiz-con-list-rows");
			if (!list.length) {
				$rowsWrap.html(`
					<div style="text-align:center;padding:28px 16px;color:#94a3b8;font-size:12.5px;">
						<div style="font-size:24px;margin-bottom:6px;">✓</div>
						All customer contacts are already added.<br>Use <b>+ Create New Contact</b> to add a new person.
					</div>
				`);
				return;
			}
			$rowsWrap.html(list.map((c, i) => `
				<div class="new-wiz-con-pick-item" data-pick-idx="${i}" style="display:flex;align-items:center;gap:12px;padding:10px 14px;border:1.5px solid #e2e8f0;border-radius:10px;cursor:pointer;background:#fff;transition:all 0.15s ease;">
					<div style="width:34px;height:34px;border-radius:50%;background:#eff6ff;color:#2563eb;font-weight:700;font-size:12px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${frappe.utils.escape_html(c.initials || 'CT')}</div>
					<div style="flex:1;min-width:0;">
						<div style="font-size:13px;font-weight:700;color:#0f172a;">${frappe.utils.escape_html(c.full_name)}</div>
						${c.role ? `<div style="font-size:11px;color:#64748b;">${frappe.utils.escape_html(c.role)}</div>` : ''}
						${c.email ? `<div style="font-size:11px;color:#2563eb;">${frappe.utils.escape_html(c.email)}</div>` : ''}
						${c.phone ? `<div style="font-size:11px;color:#475569;">${frappe.utils.escape_html(c.phone)}</div>` : ''}
					</div>
					<button type="button" style="border:1px solid #bfdbfe;background:#eff6ff;color:#2563eb;font-size:12px;font-weight:700;padding:4px 10px;border-radius:6px;cursor:pointer;flex-shrink:0;">+ Add</button>
				</div>
			`).join(""));
		};

		renderRows(available);

		// Search filter
		$overlay.on("input", "#new-wiz-con-search", function () {
			const q = $(this).val().toLowerCase().trim();
			const filtered = available.filter(c =>
				(c.full_name && c.full_name.toLowerCase().includes(q)) ||
				(c.email && c.email.toLowerCase().includes(q)) ||
				(c.role && c.role.toLowerCase().includes(q)) ||
				(c.phone && c.phone.includes(q))
			);
			renderRows(filtered);
		});

		// Tab switching
		$overlay.on("click", ".new-wiz-con-tab", function () {
			const tab = $(this).data("tab");
			$overlay.find(".new-wiz-con-tab").css({ border: "1px solid transparent", background: "transparent", color: "#64748b", fontWeight: "500" });
			$(this).css({ border: "1.5px solid #bfdbfe", background: "#eff6ff", color: "#2563eb", fontWeight: "700" });
			if (tab === "existing") {
				$overlay.find("#new-wiz-con-existing-pane").show();
				$overlay.find("#new-wiz-con-new-pane").hide();
				$overlay.find("#new-wiz-con-save-new").hide();
			} else {
				$overlay.find("#new-wiz-con-existing-pane").hide();
				$overlay.find("#new-wiz-con-new-pane").show();
				$overlay.find("#new-wiz-con-save-new").show();
			}
		});

		// Hover styles
		$overlay.on("mouseenter", ".new-wiz-con-pick-item", function () { $(this).css({ borderColor: "#2563eb", background: "#f8faff" }); });
		$overlay.on("mouseleave", ".new-wiz-con-pick-item", function () { $(this).css({ borderColor: "#e2e8f0", background: "#fff" }); });

		// Add existing contact
		$overlay.on("click", ".new-wiz-con-pick-item", function () {
			const idx = parseInt($(this).data("pickIdx"));
			const picked = available[idx];
			if (picked) {
				const hasPrimary = (me.wizardState.contacts || []).some(x => x.is_primary);
				const toAdd = {
					...picked,
					selected: true,
					is_primary: !hasPrimary,
				};
				if (!me.wizardState.contacts) me.wizardState.contacts = [];
				me.wizardState.contacts.push(toAdd);
				me.renderWizardContacts();
				me.updateSidebarCards();
				frappe.show_alert({ message: `Contact ${picked.full_name} added to quotation.`, indicator: "green" });
			}
			$overlay.remove();
		});

		// Create new contact
		$overlay.on("click", "#new-wiz-con-save-new", async function () {
			const first = $overlay.find("#new-wiz-cn-first").val().trim();
			const last = $overlay.find("#new-wiz-cn-last").val().trim();
			const role = $overlay.find("#new-wiz-cn-role").val().trim();
			const email = $overlay.find("#new-wiz-cn-email").val().trim();
			const phone = $overlay.find("#new-wiz-cn-phone").val().trim();

			if (!first) {
				frappe.msgprint("Please enter first name for the contact.");
				return;
			}

			const fn = `${first} ${last}`.trim();
			const initials = (first[0] + (last ? last[0] : (first[1] || ""))).toUpperCase();

			try {
				const custDocname = me.wizardState.customer_docname || me.wizardState.customer_name;
				const contactPayload = {
					doctype: "Contact",
					first_name: first,
					last_name: last,
					designation: role,
					email_id: email,
					mobile_no: phone,
					links: custDocname ? [{ link_doctype: "Customer", link_name: custDocname }] : []
				};
				const res = await frappe.call({
					method: "frappe.client.insert",
					args: { doc: contactPayload }
				});

				const newDocname = res && res.message ? res.message.name : fn;
				const hasPrimary = (me.wizardState.contacts || []).some(x => x.is_primary);
				const newContactItem = {
					name: newDocname,
					docname: newDocname,
					full_name: fn,
					initials: initials,
					email: email,
					phone: phone,
					role: role || "Contact",
					selected: true,
					is_primary: !hasPrimary
				};

				if (!me.wizardState.contacts) me.wizardState.contacts = [];
				me.wizardState.contacts.push(newContactItem);
				if (!me.wizardState.customer_contacts) me.wizardState.customer_contacts = [];
				me.wizardState.customer_contacts.push(newContactItem);

				me.renderWizardContacts();
				me.updateSidebarCards();
				frappe.show_alert({ message: `Contact ${fn} created and added!`, indicator: "green" });
				$overlay.remove();
			} catch (e) {
				console.error("Failed to create contact:", e);
				frappe.msgprint("Could not save new contact. Please check details.");
			}
		});

		$overlay.on("click", "#new-wiz-con-close, #new-wiz-con-cancel", () => $overlay.remove());
	}

	decodeTermsHtml(raw) {
		if (!raw) return "";
		let s = String(raw).trim();
		if (s.includes("&lt;") && s.includes("&gt;")) {
			const txt = document.createElement("textarea");
			txt.innerHTML = s;
			s = txt.value;
		}
		return s;
	}

	setTermsContent(html) {
		const me = this;
		const decoded = me.decodeTermsHtml(html || "");
		$("#new-wiz-tc-preview").html(decoded || '<span style="color:#94a3b8;font-style:italic;">No terms and conditions text.</span>');
		$("#new-wiz-tc-text").val(decoded);
	}

	// Check if category is zero tax (SEZ, Overseas, Deemed Export, No-tax)
	_isZeroTaxCategory(cat) {
		const c = String(cat || "").toLowerCase();
		return c === "sez" || c === "overseas" || c === "deemed export" || c.includes("no-tax") || c.includes("zero");
	}

	// Extract 2-digit GST state code from address/company (gst_state_number, else first 2 of GSTIN)
	_gstStateCode(obj) {
		if (!obj) return "";
		if (obj.gst_state_number) return String(obj.gst_state_number).trim();
		if (obj.gstin) {
			const s = String(obj.gstin).trim();
			if (s.length >= 2 && !isNaN(parseInt(s.substring(0, 2)))) {
				return s.substring(0, 2);
			}
		}
		return "";
	}

	// Format address display string: normalize <br> and \n, remove duplicate GSTIN/Email lines, trim, escape HTML safely
	_formatAddressDisplay(raw) {
		if (!raw) return "";
		const lines = String(raw)
			.replace(/&lt;br\s*\/?&gt;/gi, "\n")
			.replace(/<br\s*\/?>/gi, "\n")
			.replace(/\r\n/g, "\n")
			.replace(/\r/g, "\n")
			.split("\n")
			.map(l => l.trim())
			.filter(l => {
				if (!l) return false;
				const lower = l.toLowerCase();
				if (lower.startsWith("gstin:") || lower.startsWith("email:")) return false;
				return true;
			});
		return lines.map(l => frappe.utils.escape_html(l)).join(", ");
	}

	// Auto-fill tax category (In-State / Out-State / SEZ) from GST states — matching quote_list.js
	autoSetTaxCategory() {
		const me = this;
		const billAddr = me.wizardState.billing_address;
		const company = me.wizardState.company || frappe.defaults.get_default("Company") || "";
		if (!billAddr || !company) return;

		// Check SEZ / Overseas from billing address or customer gst_category
		const billGstCategory = (billAddr && billAddr.gst_category) || me.wizardState.gst_category || me.wizardState.tax_category || "";
		const effCat = String(billGstCategory).toLowerCase();
		if (me._isZeroTaxCategory(effCat)) {
			const catName = effCat === "sez" ? "SEZ" : (billGstCategory || "SEZ");
			me.wizardState.tax_category = catName;
			me.wizardState.tax_template = "";
			const $cat = $("#new-wiz-tax-category");
			if (!$cat.find(`option[value="${frappe.utils.escape_html(catName)}"]`).length) {
				$cat.append(`<option value="${frappe.utils.escape_html(catName)}">${frappe.utils.escape_html(catName)}</option>`);
			}
			$cat.val(catName);
			me.populateTaxTemplatesDropdown(catName);
			$("#new-wiz-tax-template").val("");
			me.calcWizardTotals();
			me.updateSidebarCards();
			return;
		}

		const custCode = me._gstStateCode(billAddr);
		const compAddr = me.wizardState.company_address;
		let compCode = me._gstStateCode(compAddr);

		const applyCategory = (cCode) => {
			let category = "In-State";
			if (custCode && cCode) {
				category = (custCode === cCode) ? "In-State" : "Out-State";
			} else if (billAddr.state && compAddr && compAddr.state) {
				const sameState = billAddr.state.trim().toLowerCase() === compAddr.state.trim().toLowerCase();
				category = sameState ? "In-State" : "Out-State";
			}
			me.wizardState.tax_category = category;
			const $cat = $("#new-wiz-tax-category");
			if (!$cat.find(`option[value="${frappe.utils.escape_html(category)}"]`).length) {
				$cat.append(`<option value="${frappe.utils.escape_html(category)}">${frappe.utils.escape_html(category)}</option>`);
			}
			$cat.val(category);
			me.autoSetTaxTemplate(category, company);
		};

		if (compCode || (compAddr && compAddr.state)) {
			applyCategory(compCode);
		} else {
			frappe.call({
				method: "frappe.client.get_value",
				args: { doctype: "Company", filters: { name: company }, fieldname: ["gstin"] },
				callback: (rc) => {
					compCode = me._gstStateCode(rc.message);
					applyCategory(compCode);
				}
			});
		}
	}

	// Auto-pick the taxes_and_charges template matching tax category + company
	autoSetTaxTemplate(taxCategory, company) {
		const me = this;
		if (!taxCategory) return;

		if (me._isZeroTaxCategory(taxCategory)) {
			me.wizardState.tax_template = "";
			me.populateTaxTemplatesDropdown(taxCategory);
			$("#new-wiz-tax-template").val("");
			me.calcWizardTotals();
			me.updateSidebarCards();
			return;
		}

		const opts = me._metaOptions || {};
		const allTemplates = opts.tax_templates || [];

		// Find matching template in preloaded templates
		let matched = allTemplates.find(t => 
			(!company || !t.company || t.company === company) && 
			(t.tax_category === taxCategory)
		);
		if (!matched) {
			matched = allTemplates.find(t => t.tax_category === taxCategory);
		}

		if (matched) {
			me.wizardState.tax_template = matched.name;
			me.populateTaxTemplatesDropdown(taxCategory);
			$("#new-wiz-tax-template").val(matched.name);
			me.calcWizardTotals();
			me.updateSidebarCards();
		} else {
			frappe.call({
				method: "frappe.client.get_list",
				args: {
					doctype: "Sales Taxes and Charges Template",
					filters: [["tax_category", "=", taxCategory], ["company", "=", company], ["disabled", "=", 0]],
					fields: ["name"],
					limit_page_length: 1,
				},
				callback: (rt) => {
					const tpl = (rt.message && rt.message[0] && rt.message[0].name) || "";
					me.wizardState.tax_template = tpl;
					me.populateTaxTemplatesDropdown(taxCategory);
					$("#new-wiz-tax-template").val(tpl);
					me.calcWizardTotals();
					me.updateSidebarCards();
				}
			});
		}
	}

	populateTaxTemplatesDropdown(selectedCategory) {
		const me = this;
		const opts = me._metaOptions || {};
		const allTemplates = opts.tax_templates || [];
		const $tplSelect = $("#new-wiz-tax-template");
		$tplSelect.empty();

		const company = me.wizardState.company || frappe.defaults.get_default("Company") || "";
		const isZeroTax = me._isZeroTaxCategory(selectedCategory);

		// Prepend empty / no taxes option
		const emptyLabel = isZeroTax ? `No taxes applicable (${selectedCategory || 'SEZ'})` : "— None (No Taxes) —";
		$tplSelect.append(`<option value="">${frappe.utils.escape_html(emptyLabel)}</option>`);

		// Show matching templates first, followed by all remaining templates so NO options are missing
		const matching = [];
		const others = [];

		allTemplates.forEach(t => {
			const catMatch = !selectedCategory || !t.tax_category || t.tax_category === selectedCategory;
			const compMatch = !company || !t.company || t.company === company;
			if (catMatch && compMatch) {
				matching.push(t);
			} else if (catMatch) {
				matching.push(t);
			} else {
				others.push(t);
			}
		});

		const templatesToRender = matching.length ? [...matching, ...others] : allTemplates;

		templatesToRender.forEach(t => {
			$tplSelect.append(`<option value="${frappe.utils.escape_html(t.name)}">${frappe.utils.escape_html(t.name)}</option>`);
		});

		if (isZeroTax) {
			me.wizardState.tax_template = "";
			$tplSelect.val("");
		} else if (me.wizardState.tax_template && templatesToRender.some(t => t.name === me.wizardState.tax_template)) {
			$tplSelect.val(me.wizardState.tax_template);
		} else if (matching.length) {
			const def = matching.find(t => t.is_default) || matching[0];
			$tplSelect.val(def.name);
			me.wizardState.tax_template = def.name;
		} else if (templatesToRender.length) {
			$tplSelect.val(templatesToRender[0].name);
			me.wizardState.tax_template = templatesToRender[0].name;
		} else {
			$tplSelect.val("");
			me.wizardState.tax_template = "";
		}
	}

	populateCompanyDropdown(selectedCompany) {
		const me = this;
		const $select = $("#new-wiz-banner-company-select");
		if (!$select.length) return;
		$select.empty();

		const companies = (me._metaOptions && me._metaOptions.companies) || [
			"64 Network Security Pvt Ltd - TG",
			"64 Network Security Pvt Ltd - TN",
			"VAARAAHI CAPITALS PRIVATE LIMITED"
		];

		companies.forEach(c => {
			$select.append(`<option value="${frappe.utils.escape_html(c)}">${frappe.utils.escape_html(c)}</option>`);
		});

		const current = selectedCompany || me.wizardState.company || companies[0];
		if (current) {
			if (!$select.find(`option[value="${frappe.utils.escape_html(current)}"]`).length) {
				$select.append(`<option value="${frappe.utils.escape_html(current)}">${frappe.utils.escape_html(current)}</option>`);
			}
			$select.val(current);
		}
	}

	async setWizardCompany(newCompany) {
		const me = this;
		if (!newCompany) return;

		me.wizardState.company = newCompany;
		$("#new-wiz-banner-company-text").text(newCompany);
		$("#new-wiz-banner-company-select").val(newCompany);

		try {
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.get_company_quote_details",
				args: { company: newCompany }
			});
			if (res && res.message) {
				if (res.message.company_address) {
					me.wizardState.company_address = res.message.company_address;
				}
				if (res.message.company_addresses) {
					me.wizardState.company_addresses = res.message.company_addresses;
				}
			}
		} catch (e) {
			console.error("Failed to load company details:", e);
		}

		// Re-trigger GST auto-matching, tax template selection, address updates, and recalculation
		me.autoSetTaxCategory();
		me.renderWizardAddresses();
		me.calcWizardTotals();
		me.updateSidebarCards();
		frappe.show_alert({ message: `Company changed to ${newCompany}`, indicator: "blue" });
	}

	openWizardItemDescriptionModal(idx) {
		const me = this;
		const it = (me.wizardState.items || [])[idx];
		if (!it) return;

		$("#new-wiz-desc-overlay").remove();

		const itemName = it.item_name || it.item_code || `Item ${idx + 1}`;
		const currentDesc = it.description || ""; // keep rich text (tables, lists…)

		const $overlay = $(`
			<div id="new-wiz-desc-overlay" style="position:fixed;inset:0;background:rgba(15,23,42,0.45);z-index:9000;display:flex;align-items:center;justify-content:center;padding:20px;">
				<div style="background:#fff;border-radius:16px;width:100%;max-width:600px;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.2);">
					<div style="padding:16px 20px 12px;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;">
						<div style="min-width:0;flex:1;">
							<div style="font-size:15px;font-weight:700;color:#0f172a;display:flex;align-items:center;gap:8px;">
								<span style="color:#2563eb;">📄</span> Item Description
							</div>
							<div style="font-size:12px;color:#64748b;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
								<b>${frappe.utils.escape_html(itemName)}</b> ${it.item_code && it.item_code !== itemName ? `(${frappe.utils.escape_html(it.item_code)})` : ''}
							</div>
						</div>
						<button id="new-wiz-desc-close" style="width:28px;height:28px;border-radius:50%;border:1px solid #e2e8f0;background:transparent;color:#94a3b8;cursor:pointer;font-size:14px;display:flex;align-items:center;justify-content:center;">&times;</button>
					</div>

					<div style="padding:16px 20px;flex:1;overflow-y:auto;">
						<div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.04em;margin-bottom:6px;">
							DESCRIPTION <span style="font-weight:normal;color:#94a3b8;">· Printed on the quotation PDF and customer order</span>
						</div>
						<div class="rm-rte">
							<div id="new-wiz-desc-area"></div>
						</div>
						<div style="margin-top:8px;display:flex;justify-content:space-between;align-items:center;">
							<button type="button" id="new-wiz-desc-reset-master" style="background:none;border:none;color:#2563eb;font-size:12px;font-weight:600;cursor:pointer;padding:0;">
								↺ Reset to item master description
							</button>
							<span id="new-wiz-desc-char-cnt" style="font-size:11px;color:#94a3b8;"></span>
						</div>
					</div>

					<div style="padding:12px 20px;border-top:1px solid #e2e8f0;background:#f8fafc;display:flex;justify-content:flex-end;gap:8px;">
						<button id="new-wiz-desc-cancel" style="padding:7px 16px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;font-size:12.5px;cursor:pointer;color:#334155;">Cancel</button>
						<button id="new-wiz-desc-save" style="padding:7px 18px;border-radius:6px;border:none;background:#2563eb;color:#fff;font-size:12.5px;font-weight:700;cursor:pointer;">Save Description</button>
					</div>
				</div>
			</div>
		`);

		$("body").append($overlay);

		const updateCount = (txt) => $overlay.find("#new-wiz-desc-char-cnt").text(`${txt.length} chars`);
		const editor = rmMountDescEditor($overlay.find("#new-wiz-desc-area"), currentDesc, {
			onChange: (html, txt) => updateCount(txt),
		});
		updateCount(editor.text());
		editor.focus();

		$overlay.on("click", "#new-wiz-desc-reset-master", async function () {
			if (!it.item_code) return;
			try {
				const res = await frappe.db.get_value("Item", it.item_code, "description");
				editor.set((res && res.message && res.message.description) || it.item_name || "");
				updateCount(editor.text());
			} catch (e) {
				console.error("Master desc fetch failed:", e);
			}
		});

		$overlay.on("click", "#new-wiz-desc-save", function () {
			const val = editor.get();
			me.wizardState.items[idx].description = val;
			frappe.show_alert({ message: "Item description updated.", indicator: "green" });
			$overlay.remove();
		});

		$overlay.on("click", "#new-wiz-desc-close, #new-wiz-desc-cancel", () => $overlay.remove());
	}

	renderWizardAddresses() {
		const me = this;
		const s = me.wizardState;

		// Billing
		if (s.billing_address) {
			$("#new-wiz-billing-body").html(`
				<div class="new-wiz-addr-name">${frappe.utils.escape_html(s.billing_address.title || s.billing_address.name)}</div>
				<div class="new-wiz-addr-lines">${me._formatAddressDisplay(s.billing_address.display || '')}</div>
				<div class="new-wiz-addr-gstin">GSTIN ${frappe.utils.escape_html(s.billing_address.gstin || '')}</div>
			`);
		} else {
			$("#new-wiz-billing-body").html(`
				<div class="new-wiz-addr-placeholder" style="color:#94a3b8;font-size:12px;font-style:italic;">No billing address selected. Click "Change" to select.</div>
			`);
		}

		// Shipping
		if (s.shipping_address) {
			$("#new-wiz-shipping-body").html(`
				<div class="new-wiz-addr-name">${frappe.utils.escape_html(s.shipping_address.title || s.shipping_address.name)}</div>
				<div class="new-wiz-addr-lines">${me._formatAddressDisplay(s.shipping_address.display || '')}</div>
				<div class="new-wiz-addr-gstin">GSTIN ${frappe.utils.escape_html(s.shipping_address.gstin || '')}</div>
			`);
		} else {
			$("#new-wiz-shipping-body").html(`
				<div class="new-wiz-addr-placeholder" style="color:#94a3b8;font-size:12px;font-style:italic;">No shipping address selected. Click "Change" to select.</div>
			`);
		}

		// Company
		if (s.company_address) {
			$("#new-wiz-company-body").html(`
				<div class="new-wiz-addr-name">${frappe.utils.escape_html(s.company_address.title || s.company_address.name)}</div>
				<div class="new-wiz-addr-lines">${me._formatAddressDisplay(s.company_address.display || '')}</div>
				<div class="new-wiz-addr-gstin">GSTIN ${frappe.utils.escape_html(s.company_address.gstin || '36AAAFCN6412K1Z2')}</div>
			`);
		}
	}

	async openAddressPickerModal(slotKey) {
		const me = this;
		const isCompany = slotKey === "company";
		const isShipping = slotKey === "shipping";
		const slotTitle = isCompany ? "Company" : (isShipping ? "Shipping" : "Billing");

		if (isCompany && (!me.wizardState.company_addresses || !me.wizardState.company_addresses.length)) {
			const comp = me.wizardState.company || frappe.defaults.get_default("Company") || "";
			if (comp) {
				try {
					const res = await frappe.call({
						method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.get_company_quote_details",
						args: { company: comp }
					});
					if (res && res.message && res.message.company_addresses) {
						me.wizardState.company_addresses = res.message.company_addresses;
					}
				} catch (e) {
					console.error("Failed to load company addresses:", e);
				}
			}
		}

		let addrs = isCompany
			? (me.wizardState.company_addresses || [])
			: (me.wizardState.customer_addresses || []);

		if (isCompany && (!addrs || !addrs.length) && me.wizardState.company_address) {
			addrs = [me.wizardState.company_address];
		}

		const currentName = me.wizardState[`${slotKey}_address`]?.name || "";

		const rows = addrs.length
			? addrs.map((a, i) => `
				<div class="new-wiz-addr-pick-row ${a.name === currentName ? 'active' : ''}" data-addr-pick="${i}" style="display:flex;align-items:flex-start;gap:12px;padding:12px 14px;border:1.5px solid ${a.name === currentName ? '#2563eb' : '#e2e8f0'};border-radius:10px;cursor:pointer;margin-bottom:8px;background:${a.name === currentName ? '#f8faff' : '#fff'};">
					<div style="flex:1;">
						<div style="font-weight:700;font-size:13px;color:#0f172a;">${frappe.utils.escape_html(a.title || a.name)} ${a.is_primary ? '<span style="font-size:10px;color:#059669;font-weight:700;">• PRIMARY</span>' : ''}</div>
						<div style="font-size:12px;color:#64748b;margin-top:2px;line-height:1.4;">${me._formatAddressDisplay(a.display)}</div>
						<div style="font-size:11px;color:#94a3b8;margin-top:2px;">GSTIN: ${frappe.utils.escape_html(a.gstin || '—')}</div>
					</div>
					<button type="button" class="new-wiz-btn-primary" style="padding:4px 12px;font-size:11px;">Select</button>
				</div>
			`).join("")
			: `<div style="text-align:center;padding:24px;color:#94a3b8;font-size:13px;">No other addresses found for this ${isCompany ? 'company' : 'customer'}.</div>`;

		const $modal = $(`
			<div id="new-wiz-addr-overlay" style="position:fixed;inset:0;background:rgba(15,23,42,0.45);z-index:9000;display:flex;align-items:center;justify-content:center;padding:20px;">
				<div style="background:#fff;border-radius:14px;width:100%;max-width:500px;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 20px 48px rgba(0,0,0,0.2);">
					<div style="padding:16px 20px;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;">
						<div style="font-size:15px;font-weight:700;color:#0f172a;">Select ${slotTitle} Address</div>
						<button id="new-wiz-addr-close" style="background:none;border:none;font-size:18px;color:#94a3b8;cursor:pointer;">&times;</button>
					</div>
					<div style="flex:1;overflow-y:auto;padding:16px 20px;">${rows}</div>
					<div style="padding:12px 20px;border-top:1px solid #e2e8f0;display:flex;justify-content:flex-end;background:#f8fafc;">
						<button id="new-wiz-addr-cancel" class="new-wiz-btn-back">Cancel</button>
					</div>
				</div>
			</div>
		`);

		$("body").append($modal);

		$modal.on("click", "#new-wiz-addr-close, #new-wiz-addr-cancel", () => $modal.remove());
		$modal.on("click", "[data-addr-pick]", function () {
			const idx = parseInt($(this).data("addrPick"));
			const picked = addrs[idx];
			if (picked) {
				me.wizardState[`${slotKey}_address`] = picked;
				me.renderWizardAddresses();
				if (slotKey === "billing" || slotKey === "company") {
					me.autoSetTaxCategory();
					me.calcWizardTotals();
				}
				me.updateSidebarCards();
			}
			$modal.remove();
		});
	}

	renderWizardItemsList() {
		const me = this;
		const $list = $("#new-wiz-items-list");
		$list.empty();

		const fmt = n => "₹" + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
		const items = me.wizardState.items || [];

		if (!items.length) {
			$list.html(`
				<div class="new-wiz-items-empty" style="text-align:center;padding:48px 20px;border:2px dashed #cbd5e1;border-radius:12px;background:#f8fafc;margin-bottom:16px;">
					<div style="font-size:32px;margin-bottom:8px;">📦</div>
					<div style="font-size:14px;font-weight:700;color:#0f172a;margin-bottom:4px;">No items added yet</div>
					<div style="font-size:12px;color:#64748b;margin-bottom:14px;">Add items to this quotation manually by searching the catalogue or typing custom lines.</div>
					<button type="button" class="new-wiz-btn-primary" id="new-wiz-empty-add-btn" style="padding:7px 18px;font-size:12.5px;border-radius:6px;cursor:pointer;">+ Add Item</button>
				</div>
			`);
			$list.find("#new-wiz-empty-add-btn").off("click").on("click", () => {
				const opp = me.wizardState && (me.wizardState.opportunity || (me.wizardState.doc && me.wizardState.doc.opportunity));
				const oppName = (typeof opp === "object" && opp) ? (opp.name || "") : (opp || "");
				if (oppName) {
					me.openOpportunityItemPicker(oppName, me.wizardState.items, (pickedItems) => {
						if (!pickedItems || !pickedItems.length) return;
						pickedItems.forEach(pi => {
							pi.idx = me.wizardState.items.length + 1;
							me.wizardState.items.push(pi);
						});
						me.renderItemsStep();
						me.calcWizardTotals();
						me.updateSidebarCards();
						frappe.show_alert({
							message: __("{0} item(s) added from Opportunity {1}.", [pickedItems.length, oppName]),
							indicator: "green"
						});
					});
					return;
				}
				me.openPicker("New");
			});
			return;
		}

		items.forEach((it, idx) => {
			const q = flt(it.qty) || 1;
			const r = flt(it.rate) || 0;
			const disc = flt(it.discount_percentage) || 0;
			const br = flt(it.buying_rate) || 0;
			const orc = it.orc ? (flt(it.orc_amount) || 0) : 0;

			const sellAmt = q * r * (1 - disc / 100);
			const buyAmt = q * br;
			const orcAmt = q * orc;
			const margin = sellAmt - buyAmt - orcAmt;

			const $card = $(`
				<div class="new-wiz-item-card" data-it-idx="${idx}">
					<div class="new-wiz-item-header-row">
						<div class="new-wiz-item-num">${idx + 1}</div>
						<div class="new-wiz-item-main">
							<div class="new-wiz-item-name">${frappe.utils.escape_html(it.item_name || it.item_code)}</div>
							<div class="new-wiz-item-meta-tags">
								<span>${frappe.utils.escape_html(it.brand || 'Others')}</span>
								<span>·</span>
								<span>${frappe.utils.escape_html(it.opportunity_type || 'New')}</span>
								<span>·</span>
								<span>${frappe.utils.escape_html(it.uom || 'Nos')}</span>
								${it.supplier_quotation ? `<span>·</span><span class="new-wiz-item-pill sq">SQ: ${frappe.utils.escape_html(it.supplier_quotation)}</span>` : ''}
								${it.orc_id ? `<span>·</span><span class="new-wiz-item-pill orc">ORC: ${frappe.utils.escape_html(it.orc_id)}</span>` : ''}
							</div>
						</div>
						<div class="new-wiz-item-actions-row">
							<div class="new-wiz-item-action-icon" data-open-desc="${idx}" title="Item description & specifications">
								<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
							</div>
							<div class="new-wiz-item-action-icon" data-edit-item="${idx}" title="Edit item details">
								<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
							</div>
							<div class="new-wiz-item-action-icon" data-del-item="${idx}" title="Remove item">
								<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
							</div>
						</div>
					</div>
					<div class="new-wiz-item-stats-grid">
						<div class="new-wiz-stat-cell">
							<div class="lbl">QTY</div>
							<div class="val">${q}</div>
						</div>
						<div class="new-wiz-stat-cell">
							<div class="lbl">RATE</div>
							<div class="val">${fmt(r)}</div>
						</div>
						<div class="new-wiz-stat-cell">
							<div class="lbl">DISC %</div>
							<div class="val">
								<input type="number" class="new-wiz-item-disc-input" data-idx="${idx}" min="0" max="100" step="any" value="${disc}" style="width:58px;height:24px;padding:2px 4px;font-size:12px;font-weight:600;border:1px solid #cbd5e1;border-radius:4px;text-align:right;background:#fff;" />%
							</div>
						</div>
						<div class="new-wiz-stat-cell sell">
							<div class="lbl">SELL AMT</div>
							<div class="val">${fmt(sellAmt)}</div>
						</div>
						<div class="new-wiz-stat-cell">
							<div class="lbl">BUY AMT</div>
							<div class="val">${buyAmt > 0 ? fmt(buyAmt) : '—'}</div>
						</div>
						<div class="new-wiz-stat-cell margin">
							<div class="lbl">MARGIN</div>
							<div class="val" style="color:${margin >= 0 ? '#059669' : '#dc2626'};">${fmt(margin)}</div>
						</div>
					</div>
			`);
			$list.append($card);
		});

		$list.find("[data-open-desc]").off("click").on("click", function (e) {
			e.stopPropagation();
			const idx = parseInt($(this).data("openDesc"));
			me.openWizardItemDescriptionModal(idx);
		});

		$list.find("[data-edit-item]").off("click").on("click", function (e) {
			e.stopPropagation();
			const idx = parseInt($(this).data("editItem"));
			me.openCustomItemModal(idx);
		});

		$list.find("[data-del-item]").off("click").on("click", function (e) {
			e.stopPropagation();
			const idx = parseInt($(this).data("delItem"));
			me.wizardState.items.splice(idx, 1);
			me.renderWizardItemsList();
			me.calcWizardTotals();
			me.updateSidebarCards();
		});

		$list.find(".new-wiz-item-disc-input").off("input change").on("input change", function (e) {
			const idx = parseInt($(this).data("idx"), 10);
			if (isNaN(idx) || !items[idx]) return;
			const newDisc = flt($(this).val()) || 0;
			items[idx].discount_percentage = newDisc;
			const q = flt(items[idx].qty) || 1;
			const r = flt(items[idx].rate) || 0;
			const br = flt(items[idx].buying_rate) || 0;
			const orc = items[idx].orc ? (flt(items[idx].orc_amount) || 0) : 0;
			const sellAmt = q * r * (1 - newDisc / 100);
			const buyAmt = q * br;
			const margin = sellAmt - buyAmt - (q * orc);

			const $card = $(this).closest(".new-wiz-item-card");
			$card.find(".new-wiz-stat-cell.sell .val").text(fmt(sellAmt));
			$card.find(".new-wiz-stat-cell.margin .val").text(fmt(margin)).css("color", margin >= 0 ? "#059669" : "#dc2626");

			me.calcWizardTotals();
			me.updateSidebarCards();
		});
	}

	async selectWizardCustomer(customerDocname) {
		const me = this;
		if (!customerDocname) return;
		try {
			frappe.show_alert({ message: "Loading customer details…", indicator: "blue" });
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.get_customer_quote_context",
				args: { customer: customerDocname }
			});
			if (res && res.message) {
				const ctx = res.message;
				me.wizardState.customer_name = ctx.customer_name || customerDocname;
				me.wizardState.customer_docname = ctx.customer_docname || customerDocname;
				me.wizardState.customer_initials = ctx.customer_initials || "CU";
				me.wizardState.gst_category = ctx.gst_category || "Registered Regular";
				me.wizardState.tax_category = ctx.tax_category || "In-State";
				me.wizardState.tax_template = ctx.tax_template || "";
				me.wizardState.customer_contacts = ctx.customer_contacts || [];
				me.wizardState.contacts = ctx.contacts || [];
				me.wizardState.customer_addresses = ctx.customer_addresses || [];
				me.wizardState.billing_address = ctx.billing_address || null;
				me.wizardState.shipping_address = ctx.shipping_address || null;
				if (ctx.company) me.wizardState.company = ctx.company;
				if (ctx.company_address) me.wizardState.company_address = ctx.company_address;
				if (ctx.company_addresses && ctx.company_addresses.length) me.wizardState.company_addresses = ctx.company_addresses;

				// Repopulate opportunities dropdown
				const $oppSelect = $("#new-wiz-opp-select");
				$oppSelect.empty();
				$oppSelect.append('<option value="">— Direct Quotation / None —</option>');
				(ctx.opportunities || []).forEach(opp => {
					$oppSelect.append(`<option value="${frappe.utils.escape_html(opp.name)}">${frappe.utils.escape_html(opp.name)} - ${frappe.utils.escape_html(opp.title || '')}</option>`);
				});

				// Auto-set subject if blank
				if (!me.wizardState.subject) {
					me.wizardState.subject = `Quotation for ${me.wizardState.customer_name}`;
					$("#new-wiz-subject").val(me.wizardState.subject);
				}

				if (ctx.salesperson) {
					me.wizardState.salesperson = ctx.salesperson;
					me.wizardState.salesperson_docname = ctx.salesperson_docname || "";
					me.wizardState.sales_team = ctx.sales_team || (ctx.salesperson_docname ? [{ sales_person: ctx.salesperson_docname, sales_person_name: ctx.salesperson, allocated_percentage: 100 }] : []);
					$("#new-wiz-banner-sp").text(`Sales person: ${ctx.salesperson}`);
				} else {
					me.wizardState.salesperson = "";
					me.wizardState.salesperson_docname = "";
					me.wizardState.sales_team = [];
					$("#new-wiz-banner-sp").text("Sales person: —");
				}

				me.populateWizardDOM();
				me.autoSetTaxCategory();
				me.calcWizardTotals();
				me.updateSidebarCards();
				frappe.show_alert({ message: `Customer set to ${me.wizardState.customer_name}`, indicator: "green" });
			}
		} catch (e) {
			console.error("Select customer failed:", e);
			frappe.msgprint("Failed to load customer details.");
		}
	}

	brandColor(b) {
		const PAL = [["#fff1f2", "#c81e3a"], ["#e0f2fe", "#0369a1"], ["#eef2ff", "#3730a3"], ["#ecfdf5", "#047857"], ["#fff7ed", "#c2410c"], ["#fdf4ff", "#a21caf"], ["#f0fdfa", "#0f766e"]];
		if (!b) return ["#f1f3f9", "#4b5270"];
		let h = 0;
		for (let i = 0; i < b.length; i++) h = (h * 31 + b.charCodeAt(i)) % 997;
		return PAL[h % PAL.length];
	}

	async loadCatalog() {
		const me = this;
		if (me._catalog) return me._catalog;
		if (me._catalogPromise) return me._catalogPromise;
		me._catalogPromise = (async () => {
			try {
				const hasTenure = await frappe.model.with_doctype("Item").then(() => frappe.meta.has_field("Item", "tenure")).catch(() => false);
				const fields = ["name", "item_name", "item_group", "brand", "description", "stock_uom", "standard_rate"].concat(hasTenure ? ["tenure"] : []);
				const items = await frappe.db.get_list("Item", {
					fields,
					filters: { disabled: 0, is_sales_item: 1 },
					order_by: "item_name asc",
					limit: 2000
				});
				const prices = items.length ? await frappe.db.get_list("Item Price", {
					fields: ["item_code", "price_list_rate"],
					filters: { price_list: "standard_selling", item_code: ["in", items.map((i) => i.name)] },
					limit: 5000,
				}).catch(() => []) : [];
				const P = {};
				prices.forEach((p) => { P[p.item_code] = p.price_list_rate; });
				me._catalog = items.map((i) => ({
					...i,
					tenure: i.tenure || "",
					rate: P[i.name] !== undefined ? P[i.name] : (i.standard_rate || 0)
				}));
				return me._catalog;
			} catch (e) {
				console.error("loadCatalog error:", e);
				const res = await frappe.call({
					method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.search_items_v3",
					args: { query: "" }
				});
				const items = (res && res.message) || [];
				me._catalog = items.map((i) => ({
					...i,
					tenure: i.tenure || "",
					rate: i.standard_rate || 0
				}));
				return me._catalog;
			}
		})();
		return me._catalogPromise;
	}

	/* ==========================================================================
	   Item Catalogue Picker Dialog (ported from opp_list_v3.js)
	   ========================================================================== */
	async openPicker(type = "New", replaceIdx = null, opts = {}, onSelect = null) {
		const me = this;
		const esc = frappe.utils.escape_html;
		$(".olv3-ov").remove();
		const T = ["#e8edff", "#2f4de0", "+", "Pick from the item list. Brand and standard price are filled in."];
		const $ov = $(`
			<div class="olv3-ov">
				<div class="olv3-dlg olv3-pk" style="--pk:${T[1]};--pkbg:${T[0]}" role="dialog" aria-label="Add new item">
					<div class="hd" style="background:${T[0]}">
						<span class="ico" style="color:${T[1]};font-weight:800;font-size:16px">${T[2]}</span>
						<div style="flex-grow:1">
							<div class="ttl" style="color:${T[1]}">${Number.isFinite(replaceIdx) ? "Replace with new catalogue item" : "Add new item"}</div>
							<div style="font-size:13px;color:#5b6180;margin-top:2px">${T[3]}</div>
						</div>
						<button type="button" class="x" data-act="close" aria-label="Close">×</button>
					</div>
					<div class="bd"><div class="olv3-loading" style="padding:40px;text-align:center;color:#64748b;">Loading items…</div></div>
					<div class="ft">
						<span class="cnt">Tick one or more items</span>
						<span style="display:flex;gap:10px;align-items:center;">
							<button type="button" class="c" data-act="close">Cancel</button>
							<button type="button" class="s" data-act="add" disabled>${Number.isFinite(replaceIdx) ? "Update item" : "Add items"}</button>
						</span>
					</div>
				</div>
			</div>
		`).appendTo("body");

		const close = () => { $ov.remove(); $(document).off("keydown.olv3pk"); };
		$(document).on("keydown.olv3pk", (e) => { if (e.key === "Escape") close(); });
		$ov.on("mousedown", (e) => { if (e.target === $ov[0]) close(); });
		$ov.on("click", '[data-act="close"]', close);

		const cat = await me.loadCatalog();
		const picked = {};
		const st = { q: opts.q || "", group: opts.group || "All", brand: opts.brand || "All", tenure: opts.tenure || "All" };
		const uniq = (k) => {
			const s = new Set(cat.map((c) => c[k]).filter(Boolean));
			if (k === "item_group" && st.group && st.group !== "All") s.add(st.group);
			return ["All"].concat([...s].sort());
		};
		const optsHtml = (arr, v) => arr.map((o) => `<option ${o === v ? "selected" : ""}>${esc(o)}</option>`).join("");
		const tenStyle = (t) => /perpetual/i.test(t) ? "background:#f1f3f9;color:#4b5270" : /month/i.test(t) ? "background:#e6f6f4;color:#0f766e" : "background:#f3e8ff;color:#6d28d9";

		$ov.find(".bd").html(`
			<div class="flt">
				<label>SEARCH<input data-f="q" placeholder="Item code or name" value="${esc(st.q)}"></label>
				<label>ITEM GROUP<select data-f="group">${optsHtml(uniq("item_group"), st.group)}</select></label>
				<label>BRAND<select data-f="brand">${optsHtml(uniq("brand"), st.brand)}</select></label>
				<label>TENURE<select data-f="tenure">${optsHtml(uniq("tenure"), st.tenure)}</select></label>
			</div>
			<div class="res">
				<span class="rc"></span>
				<div style="display:flex;align-items:center;gap:12px;">
					<button type="button" data-act="custom-line" style="color:#0f766e;font-weight:700;font-size:12px;cursor:pointer;background:none;border:none;padding:0;">+ Custom line</button>
					<button type="button" data-act="reset">Reset filters</button>
				</div>
			</div>
			<div class="tbl">
				<div class="th"><span></span><span>ITEM</span><span>ITEM GROUP</span><span>BRAND</span><span>TENURE</span><span style="text-align:right">PRICE</span></div>
				<div class="rows"></div>
			</div>
		`);

		const formatPrice = (v) => "₹" + Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

		const draw = () => {
			const q = st.q.toLowerCase();
			const list = cat.filter((c) => (!q || (c.name + " " + (c.item_name || "")).toLowerCase().includes(q))
				&& (st.group === "All" || c.item_group === st.group)
				&& (st.brand === "All" || c.brand === st.brand)
				&& (st.tenure === "All" || c.tenure === st.tenure)).slice(0, 200);
			$ov.find(".rows").html(list.length ? list.map((c) => {
				const bc = me.brandColor(c.brand);
				return `<button type="button" class="tr ${picked[c.name] ? "on" : ""}" data-code="${esc(c.name)}">
					<span class="ck">${picked[c.name] ? "✓" : ""}</span>
					<span style="min-width:0"><b>${esc(c.item_name || c.name)}</b><span class="code">${esc(c.name)}</span></span>
					<span style="font-size:12px;color:#2a3050">${esc(c.item_group || "")}</span>
					<span>${c.brand ? `<span class="bchip" style="background:${bc[0]};color:${bc[1]}"><i style="background:${bc[1]}"></i>${esc(c.brand)}</span>` : ""}</span>
					<span>${c.tenure ? `<span class="ten" style="${tenStyle(c.tenure)}">${esc(c.tenure)}</span>` : ""}</span>
					<b style="text-align:right;color:#1d2b86">${c.rate ? esc(formatPrice(c.rate)) : "—"}</b>
				</button>`;
			}).join("") : `<div class="empty">${st.group !== "All" ? `No items found under item group "${esc(st.group)}". You can reset filters or search.` : "No items match these filters."}</div>`);
			$ov.find(".rc").text(`${list.length} of ${cat.length} items`);
			$ov.find(".flt select").each((_, s) => $(s).toggleClass("act", $(s).val() !== "All"));
			const n = Object.keys(picked).filter((k) => picked[k]).length;
			$ov.find(".ft .cnt").text(n ? `${n} selected` : "Tick one or more items");
			$ov.find('[data-act="add"]').prop("disabled", !n).text(n ? (Number.isFinite(replaceIdx) ? "Update item" : `Add ${n} item${n > 1 ? "s" : ""}`) : (Number.isFinite(replaceIdx) ? "Update item" : "Add items"));
		};
		draw();

		$ov.on("input change", "[data-f]", (e) => { st[$(e.currentTarget).data("f")] = $(e.currentTarget).val(); draw(); });
		$ov.on("click", '[data-act="reset"]', () => {
			Object.assign(st, { q: "", group: "All", brand: "All", tenure: "All" });
			$ov.find('[data-f="q"]').val(""); $ov.find(".flt select").val("All");
			draw();
		});
		$ov.on("click", '[data-act="custom-line"]', () => {
			close();
			if (typeof onSelect === "function") {
				me.openCustomItemModal(null, (customItem) => {
					onSelect([customItem.item_code || customItem.item_name], [{
						name: customItem.item_code || customItem.item_name,
						item_code: customItem.item_code,
						item_name: customItem.item_name,
						description: customItem.description,
						brand: customItem.brand,
						rate: customItem.rate,
						buying_rate: customItem.buying_rate,
						stock_uom: customItem.uom,
						uom: customItem.uom
					}]);
				});
			} else {
				me.openCustomItemModal(null);
			}
		});
		$ov.on("click", ".tr", (e) => {
			const c = $(e.currentTarget).data("code");
			if (Number.isFinite(replaceIdx)) {
				Object.keys(picked).forEach((k) => delete picked[k]);
				picked[c] = true;
			} else {
				picked[c] = !picked[c];
			}
			draw();
		});
		$ov.on("click", '[data-act="add"]', () => {
			const codes = Object.keys(picked).filter((k) => picked[k]);
			if (!codes.length) return;

			if (typeof onSelect === "function") {
				close();
				onSelect(codes, cat);
				return;
			}

			codes.forEach((code) => {
				const c = cat.find((x) => x.name === code);
				if (!c) return;
				const rate = Number(c.rate) || 0;
				const buyRate = Math.round(rate * 0.8);
				const itemObj = {
					idx: me.wizardState.items.length + 1,
					row_name: "",
					item_code: c.name,
					item_name: c.item_name || c.name,
					description: c.description || c.item_name || c.name,
					brand: c.brand || "Others",
					item_group: c.item_group || "",
					opportunity_type: "New",
					qty: 1,
					uom: c.stock_uom || "Nos",
					rate: rate,
					buying_rate: buyRate,
					orc: false,
					orc_amount: 0,
					orc_id: "",
					supplier_quotation: "",
					discount_percentage: 0
				};
				if (Number.isFinite(replaceIdx)) {
					itemObj.idx = replaceIdx + 1;
					me.wizardState.items[replaceIdx] = itemObj;
				} else {
					me.wizardState.items.push(itemObj);
				}
			});

			close();
			me.renderWizardItemsList();
			me.calcWizardTotals();
			me.updateSidebarCards();
			frappe.show_alert({ message: `Added ${codes.length} item(s) to quotation`, indicator: "green" });
		});
	}

	openCustomItemModal(editIdx = null, onCustomSave = null) {
		const me = this;
		$("#new-wiz-item-modal-overlay").remove();

		const isEdit = editIdx !== null && editIdx !== undefined;
		const it = isEdit ? (me.wizardState.items[editIdx] || {}) : {};

		const currentItemCode = it.item_code || "";
		const currentItemName = it.item_name || "";
		const currentBrand = it.brand || "Others";
		const currentOppType = it.opportunity_type || "New";
		const currentUom = it.uom || "Nos";
		const currentQty = it.qty !== undefined ? it.qty : 1;
		const currentRate = it.rate !== undefined ? it.rate : 0;
		const currentDisc = it.discount_percentage !== undefined ? it.discount_percentage : 0;
		const currentBuyRate = it.buying_rate !== undefined ? it.buying_rate : 0;
		const currentOrc = Boolean(it.orc);
		const currentOrcAmt = it.orc_amount || 0;
		const currentOrcId = it.orc_id || "";
		const currentDesc = it.description || ""; // keep rich text (tables, lists…)

		const brands = ["Others", "Cisco", "Fortinet", "Microsoft", "Dell", "HP", "Sophos", "Palo Alto", "Check Point", "SonicWall", "Juniper", "Ruckus", "Aruba"];
		if (currentBrand && !brands.includes(currentBrand)) {
			brands.push(currentBrand);
		}

		const uoms = ["Nos", "Set", "Unit", "Year", "Month", "Hours", "License", "Box", "Meter"];
		if (currentUom && !uoms.includes(currentUom)) {
			uoms.push(currentUom);
		}

		const $overlay = $(`
			<div id="new-wiz-item-modal-overlay" style="position:fixed;inset:0;background:rgba(15,23,42,0.5);z-index:9000;display:flex;align-items:center;justify-content:center;padding:20px;">
				<div style="background:#fff;border-radius:16px;width:100%;max-width:640px;max-height:90vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.22);overflow:hidden;">
					<!-- Header -->
					<div style="padding:16px 22px 14px;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;background:#fff;">
						<div>
							<div style="font-size:16px;font-weight:700;color:#0f172a;display:flex;align-items:center;gap:8px;">
								<span style="color:#2563eb;">📦</span> ${isEdit ? "Edit Quotation Item" : "Add Custom Line Item"}
							</div>
							<div style="font-size:12px;color:#64748b;margin-top:2px;">
								${isEdit ? `Editing line ${editIdx + 1}` : "Enter custom item details and specifications manually"}
							</div>
						</div>
						<button id="new-wiz-item-modal-close" style="width:30px;height:30px;border-radius:50%;border:1px solid #e2e8f0;background:transparent;color:#94a3b8;cursor:pointer;font-size:16px;display:flex;align-items:center;justify-content:center;">&times;</button>
					</div>

					<!-- Body -->
					<div style="padding:18px 22px;flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:14px;">
						<!-- Item Name & Code -->
						<div style="display:grid;grid-template-columns:1.6fr 1fr;gap:12px;">
							<div>
								<label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.03em;display:block;margin-bottom:5px;">
									Item Name <span style="color:#ef4444;">*</span>
								</label>
								<input type="text" id="new-wiz-im-name" value="${frappe.utils.escape_html(currentItemName)}" placeholder="e.g. FortiGate 60F Firewall" style="width:100%;height:36px;padding:0 12px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;box-sizing:border-box;" />
							</div>
							<div>
								<label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.03em;display:block;margin-bottom:5px;">
									Item Code
								</label>
								<input type="text" id="new-wiz-im-code" value="${frappe.utils.escape_html(currentItemCode)}" placeholder="e.g. FG-60F" style="width:100%;height:36px;padding:0 12px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;box-sizing:border-box;" />
							</div>
						</div>

						<!-- Brand, Opp Type & UOM -->
						<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;">
							<div>
								<label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.03em;display:block;margin-bottom:5px;">Brand</label>
								<select id="new-wiz-im-brand" style="width:100%;height:36px;padding:0 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:12.5px;box-sizing:border-box;background:#fff;">
									${brands.map(b => `<option value="${frappe.utils.escape_html(b)}" ${b === currentBrand ? 'selected' : ''}>${frappe.utils.escape_html(b)}</option>`).join('')}
								</select>
							</div>
							<div>
								<label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.03em;display:block;margin-bottom:5px;">Type</label>
								<select id="new-wiz-im-opp-type" style="width:100%;height:36px;padding:0 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:12.5px;box-sizing:border-box;background:#fff;">
									<option value="New" ${currentOppType === 'New' ? 'selected' : ''}>New</option>
									<option value="Renewal" ${currentOppType === 'Renewal' ? 'selected' : ''}>Renewal</option>
									<option value="Upsell" ${currentOppType === 'Upsell' ? 'selected' : ''}>Upsell</option>
								</select>
							</div>
							<div>
								<label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.03em;display:block;margin-bottom:5px;">UOM</label>
								<select id="new-wiz-im-uom" style="width:100%;height:36px;padding:0 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:12.5px;box-sizing:border-box;background:#fff;">
									${uoms.map(u => `<option value="${frappe.utils.escape_html(u)}" ${u === currentUom ? 'selected' : ''}>${frappe.utils.escape_html(u)}</option>`).join('')}
								</select>
							</div>
						</div>

						<!-- Qty, Selling Rate, Disc % & Buying Rate -->
						<div style="display:grid;grid-template-columns:1fr 1.2fr 1fr 1.2fr;gap:10px;">
							<div>
								<label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.03em;display:block;margin-bottom:5px;">
									Qty <span style="color:#ef4444;">*</span>
								</label>
								<input type="number" id="new-wiz-im-qty" value="${currentQty}" min="1" step="1" style="width:100%;height:36px;padding:0 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;box-sizing:border-box;" />
							</div>
							<div>
								<label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.03em;display:block;margin-bottom:5px;">
									Selling Rate (₹) <span style="color:#ef4444;">*</span>
								</label>
								<input type="number" id="new-wiz-im-rate" value="${currentRate}" min="0" step="0.01" style="width:100%;height:36px;padding:0 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;box-sizing:border-box;font-weight:600;color:#0f172a;" />
							</div>
							<div>
								<label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.03em;display:block;margin-bottom:5px;">
									Disc (%)
								</label>
								<input type="number" id="new-wiz-im-disc" value="${currentDisc}" min="0" max="100" step="any" placeholder="0" style="width:100%;height:36px;padding:0 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;box-sizing:border-box;font-weight:600;color:#0f172a;" />
							</div>
							<div>
								<label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.03em;display:block;margin-bottom:5px;">
									Buying Rate (₹)
								</label>
								<input type="number" id="new-wiz-im-buy-rate" value="${currentBuyRate}" min="0" step="0.01" style="width:100%;height:36px;padding:0 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;box-sizing:border-box;" />
							</div>
						</div>

						<!-- ORC Fields -->
						<div style="padding:10px 14px;background:#f8fafc;border-radius:8px;border:1px solid #e2e8f0;display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
							<label style="display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;color:#0f172a;cursor:pointer;">
								<input type="checkbox" id="new-wiz-im-orc-check" ${currentOrc ? 'checked' : ''} style="cursor:pointer;width:15px;height:15px;" />
								ORC Applicable
							</label>
							<div id="new-wiz-im-orc-amount-wrap" style="display:${currentOrc ? 'flex' : 'none'};align-items:center;gap:8px;">
								<span style="font-size:11.5px;color:#64748b;font-weight:600;">ORC Amt (₹):</span>
								<input type="number" id="new-wiz-im-orc-amount" value="${currentOrcAmt}" min="0" step="0.01" style="width:100px;height:30px;padding:0 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;box-sizing:border-box;" />
								<input type="text" id="new-wiz-im-orc-id" value="${frappe.utils.escape_html(currentOrcId)}" placeholder="ORC ID (optional)" style="width:120px;height:30px;padding:0 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;box-sizing:border-box;" />
							</div>
						</div>

						<!-- Description -->
						<div>
							<label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.03em;display:block;margin-bottom:5px;">Description</label>
							<div class="rm-rte rm-rte-sm"><div id="new-wiz-im-desc"></div></div>
						</div>

						<!-- Live Totals Strip -->
						<div id="new-wiz-im-preview-strip" style="padding:10px 14px;background:#eff6ff;border-radius:8px;border:1px solid #bfdbfe;display:flex;align-items:center;justify-content:space-between;font-size:12px;">
							<div>Selling: <b id="new-wiz-im-prev-sell">₹0.00</b></div>
							<div>Cost: <b id="new-wiz-im-prev-buy">₹0.00</b></div>
							<div>Margin: <b id="new-wiz-im-prev-margin" style="color:#10b981;">₹0.00</b></div>
						</div>
					</div>

					<!-- Footer -->
					<div style="padding:14px 22px;border-top:1px solid #e2e8f0;background:#f8fafc;display:flex;align-items:center;justify-content:flex-end;gap:10px;">
						<button type="button" id="new-wiz-im-modal-cancel" style="padding:8px 18px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;font-size:13px;cursor:pointer;color:#334155;">Cancel</button>
						<button type="button" id="new-wiz-im-modal-save" style="padding:8px 20px;border-radius:8px;border:none;background:#2563eb;color:#fff;font-size:13px;font-weight:700;cursor:pointer;">${isEdit ? "Update Item" : "Add Item"}</button>
					</div>
				</div>
			</div>
		`);

		$("body").append($overlay);

		const updateModalPreview = () => {
			const q = flt($overlay.find("#new-wiz-im-qty").val()) || 0;
			const r = flt($overlay.find("#new-wiz-im-rate").val()) || 0;
			const d = flt($overlay.find("#new-wiz-im-disc").val()) || 0;
			const br = flt($overlay.find("#new-wiz-im-buy-rate").val()) || 0;
			const hasOrc = $overlay.find("#new-wiz-im-orc-check").is(":checked");
			const orcAmt = hasOrc ? (flt($overlay.find("#new-wiz-im-orc-amount").val()) || 0) : 0;

			const sellTotal = q * r * (1 - d / 100);
			const buyTotal = q * br;
			const margin = sellTotal - buyTotal - (q * orcAmt);

			const fmt = n => "₹" + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
			$overlay.find("#new-wiz-im-prev-sell").text(fmt(sellTotal));
			$overlay.find("#new-wiz-im-prev-buy").text(fmt(buyTotal));
			$overlay.find("#new-wiz-im-prev-margin").text(fmt(margin)).css("color", margin >= 0 ? "#10b981" : "#ef4444");
		};

		updateModalPreview();

		const imDescEditor = rmMountDescEditor($overlay.find("#new-wiz-im-desc"), currentDesc, {
			placeholder: "Item specifications or description printed on quotation PDF…",
		});

		$overlay.on("input change", "#new-wiz-im-qty, #new-wiz-im-rate, #new-wiz-im-disc, #new-wiz-im-buy-rate, #new-wiz-im-orc-check, #new-wiz-im-orc-amount", updateModalPreview);

		$overlay.on("change", "#new-wiz-im-orc-check", function () {
			const checked = $(this).is(":checked");
			$overlay.find("#new-wiz-im-orc-amount-wrap").css("display", checked ? "flex" : "none");
			updateModalPreview();
		});

		$overlay.on("click", "#new-wiz-im-modal-save", function () {
			const name = $overlay.find("#new-wiz-im-name").val().trim();
			const code = $overlay.find("#new-wiz-im-code").val().trim() || name;
			const qty = flt($overlay.find("#new-wiz-im-qty").val()) || 1;
			const rate = flt($overlay.find("#new-wiz-im-rate").val()) || 0;
			const disc = flt($overlay.find("#new-wiz-im-disc").val()) || 0;
			const buyRate = flt($overlay.find("#new-wiz-im-buy-rate").val()) || 0;
			const brand = $overlay.find("#new-wiz-im-brand").val() || "Others";
			const oppType = $overlay.find("#new-wiz-im-opp-type").val() || "New";
			const uom = $overlay.find("#new-wiz-im-uom").val() || "Nos";
			const hasOrc = $overlay.find("#new-wiz-im-orc-check").is(":checked");
			const orcAmt = hasOrc ? (flt($overlay.find("#new-wiz-im-orc-amount").val()) || 0) : 0;
			const orcId = hasOrc ? $overlay.find("#new-wiz-im-orc-id").val().trim() : "";
			const desc = imDescEditor.get();

			if (!name) {
				frappe.msgprint("Please enter an Item Name.");
				$overlay.find("#new-wiz-im-name").focus();
				return;
			}
			if (qty <= 0) {
				frappe.msgprint("Quantity must be greater than 0.");
				$overlay.find("#new-wiz-im-qty").focus();
				return;
			}

			const itemObj = {
				idx: isEdit ? (it.idx || editIdx + 1) : me.wizardState.items.length + 1,
				row_name: it.row_name || "",
				item_code: code,
				item_name: name,
				description: desc || name,
				brand: brand,
				opportunity_type: oppType,
				qty: qty,
				uom: uom,
				rate: rate,
				buying_rate: buyRate,
				orc: hasOrc,
				orc_amount: orcAmt,
				orc_id: orcId,
				supplier_quotation: it.supplier_quotation || "",
				discount_percentage: disc,
				_oppQty: it._oppQty,
				_oppRate: it._oppRate,
				_oppItemName: it._oppItemName,
				opportunity_item: it.opportunity_item || it.row_name || "",
			};

			if (typeof onCustomSave === "function") {
				onCustomSave(itemObj);
			} else if (isEdit) {
				me.wizardState.items[editIdx] = itemObj;
				me.renderWizardItemsList();
				me.calcWizardTotals();
				me.updateSidebarCards();
			} else {
				me.wizardState.items.push(itemObj);
				me.renderWizardItemsList();
				me.calcWizardTotals();
				me.updateSidebarCards();
			}

			frappe.show_alert({ message: `Item "${name}" ${isEdit ? 'updated' : 'added'} successfully.`, indicator: "green" });
			$overlay.remove();
		});

		$overlay.on("click", "#new-wiz-item-modal-close, #new-wiz-im-modal-cancel", () => $overlay.remove());
	}

	_payTermValues() {
		const me = this;
		const preset = me.wizardState.payment_preset || "adv100";
		const isCustom = preset === "custom";
		const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };

		let adv = 0, del = 0, after = 0;
		if (preset === "adv100") {
			adv = 100; del = 0; after = 0;
		} else if (preset === "del100") {
			adv = 0; del = 100; after = 0;
		} else if (preset === "split50") {
			adv = 50; del = 50; after = 0;
		} else {
			adv = num(me.wizardState.pay_adv, 0);
			del = num(me.wizardState.pay_del, 0);
			after = num(me.wizardState.pay_after, 0);
		}

		const delDays = num(me.wizardState.pay_del_days, (del > 0 && preset !== "adv100") ? (me.wizardState.pay_del_days !== undefined ? me.wizardState.pay_del_days : 7) : 0);
		const afterDays = num(me.wizardState.pay_after_days, 0);

		return {
			preset,
			isCustom,
			adv,
			del,
			after,
			advDays: 0,
			delDays,
			afterDays,
		};
	}

	_payNeedsApproval(v) {
		if (!v) return false;
		if (v.isCustom) return true;
		// 1. Advance 100%: Never requires approval
		if (Number(v.adv) === 100 && Number(v.del) === 0 && Number(v.after) === 0) {
			return false;
		}
		// 2. On Delivery 100%: delDays <= 15 no approval, > 15 requires approval
		if (Number(v.del) === 100 && Number(v.adv) === 0 && Number(v.after) === 0) {
			return Number(v.delDays || 0) > 15;
		}
		// 3. Advance 50% / On Delivery 50%: delDays <= 15 no approval, > 15 requires approval
		if (Number(v.adv) === 50 && Number(v.del) === 50 && Number(v.after) === 0) {
			return Number(v.delDays || 0) > 15;
		}
		// 4. Any after delivery portion, days > 15, or custom:
		if (Number(v.after || 0) > 0 || Number(v.afterDays || 0) > 0 || Number(v.delDays || 0) > 15) {
			return true;
		}
		return false;
	}

	renderWizardMilestones() {
		const me = this;
		const v = me._payTermValues();
		const isCustom = v.isCustom;
		const PCT_OPTS = [0, 25, 50, 75, 100];
		const DAY_OPTS = [0, 7, 15, 30, 45, 60];

		// Highlight active preset button
		$("#new-wiz-presets-grid .new-wiz-preset-btn").removeClass("active");
		$(`#new-wiz-presets-grid [data-preset="${v.preset}"]`).addClass("active");

		// 1. Visual Segmented Milestone Bar
		const $bar = $("#new-wiz-milestone-bar");
		$bar.empty();
		if (v.adv > 0) {
			$bar.append(`<div class="new-wiz-mbar-seg seg-blue" style="width:${v.adv}%;">Advance ${v.adv}%</div>`);
		}
		if (v.del > 0) {
			$bar.append(`<div class="new-wiz-mbar-seg seg-teal" style="width:${v.del}%;">On Delivery ${v.del}%</div>`);
		}
		if (v.after > 0) {
			$bar.append(`<div class="new-wiz-mbar-seg seg-orange" style="width:${v.after}%;">After Delivery ${v.after}%</div>`);
		}
		if (v.adv === 0 && v.del === 0 && v.after === 0) {
			$bar.append(`<div class="new-wiz-mbar-seg" style="width:100%;background:#f1f5f9;color:#64748b;font-weight:600;">Select or configure percentages below</div>`);
		}

		// 2. Payment Terms Grid (% and Days)
		const pctCell = (key, val) => isCustom
			? `<select class="new-wiz-pt-pct new-wiz-select" data-pt="${key}" style="height:32px;text-align:center;width:86px;padding:2px 8px;font-weight:600;font-size:12.5px;">
					${PCT_OPTS.map(o => `<option value="${o}" ${Number(val) === o ? "selected" : ""}>${o}%</option>`).join("")}
				</select>`
			: `<div style="font-weight:700;color:#0f172a;font-size:13px;">${val}%</div>`;

		const daysCell = (key, val, editable) => editable
			? `<select class="new-wiz-pt-days new-wiz-select" data-pt="${key}" style="height:32px;text-align:center;width:96px;padding:2px 8px;font-weight:600;font-size:12.5px;">
					${DAY_OPTS.map(o => `<option value="${o}" ${Number(val) === o ? "selected" : ""}>${o} days</option>`).join("")}
				</select>`
			: `<div style="color:#94a3b8;font-size:12.5px;font-weight:500;">${val || 0} days</div>`;

		const total = Math.round(v.adv + v.del + v.after);
		const totalOk = total === 100;

		const termCol = (pctHtml, daysHtml) => `
			<td style="padding:0;border-left:1px solid #e2e8f0;">
				<div style="padding:10px;border-bottom:1px solid #f1f5f9;display:flex;align-items:center;justify-content:center;">${pctHtml}</div>
				<div style="padding:10px;display:flex;align-items:center;justify-content:center;">${daysHtml}</div>
			</td>`;

		$("#new-wiz-pt-table-box").html(`
			<div style="font-size:12.5px;font-weight:700;color:#0f172a;margin-top:16px;margin-bottom:8px;text-transform:uppercase;letter-spacing:0.04em;">Payment Terms Distribution</div>
			<div style="border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,0.03);">
				<table style="width:100%;border-collapse:collapse;text-align:center;">
					<thead><tr style="background:#f8fafc;">
						<th style="padding:10px;width:74px;font-size:11px;font-weight:700;color:#64748b;border-right:1px solid #e2e8f0;text-transform:uppercase;">TYPE</th>
						<th style="padding:10px;font-size:12px;font-weight:700;color:#1e293b;border-left:1px solid #e2e8f0;">Advance</th>
						<th style="padding:10px;font-size:12px;font-weight:700;color:#1e293b;border-left:1px solid #e2e8f0;">On Delivery</th>
						<th style="padding:10px;font-size:12px;font-weight:700;color:#1e293b;border-left:1px solid #e2e8f0;">After Delivery</th>
					</tr></thead>
					<tbody><tr>
						<td style="padding:0;border-right:1px solid #e2e8f0;font-size:11px;font-weight:700;color:#64748b;background:#f8fafc;">
							<div style="padding:10px;border-bottom:1px solid #f1f5f9;">%</div>
							<div style="padding:10px;">Days</div>
						</td>
						${termCol(pctCell("adv", v.adv), daysCell("advDays", 0, false))}
						${termCol(pctCell("del", v.del), daysCell("delDays", v.delDays, v.del > 0))}
						${termCol(pctCell("after", v.after), daysCell("afterDays", v.afterDays, isCustom || v.after > 0))}
					</tr></tbody>
				</table>
			</div>
			<div style="display:flex;justify-content:flex-end;margin-top:8px;">
				<span id="new-wiz-milestone-total-pill" style="font-size:11.5px;font-weight:700;padding:3px 10px;border-radius:12px;border:1px solid ${totalOk ? "#a7f3d0" : "#fca5a5"};background:${totalOk ? "#ecfdf5" : "#fef2f2"};color:${totalOk ? "#059669" : "#dc2626"};">
					Total: ${total}%${totalOk ? " ✔" : " — must equal 100%"}
				</span>
			</div>
		`);

		// 3. Approval Warning Banner & Reason Box
		const needsApproval = me._payNeedsApproval(v);
		if (needsApproval) {
			$("#new-wiz-pt-approval-warning").slideDown(150);
			$("#new-wiz-custom-approval-box").slideDown(150);
		} else {
			$("#new-wiz-pt-approval-warning").slideUp(150);
			$("#new-wiz-custom-approval-box").slideUp(150);
		}

		// 4. Payment Schedule Milestones Table Rows
		const $tbody = $("#new-wiz-milestones-tbody");
		$tbody.empty();
		const grandTotal = (me.wizardState._computed && me.wizardState._computed.grandTotal) || 1485112.60;
		const fmt = n => "₹" + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

		const scheduleRows = [];
		if (v.adv > 0) {
			scheduleRows.push({
				name: "Advance",
				dot: "#2563eb",
				share: v.adv,
				due: "On order (0 credit days)",
				amt: (grandTotal * v.adv) / 100
			});
		}
		if (v.del > 0) {
			scheduleRows.push({
				name: `On Delivery${v.delDays ? ` (${v.delDays} days)` : ""}`,
				dot: "#059669",
				share: v.del,
				due: v.delDays === 0 ? "On delivery" : `${v.delDays} days credit after delivery`,
				amt: (grandTotal * v.del) / 100
			});
		}
		if (v.after > 0) {
			scheduleRows.push({
				name: `After Delivery (${v.afterDays} days)`,
				dot: "#d97706",
				share: v.after,
				due: `${v.delDays + v.afterDays} days after delivery`,
				amt: (grandTotal * v.after) / 100
			});
		}

		if (scheduleRows.length === 0) {
			$tbody.html(`<tr><td colspan="4" style="text-align:center;padding:16px;color:#94a3b8;font-size:12px;">Configure payment terms percentages above to generate milestones.</td></tr>`);
		} else {
			scheduleRows.forEach(row => {
				$tbody.append(`
					<tr>
						<td style="font-weight:600;color:#0f172a;vertical-align:middle;">
							<span class="new-wiz-milestone-dot" style="background:${row.dot};"></span>
							${frappe.utils.escape_html(row.name)}
						</td>
						<td style="text-align:center;font-weight:700;color:#1e40af;vertical-align:middle;">
							${row.share}%
						</td>
						<td style="color:#475569;font-size:12.5px;vertical-align:middle;">
							${frappe.utils.escape_html(row.due)}
						</td>
						<td style="text-align:right;font-weight:700;color:#0f172a;vertical-align:middle;">
							${fmt(row.amt)}
						</td>
					</tr>
				`);
			});
		}
	}

	renderWizardReviewSummary() {
		const me = this;
		const s = me.wizardState;
		const c = s._computed || me.calcWizardTotals();
		const fmt = n => "₹" + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

		const primaryContact = (s.contacts || []).find(x => x.is_primary) || (s.contacts || [])[0] || {};
		const totalQty = (s.items || []).reduce((sum, it) => sum + (flt(it.qty) || 1), 0);

		$("#new-wiz-review-summary").html(`
			<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;line-height:1.6;">
				<div>
					<div style="color:#64748b;font-size:11px;font-weight:700;text-transform:uppercase;">Customer & Opportunity</div>
					<div style="font-size:14px;font-weight:700;color:#0f172a;">${frappe.utils.escape_html(s.customer_name)}</div>
					<div style="font-size:12px;color:#2563eb;font-weight:600;">${frappe.utils.escape_html(s.opportunity)}</div>
				</div>
				<div>
					<div style="color:#64748b;font-size:11px;font-weight:700;text-transform:uppercase;">Primary Contact & Salesperson</div>
					<div style="font-size:13px;font-weight:600;color:#0f172a;">${frappe.utils.escape_html(primaryContact.full_name || '—')} (${frappe.utils.escape_html(primaryContact.email || '')})</div>
					<div style="font-size:12px;color:#64748b;">Sales person: ${frappe.utils.escape_html(s.salesperson || '—')}</div>
				</div>
				<div>
					<div style="color:#64748b;font-size:11px;font-weight:700;text-transform:uppercase;">Subject, Dates &amp; Delivery</div>
					<div style="font-size:13px;font-weight:600;color:#0f172a;">${frappe.utils.escape_html(s.subject)}</div>
					<div style="font-size:12px;color:#64748b;">Valid Till: <b>${frappe.utils.escape_html(s.valid_till)}</b> | Delivery: <b>${frappe.utils.escape_html(s.delivery_timelines || '—')}</b></div>
				</div>
				<div>
					<div style="color:#64748b;font-size:11px;font-weight:700;text-transform:uppercase;">Financial Totals</div>
					<div style="font-size:13px;color:#475569;">Items: <b>${s.items.length} (${totalQty} qty)</b> | Margin: <b style="color:#059669;">${c.marginPct.toFixed(1)}%</b></div>
					<div style="font-size:16px;font-weight:800;color:#1e40af;margin-top:2px;">Grand Total: ${fmt(c.grandTotal)}</div>
				</div>
			</div>
		`);
	}

	async submitNewQuotation(forceCreate = false, syncOpp = false) {
		const me = this;
		const s = me.wizardState;

		// Check opportunity item mismatch before creating quotation from opportunity (reference quote_list.js)
		if (s.opportunity && !forceCreate) {
			const mismatches = [];
			(s.items || []).forEach((it, i) => {
				if (it._oppQty === undefined && it._oppRate === undefined) return;
				const q = flt(it.qty) || 0;
				const r = flt(it.rate) || 0;
				const oQ = flt(it._oppQty) || 0;
				const oR = flt(it._oppRate) || 0;
				if (q !== oQ || r !== oR) {
					mismatches.push({
						name: it.item_name || it.item_code || `Item ${i + 1}`,
						qty: q,
						rate: r,
						oQty: oQ,
						oRate: oR
					});
				}
			});

			if (mismatches.length) {
				me._showItemMismatchPopup(
					mismatches,
					s.opportunity,
					() => {
						me.submitNewQuotation(true, false);
					},
					() => {
						me.submitNewQuotation(true, true);
					}
				);
				return;
			}
		}

		if (syncOpp && s.opportunity) {
			try {
				await frappe.call({
					method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.sync_wizard_items_to_opp",
					args: {
						opportunity: s.opportunity,
						items: JSON.stringify(s.items || [])
					}
				});
				frappe.show_alert({
					message: __("Opportunity {0} updated with Quotation rates!", [s.opportunity]),
					indicator: "blue"
				});
			} catch (e) {
				console.error("Failed to sync Opportunity rates:", e);
			}
		}

		const c = s._computed || me.calcWizardTotals();

		const v = me._payTermValues();
		const needsApproval = me._payNeedsApproval(v);
		const reason = ($("#new-wiz-custom-reason").val() || me.wizardState.custom_reason || "").trim();

		const customPaymentTerms = [
			{ type: "Percentage", advance: String(v.adv), on_delivery: String(v.del), after_delivery: String(v.after) },
			{ type: "Days", advance: "0", on_delivery: String(v.delDays || 0), after_delivery: String(v.afterDays || 0) },
		];

		const payload = {
			opportunity: s.opportunity,
			company: s.company || (s.company_address && (s.company_address.title || s.company_address.name)) || frappe.defaults.get_default("Company") || "",
			customer: s.customer_docname || s.customer_name,
			customer_name: s.customer_name,
			salesperson: s.salesperson || "",
			salesperson_docname: s.salesperson_docname || "",
			sales_team: s.sales_team || [],
			subject: s.subject || $("#new-wiz-subject").val(),
			title: s.subject || $("#new-wiz-subject").val(),
			transaction_date: s.quotation_date || $("#new-wiz-date").val(),
			valid_till: s.valid_till || $("#new-wiz-valid-till").val(),
			delivery_timelines: s.delivery_timelines || $("#new-wiz-delivery-timelines").val() || "",
			customer_note: s.customer_note || $("#new-wiz-customer-note").val() || "",
			billing_address: s.billing_address ? s.billing_address.name : "",
			shipping_address: s.shipping_address ? s.shipping_address.name : "",
			company_address: s.company_address ? s.company_address.name : "",
			contact_person: (s.contacts.find(x => x.is_primary) || s.contacts[0] || {}).docname || "",
			contact_email: (s.contacts.find(x => x.is_primary) || s.contacts[0] || {}).email || "",
			contact_mobile: (s.contacts.find(x => x.is_primary) || s.contacts[0] || {}).phone || "",
			contacts: s.contacts,
			items: s.items,
			discount_amount: flt(s.discount_amount),
			apply_discount_on: s.discount_apply_on || "Net total",
			gst_category: (s.billing_address && s.billing_address.gst_category) || (me._isZeroTaxCategory(s.tax_category) ? s.tax_category : "") || s.gst_category || "",
			tax_category: me._isZeroTaxCategory(s.tax_category) ? "" : (s.tax_category || ""),
			tax_template: me._isZeroTaxCategory(s.tax_category) ? "" : (s.tax_template || ""),
			payment_preset: s.payment_preset,
			pay_terms: v,
			custom_payment_terms: customPaymentTerms,
			needs_payment_approval: needsApproval,
			custom_payment_reason: reason,
			tc_template: s.tc_template || $("#new-wiz-tc-select").val(),
			terms: s.terms || $("#new-wiz-tc-text").val(),
		};

		try {
			frappe.ui.form.is_saving = true;
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.create_new_quotation",
				args: { data: JSON.stringify(payload) }
			});
			if (res && res.message && res.message.name) {
				frappe.show_alert({ message: `Quotation ${res.message.name} created successfully!`, indicator: "green" });
				frappe.set_route("quote-list-v3", res.message.name);
			}
		} catch (e) {
			console.error("Failed to create quotation:", e);
		} finally {
			frappe.ui.form.is_saving = false;
		}
	}

	/* ==========================================================================
	   Payment Terms Section & Inline Editor (ported from quote_list.js)
	   ========================================================================== */
	_payComboConfig() {
		return {
			adv100: { adv: 100, del: 0, after: 0, permission: false, label: "Advance 100%" },
			del100: { adv: 0, del: 100, after: 0, permission: false, label: "On Delivery 100%" },
			adv50del50: { adv: 50, del: 50, after: 0, permission: false, label: "Advance 50% / On Delivery 50%" },
			custom: { adv: 0, del: 0, after: 0, permission: false, custom: true, label: "Custom (enter manually)" },
		};
	}

	_detailPayTermValues(doc) {
		const combos = this._payComboConfig();
		const cfg = combos[this._detailPayCombo] || combos.custom;
		const isCustom = !!cfg.custom;
		const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
		return {
			isCustom,
			adv: isCustom ? num(this._detailCustAdv) : num(cfg.adv),
			del: isCustom ? num(this._detailCustDel) : num(cfg.del),
			after: isCustom ? num(this._detailCustAfter) : num(cfg.after),
			advDays: 0,
			delDays: num(this._detailDelDays, (this._detailCustDel > 0 && this._detailCustAdv > 0 && !this._detailDelDays) ? 7 : 0),
			afterDays: num(this._detailPayDays, 0),
		};
	}

	_checkMilestonesNeedApproval(milestones, combo) {
		if (combo === "adv100") return false;
		if (combo === "del100") return false;

		let adv = 0, del = 0, after = 0, delDays = 0, afterDays = 0;
		if (Array.isArray(milestones) && milestones.length) {
			milestones.forEach((m, idx) => {
				const p = flt(m.pct);
				const d = cint(m.days !== undefined ? m.days : (m.due || 0));
				const lbl = String(m.label || "").toLowerCase();
				if (idx === 0 || lbl.includes("advance")) {
					adv += p;
				} else if (idx === 1 || lbl.includes("delivery")) {
					del += p;
					if (!delDays) delDays = d;
				} else {
					after += p;
					if (!afterDays) afterDays = d;
				}
			});
		} else {
			adv = flt(this._detailCustAdv);
			del = flt(this._detailCustDel);
			after = flt(this._detailCustAfter);
			delDays = cint(this._detailDelDays);
			afterDays = cint(this._detailPayDays);
		}

		// 1. Advance 100%: Never requires approval
		if (adv === 100) return false;

		// 2. On Delivery 100%: Standard delivery (<=15d) does not require approval
		if (del === 100 && delDays <= 15) return false;

		// 3. Advance 50% / Delivery 50%: Only requires approval if delivery days > 15
		if (adv === 50 && del === 50 && after === 0) {
			return delDays > 15;
		}

		// 4. Custom terms: If credit held after delivery or days > 15, approval required
		if (after > 0 || delDays > 15 || afterDays > 0 || (adv < 100 && adv !== 50)) {
			return true;
		}

		return false;
	}

	_detailPayNeedsApproval(v) {
		if (!v) return false;
		if (v.isCustom) return true;
		if (Number(v.adv) === 50 && Number(v.del) === 50 && Number(v.delDays || 0) > 15) {
			return true;
		}
		return false;
	}

	initPaymentTermsState(doc) {
		const combos = this._payComboConfig();
		const cpt = Array.isArray(doc.custom_payment_terms) ? doc.custom_payment_terms : [];
		const totalAmt = flt(doc.grand_total || doc.rounded_total || 0);
		this._detailPayReason = doc.custom_payment_terms_reason || doc._approval_info?.custom_payment_terms_reason || "";

		if (cpt.length) {
			const pctRow = cpt.find(r => String(r.type).toLowerCase() === "percentage") || {};
			const dayRow = cpt.find(r => String(r.type).toLowerCase() === "days") || {};
			this._detailCustAdv = flt(pctRow.advance);
			this._detailCustDel = flt(pctRow.on_delivery);
			this._detailCustAfter = flt(pctRow.after_delivery);
			this._detailDelDays = cint(dayRow.on_delivery);
			this._detailPayDays = cint(dayRow.after_delivery);

			const hit = Object.keys(combos).find(k => {
				const c = combos[k];
				if (c.custom) return false;
				return c.adv === this._detailCustAdv && c.del === this._detailCustDel && c.after === this._detailCustAfter;
			});
			this._detailPayCombo = hit || "custom";
		} else {
			let adv = 0, del = 0, after = 0, delDays = 0, afterDays = 0;
			const sched = doc.payment_schedule || [];
			sched.forEach(p => {
				const d = String(p.description || p.payment_term || "").toLowerCase();
				if (d.includes("advance")) adv = flt(p.invoice_portion);
				else if (d.includes("on delivery")) { del = flt(p.invoice_portion); delDays = cint(p.credit_days); }
				else if (d.includes("after")) { after = flt(p.invoice_portion); afterDays = cint(p.credit_days); }
			});
			const hit = Object.keys(combos).find(k => {
				const c = combos[k];
				if (c.custom) return false;
				return c.adv === adv && c.del === del && c.after === after;
			});
			this._detailCustAdv = adv;
			this._detailCustDel = del;
			this._detailCustAfter = after;
			this._detailDelDays = delDays;
			this._detailPayDays = afterDays;
			this._detailPayCombo = hit || (sched.length ? "custom" : "adv100");
		}

		// Initialize _activeMilestones for Image 2 table UI
		const sched = doc.payment_schedule || [];
		if (sched.length > 0) {
			this._activeMilestones = sched.map((ps, sIdx) => {
				let lbl = ps.payment_term || ps.description || "Milestone";
				const dayMatch = String(ps.description || "").match(/\((\d+)\s*days\)/i);
				let d = dayMatch ? cint(dayMatch[1]) : cint(ps.credit_days || 0);
				lbl = lbl.replace(/\s*\(\d+\s*days\)/i, "").trim();
				if (sIdx === 0 || lbl.toLowerCase().includes("advance")) {
					d = 0;
				} else if (cpt.length) {
					if (sIdx === 1 && this._detailDelDays !== undefined) d = this._detailDelDays;
					else if (sIdx >= 2 && this._detailPayDays !== undefined) d = this._detailPayDays;
				}
				const pct = flt(ps.invoice_portion) || (totalAmt > 0 ? Math.round(flt(ps.payment_amount) / totalAmt * 100) : 0);
				return {
					label: lbl,
					pct: pct,
					days: d,
					amount: flt(ps.payment_amount || (totalAmt * pct / 100))
				};
			});
		} else if (this._detailCustAdv > 0 || this._detailCustDel > 0 || this._detailCustAfter > 0) {
			const ms = [];
			if (this._detailCustAdv > 0) ms.push({ label: "Advance", pct: this._detailCustAdv, days: 0 });
			if (this._detailCustDel > 0) ms.push({ label: "On delivery", pct: this._detailCustDel, days: this._detailDelDays || 7 });
			if (this._detailCustAfter > 0) ms.push({ label: "After delivery", pct: this._detailCustAfter, days: this._detailPayDays || 30 });
			this._activeMilestones = ms;
		} else {
			this._activeMilestones = [
				{ label: "Advance", pct: 100, days: 0 }
			];
		}
	}

	renderDetailPaymentTermsSection(doc, $wrap) {
		const me = this;
		const $card = $wrap.find("#qlv3-payterms-card");
		if (!$card.length) return;

		const esc = (s) => frappe.utils.escape_html(String(s || ""));
		const formatCurr = (val) => {
			const sym = (me.state?.sysCurrency === "INR" || !me.state?.sysCurrency) ? "₹" : me.state.sysCurrency + " ";
			return sym + flt(val).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
		};

		if (this._activePayQuoteName !== doc.name) {
			this._activePayQuoteName = doc.name;
			this._isPayEditing = false;
			this.initPaymentTermsState(doc);
		}

		const totalAmt = flt(doc.grand_total || doc.rounded_total || 0);
		const paySchedule = doc.payment_schedule || [];
		const barColors = ["#2563eb", "#10b981", "#f59e0b", "#7c3aed", "#db2777", "#0891b2"];

		let splitBarHtml = "";
		let milestonesGridHtml = "";

		if (paySchedule.length > 0) {
			paySchedule.forEach((ps, pIdx) => {
				const portion = flt(ps.invoice_portion) || (totalAmt > 0 ? (flt(ps.payment_amount) / totalAmt * 100) : (100 / paySchedule.length));
				const pColor = barColors[pIdx % barColors.length];
				const roundedPortion = Math.round(portion);
				splitBarHtml += `<div class="qlv3-split-segment" style="width:${portion}%;background:${pColor};display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:13px;border-radius:${pIdx === 0 ? '6px 0 0 6px' : (pIdx === paySchedule.length - 1 ? '0 6px 6px 0' : '0')};">${roundedPortion}%</div>`;

				const creditDays = cint(ps.credit_days);
				const lbl = ps.payment_term || ps.description || `Milestone ${pIdx + 1}`;
				let dueText = "";
				if (pIdx === 0 || lbl.toLowerCase().includes("advance")) {
					dueText = "on order";
				} else if (creditDays > 0) {
					dueText = `${creditDays} days after ${lbl.toLowerCase().includes("install") ? "install" : "delivery"}`;
				} else {
					dueText = "on delivery";
				}

				milestonesGridHtml += `
					<div class="qlv3-pay-milestone-box" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px;display:flex;flex-direction:column;justify-content:space-between;">
						<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
							<div style="display:flex;align-items:center;gap:6px;min-width:0;">
								<span style="width:8px;height:8px;border-radius:50%;background:${pColor};flex-shrink:0;"></span>
								<span class="title" style="font-size:12px;font-weight:700;color:#334155;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${esc(lbl)}">${esc(lbl)}</span>
							</div>
							<span style="font-size:11px;font-weight:700;color:#475569;background:#e2e8f0;padding:1px 6px;border-radius:4px;">${roundedPortion}%</span>
						</div>
						<div class="amount" style="font-size:15px;font-weight:800;color:#0f172a;margin-bottom:4px;">${formatCurr(ps.payment_amount || (totalAmt * (portion / 100)))}</div>
						<div style="font-size:11px;color:#64748b;">${esc(dueText)}</div>
					</div>
				`;
			});
		} else {
			splitBarHtml = `<div class="qlv3-split-segment" style="width:100%;background:#2563eb;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:13px;border-radius:6px;">100%</div>`;
			milestonesGridHtml = `
				<div class="qlv3-pay-milestone-box" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px;">
					<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
						<div style="display:flex;align-items:center;gap:6px;">
							<span style="width:8px;height:8px;border-radius:50%;background:#2563eb;flex-shrink:0;"></span>
							<span class="title" style="font-size:12px;font-weight:700;color:#334155;">${esc(doc.payment_terms_template || "Standard Terms")}</span>
						</div>
						<span style="font-size:11px;font-weight:700;color:#475569;background:#e2e8f0;padding:1px 6px;border-radius:4px;">100%</span>
					</div>
					<div class="amount" style="font-size:15px;font-weight:800;color:#0f172a;margin-bottom:4px;">${formatCurr(totalAmt)}</div>
					<div style="font-size:11px;color:#64748b;">on order</div>
				</div>
			`;
		}

		const v = me._detailPayTermValues(doc);
		const history = Array.isArray(doc._payment_approvals) ? doc._payment_approvals : [];
		const pendingRow = history.find(x => x.status === "Pending");
		const approvedRow = history.find(x => x.status === "Approved");
		const rejectedRow = history.find(x => x.status === "Rejected");
		const hasPendingApproval = Boolean(pendingRow);

		const matchesApproved = approvedRow && (
			flt(approvedRow.approved_advance_pct) === flt(v.adv) &&
			flt(approvedRow.approved_on_delivery_pct) === flt(v.del) &&
			flt(approvedRow.approved_after_delivery_pct) === flt(v.after) &&
			cint(approvedRow.approved_on_delivery_days || 0) === cint(v.delDays || 0) &&
			cint(approvedRow.approved_after_delivery_days || 0) === cint(v.afterDays || 0)
		);

		const requiresApproval = me._checkMilestonesNeedApproval(paySchedule.map(ps => ({
			label: ps.payment_term || ps.description,
			pct: ps.invoice_portion,
			days: ps.credit_days
		})), doc.payment_terms_template ? "template" : "custom");

		let approvalPillHtml = "";
		if (hasPendingApproval) {
			approvalPillHtml = `<span class="qlv3-pill" style="background:#fef3c7;color:#b45309;border:1px solid #fde68a;font-size:11.5px;font-weight:700;padding:4px 10px;border-radius:9999px;display:inline-flex;align-items:center;gap:4px;"><i class="ti ti-clock"></i> Pending approval</span>`;
		} else if (approvedRow && matchesApproved) {
			approvalPillHtml = `<span class="qlv3-pill" style="background:#ecfdf5;color:#15803d;border:1px solid #bbf7d0;font-size:11.5px;font-weight:700;padding:4px 10px;border-radius:9999px;display:inline-flex;align-items:center;gap:4px;"><i class="ti ti-circle-check"></i> Approved</span>`;
		} else if (approvedRow && !matchesApproved) {
			approvalPillHtml = `<span class="qlv3-pill" style="background:#fee2e2;color:#dc2626;border:1px solid #fecaca;font-size:11.5px;font-weight:700;padding:4px 10px;border-radius:9999px;display:inline-flex;align-items:center;gap:4px;"><i class="ti ti-alert-triangle"></i> Modified (Re-approval needed)</span>`;
		} else if (rejectedRow) {
			approvalPillHtml = `<span class="qlv3-pill" style="background:#fef2f2;color:#dc2626;border:1px solid #fecaca;font-size:11.5px;font-weight:700;padding:4px 10px;border-radius:9999px;display:inline-flex;align-items:center;gap:4px;"><i class="ti ti-x"></i> Rejected</span>`;
		} else if (requiresApproval) {
			approvalPillHtml = `<span class="qlv3-pill" style="background:#fffbeb;color:#b45309;border:1px solid #fde68a;font-size:11.5px;font-weight:600;padding:4px 10px;border-radius:9999px;display:inline-flex;align-items:center;gap:4px;"><i class="ti ti-alert-circle"></i> Approval required</span>`;
		} else {
			approvalPillHtml = `<span class="qlv3-pill" style="background:#f1f5f9;color:#475569;border:1px solid #e2e8f0;font-size:11.5px;font-weight:600;padding:4px 10px;border-radius:9999px;">Standard terms</span>`;
		}

		let changeBtnHtml = "";
		if (!me._isPayEditing && doc.docstatus !== 2 && me.canWrite(doc)) {
			if (hasPendingApproval) {
				changeBtnHtml = `
					<button class="qlv3-btn" id="qlv3-open-pay-inline" style="background:#fffbeb;color:#d97706;border:1px solid #fde68a;font-size:11.5px;font-weight:600;padding:4px 12px;border-radius:8px;cursor:not-allowed;line-height:1.2;" title="Payment terms are locked while an approval request is pending. Withdraw request below to edit.">
						<i class="ti ti-lock"></i> Locked (Pending)
					</button>`;
			} else {
				changeBtnHtml = `
					<button class="qlv3-btn" id="qlv3-open-pay-inline" style="background:#eff6ff;color:#2563eb;border:1px solid #bfdbfe;font-size:12px;font-weight:600;padding:4px 14px;border-radius:8px;cursor:pointer;line-height:1.2;">
						Change
					</button>`;
			}
		}

		$card.html(`
			<div class="qlv3-sec-head" style="margin-bottom:0;">
				<div class="qlv3-sec-title-wrap" style="display:flex;align-items:center;gap:8px;">
					<h3 class="qlv3-sec-title" style="margin:0;font-size:16px;font-weight:700;color:#0f172a;">Payment terms</h3>
					<span class="qlv3-sec-sub" style="font-size:12.5px;color:#64748b;">${doc.payment_terms_template ? esc(doc.payment_terms_template) + ' · ' : 'Custom terms · '}${paySchedule.length || 1} milestone${(paySchedule.length || 1) > 1 ? 's' : ''}</span>
				</div>
				<div style="display:flex;align-items:center;gap:8px;">
					${approvalPillHtml}
					${changeBtnHtml}
				</div>
			</div>

			<div id="qlv3-payterms-display" style="${me._isPayEditing ? 'display:none;' : 'display:block;'}">
				<div class="qlv3-split-bar" style="display:flex;height:34px;border-radius:8px;overflow:hidden;gap:3px;margin:14px 0 14px 0;">${splitBarHtml}</div>
				<div class="qlv3-pay-milestone-grid" style="display:grid;grid-template-columns:repeat(auto-fit, minmax(200px, 1fr));gap:12px;margin-bottom:16px;">${milestonesGridHtml}</div>
				<div id="qlv3-payterms-approval-wrap"></div>
			</div>

			<div id="qlv3-payterms-edit-wrap" style="${me._isPayEditing ? 'display:block;' : 'display:none;'}"></div>
		`);

		if (!me._isPayEditing) {
			const approvalBoxHtml = me.renderPaymentTermsApprovalBox(doc, v, false);
			$card.find("#qlv3-payterms-approval-wrap").html(approvalBoxHtml);
			me.bindPaymentTermsApprovalHandlers(doc, $card);
		} else {
			me.renderInlinePaymentTermsEditor(doc, $wrap);
		}

		$card.find("#qlv3-open-pay-inline").off("click").on("click", function (e) {
			e.preventDefault();
			if (hasPendingApproval) {
				frappe.show_alert({
					message: "Payment terms are locked while an approval request is pending. Withdraw the request below if you need to edit.",
					indicator: "orange"
				});
				return;
			}
			me._isPayEditing = true;
			me.renderDetailPaymentTermsSection(doc, $wrap);
		});
	}

	renderInlinePaymentTermsEditor(doc, $wrap) {
		const me = this;
		const $editWrap = $wrap.find("#qlv3-payterms-edit-wrap");
		if (!$editWrap.length) return;

		const esc = (s) => frappe.utils.escape_html(String(s || ""));
		const formatCurr = (val) => {
			const sym = (me.state?.sysCurrency === "INR" || !me.state?.sysCurrency) ? "₹" : me.state.sysCurrency + " ";
			return sym + flt(val).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
		};

		const grandTotal = flt(doc.grand_total || doc.rounded_total || 0);
		const isLocked = doc._approval_info && doc._approval_info.status === "Pending";

		if (!Array.isArray(me._activeMilestones) || !me._activeMilestones.length) {
			me.initPaymentTermsState(doc);
		}

		const totalPct = Math.round(me._activeMilestones.reduce((s, m) => s + flt(m.pct), 0));
		const totalOk = totalPct === 100;
		const dotColors = ["#2563eb", "#10b981", "#f59e0b", "#7c3aed", "#db2777", "#0891b2"];

		let rowsHtml = "";
		me._activeMilestones.forEach((m, idx) => {
			const dotColor = dotColors[idx % dotColors.length];
			const pct = flt(m.pct);
			const amt = grandTotal * pct / 100;
			const isAdvance = idx === 0 || String(m.label || "").toLowerCase().includes("advance");

			let dueColumnHtml = "";
			if (isAdvance) {
				m.days = 0;
				dueColumnHtml = `
					<select class="qlv3-ms-due" disabled style="background:#f8fafc;color:#1e293b;cursor:not-allowed;">
						<option value="0" selected>On order</option>
					</select>
				`;
			} else {
				const isInstall = String(m.label || "").toLowerCase().includes("install");
				const curDays = cint(m.days !== undefined ? m.days : (m.due || 0));
				const standardOptions = [
					{ value: 0, text: "On delivery" },
					{ value: 7, text: "7 days after delivery" },
					{ value: 15, text: "15 days after delivery" },
					{ value: 30, text: isInstall ? "30 days after install" : "30 days after delivery" },
					{ value: 45, text: "45 days after delivery" },
					{ value: 60, text: "60 days after delivery" }
				];
				const hasVal = standardOptions.some(o => o.value === curDays);
				let extra = "";
				if (!hasVal && curDays > 0) {
					extra = `<option value="${curDays}" selected>${curDays} days after delivery</option>`;
				}
				const dueOptsHtml = standardOptions.map(o => `
					<option value="${o.value}" ${curDays === o.value ? "selected" : ""}>${esc(o.text)}</option>
				`).join("") + extra;

				dueColumnHtml = `
					<select class="qlv3-ms-due" ${isLocked ? "disabled" : ""}>
						${dueOptsHtml}
					</select>
				`;
			}

			rowsHtml += `
				<div class="qlv3-ms-row" data-idx="${idx}">
					<div><div class="qlv3-ms-dot" style="background:${dotColor};"></div></div>
					<div>
						<input type="text" class="qlv3-ms-name" value="${esc(m.label)}" placeholder="Milestone name" ${isLocked ? "disabled" : ""} />
					</div>
					<div>
						<input type="number" class="qlv3-ms-share" value="${pct}" min="0" max="100" ${isLocked ? "disabled" : ""} />
					</div>
					<div>
						${dueColumnHtml}
					</div>
					<div class="qlv3-ms-amt">${formatCurr(amt)}</div>
					<div>
						${!isLocked && me._activeMilestones.length > 1 ? `<button class="qlv3-ms-remove-btn" data-idx="${idx}" title="Remove milestone">&times;</button>` : ""}
					</div>
				</div>
			`;
		});

		const currentCombo = me._detailPayCombo || "custom";
		const isAdv100 = currentCombo === "adv100";
		const isDel100 = currentCombo === "del100";
		const isAdv50 = currentCombo === "adv50del50";
		const isCustom = !isAdv100 && !isDel100 && !isAdv50;

		const needsApproval = me._checkMilestonesNeedApproval(me._activeMilestones, currentCombo);
		const reasonVal = me._detailPayReason !== undefined ? me._detailPayReason : (doc.custom_payment_terms_reason || doc._approval_info?.custom_payment_terms_reason || "");

		$editWrap.html(`
			<div class="qlv3-payterms-edit-container" style="margin-top:14px;">
				<div class="qlv3-pay-preset-tabs">
					<div class="qlv3-pay-preset-tab ${isAdv100 ? 'active' : ''}" data-combo="adv100">
						Advance 100%
					</div>
					<div class="qlv3-pay-preset-tab ${isDel100 ? 'active' : ''}" data-combo="del100">
						On Delivery 100%
					</div>
					<div class="qlv3-pay-preset-tab ${isAdv50 ? 'active' : ''}" data-combo="adv50del50">
						<span>Advance 50% / Delivery 50%</span>
						<span class="qlv3-pay-appr-tag" style="${isAdv50 && needsApproval ? '' : 'display:none;'}">approval</span>
					</div>
					<div class="qlv3-pay-preset-tab ${isCustom ? 'active' : ''}" data-combo="custom">
						<span>Custom</span>
						<span class="qlv3-pay-appr-tag" style="${isCustom && needsApproval ? '' : 'display:none;'}">approval</span>
					</div>
				</div>

				<div class="qlv3-ms-top-bar">
					<span style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.04em;">MILESTONES</span>
					<div id="qlv3-ms-total-pill" class="qlv3-ms-total-pill ${totalOk ? '' : 'invalid'}">
						Total ${totalPct}%
					</div>
				</div>

				<div class="qlv3-ms-card">
					<div class="qlv3-ms-header-row">
						<div></div>
						<div>MILESTONE</div>
						<div style="text-align:center;">SHARE %</div>
						<div>DUE</div>
						<div style="text-align:right;">AMOUNT</div>
						<div></div>
					</div>
					<div id="qlv3-ms-rows-container">
						${rowsHtml}
					</div>
				</div>

				<div style="margin-top:10px;">
					<button id="qlv3-add-ms-btn" type="button" style="border:none;background:none;color:#2563eb;font-weight:600;font-size:13px;cursor:pointer;padding:0;display:inline-flex;align-items:center;gap:4px;" ${isLocked ? "disabled" : ""}>
						+ Add milestone
					</button>
				</div>

				<div id="qlv3-pay-reason-box" class="qlv3-pay-custom-details" style="${needsApproval ? 'display:block;' : 'display:none;'}">
					<div>
						<label style="display:block;font-size:12px;font-weight:600;color:#475569;margin-bottom:6px;">
							Reason for custom terms *
						</label>
						<textarea id="qlv3-pay-reason-input" class="qlv3-form-textarea" rows="3" style="width:100%;font-size:12px;border:1px solid #e2e8f0;border-radius:8px;padding:8px 12px;color:#1e293b;resize:vertical;font-family:inherit;box-sizing:border-box;" placeholder="Enter justification for custom payment terms...">${esc(reasonVal)}</textarea>
					</div>
				</div>

				<div class="qlv3-pay-footer-bar">
					<button id="qlv3-pay-cancel" class="qlv3-btn" type="button" style="background:#ffffff;color:#334155;border:1px solid #cbd5e1;border-radius:8px;padding:7px 18px;font-size:12.5px;font-weight:600;cursor:pointer;">
						Cancel
					</button>
					<button id="qlv3-pay-submit" class="qlv3-btn" type="button" style="background:${needsApproval ? '#f59e0b' : '#16a34a'};color:#ffffff;border:none;border-radius:8px;padding:7px 20px;font-size:12.5px;font-weight:700;cursor:pointer;box-shadow:0 1px 2px rgba(0,0,0,0.05);" ${totalOk && !isLocked ? '' : 'disabled'}>
						${needsApproval ? 'Send for approval' : 'Save Payment Terms'}
					</button>
				</div>
			</div>
		`);

		const updateApprovalUI = () => {
			const curTotal = Math.round(me._activeMilestones.reduce((s, m) => s + flt(m.pct), 0));
			const isOk = curTotal === 100;
			const reqAppr = me._checkMilestonesNeedApproval(me._activeMilestones, me._detailPayCombo);

			const $pill = $editWrap.find("#qlv3-ms-total-pill");
			$pill.toggleClass("invalid", !isOk);
			$pill.html(`Total ${curTotal}%`);

			const $reasonBox = $editWrap.find("#qlv3-pay-reason-box");
			if (reqAppr) {
				$reasonBox.show();
			} else {
				$reasonBox.hide();
			}

			const $submitBtn = $editWrap.find("#qlv3-pay-submit");
			$submitBtn.prop("disabled", !isOk || isLocked);
			if (reqAppr) {
				$submitBtn.text("Send for approval");
				$submitBtn.css("background", "#f59e0b");
			} else {
				$submitBtn.text("Save Payment Terms");
				$submitBtn.css("background", "#16a34a");
			}

			// Update approval tags on tabs
			const cCombo = me._detailPayCombo;
			$editWrap.find('.qlv3-pay-preset-tab[data-combo="custom"] .qlv3-pay-appr-tag').toggle(
				cCombo === "custom" && reqAppr
			);
			$editWrap.find('.qlv3-pay-preset-tab[data-combo="adv50del50"] .qlv3-pay-appr-tag').toggle(
				cCombo === "adv50del50" && reqAppr
			);
		};

		// Preset tabs click
		$editWrap.find(".qlv3-pay-preset-tab").off("click").on("click", function () {
			if (isLocked) return;
			const k = $(this).data("combo");
			me._detailPayCombo = k;
			if (k === "adv100") {
				me._activeMilestones = [
					{ label: "Advance", pct: 100, days: 0 }
				];
			} else if (k === "del100") {
				me._activeMilestones = [
					{ label: "On delivery", pct: 100, days: 0 }
				];
			} else if (k === "adv50del50") {
				me._activeMilestones = [
					{ label: "Advance", pct: 50, days: 0 },
					{ label: "On delivery", pct: 50, days: 7 }
				];
			} else if (k === "custom") {
				if (!me._activeMilestones || me._activeMilestones.length <= 1) {
					me._activeMilestones = [
						{ label: "Advance", pct: 30, days: 0 },
						{ label: "On delivery", pct: 50, days: 7 },
						{ label: "After installation", pct: 20, days: 30 }
					];
				}
			}
			me.renderInlinePaymentTermsEditor(doc, $wrap);
		});

		// Input handlers
		$editWrap.find(".qlv3-ms-name").off("input change").on("input change", function () {
			const idx = cint($(this).closest(".qlv3-ms-row").data("idx"));
			if (me._activeMilestones[idx]) {
				me._activeMilestones[idx].label = $(this).val();
			}
			me._detailPayCombo = "custom";
			$editWrap.find(".qlv3-pay-preset-tab").removeClass("active");
			$editWrap.find('.qlv3-pay-preset-tab[data-combo="custom"]').addClass("active");
			updateApprovalUI();
		});

		$editWrap.find(".qlv3-ms-share").off("input change").on("input change", function () {
			const idx = cint($(this).closest(".qlv3-ms-row").data("idx"));
			const val = flt($(this).val());
			if (me._activeMilestones[idx]) {
				me._activeMilestones[idx].pct = val;
				const amt = grandTotal * val / 100;
				$(this).closest(".qlv3-ms-row").find(".qlv3-ms-amt").text(formatCurr(amt));
			}
			me._detailPayCombo = "custom";
			$editWrap.find(".qlv3-pay-preset-tab").removeClass("active");
			$editWrap.find('.qlv3-pay-preset-tab[data-combo="custom"]').addClass("active");
			updateApprovalUI();
		});

		$editWrap.find(".qlv3-ms-due").off("change").on("change", function () {
			const idx = cint($(this).closest(".qlv3-ms-row").data("idx"));
			const val = cint($(this).val());
			if (me._activeMilestones[idx]) {
				me._activeMilestones[idx].days = val;
			}
			updateApprovalUI();
		});

		$editWrap.find(".qlv3-ms-remove-btn").off("click").on("click", function () {
			const idx = cint($(this).data("idx"));
			if (me._activeMilestones.length > 1) {
				me._activeMilestones.splice(idx, 1);
				me._detailPayCombo = "custom";
				me.renderInlinePaymentTermsEditor(doc, $wrap);
			}
		});

		$editWrap.find("#qlv3-add-ms-btn").off("click").on("click", function () {
			const currentTotal = me._activeMilestones.reduce((s, m) => s + flt(m.pct), 0);
			const remaining = Math.max(0, 100 - currentTotal);
			me._activeMilestones.push({
				label: `Milestone ${me._activeMilestones.length + 1}`,
				pct: remaining,
				days: 30
			});
			me._detailPayCombo = "custom";
			me.renderInlinePaymentTermsEditor(doc, $wrap);
		});

		$editWrap.find("#qlv3-pay-reason-input").off("input change").on("input change", function () {
			me._detailPayReason = $(this).val();
		});

		$editWrap.find("#qlv3-pay-cancel").off("click").on("click", function () {
			me._isPayEditing = false;
			me.renderDetailPaymentTermsSection(doc, $wrap);
		});

		$editWrap.find("#qlv3-pay-submit").off("click").on("click", async function () {
			const curTotal = Math.round(me._activeMilestones.reduce((s, m) => s + flt(m.pct), 0));
			if (curTotal !== 100) {
				frappe.msgprint(`Payment percentages must total 100%. Currently ${curTotal}%.`);
				return;
			}
			const reqAppr = me._checkMilestonesNeedApproval(me._activeMilestones, me._detailPayCombo);
			const reasonInput = ($editWrap.find("#qlv3-pay-reason-input").val() || "").trim();
			if (reqAppr && !reasonInput) {
				frappe.msgprint({
					title: __("Reason Required"),
					indicator: "orange",
					message: __("Please provide a reason for the custom terms / approval.")
				});
				$editWrap.find("#qlv3-pay-reason-input").focus();
				return;
			}
			me._detailPayReason = reasonInput;
			await me.saveDetailPaymentSchedule(doc, $wrap);
		});
	}

	_checkPaymentApprovalGate(record) {
		const cpt = Array.isArray(record.custom_payment_terms) ? record.custom_payment_terms : [];
		const pctRow = cpt.find(r => String(r.type).toLowerCase() === "percentage");
		if (!pctRow) return Promise.resolve(true);

		const dayRow = cpt.find(r => String(r.type).toLowerCase() === "days") || {};
		const adv = Number(pctRow.advance || 0);
		const del = Number(pctRow.on_delivery || 0);
		const after = Number(pctRow.after_delivery || 0);
		const delDays = Number(dayRow.on_delivery || 0);
		const afterDays = Number(dayRow.after_delivery || 0);

		if (adv === 50 && del === 50 && after === 0) {
			if (delDays <= 15) return Promise.resolve(true);
		} else if ((adv === 100 && del === 0 && after === 0) || (adv === 0 && del === 100 && after === 0 && delDays <= 15)) {
			return Promise.resolve(true);
		}

		const approvals = Array.isArray(record._payment_approvals) ? record._payment_approvals : [];
		const approved = approvals.find(x => x.status === "Approved");
		if (approved) {
			const matches =
				Number(approved.approved_advance_pct) === adv &&
				Number(approved.approved_on_delivery_pct) === del &&
				Number(approved.approved_after_delivery_pct) === after &&
				(approved.approved_on_delivery_days === null || approved.approved_on_delivery_days === undefined || Number(approved.approved_on_delivery_days) === delDays) &&
				(approved.approved_after_delivery_days === null || approved.approved_after_delivery_days === undefined || Number(approved.approved_after_delivery_days) === afterDays);
			if (matches) return Promise.resolve(true);
		}

		frappe.msgprint({
			title: __("Approval Required"),
			indicator: "orange",
			message: __("These payment terms (percentage or credit days) are not yet approved by the manager. Please request or wait for approval before changing status, submitting, or downloading the PDF."),
		});
		return Promise.resolve(false);
	}

	renderPaymentTermsApprovalBox(doc, v, isEditMode = false) {
		const me = this;
		const history = Array.isArray(doc._payment_approvals) ? doc._payment_approvals : [];
		const pendingRow = history.find(x => x.status === "Pending");
		const approvedRow = history.find(x => x.status === "Approved");
		const rejectedRow = history.find(x => x.status === "Rejected");
		const userRoles = frappe.user_roles || frappe.boot?.user?.roles || [];
		const currentUser = frappe.session.user;
		const isSystemManager = userRoles.includes("System Manager") || currentUser === "Administrator";

		const esc = (s) => frappe.utils.escape_html(String(s || ""));
		const formatCurr = (val) => {
			const sym = (me.state?.sysCurrency === "INR" || !me.state?.sysCurrency) ? "₹" : me.state.sysCurrency + " ";
			return sym + flt(val).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
		};

		const fmtUser = (u) => {
			if (!u) return "Manager";
			if (u === "Administrator") return "Administrator";
			return frappe.user_info ? (frappe.user_info(u)?.fullname || u) : u;
		};

		const fmtDT = (d, fallback) => {
			const val = d || fallback;
			if (!val) return "—";
			try {
				const dt = frappe.datetime ? frappe.datetime.str_to_obj(val) : new Date(val);
				if (!dt || isNaN(dt.getTime())) return "—";
				return dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) + ", " +
					dt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
			} catch (e) { return String(val).slice(0, 16); }
		};

		const grandTotal = flt(doc.grand_total || doc.rounded_total || 0);

		const matchesApproved = approvedRow && (
			flt(approvedRow.approved_advance_pct) === flt(v.adv) &&
			flt(approvedRow.approved_on_delivery_pct) === flt(v.del) &&
			flt(approvedRow.approved_after_delivery_pct) === flt(v.after) &&
			cint(approvedRow.approved_on_delivery_days || 0) === cint(v.delDays || 0) &&
			cint(approvedRow.approved_after_delivery_days || 0) === cint(v.afterDays || 0)
		);

		const renderHistory = () => {
			if (!history.length) return "";
			return `
			<div style="margin-top:12px;padding-top:10px;border-top:1px solid rgba(0,0,0,0.08);">
				<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
					<span style="font-size:10.5px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.04em;">Approval History (${history.length})</span>
					<button id="qlv3-btn-toggle-appr-history" type="button" style="border:none;background:none;color:#2563eb;font-size:11px;font-weight:600;cursor:pointer;padding:0;">
						Toggle Details
					</button>
				</div>
				<div id="qlv3-appr-history-content" style="display:flex;flex-direction:column;gap:6px;">
					${history.map((h) => {
						const isAppr = h.status === "Approved";
						const isPend = h.status === "Pending";
						const isWith = h.status === "Withdrawn";
						const bg = isAppr ? "#f0fdf4" : (isPend ? "#fffbeb" : (isWith ? "#f8fafc" : "#fef2f2"));
						const border = isAppr ? "#bbf7d0" : (isPend ? "#fde68a" : (isWith ? "#e2e8f0" : "#fecaca"));
						const col = isAppr ? "#15803d" : (isPend ? "#b45309" : (isWith ? "#64748b" : "#dc2626"));

						const isDiff = isAppr && (
							flt(h.approved_advance_pct) !== flt(h.requested_advance_pct) ||
							flt(h.approved_on_delivery_pct) !== flt(h.requested_on_delivery_pct) ||
							flt(h.approved_after_delivery_pct) !== flt(h.requested_after_delivery_pct) ||
							cint(h.approved_on_delivery_days || 0) !== cint(h.requested_on_delivery_days || 0) ||
							cint(h.approved_after_delivery_days || 0) !== cint(h.requested_after_delivery_days || 0)
						);

						return `
						<div style="background:${bg};border:1px solid ${border};border-radius:6px;padding:8px 10px;font-size:11px;">
							<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:4px;">
								<div style="display:flex;align-items:center;gap:6px;">
									<span style="font-weight:700;color:${col};text-transform:uppercase;font-size:10px;">${esc(h.status)}</span>
									${isDiff ? `<span style="font-size:9px;font-weight:700;padding:1px 5px;border-radius:3px;background:#fee2e2;color:#dc2626;border:1px solid #fecaca;text-transform:uppercase;">Modified</span>` : ""}
								</div>
								<span style="color:#64748b;font-size:10px;">${fmtDT(h.modified || h.creation)}</span>
							</div>
							${isAppr ? `
							<div style="color:#166534;margin-top:3px;">
								<b>Approved:</b> Advance <strong>${flt(h.approved_advance_pct)}%</strong> · On Delivery <strong>${flt(h.approved_on_delivery_pct)}%</strong> (${cint(h.approved_on_delivery_days)}d) · After Delivery <strong>${flt(h.approved_after_delivery_pct)}%</strong> (${cint(h.approved_after_delivery_days)}d)
								<span style="color:#64748b;margin-left:6px;">by <b>${esc(fmtUser(h.approved_by || h.modified_by))}</b></span>
							</div>` : ""}
							<div style="color:#374151;margin-top:3px;">
								<b>Requested:</b> Advance ${flt(h.requested_advance_pct)}% · On Delivery ${flt(h.requested_on_delivery_pct)}% (${cint(h.requested_on_delivery_days)}d) · After Delivery ${flt(h.requested_after_delivery_pct)}% (${cint(h.requested_after_delivery_days)}d)
								<span style="color:#64748b;margin-left:6px;">by <b>${esc(fmtUser(h.requested_by))}</b></span>
							</div>
							${(h.custom_payment_terms_reason || h.remarks) ? `
							<div style="color:#64748b;font-size:10.5px;margin-top:3px;line-height:1.4;">
								${h.custom_payment_terms_reason ? `<div><b>Requester Reason:</b> ${esc(h.custom_payment_terms_reason)}</div>` : ""}
								${h.remarks ? `<div><b>Approver Remarks:</b> ${esc(h.remarks)}</div>` : ""}
							</div>` : ""}
						</div>`;
					}).join("")}
				</div>
			</div>`;
		};

		// 1. Pending Approval Request exists
		if (pendingRow) {
			const isRequester = pendingRow.requested_by === currentUser || currentUser === "Administrator";
			const isApprover = (userRoles.includes("System Manager") || currentUser === "Administrator") && (pendingRow.requested_by !== currentUser || currentUser === "Administrator");
			const isReApproval = Boolean(approvedRow);
			const PCT_OPTS_APPR = [0, 25, 50, 75, 100];
			const DAY_OPTS_APPR = [0, 7, 15, 30, 45, 60];

			const pctSel = (id, val) => `
				<select id="${id}" style="height:30px;text-align:center;width:76px;border:1px solid #d1d5db;border-radius:5px;background:#fff;font-size:11.5px;font-weight:600;">
					${PCT_OPTS_APPR.map(o => `<option value="${o}" ${flt(val) === o ? "selected" : ""}>${o}%</option>`).join("")}
				</select>`;
			const daySel = (id, val) => `
				<select id="${id}" style="height:30px;text-align:center;width:68px;border:1px solid #d1d5db;border-radius:5px;background:#fff;font-size:11.5px;font-weight:600;">
					${DAY_OPTS_APPR.map(o => `<option value="${o}" ${cint(val) === o ? "selected" : ""}>${o}d</option>`).join("")}
				</select>`;

			const reqAdv = flt(pendingRow.requested_advance_pct);
			const reqDel = flt(pendingRow.requested_on_delivery_pct);
			const reqAfter = flt(pendingRow.requested_after_delivery_pct);
			const reqDelDays = cint(pendingRow.requested_on_delivery_days);
			const reqAfterDays = cint(pendingRow.requested_after_delivery_days);

			const withdrawBtn = isRequester ? `
				<button id="qlv3-btn-withdraw-pay-appr" data-approval-name="${pendingRow.name}" type="button" class="qlv3-btn" style="background:#fff;border:1px solid #cbd5e1;color:#334155;font-size:11.5px;font-weight:600;padding:4px 12px;border-radius:6px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;">
					<i class="ti ti-x"></i> Withdraw Request
				</button>` : "";

			const approveSection = isApprover ? `
			<div style="margin-top:12px;padding-top:12px;border-top:1px solid rgba(217,119,6,0.25);">
				<div style="font-size:11px;font-weight:700;color:#92400e;text-transform:uppercase;letter-spacing:.04em;margin-bottom:8px;">
					${isReApproval ? "Manager Review & Adjust (Modified Terms)" : "Manager Review & Adjust (edit if needed to approve)"}
				</div>
				<div style="border:1px solid rgba(0,0,0,0.08);border-radius:8px;overflow:hidden;background:#fff;">
					<table style="width:100%;border-collapse:collapse;text-align:center;">
						<thead><tr style="background:#f8fafc;">
							<th style="padding:8px;width:70px;font-size:10.5px;font-weight:600;color:#6b7280;border-right:1px solid rgba(0,0,0,0.08);">Metric</th>
							<th style="padding:8px;font-size:10.5px;font-weight:600;color:#6b7280;border-left:1px solid rgba(0,0,0,0.08);">Advance</th>
							<th style="padding:8px;font-size:10.5px;font-weight:600;color:#6b7280;border-left:1px solid rgba(0,0,0,0.08);">On Delivery</th>
							<th style="padding:8px;font-size:10.5px;font-weight:600;color:#6b7280;border-left:1px solid rgba(0,0,0,0.08);">After Delivery</th>
						</tr></thead>
						<tbody>
							<tr style="border-bottom:1px solid rgba(0,0,0,0.06);">
								<td style="padding:6px;border-right:1px solid rgba(0,0,0,0.08);font-size:10.5px;font-weight:600;color:#6b7280;">Share %</td>
								<td style="padding:6px;border-left:1px solid rgba(0,0,0,0.08);">${pctSel("qlApprAdv", reqAdv)}</td>
								<td style="padding:6px;border-left:1px solid rgba(0,0,0,0.08);">${pctSel("qlApprDel", reqDel)}</td>
								<td style="padding:6px;border-left:1px solid rgba(0,0,0,0.08);">${pctSel("qlApprAfter", reqAfter)}</td>
							</tr>
							<tr style="border-bottom:1px solid rgba(0,0,0,0.06);">
								<td style="padding:6px;border-right:1px solid rgba(0,0,0,0.08);font-size:10.5px;font-weight:600;color:#6b7280;">Credit Days</td>
								<td style="padding:6px;border-left:1px solid rgba(0,0,0,0.08);color:#9ca3af;font-size:12px;">0</td>
								<td style="padding:6px;border-left:1px solid rgba(0,0,0,0.08);">${daySel("qlApprDelDays", reqDelDays)}</td>
								<td style="padding:6px;border-left:1px solid rgba(0,0,0,0.08);">${daySel("qlApprAfterDays", reqAfterDays)}</td>
							</tr>
							<tr>
								<td style="padding:6px;border-right:1px solid rgba(0,0,0,0.08);font-size:10.5px;font-weight:600;color:#6b7280;">Amount</td>
								<td style="padding:6px;border-left:1px solid rgba(0,0,0,0.08);font-size:12px;font-weight:700;color:#111827;" id="qlApprAdvAmt">${formatCurr(grandTotal * reqAdv / 100)}</td>
								<td style="padding:6px;border-left:1px solid rgba(0,0,0,0.08);font-size:12px;font-weight:700;color:#111827;" id="qlApprDelAmt">${formatCurr(grandTotal * reqDel / 100)}</td>
								<td style="padding:6px;border-left:1px solid rgba(0,0,0,0.08);font-size:12px;font-weight:700;color:#111827;" id="qlApprAfterAmt">${formatCurr(grandTotal * reqAfter / 100)}</td>
							</tr>
						</tbody>
					</table>
				</div>
				<div style="margin-top:10px;">
					<input id="qlApprRemarks" class="qlv3-form-input" style="width:100%;font-size:12px;border:1px solid #d1d5db;border-radius:6px;padding:6px 10px;box-sizing:border-box;background:#fff;" placeholder="Optional approver remarks / comments...">
				</div>
				<div style="margin-top:10px;display:flex;gap:8px;">
					<button id="qlv3-btn-approve-pay-appr" data-approval-name="${pendingRow.name}" type="button" class="qlv3-btn" style="background:#16a34a;color:#fff;border:none;border-radius:6px;font-weight:700;padding:6px 18px;cursor:pointer;display:inline-flex;align-items:center;gap:5px;">
						<i class="ti ti-check"></i> Approve
					</button>
					<button id="qlv3-btn-reject-pay-appr" data-approval-name="${pendingRow.name}" type="button" class="qlv3-btn" style="background:#fff;border:1px solid #fca5a5;color:#dc2626;border-radius:6px;font-weight:700;padding:6px 18px;cursor:pointer;display:inline-flex;align-items:center;gap:5px;">
						<i class="ti ti-x"></i> Reject
					</button>
				</div>
			</div>` : `
			<div style="margin-top:10px;font-size:11.5px;color:#92400e;line-height:1.4;">
				Awaiting review and approval by System Manager. Quotation submit, status changes, and PDF generation are blocked until approved.
			</div>`;

			return `
			<div id="qlv3-approval-box-pending" style="margin-top:14px;background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:14px 16px;">
				<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
					<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
						<i class="ti ti-clock-hour-4" style="color:#d97706;font-size:18px;"></i>
						<span style="font-size:13px;font-weight:700;color:#92400e;">
							Awaiting Approval — Requested by ${esc(fmtUser(pendingRow.requested_by))} on ${fmtDT(pendingRow.requested_on, pendingRow.creation)}
						</span>
						${isReApproval ? `
						<span style="font-size:10px;font-weight:700;padding:2px 8px;border-radius:4px;background:#fef2f2;color:#dc2626;border:1px solid #fecaca;text-transform:uppercase;">
							Modified Terms
						</span>` : ""}
					</div>
					${withdrawBtn}
				</div>

				<div style="font-size:12px;color:#92400e;margin-top:6px;">
					<b>Proposed terms:</b> Advance <strong>${reqAdv}%</strong> · On Delivery <strong>${reqDel}%</strong> (${reqDelDays}d) · After Delivery <strong>${reqAfter}%</strong> (${reqAfterDays}d)
				</div>

				${(pendingRow.custom_payment_terms_reason || pendingRow.remarks || doc.custom_payment_terms_reason) ? `
				<div style="font-size:11.5px;color:#78350f;margin-top:6px;background:#fef3c7;padding:6px 10px;border-radius:6px;border:1px solid #fde68a;">
					<span style="font-weight:700;">Reason for custom terms:</span> ${esc(pendingRow.custom_payment_terms_reason || pendingRow.remarks || doc.custom_payment_terms_reason)}
				</div>` : ""}

				${approveSection}
				${renderHistory()}
			</div>`;
		}

		// 2. Terms modified after approval -> Re-approval required
		if (approvedRow && !matchesApproved) {
			return `
			<div id="qlv3-approval-box-modified" style="margin-top:14px;background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:14px 16px;">
				<div style="display:flex;align-items:flex-start;gap:8px;">
					<i class="ti ti-alert-triangle" style="color:#d97706;font-size:18px;margin-top:2px;"></i>
					<div style="flex:1;">
						<div style="font-size:13px;font-weight:700;color:#92400e;">Payment terms modified after approval — Re-approval required</div>
						<div style="font-size:11.5px;color:#b45309;margin-top:2px;line-height:1.4;">
							The payment percentages or credit days were changed after head approval. Quote submission, status changes, and PDF generation remain locked until the new terms are approved.
						</div>

						<div style="background:#fff;border:1px solid rgba(0,0,0,0.08);border-radius:8px;padding:10px 12px;margin-top:10px;">
							<div style="font-size:11px;color:#991b1b;background:#fef2f2;border:1px solid #fecaca;border-radius:6px;padding:6px 10px;">
								<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:4px;">
									<div>
										<span style="font-weight:700;color:#dc2626;font-size:10px;text-transform:uppercase;margin-right:6px;">Modified Terms:</span>
										Advance <strong>${v.adv}%</strong> · On Delivery <strong>${v.del}%</strong> (${v.delDays || 0}d) · After Delivery <strong>${v.after}%</strong> (${v.afterDays || 0}d)
									</div>
									<div style="font-size:10px;color:#dc2626;font-weight:600;">
										Awaiting Re-Request
									</div>
								</div>
							</div>
						</div>

						<button id="qlv3-btn-request-pay-appr" type="button" class="qlv3-btn" style="margin-top:12px;background:#d97706;color:#fff;border:none;border-radius:6px;font-weight:700;padding:6px 18px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;">
							<i class="ti ti-send"></i> Send Approval Request for New Terms
						</button>
						${renderHistory()}
					</div>
				</div>
			</div>`;
		}

		// 3. Approved and matches
		if (approvedRow && matchesApproved) {
			const isDiff = (
				flt(approvedRow.approved_advance_pct) !== flt(approvedRow.requested_advance_pct) ||
				flt(approvedRow.approved_on_delivery_pct) !== flt(approvedRow.requested_on_delivery_pct) ||
				flt(approvedRow.approved_after_delivery_pct) !== flt(approvedRow.requested_after_delivery_pct) ||
				cint(approvedRow.approved_on_delivery_days || 0) !== cint(approvedRow.requested_on_delivery_days || 0) ||
				cint(approvedRow.approved_after_delivery_days || 0) !== cint(approvedRow.requested_after_delivery_days || 0)
			);

			return `
			<div id="qlv3-approval-box-approved" style="margin-top:14px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:14px 16px;">
				<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
					<i class="ti ti-circle-check" style="color:#16a34a;font-size:18px;"></i>
					<div style="font-size:13px;font-weight:700;color:#166534;">
						Payment Terms Approved by ${esc(fmtUser(approvedRow.approved_by))} on ${fmtDT(approvedRow.approved_on, approvedRow.modified)}
					</div>
					${isDiff ? `
					<span style="font-size:10px;font-weight:700;padding:2px 8px;border-radius:4px;background:#fee2e2;color:#dc2626;border:1px solid #fecaca;text-transform:uppercase;">
						Modified by Approver
					</span>` : ""}
				</div>
				<div style="font-size:11.5px;color:#166534;margin-top:5px;">
					Advance <b>${flt(approvedRow.approved_advance_pct)}%</b> · On Delivery <b>${flt(approvedRow.approved_on_delivery_pct)}%</b> (${cint(approvedRow.approved_on_delivery_days)}d) · After Delivery <b>${flt(approvedRow.approved_after_delivery_pct)}%</b> (${cint(approvedRow.approved_after_delivery_days)}d)
				</div>
				${approvedRow.remarks ? `<div style="font-size:11px;color:#166534;margin-top:4px;"><b>Remarks:</b> ${esc(approvedRow.remarks)}</div>` : ""}
				${renderHistory()}
			</div>`;
		}

		// 4. Rejected (Last request was rejected and no pending request)
		if (rejectedRow && !pendingRow) {
			return `
			<div id="qlv3-approval-box-rejected" style="margin-top:14px;background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:14px 16px;">
				<div style="display:flex;align-items:flex-start;gap:8px;">
					<i class="ti ti-circle-x" style="color:#dc2626;font-size:18px;margin-top:2px;"></i>
					<div style="flex:1;">
						<div style="font-size:13px;font-weight:700;color:#991b1b;">
							Payment Terms Approval Request Rejected by ${esc(fmtUser(rejectedRow.approved_by || rejectedRow.modified_by))} on ${fmtDT(rejectedRow.modified, rejectedRow.creation)}
						</div>
						${rejectedRow.remarks ? `
						<div style="font-size:11.5px;color:#991b1b;margin-top:4px;background:#fff;padding:6px 10px;border-radius:6px;border:1px solid #fecaca;">
							<b>Reason for Rejection:</b> ${esc(rejectedRow.remarks)}
						</div>` : ""}
						<div style="font-size:11.5px;color:#b91c1c;margin-top:6px;">
							Please click "Change" above to modify the payment terms and request approval again.
						</div>
						${renderHistory()}
					</div>
				</div>
			</div>`;
		}

		// 5. Needs initial approval
		if (me._detailPayNeedsApproval(v)) {
			return `
			<div id="qlv3-approval-box-needs" style="margin-top:14px;background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:14px 16px;">
				<div style="display:flex;align-items:flex-start;gap:8px;">
					<i class="ti ti-alert-triangle" style="color:#d97706;font-size:18px;margin-top:2px;"></i>
					<div style="flex:1;">
						<div style="font-size:13px;font-weight:700;color:#92400e;">This payment split requires manager approval</div>
						<div style="font-size:11.5px;color:#b45309;margin-top:2px;line-height:1.4;">
							Send a request to manager — quotation submission, status changes, and PDF downloads are blocked until approved.
						</div>

						<div style="background:#fff;border:1px solid rgba(0,0,0,0.08);border-radius:8px;padding:10px 12px;margin-top:10px;">
							<div style="font-size:11px;color:#92400e;background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:6px 10px;">
								<span style="font-weight:700;color:#b45309;font-size:10px;text-transform:uppercase;margin-right:6px;">Proposed:</span>
								Advance <strong>${v.adv}%</strong> · On Delivery <strong>${v.del}%</strong> (${v.delDays || 0}d) · After Delivery <strong>${v.after}%</strong> (${v.afterDays || 0}d)
							</div>
						</div>

						<button id="qlv3-btn-request-pay-appr" type="button" class="qlv3-btn" style="margin-top:12px;background:#d97706;color:#fff;border:none;border-radius:6px;font-weight:700;padding:6px 18px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;">
							<i class="ti ti-send"></i> Request Approval
						</button>
						${renderHistory()}
					</div>
				</div>
			</div>`;
		}

		// 6. Normal history display if exists
		if (history.length) {
			return `<div style="margin-top:10px;">${renderHistory()}</div>`;
		}

		return "";
	}

	bindPaymentTermsApprovalHandlers(doc, $wrap) {
		const me = this;
		const grandTotal = flt(doc.grand_total || doc.rounded_total || 0);
		const formatCurr = (val) => {
			const sym = (me.state?.sysCurrency === "INR" || !me.state?.sysCurrency) ? "₹" : me.state.sysCurrency + " ";
			return sym + flt(val).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
		};

		// Dynamic calculation on manager adjustment inputs
		$wrap.find("#qlApprAdv, #qlApprDel, #qlApprAfter").off("change.qlAppr").on("change.qlAppr", function () {
			const $advEl = $wrap.find("#qlApprAdv").length ? $wrap.find("#qlApprAdv") : me.$content.find("#qlApprAdv");
			const $delEl = $wrap.find("#qlApprDel").length ? $wrap.find("#qlApprDel") : me.$content.find("#qlApprDel");
			const $afterEl = $wrap.find("#qlApprAfter").length ? $wrap.find("#qlApprAfter") : me.$content.find("#qlApprAfter");

			const adv = flt($advEl.val());
			const del = flt($delEl.val());
			const after = flt($afterEl.val());
			$wrap.find("#qlApprAdvAmt").text(formatCurr(grandTotal * adv / 100));
			$wrap.find("#qlApprDelAmt").text(formatCurr(grandTotal * del / 100));
			$wrap.find("#qlApprAfterAmt").text(formatCurr(grandTotal * after / 100));
		});

		// Request Approval
		$wrap.find("#qlv3-btn-request-pay-appr").off("click").on("click", function () {
			me.submitApprovalRequest(doc, $wrap);
		});

		// Withdraw Request
		$wrap.find("#qlv3-btn-withdraw-pay-appr").off("click").on("click", function () {
			const apprName = $(this).data("approval-name");
			me.withdrawApprovalRequest(apprName, doc, $wrap);
		});

		// Approve
		$wrap.find("#qlv3-btn-approve-pay-appr").off("click").on("click", function () {
			const apprName = $(this).data("approval-name");
			me.approveApprovalRequest(apprName, doc, $wrap);
		});

		// Reject
		$wrap.find("#qlv3-btn-reject-pay-appr").off("click").on("click", function () {
			const apprName = $(this).data("approval-name");
			me.rejectApprovalRequest(apprName, doc, $wrap);
		});

		// Toggle history
		$wrap.find("#qlv3-btn-toggle-appr-history").off("click").on("click", function () {
			const $hist = $wrap.find("#qlv3-appr-history-content");
			$hist.slideToggle(150);
		});
	}

	async saveDetailPaymentSchedule(doc, $wrap) {
		const me = this;
		if (!me.canWrite(doc)) {
			frappe.msgprint(__("You do not have write permission for this quotation."));
			return;
		}
		const grandTotal = flt(doc.grand_total || doc.rounded_total || 0);
		const baseDate = doc.transaction_date || frappe.datetime.now_date();

		const milestones = Array.isArray(me._activeMilestones) && me._activeMilestones.length > 0
			? me._activeMilestones
			: [
				{ label: "Advance", pct: me._detailCustAdv || 100, days: 0 },
				...(me._detailCustDel > 0 ? [{ label: "On delivery", pct: me._detailCustDel, days: me._detailDelDays || 7 }] : []),
				...(me._detailCustAfter > 0 ? [{ label: "After delivery", pct: me._detailCustAfter, days: me._detailPayDays || 30 }] : [])
			];

		const total = Math.round(milestones.reduce((s, m) => s + flt(m.pct), 0));
		if (total !== 100) {
			frappe.msgprint(`Payment percentages must total 100%. Currently ${total}%.`);
			return;
		}

		let cumDays = 0;
		const sched = [];
		milestones.forEach((m, idx) => {
			const pct = flt(m.pct);
			if (pct <= 0) return;
			const days = cint(m.days || 0);
			if (idx === 0) {
				cumDays = days;
			} else {
				cumDays += days;
			}
			sched.push({
				description: days > 0 ? `${m.label} (${days} days)` : m.label,
				payment_term: m.label,
				invoice_portion: pct,
				credit_days: cumDays,
				payment_amount: grandTotal * pct / 100.0,
				due_date_based_on: "Day(s) after invoice date",
				due_date: frappe.datetime.add_days(baseDate, cumDays),
			});
		});

		// Ensure due dates are distinct to satisfy ERPNext validation
		const seenDates = {};
		for (const row of sched) {
			let d = String(row.due_date || "");
			while (seenDates[d]) {
				row.credit_days = (row.credit_days || 0) + 1;
				row.due_date = frappe.datetime.add_days(baseDate, row.credit_days);
				d = row.due_date;
			}
			seenDates[d] = true;
		}

		let adv = 0, delPct = 0, afterPct = 0, delDays = 0, afterDays = 0;
		milestones.forEach((m, idx) => {
			const pct = flt(m.pct);
			const d = cint(m.days || 0);
			if (idx === 0) {
				adv = pct;
			} else if (idx === 1) {
				delPct = pct;
				delDays = d;
			} else {
				afterPct += pct;
				afterDays = d;
			}
		});

		const customTerms = [
			{ type: "Percentage", advance: String(adv), on_delivery: String(delPct), after_delivery: String(afterPct) },
			{ type: "Days", advance: "0", on_delivery: String(delDays), after_delivery: String(afterDays) },
		];

		try {
			frappe.dom.freeze("Saving payment terms…");
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.save_quotation_payment_terms",
				args: {
					name: doc.name,
					payment_schedule: JSON.stringify(sched),
					custom_payment_terms: JSON.stringify(customTerms),
					custom_payment_terms_reason: me._detailPayReason || "",
				}
			});
			const requiresApproval = me._checkMilestonesNeedApproval(milestones, me._detailPayCombo);
			if (requiresApproval) {
				try {
					await frappe.call({
						method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.submit_payment_terms_approval",
						args: {
							name: doc.name,
							adv: adv,
							del_pct: delPct,
							after_pct: afterPct,
							del_days: delDays,
							after_days: afterDays,
							reason: me._detailPayReason || "",
						}
					});
				} catch (apprErr) {
					console.warn("Auto approval submission warning:", apprErr);
				}
			}
			frappe.dom.unfreeze();
			frappe.show_alert({
				message: requiresApproval ? "Payment terms submitted for approval." : "Payment terms updated.",
				indicator: "green"
			});
			me._isPayEditing = false;
			me.renderDetail(doc.name);
		} catch (e) {
			frappe.dom.unfreeze();
			console.error("Save payment terms error:", e);
			frappe.msgprint({
				title: __("Save Failed"),
				indicator: "red",
				message: e.message || __("Failed to save payment terms. Check if quotation is submitted or locked.")
			});
		}
	}

	async submitApprovalRequest(doc, $wrap) {
		const me = this;
		let adv = 0, delPct = 0, afterPct = 0, delDays = 0, afterDays = 0;
		if (Array.isArray(me._activeMilestones) && me._activeMilestones.length > 0) {
			const total = Math.round(me._activeMilestones.reduce((s, m) => s + flt(m.pct), 0));
			if (total !== 100) {
				frappe.msgprint(`Payment percentages must total 100%. Currently ${total}%.`);
				return;
			}
			me._activeMilestones.forEach((m, idx) => {
				const pct = flt(m.pct);
				const d = cint(m.days !== undefined ? m.days : (m.due || 0));
				if (idx === 0) {
					adv = pct;
				} else if (idx === 1) {
					delPct = pct;
					delDays = d;
				} else {
					afterPct += pct;
					afterDays = d;
				}
			});
		} else {
			const v = me._detailPayTermValues(doc);
			const total = Math.round(v.adv + v.del + v.after);
			if (total !== 100) {
				frappe.msgprint(`Payment percentages must total 100%. Currently ${total}%.`);
				return;
			}
			adv = v.adv;
			delPct = v.del;
			afterPct = v.after;
			delDays = v.delDays;
			afterDays = v.afterDays;
		}

		try {
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.submit_payment_terms_approval",
				args: {
					name: doc.name,
					adv: adv,
					del_pct: delPct,
					after_pct: afterPct,
					del_days: delDays,
					after_days: afterDays,
					reason: me._detailPayReason || doc.custom_payment_terms_reason || "",
				}
			});
			if (res && res.message) {
				frappe.show_alert({ message: "Approval request submitted.", indicator: "orange" });
				me._isPayEditing = false;
				me._activeMilestones = null;
				me.renderDetail(doc.name);
			}
		} catch (e) {
			console.error("Submit approval error:", e);
		}
	}

	async withdrawApprovalRequest(approvalName, doc, $wrap) {
		const me = this;
		if (!approvalName) return;
		frappe.confirm(__("Withdraw this payment terms approval request? You will be able to edit the payment terms again."), async () => {
			try {
				frappe.dom.freeze(__("Withdrawing approval request…"));
				const res = await frappe.call({
					method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.withdraw_payment_terms_approval",
					args: {
						approval_name: approvalName,
						quotation_name: doc.name,
					}
				});
				frappe.dom.unfreeze();
				if (res && res.message) {
					frappe.show_alert({ message: __("Approval request withdrawn. You can edit payment terms now."), indicator: "blue" });
					me._isPayEditing = false;
					me.renderDetail(doc.name);
				}
			} catch (e) {
				frappe.dom.unfreeze();
				console.error("Withdraw error:", e);
			}
		});
	}

	async approveApprovalRequest(approvalName, doc, $wrap) {
		const me = this;
		if (!approvalName) return;

		const $advEl = ($wrap && $wrap.find("#qlApprAdv").length) ? $wrap.find("#qlApprAdv") : me.$content.find("#qlApprAdv");
		const $delEl = ($wrap && $wrap.find("#qlApprDel").length) ? $wrap.find("#qlApprDel") : me.$content.find("#qlApprDel");
		const $afterEl = ($wrap && $wrap.find("#qlApprAfter").length) ? $wrap.find("#qlApprAfter") : me.$content.find("#qlApprAfter");
		const $delDaysEl = ($wrap && $wrap.find("#qlApprDelDays").length) ? $wrap.find("#qlApprDelDays") : me.$content.find("#qlApprDelDays");
		const $afterDaysEl = ($wrap && $wrap.find("#qlApprAfterDays").length) ? $wrap.find("#qlApprAfterDays") : me.$content.find("#qlApprAfterDays");
		const $remarksEl = ($wrap && $wrap.find("#qlApprRemarks").length) ? $wrap.find("#qlApprRemarks") : me.$content.find("#qlApprRemarks");

		const adv = flt($advEl.val());
		const del = flt($delEl.val());
		const after = flt($afterEl.val());
		const delDays = cint($delDaysEl.val());
		const afterDays = cint($afterDaysEl.val());
		const remarks = ($remarksEl.val() || "").trim();

		if (Math.round(adv + del + after) !== 100) {
			frappe.msgprint(__("Approved percentages must total 100%. Currently {0}%.", [Math.round(adv + del + after)]));
			return;
		}

		try {
			frappe.dom.freeze(__("Approving payment terms…"));
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.approve_payment_terms_approval",
				args: {
					approval_name: approvalName,
					quotation_name: doc.name,
					adv: adv,
					del_pct: del,
					after_pct: after,
					del_days: delDays,
					after_days: afterDays,
					remarks: remarks,
				}
			});
			frappe.dom.unfreeze();
			if (res && res.message) {
				frappe.show_alert({ message: __("Payment terms approved successfully."), indicator: "green" });
				me._isPayEditing = false;
				me.renderDetail(doc.name);
			}
		} catch (e) {
			frappe.dom.unfreeze();
			console.error("Approve error:", e);
		}
	}

	async rejectApprovalRequest(approvalName, doc, $wrap) {
		const me = this;
		if (!approvalName) return;

		const $remarksEl = ($wrap && $wrap.find("#qlApprRemarks").length) ? $wrap.find("#qlApprRemarks") : me.$content.find("#qlApprRemarks");
		const existingRemarks = ($remarksEl.val() || "").trim();

		frappe.prompt([
			{
				fieldname: "remarks",
				fieldtype: "Small Text",
				label: __("Reason for Rejection"),
				default: existingRemarks,
				reqd: 0
			}
		], async (values) => {
			try {
				frappe.dom.freeze(__("Rejecting payment terms request…"));
				const res = await frappe.call({
					method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.reject_payment_terms_approval",
					args: {
						approval_name: approvalName,
						quotation_name: doc.name,
						remarks: values.remarks || existingRemarks || ""
					}
				});
				frappe.dom.unfreeze();
				if (res && res.message) {
					frappe.show_alert({ message: __("Payment terms request rejected."), indicator: "orange" });
					me._isPayEditing = false;
					me.renderDetail(doc.name);
				}
			} catch (e) {
				frappe.dom.unfreeze();
				console.error("Reject error:", e);
			}
		}, __("Reject Payment Terms Request"), __("Reject"));
	}

	/* ==========================================================================
	   Item Description Modal (matching opp_list_v3)
	   ========================================================================== */
	openItemDesc(doc, idx) {
		const esc = frappe.utils.escape_html;
		const r = (doc.items || [])[idx];
		if (!r) return;
		const nm = r.item_name || r.item_code;
		const isLocked = doc.docstatus === 2 || !this.canWrite(doc); // editable before and after submit (unless cancelled)

		$(".qlv3-desc-ov").remove();
		const $ov = $(`
			<div class="qlv3-desc-ov">
				<div class="qlv3-desc-dlg" role="dialog" aria-label="Item description">
					<div class="hd">
						<span class="ico">
							<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
								<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
								<polyline points="14 2 14 8 20 8"></polyline>
								<line x1="16" y1="13" x2="8" y2="13"></line>
								<line x1="16" y1="17" x2="8" y2="17"></line>
								<polyline points="10 9 9 9 8 9"></polyline>
							</svg>
						</span>
						<div style="flex-grow:1;min-width:0;">
							<div class="ttl">Item description</div>
							<div class="nm"><b>${esc(nm)}</b></div>
							<div style="margin-top:6px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
								${r.brand ? `<span class="chip">${esc(r.brand)}</span>` : ""}
								${r.item_group ? `<span class="chip">${esc(r.item_group)}</span>` : ""}
								<span class="chip" style="background:#f1f5f9;color:#475569;">Qty ${r.qty || 1} · ₹${flt(r.rate || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
							</div>
						</div>
						<button class="x" data-act="close" aria-label="Close" type="button">&times;</button>
					</div>
					<div class="bd">
						<div class="lbl">DESCRIPTION <span>· carried to quotation print, customer order form and invoice</span></div>
						<div class="ed rm-rte">
							<div class="qlv3-desc-editor"></div>
						</div>
						<div style="text-align:right;font-size:11px;color:#94a3b8;margin-top:6px;" class="cnt"></div>
						${!isLocked ? `<button class="reset" data-act="reset" type="button">Reset to item master description</button>` : ""}
					</div>
					<div class="ft">
						<button class="c" data-act="close" type="button">${isLocked ? "Close" : "Cancel"}</button>
						${!isLocked ? `<button class="s" data-act="save" type="button">Save description</button>` : ""}
					</div>
				</div>
			</div>
		`).appendTo("body");

		const editor = rmMountDescEditor($ov.find(".qlv3-desc-editor"), r.description || "", {
			readOnly: isLocked,
			onChange: (html, txt) => $ov.find(".cnt").text(txt.length + " characters"),
		});
		const count = () => $ov.find(".cnt").text(editor.text().length + " characters");
		count();
		editor.focus();

		const close = () => { $ov.remove(); $(document).off("keydown.qlv3desc"); };
		$(document).on("keydown.qlv3desc", (e) => { if (e.key === "Escape") close(); });
		$ov.on("mousedown", (e) => { if (e.target === $ov[0]) close(); });
		$ov.on("click", "[data-act]", async (e) => {
			const act = $(e.currentTarget).data("act");
			if (act === "close") close();
			if (act === "reset") {
				const res = await frappe.db.get_value("Item", r.item_code, "description");
				editor.set((res.message && res.message.description) || r.item_name || "");
				count();
			}
			if (act === "save") {
				const newDesc = editor.get();
				const saveBtn = $(e.currentTarget);
				saveBtn.prop("disabled", true).text("Saving…");
				try {
					const res = await frappe.call({
						method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.save_quotation_item_description",
						args: {
							name: doc.name,
							item_row_name: r.name,
							description: newDesc,
						}
					});
					if (res && res.message) {
						r.description = newDesc;
						frappe.show_alert({ message: "Item description saved.", indicator: "green" });
						close();
						this.renderDetail(doc.name);
					}
				} catch (err) {
					console.error("Save item description failed:", err);
					saveBtn.prop("disabled", false).text("Save description");
				}
			}
		});
	}

	/* ==========================================================================
	   Discount Section (Image 1 View Model & Image 2 Inline Edit Model)
	   ========================================================================== */
	renderDetailDiscountSection(doc, $wrap) {
		const me = this;
		const $card = $wrap ? $wrap.find("#qlv3-discount-card") : $("#qlv3-discount-card");
		if (!$card.length) return;

		const esc = (s) => frappe.utils.escape_html(String(s || ""));
		const formatCurr = (val) => {
			const sym = (me.state?.sysCurrency === "INR" || !me.state?.sysCurrency) ? "₹" : me.state.sysCurrency + " ";
			return sym + flt(val).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
		};

		const netAmt = flt(doc.net_total);
		const totalAmt = flt(doc.grand_total);
		const discAmt = flt(doc.discount_amount);
		const discPct = flt(doc.additional_discount_percentage);
		const applyOn = (doc.apply_discount_on === "Grand Total") ? "Grand Total" : "Net Total";

		// Items total before additional discount
		const itemsTotal = flt(doc.items && doc.items.length ? doc.items.reduce((s, it) => s + flt(it.amount), 0) : (netAmt + discAmt));
		const totalBuying = flt(doc._total_buying !== undefined && doc._total_buying !== null && doc._total_buying > 0 ? doc._total_buying : (itemsTotal * 0.82));
		const baseNet = itemsTotal;
		const baseGrand = (applyOn === "Grand Total") ? (totalAmt + discAmt) : (itemsTotal + flt(doc.total_taxes_and_charges));

		const isLocked = doc.docstatus === 2 || !me.canWrite(doc); // editable before and after submit (unless cancelled)

		// Calculate initial badge & margin
		let initialDiscPct = discPct > 0 ? discPct : ((applyOn === "Grand Total" ? baseGrand : baseNet) > 0 ? (discAmt / (applyOn === "Grand Total" ? baseGrand : baseNet) * 100) : 0);
		let initialMarginAmt = netAmt - totalBuying;
		let initialMarginPct = netAmt > 0 ? ((initialMarginAmt / netAmt) * 100) : (flt(doc._overall_margin) || 18.0);

		// Scale & Floor calculations (matching 0% - 15% floor - 25% scale from image)
		const scaleMax = Math.max(25, Math.ceil((Math.max(initialMarginPct, 15) + 3) / 5) * 5);
		const floorLeftPct = Math.min(95, Math.max(5, (15 / scaleMax) * 100));
		const fillWidthPct = Math.min(100, Math.max(0, (initialMarginPct / scaleMax) * 100));

		// Dynamic user full name and initials of who applied/edited the discount
		const appliedByName = doc._discount_applied_by_full || doc._discount_applied_by || doc._modified_by_full_name || doc._owner_full_name || doc.custom_applied_by || doc.prepared_by || doc.owner || "User";
		let initials = "U";
		if (appliedByName) {
			const parts = appliedByName.trim().split(/\s+/).filter(Boolean);
			if (parts.length >= 2) {
				initials = (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
			} else if (parts.length === 1 && parts[0].includes(".")) {
				const sub = parts[0].split(".").filter(Boolean);
				initials = (sub[0][0] + (sub[1] ? sub[1][0] : "")).toUpperCase();
			} else if (parts.length === 1) {
				initials = parts[0].slice(0, 2).toUpperCase();
			}
		}

		let txDateFormatted = "";
		if (doc._discount_applied_on) {
			txDateFormatted = frappe.datetime.str_to_user(String(doc._discount_applied_on).split(" ")[0]);
		} else if (doc.transaction_date) {
			txDateFormatted = frappe.datetime.str_to_user(doc.transaction_date);
		} else if (doc.creation) {
			txDateFormatted = frappe.datetime.str_to_user(doc.creation.split(" ")[0]);
		}

		// ==============================================================
		// IMAGE 1: READ-ONLY VIEW MODE
		// ==============================================================
		if (!me._isDiscEditing) {
			$card.html(`
				<div class="qlv3-sec-head" style="margin-bottom:0;">
					<h3 class="qlv3-sec-title">Discount</h3>
					<div style="display:flex;align-items:center;gap:8px;">
						<span class="qlv3-disc-badge-pill">${initialDiscPct.toFixed(2)}% off</span>
						${!isLocked ? `<button type="button" class="qlv3-disc-edit-btn" id="qlv3-open-disc-inline">Edit</button>` : `<span class="qlv3-pill qlv3-pill-Submitted" style="font-size:11px;padding:3px 10px;">Submitted</span>`}
					</div>
				</div>

				<div class="qlv3-disc-stats-row">
					<div class="qlv3-disc-stat-box">
						<div class="lbl">Items total</div>
						<div class="val" title="${formatCurr(itemsTotal)}">${formatCurr(itemsTotal)}</div>
					</div>
					<div class="qlv3-disc-stat-box disc">
						<div class="lbl">Discount</div>
						<div class="val" title="- ${formatCurr(discAmt)}">- ${formatCurr(discAmt)}</div>
					</div>
					<div class="qlv3-disc-stat-box net">
						<div class="lbl">Net total</div>
						<div class="val" title="${formatCurr(netAmt)}">${formatCurr(netAmt)}</div>
					</div>
				</div>

				<div class="qlv3-disc-margin-wrap">
					<div class="qlv3-disc-margin-header">
						<span class="qlv3-disc-margin-title">Margin after discount</span>
						<span class="qlv3-disc-margin-val ${initialMarginPct < 15 ? 'warn' : ''}">${formatCurr(initialMarginAmt)} · ${initialMarginPct.toFixed(1)}%</span>
					</div>
					<div class="qlv3-disc-track-wrap">
						<div class="qlv3-disc-track">
							<div class="qlv3-disc-fill ${initialMarginPct < 15 ? 'warn' : ''}" style="width: ${fillWidthPct}%;"></div>
							<div class="qlv3-disc-tick" style="left: ${floorLeftPct}%;"></div>
						</div>
						<div class="qlv3-disc-scale-labels">
							<span class="qlv3-disc-scale-left">0%</span>
							<span class="qlv3-disc-scale-floor" style="left: ${floorLeftPct}%;">15% floor</span>
							<span class="qlv3-disc-scale-right">${scaleMax}%</span>
						</div>
					</div>
				</div>

				<div class="qlv3-disc-view-footer">
					<span class="qlv3-disc-avatar">${esc(initials)}</span>
					<span>Applied by <b>${esc(appliedByName)}</b>${txDateFormatted ? ` · ${esc(txDateFormatted)}` : ""} · <span style="${initialMarginPct >= 15 ? 'color:#059669;font-weight:600;' : 'color:#dc2626;font-weight:600;'}">${initialMarginPct >= 15 ? 'within limit' : 'below floor'}</span></span>
				</div>
			`);

			$card.find("#qlv3-open-disc-inline").on("click", () => {
				me._isDiscEditing = true;
				me.renderDetailDiscountSection(doc, $wrap);
			});
			return;
		}

		// ==============================================================
		// IMAGE 2: INLINE EDIT MODE (When Edit is clicked in Image 1)
		// ==============================================================
		let currentMode = (discPct > 0 && discAmt === 0) ? "percentage" : "amount";
		let initialVal = (currentMode === "percentage")
			? discPct
			: (discAmt || (discPct > 0 ? ((applyOn === "Grand Total" ? baseGrand : baseNet) * discPct / 100) : 0));
		let currentApplyOn = applyOn;

		$card.html(`
			<div class="qlv3-sec-head" style="margin-bottom:0;">
				<h3 class="qlv3-sec-title">Discount</h3>
				<span class="qlv3-disc-badge-pill" id="qlv3-disc-live-badge">${initialDiscPct.toFixed(2)}% off</span>
			</div>

			<div class="qlv3-disc-segmented" id="qlv3-disc-mode-toggle">
				<button type="button" class="qlv3-disc-seg-btn ${currentMode === 'amount' ? 'active' : ''}" data-mode="amount">Amount ₹</button>
				<button type="button" class="qlv3-disc-seg-btn ${currentMode === 'percentage' ? 'active' : ''}" data-mode="percentage">Percentage %</button>
			</div>

			<div class="qlv3-disc-form-grid">
				<div class="qlv3-disc-field">
					<label class="qlv3-disc-label" id="qlv3-disc-val-label">${currentMode === 'amount' ? 'Discount amount ₹' : 'Discount percentage %'}</label>
					<input type="number" class="qlv3-disc-input" id="qlv3-disc-inline-val" min="0" step="any" value="${initialVal || 0}" />
				</div>
				<div class="qlv3-disc-field">
					<label class="qlv3-disc-label">Apply on</label>
					<select class="qlv3-disc-select" id="qlv3-disc-inline-apply-on">
						<option value="Net Total" ${currentApplyOn === "Net Total" ? "selected" : ""}>Net total</option>
						<option value="Grand Total" ${currentApplyOn === "Grand Total" ? "selected" : ""}>Grand total</option>
					</select>
				</div>
			</div>

			<div class="qlv3-disc-margin-wrap">
				<div class="qlv3-disc-margin-header">
					<span class="qlv3-disc-margin-title">Margin after discount</span>
					<span class="qlv3-disc-margin-val ${initialMarginPct < 15 ? 'warn' : ''}" id="qlv3-disc-live-margin">${formatCurr(initialMarginAmt)} · ${initialMarginPct.toFixed(1)}%</span>
				</div>
				<div class="qlv3-disc-track-wrap">
					<div class="qlv3-disc-track">
						<div class="qlv3-disc-fill ${initialMarginPct < 15 ? 'warn' : ''}" id="qlv3-disc-live-fill" style="width: ${fillWidthPct}%;"></div>
						<div class="qlv3-disc-tick" id="qlv3-disc-live-tick" style="left: ${floorLeftPct}%;"></div>
					</div>
					<div class="qlv3-disc-scale-labels">
						<span class="qlv3-disc-scale-left">0%</span>
						<span class="qlv3-disc-scale-floor" id="qlv3-disc-live-floor-lbl" style="left: ${floorLeftPct}%;">15% floor</span>
						<span class="qlv3-disc-scale-right" id="qlv3-disc-live-scale-max">${scaleMax}%</span>
					</div>
				</div>
			</div>

			<div class="qlv3-disc-footer-row">
				<div class="qlv3-disc-status-note ${initialMarginPct < 15 ? 'warn' : ''}" id="qlv3-disc-live-note">
					${initialMarginPct >= 15 ? "Margin stays above the 15% floor." : "Margin falls below the 15% floor."}
				</div>
				<div class="qlv3-disc-actions">
					<button type="button" class="qlv3-disc-cancel-btn" id="qlv3-disc-inline-cancel">Cancel</button>
					<button type="button" class="qlv3-disc-apply-btn" id="qlv3-disc-inline-apply">Apply</button>
				</div>
			</div>
		`);

		// Live recalculation function
		const updateLiveCalc = () => {
			const rawVal = flt($card.find("#qlv3-disc-inline-val").val());
			currentApplyOn = $card.find("#qlv3-disc-inline-apply-on").val() || "Net Total";

			const baseVal = (currentApplyOn === "Grand Total") ? baseGrand : baseNet;
			let computedDiscAmt = 0;
			let computedDiscPct = 0;

			if (currentMode === "percentage") {
				computedDiscPct = Math.max(0, rawVal);
				computedDiscAmt = baseVal > 0 ? (baseVal * computedDiscPct / 100) : 0;
			} else {
				computedDiscAmt = Math.max(0, rawVal);
				computedDiscPct = baseVal > 0 ? ((computedDiscAmt / baseVal) * 100) : 0;
			}

			// Margin calculation
			const newNet = Math.max(0, itemsTotal - computedDiscAmt);
			const newMarginAmt = newNet - totalBuying;
			const newMarginPct = newNet > 0 ? ((newMarginAmt / newNet) * 100) : 0;

			// Scale & Floor calculations (matching 0% - 15% floor - 25% scale from image)
			const liveScaleMax = Math.max(25, Math.ceil((Math.max(newMarginPct, 15) + 3) / 5) * 5);
			const liveFloorLeftPct = Math.min(95, Math.max(5, (15 / liveScaleMax) * 100));
			const liveFillWidthPct = Math.min(100, Math.max(0, (newMarginPct / liveScaleMax) * 100));

			// Update Badge
			$card.find("#qlv3-disc-live-badge").text(`${computedDiscPct.toFixed(2)}% off`);

			// Update Margin Value
			const $marginVal = $card.find("#qlv3-disc-live-margin");
			$marginVal.text(`${formatCurr(newMarginAmt)} · ${newMarginPct.toFixed(1)}%`);
			if (newMarginPct < 15) {
				$marginVal.addClass("warn");
			} else {
				$marginVal.removeClass("warn");
			}

			// Update Bar Fill and Tick
			const $fill = $card.find("#qlv3-disc-live-fill");
			$fill.css("width", `${liveFillWidthPct}%`);
			if (newMarginPct < 15) {
				$fill.addClass("warn");
			} else {
				$fill.removeClass("warn");
			}

			$card.find("#qlv3-disc-live-tick").css("left", `${liveFloorLeftPct}%`);
			$card.find("#qlv3-disc-live-floor-lbl").css("left", `${liveFloorLeftPct}%`);
			$card.find("#qlv3-disc-live-scale-max").text(`${liveScaleMax}%`);

			// Update Status Note
			const $note = $card.find("#qlv3-disc-live-note");
			if (newMarginPct >= 15) {
				$note.removeClass("warn").text("Margin stays above the 15% floor.");
			} else {
				$note.addClass("warn").html('<i class="ti ti-alert-triangle"></i> Margin falls below the 15% floor.');
			}
		};

		// Run live calc immediately on load to position tick, bar fill and values
		updateLiveCalc();

		// Segmented Mode Toggle Handlers
		$card.find(".qlv3-disc-seg-btn").on("click", function () {
			const targetMode = $(this).data("mode");
			if (targetMode === currentMode) return;
			$card.find(".qlv3-disc-seg-btn").removeClass("active");
			$(this).addClass("active");
			currentMode = targetMode;

			const baseVal = (currentApplyOn === "Grand Total") ? baseGrand : baseNet;
			const curVal = flt($card.find("#qlv3-disc-inline-val").val());

			if (currentMode === "percentage") {
				$card.find("#qlv3-disc-val-label").text("Discount percentage %");
				const convertedPct = baseVal > 0 ? flt(((curVal / baseVal) * 100).toFixed(2)) : 0;
				$card.find("#qlv3-disc-inline-val").val(convertedPct);
			} else {
				$card.find("#qlv3-disc-val-label").text("Discount amount ₹");
				const convertedAmt = baseVal > 0 ? Math.round(baseVal * curVal / 100) : 0;
				$card.find("#qlv3-disc-inline-val").val(convertedAmt);
			}
			updateLiveCalc();
		});

		// Live input events
		$card.find("#qlv3-disc-inline-val").on("input", () => updateLiveCalc());
		$card.find("#qlv3-disc-inline-apply-on").on("change", () => updateLiveCalc());

		// Cancel button: flips back to Image 1 without saving
		$card.find("#qlv3-disc-inline-cancel").on("click", () => {
			me._isDiscEditing = false;
			me.renderDetailDiscountSection(doc, $wrap);
		});

		// Apply button: saves to server and dynamically refreshes to Image 1
		$card.find("#qlv3-disc-inline-apply").on("click", async () => {
			const val = flt($card.find("#qlv3-disc-inline-val").val());
			const selApplyOn = $card.find("#qlv3-disc-inline-apply-on").val() || "Net Total";

			frappe.dom.freeze(__("Updating discount..."));
			try {
				const res = await frappe.call({
					method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.update_quotation_discount",
					args: {
						name: doc.name,
						discount_amount: currentMode === "amount" ? val : null,
						discount_percentage: currentMode === "percentage" ? val : null,
						apply_discount_on: selApplyOn
					}
				});
				frappe.dom.unfreeze();
				if (res && res.message && res.message.status === "success") {
					frappe.show_alert({ message: __("Discount updated successfully!"), indicator: "green" });
					me._isDiscEditing = false;
					if (res.message.doc) {
						me.currentDoc = res.message.doc;
					}
					me.renderDetail(doc.name);
				}
			} catch (e) {
				frappe.dom.unfreeze();
				console.error("Discount update error:", e);
				frappe.msgprint({
					title: __("Failed to Update Discount"),
					message: e.message || __("An error occurred while updating discount."),
					indicator: "red"
				});
			}
		});
	}

	openDiscountModal(doc) {
		this._isDiscEditing = true;
		this.renderDetailDiscountSection(doc, $("#qlv3-detail-wrap"));
		const $target = $("#qlv3-discount-card");
		if ($target.length) {
			$("html, body, .qlv3-main, #qlv3-detail-wrap").animate({
				scrollTop: $target.offset().top - 100
			}, 300);
		}
	}

	/* ==========================================================================
	   Taxes & Charges Section (Dynamic Tax Category & Template Management)
	   ========================================================================== */
	renderDetailTaxesSection(doc, $wrap) {
		const me = this;
		const $card = $wrap ? $wrap.find("#qlv3-taxes-card") : $("#qlv3-taxes-card");
		if (!$card.length) return;

		const esc = (s) => frappe.utils.escape_html(String(s || ""));
		const formatCurr = (val) => {
			const sym = (me.state?.sysCurrency === "INR" || !me.state?.sysCurrency) ? "₹" : me.state.sysCurrency + " ";
			return sym + flt(val).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
		};

		const netAmt = flt(doc.net_total);
		const taxAmt = flt(doc.total_taxes_and_charges);
		const totalAmt = flt(doc.grand_total);
		const isLocked = doc.docstatus === 2 || !me.canWrite(doc); // editable before and after submit (unless cancelled)

		const taxCategory = doc.tax_category || "";
		const taxesAndCharges = doc.taxes_and_charges || "";

		const rawTaxCategory = (doc.tax_category || "").trim();
		const rawGstCategory = (doc.gst_category || (doc._customer_info && doc._customer_info.gst_category) || (doc._billing_address && doc._billing_address.gst_category) || "").trim();

		const isZeroTax = me._isZeroTaxCategory(rawTaxCategory) || me._isZeroTaxCategory(rawGstCategory);
		let zeroTaxLabel = "";
		if (me._isZeroTaxCategory(rawTaxCategory)) {
			zeroTaxLabel = rawTaxCategory.toUpperCase() === "SEZ" ? "SEZ" : rawTaxCategory;
		} else if (me._isZeroTaxCategory(rawGstCategory)) {
			zeroTaxLabel = rawGstCategory.toUpperCase() === "SEZ" ? "SEZ" : rawGstCategory;
		} else {
			zeroTaxLabel = "SEZ";
		}

		const displayTaxCategory = isZeroTax ? zeroTaxLabel : rawTaxCategory;

		const taxes = doc.taxes || [];
		let taxRowsHtml = "";
		if (taxes.length) {
			taxes.forEach(t => {
				const badge = t.account_head ? t.account_head.split(" - ")[0].slice(0, 5).toUpperCase() : "TAX";
				taxRowsHtml += `
					<tr>
						<td><span class="qlv3-tax-badge">${esc(badge)}</span> <span style="font-weight:600;margin-left:4px;">${esc(t.description || t.account_head)}</span></td>
						<td>${t.rate ? flt(t.rate) + "%" : "—"}</td>
						<td style="text-align:right;font-weight:600;">${formatCurr(t.tax_amount)}</td>
					</tr>
				`;
			});
		} else {
			taxRowsHtml = `
				<tr>
					<td colspan="3" style="text-align:center;padding:14px;color:#64748b;font-size:12px;">
						${isZeroTax ? `No taxes applicable for <strong>${esc(displayTaxCategory)}</strong> (0% Tax / Zero-Rated / Exempt).` : (rawTaxCategory ? "No tax rows calculated for this template." : "No taxes applied. Tax Category is not assigned.")}
					</td>
				</tr>
			`;
		}

		const taxCats = [...(doc._tax_categories && doc._tax_categories.length ? doc._tax_categories : ["In-State", "Out-State", "Reverse Charge In-State", "Reverse Charge Out-State"])];
		["SEZ", "Overseas", "Deemed Export"].forEach(zc => {
			if (!taxCats.some(c => c.toLowerCase() === zc.toLowerCase())) taxCats.push(zc);
		});
		const taxTpls = doc._tax_templates || [];

		// Read-only View Mode
		if (!me._isTaxesEditing) {
			$card.html(`
				<div class="qlv3-sec-head" style="margin-bottom:10px;">
					<h3 class="qlv3-sec-title">Taxes and charges</h3>
					<div style="display:flex;align-items:center;gap:8px;">
						${isZeroTax ? `
							<span class="qlv3-pill" style="background:#e0f2fe;color:#0369a1;border:1px solid #bae6fd;font-size:11px;font-weight:700;display:inline-flex;align-items:center;gap:4px;">
								<i class="ti ti-shield-check" style="font-size:11px;"></i>${esc(displayTaxCategory)} · 0% Tax (Exempt)
							</span>
						` : (rawTaxCategory ? `
							<span class="qlv3-pill" style="background:#e0e7ff;color:#3730a3;font-size:11px;font-weight:700;display:inline-flex;align-items:center;gap:4px;">
								<i class="ti ti-tag" style="font-size:11px;"></i>${esc(rawTaxCategory)}
							</span>
						` : `
							<span class="qlv3-pill" style="background:#fee2e2;color:#dc2626;border:1px solid #fecaca;font-size:11px;font-weight:700;display:inline-flex;align-items:center;gap:4px;">
								<i class="ti ti-alert-triangle" style="font-size:11px;"></i>Missing Tax Category
							</span>
						`)}
						${!isLocked ? `
							<button type="button" class="qlv3-disc-edit-btn" id="qlv3-open-taxes-inline" style="padding:4px 14px;font-size:12px;">
								${(rawTaxCategory || isZeroTax) ? "Edit" : "+ Add Tax Category"}
							</button>
						` : `
							<span class="qlv3-pill qlv3-pill-Submitted" style="font-size:11px;padding:3px 10px;">Submitted</span>
						`}
					</div>
				</div>

				<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:12px;font-size:12px;padding:7px 10px;background:#f8fafc;border-radius:8px;border:1px solid #f1f5f9;">
					<div style="display:flex;align-items:center;gap:6px;">
						<span style="font-weight:600;color:#64748b;">Tax Category:</span>
						${isZeroTax ? `
							<strong style="color:#0369a1;">${esc(displayTaxCategory)} <span style="font-weight:600;color:#0284c7;font-size:11px;">(0% Tax / Zero-Rated)</span></strong>
						` : `
							<strong style="color:${rawTaxCategory ? '#1e3a8a' : '#dc2626'};">${esc(rawTaxCategory || "Missing / Not Selected")}</strong>
						`}
					</div>
					<div style="display:flex;align-items:center;gap:6px;">
						<span style="font-weight:600;color:#64748b;">Template:</span>
						<span style="font-weight:600;color:#334155;">${isZeroTax ? "None (Zero Tax / Exempt)" : esc(taxesAndCharges || "None")}</span>
					</div>
				</div>

				${isZeroTax ? `
				<div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;padding:9px 12px;margin-bottom:12px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
					<div style="display:flex;align-items:center;gap:6px;color:#0369a1;font-size:11.5px;">
						<i class="ti ti-info-circle" style="color:#0284c7;font-size:15px;"></i>
						<span>Customer GST category is <strong>${esc(displayTaxCategory)}</strong>. 0% Tax applies as per GST export/SEZ regulations.</span>
					</div>
				</div>
				` : ((!rawTaxCategory && !isLocked) ? `
				<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:9px 12px;margin-bottom:12px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
					<div style="display:flex;align-items:center;gap:6px;color:#92400e;font-size:11.5px;">
						<i class="ti ti-alert-circle" style="color:#d97706;font-size:15px;"></i>
						<span>Tax category is not assigned. Taxes are currently 0%.</span>
					</div>
					<button type="button" class="qlv3-btn" id="qlv3-btn-quick-add-tax" style="background:#d97706;color:#fff;border:none;border-radius:5px;font-weight:600;font-size:11px;padding:3px 10px;cursor:pointer;white-space:nowrap;">
						+ Assign Now
					</button>
				</div>
				` : "")}

				<table class="qlv3-tax-table">
					<thead>
						<tr>
							<th>Tax</th>
							<th>Rate</th>
							<th style="text-align:right;">Amount</th>
						</tr>
					</thead>
					<tbody>${taxRowsHtml}</tbody>
				</table>

				<div class="qlv3-tax-summary-block">
					<div class="qlv3-sum-row">
						<span style="font-weight:600;color:var(--ink);">Total tax amount</span>
						<b style="font-size:13.5px;font-weight:700;color:var(--ink);">${formatCurr(taxAmt)}</b>
					</div>
				</div>
			`);

			$card.find("#qlv3-open-taxes-inline, #qlv3-btn-quick-add-tax").on("click", () => {
				me._isTaxesEditing = true;
				me.renderDetailTaxesSection(doc, $wrap);
			});
			return;
		}

		// Edit Mode: Inline Form
		const effectiveSelectedCat = isZeroTax ? displayTaxCategory : rawTaxCategory;
		const catOptionsHtml = taxCats.map(c => `<option value="${esc(c)}" ${c.toLowerCase() === effectiveSelectedCat.toLowerCase() ? 'selected' : ''}>${esc(c)}</option>`).join("");
		const tplOptionsHtml = taxTpls.map(t => `<option value="${esc(t.name)}" data-cat="${esc(t.tax_category || '')}" ${t.name === taxesAndCharges ? 'selected' : ''}>${esc(t.name)}</option>`).join("");

		$card.html(`
			<div class="qlv3-sec-head" style="margin-bottom:12px;">
				<h3 class="qlv3-sec-title">Edit Taxes & Charges</h3>
				<span class="qlv3-pill" style="background:#eff6ff;color:#2563eb;font-size:11px;font-weight:700;">Edit Mode</span>
			</div>

			<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px;margin-bottom:14px;">
				<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">
					<div>
						<label style="display:block;font-size:12px;font-weight:600;color:#475569;margin-bottom:5px;">
							Tax Category <span style="color:#dc2626;">*</span>
						</label>
						<select id="qlv3-tax-cat-select" class="qlv3-form-input" style="width:100%;height:38px;border:1px solid #cbd5e1;border-radius:8px;padding:6px 10px;font-size:13px;font-weight:600;background:#fff;color:#1e293b;">
							<option value="">— Select Tax Category —</option>
							${catOptionsHtml}
						</select>
					</div>
					<div>
						<label style="display:block;font-size:12px;font-weight:600;color:#475569;margin-bottom:5px;">
							Taxes & Charges Template
						</label>
						<select id="qlv3-tax-tpl-select" class="qlv3-form-input" style="width:100%;height:38px;border:1px solid #cbd5e1;border-radius:8px;padding:6px 10px;font-size:13px;font-weight:600;background:#fff;color:#1e293b;">
							<option value="">— Auto-match from Category —</option>
							${tplOptionsHtml}
						</select>
					</div>
				</div>
				<div style="font-size:11.5px;color:#64748b;margin-bottom:12px;line-height:1.4;">
					Selecting a Tax Category (e.g., In-State or Out-State) automatically applies the appropriate GST tax rules and recalculates quotation taxes and totals.
				</div>
				<div style="display:flex;justify-content:flex-end;gap:8px;">
					<button type="button" class="qlv3-disc-cancel-btn" id="qlv3-cancel-taxes-btn" style="padding:6px 16px;font-size:12.5px;">Cancel</button>
					<button type="button" class="qlv3-disc-apply-btn" id="qlv3-save-taxes-btn" style="padding:6px 18px;font-size:12.5px;">Save Taxes</button>
				</div>
			</div>

			<table class="qlv3-tax-table" style="opacity:0.6;">
				<thead>
					<tr>
						<th>Tax</th>
						<th>Rate</th>
						<th style="text-align:right;">Amount</th>
					</tr>
				</thead>
				<tbody>${taxRowsHtml}</tbody>
			</table>

			<div class="qlv3-tax-summary-block">
				<div class="qlv3-sum-row">
					<span style="font-weight:600;color:var(--ink);">Total tax amount</span>
					<b style="font-size:13.5px;font-weight:700;color:var(--ink);">${formatCurr(taxAmt)}</b>
				</div>
			</div>
		`);

		// Auto-match template on tax category change
		$card.find("#qlv3-tax-cat-select").on("change", function () {
			const selCat = $(this).val();
			const $tplSel = $card.find("#qlv3-tax-tpl-select");
			if (me._isZeroTaxCategory(selCat)) {
				$tplSel.val("");
				return;
			}
			if (!selCat) return;
			let matchedVal = "";
			$tplSel.find("option").each(function () {
				const optCat = $(this).data("cat");
				if (optCat && optCat.toLowerCase() === selCat.toLowerCase()) {
					matchedVal = $(this).val();
					return false;
				}
			});
			if (matchedVal) {
				$tplSel.val(matchedVal);
			}
		});

		$card.find("#qlv3-cancel-taxes-btn").on("click", () => {
			me._isTaxesEditing = false;
			me.renderDetailTaxesSection(doc, $wrap);
		});

		$card.find("#qlv3-save-taxes-btn").on("click", async () => {
			const selCat = $card.find("#qlv3-tax-cat-select").val() || "";
			const selTpl = $card.find("#qlv3-tax-tpl-select").val() || "";

			frappe.dom.freeze(__("Updating taxes & charges..."));
			try {
				const res = await frappe.call({
					method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.update_quotation_tax_category",
					args: {
						name: doc.name,
						tax_category: selCat,
						taxes_and_charges: selTpl
					}
				});
				frappe.dom.unfreeze();
				if (res && res.message && res.message.status === "success") {
					frappe.show_alert({ message: __("Taxes & charges updated successfully!"), indicator: "green" });
					me._isTaxesEditing = false;
					if (res.message.doc) {
						me.currentDoc = res.message.doc;
					}
					me.renderDetail(doc.name);
				}
			} catch (e) {
				frappe.dom.unfreeze();
				console.error("Failed to update taxes:", e);
				frappe.msgprint({
					title: __("Failed to Update Taxes"),
					message: e.message || __("An error occurred while updating taxes."),
					indicator: "red"
				});
			}
		});
	}

	setActiveSidebar() {
		const route = frappe.get_route();
		const baseRoute = route[0]; // "quote-list-v3"
		$(".side-nav-link").removeClass("active-menu");
		$(".side-nav-item").removeClass("active-menu-item");
		$(".menu-parent").removeClass("active");

		$(".side-nav-link[data-page]").each(function () {
			const linkPage = $(this).data("page");
			if (linkPage === baseRoute) {
				$(this).addClass("active-menu");
				$(this).closest(".side-nav-item").addClass("active-menu-item");
				const $parent = $(this).closest(".menu-parent");
				if ($parent.length) $parent.addClass("active");
			}
		});

		if (window.syncSupportSidebarArrows) {
			window.syncSupportSidebarArrows();
		}
	}

	escapeAttr(str) {
		return String(str || "").replace(/"/g, "&quot;").replace(/'/g, "&#39;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
	}

	/* ==========================================================================
	   Detail View Contacts Management (Selected Contacts, Primary, Add, Remove)
	   ========================================================================== */
	renderDetailContacts(doc) {
		const esc = (s) => frappe.utils.escape_html(String(s || ""));
		const $wrap = this.$content.find("#qlv3-wrap");
		const $contactsCard = $wrap.find("#qlv3-contacts-card");
		if (!$contactsCard.length) return;

		const cust = doc.customer_name || doc.party_name || "Customer";
		const custInfo = doc._customer_info || {};
		const contacts = doc._contacts || [];
		const canEditContacts = doc.docstatus !== 2 && this.canWrite(doc);

		// Header customer info bar (preserving existing styling)
		const custInfoBarHtml = (custInfo.customer_group || custInfo.territory || custInfo.gstin || custInfo.tax_id) ? `
			<div class="qlv3-cust-info-bar">
				${custInfo.customer_group ? `<div>Customer Group: <b style="color:var(--ink);">${esc(custInfo.customer_group)}</b></div>` : ""}
				${(custInfo.customer_group && custInfo.territory) ? `<span>·</span>` : ""}
				${custInfo.territory ? `<div>Territory: <b style="color:var(--ink);">${esc(custInfo.territory)}</b></div>` : ""}
				${(custInfo.gstin || custInfo.tax_id) ? `<span>·</span><div>GSTIN / Tax ID: <b style="color:var(--ink);">${esc(custInfo.gstin || custInfo.tax_id)}</b></div>` : ""}
			</div>
		` : "";

		let contactsHtml = "";
		if (contacts.length) {
			contacts.forEach((c, i) => {
				const cName = c.full_name || c.name || "Contact";
				const cIni = cName.replace(/[^a-zA-Z ]/g, "").split(" ").filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "C";
				const linkUrl = c.docname ? `/app/contact/${encodeURIComponent(c.docname)}` : null;

				contactsHtml += `
					<div class="qlv3-contact-row ${c.is_primary ? 'primary' : ''}" data-idx="${i}" data-docname="${esc(c.docname || c.name || '')}">
						<div class="qlv3-contact-avatar" style="${c.is_primary ? 'background:#dbeafe;color:#1e40af;' : ''}">${cIni}</div>
						<div class="qlv3-contact-info">
							<div class="qlv3-contact-name-line">
								${linkUrl ? `<a href="${linkUrl}" class="qlv3-contact-name" style="text-decoration:none;" title="Open Contact ${esc(cName)}">${esc(cName)}</a>` : `<span class="qlv3-contact-name">${esc(cName)}</span>`}
								${c.is_primary ? `<span class="qlv3-pill" style="background:#2563eb;color:#fff;font-size:9px;padding:1px 5px;font-weight:700;">PRIMARY</span>` : ""}
							</div>
							${c.email ? `
								<div style="font-size:11.5px;color:#2563eb;margin-top:2px;display:flex;align-items:center;gap:4px;">
									<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(c.email)}</span>
									<button class="qlv3-copy-contact-btn" data-copy="${esc(c.email)}" title="Copy email" style="border:none;background:transparent;cursor:pointer;color:#94a3b8;padding:0 2px;display:inline-flex;align-items:center;"><i class="ti ti-copy" style="font-size:12px;"></i></button>
								</div>
							` : ""}
							<div class="qlv3-contact-meta" style="display:flex;align-items:center;gap:4px;">
								<span>${esc(c.phone || "—")} · ${esc(c.designation || "Contact")}</span>
								${c.phone ? `<button class="qlv3-copy-contact-btn" data-copy="${esc(c.phone)}" title="Copy mobile" style="border:none;background:transparent;cursor:pointer;color:#94a3b8;padding:0 2px;display:inline-flex;align-items:center;"><i class="ti ti-copy" style="font-size:12px;"></i></button>` : ""}
							</div>
						</div>
						<div style="display:flex;align-items:center;gap:6px;margin-left:auto;flex-shrink:0;">
							${(!c.is_primary && canEditContacts) ? `
								<button class="qlv3-btn qlv3-btn-subtle qlv3-btn-xs qlv3-set-primary-contact" data-ci="${i}" style="font-size:11px;padding:3px 8px;cursor:pointer;" title="Set as primary contact">
									<i class="ti ti-star" style="font-size:12px;margin-right:2px;"></i> Set Primary
								</button>
								<button class="qlv3-btn qlv3-btn-subtle qlv3-btn-xs qlv3-remove-contact" data-ci="${i}" style="font-size:11px;padding:3px 6px;color:#dc2626;cursor:pointer;" title="Remove contact">
									<i class="ti ti-x" style="font-size:12px;"></i>
								</button>
							` : ""}
						</div>
					</div>
				`;
			});
		} else {
			contactsHtml = `
				<div style="color:#94a3b8;font-size:12px;padding:18px 12px;text-align:center;border:1px dashed #cbd5e1;border-radius:10px;background:#f8fafc;">
					<div>No contacts linked to this quotation.</div>
					${canEditContacts ? `
					<button class="qlv3-btn qlv3-btn-subtle qlv3-btn-xs" id="qlv3-add-contact-empty-btn" style="margin-top:8px;font-size:11.5px;cursor:pointer;">
						<i class="ti ti-plus" style="margin-right:3px;"></i> Add Contact
					</button>
					` : ""}
				</div>
			`;
		}

		$contactsCard.html(`
			<div class="qlv3-sec-head">
				<div style="display:flex;align-items:center;gap:6px;">
					<h3 class="qlv3-sec-title">Contacts</h3>
					<span style="font-size:11px;font-weight:700;background:#e2e8f0;color:#475569;border-radius:999px;padding:1px 6px;">${contacts.length}</span>
				</div>
				${canEditContacts ? `
				<button class="qlv3-btn qlv3-btn-subtle qlv3-btn-xs" id="qlv3-add-contact-btn" style="font-size:11.5px;cursor:pointer;">
					<i class="ti ti-plus" style="margin-right:3px;"></i> Add Contact
				</button>
				` : ""}
			</div>
			${custInfoBarHtml}
			<div class="qlv3-contacts-list">${contactsHtml}</div>
		`);

		// Bind events
		// 1. Add contact button
		$contactsCard.find("#qlv3-add-contact-btn, #qlv3-add-contact-empty-btn").on("click", (e) => {
			e.preventDefault();
			this.openDetailContactPicker(cust, doc);
		});

		// 2. Set primary contact
		$contactsCard.find(".qlv3-set-primary-contact").on("click", async (e) => {
			e.preventDefault();
			const ci = parseInt($(e.currentTarget).data("ci"), 10);
			if (isNaN(ci) || !contacts[ci]) return;

			contacts.forEach((c, idx) => {
				c.is_primary = (idx === ci);
				c.poc = (idx === ci) ? 1 : 0;
			});

			await this.saveDetailContacts(doc, contacts);
		});

		// 3. Remove contact
		$contactsCard.find(".qlv3-remove-contact").on("click", (e) => {
			e.preventDefault();
			const ci = parseInt($(e.currentTarget).data("ci"), 10);
			if (isNaN(ci) || !contacts[ci]) return;
			const targetName = contacts[ci].full_name || contacts[ci].name || "this contact";

			frappe.confirm(__("Are you sure you want to remove contact <b>{0}</b> from this quotation?", [frappe.utils.escape_html(targetName)]), async () => {
				contacts.splice(ci, 1);
				if (contacts.length && !contacts.some(c => c.is_primary)) {
					contacts[0].is_primary = true;
					contacts[0].poc = 1;
				}
				await this.saveDetailContacts(doc, contacts);
			});
		});

		// 4. Copy email / phone buttons
		$contactsCard.find(".qlv3-copy-contact-btn").on("click", function (e) {
			e.preventDefault();
			e.stopPropagation();
			const text = String($(this).data("copy") || "").trim();
			if (!text) return;
			navigator.clipboard.writeText(text)
				.then(() => frappe.show_alert({ message: __("Copied to clipboard"), indicator: "green" }))
				.catch(() => frappe.show_alert({ message: __("Copy failed"), indicator: "red" }));
		});
	}

	async saveDetailContacts(doc, contacts) {
		const me = this;
		if (!this.canWrite(doc)) {
			frappe.msgprint(__("You do not have write permission for this quotation."));
			return;
		}
		try {
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.save_quotation_contacts",
				args: {
					name: doc.name,
					contacts: JSON.stringify(contacts || [])
				}
			});
			if (res && res.message) {
				me.currentDoc = res.message;
				doc._contacts = res.message._contacts || [];
				doc.contact_list = res.message.contact_list || [];
				doc.contact_person = res.message.contact_person || "";
				doc.contact_email = res.message.contact_email || "";
				doc.contact_mobile = res.message.contact_mobile || "";
				frappe.show_alert({ message: __("Contacts updated."), indicator: "green" });
				me.renderDetailContacts(doc);
			}
		} catch (err) {
			console.error("Failed to save quotation contacts:", err);
			frappe.show_alert({ message: __("Failed to save contacts."), indicator: "red" });
		}
	}

	openDetailContactPicker(partyName, doc) {
		const me = this;
		$("#qlv3ContactPickerOverlay").remove();

		frappe.call({
			method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.get_customer_available_contacts",
			args: { customer_name: partyName },
			callback: (r) => {
				const all = r.message || [];
				const currentContacts = doc._contacts || [];
				const addedDocnames = new Set(currentContacts.map(c => c.docname || c.name));
				const available = all.filter(c => !addedDocnames.has(c.docname || c.name));

				const $overlay = $(`
				<div id="qlv3ContactPickerOverlay" style="position:fixed;inset:0;background:rgba(15,23,42,0.45);backdrop-filter:blur(3px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;">
					<div style="background:#fff;border-radius:14px;width:100%;max-width:500px;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.2);overflow:hidden;border:1px solid #e2e8f0;font-family:inherit;">
						<div style="padding:16px 20px 14px;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;background:#fff;">
							<div>
								<div style="font-size:16px;font-weight:700;color:var(--ink, #0f172a);">Add Contact</div>
								<div style="font-size:12px;color:#64748b;margin-top:2px;">${me.escapeAttr(partyName || "Customer")}</div>
							</div>
							<button id="qlv3ConClose" style="width:30px;height:30px;border-radius:50%;border:1px solid #e2e8f0;background:transparent;color:#64748b;cursor:pointer;font-size:14px;display:flex;align-items:center;justify-content:center;transition:background .15s;">
								<i class="ti ti-x"></i>
							</button>
						</div>
						<div style="display:flex;gap:6px;padding:10px 20px;border-bottom:1px solid #e2e8f0;background:#f8fafc;">
							<button class="qlv3-con-tab active" data-tab="existing" style="padding:6px 14px;border-radius:6px;border:1.5px solid #2563eb;background:#fff;font-size:12px;font-weight:600;cursor:pointer;color:#2563eb;">Existing Contacts</button>
							<button class="qlv3-con-tab" data-tab="new" style="padding:6px 14px;border-radius:6px;border:1.5px solid transparent;background:transparent;font-size:12px;font-weight:500;cursor:pointer;color:#64748b;">+ Create New</button>
						</div>
						<div id="qlv3ConExisting" style="flex:1;overflow-y:auto;padding:14px 20px;display:flex;flex-direction:column;gap:8px;max-height:380px;">
							${available.length ? available.map((c, i) => {
								const cName = c.full_name || c.name || "—";
								const cIni = cName.replace(/[^a-zA-Z ]/g, "").split(" ").filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "C";
								return `
								<div class="qlv3-con-pick" data-ci="${i}" style="display:flex;align-items:center;gap:12px;padding:10px 14px;border:1px solid #e2e8f0;border-radius:10px;cursor:pointer;background:#fff;transition:all .15s;">
									<div style="width:34px;height:34px;border-radius:50%;background:#eff6ff;color:#2563eb;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;flex-shrink:0;">${me.escapeAttr(cIni)}</div>
									<div style="flex:1;min-width:0;">
										<div style="font-size:13px;font-weight:700;color:var(--ink, #0f172a);">${me.escapeAttr(cName)}</div>
										${c.designation ? `<div style="font-size:11px;color:#64748b;">${me.escapeAttr(c.designation)}</div>` : ""}
										${c.email ? `<div style="font-size:11.5px;color:#2563eb;">${me.escapeAttr(c.email)}</div>` : ""}
										${c.phone ? `<div style="font-size:11px;color:#475569;">${me.escapeAttr(c.phone)}</div>` : ""}
									</div>
									<button style="border:none;background:#eff6ff;color:#2563eb;width:28px;height:28px;border-radius:6px;display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;">
										<i class="ti ti-plus" style="font-size:14px;font-weight:bold;"></i>
									</button>
								</div>`;
							}).join("") : `
								<div style="text-align:center;padding:32px 16px;color:#64748b;font-size:12.5px;">
									<div style="width:40px;height:40px;border-radius:50%;background:#f1f5f9;color:#94a3b8;display:flex;align-items:center;justify-content:center;margin:0 auto 10px;font-size:20px;">
										<i class="ti ti-user-off"></i>
									</div>
									${all.length ? "All customer contacts are already linked to this quotation." : "No contacts found for this customer."}<br>
									<span style="font-size:11.5px;color:#94a3b8;">Use <strong>+ Create New</strong> to add a new contact person.</span>
								</div>
							`}
						</div>
						<div id="qlv3ConNew" style="display:none;flex:1;overflow-y:auto;padding:16px 20px;max-height:380px;">
							<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
								<div>
									<label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.04em;display:block;margin-bottom:5px;">First Name <span style="color:#dc2626;">*</span></label>
									<input id="qlv3ConFirstName" type="text" class="qlv3-form-input" placeholder="First name" style="width:100%;height:36px;border:1px solid #cbd5e1;border-radius:6px;padding:0 10px;font-size:13px;" />
								</div>
								<div>
									<label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.04em;display:block;margin-bottom:5px;">Last Name</label>
									<input id="qlv3ConLastName" type="text" class="qlv3-form-input" placeholder="Last name" style="width:100%;height:36px;border:1px solid #cbd5e1;border-radius:6px;padding:0 10px;font-size:13px;" />
								</div>
								<div style="grid-column:1/-1;">
									<label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.04em;display:block;margin-bottom:5px;">Designation / Role</label>
									<input id="qlv3ConRole" type="text" class="qlv3-form-input" placeholder="e.g. IT Manager, Procurement Lead" style="width:100%;height:36px;border:1px solid #cbd5e1;border-radius:6px;padding:0 10px;font-size:13px;" />
								</div>
								<div style="grid-column:1/-1;">
									<label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.04em;display:block;margin-bottom:5px;">Email</label>
									<input id="qlv3ConEmail" type="email" class="qlv3-form-input" placeholder="name@company.com" style="width:100%;height:36px;border:1px solid #cbd5e1;border-radius:6px;padding:0 10px;font-size:13px;" />
								</div>
								<div style="grid-column:1/-1;">
									<label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.04em;display:block;margin-bottom:5px;">Mobile</label>
									<input id="qlv3ConPhone" type="tel" class="qlv3-form-input" placeholder="+91 98765 43210" style="width:100%;height:36px;border:1px solid #cbd5e1;border-radius:6px;padding:0 10px;font-size:13px;" />
								</div>
							</div>
						</div>
						<div style="padding:12px 20px;border-top:1px solid #e2e8f0;background:#f8fafc;display:flex;justify-content:flex-end;gap:8px;">
							<button id="qlv3ConCancel" style="padding:7px 16px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;font-size:13px;cursor:pointer;color:#334155;">Cancel</button>
							<button id="qlv3ConSaveNew" style="display:none;padding:7px 16px;border-radius:6px;border:none;background:#2563eb;color:#fff;font-size:13px;font-weight:600;cursor:pointer;">
								<i class="ti ti-check" style="margin-right:4px;"></i> Save & Add
							</button>
						</div>
					</div>
				</div>`);

				$("body").append($overlay);

				// Tab switching
				$overlay.on("click", ".qlv3-con-tab", function () {
					const tab = $(this).data("tab");
					$overlay.find(".qlv3-con-tab").css({ border: "1.5px solid transparent", background: "transparent", color: "#64748b", fontWeight: "500" });
					$(this).css({ border: "1.5px solid #2563eb", background: "#fff", color: "#2563eb", fontWeight: "600" });
					if (tab === "existing") {
						$overlay.find("#qlv3ConExisting").show();
						$overlay.find("#qlv3ConNew").hide();
						$overlay.find("#qlv3ConSaveNew").hide();
					} else {
						$overlay.find("#qlv3ConExisting").hide();
						$overlay.find("#qlv3ConNew").show();
						$overlay.find("#qlv3ConSaveNew").show();
						$overlay.find("#qlv3ConFirstName").trigger("focus");
					}
				});

				// Hover effect on pick
				$overlay.on("mouseenter", ".qlv3-con-pick", function () {
					$(this).css({ "border-color": "#2563eb", background: "#f8fbff" });
				}).on("mouseleave", ".qlv3-con-pick", function () {
					$(this).css({ "border-color": "#e2e8f0", background: "#fff" });
				});

				// Click to pick existing
				$overlay.on("click", ".qlv3-con-pick", async function () {
					const idx = parseInt($(this).data("ci"), 10);
					if (isNaN(idx) || !available[idx]) return;
					const picked = available[idx];

					const cur = (doc._contacts || []).map(c => ({ ...c }));
					const isFirst = cur.length === 0;
					cur.push({
						name: picked.docname || picked.name,
						docname: picked.docname || picked.name,
						full_name: picked.full_name || picked.name,
						email: picked.email || "",
						phone: picked.phone || "",
						designation: picked.designation || "",
						is_primary: isFirst,
						poc: isFirst ? 1 : 0,
					});

					$overlay.remove();
					await me.saveDetailContacts(doc, cur);
				});

				// Click to create and add new
				$overlay.on("click", "#qlv3ConSaveNew", async () => {
					const firstName = $overlay.find("#qlv3ConFirstName").val().trim();
					if (!firstName) {
						frappe.show_alert({ message: __("First name is required."), indicator: "orange" });
						return;
					}
					const lastName = $overlay.find("#qlv3ConLastName").val().trim();
					const role = $overlay.find("#qlv3ConRole").val().trim();
					const email = $overlay.find("#qlv3ConEmail").val().trim();
					const phone = $overlay.find("#qlv3ConPhone").val().trim();

					const $btn = $overlay.find("#qlv3ConSaveNew");
					$btn.html('<i class="ti ti-loader"></i> Saving…').prop("disabled", true);

					try {
						const res = await frappe.call({
							method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.create_customer_contact",
							args: {
								customer_name: partyName,
								first_name: firstName,
								last_name: lastName,
								designation: role,
								email: email,
								phone: phone,
							}
						});

						if (res && res.message) {
							const newC = res.message;
							const cur = (doc._contacts || []).map(c => ({ ...c }));
							const isFirst = cur.length === 0;
							cur.push({
								name: newC.docname || newC.name,
								docname: newC.docname || newC.name,
								full_name: newC.full_name || `${firstName} ${lastName}`.trim(),
								email: newC.email || email,
								phone: newC.phone || phone,
								designation: newC.designation || role,
								is_primary: isFirst,
								poc: isFirst ? 1 : 0,
							});
							$overlay.remove();
							frappe.show_alert({ message: __(`Contact "${newC.full_name}" created and added!`), indicator: "green" });
							await me.saveDetailContacts(doc, cur);
						} else {
							$btn.html('<i class="ti ti-check"></i> Save & Add').prop("disabled", false);
							frappe.show_alert({ message: __("Failed to create contact."), indicator: "red" });
						}
					} catch (e) {
						console.error("Error creating contact:", e);
						$btn.html('<i class="ti ti-check"></i> Save & Add').prop("disabled", false);
						frappe.show_alert({ message: __("Error creating contact."), indicator: "red" });
					}
				});

				$overlay.on("click", "#qlv3ConClose, #qlv3ConCancel", () => $overlay.remove());
				$overlay.on("click", (e) => {
					if ($(e.target).is($overlay)) $overlay.remove();
				});
			},
			error: () => frappe.show_alert({ message: __("Could not load contacts. Try again."), indicator: "orange" })
		});
	}

	/* ==========================================================================
	   Addresses Section (Billing, Shipping, and Company Addresses)
	   ========================================================================== */
	renderDetailAddresses(doc, $wrap) {
		const me = this;
		$wrap = $wrap || me.$content.find("#qlv3-wrap");
		const $card = $wrap.find("#qlv3-addresses-card");
		if (!$card.length) return;

		const esc = (s) => frappe.utils.escape_html(String(s || ""));
		const isLocked = doc.docstatus === 2 || !me.canWrite(doc); // editable before and after submit (unless cancelled)

		const bAddr = doc._billing_address || {};
		const sAddr = doc._shipping_address || {};
		const cAddr = doc._company_address_detail || {};

		const customerAddress = doc.customer_address || bAddr.name || "";
		const shippingAddress = doc.shipping_address_name || sAddr.name || "";
		const companyAddress = doc.company_address || cAddr.name || "";

		const slots = [
			{
				key: "billing",
				label: "Billing Address",
				badgeClass: "bill",
				badgeText: "BILL",
				name: customerAddress,
				addrTitle: bAddr.title || bAddr.name || "",
				display: bAddr.display || doc.address_display || "",
				gstin: bAddr.gstin || doc.billing_address_gstin || "",
				emptyText: "No billing address selected.",
				accent: "#2563eb",
			},
			{
				key: "shipping",
				label: "Shipping Address",
				badgeClass: "ship",
				badgeText: "SHIP",
				name: shippingAddress,
				addrTitle: sAddr.title || sAddr.name || "",
				display: sAddr.display || doc.shipping_address || "",
				gstin: sAddr.gstin || doc.shipping_address_gstin || "",
				emptyText: "No shipping address selected.",
				accent: "#0f766e",
			},
			{
				key: "company",
				label: "Company Address",
				badgeClass: "comp",
				badgeText: "COMP",
				name: companyAddress,
				addrTitle: cAddr.title || cAddr.name || "",
				display: cAddr.display || doc.company_address_display || doc._company_address || "",
				gstin: cAddr.gstin || doc.company_gstin || "",
				emptyText: "No company address selected.",
				accent: "#9a3412",
			},
		];

		let rowsHtml = "";
		slots.forEach((s) => {
			const hasVal = Boolean(s.name || s.display);
			rowsHtml += `
				<div class="qlv3-addr-row" data-slot="${s.key}">
					<span class="qlv3-addr-badge ${s.badgeClass}">${s.badgeText}</span>
					<div class="qlv3-addr-text">
						<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
							<div class="qlv3-addr-title">
								<span>${esc(s.label)}</span>
								${s.addrTitle && s.addrTitle !== s.label ? `<span style="font-weight:500;color:#64748b;font-size:11.5px;margin-left:6px;">(${esc(s.addrTitle)})</span>` : ""}
							</div>
							${!isLocked ? `
								<button type="button" class="qlv3-addr-edit-btn" data-slot="${s.key}" style="background:transparent;border:none;color:${s.accent};font-size:11px;font-weight:600;cursor:pointer;padding:0;display:inline-flex;align-items:center;gap:3px;" title="${hasVal ? 'Change ' + s.label : 'Add ' + s.label}">
									<i class="ti ${hasVal ? 'ti-switch-horizontal' : 'ti-plus'}" style="font-size:12px;"></i> ${hasVal ? 'Change' : 'Add'}
								</button>
							` : ""}
						</div>
						<div class="qlv3-addr-desc" style="${!hasVal ? 'color:#94a3b8;font-style:italic;' : ''}">
							${hasVal ? me._formatAddressDisplay(s.display || s.name) : s.emptyText}
						</div>
						${s.gstin ? `
							<div style="font-size:11px;color:#64748b;margin-top:2px;">
								<span>GSTIN:</span> <b style="color:var(--ink);">${esc(s.gstin)}</b>
							</div>
						` : ""}
					</div>
				</div>
			`;
		});

		$card.html(`
			<div class="qlv3-sec-head">
				<h3 class="qlv3-sec-title">Addresses</h3>
			</div>
			<div class="qlv3-addr-list">${rowsHtml}</div>
		`);

		$card.off("click", ".qlv3-addr-edit-btn").on("click", ".qlv3-addr-edit-btn", function (e) {
			e.preventDefault();
			const slotKey = $(this).data("slot");
			me.openDetailAddressPicker(slotKey, doc);
		});
	}

	openDetailAddressPicker(slotKey, doc) {
		const me = this;
		if (!this.canWrite(doc)) {
			frappe.msgprint(__("You do not have write permission for this quotation."));
			return;
		}
		$("#qlv3AddrPickerOverlay").remove();

		const isComp = slotKey === "company";
		const isShip = slotKey === "shipping";
		const slotLabel = isComp ? "Company Address" : (isShip ? "Shipping Address" : "Billing Address");
		const currentSelectedName = isComp ? doc.company_address : (isShip ? doc.shipping_address_name : doc.customer_address);

		const partyName = isComp ? (doc.company || "") : (doc.party_name || doc.customer_name || "");
		const cachedList = isComp ? (doc._company_addresses || []) : (doc._customer_addresses || doc._addresses || []);

		const renderPickerModal = (addresses) => {
			const rows = addresses.length ? addresses.map((a, i) => {
				const isCurrent = a.name === currentSelectedName;
				const cityLine = [a.city, a.state, a.pincode].filter(Boolean).join(", ");
				let tags = "";
				if (a.is_primary) tags += `<span style="font-size:9px;font-weight:700;color:#16a34a;margin-left:6px;background:#dcfce7;padding:1px 6px;border-radius:10px;">PRIMARY</span>`;
				if (a.is_shipping) tags += `<span style="font-size:9px;font-weight:700;color:#2563eb;margin-left:6px;background:#dbeafe;padding:1px 6px;border-radius:10px;">SHIPPING</span>`;

				return `
					<div class="qlv3-addr-pick-item ${isCurrent ? 'selected' : ''}" data-idx="${i}" style="display:flex;align-items:flex-start;gap:12px;padding:12px 14px;border:1.5px solid ${isCurrent ? '#2563eb' : '#e2e8f0'};border-radius:10px;cursor:pointer;background:${isCurrent ? '#f0f7ff' : '#fff'};transition:all .15s;margin-bottom:8px;">
						<div style="width:34px;height:34px;border-radius:50%;background:${isComp ? '#ffedd5' : (isShip ? '#ccfbf1' : '#dbeafe')};display:flex;align-items:center;justify-content:center;color:${isComp ? '#9a3412' : (isShip ? '#0f766e' : '#1e40af')};flex-shrink:0;">
							<i class="ti ${isComp ? 'ti-building' : (isShip ? 'ti-truck-delivery' : 'ti-map-pin')}" style="font-size:16px;"></i>
						</div>
						<div style="flex:1;min-width:0;">
							<div style="display:flex;align-items:center;gap:6px;">
								<span style="font-size:13px;font-weight:700;color:var(--ink, #0f172a);">${me.escapeAttr(a.title || a.name)}</span>
								${tags}
								${isCurrent ? `<span style="margin-left:auto;font-size:10px;font-weight:700;color:#2563eb;background:#dbeafe;padding:1px 6px;border-radius:10px;">CURRENT</span>` : ""}
							</div>
							${a.line1 ? `<div style="font-size:11px;color:#475569;margin-top:2px;">${me.escapeAttr(a.line1)}</div>` : ""}
							${cityLine ? `<div style="font-size:11px;color:#64748b;margin-top:1px;">${me.escapeAttr(cityLine)}</div>` : ""}
							${a.gstin ? `<div style="font-size:10.5px;color:#0369a1;margin-top:2px;font-weight:600;">GSTIN: ${me.escapeAttr(a.gstin)}</div>` : ""}
						</div>
						<i class="ti ${isCurrent ? 'ti-check' : 'ti-circle-plus'}" style="font-size:18px;color:${isCurrent ? '#2563eb' : '#94a3b8'};flex-shrink:0;margin-top:6px;"></i>
					</div>
				`;
			}).join("") : `
				<div style="text-align:center;padding:32px 20px;color:#94a3b8;font-size:13px;">
					<i class="ti ti-map-pin-off" style="font-size:32px;display:block;margin-bottom:8px;color:#cbd5e1;"></i>
					No addresses found for ${me.escapeAttr(partyName || "this party")}.
				</div>
			`;

			const $overlay = $(`
				<div id="qlv3AddrPickerOverlay" style="position:fixed;inset:0;background:rgba(15,23,42,0.45);backdrop-filter:blur(3px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;">
					<div style="background:#fff;border-radius:14px;width:100%;max-width:520px;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.2);overflow:hidden;border:1px solid #e2e8f0;font-family:inherit;">
						<div style="padding:16px 20px 14px;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;background:#fff;">
							<div>
								<div style="font-size:16px;font-weight:700;color:var(--ink, #0f172a);display:flex;align-items:center;gap:8px;">
									<i class="ti ${isComp ? 'ti-building' : (isShip ? 'ti-truck-delivery' : 'ti-map-pin')}" style="color:${isComp ? '#9a3412' : (isShip ? '#0f766e' : '#2563eb')};"></i>
									Select ${me.escapeAttr(slotLabel)}
								</div>
								<div style="font-size:12px;color:#64748b;margin-top:2px;">${me.escapeAttr(partyName || "Quotation")}</div>
							</div>
							<button id="qlv3AddrClose" style="width:30px;height:30px;border-radius:50%;border:1px solid #e2e8f0;background:transparent;color:#64748b;cursor:pointer;font-size:14px;display:flex;align-items:center;justify-content:center;transition:background .15s;">
								<i class="ti ti-x"></i>
							</button>
						</div>
						<div style="flex:1;overflow-y:auto;padding:16px 20px;max-height:420px;">${rows}</div>
						<div style="padding:12px 20px;border-top:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;background:#f8fafc;">
							${currentSelectedName ? `
								<button id="qlv3AddrClear" style="padding:7px 14px;border-radius:6px;border:1px solid #fee2e2;background:#fff;font-size:12px;cursor:pointer;color:#dc2626;display:inline-flex;align-items:center;gap:4px;">
									<i class="ti ti-trash"></i> Clear Address
								</button>
							` : `<div></div>`}
							<button id="qlv3AddrCancel" style="padding:7px 16px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;font-size:12px;cursor:pointer;color:#475569;font-weight:500;">
								Cancel
							</button>
						</div>
					</div>
				</div>
			`);
			$("body").append($overlay);

			const saveSelection = (addressName) => {
				frappe.call({
					method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.save_quotation_address",
					args: {
						name: doc.name,
						slot: slotKey,
						address_name: addressName || ""
					},
					freeze: true,
					freeze_message: __("Updating address..."),
					callback: (r) => {
						$overlay.remove();
						if (r.message && r.message.status === "success") {
							frappe.show_alert({ message: __(`${slotLabel} updated.`), indicator: "green" });
							if (r.message.doc) {
								Object.assign(doc, r.message.doc);
								if (me.currentDoc && me.currentDoc.name === doc.name) {
									Object.assign(me.currentDoc, r.message.doc);
								}
							}
							const $w = me.$content.find("#qlv3-wrap");
							me.renderDetailAddresses(doc, $w);
							if (typeof me.renderDetailTaxesSection === "function") {
								me.renderDetailTaxesSection(doc, $w);
							}
						} else {
							frappe.show_alert({ message: __("Failed to update address."), indicator: "red" });
						}
					},
					error: (err) => {
						$overlay.remove();
						console.error("Error updating address:", err);
						frappe.show_alert({ message: __("Error updating address."), indicator: "red" });
					}
				});
			};

			$overlay.on("click", ".qlv3-addr-pick-item", function () {
				const idx = parseInt($(this).data("idx"), 10);
				const picked = addresses[idx];
				if (picked && picked.name) {
					saveSelection(picked.name);
				}
			});

			$overlay.on("click", "#qlv3AddrClear", () => {
				saveSelection("");
			});

			$overlay.on("mouseenter", ".qlv3-addr-pick-item:not(.selected)", function () {
				$(this).css({ "border-color": "#93c5fd", "background": "#f8fafc" });
			}).on("mouseleave", ".qlv3-addr-pick-item:not(.selected)", function () {
				$(this).css({ "border-color": "#e2e8f0", "background": "#fff" });
			});

			$overlay.on("click", "#qlv3AddrClose, #qlv3AddrCancel", () => $overlay.remove());
			$overlay.on("click", (e) => {
				if ($(e.target).is($overlay)) $overlay.remove();
			});
		};

		if (cachedList && cachedList.length) {
			renderPickerModal(cachedList);
		} else {
			const doctype = isComp ? "Company" : "Customer";
			frappe.call({
				method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.get_party_addresses",
				args: { doctype: doctype, name: partyName },
				callback: (r) => {
					renderPickerModal(r.message || []);
				},
				error: () => {
					renderPickerModal([]);
				}
			});
		}
	}

	/* ==========================================================================
	   Activity Management (Timeline, Notes, Calls, Appointments, Tasks, Comments)
	   ========================================================================== */
	actTypes() {
		return {
			Note: ["#eef2ff", "#4338ca", "M14 3v4a1 1 0 0 0 1 1h4M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2zM9 13h6M9 17h4"],
			Call: ["#d9f7ea", "#047857", "M5 4h4l2 5l-2.5 1.5a11 11 0 0 0 5 5l1.5 -2.5l5 2v4a2 2 0 0 1 -2 2a16 16 0 0 1 -15 -15a2 2 0 0 1 2 -2"],
			Appointment: ["#fff0e2", "#c2410c", "M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2zM16 3v4M8 3v4M4 11h16"],
			Task: ["#ffe4e6", "#be123c", "M9 11l3 3l8 -8M20 12v6a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2h9"],
			Comment: ["#f1f3f9", "#4b5270", "M8 9h8M8 13h6M18 4a3 3 0 0 1 3 3v8a3 3 0 0 1 -3 3h-5l-5 3v-3h-2a3 3 0 0 1 -3 -3v-8a3 3 0 0 1 3 -3h12z"],
			Audit: ["#ecfeff", "#0891b2", "M12 8v4l3 3M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2z"],
		};
	}

	async loadUsers() {
		if (this.users) return this.users;
		this.users = await frappe.db.get_list("User", { filters: { enabled: 1, user_type: "System User" }, fields: ["name", "full_name"], order_by: "full_name asc", limit: 500 });
		return this.users;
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

	async reloadDetailActivities(doc) {
		const me = this;
		try {
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.get_quotation_activities",
				args: { name: doc.name }
			});
			if (res && res.message) {
				doc._activities = res.message;
				doc._audit_logs = res.message.audit_logs || doc._audit_logs || [];
				me.renderDetailActivitySection(doc);
			}
		} catch (e) {
			console.error("Failed to reload quotation activities:", e);
		}
	}

	renderDetailActivitySection(doc, targetTab, targetStatusFilter) {
		const me = this;
		const esc = frappe.utils.escape_html;
		const AT = me.actTypes();
		const today = frappe.datetime.get_today();
		const $box = me.$content.find("#qlv3-activity-card");
		if (!$box.length) return;

		me.actDoc = doc;
		if (targetTab !== undefined) me.actTab = targetTab;
		if (targetStatusFilter !== undefined) me.actFF = targetStatusFilter;

		me.actTab = me.actTab || "Activity";
		me.actFF = me.actFF || "Scheduled";

		const acts = doc._activities || {};
		const notesList = acts.notes || [];
		const callsList = acts.calls || [];
		const apptsList = acts.appointments || [];
		const tasksList = acts.tasks || [];
		const commentsList = acts.comments || [];
		const auditLogs = doc._audit_logs || acts.audit_logs || [];

		const plain = (h) => $("<div>").html(h || "").text().trim();

		const A = [];

		notesList.forEach((n) => {
			const bodyText = plain(n.note || "");
			A.push({
				type: "Note",
				id: n.id || n.name,
				title: "Note",
				body: bodyText,
				when: n.added_on || n.creation,
				by: n.added_by || n.owner || n.by,
				status: "Completed",
				chips: []
			});
		});

		callsList.forEach((c) => {
			const st = c.status || c.call_status || "Completed";
			const sched = st === "Scheduled";
			A.push({
				type: "Call",
				id: c.id || c.name,
				title: c.subject || c.call_subject || "Call",
				body: plain(c.description || c.notes || ""),
				when: c.start_date ? (c.start_date + (c.start_timing ? " " + c.start_timing : "")) : (c.custom_date || c.date || c.creation),
				by: c.by || c.owner,
				status: sched ? "Scheduled" : "Completed",
				chips: [c.contact_name || c.contact || c.contact_person, c.direction || c.call_direction, c.duration ? c.duration + " min" : "", st].filter(Boolean)
			});
		});

		apptsList.forEach((a) => {
			const isDone = a.status === "Closed" || a.status === "Completed";
			A.push({
				type: "Appointment",
				id: a.id || a.name,
				title: a.subject || a.custom_subject || "Appointment",
				body: plain(a.details || a.customer_details || a.description || ""),
				when: a.scheduled_time || a.starts_on || a.creation,
				by: a.by || a.owner,
				status: isDone ? "Completed" : "Scheduled",
				chips: [a.customer_name || a.party, a.customer_phone_number, a.customer_email].filter(Boolean)
			});
		});

		tasksList.forEach((t) => {
			const isDone = t.status === "Completed" || t.status === "Closed";
			const endDay = t.exp_end_date ? String(t.exp_end_date).slice(0, 10) : "";
			A.push({
				type: "Task",
				id: t.id || t.name,
				title: t.subject || "Task",
				body: plain(t.description || ""),
				when: t.exp_end_date || t.date || t.creation,
				by: t.by || t.owner,
				status: isDone ? "Completed" : (endDay && endDay >= today ? "Scheduled" : (endDay ? "Scheduled" : "Completed")),
				chips: [t.priority ? t.priority + " priority" : "", t.status].filter(Boolean)
			});
		});

		commentsList.forEach((c) => {
			const author = me.userFullName(c.by || c.owner || "User");
			A.push({
				type: "Comment",
				id: c.id || c.name,
				title: author + " commented",
				body: plain(c.content),
				bodyHtml: me.formatComment ? me.formatComment(c.content) : null,
				when: c.creation,
				by: c.by || c.owner,
				status: "Completed",
				chips: []
			});
		});

		me.acts = A;

		const TABS = [
			["Activity", null],
			["Notes", "Note"],
			["Calls", "Call"],
			["Appointments", "Appointment"],
			["Tasks", "Task"],
			["Comments", "Comment"],
			["Audit Log", "Audit"]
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
			const c = t && AT[t] ? AT[t][1] : "#7c3aed";
			const bg = t && AT[t] ? AT[t][0] : "#f5f3ff";
			let n = 0;
			if (t === "Audit") n = auditLogs.length;
			else if (t) n = A.filter((a) => a.type === t).length;
			else n = A.filter((a) => a.status === "Scheduled").length;

			return `<button class="olv3-tab ${on ? "on" : ""}" data-tab="${k}" style="${on ? `border:1.5px solid ${c};background:${bg};color:${c}` : ""}">
				<i style="background:${c}"></i>${k}<em style="${on ? `color:${c}` : ""}">${n}</em></button>`;
		}).join("");

		let feedContent = "";

		if (tabType === "Audit") {
			if (auditLogs.length) {
				const auditRows = auditLogs.map(al => {
					let cleanContent = (al.content || "")
						.replace(/^.*?\b(?:updated|modified|created|changed)\s+by\s+[^:\n]+:\s*\n?/i, "")
						.replace(/^.*?\b(?:updated|modified|created|changed):\s*\n?/i, "")
						.replace(/\s+by\s+[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/gi, "")
						.replace(/\s+by\s+Administrator\b/gi, "")
						.trim();

					const rawLines = cleanContent.split("\n").map(l => l.trim()).filter(Boolean);
					const formattedLines = [];
					rawLines.forEach(line => {
						let norm = line
							.replace(/^Quotation\s+/i, "")
							.replace(/^(.*?)\s+(?:changed|updated)\s+from\s+['"]?(.*?)['"]?\s+to\s+['"]?(.*?)['"]?$/i, "• $1: '$2' → '$3'");
						if (norm.includes("→")) {
							const parts = norm.split("→");
							const left = parts[0].trim().replace(/^[•\-*]\s*/, "");
							const right = parts.slice(1).join("→").trim().replace(/^['"]|['"]$/g, "");
							let label = "";
							let oldVal = left;
							const colonIdx = left.lastIndexOf(":");
							if (colonIdx !== -1) {
								label = left.substring(0, colonIdx + 1).trim();
								oldVal = left.substring(colonIdx + 1).trim();
							}
							const cleanOld = oldVal.replace(/^['"]|['"]$/g, "");
							formattedLines.push(`
								<div class="qlv3-audit-diff-line">
									<span class="qlv3-audit-diff-bullet">•</span>
									<span>
										${label ? `<b>${esc(label)}</b> ` : ""}
										${cleanOld && cleanOld !== "—" ? `<span class="qlv3-audit-diff-old">${esc(cleanOld)}</span>` : ""}
										<span class="qlv3-audit-diff-arrow">→</span>
										<span class="qlv3-audit-diff-new">${esc(right)}</span>
									</span>
								</div>
							`);
						} else {
							formattedLines.push(`
								<div class="qlv3-audit-diff-line">
									<span class="qlv3-audit-diff-bullet">•</span>
									<span>${esc(line.replace(/^[•\-*]\s*/, ""))}</span>
								</div>
							`);
						}
					});

					const dateFormatted = al.creation ? frappe.datetime.str_to_user(al.creation) : "";
					return `
						<div class="qlv3-audit-entry">
							<div class="qlv3-audit-head">
								<div><b>${esc(al.subject || "Quotation update")}</b></div>
								<div class="qlv3-audit-meta">${esc(al.owner || "User")}${dateFormatted ? ` · ${dateFormatted}` : ""}</div>
							</div>
							${formattedLines.join("")}
						</div>
					`;
				}).join("");
				feedContent = `<div style="padding:4px 6px;">${auditRows}</div>`;
			} else {
				feedContent = `<div class="olv3-empty">No audit history found for this quotation.</div>`;
			}
		} else {
			const vis = A.filter((a) => {
				if (!tabType) return a.status === "Scheduled";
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
								<span class="sts" style="${sts}">${overdue ? "Overdue" : a.status}</span>
								${a.type !== "Comment" ? `<button class="olv3-act-edit" data-act-type="${a.type}" data-act-id="${esc(a.id)}" title="Edit ${a.type}">${PEN}</button>` : ""}
							</div>
							${a.body ? `<div class="body">${a.type === "Comment" && a.bodyHtml ? a.bodyHtml : esc(a.body)}</div>` : ""}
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
		}

		const addLabels = { Note: "Add note", Call: "Log call", Appointment: "Schedule appointment", Task: "Add task", Comment: "Add comment" };
		const addBtnColor = tabType && AT[tabType] ? AT[tabType][1] : "#2563eb";

		$box.html(`
			<div class="olv3-head">
				<b>Activity</b>
				<span class="sub">${nUp} upcoming · ${nDone} done</span>
			</div>
			<div class="olv3-tabs">${tabs}</div>
			${(showFF || (tabType && tabType !== "Audit")) ? `
				<div class="olv3-sub">
					${showFF ? `
						<span style="font-size:12px;color:#8a90ad;font-weight:600;">Show</span>
						<span class="olv3-ff">
							${["Scheduled", "Completed", "All"].map((k) => `<button data-ff="${k}" class="${me.actFF === k ? "on" : ""}">${k}</button>`).join("")}
						</span>
					` : ""}
					${(tabType && tabType !== "Audit") ? `
						<button class="olv3-addact" data-addact="${tabType}" style="background:${addBtnColor};">
							<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"></path></svg>
							${addLabels[tabType] || "Add activity"}
						</button>
					` : ""}
				</div>
			` : ""}
			<div class="olv3-feed">${feedContent}</div>
		`);

		$box.find("[data-tab]").on("click", (e) => {
			me.actTab = $(e.currentTarget).data("tab");
			me.actFF = "Scheduled";
			me.renderDetailActivitySection(doc);
		});

		$box.find("[data-ff]").on("click", (e) => {
			me.actFF = $(e.currentTarget).data("ff");
			me.renderDetailActivitySection(doc);
		});

		$box.find("[data-addact]").on("click", (e) => {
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
			me.renderDetailActivitySection(doc);
		});
	}

	formatComment(raw) {
		if (!raw) return "";
		let text = String(raw).trim();
		// If string has HTML entities like &lt;span, unescape first
		if (text.includes("&lt;") && text.includes("&gt;")) {
			text = $("<div>").html(text).text();
		}
		// If it contains a mention tag
		if (/<span[^>]*class=["']mention["'][^>]*>/i.test(text)) {
			// Extract mention text and turn into clean mention badge
			text = text.replace(/<span[^>]*class=["']mention["'][^>]*>(.*?)<\/span>/gi, '<span class="mention">$1</span>');
			// Remove quill wrappers or paragraph/div tags
			text = text.replace(/<\/?(?:div|p)[^>]*>/gi, " ");
			// Strip any other tags except span.mention, a, and br
			text = text.replace(new RegExp("<(?!\\/?(?:span|a|br)\\b)[^>]+>", "gi"), "");
			return text.replace(/\s+/g, " ").trim();
		}
		// If it is rich text without mention (<p>comment</p>)
		if (/<[a-z][\s\S]*>/i.test(text)) {
			const plain = $("<div>").html(text).text().trim();
			return frappe.utils.escape_html(plain).replace(/\n/g, "<br>");
		}
		// Plain text
		return frappe.utils.escape_html(text).replace(/\n/g, "<br>");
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

	setupMentionAutocomplete($ta, $dd, mentionMap = {}) {
		const me = this;
		if (!$ta || !$ta.length || !$dd || !$dd.length) return mentionMap;
		const esc = frappe.utils.escape_html;
		let activeIndex = 0;
		let mentionList = [];

		const selectMention = (name, email) => {
			if (!name || !email) return;
			const ta = $ta[0];
			const caret = ta.selectionStart;
			const before = ta.value.slice(0, caret).replace(/@([^\s@]*)$/, "@" + name + " ");
			const after = ta.value.slice(caret);
			ta.value = before + after;
			mentionMap[name] = email;
			$dd.addClass("hidden").hide();
			ta.focus();
			const pos = before.length;
			ta.setSelectionRange(pos, pos);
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

		$ta.off("keydown.qlv3m").on("keydown.qlv3m", (e) => {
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

		$ta.off("input.qlv3m keyup.qlv3m").on("input.qlv3m keyup.qlv3m", async (e) => {
			if (["ArrowDown", "ArrowUp", "Enter"].includes(e.key) && $dd.is(":visible")) return;
			const ta = e.currentTarget;
			const caret = ta.selectionStart;
			const before = (ta.value || "").slice(0, caret);
			const m = before.match(/@([^\s@]*)$/);
			if (!m) { $dd.addClass("hidden").hide(); return; }
			const q = (m[1] || "").toLowerCase();
			const users = await me.loadUsers();
			mentionList = (users || []).filter((u) => !q || ((u.full_name || "") + " " + u.name).toLowerCase().includes(q)).slice(0, 8);
			if (!mentionList.length) { $dd.addClass("hidden").hide(); return; }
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

			// Dynamic caret positioning
			const coords = me._getCaretCoordinates(ta, caret);
			const taOffsetTop = ta.offsetTop || 0;
			const taOffsetLeft = ta.offsetLeft || 0;
			const rect = ta.getBoundingClientRect();
			const spaceBelow = window.innerHeight - rect.bottom;
			let ddTop;
			if (ta.offsetHeight > 80) {
				ddTop = taOffsetTop + (coords.top || 8) + (coords.height || 18) + 4;
				if ((coords.top || 0) > 75 || spaceBelow < 150) {
					ddTop = Math.max(10, taOffsetTop + (coords.top || 8) - 195);
				}
			} else {
				if (spaceBelow < 210 && rect.top > 210) {
					ddTop = Math.max(10, taOffsetTop - 195);
				} else {
					ddTop = taOffsetTop + (ta.offsetHeight || 54) + 4;
				}
			}
			let ddLeft = taOffsetLeft + (coords.left || 8);
			const maxLeft = Math.max(0, (ta.offsetWidth || 300) - 295);
			ddLeft = Math.min(Math.max(0, ddLeft), maxLeft);
			$dd.css({ top: ddTop + "px", left: ddLeft + "px" }).removeClass("hidden").show();
		});

		$dd.off("click", ".mention-item").on("click", ".mention-item", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const $item = $(e.currentTarget);
			selectMention($item.data("name"), $item.data("email"));
		});

		const ns = "qlv3mClose_" + ($ta.attr("id") || Math.random().toString(36).substring(2, 7));
		$(document).off("click." + ns).on("click." + ns, (e) => {
			if (!$(e.target).closest($ta).length && !$(e.target).closest($dd).length) {
				$dd.addClass("hidden").hide();
			}
		});

		return mentionMap;
	}

	async openActForm(type, docId = null, opts = {}) {
		const me = this;
		const isEdit = Boolean(docId);
		const esc = frappe.utils.escape_html;
		const AT = me.actTypes();
		const t = AT[type] || ["#f1f5f9", "#2563eb", "M12 5v14M5 12h14"];
		const doc = me.actDoc || me.currentDoc || {};
		const today = frappe.datetime.get_today();

		const TITLE = isEdit ? `Edit ${type}` : { Note: "Add note", Call: "Log call", Appointment: "Schedule appointment", Task: "Add task", Comment: "Add comment" }[type] || `Add ${type}`;
		const BTN_LABEL = isEdit ? "Save changes" : (type === "Call" ? "Log call" : { Note: "Save note", Appointment: "Schedule", Task: "Add task", Comment: "Post comment" }[type] || "Save");
		const contact = doc.contact_display || doc.contact_person || (doc._contacts && doc._contacts[0] ? doc._contacts[0].full_name : "");
		const segs = (name, optsList, on) => `<div class="seg" data-seg="${name}">${optsList.map(([v, dot]) => `<button data-v="${v}" class="${v === on ? "on" : ""}">${dot ? `<i style="background:${dot}"></i>` : ""}${v}</button>`).join("")}</div>`;
		const quick = (arr) => `<div class="qk">${arr.map(([l, d, tm]) => `<button data-qd="${frappe.datetime.add_days(today, d)}" data-qt="${tm}">${l}</button>`).join("")}</div>`;
		const nextMon = ((8 - moment(today).isoWeekday()) % 7) || 7;

		let currentSP = doc._current_sales_person || doc._sales_person || doc.custom_sales_person || "";
		if (!currentSP && type === "Call") {
			try {
				const spRes = await frappe.call({
					method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.get_user_sales_person"
				});
				if (spRes && spRes.message) {
					currentSP = spRes.message;
					doc._current_sales_person = currentSP;
				}
			} catch (e) {}
		}

		if (type === "Call") {
			await new Promise((resolve) => frappe.require(["/assets/renewal_module/js/issue_themes/shared/call_contact_field.js"], resolve));
		}

		const BODY = {
			Note: `<div><div class="sec">NOTE <span style="color:#be123c">*</span></div><textarea data-k="text" style="height:140px" placeholder="Write a note about this quotation..."></textarea></div>`,
			Call: `
				<div><div class="sec">CALL STATUS</div>${segs("callSt", [["Scheduled", "#2f4de0"], ["Held", "#047857"], ["Cancelled", "#be123c"]], "Held")}</div>
				<div style="margin-top:8px"><div class="sec">DIRECTION</div>${segs("dir", [["Outbound"], ["Inbound"]], "Outbound")}</div>
				<div style="margin-top:8px"><div class="sec">SUBJECT <span style="color:#be123c">*</span></div><input data-k="text" placeholder="e.g. Follow-up call regarding commercial proposal"></div>
				<div class="g2" style="margin-top:8px">
					<div><div class="sec">START DATE</div><input type="date" data-k="date" value="${today}"></div>
					<div><div class="sec">START TIME</div><input type="time" data-k="time" value="${moment().format("HH:mm")}"></div>
				</div>
				<div class="g2" style="margin-top:8px">
					<div><div class="sec">END DATE</div><input type="date" data-k="end_date" value="${today}"></div>
					<div><div class="sec">END TIME</div><input type="time" data-k="end_time" value="${moment().add(15, "minutes").format("HH:mm")}"></div>
				</div>
				<div class="g2" style="margin-top:8px">
					<div><div class="sec">RELATED TO (CUSTOMER)</div><input value="${esc(doc.customer_name || doc.party_name || "")}" readonly style="background:#f8fafc;color:#6b7280;cursor:default;"></div>
					<div><div class="sec">SALES TEAM</div><input data-k="sales_team" value="${esc(currentSP || doc._sales_person || doc.custom_sales_person || frappe.session.user_fullname || frappe.session.user)}" readonly style="background:#f8fafc;color:#6b7280;cursor:default;"></div>
				</div>
				<div style="margin-top:8px"><div class="sec">CONTACT PERSON</div><div data-contact-host></div></div>
				<div style="margin-top:8px"><div class="sec">DESCRIPTION / SUMMARY</div><textarea data-k="body" placeholder="Call notes, discussion summary, next steps…"></textarea></div>`,
			Appointment: `
				<div><div class="sec">SUBJECT <span style="color:#be123c">*</span></div><input data-k="text" placeholder="e.g. Solution demo, Proposal review meeting"></div>
				<div class="g2" style="margin-top:8px">
					<div><div class="sec">DATE <span style="color:#be123c">*</span></div><input type="date" data-k="date" value="${frappe.datetime.add_days(today, 1)}"></div>
					<div><div class="sec">TIME <span style="color:#be123c">*</span></div><input type="time" data-k="time" value="11:00"></div>
				</div>
				<div class="when"></div>
				<div class="g2" style="margin-top:8px">
					<div><div class="sec">CUSTOMER</div><div class="cust"><span class="av">${esc((doc.customer_name || doc.party_name || "?").slice(0, 2).toUpperCase())}</span>
						<span><b style="color:#2f4de0">${esc(doc.customer_name || doc.party_name || "")}</b><div class="s">${esc(contact)}</div></span></div></div>
					<div><div class="sec">CUSTOMER PHONE</div><input data-k="phone" value="${esc(doc.contact_mobile || (doc._contacts && doc._contacts[0] ? doc._contacts[0].phone : ""))}" placeholder="Phone number"></div>
				</div>
				<div style="margin-top:8px"><div class="sec">CUSTOMER EMAIL <span style="color:#be123c">*</span></div><input type="email" data-k="email" value="${esc(doc.contact_email || (doc._contacts && doc._contacts[0] ? doc._contacts[0].email : ""))}" placeholder="customer@email.com"></div>
				<div style="margin-top:8px"><div class="sec">PARTICIPANTS</div><div data-ms="pp"></div></div>
				<div style="margin-top:8px"><div class="sec">DETAILS / AGENDA</div><textarea data-k="body" placeholder="Appointment agenda, location, meeting link…"></textarea></div>`,
			Task: `
				<div><div class="sec">SUBJECT <span style="color:#be123c">*</span></div><input data-k="text" placeholder="e.g. Send revised BOM and commercial terms"></div>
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
					<div class="sec">COMMENT <span style="color:#be123c">*</span></div>
					<textarea data-k="text" id="olv3CommentText" style="height:140px" placeholder="Write a comment… type @ to mention someone"></textarea>
					<div id="olv3MentionDropdown" class="mention-dropdown hidden"></div>
				</div>`,
		};

		$(".olv3-ov").remove();
		const $ov = $(`
			<div class="olv3-ov">
				<div class="olv3-dlg olv3-af ${type === 'Comment' ? 'olv3-af-comment' : ''}" style="--ac:${t[1]};--acbg:${t[0]}" role="dialog" aria-label="${TITLE}">
					<div class="hd" style="background:${t[0]};border-bottom:none;align-items:center">
						<span class="ico" style="color:${t[1]}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${t[2]}"></path></svg></span>
						<div style="flex-grow:1"><div class="ttl" style="color:${t[1]}">${TITLE}</div>
						<div style="font-size:13px;color:#5b6180;margin-top:2px">${esc(doc.name)} · ${esc(doc.customer_name || doc.party_name || "")}</div></div>
						<button class="x" data-act="close" aria-label="Close">×</button>
					</div>
					<div class="bd">${BODY[type] || ""}</div>
					<div class="ft">
						<button class="c" data-act="close">Cancel</button>
						<button class="s" data-act="save" style="background:${t[1]}">${BTN_LABEL}</button>
					</div>
				</div>
			</div>`).appendTo("body");

		const close = () => { $ov.remove(); $(document).off("keydown.qlv3af"); };
		$(document).on("keydown.qlv3af", (e) => { if (e.key === "Escape") close(); });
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
				parties: [{ type: doc.quotation_to || "Customer", name: doc.party_name || doc.customer_name }],
			});
			if (!isEdit) callContact.set(doc.contact_person, doc.contact_display);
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
					if (c.custom_sales_person || c.sales_person) {
						$ov.find('[data-k="sales_team"]').val(c.custom_sales_person || c.sales_person);
					}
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
					$ov.find('[data-k="body"]').val(a.details || a.customer_details || "");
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

		// @-mention autocomplete for Comment
		const mentionMap = {};
		if (type === "Comment") {
			const $dd = $ov.find("#olv3MentionDropdown");
			const $ta = $ov.find("#olv3CommentText");
			me.setupMentionAutocomplete($ta, $dd, mentionMap);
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
						method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.save_quotation_crm_note",
						args: { name: doc.name, note: text, doc_id: docId }
					});
				} else if (type === "Call") {
					const picked = await callContact.resolve();
					if (!picked.ok) { $btn.prop("disabled", false); return; }
					const startDate = val("date") || today;
					const startTime = val("time") || moment().format("HH:mm");
					const endDate = val("end_date") || startDate;
					const endTime = val("end_time") || moment().add(cint(seg("mins")) || 15, "minutes").format("HH:mm");
					await frappe.call({
						method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.save_quotation_call",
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
							doc_id: docId,
							sales_person: currentSP || val("sales_team") || undefined
						}
					});
				} else if (type === "Appointment") {
					await frappe.call({
						method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.save_quotation_appointment",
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
						method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.save_quotation_task",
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
								reference_doctype: "Quotation",
								reference_name: doc.name,
								content: html,
								comment_email: frappe.session.user,
								comment_by: frappe.session.user_fullname || frappe.session.user,
							},
							callback: (r) => (r && r.message ? resolve(r.message) : reject(new Error("Failed to post comment"))),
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

	/* ==========================================================================
	   Quote to COF Gate: Sales Stage Check, ORC Wizard & COF New Form View
	   ========================================================================== */
	openCofNewView(record) {
		const me = this;
		const proceed = (fullDoc) => {
			const doc = fullDoc || record;
			frappe._cofFromQuotation = {
				quotation_id: doc.name,
				title: doc.title || doc.subject || doc.name,
				customer: doc.party_name || doc.customer,
				customer_name: doc.customer_name || doc.party_name || doc.customer,
				company: doc.company,
				transaction_date: doc.transaction_date,
				customer_address: doc.customer_address,
				address_display: doc.address_display,
				shipping_address_name: doc.shipping_address_name,
				shipping_address: doc.shipping_address,
				company_address: doc.company_address,
				company_address_display: doc.company_address_display,
				contact_person: doc.contact_person,
				contact_display: doc.contact_display || "",
				contact_email: doc.contact_email,
				contact_mobile: doc.contact_mobile,
				contact_phone: doc.contact_phone,
				contact_list: doc.contact_list || [],
				total_quantity: doc.total_qty || doc.total_quantity,
				total: doc.total || doc.net_total,
				net_total: doc.net_total || doc.total,
				tax_category: doc.tax_category,
				taxes_and_charges: doc.taxes_and_charges,
				taxes: doc.taxes || [],
				total_taxes_and_charges: doc.total_taxes_and_charges,
				grand_total: doc.grand_total,
				rounded_total: doc.rounded_total || doc.grand_total,
				tc_name: doc.tc_name,
				terms: doc.terms,
				payment_terms_template: doc.payment_terms_template,
				payment_schedule: doc.payment_schedule || [],
				custom_payment_terms: doc.custom_payment_terms || [],
				custom_payment_terms_reason: doc.custom_payment_terms_reason || "",
				sales_team: doc.sales_team || [],
				items: (doc.items || []).map(it => ({
					item_code: it.item_code,
					item_name: it.item_name,
					description: it.description,
					qty: it.qty,
					rate: it.rate,
					uom: it.uom,
					amount: it.amount,
					renewal_status: it.renewal_status,
					opportunity_type: it.renewal_status || it.opportunity_type || it.custom_opportunity_type || "New",
					custom_opportunity_type: it.custom_opportunity_type,
					renewal_id: it.renewal_id,
				})),
			};
			frappe.set_route("cof-list-v3", "new");
		};

		frappe.call({
			method: "frappe.client.get",
			args: { doctype: "Quotation", name: record.name },
			callback: (r) => {
				proceed(r && r.message ? r.message : record);
			},
			error: () => proceed(record)
		});
	}

	runQuoteToCofGate(record, onPass) {
		const me = this;
		const oppId = record && record.opportunity;
		if (!oppId) {
			onPass();
			return; // no linked opportunity → proceed directly
		}

		const proceedWithQuote = (quoteDoc) => {
			const rec = quoteDoc || record;
			const quoteItemCodes = (rec.items || [])
				.map((it) => it.item_code)
				.filter(Boolean);

			frappe.call({
				method: "frappe.client.get",
				args: { doctype: "Opportunity", name: oppId },
				error: () => proceedToOrcChain(),
				callback: (r) => {
					const oppDoc = r && r.message;
					const oppItems = (oppDoc && oppDoc.items) || [];

					// Match opportunity items against the items being carried into this COF
					const relevantOppItems = quoteItemCodes.length
						? oppItems.filter((oi) => quoteItemCodes.includes(oi.item_code))
						: oppItems;

					const notClosedWon = relevantOppItems.filter((oi) => oi.sales_stage !== "Closed Won");

					const proceedToOrcChain = () => {
						const d = new frappe.ui.Dialog({
							title: "ORC Check",
							fields: [{
								fieldtype: "HTML",
								fieldname: "orc_check_html",
								options: `
									<div style="padding:4px 0 12px;">
										<div style="display:flex;align-items:flex-start;gap:10px;background:rgba(59,126,248,0.06);border:1px solid rgba(59,126,248,0.2);border-radius:10px;padding:12px 14px;margin-bottom:16px;">
											<i class="ti ti-info-circle" style="color:#3b7ef8;font-size:16px;margin-top:1px;"></i>
											<div style="font-size:12px;color:#1e40af;line-height:1.5;">
												Some items may require an <strong>ORC (Order Received Confirmation)</strong> before the Customer Order Form can be created. Please confirm below.
											</div>
										</div>

										<div style="margin-bottom:6px;font-size:12px;font-weight:600;color:#374151;">Does any item have ORC?</div>
										<div style="display:flex;gap:8px;margin-bottom:16px;">
											<button type="button" class="ql-orc-choice" data-choice="has-orc-yes" style="flex:1;padding:10px;border-radius:8px;border:1px solid rgba(0,0,0,0.1);background:#fff;font-size:13px;font-weight:600;color:#374151;cursor:pointer;">Yes</button>
											<button type="button" class="ql-orc-choice" data-choice="has-orc-no" style="flex:1;padding:10px;border-radius:8px;border:1px solid rgba(0,0,0,0.1);background:#fff;font-size:13px;font-weight:600;color:#374151;cursor:pointer;">No</button>
										</div>

										<div id="qlOrcCreatedWrap" style="display:none;">
											<div style="margin-bottom:6px;font-size:12px;font-weight:600;color:#374151;">Have you created the ORC?</div>
											<div style="display:flex;gap:8px;">
												<button type="button" class="ql-orc-choice" data-choice="created-yes" style="flex:1;padding:10px;border-radius:8px;border:1px solid rgba(22,163,74,0.3);background:rgba(22,163,74,0.06);font-size:13px;font-weight:600;color:#16a34a;cursor:pointer;">
													<i class="ti ti-check" style="margin-right:5px;"></i>Yes, created
												</button>
												<button type="button" class="ql-orc-choice" data-choice="created-no" style="flex:1;padding:10px;border-radius:8px;border:1px solid rgba(217,119,6,0.3);background:rgba(217,119,6,0.06);font-size:13px;font-weight:600;color:#d97706;cursor:pointer;">
													<i class="ti ti-x" style="margin-right:5px;"></i>Not yet
												</button>
											</div>
										</div>
									</div>`,
							}],
						});

						d.$wrapper.find(".modal-footer").hide();
						d.get_close_btn().off("click.qlorc").on("click.qlorc", () => d.hide());
						d.$wrapper.find(".btn-modal-close").off("click.qlorc").on("click.qlorc", () => d.hide());

						d.$wrapper.on("click", ".ql-orc-choice", function () {
							const choice = $(this).data("choice");

							if (choice === "has-orc-no") {
								d.hide();
								onPass(); // No ORC → proceed
								return;
							}

							if (choice === "has-orc-yes") {
								d.$wrapper.find("#qlOrcCreatedWrap").slideDown(150);
								d.$wrapper.find(".ql-orc-choice[data-choice^='has-orc']").css({ opacity: 0.5, "pointer-events": "none" });
								$(this).css({ opacity: 1, "border-color": "#3b7ef8", background: "rgba(59,126,248,0.06)" });
								return;
							}

							if (choice === "created-yes") {
								d.hide();
								onPass(); // ORC created → proceed
								return;
							}

							if (choice === "created-no") {
								d.hide();
								me._checkOrcItemsAndOpen(oppDoc, oppId, rec, onPass);
								return;
							}
						});

						d.show();
					};

					// Soft gate: offer to mark items Closed Won inline, instead of blocking
					if (!notClosedWon.length) {
						proceedToOrcChain();
						return;
					}

					// Soft gate: styled dialog offering to mark items Closed Won inline
					const itemRows = notClosedWon.map(oi => `
						<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid rgba(0,0,0,0.06);border-radius:8px;margin-bottom:8px;background:#fff;">
							<div style="width:30px;height:30px;border-radius:8px;background:rgba(217,119,6,0.1);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
								<i class="ti ti-package" style="font-size:14px;color:#d97706;"></i>
							</div>
							<div style="flex:1;min-width:0;">
								<div style="font-size:13px;font-weight:600;color:#111827;">${frappe.utils.escape_html(oi.item_name || oi.item_code || "Item")}</div>
								${oi.item_code ? `<div style="font-size:11px;color:#9ca3af;">${frappe.utils.escape_html(oi.item_code)}</div>` : ""}
							</div>
							<span style="font-size:10px;font-weight:700;color:#d97706;background:rgba(217,119,6,0.1);padding:3px 10px;border-radius:20px;white-space:nowrap;">${frappe.utils.escape_html(oi.sales_stage || "Not Set")}</span>
						</div>`).join("");

					const d = new frappe.ui.Dialog({
						title: "Sales Stage Update Needed",
						fields: [{
							fieldtype: "HTML",
							fieldname: "closed_won_html",
							options: `
								<div style="padding:4px 0 12px;">
									<div style="display:flex;align-items:flex-start;gap:10px;background:rgba(217,119,6,0.06);border:1px solid rgba(217,119,6,0.2);border-radius:10px;padding:12px 14px;margin-bottom:14px;">
										<i class="ti ti-alert-triangle" style="color:#d97706;font-size:16px;margin-top:1px;"></i>
										<div style="font-size:12px;color:#92400e;line-height:1.5;">
											The following item(s) are not yet marked <strong>Closed Won</strong> on the linked Opportunity. Mark them now to continue creating the Customer Order Form.
										</div>
									</div>
									${itemRows}
								</div>`,
						}],
						primary_action_label: "Mark as Closed Won & Continue",
						primary_action: () => {
							const notClosedWonKeys = new Set(notClosedWon.map(oi => oi.name || oi.item_code));
							(oppDoc.items || []).forEach((row) => {
								if (notClosedWonKeys.has(row.name) || notClosedWonKeys.has(row.item_code)) {
									row.sales_stage = "Closed Won";
								}
							});
							frappe.call({
								method: "frappe.client.save",
								args: { doc: oppDoc },
								callback: (r2) => {
									if (r2.message) {
										frappe.show_alert({ message: "Sales stage updated to Closed Won.", indicator: "green" });
										d.hide();
										proceedToOrcChain();
									}
								},
								error: () => frappe.show_alert({ message: "Failed to update sales stage. Please update it manually before proceeding.", indicator: "red" }),
							});
						},
						secondary_action_label: "Cancel",
						secondary_action: () => {
							d.hide();
							frappe.show_alert({ message: "Customer Order Form requires all items to be Closed Won.", indicator: "orange" });
						},
					});

					d.get_primary_btn().css({ background: "#16a34a", "border-color": "#16a34a" });
					d.get_close_btn().off("click.qlclose").on("click.qlclose", () => d.hide());
					d.$wrapper.find(".btn-modal-close").off("click.qlclose").on("click.qlclose", () => d.hide());
					d.show();
				},
				error: () => onPass()
			});
		};

		if (!record.items || !record.items.length) {
			frappe.call({
				method: "frappe.client.get",
				args: { doctype: "Quotation", name: record.name },
				callback: (qr) => {
					proceedWithQuote(qr && qr.message ? qr.message : record);
				},
				error: () => proceedWithQuote(record)
			});
		} else {
			proceedWithQuote(record);
		}
	}

	_checkOrcItemsAndOpen(oppDoc, oppId, record, onPass) {
		const me = this;
		const orcItems = (oppDoc.items || []).filter(it => !!it.orc);

		if (!orcItems.length) {
			frappe.msgprint({
				title: "No ORC Items",
				indicator: "orange",
				message: "No items in this Opportunity are marked for ORC. There is nothing to create.",
			});
			return;
		}

		me._openInlineOrcCreation(record, oppDoc, oppId, orcItems, onPass);
	}

	_openInlineOrcCreation(record, oppDoc, oppId, orcItems, onPass) {
		const me = this;
		const state = {
			step: 1,
			sales_partner: "",
			sales_partner_label: "",
			sales_partner_type: "",
			contact_person: "",
			contact_person_label: "",
			account_holder: "",
			pan_number: "",
			tds: { rate: 0.02, remaining: 15000 },
			bankDetailsCache: [],
			items: orcItems.map(it => {
				const qty = Number(it.qty || 0);
				const rate = Number(it.rate || 0);
				const commissionType = it.commission_type || "Unit Rate";
				const rateValue = Number(it.rate_value || 0);
				return {
					item_code: it.item_code,
					item_name: it.item_name,
					image: it.image,
					qty, rate,
					uom: it.uom || "Nos",
					opportunity_item: it.name,
					commission_type: commissionType,
					rate_value: rateValue,
				};
			}),
		};

		let existingPartners = null;
		const custForPartner = record.party_name || record.customer_name || "";
		const fetchExistingPartners = (cb) => {
			if (existingPartners !== null) { cb(existingPartners); return; }
			if (!custForPartner) { existingPartners = []; cb(existingPartners); return; }
			frappe.call({
				method: "frappe.client.get_list",
				args: { doctype: "Sales Partner", filters: { customer_name: custForPartner }, fields: ["name", "partner_name", "partner_type"], limit_page_length: 20, order_by: "modified desc" },
				callback: (r) => { existingPartners = r.message || []; cb(existingPartners); },
				error: () => { existingPartners = []; cb(existingPartners); },
			});
		};

		const commissionAmt = (it) => it.commission_type === "Unit Rate" ? it.rate_value * it.qty : it.rate_value;
		const totalCommission = () => state.items.reduce((s, it) => s + commissionAmt(it), 0);
		const totalQty = () => state.items.reduce((s, it) => s + Number(it.qty || 0), 0);
		const tdsAmount = () => {
			const sub = totalCommission();
			return sub >= state.tds.remaining ? Math.round(sub * state.tds.rate * 100) / 100 : 0;
		};
		// TDS depends on what this PAN already earned in the financial year
		const loadTds = () => frappe.call({
			method: "renewal_module.custom_module.page.orc_list_v3.orc_list_v3.get_tds_context",
			args: { pan_number: state.pan_number },
		}).then((r) => { if (r.message) state.tds = r.message; });
		const grandTotal = () => totalCommission() - tdsAmount();
		const fmt = n => "₹" + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 });

		const steps = [
			{ n: 1, label: "Sales Partner", sub: "Choose partner" },
			{ n: 2, label: "Contact & Bank", sub: "Payee details" },
			{ n: 3, label: "Items", sub: "Commission" },
			{ n: 4, label: "Review & Submit", sub: "Confirm & raise" },
		];

		const stepperHtml = () => `
			<div style="display:flex;border-bottom:1px solid rgba(0,0,0,0.08);margin:-4px -4px 18px;padding:0 4px;">
				${steps.map(s => `
					<div style="flex:1;padding:10px 6px 12px;border-bottom:2px solid ${state.step === s.n ? "#3b7ef8" : (state.step > s.n ? "#16a34a" : "transparent")};text-align:center;">
						<div style="font-size:12px;font-weight:700;color:${state.step === s.n ? "#3b7ef8" : (state.step > s.n ? "#16a34a" : "#9ca3af")};display:flex;align-items:center;justify-content:center;gap:5px;">
							${state.step > s.n ? `<i class="ti ti-circle-check-filled" style="font-size:14px;"></i>` : `<span style="width:16px;height:16px;border-radius:50%;background:${state.step === s.n ? "#3b7ef8" : "#e5e7eb"};color:#fff;font-size:10px;display:inline-flex;align-items:center;justify-content:center;">${s.n}</span>`}
							${s.label}
						</div>
						<div style="font-size:10px;color:#9ca3af;margin-top:2px;">${s.sub}</div>
					</div>`).join("")}
			</div>`;

		const sidebarHtml = () => `
			<div style="background:#f8fafc;border-radius:10px;padding:14px;font-size:12px;">
				<div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#9ca3af;margin-bottom:10px;">This ORC</div>
				<div style="margin-bottom:8px;"><span style="color:#9ca3af;">Opportunity</span><br><strong>${me.escapeAttr(oppId)}</strong></div>
				<div style="margin-bottom:8px;"><span style="color:#9ca3af;">Customer</span><br><strong>${me.escapeAttr(record.party_name || record.customer_name || "—")}</strong></div>
				${state.sales_partner_label ? `<div style="margin-bottom:8px;"><span style="color:#9ca3af;">Sales Partner</span><br><strong>${me.escapeAttr(state.sales_partner_label)}</strong></div>` : ""}
				${state.contact_person_label ? `<div style="margin-bottom:8px;"><span style="color:#9ca3af;">Contact</span><br><strong>${me.escapeAttr(state.contact_person_label)}</strong></div>` : ""}
				<div style="border-top:1px solid rgba(0,0,0,0.06);margin-top:10px;padding-top:10px;">
					<span style="color:#9ca3af;">ORC Items</span><br><strong>${state.items.length}</strong>
				</div>
				<div style="margin-top:8px;">
					<span style="color:#9ca3af;">Total Qty</span><br><strong>${totalQty()}</strong>
				</div>
				<div style="margin-top:8px;">
					<span style="color:#9ca3af;">Sub Total</span><br><strong>${fmt(totalCommission())}</strong>
				</div>
				<div style="margin-top:8px;">
					<span style="color:#9ca3af;">(-) TDS @ 2%</span><br><strong style="color:#dc2626;">${fmt(tdsAmount())}</strong>
				</div>
				<div style="border-top:1px solid rgba(0,0,0,0.06);margin-top:8px;padding-top:8px;">
					<span style="color:#9ca3af;">Grand Total</span><br><strong style="color:#16a34a;">${fmt(grandTotal())}</strong>
				</div>
			</div>`;

		const spColors = ["#3b7ef8", "#16a34a", "#d97706", "#7c3aed", "#dc2626", "#0891b2"];
		const renderSpCard = (label, type, customer, owner) => {
			const initials = (label || "?").split(" ").map(w => w[0]).join("").substring(0, 2).toUpperCase();
			const clr = spColors[label ? label.length % spColors.length : 0];
			return `
				<div style="display:flex;align-items:center;gap:12px;padding:14px;border:1.5px solid #3b7ef8;background:rgba(59,126,248,0.04);border-radius:10px;">
					<div style="width:38px;height:38px;border-radius:9px;background:${clr}1a;display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:14px;font-weight:700;color:${clr};">${me.escapeAttr(initials)}</div>
					<div style="flex:1;min-width:0;">
						<div style="font-size:13px;font-weight:700;color:#111827;">${me.escapeAttr(label)}</div>
						<div style="font-size:11px;color:#9ca3af;margin-top:1px;">${me.escapeAttr(type || "Partner")}</div>
						${customer ? `<div style="font-size:11px;color:#374151;margin-top:4px;display:flex;align-items:center;gap:4px;"><i class="ti ti-building-store" style="font-size:11px;color:#9ca3af;"></i>${me.escapeAttr(customer)}</div>` : ""}
						${owner ? `<div style="font-size:11px;color:#374151;margin-top:2px;display:flex;align-items:center;gap:4px;"><i class="ti ti-user" style="font-size:11px;color:#9ca3af;"></i>${me.escapeAttr(owner)}</div>` : ""}
					</div>
					<div style="width:18px;height:18px;border-radius:50%;background:#3b7ef8;flex-shrink:0;display:flex;align-items:center;justify-content:center;">
						<i class="ti ti-check" style="font-size:11px;color:#fff;"></i>
					</div>
				</div>`;
		};

		const step1Html = () => `
			<div>
				<div id="qlOrcExistingSpWrap" style="margin-bottom:18px;"></div>
				<label style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#9ca3af;display:block;margin-bottom:8px;">${existingPartners && existingPartners.length ? "Or search all Sales Partners" : "Select Sales Partner"} <span style="color:#dc2626;">*</span></label>
				<input type="text" id="qlOrcSpInput" class="ql-field-input" placeholder="Search Sales Partner…" autocomplete="off" value="${me.escapeAttr(state.sales_partner_label)}" style="width:100%;height:38px;max-width:420px;border:1px solid #cbd5e1;border-radius:8px;padding:0 12px;font-size:13px;">
				<div id="qlOrcSpDD" style="position:relative;max-width:420px;"></div>
				<div id="qlOrcSpCardWrap" style="margin-top:16px;max-width:420px;">
					${state.sales_partner ? renderSpCard(state.sales_partner_label, state.sales_partner_type, state.sales_partner_customer, state.sales_partner_owner) : ""}
				</div>
			</div>`;

		const step2Html = () => `
			<div style="max-width:480px;">
				${state.bankDetailsCache.length ? `
				<label style="font-size:12px;font-weight:600;color:#374151;display:block;margin-bottom:6px;">Contact Person <span style="color:#dc2626;">*</span></label>
				<select id="qlOrcContactSelect" class="ql-field-input" style="width:100%;height:38px;margin-bottom:16px;border:1px solid #cbd5e1;border-radius:8px;padding:0 10px;font-size:13px;">
					<option value="">Select contact…</option>
					${state.bankDetailsCache.map(b => `<option value="${me.escapeAttr(b.person)}" ${state.contact_person === b.person ? "selected" : ""}>${me.escapeAttr(b._label || b.person)}</option>`).join("")}
				</select>
				<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
					<div>
						<label style="font-size:12px;color:#9ca3af;display:block;margin-bottom:4px;">Account Holder</label>
						<div style="font-size:13px;font-weight:600;padding:9px 12px;background:#f8fafc;border-radius:6px;border:1px solid #e2e8f0;">${me.escapeAttr(state.account_holder) || "—"}</div>
					</div>
					<div>
						<label style="font-size:12px;color:#9ca3af;display:block;margin-bottom:4px;">PAN Number</label>
						<div style="font-size:13px;font-weight:600;padding:9px 12px;background:#f8fafc;border-radius:6px;border:1px solid #e2e8f0;">${me.escapeAttr(state.pan_number) || "—"}</div>
					</div>
				</div>
				<button type="button" id="qlOrcAddBankBtn" style="margin-top:14px;padding:7px 14px;border-radius:6px;border:1px solid rgba(59,126,248,0.3);background:rgba(59,126,248,0.04);color:#3b7ef8;font-size:12px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:5px;">
					<i class="ti ti-plus" style="font-size:13px;"></i> Add Another Contact
				</button>
				` : `
				<div style="text-align:center;padding:28px 16px;border:2px dashed rgba(0,0,0,0.12);border-radius:10px;background:#f7f8fa;">
					<i class="ti ti-user-off" style="font-size:26px;color:#d1d5db;display:block;margin-bottom:8px;"></i>
					<div style="font-size:13px;font-weight:600;color:#374151;margin-bottom:4px;">No bank/contact details on file</div>
					<div style="font-size:12px;color:#9ca3af;margin-bottom:14px;">This Sales Partner needs a payee contact before an ORC can be raised.</div>
					<button type="button" id="qlOrcAddBankBtn" class="btn btn-primary" style="height:34px;background:#3b7ef8;border-color:#3b7ef8;font-size:12.5px;font-weight:600;border-radius:8px;padding:0 14px;color:#fff;cursor:pointer;">
						<i class="ti ti-plus"></i> Add Bank &amp; Contact Details
					</button>
				</div>
				`}
			</div>`;

		const step3Html = () => `
			<div style="border:1px solid rgba(0,0,0,0.08);border-radius:10px;overflow:hidden;">
				<table style="width:100%;border-collapse:collapse;">
					<thead><tr style="background:#f8fafc;">
						<th style="padding:8px;font-size:10px;font-weight:700;text-transform:uppercase;color:#9ca3af;">#</th>
						<th style="padding:8px;text-align:left;font-size:10px;font-weight:700;text-transform:uppercase;color:#9ca3af;">Item</th>
						<th style="padding:8px;font-size:10px;font-weight:700;text-transform:uppercase;color:#9ca3af;">Qty</th>
						<th style="padding:8px;text-align:right;font-size:10px;font-weight:700;text-transform:uppercase;color:#9ca3af;">Rate/Value</th>
						<th style="padding:8px;font-size:10px;font-weight:700;text-transform:uppercase;color:#9ca3af;">Commission Type</th>
						<th style="padding:8px;text-align:right;font-size:10px;font-weight:700;text-transform:uppercase;color:#9ca3af;">Commission Amt</th>
					</tr></thead>
					<tbody id="qlOrcItemsBody">
						${state.items.map((it, i) => `
						<tr data-idx="${i}" style="border-bottom:1px solid rgba(0,0,0,0.06);">
							<td style="padding:8px;text-align:center;color:#9ca3af;font-size:11px;">${i + 1}</td>
							<td style="padding:8px;">
								<div style="display:flex;align-items:center;gap:8px;">
									${it.image ? `<img src="${me.escapeAttr(it.image)}" style="width:32px;height:32px;border-radius:6px;object-fit:cover;flex-shrink:0;">` : `<div style="width:32px;height:32px;border-radius:6px;background:#f1f5f9;display:flex;align-items:center;justify-content:center;flex-shrink:0;"><i class="ti ti-package" style="font-size:14px;color:#94a3b8;"></i></div>`}
									<div>
										<div style="font-size:12px;font-weight:600;color:#111827;">${me.escapeAttr(it.item_name || it.item_code)}</div>
										<div style="font-size:10px;color:#9ca3af;">${me.escapeAttr(it.item_code)}</div>
									</div>
								</div>
							</td>
							<td style="padding:8px;text-align:center;font-size:12px;font-weight:600;">${it.qty}</td>
							<td style="padding:8px;text-align:right;">
								<input type="number" class="ql-orc-rate-value ql-field-input" data-idx="${i}" value="${it.rate_value}" style="width:90px;height:30px;text-align:right;font-size:12px;border:1px solid #cbd5e1;border-radius:6px;padding:0 6px;">
							</td>
							<td style="padding:8px;text-align:center;">
								<select class="ql-orc-commission-type ql-field-input" data-idx="${i}" style="height:30px;font-size:12px;width:110px;border:1px solid #cbd5e1;border-radius:6px;padding:0 6px;">
									<option value="Unit Rate" ${it.commission_type === "Unit Rate" ? "selected" : ""}>Unit Rate</option>
									<option value="Total Value" ${it.commission_type === "Total Value" ? "selected" : ""}>Total Value</option>
								</select>
							</td>
							<td style="padding:8px;text-align:right;font-size:12px;font-weight:700;color:#111827;" class="ql-orc-commission-amt">${fmt(commissionAmt(it))}</td>
						</tr>`).join("")}
					</tbody>
				</table>
			</div>
			<div style="display:flex;justify-content:flex-end;margin-top:10px;">
				<span style="font-size:12px;font-weight:600;color:#374151;">Total Commission: <span id="qlOrcTotalCommission" style="color:#16a34a;">${fmt(totalCommission())}</span></span>
			</div>`;

		const step4Html = () => `
			<div style="max-width:560px;">
				<div style="background:#f8fafc;border-radius:10px;padding:16px;margin-bottom:14px;border:1px solid #e2e8f0;">
					<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;font-size:13px;">
						<div><span style="color:#9ca3af;font-size:11px;">Sales Partner</span><br><strong>${me.escapeAttr(state.sales_partner_label)}</strong></div>
						<div><span style="color:#9ca3af;font-size:11px;">Contact Person</span><br><strong>${me.escapeAttr(state.contact_person_label)}</strong></div>
						<div><span style="color:#9ca3af;font-size:11px;">Account Holder</span><br><strong>${me.escapeAttr(state.account_holder)}</strong></div>
						<div><span style="color:#9ca3af;font-size:11px;">PAN Card</span><br>${state.pan_number ? `<span style="font-size:13px;font-weight:700;color:#3b7ef8;">${me.escapeAttr(state.pan_number)}</span>` : `<strong style="color:#dc2626;">Not provided</strong>`}</div>
					</div>
				</div>
				<div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#9ca3af;margin-bottom:8px;">${state.items.length} ORC Item(s)</div>
				${state.items.map(it => `
					<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid rgba(0,0,0,0.05);font-size:12px;">
						<span>${me.escapeAttr(it.item_name || it.item_code)} (Qty: ${it.qty})</span>
						<strong style="color:#16a34a;">${fmt(commissionAmt(it))}</strong>
					</div>
				`).join("")}
			</div>`;

		const bodyHtml = () => {
			const content = state.step === 1 ? step1Html() : state.step === 2 ? step2Html() : state.step === 3 ? step3Html() : step4Html();
			return `
			<div style="display:flex;gap:20px;">
				<div style="flex:1;min-width:0;">${content}</div>
				<div id="qlOrcSidebar" style="width:220px;flex-shrink:0;">${sidebarHtml()}</div>
			</div>
			<div style="display:flex;justify-content:space-between;align-items:center;margin-top:24px;padding-top:16px;border-top:1px solid rgba(0,0,0,0.08);">
				<span style="font-size:11px;color:#9ca3af;">Step ${state.step} of 4</span>
				<div style="display:flex;gap:8px;">
					${state.step > 1 ? `<button id="qlOrcBack" class="btn btn-default" type="button" style="height:34px;border-radius:8px;padding:0 14px;cursor:pointer;">Back</button>` : `<button id="qlOrcCancel" class="btn btn-default" type="button" style="height:34px;border-radius:8px;padding:0 14px;cursor:pointer;">Cancel</button>`}
					${state.step < 4
					? `<button id="qlOrcNext" class="btn btn-primary" type="button" style="height:34px;background:#3b7ef8;border-color:#3b7ef8;border-radius:8px;padding:0 14px;color:#fff;cursor:pointer;">Next</button>`
					: `<button id="qlOrcSubmit" class="btn btn-primary" type="button" style="height:34px;background:#16a34a;border-color:#16a34a;border-radius:8px;padding:0 14px;color:#fff;cursor:pointer;">Create ORC</button>`}
				</div>
			</div>`;
		};

		const d = new frappe.ui.Dialog({
			title: "Create ORC",
			size: "extra-large",
			fields: [{ fieldtype: "HTML", fieldname: "orc_wizard_html", options: `<div id="qlOrcStepper">${stepperHtml()}</div><div id="qlOrcBody">${bodyHtml()}</div>` }],
		});

		const ensureSalesPartnerUtilsLoaded = () => new Promise((resolve, reject) => {
			if (window.renewal_module?.sales_partner_utils?.openAddBankDetailDialog) {
				return resolve();
			}
			frappe.require(["/assets/renewal_module/js/issue_themes/shared/sales_partner_utils.js"], () => {
				if (window.renewal_module?.sales_partner_utils?.openAddBankDetailDialog) {
					resolve();
				} else {
					reject(new Error("sales_partner_utils not available"));
				}
			});
		});

		const repaint = () => {
			d.$wrapper.find("#qlOrcStepper").html(stepperHtml());
			d.$wrapper.find("#qlOrcBody").html(bodyHtml());
			bindStepEvents();
		};

		const bindStepEvents = () => {
			d.$wrapper.find("#qlOrcCancel").off("click").on("click", () => d.hide());
			d.$wrapper.find("#qlOrcBack").off("click").on("click", () => { state.step--; repaint(); });
			d.$wrapper.find("#qlOrcNext").off("click").on("click", () => {
				if (state.step === 1 && !state.sales_partner) {
					frappe.show_alert({ message: "Please select a Sales Partner.", indicator: "orange" });
					return;
				}
				if (state.step === 2 && (!state.contact_person || !state.account_holder || !state.pan_number)) {
					frappe.show_alert({ message: "Please select a Contact Person with valid bank details.", indicator: "orange" });
					return;
				}
				state.step++;
				repaint();
			});
			d.$wrapper.find("#qlOrcSubmit").off("click").on("click", () => submitOrc());

			if (state.step === 1) {
				fetchExistingPartners((rows) => {
					const $wrap = d.$wrapper.find("#qlOrcExistingSpWrap");
					if (!rows.length) { $wrap.html(""); return; }
					const colors = ["#3b7ef8", "#16a34a", "#d97706", "#7c3aed", "#dc2626", "#0891b2"];
					$wrap.html(`
						<label style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#9ca3af;display:block;margin-bottom:8px;">Existing Partners for ${me.escapeAttr(custForPartner)}</label>
						<div style="display:flex;flex-direction:column;gap:8px;max-width:420px;">
							${rows.map((row, i) => {
								const label = row.partner_name || row.name;
								const initials = label.split(" ").map(w => w[0]).join("").substring(0, 2).toUpperCase();
								const clr = colors[i % colors.length];
								const active = state.sales_partner === row.name;
								return `
								<div class="ql-orc-existing-sp" data-name="${me.escapeAttr(row.name)}" data-label="${me.escapeAttr(label)}" data-type="${me.escapeAttr(row.partner_type || "")}"
									style="display:flex;align-items:center;gap:10px;padding:10px 12px;border:1.5px solid ${active ? "#3b7ef8" : "rgba(0,0,0,0.08)"};background:${active ? "rgba(59,126,248,0.04)" : "#fff"};border-radius:10px;cursor:pointer;transition:.12s;">
									<div style="width:30px;height:30px;border-radius:8px;background:${clr}1a;color:${clr};display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex-shrink:0;">${me.escapeAttr(initials)}</div>
									<div style="flex:1;min-width:0;">
										<div style="font-size:13px;font-weight:600;color:#111827;">${me.escapeAttr(label)}</div>
										${row.partner_type ? `<div style="font-size:10px;color:#9ca3af;">${me.escapeAttr(row.partner_type)}</div>` : ""}
									</div>
									${active ? `<i class="ti ti-circle-check-filled" style="font-size:16px;color:#3b7ef8;flex-shrink:0;"></i>` : `<i class="ti ti-circle" style="font-size:16px;color:#d1d5db;flex-shrink:0;"></i>`}
								</div>`;
							}).join("")}
						</div>`);

					$wrap.off("click", ".ql-orc-existing-sp").on("click", ".ql-orc-existing-sp", function () {
						state.sales_partner = $(this).data("name");
						state.sales_partner_label = $(this).data("label");
						state.sales_partner_type = $(this).data("type");
						state.sales_partner_customer = custForPartner;
						state.sales_partner_owner = "";
						d.$wrapper.find("#qlOrcSpInput").val("");
						d.$wrapper.find("#qlOrcSpDD").html("");
						d.$wrapper.find("#qlOrcSpCardWrap").html(renderSpCard(state.sales_partner_label, state.sales_partner_type, state.sales_partner_customer, state.sales_partner_owner));
						d.$wrapper.find("#qlOrcSidebar").html(sidebarHtml());
						$wrap.find(".ql-orc-existing-sp").each(function () {
							const isThis = $(this).data("name") === state.sales_partner;
							$(this).css({ "border-color": isThis ? "#3b7ef8" : "rgba(0,0,0,0.08)", background: isThis ? "rgba(59,126,248,0.04)" : "#fff" });
							$(this).find("i").attr("class", isThis ? "ti ti-circle-check-filled" : "ti ti-circle").css("color", isThis ? "#3b7ef8" : "#d1d5db");
						});

						// reset step 2 state and re-fetch bank details for this partner
						state.contact_person = "";
						state.contact_person_label = "";
						state.account_holder = "";
						state.pan_number = "";
						state.bankDetailsCache = [];

						frappe.call({
							method: "frappe.client.get",
							args: { doctype: "Sales Partner", name: state.sales_partner },
							callback: (r) => {
								const sp = r.message;
								const bankRows = (sp && sp.bank_details) || [];
								if (!bankRows.length) { state.bankDetailsCache = []; return; }
								const personNames = [...new Set(bankRows.map(b => b.person).filter(Boolean))];
								frappe.call({
									method: "frappe.client.get_list",
									args: { doctype: "Contact", filters: { name: ["in", personNames] }, fields: ["name", "full_name"] },
									callback: (cr) => {
										const contactMap = {};
										(cr.message || []).forEach(c => contactMap[c.name] = c.full_name || c.name);
										state.bankDetailsCache = bankRows.map(b => ({ ...b, _label: contactMap[b.person] || b.person }));
									},
								});
							},
						});
					});
				});

				d.$wrapper.find("#qlOrcSpInput").off("input").on("input", frappe.utils.debounce(function () {
					const q = $(this).val();
					if (!q) { d.$wrapper.find("#qlOrcSpDD").html(""); return; }
					frappe.call({
						method: "frappe.client.get_list",
						args: { doctype: "Sales Partner", filters: [["partner_name", "like", `%${q}%`]], fields: ["name", "partner_name", "partner_type", "customer_name", "owner"], limit_page_length: 15 },
						callback: (r) => {
							const rows = r.message || [];
							if (!rows.length) {
								d.$wrapper.find("#qlOrcSpDD").html(me._renderSpDropdown(q, [], {}, {}));
								return;
							}
							const custNames = [...new Set(rows.map(row => row.customer_name).filter(Boolean))];
							const ownerEmails = [...new Set(rows.map(row => row.owner).filter(Boolean))];

							Promise.all([
								custNames.length ? new Promise(res => frappe.call({
									method: "frappe.client.get_list",
									args: { doctype: "Customer", filters: { name: ["in", custNames] }, fields: ["name", "customer_name"], limit_page_length: custNames.length },
									callback: (rc) => res(rc.message || []),
									error: () => res([]),
								})) : Promise.resolve([]),
								ownerEmails.length ? new Promise(res => frappe.call({
									method: "frappe.client.get_list",
									args: { doctype: "User", filters: { name: ["in", ownerEmails] }, fields: ["name", "full_name"], limit_page_length: ownerEmails.length },
									callback: (ru) => res(ru.message || []),
									error: () => res([]),
								})) : Promise.resolve([]),
							]).then(([custRows, userRows]) => {
								const custMap = {}; custRows.forEach(c => custMap[c.name] = c.customer_name || c.name);
								const ownerMap = {}; userRows.forEach(u => ownerMap[u.name] = u.full_name || u.name);
								d.$wrapper.find("#qlOrcSpDD").html(me._renderSpDropdown(q, rows, custMap, ownerMap));
								d.$wrapper.find(".ql-orc-sp-opt")
									.on("mouseenter", function () { $(this).css("background", "rgba(59,126,248,0.05)"); })
									.on("mouseleave", function () { $(this).css("background", "#fff"); });
							});
						},
					});
				}, 300));

				d.$wrapper.off("click", ".ql-orc-sp-opt").on("click", ".ql-orc-sp-opt", function () {
					state.sales_partner = $(this).data("name");
					state.sales_partner_label = $(this).data("label");
					state.sales_partner_type = $(this).data("type");
					state.sales_partner_customer = $(this).data("customer");
					state.sales_partner_owner = $(this).data("owner");
					d.$wrapper.find("#qlOrcSpInput").val(state.sales_partner_label);
					d.$wrapper.find("#qlOrcSpDD").html("");
					d.$wrapper.find("#qlOrcSpCardWrap").html(renderSpCard(state.sales_partner_label, state.sales_partner_type, state.sales_partner_customer, state.sales_partner_owner));
					d.$wrapper.find("#qlOrcSidebar").html(sidebarHtml());

					state.contact_person = "";
					state.contact_person_label = "";
					state.account_holder = "";
					state.pan_number = "";
					state.bankDetailsCache = [];

					frappe.call({
						method: "frappe.client.get",
						args: { doctype: "Sales Partner", name: state.sales_partner },
						callback: (r) => {
							const sp = r.message;
							const bankRows = (sp && sp.bank_details) || [];
							if (!bankRows.length) {
								frappe.show_alert({ message: "This Sales Partner has no bank/contact details on file.", indicator: "orange" });
								state.bankDetailsCache = [];
								return;
							}
							const personNames = [...new Set(bankRows.map(b => b.person).filter(Boolean))];
							frappe.call({
								method: "frappe.client.get_list",
								args: { doctype: "Contact", filters: { name: ["in", personNames] }, fields: ["name", "full_name"] },
								callback: (cr) => {
									const contactMap = {};
									(cr.message || []).forEach(c => contactMap[c.name] = c.full_name || c.name);
									state.bankDetailsCache = bankRows.map(b => ({ ...b, _label: contactMap[b.person] || b.person }));
								},
							});
						},
					});
				});

				d.$wrapper.off("click", ".ql-orc-sp-create").on("click", ".ql-orc-sp-create", function () {
					const prefillName = $(this).data("query") || "";
					d.$wrapper.find("#qlOrcSpDD").html("");
					me._openQuickCreateSalesPartner(prefillName, record.party_name || record.customer_name, (newSp) => {
						state.sales_partner = newSp.name;
						state.sales_partner_label = newSp.partner_name || newSp.name;
						state.sales_partner_type = newSp.partner_type || "";
						d.$wrapper.find("#qlOrcSpInput").val(state.sales_partner_label);
						d.$wrapper.find("#qlOrcSpCardWrap").html(renderSpCard(state.sales_partner_label, state.sales_partner_type));
						d.$wrapper.find("#qlOrcSidebar").html(sidebarHtml());

						state.contact_person = "";
						state.contact_person_label = "";
						state.account_holder = "";
						state.pan_number = "";
						state.bankDetailsCache = [];
						frappe.show_alert({ message: "This new partner has no bank/contact details yet — add them via the Sales Partner record before proceeding to Step 2.", indicator: "orange" });
					});
				});

				d.$wrapper.off("click.qlOrcSpClose").on("click.qlOrcSpClose", (e) => {
					if (!$(e.target).closest("#qlOrcSpInput, #qlOrcSpDD").length) {
						d.$wrapper.find("#qlOrcSpDD").html("");
					}
				});
			}

			if (state.step === 2) {
				d.$wrapper.find("#qlOrcContactSelect").on("change", function () {
					const person = $(this).val();
					const row = state.bankDetailsCache.find(b => b.person === person);
					state.contact_person = person;
					state.contact_person_label = row ? row._label : "";
					state.account_holder = row ? row.person || "" : "";
					state.pan_number = row ? row.pan_number || "" : "";
					repaint();
					loadTds().then(repaint);
				});

				d.$wrapper.find("#qlOrcAddBankBtn").on("click", () => {
					ensureSalesPartnerUtilsLoaded()
						.then(() => {
							const helper = window.renewal_module?.sales_partner_utils?.openAddBankDetailDialog;
							if (!helper) {
								frappe.show_alert({ message: "Sales partner helper not available.", indicator: "red" });
								return;
							}
							helper(state.sales_partner, (newRow) => {
								state.bankDetailsCache.push(newRow);
								state.contact_person = newRow.person;
								state.contact_person_label = newRow._label;
								state.account_holder = newRow.person || "";
								state.pan_number = newRow.pan_number || "";
								repaint();
								loadTds().then(repaint);
							});
						})
						.catch(() => {
							frappe.show_alert({ message: "Unable to load sales partner helper.", indicator: "red" });
						});
				});
			}

			if (state.step === 3) {
				const recalc = () => {
					let total = 0;
					state.items.forEach((it, i) => {
						const amt = commissionAmt(it);
						d.$wrapper.find(`tr[data-idx="${i}"] .ql-orc-commission-amt`).text(fmt(amt));
						total += amt;
					});
					d.$wrapper.find("#qlOrcTotalCommission").text(fmt(total));
				};
				d.$wrapper.find(".ql-orc-rate-value").on("change", function () {
					const i = $(this).data("idx");
					state.items[i].rate_value = Number($(this).val()) || 0;
					recalc();
				});
				d.$wrapper.find(".ql-orc-commission-type").on("change", function () {
					const i = $(this).data("idx");
					state.items[i].commission_type = $(this).val();
					recalc();
				});
			}
		};

		const submitOrc = () => {
			const orcItemRows = state.items.map(it => ({
				item_code: it.item_code,
				item_name: it.item_name,
				qty: it.qty,
				uom: it.uom,
				description: it.description,
				rate: it.rate,
				base_rate: it.rate,
				base_amount: it.rate * it.qty,
				amount: it.rate * it.qty,
				opportunity_item: it.opportunity_item,
				commission_type: it.commission_type,
				rate_value: it.rate_value,
				commission_amount: commissionAmt(it),
			}));

			frappe.call({
				method: "frappe.client.insert",
				args: {
					doc: {
						doctype: "ORC List",
						sales_partner: state.sales_partner,
						opportunity_id: oppId,
						customer_name: record.party_name || record.customer_name || oppDoc.customer_name,
						account_holder: state.account_holder || state.contact_person,
						contact_person: state.contact_person,
						pan_number: state.pan_number,
						items: orcItemRows,
						total_qty: totalQty(),
						sub_total: totalCommission(),
						tds_tax: tdsAmount(),
						grand_total: grandTotal(),
						balance_amount: grandTotal(),
					},
				},
				callback: (r) => {
					if (r.message) {
						frappe.show_alert({ message: `ORC ${r.message.name} created.`, indicator: "green" });
						d.hide();
						onPass();
					}
				},
				error: () => frappe.show_alert({ message: "Failed to create ORC. Please check required fields.", indicator: "red" }),
			});
		};

		d.show();
		bindStepEvents();

		// force a scrollable body + pinned footer inside this specific dialog only
		d.$wrapper.find(".modal-dialog").addClass("ql-orc-dialog-fix");
		if (!$("#qlOrcDialogFixStyle").length) {
			$("<style>", {
				id: "qlOrcDialogFixStyle",
				text: `
			.ql-orc-dialog-fix { max-height: 92vh !important; margin: 4vh auto !important; }
			.ql-orc-dialog-fix .modal-content { max-height: 92vh !important; display: flex !important; flex-direction: column !important; }
			.ql-orc-dialog-fix .modal-body { overflow-y: auto !important; flex: 1 1 auto !important; }
			.ql-orc-dialog-fix .modal-footer { flex-shrink: 0 !important; background: #fff !important; border-top: 1px solid rgba(0,0,0,0.08) !important; position: relative !important; z-index: 5 !important; }
		`
			}).appendTo("head");
		}
	}

	_openQuickCreateSalesPartner(prefillName, customer, onCreated) {
		const cd = new frappe.ui.Dialog({
			title: "New Sales Partner",
			fields: [
				{ fieldtype: "Data", fieldname: "partner_name", label: "Partner Name", reqd: 1, default: prefillName },
				{ fieldtype: "Select", fieldname: "partner_type", label: "Partner Type", options: "\nAgent\nDistributor\nRetailer\nDealer", default: "Agent" },
				{ fieldtype: "Link", fieldname: "customer_name", label: "Customer", options: "Customer", reqd: 1, default: customer || "" },
				{ fieldtype: "Column Break" },
				{ fieldtype: "Link", fieldname: "territory", label: "Territory", options: "Territory" },
			],
			primary_action_label: "Create",
			primary_action: (values) => {
				if (!values.partner_name) {
					frappe.show_alert({ message: "Partner Name is required.", indicator: "orange" });
					return;
				}
				if (!values.customer_name) {
					frappe.show_alert({ message: "Customer is required.", indicator: "orange" });
					return;
				}
				frappe.call({
					method: "frappe.client.insert",
					args: {
						doc: {
							doctype: "Sales Partner",
							partner_name: values.partner_name,
							partner_type: values.partner_type || "Agent",
							customer_name: values.customer_name,
							territory: values.territory || undefined,
						},
					},
					callback: (r) => {
						if (r.message) {
							frappe.show_alert({ message: `Sales Partner "${r.message.name}" created.`, indicator: "green" });
							cd.hide();
							onCreated(r.message);
						}
					},
					error: () => frappe.show_alert({ message: "Failed to create Sales Partner.", indicator: "red" }),
				});
			},
		});
		cd.get_primary_btn().css({ background: "#16a34a", "border-color": "#16a34a" });
		cd.show();
	}

	_renderSpDropdown(q, rows, custMap, ownerMap) {
		const me = this;
		const colors = ["#3b7ef8", "#16a34a", "#d97706", "#7c3aed", "#dc2626", "#0891b2"];
		const rowsHtml = rows.map((row, i) => {
			const label = row.partner_name || row.name;
			const initials = label.split(" ").map(w => w[0]).join("").substring(0, 2).toUpperCase();
			const clr = colors[i % colors.length];
			const custLabel = row.customer_name ? (custMap[row.customer_name] || row.customer_name) : "";
			const ownerLabel = row.owner ? (ownerMap[row.owner] || row.owner) : "";
			return `
				<div class="ql-orc-sp-opt" data-name="${me.escapeAttr(row.name)}" data-label="${me.escapeAttr(label)}" data-type="${me.escapeAttr(row.partner_type || "")}" data-customer="${me.escapeAttr(custLabel)}" data-owner="${me.escapeAttr(ownerLabel)}"
					style="display:flex;align-items:flex-start;gap:10px;padding:10px 12px;cursor:pointer;border-bottom:1px solid rgba(0,0,0,0.05);background:#fff;transition:background .12s;">
					<div style="width:32px;height:32px;border-radius:50%;background:${clr}1a;color:${clr};display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;flex-shrink:0;margin-top:1px;">${me.escapeAttr(initials)}</div>
					<div style="flex:1;min-width:0;">
						<div style="display:flex;align-items:center;gap:8px;">
							<div style="font-size:13px;font-weight:600;color:#111827;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${me.escapeAttr(label)}</div>
							${row.partner_type ? `<span style="font-size:9px;font-weight:700;color:#6b7280;background:#f1f5f9;padding:2px 8px;border-radius:20px;white-space:nowrap;flex-shrink:0;">${me.escapeAttr(row.partner_type)}</span>` : ""}
						</div>
						<div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:3px;">
							${custLabel ? `<span style="display:inline-flex;align-items:center;gap:3px;font-size:11px;color:#6b7280;"><i class="ti ti-building-store" style="font-size:10px;color:#9ca3af;"></i>${me.escapeAttr(custLabel)}</span>` : ""}
							${ownerLabel ? `<span style="display:inline-flex;align-items:center;gap:3px;font-size:11px;color:#6b7280;"><i class="ti ti-user" style="font-size:10px;color:#9ca3af;"></i>${me.escapeAttr(ownerLabel)}</span>` : ""}
						</div>
					</div>
				</div>`;
		}).join("");

		return `
			<div style="position:absolute;z-index:50;background:#fff;border:1px solid rgba(0,0,0,0.1);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,0.12);width:100%;max-height:300px;overflow-y:auto;margin-top:2px;">
				${rowsHtml}
				${!rows.length ? `<div style="padding:14px 12px;text-align:center;font-size:12px;color:#9ca3af;"><i class="ti ti-search-off" style="font-size:20px;display:block;margin-bottom:4px;"></i>No results for "${me.escapeAttr(q)}"</div>` : ""}
				<div class="ql-orc-sp-create" data-query="${me.escapeAttr(q)}" style="padding:10px 12px;font-size:13px;font-weight:600;color:#3b7ef8;cursor:pointer;display:flex;align-items:center;gap:6px;background:rgba(59,126,248,0.04);">
					<i class="ti ti-plus" style="font-size:14px;"></i> Create New Sales Partner${q ? ` "${me.escapeAttr(q)}"` : ""}
				</div>
			</div>`;
	}

	renderTeamAccess(doc) {
		const $box = this.$content.find("#qlv3-team-access");
		if (!$box.length) return;

		const API_TA = "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.";
		const esc = frappe.utils.escape_html;
		const ownerUid = doc.owner || "";
		let ownerName = (ownerUid ? this.userFullName(ownerUid) : null) || doc._owner_full_name || ownerUid || "";
		if (ownerName === "You" || ownerName === __("You")) {
			ownerName = doc._owner_full_name
				|| (frappe.boot && frappe.boot.user && (frappe.boot.user.fullname || frappe.boot.user.full_name))
				|| (typeof frappe.user_info === "function" && frappe.user_info(ownerUid) && frappe.user_info(ownerUid).fullname)
				|| (ownerUid === "Administrator" ? "Administrator" : ownerUid)
				|| "";
		}
		const ownerIni = ownerName.split(" ").filter(Boolean).map((w) => w[0]).join("").toUpperCase().slice(0, 2) || "GP";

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
			Global: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1 4-10z"></path></svg>',
		};
		const VIS_HINT = {
			Private: "Only the owner and their managers",
			Team: "Owner, managers and everyone in these teams",
			Global: "Everyone whose role allows Quotation",
		};
		const segBtn = (v) => {
			const on = v === vis;
			return `<button type="button" class="qlv3-ta-seg-btn ${on ? "active" : ""}" data-vis="${v}" style="display:inline-flex;align-items:center;gap:4px;border-radius:6px;padding:3px 9px;font-size:11px;cursor:pointer;white-space:nowrap;${on
				? "background:#fff;color:#1e40af;border:1px solid #e2e8f0;box-shadow:0 1px 2px rgba(0,0,0,0.05);font-weight:600;"
				: "background:transparent;color:#64748b;border:1px solid transparent;font-weight:500;"}">${VIS_ICON[v]} ${v}</button>`;
		};
		const canManageAccess = this.canShare(doc) || this.canWrite(doc);
		const teamCanTxt = (t) => {
			const rights = ["View", "Read"];
			if (t.write) rights.push("Edit");
			if (t.share) rights.push("Share");
			return rights.join(", ");
		};
		const teamChip = (t) => {
			const tName = typeof t === "string" ? t : t.team;
			const tObj = typeof t === "object" ? t : (teams.find((x) => x.team === tName) || { team: tName, read: 1, write: 0, share: 0 });
			return `<span class="qlv3-ta-team-chip" data-team="${esc(tName)}" title="${esc(tName)} · ${canManageAccess ? __("click to change permissions") : __("view permissions")}" style="display:inline-flex;align-items:center;gap:5px;background:#dbeafe;color:#1d4ed8;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:${canManageAccess ? "pointer" : "default"};">
				<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
				${esc(tName)} · ${esc(teamCanTxt(tObj))}
				<button type="button" class="qlv3-ta-team-eye" data-team="${esc(tName)}" title="${__("View team members")}" style="width:16px;height:16px;border-radius:50%;background:#bfdbfe;color:#1d4ed8;display:inline-flex;align-items:center;justify-content:center;font-size:10px;line-height:1;border:none;cursor:pointer;padding:0;margin-left:2px;">
					<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
				</button>
				${canManageAccess ? `<button type="button" class="qlv3-ta-team-x" title="${__("Remove team")}" style="width:14px;height:14px;border-radius:50%;background:#bfdbfe;color:#1d4ed8;display:inline-flex;align-items:center;justify-content:center;font-size:11px;line-height:1;border:none;cursor:pointer;padding:0;">×</button>` : ""}
			</span>`;
		};

		$box.html(`
			<div class="qlv3-team-access-head" style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
				<b style="font-size:14px;font-weight:700;color:#0f172a;">Team & Access</b>
				${canManageAccess ? `
				<button type="button" class="qlv3-btn-reassign" style="display:inline-flex;align-items:center;gap:5px;background:#eff6ff;color:#2563eb;border:1px solid #bfdbfe;border-radius:6px;padding:3px 10px;font-size:11.5px;font-weight:600;cursor:pointer;">
					<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>
					Reassign
				</button>
				` : ""}
			</div>
			<div class="qlv3-ta-body" style="display:flex;flex-direction:column;gap:11px;font-size:12.5px;">
				<!-- Row 1: Owner -->
				<div class="qlv3-ta-row" style="display:flex;align-items:center;">
					<span class="qlv3-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;">Owner</span>
					<div class="qlv3-ta-val" style="display:inline-flex;align-items:center;gap:7px;">
						<span style="width:22px;height:22px;border-radius:50%;background:#fce7f3;color:#db2777;font-size:10px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${esc(ownerIni)}</span>
						<b style="color:#0f172a;font-size:13px;font-weight:700;">${esc(ownerName)}</b>
					</div>
				</div>

				<!-- Row 2: Reports to -->
				<div class="qlv3-ta-row" style="display:flex;align-items:flex-start;">
					<span class="qlv3-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;">Reports to</span>
					<div class="qlv3-ta-val qlv3-ta-reports" style="color:#334155;font-size:12.5px;font-weight:500;"><span style="color:#94a3b8;">…</span></div>
				</div>

				<!-- Row 3: Sales team -->
				<div class="qlv3-ta-row qlv3-ta-row-sales" style="display:flex;align-items:flex-start;flex-wrap:wrap;">
					<span class="qlv3-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:3px;">Sales team</span>
					<div class="qlv3-ta-val qlv3-ta-sales" style="color:#334155;font-size:12.5px;font-weight:500;min-width:0;flex:1;"><span style="color:#94a3b8;">…</span></div>
					<div class="qlv3-ta-members-box qlv3-ta-sales-members-box" style="display:none;width:100%;margin-top:6px;"></div>
				</div>

				<!-- Row 4: Customer team -->
				<div class="qlv3-ta-row qlv3-ta-row-cust" style="display:flex;align-items:flex-start;flex-wrap:wrap;">
					<span class="qlv3-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:2px;">Customer team</span>
					<div class="qlv3-ta-val qlv3-ta-cust" style="display:flex;flex-direction:column;gap:4px;min-width:0;flex:1;"><span style="color:#94a3b8;">…</span></div>
					<div class="qlv3-ta-members-box qlv3-ta-cust-members-box" style="display:none;width:100%;margin-top:6px;"></div>
				</div>

				<!-- Row 5: Pre-sales -->
				<div class="qlv3-ta-row" style="display:flex;align-items:flex-start;">
					<span class="qlv3-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:2px;">Pre-sales</span>
					<div class="qlv3-ta-val qlv3-ta-presales" style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;"><span style="color:#94a3b8;">…</span></div>
				</div>

				<!-- Row 6: Visibility -->
				<div class="qlv3-ta-row qlv3-ta-row-vis" style="display:flex;align-items:flex-start;flex-wrap:wrap;gap:6px;">
					<span class="qlv3-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:5px;">Visibility</span>
					<div class="qlv3-ta-val" style="display:flex;flex-direction:column;gap:6px;min-width:0;flex:1 1 180px;max-width:100%;">
						<div class="qlv3-ta-segmented" style="display:inline-flex;align-items:center;background:#f1f5f9;border-radius:8px;padding:3px;gap:2px;width:max-content;max-width:100%;flex-wrap:wrap;box-sizing:border-box;">
							${segBtn("Private")}${segBtn("Team")}${segBtn("Global")}
						</div>
						<div class="qlv3-ta-teams-wrap" style="display:${vis === "Team" ? "flex" : "none"};align-items:center;gap:6px;flex-wrap:wrap;">
							<div class="qlv3-ta-teams" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
								${teams.map(teamChip).join("")}
							</div>
							${canManageAccess ? `<button type="button" class="qlv3-ta-add-team" style="display:inline-flex;align-items:center;gap:4px;border:1.5px dashed #93c5fd;background:#fff;color:#2563eb;border-radius:999px;padding:2px 10px;font-size:11px;font-weight:600;cursor:pointer;">+ Add team</button>` : ""}
						</div>
						<div class="qlv3-ta-members-box qlv3-ta-vis-members-box" style="display:none;width:100%;margin-top:6px;"></div>
						<div class="qlv3-ta-team-find" style="display:none;max-width:240px;"></div>
						<div class="qlv3-ta-team-panel"></div>
						<span class="qlv3-ta-vis-hint" style="font-size:11px;color:#64748b;line-height:1.35;">${VIS_HINT[vis]}</span>
					</div>
				</div>

				<!-- Row 7: Shared with -->
				<div class="qlv3-ta-row" style="display:flex;align-items:flex-start;">
					<span class="qlv3-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:3px;">Shared with</span>
					<div class="qlv3-ta-val qlv3-ta-shared" style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0;">
						<span style="font-size:11px;color:#94a3b8;">Loading…</span>
					</div>
				</div>

				<!-- Row 8: Brand -->
				<div class="qlv3-ta-row" style="display:flex;align-items:flex-start;">
					<span class="qlv3-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:2px;">Brand</span>
					<div class="qlv3-ta-val qlv3-ta-brand" style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;"><span style="color:#94a3b8;">…</span></div>
				</div>
			</div>

			<!-- Footer -->
			<div class="qlv3-ta-foot" style="border-top:1px solid #f1f5f9;margin-top:14px;padding-top:12px;display:flex;align-items:center;justify-content:space-between;font-size:12px;">
				<span class="qlv3-ta-count" style="color:#94a3b8;">Counting who can see this quotation…</span>
				<a href="javascript:void(0)" class="qlv3-ta-view-list" style="color:#2563eb;font-weight:600;text-decoration:none;cursor:pointer;">View list →</a>
			</div>
			<div class="qlv3-ta-seelist" style="display:none;"></div>
		`);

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
							<span class="qlv3-mb-count" style="font-size:10.5px;background:#e2e8f0;color:#475569;border-radius:999px;padding:1px 7px;font-weight:600;">Loading…</span>
						</div>
						<button type="button" class="qlv3-mb-close" style="background:none;border:none;color:#94a3b8;font-size:16px;line-height:1;cursor:pointer;padding:0 4px;" title="${__("Close")}">×</button>
					</div>
					<div class="qlv3-mb-list" style="display:flex;flex-direction:column;gap:5px;max-height:180px;overflow-y:auto;">
						<span style="font-size:11.5px;color:#94a3b8;padding:4px 0;">${__("Loading team members…")}</span>
					</div>
				</div>
			`).slideDown(150);

			$container.find(".qlv3-mb-close").on("click", (e) => {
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
				$container.find(".qlv3-mb-count").text(`${data.count || members.length} ${members.length === 1 ? __("member") : __("members")}`);
				if (!members.length) {
					$container.find(".qlv3-mb-list").html(`<span style="font-size:11.5px;color:#94a3b8;padding:4px 0;">${__("No members found in this team.")}</span>`);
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
				$container.find(".qlv3-mb-list").html(html);
			});
		};

		// Visibility: save Private / Team / Global and the teams
		const saveVis = (newVis, newTeams) => {
			frappe.call({
				method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.set_quotation_visibility",
				args: { name: doc.name, visibility: newVis, teams: JSON.stringify(newTeams) },
				freeze: true,
			}).then((r) => {
				const m = r.message || {};
				doc.siq_visibility = m.visibility;
				doc.siq_teams = (m.teams || []).map((t) => (typeof t === "string" ? { team: t, read: 1, write: 0, share: 0 } : t));
				if (this.doc && this.doc.name === doc.name) {
					this.doc.siq_visibility = doc.siq_visibility;
					this.doc.siq_teams = doc.siq_teams;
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
				if (kind === "team" && vis !== "Team" && (!doc.siq_teams || !doc.siq_teams.length) && !$box.find(".qlv3-ta-team-panel").children().length) {
					this.renderTeamAccess(doc);
				}
			};
			$(`<button type="button" title="${__("Close")}" style="width:20px;height:20px;border-radius:50%;border:none;background:#eff6ff;color:#2563eb;font-size:12px;line-height:1;cursor:pointer;padding:0;flex-shrink:0;">×</button>`)
				.appendTo($f).on("click", closePicker);
			const $list = $(`<div style="display:none;position:absolute;left:0;top:31px;z-index:20;width:${kind === "team" ? 240 : 290}px;max-width:calc(100vw - 32px);background:#fff;border:1px solid #e2e8f0;border-radius:10px;box-shadow:0 8px 24px rgba(15,23,42,0.12);padding:4px;max-height:260px;overflow-y:auto;box-sizing:border-box;"></div>`).appendTo($f);

			const teamRow = (t) => {
				const added = exclude.includes(t.name);
				return `<div class="qlv3-pick-it" data-v="${esc(t.name)}" data-label="${esc(t.label)}" data-off="${added ? 1 : 0}" style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:7px;cursor:${added ? "default" : "pointer"};${added ? "opacity:.55;" : ""}">
					<span style="width:22px;height:22px;border-radius:6px;background:#dbeafe;color:#1d4ed8;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${TEAM_IC}</span>
					<span style="flex:1;min-width:0;line-height:1.25;"><b style="display:block;font-size:12px;font-weight:600;color:#0f172a;">${esc(t.label)}</b><span style="display:block;font-size:10.5px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${t.lead ? __("Lead: {0}", [esc(t.lead)]) : __("No lead")}</span></span>
					${added ? `<span style="font-size:10.5px;color:#16a34a;font-weight:700;white-space:nowrap;">✓ ${__("added")}</span>`
						: `<span style="font-size:10.5px;color:#94a3b8;white-space:nowrap;">${t.members} ${t.members === 1 ? __("person") : __("people")}</span>`}
				</div>`;
			};
			const personRow = (p) => {
				const c = AVC[[...p.user].reduce((a, ch) => a + ch.charCodeAt(0), 0) % AVC.length];
				const ini = (p.full_name || p.user).split(" ").filter(Boolean).map((w) => w[0]).join("").toUpperCase().slice(0, 2);
				return `<div class="qlv3-pick-it" data-v="${esc(p.user)}" data-label="${esc(p.full_name)}" data-off="0" style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:7px;cursor:pointer;">
					<span style="width:22px;height:22px;border-radius:50%;background:${c[0]};color:${c[1]};font-size:9.5px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${esc(ini)}</span>
					<span style="flex:1;min-width:0;line-height:1.25;"><b style="display:block;font-size:12px;font-weight:600;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(p.full_name)}</b>
						<span style="display:block;font-size:10.5px;color:#1d4ed8;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc((p.teams || []).join(", ") || __("No team"))}</span>
						<span style="display:block;font-size:10.5px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(p.user)}</span></span>
					${p.role ? `<span title="${esc(p.role)}" style="font-size:10px;font-weight:600;color:#475569;background:#f1f5f9;border-radius:999px;padding:1px 7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:92px;flex-shrink:0;">${esc(p.role)}</span>` : ""}
				</div>`;
			};

			let seq = 0;
			const method = "renewal_module.custom_module.page.quote_list_v3.quote_list_v3." + (kind === "team" ? "search_teams_for_access" : "search_people_for_access");
			const search = frappe.utils.debounce(() => {
				const q = ($in.val() || "").trim(), my = ++seq;
				frappe.call({ method, args: { txt: q } }).then((r) => {
					if (my !== seq) return;
					const res = r.message || [];
					$list.html(res.length ? res.map(kind === "team" ? teamRow : personRow).join("")
						: `<div style="padding:9px 10px;font-size:11.5px;color:#94a3b8;">${q ? __("No {0} matches “{1}”", [kind === "team" ? __("team") : __("person"), esc(q)]) : __("Nothing to show")}</div>`).show();
				});
			}, 250);
			$list.on("mouseenter", '.qlv3-pick-it[data-off="0"]', (e) => $(e.currentTarget).css("background", "#eff6ff"))
				.on("mouseleave", ".qlv3-pick-it", (e) => $(e.currentTarget).css("background", ""))
				.on("mousedown", ".qlv3-pick-it", (e) => {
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

		const openTeamPanel = (teamName) => {
			const cur = teams.find((x) => x.team === teamName) || { team: teamName, read: 1, write: 0, share: 0 };
			$box.find(".qlv3-ta-team-panel").html(`<div style="margin-top:8px;border:1.5px solid #2f4de0;background:#f8fafc;border-radius:12px;padding:12px;box-sizing:border-box;">
				<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
					<b style="font-size:13px;color:#0f172a;">${__("Set access for {0}", [esc(teamName)])}</b>
					<span style="font-size:11px;background:#dbeafe;color:#1d4ed8;border-radius:999px;padding:2px 8px;font-weight:600;">${__("Team")}</span>
				</div>
				<div style="font-size:11.5px;color:#64748b;margin-bottom:10px;">${__("Tick what members of {0} can do on this quotation. Their role can still limit it.", [esc(teamName)])}</div>
				
				<!-- Team members preview inside panel -->
				<div class="qlv3-tp-members" style="margin-bottom:10px;background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;">
					<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;">
						<span style="font-size:11px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:.04em;">${__("Team Members")}</span>
						<span class="qlv3-tp-members-count" style="font-size:10.5px;color:#64748b;">Loading…</span>
					</div>
					<div class="qlv3-tp-members-list" style="display:flex;flex-direction:column;gap:4px;max-height:120px;overflow-y:auto;font-size:11.5px;color:#64748b;">
						${__("Loading…")}
					</div>
				</div>

				<div style="display:flex;flex-direction:column;gap:6px;">
					${opt("view", "View · always", "See it in lists and reports: name, customer, status, amount", true, true)}
					${opt("read", "Read · always", "Open full details: items, prices, notes, files, history", true, true)}
					${opt("write", "Edit", "Change items, prices, terms, validity; add notes and files", !!cur.write, false)}
					${opt("share", "Share", "Share this quotation with other people or teams", !!cur.share, false)}
				</div>
				<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;">
					<button type="button" class="qlv3-tp-cancel" style="border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:8px;padding:6px 14px;font-size:12px;font-weight:600;cursor:pointer;">${__("Cancel")}</button>
					<button type="button" class="qlv3-tp-save" data-team="${esc(teamName)}" style="background:#2f4de0;color:#fff;border:none;border-radius:8px;padding:6px 16px;font-size:12px;font-weight:600;cursor:pointer;">${__("Save Permissions")}</button>
				</div>
			</div>`);

			frappe.call({
				method: API_TA + "get_team_members",
				args: { team: teamName },
			}).then((r) => {
				const data = r.message || { count: 0, members: [] };
				const members = data.members || [];
				const $p = $box.find(".qlv3-ta-team-panel");
				$p.find(".qlv3-tp-members-count").text(`${members.length} ${members.length === 1 ? __("person") : __("people")}`);
				if (!members.length) {
					$p.find(".qlv3-tp-members-list").html(`<span style="color:#94a3b8;">${__("No members assigned to this team")}</span>`);
					return;
				}
				$p.find(".qlv3-tp-members-list").html(members.map((m) => {
					const isLead = (m.role || "").toLowerCase().includes("lead");
					return `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:2px 0;">
						<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"><b style="color:#0f172a;">${esc(m.name || m.user)}</b>${m.designation ? ` <span style="color:#64748b;">(${esc(m.designation)})</span>` : ""}</span>
						<span style="font-size:9.5px;padding:1px 6px;border-radius:999px;background:${isLead ? "#dcfce7" : "#f1f5f9"};color:${isLead ? "#15803d" : "#64748b"};font-weight:600;flex-shrink:0;">${esc(m.role || "Member")}</span>
					</div>`;
				}).join(""));
			});
		};

		$box.off("change.qlv3tpopt").on("change", ".qlv3-ta-team-panel .qlv3-sp-opt input", (e) => {
			const on = e.currentTarget.checked;
			$(e.currentTarget).closest(".qlv3-sp-opt").css({ background: on ? "#eef2ff" : "#fff", "border-color": on ? "#c7d2fe" : "#e2e8f0" });
		});

		$box.off("click.qlv3tpcancel").on("click", ".qlv3-tp-cancel", () => {
			$box.find(".qlv3-ta-team-panel").empty();
			$box.find(".qlv3-ta-team-find").hide().empty();
			if (vis !== "Team" && (!doc.siq_teams || !doc.siq_teams.length)) {
				this.renderTeamAccess(doc);
			}
		});

		$box.off("click.qlv3tpsave").on("click", ".qlv3-tp-save", (e) => {
			const tName = $(e.currentTarget).attr("data-team");
			const w = $box.find('.qlv3-ta-team-panel input[data-k="write"]').is(":checked") ? 1 : 0;
			const s = $box.find('.qlv3-ta-team-panel input[data-k="share"]').is(":checked") ? 1 : 0;

			const existing = teams.find((x) => x.team === tName);
			if (existing) {
				existing.read = 1;
				existing.write = w;
				existing.share = s;
			} else {
				teams.push({ team: tName, read: 1, write: w, share: s });
			}
			$box.find(".qlv3-ta-team-panel").empty();
			saveVis("Team", teams);
		});

		$box.off("click.qlv3teamchip").on("click", ".qlv3-ta-team-chip", (e) => {
			if (!canManageAccess) return;
			if ($(e.target).closest(".qlv3-ta-team-x, .qlv3-ta-team-eye").length) return;
			const t = $(e.currentTarget).attr("data-team");
			openTeamPanel(t);
		});

		$box.off("click.qlv3teameye").on("click", ".qlv3-ta-team-eye", (e) => {
			e.stopPropagation();
			const t = $(e.currentTarget).attr("data-team") || $(e.currentTarget).closest(".qlv3-ta-team-chip").attr("data-team");
			showTeamMembersBox($box.find(".qlv3-ta-vis-members-box"), t);
		});

		const pickTeam = (cb) => inlinePicker($box.find(".qlv3-ta-team-find"), { kind: "team", exclude: teams.map((x) => x.team), onPick: cb });

		$box.find(".qlv3-ta-seg-btn").on("click", (e) => {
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
					$box.find(".qlv3-ta-teams-wrap").show();
					$box.find(".qlv3-ta-seg-btn").removeClass("active").css({ background: "transparent", color: "#64748b", border: "1px solid transparent", "font-weight": "500" });
					$(e.currentTarget).addClass("active").css({ background: "#fff", color: "#1e40af", border: "1px solid #e2e8f0", "box-shadow": "0 1px 2px rgba(0,0,0,0.05)", "font-weight": "600" });
					$box.find(".qlv3-ta-vis-hint").text(VIS_HINT["Team"]);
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
				frappe.confirm(__("Make this quotation <b>Global</b>? Everyone whose role allows Quotation will see it."), () => saveVis("Global", teams));
				return;
			}
			saveVis(v, teams);
		});

		$box.off("click.qlv3addteam").on("click", ".qlv3-ta-add-team", () => {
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

		$box.off("click.qlv3teamx").on("click", ".qlv3-ta-team-x", (e) => {
			if (!canManageAccess) return;
			e.stopPropagation();
			const tName = $(e.currentTarget).closest(".qlv3-ta-team-chip").attr("data-team");
			const left = teams.filter((x) => x.team !== tName);
			if (!left.length) { frappe.msgprint(__("Team needs at least one team. Choose Private or Global instead.")); return; }
			$box.find(".qlv3-ta-team-panel").empty();
			saveVis("Team", left);
		});

		$box.find(".qlv3-btn-reassign").on("click", () => {
			if (!canManageAccess) return;
			this.openReassignModal(doc);
		});

		// Shared with: real shares, inline add / change
		const $shared = $box.find(".qlv3-ta-shared");
		$box.find(".qlv3-ta-body").after('<div class="qlv3-ta-share-panel"></div>');
		const $panel = $box.find(".qlv3-ta-share-panel");
		let shares = [];
		const canTxt = (s) => ["View", "Read"].concat(s.write ? ["Edit"] : [], s.share ? ["Share"] : []).join(", ") + (flt(s.credit) ? ` · ${flt(s.credit)}%` : "");
		const drawShares = (list) => {
			shares = list || [];
			$shared.html(`${shares.filter((s) => !s.presales).map((s) => `<span class="qlv3-ta-share-chip" data-user="${esc(s.user)}" title="${esc(s.user)} · ${canManageAccess ? 'click to change' : 'shared user'}" style="display:inline-flex;align-items:center;gap:5px;background:#fef3c7;color:#b45309;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:${canManageAccess ? 'pointer' : 'default'};">${esc(s.name)} · ${canTxt(s)}${canManageAccess ? `<button type="button" class="qlv3-ta-share-x" title="Stop sharing" style="width:14px;height:14px;border-radius:50%;background:#fde68a;color:#b45309;display:inline-flex;align-items:center;justify-content:center;font-size:11px;line-height:1;border:none;cursor:pointer;padding:0;">×</button>` : ""}</span>`).join("")}
				${canManageAccess ? `<button type="button" class="qlv3-ta-btn-add-person" style="display:inline-flex;align-items:center;gap:4px;border:1.5px dashed #93c5fd;background:#fff;color:#2563eb;border-radius:999px;padding:2px 10px;font-size:11px;font-weight:600;cursor:pointer;">+ Add person</button>
				<div class="qlv3-ta-share-find" style="display:none;width:100%;"></div>` : ""}`);
			const ps = shares.filter((s) => s.presales);
			$box.find(".qlv3-ta-presales").html(ps.length ? ps.map((s) => `<span class="qlv3-ta-share-chip" data-user="${esc(s.user)}" title="${esc(s.role)} · ${canManageAccess ? 'click to change' : 'pre-sales user'}" style="display:inline-flex;align-items:center;gap:6px;background:#f3e8ff;color:#7c3aed;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:${canManageAccess ? 'pointer' : 'default'};">${esc(s.name)} · ${canTxt(s)}${canManageAccess ? `<button type="button" class="qlv3-ta-share-x" title="Stop sharing" style="width:14px;height:14px;border-radius:50%;background:#e9d5ff;color:#7c3aed;display:inline-flex;align-items:center;justify-content:center;font-size:11px;line-height:1;border:none;cursor:pointer;padding:0;">×</button>` : ""}</span>`).join("") : '<span style="color:#94a3b8;">—</span>');
		};
		const opt = (key, title, text, on, locked) => `<label class="qlv3-sp-opt" style="display:flex;gap:10px;align-items:flex-start;padding:9px 11px;border:1px solid ${on ? "#c7d2fe" : "#e2e8f0"};background:${on ? "#eef2ff" : "#fff"};border-radius:9px;cursor:${locked ? "default" : "pointer"};margin:0;">
				<input type="checkbox" data-k="${key}" ${on ? "checked" : ""} ${locked ? "disabled" : ""} style="width:16px;height:16px;margin-top:2px;accent-color:#2f4de0;flex-shrink:0;">
				<span><b style="font-size:12.5px;color:#0f172a;">${title}</b><span style="display:block;font-size:11.5px;color:#64748b;line-height:1.35;">${text}</span></span></label>`;
		const openPanel = (user, label) => {
			const cur = shares.find((s) => s.user === user);
			const nm = cur ? cur.name : (label || frappe.user.full_name(user) || user);
			$panel.html(`<div style="margin-top:12px;border:1.5px solid #2f4de0;border-radius:12px;padding:12px;">
				<b style="font-size:13px;color:#0f172a;">${cur ? __("Change access for {0}", [esc(nm)]) : __("Share with {0}", [esc(nm)])}</b>
				<div style="font-size:11.5px;color:#64748b;margin:2px 0 10px;">${__("Tick what {0} can do on this quotation. Their role can still limit it.", [esc(nm)])}</div>
				<div style="display:flex;flex-direction:column;gap:6px;">
					${opt("view", "View · always", "See it in lists and reports: name, customer, status, amount", true, true)}
					${opt("read", "Read · always", "Open full details: items, prices, notes, files, history", true, true)}
					${opt("write", "Edit", "Change items, prices, terms, validity; add notes and files", cur ? !!cur.write : false, false)}
					${opt("share", "Share", "Share this quotation with other people or teams", cur ? !!cur.share : false, false)}
					
					<div style="display:flex;align-items:center;gap:10px;padding:9px 11px;border:1px solid #e2e8f0;border-radius:9px;">
						<span style="flex:1;min-width:0;"><b style="font-size:12.5px;color:#0f172a;">${__("Sales team credit")}</b><span style="display:block;font-size:11.5px;color:#64748b;line-height:1.35;">${__("Their share of this quotation. It comes from the owner's share. 0 = access only.")}</span></span>
						<input type="number" class="qlv3-sp-pct" min="0" max="100" step="5" value="${cur ? flt(cur.credit) : 50}" style="width:64px;height:30px;border:1px solid #cbd5e1;border-radius:7px;padding:0 6px;font-size:13px;text-align:right;"><b style="font-size:12.5px;color:#334155;">%</b>
					</div>
				</div>
				<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">
					<button type="button" class="qlv3-sp-cancel" style="border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:8px;padding:6px 14px;font-size:12.5px;font-weight:600;cursor:pointer;">${__("Cancel")}</button>
					<button type="button" class="qlv3-sp-save" data-user="${esc(user)}" style="background:#2f4de0;color:#fff;border:none;border-radius:8px;padding:6px 16px;font-size:12.5px;font-weight:600;cursor:pointer;">${cur ? __("Save") : __("Share")}</button>
				</div></div>`);
		};

		$shared.on("click", ".qlv3-ta-btn-add-person", () => {
			if (!canManageAccess) return;
			inlinePicker($shared.find(".qlv3-ta-share-find"), { kind: "person", onPick: (u, label) => openPanel(u, label) });
		});

		$box.off("click.qlv3chip").on("click.qlv3chip", ".qlv3-ta-share-chip", (e) => {
			if (!canManageAccess) return;
			if ($(e.target).closest(".qlv3-ta-share-x").length) return;
			openPanel($(e.currentTarget).attr("data-user"));
		});
		$box.off("click.qlv3x").on("click.qlv3x", ".qlv3-ta-share-x", (e) => {
			if (!canManageAccess) return;
			e.stopPropagation();
			const user = $(e.currentTarget).closest(".qlv3-ta-share-chip").attr("data-user");
			frappe.call({ method: API_TA + "unshare_quotation", args: { name: doc.name, user } }).then((r) => {
				$panel.empty();
				drawShares(r.message);
				frappe.show_alert({ message: __("Removed"), indicator: "orange" });
			});
		});
		$panel.on("change", ".qlv3-sp-opt input", (e) => {
			const on = e.currentTarget.checked;
			$(e.currentTarget).closest(".qlv3-sp-opt").css({ background: on ? "#eef2ff" : "#fff", "border-color": on ? "#c7d2fe" : "#e2e8f0" });
		});
		$panel.on("click", ".qlv3-sp-cancel", () => {
			$panel.empty();
			$shared.find(".qlv3-ta-share-find").hide().empty();
		});
		$panel.on("click", ".qlv3-sp-save", (e) => {
			const user = $(e.currentTarget).attr("data-user");
			const k = (key) => ($panel.find(`input[data-k="${key}"]`).is(":checked") ? 1 : 0);
			frappe.call({ method: API_TA + "share_quotation", args: { name: doc.name, user, write: k("write"), share: k("share"), credit: $panel.find(".qlv3-sp-pct").val() || 0 } })
				.then((r) => {
					$panel.empty();
					drawShares(r.message);
					frappe.show_alert({ message: __("Saved"), indicator: "green" });
				});
		});
		frappe.call({ method: API_TA + "get_quotation_shares", args: { name: doc.name } }).then((r) => drawShares(r.message));

		// Reports to, Sales team, Customer team, Brand: real data
		const dash = '<span style="color:#94a3b8;">—</span>';
		frappe.call({ method: API_TA + "get_team_access", args: { name: doc.name } }).then((r) => {
			const m = r.message || {};
			$box.find(".qlv3-ta-reports").html((m.reports_to || []).length ? m.reports_to.map((n) => esc(n)).join(" → ") : dash);

			// Sales team row: owner's team with member preview + credit split
			const ownerTeams = m.owner_teams || [];
			if (ownerTeams.length) {
				const badges = ownerTeams.map((t) => `
					<span class="qlv3-ta-sales-team-btn" data-team="${esc(t.name)}" title="${__("Click to view members of {0}", [esc(t.label || t.name)])}" style="display:inline-flex;align-items:center;gap:5px;background:#e0f2fe;color:#0369a1;border:1px solid #bae6fd;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:pointer;">
						<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
						${esc(t.label || t.name)}
						<span style="display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;border-radius:50%;background:#bae6fd;color:#0284c7;font-size:10px;">
							<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
						</span>
					</span>
				`).join("");
				const splitInfo = (m.sales_team || []).length ? `<span style="color:#64748b;font-size:11.5px;margin-left:4px;">(${m.sales_team.map((s) => `${esc(s.name)} ${flt(s.pct)}%`).join(", ")})</span>` : "";
				$box.find(".qlv3-ta-sales").html(`<div style="display:inline-flex;align-items:center;flex-wrap:wrap;gap:4px;">${badges}${splitInfo}</div>`);
			} else if ((m.sales_team || []).length) {
				$box.find(".qlv3-ta-sales").html(m.sales_team.map((s) => `${esc(s.name)} ${flt(s.pct)}%`).join(" · "));
			} else {
				$box.find(".qlv3-ta-sales").html(dash);
			}

			// Customer team row
			const custTeams = m.customer_teams || [];
			if (custTeams.length) {
				const custBadges = custTeams.map((t) => `
					<span class="qlv3-ta-cust-team-btn" data-team="${esc(t)}" title="${__("Click to view members of {0}", [esc(t)])}" style="display:inline-flex;align-items:center;gap:5px;background:#d1fae5;color:#047857;border:1px solid #a7f3d0;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:pointer;">
						<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
						${esc(t)}
						<span style="display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;border-radius:50%;background:#a7f3d0;color:#047857;font-size:10px;">
							<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
						</span>
					</span>
				`).join("");
				$box.find(".qlv3-ta-cust").html(`<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">${custBadges}</div><span style="font-size:11px;color:#64748b;line-height:1.35;">${__("Teams set on this customer")}</span>`);
			} else {
				$box.find(".qlv3-ta-cust").html(dash);
			}

			$box.find(".qlv3-ta-brand").html((m.brands || []).length
				? m.brands.map((b) => `<span style="background:#ffedd5;color:#c2410c;border-radius:6px;padding:2px 8px;font-size:11px;font-weight:700;">${esc(b.brand)}</span>${b.head ? `<span style="color:#64748b;font-size:12px;">head: <b style="color:#0f172a;font-weight:700;">${esc(b.head)}</b></span>` : ""}`).join("")
				: dash);
		});

		$box.off("click.qlv3salesview").on("click", ".qlv3-ta-sales-team-btn", (e) => {
			const teamName = $(e.currentTarget).attr("data-team");
			showTeamMembersBox($box.find(".qlv3-ta-sales-members-box"), teamName);
		});
		$box.off("click.qlv3custview").on("click", ".qlv3-ta-cust-team-btn", (e) => {
			const teamName = $(e.currentTarget).attr("data-team");
			showTeamMembersBox($box.find(".qlv3-ta-cust-members-box"), teamName);
		});

		// Footer: who can see this quotation
		let seeData = null;
		const WHY = { "Own record": __("Owner"), "Their people": __("Manager"), "Team": __("Team"), "Global or shared": __("Global / shared"), "System Manager": __("Admin"), "Access engine": __("Role") };
		const WHY_C = { "Own record": ["#fce7f3", "#db2777"], "Their people": ["#e0e7ff", "#3730a3"], "Team": ["#dbeafe", "#1d4ed8"], "Global or shared": ["#dcfce7", "#15803d"], "System Manager": ["#fee2e2", "#b91c1c"] };
		const drawSeeList = () => {
			const cols = "display:grid;grid-template-columns:minmax(0,1fr) 92px 70px;gap:6px;";
			$box.find(".qlv3-ta-seelist").html(`<div style="margin-top:10px;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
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
			$box.find(".qlv3-ta-count").css("color", "#475569").html(`<b style="color:#0f172a;font-weight:700;">${seeData.count} ${seeData.count === 1 ? __("person") : __("people")}</b> ${__("can see this quotation")}`);
		});
		$box.find(".qlv3-ta-view-list").on("click", (e) => {
			e.preventDefault();
			if (!seeData) return;
			const $l = $box.find(".qlv3-ta-seelist"), $a = $(e.currentTarget);
			if ($l.is(":visible")) { $l.hide(); $a.text(__("View list →")); return; }
			drawSeeList(); $l.show(); $a.text(__("Hide ↑"));
		});
	}

	openReassignModal(doc) {
		if (!this.canShare(doc) && !this.canWrite(doc)) {
			frappe.msgprint(__("You do not have permission to reassign this quotation."));
			return;
		}
		const esc = frappe.utils.escape_html;
		const quoteId = doc.name || "";
		const cust = doc.party_name || doc.customer_name || "";
		const brand = (doc.items && doc.items.find((x) => x.brand) && doc.items.find((x) => x.brand).brand) || (doc.items && doc.items[0] && doc.items[0].brand) || "Fortinet";
		const subject = (doc.custom_subject || doc.subject || (doc.title && doc.title !== doc.customer_name && doc.title !== doc.party_name ? doc.title : "") || "").trim();
		const ownerUid = doc.owner || "";
		let currentOwner = doc._owner_full_name || (ownerUid ? this.userFullName(ownerUid) : null) || ownerUid || "";
		if (currentOwner === "You" || currentOwner === __("You")) {
			currentOwner = doc._owner_full_name
				|| (frappe.boot && frappe.boot.user && (frappe.boot.user.fullname || frappe.boot.user.full_name))
				|| (typeof frappe.user_info === "function" && frappe.user_info(ownerUid) && frappe.user_info(ownerUid).fullname)
				|| (ownerUid === "Administrator" ? "Administrator" : ownerUid)
				|| "";
		}

		$(".qlv3-reassign-ov").remove();

		const $ov = $(`
			<div class="qlv3-ov qlv3-reassign-ov" style="position:fixed;inset:0;z-index:2000;background:rgba(15,23,42,0.48);backdrop-filter:blur(2px);display:flex;align-items:center;justify-content:center;padding:16px;overflow-y:auto;">
				<div class="qlv3-reassign-dialog" style="background:#fff;width:540px;max-width:100%;border-radius:14px;box-shadow:0 20px 40px rgba(15,23,42,0.2);padding:24px;position:relative;animation:qlv3FadeIn 0.2s ease-out;box-sizing:border-box;">
					<!-- Header -->
					<div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:18px;">
						<div>
							<h3 style="font-size:17.5px;font-weight:700;color:#0f172a;margin:0 0 4px;">Reassign ${esc(quoteId)}</h3>
							<div style="font-size:12.5px;color:#64748b;font-weight:500;">
								${[esc(cust), esc(brand), esc(subject)].filter(Boolean).join(" · ")}
							</div>
						</div>
						<button type="button" class="qlv3-reassign-close" style="width:28px;height:28px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;color:#64748b;display:flex;align-items:center;justify-content:center;font-size:16px;cursor:pointer;padding:0;transition:all 0.15s;" title="Close">
							<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
						</button>
					</div>

					<!-- From -> To Row -->
					<div style="display:grid;grid-template-columns:1fr 24px 1.25fr;align-items:center;gap:8px;margin-bottom:12px;">
						<div>
							<label style="display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:6px;">From</label>
							<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:9px 12px;display:flex;align-items:center;gap:6px;min-height:40px;box-sizing:border-box;">
								<b style="font-size:13px;color:#0f172a;white-space:nowrap;">${esc(currentOwner)}</b>
								<span style="font-size:11.5px;color:#64748b;white-space:nowrap;">${esc(currentOwner)}</span>
							</div>
						</div>
						<div style="text-align:center;padding-top:20px;color:#94a3b8;font-size:16px;font-weight:600;">→</div>
						<div>
							<label style="display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:6px;">To</label>
							<div class="qlv3-reassign-to-wrap"></div>
						</div>
					</div>

					<!-- New Team Row -->
					<div style="display:flex;align-items:center;gap:8px;font-size:12.5px;margin-bottom:16px;">
						<span style="color:#64748b;">New team</span>
						<span id="qlv3-reassign-team-chip" style="background:#eff6ff;color:#2563eb;font-weight:700;font-size:12px;padding:2px 10px;border-radius:999px;">—</span>
						<span style="color:#64748b;">from the new owner</span>
					</div>

					<!-- Keep Access Notice Box -->
					<div style="background:#fffdf0;border:1px solid #fef08a;border-radius:10px;padding:12px 14px;display:flex;align-items:flex-start;gap:10px;margin-bottom:16px;">
						<input type="checkbox" id="qlv3-reassign-keep-chk" checked style="width:16px;height:16px;accent-color:#2563eb;cursor:pointer;margin-top:2px;">
						<label for="qlv3-reassign-keep-chk" style="margin:0;cursor:pointer;">
							<b style="display:block;font-size:13px;color:#78350f;font-weight:700;">Keep ${esc(currentOwner)}'s access</b>
							<span style="display:block;font-size:11.5px;color:#92400e;margin-top:2px;line-height:1.35;">Only for this quotation. They'll be added under "Shared with".</span>
						</label>
					</div>

					<!-- Reason Row -->
					<div style="margin-bottom:16px;">
						<label style="display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:6px;">Reason</label>
						<div style="position:relative;">
							<select id="qlv3-reassign-reason-select" style="width:100%;height:38px;border:1px solid #cbd5e1;border-radius:8px;padding:0 30px 0 12px;font-size:13px;color:#0f172a;background:#fff;appearance:none;cursor:pointer;outline:none;">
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
							<div id="qlv3-gets-access-list" style="display:flex;flex-direction:column;gap:5px;font-size:12.5px;color:#166534;font-weight:500;">
								<span style="color:#64748b">Pick a person</span>
							</div>
						</div>

						<!-- Loses Access -->
						<div style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:12px 14px;">
							<div style="font-size:11px;font-weight:700;color:#b91c1c;letter-spacing:0.5px;text-transform:uppercase;margin-bottom:8px;">LOSES ACCESS</div>
							<div id="qlv3-loses-access-val" style="font-size:12.5px;color:#64748b;">
								Nobody
							</div>
						</div>
					</div>

					<!-- Footer Actions -->
					<div style="border-top:1px solid #f1f5f9;padding-top:16px;display:flex;align-items:center;justify-content:flex-end;gap:10px;">
						<button type="button" class="qlv3-reassign-cancel-btn" style="border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:8px;padding:8px 18px;font-size:13px;font-weight:600;cursor:pointer;">Cancel</button>
						<button type="button" class="qlv3-reassign-submit-btn" style="background:#2563eb;color:#fff;border:none;border-radius:8px;padding:8px 22px;font-size:13px;font-weight:600;cursor:pointer;box-shadow:0 1px 2px rgba(37,99,235,0.2);">Reassign</button>
					</div>
				</div>
			</div>
		`).appendTo("body");

		const close = () => {
			$ov.remove();
			$(document).off("keydown.qlv3reassign");
		};

		// Event listeners inside modal
		$ov.find(".qlv3-reassign-close, .qlv3-reassign-cancel-btn").on("click", close);
		$ov.on("click", (e) => {
			if ($(e.target).hasClass("qlv3-reassign-ov")) close();
		});
		$(document).off("keydown.qlv3reassign").on("keydown.qlv3reassign", (e) => {
			if (e.key === "Escape") close();
		});

		// Live: pick a person, preview access, save
		const API = "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.";
		const keep = () => $ov.find("#qlv3-reassign-keep-chk").is(":checked");
		const loadPreview = () => {
			const to = toCtl.get_value();
			if (!to) {
				$ov.find("#qlv3-reassign-team-chip").text("—");
				$ov.find("#qlv3-gets-access-list").html(`<span style="color:#64748b">${__("Pick a person")}</span>`);
				$ov.find("#qlv3-loses-access-val").text(__("Nobody"));
				return;
			}
			frappe.call({ method: API + "preview_reassign", args: { name: doc.name, to_user: to, keep_access: keep() ? 1 : 0 } }).then((r) => {
				if (toCtl.get_value() !== to) return;
				const p = r.message || {};
				$ov.find("#qlv3-reassign-team-chip").text((p.teams || []).join(", ") || __("No team"));
				$ov.find("#qlv3-gets-access-list").html((p.gets || []).length
					? p.gets.map((n) => `<div class="qlv3-ga-item">✓ ${esc(n)}</div>`).join("")
					: `<span style="color:#64748b">${__("Nobody new")}</span>`);
				$ov.find("#qlv3-loses-access-val").html((p.loses || []).length
					? p.loses.map((n) => `<div style="color:#b91c1c;font-weight:600">✕ ${esc(n)}</div>`).join("")
					: __("Nobody"));
			});
		};
		const toCtl = frappe.ui.form.make_control({
			parent: $ov.find(".qlv3-reassign-to-wrap"),
			df: {
				fieldtype: "Link", fieldname: "to_user", options: "User", placeholder: __("Search a person…"),
				get_query: () => ({ filters: { enabled: 1, user_type: "System User" } }),
				change: () => loadPreview(),
			},
			render_input: true,
		});
		$ov.find("#qlv3-reassign-keep-chk").on("change", loadPreview);

		$ov.find(".qlv3-reassign-submit-btn").on("click", () => {
			const to = toCtl.get_value();
			if (!to) { frappe.show_alert({ message: __("Pick a person"), indicator: "orange" }); return; }
			const $btn = $ov.find(".qlv3-reassign-submit-btn").prop("disabled", true).text(__("Reassigning…"));
			frappe.call({
				method: API + "reassign_quotation",
				args: { name: doc.name, to_user: to, keep_access: keep() ? 1 : 0, reason: $ov.find("#qlv3-reassign-reason-select").val() },
			}).then((r) => {
				const m = r.message || {};
				doc.owner = m.owner;
				this.$content.find(".qlv3-hero-owner-val").text(m.owner_name);
				this.renderTeamAccess(doc);
				close();
				frappe.show_alert({ message: __("Reassigned to {0}", [m.owner_name]), indicator: "green" });
			}).catch(() => {}).then(() => $btn.prop("disabled", false).text(__("Reassign")));
		});
	}
}